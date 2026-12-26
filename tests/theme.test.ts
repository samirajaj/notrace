import { appearance } from '../src/theme/theme';
import { ar, en } from '../src/localization/strings';
test('follows system and explicit appearance choices', () => {
  expect(appearance('system', 'en', 'dark').dark).toBe(true);
  expect(appearance('dark', 'ar', 'light').dark).toBe(true);
  expect(appearance('light', 'ar', 'dark').dark).toBe(false);
});
test('uses matching localized keys and Arabic direction', () => {
  expect(Object.keys(ar)).toEqual(Object.keys(en));
  expect(appearance('system', 'ar', null).rtl).toBe(true);
  expect(appearance('dark', 'en', 'dark').rtl).toBe(false);
});
function luminance(hex: string) {
  const linear = (offset: number) => {
    const v = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(1) + 0.7152 * linear(3) + 0.0722 * linear(5);
}
test.each(['dark', 'light'])(
  'saving text meets 4.5:1 contrast in %s mode',
  mode => {
    const c = appearance(mode, 'en', null).colors;
    const surfaces = [
      [c.noticeText, c.notice],
      [c.problemText, c.problem],
      [c.selectedText, c.selected],
      [c.text, c.notice],
      [c.text, c.problem],
      [c.text, c.selected],
      [c.success, c.surface],
      [c.noticeText, c.surface],
      [c.problemText, c.surface],
      [c.selectedText, c.surface],
      [c.textSecondary, c.surfaceMuted],
      [c.onPrimary, c.primary],
    ] as const;
    for (const [text, background] of surfaces) {
      const a = luminance(text),
        b = luminance(background);
      expect(
        (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
      ).toBeGreaterThanOrEqual(4.5);
    }
  },
);
