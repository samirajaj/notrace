import { el, t, lang } from './locale.js';
import { node, button, dialog, api } from './ui.js';

async function issue() {
  const { code, expires } = await api('code');
  const url = location.origin.replace('http://localhost:', 'http://127.0.0.1:');
  const secret = node('strong', code);
  dialog(t('pair'), node('p', t('instructions')), node('b', url), secret);
  setTimeout(() => secret.remove(), Math.max(0, expires - Date.now()));
}

export async function phones(refresh) {
  const list = await api('devices');
  const rows = list.map(phone => {
    const row = node('div', undefined, 'device');
    async function forget() {
      if (!confirm(t('forgetConfirm'))) return;
      await api('forget', { id: phone.id });
      await phones(refresh);
      await refresh();
    }
    row.append(
      node('b', t('phone') + ' #' + phone.id),
      node(
        'small',
        phone.seen ? new Date(phone.seen).toLocaleString(lang) : t('never'),
      ),
      button(t('forget'), forget),
    );
    return row;
  });
  dialog(t('devices'), button(t('pair'), issue, 'primary'), ...rows);
}
