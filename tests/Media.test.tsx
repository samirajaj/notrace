import React from 'react';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { PermissionsAndroid } from 'react-native';
import Media from '../src/native/NativeMedia';
import { Gallery } from '../src/features/media/Gallery';
import { mediaCopy } from '../src/features/media/copy';
import { permissionsFor } from '../src/features/media/MediaSettings';
import { Theme, Action, Label } from '../src/components/ui';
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
