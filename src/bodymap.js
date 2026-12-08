// מפת גוף קטנה (מלפנים ומאחור). אזור עיקרי = כתום, משני = כתום בהיר, השאר אפור.

// כל אזור: רשימת צורות. e = אליפסה [cx, cy, rx, ry], p = פוליגון [[x,y]...]. x יחסי למרכז הדמות. כל צורה משוכפלת לשני הצדדים אם mirror.
const FRONT = {
  shoulders: { e: [[-22, 39, 8.5, 7]], mirror: true },
  chest: { e: [[-9.5, 47, 9.5, 7.5]], mirror: true },
  biceps: { e: [[-29, 57, 5, 10]], mirror: true },
  forearms: { e: [[-34, 80, 4.3, 12]], mirror: true },
  abs: { p: [[[-8, 56], [8, 56], [7, 88], [-7, 88]]] },
  obliques: { p: [[[-10, 57], [-17, 54], [-15, 84], [-9, 88]]], mirror: true },
  quads: { e: [[-9.5, 113, 7.5, 19]], mirror: true },
  calves: { e: [[-9, 152, 5, 14]], mirror: true },
};
const BACK = {
  traps: { p: [[[0, 27], [-17, 37], [-7, 44], [0, 60], [7, 44], [17, 37]]] },
  shoulders: { e: [[-22, 39, 8.5, 7]], mirror: true },
  lats: { p: [[[-6, 46], [-19, 45], [-16, 74], [-6, 80]]], mirror: true },
  triceps: { e: [[-29, 57, 5, 10]], mirror: true },
  forearms: { e: [[-34, 80, 4.3, 12]], mirror: true },
  lowerback: { p: [[[-6, 74], [6, 74], [7, 90], [-7, 90]]] },
  glutes: { e: [[-8, 98, 8, 8.5]], mirror: true },
  hamstrings: { e: [[-9.5, 122, 7, 16]], mirror: true },
  calves: { e: [[-9, 154, 5.5, 13]], mirror: true },
};

function shapes(def, cx) {
  const out = [];
  const sides = def.mirror ? [1, -1] : [1];
  for (const s of sides) {
    for (const [x, y, rx, ry] of def.e || []) out.push(`<ellipse cx="${cx + x * s}" cy="${y}" rx="${rx}" ry="${ry}"/>`);
    for (const pts of def.p || []) out.push(`<polygon points="${pts.map(([x, y]) => `${cx + x * s},${y}`).join(' ')}"/>`);
  }
  return out.join('');
}

function figure(map, cx, main, sec, label) {
  const parts = Object.entries(map).map(([k, def]) => {
    const cls = main.includes(k) ? 'bm-main' : sec.includes(k) ? 'bm-sec' : 'bm-off';
    return `<g class="${cls}">${shapes(def, cx)}</g>`;
  }).join('');
  return `<g>
    <circle class="bm-head" cx="${cx}" cy="15" r="10"/>
    <rect class="bm-head" x="${cx - 4}" y="24" width="8" height="8" rx="2"/>
    <circle class="bm-head" cx="${cx - 36}" cy="96" r="4"/><circle class="bm-head" cx="${cx + 36}" cy="96" r="4"/>
    <ellipse class="bm-head" cx="${cx - 10}" cy="170" rx="6" ry="3"/><ellipse class="bm-head" cx="${cx + 10}" cy="170" rx="6" ry="3"/>
    ${parts}
    <text class="bm-label" x="${cx}" y="186">${label}</text>
  </g>`;
}

export function bodyMap(focus, { small = false } = {}) {
  return `<svg class="bodymap${small ? ' small' : ''}" viewBox="0 0 190 192" aria-hidden="true">
    ${figure(FRONT, 48, focus.main, focus.sec, 'מלפנים')}
    ${figure(BACK, 142, focus.main, focus.sec, 'מאחור')}
  </svg>`;
}
