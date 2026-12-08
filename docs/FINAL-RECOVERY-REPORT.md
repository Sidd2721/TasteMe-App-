# TableTaste final recovery report

Updated: 2026-12-08 (Asia/Kolkata)

## Delivered system

TableTaste is now a cloud-connected, Android-first restaurant demonstration with a customer application, a protected restaurant administration application, and a Supabase backend.

- Customer web: `https://tabletaste-customer-demo.pages.dev`
- Customer deployment alias: `https://main.tabletaste-customer-demo.pages.dev`
- Admin web: `https://tabletaste-admin-demo.pages.dev`
- Admin deployment alias: `https://main.tabletaste-admin-demo.pages.dev`
- Android release APK: `android/app/build/outputs/apk/release/app-release.apk`

The customer experience supports guest/email/Google entry, source-backed Story content, two clearly simulated outlets, manual-or-consented location selection, QR table links, a live menu/cart, Stripe Sandbox handoff, cloud orders, live status events, receipt PDF/share, privacy choices, export, and account deletion. The administrator experience requires a staff/admin profile and scopes operational data and writes to its assigned outlet.

## Architecture

```text
Customer web / Android APK
  -> Supabase Auth (guest, email, Google)
  -> protected Edge Functions
  -> atomic database RPC + RLS
  -> orders, events, payments, receipts
  <- Supabase Realtime status updates

Stripe Sandbox Checkout
  -> signed stripe-webhook Edge Function
  -> idempotent payment synchronization
  -> paid receipt + kitchen-visible order

Admin web
  -> staff/admin profile gate + branch-scoped RLS
  -> paid order board / menu controls / customer-domain QR
```

## Verification summary

The recovery was verified twice.

1. Local integration pass: migrations applied from a clean database; atomic order retry persisted one record; customer/staff RLS isolation passed; payment confirmation created receipt/events; unauthorized staff update was rejected; public RPC execution was blocked.
2. Production pass: active demo outlets loaded; anonymous session and idempotent cloud order creation passed; Stripe Checkout session creation passed; signed production success/failure webhooks synchronized payment status correctly; invalid signature was rejected; receipt creation passed; hosted routes and App Links metadata returned HTTP 200; Google authorization returned a 302 redirect.

Automated checks also passed: shared unit tests (2/2), content validation (10 categories, 69 menu items), pricing verification, release safeguards, production dependency audit (0 vulnerabilities), and browser e2e tests (4/4). The signed APK was verified with `apksigner` and `aapt`.

## Release identity

- Package: `com.tabletaste.standindemo`
- App version: `0.2.0` (version code 2)
- Release certificate SHA-256: `91:EF:27:2D:F0:09:A5:4A:06:87:0D:95:BB:31:19:21:E8:8D:40:24:D5:6E:FA:C5:55:D0:76:D1:E8:3B:FA:77`
- APK SHA-256: `CE84FC1279F96B9F959EE618C0813B2B22E5D7B39DF34CB51D61BD0D19C2BB3D`

## Remaining human-only checks

No client Android hardware or emulator was available, so installation, Android permission prompts, physical QR scan, receipt share target, and final app-link handling must be checked on one Android device. Additionally, a browser-driven Stripe test-card submission requires confirmation immediately before submitting the test payment; the checkout creation and secure webhook behavior are already verified.

The anonymous-to-email conversion request reached the production Auth endpoint but was rate-limited by Supabase's email sender (HTTP 429). The app's in-place conversion code is implemented; repeat that one live check after the Auth email rate window resets.

The supplied Supabase token can deploy database/functions/secrets but lacks the Management API `project_admin_write` permission. That prevents editing redirect allow-lists and the manual-linking setting via API. Existing Auth providers are enabled; the app uses the current approved Android callback scheme.
