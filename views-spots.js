// views-spots.js : conditions at the spot, the day chart, water quality, health follow-up.

const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
function interp(curve, m) {
  for (let i = 1; i < curve.length; i++) {
    if (curve[i][0] >= m) { const a = curve[i - 1], b = curve[i]; return a[1] + (b[1] - a[1]) * (m - a[0]) / ((b[0] - a[0]) || 1); }
  }
  return curve[curve.length - 1][1];
}
function spotQuality(spotId) {
  const now = Date.now(), all = sessionsAll().filter(s => s.spot === spotId);
  const reports = all.filter(s => s.poll.length && now - s.ts < 72 * 36e5 && s.ts <= now).sort((a, b) => b.ts - a.ts);
  const sick = all.filter(s => s.health && !s.health.ok && now - s.ts < 7 * 864e5).length;
  const rain = forecast(spotId, new Date()).rain48;
  const severe = reports.some(s => s.poll.some(k => ['rejet', 'irisation', 'mousse', 'odeur', 'animaux'].includes(k)));
  const level = reports.length >= 2 || severe || sick >= 2 ? 'bad' : reports.length || rain >= 10 || sick ? 'warn' : 'ok';
  return {level, reports, sick, rain};
}
const QTXT = {ok: 'Rien à signaler', warn: 'Vigilance', bad: 'Alerte pollution'};
const QICON = {ok: 'check', warn: 'alert', bad: 'flag'};
const qPill = (q, short) => '<span class="pill ' + q + '">' + icon(QICON[q]) + (short && q === 'ok' ? 'RAS' : QTXT[q]) + '</span>';

