import React from 'react';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { FlatList, PermissionsAndroid } from 'react-native';
import Media from '../src/native/NativeMedia';
import { Gallery } from '../src/features/media/Gallery';
import { mediaCopy } from '../src/features/media/copy';
import { mediaAccess, permissionsFor } from '../src/features/media/mediaAccess';
import { savingCopy } from '../src/features/permissions/copy';
import { Theme, Action, Label, Search } from '../src/components/ui';
import { appearance } from '../src/theme/theme';

jest.mock('../src/native/NativeArchive', () => ({}));
jest.mock('../src/native/NativeMedia', () => ({
  state: jest.fn(async () => ({
    used: 0,
    perFile: 64,
    capacity: 1024,
    rules: [],
    folders: [],
    usage: [],
    access: [],
    days: 0,
    protect: 1,
  })),
  page: jest.fn(async () => []),
  rule: jest.fn(),
  pick: jest.fn(),
  scan: jest.fn(),
  receive: jest.fn(async () => ({ saved: 0, skipped: 0, failed: 0 })),
}));

test('only request the selected libraries on supported Android versions', () => {
  const p = PermissionsAndroid.PERMISSIONS;
  expect(permissionsFor(['photo'], 28)).toEqual([]);
  expect(permissionsFor(['document', 'archive', 'other'], 34)).toEqual([]);
  expect(permissionsFor(['voice'], 32)).toEqual([p.READ_EXTERNAL_STORAGE]);
  expect(permissionsFor(['voice'], 34)).toEqual([p.READ_MEDIA_AUDIO]);
  expect(permissionsFor(['photo', 'sticker', 'gif', 'video'], 34)).toEqual([
    p.READ_MEDIA_IMAGES,
    p.READ_MEDIA_VIDEO,
    p.READ_MEDIA_VISUAL_USER_SELECTED,
  ]);
});

test.each([false, true])(
  'empty gallery, revoked listener and no unsolicited imports, rtl %s',
  async rtl => {
    let app!: ReactTestRenderer;
    const copy = mediaCopy(rtl);
    await act(async () => {
      app = create(
        <Theme.Provider
          value={appearance(
            'dark',
            rtl ? 'ar' : 'en',
            'dark',
            'comfortable',
            'large',
          )}
        >
          <Gallery
            scope={{}}
            sources={[]}
            granted={false}
            revision={0}
            close={jest.fn()}
            incoming={0}
            acknowledge={jest.fn()}
          />
        </Theme.Provider>,
      );
    });
    const labels = () =>
      app.root.findAllByType(Label).map(el => el.props.children);
    expect(labels()).toContain(copy.empty);
    await act(async () =>
      app.root
        .findAllByType(Action)
        .find(el => el.props.label === copy.settings)!
        .props.onPress(),
    );
    expect(labels()).toContain(copy.choose);
    expect(Media.pick).not.toHaveBeenCalled();
    expect(Media.scan).not.toHaveBeenCalled();
    expect(Media.rule).not.toHaveBeenCalled();
    await act(() => app.unmount());
  },
);

test('share requests wait for confirmation and cancel discards the exact handoff', async () => {
  let app!: ReactTestRenderer;
  await act(async () => {
    app = create(
      <Gallery
        scope={{}}
        sources={[]}
        granted={false}
        revision={0}
        close={jest.fn()}
        incoming={42}
        acknowledge={jest.fn()}
      />,
    );
  });
  expect(Media.receive).not.toHaveBeenCalled();
  await act(async () =>
    app.root
      .findAllByType(Action)
      .find(el => el.props.label === 'Cancel')!
      .props.onPress(),
  );
  expect(Media.receive).toHaveBeenCalledWith(42, false);
  await act(() => app.unmount());
});

