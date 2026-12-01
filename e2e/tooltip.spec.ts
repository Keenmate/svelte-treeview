import { test, expect, type Page, expectUnchanged } from './fixtures';

/**
 * Coverage for the node tooltip API (isNodeTooltipsShown + getNodeTooltipCallback
 * + the `tooltip` snippet) at /test/tooltip. Two trees: callback (plain text) and
 * snippet (rich content). tooltipDelay=0 so hover shows immediately.
 */

const row = (page: Page, testid: string, path: string) =>
	page.getByTestId(testid).locator(`[data-tree-path="${path}"] .stv__node-content`).first();

test.describe('node tooltip', () => {
	test.beforeEach(async ({ page }) => {
		await page.goto('/test/tooltip');
		await page.waitForLoadState('networkidle');
		await expect(row(page, 'tree-callback', '1')).toBeVisible();
	});

	test('callback: hover shows a portaled .stv__tooltip with the text; leave hides it', async ({
		page
	}) => {
		await expect(page.locator('.stv__tooltip')).toHaveCount(0);

		await row(page, 'tree-callback', '1').hover();
		const tip = page.locator('.stv__tooltip.stv__tooltip--visible');
		await expect(tip).toBeVisible();
		await expect(tip).toHaveText('Sweet edible plant fruits');
		// Portaled into the .stv__container (so the --stv-tooltip-* / --base-* tokens
		// resolve) — NOT a descendant of the node row it describes.
		const inContainer = await tip.evaluate((el) => !!el.closest('.stv__container'));
		expect(inContainer).toBe(true);
		const insideRow = await tip.evaluate((el) => !!el.closest('.stv__node-content'));
		expect(insideRow).toBe(false);
		// And it has a real (non-transparent) background now.
		const bg = await tip.evaluate((el) => getComputedStyle(el).backgroundColor);
		expect(bg).not.toBe('rgba(0, 0, 0, 0)');
		expect(bg).not.toBe('transparent');

		// Move away → hidden (element removed).
		await page.mouse.move(0, 0);
		await expect(page.locator('.stv__tooltip')).toHaveCount(0);
	});

	test('callback: a node with empty text gets no tooltip', async ({ page }) => {
		await row(page, 'tree-callback', '1.2').hover();
		// Nothing appears — watched past the 400 ms show delay.
		expect(await expectUnchanged(() => page.locator('.stv__tooltip').count(), { duration: 700 })).toBe(0);
	});

	test('snippet: hover shows the rich content', async ({ page }) => {
		await row(page, 'tree-snippet', '1.1').hover();
		const tip = page.locator('.stv__tooltip.stv__tooltip--visible');
		await expect(tip).toBeVisible();
		await expect(tip.getByTestId('tip-content')).toBeVisible();
		await expect(tip).toContainText('Apple');
		await expect(tip).toContainText('Crisp orchard fruit');
	});

	test('disabled: no tooltip when isNodeTooltipsShown is off', async ({ page }) => {
		await page.getByTestId('toggle').click(); // off
		await row(page, 'tree-callback', '1').hover();
		expect(await expectUnchanged(() => page.locator('.stv__tooltip').count(), { duration: 700 })).toBe(0);
	});

	// Core createTooltip behaviour (the action wraps it since the 2026-11-25 re-sync).
	test('core: Escape hides a hover-shown tooltip; it describes its row while shown', async ({ page }) => {
		const target = row(page, 'tree-callback', '1');
		await target.hover();
		const tip = page.locator('.stv__tooltip.stv__tooltip--visible');
		await expect(tip).toBeVisible();
		const id = await tip.getAttribute('id');
		await expect(target).toHaveAttribute('aria-describedby', id!);
		await page.keyboard.press('Escape');
		await expect(page.locator('.stv__tooltip')).toHaveCount(0);
		await expect(target).not.toHaveAttribute('aria-describedby', /./);
	});

	test('core: a page scroll that moves the row hides the tooltip', async ({ page }) => {
		await page.evaluate(() => {
			const spacer = document.createElement('div');
			spacer.style.height = '3000px';
			document.body.append(spacer);
		});
		await row(page, 'tree-callback', '1').hover();
		await expect(page.locator('.stv__tooltip.stv__tooltip--visible')).toBeVisible();
		await page.evaluate(() => window.scrollBy(0, 40));
		// Row 1's tooltip goes (the row now under the resting pointer may show its own).
		await expect(page.locator('.stv__tooltip', { hasText: 'Sweet edible plant fruits' })).toHaveCount(0);
	});
});

// The width vars size the CONTENT box (padding outside) — the Keenmate tooltip contract
// shared with web-treeview / web-multiselect (shadow DOM, no page reset). /test pages load
// Bootstrap's `* { box-sizing: border-box }`, so this guards the explicit content-box.
test('width vars size the content box, even under a border-box page reset', async ({ page }) => {
	await page.goto('/test/tooltip');
	await page.waitForLoadState('networkidle');
	await page.getByTestId('tree-callback').locator('.stv__container').evaluate((el) => {
		el.style.setProperty('--stv-tooltip-width', '300px');
		el.style.setProperty('--stv-tooltip-max-width', 'none');
	});
	await row(page, 'tree-callback', '1').hover();
	const tip = page.locator('.stv__tooltip.stv__tooltip--visible');
	await expect(tip).toBeVisible();
	const box = await tip.evaluate((el) => {
		const cs = getComputedStyle(el);
		const padding = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
		return { boxSizing: cs.boxSizing, content: el.getBoundingClientRect().width - padding };
	});
	expect(box.boxSizing).toBe('content-box');
	expect(Math.round(box.content)).toBe(300);
});
