import { FAVORITE, link, same, tagsOf, pathOf, inside, bare, readLinks, groups, dedupe, find, books, chapters, sites, repath, planImport, exportHtml, newCovers, host } from './core.js';
import { makeStore, parse } from './store.js';
import { host as bridge, native } from './host.js';
import { still } from './motion.js';
import { gestures, pullDown, toggleRow } from './gestures.js';
import { ICONS, UI, icon } from './icons.js';
import { COLORS, badge, drawing, lookOf as readLook, pack, tint, unpack } from './look.js';
import { openMenu, closeMenu } from './menu.js';

const $ = i => document.getElementById(i);
const el = (t, p = {}, ...k) => { const n = Object.assign(document.createElement(t), p); n.append(...k); return n; };
const many = (n, w, p = w + 's') => n.toLocaleString() + ' ' + (n === 1 ? w : p);
const mac = /Mac|iP(hone|ad)/.test(navigator.platform), tight = matchMedia('(max-width:760px)'), slim = matchMedia('(max-width:900px)');
const PAGE = 120;
const memo = (k, v) => { try { if (v === undefined) return localStorage[k]; localStorage[k] = v; } catch {} };
const kept = (k, or) => { try { return JSON.parse(memo(k)) ?? or; } catch { return or; } };
let store = null, ready = false, items = [], looks = {}, made = [];
let view = { k: 'all' }, everywhere = true, shown = [], drawn = 0, last = null, keep = new Set();
let layout = ['list', 'cards', 'headlines'].includes(memo('layout')) ? memo('layout') : 'list', pictures = memo('pictures') !== '0', opened = kept('opened', {});
const pick = new Set(), openRows = new Set(kept('openRows', []));
const rootOf = path => path.split(' / ')[0], leaf = path => path.split(' / ').pop(), parentOf = path => path.split(' / ').slice(0, -1).join(' / ');
const title = path => leaf(path || '') || 'Unsorted';
const within = name => items.filter(i => name ? inside(i.f, name) : !i.f);
const lookOf = path => readLook(rootOf(path), looks), faved = i => i.g.includes(FAVORITE), webby = i => /^https?:/i.test(i.u);
for (const n of document.querySelectorAll('[data-ui]')) n.prepend(icon(UI[n.dataset.ui]));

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
  const fresh = [...new Set(Object.values(c).filter(Boolean).sort((a, b) => b.a - a.a).map(v => v.f.split(' / ')[0]))].filter(n => !((n || '-') in looks));
  if (fresh.length) { const add = newCovers(fresh, looks); looks = { ...looks, ...add }; await store.covers(add); }
  return store.save(c, items);
}
async function change(c, msg, also) { const back = await save(c); toast(msg, () => act(async () => { await also?.(); await save(back); toast('Undone'); })); }
$('undo').onclick = () => { const f = undoFn; undoFn = null; $('toast').hidden = true; f?.(); };

/* ---------- What to show ---------- */
const query = () => $('q').value.trim();
const scoped = () => view.k === 'f' && !everywhere;
function choose() {
  const q = query(); let l = items;
  if (q) l = find(scoped() ? within(view.v) : l, q);
  else if (view.k === 'f') l = within(view.v);
  else if (view.k === 'g') l = l.filter(i => i.g.includes(view.v));
  else if (view.k === 'fav') l = l.filter(faved);
  else if (view.k === 'd') return groups(items).flat();
  if (view.s) l = l.filter(i => i.h === view.s);
  if (q) return l;
  const by = { new: (a, b) => b.a - a.a, old: (a, b) => a.a - b.a, name: (a, b) => a.t.localeCompare(b.t), site: (a, b) => a.h.localeCompare(b.h) || a.t.localeCompare(b.t), seen: (a, b) => (opened[b.id] || 0) - (opened[a.id] || 0) || b.a - a.a };
  return [...l].sort(by[$('sort').value]);
}
function label(i) { // the heading a link sits under: a month this year, otherwise its year
  if (query()) return null; if (view.k === 'd') return i.key;
  if (layout === 'cards' || !/new|old/.test($('sort').value)) return null; if (!i.a) return 'No date';
  const d = new Date(i.a), y = d.getFullYear(); return y === new Date().getFullYear() ? d.toLocaleDateString(undefined, { month: 'long' }) : String(y);
}
function ago(t) {
  if (!t) return ''; const m = Math.max(0, (Date.now() - t) / 60000), d = new Date(t);
  if (m < 1) return 'Just now'; if (m < 60) return (m | 0) + 'm ago'; if (m < 1440) return (m / 60 | 0) + 'h ago'; if (m < 10080) return (m / 1440 | 0) + 'd ago';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });
}

