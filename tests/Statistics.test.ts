import { formatSize } from '../src/features/statistics/Statistics';
jest.mock('../src/native/NativeArchive', () => ({}));
test('formats small archives and device capacity without rounding to whole megabytes', () => {
  expect(formatSize(0)).toBe('0 B');
  expect(formatSize(1536)).toBe('1.5 KiB');
  expect(formatSize(3 * 1024 ** 3)).toBe('3 GiB');
});
