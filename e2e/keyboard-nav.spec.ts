import { test, expect, loadFixture, type Page, type Locator, expectUnchanged } from './fixtures';

/**
 * E2E coverage for the keyboard-navigation test fixture at /test/keyboard-nav.
 *
 * The fixture mounts a tree with 18 visible nodes when fully expanded:
 *
 *   idx | path  | name     | level
 *   ----+-------+----------+------
 *     0 | 1     | Root-A   |   1
 *     1 | 1.1   | A-1      |   2
 *     2 | 1.1.1 | A-1-x    |   3
 *     3 | 1.1.2 | A-1-y    |   3
 *     4 | 1.2   | A-2      |   2
 *     5 | 1.2.1 | A-2-x    |   3
 *     6 | 1.2.2 | A-2-y    |   3
 *     7 | 1.3   | A-3      |   2  leaf
 *     8 | 2     | Root-B   |   1
 *     9 | 2.1   | B-1      |   2
 *    10 | 2.1.1 | B-1-x    |   3
 *    11 | 2.1.2 | B-1-y    |   3
 *    12 | 2.2   | B-2      |   2  leaf
 *    13 | 3     | Root-C   |   1
 *    14 | 3.1   | C-1      |   2  leaf
 *    15 | 3.2   | C-2      |   2  leaf
 *    16 | 4     | Root-D   |   1  leaf
 *    17 | 5     | Root-E   |   1  leaf
 *
 * Each test clicks a node to seed focus, then presses keys and asserts the
 * resulting focusedNode.path (and, for Shift+ tests, selectedPaths).
 */

const PAGE = 'keyboard-nav';

function nodeByPath(scope: Locator | Page, path: string): Locator {
	return scope.locator(`.stv__node[data-tree-path="${path}"]`).first();
}

function nodeContent(node: Locator): Locator {
	return node.locator('> .stv__node-row .stv__node-content').first();
}

async function gotoFixture(page: Page) {
	await loadFixture(page, PAGE);
	await expect(page.locator('.stv__node').first()).toBeVisible();
}

async function clickToFocus(page: Page, path: string) {
	await nodeContent(nodeByPath(page, path)).click();
	await expect(page.getByTestId('focused-path')).toHaveText(path);
}

function visibleCount(page: Page): Promise<number> {
	return page.locator('.stv__node[data-tree-path]').count();
}

test.beforeEach(async ({ page }) => {
	await gotoFixture(page);
	// Sanity: all 18 nodes visible at start.
	await expect.poll(() => visibleCount(page)).toBe(18);
});

// ── Sibling navigation (no Shift) ──────────────────────────────────────────

test.describe('ArrowDown / ArrowUp — sibling navigation', () => {
	test('ArrowDown moves focus to the next sibling at the same level', async ({ page }) => {
		await clickToFocus(page, '1');
		await page.keyboard.press('ArrowDown');
		// Skips children (1.1, 1.1.1, …) — next level-1 sibling is '2'.
		await expect(page.getByTestId('focused-path')).toHaveText('2');
	});

	test('ArrowDown at level 2 walks level-2 siblings, skipping descendants', async ({ page }) => {
		await clickToFocus(page, '1.1');
		await page.keyboard.press('ArrowDown');
		// Skips 1.1.1, 1.1.2; lands on 1.2.
		await expect(page.getByTestId('focused-path')).toHaveText('1.2');
	});

	test('ArrowDown at level 3 walks level-3 siblings', async ({ page }) => {
		await clickToFocus(page, '1.1.1');
		await page.keyboard.press('ArrowDown');
		await expect(page.getByTestId('focused-path')).toHaveText('1.1.2');
	});

	test('ArrowDown on the last sibling is a no-op', async ({ page }) => {
		await clickToFocus(page, '5');
		await page.keyboard.press('ArrowDown');
		// No further level-1 sibling — focus stays put.
		await expect(page.getByTestId('focused-path')).toHaveText('5');
	});

	test('ArrowUp moves focus to the previous sibling at the same level', async ({ page }) => {
		await clickToFocus(page, '2');
		await page.keyboard.press('ArrowUp');
		await expect(page.getByTestId('focused-path')).toHaveText('1');
	});

	test('ArrowUp on the first sibling is a no-op', async ({ page }) => {
		await clickToFocus(page, '1');
		await page.keyboard.press('ArrowUp');
		await expect(page.getByTestId('focused-path')).toHaveText('1');
	});
});

