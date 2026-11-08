import * as vscode from 'vscode';
import { invalidateHarnessCache } from './vs/agentCli';
import { Compositor } from './vs/compositor';
import { EntriesFeature, registerEntryCommands } from './vs/entries';
import { EntriesViewFeature } from './vs/entriesView';
import { GuideFeature } from './vs/guideFeature';
import { handleDocumentChange, registerHighlighterCommands } from './vs/highlighter';
import { MarkRepository } from './vs/markRepository';
import { MarkersViewFeature } from './vs/markersView';
import { RouteFeature } from './vs/routeFeature';
import { SegmentCache } from './vs/segmentCache';
import {
  SegmentsViewFeature,
  registerGoToSegment,
  registerSegmentFoldCommands,
  registerSegmentMarkCommands,
} from './vs/segmentsView';
import { registerSkeletonFoldCommands } from './vs/skeletonFold';
import { SpotlightController, pickSpotlightOptions } from './vs/spotlight';
import { TrailViewFeature, registerTrailCommands } from './vs/trailView';
import { computeTint } from './vs/variableTint';
import { findFunctionDeclarations, findEnclosingFunctions } from './vs/symbols';
import { SpotlightLevel, SpotlightOptions, spotlightLabel } from './core/focus';

const REFRESH_DEBOUNCE_MS = 120;

