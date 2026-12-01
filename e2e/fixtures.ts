/**
 * The suite's base test (rulebook testing.md, C-TE-2): the devkit's — page-error guard, console
 * capture, fixed-clock option — plus this repo's helpers. Specs import `test` / `expect` from here,
 * never from `@playwright/test`.
 */
import { test as base } from '@keenmate/web-components-devkit/playwright';

export * from '@keenmate/web-components-devkit/playwright';

export const test = base.extend<{}>({
	// WebKit only: a browser notice, not an exception, when a resize observed by a ResizeObserver
	// lands in the same frame (= web-treeview's fixtures). Chromium / Firefox keep reporting it, so
	// a real ResizeObserver feedback loop in the tree still fails the suite there.
	ignoredPageErrors: async ({ browserName }, use) => {
		await use(browserName === 'webkit' ? [/^ResizeObserver loop/] : []);
	}
});

export * from './helpers';