// ── Tree-traversal navigation ──────────────────────────────────────────────

test.describe('ArrowRight / ArrowLeft — descend and ascend', () => {
	test('ArrowRight on an expanded parent moves into the first child', async ({ page }) => {
		await clickToFocus(page, '1');
		await page.keyboard.press('ArrowRight');
		await expect(page.getByTestId('focused-path')).toHaveText('1.1');
	});

	test('ArrowRight on a collapsed parent first expands, then moves into the first child', async ({
		page
	}) => {
		// Collapse '1' first (Enter = expand / collapse, WAI-ARIA).
		await clickToFocus(page, '1');
		await page.keyboard.press('Enter');
		// Collapsing '1' removes 7 descendants from the visible flat list.
		await expect.poll(() => visibleCount(page)).toBe(11);

		await page.keyboard.press('ArrowRight');
		// '1' expands again and focus moves to the first child.
		await expect(page.getByTestId('focused-path')).toHaveText('1.1');
		await expect.poll(() => visibleCount(page)).toBe(18);
	});

	test('ArrowRight on a leaf is a no-op', async ({ page }) => {
		await clickToFocus(page, '1.3');
		await page.keyboard.press('ArrowRight');
		await expect(page.getByTestId('focused-path')).toHaveText('1.3');
	});

	test('ArrowLeft moves focus to the parent', async ({ page }) => {
		await clickToFocus(page, '1.1');
		await page.keyboard.press('ArrowLeft');
		await expect(page.getByTestId('focused-path')).toHaveText('1');
	});

	test('ArrowLeft from a level-3 descendant moves to its level-2 parent', async ({ page }) => {
		await clickToFocus(page, '1.1.1');
		await page.keyboard.press('ArrowLeft');
		await expect(page.getByTestId('focused-path')).toHaveText('1.1');
	});

	test('ArrowLeft on a root node is a no-op', async ({ page }) => {
		await clickToFocus(page, '1');
		await page.keyboard.press('ArrowLeft');
		await expect(page.getByTestId('focused-path')).toHaveText('1');
	});
});

// ── Backspace: collapseParent (collapse parent, focus parent) ──────────────────

test.describe('Backspace — collapse parent and focus it', () => {
	test('Backspace collapses the focused node\'s parent and moves focus there', async ({ page }) => {
		await clickToFocus(page, '1.1');
		await page.keyboard.press('Backspace');
		await expect(page.getByTestId('focused-path')).toHaveText('1');
		// Parent '1' collapsed → 7 descendants hidden → 11 visible.
		await expect.poll(() => visibleCount(page)).toBe(11);
	});

	test('Backspace from a level-3 node collapses the level-2 parent', async ({ page }) => {
		await clickToFocus(page, '1.1.1');
		await page.keyboard.press('Backspace');
		await expect(page.getByTestId('focused-path')).toHaveText('1.1');
		// '1.1' collapses → hides 1.1.1, 1.1.2 → 16 visible.
		await expect.poll(() => visibleCount(page)).toBe(16);
	});

	test('Backspace on a root node is a no-op (no parent)', async ({ page }) => {
		await clickToFocus(page, '1');
		await page.keyboard.press('Backspace');
		await expect(page.getByTestId('focused-path')).toHaveText('1');
		await expect.poll(() => visibleCount(page)).toBe(18);
	});
});

// ── Enter: toggleFocusedNodeExpanded (WAI-ARIA default action; Space toggles the selection) ─────────

