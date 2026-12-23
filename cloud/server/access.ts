import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { RequestError, text } from './input.ts';

const digest = (value: string) => createHash('sha256').update(value).digest();
const token = () => randomBytes(32).toString('base64url');
const lifetime = 12 * 60 * 60;

export function access(db: DatabaseSync, owner: string, secure: boolean) {
  const sessions = new Map<string, number>();
  const cookieName = secure ? '__Host-notrace' : 'notrace';
  const expected = digest(owner);
  let pair: { code: string; expires: number } | undefined;
  let attempts = 0;
  let reset = 0;
  function check(valid: boolean) {
    if (Date.now() >= reset) {
      attempts = 0;
      reset = Date.now() + 60000;
    }
    if (attempts >= 12) throw new RequestError(429);
    if (!valid) {
      attempts++;
      throw new RequestError(401);
    }
  }
  function cookie(id: string, ttl: number) {
    return (
      `${cookieName}=${id}; Path=/; Max-Age=${ttl}; HttpOnly; SameSite=Strict` +
      (secure ? '; Secure' : '')
    );
  }
  return {
    login(key: unknown) {
      check(timingSafeEqual(expected, digest(text(key, 128))));
      for (const [id, expires] of sessions)
        if (expires <= Date.now()) sessions.delete(id);
      if (sessions.size >= 16) sessions.delete(sessions.keys().next().value!);
      const id = token();
      sessions.set(id, Date.now() + lifetime * 1000);
      return cookie(id, lifetime);
    },
    session(header = '') {
      const id = header
        .split(';')
        .map(x => x.trim())
        .find(x => x.startsWith(cookieName + '='))
        ?.split('=')[1];
      if (!id || (sessions.get(id) ?? 0) <= Date.now())
        throw new RequestError(401);
      return id;
    },
    logout(id: string) {
      sessions.delete(id);
      pair = undefined;
      return cookie('', 0);
    },
    issue() {
      pair = {
        code: randomBytes(8).toString('hex'),
        expires: Date.now() + 300000,
      };
      return pair;
    },
    pair(code: unknown) {
      check(
        !!pair &&
          Date.now() < pair.expires &&
          timingSafeEqual(digest(text(code, 32)), digest(pair.code)),
      );
      pair = undefined;
      const key = token();
      const result = db
        .prepare('INSERT INTO devices(token,paired) VALUES(?,?)')
        .run(digest(key).toString('hex'), Date.now());
      return { token: key, id: Number(result.lastInsertRowid) };
    },
    device(header = '') {
      if (!/^Bearer [A-Za-z0-9_-]{43}$/.test(header))
        throw new RequestError(401);
      const row = db
        .prepare('SELECT id FROM devices WHERE token=?')
        .get(digest(header.slice(7)).toString('hex'));
      if (!row) throw new RequestError(401);
      return Number(row.id);
    },
  };
}
