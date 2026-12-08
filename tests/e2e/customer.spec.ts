import { expect, test } from '@playwright/test';

async function enterAsGuest(page: import('@playwright/test').Page) {
  await page.goto('http://127.0.0.1:5173');
  await expect(page.getByText('Street-food favourites, your way.')).toBeVisible();
  await page.getByRole('button', { name: /Continue as guest/ }).click();
  await expect(page.getByRole('button', { name: 'Home', exact: true })).toBeVisible();
}

test.describe('customer cloud experience', () => {
  test('keeps Privacy Policy and Terms public before sign-in', async ({ page }) => {
    await page.goto('http://127.0.0.1:5173/privacy');
    await expect(page.getByRole('heading', { name: /Privacy Policy/i })).toBeVisible();
    await page.goto('http://127.0.0.1:5173/terms');
    await expect(page.getByRole('heading', { name: /Terms/i })).toBeVisible();
  });

  test('allows a guest through the five customer tabs with live outlet data', async ({ page }) => {
    await enterAsGuest(page);
    await expect(page.getByText(/simulated demo outlet/i)).toBeVisible();

    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'What are you craving?' })).toBeVisible();

    await page.getByRole('button', { name: 'Locations', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Select your outlet' })).toBeVisible();
    await expect(page.getByText('SIMULATED DEMO OUTLET').first()).toBeVisible();

    await page.getByRole('button', { name: 'Orders', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Your orders' })).toBeVisible();

    await page.getByRole('button', { name: 'Profile', exact: true }).click();
    await expect(page.getByText(/Guest customer|Customer/).first()).toBeVisible();

    await page.getByRole('button', { name: 'Home', exact: true }).click();
    await page.getByRole('button', { name: 'Scan a table QR' }).click();
    await expect(page.getByRole('heading', { name: 'Scan table QR' })).toBeVisible();
    await expect(page.locator('.live-qr-image img')).toHaveAttribute('src', /^data:image\/png/);
  });

  test('requires a table confirmation before enabling dine-in checkout', async ({ page }) => {
    await enterAsGuest(page);
    await page.getByRole('button', { name: 'Scan a table QR' }).click();
    await page.locator('.table-quick-picks button').first().click();
    await page.getByRole('button', { name: 'Use this table' }).click();
    await expect(page.getByRole('heading', { name: 'Confirm your table' })).toBeVisible();
    await page.getByRole('button', { name: 'Confirm table' }).click();
    await expect(page.getByRole('button', { name: /selected/i }).first()).toBeVisible();

    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await page.getByRole('button', { name: /Customise / }).first().click();
    await page.locator('.sheet-footer .primary-button').click();
    await page.getByRole('button', { name: 'View order' }).click();
    await page.getByRole('button', { name: 'Continue to payment' }).click();
    await expect(page.getByRole('heading', { name: 'Secure checkout' })).toBeVisible();
    await expect(page.getByRole('radio', { name: /Dine in/ })).toBeChecked();
    await expect(page.getByText('Quick Demo Payment — simulated')).toBeVisible();
    await page.getByText('Quick Demo Payment — simulated').click();
    await expect(page.getByText(/not a card number, is discarded immediately/i)).toBeVisible();
  });
});
