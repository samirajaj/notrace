import { tokens } from '../../design/tokens';
import { en, ar } from '../localization/strings';

export function appearance(
  theme: string,
  language: string,
  os: string | null | undefined,
  density?: string,
  textSize?: string,
  categories = true,
  privateMode = false,
) {
  const dark = theme === 'dark' || (theme === 'system' && os === 'dark');
  const rtl = language === 'ar';
  return {
    dark,
    rtl,
    categories,
    privateMode,
    compact: density === 'compact',
    large: textSize === 'large',
    locale: rtl ? 'ar' : 'en',
    colors: dark ? tokens.dark : tokens.light,
    t: rtl ? ar : en,
  };
}
export const layout = {
  gap: tokens.spacing[1],
  padding: tokens.spacing[2],
  gutter: tokens.spacing[3],
  target: tokens.minTouchTarget,
  rounded: tokens.radius.medium,
};
