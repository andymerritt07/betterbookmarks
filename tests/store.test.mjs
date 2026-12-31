import test from 'node:test';
import assert from 'node:assert/strict';
import { makeStore, parse } from '../web/store.js';
import { readLinks } from '../web/core.js';
const a = { u: 'https://a.com', t: 'A', f: 'R', g: ['x'], a: 1 };
test('a change is written, shown and can be undone', async () => {
  let file = '', d = parse(''); const s = makeStore(d, async t => { file = t; }, n => { d = n; });
  const back = await s.save({ 1: a }, []); assert.deepEqual(JSON.parse(file).links, { 1: a }); assert.deepEqual(back, { 1: null });
  const again = await s.save({ 1: null }, readLinks(d.links)); assert.deepEqual(d.links, {}); assert.deepEqual(again, { 1: a });
});
test('a failed write changes nothing, and the next one still works', async () => {
  let bad = true, d = parse('{"version":1,"links":{}}'); const s = makeStore(d, async () => { if (bad) throw new Error('disk full'); }, n => { d = n; });
  await assert.rejects(s.save({ 1: a }, [])); assert.deepEqual(d.links, {}); bad = false; await s.save({ 1: a }, []); assert.deepEqual(d.links, { 1: a });
});
test('changes made together all land', async () => {
  let d = parse(''), file; const s = makeStore(d, async t => { await new Promise(r => setTimeout(r, 2)); file = t; }, n => { d = n; });
  await Promise.all([s.save({ 1: a }, []), s.covers({ R: 9 }), s.made({ New: true }), s.save({ 2: a }, [])]);
  assert.deepEqual(parse(file), { version: 1, links: { 1: a, 2: a }, covers: { R: 9 }, made: { New: true } }); await s.made({ New: null }); assert.deepEqual(d.made, {});
});
test('damaged and newer files are refused', () => { assert.throws(() => parse('{oops')); assert.throws(() => parse('{"version":2}')); });
