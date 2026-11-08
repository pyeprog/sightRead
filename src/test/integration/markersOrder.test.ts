import * as assert from 'assert';
import * as vscode from 'vscode';
import type { FileMarks } from '../../core/marks';
import type { Compositor } from '../../vs/compositor';
import type { MarkRepository } from '../../vs/markRepository';
import type { FileNode, MarkersViewFeature, MarksNode } from '../../vs/markersView';

interface TestApi {
  _test: {
    repo: MarkRepository;
    compositor: Compositor;
    markersView: MarkersViewFeature;
  };
}

async function getApi(): Promise<TestApi> {
  const extension = vscode.extensions.getExtension('WaylongLeon.sightread');
  assert.ok(extension, 'extension WaylongLeon.sightread not found');
  return (await extension.activate()) as TestApi;
}

function ids(view: MarkersViewFeature, parent?: MarksNode): string[] {
  return view.getChildren(parent).map((node) => {
    if (node.kind === 'file') { return node.uri.toString(); }
    return node.kind === 'guide' ? node.guide.id : node.mark.id;
  });
}

function child(view: MarkersViewFeature, parent: MarksNode, id: string): MarksNode {
  const node = view.getChildren(parent).find((entry) =>
    entry.kind === 'guide' ? entry.guide.id === id
      : entry.kind === 'mark' && entry.mark.id === id,
  );
  assert.ok(node, `missing child ${id}`);
  return node;
}

function repositorySnapshot(repo: MarkRepository): string {
  return JSON.stringify(repo.uris().map((uri) => [uri, repo.get(vscode.Uri.parse(uri))]));
}

async function move(
  view: MarkersViewFeature,
  source: readonly MarksNode[],
  target: MarksNode | undefined,
): Promise<void> {
  const cancellation = new vscode.CancellationTokenSource();
  try {
    const transfer = new vscode.DataTransfer();
    view.handleDrag(source, transfer, cancellation.token);
    await view.handleDrop(target, transfer, cancellation.token);
  } finally {
    cancellation.dispose();
  }
}

async function seedFiles(api: TestApi): Promise<[FileNode, FileNode, FileNode]> {
  const states: FileMarks[] = [
    {
      marks: [
        { id: 'late', accent: { kind: 'color', color: 'blue' }, startLine: 8, endLine: 8 },
        { id: 'step-two', accent: { kind: 'role', role: 'util' }, guideId: 'guide', order: 1, startLine: 6, endLine: 6 },
        { id: 'middle', accent: { kind: 'color', color: 'red' }, startLine: 2, endLine: 2 },
        { id: 'early', accent: { kind: 'color', color: 'yellow' }, startLine: 0, endLine: 0 },
        { id: 'step-one', accent: { kind: 'role', role: 'main' }, guideId: 'guide', order: 0, startLine: 4, endLine: 4 },
      ],
      guides: [{ id: 'guide', subject: 'Reading sequence', unit: 'file' }],
    },
    {
      marks: [{ id: 'other', accent: { kind: 'color', color: 'red' }, startLine: 1, endLine: 1 }],
      guides: [],
    },
    {
      marks: [{ id: 'last', accent: { kind: 'color', color: 'blue' }, startLine: 1, endLine: 1 }],
      guides: [],
    },
  ];
  const files: FileNode[] = [];
  for (const state of states) {
    const document = await vscode.workspace.openTextDocument({
      language: 'plaintext',
      content: Array.from({ length: 10 }, (_, index) => `line${index}`).join('\n'),
    });
    api._test.repo.set(document.uri, state);
    const node = api._test.markersView.getChildren().find((entry): entry is FileNode =>
      entry.kind === 'file' && entry.uri.toString() === document.uri.toString(),
    );
    assert.ok(node, 'seeded file should appear in the view');
    files.push(node);
  }
  return [files[0], files[1], files[2]];
}

