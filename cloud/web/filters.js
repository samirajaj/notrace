import { action } from './icons.js';
import { appAvatar } from './avatars.js';
import { el, t, lang } from './locale.js';
import { button, node, run } from './ui.js';

let source = '';
let favorite = false;
let timer;

export function filters() {
  const params = { source, favorite, query: el('search').value.trim() };
  params.sort = el('sort').value;
  params.content = el('kind').value;
  if (el('day').value) {
    const day = new Date(el('day').value + 'T00:00:00');
    params.start = day.getTime();
    const end = el('through').value
      ? new Date(el('through').value + 'T00:00:00')
      : day;
    params.end = end.setDate(end.getDate() + 1);
  }
  return params;
}

export function reset() {
  source = '';
  favorite = false;
  toggleFilters(false);
  clearFilters();
}

function toggleFilters(open) {
  el('filters').hidden = !open;
  el('filter').setAttribute('aria-expanded', String(open));
}

function clearFilters() {
  clearTimeout(timer);
  el('more').hidden = true;
  el('search').value = '';
  el('day').value = '';
  el('through').value = '';
  el('sort').value = 'newest';
  el('kind').value = '';
}

export function bind(refresh, cancel) {
  action('filter', 'filter', t('filters')).onclick = () =>
    toggleFilters(el('filters').hidden);
  action('refresh', 'refresh', t('refresh'));
  action('more', 'down', t('more'));
  action('clear', 'close', t('clearSearch'));
  for (const id of ['inbox', 'activity']) {
    el(id).addEventListener('click', () => {
      clearTimeout(timer);
      cancel();
    });
  }
  el('search').oninput = () => {
    clearTimeout(timer);
    cancel();
    el('more').hidden = true;
    timer = setTimeout(() => run(refresh), 250);
  };
  for (const key of ['day', 'through', 'kind', 'sort'])
    el(key).onchange = () => {
      if (
        key === 'day' &&
        (!el('day').value || el('day').value > el('through').value)
      )
        el('through').value = '';
      if (
        key === 'through' &&
        el('through').value &&
        (!el('day').value || el('through').value < el('day').value)
      )
        el('day').value = el('through').value;
      el('more').hidden = true;
      run(refresh);
    };
  el('clear').onclick = () => {
    clearFilters();
    el('search').focus();
    run(refresh);
  };
  for (const key of ['all', 'stars']) {
    el(key).onclick = () => {
      reset();
      window.scrollTo(0, 0);
      favorite = key === 'stars';
      run(refresh);
    };
  }
}

export function navigation({ sources, counts, matches }, refresh) {
  el('matches').textContent = matches.toLocaleString(lang);
  el('matches').setAttribute(
    'aria-label',
    t('results') + ' · ' + matches.toLocaleString(lang),
  );
  const selection = sources.find(app => app.package === source);
  el('heading').textContent =
    selection?.label || source || t(favorite ? 'stars' : 'all');
  el('all').querySelector('b').textContent = counts.total.toLocaleString(lang);
  el('stars').querySelector('b').textContent =
    counts.starred.toLocaleString(lang);
  el('all').setAttribute('aria-pressed', String(!source && !favorite));
  el('stars').setAttribute('aria-pressed', String(favorite));
  const options = sources.map(app => {
    const choice = button('', () => {
      reset();
      window.scrollTo(0, 0);
      source = app.package;
      return refresh();
    });
    choice.dataset.tip = app.package;
    const label = node('span', app.label || app.package, 'appName');
    label.dir = 'auto';
    choice.setAttribute('aria-pressed', String(source === app.package));
    choice.append(
      appAvatar(app),
      label,
      node('b', app.count.toLocaleString(lang)),
    );
    return choice;
  });
  el('sources').replaceChildren(...options);
  const filtered = Boolean(
    el('day').value || el('sort').value !== 'newest' || el('kind').value,
  );
  el('filter').classList.toggle('active', filtered);
  el('clear').hidden = !(filtered || el('search').value);
  if (!el('clear').hidden || source) return 'noResults';
  return favorite ? 'noFavorites' : 'empty';
}
