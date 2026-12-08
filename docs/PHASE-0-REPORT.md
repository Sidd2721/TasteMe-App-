# Phase 0 Report — Pre-flight and local foundation

## Files changed

- Monorepo workspace, customer/admin previews, static install scaffold and shared pricing package.
- Stand-in source scraper, menu seed, design tokens and content-gap report.
- Supabase configuration, migration, RLS policies and Edge Function foundation.
- Content/release safeguards, UI test suite, verification records and project documentation.

## Commands run

| Command | Result |
| --- | --- |
| `node scripts/scrape-standin-menu.mjs` | Pass — 10 categories and 69 items written to `seed/menu.json`. |
| `npm test` | Pass — 2 shared pricing/VAT tests. |
| `npm run build` | Pass — customer and admin production bundles built. |
| `npm run verify:content` | Pass — profile `standin`, 10 categories, 69 items. |
| `npm run sync:pricing` / `npm run verify:pricing` | Pass — shared and Edge Function pricing files have matching SHA-256 hashes. |
| `npm run check:release` | Pass — stand-in release safeguards. |
| `npm run test:e2e` | Pass — 4 browser flows in 11.2 seconds. |
| `supabase start` | NEEDS HUMAN — Docker Desktop daemon is not running; no schema was applied. |

## Tests

| ID / coverage | Verdict |
| --- | --- |
| T3 source seed counts | Pass for stand-in: 10 categories, 69 items. |
| T4 calculation sheet / shared calculation | Pass for calculator; hand sheet is in `docs/test-sheet-T4.md`. |
| Preview checkout approval and decline | Pass as clearly labelled local simulation. |
| Customer table code, customisation and cart | Pass. |
| Admin order transition and menu availability preview | Pass. |
| RLS negative tests, real-time latency, reset, signed APK, physical QR/camera/install tests | NEEDS HUMAN / pending H1 backend and Android setup. |

## Security notes

- Prices are integer minor units; the shared calculator is hash checked before deployment.
- The server-side create-order function ignores client totals and checks live database availability/prices.
- Test payment accepts only the specified test number and does not persist card or CVC data.
- Privileged keys are server-side only; CORS is explicit instead of wildcard.
- RLS is defined on each requested table. Role checks use a `SECURITY DEFINER` function with an empty search path, and self role changes are blocked.

## Open issues and next phase

- H1 inputs are required before any remote project, Android SDK installation, native app ID or client-branded artifact.
- Docker Desktop must be running to apply/test the migration locally.
- Existing GitHub credentials are invalid; reauthentication is needed only when creating the new demo repository.
- The stand-in dataset must be replaced before a client release.
