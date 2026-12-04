// data.js : reference lists, forecast model (simulation + Open-Meteo), demo data, XP rules.
// Classic script: top-level names are shared with the other scripts.

const SPOTS = [
  {id:'cdb', name:'Côte des Basques', city:'Biarritz', lat:43.4789, lon:-1.5680, face:280, reg:'pb'},
  {id:'gp', name:'Grande Plage', city:'Biarritz', lat:43.4840, lon:-1.5585, face:310, reg:'pb'},
  {id:'cav', name:'Les Cavaliers', city:'Anglet', lat:43.5235, lon:-1.5310, face:290, reg:'pb'},
  {id:'par', name:'Parlementia', city:'Guéthary', lat:43.4270, lon:-1.6120, face:315, reg:'pb'},
  {id:'grav', name:'La Gravière', city:'Hossegor', lat:43.6690, lon:-1.4430, face:270, reg:'la'},
  {id:'nord', name:'La Nord', city:'Hossegor', lat:43.6785, lon:-1.4425, face:270, reg:'la'},
  {id:'pen', name:'Le Penon', city:'Seignosse', lat:43.7120, lon:-1.4390, face:270, reg:'la'},
  {id:'lac', name:'Lacanau Océan', city:'Lacanau', lat:45.0010, lon:-1.2030, face:270, reg:'gi'},
  {id:'tor', name:'La Torche', city:'Plomeur', lat:47.8370, lon:-4.3500, face:250, reg:'br'}
];
const SPOT = Object.fromEntries(SPOTS.map(s => [s.id, s]));

const ACTS = [['surf','Surf'],['longboard','Longboard'],['bodyboard','Bodyboard'],['kite','Kitesurf'],['windsurf','Windsurf'],['sup','Paddle'],['nage','Nage']];
const POLLS = [['plastique','Déchets plastiques'],['filets','Filets, cordages'],['megots','Mégots'],['macro','Gros déchets'],['mousse','Mousse suspecte'],['irisation','Irisations, hydrocarbures'],['trouble','Eau trouble ou colorée'],['odeur','Mauvaise odeur'],['algues','Algues en excès'],['rejet','Rejet ou émissaire actif'],['animaux','Animaux morts']];
const PRODS = [['solaire','Crème solaire'],['parfum','Parfum, déodorant'],['hydratante','Crème hydratante'],['maquillage','Maquillage'],['essence','Essence'],['cigarette','Cigarette'],['engrais','Engrais, pesticides'],['peinture','Peintures'],['autre','Autre']];
const SYMS = [['otite','Otite'],['gastro','Gastro-entérite'],['peau','Irritation cutanée'],['yeux','Yeux irrités'],['orl','Nez, gorge, sinus'],['autre','Autre']];
const CROWD = [['swimmers','Baigneurs'],['riders','Pratiquants nautiques'],['fishing','Bateaux de pêche'],['leisure','Bateaux de loisir'],['sailing','Voiliers']];
const SWALLOW = ['Pas du tout', 'Un peu', 'Beaucoup'];
const nameOf = (list, k) => (list.find(x => x[0] === k) || [k, k])[1];

// ---------- dates ----------
const pad = n => String(n).padStart(2, '0');
const dstr = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const pdate = s => { const p = String(s).split('-').map(Number); return new Date(p[0], (p[1] || 1) - 1, p[2] || 1); };
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const inSeason = ds => { const md = String(ds).slice(5); return md >= '06-15' && md <= '09-15'; };
const toMin = t => { const p = String(t || '0:0').split(':').map(Number); return (p[0] || 0) * 60 + (p[1] || 0); };
const hhmm = m => { const v = Math.round(m); return pad(Math.floor(v / 60) % 24) + ':' + pad(v % 60); };

// ---------- deterministic randomness ----------
function hash32(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; }
function rng(seed) { let s = Math.floor(seed) % 2147483647; if (s <= 0) s += 2147483646; return () => (s = s * 16807 % 2147483647) / 2147483647; }
function pickW(r, obj) { const e = Object.entries(obj); let x = r() * e.reduce((a, b) => a + b[1], 0); for (const [k, w] of e) { if ((x -= w) < 0) return k; } return e[0][0]; }
const pickL = (r, list) => list[Math.floor(r() * list.length)];

