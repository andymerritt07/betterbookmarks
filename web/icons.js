// Line icons on a 24-unit grid, and the guess at which one suits a collection's name.
// Order is saved with each cover, so add new ones at the end. [label, words that suggest it, drawing]
export const ICONS = [
  ['Bookmark', '', '<path d="M7 4h10v16l-5-4-5 4z"/>'],
  ['Network', 'network networking internet wifi wireless router server infrastructure devops cloud', '<circle cx="12" cy="5.5" r="2.3"/><circle cx="5" cy="18" r="2.3"/><circle cx="19" cy="18" r="2.3"/><path d="M10.9 7.5 6.1 16M13.1 7.5l4.8 8.5M7.3 18h9.4"/>'],
  ['Briefcase', 'work job office business clients career jobs company', '<rect x="3.5" y="7.5" width="17" height="12" rx="1.8"/><path d="M8.5 7.5V5.3c0-.7.5-1.3 1.3-1.3h4.4c.8 0 1.3.6 1.3 1.3v2.2"/>'],
  ['Person', 'personal me people contacts profile family friends social', '<circle cx="12" cy="8" r="3.9"/><path d="M4.5 20c.5-4.2 3.5-6.3 7.5-6.3s7 2.1 7.5 6.3"/>'],
  ['House', 'home house renovation property apartment household realestate', '<path d="M3.5 11.5 12 4l8.5 7.5M5.5 10v10h13V10"/><path d="M10 20v-5.5h4V20"/>'],
  ['Fork and spoon', 'recipes recipe food cooking dinner kitchen baking restaurants eat meals', '<path d="m5 19.5 9.5-9.5M19 19.5 9.3 9.8"/><ellipse cx="17" cy="7" rx="2.5" ry="3.6" transform="rotate(45 17 7)"/><path d="M4.5 5.5 8 9c.6.6 1.5.6 2 0s.6-1.4 0-2L6.5 3.5M5.5 4.5 9 8"/>'],
  ['Open book', 'reading read books articles longreads library literature later essays', '<path d="M12 6.5C10 5 7 4.6 3.5 5v13c3.5-.4 6.5 0 8.5 1.5 2-1.5 5-1.9 8.5-1.5V5C17 4.6 14 5 12 6.5zM12 6.5v13"/>'],
  ['Camera', 'photography photo photos camera pictures lenses', '<path d="M3.5 8.5c0-.8.6-1.5 1.5-1.5h3l1.5-2.5h5L16 7h3c.9 0 1.5.7 1.5 1.5v9c0 .8-.6 1.5-1.5 1.5H5c-.9 0-1.5-.7-1.5-1.5z"/><circle cx="12" cy="13" r="3.4"/>'],
  ['Plane', 'travel trip trips flights vacation holiday holidays japan europe abroad', '<path d="M20.3 3.7c-.9-.9-2.4-.7-3.3.2L13.5 7.4 5 5 3.6 6.4l7 4-3.7 3.8-2.7-.4L3 15l3.6 2.4L9 21l1.2-1.2-.4-2.7 3.8-3.7 4 7L19 19l-2.4-8.5L20.1 7c.9-.9 1.1-2.4.2-3.3z"/>'],
  ['Star', 'favorites favourites best top starred', '<path d="m12 4 2.5 5.1 5.6.8-4 4 .9 5.6-5-2.7-5 2.7.9-5.6-4-4 5.6-.8z"/>'],
  ['Heart', 'health wellness love wedding medical doctor', '<path d="M12 19.5C6 15.5 3.5 12.5 3.5 9.3 3.5 6.9 5.3 5 7.7 5 9.4 5 11 6 12 7.7 13 6 14.6 5 16.3 5c2.4 0 4.2 1.9 4.2 4.3 0 3.2-2.5 6.2-8.5 10.2z"/>'],
  ['Music', 'music songs audio podcasts podcast bands guitar piano', '<circle cx="7" cy="17.5" r="2.7"/><circle cx="17" cy="15.5" r="2.7"/><path d="M9.7 17.5V6.5l10-2v11"/>'],
  ['Film', 'movies film films video videos tv watch cinema shows', '<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><path d="M8 5v14M16 5v14M3.5 9.7H8M3.5 14.3H8M16 9.7h4.5M16 14.3h4.5"/>'],
  ['Game', 'games game gaming play chess', '<path d="M8 7.5h8c3 0 4.5 3 4.5 6.5 0 2.5-1 4-2.5 4s-2.5-3-4-3h-4c-1.5 0-2.5 3-4 3s-2.5-1.5-2.5-4c0-3.5 1.5-6.5 4.5-6.5z"/><path d="M8.5 9.8v3M7 11.3h3M15.5 10.5v.01M17 12.5v.01"/>'],
  ['Code', 'code coding programming development dev software javascript python github engineering', '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.7 5l-3.4 14"/>'],
  ['Shopping', 'shopping shop store buy wishlist gifts deals clothes', '<path d="M5.5 8.5h13l1 11.5h-15zM8.5 8.5V7.3C8.5 5.3 10 4 12 4s3.5 1.3 3.5 3.3v1.2"/>'],
  ['Money', 'finance money taxes tax banking investing budget bills insurance', '<path d="M4 9.5 12 4.5l8 5zM5.5 9.5v8M10 9.5v8M14 9.5v8M18.5 9.5v8M3.5 20h17"/>'],
  ['Car', 'car cars auto driving motorcycle garage', '<path d="M4 17v-4.5L6 7.3c.3-.8.9-1.3 1.7-1.3h8.6c.8 0 1.4.5 1.7 1.3l2 5.2V17zM4 12.5h16M5.5 17v2M18.5 17v2M7.5 14.8h.01M16.5 14.8h.01"/>'],
  ['Leaf', 'garden gardening plants nature outdoors environment', '<path d="M5 19c0-9 5-13.5 14.5-14C20 14 15.5 18.5 9 18.5c-1 0-2-.2-2.8-.6M5 20.5C6.5 15.5 9.5 12 14 9.8"/>'],
  ['School', 'school education learning courses course study university college classes', '<path d="m12 5 9.5 4.5L12 14 2.5 9.5zM6.5 11.7V16c1.5 1.5 3.5 2.2 5.5 2.2s4-.7 5.5-2.2v-4.3M21.5 9.5V15"/>'],
  ['Dumbbell', 'fitness gym exercise workout running yoga training', '<path d="M8.5 12h7M6 7.5h2.5v9H6zM15.5 7.5H18v9h-2.5zM3.5 10v4M20.5 10v4"/>'],
  ['Bicycle', 'cycling bike bikes biking bicycle', '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="m6 16 3-7h6l3 7M9 9l3.5 7H6M12.5 16 15 9l-.7-2.5h2M7.5 6.8h3"/>'],
  ['Palette', 'design art inspiration drawing painting fonts typography creative ui', '<path d="M12 4a8 8 0 0 0 0 16c1.3 0 1.9-.8 1.9-1.7 0-1.2-1-1.5-1-2.6 0-.9.7-1.5 1.7-1.5H17c1.9 0 3-1.3 3-3.2C20 7 16.4 4 12 4z"/><path d="M7.8 11.5h.01M10.5 7.9h.01M14.7 8.2h.01M8.5 15.2h.01"/>'],
  ['News', 'news newspaper journalism politics magazines', '<path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2h-1M7 8.5h7M7 12h7M7 15.5h4"/>'],
  ['Globe', 'web websites sites world language languages maps', '<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c2.3 2.3 3.3 5 3.3 8S14.3 17.7 12 20c-2.3-2.3-3.3-5-3.3-8S9.7 6.3 12 4z"/>'],
  ['Tools', 'tools diy projects repair woodworking workshop hardware utilities build', '<path d="M14.5 7.5a4 4 0 0 1 5-3.8l-2.3 2.3.8 1.8 1.8.8 1.8-1.8a4 4 0 0 1-5.3 4.2L8 19.3a2 2 0 0 1-3-3l8.5-8.3M4 4.5l5 5M4 4.5l3 .5"/>'],
  ['Paw', 'pets pet dog dogs cat cats animals', '<ellipse cx="7" cy="10" rx="1.7" ry="2.2"/><ellipse cx="17" cy="10" rx="1.7" ry="2.2"/><ellipse cx="10.2" cy="6.5" rx="1.6" ry="2.2"/><ellipse cx="13.8" cy="6.5" rx="1.6" ry="2.2"/><path d="M12 12c-2.5 0-5 3-5 5 0 1.5 1 2.3 2.3 2.3 1.1 0 1.6-.5 2.7-.5s1.6.5 2.7.5c1.3 0 2.3-.8 2.3-2.3 0-2-2.5-5-5-5z"/>'],
  ['Bulb', 'ideas idea research science ai technology tech', '<path d="M9 16.5c0-1.7-3-3-3-6.7a6 6 0 0 1 12 0c0 3.7-3 5-3 6.7zM9.5 19h5M10.5 21h3"/>'],
  ['Child', 'kids children baby parenting toys', '<circle cx="12" cy="13" r="7"/><path d="M12 6c0-1.5 1-2.5 2.5-2.5M9.5 12h.01M14.5 12h.01M9.5 15.5c1.5 1.3 3.5 1.3 5 0"/>'],
  ['Pages', '', '<path d="M8 3.5h7l4 4V17H8zM15 3.5v4h4M8 7H5v13.5h10V17"/>'],
];
const LOOSE = ICONS.length - 1;
export function iconFor(name) {
  if (!name) return LOOSE;
  const words = name.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  for (const w of words) { const i = ICONS.findIndex(([, k]) => k.split(' ').includes(w) || w.length > 3 && k.split(' ').includes(w.replace(/s$/, ''))); if (w && i > 0) return i; }
  return 0;
}

