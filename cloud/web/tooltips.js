const tip = document.createElement('div');
tip.id = 'tip';
tip.role = 'tooltip';
let target, timer, pressed;

function dismiss() {
  clearTimeout(timer);
  target = null;
  tip.remove();
}

function show(control, delay) {
  dismiss();
  target = control;
  timer = setTimeout(() => {
    if (!control.isConnected || !control.getClientRects().length)
      return dismiss();
    tip.textContent = control.dataset.tip;
    tip.style.left = '0';
    (control.closest('dialog') || document.body).append(tip);
    const box = control.getBoundingClientRect();
    const x = box.left + (box.width - tip.offsetWidth) / 2;
    const y =
      box.bottom + tip.offsetHeight + 6 < innerHeight
        ? box.bottom + 6
        : box.top - tip.offsetHeight - 6;
    tip.style.left =
      Math.max(8, Math.min(x, innerWidth - tip.offsetWidth - 8)) + 'px';
    tip.style.top = Math.max(4, y) + 'px';
  }, delay);
}

const trigger = event => event.target.closest('[data-tip]');
document.addEventListener('pointerover', event => {
  if (event.pointerType === 'touch') return;
  const control = trigger(event);
  if (control && control !== target) show(control, 340);
  if (event.target === tip) clearTimeout(timer);
});
document.addEventListener('pointerout', event => {
  if (event.pointerType === 'touch' || !target) return;
  if (event.relatedTarget === tip || target.contains(event.relatedTarget))
    return;
  if (target.contains(event.target) || event.target === tip) {
    clearTimeout(timer);
    timer = setTimeout(dismiss, 130);
  }
});
document.addEventListener('focusin', event => {
  const control = trigger(event);
  if (control?.matches(':focus-visible')) show(control, 120);
});
document.addEventListener('focusout', dismiss);
document.addEventListener('pointerdown', event => {
  dismiss();
  pressed = null;
  const control = trigger(event);
  if (event.pointerType === 'touch' && control) show(control, 500);
});
document.addEventListener('pointerup', event => {
  if (event.pointerType !== 'touch') return;
  if (tip.isConnected) {
    pressed = target;
    timer = setTimeout(dismiss, 2000);
  } else dismiss();
});
document.addEventListener('pointercancel', dismiss);
document.addEventListener(
  'click',
  event => {
    if (pressed && pressed === trigger(event) && event.detail) {
      event.preventDefault();
      event.stopPropagation();
    } else dismiss();
    pressed = null;
  },
  true,
);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && tip.isConnected) {
    event.preventDefault();
    dismiss();
  }
});
document.addEventListener('scroll', dismiss, true);
document.addEventListener('close', dismiss, true);
window.addEventListener('resize', dismiss);