test.describe('Enter — toggle expand state of focused node', () => {
	test('Enter collapses an expanded parent', async ({ page }) => {
		await clickToFocus(page, '1');
		// Starts with 18 visible (beforeEach asserts), so '1' must be expanded.
		await page.keyboard.press('Enter');
		await expect.poll(() => visibleCount(page)).toBe(11);
	});

	test('Enter re-expands a collapsed parent', async ({ page }) => {
		await clickToFocus(page, '1');
		await page.keyboard.press('Enter');
		await expect.poll(() => visibleCount(page)).toBe(11);

		await page.keyboard.press('Enter');
		await expect.poll(() => visibleCount(page)).toBe(18);
	});

	test('Enter on a different expanded node also collapses', async ({ page }) => {
		await clickToFocus(page, '2');
		await page.keyboard.press('Enter');
		// '2' has 4 descendants (2.1, 2.1.1, 2.1.2, 2.2) → 14 visible.
		await expect.poll(() => visibleCount(page)).toBe(14);
	});

	test('Enter on a leaf is a no-op', async ({ page }) => {
		await clickToFocus(page, '1.3');
		await page.keyboard.press('Enter');
		// '1.3' has no children, so visible count is unchanged.
		await expect.poll(() => visibleCount(page)).toBe(18);
	});
});

test('Space toggles the focused node in the selection (multiple mode), no expand change', async ({ page }) => {
	await clickToFocus(page, '1');
	await page.keyboard.press('Space');
	await expect.poll(() => visibleCount(page)).toBe(18);
})

test('Space selects the focused node in single mode (no checkboxes), no expand change; Enter expands / collapses', async ({ page }) => {
	await page.getByTestId('btn-single').click();
	await clickToFocus(page, '2');
	await expect(page.getByTestId('highlighted-sorted')).toHaveText('2');
	await page.keyboard.press('Escape'); // clears the selection, focus stays
	await expect(page.getByTestId('highlighted-sorted')).toHaveText('');
	await expect(page.getByTestId('focused-path')).toHaveText('2');
	await page.keyboard.press('Space');
	await expect(page.getByTestId('highlighted-sorted')).toHaveText('2');
	await expect.poll(() => visibleCount(page)).toBe(18);
	// Space again keeps it selected (single mode selects, it doesn't toggle off)
	await page.keyboard.press('Space');
	await expect(page.getByTestId('highlighted-sorted')).toHaveText('2');
	await page.keyboard.press('Enter');
	await expect.poll(() => visibleCount(page)).toBe(14);
	await expect(page.getByTestId('highlighted-sorted')).toHaveText('2');
});

test('Ctrl+A selects every visible selectable node (multiple mode; = web-treeview)', async ({ page }) => {
	await clickToFocus(page, '1');
	await page.keyboard.press('Enter'); // collapse Root-A: its 7 descendants are hidden
	await expect.poll(() => visibleCount(page)).toBe(11);
	await page.keyboard.press('ControlOrMeta+a');
	await expect(page.getByTestId('highlighted-size')).toHaveText('11');
	await expect(page.getByTestId('highlighted-sorted')).toHaveText('1,2,2.1,2.1.1,2.1.2,2.2,3,3.1,3.2,4,5');
});

test('Ctrl+A does nothing in single mode', async ({ page }) => {
	await page.getByTestId('btn-single').click();
	await clickToFocus(page, '2');
	await page.keyboard.press('ControlOrMeta+a');
	expect(await expectUnchanged(() => page.getByTestId('highlighted-sorted').textContent())).toBe('2');
});

// ── Home / End: jump to ends of visible flat list ──────────────────────────

test.describe('Home / End — jump to first/last visible', () => {
	test('Home moves focus to the first visible node', async ({ page }) => {
		await clickToFocus(page, '2.1.1');
		await page.keyboard.press('Home');
		await expect(page.getByTestId('focused-path')).toHaveText('1');
	});

	test('End moves focus to the last visible node', async ({ page }) => {
		await clickToFocus(page, '1');
		await page.keyboard.press('End');
		await expect(page.getByTestId('focused-path')).toHaveText('5');
	});
});

// ── PageDown / PageUp: jump ±10 in the visible flat list ───────────────────

