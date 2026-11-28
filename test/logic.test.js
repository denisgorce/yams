var assert = require('assert');
var Y = require('../www/logic.js');
var n = 0;
function t(name, fn) { fn(); n++; }

var FR = Y.presetRules('yams'), YZ = Y.presetRules('yatzee'), SC = Y.presetRules('scand');

t('chiffres', function () {
  assert.equal(Y.scoreFor('d1', [1, 1, 2, 3, 1], FR), 3);
  assert.equal(Y.scoreFor('d6', [6, 6, 2, 3, 6], FR), 18);
  assert.equal(Y.scoreFor('d5', [1, 2, 3, 4, 6], FR), 0);
});
t('brelan / carré selon la variante', function () {
  assert.equal(Y.scoreFor('br', [4, 4, 4, 2, 6], FR), 12);
  assert.equal(Y.scoreFor('br', [4, 4, 4, 2, 6], YZ), 20);
  assert.equal(Y.scoreFor('ca', [5, 5, 5, 5, 2], FR), 20);
  assert.equal(Y.scoreFor('ca', [5, 5, 5, 5, 2], YZ), 22);
  assert.equal(Y.scoreFor('br', [1, 2, 3, 4, 6], FR), 0);
  assert.equal(Y.scoreFor('br', [3, 3, 3, 3, 3], FR), 9);   // un yams contient un brelan
});
t('full', function () {
  assert.equal(Y.scoreFor('fu', [3, 3, 3, 6, 6], FR), 25);
  assert.equal(Y.scoreFor('fu', [3, 3, 3, 3, 6], FR), 0);
  assert.equal(Y.scoreFor('fu', [2, 2, 2, 2, 2], FR), 0);
  assert.equal(Y.scoreFor('fu', [2, 2, 2, 2, 2], YZ), 25);   // joker Yatzee
  assert.equal(Y.scoreFor('fu', [3, 3, 3, 6, 6], SC), 0);    // pas de full en scandinave
});
t('suites', function () {
  assert.equal(Y.scoreFor('ps', [3, 4, 5, 6, 1], FR), 30);
  assert.equal(Y.scoreFor('ps', [1, 2, 3, 3, 4], FR), 30);
  assert.equal(Y.scoreFor('ps', [1, 2, 4, 5, 6], FR), 0);
  assert.equal(Y.scoreFor('gs', [1, 2, 3, 4, 5], FR), 40);
  assert.equal(Y.scoreFor('gs', [2, 3, 4, 5, 6], FR), 40);
  assert.equal(Y.scoreFor('gs', [1, 2, 3, 4, 6], FR), 0);
  assert.equal(Y.scoreFor('ps', [3, 4, 5, 6, 1], SC), 15);
  assert.equal(Y.scoreFor('gs', [1, 2, 3, 4, 5], SC), 20);
});
t('yams et chance', function () {
  assert.equal(Y.scoreFor('ya', [6, 6, 6, 6, 6], FR), 50);
  assert.equal(Y.scoreFor('ya', [6, 6, 6, 6, 5], FR), 0);
  assert.equal(Y.scoreFor('ya', [0, 0, 0, 0, 0], FR), 0);
  assert.equal(Y.scoreFor('ch', [6, 5, 4, 6, 3], FR), 24);
  assert.equal(Y.scoreFor('ch', [0, 0, 0, 0, 0], FR), 0);
});
t('un score ne dépasse jamais le maximum annoncé (fuzz)', function () {
  [FR, YZ, SC].forEach(function (R) {
    for (var i = 0; i < 20000; i++) {
      var d = [0, 0, 0, 0, 0].map(function () { return 1 + Math.floor(Math.random() * 6); });
      Y.CATS.forEach(function (c) {
        var s = Y.scoreFor(c.k, d, R);
        assert.ok(s >= 0 && s <= Y.maxCat(c.k, R), c.k + ' ' + s + ' ' + d);
        var o = Y.options(c, R);
        assert.ok(s === 0 || o.indexOf(s) >= 0, 'option manquante ' + c.k + ' ' + s + ' ' + d + ' ' + R.preset);
      });
    }
  });
});
t('total, bonus, ecart, rangs', function () {
  var G = Y.newGame(['A', 'B'], FR, false, null);
  ['d1', 'd2', 'd3', 'd4', 'd5', 'd6'].forEach(function (k, i) { G.sc[0][k] = 3 * (i + 1); });   // 63 pile
  assert.equal(Y.upper(G, 0), 63);
  assert.equal(Y.bonus(G, 0), 35);
  assert.equal(Y.total(G, 0), 98);
  assert.equal(Y.ecart(G, 0), 0);
  assert.equal(Y.upperDone(G, 0), true);
  G.sc[0].ya = 50; G.sc[1].ch = 30;
  assert.equal(Y.total(G, 0), 148);
  assert.deepEqual(Y.ranks(G), [1, 2]);
  G.sc[1].d1 = 1;
  var before = [Y.total(G, 0), Y.total(G, 1)];
  Y.syncRanks(G);
  G.sc[1].ya = 50; G.sc[1].gs = 40; G.sc[1].fu = 25; G.sc[1].ps = 30;   // B : 31 + 145 = 176, devant A (148)
  Y.syncRanks(G);
  assert.deepEqual(G.rk, [2, 1]);
  assert.deepEqual(G.ar, [-1, 1]);
});
t('bonus manqué et yams supplémentaires', function () {
  var G = Y.newGame(['A', 'B'], YZ, false, null);
  G.sc[0].d1 = 2; assert.equal(Y.bonus(G, 0), 0); assert.equal(Y.reste(G, 0), 61);
  G.yb[0] = 2; assert.equal(Y.ybPts(G, 0), 200); assert.equal(Y.total(G, 0), 202);
});
t('duel : le plus proche dépassé', function () {
  var G = Y.newGame(['A', 'B', 'C'], FR, false, null);
  G.sc[0].ch = 10; G.sc[1].ch = 20; G.sc[2].ch = 15;
  var before = [10, 20, 15];
  G.sc[0].ya = 50;            // A passe à 60 : devant B (20) et C (15) ; le plus proche est B
  assert.equal(Y.findDuel(G, 0, before), 1);
  var b2 = [60, 20, 15];
  G.sc[2].gs = 1;
  assert.equal(Y.findDuel(G, 2, b2), -1);
});
t('record', function () {
  var G = Y.newGame(['A', 'B'], FR, false, { nom: 'Zoé', sc: 150 });
  assert.equal(Y.recLive(G).live, false);
  G.sc[0].ya = 50; G.sc[0].ch = 30; G.sc[0].gs = 40; G.sc[0].fu = 25; G.sc[0].ps = 30;
  assert.equal(Y.total(G, 0), 175);
  var r = Y.recLive(G);
  assert.equal(r.live, true); assert.equal(r.sc, 175); assert.equal(r.nom, 'A');
  assert.equal(Y.recLive(Y.newGame(['A', 'B'], FR, false, null)), null);
});
t('règles : normalisation', function () {
  var R = Y.normRules({ preset: 'zzz', seuil: '12', bpts: -5, somme: 1, fix: { fu: 'abc' }, yb: 9999 });
  assert.equal(R.preset, 'perso'); assert.equal(R.seuil, 12); assert.equal(R.bpts, 0);
  assert.equal(R.somme, true); assert.equal(R.fix.fu, 25); assert.equal(R.yb, 200);
  assert.equal(Y.normRules(null).preset, 'yams');
  assert.equal(Y.normRules({ seuil: 0 }).seuil, 0);
  assert.equal(Y.objFace(3, FR), 9);
});
t('statistiques', function () {
  var st = Y.statsNew();
  var G = Y.newGame(['A', 'B'], FR, false, null);
  Y.CATS.forEach(function (c) { G.sc[0][c.k] = 5; G.sc[1][c.k] = 0; });
  G.sc[0].ya = 50;
  Y.statsRecord(st, G);
  assert.equal(st.g.n, 1); assert.equal(st.j.A.vict, 1); assert.equal(st.j.B.vict, 0);
  assert.equal(st.j.A.yams, 1); assert.equal(st.j.B.zeros, 13);
  assert.equal(st.g.best.nom, 'A');
  assert.equal(Y.statsValid(st), true); assert.equal(Y.statsValid({}), false);
  for (var i = 0; i < 20; i++) Y.statsRecord(st, G);
  assert.equal(st.j.A.hist.length, 12);
});
t('partie aléatoire complète : cohérence', function () {
  for (var g = 0; g < 200; g++) {
    var np = 2 + (g % 4), names = [];
    for (var i = 0; i < np; i++) names.push('J' + i);
    var G = Y.newGame(names, [FR, YZ, SC][g % 3], g % 2 === 0, null);
    var guard = 0;
    while (!Y.done(G) && guard++ < 1000) {
      var free = Y.CATS.filter(function (c) { return G.sc[G.cur][c.k] === null; });
      var c = free[Math.floor(Math.random() * free.length)];
      var d = [0, 0, 0, 0, 0].map(function () { return 1 + Math.floor(Math.random() * 6); });
      G.sc[G.cur][c.k] = Y.scoreFor(c.k, d, G.R);
      G.cur = (G.cur + 1) % np;
    }
    assert.ok(Y.done(G));
    for (var p = 0; p < np; p++) assert.equal(Y.filled(G, p), 13);
  }
});
t('changements d\'ordre et re-tirages en cours de partie : jamais bloqué', function () {
  for (var g = 0; g < 300; g++) {
    var np = 2 + (g % 4), names = [];
    for (var i = 0; i < np; i++) names.push('J' + i);
    var G = Y.newGame(names, FR, false, null);
    var cands = Y.startCandidates(G); G.cur = cands[Math.floor(Math.random() * cands.length)];
    var moves = 0;
    while (!Y.done(G)) {
      assert.ok(Y.filled(G, G.cur) < 13, 'joueur courant sans case libre (partie ' + g + ', coup ' + moves + ')');
      var free = Y.CATS.filter(function (c) { return G.sc[G.cur][c.k] === null; });
      G.sc[G.cur][free[Math.floor(Math.random() * free.length)].k] = 1;
      G.cur = Y.nextPlayer(G, G.cur); moves++;
      if (Math.random() < 0.15) {                       // permutation aléatoire des joueurs
        var perm = names.map(function (_, k) { return k; }).sort(function () { return Math.random() - 0.5; });
        var cur = G.cur;
        G.names = perm.map(function (j) { return G.names[j]; }); G.sc = perm.map(function (j) { return G.sc[j]; });
        G.rk = perm.map(function (j) { return G.rk[j]; }); G.yb = perm.map(function (j) { return G.yb[j]; });
        G.cur = Y.nextPlayer(G, perm.indexOf(cur) - 1);
      }
      if (Math.random() < 0.1) { var c2 = Y.startCandidates(G); G.cur = c2[Math.floor(Math.random() * c2.length)]; }
    }
    assert.equal(moves, 13 * np);
  }
});
t('tour de rôle normal inchangé', function () {
  var G = Y.newGame(['A', 'B', 'C'], FR, false, null); G.cur = 1; var seq = [];
  for (var i = 0; i < 6; i++) { seq.push(G.cur); G.sc[G.cur][Y.CATS[Math.floor(i / 3)].k] = 1; G.cur = Y.nextPlayer(G, G.cur); }
  assert.deepEqual(seq, [1, 2, 0, 1, 2, 0]);
});
console.log('logique : ' + n + ' groupes de tests OK');
