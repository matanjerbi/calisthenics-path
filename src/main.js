import './styles.css';
import { Capacitor } from '@capacitor/core';
import { Mountain } from './mountain.js';
import { mountAnim } from './anim.js';
import { EX, TRACKS, TRACK, LADDER, unitLabel, KIND, optRx } from './data/exercises.js';
import { STATIONS, ZONES, zoneOf } from './data/stations.js';
import * as store from './state.js';
import { FOCUS, REGIONS, regionNames } from './data/focus.js';
import { bodyMap } from './bodymap.js';
import { activeFor } from './data/muscles.js';
const mapOf = (id) => ({ main: FOCUS[id].main, active: activeFor(ST(id)) });
import { buildWorkouts, estimateMinutes, WARMUP, suggestFor, optionalFor } from './workout.js';

const $ = (sel, root = document) => root.querySelector(sel);
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const ST = (id) => STATIONS.find((s) => s.id === id);
const fmtDate = (iso) => new Date(iso).toLocaleDateString('he-IL', { day: 'numeric', month: 'short' });
const native = Capacitor.isNativePlatform();
const planLine = (it) => { const g = suggestFor(it); return g.last ? `<br><span class="plan">📈 בפעם הקודמת <span dir="ltr">${g.last.join(' · ')}</span> ← היום <span dir="ltr">${g.sets.join(' · ')}</span></span>` : ''; };
const warmLi = (w) => `<li class="wl"><span>${w.t}</span><button class="yt-mini" data-yt="${w.yt}" aria-label="הדגמה ביוטיוב">▶</button></li>`;
const bindYt = (root) => root.querySelectorAll('[data-yt]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); openUrl(b.dataset.yt); });

const app = $('#app');
app.innerHTML = `
  <div id="view-map" class="view active">
    <div id="map3d"></div>
    <div class="hud-top">
      <div class="brand">⛰️ Calisthenics Path</div>
      <div class="level-chip" id="levelChip"></div>
      <div class="pbar"><div id="pfill"></div></div>
    </div>
    <button class="fab" id="btnMe" title="התחנה שלי">📍</button>
    <div class="drag-hint" id="dragHint">גרור למעלה כדי לטפס ↑</div>
    <div class="station-card" id="stationCard"></div>
  </div>
  <div id="view-today" class="view page"></div>
  <div id="view-history" class="view page"></div>
  <div id="view-settings" class="view page"></div>
  <nav class="tabs" id="tabs">
    <button data-tab="map" class="on"><span>⛰️</span>מסלול</button>
    <button data-tab="today"><span>🔥</span>אימון היום</button>
    <button data-tab="history"><span>📈</span>היסטוריה</button>
    <button data-tab="settings"><span>⚙️</span>הגדרות</button>
  </nav>
  <div id="layer"></div>
  <div id="toast"></div>
`;

// ───────── שכבות (Overlays) ─────────
const stack = [];
function openLayer(node, { onClose } = {}) {
  const wrap = el(`<div class="overlay"></div>`);
  wrap.appendChild(node);
  // הגנה מ"לחיצת רפאים": בחצי השנייה הראשונה המסך החדש לא מגיב לנגיעות
  wrap.style.pointerEvents = 'none';
  setTimeout(() => { wrap.style.pointerEvents = ''; }, 400);
  $('#layer').appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add('in'));
  const entry = { wrap, onClose };
  stack.push(entry);
  return () => closeLayer(entry);
}
function closeLayer(entry = stack[stack.length - 1]) {
  if (!entry) return false;
  const i = stack.indexOf(entry);
  if (i < 0) return false;
  stack.splice(i, 1);
  entry.wrap.classList.remove('in');
  setTimeout(() => entry.wrap.remove(), 260);
  entry.onClose && entry.onClose();
  return true;
}
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2200);
}
function confirmBox(title, text, okText = 'אישור', cancelText = 'ביטול') {
  return new Promise((res) => {
    const n = el(`<div class="dialog"><h3>${title}</h3><p>${text}</p><div class="row end"><button class="btn ghost" data-a="0">${cancelText}</button><button class="btn" data-a="1">${okText}</button></div></div>`);
    const close = openLayer(n, { onClose: () => res(false) });
    n.querySelectorAll('button').forEach((b) => b.onclick = () => { const v = b.dataset.a === '1'; res(v); close(); });
  });
}
function choiceBox(title, text, options) {
  // options: [{ label, value, cls }]
  return new Promise((res) => {
    const n = el(`<div class="dialog"><h3>${title}</h3><p>${text}</p><div class="col">${options.map((o, i) => `<button class="btn full ${o.cls || ''}" data-i="${i}">${o.label}</button>`).join('')}</div></div>`);
    const close = openLayer(n, { onClose: () => res(null) });
    n.querySelectorAll('button').forEach((b) => b.onclick = () => { const v = options[+b.dataset.i].value; res(v); close(); });
  });
}
function beep(freq = 880, ms = 160) {
  try {
    const ac = beep.ac || (beep.ac = new (window.AudioContext || window.webkitAudioContext)());
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.value = freq; o.connect(g); g.connect(ac.destination);
    g.gain.setValueAtTime(0.25, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + ms / 1000);
    o.start(); o.stop(ac.currentTime + ms / 1000);
  } catch (e) { /* */ }
  try { navigator.vibrate && navigator.vibrate(120); } catch (e) { /* */ }
}
let wakeSentinel = null;
async function keepAwake(on) {
  try {
    if (native) {
      const { KeepAwake } = await import('@capacitor-community/keep-awake');
      if (on) await KeepAwake.keepAwake(); else await KeepAwake.allowSleep();
    } else if ('wakeLock' in navigator) {
      if (on && !wakeSentinel) wakeSentinel = await navigator.wakeLock.request('screen');
      if (!on && wakeSentinel) { await wakeSentinel.release(); wakeSentinel = null; }
    }
  } catch (e) { /* */ }
}
function openUrl(url) {
  if (native) window.location.href = url; else window.open(url, '_blank');
}

