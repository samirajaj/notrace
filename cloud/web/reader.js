import { dayLabel } from './dates.js';
import { roomAvatar } from './avatars.js';
import { icon } from './icons.js';
import { el, t, lang } from './locale.js';
import { node, api, button, iconButton, dialog, run, ask } from './ui.js';
import { sensitive } from './highlight.js';
import { detail } from './entries.js';
import { message } from './message.js';

let version = 0,
  timer;
export function cancelThread() {
  version++;
  clearTimeout(timer);
}

export async function showThread(
  room,
  title,
  back,
  refreshRooms,
  refreshArchive,
) {
  cancelThread();
  const generation = version;
  const reader = el('reader');
  const timeline = node('div', undefined, 'timeline');
  const head = node('header');
  const identity = node('span', undefined, 'identity');
  const name = node('strong', title);
  name.dir = 'auto';
  const label = room.label || room.package;
  const count = room.total.toLocaleString(lang);
  identity.append(
    name,
    node('small', title === label ? count : label + ' · ' + count),
  );
  const hint = t(room.detailed ? 'manualHint' : 'previewHint');
  const info = button(
    '',
    () => dialog(title, node('p', hint), node('bdi', room.package)),
    'aboutThread',
  );
  info.dataset.tip = t('aboutThread');
  info.setAttribute('aria-label', title + ' · ' + t('aboutThread'));
  info.append(roomAvatar(room, title, sensitive(room)), identity);
  const close = iconButton('back', t('back'), back, 'threadBack');
  const search = node('input');
  search.type = 'search';
  search.maxLength = 128;
  search.dir = 'auto';
  search.placeholder = t('searchThread');
  search.setAttribute('aria-label', t('searchThread'));
  const field = node('div', undefined, 'searchBox');
  field.hidden = true;
  const toggle = iconButton('search', t('searchThread'), () => {
    field.hidden = !field.hidden;
    toggle.setAttribute('aria-expanded', String(!field.hidden));
    if (!field.hidden) search.focus();
    else if (search.value) {
      search.value = '';
      clearTimeout(timer);
      return load(false);
    }
  });
  toggle.setAttribute('aria-expanded', 'false');
  field.append(icon('search'), search);
  const mark = iconButton('read', t('markAll'), async () => {
    if (await ask('markAll', 'confirmRead', false))
      return change({ id: room.id, all: true });
  });
  head.append(close, info, toggle, mark);
  let serial = 0,
    events = [];

  async function change(data) {
    await api('read', data);
    if (version !== generation) return;
    el('modal').close();
    for (const event of events) {
      if (data.all) event.unread = false;
      else if (event.id === data.id && event.ordinal === data.ordinal)
        event.unread = data.unread;
    }
    render();
    await refreshRooms();
  }

  function inspect(event) {
    const update = iconButton(
      event.unread ? 'read' : 'mail',
      t(event.unread ? 'markRead' : 'resetRead'),
      () =>
        change({ id: event.id, ordinal: event.ordinal, unread: !event.unread }),
    );
    const original = iconButton('archive', t('moreInfo'), () =>
      detail(event.id, refreshArchive),
    );
    const content = node('p', event.body || t('missing'));
    content.dir = 'auto';
    const actions = node('div', undefined, 'actions');
    actions.append(update, original);
    dialog(
      event.sender || event.title || label,
      content,
      node('time', new Date(event.posted).toLocaleString(lang)),
      node('small', t('manualHint')),
      actions,
    );
  }

  let more = false;
  function render() {
    const list = document.createDocumentFragment();
    if (more)
      list.append(iconButton('up', t('earlier'), () => load(true), 'older'));
    if (!events.length) list.append(node('p', t('noMessages'), 'notice'));
    let day = '';
    for (const event of events.slice().reverse()) {
      const next = dayLabel(new Date(event.posted));
      if (day !== next) list.append(node('time', next, 'day'));
      day = next;
      list.append(message(event, room, title, search.value, inspect));
    }
    timeline.replaceChildren(list);
  }

  async function load(older) {
    const request = ++serial;
    const cursor = older && events.at(-1);
    const data = await api('conversation', {
      id: room.id,
      query: search.value,
      ...(cursor
        ? {
            before: cursor.posted,
            beforeId: cursor.id,
            ordinal: cursor.ordinal,
          }
        : {}),
    });
    if (generation !== version || request !== serial) return;
    const previous = timeline.scrollHeight - timeline.scrollTop;
    events = older ? events.concat(data.items) : data.items;
    more = data.more;
    render();
    timeline.scrollTop = older
      ? timeline.scrollHeight - previous
      : timeline.scrollHeight;
  }
  search.oninput = () => {
    ++serial;
    clearTimeout(timer);
    timeline.querySelector('.older')?.remove();
    timer = setTimeout(() => run(() => load(false)), 250);
  };
  reader.replaceChildren(head, field, timeline);
  if (close.getClientRects().length) close.focus({ preventScroll: true });
  await load(false);
}
