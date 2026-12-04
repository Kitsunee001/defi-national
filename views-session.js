// views-session.js : live session timer, the one-minute debrief, submission and reward.

const BADGE_IC = {first: 'star', dawn: 'sun', winter: 'snow', sentinel: 'flag', health: 'heart', explorer: 'map', marathon: 'timer', lookout: 'eye', allyear: 'calendar'};
const WZ_TITLES = ['Ta session', 'Le spot', 'L’eau et le milieu', 'Toi aujourd’hui', 'On envoie ?'];
const zeroCrowd = () => ({swimmers: 0, riders: 0, fishing: 0, leisure: 0, sailing: 0});
const blankDraft = (spot, date, s, e) => ({spot, date, start: hhmm(s), end: hhmm(e), act: 'surf', rating: 0, crowd: zeroCrowd(), crowdDone: false, poll: [], clean: false, note: '', prod: null, swallow: null, cut: false, step: 0});
const saveDraft = () => lsSet('draft', ST.draft);
const draftDur = d => toMin(d.end) - toMin(d.start);
function draftErr(d) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date) || d.date > dstr(new Date())) return 'Choisis une date qui n’est pas dans le futur.';
  const du = draftDur(d);
  if (du <= 0) return 'L’heure de fin doit suivre l’heure de début.';
  if (du > 720) return 'Plus de 12 h dans l’eau ? Vérifie les heures.';
  return '';
}
const press = (sel, fn) => document.querySelectorAll(sel).forEach(b => b.setAttribute('aria-pressed', String(!!fn(b))));

VIEWS.session = () => ST.live ? liveView() : ST.draft ? wizardView() : ST.done ? doneView() : startView();

function startView() {
  const sp = SPOT[ST.spot], n = myReal().length;
  return `<section class="band sea"><div class="wrap">
    <h1>Nouvelle session</h1>
    <p class="muted" style="margin-top:8px;max-width:62ch">Lance le chrono en entrant dans l’eau, ou ajoute une session passée. Le debrief prend une minute et remplace la fiche papier : durée, fréquentation, pollution visible, produits utilisés.</p>
    <div class="choices">
      <button class="choice" data-a="startLive" data-spot="${sp.id}">${icon('play')}<b>Je pars à l’eau</b><span>Chrono lancé à ${esc(sp.name)}. Le spot se change dans l’onglet Spots.</span></button>
      <button class="choice" data-a="manual">${icon('plus')}<b>J’ajoute une session passée</b><span>Date, horaires et observations, à remplir maintenant.</span></button>
    </div>
  </div></section>
  <section class="band"><div class="wrap grid2">
    <div class="card"><h2>Pourquoi chaque session compte</h2><p style="margin-top:8px">En Europe, la qualité des eaux de baignade n’est surveillée qu’en saison estivale. Les surfeurs sont à l’eau toute l’année. Tes sessions donnent la fréquence, la durée d’exposition et l’état du milieu qui manquent pour défendre une surveillance toute l’année.</p></div>
    <div class="card"><h2>Ce qui est partagé</h2><p style="margin-top:8px">${DB.on ? 'Ton pseudo et tes sessions sont visibles par les personnes qui ont accès à cette page, et agrégés dans l’onglet Association.' : 'Sans base partagée, tes sessions restent dans ce navigateur : elles alimentent ton carnet et l’onglet Association sur cet appareil.'}</p><p class="muted small" style="margin-top:8px">${n ? n + ' session' + (n > 1 ? 's' : '') + ' enregistrée' + (n > 1 ? 's' : '') + ' par toi.' : 'Aucune session enregistrée par toi pour l’instant.'}</p></div>
  </div></section>`;
}

function liveView() {
  const L = ST.live, sp = SPOT[L.spot] || SPOTS[0], a = new Date(L.t0), m0 = a.getHours() * 60 + a.getMinutes(), c = condAt(sp.id, dstr(a), m0);
  return `<section class="band sea"><div class="wrap">
    <p class="muted">En session à</p><h1>${esc(sp.name)}</h1>
    <div class="clock" id="liveClock" style="margin-top:18px">${clockTxt(Date.now() - L.t0)}</div>
    <p class="muted" style="margin-top:6px">Départ à ${hhmm(m0)}. Houle ${fmt(c.wave, 1)} m, ${c.period} s. Vent ${c.wind} km/h de ${compass(c.windDir)}. Eau ${fmt(c.water, 1)} °C.</p>
    <div class="chips" style="margin-top:24px">
      <button class="btn pri big" data-a="endLive">${icon('stop')}Je sors de l’eau</button>
      <button class="btn on big" data-a="cancelLive">${ST.confirm === 'live' ? 'Confirmer l’annulation' : 'Annuler la session'}</button>
    </div>
    <p class="muted small" style="margin-top:16px">Tu peux quitter la page : le chrono reprend à ton retour sur cet appareil.</p>
  </div></section>`;
}

