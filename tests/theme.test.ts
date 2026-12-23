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
