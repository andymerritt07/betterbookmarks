// The book cover component. A cover is one saved number: colour + 8 x design + 64 x icon (0 = pick one from the name).
import { COVERS, hash } from './core.js';
import { ICONS, iconFor, icon } from './icons.js';

export const CLOTHS = ['Emerald', 'Blue', 'Mauve', 'Indigo', 'Clay', 'Plum', 'Slate', 'Teal'];
// Artwork on a 100 x 142 board, below the title. Three tones: a (light), b (middle), d (deep), all mixed from the cover's colours.
export const DESIGNS = [
  ['Arcs', '<path class="b" d="M100 58a50 50 0 0 0-50 50h50z"/><path class="d" d="M50 108h50v34H50z"/><path class="b" d="M9 98a57 57 0 0 1 48 44H9z"/><path class="a" d="M50 108a50 50 0 0 1 28 34H44a78 78 0 0 1 6-34z"/>'],
  ['Ramps', '<path class="d" d="M9 116 100 54v88H9z"/><path class="b" d="M9 116 52 87v29L9 142z"/><path class="a" d="M52 87 100 54v30l-48 32z"/><path class="b" d="M52 142 100 109v33z"/>'],
  ['Sunrise', '<circle class="a" cx="80" cy="106" r="46"/><circle class="b" cx="80" cy="154" r="48"/>'],
  ['Roofline', '<path class="a" d="M14 106 70 68v36l-56 38z"/><path class="b" d="M70 68 100 86v56H70z"/><path class="d" d="M24 142 70 110v32z"/>'],
  ['Hills', '<circle class="b" cx="14" cy="136" r="46"/><circle class="a" cx="100" cy="106" r="44"/><circle class="d" cx="72" cy="164" r="50"/>'],
  ['Folds', '<path class="a" d="M30 96 84 62v20L42 108v34H30z"/><path class="b" d="M42 108 100 76v24l-58 26z"/><path class="d" d="M42 126 100 100v42H42z"/>'],
  ['Discs', '<circle class="a" cx="76" cy="92" r="30"/><circle class="b" cx="44" cy="122" r="32"/><path class="d" d="M76 122A30 30 0 0 1 46.06 90.04 32 32 0 0 1 76 122z"/>'],
  ['Peaks', '<path class="a" d="M38 142 84 62l16 22v58z"/><path class="b" d="M9 122 42 90l34 52H9z"/><path class="d" d="M26 142 58 108l30 34z"/>'],
];
export const unpack = n => ({ cloth: n & 7, design: n >> 3 & 7, icon: (n >> 6) - 1 });
export const pack = c => c.cloth + 8 * c.design + 64 * (c.icon + 1);
export const coverOf = (name, covers) => { const c = covers[name || '-']; return Number.isInteger(c) && c >= 0 && c >> 6 <= ICONS.length ? c : hash(name || 'Loose pages') % 64; };
export const cloth = (n, c) => { const [bg, ink, art] = COVERS[c & 7]; n.style.setProperty('--c', bg); n.style.setProperty('--s', ink); n.style.setProperty('--a', art); return n; };
export const drawing = (name, c) => { const { icon: i } = unpack(c); return ICONS[i < 0 ? iconFor(name) : i][2]; };

// Titles shrink until the longest word fits. All of a cover scales together, so this holds at every size.
const ruler = document.createElement('canvas').getContext('2d');
function fit(text) {
  ruler.font = '650 100px -apple-system, BlinkMacSystemFont, system-ui, "Segoe UI", Roboto, sans-serif';
  const word = Math.max(...text.split(/\s+/).map(w => ruler.measureText(w).width)) / 100 * .118; // in book widths
  return Math.max(.5, Math.min(text.length > 34 ? .8 : 1, .75 / word));
}
export function bookEl({ name, title, line, cover, tag = 'div', size = '' }) {
  const n = document.createElement(tag), { design } = unpack(cover), add = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s) e.textContent = s; return e; };
  n.className = `book ${size}`; n.dataset.name = name; cloth(n, cover); n.style.setProperty('--fit', fit(title).toFixed(3)); if (title.length > 34) n.style.setProperty('--lines', 4);
  const art = icon(DESIGNS[design][1], 'art'); art.setAttribute('viewBox', '0 0 100 142'); art.setAttribute('preserveAspectRatio', 'none');
  const face = add('span', 'face'); face.append(add('b', '', title), add('small', '', line));
  n.append(art, add('span', 'spine'), face); return n;
}
