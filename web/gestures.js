// Everything a hand does: pick up and throw links, swipe rows, pull sheets and messages away.
import { Spring, project, rubber, nearest, tracker, buzz } from './motion.js';

const touchy = () => matchMedia('(hover: none)').matches;
const TOOLS = 168; // width of a row's Edit and Delete
const swipes = new WeakMap();
const swipeOf = row => swipes.get(row) || swipes.set(row, new Spring(x => { row.style.setProperty('--x', x + 'px'); row.classList.toggle('slid', x < -1); })).get(row);
let openRow = null;
export function closeRow(except) { if (openRow && openRow !== except) swipeOf(openRow).to(0); if (openRow !== except) openRow = null; }
export function toggleRow(row) { const s = swipeOf(row), open = s.target === 0; closeRow(row); s.to(open ? -TOOLS : 0); openRow = open ? row : null; }

// After a drag or swipe, the click that follows must not open the link.
function eatClick() {
  const stop = e => { e.preventDefault(); e.stopPropagation(); };
  addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true), 60);
}

/* hooks: ids(row) -> ids, card(row, count) -> element, shelf() -> [{el, name}], dock() -> element or null, drop(ids, name), remove(row), swipe: false to switch rows' swiping off */
export function gestures(list, hooks) {
  let g = null; // the gesture in progress
  const at = (books, x, y) => books.find(({ el }) => { const r = el.getBoundingClientRect(); return x > r.left - 8 && x < r.right + 8 && y > r.top - 8 && y < r.bottom + 8; });

  function lift() {
    const { row } = g, r = row.getBoundingClientRect();
    g.mode = 'drag'; g.ids = hooks.ids(row); g.home = row.dataset.id;
    const card = g.card = hooks.card(row, g.ids.length); card.classList.add('card'); document.body.append(card);
    // Keep the point they grabbed under the pointer; a wide row narrows to a card around it.
    g.ox = Math.min(g.x - r.left, card.offsetWidth - 24); g.oy = Math.min(g.y - r.top, card.offsetHeight - 6);
    const c = card.state = { x: g.x - g.ox, y: g.y - g.oy, s: 1, o: 1 };
    const put = () => { card.style.transform = `translate3d(${c.x}px,${c.y}px,0) scale(${c.s})`; card.style.opacity = c.o; };
    card.sx = new Spring(v => { c.x = v; put(); }, c.x); card.sy = new Spring(v => { c.y = v; put(); }, c.y);
    card.ss = new Spring(v => { c.s = v; put(); }, 1, .003); card.so = new Spring(v => { c.o = v; put(); }, 1, .01);
    card.style.transformOrigin = `${g.ox}px ${g.oy}px`; put(); card.ss.to(1.04, { response: .25 });
    for (const id of g.ids) list.querySelector(`[data-id="${CSS.escape(id)}"]`)?.classList.add('lifted');
    document.documentElement.classList.add('dragging'); buzz(8);
    g.dock = hooks.dock(); if (g.dock) { document.body.append(g.dock); g.dock.offsetWidth; g.dock.classList.add('up'); }
    g.books = g.dock ? [...g.dock.querySelectorAll('.book')].map(el => ({ el, name: el.dataset.name })) : hooks.shelf();
    card.regrab = e => { // caught on its way home
      if (g) return; e.preventDefault();
      g = { ...card.g, x: e.clientX, y: e.clientY, id: e.pointerId, type: e.pointerType, mode: 'drag', t: tracker(), ox: e.clientX - c.x, oy: e.clientY - c.y };
      card.sx.set(c.x); card.sy.set(c.y); document.documentElement.classList.add('dragging');
      g.dock = hooks.dock(); if (g.dock) { document.body.append(g.dock); g.dock.offsetWidth; g.dock.classList.add('up'); g.books = [...g.dock.querySelectorAll('.book')].map(el => ({ el, name: el.dataset.name })); } else g.books = hooks.shelf();
    };
    card.addEventListener('pointerdown', card.regrab);
    pan();
  }
  function pan() { // near an end of the tray, it scrolls to show more books
    if (!g?.dock || g.mode !== 'drag') return;
    const r = g.dock.getBoundingClientRect(), d = g.x < r.left + 48 ? g.x - r.left - 48 : g.x > r.right - 48 ? g.x - r.right + 48 : 0;
    if (g.y > r.top && d) { g.dock.firstElementChild.scrollLeft += d / 5; aim(); }
    requestAnimationFrame(pan);
  }
  function aim() { const b = at(g.books, g.x, g.y); if (b !== g.over) { g.over?.el.classList.remove('drop'); b?.el.classList.add('drop'); g.over = b; g.card.ss.to(b ? .55 : 1.04, { response: .28 }); } }
  function release(cancel) {
    const { card, ids, dock, books } = g, [vx, vy] = g.t.velocity(performance.now()), fast = Math.hypot(vx, vy) > 350;
    let hit = !cancel && at(books, g.x, g.y);
    if (!hit && !cancel && fast) { // thrown: the book nearest to where it would land
      const px = g.x + project(vx, .994), py = g.y + project(vy, .994);
      const far = books.map(b => { const r = b.el.getBoundingClientRect(); return [Math.hypot(r.left + r.width / 2 - px, r.top + r.height / 2 - py), b]; }).sort((a, b) => a[0] - b[0])[0];
      if (far && far[0] < 170) hit = far[1];
    }
    g.over?.el.classList.remove('drop'); document.documentElement.classList.remove('dragging');
    const settle = () => { card.remove(); for (const r of list.querySelectorAll('.lifted')) r.classList.remove('lifted'); };
    if (hit) {
      const r = hit.el.getBoundingClientRect(), throwIt = { damping: fast ? .8 : 1, response: .34 };
      card.style.pointerEvents = 'none'; buzz(12);
      card.sx.to(r.left + r.width / 2 - g.ox, { ...throwIt, velocity: vx }); card.sy.to(r.top + r.height / 2 - g.oy, { ...throwIt, velocity: vy });
      card.ss.to(.12, { response: .38 }); card.so.to(0, { response: .5, rest: settle });
      hit.el.classList.add('took'); setTimeout(() => hit.el.classList.remove('took'), 420);
      hooks.drop(ids, hit.name); // saved now, not when the motion ends
    } else {
      const home = list.querySelector(`[data-id="${CSS.escape(g.home)}"]`)?.getBoundingClientRect(); card.g = g;
      card.ss.to(1); card.sx.to(home ? home.left : card.state.x, { velocity: vx, damping: fast ? .82 : 1 });
      card.sy.to(home ? home.top : card.state.y, { velocity: vy, damping: fast ? .82 : 1, rest: settle });
      if (!home) card.so.to(0, { rest: settle });
    }
    if (dock) { dock.classList.remove('up'); setTimeout(() => dock.remove(), 500); }
    g = null; eatClick();
  }

  list.addEventListener('pointerdown', e => {
    const row = e.target.closest('.row'); if (g || !row || e.button || !e.isPrimary) return;
    if (!row.contains(openRow)) closeRow(row);
    if (e.target.closest('button,.pick')) return;
    g = { row, id: e.pointerId, type: e.pointerType, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: tracker(), mode: null };
    g.t.add(g.x, g.y, performance.now());
    if (g.type !== 'mouse') g.hold = setTimeout(() => { if (g && !g.mode) lift(); }, 320);
  });
  addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return;
    g.x = e.clientX; g.y = e.clientY; g.t.add(g.x, g.y, performance.now());
    const dx = g.x - g.x0, dy = g.y - g.y0;
    if (!g.mode) {
      if (Math.hypot(dx, dy) < 9) return;
      clearTimeout(g.hold);
      if (g.type === 'mouse') lift();
      else if (hooks.swipe !== false && touchy() && Math.abs(dx) > Math.abs(dy)) { g.mode = 'swipe'; g.s = swipeOf(g.row); g.from = g.s.x - dx; g.w = g.row.offsetWidth; g.s.set(g.s.x); closeRow(g.row); }
      else { g = null; return; }
    }
    if (g.mode === 'drag') { g.card.sx.set(g.x - g.ox); g.card.sy.set(g.y - g.oy); aim(); }
    else { const x = g.from + dx; g.s.set(x > 0 ? rubber(x, g.w) : x); const full = x < -g.w * .6; if (full !== g.full) { g.full = full; g.row.classList.toggle('full', full); buzz(8); } }
  });
  const end = cancel => e => {
    if (!g || e.pointerId !== g.id) return; clearTimeout(g.hold);
    if (g.mode === 'drag') return release(cancel);
    if (g.mode === 'swipe') {
      const { row, s, w } = g, [v] = g.t.velocity(performance.now()), x = s.x + project(v, .994);
      const to = cancel ? 0 : g.full || x < -w * .85 ? -w : nearest(x, [0, -TOOLS]);
      row.classList.remove('full'); s.to(to, { velocity: v, damping: Math.abs(v) > 350 && to > -w ? .85 : 1, response: .32 });
      openRow = to === -TOOLS ? row : null; if (to === -w) hooks.remove(row);
      eatClick();
    }
    g = null;
  };
  addEventListener('pointerup', end(false)); addEventListener('pointercancel', end(true));
  // Once a link is in the hand, the page must not scroll under it.
  addEventListener('touchmove', e => { if (g?.mode === 'drag') e.preventDefault(); }, { passive: false });
  list.addEventListener('dragstart', e => e.preventDefault()); // Firefox would start its own link drag
  list.addEventListener('contextmenu', e => { if (g && g.type !== 'mouse') e.preventDefault(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && g?.mode === 'drag') { e.preventDefault(); e.stopImmediatePropagation(); release(true); } }, true);
  addEventListener('scroll', () => closeRow(), { passive: true, capture: true });
}