// ───────── מפה ─────────
let mountain = null;
let focused = 1;
function initMap() {
  mountain = new Mountain($('#map3d'), {
    onSelect: (id) => openStation(id),
    onFocus: (id) => { focused = id; renderStationCard(); },
  });
  window.__app = { mountain, store };
  refreshMap(true);
  let hintHidden = false;
  $('#map3d').addEventListener('pointerdown', () => { if (!hintHidden) { hintHidden = true; $('#dragHint').classList.add('hide'); } });
  $('#btnMe').onclick = () => mountain.focusStation(Math.min(store.currentStationId(), STATIONS.length));
}
function refreshMap(instant = false) {
  const cur = store.currentStationId();
  const curC = Math.min(cur, STATIONS.length);
  mountain.setStatus(store.statusMap(), curC);
  if (instant) mountain.focusStation(curC, true);
  const doneCount = STATIONS.filter(store.stationDone).length;
  const z = zoneOf(curC);
  $('#levelChip').innerHTML = cur > STATIONS.length ? '🏆 כבשת את הפסגה!' : `תחנה <b>${cur}</b>/28 · ${z.he}`;
  $('#pfill').style.width = `${(doneCount / STATIONS.length) * 100}%`;
  renderStationCard();
}
function statusOf(id) { return store.statusMap()[id]; }
function renderStationCard() {
  const st = ST(focused);
  if (!st) return;
  const s = statusOf(st.id);
  const z = zoneOf(st.id);
  const p = store.stationProgress(st);
  const label = s === 'done' ? '✅ הושלמה' : s === 'current' ? '🔥 התחנה הנוכחית שלך' : `🔒 נפתחת אחרי תחנה ${st.id - 1}`;
  $('#stationCard').innerHTML = `
    <div class="sc-num ${s}">${st.id}</div>
    <div class="sc-mini">${bodyMap(mapOf(st.id), { small: true })}</div>
    <div class="sc-body">
      <div class="sc-zone" style="color:${z.color}">${z.he}</div>
      <div class="sc-name">${st.name}</div>
      <div class="sc-focus">⚡ האתגר: ${FOCUS[st.id].title}</div>
      <div class="sc-meta">${label} · ${p}/${st.c.length} יעדים${st.milestone ? ` · <span class="ms">${st.milestone}</span>` : ''}</div>
    </div>
    <button class="btn sm" id="btnEnter">כניסה</button>`;
  // כל הכרטיס לחיץ (הכפתור נשאר כרמז ויזואלי)
  $('#stationCard').onclick = () => openStation(st.id);
}

// ───────── מוקד התחנה: על מה עובדים בגוף ─────────
function focusBox(id) {
  const f = FOCUS[id];
  const others = activeFor(ST(id)).filter((m) => !f.main.includes(m));
  return `<div class="focus-box">
    <div class="focus-map">${bodyMap(mapOf(id))}
      <div class="bm-legend"><span><i class="lg main"></i>האתגר</span><span><i class="lg sec"></i>עובד בתחנה</span></div>
    </div>
    <div class="focus-txt">
      <div class="focus-k">⚡ האתגר החדש בתחנה</div>
      <div class="focus-title">${f.title}</div>
      <p>${f.why}</p>
      <div class="focus-tags"><span class="tg main">האתגר</span>${regionNames(f.main)}</div>
    </div>
  </div>
  <div class="active-box">
    <div class="focus-k">💪 שרירים שעובדים בתחנה</div>
    <div class="active-list">${f.main.map((m) => `<span class="am main">${REGIONS[m]}</span>`).join('')}${others.map((m) => `<span class="am">${REGIONS[m]}</span>`).join('')}</div>
    <div class="hint">לפי כל התרגילים בתנאי המעבר — לא רק האתגר.</div>
  </div>`;
}