test.describe('PageDown / PageUp — jump ±10 in visible flat list', () => {
	test('PageDown jumps 10 nodes forward in the visible flat list', async ({ page }) => {
		await clickToFocus(page, '1'); // idx 0
		await page.keyboard.press('PageDown');
		// idx 10 → '2.1.1'.
		await expect(page.getByTestId('focused-path')).toHaveText('2.1.1');
	});

	test('PageDown clamps to the last visible node when near the end', async ({ page }) => {
		await clickToFocus(page, '2.1.1'); // idx 10
		await page.keyboard.press('PageDown');
		// min(20, 17) = 17 → '5'.
		await expect(page.getByTestId('focused-path')).toHaveText('5');
	});

	test('PageUp jumps 10 nodes backward in the visible flat list', async ({ page }) => {
		await clickToFocus(page, '5'); // idx 17
		await page.keyboard.press('PageUp');
		// idx 7 → '1.3'.
		await expect(page.getByTestId('focused-path')).toHaveText('1.3');
	});

	test('PageUp clamps to the first visible node when near the start', async ({ page }) => {
		await clickToFocus(page, '1.1'); // idx 1
		await page.keyboard.press('PageUp');
		// max(-9, 0) = 0 → '1'.
		await expect(page.getByTestId('focused-path')).toHaveText('1');
	});
});

// ── Shift+nav: extend highlight range ──────────────────────────────────────

test.describe('Shift+ArrowDown / Shift+ArrowUp — extend highlight by sibling', () => {
	test('Shift+ArrowDown highlights the visible-flat range from anchor to next-sibling target', async ({
		page
	}) => {
		await clickToFocus(page, '1.1');
		// After click, selectedPaths = {1.1}.
		await expect(page.getByTestId('highlighted-size')).toHaveText('1');

		await page.keyboard.press('Shift+ArrowDown');

		// extendSelectionNext walks to next level-2 sibling → '1.2'.
		// Range fills visible-flat from '1.1' to '1.2' = [1.1, 1.1.1, 1.1.2, 1.2].
		await expect(page.getByTestId('focused-path')).toHaveText('1.2');
		await expect(page.getByTestId('highlighted-size')).toHaveText('4');
		await expect(page.getByTestId('highlighted-sorted')).toHaveText('1.1,1.1.1,1.1.2,1.2');
	});

	test('Shift+ArrowUp highlights the visible-flat range from anchor to prev-sibling target', async ({
		page
	}) => {
		await clickToFocus(page, '1.2');

		await page.keyboard.press('Shift+ArrowUp');

		// extendSelectionPrevious → '1.1'. Range '1.2' to '1.1' = [1.1, 1.1.1, 1.1.2, 1.2].
		await expect(page.getByTestId('focused-path')).toHaveText('1.1');
		await expect(page.getByTestId('highlighted-size')).toHaveText('4');
		await expect(page.getByTestId('highlighted-sorted')).toHaveText('1.1,1.1.1,1.1.2,1.2');
	});
});

test.describe('Shift+Home / Shift+End — extend highlight to ends', () => {
	test('Shift+End highlights from anchor through the last visible node', async ({ page }) => {
		await clickToFocus(page, '2');
		// Anchor = '2' (idx 8). Range to idx 17 = 10 paths.

		await page.keyboard.press('Shift+End');

		await expect(page.getByTestId('focused-path')).toHaveText('5');
		await expect(page.getByTestId('highlighted-size')).toHaveText('10');
		await expect(page.getByTestId('highlighted-sorted')).toHaveText(
			'2,2.1,2.1.1,2.1.2,2.2,3,3.1,3.2,4,5'
		);
	});

	test('Shift+Home highlights from anchor back through the first visible node', async ({ page }) => {
		await clickToFocus(page, '1.2');
		// Anchor = '1.2' (idx 4). Range to idx 0 = 5 paths.

		await page.keyboard.press('Shift+Home');

		await expect(page.getByTestId('focused-path')).toHaveText('1');
		await expect(page.getByTestId('highlighted-size')).toHaveText('5');
		await expect(page.getByTestId('highlighted-sorted')).toHaveText('1,1.1,1.1.1,1.1.2,1.2');
	});
});

