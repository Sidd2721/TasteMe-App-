#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = process.cwd();
const read = (path) => readFile(resolve(root, path), 'utf8');
const checks = [
  ['customer uses explicit fulfillment', 'apps/customer/src/CustomerApp.tsx', /fulfillment={fulfillment}/],
  ['customer labels simulated payment', 'apps/customer/src/CustomerApp.tsx', /Quick Demo Payment — simulated/],
  ['customer does not collect mock card input', 'apps/customer/src/CustomerApp.tsx', (text) => !/Documented mock card|cardNumber/.test(text)],
  ['QR requires confirmation component', 'apps/customer/src/CustomerApp.tsx', /TableConfirmationSheet/],
  ['receipt PDF is deferred', 'apps/customer/src/CustomerApp.tsx', /await import\('jspdf'\)/],
  ['customer headers include CSP', 'apps/customer/public/_headers', /Content-Security-Policy:/],
  ['admin headers include CSP', 'apps/admin/public/_headers', /Content-Security-Policy:/],
  ['Android fine location is absent', 'android/app/src/main/AndroidManifest.xml', (text) => !/ACCESS_FINE_LOCATION/.test(text)],
  ['Android version is 0.3.0', 'android/app/build.gradle', /versionName "0\.3\.0"/],
  ['checkout hardening migration exists', 'supabase/migrations/202612090001_premium_checkout_hardening.sql', /confirm_demo_payment/],
  ['rate-limit migration exists', 'supabase/migrations/202612090002_edge_rate_limits.sql', /consume_edge_rate_limit/],
  ['order transition map is server-side', 'supabase/functions/update-order-status/index.ts', /const transitions/],
  ['pickup branch scope is server-side', 'supabase/functions/verify-pickup/index.ts', /staff_branch_id !== order\.branch_id/],
];

for (const [label, path, expectation] of checks) {
  const text = await read(path);
  const passed = typeof expectation === 'function' ? expectation(text) : expectation.test(text);
  if (!passed) throw new Error(`Hardening check failed: ${label}`);
}

console.log(`Hardening checks passed (${checks.length}/${checks.length}).`);