function wizardView() {
  const d = ST.draft, st = Math.max(0, Math.min(4, d.step || 0)), err = draftErr(d);
  const body = [wzSession, wzCrowd, wzEnv, wzProd, wzRecap][st](d, err);
  return `<section class="band"><div class="wrap wz">
    <p class="muted">Debrief, étape ${st + 1} sur 5. Toutes les questions après la première sont facultatives.</p>
    <h1 style="margin-top:4px">${WZ_TITLES[st]}</h1>
    <div class="wz-steps" aria-hidden="true">${WZ_TITLES.map((w, i) => `<i class="${i <= st ? 'on' : ''}"></i>`).join('')}</div>
    ${body}
    <div class="wz-nav">
      <div style="display:flex;gap:10px;flex-wrap:wrap">${st ? `<button type="button" class="btn" data-a="wzGo" data-to="${st - 1}">${icon('left')}Retour</button>` : ''}<button type="button" class="btn" data-a="cancelDraft">${ST.confirm === 'draft' ? 'Confirmer : tout effacer' : 'Abandonner'}</button></div>
      ${st < 4 ? `<button type="button" class="btn pri" id="wzNext" data-a="wzGo" data-to="${st + 1}"${st === 0 && err ? ' disabled' : ''}>Suivant${icon('right')}</button>` : `<button type="button" class="btn pri big" data-a="submit">${icon('check')}Envoyer ma session</button>`}
    </div>
  </div></section>`;
}
function wzSession(d, err) {
  const du = draftDur(d);
  return `<div class="q"><div class="row">
      <div class="field"><label for="dSpot">Spot</label><select id="dSpot" class="inp" data-in="dSpot">${SPOTS.map(s => `<option value="${s.id}"${s.id === d.spot ? ' selected' : ''}>${esc(s.name)}, ${esc(s.city)}</option>`).join('')}</select></div>
      <div class="field"><label for="dDate">Date</label><input type="date" id="dDate" data-in="dDate" value="${esc(d.date)}" max="${dstr(new Date())}"></div>
    </div></div>
    <div class="q"><div class="row">
      <div class="field"><label for="dStart">Début</label><input type="time" id="dStart" data-in="dStart" value="${esc(d.start)}"></div>
      <div class="field"><label for="dEnd">Fin</label><input type="time" id="dEnd" data-in="dEnd" value="${esc(d.end)}"></div>
      <div class="field"><span style="font-weight:600;font-size:15px">Durée</span><output id="durOut" style="font:600 28px/44px var(--head)">${du > 0 ? fmtDur(du) : '–'}</output></div>
    </div>
    <p id="dErr" class="small" role="alert" style="color:var(--red);min-height:1.4em">${esc(err)}</p></div>
    <div class="q"><span class="lab">Activité</span><div class="chips">${ACTS.map(([k, v]) => `<button type="button" class="chip" aria-pressed="${d.act === k}" data-a="dAct" data-k="${k}">${v}</button>`).join('')}</div></div>
    <div class="q"><span class="lab" id="rateLab">Qualité des vagues</span><div class="stars" role="group" aria-labelledby="rateLab">${[1, 2, 3, 4, 5].map(i => `<button type="button" aria-pressed="${i <= d.rating}" aria-label="${i} sur 5" data-a="dRate" data-k="${i}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON.star}"/></svg></button>`).join('')}</div></div>`;
}
function wzCrowd(d) {
  return `<p class="muted" style="margin-top:12px">Un coup d’œil en sortant de l’eau suffit : une estimation vaut mieux que rien.</p>
    <div class="q">${CROWD.map(([k, v]) => `<div class="stepper"><span>${v}</span><div class="ctl">
      <button type="button" class="icon-btn" data-a="dCrowd" data-k="${k}" data-d="-1" aria-label="${v} : moins">${icon('minus')}</button>
      <output aria-live="polite">${d.crowd[k]}</output>
      <button type="button" class="icon-btn" data-a="dCrowd" data-k="${k}" data-d="1" aria-label="${v} : plus">${icon('plus')}</button>
      ${k === 'swimmers' || k === 'riders' ? `<button type="button" class="btn" data-a="dCrowd" data-k="${k}" data-d="10">+10</button>` : ''}
    </div></div>`).join('')}</div>`;
}
function wzEnv(d) {
  return `<div class="q"><span class="lab">Pollution visible pendant la session</span>
      <div class="chips"><button type="button" class="chip ok" aria-pressed="${d.clean}" data-a="dClean">Rien d’anormal</button>${POLLS.map(([k, v]) => `<button type="button" class="chip" aria-pressed="${d.poll.includes(k)}" data-a="dPoll" data-k="${k}">${v}</button>`).join('')}</div></div>
    <div class="q"><span class="lab">As-tu bu la tasse ?</span><div class="seg" role="group" aria-label="Eau avalée">${SWALLOW.map((v, i) => `<button type="button" aria-pressed="${d.swallow === i}" data-a="dSwallow" data-k="${i}">${v}</button>`).join('')}</div></div>
    <div class="q"><span class="lab">Coupure ou plaie ouverte</span><div class="chips"><button type="button" class="chip" aria-pressed="${d.cut}" data-a="dCut">Oui, j’avais une plaie</button></div><p class="muted small">L’eau avalée et les plaies sont les principales portes d’entrée des bactéries.</p></div>
    <div class="q field"><label for="dNote">Une remarque (facultatif)</label><textarea id="dNote" data-in="note" maxlength="280" placeholder="Odeur près de l’émissaire, sac plastique au line-up…">${esc(d.note)}</textarea></div>`;
}
function wzProd(d) {
  const p = d.prod;
  return `<p class="muted" style="margin-top:12px">Ces produits finissent dans l’eau ou sur ta peau. Ils aident à interpréter les analyses chimiques.</p>
    <div class="q"><span class="lab">Utilisés aujourd’hui</span><div class="chips"><button type="button" class="chip ok" aria-pressed="${Array.isArray(p) && !p.length}" data-a="dProd" data-k="none">Aucun</button>${PRODS.map(([k, v]) => `<button type="button" class="chip" aria-pressed="${!!p && p.includes(k)}" data-a="dProd" data-k="${k}">${v}</button>`).join('')}</div></div>`;
}
function wzRecap(d) {
  const du = draftDur(d), none = '<span class="muted">non renseigné</span>';
  const xp = xpOf({dur: du, date: d.date, crowd: d.crowdDone ? d.crowd : null, clean: d.clean, poll: d.poll, prod: d.prod, swallow: d.swallow, health: null});
  const rows = [
    ['Spot', esc(spotName(d.spot)) + ', ' + esc(SPOT[d.spot].city)],
    ['Date', esc(longDate(pdate(d.date)))],
    ['Horaires', esc(d.start) + ' à ' + esc(d.end) + ' (' + fmtDur(du) + ')'],
    ['Activité', esc(nameOf(ACTS, d.act)) + (d.rating ? ', vagues ' + d.rating + '/5' : '')],
    ['Fréquentation', d.crowdDone ? CROWD.map(([k, v]) => d.crowd[k] + ' ' + v.toLowerCase()).join(', ') : none],
    ['Pollution', d.clean ? 'Rien d’anormal' : d.poll.length ? d.poll.map(k => esc(nameOf(POLLS, k))).join(', ') : none],
    ['Eau avalée', d.swallow == null ? none : SWALLOW[d.swallow] + (d.cut ? ', plaie ouverte' : '')],
    ['Produits', Array.isArray(d.prod) ? (d.prod.length ? d.prod.map(k => esc(nameOf(PRODS, k))).join(', ') : 'Aucun') : none]
  ];
  if (d.note.trim()) rows.push(['Remarque', esc(d.note.trim())]);
  return `<dl class="dl" style="margin-top:20px">${rows.map(r => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('')}</dl>
    <div class="card" style="margin-top:22px"><div class="card-head"><h3>+${xp} XP</h3>${inSeason(d.date) ? '' : '<span class="pill neu">Bonus hors saison +50 %</span>'}</div>
    <p class="muted small">Les conditions (houle, vent, marée, pluie sur 48 h, température de l’eau) sont ajoutées automatiquement. ${DB.on ? 'Ton pseudo et cette session seront visibles par les personnes ayant accès à cette page.' : 'Sans base partagée, la session reste dans ce navigateur.'}</p></div>`;
}

