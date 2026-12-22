# NoorFlow — public mobile source (development)

NoorFlow is an Android-first React Native / Expo app for prayer tracking, prayer time reminders, Qibla, tasbih, and daily routines. This repository contains the separately prepared public mobile client for version 1.2.10. The private admin web app, dashboard, production service configuration, administrator contact details, and original signing material are not included.

## Development status

This is a work in progress, **not a verified production build**. The public client defaults to local mode. The full Android build is not yet verified. The bundled local source checks can be run without installing dependencies.

## Quick Android preview (Expo Go)

1. Download and extract the repository ZIP from GitHub (or clone it).
2. In a terminal opened in the project folder, install dependencies with `npm install`.
3. Run `npx expo start --clear`. Connect your Android phone and computer to the same Wi-Fi and scan the QR code from the Expo Go app. If a previous preview is cached, stop the server and restart using `npx expo start --clear --port 8082`.
4. Accept the in-app pledge and select **Continue as guest (preview)**. No Firebase configuration or Google account is required for this offline preview.

The maintainer confirmed the app opened and guest access worked on an Android phone. This is a basic preview check, not a full functional or native APK test. Native Google sign-in, cloud sync and system notifications are outside this preview. Do not run `npm audit fix --force` blindly; review dependency updates for Expo compatibility.

## Native development builds

1. Install compatible Node.js, Android Studio and JDK tooling for the versions in `package.json` and the Android Gradle files.
2. Run `npm ci` to restore dependencies. Do not share `node_modules` in commits.
3. Run `npm start` to start the Expo bundler. This project includes custom Android native modules, so use a native development build rather than assuming Expo Go supports every feature.
4. Android development builds require a local debug keystore at `android/app/debug.keystore`. Generate one locally using Android Studio or `keytool`; never commit signing material. Use your own application signing keys for releases.

## Verification

```sh
node scripts/verify_prayer_silence_v1_0_71.mjs
node scripts/verify_v1_0_72.mjs
```

These are static and logic checks, not emulator or device tests. The scripts passed on the prepared copy. Dependency downloads reported invalid tarballs during the build attempt; the full app build remains unverified.

## Cloud and privacy

The app deliberately has no production Firebase defaults. For a separate development project, use `.env.example` as a configuration template and supply your own Android service configuration if required. **Do not deploy the included candidate rules to production or connect real user data.** User documents need owner-scoped access, community rankings need a separate public projection, and chats need scoped queries. The current public client still needs those cloud migrations and emulator tests before multi-user features can be considered production-ready.

See `PUBLICATION-NOTES.md` for the remaining work. The private deployment and the old private repository are not part of this release.

## Licensing

NoorFlow's original public mobile-client code is offered under the [MIT License](LICENSE). The Expo template copyright notice is preserved. Third-party dependencies and assets retain their respective licenses; this license does not grant rights to unrelated third-party materials or to the separate private admin project.
