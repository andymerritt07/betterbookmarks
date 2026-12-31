import { FAVORITE, hash, link, same, host, tagsOf, pathOf, inside, bare, readLinks, groups, dedupe, find, books, chapters, sites, repath, planImport, exportHtml, newCovers } from './core.js';
import { makeStore, parse } from './store.js';
import { host as bridge, native } from './host.js';
import { Spring, still } from './motion.js';
import { gestures, pullDown, toggleRow } from './gestures.js';
import { ICONS, UI, icon } from './icons.js';
import { CLOTHS, DESIGNS, bookEl, cloth, coverOf as readCover, drawing, pack, unpack } from './covers.js';
import { openMenu, closeMenu } from './menu.js';

const $ = i => document.getElementById(i);
const el = (t, p = {}, ...k) => { const n = Object.assign(document.createElement(t), p); n.append(...k); return n; };
const many = (n, w, p = w + 's') => n.toLocaleString() + ' ' + (n === 1 ? w : p);
const mac = /Mac|iP(hone|ad)/.test(navigator.platform), tight = matchMedia('(max-width:760px)'), slim = matchMedia('(max-width:900px)');
const PAGE = 120, RECENT = 50;
const memo = (k, v) => { try { if (v === undefined) return localStorage[k]; localStorage[k] = v; } catch {} };
let store = null, ready = false, items = [], covers = {}, made = [];
let view = { k: 'home' }, sel = null, everywhere = true, shown = [], drawn = 0, last = null, keep = new Set();
let mode = memo('mode') === 'rows' ? 'rows' : 'shelf', bookSort = memo('bookSort') || 'recent';
const pick = new Set();
const rootOf = path => path.split(' / ')[0], leaf = path => path.split(' / ').pop(), parentOf = path => path.split(' / ').slice(0, -1).join(' / ');
const title = path => leaf(path || '') || 'Loose pages';
let look = memo('look') === 'rows' ? 'rows' : 'cards', opened = {}; try { opened = JSON.parse(memo('opened') || '{}'); } catch {}
const shelfOf = i => i.f.split(' / ')[0], within = name => items.filter(i => name ? inside(i.f, name) : !i.f);
const coverOf = name => readCover(rootOf(name), covers), faved = i => i.g.includes(FAVORITE);
for (const n of document.querySelectorAll('[data-ui]')) n.prepend(icon(UI[n.dataset.ui]));
for (const n of document.querySelectorAll('[data-ui-end]')) n.append(icon(UI[n.dataset.uiEnd]));

/* ---------- Saving, messages, undo ---------- */
const why = e => String(e?.message || e);
let undoFn, tt;
function toast(s, undo) {
  undoFn = undo; $('toast').firstElementChild.textContent = s; $('undo').hidden = !undo; $('toast').hidden = false;
  clearTimeout(tt); tt = setTimeout(() => $('toast').hidden = true, undo ? 12000 : 6000);
}
const act = async f => { try { await f(); } catch (e) { console.error(e); toast('Not saved. ' + why(e)); } };
async function save(c) {
  if (!ready) throw new Error('Your links haven’t loaded yet. Try again in a moment.');
  const fresh = [...new Set(Object.values(c).filter(Boolean).sort((a, b) => b.a - a.a).map(v => v.f.split(' / ')[0]))].filter(n => !((n || '-') in covers));
  if (fresh.length) { const add = newCovers(fresh, covers); covers = { ...covers, ...add }; await store.covers(add); }
  return store.save(c, items);
}
async function change(c, msg, also) { const back = await save(c); toast(msg, () => act(async () => { await also?.(); await save(back); toast('Undone'); })); }
$('undo').onclick = () => { const f = undoFn; undoFn = null; $('toast').hidden = true; f?.(); };

/* ---------- What to show ---------- */
const query = () => $('q').value.trim();
const scoped = () => view.k === 'f' && !everywhere;
function choose() {
  const q = query(); let l = items;
  if (q) return find(scoped() ? within(view.v) : l, q);
  if (view.k === 'f') { l = within(view.v); if (view.s) l = l.filter(i => i.h === view.s); else if (look === 'cards') l = l.filter(i => i.f === view.v); }
  if (view.k === 'g') l = l.filter(i => i.g.includes(view.v));
  if (view.k === 'fav') l = l.filter(faved);
  if (view.k === 'd') return groups(items).flat();
  const by = { new: (a, b) => b.a - a.a, old: (a, b) => a.a - b.a, name: (a, b) => a.t.localeCompare(b.t), site: (a, b) => a.h.localeCompare(b.h) || a.t.localeCompare(b.t) };
  if (view.k === 'home' || view.k === 'new') return [...l].sort(by.new).slice(0, view.k === 'home' ? 6 : RECENT);
  return [...l].sort((a, b) => (view.k === 'f' && look === 'rows' ? a.f.localeCompare(b.f) : 0) || by[$('sort').value](a, b));
}
function label(i) {
  if (query() || view.k === 'home') return null;
  if (view.k === 'd') return i.key;
  if (view.k === 'f' && look === 'rows') return i.f.slice(view.v.length + 3) || null;
  if (view.k === 'f') return shown.length > 24 && /new|old/.test($('sort').value) ? i.a ? String(new Date(i.a).getFullYear()) : 'No date' : null; // cards are grouped by year
  const s = view.k === 'new' ? 'new' : $('sort').value;
  return s === 'site' ? i.h : s === 'name' ? null : i.a ? new Date(i.a).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : 'No date';
}
function ago(t) {
  if (!t) return ''; const m = Math.max(0, (Date.now() - t) / 60000), d = new Date(t);
  if (m < 1) return 'Just now'; if (m < 60) return (m | 0) + 'm ago'; if (m < 1440) return (m / 60 | 0) + 'h ago'; if (m < 10080) return (m / 1440 | 0) + 'd ago';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });
}
function shelved() { // collections in the chosen order
  const l = books(items, made), by = { name: (a, b) => title(a.name).localeCompare(title(b.name)), size: (a, b) => b.n - a.n }[bookSort];
  return by ? l.sort(by) : l;
}

/* Opening a book: its cover travels from the shelf to the collection's header on one spring. Go back at any
   moment and the same spring turns round from wherever it is. The page underneath is already live. */