// ---------- forecast simulation ----------
const WATER = [13.4, 12.8, 13.0, 13.9, 15.6, 18.2, 20.6, 21.8, 20.6, 18.6, 16.1, 14.4];
const T0 = Date.UTC(2026, 0, 3, 4, 10), SEMI = 12.4206 * 36e5, SPRING = 14.7653 * 864e5;
const coefAt = ms => Math.round(70 + 33 * Math.cos(2 * Math.PI * (ms - T0 - 1.5 * 864e5) / SPRING));
const tideAt = ms => 2.3 + (0.95 + coefAt(ms) / 100 * 1.15) * Math.cos(2 * Math.PI * (ms - T0) / SEMI);
function waterTemp(sp, d) { const m = d.getMonth(), f = d.getDate() / 31; return WATER[m] * (1 - f) + WATER[(m + 1) % 12] * f - (sp.reg === 'br' ? 2.2 : sp.reg === 'gi' ? 0.6 : 0); }
function rainDay(ds, reg) { const wet = [.55, .5, .5, .55, .5, .35, .25, .25, .35, .5, .6, .6][+ds.slice(5, 7) - 1]; const r = hash32('rain' + ds + reg); return r > wet ? 0 : Math.round((r / wet) ** 2 * 220) / 10; }
function rain48(ds, reg) { return Math.round((rainDay(ds, reg) + rainDay(dstr(addDays(pdate(ds), -1)), reg)) * 10) / 10; }
function swellAt(sp, ms) {
  const t = ms / 864e5, day = Math.floor(t), f = t - day;
  const base = hash32('sw' + day + sp.reg) * (1 - f) + hash32('sw' + (day + 1) + sp.reg) * f;
  const amp = [1.5, 1.4, 1.3, 1.1, .9, .7, .6, .6, .9, 1.2, 1.4, 1.5][new Date(ms).getMonth()];
  const local = {grav: 1.15, nord: 1.1, par: 1.05, gp: .8, lac: 1.05}[sp.id] || 1;
  return {wave: Math.round((0.4 + base * 1.9) * amp * local * 10) / 10, period: Math.round(8 + base * 6 + (amp - 1) * 3), dir: Math.round(285 + (hash32('dir' + day + sp.reg) - .5) * 40)};
}
function windAt(sp, ms) {
  const d = new Date(ms), h = d.getHours() + d.getMinutes() / 60, g = hash32('wd' + Math.floor(ms / 864e5) + sp.reg);
  const seaBreeze = Math.max(0, Math.sin(Math.PI * (h - 11) / 9));
  const speed = 6 + g * 10 + seaBreeze * 14 + (g < .15 ? 18 : 0);
  const dir = seaBreeze > .35 ? sp.face + (g - .5) * 40 : sp.face + 180 + (g - .5) * 50;
  return {wind: Math.round(speed), windDir: Math.round(((dir % 360) + 360) % 360)};
}
function sunTimes(date, lat, lon) {
  const doy = Math.round((date - new Date(date.getFullYear(), 0, 0)) / 864e5);
  const decl = 23.44 * Math.PI / 180 * Math.sin(2 * Math.PI * (284 + doy) / 365), la = lat * Math.PI / 180;
  const cosH = (Math.sin(-0.833 * Math.PI / 180) - Math.sin(la) * Math.sin(decl)) / (Math.cos(la) * Math.cos(decl));
  const H = Math.acos(Math.max(-1, Math.min(1, cosH))) * 180 / Math.PI;
  const B = 2 * Math.PI * (doy - 81) / 364, eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const noon = 720 + ((date.getMonth() > 2 && date.getMonth() < 10) ? 120 : 60) - lon * 4 - eot;
  return {rise: noon - H * 4, set: noon + H * 4};
}
function extremes(curve) {
  const out = [];
  for (let i = 1; i < curve.length - 1; i++) {
    const [m, v] = curve[i];
    if (v > curve[i - 1][1] && v >= curve[i + 1][1]) out.push({m, v, hi: true});
    if (v < curve[i - 1][1] && v <= curve[i + 1][1]) out.push({m, v, hi: false});
  }
  return out;
}
function simDay(sp, date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime(), ds = dstr(date);
  const hours = [];
  for (let h = 0; h < 24; h++) { const ms = start + h * 36e5; hours.push(Object.assign({h, tide: tideAt(ms)}, swellAt(sp, ms), windAt(sp, ms))); }
  const curve = [];
  for (let m = 0; m <= 1440; m += 10) curve.push([m, tideAt(start + m * 6e4)]);
  const sun = sunTimes(date, sp.lat, sp.lon);
  return {spot: sp.id, date: ds, hours, curve, ext: extremes(curve), coef: coefAt(start + 432e5), water: Math.round(waterTemp(sp, date) * 10) / 10, rain48: rain48(ds, sp.reg), rise: sun.rise, set: sun.set, src: 'sim'};
}

