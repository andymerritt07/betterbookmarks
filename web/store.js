// The library is one document: {version, links: {id: link}, covers: {name: number}, made: {name: true}}.
// Every change is {id: link, or null to delete}, so undo is the same thing in reverse.
import { bare } from './core.js';

export function parse(text) {
  const d = text ? JSON.parse(text) : {}, o = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  if (d.version > 1) throw new Error('This library was saved by a newer version of BetterBookmarks. Update the app to open it.');
  return { version: 1, links: o(d.links), covers: o(d.covers), made: o(d.made) };
}

export function makeStore(state, write, changed) {
  let line = Promise.resolve();
  const merge = (a, b) => { const n = { ...a }; for (const [k, v] of Object.entries(b)) if (v === null) delete n[k]; else n[k] = v; return n; };
  // One write at a time. The screen only changes once the file is safely written.
  const put = part => {
    const run = line.then(async () => {
      const next = { ...state }; for (const [k, v] of Object.entries(part)) next[k] = merge(state[k], v);
      await write(JSON.stringify(next)); state = next; changed(state);
    });
    line = run.catch(() => {}); return run;
  };
  return {
    async save(links, items) {
      const now = new Map(items.map(i => [i.id, i])), back = {};
      for (const id of Object.keys(links)) back[id] = now.has(id) ? bare(now.get(id)) : null;
      await put({ links }); return back;
    },
    covers: covers => put({ covers }),
    made: made => put({ made }),
  };
}
