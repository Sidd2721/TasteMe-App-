# Client Demo App — Delivery Plan

## Mission

Deliver an Android-first, installable demo ordering app and companion web admin dashboard. The client must be able to scan a table QR code, customise and place a test order, pay using a clearly labelled simulated payment flow, and see real-time status changes. This is a production-shaped foundation, not throwaway work.

## Scope and safety rails

- The demo uses `CONTENT_PROFILE=standin` until client assets are supplied and approved. Tasteme is a reference source only; no client-named build may contain its name or assets.
- No real money, live customers, Play Store release, delivery, real refunds, iOS build, or full Arabic/RTL implementation is included in this demo.
- Prices use integer minor units only. VAT is calculated server-side using the documented branch rule.
- Test payment never stores raw card data and only accepts the designated demo card.
- Supabase URL and publishable key may ship; privileged keys stay in server-side environments only.
- User roles live in protected database profiles, with RLS on every table. Client-supplied totals are ignored.
- Remote project creation, paid plans, legal terms (other than SDK licences after approval), and destructive database actions require the relevant human gate.

## Required architecture

`npm` workspaces monorepo:

```text
apps/customer     React + Vite + TypeScript + Tailwind + Capacitor 8
apps/admin        React + Vite + TypeScript + Tailwind web dashboard
apps/install      Static APK install page, separate from the Android app
packages/shared   Price calculator and shared types
supabase/         Migrations, functions and seed tooling
scripts/          Validation, release and content-copy scripts
docs/             Evidence, handover and project tracking
brand/            Brand tokens
seed/             Menu data and optimised images
```

The customer experience includes safe-area support, accessible 48 px minimum controls, loading/empty/error/offline/sold-out states, offline menu caching without a service worker, a scanner with manual fallback, and a bottom-tab mobile layout. The admin includes protected login, a real-time order board, menu management, dashboards, QR tools and demo reset.

## Required data and security model

The database contains `branches`, `tables`, `categories`, `items`, `modifier_groups`, `modifiers`, `item_modifier_groups`, `banners`, `profiles`, `orders`, `order_items`, `order_item_modifiers`, `payments`, `favourites`, `dashboard_layouts` and `audit_log`. Any additions are recorded in `docs/DEVIATIONS.md`.

Orders support `placed`, `accepted`, `preparing`, `ready`, `completed`, and `cancelled`; payment statuses are `unpaid`, `paid`, and `failed`. The admin board shows paid orders only. The shared TypeScript price calculator is copied into edge-function shared code and hash checked in CI. The order function accepts identifiers and quantities only, recalculates from database state, applies VAT, rejects sold-out products, and never trusts a client total.

## Delivery phases

1. **Pre-flight** — verify toolchain and official-source assumptions, scaffold the workspace, prove a blank Capacitor app can build/run, then collect H1 inputs.
2. **Seed and brand** — collect permitted stand-in menu data, create `seed/menu.json`, image assets, tokens and content-gap report.
3. **Database and foundation** — migrations, RLS, seed loader, shared pricing and branded application foundations.
4. **Browse, customise and cart** — complete customer browsing flow, customisers, cart calculations and web preview.
5. **Auth, checkout, payment and orders** — guest/email access, secure checkout and clearly labelled mock payment.
6. **Admin and real time** — live order board, menu manager, customer tracking and latency evidence.
7. **QR, dashboard, portal, reset and labelling** — scanner, printable QRs, dashboard, customer area, reset and demo disclosures.
8. **Android packaging** — native configuration, signing, install page and emulator/physical-device verification.
9. **QA and handover** — security sweep, two clean automated runs, test script, handover, presenter script, decision sheet and independent audit.

## Human gates

- **H1, after pre-flight:** permanent app identity; client/site/location/tax inputs; approved assets/content source and permission; Android SDK licence approval; Supabase demo-window decision.
- **H2, after preview deployment:** share its URL while continuing work.
- **H3, before native build:** confirm permanent application ID.
- **H4, package phase:** physical-phone checks and keystore-backup steps are completed by the user.
- **H5, handover:** client asset swap is confirmed before a client build.

## Evidence rule

Every completed task is built and tested. Commands and unaltered outputs are saved under `docs/test-runs/`; tests requiring people, physical hardware, printers or accounts are expressly marked **NEEDS HUMAN** with repeatable steps. `docs/PROGRESS.md` is updated after each task. The full acceptance register remains the authoritative brief supplied with this project on 2026-12-07.
