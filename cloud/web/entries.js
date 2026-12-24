import { emphasize, sensitive } from './highlight.js';
import { el, t, lang } from './locale.js';
import { node, button, dialog, api } from './ui.js';

function favorite(entry) {
  return entry.favorite ? 'unstar' : 'star';
}

async function change(entry, action, refresh) {
  if (action === 'remove' && !confirm(t('removeConfirm'))) return;
  await api('edit', { id: entry.id, action });
  el('modal').close();
  await refresh();
}

function previewText(tag, text, style) {
  const item = node(tag, text, style);
  item.dir = 'auto';
  emphasize(item, el('search').value);
  return item;
}

export async function detail(id, refresh) {
  const item = await api('detail', { id });
  const actions = node('div', undefined, 'line');
  for (const action of [favorite(item), 'remove']) {
    actions.append(button(t(action), () => change(item, action, refresh)));
  }
  const parts = [
    node(
      'small',
      item.package + ' · ' + new Date(item.posted).toLocaleString(lang),
    ),
    previewText('b', item.title),
    previewText('p', item.body || item.expanded || t('missing')),
  ];
  if (item.body && item.expanded && item.expanded !== item.body) {
    parts.push(previewText('p', item.expanded));
  }
  dialog(item.label || item.package, ...parts, actions);
}

function card(entry, refresh) {
  const item = node('article', undefined, 'entry');
  const preview = button('', () => detail(entry.id, refresh), 'preview');
  const label = entry.label || entry.package;
  const hidden = sensitive(entry);
  const summary = node('span', undefined, 'summary');
  summary.append(
    previewText('small', label),
    previewText('b', hidden ? t('reveal') : entry.title),
    previewText(
      'span',
      hidden ? '' : entry.body || (!entry.title ? t('missing') : ''),
    ),
  );
  const time = new Date(entry.posted).toLocaleTimeString(lang, {
    hour: '2-digit',
    minute: '2-digit',
  });
  preview.append(
    node('span', Array.from(label)[0], 'avatar'),
    summary,
    node('time', time),
  );
  const star = button(
    entry.favorite ? '★' : '☆',
    () => change(entry, favorite(entry), refresh),
    'star',
  );
  star.setAttribute('aria-label', t(favorite(entry)));
  star.setAttribute('aria-pressed', String(Boolean(entry.favorite)));
  item.append(preview, star);
  return item;
}

export function render(entries, refresh, link, filtered) {
  const results = el('results');
  if (!entries.length) {
    const empty = node('section', undefined, 'panel empty');
    const icon = node('img');
    icon.src = '/mark.svg';
    icon.alt = '';
    empty.append(icon, node('h2', t(filtered ? 'noResults' : 'empty')));
    if (!filtered)
      empty.append(node('p', t('waiting')), button(t('pair'), link, 'primary'));
    results.replaceChildren(empty);
    return;
  }
  const fragment = document.createDocumentFragment();
  let last;
  for (const entry of entries) {
    const date = new Date(entry.posted).toLocaleDateString(lang, {
      dateStyle: 'long',
    });
    if (last !== date) fragment.append(node('h3', date));
    last = date;
    fragment.append(card(entry, refresh));
  }
  results.replaceChildren(fragment);
}
