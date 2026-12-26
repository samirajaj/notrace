import { appAvatar } from './avatars.js';
import { el, t, lang } from './locale.js';
import { button, node, run } from './ui.js';

let source = '';
let favorite = false;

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
  el('search').value = '';
  el('day').value = '';
  el('through').value = '';
  el('sort').value = 'newest';
  el('kind').value = '';
}

export function bind(refresh) {
  let timer;
  el('search').oninput = () => {
    clearTimeout(timer);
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
      run(refresh);
    };
  el('clear').onclick = () => {
    reset();
    run(refresh);
  };
  for (const key of ['all', 'stars']) {
    el(key).onclick = () => {
      source = '';
      favorite = key === 'stars';
      run(refresh);
    };
  }
}

export function navigation({ sources, counts, matches }, refresh) {
  el('matches').textContent = t('results') + ' · ' + matches;
  const selection = sources.find(app => app.package === source);
  el('heading').textContent =
    selection?.label || source || t(favorite ? 'stars' : 'all');
  el('all').querySelector('b').textContent = counts.total;
  el('stars').querySelector('b').textContent = counts.starred;
  el('all').setAttribute('aria-pressed', String(!source && !favorite));
  el('stars').setAttribute('aria-pressed', String(favorite));
  const options = sources.map(app => {
    const choice = button('', () => {
      source = app.package;
      favorite = false;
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
    source ||
      favorite ||
      el('search').value ||
      el('day').value ||
      el('sort').value !== 'newest' ||
      el('kind').value,
  );
  el('clear').hidden = !filtered;
  return filtered;
}