function doneView() {
  const D = ST.done, xp = sessionsMine().reduce((a, s) => a + xpOf(s), 0), lv = levelOf(xp);
  const prog = lv.to ? Math.round((xp - lv.from) / (lv.to - lv.from) * 100) : 100;
  POST.push(() => { const b = $('#xpFill'); if (b) requestAnimationFrame(() => requestAnimationFrame(() => { b.style.width = prog + '%'; })); });
  return `<section class="band sea"><div class="wrap">
    <p class="muted">Session enregistrée</p><h1>+${D.xp} XP, merci !</h1>
    <p class="muted" style="margin-top:8px;max-width:62ch">${fmtDur(D.dur)} à ${esc(spotName(D.spot))}${D.off ? ', hors saison balnéaire, quand aucun contrôle officiel n’a lieu' : ''}.${D.poll ? ' Ton signalement apparaît dans l’onglet Spots.' : ''}</p>
    <div style="max-width:520px;margin-top:22px"><div style="display:flex;justify-content:space-between;gap:12px;font-weight:600"><span>${esc(lv.name)}</span><span>${lv.to ? fmt(lv.to - xp) + ' XP avant ' + esc(lv.next) : 'Niveau maximum'}</span></div><div class="xpbar" style="margin-top:8px;background:var(--onl)"><i id="xpFill" style="width:0%"></i></div></div>
    ${D.badges.length ? `<h2 style="margin-top:26px">Nouveau badge</h2><div class="badges" style="margin-top:12px;color:var(--ink)">${D.badges.map(id => { const b = BADGES.find(x => x[0] === id); return `<div class="badge"><span class="med">${icon(BADGE_IC[id] || 'star')}</span><span><b>${esc(b[1])}</b><small>${esc(b[2])}</small></span></div>`; }).join('')}</div>` : ''}
    <div class="chips" style="margin-top:26px"><a class="btn pri" href="#carnet">Voir mon carnet</a><button class="btn on" data-a="doneOk">Retour aux spots</button></div>
    <p class="muted small" style="margin-top:14px">Dans 12 h, on te demandera si tu as eu des symptômes.</p>
  </div></section>`;
}

