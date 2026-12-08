import { expect, test } from '@playwright/test';

const reviewScreenshots = 'docs/test-runs/review-pass-2';

test('second design review covers the responsive public and authenticated customer surfaces', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('http://127.0.0.1:5173');
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 375);
  await page.screenshot({ path: `${reviewScreenshots}/customer-auth-mobile.png`, fullPage: true });

  await page.getByRole('button', { name: /Continue as guest/ }).click();
  await expect(page.getByRole('button', { name: 'Scan a table QR' })).toBeVisible();
  await page.screenshot({ path: `${reviewScreenshots}/customer-home-mobile.png`, fullPage: true });

  await page.setViewportSize({ width: 768, height: 1024 });
  await page.getByRole('button', { name: 'Locations', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Select your outlet' })).toBeVisible();
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 768);
  await page.screenshot({ path: `${reviewScreenshots}/customer-locations-tablet.png`, fullPage: true });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('http://127.0.0.1:5174');
  await expect(page.getByRole('heading', { name: 'Restaurant administration' })).toBeVisible();
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 1280);
  await page.screenshot({ path: `${reviewScreenshots}/admin-access-desktop.png`, fullPage: true });
});
