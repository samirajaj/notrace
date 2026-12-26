import { describe } from './icons.js';
import { el, t } from './locale.js';

export function node(tag, text, style) {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  if (style) item.className = style;
  return item;
}

export function button(label, action, style) {
  const item = node('button', label, style);
  item.onclick = () => run(action, item);
  return item;
}

export function iconButton(name, label, handler, style) {
  const item = button('', handler, style);
  describe(item, name, label);
  return item;
}

export function ask(label, question, destructive = true) {
  const box = el('confirmation');
  el('confirmTitle').textContent = t(label);
  el('question').textContent = t(question);
  el('accept').textContent = t(label);
  el('accept').className = destructive ? 'remove' : 'primary';
  box.returnValue = 'cancel';
  box.showModal();
  return new Promise(resolve => {
    box.addEventListener('close', () => resolve(box.returnValue === 'accept'), {
      once: true,
    });
  });
}

let timer;
export async function run(action, control) {
  if (control) control.disabled = true;
  try {
    await action();
  } catch (error) {
    if (error.status === 401) document.dispatchEvent(new Event('signedout'));
    const message = el('alert');
    (el('modal').open ? el('modal') : document.body).append(message);
    message.textContent = t(
      error.status === 429
        ? 'limited'
        : error.status === 401
        ? 'expired'
        : error.status === 403
        ? 'originError'
        : 'error',
    );
    message.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => {
      message.hidden = true;
    }, 5000);
  } finally {
    if (control) control.disabled = false;
  }
}

export async function api(path, body = {}) {
  const response = await fetch('/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw response;
  return response.json();
}

export function dialog(title, ...children) {
  if (el('workspace').hidden) return;
  el('title').textContent = title;
  el('content').replaceChildren(...children);
  el('modal').showModal();
}

el('close').onclick = () => el('modal').close();
el('modal').onclose = () => {
  if (el('modal').open) return;
  el('content').replaceChildren();
  el('title').textContent = '';
};
