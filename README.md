# TableTaste Stand-in Demo

An Android-first restaurant ordering demonstration for the UAE market. The current content profile is `standin`: it uses permitted stand-in content and is intentionally separate from a future client-branded production release.

## Architecture

```text
Customer web / Android app
  -> Supabase Auth and protected Edge Functions
  -> Postgres with Row Level Security, orders, receipts and events
  <- Realtime order updates

Stripe Sandbox -> signed webhook -> payment state and receipt
Quick Demo Payment -> labelled simulated receipt (no card data)

Admin web -> staff role gate -> assigned-outlet operations
```

| Area | Location |
| --- | --- |
| Customer experience | `apps/customer` |
| Restaurant administration | `apps/admin` |
| Shared pricing and domain types | `packages/shared` |
| Database migrations and Edge Functions | `supabase` |
| Android Capacitor application | `android` |
| Test suites | `tests` |
| Engineering and release evidence | `docs` |

## Local development

```powershell
npm ci
Copy-Item apps/customer/.env.example apps/customer/.env.local
npm run dev:customer
npm run dev:admin
```

Customer preview: `http://127.0.0.1:5173`  
Admin preview: `http://127.0.0.1:5174`

## Verification

```powershell
npm test
npm run verify:hardening
npm run build
npm run check:release
npm run test:e2e
```

The GitHub Actions workflow runs the portable checks on every push and pull request.

## Android release

The verified local v0.3.0 signed APK is deliberately excluded from source control, as are all keystores and local signing secrets. Release evidence, checksum and current limitations are documented in [docs/RELEASE-v0.3.0.md](docs/RELEASE-v0.3.0.md).

## Release boundary

No client-named release may be built until the profile changes to `client`, approved client assets replace stand-in source data, and `CLIENT_BUILD=true npm run check:release` passes.