test.describe('Shift+PageDown / Shift+PageUp — extend highlight by ±10', () => {
	test('Shift+PageDown highlights from anchor through anchor+10 in visible-flat order', async ({
		page
	}) => {
		await clickToFocus(page, '1'); // anchor idx 0
		await page.keyboard.press('Shift+PageDown');
		// Target idx 10 → '2.1.1'. Range = idx 0..10 = 11 paths.
		await expect(page.getByTestId('focused-path')).toHaveText('2.1.1');
		await expect(page.getByTestId('highlighted-size')).toHaveText('11');
		await expect(page.getByTestId('highlighted-sorted')).toHaveText(
			'1,1.1,1.1.1,1.1.2,1.2,1.2.1,1.2.2,1.3,2,2.1,2.1.1'
		);
	});

	test('Shift+PageUp highlights from anchor back through anchor-10', async ({ page }) => {
		await clickToFocus(page, '5'); // anchor idx 17
		await page.keyboard.press('Shift+PageUp');
		// Target idx 7 → '1.3'. Range = idx 7..17 = 11 paths.
		await expect(page.getByTestId('focused-path')).toHaveText('1.3');
		await expect(page.getByTestId('highlighted-size')).toHaveText('11');
		await expect(page.getByTestId('highlighted-sorted')).toHaveText(
			'1.3,2,2.1,2.1.1,2.1.2,2.2,3,3.1,3.2,4,5'
		);
	});
});

// ── Base tokens: scroll behaviour + indent (base-css-variables contract) ──

async function spyScroll(page: Page) {
	await page.evaluate(() => {
		// keyboard moves scroll only the tree's scrollable ancestor — make one
		const host = document.querySelector('.stv__container')!.parentElement as HTMLElement;
		host.style.maxHeight = '120px';
		host.style.overflowY = 'auto';
		const calls: (string | undefined)[] = ((window as any).scrollCalls = []);
		const wrap = (name: 'scrollIntoView' | 'scrollTo') => {
			const orig = Element.prototype[name] as (...a: unknown[]) => void;
			(Element.prototype as any)[name] = function (this: Element, o?: unknown, ...rest: unknown[]) {
				calls.push(typeof o === 'object' && o ? (o as ScrollToOptions).behavior : undefined);
				return orig.call(this, o, ...rest);
			};
		};
		wrap('scrollIntoView');
		wrap('scrollTo');
	});
}
const scrollCalls = (page: Page) => page.evaluate(() => (window as any).scrollCalls as (string | undefined)[]);

