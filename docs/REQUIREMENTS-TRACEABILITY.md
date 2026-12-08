# Premium refinement acceptance matrix

Created: 2026-12-09 (Asia/Kolkata)  
Scope: TableTaste Stand-in demo — source, hosted web application, Supabase backend, and Android release.

Status meanings: **Gap** = confirmed missing or incomplete; **Needs verification** = implementation exists but lacks current evidence; **Blocked** = cannot be truthfully completed without a human-controlled external action; **Passed** = only assigned after two recorded verification passes.

| ID | Acceptance requirement | Baseline status | Evidence / next proof |
| --- | --- | --- | --- |
| A01 | Guest, email/password, Google entry with clear hierarchy and friendly errors | Gap | Customer auth screen has basic actions but no pending state or field-level validation. Implement and exercise browser flows. |
| A02 | Customer/admin roles are isolated | Needs verification | Existing RLS and role gate require regression tests after backend hardening. |
| A03 | QR links resolve only to the selected customer domain and require confirmation | Gap | Scanner applies a valid route immediately. Add confirmation and test valid/invalid/cross-branch routes. |
| A04 | Explicit dine-in and pickup choice persists through checkout | Gap | Server infers type from a table instead of accepting an explicit customer choice. Implement contract and database validation. |
| A05 | Location permission is requested only when usable branch coordinates exist; manual outlet selection always works | Gap | UI requests location despite the demo outlets publishing no coordinates. Make the unavailable state honest and remove unnecessary fine location permission. |
| A06 | Menu, modifiers, cart, pricing and unavailable-item feedback are responsive | Needs verification | Menu fetches broad modifier data and no cache/version guard. Optimise and cover branch switching. |
| A07 | Stripe Sandbox and Quick Demo are clearly separated; no card data enters the app/backend | Gap | Current fallback is card-like and named mock payment. Replace with a plainly labelled arbitrary numeric demo code flow. |
| A08 | Stripe return waits for authoritative payment state and communicates cancel/pending/failure | Gap | Current return opens Orders and refreshes once. Implement bounded polling and clear state messaging. |
| A09 | Paid order history, receipts and tracking are accurate | Needs verification | Existing flows require live verification after receipt/payment metadata changes. |
| A10 | Admin can work only within its assigned outlet and follow valid order transitions | Gap | Pickup verification lacks branch comparison; status function permits invalid jumps. Fix server-side and test denial paths. |
| A11 | Admin UI has no dead controls or browser prompt-based core actions | Gap | Bell/more controls and price prompt require removal or replacement with accessible controls. |
| A12 | Dialogs, focus, Escape/back behaviour, reduced motion and touch targets meet mobile accessibility expectations | Gap | Sheets lack focus management and background/keyboard behaviour. Implement shared accessible dialog mechanics and recheck keyboard flow. |
| A13 | Navigation is visually correct at five tabs, routes are predictable, and loading/errors are informative | Gap | Five buttons render in a four-column grid; views are not route-backed. Correct layout and add live status feedback. |
| A14 | Initial load, search, menu queries, Realtime updates, and admin board do not refetch excessive data | Gap | Static PDF import inflates customer entry bundle; broad menu queries and full refresh subscriptions need optimisation. |
| A15 | Security headers, CORS, server-authoritative pricing, idempotency, rate controls and audit evidence are present | Gap | Required headers and state/rate hardening are not yet demonstrated. Add versioned config/migration/tests. |
| A16 | Cloudflare customer/admin deployment is verified with correct redirect/app-link routes | Needs verification | Previously hosted paths must be rechecked after deployment; auth redirect editing may need owner access. |
| A17 | Android package has only necessary permissions, secure signing, updated version and a valid installable release APK | Passed for artifact validation | v0.3.0/code 3 signed APK has matching baseline certificate, archive read check and Android-tool inspection. Physical install remains A19. |
| A18 | Automated test infrastructure runs in an isolated environment and both test passes are recorded | Gap | Local E2E depends on an unavailable local Supabase service. Repair deterministic setup or report the genuine blocker. |
| A19 | Physical Android install, QR camera, native receipt share and final real Stripe card submission | Blocked | These require a connected device and explicit confirmation at the financial test submission point. |

No row may be changed to **Passed** without dated command output, a browser/API result, or Android-tool inspection recorded in the final test report.

## 2026-12-09 evidence update

Local verification passed for A01–A15 and A18 where their acceptance criterion can be exercised without hosted deployment or a physical Android device. A16 remains **Blocked** until Supabase deployment access is restored; A17 passed signed-artifact verification for v0.3.0; A19 remains **Blocked** pending device access and an explicitly confirmed Sandbox card submission. See `TEST-MATRIX-20261209.md` and `RELEASE-v0.3.0.md` for dated evidence.
