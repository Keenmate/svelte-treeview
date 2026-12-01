import { test, expect, loadFixture, type Page, getRecordedCalls } from './fixtures';

/**
 * isDisabled / isReadonly on /test/disabled-readonly — the same scenarios as web-treeview's
 * e2e/disabled-readonly.spec.ts (core SPEC §6.4: every data-input component has the pair).
 *
 *   1 A ── 1.1 A1, 1.2 A2
 *   2 B ── 2.1 B1
 *   3 C
 *
 * disabled — no user interaction at all, out of the tab order, aria-disabled, dimmed.
 * readonly — no data change (check, drag, drop, cut / paste / delete), but focusable and
 * navigable (keyboard, expand / collapse, selection, copy), not dimmed.
 * Calls from code work under both.
 */

async function load(page: Page, state = '') {
	await loadFixture(page, 'disabled-readonly' + (state ? `?state=${state}` : ''));
	await expect(row(page, '3')).toBeVisible();
}

const container = (page: Page) => page.locator('.stv__container');
const row = (page: Page, path: string) => page.locator(`.stv__node[data-tree-path="${path}"]`);
const content = (page: Page, path: string) => row(page, path).locator('.stv__node-content');
const box = (page: Page, path: string) => row(page, path).locator('.stv__checkbox');
/** Every recorded call's line, in order. */
const lines = async (page: Page): Promise<string[]> => (await getRecordedCalls<string[]>(page)).flatMap((call) => call.args);
const set = (page: Page, key: 'Disabled' | 'Readonly', value: boolean) =>
	page.evaluate(([k, v]) => (window as any).fixture[`set${k}`](v), [key, value] as const);
const isContainerFocused = (page: Page) =>
	page.evaluate(() => document.activeElement?.classList.contains('stv__container') ?? false);
const opacity = (page: Page) => container(page).evaluate((el) => Number(getComputedStyle(el).opacity));

/** A real mouse drag of `path` onto the middle of `to`. */
async function drag(page: Page, path: string, to: string) {
	const a = (await content(page, path).boundingBox())!;
	const b = (await content(page, to).boundingBox())!;
	await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
	await page.mouse.down();
	await page.mouse.move(a.x + a.width / 2 + 8, a.y + a.height / 2 + 8, { steps: 3 });
	await page.mouse.move(b.x + b.width * 0.5, b.y + b.height / 2, { steps: 10 });
	await page.mouse.up();
}

/** Synthetic keydown on the container (reaches the handler even when it can't take focus). */
const keyOnContainer = (page: Page, key: string, init: KeyboardEventInit = {}) =>
	container(page).evaluate(
		(el, [k, i]) => el.dispatchEvent(new KeyboardEvent('keydown', { key: k as string, bubbles: true, cancelable: true, ...(i as object) })),
		[key, init] as const
	);

test.describe('disabled', () => {
	test('sets aria-disabled + drops tabindex, and back', async ({ page }) => {
		await load(page);
		await expect(container(page)).toHaveAttribute('tabindex', '0');
		await set(page, 'Disabled', true);
		await expect(container(page)).toHaveAttribute('aria-disabled', 'true');
		await expect(container(page)).not.toHaveAttribute('tabindex', /.*/);
		await set(page, 'Disabled', false);
		await expect(container(page)).not.toHaveAttribute('aria-disabled', /.*/);
		await expect(container(page)).toHaveAttribute('tabindex', '0');
	});

	test('no check, select, expand or context menu by pointer', async ({ page }) => {
		await load(page, 'disabled');
		const expanded = await row(page, '2').getAttribute('aria-expanded');
		await box(page, '1.1').click({ force: true });
		await content(page, '2').click({ force: true });
		await content(page, '3').click({ force: true, button: 'right' });
		await expect(box(page, '1.1')).not.toBeChecked();
		await expect(row(page, '2')).toHaveAttribute('aria-expanded', expanded!);
		await expect(page.locator('.km-menu')).toHaveCount(0);
		expect(await lines(page)).toEqual([]);
	});

	test('not focusable: Tab skips the tree', async ({ page }) => {
		await load(page, 'disabled');
		await page.getByTestId('before').focus();
		await page.keyboard.press('Tab');
		await expect(page.getByTestId('after')).toBeFocused();
	});

	test('disabling while the tree has focus moves focus out of it', async ({ page }) => {
		await load(page);
		await container(page).focus();
		expect(await isContainerFocused(page)).toBe(true);
		await set(page, 'Disabled', true);
		await expect.poll(() => isContainerFocused(page)).toBe(false);
	});

	test('keyboard does nothing (navigation, Space, Delete, Ctrl+X)', async ({ page }) => {
		await load(page, 'disabled');
		await page.evaluate(() => (window as any).fixture.tree().focusNode('1.1', { isSilent: true }));
		for (const key of ['ArrowDown', ' ', 'Enter', 'Delete']) await keyOnContainer(page, key);
		await keyOnContainer(page, 'x', { ctrlKey: true });
		await expect(box(page, '1.1')).not.toBeChecked();
		await expect(row(page, '1.1')).toBeVisible();
		expect(await lines(page)).toEqual([]);
	});

	test('no drag out and no drop in', async ({ page }) => {
		await load(page, 'disabled');
		await drag(page, '1.1', '3');
		expect((await lines(page)).filter((l) => l.startsWith('node-drag-start') || l.startsWith('node-drop'))).toEqual([]);
		await expect(row(page, '1.1')).toBeVisible();
	});

	test('disabling closes an open context menu; the tree is dimmed', async ({ page }) => {
		await load(page);
		await content(page, '3').click({ button: 'right' });
		await expect(page.locator('.km-menu')).toHaveCount(1);
		await set(page, 'Disabled', true);
		await expect(page.locator('.km-menu')).toHaveCount(0);
		await expect.poll(() => opacity(page)).toBeLessThan(1);
	});

	test('calls from code still work', async ({ page }) => {
		await load(page, 'disabled');
		await page.evaluate(() => {
			const t = (window as any).fixture.tree();
			t.checkNode('1.1');
			t.expandAll();
		});
		await expect(box(page, '1.1')).toBeChecked();
		await expect(row(page, '2.1')).toBeVisible();
	});

	test('re-enabling restores pointer, keyboard and focus', async ({ page }) => {
		await load(page, 'disabled');
		await set(page, 'Disabled', false);
		await box(page, '1.1').click();
		await expect(box(page, '1.1')).toBeChecked();
		await page.getByTestId('before').focus();
		await page.keyboard.press('Tab');
		expect(await isContainerFocused(page)).toBe(true);
		await drag(page, '1.2', '3');
		expect((await lines(page)).some((l) => l.startsWith('node-drag-start'))).toBe(true);
		expect(await opacity(page)).toBe(1);
	});
});

