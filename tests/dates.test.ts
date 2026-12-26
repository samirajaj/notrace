import {
  interval,
  afterDay,
  inboxTime,
} from '../src/features/notifications/dates';
test('uses local calendar days across year boundaries', () => {
  const now = new Date(2026, 0, 1, 3);
  const today = new Date(2026, 0, 1).getTime();
  const tomorrow = new Date(2026, 0, 2).getTime();
  expect(afterDay(today)).toBe(tomorrow);
  expect(interval('today', now)).toEqual([today, tomorrow]);
  expect(interval('yesterday', now)).toEqual([
    new Date(2025, 11, 31).getTime(),
    today,
  ]);
  expect(interval('week', now)).toEqual([
    new Date(2025, 11, 26).getTime(),
    tomorrow,
  ]);
  expect(interval('anytime', now)).toEqual([0, 0]);
});
test('inbox dates stay compact across calendar years and local midnight', () => {
  const today = new Date(2026, 0, 1, 1);
  const labels = { today: 'Today', yesterday: 'Yesterday' };
  const stamp = (date: Date) =>
    inboxTime(date.getTime(), 'en-US', labels, today);
  expect(stamp(new Date(2025, 11, 31, 23))).toBe('Yesterday');
  expect(stamp(new Date(2025, 11, 24))).toContain('25');
  expect(stamp(new Date(2026, 0, 1, 0, 15))).toContain(':15');
});
