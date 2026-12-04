// views-carnet.js : the surfer's logbook. Year in the water, stats, badges, session history.

const weekIdx = d => Math.floor((pdate(dstr(d)).getTime() - pdate('2024-01-01').getTime()) / (7 * 864e5)); // 2024-01-01 is a Monday
function streakWeeks(list) {
  const weeks = new Set(list.map(s => weekIdx(pdate(s.date))));
  let w = weekIdx(new Date()), n = 0;
  if (!weeks.has(w)) w--;
  while (weeks.has(w)) { n++; w--; }
  return n;
}

VIEWS.carnet = () => {
  const all = sessionsMine().sort((a, b) => b.ts - a.ts), yearAgo = dstr(addDays(new Date(), -365));
  const year = all.filter(s => s.date > yearAgo), xp = all.reduce((a, s) => a + xpOf(s), 0), lv = levelOf(xp);
  const prog = lv.to ? Math.round((xp - lv.from) / (lv.to - lv.from) * 100) : 100, mins = year.reduce((a, s) => a + s.dur, 0);
  POST.push(() => { const b = $('.yg-box'); if (b) b.scrollLeft = b.scrollWidth; });
  return `
  <section class="band sea"><div class="wrap">
    <div class="spot-head">
      <div><h1>Mon carnet</h1><p class="muted" style="margin-top:6px">${esc(lv.name)}, ${fmt(xp)} XP. ${lv.to ? fmt(lv.to - xp) + ' XP avant ' + esc(lv.next) + '.' : 'Niveau maximum atteint.'}</p>
        <div class="xpbar" style="margin-top:10px;max-width:420px;background:var(--onl)"><i style="width:${prog}%"></i></div></div>
      <div class="field" style="width:min(100%,280px)"><label for="pseudo" style="color:var(--on2)">Pseudo de waterman</label><input type="text" id="pseudo" data-in="pseudo" value="${esc(ST.me.pseudo)}" placeholder="Léa B." maxlength="40" autocomplete="nickname"></div>
    </div>
    <div class="reads">
      <div class="read"><span class="k">Sessions sur 12 mois</span><b>${year.length}</b><span>${year.filter(s => !inSeason(s.date)).length} hors saison balnéaire</span></div>
      <div class="read"><span class="k">Temps dans l’eau</span><b>${hoursTxt(mins)}</b><span>${year.length ? 'moyenne ' + fmtDur(mins / year.length) : 'sur 12 mois'}</span></div>
      <div class="read"><span class="k">Série en cours</span><b>${streakWeeks(all)} sem.</b><span>semaines d’affilée avec une session</span></div>
      <div class="read"><span class="k">Spots</span><b>${new Set(year.map(s => s.spot)).size}</b><span>${year.length ? esc(spotName(topSpot(year))) + ' en tête' : 'aucun pour l’instant'}</span></div>
    </div>
  </div></section>
  <section class="band" style="padding-bottom:0"><div class="wrap">
    <div class="card-head"><h2>Ton année dans l’eau</h2><label class="check"><input type="checkbox" data-in="demo"${ST.demo ? ' checked' : ''}> Données de démo</label></div>
    ${yearGrid(year)}
  </div></section>
  <section class="band"><div class="wrap grid2">
    <div class="card"><div class="card-head"><h2>Sessions</h2><span class="muted small">${all.length} au total</span></div>${all.length ? sessionList(all) : `<div class="empty"><p>Ton carnet est vide. Lance ta première session : le chrono, puis une minute de debrief.</p><button class="btn pri" data-a="go" data-v="session" style="margin-top:12px">${icon('play')}Nouvelle session</button></div>`}</div>
    <div class="col-gap">${impactCard(year)}<div class="card"><div class="card-head"><h2>Badges</h2><span class="muted small">${BADGES.filter(b => b[3](all)).length} sur ${BADGES.length}</span></div><div class="badges">${BADGES.map(b => { const ok = b[3](all); return `<div class="badge${ok ? '' : ' lock'}"><span class="med">${icon(BADGE_IC[b[0]])}</span><span><b>${esc(b[1])}</b><small>${esc(b[2])}</small></span></div>`; }).join('')}</div></div></div>
  </div></section>`;
};
function topSpot(list) { const c = {}; list.forEach(s => { c[s.spot] = (c[s.spot] || 0) + 1; }); return Object.keys(c).sort((a, b) => c[b] - c[a])[0]; }

