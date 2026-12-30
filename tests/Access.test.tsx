import React from 'react';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { Theme } from '../src/components/ui';
import { appearance } from '../src/theme/theme';
import { savingCopy } from '../src/features/permissions/copy';
import { Access } from '../src/features/permissions/Access';
import { useSavingControls } from '../src/features/permissions/SavingProvider';
import type { SavingState } from '../src/features/permissions/useSaving';

jest.mock('../src/features/permissions/SavingProvider', () => ({
  useSavingControls: jest.fn(),
}));
jest.mock('../src/native/NativeArchive', () => ({}));

const open = jest.fn(),
  choose = jest.fn();
let app: ReactTestRenderer;

function show(
  state: SavingState,
  placement: 'settings' | 'inbox',
  rtl = false,
) {
  jest.mocked(useSavingControls).mockReturnValue({ state, open, choose });
  act(() => {
    app = create(
      <Theme.Provider value={appearance('dark', rtl ? 'ar' : 'en', null)}>
        <Access placement={placement} />
      </Theme.Provider>,
    );
  });
}

afterEach(() => {
  act(() => app.unmount());
  jest.clearAllMocks();
});

test.each(['checking', 'ready'] as const)(
  'inbox stays quiet while %s',
  state => {
    show(state, 'inbox');
    expect(app.toJSON()).toBeNull();
  },
);

test.each(['off', 'failure', 'stalled', 'limited', 'choose'] as const)(
  'a single inbox action addresses %s',
  state => {
    show(state, 'inbox', true);
    const buttons = app.root.findAll(
      node =>
        node.props.accessibilityRole === 'button' &&
        typeof node.props.onPress === 'function',
      { deep: false },
    );
    expect(buttons).toHaveLength(1);
    const button = buttons[0]!;
    expect(button.props.accessibilityLabel).toContain(savingCopy(true)[state]);
    act(() => button.props.onPress());
    expect(open).toHaveBeenCalledTimes(state === 'choose' ? 0 : 1);
    expect(choose).toHaveBeenCalledTimes(state === 'choose' ? 1 : 0);
  },
);

test('settings always provides a path to the status details', () => {
  show('ready', 'settings');
  const button = app.root.findByProps({ accessibilityRole: 'button' });
  expect(button.props.accessibilityLabel).toContain(savingCopy(false).ready);
  act(() => button.props.onPress());
  expect(open).toHaveBeenCalledTimes(1);
  expect(choose).not.toHaveBeenCalled();
});
