// views-assoc.js : the association's dashboard. Aggregates, the advocacy chart, tables, export.

function buckets(days) {
  const today = pdate(dstr(new Date())), out = [];
  if (days === 365) for (let i = 11; i >= 0; i--) { const f = new Date(today.getFullYear(), today.getMonth() - i, 1); out.push({f, t: new Date(f.getFullYear(), f.getMonth() + 1, 1), label: MONTHS[f.getMonth()], long: MONTHS_L[f.getMonth()] + ' ' + f.getFullYear()}); }
  else if (days === 90) { const wd = (today.getDay() + 6) % 7; for (let i = 12; i >= 0; i--) { const f = addDays(today, -wd - i * 7); out.push({f, t: addDays(f, 7), label: f.getDate() + '/' + (f.getMonth() + 1), long: 'semaine du ' + f.getDate() + ' ' + MONTHS[f.getMonth()]}); } }
  else for (let i = 29; i >= 0; i--) { const f = addDays(today, -i); out.push({f, t: addDays(f, 1), label: String(f.getDate()), long: f.getDate() + ' ' + MONTHS_L[f.getMonth()]}); }
  return out;
}
const PERIODS = [[30, '30 jours', '30 derniers jours'], [90, '13 semaines', '13 dernières semaines'], [365, '12 mois', '12 derniers mois']];
function assocSlice() {
  const bk = buckets(ST.assoc.days), from = dstr(bk[0].f), now = Date.now();
  return {bk, list: sessionsAll().filter(s => s.date >= from && s.ts <= now && (ST.assoc.spot === 'all' || s.spot === ST.assoc.spot))};
}
function seasonBand(bk) {
  const n = bk.length, start = bk[0].f, end = bk[n - 1].t;
  const pos = d => { if (d <= start) return 0; if (d >= end) return 1; const i = bk.findIndex(b => d >= b.f && d < b.t), b = bk[i]; return (i + (d - b.f) / (b.t - b.f)) / n; };
  for (const y of [end.getFullYear(), end.getFullYear() - 1]) { const a = new Date(y, 5, 15), b = new Date(y, 8, 16); if (b > start && a < end) return {l: pos(a), r: pos(b)}; }
  return null;
}
function hbars(items) {
  const max = Math.max(0.0001, ...items.map(i => i.v));
  return `<div class="bars">${items.map(i => `<div class="bar${i.hi ? ' hi' : ''}"${tipAttr('<b>' + esc(i.txt) + '</b>\n' + esc(i.label) + (i.sub ? '\n' + esc(i.sub) : ''))}><span>${esc(i.label)}</span><span class="tr"><i style="width:${(i.v / max * 100).toFixed(1)}%"></i></span><b>${esc(i.txt)}</b></div>`).join('')}</div>`;
}
const DB_TXT = {loading: 'Connexion à la base partagée…', slow: 'La base partagée ne répond pas encore : les chiffres peuvent être incomplets.', error: 'Base partagée indisponible : seules les données de ce navigateur sont affichées.', readonly: 'Accès en lecture seule : tu peux consulter, pas enregistrer.'};

