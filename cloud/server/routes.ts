import type { IncomingMessage, ServerResponse } from 'node:http';
import type { DatabaseSync } from 'node:sqlite';
import { rooms, conversation, mark, stats } from './inbox.ts';
import { transaction } from './database.ts';
import { prune } from './media.ts';
import { access } from './access.ts';
import { browse, detail, edit } from './archive.ts';
import { synchronize } from './sync.ts';
import { type Data, integer, RequestError } from './input.ts';

export function routes(db: DatabaseSync, origin: string, owner: string) {
  const auth = access(db, owner, origin.startsWith('https://'));
  return (req: IncomingMessage, res: ServerResponse, data: Data) => {
    const path = req.url;
    if (path === '/api/pair' || path === '/api/sync') {
      if (req.headers.origin || req.headers.cookie) throw new RequestError(403);
      if (path === '/api/pair') return { ...auth.pair(data.code), inbox: true };
      return synchronize(db, auth.device(req.headers.authorization), data);
    }
    if (req.headers.origin !== origin) throw new RequestError(403);
    if (path === '/api/login') {
      res.setHeader('Set-Cookie', auth.login(data.key));
      return { ok: true };
    }
    const session = auth.session(req.headers.cookie);
    switch (path) {
      case '/api/logout':
        res.setHeader('Set-Cookie', auth.logout(session));
        return { ok: true };
      case '/api/rooms':
        return rooms(db, data);
      case '/api/conversation':
        return conversation(db, data);
      case '/api/read':
        return transaction(db, () => mark(db, data));
      case '/api/stats':
        return stats(db);
      case '/api/list':
        return browse(db, data);
      case '/api/detail':
        return detail(db, data);
      case '/api/edit':
        return edit(db, data);
      case '/api/code':
        return auth.issue();
      case '/api/devices':
        return db
          .prepare('SELECT id,paired,seen FROM devices ORDER BY id DESC')
          .all();
      case '/api/forget': {
        // Removing a link purges its cloud copy without issuing a phone deletion.
        db.prepare('DELETE FROM devices WHERE id=?').run(integer(data.id, 1));
        prune(db);
        return { ok: true };
      }
      default:
        throw new RequestError(404);
    }
  };
}