function yearGrid(list) {
  const today = pdate(dstr(new Date())), wd = (today.getDay() + 6) % 7, start = addDays(today, -wd - 52 * 7), byDay = {};
  list.forEach(s => { (byDay[s.date] = byDay[s.date] || []).push(s); });
  let cells = '', months = '', season = '', sFrom = -1, sTo = -1, lastM = -1;
  for (let c = 0; c < 53; c++) {
    for (let r = 0; r < 7; r++) {
      const d = addDays(start, c * 7 + r), ds = dstr(d), day = byDay[ds] || [], m = day.reduce((a, s) => a + s.dur, 0);
      if (d.getDate() === 1 && r < 7 && d.getMonth() !== lastM && c < 50) { months += `<span class="m" style="grid-column:${c + 1}/span 4">${MONTHS[d.getMonth()]}</span>`; lastM = d.getMonth(); }
      if (inSeason(ds) && d <= today) { if (sFrom < 0) sFrom = c; sTo = c; }
      const lv = d > today ? 'fut' : !m ? '' : m < 60 ? 'l1' : m < 120 ? 'l2' : m < 180 ? 'l3' : 'l4';
      const tip = m ? `<b>${d.getDate()} ${MONTHS[d.getMonth()]}</b>\n${fmtDur(m)} à ${day.map(s => esc(spotName(s.spot))).join(', ')}` : '';
      cells += `<i class="${lv}" style="grid-column:${c + 1};grid-row:${r + 3}"${tip ? tipAttr(tip) + ' tabindex="0"' : ''}></i>`;
    }
  }
  if (sFrom >= 0) season = `<span class="sb" style="grid-column:${sFrom + 1}/${sTo + 2}"${tipAttr('<b>Saison balnéaire</b>\nSeule période où la qualité de l’eau est contrôlée')}></span>`;
  const off = list.filter(s => !inSeason(s.date)).reduce((a, s) => a + s.dur, 0), tot = list.reduce((a, s) => a + s.dur, 0);
  return `<div class="yg-box" role="img" aria-label="Calendrier des sessions sur 12 mois"><div class="yg">${months}${season}${cells}</div></div>
    <div class="legend"><span>Moins</span><span><i style="background:color-mix(in srgb,var(--ink) 9%,transparent)"></i><i style="background:color-mix(in srgb,var(--aqua) 35%,var(--bg))"></i><i style="background:color-mix(in srgb,var(--aqua) 60%,var(--bg))"></i><i style="background:color-mix(in srgb,var(--aqua) 82%,var(--bg))"></i><i style="background:var(--sea)"></i>Plus de 3 h</span><span><i style="background:var(--red);height:6px;width:22px;vertical-align:2px"></i>Saison balnéaire, seule période contrôlée</span></div>
    <p style="margin-top:12px;max-width:70ch">${tot ? `<b>${pct(off, tot)} % de ton temps dans l’eau</b> se passe hors saison balnéaire, quand personne ne contrôle la qualité de l’eau.` : 'Tes sessions apparaîtront ici, jour par jour.'}</p>`;
}
function impactCard(year) {
  const mins = year.reduce((a, s) => a + s.dur, 0), off = year.filter(s => !inSeason(s.date)).reduce((a, s) => a + s.dur, 0);
  return `<div class="card"><h2>Tes données</h2><dl class="dl" style="margin-top:12px">
    <dt>Exposition documentée</dt><dd>${hoursTxt(mins)}, dont ${hoursTxt(off)} hors saison</dd>
    <dt>Pollutions signalées</dt><dd>${year.filter(s => s.poll.length).length}</dd>
    <dt>Suivis santé</dt><dd>${year.filter(s => s.health).length} réponses${pendingFollow().length ? ', ' + pendingFollow().length + ' en attente' : ''}</dd>
    <dt>Comptages du spot</dt><dd>${year.filter(hasCrowd).length}</dd></dl></div>`;
}
function sessionList(all) {
  const list = ST.showAll ? all : all.slice(0, 12);
  return `<ul class="rows">${list.map(s => {
    const d = pdate(s.date), flags = (s.poll.length ? '<span class="flag" title="Pollution signalée"></span>' : '') + (s.health && !s.health.ok ? '<span class="flag s" title="Symptômes"></span>' : '');
    return `<li><button class="srow" data-a="openSession" data-id="${esc(s.id)}"><span class="d">${d.getDate()}<small>${MONTHS[d.getMonth()]}</small></span><span class="t"><b>${esc(spotName(s.spot))}</b><span>${esc(nameOf(ACTS, s.act))}, ${esc(s.start)} à ${esc(s.end)}${!s.health && Date.now() - s.ts < 8 * 864e5 ? ', suivi santé en attente' : ''}${s.demo ? ' <span class="demo-tag">démo</span>' : ''}</span></span><span class="r">${flags}${fmtDur(s.dur)}<small>+${xpOf(s)} XP</small></span></button></li>`;
  }).join('')}</ul>${all.length > 12 ? `<button class="link" data-a="toggleAll" style="margin-top:12px">${ST.showAll ? 'Afficher moins' : 'Afficher les ' + all.length + ' sessions'}</button>` : ''}`;
}

