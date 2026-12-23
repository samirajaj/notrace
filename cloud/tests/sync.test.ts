import assert from 'node:assert/strict';
import test from 'node:test';
import { openArchive } from '../server/database.ts';
import { browse, edit } from '../server/archive.ts';
import { synchronize } from '../server/sync.ts';

const item = {
  remote: 'a'.repeat(32),
  revision: 1,
  label: 'Demo',
  package: 'demo',
  title: 'رسالة',
  body: '100% 😀',
  expanded: '',
  posted: 1234,
  favorite: false,
};
function fixture() {
  const db = openArchive(':memory:');
  db.exec("INSERT INTO devices(token,paired) VALUES ('a',0),('b',0)");
  return db;
}
test('retries are idempotent and queued web edits win conflicts', () => {
  const db = fixture();
  const send = (revision: number, ack = 0) =>
    synchronize(db, 1, { ack, entries: [{ ...item, revision }] });
  send(1);
  send(1);
  assert.equal(browse(db, { query: '100%' }).entries.length, 1);
  assert.equal(browse(db, { query: 'x%' }).entries.length, 0);
  edit(db, { id: 1, action: 'star' });
  const pending = send(2).changes;
  assert.equal(pending[0].action, 'star');
  assert.equal(browse(db, { favorite: true }).entries.length, 1);
  assert.equal(synchronize(db, 2, { ack: 0, entries: [] }).changes.length, 0);
  assert.equal(send(2, 1).changes.length, 0);
  edit(db, { id: 1, action: 'remove' });
  send(3);
  assert.equal(browse(db, {}).entries.length, 0);
  db.close();
});
test('malformed batches persist nothing, deletion is scoped to a phone', () => {
  const db = fixture();
  assert.throws(() => synchronize(db, 1, { ack: 0, entries: [item, {}] }));
  assert.equal(browse(db, {}).entries.length, 0);
  for (const device of [1, 2])
    synchronize(db, device, { ack: 0, entries: [item] });
  synchronize(db, 1, { ack: 0, entries: [{ ...item, deleted: true }] });
  assert.equal(browse(db, { query: 'رسالة' }).entries.length, 1);
  db.close();
});
