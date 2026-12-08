# Premium refinement test matrix — 2026-12-09

All statuses below are evidence from this workspace. “Local” means the isolated Docker/Supabase stack, never the hosted customer project.

| Pass | Check | Result | Evidence |
| --- | --- | --- | --- |
| 1 | TypeScript, unit, content, pricing, release, vulnerability checks | Passed | Customer/admin type checks passed; shared tests 2/2; 69 menu items; `npm audit --omit=dev` reported 0 vulnerabilities. |
| 1 | Browser customer/admin/visual suite | Passed | 5/5 Playwright tests: legal pages, five tabs, outlet data, QR confirmation, dine-in selection, checkout disclosure, admin gate, responsive review. |
| 1 | Local migration application | Passed | `supabase db push --local` applied `202612090001_premium_checkout_hardening.sql` and `202612090002_edge_rate_limits.sql` without a reset. |
| 1 | Fulfillment contract rejection | Passed | Edge requests returned 400 for dine-in without a table and pickup with a table; unauthenticated request returned 401. |
| 1 | Quick Demo happy path | Passed | Isolated order creation returned 201; simulated payment returned 200; receipt says `Quick Demo Payment — simulated`; numeric code was absent from the receipt snapshot. |
| 1 | Rate limit | Passed | Fifteen malformed authenticated order attempts returned validation 400; the sixteenth returned 429. |
| 1 | Android native packaging | Passed (debug only) | `assembleDebug` built v0.3.0 / code 3; `aapt` confirmed package and the fine-location permission is absent. |
| 2 | Hardening safeguards | Passed | `npm run verify:hardening` passed 13/13 checks. |
| 2 | Production web builds | Passed | Customer and admin Vite builds completed successfully. Customer receipt PDF code is in a deferred chunk. |
| 2 | Browser regression suite after full source set | Passed | 5/5 Playwright tests in 28.5 seconds against a freshly restarted preserved local stack. |
| 2 | Signed release guard | Passed as a safety gate | `assembleRelease` refused to build because the required signing environment variables are not present. No fallback/debug signing occurred. |

## Verification limitations

- The active Supabase CLI session receives HTTP 403 before linked migration inspection. New migrations and functions were therefore **not** deployed to the hosted project.
- Cloudflare authentication is valid, but the customer/admin web apps were intentionally not republished without their matching hosted backend contract.
- No Android device or emulator is attached. Physical install, camera QR scan, app links, notification prompt, and share sheet remain untested.
- No real Stripe Sandbox card was submitted. That action needs a deployable hosted backend and the required confirmation immediately before submission.
