import { DatabaseSync } from 'node:sqlite';

export function fold(value: string) {
  return value
    .toLowerCase()
    .replace(/[ـً-ٰٟ]/gu, '')
    .replace(/[أإآٱ]/gu, 'ا')
    .replace(/[٠-٩۰-۹]/gu, c => String(c.charCodeAt(0) % 16))
    .trim()
    .replace(/\s+/gu, ' ');
}

export function openArchive(file: string) {
  const db = new DatabaseSync(file);
  db.function('fold', { deterministic: true }, value =>
    fold(String(value ?? '')),
  );
  db.exec(
    'PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON;',
  );
  const version = db.prepare('PRAGMA user_version').get()?.user_version;
  if (version === 1) return db;
  if (version !== 0) throw new Error('Unsupported archive version');
  db.exec(`
    BEGIN IMMEDIATE;
    CREATE TABLE devices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token TEXT UNIQUE NOT NULL,
      paired INTEGER NOT NULL,
      seen INTEGER
    ) STRICT;
    CREATE TABLE entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      device INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
      remote TEXT NOT NULL,
      revision INTEGER NOT NULL,
      posted INTEGER NOT NULL,
      package TEXT NOT NULL,
      label TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      expanded TEXT NOT NULL,
      favorite INTEGER NOT NULL,
      UNIQUE(device,remote)
    ) STRICT;
    CREATE INDEX recent ON entries(posted DESC,id DESC);
    CREATE INDEX source ON entries(package,posted DESC,id DESC);
    CREATE INDEX starred ON entries(favorite,posted DESC,id DESC);
    CREATE TABLE commands (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      device INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
      remote TEXT NOT NULL,
      action TEXT NOT NULL CHECK(action IN ('remove','star','unstar')),
      UNIQUE(device,remote)
    ) STRICT;
    CREATE TABLE deleted (
      device INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
      remote TEXT NOT NULL,
      PRIMARY KEY(device,remote)
    ) STRICT;
    PRAGMA user_version=1;
    COMMIT;
  `);
  return db;
}

export function transaction<T>(db: DatabaseSync, work: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