/* ---------- Moving around ---------- */
const spots = new Map(), here = v => v.k + '\n' + (v.v ?? ''); // where each page was scrolled to
function unfold(path) { for (let p = path; p; p = parentOf(p)) openRows.add(p); memo('openRows', JSON.stringify([...openRows])); }
function fold(path) { openRows.has(path) ? openRows.delete(path) : openRows.add(path); memo('openRows', JSON.stringify([...openRows])); sidebar(); }
function go(v, y = 0) {
  if (!query()) spots.set(here(view), $('main').scrollTop);
  if (v.k === 'f' && v.v.includes(' / ')) unfold(parentOf(v.v));
  view = v; $('q').value = ''; everywhere = v.k !== 'f'; pick.clear(); drawer(false); draw(); $('main').scrollTop = y;
  navs.find(b => b.getAttribute('aria-current') === 'page')?.scrollIntoView({ block: 'nearest' });
}
function up() { // one step out: from one site, to the collection around this one, to everything
  const v = view.s ? { ...view, s: undefined } : view.k === 'f' && view.v.includes(' / ') ? { k: 'f', v: parentOf(view.v) } : { k: 'all' };
  go(v, spots.get(here(v)) || 0);
}

/* When links change places they slide from where they were. Additive, so a second change blends in. */
const SPRING = getComputedStyle(document.documentElement).getPropertyValue('--spring').trim();
const places = () => { const m = new Map(); if (!still()) for (const n of document.querySelectorAll('#list>.row')) { const r = n.getBoundingClientRect(); if (r.bottom > -200 && r.top < innerHeight + 200) m.set(n.dataset.id, r); } return m; };
function slide(before) {
  if (!before.size) return;
  for (const n of document.querySelectorAll('#list>.row')) {
    const r = n.getBoundingClientRect(); if (r.top > innerHeight + 200) continue;
    const b = before.get(n.dataset.id); if (!b) { n.animate({ opacity: [0, 1] }, 180); continue; }
    const x = b.left - r.left, y = b.top - r.top;
    if (Math.abs(x) > 1 || Math.abs(y) > 1) n.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], { duration: 400, easing: SPRING, composite: 'add' });
  }
}

/* ---------- Menus for a collection and a link ---------- */
function openAll(l) {
  const run = () => { for (const i of l) { window.open(i.u, '_blank', 'noopener'); visited(i.id); } };
  if (l.length > 10) ask({ head: `Open ${l.length} pages?`, text: 'Each one opens in its own browser tab.', button: 'Open all', fields: [], async done() { run(); } }); else run();
}
function bookMenu(name, at) {
  const l = within(name), web = l.filter(webby), inner = name.includes(' / ');
  openMenu([
    view.k === 'f' && view.v === name ? undefined : { label: 'Open', keys: '↩', run: () => go({ k: 'f', v: name }) },
    web.length > 1 && web.length <= 30 ? { label: `Open all ${web.length} links`, run: () => openAll(web) } : undefined,
    { label: 'Add link here…', run: () => add({ f: name, back: 0 }) }, ...name ? [{ label: 'New collection inside…', run: () => newInside(name) }, null,
      inner ? { label: 'Rename…', run: () => renameInside(name) } : { label: 'Rename or change icon…', run: () => customize(name) }] : [],
    l.length ? { label: 'Export…', run: () => exportAll(l, title(name)) } : undefined,
    inner ? { label: 'Remove, keep its links', run: () => act(() => shift(name, parentOf(name), `Removed ${title(name)}. Its links are in ${title(parentOf(name))}`)) } : undefined,
    ...name ? [null, { label: 'Delete…', danger: true, run: () => removeBook(name) }] : [],
  ].filter(i => i !== undefined), at, title(name));
}
function linkMenu(i, at) {
  openMenu([
    ...webby(i) ? [{ label: 'Open link', href: i.u, run: () => visited(i.id) }] : [],
    { label: 'Copy address', run: () => bridge.copy(i.u).then(() => toast('Copied the address'), () => toast('Copying was blocked. Edit the link to see its address.')) },
    { label: faved(i) ? 'Remove from Favorites' : 'Add to Favorites', run: () => favorite(i) }, null,
    { label: 'Edit…', run: () => edit(i) }, { label: 'Move to collection…', run: () => ask({ head: 'Move link', button: 'Move', fields: ['f'], v: { f: i.f }, done: n => moveTo([i], n.f) }) },
    view.k === 'f' && i.f === view.v && !query() ? undefined : { label: 'Show in ' + title(i.f), run: () => go({ k: 'f', v: i.f }) },
    { label: pick.has(i.id) ? 'Deselect' : 'Select', run: () => { pick.has(i.id) ? pick.delete(i.id) : pick.add(i.id); draw(true); } }, null,
    { label: 'Delete', danger: true, run: () => act(() => drop([i])) },
  ].filter(i => i !== undefined), at, i.t);
}
const favorite = i => act(() => change({ [i.id]: { ...bare(i), g: faved(i) ? i.g.filter(g => g !== FAVORITE) : [...i.g, FAVORITE] } }, faved(i) ? 'Removed from Favorites' : 'Added to Favorites'));

