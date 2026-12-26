import './tooltips.js';
import { setupActivity, clearActivity } from './activity.js';
import { setupShell, mountWorkspace } from './shell.js';
import { collectIcons, clearIcons } from './avatars.js';
import { action } from './icons.js';
import { el, localize, t } from './locale.js';
import { api, run } from './ui.js';
import { render } from './entries.js';
import { phones } from './devices.js';
import { bind, filters, navigation, reset } from './filters.js';
import { setupInbox, clearInbox } from './inbox.js';
localize();
setupShell();

function revealKey(visible) {
  el('key').type = visible ? 'text' : 'password';
  action(
    'reveal',
    visible ? 'eye-off' : 'eye',
    t(visible ? 'hideKey' : 'showKey'),
  );
}
revealKey(false);
el('reveal').onclick = () => revealKey(el('key').type === 'password');
let entries = [];
let request = 0;
const refresh = () => load();
function refreshAfterEdit() {
  clearInbox();
  clearActivity();
  reset();
  return refresh();
}
const link = () => phones(refreshAfterEdit);

// Refresh one bounded page after an edit, preserving any earlier pages.
async function updateEntry(id, action) {
  if (el('workspace').hidden || el('archive').hidden) return;
  const remove =
    action === 'remove' || (action === 'unstar' && filters().favorite);
  const prefix = entries
    .slice(0, -30)
    .filter(item => !remove || item.id !== id);
  const edited = prefix.find(item => item.id === id);
  if (edited) edited.favorite = Number(action === 'star');
  await load(prefix);
  if (!remove)
    el('results')
      .querySelector('[data-entry="' + id + '"] .star')
      ?.focus({ preventScroll: true });
}

async function load(prefix = []) {
  const serial = ++request;
  const last = prefix.at(-1);
  const cursor = last
    ? { before: last.posted, beforeId: last.id, beforeScore: last.score }
    : {};
  const data = await api('list', { ...filters(), ...cursor });
  if (serial !== request || el('archive').hidden) return;
  entries = prefix.concat(data.entries);
  el('alert').hidden = true;
  if (el('workspace').hidden) mountWorkspace(true);
  collectIcons(data);
  el('more').hidden = !data.more;
  const reason = navigation(data, refresh);
  render(entries, updateEntry, link, reason);
}

function lock() {
  ++request;
  entries = [];
  clearInbox();
  clearActivity();
  reset();
  el('confirmation').close('cancel');
  el('modal').close();
  el('login').reset();
  revealKey(false);
  clearIcons();
  mountWorkspace(false);
  for (const id of [
    'sources',
    'results',
    'heading',
    'matches',
    'content',
    'title',
  ])
    el(id).replaceChildren();
  for (const id of ['all', 'stars']) el(id).querySelector('b').textContent = '';
}

document.addEventListener('signedout', lock);
el('login').onsubmit = event => {
  event.preventDefault();
  run(async () => {
    const key = el('key').value.trim();
    el('key').value = '';
    revealKey(false);
    await api('login', { key });
    await refresh();
  }, event.submitter);
};
el('logout').onclick = () =>
  run(async () => {
    await api('logout');
    lock();
  }, el('logout'));
el('refresh').onclick = () => run(refresh, el('refresh'));
el('more').onclick = () => run(() => load(entries), el('more'));
el('devices').onclick = () => run(link, el('devices'));
bind(refresh, () => {
  ++request;
});
setupInbox(refreshAfterEdit);
setupActivity();
function update() {
  if (
    document.hidden ||
    el('archive').hidden ||
    el('workspace').hidden ||
    document.querySelector('dialog[open]') ||
    el('results').querySelector(':focus-visible') ||
    entries.length > 30
  )
    return;
  run(refresh);
}
setInterval(update, 20000);
document.addEventListener('visibilitychange', update);
run(async () => {
  try {
    await refresh();
  } catch (error) {
    if (error.status !== 401) throw error;
  }
});
