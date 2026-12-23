# 001 · Own the native Android project

**Status** Accepted on 2026-12-23.

**Context** Android binds a Kotlin service independently of the UI. The owner requires React Native with strict TypeScript.

**Decision** Use the [React Native](https://reactnative.dev/versions) community CLI template 0.89.1, React 19.3, Hermes, [TurboModule Codegen](https://reactnative.dev/docs/turbo-native-modules-introduction), Kotlin 2.3.21, Gradle 9.4.1, SDK 37 and JDK 17. Pin npm dependencies through the lockfile. Set minimum API 27 for component-level grant checks. Use React hooks and a small tab/detail state machine, typed translations, Intl, safe-area-context for system insets and static high-density exports of the kit paths. The initial react-native-svg choice was revised after dependency auditing. See the [design system](../DESIGN_SYSTEM.md). Use Jest, ESLint, Prettier, Android JUnit and instrumentation.

**Alternatives** [Expo development builds](https://docs.expo.dev/workflow/customizing/) can include custom Kotlin. A stock Expo Go client lacks this service. Prebuild and config plugins would add another place to maintain manifest and resource edits. A legacy bridge adds migration work.

**Rationale** The registry, matching template, React peer range and official version list agreed at discovery. Direct Gradle control simplifies lifecycle and release auditing. Four tabs and a single detail view need no routing package.

**Consequences** Maintain native upgrades and validate on Android. Docker was excluded because pinned npm, SDK and wrapper versions already support CI and native development needs direct device access. An AAB would benefit a future Play listing. GitHub users need APKs.
