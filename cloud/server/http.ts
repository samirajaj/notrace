import { createServer, type IncomingMessage } from 'node:http';
import { readFile } from 'node:fs/promises';
import type { DatabaseSync } from 'node:sqlite';
import { object, RequestError } from './input.ts';
import { routes } from './routes.ts';

const headers = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy':
    "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'",
};
const types: Record<string, string> = {
  html: 'text/html',
  js: 'text/javascript',
  css: 'text/css',
  svg: 'image/svg+xml',
  png: 'image/png',
};
async function body(req: IncomingMessage) {
  if (
    !/^application\/json(?:; *charset=utf-8)?$/i.test(
      req.headers['content-type'] ?? '',
    )
  ) {
    throw new RequestError(415);
  }
  let size = 0;
  const limit = req.url === '/api/sync' ? 2_000_000 : 4096;
  const parts: Buffer[] = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new RequestError(413);
    parts.push(chunk);
  }
  try {
    return object(JSON.parse(Buffer.concat(parts).toString('utf8')));
  } catch {
    throw new RequestError();
  }
}

export function application(db: DatabaseSync, origin: string, key: string) {
  const api = routes(db, origin, key);
  return createServer(
    { requestTimeout: 20000, headersTimeout: 10000 },
    async (req, res) => {
      for (const [name, value] of Object.entries(headers))
        res.setHeader(name, value);
      try {
        if (req.method === 'POST') {
          const payload = await body(req);
          const result = api(req, res, payload);
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(result));
          return;
        }
        if (req.method !== 'GET') throw new RequestError(405);
        if (req.url === '/health') {
          res.end('ok');
          return;
        }
        const path = req.url === '/' ? '/index.html' : req.url ?? '';
        if (!/^\/(?:[a-z-]+\/)?[a-z-]+\.(js|css|html|svg|png)$/.test(path)) {
          throw new RequestError(404);
        }
        const file = new URL('..' + '/web' + path, import.meta.url);
        const data = await readFile(file).catch(() => {
          throw new RequestError(404);
        });
        res.setHeader(
          'Content-Type',
          types[path.split('.').pop()!] + '; charset=utf-8',
        );
        res.end(data);
      } catch (error) {
        res.writeHead(error instanceof RequestError ? error.status : 500, {
          'Content-Type': 'application/json',
        });
        res.end('{"error":"request_failed"}');
      }
    },
  );
}
