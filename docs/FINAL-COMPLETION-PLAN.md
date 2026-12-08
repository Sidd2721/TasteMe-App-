# TableTaste delivery record

Updated: 2026-12-08 (Asia/Kolkata)

## Delivered

| Deliverable | State | Evidence |
| --- | --- | --- |
| Customer web app | Published | https://tabletaste-customer-demo.pages.dev returns HTTP 200. |
| Administrator web app | Published | https://tabletaste-admin-demo.pages.dev returns HTTP 200. |
| Supabase schema and seed data | Deployed | Four migrations are applied to project `sdaikcsgytnnragxgvxr`; the UAE/AED stand-in menu, tables and modifiers are seeded without deleting data. |
| Server functions | Deployed | `create-order`, `mock-payment`, `verify-pickup`, `demo-reset`, `create-stripe-checkout`, and `stripe-webhook` are deployed. Direct unauthenticated requests were correctly rejected. |
| Customer checkout UI | Implemented | Creates cloud orders, has an in-app demo-card path and a Stripe Sandbox hand-off. No card data is sent to or stored by the app. |
| Android release APK | Built and signed | `android/app/build/outputs/apk/release/app-release.apk`; package `com.tabletaste.standindemo`, version `0.1.0`, Android min SDK 26 / target SDK 37. |
| Privacy and permissions | Implemented | In-app privacy/terms copy; camera permission only for QR scanning; no location permission. |

## Final verification

Two independent checks were run on the final APK.

1. Android `apksigner` verified the APK's v2 signature with one 4096-bit RSA signer. The APK SHA-256 is `814C8DBB66405E39AB878AE942F660E2CAF73CA9B609FE7E012037194C1F519B`.
2. Android `aapt` confirmed the package identity, app label, SDK levels, and only INTERNET, CAMERA and network-state permissions. A separate ZIP inspection confirmed the embedded hosted Supabase URL, Stripe checkout flow and privacy copy.

Supporting checks:

- Shared pricing tests: 2/2 passed.
- Content validation: 10 categories and 69 menu items passed.
- Release safeguard: passed.
- Production dependency audit: zero vulnerabilities.
- Customer and admin public URLs: HTTP 200.
- Protected order function: HTTP 401 without user credentials.
- Unsigned Stripe webhook: HTTP 400, confirming signature enforcement.
- Stripe Sandbox API access: verified; the webhook destination targets the deployed `stripe-webhook` function.

## Genuine completion gates

The supplied Supabase access token can manage database migrations, Edge Functions and secrets, but the Supabase Management API returned HTTP 403 when enabling anonymous sign-in and configuring Google Auth. It lacks the `auth_config_write` and `project_admin_write` scopes.

Until an owner enables anonymous sign-in (or another customer login method) and configures Google in the Supabase dashboard, live customer checkout cannot create a session. That prevents a truthful end-to-end Stripe successful/failed payment test against the hosted application. Google OAuth also requires the redirect URI `https://sdaikcsgytnnragxgvxr.supabase.co/auth/v1/callback` to be saved in the matching Google Cloud OAuth client.

The administrator app is publicly hosted, but a real administrator account has not been designated. Do not assign an administrator role until the restaurant supplies the intended staff user's authenticated identity.

## Signing-key custody

The release signing key and its Windows user-protected password are excluded from version control. Before client distribution or Play Store work, export and store the key and recovery details in the client's approved secret manager; loss of the signing key prevents future updates to this app identity.