let flight = null, shelfY = 0; const spots = new Map(); // where each page was scrolled to
const boxOf = n => { const r = n.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width }; };
const onShelf = name => [...$('hero').querySelectorAll('.shelf .book')].find(b => b.dataset.name === name), inHead = () => $('hero').querySelector('.about .book');
const hide = on => { for (const b of [flight && onShelf(flight.name), inHead()]) if (b) b.style.visibility = on ? 'hidden' : ''; };
function land() { if (!flight) return; const f = flight; f.s.set(f.s.x); f.n.remove(); hide(false); flight = null; }
function go(v, from, y = 0) {
  const opening = v.k === 'f' && view.k === 'home' && !!from, back = v.k === 'home' && view.k === 'f', name = opening ? v.v : back ? rootOf(view.v) : null;
  const A = opening ? boxOf(from) : null, B = back && inHead() ? boxOf(inHead()) : null;
  if (view.k === 'home') shelfY = $('main').scrollTop; else if (view.k === 'f' && !query()) spots.set(view.v + '\n' + (view.s || ''), $('main').scrollTop);
  if (flight && flight.name !== name) land();
  view = v; $('q').value = ''; everywhere = v.k !== 'f'; pick.clear(); if (v.k === 'f') sel = rootOf(v.v); drawer(false); draw(); $('main').scrollTo(0, v.k === 'home' ? shelfY : y); navs.find(b => b.getAttribute('aria-current') === 'page')?.scrollIntoView({ block: 'nearest' });
  if (name === null || still()) return land();
  const end = opening ? inHead() : onShelf(name); if (!end) return land();
  if (!flight) {
    const n = bookEl({ name, title: title(name), line: many(within(name).length, 'link'), cover: coverOf(name) }); n.classList.add('flight'); n.setAttribute('aria-hidden', 'true'); document.body.append(n);
    const f = flight = { name, n }; f.s = new Spring(p => {
      const { A, B } = f, w = A.w + (B.w - A.w) * p; n.style.transform = `translate(${A.x + (B.x - A.x) * p}px,${A.y + (B.y - A.y) * p}px) scale(${w / Math.max(A.w, B.w)})`;
    }, 0, .002); f.A = A; f.B = B; f.p = opening ? 0 : 1;
  }
  const f = flight, p = f.p ?? f.s.x; f.p = undefined; if (opening) { f.A = A; f.B = boxOf(end); } else { f.A = boxOf(end); f.B ??= B; }
  f.n.style.setProperty('--bw', Math.max(f.A.w, f.B.w) + 'px'); hide(true);
  if (!f.s.moving) f.s.set(p); f.s.to(opening ? 1 : 0, { response: .38, rest: land });
}

function up() { // one step out: from a site, to the chapter around this one, to the shelf
  if (view.k !== 'f' || !view.s && !view.v.includes(' / ')) return go({ k: 'home' });
  const v = view.s ? view.v : parentOf(view.v); go({ k: 'f', v }, null, spots.get(v + '\n') || 0);
}

/* When rows or books change places they slide from where they were. Additive, so a second change blends in. */
const SPRING = getComputedStyle(document.documentElement).getPropertyValue('--spring').trim();
const idOf = n => n.dataset.id || 'book ' + n.firstChild.dataset.name;
const places = () => { const m = new Map(); if (!still()) for (const n of document.querySelectorAll('#list>.row,#hero .slot')) { const r = n.getBoundingClientRect(); if (r.bottom > -200 && r.top < innerHeight + 200) m.set(idOf(n), r); } return m; };
function slide(before) {
  if (!before.size) return;
  for (const n of document.querySelectorAll('#list>.row,#hero .slot')) {
    const r = n.getBoundingClientRect(); if (r.top > innerHeight + 200) continue;
    const b = before.get(idOf(n)); if (!b) { n.animate({ opacity: [0, 1] }, 220); continue; }
    const x = b.left - r.left, y = b.top - r.top;
    if (Math.abs(x) > 1 || Math.abs(y) > 1) n.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], { duration: 450, easing: SPRING, composite: 'add' });
  }
}

/* ---------- Collections: select, open, menu ---------- */
function select(name, show) {
  sel = name; memo('sel', name);
  for (const b of $('hero').querySelectorAll('[role=option]')) { const on = b.dataset.name === name; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (on && show) { b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' }); } }
  marks(); inspector();
}
const open = name => go({ k: 'f', v: name }, onShelf(name));
const tapped = name => tight.matches || view.k !== 'home' ? open(name) : select(name);
function bookMenu(name, at) {
  const n = within(name).length;
  const inner = name.includes(' / '), what = inner ? 'chapter' : 'collection';
  openMenu([
    view.k === 'f' && view.v === name ? undefined : { label: 'Open ' + what, keys: '↩', run: () => open(name) },
    { label: 'Add link here…', run: () => add({ f: name, back: 0 }) }, ...name ? [{ label: 'New chapter…', run: () => newChapter(name) }] : [], null,
    inner ? { label: 'Rename…', run: () => renameChapter(name) } : { label: name ? 'Rename or customize…' : 'Customize cover…', run: () => customize(name) },
    n ? { label: `Export ${what}…`, run: () => exportAll(within(name), title(name)) } : undefined,
    inner ? { label: 'Remove chapter, keep its links', run: () => act(() => shift(name, parentOf(name), `Removed ${title(name)}. Its links are in ${title(parentOf(name))}`)) } : undefined,
    ...name ? [null, { label: `Delete ${what}…`, danger: true, run: () => removeBook(name) }] : [],
  ].filter(i => i !== undefined), at, title(name));
}
function linkMenu(i, at) {
  const web = /^https?:/i.test(i.u);
  openMenu([
    ...web ? [{ label: 'Open link', href: i.u, run: () => visited(i.id) }] : [],
    { label: 'Copy address', run: () => bridge.copy(i.u).then(() => toast('Copied the address'), () => toast('Copying was blocked. Edit the link to see its address.')) },
    { label: faved(i) ? 'Remove from Favorites' : 'Add to Favorites', run: () => favorite(i) }, null,
    { label: 'Edit…', run: () => edit(i) }, { label: 'Move to collection…', run: () => ask({ head: 'Move link', button: 'Move', fields: ['f'], v: { f: i.f }, done: n => moveTo([i], n.f) }) },
    view.k === 'f' && i.f === view.v && !view.s && !query() || view.k === 'home' ? undefined : { label: 'Show in ' + title(i.f), run: () => go({ k: 'f', v: i.f }) },
    view.k === 'home' ? undefined : { label: pick.has(i.id) ? 'Deselect' : 'Select', run: () => { pick.has(i.id) ? pick.delete(i.id) : pick.add(i.id); draw(true); } }, null,
    { label: 'Delete', danger: true, run: () => act(() => drop([i])) },
  ].filter(i => i !== undefined), at, i.t);
}
const favorite = i => act(() => change({ [i.id]: { ...bare(i), g: faved(i) ? i.g.filter(g => g !== FAVORITE) : [...i.g, FAVORITE] } }, faved(i) ? 'Removed from Favorites' : 'Added to Favorites'));

/* ---------- Sidebar: the open collection unfolds its chapters, and each can take dropped links ---------- */
const navs = [];
function unfold(path, depth = 1) {
  return chapters(within(path), path, made).flatMap(c => { const b = nav('f ' + c.path, c.name, UI.all, c.items.length, () => open(c.path), c.path); b.classList.add('deep'); b.style.setProperty('--d', depth); return [b, ...inside(view.v, c.path) ? unfold(c.path, depth + 1) : []]; });
}
function nav(now, label, draws, n, run, name) {
  const b = el('button', { className: 'nav', onclick: run }, icon(draws), el('span', { textContent: label })); if (n !== undefined) b.append(el('em', { textContent: n.toLocaleString() }));
  b.dataset.nav = now; if (name !== undefined) { b.dataset.name = name; b.classList.add('drops'); cloth(b, coverOf(name)); b.ondblclick = () => { if (view.v !== name) open(name); }; b.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); open(name); } }; }
  navs.push(b); return b;
}
function sidebar() {
  const at = document.activeElement?.dataset?.nav, y = $('side').scrollTop, tags = new Map(), extra = groups(items).reduce((n, g) => n + g.length - 1, 0); navs.length = 0;
  for (const i of items) for (const g of i.g) if (g !== FAVORITE) tags.set(g, (tags.get(g) || 0) + 1);
  const list = books(items, made).sort((a, b) => !a.name - !b.name || a.name.localeCompare(b.name)), top = [...tags].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 30);
  $('side').replaceChildren(
    nav('home', 'Library', UI.library, undefined, () => go({ k: 'home' })), nav('all', 'All bookmarks', UI.all, items.length, () => go({ k: 'all' })),
    nav('fav', 'Favorites', UI.star, items.filter(faved).length, () => go({ k: 'fav' })), nav('new', 'Recently added', UI.clock, undefined, () => go({ k: 'new' })),
    ...extra ? [nav('d', 'Duplicates', UI.copies, extra, () => go({ k: 'd' }))] : [],
    el('h3', { textContent: 'Collections' }), ...list.flatMap(b => [nav('f ' + b.name, title(b.name), drawing(b.name, coverOf(b.name)), b.n, () => view.k === 'home' && !query() && !tight.matches ? (drawer(false), select(b.name, true)) : open(b.name), b.name), ...b.name && view.k === 'f' && rootOf(view.v) === b.name ? unfold(b.name) : []]),
    el('button', { className: 'nav new', onclick: () => customize(null) }, icon(UI.plus), el('span', { textContent: 'New collection' })),
    ...top.length ? [el('h3', { textContent: 'Tags' }), ...top.map(([g, n]) => nav('g ' + g, g, UI.tag, n, () => go({ k: 'g', v: g })))] : []);
  $('side').scrollTop = y; marks(); if (at) navs.find(b => b.dataset.nav === at)?.focus({ preventScroll: true });
}
function marks() { // where you are, and on the Library page which book is selected
  const here = view.k === 'f' || view.k === 'g' ? view.k + ' ' + view.v : view.k;
  for (const b of navs) { const on = b.dataset.nav === here; b.setAttribute('aria-current', on ? 'page' : 'false'); b.classList.toggle('sel', view.k === 'home' && b.dataset.name === sel && sel !== null); }
}

