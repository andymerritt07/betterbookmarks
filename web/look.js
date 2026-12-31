// A collection's look is one saved number: colour + 64 x icon (0 = pick one from the name). The rest of it is left as found.
import { hash } from './core.js';
import { ICONS, UI, iconFor, icon } from './icons.js';

// Positions are saved, so never reorder them. White shows clearly on every one.
export const COLORS = [['Green', '#1d9a5f'], ['Blue', '#2f80e4'], ['Pink', '#d6538e'], ['Indigo', '#5f62dd'], ['Red', '#dc5140'], ['Purple', '#9a56cf'], ['Gray', '#6f7785'], ['Teal', '#0f8fa8']];
export const unpack = n => ({ color: n & 7, rest: n >> 3 & 7, icon: (n >> 6) - 1 });
export const pack = c => c.color + 8 * c.rest + 64 * (c.icon + 1);
export const lookOf = (name, looks) => { const c = looks[name || '-']; return Number.isInteger(c) && c >= 0 && c >> 6 <= ICONS.length ? c : hash(name) % 64; };
export const drawing = (name, look) => { if (!name) return UI.inbox; const { icon: i } = unpack(look), n = i < 0 ? iconFor(name) : i; return i < 0 && !n ? UI.all : ICONS[n][2]; };
export const tint = (n, look) => { n.style.setProperty('--c', COLORS[look & 7][1]); return n; };
export function badge(name, look) { const s = document.createElement('span'); s.className = 'badge'; s.append(icon(drawing(name, look))); return name ? tint(s, look) : s; }
