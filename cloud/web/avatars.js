import { node } from './ui.js';

const images = new Map();
export function clearIcons() {
  images.clear();
}
export function collectIcons({ pictures, entries, sources }) {
  const current = new Set(sources.map(source => source.package));
  for (const pkg of images.keys()) if (!current.has(pkg)) images.delete(pkg);
  const icons = new Map(pictures.map(picture => [picture.digest, picture.png]));
  for (const entry of entries) {
    if (icons.has(entry.icon)) images.set(entry.package, icons.get(entry.icon));
  }
}

export function thumbnail(data) {
  const img = node('img');
  img.alt = '';
  img.src = 'data:image/png;base64,' + data;
  return img;
}

export function avatar(label, data, style = 'avatar') {
  const circle = node('span', undefined, style);
  circle.setAttribute('aria-hidden', 'true');
  const first = Array.from(label.trim() || '?')[0];
  function fallback() {
    circle.textContent = first.toLocaleUpperCase();
    circle.classList.add('tone' + (first.codePointAt(0) % 5));
  }
  if (data) {
    const image = thumbnail(data);
    image.onerror = fallback;
    circle.append(image);
  } else fallback();
  return circle;
}

export function roomAvatar(room, title, hidden) {
  const withPortrait = !hidden && room.avatar;
  const circle = avatar(
    title || room.package,
    withPortrait || room.appIcon,
    'face',
  );
  if (withPortrait && room.appIcon) {
    const badge = thumbnail(room.appIcon);
    badge.className = 'badge';
    circle.append(badge);
  }
  return circle;
}

export function appAvatar(app) {
  return avatar(app.label || app.package, images.get(app.package));
}
