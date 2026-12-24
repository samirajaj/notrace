import { el, t, lang } from './locale.js';
import { node, api, button, dialog, run } from './ui.js';
import { sensitive, emphasize } from './highlight.js';
import { detail } from './entries.js';

let version = 0,
  timer;
export function cancelThread() {
  version++;
  clearTimeout(timer);
}

export async function showThread(room, title, refreshRooms, refreshArchive) {
  cancelThread();
  const generation = version;
  const reader = el('reader');
  const head = node('header');
  const close = button(
    t('back'),
    () => {
      cancelThread();
      el('conversations').classList.remove('viewing');
      reader.replaceChildren(node('p', t('selectRoom'), 'readerEmpty'));
    },
    'threadBack',
  );
  const search = node('input');
  search.type = 'search';
  search.maxLength = 128;
  search.placeholder = t('searchThread');
  search.setAttribute('aria-label', t('searchThread'));
  const timeline = node('div', undefined, 'timeline');
  let serial = 0;
  let events = [];
  async function change(data) {
    await api('read', data);
    if (version !== generation) return;
    el('modal').close();
    await Promise.all([load(false), refreshRooms()]);
  }
  function inspect(event) {
    const update = button(t(event.unread ? 'markRead' : 'resetRead'), () =>
      change({ id: event.id, ordinal: event.ordinal, unread: !event.unread }),
    );
    const original = button(t('moreInfo'), () =>
      detail(event.id, refreshArchive),
    );
    const content = node('p', event.body);
    content.dir = 'auto';
    dialog(
      event.sender || event.title || room.label,
      content,
      node('time', new Date(event.posted).toLocaleString(lang)),
      node('small', t('manualHint')),
      update,
      original,
    );
  }
  function render(more) {
    const list = document.createDocumentFragment();
    if (more) list.append(button(t('earlier'), () => load(true)));
    if (!events.length) list.append(node('p', t('noResults')));
    let day = '';
    for (const event of events.slice().reverse()) {
      const date = new Date(event.posted);
      const next = date.toLocaleDateString(lang, { dateStyle: 'long' });
      if (day !== next) list.append(node('time', next, 'day'));
      day = next;
      const bubble = button('', () => inspect(event), 'bubble');
      if (event.unread) bubble.classList.add('unseen');
      const masked = sensitive(event);
      if (!masked && event.sender && room.isGroup) {
        const sender = node('strong', event.sender);
        if (event.avatar) {
          const face = node('img');
          face.src = 'data:image/png;base64,' + event.avatar;
          face.alt = '';
          sender.prepend(face);
        }
        bubble.append(sender);
      }
      if (!masked && event.ordinal < 0 && event.title !== title)
        bubble.append(node('strong', event.title));
      const body = node(
        'span',
        masked ? t('reveal') : event.body || t('missing'),
      );
      body.dir = 'auto';
      if (!masked) emphasize(body, search.value);
      bubble.append(
        body,
        node(
          'time',
          date.toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' }),
        ),
      );
      list.append(bubble);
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
    render(data.more);
    timeline.scrollTop = older
      ? timeline.scrollHeight - previous
      : timeline.scrollHeight;
  }
  search.oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(() => run(() => load(false)), 250);
  };
  head.append(
    close,
    node('h2', title),
    node('small', room.total.toLocaleString(lang)),
  );
  const action = button(t('markAll'), () => {
    if (confirm(t('confirmRead'))) return change({ id: room.id, all: true });
  });
  reader.replaceChildren(
    head,
    node('small', t(room.detailed ? 'manualHint' : 'previewHint')),
    search,
    timeline,
    action,
  );
  await load(false);
}
