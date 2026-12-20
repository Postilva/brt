// «Come ci arrivo?»: da un punto qualsiasi di Taranto a un altro, a piedi fino al BRT e poi con le linee e le fermate rilevate da Postilva.
// Simulazione su una ricostruzione non ufficiale: niente orari, il servizio non è partito. Nata da un commento di un lettore (20/12/2026),
// rifatta con le indicazioni di Antonio (20/12/2026): qualsiasi punto, ricerca di strade, civici e luoghi, posizione, Rossa ai Tamburi, niente cambi inutili.
// Usa le variabili della pagina: D (fermate e tracciati), map, el, esc, apri, largo, allarga. Strade e luoghi (cerca.json, da OpenStreetMap) si caricano al primo uso.
(function () {
  'use strict';
  var KX = 111320 * Math.cos(40.46 * Math.PI / 180), KY = 110574;
  // Ipotesi nostre, dichiarate nella pagina: m/min a piedi e in bus, attesa a ogni salita, sovrapprezzo di un cambio, sosta a ogni fermata, strade non dritte.
  var PIEDI = 75, BUS = 300, SALITA = 8, CAMBIA = 7, SOSTA = .5, DEVIA = 1.3, CAMBIO_A_PIEDI = 400, LONTANO = 1500;
  var KEYS = ['RA', 'RR', 'BA', 'BR'];
  function xy(p) { return [p[1] * KX, p[0] * KY]; }
  function dist(a, b) { var A = xy(a), B = xy(b); return Math.hypot(A[0] - B[0], A[1] - B[1]); }
  function piedi(m) { return m * DEVIA / PIEDI; }

  // ---------- la rete: ogni linea e senso, fermate in ordine lungo il tracciato ----------
  function unisci(parti) {
    var p = parti.map(function (x) { return x.slice(); }), out = [];
    while (p.length) {
      var c = p.shift(), ok = true;
      while (ok) {
        ok = false;
        for (var i = 0; i < p.length; i++) {
          if (dist(c[c.length - 1], p[i][0]) < 8) { c = c.concat(p[i].slice(1)); p.splice(i, 1); ok = true; break; }
          if (dist(p[i][p[i].length - 1], c[0]) < 8) { c = p[i].concat(c.slice(1)); p.splice(i, 1); ok = true; break; }
        }
      }
      out.push(c);
    }
    return out;
  }
  function cumula(path) { var c = [0]; for (var i = 1; i < path.length; i++) c.push(c[i - 1] + dist(path[i - 1], path[i])); return c; }
  function proietta(path, cum, p) {
    var P = xy(p), best = [1e9, 0];
    for (var i = 0; i < path.length - 1; i++) {
      var A = xy(path[i]), B = xy(path[i + 1]), dx = B[0] - A[0], dy = B[1] - A[1], L = dx * dx + dy * dy;
      var t = L ? Math.max(0, Math.min(1, ((P[0] - A[0]) * dx + (P[1] - A[1]) * dy) / L)) : 0;
      var d = Math.hypot(P[0] - A[0] - t * dx, P[1] - A[1] - t * dy);
      if (d < best[0]) best = [d, cum[i] + t * (cum[i + 1] - cum[i])];
    }
    return best;
  }
  function pezzo(path, cum, o1, o2) {
    function punto(o) { for (var k = 0; k < cum.length - 1; k++) if (cum[k + 1] >= o) { var t = (o - cum[k]) / ((cum[k + 1] - cum[k]) || 1); return [path[k][0] + t * (path[k + 1][0] - path[k][0]), path[k][1] + t * (path[k + 1][1] - path[k][1])]; } return path[path.length - 1]; }
    var out = [punto(o1)]; for (var i = 0; i < cum.length; i++) if (cum[i] > o1 && cum[i] < o2) out.push(path[i]); out.push(punto(o2));
    return out;
  }
  var R = null;
  function rete() {
    if (R) return R;
    R = { archi: {}, bus: {}, pezzi: {} };
    KEYS.forEach(function (k) {
      var parti = unisci((D[k] || []).concat(D[k + 's'] || [])), cums = parti.map(cumula), nodi = parti.map(function () { return []; });
      var lin = k[0], v = k[1];
      Object.keys(D.f).forEach(function (id) {
        var f = D.f[id], sensi = lin === 'R' ? f.vr : f.vb; if (!sensi || sensi.indexOf(v) < 0) return;
        var b = null; parti.forEach(function (p, i) { var x = proietta(p, cums[i], f.p); if (!b || x[0] < b[0]) b = [x[0], x[1], i]; });
        if (b[0] < 150) nodi[b[2]].push({ id: k + ':' + id, f: id, o: b[1] });
      });
      parti.forEach(function (q, j) { [0, q.length - 1].forEach(function (e) { // rami (Salinella, via Lisippo): un capo che cade a metà di un altro pezzo
        parti.forEach(function (p, i) { if (i === j) return; var x = proietta(p, cums[i], q[e]); if (x[0] < 15) { var n = k + ':j' + j + e; nodi[i].push({ id: n, o: x[1] }); nodi[j].push({ id: n, o: e ? cums[j][cums[j].length - 1] : 0 }); } });
      }); });
      parti.forEach(function (p, i) {
        R.pezzi[k + i] = { path: p, cum: cums[i] };
        var n = nodi[i].sort(function (a, b) { return a.o - b.o; });
        n.forEach(function (x) { if (x.f) R.bus[x.id] = { f: x.f, k: k }; });
        for (var a = 0; a < n.length - 1; a++) {
          if (n[a].id === n[a + 1].id) continue; var m = n[a + 1].o - n[a].o;
          // ai Tamburi la Blu gira per le strade interne: la contiamo più lenta della Rossa (Antonio, 20/12/2026)
          var tam = lin === 'B' && [n[a], n[a + 1]].some(function (x) { return x.f && /^Tamburi/.test(D.f[x.f].q); }) && [n[a], n[a + 1]].every(function (x) { return !x.f || /^Tamburi/.test(D.f[x.f].q); });
          // a parità di strada la Rossa prima della Blu (Antonio: «ai Tamburi sempre meglio la Rossa, è più veloce»)
          (R.archi[n[a].id] = R.archi[n[a].id] || []).push({ a: n[a + 1].id, c: m / BUS * (tam ? 1.6 : 1) + (n[a + 1].f ? SOSTA : 0) + (lin === 'B' ? .02 : 0), m: m, k: k, pz: k + i, o1: n[a].o, o2: n[a + 1].o });
        }
      });
    });
    return R;
  }
  function corsa(k, da, a) { // strada fatta sulla linea k fra due fermate, se la linea le serve in quest'ordine
    var r = rete(), s = k + ':' + da, t = k + ':' + a, coda = [[s, 0, 0]], visti = {};
    if (!r.bus[s] || !r.bus[t]) return null;
    while (coda.length) { var x = coda.shift(); if (x[0] === t) return { m: x[1], ferm: x[2] }; if (visti[x[0]]) continue; visti[x[0]] = 1; (r.archi[x[0]] || []).forEach(function (ar) { coda.push([ar.a, x[1] + ar.m, x[2] + (r.bus[ar.a] ? 1 : 0)]); }); }
    return null;
  }

  // ---------- il percorso migliore: Dijkstra su piedi + bus ----------
  function cerca(da, a, vietate, conBus) {
    var r = rete(), dc = {}, prima = {}, come = {}, fatto = {}, coda = [], ids = Object.keys(D.f);
    function vicino(punti, p) { var b = [1e9, null]; punti.forEach(function (q) { var d = dist(q, p); if (d < b[0]) b = [d, q]; }); return b; }
    function metti(n, c, p, h) { if (dc[n] === undefined || c < dc[n] - 1e-9) { dc[n] = c; prima[n] = p; come[n] = h; coda.push([c, n]); } }
    metti('O', 0, null, null);
    while (coda.length) {
      var mi = 0; for (var i = 1; i < coda.length; i++) if (coda[i][0] < coda[mi][0]) mi = i;
      var e = coda.splice(mi, 1)[0], n = e[1]; if (fatto[n]) continue; fatto[n] = true; if (n === 'X') break;
      var c = dc[n], id, salite;
      if (n === 'O') {
        if (!conBus) { var dd = Infinity, pp; da.punti.forEach(function (q) { var x = vicino(a.punti, q); if (x[0] < dd) { dd = x[0]; pp = [q, x[1]]; } }); metti('X', c + piedi(dd), 'O', { t: 'piedi', m: dd, da: pp[0], a: pp[1] }); }
        ids.forEach(function (id) { var x = vicino(da.punti, D.f[id].p); metti('Q0:' + id, c + piedi(x[0]), 'O', { t: 'piedi', m: x[0], da: x[1], a: D.f[id].p, f: id }); });
      } else if (/^[PQ]\d:/.test(n)) { // a terra a una fermata: Q = non ancora salito, P = sceso; il numero conta le salite fatte
        id = n.slice(3); salite = +n[1]; var p = D.f[id].p;
        if (n[0] === 'P') { var x = vicino(a.punti, p); metti('X', c + piedi(x[0]), n, { t: 'piedi', m: x[0], da: p, a: x[1] }); }
        if (salite < 3) KEYS.forEach(function (k) { if (r.bus[k + ':' + id] && !(vietate && vietate[k])) metti('S' + (salite + 1) + '|' + k + ':' + id, c + SALITA + (salite ? CAMBIA : 0), n, { t: 'sali', k: k, f: id }); });
        if (n[0] === 'P') ids.forEach(function (j) { if (j === id) return; var d = dist(p, D.f[j].p); if (d <= CAMBIO_A_PIEDI) metti('P' + salite + ':' + j, c + piedi(d), n, { t: 'piedi', m: d, da: p, a: D.f[j].p, f: j, cambio: true }); });
      } else { // sul bus
        var m = n.match(/^S(\d)\|(.*)$/), nb = m ? m[2] : n.replace(/^B\d\|/, ''); salite = m ? +m[1] : +n[1];
        if (!m && r.bus[nb]) metti('P' + salite + ':' + r.bus[nb].f, c, n, { t: 'scendi', f: r.bus[nb].f });
        (r.archi[nb] || []).forEach(function (ar) { metti('B' + salite + '|' + ar.a, c + ar.c + .03 * (3 - salite), n, { t: 'bus', ar: ar }); }); // a parità si cambia alla prima fermata in comune
      }
    }
    if (dc.X === undefined) return null;
    var passi = [], q = 'X'; while (prima[q] !== null && prima[q] !== undefined) { passi.unshift(come[q]); q = prima[q]; }
    return { c: dc.X, tratti: tratti(passi) };
  }
  function tratti(passi) {
    var out = [], bus = null;
    passi.forEach(function (s) {
      if (s.t === 'piedi') { var u = out[out.length - 1]; if (u && u.t === 'piedi') { u.m += s.m; u.a = s.a; u.f = s.f; u.geo.push(s.a); } else out.push({ t: 'piedi', m: s.m, da: s.da, a: s.a, f: s.f, geo: [s.da, s.a] }); }
      else if (s.t === 'sali') { bus = { t: 'bus', k: s.k, da: s.f, ferm: 0, m: 0, geo: [] }; out.push(bus); }
      else if (s.t === 'bus') { bus.m += s.ar.m; if (R.bus[s.ar.a]) bus.ferm++; var pz = R.pezzi[s.ar.pz]; bus.geo = bus.geo.concat(pezzo(pz.path, pz.cum, s.ar.o1, s.ar.o2)); }
      else if (s.t === 'scendi') { bus.a = s.f; }
    });
    out.forEach(function (t) { if (t.t !== 'bus') return; var k2 = (t.k[0] === 'R' ? 'B' : 'R') + t.k[1]; t.altra = corsa(k2, t.da, t.a); t.k2 = k2; }); // anche l'altra linea va bene?
    return out.filter(function (t) { return t.t === 'bus' || t.m > 15; });
  }
  function firma(o) { return o.tratti.map(function (t) { return t.t === 'bus' ? (insieme(t) ? 'RB' + t.k[1] : t.k) + t.da + '-' + t.a : ''; }).join('|'); }
  function opzioni(da, a) {
    var tutte = [], viste = {};
    function prova(v) { var o = cerca(da, a, v, true); if (!o || viste[firma(o)]) return o; viste[firma(o)] = 1; tutte.push(o); return o; }
    var b = prova(null);
    if (b) b.tratti.forEach(function (t) { if (t.t !== 'bus') return; var v = {}; v[t.k] = 1; var o = prova(v); if (o) o.tratti.forEach(function (u) { if (u.t === 'bus' && u.k !== t.k) { var w = {}; w[t.k] = 1; w[u.k] = 1; prova(w); } }); });
    var aPiedi = cerca(da, a, { RA: 1, RR: 1, BA: 1, BR: 1 });
    tutte.sort(function (x, y) { return x.c - y.c; });
    function camm(o) { return o.tratti.reduce(function (s, t) { return s + (t.t === 'piedi' ? t.m : 0); }, 0); }
    tutte = tutte.filter(function (o, i) { return i === 0 || (o.c <= tutte[0].c * 1.3 + 3 && camm(o) <= camm(tutte[0]) + 400 && (!aPiedi || o.c < aPiedi.c)); }).slice(0, 3); // alternative solo se sensate
    return { bus: tutte, piedi: aPiedi };
  }

  // ---------- strade, civici, luoghi, fermate ----------
  var CENTRO = [40.4705, 17.2425], VIE = null, LUO = null, PUNTI = null, caricando = null;
  function dec(a, i) { return [(a[i] + 4000000) / 1e5, (a[i + 1] + 1700000) / 1e5]; }
  function carica() {
    if (VIE || caricando) return caricando;
    caricando = fetch('cerca.json?v=20261220b').then(function (r) { return r.json(); }).then(function (j) {
      PUNTI = [];
      VIE = j.v.map(function (v) { var p = []; for (var i = 0; i < v[1].length; i += 2) { var q = dec(v[1], i); p.push(q); PUNTI.push([q, v[0], v[2]]); } return { n: v[0], z: v[2], punti: p, civ: (v[3] || []).map(function (c) { return { n: c[0], p: dec(c, 1) }; }), w: parole(v[0]) }; });
      LUO = j.l.map(function (l) { return { n: l[0], et: l[1], p: dec(l, 2), z: l[4], w: parole(l[0]), we: parole(l[1] + ' ' + l[4]) }; });
    }).catch(function () { VIE = []; LUO = []; PUNTI = []; });
    return caricando;
  }
  function norma(t) { return String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`]/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  var ABBR = { v: 'via', vle: 'viale', cso: 'corso', pza: 'piazza', pzza: 'piazza', p: 'piazza', ple: 'piazzale', lgo: 'largo', s: 'san', ss: 'santissimi', sta: 'santa', sto: 'santo', ist: 'istituto', osp: 'ospedale' };
  var VUOTE = { via: 1, viale: 1, corso: 1, piazza: 1, piazzale: 1, vico: 1, vicolo: 1, largo: 1, lungomare: 1, strada: 1, scesa: 1, passeggiata: 1, circonvallazione: 1, contrada: 1, traversa: 1, di: 1, del: 1, della: 1, dello: 1, dei: 1, degli: 1, delle: 1, d: 1, da: 1, e: 1, la: 1, il: 1, lo: 1, a: 1, al: 1, alla: 1, l: 1, n: 1 };
  var TIPI = { via: 1, viale: 1, corso: 1, piazza: 1, piazzale: 1, vico: 1, vicolo: 1, largo: 1, lungomare: 1, strada: 1, scesa: 1, passeggiata: 1, circonvallazione: 1, contrada: 1 };
  function parole(t) { return norma(t).split(' ').filter(function (x) { return x && !VUOTE[x]; }); }
  function domanda(testo) { // parole cercate e numero civico
    var t = norma(testo).replace(/\b(v le|c so|p za|p zza|p le)\b/g, function (x) { return x.replace(' ', ''); });
    var civ = null, m = t.match(/(?:^|\s)(\d+[a-z]?)\s*$/) || t.match(/(?:^|\s)(\d+[a-z]?)\s*,/);
    if (m && !/(maggio|novembre|settembre|aprile|giugno|marzo|luglio|agosto|ottobre|dicembre|gennaio|febbraio)/.test(t)) { civ = m[1]; t = t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length); }
    var tutte = t.split(' ').filter(Boolean).map(function (x) { return ABBR[x] || x; }), w = tutte.filter(function (x) { return !VUOTE[x]; });
    return { w: w, civ: civ, tipo: TIPI[tutte[0]] ? tutte[0] : null };
  }
  function lev1(a, b) { // al massimo un errore di battitura
    if (Math.abs(a.length - b.length) > 1) return false; var i = 0, j = 0, e = 0;
    while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++e > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
    return e + (a.length - i) + (b.length - j) <= 1;
  }
  function punteggio(q, w, extra) { // 0 = non va; più alto = meglio
    var tot = 0, usate = {};
    for (var i = 0; i < q.length; i++) {
      var p = q[i], best = 0, bj = -1, ultima = i === q.length - 1;
      w.forEach(function (x, j) { if (usate[j]) return; var s = x === p ? 3 : x.indexOf(p) === 0 ? (ultima || p.length > 3 ? 2 : 1.2) : p.length >= 5 && (lev1(p, x) || lev1(p, x.slice(0, p.length))) ? 1 : 0; if (s > best) { best = s; bj = j; } });
      if (!best && extra) extra.forEach(function (x) { if (!best && (x === p || (p.length > 2 && x.indexOf(p) === 0))) best = .8; });
      if (!best) return 0; if (bj >= 0) usate[bj] = 1; tot += best;
    }
    return tot + (w.length && q[0] && w[0].indexOf(q[0]) === 0 ? 1 : 0) - w.length * .05;
  }
  function nomeF(id) { var f = D.f[id]; return f.s + (f.t === 'capolinea' ? ' (capolinea)' : f.t ? ' ' + f.t : ''); }
  function lineeF(id) { var l = D.f[id].l; return l === 'RB' ? 'Rossa e Blu' : l === 'R' ? 'Rossa' : 'Blu'; }
  function trova(testo) {
    var q = domanda(testo), out = []; if (!q.w.length || q.w.join('').length < 2) return [];
    (VIE || []).forEach(function (v) {
      var s = punteggio(q.w, v.w, null); if (!s) return;
      if (q.tipo) s += norma(v.n).split(' ')[0] === q.tipo ? 2 : -.5; // «corso Italia» prima di «piazza Italia»
      s += Math.min(v.punti.length, 60) / 120 - dist(v.punti[v.punti.length >> 1], CENTRO) / 20000; // a parità, le strade più lunghe e più vicine al centro
      var c = q.civ && v.civ.filter(function (x) { return norma(x.n) === q.civ; })[0];
      if (c) out.push({ tipo: 'civico', n: v.n + ' ' + c.n, sub: 'Numero civico · ' + v.z, punti: [c.p], s: s + 1.5 });
      else out.push({ tipo: 'via', n: v.n, sub: (q.civ ? 'Strada (il civico ' + q.civ + ' non è sulla mappa)' : 'Strada') + ' · ' + v.z, punti: v.punti, civMancante: q.civ, s: s + .3 });
    });
    (LUO || []).forEach(function (l) { var s = punteggio(q.w, l.w, l.we); if (s && q.tipo) s -= .8; if (s && q.w.some(function (p) { return l.we.indexOf(p) >= 0; })) s += 1; if (s) s -= dist(l.p, CENTRO) / 20000; if (s) out.push({ tipo: 'luogo', n: l.n, sub: l.et.charAt(0).toUpperCase() + l.et.slice(1) + ' · ' + l.z, punti: [l.p], s: s + (l.et === 'quartiere' ? .5 : 0) }); });
    var gia = {}; Object.keys(D.f).forEach(function (id) {
      var f = D.f[id], s = punteggio(q.w, parole(nomeF(id)), parole(f.q + ' fermata brt')); if (!s) return; var t = norma(nomeF(id));
      if (gia[t]) { gia[t].punti.push(f.p); return; }
      out.push(gia[t] = { tipo: 'fermata', n: nomeF(id), sub: 'Fermata BRT · ' + lineeF(id) + ' · ' + f.q, punti: [f.p], s: s - .2 });
    });
    var visti = {}; return out.sort(function (a, b) { return b.s - a.s || a.n.length - b.n.length; }).filter(function (x) { var k = norma(x.n + x.sub); if (visti[k]) return false; return (visti[k] = 1); }).slice(0, 8);
  }
  function vicinoA(p) { // nome della strada più vicina a un punto
    var b = null, bd = 1e9; (PUNTI || []).forEach(function (x) { var d = dist(x[0], p); if (d < bd) { bd = d; b = x; } });
    return b && bd < 250 ? { n: b[1], z: b[2] } : null;
  }
  function punto(p, come) {
    var v = vicinoA(p); return { tipo: 'punto', n: (come ? come + ' · ' : '') + (v ? 'vicino a ' + v.n : 'punto sulla mappa'), sub: v ? v.z : '', punti: [p] };
  }

  // ---------- interfaccia ----------
  var css = '' +
    // il pulsante come «Tutte le fermate» (Antonio, 20/12/2026)
    '#perc-apri{position:absolute;z-index:900;left:10px;bottom:calc(72px + env(safe-area-inset-bottom,0px));display:flex;align-items:center;gap:9px;min-height:44px;height:44px;padding:0 14px 0 12px;border:0;border-radius:999px;background:rgba(11,11,12,.94);color:var(--ink);box-shadow:0 0 0 1px var(--line),0 8px 24px rgba(0,0,0,.5);text-align:left;cursor:pointer;font-family:var(--testo);transition:opacity .25s,transform .2s}' +
    '#perc-apri:hover{box-shadow:0 0 0 1px var(--ink-2),0 8px 24px rgba(0,0,0,.5)}#perc-apri svg{flex:none}#perc-apri b{display:block;font:600 14.5px/1 var(--testo);white-space:nowrap}#perc-apri .fr{font-size:18px;line-height:1;color:var(--rosso-vivo);margin-left:2px}' +
    '#perc-apri.via{opacity:0;transform:translateY(10px);pointer-events:none}#perc-apri.velato{opacity:.3}@media (max-width:350px){#perc-apri{padding:0 10px;gap:7px}#perc-apri .fr{display:none}}' +
    '#perc{position:fixed;z-index:2600;left:0;right:0;top:var(--bh);max-height:min(calc(100% - var(--bh)),70vh);display:flex;flex-direction:column;background:var(--bg);color:var(--ink);box-shadow:0 1px 0 var(--line),0 14px 30px rgba(0,0,0,.55);font-family:var(--testo)}' +
    '#perc[hidden],#perc-tocca[hidden]{display:none}#perc .pt{display:flex;align-items:center;justify-content:space-between;padding:10px 12px 2px 14px}#perc .pt b{font:400 21px/1.1 var(--titoli)}' +
    '#perc .x{width:40px;height:40px;border:0;border-radius:50%;background:var(--surface-2);color:var(--ink);font-size:22px;cursor:pointer}' +
    '#perc form{display:grid;grid-template-columns:1fr 44px;gap:6px 8px;padding:4px 12px 10px 14px}' +
    '#perc .cmp{position:relative}#perc label{display:block;font:500 11px/1 var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--ink-2);margin:4px 0}' +
    '#perc input{box-sizing:border-box;width:100%;height:42px;padding:0 38px 0 12px;border:0;border-radius:10px;background:var(--surface-2);color:var(--ink);font:16px var(--testo);box-shadow:0 0 0 1px var(--line);text-overflow:ellipsis}#perc input:focus{outline:0;box-shadow:0 0 0 2px var(--blu-chiaro)}' +
    '#perc .canc{position:absolute;right:3px;bottom:3px;width:36px;height:36px;border:0;border-radius:8px;background:transparent;color:var(--ink-2);cursor:pointer;font-size:19px}#perc .canc[hidden]{display:none}' +
    '#perc .scambia{grid-column:2;grid-row:1/span 2;align-self:center;width:40px;height:40px;border:0;border-radius:50%;background:var(--surface-2);color:var(--ink);font-size:19px;cursor:pointer}' +
    '#perc .sug{position:absolute;z-index:5;left:0;right:-52px;top:100%;margin:4px 0 0;padding:4px;list-style:none;background:var(--surface);border-radius:12px;box-shadow:0 0 0 1px var(--line),0 12px 28px rgba(0,0,0,.6);max-height:52vh;overflow:auto}' +
    '#perc .sug li{display:flex;gap:10px;align-items:center;padding:8px 10px;border-radius:8px;cursor:pointer;font-size:15px;line-height:1.25}#perc .sug li:hover,#perc .sug li.su{background:var(--surface-2)}#perc .sug li.info{cursor:default;color:var(--ink-2);font-size:13.5px}#perc .sug li.info:hover{background:none}' +
    '#perc .sug .ic{flex:none;width:28px;height:28px;border-radius:50%;background:var(--surface-2);display:flex;align-items:center;justify-content:center;font-size:14px;color:var(--ink-2)}#perc .sug li.su .ic,#perc .sug li:hover .ic{background:var(--bg)}#perc .sug .ic.speciale{color:var(--blu-chiaro)}' +
    '#perc .sug small{display:block;color:var(--ink-2);font-size:12.5px;margin-top:1px}' +
    '#perc .ris{overflow:auto;padding:0 14px 16px;border-top:1px solid var(--line)}#perc .ris:empty{display:none}' +
    '#perc .op{margin:12px 0 0;padding:10px 12px;border-radius:12px;background:var(--surface);box-shadow:0 0 0 1px var(--line);cursor:pointer}#perc .op.on{box-shadow:0 0 0 2px var(--ink-2)}' +
    '#perc .op h3{margin:0 0 6px;font:600 14px/1.3 var(--testo);color:var(--ink-2)}#perc .op h3 b{color:var(--ink)}' +
    '#perc ol{margin:0;padding:0;list-style:none}#perc ol li{position:relative;padding:5px 0 5px 26px;font-size:14.5px;line-height:1.35}#perc ol li:before{content:"";position:absolute;left:7px;top:7px;bottom:-7px;border-left:2px dotted var(--ink-2)}#perc ol li:last-child:before{display:none}' +
    '#perc ol li i{position:absolute;left:1px;top:7px;width:14px;height:14px;border-radius:50%;background:var(--bg);box-shadow:inset 0 0 0 2px var(--ink-2)}#perc ol li.R i{background:#CC1417;box-shadow:none}#perc ol li.B i{background:var(--blu-chiaro);box-shadow:none}#perc ol li.RB i{background:linear-gradient(90deg,#CC1417 50%,#8ea0e6 50%);box-shadow:none}' +
    '#perc ol li.R:before{border-left:3px solid #CC1417}#perc ol li.B:before,#perc ol li.RB:before{border-left:3px solid var(--blu-chiaro)}#perc ol small{display:block;color:var(--ink-2);font-size:12.5px}' +
    '#perc .perc-f{display:inline;text-align:left;color:var(--ink);text-decoration:underline;text-decoration-color:var(--ink-2);text-underline-offset:2px;cursor:pointer;background:none;border:0;padding:0;font:inherit}' +
    '#perc .nota{margin:12px 0 0;font-size:12.5px;line-height:1.45;color:var(--ink-2)}#perc .nota b{color:var(--ink)}#perc .vuoto{margin:14px 0 0;font-size:14.5px;color:var(--ink-2)}#perc .vuoto b{color:var(--ink)}' +
    '#perc-tocca{position:fixed;z-index:2650;left:50%;top:calc(var(--bh) + 12px);transform:translateX(-50%);display:flex;align-items:center;gap:12px;padding:8px 8px 8px 16px;border-radius:999px;background:rgba(11,11,12,.96);color:var(--ink);box-shadow:0 0 0 1px var(--line),0 8px 24px rgba(0,0,0,.5);font:600 14.5px/1.2 var(--testo);white-space:nowrap}#perc-tocca button{border:0;border-radius:999px;background:var(--surface-2);color:var(--ink);font:600 13px var(--testo);padding:8px 12px;cursor:pointer}' +
    '.perc-scegli{font-family:var(--testo);display:flex;flex-direction:column;gap:6px;min-width:150px}.perc-scegli small{color:#52525b;font-size:12px}.perc-scegli button{border:0;border-radius:8px;background:#0b0b0c;color:#f4f4f5;font:600 14px var(--testo);padding:9px 12px;cursor:pointer;text-align:left}' +
    'body.perc-on .scelta,body.perc-on #invito,body.perc-on #cond-M{opacity:0;pointer-events:none}body.perc-scegli #perc{display:none}body.perc-scegli #mappa{cursor:crosshair}' +
    'body.perc-map #mappa .leaflet-overlay-pane path:not(.perc-l){opacity:.22}body.perc-map #mappa .leaflet-marker-pane .leaflet-marker-icon:not(.perc-m){opacity:.45}' +
    '.perc-pin{width:28px;height:28px;margin:-14px 0 0 -14px;border-radius:50%;background:var(--ink);color:var(--bg);font:700 13px/28px var(--mono);text-align:center;box-shadow:0 0 0 3px rgba(11,11,12,.9);cursor:grab}' +
    '@media (max-width:899px){#perc.mini form,#perc.mini .op:not(.on),#perc.mini .op ol,#perc.mini .nota,#perc.mini .vuoto{display:none}#perc.mini .op{margin:0 0 10px}#perc.mini .op h3:after{content:"Tocca per i dettagli";display:block;font:500 11px/1.6 var(--mono);letter-spacing:.06em;text-transform:uppercase;color:var(--ink-2)}#perc .op h3 .mappa-v{float:right;font:500 11px/1.9 var(--mono);letter-spacing:.06em;text-transform:uppercase;color:var(--blu-chiaro)}#perc.mini .op h3 .mappa-v{display:none}}' +
    '@media (min-width:900px){#perc{right:auto;left:12px;top:calc(var(--bh) + 12px);width:390px;max-height:calc(100% - var(--bh) - 24px);border-radius:16px}#perc-apri{left:24px;bottom:78px}#perc .op h3 .mappa-v{display:none}#perc .sug{right:0}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var btn = document.createElement('button'); btn.type = 'button'; btn.id = 'perc-apri'; btn.setAttribute('aria-label', 'Come ci arrivo: cerca un percorso');
  btn.innerHTML = '<svg width="20" height="20" viewBox="0 0 26 26" aria-hidden="true"><circle cx="6" cy="6" r="3" fill="#0b0b0c" stroke="#f4f4f5" stroke-width="2"/><path d="M6 9.5v5a4 4 0 0 0 4 4h6" fill="none" stroke="#8ea0e6" stroke-width="3"/><path d="M16 18.5h3" stroke="#CC1417" stroke-width="3"/><circle cx="20.5" cy="18.5" r="3" fill="#0b0b0c" stroke="#CC1417" stroke-width="2"/></svg><b>Come ci arrivo?</b><span class="fr" aria-hidden="true">→</span>';
  el('cornice').appendChild(btn);
  var P = document.createElement('section'); P.id = 'perc'; P.hidden = true; P.setAttribute('aria-label', 'Come ci arrivo: percorso fra due punti di Taranto');
  function campo(c, t) { return '<div class="cmp"><label for="perc-' + c + '">' + t + '</label><input id="perc-' + c + '" placeholder="Via, civico, luogo o fermata" enterkeyhint="' + (c === 'da' ? 'next' : 'search') + '" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="button" class="canc" data-c="' + c + '" aria-label="Cancella" hidden>×</button><ul class="sug" hidden></ul></div>'; }
  P.innerHTML = '<div class="pt"><b>Come ci arrivo?</b><button type="button" class="x" aria-label="Chiudi">×</button></div>' +
    '<form autocomplete="off" onsubmit="return false">' + campo('da', 'Parto da') + '<button type="button" class="scambia" aria-label="Scambia partenza e arrivo" title="Scambia">⇅</button>' + campo('a', 'Vado a') + '</form><div class="ris" aria-live="polite"></div>';
  document.body.appendChild(P);
  var T = document.createElement('div'); T.id = 'perc-tocca'; T.hidden = true; T.innerHTML = '<span></span><button type="button">Annulla</button>'; document.body.appendChild(T);
  var scelti = { da: null, a: null }, strato = L.layerGroup(), risultato = null, scegliPer = null;

  if (el('invito') && window.MutationObserver) new MutationObserver(function () { if (!P.hidden) return; var i = el('invito'); btn.classList.toggle('via', i.classList.contains('via')); btn.classList.toggle('velato', i.classList.contains('velato')); }).observe(el('invito'), { attributes: true, attributeFilter: ['class'] });

  function apriP(on) { // si apre solo toccando il pulsante (Antonio, 20/12/2026: «non deve essere già aperta»)
    P.hidden = !on; document.body.classList.toggle('perc-on', on); btn.classList.toggle('via', on);
    if (on) { carica(); if (!map.hasLayer(strato)) strato.addTo(map); document.body.classList.toggle('perc-map', strato.getLayers().length > 0); }
    else { map.removeLayer(strato); document.body.classList.remove('perc-map'); P.classList.remove('mini'); scegli(null); map.closePopup(); }
  }
  btn.addEventListener('click', function () { if (typeof pagina === 'function' && pagAtt !== 'M') pagina('M'); if (typeof scelta !== 'undefined' && scelta && typeof chiudi === 'function') chiudi(); apriP(true); });
  P.querySelector('.x').addEventListener('click', function () { apriP(false); });
  P.querySelector('.scambia').addEventListener('click', function () { var t = scelti.da; scelti.da = scelti.a; scelti.a = t; mostraValori(); calcola(); });
  function mostraValori() { ['da', 'a'].forEach(function (c) { el('perc-' + c).value = scelti[c] ? scelti[c].n : ''; P.querySelector('.canc[data-c="' + c + '"]').hidden = !el('perc-' + c).value; }); }
  function imposta(c, v) { scelti[c] = v; mostraValori(); calcola(); }

  // scegliere un punto sulla mappa
  function scegli(c) {
    scegliPer = c; document.body.classList.toggle('perc-scegli', !!c); T.hidden = !c;
    if (c) T.querySelector('span').textContent = c === 'da' ? 'Tocca la mappa dove parti' : 'Tocca la mappa dove vai';
  }
  T.querySelector('button').addEventListener('click', function () { scegli(null); });
  map.on('click', function (e) {
    if (P.hidden && !scegliPer) return;
    var p = [e.latlng.lat, e.latlng.lng];
    carica().then(function () {
      if (scegliPer) { var c = scegliPer; scegli(null); imposta(c, punto(p)); return; }
      var d = document.createElement('div'); d.className = 'perc-scegli';
      var v = vicinoA(p); d.innerHTML = '<small>' + esc(v ? 'Vicino a ' + v.n : 'Punto sulla mappa') + '</small><button type="button" data-c="da">Parto da qui</button><button type="button" data-c="a">Arrivo qui</button>';
      d.addEventListener('click', function (ev) { var b = ev.target.closest('button'); if (!b) return; map.closePopup(); imposta(b.getAttribute('data-c'), punto(p)); });
      L.popup({ closeButton: false, offset: [0, -4] }).setLatLng(e.latlng).setContent(d).openOn(map);
    });
  });

  function posizione(c) {
    if (!navigator.geolocation) { avviso('Il browser non dà la posizione'); return; }
    el('perc-' + c).value = 'Cerco la posizione…';
    navigator.geolocation.getCurrentPosition(function (g) {
      var p = [g.coords.latitude, g.coords.longitude], vic = Object.keys(D.f).reduce(function (m, id) { return Math.min(m, dist(p, D.f[id].p)); }, 1e9);
      if (vic > 15000) { mostraValori(); avviso('Sembri lontano da Taranto: scrivi una strada o tocca la mappa'); return; }
      carica().then(function () { imposta(c, punto(p, 'La mia posizione')); });
    }, function () { mostraValori(); avviso('Posizione non disponibile: scrivi una strada o tocca la mappa'); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  }
  var IC = { via: '↗', civico: '#', luogo: '●', fermata: '▮', pos: '◎', mappa: '✛' };
  ['da', 'a'].forEach(function (c) {
    var inp = el('perc-' + c), ul = inp.parentNode.querySelector('.sug'), canc = inp.parentNode.querySelector('.canc'), voci = [], su = -1;
    function riga(v, i) { return '<li data-i="' + i + '"><span class="ic' + (v.speciale ? ' speciale' : '') + '">' + IC[v.tipo] + '</span><span>' + esc(v.n) + (v.sub ? '<small>' + esc(v.sub) + '</small>' : '') + '</span></li>'; }
    function mostra() {
      if (document.activeElement !== inp) { ul.hidden = true; return; }
      var t = inp.value.trim(), spec = [{ tipo: 'pos', n: 'La mia posizione', sub: 'Il telefono ti chiede il permesso', speciale: 1 }, { tipo: 'mappa', n: 'Scegli sulla mappa', sub: 'Tocca il punto preciso', speciale: 1 }];
      if (!t || (scelti[c] && t === scelti[c].n)) { voci = spec; }
      else if (!VIE) { ul.innerHTML = '<li class="info">Carico strade e luoghi…</li>'; ul.hidden = false; carica().then(mostra); return; }
      else { voci = trova(t); if (!voci.length) voci = [{ tipo: 'mappa', n: 'Non l\'abbiamo trovata: scegli sulla mappa', sub: 'Strade e luoghi vengono da OpenStreetMap', speciale: 1 }]; else voci.push(spec[1]); }
      su = -1; ul.innerHTML = voci.map(riga).join(''); ul.hidden = false;
    }
    function prendi(v) {
      ul.hidden = true; inp.blur();
      if (v.tipo === 'pos') return posizione(c);
      if (v.tipo === 'mappa') { mostraValori(); return scegli(c); }
      imposta(c, v);
      if (c === 'da' && !scelti.a) setTimeout(function () { el('perc-a').focus(); }, 30);
    }
    inp.addEventListener('input', function () { canc.hidden = !inp.value; mostra(); });
    inp.addEventListener('focus', function () { if (scelti[c]) inp.select(); mostra(); });
    inp.addEventListener('blur', function () { setTimeout(function () { ul.hidden = true; if (scelti[c] && inp.value !== scelti[c].n && document.activeElement !== inp) mostraValori(); }, 200); });
    inp.addEventListener('keydown', function (e) {
      var li = ul.querySelectorAll('li[data-i]');
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); su = Math.max(0, Math.min(li.length - 1, su + (e.key === 'ArrowDown' ? 1 : -1))); li.forEach(function (x, i) { x.classList.toggle('su', i === su); }); }
      else if (e.key === 'Enter') { e.preventDefault(); var v = voci[su >= 0 ? su : 0]; if (v && inp.value.trim()) prendi(v); }
      else if (e.key === 'Escape') ul.hidden = true;
    });
    ul.addEventListener('mousedown', function (e) { e.preventDefault(); });
    ul.addEventListener('click', function (e) { var li = e.target.closest('li[data-i]'); if (li) prendi(voci[+li.getAttribute('data-i')]); });
    canc.addEventListener('click', function () { scelti[c] = null; inp.value = ''; canc.hidden = true; calcola(); inp.focus(); });
  });
  function avviso(t) { var a = el('avv'); if (!a) return; a.textContent = t; a.hidden = false; clearTimeout(avviso.t); avviso.t = setTimeout(function () { a.hidden = true; }, 2800); }

  // ---------- il racconto del percorso ----------
  function km(m) { return m < 950 ? (Math.round(m / 10) * 10) + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km'; }
  function min(m) { var x = Math.max(1, Math.round(piedi(m))); return x < 60 ? x + ' min' : Math.floor(x / 60) + ' h ' + (x % 60) + ' min'; }
  function fer(id) { return '<button type="button" class="perc-f" data-f="' + id + '">' + esc(nomeF(id)) + '</button>'; }
  function verso(k, a) {
    if (k === 'RA') return 'verso Cimino'; if (k === 'RR') return 'verso Paolo VI'; if (k === 'BR') return 'verso i Tamburi';
    return (D.f[a].da || '').replace('verso Cimino e ', 'verso ') || 'verso Lama';
  }
  // Se fra le due fermate passano tutte e due le linee nello stesso senso, è una sola soluzione: «Rossa o Blu, la prima che passa».
  // Niente confronti in metri: le differenze vengono dal nostro disegno dei tracciati, non da dati veri (Antonio, 20/12/2026: «che senso ha»).
  function insieme(t) { return !!(t.altra && t.altra.ferm <= t.ferm * 2 + 3); }
  function linea(t) {
    var n = t.k[0] === 'R' ? 'Rossa' : 'Blu';
    if (!insieme(t)) return '<b>Linea ' + n + '</b> ' + verso(t.k, t.a);
    var r = t.k[0] === 'R' ? t : { k: t.k2, ferm: t.altra.ferm }, b = t.k[0] === 'B' ? t : { k: t.k2, ferm: t.altra.ferm };
    return '<b>Rossa</b> (' + verso(r.k, t.a) + ') <b>o Blu</b> (' + verso(b.k, t.a) + '), la prima che passa';
  }
  function dettaglio(t) {
    var f = function (x) { return x + ' fermat' + (x === 1 ? 'a' : 'e'); };
    if (!insieme(t)) return f(t.ferm) + ', ' + km(t.m);
    var rf = t.k[0] === 'R' ? t.ferm : t.altra.ferm, bf = t.k[0] === 'B' ? t.ferm : t.altra.ferm;
    return (rf === bf ? f(rf) + ' con tutte e due' : f(rf) + ' con la Rossa, ' + bf + ' con la Blu') + (/^Tamburi/.test(D.f[t.da].q) ? '. Ai Tamburi la Rossa è più diretta: se arrivano insieme, prendi la Rossa' : '');
  }
  function racconta(o, n) {
    var bus = o.tratti.filter(function (t) { return t.t === 'bus'; }), aPiedi = o.tratti.reduce(function (s, t) { return s + (t.t === 'piedi' ? t.m : 0); }, 0);
    var nomi = bus.map(function (t) { return insieme(t) ? 'Rossa o Blu' : t.k[0] === 'R' ? 'Rossa' : 'Blu'; });
    var h = '<div class="op' + (n === 0 ? ' on' : '') + '" data-n="' + n + '"><h3><span class="mappa-v">Mappa ↓</span><b>' + nomi.join(' → ') + '</b> · ' + (bus.length > 1 ? (bus.length - 1) + ' cambio' : 'senza cambi') + ' · a piedi ' + km(aPiedi * DEVIA) + '</h3><ol>';
    o.tratti.forEach(function (t, i) {
      if (t.t === 'piedi') {
        var ultimo = i === o.tratti.length - 1, lungo = t.m * DEVIA > LONTANO;
        var dove = ultimo ? 'fino all\'arrivo' : i === 0 ? 'fino alla fermata ' + fer(t.f) : 'fino alla fermata ' + fer(t.f) + ' per cambiare';
        h += '<li><i></i>A piedi ' + dove + '<small>circa ' + km(t.m * DEVIA) + ', ' + min(t.m) + (lungo ? (ultimo ? ' · il BRT non arriva più vicino' : ' · il BRT non arriva più vicino di così') : '') + '</small></li>';
      } else {
        var aTerra = i === 0 || o.tratti[i - 1].t === 'piedi';
        h += '<li class="' + (insieme(t) ? 'RB' : t.k[0]) + '"><i></i>' + (aTerra ? 'Sali alla fermata ' + fer(t.da) : 'Scendi e cambia: alla stessa fermata, ' + fer(t.da) + ', sali') + ' sulla ' + linea(t) + '<small>' + dettaglio(t) + ' · scendi a ' + fer(t.a) + '</small></li>';
      }
    });
    return h + '</ol></div>';
  }
  function marcatore(p, l, c) {
    var m = L.marker(p, { icon: L.divIcon({ className: 'perc-m', html: '<div class="perc-pin">' + l + '</div>', iconSize: [0, 0] }), draggable: true, zIndexOffset: 3000, keyboard: false, title: 'Trascina per spostare' });
    m.on('dragend', function () { var q = m.getLatLng(); imposta(c, punto([q.lat, q.lng])); });
    return m.addTo(strato);
  }
  function disegna(o) {
    strato.clearLayers(); document.body.classList.toggle('perc-map', !!o && !P.hidden); if (!o) return;
    var tutti = [];
    o.tratti.forEach(function (t) {
      tutti = tutti.concat(t.geo);
      if (t.t === 'piedi') L.polyline(t.geo, { className: 'perc-l', color: '#f4f4f5', weight: 4, opacity: 1, dashArray: '2 8', lineCap: 'round', interactive: false }).addTo(strato);
      else { L.polyline(t.geo, { className: 'perc-l', color: '#f4f4f5', weight: 13, opacity: 1, interactive: false }).addTo(strato); L.polyline(t.geo, { className: 'perc-l', color: t.k[0] === 'R' || insieme(t) ? '#ef3b3d' : '#8ea0e6', weight: 8, opacity: 1, interactive: false }).addTo(strato); if (insieme(t)) L.polyline(t.geo, { className: 'perc-l', color: '#8ea0e6', weight: 8, opacity: 1, dashArray: '10 10', lineCap: 'butt', interactive: false }).addTo(strato); }
    });
    marcatore(o.tratti[0].geo[0], 'A', 'da'); marcatore(o.tratti[o.tratti.length - 1].geo.slice(-1)[0], 'B', 'a');
    var r = P.getBoundingClientRect(), top = el('mappa').getBoundingClientRect().top;
    if (!largo.matches && innerHeight - r.bottom < 260) return; // da telefono, con il pannello lungo si inquadra quando si tocca «Mappa ↓»
    var pad = largo.matches ? { tl: [r.right + 30, 40], br: [70, 40] } : { tl: [30, r.bottom - top + 20], br: [30, 30] };
    if (typeof allarga === 'function') allarga();
    map.fitBounds(L.latLngBounds(tutti), { paddingTopLeft: pad.tl, paddingBottomRight: pad.br, maxZoom: 16.5 });
  }
  function calcola() {
    var ris = P.querySelector('.ris'); P.classList.remove('mini');
    if (!scelti.da || !scelti.a) { ris.innerHTML = ''; disegna(null); return; }
    var x = opzioni(scelti.da, scelti.a), h = '';
    risultato = x.bus.slice();
    var pm = x.piedi ? x.piedi.tratti.reduce(function (s, t) { return s + t.m; }, 0) : 0;
    var piediMeglio = x.piedi && (!x.bus.length || x.piedi.c <= x.bus[0].c);
    if (pm < 60) h += '<p class="vuoto">Partenza e arrivo sono praticamente nello stesso punto.</p>';
    else if (piediMeglio) h += '<p class="vuoto"><b>Qui conviene andare a piedi</b>: circa ' + km(pm * DEVIA) + ', ' + min(pm) + '. Con il BRT:</p>';
    var civ = ['da', 'a'].filter(function (c) { return scelti[c].civMancante; }), vie = ['da', 'a'].filter(function (c) { return scelti[c].tipo === 'via' && !scelti[c].civMancante && scelti[c].punti.length > 5; });
    if (civ.length) h += '<p class="nota">Il numero civico ' + civ.map(function (c) { return scelti[c].civMancante; }).join(' e ') + ' non è sulla nostra mappa: partiamo dal punto più comodo della strada. Per essere precisi tocca la mappa nel punto giusto, o trascina A e B.</p>';
    else if (vie.length) h += '<p class="nota">' + vie.map(function (c) { return esc(scelti[c].n); }).join(' e ') + (vie.length > 1 ? ' sono lunghe' : ' è lunga') + ': prendiamo il punto più comodo. Se sei altrove, scrivi il civico, tocca la mappa o trascina ' + vie.map(function (c) { return c === 'da' ? 'A' : 'B'; }).join(' e ') + '.</p>';
    if (pm >= 60) x.bus.forEach(function (o, n) { h += racconta(o, n); });
    if (!piediMeglio && x.piedi && pm >= 60) h += '<p class="nota">Tutto a piedi: circa ' + km(pm * DEVIA) + ', ' + min(pm) + '.</p>';
    h += '<p class="nota"><b>È una simulazione</b> sulle fermate rilevate da Postilva, non un servizio del Comune né del gestore: il BRT non è ancora partito e orari e frequenze non sono pubblicati, quindi non diamo i tempi del bus. Per scegliere contiamo il bus a circa 18 km/h, 8 minuti di attesa a ogni salita e qualche minuto in più per ogni cambio: sono ipotesi nostre. A piedi: linea d\'aria più un terzo, a passo normale. Ai Tamburi la Blu gira per le strade interne: lì la contiamo più lenta della Rossa. Quale capolinea dei Tamburi serva Lama e quale la Salinella non lo sappiamo. Tocca la mappa per scegliere un punto preciso, o trascina A e B.</p>';
    ris.innerHTML = h; ris.scrollTop = 0;
    disegna(pm < 60 ? null : x.bus[0] || x.piedi);
  }
  P.querySelector('.ris').addEventListener('click', function (e) {
    var b = e.target.closest('.perc-f'); if (b) { e.stopPropagation(); var id = b.getAttribute('data-f'); if (!largo.matches) P.classList.add('mini'); apri(id, true); return; }
    var op = e.target.closest('.op'); if (!op || !risultato) return;
    if (!largo.matches && (P.classList.contains('mini') || op.classList.contains('on'))) { P.classList.toggle('mini'); disegna(risultato[+op.getAttribute('data-n')]); return; }
    P.querySelectorAll('.op').forEach(function (x) { x.classList.toggle('on', x === op); }); disegna(risultato[+op.getAttribute('data-n')]);
  });
  window.percorsoProva = function (a, b) { return carica().then(function () { var A = typeof a === 'string' ? trova(a)[0] : punto(a), B = typeof b === 'string' ? trova(b)[0] : punto(b); return { da: A && A.n, a: B && B.n, x: A && B && opzioni(A, B) }; }); }; // per le prove
  window.percorsoTrova = function (t) { return carica().then(function () { return trova(t).map(function (v) { return v.n + ' | ' + v.sub; }); }); };
})();
