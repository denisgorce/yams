/* Yams - interface. Un seul écouteur de clics (data-act), un seul état S. */
(function () {
  'use strict';
  var Y = window.Yams;
  var COLORS = Y.COLORS, CATS = Y.CATS;

  var KEY_G = 'yams2.game', KEY_R = 'yams2.rules', KEY_S = 'yams2.stats', KEY_U = 'yams2.setup';

  /* ---------- stockage (localStorage, avec repli mémoire) ---------- */
  var mem = {};
  function sget(k) {
    try { var v = localStorage.getItem(k); return v === null ? null : JSON.parse(v); }
    catch (e) { return mem[k] === undefined ? null : mem[k]; }
  }
  function sset(k, v) { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function sdel(k) { delete mem[k]; try { localStorage.removeItem(k); } catch (e) {} }

  /* ---------- état ---------- */
  var S = {
    names: ['Joueur 1', 'Joueur 2'], auto: false,
    R: Y.normRules(sget(KEY_R)),
    G: null, editP: null,
    sheet: false, pushed: false, ignorePop: 0,
    drawTok: 0, rollTok: 0, exTok: 0, rolling: false,
    pend: null, tmp: null
  };
  var app = document.getElementById('app');
  var layer = document.getElementById('layer');

  /* ---------- utilitaires ---------- */
  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }
  function col(p) { return COLORS[p % COLORS.length]; }
  function rnd6() { return 1 + Math.floor(Math.random() * 6); }
  function sign(n) { return (n >= 0 ? '+' : '') + n; }
  function pct(x) { return Math.round(x * 100); }
  function curR() { return S.G ? S.G.R : S.R; }
  function saveG() { if (S.G) sset(KEY_G, S.G); }
  function stats() { var o = sget(KEY_S); return Y.statsValid(o) ? o : Y.statsNew(); }

  var PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
  function die(v) {
    var s = '<span class="face">';
    for (var i = 1; i <= 9; i++) s += '<i' + (v && PIPS[v] && PIPS[v].indexOf(i) >= 0 ? ' class="p"' : '') + '></i>';
    return s + '</span>';
  }

  /* ---------- feuille modale (bouton Retour du téléphone la ferme) ---------- */
  function openSheet(html) {
    var ov = el('ov');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'ov'; ov.className = 'ov';
      ov.setAttribute('data-act', 'ovclose');
      layer.appendChild(ov);
      S.sheet = true;
      if (!S.pushed) { try { history.pushState({ y: 1 }, ''); S.pushed = true; } catch (e) {} }
    }
    ov.innerHTML = '<div class="sheet">' + html + '</div>';
  }
  function closeSheet(fromPop) {
    S.exTok++;
    var ov = el('ov');
    if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
    S.sheet = false;
    if (S.pushed) {
      S.pushed = false;
      if (fromPop !== true) { S.ignorePop++; try { history.back(); } catch (e) { S.ignorePop--; } }
    }
    refreshRulesBtn();
  }
  window.addEventListener('popstate', function () {
    if (S.ignorePop > 0) { S.ignorePop--; return; }
    if (S.sheet) closeSheet(true);
  });
  function openConfirm(titre, texte, act) {
    openSheet('<h3>' + titre + '</h3><p class="tip">' + texte + '</p>'
      + '<div class="two"><button class="btn primary" data-act="' + act + '">Oui</button>'
      + '<button class="btn" data-act="close">Non</button></div>');
  }

  /* ---------- effets visuels ---------- */
  function later(node, ms) { setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, ms); }
  function vib(p) { if (navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } }
  function pop(main, label, bad) {
    var d = document.createElement('div');
    d.className = 'pop' + (bad ? ' bad' : '');
    d.innerHTML = '<div>' + main + '<small>' + esc(label) + '</small></div>';
    layer.appendChild(d); later(d, 1300);
  }
  function celebrate(v, label) {
    var cols = ['#f5c542', '#3ea6ff', '#3ddc97', '#ff6b6b', '#c07bff'], i, d;
    for (i = 0; i < 30; i++) {
      d = document.createElement('div');
      d.className = 'conf';
      d.style.left = Math.random() * 100 + 'vw';
      d.style.background = cols[i % cols.length];
      d.style.animationDuration = (1 + Math.random() * 0.9) + 's';
      d.style.animationDelay = (Math.random() * 0.35) + 's';
      layer.appendChild(d); later(d, 2500);
    }
    pop(typeof v === 'number' ? '+' + v : v, label, false);
    vib([18, 40, 18]);
  }
  function flop(txt, label) {
    pop(txt, label, true);
    var g = app.querySelector('.grid');
    if (g) { g.className = 'grid shake'; setTimeout(function () { g.className = 'grid'; }, 460); }
    vib(120);
  }
  function toast(html, pc) {
    var d = document.createElement('div');
    d.className = 'toast';
    d.style.setProperty('--pc', pc || '#f5c542');
    d.innerHTML = html;
    layer.appendChild(d); later(d, 3500);
  }

  /* =========================================================
     ECRAN 1 : joueurs
     ========================================================= */
  function plistHTML() {
    var h = '', i, n = S.names.length;
    for (i = 0; i < n; i++) {
      h += '<div class="prow" style="--pc:' + col(i) + '">'
        + '<button class="num" data-act="ficheI" data-i="' + i + '">' + (i + 1) + '</button>'
        + '<input type="text" maxlength="12" value="' + esc(S.names[i]) + '" data-name="' + i + '" autocomplete="off">'
        + '<button class="icb" data-act="upP" data-i="' + i + '"' + (i === 0 ? ' disabled' : '') + '>\u2191</button>'
        + '<button class="icb" data-act="dnP" data-i="' + i + '"' + (i === n - 1 ? ' disabled' : '') + '>\u2193</button>'
        + '<button class="icb" data-act="rmP" data-i="' + i + '"' + (n <= 2 ? ' disabled' : '') + '>\u2715</button>'
        + '</div>';
    }
    return h;
  }
  function rulesLabel() {
    var p = Y.PRESETS[S.R.preset];
    return '\u2699 Règles et bonus : ' + (p ? p.nom : 'personnalisées');
  }
  function refreshRulesBtn() { var b = el('rulesBtn'); if (b) b.textContent = rulesLabel(); }
  function refreshPlist() {
    var z = el('plist'), a = el('addP');
    if (z) z.innerHTML = plistHTML();
    if (a) a.style.display = S.names.length >= 5 ? 'none' : 'block';
  }
  function renderSetup() {
    S.drawTok++; S.rollTok++;
    app.innerHTML = '<div class="screen">'
      + '<h1><span class="dd" style="display:inline-flex;width:34px;height:34px;vertical-align:middle;margin-right:8px;color:var(--acc)">' + die(5) + '</span>Yams</h1>'
      + '<p class="sub">Compteur de points \u00B7 2 à 5 joueurs \u00B7 fonctionne hors ligne</p>'
      + '<div id="plist"></div>'
      + '<button class="btn ghost" id="addP" data-act="addP">+ Ajouter un joueur</button>'
      + '<button class="btn ghost" id="rulesBtn" data-act="rules"></button>'
      + '<div class="opt' + (S.auto ? ' on' : '') + '" data-act="togAuto"><span>Lancer automatique des dés'
      + '<small>3 lancers, dés à garder, points calculés pour chaque case</small></span><span class="sw"></span></div>'
      + '<button class="btn primary" data-act="start">Commencer la partie</button>'
      + '<div class="hint"><b>Départ :</b> le premier joueur est tiré au sort. Le tirage est rejouable depuis le menu \u2261.</div>'
      + '<div class="hint"><b>Pendant la partie :</b> touchez le nom d\'un joueur pour corriger une de ses cases, et le libellé d\'une combinaison de la section basse pour en voir un exemple.</div>'
      + '<div class="hint"><b>Statistiques :</b> touchez le numéro d\'un joueur pour ouvrir sa fiche (moyenne, record, points forts et faibles).</div>'
      + '</div>';
    refreshPlist(); refreshRulesBtn();
  }
  function startGame() {
    var names = [], i, n;
    for (i = 0; i < S.names.length; i++) {
      n = (S.names[i] || '').trim();
      names.push(n || ('Joueur ' + (i + 1)));
    }
    S.names = names.slice();
    sset(KEY_U, { names: S.names, auto: S.auto });
    newGame(names);
  }
  function newGame(names) {
    var best = stats().g.best;
    S.G = Y.newGame(names, S.R, S.auto, best);
    S.editP = null;
    saveG();
    renderDraw();
  }

  /* =========================================================
     TIRAGE AU SORT
     ========================================================= */
  function renderDraw() {
    var G = S.G, n = G.names.length, cand = Y.startCandidates(G), win = cand[Math.floor(Math.random() * cand.length)], tok = ++S.drawTok;
    app.innerHTML = '<div class="draw" id="dw" style="--pc:' + col(0) + '">'
      + '<div class="t">Qui commence ?</div>'
      + '<div class="dz" id="dzz"><span class="dd">' + die(5) + '</span><span class="dd">' + die(2) + '</span></div>'
      + '<div class="nmbox" id="nb"><div class="n" id="nn">' + esc(G.names[0]) + '</div></div>'
      + '<div class="msg" id="dmsg">Tirage en cours...</div>'
      + '<button class="btn primary go" id="dgo" data-act="dgo" style="visibility:hidden">Commencer</button>'
      + '</div>';
    var idx = 0, step = 0, steps = 14 + n * 2;
    function alive() { return tok === S.drawTok && el('dw'); }
    function tick() {
      if (!alive()) return;
      step++;
      idx = (step >= steps) ? win : ((idx + 1) % n);
      el('nn').textContent = G.names[idx];
      el('dw').style.setProperty('--pc', col(idx));
      el('dzz').innerHTML = '<span class="dd">' + die(rnd6()) + '</span><span class="dd">' + die(rnd6()) + '</span>';
      if (step >= steps) { finish(); return; }
      setTimeout(tick, 70 + Math.pow(step / steps, 3) * 320);
    }
    function finish() {
      G.cur = win; Y.syncRanks(G); saveG();
      el('dzz').className = 'dz stop';
      el('nb').className = 'nmbox win';
      el('dmsg').innerHTML = '<b>' + esc(G.names[win]) + '</b> ouvre la partie.';
      el('dgo').style.visibility = 'visible';
      celebrate('', G.names[win] + ' commence');
      setTimeout(function () { if (alive()) { S.drawTok++; renderGame(); } }, 4500);
    }
    setTimeout(tick, 260);
  }

  /* =========================================================
     ECRAN 2 : feuille de score
     ========================================================= */
  function recBarHTML() {
    var G = S.G, r = Y.recLive(G);
    if (!r) return '';
    var lead = 0, p;
    for (p = 0; p < G.names.length; p++) lead = Math.max(lead, Y.total(G, p));
    var gap = r.live ? 'record en cours !' : ('à ' + Math.max(0, r.sc - lead + 1) + ' pts du leader');
    return '<div class="recbar' + (r.live ? ' hot' : '') + '">Record maison <b>' + r.sc + '</b> ' + esc(r.nom)
      + '<span class="gap">' + gap + '</span></div>';
  }
  function renderGame() {
    var G = S.G;
    if (Y.done(G) && S.editP === null) { renderEnd(true); return; }
    var old = app.querySelector('.grid'), scroll = old ? old.scrollTop : 0;
    var n = G.names.length, p = G.cur, up = Y.upperDone(G, p);
    var cls = up ? (Y.bonus(G, p) ? 'good' : 'warn') : (Y.reste(G, p) === 0 ? 'good' : '');
    var btxt = up
      ? (Y.bonus(G, p) ? 'Bonus +' + G.R.bpts + ' \u2713' : 'Bonus manqué')
      : 'Bonus : reste ' + Y.reste(G, p) + '<span class="d">' + sign(Y.ecart(G, p)) + ' vs objectif</span>';

    var h = '<div class="hdr" style="--pc:' + col(p) + '">'
      + '<div class="who"><div class="lbl">Au tour de</div><div class="nm">\u25B6 ' + esc(G.names[p]) + '</div></div>'
      + '<div class="bch ' + cls + '">' + btxt + '</div>'
      + '<button class="icb" data-act="undo"' + (G.hist.length ? '' : ' disabled') + '>\u21B6</button>'
      + '<button class="icb" data-act="menu">\u2261</button>'
      + '</div>';
    h += recBarHTML();

    if (G.auto && S.editP === null) {
      var dz = '', q;
      for (q = 0; q < 5; q++) {
        dz += '<button class="dd' + (G.keep[q] ? ' keep' : '') + (G.dice[q] === 0 ? ' off' : '') + '" data-act="keep" data-i="' + q + '">'
          + die(G.dice[q]) + '</button>';
      }
      var lbl = G.thr === 0 ? 'Lancer' : (G.thr >= 3 ? 'Choisir une case' : 'Relancer');
      var inf = G.thr === 0 ? 'Lancer 1 sur 3' : (G.thr >= 3 ? '3 lancers faits' : 'Lancer ' + (G.thr + 1) + ' sur 3<br>touchez un dé pour le garder');
      h += '<div class="tray" style="--pc:' + col(p) + '"><div class="d5">' + dz + '</div>'
        + '<div class="ctl"><button data-act="roll"' + (G.thr >= 3 ? ' disabled' : '') + '>' + lbl + '</button><div class="inf">' + inf + '</div></div></div>';
    }
    if (S.editP !== null) {
      h += '<div class="editbar">\u270E Correction : <b>' + esc(G.names[S.editP]) + '</b> \u2013 touchez une case remplie'
        + '<button data-act="edOut">Terminer</button></div>';
    }
    h += '<div class="grid"><div class="tb" style="grid-template-columns:minmax(76px,1.4fr) repeat(' + n + ',1fr)">'
      + tableHTML() + '</div></div>';
    app.innerHTML = h;
    var g = app.querySelector('.grid');
    if (g) g.scrollTop = scroll;
  }

  function tableHTML() {
    var G = S.G, R = G.R, n = G.names.length, p, i, h = '', c, v, pc;
    var editing = S.editP !== null;
    h += '<div class="c lab head" style="border-top-color:var(--line)"></div>';
    for (p = 0; p < n; p++) {
      h += '<button class="c head' + (p === G.cur && !editing ? ' cur' : '') + (p === S.editP ? ' ed' : '') + '" style="--pc:' + col(p) + '" data-act="who" data-p="' + p + '">'
        + '<span>' + esc(G.names[p]) + '</span><span style="font-size:9px;opacity:.75">' + Y.total(G, p) + ' pts</span></button>';
    }
    var bestA = (G.auto && G.thr > 0) ? Y.bestAuto(G) : -1;
    for (i = 0; i < CATS.length; i++) {
      c = CATS[i];
      if (i === 6) {
        h += '<div class="c lab sum"><b>Total haut</b></div>';
        for (p = 0; p < n; p++) h += '<div class="c sum">' + Y.upper(G, p) + '</div>';
        h += '<div class="c lab bon"><b>Bonus ' + R.seuil + '</b></div>';
        for (p = 0; p < n; p++) {
          var ud = Y.upperDone(G, p);
          h += '<div class="c bon ' + (ud ? (Y.bonus(G, p) ? 'got' : 'lost') : '') + '">'
            + (ud ? (Y.bonus(G, p) ? '+' + R.bpts : '0') : '-' + Y.reste(G, p))
            + (ud ? '' : '<small>à faire</small>') + '</div>';
        }
        h += '<div class="sep"></div>';
      }
      h += c.s === 'b'
        ? '<button class="c lab tap" data-act="ex" data-k="' + c.k + '"><b>' + c.n + '</b></button>'
        : '<div class="c lab"><b style="color:var(--acc)">' + c.f + '</b><b>' + c.n + '</b></div>';
      for (p = 0; p < n; p++) {
        v = G.sc[p][c.k];
        pc = ' style="--pc:' + col(p) + '"';
        if (v !== null) {
          h += (p === S.editP)
            ? '<button class="c val edit' + (v === 0 ? ' zero' : '') + '"' + pc + ' data-act="editcell" data-k="' + c.k + '">' + v + '</button>'
            : '<div class="c val' + (v === 0 ? ' zero' : '') + (p === G.cur && !editing ? ' cur' : '') + '"' + pc + '>' + v + '</div>';
        } else if (p === G.cur && !editing) {
          if (G.auto) {
            if (G.thr === 0) h += '<div class="c wait">\u00B7</div>';
            else {
              var sv = Y.scoreFor(c.k, G.dice, R);
              h += '<button class="c play' + (sv === 0 ? ' pz' : '') + (sv > 0 && sv === bestA ? ' best' : '') + '"' + pc + ' data-act="auto" data-k="' + c.k + '">' + sv + '</button>';
            }
          } else {
            h += '<button class="c play"' + pc + ' data-act="cell" data-k="' + c.k + '">+</button>';
          }
        } else {
          h += '<div class="c empty">\u00B7</div>';
        }
      }
    }
    if (R.yb > 0) {
      h += '<div class="c lab"><b style="color:var(--acc)">+</b><b>Yams suppl.</b></div>';
      for (p = 0; p < n; p++) {
        var nb = G.yb[p] || 0, actif = (p === G.cur && !editing) || p === S.editP;
        h += actif
          ? '<button class="c yb add" style="--pc:' + col(p) + '" data-act="yb" data-p="' + p + '">' + (nb ? nb + ' \u00D7 ' + R.yb : '+') + '</button>'
          : '<div class="c yb" style="--pc:' + col(p) + '">' + (nb ? nb + ' \u00D7 ' + R.yb : '\u00B7') + '</div>';
      }
    }
    h += '<div class="sep"></div><div class="c lab tot"><b>TOTAL</b></div>';
    for (p = 0; p < n; p++) h += '<div class="c tot" style="--pc:' + col(p) + '">' + Y.total(G, p) + '</div>';
    h += '<div class="c lab rk"><b style="color:var(--txt)">Classement</b></div>';
    var rk = Y.ranks(G);
    for (p = 0; p < n; p++) {
      var ar = G.ar[p] ? (G.ar[p] > 0 ? '<small class="up">\u25B2</small>' : '<small class="dn">\u25BC</small>') : '';
      h += '<div class="c rk' + (rk[p] === 1 ? ' p1' : '') + '">' + (rk[p] === 1 ? '1er' : rk[p] + 'e') + ar + '</div>';
    }
    return h;
  }

  /* ---------- dés automatiques ---------- */
  function rollDice() {
    var G = S.G;
    if (!G || !G.auto || G.thr >= 3 || S.rolling) return;
    S.rolling = true;
    var tok = ++S.rollTok;
    function faces() { return app.querySelectorAll('.tray .dd'); }
    var dd = faces(), i;
    for (i = 0; i < dd.length; i++) { if (!G.keep[i]) dd[i].className = 'dd roll'; }
    var it = setInterval(function () {
      var d = faces();
      for (var j = 0; j < d.length; j++) { if (!G.keep[j]) d[j].innerHTML = die(rnd6()); }
    }, 70);
    setTimeout(function () {
      clearInterval(it);
      if (tok !== S.rollTok || S.G !== G) { S.rolling = false; return; }
      for (var j = 0; j < 5; j++) { if (!G.keep[j] || G.dice[j] === 0) G.dice[j] = rnd6(); }
      G.thr++; S.rolling = false;
      if (G.thr >= 3) { for (j = 0; j < 5; j++) G.keep[j] = false; }
      saveG(); renderGame();
      if (Y.isYams(G.dice)) pop('YAMS !', 'aux dés', false);
    }, 600);
  }
  function toggleKeep(i) {
    var G = S.G;
    if (!G.auto || G.thr === 0 || G.thr >= 3 || S.rolling) return;
    G.keep[i] = !G.keep[i];
    saveG(); renderGame();
  }

  /* ---------- saisie ---------- */
  function openScore(k, editing) {
    var G = S.G, c = Y.cat(k), o = Y.options(c, G.R), i, h = '';
    var who = editing ? S.editP : G.cur;
    var now = editing ? G.sc[who][k] : null;
    S.pend = { k: k, editing: editing };
    h += '<button class="z" data-act="val" data-v="0">0 \u2013 combinaison non réussie</button>';
    for (i = 0; i < o.length; i++) {
      var cl = o[i] > 19 ? 'big' : '';
      if (now !== null && o[i] === now) cl = 'now';
      h += '<button data-act="val" data-v="' + o[i] + '" class="' + cl + '">' + o[i] + '</button>';
    }
    var tip = c.s === 'h'
      ? 'Nombre de ' + c.n.toLowerCase() + ' \u00D7 ' + c.f + ' \u2013 objectif bonus : ' + Y.objFace(c.f, G.R) + ' pts'
      : (G.R.fix[c.k] !== undefined ? 'Valeur fixe : ' + G.R.fix[c.k] + ' points' : (c.tip || 'Somme des dés'));
    openSheet('<h3>' + (editing ? 'Corriger \u2013 ' : '') + c.n + ' \u2013 ' + esc(G.names[who]) + '</h3><p class="tip">' + tip + '</p><div class="opts">' + h + '</div>');
  }
  function setScore(k, v, editing) {
    closeSheet();
    var G = S.G, c = Y.cat(k), p = editing ? S.editP : G.cur, q, before = [], big = false;
    for (q = 0; q < G.names.length; q++) before.push(Y.total(G, q));
    var recAvant = Y.recLive(G);
    G.sc[p][k] = v;
    if (!editing) {
      G.hist.push({ p: p, k: k });
      if (v > 19) { celebrate(v, c.n); big = true; }
      else if (v === 0) { flop('0', c.n + ' manqué'); }
      else if (c.s === 'h' && v === c.f) { flop('1 dé', 'Un seul ' + c.n.toLowerCase()); }
      var tot = Y.total(G, p);
      if (recAvant && tot > recAvant.sc && !(recAvant.live && recAvant.nom === G.names[p])) {
        big = true;
        celebrate('Record', 'Nouveau record : ' + tot);
        toast('<div class="tr"><span>Nouveau record : ' + tot + ' pts<small>' + esc(G.names[p]) + ' bat ' + recAvant.sc + ' (' + esc(recAvant.nom) + ')</small></span></div>', col(p));
      } else if (G.names.length > 1) {
        var dq = Y.findDuel(G, p, before);
        if (dq >= 0) {
          toast('<div class="tr"><span class="ar up">\u25B2</span><span>' + esc(G.names[p]) + ' dépasse ' + esc(G.names[dq])
            + '<small>' + Y.total(G, p) + ' pts contre ' + Y.total(G, dq) + '</small></span></div>', col(p));
        }
      }
      G.cur = Y.nextPlayer(G, G.cur);
      if (G.auto) Y.newDice(G);
    } else {
      S.editP = null;
    }
    Y.syncRanks(G);
    saveG();
    if (Y.done(G) && S.editP === null) { setTimeout(function () { if (S.G === G) renderEnd(true); }, big ? 1200 : 250); }
    else renderGame();
  }
  function undo() {
    var G = S.G;
    if (!G.hist.length) return;
    var last = G.hist.pop();
    G.sc[last.p][last.k] = null;
    G.cur = last.p; S.editP = null;
    if (G.auto) Y.newDice(G);
    Y.syncRanks(G); saveG(); renderGame();
  }
  function toggleEdit(p) {
    var G = S.G;
    if (S.editP === p) S.editP = null;
    else if (Y.filled(G, p) === 0) return;
    else S.editP = p;
    renderGame();
  }
  function openYB(p) {
    var G = S.G, h = '', i;
    S.pend = { p: p };
    for (i = 0; i <= 5; i++) h += '<button data-act="ybset" data-n="' + i + '" class="' + ((G.yb[p] || 0) === i ? 'now' : '') + '">' + i + '</button>';
    openSheet('<h3>Yams supplémentaires \u2013 ' + esc(G.names[p]) + '</h3>'
      + '<p class="tip">Yams réussis après le premier. Chacun vaut ' + G.R.yb + ' points et s\'ajoute au total.</p>'
      + '<div class="opts">' + h + '</div>');
  }

  /* ---------- exemple de combinaison ---------- */
  function openExample(k) {
    var c = Y.cat(k), tok = ++S.exTok, i, d = '';
    for (i = 0; i < 5; i++) d += '<div class="die roll">' + die(rnd6()) + '</div>';
    openSheet('<h3>' + c.n + '</h3><p class="tip">' + c.tip + '</p>'
      + '<div class="dice" id="exd">' + d + '</div><p class="exres" id="exr">Lancer en cours...</p>'
      + '<button class="btn" data-act="close">Fermer</button>');
    S.exTok = tok;
    var timer = setInterval(function () {
      var dz = document.querySelectorAll('#exd .die');
      if (tok !== S.exTok || !dz.length) { clearInterval(timer); return; }
      for (var j = 0; j < dz.length; j++) { if (dz[j].className.indexOf('roll') >= 0) dz[j].innerHTML = die(rnd6()); }
    }, 90);
    function settle(j) {
      setTimeout(function () {
        if (tok !== S.exTok) return;
        var dz = document.querySelectorAll('#exd .die');
        if (!dz[j]) return;
        dz[j].className = 'die' + (c.on.indexOf(j) >= 0 ? ' on' : '');
        dz[j].innerHTML = die(c.ex[j]);
        if (j === 4) {
          clearInterval(timer);
          var r = el('exr');
          if (r) r.innerHTML = '<b>' + c.ex.join(' ') + ' = ' + Y.scoreFor(c.k, c.ex, curR()) + ' points</b>';
        }
      }, 520 + j * 180);
    }
    for (i = 0; i < 5; i++) settle(i);
  }

  /* =========================================================
     RÈGLES
     ========================================================= */
  function rulesZone() {
    var R = S.R, h = '<div class="seg">', ps = ['yams', 'yatzee', 'scand'], i;
    for (i = 0; i < ps.length; i++) {
      h += '<button data-act="preset" data-p="' + ps[i] + '" class="' + (R.preset === ps[i] ? 'on' : '') + '">' + Y.PRESETS[ps[i]].nom + '</button>';
    }
    h += '<button data-act="preset" data-p="perso" class="' + (R.preset === 'perso' ? 'on' : '') + '">Personnalisé</button></div>';
    function row(label, small, key, val) {
      return '<div class="rg"><span class="lb">' + label + (small ? '<small>' + small + '</small>' : '') + '</span>'
        + '<input type="number" inputmode="numeric" data-rule="' + key + '" value="' + val + '"></div>';
    }
    h += row('Seuil du bonus', 'Total minimal de la section haute (As à Six)', 'seuil', R.seuil);
    h += row('Points du bonus', 'Objectif par figure : ' + (Math.round(R.seuil / 21 * 10) / 10) + ' dés en moyenne', 'bpts', R.bpts);
    h += '<div class="rg"><span class="lb">Brelan et carré<small>Mode de calcul des points</small></span>'
      + '<select data-rule="somme"><option value="0"' + (R.somme ? '' : ' selected') + '>Dés identiques</option>'
      + '<option value="1"' + (R.somme ? ' selected' : '') + '>Somme des 5 dés</option></select></div>';
    h += row('Full', '', 'fu', R.fix.fu) + row('Petite suite', '', 'ps', R.fix.ps)
      + row('Grande suite', '', 'gs', R.fix.gs) + row('Yams', '', 'ya', R.fix.ya)
      + row('Yams supplémentaire', 'Points par yams au-delà du premier, 0 pour désactiver', 'yb', R.yb);
    return h;
  }
  function openRules() {
    openSheet('<h3>\u2699 Règles et bonus</h3>'
      + '<p class="tip">Appliquées à la prochaine partie. La partie en cours garde ses règles.</p>'
      + '<div id="rgZ">' + rulesZone() + '</div>'
      + '<div class="hint"><b>Repères :</b> au Yams français, brelan et carré comptent les dés identiques et le bonus est de 35 points à 63. '
      + 'Au Yatzee officiel, ils comptent la somme des 5 dés et chaque yams supplémentaire vaut 100 points. '
      + 'Le Yatzy scandinave supprime le full, abaisse les suites à 15 et 20 et porte le bonus à 50.</div>'
      + '<div style="height:10px"></div><button class="btn primary" data-act="close">Terminé</button>');
  }
  function ruleChange(t) {
    var key = t.getAttribute('data-rule'), R = S.R, v = parseInt(t.value, 10) || 0;
    if (key === 'somme') R.somme = t.value === '1';
    else if (key === 'seuil' || key === 'bpts' || key === 'yb') R[key] = v;
    else R.fix[key] = v;
    R.preset = 'perso';
    S.R = Y.normRules(R);
    sset(KEY_R, S.R);
    var z = el('rgZ');
    if (z) z.innerHTML = rulesZone();
  }

  /* =========================================================
     MENU
     ========================================================= */
  function openMenu() {
    openSheet('<h3>Menu</h3><p class="tip">La partie en cours est sauvegardée sur l\'appareil.</p><div class="mlist">'
      + '<button class="btn" data-act="rules">\u2699 Règles et bonus</button>'
      + '<button class="btn" data-act="stats">Statistiques et fiches joueurs</button>'
      + '<button class="btn" data-act="mdraw">Retirer au sort qui commence</button>'
      + '<button class="btn" data-act="morder">\u2195 Changer l\'ordre des joueurs</button>'
      + '<button class="btn" data-act="mrestart">\u27F3 Recommencer (mêmes joueurs)</button>'
      + '<button class="btn" data-act="mnew">Nouveaux joueurs</button>'
      + '<button class="btn ghost" data-act="close">Fermer</button></div>');
  }
  function openOrder() {
    S.tmp = S.G.names.map(function (nm, i) { return { nm: nm, i: i }; });
    drawOrder(true);
  }
  function drawOrder(first) {
    var t = S.tmp, h = '', i;
    for (i = 0; i < t.length; i++) {
      h += '<div class="prow" style="--pc:' + col(i) + '"><div class="num">' + (i + 1) + '</div><div style="flex:1;font-weight:600">' + esc(t[i].nm) + '</div>'
        + '<button class="icb" data-act="ordUp" data-i="' + i + '"' + (i === 0 ? ' disabled' : '') + '>\u2191</button>'
        + '<button class="icb" data-act="ordDn" data-i="' + i + '"' + (i === t.length - 1 ? ' disabled' : '') + '>\u2193</button></div>';
    }
    var body = '<h3>Ordre des joueurs</h3><p class="tip">Les scores et la couleur suivent le joueur.</p><div class="mlist">' + h + '</div>'
      + '<div style="height:10px"></div><button class="btn primary" data-act="ordOk">Valider</button>';
    openSheet(body);
  }
  function applyOrder() {
    var G = S.G, t = S.tmp, oldCur = G.cur, nsc = [], nrk = [], nyb = [], nn = [], i, j, ncur = 0;
    for (i = 0; i < t.length; i++) {
      j = t[i].i;
      nn.push(G.names[j]); nsc.push(G.sc[j]); nrk.push(G.rk[j]); nyb.push(G.yb[j] || 0);
      if (j === oldCur) ncur = i;
    }
    G.names = nn; G.sc = nsc; G.rk = nrk; G.yb = nyb;
    G.cur = Y.nextPlayer(G, ncur - 1);
    G.ar = nn.map(function () { return 0; });
    G.hist = []; S.editP = null;
    saveG(); closeSheet(); renderGame();
  }

  /* =========================================================
     STATISTIQUES
     ========================================================= */
  function barHTML(lib, ratio, cls, val) {
    return '<div class="bar ' + (cls || '') + '"><span class="n">' + lib + '</span>'
      + '<span class="t"><i style="width:' + Math.max(2, Math.min(100, pct(ratio))) + '%"></i></span>'
      + '<span class="p">' + val + '</span></div>';
  }
  function openFiche(nom, color) {
    var f = stats().j[nom], i, k, c, h = '';
    color = color || '#f5c542';
    if (!f) {
      openSheet('<h3>' + esc(nom) + '</h3><p class="tip">Aucune partie terminée enregistrée pour ce joueur.</p>'
        + '<button class="btn" data-act="close">Fermer</button>');
      return;
    }
    var R = curR(), moy = Math.round(f.somme / f.parties);
    h += '<div class="stbox" style="--pc:' + color + '"><h4>Parcours</h4><div class="stgrid">'
      + '<div><div class="v">' + f.parties + '</div><div class="l">parties</div></div>'
      + '<div><div class="v">' + f.vict + '</div><div class="l">victoires<br>' + pct(f.vict / f.parties) + ' %</div></div>'
      + '<div><div class="v">' + moy + '</div><div class="l">score moyen</div></div>'
      + '<div><div class="v">' + f.best + '</div><div class="l">record</div></div>'
      + '<div><div class="v">' + f.pire + '</div><div class="l">plus bas</div></div>'
      + '<div><div class="v">' + pct(f.bonus / f.parties) + '%</div><div class="l">bonus<br>obtenu</div></div>'
      + '</div></div>';
    if (f.hist.length > 1) {
      var mx = Math.max.apply(null, f.hist), mn = Math.min.apply(null, f.hist), sp = '';
      for (i = 0; i < f.hist.length; i++) sp += '<i style="height:' + Math.max(8, Math.round(100 * f.hist[i] / mx)) + '%"></i>';
      h += '<div class="stbox" style="--pc:' + color + '"><h4>Derniers scores (' + f.hist.length + ')</h4><div class="spark">' + sp + '</div>'
        + '<div style="font-size:10px;color:var(--mut);margin-top:5px">De ' + mn + ' à ' + mx + ' points, du plus ancien au plus récent.</div></div>';
    }
    var rows = [];
    for (i = 0; i < CATS.length; i++) {
      k = CATS[i].k; c = f.cats[k];
      if (!c || !c.n) continue;
      rows.push({ n: CATS[i].n, moy: c.s / c.n, r: (c.s / c.n) / Y.maxCat(k, R) });
    }
    rows.sort(function (a, b) { return b.r - a.r; });
    var fo = rows.slice(0, 3), fa = rows.slice(Math.max(0, rows.length - 3));
    h += '<div class="stbox" style="--pc:' + color + '"><h4>Points forts</h4>';
    for (i = 0; i < fo.length; i++) h += barHTML(fo[i].n, fo[i].r, 'good', Math.round(fo[i].moy * 10) / 10 + ' pts');
    h += '</div><div class="stbox" style="--pc:' + color + '"><h4>Points faibles</h4>';
    for (i = fa.length - 1; i >= 0; i--) h += barHTML(fa[i].n, fa[i].r, 'bad', Math.round(fa[i].moy * 10) / 10 + ' pts');
    h += '</div>';
    var ya = f.cats.ya;
    h += '<div class="stbox" style="--pc:' + color + '"><h4>Faits de jeu</h4><div class="stgrid">'
      + '<div><div class="v">' + f.yams + '</div><div class="l">yams réussis</div></div>'
      + '<div><div class="v">' + f.zeros + '</div><div class="l">cases à zéro</div></div>'
      + '<div><div class="v">' + (ya && ya.n ? pct((ya.n - ya.z) / ya.n) : 0) + '%</div><div class="l">taux de<br>yams</div></div>'
      + '</div></div>'
      + '<div class="hint"><b>Lecture :</b> la barre indique la moyenne obtenue rapportée au maximum possible de la combinaison.</div>';
    openSheet('<h3>' + esc(nom) + '</h3><p class="tip">Fiche joueur, toutes parties terminées confondues.</p>'
      + h + '<button class="btn" data-act="close">Fermer</button>');
  }
  function openStats() {
    var o = stats(), noms = [], k, h = '';
    for (k in o.j) { if (Object.prototype.hasOwnProperty.call(o.j, k)) noms.push(k); }
    noms.sort(function (a, b) { return (o.j[b].vict - o.j[a].vict) || (o.j[b].somme / o.j[b].parties - o.j[a].somme / o.j[a].parties); });
    if (!noms.length) {
      openSheet('<h3>Statistiques</h3><p class="tip">Aucune partie terminée pour l\'instant. Les fiches se remplissent dès la première partie achevée.</p>'
        + '<button class="btn" data-act="close">Fermer</button>');
      return;
    }
    h += '<div class="stbox"><h4>Toutes parties</h4><div class="stgrid">'
      + '<div><div class="v">' + o.g.n + '</div><div class="l">parties<br>jouées</div></div>'
      + '<div><div class="v">' + Math.round(o.g.somme / o.g.nb) + '</div><div class="l">score moyen<br>par joueur</div></div>'
      + '<div><div class="v">' + (o.g.best ? o.g.best.sc : 0) + '</div><div class="l">record<br>' + (o.g.best ? esc(o.g.best.nom) : '-') + '</div></div>'
      + '</div></div><div class="stlist">';
    for (k = 0; k < noms.length; k++) {
      var f = o.j[noms[k]];
      h += '<button data-act="fiche" data-n="' + esc(noms[k]) + '" data-c="' + col(k) + '" style="--pc:' + col(k) + '">' + esc(noms[k])
        + '<span class="r">' + f.vict + '/' + f.parties + ' victoires \u00B7 moy. ' + Math.round(f.somme / f.parties) + '</span></button>';
    }
    h += '</div>';
    openSheet('<h3>Statistiques</h3><p class="tip">Touchez un joueur pour ouvrir sa fiche détaillée.</p>'
      + h + '<div style="height:10px"></div><button class="btn ghost" data-act="close">Fermer</button>');
  }

  /* =========================================================
     ECRAN 3 : classement final
     ========================================================= */
  function renderEnd(fresh) {
    var G = S.G, n = G.names.length, arr = [], p, i;
    S.editP = null;
    if (!G.rec) {
      var st = stats();
      Y.statsRecord(st, G); sset(KEY_S, st);
      G.rec = true; saveG();
    }
    for (p = 0; p < n; p++) arr.push({ n: G.names[p], c: col(p), t: Y.total(G, p), u: Y.upper(G, p), b: Y.bonus(G, p), l: Y.lower(G, p), y: Y.ybPts(G, p) });
    arr.sort(function (a, b) { return b.t - a.t; });
    var h = '';
    for (i = 0; i < arr.length; i++) {
      var ex = i > 0 ? (arr[i].t - arr[0].t) + ' pts' : 'Vainqueur';
      h += '<button class="ritem' + (i === 0 ? ' first' : '') + '" style="--pc:' + arr[i].c + '" data-act="fiche" data-n="' + esc(arr[i].n) + '" data-c="' + arr[i].c + '">'
        + '<div class="pos">' + (i === 0 ? '1er' : (i + 1) + 'e') + '</div>'
        + '<div class="nm">' + esc(arr[i].n) + '<small>Haut ' + arr[i].u + ' + bonus ' + arr[i].b + ' + bas ' + arr[i].l
        + (arr[i].y ? ' + yams ' + arr[i].y : '') + ' | ' + ex + '</small></div>'
        + '<div class="sc">' + arr[i].t + '</div></button>';
    }
    app.innerHTML = '<div class="screen">'
      + '<h1>Classement</h1><p class="sub">Partie terminée \u2013 13 combinaisons par joueur</p>'
      + '<div class="rank">' + h + '</div>'
      + '<div class="hint"><b>Fiches :</b> touchez un joueur pour ouvrir ses statistiques, ses points forts et ses points faibles.</div>'
      + '<button class="btn primary" data-act="again">\u27F3 Rejouer (mêmes joueurs)</button>'
      + '<button class="btn" data-act="order">\u2195 Changer l\'ordre puis rejouer</button>'
      + '<button class="btn ghost" data-act="fresh">Nouveaux joueurs</button>'
      + '</div>';
    if (fresh) celebrate(arr[0].t, 'Vainqueur : ' + arr[0].n);
  }
  function toSetup(names) {
    S.names = names; S.G = null; sdel(KEY_G); S.editP = null;
    if (el('ov')) closeSheet();
    renderSetup();
  }

  /* =========================================================
     ACTIONS (délégation)
     ========================================================= */
  var ACT = {
    addP: function () { if (S.names.length < 5) { S.names.push('Joueur ' + (S.names.length + 1)); refreshPlist(); } },
    upP: function (t) { var i = +t.getAttribute('data-i'), x = S.names[i - 1]; S.names[i - 1] = S.names[i]; S.names[i] = x; refreshPlist(); },
    dnP: function (t) { var i = +t.getAttribute('data-i'), x = S.names[i + 1]; S.names[i + 1] = S.names[i]; S.names[i] = x; refreshPlist(); },
    rmP: function (t) { if (S.names.length > 2) { S.names.splice(+t.getAttribute('data-i'), 1); refreshPlist(); } },
    togAuto: function (t) { S.auto = !S.auto; t.className = 'opt' + (S.auto ? ' on' : ''); sset(KEY_U, { names: S.names, auto: S.auto }); },
    rules: openRules,
    preset: function (t) {
      var p = t.getAttribute('data-p');
      if (p === 'perso') S.R.preset = 'perso'; else S.R = Y.presetRules(p);
      sset(KEY_R, S.R);
      var z = el('rgZ'); if (z) z.innerHTML = rulesZone();
    },
    start: startGame,
    ficheI: function (t) {
      var i = +t.getAttribute('data-i');
      openFiche((S.names[i] || '').trim() || ('Joueur ' + (i + 1)), col(i));
    },
    fiche: function (t) { openFiche(t.getAttribute('data-n'), t.getAttribute('data-c')); },
    close: function () { closeSheet(); },
    ovclose: function (t, e) { if (e.target === t) closeSheet(); },
    dgo: function () { S.drawTok++; renderGame(); },
    roll: rollDice,
    keep: function (t) { toggleKeep(+t.getAttribute('data-i')); },
    cell: function (t) { openScore(t.getAttribute('data-k'), false); },
    editcell: function (t) { openScore(t.getAttribute('data-k'), true); },
    auto: function (t) {
      if (S.rolling) return;
      var k = t.getAttribute('data-k');
      setScore(k, Y.scoreFor(k, S.G.dice, S.G.R), false);
    },
    val: function (t) { if (S.pend && S.pend.k) setScore(S.pend.k, +t.getAttribute('data-v'), S.pend.editing); },
    yb: function (t) { openYB(+t.getAttribute('data-p')); },
    ybset: function (t) {
      var p = S.pend.p, nb = +t.getAttribute('data-n');
      S.G.yb[p] = nb;
      closeSheet();
      Y.syncRanks(S.G); saveG(); renderGame();
    },
    who: function (t) { toggleEdit(+t.getAttribute('data-p')); },
    ex: function (t) { openExample(t.getAttribute('data-k')); },
    edOut: function () { S.editP = null; renderGame(); },
    undo: undo,
    menu: openMenu,
    stats: openStats,
    mdraw: function () { closeSheet(); renderDraw(); },
    morder: openOrder,
    mrestart: function () { openConfirm('Recommencer ?', 'La partie en cours sera perdue. Les joueurs restent les mêmes.', 'doRestart'); },
    mnew: function () { openConfirm('Quitter la partie ?', 'La partie en cours sera perdue.', 'doNew'); },
    doRestart: function () { var nm = S.G.names.slice(); closeSheet(); newGame(nm); },
    doNew: function () { toSetup(S.G.names.slice()); },
    ordUp: function (t) { var i = +t.getAttribute('data-i'), a = S.tmp; var x = a[i - 1]; a[i - 1] = a[i]; a[i] = x; drawOrder(); },
    ordDn: function (t) { var i = +t.getAttribute('data-i'), a = S.tmp; var x = a[i + 1]; a[i + 1] = a[i]; a[i] = x; drawOrder(); },
    ordOk: applyOrder,
    again: function () { newGame(S.G.names.slice()); },
    order: function () { toSetup(S.G.names.slice()); },
    fresh: function () { toSetup(['Joueur 1', 'Joueur 2']); },
    resetAll: function () { sdel(KEY_G); S.G = null; var f = layer.querySelector('.fatal'); if (f) f.parentNode.removeChild(f); toSetup(S.names.slice(0, 5)); }
  };

  function fatal(msg) {
    if (layer.querySelector('.fatal')) return;
    var d = document.createElement('div');
    d.className = 'fatal';
    d.innerHTML = '<b>Une erreur est survenue.</b><br>' + esc(msg) + '<br><button data-act="resetAll">Recommencer à zéro</button>';
    layer.appendChild(d);
  }
  function guard(fn) { try { fn(); } catch (err) { fatal((err && err.message) ? err.message : String(err)); } }

  document.addEventListener('click', function (e) {
    var t = e.target;
    while (t && t !== document && !(t.getAttribute && t.getAttribute('data-act'))) t = t.parentNode;
    if (!t || t === document) return;
    var fn = ACT[t.getAttribute('data-act')];
    if (fn) guard(function () { fn(t, e); });
  }, false);
  document.addEventListener('input', function (e) {
    var t = e.target, i = t.getAttribute && t.getAttribute('data-name');
    if (i !== null && i !== undefined) S.names[+i] = t.value;
  }, false);
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.getAttribute && t.getAttribute('data-rule')) guard(function () { ruleChange(t); });
  }, false);
  window.addEventListener('error', function (ev) { fatal(ev && ev.message ? ev.message : 'erreur inconnue'); });

  /* ---------- démarrage ---------- */
  function validGame(g) {
    if (!g || typeof g !== 'object' || !Array.isArray(g.names) || g.names.length < 2 || g.names.length > 5) return false;
    if (!Array.isArray(g.sc) || g.sc.length !== g.names.length) return false;
    var p, i, v;
    for (p = 0; p < g.sc.length; p++) {
      if (!g.sc[p] || typeof g.sc[p] !== 'object') return false;
      for (i = 0; i < CATS.length; i++) {
        v = g.sc[p][CATS[i].k];
        if (v !== null && typeof v !== 'number') return false;
      }
    }
    if (typeof g.cur !== 'number' || g.cur < 0 || g.cur >= g.names.length) return false;
    return true;
  }
  function init() {
    var u = sget(KEY_U);
    if (u && Array.isArray(u.names) && u.names.length >= 2 && u.names.length <= 5) {
      S.names = u.names.map(String); S.auto = !!u.auto;
    }
    var g = sget(KEY_G);
    if (validGame(g)) {
      var n = g.names.length, i;
      g.R = Y.normRules(g.R);
      if (!Array.isArray(g.hist)) g.hist = [];
      if (!Array.isArray(g.yb)) g.yb = [];
      if (!Array.isArray(g.rk)) g.rk = [];
      if (!Array.isArray(g.ar)) g.ar = [];
      for (i = 0; i < n; i++) {
        if (typeof g.yb[i] !== 'number') g.yb[i] = 0;
        if (typeof g.rk[i] !== 'number') g.rk[i] = 1;
        if (typeof g.ar[i] !== 'number') g.ar[i] = 0;
      }
      if (!Array.isArray(g.dice) || g.dice.length !== 5) Y.newDice(g);
      if (!Array.isArray(g.keep) || g.keep.length !== 5) g.keep = [false, false, false, false, false];
      if (typeof g.thr !== 'number') g.thr = 0;
      g.auto = !!g.auto;
      S.G = g;
      if (Y.done(g)) renderEnd(false); else renderGame();
    } else {
      sdel(KEY_G);
      renderSetup();
    }
  }
  try { init(); }
  catch (err) { sdel(KEY_G); S.G = null; try { renderSetup(); } catch (e2) {} fatal(err && err.message ? err.message : String(err)); }

  window.__yams = { S: S, ACT: ACT };   // utilisé uniquement par les tests
})();