/* ---------- Inspector ---------- */
const ext = () => icon(UI.out, 'ext');
const tile = i => cloth(el('span', { className: 'tile', textContent: (i.h.match(/[\p{L}\p{N}]/u)?.[0] || '?').toUpperCase() }), hash(i.h) % 8);
function inspector() {
  const on = view.k === 'home' && sel !== null, box = $('insp'), y = box.dataset.name === sel ? box.lastChild?.scrollTop : 0; $('inspB').hidden = view.k !== 'home' || !items.length && !made.length;
  $('win').classList.toggle('noinsp', !on); if (!on) return box.replaceChildren();
  const l = within(sel).sort((a, b) => b.a - a.a), name = sel; box.dataset.name = name;
  const small = bookEl({ name, title: '', line: '', cover: coverOf(name), size: 'tiny' }); small.setAttribute('aria-hidden', 'true');
  const rows = l.slice(0, 200).map(i => {
    const web = /^https?:/i.test(i.u), r = el('div', { className: 'row mini' }, el(web ? 'a' : 'div', { className: 'lnk', title: i.u, ...(web && { href: i.u, target: '_blank', rel: 'noopener noreferrer', draggable: false }) }, tile(i), el('span', {}, el('b', { textContent: i.t }), el('small', { textContent: web ? i.h : 'Can’t be opened from here' })), ...web ? [ext()] : []));
    r.dataset.id = i.id; return r;
  });
  if (l.length > 200) rows.push(el('button', { className: 'link', textContent: `Open to see all ${l.length.toLocaleString()}`, onclick: () => open(name) }));
  box.replaceChildren(
    el('div', { className: 'who' }, small, el('div', {}, el('h2', { textContent: title(name) }), el('p', { textContent: many(l.length, 'bookmark') })), el('button', { className: 'flat', ariaLabel: 'Actions for ' + title(name), onclick: e => bookMenu(name, e.currentTarget) }, icon(UI.more))),
    el('button', { className: 'wide', textContent: 'Open collection', onclick: () => open(name) }),
    el('h3', { textContent: 'Bookmarks' }), el('div', { className: 'minis' }, ...rows.length ? rows : [el('p', { className: 'none', textContent: 'Nothing here yet. Drag links onto the book, or add one.' }), el('button', { textContent: 'Add link here', onclick: () => add({ f: name, back: 0 }) })]));
  box.lastChild.scrollTop = y || 0;
}
const panels = () => { $('win').classList.toggle('side', memo('side') !== '0'); $('win').classList.toggle('insp', memo('insp') !== '0'); };
function drawer(on) { $('win').classList.toggle('drawer', on); }
function toggle(which) {
  if (which === 'side' && slim.matches) return drawer(!$('win').classList.contains('drawer'));
  const before = places(); memo(which, $('win').classList.contains(which) ? '0' : '1'); $('win').classList.toggle(which); slide(before);
}
$('sideB').onclick = () => toggle('side'); $('inspB').onclick = () => toggle('insp'); $('scrim').onclick = () => drawer(false); panels();