/* ---------- Sidebar: collections are a tree, and each one takes dropped links ---------- */
const navs = [];
function nav(now, label, mark, n, run) {
  const b = el('button', { className: 'nav', onclick: run }, mark, el('span', { className: 'nm', textContent: label })); if (n) b.append(el('em', { textContent: n.toLocaleString() }));
  b.dataset.nav = now; navs.push(b); return b;
}
function branch(path, list, depth) {
  const l = list ?? within(path), sub = chapters(l, path, made), on = openRows.has(path), look = lookOf(path);
  const mark = depth ? tint(el('span', { className: 'badge plain' }, icon(UI.all)), look) : badge(path, look);
  const b = nav('f ' + path, title(path), mark, l.length, () => go({ k: 'f', v: path })); b.classList.add('drops'); b.dataset.name = path; b.style.setProperty('--d', depth);
  if (sub.length) { b.setAttribute('aria-expanded', on); b.prepend(el('span', { className: 'tw', onclick: e => { e.stopPropagation(); fold(path); } }, icon(UI.twist))); b.ondblclick = e => { if (!e.target.closest('.tw')) fold(path); }; }
  return [b, ...on ? sub.flatMap(c => branch(c.path, c.items, depth + 1)) : []];
}
function sidebar() {
  const at = document.activeElement?.dataset?.nav, y = $('side').scrollTop, tags = new Map(), extra = groups(items).reduce((n, g) => n + g.length - 1, 0); navs.length = 0;
  for (const i of items) for (const g of i.g) if (g !== FAVORITE) tags.set(g, (tags.get(g) || 0) + 1);
  const list = books(items, made).filter(b => b.name).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })), top = [...tags].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 30);
  const plain = d => el('span', { className: 'badge plain' }, icon(d)), loose = nav('f ', 'Unsorted', plain(UI.inbox), within('').length, () => go({ k: 'f', v: '' })); loose.classList.add('drops'); loose.dataset.name = '';
  $('side').replaceChildren(
    nav('all', 'All bookmarks', plain(UI.mark), items.length, () => go({ k: 'all' })), loose, nav('fav', 'Favorites', plain(UI.star), items.filter(faved).length, () => go({ k: 'fav' })),
    ...extra ? [nav('d', 'Duplicates', plain(UI.copies), extra, () => go({ k: 'd' }))] : [],
    el('div', { className: 'sec' }, el('h3', { textContent: 'Collections' }), el('button', { className: 'flat', ariaLabel: 'New collection', title: 'New collection', onclick: () => customize(null) }, icon(UI.plus))),
    ...list.flatMap(b => branch(b.name, null, 0)),
    ...top.length ? [el('div', { className: 'sec' }, el('h3', { textContent: 'Tags' })), ...top.map(([g, n]) => nav('g ' + g, g, plain(UI.tag), n, () => go({ k: 'g', v: g })))] : []);
  $('side').scrollTop = y; const now = view.k === 'f' || view.k === 'g' ? view.k + ' ' + view.v : view.k;
  for (const b of navs) b.setAttribute('aria-current', b.dataset.nav === now ? 'page' : 'false');
  if (at !== undefined) navs.find(b => b.dataset.nav === at)?.focus({ preventScroll: true });
}
function drawer(on) { $('win').classList.toggle('drawer', on); }
function toggle() {
  if (slim.matches) return drawer(!$('win').classList.contains('drawer'));
  const before = places(); $('win').classList.toggle('side'); memo('side', $('win').classList.contains('side') ? '1' : '0'); slide(before);
}
$('sideB').onclick = toggle; $('scrim').onclick = () => drawer(false); $('win').classList.toggle('side', memo('side') !== '0');

