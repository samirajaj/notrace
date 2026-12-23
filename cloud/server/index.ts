import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { openArchive } from './database.ts';
import { application } from './http.ts';

const origin = process.env.PUBLIC_ORIGIN ?? 'http://localhost:8787';
if (
  new URL(origin).origin !== origin ||
  (!origin.startsWith('https://') && origin !== 'http://localhost:8787')
) {
  throw new Error('Expected an HTTPS origin or the loopback development URL');
}
const file = '/vault/owner-key';
if (!existsSync(file)) {
  writeFileSync(file, randomBytes(32).toString('base64url') + '\n', {
    flag: 'wx',
    mode: 0o600,
  });
}
const owner = readFileSync(file, 'utf8').trim();
if (!/^[A-Za-z0-9_-]{43}$/.test(owner))
  throw new Error('Invalid owner key file');
const db = openArchive('/data/archive.sqlite');
const server = application(db, origin, owner);
server.listen(8787, '0.0.0.0');
process.once('SIGTERM', () => server.close(() => db.close()));
