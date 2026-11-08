<p align="center">
  <img src="./media/icon.png" width="120" alt="SightRead icon">
</p>

<h1 align="center">SightRead</h1>

<p align="center">
  A code-reading enhancer for the vibe-coding era — from a single block to the whole codebase.<br>
  Visual reinforcement so you read faster and better, AI guidance that points out what's worth reading, and route-finding that maps the code path from entry to feature.
</p>

<p align="center">
  <a href="https://marketplace.visualstudio.com/items?itemName=WaylongLeon.sightread"><img src="https://vsmarketplacebadges.dev/version/WaylongLeon.sightread.svg?label=VS%20Marketplace&amp;color=007ACC" alt="VS Marketplace"></a>
  <a href="https://marketplace.visualstudio.com/items?itemName=WaylongLeon.sightread"><img src="https://vsmarketplacebadges.dev/installs-short/WaylongLeon.sightread.svg" alt="Installs"></a>
  <a href="https://marketplace.visualstudio.com/items?itemName=WaylongLeon.sightread&amp;ssr=false#review-details"><img src="https://vsmarketplacebadges.dev/rating-star/WaylongLeon.sightread.svg" alt="Rating"></a>
  <a href="https://open-vsx.org/extension/WaylongLeon/sightread"><img src="https://img.shields.io/open-vsx/v/WaylongLeon/sightread?label=Open%20VSX" alt="Open VSX"></a>
  <a href="https://open-vsx.org/extension/WaylongLeon/sightread"><img src="https://img.shields.io/open-vsx/dt/WaylongLeon/sightread?label=downloads" alt="Open VSX Downloads"></a>
  <a href="https://github.com/pyeprog/sightRead/blob/main/LICENSE"><img src="https://img.shields.io/github/license/pyeprog/sightRead" alt="License"></a>
</p>

<p align="center"><b>English</b> | <a href="https://github.com/pyeprog/sightRead/blob/main/README-CN.md">简体中文</a></p>

<p align="center">
  <img src="./media/demo.webp" alt="SightRead">
</p>

<p align="center">
  <img src="./media/ai-guidance.webp" alt="AI-assisted reading demo">
</p>


## 💭 Why

<p align="center">
  <img src="./media/babel-towel.jpg" alt="babel">
</p>

> Those who don't read the code cannot steer the product, cannot control the quality of the project, and cannot learn anything.

You let an agent write the code — but if you never read that code, whatever it writes has nothing to do with you.
Idea is cheap, code is even cheaper these days. AI is your tool, not your master. And what still matters these days is your experience of your own adventure.

To be fair, reading or not reading the code is often not really a question — merely a choice of values.
This extension offers some visual assistance to those who still want to read code, hoping it helps you read faster and smoother.

Humans are no longer the main producers of code — machines are. Reading code, understanding it and making decisions is today's bottleneck. Facing a wall of code, an LLM can lay out the big structure and framework for you, but it cannot do the close reading for you (reading the detailed code costs the same as reading the LLM's summary of it).
SightRead strengthens the *human* ability to read itself, draping a layer of visual aids over your code (toggleable at any time) — so that, like a musician sight-reading a score, the logical picture surfaces the moment you see the code.
And in v1.4.0 I made a decision that betrays this very creed: AI-assisted reading is in. But it is not one of those revolting things that chew the code up and feed it into your mouth — it only, with restraint, tells you what deserves a close read and what you can let go. The core is still: **you** understand the code.

<p align="center">
  <img src="./media/brain.gif" alt="a head full of universe">
</p>

## ✨ Features

Orthogonal features, each providing a different kind of visual assistance (see design.md §2):

