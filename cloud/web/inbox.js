import { el, t, lang } from './locale.js';
import { node, api, button, dialog, run } from './ui.js';
import { sensitive } from './highlight.js';
import { showThread, cancelThread } from './reader.js';

let version = 0,
  kind = '',
  total = 0,
  timer;
const visible = () => !el('conversations').hidden && !el('workspace').hidden;

export function clearInbox() {
  ++version;
  clearTimeout(timer);
  cancelThread();
  el('conversations').hidden = true;
  el('conversations').classList.remove('viewing');
  el('archive').hidden = false;
  el('inbox').setAttribute('aria-pressed', 'false');
  el('roomlist').replaceChildren();
  el('reader').replaceChildren();
  el('lookup').value = '';
  kind = '';
}

function roomRow(room, refresh) {
  const hidden = sensitive(room);
  const title = hidden || !room.detailed ? room.label : room.title;
  const row = button(
    '',
    () => {
      el('roomlist')
        .querySelector('[aria-current]')
        ?.removeAttribute('aria-current');
      row.setAttribute('aria-current', 'true');
      el('conversations').classList.add('viewing');
      return showThread(
        room,
        title,
        () => load(false, refresh, room.id),
        refresh,
      );
    },
    'conversation',
  );
  const circle = node('span', undefined, 'face');
  const image = (!hidden && room.avatar) || room.appIcon;
  if (image) {
    const img = node('img');
    img.src = 'data:image/png;base64,' + image;
    img.alt = '';
    circle.append(img);
  } else circle.textContent = Array.from(title || room.package)[0];
  const text = node('span', undefined, 'roomText');
  const heading = node('strong', title);
  heading.dir = 'auto';
  const sender = room.isGroup && room.sender ? room.sender + ' · ' : '';
  const line = node(
    'span',
    hidden ? t('reveal') : sender + (room.body || t('missing')),
  );
  line.dir = 'auto';
  const date = new Date(room.posted).toLocaleString(lang, {
    dateStyle: 'short',
    timeStyle: 'short',
  });
  const meta = node('small');
  if (title !== room.label) meta.append(node('bdi', room.label), ' · ');
  meta.append(node('bdi', date));
  text.append(heading, line, meta);
  row.append(circle, text);
  if (room.unseen)
    row.append(node('b', room.unseen.toLocaleString(lang), 'pill'));
  return row;
}

async function load(more, refresh, selectedId = null) {
  if (!visible()) return;
  const id = ++version;
  const data = await api('rooms', {
    query: el('lookup').value,
    kind,
    offset: more ? total : 0,
  });
  if (id !== version || !visible()) return;
  const rows = el('roomlist');
  if (!more) {
    rows.replaceChildren();
    total = 0;
    if (selectedId === null) {
      el('conversations').classList.remove('viewing');
      cancelThread();
      el('reader').replaceChildren(node('p', t('selectRoom'), 'readerEmpty'));
    }
  }
  for (const item of data.rooms) {
    const row = roomRow(item, refresh);
    if (selectedId === item.id) row.setAttribute('aria-current', 'true');
    rows.append(row);
  }
  total += data.rooms.length;
  if (!total) rows.append(node('p', t('noResults')));
  el('roomMore').hidden = !data.more;
}

async function activity() {
  const { summary, apps } = await api('stats');
  const panel = node('section', undefined, 'metrics');
  const row = (name, value) => {
    const line = node('div');
    line.append(node('span', name), node('strong', value));
    panel.append(line);
  };
  row(t('savedCount'), summary.notifications.toLocaleString(lang));
  for (const key of ['messages', 'unread', 'images'])
    row(t(key), summary[key === 'images' ? 'icons' : key].toLocaleString(lang));
  row(
    t('disk'),
    (summary.bytes / 1048576).toLocaleString(lang, {
      maximumFractionDigits: 2,
    }) + ' MiB',
  );
  panel.append(node('small', t('statsHint')), node('h3', t('apps')));
  for (const app of apps) {
    row(app.label, app.total.toLocaleString(lang));
    const meter = node('meter');
    meter.max = Math.max(1, summary.total);
    meter.value = app.total;
    meter.setAttribute('aria-label', app.label);
    panel.append(meter);
  }
  dialog(t('activity'), panel);
}

export function setupInbox(refresh) {
  const reload = () => load(false, refresh);
  const filters = () => {
    el('choices').replaceChildren(
      ...['', 'unread', 'groups', 'alerts'].map(value => {
        const choice = button(t(value || 'any'), () => {
          kind = value;
          filters();
          return reload();
        });
        choice.setAttribute('aria-pressed', String(kind === value));
        return choice;
      }),
    );
  };
  for (const key of ['all', 'stars', 'sources'])
    el(key).addEventListener('click', clearInbox, true);
  el('activity').onclick = () => run(activity, el('activity'));
  el('inbox').onclick = () => {
    clearInbox();
    el('archive').hidden = true;
    el('sources')
      .querySelector('[aria-pressed=true]')
      ?.setAttribute('aria-pressed', 'false');
    el('conversations').hidden = false;
    for (const id of ['all', 'stars'])
      el(id).setAttribute('aria-pressed', 'false');
    el('inbox').setAttribute('aria-pressed', 'true');
    filters();
    run(reload);
  };
  el('lookup').oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(() => run(reload), 250);
  };
  el('reload').onclick = () => run(reload, el('reload'));
  el('roomMore').onclick = () => run(() => load(true, refresh), el('roomMore'));
}
