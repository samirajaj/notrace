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
