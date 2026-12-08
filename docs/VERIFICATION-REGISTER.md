# Verification Register

Checked: 2026-12-08 (Asia/Kolkata)

| Claim | Official source | Result |
| --- | --- | --- |
| Capacitor 9 supports the official barcode-scanner 4.x plugin | https://capacitorjs.com/docs/apis | **Verified.** The app uses Capacitor 9.1 and `@capacitor/barcode-scanner` 4.0.1. |
| Android command-line tools provide `sdkmanager` | https://developer.android.com/tools | **Verified.** Official command-line tools, platform 37.0, build-tools 37.0.0 and platform-tools are installed. |
| Android target API 37 configuration is buildable | Android SDK/Gradle local build output | **Verified.** Debug APK compiled and reported target/compile SDK 37. |
| Current Capacitor 8 package family can be pinned exactly | npm registry package metadata, queried 2026-12-07 | **Verified.** Core/CLI/Android 8.6.3; App 8.1.2; Splash Screen 8.0.2; Haptics 8.0.2; Local Notifications 8.3.1; Network 8.0.1; Keyboard 8.0.6; Preferences 8.0.1. |
| `@capacitor-mlkit/barcode-scanning` current version is 8.2.2 and needs camera permission plus ML Kit manifest metadata | https://github.com/capawesome-team/capacitor-mlkit/blob/main/packages/barcode-scanning/README.md | **Verified.** Version 8.2.2 will be pinned; manifest integration will be tested during Android packaging. |
| Supabase anonymous sign-in is available | https://supabase.com/docs/guides/auth/auth-anonymous | **Verified.** It will be enabled for demo checkout after a dedicated demo project exists. |
| Supabase Free projects can pause after seven days of low activity; Pro starts at USD 25/month | https://supabase.com/docs/guides/platform/free-project-pausing and https://supabase.com/pricing | **Verified.** A paid-plan versus keep-alive choice remains an H1 decision. |
| Built-in Supabase email delivery is limited and unsuitable for client traffic | https://supabase.com/docs/guides/auth/rate-limits | **Verified.** Current built-in limit is two emails per hour per project. Demo will avoid confirmation mail and favour anonymous checkout. |
| Supabase Postgres Changes evaluates RLS policies for each subscriber | https://supabase.com/docs/guides/realtime/postgres-changes | **Verified.** Realtime subscriptions will use explicit, tested RLS policies and reconnect/refetch behaviour. |
| Stripe can charge in over 135 currencies, but the final gateway choice depends on client country and currency | https://docs.stripe.com/currencies | **Partly verified.** Country/currency have not been chosen, so this demo defaults to a server-side mock payment flow. |
| Unbundled ML Kit barcode models use Google Play services; bundled models work immediately but add app size | https://developers.google.com/ml-kit/vision/barcode-scanning/android | **Verified.** The Android emulator used later must include Google Play services if using the unbundled scanner. |

## Implications

- Native Android tooling and SDK licences are installed and a verified debug APK has been built.
- Local web work, menu data processing, React applications, shared pricing, Supabase migrations and Edge Functions have been tested locally.
- Stripe sandbox suitability matches the supplied AED demo intent, but sandbox configuration requires access to the exact hosted Supabase project for secure secret storage and webhook deployment.
