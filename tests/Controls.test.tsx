import React from 'react';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { ToastAndroid } from 'react-native';
import { Action, Search, Theme } from '../src/components/ui';
import { TabStrip } from '../src/components/TabStrip';
import { appearance } from '../src/theme/theme';

jest.mock('../src/native/NativeArchive', () => ({}));
test('Arabic icon actions expose names and explain a long press without executing the action', async () => {
  const set = jest.fn();
  const toast = jest.spyOn(ToastAndroid, 'show').mockImplementation(() => {});
  let app!: ReactTestRenderer;
  await act(async () => {
    app = create(
      <Theme.Provider value={appearance('dark', 'ar', null)}>
        <Search placeholder="بحث" value="ريم" set={set} />
      </Theme.Provider>,
    );
  });
  const clear = app.root.findByType(Action);
  expect(clear.props.kind).toBe('icon');
  const button = clear.findByProps({ accessibilityRole: 'button' });
  expect(button.props.accessibilityLabel).toBe('مسح البحث');
  button.props.onLongPress();
  expect(toast).toHaveBeenCalledWith('مسح البحث', ToastAndroid.SHORT);
  expect(set).not.toHaveBeenCalled();
  button.props.onPress();
  expect(set).toHaveBeenCalledWith('');
  toast.mockRestore();
  await act(() => app.unmount());
});
test('compact inbox tabs retain labels, selection and activation', async () => {
  const change = jest.fn();
  let app!: ReactTestRenderer;
  await act(async () => {
    app = create(
      <TabStrip
        items={['الكل', 'المجموعات']}
        current="الكل"
        icons={['list', 'people']}
        change={change}
      />,
    );
  });
  const groups = app.root.findByProps({ accessibilityLabel: 'المجموعات' });
  expect(groups.props.accessibilityState.selected).toBe(false);
  groups.props.onPress();
  expect(change).toHaveBeenCalledWith('المجموعات');
  await act(() => app.unmount());
});
