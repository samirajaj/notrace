# Delivery roadmap

| Phase | Work | Status |
| --- | --- | --- |
| 0 | Discovery, brand inspection, ownership, ADRs and contracts | Complete |
| 1 | Android scaffold, pinned npm, checks and CI | Local and hosted checks verified |
| 2 | Assets, themes, reusable UI, navigation and localization | English and Arabic verified on emulator |
| 3 | Access, package visibility, listener and Codegen | Synthetic background capture verified on API 35 |
| 4 | Versioned SQLite, snapshots, messages and bounded media | Migration, rollback, pagination, expiry and cleanup tests passed |
| 5 | Onboarding, monitored apps, archive, details, settings and statistics | Implemented |
| 6 | Privacy, retention, performance and accessibility | Release permissions checked. Large-history profiling and TalkBack review pending |
| 7 | Synthetic tests, Android build and lifecycle verification | Emulator verified. Physical device and wider API matrix pending |
| 8 | Signing controls, APK, hashes, release notes | Production APK signed and tested on API 35. Cross-version production upgrade testing starts with the next release. |
| 9 | Optional dashboard, SQLite volume and Android sync | Container and emulator verified locally. Hosted DNS and public HTTPS pending. |

Before a stable release, check API 27 and 37, vendor background policies, large text, TalkBack, image fidelity, real reboot and long-running workloads. Test updates with the permanent signing key on a clean device. Review export, UI locking and at-rest encryption separately. Keep publication gated on owner approval.
