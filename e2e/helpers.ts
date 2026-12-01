/**
 * Helpers shared by the svelte-treeview e2e specs (re-exported from `./fixtures`): the tree's
 * locators and data — only what is specific to this component. A helper any component could use
 * belongs in @keenmate/web-components-devkit (rulebook testing.md, C-TE-7).
 */
import type { Locator, Page } from '@playwright/test';

/** The row content of the node at `path` (`.stv__node-content` of `[data-tree-path]`) in `scope`. */
export function nodeContent(scope: Locator | Page, path: string): Locator {
	return scope.locator(`.stv__node[data-tree-path="${path}"] > .stv__node-row .stv__node-content`).first();
}
