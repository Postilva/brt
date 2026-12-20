// «Come ci arrivo?»: da una strada (o fermata, o dalla propria posizione) a un'altra, con le linee e le fermate rilevate da Postilva.
// Simulazione su una ricostruzione non ufficiale: niente orari, il servizio non è partito. Richiesta da un commento di un lettore (20/12/2026).
// Usa le variabili della pagina: D (fermate e tracciati), map, el, esc, apri, largo. Le strade (vie.json, da OpenStreetMap) si caricano solo al primo uso.
(function () {
  'use strict';
  var KX = 111320 * Math.cos(40.46 * Math.PI / 180), KY = 110574;
  var PIEDI = 75, BUS = 300, SALITA = 8, SOSTA = .5, DEVIA = 1.3, MAXP = 2000, CAMBIO = 500; // m/min a piedi e in bus; minuti di attesa per salita; sosta per fermata; strade non dritte; metri massimi a piedi
  var NOMI = { RA: 'Linea Rossa', RR: 'Linea Rossa', BA: 'Linea Blu', BR: 'Linea Blu' };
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
    var P = xy(p), best = [1e9, 0, 0];
    for (var i = 0; i < path.length - 1; i++) {
      var A = xy(path[i]), B = xy(path[i + 1]), dx = B[0] - A[0], dy = B[1] - A[1], L = dx * dx + dy * dy;
      var t = L ? Math.max(0, Math.min(1, ((P[0] - A[0]) * dx + (P[1] - A[1]) * dy) / L)) : 0;
      var d = Math.hypot(P[0] - A[0] - t * dx, P[1] - A[1] - t * dy);
      if (d < best[0]) best = [d, cum[i] + t * (cum[i + 1] - cum[i]), i];
    }
    return best;
  }
  function pezzo(path, cum, o1, o2) { // il tracciato fra due distanze dall'inizio
    var out = [], i;
    function punto(o) { for (var k = 0; k < cum.length - 1; k++) if (cum[k + 1] >= o) { var t = (o - cum[k]) / ((cum[k + 1] - cum[k]) || 1); return [path[k][0] + t * (path[k + 1][0] - path[k][0]), path[k][1] + t * (path[k + 1][1] - path[k][1])]; } return path[path.length - 1]; }
    out.push(punto(o1)); for (i = 0; i < cum.length; i++) if (cum[i] > o1 && cum[i] < o2) out.push(path[i]); out.push(punto(o2));
    return out;
  }
  var R = null;
  function rete() {
    if (R) return R;
    R = { archi: {}, bus: {}, pezzi: {} };
    ['RA', 'RR', 'BA', 'BR'].forEach(function (k) {
      var parti = unisci((D[k] || []).concat(D[k + 's'] || [])), cums = parti.map(cumula), nodi = parti.map(function () { return []; });
      var lin = k[0], v = k[1];
      Object.keys(D.f).forEach(function (id) { // ogni fermata sul pezzo di tracciato più vicino
        var f = D.f[id], sensi = lin === 'R' ? f.vr : f.vb; if (!sensi || sensi.indexOf(v) < 0) return;
        var b = null; parti.forEach(function (p, i) { var x = proietta(p, cums[i], f.p); if (!b || x[0] < b[0]) b = [x[0], x[1], i]; });
        if (b[0] < 150) nodi[b[2]].push({ id: k + ':' + id, f: id, o: b[1] });
      });
      parti.forEach(function (q, j) { [0, q.length - 1].forEach(function (e) { // rami: un capo che cade a metà di un altro pezzo
        parti.forEach(function (p, i) { if (i === j) return; var x = proietta(p, cums[i], q[e]); if (x[0] < 15) { var n = k + ':j' + j + e; nodi[i].push({ id: n, o: x[1] }); nodi[j].push({ id: n, o: e ? cums[j][cums[j].length - 1] : 0 }); } });
      }); });
      parti.forEach(function (p, i) {
        R.pezzi[k + i] = { path: p, cum: cums[i] };
        var n = nodi[i].sort(function (a, b) { return a.o - b.o; });
        n.forEach(function (x) { if (x.f) R.bus[x.id] = { f: x.f, k: k }; });
        for (var a = 0; a < n.length - 1; a++) {
          var m = n[a + 1].o - n[a].o; if (n[a].id === n[a + 1].id) continue;
          (R.archi[n[a].id] = R.archi[n[a].id] || []).push({ a: n[a + 1].id, c: m / BUS + (n[a + 1].f ? SOSTA : 0), m: m, k: k, pz: k + i, o1: n[a].o, o2: n[a + 1].o });
        }
      });
    });
    return R;
  }

  // ---------- il percorso migliore: Dijkstra su piedi + bus ----------
  function cerca(da, a, vietate, conBus) {
    var r = rete(), dc = {}, prima = {}, come = {}, fatto = {}, coda = [];
    function vicino(punti, p) { var b = [1e9, null]; punti.forEach(function (q) { var d = dist(q, p); if (d < b[0]) b = [d, q]; }); return b; }
    function metti(n, c, p, h) { if (dc[n] === undefined || c < dc[n] - 1e-9) { dc[n] = c; prima[n] = p; come[n] = h; coda.push([c, n]); } }
    metti('O', 0, null, null);
    while (coda.length) {
      var mi = 0; for (var i = 1; i < coda.length; i++) if (coda[i][0] < coda[mi][0]) mi = i;
      var e = coda.splice(mi, 1)[0], n = e[1]; if (fatto[n]) continue; fatto[n] = true; if (n === 'X') break;
      var c = dc[n];
      if (n === 'O') {
        var dd = Infinity, pp; da.punti.forEach(function (q) { var x = vicino(a.punti, q); if (x[0] < dd) { dd = x[0]; pp = [q, x[1]]; } });
        if (!conBus) metti('X', c + piedi(dd), 'O', { t: 'piedi', m: dd, da: pp[0], a: pp[1] });
        Object.keys(D.f).forEach(function (id) { var x = vicino(da.punti, D.f[id].p); if (x[0] <= MAXP) metti((conBus ? 'Q:' : 'P:') + id, c + piedi(x[0]), 'O', { t: 'piedi', m: x[0], da: x[1], a: D.f[id].p, f: id }); });
      } else if (n.slice(0, 2) === 'P:' || n.slice(0, 2) === 'Q:') {
        var id = n.slice(2), p = D.f[id].p, x = vicino(a.punti, p), q = n[0] === 'Q';
        if (x[0] <= MAXP && !q) metti('X', c + piedi(x[0]), n, { t: 'piedi', m: x[0], da: p, a: x[1] });
        ['RA', 'RR', 'BA', 'BR'].forEach(function (k) { if (r.bus[k + ':' + id] && !(vietate && vietate[k])) metti('S|' + k + ':' + id, c + SALITA, n, { t: 'sali', k: k, f: id }); });
        if (!q) Object.keys(D.f).forEach(function (j) { if (j === id) return; var d = dist(p, D.f[j].p); if (d <= CAMBIO) metti('P:' + j, c + piedi(d), n, { t: 'piedi', m: d, da: p, a: D.f[j].p, f: j, cambio: true }); });
      } else {
        var nb = n.slice(0, 2) === 'S|' ? n.slice(2) : n; if (nb === n && r.bus[n]) metti('P:' + r.bus[n].f, c, n, { t: 'scendi', f: r.bus[n].f });
        (r.archi[nb] || []).forEach(function (ar) { metti(ar.a, c + ar.c, n, { t: 'bus', ar: ar }); });
      }
    }
    if (dc.X === undefined) return null;
    var passi = [], m = 'X'; while (prima[m] !== null && prima[m] !== undefined) { passi.unshift(come[m]); m = prima[m]; }
    return { c: dc.X, tratti: tratti(passi) };
  }
  function tratti(passi) { // passi del grafo → tratti da raccontare: a piedi, in bus
    var out = [], bus = null;
    passi.forEach(function (s) {
      if (s.t === 'piedi') { var u = out[out.length - 1]; if (u && u.t === 'piedi') { u.m += s.m; u.a = s.a; u.f = s.f; u.geo.push(s.a); } else out.push({ t: 'piedi', m: s.m, da: s.da, a: s.a, f: s.f, geo: [s.da, s.a] }); }
      else if (s.t === 'sali') { bus = { t: 'bus', k: s.k, da: s.f, ferm: 0, m: 0, geo: [], rami: {} }; out.push(bus); }
      else if (s.t === 'bus') { bus.m += s.ar.m; if (R.bus[s.ar.a]) bus.ferm++; bus.rami[s.ar.pz] = 1; var pz = R.pezzi[s.ar.pz]; bus.geo = bus.geo.concat(pezzo(pz.path, pz.cum, s.ar.o1, s.ar.o2)); }
      else if (s.t === 'scendi') { bus.a = s.f; }
    });
    return out.filter(function (t) { return t.t === 'bus' || t.m > 15; });
  }
  function opzioni(da, a) {
    var tutte = [], viste = {};
    function prova(v) { var o = cerca(da, a, v, true); if (!o) return; var firma = o.tratti.map(function (t) { return t.t === 'bus' ? t.k + t.da + '-' + t.a : ''; }).join('|'); if (viste[firma]) return; viste[firma] = 1; tutte.push(o); return o; }
    var b = prova(null);
    if (b) b.tratti.forEach(function (t) { if (t.t === 'bus') { var v = {}; v[t.k] = 1; var o = prova(v); if (o) o.tratti.forEach(function (u) { if (u.t === 'bus' && u.k !== t.k) { var w = {}; w[t.k] = 1; w[u.k] = 1; prova(w); } }); } });
    var tuttoPiedi = cerca(da, a, { RA: 1, RR: 1, BA: 1, BR: 1 });
    tutte = tutte.filter(function (o) { return o.tratti.some(function (t) { return t.t === 'bus'; }); }).sort(function (x, y) { return x.c - y.c; });
    tutte = tutte.filter(function (o, i) { return i === 0 || (o.c <= tutte[0].c * 1.35 && (!tuttoPiedi || o.c < tuttoPiedi.c)); }).slice(0, 3); // le alternative solo se non sono molto peggio
    return { bus: tutte, piedi: tuttoPiedi };
  }

  // ---------- strade e fermate da cercare ----------
  var VIE = null, caricando = null;
  function carica() {
    if (VIE || caricando) return caricando;
    caricando = fetch('vie.json?v=20261220').then(function (r) { return r.json(); }).then(function (j) {
      VIE = j.map(function (v) { var p = []; for (var i = 0; i < v[1].length; i += 2) p.push([(v[1][i] + 4000000) / 1e5, (v[1][i + 1] + 1700000) / 1e5]); return { n: v[0], q: norma(v[0]), punti: p }; });
    }).catch(function () { VIE = []; });
    return caricando;
  }
  function norma(t) { return String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  var TIPI = /^(via|viale|v le|corso|c so|piazza|p za|piazzale|vico|vicolo|largo|lungomare|strada|scesa|passeggiata|circonvallazione|contrada)\b ?/;
  function nomeF(id) { var f = D.f[id]; return f.s + (f.t && f.t !== 'capolinea' ? ' ' + f.t : '') + (f.t === 'capolinea' ? ' (capolinea)' : ''); }
  function trova(testo) {
    var q = norma(testo).replace(/\b\d+\b/g, '').trim(), qq = q.replace(TIPI, ''); if (qq.length < 2) return [];
    var parole = qq.split(' '), out = [];
    function va(nome) { var w = nome.replace(TIPI, '').split(' '); return parole.every(function (p) { return w.some(function (x) { return x.indexOf(p) === 0; }); }); }
    (VIE || []).forEach(function (v) { if (va(v.q)) out.push({ tipo: 'via', n: v.n, punti: v.punti, r: (TIPI.test(q) && v.q.indexOf(q) === 0 ? 0 : 1) + v.n.length / 1000 }); });
    var gia = {}; Object.keys(D.f).forEach(function (id) { var t = norma(nomeF(id)), z = norma(D.f[id].q); if (!(va(t) || va(z))) return; if (gia[t]) { gia[t].punti.push(D.f[id].p); return; } out.push(gia[t] = { tipo: 'fermata', n: nomeF(id), z: D.f[id].q, f: id, punti: [D.f[id].p], r: (va(t) ? 2 : 3) + t.length / 1000 }); }); // stesso nome nei due sensi: un posto solo
    return out.sort(function (a, b) { return a.r - b.r; }).slice(0, 10);
  }

  // ---------- interfaccia ----------
  var css = '' +
    '#perc-apri{position:absolute;z-index:900;left:10px;bottom:calc(68px + env(safe-area-inset-bottom,0px));display:flex;align-items:center;gap:7px;min-height:44px;padding:0 14px 0 11px;border:0;border-radius:999px;background:rgba(11,11,12,.94);color:var(--ink);box-shadow:0 0 0 1px var(--line),0 8px 24px rgba(0,0,0,.5);cursor:pointer;font:400 19px/1 var(--titoli);letter-spacing:.01em;transition:opacity .2s}' +
    '#perc-apri:hover{box-shadow:0 0 0 1px var(--ink-2),0 8px 24px rgba(0,0,0,.5)}#perc-apri.via{opacity:0;pointer-events:none}' +
    '#perc{position:fixed;z-index:2600;left:0;right:0;top:var(--bh);max-height:calc(100% - var(--bh));display:flex;flex-direction:column;background:var(--bg);color:var(--ink);box-shadow:0 1px 0 var(--line),0 14px 30px rgba(0,0,0,.55);font-family:var(--testo)}' +
    '#perc[hidden]{display:none}#perc .pt{display:flex;align-items:center;justify-content:space-between;padding:10px 12px 4px 14px}#perc .pt b{font:400 21px/1.1 var(--titoli)}' +
    '#perc .x{width:40px;height:40px;border:0;border-radius:50%;background:var(--surface-2);color:var(--ink);font-size:22px;cursor:pointer}' +
    '#perc form{display:grid;grid-template-columns:1fr 44px;gap:6px 8px;padding:4px 12px 10px 14px}' +
    '#perc .cmp{position:relative}#perc label{display:block;font:500 11px/1 var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--ink-2);margin:4px 0 4px}' +
    '#perc input{box-sizing:border-box;width:100%;height:42px;padding:0 40px 0 12px;border:0;border-radius:10px;background:var(--surface-2);color:var(--ink);font:16px var(--testo);box-shadow:0 0 0 1px var(--line)}#perc input:focus{outline:0;box-shadow:0 0 0 2px var(--blu-chiaro)}' +
    '#perc .gps{position:absolute;right:4px;bottom:4px;width:34px;height:34px;border:0;border-radius:8px;background:transparent;color:var(--ink-2);cursor:pointer;font-size:17px}#perc .gps:hover{color:var(--ink)}' +
    '#perc .scambia{grid-column:2;grid-row:1/span 2;align-self:center;width:40px;height:40px;border:0;border-radius:50%;background:var(--surface-2);color:var(--ink);font-size:19px;cursor:pointer}' +
    '#perc .sug{position:absolute;z-index:5;left:0;right:0;top:100%;margin:4px 0 0;padding:4px;list-style:none;background:var(--surface);border-radius:10px;box-shadow:0 0 0 1px var(--line),0 12px 28px rgba(0,0,0,.6);max-height:46vh;overflow:auto}' +
    '#perc .sug li{padding:9px 10px;border-radius:7px;cursor:pointer;font-size:15px;line-height:1.25}#perc .sug li:hover,#perc .sug li.su{background:var(--surface-2)}#perc .sug small{display:block;color:var(--ink-2);font:500 11px/1.4 var(--mono);letter-spacing:.06em;text-transform:uppercase}' +
    '#perc .ris{overflow:auto;padding:0 14px 16px;border-top:1px solid var(--line)}#perc .ris:empty{display:none}' +
    '#perc .op{margin:12px 0 0;padding:10px 12px;border-radius:12px;background:var(--surface);box-shadow:0 0 0 1px var(--line);cursor:pointer}#perc .op.on{box-shadow:0 0 0 2px var(--ink-2)}' +
    '#perc .op h3{margin:0 0 6px;font:600 14px/1.3 var(--testo);color:var(--ink-2)}#perc .op h3 b{color:var(--ink)}' +
    '#perc ol{margin:0;padding:0;list-style:none}#perc ol li{position:relative;padding:5px 0 5px 26px;font-size:14.5px;line-height:1.35}#perc ol li:before{content:"";position:absolute;left:7px;top:7px;bottom:-7px;border-left:2px dotted var(--ink-2)}#perc ol li:last-child:before{display:none}' +
    '#perc ol li i{position:absolute;left:1px;top:7px;width:14px;height:14px;border-radius:50%;background:var(--bg);box-shadow:inset 0 0 0 2px var(--ink-2)}#perc ol li.R i{background:#CC1417;box-shadow:none}#perc ol li.B i{background:var(--blu-chiaro);box-shadow:none}' +
    '#perc ol li.R:before{border-left:3px solid #CC1417}#perc ol li.B:before{border-left:3px solid var(--blu-chiaro)}#perc ol small{display:block;color:var(--ink-2);font-size:12.5px}#perc .perc-f{display:inline;text-align:left;color:var(--ink);text-decoration:underline;text-decoration-color:var(--ink-2);text-underline-offset:2px;cursor:pointer;background:none;border:0;padding:0;font:inherit}' +
    '#perc .nota{margin:12px 0 0;font-size:12.5px;line-height:1.45;color:var(--ink-2)}#perc .nota b{color:var(--ink)}#perc .vuoto{margin:14px 0 0;font-size:14.5px;color:var(--ink-2)}' +
    'body.perc-map #mappa .leaflet-overlay-pane path:not(.perc-l){opacity:.22}body.perc-map #mappa .leaflet-marker-pane .leaflet-marker-icon:not(.perc-m){opacity:.45}' +
    '@media (max-width:899px){#perc{max-height:min(calc(100% - var(--bh)),66vh)}#perc.mini form,#perc.mini .op:not(.on),#perc.mini .op ol,#perc.mini .nota,#perc.mini .vuoto{display:none}#perc.mini .op{margin:0 0 10px}#perc.mini .op h3:after{content:"Tocca per i dettagli";display:block;font:500 11px/1.6 var(--mono);letter-spacing:.06em;text-transform:uppercase;color:var(--ink-2)}#perc .op h3 .mappa-v{float:right;font:500 11px/1.9 var(--mono);letter-spacing:.06em;text-transform:uppercase;color:var(--blu-chiaro)}#perc.mini .op h3 .mappa-v{display:none}}@media (min-width:900px){#perc .op h3 .mappa-v{display:none}}' +
    'body.perc-on .scelta,body.perc-on #invito,body.perc-on #cond-M{opacity:0;pointer-events:none}' +
    '.perc-pin{width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;background:var(--ink);color:var(--bg);font:700 13px/26px var(--mono);text-align:center;box-shadow:0 0 0 3px rgba(11,11,12,.9)}' +
    '@media (min-width:900px){#perc{right:auto;left:12px;top:calc(var(--bh) + 12px);width:380px;max-height:calc(100% - var(--bh) - 24px);border-radius:16px}#perc-apri{left:24px;bottom:76px}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var btn = document.createElement('button'); btn.type = 'button'; btn.id = 'perc-apri';
  btn.innerHTML = '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="5" cy="4.5" r="2.6" fill="none" stroke="#f4f4f5" stroke-width="1.8"/><path d="M5 7.5v4.5a3 3 0 0 0 3 3h4.5" fill="none" stroke="#8ea0e6" stroke-width="2.2"/><path d="M12 12.5l3 2.5-3 2.5" fill="none" stroke="#ef3b3d" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>Come ci arrivo?';
  el('cornice').appendChild(btn);
  if (el('invito') && window.MutationObserver) new MutationObserver(function () { if (P.hidden) btn.classList.toggle('via', el('invito').classList.contains('via')); }).observe(el('invito'), { attributes: true, attributeFilter: ['class'] }); // sparisce con «Tutte le fermate»
  var P = document.createElement('section'); P.id = 'perc'; P.hidden = true; P.setAttribute('aria-label', 'Come ci arrivo: percorso da una strada a un\'altra');
  P.innerHTML = '<div class="pt"><b>Come ci arrivo?</b><button type="button" class="x" aria-label="Chiudi">×</button></div>' +
    '<form autocomplete="off"><div class="cmp"><label for="perc-da">Parto da</label><input id="perc-da" placeholder="Via, piazza o fermata" enterkeyhint="next"><button type="button" class="gps" data-c="da" title="Dove sono adesso" aria-label="Usa la mia posizione">◎</button><ul class="sug" hidden></ul></div>' +
    '<button type="button" class="scambia" aria-label="Scambia partenza e arrivo" title="Scambia">⇅</button>' +
    '<div class="cmp"><label for="perc-a">Vado a</label><input id="perc-a" placeholder="Via, piazza o fermata" enterkeyhint="search"><button type="button" class="gps" data-c="a" title="Dove sono adesso" aria-label="Usa la mia posizione">◎</button><ul class="sug" hidden></ul></div></form>' +
    '<div class="ris" aria-live="polite"></div>';
  document.body.appendChild(P);
  var scelti = { da: null, a: null }, strato = L.layerGroup(), risultato = null;

  function apriP(on) {
    P.hidden = !on; document.body.classList.toggle('perc-on', on); btn.classList.toggle('via', on);
    if (on) { carica(); if (!map.hasLayer(strato)) strato.addTo(map); if (strato.getLayers().length) document.body.classList.add('perc-map'); if (!scelti.da) setTimeout(function () { el('perc-da').focus(); }, 50); }
    else { map.removeLayer(strato); document.body.classList.remove('perc-map'); }
    try { history.replaceState(null, '', on ? '#percorso' : '#mappa'); } catch (e) {}
  }
  btn.addEventListener('click', function () { if (typeof pagina === 'function') pagina('M', true); apriP(true); });
  P.querySelector('.x').addEventListener('click', function () { P.classList.remove('mini'); apriP(false); });
  P.querySelector('.scambia').addEventListener('click', function () { var t = scelti.da; scelti.da = scelti.a; scelti.a = t; var v = el('perc-da').value; el('perc-da').value = el('perc-a').value; el('perc-a').value = v; calcola(); });

  ['da', 'a'].forEach(function (c) {
    var inp = el('perc-' + c), ul = inp.parentNode.querySelector('.sug'), voci = [], su = -1;
    function mostra() {
      voci = trova(inp.value); su = -1;
      if (!inp.value.trim() || document.activeElement !== inp) { ul.hidden = true; return; }
      if (!VIE) { ul.innerHTML = '<li>Carico le strade…</li>'; ul.hidden = false; carica().then(mostra); return; }
      ul.innerHTML = voci.length ? voci.map(function (v, i) { return '<li data-i="' + i + '"><small>' + (v.tipo === 'via' ? 'Strada' : 'Fermata del BRT · ' + esc(v.z)) + '</small>' + esc(v.n) + '</li>'; }).join('') : '<li>Nessuna strada di Taranto con questo nome</li>';
      ul.hidden = false;
    }
    function scegli(v) { scelti[c] = v; inp.value = v.n; ul.hidden = true; if (c === 'da' && !scelti.a) el('perc-a').focus(); else inp.blur(); calcola(); }
    inp.addEventListener('input', function () { scelti[c] = null; mostra(); });
    inp.addEventListener('focus', function () { if (scelti[c]) inp.select(); else mostra(); });
    inp.addEventListener('blur', function () { setTimeout(function () { ul.hidden = true; }, 180); });
    inp.addEventListener('keydown', function (e) {
      var li = ul.querySelectorAll('li[data-i]');
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); su = Math.max(0, Math.min(li.length - 1, su + (e.key === 'ArrowDown' ? 1 : -1))); li.forEach(function (x, i) { x.classList.toggle('su', i === su); }); }
      else if (e.key === 'Enter') { e.preventDefault(); var v = voci[su >= 0 ? su : 0]; if (v) scegli(v); }
      else if (e.key === 'Escape') ul.hidden = true;
    });
    ul.addEventListener('mousedown', function (e) { e.preventDefault(); });
    ul.addEventListener('click', function (e) { var li = e.target.closest('li[data-i]'); if (li) scegli(voci[+li.getAttribute('data-i')]); });
  });
  P.querySelectorAll('.gps').forEach(function (b) {
    b.addEventListener('click', function () {
      var c = b.getAttribute('data-c'), inp = el('perc-' + c);
      if (!navigator.geolocation) { avviso('Il browser non dà la posizione'); return; }
      inp.value = 'Cerco la posizione…';
      navigator.geolocation.getCurrentPosition(function (g) {
        var p = [g.coords.latitude, g.coords.longitude], vic = Object.keys(D.f).reduce(function (m, id) { return Math.min(m, dist(p, D.f[id].p)); }, 1e9);
        if (vic > 6000) { inp.value = ''; avviso('Sembri lontano da Taranto: scrivi una strada'); return; }
        scelti[c] = { tipo: 'pos', n: 'La mia posizione', punti: [p] }; inp.value = 'La mia posizione'; calcola();
      }, function () { inp.value = ''; avviso('Posizione non disponibile: scrivi una strada'); }, { enableHighAccuracy: true, timeout: 10000 });
    });
  });
  function avviso(t) { var a = el('avv'); if (!a) return; a.textContent = t; a.hidden = false; clearTimeout(avviso.t); avviso.t = setTimeout(function () { a.hidden = true; }, 2600); }

  function km(m) { return m < 950 ? (Math.round(m / 10) * 10) + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km'; }
  function min(m) { return Math.max(1, Math.round(piedi(m))) + ' min'; }
  function fer(id) { return '<button type="button" class="perc-f" data-f="' + id + '">' + esc(nomeF(id)) + '</button>'; }
  function verso(t) {
    var f = D.f[t.a];
    if (t.k === 'RA') return 'verso Cimino'; if (t.k === 'RR') return 'verso Paolo VI'; if (t.k === 'BR') return 'verso i Tamburi';
    var v = (f.da || '').replace('verso Cimino e ', 'verso '); return v || 'verso Lama';
  }
  function racconta(o, n) {
    var bus = o.tratti.filter(function (t) { return t.t === 'bus'; }), aPiedi = o.tratti.reduce(function (s, t) { return s + (t.t === 'piedi' ? t.m : 0); }, 0);
    var h = '<div class="op' + (n === 0 ? ' on' : '') + '" data-n="' + n + '"><h3><span class="mappa-v">Mappa ↓</span><b>' + bus.map(function (t) { return t.k[0] === 'R' ? 'Rossa' : 'Blu'; }).join(' + ') + '</b> · ' + (bus.length > 1 ? (bus.length - 1) + ' cambio' + (bus.length > 2 ? 'i' : '') : 'senza cambi') + ' · a piedi ' + km(aPiedi) + '</h3><ol>';
    o.tratti.forEach(function (t, i) {
      if (t.t === 'piedi') {
        var dove = i === 0 && t.f ? 'fino alla fermata ' + fer(t.f) : i === o.tratti.length - 1 ? 'fino all\'arrivo' : 'fino alla fermata ' + fer(t.f) + ' per cambiare';
        h += '<li><i></i>A piedi ' + dove + '<small>circa ' + km(t.m * DEVIA) + ', ' + min(t.m) + '</small></li>';
      } else {
        h += '<li class="' + t.k[0] + '"><i></i>' + (i === 0 ? 'Sali' : 'Sali') + ' alla fermata ' + fer(t.da) + ' sulla <b>' + NOMI[t.k] + '</b> ' + verso(t) + '<small>' + t.ferm + ' fermat' + (t.ferm === 1 ? 'a' : 'e') + ', ' + km(t.m) + ' · scendi a ' + fer(t.a) + '</small></li>';
      }
    });
    return h + '</ol></div>';
  }
  function disegna(o) {
    strato.clearLayers(); document.body.classList.toggle('perc-map', !!o); if (!o) return;
    var tutti = [];
    o.tratti.forEach(function (t) {
      tutti = tutti.concat(t.geo);
      if (t.t === 'piedi') L.polyline(t.geo, { className: 'perc-l', color: '#f4f4f5', weight: 4, opacity: 1, dashArray: '2 8', lineCap: 'round', interactive: false }).addTo(strato);
      else { L.polyline(t.geo, { className: 'perc-l', color: '#f4f4f5', weight: 13, opacity: 1, interactive: false }).addTo(strato); L.polyline(t.geo, { className: 'perc-l', color: t.k[0] === 'R' ? '#ef3b3d' : '#8ea0e6', weight: 8, opacity: 1, interactive: false }).addTo(strato); }
    });
    var p0 = o.tratti[0].geo[0], p1 = o.tratti[o.tratti.length - 1].geo.slice(-1)[0];
    [[p0, 'A'], [p1, 'B']].forEach(function (x) { L.marker(x[0], { icon: L.divIcon({ className: 'perc-m', html: '<div class="perc-pin">' + x[1] + '</div>', iconSize: [0, 0] }), interactive: false, zIndexOffset: 3000 }).addTo(strato); });
    var r = P.getBoundingClientRect(), pad = largo.matches ? { tl: [r.right + 30, 40], br: [40, 40] } : { tl: [30, Math.min(r.bottom, innerHeight * .55) - el('mappa').getBoundingClientRect().top + 20], br: [30, 70] };
    if (typeof allarga === 'function') allarga();
    map.fitBounds(L.latLngBounds(tutti), { paddingTopLeft: pad.tl, paddingBottomRight: pad.br, maxZoom: 16 });
  }
  function calcola() {
    var ris = P.querySelector('.ris');
    P.classList.remove('mini');
    if (!scelti.da || !scelti.a) { ris.innerHTML = ''; strato.clearLayers(); return; }
    var x = opzioni(scelti.da, scelti.a), h = '';
    risultato = x.bus.slice();
    var pm = x.piedi ? x.piedi.tratti.reduce(function (s, t) { return s + t.m; }, 0) : 0;
    var piediMeglio = x.piedi && (!x.bus.length || x.piedi.c <= x.bus[0].c);
    if (piediMeglio && pm < 60) h += '<p class="vuoto">Partenza e arrivo sono praticamente nello stesso punto.</p>';
    else if (piediMeglio) h += '<p class="vuoto"><b>Qui conviene andare a piedi</b>: circa ' + km(pm * DEVIA) + ', ' + min(pm) + '. Con il BRT si farebbe così:</p>';
    x.bus.forEach(function (o, n) { h += racconta(o, n); });
    if (!x.bus.length && !piediMeglio) h += '<p class="vuoto">Nessuna fermata entro due chilometri.</p>';
    if (!piediMeglio && x.piedi) h += '<p class="nota">Tutto a piedi: circa ' + km(pm * DEVIA) + ', ' + min(pm) + '.</p>';
    h += '<p class="nota"><b>È una simulazione</b> sulle fermate rilevate da Postilva, non un servizio del Comune né del gestore: il BRT non è ancora partito e orari e frequenze non sono pubblicati, quindi non diamo i tempi del bus. Per scegliere il percorso contiamo il bus a circa 18 km/h e 8 minuti di attesa a ogni salita: sono ipotesi nostre. A piedi: distanza in linea d\'aria più un terzo, a passo normale. Quale capolinea dei Tamburi serva la Salinella e quale Lama non lo sappiamo.</p>';
    ris.innerHTML = h; ris.scrollTop = 0;
    disegna(x.bus[0] && !piediMeglio ? x.bus[0] : x.piedi && piediMeglio && !x.bus.length ? x.piedi : x.bus[0] || x.piedi);
  }
  P.querySelector('.ris').addEventListener('click', function (e) {
    var b = e.target.closest(".perc-f"); if (b) { e.stopPropagation(); var id = b.getAttribute('data-f'); if (!largo.matches) apriP(false); apri(id, true); return; }
    var op = e.target.closest('.op'); if (op && risultato && !largo.matches && (P.classList.contains('mini') || op.classList.contains('on'))) { P.classList.toggle('mini'); disegna(risultato[+op.getAttribute('data-n')]); return; }
    if (op && risultato) { P.querySelectorAll('.op').forEach(function (x) { x.classList.toggle('on', x === op); }); disegna(risultato[+op.getAttribute('data-n')]); }
  });
  if (location.hash === '#percorso') setTimeout(function () { apriP(true); }, 300);
  window.percorsoProva = function (a, b) { var A = trova(a)[0], B = trova(b)[0]; return { da: A && A.n, a: B && B.n, x: A && B && opzioni(A, B) }; }; // per le prove
})();