/* ---------- Drawing ---------- */
const option = (n, b) => { n.setAttribute('role', 'option'); n.dataset.name = b.name; n.setAttribute('aria-selected', b.name === sel); n.tabIndex = b.name === sel ? 0 : -1; n.setAttribute('aria-label', `${title(b.name)}, ${many(b.n, 'bookmark')}`); n.onclick = () => tapped(b.name); n.ondblclick = () => open(b.name); return n; };
const book = (b, size) => option(bookEl({ name: b.name, title: title(b.name), line: many(b.n, 'link'), cover: coverOf(b.name), tag: 'button', size }), b);
const chaptersOf = name => [...new Set(within(name).map(i => i.f.split(' / ').slice(1).join(' / ')).filter(Boolean))];
/* Inside a book: where you are, what you opened last, the sites here, then a panel for each chapter. */
const webby = i => /^https?:/i.test(i.u);
const quickLink = i => { const a = el(webby(i) ? 'a' : 'span', { className: 'ql', title: i.t + '\n' + i.u, ...webby(i) && { href: i.u, target: '_blank', rel: 'noopener noreferrer', draggable: false } }, tile(i), el('span', { textContent: i.t })); a.dataset.id = i.id; return a; };
function openAll(l) {
  const run = () => { for (const i of l) { window.open(i.u, '_blank', 'noopener'); visited(i.id); } };
  if (l.length > 10) ask({ head: `Open ${l.length} pages?`, text: 'Each one opens in its own browser tab.', button: 'Open all', fields: [], async done() { run(); } }); else run();
}
function insideBook(h) {
  const all = within(view.v), ch = chapters(all, view.v, made), here = view.s ? all.filter(i => i.h === view.s) : all, web = here.filter(webby), at = view.v.split(' / ');
  const b = bookEl({ name: at[0], title: title(at[0]), line: many(within(at[0]).length, 'link'), cover: coverOf(at[0]) }); b.setAttribute('aria-hidden', 'true');
  const trail = at.slice(0, -1).flatMap((n, k) => [el('button', { textContent: n, onclick: () => go({ k: 'f', v: at.slice(0, k + 1).join(' / ') }) }), el('span', { textContent: '/' })]);
  h.append(el('div', { className: 'about' }, b, el('div', {}, ...trail.length ? [el('nav', { className: 'trail', ariaLabel: 'Chapters above this one' }, ...trail)] : [], el('h1', { textContent: title(view.v) }),
    el('p', { textContent: many(all.length, 'bookmark') + (ch.length ? ' in ' + many(ch.length, 'chapter') : '') }),
    el('div', { className: 'acts' }, ...web.length > 1 && web.length <= 30 ? [el('button', { textContent: 'Open all ' + web.length, onclick: () => openAll(web) })] : [], ...view.v ? [el('button', { textContent: 'New chapter', onclick: () => newChapter(view.v) })] : [],
      el('button', { className: 'flat', ariaLabel: 'More actions', onclick: e => bookMenu(view.v, e.currentTarget) }, icon(UI.more))))));
  if (look === 'rows') return;
  const top = all.length >= 12 ? sites(all) : [];
  if (top.length) {
    const chip = (s, n) => { const c = el('button', { className: 'chip', onclick: () => go({ k: 'f', v: view.v, ...s && s !== view.s && { s } }) }, s || 'All sites', ...n ? [el('em', { textContent: n })] : []); c.setAttribute('aria-pressed', (view.s || '') === s); return c; };
    const first = top.slice(0, 5), rest = top.slice(5), odd = rest.find(s => s[0] === view.s); if (odd) first.push(odd);
    h.append(el('div', { className: 'chips' }, chip(''), ...first.map(s => chip(...s)), ...rest.length ? [el('button', { className: 'chip', textContent: 'More sites', onclick: e => openMenu(rest.slice(0, 40).map(([s, n]) => ({ label: s, keys: String(n), run: () => go({ k: 'f', v: view.v, s }) })), e.currentTarget, 'More sites') })] : []));
    h.lastChild.setAttribute('role', 'group'); h.lastChild.setAttribute('aria-label', 'Show only one site');
  }
  if (view.s) return;
  const lately = all.length > 8 ? all.filter(i => opened[i.id]).sort((a, b) => opened[b.id] - opened[a.id]).slice(0, 4) : [];
  if (lately.length) h.append(el('h2', { className: 'part', textContent: 'Opened recently' }), el('div', { className: 'again' }, ...lately.map(quickLink)));
  if (ch.length) h.append(el('h2', { className: 'part', textContent: 'Chapters' }), el('div', { className: 'chaps' }, ...ch.map(c => {
    const under = chapters(c.items, c.path, made), first = [...c.items].sort((a, b) => (b.f === c.path) - (a.f === c.path) || b.a - a.a).slice(0, 4);
    const p = cloth(el('section', { className: 'chap' }, el('button', { className: 'chT', onclick: () => go({ k: 'f', v: c.path }) }, icon(UI.all), el('b', { textContent: c.name }), el('em', { textContent: c.items.length.toLocaleString() })),
      ...first.map(quickLink), ...first.length ? [] : [el('p', { textContent: 'Empty. Drag links here.' })],
      ...c.items.length > first.length || under.length ? [el('button', { className: 'link', textContent: under.length ? `${many(under.length, 'chapter')} inside` : `Show all ${c.items.length}`, onclick: () => go({ k: 'f', v: c.path }) })] : []), coverOf(c.path));
    p.dataset.name = c.path; return p; })));
}
function hero(q) {
  const h = $('hero'); h.replaceChildren(); h.className = '';
  if (view.k === 'f' && !q) return insideBook(h);
  if (view.k !== 'home' && !q) return;
  let l = shelved(); if (q) l = scoped() ? [] : l.filter(b => title(b.name).toLowerCase().includes(q.toLowerCase())); if (q && !l.length) return;
  const sort = el('select', { ariaLabel: 'Sort collections' }, ...[['recent', 'Last added to'], ['name', 'By name'], ['size', 'By size']].map(([value, textContent]) => el('option', { value, textContent, selected: value === bookSort })));
  sort.onchange = () => { bookSort = sort.value; memo('bookSort', bookSort); const b = places(); hero(query()); slide(b); };
  h.append(el('div', { className: 'head' }, el('h1', { textContent: 'Collections' }), el('p', { textContent: l.length ? l.length.toLocaleString() : '' }), ...l.length > 1 && !q ? [sort] : []));
  if (mode === 'rows' && !tight.matches && l.length) {
    const t = el('div', { className: 'table' }, ...l.map(b => { const ch = chaptersOf(b.name).length, r = option(el('button', { className: 'line' }, bookEl({ name: b.name, title: '', line: '', cover: coverOf(b.name), size: 'tiny' }), el('b', { textContent: title(b.name) }), el('span', { textContent: many(b.n, 'bookmark') }), el('span', { textContent: ch ? many(ch, 'chapter') : '' }), el('span', { textContent: ago(b.last) })), b); return r; }));
    t.setAttribute('role', 'listbox'); t.setAttribute('aria-label', 'Collections'); h.append(t); return;
  }
  const boards = l.length || 6, shelf = el('div', { className: 'shelf' }, el('div', { className: 'planks' }, ...Array.from({ length: boards }, () => el('div', { className: 'plank' }))), ...l.length ? l.map(b => el('div', { className: 'slot' }, book(b))) : Array.from({ length: 4 }, () => el('div', { className: 'slot' }, el('div', { className: 'ghost' }))));
  if (l.length) { shelf.setAttribute('role', 'listbox'); shelf.setAttribute('aria-label', 'Collections'); } else shelf.classList.add('bare');
  if (l.length && !shelf.querySelector('[tabindex="0"]')) shelf.querySelector('.book').tabIndex = 0;
  h.append(el('div', { className: 'case' }, shelf));
}
function row(i) {
  const box = el('input', { type: 'checkbox', checked: pick.has(i.id) }); box.setAttribute('aria-label', 'Select ' + i.t);
  const p = tile(i), t = p.textContent; p.classList.add('pick'); p.replaceChildren(el('span', { textContent: t }), icon(UI.check), box);
  const web = /^https?:\/\//i.test(i.u), fav = faved(i);
  const a = web ? el('a', { className: 'name', textContent: i.t, title: i.u, href: i.u, target: '_blank', rel: 'noopener noreferrer', draggable: false }) : el('span', { className: 'name', textContent: i.t, title: i.u });
  const col = cloth(el('button', { className: 'col', title: i.f || 'Loose pages', onclick: () => go({ k: 'f', v: i.f }) }, icon(UI.all), el('span', { textContent: view.k === 'f' && !everywhere && i.f !== view.v ? i.f.slice(view.v.length + 3) : i.f || 'Loose pages' })), coverOf(i.f));
  const tags = el('span', { className: 'tg' }, ...i.g.filter(g => g !== FAVORITE).map(g => el('button', { textContent: g, onclick: () => go({ k: 'g', v: g }) })));
  if (view.k === 'd' && keep.has(i.id)) tags.prepend(el('span', { textContent: 'Oldest copy, will be kept' }));
  const star = el('button', { className: 'flat star', ariaLabel: (fav ? 'Remove from' : 'Add to') + ' Favorites: ' + i.t, title: fav ? 'Remove from Favorites' : 'Add to Favorites', onclick: () => favorite(i) }, icon(UI.star)); star.setAttribute('aria-pressed', fav);
  const r = el('div', { className: 'row' + (box.checked ? ' on' : '') }, p, a, el('div', { className: 'sub' }, el('span', { className: 'host', textContent: web ? i.h : 'Can’t be opened from here' }), col, tags), el('time', { textContent: ago(i.a) }), star,
    el('div', { className: 'tools' }, el('button', { textContent: 'Edit', onclick: () => edit(i) }), el('button', { textContent: 'Delete', onclick: () => act(() => drop([i])) })),
    el('button', { className: 'flat dots', ariaLabel: 'Actions for ' + i.t, onclick: e => matchMedia('(hover:none)').matches ? toggleRow(r) : linkMenu(i, e.currentTarget) }, icon(UI.more)));
  r.dataset.id = i.id;
  box.onchange = () => { box.checked ? pick.add(i.id) : pick.delete(i.id); r.classList.toggle('on', box.checked); bulk(); };
  return r;
}
function more(n = PAGE) {
  const f = document.createDocumentFragment();
  for (const i of shown.slice(drawn, drawn + n)) { const g = label(i); if (g !== null && g !== last) f.append(el('h3', { className: view.k === 'f' ? 'ch' : 'g', textContent: g })); last = g; f.append(row(i)); }
  drawn = Math.min(shown.length, drawn + n); $('list').append(f);
}
const seen = new IntersectionObserver(e => { if (e[0].isIntersecting && drawn < shown.length) more(); }, { root: $('main'), rootMargin: '900px' }); seen.observe($('more'));
function bulk() { $('bulk').hidden = !pick.size; $('picked').textContent = pick.size.toLocaleString() + ' selected'; $('list').classList.toggle('picking', !!pick.size); }
function draw(hold) {
  const before = hold ? places() : new Map(), y = $('main').scrollTop, held = $('hero').contains(document.activeElement);
  while (view.k === 'f' && ready && view.v.includes(' / ') && !within(view.v).length && !made.some(m => inside(m, view.v))) view = { k: 'f', v: parentOf(view.v) };
  if (view.s && !within(view.v).some(i => i.h === view.s)) view = { k: 'f', v: view.v };
  if (view.k === 'f' && ready && !within(view.v).length && !made.some(m => inside(m, view.v)) || view.k === 'g' && ready && !items.some(i => i.g.includes(view.v))) view = { k: 'home' };
  const names = books(items, made).map(b => b.name); if (!names.includes(sel)) sel = names.includes(memo('sel')) ? memo('sel') : names[0] ?? null;
  const q = query(), dup = groups(items), home = view.k === 'home' && !q, any = items.length + made.length;
  const inBook = view.k === 'f' && (!q || scoped()), cards = inBook && look === 'cards';
  keep = new Set(dup.map(g => g[0].id)); shown = choose(); $('list').className = cards ? 'cards' + (q || view.s ? ' mixed' : '') : '';
  $('looks').hidden = !inBook; $('bCards').setAttribute('aria-pressed', look === 'cards'); $('bRows').setAttribute('aria-pressed', look === 'rows');
  $('q').placeholder = view.k === 'f' ? 'Search ' + title(view.v) : 'Search bookmarks';
  const n = hold ? Math.max(PAGE, drawn) : PAGE; drawn = 0; last = null; $('list').replaceChildren(); sidebar(); hero(q); inspector();
  $('win').dataset.view = q ? 'q' : view.k; $('back').hidden = view.k === 'home' && !q; $('modes').hidden = !home || !any;
  $('mShelf').setAttribute('aria-pressed', mode === 'shelf'); $('mRows').setAttribute('aria-pressed', mode === 'rows');
  $('bar').hidden = !items.length || view.k === 'f' && !q && !shown.length;
  $('head').textContent = q ? 'Results' : { home: 'Recently added', all: 'All bookmarks', fav: 'Favorites', new: 'Recently added', f: view.s || (cards && $('hero').querySelector('.chap') ? 'Not in a chapter' : 'Bookmarks'), d: 'Duplicates', g: view.v }[view.k];
  $('count').textContent = home ? '' : q ? many(shown.length, 'match', 'matches') : shown.length.toLocaleString();
  $('scope').hidden = !q || view.k !== 'f'; $('sHere').textContent = 'In ' + title(view.v); $('sAll').setAttribute('aria-pressed', everywhere); $('sHere').setAttribute('aria-pressed', !everywhere);
  $('viewAll').hidden = !home; $('sort').hidden = home || !!q || view.k === 'd' || view.k === 'new'; $('dedupe').hidden = view.k !== 'd' || !shown.length || !!q;
  if (shown.length) more(n);
  else if (ready && !(inBook && !q && $('hero').querySelector('.chap'))) {
    const e = el('div', { className: 'empty' }), say = (h, p) => e.append(el('h2', { textContent: h }), el('p', { textContent: p }));
    if (q) { say(scoped() ? 'Nothing in ' + title(view.v) + ' matches' : 'Nothing matches', 'Try fewer words, or part of the site’s address.'); if (scoped()) e.append(el('button', { className: 'main', textContent: 'Search everywhere', onclick: () => $('sAll').click() })); }
    else if (view.k === 'd') say('No duplicates', 'Every page is saved once.');
    else if (view.k === 'fav') say('No favorites yet', 'Select the star beside any link to keep it here.');
    else if (view.k === 'f') { say('Nothing here yet', 'Add a link, or drag links onto this name in the sidebar.'); e.append(el('button', { className: 'main', textContent: 'Add link', onclick: () => add() })); }
    else { say('Fill your shelf', 'Export your bookmarks from Chrome, Safari or any browser as an HTML file and import it here. Each folder becomes a book, and pages saved twice are skipped.'); e.append(el('button', { className: 'main', textContent: 'Import bookmarks', onclick: () => $('file').click() }), el('button', { textContent: 'Add one link', onclick: () => add() })); }
    $('list').append(e);
  }
  $('dlF').replaceChildren(...[...new Set([...items.map(i => i.f), ...made].filter(Boolean))].sort().map(f => el('option', { value: f })));
  bulk(); if (ready) tell();
  if (hold && $('main').scrollTop !== y) $('main').scrollTop = y; // rebuilding the list must not move the page
  if (held) $('hero').querySelector('[role=option][tabindex="0"]')?.focus({ preventScroll: true });
  if (flight) hide(true); else slide(before);
}
document.fonts?.ready.then(() => { if (ready) draw(true); }); document.fonts?.addEventListener?.('loadingdone', () => { if (ready) draw(true); });
for (const m of [tight, slim]) m.addEventListener('change', () => { drawer(false); if (ready) draw(true); });

