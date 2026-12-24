import type { DatabaseSync } from 'node:sqlite';
import { enrich, prune } from './media.ts';
import { transaction } from './database.ts';
import { type Data, integer, parseEntry, RequestError } from './input.ts';

export function removeEntry(db: DatabaseSync, device: number, remote: string) {
  db.prepare('DELETE FROM entries WHERE device=? AND remote=?').run(
    device,
    remote,
  );
  db.prepare('INSERT OR IGNORE INTO deleted VALUES(?,?)').run(device, remote);
}

const save = `
  INSERT INTO entries(device,remote,revision,posted,package,label,title,body,expanded,favorite,unread)
  VALUES(?,?,?,?,?,?,?,?,?,?,?)
  ON CONFLICT(device,remote) DO UPDATE SET
    revision=excluded.revision,posted=excluded.posted,
    package=excluded.package,label=excluded.label,title=excluded.title,
    body=excluded.body,expanded=excluded.expanded,
    favorite=CASE WHEN EXISTS (
      SELECT 1 FROM commands WHERE device=excluded.device AND remote=excluded.remote
    ) THEN entries.favorite ELSE excluded.favorite END
  WHERE excluded.revision > entries.revision
`;

export function synchronize(db: DatabaseSync, device: number, data: Data) {
  const ack = integer(data.ack);
  if (!Array.isArray(data.entries) || data.entries.length > 10)
    throw new RequestError();
  const batch = data.entries.map(parseEntry);
  return transaction(db, () => {
    let cleanup = false;
    db.prepare('DELETE FROM commands WHERE device=? AND seq<=?').run(
      device,
      ack,
    );
    const upsert = db.prepare(save);
    const removed = db.prepare(
      'SELECT 1 FROM deleted WHERE device=? AND remote=?',
    );
    for (const item of batch) {
      if (item.deleted) {
        removeEntry(db, device, item.remote);
        cleanup = true;
      } else if (!removed.get(device, item.remote)) {
        upsert.run(
          device,
          item.remote,
          item.revision,
          item.posted,
          item.package,
          item.label,
          item.title,
          item.body,
          item.expanded,
          item.favorite,
          item.unread,
        );
        if (item.inbox !== undefined) {
          enrich(db, device, item.remote, item.revision, item.inbox);
          cleanup = true;
        }
      }
    }
    if (cleanup) prune(db);
    db.prepare('UPDATE devices SET seen=? WHERE id=?').run(Date.now(), device);
    const changes = db
      .prepare(
        `
      SELECT seq,remote,action FROM commands
      WHERE device=? ORDER BY seq LIMIT 50
    `,
      )
      .all(device);
    return { changes };
  });
}
