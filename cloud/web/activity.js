import { appAvatar } from './avatars.js';
import { action, icon } from './icons.js';
import { el, lang, t } from './locale.js';
import { node, api, run } from './ui.js';

let version = 0;

function metric(glyph, key, value) {
  const card = node('div', undefined, 'metric panel');
  card.append(
    icon(glyph),
    node('strong', value.toLocaleString(lang)),
    node('span', t(key)),
  );
  return card;
}

function breakdown(apps, total) {
  const panel = node('section', undefined, 'breakdown panel');
  panel.append(node('h2', t('breakdown')));
  if (!apps.length) {
    panel.append(node('p', t('noStats'), 'notice'));
    return panel;
  }
  panel.append(node('small', t('counted')));
  for (const app of apps) {
    const line = node('div', undefined, 'appVolume');
    const label = app.label || app.package;
    const meter = node('progress');
    meter.max = total;
    meter.value = app.total;
    meter.setAttribute('aria-label', label);
    const name = node('span');
    name.append(node('bdi', label));
    line.append(
      appAvatar(app),
      name,
      node('b', app.total.toLocaleString(lang)),
      meter,
    );
    panel.append(line);
  }
  return panel;
}

function storage(summary) {
  const panel = node('section', undefined, 'storage panel');
  const title = node('h2', t('storage'));
  title.prepend(icon('cloud'));
  panel.append(title);
  const size =
    (summary.bytes / 1048576).toLocaleString(lang, {
      maximumFractionDigits: 2,
    }) + ' MiB';
  for (const [key, value] of [
    ['disk', size],
    ['images', summary.icons.toLocaleString(lang)],
  ]) {
    const row = node('div');
    row.append(node('span', t(key)), node('bdi', value));
    panel.append(row);
  }
  panel.append(node('small', t('statsHint')));
  return panel;
}

async function refresh() {
  const request = ++version;
  const { summary, apps } = await api('stats').catch(error => {
    if (request === version) el('stats').textContent = t('error');
    throw error;
  });
  if (request !== version || el('analytics').hidden) return;
  const counts = node('div', undefined, 'counts');
  counts.append(
    metric('bell', 'savedCount', summary.notifications),
    metric('chat', 'messages', summary.messages),
    metric('mail', 'unread', summary.unread),
  );
  el('stats').replaceChildren(
    counts,
    breakdown(apps, summary.total),
    storage(summary),
  );
}

export function clearActivity() {
  ++version;
  el('activity').setAttribute('aria-pressed', 'false');
  el('analytics').hidden = true;
  el('stats').replaceChildren();
}

export function setupActivity() {
  for (const key of ['all', 'stars', 'sources', 'inbox'])
    el(key).addEventListener('click', clearActivity, true);
  action('refreshStats', 'refresh', t('refresh')).onclick = () =>
    run(refresh, el('refreshStats'));
  el('activity').onclick = () => {
    for (const button of document.querySelectorAll('aside [aria-pressed=true]'))
      button.setAttribute('aria-pressed', 'false');
    el('activity').setAttribute('aria-pressed', 'true');
    el('archive').hidden = true;
    el('analytics').hidden = false;
    el('stats').textContent = t('loading');
    window.scrollTo(0, 0);
    run(refresh, el('activity'));
  };
}
