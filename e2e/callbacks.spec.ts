import { test, expect, loadFixture, type Page, type Locator, getRecordedCalls } from './fixtures';

/**
 * E2E coverage for the per-node drag/drop callbacks at /test/callbacks.
 *
 * Fixture data:
 *   1     Folder-A
 *   1.1   File-Normal          defaults (draggable, drop-allowed)
 *   1.2   File-Pinned          getIsDraggableCallback → false
 *   2     Folder-B
 *   2.1   ChildOnlyTarget      getAllowedDropPositionsCallback → ['child']
 *   2.2   BeforeAfterTarget    getAllowedDropPositionsCallback → ['before','after']
 *   2.3   NoDropTarget         getIsDropAllowedCallback → false (rejects all drops)
 *
 * Gap the existing /test/drag-drop spec already covers `allowedDropPositionsMember`
 * (data-field form). This spec covers the callback form plus per-node
 * `isDraggable: false` and per-node `isDropAllowed: false`, none of which had
 * desktop e2e assertions before.
 */

const PAGE = 'callbacks';

/** The page's recorded onNodeDrop calls: { dragged, target, position, operation } (names). */
async function drops(page: Page): Promise<{ dragged: string; target: string; position: string; operation: string }[]> {
	return (await getRecordedCalls(page, 'onNodeDrop')).map((call) => call.args[0] as any);
}

function nodeByPath(page: Page, path: string): Locator {
	return page.locator(`.stv__node[data-tree-path="${path}"]`).first();
}

function nodeRow(node: Locator): Locator {
	return node.locator('> .stv__node-row .stv__node-content').first();
}

async function gotoFixture(page: Page) {
	await loadFixture(page, PAGE);
	await expect(page.locator('.stv__node').first()).toBeVisible();
}

async function dragNodeTo(
	src: Locator,
	dst: Locator,
	position: 'before' | 'after' | 'child'
) {
	const box = await dst.boundingBox();
	if (!box) throw new Error('Missing target boundingBox');
	let x: number;
	let y: number;
	if (position === 'child') {
		x = box.width * 0.8;
		y = box.height / 2;
	} else {
		x = box.width * 0.2;
		y = position === 'before' ? Math.max(1, box.height * 0.15) : box.height * 0.85;
	}
	await src.dragTo(dst, { targetPosition: { x, y } });
}

// ── isDraggable per-node opt-out (callback form) ─────────────────────────────

test.describe('isDraggable callback', () => {
	// Pointer-driven drag no longer uses the native `draggable` attribute; draggability is
	// signalled by the .stv__node-content--draggable class (cursor: grab + touch-action).
	test('normal node renders the draggable class', async ({ page }) => {
		await gotoFixture(page);
		const row = nodeRow(nodeByPath(page, '1.1'));
		await expect(row).toHaveClass(/stv__node-content--draggable/);
	});

	test('pinned node does NOT render the draggable class', async ({ page }) => {
		await gotoFixture(page);
		const row = nodeRow(nodeByPath(page, '1.2'));
		await expect(row).not.toHaveClass(/stv__node-content--draggable/);
	});

	test('attempting to drag a pinned node does NOT fire onNodeDrop', async ({ page }) => {
		await gotoFixture(page);
		expect(await drops(page)).toEqual([]);

		// Try to drag File-Pinned onto Folder-B as child. Drag should be rejected
		// at the source because the row carries draggable="false" and ondragstart
		// gates on node.isDraggable — dataTransfer never gets the application
		// MIME type, so the receiving dragover is ignored and ondrop never fires.
		await dragNodeTo(nodeRow(nodeByPath(page, '1.2')), nodeRow(nodeByPath(page, '2')), 'child');

		expect(await drops(page)).toEqual([]);
	});

	test('normal node CAN be dragged (control case)', async ({ page }) => {
		await gotoFixture(page);
		expect(await drops(page)).toEqual([]);

		await dragNodeTo(nodeRow(nodeByPath(page, '1.1')), nodeRow(nodeByPath(page, '2')), 'child');

		await expect.poll(() => drops(page)).toMatchObject([{ dragged: 'File-Normal', target: 'Folder-B' }]);
	});
});

// ── allowedDropPositions per-node restriction (callback form) ────────────────

test.describe('allowedDropPositions callback', () => {
	test('aiming at "before" on a ["child"]-only target snaps to "child"', async ({ page }) => {
		await gotoFixture(page);
		expect(await drops(page)).toEqual([]);

		// Aim at the top-left (before zone) of ChildOnlyTarget — callback restricts
		// to ['child'] so the lib should coerce the position.
		await dragNodeTo(
			nodeRow(nodeByPath(page, '1.1')),
			nodeRow(nodeByPath(page, '2.1')),
			'before'
		);

		await expect.poll(() => drops(page)).toMatchObject([{ target: 'ChildOnlyTarget', position: 'child' }]);
	});

	test('aiming at "child" on a ["before","after"] target snaps to before or after', async ({
		page
	}) => {
		await gotoFixture(page);

		// Aim at right half (child zone) — should snap to either before or after.
		await dragNodeTo(
			nodeRow(nodeByPath(page, '1.1')),
			nodeRow(nodeByPath(page, '2.2')),
			'child'
		);

		await expect.poll(() => drops(page)).toMatchObject([{ target: 'BeforeAfterTarget' }]);
		expect(['before', 'after']).toContain((await drops(page))[0].position);
	});

	test('aiming at "before" on a ["before","after"] target stays "before" (allowed)', async ({
		page
	}) => {
		await gotoFixture(page);
		await dragNodeTo(
			nodeRow(nodeByPath(page, '1.1')),
			nodeRow(nodeByPath(page, '2.2')),
			'before'
		);
		await expect.poll(() => drops(page)).toMatchObject([{ position: 'before' }]);
	});
});

// ── isDropAllowed per-node opt-out (callback form) ───────────────────────────

test.describe('isDropAllowed callback', () => {
	test('drop onto a node with isDropAllowed=false does NOT fire onNodeDrop', async ({ page }) => {
		await gotoFixture(page);
		expect(await drops(page)).toEqual([]);

		// Drag File-Normal onto NoDropTarget — the dragover gate should reject
		// (no preventDefault), so the browser never fires a drop event.
		await dragNodeTo(nodeRow(nodeByPath(page, '1.1')), nodeRow(nodeByPath(page, '2.3')), 'child');

		expect(await drops(page)).toEqual([]);
	});

	test('drop onto a normal node still fires onNodeDrop (control case)', async ({ page }) => {
		await gotoFixture(page);
		expect(await drops(page)).toEqual([]);

		await dragNodeTo(nodeRow(nodeByPath(page, '1.1')), nodeRow(nodeByPath(page, '2')), 'child');

		await expect.poll(() => drops(page)).toMatchObject([{ target: 'Folder-B' }]);
	});
});
