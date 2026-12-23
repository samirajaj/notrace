import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import { transaction } from './database.ts';
import { type Data, integer, RequestError, text } from './input.ts';
import { removeEntry } from './sync.ts';

export function browse(db: DatabaseSync, data: Data) {
  const filters = ['1'];
  const args: SQLInputValue[] = [];
  const query = text(data.query ?? '', 128).trim();
  if (query) {
    const literal = '%' + query.replace(/[!%_]/g, '!$&') + '%';
    const fields = ['title', 'body', 'expanded', 'label', 'package'];
    filters.push(
      '(' + fields.map(f => f + " LIKE ? ESCAPE '!'").join(' OR ') + ')',
    );
    args.push(...fields.map(() => literal));
  }
  if (data.source) {
    filters.push('package=?');
    args.push(text(data.source, 255));
  }
  if (data.favorite === true) filters.push('favorite=1');
  if (data.start) {
    filters.push('posted>=? AND posted<?');
    args.push(integer(data.start), integer(data.end));
  }
  if (data.before) {
    filters.push('(posted,id)<(?,?)');
    args.push(integer(data.before), integer(data.beforeId, 1));
  }
  const entries = db
    .prepare(
      `
    SELECT id,posted,label,package,title,substr(body,1,320) AS body,favorite
    FROM entries WHERE ${filters.join(' AND ')}
    ORDER BY posted DESC,id DESC LIMIT 31
  `,
    )
    .all(...args);
  const sources = db
    .prepare(
      `
    SELECT package,max(label) AS label,count(*) AS count
    FROM entries GROUP BY package ORDER BY count DESC
  `,
    )
    .all();
  const counts = db
    .prepare(
      `
    SELECT count(*) AS total,coalesce(sum(favorite),0) AS starred FROM entries
  `,
    )
    .get();
  return {
    entries: entries.slice(0, 30),
    more: entries.length > 30,
    sources,
    counts,
  };
}

export function detail(db: DatabaseSync, data: Data) {
  const entry = db
    .prepare(
      `
    SELECT id,posted,label,package,title,body,expanded,favorite FROM entries WHERE id=?
  `,
    )
    .get(integer(data.id, 1));
  if (!entry) throw new RequestError(404);
  return entry;
}

export function edit(db: DatabaseSync, data: Data) {
  const id = integer(data.id, 1);
  const action = text(data.action, 10);
  if (!['remove', 'star', 'unstar'].includes(action)) throw new RequestError();
  return transaction(db, () => {
    const item = db
      .prepare('SELECT device,remote FROM entries WHERE id=?')
      .get(id);
    if (!item) throw new RequestError(404);
    if (action === 'remove')
      removeEntry(db, Number(item.device), String(item.remote));
    else
      db.prepare('UPDATE entries SET favorite=? WHERE id=?').run(
        Number(action === 'star'),
        id,
      );
    db.prepare(
      'INSERT OR REPLACE INTO commands(device,remote,action) VALUES(?,?,?)',
    ).run(item.device, item.remote, action);
    return { ok: true };
  });
}
