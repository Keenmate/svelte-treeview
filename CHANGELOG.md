# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [5.0.0-rc18] - 2026-11-22

### Changed — vendored core resynced to the 1.0.0 content (2026-12-01)

- **Theme / breakpoints are page settings:** `window.components.theme = 'dark' | 'light' | 'auto'` replaces `setThemeMode()` / `getThemeMode()`, and `window.components.breakpoints = { mobile, tablet, desktop } | null` replaces `configureBreakpoints()`. The three functions are no longer exported. `getThemeContext` / `observeThemeContext` stay.
- **Platform from `navigator.platform` first:** a browser whose user agent claims a Mac on another OS (Playwright's WebKit on Windows, UA spoofing) gets Ctrl shortcuts and Ctrl labels again. `window.components.os` overrides it page-wide.
- **Page loader hook:** `window.components.renderLoadingCallback` now also gets `ctx.labels`, `ctx.isReadonly` and `ctx.isDisabled`, like core's components.
- Internal: unit tests use core's `/testing` helpers (vendored, not shipped); docs/CORE-SYNC.md has the details.

### Changed — one focus color for every focus mark (2026-12-01, = web-treeview)

- New `--stv-focus-color`: the contract's `--base-focused-outline-color` (base-css-variables 2.3.0), else web-multiselect's 3:1 formula on the accent. The row ring (`--stv-focused-outline`), the checkbox ring (`--stv-checkbox-focus-ring-color`, was a 25 % accent tint) and the ⓘ button (new `:focus-visible` ring; it had the browser default) draw with it. The `--base-outline-width` fallback is the contract's 2px (was 1px).

### Changed — shortcuts use the platform's modifier: Ctrl, or ⌘ / Option on macOS (2026-12-01, = web-treeview)

- Copy / cut / paste and select-all are core `Mod` shortcuts: `Mod+C` / `Mod+X` / `Mod+V` / `Mod+A` = ⌘ on Apple platforms, Ctrl elsewhere. Before, Ctrl **and** Meta worked everywhere — Ctrl+C copied on a Mac and Win+C was claimed on Windows. The CUA aliases (Ctrl+Insert, Shift+Insert, Shift+Delete) stay.
- Delete also answers to `Mod+Backspace` (⌘⌫, like Finder): a Mac keyboard's "delete" key sends Backspace, so the tree's Delete needed Fn.
- A copy-drag (`isCopyAllowed`) reads Option on Apple platforms (Finder's copy modifier; Ctrl+press there is the secondary click), Ctrl elsewhere.

### Changed — the empty drop zone has web-treeview's look (2026-12-01)

- The empty-tree drop placeholder (`isEmptyDropPlaceholderShown`, or any drag over an empty tree) now looks like web-treeview's: an icon above the label, a thin 45% dashed accent border and a calmer tint at rest; engaged (hover / a drag over it) = a soft radial spotlight, a solid border, a lift shadow and a small icon bob (stops under `motion="none"`). New tokens `--stv-drop-placeholder-accent`, `-icon`, `-icon-size`, `-border-style-hover`; `-border`, `-bg`, `-bg-hover` and `-box-shadow-hover` have new defaults (`-bg-hover` is now a gradient, so the zone uses `background`, not `background-color`). Guarded by e2e/drop-target-tokens.spec.ts (= web-treeview's spec).
- Internal: `/test/disabled-readonly` and `/test/keyboard-nav` read their query string while rendering, so they are no longer prerendered (the build reported a 500 for each).

### Added — drops from outside the tree: `isExternalDropEnabled` + `onExternalDrop` (2026-11-30, = web-treeview)

- Since rc18 the tree's drag is a pointer drag, which never leaves its page — and nothing from outside could be dropped on a tree. `isExternalDropEnabled` (default `false`) accepts native browser drops: files from the desktop, text, a link or HTML from another page or app. `onExternalDrop(ctx)` gets `{ target, position, external: { types, files, data }, event }` (`target` null = the tree root; `data` = every non-file type's string) — the library inserts nothing. The drop lands on the node under the pointer (its allowed positions apply, floating pads too), else the tree root; the usual glow / pads / empty-zone visuals show while dragging over. `getIsExternalDropAllowedCallback(ctx)` can refuse by target or type (only `ctx.types` is known before the drop). Off while `dragDropMode` is `'none'`, disabled or read-only. New types `ExternalDropData`, `ExternalDragOverContext`, `ExternalDropContext`. Guarded by e2e/external-drop.spec.ts + /test/external-drop.

### Changed — the `shouldHighlightOnPageDrag` state is `drop-active` (2026-11-30, = web-treeview / web-dropzone)

- Core rc26 renamed the page-drag highlight state from "armed" to `drop-active`; web-treeview and web-dropzone follow it, and so does this mirror: `.stv__container--armed` → **`.stv__container--drop-active`**, `data-armed` → **`data-drop-active`**, `controller.isArmed` → **`controller.isDropActive`**, `--stv-drop-placeholder-bg-armed` / `-border-color-armed` → **`--stv-drop-placeholder-bg-drop-active`** / **`-border-color-drop-active`**. Guarded by e2e/highlight-on-page-drag.spec.ts.

### Fixed — a cross-tree drop's node refs came from the wrong tree (2026-11-30, both libraries)

- For a node dragged in from another tree, `onNodeDrop` / `beforeDropCallback` built `ctx.dragged[]` by looking the source paths up in the **target** tree. You got `node: null`, or — when the target has a node at the same path (`"1"`, `"1.2"`, …) — an unrelated node of the target tree. `ctx.source.parent` / `.siblings` were looked up the same way. Every ref of a cross-tree drop is now built by the tree that owns the node (through the tree registry): the live source node, its parent and its siblings — as web-treeview already did for `dragged`. Guarded by e2e/event-context.spec.ts (the target tree now shares paths with the source).
- How event refs behave is now documented (usage.md → "Event refs are live"): they are the tree's own nodes, not copies — read them during the callback, change data through `updateNode()` / `moveNode()` / `removeNode()`, and keep the `path` (or your id) rather than the node.

### Fixed — a copy-drop skipped `nodeOutputTransformationCallback` (2026-11-30, = web-treeview)

- A Ctrl+drag copy (same tree, or across trees with the library placing it) ran only the destination's `nodeInputTransformationCallback`, so data the output transform redacts on Ctrl+C travelled with a dragged copy. A copy-drop now runs the SOURCE tree's output transform first (on a detached snapshot, phase `'output'`), then the input transform — as documented, and as web-treeview does. Guarded by e2e/drag-drop.spec.ts "cross-tree AUTO-copy" (+ the source-transform toggle on /test/drag-drop section-xtree-copy).

### Removed — unused drag-over / drop-validity classes (2026-11-30, both libraries)

- `.stv__node-content--drag-over`, `--drop-valid` and `--drop-invalid` were styled but never applied by the tree, so they did nothing. Removed with the variables only they read: `--stv-drag-over-border`, `--stv-drop-valid-border-color`, `--stv-drop-invalid-bg`, `--stv-drop-invalid-border-color`. The drop-target look is `dragOverNodeClass` (`--dragover-highlight` / `--dragover-glow`) and the glow / floating drop zones; `--stv-drop-valid-bg` stays (`--stv-drag-over-bg` falls back to it).

### Fixed — the `nodeTitleOverflow: 'info'` button grew its row under a page-wide button style (2026-11-29)

- The ⓘ is a light-DOM `<button>`, so a page or design-system rule like `button { min-height: … }` (the examples kit's control height) made it 36px tall and those rows taller than the rest. `.stv__node-info` now resets `min-width` / `min-height`. web-treeview's button lives in its shadow root and was never affected.

### Added — `shouldHighlightOnPageDrag` (2026-11-29, = web-treeview's `highlight-on-page-drag`)

- A tree with `shouldHighlightOnPageDrag` arms while a node is dragged anywhere on the page, in any tree: the container gets `.stv__container--armed` + `data-armed`, `controller.isArmed` turns true, and an empty tree shows its drop zone at once, tinted with the new `--stv-drop-placeholder-bg-armed` / `--stv-drop-placeholder-border-color-armed` (the zone under the pointer keeps the engaged look). It clears when the drag ends (drop, Escape). Never armed with `dragDropMode="none"`, `isDisabled` or `isReadonly`. Guarded by e2e/highlight-on-page-drag.spec.ts + /test/highlight-on-page-drag.

### Fixed — a moved row showed its old order value (2026-11-29, both libraries)

- A before / after move or drop with `orderMember` writes a new order value into the node's data, but the row was not re-rendered, so a `nodeTemplate` that shows the value kept the old number. The node's `_rev` is now bumped with the write. Unit test `insert-ops.test.ts`.

### Fixed — an empty drop zone in another tree stayed engaged

- Dragging over another tree's empty drop zone and then away from it (or cancelling the drag there) left that zone in its engaged look. It now disengages like a hovered row.

### Changed — a before / after placement without `orderMember` lands where it sorts (2026-11-28, both libraries)

- In a tree that auto-sorts (the default) and has no `orderMember`, a before / after `insertNode` / `insertBranch` used to place the node exactly — until the next re-sort of that parent quietly undid it; moves and pastes already landed where they sort. All of them now follow one rule (= web-treeview, which changed the same way): a position is kept only with `orderMember` (the tree writes an order value between the neighbours, which you can save) or `isSortingEnabled={false}` (no auto-sort; with `orderMember` the values are still written). The default stays sorting on.

### Added — `isDisabled` / `isReadonly` (2026-11-28, = web-treeview's `disabled` / `readonly`)

- `isDisabled`: no user interaction at all — no check, select, expand / collapse, drag, drop, clipboard, context menu or keyboard. The tree leaves the tab order (`aria-disabled="true"`), focus inside it moves out, an open context menu closes, and it is dimmed through the new `--stv-disabled-tree-opacity` (→ `--stv-disabled-opacity` → `--base-disabled-opacity`). Class `.stv__container--disabled`.
- `isReadonly`: the user can't change the data — no check (click, Space, row-click toggle), no drag out or drop in, no cut / paste / delete (shortcuts, and the built-in menu items show disabled), no sort from the menu. Focus, keyboard navigation, expand / collapse, selection and Ctrl+C keep working; not dimmed. Class `.stv__container--readonly`.
- Calls from code work under both. The render snippets' ctx (`NodeRenderContext`) gains `isReadonly` / `isDisabled`. Guarded by e2e/disabled-readonly.spec.ts + /test/disabled-readonly (the same scenarios as web-treeview's).

### Fixed — a duplicate path keeps the first row (2026-11-28, = web-treeview)

- Of two rows with the same path, `insertArray` (the `nodes` prop) and `addBranch` now keep the **first in input order** and report the later ones in `failed` (`Duplicate path: …`). Before, the rows were sorted first — siblings by label — so the survivor was whichever label sorted first, and `insertResult.failed` could name the row you expected to see. Unit test `insert-ops.test.ts`; `e2e/data.spec.ts` (its fixture now really sorts).

### Changed — `idMember` / `pathMember` / `displayValueMember` default to `'id'` / `'path'` / `'displayValue'` (2026-11-28, = web-treeview)

- `idMember` and `pathMember` were required and `displayValueMember` unset; they now default to web-treeview's names, so data shaped `{ id, path, displayValue }` needs no mapping. A node without the `displayValue` field falls through to `getDisplayValueCallback`, then `labels.noDisplayValue`, as before. Passing the props explicitly works as always.

### Added — `navigationPreset`: the WAI-ARIA arrow keys (2026-11-27, = web-treeview)

- New prop `navigationPreset: 'classic' | 'wai-aria'`. `'classic'` (default) is the behavior so far: → opens a node and moves into it, ← goes to the parent without collapsing. `'wai-aria'` is the WAI-ARIA tree pattern screen-reader users expect: → on a closed node opens it and keeps focus, on an open node moves to its first child; ← on an open node collapses it and keeps focus, on a closed node or a leaf moves to the parent; `*` expands every sibling. Enter, Backspace, Space, Home / End and PageUp / PageDown are the same in both. Three new navigation methods carry it — `expandOrFocusFirstChild`, `collapseOrFocusParent`, `expandSiblings` — on `<Tree>`, the controller and `navigationOverrides`; type `NavigationPreset`. docs/accessibility.md; guarded by e2e/keyboard-nav.spec.ts (`?preset=wai-aria`).
- New prop `keyBindings` rebinds keys on top of the preset: a key chord in the context-menu shortcut syntax (`'Plus'`, `'Shift+End'`, `'*'`) → the NAME of a navigation action, or `null` (the tree ignores the key). The names are a closed set (`NAVIGATION_ACTIONS`); anything else is warned about and ignored, so a binding never runs code of its own — what an action does stays `navigationOverrides`' job. Merged per chord over the preset; the built-in maps are exported frozen (`CLASSIC_KEY_BINDINGS`, `WAI_ARIA_KEY_BINDINGS`, `KEY_BINDING_PRESETS`) to spread into your own preset. Types `NavigationAction`, `TreeKeyBindings`. Guarded by e2e/keyboard-nav.spec.ts ("keyBindings").
- The navigation keys now match their modifiers exactly: Ctrl+ArrowDown, Alt+Home, Shift+ArrowRight … no longer move focus as if the modifier weren't held (bind them in `keyBindings` if you want them).

### Changed — `clickBehavior: 'expand'` selects leaves and honours Ctrl / Shift (2026-11-27, = web-treeview)

- In `'expand'` mode a plain click on a folder still only expands / collapses it — the selection and focus stay where they were — but a click on a **leaf** now selects + focuses it, and **Ctrl / Shift clicks** select (toggle / range) on any row, as in the other modes. Before, `'expand'` ignored every click that didn't expand, so nothing could be selected with the mouse. `onNodeDoubleClick` now fires on a folder in `'expand'` mode too, and the double-click's 2nd click is consumed (the folder ends up toggled once, not opened and closed again). A Ctrl / Shift click breaks a double-click in the making. svelte-treeview-canvas routes its own clicks and is unchanged. Guarded by e2e/interaction.spec.ts.

### Fixed — no "No data" flash for a tree that has data (2026-11-27)

- `<Tree>` hands `nodes` to its engine in an `$effect`, which doesn't run on the server, so the server-rendered HTML (and the first paint before hydration) showed the empty-state "No data" for a tree that did have data. The empty state now stays blank until the engine has the data; a really empty tree still shows "No data" once hydrated. web-treeview never showed it (its element stays hidden until ready). Guarded by e2e/page-labels.spec.ts.

### Added — `--stv-node-label-font-weight` (2026-11-27, = web-treeview)

- The built-in label's weight is now a token, `--stv-node-label-font-weight` (default `--stv-font-weight-normal` → `--base-font-weight-normal`, 400 — unchanged look). New `--stv-font-weight-normal`. web-treeview drew its labels at 500 and now defaults to 400 too, so the same tree looks the same in both; set `500` for the heavier look. Guarded by e2e/regressions.spec.ts.

### Added — Ctrl/Cmd+A selects every visible node (2026-11-27, = web-treeview)

- In `selectionMode: 'multiple'` Ctrl+A (Cmd+A on a Mac) selects every visible selectable node, as web-treeview always did (`selectAll()`; nothing in single mode). Guarded by e2e/keyboard-nav.spec.ts.

### Fixed — ← / → swap in a right-to-left tree (2026-11-27, = web-treeview)

- In a `dir="rtl"` tree ArrowLeft now moves forward (into a node) and ArrowRight back, as the WAI-ARIA tree pattern and web-treeview do. They were not swapped. Guarded by e2e/keyboard-nav.spec.ts (`?dir=rtl`).

### Documented — the library places a cross-tree copy drop; check `ctx.dropped` (2026-11-27)

- Since rc13 a cross-tree COPY drop (Ctrl+drag, or `beforeDropCallback` returning `{ operation: 'copy' }`) is inserted by the library (`shouldAutoHandleCopy`, default `true`), and `onNodeDrop`'s `ctx.dropped` holds the new copies. An app that still inserts the dragged nodes itself in `onNodeDrop` gets two copies per drop. Insert only when `ctx.dropped` is `null`, or set `shouldAutoHandleCopy={false}` to keep placing them yourself. A cross-tree MOVE is unchanged: `ctx.dropped` is `null` and the app places the nodes. docs/usage.md `onNodeDrop`.

### Changed — the event order of a click (2026-11-27, = web-treeview)

- A node click now fires, synchronously and in this order: `onNodeClick` → `onSelectionChange` (+ `onCheckedChange` without checkboxes) → `onFocusChange` → with `clickBehavior: 'expand-and-focus'`, `onNodeExpand` / `onNodeCollapse` + `onExpandedChange`. Before, `onFocusChange` came first. The state (focus, selection) is applied before any of them, so every handler reads the new values — like a native click → change. Guarded by e2e/event-context.spec.ts.

### Changed — row spacing defaults = web-treeview (2026-11-27)

- The default row geometry now matches web-treeview to the pixel, so the same tree looks the same in both:
  - `--stv-toggle-icon-width` 17px → **24px** (the toggle column reserved on every row);
  - `--stv-toggle-icon-size` 16px → **12px** (`--stv-font-size-xs`, the chevron glyph);
  - `--stv-toggle-icon-margin-right` 2.5px → **0**;
  - `--stv-node-padding` 4px 4px → **4px 8px** (`--stv-spacing-sm` / `--stv-spacing-md`);
  - `--stv-node-icon-margin-right` 6px → **4px** (`--stv-spacing-sm`).
- A label now starts 8px further right on a plain row (48 vs 40px at level 2). To keep the old look, set the old values on `.stv__container`.
- `--stv-toggle-icon-width: 0` is a supported way to hide the chevrons (navigation-style trees): labels stay aligned, a row click and Enter still toggle (with `clickBehavior="select"` only a double-click or the keyboard expands). docs/theming.md; guarded by e2e/basic.spec.ts. Same in web-treeview.

### Fixed — setting the page-wide locale from a `$effect` no longer loops (2026-11-27)

- Assigning `window.components.locale` inside a Svelte `$effect` (e.g. a language switch: `$effect(() => { window.components.locale = lang === 'cs' ? cs : null; })`) killed the page with `effect_update_depth_exceeded`. Every tree's locale listener runs synchronously inside that assignment and bumped its label revision with `++`, which READ the revision inside the consumer's effect, so the effect depended on it and re-ran forever. The listener now only writes it (`untrack`).

### Fixed — cut rows are dimmed (2026-11-27)

- A cut (Ctrl+X / `cutNodes`) now dims its rows until they are pasted or the cut is cancelled (`cancelCut()` / Escape): `.stv__node-content--cut`, opacity `--stv-cut-opacity` (0.4) — as web-treeview does. Before, the tree kept `cutPaths` but drew nothing, so a demo or app had to dim the rows in its own `nodeTemplate`.

### Changed — the selection is core's `createSelection` (2026-11-26, REVIEW §4)

- The UI selection (`selectedPaths`, `selectionAnchor`, click / Ctrl / Shift handling, Shift+Arrow ranges) now runs on core's selection model — the same one web-treeview uses — instead of the tree's own copy. What changes:
  - **Ctrl+Shift+click** adds the anchor … node range to the selection (was: toggled the one node, like Ctrl+click).
  - **A plain click on an unselectable node** leaves the selection as it is (was: cleared it). Focus still moves there; Ctrl+click on it does nothing.
  - **Single selection mode holds at most one node, whoever writes it**: `selectNodes(paths)` selects the first of `paths` (replacing the old one), `selectAll()` does nothing, `selectNode(path, 'toggle' | 'range')` follows the single-mode rules (Ctrl on the selected node clears it, Shift is ignored). Before, the methods ignored `selectionMode` and could select several nodes in a single-mode tree.
  - `onSelectionChange` fires on a click only when the selection changed (was: on every click).
- Unchanged: `rangeSelectionMode` ('visual' ranges over the visible rows, 'logical' over every node depth-first), the first Shift action ranges from the focused node, `selectionAnchor` get / set.

### Changed — `sortCallback` gets one parent's children, on the initial load too (2026-11-26)

- `sortCallback` is the sibling rule everywhere: the tree calls it once per parent with that parent's children — on the initial load (was: once with the whole flat dataset), after a drop / `addNode` / move, and in `sortNodes` / `sortAll`. It only has to order siblings; the tree keeps parents before children itself, so the README's old "sort by level first" comparator isn't needed (it still works — inside one parent every node has the same level). Same as web-treeview.
- Faster initial sort: rows are grouped by parent and each group sorted (k · log k instead of one n · log n sort over everything), and the built-in rule reads each node's order / display value once instead of in every comparison. 50k rows, measured: ~28–90 ms by display value, ~5–8 ms with a numeric `orderMember` (a whole-set level-first comparator took ~240–300 ms).
- README: the sorting section explains the rule and the 50k-row options (`isSorted` with a database `ORDER BY`, a numeric `orderMember`).

### Changed — `dragDropMode` alone makes the rows draggable (2026-11-26)

- With `dragDropMode` on and no `isDraggableMember` / `getIsDraggableCallback` (or `isDropAllowedMember` / `getIsDropAllowedCallback`), every node can now be dragged and accepts drops — the node defaults are `isDraggable` / `isDropAllowed` `true`, as in web-treeview. Before, svelte also needed a member or callback saying yes, so `dragDropMode="self"` on its own did nothing. `dragDropMode` (default `'none'`) stays the switch; the members / callbacks now only say no per node. A member that is set but missing on a row still reads as not draggable (same as web-treeview).

### Changed — node tooltips and the ⓘ full-label popover are core's `createTooltip` / `createPopover` (2026-11-25)

- The `use:tooltip` action (node tooltips) is now a thin wrapper over core `createTooltip`, and the `nodeTitleOverflow: 'info'` reveal is core `createPopover` — the same ones web-treeview uses (they were hand-written copies that had fallen behind). New behaviour that comes with them:
  - **Tooltip:** fades out (`km-tooltip--hiding`, `data-placement` on the element); hides when a scroll moves its row; the first Escape hides a tooltip shown by keyboard focus (WCAG 1.4.13); the row gets `aria-describedby` while it shows; a follow-cursor tooltip scrolls with its row; mounts inside an open modal `<dialog>`.
  - **ⓘ popover:** closes on a scroll only when its row actually moved (not on a scroll inside it or of an unrelated scroller); Escape / an outside press go through core's overlay tree (one level per Escape, focus back on the ⓘ); closes when its row leaves the page.
  - `use:tooltip`'s parameters, the `.stv__tooltip` / `--visible` classes and the `--stv-tooltip-*` variables are unchanged.
- Fixed: **Enter / Space on a focused ⓘ** (or a button / link a `nodeTemplate` draws) were taken by the tree (expand / select) and never reached the button — keyboard users couldn't open the full label. They go to the control now. Same fix in web-treeview.
- Core `runAction`'s `emitAction` option is `dispatchAction` (core cf20659); internal.

### Fixed — four of the review's "plausible" bugs, reproduced and fixed (2026-11-25)

