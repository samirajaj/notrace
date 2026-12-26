import { lang, t } from './locale.js';

const sameDay = (a, b) => a.toDateString() === b.toDateString();

export function dayLabel(date, compact = false) {
  const now = new Date();
  if (sameDay(date, now)) return compact ? clock(date) : t('today');
  now.setDate(now.getDate() - 1);
  if (sameDay(date, now)) return t('yesterday');
  return date.toLocaleDateString(lang, {
    month: compact ? 'short' : 'long',
    day: 'numeric',
    year:
      compact && date.getFullYear() === new Date().getFullYear()
        ? undefined
        : 'numeric',
  });
}

export function clock(date) {
  return date.toLocaleTimeString(lang, { hour: 'numeric', minute: '2-digit' });
}
