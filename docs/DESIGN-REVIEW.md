# Web Design Review Results

Reviewed: 2026-12-07

| Item | Result |
| --- | --- |
| Targets | Customer `http://127.0.0.1:5173`; admin `http://127.0.0.1:5174` |
| Framework | React + Vite + TypeScript |
| Styling | Brand-token-driven CSS with Tailwind processing |
| Review passes | 2 |
| Tested viewports | 375 px, 768 px, 1280 px, 1920 px |
| Final automated result | 7 Playwright checks passed |

## Fixed findings

### P1 — Customer hero contrast at mobile width

- **Issue:** Decorative orange artwork crossed the hero heading at narrow widths.
- **Fix:** Repositioned the artwork so headings retain the dark card background and added explicit focus visibility.
- **Files:** `apps/customer/src/styles.css`

### P2 — Admin tablet layout

- **Issue:** The fixed full sidebar consumed too much room at tablet widths.
- **Fix:** Added an icon-only compact sidebar, fluid panel layouts, constrained drawers, and breakpoint-specific spacing.
- **Files:** `apps/admin/src/styles.css`

### P2 — Table QR was only a conceptual flow

- **Issue:** The initial preview described QR scanning but did not generate a scannable code.
- **Fix:** Added generated PNG QR codes for each table in both the customer table picker and an admin QR tools screen. Each QR encodes `/t/standin-demo/TABLE-0X`; opening the link preselects that table.
- **Files:** `packages/shared/src/table-links.ts`, `apps/customer/src/CustomerApp.tsx`, `apps/admin/src/AdminApp.tsx`

## Verification evidence

- Initial screenshots: `docs/test-runs/customer-preview.png`, `docs/test-runs/admin-preview.png`.
- Second-pass screenshots: `docs/test-runs/review-pass-2/`.
- `npm run test:e2e`: 7 passed, including generated-QR presence and table-link handling.
- `npm run build`, content check and release safeguard: pass.

## Known limit

The local QR encodes `127.0.0.1`, so another phone cannot access it. Once the customer preview is deployed, set `VITE_CUSTOMER_APP_URL` to the deployed HTTPS customer URL; the same generator will produce phone-scannable, deployment-ready codes.
