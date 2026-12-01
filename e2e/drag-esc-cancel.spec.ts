import { test, expect, getRecordedCalls, loadFixture } from './fixtures';

/**
 * Regression: Escape during a drag restores the pre-drag selection.
 *
 * Grabbing a node selects it (OS-convention selection sync); Escape cancels the pointer drag
 * (core createPointerDrag), nothing moves, and the selection the grab replaced comes back.
 * A real mouse drag on /test/drag-drop's single tree (the HTML5 dragstart / dragend this test
 * dispatched before rc18 no longer reach the tree).
 */
test('Escape during a drag restores the pre-drag selection and moves nothing', async ({ page }) => {
	await loadFixture(page, 'drag-drop');
	const section = page.getByTestId('section-single');
	const row = (path: string) => section.locator(`.stv__node[data-tree-path="${path}"] .stv__node-content`).first();
	await expect(row('1.1')).toBeVisible();

	// The pre-drag selection: node 2.
	await row('2').click();
	await expect(row('2')).toHaveClass(/stv__node-content--selected/);
	await expect(row('1.1')).not.toHaveClass(/stv__node-content--selected/);

	// Grab 1.1 and drag it past the 5px threshold: the grab selects it.
	const box = (await row('1.1').boundingBox())!;
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width / 2 + 20, box.y + box.height / 2 + 30, { steps: 5 });
	await expect(row('1.1')).toHaveClass(/stv__node-content--selected/);

	// Escape cancels: the selection is node 2 again, and releasing drops nothing.
	await page.keyboard.press('Escape');
	await page.mouse.up();
	await expect(row('2')).toHaveClass(/stv__node-content--selected/);
	await expect(row('1.1')).not.toHaveClass(/stv__node-content--selected/);
	expect(await getRecordedCalls(page, 'single.onNodeDrop')).toEqual([]);
});
