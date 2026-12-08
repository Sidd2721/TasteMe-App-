# Final defect register

Opened: 2026-12-09 (Asia/Kolkata)  
Source of truth: inspected source and executable checks, not earlier completion summaries.

| ID | Priority | Confirmed defect | Planned resolution | Acceptance evidence |
| --- | --- | --- | --- | --- |
| TT-001 | P0 | Five navigation buttons use a four-column layout. | Make the grid genuinely five-column and validate narrow mobile widths. | Playwright mobile screenshot and tab click assertions. |
| TT-002 | P0 | Checkout infers dine-in/pickup from a selected table. | Require an explicit fulfillment choice and reject incompatible server requests. | UI and protected-function tests. |
| TT-003 | P0 | “Mock” payment is card-like and can be mistaken for a payment method. | Rename/rebuild as **Quick Demo Payment**, accept only an arbitrary numeric demo code, discard it, and label it simulated. | Source inspection and end-to-end order test. |
| TT-004 | P0 | Native Stripe return only refreshes once and gives no authoritative pending/cancel result. | Add bounded order-status confirmation with accessible progress/error state. | Unit/browser flow using pending/paid/failed responses. |
| TT-005 | P0 | QR route is applied without the customer confirming the selected table. | Add a table confirmation step and cross-branch validation. | Scanner/manual route browser tests. |
| TT-006 | P0 | Pickup verification can be performed by staff outside the order branch. | Enforce role and branch equality in the Edge Function. | Function denial/allow tests. |
| TT-007 | P0 | Order status endpoint allows illegal state jumps. | Implement a server-side transition map with an auditable event. | Function transition matrix tests. |
| TT-008 | P1 | Authentication has generic backend errors, weak validation, and no submit lock. | Add friendly error mapping, inline validation, password visibility, and busy controls for customer and admin. | Keyboard/browser sign-in tests. |
| TT-009 | P1 | Location permission is requested although demo branches have no approved coordinates. | Disable the action with an honest reason; only request coarse permission for usable coordinates. | UI test and manifest inspection. |
| TT-010 | P1 | Sheets lack focus trapping, Escape/back close, focus return and labelled live feedback. | Introduce reusable accessible dialog behaviour. | Keyboard and accessibility smoke checks. |
| TT-011 | P1 | Customer entry bundle statically imports PDF generation; menu reads broad modifier datasets; updates reload whole lists. | Defer receipt code, scope data, cache menu responses and debounce/refetch narrowly. | Production build manifest comparison and fetch tests. |
| TT-012 | P1 | Admin has non-functional icon controls and a browser prompt for price changes. | Remove dead controls; replace prompt with an in-app dialog. | Admin interaction tests. |
| TT-013 | P1 | Page protection headers and explicit deployment controls are absent from source. | Add Cloudflare Pages headers and deployment verification script. | HTTP header capture after deployment. |
| TT-014 | P1 | Existing test environment fails when local Supabase/Docker is unavailable. | Add deterministic preflight and separate live-safe checks from isolated integration checks. | Reproducible test command results. |
| TT-015 | P2 | View state is not URL-backed and several feedback messages are not announced. | Add lightweight route state and `aria-live` status updates. | Browser navigation/back and screen-reader smoke review. |
| TT-016 | P2 | Legacy reports contradict the deployed state and baseline version. | Replace release reporting with dated, evidence-only documents. | Final release report and test matrix. |

The register is intentionally conservative. Any unresolved P0/P1 issue prevents the label “Client Demo Ready.”

## 2026-12-09 implementation outcome

TT-001 through TT-012 were implemented locally and covered by source checks, browser tests, or isolated Edge Function tests. TT-013 is implemented in deployable source but awaits hosted header verification. TT-014 is repaired for normal use: Docker local-stack startup plus serial stateful browser checks are documented; a Docker Desktop engine failure was recovered during final verification. TT-015 has only partial URL-state coverage and TT-016 is resolved by the dated evidence-only release/test/handover documents.

The remaining client-readiness blockers are external deployment/signing/device gates, recorded in `FINAL-PREMIUM-RELEASE-REPORT.md`.
