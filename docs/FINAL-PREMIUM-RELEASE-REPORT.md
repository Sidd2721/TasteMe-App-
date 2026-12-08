# TableTaste premium refinement release report

Updated: 2026-12-09 (Asia/Kolkata)

## Current release classification

**Signed local stand-in release verified; hosted Client Demo remains blocked.**

The premium refinement is implemented and verified in an isolated local environment. The v0.3.0 signed stand-in APK is now available and its certificate matches the v0.2.0 baseline. It is not truthful to call the hosted system client-ready because the Supabase update and Cloudflare deployment remain blocked by external project access, and no physical Android device is available for install testing.

## Completed refinement

- Customer: clearer guest-first login, inline validation/busy states, five-tab layout, accessible sheets, QR table confirmation, explicit pickup/dine-in selection, location permission only when approved coordinates exist, live status feedback, and deferred PDF receipt code.
- Checkout: hosted Stripe Sandbox remains the primary option. The alternative is now explicitly **Quick Demo Payment — simulated**; it accepts only an arbitrary 4–12 digit code, discards it, never treats it as a card, and labels its receipt truthfully.
- Backend: additive migrations introduce `demo_simulated` payments, truthful receipt methods, supporting indexes, authenticated rate limits, outlet-bound pickup completion, and legal status transitions with optimistic concurrency.
- Admin: removed dead bell/sound controls, replaced browser price prompt with an in-app editor, added keyboard order-card access, narrowed Realtime refreshes, and improved staff sign-in affordances.
- Security/release: Cloudflare Pages headers, strict CORS source policy, Android fine-location removal, v0.3.0/code 3, hardening script, and CI workflow.

## Preserved artifacts

| Artifact | Location | Status |
| --- | --- | --- |
| Prior signed baseline | `release-output/baseline-20261209/tabletaste-standin-v0.2.0-baseline.apk` | Preserved rollback reference; SHA-256 recorded in the baseline checkpoint. |
| Refined debug QA package | `release-output/qa-20261209/tabletaste-standin-v0.3.0-debug-qa.apk` | Built and inspected; **debug-signed only — do not distribute to client**. |
| Signed client release | `release-output/client-20261209/tabletaste-standin-v0.3.0-client-release.apk` | Signed with the recovered existing TableTaste Stand-in identity; certificate matches v0.2.0 baseline. |

The debug QA package is package `com.tabletaste.standindemo`, version 0.3.0/code 3. It retains only INTERNET, CAMERA and COARSE_LOCATION among app-requested runtime permissions; notification-related permissions are contributed by the opted-in notification integration.

## Actual external blockers

1. **Supabase project access:** the active CLI session returns HTTP 403 before linked migration inspection. It cannot safely deploy the two new migrations or updated Edge Functions to the hosted project.
2. **Physical testing:** no device/emulator is attached.

Cloudflare OAuth is verified, but deployment is deliberately held until the matching Supabase backend can be deployed. Publishing this customer build first would make the new Quick Demo contract incompatible with the hosted Edge Function.

## Required next controlled actions

1. Re-authenticate the Supabase CLI with a project member that can inspect/apply migrations and deploy functions to `sdaikcsgytnnragxgvxr`.
2. Deploy migrations/functions, deploy matching Cloudflare customer/admin builds, run hosted smoke tests, and conduct the physical-device/confirmed Stripe Sandbox checks.

Detailed evidence is in [TEST-MATRIX-20261209.md](TEST-MATRIX-20261209.md).