test.describe('readonly', () => {
	test('not dimmed, still focusable, no aria-disabled', async ({ page }) => {
		await load(page);
		await set(page, 'Readonly', true);
		await expect(container(page)).toHaveClass(/stv__container--readonly/);
		await expect(container(page)).toHaveAttribute('tabindex', '0');
		await expect(container(page)).not.toHaveAttribute('aria-disabled', /.*/);
		expect(await opacity(page)).toBe(1);
	});

	test('no check by click or Space', async ({ page }) => {
		await load(page, 'readonly');
		await box(page, '1.1').click();
		await expect(box(page, '1.1')).not.toBeChecked();
		await content(page, '1.2').click();
		await page.keyboard.press(' ');
		await expect(box(page, '1.2')).not.toBeChecked();
		expect((await lines(page)).filter((l) => l.startsWith('checked-change'))).toEqual([]);
	});

	test('no drag out and no drop in', async ({ page }) => {
		await load(page, 'readonly');
		await drag(page, '1.1', '3');
		expect((await lines(page)).filter((l) => l.startsWith('node-drag-start') || l.startsWith('node-drop'))).toEqual([]);
		await expect(row(page, '1.1')).toBeVisible();
	});

	test('Delete / Ctrl+X / Ctrl+V change nothing; Ctrl+C still copies', async ({ page }) => {
		await load(page, 'readonly');
		await content(page, '3').click();
		await page.keyboard.press('Delete');
		await page.keyboard.press('Control+x');
		await page.keyboard.press('Control+c');
		await page.keyboard.press('Control+v');
		await expect(row(page, '3')).toBeVisible();
		const log = await lines(page);
		expect(log.filter((l) => /^node-(delete|cut|paste)/.test(l))).toEqual([]);
		expect(log).toContain('node-copy:3');
	});

	test('context menu: data-changing items are disabled, copy is not', async ({ page }) => {
		await load(page, 'readonly');
		await content(page, '1').click({ button: 'right' });
		const item = (label: string) => page.locator('.km-menu .km-menu__item').filter({ hasText: new RegExp(`^${label}`) });
		for (const label of ['Cut', 'Paste', 'Delete', 'Sort all']) await expect(item(label)).toHaveAttribute('aria-disabled', 'true');
		await expect(item('Copy')).not.toHaveAttribute('aria-disabled', 'true');
	});

	test('focus, keyboard navigation, expand and selection still work', async ({ page }) => {
		await load(page, 'readonly');
		await page.getByTestId('before').focus();
		await page.keyboard.press('Tab');
		expect(await isContainerFocused(page)).toBe(true);
		const wasExpanded = await row(page, '2').getAttribute('aria-expanded');
		await content(page, '2').click();
		await expect(row(page, '2')).not.toHaveAttribute('aria-expanded', wasExpanded!);
		await page.keyboard.press('ArrowDown');
		const log = await lines(page);
		expect(log.some((l) => l.startsWith('selection-change:2'))).toBe(true);
		expect(log.some((l) => l.startsWith('expanded-change'))).toBe(true);
		expect(log.filter((l) => l.startsWith('focus-change:')).pop()).not.toBe('focus-change:2');
	});

	test('calls from code still work', async ({ page }) => {
		await load(page, 'readonly');
		await page.evaluate(() => {
			const t = (window as any).fixture.tree();
			t.checkNode('1.1');
			t.removeNode('3');
		});
		await expect(box(page, '1.1')).toBeChecked();
		await expect(row(page, '3')).toHaveCount(0);
	});

	test('switching readonly off restores checking and dragging', async ({ page }) => {
		await load(page, 'readonly');
		await set(page, 'Readonly', false);
		await box(page, '1.1').click();
		await expect(box(page, '1.1')).toBeChecked();
		await drag(page, '1.2', '3');
		expect((await lines(page)).some((l) => l.startsWith('node-drag-start'))).toBe(true);
	});
});
