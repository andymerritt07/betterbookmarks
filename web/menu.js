// Context menus: one floating list, opened at the pointer or under a button, driven by mouse or keys.
let box, home, onKey;
export function closeMenu(back = true) {
  if (!box) return; const b = box; box = null; b.classList.remove('up'); setTimeout(() => b.remove(), 140);
  removeEventListener('pointerdown', outside, true); removeEventListener('keydown', onKey, true); removeEventListener('resize', closeMenu); removeEventListener('scroll', outside, true); removeEventListener('blur', closeMenu);
  if (back && home?.isConnected) home.focus({ preventScroll: true });
}
const outside = e => { if (!box?.contains(e.target)) closeMenu(e.type !== 'pointerdown'); };
/* items: {label, run | href, keys, danger} or null for a divider. at: a mouse event or an element. */
export function openMenu(items, at, label = 'Actions') {
  closeMenu(false); const event = at instanceof Event, near = event ? at.target : at; home = near.closest?.('button,a,[tabindex]') || document.activeElement;
  box = document.createElement('div'); box.className = 'menu'; box.setAttribute('role', 'menu'); box.setAttribute('aria-label', label);
  for (const i of items) {
    if (!i) { box.append(document.createElement('hr')); continue; }
    const b = document.createElement(i.href ? 'a' : 'button'); b.setAttribute('role', 'menuitem'); b.tabIndex = -1; b.textContent = i.label; if (i.danger) b.className = 'danger';
    if (i.keys) { const k = document.createElement('kbd'); k.textContent = i.keys; b.append(k); }
    if (i.href) Object.assign(b, { href: i.href, target: '_blank', rel: 'noopener noreferrer' });
    b.addEventListener('click', () => { closeMenu(); i.run?.(); }); b.addEventListener('pointermove', () => b.focus({ preventScroll: true })); box.append(b);
  }
  document.body.append(box);
  const r = near.getBoundingClientRect(), keyed = event && !at.clientX && !at.clientY, w = box.offsetWidth, h = box.offsetHeight;
  let x = event && !keyed ? at.clientX : event ? r.left + 20 : r.right - w, y = event && !keyed ? at.clientY : event ? r.top + 20 : r.bottom + 6;
  if (y + h > innerHeight - 8) y = Math.max(8, event ? y - h : r.top - h - 6);
  x = Math.max(8, Math.min(x, innerWidth - w - 8)); box.style.left = x + 'px'; box.style.top = Math.min(y, innerHeight - h - 8) + 'px';
  box.style.transformOrigin = event ? `${(at.clientX || x) - x}px ${(at.clientY || y) - y}px` : '100% 0'; box.offsetWidth; box.classList.add('up');
  const all = [...box.querySelectorAll('[role=menuitem]')]; (event && !keyed ? box : all[0]).focus?.({ preventScroll: true });
  onKey = e => {
    const n = all.indexOf(document.activeElement), to = { ArrowDown: n + 1, ArrowUp: n < 0 ? -1 : n - 1, Home: 0, End: -1 }[e.key];
    if (to !== undefined) all.at(to % all.length).focus(); else if (e.key === 'Escape' || e.key === 'Tab') closeMenu();
    else if (e.key === 'Enter' || e.key === ' ') all[n]?.click();
    else if (e.key.length === 1) all.find(b => b.textContent.toLowerCase().startsWith(e.key.toLowerCase()))?.focus();
    e.preventDefault(); e.stopImmediatePropagation();
  };
  addEventListener('pointerdown', outside, true); addEventListener('keydown', onKey, true); addEventListener('resize', closeMenu); addEventListener('scroll', outside, true); addEventListener('blur', closeMenu);
}
