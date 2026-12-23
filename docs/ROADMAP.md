# Delivery roadmap

| Phase | Work | Initial status |
| --- | --- | --- |
| 0 | Discovery, brand inspection, ownership, ADRs and contracts | Analyzed |
| 1 | Android scaffold, pinned npm, checks and CI | Planned |
| 2 | Assets, themes, reusable UI, navigation and localization | Planned |
| 3 | Access, package visibility, listener and Codegen | Planned |
| 4 | Versioned SQLite, snapshots, messages and bounded media | Planned |
| 5 | Onboarding, monitored apps, archive, details, settings and statistics | Planned |
| 6 | Privacy audit, retention, performance and accessibility | Planned |
| 7 | Synthetic tests, build and lifecycle verification | Planned |
| 8 | Signing controls, APK, hashes, documentation and release notes | Planned |

Implement native storage before connecting the listener to avoid a non-persisting capture path. Validate JavaScript, Kotlin, SQLite, permissions, release manifest and synthetic lifecycle scenarios independently. Ship only after testing clean install and same-key upgrade and receiving publication approval.
