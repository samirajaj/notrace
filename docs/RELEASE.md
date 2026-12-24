# Android release procedure

## Prepare the build

1. Keep the application ID `me.samirajaj.notrace`. Increment versionCode for each distributed build. Match versionName in android/app/build.gradle, package.json, the lockfile and the approved vMAJOR.MINOR.PATCH tag. Update CHANGELOG.md.
2. Run `npm ci`, `npm run check` and, under android, `./gradlew :app:testDebugUnitTest :app:connectedDebugAndroidTest :app:lintRelease :app:assembleRelease`.
3. Check permissions and inspect the unsigned APK for private files and local paths. Preview uses the development key and a separate application ID. Never distribute preview as an official update.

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