/* ---------- Drawing ---------- */
// Addresses on a private network or on this Mac have no picture to fetch, so they show what they are.
const inner = i => !/\.[a-z]/i.test(i.h) || /\.(local|internal|lan|home|corp|intranet|localhost|test)$/i.test(i.h);
function thumb(i, small) {
  const n = el('span', { className: 'thumb' }), blank = () => n.replaceChildren(!webby(i) ? icon(UI.file) : inner(i) ? icon(UI.server) : el('b', { textContent: (i.h.match(/[\p{L}\p{N}]/u)?.[0] || '?').toUpperCase() }));
  n.setAttribute('aria-hidden', 'true'); blank(); if (!native || !pictures || !webby(i) || inner(i)) return n;
  const p = el('img', { alt: '', loading: 'lazy', decoding: 'async', draggable: false }); p.className = 'wait';
  p.onload = () => { const s = p.naturalWidth <= 200 && Math.abs(p.naturalWidth - p.naturalHeight) < 20; p.className = s ? 'ico' : ''; n.replaceChildren(p); }; p.onerror = () => p.remove();
  p.src = 'preview?u=' + encodeURIComponent(i.u) + (small ? '&icon=1' : ''); n.append(p); return n;
}
function row(i) {
  const box = el('input', { type: 'checkbox', checked: pick.has(i.id) }), web = webby(i), fav = faved(i); box.setAttribute('aria-label', 'Select ' + i.t);
  const a = el(web ? 'a' : 'span', { className: 'name', textContent: i.t, title: i.u, ...web && { href: i.u, target: '_blank', rel: 'noopener noreferrer', draggable: false } });
  const col = view.k === 'f' && i.f === view.v ? [] : [tint(el('button', { className: 'col', title: i.f || 'Unsorted', onclick: () => go({ k: 'f', v: i.f }) }, icon(i.f ? UI.all : UI.inbox), el('span', { textContent: title(i.f) })), lookOf(i.f))];
  const tags = i.g.filter(g => g !== FAVORITE).map(g => el('button', { className: 'tg', textContent: '#' + g, onclick: () => go({ k: 'g', v: g }) }));
  const star = el('button', { className: 'flat star', ariaLabel: (fav ? 'Remove from' : 'Add to') + ' Favorites: ' + i.t, title: fav ? 'Remove from Favorites' : 'Add to Favorites', onclick: () => favorite(i) }, icon(UI.star)); star.setAttribute('aria-pressed', fav);
  const r = el('div', { className: 'row' + (box.checked ? ' on' : '') }, thumb(i, layout === 'headlines'), el('span', { className: 'pick' }, icon(UI.check), box),
    el('div', { className: 'txt' }, a, el('div', { className: 'meta' }, ...col, el('span', { className: 'host', textContent: web ? i.h : 'File on a computer' }), ...i.a ? [el('time', { textContent: ago(i.a) })] : [], ...tags, ...view.k === 'd' && keep.has(i.id) ? [el('span', { textContent: 'Oldest copy, will be kept' })] : [])),
    el('div', { className: 'acts' }, star, el('button', { className: 'flat dots', ariaLabel: 'Actions for ' + i.t, onclick: e => matchMedia('(hover:none)').matches ? toggleRow(r) : linkMenu(i, e.currentTarget) }, icon(UI.more))),
    el('div', { className: 'tools' }, el('button', { textContent: 'Edit', onclick: () => edit(i) }), el('button', { textContent: 'Delete', onclick: () => act(() => drop([i])) })));
  r.dataset.id = i.id;
  box.onchange = () => { box.checked ? pick.add(i.id) : pick.delete(i.id); r.classList.toggle('on', box.checked); bulk(); };
  return r;
}
function more(n = PAGE) {
  const f = document.createDocumentFragment();
  for (const i of shown.slice(drawn, drawn + n)) { const g = label(i); if (g !== null && g !== last) f.append(el('h3', { textContent: g })); last = g; f.append(row(i)); }
  drawn = Math.min(shown.length, drawn + n); $('list').append(f);
}
const seen = new IntersectionObserver(e => { if (e[0].isIntersecting && drawn < shown.length) more(); }, { root: $('main'), rootMargin: '900px' }); seen.observe($('more'));
function bulk() { $('bulk').hidden = !pick.size; $('picked').textContent = pick.size.toLocaleString() + ' selected'; $('list').classList.toggle('picking', !!pick.size); }
function heading(q) { // where you are: the collections around this one, then its name
  const names = { all: 'All bookmarks', fav: 'Favorites', d: 'Duplicates', g: '#' + view.v }, at = view.k === 'f' ? view.v.split(' / ') : [];
  $('where').replaceChildren(...q ? [el('h1', { textContent: 'Results' })] : [...view.k === 'f' && view.v ? [badge(at[0], lookOf(view.v))] : [],
    ...at.slice(0, -1).flatMap((n, k) => [el('button', { textContent: n, onclick: () => go({ k: 'f', v: at.slice(0, k + 1).join(' / ') }) }), icon(UI.twist)]), el('h1', { textContent: view.k === 'f' ? title(view.v) : names[view.k] })]);
  $('count').textContent = ready ? shown.length.toLocaleString() : '';
}
const all = () => view.k === 'f' ? within(view.v) : view.k === 'g' ? items.filter(i => i.g.includes(view.v)) : view.k === 'fav' ? items.filter(faved) : items;
function draw(hold) {
  const before = hold ? places() : new Map(), y = $('main').scrollTop, alive = () => within(view.v).length || made.some(m => inside(m, view.v)) || !view.v;
  while (ready && !moving && view.k === 'f' && !alive()) view = view.v.includes(' / ') ? { k: 'f', v: parentOf(view.v) } : { k: 'all' };
  if (ready && view.k === 'g' && !items.some(i => i.g.includes(view.v))) view = { k: 'all' };
  if (view.s && !all().some(i => i.h === view.s)) view = { ...view, s: undefined };
  const q = query(), dup = groups(items); keep = new Set(dup.map(g => g[0].id)); shown = choose();
  const n = hold ? Math.max(PAGE, drawn) : PAGE; drawn = 0; last = null; $('list').replaceChildren(); $('list').className = layout; sidebar(); heading(q);
  $('q').placeholder = view.k === 'f' ? 'Search ' + title(view.v) : 'Search bookmarks'; $('bar').hidden = !ready || !items.length && !made.length;
  $('colB').hidden = view.k !== 'f' || !!q; $('sort').hidden = !!q || view.k === 'd'; $('dedupe').hidden = view.k !== 'd' || !shown.length || !!q;
  $('siteB').hidden = !!q || view.k === 'd' || !sites(all()).length; $('siteB').firstElementChild.textContent = view.s || 'All sites'; $('siteB').classList.toggle('on', !!view.s);
  for (const b of $('looks').children) b.setAttribute('aria-pressed', b.dataset.look === layout);
  $('scope').hidden = !q || view.k !== 'f'; $('sHere').textContent = 'In ' + title(view.v); $('sAll').setAttribute('aria-pressed', everywhere); $('sHere').setAttribute('aria-pressed', !everywhere);
  if (shown.length) more(n);
  else if (ready) {
    const e = el('div', { className: 'empty' }), say = (h, p) => e.append(el('h2', { textContent: h }), el('p', { textContent: p }));
    if (q) { say(scoped() ? 'Nothing in ' + title(view.v) + ' matches' : 'Nothing matches', 'Try fewer words, or part of the site’s address.'); if (scoped()) e.append(el('button', { className: 'main', textContent: 'Search everywhere', onclick: () => $('sAll').click() })); }
    else if (view.k === 'd') say('No duplicates', 'Every page is saved once.');
    else if (view.k === 'fav') say('No favorites yet', 'Select the star beside any link to keep it here.');
    else if (view.k === 'f') { say(view.v ? 'Nothing here yet' : 'Nothing to sort', view.v ? 'Add a link, or drag links onto this collection in the sidebar.' : 'Links you save without choosing a collection wait here.'); if (view.v) e.append(el('button', { className: 'main', textContent: 'Add link', onclick: () => add() })); }
    else { say('Bring in your bookmarks', 'Export them from Chrome, Safari or any browser as an HTML file and import it here. Your folders stay as they are, and pages saved twice are skipped.'); e.append(el('button', { className: 'main', textContent: 'Import bookmarks', onclick: () => $('file').click() }), el('button', { textContent: 'Add one link', onclick: () => add() })); }
    $('list').append(e);
  }
  $('dlF').replaceChildren(...[...new Set([...items.map(i => i.f), ...made].filter(Boolean))].sort().map(f => el('option', { value: f })));
  bulk(); if (ready) tell();
  if (hold && $('main').scrollTop !== y) $('main').scrollTop = y; // rebuilding the list must not move the page
  slide(before);
}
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
  const fresh = name === null, start = unpack(fresh ? Object.values(newCovers([' '], looks))[0] : lookOf(name)); editing = { ...start };
  $('cT').textContent = fresh ? 'New collection' : 'Edit collection'; $('cS').textContent = fresh ? 'Create collection' : 'Save changes'; $('cN').value = name || ''; $('cE').hidden = true;
  const now = () => $('cN').value.trim(), show = () => { $('cP').replaceChildren(badge(now() || ' ', pack(editing)), el('span', { textContent: now() || 'Untitled' })); tint($('cov'), pack(editing)); };
  const opts = (box, key, list) => $(box).replaceChildren(...list.map(([value, label, look]) => { const r = el('input', { type: 'radio', name: key, value, checked: editing[key] === value, ariaLabel: label, onchange: () => { editing[key] = value; show(); } }); return el('label', { title: label }, r, look); }));
  opts('cC', 'color', COLORS.map(([c], n) => [n, c, tint(el('span', { className: 'swatch' }), n)]));
  opts('cI', 'icon', [[-1, 'Match the name', el('span', { textContent: 'Auto' })], ...ICONS.map(([l, , d], n) => [n, l, icon(d)])]);
  $('cN').oninput = show; show();
  $('covF').onsubmit = async e => {
    e.preventDefault(); $('cS').disabled = true;
    try {
      const to = now(); if (!ready) throw new Error('Your links haven’t loaded yet. Try again in a moment.');
      if (!to || to.includes('/')) throw new Error('Enter a name without a slash.');
      if (to !== name && books(items, made).some(b => b.name === to)) throw new Error('You already have a collection with that name.');
      const c = pack(editing); if (fresh || to !== name || c !== lookOf(name)) { looks = { ...looks, [to]: c }; await store.covers({ [to]: c }); }
      if (fresh) { made = [...made, to]; await store.made({ [to]: true }); toast('Created ' + to); }
      else if (to !== name) await shift(name, to, 'Renamed to ' + to);
      $('cov').close(); fresh ? go({ k: 'f', v: to }) : draw(true);
    } catch (x) { $('cE').textContent = why(x); $('cE').hidden = false; } finally { $('cS').disabled = false; }
  };
  sheet($('cov')); if (fresh) $('cN').focus(); else $('cC').querySelector(':checked')?.focus();
}
$('cX').onclick = () => $('cov').close();
function removeBook(name) {
  const l = within(name), gone = made.filter(m => inside(m, name)), flags = on => store.made(Object.fromEntries(gone.map(m => [m, on])));
  ask({ head: `Delete ${title(name)}?`, text: l.length ? `Its ${many(l.length, 'bookmark')} will be deleted too. You can undo this for a few seconds afterwards.` : 'It has no bookmarks.', button: 'Delete collection', fields: [], async done() {
    const c = {}; for (const i of l) c[i.id] = null; const back = gone.length ? () => flags(true) : null;
    if (l.length) await change(c, `Deleted ${title(name)} and ${many(l.length, 'bookmark')}`, back); if (gone.length) { await flags(null); if (!l.length) toast('Deleted ' + title(name), () => act(back)); }
    draw(true); } });
}
let moving = false; // the page follows a collection while its links are on their way
async function shift(from, to, msg) { // moves everything under one path to another, with undo
  const { links, names, back } = repath(items, made, from, to), some = Object.keys(names).length;
  if (view.k === 'f' && inside(view.v, from)) view = { k: 'f', v: to + view.v.slice(from.length) };
  for (const p of [...openRows]) if (inside(p, from)) { openRows.delete(p); openRows.add(to + p.slice(from.length)); }
  moving = true;
  try {
    if (some) { made = [...made.filter(m => names[m] !== null), ...Object.keys(names).filter(m => names[m])]; await store.made(names); }
    if (Object.keys(links).length) await change(links, msg, some ? () => store.made(back) : null); else toast(msg);
  } finally { moving = false; draw(true); }
}
function innerName(raw, parent, now) {
  if (!raw || raw.includes('/')) throw new Error('Enter a name without a slash.');
  const path = parent + ' / ' + raw; if (path !== now && chapters(items, parent, made).some(c => c.path === path)) throw new Error('There’s already a collection with that name here.');
  return path;
}
const newInside = parent => ask({ head: 'New collection in ' + title(parent), button: 'Create collection', fields: ['t'], async done(n) {
  const path = innerName(n.t, parent); made = [...made, path]; await store.made({ [path]: true }); unfold(parent); toast('Created ' + n.t); draw(true); } });
