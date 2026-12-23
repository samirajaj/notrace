<p align="center">
  <img src="assets/branding/app-icon.svg" width="104" alt="Notrace">
</p>

# Notrace

A private notification archive for Android. Choose the apps you want to remember, then search their saved previews without opening the original apps. No account, server, ads or analytics.

<p align="center">
  <img src="assets/screenshots/archive.png" width="30%" alt="Light archive showing four synthetic notifications">
  <img src="assets/screenshots/arabic.png" width="30%" alt="Dark archive in Arabic with a favorite">
  <img src="assets/screenshots/detail.png" width="30%" alt="Local saved preview with timestamps and favorite controls">
</p>

Screenshots use the separate Demo Inbox emulator fixture. All names and messages are synthetic.

## What you can do

- Choose launcher-visible applications. Monitoring starts empty.
- Read previews grouped by date. Search text, filter by app or time, and save favorites.
- Inspect available conversation fields, messages, timestamps and supported inline pictures.
- See counts by app, recent daily activity and local storage usage.
- Keep entries indefinitely or expire them after 7, 30 or 90 days. Delete an entry or clear the archive.
- Switch between English and Arabic, including RTL layouts, and use light, dark or system appearance.

## Install and start

Requires Android 8.1 (API 27) or later. The current build targets API 37.

1. When a signed version is available, download its APK and matching checksum from [GitHub Releases](https://github.com/samirajaj/notrace/releases). No public release is claimed here. Verify both the checksum and the signing certificate from a trusted source.
2. Open the APK on your device. Allow installation from that source only if you trust it. The separately identified preview is for testing. Unsigned APKs cannot be installed.
3. Read the access explanation, tap **Open notification access** and enable Notrace in Android settings. Return to the app and choose the apps to archive. If device policy blocks access, capture stays unavailable.
4. To stop, switch off an app or revoke notification access in Android settings. Existing records remain until deleted or expired.

## Privacy and limitations

Android grants broad notification access. Notrace checks the selected package before saving content. Preview and release builds omit internet permission. Captured data is stored in private SQLite tables and files with backup exclusions. There is no additional database passphrase or biometric gate. Anyone able to use your unlocked device may read the archive. Copying text transfers it to the system clipboard.

Opening a record does not launch a source activity, invoke an action or cancel the source notification. The archive cannot recover hidden text, deleted history or unavailable attachments. Android may redact sensitive information, restrict work profiles or delay the listener. Force-stop and process interruptions can create gaps. Retention runs during use and capture, including favorites. See [privacy details](docs/SECURITY_AND_PRIVACY.md).

## Build locally

Use Node 26.13, npm, JDK 17 and the Android SDK, NDK and CMake listed in [development setup](docs/DEVELOPMENT.md).

```sh
npm ci
npm run check
cd android
./gradlew :app:testDebugUnitTest :app:lintDebug :app:assemblePreview
```

Use `gradlew.bat` in Windows PowerShell. The standalone test APK is in `android/app/build/outputs/apk/preview/`. Run `:app:connectedDebugAndroidTest` on an isolated emulator. See the [release procedure](docs/RELEASE.md) for signing and checksums.

React Native and strict TypeScript handle the interface. Kotlin owns the Android listener, serialized SQLite writes and a Codegen module. Capture does not require an open JavaScript interface. Explore the [architecture](docs/ARCHITECTURE.md), [schema](docs/DATABASE.md), [roadmap](docs/ROADMAP.md) and [changes](CHANGELOG.md).

## Author

Samir Ajaj · [GitHub](https://github.com/samirajaj) · [Portfolio](https://samirajaj.me)
