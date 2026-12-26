import type { DatabaseSync } from 'node:sqlite';
import { fold } from './database.ts';
import { integer, text, RequestError, type Data } from './input.ts';

const image = '(SELECT png FROM pictures WHERE digest=t.icon) AS appIcon';

export function rooms(db: DatabaseSync, data: Data) {
  const q = fold(text(data.query ?? '', 128));
  const pkg = text(data.source ?? '', 255);
  const scope =
    data.kind === 'unread'
      ? 'unseen>0'
      : data.kind === 'groups'
      ? 'isGroup=1'
      : data.kind === 'alerts'
      ? 'ordinal<0'
      : '1';
  const results = db
    .prepare(
      `WITH ranked AS(
    SELECT *,row_number() OVER w AS pos,count(*) OVER w AS total,sum(unread) OVER w AS unseen,
        max(instr(fold(roomName||' '||sender||' '||title||' '||body||' '||label),?)) OVER w AS hits
    FROM events WHERE (?='' OR package=?)
    WINDOW w AS (PARTITION BY device,package,room ORDER BY posted DESC,id DESC,ordinal DESC
      ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING))
    SELECT id,posted,label,package,isGroup,ordinal,(room!='') detailed,substr(body,1,240) AS body,substr(sender,1,120) AS sender,
        substr(coalesce(nullif(roomName,''),nullif(sender,''),nullif(title,''),label),1,180) AS title,
        total,unseen,${image},
        (SELECT png FROM pictures WHERE digest=CASE WHEN isGroup THEN roomIcon ELSE coalesce(portrait,roomIcon) END) AS avatar
    FROM ranked t WHERE pos=1 AND (?='' OR hits>0) AND ${scope}
    ORDER BY posted DESC,id DESC LIMIT 31 OFFSET ?`,
    )
    .all(q, pkg, pkg, q, integer(data.offset ?? 0));
  return { rooms: results.slice(0, 30), more: results.length > 30 };
}

function scope(db: DatabaseSync, data: Data) {
  const source = db
    .prepare('SELECT device,package,room FROM entries WHERE id=?')
    .get(integer(data.id, 1));
  if (!source) throw new RequestError(404);
  return [source.device, source.package, source.room];
}

export function conversation(db: DatabaseSync, data: Data) {
  const args = scope(db, data);
  const q = fold(text(data.query ?? '', 128));
  const cursor = data.before ? 'AND (posted,id,ordinal)<(?,?,?)' : '';
  const values = data.before
    ? [
        integer(data.before),
        integer(data.beforeId, 1),
        integer(data.ordinal, -1),
      ]
    : [];
  const items = db
    .prepare(
      `SELECT t.id,t.ordinal,t.sender,t.posted,t.title,t.body,t.unread,
    (SELECT png FROM pictures WHERE digest=t.portrait) AS avatar
    FROM events t WHERE device=? AND package=? AND room=?
    AND (?='' OR instr(fold(sender||' '||body||' '||title),?)>0) ${cursor}
    ORDER BY posted DESC,id DESC,ordinal DESC LIMIT 41`,
    )
    .all(...args, q, q, ...values);
  return { items: items.slice(0, 40), more: items.length > 40 };
}

export function mark(db: DatabaseSync, data: Data) {
  const args = scope(db, data);
  if (data.all === true) {
    const ids =
      'SELECT id FROM entries WHERE device=? AND package=? AND room=?';
    db.prepare(
      'UPDATE messages SET unread=0 WHERE parent IN (' + ids + ')',
    ).run(...args);
    db.prepare(
      'UPDATE entries SET unread=0 WHERE device=? AND package=? AND room=?',
    ).run(...args);
  } else {
    const ordinal = integer(data.ordinal, -1);
    const id = integer(data.id, 1);
    if (typeof data.unread !== 'boolean') throw new RequestError();
    const unread = Number(data.unread);
    if (ordinal === -1)
      db.prepare('UPDATE entries SET unread=? WHERE id=?').run(unread, id);
    else
      db.prepare(
        'UPDATE messages SET unread=? WHERE parent=? AND ordinal=?',
      ).run(unread, id, ordinal);
  }
  return { ok: true };
}

export function stats(db: DatabaseSync) {
  const summary = db
    .prepare(
      `SELECT count(*) AS total,coalesce(sum(unread),0) AS unread,
    (SELECT count(*) FROM entries) AS notifications,
    (SELECT count(*) FROM messages) AS messages,
    (SELECT count(*) FROM pictures) AS icons,
    (SELECT page_count*page_size FROM pragma_page_count(),pragma_page_size()) AS bytes FROM events`,
    )
    .get();
  const apps = db
    .prepare(
      `SELECT package,max(label) label,count(*) total FROM events
    GROUP BY package ORDER BY total DESC LIMIT 50`,
    )
    .all();
  return { summary, apps };
}
