import type { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { integer, object, text, RequestError } from './input.ts';

function picture(db: DatabaseSync, value: unknown) {
  if (!value) return null;
  const png = text(value, 65536);
  const bytes = Buffer.from(png, 'base64');
  if (
    bytes.length < 33 ||
    bytes.toString('base64') !== png ||
    bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' ||
    bytes.toString('ascii', 12, 16) !== 'IHDR' ||
    bytes.readUInt32BE(16) !== 96 ||
    bytes.readUInt32BE(20) !== 96
  )
    throw new RequestError();
  const id = createHash('sha256').update(bytes).digest('hex');
  db.prepare('INSERT OR IGNORE INTO pictures VALUES(?,?)').run(id, png);
  return id;
}

export function prune(db: DatabaseSync) {
  db.exec(`DELETE FROM pictures WHERE digest NOT IN(
    SELECT icon FROM entries WHERE icon IS NOT NULL
    UNION SELECT portrait FROM entries WHERE portrait IS NOT NULL
    UNION SELECT portrait FROM messages WHERE portrait IS NOT NULL)`);
}

function flag(value: unknown) {
  if (typeof value !== 'boolean') throw new RequestError();
  return Number(value);
}

export function enrich(
  db: DatabaseSync,
  device: number,
  remote: string,
  revision: number,
  data: unknown,
) {
  const item = object(data);
  const parent = db
    .prepare(
      'SELECT id FROM entries WHERE device=? AND remote=? AND revision=?',
    )
    .get(device, remote, revision)?.id;
  if (!parent) return;
  const room = text(item.room, 64);
  if (!room || !Array.isArray(item.messages) || item.messages.length > 10)
    throw new RequestError();
  db.prepare(
    `UPDATE entries SET room=?,roomName=?,isGroup=?,icon=?,portrait=? WHERE id=?`,
  ).run(
    room,
    text(item.name, 4096),
    flag(item.group),
    picture(db, item.icon),
    picture(db, item.portrait),
    parent,
  );
  for (const raw of item.messages) {
    const row = object(raw);
    const order = integer(row.ordinal);
    if (row.deleted === true) {
      db.prepare('DELETE FROM messages WHERE parent=? AND ordinal=?').run(
        parent,
        order,
      );
      continue;
    }
    const posted = integer(row.posted, 1);
    if (posted > 8640000000000000) throw new RequestError();
    // Read actions in the browser are independent of the phone's reading preferences.
    db.prepare(
      `INSERT INTO messages(parent,ordinal,sender,body,posted,unread,portrait)
      VALUES(?,?,?,?,?,?,?) ON CONFLICT(parent,ordinal) DO UPDATE SET
      sender=excluded.sender,body=excluded.body,posted=excluded.posted,portrait=excluded.portrait`,
    ).run(
      parent,
      order,
      text(row.sender, 4096),
      text(row.body, 16384),
      posted,
      flag(row.unread),
      picture(db, row.portrait),
    );
  }
}