// ───────── מסך תחנה ─────────
function openStation(id) {
  const st = ST(id);
  const z = zoneOf(id);
  const n = el(`<div class="sheet station-sheet"></div>`);
  let tab = 'goals';
  let cleanups = [];
  const render = () => {
    cleanups.forEach((f) => f()); cleanups = [];
    const s = statusOf(id);
    const p = store.stationProgress(st);
    const pct = Math.round((p / st.c.length) * 100);
    const locked = s === 'locked';
    n.innerHTML = `
      <div class="sheet-head" style="--zc:${z.color}">
        <button class="x" data-close>✕</button>
        <div class="st-badge ${s}">${st.id}</div>
        <div>
          <div class="st-zone">${z.he} · אזור ${z.id}/6</div>
          <h2>${st.name}</h2>
          ${st.milestone ? `<div class="ms">${st.milestone}</div>` : ''}
        </div>
        <div class="ring" style="--p:${pct}"><span>${p}/${st.c.length}</span></div>
      </div>
      ${locked ? `<div class="lock-note">🔒 התחנה נעולה – אפשר להציץ ולהתכונן. היא תיפתח אחרי שתסיים את תחנה ${store.currentStationId()}.</div>` : ''}
      ${s === 'done' ? `<div class="done-note">✅ התחנה הושלמה! כל הכבוד.</div>` : ''}
      ${focusBox(id)}
      <button class="free-btn" data-free>🎨 תרגילי רשות היברידיים <span>· ${optionalFor(id).length} בתחנה · מתפרץ, קואורדינציה, סבולת ושריר</span>${store.optSelected(id).length ? `<em>${store.optSelected(id).length} באימונים ✓</em>` : ''}</button>
      <div class="seg">
        <button data-tab="goals" class="${tab === 'goals' ? 'on' : ''}">תנאי מעבר</button>
        <button data-tab="ex" class="${tab === 'ex' ? 'on' : ''}">תרגילים</button>
        <button data-tab="wo" class="${tab === 'wo' ? 'on' : ''}">אימונים</button>
      </div>
      <div class="sheet-body" id="stBody"></div>`;
    const body = $('#stBody', n);
    if (tab === 'goals') {
      body.innerHTML = `<p class="hint">כשאתה עומד ביעד בצורה נקייה – סמן ✓. כשכל היעדים מסומנים, התחנה הבאה נפתחת.</p>` +
        st.c.map((c) => {
          const ex = EX[c.ex];
          const d = store.isDone(id, c.ex);
          return `<div class="goal ${d ? 'done' : ''}" data-ex="${c.ex}">
            <div class="goal-anim" data-anim="${ex.anim}"></div>
            <div class="goal-txt"><div class="g-name">${ex.he}</div><div class="g-target">🎯 ${unitLabel(ex, c.v)}</div><div class="g-track">${TRACK[ex.track].icon} ${TRACK[ex.track].he}</div></div>
            <button class="check ${d ? 'on' : ''}" ${locked ? 'disabled' : ''} data-check="${c.ex}">${d ? '✓' : ''}</button>
          </div>`;
        }).join('');
      body.querySelectorAll('.goal-anim').forEach((a) => cleanups.push(mountAnim(a, a.dataset.anim, { static: true })));
      body.querySelectorAll('.goal').forEach((g) => g.onclick = (e) => { if (e.target.closest('.check')) return; openExercise(g.dataset.ex, id); });
      body.querySelectorAll('[data-check]').forEach((b) => b.onclick = async (e) => {
        e.stopPropagation();
        const exId = b.dataset.check;
        const c = st.c.find((x) => x.ex === exId);
        const ex = EX[exId];
        if (store.isDone(id, exId)) {
          if (await confirmBox('לבטל את הסימון?', `${ex.he} – ${unitLabel(ex, c.v)}`, 'בטל סימון')) { store.setDone(id, exId, false); render(); refreshMap(); }
          return;
        }
        if (await confirmBox('הצלחת? 💪', `עמדת ביעד <b>${ex.he}</b> – ${unitLabel(ex, c.v)} בביצוע נקי?`, 'כן, הצלחתי!', 'עוד לא')) {
          markDone(id, exId);
          render();
        }
      });
    } else if (tab === 'ex') {
      body.innerHTML = `<div class="ex-grid">` + st.c.map((c) => {
        const ex = EX[c.ex];
        return `<div class="ex-card" data-ex="${c.ex}"><div class="ex-anim" data-anim="${ex.anim}"></div><div class="ex-name">${ex.he}</div><div class="ex-en">${ex.en}</div><div class="ex-target">🎯 ${unitLabel(ex, c.v)}</div></div>`;
      }).join('') + `</div>`;
      body.querySelectorAll('.ex-anim').forEach((a) => cleanups.push(mountAnim(a, a.dataset.anim)));
      body.querySelectorAll('.ex-card').forEach((c) => c.onclick = () => openExercise(c.dataset.ex, id));
    } else {
      const ws = buildWorkouts(st);
      body.innerHTML = `<div class="card warm"><h4>🔥 חימום (לפני כל אימון)</h4><ul>${WARMUP.map(warmLi).join('')}</ul></div>` +
        ws.map((w, i) => `<div class="card wo">
          <div class="wo-head"><h4>${w.title}</h4><span class="pill">~${estimateMinutes(w)} דק'</span></div>
          <ol>${w.items.map((it) => `<li><b>${EX[it.ex].he}</b>${it.assist ? ' <span class="pill sm">עזר</span>' : ''}${it.optional ? ' <span class="pill sm free">רשות</span>' : ''}<br><span class="muted">${it.text}</span>${planLine(it)}</li>`).join('')}</ol>
          <button class="btn full" data-w="${i}">▶ התחל אימון</button></div>`).join('') +
        `<p class="hint">האימון נבנה מהיעדים שעוד לא סימנת בתחנה. מומלץ 3 אימונים בשבוע (A/B לסירוגין), והאימון הקצר – בימים שביניהם.</p>`;
      bindYt(body);
      body.querySelectorAll('[data-w]').forEach((b) => b.onclick = () => startWorkout(ws[+b.dataset.w], id));
    }
    n.querySelectorAll('.seg button').forEach((b) => b.onclick = () => { tab = b.dataset.tab; render(); });
    $('[data-close]', n).onclick = () => closeLayer();
    $('[data-free]', n).onclick = () => openFreestyle(id, render);
  };
  render();
  openLayer(n, { onClose: () => cleanups.forEach((f) => f()) });
  n._render = render;
}

function openFreestyle(sid, onChange) {
  const n = el(`<div class="sheet free-sheet"></div>`);
  let cleanups = [];
  const render = () => {
    cleanups.forEach((f) => f()); cleanups = [];
    const list = optionalFor(sid);
    const sel = new Set(store.optSelected(sid));
    n.innerHTML = `<div class="ex-top"><button class="x" data-close>✕</button><div class="track-tag">תחנה ${sid} · ${ST(sid).name}</div></div>
      <h2>🎨 תרגילי רשות היברידיים</h2>
      <p class="hint">תוספות שמתבלות את האימון: כוח מתפרץ, קואורדינציה, סבולת ובניית שריר. הם לא חלק מתנאי המעבר. בכל תחנה מוצעים 3–5 תרגילים, והם מתחלפים ומתקדמים לאורך המסלול. סמן את אלה שאתה רוצה, והם ייכנסו לאימונים של התחנה.</p>
      <div class="opt-list">${list.map((e) => {
        const r = optRx(e, sid);
        const on = sel.has(e.id);
        const isNew = e.from === sid, last = e.to === sid;
        return `<div class="opt ${on ? 'on' : ''}">
          <div class="opt-anim" data-anim="${e.anim}" data-ex="${e.id}"></div>
          <div class="opt-txt" data-ex="${e.id}">
            <div class="kind ${e.kind}">${KIND[e.kind]}${isNew ? ' · <b>חדש!</b>' : ''}${last && !isNew ? ' · תחנה אחרונה' : ''}</div>
            <div class="ex-name">${e.he}</div>
            <div class="ex-target">${r.text}</div>
            ${e.gear ? `<div class="gear">🏋️ דרוש ציוד נוסף: ${e.gear}</div>` : ''}
          </div>
          <button class="opt-add ${on ? 'on' : ''}" data-add="${e.id}">${on ? '✓ באימון' : '+ הוסף'}</button>
        </div>`;
      }).join('')}</div>
      <p class="hint">💡 טיפ: 1–2 תרגילים לאימון זה מספיק. תרגיל שנבחר נכנס לאימון A או B לסירוגין.</p>`;
    n.querySelectorAll('.opt-anim').forEach((a) => cleanups.push(mountAnim(a, a.dataset.anim)));
    n.querySelectorAll('[data-ex]').forEach((c) => c.onclick = () => openExercise(c.dataset.ex, sid));
    n.querySelectorAll('[data-add]').forEach((b) => b.onclick = () => {
      const on = store.toggleOpt(sid, b.dataset.add);
      toast(on ? '➕ נוסף לאימונים של התחנה' : 'הוסר מהאימונים');
      renderToday(); onChange && onChange(); render();
    });
    $('[data-close]', n).onclick = () => closeLayer();
  };
  render();
  openLayer(n, { onClose: () => cleanups.forEach((f) => f()) });
}