/* ---------- Sheets grow out of whatever was pressed, and on a phone can be pulled down to dismiss ---------- */
let press = [0, 0];
addEventListener('pointerdown', e => { press = [e.clientX, e.clientY]; }, true);
addEventListener('keydown', () => { press = [innerWidth / 2, innerHeight / 2]; }, true);
function sheet(d) {
  d.showModal(); const c = (v, n) => Math.max(-n, Math.min(n * 2, v)) + 'px';
  d.style.transformOrigin = c(press[0] - d.offsetLeft, d.offsetWidth) + ' ' + c(press[1] - d.offsetTop, d.offsetHeight);
}
for (const d of document.querySelectorAll('dialog')) pullDown(d, {
  can: e => tight.matches && e.clientY - d.getBoundingClientRect().top < 72 && !e.target.closest('input,button'), away: () => d.close(),
});
$('toast').dataset.tx = '-50%'; pullDown($('toast'), { can: e => !e.target.closest('button'), away: () => { $('toast').hidden = true; } });

/* ---------- One dialog, showing only the fields a task needs ---------- */
let draft = null;
function ask({ head, text = '', button, fields, v = {}, done, kind }) {
  draft = kind || null; $('dT').textContent = head; $('dS').textContent = button; $('dE').hidden = true; $('dP').textContent = text; $('dP').hidden = !text;
  for (const l of $('form').querySelectorAll('[data-f]')) l.hidden = !fields.includes(l.dataset.f);
  $('fU').value = v.u || ''; $('fT').value = v.t || ''; $('fF').value = v.f || ''; $('fG').value = v.g || '';
  $('form').onsubmit = async e => {
    e.preventDefault(); $('dS').disabled = true;
    try { await done({ u: $('fU').value, t: $('fT').value.trim(), f: pathOf($('fF').value), g: tagsOf($('fG').value) }); $('dlg').close(); }
    catch (x) { $('dE').textContent = why(x); $('dE').hidden = false; } finally { $('dS').disabled = false; }
  };
  if (!$('dlg').open) sheet($('dlg'));
  [...$('form').querySelectorAll('label:not([hidden])>input')].find(i => !i.value)?.focus();
}
$('dX').onclick = () => $('dlg').close(); $('dlg').onclose = () => draft = null;
const need = s => { const u = link(s); if (!u) throw new Error('Enter a web address, such as example.com/page'); return u; };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const nameFor = u => host(u) + new URL(u).pathname.replace(/\/$/, '');
function edit(i, v, head = 'Edit link') {
  ask({ head, button: 'Save changes', fields: ['u', 't', 'f', 'g'], v: v || { ...i, g: i.g.join(', ') }, kind: { id: i.id }, async done(n) {
    const u = n.u.trim() === i.u ? i.u : need(n.u); await change({ [i.id]: { u, t: n.t || nameFor(u), f: n.f, g: n.g, a: i.a } }, 'Saved changes'); } });
}
function add(v = {}) {
  const old = v.u && !v.back && items.find(i => i.key === same(v.u));
  if (old) return edit(old, null, 'You already saved this page');
  ask({ head: 'Add link', button: 'Save link', fields: ['u', 't', 'f', 'g'], v: { f: view.k === 'f' ? view.v : '', g: view.k === 'g' ? view.v : view.k === 'fav' ? FAVORITE : '', ...v }, kind: { add: 1 }, async done(n) {
    const u = need(n.u); if (items.some(i => i.key === same(u))) throw new Error('You already saved this page.');
    await change({ [newId()]: { u, t: n.t || nameFor(u), f: n.f, g: n.g, a: Date.now() } }, 'Saved to ' + title(n.f)); } });
}
$('add').onclick = () => add();
addEventListener('paste', e => { if (e.target.closest?.('input,dialog') || document.querySelector('dialog[open]')) return; const s = e.clipboardData.getData('text').trim(); if (/^https?:\/\/\S+$/i.test(s) && ready) add({ u: s }); });

