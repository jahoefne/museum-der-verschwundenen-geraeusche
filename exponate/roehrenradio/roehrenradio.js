/* Röhrenradio: Tischradio der 1950er Jahre. Erst die Programme, dann der Empfänger, dann das Gehäuse. */
(() => {
  'use strict';

  const TAU = Math.PI * 2, klemm = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), weich = x => { x = klemm(x); return x * x * (3 - 2 * x); };
  const wuerfel = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  /* ---------- Programme: Was die erfundenen Sender ausstrahlen, als Schleifen in Float32Arrays ---------- */
  const SR = 24000, hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const welle = h => { const n = 2048, d = new Float32Array(n + 1); let max = 0; for (let i = 0; i <= n; i++) { let s = 0; for (let j = 0; j < h.length; j++) if (h[j]) s += h[j] * Math.sin(TAU * i * (j + 1) / n); d[i] = s; max = Math.max(max, Math.abs(s)); } for (let i = 0; i <= n; i++) d[i] /= max; return d; };
  const reihe = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1));
  let WELLEN;
  const wellen = () => WELLEN ||= {
    klarinette: welle([1, .06, .52, .05, .3, .05, .17, .05, .1, .03, .05]),
    sax: welle([1, .85, .62, .5, .34, .26, .17, .12, .08, .05]),
    trompete: welle([.5, .7, .95, 1, .85, .6, .45, .3, .2, .12, .08]),
    geige: welle(reihe(16, n => Math.pow(n, -1.05))),
    bass: welle([1, .55, .3, .14, .07, .03]),
    gitarre: welle([1, .75, .6, .42, .3, .2, .14, .09, .05]),
    zunge: welle(reihe(14, n => (n % 2 ? 1 : .55) * Math.pow(n, -.8))),
    hell: welle([1, .7, .55, .4, .3, .22, .16, .1, .07, .04]),
    dunkel: welle([1, .28, .1, .04]),
    stimme: welle(reihe(42, n => Math.pow(n, -1.12)))
  };

  /* Ein Ton, in die Schleife d hineingemischt; was über das Ende ragt, klingt am Anfang weiter. */
  function note(d, t0, dauer, f, tab, pegel, { an = .02, ab = .06, tau = 0, vib = 0, takt = 5.4, spaet = .18, von = 0 } = {}) {
    const n = d.length, m = Math.floor((dauer + ab) * SR), a = an * SR, e = dauer * SR, r = ab * SR; let ph = Math.random() * 2048, i0 = Math.floor(t0 * SR), z = 1; const dz = tau ? Math.exp(-1 / (tau * SR)) : 1;
    for (let i = 0; i < m; i++) {
      const s = i / SR; let g = i < a ? i / a : 1; if (i > e) g *= 1 - (i - e) / r; z *= dz;
      let inc = f * 2048 / SR; if (vib) inc *= 1 + vib * klemm((s - spaet) * 4) * Math.sin(TAU * takt * s); if (von) inc *= 1 - von * Math.exp(-s * 45);
      ph += inc; if (ph >= 2048) ph -= 2048; const j = ph | 0;
      d[(i0 + i) % n] += (tab[j] + (tab[j + 1] - tab[j]) * (ph - j)) * g * z * pegel;
    }
  }
  /* Kurzes gefiltertes Rauschen: Besen, Zupfgeräusch, Hammer. */
  function wisch(d, t0, dauer, f, pegel, r, an = .002) {
    const n = d.length, m = dauer * SR | 0, i0 = t0 * SR | 0, w = Math.min(.95, 2 * Math.sin(Math.PI * f / SR)), q = .9; let lo = 0, ba = 0;
    for (let i = 0; i < m; i++) { const x = r() * 2 - 1; lo += w * ba; const hi = x - lo - q * ba; ba += w * hi; const s = i / SR; d[(i0 + i) % n] += (ba * .7 + hi * .3) * pegel * Math.min(1, s / an) * Math.pow(1 - i / m, 2); }
  }
  /* Sendesaal: vier Kammfilter und zwei Allpässe; der erste Durchlauf füllt nur die Verzögerer, damit die Schleife nahtlos bleibt. */
  function saal(d, anteil, laenge = .78) {
    const n = d.length, k = [.0297, .0371, .0411, .0437].map(x => ({ b: new Float32Array(x * SR | 0), i: 0, t: 0 })), a = [.005, .0017].map(x => ({ b: new Float32Array(x * SR | 0), i: 0 }));
    for (const [von, schreiben] of [[Math.max(0, n - SR), false], [0, true]]) for (let i = von; i < n; i++) {
      let s = 0; for (const c of k) { const y = c.b[c.i]; c.t += .45 * (y - c.t); c.b[c.i] = d[i] + c.t * laenge; if (++c.i >= c.b.length) c.i = 0; s += y; }
      s *= .25; for (const c of a) { const y = c.b[c.i], x = s + y * .6; c.b[c.i] = x; if (++c.i >= c.b.length) c.i = 0; s = y - x * .6; }
      if (schreiben) d[i] += s * anteil;
    }
  }
  function pegeln(d, rms = .15, spitze = .75) {
    let s = 0, c = 0, m = 0; for (const x of d) { const a = Math.abs(x); if (a > m) m = a; } for (const x of d) if (Math.abs(x) > m * .02) { s += x * x; c++; }
    const g = Math.min(rms / Math.sqrt(s / (c || 1)), spitze / (m || 1)); for (let i = 0; i < d.length; i++) d[i] *= g; return d;
  }

  /* Kleines Tanzorchester, eigener Foxtrott in F: Klarinette, drei Saxofone, gedämpfte Trompete, Gitarre, Bass, Besen. */
  function orchester(takte = 16) {
    const w = wellen(), r = wuerfel(7), S = 60 / 138, d = new Float32Array(Math.floor(takte * 4 * S * SR));
    const zeit = b => { const g = Math.floor(b), h = b - g; return (g + (h >= .5 ? .64 + (h - .5) * .72 : h * 1.28)) * S; };   // geschwungene Achtel
    const A = { F: [41, [60, 65, 69, 74]], D: [38, [60, 66, 69, 74]], g: [43, [58, 65, 67, 74]], C: [36, [58, 64, 67, 72]], B: [46, [58, 62, 67, 74]], b: [46, [58, 61, 67, 73]], G: [43, [59, 65, 67, 74]] };
    const folge = 'F D g C F D gC F B b F D G G C C'.split(' ');
    const lied = [
      [.5, .5, 72, 1, .5, 74, 1.5, 1, 77, 2.5, .5, 74, 3, 1, 72], [0, 1.5, 69, 1.5, .5, 72, 2, 1.5, 74, 3.5, .5, 73], [0, 1, 74, 1, .5, 70, 1.5, 1, 77, 2.5, .5, 74, 3, 1, 70], [0, 1.5, 67, 1.5, .5, 70, 2, 1.5, 76, 3.5, .5, 74],
      [.5, .5, 72, 1, .5, 74, 1.5, 1, 77, 2.5, .5, 79, 3, 1, 81], [0, 1.5, 78, 1.5, .5, 74, 2, 2, 72], [0, 1, 70, 1, 1, 74, 2, .5, 76, 2.5, .5, 74, 3, .5, 72, 3.5, .5, 70], [0, 2.4, 69],
      [0, 1, 74, 1, .5, 77, 1.5, 1.5, 79, 3, 1, 77], [0, 1, 73, 1, .5, 77, 1.5, 1.5, 79, 3, 1, 77], [0, 1.5, 81, 1.5, .5, 79, 2, 1, 77, 3, 1, 72], [0, 3, 74, 3, .5, 72, 3.5, .5, 73],
      [0, 1, 74, 1, .5, 71, 1.5, 1.5, 74, 3, 1, 77], [0, 1.5, 76, 1.5, .5, 74, 2, 2, 71], [0, 1, 72, 1, .5, 74, 1.5, 1, 76, 2.5, .5, 77, 3, 1, 79], [0, 2, 76, 2.5, .5, 70, 3, .5, 69, 3.5, .5, 67]
    ];
    for (let t = 0; t < takte; t++) {
      const b0 = t * 4, teilB = t >= 8 && t < 12, n = lied[t], c = folge[t];
      for (let i = 0; i < n.length; i += 3) {
        const l = n[i + 1] * S * .92, f = hz(n[i + 2]);
        if (teilB) note(d, zeit(b0 + n[i]), l, f, w.trompete, .17, { an: .018, vib: .006, takt: 5.8, von: .03 });
        else { note(d, zeit(b0 + n[i]), l, f, w.klarinette, .23, { an: .028, vib: .005, von: .025 }); note(d, zeit(b0 + n[i]) + .012, l, f / 2, w.sax, .055, { an: .05 }); }
      }
      if (t === 7) for (const [b, l, m] of [[2.5, .4, 77], [3, .4, 79], [3.5, .8, 81]]) note(d, zeit(b0 + b), l * S, hz(m), w.trompete, .13, { an: .015, von: .04 });
      for (let h = 0; h < 2; h++) {
        const [grund, akkord] = A[c[h] || c[0]], zb = b0 + h * 2;
        for (const [i, m] of akkord.slice(0, 3).entries()) for (const v of [-1, 1]) note(d, zeit(zb) + i * .006, 2 * S * .9, hz(m) * (1 + v * .0022), teilB ? w.geige : w.sax, .032, { an: .07, ab: .12, vib: .004, takt: 4.9 + i * .2 });
        const tief = h && c.length < 2 ? grund + (grund > 40 ? -5 : 7) : grund;
        note(d, zeit(zb) + r() * .006, .5 * S * 2, hz(tief), w.bass, .42, { an: .006, tau: .3, ab: .05, von: .05 }); wisch(d, zeit(zb), .02, 900, .05, r);
        const s = zeit(zb + 1) + r() * .007;
        for (const [i, m] of akkord.entries()) note(d, s + i * .003, .13, hz(m), w.gitarre, .085, { an: .003, tau: .07, ab: .03 });
        wisch(d, s, .11, 3600, .11, r, .012); wisch(d, zeit(zb), .07, 5200, .05, r, .006); wisch(d, zeit(zb + 1.5), .05, 5600, .045, r, .004);
      }
    }
    saal(d, .5); return pegeln(d);
  }

  /* Gemurmel mit Formanten: Lautfolge auswürfeln, Bahnen glätten, Stimmbandton und Reibung durch fünf Resonanzen. Kein Wort ist gemeint. */
  function sprache(sek, { grund, mund, tempo, saat }) {
    const r = wuerfel(saat), F = 60, nf = Math.ceil(sek * SR / F), spur = () => new Float32Array(nf), f1 = spur(), f2 = spur(), f3 = spur(), st = spur(), re = spur(), rf = spur(), f0 = spur();
    const V = [[760, 1280, 2500], [430, 1980, 2580], [290, 2180, 2900], [430, 800, 2450], [320, 820, 2280], [490, 1450, 2450], [570, 1780, 2500], [420, 1480, 2220], [300, 1700, 2180]], waehle = l => l[r() * l.length | 0];
    let i = 0; const seg = (ms, a, b, stimme, reib = 0, ort = 2500, hoehe = 1) => { const n = Math.max(1, Math.round(ms * tempo / 1000 * SR / F)); for (let j = 0; j < n && i < nf; j++, i++) { const x = j / n; f1[i] = a[0] + (b[0] - a[0]) * x; f2[i] = a[1] + (b[1] - a[1]) * x; f3[i] = a[2] + (b[2] - a[2]) * x; st[i] = stimme; re[i] = reib; rf[i] = ort; f0[i] = hoehe; } };
    const NEUTRAL = [480, 1450, 2450];
    while (i < nf) {
      const silben = 7 + (r() * 9 | 0), komma = 3 + (r() * 3 | 0); let letzte = NEUTRAL;
      for (let s = 0; s < silben && i < nf; s++) {
        const betont = s % 3 === (silben % 2) || r() < .15, x = s / silben, h = (1.24 - .36 * x) * (betont ? 1.16 : 1) * (s === silben - 1 ? .8 : 1) * (s === komma ? 1.15 : 1), v = waehle(betont ? V.slice(0, 5).concat(V.slice(6)) : [V[5], V[5], V[1], V[2]]), l = waehle('nmtkdbgsfrlwzh');
        const an = [v[0] * .55, (v[1] + 1500) / 2, v[2]];
        if (l === 'n' || l === 'm') seg(62, [260, l === 'n' ? 1500 : 1050, 2350], [260, l === 'n' ? 1550 : 1100, 2400], .34, 0, 0, h);
        else if ('tkz'.includes(l)) { seg(52, letzte, an, 0, 0, 0, h); seg(l === 'z' ? 62 : 16, an, an, 0, .8, l === 'k' ? 1900 : 4700, h); seg(14, an, v, .25, .2, 2500, h); }
        else if ('dbg'.includes(l)) { seg(38, [220, an[1], an[2]], [220, an[1], an[2]], .16, 0, 0, h); seg(9, an, an, .4, .4, l === 'g' ? 1700 : l === 'd' ? 3600 : 900, h); }
        else if (l === 's' || l === 'f') seg(l === 's' ? 86 : 70, letzte, an, .04, l === 's' ? .75 : .28, l === 's' ? (r() < .35 ? 2900 : 5200) : 3900, h);
        else if (l === 'r') for (let z = 0; z < 2; z++) { seg(20, [420, 1250, 2300], [420, 1250, 2300], .5, 0, 0, h); seg(18, [380, 1250, 2300], [420, 1250, 2300], .12, .1, 1800, h); }
        else if (l === 'l') seg(54, [340, 1250, 2650], [350, 1300, 2650], .5, 0, 0, h);
        else if (l === 'w') seg(48, [280, 900, 2250], [300, 1000, 2300], .3, .1, 3000, h);
        else seg(40, an, v, .06, .22, 1800, h);
        const zwei = betont && r() < .35 ? waehle([V[1], V[2], V[4]]) : v; seg((betont ? 118 : 62) * (s === silben - 1 ? 1.5 : 1) * (.9 + r() * .25), v, zwei, betont ? 1 : .68, 0, 0, h);
        if (r() < .45) { const c = waehle('ntsxl'); if (c === 'n' || c === 'l') seg(56, [270, 1500, 2400], [260, 1500, 2400], .36, 0, 0, h * .97); else if (c === 't') { seg(44, v, NEUTRAL, 0); seg(14, NEUTRAL, NEUTRAL, 0, .55, 4600, h); } else seg(74, v, NEUTRAL, .03, c === 's' ? .6 : .4, c === 's' ? 5000 : 2700, h); }
        letzte = zwei; if (s === komma) seg(140, letzte, NEUTRAL, 0);
      }
      seg(330 + r() * 330, letzte, NEUTRAL, 0);
    }
    const glaette = (a, ms) => { const c = 1 - Math.exp(-F / SR * 1000 / ms); let y = a[0]; for (let j = 0; j < nf; j++) a[j] = y += c * (a[j] - y); y = a[nf - 1]; for (let j = nf - 1; j >= 0; j--) a[j] = y += c * (a[j] - y); };
    glaette(f1, 11); glaette(f2, 14); glaette(f3, 14); glaette(st, 5); glaette(re, 3.5); glaette(f0, 38);
    const d = new Float32Array(nf * F), tab = wellen().stimme, y = new Float64Array(10), B = [75, 95, 140, 230, 320], co = new Float64Array(15); let ph = 0, u1 = 0, u2 = 0, x1 = 0, zitter = 1;
    for (let j = 0; j < nf; j++) {
      [f1[j], f2[j], f3[j], 3450, 4400].forEach((f, m) => { const q = Math.exp(-Math.PI * B[m] / SR), c = -q * q, b = 2 * q * Math.cos(TAU * f * mund / SR); co[m * 3] = 1 - b - c; co[m * 3 + 1] = b; co[m * 3 + 2] = c; });
      if (j % 12 === 0) zitter = 1 + (r() - .5) * .014;
      const inc = grund * f0[j] * zitter * 2048 / SR, rq = Math.exp(-Math.PI * 1300 / SR), rc = -rq * rq, rb = 2 * rq * Math.cos(TAU * Math.min(9000, rf[j] * mund) / SR);
      for (let i = 0; i < F; i++) {
        ph += inc; if (ph >= 2048) ph -= 2048; const w = r() * 2 - 1; let x = tab[ph | 0] * st[j] + w * .035 * st[j];
        for (let m = 0; m < 5; m++) { const o = co[m * 3] * x + co[m * 3 + 1] * y[m * 2] + co[m * 3 + 2] * y[m * 2 + 1]; y[m * 2 + 1] = y[m * 2]; y[m * 2] = o; x = o; }
        const u = w * re[j] + rb * u1 + rc * u2; u2 = u1; u1 = u; d[j * F + i] = x - .82 * x1 + u * .065; x1 = x;
      }
    }
    const rand = SR * .02; for (let j = 0; j < rand; j++) { d[j] *= j / rand; d[d.length - 1 - j] *= j / rand; }
    saal(d, .1, .5); return pegeln(d, .14, .72);
  }

  const PROGRAMME = {
    orchester, sprecher: (s = 26) => sprache(s, { grund: 108, mund: 1, tempo: 1, saat: 21 }), sprecherin: (s = 24) => sprache(s, { grund: 196, mund: 1.16, tempo: .88, saat: 5 }),
    /* Pausenzeichen: sieben Töne auf dem Glockenspiel, eigene Folge */
    glocken() {
      const d = new Float32Array(15 * SR), r = wuerfel(3);
      for (const x of [0, 7.5]) for (const [t, m, p] of [[.2, 86, 1], [.78, 81, .8], [1.36, 83, .85], [1.94, 78, .8], [2.75, 79, .85], [3.33, 88, 1], [3.95, 86, .95]]) {
        const f = hz(m), s = x + t + r() * .012; for (const [v, a, ab] of [[1, .5, 1.5], [2.756, .2, .5], [5.404, .07, .16]]) { const w = TAU * f * v / SR, n = Math.min(ab * 5, 5) * SR | 0, i0 = s * SR | 0, c = Math.exp(-1 / (ab * SR)); let e = a * p; for (let i = 0; i < n; i++) { d[(i0 + i) % d.length] += Math.sin(w * i) * e * Math.min(1, i / 12); e *= c; } }
        wisch(d, s, .006, 4200, .3 * p, r);
      }
      saal(d, .35); return pegeln(d, .13, .7);
    },
    /* Telegrafie, etwa 80 ms je Punkt, von Hand gegeben */
    morse() {
      const C = { V: '...-', D: '-..', E: '.', M: '--', U: '..-', S: '...', H: '....', I: '..', R: '.-.' }, r = wuerfel(9), p = .08, z = []; let t = .4;
      for (const w of 'VVV VVV DE MUSEUM MUSEUM HIER MUSEUM'.split(' ')) { for (const b of w) { for (const c of C[b]) { const l = (c === '-' ? 3 : 1) * p * (.94 + r() * .12); z.push([t, l]); t += l + p * (.94 + r() * .1); } t += 2 * p; } t += 4 * p; }
      const d = new Float32Array((t + 1.6) * SR | 0); for (const [a, l] of z) note(d, a, l, 720, welle([1, .12, .05]), .4, { an: .005, ab: .006 }); return pegeln(d, .15, .5);
    },
    /* Zeitzeichen: ein kurzer Ton je Sekunde, fünf lange vor der vollen Minute. Es läuft mit der Uhr des Rechners. */
    zeit() {
      const d = new Float32Array(60 * SR), w = welle([1, .08, .1]), r = wuerfel(4); let b = 0;
      for (let s = 0; s < 60; s++) note(d, s, s === 0 ? .5 : s > 54 ? .28 : .1, 1000, w, .4, { an: .003, ab: .006 });
      for (let i = 0; i < d.length; i++) { b += .02 * (r() - .5 - b * .4); d[i] += b * .06; } return pegeln(d, .13, .45);
    },
    /* Akkordeon, eigener Walzer in a-Moll */
    akkordeon() {
      const w = wellen(), S = 60 / 144, d = new Float32Array(48 * S * SR | 0), A = { a: [45, [57, 60, 64]], d: [38, [57, 62, 65]], E: [40, [56, 59, 62]], G: [43, [55, 59, 65]], C: [48, [55, 60, 64]], F: [41, [57, 60, 65]] };
      const lied = [[69, 72, 76], [76, 0, 77], [74, 77, 81], [76, 0, 0], [71, 74, 80], [77, 76, 74], [72, 71, 69], [64, 0, 0], [74, 76, 81], [79, 0, 77], [76, 79, 84], [81, 0, 79], [77, 76, 74], [71, 68, 71], [69, 0, 0], [69, 0, 0]];
      [...'aadaEEaadGCFdEaa'].forEach((c, t) => {
        lied[t].forEach((m, b) => { if (!m) return; let l = 1; while (b + l < 3 && !lied[t][b + l]) l++; for (const v of [-1, 0, 1]) note(d, (t * 3 + b) * S, l * S * .95, hz(m) * (1 + v * .0052), w.zunge, .12, { an: .03, ab: .05 }); });
        const [g, k] = A[c]; note(d, t * 3 * S, S * .7, hz(g), w.zunge, .2, { an: .02, ab: .05 }); for (const b of [1, 2]) for (const m of k) note(d, (t * 3 + b) * S, S * .35, hz(m), w.zunge, .055, { an: .015, ab: .04 });
      });
      saal(d, .35); return pegeln(d, .15, .7);
    },
    /* Klavier, eigenes langsames Stück in F */
    klavier() {
      const w = wellen(), r = wuerfel(12), S = 60 / 82, d = new Float32Array(32 * S * SR | 0);
      const ton = (b, m, p) => { const f = hz(m), t = b * S + r() * .012, l = klemm(3.2 - (m - 40) * .045, 1, 3); note(d, t, l, f, w.dunkel, .3 * p, { an: .003, tau: l * .42, ab: .1 }); note(d, t, l * .6, f * 1.0006, w.hell, .24 * p, { an: .002, tau: l * .13, ab: .1 }); wisch(d, t, .014, 1500, .12 * p, r); };
      const L = [[41, 48, 57, 60], [38, 45, 53, 57], [46, 53, 62, 65], [36, 48, 58, 64], [41, 48, 57, 60], [45, 52, 60, 64], [46, 53, 58, 62], [41, 48, 53, 57]];
      const R = [[0, 81, 1.5, 79, 2, 77], [0, 77, 1, 76, 2, 74], [0, 74, 1.5, 77, 2, 82, 3, 81], [0, 79, 3, 72], [0, 81, 1.5, 84, 2, 81], [0, 79, 1, 76, 2, 72], [0, 74, 1, 77, 2, 76, 3, 79], [0, 77]];
      L.forEach((a, t) => { [0, 1, 2, 3, 2, 1, 2, 3].forEach((x, i) => { if (t < 7 || i < 5) ton(t * 4 + i / 2, a[x], i ? .42 : .7); }); for (let i = 0; i < R[t].length; i += 2) ton(t * 4 + R[t][i], R[t][i + 1], .95); });
      saal(d, .4); return pegeln(d, .13, .75);
    },
    /* Luftstörungen: Knackser und ab und zu ein ferner Blitz */
    knistern() {
      const d = new Float32Array(11 * SR), r = wuerfel(31); let t = .05;
      while (t < 10.9) { t += -Math.log(1 - r()) / 9; wisch(d, t % 10.9, .0015 + r() * .006, 700 + r() * 2600, .1 + Math.pow(r(), 4) * 1.6, r, .0003); }
      for (const [s, l] of [[2.3, .28], [6.9, .42], [9.4, .2]]) for (let i = 0; i < l * 110; i++) wisch(d, s + Math.pow(r(), 1.7) * l, .004 + r() * .012, 500 + r() * 1500, .12 + r() * .45, r, .0004);
      return d;
    }
  };
  const fertig = new Map(), puffer = new WeakMap();
  const programm = (n, x) => { const s = n + (x || ''); if (!fertig.has(s)) fertig.set(s, PROGRAMME[n](x)); return fertig.get(s); };
  function klangpuffer(ctx, n, x) {
    const l = puffer.get(ctx) || puffer.set(ctx, new Map()).get(ctx), s = n + (x || '');
    if (!l.has(s)) { const d = programm(n, x), b = ctx.createBuffer(1, d.length, SR); b.copyToChannel(d, 0); l.set(s, b); }
    return l.get(s);
  }

  /* ---------- Senderplätze. p ist der Ort auf der Skala von 0 bis 1000. Die ohne Ort steht auf keiner Skala. ---------- */
  const BAENDER = {
    mw: [
      { p: 25, ort: 'Wien', prog: 'klavier', kraft: .3, schwund: .7 }, { p: 95, ort: 'Budapest', prog: 'akkordeon', kraft: .72, schwund: .85, fern: 1 },
      { p: 243, ort: 'Stuttgart', prog: 'sprecher', kraft: .95, schwund: .12 }, { p: 300, ort: 'Brüssel', prog: 'orchester', kraft: 1, schwund: .16 },
      { p: 378, ort: 'Lyon', prog: 'sprecherin', kraft: .3, schwund: .75, fern: .8 }, { p: 455, ort: 'Rom', prog: 'glocken', kraft: .85, schwund: .35 },
      { p: 525, ort: 'Oslo', prog: 'akkordeon', kraft: .26, schwund: .8 }, { p: 590, ort: 'Hamburg', prog: 'zeit', kraft: .9, schwund: .1 },
      { p: 668, prog: 'morse', kraft: .75, schwund: .4 }, { p: 735, ort: 'Bern', prog: 'orchester', kraft: .3, schwund: .7, fern: .8 },
      { p: 800, ort: 'Prag', prog: 'sprecherin', kraft: .66, schwund: .6, fern: .7 }, { p: 920, ort: 'Luxemburg', prog: 'klavier', kraft: .9, schwund: .45 }
    ],
    ukw: [{ p: 120, ort: 'Kiel', prog: 'sprecherin' }, { p: 300, ort: 'Bremen', prog: 'orchester' }, { p: 565, ort: 'Kassel', prog: 'klavier' }, { p: 820, ort: 'Ulm', prog: 'glocken' }]
  };
  const khz = p => 520 * Math.pow(1620 / 520, p / 1000), platzKhz = f => 1000 * Math.log(f / 520) / Math.log(1620 / 520), mhz = p => 87.5 + p * .013, platzMhz = f => (f - 87.5) / .013;

  /* ---------- Schaltung ---------- */
  const knoten = (k, art, werte = {}) => { const n = k.ctx['create' + art](); for (const [w, v] of Object.entries(werte)) if (n[w] instanceof AudioParam) n[w].value = v; else n[w] = v; return n; };
  const kennlinie = f => { const d = new Float32Array(1025); for (let i = 0; i < 1025; i++) d[i] = f(i / 512 - 1); return d; };
  const kette = (...n) => { n.reduce((a, b) => (a.connect(b), b)); return n[0]; };

  /* Vom Demodulator bis zum Zimmer: Klangregister, Lautstärke, Endröhre, Lautsprecher im Holzkasten. */
  function verstaerker(k) {
    const g = v => knoten(k, 'Gain', { gain: v }), f = (type, frequency, Q, gain = 0) => knoten(k, 'BiquadFilter', { type, frequency, Q, gain });
    const ein = g(1), tief = f('lowshelf', 260, .7), hell = f('peaking', 2200, .8), laut = g(.5), waerme = g(0), roehre = knoten(k, 'WaveShaper', { curve: kennlinie(x => Math.tanh(1.5 * x + .12) / 1.5 - .0796) });
    const holz = f('peaking', 122, 1.4, 5.5), kasten = f('peaking', 238, 2.2, 3.5), pappe = f('highpass', 72, .8), brumm = g(0), aus = g(.62);
    kette(ein, tief, hell, laut, roehre, waerme, pappe, holz, kasten, aus, k.aus); aus.connect(k.hall('gehaeuse', .22)); aus.connect(k.hall('zimmer', .1));
    const netz = k.merke(k.ctx.createOscillator()), im = new Float32Array(14); [[1, .5], [2, 1], [3, .3], [4, .4], [6, .22], [8, .1], [10, .05], [12, .03]].forEach(([n, a]) => im[n] = a);
    netz.setPeriodicWave(k.ctx.createPeriodicWave(new Float32Array(14), im)); netz.frequency.value = 50; netz.connect(brumm).connect(holz); netz.start();
    return { ein, tief, hell, laut, waerme, brumm };
  }

  /* Regler, der im Betrieb gleitet und in der Regalprobe auf der Audio-Uhr vorgezeichnet wird. */
  class Zug {
    constructor(param, wert, tau = .014) { this.param = param; param.value = this.wert = wert; this.tau = tau; }
    auf(v, t, plan) { if (plan) { if (!this.los) { this.param.setValueAtTime(this.wert, plan); this.los = 1; } this.param.linearRampToValueAtTime(v, t); } else if (Math.abs(v - this.wert) > 1e-4 * (1 + Math.abs(v))) this.param.setTargetAtTime(v, t, this.tau); this.wert = v; }
  }

  /* Der Empfänger: alle Sender eines Bandes laufen weiter, ob man sie hört oder nicht. stelle() rechnet aus, was beim Zeigerstand p durchkommt. */
  function empfaenger(k, band, ziel, t, auswahl, kurz = {}) {
    const mw = band === 'mw', g = v => knoten(k, 'Gain', { gain: v }), f = (type, frequency, Q = .7) => knoten(k, 'BiquadFilter', { type, frequency, Q }), quellen = [], aus = g(0);
    const start = (q, versatz = 0) => { q.start(t, versatz); quellen.push(q); return q; };
    const schleife = (n, x) => { const q = k.ctx.createBufferSource(); q.buffer = klangpuffer(k.ctx, n, x); q.loop = true; return k.merke(q); };
    const zf = g(1);
    if (mw) kette(zf, f('lowpass', 4300, .54), f('lowpass', 4400, 1.31), aus, ziel); else kette(zf, f('lowpass', 10500), aus, ziel);
    aus.gain.setValueAtTime(0, t); aus.gain.linearRampToValueAtTime(1, t + .05);

    const rausch = k.rauschen(mw ? 'rosa' : 'weiss'), rg = g(0); kette(rausch, mw ? f('highpass', 280, .5) : f('highshelf', 2400), rg, zf); start(rausch, Math.random() * 3);
    const knack = schleife('knistern'), kg = g(0); knack.connect(kg).connect(zf); start(knack, Math.random() * 10);
    const rauschen = new Zug(rg.gain, 0, .03), knacken = new Zug(kg.gain, 0, .03);
    const krummlinie = kennlinie(mw ? x => Math.tanh(5 * x) * .5 + Math.abs(x) * .8 - .1 : x => Math.sin(7 * x) * .6);

    const st = (auswahl || BAENDER[band]).map(s => {
      const q = schleife(s.prog, kurz[s.prog]), feld = g(1), seite = f('highpass', 70, .6), klar = g(0), krumm = g(0);
      q.connect(feld);
      if (s.fern) {   // Bodenwelle und Raumwelle löschen einander aus: ein wandernder Kammfilter
        const v = knoten(k, 'Delay', { delayTime: .0009 }), m = g(-.85 * s.fern), lfo = k.merke(k.ctx.createOscillator()), hub = g(.0006); lfo.frequency.value = .11 + Math.random() * .05; lfo.connect(hub).connect(v.delayTime); start(lfo); kette(q, v, m, feld);
      }
      kette(feld, seite, klar, zf); kette(seite, knoten(k, 'WaveShaper', { curve: krummlinie }), f('bandpass', mw ? 1500 : 2500, .6), krumm, zf);
      const o = { ...s, klar: new Zug(klar.gain, 0), krumm: new Zug(krumm.gain, 0), seite: new Zug(seite.frequency, 70), phase: Math.random() * 100 };
      if (mw) {        // der Träger: Differenzton zum Empfänger, ganz nah am Sender nur noch ein Schweben der Lautstärke
        const pf = k.merke(k.ctx.createOscillator()), pg = g(0), sg = g(0); pf.setPeriodicWave(k.ctx.createPeriodicWave(new Float32Array(4), new Float32Array([0, 1, .09, .03])));
        pf.connect(pg).connect(zf); pf.connect(sg).connect(feld.gain); start(pf); o.pfiff = new Zug(pf.frequency, 4300); o.pegel = new Zug(pg.gain, 0); o.schweb = new Zug(sg.gain, 0, .05);
      }
      start(q, s.versatz ?? (Date.now() / 1000) % q.buffer.duration); return o;
    });

    const schwund = (s, z) => { const x = z + s.phase, w = .5 + .28 * Math.sin(x * .83) + .16 * Math.sin(x * 1.91 + 1) + .06 * Math.sin(x * 4.7); return 1 - s.schwund * w * w; };
    let gerastet = null;
    return {
      /* liefert die Feldstärke für das magische Auge */
      stelle(p, t, zeit, plan, regung = 1) {
        if (!mw) {
          let am = null; for (const s of st) { s.d = Math.abs(p - s.p); if (!am || s.d < am.d) am = s; }
          if (gerastet && gerastet.d > 14) gerastet = null; if (am.d < 9) gerastet = am;       // fängt sich spät und lässt spät los
          const q = gerastet === am ? 1 - weich((am.d - 9) / 6) * .5 : weich((24 - am.d) / 16) * .34, rand = 4 * q * (1 - q);
          for (const s of st) { const w = s === am ? q : 0; s.klar.auf(w > .4 ? w * 1.05 : 0, t, plan); s.krumm.auf(s === am ? rand * .5 : 0, t, plan); s.seite.auf(w > .9 ? 40 : 300, t, plan); }
          rauschen.auf(.004 + .17 * Math.pow(1 - q, 1.4), t, plan); knacken.auf(.012 + rand * .5, t, plan); return gerastet === am ? .95 - am.d * .02 : q;
        }
        let summe = 0;
        for (const s of st) { s.d = Math.abs(p - s.p); s.feld = s.d > 60 ? 0 : s.kraft * schwund(s, zeit); s.da = s.feld * Math.exp(-Math.pow(s.d / 13.5, 2.2)); summe += s.da; }
        const regelung = Math.pow(1 / Math.max(.34, summe), .62);                                // Schwundregelung hebt schwache Sender an
        for (const s of st) {
          if (s.d > 60 && s.weg) continue; s.weg = s.d > 60;
          const x = klemm(s.d / 44), hoch = 4300 * Math.pow(x, 1.22), wurzel = Math.sqrt(s.feld);
          s.klar.auf(s.da * regelung, t, plan); s.krumm.auf(wurzel * .42 * Math.exp(-Math.pow((s.d - 17) / 8.5, 2)), t, plan); s.seite.auf(70 + 1000 * Math.pow(klemm(s.d / 26), 1.5), t, plan);
          s.pfiff.auf(hoch, t, plan); s.pegel.auf(.15 * (.4 + .6 * regung) * wurzel * weich((46 - s.d) / 22) * klemm(hoch / 190) / Math.sqrt(1 + Math.pow(hoch / 1500, 2)), t, plan);
          s.schweb.auf(s.d < 7 ? .4 * klemm(s.d - .35) * klemm((7 - s.d) / 3) : 0, t, plan);
        }
        const frei = klemm(1 - summe * 1.05); rauschen.auf(.03 + .3 * Math.pow(frei, .8) * (.86 + .14 * Math.sin(zeit * .7 + Math.sin(zeit * .31) * 2)), t, plan); knacken.auf(.14 + .4 * frei, t, plan);
        return klemm(summe);
      },
      stopp(t) { aus.gain.cancelScheduledValues(t); aus.gain.setTargetAtTime(0, t, .02); quellen.forEach(q => { try { q.stop(t + .2); } catch {} }); }
    };
  }

  /* Drucktaste: Kunststoff, Schaltschieber aus Blech, dann der Schlag im Holzkasten; die alte Taste springt heraus. */
  function tastenklang(k, t, springt = true, pegel = .72) {
    const v = () => .9 + Math.random() * .2, w = (s, p) => k.koerper({ t: s, pegel: p * pegel * v(), streuung: .03, moden: [[118, .8, .11], [187, .7, .09], [312, .5, .07], [545, .32, .045], [890, .16, .03]] });
    k.stoss({ t, dauer: .005, freq: 3100 * v(), q: 1.2, pegel: .2 * pegel }); k.stoss({ t: t + .012, dauer: .022, freq: 1700, bis: 1100, q: .9, pegel: .1 * pegel, art: 'rosa' });
    k.stoss({ t: t + .034, dauer: .012, freq: 1300 * v(), q: .8, pegel: .5 * pegel }); w(t + .034, .5); k.koerper({ t: t + .034, pegel: .07 * pegel, moden: [[2140, .6, .05], [3370, .4, .035]] });
    if (springt) { const s = t + .062 + Math.random() * .012; k.stoss({ t: s, dauer: .007, freq: 2300 * v(), q: 1, pegel: .26 * pegel }); w(s, .24); }
  }

  /* ---------- Zeichnung ---------- */
  const f2 = x => +x.toFixed(1), rr = (x, y, w, h, r) => { const [a, b, c, d] = Array.isArray(r) ? r : [r, r, r, r]; return `M${f2(x + a)} ${f2(y)}H${f2(x + w - b)}A${b} ${b} 0 0 1 ${f2(x + w)} ${f2(y + b)}V${f2(y + h - c)}A${c} ${c} 0 0 1 ${f2(x + w - c)} ${f2(y + h)}H${f2(x + d)}A${d} ${d} 0 0 1 ${f2(x)} ${f2(y + h - d)}V${f2(y + a)}A${a} ${a} 0 0 1 ${f2(x + a)} ${f2(y)}Z`; };
  const kreis = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  let zaehler = 0;
  /* Fläche mit Lichtkante oben links und Schatten unten rechts, beides auf die Form beschnitten */
  const form = (d, grund, licht, schatten, l = 2.5, s = 5, vor = 'roehrenradio-') => { const c = `${vor}f${++zaehler}`; return `<clipPath id="${c}"><path d="${d}"/></clipPath><g clip-path="url(#${c})"><path d="${d}" fill="${licht}"/><g transform="translate(${l} ${l})"><g clip-path="url(#${c})"><path d="${d}" fill="${schatten}"/><path d="${d}" fill="${grund}" transform="translate(${-s - l} ${-s - l})"/></g></g></g>`; };
  function maserung(x, y, w, h, n, saat) {
    const r = wuerfel(saat), z = []; for (let i = 0; i < n; i++) {
      const y0 = y + (i + r() * .8) / n * h, a = 3 + r() * 7, b = 1.2 + r() * r() * 6, ph = r() * 6, s = 5, o = [], u = [];
      for (let j = 0; j <= s; j++) { const px = x + w * j / s, py = y0 + Math.sin(ph + j * 1.15) * a; o.push([px, py - b * (.3 + .7 * Math.sin(Math.PI * (j + .4) / (s + .8)))]); u.unshift([px, py + b * .4]); }
      const bahn = p => p.slice(1).map((q, j) => { const v = p[j], m = (v[0] + q[0]) / 2; return `C${f2(m)} ${f2(v[1])} ${f2(m)} ${f2(q[1])} ${f2(q[0])} ${f2(q[1])}`; }).join('');
      z.push(`<path fill="${r() < .6 ? '#6e321c' : '#8a4529'}" d="M${f2(o[0][0])} ${f2(o[0][1])}${bahn(o)}L${f2(u[0][0])} ${f2(u[0][1])}${bahn(u)}Z"/>`);
    } return z.join('');
  }
  const HOLZ = ['#7c3b22', '#b0673f', '#5a2614'], ELFENBEIN = ['#efe3c4', '#fffaea', '#cdbb90'], MESSING = ['#c79a4b', '#f0d18b', '#94692b'], DUNKEL = '#2b130b';

  function plan(breit) {
    return breit ? { B: 740, H: 514, kasten: [8, 30, 694, 472], tuch: [44, 62, 622, 182], auge: [355, 236, 27], skala: [44, 276, 622, 106], rand: 26, reihen: [[290, 0], [316, 331], [354, 377]], schrift: 13.5, zahl: 12.6, knopf: [[106, 442, 50], [604, 442, 50]], tasten: [180, 416, 66, 50, 5], worte: [[180, 405, 'start', 'Lautstärke'], [530, 405, 'end', 'Senderwahl']], maser: 26 }
      : { B: 324, H: 468, kasten: [2, 16, 314, 442], tuch: [16, 32, 286, 104], auge: [159, 134, 21], skala: [12, 164, 294, 116], rand: 18, reihen: [[178, 0], [202, 216, 230], [252, 275]], schrift: 11.6, zahl: 11.2, knopf: [[59, 398, 47], [259, 398, 47]], tasten: [16, 290, 54, 46, 4], worte: [[159, 384, 'middle', 'Lautstärke'], [159, 424, 'middle', 'Senderwahl']], maser: 22 };
  }

  function zeichnung(L, schmal) {
    const I = 'roehrenradio-', [kx, ky, kw, kh] = L.kasten, [tx, ty, tw, th] = L.tuch, [sx, sy, sw, sh] = L.skala, [ax, ay, ar] = L.auge, r0 = schmal ? 30 : 46, X = p => f2(sx + L.rand + p / 1000 * (sw - 2 * L.rand));
    const front = rr(kx, ky, kw, kh, [r0, r0, 14, 14]), [zy, ny, uy] = L.reihen, zeile = (y, h) => `M${sx + L.rand} ${y}H${sx + sw - L.rand}v${h}H${sx + L.rand}z`;
    const striche = (von, bis, schritt, platz, y, h, gross) => { let d = ''; for (let f = von; f <= bis; f += schritt) { const g = f % gross === 0; d += `M${f2(X(platz(f)) - .6)} ${y}h1.2v${g ? h : h * .55}h-1.2z`; } return d; };
    const namen = (band, y) => BAENDER[band].filter(s => s.ort).map((s, i) => { const n = Array.isArray(y) ? y[schmal ? [2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0][i] : i % 2 ? 0 : 1] : y; return `<text x="${X(s.p)}" y="${n}" text-anchor="${s.p < 60 && !schmal ? 'middle' : 'middle'}">${s.ort}</text>`; }).join('');
    const strich = schmal ? 183 : 294, ustrich = schmal ? 257 : 359, mitte = schmal ? 238 : 338.5;
    const [qx, qy, qw, qh, ql] = L.tasten, tb = [['aus', 'Aus'], ['mw', 'MW'], ['ukw', 'UKW'], ['sprache', 'Sprache'], ['musik', 'Musik']], breite = 5 * qw + 4 * ql;
    const knopf = ([x, y, r], art, name) => `<g class="dreh ${art}" role="slider" tabindex="0" aria-label="${name}" data-x="${x}" data-y="${y}">
      <circle class="fokus" cx="${x}" cy="${y}" r="${r + 5}"/><circle cx="${x + 6}" cy="${y + 7}" r="${r}" fill="rgba(0,0,0,.28)"/>
      ${form(kreis(x, y, r), '#e3d4ae', '#fffaea', '#b9a578', 2.5, 5)}
      <g class="rad" data-m="${x} ${y}">${reihe(40, n => `<rect x="${x - 1.3}" y="${y - r + 1.5}" width="2.6" height="${f2(r * .13)}" fill="#a8946a" transform="rotate(${n * 9} ${x} ${y})"/>`).join('')}</g>
      ${form(kreis(x, y, r * .79), ...ELFENBEIN, 2.5, 4)}${form(kreis(x, y, r * .47), ...MESSING, 2, 3.5)}<path d="${kreis(x, y, r * .34)}" fill="#d3a858"/>
      <g class="rad" data-m="${x} ${y}"><rect x="${x - 2.2}" y="${f2(y - r * .74)}" width="4.4" height="${f2(r * .2)}" rx="2.2" fill="#7c3b22"/></g></g>`;
    return `<svg viewBox="0 0 ${L.B} ${L.H}" role="group" aria-label="Röhrenradio mit Skala, magischem Auge, fünf Tasten und zwei Drehknöpfen">
    <defs><clipPath id="${I}front"><path d="${front}"/></clipPath><clipPath id="${I}tuch"><path d="${rr(tx, ty, tw, th, schmal ? 14 : 20)}"/></clipPath><clipPath id="${I}skala"><path d="${rr(sx, sy, sw, sh, 8)}"/></clipPath><clipPath id="${I}schacht"><path d="M${qx - 20} ${qy - 20}h${breite + 40}v${qh + 24}h${-breite - 40}z"/></clipPath>
    <pattern id="${I}stoff" width="12" height="8" patternUnits="userSpaceOnUse"><rect width="12" height="8" fill="#dcc48d"/><path d="M0 0h5v2H0zM6 4h5v2H6z" fill="#eddcae"/><path d="M6 0h5v2H6zM0 4h5v2H0z" fill="#cfb476"/><path d="M5 0h1v8H5zM11 0h1v8h-1z" fill="#c4a764"/></pattern>
    <linearGradient id="${I}glas" x2="0" y2="1"><stop offset="0" stop-color="#5a3a17"/><stop offset="1" stop-color="#412910"/></linearGradient></defs>
    <path d="M${kx + 26} ${ky + kh - 4}H${L.B - (schmal ? 0 : 4)}L${L.B - (schmal ? 8 : 26)} ${L.H}H${kx + 40}z" fill="rgba(0,0,0,.22)"/>
    <path d="M${kx + 30} ${ky + kh - 3}h46v${L.H - ky - kh - 1}h-40zM${kx + kw - 76} ${ky + kh - 3}h46l-6 ${L.H - ky - kh - 4}h-40z" fill="${DUNKEL}"/>
    <path d="${rr(kx + 9, ky - (schmal ? 11 : 17), kw - 18, 120, r0 - 6)}" fill="#9a5434"/><path d="M${kx + r0 + 3} ${ky - (schmal ? 11 : 17)}h${kw - 2 * r0 - 6}v2.5h${-(kw - 2 * r0 - 6)}z" fill="#c98a5f"/>
    ${form(front, HOLZ[0], HOLZ[1], HOLZ[2], 3, schmal ? 5 : 8)}
    <g clip-path="url(#${I}front)"><g transform="translate(3 3)"><g clip-path="url(#${I}front)">${maserung(kx, ky + 8, kw - (schmal ? 9 : 12), kh - (schmal ? 14 : 20), L.maser, 17)}</g></g></g>
    <path d="${rr(tx - 7, ty - 7, tw + 14, th + 14, schmal ? 20 : 26)}" fill="${HOLZ[2]}"/>
    ${form(rr(tx - 5, ty - 5, tw + 10, th + 10, schmal ? 18 : 24), ...ELFENBEIN, 2, 2.5)}<path d="${rr(tx - .5, ty - .5, tw + 1, th + 1, schmal ? 14 : 20)}" fill="${MESSING[2]}"/>
    <g clip-path="url(#${I}tuch)"><rect x="${tx}" y="${ty}" width="${tw}" height="${th}" fill="url(#${I}stoff)"/>
      <g fill="#8a6a30" opacity=".17">${schmal ? `<circle cx="${tx + tw * .5}" cy="${ty + th * .52}" r="46"/><circle cx="${tx + 38}" cy="${ty + th * .5}" r="24"/><circle cx="${tx + tw - 38}" cy="${ty + th * .5}" r="24"/>` : `<circle cx="${tx + tw * .5}" cy="${ty + th * .5}" r="82"/><circle cx="${tx + 88}" cy="${ty + th * .5}" r="48"/><circle cx="${tx + tw - 88}" cy="${ty + th * .5}" r="48"/>`}</g>
      <path d="M${tx} ${ty}h${tw}v${schmal ? 6 : 9}H${tx + (schmal ? 6 : 9)}v${th}H${tx}z" fill="#8a6a30" opacity=".42"/>
      <g fill="#b48d3f">${reihe(schmal ? 2 : 3, n => `<path d="M${tx} ${f2(ty + th * n / (schmal ? 3 : 4) - 1.5)}h${tw}v3h${-tw}z"/>`).join('')}</g><g fill="#f0d18b">${reihe(schmal ? 2 : 3, n => `<path d="M${tx} ${f2(ty + th * n / (schmal ? 3 : 4) - 2.5)}h${tw}v1.4h${-tw}z"/>`).join('')}</g></g>
    <path d="${rr(sx - 6, sy - 6, sw + 12, sh + 12, 13)}" fill="${HOLZ[2]}"/>${form(rr(sx - 4, sy - 4, sw + 8, sh + 8, 11), ...MESSING, 1.8, 2)}
    <g class="skala"><g clip-path="url(#${I}skala)"><rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" fill="#1c130d"/><g class="lampe"><rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" fill="url(#${I}glas)"/><path d="M${sx} ${sy}h${sw}v3H${sx}z" fill="#e7b765"/><path d="M${sx} ${sy + sh - 3}h${sw}v3H${sx}z" fill="#b98538"/></g>
      <g class="zeile mw"><path d="${striche(550, 1600, 50, platzKhz, strich, 7, 100)}"/><g class="zahl">${[60, 70, 80, 100, 120, 140, 160].map(n => `<text x="${X(platzKhz(n * 10))}" y="${zy[0]}" text-anchor="middle">${n}</text>`).join('')}</g>${namen('mw', ny)}</g>
      <path class="linie" d="${zeile(mitte, 1.2)}"/>
      <g class="zeile ukw">${namen('ukw', uy[0])}<path d="${striche(88, 100, .5, platzMhz, ustrich, 7, 1)}"/><g class="zahl">${[88, 90, 92, 94, 96, 98, 100].map(n => `<text x="${X(platzMhz(n))}" y="${uy[1]}" text-anchor="middle">${n}</text>`).join('')}</g></g>
      <g class="zeiger"><path d="M-6 ${sy}h12l-4.6 8h-2.8z"/><rect x="-1.4" y="${sy}" width="2.8" height="${sh}"/></g>
      <path d="M${sx + sw * .56} ${sy}h${sw * .13}l${-sh * .5} ${sh}h${-sw * .13}z" fill="#fff" opacity=".05"/></g></g>
    <circle cx="${ax + 4}" cy="${ay + 5}" r="${ar + 5}" fill="rgba(0,0,0,.25)"/>${form(kreis(ax, ay, ar + 5), ...MESSING, 2, 3)}
    <circle cx="${ax}" cy="${ay}" r="${ar}" fill="#10170f"/><g class="auge"><circle cx="${ax}" cy="${ay}" r="${ar - 2}" fill="#3fc47c"/><circle cx="${ax}" cy="${ay}" r="${f2(ar * .7)}" fill="#6df0a6"/><path class="schatten" fill="#12381f"/></g><circle cx="${ax}" cy="${ay}" r="${f2(ar * .33)}" fill="#0b0d0a"/><path d="M${f2(ax - ar * .72)} ${f2(ay - ar * .3)}A${f2(ar * .78)} ${f2(ar * .78)} 0 0 1 ${f2(ax - ar * .1)} ${f2(ay - ar * .77)}L${f2(ax - ar * .1)} ${f2(ay - ar * .62)}A${f2(ar * .63)} ${f2(ar * .63)} 0 0 0 ${f2(ax - ar * .58)} ${f2(ay - ar * .24)}z" fill="#fff" opacity=".3"/>
    <path d="${rr(qx - 6, qy - 6, breite + 12, qh + 12, 9)}" fill="${HOLZ[2]}"/><path d="${rr(qx - 4, qy - 4, breite + 8, qh + 8, 7)}" fill="${DUNKEL}"/>
    <g clip-path="url(#${I}schacht)">${tb.map(([t, n], i) => { const x = qx + i * (qw + ql); return `<g class="taste" data-t="${t}" role="button" tabindex="0" aria-label="${{ aus: 'Ausschalten', mw: 'Mittelwelle', ukw: 'Ultrakurzwelle', sprache: 'Klang für Sprache', musik: 'Klang für Musik' }[t]}" aria-pressed="false"><rect x="${x}" y="${qy - 2}" width="${qw}" height="${qh + 4}" fill="${DUNKEL}"/><g class="hub">${form(rr(x, qy, qw, qh + 8, 6), ...ELFENBEIN, 2.2, 4)}<path d="${rr(x + 2, qy + 2, qw - 6, 9, [4, 4, 1, 1])}" fill="#fffaea"/><path d="M${x + 2} ${qy + 11}h${qw - 6}v2h${-qw + 6}z" fill="#d9c89f"/><text x="${x + qw / 2 - 1}" y="${qy + qh / 2 + 11}" text-anchor="middle">${n}</text></g><path class="fokus" d="${rr(x + 2, qy + 1, qw - 4, qh - 2, 6)}"/></g>`; }).join('')}</g>
    ${L.worte.map(([x, y, a, t]) => `<text class="wort" x="${x}" y="${y}" text-anchor="${a}">${t}</text>`).join('')}
    ${schmal ? '<path d="M121 391l10-5v10zM197 431l-10-5v10z" fill="#f6e7c2"/>' : ''}${knopf(L.knopf[0], 'laut', 'Lautstärke')}${knopf(L.knopf[1], 'wahl', 'Senderwahl')}</svg>`;
  }

  const M = 'roehrenradio-m-', MINI = (() => {
    const f = (d, [g, l, s], a, b) => form(d, g, l, s, a, b, M), kn = x => `${f(kreis(x, 172, 17), ['#e3d4ae', '#fffaea', '#b9a578'], 2, 3)}<circle cx="${x}" cy="172" r="7.5" fill="${MESSING[0]}"/>`;
    return `<svg viewBox="0 0 240 200" aria-hidden="true"><path d="M24 190H240l-8 10H30z" fill="rgba(0,0,0,.22)"/><path d="M26 190h18v9H28zM182 190h18l-2 9h-16z" fill="${DUNKEL}"/><path d="${rr(11, 44, 206, 50, 14)}" fill="#a35c3a"/>${f(rr(8, 50, 212, 144, [18, 18, 6, 6]), HOLZ, 2.5, 5)}
    ${f(rr(20, 61, 187, 56, 9), ELFENBEIN, 1.5, 2)}<path d="${rr(24, 65, 179, 48, 6)}" fill="#d8bf85"/><path d="M24 76h179v3H24zM24 88h179v3H24zM24 100h179v3H24z" fill="#b48d3f"/>
    <path d="${rr(20, 123, 187, 27, 4)}" fill="#33210f"/><path d="M31 131h22v3H31zM62 137h26v3H62zM112 131h18v3h-18zM140 137h24v3h-24zM174 131h22v3h-22z" fill="#ffe9b8"/><path d="M98 123h4.5v27H98z" fill="#ff7a3c"/>
    <circle cx="114" cy="113" r="13" fill="${MESSING[0]}"/><circle cx="114" cy="113" r="10" fill="#4fd98f"/><path d="M114 113l-2.400 10.200h4.800zM114 113l-2.400-10.200h4.800z" fill="#12381f"/><circle cx="114" cy="113" r="3.500" fill="#0b0d0a"/>
    ${kn(39)}${kn(188)}<path d="${rr(62, 158, 103, 26, 4)}" fill="${DUNKEL}"/>${[65, 85, 105, 125, 145].map((x, i) => `<path d="${rr(x, i === 1 ? 165 : 161, 17, i === 1 ? 19 : 21, 2.500)}" fill="${i === 1 ? '#d9c89f' : '#f3e8cc'}"/>`).join('')}</svg>`;
  })();

  /* ---------- Bedienung ---------- */
  function aufbau(buehne, k) {
    const ruhig = matchMedia('(prefers-reduced-motion:reduce)'), DREH = 170, LEER = 'aus';
    let ziel = 285, p = 285, v = 0, laut = .62, taste = LEER, klang = 'musik';          // Zeiger, Schwung, Regler, Tasten
    let vs = null, rx = null, heiss = 0, abkuehlt = 0, regung = 0, auge = 0, glut = 0, schleife = null, abbruch = 0, vorher = LEER;
    let schmal = null, L, T;

    const kante = x => klemm(x, 0, 1000), an = () => taste !== LEER;
    const waermestand = () => an() ? heiss : Math.max(0, heiss - (performance.now() - abkuehlt) / 14000);

    /* Anzeige */
    function zeige() {
      if (!T) return; const [sx, , sw] = L.skala, x = sx + L.rand + p / 1000 * (sw - 2 * L.rand);
      T.zeiger.setAttribute('transform', `translate(${x.toFixed(2)} 0)`);
      const dreh = (g, w) => g.querySelectorAll('.rad').forEach(e => e.setAttribute('transform', `rotate(${w.toFixed(1)} ${e.dataset.m})`));
      if (T.p !== p) { T.p = p; dreh(T.wahl, p / DREH * 360 + 40); } if (T.l !== laut) { T.l = laut; dreh(T.laut, -140 + laut * 280); }
      const [ax, ay, ar] = L.auge, w = (66 - 63 * auge) * Math.PI / 180, r = ar - 1.5, s = f2(Math.sin(w) * r), c = f2(Math.cos(w) * r);
      T.schatten.setAttribute('d', `M${ax} ${ay}L${f2(ax - s)} ${f2(ay + c)}A${r} ${r} 0 0 0 ${f2(ax + s)} ${f2(ay + c)}ZM${ax} ${ay}L${f2(ax - s)} ${f2(ay - c)}A${r} ${r} 0 0 1 ${f2(ax + s)} ${f2(ay - c)}Z`); T.auge.style.opacity = glut.toFixed(3);
      const band = taste === LEER ? vorher === LEER ? 'mw' : vorher : taste, naechster = BAENDER[band].reduce((a, b) => Math.abs(b.p - p) < Math.abs(a.p - p) ? b : a), nah = Math.abs(naechster.p - p);
      const wert = band === 'mw' ? `${Math.round(khz(p))} Kilohertz` : `${mhz(p).toFixed(1).replace('.', ',')} Megahertz`, wort = `${wert}${nah < 30 && naechster.ort ? `, ${nah < 7 ? '' : 'nahe '}${naechster.ort}` : ''}${an() ? nah < 7 ? ', Sender eingestellt' : '' : ', ausgeschaltet'}`;
      if (T.wort !== wort) { T.wort = wort; T.wahl.setAttribute('aria-valuetext', wort); }
      if (T.jetzt !== Math.round(p)) T.wahl.setAttribute('aria-valuenow', T.jetzt = Math.round(p));
    }
    function tastenbild() {
      if (!T) return; T.svg.classList.toggle('an', an()); T.svg.classList.toggle('b-mw', taste !== 'ukw'); T.svg.classList.toggle('b-ukw', taste === 'ukw');
      T.tasten.forEach(t => { const tief = t.dataset.t === taste || t.dataset.t === klang; t.classList.toggle('tief', tief); t.setAttribute('aria-pressed', tief); });
      T.laut.setAttribute('aria-valuenow', Math.round(laut * 100)); T.laut.setAttribute('aria-valuetext', Math.round(laut * 100) + ' Prozent');
    }

    /* Ein Bild: Schwungrad, Zeiger, Röhrenwärme, Empfang */
    function takt(dt) {
      dt = Math.min(dt, .1); const alt = p;
      if (v) { ziel += v * dt; v *= Math.exp(-dt / .4); if (ziel <= 0 || ziel >= 1000) { if (Math.abs(v) > 60) anschlag(); v = 0; ziel = kante(ziel); } if (Math.abs(v) < 5) v = 0; }
      if (p !== ziel) { const s = (ziel - p) * (1 - Math.exp(-dt / .05)), m = 1000 * dt; p = Math.abs(ziel - p) < .03 ? ziel : p + klemm(s, -m, m); }
      regung = Math.max(regung * Math.exp(-dt / 1.6), klemm(Math.abs(p - alt) / (dt || 1) / 6));      // ein stehender Pfiff tritt langsam zurück
      if (an()) heiss = Math.min(1, heiss + dt / 5.4);
      let feld = 0;
      if (vs && an()) {
        const t = k.jetzt; k.zuletzt = performance.now();
        vs.waermezug.auf(Math.pow(weich((heiss - .42) / .55), 1.6), t); vs.brummzug.auf(.026 * weich((heiss - .17) / .3) * (1.7 - .7 * weich((heiss - .5) * 2.5)), t);
        if (rx) feld = rx.stelle(p, t, ruhig.matches ? 0 : t, 0, regung);
      }
      const hell = an() ? weich((heiss - .5) / .5) : 0; glut += (hell - glut) * (1 - Math.exp(-dt / .25)); auge += (feld * hell - auge) * (1 - Math.exp(-dt / .11));
      zeige(); if (an() || v || p !== ziel || glut > .01) return true; glut = 0; zeige(); schleife = null; return false;
    }
    const lauf = () => { schleife ||= k.bild((s, dt) => takt(dt)); };

    /* Klang des Geräts selbst */
    const lautheit = () => 2.2 * laut * laut;
    const anschlag = () => { const t = k.jetzt + .005; k.stoss({ t, dauer: .012, freq: 900, pegel: .1 }); k.koerper({ t, pegel: .12, moden: [[150, .7, .08], [290, .5, .05]] }); };
    const register = t => { if (!vs) return; vs.tief.gain.setTargetAtTime(klang === 'sprache' ? -15 : 1.5, t, .02); vs.hell.gain.setTargetAtTime(klang === 'sprache' ? 6 : 0, t, .02); };

    /* Die Programme werden in den stillen Sekunden des Aufwärmens gerechnet, eines je Schritt. */
    const alle = ['orchester', 'sprecher', 'knistern', 'akkordeon', 'glocken', 'zeit', 'morse', 'sprecherin', 'klavier'];
    function empfang(band) {
      const n = alle.find(x => !fertig.has(x)); if (n) { programm(n); k.nach(.02, () => { if (taste === band) empfang(band); }); return; }
      rx = empfaenger(k, band, vs.ein, k.jetzt + .02);
    }
    function schalte(neu, sofort) {
      const alt = taste, t = k.jetzt + .01;
      if (neu === 'sprache' || neu === 'musik') { tastenklang(k, t, klang !== neu, .6); klang = neu; register(t + .03); return tastenbild(); }
      if (!sofort) tastenklang(k, t, alt !== neu);
      if (neu === alt) return tastenbild();
      if (neu === LEER) {
        heiss = waermestand(); taste = LEER; vorher = alt; abkuehlt = performance.now();
        if (vs) { const w = vs.waerme.gain, b = vs.brumm.gain, r = rx; w.setTargetAtTime(0, t + .05, .16); b.setTargetAtTime(0, t + .05, .09); vs.laut.gain.setTargetAtTime(.05, t + .05, .2); k.nach(1.2, () => r && r.stopp(k.jetzt)); }
        k.koerper({ t: t + .05, pegel: .16 * laut, moden: [[62, 1, .16], [118, .5, .1]] }); vs = rx = null;
      } else {
        if (alt === LEER) {
          heiss = waermestand(); vs = verstaerker(k); vs.laut.gain.value = lautheit(); vs.waermezug = new Zug(vs.waerme.gain, 0, .06); vs.brummzug = new Zug(vs.brumm.gain, 0, .12); register(t);
        } else { rx?.stopp(t + .02); rx = null; k.stoss({ t: t + .036, dauer: .03, freq: 420, typ: 'lowpass', pegel: .12 * laut }); }
        taste = neu; if (alle.every(x => fertig.has(x))) rx = empfaenger(k, neu, vs.ein, t + .09); else k.nach(.12, () => { if (taste === neu) empfang(neu); });
      }
      tastenbild(); zeige(); lauf();
    }
    /* Wer in die Vorführung hineingreift, übernimmt das laufende Gerät. */
    function uebernimm() { if (performance.now() - abbruch < 80 && vorher !== LEER && !an()) { abbruch = 0; heiss = Math.max(heiss, .1); schalte(vorher, true); } }

    function stelleLaut(x) { laut = klemm(x); if (vs) vs.laut.gain.setTargetAtTime(lautheit(), k.jetzt, .02); tastenbild(); zeige(); }
    function drehknopf(el, art) {
      let winkel = 0, zeit = 0, zieht = false; const c = el.querySelector('.rad');
      const mass = e => { const m = c.ownerSVGElement.getBoundingClientRect(), s = m.width / L.B, x = e.clientX - m.left - el.dataset.x * s, y = e.clientY - m.top - el.dataset.y * s; return { w: Math.atan2(y, x), r: Math.hypot(x, y) }; };
      el.onpointerdown = e => { if (e.button) return; uebernimm(); el.setPointerCapture(e.pointerId); el.focus({ preventScroll: true }); zieht = true; v = 0; if (art === 'wahl') ziel = p; winkel = mass(e).w; zeit = e.timeStamp; el.classList.add('zieht'); e.preventDefault(); };
      el.onpointermove = e => {
        if (!zieht) return; const m = mass(e); if (m.r < 9) { winkel = m.w; return; }
        let d = m.w - winkel; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; winkel = m.w;
        if (art === 'laut') return stelleLaut(laut + d / TAU * 360 / 280);
        const s = d / TAU * DREH, dt = Math.max(.004, (e.timeStamp - zeit) / 1000), vorn = ziel; zeit = e.timeStamp; ziel = kante(ziel + s); tempo += (klemm((ziel - vorn) / dt, -900, 900) - tempo) * .35; if (ziel !== vorn + s && Math.abs(tempo) > 80) { anschlag(); tempo = 0; } lauf();
      };
      let tempo = 0; const los = e => { if (!zieht) return; zieht = false; el.classList.remove('zieht'); if (art === 'wahl') { v = e.type === 'pointerup' && e.timeStamp - zeit < 60 && Math.abs(tempo) > 30 ? tempo : 0; tempo = 0; lauf(); } };
      el.onpointerup = el.onpointercancel = el.onlostpointercapture = los;
      const schritt = d => { uebernimm(); if (art === 'laut') return stelleLaut(laut + d * .04); v = 0; ziel = kante(ziel + d * 2); lauf(); };
      el.onkeydown = e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10, Home: -1e4, End: 1e4 }[e.key]; if (d) { e.preventDefault(); schritt(d); } };
      el.addEventListener('wheel', e => { if (document.activeElement !== el) return; e.preventDefault(); const d = (e.deltaY || e.deltaX) * (e.deltaMode ? 16 : 1); schritt(klemm(d / (art === 'laut' ? 40 : 12), -8, 8)); }, { passive: false });
    }
    function baue() {
      const breit = buehne.clientWidth === 0 || buehne.clientWidth > 480; if (schmal === !breit) return; schmal = !breit; L = plan(breit);
      buehne.innerHTML = zeichnung(L, schmal); const q = s => buehne.querySelector(s);
      T = { svg: q('svg'), zeiger: q('.zeiger'), auge: q('.auge'), schatten: q('.schatten'), laut: q('.dreh.laut'), wahl: q('.dreh.wahl'), tasten: [...buehne.querySelectorAll('.taste')] };
      for (const [e, max] of [[T.laut, 100], [T.wahl, 1000]]) { e.setAttribute('aria-valuemin', 0); e.setAttribute('aria-valuemax', max); }
      drehknopf(T.laut, 'laut'); drehknopf(T.wahl, 'wahl');
      for (const t of T.tasten) {
        let maus = 0; const los = () => { abbruch = 0; schalte(t.dataset.t); };
        t.onpointerdown = e => { if (e.pointerType === 'mouse' && !e.button) { maus = e.timeStamp; los(); } }; t.onclick = e => { if (maus && e.timeStamp - maus < 1500) { maus = 0; return; } los(); };
        t.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); los(); } };
      }
      const s = q('.skala'); let zieht = false; const hin = e => { const m = T.svg.getBoundingClientRect(), x = (e.clientX - m.left) / m.width * L.B; v = 0; ziel = kante((x - L.skala[0] - L.rand) / (L.skala[2] - 2 * L.rand) * 1000); lauf(); };
      s.onpointerdown = e => { if (e.button) return; uebernimm(); s.setPointerCapture(e.pointerId); zieht = true; hin(e); }; s.onpointermove = e => { if (zieht) hin(e); }; s.onpointerup = s.onpointercancel = s.onlostpointercapture = () => { zieht = false; };
      zeige(); tastenbild();
    }
    baue(); new ResizeObserver(baue).observe(buehne);

    const gleite = (nach, dauer) => new Promise(r => { const von = ziel; v = 0; k.bild(s => { const x = klemm(s / dauer); ziel = von + (nach - von) * weich(x); lauf(); if (x === 1) r(); return x < 1; }); });
    return {
      async vorfuehren() {
        const platz = ziel, kalt = waermestand() < .4;
        await gleite(199, .5); schalte('mw'); await k.warte(kalt ? 3.9 : 1.8);
        await gleite(243, .9); await k.warte(1.5); await gleite(300, 1.2); await k.warte(1.9);
        schalte('ukw'); await k.warte(2.4); schalte('aus'); await k.warte(.5); await gleite(platz, .5); vorher = LEER;
      },
      ruhe() { if (an()) { heiss = waermestand(); vorher = taste; abkuehlt = performance.now(); } else vorher = LEER; abbruch = performance.now(); taste = LEER; vs = rx = schleife = null; v = 0; ziel = p; glut = auge = 0; tastenbild(); zeige(); }
    };
  }

  /* Regalprobe: Taste, Rauschen, Pfiff, Stimme, Pfiff, Tanzorchester. */
  function probe(k, t0) {
    const vor = performance.now(), kurz = { orchester: 3, sprecher: 3 }; klangpuffer(k.ctx, 'orchester', 3); klangpuffer(k.ctx, 'sprecher', 3); klangpuffer(k.ctx, 'knistern');
    const spaet = 'startRendering' in k.ctx ? 0 : Math.max(0, (performance.now() - vor) / 1000 - .03), t = t0 + spaet, vs = verstaerker(k), D = 3;
    vs.laut.gain.value = .85; vs.tief.gain.value = 1.5; const b = vs.brumm.gain; b.setValueAtTime(.014, t); b.setValueAtTime(.014, t + D - .2); b.linearRampToValueAtTime(0, t + D);
    const w = vs.waerme.gain; w.setValueAtTime(0, t); w.setValueAtTime(0, t + .05); w.linearRampToValueAtTime(1, t + .16); w.setValueAtTime(1, t + D - .22); w.linearRampToValueAtTime(0, t + D - .02);
    const rx = empfaenger(k, 'mw', vs.ein, t, [{ ...BAENDER.mw[2], versatz: .55, schwund: 0 }, { ...BAENDER.mw[3], versatz: .1, schwund: 0 }], kurz);
    const weg = [[0, 206], [.12, 208], [.62, 243], [1.22, 243.5], [1.85, 300], [2.72, 300], [3, 316]], ort = s => { const i = weg.findIndex(x => x[0] > s), [a, pa] = weg[Math.max(0, i - 1)], [b, pb] = weg[i < 0 ? weg.length - 1 : i]; return i < 0 ? pb : pa + (pb - pa) * weich((s - a) / (b - a)); };
    tastenklang(k, t); for (let s = .008; s < D; s += .008) rx.stelle(ort(s), t + s, s, t); return D + spaet;
  }

  Museum.exponat({
    id: 'roehrenradio', name: 'Röhrenradio', zeit: 'In westdeutschen Wohnzimmern der 1950er Jahre',
    bedienung: 'Drück MW oder UKW und warte, bis die Röhren warm sind. Dreh dann am rechten Knopf oder zieh den Zeiger über die Skala, bis sich das grüne Auge schließt.',
    schild: {
      was: 'Ein großes Radio gehörte in den Jahren des Wirtschaftswunders zu den Dingen, die sich viele als Erstes wünschten. Ein Gerät von 1957 kostete 355 Mark, fast einen durchschnittlichen Bruttomonatslohn. Beim Sendersuchen half das magische Auge, eine kleine Röhre mit grünem Leuchtbild, das zeigte, wann der Zeiger genau richtig stand.',
      ende: 'In den 1960er Jahren ersetzten Transistoren die Röhren weitgehend, und mit ihnen ging das Warten aufs Warmwerden. Das Pfeifen gehörte zur Mittelwelle und hielt sich länger. UKW, in Deutschland seit dem 28. Februar 1949 auf Sendung, war weniger störanfällig, und am 31. Dezember 2015 gingen auch die letzten großen deutschen Mittelwellensender vom Netz.',
      klang: 'Treffen im Empfänger zwei fast gleiche Schwingungen zusammen, hörst du ihren Abstand als Pfeifen. Je näher sie einander kommen, desto tiefer wird der Ton, bis er ganz verschwindet: Dann sitzt der Sender. Auf Mittelwelle bleiben für Musik und Stimmen höchstens 4,5 Kilohertz, darum fehlen die Höhen, und jeder ferne Blitz knackt mit. UKW steckt den Klang in die Frequenz der Welle statt in ihre Stärke, deshalb rauscht es zwischen den Sendern und ist im nächsten Moment klar.'
    },
    quellen: [
      { titel: 'museum-digital Westfalen: Röhrenradio von 1957/58, Stadtmuseum Hagen', url: 'https://westfalen.museum-digital.de/object/5808' },
      { titel: 'teltarif.de: UKW-Radio, Geschichte und Technik', url: 'https://www.teltarif.de/radio/ukw/' },
      { titel: 'Wikipedia: Mittelwelle', url: 'https://de.wikipedia.org/wiki/Mittelwelle' },
      { titel: 'Wikipedia: Amplitudenmodulation', url: 'https://de.wikipedia.org/wiki/Amplitudenmodulation' }
    ],
    mini: MINI, probe, aufbau
  });
})();
