import assert from 'node:assert/strict';
import test from 'node:test';
import { browse } from '../server/archive.ts';
import { openArchive } from '../server/database.ts';
import { stats } from '../server/inbox.ts';
import { synchronize } from '../server/sync.ts';

test('archive pages return only the distinct app icons for visible entries', t => {
  const db = openArchive(':memory:');
  t.after(() => db.close());
  db.exec("INSERT INTO devices(token,paired) VALUES ('sample',0)");
  function picture(marker: number) {
    const bytes = Buffer.alloc(33);
    bytes.write('89504e470d0a1a0a0000000d494844520000006000000060', 0, 'hex');
    bytes[32] = marker;
    return bytes.toString('base64');
  }
  for (let i = 1; i <= 31; i++) {
    const item = {
      remote: i.toString(16).padStart(32, '0'),
      revision: 1,
      posted: i,
      package: i === 1 ? 'older' : 'recent',
      label: 'Sample',
      title: 'Demo',
      body: 'Preview',
      expanded: '',
      favorite: false,
      inbox: {
        room: 'sample',
        name: 'Room',
        group: false,
        icon: picture(i === 1 ? 1 : 2),
        portrait: picture(3),
        messages: [],
      },
    };
    synchronize(db, 1, { ack: 0, entries: [item] });
  }
  const first = browse(db, {});
  assert.equal(first.pictures.length, 1);
  assert.equal(first.pictures[0].png, picture(2));
  assert.ok(first.entries.every(e => e.icon === first.pictures[0].digest));
  const end = first.entries.at(-1)!;
  const next = browse(db, { before: end.posted, beforeId: end.id });
  assert.deepEqual(
    next.pictures.map(row => row.png),
    [picture(1)],
  );
  assert.deepEqual(browse(db, { query: 'missing' }).pictures, []);
  assert.equal(stats(db).apps[0].package, 'recent');
});