/* ---------- Collections and groups of links ---------- */
let editing;
function customize(name) { // null makes a new collection
  const fresh = name === null, start = unpack(fresh ? Object.values(newCovers([' '], covers))[0] : coverOf(name)); editing = { ...start };
  $('cT').textContent = fresh ? 'New collection' : name ? 'Rename or customize' : 'Customize cover'; $('cS').textContent = fresh ? 'Create collection' : 'Save changes'; $('cNL').hidden = name === ''; $('cN').value = name || ''; $('cE').hidden = true;
  const now = () => fresh || name ? $('cN').value.trim() : '', show = () => {
    const t = now() || (name === '' ? 'Loose pages' : 'Untitled'); $('cP').replaceChildren(bookEl({ name: now(), title: t, line: many(fresh ? 0 : within(name).length, 'link'), cover: pack(editing) }), el('p', {}, cloth(icon(drawing(now(), pack(editing))), editing.cloth), el('span', { textContent: t })));
    for (const r of $('cD').querySelectorAll('.book')) cloth(r, editing.cloth);
  };
  const opts = (box, key, list) => $(box).replaceChildren(...list.map(([value, label, look]) => { const r = el('input', { type: 'radio', name: key, value, checked: editing[key] === value, ariaLabel: label, onchange: () => { editing[key] = value; show(); } }); return el('label', { title: label }, r, look); }));
  opts('cC', 'cloth', CLOTHS.map((c, n) => [n, c, cloth(el('span', { className: 'swatch' }), n)]));
  opts('cD', 'design', DESIGNS.map(([d], n) => [n, d, bookEl({ name: '', title: '', line: '', cover: pack({ cloth: editing.cloth, design: n, icon: -1 }), size: 'tiny' })]));
  opts('cI', 'icon', [[-1, 'Match the name', el('span', { textContent: 'Auto' })], ...ICONS.map(([l, , d], n) => [n, l, icon(d)])]);
  $('cN').oninput = show; show();
  $('covF').onsubmit = async e => {
    e.preventDefault(); $('cS').disabled = true;
    try {
      const to = now(); if (!ready) throw new Error('Your links haven’t loaded yet. Try again in a moment.');
      if (name !== '' && (!to || to.includes('/'))) throw new Error('Enter a name without a slash.');
      if (to !== name && books(items, made).some(b => b.name === to)) throw new Error('You already have a collection with that name.');
      const c = pack(editing); if (fresh || to !== name || c !== coverOf(name)) { covers = { ...covers, [to || '-']: c }; await store.covers({ [to || '-']: c }); }
      if (fresh) { made = [...made, to]; await store.made({ [to]: true }); sel = to; memo('sel', to); toast('Created ' + to); }
      else if (to !== name) {
        if (sel === name) { sel = to; memo('sel', to); } await shift(name, to, 'Renamed to ' + to);
      }
      $('cov').close(); draw(true);
    } catch (x) { $('cE').textContent = why(x); $('cE').hidden = false; } finally { $('cS').disabled = false; }
  };
  sheet($('cov')); if (fresh) $('cN').focus(); else $('cC').querySelector(':checked')?.focus();
}
$('cX').onclick = () => $('cov').close();
function removeBook(name) {
  const l = within(name), gone = made.filter(m => inside(m, name)), was = gone.length, flags = on => store.made(Object.fromEntries(gone.map(m => [m, on]))), what = name.includes(' / ') ? 'chapter' : 'collection';
  ask({ head: `Delete ${title(name)}?`, text: l.length ? `Its ${many(l.length, 'bookmark')} will be deleted too. You can undo this for a few seconds afterwards.` : 'It has no bookmarks.', button: 'Delete ' + what, fields: [], async done() {
    const c = {}; for (const i of l) c[i.id] = null; const back = was ? () => flags(true) : null;
    if (l.length) await change(c, `Deleted ${title(name)} and ${many(l.length, 'bookmark')}`, back); if (was) { await flags(null); if (!l.length) toast('Deleted ' + title(name), () => act(back)); }
    draw(true); } });
}
async function shift(from, to, msg) { // moves everything under one path to another, with undo
  const { links, names, back } = repath(items, made, from, to), some = Object.keys(names).length;
  if (view.k === 'f' && inside(view.v, from)) view = { k: 'f', v: to + view.v.slice(from.length) };
  if (some) { made = [...made.filter(m => names[m] !== null), ...Object.keys(names).filter(m => names[m])]; await store.made(names); }
  if (Object.keys(links).length) await change(links, msg, some ? () => store.made(back) : null); else { toast(msg); draw(true); }
}
function chapterName(raw, parent, now) {
  if (!raw || raw.includes('/')) throw new Error('Enter a name without a slash.');
  const path = parent + ' / ' + raw; if (path !== now && chapters(items, parent, made).some(c => c.path === path)) throw new Error('There’s already a chapter with that name.');
  return path;
}
const newChapter = parent => ask({ head: 'New chapter in ' + title(parent), button: 'Create chapter', fields: ['t'], async done(n) {
  const path = chapterName(n.t, parent); made = [...made, path]; await store.made({ [path]: true }); toast('Created ' + n.t); draw(true); } });
const renameChapter = path => ask({ head: 'Rename chapter', button: 'Rename', fields: ['t'], v: { t: title(path) }, async done(n) {
  const to = chapterName(n.t, parentOf(path), path); if (to !== path) await shift(path, to, 'Renamed to ' + n.t); } });
