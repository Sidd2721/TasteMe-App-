# Phase 0 pre-flight evidence

Run date: 2026-12-07 (Asia/Kolkata)

## Local tool inventory

Command used:

```powershell
node --version; npm --version; git --version; java -version
adb version; sdkmanager --version; gh --version; supabase --version
netlify --version; docker --version; npx playwright --version
```

Observed result:

- Node `v26.5.1`; npm `11.17.0`; Git `2.52.0.windows.1`; Java `21.0.12.1`.
- GitHub CLI `2.96.0`; Supabase CLI `2.115.0`; Netlify CLI `27.3.1`; Docker `29.2.1`; Playwright `1.65.2`.
- `ANDROID_HOME`/`ANDROID_SDK_ROOT` are unset. `adb`, `sdkmanager`, Gradle, Android Studio, Vercel CLI and Wrangler are unavailable.
- GitHub has only invalid saved credentials. Netlify is authenticated but no site is linked. Supabase CLI can enumerate existing projects, but this project is not linked and no existing project was altered.
- `https://tasteme.in/robots.txt` and `https://tasteme.in/sitemap.xml` each returned HTTP 404.

## Phase 0 acceptance status

| Check | Result |
| --- | --- |
| Required web/development tooling | **Partly ready** |
| Android SDK, platform tools, API 36 and Play-enabled emulator | **Not ready — H1 licence approval needed before installation** |
| Blank Capacitor app runs on emulator | **NEEDS HUMAN / pending Android toolchain** |
| Verification register | **Complete** |
| Remote GitHub/Supabase demo project | **Deferred — permanent slug not supplied; no remote resources created** |

No claim of a passed Android build or device test is made by this record.
