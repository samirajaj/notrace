import React from 'react';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { ToastAndroid } from 'react-native';
import Native, { Status } from '../src/native/NativeArchive';
import { savingState, useSaving } from '../src/features/permissions/useSaving';
import { savingCopy } from '../src/features/permissions/copy';

jest.mock('../src/native/NativeArchive', () => ({
  reconnect: jest.fn(async () => true),
}));
const ready = { granted: true, connected: true, revision: 0, failed: false };
const pending = { ...ready, connected: false };

test('a background limit is distinct from lost access, missing sources and a disconnected service', () => {
  const limited = { ...ready, backgroundRestricted: true };
  expect(savingState(limited, 1, true)).toBe('limited');
  expect(savingState(limited, 0, true)).toBe('choose');
  expect(savingState({ ...limited, granted: false }, 1, true)).toBe('off');
  expect(savingState({ ...limited, connected: false }, 1, true)).toBe(
    'stalled',
  );
  expect(savingState({ ...limited, failed: true }, 1, true)).toBe('failure');
});

test('distinguishes a missing permission, an empty selection and an unconfirmed connection', () => {
  expect(savingState({ ...ready, granted: false }, 1, true)).toBe('off');
  expect(savingState(ready, 0, true)).toBe('choose');
  expect(savingState(ready, 1, false)).toBe('ready');
  expect(savingState({ ...ready, failed: true }, 1, false)).toBe('failure');
  expect(savingState(pending, 1, false)).toBe('checking');
  expect(savingState(pending, 1, true)).toBe('stalled');
  expect(Object.keys(savingCopy(true)).sort()).toEqual(
    Object.keys(savingCopy(false)).sort(),
  );
});

test('the UI waits for native recovery and only sends a manual retry on request', async () => {
  jest.useFakeTimers();
  const check = jest.fn();
  const toast = jest.spyOn(ToastAndroid, 'show').mockImplementation(() => {});
  let current!: ReturnType<typeof useSaving>;
  function Probe({ status }: { status: Status }) {
    current = useSaving(status, 1, check, 'Restored');
    return null;
  }
  let app!: ReactTestRenderer;
  try {
    await act(async () => {
      app = create(<Probe status={pending} />);
    });
    act(() => jest.advanceTimersByTime(5000));
    expect(current.state).toBe('checking');
    expect(check).toHaveBeenCalled();
    act(() => app.update(<Probe status={ready} />));
    expect(toast).not.toHaveBeenCalled();
    act(() => app.update(<Probe status={pending} />));
    act(() => jest.advanceTimersByTime(7000));
    expect(current.state).toBe('stalled');
    expect(Native.reconnect).not.toHaveBeenCalled();
    await act(async () => current.retry());
    expect(Native.reconnect).toHaveBeenCalledTimes(1);
    expect(current.state).toBe('checking');
    act(() => app.update(<Probe status={ready} />));
    expect(toast).toHaveBeenCalledTimes(1);
    act(() => app.update(<Probe status={{ ...ready, revision: 2 }} />));
    expect(toast).toHaveBeenCalledTimes(1);
  } finally {
    act(() => app.unmount());
    jest.useRealTimers();
    jest.restoreAllMocks();
  }
});