- **Filtered rows kept search-relevance order.** While a search filter was on, siblings came out in FlexSearch's ranking (an exact match jumped ahead of the siblings above it). The filtered view now keeps the tree's own order. (web-treeview already did.)
- **`checkedPaths` / `selectedPaths` bound at mount set no node flags.** The paths were stored before the rows existed, so nothing showed ticked / selected until the next change. They are applied after the first insert (a bound `checkedPaths` wins over the data's `isCheckedMember` seed).
- **A sibling-only `sortCallback` lost children on the initial load.** It received the whole flat dataset there, so sorting by name could put a child before its parent — the child then failed to insert as an orphan. Fixed by making `sortCallback` the sibling rule everywhere (below).
- **`moveNode` could overwrite a node in a batch.** When both the segment and the id collided, the `<segment>_<timestamp>` fallback wasn't re-checked, so two moves in the same millisecond landed on the same key. Same fix in web-treeview (there the two nodes shared a path).
- Not reproduced: a `nodes` array assigned inside `onNodesChange` is applied (e2e/plausible.spec.ts guards it).

### Changed — core re-synced to web-components-core rc26 (+ c2f5f83); core adoption (2026-11-24, REVIEW §4)

- Every vendored core module is re-synced to core `c2f5f83` (rc26 "the naming release" + its internal verbs): logging, environment, dom helpers, pointer drag, locale, icons, the context menu (`openMenu` — its phone sheet is now a modal session; `overlay/modal-session`, `dom/focus-trap`, `dom/z-index` vendored with it), actions / shortcut. `npm run check:core-sync`: everything in sync (the tooltip action and the info popover followed on 2026-11-25, above). Public renames that follow core: the export `observeLocale` → `observePageLocale`, `getMenuChildren` → `loadMenuChildren` (web-treeview gets them with its core upgrade).
- `beforeScrollCallback` (new, = web-treeview): runs before the tree scrolls a node into view on its own — `source` `'keyboard'` / `'scroll-to-path'` / `'paste'`, the scroll container core found, the options it will use; `false` skips, a partial replaces them. `scrollToPath` gains `shouldRevealContainer` (default `true`) and now scrolls the row's scroll container through core `scrollIntoContainer` (the page when there's none) instead of `scrollIntoView`; keyboard moves and the paste reveal use the same path (`scrollContainerToBox` in virtual scroll). A visible row no longer triggers a no-op `scrollTo`.
- Every `before*Callback` (copy, cut, paste, delete, checkbox toggle, drag start, drop, keydown, scroll) runs through core's before-callback runner: a hook that THROWS now rejects (logged) instead of crashing the operation half-way — a crashed `beforeDeleteCallback` no longer lets the delete through.
- Search: the built-in index folds text with core `normalizeSearchText` — `lodz` finds `Łódź`, `strasse` finds `Hauptstraße` (FlexSearch's `Charset.Normalize` left `ł` / `ß` / `æ` unfolded). Same as web-treeview.
- Perf logging is core's `createPerfLogger` (`STV:PERF`, the own 190-line timer copy is gone; the exported `perfStart` / `perfEnd` / `perfMeasure` / `perfSummary` / `enablePerfLogging` … stay). Its lines log at `debug` (were `info`); `enablePerfLogging()` sets `debug`.
- Internal: virtual-scroll range math is core `computeVirtualRange`; the row-animation / scroll-behavior tokens are read with core `readCssDurationMs` / `readScrollBehavior`; the last direct `console.*` calls go through the STV loggers.
- Announcement labels use web-treeview's `{ctx.count}` / `{ctx.name}` / `{ctx.target}` / `{ctx.searchTerm}` placeholders (the re-synced core `/locale` reads dotted paths).

### Changed — `controller.checkedPaths` / `getCheckedNodes()` are the folded set; new `allCheckedPaths` / `getAllCheckedNodes()` (2026-11-24)

- **One name per meaning for the checked set (REVIEW-2026-11-19 D-NC-14).** `checkedPaths` / `getCheckedNodes()` are the checked set as the tree reports it — folded by `cascadeCheckPolicy` — on every surface; the new read-only `allCheckedPaths` / `getAllCheckedNodes()` list every node that shows a tick (folders and their children), never folded. Before, svelte's public `controller.checkedPaths` and `getCheckedNodes()` returned the unfolded set while `bind:checkedPaths` / `onCheckedChange` were folded — in cascade mode with `'rolled-up'` / `'leaves'` a callback reading `ctx.controller.checkedPaths` saw a different set than the prop. Need every ticked node? Read `allCheckedPaths` / `getAllCheckedNodes()`. Same in independent mode or under `'all'` (nothing changes there). Engine internals: `#allCheckedPaths` (was `#checkedPaths`) / `#checkedPaths` (was `#emittedPaths`); the `emittedPaths` getter is gone. Same in web-treeview.

### Changed — one context type per event; `ContextMenuItem` / `ContextMenuDivider`; `VisualState` values (2026-11-24)

- `VisualState` values are `'checked'` / `'unchecked'` / `'indeterminate'` (were `'true'` / `'false'`, which read like the node's `isChecked` boolean in a log). It is the checkbox look the tree computes — data still feeds `isChecked` through `isCheckedMember`, so a `true` / `false` / `null` column is unaffected; only code comparing `node.visualState` to the raw strings `'true'` / `'false'` needs `VisualState.checked` / `.unchecked`. Same in web-treeview.
- One context type per event, no shared names: `onCheckedChange` takes `CheckedChangeContext` (was `SelectionChangeContext`, which stays for `onSelectionChange`), `beforeCutCallback` takes `BeforeCutContext` (was `BeforeCopyContext`, which now says `operation: 'copy'`), `onNodeCopy` / `onNodeCut` / `onNodeDelete` take `NodeCopyContext` / `NodeCutContext` / `NodeDeleteContext` (`ClipboardEventContext` is gone; delete's ctx has no `operation`). Same fields as before — only the type names change. (REVIEW-2026-11-19 §2b.) Same in web-treeview.
- The menu components are exported as `ContextMenuItem` / `ContextMenuDivider` (were `ContextMenuItemC` / `ContextMenuDividerC`).

### Changed — `removeNode(path)`, `removeBranch(path, { shouldKeepParent })`; the toggle's `--expanded` modifier (2026-11-24)

- `removeNode(path)` — its second parameter `includeDescendants` is gone: it never did anything (the node always left with its whole subtree). `removeBranch(path, options?)` takes `RemoveBranchOptions` `{ shouldKeepParent? }` instead of a bare boolean `keepParent` (no positional booleans — REVIEW-2026-11-19 §2b). A boolean is not accepted (no deprecated aliases in a major): `removeBranch(path, true)` → `removeBranch(path, { shouldKeepParent: true })`. Same in web-treeview.
- The expanded toggle glyph carries `stv__toggle-icon--expanded` (BEM modifier, as web-treeview's `wtv__toggle-icon--expanded`) instead of a bare `.expanded` class — update a stylesheet that targeted `.stv__toggle-icon.expanded`.

### Internal — handler names (2026-11-24)

- Private handlers are `_handle*` (`_handleNodeSelectClick`, `_handleCheckboxToggle`, `_handleNodeContextMenu`, `_handlePointerDrop`, `_handlePointerCancel`); the renderer plumbing `NodeCallbacks` members are `handleNodeContentClick` / `handleNodeSelectClick` / `handleCheckboxToggle` / `handleNodeContextMenu` / `handleToggleClick` (were past-tense `on*Clicked`); `calculateDropPositionFromEvent` → `computeDropPositionFromEvent`. ~55 comments / JSDoc that said "highlight" for the click selection now say "selection" (highlight = visual emphasis only, since rc16). Same handler names in web-treeview. (REVIEW-2026-11-19 §2b C-NC-9.)

### Added — ARIA tree semantics and screen-reader announcements (2026-11-24)

- The tree is now a WAI-ARIA tree, like web-treeview: the focused `.stv__container` is `role="tree"` (`aria-label` = the new label `ariaLabels.tree`, "Tree"; `aria-multiselectable` in `selectionMode: 'multiple'`), every row is a `role="treeitem"` with `aria-level`, `aria-posinset` / `aria-setsize` (over the visible siblings — the whole list, not the virtual-scroll window), `aria-expanded` (parents only), `aria-selected` and, when checkboxes are shown, `aria-checked` (`mixed` = indeterminate). Focus stays on the container; `aria-activedescendant` follows the focused node's row through core `createActiveDescendant` (vendored, ARIA-only — the tree keeps its own keys). (REVIEW-2026-11-19 B22.)
- Screen-reader announcements through core `announce()` (vendored; the page's one polite live region, shared with every Keenmate component): a settled search ("Results: 12" / "No results found"), a drop the tree placed ("Apricot moved into Banana", "Items (3) copied before Veg"), a refused drop ("Cannot drop here: Locked does not accept dropped items"). New labels `ariaLabels.searchResults`, `ariaLabels.searchNoResults`, `ariaLabels.movedInto|Before|After`, `ariaLabels.copiedInto|Before|After`, `ariaLabels.dropItems`, `ariaLabels.dropTreeRoot`, `ariaLabels.dropDenied` — the same keys as web-treeview; `''` silences one. Placeholders `{ctx.count}` / `{ctx.name}` / `{ctx.target}` / `{ctx.searchTerm}`; a `translateCallback` reads `params.ctx` — both as in web-treeview.
- Row DOM ids are `{treeId}-{path}` (escaped; web-treeview's `rowDomId`) instead of `{treeId}-{node.id}`: a pasted copy keeps its source id, so two rows could share a DOM id and `aria-activedescendant` / `scrollToPath` hit the wrong one.

### Fixed — a node moved between two adjacent order values no longer duplicates one (2026-11-23)

- With `orderMember`, `moveNode` (and a drag-move before / after a node) gave the moved node `floor((prev + target) / 2)`: between siblings ordered 3 and 4 that is 3 again, so the next re-sort could put it on the wrong side. It now uses the same rule as `insertNode` / `insertBranch` / paste: whole numbers while the gap allows, else a fraction (3.5). (REVIEW-2026-11-19 §3.7.)

### Fixed — the search index falls back to `getSearchValueCallback` (2026-11-23)

- With a `searchValueMember` set, the indexer read only that field, so a row without it was never searchable even when a `getSearchValueCallback` was given; with the member unset it read only the callback. It now resolves like `getNodeSearchValue`: the member when the row has it, else the callback. (REVIEW-2026-11-19 §3.7.)

### Changed — public names follow the BlissFramework naming guideline (2026-11-23)

- Renamed (REVIEW-2026-11-19 §2): `applyChanges` → `processChanges` (+ `ApplyChangesResult` → `ProcessChangesResult`; "apply" is never a method), `runDeleteCommand` → `deleteNodes` (delete = the user's destructive command), `shouldHandleKeyboardShortcuts` → `isKeyboardShortcutsEnabled`, `shouldUseInternalSearchIndex` → `isInternalSearchIndexEnabled` (feature switches are `is*Enabled`), `searchResultLimit` → `maxSearchResultCount`, `rowAnimationLimit` → `maxAnimatedRowCount` (limits are `max*Count`), `onTreeChange` → `onNodesChange` (+ `TreeChangeContext` → `NodesChangeContext`; `<state>-change` matching `nodes`), `onNodesReorder` → `onNodesSort` (+ `NodesReorderContext` → `NodesSortContext`; "reorder" is a UI gesture, this fires from sorting), `SelectionModifiers.ctrl` / `.shift` → `isCtrlPressed` / `isShiftPressed`, engine `contextMenuVisible` → `isContextMenuOpen` (menus open / close). Same names in web-treeview (attributes `enable-keyboard-shortcuts`, `enable-internal-search-index`, `max-search-result-count`, `max-animated-row-count`; events `nodes-change`, `nodes-sort`).
- `scrollToPath({ containerScroll: true })` finds its scroll container with core `findScrollContainer` (vendored) instead of a hand-rolled walk: shadow roots are crossed and the page itself (`<html>` / `<body>`) is never picked as the container.

### Internal — private names follow the BlissFramework verb registry (2026-11-23)

- Event firing is `_dispatch*` (`_dispatchCheckedChange`, `_dispatchExpandEvent`, `dispatchDrop`; `_notifySelectionChanged` folded into `_dispatchSelectionChange`), syncing derived state is `_reconcile*` / `_compute*` (`_reconcileNodesProp`, `_reconcileExpanded`, `_reconcileFilteredCheckState`, `_reconcileCheckedFromSelection`, `_computeEmittedCheckedPaths`), no `apply` methods (`_insertNodesInput`, `_updateDropHover`, `_highlightRow`, `_expandFromToggle`), row animation `_animateExpand` / `_commitPendingCollapses` / `_checkBeforeExpand` / `_isRowAnimationEnabled`, drag set `_getPathsWithDescendants` / `_validateDragManifest` / `_processDropGroups` / `_startPointerDrag` / `_show*BlockedIndicator`, lookups `_getRealNode`, render pass `_startRenderPass` / `_completeRenderPass`. The ltree's `_emitTreeChanged` was `refresh()`'s body — gone, `refresh()` does it. Same names in web-treeview. Public names are a separate round. (REVIEW-2026-11-19 §2a.)

### Removed — the `treeBody` snippet prop (2026-11-23)

- It was declared but never rendered ("reserved"). Use `treeHeader` / `treeFooter` or a custom renderer (`TreeProvider`). (REVIEW-2026-11-19 §3.9.)

### Internal — keyboard and click routing live on the engine; one table of menu built-ins (2026-11-23)

- `<Tree>`'s keydown handling (`beforeKeydownCallback`, Shift+F10, the built-in shortcuts, WAI-ARIA navigation) is `TreeEngine.handleKeydown(event, { beforeKeydownCallback, openContextMenu })`, and a row click (`shouldClickToggleCheckbox`, `clickBehavior`) is `TreeEngine.handleNodeClick(node, event)` — a custom renderer can call both instead of re-implementing them. The built-in menu actions are one `BUILT_IN_ACTIONS` table (label, node-free, danger, disabled rule, run) instead of four parallel switches; the default keyboard navigation shares one focused-row lookup instead of ten copies; `<Tree>` renders its rows from one snippet for both the plain and the virtual-scroll layout. No behaviour change. (REVIEW-2026-11-19 §3.8 / §3.9.)

### Internal — one drop manifest, one mode rule, one allowed-position rule (2026-11-23)

- A same-tree move and copy-drop build what they place in one `_dropManifest` (the `beforeDragStartCallback` override as-is, else the multi-selection or the lead, completed to whole subtrees) instead of two copies — a copy-drop with an override now also leaves out the drop target itself and vanished paths, like the move always did. The `dragDropMode` check is one rule asked of the target tree (`isDropAllowedByMode`) instead of a separate cross-tree copy; "is this drop position allowed on this node" is one ltree `isDropPositionAllowed` (floating zones, glow, drop pads, leaf-aware paste) instead of four hand-written checks. (REVIEW-2026-11-19 §3.5.)

### Internal — one node builder in the ltree (2026-11-23)

- `createLTree` takes one `LTreeConfig` object (+ `treeId`) instead of 33 positional parameters, and `reconfigure` swaps that object instead of re-assigning each field. Rows become nodes in one `rowToNode` (with `seedNodeFlags`, also used by `addNode`) instead of three copies in `insertArray` / `addBranch` / `addNode`; `removeNode` / `removeBranch` / `replaceBranch` share `detachNode` / `clearChildren`; the pre-insert sort, the `orderMember` value rule and the search-value lookup each exist once. About 350 lines less. (REVIEW-2026-11-19 §3.7.)

### Changed — `ctx.controller` is the public `TreeController` facade; the engine is `TreeEngine` (2026-11-23)
- Every callback and event ctx carries `controller`. Until now that was the engine itself, with its `$state` fields, Node wiring and `_private` methods. It is now a frozen facade built with core `createControllerFacade` (SPEC §12.34), the same model as web-treeview's `TreeViewController`. It has the public methods (`<Tree>`'s exports minus `update`, listed in `TREE_CONTROLLER_METHODS`) and read-only state: `treeId`, `nodes`, `focusedNode`, `selectedPaths`, `checkedPaths`, `expandedPaths`, `cutPaths`, `insertResult`, `searchTerm`, `searchStatus`, `indexProgress` and `isRendering`. `selectionAnchor` is writable. Props are not on it: change them on `<Tree>` (props or `update()`).
- `window.components['svelte-treeview'].getInstances()` lists the same facades.
- Renames for renderers: the class `TreeController` → `TreeEngine`, `createTreeController(props)` → `createTreeEngine(props)`, `TreeControllerProps` → `TreeEngineProps`, module `core/TreeController.svelte.js` → `core/TreeEngine.svelte.js`. Renderers keep the full engine: `<Tree>`, the `TreeProvider` children snippet, svelte-treeview-canvas and custom layouts. The name `TreeController` is now the facade type, exported from the package root.

### Fixed — a non-collapsible node stays open on collapse (2026-11-23)
- `collapseAll()` under a node that `getIsCollapsibleCallback` / `isCollapsibleMember` keeps open animated that node's rows out, and then they snapped back. Now only the rows that really hide animate: below a non-collapsible node, the search goes on to its expanded children (B11).
- `collapseNodes()` collapsed a non-collapsible node. The toggle and `collapseAll()` never did. Now it stays open: nothing animates and no `onNodeCollapse` fires. Same in web-treeview.

### Fixed — props changed after init apply (2026-11-23)

- Every `*Member` prop, the `get*Callback` mappings (`getIsExpandedCallback`, `getDisplayValueCallback`, `getIsDraggableCallback`, …), `orderMember`, `isSorted`, `sortCallback`, `treePathSeparator`, `expandLevel` and the search-index options (`shouldUseInternalSearchIndex`, `initializeIndexCallback`, `indexerBatchSize`, `indexerTimeout`) were read once, when the tree was built — a later change on `<Tree>` or through `update()` did nothing. Now the tree re-inserts its current data with the new settings; expansion, selection, checks and focus are kept by path (a new `expandLevel` / `isExpandedMember` / `getIsExpandedCallback` re-seeds the expansion, a new `isCheckedMember` / `getIsCheckedCallback` the checks). A changed `treePathSeparator` used to switch the separator without rebuilding the paths. Guarded by `e2e/regressions.spec.ts` "B17" (fails on the old code).
- `update()` covers every prop but the snippets — `isProgressiveRenderEnabled`, `initialBatchSize`, `maxBatchSize`, `onRenderStart` / `onRenderProgress` / `onRenderComplete`, `onIndexProgress`, `onSearchStatusChange`, `navigationOverrides` and the rest that it silently skipped. `navigationOverrides` is live on `<Tree>` too (it was read once).

### Changed — `treeId` is init-only (2026-11-23)

- Changing `treeId` after the tree was built half-applied it (the cross-tree registry kept the old id, the nodes kept the old id, row ids diverged from `scrollToPath`); now the change is ignored and logged as a warning. Re-create the tree to rename it (`{#key treeId}`). web-treeview renames live — recorded in `docs/parity.md`. Guarded by `e2e/regressions.spec.ts` "B16".
- `controller.updateProps(updates)`: a key that is present applies, and `undefined` means the prop's default (it used to mean "leave it"). State props (`nodes`, `focusedNode`, `selectedPaths`, `checkedPaths`, `expandedPaths`) still ignore `undefined`. New `controller.getOption(key)` returns the last applied value.
- `Ltree.reconfigure(config)` (type `LTreeConfig`, exported) swaps the node-building settings in place; re-insert the data to rebuild the nodes with them.

### Internal — one prop table (2026-11-23)

- `core/tree-props.ts` lists every controller prop with its default, which ones are built into the ltree, which are init-only and which controller field each is stored in. The controller constructor and `updateProps` iterate it; `<Tree>` keeps only bindables, snippets and its own view props and syncs the rest with one effect per key; `update()` routes through `controller.updateProps`. Replaces four hand-written prop lists in `Tree.svelte` (~85 sync effects, the 130-branch `update()`) and three in the controller — about 800 lines less. Defaults now agree everywhere (`shouldAlignNodeIcons`; the docs' `expandLevel` 2 / `shouldHandleKeyboardShortcuts` false were stale — the defaults are 0 and true). (REVIEW-2026-11-19 §3.1.)
- `<Tree>`'s `Props` type extends `TreeEngineProps` and declares only the component's own props (snippets, `insertResult` / `isRendering` / `containerSize`, theme, motion, menu presentation); the doc comments of every engine option now live on `TreeEngineProps`, so the component and a custom renderer show the same hover docs.

### Removed — the HTML5 drag API: `startDrag` / `dragOver` / `dragLeave` / `drop` / `dropAt` (2026-11-22)

- The tree drags with pointer events (mouse, pen, touch) since rc15; these controller methods were the leftover native-drag path for custom renderers and ran a second drag implementation next to it. A custom renderer now calls `controller.attachPointerDrag(container)` (below). `_onNodeDragEnd` is gone with them; `cancelDrag()` stays and aborts a pointer drag. The drag contexts' `event` is now typed `PointerEvent` (was `DragEvent | TouchEvent | PointerEvent`) — nothing produced the other two any more. No alias.

### Changed — the pointer drag runs on core `createPointerDrag` (2026-11-22)

- The tree's own pointer-drag manager (window listeners, threshold, long-press timer, edge auto-scroll, Escape) is replaced by the vendored web-components-core `createPointerDrag` (SPEC §12.28) — the same gesture web-treeview's renderer uses; `scripts/core-sync.json` group "pointer-drag" (`dom/pointer-drag`, `dom/scroll-container`, `overlay/ghost-click`). `<Tree>` attaches it once on `.stv__container` (a row's `.stv__node-content` is the grab handle) instead of a `pointerdown` per row; the controller keeps the tree side (`_engagePointerDrag`, `_updatePointerHover`, `_onPointerDrop`, cancel). New from core: the click that ends a drag is swallowed, a touch drag suppresses the long-press context menu, and the hit test pierces shadow roots. Auto-scroll now scrolls the source tree's scroll container (core) — it used to follow the scroller under the pointer. `NodeCallbacks` loses `onPointerDown`.

### Added — `controller.attachPointerDrag(container)` for custom renderers (2026-11-22)

- Attach it once to the element holding your nodes (Svelte: `{@attach (el) => controller.attachPointerDrag(el)}`; returns the detach); the drag is the built-in pointer drag (5px engage for mouse / pen, long-press for touch, ghost, autoscroll, Esc, `beforeDragStartCallback` / `beforeDropCallback`, multi-drag, cross-tree). A press inside a `[data-tree-path]` element drags that node. Drop targets are found under the pointer: the nearest `[data-tree-path]` element is the target node, and a `[data-drop-position="before|after|child"]` pad inside it fixes the position (a position `getAllowedDropPositionsCallback` disallows is not a target); without a pad the position comes from where the pointer sits. `/examples/custom-layout` (tokens + both dendrograms) moved to it; guarded by `e2e/custom-drag.spec.ts` + `/test/custom-drag`. Docs: `docs/usage.md` "Custom drag renderer", `ai/drag-drop.txt`.

### Fixed — a 'before' / 'after' paste lands next to the target (2026-11-23)

- `pasteNodes(target, transform, 'before' | 'after')` appended every pasted root to the target's parent; now the first lands right before / after the target and the rest follow in source order — the placement `duplicateNodes` (copy-drop) always had. As with any placement, it applies with `orderMember` or `isSortingEnabled={false}`; otherwise the sort decides. Guarded by `e2e/regressions.spec.ts` "B12" (fails on the old code).

### Changed — one transform context for paste and copy-drop (2026-11-23)

- Paste and `duplicateNodes` now run the same insert, so `nodeInputTransformationCallback` sees the same context from both: a ROOT gets `target` = the anchor + the requested `position`; a DESCENDANT gets `target` = its new parent + `position: 'child'` (a copy-drop used to hand descendants the drop anchor, so the position-aware `landing` set was wrong for them). `source` is always `getNodeRef`'s: a top-level copy-drop source now has `siblings` = the top-level nodes (was `[]`).
- `PasteResult.skipped` counts the nodes refused (transform `null`, add failed, the self-paste guard), not the descendants that go with them — a descendant veto used to count its whole subtree, a root veto only itself.
- `duplicateNode`'s `transformData` context gains `targetParentPath` (where that node lands).

### Internal — clipboard on the shared subtree insert (2026-11-23)

- `pasteNodes` rebuilds each clipboard entry as a detached node tree (`_snapshotTree`) and runs `_duplicateSubtrees` — the insert behind `duplicateNodes` — instead of its own 120-line add-node loop. `copyNodes` / `cutNodes` are one `_captureToClipboard(operation)`; the leaf-aware landing (`_leafAwareTarget`) and the NodeRef builders (`_nodeRefIn`, `_anchorRef`) exist once. (REVIEW-2026-11-19 §3.4.)

### Fixed — state follows a removal or move (2026-11-23)

- Removing nodes (`removeNode`, `removeBranch`, `replaceBranch`, `applyChanges`, the source of a cut-paste — same tree or another one) now drops them from the selection, the checked set and the cut set, and unfocuses a removed focused node; `bind:selectedPaths` / `bind:checkedPaths` / `bind:focusedNode` used to keep reporting deleted nodes. In cascade mode the parents re-derive after any change to the tree: removing a checked child clears the parent's [-], removing the last unchecked one checks the parent, and `moveNode` updates both the old and the new parent. `onSelectionChange` / `onFocusChange` / `onCheckedChange` fire for what changed.
- Assigning `nodes` right after a mutation loads the new data — it was ignored until the next tick.

### Fixed — checkbox cascade + bound focus (2026-11-22)

- A path that `beforeCheckboxToggleCallback` ADDS to a toggle now re-derives its own parents too (they used to keep their old checked / [-] state, because only the clicked node's ancestors were walked). A check / uncheck also assigns the canonical checked set once instead of once per ancestor walk, so `checkNodes(1000 paths)` runs one `cascadeCheckPolicy` projection, not 1000.
- Assigning `bind:focusedNode` from the parent moves the focus visual: the old row drops it and the new row gets it (the raw write skipped both, and `onFocusChange` stays silent as before). A multi-drag that moves the focused node still re-emits its new path through `bind:focusedNode`.

### Internal — one set of path + walk helpers (2026-11-23)

- `helpers/ltree-helpers.ts` gains `getAncestorPaths`, `getPathChain`, `isSelfOrDescendant`, `getTopLevelPaths`, `forEachDescendant`, `getDescendantPaths` and `bumpRev`; the controller and the ltree use them instead of their own copies (ancestor loops, `startsWith(path + sep)` tests, top-level-of-a-set ×2, descendant walks, `_rev` bumps). The ltree's segment walk is one local `walkPath` (`getNodeByPath`, expand / collapse). No behaviour change. Same in web-treeview. (REVIEW-2026-11-19 §3.6; its R3 — edits while filtered — was already fixed by resolving every edit against the real root.)

### Internal — one bracket around every tree mutation (2026-11-23)

- Every method that changes the tree (move / add / remove / insert / branch / paste / duplicate / sort / `applyChanges`) runs inside `_mutate(run)`: it announces the change (`onTreeChange` + the `nodes` write-back) and, after the outermost one, reconciles the path-keyed state (`_reconcileAfterMutation`, the fixes above). Replaces 16 copies of the same set-flag / tick / reset block; the `_skipInsertArray` flag is gone (the controller already recognises its own write-back).

### Internal — one writer per state family (2026-11-22)

- The UI selection is written in one place (`_setSelection`: set + row flags, diffed so only rows whose membership changed re-render) — click, Ctrl / Shift range, `selectNodes` / `selectAll` / `clearSelection`, an assigned `selectedPaths`, drag-start replace and the Esc-cancel restore all go through it. The checkbox click and `checkNode(s)` / `uncheckNode(s)` / an assigned `checkedPaths` share one cascade core (`_setChecked`). Behaviour unchanged apart from the fixes above.

### Changed — `copyNodeWithDescendants` → `duplicateNode` (2026-11-22)

- One verb for "make a copy in the tree without the clipboard": `duplicateNode` (one subtree) next to `duplicateNodes` (a batch, built on it per root). `copy*` stays the clipboard's (`copyNodes` / `cutNodes` / `pasteNodes`). Same arguments and result; on the `<Tree>` instance, the controller and `Ltree`. Same in web-treeview; `duplicate` is now in the Keenmate verb glossary (D-NC-13). No alias.

### Changed — keyboard-navigation methods renamed: `nav*` → `focus*` / `extendSelection*` (2026-11-22)

- The 19 keyboard-navigation methods (on the `<Tree>` instance, the controller, the `TreeNavigation` interface and so the `navigationOverrides` keys) say what they do instead of the `nav` abbreviation (Keenmate naming guideline: moving the cursor is `focus`; Shift+key grows a range, so `extendSelection`). Same in web-treeview and svelte-treeview-canvas; no aliases. Behaviour unchanged.

| Key | Was | Now |
|---|---|---|
| (API) | `navTo(path)` | `focusAndSelectNode(path)` — focus + replace the selection + scroll into view (NOT `focusNode`, which only moves the focus) |
| (API) | `navNext` / `navPrev` | `focusNext` / `focusPrevious` |
| ↓ / ↑ | `navNextSibling` / `navPrevSibling` | `focusNextAtLevel` / `focusPreviousAtLevel` — the next visible row at the same depth, which can be a cousin in another branch |
| → | `navInto` | `focusFirstChild` (expands first if collapsed) |
| ← | `navOut` | `focusParent` |
| Backspace | `navBackOut` | `collapseParent` (collapses the parent, then focuses it) |
| Enter | `navToggle` | `toggleFocusedNodeExpanded` |
| Home / End | `navFirst` / `navLast` | `focusFirst` / `focusLast` |
| PageDown / PageUp | `navPageDown` / `navPageUp` | `focusNextPage` / `focusPreviousPage` |
| Shift+↓ / ↑ | `navSelectNext` / `navSelectPrev` | `extendSelectionNext` / `extendSelectionPrevious` |
| Shift+Home / End | `navSelectFirst` / `navSelectLast` | `extendSelectionToFirst` / `extendSelectionToLast` |
| Shift+PageDown / PageUp | `navSelectPageDown` / `navSelectPageUp` | `extendSelectionNextPage` / `extendSelectionPreviousPage` |

## [5.0.0-rc17] - 2026-11-22 [PUBLISHED]

### Changed — labels: flat `<elementType>.<name>` keys, `translateCallback`, page-wide dictionary (core SPEC §12.24, 2026-11-20)

- Label keys are web-treeview's flat `<elementType>.<name>` names: `noData` → `messages.noData`, `noResults` → `messages.noResults`, `dropHere` → `messages.dropHere`, `noDisplayValue` → `labels.noDisplayValue`, `loading` → `ariaLabels.loading`, `showFullLabel` → `ariaLabels.showFullLabel`, `copy` … `sortAll` → `menuItems.copy` … `menuItems.sortAll`. New: `labels.dropBefore` / `labels.dropAfter` / `labels.dropChild` — the floating drop pads (`dropZoneMode: 'floating'`) were hard-coded "↑ Before" / "↓ After" / "→ Child". The `labels` prop takes the short key or the full one (`svelte-treeview.messages.noData`).
- Every built-in text can be set once for the whole page, for every tree and every other Keenmate component: `window.components.locale = { labels: { 'svelte-treeview.messages.noData': 'Žádná data', 'svelte-treeview.menuItems.copy': 'Kopírovat' } }` — ONE flat dictionary of full keys, so an app can assign its whole translation JSON (a nested per-component object is ignored with a warning). Assigning a new object (or `null`) re-renders the texts of every live tree: the empty state, the drop placeholder and pads, the loader's aria-label, the info button, the built-in menu items and the `labels.noDisplayValue` fallback on the rows. An object assigned before the tree loads is adopted.
- Translation callbacks: the tree's own `translateCallback` prop, then the page-wide `window.components.locale.translateCallback`, get `{ component: 'svelte-treeview', key (full), template, params, locale }` for every key the `labels` prop did NOT set and return the finished text, or `null` / `undefined` = not mine (the page dictionary, then English, decide). A throwing callback is logged and passes on. A number param shows locale-formatted in the default `{name}` formatting.
- Per key: `labels` prop → the tree's `translateCallback` → the page-wide `translateCallback` → the page dictionary → English. Resolved by the vendored core `createLabels` (`src/lib/core/labels.ts`: `createTreeLabels`, `resolveLabel`).
- Exports: `LABELS_TAG` (`'svelte-treeview'`), `DEFAULT_LABELS`, `createTreeLabels`, `resolveLabel`, `getPageLocale`, `observeLocale` and the types `TreeLabels`, `TreeLabelsInput`, `TranslateCallback`, `LabelTranslateContext`, `PageLocale`, `PageSecurity`.
- Vendored core `locale/` (`labels.ts`, `page-locale.ts`, `settings.ts`, `numbers.ts`) + `dom/escape-html.ts` from web-components-core 7e87b5f, listed in `scripts/core-sync.json` (group `locale`); `global-api.ts` publishes the `window.components.locale` / `.security` accessors like core's `registerComponent()`. Guarded by `e2e/page-labels.spec.ts` + `/test/page-labels` and unit tests in `src/lib/core/labels.test.ts`; demo `/examples/integration` IG06.

### Changed — icons through core `renderIcon` + `renderIconCallback` (core SPEC §12.33, 2026-11-20)

- Node icons render core `renderIcon` into a `<span class="stv__node-icon">` wrapper (was `<i class="stv__node-icon {value}">`). An icon value (`iconMember` / `getIconCallback`) is read in order: markup (`<svg…>`, `<img…>`) goes in as is → a core built-in name (`close`, `check`, `user`, … `BUILT_IN_ICON_NAMES`) is a masked glyph from `--base-icon-<name>` → the tree's new `renderIconCallback(name, ctx)` → the page-wide `window.components.renderIconCallback` → CSS class names become an icon font `<i class="stv__icon fa-solid fa-folder">` → anything else is text (an emoji). The `icon` snippet still wins over all of it.
- `renderIconCallback(name, ctx)` (prop, exported type `TreeRenderIconCallback` / `NodeIconRenderContext`): maps your own icon names to markup, `null` / `undefined` = not mine. `ctx` = `{ component: 'svelte-treeview', element: .stv__container, prefix: 'stv', node, controller, …the render state (level, isExpanded, …) }` — the same shape as web-treeview's. Replacing the hook re-renders the icons.
- Context-menu item icons (`icon` of a callback item and of the snippet `ContextMenuItem`) go through the same `renderIcon`: the tree's `renderIconCallback` gets `ctx.item` (no `node`). They were printed as text.
- CSS: a class list sits on the inner `<i class="stv__icon …">` (new `.stv__icon` rule: size and line-height from the wrapper), not on the wrapper. Core's `ICON_CSS` (`.km-icon`) is adopted into the tree's document / shadow root on first use.
- SSR: the server renders the icons without hooks; the client renders them once the tree is mounted (Svelte never repairs an `{@html}` mismatch while hydrating).
- Exports: `renderIcon`, `BUILT_IN_ICON_NAMES`, types `IconRenderContext`, `RenderIconCallback`, `RenderIconOptions`. Vendored core `dom/render-icon.ts` (+ its unit test; core-sync group `icons`, baseline 7e87b5f — which added `renderIcon`'s `component` option, so `ctx.component` names the tree rather than its `<div>`); `global-api.ts` publishes `window.components.renderIconCallback`. Guarded by `e2e/node-icons.spec.ts` + `/test/node-icons` (same scenarios as web-treeview's); demo `/examples/icons` IC01–IC05 (IC03 markup from `getIconCallback`, IC04 `renderIconCallback`, IC05 the snippet).

### Changed — the context menu is core `openMenu()`, the same menu as web-treeview (core SPEC §12.13, 2026-11-21)

- The tree no longer draws its own menu: `Tree.svelte` opens web-components-core's `openMenu()` (vendored in `src/lib/vendor/core/menu` with its `overlay/` and `positioning/` helpers, core 3d40786). Same markup, styles, keyboard and phone behaviour as web-treeview's menu.
- Classes are core's: `.stv__context-menu` → `.km-menu` (submenus `.km-menu--submenu`, a snippet menu `.km-menu--custom`), `.stv__context-menu-item` → `.km-menu__item` (`--disabled`, `--danger`, `--toggled`, `--has-children` → `--has-submenu`), `-icon` / `-label` / `-shortcut` → `.km-menu__icon` / `__label` / `__shortcut`, `-divider` → `.km-menu__divider` (a named one is `.km-menu__divider--named` with the text inside; `-divider-label` is gone), `.stv__context-submenu` → `.km-menu--submenu`; `.stv__context-menu-arrow` is gone (core's stylesheet draws the arrow). A submenu is a sibling level, not nested in its parent.
- Theming: the `--stv-context-menu-*` variables keep their names but are now unset inputs mapped onto core's private `--_km-menu-*` (as in web-treeview): this tree's value → the page-wide `--km-menu-*` (on `:root`, every Keenmate menu) → `--base-*` → core's default. New `--stv-context-menu-arrow-font-size`.
- Keyboard (WAI-ARIA menu): arrows / Home / End move through the enabled items, → / ← open and close submenus, Enter / Space run the item, Escape closes one level, an item's `shortcut` runs it while the menu is open, Tab leaves. New: Shift+F10 / the ContextMenu key open the focused node's menu below its row with the first item focused; closing returns focus to the tree.
- Shortcuts show formatted for the platform (`formatShortcut`: `Ctrl+K`, `⌘K` on a Mac). A lazy submenu (`getChildrenCallback`) shows a loading row (new label `messages.loading`) until it resolves.
- Phones: new props `menuPresentation` (`'auto'` default — a bottom sheet on a phone, else floating — `'floating'`, `'sheet'`, `'drawer'`) and `menuSide` (`'start'` / `'end'`, the drawer's edge), same as web-treeview's `menu-presentation` / `menu-side`. The sheet is titled with the node's text (also the menu's `aria-label`); new labels `menuItems.back` (submenu back row) and `ariaLabels.closeSheet`.
- Dismiss is core's: an outside press, a scroll that moves the tree (never one inside the menu or a bare wheel), window blur, another Keenmate overlay opening. The controller's own close-on-any-scroll listeners now run only for headless renderers (canvas) — new `controller.shouldAutoCloseContextMenu` (Tree.svelte sets it `false`).
- `contextMenu` snippet: it renders into core's custom-menu element (positioned and dismissed by core: Escape / Tab, no roving item keyboard — core's rule). `ContextMenuItem` / `ContextMenuDivider` emit core's `km-menu__*` markup and format their `shortcut`. Item icons (callback and snippet) render as core's menu does: a class list is `<i class="fa-solid fa-star">` (no `stv__icon`); the tree's `renderIconCallback` still gets `ctx.item`.
- Guarded by `e2e/menu-actions.spec.ts` (Shift+F10 + arrows + Escape focus return, Enter / → submenu, formatted shortcut, lazy loading row, `menuPresentation="sheet"`) + the existing context-menu specs on the new classes. `ContextMenuLevel.svelte` removed.

### Changed — `filterScope` is no longer experimental (2026-11-22)

- `filterScope`, `filterDescendantDepth` and `shouldExpandFilterDescendants` are a regular part of the API (web-treeview never marked them experimental): the "EXPERIMENTAL" notes are gone from the prop docs and types, and `/examples/search` SF04 is "Filter Scope". No behaviour change.

### Docs — tooltip sizing demo (2026-11-21)

- `/examples/tooltips` TT03: a `0` (or less) in the width / min-width / max-width fields counts as empty, like web-treeview's demo. It used to set `--stv-tooltip-width: 0px`, and a fixed width plus a `--stv-tooltip-min-width` pins the box at the min-width, so the tooltip looked like the min-width didn't let it grow. The library was right: `--stv-tooltip-width` must stay `auto` for the box to grow between min and max. The page remembers its control values, so a stray `0` used to stick.

### Fixed (2026-11-17)

- Types under `moduleResolution: node16` / `nodenext` ([#30](https://github.com/Keenmate/svelte-treeview/issues/30)): imports of the `.svelte.ts` modules (`./core/TreeController.svelte`, `./ltree/ltree-node.svelte`) had no `.js`, and svelte-package copies specifiers into `dist/*.d.ts` unchanged — `TreeController`, `TreeControllerProps`, `LTreeNode`, `Ltree` and the types from those modules silently became `any` for such consumers. Now `.svelte.js`. A new `check:dist-imports` step in `prepack` (`scripts/check-dist-imports.mjs`) fails the build when any relative import in `dist/` doesn't name an existing file with its extension.

- A runtime change of `labels.noDisplayValue` (prop, `update()`) never reached the rows: `createLTree` spread its options last, which replaced the reactive `displayValueFallback` accessor with a plain value.
- A node whose `displayValueMember` / `searchValueMember` field is missing (`undefined` / `null`) now falls through to `getDisplayValueCallback` / `getSearchValueCallback` and then `labels.noDisplayValue`, instead of rendering an empty label (and feeding `undefined` to the search index and the display-value sort). web-treeview already did this.

- Cascade checkboxes over three or more levels: with root → region → country, checking a country leaves region and root `[-]`; then checking the ROOT left the region `[-]` although all its children were now checked (same for `checkNode` / `checkNodes` / `uncheckNode` …). The cascade set `isChecked` on every descendant but re-derived `visualState` only for the clicked node and its ancestors; now every node the cascade touched is re-derived, deepest first (2026-11-19, `e2e/checkbox-policy.spec.ts` "Cascade over three levels"). Same fix in web-treeview.

### Fixed — code review batch (2026-11-19, `docs/REVIEW-2026-11-19.md`; guarded by `e2e/regressions.spec.ts` + `/test/regressions`)

- `uncheckAll()` and assigning `checkedPaths` left an indeterminate `[-]` branch behind in cascade mode (only the checked set was cleared, never `visualState`).
- Pasting a subtree of three or more levels dropped every grandchild when `nodeInputTransformationCallback` mints new ids (descendants looked for `<new root> + <old relative path>`); the result still said `success: true`. A descendant that fails to insert now skips its subtree like a vetoed one.
- Edits while a filter is active (`removeNode`, `moveNode`, `addNode`, `updateNode`, `insertNode` / `insertBranch`, `addBranch` / `replaceBranch` / `removeBranch`, `sortNodes` / `sortAll`) changed the filtered copy, not the real tree — a node deleted while searching came back when the search cleared. They now resolve against the real tree and the filtered view is rebuilt once afterwards (an added node shows once it is indexed).
- A selection or focus made while filtered was lost when the filter cleared, and nodes hidden by the filter kept stale selected / focused flags; `focusedNode` now holds the real node.
- Assigning `expandedPaths` left a still-visible row's expand arrow in the old state.
- The context menu opened at twice `contextMenuXOffset` / `contextMenuYOffset` (16 px instead of 8).
- Context-menu item shortcuts with a named key (`F2`, `Enter`, `Delete` / `Del`, arrows) never fired, and Cmd was ignored on a Mac — matching now uses core's shortcut syntax (`vendor/actions/shortcut.ts`, core-sync group `shortcut`).
- Escape didn't close a snippet (`contextMenu`) menu, and the tree keyboard stayed dead until a click.
- Keys typed into a field inside a row (an `<input>` in `nodeTemplate`) no longer trigger tree shortcuts or navigation (Delete, Backspace, arrows, Ctrl+C/V) — core `isTypingTarget`.
- `onNodeDelete` listed the wrong paths when one removal in the middle of a Delete failed. `runDeleteCommand()` is now also on the Tree instance.
- Enter / Space and double-click (`clickBehavior: 'select'`) toggle through `toggleNodeExpanded`, so they honour `shouldExpandAsAccordion`, a pending async `beforeExpandCallback` and `getNodeIsCollapsible` like the toggle glyph.
- Pointer drag: released on nothing, on a refused target or vetoed by `beforeDropCallback`, it now restores the selection the grab replaced; a second click or Esc while an async `beforeDropCallback` is pending (a confirm dialog) no longer re-enters the drop and loses a curated drag manifest.
- The drag ghost rendered unstyled (it was appended to `<body>`, outside the `--stv-touch-ghost-*` tokens); it now mounts inside the tree container. The drag-denied / drop-denied badge and the drag-over class are looked up in THIS tree only (two trees sharing a path badged the wrong row).
- A `beforeDragStartCallback` manifest with ONE entry ignored its holes: returning `['folder']` without the folder's only child took the single-node move and carried the child along. Any returned manifest now goes through `moveNodes`.
- A same-tree drag-copy of a multi-selection now skips locked nodes (`getIsDraggableCallback` false) like the move does. `dropAt()` applies `dragDropMode`, `isDropAllowed` and the not-onto-itself check like `drop()`.
- Search never built its index on Safari (no `requestIdleCallback`) — a timeout fallback, as in web-treeview.
- `destroy()` stops a drag / long-press in flight, the render frame and the scroll-highlight timer.
- `insertResult`: a duplicate path is now reported as failed (it was dropped yet counted as successful), and a failure's `originalData` is the failing row (was the row at the same index in the sorted data). `removeNode(path, false)` no longer under-counts `statistics.nodeCount`; `statistics.filteredNodeCount` is no longer always 0.

### Internal (2026-11-17)

- The build is free of Rollup warnings: the `nodes` and progressive-render `$effect` bodies moved out of the `TreeController` constructor into `_applyNodesInput()` / `_syncProgressiveRender()` (the SSR build drops `$effect` calls but kept esbuild's `/* @__PURE__ */` marks on their `new Set(…)`, which Rollup reported as "an annotation that Rollup cannot interpret"); two one-line `if`s with the same mark rewritten; flexsearch `Index` is a type-only import.

## [5.0.0-rc16] - 2026-11-17 [PUBLISHED]

> 5.0.0 was never published to npm (the previous `[5.0.0] - 2026-10-13 [PUBLISHED]` heading was wrong — npm `rc` is 5.0.0-rc15, `latest` 4.8.0). Its entries are folded into rc16 below.

### Fixed — silent selection no longer fires `onFocusChange` (2026-11-17)

- `selectNode` / `selectNodes` / `selectAll` with `{ isSilent: true }` moved the focus to the selected node *and announced it* through `onFocusChange` — only `onSelectionChange` / `onNodeClick` were skipped. They now skip `onFocusChange` too (focus still moves; `focusNode` / `clearFocus` already did this). Assigning the `selectedPaths` prop (silent by definition) no longer fires it either. web-treeview already behaved this way. Guarded by `e2e/state-events.spec.ts`.
- Showcase: `/examples/interaction` IN04 explains `isSilent` properly — changes your own code makes without firing the change callbacks; worked as a master / detail page opened with `?nodePath=` (the detail loads from the URL first, the tree's later select must not reload it — the flicker), with a live demo counting detail loads; what still changes (the bound props — so drive the detail from `onSelectionChange`, not an `$effect` on `bind:selectedPaths`), which callbacks are skipped, every method that takes it. `ExpandOptions` / `TreeMutationOptions` docs and usage.md no longer claim svelte-treeview has no expand callbacks; IN01 labels say Selected (`selectedPaths`) / Checked (`checkedPaths`) instead of the pre-rc16 "Highlighted" / "Selected / Checked", and saved settings that are no longer valid options fall back to the defaults (the selection-mode select showed empty after the `multi` → `multiple` rename).

### Added — row animation on expand / collapse, on by default (2026-11-16)

- Rows an expand reveals (toggle, keyboard, `expandNodes`, `expandAll`, accordion, a lazy load's children) now animate in: they fade in while sliding down from `--stv-row-animation-distance` (`0` = a plain fade). **On by default, no on/off prop** — core's rule (SPEC §12.16, rc24): `motion` is the one switch, so `motion="none"` (the tree, a `data-motion` section, or page-wide `window.components.motion`) and OS reduced motion make it instant, and `--stv-row-animation-duration: 0s` turns off just the rows (anywhere the cascade reaches, e.g. `:root`). `rowAnimationLimit` (default `50`, `0` = none) caps how many rows animate per expand; the rest appear at once. Never on first render, a focus / select click (rows re-key on `_rev` — the reveal set gates it, not mounting), a data reload or a filter. Timed by `--stv-row-animation-duration` → `--stv-transition-normal`. Same technique as core's menu sheet (`.stv__node--opening` + `@keyframes stv-row-in`, `--stv-ease-out`); the reveal is cleared after the duration read back with core's `readAnimationMs()` (vendored `src/lib/vendor/core/dom/animate-out.ts`, core rc24, listed in `scripts/core-sync.json`). Same in web-treeview. Collapse animates too: the rows a collapse hides shrink in place and fade (`.stv__node--closing` + `inert`, core `animateOut()` with `--km-exit-height`, `@keyframes stv-row-out`, `--stv-ease-in`), the rows below slide up with them, then the node really collapses — `onNodeCollapse` / `onExpandedChange` fire then. `collapseNodes()` / `collapseAll()` return a Promise that settles after it. Toggling the node again mid-animation cancels it (it stays open); an expand that involves a collapsing node (`collapseAll(); expandNodes(x)`) applies the pending collapse at once, so call order still holds. Built-in menu `collapse` / `collapse-subtree` / `collapse-all` fire their action event after the collapse applied.
- `collapseNodes()` / `collapseAll()` return a Promise that settles after the collapse applied (`collapseAll` used to return nothing); the `<Tree>` wrappers of `expandNodes` / `collapseNodes` / `toggleNodeExpanded` now hand back the controller's Promise (they returned before it settled). Code that reads `expandedPaths` or the visible rows right after a collapse should `await` it.
- Showcase: `/examples/integration` IG02 — the tree's rows follow the Page / Section / Tree motion selects (smooth 0.25s, snappy 0.08s, none instant); the text says what `motion` animates on the tree.
- Showcase: `/examples/basic` BU08 · Row Animation — duration token (normal / slow / `0s`), plain fade (`--stv-row-animation-distance: 0`), `rowAnimationLimit`, `motion`, and `await collapseAll()` with the time it settled; BU07 lists the collapse Promise. Same section in web-treeview's `examples-basic.html` (BU07).
- Vendored core `dom/animate-out.ts` re-synced to core rc24 (`className` may be a function); core-sync `helpers` / `vendored tests` baseline bcb4db5.

### Changed — core actions re-synced, loader hook renamed (web-components-core 1.0.0-rc23, 2026-11-14)

- Menu dividers are `createMenuDivider(text?)` — core's name, the same as web-treeview (was `menuDivider`, new in this unreleased rc).
- Vendored core actions re-synced: a disabled item never runs (even from a stale button or a shortcut); a pending item blocks only its own tree, keyed by `id`; `null` / `undefined` entries are skipped, so `cond && item` works in a menu list; a labelled divider at the top of a menu is kept as a group heading; a throwing `onAction` no longer turns a finished action into a rejection; `beforeActionCallback` returning a value other than `false` warns (it can only cancel). Built-in toggle items render as `menuitemcheckbox` from core's resolved `isToggle`.
- The page-wide loader hook is read as `window.components.renderLoadingCallback` (core's name since rc19; the old `renderLoaderCallback` is still read). The default loader element is `.stv__loader` (was `.stv-loader`) — core's `<prefix>__loader`, the same as web-treeview's `.wtv__loader`. The hook stays optional: the `loadingPlaceholder` snippet always wins and never goes through `window.components`, and an app that sets nothing gets the default loader.

### Changed — core environment re-synced + `motion` prop (web-components-core 1.0.0-rc23, 2026-11-14)

- Viewport / device / element-size detection re-synced from core rc23 (was an rc09-era copy) into `src/lib/vendor/core/environment/`. The breakpoint table is now page-wide (shared on `globalThis`, `km-breakpoints-change`), so a `configureBreakpoints()` made for the page's web-* components reaches the tree too. Core's renames come along: the observe option `immediate` is `shouldFireImmediately`; exported types `ObserveOptions` → `ObserveEnvironmentOptions`, `PointerType` → `PointerAccuracy`.
- New `motion` prop (`'auto' | 'none' | 'snappy' | 'smooth'`, core SPEC §12.16 — the `motion` every Keenmate web component has): written as `data-motion` on `.stv__container`; the closest level wins (prop → a `data-motion` section → the page's `window.components.motion` → the tree's own speeds), `prefers-reduced-motion` always wins. Exports `getPageMotion`, `observePageMotion`, `MOTION_VALUES`, type `Motion`. `update()` now also takes `theme`, `themeSource` and `motion`.
- Showcase: `/examples/integration` (a tree and a real `<web-multiselect>` under one page-wide switch each — theme mode, motion, breakpoints, loader hook, logging) and `/examples/logging` (the `window.components` registry entry, section for section web-treeview's page; replaces `/dev/logging`).
- `npm run check:core-sync` + `scripts/core-sync.json`: the list of everything taken from web-components-core and the commit it was synced against (docs/CORE-SYNC.md).

### Fixed — tooltip width matches web-treeview (2026-11-13)

- `.stv__tooltip` is now `box-sizing: content-box` (pinned with `!important`), so `--stv-tooltip-width` / `-min-width` / `-max-width` size the content with the padding outside — the same box web-treeview and web-multiselect draw for the same values. Before, a page's `* { box-sizing: border-box }` reset (Bootstrap, the devkit kit) leaked into the light-DOM tooltip and made it 2 × padding narrower. Guarded by e2e/tooltip.spec.ts.

### Changed — core logger + theme context (web-components-core 1.0.0-rc22, 2026-11-13)

- **Logging on the Keenmate core logger** (vendored in `src/lib/vendor/core/logging`), replacing `loglevel` +
  `loglevel-plugin-prefix`. Namespace `LTREE` → **`STV`** (`STV:INIT` / `DATA` / `RENDER` / `INDEX` / `DRAG` / `UI`,
  `STV:PERF`). Default level `silent` → core's `warn`. Levels coalesce: category → tree (`enableLogging()` & co. or
  `window.components['svelte-treeview'].logging`) → page (`window.components.logging`, shared with every web-* component)
  → `warn`. New `resetLogging()`; the category loggers + `Logger` / `LogLevelDesc` types are exported.
  `window.components['svelte-treeview']` now has core's entry shape (`version()`, `config`, `logging`, `getInstances()`);
  its old `perf` block is gone — use `enablePerfLogging()` / `setPerfThreshold()`.
- **Dark mode = core theme context** (vendored `vendor/core/environment/theme.ts`, SPEC §12.10). New `themeSource` prop
  (`'closest'` | selector | Element); the detected scheme is mirrored onto `.stv__container` as `data-context-theme`.
  The ancestor selectors (`[data-theme="dark"] .stv__container` etc.) are gone: a wrapper signal is read only with
  `themeSource="closest"`, by default only `<html>` / `<body>` count. **Fixed**: a light page signal beat a nearer dark
  section (later rule won at equal specificity). New exports `setThemeMode` / `getThemeMode` / `getThemeContext` /
  `observeThemeContext` — shared with the web-* components on the page.

### Changed — single render mode, search & indexing (2026-11-12)

- **Recursive rendering removed.** Flat is the only renderer (plain, `isProgressiveRenderEnabled`, or `isVirtualScrollEnabled`). Removed: the `isFlatRenderingEnabled` prop, `RenderCoordinator`, Node's nested child rendering, the `.stv__children` wrapper + `--stv-children-margin-top`, the `.stv__loading-more` row. `onRenderStart` / `onRenderProgress` / `onRenderComplete` and bindable `isRendering` now fire around the flat progressive pass (`processed` counts rows).
- **Indexer**: time-boxed idle batches; `indexerBatchSize` default 25 → 1000. 55k nodes index in ~2 s (was ~125 s). New `onIndexProgress({ processed, total, isComplete })`.
- **Search limit**: `searchResultLimit` (default 1000) replaces FlexSearch's silent 100-match cap; new `onSearchStatusChange({ searchTerm, matchCount, isLimited, limit, isIndexing })`.
- **filterScope** (experimental): `filterScope` / `filterDescendantDepth` / `shouldExpandFilterDescendants` decide which descendants of a filter match stay visible.
- **Fixed**: a tree that started with a `searchTerm` showed "No results" forever; checking a node while filtered used only the visible children for cascade math; runtime `checkboxMode` switches didn't reach rendered rows.

### Changed — vendored environment (web-components-core 1.0.0-rc15)

- **Breakpoint defaults 640 → 768** (`mobile` ≤ 768, `tablet` ≤ 1024 — the pure-css `$mobile-breakpoint` /
  `$tablet-breakpoint` lines). On the first browser snapshot the base tokens `--base-breakpoint-mobile` /
  `--base-breakpoint-tablet` (px or unitless) move those lines when the page defines them; `configureBreakpoints()`
  always wins.
- The discrete environment channel now also fires when `classifyDevice()` flips inside one width bucket
  (a foldable opening 390 → 720 px).

### Changed (visual) — drop-target tokens (base-css-variables 2.0.0-rc06, 2026-10-29)

- **Drop targets are green (the contract's drop-target tokens), no longer the primary tint**: the drag-over row
  `--stv-drag-over-bg` → `var(--base-drop-target-bg, var(--stv-drop-valid-bg))` (was `--base-primary-bg-subtle`);
  the row accepting the drop `--stv-drag-over-highlight-bg` → `--base-drop-target-bg-active` (then
  `--base-success-bg-subtle-hover`); `--stv-drag-over-border`, `--stv-drag-over-highlight-border` and
  `--stv-drop-placeholder-border` / `-color` / `-border-color-hover` → `--base-drop-target-border-color` (then
  `--stv-success-color`; were accent); the empty-tree drop placeholder idle = `--stv-drag-over-bg`, engaged
  `--stv-drop-placeholder-bg-hover` = `--stv-drag-over-highlight-bg` (was accent 28%); the drag-over glow / placeholder
  glow follow the border colour. A refused drop keeps the danger tint (`--stv-drop-invalid-*`). Token names unchanged;
  `component-variables.manifest.json` lists the three `--base-drop-target-*` reads.

### Changed (visual) — base scroll / indent tokens (2026-10-29)

- **`--stv-indent-size`** reads the contract's unitless multiplier: `calc(var(--base-tree-indent, 1.6) *
  var(--stv-rem))` — the per-level step is now **16px (was 8px)**, the same as web-treeview, in flat and
  recursive rendering (the toggle column sits inside each row, so the margin is the whole visual step).
  Restore the old density with `--stv-indent-size: 8px` (or page-wide `--base-tree-indent: 0.8`).
- **`--stv-scroll-behavior`** (`var(--base-scroll-behavior, smooth)`; `auto` under reduced motion): the default
  `behavior` of `scrollToPath` (was a hard-coded `'smooth'`); an explicit `behavior` wins. **Keyboard moves**
  (`navTo`, arrows, PageUp/Down, Home/End, Shift range moves) **always scroll instantly** (`'auto'`; were
  `'smooth'`), so a held key never lags behind a smooth animation (Keenmate rule, 2026-10-29).
- **Keyboard scroll position is `block: 'nearest'`** (was centred, `'center'`): a move to a visible row no
  longer scrolls; an off-screen row is brought in to the nearest edge of the tree's scroll container (virtual
  scroll included) — the same as web-treeview. `scrollToPath` still defaults to `block: 'center'`.
- **Pasting INTO a node expands it and reveals the first pasted node** (`pasteNodes(path)` / Ctrl+V /
  the menu's Paste, position `child`): a collapsed target opens (`expandNodes` — expand events fire) and the
  first pasted node is scrolled in with `block: 'nearest'` and the `--stv-scroll-behavior` token (a
  programmatic jump). Was: nothing opened, the result could stay hidden. `before` / `after` pastes are
  unchanged — the same as web-treeview.

### Changed — BREAKING (shared Keenmate loader — 2026-10-29)

- **The `isLoading` overlay and the per-node lazy-load toggle draw the suite's shared loader**
  (base-css-variables "Loader" contract, = web-treeview / web-components-core `renderLoader`): a
  single-colour mask shape (`.stv__loader`) instead of the bordered ring. **Removed** tokens
  `--stv-spinner-duration`, `--stv-spinner-size`, `--stv-spinner-track`, `--stv-spinner-color`,
  `--stv-expand-spinner-size` / `-width` / `-track` / `-color` and the `.stv__loading-spinner`
  class / `stv-spin` keyframes. **New** tokens `--stv-loader-icon` / `-rotate` / `-duration` /
  `-size` (each `var(--base-loader-*, …)`), `--stv-loader-overlay-size` (size × 2, the overlay),
  `--stv-loader-inline-size` (size × 0.75, the toggle) and `--stv-loader-color` (= accent); keyframes
  `stv-loader-spin`. Under reduced motion the loader slows (contract: 1.5s), never stops.
- **Precedence of the overlay content:** `loadingPlaceholder` snippet > the page-wide
  `window.components.renderLoadingCallback` (the hook web components use; read without depending on
  web-components-core — ctx `{ component: 'svelte-treeview', context: 'overlay', containerElement,
  element, label }`, a returned cleanup runs when loading ends, a throwing hook falls back to the
  default) > the default `.stv__loader`. The overlay keeps `role="status"` + `aria-label` = label
  `loading`. New type exports `LoaderRenderContext`, `RenderLoaderCallback`.
- Requires `@keenmate/base-css-variables` ^2.0.0-rc06 (defines `--base-loader-*`).

### Changed — BREAKING (theming: one token list with web-treeview, contract conversion, motion — 2026-10-29)

- **CSS variables renamed** so svelte-treeview and web-treeview share ONE token list (only the
  prefix differs; web-treeview `docs/parity.md` → CSS custom properties) and names state their
  type like the `--base-*` contract (`-color`, `-bg`, `-border`, `-outline`, `-box-shadow`; state
  last: `-bg-hover`, `-bg-active`):

  | Was | Now |
  |-----|-----|
  | `--stv-bg` | `--stv-main-bg` |
  | `--stv-border` | `--stv-border-color` |
  | `--stv-primary` | `--stv-accent-color` |
  | `--stv-body-color` | `--stv-text-color-1` |
  | `--stv-light` | `--stv-elevated-bg` |
  | `--stv-success` | `--stv-success-color` |
  | `--stv-danger` | `--stv-danger-color` |
  | `--stv-primary-bg` | `--stv-hover-bg` |
  | `--stv-primary-bg-hover` | `--stv-active-bg` |
  | `--stv-node-hover-bg` | `--stv-node-bg-hover` |
  | `--stv-node-indent-per-level` | `--stv-indent-size` |
  | `--stv-node-content-padding` | `--stv-node-padding` |
  | `--stv-node-content-border-radius` | `--stv-node-border-radius` |
  | `--stv-node-content-transition` | `--stv-node-transition` |
  | `--stv-node-font-size` | `--stv-font-size` |
  | `--stv-transition-fast` | `--stv-transition-normal` (150ms usages; the four speeds are new, see below) |
  | `--stv-checkbox-focus-ring` | `--stv-checkbox-focus-box-shadow` |
  | `--stv-selected-text` | `--stv-selected-text-color` |
  | `--stv-selected-ring` | `--stv-selected-outline` |
  | `--stv-focused-text` | `--stv-focused-text-color` |
  | `--stv-focused-ring` | `--stv-focused-outline` |
  | `--stv-selected-fill-color` | `--stv-selected-fill-text-color` |
  | `--stv-dragover-bg` | `--stv-drag-over-bg` |
  | `--stv-dragover-shadow` | `--stv-drag-over-box-shadow` |
  | `--stv-drop-placeholder-hover-bg` | `--stv-drop-placeholder-bg-hover` |
  | `--stv-drop-placeholder-hover-border-color` | `--stv-drop-placeholder-border-color-hover` |
  | `--stv-drop-placeholder-hover-shadow` | `--stv-drop-placeholder-box-shadow-hover` |
  | `--stv-drop-placeholder-hover-scale` | `--stv-drop-placeholder-scale-hover` |
  | `--stv-drop-zone-before-color` | `--stv-drop-zone-before-text-color` |
  | `--stv-drop-zone-after-color` | `--stv-drop-zone-after-text-color` |
  | `--stv-drop-zone-child-color` | `--stv-drop-zone-child-text-color` |
  | `--stv-drop-zone-before-active-bg` | `--stv-drop-zone-before-bg-active` |
  | `--stv-drop-zone-after-active-bg` | `--stv-drop-zone-after-bg-active` |
  | `--stv-drop-zone-child-active-bg` | `--stv-drop-zone-child-bg-active` |
  | `--stv-drop-zone-before-active-color` | `--stv-drop-zone-before-text-color-active` |
  | `--stv-drop-zone-after-active-color` | `--stv-drop-zone-after-text-color-active` |
  | `--stv-drop-zone-child-active-color` | `--stv-drop-zone-child-text-color-active` |
  | `--stv-drop-zone-before-active-shadow` | `--stv-drop-zone-before-box-shadow-active` |
  | `--stv-drop-zone-after-active-shadow` | `--stv-drop-zone-after-box-shadow-active` |
  | `--stv-drop-zone-child-active-shadow` | `--stv-drop-zone-child-box-shadow-active` |
  | `--stv-tooltip-color` | `--stv-tooltip-text-color` |
  | `--stv-tooltip-shadow` | `--stv-tooltip-box-shadow` |
  | `--stv-scroll-highlight-shadow` | `--stv-scroll-highlight-box-shadow` |
  | `--stv-context-menu-shadow` | `--stv-context-menu-box-shadow` |
  | `--stv-context-menu-item-font-size` | `--stv-context-menu-font-size` |
  | `--stv-context-menu-item-color` | `--stv-context-menu-text-color` |
  | `--stv-context-menu-item-hover-bg` | `--stv-context-menu-bg-hover` |
  | `--stv-context-menu-icon-size` | `--stv-context-menu-icon-width` |
  | `--stv-context-menu-arrow-color` | `--stv-context-menu-shortcut-color` |
  | `--stv-node-info-reveal-border` | `--stv-node-info-reveal-border-color` |
  | `--stv-node-info-reveal-color` | `--stv-node-info-reveal-text-color` |
  | `--tree-ghost-bg` / `--tree-ghost-color` / `--tree-ghost-shadow` | `--stv-touch-ghost-bg` / `--stv-touch-ghost-text-color` / `--stv-touch-ghost-box-shadow` |
  | `--drop-zone-max-width` | `--stv-drop-zone-max-width` (now declared, 120px) |

  Removed (unused or legacy aliases): `--stv-primary`, `--stv-body-color` (use `--stv-accent-color`
  / `--stv-text-color-1`), `--stv-text-color-2`, `--stv-accent-color-active`,
  `--stv-checkbox-checkmark-width`, `--stv-node-icon-font-size` (the icon inherits the row size),
  `--stv-context-menu-border-color` (→ the `--stv-context-menu-border` shorthand),
  `--stv-context-menu-arrow-color` (the arrow uses `--stv-context-menu-shortcut-color`),
  `--tree-node-indent-per-level`.
- **Standalone defaults are the `--base-*` contract's** (`@keenmate/base-css-variables` 2.0,
  checked by `npm run check:contract` in `prepack`): every input falls back to the contract's
  default (accent `#3b82f6`, text `#334155` / `#f1f5f9`, surface `#ffffff` / `#1e293b`, success
  `#10b981`, danger `#dc2626`, z-index on `--base-z-*`, …) and every derived token to the
  contract's formula on the `--stv-*` input (hover / active overlays, tints 10% / 20% dark,
  text steps, APCA text on the accent, borders, tooltip) — so a standalone `--stv-accent-color` or
  `--stv-main-bg` override brings its dependents along. Visible standalone: the dark surface is
  slate `#1e293b` (was `#1a1a1a`), the row pill is rounded 4px (was square), the context menu has
  the contract's dropdown shadow and stacks at `--base-z-dropdown` (7500, was 1000), the tooltip
  at `--base-z-tooltip` (9000, was 10000), hover is the contract's neutral overlay; the info button
  and the full-label popover follow the theme (fixed GitHub-style colours before); the drag-denied
  badge is the danger colour (was `#e11d48`). With the contract loaded nothing changes.
- **Motion — only the contract's four speeds, CSS only.** `--stv-transition-fast` (150ms) /
  `--stv-transition-normal` (200ms) are replaced by `--stv-transition-fast | -normal | -medium |
  -slow` (→ `--base-duration-*`, 0.1 / 0.15 / 0.25 / 0.3s) and `--stv-ease-standard | -out | -in`
  (→ `--base-ease-*`); every transition and animation reads them (no hard-coded durations).
  Snapped toward faster: 200ms / 0.2s (toggle turn, dragged row, drop placeholder) → normal
  (0.15s); the drag-denied badge pop 0.22s → normal; the drag-denied row tint no longer pulses
  (0.9s, infinite) — it fades in over `--stv-transition-slow` (0.3s) and holds while the node is
  pressed. The loader turns once per `--stv-loader-duration` (0.8s, a loop period; see the shared loader entry). Turn motion
  off with `--stv-transition-*: 0s` (this tree) or `--base-duration-*: 0s` (page-wide).

### Added (theming — 2026-10-29)

- **`prefers-reduced-motion: reduce`** sets the four `--stv-transition-*` to `0s` (the loader
  keeps turning, slower — it shows state).
- **`--stv-disabled-opacity`** (→ `--base-disabled-opacity`, 0.65) — disabled checkbox (was 0.6)
  and, through `--stv-context-menu-disabled-opacity`, disabled menu items (was 0.5).
- Tokens web-treeview already had, now in both: `--stv-hover-bg`, `--stv-active-bg`,
  `--stv-node-bg-active` (+ a `:active` press background on the row), `--stv-text-color-3` /
  `-4` steps on the contract formula, `--stv-input-border-color`, `--stv-shadow-color`,
  `--stv-danger-text-color`, `--stv-border-width`, `--stv-border-radius-sm | -lg`,
  `--stv-spacing-xs … -xl`, `--stv-font-size-xs | -sm`, `--stv-font-weight-medium | -semibold`,
  `--stv-drag-over-border`, `--stv-drag-over-highlight-bg | -border`, `--stv-drop-valid-bg |
  -border-color`, `--stv-drop-invalid-bg | -border-color`, `--stv-drop-placeholder-border`,
  `--stv-drag-denied-flash-bg` / `-badge-color` (declared), `--stv-z-index-dropdown | -drop-zones | -ghost | -overlay`, `--stv-node-info-*`
  (declared, contract defaults). Context menu (the same names as web-treeview's):
  `--stv-context-menu-z-index`, `-border`, `-text-color-hover`, `-item-gap`, `-toggled-color`
  (+ the `--toggled` item style), `-danger-color` (= `--stv-danger-text-color`; the fill colour read
  badly on dark), `-danger-bg-hover`, `-divider-margin`, `-disabled-opacity`.
- **`npm run check:contract`** (`base-contract-check src/lib`, devDependency
  `@keenmate/base-css-variables`, allowlist in `contract-check.json`: `--base-rem` stays 10px),
  run by `prepack`; **`e2e/contract-parity.spec.ts`** (the tree's colours standalone = with the
  contract, light / dark, default and custom accent; page `/test/contract-parity`) and
  **`e2e/motion.spec.ts`**.

### Added

- **Public API for custom menu renderers** — `controller.menuContext(node)`,
  `controller.menuItemDefaults(item, ctx)` and `controller.activateMenuItem(item, ctx, trigger?, event?)`
  are public (were `@internal`, stripped from the published types); `resolveMenuEntries`,
  `getMenuChildren` and the `ResolvedMenuEntry` type are exported from the package index.
  `activateMenuItem` runs the built-in menu's path (`beforeActionCallback` veto → item `onClick` →
  built-in → `onAction`), so a custom renderer cannot bypass a veto. docs/usage.md "Custom menu
  renderer"; `/test/custom-menu` + `e2e/custom-menu.spec.ts`.
- **Menus over empty space** — `controller.menuContext(null)` returns `{ node: null }` +
  `controller`; `activateMenuItem(item, ctx)` accepts a ctx without a node (same order: veto →
  `onClick` → built-in → `onAction`); only the node-free built-ins run (`paste` into the root,
  `expand-all`, `collapse-all`, `sort-all`), node-bound ones are skipped with a debug log and
  `menuItemDefaults` marks them disabled.
- **Expand family (parity with `@keenmate/web-treeview`)** — bindable **`expandedPaths`**
  (`Set<string>`, like `selectedPaths` / `checkedPaths`; assigning replaces the expanded state
  silently; given before the data it applies after the first load), **`onNodeExpand`** /
  **`onNodeCollapse`** (`NodeRef` + `controller`; toggle, keyboard, `expandNodes` /
  `collapseNodes`, accordion siblings — not `expandAll` / `collapseAll`), **`onExpandedChange`**
  (`{ paths: Set<string>, controller }`, any change of the expanded set incl. data changes;
  not for `isSilent` nor for assigning the bindable) and **`beforeExpandCallback`** (`false` keeps
  the node collapsed; a Promise defers the expand and shows the node's loading state — spinner
  toggle `.stv__toggle-icon--loading`, `aria-busy` + `data-loading` on `.stv__node` — lazy
  loading). `isSilent` on `ExpandOptions` now has an effect (no events). The toggle UI goes
  through `toggleNodeExpanded` (accordion + gate in one place); the expand methods' Promise
  settles after an async gate. New types `ExpandedChangeContext`, `BeforeExpandContext`,
  `TreeCallbackContext`.
- **Context-menu model = `@keenmate/web-treeview`'s (core `/actions`, vendored in
  `src/lib/vendor/actions` from web-components-core v1.0.0-rc14)** — `getContextMenuItemsCallback(ctx)`
  gets `TreeMenuContext { node, path, parent, siblings, controller }` and returns entries: core
  action items (`{ id, text, icon, isDisabled, isDanger, isToggled, isVisible, children, onClick(detail),
  get*Callback(ctx), … }`), `createMenuDivider(text?)` (exported) and **built-in action names** `copy cut
  paste delete expand collapse expand-subtree collapse-subtree expand-all collapse-all sort sort-subtree
  sort-all` (texts from `labels`; act on the selection when the clicked node is in it, else on the
  clicked node). **New `beforeActionCallback`** (`false` cancels) and **`onAction`** — order
  `beforeActionCallback` → item `onClick(detail)` → built-in → `onAction(detail)`. 14 new `labels`
  keys: the 13 built-in texts + `showFullLabel` (the `nodeTitleOverflow: 'info'` button's accessible
  name, was hardcoded). New types `TreeMenuContext`, `TreeMenuItem`, `TreeMenuEntry`, `TreeAction`,
  `TreeActionEventDetail` (+ core `ActionItem`, `MenuItem`, `MenuEntry`, `MenuDivider`, …).
- **`<Tree>` exports what web-treeview's element has** — `getSelectedNodes()`, `isNodeSelected(path)`,
  `getVisibleFlatNodes()`, `getTree()`, `getNodeRef(nodeOrPath)`, `openContextMenu(path, x, y)`,
  `isNodeDropAllowed(path)`, the clipboard methods (`copyNodes`, `cutNodes`, `pasteNodes`, `cancelCut`,
  `hasClipboardContent`, `getClipboardOperation`) and the keyboard-navigation family (`navTo`,
  `navNextSibling` … `navSelectPageUp`) plus **new `navNext` / `navPrev`** (next / previous visible
  node; also on `TreeNavigation` / `navigationOverrides`).
- **`controller` on every callback ctx** (was only `beforeKeydownCallback`) — all `on*` events,
  `before*Callback`s, the node transforms, `sortCallback`, the per-node `get*Callback`s and the visual
  callbacks (`getNodeClassCallback`, `getIconCallback`, `getNodeTooltipCallback`, …), `onRenderStart` /
  `onRenderProgress` / `onRenderComplete`, `onContainerResize`. Non-enumerable (like web-treeview's
  component context): destructuring works, `JSON.stringify` / `Object.keys` / a spread skip it.
- **`flatIndentSize`** prop (CSS length per level in flat rendering; default `var(--stv-indent-size)`) —
  same as web-treeview.
- **`ReplaceBranchResult`** (exported) — `replaceBranch` returns the insert result plus `removed`
  (descendants dropped) and `added` (= `count`); `InsertBranchResult` gained `error?` (set when the
  parent / target wasn't found). Same shapes as web-treeview.
- **`duplicateNodes(paths, target, position, transform?, sourceTree?)`** on `<Tree>` (the controller
  had it) — same signature as web-treeview.
- **`onFocusChange({ focusedNode, controller })`** — the focused node changed (click, keyboard,
  `focusNode` / `clearFocus`, removal); `focusNode` / `clearFocus` now honour `{ isSilent: true }`
  (the option used to be ignored). Assigning `bind:focusedNode` stays silent. **`onTreeChange({
  controller })`** — the tree's data / structure changed through a mutation (add / insert / move /
  remove / update / `applyChanges` / paste / drop / sort), once per batch after `nodes` was
  re-collected; not for loading new `nodes`. Parity with web-treeview's `focus-change` /
  `tree-change`. New types `FocusChangeContext`, `TreeChangeContext`.

- **`isSortingEnabled` prop (default `true`)** — `false` = never auto-sort: the input order is
  kept, `addNode` / `addBranch` append at the end, `insertNode` / `insertBranch` / `moveNode` / drop
  keep the exact before / after position (with `orderMember` the order values are still computed
  between the neighbours, for persistence). `isSorted` (the "input is already sorted" hint) stays.
  Also on `TreeController` / `update()`.
- **`sortNodes(paths, options?)` / `sortAll(paths?, options?)`** — explicit sorting: `sortNodes`
  sorts the children of each node (one level; `''` = the root level), `sortAll` whole subtrees
  (`null` / omitted = the whole tree). Both run regardless of `isSortingEnabled`. `SortOptions {
  compareCallback?: ({ a, b }) => number; direction?: 'asc' | 'desc'; isSilent? }` — default rule =
  the tree's own (`sortCallback` → `orderMember` → `Intl.Collator(numeric)` by display value);
  `direction: 'desc'` reverses whichever rule applies. With `orderMember` set, a custom compare (or
  `'desc'`) rewrites the order values (10, 20, 30…) and fires the **new `onNodesReorder`** callback
  once per affected parent: `{ parentPath, nodes, changes: [{ path, oldOrder, newOrder }] }`
  (`isSilent` suppresses it; the tree always re-renders). New exported types `SortOptions`,
  `SortCompareContext`, `NodesReorderContext`. Same API as `@keenmate/web-treeview`.
- **`selectedNodeClass` (renamed to `checkedNodeClass` in the rc16 selection rename below) — opt-in CSS class for checked rows, completing the class-override family (`highlightedNodeClass` / `focusedNodeClass` / `selectedNodeClass`).** Checked rows carry no default row treatment — the checkbox is the signal — so set this prop when you want to style the checked rows themselves. Threaded through `<Tree>` + `update()` + `TreeController`; `Node.svelte` applies it whenever `node.isSelected`. Mirrored in `@keenmate/web-treeview`.

### Changed

- **`TreeController` internals marked `@internal`** and stripped from the published types
  (`stripInternal`): the `on*Handler` / `before*Handler` fields (use the props or `update()`), render /
  drag / virtual-scroll state (`vs*`, `flat*`, `nodeConfig`, `nodeCallbacks`, `draggedNode`,
  `hoveredNodeForDrop`, …) and helpers (`startDrag`, `dragOver`, `drop`, `dropAt`,
  `calculateDropPositionFromEvent`, `handleShortcutKeydown`, `scheduleFlatRenderBatch`, …). The
  snippet props are typed (`Snippet` / `Snippet<[LTreeNode<T>, () => void]>` for `contextMenu`).

- **BREAKING: defaults aligned with `@keenmate/web-treeview`** — `expandLevel` `2` → **`0`** (only the
  roots are visible; pass `expandLevel={2}` for the old look), `shouldHandleKeyboardShortcuts`
  `false` → **`true`** (built-in Ctrl/Cmd+C/X/V, Delete, Esc on a focused tree; `false` opts out),
  `shouldAlignNodeIcons` `false` → **`true`** (the icon column is reserved on every row).
  `shouldUseInternalSearchIndex` stays `true` (web-treeview moved to `true`).
- **BREAKING: `nodeTitleOverflow` default `'wrap'` → `'ellipsis'`** (same as web-treeview) — rows
  keep a fixed height, which virtual scroll needs; pass `nodeTitleOverflow="wrap"` for multi-line labels.
- **BREAKING: keyboard per WAI-ARIA (same as web-treeview)** — **Enter** = the node's default action
  (expand / collapse) in every mode; **Space** toggles selection: the checkbox when checkboxes are
  shown, the focused node in the selection with `selectionMode: 'multiple'` (Enter used to do this),
  **selects** the focused node in single mode without checkboxes (it used to fall back to
  expand / collapse). Space never expands / collapses.

- **BREAKING: mutation vocabulary — `add` / `insert` / `update` / `remove`** (same as
  `@keenmate/web-treeview`). `applyChanges` operations: `'create'` → `'add'` `{ parentPath, data,
  pathSegment? }`, `'delete'` → `'remove'` `{ path }`, **new `'insert'`** `{ targetPath, position, data }`.
  `insertBranch(parentPath, data[])` → **`addBranch`**; **new positioned `insertBranch(targetPath,
  data[], position)`** (`'before' | 'after' | 'child'`; the block's top-level rows keep their order;
  with `orderMember` they get order values spread between the target and its neighbour). **New
  `insertNode(targetPath, data, position)`** — positioned like `moveNode` (`orderMember`: an order value
  between the neighbours; otherwise placed directly next to the target — note that without
  `orderMember` siblings are re-sorted by display value on the next add / move, unless
  `isSortingEnabled={false}`). New exported type
  `InsertPosition`. The context-menu / keyboard Delete command keeps its name (`runDeleteCommand`,
  `onNodeDelete`).
- **BREAKING: `data` → `nodes`; `getAllData()` removed** (`<Tree>`, `<TreeProvider>`, `update()`,
  `TreeController`). `nodes` is the input AND the current state: after a mutation (move / add /
  remove / paste / `applyChanges` / branch ops) the tree writes its current data back — `bind:nodes`
  receives it (coalesced on a microtask; `await tick()` before reading right after a call), and
  `controller.nodes` returns it synchronously. The write-back is not re-inserted (no rebuild, expand /
  selection state kept); assigning a new array still reloads the tree. `node.data` (your object)
  is unchanged. Same as `@keenmate/web-treeview` (`tree.nodes`).
- **BREAKING: display-value sorting is numeric-aware** — siblings without an order value compare
  their display values with `Intl.Collator(undefined, { numeric: true })` (was `localeCompare`):
  `'Item 2'` now sorts before `'Item 10'` (initial load tie-break and every sibling re-sort). The
  automatic re-sort (`addNode`, `moveNode`, `updateNode` of the order value, `addBranch`,
  `refreshSiblings`) and `sortNodes` / `sortAll` share one rule: `sortCallback` (if set) →
  `orderMember` → display value.
- **BREAKING: `silent` → `isSilent` in every options object** (`TreeMutationOptions` of the
  selection / checked / focus mutators, `ExpandOptions`). `isSilent` suppresses events / callbacks
  ONLY — the tree always re-renders: `expandNodes(p, { isSilent: true })` (and `collapseNodes` /
  `expandAll` / `collapseAll`) used to skip the tree-changed notification, so the change didn't show.
- `Ltree.getAllData()` (engine) → internal `_collectData()` — read the tree's data via `nodes`.
- **BREAKING: expand API options are `ExpandOptions { isExclusive?, isSilent? }`** (was `{ exclusive?,
  noEmit? }`) on `expandNodes` / `collapseNodes` / `expandAll` / `collapseAll` (`<Tree>`,
  `TreeController`, `Ltree`); the type is exported. Parameters are `paths` (`string | string[]`;
  `expandAll` / `collapseAll`: `null` / omitted = whole tree, paths = those nodes + all descendants).
  **New `toggleNodeExpanded(path, options?)`**. Same expand vocabulary as `@keenmate/web-treeview` /
  `@keenmate/web-grid` (svelte-treeview has no built-in menu items, so the menu actions don't apply).
- **BREAKING: `setSelectedPaths()` / `setCheckedPaths()` removed** (`<Tree>` and `TreeController`).
  To replace a whole set, assign the bindable `selectedPaths` / `checkedPaths` (or
  `controller.updateProps({ selectedPaths })`) — silent, no event, like any bound prop. Assigning
  `selectedPaths` now also updates the rows (it used to replace the set without clearing the
  previous rows' selected markers). Additive / event-emitting changes stay `selectNodes()` /
  `clearSelection()` / `checkNodes()` / `uncheckAll()`. Same as `@keenmate/web-treeview`.
- **BREAKING: `labels` prop for the UI strings; `noDataText` and `displayValueFallback` removed** —
  `labels?: Partial<TreeLabels>` (props, `update()`, `TreeController.labels` / `getLabel(key)`) merged
  per key over the English defaults: `noData` "No data" (the tree has no nodes), `noResults` "No results
  found" (nodes exist but the search filter matched none — the empty state now tells the two apart),
  `dropHere` "Drop here" (was the hard-coded "Drop here to add"), `noDisplayValue` "[N/A]" (replaces
  `displayValueFallback`), `loading` "Loading…" (the `isLoading` overlay is now `role="status"` with it
  as `aria-label`; also the progressive "Loading… (n/m)" row, which used `...`). `''` = render nothing;
  missing = default. The `noData` / `dropPlaceholder` / `loadingPlaceholder` snippets still replace
  the markup. `resolveLabel()` / `DEFAULT_TREE_LABELS` / `TreeLabels` are exported. Mirrors
  `@keenmate/web-treeview`.
- **BREAKING: canonical boolean names** — `isProgressiveRender` → `isProgressiveRenderEnabled`;
  `isAccordionExpand` → `shouldExpandAsAccordion` (props, `update()`, `TreeController`). Same as
  `@keenmate/web-treeview` (`enable-progressive-render` / `expand-as-accordion`).
- **BREAKING: ctx nouns (no bare `index`, `item` reserved for action items)** — same as
  `@keenmate/web-treeview`: `sortCallback({ items })` → `sortCallback({ nodes })`; the node-transform
  ctx `index` → `rootIndex`; `applyChanges()` `failed[].index` → `failed[].changeIndex`.
- **BREAKING: remaining API names aligned with `@keenmate/web-treeview` and the shared naming
  rulebook** (no aliases):
  - events: `onNodeDragDenied` / `onNodeDropDenied` → `onNodeDragReject` / `onNodeDropReject`;
    `onCopy` / `onCut` / `onPaste` / `onDelete` → `onNodeCopy` / `onNodeCut` / `onNodePaste` /
    `onNodeDelete`.
  - remove vs delete: `deleteBranch` → `removeBranch` (`DeleteBranchResult` → `RemoveBranchResult`);
    the controller's `deleteNodes(paths?)` (the user Delete command: `beforeDeleteCallback` veto +
    `onNodeDelete`) → `runDeleteCommand(paths?)`; new `removeNodes(paths)` = programmatic removal
    (no veto, no event), also on `<Tree>`.
  - search text is `term`: `searchText` (bindable prop / option) → `searchTerm`;
    `filterNodes(term, opts?)` / `searchNodes(term, opts?)`.
  - `selectionMode: 'multi'` → `'multiple'` (`SelectionMode = 'single' | 'multiple'`).
  - virtual scrolling is one `virtualScroll*` family: `virtualRowHeight` → `virtualScrollItemHeight`,
    `virtualOverscan` → `virtualScrollOverscan`, `virtualContainerHeight` →
    `virtualScrollContainerHeight`.
  - boolean prefixes: `shouldShowCheckboxes` → `isCheckboxesShown`, `shouldShowNodeTooltips` →
    `isNodeTooltipsShown`, `shouldShowDropPlaceholderWhenEmpty` → `isEmptyDropPlaceholderShown`,
    `shouldEnableTreeDropZone` → `isTreeDropZoneEnabled`, `tooltipFollowCursor` →
    `shouldTooltipFollowCursor`.
- **BREAKING: context-menu items use `@keenmate/web-components-core`'s `ActionItem` / `MenuItem`
  field names** — `label` → `text`, `onclick` → `onClick`, `className` → `cssClass`; dividers
  `{ divider: true, label }` → `{ divider: true, text }`. Same on the snippet components
  (`<ContextMenuItemC text onClick cssClass>`, `<ContextMenuDividerC text>`). New, from the core
  model: `isDanger` (`.stv__context-menu-item--danger`; the old `danger` class still styles),
  `isToggled` (renders `role="menuitemcheckbox"` + `aria-checked`), `tooltip`.
  `getContextMenuItemsCallback(node, closeMenuCallback, selectedNodes)` →
  `getContextMenuItemsCallback(ctx)` with `ContextMenuContext<T> = { node, selectedNodes,
  checkedNodes, closeMenu }` — `selectedNodes` is now the click selection (the third argument used
  to be the checkbox set; that is `checkedNodes`). Every item's `onClick` receives the same ctx.
  Affects `@keenmate/svelte-treeview-canvas`, which shares these types.
- **BREAKING: every callback takes ONE ctx object (no positional arguments)** — same shapes as
  `@keenmate/web-treeview`, so fields can be added later without breaking anyone. Per-node
  callbacks get `NodeContext<T> = { node }`: `getIsExpandedCallback`, `getIsSelectableCallback`,
  `getIsCheckedCallback`, `getIsDraggableCallback`, `getIsDropAllowedCallback`,
  `getAllowedDropPositionsCallback`, `getIsCollapsibleCallback`, `getDisplayValueCallback`,
  `getSearchValueCallback`, `getNodeTooltipCallback`, `getIconCallback`, `getIconColorCallback`
  (`(node) => …` → `({ node }) => …`). `nodeClass` / `nodeContentClass` are renamed
  `getNodeClassCallback` / `getNodeContentClassCallback` and take `{ node }`. `sortCallback(items)` →
  `sortCallback({ nodes })` (`SortContext<T>`). `beforeCheckboxToggleCallback(node, checked,
  affectedPaths)` → `({ node, isChecked, affectedPaths })` returning `false` / `string[]` / nothing.
  Node transforms `(data, ctx)` → `(ctx)` with `ctx.data` added to `NodeTransformContext`
  (`NodeTransformCallbackContext<T>` / `NodeTransformCallback<T>`) — `nodeOutputTransformationCallback`,
  `nodeInputTransformationCallback` and the `transform` argument of `pasteNodes` / `duplicateNodes`;
  `copyNodeWithDescendants`' `transformData(data, node)` → `({ data, node })`.
  `onContainerResize(size, deviceClass)` → `({ size, deviceClass })`.
- **BREAKING: `onTreeKeydown` → `beforeKeydownCallback`, and the return value is inverted** — it is
  an interceptor, so it follows the `before*Callback` contract: return `false` to suppress the
  tree's keyboard handling (navigation + built-in shortcuts; the key is preventDefault-ed), nothing
  to continue (was: return `true` to suppress). Synchronous — a returned Promise is ignored with a
  warning. ctx unchanged: `KeydownContext<T> = { event, focusedNode, selectedNodes, controller }`.
- **BREAKING: selection vocabulary aligned with `@keenmate/web-treeview` and the shared
  `--base-*` item states — the click set is now "selected", the checkbox set "checked".**
  Two-phase rename, no aliases. Phase 1 (checkbox, was "selected" → "checked"): `selectedPaths` →
  `checkedPaths`, `selectNode`/`selectNodes`/`selectAll`/`deselectNode` → `checkNode`/`checkNodes`/
  `checkAll`/`uncheckNode`, new `uncheckNodes(paths, opts?)`, `clearSelection(paths?)` →
  `uncheckAll(opts?)` (paths form → `uncheckNodes`), `setSelectedPaths` → `setCheckedPaths`,
  `getSelectedNodes`/`isNodeSelected` → `getCheckedNodes`/`isNodeChecked`, `isSelectedMember`/
  `getIsSelectedCallback` → `isCheckedMember`/`getIsCheckedCallback`, `cascadeSelectPolicy`/
  `CascadeSelectPolicy` → `cascadeCheckPolicy`/`CascadeCheckPolicy`, `onSelectionChange` →
  `onCheckedChange`, `LTreeNode.isSelected` → `isChecked`, `VisualState.selected`/`notSelected` →
  `checked`/`unchecked`, the v5 checked-row class prop `selectedNodeClass` → `checkedNodeClass`.
  Phase 2 (click set, was "highlighted" → "selected"): `highlightedPaths` → `selectedPaths`,
  `highlightNode`/`highlightNodes`/`highlightAll`/`clearHighlight`/`setHighlightedPaths` →
  `selectNode`/`selectNodes`/`selectAll`/`clearSelection`/`setSelectedPaths`,
  `getHighlightedNodes`/`isNodeHighlighted` → `getSelectedNodes`/`isNodeSelected`,
  `onHighlightChange` → `onSelectionChange`, `highlightedNodeClass` → `selectedNodeClass`,
  `HighlightMode` → `SelectMode` (`SelectionMode` stays the single/multiple knob),
  `LTreeNode.isHighlighted` → `isSelected`, `NodeRenderContext.isSelected`/`isHighlighted` →
  `isChecked`/`isSelected`, `toggleFocusedHighlight` → `toggleFocusedSelect`, controller
  `navHighlight*` → `navSelect*`, `onTreeKeydown` ctx `highlightedNodes` → `selectedNodes`.
  CSS: `.stv__node-content--highlighted` → `--selected`, presets `--highlight-bold|border|brackets|fill|glow`
  → `--selected-*`; variables `--stv-highlighted-*` → `--stv-selected-*`, `--stv-highlight-bg|color` →
  `--stv-selected-fill-bg|color`, `--stv-highlight-ring-color` → `--stv-selected-preset-ring-color`;
  reads `--base-selected-*` (base-css-variables 2.0.0-rc03 renamed `--base-highlighted-*`).
  "Highlight" now only means visual emphasis: `scrollHighlightClass`, `.stv__node-content--scroll-highlight`,
  `scrollToPath({ highlight })`, drag-over highlight.

- **Shadows share one tone with pure-admin: `--base-shadow-color`.** Tooltip, node info reveal,
  drag ghost and the context-menu fallback keep their sizes but take their colour from
  `--base-shadow-color` (falls back to the previous black without the base layer).
- **Theme-comparison example regenerated** by the new `npm run extract-theme-tokens`
  (`scripts/extract-theme-tokens.mjs`) from the compiled pure-admin themes — contract names only.
  The old copies were stale (Corporate "light" carried dark-mode text colours; dead
  `--base-hover-overlay` / `-focus-ring-*` / `-palette-1-bg`). The vendored web-multiselect on that
  page is now the 2.0-contract build (it read the 1.x `--base-accent-*` names).
- **Reads `--base-primary-*` (was `--base-accent-*`)**, following `@keenmate/base-css-variables`
  2.0.0, which drops the `accent` names: `--base-primary-color[-hover|-active]`,
  `--base-primary-bg-subtle[-hover]` (was `-color-light[-hover]`) and `--base-on-primary-text-color`
  (was `--base-text-color-on-accent`). The component's own `--*-accent-*` tokens keep their names.
  Docs, examples and manifest updated.
- **Tooltip background no longer falls back through `--base-inverse-bg`** (removed in
  `@keenmate/base-css-variables` 2.0.0): it reads `--base-tooltip-bg` directly, then the
  component's own default. No visual change — `--base-tooltip-bg` is always defined by the contract.
- **Reads the 2.0.0 type-stating names:** `--base-outline-width` / `--base-focused-outline` /
  `--base-highlighted-outline` (were `-ring`), `--base-*-text-color` (was `-text`),
  `--base-on-<role>-text-color` (was `--base-text-on-<role>`), `--base-input-text-color` (was
  `--base-input-color`), `--base-input-icon-color` / `-icon-bg-hover` (were `--base-input-clear-*`),
  `--base-tooltip-text-color` (the `--base-tooltip-color` duplicate is gone) — whichever of these
  the component uses.

- **Node state styling reworked into a one-channel-per-state model, driven by the shared `--base-*` item-state tokens — a highlighted tree row and a selected web-multiselect option on the same page now look identical.** Each interactive state owns a single visual channel so they compose instead of fighting: **selection-highlight** (`.stv__node-content--highlighted`) paints a soft accent tint (the old 1px outline is gone — it double-painted against focus/hover); **hover** is a neutral tint, suppressed under a highlighted row (they share the background channel); **cursor-focus** is a thin 1px INSET outline ring (`outline-offset` = −width) — outline is its own paint channel, so the box-shadow presets and the scroll flash can't erase it, and it never shifts layout or bleeds onto neighbouring rows. Focus now ships a **default look** where before it shipped none, via the fallback class `.stv__node-content--focused-default` (applied only when no `focusedNodeClass` is set; the always-present `.stv__node-content--focused` hook is unchanged). The tokens read `@keenmate/base-css-variables` 1.0.7's new `--base-highlighted-bg` / `-bg-hover` / `-color` / `-border` and `--base-focused-bg` / `-color` / `-border` (same values as inline fallbacks when the base file isn't loaded): `--stv-highlighted-bg` (accent 10%), `--stv-highlighted-bg-hover`, `--stv-highlighted-text`, `--stv-highlighted-ring` (`none`), `--stv-focused-ring` (`1px solid` accent; `none` hides the ring), `--stv-focused-bg` (`transparent`, painted only on a focused row that isn't highlighted), `--stv-focused-text`, `--stv-focused-outline-offset` (`calc(-1 * var(--base-ring-width, 1px))` — follows the shared ring-width token so a thicker ring stays inset). The `/examples/interaction` demo defaults to the built-in looks (tint + ring) and offers the old left accent bar as a `focusedNodeClass` recipe. The same model is in `@keenmate/web-treeview` and `@keenmate/web-multiselect`.
- **Lighter highlight presets + a real checkbox gap.** `--highlight-border` and `--highlight-glow` are now 1px INSET hairline rings (`--stv-highlight-ring-color`) over the soft tint — no more 2px border + forced `6px 10px` padding (the row jumped on highlight) and no outer glow bleeding onto neighbouring rows; both follow `--stv-node-content-border-radius` instead of hardcoded 4px/6px. The pill now sits `--stv-checkbox-gap` (default `0.6rem`) clear of the checkbox, so tints/rings no longer touch the box — the gap is a `margin-left` on `.stv__checkbox ~ .stv__node-content`, not a margin on the `<input>`, because unlayered resets (Bootstrap reboot `input { margin: 0 }`, Tailwind preflight) beat the library's layered rules. `--highlight-brackets` now shows its `❯ label ❮` chevrons with checkboxes on too (they were suppressed whenever a checkbox was present, leaving only a bold-text fallback — a leftover from before highlight and checked were separate states). Removed the never-applied `.stv__node-content--multi-selected` rule + `--stv-multi-selected-bg/-outline` tokens (use `--stv-highlighted-bg`). Showcase: `app.html` now pins `@layer reset, variables, component, overrides` up front — the examples' `* { margin: 0; padding: 0 }` reset was registering AFTER the library's layers and silently zeroing its margins/paddings.

- **`dropZoneLayout` values `'above'` / `'below'` renamed to `'before'` / `'after'`** — finishing the drop-position rename, so the whole drag & drop surface uses one before/after vocabulary. They still mean "all three floating zones in a row above / below the hovered node" (`dropZoneMode="floating"` only); the container classes follow: `.stv__drop-zones--above` / `--below` → `.stv__drop-zones--before` / `--after`. Type `DropZoneLayout` = `'around' | 'before' | 'after' | 'wave' | 'wave2'`. The drag-drop / tree-editor demos map previously saved `above`/`below` settings.

### Fixed

- Space / `toggleFocusedSelect()` toggled a `$state` clone of the bound `focusedNode` — the row
  kept its selected look; it now toggles the tree's own node.
- A context menu opened from a click handler (`openContextMenu(...)` in a button's `onclick`) closed
  at once: the outside-click listener saw the opening click. Listeners attach on the next task now.

- **Search after removals finds the right nodes.** The internal search index is keyed by a node's
  slot in a flat array; removing nodes (`removeBranch`, `replaceBranch`, `applyChanges` deletes)
  compacted that array, so every later hit resolved to the wrong node, and `removeNode` never
  dropped the node from search at all (removed nodes stayed findable). Removed slots are now
  tombstones and their index entries are removed; `addNode` also indexes the new node (it was never
  searchable). Shared bug with `@keenmate/web-treeview` (still open there).
- **Emoji icons render.** An `iconMember` / `getIconCallback` value that isn't a CSS class
  list (an emoji such as `🗂️`, a symbol) went onto the `<i>` as a class, so the icon slot stayed
  empty — the IC02 emoji demo showed nothing. Such a value is now rendered as the icon's text;
  class lists (`fa-solid fa-user`) still go on the class. Same fix as `@keenmate/web-treeview`.

- **Tooltip `followCursor` no longer pins to the row's top-left corner.** The cursor rect is now seeded on `mouseenter` (and the move listener attached there) instead of in `show()`. A stationary pointer during the 400ms show-delay fired no `mousemove`, so the virtual reference fell back to the full row rect.
- **Drop placeholder no longer triggers a horizontal scrollbar.** `.stv__drop-placeholder` is `box-sizing: border-box` (the 2px dashed border no longer overruns the container width), and `--stv-drop-placeholder-hover-scale` now defaults to `1` (was `1.015`, which spilled past both edges).

### Removed

- **BREAKING: `scrollToPath(path, options)` options = web-treeview's `ScrollToPathOptions`** —
  `{ shouldExpandAncestors = true, shouldHighlight = false, behavior, block, inline }` (native
  ScrollIntoViewOptions fields). Removed: `expand`, `expandTarget`, `highlight` (default was `true`),
  `scrollOptions`, `containerScroll`, `containerElement`. Keyboard navigation still scrolls only the
  tree's scroll container.
- **BREAKING: `RemoveBranchResult.removedCount` → `count`** (`{ success, count, error? }`, like web).
- **BREAKING: `expandIconClass` / `collapseIconClass` removed** (were deprecated) — `iconSet` +
  `toggleIconMode` cover them.

- **BREAKING: `TreeController.nodeRef()` → `getNodeRef()`**; `getNodeIsDropAllowed(node)` →
  **`isNodeDropAllowed(path)`**; `isFloatingPositionAllowed` is internal now (`_isFloatingPositionAllowed`).
  `openContextMenu(node, x, y)` → **`openContextMenu(path, x, y)`**.

- **BREAKING: the old context-menu ctx / types** — `ContextMenuContext` (`{ node, selectedNodes,
  checkedNodes, closeMenu }`), `ContextMenuItem`, `ContextMenuDivider`, `ContextMenuEntry` (types) →
  `TreeMenuContext` / `TreeMenuItem` / `MenuDivider` (`createMenuDivider()`) / `TreeMenuEntry`. Item
  `onClick` receives the action detail (menu ctx + `{ action, id, item, source, … }`). Read the
  selection via `ctx.controller.getSelectedNodes()`, close via `ctx.controller.closeContextMenu()`.
- **BREAKING: `DEFAULT_TREE_LABELS` → `DEFAULT_LABELS`** (same name as web-treeview).

- **BREAKING: `getExpandedPaths()` / `setExpandedPaths(paths)`** (component + `TreeController`) —
  read / assign `bind:expandedPaths` (or `controller.expandedPaths` / `update({ expandedPaths })`).

- **BREAKING: debug aids removed — `shouldDisplayDebugInformation` and
  `shouldDisplayContextMenuInDebugMode`.** Both were Sep-2025 development tools, not user
  features. The "Debug Info" stats box above the tree (`.stv__debug-info` / `.stv__debug-stats`,
  `debug.css`) is gone, and so is the debug context menu that pinned itself open at a fixed spot.
  `Ltree`'s `shouldDisplayDebugInformation` option/field went with it (it only gated one
  `copyNodeWithDescendants` warning, which now always goes through the `LTREE:DATA` logger).
  Use the loggers instead: `enableLogging()` / `setCategoryLevel('LTREE:DATA', 'debug')`. Tree
  statistics stay available on a headless `TreeController` (`controller.statistics`). Same removal as
  `@keenmate/web-treeview`.

## [5.0.0-rc15] - 2026-10-07 [PUBLISHED]

### Changed
- **The checkbox now emits the canonical single-`<input>` render contract shared with `@keenmate/web-multiselect` (`.ms__checkbox`) and web-treeview — same DOM output, different tech.** The old `<label class="stv__checkbox">` + hidden `<input>` + visible `<span class="stv__checkbox-box">` three-element model is **gone**; `.stv__checkbox` is now the styled `<input type="checkbox">` itself (`appearance:none`, the input IS the box), the tick/dash is `.stv__checkbox::after`, and the **indeterminate state is a modifier class `.stv__checkbox--indeterminate` + `aria-checked="mixed"`, not the native `.indeterminate` DOM property** (so it survives re-render / virtual scroll — removes the `setIndeterminate` Svelte action). Box + border + radius all scale via `calc(... * var(--stv-checkbox-scale))` with `box-sizing: border-box` and no CSS `transform`, so the two components render pixel-identical boxes that scale in lockstep off the shared `--base-checkbox-scale`. **CSS hook `.stv__checkbox-box` is removed** (style `.stv__checkbox` directly). The checkmark render method (calc-all, no transform, `border-box`) is documented in `@keenmate/base-css-variables` → "Checkbox render method".
- **The checkbox checkmark and indeterminate dash are now mask glyphs, not CSS-border shapes.** `.stv__checkbox::after` previously drew the check with rotated borders and the dash with a `border-bottom`; both now render `--stv-icon-check` / `--stv-icon-indeterminate` as a `currentColor` mask tinted by `--stv-checkbox-checkmark-color` — themeable via the base contract, matching the disclosure glyph. `--stv-checkbox-checkmark-width` no longer affects the glyph (stroke width is baked into the SVG) — kept as a no-op for back-compat.
- **The four parallel toggle-glyph CSS-class families were collapsed into the single `iconSet` knob (see Added).** `stv__toggle-icon--expand-alt` / `--collapse-alt` / `--expand-plus` / `--collapse-minus` / `--expand-arrow` / `--collapse-arrow` are **removed**; there is now one `stv__toggle-icon--expand` disclosure class whose picture is decided by the `--stv-icon-*` variables. `Node.svelte` renders that one class + an `.expanded` state marker; for the built-in glyph, swap/rotate is CSS-driven (via `data-toggle-icon-mode` / `data-icon-set`) rather than class-name swapping. `expandIconClass` / `collapseIconClass` are **deprecated** but remain a working escape hatch for a *custom* glyph class (e.g. FontAwesome), which isn't a CSS mask: in `swap` mode `Node.svelte` still swaps `expandIconClass` ↔ `collapseIconClass`, and in `rotate` mode the custom glyph still rotates (rotation is keyed off the shared `.stv__toggle-icon.stv__clickable`, not `--expand`). Consumers who set `expandIconClass="stv__toggle-icon--expand-plus"` etc. to pick a *built-in* glyph should switch to `iconSet`.
- **All remaining built-in glyphs are now Lucide icons drawn via CSS `mask`, so they inherit `currentColor` and are swappable per-instance.** Three holdouts were converted off unicode/emoji: the **context-menu submenu arrow** (`▸` → Lucide `chevron-right`, via `--stv-icon-chevron-right`), the **drag-denied badge** (the `🚫` emoji — which rendered differently per OS and couldn't be recoloured — → Lucide `ban`, via `--stv-icon-ban`, tinted by `--stv-drag-denied-badge-color`), and the **scroll-highlight direction markers** (`⇨`/`⇦` → Lucide `arrow-right`/`arrow-left`, via `--stv-icon-arrow-right`/`--stv-icon-arrow-left`). This matches the toggle-icon set (chevron/square-plus/minus/arrow) and the new node-info ⓘ, which were already Lucide masks. Deliberately left as-is: the CSS-drawn checkbox check/dash (conventional, scales with `--stv-checkbox-size`), the highlight-bracket `❯`/`❮` decorative style, and the opt-in `--leaf` dot. (The four parallel toggle-glyph class families this bullet originally also mentioned — `--*-alt` / `--*-plus` / `--*-arrow` — were collapsed into the single `iconSet` knob later in this cycle; see below.)
- **Drag-and-drop rewritten from native HTML5 DnD to a unified Pointer Events manager (mouse / pen / touch).** The whole drag is now driven by `pointerdown`/`pointermove`/`pointerup`/`pointercancel` listeners the source controller attaches to `window` — there is **no browser drag session**, so re-rendering or moving the dragged row mid-drag can no longer freeze the page (the failure mode native DnD hits, and the reason the old touch path had to be hand-rolled). `Node.svelte` now emits a single `onpointerdown`; the native `draggable` attribute, `ondragstart`/`ondragover`/`ondragleave`/`ondrop` and the separate `ontouchstart`/`move`/`end` handlers are gone. Mouse/pen engage on a 5px move threshold; touch keeps the long-press (with the existing "can't move this" denied feedback). Commit still happens on drop (`elementFromPoint` → target row). **Cross-tree** drops route to the target tree's controller via the clipboard registry + a new `data-tree-id` on `.stv__container` (the dragged set travels through the module-level `dragSet`, not `dataTransfer`). Glow **and** floating drop-zone visuals now come from controller state and light up in whichever tree the pointer is over (including cross-tree); `Esc`/`pointercancel` restores the pre-drag highlight. Draggable rows get `touch-action: none; user-select: none` so a mouse drag doesn't select the label and a touch drag isn't hijacked into a scroll. All `on*`/`before*` drag hooks (`onNodeDragStart`/`DragOver`/`Drop`, `beforeDragStartCallback`, `beforeDropCallback` + `DropGroup[]` routing, multi-drag, manifest holes) are preserved; their context `event` is now a `PointerEvent`.

- **Examples showcase consolidated, normalized, and given coded section headings.** Ported the presentation overhaul from `@keenmate/web-multiselect`. (1) **Merged four overlapping pages** into their siblings: `expand-collapse` → **Basic Usage** (`/examples/basic`, now the quick "what is this library" tour, `BU01–07`), `silent-highlight` → **Interaction** (`IN05 · Silent State Restore`), `branch-operations` → **Data Structures** (`DS05/06 · Branch Operations` + live org-chart demo), and `scenarios` → **Tree Editor** (`TE05 · Business Scenarios` — the five DB-workflow tabs). Those four routes and the now-orphaned `ExampleHeader.svelte` are deleted; the landing registry drops from 15 to 11 cards. (2) **Coded section headings** — every page prefixes its `<h2>`s with a per-page code (`BU01 ·`, `IN02 ·`, `DD03 ·`, …) and dropped the emoji from every `<h1>`, so the outline reads consistently. (3) **Shared CSS extraction** — the reusable example vocabulary that pages were each redefining (`.reference-table`, `.log-panel`/`.log-entry`, `.subsection`, `.badge.new`, `.muted`, `kbd`, `.metric(s)`, `.tabs`/`.tab`, `.control-row`, `.unsaved-badge`, `.demo-card`, `.card-grid`, a `pre code` reset) is now defined once in `static/examples-shared.css`; per-page `<style>` blocks were normalized onto it, keeping only genuinely-unique visuals local (custom-layout's iOS/dendrogram UI, theming's brand-variant `--base-*` wrappers, basic's indentation-demo readout). Showcase-only — no change to the published library.

### Added
- **The checkbox checkmark + tri-state dash now chain to the shared `--base-icon-*` contract.** New `--stv-icon-check` / `--stv-icon-indeterminate` (each `var(--base-icon-check|-indeterminate, <inline Lucide fallback>)`) drive the `.stv__checkbox::after` glyph, so a theme reskins the checkmark and the partial-selection dash across every Keenmate component from one place. Manifest gains the two base tokens + two `--stv-icon-*` vars.
- **`iconSet?: 'chevron' | 'triangle' | 'plus-minus' | 'arrow'` (default `'chevron'`) — one knob picks the disclosure glyph, and it chains to the shared `--base-icon-*` contract.** Replaces the old *four parallel CSS-class families* (`--expand`/`--collapse`, `--expand-alt`/`--collapse-alt`, `--expand-plus`/`--collapse-minus`, `--expand-arrow`/`--collapse-arrow`) with **one** `--stv-icon-expand` / `--stv-icon-collapse` variable set that `iconSet` simply *re-points* — via a `data-icon-set` attribute on `.stv__container` — while the rendering rule and the single `stv__toggle-icon--expand` class never change. This is the pure-admin "one canonical structure, rigidity over flexibility" rule (a wrapper/generator emits one DOM tree per component) applied here, and it matches the sibling `@keenmate/web-treeview`. Each set chains its glyph to a `--base-icon-*` token (`chevron` → `--base-icon-chevron`, `triangle` → `--base-icon-caret-down`, `plus-minus` → `--base-icon-expand`/`--base-icon-collapse`), so setting one base token reskins the disclosure glyph across every Keenmate component at once; `arrow` uses an inline Lucide glyph (no base equivalent). Threaded through `<Tree>` + `update()`; demo `/examples/theming` TH04 (live picker + a `--base-icon-chevron` reskin toggle) & TH05 (reference table); guarded by `e2e/icon-set.spec.ts` + fixture `/test/icon-set`.
- **Per-set glyph rotation tokens — `--stv-icon-rotate-collapsed` / `--stv-icon-rotate-expanded`.** A base glyph's native orientation varies, so each `icon-set` declares its own collapsed→expanded offsets (chevron/arrow point right → `0° → 90°`; the filled caret points down → `-90° → 0°`). Mirrors the rotation tokens `@keenmate/web-multiselect` and `@keenmate/web-daterangepicker` needed for the same reason. `plus-minus` is inherently a swap set (a rotated +/− is meaningless), so it glyph-swaps regardless of `toggleIconMode` and its rotation is a no-op.
- **`nodeTitleOverflow?: 'wrap' | 'ellipsis' | 'info'` (default `'wrap'`) — control what the built-in node label does when it's wider than the row.** `wrap` (current behaviour) lets the label wrap onto multiple lines; `ellipsis` keeps it on one line and clips with `…`; `info` is `ellipsis` PLUS a trailing circled-ⓘ affordance that appears **only on rows whose label is actually clipped** — clicking it reveals the full label in a floating popover (the touch/no-hover substitute for the native `title` tooltip, which `info` mode also sets on clipped rows). Ported from the fullscreen clipped-label affordance in `@keenmate/web-multiselect`, adapted for an always-inline tree. Wrap/ellipsis are pure CSS, gated by `data-node-title-overflow` on `.stv__container` (flex `min-width: 0` fixes so the ellipsis engages); `info` adds a per-node clip measure (`scrollWidth > clientWidth`) that re-runs on content change and — via the shared `ResizeObserver` from the new responsive vendor — on container/indent/font resize, so the ⓘ appears and disappears as the box narrows and widens. The reveal is placed with `@floating-ui/dom` (already a dependency), `position: fixed` so it escapes the tree's overflow clip, and dismisses on a second click / outside pointer / scroll / Escape; clicking the ⓘ never selects the node. Only the default label path participates — a `nodeTemplate` snippet owns its own layout. The ⓘ glyph is the **Lucide `info` icon** drawn via a CSS `mask` (inherits the button's `color`), swappable wholesale through `--stv-icon-info`. New CSS hooks: `.stv__node-info`, `.stv__node-info-reveal` (+ `--stv-icon-info`, `--stv-node-info-*` / `--stv-node-info-reveal-*` variables). Threaded through `<Tree>` + `update()`; demo `/examples/responsive` RS03 (mode switch over the ISCO titles); guarded by `e2e/node-title-overflow.spec.ts` + fixture `/test/node-title-overflow`.
- **Responsive container/viewport/device signal — the tree now surfaces a live measure of its own space (and the device) so consumers can adapt settings to it.** The device/viewport/container-size engine from `@keenmate/web-components-core` (`environment.ts` + `element-size.ts`) is **transferred 1:1** into `src/lib/vendor/environment` (zero-dependency, SSR-safe, ref-counted over one shared `matchMedia`/`ResizeObserver`; the overlay/fullscreen tier is deliberately NOT taken — the tree renders inline). A runes bridge (`src/lib/core/responsive.svelte.ts`) turns each imperative `subscribe → unsubscribe` into reactive `$state` (the unsubscribe becomes the `$effect` cleanup): `containerSize(getEl)` and `environmentState()`. `<Tree>` exposes the signal **signal-only** (it changes none of its own rendering) two ways: a **bindable `containerSize`** (`ElementSize` — declarative `$derived` reads) and an **`onContainerResize(size, deviceClass)`** callback (imperative; `deviceClass` via `classifyDevice` — capability + physical size, orientation-robust). The emitted box is a fresh plain snapshot with a last-emitted guard, and the bridge uses `$state.raw`, so a consumer's `bind:` can't alias the tree's reactive state into a write-back loop. The raw primitives (`observeEnvironment`/`observeViewport`/`observeElementSize`/`classifyDevice`/`configureBreakpoints`/`getEnvironment`/`TABLET_MIN_SHORT_SIDE` + types) are re-exported for app-level (non-Svelte) AB10-style adaptation. Demo `/examples/responsive` (`RS01–03`); guarded by `e2e/responsive.spec.ts` + fixture `/test/responsive`; vendored modules keep their upstream unit tests (jsdom-scoped, 38 tests). Groundwork for a future `@keenmate/svelte-components-core`.
- **Edge autoscroll during a pointer drag.** Native DnD auto-scrolled a container near its edges for free; the pointer drag now does it itself. When the pointer nears the top/bottom of the nearest scrollable ancestor (or the page), a `requestAnimationFrame` loop scrolls it — speed scaling with edge proximity — and re-resolves the hover target under the stationary pointer, so off-screen drop targets are reachable in a scrollable tree. Stops on drop/cancel.
- **Floating "on this page" chapter navigation across the examples showcase** (`src/routes/ChapterNav.svelte`, ported from web-multiselect). A tab pinned to the right edge expands into a jump list: on an example page it auto-scans the `<h2>` sections (assigning scroll-margin ids) with scroll-spy and re-scans on client-side navigation; on the landing page it renders a cross-page list fed from the same `examples` registry. Positioned with `@floating-ui/dom` (already a dependency). Mounted once in `examples/+layout.svelte` (in-page mode) and via `<ChapterNav items={…} />` on `/` (cross-page mode).
- **The examples showcase now builds and serves as a Docker image** — mirroring the `@keenmate/web-multiselect` setup, adapted for SvelteKit. A multi-stage `Dockerfile` builds the static site (`npm ci` → `generate-constants` + `build:showcase` → `build/`, skipping the library `prepack`) and serves it from `nginx:alpine`; a separate `nginx.conf` silently drops vulnerability-scanner traffic (`444` by UA / probe-path / probe-extension), long-caches the hashed `_app/immutable/` assets, and uses `try_files $uri $uri.html $uri/ /index.html` (prerendered pages + SPA fallback). `make image-build` / `image-run` / `image-stop` / `image-clean` drive it, with a configurable container runner (`.makefile.env`, `DOCKER_RUNNER` default `podman`) and served port (`IMAGE_PORT` default `17780`). No version-badge or dev-entry patching needed — SvelteKit bakes the version in via `constants.generated.ts` and bundles all sources.

- **`draggedNodeClass?: string` — swap the dragged source row's visual with your own class, plus `--stv-dragged-opacity` / `--stv-dragged-scale` to tune the built-in one.** Completes the class-override family (`highlightedNodeClass` / `focusedNodeClass` / `dragOverNodeClass` / `scrollHighlightClass`): when set it REPLACES the built-in `.stv__node-content--dragged` visual on the dimmed row left in place during a drag (the built-in modifier is suppressed, so classes don't stack). To merely tune the default instead, the opacity and scale of `.stv__node-content--dragged` are now driven by `--stv-dragged-opacity` (0.5) / `--stv-dragged-scale` (0.95). Threaded through `<Tree>` + `update()`; demo `/examples/drag-drop` DD01. Mirrored 1:1 in `@keenmate/web-treeview` (`draggedNodeClass` / `dragged-node-class` attr + `--wtv-dragged-scale`).
- **The render snippets now receive a `NodeRenderContext` as their last argument — so they can adapt to device/space + live node state.** `nodeTemplate(node, ctx)`, `icon(node, value, ctx)` and `tooltip(node, ctx)` all get `ctx: NodeRenderContext = { deviceClass: 'mobile'|'tablet'|'desktop', container: { width, height }, isExpanded, isSelected, isHighlighted, isFocused, level, hasChildren }`. `deviceClass`/`container` come from the responsive signal (the existing `environmentState`/`containerSize` bridges — no extra observers); the rest mirror the node at render time and update reactively (collapse a node → `ctx.isExpanded` flips). Backward compatible: existing `(node)` snippets keep working (the extra arg is ignored). Exported type `NodeRenderContext`. Mirrored in `@keenmate/web-treeview` (`renderNodeCallback(node, el, ctx)` / `renderIconCallback(node, value, el, ctx)`). Guarded by `e2e/render-context.spec.ts` + fixture `/test/render-context`.
- **Per-node icons on EVERY node — `iconMember` / `getIconCallback` (value) + `iconColorMember` / `getIconColorCallback` (color) + an `icon` snippet (custom render).** svelte-treeview had no built-in icon mechanism (icons came only from a `nodeTemplate` snippet). Now a dedicated `.stv__node-icon` element renders on every node (branch *and* leaf), between the toggle/checkbox and the label, independent of `nodeTemplate`. The VALUE comes from `iconMember` (data key) or `getIconCallback(node)`; the default render is `<i class="stv__node-icon {value}">` (FontAwesome-friendly). Override the render with the **`icon` snippet** `(node, value)` for inline SVG / unicode / custom markup. COLOR comes from `iconColorMember` / `getIconColorCallback` (applied inline) or the `--stv-node-icon-color` var (default `currentColor`). `shouldAlignNodeIcons` reserves the icon column (`--stv-node-icon-width`) so labels align even on rows with no icon. Threaded through `<Tree>` + `update()`; demo `/examples/icons`; guarded by `e2e/node-icons.spec.ts` + fixture `/test/node-icons`. Mirrored in `@keenmate/web-treeview` (`iconMember`/`iconCallback`/`iconColorMember`/`iconColorCallback`/`renderIconCallback`), which also **moves the leaf icon out of the toggle slot** into the same dedicated element (branches previously got no icon).
- **`--stv-node-content-transition` — the row (`.stv__node-content`) transition is now a single variable, and its default is `none` (instant hover).** Previously the hover background faded over `--stv-transition-normal` (200ms) + box-shadow over `--stv-transition-fast`, which made the highlight trail the cursor down the list (sluggish). Hover is now instant by default; restore the animation by setting `--stv-node-content-transition: background-color var(--stv-transition-normal) var(--stv-ease-standard), box-shadow var(--stv-transition-fast) var(--stv-ease-standard)`. Mirrored in `@keenmate/web-treeview` (`--wtv-node-transition` default flipped to `none`).
- **Hover/focus node tooltips — `shouldShowNodeTooltips` + a `tooltip` snippet or `getNodeTooltipCallback`, the direct analog of `@keenmate/web-multiselect`'s option tooltips.** The tree had no tooltip API; content came only from a `nodeTemplate`'s own native `title` or the clipped-label `nodeTitleOverflow="info"` reveal. Now a `tooltip(node)` **snippet** (rich Svelte content — wins when present) or a plain-text **`getNodeTooltipCallback(node) => string`** drives a portaled, Floating-UI-positioned tooltip, shown on `mouseenter`/`focusin` and hidden on `mouseleave`/`focusout` with configurable `tooltipDelay` (default `{ show: 400, hide: 100 }`), `tooltipPlacement` (default `'top-start'`), `tooltipOffset` (default `8`) and `tooltipFollowCursor`. Implemented as a reusable **`use:tooltip` Svelte action** (`src/lib/actions/tooltip.ts`, exported) built on the `@floating-ui/dom` already shipped — it mirrors the core `createTooltip` preset (web-components-core) semantics (`autoUpdate` while visible, `followCursor` virtual element, `data-theme` inheritance) without vendoring the vanilla helper. The tooltip is portaled **into the tree's `.stv__container`** (not `<body>`) so the `--stv-tooltip-*` / inherited `--base-*` tokens resolve — `position: fixed` still escapes the container's overflow — mirroring how web-multiselect portals into its shadow root. The snippet is rendered into a hidden per-node host element the action adopts into its panel (the `content: HTMLElement` path), so Svelte keeps the content reactive. The tooltip surface (`.stv__tooltip` / `--visible`, in `floating.css`) uses the **same shared `--base-tooltip-*` tokens and defaults as web-multiselect's option tooltip** (`--stv-tooltip-bg`/`-color`/`-padding`/`-border-radius`/`-font-size`/`-width`/`-min-width`/`-max-width`/`-shadow`/`-z-index`; width is `auto`/shrink-to-content by default, set `--stv-tooltip-width` for a fixed box), each with a hardcoded fallback so the tooltip stays legible even outside a `.stv__container`, so under one Keenmate theme both components render an identical tooltip. New public types `TooltipPlacement` / `TooltipDelay` / `TooltipParams`. Threaded through `<Tree>` + `update()`; dedicated demo `/examples/tooltips` (TT01–04: text / snippet / sizing / variable reference) plus `/examples/theme-comparison` TC01 (rich snippet tooltip beside the multiselect's option tooltips); guarded by `e2e/tooltip.spec.ts` + fixture `/test/tooltip`.
- **The dragged visual now dims every TRAVELING node — the whole multi-drag set AND every dragged subtree's descendants — in both recursive and flat rendering.** Previously only the grabbed node (the lead) got the `.stv__node-content--dragged` / `draggedNodeClass` look; the rest of a multi-selection stayed at full opacity, and — subtler — in **recursive** mode the flag was computed only for top-level nodes and forwarded to children, so dragging a *folder* dimmed its whole subtree (by inheritance) while dragging a *nested file* dimmed **nothing** (it inherited its parent's `false`). The controller now tracks the complete placement manifest (`controller.draggedPaths` — lead + members + descendants, minus leave-behind holes; reassigned wholesale so the read stays reactive) and **each `Node` derives its own `isDraggedNode` from it** (via `NodeConfig.draggedPaths`) rather than inheriting a top-level flag. Result: folder → whole subtree, nested file → just itself, identically across recursive/flat/virtual. `isDraggedNode` is no longer a `Node` prop. Same model in `@keenmate/web-treeview` (its flat renderer already tested per-node membership; `draggedPaths` on the snapshot is now the complete manifest). Guarded by `e2e/drag-drop.spec.ts` ("dragged visual covers a folder's whole subtree; a nested file dims alone" + "dims the WHOLE multi-drag set mid-drag").

### Removed
- **Dead native-DnD internals** left unused by the pointer rewrite (~430 LOC): the old touch document path (`_onTouch*`, document touch listeners, `updateDropTarget`/`clearDropTargetHighlight`/`findNodeFromElement`), the empty-tree / tree-zone / floating-zone native handlers, the per-node native drag handlers, and their `NodeCallbacks` fields. The public `touchStart`/`touchMove`/`touchEnd` proxy methods are removed (touch is handled by the unified pointer path). **Kept:** the public custom-renderer drag API — `startDrag` / `dragOver` / `drop` / `dropAt` / `cancelDrag` (+ `_onNodeDragStart` / `_onNodeDragEnd`) — which drives native DnD itself and is used by `/examples/custom-layout`, independent of the main component now being pointer-based.

### Fixed
- **Phantom indent on drag start.** The dragged source row (`.stv__node-content--dragged`) applied `transform: scale(0.95)` with the default center origin; because `.stv__node-content` is `flex: 1` (full-row width), the shrink pulled the icon+label inward by ~2.5%, reading as a sudden extra indent the moment you grabbed a node. Now anchored with `transform-origin: left center`, so the row still lifts/dims without shifting horizontally. (web-treeview already had this; stv now matches.)
- **`/examples/drag-drop` demos updated for the two-hook drag-guard model.** *Drag-Set Guard:* 🔒 locked files are now un-grabbable via `getIsDraggableCallback` (per-node), so they can never move — alone or in a selection — while `beforeDragStartCallback` keeps the jobs only it can do (prune a locked file **nested inside** a dragged folder, add companions, veto on "protected"). *Drag Between Trees:* files reject all drops (folders-only via a data `isFolder` flag); locked files can't be reordered. **Note:** `getIsDropAllowedCallback` runs once during `insertArray`, before a parent's `hasChildren` is set, so folder detection must key off `node.data` (an `isFolder` flag), not `node.hasChildren` — a subtle trap that also required flagging the generated folder rows in the demo's "Reset Target" action.

## [5.0.0-rc14] - 2026-08-14 [PUBLISHED]

### Added
- **`displayValueFallback?: string` (default `'[N/A]'`) — the text shown for a node with no resolvable display value is now configurable.** `getNodeDisplayValue` returns a fallback when neither `displayValueMember` nor `getDisplayValueCallback` yields a value (e.g. a dataless/synthetic node, or a tree that renders labels only via a `nodeTemplate` snippet); that fallback was a hardcoded `'[N/A]'` — also what surfaced in the touch-drag ghost. Now overridable per-tree (empty string to render nothing). Carried as a **reactive** `$state`-backed property on the `Ltree` (getter/setter, so a runtime change re-renders the fallback labels), threaded through `<Tree>`, a live `$effect`, and `update()`. NOTE: the resolution order is member → callback → fallback, so the fallback only applies when both are absent/unresolved. Demonstrated in `/examples/data` (a live fallback-text input beside a member-configured tree).
- **Blocked-action feedback for drag & drop — `onNodeDragDenied` / `onNodeDropDenied` events + a built-in held indicator (`shouldIndicateUndraggable`).** Trying to touch-drag a locked node used to do NOTHING — `_onTouchStart` saw `getIsDraggable === false` and returned silently, so the finger just felt broken. Now a deliberate long-press on a non-draggable node (a tap/scroll still cancels it via the existing move-threshold) plays a "can't move this" reaction: a 🚫 no-entry badge that **stays on the row for as long as the finger is held** (torn down on release) with a gently pulsing red tint, plus a distinct haptic double-buzz (`navigator.vibrate([30,25,30])` — a real drag start is a single buzz). Its target-side twin fires when a drop is **rejected because the target refuses it** (`isDropAllowed` false / `getIsDropAllowedCallback`), flashing the same 🚫 briefly on the refusing node (not fired when a `shouldEnableTreeDropZone` catches the forwarded drop instead). Two new fire-and-forget events carry the node's `NodeRef` for custom toasts/snackbars: **`onNodeDragDenied`** (source-side) and **`onNodeDropDenied`** (target-side); both fire regardless of the built-in visual. **`shouldIndicateUndraggable?: boolean` (default `true`)** toggles just the built-in haptic + icon. All threaded through `<Tree>` and `update()`; CSS hook `--stv-drag-denied-flash-bg` recolors the pulse. The drag-drop example trees gained `displayValueMember="name"` so the touch ghost shows a real label instead of the `[N/A]` fallback.
- **`touchDragDelay?: number` (default `300`) — the long-press hold before a touch-drag engages is now configurable.** Was a hardcoded `setTimeout(…, 300)` in the touch handler; exposed as a prop (threaded through `<Tree>`, a live `$effect` sync, and `update()`) so consumers can dial in a snappier (`150`) or more deliberate, iOS/Android-like (`500`) feel.
- **`cascadeSelectPolicy?: CascadeSelectPolicy` (default `'rolled-up'`) — a second, orthogonal checkbox knob controlling which paths the selection EMITS in cascade mode.** `checkboxMode` already controls the cascade BEHAVIOUR (does checking a branch fill its subtree); this new prop controls the projected OUTPUT — what `bind:selectedPaths` and `onSelectionChange` report — without changing what's checked on screen. Only applies when `checkboxMode === 'cascade'` (independent mode emits the raw checked set). Three policies: **`'rolled-up'`** (minimal cover — a fully-checked subtree collapses to its root, a partially-checked branch emits its individually-checked descendants), **`'leaves'`** (only the checked leaf nodes), **`'all'`** (every fully-checked node, branches + leaves). Internally the controller keeps the CANONICAL checked set (every fully-checked node) on `#selectedPaths` and derives an emitted projection `#emittedPaths` via a new pure `_projectSelection`; the bindable prop now exposes `controller.emittedPaths`, while `controller.selectedPaths` (getter) still returns the canonical set for internal/back-compat reads. A parent SET of the prop is treated as a projection and expanded back into the canonical checked state (cascade-down via `setSelectedPaths`), so binding round-trips are stable under every policy. Live policy or mode switches re-project the unchanged checked state. Threaded through `<Tree>` and `update()`; new exported `CascadeSelectPolicy` type. Ports the `cascade-select-policy` knob from `@keenmate/web-multiselect`. Guarded by `e2e/checkbox-policy.spec.ts` (all three projections, live policy switching, round-trip, unchecking) via the `/test/checkbox-policy` fixture; a live picker (both knobs on one tree) added to `/examples/interaction`.

### Changed
- **Default cascade emission is now `'rolled-up'`, not the full checked set.** Before this release, cascade-mode `selectedPaths` always exposed *every* fully-checked node (leaves + branches) — equivalent to the new `'all'` policy. It now defaults to `'rolled-up'`, so a consumer binding `selectedPaths` in cascade mode receives the minimal cover (subtree roots) instead of the flattened set. Pass `cascadeSelectPolicy="all"` to restore the previous output. (RC cycle — treated as implicitly breaking.)

### Fixed
- **Touch drag-and-drop was dead in touch environments (most visibly Chrome DevTools device emulation): the native `draggable` attribute swallowed the synthetic touch stream.** With touch emulation on, `touchstart` fired and the long-press engaged (ghost appeared), but the very first move delivered NO `touchmove`/`touchend` — Chrome tried to hand the gesture to its mouse-driven native HTML5 drag engine (there's no real mouse under emulation, so native DnD never started *and* the touch events were suppressed), freezing the drag mid-flight. Fixed in `Node.svelte`: on `touchstart` the node's `draggable` is set `false` **synchronously** (before the move that triggers the hijack) and restored on `touchend`/`touchcancel`, so the touch-drag handlers receive the full stream. Scoped to actual touch gestures — a mouse never fires `touchstart`, so mouse-drag on a touchscreen laptop is unaffected. (On real phones this collision can't occur; mobile browsers ignore `draggable` for touch input.)
- **Virtual scroll: the last rows were unreachable and near-bottom scrolling jittered/snapped back.** Virtual scroll assumes a UNIFORM row height and sizes its scroll spacer as `count × rowHeight`, but flat rows added a `margin-top: 2px` `flatGap` on every level-transition row (a first child sitting one level deeper than the previous row). That margin is invisible to `getBoundingClientRect()` — the height the row-measurement reads — so each gap row was really 2px taller than the spacer accounted for. Across a tree with many level transitions (e.g. a filtered list of parents each opening their children) the un-counted 2px margins accumulated into tens-to-hundreds of pixels, so the spacer under-estimated real content: the last rows fell past the scroll range (couldn't reach the bottom) and every scroll tick near the end fought the layout (the "jumping"). The variable `flatGap` margin is now forced OFF in the virtual-scroll branch (`Tree.svelte`), keeping rows truly uniform so the spacer is exact; the gap still applies in plain-flat and recursive modes, which aren't virtualized. NOTE: fixed-height virtualization still requires uniform row content — rows whose height varies (e.g. wrapping labels) remain a limitation; set `virtualRowHeight` or keep row content single-line. Guarded by `e2e/virtual-scroll-bottom.spec.ts`.

## [5.0.0-rc13] - 2026-07-10 [PUBLISHED]

Clipboard machinery overhaul: an immutable clipboard snapshot, a per-node paste transform that carries live node references (no display-name assumption), a copy-time clean hook, leaf-aware paste positioning, skip-aware (no silent all-or-nothing) pasting, and the `beforeCopy` / `beforeCut` / `beforePaste` interceptors brought to a consistent reference-passing shape. Plus a multi-drag focus-follow fix and demo parity (cross-tree clipboard, `Copy N` naming, `Delete` with a guard). Also a node-spacing pass — root nodes sit flush at the left edge, the chevron-to-label gap is tightened (~13px reclaimed per row), and leaf nodes drop their dot marker and align directly under their parent folder; all spacing stays CSS-variable driven and applies to both rendering modes.

### Changed
- **Root nodes sit flush against the left edge.** The per-node indent math changed from `level × indent` to `(level − 1) × indent` (matching `@keenmate/web-treeview`), so a top-level node no longer carries a full indent of `margin-left` — invisible at the default indent, but a conspicuous left gap at large indents (obvious once the indent is dialed up). In recursive mode level-1 nodes get `margin-left: 0` and every deeper node adds one indent, which compounds through `.stv__children`; flat mode multiplies `(level − 1) × indent` explicitly (clamped at 0). No public API change — purely the offset formula in `Node.svelte`.
- **Tighter default spacing between the toggle and the label (~13px reclaimed per row).** The toggle slot no longer hardcodes `2.0rem` beside a `1.6rem` glyph — `--stv-toggle-icon-width` now derives from `--stv-toggle-icon-size + 0.1rem`, so the column tracks the chevron and resizes with it. `--stv-toggle-icon-margin-right` (`0.8rem → 0.25rem`) and the horizontal half of `--stv-node-content-padding` (`0.8rem → 0.4rem`) close the rest of the gap, while the hover/selection highlight keeps a little breathing room around the label. All three remain overridable on `.stv__container`.
- **Leaf nodes render no toggle marker but keep the twistie gutter, so they align with their expandable siblings.** The `--leaf` dot is disabled (both the `.stv__toggle-icon--leaf::before` mask and its entry in the shared toggle boilerplate are commented out). The empty leaf slot keeps the SAME width as an expandable node's twistie column (`--stv-toggle-icon-width`), reserving the chevron gutter on every row — a file lines up with the folders next to it. (An earlier rc13 build narrowed the leaf slot by one indent level to push a file under its *parent's* content, but with mixed folder/file siblings that left same-level rows at two different x-positions — an expandable folder sat one indent right of its leaf sibling. Reverted to sibling-alignment.)
- **Paste data-flow rebuilt around an immutable clipboard + a per-node transform.** The module-level clipboard is now immutable to consumers: `pasteNodes` deep-copies the entries into a per-paste working copy, so the persistent snapshot (a copy can be pasted repeatedly) is never mutated — eliminating the foot-gun where `beforePasteCallback` rewriting `entry.data` for "Copy N" naming persisted onto the clipboard and needed a strip-`" Copy N"` regex to avoid compounding into `Copy 1 Copy 1`. Per-node derivation (fresh ids/values/names, and skipping) moves to a new **`nodeInputTransformationCallback(data, ctx) => T | null`** — return `null` to skip a node (skipping a root skips its subtree). Its context passes **live node references** so the consumer decides what "collision" means by reading any field off the destination's sibling nodes, with **no `displayValueMember` requirement**. The old per-call `transformData(data, index, op)` arg is replaced by the `(data, ctx)` shape (still accepted as an optional `pasteNodes` override; otherwise the `<Tree>` prop is used). `PasteResult` gains `skipped`. New exported `uniqueName(base, taken, suffix?)` helper.
- **One unified, symmetric context vocabulary across the clipboard callback family.** The copy and paste transforms previously took two divergent, internally-asymmetric context types (`CopyNodeTransformContext` = `{ operation, isRoot, sourcePath }`; `PasteNodeTransformContext` = `{ operation, isRoot, index, sourcePath, sourceNode, targetParent, siblings }` — one had `sourceNode`, the other didn't; one had `targetParent` but no `sourceParent`; field names for the same concept differed between hooks). Both now share **one** exported type, **`NodeTransformContext<T>`** = `{ operation, phase: 'output'|'input', isRoot, index, position: 'child'|'before'|'after'|null, source: { path, node, parent, siblings }, target: { path, node, parent, siblings } | null }`. The two transforms are operation-neutral, keyed on DIRECTION — `phase: 'output'` (egress, a node leaving the source) vs `phase: 'input'` (ingress, a duplicate landing). `source` and `target` are **fully symmetric** — the same field means the same thing on each side (`node` = the node in question: the node leaving on `source`, the node you aimed at on `target`; `parent` = its parent; `siblings` = its neighbours), so a naming/id derivation reads identically whether you clean data on egress or on ingress. `target` and `position` are `null` during the output phase (the one genuinely-forced asymmetry — no destination exists yet); `position` mirrors `DropPosition` and says how the roots land relative to `target.node`. `source.*` are live when reachable (same-tree) and `null`/`[]` cross-tree or after a cut removed the source. Collision naming is position-aware — the roots' landing neighbours are `target.node`'s children on a `'child'` paste, else `target.siblings` (all live + batch-aware): `const landing = ctx.position === 'child' && ctx.target?.node ? Object.values(ctx.target.node.children) : (ctx.target?.siblings ?? [])`. The copy transform now also carries the real per-node `source` (was root-path-only). Exported context types are now `NodeTransformContext<T>`, `BeforeCopyContext<T>`, `BeforePasteContext<T>`, and the new `BeforeDeleteContext<T>` (`CopyNodeTransformContext` / `PasteNodeTransformContext` are removed).
- **`beforePasteCallback` context regrouped under `target`.** `(ctx: BeforePasteContext<T>)` with `ctx = { targetPath, targetNode, operation, entries }` → `{ operation, target: { path, node }, entries }`, resolving the old `targetNode`-vs-`targetParent` two-names-one-area confusion (`beforePaste`'s `target.node` is the paste anchor — the same node the per-node transform now exposes as its own `target.node`, with `ctx.position` saying how roots land relative to it). A redirect reads `ctx.target.node?.parentPath`. `entries` stays `readonly` immutable snapshots; the return directive stays `{ targetPath?, position? }`.
- **`beforeCopyCallback` / `beforeCutCallback` take a context object** — `(ctx: BeforeCopyContext<T>)` with `ctx = { operation, paths, nodes }` (resolved live `nodes` alongside the paths). **`beforeDeleteCallback`** gets a matching, now-**exported** `BeforeDeleteContext<T>` = `{ paths, nodes }` (was an inline anonymous type). (`beforeDropCallback` already passed node references and is unchanged.)
- **`onTreeKeydown` normalized to a context object** — `(event, controller)` → `(ctx: { event, focusedNode, highlightedNodes, controller })`, matching the rest of the callback surface. A keydown is a tree-level event with no single anchor node, so it carries **both** the resolved `focusedNode` (single) and `highlightedNodes` (multi) — no more reaching through `controller.focusedNode` / mapping `highlightedPaths` by hand; `controller` stays in the bag for imperative actions (`addNode`, `copyNodes`, …). Return `true` to suppress default + built-in handling.
- **Every `on*` event now takes ONE context object carrying the same relational node context as the clipboard callbacks — no more re-resolving a parent by hand.** The events were the last positional holdouts: `onNodeClick(node)`, `onNodeDrop(dropNode, draggedNode, position, event, operation)`, `onCopy(paths)`, `onHighlightChange(paths, nodes)`, etc. A handler that wanted the clicked node's parent or siblings had to call `controller.getNodeByPath(node.parentPath)` — even though the tree had just resolved exactly that internally. Each event now receives a single ctx object built around the exported **`NodeRef<T>` = `{ path, node, parent, siblings }`** (the node in question plus its live parent node and siblings = children of that parent; `null`/`[]` when unreachable). Single-node events (`onNodeClick` / `onNodeDoubleClick`, and `onNodeDragStart` / `onNodeDragOver` with an added `event`) receive the `NodeRef` directly (`ctx.node`, `ctx.parent`, `ctx.siblings`). **`onNodeDrop`** gets a `NodeDropContext<T>` = `{ source, target, dragged, dropped, position, operation, event }` — `source`/`target` are `NodeRef`s symmetric with `NodeTransformContext` (`source.node` = the lead dragged node, `target` = the drop node's ref or `null` on an empty-tree/root drop), so the 5-arg positional signature and its unmemorable argument order are gone. Because a drag is single-origin at the DOM level, `onNodeDragStart` / `onNodeDragOver` / `onNodeDrop` each fire **once** even for a multi-selection; the new **`dragged: NodeRef<T>[]`** on all three carries the FULL top-level dragged set (multi-selection, else a single-item array) so a handler no longer has to reach into `controller.highlightedPaths` to learn what's in flight (`source` is just its lead node). This holds **cross-tree** too: the target controller can't see the source's highlight set, so the source now publishes its top-level paths on drag start (module-level `setDragSet`/`getDragSet` in `clipboard.ts`) and a cross-tree drop reads them back into `ctx.dragged` as path-only refs — closing the previous gap where a cross-tree drop only saw the lead node. (`_draggedRefs` on the controller is the single builder for all six fire-sites.) `onNodeDrop` also gains **`dropped: NodeRef<T>[] | null`** — the nodes the library actually placed (move: the moved nodes; copy: the fresh copies), or `null` when it didn't place them (cross-tree drop, or `shouldAutoHandleMove`/`Copy=false`) and the consumer owns insertion. The drag events now carry a dedicated **`NodeDragContext<T>`** (`NodeRef` + `event` + `dragged`). The set-oriented events mirror their `before*` twins: **`onCopy` / `onCut` / `onDelete`** get `{ operation?, paths, nodes }` (resolved live nodes alongside the paths — `onDelete`'s `nodes` are pre-removal snapshots captured before the removal), and **`onHighlightChange` / `onSelectionChange`** get `{ paths, nodes }`. `onPaste` (already a rich `PasteResult`) and `onTreeKeydown` (already a ctx) are unchanged. New exported context types: `NodeRef`, `NodeEventContext`, `NodeDragContext`, `NodeDropContext`, `ClipboardEventContext`, `SelectionChangeContext`. `onNodeDrop`'s interceptor twin **`beforeDropCallback` is deliberately left on its 5-arg positional signature** — the drop pair is intentionally asymmetric for now to keep the diff bounded.
- **Leaf-aware paste position.** `pasteNodes` honors `getNodeAllowedDropPositions`: a `'child'` paste onto a node that disallows `'child'` (e.g. a file/leaf) is redirected to paste beside it, in its parent — so one allowed-positions config (member or callback) governs both drag-drop and clipboard paste. No restriction (the default) still nests as a child.
- **`/` landing-page version badge reads from the generated `VERSION` constant** instead of a hardcoded literal that had gone stale at `v5.0.0-rc06`.

### Added
- **`beforeDropCallback` migrated to a context object + gained content-addressed routing (`DropGroup[]`), and a whole-tree drop zone (`shouldEnableTreeDropZone`).** Two paired additions for "drop a basket, auto-sort into category nodes" flows. (1) `beforeDropCallback` — the last positional holdout — moves from `(dropNode, draggedNode, position, event, operation)` to a single **`BeforeDropContext<T>`** = `{ target, dragged, position, operation, event }` (symmetric with `NodeDropContext`; `dragged` is the FULL top-level set, not just the lead). Its return widens: alongside `false` (block) and `{ position?, operation? }` (redirect), it now accepts a **`DropGroup[]`** (`{ targetPath, position?, paths }[]`) that fans a single drop out to several destinations — the library auto-executes groups for same-tree nodes (first path lands at `targetPath`/`position`, the rest chain `'after'`; all target+source nodes are resolved to live refs up front so per-move path reassignment can't stale them), while cross-tree nodes are left for the consumer's `onNodeDrop`; a path in no group isn't placed (per-item reject). (2) **`shouldEnableTreeDropZone?: boolean`** (default `false`) makes the whole populated tree ONE drop target: a drop anywhere lands with `target = null` **regardless of per-node `getIsDropAllowedCallback`**, so you route each item from `beforeDropCallback` instead of by where it physically landed. This closes a real gap — previously the only container-level acceptor was the empty-tree placeholder, and a node with `isDropAllowed = false` returns from `dragover` before `preventDefault`, so with all nodes rejecting, nothing accepted the drop and `onNodeDrop` never fired. Now the `.stv__container` carries fallback `ondragover`/`ondrop` (only when the flag is on); a drop that lands on a node is `stopPropagation()`'d by `Node.svelte`, so the node's reject path forwards straight to the zone handler, and drops on empty container area hit it directly. New exported types `BeforeDropContext<T>`, `DropGroup`. Threaded through `<Tree>` and `update()`. Guarded by `e2e/drag-drop.spec.ts` ("tree drop zone + DropGroup routing" — mixed basket sorts into category nodes, single item routes by data) via the `/test/drag-drop` `section-tree-zone` fixture; the `/examples/tree-editor` `beforeDrop` consumer migrated to the new context shape.
- **`beforeDragStartCallback(ctx) => string[] | false | void` — a set-level pre-drag interceptor that can prune, augment, or veto the dragged set.** The drag events already exposed `ctx.dragged` (the full top-level set, since an HTML5 drag is single-origin at the DOM level and fires once), but that is read-only — there was no hook to *change* what's carried. `getIsDraggableCallback` is per-node only: it can't reason about the *combination* being dragged, and it can't protect a locked descendant riding inside a dragged parent. The new callback fires **once** at drag start (before `onNodeDragStart` and before the cross-tree publish) with `ctx = { lead: NodeRef, dragged: NodeRef[], event }` and returns: a **`string[]`** = an authoritative replacement list of top-level paths in landing order — it may drop members of `dragged` **and** force-add paths that weren't selected (even ones `getIsDraggableCallback` would reject; forcing them in is the point, e.g. a file that must always move with its companion); **`false`** = cancel the drag entirely (mouse: `event.preventDefault()` + state unwind; touch: aborts the long-press; `onNodeDragStart` does not fire); **`void`** = keep the default. The returned set is normalized (dedupe + drop any path that descends from another in the set + keep the lead) so an injected parent+child can't move the same node twice. Honored uniformly by `ctx.dragged`, the cross-tree publish, and the multi-drag move loop (so a single-highlight grab can become a multi-move when the callback force-adds companions). Sync only — it runs inside the native `dragstart`, where a Promise can't `preventDefault`. Fires on both mouse and touch drag. Threaded through `<Tree>` and `update()`; new exported `DragStartContext<T>` type. Guarded by `e2e/drag-drop.spec.ts` ("beforeDragStartCallback": prune / augment / veto) via the `/test/drag-drop` `section-before-drag` fixture.
- **`moveNodes` / `duplicateNodes` — symmetric batch move/copy primitives with a manifest-hole model, plus library-placed cross-tree copy.** Two twin batch methods take a **complete manifest** (every descendant of every root present by default) and treat any real descendant ABSENT from it as a **hole**, so a consumer expresses "move/copy this folder but leave one child" by omitting that child rather than passing a flag. `moveNodes(paths, targetPath, position) => { success, movedNodes, leftBehind }` relocates the roots (manifest entries whose parent isn't in the manifest) chained in landing order and re-homes each hole to its moved root's OLD parent (option ii — the omitted node physically stays put). `duplicateNodes(paths, targetPath, position, transform?, sourceTree?) => { success, copiedNodes, skipped }` is the copy-side twin (named `duplicateNodes`, **not** `copyNodes` — that's the clipboard "copy to clipboard" op): same manifest model, but a hole is simply **not copied** (a copy has nothing to re-home). `transform` is the INPUT transform `(data, ctx) => T | null`; `sourceTree` defaults to this tree, or pass another tree's `Ltree` to copy its live nodes in (cross-tree). Both replace the old hand-rolled multi-move loop (all nodes resolved to live refs up front, so per-move path reassignment can't stale them) — the multi-drag move, the drag-copy branches, and `beforeDropCallback`'s `DropGroup[]` routing all delegate to them. **Cross-tree AUTO-copy:** a cross-tree copy-drop (Ctrl+drag, or forced via `beforeDropCallback` returning `{ operation: 'copy' }`) with `shouldAutoHandleCopy` (default `true`) is now placed **by the library** — it reaches the source tree through the clipboard registry and runs `duplicateNodes(sourceTree)`, honouring any `beforeDragStartCallback` holes via a placement manifest published on both the module-level drag set and the drop `dataTransfer`. No consumer placement loop; `onNodeDrop.dropped` reports what the library placed. Guarded by `e2e/drag-drop.spec.ts` ("moveNodes", "duplicateNodes", "copyNodeWithDescendants null-skip", "cross-tree AUTO-copy") via the `/test/drag-drop` `section-move-nodes` / `section-duplicate-nodes` / `section-copy-skip` / `section-xtree-copy` fixtures.
- **Built-in opt-in keyboard shortcuts (`shouldHandleKeyboardShortcuts?: boolean`, default `false`) — stop hand-rolling the clipboard keymap.** Every consumer that wanted Explorer-style keys previously wrote the same ~60-line `onTreeKeydown` (copy/cut/paste/delete, selection resolution, cross-tree cut bookkeeping). The library now offers it built in: with the flag on, `Ctrl/Cmd+C/X/V` (copy/cut/paste), `Delete` (remove selection), and `Escape` (cancel a pending cut) are handled internally — plus the classic CUA aliases `Ctrl+Insert` (copy) / `Shift+Insert` (paste) / `Shift+Delete` (cut), with Shift+Delete taking precedence over plain Delete. The logic lives on the **controller** (`handleShortcutKeydown(event)`, `deleteNodes(paths?)`) — not in `Tree.svelte` markup — so `@keenmate/svelte-treeview-canvas` and any other renderer can reuse it. Paste targets the focused node (root when none) and uses `nodeInputTransformationCallback` for id/name derivation. Fully configurable: default off (never hijacks keys), and a consumer `onTreeKeydown` still runs **before** the built-in handler in `Tree.svelte`, so any app can override or suppress individual keys and keep doing something entirely different. New companion hooks: **`beforeDeleteCallback(ctx)`** (narrow the delete set or return `false` to block) and the **`onDelete(paths)`** event. All threaded through `<Tree>` and `update()`.
- **Cross-tree cut now removes the originals automatically.** Previously a cut-and-paste across two trees only removed the source nodes if the *consumer* tracked and deleted them (the library only auto-removed a same-tree cut). A small module-level controller registry (keyed by `treeId`, populated in the constructor / cleared in `destroy()`) lets `pasteNodes` reach back to the source tree named by `clipboard.sourceTreeId` and remove the pasted roots there — so a cross-tree move is now complete with no consumer bookkeeping. Same-tree behavior is byte-for-byte unchanged.
- **`nodeOutputTransformationCallback(data, ctx) => T`** — per-node clean/redact at snapshot time, so transient/sensitive fields never travel on the shared (cross-tree) clipboard. Demonstrated live in `/examples/tree-editor` (a `secret` token rendered as a badge, redacted on copy).
- **Per-entry skip on paste — no silent all-or-nothing.** The self-paste guard (paste into self/descendant) and a `null` from the transform now skip just that entry and paste the rest, so selecting a folder + its own child no longer drops the whole batch silently. `PasteResult.skipped` reports how many were skipped, and a blocked/empty paste still fires `onPaste`.
- **`/examples/tree-editor`**: `Delete` key removes the selection with a "node has subnodes" guard + a warning banner; a **Clipboard API** reference table (methods + the transform/policy props + `uniqueName`); cross-folder duplicate-in-place that fans out so each node is duplicated in its own parent.
- **`shouldShowDropPlaceholderWhenEmpty?: boolean` (default `false`) — keep the empty-tree drop zone visible and paste-ready.** Previously the `dropPlaceholder` (or default "Drop here to add") only appeared mid-drag; an empty tree showed `noDataFound` and, having no node to click, could never take keyboard focus — so you couldn't `Ctrl/Cmd+V` into it. With this flag on, the placeholder stays rendered whenever the tree is empty, and the empty drop zone grabs keyboard focus on hover **and on pointer-down** (`onmouseenter` / `onpointerdown` focus the tabbable `.stv__container`), so a copy in one tree + hover-or-click + `Ctrl/Cmd+V` fills the empty tree — whether the user hovers first or clicks the zone first, the container is focused before the paste. The paste itself still routes through the consumer's `onTreeKeydown` (which fires before the empty-tree early-return), consistent with how the rest of the clipboard surface leaves key *bindings* to the app. The four empty-state render sites (virtual / flat / recursive / no-container) were consolidated into one `emptyDropState` snippet. Prop threaded through `<Tree>` and `update()`.
- **Empty-tree snippet renamed `noDataFound` → `noData`, plus a default text + `noDataText?: string` prop (default `"No data"`).** The snippet is renamed for a consistent `noData` (snippet) / `noDataText` (string) pair — `noDataFound`/`noDataText` mixed tenses. An empty tree with no `noData` snippet previously rendered a blank div; it now shows a default `.stv__empty-state-content` line, customizable via `noDataText` without writing a snippet (parallel to the `dropPlaceholder`'s hardcoded default). Both threaded through `<Tree>` and `update()`. The placeholder branch still takes precedence when `shouldShowDropPlaceholderWhenEmpty` is on or a drag is in progress. Callers using `{#snippet noDataFound()}` must rename to `{#snippet noData()}`.
- **Drop-zone engaged feedback (mouse hover AND drag-over).** `.stv__drop-placeholder` now shows a `cursor: pointer` and a clearly-visible engaged state that signals the zone is interactive — it applies to both the mid-drag placeholder and the permanent empty one (`shouldShowDropPlaceholderWhenEmpty`). Two triggers, one look: `:hover` handles plain mouse-over, and a new `.stv__drop-placeholder--active` modifier (toggled by the controller's `isDropPlaceholderActive` via the empty-tree drag handlers) handles a DRAG hovering the zone — necessary because an in-flight HTML5 drag suppresses `:hover`, so a node dragged over a permanently-shown empty zone previously produced zero visual change. In both cases the dashed border goes solid and accent-colored, the fill deepens, a focus-ring-style `box-shadow` appears, and the zone lifts with a small `transform: scale` (animated by the existing `transition`). Themeable via `--stv-drop-placeholder-hover-bg`, `--stv-drop-placeholder-hover-border-color`, `--stv-drop-placeholder-hover-shadow`, and `--stv-drop-placeholder-hover-scale`.
- **`/examples/drag-drop`**: cross-tree clipboard (`Ctrl/Cmd + C / X / V` between the two trees — copy duplicates, cut moves and removes the source) and collision-aware `Copy N` naming on paste. A **"Show drop zone when target empty"** checkbox (persisted to `localStorage` with the other drop-zone settings) toggles `shouldShowDropPlaceholderWhenEmpty` on the target tree — with it on, while empty the drop zone stays visible and you can copy in the left tree, hover the drop zone (it lights up on hover), and `Ctrl/Cmd+V` to fill it without clicking first. Both trees now use the library's **built-in keyboard handling** (`shouldHandleKeyboardShortcuts`) instead of a hand-rolled `onTreeKeydown` — copy/cut/paste/`Delete`/`Esc` come from the library, cross-tree cut auto-removes the source, and the demo keeps only the two policy hooks (`nodeInputTransformationCallback` for fresh ids/`Copy N` names, `beforePasteCallback` for self-paste redirect) plus the `onCopy`/`onCut`/`onPaste`/`onDelete` events for its activity log. The old ~70-line clipboard keymap is gone. The cross-tree *drag* handler was likewise simplified: it now fans the multi-drag out over `ctx.dragged` (the full top-level set, already draggable-filtered) instead of reconstructing it from `highlightedPaths` + a local top-level/`isDraggable` filter — that hand-rolled helper is deleted.
- **E2E**: new `/test/clipboard-transform` fixture + `e2e/clipboard-transform.spec.ts` (copy redaction, transform-`null` skip + `skipped` count, parent+child partial paste, leaf-aware paste, `Delete` guard); plus a multi-drag focus-follow regression in `e2e/drag-drop.spec.ts`. Two field-level context-contract fixtures assert exactly what each hook receives: `/test/clipboard-context` + `e2e/clipboard-context.spec.ts` (the clipboard callbacks — symmetric source/target, position-aware landing, cross-tree null refs), and `/test/event-context` + `e2e/event-context.spec.ts` (the on* events — `NodeRef` parent/siblings resolution, `NodeDropContext` source/target/dragged/dropped, single-origin multi-drag, cross-tree `dropped: null`).
- **`/examples/basic` indentation demo.** Condensed / Compact / Generous buttons that set `--stv-node-indent-per-level` on `.stv__container` (with a note explaining why the variable must target the tree root — it's declared there, so an ancestor wrapper is shadowed), a live px readout of the spacing variables measured off the rendered nodes, and two intentionally icon-less nodes to show label alignment for nodes without an icon.

### Fixed
- **Switching `checkboxMode` from `cascade` to `independent` left partially-selected parents stuck at the indeterminate dash `[-]`.** A parent showing `[-]` in cascade kept that state after the switch — clicking it toggled `selectedPaths`/`isSelected` (visible in the bindings) but the box stayed `[-]`, because the checkbox's `indeterminate` is a DOM property set imperatively and the mode change triggered no re-render to rewrite it (and the stale `visualState` was never reconciled). `checkboxMode` is now a getter/setter that, on any change, re-derives every node's `visualState` for the new mode and bumps `_rev` on the ones that changed (forcing the row — and thus the checkbox — to re-render). Per the agreed rule, switching to `independent` **promotes** an indeterminate node to fully **checked** (`isSelected = true`, added to `selectedPaths`) rather than dropping it to unchecked; switching to `cascade` recomputes parent dashes from descendants and syncs `isSelected` for the definitive states. A genuine selection change fires `onSelectionChange`. Guarded by `e2e/checkbox-mode.spec.ts` (new `/test/checkbox-mode` fixture).
- **Multi-drag stranded the focused node.** After moving a multi-selection the highlight set followed (it is remapped by path) but the focused node's styling / bound `focusedNode` did not — `moveNode` assumed the held `LTreeNode` reference would "auto-recover" via in-place `.path` mutation, which breaks when a tree rebuild orphans the reference. `moveNode` now remaps focus by path and re-points it at the live node (also restoring `$state.raw` reactivity). Guarded by `e2e/drag-drop.spec.ts` ("the focused node follows a multi-drag").
- **Cross-tree clipboard self-paste in `/examples/drag-drop`** pasted nothing ("All nodes skipped") when copying a node and pasting onto itself in the same tree — the per-entry self-paste guard correctly skipped it, but the demo's clipboard wiring lacked the parent-redirect; added a `beforePasteCallback` that redirects a paste onto a copied node into its parent.
- **The shipped `ai/*.txt` reference docs were rewritten to the current API.** These LLM-oriented docs (bundled in the package via the `files` allow-list) had drifted to the pre-rc11 surface and would mislead any assistant reading them: positional event signatures (`onNodeDrop(dropNode, draggedNode, position, event, operation)`, `onNodeDragStart(node, event)`), renamed events (`onNodeClicked`, `onSelectionChanged`), removed props (`multiSelect`, `deselectAll`), the wrong context-menu prop name (`contextMenuCallback`, which never existed — it is `getContextMenuItemsCallback`), the old `noDataFound` snippet, ~120 stale `ltree-*` CSS classes, and SCSS instructions for what is now pure CSS. All 13 files (INDEX + 12 topic docs) were corrected against the live source: every `on*` event now shows the single-`ctx` object form with `NodeRef` / `NodeDropContext` / `NodeDragContext` / `SelectionChangeContext` / `ClipboardEventContext` shapes, classes are `stv__` BEM, the styles import is `@keenmate/svelte-treeview/styles.css`, and the clipboard transform/interceptor callbacks are documented. `beforeDropCallback` is left on its intentional 5-arg positional signature. The same drift was corrected in the repo reference docs (`CLAUDE.md`, `docs/usage.md`): the fictitious `contextMenuCallback` prop → real `getContextMenuItemsCallback`, the stale `selectedNode` / `selectedNodeClass` prop rows → `focusedNode` / `focusedNodeClass`, and the leftover `ltree-*` class list in the styling section → `stv__` BEM.

## [5.0.0-rc12] - 2026-06-28 [PUBLISHED]

Showcase / docs polish (a context-menu doc note and a theming-playground CSS fix surfaced by manual review of `/examples/theming` and `/examples/tree-editor`), plus one library correctness fix: keyboard copy/cut/paste threw on default `$state` data.

### Fixed
- **Context menu: three fixes surfaced by driving the library menu from the Windows Explorer demo's right pane**. (1) **Re-opening on a different node no longer leaves the menu stuck** — the Floating-UI positioning `$effect` in `Tree.svelte` only depended on `contextMenuVisible`, so a second right-click on another node (visible stays `true`) didn't re-run it; `autoUpdate` stayed anchored to the first node's coordinates and only recomputes on scroll/resize, so the menu sat at the old spot until you left-clicked to close it (`visible → false`) and right-clicked again. The effect now also tracks `contextMenuX` / `contextMenuY` / `contextMenuNode`, so it tears down and re-anchors when the menu jumps nodes. (2) **Clicking a menu item now auto-closes the menu** — `ContextMenuLevel` (the `getContextMenuItemsCallback` render path) ran the item's `onclick` but never dismissed the menu, relying on each consumer to call the provided `close()` in every handler (the test/demo callbacks did so 15×). Leaf-item activation (click + Enter/Space) now closes the menu in a `finally`, so `close()` is optional — calling it anyway is harmless. Items that act incrementally (a toggle, a multi-step action) can opt out with the new `shouldCloseOnClick: false` and keep the menu open, dismissing it themselves via the captured `close` when finished (see Added). The snippet-based `ContextMenuItem` path is unchanged (its contract still hands `close` to the consumer). (3) **Dropped a `binding_property_non_reactive` warning** — `ContextMenuLevel` held item element refs in a plain array while `bind:this={itemEls[i]}` wrote into it; it's now `$state`, which also lets the submenu-positioning effect re-run once the parent item attaches. Regression coverage: `e2e/context-menu.spec.ts` gains a reposition-on-second-right-click case; `e2e/windows-explorer.spec.ts` asserts a menu item with no manual `close()` still dismisses the menu.
- **A copied node now stays on the clipboard across multiple pastes — `pasteNodes` only clears the clipboard on cut**: `pasteNodes` called `clearClipboard()` unconditionally after every paste, so a `copy` was single-use — paste once and the clipboard was empty, contradicting every file manager / IDE (Finder, Explorer, VS Code) where a copy can be pasted repeatedly. Now the clipboard is cleared only when `clip.operation === 'cut'` (a move is one-shot — its source nodes were just removed); a `copy` persists so it can be pasted again (each paste re-runs `beforePasteCallback`, so successive pastes into the same parent get `Copy 1`, `Copy 2`, … via the demo's collision-naming, which strips any prior ` Copy N` first so repeats don't compound into `Copy 1 Copy 1`). Applied to both the auto-handled path and the `shouldAutoHandlePaste=false` forwarding path; cut-dimming (`cutPaths`) is still cleared on every paste. This brings svelte-treeview into parity with `@keenmate/web-treeview`, whose `pasteNodes` already clears the clipboard only inside its `if (operation === 'cut')` block — svelte-treeview was the diverging side. Regression coverage in `e2e/clipboard.spec.ts`: a copy pasted twice adds two nodes, and a cut's second paste is a no-op (clipboard emptied by the move).
- **Keyboard copy/cut/paste (`copyNodes` / `cutNodes`) no longer throw on `$state` data — `structuredClone` can't clone a Svelte reactive proxy**: `TreeController._collectClipboardEntry` snapshotted each node's data with `structuredClone(node.data)`. For any consumer passing the default deeply-reactive `$state` array (the common case), `node.data` is a `Proxy`, and `structuredClone` throws `DataCloneError: ... could not be cloned` — so the copy silently failed and a subsequent paste found an empty clipboard. Swapped both clone sites (the root entry and the recursive descendant walk) to `$state.snapshot(...)`, which deproxies reactive state into a plain deep clone and is a no-op-style passthrough for already-plain data, so it's correct whether the consumer uses `$state`, `$state.raw`, or unproxied arrays. Surfaced while wiring Ctrl/Cmd+C/X/V into `/examples/tree-editor` (which uses plain `$state`). Regression coverage: new `e2e/clipboard.spec.ts` against a new `/test/clipboard` fixture that deliberately uses plain `$state` data — copy→paste duplicates a node, cut→paste moves it (count unchanged), cut dims + Escape un-dims, and Ctrl+click multi-select copies several nodes at once.
- **Brand themes in the `/examples/theming` "Dark Mode Playground" no longer lose their surface in per-instance light mode — Glass in particular stopped rendering white-on-white**: the demo's generic per-instance surface rules (`:global(.playground-wrapper:has(.stv__container[data-theme='light'])) { background: #f9fafb }` and the matching dark variant) carried specificity `(0,3,0)`, which outranks every brand theme's *base* rule `:global(.playground-wrapper.brand-X)` at `(0,2,0)`. In **inherit** and **dark** modes nothing collided — there's no light `:has()` match, and each brand owns a higher-specificity `.brand-X:has(...dark)` rule that wins — but in **light** mode the brand themes have no light-variant rule, so the generic gray override won and reverted the wrapper to plain `#f9fafb`. Most brand themes degraded quietly (their `--base-*` tokens still themed the tree, dark text stayed readable), but **Glass** forces `--base-text-color-1: #ffffff`, so picking `theme="light"` left white labels on a now-white surface — the node text vanished, only the emoji icons showed. Fix scopes the four generic `:has()` surface-flip rules (two wrapper, two tree) to `.brand-default` only: the unstyled default theme is the sole case that needs the generic flip, and every real brand theme already covers all three modes via its base rule (light) and `.brand-X:has(...dark)` variant (dark). Regression coverage: new `e2e/theming-brand.spec.ts` (6 cases) asserts each gradient brand (material / neon / soft / glass / forest) keeps a `linear-gradient` wrapper surface across inherit / dark / light, with a dedicated check that Glass light mode renders its `rgb(102, 126, 234)` purple — the existing `e2e/theming.spec.ts` only exercised dark-mode *signal precedence* via a synthetic Debug theme and never touched the real brand themes, which is why this slipped through.

### Added
- **`ContextMenuItem.shouldCloseOnClick?: boolean` (default `true`) — per-item opt-out of the new auto-close**: the callback menu now auto-closes after a leaf item is activated (see Fixed), which is the right default for one-shot commands (Open, Delete, Copy path). But some items act *incrementally* — a toggle, a counter, a multi-step action — and want the menu to stay open so the user can click again or read updated state. Setting `shouldCloseOnClick: false` on a `ContextMenuItem` suppresses the auto-close for that entry only; the handler then owns dismissal and calls the `close` callback it captured from `getContextMenuItemsCallback(node, close, …)` (or the snippet's `close` prop) when it's done. Named per the codebase's `should*` boolean-prop convention (sibling fields `isDisabled` / `isVisible`). Implemented in `ContextMenuLevel.svelte` by gating both the click and Enter/Space `finally` close on `item.shouldCloseOnClick !== false`. The `/test/context-menu` fixture gains a "Bump (stays open)" item that increments a counter without closing; `e2e/context-menu.spec.ts` asserts the menu survives repeated clicks of it and that a normal item still dismisses afterward.
- **Data-driven per-node class hooks `nodeClass?: (node) => string` and `nodeContentClass?: (node) => string`**: previously the only per-row class hooks were *state* classes (`highlightedNodeClass` / `focusedNodeClass` / `dragOverNodeClass`) — there was no way to tag a row from its own data (e.g. `is-folder` / `is-file`, a status colour, a grid-participation class) without reaching into `[data-tree-path="…"]` selectors. These two callbacks run per node and return class(es) applied to `.stv__node` (`nodeClass`) and `.stv__node-content` (`nodeContentClass`); they recompute on the node's `_rev` bump like the rest of the render. Plumbed through `NodeConfig` (stable context reference, no prop-drilling) so they don't defeat flat-mode diffing. Wired end-to-end on `<Tree>` (prop → `$effect` sync → `update()` passthrough) and on the `createTreeController` props. New `/test/node-class` fixture + `e2e/node-class.spec.ts` (3 cases) assert the classes land on the right elements and are stylable from app CSS. Motivated by the Explorer demo's right pane needing folder/file row styling.
- **Public `onNodeDoubleClick?: (node) => void` `<Tree>` event — a real double-click notification, reliable in flat rendering where the native `dblclick` is not**: there was previously no way for a consumer to react to a node double-click. The controller already did manual double-click *detection* (tracking last path + timestamp on the controller, 400ms window) but only internally and only for `clickBehavior="select"`, where a double toggles expand/collapse — and it deliberately avoids the browser's native `dblclick` because the first click bumps `node._rev`, the flat-mode `{#each}` destroys and recreates the row, and the second click lands on a fresh element so the browser refuses to synthesize a `dblclick`. That detection is now generalized to **every** `clickBehavior` and fires the new `onNodeDoubleClick` event; `select` mode additionally keeps its built-in expand/collapse-on-double. On a detected double the second click is consumed (early return) so the gesture reads as a single open rather than a re-toggle — a double therefore fires `onNodeClick` once (the first click) plus `onNodeDoubleClick` once. Detection is gated to genuine UI clicks (a new internal `uiClick` flag on the click path), so programmatic `highlightNode` / `selectNode` calls can never be mistaken for a double-click. Wired end-to-end through `<Tree>` (prop → `$effect` sync → `update()` passthrough) and dogfooded in the Windows Explorer demo's nav tree (double-click a folder opens it in the right pane). New `/test/double-click` fixture + `e2e/double-click.spec.ts` (4 cases) cover firing in both `select` and `expand-and-focus` modes, the single-click negative, and the two-different-nodes negative.
- **Windows File Explorer demo at `/examples/custom-layout`** (`WindowsExplorer.svelte`): a near-complete dual-pane Explorer clone where **both panes are `<Tree>` instances** with custom `nodeTemplate` renderers, showcasing how far the renderer composes. The left nav pane is a hierarchical `<Tree>` fed a folders-only slice (`leafIconClass=""` so childless folders show no marker, like Explorer); the right pane is a **flat `<Tree>`** rendering the details list (Name / Date modified / Type / Size) as a 4-column grid — the columns line up because each row's `.stv__node-content` is a CSS grid sharing the sticky header's track template inside one scroll area (toggle icons hidden, indent zeroed via `--stv-node-indent-per-level: 0`). The right pane gets **selection** (`selectionMode="multi"` + `bind:highlightedPaths`), **keyboard navigation**, the **right-click context menu** (`getContextMenuItemsCallback` → Open / Copy path / Rename / Delete / New folder / Select all), **double-click-to-open** (`onNodeDoubleClick`), and **per-row folder/file classes** (`nodeClass`) all from the library — replacing the earlier hand-rolled list, custom selection set, debounced click handler and bespoke floating menu. The two panes stay in sync through the tree's public API — `expandNodes()` + `focusNode()` — driven from `onNodeClick` / `onNodeDoubleClick`. The dataset models a real `C:\Windows` install (~30 folders, multi-level subfolders + files). Also: per-column sorting (folders-first); **recursive search** across the current folder's subtree with each hit's location shown and **wildcard globs** (`*.dll`, `img?.jpg`); and working New folder / Rename / Delete that mutate the data and restore nav-tree expansion via `getExpandedPaths()` / `setExpandedPaths()`. Rendered as the first card on the existing Custom Layout page (the iOS-Files and Notepad++ demos remain below). Smoke-covered by `e2e/windows-explorer.spec.ts` (12 cases).
- **Public `onCopy` / `onCut` / `onPaste` `<Tree>` events — post-operation clipboard notifications, symmetric with the `beforeCopy/Cut/Paste` interceptors**: these belong to the library's **Events** family (`on*`), distinct from the `before*Callback` interceptor and `get*Callback` provider families. The controller already fired an `onPaste` handler, but it was only reachable through `createTreeController` props — the `<Tree>` component never forwarded it, and there were no copy/cut equivalents at all. Added `onCopy?: (paths: string[]) => void` and `onCut?: (paths: string[]) => void` (fired after `copyNodes` / `cutNodes` succeed, with the final paths post-interceptor) on the controller, and forwarded all three (`onCopy`, `onCut`, `onPaste`) as `<Tree>` props with the usual `$effect` sync + `update()` passthrough. This completes the clipboard surface: `before*Callback` to rewrite/block, `on*` to react. The "Copy N"-on-collision rename is done in `beforePasteCallback` (mutating the clipboard entries' data before insert), not in `onPaste` — the `on*` events fire after the tree has already changed. Documented in `docs/usage.md` (event table + a new clipboard-interceptor table).
- **`/examples/tree-editor` gains multi-select + keyboard copy/cut/paste (Ctrl/Cmd + C / X / V)**: the editor now sets `selectionMode="multi"` (Ctrl/Cmd+click and Shift+click extend `highlightedPaths`) and wires the clipboard through the documented `onTreeKeydown(event, controller)` hook. The library already implemented the operations (`copyNodes` / `cutNodes` / `pasteNodes` / `cancelCut`, a shared cross-tree clipboard, and `Escape`→cancel-cut) but intentionally leaves the key *bindings* to the consumer, because paste needs an app-specific `transformData` (the demo assigns fresh ids so pasted copies don't collide) and a target path (the focused node, or root). Copy/cut act on the highlight set when present, else the focused node; paste lands as a child of the focused node. Cut nodes dim until pasted (the demo renders this from a local set in its `nodeTemplate` — the controller exposes `cutPaths` but doesn't paint dimming itself), and `mod` is `event.ctrlKey || event.metaKey` so it works with Cmd on macOS. The demo also wires the new `onCopy` / `onCut` / `onPaste` events (for its activity log) and a `beforePasteCallback` that (a) appends `"Copy 1"` / `"Copy 2"` / … to a pasted copy whose name already exists under the target — stripping any prior ` Copy N` first so repeated pastes number sequentially instead of compounding (only the root is renamed; descendants keep their names; a move keeps the name), and (b) redirects a paste that lands on the copied node itself — Ctrl/Cmd+C then Ctrl/Cmd+V without moving focus — into that node's parent, so the copy drops in as a sibling ("duplicate in the same folder"). Because `beforePasteCallback` runs before the paste-into-self guard, the redirect also sidesteps that guard cleanly.

### Changed
- **Context Menu Examples page leads with a "Positioning is handled by Floating UI" note**: a short explainer (moved to sit directly below the page header, above the first example card) documenting that the root menu and submenus are placed by `@floating-ui/dom` via `computePosition` + `offset` / `flip` / `shift` / `autoUpdate`, that submenus flip left when there's no room on the right, and that `contextMenuXOffset` / `contextMenuYOffset` feed the root menu's cursor offset.
- **`/examples/tree-editor` polish**: single click now selects without expanding and double-click toggles expand (`clickBehavior="select"`, was the default `'expand-and-focus'`), and the code-example import was corrected from a default import (`import Tree from …`) to the named `import { Tree } from '@keenmate/svelte-treeview'` — `Tree` is a named export, so the default form resolved to `undefined`.

## [5.0.0-rc11] - 2026-06-25 [PUBLISHED]

Consolidated release folding the work previously staged under the unpublished rc12 and rc13 headings (npm's last published `rc` was rc10; the rc12/rc13 labels were never shipped, so this lands as rc11). Three themes: a `/validate-web-component` alignment sweep against the BlissFramework `web-components` guidelines (BEM/prefix `ltree`→`stv` rename, `is*/should*` boolean naming, dark-mode Strategy-B rewrite, README split), the three-level selection / highlight / focus API normalization, and a batch of drag-drop and highlight-marker correctness fixes. Within-RC references to "rc12" below denote earlier iterations of this same unpublished cycle.

### Changed
- **Selection / highlight / focus API normalized into three symmetric verb-families**: the imperative methods had drifted into "pure chaos" — `selectNode`/`selectNodes` were `@deprecated` aliases that secretly drove the *highlight* set (not checkboxes), the highlight set cleared with `clearHighlight()` while the checkbox set cleared with the differently-named `deselectAll()`, `highlightNodes()` silently *replaced* the set while reading like "add these", there was no imperative way to set the checkbox set by path, and no imperative focus method at all. The surface is now three concerns × the same shape. **Highlight (UI multi-select — `highlightedPaths`):** `highlightNode(path, mode?, opts?)`, `highlightNodes(paths, opts?)` (now **additive**), `setHighlightedPaths(paths, opts?)` (replace), `highlightAll(opts?)`, `clearHighlight(paths?, opts?)` (path-optional). **Selection (checkbox / data state — `selectedPaths`):** `selectNode(path, opts?)` (now actually checks the box, cascades in cascade mode), `selectNodes(paths, opts?)` (additive), `setSelectedPaths(paths, opts?)` (replace), `selectAll(opts?)`, `deselectNode(path, opts?)`, `clearSelection(paths?, opts?)` (renames `deselectAll`). **Focus (single cursor — `focusedNode`):** new `focusNode(path, opts?)` / `clearFocus(opts?)`. Two shared public types replace the inline literals everywhere: `HighlightMode = 'replace' | 'toggle' | 'range'` (the existing `SelectionMode` name was already taken for `'single' | 'multi'`) and `TreeMutationOptions = { silent?: boolean }`. Breaking within the RC: `deselectAll` → `clearSelection`; `clearHighlight({silent})` → `clearHighlight(undefined, {silent})` (options moved to the 2nd arg); `selectNode`/`selectNodes` flip from highlight-aliases to real checkbox setters; `highlightNodes` flips from replace to additive (use `setHighlightedPaths` for the old behavior). Internal `navTo` (keyboard nav) repointed from the old `selectNode`-alias to `highlightNode`. Mirror change applied to `@keenmate/web-treeview` (where the same normalization also renamed its highlight-`selectAll` → `highlightAll`, repointed Ctrl+A to `highlightAll`, and gave it real checkbox `selectNode`/`selectNodes`). `svelte-check` 0 errors; full e2e green.
- **Boolean Props renamed to follow the `is*/should*/has*/can*` rule** (C-NC-3): ten flags that were ambiguous between verb and noun now read unambiguously as predicates. `showCheckboxes` → `shouldShowCheckboxes`, `clickTogglesCheckbox` → `shouldClickToggleCheckbox`, `accordionExpand` → `isAccordionExpand`, `progressiveRender` → `isProgressiveRender`, `useFlatRendering` → `isFlatRenderingEnabled`, `virtualScroll` → `isVirtualScrollEnabled`, `allowCopy` → `isCopyAllowed`, `autoHandleCopy` → `shouldAutoHandleCopy`, `autoHandleMove` → `shouldAutoHandleMove`, `autoHandlePaste` → `shouldAutoHandlePaste`. Six existing flags already followed the rule (`isSorted`, `isLoading`, `isRendering`, `shouldUseInternalSearchIndex`, `shouldDisplayDebugInformation`, `shouldDisplayContextMenuInDebugMode`) and are unchanged. Old names are not aliased — within an RC cycle the API is unstable by definition; consumers on rc12 search-and-replace each prop site. Applied across `src/lib/`, `src/routes/`, `e2e/`, `docs/`, `ai/`, `README.md`, `CHANGELOG.md`, `CLAUDE.md` (~314 occurrences across 36 files). `svelte-check` reports 0 errors after the sweep.
- **`dark-mode.css` migrated to Strategy B (color-scheme flipping)**: the previous file (~140 lines) re-declared every `--stv-*` token inside each conditional signal block (Strategy A). The new file (~45 lines) flips `color-scheme: dark` (or `light`) on the framework-theme + per-instance selectors and lets the `light-dark(<light>, <dark>)` fallbacks already present in `variables.css` resolve the dark branch. Three wins: (a) ~5× shorter file — adding a new themeable variable no longer requires touching every signal block; (b) consumer `--base-*` overrides survive — Strategy A's hardcoded dark literals (e.g. `#1a1a1a`) silently replaced themed values, Strategy B leaves the consumer chain untouched; (c) aligns with what web-treeview is migrating to. Signal precedence is unchanged: per-instance `.stv__container[data-theme]` → framework ancestor class → page `color-scheme` via `light-dark()` → OS preference via `@media`.
- **`component-variables.manifest.json` prefix + variable names refreshed**: top-level `"prefix": "ltree"` → `"prefix": "stv"`, and every `componentVariables[].name` renamed `ltree-X` → `stv-X` (the rc12 BEM rename touched the code but left the manifest out of sync — theme-designer and any consumer reading the manifest saw names that no longer existed in the CSS). All five auto-script "name declared but not defined" warnings (`ltree-rem`, `ltree-primary`, `ltree-success`, `ltree-danger`, `ltree-light`) resolve cleanly after the rename. `--base-*` usage strings updated to reference `--stv-*` where they cross-link.
- **`--stv-light` dark fallback tuned from `#1a1a1a` to `#2b2b2b`**: `--stv-light` doubles as the context-menu hover surface and the elevated chip background, so a dark value identical to `--stv-bg` (`#1a1a1a`) flattened the elevated surface against the main bg in dark mode. The new value matches `--stv-elevated-bg` and keeps the surface distinguishable. Affects `variables.css:51` only.
- **`.stv__container` declares `display: block` explicitly** (C-TC-7): the host `<div>` defaults to block already, but the rule requires the declaration to be explicit so the cascade is reasoned-about, and matches web-treeview's container. Single line in `base.css`.
- **README cut from 1103 → 347 lines** (C-RS-2): three long sections — `## Advanced Usage`, `## Styling and Customization`, `## API Reference` — extracted to topical docs under `docs/`. The README now opens with a new `## What is it` intro (value proposition + audience) and routes readers to deeper material via a `## Demos & docs` link block. What's-New bullets reformatted to the canonical `**lead phrase — short headline** — prose body` form with a real em-dash (U+2014) between the bold lead and the prose (C-RS-16). Historical `.ltree-container` / `--ltree-*` references in the rc10 and rc09 bullets renamed to `.stv__container` / `--stv-*` with a parenthetical note that the BEM rename shipped earlier in this cycle.
- **CSS prefix rename, BEM class shape**: every CSS class and variable now follows the BlissFramework `naming-conventions.md` BEM rule (`<prefix>__element--modifier`, two underscore levels max), with the registered prefix changing from `ltree` to `stv`. Mechanical part: `--ltree-*` → `--stv-*` (every variable; consumer overrides need to swap the prefix). BEM part: every `.ltree-X` class is rewritten — elements as `.stv__X` (e.g. `.ltree-node` → `.stv__node`, `.ltree-node-content` → `.stv__node-content`, `.ltree-context-menu-item` → `.stv__context-menu-item`), state classes as modifiers (e.g. `.ltree-drag-over` → `.stv__node-content--drag-over`, `.ltree-context-menu-item-disabled` → `.stv__context-menu-item--disabled`, `.ltree-icon-expand` → `.stv__toggle-icon--expand`, `.ltree-drop-zones-around` → `.stv__drop-zones--around`). Semantic rename folded in: `.ltree-selected-{bold,border,brackets}` → `.stv__node-content--highlight-{bold,border,brackets}` and `.ltree-selected-highlight` → `.stv__node-content--highlight-fill`. One non-BEM utility kept: `.stv__clickable` (was `.ltree-clickable`) — applied to both the toggle-icon span and the node-content div as a plain `cursor: pointer` marker; promoting it to a modifier of one or the other would force a duplicate class. `BlissFramework/guidelines` reservation table now lists `stv` (svelte-treeview) and `wtv` (web-treeview) instead of the legacy `ltree` exception. Internal directory names (`src/lib/ltree/`, `ltree-node.svelte.ts`, `ltree-helpers.ts`) and their imports are untouched — those refer to the LTree data structure, not the CSS prefix. The full rename was applied by `scripts/rename-css-prefix.mjs`, kept in-tree.
- **Context menu positioning ported to `@floating-ui/dom`**: The root menu and every submenu are now placed by `computePosition` + `autoUpdate` instead of raw `left/top` inline styles and CSS `:hover` show/hide. Root menu uses a virtual reference at `(contextMenuX + contextMenuXOffset, contextMenuY + contextMenuYOffset)` with `bottom-start` placement + `flip()` + `shift({padding:8})` so the menu now flips above the cursor near the viewport bottom and slides sideways instead of clipping. Submenus use `right-start` with a `left-start` fallback. `contextMenuXOffset` / `contextMenuYOffset` props keep their existing semantics — the menu's top-left still lands exactly at `(cursor + offsets)`; the `offset` middleware is set to `0` so no extra gap is introduced. Internally: the recursive context-menu snippet in `Tree.svelte` was extracted into a new `ContextMenuLevel.svelte` component, and `ContextMenuItem.svelte` (the public snippet-based component) was updated to mount its submenu on hover (150ms hide grace) instead of relying on CSS `:hover`. CSS `:hover > .ltree-context-submenu` rules and `position: absolute; left: 100%` removed from `context-menu.css`.

### Added
- **`docs/usage.md`, `docs/theming.md`, `docs/examples.md`, `docs/accessibility.md`** at the package root: usage carries the full Props / Methods / Events / Snippets reference; theming carries the `--base-*` / `--stv-*` contract, the cascade-layer footgun warning, dark-mode signal precedence, and the BEM class reference; examples carries the drag-drop / multi-select / context-menu / search / tree-edit cookbook; accessibility carries the keyboard navigation table (derived from `Tree.svelte` `handleTreeKeydown`) and the three-level selection model. All four are linked from the README's `## Demos & docs` section.
- **`## About` and `## Built with BlissFramework` sections in the README** (C-RS-14 / C-RS-15): About credits Keenmate, frames the Pure Admin / `@keenmate/theme-designer` integration as opt-in via the `--base-*` taxonomy, and clarifies that there's no runtime dependency on Pure Admin. BlissFramework links to the live guidelines.
- **`VALIDATION-NOTES.md` at the package root**: register for accepted deviations from the BlissFramework component guidelines that the team has decided are correct outcomes for this component. Initial entries cover C-CST-4 (namespace-style Logic class split across `src/lib/core/` + `src/lib/ltree/`), C-NC-6 (six structural `*Member` props without paired `getXCallback` — `id`, `path`, `parentPath`, `level`, `hasChildren`, `order` — because no consumer would want a per-node computed override for "what is this node's id"), C-NC-8 / C-CSS-7 (framework-theme `.dark` / `.light` ancestor qualifiers in `dark-mode.css` are not classes the component emits — they're conventions the component honors), and C-CS-5 (dark-mode fixture lives at SvelteKit routes/, not `docs/test/`, because this is a SvelteKit app). Future `/validate-web-component` runs read this file and downgrade matching flags from ❌ Fail to ⚠️ Exception.
- **`.stv__node-content--highlight-glow` built-in highlight flavor + a "Glow (soft ring)" option in `/examples/interaction`**: a fifth shipped highlight class (joining bold / border / brackets / fill) — a primary-tinted background plus a soft `box-shadow` glow ring, distinct from the hard-edged `--highlight-border` and the flat `--highlight-fill`. The interaction demo's "Highlighted Style" dropdown gains the option, and a new "Adding your own highlight & focus styles" note + code block walks through both referencing a built-in highlight class and defining a custom `:global()` focus class. The theming reference table now lists `--highlight-fill` and `--highlight-glow` (previously only bold / border / brackets were documented). A fourth "Focused Style" demo option — "Ring (full outline)" (`demo-focused-ring`, page-scoped) — was added alongside the existing outline / underline / bg-tint recipes.
- **Dynamic Theme Switching demo at the bottom of `/examples/theming`**: ported from `@keenmate/web-daterangepicker`'s `examples-theming.html` "Dynamic Theme Switching" section. A single demo tree with two button rows underneath — seven brand buttons (Default / Material / Neon / Sharp / Soft / Forest / Glass, each rendered in the accent color of the theme it switches to so the row reads as a swatch picker) that hot-swap a class on the wrapper, and three color-scheme buttons (Inherit / Light / Dark) that drive the per-instance `theme` prop on `<Tree>`. Reuses the existing `.playground-wrapper.brand-*` CSS so all seven brand themes work with zero new theme CSS. A live code block under the buttons shows the JS equivalent for both swaps.
- **`@floating-ui/dom` runtime dependency** (`^1.7.6`): Required by the context menu positioning above. Matches the version pinned in `@keenmate/web-treeview`.

### Fixed
- **`collapseNodes`, `collapseAll`, and `expandAll` now refresh the toggle UI of every affected node**: same class of bug as the rc12 `expandNodes({exclusive:true})` fix, but in three sibling code paths that were missed. `collapseNodes` (the path that handles dblclick-to-collapse in `clickBehavior='select'`), `collapseAll`'s `collapseRecursive`, and `expandAll`'s `setExpandedRecursive` + exclusive-mode `trim` helper all flipped `node.isExpanded` without bumping `node._rev`. The flat-mode keyed `{#each}` then reused the existing Node component, leaving `class:expanded={node.isExpanded}` on the toggle icon stale — visually the chevron stayed rotated-down on collapsed parents (and rotated-right on just-expanded ones) until something else forced a re-render. Children-visibility worked correctly because `visibleFlatNodes` re-derives from `changeTracker`. Each site now bumps `_rev` after flipping `isExpanded`, guarded by an "actually changed" check so already-correct rows don't churn. The same gap existed in web-treeview's ltree — mirrored there for parity, though its DOM-diff renderer reads `data-expanded` directly and masked the user-visible symptom.
- **`get*Callback` seed-time props now see `node.data` populated**: `insertArray` and `insertBranch` evaluated `getIsExpandedCallback`, `getIsSelectableCallback`, `getIsSelectedCallback`, `getIsDraggableCallback`, and `getIsDropAllowedCallback` *before* assigning `node.data = row`. Consumer callbacks of the shape `(node) => node.data?.X !== false` therefore saw `undefined` and returned their default branch — typically `true` — so every per-node opt-out silently failed. Manifested in `/examples/drag-drop`: File C carrying `isDraggable: false` in its data was still draggable. Fix moves `node.data = row` above the callback block at both sites. Regression coverage: new `src/lib/ltree/seed-callbacks.test.ts` (vitest, 7 cases, runs in 4ms) exercises all five callbacks reading from `node.data?.X` in both `insertArray` and `insertBranch` — 4 of 7 tests fail against the pre-fix code.
- **`.stv__checkbox` defended against unlayered consumer resets (Bootstrap reboot)**: Bootstrap's `reboot.css` ships an unlayered `label { display: inline-block }` which, per the cascade-layers spec, beats *every* layered rule regardless of selector specificity. Result: in a Bootstrap host page the checkbox label fell back to `inline-block` and the visually-hidden absolute-positioned `<input>` shoved the `.stv__checkbox-box` out of line vertically. Fix: `.stv__checkbox { display: inline-flex !important; margin: 0 4px 0 0 !important; }` in the component layer. The `!important` here is not a hack — it's the documented escape hatch for component-layer rules colliding with unlayered consumer resets (the rc10 changelog already warns about the unlayered-reset footgun; this is the first place we hit it in practice). Audit of the rest of the library found no other reboot-collision-prone elements emitted — every other tag is a `<div>` or `<span>`. Inline comment in `checkbox.css` documents the policy so future `<label>` / `<button>` / `<input>` rules know to mirror it.
- **Escape now clears the highlight set (multi-select) and cancels a pending cut**: previously Escape did nothing when nodes were Ctrl/Shift-click highlighted — surprising because every analogous tree (Finder, Explorer, VS Code's explorer) treats Escape as "clear what I just picked". The new handler in `Tree.svelte handleTreeKeydown` runs in priority order: (1) if `getClipboardOperation() === 'cut'` and clipboard has content → `cancelCut()` (the cut-dimmed rows un-dim and the operation is aborted, matching the existing Ctrl+C/X/V flow), (2) else if `highlightedPaths.size > 0` → `clearHighlight()`, (3) else `handled = false` so the event falls through to whatever surrounding UI wants it. Checkboxes (`selectedPaths`) are *not* cleared by Escape — they're deliberate state ("yes I want this row") and shouldn't be wiped by a stray keypress; consumers wanting that behavior call `deselectAll()` themselves. Context-menu Escape stays on its own window-level listener and never reaches this path. Mirror change applied to `@keenmate/web-treeview` (its `DomRenderer` previously routed Escape to `deselectAll()`, which only touched the checkbox set — the rc06 three-level split made that wrong; the controller's `clearHighlight()` is the right call).
- **`addNode` (and therefore `copyNodeWithDescendants` / `applyChanges` `'create'`) now seeds per-node flags from the `getIs*Callback` / `*Member` props — dropped/added nodes are no longer stuck non-draggable and drop-rejecting**: `addNode` built its node with `createLTreeNode()` (defaults `isDraggable: false`, `isDropAllowed: false`) and never ran the seed resolution that `insertArray`/`insertBranch` do, so a programmatically-added node kept those defaults. The DOM `draggable` attribute (`Node.svelte`) and the drag-over / drop gates read `node.isDraggable` / `node.isDropAllowed` *directly* (not via the dynamic `getNodeIs*` resolvers), so the unseeded node rendered non-draggable and rejected drops even when the tree had a `getIsDraggableCallback` / `getIsDropAllowedCallback`. Surfaced in `/examples/drag-drop`: dropping a subtree into the (initially empty) Target tree worked once — the first drop lands on the empty root, which has no node to gate it — but every node copied in via `copyNodeWithDescendants` was then frozen (couldn't be dragged out, and drops on/around it were refused). Fix mirrors `insertArray`'s seed block in `addNode` (callback > member > default for `isExpanded` / `isSelectable` / `isSelected` / `isDraggable` / `isDropAllowed` / `isCollapsible` / `allowedDropPositions`), evaluated after `node.data` is assigned so the callbacks see populated data. Regression coverage: two new `describe` blocks in `src/lib/ltree/seed-callbacks.test.ts` (vitest) exercising `addNode` and `copyNodeWithDescendants` — both flags resolve from the callback on the new/copied nodes (fail against the pre-fix defaults). web-treeview's `addNode` already seeded the core flags (no user-visible bug there); it gained the two remaining lines (`isCollapsible` / `allowedDropPositions`) for full parity.
- **Multi-drag now respects per-node draggability — a locked node (`isDraggable=false`) in the highlight set no longer rides along**: dragging a multi-highlight set moves every top-level highlighted subtree, but the `isMultiDrag` branch in `_onNodeDrop` pulled those paths straight from `highlightedPaths` via `_getTopLevelHighlightedPaths()` without ever re-checking draggability. The single-drag path is gated at drag *start* (`startDrag` bails when `!getNodeIsDraggable(node)`), but multi-drag bypassed that gate entirely — so a pinned node that merely happened to be Ctrl/Shift-highlighted alongside draggable siblings got moved anyway. Reproduced in `/examples/drag-drop`: highlighting File A + File B + the locked "File C (pinned)" and dragging the block to the other tree carried File C along. Fix adds a `.filter()` on the top-level paths that drops any node whose `getNodeIsDraggable()` is false (locked descendants that ride *inside* a draggable ancestor's subtree are unaffected — only top-level members of the moved set are gated). Regression coverage: new "Multi-Drag with a locked node" section in `/test/drag-drop` + a case in `e2e/drag-drop.spec.ts` (highlight A/B/locked-C, drag onto D → only A/B nest, C stays at root; fails against the pre-fix code which left just `['Lock-D']` at root). Mirror change applied to `@keenmate/web-treeview` (identical `isMultiDrag` path in its `TreeController`). Note this only covers *same-tree* multi-drag, which the library auto-handles; *cross-tree* multi-drag passes only the lead node ref to `onNodeDrop`, so the consumer reconstructs the set from `highlightedPaths` and is responsible for its own draggability filter — `/examples/drag-drop`'s `handleTargetDrop` was updated to do exactly that (it was the path that still carried "File C (pinned)" into the target tree).
- **`.stv__node-content--highlighted` marker is now a FALLBACK — it no longer fights a configured `highlightedNodeClass`**: the rc12 marker was applied unconditionally (`class:stv__node-content--highlighted={node.isHighlighted}`), so its subtle default background/outline was painted *underneath* whatever `highlightedNodeClass` the consumer set. Picking "Bold" in `/examples/interaction` therefore showed bold text **on top of** the marker's tint — the marker fighting the chosen style. The fix gates the marker on the class being unset: `class:stv__node-content--highlighted={node.isHighlighted && !highlightedNodeClass}`. Now the marker only provides its default look when nothing is configured (so `selectionMode='multi'` still has visible feedback out of the box), and steps aside entirely the moment a highlight class is set — the configured class becomes the sole source of highlight styling, no `!important` overrides needed. While tracing this: `.stv__node-content--multi-selected` was found to be dead CSS (defined in `states.css`, never applied by any component) — left in place for now, flagged for a separate cleanup pass. Mirror change applied to `@keenmate/web-treeview` (its `DomRenderer` had the same unconditional add in both the create and diff-update paths).
- **`.stv__node-content--focused` is now a pure CSS hook with no default styles**: the rc12 always-on marker shipped a subtle outline (`outline: 2px solid var(--stv-focused-outline, accent 60%)`), reasoning that keyboard nav should be visible without configuration. But the demo's `/examples/interaction` page exposes a "Focused Style: None (invisible focus)" dropdown option that promised exactly that — *no* focus visual — and rc12's default contradicted the dropdown: picking "None" still painted an outline on the focused row (most visible after Shift+click range, where the last-clicked row is the only focused one). The fix honors the dropdown's promise: `.stv__node-content--focused` is now an empty rule (a pure CSS hook, same philosophy as `.stv__node-label`). Apps that want the rc12 default outline write their own rule and pass the class via `focusedNodeClass` — see the `demo-focused-outline` recipe in `/examples/interaction` source. `--stv-focused-outline` is no longer referenced and is dropped as a variable. `.stv__node-content--highlighted` keeps its default subtle look (selectionMode='multi' still produces visible feedback without configuration) — the rc12 promise there is sound; only the focused default went too far. Mirror change applied to `@keenmate/web-treeview` for parity.
- **Checkbox checkmark + indeterminate dash now scale with `--stv-checkbox-size`**: the previous rules hardcoded pixel positions for the checkmark (`left: 4px; top: 1px; width: 4px; height: 8px`) and the indeterminate dash (`left: 3px; width: calc(--stv-checkbox-size - 8px)` — asymmetric gap), so bumping `--stv-checkbox-size` from the default `1.5rem` (15px) to e.g. `2.4rem` (24px) left the checkmark anchored to the upper-left corner and the dash sitting off-center. New rules use percentages for both indicators and `translate(-50%, -58%) rotate(45deg)` to center the rotated rectangle's optical center (the −58% instead of −50% compensates for the post-rotation visual mass shifting slightly downward). At the default 15px size the rendered checkmark / dash pixels are within ±1px of the pre-fix output, so no visual shift unless the box is resized. New `--stv-checkbox-checkmark-width` variable (default `2px`, intentionally non-scaling — same "hairline" policy as `--stv-checkbox-border-width`).
- **Desktop drag-drop now honors `node.isDropAllowed`**: the `isDropAllowedMember` / `getIsDropAllowedCallback` props seed `node.isDropAllowed`, but only the touch path consulted it (`TreeController.svelte.ts` lines 3110 + 3199); the desktop `_onNodeDragOver`, `_onNodeDrop`, public `dragOver` / `drop`, and the glow-mode `_onZoneDrop` all skipped it. Net result: setting `isDropAllowed: false` muted touch drops but desktop drag-and-drop went through anyway — surprising given the prop's name. All five sites now gate on `node.isDropAllowed`. The dragover gate suppresses the hover highlight (visual feedback that the target won't accept), and the drop-side gate is the real enforcement (Node.svelte's ondragover calls `event.preventDefault()` itself before forwarding to the controller, so the drop event fires regardless of the dragover gate — the drop handlers must filter). Backwards-compat: every existing fixture and example already opts in via `getIsDropAllowedCallback={() => true}`, so no consumer of the in-tree code is affected.
- **`expandNodes(path, { exclusive: true })` now updates the toggle UI of collapsed siblings**: The `exclusive` option trims off-spine branches by setting `child.isExpanded = false`, and the expand walk sets `node.isExpanded = true`. Both mutations were missing a `_rev` bump, so the flat-mode keyed `{#each}` reused the existing Node component for the affected rows. The reused component left the toggle icon's `class:expanded` modifier stale — visually the branch looked still-expanded (chevron rotated, even though children were gone) and the just-expanded target's toggle still looked collapsed (even though its children were now visible). The children-visibility side reacted correctly because `visibleFlatNodes` re-derives from `changeTracker`. The fix bumps `_rev` on every mutation in both phases (matching the pattern `Node.svelte`'s accordion-collapse already used). Covered by `e2e/exclusive-expand.spec.ts` against `/test/exclusive-expand`. (web-treeview is unaffected: its `expandNodes` doesn't support `exclusive`, so there's no off-spine trim path to fix.)
- **`scrollToPath` reliably scrolls to targets in just-expanded deep branches**: With `isFlatRenderingEnabled` + `isProgressiveRender` (the default), `expandNodes` reveals new rows in rAF-deferred batches sized `initialBatchSize` (default 20) and doubling. Previously, `scrollToPath` queried the DOM after one `tick()` — only the immediate batch was rendered, so any target row past that batch produced a `console.warn("DOM element not found")` and the function returned `false` without scrolling or highlighting. Symptom: in long deep trees, search-result navigation appeared to do nothing for hits in collapsed branches with many siblings. Fix: the non-virtual branch of `scrollToPath` now retries the DOM lookup for up to ~6 additional frames (each `await rAF + tick`) before giving up, matching the retry pattern already used by the virtual-scroll branch's highlight step. Covered by `e2e/search-deep.spec.ts` against `/test/search-deep` (1000 leaves over 3 levels, `initialBatchSize=5`, targets at the 10th sibling position so they fall in the deferred batch). Same fix applied to `@keenmate/web-treeview` (identical progressive-render logic, identical bug).
- **Esc-cancelling a drag no longer leaves the source node "stuck" selected**: `_onNodeDragStart` schedules a rAF that replaces `highlightedPaths` with the dragged node (OS-convention selection sync so multi-drag visually shows what's moving). Previously, if the user then pressed Esc, the browser fired `dragend` with `dropEffect = 'none'` and the controller still left the dragged node highlighted, applying `.stv__node-content--highlight-bold` (bold + primary color) to the source row even though the user had cancelled. Two-part fix: (1) the rAF now snapshots the prior `highlightedPaths` before mutating, and `_onNodeDragEnd` rolls the highlight back when `dropEffect === 'none'`; (2) `_onNodeDragStart` now also attaches the `dragend` listener directly to the source element instead of relying solely on the `.stv__container` listener — the rAF's `tree.refresh()` detaches the source row from the document, so the subsequent `dragend` couldn't bubble to the container and the handler never ran. Direct-element listeners still fire after detachment. Successful drops behave as before — the new highlight stays. Covered by `e2e/drag-esc-cancel.spec.ts`. (web-treeview is unaffected: it has no OS-convention highlight sync on drag start, and already attaches `dragend` at both `bodyEl` and `document` levels.)

### Added
- **Default label now wraps in `<span class="stv__node-label">` — DOM parity with `@keenmate/web-treeview`**: when no `nodeTemplate` snippet is supplied, the display value is emitted inside a `.stv__node-label` span instead of as bare text inside `.stv__node-content`. Matches web-treeview's default render path so the two packages produce structurally identical rows. The wrapper is a CSS hook only — no default styles (intentionally empty rule body). The orphaned `--stv-node-label-font-weight` and `--stv-node-label-margin-right` variables in `variables.css` are removed; both were unreferenced (the class never existed in markup before this release) so no consumer chain breaks. If you were targeting the bare text inside `.stv__node-content` with a CSS rule, switch the selector to `.stv__node-label`.

- **`/test/highlight-focus` fixture + `e2e/highlight-focus.spec.ts` (8 tests)**: closes the e2e gap that let the highlight-marker fight ship — there was no test asserting on the `--highlighted` / `--focused` marker classes at all. The fixture exposes Highlight-Class and Focus-Class dropdowns over a `selectionMode='multi'`, `clickBehavior='select'` tree. Spec asserts: no `highlightedNodeClass` → highlighted row gets the fallback `--highlighted` marker; setting Bold/Glow → the custom class is applied and the marker is **absent** (the anti-fight contract — fails against the pre-fix unconditional marker); switching back to none restores the marker and drops the custom class; the `--focused` hook is present on the focused row even with no `focusedNodeClass`; `focusedNodeClass` lands on exactly the focused row; focus is single (moving focus moves both the hook and the custom class, exactly one `--focused` on the page); and highlight + focus classes stack independently on the same row while the marker stays away. Mirrored in `@keenmate/web-treeview` (`test/highlight-focus.html` + `e2e/highlight-focus.spec.ts`, 7 tests — no in-place class-switch test because its diff renderer only re-renders a row on `_rev` bump).
- **`/test/callbacks` fixture + `e2e/callbacks.spec.ts` (9 tests)**: closes the e2e gap that let the seed-callback bug ship. The existing `/test/drag-drop` fixture covers `allowedDropPositionsMember` (data-field form) but never used `getIsDraggableCallback`, `getAllowedDropPositionsCallback`, or `getIsDropAllowedCallback`, so none of the per-node callback opt-outs had a failing test. The new fixture wires all three callbacks reading from `node.data` and exposes drop state via `data-testid` spans. Spec asserts: `draggable="false"` on a pinned row + no `onNodeDrop` fires when dragging it; drops on a `['child']`-only target snap to child even when aimed at "before"; drops on a `['before','after']` target snap to before/after when aimed at "child"; and drops onto a row with `isDropAllowed: false` don't fire `onNodeDrop` at all. Two `isDraggable` tests and the `isDropAllowed` test all fail against the pre-fix code.

## [5.0.0-rc10] - 2026-06-10

### Changed
- **CSS custom properties rescoped from `:root` to `.ltree-container`**: All `--ltree-*` declarations now live on the tree's root element instead of the document root. This mirrors the `:host`-scoped pattern from `@keenmate/web-multiselect` / `web-daterangepicker` and is the only way `--base-*` theming actually works at subtree scope. Previously, a wrapper around the tree that set `--base-accent-color: red` had no effect because `--ltree-primary`'s `var(--base-accent-color, ...)` substitution was frozen at `:root`. With the new scope, the substitution recomputes on `.ltree-container` (a descendant of the wrapper), and `--base-*` set on any ancestor flows through correctly. Multiple trees on the same page can now be themed differently via subtree wrappers.

  **Consumer migration**: setting `--ltree-*` on a wrapper element (e.g., `.my-theme { --ltree-primary: red }`) no longer cascades into the tree, because `.ltree-container` has its own direct rule for every `--ltree-*` token. To theme a subtree, prefer `--base-accent-color` (and the rest of the `--base-*` taxonomy) on the wrapper — every primary-derived tint follows via the existing `color-mix()` chains. To override an `--ltree-*` directly, target `.ltree-container`: `.my-wrap .ltree-container { --ltree-primary: red }`.

### Added
- **`--ltree-bg` CSS variable**: The tree's `.ltree-container` now paints its own default background (`var(--base-main-bg, light-dark(#ffffff, #1a1a1a))`) so consumers don't need to wrap the tree in a colored container for a visible surface. The dark-mode CSS flips `--ltree-bg` alongside the other surface tokens. Set `--ltree-bg: transparent` to restore the pre-rc10 layered behavior.
- **Built-in dark mode with belt-and-suspenders coverage**: New `dark-mode.css` partial in an `@layer overrides;` cascade catches all four signals — OS preference via `@media (prefers-color-scheme: dark)`, framework theme classes (`[data-theme="dark"]`, `[data-bs-theme="dark"]`, `.dark`), per-instance opt-in via the new `theme` prop on `<Tree>`, and symmetric `light` selectors so a single tree can be forced back to light on a dark page. Every `--ltree-*` color variable's fallback now uses `light-dark(<light>, <dark>)` so consumers who declare `html { color-scheme: light dark }` get OS-aware behavior automatically with zero JavaScript.
- **`theme` prop on `<Tree>`**: `'dark' | 'light' | null | undefined`. Forwards to the root `.ltree-container` as `data-theme`, where the stylesheet's per-instance selectors (`.ltree-container[data-theme="dark"]`) take over. Leave `undefined` to inherit from the page (OS, framework class, etc.).
- **`--ltree-elevated-bg`, `--tree-ghost-shadow` CSS variables**: `elevated-bg` reads through the canonical `--base-elevated-bg` chain for surfaces above the main background (currently feeds the context-menu chain); `tree-ghost-shadow` replaces a hardcoded `rgba(0,0,0,0.3)` literal in the touch drag ghost so consumers can recolor or remove the shadow.
- **`getIsDropAllowedCallback` prop + `getNodeIsDropAllowed(node)` method**: Callback variant for the existing `isDropAllowedMember` data-field prop, matching the pattern rc09 introduced for `getIsExpandedCallback` / `getIsSelectableCallback` / `getIsSelectedCallback`. Seeded at `insertArray` time. Precedence: callback > member > default. Additionally, `getIsDraggableCallback` is now actually applied during the seed walk (the prop existed in rc09 but inert at insert-time — only consumed lazily in some paths). Precedence: callback > member > default for both.

### Changed
- **CSS file layout aligned with the Bliss web-component guidelines**: All `_<partial>.css` renamed to `<partial>.css` (the underscore was a legacy SASS convention and these are plain CSS modules). `main.css` now declares `@layer variables, component, overrides;` and wraps every `@import` in `layer(...)` — consumers' unlayered overrides automatically beat every rule in the library, no `!important` needed. New canonical Tier-2 stubs (`controls.css`, `floating.css`, `animations.css`) added even where empty, so the file set is identical across the Keenmate component suite. `@keyframes bounce` and `@keyframes ltree-spin` moved into `animations.css`.
- **Loading overlay background adapts to theme**: `--ltree-loading-bg` no longer hardcodes `rgba(255, 255, 255, 0.8)`; it now composes 80% of `--base-main-bg` against the page so the semi-transparent overlay reads correctly on both light and dark surfaces.
- **`component-variables.manifest.json` extended**: `base-elevated-bg` added to the `baseVariables` list; `ltree-elevated-bg` and `tree-ghost-shadow` added to `componentVariables`. The manifest now stays in sync with the new variable surface.

### Fixed
- **Virtual scroll stuck at bottom after filter shrinks the tree**: When the user scrolled down and then typed a search filter, `visibleFlatNodes` collapsed and `vsTotalHeight` shrank below the previous scroll position. The browser silently clamped the container's actual `scrollTop`, but the controller's `vsScrollTop` state kept its stale large value — so `vsStartIndex` fell out of range, `flatNodesToRender` was empty, and the scrollbar appeared frozen near the bottom with no content rendered. A new `$effect` now reacts to `vsTotalHeight` and clamps both `vsScrollTop` and the container's `scrollTop` to the new max whenever content shrinks below the current scroll position.
- **Double-click expand silently broken in `clickBehavior='select'` mode**: The browser's native `dblclick` event never fired because the first click triggered focus → `_setFocusedNode` bumped `node._rev` → the flat-mode `{#each}` destroyed and recreated the row, so the second click landed on a different DOM element and the browser refused to synthesize a `dblclick`. The controller now detects double-clicks manually (`_lastSelectClickPath` / `_lastSelectClickTime`, 400 ms threshold) so a rapid second click on the same node toggles its expand state regardless of re-render. Node-level `_onNodeDblClicked` removed (it could double-toggle if the browser ever did fire `dblclick`).

## [5.0.0-rc09] - 2026-06-07

### Added
- **`selectionMode: 'single' | 'multi'` prop** (default `'single'`): Decides how highlight cardinality and modifier keys behave. In `'single'`, plain click sets highlight to one node and Ctrl/Shift+click degrade to plain click; Shift+Arrow and Enter are no-ops. In `'multi'`, Ctrl+click toggles, Shift+click extends a range from the focused node, Shift+Arrow extends one step, and Enter toggles highlight on the focused node. Matches the [selection-highlight-model.md](selection-highlight-model.md) decision record.
- **Implicit highlight → selection mirroring when `shouldShowCheckboxes` is false**: Every change to `highlightedPaths` is mirrored into `selectedPaths`, and `onSelectionChange` fires alongside `onHighlightChange`. When checkboxes are visible the two sets stay decoupled — highlight is the cursor / range cursor, checkbox state is the form selection. No new toggle prop; the rule follows `shouldShowCheckboxes` directly. Programmatic API (`highlightNode`, `highlightNodes`, `clearHighlight`) mirrors too and respects `{ silent: true }`.
- **`shouldClickToggleCheckbox` prop**: Boolean (default `false`). When `true` AND `shouldShowCheckboxes` is on AND the node is selectable, a plain click on the node label runs the checkbox-toggle path instead of focusing/highlighting — `focusedNode` and `highlightedPaths` stay untouched. Expand-on-click still fires when `clickBehavior` is `'expand'` or `'expand-and-focus'`. Modified clicks (Ctrl/Shift) fall through to the normal multi-highlight path so range/toggle selection still works.
- **`getIsExpandedCallback`, `getIsSelectableCallback`, `getIsSelectedCallback` props**: Callback variants for the existing `isExpandedMember` / `isSelectableMember` / `isSelectedMember` data-field props, matching the same pattern as `getIsDraggableCallback` and `getIsCollapsibleCallback`. All three are seed-only — invoked once per node during `insertArray` — so subsequent user mutations (checkbox clicks, expand button) aren't overridden by the callback. Precedence: callback > member > default. The post-insert `selectedPaths` seeding walk now also triggers when `getIsSelectedCallback` is set, not just when `isSelectedMember` is set.
- **Lucide SVG toggle icons**: All built-in `ltree-icon-*` classes (default chevron, alt filled-triangle, plus/minus, arrow, leaf) now render Lucide SVGs via `mask-image` + `background-color: currentColor` instead of UTF-8 glyph characters (`▶ ▼ ⯈ ⯆ + − → ↓ •`). Icons inherit text color automatically, render cleanly at any size, and don't depend on font fallback. Zero added DOM nodes — still a single `::before` pseudo-element per toggle.
- **`--ltree-toggle-icon-size` / `--ltree-toggle-icon-width` / `--ltree-toggle-icon-color` CSS variables**: Runtime overrides for the toggle column's icon size (default `16px`, was `12px`), column width (`20px`), and color (`#6c757d`). The SCSS variables (`$tree-toggle-icon-*`) still drive the build-time defaults; the CSS vars are bridged via `var(--…, #{$…})` so users can scale icons live without recompiling SCSS.
- **Toggle icon live demo on `/examples/theming`**: A new card with radio controls for the four built-in icon sets and the `toggleIconMode` (`rotate` / `swap`) prop, wired to a live `<Tree>`. A code snippet under the controls reflects the current selection so users can copy-paste the props they see.
- **Full CSS-variable theming surface (`--ltree-*` with `--base-*` chain)**: Every styling value is exposed as a CSS custom property at `:root`. The resolution chain is end-user override → `--base-*` token (shared with other `@keenmate/*` web components) → hardcoded default. Roughly fifty new variables covering typography, node layout, toggle icon, checkbox, selection / highlight / drag states, drop zones (pastel + glow modes), context menu, debug info, scroll highlight, and loading overlay. Pattern matches `@keenmate/web-multiselect` and `@keenmate/web-daterangepicker`.

### Changed
- **`!isSelectable` now also gates highlight (and therefore the mirrored selection in no-checkbox mode), not just the checkbox render**: Click handlers and Shift+arrow range expansion skip non-selectable nodes when building the highlight set. Focus and arrow navigation are NOT gated — the focused row can still land on `!isSelectable` nodes so consumers can show external detail panels (sidebars, breadcrumbs, etc.).
- **Right-click no longer moves focus or highlight**: `_onNodeRightClicked` only opens the context menu at the right-clicked node. Consumers reading the focused/highlighted set inside `getContextMenuItemsCallback` should now use the `node` argument that the callback receives, since right-click no longer rewrites `focusedNode` / `highlightedPaths`. The selected-nodes argument continues to reflect whatever multi-highlight the user had before opening the menu.
- **Drag and drop now moves the whole highlight set when the dragged node is in `highlightedPaths`** (same-tree, `operation: 'move'`, `shouldAutoHandleMove: true`): the algorithm picks the **top-level selected** subset — highlighted paths whose nearest highlighted ancestor is NOT in the set — and moves each one's full subtree. Selected descendants of a top-level node are absorbed (they ride along inside their ancestor's subtree, not separately extracted). Cross-tree multi-drag still moves the single dragged node (the cross-tree payload only carries one node).
- **Multi-drag now chains subsequent moves 'after' the previously moved subtree** (was: subsequent moves landed as children of `dropNode` regardless of the requested position). Dropping selection {A, B, C} 'after D' now produces `[D, A, B, C]` as siblings (previously: `[D]` at root with A/B/C as children of D). 'before D' produces `[A, B, C, D]`. 'child of D' produces D with children `[A, B, C]`. Source order is preserved within the moved set.
- **Dragging a non-highlighted node now replaces the highlight with that single node before the drag begins**: Matches the Windows Explorer / macOS Finder convention where mousedown on an unselected item selects it. Previously, the prior highlight stayed visible (the `click` event never fired because the user dragged instead of releasing) while the drag silently carried only the single grabbed node — making it impossible to tell what would actually move. The replacement runs in `_onNodeDragStart` and fires `onHighlightChange` / mirrors to `selectedPaths` like a plain click. Skipped if the dragged node is already in the highlight set (multi-drag) or is not selectable.
- **Keyboard: Enter toggles focused highlight in multi mode (was: always expand/collapse)**. In single mode Enter is now a no-op (falls through to the host). Space falls back to expand/collapse when no checkboxes are shown, but toggles the focused node's checkbox when `shouldShowCheckboxes` is on.
- **Ctrl/Shift+click on a node no longer toggles expand/collapse**: The modifier-click gesture is reserved for highlight management (toggle / range). Previously, in the default `clickBehavior='expand-and-focus'` mode, modified clicks both updated the highlight set AND expanded/collapsed the row, which made it impossible to multi-select folders without their contents flickering open. Plain click still expands as before. Matches OS file explorer conventions.
- **Stylesheet ported from SCSS to pure CSS**: `src/lib/styles/main.scss` (1095 lines, one file) split into eleven partials under `src/lib/styles/` (`_variables.css`, `_base.css`, `_node.css`, `_toggle-icons.css`, `_checkbox.css`, `_states.css`, `_drag-drop.css`, `_drop-zones.css`, `_context-menu.css`, `_debug.css`, `_loading.css`) plus a `main.css` entry point that chains them via CSS `@import`. SCSS `@mixin` constructs replaced with shared base-class boilerplate. Build now uses `lightningcss-cli` (one devDep) to bundle the imports into `dist/styles.css`; `sass` removed from devDependencies. Pattern matches the file layout in `@keenmate/web-multiselect` and `@keenmate/web-daterangepicker`.
- **`--ltree-rem` base sizing unit**: New CSS variable (default `10px`) drives every dimension via `calc(N * var(--ltree-rem))` — font sizes, paddings, margins, widths, radii, spinner size, etc. Set `--ltree-rem` once to scale the whole component proportionally (e.g., `--ltree-rem: 12px` for 20% larger). Set it to `1rem` to scale with document font-size (Pure Admin pattern). Default rendering is visually identical to the previous absolute-px output. Hairline borders (`1.5px` checkbox, `3px` glow) and animation timings stay absolute. Matches the `--ms-rem` / `--drp-rem` pattern in the sibling packages.
- **`component-variables.manifest.json` published at the package root**: Mirrors the schema used by `@keenmate/web-multiselect` and `@keenmate/web-daterangepicker`. Lists every `--base-*` token the component reads (with `required: true/false` flags) and every `--ltree-*` variable the component publishes (categorized: `color`, `sizing`, `spacing`, `border`, `surface`, `typography`, `state`, `drop-zone`, `context-menu`, `icon`, `animation`). Intended for IDE auto-completion, Storybook integration, and theme-designer tooling. Exported via the `./component-variables.manifest.json` package entry.
- **Hover background follows `--ltree-primary` by default**: `--ltree-node-hover-bg` default changed from solid `#f8f9fa` to `color-mix(in srgb, var(--ltree-primary) 8%, transparent)`. Themes that set only `--ltree-primary` now get a matching hover tint automatically; the explicit `--base-hover-bg` token override still wins over the derived default. Visually similar to the previous gray at default primary `#0d6efd`.
- **`--ltree-checkbox-focus-ring` split into tunable parts**: `--ltree-checkbox-focus-ring-width` (default `2px`) and `--ltree-checkbox-focus-ring-color` (default `color-mix(--ltree-primary 25%)`) — the composed `--ltree-checkbox-focus-ring` shorthand still works and now references both. Set just one part to widen the ring or recolor it without redeclaring the full box-shadow.

### Breaking
- **Default `selectionMode = 'single'` changes click semantics for existing multi-select users**: Previously Ctrl/Shift+click always built a multi-highlight regardless of any prop. Now the default is single-select — to keep the old behaviour, opt in with `selectionMode='multi'`. Plain click + Arrow nav are unchanged.
- **`selectedPaths` becomes populated in no-checkbox trees** because highlight is mirrored into selection. Consumers reading `selectedPaths` from no-checkbox `<Tree>` instances will now see values that previously stayed empty. To keep the old empty-`selectedPaths` behaviour, render checkboxes (and ignore them with CSS) or keep your own derived "real selection" set.
- **`lastHighlightedPath` (private), `isHighlightAnchor` (public on `LTreeNode`), `.ltree-highlight-anchor` (CSS class), `--ltree-highlight-anchor-width` / `--ltree-highlight-anchor-color` (CSS vars), and the matching `component-variables.manifest.json` entries removed**: The focused node now serves as the anchor for Shift+range operations. Internal Shift+Arrow uses a hidden `_shiftCursor` field — consumers never see it.
- **`./styles.scss` package export removed.** Consumers using `import '@keenmate/svelte-treeview/styles.scss'` must switch to `import '@keenmate/svelte-treeview/styles.css'` (the canonical export, unchanged). For per-section theming, individual partials are now available under `./styles/_<section>.css`.
- **`--ltree-primary-rgb` / `--ltree-success-rgb` / `--ltree-danger-rgb` removed** (along with `--base-accent-color-rgb` / `--base-success-color-rgb` / `--base-danger-color-rgb` from the `--base-*` chain). Tinted variants are now derived from the parent color via `color-mix(in srgb, var(--ltree-x) N%, transparent)` — so setting `--ltree-primary: red` automatically tints the multi-select background, dragover background, drop placeholder, focus ring, scroll highlight, debug panel, and danger context-menu hover without needing a companion `-rgb` variable. Matches the `@keenmate/web-multiselect` pattern. Minimum browser baseline: Chrome 111 / Safari 16.4 / Firefox 113 (all from March-May 2023).
- **Indent scaling semantics**: `--ltree-node-indent-per-level` was previously `0.5rem` (document-relative — followed `html { font-size }`). It is now `calc(0.8 * var(--ltree-rem))` — same visual default (8 px), but scales with `--ltree-rem` instead of document `rem`. To restore the old document-relative behavior, set `--ltree-rem: 1rem`.
- **SCSS variable overrides (`$tree-*`, `$drop-*`, `$primary-*`) no longer supported.** Migrate to CSS custom properties at runtime: `--ltree-node-font-size: 16px` instead of `@use '@keenmate/svelte-treeview/styles.scss' with ($tree-node-font-size: 16px)`. The full variable surface is documented at `/examples/theming`.

### Fixed
- **Stale `dragOverNodeClass` highlights piling up across rows during drag**: Each `Node` tracked its own local `isDraggedOver` flag, toggled by the row's own `ondragover` / `ondragleave`. HTML5 `dragleave` is unreliable when crossing between sibling rows fast (it can fire with cursor coordinates still inside the leaving row's rect, or skip altogether when `dragenter` on the next row beats it) — so the dashed-green dragover highlight got stuck on rows the cursor had already left, leaking one stale highlight per missed leave. The class is now applied via direct `classList.add/remove` on the previous-and-new DOM nodes from a controller `$effect` that watches the centralized `hoveredNodeForDrop`, matching the existing touch-drag pattern. This guarantees exactly one highlighted row at a time and the cost stays O(1) per node-crossing regardless of tree size — no per-Node prop propagation. The dead per-node `isDraggedOver` state was removed.
- **`ltree-selected-brackets` invisible when checkboxes are enabled**: The adjacent-sibling rule that hides the `❯ ❮` pseudo-elements (because the checkbox already signals selection) left the class with zero visual effect — highlighted nodes looked identical to unhighlighted ones. The suppressed selector now also applies `font-weight: bold` and `color: var(--ltree-primary)` as a fallback so the highlight is always visible.
- **Independent checkbox mode auto-checking parents**: In `checkboxMode="independent"`, the post-toggle ancestor walk still ran and propagated `isSelected = true` up to parents when all descendants happened to be selected — making parent checkboxes auto-check themselves despite the "independent" promise. The walk is now gated to cascade mode only; independent mode leaves parents fully alone.
- **`Node.svelte` stale icon/highlight classes after `tree.update()`**: `expandIconClass`, `collapseIconClass`, `leafIconClass`, `highlightedNodeClass`, `focusedNodeClass`, `dragOverNodeClass`, and `isCopyAllowed` were destructured from the shared `NodeConfig` `$state` proxy as primitive snapshots, so once Node mounted they never updated. Replaced with `$derived(config.x)` so runtime updates (including the new icon-set radios in the theming demo) actually propagate.

## [5.0.0-rc08] - 2026-05-27

### Added
- **`{ silent: true }` option on highlight/selection methods**: `highlightNode`, `highlightNodes`, `clearHighlight`, `deselectAll` (and deprecated `selectNode`/`selectNodes`) now accept `{ silent: true }` to update state without firing `onNodeClick` / `onHighlightChange` / `onSelectionChange`. Intended for URL-restore flows (deep links loading form data from query params) where firing the change callback would re-trigger form loaders and clobber the data the URL just supplied. Silent mode also skips focusing the tree container so it doesn't steal focus from whatever the user is interacting with.
- **Array variants on expand/collapse methods**: `expandNodes`, `collapseNodes`, `expandAll`, and `collapseAll` now accept `string | string[]`. Single emit per call regardless of array length.
- **`{ exclusive: true }` option on `expandNodes` and `expandAll`**: Opens the target path(s) and collapses anything currently expanded that isn't on the union-of-spines (and, for `expandAll`, not under a target subtree). Equivalent to `collapseAll() + expandNodes(path)` but in a single pass with one emit — downstream listeners (transition animations, URL sync, virtualized renderers) don't see the intermediate fully-collapsed state. Non-collapsible nodes (`isCollapsible === false`) are never touched.
- **`{ noEmit: true }` option on all four expand/collapse methods**: Skips the change emit, enabling batching multiple operations and emitting once at the end via `tree.refresh()`.
- **`/examples/silent-highlight` demo page**: URL-restore scenario with loud vs. silent toggle showing how form data is preserved in silent mode.
- **`/examples/expand-collapse` demo page**: Demonstrates array variants and exclusive focus mode.

## [5.0.0-rc07] - 2026-05-23

### Added
- **`isSelectedMember` prop**: Data field name that seeds `node.isSelected` at `insertArray` time. The controller walks the tree after insert and pre-populates the bindable `selectedPaths` Set with every path where the field is truthy — independent of `isSelectableMember`, so non-selectable nodes can still ship checked.
- **`isSelectableMember` prop now publicly wired**: Previously declared on the core types but not exposed through `Tree.svelte`'s prop/update interface. Now end-to-end usable. Controls whether a node renders a checkbox and carries the `ltree-clickable` class.

### Fixed
- **Filter race with async indexing**: A `bind:searchText` change that landed while the FlexSearch index was still being built (via `requestIdleCallback` batches) saw an empty index, hid the entire tree, and never recovered — no mechanism re-applied the filter once indexing completed. `filterNodes` now remembers the active query and the indexer's `onComplete` callback re-runs it, so the visible filter catches up automatically regardless of `indexerBatchSize`, dataset size, or how fast the user types.

## [5.0.0-rc06] - 2026-03-31

### Added
- **`shouldShowCheckboxes` prop**: Renders a checkbox before each selectable node with custom styling and indeterminate support.
- **`checkboxMode` prop** (`'independent'` | `'cascade'`): Controls whether checking a parent cascades to all descendants. Indeterminate state shown when partial.
- **`beforeCheckboxToggleCallback` interceptor**: Cancel or override checkbox toggles.
- **Three-level selection model**: Separated into `focusedNode` (single node, click/arrows), `highlightedPaths` (multi-select, Ctrl/Shift+click), and `selectedPaths` (checkbox data state). Highlight and checkbox state are independent — build a highlight selection, then check/uncheck all highlighted nodes with one checkbox click.
- **`onHighlightChange` event**: Fires when highlighted paths change (Ctrl+click, Shift+click, etc.).
- **Bulk checkbox via highlight**: When multiple nodes are highlighted and a checkbox in the highlight is clicked, all highlighted nodes toggle together.
- **Shift+Arrow/Home/End keyboard highlight**: Shift+ArrowDown/Up extends highlight range by one sibling, Shift+Home/End extends to first/last visible node.
- **PageUp/PageDown navigation**: Jumps 10 visible nodes forward/back. Shift+PageUp/PageDown extends highlight by 10 nodes.
- **`ltree-selected-highlight` CSS class**: Explorer-style blue background highlight. Customizable via `--ltree-highlight-bg` and `--ltree-highlight-color`.
- **Interaction example page** (`/examples/interaction`): Interactive demos for click behavior, checkboxes, multi-select, and keyboard navigation. All settings persisted to localStorage.

### Fixed
- **Keyboard navigation not working after node click**: Clicking a node now auto-focuses the tree container, so arrow keys work immediately without having to click the container separately.
- **Svelte proxy equality warning on checkbox toggle**: `_setFocusedNode` now compares by path instead of object identity to avoid `state_proxy_equality_mismatch`.

### Breaking
- **`selectedNode` → `focusedNode`**: Renamed prop and bindable. The single focused node (last clicked / arrow-keyed to).
- **`selectedPaths` repurposed**: Now represents checkbox-only data state. For click/highlight multi-select, use `highlightedPaths`.
- **`highlightedPaths` (new)**: Replaces old `selectedPaths` for Ctrl+click / Shift+click UI highlight.
- **`selectedNodeClass` → `highlightedNodeClass`**: CSS class applied to highlighted nodes.
- **`focusedNodeClass` (new)**: CSS class applied to the single focused node.
- **`onSelectionChange` repurposed**: Now fires on checkbox selection changes only. Use `onHighlightChange` for highlight changes.
- **`selectNode()` / `selectNodes()` deprecated**: Use `highlightNode()` / `highlightNodes()` instead.

## [5.0.0-rc05] - 2026-03-26

### Added
- **`clickBehavior` prop** (`'select'` | `'expand'` | `'expand-and-focus'`, default `'expand-and-focus'`): Controls what happens on node click. Replaces the boolean `shouldToggleOnNodeClick` prop. Matches canvas package's `ClickBehavior` type.

### Breaking
- **`shouldToggleOnNodeClick` removed**: Replace `shouldToggleOnNodeClick={true}` with `clickBehavior="expand-and-focus"` (default) and `shouldToggleOnNodeClick={false}` with `clickBehavior="select"`.

## [5.0.0-rc04] - 2026-03-12

### Added
- **`TreeNavigation<T>` interface**: Pluggable keyboard navigation per renderer. Each renderer (HTML, Canvas) provides its own spatial implementation. Users can override individual methods via `TreeNavigationOverrides<T>`.
- **Bulk subtree operations**: `insertBranch(parentPath, nodes)`, `replaceBranch(path, nodes)`, `deleteBranch(path)` on TreeController — perform subtree-level add/replace/remove with a single tree emission.
- **Clipboard API on TreeController**: `copyNodes(paths?)`, `cutNodes(paths?)`, `pasteNodes(targetPath, position, options?)`, `cancelCut()`, `hasClipboard()`, `getClipboardOperation()`. Cut nodes are dimmed via `cutPaths` set. Supports `shouldAutoHandlePaste` (default) and manual mode for server-driven workflows.
- **Branch-operations example** (`/examples/branch-operations`): Server-simulated cut/paste workflow demonstrating `deleteBranch` + `insertBranch` with clipboard integration.

### Fixed
- **`.ltree-container` missing `outline: none`**: Container div now suppresses browser focus outline.

## [5.0.0-rc03] - 2026-03-08

### Added
- **Multi-select**: Ctrl+click (Cmd on Mac) toggles individual nodes in/out of selection. Shift+click selects a range from the last-clicked anchor to the current node. Plain click clears selection and selects one node.
- **`selectedPaths` bindable prop**: `Set<string>` of all selected node paths. Two-way binding for external control.
- **`rangeSelectionMode` prop**: `'visual'` (default) selects only visible/expanded nodes between anchor and target; `'logical'` selects all nodes in depth-first tree order including collapsed children.
- **`onSelectionChanged` event**: `(paths: Set<string>, nodes: LTreeNode<T>[]) => void` fires when selection changes.
- **`contextMenuCallback` 3rd parameter**: Now receives `selectedNodes?: LTreeNode<T>[]` — enables selection-aware context menus.
- **Public multi-select API on TreeController**: `selectNode(path, mode)`, `selectNodes(paths)`, `deselectAll()`, `getSelectedNodes()`, `isNodeSelected(path)`.
- **`SelectionModifiers` type export**: `{ ctrl: boolean; shift: boolean }` for modifier-aware click handling.
- **`.ltree-multi-selected` CSS class**: Styling for nodes in a multi-selection.
- **Unified Context Menu types** (`ContextMenuItem`, `ContextMenuDivider`, `ContextMenuEntry`): Shared type system across svelte-treeview and canvas-tree. Breaking change from old API: `title` → `label`, `callback` → `onclick`, `isDivider` flag replaced by separate `ContextMenuDivider` type with `divider: true` discriminator.
  - **Named dividers**: `{ divider: true, label: 'Section' }` renders as `──── Section ────`
  - **Keyboard shortcuts**: `shortcut` field renders right-aligned hint and activates on keypress when menu is open
  - **Submenus**: `children: ContextMenuEntry[]` opens nested menu on hover
  - **Visibility control**: `isVisible: false` hides items in callback approach (snippet approach uses `{#if}`)
  - **Flexible styling**: `className` replaces dedicated `danger` boolean — use `className="danger"` or any custom class
  - **Async onclick**: `onclick` supports `Promise<void>` return with try/catch error handling
- **`ContextMenuItemC` / `ContextMenuDividerC` Svelte components**: Declarative context menu building inside the `contextMenu` snippet. Supports nested children slot for submenus.
- **Context menu keyboard shortcuts**: When context menu is open, pressing a shortcut key (e.g. `C`, `Shift+N`, `F2`) triggers the matching item's `onclick`. Supports modifier keys (Ctrl, Shift, Alt). Escape closes the menu.
- **`isAccordionExpand` prop**: Per-parent accordion behavior — expanding a node automatically collapses its siblings (children of the same parent). Opt-in via `isAccordionExpand={true}`. Respects `isCollapsibleMember`/`getIsCollapsibleCallback` — non-collapsible siblings are not force-collapsed. Programmatic methods (`expandAll`, `expandNodes`) remain unconstrained.
- **`toggleIconMode` prop** (`'rotate'` | `'swap'`, default `'rotate'`): Controls how expand/collapse icons behave. `'rotate'` mode (new default) always uses `expandIconClass` (▶) and rotates it 90° via CSS when expanded — smooth animated transition. `'swap'` mode switches between `expandIconClass` (▶) and `collapseIconClass` (▼) classes (previous behavior). Ported from `@keenmate/web-treeview`.

### Fixed
- **Expand/collapse icon not updating in flat rendering mode**: `toggleExpanded()` now bumps `node._rev` so the flat-mode `{#each}` key changes and Svelte re-renders the node with the correct icon state.
- **`.expanded` CSS transform was a no-op**: `.ltree-toggle-icon.expanded` had `rotate(0deg)` (no effect). Fixed to `rotate(90deg)` for the new `rotate` toggle icon mode.

## [5.0.0-rc02] - 2026-03-05

### Architecture (Breaking)
- **Core/Renderer split**: Tree logic (`TreeController`) fully separated from rendering. `Tree.svelte` is now a thin wrapper delegating to `TreeController`. New `TreeProvider` component enables custom renderers (Canvas, WebGL, SVG) on the same core.
- **Drop position naming**: `'above'`/`'below'` renamed to `'before'`/`'after'` throughout (`DropPosition` type, CSS classes, events). `'child'` unchanged.
- **Canvas rendering extracted**: Canvas-based rendering (`CanvasTree`, layouts, themes) moved to separate package `@keenmate/svelte-treeview-canvas`.

### Added
- **Render mode switch for examples**: Shared `RenderModeSwitch` component across all example pages. Three-button segmented control (Recursive / Progressive / Virtual) with localStorage persistence. All example `<Tree>` instances receive mode props via `{...getTreeProps()}`.
- **Virtual scroll mode** (`isVirtualScrollEnabled`, `virtualRowHeight`, `virtualOverscan`, `virtualContainerHeight`): Only renders visible nodes + overscan rows in a fixed-height scrollable container. Enables smooth scrolling through trees with 50,000+ nodes while maintaining ~50 DOM nodes. rAF-throttled scroll handler, auto-measures row height if not explicitly set.
- **Virtual scroll `scrollToPath`**: Index-based scrolling that centers the target node in the viewport, waits for rAF-throttled scroll + re-render, applies highlight with retry logic.
- **Search navigation UX**: Filter/search mode toggle on the search example page. Filter mode hides non-matching nodes, search mode keeps tree visible and navigates to highlighted results. Includes result counter, prev/next chevron buttons, Enter/Shift+Enter keyboard navigation (round-robin), Escape to clear.
- **CSS zone auto-expand**: Floating drop zones auto-expand when positions are hidden (via `allowedDropPositions`). Uses `:not(:has())` CSS rules for "around", "above", "below" layouts.
- **Unified flat rendering indentation**: Both flat and recursive modes use `--tree-node-indent-per-level` CSS variable. Added `flatGap` logic for parent-to-first-child gap matching.
- **`overscroll-behavior: contain`** on `.ltree-virtual-scroll` container.
- **`isCollapsibleMember` / `getIsCollapsibleCallback`**: Per-node collapsibility control.
- **`getIsDraggableCallback`**: Dynamic per-node draggability.
- **`applyChanges()` batch method**: Apply multiple tree edits in a single operation.
- **`_rev` change tracking** on nodes for efficient keyed rendering.

### Fixed
- **Floating drop zones clipped by scrollable containers**: Moved floating drop zone rendering from `Node.svelte` (absolute positioning inside each node) to `Tree.svelte` (fixed positioning at tree level with `z-index: 10000`). Zones now escape `overflow: hidden` containers. Handler methods (`isFloatingPositionAllowed`, `handleFloatingZoneDragOver`, `handleFloatingZoneDragLeave`, `handleFloatingZoneDrop`) added to `TreeController`.
- **Glow and floating drop zones showing simultaneously**: In flat rendering mode, `dropZoneMode` destructured from `NodeConfig` context was a stale snapshot (nodes aren't recreated). Changed to `$derived(config.dropZoneMode)` so it reads through the reactive proxy on each evaluation.
- **"After" drop position placing node at end instead of between siblings**: `moveNode` and `addNode` converted root nodes' `parentPath` from `''` to `null` via `|| null`, while `insertArray` used `getParentPath()` which returns `''`. This mismatch caused `sortCallback` to skip the `sortOrder` comparison (`'' !== null` → entered parentPath branch → returned 0), preserving insertion order instead of respecting sort order.
- **Empty tree drop placeholder ignoring `dragDropMode`**: `handleEmptyTreeDragOver/Drop/TouchEnd` now check `dragDropMode !== 'none'` before activating the drop placeholder.
- **`treeId` not synced on prop changes**: Added `$effect` in `Tree.svelte` to sync `treeId` prop to controller after mount.
- **`dropZoneStart` not used in glow mode**: `calculateGlowPosition` now uses `dropZoneStart` to compute the child zone threshold instead of hardcoded `width/2`.
- **Sort order mismatch between recursive and flat modes**: `visibleFlatNodes` applied `sortCallback` during traversal while recursive mode relied on insertion-order `Object.values()`. Removed runtime sort from flat traversal to match recursive mode — both now use insertion-time sorting from `insertArray()`.
- **Critical `$state()` vs `$state.raw()` performance regression**: TreeController's `data` property deep-proxied user data, causing **5,500x slowdown** with 8,000+ nodes. Changed `data`, `selectedNode`, `insertResult`, `contextMenuNode`, `hoveredNodeForDrop`, `touchDragState`, `flatRenderedIds`, `flatRenderQueue` to `$state.raw()`.

### Changed
- **Custom Layout Example — Explicit Drop Zones**: Replaced invisible spatial detection with visible drop zone pills (Before / After / Child) on dendrograms.

## [4.7.2] - 2026-02-17

### Fixed
- **`bodyClass` prop not working** ([#24](https://github.com/keenmate/svelte-treeview/issues/24)): `class:bodyClass` was toggling a literal CSS class named `"bodyClass"` instead of applying the user's custom class value. Changed to `class={bodyClass}`.

## [4.7.1] - 2026-02-17

### Changed
- **Drag and Drop Disabled by Default**: `dragDropMode` now defaults to `'none'` instead of `'both'`
  - Most trees are read-only, so this is a safer default
  - To enable drag and drop, explicitly set `dragDropMode="both"` (or `"self"` / `"cross"`)

### Fixed
- Removed development `console.log` statements from `Tree.svelte` and `ltree.svelte.ts`

## [4.7.0] - 2026-02-11

### Added
- **Per-Node Drop Position Restrictions**: New feature to control which drop positions are allowed per node
  - `allowedDropPositionsMember` - Property name mapping for static data (e.g., from server)
  - `getAllowedDropPositionsCallback` - Callback for dynamic position logic based on node type
  - `DropPosition` type exported: `'above' | 'below' | 'child'`
  - Example use cases:
    - Trash folder: `['child']` only (can drop INTO, not above/below)
    - Files: `['above', 'below']` only (can't drop INTO a file)
    - Folders: `undefined` or `[]` (all positions allowed - default)
  - Works with both glow mode (snaps to nearest allowed position) and floating mode (only shows allowed zones)
  - Backwards compatible: `undefined`/empty array = all positions allowed

### Example Usage
```typescript
// Callback approach (dynamic logic)
function getAllowedDropPositionsCallback(node: LTreeNode<T>): DropPosition[] | null {
  if (node.data?.type === 'file') return ['above', 'below'];
  if (node.data?.type === 'trash') return ['child'];
  return undefined; // all positions allowed
}

// Member approach (server data)
const data = [
  { path: '1', name: 'Trash', allowedDropPositions: ['child'] },
  { path: '2', name: 'Document.pdf', allowedDropPositions: ['above', 'below'] },
  { path: '3', name: 'Projects' }, // all positions (default)
];
```

## [4.6.0] - 2026-02-11

### Added
- **Flat Rendering Mode**: New `isFlatRenderingEnabled` prop (default: `true`) for significantly faster rendering
  - Renders all visible nodes in a single `{#each}` loop instead of recursive components
  - Initial render ~12x faster (300ms → 25ms for 5500 nodes)
  - Progressive rendering batches initial load to prevent UI freeze
  - Documentation: `docs/FLAT_MODE_PERFORMANCE.md`
- **Context-Based Node Configuration**: Moved stable callbacks and config to Svelte context
  - `NodeCallbacks<T>` interface for all event handlers (click, drag, drop, touch)
  - `NodeConfig` interface for stable configuration (icons, classes, drop zone settings)
  - Eliminates inline arrow function re-renders (5500 nodes no longer re-evaluate on array changes)
  - Exported types: `NodeCallbacks`, `NodeConfig` from package index
- **Async beforeDropCallback**: `beforeDropCallback` now supports async/Promise return values
  - Enables showing confirmation dialogs before completing a drop
  - Can await user input to decide whether to cancel, proceed, or modify the drop
  - Example: `async (dropNode, draggedNode, position) => { return await showDialog(); }`

### Enhanced
- **Exponential Batch Sizing**: Progressive rendering now uses exponential batching (20 → 40 → 80 → 160...)
  - First batch (20 nodes) renders instantly for immediate visual feedback
  - Batch size doubles each frame up to `maxBatchSize` (default 500)
  - New props: `initialBatchSize` (default 20), `maxBatchSize` (default 500)
  - Replaces fixed `renderBatchSize` prop
  - Expand/collapse on large trees (>1000 nodes): Immediate add to minimize diffs
- **Tree Editor Example**: Enhanced with async drop validation dialog
  - Demonstrates async `beforeDropCallback` with native confirm dialog
  - Shows warning when drop position is modified

### Fixed
- **Scroll Highlight Stacking**: Fixed multiple nodes staying highlighted when rapidly clicking prev/next
  - Previous highlight now immediately cleared when navigating to new node
  - Timeout properly cancelled to prevent stale highlight removal
- **Flat Mode Node Updates After Move**: Fixed nodes not re-rendering after `moveNode()` in flat mode
  - Keyed each now uses `node.id + path + hasChildren` to detect moved nodes
  - Moved nodes now correctly update their indentation level
  - Parent nodes correctly update toggle icon when children are moved away

### Changed
- **Default Rendering Mode**: `isFlatRenderingEnabled` now defaults to `true` (was `false`)
- **Default Progressive Render**: `isProgressiveRender` now defaults to `true` (was `false`)

## [4.5.0] - 2026-02-09

### Added
- **Drop Zone Layout Configuration**: New props to customize drop zone appearance and positioning
  - `dropZoneLayout` - Controls zone arrangement with 5 layout options:
    - `'around'` (default) - Above zone on top, Below/Child zones on bottom
    - `'above'` - All 3 zones in a horizontal row above the node
    - `'below'` - All 3 zones in a horizontal row below the node
    - `'wave'` - Zones stacked vertically (above/child/below) with fixed width
    - `'wave2'` - Diagonal wave pattern with Above/Below offset 7% to the left
  - `dropZoneStart` - Number (0-100) controlling where zones start horizontally (default: 33%)
  - `dropZoneMaxWidth` - Max width in pixels for wave layouts (default: 120px)
- **New TypeScript Type**: `DropZoneLayout` type exported from `types.ts`
- **Mobile Touch Drag and Drop**: Full touch support for drag and drop on mobile devices
  - Long-press (300ms) to initiate drag - distinguishes from tap and scroll
  - Visual ghost element follows finger during drag showing the dragged node
  - Drop target highlighting using existing `dragOverNodeClass` prop
  - Haptic feedback via `navigator.vibrate()` when drag starts (on supported devices)
  - Automatic cancellation if finger moves >10px before long-press completes (allows normal scrolling)
  - Works alongside existing desktop HTML5 drag and drop - same `onNodeDrop` callback for both
- **Drop Placeholder for Empty Trees**: When dragging nodes to an empty tree, a drop zone placeholder appears
  - Shows visual drop target in empty trees during drag operations
  - Works with both desktop (HTML5 DnD) and touch drag
  - Customizable via `dropPlaceholder` snippet prop for custom content
  - `onNodeDrop` callback receives `null` as `dropNode` for root-level drops into empty trees
- **Drop Position Indicators**: Visual indicators showing exactly where dropped items will be placed
  - Three drop positions per node: `'above'` (sibling before), `'child'` (as child), `'below'` (sibling after)
  - Absolutely positioned indicators on right half of node to prevent layout shifts
  - Position calculated from mouse Y: top 25% = above, middle 50% = child, bottom 25% = below
  - New CSS classes: `.ltree-drop-indicators`, `.ltree-drop-above`, `.ltree-drop-child`, `.ltree-drop-below`
- **Root Drop Zone**: Drop zone that appears at bottom of non-empty trees during drag
  - Allows dropping items as root-level nodes in trees that already have content
  - New CSS class: `.ltree-root-drop-zone`
- **Drag Drop Mode Control**: New `dragDropMode` prop to control allowed drag operations
  - `'none'` - Drag and drop disabled
  - `'self'` - Only within same tree
  - `'cross'` - Only between different trees
  - `'both'` - Both self and cross-tree (default)
- **Sibling Order Support**: New `orderMember` prop for explicit sibling ordering
  - Specifies which field in user data contains the sort order value
  - Used by default sort to order siblings within the same parent
  - Required for proper above/below positioning in drag-drop tree editors
  - Example: `orderMember="sortOrder"` with data like `{ path: '1.1', name: 'A', sortOrder: 10 }`
- **Tree Editor Helper Methods**: New methods for building tree editors
  - `getChildren(parentPath)` - Get direct children of a node
  - `getSiblings(path)` - Get all siblings of a node (including itself)
  - `getNodeByPath(path)` - Get a node by its path
  - `refreshSiblings(parentPath)` - Re-sort children of a parent using orderMember
  - `refreshNode(path)` - Trigger re-render for a specific node
- **Tree Editor Mutation Methods**: New methods for modifying tree structure
  - `addNode(parentPath, data, pathSegment?)` - Add a new node to the tree
  - `moveNode(sourcePath, targetPath, position)` - Move a node with full subtree to a new location
    - Supports 'above', 'below', and 'child' positions
    - Automatically updates paths of all descendants
    - Calculates order values when orderMember is set
  - `removeNode(path, includeDescendants?)` - Remove a node from the tree
- **Example Pages**: New `/examples` route with interactive demos (same look-and-feel as web-multiselect)
  - Landing page with feature cards linking to 7 example sections
  - Basic Examples: tree rendering, expand level control, scroll to path, programmatic expand/collapse
  - Drag & Drop: two-tree drag demo, touch drag instructions, drop placeholder customization
  - Context Menu: callback-based menus, dynamic items, icons, disabled states, dividers
  - Search & Filter: live filtering with `searchText`, `searchNodes()` query method
  - Theming: CSS variable reference, theme examples (default, purple, dark, green)
  - Data Structures: path-based hierarchy, custom separators, insert result validation
  - Tree Editor: add/move/remove nodes with drag-drop and orderMember support
- **Drop Indicator Arrows**: Visual arrow indicators for glow-mode drop zones
  - Arrows positioned at 66% of row width, centered vertically
  - Uses Lucide SVG icons as data URIs: `arrow-big-up`, `arrow-big-down`, `arrow-big-right-dash`
  - Child arrow rotated 45° for diagonal pointing effect
  - Fully customizable via SCSS variables
- **Ctrl+Drag Copy Operation**: Full support for copying nodes via Ctrl+drag
  - `isCopyAllowed` prop enables Ctrl+drag to copy instead of move
  - `shouldAutoHandleCopy` prop (default: true) controls whether Tree auto-handles same-tree copies
    - `true`: Tree creates copy with generated ID (`{id}_copy_{timestamp}`) - good for batch/offline mode
    - `false`: User callback handles copy (for DB/API integration) - good for online/live mode
  - Copy operations respect drop position (above/below/child) just like moves
  - Visual feedback: `.ltree-drop-copy` class applied during copy operations
- **Position Support for copyNodeWithDescendants**: Enhanced copy method now supports sibling positioning
  - New optional parameters: `siblingPath` and `position` ('above' | 'below')
  - Copies can be placed at specific positions relative to siblings
  - Uses same `orderMember` logic as `moveNode` for consistent ordering
- **Logging Infrastructure**: Categorized logging using vendored loglevel library
  - Six log categories: `LTREE:INIT`, `LTREE:DATA`, `LTREE:RENDER`, `LTREE:INDEX`, `LTREE:DRAG`, `LTREE:UI`
  - Color-coded console output with timestamps for easy debugging
  - Disabled by default (silent mode) for production
  - Exported utilities: `enableLogging()`, `disableLogging()`, `setLogLevel()`, `setCategoryLevel()`
  - UI logging: node clicks, expand/collapse, selection changes, context menu
  - Drag logging: drag start/end, drop operations, touch drag events
  - Render logging: progressive rendering frame stats
  - Index logging: async search indexing progress
  - New `/dev/logging` demo page for testing log levels and categories
- **Performance Logging**: Dedicated performance measurement utilities
  - Measures key operations: `insertArray` (conversion/sort/insert phases), `filterNodes`, `expandAll`, `collapseAll`
  - Output includes duration, item count, per-item time, and items/sec throughput
  - Summary view showing breakdown by phase with percentages
  - Configurable threshold to only log operations slower than X ms
  - Exported utilities: `enablePerfLogging()`, `disablePerfLogging()`, `setPerfThreshold(ms)`
  - Browser console access: `window.components['svelte-treeview'].perf.enable()`
  - Purple color-coded output for easy identification
- **Global Runtime API**: `window.components['svelte-treeview']` for browser console access
  - `config` - Package info (name, version, author, license, repository, homepage) read from package.json at build time
  - `version()` - Returns current version string
  - `logging.enableLogging()` / `logging.disableLogging()` - Toggle all logging
  - `logging.setLogLevel(level)` - Set level for all categories
  - `logging.setCategoryLevel(category, level)` - Set level for specific category
  - `logging.getCategories()` - List available log categories
- **Container-Scoped Scrolling**: New `containerScroll` option for `scrollToPath()`
  - `scrollToPath(path, { containerScroll: true })` scrolls only within the nearest scrollable ancestor
  - Prevents page-level scrolling when tree is inside a scrollable container
  - Automatically finds the scrollable parent element (overflow: auto/scroll)
  - Useful for search result navigation without disrupting page position

### Enhanced
- **Drop Zone Styling**: Improved visual feedback during drag operations
  - Semi-transparent zones (0.25 opacity) that become solid (0.85) when hovered
  - Modern pastel color palette: sage green for Above, peach/coral for Below, lavender for Child
  - Interactive controls in `/examples/drag-drop` to test all layout configurations
- **Drop Zone SCSS Variables**: Full customization of drop zone appearance via SCSS variables
  - `$drop-zone-border-radius` - Border radius for all zones (default: 0)
  - Per-zone variables for backgrounds, colors, and shadows in both inactive and active states:
    - Above: `$drop-zone-above-bg`, `$drop-zone-above-color`, `$drop-zone-above-active-bg`, `$drop-zone-above-active-color`, `$drop-zone-above-active-shadow`
    - Below: `$drop-zone-below-bg`, `$drop-zone-below-color`, `$drop-zone-below-active-bg`, `$drop-zone-below-active-color`, `$drop-zone-below-active-shadow`
    - Child: `$drop-zone-child-bg`, `$drop-zone-child-color`, `$drop-zone-child-active-bg`, `$drop-zone-child-active-color`, `$drop-zone-child-active-shadow`
- **Drop Zone Positioning**: Moved drop zones from inside `.ltree-node-content` to `.ltree-node-row` level
  - Eliminates padding-related gaps that made zones hard to reach
  - More predictable positioning relative to the full row width
- **Wave2 Layout Overlap**: Added 10% overlap for Above/Below zones in wave2 layout
  - Ensures first node's Above zone and last node's Below zone are always reachable
  - Child zone shrunk to 80% height to accommodate overlap without zone collision
- **dropZoneStart Flexibility**: Now accepts both number (percentage) and string (any CSS value)
  - Number: treated as percentage (e.g., `33` → `33%`)
  - String: used as-is (e.g., `"33%"`, `"50px"`, `"3rem"`)
- **Touch UX**: Added CSS properties to prevent text selection during touch drag
  - `-webkit-user-select: none` and `-webkit-touch-callout: none` on node content
- **Ghost Element Styling**: New `.ltree-touch-ghost` CSS class with customizable CSS variables
  - `--tree-ghost-bg`: Background color (default: rgba(59, 130, 246, 0.9))
  - `--tree-ghost-color`: Text color (default: white)
- **Drop Placeholder Styling**: New `.ltree-drop-placeholder` and `.ltree-drop-placeholder-content` CSS classes
- **Drop Indicator Arrow SCSS Variables**: Full customization of arrow indicators via SCSS variables
  - `$drop-arrow-above`, `$drop-arrow-below`, `$drop-arrow-child` - SVG data URIs for each direction
  - `$drop-arrow-size` - Arrow size (default: 24px)
  - `$drop-arrow-position` - Horizontal position within row (default: 66%)
  - `$drop-arrow-above-rotation`, `$drop-arrow-below-rotation`, `$drop-arrow-child-rotation` - Rotation angles
- **Search Example Page Redesign**: Merged filter and search cards into unified search experience
  - Single search input with live filtering and result navigation
  - Prev/Next buttons to traverse search results with wrap-around
  - Result counter showing "X of Y" position indicator
  - Keyboard navigation: Enter = next result, Shift+Enter = previous
  - Clickable result list with active item highlighting
  - Auto-scroll to first result when searching

### Fixed
- **Empty Tree Drop Placeholder**: Fixed drop placeholder not appearing when dragging to empty trees
  - Added missing `ondragenter` handler to empty state divs
  - Added `min-height: 60px` to `.ltree-empty-state` to ensure drop target is always reachable
- **Drag-Drop Demo ID/Path Mismatch**: Fixed bug where second node drop to first node didn't work on first try
  - Root cause: `nextId++` post-increment caused id and path to use different values
  - Fixed by extracting `const itemId = nextId++` before using in object properties
- **Tree Data Reset**: Fixed `insertArray` not clearing existing tree data when called with new/empty data
  - Previously, setting `data = []` would not clear the tree - existing nodes remained visible
  - Now `insertArray` properly resets root children, nodeCount, and maxLevel before inserting
- **Example Pages Data Insertion**: Added `isSorted={true}` to all example page Tree components
  - Prevents "Could not find parent node" errors caused by `sortCallback` sorting data before insertion
  - When `sortCallback` alphabetizes data, children could be inserted before parents (e.g., "AuthService" before "Services")
  - `isSorted={true}` tells the tree to skip pre-sorting and only use `sortCallback` for display ordering
- **Search Example Async Index**: Added note explaining that search index is built asynchronously
  - Added Enter key support for better UX when retrying searches
  - Users are now informed to wait a moment if no results appear immediately after page load
- **Search Example Reactivity**: Made "Search Nodes (Query)" input reactive
  - Added `$effect` to automatically trigger search when input changes
- **Glow Mode Border Radius**: Fixed border-radius appearing on glow drop indicators during drag
  - Changed `$tree-node-content-border-radius` default from `4px` to `0`
- **Search Example Documentation**: Fixed incorrect prop name in search configuration table
  - Changed `searchValueCallback` → `getSearchValueCallback` (correct prop name)
  - Fixed callback signature from `(item: T) => string` to `(node: LTreeNode<T>) => string`
- **LTreeNode Type Export**: Added `LTreeNode` re-export from `types.ts`
  - Fixes import errors when using `import type { LTreeNode } from '$lib/ltree/types'`
- **Search Example Endless Loop**: Fixed `$effect` causing infinite loop on search
  - Used Svelte's `untrack()` to prevent reactive state updates from re-triggering the effect
  - Effect now only reacts to `searchText` changes, not internal state mutations
- **Search Example Container Scroll**: Fixed prev/next navigation scrolling the entire page
  - Now uses `scrollToPath(path, { containerScroll: true })` for container-scoped scrolling
- **Critical Performance Bug in insertArray**: Fixed O(n²) algorithm causing 85+ second load times
  - Progressive render check was iterating all remaining nodes for every node at expandLevel
  - With 17,000 nodes this caused ~145 million iterations instead of ~34,000
  - Fix: Pre-compute last expandLevel index once, then use simple index comparison
  - Result: Load time reduced from 85+ seconds to under 1 second
- **Global API Constants**: Fixed `__PACKAGE_NAME__ is not defined` error when using library in other projects
  - Vite `define` constants only work during dev, not when library is built with `svelte-package`
  - Added `scripts/generate-constants.js` to bake package.json values into `constants.generated.ts`

### Important - Svelte 5 Performance

**Use `$state.raw()` for large datasets passed to Tree component**

When passing large arrays (1000+ items) to the Tree component, use `$state.raw()` instead of `$state()` to avoid severe performance degradation:

```typescript
// SLOW - Svelte deeply proxies all 8000+ objects, causing 5000x slowdown
let treeNodes = $state<TreeNode[]>([])
treeNodes = response.data  // Each item becomes a Proxy

// FAST - Array is reactive but items remain plain objects
let treeNodes = $state.raw<TreeNode[]>([])
treeNodes = response.data  // Items stay as plain objects
```

**Why this matters:**
- `$state()` creates deep proxies - every nested object becomes a Proxy
- Tree's `insertArray()` accesses multiple properties on each data item
- With 8000 items × ~10 property accesses = 80,000 proxy operations
- Proxy overhead: ~2.2ms per item vs ~0.0004ms for plain objects (5,500x slower)

**Symptoms of this issue:**
- Tree takes 15-90+ seconds to render with thousands of items
- Console shows `[Violation] 'message' handler took XXXXms`
- Same data loads instantly in isolated test environment

**The fix does NOT affect reactivity** - changes to `treeNodes` array itself still trigger updates. Only the individual items inside lose deep reactivity, which Tree doesn't need.
  - Build now runs `npm run generate-constants` before `svelte-package`
- **Glow Mode Border Radius**: Added `!important` to `border-radius: 0` on glow classes to ensure override
  - Removed `border-radius: 4px !important` from `.ltree-dragover-glow` class
  - Removed `border-radius` from `.ltree-node-content` transition to prevent animation glitch
- **Glow Mode Drop Validation**: Fixed glow showing on invalid drop targets
  - When `dragDropMode='cross'` prevents drops, glow no longer appears on hover
  - Cleared `hoveredNodeForDrop` state when drop validation fails
  - Debug logging for drop rejection now gated behind `shouldDisplayDebugInformation`
- **Glow Mode Border Radius Transition**: Fixed double border artifact on node hover during drag
  - Added `border-radius` to transition property for smooth animation
  - Eliminates visual conflict between base rounded corners and glow's straight corners
- **Ctrl+Drag dropEffect Timing**: Fixed copy operation failing with `dropEffect: none`
  - Root cause: Node's `ondragover` read stale `dropOperation` prop before Tree updated it
  - Fix: Node now reads `event.ctrlKey` directly to calculate dropEffect immediately
  - Also added dropEffect confirmation in `ondrop` handlers for spec compliance
- **Missing isCopyAllowed Prop in Recursive Node**: Fixed `isCopyAllowed` not being passed to child nodes
  - Caused Ctrl+drag to fail on non-root nodes since they defaulted to `isCopyAllowed=false`
  - Added `{isCopyAllowed}` to recursive Node component call

### Changed
- **BREAKING: onNodeDrop Signature**: Callback signature updated to include drop position
  - Before: `onNodeDrop?: (dropNode, draggedNode, event) => void`
  - After: `onNodeDrop?: (dropNode, draggedNode, position, event) => void`
  - `position` is `'above'`, `'below'`, or `'child'` indicating where item should be placed
  - `dropNode` can be `null` when dropping into empty tree or root drop zone

## [4.4.0] - 2025-10-02

### Added
- **External Update Method**: New `update()` method for programmatic prop updates from vanilla JavaScript
  - Allows external code to update component props without Svelte reactivity
  - Accepts partial object with any Tree props (excluding snippets/templates)
  - Useful for HTML/JavaScript integration and dynamic configuration
  - Example: `tree.update({ searchText: 'query', expandLevel: 3, data: newData })`

### Fixed
- **Search Functionality**: Fixed search filtering in context-menu dev page
  - Added missing `searchValueMember="name"` prop to enable proper search indexing
  - Search now correctly filters nodes by name instead of filtering everything out

### Changed
- **Code Cleanup**: Renamed internal "trie" references to "tree" for consistency
  - Updated variable names in Tree.svelte, Node.svelte, and ltree-demo.ts
  - Removed "trie" from package.json keywords
  - Improved code readability and naming consistency throughout codebase

## [4.3.1] - 2025-09-25

### Enhanced
- **Async Callback Support**: Context menu callbacks now fully support async operations
  - Updated `callback: () => void | Promise<void>` signature in `ContextMenuItem` interface
  - Added automatic error handling for async callbacks with try/catch wrapper
  - Menu item clicks properly await async operations before completing
  - Errors in async callbacks are logged to console for debugging
- **Robust Error Handling**: Async callback failures don't break menu functionality
  - Failed async operations are caught and logged automatically
  - Developers can implement custom error handling within their callbacks
  - Menu stays open on errors, allowing users to retry actions
- **Enhanced Dev Examples**: Added comprehensive async callback demonstrations
  - Copy action with simulated network delay
  - New folder creation with error simulation (20% failure rate)
  - Database backup with long-running operation simulation
  - Shows patterns for success/failure handling and conditional menu closing

### Documentation
- **Async Patterns**: Examples showing proper async callback implementation
- **Error Handling**: Best practices for managing async operation failures
- **Menu Control**: Demonstrated conditional closing based on operation success/failure

## [4.3.0] - 2025-09-25

### Added
- **Enhanced Context Menu Control**: Context menu callback now receives `closeMenuCallback` parameter for programmatic menu control
  - `contextMenuCallback?: (node: LTreeNode<T>, closeMenuCallback: () => void) => ContextMenuItem[]`
  - Developers can now control when/if context menu closes after menu item actions
  - Enables conditional closing patterns (e.g., don't close on cancel, only on success)
  - Public `closeContextMenu()` method exported for external control
- **Context Menu Item Styling**: New `className?: string` property in `ContextMenuItem` interface
  - Apply custom CSS classes to individual menu items for styling
  - Supports multiple classes (space-separated strings)
  - Example: `className: 'text-danger fw-bold'` for destructive actions
- **Enhanced Dev Examples**: Updated context menu examples to demonstrate new features
  - Conditional menu closing patterns for different action types
  - CSS class styling demonstrations with Bootstrap classes
  - Improved UX patterns showing when to close vs keep menu open

### Enhanced
- **Flexible Menu Behavior**: Context menu now supports various interaction patterns
  - Immediate close after action completion
  - Conditional close based on user confirmation
  - Persistent menu for multi-step operations
  - Custom styling per menu item type

## [4.2.1] - 2025-09-24

### Enhanced
- **Debug Context Menu Positioning**: Improved debug context menu to position relative to tree element instead of viewport
  - Debug menu now appears 200px right and 100px down from each tree's top-left corner
  - Supports multiple trees on same page with individual positioning
  - Enhanced debug logging to include tree ID and calculated position coordinates
  - Better for CSS development when tree is not at top-left of viewport
- **Debug Context Menu Robustness**: Enhanced debug mode to work with single-node trees
  - Uses second node when available, falls back to first node for single-node trees
  - More flexible node selection for debug menu display
  - Improved reliability for development scenarios

### Fixed
- **Debug Mode State Management**: Fixed context menu interference between debug mode and normal right-click menus
  - Added `isDebugMenuActive` state tracking to prevent debug logic from hiding user-triggered menus
  - Normal right-click context menus now work properly when debug mode is disabled
  - Proper cleanup of debug state when switching between modes
- **Debug Mode Requirements**: Relaxed debug context menu requirements to support edge cases
  - Changed minimum tree length requirement from `> 1` to `> 0` for better compatibility
  - Debug mode now works with any non-empty tree structure

## [4.2.0] - 2025-09-24

### Added
- **Context Menu System**: Comprehensive context menu functionality with two implementation approaches
  - **Callback-based Context Menus**: New `contextMenuCallback` prop that accepts a function `(node: LTreeNode<T>) => ContextMenuItem[]`
  - **ContextMenuItem Interface**: New interface with `icon`, `title`, `isDisabled`, `callback`, and `isDivider` properties
  - **Position Offset Configuration**: New `contextMenuXOffset` (default: 8px) and `contextMenuYOffset` (default: 0px) props for cursor clearance
  - **Debug Mode**: New `shouldDisplayContextMenuInDebugMode` prop for persistent context menu display at fixed position (200px, 100px)
  - **Snippet-based Support**: Maintains backward compatibility with existing `{#snippet contextMenu(node, closeMenu)}` approach
- **Enhanced Context Menu UX**:
  - Auto-close on scroll events (mouse wheel, scrollbar, touch, programmatic)
  - Auto-close on outside clicks
  - Support for disabled menu items with visual feedback
  - Support for menu dividers for visual organization
  - Rich icon support for menu items
- **Development Tools**: New `/dev/context-menu` page with comprehensive examples
  - Basic file system context menu example with conditional actions
  - Advanced server management example with status-based and type-specific menus
  - Real-time offset configuration testing
  - Interactive demonstration of all context menu features
  - Debug context menu mode with `shouldDisplayContextMenuInDebugMode` for easy styling development
  - Navigation link added to main layout for easy access

### Enhanced
- **CSS Styling**: Added comprehensive context menu styles in `main.scss`
  - `.ltree-context-menu`, `.ltree-context-menu-item`, `.ltree-context-menu-icon`, `.ltree-context-menu-divider` classes
  - Support for disabled states with `.ltree-context-menu-item-disabled`
  - Flexible layout with proper hover effects and visual hierarchy
- **Type Safety**: Full TypeScript support for all context menu features
- **Documentation**: Comprehensive README and CLAUDE.md updates covering both implementation approaches

### Fixed
- **Context Menu Scroll Behavior**: Fixed issue where context menu remained visible when scrolling
  - Added scroll event listeners with capture phase to catch all scroll events
  - Added wheel event listeners for mouse wheel scrolling
  - Context menu now properly closes on any scroll interaction

## [4.1.1] - 2025-09-23

### Fixed
- **TreePathSeparator Default Value**: Fixed `treePathSeparator` parameter to properly default to '.' when not provided to Tree.svelte
  - Previously, when `treePathSeparator` was undefined, the reactive effect would override the ltree's internal default
  - Now defaults to '.' in the parameter destructuring, ensuring consistent behavior

## [4.1.0] - 2025-09-23

### Fixed
- **Critical Sorting Bug**: Fixed default sort method to sort by level first, ensuring proper hierarchical tree construction
  - Previously sorted by parent path first, causing level 3 nodes to be inserted before level 2 nodes
  - Now sorts by level (depth) first, then parent path, then display value
  - Eliminates "Could not find parent node" errors when nodes are inserted out of level order
- **Progressive Rendering**: Fixed progressive rendering feature to work correctly with proper level-based sorting
  - Progressive rendering now displays levels 1-2 immediately while deeper levels continue processing
  - Improves perceived performance for large datasets by showing initial tree structure quickly
- **TreePathSeparator Reactivity**: Fixed Tree component to properly update internal separator when `treePathSeparator` prop changes
  - Added reactive effect to update ltree's separator property when prop changes
  - Prevents race conditions where data is processed with wrong separator
  - Fixes filesystem demo and other custom separator use cases
- **Sort Functions in Examples**: Updated all demo sort functions to calculate level from path depth during sorting
  - Home page, dev page, and filesystem examples now use path-based level calculation
  - Ensures consistent level-first sorting across all demos and examples
  - Prevents insertion failures in example applications

### Enhanced
- **Test Coverage**: Added comprehensive test suite for sorting functionality
  - Tests verify level-first sorting behavior with various hierarchical data structures
  - Validates progressive rendering scenarios and sort correctness
  - Uses Vitest framework for fast, reliable testing

### Changed
- **Default Sort Algorithm**: Updated `_defaultSort` method to prioritize level over parent path for hierarchical correctness
- **Example Sort Functions**: All demo applications now use level-first sorting for consistent behavior

## [4.0.1] - 2025-01-23

### Fixed
- **treePathSeparator Propagation**: Fixed helper functions (`getParentPath`, `getRelativePath`, `getPathSegments`) to properly use the configured `treePathSeparator` instead of hardcoded "." separator
  - All path manipulation functions now respect the custom separator setting
  - Ensures consistent path handling throughout the tree operations when using custom separators like "/"
  - Fixed `getRelativePath` to use `pathSeparator.length` instead of assuming single character
  - Fixed `getLevel` to properly count segments with multi-character separators

### Added
- **Test Suite**: Added comprehensive test coverage for ltree helper functions
  - 24 test cases covering single-character, multi-character, and edge case separators
  - Vitest testing framework integration with `npm run test` and `make test` commands
  - Tests validate proper handling of separators like `"::"`, `"->>"`, `"<|>"` and complex edge cases

## [4.0.0] - 2025-01-09

### Added
- **Complete Showcase Site Redesign**: Comprehensive overhaul of the documentation and demo site
  - **API Reference Page**: Complete tabbed reference with properties, methods, events, and templates tables
  - **Professional Navigation**: Fixed-top navbar with burger menu, GitHub link, and responsive sidebar
  - **Ocean Color Scheme**: Beautiful blue-themed design using Coolors.co palette (#00171F, #003459, #007EA7, #00A7E1, #FFFFFF)
  - **Responsive Layout**: Mobile-first design with collapsible sidebar and backdrop overlay
  - **Enhanced Examples**: Four comprehensive code examples with descriptions in tabbed interface
- **Docker Production Setup**: Complete containerization for static site deployment
  - **Multi-stage Dockerfile**: Optimized build with Node.js builder and nginx production stage
  - **Static Site Generation**: SvelteKit configuration for pre-rendered HTML pages
  - **Make Commands**: Docker build, run, and management commands with custom registry support
  - **Nginx Configuration**: Optimized serving with gzip, caching, and SPA routing support

### Changed
- **Layout Architecture**: Moved from nested Bootstrap containers to clean, consistent structure
  - **Fixed Navigation**: Top navbar with brand, burger menu, and GitHub link
  - **Sidebar Design**: Fixed-width (280px) sidebar with consistent icon spacing
  - **Footer Integration**: Professional footer with Keenmate branding
- **SvelteKit Configuration**: Updated for optimal static generation
  - **Static Adapter**: Switched from adapter-auto to adapter-static for reliable builds
  - **Prerendering**: Enabled SSR and prerender for all showcase pages
  - **Build Output**: Optimized for nginx serving with proper fallback handling
- **Page Structure Consistency**: Standardized header structure across all showcase pages
  - **Removed Redundant Containers**: Eliminated nested container-fluid wrappers
  - **Clean Headers**: Direct h1 and description elements without Bootstrap grid overhead

### Enhanced
- **Visual Design**: Professional styling throughout the showcase site
  - **Fixed Icon Alignment**: Consistent 1.5rem width for sidebar navigation icons
  - **Gradient Backgrounds**: Sophisticated color gradients across navbar, sidebar, and footer
  - **Interactive Elements**: Hover effects, focus states, and smooth transitions
  - **Typography**: Clear hierarchy with proper contrast and accessibility
- **User Experience**: Improved navigation and usability
  - **Always-Visible Burger Menu**: Toggle sidebar on any screen size for flexible layout
  - **Responsive Behavior**: Automatic sidebar hiding on mobile with backdrop close
  - **Tab Navigation**: Full-width code examples with clean tab interface
  - **Mobile Optimization**: Touch-friendly interactions and responsive text sizing

### Fixed
- **Container Structure**: Resolved double-container issues causing layout inconsistencies
- **Sidebar Toggle**: Fixed burger menu functionality to work across all screen sizes
- **Static Generation**: Proper SvelteKit configuration for nginx-compatible static builds
- **Icon Spacing**: Consistent navigation icon width preventing text misalignment

### Documentation
- **API Reference**: Complete tables for all component properties, methods, events, and templates
- **Usage Examples**: Real-world code examples including organization tree configuration
- **Docker Documentation**: Make commands and containerization setup
- **Responsive Design**: Mobile-first approach with professional styling

## [4.0.0-rc.08] - 2025-01-08

### Added
- **searchNodes() Method**: New public method `searchNodes(searchText)` that returns an array of matching nodes without filtering the tree display
  - Programmatically search nodes using the internal search index
  - Returns `LTreeNode<T>[]` array of matching nodes
  - Useful for building custom search interfaces, suggestions, and result summaries
- **Configurable Path Separators**: New `treePathSeparator` property allows custom hierarchical path separators
  - Default remains `"."` for backward compatibility (e.g., "1.2.3")
  - Support for custom separators like `"/"` for file system style paths (e.g., "1/src/components")
  - All path operations throughout the component respect the custom separator
- **Data Structure Showcase Page**: New comprehensive `/data-structure` showcase page with four detailed sections:
  - **LTree Path Structure**: Understanding path-based hierarchical data model
  - **Optimized Data Structure**: Precomputed values for better performance
  - **Custom Path Separators**: Live demo with file system style paths using "/" separator
  - **External Search & Data Management**: Managing search outside the tree component
  - **Invalid Data Structures**: Common mistakes and unsupported patterns
- **Enhanced Search Showcase**: Added new `searchNodes()` method demonstration section to `/search` page
  - Interactive search interface showing difference between `searchNodes()` and `filterNodes()`
  - Live examples with result display and usage patterns
- **Insert Result Information**: New `insertResult` bindable property provides detailed information about data insertion
  - `InsertArrayResult<T>` interface with successful count and failed nodes array
  - Each failed node includes original data, processed node, and error message
  - Useful for data validation, debugging, and handling incomplete datasets
- **Drag-over Visual Feedback**: New `dragOverNodeClass` property for highlighting nodes during drag operations
  - Two built-in classes: `ltree-dragover-highlight` (dashed border) and `ltree-dragover-glow` (shadow effect)
  - Automatic state management with proper drag event handling
  - Provides clear visual feedback for drop targets during drag-and-drop operations

### Changed
- **Documentation Updates**: Updated README.md, CLAUDE.md, and showcase pages with new features
  - Added `searchNodes` to public methods documentation
  - Added `treePathSeparator` to Tree Configuration properties table
  - Updated architecture description to reflect configurable separators
  - Fixed path requirements documentation to clarify separator flexibility
- **Navigation Enhancement**: Added "Data Structure" page to sidebar navigation with 🗂️ icon

### Enhanced
- **Type System**: Updated `Ltree<T>` interface to include `searchNodes` method signature
- **Internal Architecture**: Enhanced `createLTree` function to accept configurable `treePathSeparator` parameter
- **Component Integration**: Updated `Tree.svelte` component to pass through `treePathSeparator` property

### Fixed
- **Node Indentation**: Fixed `Node.svelte` indent style to use consistent per-level indentation instead of cumulative indentation
  - Previously: Each level had exponentially increasing indent (level * indent-per-level)
  - Now: Each level uses fixed CSS variable `--tree-node-indent-per-level` allowing proper CSS-based indentation control
- **Search Index Accuracy**: Fixed `insertArray` to only add successfully inserted nodes to `flatTreeNodes` array
  - Prevents search index from returning incorrect node indices for nodes that failed to insert
  - Failed nodes are no longer included in search operations, ensuring search results match visible tree structure
- **Error Message Clarity**: Improved `insertTreeNode` error messages to include the failing node's path
  - Error format: `"Node: {path} - Could not find parent node: {parentPath}"`
  - Makes debugging hierarchical data issues much clearer

### Documentation
- **Comprehensive Examples**: Added working code examples for both basic and advanced use cases
- **Path Separator Flexibility**: Clarified that paths don't need to be dot-separated, can use any consistent separator
- **External Data Management**: Detailed examples of filtering data outside the tree component
- **Performance Optimization**: Guidelines for when to use precomputed values vs automatic calculations

## [4.0.0-rc.07] - 2025-01-06

### Added
- **Customizable Scroll Highlight**: New `scrollHighlightClass` property allows users to define custom CSS classes for scroll highlight effects
- **Built-in Highlight Options**: Added pre-built highlight classes:
  - `ltree-scroll-highlight` - Background glow with blue color (default)  
  - `ltree-scroll-highlight-arrow` - Red arrow indicator positioned to the right of the node
- **Scroll Highlight Timeout Control**: New `scrollHighlightTimeout` property (default: 4000ms) controls duration of highlight effect
- **Enhanced scrollToPath Method**: Improved scroll highlighting with proper element targeting and CSS class management
- **Debug Logging Control for Indexer**: Added `shouldDisplayDebugInformation` property to Indexer class for consistent debug logging control

### Changed
- **Removed CSS Animation Dependencies**: Scroll highlighting now uses pure CSS classes instead of CSS animations for better timeout control
- **Improved Element Targeting**: `scrollToPath` now targets `.ltree-node-content` specifically for more precise highlighting
- **Enhanced Documentation**: Updated README with comprehensive examples for highlight customization
- **Consistent Debug Logging**: All indexer console.log messages now respect the `shouldDisplayDebugInformation` flag for unified logging control

### Fixed
- **Scroll Highlight Duration**: Fixed issue where CSS animations overrode JavaScript timeout values
- **Element Selection**: Improved DOM element selection for scroll highlighting functionality
- **LTree Path Traversal**: Fixed `expandNodes` and `collapseNodes` methods by correctly prefixing path segments with 'x' prefix to match internal tree structure storage

## [4.0.0-rc.05] - 2025-09-05

### Added
- **Optimized Async Search Indexing**: Improved indexing implementation that processes entire queue at once during idle time instead of small batches
- **Enhanced Indexing Performance**: Increased batch size from 100 to 1000 nodes and streamlined queue processing
- **Better Debug Logging**: Added conditional debug logging for indexing operations when `shouldDisplayDebugInformation` is enabled

### Changed
- **Indexing Architecture**: Refactored async indexing to process all queued nodes in a single idle callback rather than batched processing
- **Queue Management**: Simplified indexing queue processing with more efficient completion handling
- **TypeScript Support**: Added `Tuple<T, U>` type import for enhanced type safety

### Performance
- **Faster Indexing**: Single-pass indexing of entire queue reduces overhead and callback scheduling
- **Reduced Idle Callbacks**: Less frequent but more efficient use of `requestIdleCallback`
- **Improved Memory Usage**: More efficient queue management with immediate processing

## [4.0.0] - 2025-09-01

### Added
- **Asynchronous Search Indexing**: Search indexing now uses `requestIdleCallback` for non-blocking performance
- **Statistics Tracking**: New `statistics` getter provides real-time data:
  - `nodeCount`: Total number of nodes in the tree
  - `maxLevel`: Maximum depth level of the tree
  - `filteredNodeCount`: Number of nodes currently visible when filtering
  - `isIndexing`: Boolean indicating if search indexing is in progress
  - `pendingIndexCount`: Number of nodes pending indexing
- **Expand Level Control**: New `expandLevel` property (default: 2) automatically expands nodes up to specified depth
- **Drag & Drop Properties**: Added `isDraggableMember` and `isDropAllowedMember` for fine-grained drag & drop control
- **Debug Information Panel**: Enhanced debug display with collapsible interface showing tree statistics and indexing progress

### Changed
- **Breaking**: Renamed internal references from "Trie" to "LTree" for consistency
- **Breaking**: `trieId` property renamed to `treeId`
- **Search Performance**: Tree now renders immediately while search indexing happens asynchronously
- **Debug Styling**: Updated debug panel styling to use `em` units with reduced padding

### Performance
- **Non-blocking UI**: Tree renders immediately while search indexing occurs during browser idle time
- **Improved Large Dataset Handling**: Async indexing prevents UI freezing with large data sets
- **Batch Processing**: Search indexing processes nodes in batches during idle periods
- **Graceful Degradation**: Falls back to `setTimeout` on browsers without `requestIdleCallback` support

### Documentation
- Added comprehensive documentation for async search indexing
- Added warning about search indexing requirements
- Enhanced API documentation with new properties and statistics
- Updated performance section highlighting async capabilities
