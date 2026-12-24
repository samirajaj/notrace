import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { openArchive } from '../server/database.ts';
import { application } from '../server/http.ts';

test('owner, mobile and cross-origin requests have separate permissions', async t => {
  const owner = randomBytes(32).toString('hex');
  const db = openArchive(':memory:');
  const app = application(db, 'https://archive.example', owner);
  await new Promise<void>(resolve => app.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    app.close();
    db.close();
  });
  const url = 'http://127.0.0.1:' + (app.address() as AddressInfo).port;
  function post(
    path: string,
    data: object,
    headers: Record<string, string> = {},
  ) {
    return fetch(url + '/api/' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(data),
    });
  }
  const browser = { Origin: 'https://archive.example' };
  assert.equal((await post('list', {}, browser)).status, 401);
  assert.equal(
    (await post('login', { key: owner }, { Origin: 'https://other.example' }))
      .status,
    403,
  );
  const login = await post('login', { key: owner }, browser);
  const cookie = login.headers.get('set-cookie')!;
  assert.match(cookie, /HttpOnly; SameSite=Strict; Secure/);
  const session = { ...browser, Cookie: cookie.split(';')[0] };
  const { code } = await (await post('code', {}, session)).json();
  const { token, id } = await (await post('pair', { code })).json();
  assert.equal((await post('pair', { code })).status, 401);
  const device = { Authorization: 'Bearer ' + token };
  for (const path of ['list', 'rooms', 'stats', 'conversation', 'read']) {
    assert.equal((await post(path, {}, { ...browser, ...device })).status, 401);
    assert.equal(
      (await post(path, {}, { ...session, Origin: 'https://other.example' }))
        .status,
      403,
    );
  }
  const batch = { ack: 0, entries: [] };
  assert.equal((await post('sync', batch, device)).status, 200);
  assert.equal((await post('forget', { id }, session)).status, 200);
  assert.equal((await post('sync', batch, device)).status, 401);
  await post('logout', {}, session);
  assert.equal((await post('list', {}, session)).status, 401);
});
