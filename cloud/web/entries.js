import { appAvatar } from './avatars.js';
import { clock, dayLabel } from './dates.js';
import { emphasize, sensitive } from './highlight.js';
import { icon } from './icons.js';
import { el, t, lang } from './locale.js';
import { node, button, dialog, api, iconButton, ask } from './ui.js';

async function change(entry, action, refresh) {
  if (action === 'remove' && !(await ask('remove', 'removeConfirm'))) return;
  await api('edit', { id: entry.id, action });
  el('modal').close();
  await refresh(entry.id, action);
}

function star(entry, refresh) {
  const name = entry.favorite ? 'unstar' : 'star';
  const control = iconButton(
    entry.favorite ? 'filled' : 'star',
    t(name),
    () => change(entry, name, refresh),
    'star',
  );
  control.setAttribute('aria-pressed', String(Boolean(entry.favorite)));
  return control;
}

function previewText(tag, text) {
  const line = node(tag, text);
  line.dir = 'auto';
  emphasize(line, el('search').value);
  return line;
}

export async function detail(id, refresh) {
  const item = await api('detail', { id });
  const actions = node('div', undefined, 'actions');
  actions.append(
    star(item, refresh),
    iconButton(
      'trash',
      t('remove'),
      () => change(item, 'remove', refresh),
      'danger',
    ),
  );
  const info = node('div', undefined, 'metadata');
  const app = node('span');
  app.append(
    node('bdi', item.package),
    node('time', new Date(item.posted).toLocaleString(lang)),
  );
  info.append(appAvatar(item), app);
  const parts = [info];
  if (item.title) parts.push(previewText('b', item.title));
  parts.push(previewText('p', item.body || item.expanded || t('missing')));
  if (item.body && item.expanded && item.expanded !== item.body)
    parts.push(previewText('p', item.expanded));
  dialog(item.label || item.package, ...parts, actions);
}

function card(entry, refresh) {
  const item = node('article', undefined, 'entry');
  item.dataset.entry = entry.id;
  const preview = button('', () => detail(entry.id, refresh), 'preview');
  const hidden = sensitive(entry);
  const label = entry.label || entry.package;
  const summary = node('span', undefined, 'summary');
  const heading = node('span', undefined, 'subject');
  const title = hidden ? t('reveal') : entry.title || label;
  heading.append(previewText('b', title));
  if (title !== label) heading.append(previewText('small', label));
  const time = node('time', clock(new Date(entry.posted)));
  heading.append(time);
  summary.append(heading);
  if (!hidden)
    summary.append(
      previewText('span', entry.body || (!entry.title ? t('missing') : '')),
    );
  preview.append(appAvatar(entry), summary);
  item.append(preview, star(entry, refresh));
  return item;
}

function emptyState(reason, link) {
  const empty = node('section', undefined, 'panel empty');
  const hints = {
    empty: 'waiting',
    noFavorites: 'saveHint',
    noResults: 'noMatches',
  };
  const glyphs = { empty: 'archive', noFavorites: 'star', noResults: 'search' };
  empty.append(
    icon(glyphs[reason]),
    node('h2', t(reason)),
    node('p', t(hints[reason])),
  );
  if (reason === 'empty') {
    const pair = button(t('pair'), link, 'primary');
    pair.prepend(icon('plus'));
    empty.append(pair);
  }
  return empty;
}

export function render(entries, refresh, link, reason) {
  const results = el('results');
  if (!entries.length) {
    results.replaceChildren(emptyState(reason, link));
    return;
  }
  const fragment = document.createDocumentFragment();
  let last, group;
  for (const entry of entries) {
    const date = dayLabel(new Date(entry.posted));
    if (last !== date) {
      group = node('div', undefined, 'panel batch');
      fragment.append(node('h3', date), group);
      last = date;
    }
    group.append(card(entry, refresh));
  }
  results.replaceChildren(fragment);
}
