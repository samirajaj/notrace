# Contributing to Notrace

We welcome bug reports, ideas, documentation fixes and code changes in English or Arabic.

نرحّب بالبلاغات والاقتراحات والمساهمات بالعربية والإنكليزية. استخدم بيانات وهمية في الأمثلة ولقطات الشاشة.

## Choose a starting point

- [Ask a question](https://github.com/samirajaj/notrace/discussions/categories/q-a) about setup or use.
- [Search existing issues](https://github.com/samirajaj/notrace/issues) before [reporting a bug or suggesting a feature](https://github.com/samirajaj/notrace/issues/new/choose).
- [Report security concerns privately](SECURITY.md). Keep real notifications, credentials, personal details and server addresses out of public posts.
- Look for [good first issues](https://github.com/samirajaj/notrace/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) or describe your idea before starting a large change.

## Make a change

1. Fork the repository, create a branch from `main` and follow the [development setup](../docs/DEVELOPMENT.md).
2. Keep the change focused. Preserve explicit app selection, local storage by default and optional cloud pairing. Use the Demo Inbox fixture for test notifications.
3. Run `npm ci` and `npm run check` at the repository root. Add a regression test when fixing a bug.
4. Open a pull request against `main`. Explain the change, reference any related issue and list checks you ran or skipped.

## Check the affected area

- **Android** — From `android/`, run `./gradlew :app:testDebugUnitTest :app:lintDebug :app:assembleDebug`. Use `.\gradlew.bat` on Windows. Run `:app:connectedDebugAndroidTest` on an isolated emulator for capture or storage changes.
- **Dashboard** — Run `docker build --target tests -f cloud/Dockerfile .` from the root. For browser tests, run `npm ci --ignore-scripts` and `npm test` in `cloud/e2e/` with Chrome available.
- **Interface** — Check English and Arabic, light and dark themes, narrow screens and enlarged text. Use fictional content in screenshots.

Please follow the [code of conduct](CODE_OF_CONDUCT.md).