function markDone(sid, exId) {
  const before = store.currentStationId();
  store.setDone(sid, exId, true);
  beep(1046, 120);
  const after = store.currentStationId();
  refreshMap();
  if (after > before) celebrate(before, after);
  else toast('✓ יעד סומן – ממשיכים לטפס!');
}

function celebrate(fromId, toId) {
  const st = ST(fromId), next = ST(toId);
  const zFrom = zoneOf(fromId), zTo = next ? zoneOf(toId) : null;
  const newZone = next && zFrom.id !== zTo.id;
  const n = el(`<div class="celebrate">
    <div class="confetti"></div>
    <div class="cel-emoji">${next ? (newZone ? '🗺️' : '🚩') : '🏆'}</div>
    <h2>תחנה ${fromId} הושלמה!</h2>
    <p>${st.name}${st.milestone ? ` · ${st.milestone}` : ''}</p>
    ${next ? `<div class="next-box">${newZone ? `<div class="nz">אזור חדש נפתח: <b>${zTo.he}</b></div>` : ''}התחנה הבאה: <b>${toId} · ${next.name}</b></div>
    <div class="focus-shift">
      <div><span>האתגר שהשלמת</span><b>${FOCUS[fromId].title}</b></div>
      <div class="arrow">←</div>
      <div><span>האתגר הבא</span><b>${FOCUS[toId].title}</b></div>
    </div>
    ${bodyMap(mapOf(toId))}` : '<div class="next-box">הגעת לפסגה. שולט בכל מיומנויות הקליסטניקס הגדולות. 🏔️</div>'}
    <button class="btn big" id="celGo">${next ? 'ממשיכים לטפס ⛰️' : 'איזה מסע! 🙌'}</button>
  </div>`);
  const conf = $('.confetti', n);
  for (let i = 0; i < 70; i++) {
    const c = document.createElement('i');
    c.style.left = Math.random() * 100 + '%';
    c.style.animationDelay = Math.random() * 1.2 + 's';
    c.style.background = ['#ffd166', '#ff8a2a', '#46d39a', '#6fb7ff', '#ff6b9a'][i % 5];
    conf.appendChild(c);
  }
  beep(784, 120); setTimeout(() => beep(1046, 180), 140);
  openLayer(n);
  $('#celGo', n).onclick = () => {
    while (stack.length) closeLayer();
    switchTab('map');
    if (next) mountain.walkTo(fromId, toId, () => { refreshMap(); toast(`ברוך הבא ל${next.name}!`); });
  };
}

// ───────── מסך תרגיל ─────────
function openExercise(exId, sid) {
  const ex = EX[exId];
  const lad = LADDER[ex.track];
  const i = lad.indexOf(exId);
  const st = sid ? ST(sid) : null;
  const cond = st && st.c.find((c) => c.ex === exId);
  const best = store.bestFor(exId);
  const series = store.seriesFor(exId);
  const n = el(`<div class="sheet ex-sheet">
    <div class="ex-top"><button class="x" data-close>✕</button><div class="track-tag">${ex.rx ? KIND[ex.kind] + ' · תרגיל רשות' : `${TRACK[ex.track].icon} ${TRACK[ex.track].he} · שלב ${i + 1}/${lad.length}`}</div></div>
    <div class="ex-hero"></div>
    <h2>${ex.he}</h2><div class="en">${ex.en}</div>
    ${cond ? `<div class="target-big">🎯 יעד בתחנה ${sid}: <b>${unitLabel(ex, cond.v)}</b></div>` : ''}
    ${ex.rx ? `<div class="target-big">🎨 תרגיל רשות · ${KIND[ex.kind]} · מוצע בתחנות ${ex.from}–${ex.to}<br><b>${optRx(ex, sid || ex.from).text}</b></div>` : ''}
    ${ex.gear ? `<div class="gear big">🏋️ דרוש ציוד נוסף: <b>${ex.gear}</b></div>` : ''}
    <div class="row chips">${ex.gear ? '' : `<span class="pill">🧰 ${ex.equip}</span>`}${best.best ? `<span class="pill good">🏅 שיא: ${best.best} ${ex.unit === 'sec' ? 'שנ\'' : 'חזרות'}</span>` : ''}</div>
    <button class="btn yt" id="ytBtn">▶ הדגמה ביוטיוב</button>
    <div class="card"><h4>✅ איך מבצעים</h4><ul>${ex.cues.map((c) => `<li>${c}</li>`).join('')}</ul></div>
    <div class="card"><h4>⚠️ טעויות נפוצות</h4><ul>${ex.mistakes.map((c) => `<li>${c}</li>`).join('')}</ul></div>
    ${series.length > 1 ? `<div class="card"><h4>📈 ההתקדמות שלך</h4>${sparkline(series)}</div>` : ''}
    ${ex.rx ? '' : `<div class="card"><h4>🪜 הסולם של ${TRACK[ex.track].he}</h4><div class="ladder">${lad.map((id, k) => `<button class="lad ${k === i ? 'cur' : k < i ? 'past' : ''}" data-ex="${id}"><span>${k + 1}</span>${EX[id].he}</button>`).join('')}</div></div>`}
  </div>`);
  const stop = mountAnim($('.ex-hero', n), ex.anim);
  $('#ytBtn', n).onclick = () => openUrl(ex.yt);
  $('[data-close]', n).onclick = () => closeLayer();
  n.querySelectorAll('.lad').forEach((b) => b.onclick = () => { if (b.dataset.ex !== exId) openExercise(b.dataset.ex, null); });
  openLayer(n, { onClose: stop });
}

