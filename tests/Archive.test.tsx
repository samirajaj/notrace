import React from 'react';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { ToastAndroid } from 'react-native';
import { Action } from '../src/components/ui';
import { DetailView } from '../src/features/notifications/Detail';
import { useArchivePages } from '../src/features/notifications/useArchivePages';
import { matchRange } from '../src/features/notifications/Highlight';
import Native, { Entry } from '../src/native/NativeArchive';

jest.mock('../src/native/NativeArchive', () => ({
  page: jest.fn(),
  icon: jest.fn(async () => ''),
  copyText: jest.fn(async () => true),
  detail: jest.fn(async () => ({
    ...mockSample(0),
    captured: 90,
    updated: 100,
    messages: [{ sender: 'ريم', body: 'Chapter 1', sent: 90, captured: 91 }],
  })),
}));

function mockSample(ordinal: number): Entry {
  return {
    id: 8,
    ordinal,
    label: 'Inbox',
    packageName: 'demo',
    title: 'Book club',
    conversation: 'Book club',
    sender: 'ريم',
    posted: 100,
    messageBody: 'Chapter ' + (ordinal + 1),
    body: 'Latest preview',
    favorite: 0,
  };
}

test('Arabic search maps highlighted offsets back to the original text', () => {
  const text = '📚 أَحْمـد  ۱۲٣';
  const match = matchRange(text, 'احمد 123')!;
  expect(text.slice(...match)).toBe('أَحْمـد  ۱۲٣');
  expect(matchRange('other', 'أحمد')).toBeUndefined();
});

let state: ReturnType<typeof useArchivePages>;
function Reader({
  incoming = 0,
  query = '',
}: {
  incoming?: number;
  query?: string;
}) {
  state = useArchivePages(
    { query, favorites: false, range: 'anytime', source: '' },
    0,
    incoming,
  );
  return null;
}

let app: ReactTestRenderer;
const page = jest.mocked(Native.page);
const batch = Array.from({ length: 40 }, (_, index) => mockSample(41 - index));
beforeEach(() => {
  jest.useFakeTimers();
  page.mockReset();
});
afterEach(() => {
  act(() => app?.unmount());
  jest.useRealTimers();
  jest.restoreAllMocks();
});

async function start() {
  page.mockResolvedValueOnce(batch);
  await act(async () => {
    app = create(<Reader />);
  });
  await act(async () => {
    jest.advanceTimersByTime(0);
  });
  expect(state.items).toHaveLength(40);
}

test('incoming events preserve older pages and a pending request, including timestamp ties', async () => {
  await start();
  let resolve!: (entries: Entry[]) => void;
  page.mockReturnValueOnce(
    new Promise(done => {
      resolve = done;
    }),
  );
  await act(async () => {
    state.older();
    state.older();
  });
  expect(page).toHaveBeenLastCalledWith('', '', false, 0, 0, 100, 8, 2, {
    thread: '',
    sender: '',
    content: '',
    sort: 'newest',
    score: 0,
    folder: 0,
  });
  await act(async () => app.update(<Reader incoming={1} />));
  await act(async () => resolve([mockSample(1), mockSample(0)]));
  await act(async () => app.update(<Reader incoming={2} />));
  expect(page).toHaveBeenCalledTimes(2);
  expect(state.items.map(item => item.ordinal)).toEqual(
    Array.from({ length: 42 }, (_, i) => 41 - i),
  );
  expect(state.pending).toBe(true);
  expect(state.more).toBe(false);
  page.mockResolvedValueOnce([mockSample(42)]);
  await act(async () => state.refresh());
  expect(state.items).toEqual([mockSample(42)]);
  expect(state.pending).toBe(false);
});

test('retry uses the failed older cursor and new searches discard late results', async () => {
  await start();
  page.mockRejectedValueOnce(new Error('Retry'));
  await act(async () => state.older());
  expect(state.error).toBe(true);
  let resolve!: (entries: Entry[]) => void;
  page.mockReturnValueOnce(
    new Promise(done => {
      resolve = done;
    }),
  );
  await act(async () => {
    state.retry();
  });
  expect(page.mock.calls[2]).toEqual(page.mock.calls[1]);
  await act(async () => app.update(<Reader query="ريم" />));
  page.mockResolvedValueOnce([mockSample(0)]);
  await act(async () => {
    jest.advanceTimersByTime(250);
  });
  await act(async () => resolve([mockSample(1)]));
  expect(state.items).toEqual([mockSample(0)]);
  expect(state.error).toBe(false);
});

test('message context starts with the exact ordinal and can load the preceding page', async () => {
  const focus = mockSample(7);
  function Context() {
    state = useArchivePages(
      {
        query: '',
        range: 'anytime',
        favorites: false,
        thread: 'room',
        source: 'demo',
        focus,
        since: 100,
        sort: 'oldest',
      },
      0,
      0,
    );
    return null;
  }
  page
    .mockResolvedValueOnce([focus, mockSample(8)])
    .mockResolvedValueOnce([mockSample(6), mockSample(5)]);
  await act(async () => {
    app = create(<Context />);
  });
  await act(async () => {
    jest.advanceTimersByTime(0);
  });
  expect(page.mock.calls[0]?.slice(3, 8)).toEqual([100, 0, 100, 8, 6]);
  await act(async () => state.earlier());
  expect(state.items.map(x => x.ordinal)).toEqual([5, 6, 7, 8]);
});

test('copying an older message excludes the latest preview', async () => {
  jest.spyOn(ToastAndroid, 'show').mockImplementation(() => {});
  await act(async () => {
    app = create(
      <DetailView id={8} ordinal={0} back={jest.fn()} changed={jest.fn()} />,
    );
  });
  expect(Native.detail).toHaveBeenCalledWith(8, 0);
  const controls = app.root.findAllByType(Action);
  expect(controls.map(el => el.props.icon)).toEqual([
    'mail',
    'folder',
    'bookmark',
    'star',
    'copy',
    'trash',
  ]);
  expect(controls.every(el => el.props.kind === 'icon' && el.props.label)).toBe(
    true,
  );
  expect(JSON.stringify(app.toJSON())).not.toContain(
    'Notification information',
  );
  const copy = app.root
    .findAllByType(Action)
    .find(el => el.props.label === 'Copy text');
  await act(async () => {
    copy!.props.onPress();
  });
  expect(Native.copyText).toHaveBeenCalledWith('Book club\nريم\nChapter 1');
});
