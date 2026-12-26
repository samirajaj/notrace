export const ranges = [
  'anytime',
  'today',
  'yesterday',
  'week',
  'month',
] as const;
export type Range = (typeof ranges)[number];
export function interval(range: Range, now = new Date()) {
  const midnight = (offset: number) =>
    new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + offset,
    ).getTime();
  if (range === 'anytime') return [0, 0] as const;
  if (range === 'yesterday') return [midnight(-1), midnight(0)] as const;
  return [
    midnight(range === 'week' ? -6 : range === 'month' ? -29 : 0),
    midnight(1),
  ] as const;
}
// A day can contain 23 or 25 hours around a daylight-saving transition.
export function afterDay(value: number) {
  const day = new Date(value);
  return new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate() + 1,
  ).getTime();
}

export function inboxTime(
  time: number,
  locale: string,
  labels: { today: string; yesterday: string },
  now = new Date(),
) {
  const [yesterday, today] = interval('yesterday', now);
  const date = new Date(time);
  if (time >= today && time < afterDay(today))
    return date.toLocaleTimeString(locale, {
      hour: '2-digit',
      minute: '2-digit',
    });
  if (time >= yesterday && time < today) return labels.yesterday;
  return date.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() === now.getFullYear() ? undefined : '2-digit',
  });
}
export function dayLabel(
  time: number,
  locale: string,
  labels: { today: string; yesterday: string },
) {
  const date = new Date(time);
  const [yesterday, today] = interval('yesterday');
  if (time >= today && time < interval('today')[1]) return labels.today;
  if (time >= yesterday && time < today) return labels.yesterday;
  return date.toLocaleDateString(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}
