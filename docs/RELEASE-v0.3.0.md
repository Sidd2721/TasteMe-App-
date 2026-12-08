# TableTaste Stand-in v0.3.0 release record

Date: 2026-12-09 (Asia/Kolkata)

## Distribution artifact

The signed APK is intentionally not committed to Git. Its local delivery location is:

`release-output/client-20261209/tabletaste-standin-v0.3.0-client-release.apk`

| Property | Verified value |
| --- | --- |
| Application ID | `com.tabletaste.standindemo` |
| Version | `0.3.0` (version code `3`) |
| APK SHA-256 | `58AAA89763130DAA9CA41480549F4FFB92B8A5024ABD7B97080AD2C300FCD40F` |
| Signing alias | `tabletaste-release` |
| Certificate | Matches the v0.2.0 TableTaste Stand-in / Client Demo baseline certificate |

## Verification evidence

### Pass 1 — release artifact

- Gradle `assembleRelease` completed successfully.
- `apksigner verify --verbose --print-certs` confirmed the expected v2 signature and baseline certificate match.
- `aapt dump badging` confirmed package `com.tabletaste.standindemo`, version code `3`, version `0.3.0`.
- All 1,097 APK archive entries were read successfully.
- The release has no `ACCESS_FINE_LOCATION` permission; coarse location remains available for the documented outlet-selection capability.

### Pass 2 — application verification

- Unit tests: 2/2 passed.
- Hardening checks: 13/13 passed.
- Release safeguards passed.
- `npm audit --omit=dev`: 0 vulnerabilities.
- Playwright end-to-end suite: 5/5 passed, covering public legal access, five customer tabs, QR/table confirmation, admin sign-in gate, and responsive visual review.

## Known boundaries

- The certificate is the existing **TableTaste Stand-in / Client Demo** identity. It is appropriate for updates to this stand-in package because it matches the prior release; it is not evidence of a future client-branded production signing identity.
- No Android emulator or physical device is available on this workstation, so an install-and-launch test remains outstanding.
- Supabase project access and matching Cloudflare deployment are still required for a hosted end-to-end release. This source repository does not claim those external deployments are complete.
