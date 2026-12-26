import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { openArchive } from '../server/database.ts';
import { application } from '../server/http.ts';

// Use a separate loopback origin and an in-memory archive. No Compose credentials or volumes.
const origin = 'http://127.0.0.1:17884';

export async function dashboard(t) {
  const db = openArchive(':memory:');
  const key = randomBytes(32).toString('base64url');
  const server = application(db, origin, key);
  server.listen(17884, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.close();
    db.close();
  });
  const browser = await chromium.launch(
    process.env.CHROME_BIN
      ? { executablePath: process.env.CHROME_BIN }
      : { channel: 'chrome' },
  );
  t.after(() => browser.close());
  const page = await browser.newPage({ locale: 'en-US', colorScheme: 'light' });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.name));
  page.on('response', response => {
    if (response.status() >= 400 && response.status() !== 401)
      errors.push(new URL(response.url()).pathname);
  });
  t.after(() => assert.deepEqual(errors, []));

  // Mirror the two branding paths installed by the Dockerfile.
  await page.route(origin + '/**', async route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/mark.svg' || /^\/icons\/[a-z-]+\.png$/.test(path)) {
      const asset =
        path === '/mark.svg' ? 'app-icon.svg' : path.replace('/icons/', 'ui/');
      const body = await readFile(
        new URL('../../assets/branding/' + asset, import.meta.url),
      );
      return route.fulfill({
        body,
        contentType: path === '/mark.svg' ? 'image/svg+xml' : 'image/png',
      });
    }
    return route.continue();
  });
  await page.goto(origin);
  await page.locator('#key').fill(key);
  await page.locator('#login .primary').click();
  await page.locator('.empty').waitFor();
  return page;
}

async function post(path, payload, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const response = await fetch(origin + '/api/' + path, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  assert.equal(response.status, 200);
  return response.json();
}

export async function pair(page, extraPages = 0) {
  await page.locator('#devices').click();
  await page.locator('#content .primary').click();
  const code = await page.locator('.code').innerText();
  const { token } = await post('pair', { code });
  await page.locator('#close').click();
  const posted = Date.now();
  await post(
    'sync',
    {
      ack: 0,
      entries: [
        {
          remote: 'a'.repeat(32),
          revision: 1,
          package: 'demo.chat',
          label: 'Sample',
          title: 'Book club',
          posted,
          body: 'See you soon',
          expanded: '<img src=x>',
          favorite: false,
          inbox: {
            room: 'books',
            name: 'Book club',
            group: true,
            messages: [
              {
                ordinal: 0,
                posted: posted - 1000,
                sender: 'Demo',
                body: 'غدًا في المكتبة',
                unread: true,
              },
              {
                ordinal: 1,
                posted,
                sender: 'Sample',
                body: 'See you soon',
                unread: true,
              },
            ],
          },
        },
      ],
    },
    token,
  );
  for (let batch = 0; batch < extraPages; batch++) {
    const entries = Array.from({ length: 10 }, (_, i) => {
      const index = batch * 10 + i + 1;
      return {
        remote: index.toString(16).padStart(32, '0'),
        revision: 1,
        package: 'demo.chat',
        label: 'Sample',
        posted: posted - index,
        title: 'Note ' + index,
        body: 'Page test',
        expanded: '',
        favorite: false,
      };
    });
    await post('sync', { ack: 0, entries }, token);
  }
  await page.locator('#refresh').click();
  await page.locator('.entry').first().waitFor();
}