VIEWS.spots = () => {
  const sp = SPOT[ST.spot], day = forecast(sp.id, new Date()), nm = nowMin(), h = day.hours[Math.min(23, Math.floor(nm / 60))];
  const rel = windRel(sp, h.windDir), sc = score(sp, h), tideNow = interp(day.curve, nm), rising = interp(day.curve, nm + 20) > tideNow;
  const next = day.ext.find(e => e.m > nm), q = spotQuality(sp.id), pend = pendingFollow()[0];
  POST.push(drawDayInit);
  return `
  <section class="hero">
    <img class="hero-image" src="https://images.unsplash.com/photo-1502680390469-be75c86b636f?auto=format&amp;fit=crop&amp;w=1920&amp;h=1080&amp;q=82" alt="" fetchpriority="high">
    <div class="wrap hero-inner">
      <p class="eyebrow">Le carnet de surf</p>
      <h1>Chaque session<br><em>compte.</em></h1>
      <p class="hero-description">Préparez vos sorties, gardez une trace de vos sessions et observez l’état de l’eau sur vos spots.</p>
      <div class="hero-actions">
        ${ST.live ? `<a class="btn pri big" href="#session">${icon('timer')}Session en cours</a>` : `<button class="btn pri big" data-a="startLive" data-spot="${sp.id}">${icon('play')}Démarrer ma session</button>`}
        <a class="text-link" href="#mission" data-a="toMission">Pourquoi ce projet ? <span aria-hidden="true">↓</span></a>
      </div>
    </div>
  </section>
  <section class="band sea">
    <div class="wrap">
      ${ST.intro ? '<div class="intro"><p>Choisis ton spot, lance ta session, réponds au debrief en une minute : chaque sortie documente la qualité de l’eau, toute l’année.</p><button class="btn on" data-a="hideIntro">Compris</button></div>' : ''}
      <div class="spot-head">
        <div>
          <label class="sr" for="spotSel">Spot</label>
          <select id="spotSel" class="spot-sel" data-in="spot">${SPOTS.map(s => `<option value="${s.id}"${s.id === sp.id ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
          <p class="muted">${esc(sp.city)}, ${longDate(new Date())}. ${day.src === 'live' ? 'Prévisions Open-Meteo.' : 'Prévisions simulées pour la démo.'}</p>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center">
          <span class="tag">Indice ${sc}/5, ${SCORE_TXT[sc].toLowerCase()}</span>
          ${ST.live ? `<a class="btn pri big" href="#session">${icon('timer')}Session en cours</a>` : `<button class="btn pri big" data-a="startLive" data-spot="${sp.id}">${icon('play')}Démarrer ma session</button>`}
        </div>
      </div>
      <div class="reads">
        <div class="read"><span class="k">Houle</span><b>${fmt(h.wave, 1)} m</b><span>${h.period} s, de ${compass(h.dir)}</span></div>
        <div class="read"><span class="k">Vent</span><b>${h.wind} km/h</b><span>${compass(h.windDir)} <em class="tag ${rel === 'off' ? 'g' : rel === 'on' ? 'b' : ''}" style="font-style:normal">${REL[rel]}</em></span></div>
        <div class="read"><span class="k">Marée ${rising ? 'montante' : 'descendante'}</span><b>${next ? (next.hi ? 'PM ' : 'BM ') + hhmm(next.m) : fmt(tideNow, 1) + ' m'}</b><span>coef. ${day.coef}, ${fmt(tideNow, 1)} m maintenant</span></div>
        <div class="read"><span class="k">Eau</span><b>${fmt(day.water, 1)} °C</b><span>${suit(day.water)}</span></div>
      </div>
      <div class="fig day" id="dayFig" data-xtip role="img" aria-label="Journée au spot : marée, houle et vent heure par heure"></div>
      <div class="legend" style="color:var(--on2)">
        <span><i style="background:#a8d8c4"></i>Houle (m)</span><span><i style="background:rgba(255,255,255,.35)"></i>Marée</span>
        <span><i style="background:#e3fb9c"></i>Vent offshore</span><span><i style="background:rgba(255,255,255,.85)"></i>side-shore</span><span><i style="background:#ffb3a6"></i>onshore</span>
        <span><i style="background:#ff6c57;width:3px"></i>Maintenant</span>
      </div>
    </div>
  </section>
  <section class="band">
    <div class="wrap grid2">
      <div class="col-gap">${pend ? followCard(pend) : ''}${qualityCard(q)}</div>
      <div class="col-gap">${alertsCard()}${spotsCard(sp.id)}</div>
    </div>
  </section>
  <section class="mission" id="mission" aria-labelledby="mission-title">
    <div class="wrap mission-layout">
      <div class="mission-copy">
        <p class="eyebrow">La mission</p>
        <h2 id="mission-title">Des eaux surveillées toute l’année.</h2>
        <p>Les surfeurs et surfeuses se mettent à l’eau en toute saison. Les pollutions bactériennes, chimiques et les déchets peuvent affecter leur santé.</p>
        <p>La fréquence des sorties, le temps passé dans l’eau et les observations sur les spots aident à documenter cette exposition. Surfrider Foundation Europe s’appuie sur ce travail pour défendre une surveillance des eaux littorales toute l’année.</p>
        <a class="text-link" href="https://surfrider.eu/">Découvrir Surfrider Foundation Europe <span aria-hidden="true">↗</span></a>
      </div>
      <figure class="mission-photo"><img src="https://images.pexels.com/photos/19135523/pexels-photo-19135523.jpeg?auto=compress&amp;cs=tinysrgb&amp;w=1200" alt="Une personne porte sa planche de surf dans l’eau." width="1200" height="900" loading="lazy" decoding="async"></figure>
    </div>
  </section>
  <section class="carnet-callout" aria-labelledby="carnet-title">
    <div class="wrap callout-inner">
      <div><h2 id="carnet-title">Essayez le carnet.</h2><p>Vos sessions sont enregistrées dans ce navigateur.</p></div>
      <a class="btn big dark" href="#carnet">Ouvrir mon carnet <span aria-hidden="true">↗</span></a>
    </div>
  </section>`;
};

function followCard(s) {
  const f = ST.follow[s.id] || {open: false, sym: []}, id = esc(s.id);
  return `<div class="card alert">
    <div class="card-head"><h2>Suivi santé</h2><span class="pill neu">${icon('heart')}+15 XP</span></div>
    <p>Ta session à <b>${esc(spotName(s.spot))}</b>, ${esc(dayLabel(s.date))} à ${esc(s.start)}. As-tu eu des symptômes depuis ?</p>
    <p class="muted small" style="margin-top:6px">Un tiers des surfeurs dit avoir déjà eu une otite, une gastro ou une irritation après une session. Ta réponse aide à relier qualité de l’eau et santé.</p>
    ${f.open ? `<div class="q"><span class="lab">Qu’as-tu ressenti ?</span><div class="chips">${SYMS.map(([k, v]) => `<button class="chip" aria-pressed="${f.sym.includes(k)}" data-a="fSym" data-id="${id}" data-k="${k}">${v}</button>`).join('')}</div></div>
      <div class="wz-nav"><button class="btn" data-a="fCancel" data-id="${id}">Annuler</button><button class="btn pri" data-a="fSend" data-id="${id}"${f.sym.length ? '' : ' disabled'}>Envoyer</button></div>`
    : `<div class="chips" style="margin-top:14px"><button class="btn pri" data-a="fOk" data-id="${id}">${icon('check')}Rien à signaler</button><button class="btn" data-a="fOpen" data-id="${id}">J’ai eu des symptômes</button></div>`}
  </div>`;
}
function qualityCard(q) {
  const n = q.reports.length, season = inSeason(dstr(new Date()));
  return `<div class="card">
    <div class="card-head"><h2>Qualité de l’eau</h2>${qPill(q.level)}</div>
    <p>${n ? n + ' signalement' + (n > 1 ? 's' : '') + ' de pollution sur 72 h.' : 'Aucun signalement de pollution sur 72 h.'} ${q.sick === 1 ? '1 surfeur a déclaré des symptômes cette semaine.' : q.sick > 1 ? q.sick + ' surfeurs ont déclaré des symptômes cette semaine.' : ''}</p>
    <p class="muted" style="margin-top:8px">Pluie sur 48 h : <b>${fmt(q.rain, 1)} mm</b>.${q.rain >= 10 ? ' Après de fortes pluies, les débordements des réseaux d’eaux usées augmentent le risque bactériologique.' : ''}</p>
    <p class="muted" style="margin-top:8px">${season ? 'Saison balnéaire : des contrôles sanitaires officiels ont lieu en ce moment.' : 'Hors saison balnéaire, aucun contrôle sanitaire officiel n’est imposé. Tes observations comblent ce vide.'}</p>
    ${n ? `<ul class="rows" style="margin-top:10px">${q.reports.slice(0, 3).map(s => `<li style="padding:8px 0"><b>${esc(dayLabel(s.date))} ${esc(s.start)}</b> : ${s.poll.map(k => esc(nameOf(POLLS, k))).join(', ')} <span class="muted">(${esc(pseudoOf(s))})</span></li>`).join('')}</ul>` : ''}
    <p class="muted small" style="margin-top:10px">Indicateur communautaire calculé à partir des sessions. Il ne remplace pas un contrôle officiel.</p>
  </div>`;
}
function alertsCard() {
  const now = Date.now();
  const list = sessionsAll().filter(s => s.poll.length && now - s.ts < 72 * 36e5 && s.ts <= now).sort((a, b) => b.ts - a.ts).slice(0, 5);
  return `<div class="card">
    <div class="card-head"><h2>Signalements récents</h2><span class="muted small">72 dernières heures</span></div>
    ${list.length ? `<ul class="rows">${list.map(s => `<li><button class="srow" data-a="pickSpot" data-spot="${s.spot}"><span class="flag"></span><span class="t"><b>${esc(spotName(s.spot))}</b><span>${s.poll.map(k => esc(nameOf(POLLS, k))).join(', ')}</span></span><span class="r">${esc(dayLabel(s.date))}<small>${esc(s.start)}</small></span></button></li>`).join('')}</ul>` : '<p class="muted">Aucun signalement sur les spots suivis.</p>'}
  </div>`;
}
function spotsCard(cur) {
  const hr = Math.min(23, Math.floor(nowMin() / 60));
  return `<div class="card">
    <div class="card-head"><h2>Autres spots</h2><span class="muted small">houle et vent maintenant</span></div>
    <ul class="rows">${SPOTS.filter(s => s.id !== cur).map(s => {
      const hd = forecast(s.id, new Date()).hours[hr], rel = windRel(s, hd.windDir);
      return `<li><button class="srow" data-a="pickSpot" data-spot="${s.id}"><span class="d">${fmt(hd.wave, 1)}<small>m</small></span><span class="t"><b>${esc(s.name)}</b><span>${esc(s.city)}, vent ${REL[rel]} ${hd.wind} km/h</span></span><span class="r">${qPill(spotQuality(s.id).level, true)}</span></button></li>`;
    }).join('')}</ul>
  </div>`;
}

// ---------- the day chart: tide mass, swell columns, wind arrows, shared time axis ----------
let dayRO = null;
function drawDayInit() { const el = $('#dayFig'); if (!el) return; if (dayRO) dayRO.disconnect(); dayRO = new ResizeObserver(() => drawDay(el)); dayRO.observe(el); }
function showTipAt(html, x, y) {
  const tip = $('#tip'); tip.innerHTML = html; tip.hidden = false;
  const r = tip.getBoundingClientRect();
  let L = x + 14, T = y - r.height - 12;
  if (L + r.width > innerWidth - 8) L = x - r.width - 14;
  if (T < 8) T = y + 18;
  tip.style.left = Math.max(8, L) + 'px'; tip.style.top = T + 'px';
}
function drawDay(el) {
  const W = el.clientWidth, H = el.clientHeight;
  if (!W || !H) return;
  const sp = SPOT[ST.spot], day = forecast(sp.id, new Date()), nm = nowMin(), narrow = W < 560;
  const t0 = 300, t1 = 1380, L = 6, R = 6, x = m => L + (m - t0) / (t1 - t0) * (W - L - R);
  const tT = 30, tB = Math.round(H * .36), wT = tB + 34, wB = H - 72, arY = H - 36;
  const tv = day.curve.filter(p => p[0] >= t0 && p[0] <= t1), tMax = Math.max(4.6, ...tv.map(p => p[1])), ty = v => tB - v / tMax * (tB - tT);
  const line = tv.map((p, i) => (i ? 'L' : 'M') + x(p[0]).toFixed(1) + ' ' + ty(p[1]).toFixed(1)).join(' ');
  const hrs = day.hours.filter(hd => hd.h >= 5 && hd.h < 23), wMax = Math.max(2.5, ...hrs.map(hd => hd.wave)), wy = v => wB - v / wMax * (wB - wT);
  const colW = x(360) - x(300), bw = Math.max(3, Math.min(24, colW * .6)), peak = hrs.reduce((a, b) => b.wave > a.wave ? b : a, hrs[0]);
  const step = narrow ? 2 : 1, relC = {off: '#e3fb9c', side: 'rgba(255,255,255,.85)', on: '#ffb3a6'};
  let s = '';
  s += `<rect x="${x(t0)}" y="0" width="${Math.max(0, x(Math.max(t0, day.rise)) - x(t0))}" height="${H - 22}" fill="rgba(0,12,22,.25)"/>`;
  s += `<rect x="${x(Math.min(t1, day.set))}" y="0" width="${Math.max(0, x(t1) - x(Math.min(t1, day.set)))}" height="${H - 22}" fill="rgba(0,12,22,.25)"/>`;
  if (ST.live && ST.live.spot === sp.id) { const a = new Date(ST.live.t0); const m0 = Math.max(t0, a.getHours() * 60 + a.getMinutes()); s += `<rect x="${x(m0)}" y="${tT - 6}" width="${Math.max(2, x(nm) - x(m0))}" height="${wB - tT + 6}" fill="rgba(255,108,87,.18)"/>`; }
  s += `<text x="${L}" y="16">Marée (m)</text><text x="${L}" y="${tB + 22}">Houle (m)</text><text x="${L}" y="${wB + 18}">Vent</text>`;
  s += `<path d="${line} L${x(tv[tv.length - 1][0]).toFixed(1)} ${tB} L${x(tv[0][0]).toFixed(1)} ${tB}Z" fill="rgba(255,255,255,.16)"/><path d="${line}" fill="none" stroke="#cfe8d8" stroke-width="2" stroke-linejoin="round"/>`;
  s += `<line x1="${L}" x2="${W - R}" y1="${tB}" y2="${tB}" stroke="rgba(255,255,255,.25)"/><line x1="${L}" x2="${W - R}" y1="${wB}" y2="${wB}" stroke="rgba(255,255,255,.25)"/>`;
  day.ext.filter(e => e.m >= t0 + 20 && e.m <= t1 - 20).forEach(e => {
    const ex = x(e.m), ey = ty(e.v), anchor = ex < 60 ? 'start' : ex > W - 60 ? 'end' : 'middle';
    s += `<circle cx="${ex}" cy="${ey}" r="4" fill="#cfe8d8" stroke="#122923" stroke-width="2"/><text class="hl" x="${ex}" y="${ey - 9}" text-anchor="${anchor}">${e.hi ? 'PM' : 'BM'} ${hhmm(e.m)}${narrow ? '' : ', ' + fmt(e.v, 1) + ' m'}</text>`;
  });
  hrs.forEach(hd => {
    const cx = x(hd.h * 60 + 30), y = wy(hd.wave), r = Math.min(4, bw / 2);
    s += `<path d="M${(cx - bw / 2).toFixed(1)} ${wB} V${(y + r).toFixed(1)} Q${(cx - bw / 2).toFixed(1)} ${y.toFixed(1)} ${(cx - bw / 2 + r).toFixed(1)} ${y.toFixed(1)} H${(cx + bw / 2 - r).toFixed(1)} Q${(cx + bw / 2).toFixed(1)} ${y.toFixed(1)} ${(cx + bw / 2).toFixed(1)} ${(y + r).toFixed(1)} V${wB}Z" fill="#a8d8c4"/>`;
    if (hd === peak) s += `<text class="hl" x="${cx}" y="${y - 7}" text-anchor="middle">${fmt(hd.wave, 1)}</text>`;
    if (hd.h % step === 0) {
      s += `<g transform="translate(${cx.toFixed(1)} ${arY}) rotate(${hd.windDir})"><path d="M0 -8V8M-4.5 3.5L0 8 4.5 3.5" fill="none" stroke="${relC[windRel(sp, hd.windDir)]}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>`;
      if (!narrow && hd.h % 3 === 0) s += `<text x="${cx + 11}" y="${arY + 5}">${hd.wind}</text>`;
    }
  });
  for (let hh = 6; hh <= 21; hh += narrow ? 3 : 2) s += `<text x="${x(hh * 60)}" y="${H - 4}" text-anchor="middle">${hh} h</text>`;
  if (nm >= t0 && nm <= t1) { const nx = x(nm); s += `<line x1="${nx}" x2="${nx}" y1="${tT - 8}" y2="${H - 22}" stroke="#ff6c57" stroke-width="2"/><text class="hl" x="${nx + (nx > W - 90 ? -6 : 6)}" y="${tT - 12}" text-anchor="${nx > W - 90 ? 'end' : 'start'}">${hhmm(nm)}</text>`; }
  s += `<line id="dayHair" x1="0" x2="0" y1="${tT - 6}" y2="${H - 22}" stroke="#fff" stroke-width="1" opacity="0"/><rect id="dayHit" x="${L}" y="0" width="${W - L - R}" height="${H}" fill="transparent"/>`;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${s}</svg>`;
  const svg = el.firstChild, hair = svg.querySelector('#dayHair');
  svg.addEventListener('pointermove', e => {
    const b = svg.getBoundingClientRect(), m = t0 + (e.clientX - b.left - L) / (W - L - R) * (t1 - t0);
    const hh = Math.max(5, Math.min(22, Math.floor(m / 60))), hd = day.hours[hh], cx = x(hh * 60 + 30);
    hair.setAttribute('x1', cx); hair.setAttribute('x2', cx); hair.setAttribute('opacity', '.8');
    showTipAt(`<b>${hh} h</b>\nHoule ${fmt(hd.wave, 1)} m, ${hd.period} s\nVent ${hd.wind} km/h ${compass(hd.windDir)}, ${REL[windRel(sp, hd.windDir)]}\nMarée ${fmt(interp(day.curve, hh * 60 + 30), 1)} m`, e.clientX, e.clientY);
  });
  svg.addEventListener('pointerleave', () => { hair.setAttribute('opacity', '0'); $('#tip').hidden = true; });
}

ACT.hideIntro = () => { ST.intro = false; lsSet('intro', false); render(true); };
INP.spot = el => { if (SPOT[el.value]) { ST.spot = el.value; lsSet('spot', ST.spot); render(true); } };
ACT.pickSpot = el => { if (!SPOT[el.dataset.spot]) return; ST.spot = el.dataset.spot; lsSet('spot', ST.spot); if (ST.view !== 'spots') go('spots'); else render(true); window.scrollTo({top: 0, behavior: 'smooth'}); };
const afterHealth = () => { render(true); if (!$('#modal').hidden && typeof refreshModal === 'function') refreshModal(); };
ACT.fOk = el => { setHealth(el.dataset.id, {ok: true, sym: []}); afterHealth(); };
ACT.fOpen = el => { ST.follow[el.dataset.id] = {open: true, sym: []}; afterHealth(); };
ACT.fCancel = el => { delete ST.follow[el.dataset.id]; afterHealth(); };
ACT.fSym = el => { const f = ST.follow[el.dataset.id]; if (!f) return; const k = el.dataset.k; f.sym = f.sym.includes(k) ? f.sym.filter(x => x !== k) : f.sym.concat(k); afterHealth(); };
ACT.fSend = el => { const f = ST.follow[el.dataset.id]; if (!f || !f.sym.length) return; setHealth(el.dataset.id, {ok: false, sym: f.sym}); afterHealth(); };

ACT.toMission = () => document.getElementById('mission').scrollIntoView({behavior: 'smooth'}); // le hash sert au routage des vues
