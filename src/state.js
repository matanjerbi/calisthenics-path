import { STATIONS, condKey } from './data/stations.js';
import { EX, LADDER, ladderIndex, TRACKS } from './data/exercises.js';

const KEY = 'calisthenics-path-v1';

const fresh = () => ({
  v: 1,
  onboarded: false,
  done: {},          // { "stationId:exId": ISO date }
  sessions: [],      // [{ id, date, station, title, items: [{ ex, sets: [n] }] }]
  placement: null,   // { trackId: { ex, v } }
  reminders: { enabled: false, days: [1, 3, 5], time: '19:00' },
  lastWorkout: null,
  optSel: {},        // { stationId: [exId] } תרגילי רשות שנבחרו לאימונים
});

let S = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...fresh(), ...JSON.parse(raw) };
  } catch (e) { /* */ }
  return fresh();
}
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* */ } }
export const state = () => S;
export function resetAll() { S = fresh(); save(); }
export function importState(json) { const o = JSON.parse(json); if (!o || typeof o !== 'object' || !o.done) throw new Error('bad'); S = { ...fresh(), ...o }; save(); }
export const exportState = () => JSON.stringify(S);

export const isDone = (sid, ex) => !!S.done[condKey(sid, ex)];
export const stationDone = (st) => st.c.every((c) => isDone(st.id, c.ex));
export const stationProgress = (st) => st.c.filter((c) => isDone(st.id, c.ex)).length;
export function currentStationId() {
  const st = STATIONS.find((s) => !stationDone(s));
  return st ? st.id : STATIONS.length + 1; // 29 = הכול הושלם
}
export function statusMap() {
  const cur = currentStationId();
  const m = {};
  for (const s of STATIONS) m[s.id] = stationDone(s) ? 'done' : s.id === cur ? 'current' : s.id < cur ? 'current' : 'locked';
  return m;
}
export function setDone(sid, ex, val = true) {
  const k = condKey(sid, ex);
  if (val) S.done[k] = S.done[k] || new Date().toISOString();
  else delete S.done[k];
  save();
}

// מבחן מיקום: לכל מסלול – התרגיל הקשה ביותר + כמה
export function applyPlacement(placement) {
  S.placement = placement;
  for (const st of STATIONS) {
    for (const c of st.c) {
      const tr = EX[c.ex].track;
      const ans = placement[tr];
      if (!ans || !ans.ex) continue;
      const ai = LADDER[tr].indexOf(ans.ex), ci = ladderIndex(c.ex);
      if (ai > ci || (ai === ci && Number(ans.v) >= c.v)) setDone(st.id, c.ex, true);
    }
  }
  S.onboarded = true;
  save();
}

export function addSession(sess) {
  S.sessions.unshift(sess);
  S.lastWorkout = sess.key || null;
  save();
}

export function deleteSession(id) {
  S.sessions = S.sessions.filter((x) => x.id !== id);
  save();
}

export function lastSetsFor(exId, n = 2) {
  const out = [];
  for (const s of S.sessions) {
    const it = s.items.find((i) => i.ex === exId);
    if (it && it.sets.length) { out.push(it.sets); if (out.length >= n) break; }
  }
  return out; // [האחרון, זה שלפניו]
}

export const optSelected = (sid) => S.optSel?.[sid] || [];
export function toggleOpt(sid, exId) {
  S.optSel = S.optSel || {};
  const cur = new Set(S.optSel[sid] || []);
  cur.has(exId) ? cur.delete(exId) : cur.add(exId);
  S.optSel[sid] = [...cur];
  save();
  return cur.has(exId);
}

export function bestFor(exId) {
  let best = 0, date = null;
  for (const s of S.sessions) for (const it of s.items) if (it.ex === exId) for (const v of it.sets) if (v > best) { best = v; date = s.date; }
  return { best, date };
}
export function seriesFor(exId) {
  const out = [];
  for (const s of [...S.sessions].reverse()) {
    const it = s.items.find((i) => i.ex === exId);
    if (it && it.sets.length) out.push({ date: s.date, v: Math.max(...it.sets) });
  }
  return out;
}
export { TRACKS };