const renameInside = path => ask({ head: 'Rename collection', button: 'Rename', fields: ['t'], v: { t: title(path) }, async done(n) {
  const to = innerName(n.t, parentOf(path), path); if (to !== path) await shift(path, to, 'Renamed to ' + n.t); } });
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

/* ---------- Picking links up and dropping them on a collection ---------- */
gestures($('list'), {
  ids: r => pick.has(r.dataset.id) ? [...pick] : [r.dataset.id], side: $('side'),
  card(r, n) {
    const i = items.find(x => x.id === r.dataset.id), c = el('div', {}, thumb(i, true), el('b', { textContent: i.t }));
    if (n > 1) c.append(el('em', { textContent: n.toLocaleString() })); c.setAttribute('aria-hidden', 'true'); return c;
  },
  show() { // a hidden sidebar comes out while something is being dragged
    const w = $('win').classList; if (slim.matches) { drawer(true); return () => drawer(false); }
    if (w.contains('side')) return null; w.add('side'); return () => w.remove('side');
  },
  targets: () => [...$('side').querySelectorAll('.drops')].map(n => ({ el: n, name: n.dataset.name })),
  drop: (ids, name) => act(() => moveTo(items.filter(i => ids.includes(i.id)), name)),
  remove: r => { const i = items.find(x => x.id === r.dataset.id); if (i) act(() => drop([i])); },
});

