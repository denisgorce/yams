/* Yams - logique de jeu pure (sans interface, sans stockage). Testable sous Node. */
(function (root) {
  'use strict';

  var COLORS = ['#f5c542', '#3ea6ff', '#3ddc97', '#ff8fab', '#c07bff'];

  var CATS = [
    { k: 'd1', n: 'As', s: 'h', f: 1 },
    { k: 'd2', n: 'Deux', s: 'h', f: 2 },
    { k: 'd3', n: 'Trois', s: 'h', f: 3 },
    { k: 'd4', n: 'Quatre', s: 'h', f: 4 },
    { k: 'd5', n: 'Cinq', s: 'h', f: 5 },
    { k: 'd6', n: 'Six', s: 'h', f: 6 },
    { k: 'br', n: 'Brelan', s: 'b', mul: 3, tip: 'Trois dés identiques',
      ex: [4, 4, 4, 2, 6], on: [0, 1, 2] },
    { k: 'ca', n: 'Carré', s: 'b', mul: 4, tip: 'Quatre dés identiques',
      ex: [5, 5, 5, 5, 2], on: [0, 1, 2, 3] },
    { k: 'fu', n: 'Full', s: 'b', tip: 'Un brelan et une paire',
      ex: [3, 3, 3, 6, 6], on: [0, 1, 2, 3, 4] },
    { k: 'ps', n: 'Petite suite', s: 'b', tip: 'Quatre dés qui se suivent',
      ex: [3, 4, 5, 6, 1], on: [0, 1, 2, 3] },
    { k: 'gs', n: 'Grande suite', s: 'b', tip: 'Cinq dés qui se suivent',
      ex: [1, 2, 3, 4, 5], on: [0, 1, 2, 3, 4] },
    { k: 'ya', n: 'Yams', s: 'b', tip: 'Cinq dés identiques',
      ex: [6, 6, 6, 6, 6], on: [0, 1, 2, 3, 4] },
    { k: 'ch', n: 'Chance', s: 'b', tip: 'Somme des cinq dés, quelle que soit la figure',
      ex: [6, 5, 4, 6, 3], on: [0, 1, 2, 3, 4] }
  ];

  var PRESETS = {
    yams:   { nom: 'Yams français',     seuil: 63, bpts: 35, somme: false, fu: 25, ps: 30, gs: 40, ya: 50, yb: 0 },
    yatzee: { nom: 'Yatzee officiel',   seuil: 63, bpts: 35, somme: true,  fu: 25, ps: 30, gs: 40, ya: 50, yb: 100 },
    scand:  { nom: 'Yatzy scandinave',  seuil: 63, bpts: 50, somme: true,  fu: 0,  ps: 15, gs: 20, ya: 50, yb: 0 }
  };

  function cat(k) {
    for (var i = 0; i < CATS.length; i++) { if (CATS[i].k === k) return CATS[i]; }
    return null;
  }

  function num(v, def, min, max) {
    var n = parseInt(v, 10);
    if (isNaN(n)) n = def;
    return Math.max(min, Math.min(max, n));
  }

  /* ---------- règles ---------- */
  function presetRules(name) {
    var p = PRESETS[name] || PRESETS.yams;
    return {
      preset: PRESETS[name] ? name : 'yams',
      seuil: p.seuil, bpts: p.bpts, somme: p.somme, yb: p.yb,
      fix: { fu: p.fu, ps: p.ps, gs: p.gs, ya: p.ya }
    };
  }
  function normRules(o) {
    var d = presetRules('yams');
    if (!o || typeof o !== 'object') return d;
    var f = o.fix || {};
    d.preset = (o.preset && (PRESETS[o.preset] || o.preset === 'perso')) ? o.preset : 'perso';
    d.seuil = num(o.seuil, 63, 0, 150);
    d.bpts = num(o.bpts, 35, 0, 200);
    d.somme = !!o.somme;
    d.yb = num(o.yb, 0, 0, 200);
    d.fix = {
      fu: num(f.fu, 25, 0, 200), ps: num(f.ps, 30, 0, 200),
      gs: num(f.gs, 40, 0, 200), ya: num(f.ya, 50, 0, 200)
    };
    return d;
  }
  function objFace(f, R) { return Math.round(f * R.seuil / 21); }
  function maxCat(k, R) {
    if (k.charAt(0) === 'd') return parseInt(k.charAt(1), 10) * 5;
    if (k === 'br') return R.somme ? 30 : 18;
    if (k === 'ca') return R.somme ? 30 : 24;
    if (k === 'ch') return 30;
    return R.fix[k] || 1;
  }
  /* valeurs proposées pour la saisie manuelle */
  function options(c, R) {
    var o = [], i;
    if (c.s === 'h') { for (i = 1; i <= 5; i++) o.push(i * c.f); return o; }
    if (R.fix[c.k] !== undefined) return [R.fix[c.k]];
    if (c.mul && !R.somme) { for (i = 1; i <= 6; i++) o.push(i * c.mul); return o; }
    for (i = 5; i <= 30; i++) o.push(i);
    return o;
  }

  /* ---------- dés ---------- */
  function isYams(d) {
    return d[0] > 0 && d[1] === d[0] && d[2] === d[0] && d[3] === d[0] && d[4] === d[0];
  }
  function scoreFor(k, d, R) {
    var cnt = [0, 0, 0, 0, 0, 0, 0], s = 0, i, f;
    for (i = 0; i < 5; i++) { if (d[i] > 0) { cnt[d[i]]++; s += d[i]; } }
    if (s === 0) return 0;
    function has(a) { for (var j = 0; j < a.length; j++) { if (!cnt[a[j]]) return false; } return true; }
    switch (k) {
      case 'd1': return cnt[1];
      case 'd2': return cnt[2] * 2;
      case 'd3': return cnt[3] * 3;
      case 'd4': return cnt[4] * 4;
      case 'd5': return cnt[5] * 5;
      case 'd6': return cnt[6] * 6;
      case 'br': for (f = 6; f >= 1; f--) { if (cnt[f] >= 3) return R.somme ? s : 3 * f; } return 0;
      case 'ca': for (f = 6; f >= 1; f--) { if (cnt[f] >= 4) return R.somme ? s : 4 * f; } return 0;
      case 'fu':
        var t3 = false, t2 = false;
        for (f = 1; f <= 6; f++) { if (cnt[f] === 3) t3 = true; if (cnt[f] === 2) t2 = true; }
        if (R.somme) { for (f = 1; f <= 6; f++) { if (cnt[f] === 5) { t3 = true; t2 = true; } } }
        return (t3 && t2) ? R.fix.fu : 0;
      case 'ps': return (has([1, 2, 3, 4]) || has([2, 3, 4, 5]) || has([3, 4, 5, 6])) ? R.fix.ps : 0;
      case 'gs': return (has([1, 2, 3, 4, 5]) || has([2, 3, 4, 5, 6])) ? R.fix.gs : 0;
      case 'ya': return isYams(d) ? R.fix.ya : 0;
      case 'ch': return s;
    }
    return 0;
  }
  function newDice(G) {
    G.dice = [0, 0, 0, 0, 0];
    G.keep = [false, false, false, false, false];
    G.thr = 0;
  }

  /* ---------- partie ---------- */
  function newGame(names, R, auto, record) {
    var G = {
      names: names.slice(), sc: [], cur: 0, rk: [], ar: [], yb: [], hist: [],
      auto: !!auto, R: JSON.parse(JSON.stringify(R)),
      dice: [0, 0, 0, 0, 0], keep: [false, false, false, false, false], thr: 0,
      rec: false, recB: record ? { nom: record.nom, sc: record.sc } : null
    };
    for (var p = 0; p < names.length; p++) {
      var o = {};
      for (var i = 0; i < CATS.length; i++) o[CATS[i].k] = null;
      G.sc.push(o); G.rk.push(1); G.ar.push(0); G.yb.push(0);
    }
    return G;
  }
  function upper(G, p) { var t = 0, v; for (var i = 0; i < 6; i++) { v = G.sc[p][CATS[i].k]; if (v !== null) t += v; } return t; }
  function lower(G, p) { var t = 0, v; for (var i = 6; i < CATS.length; i++) { v = G.sc[p][CATS[i].k]; if (v !== null) t += v; } return t; }
  function upperDone(G, p) { for (var i = 0; i < 6; i++) { if (G.sc[p][CATS[i].k] === null) return false; } return true; }
  function bonus(G, p) { return upper(G, p) >= G.R.seuil ? G.R.bpts : 0; }
  function ybPts(G, p) { return (G.yb[p] || 0) * G.R.yb; }
  function total(G, p) { return upper(G, p) + bonus(G, p) + lower(G, p) + ybPts(G, p); }
  function reste(G, p) { return Math.max(0, G.R.seuil - upper(G, p)); }
  function ecart(G, p) {
    var d = 0, v;
    for (var i = 0; i < 6; i++) { v = G.sc[p][CATS[i].k]; if (v !== null) d += v - objFace(CATS[i].f, G.R); }
    return d;
  }
  function filled(G, p) { var n = 0; for (var i = 0; i < CATS.length; i++) { if (G.sc[p][CATS[i].k] !== null) n++; } return n; }
  function done(G) { for (var p = 0; p < G.names.length; p++) { if (filled(G, p) < CATS.length) return false; } return true; }
  /* prochain joueur : parmi ceux qui ont encore des cases, celui qui en a le moins de remplies
     (égalité : le premier dans l'ordre de jeu après `from`). Redonne le tour de rôle normal,
     et se remet d'aplomb après un changement d'ordre ou un nouveau tirage en cours de partie. */
  function nextPlayer(G, from) {
    var n = G.names.length, best = -1, bf = 99, i, q, f;
    for (i = 1; i <= n; i++) {
      q = (from + i) % n; f = filled(G, q);
      if (f < CATS.length && f < bf) { bf = f; best = q; }
    }
    return best < 0 ? Math.max(0, from) % n : best;
  }
  /* joueurs éligibles pour ouvrir (ou rouvrir) la partie */
  function startCandidates(G) {
    var n = G.names.length, m = 99, r = [], p, f;
    for (p = 0; p < n; p++) { f = filled(G, p); if (f < CATS.length && f < m) m = f; }
    for (p = 0; p < n; p++) { if (filled(G, p) === m) r.push(p); }
    return r.length ? r : [0];
  }
  function ranks(G) {
    var n = G.names.length, r = [], p, q, c;
    for (p = 0; p < n; p++) {
      c = 1;
      for (q = 0; q < n; q++) { if (total(G, q) > total(G, p)) c++; }
      r.push(c);
    }
    return r;
  }
  function syncRanks(G) {
    var r = ranks(G), a = [], p, old;
    for (p = 0; p < G.names.length; p++) {
      old = (G.rk && typeof G.rk[p] === 'number') ? G.rk[p] : r[p];
      a.push(old === r[p] ? 0 : (r[p] < old ? 1 : -1));
    }
    G.ar = a; G.rk = r;
  }
  /* joueur dépassé par p grâce à son dernier coup (le plus proche) */
  function findDuel(G, p, before) {
    var best = -1, bq = -1;
    for (var q = 0; q < G.names.length; q++) {
      if (q === p) continue;
      if (before[q] >= before[p] && total(G, q) < total(G, p) && total(G, q) > best) { best = total(G, q); bq = q; }
    }
    return bq;
  }
  function recLive(G) {
    var r = G.recB;
    if (!r) return null;
    var m = r.sc, who = r.nom, live = false;
    for (var p = 0; p < G.names.length; p++) {
      if (total(G, p) > m) { m = total(G, p); who = G.names[p]; live = true; }
    }
    return { sc: m, nom: who, live: live };
  }
  function bestAuto(G) {
    var m = 0, v;
    for (var i = 0; i < CATS.length; i++) {
      if (G.sc[G.cur][CATS[i].k] !== null) continue;
      v = scoreFor(CATS[i].k, G.dice, G.R);
      if (v > m) m = v;
    }
    return m;
  }

  /* ---------- statistiques ---------- */
  function statsNew() { return { j: {}, g: { n: 0, best: null, somme: 0, nb: 0 } }; }
  function statsValid(o) { return !!(o && typeof o === 'object' && o.j && o.g && typeof o.g.n === 'number'); }
  function statsRecord(o, G) {
    var n = G.names.length, tot = [], p, i, k, v, f, nom;
    for (p = 0; p < n; p++) tot.push(total(G, p));
    var max = Math.max.apply(null, tot);
    o.g.n++;
    for (p = 0; p < n; p++) {
      nom = G.names[p];
      f = o.j[nom];
      if (!f) f = o.j[nom] = { parties: 0, vict: 0, somme: 0, best: 0, pire: null, bonus: 0, zeros: 0, yams: 0, hist: [], cats: {} };
      f.parties++;
      if (tot[p] === max) f.vict++;
      f.somme += tot[p];
      if (tot[p] > f.best) f.best = tot[p];
      if (f.pire === null || tot[p] < f.pire) f.pire = tot[p];
      if (bonus(G, p)) f.bonus++;
      f.hist.push(tot[p]);
      if (f.hist.length > 12) f.hist = f.hist.slice(f.hist.length - 12);
      for (i = 0; i < CATS.length; i++) {
        k = CATS[i].k; v = G.sc[p][k];
        if (v === null) continue;
        if (!f.cats[k]) f.cats[k] = { s: 0, n: 0, z: 0, b: 0 };
        f.cats[k].s += v; f.cats[k].n++;
        if (v === 0) { f.cats[k].z++; f.zeros++; }
        if (v > f.cats[k].b) f.cats[k].b = v;
        if (k === 'ya' && v > 0) f.yams++;
      }
      o.g.somme += tot[p]; o.g.nb++;
      if (!o.g.best || tot[p] > o.g.best.sc) o.g.best = { nom: nom, sc: tot[p] };
    }
    return o;
  }

  var api = {
    COLORS: COLORS, CATS: CATS, PRESETS: PRESETS, cat: cat,
    presetRules: presetRules, normRules: normRules, objFace: objFace, maxCat: maxCat, options: options,
    isYams: isYams, scoreFor: scoreFor, newDice: newDice, newGame: newGame,
    upper: upper, lower: lower, upperDone: upperDone, bonus: bonus, ybPts: ybPts, total: total,
    reste: reste, ecart: ecart, filled: filled, done: done, nextPlayer: nextPlayer, startCandidates: startCandidates, ranks: ranks, syncRanks: syncRanks,
    findDuel: findDuel, recLive: recLive, bestAuto: bestAuto,
    statsNew: statsNew, statsValid: statsValid, statsRecord: statsRecord
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Yams = api;
})(typeof window !== 'undefined' ? window : this);