- 🦴 **Skeleton fold** — quickly fold and unfold the existing blocks inside a function. When reading a function, fold everything first to see its large structure, then expand the blocks you're interested in and read them closely.
- 🖍️ **Highlighter (marks)** — for the hard-to-read, tricky blocks: swipe a highlighter mark over them first (`⌘K 1`–`5` drop one of the five colors directly), optionally with a short note saying what the block does. Manual marks and AI guide steps are one model: the same rendering, the same `Filter Marks…` (hide any color or role everywhere at once), the same edit rule — an edit deletes exactly the marks it touches, the rest shift along. Two color bands to choose from (`sightread.palette`: vivid / soft), each with separate dark- and light-theme values.
- 🎯 **Variable tint** — within the context of the enclosing function, outlines the symbol under the cursor, so you can see at a glance where this variable was created and where it is used.
- 🔦 **Spotlight** — toggle with `⌘K ⇧L` (`Ctrl+K Shift+L` on Windows/Linux) or the status-bar eye. Press `⌘K L` or open `SightRead: Spotlight: Configure Effects…` (also in the Segments title bar) for a multi-select QuickPick: a master switch, two dimming targets (outside the function / other segments inside it), and four bright exceptions (other function declarations / inner function declarations / related segments / related declarations). Exceptions combine. Enter saves and applies; Escape cancels the draft. Choices and enabled state persist per workspace; switching off preserves the combination.
- 🧩 **Auto segmentation** — splits a function into a **recursive structure** by blank lines + keywords, so the Segments panel can show the function's large structure; click a node to jump to that block. Next to each node, a dimmed detail text shows its condensed condition or expression (hover for the full header line). The panel follows your cursor — the segment under it gets selected, and with the spotlight on, unrelated segments dim in the panel just like in the editor.
- 🚪 **Entry points** — read a file starting from where the outside world calls in, instead of from line one. A CodeLens above each entry declaration reads `» entry — 3 external refs`; click it to peek those references. Each top-level symbol is classified by where its references live: referenced from another file → entry; referenced only within the file → no lens; no references anywhere → a dimmed `suspected entry` (framework hooks like `activate`, route handlers — or dead code). `Go to Entry Point…` lists every entry of the file on demand, and the **Entry Points** view (collapsed by default) keeps them on screen for code review — an entry class expands to the methods the outside world calls, and a **Module** group lists the ways into the whole directory: every symbol referenced from outside it, plus barrel re-exports.
- 🧭 **Trail** — a sidebar view that turns your navigation into a call map, while it is open: jump to a definition and the callee appears under the function you came from; jump to a reference and the caller becomes the parent. No project scan — only the structural jumps you actually make are recorded (each one verified against the definition provider), so the structure emerges as you read. Children are ordered by call site and show the line in the caller where they are called (`↙ L88`, right-click → `Go to Call Site` to jump there); nodes whose body carries a highlighter mark are tinted in the mark's color, and the view follows your cursor — the node you are inside gets selected. The trail lives in memory only and is discarded when the window closes.
- 🤖 **AI-assisted reading** — the extension's optional AI layer, with one philosophy: signposts only, never a translation of the code. Three commands, all driving a coding-agent CLI you already have (`claude` (Claude Code), `codex` (Codex CLI), `opencode`, `pi`, `cursor-agent`, `devin`, `aider`, `agy` — auto-detected, custom commands configurable), headless; you log in or configure an API key yourself beforehand.
  - `SightRead: Interpret Current (AI)` — the code at the cursor — a function, a class, or the whole file — gets annotated **in place** as role-colored steps: where the main body is, what is setup / fallback / special-case handling, and *why* each core entity exists. The steps are ordinary marks: edit their notes, delete them one by one, filter them by role; the guide hangs under the Markers view.
  - `SightRead: Find Logic Routes (AI)` — type a reading goal ("how does X work?"); the agent explores the repository read-only and lays a **planned route** into the Trail view: a dim tree starting at the entry, ★ marking the hops that actually implement the goal, the AI's why-note on hover. The symbol under your cursor rides along in the prompt, so the goal may just say "it" ("who calls it?"). Planned hops light up as you actually read them; real jumps confirm the planned edges. Routes coexist — the goal of the route you are reading shows above the tree.
  - `SightRead: Trace Back to Entries (AI)` — the reverse: every entry that reaches the code under your cursor, laid out as chains converging on it (★ marks the entries). Route commands need a harness with read-only exploration — builtin for `claude` / `codex` / `opencode` / `devin` / `agy`, or a custom profile declaring `exploreArgs`; raw responses and any dropped hops are logged to the "SightRead" output channel.
