import assert from 'node:assert/strict';
import test from 'node:test';
import { dashboard, pair } from './fixture.js';

test('icon hints work with a mouse and keyboard and dismissal leaves the dialog open', async t => {
  const page = await dashboard(t);
  const tip = page.getByRole('tooltip');
  await page.locator('#filter').hover();
  await tip.waitFor();
  assert.equal(await tip.innerText(), 'Sort and filter');
  await page.keyboard.press('Escape');
  await tip.waitFor({ state: 'hidden' });
  await page.locator('#devices').click();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await tip.waitFor();
  assert.equal(await tip.innerText(), 'Close');
  await page.keyboard.press('Escape');
  await tip.waitFor({ state: 'hidden' });
  assert.ok(await page.locator('#modal').isVisible());
});

test('scoped filters, read confirmations and a compact Arabic inbox preserve privacy', async t => {
  const page = await dashboard(t);
  await pair(page);
  const click = selector => page.locator(selector).click();
  await click('.preview');
  await page.locator('#content p').first().waitFor();
  assert.match(await page.locator('#content').innerText(), /<img src=x>/);
  assert.equal(await page.locator('#content img').count(), 0);
  await click('#close');
  await click('#results .star');
  await page.locator('#results .star[aria-pressed=true]').waitFor();
  await click('#stars');
  await page.locator('#search').fill('absent');
  await page.locator('.empty').waitFor();
  await click('#clear');
  await page.locator('.entry').waitFor();
  assert.equal(
    await page.locator('#stars').getAttribute('aria-pressed'),
    'true',
  );
  await click('#theme');
  await click('#language');
  await page.locator('html[dir=rtl][data-theme=dark] .entry').waitFor();
  await page.setViewportSize({ width: 320, height: 640 });
  await page.evaluate(() => (document.documentElement.style.fontSize = '135%'));
  await click('#inbox');
  await click('.conversation');
  await page.locator('.unseen').first().waitFor();
  assert.equal(await page.locator('.unseen').count(), 2);
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  await click('#reader button:has(.glyph-read)');
  await click('#confirmation [value=cancel]');
  assert.equal(await page.locator('.unseen').count(), 2);
  await click('#reader [aria-expanded=false]');
  await page.locator('#reader input').fill('غدا');
  await page.locator('.bubble mark').waitFor();
  assert.equal(await page.locator('.bubble').count(), 1);
  await click('.threadBack');
  await click('#activity');
  await page.locator('.appVolume').waitFor();
  await click('#menu');
  await click('#devices');
  await click('.device button');
  await click('#accept');
  await page.locator('.empty').waitFor();
  await click('#close');
  await click('#menu');
  await click('#logout');
  await page.locator('#welcome').waitFor();
  assert.equal(
    await page.locator('.entry,.conversation,.metric,#sources button').count(),
    0,
  );
});

test('editing on a later page keeps older notifications in view', async t => {
  const page = await dashboard(t);
  await pair(page, 4);
  await page.locator('#more').click();
  const last = page.locator('.entry').filter({ hasText: 'Note 40' });
  await last.locator('.star').click();
  await last.locator('[aria-pressed=true]').waitFor();
  assert.equal(await page.locator('.entry').count(), 41);
  await last.locator('.preview').click();
  await page.locator('#content .danger').click();
  await page.locator('#accept').click();
  await last.waitFor({ state: 'detached' });
  assert.equal(await page.locator('.entry').count(), 40);
});
