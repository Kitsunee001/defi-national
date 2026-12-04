// store.js : helpers, state, persistence, shared database, rendering core.

const $ = (s, root) => (root || document).querySelector(s);
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const fmt = (n, d = 0) => Number(n || 0).toLocaleString('fr-FR', {minimumFractionDigits: d, maximumFractionDigits: d});
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const fmtDur = m => { m = Math.round(m || 0); const h = Math.floor(m / 60), r = m % 60; return h ? h + ' h' + (r ? ' ' + pad(r) : '') : r + ' min'; };
const hoursTxt = m => fmt(m / 60, m < 600 ? 1 : 0) + ' h';
const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const MONTHS_L = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const longDate = d => DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS_L[d.getMonth()];
function dayLabel(ds) {
  const d = pdate(ds), t = new Date(), diff = Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - d) / 864e5);
  return diff === 0 ? "aujourd'hui" : diff === 1 ? 'hier' : diff > 1 && diff < 7 ? DAYS[d.getDay()] : d.getDate() + ' ' + MONTHS[d.getMonth()];
}
const clockTxt = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return pad(Math.floor(s / 3600)) + ':' + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60); };
const spotName = id => SPOT[id] ? SPOT[id].name : id;
const tipAttr = html => ' data-tip="' + esc(html) + '"';

const ICON = {
  wave: 'M2 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0', play: 'M7 4l13 8-13 8z', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
  check: 'M5 12l5 5 9-10', alert: 'M12 3l10 18H2zM12 10v4M12 17.5v.5', flag: 'M5 21V4M5 4h11l-2 4 2 4H5', drop: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
  heart: 'M3 12h4l2-4 3 8 2-4h7', star: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3', download: 'M12 4v11M7 10l5 5 5-5M5 20h14', copy: 'M8 8h12v12H8zM4 16V4h12',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  snow: 'M12 2v20M4 6l16 12M20 6L4 18', map: 'M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11zM12 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', timer: 'M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 9v4l2.5 2M9 2h6',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', left: 'M15 6l-6 6 6 6', right: 'M9 6l6 6-6 6', stop: 'M7 7h10v10H7z'
};
const icon = (n, cls) => '<svg class="' + (cls || 'ic') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICON[n] + '"/></svg>';

