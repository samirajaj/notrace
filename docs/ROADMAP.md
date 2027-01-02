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
| 8 | Signing controls, APK, hashes, release notes | Signed v0.5.1 to v0.6.0 update verified on an API 35 emulator. The synthetic archive and listener access persisted, and new notifications arrived before the first launch. |
| 9 | Optional dashboard, SQLite volume and Android sync | Container and emulator verified locally. Hosted DNS and public HTTPS pending. |

Further device coverage includes API 27 and 37, vendor background policies, TalkBack, image fidelity, real reboot and long-running workloads. Check signed updates on physical devices. Review [local media](MEDIA.md) export and encryption separately from the notification database. Keep publication gated on owner approval.