test.describe('scrolling: keyboard moves always instant; --stv-scroll-behavior (→ --base-scroll-behavior) for programmatic jumps', () => {
	test('keyboard moves (arrows, PageDown, End, Home, Shift+End) scroll with behavior auto whatever the token says', async ({ page }) => {
		await clickToFocus(page, '1');
		await spyScroll(page);
		for (const key of ['ArrowDown', 'PageDown', 'End', 'Home', 'Shift+End']) await page.keyboard.press(key);
		await expect(page.getByTestId('focused-path')).toHaveText('5');
		// core scrollIntoContainer skips the call when the row is already in view (nothing to move),
		// so not every key scrolls — but every scroll that happens is instant.
		await expect.poll(async () => (await scrollCalls(page)).length).toBeGreaterThanOrEqual(1);
		expect(new Set(await scrollCalls(page))).toEqual(new Set(['auto']));
		await page.evaluate(() => {
			document.documentElement.style.setProperty('--base-scroll-behavior', 'smooth');
			(window as any).scrollCalls.length = 0;
		});
		await page.keyboard.press('Home'); // back to the (now off-screen) first row
		await expect(page.getByTestId('focused-path')).toHaveText('1');
		await expect.poll(() => scrollCalls(page)).toEqual(['auto']);
	});

	test('holding ArrowDown: every repeat scrolls instantly, the focused row ends in view', async ({ page }) => {
		await clickToFocus(page, '1');
		await spyScroll(page);
		// ArrowDown walks the level-1 siblings here: Root-A → 2 … 5
		for (let i = 0; i < 4; i++) await page.keyboard.down('ArrowDown'); // repeat = true after the first: a held key
		await page.keyboard.up('ArrowDown');
		await expect(page.getByTestId('focused-path')).toHaveText('5');
		const calls = await scrollCalls(page);
		expect(calls.length).toBeGreaterThanOrEqual(4);
		expect(new Set(calls)).toEqual(new Set(['auto']));
		// (headless Chromium doesn't animate smooth scrolls — the behavior argument above is the real check)
		const outside = () =>
			page.evaluate(() => {
				const host = document.querySelector('.stv__container')!.parentElement as HTMLElement;
				const r = document.querySelector('.stv__node[data-tree-path="5"] .stv__node-content')!.getBoundingClientRect();
				const b = host.getBoundingClientRect();
				return Math.max(0, r.bottom - b.bottom, b.top - r.top);
			});
		await expect.poll(outside).toBeLessThan(1);
	});

	test("keyboard scroll uses block 'nearest': a visible row doesn't scroll, an off-screen one lands on the edge (= web-treeview)", async ({ page }) => {
		await clickToFocus(page, '1');
		await spyScroll(page);
		const hostTop = () =>
			page.evaluate(() => (document.querySelector('.stv__container')!.parentElement as HTMLElement).scrollTop);
		// put row '2' just below the top edge — visible, far from the centre
		const before = await page.evaluate(() => {
			const host = document.querySelector('.stv__container')!.parentElement as HTMLElement;
			const r = document.querySelector('.stv__node[data-tree-path="2"] .stv__node-content')!.getBoundingClientRect();
			host.scrollTop += r.top - (host.getBoundingClientRect().top + host.clientTop) - 4;
			return host.scrollTop;
		});
		expect(before).toBeGreaterThan(0);
		await page.keyboard.press('ArrowDown');
		await expect(page.getByTestId('focused-path')).toHaveText('2');
		expect(await expectUnchanged(() => hostTop())).toBe(before); // the reveal runs after the render — and keeps it
		await page.keyboard.press('End');
		await expect(page.getByTestId('focused-path')).toHaveText('5');
		const bottomGap = () =>
			page.evaluate(() => {
				const host = document.querySelector('.stv__container')!.parentElement as HTMLElement;
				const r = document.querySelector('.stv__node[data-tree-path="5"] .stv__node-content')!.getBoundingClientRect();
				return host.getBoundingClientRect().top + host.clientTop + host.clientHeight - r.bottom;
			});
		// the row sits on the bottom edge, not centred
		await expect.poll(async () => Math.abs(await bottomGap())).toBeLessThan(2);
	});

	test('scrollToPath: the token (smooth by default), a page-wide override, an explicit behavior wins', async ({ page }) => {
		await spyScroll(page);
		const jump = (o?: object) => page.evaluate((o) => (window as any).tree.scrollToPath('5', o), o);
		await jump();
		await page.evaluate(() => document.documentElement.style.setProperty('--base-scroll-behavior', 'instant'));
		await jump();
		await jump({ behavior: 'smooth' });
		expect(await scrollCalls(page)).toEqual(['smooth', 'instant', 'smooth']);
	});

	test('reduced motion: scrollToPath falls back to auto', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await spyScroll(page);
		await page.evaluate(() => (window as any).tree.scrollToPath('5'));
		expect(await scrollCalls(page)).toEqual(['auto']);
	});
});

test('--stv-indent-size (→ --base-tree-indent × --stv-rem): a 16px visual step per level', async ({ page }) => {
	const left = (path: string) =>
		nodeContent(nodeByPath(page, path)).evaluate((el) => el.getBoundingClientRect().left);
	const [l1, l2, l3] = [await left('1'), await left('1.1'), await left('1.1.1')];
	expect(Math.round(l2 - l1)).toBe(16);
	expect(Math.round(l3 - l2)).toBe(16);
	await page.evaluate(() => document.documentElement.style.setProperty('--base-tree-indent', '2.4'));
	expect(Math.round((await left('1.1')) - (await left('1')))).toBe(24);
});