export function activate(context: vscode.ExtensionContext): unknown {
  const repo = new MarkRepository(context.workspaceState);
  const segmentCache = new SegmentCache();
  const compositor = new Compositor((uri) => repo.get(uri));
  const spotlight = new SpotlightController(context.workspaceState);
  const markersView = new MarkersViewFeature(repo, compositor, context.workspaceState);
  const segmentsView = new SegmentsViewFeature(repo, compositor);
  const entries = new EntriesFeature();
  const entriesView = new EntriesViewFeature(entries);
  const trailView = new TrailViewFeature(repo, compositor);
  // one channel for every AI run — interpret, route and trace all log here
  const channel = vscode.window.createOutputChannel('SightRead');
  const guideFeature = new GuideFeature(repo, compositor, context.globalState, channel);
  const routeFeature = new RouteFeature(trailView, context.globalState, channel);
  context.subscriptions.push(
    compositor,
    markersView,
    segmentsView,
    entries,
    entriesView,
    trailView,
    channel,
    guideFeature,
    routeFeature,
  );
  const spotlightStatus = vscode.window.createStatusBarItem(
    'sightread.spotlight',
    vscode.StatusBarAlignment.Right,
    100,
  );
  spotlightStatus.name = 'SightRead Spotlight';
  spotlightStatus.command = 'sightread.spotlightToggle';
  context.subscriptions.push(spotlightStatus);
  const syncSpotlightUi = (): void => {
    const options = spotlight.currentOptions;
    segmentsView.setSpotlightOptions(options);
    void vscode.commands.executeCommand('setContext', 'sightread.spotlightActive', options.enabled);
    spotlightStatus.text = `$(${options.enabled ? 'eye' : 'eye-closed'}) ${spotlightLabel(options)}`;
    spotlightStatus.tooltip = 'Click or ⌘K ⇧L / Ctrl+K Shift+L to turn Spotlight on/off · ⌘K L / Ctrl+K L to configure';
  };
  spotlightStatus.show();
  // an active filter hides marks everywhere — without a global signal, a
  // forgotten filter reads as lost marks
  const filterStatus = vscode.window.createStatusBarItem(
    'sightread.guideFilter',
    vscode.StatusBarAlignment.Right,
    99,
  );
  filterStatus.name = 'SightRead Mark Filter';
  filterStatus.command = 'sightread.guideFilterRoles';
  context.subscriptions.push(filterStatus);
  const syncFilterUi = (): void => {
    const hidden = compositor.getHiddenAccents();
    if (hidden.size === 0) {
      filterStatus.hide();
      return;
    }
    const keys = [...hidden]
      .sort()
      .map((key) => key.replace(/^(color|role):/, '') || '(untagged)')
      .join(', ');
    filterStatus.text = `$(filter-filled) ${hidden.size} hidden`;
    filterStatus.tooltip = `SightRead: marks hidden everywhere — ${keys}. Click to change.`;
    filterStatus.show();
  };
  context.subscriptions.push(compositor.onDidChangeHiddenAccents(syncFilterUi));
  syncFilterUi();

  // ---- the single cursor pipeline (design.md §四) ----------------------------
  // selection change → enclosing function → tint → segments → focus → render.
  // A token invalidates in-flight runs when the cursor/document moves on.
  let pipelineToken = 0;
  let debounceTimer: ReturnType<typeof setTimeout> | undefined;

  async function refresh(editor: vscode.TextEditor): Promise<void> {
    const token = ++pipelineToken;
    const doc = editor.document;
    const pos = editor.selection.active;

    const { fn, outermost, at } = await findEnclosingFunctions(doc, pos);
    // the trail is fed even when this refresh is already superseded: the
    // state remains a valid observation of the position it was computed for,
    // and a superseded refresh is exactly what a jump's departure looks like
    const wordRange = doc.getWordRangeAtPosition(pos);
    trailView.onSettled({
      uriString: doc.uri.toString(),
      line: pos.line,
      character: pos.character,
      word: wordRange ? doc.getText(wordRange) : undefined,
      at,
      lineCount: doc.lineCount,
      atMs: Date.now(),
    });
    if (token !== pipelineToken) {
      return;
    }
    void markersView.revealCursor(doc, pos);
    const tintEnabled = vscode.workspace
      .getConfiguration('sightread')
      .get('variableTint.enabled', true);
    const options = spotlight.currentOptions;
    const needsRelated = options.enabled && (options.keepRelatedSegments || options.keepRelatedFunctionDeclarations);
    // Query document-wide semantic occurrences once, then clip tint to its original scope.
    const scope = outermost ?? fn;
    let occurrences = (tintEnabled || needsRelated) && editor.selection.isEmpty
      ? await computeTint(doc, pos, needsRelated ? undefined : scope) : [];
    if (needsRelated && occurrences.length === 0 && editor.selection.isEmpty) {
      occurrences = await computeTint(doc, pos, scope);
    }
    const tint = tintEnabled ? occurrences.filter((item) => !scope || scope.range.contains(item.range.start)) : [];
    const declarations = options.enabled && (options.keepInnerFunctionDeclarations || options.keepRelatedFunctionDeclarations ||
      (options.dimOutsideFunction && options.keepFunctionDeclarations))
      ? await findFunctionDeclarations(doc) : [];
    if (token !== pipelineToken) {
      return;
    }
    const segments = fn ? segmentCache.get(doc, fn.range) : [];
    // occurrences outside fn light their segment of the outermost function as islands
    const outerTree =
      fn && outermost && !outermost.range.isEqual(fn.range)
        ? segmentCache.get(doc, outermost.range)
        : [];
    const spot = spotlight.compute(
      fn,
      segments,
      pos.line,
      occurrences.map((t) => t.range.start.line),
      outerTree,
      declarations,
      doc.lineCount - 1,
    );
    segmentsView.update(doc, fn, segments, pos.line, spot);
    void segmentsView.revealCursor();
    compositor.setTransient(doc.uri, { tint, spotlight: spot });
    compositor.clearTransientExcept(doc.uri);
    compositor.renderVisible();
  }

  function scheduleRefresh(editor?: vscode.TextEditor): void {
    const target = editor ?? vscode.window.activeTextEditor;
    if (!target) {
      return;
    }
    if (debounceTimer) {
      clearTimeout(debounceTimer);
    }
    debounceTimer = setTimeout(() => void refresh(target), REFRESH_DEBOUNCE_MS);
  }

  // ---- commands --------------------------------------------------------------
  registerHighlighterCommands(context, repo, compositor);
  registerSkeletonFoldCommands(context, segmentCache, {
    afterFold: () => segmentsView.collapseAllTree(),
    afterUnfold: () => segmentsView.expandAll(),
  });
  registerGoToSegment(context, segmentCache);
  registerSegmentMarkCommands(context, repo, compositor);
  registerSegmentFoldCommands(context);
  registerEntryCommands(context, entries);
  registerTrailCommands(context, trailView);
  const applySpotlight = async (options: SpotlightOptions): Promise<void> => {
    await spotlight.setOptions(options);
    syncSpotlightUi();
    scheduleRefresh();
  };
  const setSpotlight = async (level: SpotlightLevel): Promise<void> => {
    await spotlight.setLevel(level);
    syncSpotlightUi();
    scheduleRefresh();
  };
  context.subscriptions.push(
    vscode.commands.registerCommand('sightread.spotlightSelect', async () => {
      const options = await pickSpotlightOptions(spotlight.currentOptions);
      if (options) { await applySpotlight(options); }
    }),
    vscode.commands.registerCommand('sightread.spotlightSelectInactive', () =>
      vscode.commands.executeCommand('sightread.spotlightSelect')),
    vscode.commands.registerCommand('sightread.spotlightToggle', () =>
      applySpotlight({ ...spotlight.currentOptions, enabled: !spotlight.currentOptions.enabled })),
    vscode.commands.registerCommand('sightread.spotlightOff', () => setSpotlight(0)),
    vscode.commands.registerCommand('sightread.spotlightFunction', () => setSpotlight(1)),
    vscode.commands.registerCommand('sightread.spotlightSegment', () => setSpotlight(2)),
    vscode.commands.registerCommand('sightread.spotlightSegmentVar', () => setSpotlight(3)),
    vscode.commands.registerCommand('sightread.toggleVariableTint', async () => {
      const cfg = vscode.workspace.getConfiguration('sightread');
      const current = cfg.get('variableTint.enabled', true);
      await cfg.update('variableTint.enabled', !current, vscode.ConfigurationTarget.Global);
      scheduleRefresh();
    }),
    // internal: shared jump target for the sidebar views
    vscode.commands.registerCommand(
      'sightread.revealLocation',
      async (uriString: string, line: number) => {
        const doc = await vscode.workspace.openTextDocument(vscode.Uri.parse(uriString));
        const editor = await vscode.window.showTextDocument(doc);
        const pos = new vscode.Position(Math.min(line, doc.lineCount - 1), 0);
        editor.selection = new vscode.Selection(pos, pos);
        editor.revealRange(
          new vscode.Range(pos, pos),
          vscode.TextEditorRevealType.InCenterIfOutsideViewport,
        );
      },
    ),
  );

  // ---- events ----------------------------------------------------------------
  context.subscriptions.push(
    vscode.window.onDidChangeTextEditorSelection((e) => scheduleRefresh(e.textEditor)),
    vscode.window.onDidChangeActiveTextEditor((editor) => {
      if (editor) {
        compositor.render(editor);
        scheduleRefresh(editor);
      }
    }),
    vscode.window.onDidChangeVisibleTextEditors((editors) => {
      for (const editor of editors) {
        compositor.render(editor);
      }
    }),
    vscode.workspace.onDidChangeTextDocument((e) => {
      handleDocumentChange(e, repo, compositor);
      const active = vscode.window.activeTextEditor;
      if (active && active.document.uri.toString() === e.document.uri.toString()) {
        scheduleRefresh(active);
      }
    }),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('sightread')) {
        invalidateHarnessCache();
        compositor.refreshDimTypes();
        if (e.affectsConfiguration('sightread.palette')) {
          compositor.refreshAccentTypes();
          markersView.refresh(); // swatch icons are built per tree item
        }
        compositor.renderVisible();
        scheduleRefresh();
      }
    }),
  );

  syncSpotlightUi();
  compositor.renderVisible();
  scheduleRefresh();

  // exposed for integration tests only
  return {
    _test: {
      repo,
      segmentCache,
      compositor,
      spotlight,
      markersView,
      entries,
      entriesView,
      segmentsView,
      trailView,
    },
  };
}

export function deactivate(): void {}
