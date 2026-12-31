import React from 'react';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { StyleSheet, Switch } from 'react-native';
import Cloud from '../src/native/NativeCloud';
import { CloudSettings } from '../src/features/cloud/CloudSettings';
import { Settings } from '../src/features/settings/Settings';
import { Statistics } from '../src/features/statistics/Statistics';
import { Toggle } from '../src/features/settings/Preference';
import { Apps } from '../src/features/applications/Apps';
import { Action, Search } from '../src/components/ui';
import App from '../src/app/App';
import Native from '../src/native/NativeArchive';

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../src/native/NativeMedia', () => ({}));
jest.mock('../src/native/NativeCloud', () => ({
  state: jest.fn(async () => ({ origin: '' })),
  pair: jest.fn(),
  sync: jest.fn(),
}));
jest.mock('../src/native/NativeArchive', () => ({
  config: jest.fn(async () => ({
    theme: 'system',
    language: 'en',
    onboarded: false,
    sources: [],
    retention: 0,
    version: 'test',
  })),
  stats: jest.fn(async () => ({ bytes: 2048 })),
  status: jest.fn(async () => ({
    granted: false,
    connected: false,
    failed: false,
    revision: 0,
  })),
  openSettings: jest.fn(async () => true),
  installed: jest.fn(async () => [
    { packageName: 'demo.one', label: 'Inbox', enabled: 0 },
    { packageName: 'demo.two', label: 'Reading', enabled: 0 },
  ]),
  monitor: jest.fn(async () => true),
  icon: jest.fn(async () => ''),
  page: jest.fn(async () => []),
  threads: jest.fn(async () => []),
  mark: jest.fn(async () => true),
  preference: jest.fn(async () => true),
}));

test('explains access before sending the owner to Android settings', async () => {
  let app!: ReactTestRenderer;
  await act(async () => {
    app = create(<App />);
  });
  expect(JSON.stringify(app.toJSON())).toContain('Notrace');
  expect(Native.openSettings).not.toHaveBeenCalled();
  const setup = app.root
    .findAllByType(Action)
    .find(p => p.props.label === 'Set up saving');
  await act(async () => setup!.props.onPress());
  expect(Native.openSettings).not.toHaveBeenCalled();
  const grant = app.root
    .findAllByType(Action)
    .find(p => p.props.label === 'Open notification access');
  await act(async () => {
    grant!.props.onPress();
  });
  expect(Native.openSettings).toHaveBeenCalledTimes(1);
  await act(() => app.unmount());
}, 15000);

test('app selection starts empty and sends only the matching package', async () => {
  let app!: ReactTestRenderer;
  const refresh = jest.fn();
  await act(async () => {
    app = create(<Apps sources={[]} refresh={refresh} />);
  });
  expect(Native.monitor).not.toHaveBeenCalled();
  await act(async () => {
    app.root.findByType(Search).props.set('demo.two');
  });
  const rows = app.root.findAllByType(Switch);
  expect(rows).toHaveLength(1);
  expect(rows[0]!.props.value).toBe(false);
  await act(async () => {
    rows[0]!.props.onValueChange(true);
  });
  expect(Native.monitor).toHaveBeenCalledWith('demo.two', true);
  expect(refresh).toHaveBeenCalledTimes(1);
  await act(() => app.unmount());
}, 15000);

test('cloud sync and historical uploads require explicit opt-in', async () => {
  let app!: ReactTestRenderer;
  await act(async () => {
    app = create(<CloudSettings />);
  });
  expect(app.root.findAllByType(Switch)).toHaveLength(0);
  await act(async () => {
    app.root.findByType(Action).props.onPress();
  });
  const switches = app.root.findAllByType(Switch);
  expect(switches.map(item => item.props.value)).toEqual([false, false]);
  expect(app.root.findAllByType(Action)[0]!.props.disabled).toBe(true);
  expect(Cloud.pair).not.toHaveBeenCalled();
  expect(Cloud.sync).not.toHaveBeenCalled();
  await act(() => app.unmount());
});

test('opening privacy preferences does not opt into capture, transfers or auto-read', async () => {
  const config = await Native.config();
  jest.clearAllMocks();
  let app!: ReactTestRenderer;
  await act(async () => {
    app = create(
      <Settings config={config} choose={jest.fn()} refresh={jest.fn()} />,
    );
  });
  const labels = () => app.root.findAllByType(Toggle);
  expect(labels()).toHaveLength(4);
  const privacy = app.root.findAll(
    node =>
      node.props.accessibilityRole === 'button' &&
      node.props.accessibilityState?.expanded === false,
  )[0]!;
  await act(async () => privacy.props.onPress());
  const auto = labels().find(
    el => el.props.label === 'Mark visible messages as read',
  )!;
  expect(auto.findByType(Switch).props.value).toBe(false);
  expect(Native.preference).not.toHaveBeenCalled();
  expect(Native.monitor).not.toHaveBeenCalled();
  expect(Cloud.pair).not.toHaveBeenCalled();
  await act(async () => auto.props.change(true));
  expect(Native.preference).toHaveBeenCalledWith('autoRead', 'yes');
  await act(() => app.unmount());
});

test('owners search from the inbox and navigate between three primary destinations', async () => {
  const config = await Native.config();
  jest
    .mocked(Native.config)
    .mockResolvedValueOnce({ ...config, onboarded: true });
  let app!: ReactTestRenderer;
  await act(async () => {
    app = create(<App />);
  });
  const tab = (label: string) =>
    app.root.findAll(
      node =>
        node.props.accessibilityRole === 'tab' &&
        node.props.accessibilityLabel === label,
    )[0]!;
  await act(async () => {
    app.root.findByProps({ accessibilityRole: 'search' }).props.onPress();
  });
  expect(app.root.findByType(Search).props.placeholder).toBe(
    'Search the archive',
  );
  await act(async () => {
    app.root
      .findAllByType(Action)
      .find(el => el.props.label === 'Back')!
      .props.onPress();
  });
  await act(async () => {
    tab('Saved').props.onPress();
  });
  await act(async () => {
    await new Promise<void>(resolve => setTimeout(resolve, 10));
  });
  expect(jest.mocked(Native.page).mock.calls.at(-1)?.[2]).toBe(true);
  await act(async () => {
    tab('Inbox').props.onPress();
  });
  expect(
    app.root.findByProps({ accessibilityRole: 'search' }).props
      .accessibilityLabel,
  ).toBe('Search people or messages');
  expect(tab('Search')).toBeUndefined();
  expect(tab('Settings')).toBeUndefined();
  expect(tab('Activity')).toBeDefined();
  jest.mocked(Native.stats).mockImplementationOnce(() => new Promise(() => {}));
  await act(async () => tab('Activity').props.onPress());
  const activity = app.root.findByType(Statistics);
  expect(StyleSheet.flatten(activity.parent!.props.style).flex).toBe(1);
  expect(tab('Activity').props.accessibilityState.selected).toBe(true);
  expect(Native.mark).not.toHaveBeenCalled();
  await act(() => app.unmount());
});
