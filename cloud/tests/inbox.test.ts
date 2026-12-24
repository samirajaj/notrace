import assert from 'node:assert/strict';
import test from 'node:test';
import { openArchive } from '../server/database.ts';
import { synchronize } from '../server/sync.ts';
import { rooms, conversation, mark, stats } from '../server/inbox.ts';

test('paged messages preserve manual reading, device boundaries and deletion', () => {
  const db = openArchive(':memory:');
  db.exec("INSERT INTO devices(token,paired) VALUES ('a',0),('b',0)");
  const item = {
    remote: 'c'.repeat(32),
    label: 'Sample',
    package: 'sample',
    title: 'ريم',
    body: 'Hello',
    expanded: '',
    posted: 400,
    favorite: false,
  };
  function send(device: number, revision: number, messages: unknown[]) {
    synchronize(db, device, {
      ack: 0,
      entries: [
        {
          ...item,
          revision,
          inbox: { name: 'ريم', room: 'one', group: false, messages },
        },
      ],
    });
  }
  const batch = (start: number) =>
    Array.from({ length: 10 }, (_, i) => ({
      ordinal: start + i,
      sender: 'ريم',
      body: 'مرحبا ' + (start + i),
      posted: 200 + i + start,
      unread: true,
    }));
  for (let i = 0; i < 5; i++) send(1, i + 1, batch(i * 10));
  send(2, 1, batch(0));
  assert.equal(rooms(db, { query: 'مَرْحباً' }).rooms.length, 2);
  const first = conversation(db, { id: 1 });
  assert.equal(first.items.length, 40);
  const end = first.items.at(-1)!;
  assert.equal(
    conversation(db, {
      id: 1,
      before: end.posted,
      beforeId: end.id,
      ordinal: end.ordinal,
    }).items.length,
    10,
  );
  assert.equal(stats(db).summary?.unread, 60);
  assert.throws(() => mark(db, { id: 1, ordinal: 1 }));
  for (let i = 0; i < 2; i++) mark(db, { id: 1, ordinal: 1, unread: false });
  assert.equal(stats(db).summary?.unread, 59);
  mark(db, { id: 1, ordinal: 1, unread: true });
  assert.equal(stats(db).summary?.unread, 60);
  mark(db, { id: 1, all: true });
  send(1, 5, batch(40));
  assert.equal(stats(db).summary?.unread, 10);
  assert.equal(rooms(db, { kind: 'unread' }).rooms.length, 1);
  send(1, 6, [{ ordinal: 11, deleted: true }]);
  assert.equal(stats(db).summary?.messages, 59);
  assert.throws(() => send(1, 7, [{ ordinal: 11, sender: 'invalid' }]));
  synchronize(db, 1, {
    ack: 0,
    entries: [{ ...item, revision: 8, deleted: true }],
  });
  assert.equal(stats(db).summary?.total, 10);
  db.close();
});
