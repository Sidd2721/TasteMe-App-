# Final recovery checklist

Updated: 2026-12-08. “Verified” means observed by an automated local or production check; it does not claim a physical-device result.

| Requirement | Status | Evidence |
| --- | --- | --- |
| Customer authentication: guest, email/password, Google | Implemented | Production auth settings report all three providers enabled; Android callback uses the existing approved scheme. |
| Guest-to-account continuity | Implemented; production request rate-limited | Anonymous-session upgrade uses `auth.updateUser` and preserves the user ID. A live probe hit Supabase email rate limiting (HTTP 429), so final production confirmation must wait for that window to reset. |
| Customer/admin separation | Verified | Local RLS test: customer saw one own order; assigned staff saw only its branch; customer staff action returned 403. |
| Atomic server-authoritative checkout | Verified | Local and production duplicate requests returned the same order; duplicate request groups were zero. |
| Two outlets with truthful data | Verified | Two active branches exist and are visibly labelled `SIMULATED DEMO OUTLET`; no operating address or coordinates are claimed. |
| Location consent and manual fallback | Implemented | Android includes location permissions; UI requests only after the user taps location and keeps manual outlet selection available. |
| Customer-domain QR and scan/manual path | Verified | QR uses `https://tabletaste-customer-demo.pages.dev/t/{branch}/{table}`; manifest and hosted app-link metadata match the release certificate. |
| Stripe Checkout session | Verified | Production protected function returned a genuine `checkout.stripe.com` Sandbox session URL. |
| Stripe success synchronization | Verified | Signed production Sandbox-format webhook marked the order paid and generated one receipt. |
| Stripe failure synchronization | Verified | Signed production failed-payment event marked the order failed without a receipt. |
| Invalid/duplicate webhook safety | Verified | Invalid signature returned 400; duplicate signed event was accepted idempotently. |
| Cloud order history and events | Verified | Production/local order creation persisted; paid receipt and status events were created. |
| Native receipt PDF/share | Implemented | `jsPDF`, Capacitor Filesystem, and Capacitor Share are synchronized into Android. |
| Story, privacy, terms, data export/delete | Implemented | Public `/privacy` and `/terms` return 200; profile has export/delete controls; Story cites public TasteMe source without affiliation claim. |
| Customer five-tab usability | Verified | Updated Playwright guest test passed Home, Menu, Locations, Orders, Profile, and QR UI. |
| Admin gate and operations | Verified locally | Browser test passed the role gate; local staff workflow verified outlet-scoped paid-order status actions. |
| Customer/admin web hosting | Verified | Production customer, legal, QR, App Links, and admin URLs returned HTTP 200. |
| Signed release APK | Verified | v2 signature, package ID, v0.2.0, permissions, certificate, and SHA-256 inspected with Android tools. |
| Physical APK install/use | Needs human device | No connected device or installed emulator was available. |
| Interactive Stripe card submission | Needs confirmation | Financial-action confirmation is required immediately before submitting even a test card. |
