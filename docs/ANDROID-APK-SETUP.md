# Android APK setup

## Verified local engineering artifact

`android/app/build/outputs/apk/debug/app-debug.apk` is a successfully built debug APK with:

- application ID: `com.tabletaste.standindemo`
- application name: `TableTaste Stand-in`
- version: `0.1.0` (version code 1)
- min SDK 26; target and compile SDK 37
- valid Android APK Signature Scheme v2 debug signature
- official Capacitor barcode scanner, browser, app, network, preferences, and share plugins

The debug APK must not be handed to a client as the final release: it embeds the local development backend until the hosted Supabase project is deployed.

## Installed local tools

- Java 21
- Android Studio
- Official Android SDK command-line tools
- Android platform 37.0, build-tools 37.0.0 and platform-tools
- Approved Android SDK licences

## Remaining release requirements

1. Access to the supplied hosted Supabase project so the production backend and environment can be deployed.
2. A client-controlled release signing keystore and password-custody decision.
3. Production `apps/customer/.env.production` containing only the hosted Supabase URL and publishable key.
4. A physical Android-device smoke test for installation, camera permission, QR scan, checkout, and deep links.

## Commands

```powershell
npm run apk:sync
cd android
.\gradlew.bat assembleDebug
```

`apk:sync` intentionally refuses localhost production configuration. This protects the final release from being built against a developer machine.
