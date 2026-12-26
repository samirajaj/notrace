import { roomAvatar } from './avatars.js';
import { dayLabel } from './dates.js';
import { action, icon } from './icons.js';
import { el, t, lang } from './locale.js';
import { node, api, button, dialog, run, iconButton } from './ui.js';
import { sensitive } from './highlight.js';
import { showThread, cancelThread } from './reader.js';

let version = 0,
  kind = '',
  total = 0,
  timer;
const visible = () => !el('conversations').hidden && !el('workspace').hidden;

function closeThread() {
  cancelThread();
  const selected = el('roomlist').querySelector('[aria-current]');
  selected?.removeAttribute('aria-current');
  el('conversations').classList.remove('viewing');
  const prompt = node('div', undefined, 'readerEmpty');
  prompt.append(
    icon('chat'),
    node('h2', t('selectRoom')),
    node('p', t('pickHint')),
  );
  el('reader').replaceChildren(prompt);
  selected?.focus({ preventScroll: true });
}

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
  el('roomMore').hidden = true;
  kind = '';
}

function roomRow(room, refresh) {
  const hidden = sensitive(room);
  const label = room.label || room.package;
  const title = hidden || !room.detailed ? label : room.title || label;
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
        closeThread,
        () => load(false, refresh, room.id),
        refresh,
      );
    },
    'conversation',
  );
  const text = node('span', undefined, 'roomText');
  const heading = node('strong', title);
  const sender = room.isGroup && room.sender ? room.sender + ' · ' : '';
  const line = node(
    'span',
    hidden ? t('reveal') : sender + (room.body || t('missing')),
  );
  heading.dir = line.dir = 'auto';
  text.append(heading, line);
  if (title !== label) text.append(node('small', label));
  const meta = node('span', undefined, 'roomMeta');
  const time = node('time', dayLabel(new Date(room.posted), true));
  time.dateTime = new Date(room.posted).toISOString();
  meta.append(time);
  if (room.unseen) {
    const count = node('b', room.unseen.toLocaleString(lang), 'pill');
    count.setAttribute('aria-label', t('unread') + ' ' + count.textContent);
    meta.append(count);
  }
  row.append(roomAvatar(room, title, hidden), text, meta);
  return row;
}

async function load(more, refresh, selectedId = null) {
  if (!visible()) return;
  const id = ++version;
  const query = el('lookup').value;
  const data = await api('rooms', { query, kind, offset: more ? total : 0 });
  if (id !== version || !visible()) return;
  const rows = el('roomlist');
  if (!more) {
    rows.replaceChildren();
    total = 0;
    if (selectedId === null) closeThread();
  }
  for (const item of data.rooms) {
    const row = roomRow(item, refresh);
    if (selectedId === item.id) row.setAttribute('aria-current', 'true');
    rows.append(row);
  }
  total += data.rooms.length;
  if (!total)
    rows.append(
      node('p', t(query || kind ? 'noMatches' : 'chatEmpty'), 'notice'),
    );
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
  const controls = ['', 'unread', 'groups', 'alerts'].map((value, index) => {
    const choice = iconButton(
      ['chat', 'mail', 'people', 'bell'][index],
      t(value || 'any'),
      () => {
        kind = value;
        select();
        return reload();
      },
    );
    choice.value = value;
    return choice;
  });
  const select = () => {
    for (const choice of controls)
      choice.setAttribute('aria-pressed', String(kind === choice.value));
  };
  el('choices').replaceChildren(...controls);
  action('reload', 'refresh', t('refresh'));
  action('roomMore', 'down', t('more'));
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
    window.scrollTo(0, 0);
    select();
    run(reload);
  };
  el('lookup').oninput = () => {
    clearTimeout(timer);
    ++version;
    el('roomMore').hidden = true;
    timer = setTimeout(() => run(reload), 250);
  };
  el('reload').onclick = () => run(reload, el('reload'));
  el('roomMore').onclick = () => run(() => load(true, refresh), el('roomMore'));
}
