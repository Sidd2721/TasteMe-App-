# TableTaste handover — current engineering state

## System shape

```text
Customer web / Android bundle
  -> Supabase Auth (guest, email/password, Google)
  -> protected Edge Functions
  -> Postgres with RLS, atomic ordering, payments, receipts and events
  <- Realtime order updates

Stripe Sandbox -> signed webhook -> paid order / immutable receipt
Quick Demo Payment -> protected simulated-payment function -> labelled demo receipt

Admin web -> staff/admin role gate -> assigned-outlet operations only
```

## Relevant files

- Customer: `apps/customer/src/CustomerApp.tsx`, `apps/customer/src/backend.ts`
- Admin: `apps/admin/src/AdminApp.tsx`, `apps/admin/src/backend.ts`
- Database: `supabase/migrations/202612090001_premium_checkout_hardening.sql`, `supabase/migrations/202612090002_edge_rate_limits.sql`
- Functions: `supabase/functions/create-order`, `mock-payment`, `verify-pickup`, `update-order-status`
- Android: `android/app/build.gradle`, `android/app/src/main/AndroidManifest.xml`
- Security headers: `apps/customer/public/_headers`, `apps/admin/public/_headers`

## Safe release procedure after blockers clear

1. Apply the two additive migrations and deploy the updated Edge Functions.
2. Rebuild customer/admin web outputs and publish both Cloudflare Pages projects.
3. Confirm deployed headers, auth redirects, QR app-link JSON, customer/admin routes, and protected function behavior.
4. Build with existing signing credentials using the v0.3.0 configuration. Verify with `apksigner` and `aapt`.
5. Install on an Android device and test camera QR, app links, permission prompts, receipt share, and Stripe Sandbox only after confirmation at the final test-payment step.

Do not substitute the debug QA APK for the signed release artifact.
