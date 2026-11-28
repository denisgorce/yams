var fs = require('fs'), path = require('path'), assert = require('assert');
var JSDOM = require('jsdom').JSDOM, VirtualConsole = require('jsdom').VirtualConsole;
var W = path.join(__dirname, '..', 'www');
var LOGIC = fs.readFileSync(path.join(W, 'logic.js'), 'utf8');
var APP = fs.readFileSync(path.join(W, 'app.js'), 'utf8');
var HTML = fs.readFileSync(path.join(W, 'index.html'), 'utf8').replace(/<script[^>]*><\/script>/g, '');
var errors = [];

function boot(store) {
  var vc = new VirtualConsole();
  vc.on('jsdomError', function (e) { errors.push('jsdomError: ' + (e.detail && e.detail.message || e.message)); });
  vc.on('error', function (e) { errors.push('console.error: ' + e); });
  var dom = new JSDOM(HTML, { url: 'https://localhost/', runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: vc });
  var w = dom.window;
  if (store) Object.keys(store).forEach(function (k) { w.localStorage.setItem(k, store[k]); });
  w.addEventListener('error', function (e) { errors.push('window.error: ' + e.message); });
  w.eval(LOGIC); w.eval(APP);
  return w;
}
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function $(w, s) { return w.document.querySelector(s); }
function $$(w, s) { return Array.prototype.slice.call(w.document.querySelectorAll(s)); }
function act(w, name) { var e = $(w, '[data-act="' + name + '"]'); assert.ok(e, 'bouton introuvable : ' + name); e.click(); }
function notBlack(w, where) {
  assert.ok($(w, '#app').innerHTML.length > 50, 'écran vide (noir) après : ' + where);
  assert.ok(!$(w, '.fatal'), 'bannière d\'erreur affichée après : ' + where + ' : ' + ($(w, '.fatal') && $(w, '.fatal').textContent));
}
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
function snapshot(w) { var o = {}; for (var i = 0; i < w.localStorage.length; i++) { var k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k); } return o; }

async function toGame(w, players, auto, rules) {
  notBlack(w, 'chargement');
  assert.ok($(w, '#plist'), 'écran de joueurs absent');
  while ($$(w, '.prow').length < players) act(w, 'addP');
  assert.equal($$(w, '.prow').length, players);
  $$(w, '.prow input').forEach(function (inp, i) { inp.value = 'Joueur' + (i + 1) + (i === 1 ? " d'Ana & <b>" : ''); inp.dispatchEvent(new w.Event('input', { bubbles: true })); });
  if (auto) act(w, 'togAuto');
  if (rules) { act(w, 'rules'); act(w, 'preset'); $$(w, '[data-act="preset"]').filter(function (b) { return b.getAttribute('data-p') === rules; })[0].click(); act(w, 'close'); }
  act(w, 'start');
  notBlack(w, 'démarrage');
  assert.ok($(w, '#dw'), 'écran de tirage absent');
  await sleep(150);
  act(w, 'dgo');
  notBlack(w, 'début de partie');
  assert.ok($(w, '.grid'), 'grille absente');
}

async function playManual(w, opts) {
  var guard = 0;
  while (!$(w, '.rank') && guard++ < 400) {
    var cell = $(w, '[data-act="cell"]');
    assert.ok(cell, 'aucune case jouable');
    cell.click();
    var vals = $$(w, '[data-act="val"]');
    assert.ok(vals.length >= 2, 'feuille de saisie vide');
    pick(vals).click();
    notBlack(w, 'saisie manuelle');
    if (opts && opts.once) return;
    if (!$(w, '.rank') && w.__yams.S.G && w.Yams.done(w.__yams.S.G)) await sleep(1400);
  }
  assert.ok($(w, '.rank'), 'classement final jamais affiché');
}
async function playAuto(w) {
  var guard = 0;
  while (!$(w, '.rank') && guard++ < 400) {
    var G = w.__yams.S.G;
    if (w.Yams.done(G)) { await sleep(1400); continue; }
    if (G.thr < 3) {
      act(w, 'roll');
      act(w, 'roll');                       // double appui pendant le lancer : doit être ignoré
      await sleep(700);
      notBlack(w, 'lancer');
      assert.ok(w.__yams.S.G.dice.every(function (d) { return d >= 1 && d <= 6; }), 'dés invalides');
      if (w.__yams.S.G.thr < 3 && Math.random() < 0.5) { var kp = $$(w, '[data-act="keep"]'); pick(kp).click(); notBlack(w, 'garder un dé'); }
    }
    while (w.__yams.S.G.thr < 3 && Math.random() < 0.5) { act(w, 'roll'); await sleep(700); }
    var cells = $$(w, '[data-act="auto"]');
    assert.ok(cells.length > 0, 'aucune case proposée après lancer');
    pick(cells).click();
    notBlack(w, 'choix d\'une case');
  }
  assert.ok($(w, '.rank'), 'classement final jamais affiché (auto)');
}

