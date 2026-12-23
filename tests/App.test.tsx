import React from 'react';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import App from '../src/app/App';

test('mounts the Android entry screen', async () => {
  let app!: ReactTestRenderer;
  await act(() => {
    app = create(<App />);
  });
  expect(JSON.stringify(app.toJSON())).toContain('Notrace');
  await act(() => app.unmount());
});