VIEWS.association = () => {
  const {bk, list} = assocSlice(), n = list.length, per = PERIODS.find(p => p[0] === ST.assoc.days);
  const tot = list.reduce((a, s) => a + s.dur, 0), off = list.filter(s => !inSeason(s.date)).reduce((a, s) => a + s.dur, 0);
  const who = new Set(list.map(s => s.uid)).size, polled = list.filter(s => s.poll.length).length;
  const fol = list.filter(s => s.health), sick = fol.filter(s => !s.health.ok);
  const realN = realAll().length;
  const status = DB.on && ST.db === 'ok' ? `Base partagée connectée : ${realN} session${realN > 1 ? 's' : ''} réelle${realN > 1 ? 's' : ''}.` : DB_TXT[ST.db] || (IN_CLAUDE ? 'Base partagée indisponible dans cette vue : données de ce navigateur uniquement.' : 'Mode autonome : les sessions enregistrées restent dans ce navigateur.');
  return `
  <section class="band"><div class="wrap">
    <p class="muted">Espace association, données agrégées</p>
    <h1 style="max-width:24ch;margin-top:6px">${n ? pct(off, tot) + ' % du temps dans l’eau échappe à la surveillance sanitaire' : 'Aucune session sur cette période'}</h1>
    <p class="muted" style="margin-top:10px;max-width:70ch">Part des heures d’exposition passées hors saison balnéaire (15 juin au 15 septembre), sur ${n} session${n > 1 ? 's' : ''} de ${who} surfeur·euse${who > 1 ? 's' : ''}, ${per[2]}. ${ST.demo ? '<span class="demo-tag">inclut des données de démo</span>' : ''}</p>
    <div class="filters" style="margin:20px 0">
      <div class="seg" role="group" aria-label="Période">${PERIODS.map(p => `<button type="button" aria-pressed="${p[0] === ST.assoc.days}" data-a="aDays" data-k="${p[0]}">${p[1]}</button>`).join('')}</div>
      <label class="sr" for="aSpot">Spot</label><select id="aSpot" class="inp" data-in="aSpot" style="width:auto">${[['all', 'Tous les spots']].concat(SPOTS.map(s => [s.id, s.name])).map(o => `<option value="${o[0]}"${o[0] === ST.assoc.spot ? ' selected' : ''}>${esc(o[1])}</option>`).join('')}</select>
      <label class="check"><input type="checkbox" data-in="demo"${ST.demo ? ' checked' : ''}> Données de démo</label>
    </div>
    <div class="kpis">
      <div class="kpi"><span>Sessions documentées</span><b>${fmt(n)}</b><small>${who} contributeur·rice${who > 1 ? 's' : ''}</small></div>
      <div class="kpi"><span>Heures d’exposition</span><b>${fmt(tot / 60)}</b><small>${n ? 'moyenne ' + fmtDur(tot / n) + ' par session' : 'aucune session'}</small></div>
      <div class="kpi"><span>Pollution signalée</span><b>${pct(polled, n)} %</b><small>${polled} session${polled > 1 ? 's' : ''} avec un signalement</small></div>
      <div class="kpi"><span>Symptômes déclarés</span><b>${pct(sick.length, fol.length)} %</b><small>${sick.length} sur ${fol.length} suivis santé</small></div>
    </div>
    <div class="card" style="margin-top:22px;background:var(--bg)">
      <div class="card-head"><h2>Heures d’exposition, ${per[2]}</h2><span class="muted small">La bande claire marque la saison balnéaire, seule période contrôlée</span></div>
      ${n ? colChart(bk, list) : '<div class="empty"><p>Aucune session pour ces filtres. Les sessions envoyées depuis l’onglet Session apparaissent ici.</p></div>'}
    </div>
    <p class="muted small" style="margin-top:10px">${esc(status)}</p>
  </div></section>
  ${n ? detailBands(list, fol, sick) : ''}`;
};

