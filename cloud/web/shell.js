import { action, icon } from './icons.js';
import { el, t } from './locale.js';

const drawer = el('drawer');

export function mountWorkspace(open) {
  const prefs = el('preferences');
  if (open) {
    el('footer').insertBefore(prefs, el('logout'));
  } else {
    drawer.close();
    document.body.prepend(prefs);
  }
  el('welcome').hidden = open;
  el('workspace').hidden = !open;
}

export function setupShell() {
  for (const [id, glyph] of Object.entries({
    inbox: 'chat',
    all: 'archive',
    stars: 'star',
    activity: 'stats',
  })) {
    const button = el(id);
    button.prepend(icon(glyph));
    button.dataset.tip = t(id);
    button.setAttribute('aria-label', t(id));
  }
  action('devices', 'phone', t('devices'));
  action('logout', 'logout', t('logout'));
  action('menu', 'apps', t('menu')).onclick = () => {
    drawer.append(el('tools'));
    drawer.showModal();
  };
  action('collapse', 'close', t('close')).onclick = () => drawer.close();
  drawer.onclose = () => el('sidebar').append(el('tools'));
  drawer.addEventListener(
    'click',
    event => {
      if (event.target.closest('#devices,#logout,#sources button'))
        drawer.close();
    },
    true,
  );
  matchMedia('(min-width:801px)').addEventListener('change', () =>
    drawer.close(),
  );
}
