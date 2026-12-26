import { avatar } from './avatars.js';
import { clock } from './dates.js';
import { emphasize, sensitive } from './highlight.js';
import { icon } from './icons.js';
import { t } from './locale.js';
import { node, button } from './ui.js';

export function message(event, room, title, query, inspect) {
  const row = node('div', undefined, 'message');
  const bubble = button('', () => inspect(event), 'bubble');
  const masked = sensitive(event);
  if (!masked && event.sender && room.isGroup) {
    const sender = node('strong', event.sender);
    sender.dir = 'auto';
    row.append(avatar(event.sender, event.avatar, 'face'));
    bubble.append(sender);
  }
  if (!masked && event.ordinal < 0 && event.title !== title)
    bubble.append(node('strong', event.title));
  const body = node('span', masked ? t('reveal') : event.body || t('missing'));
  body.dir = 'auto';
  if (masked) body.prepend(icon('lock'));
  else emphasize(body, query);
  const time = node('time', clock(new Date(event.posted)));
  if (event.unread) {
    bubble.classList.add('unseen');
    const dot = node('span', undefined, 'unreadDot');
    dot.role = 'img';
    dot.setAttribute('aria-label', t('unread'));
    time.append(dot);
  }
  bubble.append(body, time);
  row.append(bubble);
  return row;
}
