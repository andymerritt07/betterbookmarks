// Pure logic: no page, no storage. Covered by core.test.mjs.
// Cover colour, lettering, and the colour its artwork is mixed from. Positions are saved with each cover, so never reorder them.
export const COVERS = [
  ['#1f5350', '#f2faf6', '#9ad6bd'], ['#2f4a80', '#f1f5fd', '#94b6ee'], ['#5d4a5e', '#fbf3f7', '#dcbcc9'], ['#37378a', '#f3f3ff', '#9d99ff'],
  ['#793b36', '#fdf3ef', '#f6a88c'], ['#543768', '#f9f2fd', '#cfa5e4'], ['#3b475f', '#f3f6fb', '#a9bad6'], ['#1b5067', '#effafd', '#8fd0e4'],
];
// A favorite is an ordinary link with this tag, so it survives export, import and older versions.
export const FAVORITE = 'favorite';
export const hash = s => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909);
  return (h ^ h >>> 16) >>> 0; // mixed, so similar names still get different covers
};

// A cover is one number: colour + 8 x shape. New books take whatever the shelf uses least.
export function newCovers(names, covers) {
  const out = {}, used = Object.values(covers).filter(Number.isInteger).map(c => c & 63); // ignore chosen icons
  for (const name of names) {
    const h = hash(name || 'Loose pages');
    const least = (part, seed, ok = () => true) => {
      const n = Array(8).fill(0); for (const c of used) n[part(c) & 7]++;
      const can = n.map((_, i) => i).filter(ok), from = can.length ? can : n.map((_, i) => i);
      const min = Math.min(...from.map(i => n[i])), free = from.filter(i => n[i] === min);
      return free[seed % free.length];
    };
    const colour = least(c => c, h);
    out[name || '-'] = colour + 8 * least(c => c >> 3, h >>> 8, s => !used.includes(colour + 8 * s)); // no twins
    used.push(out[name || '-']);
  }
  return out;
}

export function link(raw) {
  let s = raw.trim();
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s) || /^[\w.-]+\.\w+:\d/.test(s)) s = 'https://' + s;
  try {
    const u = new URL(s);
    return /^https?:$/.test(u.protocol) && (u.hostname.includes('.') || u.hostname === 'localhost') ? u.href : null;
  } catch { return null; }
}