export const UI = {
  twist: '<path d="m9.5 7 5 5-5 5"/>', inbox: '<path d="M4 13.5 6.5 6h11l2.5 7.5V18a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 13.5h4.5l1.2 2.2h4.6l1.2-2.2H20"/>', mark: '<path d="M7 4.5h10v15l-5-3.6-5 3.6z"/>',
  server: '<rect x="4" y="5" width="16" height="6" rx="1.5"/><rect x="4" y="13" width="16" height="6" rx="1.5"/><path d="M7.5 8h.01M7.5 16h.01"/>', file: '<path d="M7 3.5h7l4 4V20.500H7zM14 3.500v4h4"/>', lines: '<path d="M4 6.500h16M4 12h16M4 17.500h16"/>',
  grid: '<rect x="4" y="4.5" width="7" height="6.5" rx="1.5"/><rect x="13" y="4.5" width="7" height="6.5" rx="1.5"/><rect x="4" y="13" width="7" height="6.5" rx="1.5"/><rect x="13" y="13" width="7" height="6.5" rx="1.5"/>',
  sidebar: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M9.5 5v14M6 8.5h1M6 11.5h1"/>', inspector: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M14.5 5v14M17 8.5h1M17 11.5h1"/>',
  shelf: '<path d="M4 5h4v13H4zM8 7h4v11H8zM13.2 7.8l3.6-1.1 3.2 10.7-3.6 1.1zM3 20.5h18"/>', rows: '<path d="M8.5 6.5H20M8.5 12H20M8.5 17.5H20M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>', plus: '<path d="M12 5v14M5 12h14"/>', more: '<path d="M5.5 12h.01M12 12h.01M18.5 12h.01" stroke-width="3"/>',
  back: '<path d="m14.5 5-7 7 7 7"/>', next: '<path d="M4.5 12h15M13.5 6l6 6-6 6"/>', out: '<path d="M13.5 4.5h6v6M19.5 4.5l-9 9M17.5 14v4.5a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1H10"/>',
  library: '<path d="M4 5h4v14H4zM8 5h4v14H8zM13.3 6.3l3.7-1 3.5 12.9-3.7 1z"/>', all: '<path d="M3.5 7.5V18c0 .8.5 1.3 1.3 1.3h14.4c.8 0 1.3-.5 1.3-1.3V8.8c0-.8-.5-1.3-1.3-1.3H12L10 5H4.8c-.8 0-1.3.5-1.3 1.3z"/>',
  star: ICONS[9][2], clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>', copies: '<rect x="8.5" y="8.5" width="11" height="11" rx="1.5"/><path d="M15.5 8.5v-3a1 1 0 0 0-1-1h-9a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3"/>',
  tag: '<path d="M4 4.5h7.5L20 13l-7 7-8.5-8.5zM8.3 8.5h.01"/>', book: ICONS[6][2], check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
};
export function icon(drawing, cls = '') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); if (cls) s.setAttribute('class', cls);
  s.innerHTML = drawing; return s;
}