// Pull something down to dismiss it: a sheet on a phone, or a message.
export function pullDown(el, { can, away }) {
  let p = null; const s = new Spring(y => { el.style.translate = y ? `${el.dataset.tx || 0} ${y}px` : ''; });
  el.addEventListener('pointerdown', e => { if (e.button || !can(e)) return; el.style.transition = 'none'; p = { id: e.pointerId, y0: e.clientY - s.x, t: tracker(), h: innerHeight - el.getBoundingClientRect().top + s.x, y: e.clientY }; s.set(s.x); });
  addEventListener('pointermove', e => { if (!p || e.pointerId !== p.id) return; p.t.add(0, e.clientY, performance.now()); const y = e.clientY - p.y0; if (!p.on && Math.abs(e.clientY - p.y) < 6) return; p.on = true; s.set(y < 0 ? rubber(y, p.h) : y); });
  const up = e => {
    if (!p || e.pointerId !== p.id) return; const { h, t, on } = p, [, v] = t.velocity(performance.now()); p = null;
    if (!on) { if (!s.moving) el.style.transition = ''; return; } eatClick();
    const go = e.type === 'pointerup' && s.x + project(v, .994) > h / 2;
    s.to(go ? h : 0, { velocity: v, damping: !go && Math.abs(v) > 350 ? .85 : 1, response: .32, rest() { if (go) { away(); s.set(0); } requestAnimationFrame(() => { el.style.transition = ''; }); } });
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