// ── navigationPreset 'wai-aria' (= web-treeview's keyboard-nav.spec) ──────────

test.describe("navigationPreset 'wai-aria' — → opens then enters, ← collapses then goes up, * expands siblings", () => {
	test.beforeEach(async ({ page }) => {
		await loadFixture(page, `${PAGE}?preset=wai-aria`);
		await expect.poll(() => visibleCount(page)).toBe(18);
	});

	test('ArrowRight on a closed parent opens it and keeps focus; a second ArrowRight enters it', async ({ page }) => {
		await clickToFocus(page, '1');
		await page.keyboard.press('Enter'); // collapse Root-A
		await expect.poll(() => visibleCount(page)).toBe(11);

		await page.keyboard.press('ArrowRight');
		await expect.poll(() => visibleCount(page)).toBe(18);
		await expect(page.getByTestId('focused-path')).toHaveText('1');

		await page.keyboard.press('ArrowRight');
		await expect(page.getByTestId('focused-path')).toHaveText('1.1');
	});

	test('ArrowRight on a leaf is a no-op', async ({ page }) => {
		await clickToFocus(page, '1.3');
		await page.keyboard.press('ArrowRight');
		await expect(page.getByTestId('focused-path')).toHaveText('1.3');
		await expect.poll(() => visibleCount(page)).toBe(18);
	});

	test('ArrowLeft on an open parent collapses it and keeps focus; a second ArrowLeft goes to the parent', async ({ page }) => {
		await clickToFocus(page, '1.1');
		await page.keyboard.press('ArrowLeft');
		await expect.poll(() => visibleCount(page)).toBe(16);
		await expect(page.getByTestId('focused-path')).toHaveText('1.1');

		await page.keyboard.press('ArrowLeft');
		await expect(page.getByTestId('focused-path')).toHaveText('1');
		await expect.poll(() => visibleCount(page)).toBe(16); // Root-A stays open
	});

	test('ArrowLeft on a leaf goes to the parent; on a closed root it is a no-op', async ({ page }) => {
		await clickToFocus(page, '1.3');
		await page.keyboard.press('ArrowLeft');
		await expect(page.getByTestId('focused-path')).toHaveText('1');
		await clickToFocus(page, '4');
		await page.keyboard.press('ArrowLeft');
		await expect(page.getByTestId('focused-path')).toHaveText('4');
	});

	test('* expands every sibling of the focused node; focus stays', async ({ page }) => {
		await clickToFocus(page, '1');
		await page.keyboard.press('Enter'); // collapse Root-A
		await clickToFocus(page, '2');
		await page.keyboard.press('Enter'); // collapse Root-B
		await expect.poll(() => visibleCount(page)).toBe(7);

		await page.keyboard.press('*');
		await expect.poll(() => visibleCount(page)).toBe(18);
		await expect(page.getByTestId('focused-path')).toHaveText('2');
	});

	test('dir="rtl" swaps them: ArrowLeft opens / enters, ArrowRight collapses / goes up', async ({ page }) => {
		await loadFixture(page, `${PAGE}?preset=wai-aria&dir=rtl`);
		await expect.poll(() => visibleCount(page)).toBe(18);
		await clickToFocus(page, '1.1');
		await page.keyboard.press('ArrowRight');
		await expect.poll(() => visibleCount(page)).toBe(16);
		await page.keyboard.press('ArrowLeft');
		await expect.poll(() => visibleCount(page)).toBe(18);
		await page.keyboard.press('ArrowLeft');
		await expect(page.getByTestId('focused-path')).toHaveText('1.1.1');
	});
});

test("classic preset (default): * does nothing", async ({ page }) => {
	await clickToFocus(page, '1');
	await page.keyboard.press('Enter'); // collapse Root-A
	await expect.poll(() => visibleCount(page)).toBe(11);
	await page.keyboard.press('*');
	expect(await expectUnchanged(() => visibleCount(page))).toBe(11);
});

