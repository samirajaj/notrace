# Design system

## Application mark

The [master SVG](../assets/branding/app-icon.svg) combines a message and an archive tray. Its 192-unit grid places the tray on the vertical axis at x = 96. The two concentric arcs have radii 24 and 36, preserving the 12-unit gap between the two paths. The rounded tile includes its own corners. Display it without another clipping mask. The dashboard serves this file as its logo and favicon.

Android applies its own mask to adaptive icons. The foreground and monochrome layers use the same centered symbol inside a 66 dp safe circle on a 108 dp canvas. Only the background extends to the edges. Android 12 and later use a centered day or night mark at launch. The onboarding illustrations place the symbol on a notification card. Reserve the white status icon for the system notification area.

To regenerate the app assets from the repository root, install the renderer in an isolated directory and run the following commands. Normal Android and dashboard builds use the committed assets directly.

```sh
npm install --prefix .local/icon-tools --no-save --package-lock=false @resvg/resvg-js@2.6.2
node scripts/render-branding.cjs
node scripts/render-branding.cjs --check
```

The check compares the raster outputs byte for byte and checks the mask bounds. The [social preview](../assets/branding/social-preview.png) is a separate 1280 × 640 composition.

## Interface

The nine currentColor SVG outlines were rasterized directly from the original 24-unit view boxes using @resvg/resvg-js 2.6.2 at 192 px, with no path edits. This covers the largest 48 dp glyph at 4x density. React Native Image applies the semantic tint. PackageManager supplies app icons.

Use design/tokens.ts for brand values, color pairs, radius, typography and spacing. System appearance is the initial choice. Use system type, flexible text heights, 48 dp targets, 16 dp gutters, 12 dp cards and selected text plus state indicators. Mirror directional controls and keep times, identities and notification text readable in either locale.
