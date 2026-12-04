// Parcours dans un vrai navigateur (Playwright) : node test-navigateur.js <dossier captures>
const { chromium } = require('playwright');
const path = require('path');
const dossier = process.argv[2] || '.';
const url = 'file://' + path.join(__dirname, 'index.html');

(async () => {
  const nav = await chromium.launch();
  const page = await nav.newPage({ viewport: { width: 1280, height: 900 } });
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  page.on('console', m => m.type() === 'error' && !/ERR_|net::|Failed to load resource/.test(m.text()) && erreurs.push(m.text()));
  const verif = (ok, nom) => { console.log((ok ? '✔ ' : '✘ ') + nom); if (!ok) process.exitCode = 1; };
  const photo = (n, full) => page.screenshot({ path: path.join(dossier, n + '.png'), fullPage: !!full });

  for (const vue of ['spots', 'session', 'carnet', 'association']) {
    await page.goto(url + '#' + vue);
    await page.waitForTimeout(900);
    verif(await page.locator('#view h1').count() > 0 && !(await page.textContent('#view')).includes('Oups'), `vue ${vue} affichée`);
    await photo('vue-' + vue, true);
  }
  await page.goto(url + '#spots');
  await page.waitForTimeout(800);
  verif(await page.isVisible('.hero h1') && await page.isVisible('#mission') && await page.isVisible('.carnet-callout'), 'accueil : couverture photo, mission et appel au carnet');
  verif(await page.evaluate(() => getComputedStyle(document.body).backgroundColor) === 'rgb(247, 247, 239)', 'fond papier de Sous la vague');
  await page.click('[data-a="toMission"]');
  await page.waitForTimeout(700);
  verif(await page.evaluate(() => location.hash === '#spots' && Math.abs(document.getElementById('mission').getBoundingClientRect().top) < 120), '« Pourquoi ce projet ? » descend à la mission sans casser le routage');

  const chat = page.locator('#chatSticker');
  verif(await chat.isVisible(), 'autocollant chat présent');
  verif(await page.evaluate(() => getComputedStyle(document.querySelector('.chat-queue')).animationName) === 'chat-queue', 'la queue du chat est animée');
  await chat.hover();
  await page.waitForTimeout(500);
  await photo('chat-survol');
  await chat.click();
  verif(await page.evaluate(() => document.getElementById('radeau').open), 'clic sur le chat : le jeu s’ouvre');
  await page.click('#rJouer');
  await page.waitForTimeout(300);
  verif(await page.evaluate(() => !!radeau.etat() && radeau.etat().t < 90), 'la partie démarre');
  // Repêcher un objet : on clique dessus dès qu'il est à portée
  const ok = await page.evaluate(async () => {
    const cv = document.getElementById('radeauJeu'), r = cv.getBoundingClientRect(), j = radeau.etat();
    for (let i = 0; i < 80; i++) {
      const o = j.objets.find(o => o.type.id !== 'poisson' && o.type.id !== 'planche' && Math.hypot(o.x - j.x, o.y - j.y) < 280);
      if (o && !j.grappin) cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: r.left + o.x * r.width / cv.width, clientY: r.top + o.y * r.height / cv.height, bubbles: true }));
      if (j.dechets > 0) return true;
      await new Promise(f => setTimeout(f, 150));
    }
    return false;
  });
  verif(ok, 'un déchet est repêché au grappin et compté');
  await photo('radeau-jeu');
  await page.keyboard.press('Escape');
  verif(await page.evaluate(() => !document.getElementById('radeau').open), 'Échap ferme le jeu');
  verif(erreurs.length === 0, 'aucune erreur console' + (erreurs.length ? ' : ' + erreurs.join(' | ') : ''));
  await nav.close();
})();
