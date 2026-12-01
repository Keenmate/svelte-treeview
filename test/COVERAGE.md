# E2E Test Coverage

Which features of `@keenmate/svelte-treeview` the Playwright suite in `e2e/` covers (rulebook
testing.md). One row per user-observable feature. Status: `✓` covered, `△` partial, `✗` none.

**Fixture** is the SvelteKit route under `src/routes/test/<area>/` — the Svelte form of a
`test/<area>.html` page. Specs open it with the devkit's `loadFixture(page, '<area>')`
(`/test/<area>.html`, served from the route by the `reroute` hook in `src/hooks.ts`); the
`/test` layout calls `markFixtureReady()` once the page has hydrated. Only `examples.spec.ts`
opens the showcase (`/examples/*`). Component bugs found by a test are in `test/NOTES.md`.

Run: `npm run test:e2e` (chromium), `npm run test:e2e:all` (chromium + firefox + webkit).

---

## 1. Rendering & data

| Feature | Status | Spec | Fixture |
| --- | :-: | --- | --- |
| Renders nodes at `expandLevel`, expand controls, `scrollToPath` | ✓ | `basic.spec.ts` | `basic` |
| Path hierarchy, custom `treePathSeparator`, `insertResult` + duplicate paths | ✓ | `data.spec.ts` | `data` |
| `addBranch` / `replaceBranch` / `insertBranch` / `removeNode` | ✓ | `branch-operations.spec.ts` | `branch-operations` |
| `isSortingEnabled`, `orderMember`, `sortNodes` / `sortAll`, `compareCallback` + `onNodesSort` | ✓ | `sorting.spec.ts` | `sorting` |
| Member props (`isSelectableMember`, `isCheckedMember`, …) | ✓ | `member-props.spec.ts` | `member-props` |
| Flat / virtual render modes, data lifecycle, uniform row pitch, last row reachable | ✓ | `performance.spec.ts` | `performance` |
| Render events (`onRenderStart` / `Progress` / `Complete`, `isRendering`) | ✓ | `render-events.spec.ts` | `render-events` |
| Render context (`NodeRenderContext` in the snippets) | ✓ | `render-context.spec.ts` | `render-context` |
| Loader (`loadingPlaceholder`, `window.components.renderLoadingCallback`) | ✓ | `loader.spec.ts` | `loader` |
| Controller methods (lookups, selection, clipboard, focus, `openContextMenu`), `ctx.controller` = the frozen facade | ✓ | `tree-api.spec.ts` | `tree-api` |
| Regressions (checkbox state, state after a removal / move, selection model) | ✓ | `regressions.spec.ts` | `regressions` |
| State props set before mount, `nodes` assigned inside `onNodesChange` (code-review guards) | ✓ | `plausible.spec.ts` | `plausible` |

## 2. Expand / collapse

| Feature | Status | Spec | Fixture |
| --- | :-: | --- | --- |
| `expandNodes` / `collapseNodes` / `expandAll` / `collapseAll` / `toggleNodeExpanded` | ✓ | `expand-collapse.spec.ts` | `expand-collapse` |
| Exclusive (accordion) expand | ✓ | `exclusive-expand.spec.ts` | `exclusive-expand` |
| Row animation (enter + collapse, `maxAnimatedRowCount`, cancel / commit) | ✓ | `row-animation.spec.ts` | `row-animation` |

## 3. Selection, focus, checkboxes

| Feature | Status | Spec | Fixture |
| --- | :-: | --- | --- |
| `clickBehavior`, multi-select (Ctrl / Shift), focus follows the clicked node | ✓ | `interaction.spec.ts` | `interaction` |
| `selectNode` / `selectNodes` / `clearSelection` (silent) | ✓ | `silent-highlight.spec.ts` | `silent-highlight` |
| Selected / focused styling, `bind:selectedPaths` | ✓ | `highlight-focus.spec.ts` | `highlight-focus` |
| `checkboxMode` switch (independent ↔ cascade) | ✓ | `checkbox-mode.spec.ts` | `checkbox-mode` |
| `cascadeCheckPolicy` (rolled-up / leaves / all) | ✓ | `checkbox-policy.spec.ts` | `checkbox-policy` |
| Expand events, `beforeExpandCallback` (async loading), `bind:expandedPaths`, `isSilent` | ✓ | `state-events.spec.ts` | `state-events` |
| `onNodeDoubleClick` | ✓ | `double-click.spec.ts` | `double-click` |
| `isDisabled` / `isReadonly` | ✓ | `disabled-readonly.spec.ts` | `disabled-readonly` |

## 4. Keyboard

| Feature | Status | Spec | Fixture |
| --- | :-: | --- | --- |
| Arrow / Home / End / Page keys, Backspace, `navigationPreset` (classic / wai-aria), RTL, `keyBindings` | △ | `keyboard-nav.spec.ts` | `keyboard-nav` |

`△`: "keyBindings … null leaves a key alone" fails on WebKit — NOTES.md #3.

## 5. Search & filter