// Addresses that give the same key are the same page.
export function same(raw) {
  try {
    const u = new URL(raw);
    if (!/^https?:$/.test(u.protocol)) return raw;
    for (const k of [...u.searchParams.keys()]) if (/^(utm_.*|fbclid|gclid)$/i.test(k)) u.searchParams.delete(k);
    return u.host.replace(/^www\./, '') + u.pathname.replace(/\/+$/, '') + u.search + u.hash;
  } catch { return raw; }
}
export const host = u => { try { return new URL(u).hostname.replace(/^www\./, '') || 'Other'; } catch { return 'Other'; } };
export const tagsOf = s => [...new Set(s.split(/[,\n]/).map(t => t.trim().replace(/^#+/, '').replace(/\s+/g, '-').toLowerCase()).filter(Boolean))];
export const pathOf = s => s.split('/').map(p => p.trim()).filter(Boolean).join(' / ');
export const inside = (f, p) => f === p || f.startsWith(p + ' / ');
export const bare = i => ({ u: i.u, t: i.t, f: i.f, g: [...i.g], a: i.a });

export function readLinks(links) {
  const items = [];
  for (const [id, v] of Object.entries(links || {})) {
    if (!v || typeof v.u !== 'string') continue;
    items.push({ id, u: v.u, t: String(v.t || v.u), f: String(v.f || ''), g: Array.isArray(v.g) ? v.g.map(String) : [], a: +v.a || 0, h: host(v.u), key: same(v.u) });
  }
  return items;
}

export function groups(items) {
  const m = new Map();
  for (const i of items) m.has(i.key) ? m.get(i.key).push(i) : m.set(i.key, [i]);
  return [...m.values()].filter(g => g.length > 1).map(g => g.sort((a, b) => a.a - b.a || (a.id < b.id ? -1 : 1)));
}

export function dedupe(items) {
  const c = {}; let n = 0;
  for (const [first, ...rest] of groups(items)) {
    const g = [...new Set([first, ...rest].flatMap(i => i.g))];
    if (g.length !== first.g.length) c[first.id] = { ...bare(first), g };
    for (const i of rest) { c[i.id] = null; n++; }
  }
  return { changes: c, n };
}

// Every word must match somewhere; "#word" matches tags only.
export function find(list, q) {
  const words = q.toLowerCase().split(/\s+/).filter(x => x && x !== '#'), out = [];
  for (const i of list) {
    let sum = 0;
    const t = i.t.toLowerCase(), u = i.u.toLowerCase(), f = i.f.toLowerCase();
    if (words.every(x => {
      const s = x[0] === '#' ? (i.g.some(g => g.startsWith(x.slice(1))) ? 5 : 0)
        : t.startsWith(x) ? 10 : t.includes(' ' + x) ? 8 : i.h.startsWith(x) ? 7 : t.includes(x) ? 6
        : i.g.some(g => g.includes(x)) ? 5 : u.includes(x) ? 3 : f.includes(x) ? 2 : 0;
      sum += s; return s;
    })) out.push([sum, i]);
  }
  return out.sort((a, b) => b[0] - a[0] || b[1].a - a[1].a).map(x => x[1]);
}

// Top-level folders, most recently saved to first. Links with no folder make a book named "".
// `made` names collections created by hand, which stay on the shelf while empty.
export function books(items, made = []) {
  const m = new Map(made.filter(f => !f.includes(' / ')).map(name => [name, { name, n: 0, last: 0 }]));
  for (const i of items) {
    const name = i.f.split(' / ')[0], b = m.get(name) || m.set(name, { name, n: 0, last: 0 }).get(name);
    b.n++; b.last = Math.max(b.last, i.a);
  }
  return [...m.values()].sort((a, b) => b.last - a.last || a.name.localeCompare(b.name));
}

// The chapters directly under a collection or chapter. Each holds every link below it. `made` may name empty ones.
export function chapters(items, path, made = []) {
  const m = new Map(), at = path + ' / ';
  const put = f => { if (!path || !f.startsWith(at)) return null; const name = f.slice(at.length).split(' / ')[0], p = at + name; return m.get(p) || m.set(p, { path: p, name, items: [] }).get(p); };
  made.forEach(put); for (const i of items) put(i.f)?.items.push(i);
  return [...m.values()].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
}
// Sites with more than one link here, busiest first.
export function sites(items) {
  const m = new Map(); for (const i of items) if (/^https?:/i.test(i.u)) m.set(i.h, (m.get(i.h) || 0) + 1);
  return [...m].filter(s => s[1] > 1).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
// Changes that put everything under one path under another; `to` may be the parent, which removes a chapter but keeps its links.
export function repath(items, made, from, to) {
  const move = f => to + f.slice(from.length), links = {}, names = {}, back = {};
  for (const i of items) if (inside(i.f, from)) links[i.id] = { ...bare(i), f: move(i.f) };
  for (const f of made) if (inside(f, from)) { names[f] = null; back[f] = true; }
  for (const f of Object.keys(back)) { const n = move(f); if (!made.includes(n)) { names[n] = true; back[n] = null; } else if (n in back) names[n] = true; }
  return { links, names, back };
}

// Reads a parsed bookmarks file. `rows` is [{u, t, path, tags, added}].
export function planImport(rows, items, now = Date.now()) {
  const known = new Set(items.map(i => i.key)), changes = {}; let n = 0, skipped = 0;
  for (const r of rows) {
    if (!URL.canParse(r.u) || /^(javascript|data|place):/i.test(r.u) || r.u.length > 4000) { skipped++; continue; }
    const k = same(r.u);
    if (known.has(k)) { skipped++; continue; }
    known.add(k);
    const path = r.path.map(p => p.replace(/\//g, '-').trim() || 'Untitled');
    if (/^(bookmarks bar|bookmarks|favorites|favourites|other bookmarks|mobile bookmarks|bookmarks menu|bookmarksmenu)$/i.test(path[0] || '')) path.shift();
    changes[now.toString(36) + n.toString(36) + Math.random().toString(36).slice(2, 7)] =
      { u: r.u, t: (r.t || host(r.u)).slice(0, 500), f: path.join(' / '), g: tagsOf(r.tags), a: r.added ? r.added * 1000 : now };
    n++;
  }
  return { changes, n, skipped };
}

export function exportHtml(items) {
  const x = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const root = { d: new Map(), l: [] };
  for (const i of items) {
    let n = root;
    for (const p of i.f ? i.f.split(' / ') : []) n = n.d.get(p) || n.d.set(p, { d: new Map(), l: [] }).get(p);
    n.l.push(i);
  }
  const out = n => [...n.d].map(([k, v]) => `<DT><H3>${x(k)}</H3>\n<DL><p>\n${out(v)}</DL><p>\n`).join('')
    + n.l.map(i => `<DT><A HREF="${x(i.u)}" ADD_DATE="${Math.floor(i.a / 1000)}"${i.g.length ? ` TAGS="${x(i.g.join(','))}"` : ''}>${x(i.t)}</A>\n`).join('');
  return `<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n<TITLE>Bookmarks</TITLE>\n<H1>Bookmarks</H1>\n<DL><p>\n${out(root)}</DL><p>\n`;
}
