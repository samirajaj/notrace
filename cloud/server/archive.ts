import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import { fold, transaction } from './database.ts';
import { type Data, integer, RequestError, text } from './input.ts';
import { prune } from './media.ts';
import { removeEntry } from './sync.ts';

export function browse(db: DatabaseSync, data: Data) {
  const filters = ['1'];
  const args: SQLInputValue[] = [];
  const query = fold(text(data.query ?? '', 128));
  const oldest = data.sort === 'oldest';
  const ranked = data.sort === 'relevant' && Boolean(query);
  if (query) {
    const fields = ['title', 'body', 'expanded', 'label', 'package'];
    filters.push(
      '(' +
        fields.map(field => 'instr(fold(' + field + '),?)>0').join(' OR ') +
        ')',
    );
    args.push(...fields.map(() => query));
  }
  if (data.content === 'links')
    filters.push(
      "(body LIKE '%http://%' OR body LIKE '%https://%' OR expanded LIKE '%http://%' OR expanded LIKE '%https://%')",
    );
  if (data.content === 'numbers')
    filters.push(
      "(fold(body) GLOB '*[0-9]*' OR fold(expanded) GLOB '*[0-9]*')",
    );
  if (data.source) {
    filters.push('package=?');
    args.push(text(data.source, 255));
  }
  if (data.favorite === true) filters.push('favorite=1');
  if (data.start) {
    filters.push('posted>=? AND posted<?');
    args.push(integer(data.start), integer(data.end));
  }
  const matches = db
    .prepare(
      'SELECT count(*) AS total FROM entries WHERE ' + filters.join(' AND '),
    )
    .get(...args)?.total;
  const direction = oldest ? 'ASC' : 'DESC';
  const score = ranked
    ? 'CASE WHEN instr(fold(body),?)=1 THEN 2 WHEN instr(fold(body),?)>0 THEN 1 ELSE 0 END'
    : '0';
  if (ranked) args.unshift(query, query);
  let cursor = '';
  if (data.before) {
    cursor = ranked
      ? 'WHERE (score,posted,id)<(?,?,?)'
      : oldest
      ? 'WHERE (posted,id)>(?,?)'
      : 'WHERE (posted,id)<(?,?)';
    if (ranked) args.push(integer(data.beforeScore));
    args.push(integer(data.before), integer(data.beforeId, 1));
  }
  const entries = db
    .prepare(
      `
    SELECT * FROM (SELECT id,posted,label,package,icon,title,substr(body,1,320) AS body,
                  favorite,${score} AS score FROM entries WHERE ${filters.join(
        ' AND ',
      )})
    ${cursor} ORDER BY score DESC,posted ${direction},id ${direction} LIMIT 31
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
  // A page carries each shared app icon once. Portraits stay in the inbox.
  const page = entries.slice(0, 30);
  const icons = new Set(
    page.flatMap(item => (typeof item.icon === 'string' ? [item.icon] : [])),
  );
  const pictures = icons.size
    ? db
        .prepare(
          `SELECT digest,png FROM pictures WHERE digest IN (${Array.from(
            icons,
            () => '?',
          ).join(',')})`,
        )
        .all(...icons)
    : [];
  return {
    entries: page,
    pictures,
    more: entries.length > 30,
    matches,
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
    if (action === 'remove') {
      removeEntry(db, Number(item.device), String(item.remote));
      prune(db);
    } else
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
