// Companion outlines for controls without a glyph in the brand kit.
const paths = {
  logout: 'M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5 M10 12h11m-5-5 5 5-5 5',
  phone:
    'M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2M11 18.5h2',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  refresh:
    'M20 5v5h-5M4 19v-5h5M4 9a8.5 8.5 0 0 1 16 1M4 14a8.5 8.5 0 0 0 16 1',
  filled: 'm12 2 3.1 6.4 7 1-5.1 5 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5.1-5 7-1Z',
};

export function icon(name) {
  const element = document.createElement('span');
  element.className = 'icon glyph-' + name;
  element.setAttribute('aria-hidden', 'true');
  if (Object.hasOwn(paths, name)) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const path = document.createElementNS(ns, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    path.setAttribute('d', paths[name]);
    svg.append(path);
    element.append(svg);
  }
  return element;
}

export function describe(control, name, label) {
  control.classList.add('action');
  control.replaceChildren(icon(name));
  control.setAttribute('aria-label', label);
  control.dataset.tip = label;
}

export function action(id, name, label) {
  const control = document.getElementById(id);
  describe(control, name, label);
  return control;
}