// ---------- live forecast (only when the site runs outside claude.ai, where fetch is allowed) ----------
const IN_CLAUDE = !!window.claude;
const FC = {};
const num = (v, f) => (typeof v === 'number' && isFinite(v)) ? v : f;
async function getJSON(url, signal) { const r = await fetch(url, {signal}); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }
async function liveDay(sp, ds) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 7000);
  const ll = 'latitude=' + sp.lat + '&longitude=' + (sp.lon - 0.05).toFixed(3) + '&timezone=Europe%2FParis&forecast_days=2';
  try {
    const [m, w, x] = await Promise.all([
      getJSON('https://marine-api.open-meteo.com/v1/marine?' + ll + '&hourly=wave_height,wave_period,wave_direction', ctl.signal),
      getJSON('https://api.open-meteo.com/v1/forecast?latitude=' + sp.lat + '&longitude=' + sp.lon + '&timezone=Europe%2FParis&hourly=wind_speed_10m,wind_direction_10m,precipitation&past_days=2&forecast_days=2', ctl.signal),
      getJSON('https://marine-api.open-meteo.com/v1/marine?' + ll + '&hourly=sea_level_height_msl,sea_surface_temperature', ctl.signal).catch(() => null)
    ]);
    const idx = times => times.map((t, i) => [t, i]).filter(p => p[0].startsWith(ds)).map(p => p[1]);
    const mi = idx(m.hourly.time), wi = idx(w.hourly.time), xi = x ? idx(x.hourly.time) : [];
    if (mi.length < 24 || wi.length < 24) return null;
    const base = simDay(sp, pdate(ds));
    const tideOK = xi.length >= 24 && x.hourly.sea_level_height_msl && typeof x.hourly.sea_level_height_msl[xi[0]] === 'number';
    const hours = base.hours.map((h, k) => ({h: k,
      wave: Math.round(num(m.hourly.wave_height[mi[k]], h.wave) * 10) / 10, period: Math.round(num(m.hourly.wave_period[mi[k]], h.period)),
      dir: Math.round(num(m.hourly.wave_direction[mi[k]], h.dir)), wind: Math.round(num(w.hourly.wind_speed_10m[wi[k]], h.wind)),
      windDir: Math.round(num(w.hourly.wind_direction_10m[wi[k]], h.windDir)), tide: tideOK ? num(x.hourly.sea_level_height_msl[xi[k]], 0) + 2.3 : h.tide}));
    let nowI = w.hourly.time.findIndex(t => t >= ds + 'T' + pad(new Date().getHours()) + ':00');
    if (nowI < 0) nowI = w.hourly.time.length;
    const rain = w.hourly.precipitation.slice(Math.max(0, nowI - 48), nowI).reduce((a, b) => a + (b || 0), 0);
    const curve = tideOK ? hours.map(h => [h.h * 60, h.tide]) : base.curve;
    const sst = xi.length ? num(x.hourly.sea_surface_temperature && x.hourly.sea_surface_temperature[xi[12]], null) : null;
    return Object.assign({}, base, {hours, curve, ext: tideOK ? extremes(curve) : base.ext, rain48: Math.round(rain * 10) / 10, water: sst != null ? Math.round(sst * 10) / 10 : base.water, src: 'live', tried: true});
  } catch (e) { return null; } finally { clearTimeout(timer); }
}
function forecast(spotId, date) {
  const sp = SPOT[spotId] || SPOTS[0], ds = dstr(date || new Date()), key = sp.id + '|' + ds;
  if (!FC[key]) FC[key] = simDay(sp, pdate(ds));
  if (!IN_CLAUDE && ds === dstr(new Date()) && !FC[key].tried) {
    FC[key].tried = true;
    liveDay(sp, ds).then(d => { if (d) { FC[key] = d; if (typeof render === 'function') render(); } });
  }
  return FC[key];
}
function condAt(spotId, ds, min) {
  const sp = SPOT[spotId] || SPOTS[0], live = FC[sp.id + '|' + ds];
  if (live && live.src === 'live') { const h = live.hours[Math.min(23, Math.floor(min / 60))]; return {wave: h.wave, period: h.period, wind: h.wind, windDir: h.windDir, water: live.water, rain48: live.rain48, coef: live.coef, tide: Math.round(h.tide * 10) / 10}; }
  const d = pdate(ds), ms = d.getTime() + min * 6e4, s = swellAt(sp, ms), w = windAt(sp, ms);
  return {wave: s.wave, period: s.period, wind: w.wind, windDir: w.windDir, water: Math.round(waterTemp(sp, d) * 10) / 10, rain48: rain48(ds, sp.reg), coef: coefAt(ms), tide: Math.round(tideAt(ms) * 10) / 10};
}

