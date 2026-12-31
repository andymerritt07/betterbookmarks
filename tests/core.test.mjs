import test from 'node:test';
import assert from 'node:assert/strict';
import { link, same, tagsOf, pathOf, readLinks, dedupe, find, books, chapters, sites, repath, planImport, exportHtml, newCovers, COVERS } from '../web/core.js';
import { ICONS, iconFor } from '../web/icons.js';
const mk = o => readLinks(o);
test('only web addresses are accepted', () => {
  assert.equal(link('example.com/a'), 'https://example.com/a'); assert.equal(link('example.com:8080'), 'https://example.com:8080/');
  for (const bad of ['javascript:alert(1)', 'nope', '', 'data:text/html,x']) assert.equal(link(bad), null);
});
test('tracking, www, scheme and trailing slash do not make a new page', () => {
  assert.equal(same('https://www.a.com/x/?utm_source=q'), same('http://a.com/x')); assert.notEqual(same('https://a.com/#/1'), same('https://a.com/#/2'));
});
test('tags and paths are tidied', () => { assert.deepEqual(tagsOf('#Dinner, city guide,dinner'), ['dinner', 'city-guide']); assert.equal(pathOf(' A/ B //'), 'A / B'); });
test('duplicates keep the oldest and merge tags', () => {
  const { changes, n } = dedupe(mk({ a: { u: 'https://a.com', a: 2, g: ['x'] }, b: { u: 'http://www.a.com/', a: 1, g: ['y'] }, c: { u: 'https://c.com', a: 1 } }));
  assert.equal(n, 1); assert.equal(changes.a, null); assert.deepEqual(changes.b.g, ['y', 'x']); assert.ok(!('c' in changes));
});
test('search needs every word and ranks names first', () => {
  const l = mk({ a: { u: 'https://a.com/kyoto', t: 'Guide' }, b: { u: 'https://b.com', t: 'Kyoto guide', g: ['asia'] } });
  assert.deepEqual(find(l, 'kyoto guide').map(i => i.id), ['b', 'a']); assert.deepEqual(find(l, '#asi').map(i => i.id), ['b']); assert.equal(find(l, 'kyoto zzz').length, 0);
});
test('deleted entries are ignored and books come from top folders', () => {
  const l = mk({ a: null, b: { u: 'https://b.com', f: 'R / Baking', a: 5 }, c: { u: 'https://c.com', f: 'R', a: 1 }, d: { u: 'https://d.com', a: 9 } });
  assert.deepEqual(books(l).map(b => [b.name, b.n]), [['', 1], ['R', 2]]);
});
test('import skips scripts and repeats, drops browser roots; export escapes', () => {
  const rows = [{ u: 'https://a.com', t: '<b>&"', path: ['Bookmarks bar', 'A/B'], tags: 'q', added: 10 }, { u: 'http://www.a.com/', t: '', path: [], tags: '', added: 0 }, { u: 'javascript:1', t: '', path: [], tags: '', added: 0 }];
  const p = planImport(rows, []); assert.deepEqual([p.n, p.skipped], [1, 2]);
  const l = mk(p.changes); assert.equal(l[0].f, 'A-B'); assert.equal(l[0].a, 10000);
  const h = exportHtml(l); assert.match(h, /&lt;b&gt;&amp;&quot;/); assert.match(h, /TAGS="q"/);
});
test('cover text is readable', () => {
  const L = h => { const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  for (const [a, b] of COVERS) { const [x, y] = [L(a), L(b)].sort((p, q) => q - p); assert.ok((x + .05) / (y + .05) >= 4.5, a + b); }
});
test('a shelf uses every colour and shape before repeating one', () => {
  const c = Object.values(newCovers('abcdefgh'.split(''), {}));
  assert.equal(new Set(c.map(x => x & 7)).size, 8); assert.equal(new Set(c.map(x => x >> 3)).size, 8);
});
test('no two of the first 64 books look the same', () => {
  const c = Object.values(newCovers(Array.from({ length: 64 }, (_, i) => 'Book ' + i), {})); assert.equal(new Set(c).size, 64);
});
test('collections made by hand stay while empty, and are not doubled', () => {
  const l = mk({ a: { u: 'https://a.com', f: 'R / X', a: 5 } }); assert.deepEqual(books(l, ['R', 'New']).map(b => [b.name, b.n]), [['R', 1], ['New', 0]]);
});
test('a chosen icon does not upset how new covers are spread', () => {
  const c = Object.values(newCovers(['b', 'c'], { a: 9 + 64 * 5 })); assert.ok(c.every(x => x < 64 && (x & 7) !== 1 && x >> 3 !== 1));
});
test('icons suit the name, whole words only', () => {
  const n = s => ICONS[iconFor(s)][0];
  assert.deepEqual(['Networking', 'Work', 'Personal', 'Home Projects', 'Recipes', 'Reading', 'Photography', 'Travel'].map(n), ['Network', 'Briefcase', 'Person', 'House', 'Fork and spoon', 'Open book', 'Camera', 'Plane']);
  assert.equal(n('Homework'), 'Bookmark'); assert.equal(n('Zzz'), 'Bookmark'); assert.equal(n(''), 'Loose pages');
});

test('chapters nest, count everything below, and can be empty', () => {
  const l = mk({ a: { u: 'https://x.com/1', f: 'Net / Wifi / Cisco' }, b: { u: 'https://x.com/2', f: 'Net / Wifi' }, c: { u: 'https://y.com', f: 'Net' }, d: { u: 'https://z.com', f: 'Network / Other' } });
  const made = ['Net / Empty', 'Net'];
  assert.deepEqual(chapters(l, 'Net', made).map(c => [c.path, c.items.length]), [['Net / Empty', 0], ['Net / Wifi', 2]]);
  assert.deepEqual(chapters(l, 'Net / Wifi').map(c => c.name), ['Cisco']); assert.deepEqual(chapters(l, ''), []);
  assert.deepEqual(books(l, made).map(b => b.name).sort(), ['Net', 'Network']);
  assert.deepEqual(sites(l), [['x.com', 2]]);
});
test('renaming or removing a chapter carries what is inside, and can be undone', () => {
  const l = mk({ a: { u: 'https://x.com/1', f: 'Net / Wifi / Cisco' }, b: { u: 'https://x.com/2', f: 'Net / Wifi 2' } }), made = ['Net / Wifi / New'];
  const r = repath(l, made, 'Net / Wifi', 'Net / Air');
  assert.deepEqual(Object.values(r.links).map(i => i.f), ['Net / Air / Cisco']);
  assert.deepEqual(r.names, { 'Net / Wifi / New': null, 'Net / Air / New': true }); assert.deepEqual(r.back, { 'Net / Wifi / New': true, 'Net / Air / New': null });
  assert.deepEqual(Object.values(repath(l, made, 'Net / Wifi', 'Net').links).map(i => i.f), ['Net / Cisco']);
});