test('folder authorization only applies to the matching package', async () => {
  const rules = [
    { pkg: 'demo.one', kind: 'document' },
    { pkg: 'demo.two', kind: 'sticker' },
  ];
  const state = { ...(await Media.state()), rules, access: ['photo'] };
  expect(mediaAccess(state).missing).toBe(true);
  const folders = [{ pkg: 'demo.one', tree: 'folder', available: true }];
  expect(mediaAccess({ ...state, folders }).missing).toBe(false);
  expect(mediaAccess({ ...state, folders, access: ['partial'] })).toEqual({
    partial: true,
    available: true,
    missing: false,
  });
});
test('gallery debounces search and offers reset on no results', async () => {
  jest.useFakeTimers();
  let app!: ReactTestRenderer;
  try {
    await act(async () => {
      app = create(
        <Gallery
          scope={{}}
          sources={[]}
          granted
          revision={0}
          close={jest.fn()}
          incoming={0}
          acknowledge={jest.fn()}
        />,
      );
    });
    jest.mocked(Media.page).mockClear();
    for (const term of ['a', 'aa', 'aaa'])
      await act(async () => app.root.findByType(Search).props.set(term));
    expect(Media.page).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(200);
    });
    expect(Media.page).toHaveBeenCalledTimes(1);
    expect(Media.page).toHaveBeenCalledWith(
      expect.objectContaining({ query: 'aaa' }),
    );
    const labels = app.root.findAllByType(Label).map(el => el.props.children);
    expect(labels).toContain('No matches');
    expect(labels).not.toContain(mediaCopy(false).empty);
  } finally {
    await act(() => app.unmount());
    jest.useRealTimers();
  }
});

test.each([false, true])(
  'revoked access gives a precise next step for a selected app, rtl %s',
  async rtl => {
    const copy = mediaCopy(rtl);
    let app!: ReactTestRenderer;
    await act(async () => {
      app = create(
        <Theme.Provider value={appearance('dark', rtl ? 'ar' : 'en', 'dark')}>
          <Gallery
            scope={{ settings: true }}
            sources={[
              { packageName: 'demo.one', label: 'Example', enabled: 1 },
            ]}
            granted={false}
            revision={0}
            close={jest.fn()}
            incoming={0}
            acknowledge={jest.fn()}
          />
        </Theme.Provider>,
      );
    });
    const labels = app.root.findAllByType(Label).map(el => el.props.children);
    expect(labels).toContain(savingCopy(rtl).offHint);
    expect(labels).not.toContain(copy.choose);
    await act(() => app.unmount());
  },
);

test.each([32, 33])(
  'gallery uses a lookahead row without skipping files, count %i',
  async count => {
    const files = Array.from({ length: count }, (_, index) => ({
      id: count - index,
      name: 'example.txt',
      kind: 'document',
      mime: 'text/plain',
      source: 'picker',
      pkg: '',
      bytes: 5,
      created: 12000,
      starred: 0,
      notification: null,
      chat: null,
    }));
    jest.mocked(Media.page).mockResolvedValueOnce(files);
    let app!: ReactTestRenderer;
    await act(async () => {
      app = create(
        <Gallery
          scope={{}}
          sources={[]}
          granted
          revision={0}
          close={jest.fn()}
          incoming={0}
          acknowledge={jest.fn()}
        />,
      );
    });
    const list = () => app.root.findByType(FlatList).props;
    expect(list().data).toHaveLength(32);
    if (count === 32) expect(list().ListFooterComponent).toBeUndefined();
    else {
      jest.mocked(Media.page).mockResolvedValueOnce(files.slice(32));
      await act(async () => list().ListFooterComponent.props.onPress());
      expect(Media.page).toHaveBeenLastCalledWith(
        expect.objectContaining({ before: 2 }),
      );
      expect(list().data).toEqual(files.slice(32));
      expect(list().ListFooterComponent).toBeUndefined();
      jest.mocked(Media.page).mockResolvedValueOnce(files);
      await act(async () =>
        app.root
          .findAllByType(Action)
          .find(el => el.props.label === 'Previous page')!
          .props.onPress(),
      );
      expect(Media.page).toHaveBeenLastCalledWith(
        expect.objectContaining({ before: 0 }),
      );
      expect(list().data).toHaveLength(32);
    }
    await act(() => app.unmount());
  },
);
