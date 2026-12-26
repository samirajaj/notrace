import { icon } from './icons.js';
import { el, t, lang } from './locale.js';
import { node, button, iconButton, dialog, api, ask } from './ui.js';

function expiry(code, expires) {
  const remaining = node('small', undefined, 'remaining');
  const box = el('modal');
  function stop() {
    clearInterval(timer);
    code.remove();
  }
  function tick() {
    const seconds = Math.ceil((expires - Date.now()) / 1000);
    if (seconds <= 0 || !code.isConnected) {
      stop();
      remaining.textContent = t('codeExpired');
      return;
    }
    const value =
      Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    remaining.replaceChildren(t('expires') + ' ', node('bdi', value));
  }
  const timer = setInterval(tick, 1000);
  box.addEventListener('close', stop, { once: true });
  tick();
  return remaining;
}

async function issue() {
  const { code, expires } = await api('code');
  if (!el('modal').open) return;
  const url = location.origin.replace('http://localhost:', 'http://127.0.0.1:');
  const secret = node('strong', code, 'code');
  secret.dir = 'ltr';
  const address = node('bdi', url);
  const fields = node('div', undefined, 'pairing');
  fields.append(
    node('small', t('server')),
    address,
    node('small', t('oneTime')),
    secret,
  );
  dialog(t('pair'), node('p', t('instructions')), fields);
  fields.append(expiry(secret, expires));
}

export async function phones(refresh) {
  const list = await api('devices');
  const rows = list.map(phone => {
    const row = node('div', undefined, 'device');
    async function forget() {
      if (!(await ask('forget', 'forgetConfirm'))) return;
      await api('forget', { id: phone.id });
      await refresh();
      if (el('modal').open) await phones(refresh);
    }
    const info = node('div');
    const sync = node('small');
    if (phone.seen)
      sync.append(
        t('synced') + ' · ',
        node('bdi', new Date(phone.seen).toLocaleString(lang)),
      );
    else sync.textContent = t('never');
    info.append(node('b', t('phone') + ' #' + phone.id), sync);
    row.append(
      icon('phone'),
      info,
      iconButton('trash', t('forget'), forget, 'danger'),
    );
    return row;
  });
  const pair = button(t('pair'), issue, 'primary');
  pair.prepend(icon('plus'));
  if (!rows.length) rows.push(node('p', t('noDevices'), 'notice'));
  dialog(t('devices'), ...rows, pair);
}
