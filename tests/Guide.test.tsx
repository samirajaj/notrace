import React from 'react';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { Alert, Platform } from 'react-native';
import { Action, Theme } from '../src/components/ui';
import { appearance } from '../src/theme/theme';
import Native from '../src/native/NativeArchive';
import { SavingSheet } from '../src/features/permissions/SavingSheet';
import type { SavingState } from '../src/features/permissions/useSaving';
import { savingCopy } from '../src/features/permissions/copy';

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../src/native/NativeArchive', () => ({
  openAppInfo: jest.fn(async () => true),
  openSettings: jest.fn(async () => true),
}));

let view: ReactTestRenderer;
const retry = jest.fn(),
  choose = jest.fn();
async function show(state: SavingState, rtl = false) {
  await act(async () => {
    view = create(
      <Theme.Provider value={appearance('dark', rtl ? 'ar' : 'en', null)}>
        <SavingSheet
          state={state}
          close={jest.fn()}
          count={state === 'choose' ? 0 : 2}
          retry={retry}
          choose={choose}
        />
      </Theme.Provider>,
    );
  });
}
function press(label: string) {
  const control = view.root
    .findAllByType(Action)
    .find(el => el.props.label === label);
  return act(async () => {
    await control!.props.onPress();
  });
}
const content = () => JSON.stringify(view.toJSON());

afterEach(() => {
  act(() => view.unmount());
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

test.each([true, false])(
  'restricted settings help is opt-in and returns to the access step, rtl=%s',
  async rtl => {
    const c = savingCopy(rtl);
    await show('off', rtl);
    expect(content()).not.toContain(c.trust);
    await press(c.blocked);
    expect(content()).toContain(c.trust);
    expect(Native.openAppInfo).not.toHaveBeenCalled();
    await press(c.appInfo);
    expect(Native.openAppInfo).toHaveBeenCalledTimes(1);
    expect(content()).toContain(c.why);
    expect(Native.openSettings).not.toHaveBeenCalled();
    await press(c.open);
    expect(Native.openSettings).toHaveBeenCalledTimes(1);
  },
);

test('missing Android settings surfaces manual instructions', async () => {
  const c = savingCopy(false);
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.mocked(Native.openSettings).mockResolvedValueOnce(false);
  await show('off');
  await press(c.open);
  expect(alert).toHaveBeenCalledWith(c.unavailable);
});

test('a stalled listener offers retry without diagnosing a restriction', async () => {
  const c = savingCopy(false);
  await show('stalled');
  expect(content()).toContain(c.whyStalled);
  expect(content()).not.toContain(c.menu);
  await press(c.retry);
  expect(retry).toHaveBeenCalledTimes(1);
  await press(c.help);
  expect(content()).toContain(c.verify);
  expect(content()).toContain(c.battery);
  expect(content()).not.toContain(c.blocked);
});

test.each([
  ['Redmi', true, 'xiaomi'],
  ['Xiaomi', false, 'xiaomi'],
  ['samsung', true, 'samsung'],
] as const)(
  'shows background help for %s without changing settings',
  async (brand, rtl, guide) => {
    const c = savingCopy(rtl);
    const original = Object.getOwnPropertyDescriptors(Platform);
    try {
      Object.defineProperties(Platform, {
        OS: { value: 'android', configurable: true },
        constants: {
          value: { Brand: brand, Manufacturer: brand },
          configurable: true,
        },
      });
      await show('limited', rtl);
      expect(content()).toContain(c.limitedHint);
      expect(content()).toContain(c.connected);
      expect(content()).toContain(c[guide]);
      expect(content()).not.toContain(c.restriction);
      expect(Native.openAppInfo).not.toHaveBeenCalled();
      await press(c.appInfo);
      expect(Native.openAppInfo).toHaveBeenCalledTimes(1);
      expect(Native.openSettings).not.toHaveBeenCalled();
    } finally {
      Object.defineProperties(Platform, original);
    }
  },
);

test('an empty but connected archive reports readiness without a fabricated timestamp', async () => {
  const c = savingCopy(false);
  await show('ready');
  expect(content()).toContain(c.none);
  expect(content()).toContain(c.connected);
  expect(Native.openSettings).not.toHaveBeenCalled();
});
