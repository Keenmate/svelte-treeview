import { test, expect, type Page } from '@playwright/test';

/**
 * shouldHighlightOnPageDrag (= web-treeview's highlight-on-page-drag, e2e/highlight-on-page-drag.spec.ts)
 * on /test/highlight-on-page-drag. A node drag anywhere on the page arms every opted-in tree that
 * accepts drops: .stv__container--armed + data-armed + controller.isArmed, and an empty tree shows
 * its drop zone at once. The pointer drag publishes its drag set; the release clears it.
 */

const PAGE = '/test/highlight-on-page-drag';

type Pt = { x: number; y: number };

const center = async (page: Page, testId: string, sel: string): Promise<Pt> => {
	const b = (await page.getByTestId(testId).locator(sel).first().boundingBox())!;
	return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

const state = (page: Page, testId: string) =>
	page.getByTestId(testId).locator('.stv__container').evaluate((el) => {
		const treeId = el.closest('[data-testid]')!.getAttribute('data-testid');
		const ctrl = (window as any).components['svelte-treeview']
			.getInstances()
			.find((c: any) => c.treeId === treeId);
		const zone = el.querySelector('.stv__empty-state');
		return {
			armed: el.classList.contains('stv__container--armed'),
			dataArmed: el.hasAttribute('data-armed'),
			isArmed: ctrl?.isArmed ?? null,
			zone: !!zone?.classList.contains('stv__drop-placeholder'),
			active: !!zone?.classList.contains('stv__drop-placeholder--active')
		};
	});

async function startDrag(page: Page) {
	await page.goto(PAGE);
	await expect(page.getByTestId('source').locator('.stv__node[data-tree-path="2"]')).toBeVisible();
	const leaf = await center(page, 'source', '.stv__node[data-tree-path="2"] .stv__node-content');
	await page.mouse.move(leaf.x, leaf.y);
	await page.mouse.down();
	await page.mouse.move(leaf.x + 8, leaf.y + 8, { steps: 3 });
	await page.mouse.move(leaf.x + 40, leaf.y + 40, { steps: 5 });
	await expect.poll(async () => (await state(page, 'armed')).armed).toBe(true);
}

test('a node drag anywhere arms the opted-in empty tree: class + data-armed + isArmed + its drop zone', async ({ page }) => {
	await page.goto(PAGE);
	await expect(page.getByTestId('source').locator('.stv__node').first()).toBeVisible();
	expect(await state(page, 'armed')).toMatchObject({ armed: false, dataArmed: false, isArmed: false, zone: false });
	await startDrag(page);
	expect(await state(page, 'armed')).toEqual({ armed: true, dataArmed: true, isArmed: true, zone: true, active: false });
	// not opted in → nothing; dragDropMode="none" / read-only → never armed
	expect(await state(page, 'plain')).toMatchObject({ armed: false, zone: false });
	expect(await state(page, 'locked')).toMatchObject({ armed: false, zone: false });
	expect(await state(page, 'readonly')).toMatchObject({ armed: false, zone: false });
	await page.mouse.up();
});

test('over the zone it is engaged; back on the page it stays armed; the release disarms', async ({ page }) => {
	await startDrag(page);
	const zone = await center(page, 'armed', '.stv__empty-state');
	await page.mouse.move(zone.x, zone.y, { steps: 10 });
	await expect.poll(() => state(page, 'armed')).toMatchObject({ armed: true, zone: true, active: true });
	const gutter = await center(page, 'gutter', ':scope');
	await page.mouse.move(gutter.x, gutter.y, { steps: 8 });
	await expect.poll(() => state(page, 'armed')).toMatchObject({ armed: true, zone: true, active: false });
	await page.mouse.up();
	await expect.poll(async () => (await state(page, 'armed')).armed).toBe(false);
	expect(await state(page, 'armed')).toMatchObject({ isArmed: false, zone: false });
});

test('Escape cancels the drag and disarms', async ({ page }) => {
	await startDrag(page);
	await page.keyboard.press('Escape');
	await expect.poll(async () => (await state(page, 'armed')).armed).toBe(false);
	await page.mouse.up();
});

test('switching shouldHighlightOnPageDrag off mid-drag disarms at once', async ({ page }) => {
	await startDrag(page);
	await page.evaluate(() => (window as any).__setHighlightOnPageDrag(false));
	await expect.poll(async () => (await state(page, 'armed')).armed).toBe(false);
	await page.mouse.up();
});