const chosen = () => items.filter(i => pick.has(i.id));
async function drop(l) { const c = {}; for (const i of l) c[i.id] = null; await change(c, 'Deleted ' + many(l.length, 'link')); for (const i of l) pick.delete(i.id); draw(true); }
async function moveTo(l, f) { const c = {}; for (const i of l) if (i.f !== f) c[i.id] = { ...bare(i), f }; const n = Object.keys(c).length; if (n) await change(c, `Moved ${many(n, 'link')} to ${title(f)}`); pick.clear(); draw(true); }
$('bNone').onclick = () => { pick.clear(); draw(true); };
$('bAll').onclick = () => { for (const i of shown) pick.add(i.id); draw(true); };
$('bDel').onclick = () => act(() => drop(chosen()));
$('bMove').onclick = () => ask({ head: 'Move ' + many(pick.size, 'link'), button: 'Move', fields: ['f'], done: n => moveTo(chosen(), n.f) });
$('bTag').onclick = () => ask({ head: 'Tag ' + many(pick.size, 'link'), button: 'Add tags', fields: ['g'], async done(n) {
  if (!n.g.length) throw new Error('Enter at least one tag.');
  const c = {}, k = pick.size; for (const i of chosen()) c[i.id] = { ...bare(i), g: [...new Set([...i.g, ...n.g])] };
  await change(c, 'Tagged ' + many(k, 'link')); pick.clear(); draw(true); } });
$('dedupe').onclick = () => act(async () => { const { changes, n } = dedupe(items); await change(changes, 'Deleted ' + many(n, 'extra copy', 'extra copies')); });

/* ---------- Picking links up: onto a book, or onto a collection in the sidebar ---------- */
const hooks = {
  ids: r => pick.has(r.dataset.id) ? [...pick] : [r.dataset.id],
  card(r, n) {
    const i = items.find(x => x.id === r.dataset.id), c = el('div', {}, tile(i), el('b', { textContent: i.t }));
    if (n > 1) c.append(el('em', { textContent: n.toLocaleString() })); c.setAttribute('aria-hidden', 'true'); return c;
  },
  shelf() {
    const m = $('main').getBoundingClientRect(), s = $('side').getBoundingClientRect(), mid = n => { const r = n.getBoundingClientRect(); return r.top + r.height / 2; };
    return [...[...$('hero').querySelectorAll('[role=option],.chap')].filter(n => mid(n) > m.top && mid(n) < m.bottom), ...s.right > 40 ? [...$('side').querySelectorAll('.drops')].filter(n => mid(n) > s.top && mid(n) < s.bottom) : []].map(n => ({ el: n, name: n.dataset.name }));
  },
  dock() { // no books in sight, so bring them to the hand
    if (hooks.shelf().length) return null;
    const all = books(items, made); if (!all.some(b => !b.name)) all.push({ name: '', n: 0, last: 0 });
    const list = all.filter(b => !(view.k === 'f' && b.name === view.v && !chaptersOf(view.v).length)); if (!list.length) return null;
    const d = el('div', { className: 'dock' }, el('div', {}, ...list.map(b => book(b, 'small')))); d.setAttribute('aria-hidden', 'true'); return d;
  },
  drop: (ids, name) => act(() => moveTo(items.filter(i => ids.includes(i.id)), name)),
  remove: r => { const i = items.find(x => x.id === r.dataset.id); if (i) act(() => drop([i])); },
};
gestures($('list'), hooks); gestures($('insp'), { ...hooks, swipe: false });

/* ---------- Menus ---------- */
const imported = () => $('file').click();
$('menuB').onclick = e => openMenu([
  { label: 'New collection…', run: () => customize(null) }, null,
  { label: 'Import bookmarks…', run: imported }, ...items.length ? [{ label: 'Export bookmarks…', run: () => exportAll() }] : [], null,
  { label: 'Save from a browser…', run: () => help() },
  ...native && !quick ? [{ label: 'Quick save…', run: () => app.quickSetup() }] : [],
], e.currentTarget, 'More');
const help = () => { $('copied').textContent = ''; sheet($('help')); };
addEventListener('contextmenu', e => {
  if (e.target.closest('input,dialog,.menu') || document.documentElement.classList.contains('dragging')) return;
  const r = e.target.closest('.row'), b = e.target.closest('#hero [role=option],#hero .chap,.about .book,#side .drops,#insp .who');
  if (r) { if (matchMedia('(hover:none)').matches) return; const i = items.find(x => x.id === r.dataset.id); if (i) { e.preventDefault(); linkMenu(i, e); } }
  else if (b) { e.preventDefault(); const name = b.dataset.name ?? $('insp').dataset.name; if (view.k === 'home' && !tight.matches) select(name); bookMenu(name, e); }
});
$('file').onchange = () => act(async () => {
  const f = $('file').files[0]; if (!f) return;
  const text = await f.text(); $('file').value = ''; await importHtml(text);
});
async function importHtml(text) {
  const doc = new DOMParser().parseFromString(text, 'text/html');
  const rows = [...doc.querySelectorAll('dl a[href]')].map(a => {
    const path = []; for (let d = a.closest('dl'); d; d = d.parentElement?.closest('dl')) { const h = d.previousElementSibling; if (h?.tagName === 'H3') path.unshift(h.textContent); }
    return { u: a.getAttribute('href'), t: a.textContent.trim(), path, tags: a.getAttribute('tags') || '', added: +a.getAttribute('add_date') || 0 };
  });
  if (!rows.length) throw new Error('No bookmarks were found in that file.');
  const { changes, n, skipped } = planImport(rows, items);
  if (!n) return toast('Nothing new to import');
  toast('Importing ' + many(n, 'link'));
  await change(changes, 'Imported ' + many(n, 'link') + (skipped ? `, skipped ${skipped.toLocaleString()}` : '')); go({ k: 'home' });
}
async function exportAll(l = items, name = '') {
  if (!l.length) return toast('There’s nothing to export yet');
  const d = new Date(), p = n => String(n).padStart(2, '0');
  try { if (await bridge.exportFile(`${name.replace(/[^\p{L}\p{N} -]/gu, '').trim() || 'bookmarks'}-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.html`, exportHtml(l))) toast('Exported ' + many(l.length, 'link')); } catch (e) { toast('The file wasn’t saved. ' + why(e)); }
}

/* ---------- Bookmarks bar button: opens betterbookmarks://add/<hex>. You confirm before it saves. ---------- */
const code = `javascript:void(()=>{const s=location.href+"\\n"+document.title.slice(0,150);location.href="betterbookmarks://add/"+[...new TextEncoder().encode(s)].map(b=>b.toString(16).padStart(2,"0")).join(""))})()`;
$('mark').href = code; $('mark').onclick = e => { e.preventDefault(); $('copied').textContent = 'Drag it to your bookmarks bar, or copy its code.'; };
$('hX').onclick = () => $('help').close();
$('copy').onclick = async () => { try { await bridge.copy(code); $('copied').textContent = 'Copied'; } catch { $('copied').textContent = 'Copying was blocked. Drag the button instead.'; } };
let waiting = null;
function incoming(hex) {
  const m = /^((?:[0-9a-f]{2})+)$/i.exec(hex); if (!m) return;
  const [u, ...t] = new TextDecoder().decode(Uint8Array.from(m[1].match(/../g), h => parseInt(h, 16))).split('\n');
  if (!link(u)) return; waiting = { u, t: t.join(' ').trim() }; arrive();
}
function arrive() { if (waiting && ready) { const w = waiting; waiting = null; $('help').close(); add(w); } }

