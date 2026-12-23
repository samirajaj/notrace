# Working on Notrace

- Keep Android capture independent of React Native lifecycle. Kotlin owns the private SQLite database. Serialize writes, bind values, preserve migrations and keep history pages bounded.
- Require Android listener access and explicit per-package opt-in. Default to none. Ignore self, other profiles and summary duplicates. Never invoke notification actions, dismiss originals or bypass platform privacy controls.
- Keep release builds offline. No content in logs, backups, fixtures, tracked databases or telemetry. Use synthetic test data. Never commit signing material, the brand ZIP or build products.
- Preserve the supplied logo and icon geometry. Use design/tokens.ts, system fonts, scalable text, 16 dp gutters, 12 dp cards and 48 dp minimum targets. Default to system with light and dark overrides. No decorative textures, routine gradients or heavy shadows.
- Use supplied outline SVGs and real PackageManager icons. Keep @mipmap/ic_launcher, @drawable/ic_stat_notrace for any future status notifications, centered splash mark and separate onboarding art. Treat the board as guidance only.
- Keep English and Arabic keys in sync. Test both directions, enlarged text, dark mode, revoked access and empty states. Explain consent before opening system settings. Show selected count, searchable switches, date groups and local detail with explicit copy and deletion.
- Use npm and commit package-lock.json. Review status, scoped diff, secrets and relevant checks before each English Conventional Commit. Keep documentation technical. Exclude conversations, personal details, machine paths, access diagnostics and local work logs. Record implementation steps in scoped commits. Distinguish simulated, emulator and physical-device checks.
- Preserve Samir Ajaj's confirmed repository-local identity. Ask before destructive actions, history edits, changing remotes or visibility, publishing, choosing a license or creating release credentials.
