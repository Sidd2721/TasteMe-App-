import { expect, test } from '@playwright/test';

test.describe('administrator access boundary', () => {
  test('shows a secure staff sign-in gate before exposing operational data', async ({ page }) => {
    await page.goto('http://127.0.0.1:5174');
    await expect(page.getByRole('heading', { name: 'Restaurant administration' })).toBeVisible();
    await expect(page.getByText('Customer accounts cannot access orders or menu controls.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
    await expect(page.getByText('Live order board')).toHaveCount(0);
  });
});
