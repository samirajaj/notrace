import React from 'react';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { useReading } from '../src/features/notifications/useReading';
import Native, { Entry, Thread } from '../src/native/NativeArchive';
jest.mock('../src/native/NativeArchive', () => ({
  mark: jest.fn(async () => true),
}));
let current: ReturnType<typeof useReading>;
const row = { id: 1, ordinal: 9, unread: 1 } as Entry;
const conversation = { thread: 'demo', unread: 20 } as Thread;
function Reader({ auto = false }: { auto?: boolean }) {
  current = useReading(conversation, auto);
  return null;
}
test('viewing preserves unread state until explicitly enabled, even on a list reused after search', async () => {
  let app!: ReactTestRenderer;
  await act(async () => {
    app = create(<Reader />);
  });
  const notify = () =>
    current.viewable({
      viewableItems: [
        { item: row },
        { item: { ...row, ordinal: 10, kind: 'codes' } },
      ],
    });
  await act(async () => notify());
  expect(Native.mark).not.toHaveBeenCalled();
  expect(current.count).toBe(20);
  await act(async () => app.update(<Reader auto />));
  await act(async () => notify());
  expect(Native.mark).toHaveBeenCalledWith([{ id: 1, ordinal: 9 }], true);
  expect(current.count).toBe(19);
  await act(async () => app.update(<Reader />));
  await act(async () =>
    current.viewable({ viewableItems: [{ item: { ...row, ordinal: 11 } }] }),
  );
  expect(Native.mark).toHaveBeenCalledTimes(1);
  await act(() => app.unmount());
});