/* ---------- Menus ---------- */
const imported = () => $('file').click();
$('menuB').onclick = e => openMenu([
  { label: 'New collection…', run: () => customize(null) }, null,
  { label: 'Import bookmarks…', run: imported }, ...items.length ? [{ label: 'Export bookmarks…', run: () => exportAll() }] : [], null,
  { label: 'Save from a browser…', run: () => help() },
  ...native && !quick ? [{ label: 'Quick save…', run: () => app.quickSetup() }] : [],
  ...native ? [null, { label: pictures ? 'Turn off site pictures' : 'Turn on site pictures', run: () => { pictures = !pictures; memo('pictures', pictures ? '1' : '0'); draw(true); } }] : [],
], e.currentTarget, 'More');
$('colB').onclick = e => bookMenu(view.v, e.currentTarget);
$('siteB').onclick = e => openMenu([...view.s ? [{ label: 'All sites', run: () => go({ ...view, s: undefined }) }, null] : [], ...sites(all()).slice(0, 40).map(([s, n]) => ({ label: s, keys: n.toLocaleString(), run: () => go({ ...view, s }) }))], e.currentTarget, 'Show one site');
const help = () => { $('copied').textContent = ''; sheet($('help')); };
addEventListener('contextmenu', e => {
  if (e.target.closest('input[type=search],input[type=text],dialog,.menu') || document.documentElement.classList.contains('dragging')) return;
  const r = e.target.closest('.row'), b = e.target.closest('#side .drops');
  if (r) { if (matchMedia('(hover:none)').matches) return; const i = items.find(x => x.id === r.dataset.id); if (i) { e.preventDefault(); linkMenu(i, e); } }
  else if (b) { e.preventDefault(); bookMenu(b.dataset.name, e); }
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
  await change(changes, 'Imported ' + many(n, 'link') + (skipped ? `, skipped ${skipped.toLocaleString()}` : '')); go({ k: 'all' });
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
$('q').oninput = () => { pick.clear(); draw(); $('main').scrollTop = 0; };
$('sort').value = memo('sort') || 'new'; if (!$('sort').value) $('sort').value = 'new';
$('sort').onchange = () => { memo('sort', $('sort').value); draw(); $('main').scrollTop = 0; };
$('sAll').onclick = () => { everywhere = true; draw(); }; $('sHere').onclick = () => { everywhere = false; draw(); };
function setLayout(l) { layout = l; memo('layout', l); draw(true); $('main').scrollTop = 0; }
for (const b of $('looks').children) b.onclick = () => setLayout(b.dataset.look);
function visited(id) { if (!id) return; delete opened[id]; opened[id] = Date.now(); const l = Object.entries(opened); if (l.length > 400) opened = Object.fromEntries(l.slice(-400)); memo('opened', JSON.stringify(opened)); }
$('list').addEventListener('click', e => { const a = e.target.closest('a[href]'); if (a && !e.defaultPrevented) visited(a.closest('[data-id]')?.dataset.id); });
$('main').addEventListener('scroll', () => $('bar').classList.toggle('over', $('main').scrollTop > 4), { passive: true });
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
  const r = e.target.closest?.('.row'), i = r && items.find(x => x.id === r.dataset.id), s = e.target.closest?.('#side .nav');
  if (cmd && k === 'backspace' && !typing) { if (i) { e.preventDefault(); act(() => drop([i])); } else if (s?.dataset.name) { e.preventDefault(); removeBook(s.dataset.name); } return; }
  if (cmd || e.altKey) return;
  if (e.key === '/' && !typing) { e.preventDefault(); return search(); }
  if (e.key === 'Escape') { if ($('win').classList.contains('drawer')) drawer(false); else if (q.value) { q.value = ''; draw(); } else if (pick.size) $('bNone').click(); else if (view.k !== 'all' || view.s) up(); return; }
  if (e.key === 'Enter' && e.target === q) return $('list').querySelector('a.name')?.click();
  if (s) { // left and right fold the tree, as in Finder
    const has = s.hasAttribute('aria-expanded'), on = s.getAttribute('aria-expanded') === 'true', path = s.dataset.name;
    if (e.key === 'ArrowRight' && has && !on || e.key === 'ArrowLeft' && has && on) { e.preventDefault(); return fold(path); }
    if (e.key === 'ArrowLeft' && path?.includes(' / ')) { e.preventDefault(); return navs.find(b => b.dataset.name === parentOf(path))?.focus(); }
    const to = steer(e, navs, false); if (to) to.focus(); return;
  }
  if (r && layout === 'cards') { // cards: arrows go by place
    const a = r.querySelector('a'), to = document.activeElement === a && steer(e, [...$('list').querySelectorAll('a.name')], true);
    if (to) { if (to === a && e.key === 'ArrowUp') q.focus(); else { to.focus(); to.closest('.row').scrollIntoView({ block: 'nearest' }); } } if (to || document.activeElement === a) return;
  }
  if (!/^Arrow(Down|Up)$/.test(e.key) || typing && e.target !== q) return;
  const l = [...document.querySelectorAll('#list a.name')], at = l.indexOf(r?.querySelector('a')); if (at < 0 && e.target !== q) return;
  e.preventDefault(); if (e.key === 'ArrowUp' && at <= 0) return q.focus();
  const n = l[at + (e.key === 'ArrowDown' ? 1 : -1)]; n?.focus(); n?.closest('.row').scrollIntoView({ block: 'nearest' });
});