// ---------- surf reading helpers ----------
const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
const compass = deg => COMPASS[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];
function windRel(sp, dir) { const off = (sp.face + 180) % 360, d = Math.abs(((dir - off + 540) % 360) - 180); return d <= 50 ? 'off' : d >= 130 ? 'on' : 'side'; }
const REL = {off: 'offshore', on: 'onshore', side: 'side-shore'};
const suit = t => t >= 22 ? 'lycra ou shorty' : t >= 19 ? 'combi 3/2' : t >= 16.5 ? 'combi 4/3' : t >= 14 ? 'combi 4/3, chaussons' : 'combi 5/4, chaussons, cagoule';
function score(sp, h) {
  const w = h.wave, rel = windRel(sp, h.windDir);
  let s = w < .5 ? 0 : w < .8 ? 1 : w <= 2.5 ? 2 : w <= 3.5 ? 1.5 : .5;
  s += h.period >= 12 ? 1.5 : h.period >= 9 ? 1 : .3;
  s += rel === 'off' ? (h.wind < 30 ? 1.5 : .7) : rel === 'side' ? (h.wind < 15 ? .8 : .2) : (h.wind < 10 ? .5 : 0);
  return Math.max(1, Math.min(5, Math.round(s)));
}
const SCORE_TXT = ['', 'Plat ou en vrac', 'Médiocre', 'Correct', 'Bon', 'Excellent'];

