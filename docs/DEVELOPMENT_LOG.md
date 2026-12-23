# Development log

## 2026-12-23 · Discovery

Reviewed the request, official kit, workspace, authenticated accounts, registry metadata, Gradle wrapper digest and Android documentation. Initialized local main with the confirmed author and wrote AGENTS.md, repository exclusions, requirements, architecture, data model, threat model and ADRs in docs. The native-only storage boundary allows background delivery. The remote was inaccessible. No app or device checks were possible at this stage. Next step is the Android and npm foundation.

## 2026-12-23 · Android foundation

Discovery committed as f01481c. Adapted the 0.89.1 Android template, app registration, strict TypeScript, brand tokens, npm lockfile, backup exclusions and development instructions. Debug has a distinct application ID. The JDK and SDK tools passed vendor digest verification. npm format, lint, typecheck and the entry-screen mount test passed. SDK provisioning and native compilation remain pending. Next add CI and bind the kit to the app.

## 2026-12-23 · Implementation and verification

| Commits | Objective and principal files | Verification and follow-up |
| --- | --- | --- |
| 11cbcbc, 547d0a8, 9aed31a | Android scaffold, shared rules and Android workflow | Reviewed npm lock and workflow permissions. Hosted run pending. |
| bf7bfa4, b86a363 | Launcher, splash, theme and translation tables | Matched official Android resources and tested theme and language selection. |
| 140bc64 | ArchiveStore, ArchiveSchema and synthetic database tests | Verified rollback, migration, duplicates, pagination, retention and image cleanup. Isolated test files from the app archive. |
| 2ac729e, bd0314f | ArchiveListener and NativeArchive module | Generated Kotlin-facing spec and verified the notification parser and component grant. |
| 59dbdea, 70ef545, d3ec99e, 334dc7c, 0659073 | Consent, apps, archive, detail, settings, statistics and navigation in src | Checked visible controls, filtering, favorite state and permission refresh. |
| fdbaa10, 795d239, dd9217f | Emulator fixture, standalone preview, release signature checks and workflow | Validated local APKs, parsed both workflows and syntax-checked the signing script. No production key used. |
| 2f4bcdb, ed4dcb7, 7ffaded | Corrected Arabic text alignment, removed runtime SVG parser dependencies and tested package selection | Clean npm install, formatting, ESLint, strict type checking, five Jest tests and production dependency audit passed. |
| 5447685 | README, synthetic screenshots and unreleased changelog | Reviewed screenshots and resolved local documentation links. |

Two JVM tests and six Android instrumentation tests passed on the final build. The API 35 emulator received four child notifications after closing the UI, skipped a group summary and ignored the sender before selection. Details left the original notifications present. Search and favorites worked. Disabling access showed the paused state. Individual and bulk deletion reduced the count from four to three to zero. A replacement install with the same preview key preserved settings and favorites. This was a same-version installation, not a production upgrade.

The standalone preview verified with its development key. The release input remained unsigned. Both APKs passed 16 KiB zip alignment, SHA-256 verification and manifest inspection. Lint reported zero errors, ten debug warnings and six release warnings covering tool version, Android resources and a Kotlin API suggestion. AGP reported deprecated template settings. Physical-device testing, broader accessibility checks, production signing, hosted CI and publication remain outstanding.

## 0.2.0 · Dashboard verification

The cloud API, Android queue and pairing screens, browser modules and Docker configuration were committed separately. Six Jest tests, four server tests, two JVM tests and seven Android instrumentation tests passed. Type checking, formatting and ESLint passed. Both APKs passed alignment and manifest checks. The standalone preview verified with its development key. The release input remained unsigned. Lint reported zero errors with ten debug and six release warnings.

A Chromium session exercised 33 synthetic entries, paging, literal markup, favorites, deletion, filtering, phone revocation, sign-out and the Arabic mobile layout. On an Android 15 emulator, a preview upgrade retained four fixture records. Pairing with historical upload copied four entries. Four new entries queued during a container outage. After restart, a browser-side favorite and removal synchronized and the queue emptied. The phone and server each showed seven records. Revocation removed all server rows for the phone, blocked its token and left the seven local records intact.

The runtime image built from the deployment ZIP. Both Compose configurations and Caddy validation passed locally. Public TLS issuance, access over a real hosting connection and physical phone behavior remain unverified.