function colChart(bk, list) {
  const v = bk.map(b => { const ss = list.filter(s => { const d = pdate(s.date); return d >= b.f && d < b.t; }); return {b, min: ss.reduce((a, s) => a + s.dur, 0), n: ss.length}; });
  const max = Math.max(1, ...v.map(x => x.min)), top = v.reduce((a, x) => x.min > a.min ? x : a, v[0]), band = seasonBand(bk), cols = 'grid-template-columns:repeat(' + bk.length + ',minmax(0,1fr))';
  const every = bk.length > 20 ? 5 : bk.length > 12 ? 2 : 1;
  return `<div class="chart"><div class="cols" style="${cols}">
      ${band ? `<div class="season" style="left:${(band.l * 100).toFixed(2)}%;width:${((band.r - band.l) * 100).toFixed(2)}%">${band.r - band.l > .14 ? '<span>Saison balnéaire</span>' : ''}</div>` : ''}
      ${v.map(x => `<div class="c" tabindex="0"${tipAttr('<b>' + fmt(x.min / 60, 1) + ' h</b>\n' + esc(x.b.long) + '\n' + x.n + ' session' + (x.n > 1 ? 's' : ''))}>${x === top ? `<em>${fmt(x.min / 60)} h</em>` : ''}<i style="height:${(x.min / max * 100).toFixed(1)}%"></i></div>`).join('')}
    </div>
    <div class="xl" style="${cols}">${bk.map((b, i) => `<span>${(bk.length - 1 - i) % every === 0 ? esc(b.label) : ''}</span>`).join('')}</div></div>
    <details><summary>Voir les valeurs</summary><div class="scroll"><table><thead><tr><th>Période</th><th class="n">Heures</th><th class="n">Sessions</th></tr></thead><tbody>${v.map(x => `<tr><td>${esc(x.b.long)}</td><td class="n">${fmt(x.min / 60, 1)}</td><td class="n">${x.n}</td></tr>`).join('')}</tbody></table></div></details>`;
}

function detailBands(list, fol, sick) {
  const n = list.length, rate = a => a.length ? a.filter(s => !s.health.ok).length / a.length : 0;
  const wet = fol.filter(s => s.cond.rain48 >= 10), dry = fol.filter(s => s.cond.rain48 < 10), rw = rate(wet), rd = rate(dry);
  const ratio = rd ? rw / rd : 0;
  const symItems = SYMS.map(([k, v]) => { const c = fol.filter(s => s.health.sym.includes(k)).length; return {label: v, v: c, txt: pct(c, fol.length) + ' %', sub: c + ' session' + (c > 1 ? 's' : '')}; }).filter(i => i.v).sort((a, b) => b.v - a.v);
  const pollItems = POLLS.map(([k, v]) => { const c = list.filter(s => s.poll.includes(k)).length; return {label: v, v: c, txt: pct(c, n) + ' %', sub: c + ' signalement' + (c > 1 ? 's' : '')}; }).filter(i => i.v).sort((a, b) => b.v - a.v);
  const withProd = list.filter(s => Array.isArray(s.prod));
  const prodItems = PRODS.map(([k, v]) => { const c = withProd.filter(s => s.prod.includes(k)).length; return {label: v, v: c, txt: pct(c, withProd.length) + ' %', sub: c + ' session' + (c > 1 ? 's' : '')}; }).filter(i => i.v).sort((a, b) => b.v - a.v);
  return `<section class="band" style="padding-top:0"><div class="wrap grid2">
    <div class="card"><div class="card-head"><h2>Symptômes après la session</h2><span class="muted small">part des ${fol.length} suivis santé</span></div>${symItems.length ? hbars(symItems) : '<p class="muted">Aucun symptôme déclaré.</p>'}</div>
    <div class="card"><div class="card-head"><h2>${ratio >= 1.3 ? 'Après forte pluie, ' + fmt(ratio, 1) + ' fois plus de symptômes' : 'Pluie et symptômes'}</h2></div>
      ${hbars([{label: 'Plus de 10 mm de pluie sur 48 h', v: rw, txt: Math.round(rw * 100) + ' %', sub: wet.length + ' suivis', hi: true}, {label: 'Moins de 10 mm', v: rd, txt: Math.round(rd * 100) + ' %', sub: dry.length + ' suivis'}])}
      <p class="muted small" style="margin-top:12px">Taux de sessions suivies de symptômes. Les fortes pluies font déborder les réseaux d’eaux usées vers la mer : un argument direct pour des contrôles après chaque épisode pluvieux.</p></div>
    <div class="card"><div class="card-head"><h2>Pollution observée</h2><span class="muted small">part des ${n} sessions</span></div>${pollItems.length ? hbars(pollItems) : '<p class="muted">Aucun signalement.</p>'}</div>
    <div class="card"><div class="card-head"><h2>Produits utilisés le jour même</h2><span class="muted small">part des ${withProd.length} réponses</span></div>${prodItems.length ? hbars(prodItems) : '<p class="muted">Aucune réponse.</p>'}</div>
  </div></section>
  <section class="band" style="padding-top:0"><div class="wrap col-gap">
    <div class="card" style="background:var(--bg)"><div class="card-head"><h2>Par spot</h2><span class="muted small">trié par nombre de sessions</span></div>${spotTable(list)}</div>
    ${exportCard(list)}
  </div></section>`;
}
function spotTable(list) {
  const rows = SPOTS.map(sp => {
    const ss = list.filter(s => s.spot === sp.id), f = ss.filter(s => s.health), cr = ss.filter(hasCrowd);
    return {sp, n: ss.length, h: ss.reduce((a, s) => a + s.dur, 0) / 60, p: pct(ss.filter(s => s.poll.length).length, ss.length), y: pct(f.filter(s => !s.health.ok).length, f.length), b: cr.length ? cr.reduce((a, s) => a + s.crowd.swimmers, 0) / cr.length : null};
  }).filter(r => r.n).sort((a, b) => b.n - a.n);
  return `<div class="scroll"><table><thead><tr><th>Spot</th><th class="n">Sessions</th><th class="n">Heures</th><th class="n">Pollution</th><th class="n">Symptômes</th><th class="n">Baigneurs moy.</th></tr></thead><tbody>${rows.map(r => `<tr><td><b>${esc(r.sp.name)}</b> <span class="muted">${esc(r.sp.city)}</span></td><td class="n">${r.n}</td><td class="n">${fmt(r.h)}</td><td class="n">${r.p} %</td><td class="n">${r.y} %</td><td class="n">${r.b == null ? '–' : fmt(r.b)}</td></tr>`).join('')}</tbody></table></div>`;
}

