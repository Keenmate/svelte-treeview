import { test, expect, loadFixture, type Page } from './fixtures';

/**
 * Drop-target colours follow the page-wide `--base-drop-target-*` tokens
 * (@keenmate/base-css-variables 2.0.0-rc06): the row accepting the drop and the
 * empty-tree drop placeholder.
 * Probes carry the real classes inside the tree's container (pure CSS chain check;
 * web-treeview has the same spec).
 */

const BG = 'rgb(10, 20, 30)';
const BG_ACTIVE = 'rgb(40, 50, 60)';
const BORDER = 'rgb(70, 80, 90)';

async function probe(page: Page, cls: string) {
	await page.evaluate((cls) => {
		const host = document.querySelector('[data-testid="section-single"] .stv__container')!;
		const p = document.createElement('div');
		p.className = cls + ' probe';
		p.textContent = 'probe';
		host.appendChild(p);
	}, cls);
	return page.locator('.probe').last();
}

test.beforeEach(async ({ page }) => {
	await loadFixture(page, 'drag-drop');
	await expect(page.locator('[data-testid="section-single"] .stv__node').first()).toBeVisible();
	await page.addStyleTag({
		content: `:root { --base-drop-target-bg: ${BG}; --base-drop-target-bg-active: ${BG_ACTIVE}; --base-drop-target-border-color: ${BORDER}; }`
	});
});

test('the row accepting the drop reads --base-drop-target-bg-active / -border-color', async ({ page }) => {
	const p = await probe(page, 'stv__node-content stv__node-content--dragover-highlight');
	await expect(p).toHaveCSS('background-color', BG_ACTIVE);
	await expect(p).toHaveCSS('border-top-color', BORDER);
});

test('the empty-tree drop placeholder: idle = --base-drop-target-bg at 45%, engaged = a -bg-active → -bg spotlight', async ({ page }) => {
	// = web-treeview's look (2026-12-01): a calmer resting tint + a 45% dashed accent border;
	// engaged = a radial spotlight from -bg-active to -bg and a solid accent border.
	const idle = await probe(page, 'stv__drop-placeholder');
	const idleCss = await idle.evaluate((el) => {
		const cs = getComputedStyle(el);
		return { bg: cs.backgroundColor, border: cs.borderTopColor };
	});
	// rgb(10, 20, 30) / rgb(70, 80, 90) mixed 45% with transparent
	expect(idleCss.bg).toMatch(/^color\(srgb 0\.039\d* 0\.078\d* 0\.117\d* \/ 0\.45\)$/);
	expect(idleCss.border).toMatch(/^color\(srgb 0\.274\d* 0\.313\d* 0\.352\d* \/ 0\.45\)$/);
	const engaged = await probe(page, 'stv__drop-placeholder stv__drop-placeholder--active');
	const image = await engaged.evaluate((el) => getComputedStyle(el).backgroundImage);
	expect(image).toContain('radial-gradient');
	expect(image).toContain(BG_ACTIVE);
	expect(image).toContain(BG);
	await expect(engaged).toHaveCSS('border-top-color', BORDER);
	await expect(engaged).toHaveCSS('border-top-style', 'solid');
});
