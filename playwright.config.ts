import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  retries: 0,
  // The suite creates real anonymous users against one local Auth service. Serial
  // execution keeps that stateful integration check deterministic on developer PCs.
  workers: 1,
  reporter: [['list'], ['html', { outputFolder: 'docs/test-runs/playwright-report', open: 'never' }]],
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'customer-mobile', testMatch: '**/customer.spec.ts', use: { ...devices['Pixel 5'] } },
    { name: 'admin-desktop', testMatch: '**/admin.spec.ts', use: { ...devices['Desktop Chrome'] } },
    { name: 'visual-review', testMatch: '**/visual-review.spec.ts', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: [
    { command: 'npm run dev:customer', url: 'http://127.0.0.1:5173', reuseExistingServer: true, timeout: 30_000 },
    { command: 'npm run dev:admin', url: 'http://127.0.0.1:5174', reuseExistingServer: true, timeout: 30_000 },
  ],
});