// ---------- export ----------
const CSV_COLS = [['ville', s => SPOT[s.spot].city], ['spot', s => spotName(s.spot)], ['waterman', s => pseudoOf(s)], ['date', s => s.date], ['heure_debut', s => s.start], ['heure_fin', s => s.end],
  ['duree_hhmm', s => pad(Math.floor(s.dur / 60)) + ':' + pad(s.dur % 60)], ['activite', s => nameOf(ACTS, s.act)], ['note_vagues', s => s.rating || ''],
  ['baigneurs', s => s.crowd.swimmers], ['pratiquants_nautiques', s => s.crowd.riders], ['bateaux_peche', s => s.crowd.fishing], ['bateaux_loisir', s => s.crowd.leisure], ['voiliers', s => s.crowd.sailing],
  ['pollution_visible', s => s.poll.map(k => nameOf(POLLS, k)).join(' | ')], ['rien_anormal', s => s.clean ? 'oui' : ''], ['eau_avalee', s => s.swallow == null ? '' : SWALLOW[s.swallow]], ['plaie', s => s.cut ? 'oui' : ''],
  ['produits', s => Array.isArray(s.prod) ? (s.prod.length ? s.prod.map(k => nameOf(PRODS, k)).join(' | ') : 'aucun') : ''], ['suivi_sante', s => s.health ? (s.health.ok ? 'aucun symptôme' : 'symptômes') : ''],
  ['symptomes', s => s.health ? s.health.sym.map(k => nameOf(SYMS, k)).join(' | ') : ''], ['remarque', s => s.note || ''], ['houle_m', s => s.cond.wave], ['periode_s', s => s.cond.period], ['vent_kmh', s => s.cond.wind],
  ['eau_c', s => s.cond.water], ['pluie_48h_mm', s => s.cond.rain48], ['coef_maree', s => s.cond.coef], ['hors_saison', s => inSeason(s.date) ? 'non' : 'oui'], ['demo', s => s.demo ? 'oui' : 'non']];
