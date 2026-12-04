// Jeu caché (clic sur l'autocollant chat) : « Le radeau du chat ».
// Jeu original : le radeau dérive, on repêche les déchets au grappin, les planches agrandissent le radeau, le requin grignote.
(() => {
  const dlg = document.getElementById('radeau'), cv = document.getElementById('radeauJeu'), g = cv.getContext('2d');
  const W = cv.width, H = cv.height, TUILE = 34, DUREE = 90, PORTEE = 300, VITESSE_GRAPPIN = 650, MAX_TUILES = 9;
  const el = id => document.getElementById(id);
  const TYPES = [
    { id: 'bouteille', pts: 10, poids: 4, nom: 'Bouteille' }, { id: 'sac', pts: 10, poids: 3, nom: 'Sac plastique' },
    { id: 'canette', pts: 10, poids: 3, nom: 'Canette' }, { id: 'filet', pts: 20, poids: 2, nom: 'Filet fantôme' },
    { id: 'planche', pts: 0, poids: 3, nom: 'Planche' }, { id: 'poisson', pts: -15, poids: 2, nom: 'Poisson' },
  ];
  const TIRAGE = TYPES.flatMap(t => Array(t.poids).fill(t));
  let j = null, boucle = 0, dernier = 0, horloge = 0, record = +localStorage.getItem('radeau.record') || 0;
  const touches = {};

  const nouvelle = () => ({
    t: DUREE, x: W / 2, y: H - 70, cibleX: null, tuiles: [[-1, -1], [0, -1], [-1, 0], [0, 0]], bois: 0, score: 0, dechets: 0,
    objets: [], ponte: 0, grappin: null, textes: [], fin: null,
    requin: { x: 60, y: 120, ang: 0, etat: 'tourne', minuteur: 9, cible: null, vx: 1, vy: 0 },
  });
  const centreTuile = ([c, r]) => [j.x + (c + .5) * TUILE, j.y + (r + .5) * TUILE];
  const dire = (t, x, y, c = '#f7f7ef') => j.textes.push({ t, x, y, c, vie: 1.4 });

  function ajouterTuile() {
    const pris = new Set(j.tuiles.map(t => t.join()));
    const libres = j.tuiles.flatMap(([c, r]) => [[c + 1, r], [c - 1, r], [c, r - 1]]).filter(([c, r]) => r >= -2 && !pris.has(c + ',' + r));
    if (!libres.length || j.tuiles.length >= MAX_TUILES) return false;
    j.tuiles.push(libres.sort((a, b) => Math.abs(a[0] + .5) + Math.abs(a[1]) * 1.5 - Math.abs(b[0] + .5) - Math.abs(b[1]) * 1.5)[0]);
    return true;
  }

  function maj(dt) {
    j.t -= dt;
    if (j.t <= 0) return finir('Le soleil se couche.');
    // radeau
    const dir = (touches.droite ? 1 : 0) - (touches.gauche ? 1 : 0);
    if (dir) j.cibleX = null;
    const vise = dir ? j.x + dir * 999 : j.cibleX;
    if (vise !== null) { const d = vise - j.x; j.x += Math.sign(d) * Math.min(Math.abs(d), 170 * dt); if (Math.abs(d) < 2) j.cibleX = null; }
    j.x = Math.max(80, Math.min(W - 80, j.x));
    // objets qui dérivent
    if ((j.ponte -= dt) <= 0) {
      j.ponte = .55 + Math.random() * .6;
      const type = TIRAGE[Math.floor(Math.random() * TIRAGE.length)];
      j.objets.push({ type, x: 30 + Math.random() * (W - 60), y: -20, v: 35 + Math.random() * 35, ph: Math.random() * 7, nage: type.id === 'poisson' ? (Math.random() < .5 ? -1 : 1) * 50 : 0 });
    }
    for (const o of j.objets) if (o !== j.grappin?.prise) {
      o.y += o.v * dt; o.x += (Math.sin(horloge * 1.5 + o.ph) * 14 + o.nage) * dt;
      if (o.nage && (o.x < 20 || o.x > W - 20)) o.nage *= -1;
    }
    j.objets = j.objets.filter(o => o.y < H + 30);
    // grappin
    const gp = j.grappin;
    if (gp) {
      const [bx, by] = gp.aller ? [gp.tx, gp.ty] : [j.x, j.y - 10], d = Math.hypot(bx - gp.x, by - gp.y), pas = VITESSE_GRAPPIN * dt;
      if (d <= pas) { gp.x = bx; gp.y = by; } else { gp.x += (bx - gp.x) / d * pas; gp.y += (by - gp.y) / d * pas; }
      if (gp.aller) {
        const prise = j.objets.find(o => Math.hypot(o.x - gp.x, o.y - gp.y) < 24);
        if (prise) { gp.prise = prise; gp.aller = false; } else if (d <= pas) gp.aller = false;
      } else {
        if (gp.prise) { gp.prise.x = gp.x; gp.prise.y = gp.y; }
        if (d <= pas) { if (gp.prise) ramener(gp.prise); j.grappin = null; }
      }
    }
    // requin
    const q = j.requin;
    if (q.etat === 'tourne') {
      q.ang += .55 * dt;
      const nx = j.x + Math.cos(q.ang) * 230, ny = Math.min(H - 20, j.y - 120 + Math.sin(q.ang) * 90);
      q.vx = nx - q.x; q.vy = ny - q.y; q.x += q.vx * Math.min(1, 2 * dt); q.y += q.vy * Math.min(1, 2 * dt);
      if ((q.minuteur -= dt) <= 0) { q.etat = 'charge'; q.cible = j.tuiles[Math.floor(Math.random() * j.tuiles.length)]; dire('Le requin fonce !', q.x, q.y - 20, '#ffb3a6'); }
    } else if (q.etat === 'charge') {
      if (!j.tuiles.includes(q.cible)) q.cible = j.tuiles[0];
      const [cx, cy] = centreTuile(q.cible), d = Math.hypot(cx - q.x, cy - q.y);
      q.vx = (cx - q.x) / d; q.vy = (cy - q.y) / d;
      q.x += q.vx * 105 * dt; q.y += q.vy * 105 * dt;
      if (d < 14) {
        j.tuiles = j.tuiles.filter(t => t !== q.cible);
        dire('Croc ! Une planche en moins', cx, cy - 20, '#ffb3a6');
        fuir();
        if (!j.tuiles.length) return finir('Le requin a mangé tout le radeau…');
      }
    } else {
      q.x += q.vx * 170 * dt; q.y += q.vy * 170 * dt;
      if ((q.minuteur -= dt) <= 0) { q.etat = 'tourne'; q.minuteur = 7 + Math.random() * 5; q.ang = Math.atan2(q.y - (j.y - 120), q.x - j.x); }
    }
    for (const t of j.textes) { t.vie -= dt; t.y -= 22 * dt; }
    j.textes = j.textes.filter(t => t.vie > 0);
  }

  function fuir() {
    const q = j.requin, d = Math.hypot(q.x - j.x, q.y - j.y) || 1;
    Object.assign(q, { etat: 'fuit', minuteur: 1.8, vx: (q.x - j.x) / d, vy: (q.y - j.y) / d });
  }

  function ramener(o) {
    j.objets = j.objets.filter(x => x !== o);
    if (o.type.id === 'poisson') { j.score += o.type.pts; return dire(`Laisse les poissons tranquilles ! ${o.type.pts}`, j.x, j.y - 50, '#ffb3a6'); }
    if (o.type.id === 'planche') {
      if (++j.bois >= 3 && ajouterTuile()) { j.bois = 0; return dire('Le radeau s’agrandit !', j.x, j.y - 50, '#e3fb9c'); }
      j.bois = Math.min(j.bois, 3);
      return dire(`Planche ${j.bois}/3`, j.x, j.y - 50);
    }
    j.score += o.type.pts; j.dechets++;
    dire(`${o.type.nom} +${o.type.pts}`, j.x, j.y - 50, '#e3fb9c');
  }

  function finir(raison) {
    j.fin = raison;
    if (j.score > record) { record = j.score; localStorage.setItem('radeau.record', record); j.nouveauRecord = true; }
    el('rJouer').textContent = 'Rejouer';
  }

  // ---------- dessin ----------
  function dessinerObjet(o) {
    g.save(); g.translate(o.x, o.y); g.rotate(Math.sin(horloge * 2 + o.ph) * .25);
    const id = o.type.id;
    if (id === 'bouteille') { g.fillStyle = '#bfe6f2cc'; g.fillRect(-6, -13, 12, 22); g.fillRect(-3, -18, 6, 6); g.fillStyle = '#2a7fd4'; g.fillRect(-3.5, -21, 7, 4); g.fillStyle = '#ffffff99'; g.fillRect(-4, -9, 2, 14); }
    else if (id === 'sac') { g.fillStyle = '#ffffffb8'; g.beginPath(); g.moveTo(-12, -8); g.quadraticCurveTo(0, -18, 12, -8); g.quadraticCurveTo(16, 10, 0, 13); g.quadraticCurveTo(-16, 10, -12, -8); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.beginPath(); g.arc(-5, -12, 4, Math.PI, 0); g.arc(5, -12, 4, Math.PI, 0); g.stroke(); }
    else if (id === 'canette') { g.fillStyle = '#d6443a'; g.fillRect(-7, -10, 14, 20); g.fillStyle = '#d9dde0'; g.fillRect(-7, -12, 14, 3); g.fillRect(-7, 9, 14, 3); g.fillStyle = '#fff'; g.fillRect(-5, -3, 10, 3); }
    else if (id === 'filet') { g.strokeStyle = '#7fbf6a'; g.lineWidth = 1.6; for (let i = -12; i <= 12; i += 6) { g.beginPath(); g.moveTo(i, -12); g.lineTo(i + 4, 12); g.moveTo(-12, i); g.lineTo(12, i + 3); g.stroke(); } g.fillStyle = '#f2c14e'; g.beginPath(); g.arc(12, -10, 3.5, 0, 7); g.fill(); }
    else if (id === 'planche') { g.fillStyle = '#b07c45'; g.fillRect(-18, -5, 36, 10); g.fillStyle = '#8a5c2e'; g.fillRect(-18, -1, 36, 1.5); g.fillRect(-10, -5, 1.5, 10); }
    else { g.scale(o.nage < 0 ? -1 : 1, 1); g.fillStyle = '#f2a03d'; g.beginPath(); g.ellipse(0, 0, 13, 6, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(-11, 0); g.lineTo(-20, -7); g.lineTo(-20, 7); g.fill(); g.fillStyle = '#142a24'; g.beginPath(); g.arc(7, -1.5, 1.6, 0, 7); g.fill(); }
    g.restore();
  }

  function dessinerChat(x, y) {
    const regard = j.grappin ? Math.sign(j.grappin.x - x) * 2 : 0;
    g.strokeStyle = '#e8893a'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x + 8, y + 10); g.quadraticCurveTo(x + 22, y + 8 + Math.sin(horloge * 4) * 5, x + 16, y - 4); g.stroke();
    g.fillStyle = '#e8893a'; g.beginPath(); g.ellipse(x, y + 8, 11, 9, 0, 0, 7); g.fill();
    g.beginPath(); g.arc(x, y - 6, 10, 0, 7); g.fill();
    g.beginPath(); g.moveTo(x - 9, y - 10); g.lineTo(x - 7, y - 20); g.lineTo(x - 2, y - 14); g.moveTo(x + 9, y - 10); g.lineTo(x + 7, y - 20); g.lineTo(x + 2, y - 14); g.fill();
    g.fillStyle = '#142a24'; g.beginPath(); g.arc(x - 4 + regard, y - 7, 1.8, 0, 7); g.arc(x + 4 + regard, y - 7, 1.8, 0, 7); g.fill();
  }

  function dessiner() {
    const fond = g.createLinearGradient(0, 0, 0, H);
    fond.addColorStop(0, '#2b8a8a'); fond.addColorStop(1, '#155a60');
    g.fillStyle = fond; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#ffffff1f'; g.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const y = ((i * 60 + horloge * 30) % (H + 60)) - 30;
      g.beginPath(); for (let x = 0; x <= W; x += 20) g.lineTo(x, y + Math.sin(x / 40 + i + horloge) * 4); g.stroke();
    }
    if (!j) return;
    const q = j.requin, a = Math.atan2(q.vy, q.vx);
    g.save(); g.translate(q.x, q.y); g.rotate(a);
    g.fillStyle = '#0b2f33aa'; g.beginPath(); g.ellipse(0, 0, 34, 11, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(-30, 0); g.lineTo(-46, -12); g.lineTo(-44, 12); g.fill();
    g.restore();
    g.fillStyle = q.etat === 'charge' ? '#7d8d92' : '#5d6b70';
    g.beginPath(); g.moveTo(q.x - 9, q.y); g.lineTo(q.x + 2, q.y - 22); g.lineTo(q.x + 10, q.y); g.fill();
    g.strokeStyle = '#ffffff66'; g.beginPath(); g.moveTo(q.x - 14, q.y + 1); g.lineTo(q.x + 15, q.y + 1); g.stroke();
    j.objets.forEach(dessinerObjet);
    if (j.grappin) {
      g.strokeStyle = '#f7f7ef'; g.lineWidth = 2; g.beginPath(); g.moveTo(j.x, j.y - 10); g.lineTo(j.grappin.x, j.grappin.y); g.stroke();
      g.strokeStyle = '#d9dde0'; g.lineWidth = 3; g.beginPath(); g.arc(j.grappin.x, j.grappin.y + 3, 5, 0, Math.PI); g.stroke();
    }
    for (const t of j.tuiles) {
      const [cx, cy] = centreTuile(t), X = cx - TUILE / 2, Y = cy - TUILE / 2;
      g.fillStyle = '#a0703c'; g.fillRect(X + 1, Y + 1, TUILE - 2, TUILE - 2);
      g.fillStyle = '#7a5028'; for (let i = 1; i < 4; i++) g.fillRect(X + 1, Y + i * 8.5, TUILE - 2, 1.5);
      g.fillStyle = '#e8d5a8'; g.fillRect(X + 4, Y + 3, 3, TUILE - 6); g.fillRect(X + TUILE - 7, Y + 3, 3, TUILE - 6);
    }
    dessinerChat(j.x, j.y - 14);
    g.textAlign = 'center'; g.font = '800 15px Manrope, sans-serif';
    for (const t of j.textes) { g.globalAlpha = Math.min(1, t.vie); g.fillStyle = t.c; g.fillText(t.t, t.x, t.y); }
    g.globalAlpha = 1;
    if (j.fin) {
      g.fillStyle = '#122923d9'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#e3fb9c'; g.font = '800 40px Manrope, sans-serif'; g.fillText(j.nouveauRecord ? 'Nouveau record !' : 'Fin de la dérive', W / 2, H / 2 - 30);
      g.fillStyle = '#f7f7ef'; g.font = '600 18px "DM Sans", sans-serif';
      g.fillText(j.fin, W / 2, H / 2 + 6);
      g.fillText(`${j.dechets} déchet${j.dechets > 1 ? 's' : ''} repêché${j.dechets > 1 ? 's' : ''} · ${j.score} points`, W / 2, H / 2 + 34);
    }
  }

  function hud() {
    el('rScore').textContent = j ? j.score : 0;
    const s = j ? Math.max(0, Math.ceil(j.t)) : DUREE;
    el('rTemps').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    el('rBois').textContent = `${j ? j.bois : 0}/3`;
    el('rRecord').textContent = record;
  }

  function image(t) {
    const dt = Math.min(.05, (t - dernier) / 1000 || 0);
    dernier = t; horloge += dt;
    if (j && !j.fin) maj(dt);
    dessiner(); hud();
    boucle = dlg.open ? requestAnimationFrame(image) : 0;
  }

  // ---------- commandes ----------
  cv.addEventListener('pointerdown', e => {
    if (!j || j.fin) return;
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
    if (Math.hypot(j.requin.x - x, j.requin.y - y) < 40) { fuir(); j.score += 5; return dire('Ouste ! +5', x, y - 10, '#e3fb9c'); }
    const o = j.objets.filter(o => Math.hypot(o.x - x, o.y - y) < 30).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    if (o && !j.grappin) {
      if (Math.hypot(o.x - j.x, o.y - j.y) > PORTEE) return dire('Trop loin pour le grappin', x, y, '#ffb3a6');
      j.grappin = { x: j.x, y: j.y - 10, tx: o.x, ty: o.y, aller: true, prise: null };
    } else if (!o) j.cibleX = x;
  });
  const sens = { ArrowLeft: 'gauche', KeyA: 'gauche', ArrowRight: 'droite', KeyD: 'droite' }; // KeyA = Q en AZERTY
  dlg.addEventListener('keydown', e => { if (sens[e.code]) { touches[sens[e.code]] = true; e.preventDefault(); } });
  dlg.addEventListener('keyup', e => { if (sens[e.code]) touches[sens[e.code]] = false; });

  document.getElementById('chatSticker').addEventListener('click', () => {
    dlg.showModal();
    if (!boucle) boucle = requestAnimationFrame(image);
  });
  el('rJouer').addEventListener('click', () => { j = nouvelle(); el('rJouer').textContent = 'Recommencer'; cv.focus(); });
  dlg.querySelector('[data-fermer-radeau]').addEventListener('click', () => dlg.close());
  window.radeau = { etat: () => j }; // lecture seule, pour test-navigateur.js
  dlg.addEventListener('close', () => { cancelAnimationFrame(boucle); boucle = 0; touches.gauche = touches.droite = false; });
})();