// ---------- local storage: conveniences only (draft, live timer, preferences, offline fallback) ----------
const LSK = 'lineup.';
function lsGet(k, d) { try { const v = localStorage.getItem(LSK + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
function lsSet(k, v) { try { localStorage.setItem(LSK + k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }

const TODAY = new Date();
const DEMO = makeDemo(TODAY);
const ST = {
  view: 'spots', spot: lsGet('spot', 'cdb'), demo: lsGet('demo', true), intro: lsGet('intro', true),
  me: lsGet('me', null) || {uid: 'u-' + Math.random().toString(36).slice(2, 10), pseudo: ''},
  live: lsGet('live', null), draft: lsGet('draft', null), done: null,
  local: lsGet('local', []), hDemo: lsGet('hdemo', {}), remote: [],
  db: 'off', assoc: {days: 365, spot: 'all'}, follow: {}, confirm: null
};
if (!SPOT[ST.spot]) ST.spot = 'cdb';
if (!Array.isArray(ST.local)) ST.local = [];
lsSet('me', ST.me);

// ---------- records ----------
const keysOf = l => l.map(x => x[0]);
const PK = keysOf(POLLS), RK = keysOf(PRODS), YK = keysOf(SYMS), AK = keysOf(ACTS);
function cleanRec(s, uid, pseudo) {
  if (!s || typeof s !== 'object' || !SPOT[s.spot] || !/^\d{4}-\d{2}-\d{2}$/.test(s.date)) return null;
  const str = (v, n) => String(v == null ? '' : v).slice(0, n), int = (v, max) => Math.max(0, Math.min(max, Math.round(+v || 0)));
  const arr = (v, keys) => Array.isArray(v) ? v.filter(k => keys.includes(k)) : [], tm = v => /^\d{2}:\d{2}$/.test(v) ? v : '00:00';
  const c = s.crowd || {}, k = s.cond || {};
  return {id: str(s.id, 40) || s.date + '-' + Math.random().toString(36).slice(2), uid, pseudo: str(pseudo, 40), spot: s.spot, date: s.date,
    start: tm(s.start), end: tm(s.end), dur: int(s.dur, 1440), act: AK.includes(s.act) ? s.act : 'surf', rating: int(s.rating, 5),
    crowd: {swimmers: int(c.swimmers, 9999), riders: int(c.riders, 9999), fishing: int(c.fishing, 999), leisure: int(c.leisure, 999), sailing: int(c.sailing, 999)},
    poll: arr(s.poll, PK), clean: !!s.clean, note: str(s.note, 280), prod: Array.isArray(s.prod) ? arr(s.prod, RK) : null,
    swallow: [0, 1, 2].includes(s.swallow) ? s.swallow : null, cut: !!s.cut,
    health: s.health && typeof s.health === 'object' ? {ok: !!s.health.ok, sym: arr(s.health.sym, YK)} : null,
    cond: {wave: +k.wave || 0, period: +k.period || 0, wind: +k.wind || 0, windDir: +k.windDir || 0, water: +k.water || 0, rain48: +k.rain48 || 0, coef: +k.coef || 0, tide: +k.tide || 0},
    demo: false, ts: +s.ts || pdate(s.date).getTime()};
}
const stripRec = s => { const o = Object.assign({}, s); delete o.uid; delete o.pseudo; delete o.demo; delete o.mine; return o; };

// ---------- shared database (claude.ai artifact) with a local fallback ----------
const DB = {on: false, col: null, uid: null, dl: null};
const myUid = () => DB.uid || ST.me.uid;
const realAll = () => DB.on ? ST.remote : ST.local;
const withH = s => ST.hDemo[s.id] ? Object.assign({}, s, {health: ST.hDemo[s.id]}) : s;
const sessionsAll = () => ST.demo ? DEMO.map(withH).concat(realAll()) : realAll().slice();
const isMine = s => s.uid === 'demo-me' || s.uid === myUid();
const sessionsMine = () => sessionsAll().filter(isMine);
const myReal = () => realAll().filter(s => s.uid === myUid());
const pseudoOf = s => isMine(s) ? (ST.me.pseudo || 'Toi') : (s.pseudo || 'Surfeur·euse');

let writeChain = Promise.resolve();
function saveMine(list) {
  const clean = list.map(stripRec);
  if (DB.on) {
    const body = {pseudo: (ST.me.pseudo || '').slice(0, 40), sessions: clean, updatedAt: Date.now()};
    writeChain = writeChain.then(() => DB.col.doc(DB.uid).set(body)).catch(e => {
      const code = e && e.code;
      toast(code === 'quota_exceeded' ? 'La base est pleine : session non enregistrée.' : code === 'invalid_argument' ? 'Tu peux consulter cette page mais pas y enregistrer de sessions.' : 'Envoi impossible pour le moment, réessaie plus tard.');
      if (code === 'invalid_argument') { ST.db = 'readonly'; render(); }
    });
    ST.remote = ST.remote.filter(s => s.uid !== DB.uid).concat(clean.map(s => cleanRec(s, DB.uid, ST.me.pseudo)).filter(Boolean));
  } else {
    ST.local = clean.map(s => Object.assign({}, s, {uid: ST.me.uid, pseudo: ST.me.pseudo, demo: false}));
    lsSet('local', ST.local);
  }
}
async function connectDB() {
  const c = window.claude;
  if (!c || typeof c.use !== 'function') return;
  ST.db = 'loading'; render();
  const timer = setTimeout(() => { if (ST.db === 'loading') { ST.db = 'slow'; render(); } }, 10000);
  try {
    c.use('downloads').then(d => { DB.dl = d || null; if (ST.view === 'association') render(); }, () => {});
    const db = await c.use('db'), user = db ? await c.use('user') : null, uid = user ? await user.id() : null;
    if (!db || !uid) { clearTimeout(timer); ST.db = 'off'; render(); return; }
    DB.col = db.collection('contributors'); DB.uid = uid; DB.on = true;
    DB.col.onSnapshot(snap => {
      clearTimeout(timer);
      const out = [];
      snap.docs.forEach(d => { const b = d.data() || {}; (Array.isArray(b.sessions) ? b.sessions : []).forEach(s => { const r = cleanRec(s, d.id, b.pseudo); if (r) out.push(r); }); });
      ST.remote = out;
      if (ST.db !== 'readonly') ST.db = 'ok';
      render();
    }, () => { clearTimeout(timer); ST.db = 'error'; render(); });
  } catch (e) { clearTimeout(timer); ST.db = 'off'; render(); }
}

function setHealth(id, health) {
  if (DEMO.some(s => s.id === id)) { ST.hDemo[id] = health; lsSet('hdemo', ST.hDemo); }
  else saveMine(myReal().map(s => s.id === id ? Object.assign({}, s, {health}) : s));
  delete ST.follow[id];
  toast('Merci, suivi santé enregistré (+15 XP).');
}
function pendingFollow() {
  const now = Date.now();
  return sessionsMine().filter(s => !s.health && now - s.ts > 12 * 36e5 && now - s.ts < 8 * 864e5).sort((a, b) => b.ts - a.ts);
}

// ---------- rendering core ----------
const VIEWS = {}, ACT = {}, INP = {}, POST = [];
const VIEW_IDS = ['spots', 'session', 'carnet', 'association'];
let renderPending = false;
function render(force) {
  const a = document.activeElement;
  if (!force && a && a.closest && a.closest('#view') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { renderPending = true; return; }
  renderPending = false;
  const v = VIEWS[ST.view] ? ST.view : 'spots';
  let html;
  try { html = VIEWS[v](); } catch (e) { console.error(e); html = '<section class="band"><div class="wrap"><div class="empty"><h2>Oups</h2><p class="muted">Cette vue n’a pas pu s’afficher. Recharge la page.</p></div></div></section>'; }
  $('#view').innerHTML = html;
  document.querySelectorAll('[data-nav]').forEach(el => { if (el.dataset.nav === v) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current'); });
  updateLivePill();
  POST.splice(0).forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
}
function updateLivePill() {
  const p = $('#livePill');
  if (!ST.live) { p.hidden = true; return; }
  p.hidden = ST.view === 'session';
  $('#livePillTxt').textContent = 'En session ' + clockTxt(Date.now() - ST.live.t0);
}
function route() { const h = location.hash.slice(1); ST.view = VIEW_IDS.includes(h) ? h : 'spots'; render(true); window.scrollTo(0, 0); }
function go(v) { if (location.hash.slice(1) === v) route(); else location.hash = v; }

let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 3400); }
let modalReturn = null;
function openModal(html) { if ($('#modal').hidden) modalReturn = document.activeElement; $('#modalBody').innerHTML = html; $('#modal').hidden = false; const x = $('#modal .modal-x'); if (x) x.focus(); }
function closeModal() { $('#modal').hidden = true; $('#modalBody').innerHTML = ''; try { if (modalReturn && modalReturn.isConnected) modalReturn.focus(); } catch (e) { /* ignore */ } }
function tipInit() {
  const tip = $('#tip');
  const show = (el, x, y) => {
    tip.innerHTML = el.dataset.tip; tip.hidden = false;
    const r = tip.getBoundingClientRect();
    let L = x + 14, T = y - r.height - 12;
    if (L + r.width > innerWidth - 8) L = x - r.width - 14;
    if (T < 8) T = y + 18;
    tip.style.left = Math.max(8, L) + 'px'; tip.style.top = T + 'px';
  };
  document.addEventListener('pointermove', e => {
    if (!e.target.closest) return;
    if (e.target.closest('[data-xtip]')) return;
    const el = e.target.closest('[data-tip]');
    if (el) show(el, e.clientX, e.clientY); else tip.hidden = true;
  });
  document.addEventListener('focusin', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) { const r = el.getBoundingClientRect(); show(el, r.left + r.width / 2, r.top); } else tip.hidden = true; });
  document.addEventListener('scroll', () => { tip.hidden = true; }, {passive: true});
}
ACT.closeModal = closeModal;
ACT.go = el => go(el.dataset.v);
INP.demo = el => { ST.demo = el.checked; lsSet('demo', ST.demo); render(true); };