function sparkline(series) {
  const W = 300, H = 90, pad = 10;
  const vs = series.map((s) => s.v);
  const max = Math.max(...vs), min = Math.min(...vs, 0);
  const x = (i) => pad + (i / Math.max(1, series.length - 1)) * (W - pad * 2);
  const y = (v) => H - pad - ((v - min) / Math.max(1, max - min)) * (H - pad * 2);
  const pts = series.map((s, i) => `${x(i).toFixed(1)},${y(s.v).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" class="spark"><polyline points="${pts}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linejoin="round"/>${series.map((s, i) => `<circle cx="${x(i)}" cy="${y(s.v)}" r="3.5" fill="var(--accent)"/>`).join('')}<text x="${W - pad}" y="14" text-anchor="end" class="spark-t">${max}</text></svg>`;
}

// ───────── נגן אימון ─────────
function startWorkout(w, sid) {
  const items = w.items.map((it) => ({ ...it, results: [], sug: suggestFor(it) }));
  keepAwake(true);
  let idx = 0, set = 0, phase = 'warm', restEnd = 0, timerStart = 0, timerVal = 0, tick = null, stopAnim = null;
  const n = el(`<div class="player"></div>`);
  const stopTick = () => { if (tick) { clearInterval(tick); tick = null; } };
  const cleanup = () => { stopTick(); stopAnim && stopAnim(); keepAwake(false); };

  const render = () => {
    stopTick(); stopAnim && stopAnim(); stopAnim = null;
    if (phase === 'warm') {
      n.innerHTML = `<div class="pl-head"><button class="x" data-quit>✕</button><div>${w.title}</div></div>
        <div class="pl-body"><div class="big-emoji">🔥</div><h2>חימום</h2><ul class="warm-list">${WARMUP.map(warmLi).join('')}</ul>
        <p class="hint">${items.length} תרגילים · ~${estimateMinutes(w)} דק'. בתרגילים חד-צדדיים – רשום את הצד החלש.</p></div>
        <div class="pl-foot"><button class="btn big full" id="go">סיימתי חימום – יאללה ▶</button></div>`;
      bindYt(n);
      $('#go', n).onclick = () => { phase = 'work'; render(); };
    } else if (phase === 'work') {
      const it = items[idx], ex = EX[it.ex];
      const last = it.results[it.results.length - 1];
      n.innerHTML = `<div class="pl-head"><button class="x" data-quit>✕</button><div>תרגיל ${idx + 1}/${items.length}</div><button class="skip" id="skipEx">דלג ⏭</button></div>
        <div class="pl-prog"><div style="width:${(idx / items.length) * 100}%"></div></div>
        <div class="pl-body">
          <div class="pl-anim"></div>
          <h2>${ex.he}</h2>
          <div class="muted">${it.text}</div>
          <div class="sets">${Array.from({ length: it.sets }, (_, k) => `<span class="${k < it.results.length ? 'd' : k === set ? 'c' : ''}">${k < it.results.length ? it.results[k] : k + 1}</span>`).join('')}</div>
          <div class="set-label">סט ${set + 1} מתוך ${it.sets}</div>
          <div class="smart"><div class="smart-goal">🎯 היום בסט הזה: <b>${it.sug.sets[set]}${it.unit === 'sec' ? ' שנ\'' : ''}</b>${it.sug.last ? ` <span class="muted">(בפעם הקודמת: ${it.sug.last[set] ?? it.sug.last[it.sug.last.length - 1]})</span>` : ''}</div><div class="smart-note">${it.sug.note}</div></div>
          ${it.unit === 'sec' ? `
            <div class="timer" id="tm">0</div>
            <div class="muted">יעד התחנה: ${it.target} שנ'</div>
            <button class="btn big round" id="tbtn">▶ התחל החזקה</button>
            <div class="row center manual"><span class="muted">או הקלד:</span><input type="number" inputmode="numeric" id="manual" placeholder="שניות"></div>` : `
            <div class="stepper"><button id="minus">−</button><input type="number" inputmode="numeric" id="reps" value="${it.sug.sets[set]}"><button id="plus">+</button></div>
            <div class="muted">חזרות נקיות שביצעת · יעד התחנה ${it.target}</div>`}
        </div>
        <div class="pl-foot"><button class="btn big full" id="doneSet">✓ סיימתי סט</button></div>`;
      stopAnim = mountAnim($('.pl-anim', n), ex.anim);
      $('#skipEx', n).onclick = () => nextItem();
      if (it.unit === 'sec') {
        const tm = $('#tm', n), tb = $('#tbtn', n);
        timerVal = 0;
        tb.onclick = () => {
          if (!tick) {
            timerStart = Date.now(); tb.textContent = '■ עצור'; tb.classList.add('stop');
            let beeped = false;
            tick = setInterval(() => {
              timerVal = Math.floor((Date.now() - timerStart) / 1000);
              tm.textContent = timerVal;
              const goal = it.sug.sets[set];
              if (!beeped && timerVal >= goal) { beeped = true; beep(1046); tm.classList.add('hit'); }
              if (beeped !== 2 && timerVal >= it.target && it.target > goal) { beeped = 2; beep(1318, 220); }
            }, 200);
          } else { stopTick(); tb.textContent = '↺ שוב'; tb.classList.remove('stop'); }
        };
        $('#doneSet', n).onclick = () => {
          const manual = Number($('#manual', n).value);
          stopTick();
          finishSet(manual > 0 ? manual : timerVal);
        };
      } else {
        const inp = $('#reps', n);
        $('#minus', n).onclick = () => { inp.value = Math.max(0, (+inp.value || 0) - 1); };
        $('#plus', n).onclick = () => { inp.value = (+inp.value || 0) + 1; };
        $('#doneSet', n).onclick = () => finishSet(Math.max(0, +inp.value || 0));
      }
    } else if (phase === 'rest') {
      const it = items[idx];
      const nextName = set < it.sets ? `${EX[it.ex].he} – סט ${set + 1}` : items[idx + 1] ? EX[items[idx + 1].ex].he : 'סיום';
      n.innerHTML = `<div class="pl-head"><button class="x" data-quit>✕</button><div>מנוחה</div></div>
        <div class="pl-body rest"><div class="big-emoji">😮‍💨</div><div class="timer" id="rt"></div><div class="muted">הבא: ${nextName}</div>
        <div class="row center"><button class="btn ghost" id="plus30">+30 שנ'</button></div></div>
        <div class="pl-foot"><button class="btn big full" id="skipRest">דלג על המנוחה ⏭</button></div>`;
      const rt = $('#rt', n);
      const upd = () => {
        const left = Math.max(0, Math.ceil((restEnd - Date.now()) / 1000));
        rt.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
        if (left <= 0) { beep(880); afterRest(); }
      };
      upd(); tick = setInterval(upd, 250);
      $('#plus30', n).onclick = () => { restEnd += 30000; upd(); };
      $('#skipRest', n).onclick = () => afterRest();
    } else if (phase === 'end') {
      cleanup();
      const logged = items.filter((it) => it.results.length);
      const st = ST(sid);
      const hits = st ? st.c.filter((c) => !store.isDone(sid, c.ex) && logged.some((it) => it.ex === c.ex && Math.max(...it.results) >= c.v)) : [];
      n.innerHTML = `<div class="pl-head"><button class="x" data-quit>✕</button><div>סיכום</div></div>
        <div class="pl-body"><div class="big-emoji">🏁</div><h2>אימון הושלם!</h2>
        <div class="summary">${logged.map((it) => `<div class="sum-row"><span>${EX[it.ex].he}</span><b>${it.results.join(' · ')} ${it.unit === 'sec' ? 'שנ\'' : ''}</b></div>`).join('') || '<p class="muted">לא נרשמו סטים</p>'}</div>
        ${hits.length ? `<div class="hits"><h4>🎯 נראה שעמדת ביעדים:</h4>${hits.map((c) => `<label class="hit"><input type="checkbox" checked data-hit="${c.ex}"> ${EX[c.ex].he} – ${unitLabel(EX[c.ex], c.v)}</label>`).join('')}<p class="muted">לסמן אותם כהצלחה? (רק אם הביצוע היה נקי)</p></div>` : ''}
        </div>
        <div class="pl-foot"><button class="btn big full" id="saveW">${hits.length ? 'שמור וסמן הצלחות ✓' : 'שמור אימון ✓'}</button></div>`;
      $('#saveW', n).onclick = () => {
        if (logged.length) store.addSession({ id: Date.now(), date: new Date().toISOString(), station: sid, key: w.key, title: w.title, items: logged.map((it) => ({ ex: it.ex, sets: it.results })) });
        const chosen = [...n.querySelectorAll('[data-hit]')].filter((c) => c.checked).map((c) => c.dataset.hit);
        closeLayer();
        renderToday(); renderHistory();
        const top = stack[stack.length - 1];
        top && top.wrap.firstElementChild._render && top.wrap.firstElementChild._render();
        if (chosen.length) {
          const before = store.currentStationId();
          chosen.forEach((ex) => store.setDone(sid, ex, true));
          const after = store.currentStationId();
          refreshMap();
          if (top && top.wrap.firstElementChild._render) top.wrap.firstElementChild._render();
          if (after > before) celebrate(before, after); else toast(`🎯 סומנו ${chosen.length} יעדים!`);
        } else toast('האימון נשמר 💪');
      };
    }
    const q = $('[data-quit]', n);
    if (q) q.onclick = async () => {
      if (phase === 'end' || phase === 'warm') { closeLayer(); return; }
      const logged = items.filter((it) => it.results.length);
      const choice = await choiceBox('לצאת מהאימון?', logged.length ? `רשמת עד עכשיו ${logged.reduce((a, it) => a + it.results.length, 0)} סטים.` : 'עוד לא נרשמו סטים באימון הזה.', [
        ...(logged.length ? [{ label: '💾 צא ושמור', value: 'save' }] : []),
        { label: '🗑️ צא בלי לשמור', value: 'discard', cls: 'ghost' },
        { label: '💪 המשך להתאמן', value: 'stay', cls: 'ghost' },
      ]);
      if (choice === 'save') {
        store.addSession({ id: Date.now(), date: new Date().toISOString(), station: sid, key: w.key, title: w.title, items: logged.map((it) => ({ ex: it.ex, sets: it.results })) });
        closeLayer(); renderToday(); renderHistory();
        toast('האימון נשמר 💪');
      } else if (choice === 'discard') {
        closeLayer();
        toast('יצאת בלי לשמור');
      }
    };
  };

  function finishSet(v) {
    const it = items[idx];
    it.results.push(v);
    set++;
    if (set >= it.sets && !items[idx + 1]) { phase = 'end'; render(); return; }
    restEnd = Date.now() + it.rest * 1000;
    phase = 'rest'; render();
  }
  function afterRest() {
    const it = items[idx];
    if (set >= it.sets) { idx++; set = 0; }
    phase = idx >= items.length ? 'end' : 'work';
    render();
  }
  function nextItem() {
    idx++; set = 0;
    phase = idx >= items.length ? 'end' : 'work';
    render();
  }
  render();
  openLayer(n, { onClose: cleanup });
}

// ───────── מבחן מיקום ─────────
function openPlacement(first = false) {
  const n = el(`<div class="sheet place">
    <div class="ex-top"><button class="x" data-close>✕</button></div>
    <h2>🧭 מבחן מיקום</h2>
    <p class="muted">לכל מסלול – בחר את השלב הקשה ביותר שאתה מצליח לבצע נקי, וכמה. אם לא ניסית – השאר "עוד לא". אפשר להתחיל מהתחלה ולסמן ידנית.</p>
    <div class="place-list">${TRACKS.filter((t) => !t.optional).map((t) => `
      <div class="place-row" data-t="${t.id}">
        <div class="pr-title">${t.icon} ${t.he}</div>
        <div class="row">
          <select data-sel="${t.id}"><option value="">עוד לא / לא בטוח</option>${LADDER[t.id].map((id) => `<option value="${id}">${EX[id].he}</option>`).join('')}</select>
          <input type="number" inputmode="numeric" data-num="${t.id}" placeholder="כמה">
          <span class="unit" data-unit="${t.id}"></span>
        </div>
      </div>`).join('')}</div>
    <button class="btn big full" id="placeGo">חשב את המיקום שלי</button>
  </div>`);
  const prev = store.state().placement || {};
  n.querySelectorAll('select').forEach((s) => {
    const t = s.dataset.sel;
    const upd = () => { const ex = EX[s.value]; $(`[data-unit="${t}"]`, n).textContent = ex ? (ex.unit === 'sec' ? 'שנ\'' : 'חזרות') : ''; };
    if (prev[t]) { s.value = prev[t].ex; $(`[data-num="${t}"]`, n).value = prev[t].v; }
    s.onchange = upd; upd();
  });
  $('[data-close]', n).onclick = () => { if (first) { store.state().onboarded = true; store.save(); } closeLayer(); };
  $('#placeGo', n).onclick = () => {
    const pl = {};
    n.querySelectorAll('select').forEach((s) => {
      const t = s.dataset.sel;
      if (s.value) pl[t] = { ex: s.value, v: Number($(`[data-num="${t}"]`, n).value) || 1 };
    });
    store.applyPlacement(pl);
    closeLayer();
    refreshMap(true);
    renderToday();
    const cur = store.currentStationId();
    toast(cur > 1 ? `מתחילים מתחנה ${cur}! 🚀` : 'מתחילים ממחנה הבסיס 🏕️');
  };
  openLayer(n);
}

function openWelcome() {
  const n = el(`<div class="welcome">
    <div class="w-emoji">⛰️</div>
    <h1>Calisthenics Path</h1>
    <p>28 תחנות על הר אחד. בכל תחנה – יעדים מדויקים, תרגילים עם הדגמה ואימונים מוכנים. כל יעד שאתה מסמן מקרב אותך לפסגה: Planche, Front lever, דגל, מתח ביד אחת ועוד.</p>
    <button class="btn big full" id="wPlace">🧭 מבחן מיקום (מומלץ)</button>
    <button class="btn big full ghost" id="wStart">להתחיל ממחנה הבסיס</button>
  </div>`);
  openLayer(n);
  $('#wPlace', n).onclick = () => { closeLayer(); openPlacement(true); };
  $('#wStart', n).onclick = () => { store.state().onboarded = true; store.save(); closeLayer(); };
}

// ───────── אימון היום ─────────
function renderToday() {
  const v = $('#view-today');
  const cur = Math.min(store.currentStationId(), STATIONS.length);
  const st = ST(cur);
  const ws = buildWorkouts(st);
  const main = ws.filter((w) => !w.short);
  const last = store.state().lastWorkout;
  let rec = main[0];
  if (main.length > 1 && last === main[0].key) rec = main[1];
  const short = ws.find((w) => w.short);
  const S = store.state();
  const weekAgo = Date.now() - 7 * 864e5;
  const week = S.sessions.filter((s) => new Date(s.date).getTime() > weekAgo).length;
  const days = new Set(S.sessions.map((s) => s.date.slice(0, 10)));
  let streak = 0; const d = new Date();
  for (;;) { const k = d.toISOString().slice(0, 10); if (days.has(k)) { streak++; d.setDate(d.getDate() - 1); } else if (streak === 0 && k === new Date().toISOString().slice(0, 10)) { d.setDate(d.getDate() - 1); } else break; }
  const p = store.stationProgress(st);
  v.innerHTML = `
    <h1 class="page-title">🔥 אימון היום</h1>
    <div class="stats"><div><b>${week}</b><span>אימונים השבוע</span></div><div><b>${streak}</b><span>ימים ברצף</span></div><div><b>${STATIONS.filter(store.stationDone).length}</b><span>תחנות הושלמו</span></div></div>
    <div class="card cur-st" id="curSt"><div class="sc-num current">${st.id}</div><div><div class="muted">התחנה שלך · ${zoneOf(st.id).he}</div><b>${st.name}</b><div class="muted">${p}/${st.c.length} יעדים הושלמו</div></div><span class="arrow">‹</span></div>
    <div class="card wo"><div class="wo-head"><h4>⭐ מומלץ להיום</h4><span class="pill">~${estimateMinutes(rec)} דק'</span></div><div class="muted">${rec.title}</div>
      <ol>${rec.items.map((it) => `<li><b>${EX[it.ex].he}</b> <span class="muted">· ${it.text}</span>${planLine(it)}</li>`).join('')}</ol>
      <button class="btn full" id="goRec">▶ התחל</button></div>
    <div class="card wo"><div class="wo-head"><h4>⚡ שגרה יומית קצרה</h4><span class="pill">~10 דק'</span></div><div class="muted">ליום מנוחה או כשאין זמן – 3 תרגילים, 2 סטים</div>
      <ol>${short.items.map((it) => `<li><b>${EX[it.ex].he}</b></li>`).join('')}</ol>
      <button class="btn full ghost" id="goShort">▶ התחל שגרה קצרה</button></div>`;
  $('#goRec', v).onclick = () => startWorkout(rec, st.id);
  $('#goShort', v).onclick = () => startWorkout(short, st.id);
  $('#curSt', v).onclick = () => openStation(st.id);
}

// ───────── היסטוריה ─────────
function renderHistory() {
  const v = $('#view-history');
  const S = store.state();
  const exIds = [...new Set(S.sessions.flatMap((s) => s.items.map((i) => i.ex)))];
  v.innerHTML = `<h1 class="page-title">📈 היסטוריה</h1>
    ${exIds.length ? `<h3 class="sub">🏅 שיאים אישיים</h3><div class="pb-list">${exIds.map((id) => { const b = store.bestFor(id); return `<button class="pb" data-ex="${id}"><span>${EX[id].he}</span><b>${b.best} ${EX[id].unit === 'sec' ? 'שנ\'' : ''}</b></button>`; }).join('')}</div>` : ''}
    <h3 class="sub">🗓️ אימונים</h3>
    ${S.sessions.length ? S.sessions.map((s) => `<details class="card sess"><summary><b>${fmtDate(s.date)}</b> · תחנה ${s.station} <span class="muted">· ${s.items.length} תרגילים</span></summary>
      ${s.items.map((it) => `<div class="sum-row"><span>${EX[it.ex] ? EX[it.ex].he : it.ex}</span><b>${it.sets.join(' · ')}</b></div>`).join('')}
      <div class="muted small">${s.title}</div>
      <button class="btn full danger sm" data-del="${s.id}">🗑️ מחק אימון</button></details>`).join('') : '<div class="empty">עוד אין אימונים. התחל אימון מהתחנה שלך או מ"אימון היום" 💪</div>'}
    <h3 class="sub">✅ יעדים שהושגו</h3>
    <div class="card">${Object.entries(S.done).sort((a, b) => b[1].localeCompare(a[1])).slice(0, 30).map(([k, d]) => { const [sid, ex] = k.split(':'); return `<div class="sum-row"><span>${EX[ex] ? EX[ex].he : ex} <span class="muted">(תחנה ${sid})</span></span><span class="muted">${fmtDate(d)}</span></div>`; }).join('') || '<span class="muted">עוד אין</span>'}</div>`;
  v.querySelectorAll('.pb').forEach((b) => b.onclick = () => openExercise(b.dataset.ex, null));
  v.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => {
    const sess = S.sessions.find((x) => String(x.id) === b.dataset.del);
    if (!sess) return;
    if (await confirmBox('למחוק את האימון?', `האימון מ-${fmtDate(sess.date)} (תחנה ${sess.station}) יימחק מההיסטוריה ומהשיאים. יעדים שסימנת לא יימחקו.`, 'מחק')) {
      store.deleteSession(sess.id);
      renderHistory(); renderToday();
      toast('האימון נמחק');
    }
  });
}