function csvCell(v) {
  let t = typeof v === 'number' ? String(v).replace('.', ',') : String(v == null ? '' : v);
  if (/^[=+\-@]/.test(t) && typeof v !== 'number') t = "'" + t;
  return /[";\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
}
const toCSV = list => '﻿' + [CSV_COLS.map(c => c[0]).join(';')].concat(list.map(s => CSV_COLS.map(c => csvCell(c[1](s))).join(';'))).join('\r\n');
const exportRec = s => Object.fromEntries(CSV_COLS.map(c => [c[0], c[1](s)]));
const canDownload = () => !!DB.dl || !IN_CLAUDE;
function exportCard(list) {
  const prev = list.slice().sort((a, b) => b.ts - a.ts).slice(0, 6);
  return `<div class="card" style="background:var(--bg)"><div class="card-head"><h2>Extraire les données</h2><span class="muted small">${list.length} lignes, format de la fiche papier, conditions incluses</span></div>
    <div class="chips">${canDownload() ? `<button class="btn pri" data-a="csv">${icon('download')}Télécharger le CSV</button><button class="btn" data-a="json">${icon('download')}JSON</button>` : ''}<button class="btn" data-a="copyCsv">${icon('copy')}Copier le CSV</button></div>
    <div class="scroll" style="margin-top:16px"><table><thead><tr><th>Date</th><th>Spot</th><th>Waterman</th><th class="n">Durée</th><th>Pollution</th><th>Suivi santé</th></tr></thead><tbody>${prev.map(s => `<tr><td>${esc(s.date)}</td><td>${esc(spotName(s.spot))}</td><td>${esc(pseudoOf(s))}</td><td class="n">${fmtDur(s.dur)}</td><td>${s.poll.length ? s.poll.map(k => esc(nameOf(POLLS, k))).join(', ') : s.clean ? 'RAS' : '–'}</td><td>${s.health ? (s.health.ok ? 'RAS' : s.health.sym.map(k => esc(nameOf(SYMS, k))).join(', ')) : 'en attente'}</td></tr>`).join('')}</tbody></table></div>
    <p class="muted small" style="margin-top:10px">Séparateur point-virgule et virgule décimale, prêt pour Excel ou LibreOffice. Les filtres ci-dessus s’appliquent à l’export.</p></div>`;
}
async function saveFile(name, data, mime) {
  if (DB.dl) {
    try { await DB.dl.save({filename: name, data}); toast('Fichier prêt : ' + name); }
    catch (e) { if (!e || e.code !== 'declined') toast('Téléchargement impossible ici : utilise « Copier le CSV ».'); }
    return;
  }
  const url = URL.createObjectURL(new Blob([data], {type: mime})), a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
ACT.csv = () => saveFile('sous-la-vague-sessions.csv', toCSV(assocSlice().list), 'text/csv');
ACT.json = () => saveFile('sous-la-vague-sessions.json', JSON.stringify(assocSlice().list.map(exportRec), null, 2), 'application/json');
ACT.copyCsv = async () => {
  const csv = toCSV(assocSlice().list).replace(/^﻿/, '');
  try { await navigator.clipboard.writeText(csv); toast('CSV copié dans le presse-papiers.'); }
  catch (e) { openModal(`<h2 id="modalTitle">Copier le CSV</h2><p class="muted" style="margin-top:6px">La copie automatique est bloquée ici. Sélectionne le texte puis copie-le.</p><textarea readonly style="margin-top:12px;min-height:260px;font:13px/1.4 ui-monospace,Consolas,monospace">${esc(csv)}</textarea>`); }
};
ACT.aDays = el => { ST.assoc.days = +el.dataset.k; render(true); };
INP.aSpot = el => { ST.assoc.spot = el.value === 'all' || SPOT[el.value] ? el.value : 'all'; render(true); };
