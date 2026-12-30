// «Come ci arrivo?»: da un punto qualsiasi di Taranto a un altro, a piedi fino al BRT e poi con le linee e le fermate rilevate da Postilva.
// Simulazione su una ricostruzione non ufficiale: niente orari, il servizio non è partito. Nata da un commento di un lettore (20/12/2026),
// rifatta con le indicazioni di Antonio (20/12/2026): qualsiasi punto, ricerca di strade, civici e luoghi, posizione, Rossa ai Tamburi, niente cambi inutili.
// Usa le variabili della pagina: D (fermate e tracciati), map, el, esc, apri, largo, allarga. Strade e luoghi (cerca.json, da OpenStreetMap) si caricano al primo uso.
(function () {
  'use strict';
  var KX = 111320 * Math.cos(40.46 * Math.PI / 180), KYM = 110574;
  // Ipotesi nostre, dichiarate nella pagina: m/min a piedi e in bus, attesa a ogni salita, sovrapprezzo di un cambio, sosta a ogni fermata, strade non dritte.
  var PIEDI = 75, BUS = 300, SALITA = 8, CAMBIA = 7, SOSTA = .5, DEVIA = 1.3, CAMBIO_A_PIEDI = 400, LONTANO = 1500;
  var KEYS = ['RA', 'RR', 'BA', 'BR'];
  // Fermate del calcolo: quelle fotografate (D.f) più quelle segnalate da chi ci legge e non ancora viste (DUB, le «?» della mappa).
  // Entrano nel conto come le altre (Antonio, 21/12/2026: senza, a Porte dello Jonio il percorso non si fermava); il racconto dice che sono da verificare.
  var F = {}; Object.keys(D.f).forEach(function (id) { F[id] = D.f[id]; });
  (typeof DUB !== 'undefined' ? DUB : []).forEach(function (f, i) { F['d' + i] = { p: f.p, s: f.s, t: f.t, l: f.l, vr: f.vr, vb: f.vb, q: f.q || '', da: f.vb.indexOf('A') >= 0 ? 'verso Lama e la Salinella' : '', dub: true }; });
  // Bus Kyma di oggi, solo per avvicinarsi al BRT da lontano e per l'ultimo tratto (Antonio, 20/12/2026: «solo con avvicinamento»).
  // Ipotesi nostre: 15 km/h, attesa pari a metà dell'intervallo medio fra due corse feriali (16 ore di servizio), fra 6 e 30 minuti.
  // Un minuto a piedi pesa più di un minuto seduti sul bus: nella scelta (non nei minuti mostrati) il cammino conta una volta e mezza.
  // Senza, chi è al capolinea di via Lisippo veniva mandato a piedi 750 m più avanti a prendere la stessa linea (21/12/2026).
  var FATICA = 1.5, PASSO = PIEDI / FATICA;
  var VBRT = 17000 / 60, OGNI = [5, 10], PERDITA = 40 / 60; // BRT: media del Comune (m/min), intervalli di progetto, perdita a ogni fermata (ipotesi nostra)
  function minArco(ar) { return ar.m * (ar.tam ? 1.6 : 1) / R.marcia + (ar.st ? PERDITA : 0); }
  // ---------- forbice dei tempi del BRT (21/12/2026) ----------
  // Il BRT non è partito: per ogni tratto due tempi, calcolati da noi fermata per fermata (partenza da fermo, limite della strada, curve,
  // rotatorie, semafori noti a OpenStreetMap, sosta). Il più breve: corsia libera e precedenza ai semafori («come promesso»); il più lungo:
  // nel traffico come un bus di oggi. Ipotesi nostre, non misure; il più lungo non è tarato su tempi veri.
  // TEMPI: per linea e senso, per ogni pezzo di tracciato (nell'ordine di unisci): [lunghezza, [metri, secondi min, secondi max], …] a ogni fermata.
  // Si rigenera con tempi_tabella.py (repo di lavoro) ogni volta che cambiano fermate o tracciati; se le lunghezze non tornano si usa minArco.
  var TEMPI = {"RA":[[21310,[0,0,0],[340,61,76],[655,119,148],[1220,221,279],[1600,297,381],[1905,366,467],[2225,431,554],[2750,532,699],[3300,612,822],[3805,712,968],[5120,894,1174],[5395,950,1242],[6205,1048,1364],[8865,1302,1668],[9140,1368,1750],[9745,1460,1864],[10280,1561,2002],[11200,1682,2152],[11895,1779,2268],[12285,1862,2378],[13325,2024,2590],[13790,2089,2672],[14295,2181,2783],[14765,2251,2876],[15280,2335,3005],[16020,2450,3198],[17080,2588,3400],[17675,2701,3566],[18260,2798,3692],[19005,2916,3853],[20010,3030,4002],[20540,3111,4102],[21310,3239,4281]]],"RR":[[21025,[0,0,0],[770,126,178],[1300,210,279],[2300,324,427],[3045,435,577],[3655,528,701],[4080,616,828],[4905,734,985],[5610,849,1151],[5970,922,1262],[6690,1031,1404],[7045,1107,1556],[7450,1187,1716],[7945,1308,1872],[8365,1373,1958],[8615,1427,2025],[9105,1519,2147],[9795,1615,2263],[10810,1750,2447],[11290,1834,2550],[11885,1930,2667],[12160,1996,2748],[14765,2247,3047],[15430,2337,3157],[15910,2407,3245],[17295,2595,3457],[17805,2697,3604],[18280,2771,3720],[18805,2872,3865],[19125,2937,3952],[19460,3009,4043],[19890,3088,4148],[20375,3186,4271],[20690,3244,4342],[21025,3304,4418]]],"BA":[[16430,[0,0,0],[600,92,114],[680,133,165],[1010,201,248],[1310,258,318],[1935,354,437],[1985,389,489],[2355,457,578],[3395,620,790],[3860,686,872],[4330,769,974],[4805,839,1067],[5315,923,1196],[5505,985,1316],[6205,1100,1476],[6435,1158,1566],[6900,1237,1708],[7235,1311,1829],[7495,1385,1964],[7880,1455,2076],[8260,1521,2176],[8710,1596,2279],[8960,1660,2365],[9655,1779,2528],[10180,1859,2634],[10815,1953,2752],[11230,2027,2850],[12020,2144,2997],[12990,2274,3154],[13570,2351,3251],[13980,2422,3345],[14420,2489,3436],[14790,2551,3518],[15325,2635,3635],[15625,2702,3724],[16150,2785,3824],[16280,2829,3878],[16430,2859,3909]],[2045,[0,0,0],[270,53,66],[760,142,174],[1170,216,274],[1555,287,364],[1930,353,448],[2045,374,476]],[925,[0,0,0],[425,80,99],[925,138,174]]],"BR":[[16205,[0,0,0],[95,35,45],[485,106,128],[840,174,212],[1065,231,289],[1605,316,408],[2055,383,497],[2505,457,602],[2980,534,700],[3530,609,795],[4495,739,950],[5215,849,1083],[5630,924,1182],[6190,1012,1290],[6800,1099,1406],[7275,1181,1524],[7705,1252,1622],[8175,1331,1738],[8645,1432,1879],[8905,1505,2014],[9245,1580,2136],[9705,1675,2301],[9935,1736,2397],[10750,1845,2527],[11255,1934,2639],[11770,2016,2743],[12130,2092,2896],[12530,2172,3055],[13025,2293,3210],[13445,2358,3296],[13690,2411,3363],[14140,2488,3464],[14185,2523,3514],[14880,2626,3641],[15100,2687,3736],[16205,2841,3928]],[2075,[0,0,0],[115,41,57],[490,107,142],[875,177,231],[1240,246,324],[1880,353,455],[2075,386,489]],[950,[0,0,0],[50,31,41],[515,112,145],[950,190,244]]]};
  function tempoA(t, o, c) { for (var i = 1; i < t.length; i++) if (t[i][0] >= o || i === t.length - 1) { var a = t[i - 1], b = t[i], f = b[0] > a[0] ? Math.max(0, Math.min(1, (o - a[0]) / (b[0] - a[0]))) : 1; return a[c] + f * (b[c] - a[c]); } return 0; }
  function forbice(ar) { var t = R.tempi[ar.pz]; if (!t) { var x = minArco(ar); return [x, x]; } return [1, 2].map(function (c) { return (tempoA(t, ar.o2, c) - tempoA(t, ar.o1, c) + (ar.dub ? SOSTA_DUB[c - 1] : 0)) / 60; }); }
  var SOSTA_DUB = [20, 30]; // le fermate segnalate non sono nella tabella: aggiungiamo la sola sosta dei due scenari (tempi_prova.py)
  var BUSK = 250, KLONTANO = 700, KVICINO = 350, KPIEDI = 1500, KZONA = 3;
  function attesaK(p) {
    if (Q && p.dep.length) { // giorno e ora scelti: quante corse partono fra un'ora prima e due ore dopo; nessuna = quel bus non c'è
      var n = p.dep.filter(function (d) { return Q.sv[d[0]] && d[1] >= Q.min - 60 && d[1] <= Q.min + 120; }).length;
      return n ? Math.max(3, Math.min(30, 180 / n / 2)) : 1e4;
    }
    return Math.max(6, Math.min(30, 16 * 60 / Math.max(1, p.corse) / 2));
  }
  // ---------- giorno e ora di partenza (21/12/2026) ----------
  // Bus Kyma: orari veri del GTFS (giorni di servizio da calendar_dates; oltre le date del file, feriali da lunedì a sabato e festivi a parte).
  // BRT: stima nostra sui valori di progetto (ogni 5 minuti nelle ore di punta, ogni 10 fuori); ore di punta 7-9 e 17-19 nei feriali,
  // servizio dalle 6 alle 23: ipotesi nostre, dichiarate (Antonio, 21/12/2026: «fai una stima per la brt»).
  var Q = null, quando = null, PUNTA = [[7 * 60, 9 * 60], [17 * 60, 19 * 60]], SERVIZIO = [6 * 60, 23 * 60];
  var FESTE = ['0101', '0106', '0425', '0501', '0602', '0815', '1101', '1208', '1225', '1226', '20270329', '20270510']; // nazionali, lunedì dell'Angelo 2027, San Cataldo
  function ymd(d) { return d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2); }
  function contesto(d) { // d: Date di partenza
    var g = ymd(d), sv = {}, dentro = false;
    Object.keys(KM ? KM.cal : {}).forEach(function (k) { if (KM.cal[k].indexOf(g) >= 0) { sv[k] = true; dentro = true; } });
    var festa = d.getDay() === 0 || FESTE.indexOf(g.slice(4)) >= 0 || FESTE.indexOf(g) >= 0;
    if (!dentro && KM) KM.sv.forEach(function (n, i) { if (/ALL/.test(n) || (festa ? /FEST/.test(n) : /FER/.test(n))) sv[i] = true; });
    var fer = dentro ? KM.sv.some(function (n, i) { return sv[i] && /FER/.test(n); }) : !festa;
    return { d: d, g: g, min: d.getHours() * 60 + d.getMinutes(), sv: sv, fer: fer };
  }
  function punta(m) { return Q.fer && PUNTA.some(function (x) { return m >= x[0] && m < x[1]; }); }
  function hhmm(m) { m = Math.round(m); var h = Math.floor(m / 60) % 24; return h + ':' + ('0' + (m % 60)).slice(-2); }
  function orari(o, lento) { // il viaggio nel tempo: a ogni tratto l'ora, l'attesa, l'arrivo; lento = 0 col tempo più breve del BRT, 1 col più lungo
    var t = Q.min, info = [], fuori = false, manca = null;
    o.tratti.forEach(function (x) {
      if (x.t === 'piedi') { info.push({ da: t }); t += piedi(x.m); return; }
      if (x.t === 'kyma') {
        var pk = KM.p[x.p], o0 = pk.tm ? pk.tm[x.i0] : 0, o1 = pk.tm ? pk.tm[x.i1] : x.m / BUSK, best = null;
        pk.dep.forEach(function (d) { if (Q.sv[d[0]] && d[1] + o0 >= t - .01 && (best === null || d[1] < best)) best = d[1]; });
        if (best === null) { manca = manca || pk.l; info.push({}); return; }
        info.push({ parte: best + o0, attesa: best + o0 - t }); t = best + o1; return;
      }
      if (t < SERVIZIO[0] || t > SERVIZIO[1]) fuori = true;
      var p = punta(t), at = OGNI[p ? 0 : 1] / (insieme(x) ? 4 : 2);
      info.push({ attesa: at, punta: p, sali: t + at }); t += at + (x.fb ? x.fb[lento ? 1 : 0] : x.min);
    });
    return { arr: t, info: info, fuori: fuori, manca: manca };
  }
  function xy(p) { return [p[1] * KX, p[0] * KYM]; }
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
  // ---------- a piedi per le strade (piedi.json, da OpenStreetMap; Antonio, 20/12/2026: «non devono essere via aerei») ----------
  // Se la rete non si carica si torna alla linea d'aria più un terzo.
  var G = null;
  function leggiPiedi(j) {
    var n = j.n.length / 2, la = new Float64Array(n), lo = new Float64Array(n), adj = []; for (var i = 0; i < n; i++) { la[i] = (j.n[2 * i] + 4000000) / 1e5; lo[i] = (j.n[2 * i + 1] + 1700000) / 1e5; adj.push([]); }
    var E = j.e.map(function (x, k) {
      var g = [[la[x[0]], lo[x[0]]]], px = j.n[2 * x[0]] + 4000000, py = j.n[2 * x[0] + 1] + 1700000, d = x[3] || [];
      for (var i = 0; i < d.length; i += 2) { px += d[i]; py += d[i + 1]; g.push([px / 1e5, py / 1e5]); }
      g.push([la[x[1]], lo[x[1]]]); var cum = cumula(g);
      adj[x[0]].push(k); adj[x[1]].push(k);
      return { a: x[0], b: x[1], g: g, cum: cum, L: cum[cum.length - 1], f: 1 }; // statali e strade vietate ai pedoni non ci sono proprio (Antonio, 20/12/2026)
    });
    var celle = {}; E.forEach(function (e, k) { var visto = {}; e.g.forEach(function (p) { var c = Math.floor(p[0] / .003) + ':' + Math.floor(p[1] / .004); if (!visto[c]) { visto[c] = 1; (celle[c] = celle[c] || []).push(k); } }); });
    // barriere: costa, acqua, binari. Un tratto fuori strada (dal punto alla strada) non le può attraversare: «non si può nuotare»
    var bar = {}; [j.b || [], j.r || []].forEach(function (lista, tipo) { lista.forEach(function (f) {
      var px = 0, py = 0, prima = null;
      for (var i = 0; i < f.length; i += 2) { px += f[i]; py += f[i + 1]; var p = dec([px, py], 0); if (prima) { var sg = [prima, p], i0 = Math.floor(Math.min(prima[0], p[0]) / .003), i1 = Math.floor(Math.max(prima[0], p[0]) / .003), j0 = Math.floor(Math.min(prima[1], p[1]) / .004), j1 = Math.floor(Math.max(prima[1], p[1]) / .004); for (var a = i0; a <= i1; a++) for (var b = j0; b <= j1; b++) (bar[a + ':' + b] = bar[a + ':' + b] || []).push(sg); sg.t = tipo; } prima = p; }
    }); });
    G = { E: E, adj: adj, n: n, celle: celle, cache: {}, bar: bar };
  }
  function incrocia(a, b, c, d) { var A = xy(a), B = xy(b), C = xy(c), E = xy(d); function o(p, q, r) { return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); } return o(A, B, C) * o(A, B, E) < 0 && o(C, E, A) * o(C, E, B) < 0; }
  function sbarrato(p, q) { // fra p e q c'è acqua o ci sono binari?
    var i0 = Math.floor(Math.min(p[0], q[0]) / .003), i1 = Math.floor(Math.max(p[0], q[0]) / .003), j0 = Math.floor(Math.min(p[1], q[1]) / .004), j1 = Math.floor(Math.max(p[1], q[1]) / .004), r = 0;
    for (var a = i0; a <= i1; a++) for (var b = j0; b <= j1; b++) { var l = G.bar[a + ':' + b]; if (l) for (var k = 0; k < l.length; k++) if (incrocia(p, q, l[k][0], l[k][1])) { if (!l[k].t) return 2; r = 1; } }
    return r; // 2 = acqua, 1 = binari, 0 = libero
  }
  function aggancia(p) { // le strade più vicine al punto (tratto e posizione lungo il tratto): non solo la prima, che può stare dalla parte sbagliata (binari, cortili)
    var i0 = Math.floor(p[0] / .003), j0 = Math.floor(p[1] / .004), tutti = [], visti = {}, best = 1e9;
    for (var r = 0; r < 6 && best > (r - 1) * 250; r++)
      for (var i = i0 - r; i <= i0 + r; i++) for (var j = j0 - r; j <= j0 + r; j++) {
        if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r) continue;
        (G.celle[i + ':' + j] || []).forEach(function (k) { if (visti[k]) return; visti[k] = 1; var e = G.E[k], x = proietta(e.g, e.cum, p); tutti.push({ k: k, d: x[0], o: x[1], p: p }); if (x[0] < best) best = x[0]; });
      }
    tutti.sort(function (a, b) { return a.d - b.d; });
    var su = [], oltre = 0, fraIBinari = false; // se anche la strada più vicina è oltre un binario, il punto è dentro la stazione: lì i binari non contano
    for (var t = 0; t < tutti.length && su.length < 8; t++) {
      var x = tutti[t]; if (su.length && x.d > su[0].d + 90) break;
      var e = G.E[x.k]; x.q = pezzo(e.g, e.cum, x.o, x.o)[0];
      var sb = x.d > 12 ? sbarrato(p, x.q) : 0; if (t === 0 && sb === 1) fraIBinari = true;
      if (sb === 2 || (sb === 1 && !fraIBinari)) { oltre++; if (oltre > 25) break; continue; } // dall'altra parte dell'acqua o dei binari
      su.push(x);
    }
    if (!su.length && tutti.length) { su = [tutti[0]]; su[0].oltre = true; } // punto in mezzo al mare o ai binari: la strada più vicina, comunque
    return su.length ? su : null;
  }
  function onda(punti, limite, usaEgetta) { // distanze a piedi da uno o più punti verso tutti gli incroci (Dijkstra)
    var key = punti.map(function (p) { return p[0].toFixed(5) + ',' + p[1].toFixed(5); }).join(';') + '|' + (limite || 0);
    if (!usaEgetta && G.cache[key]) return G.cache[key];
    if (Object.keys(G.cache).length > 30) G.cache = {};
    var dist = new Float64Array(G.n).fill(Infinity), viaE = new Int32Array(G.n).fill(-1), seme = new Int32Array(G.n).fill(-1), h = [], ag = punti.map(aggancia);
    function push(c, v) { h.push([c, v]); var i = h.length - 1, x = h[i]; while (i) { var p = (i - 1) >> 1; if (h[p][0] <= c) break; h[i] = h[p]; i = p; } h[i] = x; }
    function pop() { var t = h[0], x = h.pop(); if (h.length) { var i = 0, n = h.length; for (;;) { var l = 2 * i + 1, m = l; if (l >= n) break; if (l + 1 < n && h[l + 1][0] < h[l][0]) m = l + 1; if (h[m][0] >= x[0]) break; h[i] = h[m]; i = m; } h[i] = x; } return t; }
    var semi = []; ag.forEach(function (l, si) { (l || []).forEach(function (s) { semi.push([s, si]); }); }); ag = semi.map(function (x) { return x[0]; });
    semi.forEach(function (z, si) { var s = z[0], e = G.E[s.k]; [[e.a, s.o], [e.b, e.L - s.o]].forEach(function (x) { var c = s.d + x[1] * e.f; if (c < dist[x[0]]) { dist[x[0]] = c; seme[x[0]] = si; viaE[x[0]] = -1; push(c, x[0]); } }); });
    while (h.length) {
      var t = pop(), v = t[1]; if (t[0] > dist[v]) continue; if (limite && t[0] > limite) break;
      G.adj[v].forEach(function (k) { var e = G.E[k], w = e.a === v ? e.b : e.a, c = t[0] + e.L * e.f; if (c < dist[w]) { dist[w] = c; viaE[w] = k; seme[w] = seme[v]; push(c, w); } });
    }
    var o = { dist: dist, viaE: viaE, seme: seme, ag: ag, punti: semi.map(function (z) { return punti[z[1]]; }) };
    if (!usaEgetta) G.cache[key] = o; return o;
  }
  function strada(o, p, ap) { // strada a piedi dall'onda o fino al punto p: { m, da, geo }
    var l = ap || aggancia(p); if (!l) return null;
    var out = null;
    l.forEach(function (s) {
      var e = G.E[s.k], best = null;
      [[e.a, s.o, 0], [e.b, e.L - s.o, 1]].forEach(function (x) { var c = o.dist[x[0]] + x[1] * e.f + s.d; if (!best || c < best.c) best = { c: c, v: x[0], lato: x[2] }; });
      o.ag.forEach(function (a, si) { if (a.k === s.k) { var c = a.d + Math.abs(a.o - s.o) * e.f + s.d; if (c < best.c) best = { c: c, stesso: si }; } }); // stesso tratto di strada
      if (!out || best.c < out.c) out = { c: best.c, s: s, best: best };
    });
    return out;
  }
  function geoVerso(o, x) { // disegno della strada trovata da verso()
    var s = x.s, e = G.E[s.k], b = x.best, g;
    function parte(e, o1, o2) { return o1 <= o2 ? pezzo(e.g, e.cum, o1, o2) : pezzo(e.g, e.cum, o2, o1).reverse(); }
    if (b.stesso !== undefined) { var a = o.ag[b.stesso]; return { da: o.punti[b.stesso], geo: [o.punti[b.stesso]].concat(parte(e, a.o, s.o), [s.p]) }; }
    var tratti = [parte(e, b.lato ? e.L : 0, s.o)], v = b.v, giri = 0;
    while (o.viaE[v] >= 0 && giri++ < 50000) { var k = o.viaE[v], f = G.E[k], w = f.a === v ? f.b : f.a; tratti.unshift(f.a === w ? f.g : f.g.slice().reverse()); v = w; }
    var a0 = o.ag[o.seme[v]], e0 = G.E[a0.k]; tratti.unshift(parte(e0, a0.o, v === e0.a ? 0 : e0.L));
    g = [o.punti[o.seme[v]]]; tratti.forEach(function (t) { g = g.concat(t); }); g.push(s.p);
    return { da: o.punti[o.seme[v]], geo: g };
  }

  var R = null;
  function rete() {
    if (R) return R;
    R = { archi: {}, bus: {}, pezzi: {}, tempi: {} };
    KEYS.forEach(function (k) {
      var parti = unisci((D[k] || []).concat(D[k + 's'] || [])), cums = parti.map(cumula), nodi = parti.map(function () { return []; });
      var lin = k[0], v = k[1];
      Object.keys(F).forEach(function (id) {
        var f = F[id], sensi = lin === 'R' ? f.vr : f.vb; if (!sensi || sensi.indexOf(v) < 0) return;
        var b = null; parti.forEach(function (p, i) { var x = proietta(p, cums[i], f.p); if (!b || x[0] < b[0]) b = [x[0], x[1], i]; });
        if (b[0] < 150) nodi[b[2]].push({ id: k + ':' + id, f: id, o: b[1] });
      });
      parti.forEach(function (q, j) { [0, q.length - 1].forEach(function (e) { // rami (Salinella, via Lisippo): un capo che cade a metà di un altro pezzo
        parti.forEach(function (p, i) { if (i === j) return; var x = proietta(p, cums[i], q[e]); if (x[0] < 15) { var n = k + ':j' + j + e; nodi[i].push({ id: n, o: x[1] }); nodi[j].push({ id: n, o: e ? cums[j][cums[j].length - 1] : 0 }); } });
      }); });
      parti.forEach(function (p, i) {
        R.pezzi[k + i] = { path: p, cum: cums[i] };
        var tt = TEMPI[k] && TEMPI[k][i]; if (tt && Math.abs(tt[0] - cums[i][cums[i].length - 1]) < 40) R.tempi[k + i] = [[0, 0, 0]].concat(tt.slice(1)); else if (window.console) console.warn('tempi: pezzo ' + k + i + ' senza tabella');
        var n = nodi[i].sort(function (a, b) { return a.o - b.o; });
        n.forEach(function (x) { if (x.f) R.bus[x.id] = { f: x.f, k: k }; });
        for (var a = 0; a < n.length - 1; a++) {
          if (n[a].id === n[a + 1].id) continue; var m = n[a + 1].o - n[a].o;
          // ai Tamburi la Blu gira per le strade interne: la contiamo più lenta della Rossa (Antonio, 20/12/2026)
          var tam = lin === 'B' && [n[a], n[a + 1]].some(function (x) { return x.f && /^Tamburi/.test(F[x.f].q); }) && [n[a], n[a + 1]].every(function (x) { return !x.f || /^Tamburi/.test(F[x.f].q); });
          // a parità di strada la Rossa prima della Blu (Antonio: «ai Tamburi sempre meglio la Rossa, è più veloce»)
          (R.archi[n[a].id] = R.archi[n[a].id] || []).push({ a: n[a + 1].id, c: m / BUS * (tam ? 1.6 : 1) + (n[a + 1].f ? SOSTA : 0) + (lin === 'B' ? .02 : 0), m: m, k: k, pz: k + i, o1: n[a].o, o2: n[a + 1].o, tam: tam, st: !!n[a + 1].f, dub: !!(n[a + 1].f && F[n[a + 1].f].dub) });
        }
      });
    });
    // Velocità per tratto (Antonio, 21/12/2026): marcia + una perdita fissa a ogni fermata (frenata, salita e discesa, ripartenza),
    // ai Tamburi la Blu 1,6 volte più lenta. La velocità di marcia si ricava perché la media su tutta la rete faccia i 17 km/h
    // dichiarati dal Comune: così dove le fermate sono fitte (Borgo, Tamburi) si va più piano, sui tratti lunghi più forte.
    var L = 0, Lt = 0, S = 0; Object.keys(R.archi).forEach(function (id) { R.archi[id].forEach(function (ar) { L += ar.m; if (ar.tam) Lt += ar.m; if (ar.st) S++; }); });
    R.marcia = (L + .6 * Lt) / (L / VBRT - S * PERDITA);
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
    var r = rete(), dc = {}, prima = {}, come = {}, fatto = {}, coda = [], ids = Object.keys(F);
    function vicino(punti, p) { var b = [1e9, null]; punti.forEach(function (q) { var d = dist(q, p); if (d < b[0]) b = [d, q]; }); return b; }
    function metti(n, c, p, h) { if (dc[n] === undefined || c < dc[n] - 1e-9) { dc[n] = c; prima[n] = p; come[n] = h; spingi([c, n]); } }
    function spingi(x) { coda.push(x); var i = coda.length - 1; while (i) { var j = (i - 1) >> 1; if (coda[j][0] <= x[0]) break; coda[i] = coda[j]; i = j; } coda[i] = x; }
    function togli() { var t = coda[0], x = coda.pop(); if (coda.length) { var i = 0, n = coda.length; for (;;) { var l = 2 * i + 1, m = l; if (l >= n) break; if (l + 1 < n && coda[l + 1][0] < coda[l][0]) m = l + 1; if (coda[m][0] >= x[0]) break; coda[i] = coda[m]; i = m; } coda[i] = x; } return t; }
    function lontano(punti) { var m = 1e9; punti.forEach(function (q) { ids.forEach(function (id) { var d = dist(q, F[id].p); if (d < m) m = d; }); }); return m > KLONTANO; }
    var oDa = G && onda(da.punti), oA = G && onda(a.punti), agF = G && (G.agF = G.agF || {});
    function ag(id) { return agF[id] || (agF[id] = aggancia(F[id].p)); }
    function agK(s) { return KM.f[s].ag || (KM.f[s].ag = aggancia(KM.f[s].p)); }
    // fra due fermate si va per le strade, non in linea d'aria: distanze calcolate una volta e tenute
    function vicineAPiedi(chiave, p, bersagli) { // bersagli: [[id, punto, aggancio]] → [[id, metri di strada]]
      var cc = G.tra = G.tra || {}; if (cc[chiave]) return cc[chiave];
      var o = onda([p], 1200, true), out = [];
      bersagli.forEach(function (b) { var x = strada(o, b[1], b[2]); if (x && isFinite(x.c) && x.c <= 700) out.push([b[0], x.c]); });
      return (cc[chiave] = out);
    }
    function cambi(id) { var p = F[id].p, l = []; ids.forEach(function (j) { if (j !== id && dist(p, F[j].p) <= CAMBIO_A_PIEDI) l.push([j, F[j].p, G && ag(j)]); }); return G ? vicineAPiedi('c' + id, p, l) : l.map(function (b) { return [b[0], dist(p, b[1]) * DEVIA]; }); }
    function kymaVicine(id) { var l = KM.vicine[id] || []; return G ? vicineAPiedi('k' + id, F[id].p, l.map(function (b) { return [b[0], KM.f[b[0]].p, agK(b[0])]; })) : l.map(function (b) { return [b[0], b[1] * DEVIA]; }); }
    function brtVicine(s) { var l = KM.f[s].brt; return G ? vicineAPiedi('b' + s, KM.f[s].p, l.map(function (b) { return [b[0], F[b[0]].p, ag(b[0])]; })) : l.map(function (b) { return [b[0], b[1] * DEVIA]; }); }
    function daO(p, ap) { var x = strada(oDa, p, ap); return x && isFinite(x.c) ? x : null; } // dall'origine, per le strade
    function aX(p, ap) { var x = strada(oA, p, ap); return x && isFinite(x.c) ? x : null; } // fino all'arrivo, per le strade
    var kOk = KM && conBus !== false && !(vietate && vietate.RA && vietate.RR && vietate.BA && vietate.BR), kDa = kOk && lontano(da.punti), kA = kOk && lontano(a.punti);
    metti('O', 0, null, null);
    while (coda.length) {
      var e = togli(), n = e[1]; if (fatto[n]) continue; fatto[n] = true; if (n === 'X') break;
      var c = dc[n], id, salite;
      if (n === 'O') {
        if (!conBus) {
          if (G) { var bx = null, bq; a.punti.forEach(function (q) { var x = daO(q); if (x && (!bx || x.c < bx.c)) { bx = x; bq = q; } }); if (bx) metti('X', c + bx.c / PASSO, 'O', { t: 'piedi', m: bx.c / DEVIA, a: bq, w: { o: oDa, x: bx } }); }
          else { var dd = Infinity, pp; da.punti.forEach(function (q) { var x = vicino(a.punti, q); if (x[0] < dd) { dd = x[0]; pp = [q, x[1]]; } }); metti('X', c + FATICA * piedi(dd), 'O', { t: 'piedi', m: dd, da: pp[0], a: pp[1] }); }
        }
        ids.forEach(function (id) {
          if (G) { var x = daO(F[id].p, ag(id)); if (x) metti('Q0:' + id, c + x.c / PASSO, 'O', { t: 'piedi', m: x.c / DEVIA, a: F[id].p, f: id, w: { o: oDa, x: x } }); return; }
          x = vicino(da.punti, F[id].p); metti('Q0:' + id, c + FATICA * piedi(x[0]), 'O', { t: 'piedi', m: x[0], da: x[1], a: F[id].p, f: id });
        });
        if (kDa) KM.f.forEach(function (f, s) {
          if (vicino(da.punti, f.p)[0] > KPIEDI) return;
          if (G) { var x = daO(f.p, agK(s)); if (x) metti('K0:' + s, c + x.c / PASSO, 'O', { t: 'piedi', m: x.c / DEVIA, a: f.p, w: { o: oDa, x: x } }); return; }
          x = vicino(da.punti, f.p); metti('K0:' + s, c + FATICA * piedi(x[0]), 'O', { t: 'piedi', m: x[0], da: x[1], a: f.p });
        });
      } else if (n[0] === 'K') { // bus Kyma: K0/K2 a terra prima di salire (0 = verso il BRT, 2 = dopo il BRT), K3 sceso dopo il BRT; KA/KE a bordo
        var km_ = n.match(/^K([023]):(\d+)$/);
        if (km_) {
          var s = +km_[2], fase = km_[1];
          if (fase === '3') { var y = G && aX(KM.f[s].p, agK(s)); if (y) metti('X', c + y.c / PASSO, n, { t: 'piedi', m: y.c / DEVIA, da: KM.f[s].p, w: { o: oA, x: y, rev: true } }); else if (!G) { var x = vicino(a.punti, KM.f[s].p); metti('X', c + FATICA * piedi(x[0]), n, { t: 'piedi', m: x[0], da: KM.f[s].p, a: x[1] }); } }
          else KM.f[s].pas.forEach(function (pi) { var p = KM.p[pi[0]], z = fase === '0' ? (KM.f[s].brt.length ? 1 : 0) : 0; metti((fase === '0' ? 'KA' : 'KE') + z + '|' + pi[0] + ':' + pi[1], c + attesaK(p), n, { t: 'ksali', p: pi[0], i: pi[1] }); });
        } else {
          var kb = n.match(/^K([AE])(\d)\|(\d+):(\d+)$/), dir = kb[1], z = +kb[2], pi = +kb[3], i = +kb[4], p = KM.p[pi], s = p.s[i];
          if (come[n].t !== 'ksali') { // scendere
            if (dir === 'A') brtVicine(s).forEach(function (b) { metti('Q0:' + b[0], c + b[1] / PASSO, n, { t: 'kscendi', p: pi, i: i, m: b[1] / DEVIA, a: F[b[0]].p, f: b[0] }); });
            else metti('K3:' + s, c, n, { t: 'kscendi', p: pi, i: i, m: 0 });
          }
          if (i + 1 < p.s.length) { var z2 = z + (KM.f[p.s[i + 1]].brt.length ? 1 : 0); if (z2 <= (dir === 'A' ? KZONA : KZONA - 1)) metti('K' + dir + z2 + '|' + pi + ':' + (i + 1), c + (p.cum[i + 1] - p.cum[i]) / BUSK + SOSTA, n, { t: 'kbus', p: pi, i: i }); }
        }
      } else if (/^[PQ]\d:/.test(n)) { // a terra a una fermata: Q = non ancora salito, P = sceso; il numero conta le salite fatte
        id = n.slice(3); salite = +n[1]; var p = F[id].p;
        if (n[0] === 'P') { var y = G && aX(p, ag(id)), x; if (y) metti('X', c + y.c / PASSO, n, { t: 'piedi', m: y.c / DEVIA, da: p, w: { o: oA, x: y, rev: true } }); else if (!G) { x = vicino(a.punti, p); metti('X', c + FATICA * piedi(x[0]), n, { t: 'piedi', m: x[0], da: p, a: x[1] }); } if (kA) kymaVicine(id).forEach(function (b) { metti('K2:' + b[0], c + b[1] / PASSO, n, { t: 'piedi', m: b[1] / DEVIA, da: p, a: KM.f[b[0]].p }); }); }
        if (salite < 3) KEYS.forEach(function (k) { if (r.bus[k + ':' + id] && !(vietate && vietate[k])) metti('S' + (salite + 1) + '|' + k + ':' + id, c + SALITA + (salite ? CAMBIA : 0), n, { t: 'sali', k: k, f: id }); });
        if (n[0] === 'P') cambi(id).forEach(function (b) { metti('P' + salite + ':' + b[0], c + b[1] / PASSO, n, { t: 'piedi', m: b[1] / DEVIA, da: p, a: F[b[0]].p, f: b[0], cambio: true }); });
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
  function viaPiedi(s) { // il tratto a piedi per le strade: { m, da, a, geo }
    if (s.w) { var g = geoVerso(s.w.o, s.w.x); if (s.w.rev) { g.geo.reverse(); return { m: s.m, da: s.da, a: g.da, geo: g.geo }; } return { m: s.m, da: g.da, a: s.a, geo: g.geo }; }
    if (G && s.da && s.a) { var o = onda([s.da], 3000), x = strada(o, s.a); if (x && isFinite(x.c)) return { m: x.c / DEVIA, da: s.da, a: s.a, geo: geoVerso(o, x).geo }; } // cambi: si ricalcola per le strade
    return { m: s.m, da: s.da, a: s.a, geo: [s.da, s.a] };
  }
  function tratti(passi) {
    var out = [], bus = null;
    passi.forEach(function (s) {
      if (s.t === 'piedi') { var w = viaPiedi(s), u = out[out.length - 1]; if (u && u.t === 'piedi') { u.m += w.m; u.a = w.a; u.f = s.f; u.geo = u.geo.concat(w.geo); } else out.push({ t: 'piedi', m: w.m, da: w.da, a: w.a, f: s.f, geo: w.geo }); }
      else if (s.t === 'sali') { bus = { t: 'bus', k: s.k, da: s.f, ferm: 0, m: 0, min: 0, fb: [0, 0], geo: [] }; out.push(bus); }
      else if (s.t === 'bus') { bus.m += s.ar.m; bus.min += minArco(s.ar); var fb = forbice(s.ar); bus.fb[0] += fb[0]; bus.fb[1] += fb[1]; if (R.bus[s.ar.a]) bus.ferm++; var pz = R.pezzi[s.ar.pz]; bus.geo = bus.geo.concat(pezzo(pz.path, pz.cum, s.ar.o1, s.ar.o2)); }
      else if (s.t === 'scendi') { bus.a = s.f; }
      else if (s.t === 'ksali') { bus = { t: 'kyma', p: s.p, i0: s.i, i1: s.i, m: 0, geo: [] }; out.push(bus); }
      else if (s.t === 'kbus') { var pk = KM.p[s.p]; bus.i1 = s.i + 1; bus.m += pk.cum[s.i + 1] - pk.cum[s.i]; bus.geo = bus.geo.concat(pk.g.slice(pk.v[s.i], pk.v[s.i + 1] + 1)); }
      else if (s.t === 'kscendi') { if (s.m > 15) { var w2 = viaPiedi({ m: s.m, da: KM.f[KM.p[s.p].s[s.i]].p, a: s.a }); out.push({ t: 'piedi', m: w2.m, da: w2.da, a: w2.a, f: s.f, geo: w2.geo }); } }
    });
    out.forEach(function (t) { if (t.t !== 'bus') return; var k2 = (t.k[0] === 'R' ? 'B' : 'R') + t.k[1]; t.altra = corsa(k2, t.da, t.a); t.k2 = k2; }); // anche l'altra linea va bene?
    return out.filter(function (t) { return t.t === 'bus' || t.m > 15; });
  }
  function firma(o) { return o.tratti.map(function (t) { return t.t === 'bus' ? (insieme(t) ? 'RB' + t.k[1] : t.k) + t.da + '-' + t.a : t.t === 'kyma' ? 'K' + KM.p[t.p].l : ''; }).join('|'); }
  function opzioni(da, a) {
    var tutte = [], viste = {};
    function prova(v) { var o = cerca(da, a, v, true); if (!o || viste[firma(o)]) return o; viste[firma(o)] = 1; tutte.push(o); return o; }
    var b = prova(null);
    if (b) b.tratti.forEach(function (t) { if (t.t !== 'bus') return; var v = {}; v[t.k] = 1; var o = prova(v); if (o) o.tratti.forEach(function (u) { if (u.t === 'bus' && u.k !== t.k) { var w = {}; w[t.k] = 1; w[u.k] = 1; prova(w); } }); });
    var aPiedi = cerca(da, a, { RA: 1, RR: 1, BA: 1, BR: 1 }, false);
    tutte.sort(function (x, y) { return x.c - y.c; });
    function camm(o) { return o.tratti.reduce(function (s, t) { return s + (t.t === 'piedi' ? t.m : 0); }, 0); }
    function linK(o) { return o.tratti.filter(function (t) { return t.t === 'kyma'; }).map(function (t) { return KM.p[t.p].l; }).join(','); }
    tutte = tutte.filter(function (o, i) { return !tutte.slice(0, i).some(function (q) { return linK(q) && linK(q) === linK(o) && o.c - q.c < 5; }); }); // stesso bus Kyma, quasi stesso percorso: una scheda sola
    if (aPiedi) tutte = tutte.filter(function (o) { return camm(o) < camm(aPiedi); }); // un bus che fa camminare quanto andare a piedi non è una soluzione
    function mezzi(o) { return o.tratti.filter(function (t) { return t.t !== 'piedi'; }).length; }
    tutte = tutte.filter(function (o, i) { return i === 0 || !(mezzi(o) > mezzi(tutte[0]) && camm(o) >= camm(tutte[0]) - 80); }); // più cambi e non meno a piedi: non è un'alternativa (Antonio, 21/12/2026)
    tutte = tutte.filter(function (o, i) { return i === 0 || (o.c <= tutte[0].c * 1.3 + 3 && camm(o) <= camm(tutte[0]) + 400 && (!aPiedi || o.c < aPiedi.c)); }).slice(0, 3); // alternative solo se sensate
    return { bus: tutte, piedi: aPiedi };
  }

  // ---------- strade, civici, luoghi, fermate ----------
  var KM = null, CENTRO = [40.4705, 17.2425], VIE = null, LUO = null, PUNTI = null, caricando = null;
  function dec(a, i) { return [(a[i] + 4000000) / 1e5, (a[i + 1] + 1700000) / 1e5]; }
  // Si carica a pezzi (peso): prima strade e luoghi, che bastano per i suggerimenti; civici, rete a piedi e bus Kyma arrivano intanto, e il percorso li aspetta.
  var caricaRete = null, caricaCivici = null, daRinfrescare = [];
  function carica() {
    if (caricando) return caricando;
    caricando = fetch('cerca.json?v=20261221a').then(function (r) { return r.json(); }).then(function (j) {
      PUNTI = [];
      VIE = j.v.map(function (v) { var p = []; for (var i = 0; i < v[1].length; i += 2) { var q = dec(v[1], i); p.push(q); PUNTI.push([q, v[0], v[2]]); } return { n: v[0], z: v[2], punti: p, civ: leggiCivici(v[3]), w: parole(v[0] + ' ' + (v[4] || '')) }; });
      LUO = j.l.map(function (l) { return { n: l[0], et: l[1], p: dec(l, 2), z: l[4], ov: l[5], w: parole(l[0]), we: parole(l[1] + ' ' + l[4]) }; });
    }).catch(function () { VIE = []; LUO = []; PUNTI = []; });
    caricaCivici = caricando.then(function () { return fetch('civici.json?v=20261220'); }).then(function (r) { return r.json(); }).then(function (c) { VIE.forEach(function (v, i) { if (c[i]) v.civ = leggiCivici(c[i]); }); civiciPronti = true; daRinfrescare.forEach(function (f) { f(); }); }).catch(function () { civiciPronti = true; });
    caricaRete = Promise.all([fetch('piedi.json?v=20261220b').then(function (r) { return r.json(); }).then(leggiPiedi).catch(function () { G = null; }), fetch('kyma.json?v=20261221b').then(function (r) { return r.json(); }).then(leggiKyma).catch(function () { KM = null; })]).then(function () { retePronta = true; });
    return caricando;
  }
  var civiciPronti = false, retePronta = false;
  function tutto() { return carica().then(function () { return Promise.all([caricaRete, caricaCivici]); }); }
  function norma(t) { return String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`]/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  var ABBR = { v: 'via', vle: 'viale', cso: 'corso', pza: 'piazza', pzza: 'piazza', p: 'piazza', ple: 'piazzale', lgo: 'largo', s: 'san', ss: 'santissimi', sta: 'santa', sto: 'santo', ist: 'istituto', osp: 'ospedale' };
  var VUOTE = { via: 1, viale: 1, corso: 1, piazza: 1, piazzale: 1, vico: 1, vicolo: 1, largo: 1, lungomare: 1, strada: 1, scesa: 1, passeggiata: 1, circonvallazione: 1, contrada: 1, traversa: 1, di: 1, del: 1, della: 1, dello: 1, dei: 1, degli: 1, delle: 1, d: 1, da: 1, e: 1, la: 1, il: 1, lo: 1, a: 1, al: 1, alla: 1, l: 1, n: 1 };
  var TIPI = { via: 1, viale: 1, corso: 1, piazza: 1, piazzale: 1, vico: 1, vicolo: 1, largo: 1, lungomare: 1, strada: 1, scesa: 1, passeggiata: 1, circonvallazione: 1, contrada: 1 };
  function parole(t) { return norma(t).split(' ').filter(function (x) { return x && !VUOTE[x]; }); }
  function domanda(testo) { // parole cercate e numero civico
    var t = norma(testo).replace(/\b(v le|c so|p za|p zza|p le)\b/g, function (x) { return x.replace(' ', ''); }).replace(/(\d) ([a-z])$/, '$1$2'); // «12/A» → «12a»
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
      var p2 = p === 'san' ? 's' : p === 'santissimi' ? 'ss' : null; // «s» nei nomi («S.r.l.», «Barney's») non è sempre «san»
      w.forEach(function (x, j) { if (usate[j]) return; var s = x === p || x === p2 ? 3 : x.indexOf(p) === 0 ? (ultima || p.length > 3 ? 2 : 1.2) : p.length >= 5 && (lev1(p, x) || lev1(p, x.slice(0, p.length))) ? 1 : 0; if (s > best) { best = s; bj = j; } });
      if (!best && extra) extra.forEach(function (x) { if (!best && (x === p || (p.length > 2 && x.indexOf(p) === 0))) best = .8; });
      if (!best) return 0; if (bj >= 0) usate[bj] = 1; tot += best;
    }
    return tot + (w.length && q[0] && w[0].indexOf(q[0]) === 0 ? 1 : 0) - w.length * .05;
  }
  function nomeF(id) { var f = F[id]; return f.s + (f.t === 'capolinea' ? ' (capolinea)' : f.dub ? ', ' + f.t : f.t ? ' ' + f.t : ''); }
  function lineeF(id) { var l = F[id].l; return l === 'RB' ? 'Rossa e Blu' : l === 'R' ? 'Rossa' : 'Blu'; }
  function civico(v, q) { // il civico cercato o, se manca, quello col numero più vicino sullo stesso lato (pari o dispari)
    if (!v.civ.length) return null;
    var es = v.civ.filter(function (x) { return norma(x.n).replace(/ /g, '') === q; })[0]; if (es) return { n: es.n, p: es.p, esatto: true };
    var num = parseInt(q, 10), best = null;
    v.civ.forEach(function (x) { var k = parseInt(x.n, 10); if (isNaN(k)) return; var d = Math.abs(k - num) + (k % 2 !== num % 2 ? 1000 : 0); if (!best || d < best.d) best = { d: d, x: x }; });
    if (!best || best.d > 1020) return null; if (best.d === 0 && /^\d+$/.test(q)) return { n: best.x.n, p: best.x.p, esatto: true };
    return { n: best.x.n, p: best.x.p };
  }
  var QUI = null; // l'ultima posizione data dal telefono, tenuta solo nella pagina
  function rif() { if (QUI) return { p: QUI, k: 6000 }; try { if (!P.hidden && map.getZoom() >= 14.5) { var c = map.getCenter(); return { p: [c.lat, c.lng], k: 6000 }; } } catch (e) {} return { p: CENTRO, k: 20000 }; }
  function soloTipo(tipo, pref) { // scritto solo «corso» o «via»: le strade di quel tipo, le più vicine prima (la lista non si svuota mai mentre si scrive)
    var r = rif(); return (VIE || []).filter(function (v) { var w = norma(v.n).split(' '); return w[0] === tipo && (!pref || w.slice(1).some(function (x) { return x.indexOf(pref) === 0; })); }).map(function (v) { return { tipo: 'via', n: v.n, sub: 'Strada · ' + v.z, punti: v.punti, s: Math.min(v.punti.length, 60) / 120 - dist(v.punti[v.punti.length >> 1], r.p) / r.k }; }).sort(function (a, b) { return b.s - a.s; }).filter(function (x, i, l) { return !i || l[i - 1].n !== x.n; }).slice(0, 8);
  }
  function trova(testo, senzaCivico) {
    var R0 = rif(), t0 = norma(testo).split(' ').map(function (x) { return ABBR[x] || x; }); if (t0.length === 1 && TIPI[t0[0]]) return soloTipo(t0[0]); if (t0.length === 2 && TIPI[t0[0]] && t0[1].length === 1 && !/\d/.test(t0[1])) return soloTipo(t0[0], t0[1]);
    var q = domanda(senzaCivico ? testo + ' ,' : testo), out = [];
    if (senzaCivico) { q.civ = null; q.w = norma(testo).split(' ').filter(function (x) { return x && !VUOTE[x]; }).map(function (x) { return ABBR[x] || x; }); } if (!q.w.length || q.w.join('').length < 2) return q.civ && !senzaCivico ? trova(testo, true) : [];
    (VIE || []).forEach(function (v) {
      var s = punteggio(q.w, v.w, null); if (!s) return;
      if (q.tipo) s += norma(v.n).split(' ')[0] === q.tipo ? 2 : -.5; // «corso Italia» prima di «piazza Italia»
      s += Math.min(v.punti.length, 60) / 120 - dist(v.punti[v.punti.length >> 1], R0.p) / R0.k; // a parità, le strade più lunghe e più vicine al centro
      var c = q.civ && civico(v, q.civ);
      if (c && c.esatto) out.push({ tipo: 'civico', n: v.n + ' ' + c.n, sub: 'Numero civico · ' + v.z, punti: [c.p], s: s + 1.5 });
      else if (c) out.push({ tipo: 'civico', n: v.n + ' ' + c.n, sub: 'Il ' + q.civ + ' non c\'è nell\'archivio: il più vicino · ' + v.z, punti: [c.p], s: s + 1.2 });
      else out.push({ tipo: 'via', n: v.n, sub: (q.civ ? 'Strada (il civico ' + q.civ + ' non è sulla mappa)' : 'Strada') + ' · ' + v.z, punti: v.punti, civMancante: q.civ, s: s + .3 });
    });
    (LUO || []).forEach(function (l) { var s = punteggio(q.w, l.w, l.we); if (s && q.tipo) s -= .8; if (s && q.w.some(function (p) { return l.we.indexOf(p) >= 0; })) s += 1; if (s) s -= dist(l.p, R0.p) / R0.k + (l.ov ? .6 : 0); if (s) out.push({ tipo: 'luogo', n: l.n, sub: l.et.charAt(0).toUpperCase() + l.et.slice(1) + ' · ' + l.z, punti: [l.p], s: s + (l.et === 'quartiere' ? 1.5 : 0) }); });
    var gia = {}; Object.keys(F).forEach(function (id) {
      var f = F[id], s = punteggio(q.w, parole(nomeF(id)), parole(f.q + ' fermata brt')); if (!s) return; var t = norma(nomeF(id));
      if (gia[t]) { gia[t].punti.push(f.p); return; }
      out.push(gia[t] = { tipo: 'fermata', n: nomeF(id), sub: (f.dub ? 'Fermata BRT segnalata, da verificare · ' : 'Fermata BRT · ') + lineeF(id) + ' · ' + f.q, punti: [f.p], s: s - .2 });
    });
    if (q.civ && !senzaCivico && !out.some(function (x) { return x.tipo !== 'via'; })) { var o2 = trova(testo, true); if (o2.length) return o2; } // «Strada 104»: il numero fa parte del nome
    var visti = {}; return out.sort(function (a, b) { return b.s - a.s || a.n.length - b.n.length; }).filter(function (x) { var k = norma(x.n + x.sub); if (visti[k]) return false; return (visti[k] = 1); }).slice(0, 8);
  }
  function leggiCivici(c) { // «n dlat dlon;…», differenze dal civico prima (ANNCSU e OpenStreetMap)
    if (!c) return []; if (typeof c !== 'string') return c.map(function (x) { return { n: x[0], p: dec(x, 1) }; });
    var la = 0, lo = 0; return c.split(';').map(function (x) { var t = x.split(' '); la += +t[1]; lo += +t[2]; return { n: t[0], p: dec([la, lo], 0) }; });
  }
  function leggiKyma(j) { // linee Kyma (open data GTFS): fermate, percorsi, fermate BRT a due passi
    var f = j.f.map(function (x) { return { n: x[0], p: dec(x, 1), pas: [], brt: [] }; }), vicine = {};
    var p = j.p.map(function (x, pi) {
      var g = []; for (var i = 0; i < x[4].length; i += 2) g.push(dec(x[4], i));
      var cg = cumula(g); x[2].forEach(function (s, i) { f[s].pas.push([pi, i]); });
      return { l: x[0], verso: x[1], s: x[2], v: x[3], g: g, cum: x[3].map(function (v) { return cg[v]; }), corse: x[5], tm: x[6], ogni: x[7], dep: x[8] || [] };
    });
    f.forEach(function (x, s) { Object.keys(F).forEach(function (id) { var d = dist(x.p, F[id].p); if (d <= KVICINO) { x.brt.push([id, d]); (vicine[id] = vicine[id] || []).push([s, d]); } }); });
    KM = { f: f, p: p, vicine: vicine, fonte: j.fonte, sv: j.sv || [], cal: j.cal || {} };
  }
  function vicinoA(p) { // nome della strada più vicina a un punto
    var b = null, bd = 1e9; (PUNTI || []).forEach(function (x) { var d = dist(x[0], p); if (d < bd) { bd = d; b = x; } });
    return b && bd < 250 ? { n: b[1], z: b[2] } : null;
  }
  function punto(p, come) {
    var spostato = false;
    if (G) { var ag = aggancia(p); if (ag && ag[0].d > 120 && !(ag[0].oltre && ag[0].d > 300)) { p = ag[0].q || p; spostato = true; } } // in mare o in un campo: si parte dalla strada più vicina
    var v = vicinoA(p); if (spostato) return { tipo: 'punto', n: (come ? come + ' · ' : '') + (v ? 'vicino a ' + v.n : 'strada più vicina'), sub: v ? v.z : '', punti: [p], spostato: true }; return { tipo: 'punto', n: (come ? come + ' · ' : '') + (v ? 'vicino a ' + v.n : 'punto sulla mappa'), sub: v ? v.z : '', punti: [p] };
  }

  // ---------- interfaccia ----------
  var css = '' +
    // il pulsante come «Tutte le fermate» (Antonio, 20/12/2026)
    '#perc-apri{position:absolute;z-index:900;left:10px;bottom:calc(72px + env(safe-area-inset-bottom,0px));display:flex;align-items:center;gap:9px;min-height:44px;height:44px;padding:0 14px 0 12px;border:0;border-radius:999px;background:rgba(11,11,12,.94);color:var(--ink);box-shadow:0 0 0 1px var(--line),0 8px 24px rgba(0,0,0,.5);text-align:left;cursor:pointer;font-family:var(--testo);transition:opacity .25s,transform .2s}' +
    '#perc-apri:hover{box-shadow:0 0 0 1px var(--ink-2),0 8px 24px rgba(0,0,0,.5)}#perc-apri svg{flex:none}#perc-apri b{display:block;font:600 14.5px/1 var(--testo);white-space:nowrap}#perc-apri .fr{font-size:18px;line-height:1;color:var(--rosso-vivo);margin-left:2px}' +
    '#perc-apri.via{opacity:0;transform:translateY(10px);pointer-events:none}#perc-apri.velato{opacity:.3}@media (max-width:350px){#perc-apri{padding:0 10px;gap:7px}#perc-apri .fr{display:none}}' +
    '#perc{position:fixed;z-index:2600;left:0;right:0;top:var(--bh);max-height:min(calc(100% - var(--bh)),56vh);display:flex;flex-direction:column;background:var(--bg);color:var(--ink);box-shadow:0 1px 0 var(--line),0 14px 30px rgba(0,0,0,.55);font-family:var(--testo)}' +
    '#perc[hidden],#perc-tocca[hidden]{display:none}#perc .pt{display:flex;align-items:center;gap:8px;padding:10px 12px 4px 14px}#perc .pt b{flex:1;font:400 21px/1.1 var(--titoli)}' +
    '#perc .x{width:40px;height:40px;border:0;border-radius:50%;background:var(--surface-2);color:var(--ink);font-size:22px;cursor:pointer}' +
    '#perc form{position:relative;display:grid;grid-template-columns:22px 1fr 40px;gap:6px 8px;align-items:center;padding:4px 12px 12px 14px}' +
    '#perc .rot{grid-column:1;grid-row:1/span 2;align-self:stretch;display:flex;flex-direction:column;justify-content:space-around;align-items:center;background:linear-gradient(var(--ink-2),var(--ink-2)) center/2px 34% no-repeat}#perc .rot i{width:22px;height:22px;border-radius:50%;background:var(--ink);color:var(--bg);font:700 11.5px/22px var(--mono);text-align:center;font-style:normal}' +
    '#perc .cmp{position:relative;grid-column:2}#perc label{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}' +
    '#perc input{box-sizing:border-box;width:100%;height:44px;padding:0 38px 0 12px;border:0;border-radius:10px;background:var(--surface-2);color:var(--ink);font:16px var(--testo);box-shadow:0 0 0 1px var(--line);text-overflow:ellipsis}#perc input::placeholder{color:var(--ink-2);opacity:1}#perc input:focus{outline:0;box-shadow:0 0 0 2px var(--blu-chiaro)}' +
    '#perc .canc{position:absolute;right:4px;top:4px;width:36px;height:36px;border:0;border-radius:8px;background:transparent;color:var(--ink-2);cursor:pointer;font-size:19px}#perc .canc[hidden]{display:none}' +
    '#perc .azzera{min-height:36px;padding:0 12px;border:0;border-radius:999px;background:transparent;color:var(--ink-2);font:600 13px var(--testo);cursor:pointer;text-decoration:underline;text-underline-offset:3px}#perc .azzera:hover{color:var(--ink)}#perc .azzera[hidden]{display:none}#perc .scambia{grid-column:3;grid-row:1/span 2;align-self:center;width:40px;height:40px;border:0;border-radius:50%;background:var(--surface-2);color:var(--ink);font-size:19px;cursor:pointer;box-shadow:0 0 0 1px var(--line)}' +
    '#perc .sug{position:absolute;z-index:5;left:-30px;right:-48px;top:100%;margin:4px 0 0;padding:4px;list-style:none;background:var(--surface);border-radius:12px;box-shadow:0 0 0 1px var(--line),0 12px 28px rgba(0,0,0,.6);max-height:52vh;overflow:auto}' +
    '#perc .sug li{display:flex;gap:10px;align-items:center;padding:8px 10px;border-radius:8px;cursor:pointer;font-size:15px;line-height:1.25}#perc .sug li:hover,#perc .sug li.su{background:var(--surface-2)}#perc .sug li.info{cursor:default;color:var(--ink-2);font-size:13.5px}#perc .sug li.info:hover{background:none}' +
    '#perc .sug .ic{flex:none;width:28px;height:28px;border-radius:50%;background:var(--surface-2);display:flex;align-items:center;justify-content:center;font-size:14px;color:var(--ink-2)}#perc .sug li.su .ic,#perc .sug li:hover .ic{background:var(--bg)}#perc .sug .ic.speciale{color:var(--blu-chiaro)}' +
    '#perc .sug small{display:block;color:var(--ink-2);font-size:12.5px;margin-top:1px}' +
    '#perc .ris{overflow:auto;padding:0 14px 16px;border-top:1px solid var(--line)}#perc .ris:empty{display:none}' +
    '#perc .op{margin:12px 0 0;padding:12px 12px 10px;border-radius:14px;background:var(--surface);box-shadow:0 0 0 1px var(--line);cursor:pointer}#perc .op.on{box-shadow:0 0 0 2px var(--ink-2)}#perc .dubf{display:block;margin-top:2px;font:500 11px/1.3 var(--mono);font-style:normal;color:var(--ink-2)}#perc .op:not(.on) ol,#perc .op:not(.on) .oggi{display:none}#perc .op:not(.on) h3{margin:0}#perc .op:not(.on) h3:after{content:"Tocca per i dettagli";display:block;margin-top:6px;font:500 11px/1 var(--mono);letter-spacing:.06em;text-transform:uppercase;color:var(--ink-2)}' +
    '#perc .op h3{margin:0 0 10px;font:400 13.5px/1.3 var(--testo);color:var(--ink-2)}#perc .op h3 em{display:block;margin:0 0 6px;font:500 11px/1 var(--mono);letter-spacing:.08em;text-transform:uppercase;font-style:normal;color:var(--ink-2)}#perc .lin{display:flex;flex-wrap:wrap;align-items:center;gap:6px}#perc .lin .fr{color:var(--ink-2);font-size:17px;line-height:1}#perc .som{display:block;margin-top:7px}#perc .som .tempo{color:var(--ink);font-weight:700}#perc .som .dur{font-weight:400;color:var(--ink-2)}' +
    '#perc .cp{display:inline-block;padding:3px 9px;border-radius:999px;font:700 13px/1.3 var(--testo);white-space:nowrap;vertical-align:baseline}#perc .cp.R{background:#CC1417;color:#fff}#perc .cp.B{background:var(--blu-chiaro);color:#0b0b0c}#perc .cp.K{background:#f4f4f5;color:#0b0b0c}#perc .o{color:var(--ink-2);font-size:12.5px}' +
    '#perc .perc-link{margin:12px 0 0;min-height:40px;padding:0 14px;border:0;border-radius:999px;background:var(--surface-2);color:var(--ink);font:600 13.5px var(--testo);cursor:pointer;box-shadow:0 0 0 1px var(--line)}#perc .oggi{margin:8px 0 0;padding:8px 0 0;border-top:1px solid var(--line);font-size:12.5px;line-height:1.4;color:var(--ink-2)}' +
    '#perc ol{margin:0;padding:0;list-style:none}#perc ol li{position:relative;padding:0 0 12px 30px;font-size:14.5px;line-height:1.35;min-height:20px}#perc ol li:last-child{padding-bottom:2px}#perc ol li:before{content:"";position:absolute;left:9px;top:10px;bottom:-10px;border-left:2px dotted var(--ink-2)}#perc ol li:last-child:before{display:none}' +
    '#perc ol li i{position:absolute;z-index:1;left:3px;top:3px;width:14px;height:14px;border-radius:50%;background:var(--surface);box-shadow:inset 0 0 0 2px var(--ink-2);font-style:normal}#perc ol li.capo i{left:0;top:0;width:20px;height:20px;background:var(--ink);color:var(--bg);box-shadow:none;font:700 11px/20px var(--mono);text-align:center}#perc ol li b{font-weight:600}' +
    '#perc ol li.R i{background:#CC1417;box-shadow:none}#perc ol li.B i{background:var(--blu-chiaro);box-shadow:none}#perc ol li.RB i{background:linear-gradient(90deg,#CC1417 50%,#8ea0e6 50%);box-shadow:none}#perc ol li.K i{background:#f4f4f5;box-shadow:none}' +
    '#perc ol li.giu.R i{background:var(--surface);box-shadow:inset 0 0 0 3px #CC1417}#perc ol li.giu.B i,#perc ol li.giu.RB i{background:var(--surface);box-shadow:inset 0 0 0 3px var(--blu-chiaro)}#perc ol li.giu.K i{background:var(--surface);box-shadow:inset 0 0 0 3px #f4f4f5}' +
    '#perc ol li.K:before{left:8px;border-left:4px solid #f4f4f5}#perc ol li.R:before{left:8px;border-left:4px solid #CC1417}#perc ol li.B:before,#perc ol li.RB:before{left:8px;border-left:4px solid var(--blu-chiaro)}#perc ol li.giu:before{left:9px;border-left:2px dotted var(--ink-2)}' +
    '#perc ol small{display:block;margin-top:2px;color:var(--ink-2);font-size:12.5px}#perc ol .az{color:var(--ink-2)}#perc ol li.p{color:var(--ink-2);font-size:13.5px}#perc ol .dir{display:block;margin-top:4px}#perc ol .dir .cp{margin-right:3px;padding:1px 8px;font-size:12px}' +
    '#perc .perc-f{display:inline;text-align:left;color:var(--ink);font:inherit;font-weight:600;text-decoration:underline;text-decoration-color:var(--line);text-decoration-thickness:1px;text-underline-offset:3px;cursor:pointer;background:none;border:0;padding:0}#perc .perc-f:hover{text-decoration-color:var(--ink)}' +
    '#perc .nota{margin:12px 0 0;font-size:12.5px;line-height:1.45;color:var(--ink-2)}#perc .nota b{color:var(--ink)}#perc details.nota summary{cursor:pointer;padding:4px 0}#perc details.nota p{margin:6px 0 0}#perc .vuoto{margin:14px 0 0;font-size:14.5px;color:var(--ink-2)}#perc .vuoto b{color:var(--ink)}' +
    '#perc-tocca{position:fixed;z-index:2650;left:50%;top:calc(var(--bh) + 12px);transform:translateX(-50%);display:flex;align-items:center;gap:12px;padding:8px 8px 8px 16px;border-radius:999px;background:rgba(11,11,12,.96);color:var(--ink);box-shadow:0 0 0 1px var(--line),0 8px 24px rgba(0,0,0,.5);font:600 14.5px/1.2 var(--testo);white-space:nowrap}#perc-tocca button{border:0;border-radius:999px;background:var(--surface-2);color:var(--ink);font:600 13px var(--testo);padding:8px 12px;cursor:pointer}' +
    '.perc-scegli{font-family:var(--testo);display:flex;flex-direction:column;gap:6px;min-width:150px}.perc-scegli small{color:#52525b;font-size:12px}.perc-scegli button{border:0;border-radius:8px;background:#0b0b0c;color:#f4f4f5;font:600 14px var(--testo);padding:9px 12px;cursor:pointer;text-align:left}' +
    'body.perc-on .scelta,body.perc-on #invito,body.perc-on #cond-M{opacity:0;pointer-events:none}body.perc-scegli #perc{display:none}body.perc-scegli #mappa{cursor:crosshair}' +
    'body.perc-map #mappa .leaflet-overlay-pane path:not(.perc-l){opacity:.22}body.perc-map #mappa .leaflet-marker-pane .leaflet-marker-icon:not(.perc-m){display:none}body.perc-on #mappa .leaflet-marker-pane .leaflet-marker-icon:not(.perc-m){pointer-events:none}' +
    '.perc-cambio{width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;color:#f4f4f5;font:700 15px/26px var(--testo);text-align:center;text-shadow:0 0 3px rgba(11,11,12,.8);box-shadow:0 0 0 3px #f4f4f5,0 0 0 5px rgba(11,11,12,.9)}' +
    '.perc-pin{width:28px;height:28px;margin:-14px 0 0 -14px;border-radius:50%;background:var(--ink);color:var(--bg);font:700 13px/28px var(--mono);text-align:center;box-shadow:0 0 0 3px rgba(11,11,12,.9);cursor:grab}' +
    '#perc .quando{padding:0 14px 12px}#perc .q-b{min-height:36px;padding:0 14px;border:0;border-radius:999px;background:var(--surface-2);color:var(--ink);font:600 13.5px var(--testo);cursor:pointer;box-shadow:0 0 0 1px var(--line)}' +
    '#perc .q-s{display:flex;flex-wrap:nowrap;align-items:center;gap:8px;margin-top:8px}#perc .q-s input{flex:0 0 auto;width:8em}#perc .q-s select{flex:0 1 auto;min-width:0}#perc .q-s select,#perc .q-s input{min-height:40px;padding:0 10px;border:0;border-radius:10px;background:var(--surface-2);color:var(--ink);font:500 15px var(--testo);color-scheme:dark}#perc .q-s .q-ora{min-height:40px;padding:0 12px;border:0;background:none;color:var(--ink-2);font:600 13.5px var(--testo);text-decoration:underline;cursor:pointer}' +
    '#perc .avv-b{padding:4px 0;border:0;background:none;color:var(--ink-2);font:inherit;text-align:left;cursor:pointer;text-decoration:underline;text-decoration-color:var(--line);text-underline-offset:3px}#perc .avv-b b{color:var(--ink)}' +
    '#perc-avv-velo{position:fixed;inset:0;z-index:3000;background:rgba(0,0,0,.55)}#perc-avv{position:fixed;z-index:3001;left:0;right:0;bottom:0;max-height:88vh;display:flex;flex-direction:column;background:var(--surface);border-top:1px solid var(--line);border-radius:18px 18px 0 0;padding:10px 16px calc(16px + env(safe-area-inset-bottom,0px));color:var(--ink);font-family:var(--testo)}#perc-avv[hidden],#perc-avv-velo[hidden]{display:none}' +
    '#perc-avv .man{display:block;width:40px;height:4px;border-radius:2px;background:#3f3f46;margin:0 auto 12px}#perc-avv h4{margin:0 0 8px;font:400 24px/1.1 var(--titoli);letter-spacing:.01em}#perc-avv .avv-c{overflow:auto;font-size:14.5px;line-height:1.45;color:var(--ink-2)}#perc-avv .avv-c b{color:var(--ink)}#perc-avv .avv-c a{color:var(--ink)}' +
    '#perc-avv h5{margin:14px 0 2px;font:600 15px/1.3 var(--testo);color:var(--ink)}#perc-avv p{margin:0 0 6px}#perc-avv .avv-f{margin-top:12px;padding-top:10px;border-top:1px solid var(--line)}#perc-avv .avv-ok{flex:none;margin-top:12px;min-height:46px;border:0;border-radius:999px;background:var(--ink);color:var(--bg);font:700 15px var(--testo);cursor:pointer}' +
    '@media (min-width:900px){#perc-avv{left:50%;right:auto;bottom:auto;top:50%;transform:translate(-50%,-50%);width:520px;max-height:84vh;border:1px solid var(--line);border-radius:18px;padding:20px 22px 20px}#perc-avv .man{display:none}}' +
    '#perc .ind,#perc .det-b{display:none}' +
    '@media (max-width:899px){#perc:not(.det) .op ol,#perc:not(.det) .oggi,#perc:not(.det) .sec{display:none}#perc:not(.det) .op h3{margin:0}#perc .ris .op.op h3:after{display:none}#perc:not(.det) .det-b{display:inline-flex;align-items:center;gap:6px;min-height:36px;margin:8px 0 -4px;padding:0 14px;border:0;border-radius:999px;background:var(--surface-2);color:var(--ink);font:600 13px var(--testo);cursor:pointer;box-shadow:0 0 0 1px var(--line)}#perc.det{bottom:0;max-height:none}#perc.det form,#perc.det .quando,#perc.det .pt b,#perc.det .azzera,#perc.det .x,#perc.det .op:not(.on){display:none}#perc.det .pt{padding:10px 14px 10px}#perc.det .ris{flex:1;padding-bottom:calc(20px + env(safe-area-inset-bottom,0px))}#perc.det .op{cursor:default}#perc.det .ind{display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:0 16px 0 12px;border:0;border-radius:999px;background:var(--surface-2);color:var(--ink);font:600 14px var(--testo);cursor:pointer;box-shadow:0 0 0 1px var(--line)}}' +
    '@media (min-width:900px){#perc{right:auto;left:12px;top:calc(var(--bh) + 12px);width:390px;max-height:calc(100% - var(--bh) - 24px);border-radius:16px}#perc-apri{left:24px;bottom:78px}#perc .sug{right:0}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var btn = document.createElement('button'); btn.type = 'button'; btn.id = 'perc-apri'; btn.setAttribute('aria-label', 'Come ci arrivo: cerca un percorso');
  btn.innerHTML = '<svg width="20" height="20" viewBox="0 0 26 26" aria-hidden="true"><circle cx="6" cy="6" r="3" fill="#0b0b0c" stroke="#f4f4f5" stroke-width="2"/><path d="M6 9.5v5a4 4 0 0 0 4 4h6" fill="none" stroke="#8ea0e6" stroke-width="3"/><path d="M16 18.5h3" stroke="#CC1417" stroke-width="3"/><circle cx="20.5" cy="18.5" r="3" fill="#0b0b0c" stroke="#CC1417" stroke-width="2"/></svg><b>Come ci arrivo?</b><span class="fr" aria-hidden="true">→</span>';
  el('cornice').appendChild(btn);
  var P = document.createElement('section'); P.id = 'perc'; P.hidden = true; P.setAttribute('aria-label', 'Come ci arrivo: percorso fra due punti di Taranto');
  function campo(c, t) { return '<div class="cmp ' + c + '"><label for="perc-' + c + '">' + t + '</label><input id="perc-' + c + '" placeholder="' + t + ': via, civico, luogo" enterkeyhint="' + (c === 'da' ? 'next' : 'search') + '" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="button" class="canc" data-c="' + c + '" aria-label="Cancella" hidden>×</button><ul class="sug" hidden></ul></div>'; }
  P.innerHTML = '<div class="pt"><button type="button" class="ind"><span aria-hidden="true">←</span> Torna alla mappa</button><b>Come ci arrivo?</b><button type="button" class="azzera" hidden>Azzera</button><button type="button" class="x" aria-label="Chiudi">×</button></div>' +
    '<form autocomplete="off" onsubmit="return false"><span class="rot" aria-hidden="true"><i>A</i><i>B</i></span>' + campo('da', 'Parto da') + '<button type="button" class="scambia" aria-label="Scambia partenza e arrivo" title="Scambia">⇅</button>' + campo('a', 'Vado a') + '</form><div class="quando"><button type="button" class="q-b" aria-expanded="false"><span aria-hidden="true">◷</span> <span class="q-t">Parti adesso</span></button><div class="q-s" hidden><select class="q-g" aria-label="Giorno feriale o festivo"></select><input type="time" class="q-o" aria-label="Ora" step="300"><button type="button" class="q-ora">Adesso</button></div></div><div class="ris" aria-live="polite"></div>';
  document.body.appendChild(P);
  // giorno e ora: «Parti adesso», oppure un'ora scelta in un giorno feriale o festivo (21/12/2026: «alle persone non interessa scegliere il giorno»).
  // Dentro, «quando» resta una data: oggi se è del tipo scelto, altrimenti il primo giorno di quel tipo; così orari Kyma e link non cambiano.
  function feriale(d) { return contesto(d).fer; }
  function mostraQuando() {
    P.querySelector('.q-t').textContent = quando ? 'Parti alle ' + hhmm(quando.getHours() * 60 + quando.getMinutes()) + ' · ' + (feriale(quando) ? 'feriale' : 'festivo') : 'Parti adesso';
    var g = P.querySelector('.q-g'), r = quando || new Date();
    if (!g.options.length) [['fer', 'Feriale'], ['fest', 'Festivo']].forEach(function (x) { var op = document.createElement('option'); op.value = x[0]; op.textContent = x[1]; g.appendChild(op); });
    g.value = feriale(r) ? 'fer' : 'fest';
    P.querySelector('.q-o').value = ('0' + r.getHours()).slice(-2) + ':' + ('0' + r.getMinutes()).slice(-2);
  }
  function leggiQuando() {
    var fer = P.querySelector('.q-g').value === 'fer', h = (P.querySelector('.q-o').value || '').split(':'), o = new Date(), d = null;
    if (h.length < 2) return;
    for (var i = 0; i < 15 && !d; i++) { var x = new Date(o.getFullYear(), o.getMonth(), o.getDate() + i, +h[0], +h[1]); if (feriale(x) === fer) d = x; }
    quando = d || new Date(o.getFullYear(), o.getMonth(), o.getDate(), +h[0], +h[1]); mostraQuando(); calcola();
  }
  // Avvertenze (Antonio, 21/12/2026): si aprono la prima volta che si usa «Come ci arrivo?» su questo dispositivo, poi a richiesta.
  var AV = document.createElement('div'); AV.id = 'perc-avv'; AV.hidden = true; AV.setAttribute('role', 'dialog'); AV.setAttribute('aria-modal', 'true'); AV.setAttribute('aria-labelledby', 'perc-avv-t');
  AV.innerHTML = '<i class="man"></i><h4 id="perc-avv-t">Prima di partire</h4><div class="avv-c">' +
    '<p><b>È una simulazione di Postilva</b>, non un servizio del Comune, di Kyma Mobilità o del gestore. Il BRT non è ancora in servizio: indicazioni e tempi sono una prova per prendere confidenza con linee e fermate.</p>' +
    '<h5>Fermate e linee</h5><p>Le fermate sono quelle che abbiamo visto sul posto (ultimo giro: 13 dicembre 2026), più quelle che ci avete segnalato e che non abbiamo ancora visto (le indichiamo come «segnalata, da verificare»): non è un elenco ufficiale, che non è pubblicato. Posizioni, sensi di marcia e ordine delle fermate possono essere sbagliati. Quale capolinea dei Tamburi serva Lama e quale la Salinella non lo sappiamo.</p>' +
    '<h5>Tempi del BRT: due numeri</h5><p>Il BRT non è partito e nessuno sa quanto ci metterà davvero. Per questo diamo due tempi: il più breve vale se la corsia riservata e la precedenza ai semafori funzionano come promesso; il più lungo se il BRT resta nel traffico come un bus di oggi. Li calcoliamo noi, fermata per fermata, da com\'è fatta la strada: sono ipotesi nostre, non misure, e il più lungo non è ancora confrontato con tempi veri. Per l\'attesa usiamo i valori di progetto del Comune (<a href="' + 'https://www.autobusweb.com/wp-content/uploads/2024/10/Comune-di-Taranto_presentazione_29_10_2024.pdf' + '" target="_blank" rel="noopener">presentazione del 29 ottobre 2024</a>): su ogni linea un bus ogni 5 minuti nelle ore di punta e ogni 10 fuori punta. Le ore di punta (7-9 e 17-19 nei feriali) e il servizio dalle 6 alle 23 sono ipotesi nostre.</p>' +
    '<h5>Bus Kyma</h5><p>Per avvicinarsi al BRT da lontano usiamo le linee e gli orari Kyma di oggi (open data, dicembre 2026). Quando partirà il BRT la rete dei bus verrà riorganizzata; ritardi, scioperi e variazioni non li vediamo.</p>' +
    '<h5>A piedi</h5><p>Seguiamo le strade di OpenStreetMap a passo normale (4,5 km/h). Scorciatoie e passaggi che lì mancano non li conosciamo; marciapiedi, scale e barriere non sono verificati.</p>' +
    '<h5>La tua posizione</h5><p>Se la usi, resta sul telefono: il calcolo si fa tutto qui, senza mandarla a nessuno.</p>' +
    '<p class="avv-f">Prima di muoverti controlla le informazioni ufficiali del Comune e di Kyma. Come facciamo il calcolo, nel dettaglio, è in «Come lo facciamo».</p>' +
    '</div><button type="button" class="avv-ok">Ho capito</button>';
  var AVV = document.createElement('div'); AVV.id = 'perc-avv-velo'; AVV.hidden = true;
  document.body.appendChild(AVV); document.body.appendChild(AV);
  function avvertenze(on) {
    AV.hidden = AVV.hidden = !on;
    if (on) { AV.querySelector('.avv-c').scrollTop = 0; AV.querySelector('.avv-ok').focus(); }
    else { try { localStorage.setItem('perc-avvertenze', '1'); } catch (e) {} }
  }
  function avvertenzeLette() { try { return localStorage.getItem('perc-avvertenze') === '1'; } catch (e) { return false; } }
  AV.querySelector('.avv-ok').addEventListener('click', function () { avvertenze(false); });
  AVV.addEventListener('click', function () { avvertenze(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !AV.hidden) avvertenze(false); });
  var T = document.createElement('div'); T.id = 'perc-tocca'; T.hidden = true; T.innerHTML = '<span></span><button type="button">Annulla</button>'; document.body.appendChild(T);
  var scelti = { da: null, a: null }, strato = L.layerGroup(), risultato = null, scegliPer = null;

  if (el('invito') && window.MutationObserver) new MutationObserver(function () { if (!P.hidden) return; var i = el('invito'); btn.classList.toggle('via', i.classList.contains('via')); btn.classList.toggle('velato', i.classList.contains('velato')); }).observe(el('invito'), { attributes: true, attributeFilter: ['class'] });

  function apriP(on) { // si apre solo toccando il pulsante (Antonio, 20/12/2026: «non deve essere già aperta»)
    P.hidden = !on; document.body.classList.toggle('perc-on', on); btn.classList.toggle('via', on);
    if (on) { if (!avvertenzeLette()) avvertenze(true); carica(); if (!map.hasLayer(strato)) strato.addTo(map); document.body.classList.toggle('perc-map', strato.getLayers().length > 0); var onP = P.querySelector('.op.on'); if (onP && risultato && risultato[+onP.getAttribute('data-n')]) disegna(risultato[+onP.getAttribute('data-n')]); else if (strato.getLayers().length) libera(true); }
    else { map.removeLayer(strato); document.body.classList.remove('perc-map'); P.classList.remove('det'); scegli(null); map.closePopup(); libera(false); }
  }
  btn.addEventListener('click', function () { if (typeof pagina === 'function' && pagAtt !== 'M') pagina('M'); if (typeof scelta !== 'undefined' && scelta && typeof chiudi === 'function') chiudi(); apriP(true); });
  P.querySelector('.x').addEventListener('click', function () { apriP(false); });
  P.querySelector('.q-b').addEventListener('click', function () { var s = P.querySelector('.q-s'); s.hidden = !s.hidden; this.setAttribute('aria-expanded', String(!s.hidden)); if (!s.hidden) mostraQuando(); });
  P.querySelector('.q-g').addEventListener('change', leggiQuando); P.querySelector('.q-o').addEventListener('change', leggiQuando);
  P.querySelector('.q-ora').addEventListener('click', function () { quando = null; P.querySelector('.q-s').hidden = true; P.querySelector('.q-b').setAttribute('aria-expanded', 'false'); mostraQuando(); calcola(); });
  P.querySelector('.ind').addEventListener('click', function () { P.classList.remove('det'); P.querySelector('.ris').scrollTop = 0; var on = P.querySelector('.op.on'); if (on && risultato) disegna(risultato[+on.getAttribute('data-n')]); });
  P.querySelector('.scambia').addEventListener('click', function () { var t = scelti.da; scelti.da = scelti.a; scelti.a = t; mostraValori(); calcola(); });
  P.querySelector('.azzera').addEventListener('click', function () { scelti.da = scelti.a = null; scegli(null); map.closePopup(); mostraValori(); calcola(); if (largo.matches) el('perc-da').focus(); });
  function mostraValori() { P.querySelector('.azzera').hidden = !scelti.da && !scelti.a; ['da', 'a'].forEach(function (c) { el('perc-' + c).value = scelti[c] ? scelti[c].n : ''; P.querySelector('.canc[data-c="' + c + '"]').hidden = !el('perc-' + c).value; }); }
  function imposta(c, v) { scelti[c] = v; mostraValori(); calcola(); }

  // scegliere un punto sulla mappa
  function scegli(c) {
    scegliPer = c; document.body.classList.toggle('perc-scegli', !!c); T.hidden = !c;
    if (c) T.querySelector('span').textContent = c === 'da' ? 'Tocca la mappa dove parti' : 'Tocca la mappa dove vai';
  }
  T.querySelector('button').addEventListener('click', function () { scegli(null); });
  // Il punto sulla mappa si sceglie solo dopo aver preso «Scegli sulla mappa» in uno dei due campi (Antonio, 20/12/2026): altrimenti toccare la mappa non fa niente
  // Computer: col pannello aperto la scheda di una fermata non deve finire sotto il pannello né fuori dallo schermo.
  map.on('popupopen', function (e) {
    if (!largo.matches || P.hidden) return;
    setTimeout(function () {
      var g = e.popup.getElement(); if (!g || !map.hasLayer(e.popup)) return;
      var r = g.getBoundingClientRect(), q = P.getBoundingClientRect(), dx = q.right + 16 - r.left, dy = r.bottom + 30 - window.innerHeight;
      if (dx > 0 || dy > 0) map.panBy([dx > 0 ? -dx : 0, dy > 0 ? dy : 0], { animate: true, duration: .25 });
    }, 420);
  });
  map.on('click', function (e) {
    if (!scegliPer) return;
    var p = [e.latlng.lat, e.latlng.lng], c = scegliPer; scegli(null);
    tutto().then(function () { imposta(c, punto(p)); });
  });

  function posizione(c) {
    if (!navigator.geolocation) { avviso('Il browser non dà la posizione'); return; }
    el('perc-' + c).value = 'Cerco la posizione…';
    navigator.geolocation.getCurrentPosition(function (g) {
      var p = [g.coords.latitude, g.coords.longitude], vic = Object.keys(F).reduce(function (m, id) { return Math.min(m, dist(p, F[id].p)); }, 1e9);
      if (vic > 15000) { mostraValori(); avviso('Sembri lontano da Taranto: scrivi una strada o usa «Scegli sulla mappa»'); return; }
      QUI = p; tutto().then(function () { imposta(c, punto(p, 'La mia posizione')); });
    }, function () { mostraValori(); avviso('Posizione non disponibile: scrivi una strada o usa «Scegli sulla mappa»'); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  }
  function recenti() { try { return JSON.parse(localStorage.getItem('perc-recenti') || '[]').filter(function (v) { return v && v.n && v.punti; }); } catch (e) { return []; } }
  function ricorda(v) { if (!v || v.tipo === 'punto' || !v.punti) return; try { var l = recenti().filter(function (x) { return x.n !== v.n; }); l.unshift({ tipo: v.tipo, n: v.n, sub: v.sub, punti: v.punti.length > 40 ? v.punti.filter(function (p, i) { return i % Math.ceil(v.punti.length / 40) === 0; }) : v.punti, rec: 1 }); localStorage.setItem('perc-recenti', JSON.stringify(l.slice(0, 5))); } catch (e) {} }
  var IC = { via: '↗', civico: '#', luogo: '●', fermata: '▮', pos: '◎', mappa: '✛', svuota: '×' };
  ['da', 'a'].forEach(function (c) {
    var inp = el('perc-' + c), ul = inp.parentNode.querySelector('.sug'), canc = inp.parentNode.querySelector('.canc'), voci = [], su = -1;
    function riga(v, i) { return '<li data-i="' + i + '"><span class="ic' + (v.speciale ? ' speciale' : '') + '">' + IC[v.tipo] + '</span><span>' + esc(v.n) + (v.sub ? '<small>' + esc(v.sub) + '</small>' : '') + '</span></li>'; }
    function mostra() {
      if (document.activeElement !== inp) { ul.hidden = true; return; }
      var t = inp.value.trim(), spec = [{ tipo: 'pos', n: 'La mia posizione', sub: 'Il telefono ti chiede il permesso', speciale: 1 }, { tipo: 'mappa', n: 'Scegli sulla mappa', sub: 'Tocca il punto preciso', speciale: 1 }];
      if (!t || (scelti[c] && t === scelti[c].n)) { voci = spec.concat(recenti().map(function (v) { v.sub = 'Cercato di recente' + (v.sub ? ' · ' + v.sub.split(' · ').pop() : ''); return v; })); if (voci.length > 2) voci.push({ tipo: 'svuota', n: 'Cancella le ricerche recenti', sub: 'Sono salvate solo su questo dispositivo', speciale: 1 }); }
      else if (!VIE) { ul.innerHTML = '<li class="info">Carico strade e luoghi…</li>'; ul.hidden = false; carica().then(mostra); return; }
      else { voci = trova(t); if (!voci.length) voci = [{ tipo: 'mappa', n: 'Non l\'abbiamo trovata: scegli sulla mappa', sub: 'Strade e luoghi vengono da OpenStreetMap', speciale: 1 }]; else voci.push(spec[1]); }
      su = -1; ul.innerHTML = voci.map(riga).join(''); ul.hidden = false;
    }
    daRinfrescare.push(function () { if (document.activeElement === inp && /\d/.test(inp.value)) mostra(); });
    function prendi(v) {
      ul.hidden = true; inp.blur();
      if (v.tipo === 'pos') return posizione(c);
      if (v.tipo === 'mappa') { mostraValori(); return scegli(c); }
      if (v.tipo === 'svuota') { try { localStorage.removeItem('perc-recenti'); } catch (e) {} mostraValori(); return; }
      ricorda(v);
      imposta(c, v);
      if (c === 'da' && !scelti.a) setTimeout(function () { el('perc-a').focus(); }, 30);
    }
    inp.addEventListener('input', function () { canc.hidden = !inp.value; mostra(); });
    inp.addEventListener('focus', function () { if (scelti[c]) inp.select(); mostra(); });
    inp.addEventListener('blur', function () { setTimeout(function () { ul.hidden = true; if (scelti[c] && inp.value !== scelti[c].n && document.activeElement !== inp) mostraValori(); }, 200); });
    inp.addEventListener('keydown', function (e) {
      var li = ul.querySelectorAll('li[data-i]');
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); su = Math.max(0, Math.min(li.length - 1, su + (e.key === 'ArrowDown' ? 1 : -1))); li.forEach(function (x, i) { x.classList.toggle('su', i === su); }); }
      else if (e.key === 'Enter') { e.preventDefault(); if (/\d/.test(inp.value) && !civiciPronti && caricaCivici && su < 0) { caricaCivici.then(function () { mostra(); if (voci[0]) prendi(voci[0]); }); return; } var v = voci[su >= 0 ? su : 0]; if (v && su < 0 && (v.tipo === 'mappa' || v.tipo === 'svuota' || v.tipo === 'pos')) return; if (v && inp.value.trim()) prendi(v); }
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
  function fer(id) { return '<b>' + esc(nomeF(id)) + '</b>' + (F[id].dub ? ' <em class="dubf">segnalata, da verificare</em>' : ''); } // solo il nome: mentre si cerca un percorso le schede delle fermate non si aprono (Antonio, 21/12/2026)
  function verso(k, a) {
    if (k === 'RA') return 'verso Cimino'; if (k === 'RR') return 'verso Paolo VI'; if (k === 'BR') return 'verso i Tamburi';
    return (F[a].da || '').replace('verso Cimino e ', 'verso ') || 'verso Lama';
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
    return (rf === bf ? f(rf) + ' con tutte e due' : f(rf) + ' con la Rossa, ' + bf + ' con la Blu') + (/^Tamburi/.test(F[t.da].q) ? '. Ai Tamburi la Rossa è più diretta: se arrivano insieme, prendi la Rossa' : '');
  }
  function capoK(t) { return String(t).replace(/^PM - Cap\. Porto Merc\.$/, 'Porto Mercantile').replace(/^Osped\. Nord Cap\.$/, 'Ospedale Nord').replace(/^Cap\. /, '').replace(/\s*\(Capolinea\s*\)$/, '').replace(/ Capolinea$/, ''); }
  // ---------- tempo stimato (21/12/2026): solo da mostrare, la scelta del percorso non cambia ----------
  // BRT: valori di progetto del Comune (presentazione del 29/10/2024): velocità non inferiore a 17 km/h (pag. 8); su ogni linea un bus ogni
  // 5 minuti nelle ore di punta e ogni 10 fuori punta (pag. 11). Attesa media = metà dell'intervallo; dove passano Rossa e Blu, la metà ancora.
  // Bus Kyma: orari del GTFS (vedi orari()).

  function ore(x) { return x < 60 ? x + ' min' : Math.floor(x / 60) + ' h' + (x % 60 ? ' ' + x % 60 + ' min' : ''); }
  function ferm(x) { return x + ' fermat' + (x === 1 ? 'a' : 'e'); }
  function cip(t) { // l'etichetta della linea, nei colori della mappa
    if (t.t === 'kyma') return '<span class="cp K">bus ' + esc(KM.p[t.p].l) + '</span>';
    if (insieme(t)) return '<span class="cp R">Rossa</span><span class="o">o</span><span class="cp B">Blu</span>';
    return '<span class="cp ' + t.k[0] + '">' + (t.k[0] === 'R' ? 'Rossa' : 'Blu') + '</span>';
  }
  function racconta(o, n) {
    var cam = function (q) { return q.tratti.reduce(function (s, t) { return s + (t.t === 'piedi' ? t.m : 0); }, 0); }, mezzi = function (q) { return q.tratti.filter(function (t) { return t.t !== 'piedi'; }); };
    var mz = mezzi(o), aPiedi = cam(o), et = '', oo = orari(o, 0), ol = orari(o, 1), d0 = Math.round(oo.arr - Q.min), d1 = Math.round(ol.arr - Q.min), manca = oo.manca || ol.manca, fuori = oo.fuori || ol.fuori;
    if (risultato && risultato.length > 1) { var p0 = risultato[0]; et = n === 0 ? 'Consigliato' : mz.length < mezzi(p0).length ? 'Meno cambi' : aPiedi < cam(p0) - 80 ? 'Meno a piedi' : 'Alternativa'; }
    var h = '<div class="op' + (n === 0 ? ' on' : '') + '" data-n="' + n + '"><h3>' + (et ? '<em>' + et + '</em>' : '') + '<span class="lin">' + mz.map(cip).join('<span class="fr" aria-hidden="true">›</span>') + '</span>' +
      '<span class="som"><b class="tempo">' + (manca ? 'Il bus ' + esc(manca) + ' a quest\'ora non passa più' : fuori ? 'Orari del BRT non pubblicati a quest\'ora' : d1 > d0 ? 'Arrivi fra le ' + hhmm(oo.arr) + ' e le ' + hhmm(ol.arr) + ' <span class="dur">(' + (d1 < 60 ? d0 + '–' + d1 + ' min' : ore(d0) + ' – ' + ore(d1)) + ')</span>' : 'Arrivi verso le ' + hhmm(oo.arr) + ' <span class="dur">(' + ore(d0) + ')</span>') + '</b> · ' + (mz.length > 1 ? (mz.length - 1) + (mz.length > 2 ? ' cambi' : ' cambio') : 'Senza cambi') + ' · ' + km(aPiedi * DEVIA) + ' a piedi</span></h3><button type="button" class="det-b">Vedi i dettagli <span aria-hidden="true">→</span></button><ol>';
    h += '<li class="capo"><i>A</i><b>' + esc(scelti.da.n) + '</b></li>';
    var kOggi = [];
    o.tratti.forEach(function (t, i) {
      var prima = o.tratti[i - 1], dopo = o.tratti[i + 1];
      if (t.t === 'piedi') {
        if (t.m * DEVIA < 15 && prima && dopo) return; // pochi passi fra due fermate: non è una riga
        var ultimo = !dopo, lungo = t.m * DEVIA > LONTANO;
        h += '<li class="p"><span class="az">A piedi</span> ' + km(t.m * DEVIA) + ' · ' + min(t.m) + (lungo ? '<small>' + (ultimo ? 'Il BRT non arriva più vicino.' : 'Il BRT non arriva più vicino di così.') + '</small>' : '') + '</li>';
      } else if (t.t === 'kyma') {
        var pk = KM.p[t.p], fm = t.i1 - t.i0; if (kOggi.indexOf(pk.l) < 0) kOggi.push(pk.l);
        h += '<li class="K"><i></i><span class="az">' + (prima && prima.t === 'bus' ? 'Scendi e sali a' : 'Sali a') + '</span> <b>' + esc(KM.f[pk.s[t.i0]].n) + '</b><span class="dir">' + cip(t) + ' verso ' + esc(capoK(pk.verso)) + '</span><small>' + ferm(fm) + ' · ' + km(t.m) + (oo.info[i].parte !== undefined && ol.info[i].parte !== undefined ? (ol.info[i].parte > oo.info[i].parte + .5 ? '<br>parte alle <b>' + hhmm(oo.info[i].parte) + '</b> o alle <b>' + hhmm(ol.info[i].parte) + '</b> (orario Kyma), secondo quanto ci mette il BRT' : '<br>parte alle <b>' + hhmm(oo.info[i].parte) + '</b> (orario Kyma)' + (oo.info[i].attesa >= 1 ? ', aspetti ' + ore(Math.round(oo.info[i].attesa)) : '')) : '') + '</small></li>';
        h += '<li class="giu K"><i></i><span class="az">Scendi a</span> <b>' + esc(KM.f[pk.s[t.i1]].n) + '</b></li>';
      } else {
        var c = insieme(t) ? 'RB' : t.k[0], cambio = prima && prima.t === 'bus';
        h += '<li class="' + c + '"><i></i><span class="az">' + (cambio ? 'Cambia a' : 'Sali a') + '</span> ' + fer(t.da) + '<span class="dir">' + (insieme(t) ? linea(t) : cip(t) + ' ' + verso(t.k, t.a)) + '</span><small>' + (insieme(t) ? dettaglio(t) : ferm(t.ferm) + ' · ' + km(t.m)) + ' · ' + (Math.round(t.fb[1]) > Math.round(t.fb[0]) ? 'fra ' + Math.max(1, Math.round(t.fb[0])) + ' e ' + Math.round(t.fb[1]) : 'circa ' + Math.max(1, Math.round(t.fb[0]))) + ' min a bordo' + (fuori || manca ? '' : '<br>sali ' + (Math.round(ol.info[i].sali) > Math.round(oo.info[i].sali) ? 'fra le ' + hhmm(oo.info[i].sali) + ' e le ' + hhmm(ol.info[i].sali) : 'verso le ' + hhmm(oo.info[i].sali)) + ' (stima: ' + (oo.info[i].punta ? 'ora di punta, un bus ogni 5 min' : 'fuori punta, un bus ogni 10 min') + ')') + '</small></li>';
        if (!dopo || dopo.t !== 'bus') h += '<li class="giu ' + c + '"><i></i><span class="az">Scendi a</span> ' + fer(t.a) + '</li>';
      }
    });
    h += '<li class="capo"><i>B</i><b>' + esc(scelti.a.n) + '</b></li></ol>';
    if (kOggi.length) h += '<p class="oggi">' + (kOggi.length > 1 ? 'I bus ' + kOggi.map(esc).join(' e ') + ' sono linee' : 'Il bus ' + esc(kOggi[0]) + ' è una linea') + ' Kyma di oggi: quando parte il BRT ' + (kOggi.length > 1 ? 'possono' : 'può') + ' cambiare.</p>';
    if (o.tratti.some(function (t) { return t.t === 'bus' && (F[t.da].dub || F[t.a].dub); })) h += '<p class="oggi">Una fermata di questo percorso ci è stata segnalata da chi ci legge: non l\'abbiamo ancora vista né fotografata. Controlla sul posto.</p>';
    return h + '</div>';
  }
  function marcatore(p, l, c) {
    var m = L.marker(p, { icon: L.divIcon({ className: 'perc-m', html: '<div class="perc-pin">' + l + '</div>', iconSize: [0, 0] }), draggable: true, zIndexOffset: 3000, keyboard: false, title: 'Trascina per spostare' });
    m.on('dragend', function () { var q = m.getLatLng(); imposta(c, punto([q.lat, q.lng])); });
    return m.addTo(strato);
  }
  // Con un percorso sulla mappa lo zoom minimo e i limiti del sito si allentano, così si vede tutto anche se è lungo o esce dalla zona del BRT (Antonio, 21/12/2026); poi tornano com'erano.
  var zSito = 0;
  function libera(on) {
    if (on) { if (!window.percLibera) zSito = map.getMinZoom(); window.percLibera = 9.5; map.setMaxBounds(null); map.setMinZoom(Math.min(zSito, 9.5)); }
    else if (window.percLibera) { window.percLibera = 0; if (typeof adatta === 'function') adatta(); }
  }
  function disegna(o) {
    strato.clearLayers(); document.body.classList.toggle('perc-map', !!o && !P.hidden);
    if (!o) { libera(false); return; }
    var tutti = [];
    o.tratti.forEach(function (t) {
      tutti = tutti.concat(t.geo);
      if (t.t === 'piedi') L.polyline(t.geo, { className: 'perc-l', color: '#f4f4f5', weight: 4, opacity: 1, dashArray: '2 8', lineCap: 'round', interactive: false }).addTo(strato);
      else if (t.t === 'kyma') { L.polyline(t.geo, { className: 'perc-l', color: '#0b0b0c', weight: 10, opacity: 1, interactive: false }).addTo(strato); L.polyline(t.geo, { className: 'perc-l', color: '#f4f4f5', weight: 5, opacity: 1, interactive: false }).addTo(strato); }
      else { L.polyline(t.geo, { className: 'perc-l', color: '#f4f4f5', weight: 13, opacity: 1, interactive: false }).addTo(strato); L.polyline(t.geo, { className: 'perc-l', color: t.k[0] === 'R' || insieme(t) ? '#ef3b3d' : '#8ea0e6', weight: 8, opacity: 1, interactive: false }).addTo(strato); if (insieme(t)) L.polyline(t.geo, { className: 'perc-l', color: '#8ea0e6', weight: 8, opacity: 1, dashArray: '10 10', lineCap: 'butt', interactive: false }).addTo(strato); }
    });
    // le altre fermate spariscono (Antonio, 21/12/2026): restano segnate solo quelle dove si sale e si scende
    o.tratti.forEach(function (t) { if (t.t === 'piedi' || !t.geo.length) return; var c = t.t === 'kyma' ? '#0b0b0c' : t.k[0] === 'R' ? '#CC1417' : '#8ea0e6'; [t.geo[0], t.geo[t.geo.length - 1]].forEach(function (q) { L.circleMarker(q, { className: 'perc-l', radius: 6, color: c, weight: 3, fillColor: '#f4f4f5', fillOpacity: 1, opacity: 1, interactive: false }).addTo(strato); }); });
    // dove si cambia (Rossa e Blu, o bus Kyma e BRT) un segno come A e B, mezzo del colore di prima e mezzo di quello dopo (collaboratore, 21/12/2026)
    var col = function (t) { return t.t === 'kyma' ? '#0b0b0c' : insieme(t) ? '#CC1417' : t.k[0] === 'R' ? '#CC1417' : '#8ea0e6'; }, ultimo = null;
    o.tratti.forEach(function (t) {
      if (t.t === 'piedi' || !t.geo.length) return;
      if (ultimo) L.marker(t.geo[0], { icon: L.divIcon({ className: 'perc-m', html: '<div class="perc-cambio" style="background:linear-gradient(90deg,' + col(ultimo) + ' 50%,' + col(t) + ' 50%)">⇄</div>', iconSize: [0, 0] }), interactive: false, keyboard: false, zIndexOffset: 2500 }).addTo(strato);
      ultimo = t;
    });
    marcatore(o.tratti[0].geo[0], 'A', 'da'); marcatore(o.tratti[o.tratti.length - 1].geo.slice(-1)[0], 'B', 'a');
    var r = P.getBoundingClientRect(), top = el('mappa').getBoundingClientRect().top;
    if (!largo.matches && innerHeight - r.bottom < 120) return; // pannello a tutto schermo: si inquadra toccando «Mappa ↓»
    var pad = largo.matches ? { tl: [r.right + 30, 40], br: [70, 40] } : { tl: [30, r.bottom - top + 24], br: [30, 26] };
    libera(true);
    // Da telefono, sotto il pannello, un percorso molto lungo non entra (il sito non si allontana oltre lo sfondo, e ha dei limiti ai lati): allora si mostra da dove si parte.
    if (inquadra(tutti, pad) < 2 && !largo.matches) inquadra(o.tratti[0].geo.concat(o.tratti[1] ? o.tratti[1].geo.slice(0, 2) : []), pad, 14.5);
    var zm = Math.max(9.5, Math.min(zSito, map.getZoom())); window.percLibera = zm; map.setMinZoom(zm); // indietro non oltre quanto serve per vedere tutto il percorso
  }
  function inquadra(punti, pad, zMax) { // con la mappa ruotata i confini in lat/lon non bastano: si controlla sullo schermo e si corregge. Falso se non ci sta.
    function misura() {
      var sz = map.getSize(), q = punti.map(function (x) { return map.latLngToContainerPoint(x); }), xs = q.map(function (v) { return v.x; }), ys = q.map(function (v) { return v.y; });
      var m = { x0: Math.min.apply(null, xs), x1: Math.max.apply(null, xs), y0: Math.min.apply(null, ys), y1: Math.max.apply(null, ys), W: sz.x - pad.tl[0] - pad.br[0], H: sz.y - pad.tl[1] - pad.br[1] };
      m.sc = Math.max((m.x1 - m.x0) / m.W, (m.y1 - m.y0) / m.H); m.dx = (m.x0 + m.x1) / 2 - (pad.tl[0] + m.W / 2); m.dy = (m.y0 + m.y1) / 2 - (pad.tl[1] + m.H / 2); return m;
    }
    map.fitBounds(L.latLngBounds(punti), { paddingTopLeft: pad.tl, paddingBottomRight: pad.br, maxZoom: zMax || 16.5, animate: false }); if (typeof allarga === 'function') allarga();
    for (var giro = 0; giro < 6; giro++) {
      var m = misura();
      if (m.sc > 1.02 && map.getZoom() > map.getMinZoom() + .01) { map.setZoom(Math.min(16.5, map.getZoom() - Math.log2(m.sc)), { animate: false }); if (typeof allarga === 'function') allarga(); continue; }
      if (Math.abs(m.dx) > 4 || Math.abs(m.dy) > 4) map.panBy([m.dx, m.dy], { animate: false }); else break;
    }
    m = misura(); // i limiti della mappa possono aver fermato lo spostamento: conta dove sono finiti i punti
    var c = map.getCenter(), lim = map.options.maxBounds && map._limitCenter ? map._limitCenter(c, map.getZoom(), map.options.maxBounds) : c; // i limiti riportano indietro la mappa un attimo dopo
    if (map.latLngToContainerPoint(c).distanceTo(map.latLngToContainerPoint(lim)) > 12) return 0;
    return m.sc <= 1.6 ? 2 : 1; // 1: non ci sta tutto nemmeno alla distanza massima, ma è centrato
  }
  function isolato(v) { // un posto a cui per strada non si arriva: un'isola, o comunque oltre il mare e lontano dalla riva
    if (!G) return false;
    return v.punti.every(function (p) { var ag = aggancia(p); return !ag || (ag[0].oltre && ag[0].d > 300); });
  }
  function calcola() {
    var ris = P.querySelector('.ris'); P.classList.remove('det');
    if (!scelti.da || !scelti.a) { ris.innerHTML = '<p class="nota">Scrivi una via, un civico, un luogo o una fermata. Per un punto preciso scegli «Scegli sulla mappa» fra i suggerimenti.</p>'; disegna(null); return; }
    if (!retePronta) { ris.innerHTML = '<p class="vuoto">Carico le strade…</p>'; tutto().then(calcola); return; }
    if (!calcola.ora) { ris.innerHTML = '<p class="vuoto">Calcolo il percorso…</p>'; clearTimeout(calcola.t); calcola.t = setTimeout(function () { calcola.ora = true; try { calcola(); } finally { calcola.ora = false; } }, 30); return; } // prima si vede «Calcolo…», poi si calcola
    var iso = ['da', 'a'].filter(function (c) { return isolato(scelti[c]); });
    if (iso.length) { ris.innerHTML = '<p class="vuoto"><b>' + iso.map(function (c) { return esc(scelti[c].n); }).join(' e ') + '</b> ' + (iso.length > 1 ? 'sono' : 'è') + ' oltre il mare, lontano dalle strade che conosciamo (un\'isola, una diga, un molo): a piedi e con il BRT non ci si arriva. Per le isole c\'è l\'idrovia di Kyma, che qui non contiamo.</p>'; disegna(null); return; }
    Q = contesto(quando || new Date());
    var x = opzioni(scelti.da, scelti.a), h = '';
    risultato = x.bus.slice();
    var pm = x.piedi ? x.piedi.tratti.reduce(function (s, t) { return s + t.m; }, 0) : 1e6; // senza strada a piedi: non è «lo stesso punto»
    var piediMeglio = x.piedi && (!x.bus.length || x.piedi.c <= x.bus[0].c);
    if (pm < 60) h += '<p class="vuoto">Partenza e arrivo sono praticamente nello stesso punto.</p>';
    else if (piediMeglio) h += '<p class="vuoto"><b>Qui conviene andare a piedi</b>: circa ' + km(pm * DEVIA) + ', ' + min(pm) + '. ' + (x.bus.length ? 'Con il BRT:' : 'Il BRT qui non aiuta: per prenderlo cammineresti di più.') + '</p>';
    var civ = ['da', 'a'].filter(function (c) { return scelti[c].civMancante; }), vie = ['da', 'a'].filter(function (c) { return scelti[c].tipo === 'via' && !scelti[c].civMancante && scelti[c].punti.length > 5; });
    if (civ.length) h += '<p class="nota sec">Il numero civico ' + civ.map(function (c) { return scelti[c].civMancante; }).join(' e ') + ' non è sulla nostra mappa: partiamo dal punto più comodo della strada. Per essere precisi usa «Scegli sulla mappa», o trascina A e B.</p>';
    else if (vie.length) h += '<p class="nota sec">' + vie.map(function (c) { return esc(scelti[c].n); }).join(' e ') + (vie.length > 1 ? ' sono lunghe' : ' è lunga') + ': prendiamo il punto più comodo. Se sei altrove, scrivi il civico, usa «Scegli sulla mappa» o trascina ' + vie.map(function (c) { return c === 'da' ? 'A' : 'B'; }).join(' e ') + '.</p>';
    if (['da', 'a'].some(function (c) { return scelti[c].spostato; })) h += '<p class="nota sec">Il punto scelto non è su una strada dove si cammina (mare, campi, aree chiuse): partiamo dalla strada più vicina.</p>';
    if (pm >= 60 && !x.piedi) h += '<p class="nota sec">A piedi, per le strade che conosciamo, fra questi due punti non si passa: statali e strade vietate ai pedoni non le contiamo.</p>';
    if (pm >= 60) x.bus.forEach(function (o, n) { h += racconta(o, n); });
    if (pm >= 60 && (x.bus.length || x.piedi)) h += '<p class="sec"><button type="button" class="perc-link">Copia il link di questo percorso</button></p>';
    if (!piediMeglio && x.piedi && pm >= 60) h += '<p class="nota sec">Tutto a piedi: circa ' + km(pm * DEVIA) + ', ' + min(pm) + '.</p>';
    h += '<p class="nota sec"><button type="button" class="avv-b"><b>È una simulazione</b>: leggi le avvertenze</button></p>';
    ris.innerHTML = h; ris.scrollTop = 0;
    disegna(pm < 60 ? null : x.bus[0] || x.piedi);
  }
  P.querySelector('.ris').addEventListener('click', function (e) {
    if (e.target.closest('.perc-link')) { copiaLink(); return; }
    if (e.target.closest('.avv-b')) { avvertenze(true); return; }
    var b = e.target.closest('.perc-f'); if (b) { e.stopPropagation(); var id = b.getAttribute('data-f'); if (!largo.matches) P.classList.remove('det'); apri(id, true); return; }
    var op = e.target.closest('.op'); if (!op || !risultato) return;
    if (!largo.matches) { // telefono: il riquadro sceglie il percorso e lo mostra sulla mappa; i dettagli si aprono solo da «Vedi i dettagli» (Antonio, 21/12/2026)
      if (P.classList.contains('det')) return; P.querySelectorAll('.op').forEach(function (x) { x.classList.toggle('on', x === op); });
      if (e.target.closest('.det-b')) { P.classList.add('det'); P.querySelector('.ris').scrollTop = 0; }
      disegna(risultato[+op.getAttribute('data-n')]); return; }
    P.querySelectorAll('.op').forEach(function (x) { x.classList.toggle('on', x === op); }); disegna(risultato[+op.getAttribute('data-n')]);
  });
  // link da condividere: #da=lat,lon|nome&a=lat,lon|nome (i vecchi ?da=… valgono ancora). Chi lo apre trova il percorso già calcolato.
  function copiaLink() {
    var o = (risultato && risultato[0]) || null, g0 = o ? o.tratti[0].geo[0] : scelti.da.punti[0], g1 = o ? o.tratti[o.tratti.length - 1].geo.slice(-1)[0] : scelti.a.punti[0];
    function par(p, v) { return p[0].toFixed(5) + ',' + p[1].toFixed(5) + '|' + v.n; }
    var u = location.origin + location.pathname + '#da=' + encodeURIComponent(par(g0, scelti.da)) + '&a=' + encodeURIComponent(par(g1, scelti.a)) + (quando ? '&ora=' + ymd(quando) + ('0' + quando.getHours()).slice(-2) + ('0' + quando.getMinutes()).slice(-2) : ''); // dopo #: non arriva al server
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(function () { avviso('Link copiato'); }, function () { window.prompt('Copia il link', u); }); else window.prompt('Copia il link', u);
  }
  (function () {
    var q; try { q = new URLSearchParams(window.percLink || location.search); } catch (e) { return; } // percLink: letto e tolto dall'indirizzo in testa alla pagina
    function leggi(t) { var m = /^(-?\d+\.\d+),(-?\d+\.\d+)\|(.{1,120})$/.exec(t || ''); if (!m) return null; var p = [+m[1], +m[2]]; if (Math.abs(p[0] - 40.46) > .3 || Math.abs(p[1] - 17.25) > .4) return null; return { tipo: 'punto', n: m[3], sub: '', punti: [p] }; }
    var da = leggi(q.get('da')), a = leggi(q.get('a')); if (!da || !a) return;
    var m = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)$/.exec(q.get('ora') || ''); if (m) { var dq = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]); if (dq > Date.now() - 36e5) { quando = dq; mostraQuando(); } } // un'ora già passata: si parte adesso
    setTimeout(function () { if (typeof pagina === 'function' && pagAtt !== 'M') pagina('M'); apriP(true); tutto().then(function () { scelti.da = da; scelti.a = a; mostraValori(); calcola(); }); }, 400);
  })();
  window.percorsoControllo = function (o) { // per le prove: quanti segmenti a piedi attraversano l'acqua
    var n = 0; if (!G) return 0; o.tratti.forEach(function (t) { if (t.t !== 'piedi') return; for (var i = 1; i < t.geo.length; i += Math.max(1, t.geo.length - 2)) if (dist(t.geo[i - 1], t.geo[i]) > 15 && sbarrato(t.geo[i - 1], t.geo[i]) === 2) n++; }); return n; };
  window.percorsoProva = function (a, b) { return tutto().then(function () { var A = typeof a === 'string' ? trova(a)[0] : punto(a), B = typeof b === 'string' ? trova(b)[0] : punto(b); return { da: A && A.n, a: B && B.n, isolato: !!(A && B && (isolato(A) || isolato(B))), x: A && B && opzioni(A, B) }; }); }; // per le prove
  window.percorsoRete = function () { return rete(); }; // per le prove
  window.percorsoTrova = function (t) { return tutto().then(function () { return trova(t).map(function (v) { return v.n + ' | ' + v.sub; }); }); };
})();