test('dir="rtl" (classic): ArrowLeft expands + moves into the first child; ArrowRight goes back to the parent (= web-treeview)', async ({ page }) => {
	await loadFixture(page, `${PAGE}?dir=rtl`);
	await expect.poll(() => visibleCount(page)).toBe(18);
	await clickToFocus(page, '1');
	await page.keyboard.press('Enter'); // collapse Root-A
	await expect.poll(() => visibleCount(page)).toBe(11);

	await page.keyboard.press('ArrowLeft');
	await expect(page.getByTestId('focused-path')).toHaveText('1.1');
	await expect.poll(() => visibleCount(page)).toBe(18);

	await page.keyboard.press('ArrowRight');
	await expect(page.getByTestId('focused-path')).toHaveText('1');
});

async function setKeyBindings(page: Page, bindings: Record<string, string | null>) {
	await page.evaluate((b) => (window as any).tree.update({ keyBindings: b }), bindings);
}

// ── keyBindings: rebind keys over the preset (closed set of action names) ──────────────

test.describe('keyBindings — key chord → navigation action name, merged over the preset', () => {
	test('added keys run their action; untouched keys keep the preset; null leaves a key alone', async ({ page }) => {
		await setKeyBindings(page, { Plus: 'expandSiblings', '-': 'collapseOrFocusParent', Backspace: null });
		await clickToFocus(page, '1');
		await page.keyboard.press('Enter'); // collapse Root-A
		await clickToFocus(page, '2');
		await page.keyboard.press('Enter'); // collapse Root-B
		await expect.poll(() => visibleCount(page)).toBe(7);

		await page.keyboard.type('+');
		await expect.poll(() => visibleCount(page)).toBe(18);

		await clickToFocus(page, '1.1');
		await page.keyboard.type('-'); // open 1.1 → collapses it, focus stays
		await expect.poll(() => visibleCount(page)).toBe(16);
		await expect(page.getByTestId('focused-path')).toHaveText('1.1');

		await page.keyboard.press('ArrowDown'); // the preset's binding still applies
		await expect(page.getByTestId('focused-path')).toHaveText('1.2');

		// An unbound key reaches the page un-prevented. WebKit's default for Backspace is "history back",
		// so the page records the key and prevents it itself (NOTES.md #3).
		await page.evaluate(() => {
			(window as any).backspaceReachedPage = null;
			window.addEventListener('keydown', (e) => {
				if (e.key !== 'Backspace') return;
				(window as any).backspaceReachedPage = !e.defaultPrevented;
				e.preventDefault();
			});
		});
		await page.keyboard.press('Backspace'); // unbound: Root-A stays open
		expect(await expectUnchanged(async () => [await page.getByTestId('focused-path').textContent(), await visibleCount(page)])).toEqual(['1.2', 16]);
		expect(await page.evaluate(() => (window as any).backspaceReachedPage)).toBe(true);
	});

	test('a binding replaces the preset entry for the same chord (alias spelling too)', async ({ page }) => {
		await setKeyBindings(page, { Right: 'expandOrFocusFirstChild' }); // 'Right' = ArrowRight
		await clickToFocus(page, '1');
		await page.keyboard.press('Enter'); // collapse Root-A
		await expect.poll(() => visibleCount(page)).toBe(11);
		await page.keyboard.press('ArrowRight'); // wai-aria behaviour under classic: opens, focus stays
		await expect.poll(() => visibleCount(page)).toBe(18);
		await expect(page.getByTestId('focused-path')).toHaveText('1');
	});

	test('a value outside the closed set of action names is warned about and ignored', async ({ page }) => {
		const warnings: string[] = [];
		page.on('console', (m) => {
			if (m.type() === 'warning' && m.text().includes('keyBindings')) warnings.push(m.text());
		});
		await setKeyBindings(page, { x: 'constructor', y: 'toString', w: '__proto__', z: 'focusLast' });
		await clickToFocus(page, '1');
		await page.keyboard.press('x');
		await page.keyboard.press('y');
		await page.keyboard.press('w');
		await expect(page.getByTestId('focused-path')).toHaveText('1');
		await page.keyboard.press('z');
		await expect(page.getByTestId('focused-path')).toHaveText('5');
		expect(warnings.length).toBe(3);
	});
});
