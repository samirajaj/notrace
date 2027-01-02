// Run from the repository root. See docs/DESIGN_SYSTEM.md for the isolated renderer.
const assert = require('node:assert/strict');
const { readFileSync, writeFileSync } = require('node:fs');
const { Resvg } = require('../.local/icon-tools/node_modules/@resvg/resvg-js');

const assets = 'assets/branding';
const res = 'android/app/src/main/res';
const icon = readFileSync(assets + '/app-icon.svg', 'utf8');
const symbol = icon.match(/<g id="symbol"[\s\S]+?<\/g>/)[0];
const mono = symbol.replace(' fill="#CFBCFF"', '');
const background = icon.replace(symbol, '').replace(' rx="48"', '');

function canvas(body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192">${body}</svg>`;
}

function centered(body, size) {
  const inset = (192 - size) / 2;
  return `<g transform="translate(${inset} ${inset}) scale(${
    size / 192
  })">${body}</g>`;
}

function save(path, source, size, safeRadius) {
  const rendered = new Resvg(source, {
    fitTo: { mode: 'width', value: size },
    font: { loadSystemFonts: false },
  }).render();
  assert.equal(rendered.width, size);
  assert.equal(rendered.height, size);
  if (safeRadius) {
    const pixels = rendered.pixels;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (!pixels[4 * (y * size + x) + 3]) continue;
        const radius = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2);
        assert.ok(radius <= safeRadius, path + ' exceeds the safe zone');
      }
    }
  }
  const png = rendered.asPng();
  if (process.argv.includes('--check')) {
    assert.ok(readFileSync(path).equals(png), 'Stale asset ' + path);
  } else {
    writeFileSync(path, png);
  }
}

save(assets + '/mark.png', icon, 144);
// The visible 72 dp of the 108 dp adaptive layer uses the round mark at 7/8 scale.
const foreground = canvas(centered(symbol, 112));
const monochrome = canvas(centered(mono, 112));
for (const [density, scale] of Object.entries({
  mdpi: 1,
  hdpi: 1.5,
  xhdpi: 2,
  xxhdpi: 3,
  xxxhdpi: 4,
})) {
  const launcher = res + '/mipmap-' + density + '/ic_launcher';
  save(launcher + '.png', icon, 48 * scale);
  save(launcher + '_background.png', background, 108 * scale);
  save(launcher + '_foreground.png', foreground, 108 * scale, 33 * scale);
  save(launcher + '_monochrome.png', monochrome, 108 * scale, 33 * scale);
  save(
    res + '/drawable-' + density + '/ic_stat_notrace.png',
    canvas(mono),
    24 * scale,
  );
}

for (const night of [false, true]) {
  const ink = night ? '#E6DDFF' : '#5929E7';
  const accent = night ? '#AE90FF' : '#936AFF';
  const mark = symbol.replace('#FFFFFF', ink).replace('#CFBCFF', accent);
  const folder = night ? 'drawable-night-nodpi' : 'drawable-nodpi';
  save(
    res + '/' + folder + '/splash_mark.png',
    canvas(centered(mark, 128)),
    512,
    512 / 3,
  );

  const art = canvas(`
    <rect x="36" y="32" width="120" height="95" rx="20" fill="#8058FA" transform="rotate(7 96 79.5)"/>
    <rect x="20" y="60" width="152" height="92" rx="21" fill="${
      night ? '#352B57' : '#EDE8FF'
    }"/>
    <g transform="translate(24 74) scale(0.33333333)">${mark}</g>
    <rect x="96" y="90" width="56" height="10" rx="5" fill="${ink}"/>
    <rect x="96" y="112" width="40" height="10" rx="5" fill="${accent}"/>`);
  save(assets + '/onboarding-' + (night ? 'dark' : 'light') + '.png', art, 768);
}