/* ---------- The Mac app: its menus call these, and it hears back when things change ---------- */
let quick = false, told = '';
const recent = n => items.filter(webby).sort((a, b) => b.a - a.a).slice(0, n);
function tell() { // keeps the menu bar's list current, only when it differs
  const l = recent(8).map(i => ({ t: i.t.slice(0, 60), u: i.u })), k = JSON.stringify(l);
  if (k !== told) { told = k; bridge.tell('recent', { links: l }); }
}
window.app = {
  add: () => add(), search, go: (k, v) => go({ k, v }), panel: toggle, make: () => customize(null), mode: setLayout, toast,
  import: imported, importHtml: text => act(() => importHtml(text)), export: () => exportAll(), help: () => help(), incoming,
  quickSetup: () => { $('qE').hidden = true; sheet($('qs')); }, quickIs: on => { quick = on; },
  async quickSave(u, t) { // false if it was saved before
    if (!ready) throw new Error('Your library isn’t open.');
    const url = need(u); if (items.some(i => i.key === same(url))) return false;
    await change({ [newId()]: { u: url, t: (t || nameFor(url)).slice(0, 500), f: '', g: [], a: Date.now() } }, 'Saved to Unsorted'); return true;
  },
};
$('qX').onclick = () => $('qs').close();
$('qY').onclick = async () => { $('qY').disabled = true; try { quick = await bridge.quickSave(true); $('qs').close(); toast('Press ⌥⇧S in your browser to save a page'); } catch (e) { $('qE').textContent = why(e); $('qE').hidden = false; } finally { $('qY').disabled = false; } };
if (native) {
  document.documentElement.classList.add('app');
  for (const n of [$('brand'), $('tools')]) n.addEventListener('mousedown', e => { if (e.button || e.target.closest('button,label,.seg')) return; bridge.tell(e.detail === 2 ? 'zoom' : 'drag'); });
  addEventListener('contextmenu', e => { if (!e.target.closest('input')) e.preventDefault(); });
}

/* ---------- Start ---------- */
const note = s => { $('note').textContent = s; $('note').hidden = !s; };
async function start() {
  draw();
  const show = d => { items = readLinks(d.links); looks = d.covers; made = Object.keys(d.made); const ids = new Set(items.map(i => i.id)); for (const p of pick) if (!ids.has(p)) pick.delete(p); if (ready) draw(true); };
  try { const d = parse(await bridge.load()); store = makeStore(d, bridge.save, show); show(d); ready = true; note(''); draw(true); arrive(); }
  catch (e) { note('Your library can’t be opened, so nothing will be changed. ' + why(e)); }
  $('main').focus({ preventScroll: true }); bridge.tell('ready');
}
start();
