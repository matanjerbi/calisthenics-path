// מנוע אנימציה לדמות מקלות: קינמטיקה ישירה (זוויות מוחלטות) + IK לרגליים כשהן צריכות לגעת בנקודה.
// מערכת קואורדינטות פנימית: y כלפי מעלה. ה-SVG: viewBox 0 0 200 150, הקרקע ב-y=140.

const T = 34, UA = 15, FA = 15, TH = 19, SH = 19, NECK = 11, HEAD = 7;
const GY = 140;
const d2r = Math.PI / 180;
const dir = (a) => [Math.cos(a * d2r), Math.sin(a * d2r)];
const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
const sub = (p, q) => [p[0] - q[0], p[1] - q[1]];
const mul = (v, k) => [v[0] * k, v[1] * k];
const len = (v) => Math.hypot(v[0], v[1]);
// המרה מ-SVG (y למטה) לפנימי (y למעלה) ולהפך
const toUp = ([x, y]) => [x, GY - y];
const toSvg = ([x, y]) => [x, GY - y];

function ik2(hip, target, bend) {
  // שתי עצמות באורך TH/SH. bend = +1/-1 כיוון הברך
  let d = sub(target, hip);
  let dist = Math.min(len(d), TH + SH - 0.01);
  const base = Math.atan2(d[1], d[0]);
  const alpha = Math.acos(Math.min(1, dist / (2 * TH)));
  const knee = add(hip, mul([Math.cos(base + bend * alpha), Math.sin(base + bend * alpha)], TH));
  const fdir = Math.atan2(target[1] - knee[1], target[0] - knee[0]);
  const foot = add(knee, mul([Math.cos(fdir), Math.sin(fdir)], SH));
  return [knee, foot];
}

function solve(f) {
  // f: { t, a:[u,f], b?, l?:[t,s], m?, anchor:'hand1'|'elbow1'|'foot1'|'hip', at:[x,y](svg), ik?:[x,y](svg), ik2?, bend? }
  const a = f.a || [-90, -90], b = f.b || a, l = f.l || [-90, -90], m = f.m || l;
  // בונים יחסית לכתף (0,0) ואחר כך מזיזים לעוגן
  const s = [0, 0];
  const hip = sub(s, mul(dir(f.t), T));
  const e1 = add(s, mul(dir(a[0]), UA)), h1 = add(e1, mul(dir(a[1]), FA));
  const e2 = add(s, mul(dir(b[0]), UA)), h2 = add(e2, mul(dir(b[1]), FA));
  const head = add(s, mul(dir(f.t), NECK));
  let k1 = add(hip, mul(dir(l[0]), TH)), f1 = add(k1, mul(dir(l[1]), SH));
  let k2 = add(hip, mul(dir(m[0]), TH)), f2 = add(k2, mul(dir(m[1]), SH));
  let P = { s, hip, e1, h1, e2, h2, head, k1, f1, k2, f2 };
  const map = { hand1: 'h1', hand2: 'h2', elbow1: 'e1', foot1: 'f1', hip: 'hip', shoulder: 's' };
  const at = toUp(f.at);
  const off = sub(at, P[map[f.anchor || 'hand1']]);
  for (const k in P) P[k] = add(P[k], off);
  if (f.ik) {
    const tgt = toUp(f.ik);
    [P.k1, P.f1] = ik2(P.hip, tgt, f.bend ?? 1);
    if (!f.m) [P.k2, P.f2] = [P.k1, P.f1];
  }
  if (f.ik2) [P.k2, P.f2] = ik2(P.hip, toUp(f.ik2), f.bend ?? 1);
  return P;
}

const lerp = (x, y, k) => x + (y - x) * k;
const lerpArr = (x, y, k) => (x && y ? x.map((v, i) => lerp(v, y[i], k)) : x || y);
function mix(f, g, k) {
  const r = { ...f };
  r.t = lerp(f.t, g.t, k);
  for (const key of ['a', 'b', 'l', 'm', 'at', 'ik', 'ik2']) if (f[key] || g[key]) r[key] = lerpArr(f[key] || g[key], g[key] || f[key], k);
  if (!f.b && !g.b) delete r.b;
  if (!f.m && !g.m) delete r.m;
  if (!f.ik2 && !g.ik2) delete r.ik2;
  if (!f.ik && !g.ik) delete r.ik;
  return r;
}
const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

