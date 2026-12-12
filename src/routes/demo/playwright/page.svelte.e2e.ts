import { expect, test } from '@playwright/test';

test('applies UnoCSS utilities', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'Welcome to SvelteKit' })).toHaveCSS(
		'text-align',
		'center'
	);
});

test('has expected h1', async ({ page }) => {
	await page.goto('/demo/playwright');
	await expect(page.locator('h1')).toBeVisible();
});

test('switches to the prerendered Spanish page', async ({ page }) => {
	await page.goto('/demo/paraglide/');
	await page.getByRole('button', { name: 'es', exact: true }).click();
	await expect(page).toHaveURL(/\/es\/demo\/paraglide\/$/);
	await expect(page.locator('html')).toHaveAttribute('lang', 'es');
	await expect(page.locator('h1')).toHaveText('¡Hola, SvelteKit User desde es!');
});