// ---------- XP, levels, badges ----------
const hasCrowd = s => !!s.crowd && Object.values(s.crowd).some(v => v > 0);
function xpOf(s) {
  let x = 20 + Math.min(18, Math.round((s.dur || 0) / 10));
  if (hasCrowd(s)) x += 10;
  if (s.clean || (s.poll && s.poll.length)) x += 10;
  if (Array.isArray(s.prod)) x += 5;
  if (s.swallow != null) x += 5;
  if (s.health) x += 15;
  return inSeason(s.date) ? x : Math.round(x * 1.5);
}
const LEVELS = [[0, 'Grom'], [200, 'Local'], [600, 'Waterman'], [1300, 'Sentinelle'], [2500, 'Gardien·ne du spot']];
function levelOf(xp) {
  let i = 0;
  while (i < LEVELS.length - 1 && xp >= LEVELS[i + 1][0]) i++;
  const nx = LEVELS[i + 1];
  return {i, name: LEVELS[i][1], from: LEVELS[i][0], to: nx ? nx[0] : null, next: nx ? nx[1] : null};
}
const monthOf = s => +s.date.slice(5, 7);
const BADGES = [
  ['first', 'Première session', 'Enregistrer une session', S => S.length >= 1],
  ['dawn', 'Dawn patrol', 'Être à l’eau avant 8 h', S => S.some(s => s.start < '08:00')],
  ['winter', 'Hivernal·e', 'Surfer en décembre, janvier ou février', S => S.some(s => [12, 1, 2].includes(monthOf(s)))],
  ['sentinel', 'Sentinelle', 'Signaler une pollution 3 fois', S => S.filter(s => s.poll && s.poll.length).length >= 3],
  ['health', 'Suivi santé', 'Répondre à 5 suivis santé', S => S.filter(s => s.health).length >= 5],
  ['explorer', 'Explorateur·rice', 'Surfer sur 3 spots différents', S => new Set(S.map(s => s.spot)).size >= 3],
  ['marathon', 'Marathon', 'Rester 2 h 30 à l’eau', S => S.some(s => s.dur >= 150)],
  ['lookout', 'Œil de vigie', 'Compter la fréquentation 10 fois', S => S.filter(hasCrowd).length >= 10],
  ['allyear', 'Toute l’année', '10 sessions hors saison balnéaire', S => S.filter(s => !inSeason(s.date)).length >= 10]
];