// ───────── ציוד ─────────
const EQ = {
  floor: () => `<line x1="0" y1="${GY}" x2="200" y2="${GY}" class="eq-floor"/>`,
  bar: (x, y) => `<line x1="${x - 45}" y1="${y}" x2="${x + 45}" y2="${y}" class="eq-bar"/><line x1="${x - 45}" y1="${y}" x2="${x - 45}" y2="${GY}" class="eq-post"/><line x1="${x + 45}" y1="${y}" x2="${x + 45}" y2="${GY}" class="eq-post"/>`,
  pbars: (x, y) => `<line x1="${x - 40}" y1="${y}" x2="${x + 40}" y2="${y}" class="eq-bar"/><line x1="${x - 32}" y1="${y}" x2="${x - 32}" y2="${GY}" class="eq-post"/><line x1="${x + 32}" y1="${y}" x2="${x + 32}" y2="${GY}" class="eq-post"/>`,
  wall: (x) => `<rect x="${x - 6}" y="10" width="6" height="${GY - 10}" class="eq-wall"/>`,
  pole: (x) => `<line x1="${x}" y1="8" x2="${x}" y2="${GY}" class="eq-pole"/>`,
  box: (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" class="eq-box"/>`,
  rope: (x, y1, y2) => `<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" class="eq-rope"/>`,
};

// ───────── הגדרות אנימציה ─────────
const BAR = [100, 28];
const HANG = { t: 90, a: [90, 90], l: [-92, -92], anchor: 'hand1', at: BAR };
const PB = [100, 80];
const SUPPORT = { t: 85, a: [-90, -90], l: [-100, -150], anchor: 'hand1', at: PB };
const HS = { t: -90, a: [-90, -90], l: [90, 90], anchor: 'hand1', at: [100, GY] };
const bar = ['bar', ...BAR];
const pbars = ['pbars', ...PB];

const MU_FRAMES = (at, low) => {
  const k1 = low ? { t: 140, a: [60, 60], anchor: 'hand1', at, ik: [at[0] + 38, GY] } : { t: 92, a: [90, 90], l: [-95, -95], anchor: 'hand1', at };
  const k2 = low ? { t: 120, a: [-45, 110], anchor: 'hand1', at, ik: [at[0] + 34, GY] } : { t: 120, a: [-45, 110], l: [-60, -60], anchor: 'hand1', at };
  const k3 = { t: 55, a: [-175, -60], l: [-100, -110], anchor: 'hand1', at, ...(low ? { ik: [at[0] + 26, GY] } : {}) };
  const k4 = { t: 80, a: [-95, -95], l: [-95, -95], anchor: 'hand1', at, ...(low ? { ik: [at[0] + 14, GY] } : {}) };
  return { frames: [k1, k2, k3, k4, k4, k1], durs: [700, 350, 500, 700, 1100] };
};

const flagArms = { a: [135, 135], b: [-135, -135], anchor: 'hand1', at: [60, 48] };
const pole = ['pole', 60];
const lever = (l, m, a = 70) => ({ t: 180, a: [a, a], l, m, anchor: 'hand1', at: BAR });
const blever = (l, m) => ({ t: 180, a: [42, 42], l, m, anchor: 'hand1', at: [100, 40] });
const planche = (l, m, a = -102, t = -4) => ({ t, a: [a, a], l, m, anchor: 'hand1', at: [110, GY] });
const lsit = (t, l, m) => ({ t, a: [-90, -90], l, m, anchor: 'hand1', at: PB });

export const ANIMS = {
  // דחיפה
  pushup: { eq: [], frames: [{ t: 24.6, a: [-85, -85], anchor: 'hand1', at: [130, GY], ik: [62, GY], bend: 1 }, { t: 8, a: [-150, -12], anchor: 'hand1', at: [130, GY], ik: [62, GY], bend: 1 }], durs: [1000, 1000] },
  incline_pushup: { eq: [['box', 118, 122, 34, 18]], frames: [{ t: 41.8, a: [-85, -85], anchor: 'hand1', at: [132, 122], ik: [76, GY] }, { t: 27.8, a: [-150, -12], anchor: 'hand1', at: [132, 122], ik: [76, GY] }], durs: [1000, 1000] },
  plank: { hold: true, eq: [], frames: [{ t: 12.4, a: [-90, 0], anchor: 'elbow1', at: [128, GY], ik: [60, GY] }] },
  hollow: { hold: true, eq: [], frames: [{ t: 168, a: [172, 172], l: [12, 12], anchor: 'hip', at: [105, GY - 4] }] },
  planche_lean: { hold: true, eq: [], frames: [{ t: 23.4, a: [-112, -112], anchor: 'hand1', at: [110, GY], ik: [52, GY] }] },
  // מקבילים
  support_hold: { hold: true, eq: [pbars], frames: [SUPPORT] },
  dip: { eq: [pbars], frames: [SUPPORT, { t: 65, a: [-170, -60], l: [-120, -170], anchor: 'hand1', at: PB }], durs: [1000, 1000] },
  dip_negative: { eq: [pbars], frames: [SUPPORT, { t: 65, a: [-170, -60], l: [-120, -170], anchor: 'hand1', at: PB }], durs: [3500, 700] },
  straight_bar_dip: { eq: [['bar', 100, 80]], frames: [{ t: 75, a: [-95, -95], l: [-80, -85], anchor: 'hand1', at: [100, 80] }, { t: 55, a: [-175, -55], l: [-75, -90], anchor: 'hand1', at: [100, 80] }], durs: [1000, 1000] },
  // משיכה
  dead_hang: { hold: true, eq: [bar], frames: [HANG] },
  scap_pull: { eq: [bar], frames: [HANG, { ...HANG, t: 99, a: [95, 95] }], durs: [800, 800] },
  pullup: { eq: [bar], frames: [{ ...HANG, l: [-85, -85] }, { t: 95, a: [-75, 95], l: [-82, -82], anchor: 'hand1', at: BAR }], durs: [1100, 1100] },
  pullup_negative: { eq: [bar], frames: [{ t: 95, a: [-75, 95], l: [-82, -82], anchor: 'hand1', at: BAR }, { ...HANG, l: [-85, -85] }], durs: [5000, 900] },
  chest_to_bar: { eq: [bar], frames: [{ ...HANG, l: [-85, -85] }, { t: 115, a: [-50, 105], l: [-70, -70], anchor: 'hand1', at: BAR }], durs: [1000, 1000] },
  archer_pullup: { eq: [bar], frames: [{ ...HANG, b: [100, 100] }, { t: 95, a: [-75, 95], b: [178, 178], l: [-82, -82], anchor: 'hand1', at: BAR }], durs: [1200, 1200] },
  towel_oap: { eq: [bar, ['rope', 104, 28, 62]], frames: [{ ...HANG, b: [80, 70] }, { t: 95, a: [-75, 95], b: [-60, 75], l: [-82, -82], anchor: 'hand1', at: BAR }], durs: [1300, 1300] },
  oap: { eq: [bar], frames: [{ ...HANG, b: [-80, -80] }, { t: 95, a: [-75, 95], b: [-100, -80], l: [-82, -82], anchor: 'hand1', at: BAR }], durs: [1400, 1400] },
  oap_negative: { eq: [bar], frames: [{ t: 95, a: [-75, 95], b: [-100, -80], l: [-82, -82], anchor: 'hand1', at: BAR }, { ...HANG, b: [-80, -80] }], durs: [4000, 900] },
  // חתירה
  incline_row: { eq: [['bar', 70, 68]], frames: [{ t: 140, a: [60, 60], anchor: 'hand1', at: [70, 68], ik: [110, GY], bend: -1 }, { t: 116, a: [-130, 75], anchor: 'hand1', at: [70, 68], ik: [110, GY], bend: -1 }], durs: [1000, 1000] },
  horizontal_row: { eq: [['pbars', 70, 100]], frames: [{ t: 172, a: [80, 80], anchor: 'hand1', at: [70, 100], ik: [136, GY], bend: -1 }, { t: 148, a: [-110, 80], anchor: 'hand1', at: [70, 100], ik: [136, GY], bend: -1 }], durs: [1000, 1000] },
  // רגליים
  squat: { eq: [], frames: [{ t: 90, a: [-10, -10], l: [-90, -90], anchor: 'foot1', at: [100, GY] }, { t: 55, a: [5, 5], l: [-15, -105], anchor: 'foot1', at: [100, GY] }], durs: [1000, 1000] },
  bulgarian: { eq: [['box', 52, 120, 30, 20]], frames: [{ t: 85, a: [-90, -90], l: [-80, -95], m: [-115, 170], anchor: 'foot1', at: [112, GY] }, { t: 80, a: [-90, -90], l: [-10, -100], m: [-110, 160], anchor: 'foot1', at: [112, GY] }], durs: [1100, 1100] },
  pistol: { eq: [], frames: [{ t: 88, a: [0, 0], l: [-90, -90], m: [-50, -50], anchor: 'foot1', at: [105, GY] }, { t: 50, a: [10, 10], l: [5, -110], m: [5, 5], anchor: 'foot1', at: [105, GY] }], durs: [1300, 1300] },
  box_pistol: { eq: [['box', 70, 121, 26, 19]], frames: [{ t: 88, a: [0, 0], l: [-90, -90], m: [-50, -50], anchor: 'foot1', at: [105, GY] }, { t: 52, a: [10, 10], l: [5, -110], m: [8, 8], anchor: 'foot1', at: [105, GY] }], durs: [1300, 1300] },
  // ליבה
  hanging_knee_raise: { eq: [bar], frames: [HANG, { ...HANG, t: 100, l: [20, -80] }], durs: [900, 900] },
  hanging_leg_raise: { eq: [bar], frames: [HANG, { ...HANG, t: 108, l: [2, 2] }], durs: [1000, 1000] },
  // L-sit
  tuck_lsit: { hold: true, eq: [pbars], frames: [lsit(95, [35, -80])] },
  one_leg_lsit: { hold: true, eq: [pbars], frames: [lsit(97, [2, 2], [35, -80])] },
  lsit: { hold: true, eq: [pbars], frames: [lsit(100, [0, 0])] },
  tuck_vsit: { hold: true, eq: [pbars], frames: [lsit(112, [65, -40])] },
  vsit: { hold: true, eq: [pbars], frames: [lsit(120, [50, 50])] },
  // עמידת ידיים
  wall_walk: { eq: [['wall', 60]], frames: [{ t: -2, a: [-70, -70], anchor: 'hand1', at: [140, GY], ik: [62, GY - 30], bend: 1 }, { t: -79, a: [-90, -90], anchor: 'hand1', at: [72, GY], ik: [63, GY - 101], bend: 1 }], durs: [2500, 2500] },
  chest_wall_hs: { hold: true, eq: [['wall', 92]], frames: [{ t: -85, a: [-90, -90], l: [95, 95], anchor: 'hand1', at: [100, GY] }] },
  kickup: { eq: [['wall', 118]], frames: [{ t: -20, a: [-90, -90], l: [-100, -100], m: [140, 140], anchor: 'hand1', at: [110, GY] }, { t: -92, a: [-90, -90], l: [88, 88], m: [86, 86], anchor: 'hand1', at: [110, GY] }], durs: [900, 1300] },
  cartwheel_bail: { eq: [], frames: [{ t: -90, a: [-90, -90], l: [90, 90], m: [92, 92], anchor: 'hand1', at: [110, GY] }, { t: -30, a: [-90, -90], l: [-100, -100], m: [150, 150], anchor: 'hand1', at: [110, GY] }], durs: [1200, 1200] },
  free_hs: { eq: [], frames: [{ ...HS, t: -88, l: [92, 92] }, { ...HS, t: -92, l: [88, 88] }], durs: [1400, 1400] },
  // HSPU
  pike_pushup: { eq: [], frames: [{ t: -20, a: [-70, -70], anchor: 'hand1', at: [130, GY], ik: [84, GY], bend: -1 }, { t: -35, a: [-170, -35], anchor: 'hand1', at: [130, GY], ik: [84, GY], bend: -1 }], durs: [1000, 1000] },
  box_pike: { eq: [['box', 40, 105, 40, 35]], frames: [{ t: -50, a: [-80, -80], anchor: 'hand1', at: [130, GY], ik: [70, 105], bend: -1 }, { t: -45, a: [-170, -35], anchor: 'hand1', at: [130, GY], ik: [70, 105], bend: -1 }], durs: [1000, 1000] },
  one_leg_box_pike: { eq: [['box', 40, 105, 40, 35]], frames: [{ t: -50, a: [-80, -80], m: [100, 100], anchor: 'hand1', at: [130, GY], ik: [70, 105], bend: -1 }, { t: -45, a: [-170, -35], m: [110, 110], anchor: 'hand1', at: [130, GY], ik: [70, 105], bend: -1 }], durs: [1000, 1000] },
  hspu_negative: { eq: [['wall', 95]], frames: [{ ...HS, l: [95, 95] }, { ...HS, a: [-160, -20], l: [95, 95] }], durs: [3000, 900] },
  wall_hspu: { eq: [['wall', 95]], frames: [{ ...HS, l: [95, 95] }, { ...HS, a: [-160, -20], l: [95, 95] }], durs: [1200, 1200] },
  free_hspu: { eq: [], frames: [{ ...HS }, { ...HS, a: [-160, -20] }], durs: [1600, 1600] },
  // Front lever
  tuck_fl: { hold: true, eq: [bar], frames: [lever([150, -10])] },
  adv_tuck_fl: { hold: true, eq: [bar], frames: [lever([90, 0])] },
  one_leg_fl: { hold: true, eq: [bar], frames: [lever([0, 0], [90, 0], 66)] },
  straddle_fl: { hold: true, eq: [bar], frames: [lever([4, 4], [-4, -4], 64)] },
  full_fl: { hold: true, eq: [bar], frames: [lever([0, 0], [0, 0], 62)] },
  // Back lever
  german_hang: { hold: true, eq: [bar], frames: [{ t: 70, a: [125, 125], l: [-80, -130], anchor: 'hand1', at: BAR }] },
  tuck_bl: { hold: true, eq: [['bar', 100, 40]], frames: [blever([-150, 10])] },
  adv_tuck_bl: { hold: true, eq: [['bar', 100, 40]], frames: [blever([-90, 0])] },
  straddle_bl: { hold: true, eq: [['bar', 100, 40]], frames: [blever([4, 4], [-4, -4])] },
  full_bl: { hold: true, eq: [['bar', 100, 40]], frames: [blever([0, 0], [0, 0])] },
  // Planche
  frog_stand: { hold: true, eq: [], frames: [{ t: -10, a: [-100, -80], l: [-35, 160], anchor: 'hand1', at: [100, GY] }] },
  tuck_planche: { hold: true, eq: [], frames: [planche([-45, 170])] },
  adv_tuck_planche: { hold: true, eq: [], frames: [planche([-90, 180])] },
  straddle_planche: { hold: true, eq: [], frames: [planche([182, 182], [178, 178], -106, 0)] },
  full_planche: { hold: true, eq: [], frames: [planche([180, 180], [180, 180], -108, 0)] },
  // דגל
  vertical_flag: { hold: true, eq: [pole], frames: [{ ...flagArms, at: [60, 92], t: -90, l: [90, 90] }] },
  tuck_flag_negative: { eq: [pole], frames: [{ ...flagArms, at: [60, 92], t: -90, l: [90, 90] }, { ...flagArms, at: [60, 60], t: -180, l: [40, -40] }], durs: [3000, 1000] },
  one_knee_flag: { hold: true, eq: [pole], frames: [{ ...flagArms, t: -180, l: [0, 0], m: [40, -40] }] },
  straddle_flag: { hold: true, eq: [pole], frames: [{ ...flagArms, t: -180, l: [6, 6], m: [-6, -6] }] },
  full_flag: { hold: true, eq: [pole], frames: [{ ...flagArms, t: -180, l: [0, 0] }] },

  // ───── רשות ─────
  beast_crawl: { eq: [], frames: [
    { t: 0, a: [-92, -92], anchor: 'hand1', at: [122, GY], ik: [74, GY], bend: 1 },
    { t: 2, a: [-80, -95], anchor: 'hand1', at: [132, GY], ik: [80, GY], bend: 1 }], durs: [700, 700] },
  crab_reach: { eq: [], frames: [
    { t: 120, a: [-115, -115], b: [-115, -115], anchor: 'hand1', at: [70, GY], ik: [128, GY], bend: 1 },
    { t: 165, a: [-100, -100], b: [175, 175], anchor: 'hand1', at: [70, GY], ik: [128, GY], bend: 1 }], durs: [1100, 1100] },
  underswitch: { eq: [], frames: [
    { t: 0, a: [-92, -92], anchor: 'hand1', at: [122, GY], ik: [74, GY], bend: 1 },
    { t: 35, a: [-100, -100], b: [60, 60], l: [-10, -10], anchor: 'hand1', at: [122, GY], ik2: [70, GY], bend: 1 }], durs: [900, 900] },
  lateral_ape: { eq: [], frames: [
    { t: 40, a: [-80, -80], l: [-20, -110], anchor: 'foot1', at: [90, GY] },
    { t: 10, a: [-90, -90], l: [40, -60], anchor: 'hand1', at: [118, GY] }], durs: [700, 700] },
  kip_up: { eq: [], frames: [
    { t: 180, a: [175, 120], l: [110, 110], anchor: 'hip', at: [100, GY - 4] },
    { t: 120, a: [-150, -150], l: [40, -30], anchor: 'hip', at: [100, GY - 30] },
    { t: 75, a: [0, 0], l: [-40, -120], anchor: 'foot1', at: [110, GY] }], durs: [700, 500, 1000] },
  clap_pushup: { eq: [], frames: [
    { t: 24.6, a: [-85, -85], anchor: 'hand1', at: [130, GY], ik: [62, GY] },
    { t: 8, a: [-150, -12], anchor: 'hand1', at: [130, GY], ik: [62, GY] },
    { t: 36, a: [-40, -40], anchor: 'hand1', at: [148, GY - 16], ik: [62, GY] }], durs: [800, 350, 700] },
  bar_traverse: { eq: [['bar', 100, 28]], frames: [
    { t: 90, a: [90, 90], b: [70, 70], l: [-92, -92], anchor: 'hand1', at: [86, 28] },
    { t: 90, a: [110, 110], b: [90, 90], l: [-88, -88], anchor: 'hand2', at: [114, 28] }], durs: [900, 900] },
  explosive_pullup: { eq: [bar], frames: [{ ...HANG, l: [-85, -85] }, { t: 105, a: [-30, 110], l: [-75, -75], anchor: 'hand1', at: BAR }], durs: [550, 1200] },
  typewriter: { eq: [['bar', 100, 28]], frames: [
    { t: 95, a: [-75, 95], b: [178, 178], l: [-82, -82], anchor: 'hand1', at: [118, 28] },
    { t: 95, a: [0, 0], b: [-75, 95], l: [-82, -82], anchor: 'hand2', at: [82, 28] }], durs: [1200, 1200] },
  clap_pullup: { eq: [bar], frames: [
    { ...HANG, l: [-85, -85] },
    { t: 105, a: [-30, 110], l: [-75, -75], anchor: 'hand1', at: BAR },
    { t: 100, a: [-10, -10], l: [-80, -80], anchor: 'shoulder', at: [96, 26] }], durs: [550, 300, 900] },
  around_world: { eq: [bar], frames: [
    { t: 95, a: [-75, 95], l: [-82, -82], anchor: 'hand1', at: BAR },
    { t: 75, a: [-110, 70], l: [-92, -92], anchor: 'hand1', at: BAR },
    { t: 115, a: [-45, 110], l: [-72, -72], anchor: 'hand1', at: BAR }], durs: [900, 900, 900] },

  // ───── היברידי ─────
  squat_jump: { eq: [], frames: [
    { t: 90, a: [-80, -80], l: [-90, -90], anchor: 'foot1', at: [100, GY] },
    { t: 55, a: [-120, -120], l: [-15, -105], anchor: 'foot1', at: [100, GY] },
    { t: 92, a: [100, 100], l: [-92, -92], anchor: 'foot1', at: [100, GY - 24] }], durs: [600, 300, 700] },
  tuck_jump: { eq: [], frames: [
    { t: 90, a: [-80, -80], l: [-90, -90], anchor: 'hip', at: [100, GY - 38] },
    { t: 60, a: [-110, -110], l: [-15, -105], anchor: 'hip', at: [96, GY - 23] },
    { t: 90, a: [10, 10], l: [30, -95], anchor: 'hip', at: [100, GY - 64] }], durs: [500, 300, 600] },
  jump_rope: { eq: [], holds: 'rope', frames: [
    { t: 90, a: [-70, -20], l: [-90, -90], anchor: 'foot1', at: [100, GY] },
    { t: 90, a: [-70, -20], l: [-92, -95], anchor: 'foot1', at: [100, GY - 7] }], durs: [220, 220] },
  mountain_climber: { eq: [], frames: [
    { t: 22, a: [-88, -88], anchor: 'hand1', at: [130, GY], ik: [104, GY - 12], ik2: [64, GY], bend: 1 },
    { t: 22, a: [-88, -88], anchor: 'hand1', at: [130, GY], ik: [64, GY], ik2: [104, GY - 12], bend: 1 }], durs: [300, 300] },
  kb_swing: { eq: [], holds: 'kb', frames: [
    { t: 30, a: [-115, -115], l: [-75, -100], anchor: 'foot1', at: [100, GY] },
    { t: 92, a: [5, 5], l: [-90, -90], anchor: 'foot1', at: [100, GY] }], durs: [600, 600] },
  incline_plyo: { eq: [['box', 118, 122, 34, 18]], frames: [
    { t: 41.8, a: [-85, -85], anchor: 'hand1', at: [132, 122], ik: [76, GY] },
    { t: 27.8, a: [-150, -12], anchor: 'hand1', at: [132, 122], ik: [76, GY] },
    { t: 50, a: [-45, -45], anchor: 'hand1', at: [140, 110], ik: [76, GY] }], durs: [700, 300, 600] },
  burpee: { eq: [], frames: [
    { t: 90, a: [-90, -90], l: [-90, -90], anchor: 'foot1', at: [80, GY] },
    { t: 25, a: [-95, -95], l: [-20, -110], anchor: 'foot1', at: [80, GY] },
    { t: 22, a: [-88, -88], l: [202, 202], anchor: 'foot1', at: [80, GY] },
    { t: 25, a: [-95, -95], l: [-20, -110], anchor: 'foot1', at: [80, GY] },
    { t: 92, a: [95, 95], l: [-90, -90], anchor: 'foot1', at: [80, GY - 22] }], durs: [400, 400, 450, 400, 700] },
  db_row: { eq: [['box', 112, 112, 60, 28]], holds: 'db', frames: [
    { t: 8, a: [-90, -90], b: [-88, -88], l: [-80, -95], anchor: 'foot1', at: [86, GY] },
    { t: 8, a: [165, -80], b: [-88, -88], l: [-80, -95], anchor: 'foot1', at: [86, GY] }], durs: [900, 900] },
  goblet_squat: { eq: [], holds: 'kb', frames: [
    { t: 90, a: [-60, 115], l: [-90, -90], anchor: 'foot1', at: [100, GY] },
    { t: 60, a: [-40, 120], l: [-12, -105], anchor: 'foot1', at: [100, GY] }], durs: [1300, 900] },
  farmer_carry: { eq: [], holds: 'db2', frames: [
    { t: 90, a: [-92, -92], b: [-88, -88], l: [-75, -95], m: [-105, -110], anchor: 'hip', at: [100, GY - 36] },
    { t: 90, a: [-88, -88], b: [-92, -92], l: [-105, -110], m: [-75, -95], anchor: 'hip', at: [100, GY - 36] }], durs: [500, 500] },
  toes_to_bar: { eq: [bar], frames: [HANG, { ...HANG, t: 125, l: [55, 55] }], durs: [900, 900] },
  jump_lunge: { eq: [], frames: [
    { t: 88, a: [-60, -120], l: [-25, -95], m: [-115, -175], anchor: 'hip', at: [100, GY - 24] },
    { t: 90, a: [-90, -90], l: [-80, -100], m: [-100, -120], anchor: 'hip', at: [100, GY - 50] },
    { t: 88, a: [-120, -60], l: [-115, -175], m: [-25, -95], anchor: 'hip', at: [100, GY - 24] }], durs: [450, 450, 700] },
  weighted_dip: { eq: [pbars], holds: 'plate', frames: [SUPPORT, { t: 65, a: [-170, -60], l: [-120, -170], anchor: 'hand1', at: PB }], durs: [1100, 1100] },
  ball_slam: { eq: [], holds: 'ball', frames: [
    { t: 95, a: [100, 95], l: [-90, -90], anchor: 'foot1', at: [100, GY] },
    { t: 40, a: [-50, -50], l: [-40, -110], anchor: 'foot1', at: [100, GY] }], durs: [500, 700] },
  skin_the_cat: { eq: [bar], frames: [
    { ...HANG },
    { t: -70, a: [95, 95], l: [100, -60], anchor: 'hand1', at: BAR },
    { t: 70, a: [125, 125], l: [-80, -130], anchor: 'hand1', at: BAR }], durs: [1200, 1200, 1400] },
  weighted_pullup: { eq: [bar], holds: 'plate', frames: [{ ...HANG, l: [-85, -85] }, { t: 95, a: [-75, 95], l: [-82, -82], anchor: 'hand1', at: BAR }], durs: [1200, 1200] },
  weighted_mu: { eq: [bar], holds: 'plate', ...MU_FRAMES(BAR, false) },
  weighted_pistol: { eq: [], holds: 'kb', frames: [{ t: 88, a: [-40, 120], l: [-90, -90], m: [-50, -50], anchor: 'foot1', at: [105, GY] }, { t: 50, a: [-20, 120], l: [5, -110], m: [5, 5], anchor: 'foot1', at: [105, GY] }], durs: [1300, 1300] },
  dragon_flag: { eq: [['box', 30, 118, 90, 22]], frames: [
    { t: -125, a: [168, 168], l: [55, 55], anchor: 'shoulder', at: [52, 114] },
    { t: -165, a: [168, 168], l: [15, 15], anchor: 'shoulder', at: [52, 114] }], durs: [2200, 1200] },
  handstand_walk: { eq: [], frames: [
    { t: -88, a: [-92, -92], b: [-80, -80], l: [92, 92], anchor: 'hand1', at: [86, GY] },
    { t: -86, a: [-100, -100], b: [-90, -90], l: [94, 94], anchor: 'hand2', at: [112, GY] }], durs: [600, 600] },
  windshield: { eq: [bar], frames: [{ ...HANG, t: 120, l: [62, 62], m: [48, 48] }, { ...HANG, t: 112, l: [45, 45], m: [65, 65] }], durs: [900, 900] },
  clap_dips: { eq: [pbars], frames: [SUPPORT, { t: 65, a: [-170, -60], l: [-120, -170], anchor: 'hand1', at: PB }, { t: 85, a: [-60, -60], l: [-100, -150], anchor: 'hand1', at: [104, 66] }], durs: [800, 350, 700] },
  l_sit_pullup: { eq: [bar], frames: [{ ...HANG, t: 95, l: [-2, -2] }, { t: 100, a: [-75, 95], l: [-5, -5], anchor: 'hand1', at: BAR }], durs: [1200, 1200] },
  // Muscle-up
  muscle_up: { eq: [bar], ...MU_FRAMES(BAR, false) },
  low_bar_transition: { eq: [['bar', 100, 102]], ...MU_FRAMES([100, 102], true) },
};

function drawEq(eq) {
  let out = EQ.floor();
  for (const e of eq) if (e) out += EQ[e[0]](...e.slice(1));
  return out;
}

function figure(P, holds) {
  const L = (p, q, cls) => { const A = toSvg(p), B = toSvg(q); return `<line x1="${A[0].toFixed(1)}" y1="${A[1].toFixed(1)}" x2="${B[0].toFixed(1)}" y2="${B[1].toFixed(1)}" class="${cls}"/>`; };
  const h = toSvg(P.head);
  return [
    L(P.s, P.e2, 'fg far'), L(P.e2, P.h2, 'fg far'), L(P.hip, P.k2, 'fg far'), L(P.k2, P.f2, 'fg far'),
    L(P.hip, P.s, 'fg torso'),
    L(P.hip, P.k1, 'fg'), L(P.k1, P.f1, 'fg'),
    L(P.s, P.e1, 'fg'), L(P.e1, P.h1, 'fg'),
    `<circle cx="${h[0].toFixed(1)}" cy="${h[1].toFixed(1)}" r="${HEAD}" class="fg-head"/>`,
    holdsSvg(P, holds),
  ].join('');
}

function holdsSvg(P, holds) {
  if (!holds) return '';
  const c = (p, r, cls) => { const q = toSvg(p); return `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="${r}" class="${cls}"/>`; };
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  if (holds === 'kb') return c(P.h1, 5.5, 'eq-kb');
  if (holds === 'ball') return c(P.h1, 7, 'eq-ball');
  if (holds === 'db') return c(P.h1, 4.5, 'eq-kb');
  if (holds === 'db2') return c(P.h1, 4.5, 'eq-kb') + c(P.h2, 4.5, 'eq-kb');
  if (holds === 'plate') return c([P.hip[0], P.hip[1] - 9], 6, 'eq-plate');
  if (holds === 'rope') {
    const a = toSvg(P.h1), f = toSvg(P.f1);
    return `<path d="M${a[0]} ${a[1]} Q ${f[0] + 30} ${f[1] + 14} ${a[0] - 4} ${a[1]}" class="eq-rope2"/>`;
  }
  return '';
}

// יוצר אלמנט אנימציה ומחזיר פונקציית ניקוי
export function mountAnim(container, animId, opts = {}) {
  const def = ANIMS[animId];
  if (!def) { container.innerHTML = ''; return () => {}; }
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 200 150');
  svg.setAttribute('class', 'anim-svg');
  const eqG = document.createElementNS(svgNS, 'g');
  eqG.innerHTML = drawEq(def.eq || []);
  const figG = document.createElementNS(svgNS, 'g');
  svg.append(eqG, figG);
  container.innerHTML = '';
  container.appendChild(svg);
  if (def.hold) {
    const badge = document.createElement('div');
    badge.className = 'anim-badge';
    badge.textContent = '⏱ החזקה';
    container.appendChild(badge);
  }

  const frames = def.frames;
  const durs = def.durs || [];
  const total = def.hold ? 2400 : durs.reduce((s, d) => s + d, 0);
  let raf = 0, start = performance.now(), alive = true;

  function poseAt(time) {
    if (def.hold) {
      // "נשימה" עדינה סביב התנוחה
      const k = (Math.sin((time / total) * Math.PI * 2) + 1) / 2;
      const f = frames[0];
      return mix(f, { ...f, t: f.t + 1.2 }, k);
    }
    let t = time % total;
    for (let i = 0; i < durs.length; i++) {
      if (t <= durs[i]) {
        const a = frames[i], b = frames[(i + 1) % frames.length];
        return mix(a, b, ease(t / durs[i]));
      }
      t -= durs[i];
    }
    return frames[0];
  }

  function tick(now) {
    if (!alive) return;
    if (!container.isConnected) { alive = false; return; }
    figG.innerHTML = figure(solve(poseAt(now - start)), def.holds);
    raf = requestAnimationFrame(tick);
  }
  if (opts.static) figG.innerHTML = figure(solve(poseAt(def.hold ? 0 : (durs[0] || 0))), def.holds);
  else raf = requestAnimationFrame(tick);
  return () => { alive = false; cancelAnimationFrame(raf); };
}