suite('Markers view ordering', () => {
  let api: TestApi;

  setup(async () => {
    api = await getApi();
    api._test.compositor.setHiddenAccents(new Set());
    api._test.repo.clearAll();
    await vscode.commands.executeCommand('sightread.markersResetOrder');
  });

  teardown(async () => {
    api._test.compositor.setHiddenAccents(new Set());
    api._test.repo.clearAll();
    await vscode.commands.executeCommand('sightread.markersResetOrder');
  });

  test('reorders files and mixed marks/guides, appends to parents, and restores defaults', async () => {
    const [first, second, third] = await seedFiles(api);
    const { markersView: view, repo } = api._test;
    const original = repositorySnapshot(repo);
    const roots = [first, second, third].map((node) => node.uri.toString());
    const early = child(view, first, 'early');
    const late = child(view, first, 'late');
    const guide = child(view, first, 'guide');
    assert.deepStrictEqual(ids(view), roots);
    assert.deepStrictEqual(ids(view, first), ['early', 'middle', 'guide', 'late']);

    await move(view, [third], first);
    assert.deepStrictEqual(ids(view), [roots[2], roots[0], roots[1]]);
    await move(view, [third], undefined);
    assert.deepStrictEqual(ids(view), roots, 'dropping a file on the root appends it');
    await move(view, [second], first);
    assert.deepStrictEqual(ids(view), [roots[1], roots[0], roots[2]]);

    await move(view, [late], early);
    assert.deepStrictEqual(ids(view, first), ['late', 'early', 'middle', 'guide']);
    await move(view, [guide], late);
    assert.deepStrictEqual(ids(view, first), ['guide', 'late', 'early', 'middle']);
    await move(view, [guide], first);
    assert.deepStrictEqual(ids(view, first), ['late', 'early', 'middle', 'guide']);
    await move(view, [early], first);
    assert.deepStrictEqual(ids(view, first), ['late', 'middle', 'guide', 'early']);
    await move(view, [early], guide);
    assert.deepStrictEqual(ids(view, first), ['late', 'middle', 'early', 'guide']);
    assert.deepStrictEqual(ids(view, guide), ['step-one', 'step-two']);
    assert.strictEqual(repositorySnapshot(repo), original, 'display order must not mutate marks or guide steps');

    await vscode.commands.executeCommand('sightread.markersResetOrder');
    assert.deepStrictEqual(ids(view), roots);
    assert.deepStrictEqual(ids(view, first), ['early', 'middle', 'guide', 'late']);
    assert.strictEqual(repositorySnapshot(repo), original);
  });

  test('ignores unsupported, cancelled, and stale drags', async () => {
    const [first, second, third] = await seedFiles(api);
    const { markersView: view, repo } = api._test;
    const early = child(view, first, 'early');
    const late = child(view, first, 'late');
    const guide = child(view, first, 'guide');
    const step = child(view, guide, 'step-one');
    const other = child(view, second, 'other');
    const initialRoots = ids(view);
    const initialChildren = ids(view, first);
    const initialData = repositorySnapshot(repo);
    const invalidDrops: [readonly MarksNode[], MarksNode | undefined][] = [
      [[early], other],
      [[guide], second],
      [[early], undefined],
      [[first], early],
      [[step], early],
      [[early], step],
      [[early], early],
      [[guide], guide],
      [[first], first],
      [[early, late], guide],
      [[], late],
    ];
    for (const [source, target] of invalidDrops) {
      await move(view, source, target);
      assert.deepStrictEqual(ids(view), initialRoots);
      assert.deepStrictEqual(ids(view, first), initialChildren);
    }

    const cancellation = new vscode.CancellationTokenSource();
    const cancelledDrag = new vscode.CancellationTokenSource();
    const cancelledDrop = new vscode.CancellationTokenSource();
    try {
      await view.handleDrop(early, new vscode.DataTransfer(), cancellation.token);
      const dragTransfer = new vscode.DataTransfer();
      cancelledDrag.cancel();
      view.handleDrag([late], dragTransfer, cancelledDrag.token);
      await view.handleDrop(early, dragTransfer, cancellation.token);
      const dropTransfer = new vscode.DataTransfer();
      view.handleDrag([late], dropTransfer, cancellation.token);
      cancelledDrop.cancel();
      await view.handleDrop(early, dropTransfer, cancelledDrop.token);
      assert.deepStrictEqual(ids(view, first), initialChildren);
      assert.strictEqual(repositorySnapshot(repo), initialData);

      const initialState = repo.get(first.uri);
      const deletedSource = new vscode.DataTransfer();
      view.handleDrag([late], deletedSource, cancellation.token);
      repo.set(first.uri, { ...initialState, marks: initialState.marks.filter((mark) => mark.id !== 'late') });
      await view.handleDrop(early, deletedSource, cancellation.token);
      assert.deepStrictEqual(ids(view, first), ['early', 'middle', 'guide']);

      repo.set(first.uri, initialState);
      const deletedTarget = new vscode.DataTransfer();
      view.handleDrag([early], deletedTarget, cancellation.token);
      repo.set(first.uri, { ...initialState, marks: initialState.marks.filter((mark) => mark.id !== 'late') });
      await view.handleDrop(late, deletedTarget, cancellation.token);
      assert.deepStrictEqual(ids(view, first), ['early', 'middle', 'guide']);

      const deletedFileTarget = new vscode.DataTransfer();
      view.handleDrag([first], deletedFileTarget, cancellation.token);
      repo.set(third.uri, { marks: [], guides: [] });
      await view.handleDrop(third, deletedFileTarget, cancellation.token);
      assert.deepStrictEqual(ids(view), initialRoots.slice(0, 2));
    } finally {
      cancellation.dispose();
      cancelledDrag.dispose();
      cancelledDrop.dispose();
    }
  });

  test('reordering filtered lists preserves hidden marks and file groups', async () => {
    const [first, second, third] = await seedFiles(api);
    const { markersView: view, repo, compositor } = api._test;
    const original = repositorySnapshot(repo);
    const early = child(view, first, 'early');
    const late = child(view, first, 'late');
    compositor.setHiddenAccents(new Set(['color:red']));
    assert.deepStrictEqual(ids(view), [first.uri.toString(), third.uri.toString()]);
    assert.deepStrictEqual(ids(view, first), ['early', 'guide', 'late']);

    await move(view, [third], first);
    await move(view, [late], early);
    assert.deepStrictEqual(ids(view), [third.uri.toString(), first.uri.toString()]);
    assert.deepStrictEqual(ids(view, first), ['late', 'early', 'guide']);

    compositor.setHiddenAccents(new Set());
    assert.deepStrictEqual(ids(view), [third.uri.toString(), first.uri.toString(), second.uri.toString()]);
    assert.deepStrictEqual(ids(view, first), ['late', 'early', 'middle', 'guide']);
    assert.deepStrictEqual(ids(view, second), ['other']);
    assert.strictEqual(repositorySnapshot(repo), original);
  });
});