| Feature | Status | Spec | Fixture |
| --- | :-: | --- | --- |
| Filter / search mode, search navigation | ✓ | `search.spec.ts` | `search` |
| Sequential search through a deep tree | ✓ | `search-deep.spec.ts` | `search-deep` |
| `maxSearchResultCount`, `onSearchStatusChange`, `onIndexProgress` | ✓ | `search-status.spec.ts` | `search-status` |
| `filterScope` / `filterDescendantDepth` / `shouldExpandFilterDescendants` | ✓ | `filter-scope.spec.ts` | `filter-scope` |

## 6. Drag and drop

| Feature | Status | Spec | Fixture |
| --- | :-: | --- | --- |
| Pointer drag: single / two trees / multi / copy / touch / locked nodes | ✓ | `drag-drop.spec.ts` | `drag-drop` |
| `beforeDragStartCallback` (prune / augment / veto, holes), `moveNodes`, `duplicateNodes`, tree drop zone + `DropGroup` routing, cross-tree auto-copy | ✓ | `drag-drop.spec.ts` | `drag-drop` |
| Escape cancels a drag | ✓ | `drag-esc-cancel.spec.ts` | `drag-drop` |
| Drop-target tokens (`--base-drop-target-*`) on the accepting row and the empty placeholder | ✓ | `drop-target-tokens.spec.ts` | `drag-drop` |
| `getIsDraggableCallback` / `getAllowedDropPositionsCallback` / `getIsDropAllowedCallback` | ✓ | `callbacks.spec.ts` | `callbacks` |
| Custom renderer drag (`attachPointerDrag`, `[data-drop-position]` pads) | ✓ | `custom-drag.spec.ts` | `custom-drag` |
| External (native HTML5) drop | ✓ | `external-drop.spec.ts` | `external-drop` |
| `shouldHighlightOnPageDrag` | ✓ | `highlight-on-page-drag.spec.ts` | `highlight-on-page-drag` |

## 7. Clipboard

| Feature | Status | Spec | Fixture |
| --- | :-: | --- | --- |
| Ctrl/Cmd + C / X / V, cross-tree cut | ✓ | `clipboard.spec.ts` | `clipboard` |
| Output / input transforms, null-skip, leaf-aware paste, Delete guard | ✓ | `clipboard-transform.spec.ts` | `clipboard-transform` |
| Clipboard callback contexts (`before*Callback`, `beforeKeydownCallback`) | ✓ | `clipboard-context.spec.ts` | `clipboard-context` |

## 8. Events

| Feature | Status | Spec | Fixture |
| --- | :-: | --- | --- |
| `on*` event contexts (`NodeRef`, drop / copy / cut / delete / selection ctx, cross-tree refs) | ✓ | `event-context.spec.ts` | `event-context` |
| `beforeScrollCallback` | ✓ | `before-scroll.spec.ts` | `before-scroll` |

## 9. Context menu

| Feature | Status | Spec | Fixture |
| --- | :-: | --- | --- |
| Callback + snippet menus, submenus, positioning, dismiss | ✓ | `context-menu.spec.ts` | `context-menu` |
| Built-in actions, `beforeActionCallback` / `onAction`, shortcuts shown formatted | △ | `menu-actions.spec.ts` | `menu-actions` |
| Custom menu over empty space (`menuContext(null)`, `activateMenuItem`) | ✓ | `custom-menu.spec.ts` | `custom-menu` |

`△`: "item shortcut is shown formatted" fails on WebKit — NOTES.md #1.

## 10. Appearance

| Feature | Status | Spec | Fixture |
| --- | :-: | --- | --- |
| Theme context (`setThemeMode`, `themeSource`, `theme` prop) | ✓ | `theme-context.spec.ts` | `theme-context` |
| Dark-mode signals (Debug brand theme) | ✓ | `theming.spec.ts` | `theming` |
| Motion level (`motion` prop, `data-motion`, page switch) | ✓ | `motion-level.spec.ts` | `motion` |
| Motion token chain | ✓ | `motion.spec.ts` | `contract-parity` |
| CSS contract parity with web-treeview | ✓ | `contract-parity.spec.ts` | `contract-parity` |
| Per-node icons, `renderIconCallback`, menu item icons | ✓ | `node-icons.spec.ts` | `node-icons` |
| `iconSet` | ✓ | `icon-set.spec.ts` | `icon-set` |
| `getNodeClassCallback` / `getNodeContentClassCallback` | ✓ | `node-class.spec.ts` | `node-class` |
| `nodeTitleOverflow` (wrap / ellipsis / info) | ✓ | `node-title-overflow.spec.ts` | `node-title-overflow` |
| Node tooltips | ✓ | `tooltip.spec.ts` | `tooltip` |
| Responsive container signal | ✓ | `responsive.spec.ts` | `responsive` |
| ARIA tree roles + announcements | ✓ | `aria-tree.spec.ts` | `aria-tree` |
| Page-wide labels (`window.components.locale`) | ✓ | `page-labels.spec.ts` | `page-labels` |

## 11. Showcase (`/examples/*`)

| Feature | Status | Spec | Page |
| --- | :-: | --- | --- |
| Windows File Explorer demo (CL) | ✓ | `examples.spec.ts` | `/examples/custom-layout` |
| Brand themes keep their surface in every per-instance mode (TH01) | ✓ | `examples.spec.ts` | `/examples/theming` |

`src/routes/test/filter-scope-perf` is a benchmark page (`window.fixture` timings), not covered by a spec.