// ---------- demo data (marked demo:true, never written to the shared database) ----------
const DEMO_NAMES = ['Léa B.', 'Maxime D.', 'Inès L.', 'Hugo P.', 'Camille R.', 'Yanis M.', 'Manon T.', 'Lucas G.', 'Chloé V.', 'Nathan F.', 'Jade C.', 'Théo S.', 'Sarah K.', 'Enzo A.', 'Louise H.', 'Mathis J.', 'Zoé N.', 'Gabriel O.', 'Lina E.', 'Tom W.', 'Anaïs Q.', 'Raphaël U.', 'Eva I.', 'Noah Y.', 'Clara Z.', 'Jules X.', 'Maëlle B.', 'Arthur L.', 'Romane D.', 'Paul M.', 'Alice F.', 'Sacha P.', 'Mila G.', 'Antoine R.', 'Lou T.', 'Ethan V.'];
const SPOT_W = {cdb: 16, gp: 6, cav: 12, par: 7, grav: 14, nord: 8, pen: 9, lac: 9, tor: 6};
const MONTH_W = [.8, .75, .85, .95, 1, 1.1, 1.35, 1.4, 1.2, 1.1, .9, .8];
function demoSession(r, o) {
  const ds = dstr(o.date), summer = inSeason(ds);
  const start = Math.round(pickL(r, [7, 7.5, 8, 8.5, 9, 10, 11, 12, 13, 14, 15, 16, 17, 17.5, 18, 18.5, 19]) * 12) * 5;
  const dur = Math.min(Math.round((50 + r() * 110 + (r() < .12 ? 60 : 0)) / 5) * 5, 1435 - start);
  const cond = condAt(o.spot, ds, start), rainy = cond.rain48 >= 10, poll = [];
  if (r() < .16 + (rainy ? .35 : 0) + (summer ? .08 : 0)) {
    const pool = rainy ? ['trouble', 'mousse', 'odeur', 'macro', 'plastique', 'rejet'] : ['plastique', 'megots', 'filets', 'algues', 'irisation', 'mousse', 'macro', 'animaux'];
    const n = 1 + (r() < .35 ? 1 : 0);
    while (poll.length < n) { const k = pickL(r, pool); if (!poll.includes(k)) poll.push(k); }
  }
  const pr = {solaire: summer ? .85 : .3, parfum: .38, hydratante: .2, maquillage: .07, essence: .09, cigarette: .11, engrais: .025, peinture: .02, autre: .04};
  const prod = Object.keys(pr).filter(k => r() < pr[k]);
  const swallow = r() < .4 ? 0 : r() < .78 ? 1 : 2;
  let health = null;
  if (r() < .74) {
    if (r() < .05 + (rainy ? .15 : 0) + (swallow === 2 ? .06 : 0) + (poll.length ? .04 : 0)) {
      const sym = [], n = 1 + (r() < .25 ? 1 : 0);
      while (sym.length < n) { const k = pickL(r, ['otite', 'otite', 'peau', 'peau', 'gastro', 'gastro', 'yeux', 'orl']); if (!sym.includes(k)) sym.push(k); }
      health = {ok: false, sym};
    } else health = {ok: true, sym: []};
  }
  return {id: 'd' + Math.floor(r() * 1e9).toString(36) + ds.replace(/-/g, ''), uid: o.uid, pseudo: o.pseudo, spot: o.spot, date: ds,
    start: hhmm(start), end: hhmm(start + dur), dur, act: pickW(r, {surf: 70, longboard: 9, bodyboard: 9, kite: 4, windsurf: 2, sup: 4, nage: 2}),
    rating: 1 + Math.floor(r() * 5), crowd: {swimmers: Math.round(summer ? 15 + r() * 160 : r() * 8), riders: Math.round(3 + r() * (summer ? 55 : 25)), fishing: r() < .5 ? 0 : Math.round(r() * 3), leisure: Math.round(r() * (summer ? 6 : 1)), sailing: Math.round(r() * (summer ? 4 : 1))},
    poll, clean: !poll.length && r() < .85, note: '', prod, swallow, cut: r() < .07, health, cond, demo: true, ts: o.date.getTime() + start * 6e4};
}
function makeDemo(today) {
  const r = rng(20201203), out = [];
  const users = DEMO_NAMES.map((n, i) => ({uid: 'demo-' + i, pseudo: n, keep: .2 + r() * .8, fav: pickW(r, SPOT_W)}));
  for (let back = 365; back >= 1; back--) {
    const d = addDays(today, -back), mw = MONTH_W[d.getMonth()], n = Math.round(mw * (.6 + r() * 1.4));
    for (let i = 0; i < n; i++) { const u = pickL(r, users); if (r() > u.keep) continue; out.push(demoSession(r, {uid: u.uid, pseudo: u.pseudo, spot: r() < .6 ? u.fav : pickW(r, SPOT_W), date: d})); }
  }
  [[1, 'cav', '17:10', 70, ['mousse', 'trouble'], 4], [1, 'cav', '18:05', 55, ['trouble'], 9], [1, 'cdb', '09:20', 80, ['plastique'], 2], [2, 'grav', '08:40', 95, [], 13], [2, 'lac', '16:00', 75, ['filets'], 21]].forEach(([b, spot, st, dur, poll, ui]) => {
    const s = demoSession(r, {uid: users[ui].uid, pseudo: users[ui].pseudo, spot, date: addDays(today, -b)});
    Object.assign(s, {start: st, end: hhmm(toMin(st) + dur), dur, poll, clean: !poll.length, health: null, ts: addDays(today, -b).getTime() + toMin(st) * 6e4});
    out.push(s);
  });
  const mine = {cdb: 5, cav: 3, par: 2, grav: 2};
  for (let back = 330; back >= 9; back -= 8 + Math.floor(r() * 12)) out.push(Object.assign(demoSession(r, {uid: 'demo-me', pseudo: '', spot: pickW(r, mine), date: addDays(today, -back)}), {mine: true}));
  const p = demoSession(r, {uid: 'demo-me', pseudo: '', spot: 'cdb', date: addDays(today, -2)});
  Object.assign(p, {start: '08:10', end: '09:55', dur: 105, poll: ['mousse'], clean: false, health: null, mine: true, ts: addDays(today, -2).getTime() + 490 * 6e4});
  out.push(p);
  return out.sort((a, b) => a.ts - b.ts);
}