// ───────── הגדרות ─────────
const DAYS = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
function renderSettings() {
  const v = $('#view-settings');
  const R = store.state().reminders;
  v.innerHTML = `<h1 class="page-title">⚙️ הגדרות</h1>
    <div class="card"><h4>⏰ תזכורות אימון</h4>
      <label class="switch-row"><span>תזכורות פעילות</span><input type="checkbox" id="remOn" ${R.enabled ? 'checked' : ''}></label>
      <div class="days">${DAYS.map((d, i) => `<button class="day ${R.days.includes(i + 1) ? 'on' : ''}" data-d="${i + 1}">${d}</button>`).join('')}</div>
      <div class="row"><span>שעה:</span><input type="time" id="remTime" value="${R.time}"></div>
      <button class="btn full" id="remSave">שמור תזכורות</button>
      ${native ? '' : '<p class="muted small">תזכורות עובדות באפליקציה המותקנת בטלפון.</p>'}
    </div>
    <div class="card"><h4>🧭 מיקום על ההר</h4><p class="muted">אפשר לעשות שוב את מבחן המיקום – הוא רק מוסיף סימונים, לא מוחק.</p><button class="btn full ghost" id="rePlace">מבחן מיקום</button></div>
    <div class="card"><h4>💾 גיבוי</h4><p class="muted">העתק את הקוד ושמור אותו (למשל בהודעה לעצמך). בהחלפת טלפון – הדבק אותו כאן.</p>
      <div class="row"><button class="btn ghost" id="exp">ייצוא</button><button class="btn ghost" id="imp">ייבוא</button></div><textarea id="bk" rows="3" placeholder="קוד גיבוי"></textarea></div>
    <div class="card"><h4>📚 מקורות</h4><p class="muted small">הסולמות והספים מבוססים על: Recommended Routine של r/bodyweightfitness · Overcoming Gravity (Steven Low) · טבלאות ציוני המעבר של FitnessVolt · התקדמויות L-sit/V-sit של Antranik. הסרטונים נפתחים ביוטיוב כחיפוש מדריכים לכל תרגיל.</p><p class="muted small">⚠️ התחילו כל שלב חדש בזהירות, במיוחד תרגילי ידיים ישרות (Planche, Levers, דגל) – הגידים מתחזקים לאט יותר מהשרירים. כאב חד = עוצרים.</p></div>
    <div class="card danger"><h4>איפוס</h4><button class="btn full danger" id="reset">מחק את כל ההתקדמות</button></div>
    <p class="ver">Calisthenics Path · גרסה ${__APP_VERSION__}</p>`;
  v.querySelectorAll('.day').forEach((b) => b.onclick = () => b.classList.toggle('on'));
  $('#remSave', v).onclick = async () => {
    R.enabled = $('#remOn', v).checked;
    R.days = [...v.querySelectorAll('.day.on')].map((b) => +b.dataset.d);
    R.time = $('#remTime', v).value || '19:00';
    store.save();
    const ok = await scheduleReminders();
    toast(ok ? (R.enabled ? '⏰ התזכורות נקבעו' : 'התזכורות כובו') : 'לא ניתן לקבוע תזכורות במכשיר הזה');
  };
  $('#rePlace', v).onclick = () => openPlacement();
  $('#exp', v).onclick = async () => { const t = $('#bk', v); t.value = btoa(unescape(encodeURIComponent(store.exportState()))); t.select(); try { await navigator.clipboard.writeText(t.value); toast('הקוד הועתק 📋'); } catch (e) { toast('סמן והעתק את הקוד'); } };
  $('#imp', v).onclick = async () => {
    const t = $('#bk', v).value.trim(); if (!t) { toast('הדבק קוד גיבוי בתיבה'); return; }
    if (!(await confirmBox('לייבא גיבוי?', 'ההתקדמות הנוכחית תוחלף בגיבוי.', 'ייבא'))) return;
    try { store.importState(decodeURIComponent(escape(atob(t)))); refreshMap(true); renderAll(); toast('הגיבוי נטען ✓'); } catch (e) { toast('קוד גיבוי לא תקין'); }
  };
  $('#reset', v).onclick = async () => {
    if (await confirmBox('למחוק הכול?', 'כל הסימונים, האימונים וההיסטוריה יימחקו. אי אפשר לבטל.', 'מחק הכול')) { store.resetAll(); refreshMap(true); renderAll(); openWelcome(); }
  };
}

