# Design system

The official kit is the source of the adaptive, monochrome, legacy launcher and status resources. Android 12 and above use the supplied splash marks with day and night backgrounds. The two onboarding illustrations remain distinct. The board informs layout only. UI paths are embedded from the kit for SvgXml so Metro needs no SVG transformer. PackageManager supplies app icons.

Use design/tokens.ts for brand values, color pairs, radius, typography and spacing. System appearance is the initial choice. Use system type, flexible text heights, 48 dp targets, 16 dp gutters, 12 dp cards and selected text plus state indicators. Mirror directional controls and keep times, identities and notification text readable in either locale.