// ---------- session detail (modal) ----------
function sessionDetail(s) {
  const c = s.cond || {}, none = '<span class="muted">non renseigné</span>', mine = isMine(s), real = !s.demo && s.uid === myUid();
  const rows = [
    ['Activité', esc(nameOf(ACTS, s.act)) + (s.rating ? ', vagues ' + s.rating + '/5' : '')],
    ['Fréquentation', hasCrowd(s) ? CROWD.map(([k, v]) => s.crowd[k] + ' ' + v.toLowerCase()).join(', ') : none],
    ['Pollution', s.poll.length ? s.poll.map(k => esc(nameOf(POLLS, k))).join(', ') : s.clean ? 'Rien d’anormal' : none],
    ['Eau avalée', s.swallow == null ? none : SWALLOW[s.swallow] + (s.cut ? ', plaie ouverte' : '')],
    ['Produits', Array.isArray(s.prod) ? (s.prod.length ? s.prod.map(k => esc(nameOf(PRODS, k))).join(', ') : 'Aucun') : none],
    ['Conditions', `houle ${fmt(c.wave, 1)} m, ${c.period} s ; vent ${c.wind} km/h ${compass(c.windDir)} ; eau ${fmt(c.water, 1)} °C ; pluie 48 h ${fmt(c.rain48, 1)} mm ; coef. ${c.coef}`],
    ['Suivi santé', s.health ? (s.health.ok ? 'Aucun symptôme' : s.health.sym.map(k => esc(nameOf(SYMS, k))).join(', ')) : '<span class="muted">en attente</span>']
  ];
  if (s.note) rows.push(['Remarque', esc(s.note)]);
  return `<h2 id="modalTitle" style="padding-right:48px">${esc(spotName(s.spot))}</h2>
    <p class="muted" style="margin-top:4px">${esc(longDate(pdate(s.date)))}, ${esc(s.start)} à ${esc(s.end)} (${fmtDur(s.dur)}). ${mine ? '' : esc(pseudoOf(s)) + '.'} ${s.demo ? '<span class="demo-tag">démo</span>' : ''}</p>
    <dl class="dl" style="margin-top:16px">${rows.map(r => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('')}<dt>XP</dt><dd>+${xpOf(s)}${inSeason(s.date) ? '' : ' (bonus hors saison)'}</dd></dl>
    ${mine && !s.health ? '<div style="margin-top:18px">' + followCard(s) + '</div>' : ''}
    ${real ? `<div class="wz-nav"><span class="muted small">Supprimer retire aussi la session des statistiques.</span><button class="btn" data-a="delSession" data-id="${esc(s.id)}">${icon('trash')}${ST.confirm === 'del:' + s.id ? 'Confirmer la suppression' : 'Supprimer'}</button></div>` : ''}`;
}
function refreshModal() {
  const s = sessionsAll().find(x => x.id === ST.modalId);
  if (s) openModal(sessionDetail(s)); else closeModal();
}
ACT.openSession = el => { ST.modalId = el.dataset.id; ST.confirm = null; refreshModal(); };
ACT.toggleAll = () => { ST.showAll = !ST.showAll; render(true); };
ACT.delSession = el => {
  const id = el.dataset.id;
  if (ST.confirm !== 'del:' + id) { ST.confirm = 'del:' + id; refreshModal(); return; }
  ST.confirm = null; saveMine(myReal().filter(s => s.id !== id)); closeModal(); render(true); toast('Session supprimée.');
};
let pseudoT = null;
INP.pseudo = el => {
  ST.me.pseudo = el.value.slice(0, 40); lsSet('me', ST.me);
  clearTimeout(pseudoT);
  pseudoT = setTimeout(() => { if (DB.on && myReal().length) saveMine(myReal()); }, 1000);
};