- 🗂️ **Sidebar** — the SightRead activity-bar container holds four views: **Segments** (the current function's segment tree), **Markers** (every mark and AI guide in the workspace), **Trail** (the call structure you have walked, plus AI-planned routes) and **Entry Points** (the current file's entries plus the module's — collapsed until you review). Together they naturally cover what Outline does — where Outline lists every symbol unfiltered, SightRead shows you the real structure of the code you are actually reading.

## ⌨️ Commands

All commands live under the `SightRead:` prefix in the Command Palette. The everyday ones are also in the editor right-click menu (**SightRead** submenu) and on the sidebar view title bars.

| Command | What it does |
|---|---|
| `SightRead: Fold Skeleton` / `Unfold Skeleton` | fold every block inside the current function to see its large structure, and unfold them again |
| `SightRead: Mark Selection with Color…` | highlighter-mark the selection, picking a color |
| `SightRead: Mark Selection with Note…` | pick a color and attach an optional note |
| `SightRead: Mark Selection: Yellow` … `: Purple` | drop that color directly (one command per color) |
| `SightRead: Edit Marker Note` | attach or edit the short note on the mark under the cursor |
| `SightRead: Remove Markers in Selection` | clear marks touching the selection |
| `SightRead: Remove Markers in Current Function` | clear marks in the enclosing function |
| `SightRead: Remove Markers in File` | clear marks in the current file |
| `SightRead: Clear All Markers and Guides` | clear every mark and AI guide in the workspace |
| `SightRead: Filter Marks…` | multi-select which colors and AI roles stay visible; unchecked ones disappear everywhere — editor, views, label tints |
| `SightRead: Interpret Current (AI)` | AI-annotate the function / class / file at the cursor with role-tagged signposts |
| `SightRead: Find Logic Routes (AI)` | type a reading goal; the agent explores the repo and seeds a planned (dim) route into the Trail view |
| `SightRead: Trace Back to Entries (AI)` | list every entry that reaches the code under the cursor, as chains in the Trail view |
| `SightRead: Spotlight: Configure Effects…` | configure effects and the master switch in a multi-select picker |
| `SightRead: Toggle Spotlight` | turn Spotlight on or off, preserving effect choices |
| `SightRead: Spotlight: Off` / `: Function` / `: Segment` / `: Segment + Variables` | apply legacy presets; Off preserves effect choices |
| `SightRead: Toggle Variable Tint` | turn occurrence outlining on or off |
| `SightRead: Go to Segment…` | QuickPick over the current function's segments |
| `SightRead: Go to Entry Point…` | QuickPick over the file's entry points |
| `SightRead: Clear Trail` | discard the recorded call map, planned routes included |

View items carry their own right-click actions: marks — `Edit Note` and an inline delete; segments — `Mark…` / `Mark with Note…` / `Fold Inside` / `Unfold Inside` / `Remove Markers`; trail nodes — `Go to Call Site` and an inline remove.

In **Markers**, drag a file onto another file to place it before that file; drag a manual mark or a whole AI guide onto a sibling in the same file to place it before that item. Drop a file on empty space to move it to the end, or drop a mark/guide on its own file header to move it to the end of that file. The order is saved per workspace, and new items follow the manually ordered items. Guide steps keep their original order. Use **Reset Marker Order** in the view's `…` menu or command palette to restore the default file order and code-line order within each file.

## ⌨️ Default keybindings

One `⌘K` chord family (`Ctrl+K` on Windows/Linux):

| Keys | Action |
|---|---|
| `⌘K 1` … `⌘K 5` | mark the selection yellow / red / green / blue / purple |
| `⌘K C` | mark the selection, picking a color |
| `⌘K N` | mark the selection, color + note |
| `⌘K ⌫` | remove the marks the cursor/selection touches |
| `⌘K G` | interpret current (AI) |
| `⌘K L` | configure Spotlight effects |
| `⌘K ⇧L` | toggle Spotlight, preserving effect choices |
| `⌘K [` / `⌘K ]` | fold / unfold skeleton |

Note for Cursor users: Cursor binds bare `⌘K` to inline edit, which shadows every `⌘K` chord while the editor has focus — rebind Cursor's `⌘K` to use these there.

## ⚙️ Settings

| Setting | Default | |
|---|---|---|
| `sightread.palette` | `vivid` | color band for all mark accents (`vivid` / `soft` — same hues, calmer chroma), each with dark- and light-theme values |
| `sightread.marker.notePosition` | `lineEnd` | mark note at line start or line end |
| `sightread.spotlight.defaultMode` | `off` | initial preset before workspace choices are saved (off / seg+var / seg / fn) |
| `sightread.spotlight.functionDimOpacity` | `0.15` | dim level outside the function |
| `sightread.spotlight.segmentDimOpacity` | `0.4` | dim level for non-related code in the function |
| `sightread.spotlight.siblingDimOpacity` | `0.6` | dim level for siblings of the cursor's segment |
| `sightread.entries.codeLens` | `true` | the `» entry — N external refs` CodeLens above entry declarations; toggle with the leftmost Entry Points title button or `SightRead: Toggle Entry Point Labels` |
| `sightread.entries.showSuspected` | `true` | show "suspected" entries (symbols with no references found) |
| `sightread.entries.languageHints` | `true` | classify no-reference symbols by language syntax (`export`/`pub`, Go capitalization, `_` prefix) |
| `sightread.variableTint.enabled` | `true` | occurrence outlining on cursor move |
| `sightread.guide.harness` | `auto` | which coding-agent CLI runs AI Interpret and route planning; `auto` probes `claude` → `codex` → `opencode` → `pi` → `cursor` → `devin` → `aider` → `agy` |
| `sightread.guide.customHarnesses` | `{}` | add your own harness profiles, or replace builtin ones by name; declare `exploreArgs` to enable route planning |
| `sightread.guide.model` | *(empty)* | model passed to every harness as `--model`; the value's vocabulary belongs to the chosen CLI; empty = its default model |
| `sightread.guide.language` | *(empty)* | language of AI notes and summaries; empty = English |
| `sightread.guide.promptTemplate.function` / `.class` / `.file` / `.route` / `.trace` | *(empty)* | custom instructions per interpret unit / route scenario; the JSON output contract is always appended by SightRead |

## 🛠️ Development

```bash
npm install
npm run compile     # type-check + lint + bundle
npm run test:unit   # fast pure-logic tests (mocha)
npm test            # full integration tests in a VS Code host
```

Press `F5` in VS Code to launch the Extension Development Host.

- `npm run watch` — incremental build (esbuild + tsc type-checking in parallel)
- `npm run package` — production bundle

Architecture (see design.md §四): `src/core/` is pure logic (segmentation, marker math, focus algebra — unit-tested, zero vscode imports); `src/vs/` is the platform layer, with **all** decoration rendering flowing through a single compositor.
