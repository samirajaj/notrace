# Android release procedure

## Prepare the build

1. Keep the application ID `me.samirajaj.notrace`. Increment versionCode for each distributed build. Match versionName in android/app/build.gradle, package.json, the lockfile and the approved vMAJOR.MINOR.PATCH tag. Update CHANGELOG.md.
2. Run `npm ci`, `npm run check` and, under android, `./gradlew :app:testDebugUnitTest :app:connectedDebugAndroidTest :app:lintRelease :app:assembleRelease :app:bundleRelease`.
3. From the repository root, run `node scripts/check-android-permissions.mjs android/app/build/outputs/apk/release/app-release-unsigned.apk`. Review the merged service declarations and inspect both outputs for private files and local paths. Preview uses the development key and a separate application ID. Never distribute preview as an official update.

## Store distribution

The 0.6.0 manifest includes READ_MEDIA_IMAGES and READ_MEDIA_VIDEO for optional, recurring copies from explicitly selected apps. Before submitting to Google Play, review the [photo and video permission policy](https://support.google.com/googleplay/android-developer/answer/16558241?hl=en) and complete the Play Console declaration. Document why a single selection cannot perform recurring imports. Approval is separate from build, signature and permission checks. Manual imports use the system picker without library access.

The unsigned Play input is `android/app/build/outputs/bundle/release/app-release.aab`. Keep it out of APK download links. Sign it with the approved upload key on a trusted machine. Before enrolling in [Play App Signing](https://developer.android.com/studio/publish/app-signing), obtain the owner's approval for key custody and preserve the existing distribution certificate for updates. Check the **app signing** certificate against the production fingerprint below. The upload certificate may differ.

With owner approval, test a store-delivered update over the previous signed APK on a Galaxy and a Redmi. Check archive retention, selected apps, the access switch and synthetic deliveries after screen lock, reboot and a period of inactivity. Record the installer, OS version and exact warning if blocked. Keep device protections enabled.

Samsung [Auto Blocker](https://www.samsung.com/us/support/answer/ANS10003636/) can reject installations from outside trusted stores. In some markets [Play Protect](https://developers.google.com/android/play-protect/warning-dev-guidance) may block internet installs declaring a notification listener. A harmful-app verdict needs separate review. Verify the signed artifact, dependencies, consent flow and permission set before requesting an appeal through Google's guidance. A checksum alone cannot resolve a policy block.

## Sign on a trusted machine

Keep the original production keystore and both passwords outside the checkout and GitHub. Maintain independent encrypted backups with a tested recovery process. Replacing the key can prevent installed copies from updating. See [Android signing guidance](https://developer.android.com/studio/publish/app-signing).

For local signing on Linux, provide NOTRACE_KEYSTORE, NOTRACE_KEY_ALIAS, NOTRACE_STORE_PASSWORD, NOTRACE_KEY_PASSWORD and NOTRACE_CERT_SHA256 through a secure process environment. Run `bash scripts/sign-release.sh` from the repository root. On Windows, use the same Android build tools with a local password vault. Keep secrets out of arguments, shell history, logs and build jobs.

The production certificate SHA-256 fingerprint is public.

```text
121662ceb366f90b3c0a28e0efaf20780c910e36997abf2e1c128a71e25bcbf9
```

## Verify and publish

- Check `zipalign -c -P 16 4`, `apksigner verify --verbose --print-certs` and `sha256sum -c Notrace-VERSION.apk.sha256`. Compare the single signer's certificate to an independently trusted record.
- Install on a clean test device. Test upgrades from the previous production version when available.
- With owner approval, publish only the verified APK and its checksum from the reviewed commit. Include installation instructions, the public certificate fingerprint and privacy limitations.
- The release workflow downloads the published files with read-only permissions. It verifies the checksum, alignment, package ID, version, release flags and signing certificate. It can also be run manually with a published version tag. No signing material is needed on the runner.