async function scheduleReminders() {
  if (!native) return false;
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    const R = store.state().reminders;
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((x) => ({ id: x.id })) });
    if (!R.enabled || !R.days.length) return true;
    const perm = await LocalNotifications.requestPermissions();
    if (perm.display !== 'granted') return false;
    const [hh, mm] = R.time.split(':').map(Number);
    const cur = ST(Math.min(store.currentStationId(), STATIONS.length));
    await LocalNotifications.schedule({
      notifications: R.days.map((d) => ({
        id: 100 + d,
        title: '⛰️ זמן לטפס!',
        body: `התחנה שלך מחכה: ${cur.id} · ${cur.name}. אימון קצר וממשיכים למעלה 💪`,
        schedule: { on: { weekday: d, hour: hh, minute: mm }, allowWhileIdle: true },
      })),
    });
    return true;
  } catch (e) { console.warn(e); return false; }
}

// ───────── ניווט ─────────
function switchTab(tab) {
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${tab}`));
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  if (tab === 'map') mountain.resume(); else mountain.pause();
  if (tab === 'today') renderToday();
  if (tab === 'history') renderHistory();
  if (tab === 'settings') renderSettings();
}
function renderAll() { renderToday(); renderHistory(); renderSettings(); }
document.querySelectorAll('#tabs button').forEach((b) => b.onclick = () => switchTab(b.dataset.tab));

async function initNative() {
  if (!native) return;
  try {
    const { App } = await import('@capacitor/app');
    App.addListener('backButton', () => {
      if (stack.length) closeLayer();
      else if (!$('#view-map').classList.contains('active')) switchTab('map');
      else App.exitApp();
    });
  } catch (e) { /* */ }
}

initMap();
renderAll();
initNative();
if (!store.state().onboarded) openWelcome();