// ---------- actions ----------
ACT.startLive = el => { ST.live = {spot: SPOT[el.dataset.spot] ? el.dataset.spot : ST.spot, t0: Date.now()}; lsSet('live', ST.live); ST.done = null; ST.confirm = null; go('session'); toast('Chrono lancé. Bonne session !'); };
ACT.endLive = () => {
  const L = ST.live; if (!L) return;
  const a = new Date(L.t0), now = new Date(), s = a.getHours() * 60 + a.getMinutes();
  const e = Math.min(1439, s + Math.max(5, Math.round((now - a) / 6e4)));
  ST.draft = blankDraft(L.spot, dstr(a), s, e); ST.live = null; ST.confirm = null; lsSet('live', null); saveDraft(); render(true);
};
ACT.cancelLive = () => { if (ST.confirm !== 'live') { ST.confirm = 'live'; render(true); return; } ST.confirm = null; ST.live = null; lsSet('live', null); render(true); };
ACT.manual = () => { const now = new Date(), e = Math.max(90, Math.floor((now.getHours() * 60 + now.getMinutes()) / 5) * 5); ST.draft = blankDraft(ST.spot, dstr(now), e - 90, e); ST.done = null; saveDraft(); render(true); };
ACT.cancelDraft = () => { if (ST.confirm !== 'draft') { ST.confirm = 'draft'; render(true); return; } ST.confirm = null; ST.draft = null; lsSet('draft', null); render(true); };
ACT.wzGo = el => {
  const d = ST.draft; if (!d) return;
  const to = +el.dataset.to;
  if (to > d.step && draftErr(d)) { d.step = 0; render(true); return; }
  d.step = Math.max(0, Math.min(4, to)); ST.confirm = null; saveDraft(); render(true); window.scrollTo(0, 0);
};
function refreshTimes() {
  const d = ST.draft, err = draftErr(d), du = draftDur(d);
  const o = $('#durOut'); if (o) o.textContent = du > 0 ? fmtDur(du) : '–';
  const e = $('#dErr'); if (e) e.textContent = err;
  const n = $('#wzNext'); if (n) n.disabled = !!err;
  saveDraft();
}
INP.dDate = el => { ST.draft.date = el.value; refreshTimes(); };
INP.dStart = el => { ST.draft.start = el.value; refreshTimes(); };
INP.dEnd = el => { ST.draft.end = el.value; refreshTimes(); };
INP.dSpot = el => { if (SPOT[el.value]) { ST.draft.spot = el.value; saveDraft(); } };
INP.note = el => { ST.draft.note = el.value.slice(0, 280); saveDraft(); };
ACT.dAct = el => { ST.draft.act = el.dataset.k; press('[data-a=dAct]', b => b.dataset.k === ST.draft.act); saveDraft(); };
ACT.dRate = el => { const d = ST.draft, k = +el.dataset.k; d.rating = d.rating === k ? 0 : k; press('[data-a=dRate]', b => +b.dataset.k <= d.rating); saveDraft(); };
ACT.dCrowd = el => {
  const d = ST.draft, k = el.dataset.k;
  d.crowd[k] = Math.max(0, Math.min(9999, (d.crowd[k] || 0) + (+el.dataset.d))); d.crowdDone = true;
  const out = el.closest('.stepper').querySelector('output'); if (out) out.textContent = d.crowd[k];
  saveDraft();
};
ACT.dClean = () => { const d = ST.draft; d.clean = !d.clean; if (d.clean) d.poll = []; press('[data-a=dClean]', () => d.clean); press('[data-a=dPoll]', b => d.poll.includes(b.dataset.k)); saveDraft(); };
ACT.dPoll = el => { const d = ST.draft, k = el.dataset.k; d.poll = d.poll.includes(k) ? d.poll.filter(x => x !== k) : d.poll.concat(k); if (d.poll.length) d.clean = false; press('[data-a=dPoll]', b => d.poll.includes(b.dataset.k)); press('[data-a=dClean]', () => d.clean); saveDraft(); };
ACT.dSwallow = el => { const d = ST.draft, k = +el.dataset.k; d.swallow = d.swallow === k ? null : k; press('[data-a=dSwallow]', b => +b.dataset.k === d.swallow); saveDraft(); };
ACT.dCut = () => { ST.draft.cut = !ST.draft.cut; press('[data-a=dCut]', () => ST.draft.cut); saveDraft(); };
ACT.dProd = el => {
  const d = ST.draft, k = el.dataset.k, p = Array.isArray(d.prod) ? d.prod : [];
  d.prod = k === 'none' ? (Array.isArray(d.prod) && !d.prod.length ? null : []) : (p.includes(k) ? p.filter(x => x !== k) : p.concat(k));
  press('[data-a=dProd]', b => b.dataset.k === 'none' ? Array.isArray(d.prod) && !d.prod.length : !!d.prod && d.prod.includes(b.dataset.k));
  saveDraft();
};
ACT.submit = () => {
  const d = ST.draft; if (!d) return;
  if (draftErr(d)) { d.step = 0; render(true); return; }
  const m0 = toMin(d.start);
  const rec = {id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), spot: d.spot, date: d.date, start: d.start, end: d.end, dur: draftDur(d),
    act: d.act, rating: d.rating, crowd: d.crowdDone ? d.crowd : zeroCrowd(), poll: d.poll, clean: d.clean, note: d.note.trim(), prod: d.prod,
    swallow: d.swallow, cut: d.cut, health: null, cond: condAt(d.spot, d.date, m0), ts: pdate(d.date).getTime() + m0 * 6e4};
  const had = BADGES.filter(b => b[3](sessionsMine())).map(b => b[0]);
  saveMine(myReal().concat(rec));
  const now = sessionsMine();
  ST.done = {xp: xpOf(rec), off: !inSeason(rec.date), badges: BADGES.filter(b => b[3](now) && !had.includes(b[0])).map(b => b[0]), spot: rec.spot, dur: rec.dur, poll: rec.poll.length};
  ST.draft = null; lsSet('draft', null); render(true); window.scrollTo(0, 0);
};
ACT.doneOk = () => { ST.done = null; go('spots'); };
