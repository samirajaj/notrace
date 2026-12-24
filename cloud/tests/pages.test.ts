import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openArchive } from '../server/database.ts';
import { browse, detail } from '../server/archive.ts';
import { synchronize } from '../server/sync.ts';

test('equal timestamps page without gaps and filters use a half-open day', t => {
  const db = openArchive(':memory:');
  t.after(() => db.close());
  db.exec("INSERT INTO devices(token,paired) VALUES ('a',0)");
  for (let id = 1; id <= 31; id++) {
    const entry = {
      remote: id.toString(16).padStart(32, '0'),
      revision: 1,
      posted: 1000,
      label: 'Demo',
      package: id === 1 ? 'first' : 'other',
      title: 'Example',
      body: 'x'.repeat(500),
      expanded: 'test_%',
      favorite: id === 1,
    };
    synchronize(db, 1, { ack: 0, entries: [entry] });
  }
  const page = browse(db, { start: 1000, end: 2000 });
  assert.equal(page.more, true);
  assert.equal(page.entries.length, 30);
  assert.equal(page.entries[0].body, 'x'.repeat(320));
  const last = page.entries.at(-1)!;
  const next = browse(db, { before: last.posted, beforeId: last.id });
  assert.equal(next.more, false);
  assert.deepEqual(
    next.entries.map(item => item.id),
    [1],
  );
  assert.equal(detail(db, { id: 1 }).body, 'x'.repeat(500));
  assert.equal(browse(db, { start: 1, end: 1000 }).entries.length, 0);
  assert.equal(
    browse(db, { source: 'first', favorite: true, query: '_%' }).entries.length,
    1,
  );
  assert.equal(
    browse(db, { source: 'other', favorite: true }).entries.length,
    0,
  );
});
test('dashboard matches Arabic variants and retains a stable cursor in both orders', t => {
  const db = openArchive(':memory:');
  t.after(() => db.close());
  db.exec("INSERT INTO devices(token,paired) VALUES ('sample',0)");
  for (let i = 1; i <= 35; i++) {
    synchronize(db, 1, {
      ack: 0,
      entries: [
        {
          remote: i.toString(16).padStart(32, '0'),
          revision: 1,
          posted: 1000,
          label: 'Inbox',
          package: 'demo',
          title: 'أَحْمـد',
          body: (i <= 32 ? '' : 'note ') + 'غَدًا ١٢٣',
          expanded: '',
          favorite: false,
        },
      ],
    });
  }
  for (const sort of ['oldest', 'relevant']) {
    const filters = { query: 'غدا 123', content: 'numbers', sort };
    const page = browse(db, filters);
    assert.equal(page.matches, 35);
    const last = page.entries.at(-1)!;
    const more = browse(db, {
      ...filters,
      before: last.posted,
      beforeId: last.id,
      beforeScore: last.score,
    });
    assert.equal(more.entries.length, 5);
    assert.equal(
      new Set([...page.entries, ...more.entries].map(item => item.id)).size,
      35,
    );
  }
  assert.equal(browse(db, { query: 'احمد' }).matches, 35);
  assert.equal(browse(db, { content: 'links' }).matches, 0);
});
