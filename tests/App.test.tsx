import React from 'react';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { Action } from '../src/components/ui';
import App from '../src/app/App';
import Native from '../src/native/NativeArchive';

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../src/native/NativeArchive', () => ({
  config: jest.fn(async () => ({
    theme: 'system',
    language: 'en',
    onboarded: false,
    sources: [],
    retention: 0,
    version: 'test',
  })),
  status: jest.fn(async () => ({
    granted: false,
    connected: false,
    failed: false,
    revision: 0,
  })),
  openSettings: jest.fn(async () => true),
  installed: jest.fn(async () => []),
  page: jest.fn(async () => []),
  preference: jest.fn(async () => true),
}));

test('explains access before sending the owner to Android settings', async () => {
  let app!: ReactTestRenderer;
  await act(async () => {
    app = create(<App />);
  });
  expect(JSON.stringify(app.toJSON())).toContain('Notrace');
  expect(Native.openSettings).not.toHaveBeenCalled();
  const grant = app.root
    .findAllByType(Action)
    .find(p => p.props.label === 'Open notification access');
  await act(async () => {
    grant!.props.onPress();
  });
  expect(Native.openSettings).toHaveBeenCalledTimes(1);
  await act(() => app.unmount());
});
