# TableTaste recovery progress

Updated: 2026-12-08 (Asia/Kolkata)

## Completed

- Applied migration `202612080002_recovery_foundation.sql` to the production Supabase project. It adds two explicitly labelled simulated UAE demo outlets, atomic/idempotent ordering, branch-scoped RLS, order events, immutable paid receipts, and Stripe webhook idempotency.
- Deployed `create-order`, `create-stripe-checkout`, `stripe-webhook`, `update-order-status`, and `delete-my-account` to production.
- Updated protected function origins for the customer site, admin site, and Android WebView.
- Published the rebuilt customer site at `https://main.tabletaste-customer-demo.pages.dev` and the admin site at `https://main.tabletaste-admin-demo.pages.dev`.
- Implemented customer email/guest/Google entry, guest-account upgrade logic, two simulated outlet choices, location consent, customer-domain QR validation, live order history, receipts, privacy controls, sourced Story content, and five-tab navigation.
- Implemented protected admin sign-in, outlet scope, live paid-order board, menu availability/price controls, and customer-domain table QR generation.
- Built a new signed Android release: `com.tabletaste.standindemo`, version `0.2.0`, APK SHA-256 `CE84FC1279F96B9F959EE618C0813B2B22E5D7B39DF34CB51D61BD0D19C2BB3D`.

## Verification evidence

- Local Supabase migration reset completed repeatedly with all migrations applied.
- Local role, atomic-order, receipt, status, and RPC-permission tests passed.
- Production anonymous-order smoke test, Stripe Checkout session creation, signed webhook success/failure, receipt, invalid-signature rejection, and CORS tests passed.
- Shared tests, content validation, pricing verification, release safeguards, production dependency audit, browser e2e suite, customer/admin builds, and signed APK inspection passed.

## Open verification limits

- No Android phone is connected and no Android emulator is installed; install-and-use testing of the final APK needs a physical device or an emulator.
- The available Supabase token lacks `project_admin_write`, so it cannot modify Auth redirect rules or turn on `security_manual_linking_enabled`. Existing email, anonymous, and Google providers are enabled; the Android Google flow uses the already-allowed `tabletaste://auth/callback` callback.
- A browser-driven Stripe Checkout card submission needs explicit confirmation at the final test-payment button. The deployed Checkout creation and signed success/failure webhook paths have been verified without a card submission.
- A production anonymous-to-email upgrade request was rate-limited by Supabase's email sender (HTTP 429). The same in-place `auth.updateUser` path is implemented and must be repeated after the email-rate window resets.
