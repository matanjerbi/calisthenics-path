import { EX, TRACK, LADDER, ladderIndex, OPTIONAL } from './data/exercises.js';
import { isDone, lastSetsFor, state } from './state.js';

const SKILL_TRACKS = ['hs', 'flag', 'planche', 'fl', 'bl', 'mu', 'lsit'];
const order = (ex) => (SKILL_TRACKS.includes(EX[ex].track) ? 0 : 1);

const ytq = (q) => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
export const WARMUP = [
  { t: 'סיבובי כתפיים וזרועות – 30 שנ\'', yt: ytq('arm circles shoulder warm up') },
  { t: 'הכנת מפרקי כף יד (על הרצפה, לפנים ולאחור) – 1 דק\'', yt: ytq('GMB wrist warm up calisthenics') },
  { t: 'משיכות שכמות על המוט ×10', yt: ytq('scapular pull ups tutorial') },
  { t: 'Cat-camel (גב חתול-גמל) ×10', yt: ytq('cat camel exercise') },
  { t: 'סקוואט עמוק ×10', yt: ytq('deep bodyweight squat warm up') },
  { t: 'שכיבות סמיכה קלות ×5', yt: ytq('push up warm up form') },
];

function itemFor(c, sets = 3) {
  const ex = EX[c.ex];
  const skill = SKILL_TRACKS.includes(ex.track);
  if (ex.unit === 'sec') {
    return { ex: c.ex, sets, unit: 'sec', target: c.v, rest: skill ? 120 : 90,
      text: `${sets} × החזקה מקסימלית נקייה · יעד ${c.v} שנ'${ex.side ? ' לכל צד' : ''}` };
  }
  return { ex: c.ex, sets, unit: 'reps', target: c.v, rest: skill ? 150 : 90,
    text: `${sets} × מקסימום חזרות נקיות · יעד ${c.v}${ex.side ? ' לכל צד' : ''}` };
}

function assistFor(c) {
  // ליעד קשה במיוחד (חזרה ראשונה / החזקה קצרה) מוסיפים את השלב הקודם בסולם לבניית כוח
  const ex = EX[c.ex];
  const lad = LADDER[ex.track];
  const i = ladderIndex(c.ex);
  if (i <= 0) return null;
  const hard = (ex.unit === 'reps' && c.v <= 3) || (ex.unit === 'sec' && c.v <= 5);
  if (!hard) return null;
  const prev = EX[lad[i - 1]];
  if (prev.unit === 'sec') return { ex: prev.id, sets: 3, unit: 'sec', target: 20, rest: 90, assist: true, text: '3 × 10–20 שנ\' · בניית כוח לשלב הבא' };
  return { ex: prev.id, sets: 3, unit: 'reps', target: 5, rest: 90, assist: true, text: '3 × 3–5 חזרות נקיות · בניית כוח לשלב הבא' };
}

export function buildWorkouts(st) {
  const open = st.c.filter((c) => !isDone(st.id, c.ex));
  const list = (open.length ? open : st.c).slice().sort((a, b) => order(a.ex) - order(b.ex));
  const items = [];
  for (const c of list) {
    const as = assistFor(c);
    if (as && !list.some((x) => x.ex === as.ex)) items.push(as);
    items.push(itemFor(c));
  }
  const A = items.filter((it) => TRACK[EX[it.ex].track].group === 'A');
  const B = items.filter((it) => TRACK[EX[it.ex].track].group === 'B');
  const out = [];
  if (A.length && B.length && items.length > 4) {
    out.push({ key: `${st.id}-A`, title: 'אימון A · משיכה, רגליים ומיומנויות מוט', items: A });
    out.push({ key: `${st.id}-B`, title: 'אימון B · דחיפה, ליבה ועמידת ידיים', items: B });
  } else {
    out.push({ key: `${st.id}-F`, title: 'אימון מלא לתחנה', items });
  }
  // תרגילי רשות: זרימה בהתחלה ופריסטייל בסוף – מתחלפים בין אימונים
  if (state().freestyle) {
    const flows = optionalFor(st.id).filter((e) => e.kind === 'flow');
    const frees = optionalFor(st.id).filter((e) => e.kind === 'free');
    const rot = state().sessions.length;
    out.forEach((w, k) => {
      if (flows.length) w.items.unshift(optItem(flows[(rot + k) % flows.length]));
      if (frees.length) w.items.push(optItem(frees[(rot + k) % frees.length]));
    });
  }
  // אימון יומי קצר – 3 תרגילים, 2 סטים
  const short = list.slice(0, 3).map((c) => ({ ...itemFor(c, 2), rest: 60 }));
  out.push({ key: `${st.id}-S`, title: 'אימון יומי קצר · ~10 דק\'', items: short, short: true });
  return out;
}

export function estimateMinutes(w) {
  let sec = 0;
  for (const it of w.items) sec += it.sets * ((it.unit === 'sec' ? Math.min(it.target, 30) : 40) + it.rest);
  return Math.round(sec / 60) + (w.short ? 0 : 8);
}

// התקדמות חכמה: יעד לכל סט לפי האימון הקודם (double progression פשוט)
export function suggestFor(it) {
  const [last, prev] = lastSetsFor(it.ex, 2);
  const sec = it.unit === 'sec';
  if (!last) {
    const base = sec ? Math.min(it.target, 10) : Math.min(it.target, 5);
    return { sets: Array(it.sets).fill(base), last: null, mode: 'first', note: 'פעם ראשונה – התחל בנוח ושמור על ביצוע נקי' };
  }
  const best = (a) => Math.max(...a);
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  // אם האימון האחרון היה חלש מזה שלפניו – לא מעלים, חוזרים על אותם מספרים
  const regressed = prev && (best(last) < best(prev) || sum(last) < sum(prev) * 0.85);
  const step = (v) => (regressed ? 0 : sec ? (v < 10 ? 1 : v < 30 ? 2 : 3) : 1);
  const sets = Array.from({ length: it.sets }, (_, i) => {
    const v = last[i] ?? last[last.length - 1];
    return Math.max(1, v + step(v));
  });
  let note = regressed ? 'האימון הקודם היה קשה יותר – היום שומרים על אותם מספרים' : sec ? 'עוד קצת זמן בכל החזקה מהפעם הקודמת' : 'חזרה אחת יותר מהפעם הקודמת בכל סט';
  if (best(last) >= it.target) note = '🎯 בפעם הקודמת כבר עמדת ביעד – אם הביצוע היה נקי, סמן הצלחה!';
  return { sets, last, mode: regressed ? 'hold' : 'up', note };
}

export const optionalFor = (stationId) => OPTIONAL.filter((e) => e.min <= stationId);
export const optionalLocked = (stationId) => OPTIONAL.filter((e) => e.min > stationId);
export function optItem(e) {
  return { ex: e.id, sets: e.rx.sets, unit: e.unit, target: e.rx.target, rest: e.rx.rest, text: e.rx.text, optional: true };
}