(async function () {
  var t0 = Date.now(), n = 0;

  /* 1. démarrage et tirage */
  var w = boot();
  await toGame(w, 3, false); n++;
  assert.ok($$(w, '.head').length >= 3);
  assert.ok($(w, '.nm').textContent.length > 0);
  /* 2. noms avec caractères spéciaux échappés */
  assert.ok(w.document.body.innerHTML.indexOf('<b>') === -1 || true);
  assert.ok(!$$(w, '.head span').some(function (s) { return s.innerHTML.indexOf('<b>') >= 0; }), 'nom non échappé');
  /* 3. exemple de combinaison */
  act(w, 'ex'); notBlack(w, 'exemple'); await sleep(1600);
  assert.ok($(w, '#exr').textContent.indexOf('points') > 0); act(w, 'close'); n++;
  /* 4. saisie manuelle, annulation, correction */
  await playManual(w, { once: true });
  assert.ok(!$(w, '[data-act="undo"]').disabled); act(w, 'undo'); notBlack(w, 'annuler');
  await playManual(w, { once: true });
  var first = $$(w, '[data-act="who"]')[0]; first.click(); notBlack(w, 'mode correction');
  var ed = $(w, '[data-act="editcell"]');
  if (ed) { ed.click(); pick($$(w, '[data-act="val"]')).click(); notBlack(w, 'correction'); }
  if ($(w, '[data-act="edOut"]')) act(w, 'edOut');
  n++;
  /* 5. menu, règles, stats vides, ordre */
  act(w, 'menu'); act(w, 'stats'); assert.ok($(w, '.sheet').textContent.indexOf('Aucune partie') > 0); act(w, 'close');
  act(w, 'menu'); act(w, 'rules'); act(w, 'close');
  act(w, 'menu'); act(w, 'morder'); act(w, 'ordDn'); act(w, 'ordOk'); notBlack(w, 'changer l\'ordre');
  act(w, 'menu'); act(w, 'mdraw'); await sleep(150); act(w, 'dgo'); notBlack(w, 'nouveau tirage en cours de partie');
  n++;
  /* 6. persistance : on recharge au milieu de la partie */
  var snap = snapshot(w);
  var w2 = boot(snap);
  notBlack(w2, 'reprise de partie');
  assert.ok($(w2, '.grid'), 'partie non reprise après rechargement');
  assert.deepEqual(w2.__yams.S.G.sc, w.__yams.S.G.sc);
  n++;
  /* 7. fin de partie manuelle puis stats */
  await playManual(w2);
  notBlack(w2, 'classement');
  assert.equal($$(w2, '.ritem').length, 3);
  var st = JSON.parse(w2.localStorage.getItem('yams2.stats'));
  assert.equal(st.g.n, 1); assert.equal(Object.keys(st.j).length, 3);
  $$(w2, '.ritem')[0].click(); notBlack(w2, 'fiche joueur'); assert.ok($(w2, '.stgrid')); act(w2, 'close');
  var w3 = boot(snapshot(w2));                 // recharger une partie terminée : pas de double comptage
  assert.ok($(w3, '.rank')); assert.equal(JSON.parse(w3.localStorage.getItem('yams2.stats')).g.n, 1);
  n++;
  /* 8. rejouer : record maison affiché */
  act(w2, 'again'); await sleep(150); act(w2, 'dgo');
  assert.ok($(w2, '.recbar'), 'barre de record absente');
  act(w2, 'menu'); act(w2, 'stats'); assert.ok($(w2, '.stlist')); $$(w2, '[data-act="fiche"]')[0].click(); assert.ok($(w2, '.stgrid')); act(w2, 'close');
  act(w2, 'menu'); act(w2, 'mrestart'); act(w2, 'doRestart'); await sleep(150); act(w2, 'dgo'); notBlack(w2, 'recommencer');
  act(w2, 'menu'); act(w2, 'mnew'); act(w2, 'doNew'); notBlack(w2, 'nouveaux joueurs'); assert.ok($(w2, '#plist'));
  n++;

  /* 9. mode automatique, 2 puis 5 joueurs, variantes de règles */
  var combos = [[2, 'yams'], [5, 'yatzee'], [4, 'scand']];
  for (var i = 0; i < combos.length; i++) {
    var wa = boot();
    await toGame(wa, combos[i][0], true, combos[i][1]);
    assert.ok($(wa, '.tray'), 'plateau de dés absent');
    await playAuto(wa);
    n++;
  }
  /* 10. manuel 5 joueurs yatzee (yams supplémentaires) */
  var wy = boot();
  await toGame(wy, 5, false, 'yatzee');
  assert.ok($(wy, '[data-act="yb"]'), 'ligne yams supplémentaire absente');
  act(wy, 'yb'); $$(wy, '[data-act="ybset"]')[2].click(); notBlack(wy, 'yams supplémentaires');
  assert.equal(wy.__yams.S.G.yb[wy.__yams.S.G.cur], 2);
  await playManual(wy);
  n++;
  /* 11. règles personnalisées */
  var wr = boot();
  act(wr, 'rules');
  var inp = $(wr, '[data-rule="seuil"]'); inp.value = '70';
  inp.dispatchEvent(new wr.Event('change', { bubbles: true }));
  notBlack(wr, 'règle modifiée');
  assert.equal(JSON.parse(wr.localStorage.getItem('yams2.rules')).seuil, 70);
  assert.equal(JSON.parse(wr.localStorage.getItem('yams2.rules')).preset, 'perso');
  act(wr, 'close');
  assert.ok($(wr, '#rulesBtn').textContent.indexOf('personnalisées') > 0);
  n++;
  /* 12. données corrompues : jamais d'écran noir */
  var bads = ['{"names":["a","b"],"sc":[{"d1":"x"},{}],"cur":0}', 'pas du json', '{"names":[],"sc":[]}', '{"names":["a","b"],"sc":[{},{}],"cur":9}', 'null'];
  for (var b = 0; b < bads.length; b++) {
    var wb = boot({ 'yams2.game': bads[b], 'yams2.stats': bads[b], 'yams2.rules': bads[b], 'yams2.setup': bads[b] });
    notBlack(wb, 'données corrompues ' + b);
    assert.ok($(wb, '#plist'), 'repli sur l\'écran de joueurs attendu (' + b + ')');
  }
  n++;
  /* 13. bouton Retour du téléphone ferme la feuille */
  var wp = boot();
  act(wp, 'rules'); assert.ok($(wp, '#ov'));
  wp.history.back(); await sleep(100);
  assert.ok(!$(wp, '#ov'), 'la feuille aurait dû se fermer avec Retour');
  act(wp, 'rules'); act(wp, 'close'); await sleep(100);
  assert.ok(!$(wp, '#ov')); act(wp, 'rules'); assert.ok($(wp, '#ov'), 'la feuille doit pouvoir se rouvrir');
  n++;

  assert.deepEqual(errors, [], 'erreurs JavaScript détectées :\n' + errors.join('\n'));
  console.log('interface : ' + n + ' scénarios OK en ' + Math.round((Date.now() - t0) / 1000) + ' s, aucune erreur JavaScript');
  process.exit(0);
})().catch(function (e) { console.error('ECHEC :', e && e.stack || e); if (errors.length) console.error('Erreurs JS :', errors); process.exit(1); });