/* ---------- Controls ---------- */
$('back').onclick = () => { if (query()) { $('q').value = ''; draw(); $('main').scrollTop = 0; } else up(); };
for (const [b, m] of [['bCards', 'cards'], ['bRows', 'rows']]) $(b).onclick = () => { look = m; memo('look', m); draw(true); $('main').scrollTop = 0; };
function visited(id) { if (!id) return; delete opened[id]; opened[id] = Date.now(); const all = Object.entries(opened); if (all.length > 400) opened = Object.fromEntries(all.slice(-400)); memo('opened', JSON.stringify(opened)); }
addEventListener('click', e => { const a = e.target.closest?.('main a[href],#insp a[href]'); if (a && !e.defaultPrevented) visited(a.closest('[data-id]')?.dataset.id); });
$('q').oninput = () => { pick.clear(); land(); draw(); $('main').scrollTop = 0; };
$('sort').value = memo('sort') || 'new'; if (!$('sort').value) $('sort').value = 'new';
$('sort').onchange = () => { memo('sort', $('sort').value); draw(); };
$('viewAll').onclick = () => go({ k: 'new' });
$('sAll').onclick = () => { everywhere = true; draw(); }; $('sHere').onclick = () => { everywhere = false; draw(); };
for (const [b, m] of [['mShelf', 'shelf'], ['mRows', 'rows']]) $(b).onclick = () => { mode = m; memo('mode', m); draw(true); };
$('main').addEventListener('scroll', () => land(), { passive: true }); addEventListener('resize', () => land());
$('qK').hidden = !mac;
const search = () => { $('q').focus(); $('q').select(); };
function steer(e, list, across) { // arrows move the selection by place, so rows of any width work
  const n = list.indexOf(document.activeElement); if (n < 0) return false; let to = { Home: 0, End: list.length - 1, ArrowRight: across ? n + 1 : n, ArrowLeft: across ? n - 1 : n }[e.key];
  if (/^Arrow(Up|Down)$/.test(e.key)) {
    if (!across) to = n + (e.key === 'ArrowDown' ? 1 : -1);
    else { const r = list.map(b => b.getBoundingClientRect()), me = r[n], s = e.key === 'ArrowDown' ? 1 : -1, near = r.map((b, i) => [Math.abs(b.top - me.top) * 4 + Math.abs(b.left - me.left), i, (b.top - me.top) * s]).filter(b => b[2] > 20).sort((a, b) => a[0] - b[0])[0]; to = near ? near[1] : n; }
  }
  if (to === undefined) return false; e.preventDefault(); return list[Math.max(0, Math.min(list.length - 1, to))];
}
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return;
  const q = $('q'), typing = e.target.matches?.('input:not([type=checkbox]),select'), cmd = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
  if (cmd && (k === 'k' || k === 'f') && !e.shiftKey && !e.altKey) { e.preventDefault(); return search(); }
  const r = e.target.closest?.('.row'), i = r && items.find(x => x.id === r.dataset.id), b = e.target.closest?.('#hero [role=option]');
  if (cmd && k === 'backspace' && !typing) { if (i) { e.preventDefault(); act(() => drop([i])); } else if (b?.dataset.name) { e.preventDefault(); removeBook(b.dataset.name); } return; }
  if (cmd || e.altKey) return;
  if (e.key === '/' && !typing) { e.preventDefault(); return search(); }
  if (e.key === 'Escape') { if ($('win').classList.contains('drawer')) drawer(false); else if (q.value) { q.value = ''; draw(); } else if (pick.size) $('bNone').click(); else if (view.k !== 'home') up(); return; }
  if (e.key === 'Enter' && e.target === q) return $('list').querySelector('a.name')?.click();
  if (b) { if (e.key === 'Enter') { e.preventDefault(); return open(b.dataset.name); } const to = steer(e, [...$('hero').querySelectorAll('[role=option]')], !b.matches('.line')); if (to) select(to.dataset.name, true); return; }
  if (e.target.closest?.('#side')) { const to = steer(e, [...$('side').querySelectorAll('.nav')], false); if (to) to.focus(); return; }
  if (r && $('list').matches('.cards') && $('list').contains(r)) { // cards: arrows go by place
    const a = r.querySelector('a'), to = document.activeElement === a && steer(e, [...$('list').querySelectorAll('a.name')], true);
    if (to) { if (to === a && e.key === 'ArrowUp') q.focus(); else { to.focus(); to.closest('.row').scrollIntoView({ block: 'nearest' }); } } if (to || document.activeElement === a) return;
  }
  if (!/^Arrow(Down|Up)$/.test(e.key) || typing && e.target !== q) return;
  const l = [...document.querySelectorAll(e.target.closest?.('#insp') ? '#insp a' : '#list a.name')], at = l.indexOf(r?.querySelector('a')); if (at < 0 && e.target !== q) return;
  e.preventDefault(); if (e.key === 'ArrowUp' && at <= 0) return q.focus();
  const n = l[at + (e.key === 'ArrowDown' ? 1 : -1)]; n?.focus(); n?.scrollIntoView({ block: 'nearest' });
});

/* ---------- The Mac app: its menus call these, and it hears back when things change ---------- */
let quick = false, told = '';
const recent = n => items.filter(i => /^https?:/i.test(i.u)).sort((a, b) => b.a - a.a).slice(0, n);
function tell() { // keeps the menu bar's list current, only when it differs
  const l = recent(8).map(i => ({ t: i.t.slice(0, 60), u: i.u })), k = JSON.stringify(l);
  if (k !== told) { told = k; bridge.tell('recent', { links: l }); }
}
window.app = {
  add: () => add(), search, home: () => go({ k: 'home' }), go: k => go({ k }), panel: toggle, make: () => customize(null), mode: m => $(view.k !== 'f' ? m : m === 'mShelf' ? 'bCards' : 'bRows').click(), toast,
  import: imported, importHtml: text => act(() => importHtml(text)), export: () => exportAll(), help: () => help(), incoming,
  quickSetup: () => { $('qE').hidden = true; sheet($('qs')); }, quickIs: on => { quick = on; },
  async quickSave(u, t) { // false if it was saved before
    if (!ready) throw new Error('Your library isn’t open.');
    const url = need(u); if (items.some(i => i.key === same(url))) return false;
    await change({ [newId()]: { u: url, t: (t || nameFor(url)).slice(0, 500), f: '', g: [], a: Date.now() } }, 'Saved to Loose pages'); return true;
  },
};
$('qX').onclick = () => $('qs').close();
$('qY').onclick = async () => { $('qY').disabled = true; try { quick = await bridge.quickSave(true); $('qs').close(); toast('Press ⌥⇧S in your browser to save a page'); } catch (e) { $('qE').textContent = why(e); $('qE').hidden = false; } finally { $('qY').disabled = false; } };
if (native) {
  document.documentElement.classList.add('app');
  $('top').addEventListener('mousedown', e => { if (e.button || e.target.closest('button,label,.seg')) return; bridge.tell(e.detail === 2 ? 'zoom' : 'drag'); });
  addEventListener('contextmenu', e => { if (!e.target.closest('input')) e.preventDefault(); });
}

/* ---------- Start ---------- */
const note = s => { $('note').textContent = s; $('note').hidden = !s; };
async function start() {
  draw();
  const show = d => { items = readLinks(d.links); covers = d.covers; made = Object.keys(d.made); const ids = new Set(items.map(i => i.id)); for (const p of pick) if (!ids.has(p)) pick.delete(p); if (ready) draw(true); };
  try { const d = parse(await bridge.load()); store = makeStore(d, bridge.save, show); show(d); ready = true; note(''); draw(true); arrive(); }
  catch (e) { note('Your library can’t be opened, so nothing will be changed. ' + why(e)); }
  bridge.tell('ready');
}
start();
