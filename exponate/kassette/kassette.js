/* Kassettenrekorder: tragbares Gerät um 1980. Ein echtes Bandmodell (Wickelradien, Bandweg) treibt Bild und Klang zugleich. */
(() => {
  'use strict';
  const { sin, cos, exp, PI, min, max, abs, sqrt, floor, random } = Math, TAU = PI * 2;
  const leicht = (a, s = .1) => a * (1 + (random() * 2 - 1) * s), klemme = (x, a, b) => max(a, min(b, x));

  /* ---------- Musik: zwei eigene Stücke, Abtastwert für Abtastwert gerechnet ---------- */
  const SR = 32000, hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const lege = (d, t, dauer, fn) => { const n = d.length, a = Math.round(t * SR), m = floor(dauer * SR); for (let i = 0; i < m; i++) d[(a + i) % n] += fn(i / SR); };
  const kante = (p, d) => p < d ? (p /= d, p + p - p * p - 1) : p > 1 - d ? (p = (p - 1) / d, p * p + p + p + 1) : 0;
  const saege = (p, d) => 2 * p - 1 - kante(p, d);

  const bum = (d, t, p = 1) => { let ph = 0; lege(d, t, .34, s => { ph += TAU * (50 + 125 * exp(-s * 34)) / SR; return p * (sin(ph) * exp(-s * 8) + (s < .004 ? random() - .5 : 0) * .6); }); };
  const snare = (d, t, p = 1) => { let ph = 0, v = 0; lege(d, t, .25, s => { const w = random() * 2 - 1, h = w - v; v = w; ph += TAU * (184 + 70 * exp(-s * 60)) / SR; const tor = s < .17 ? .34 + .6 * exp(-s * 32) : .34 * max(0, 1 - (s - .17) / .06); return p * (sin(ph) * exp(-s * 20) * .6 + (h * .32 + w * .22) * tor); }); };
  const klatsch = (d, t, p = 1) => { let a = 0, b = 0; lege(d, t, .2, s => { const w = random() * 2 - 1; a += .42 * (w - a); b += .12 * (a - b); const e = s < .033 ? exp(-(s % .011) * 190) : exp(-(s - .033) * 24) * .8; return p * (a - b) * e * 1.3; }); };
  const becken = (d, t, p = 1, dauer = .05) => { let v = 0, u = 0; lege(d, t, dauer * 2, s => { const w = random() * 2 - 1, h = w - v, g = h - u; v = w; u = h; return p * g * .16 * exp(-s * 3.2 / dauer); }); };
  const tom = (d, t, f, p = 1) => { let ph = 0; lege(d, t, .3, s => { ph += TAU * f * (1 + .7 * exp(-s * 26)) / SR; return p * sin(ph) * exp(-s * 9); }); };
  const bass = (d, t, dauer, m, p = 1) => { const dp = hz(m) / SR; let a = 0, b = .3, lo = 0, ba = 0;
    lege(d, t, dauer + .03, s => { a = (a + dp) % 1; b = (b + dp / 2) % 1; const x = saege(a, dp) * .7 + (b < .5 ? .35 : -.35), f = 2 * sin(PI * (240 + 1700 * exp(-s * 13)) / SR); lo += f * ba; ba += f * (x - lo - .62 * ba);
      return p * lo * min(1, s * 500) * (s < dauer ? exp(-s * 2.2) : exp(-dauer * 2.2) * max(0, 1 - (s - dauer) / .03)); }); };
  const flaeche = (d, t, dauer, m, p = 1, hell = 1100, an = .16, ab = .5) => { const f0 = hz(m) / SR, d1 = f0 * 1.0035, d2 = f0 * .9962; let a = random(), b = random(), x1 = 0, x2 = 0; const g = 1 - exp(-TAU * hell / SR);
    lege(d, t, dauer + ab, s => { a = (a + d1) % 1; b = (b + d2) % 1; x1 += g * (saege(a, d1) + saege(b, d2) - x1); x2 += g * (x1 - x2); return p * x2 * .5 * min(1, s / an) * (s < dauer ? 1 : 1 - (s - dauer) / ab); }); };
  const stimme = (d, t, dauer, m, p = 1) => { let a = 0, x = 0; const f0 = hz(m) / SR; lege(d, t, dauer + .09, s => { const f = f0 * (1 + .0045 * sin(TAU * 5.4 * s) * min(1, s * 4)); a = (a + f) % 1; const q = saege(a, f) - saege((a + .28) % 1, f); x += .34 * (q - x); return p * x * .5 * min(1, s * 120) * (s < dauer ? .7 + .3 * exp(-s * 7) : .7 * max(0, 1 - (s - dauer) / .09)); }); };
  const glocke = (d, t, dauer, m, p = 1) => { const f = TAU * hz(m); lege(d, t, dauer + .35, s => { const e = min(1, s * 600) * exp(-s * 3.1) * min(1, (dauer + .35 - s) * 12); return p * e * (sin(f * s + 1.5 * exp(-s * 7) * sin(f * 2 * s)) + .28 * sin(f * 1.003 * s + .8 * exp(-s * 18) * sin(f * 7 * s))); }); };

  const melodie = (liste, fn) => liste.flatMap(([takt, ...n]) => n.map(([s, m, l]) => fn(takt * 16 + s, m, l)));
  const STUECKE = {
    /* Seite A: a-Moll, 112 Schläge, nächtlich */
    A: { takt: 240 / 112, takte: 16, noten(bis = 16) {
      const T = this.takt, s16 = T / 16, o = [];
      const akk = [[57, 60, 64, 71], [57, 60, 64, 69], [53, 57, 60, 64], [55, 59, 62, 67], [50, 57, 60, 65], [52, 57, 60, 64], [53, 57, 60, 65], [52, 56, 59, 62], [57, 60, 64, 71], [55, 60, 64, 67], [50, 57, 60, 65], [55, 59, 62, 67], [53, 57, 60, 64], [52, 55, 59, 64], [50, 57, 60, 65], [52, 56, 59, 62]];
      const grund = [45, 45, 41, 43, 38, 48, 41, 40, 45, 48, 38, 43, 41, 40, 38, 40], lauf = [0, 0, 12, 0, 0, 12, 7, 12];
      for (let b = 0; b < bis; b++) {
        const t = b * T;
        o.push(d => bum(d, t, .9), d => bum(d, t + 7 * s16, .6), d => bum(d, t + 8 * s16, .85), d => snare(d, t + 4 * s16, .8), d => snare(d, t + 12 * s16, .85));
        for (let i = 0; i < 16; i += 2) o.push(d => becken(d, t + i * s16, i % 4 ? .75 : .45, i === 14 ? .13 : .04));
        lauf.forEach((h, i) => o.push(d => bass(d, t + i * 2 * s16, s16 * 1.6, grund[b] + h, .8)));
        akk[b].forEach(m => o.push(d => flaeche(d, t, T * .94, m, .13)));
        if (b % 8 === 7) [[12, 210], [13, 210], [14, 150], [15, 105]].forEach(([s, f]) => o.push(d => tom(d, t + s * s16, f, .6)));
        if (b > 7 && b < 12) for (let i = 0; i < 16; i++) o.push(d => stimme(d, t + i * s16, s16 * .5, akk[b][[0, 2, 1, 3, 2, 1, 3, 2][i % 8]] + 12, .17));
      }
      const mel = [[0, [0, 76, 3], [3, 72, 3], [6, 74, 2], [10, 71, 4]], [1, [0, 69, 6], [8, 67, 2], [10, 69, 2], [12, 72, 4]], [2, [0, 69, 3], [3, 72, 3], [6, 77, 4], [12, 76, 4]], [3, [0, 74, 6], [8, 71, 3], [11, 67, 5]], [4, [0, 77, 3], [3, 76, 3], [6, 74, 2], [10, 69, 6]], [5, [2, 72, 2], [4, 76, 4], [8, 74, 2], [10, 72, 2], [12, 69, 4]], [6, [0, 72, 3], [3, 74, 3], [6, 76, 6], [14, 77, 2]], [7, [0, 76, 8], [10, 74, 2], [12, 71, 4]],
        [12, [0, 81, 3], [3, 79, 3], [6, 76, 4], [12, 72, 4]], [13, [0, 79, 3], [3, 76, 3], [6, 74, 2], [10, 71, 6]], [14, [0, 74, 2], [2, 77, 4], [8, 81, 4], [12, 77, 4]], [15, [0, 80, 6], [8, 76, 2], [10, 74, 2], [12, 71, 4]]];
      melodie(mel.filter(x => x[0] < bis), (s, m, l) => { o.push(d => stimme(d, s * s16, l * s16 * .92, m, .5), d => stimme(d, (s + 3) * s16, l * s16 * .8, m, .16), d => stimme(d, (s + 6) * s16, l * s16 * .7, m, .07)); });
      return o;
    } },
    /* Seite B: D-Dur, 124 Schläge, hell */
    B: { takt: 240 / 124, takte: 16, noten(bis = 16) {
      const T = this.takt, s16 = T / 16, o = [];
      const akk = [[62, 66, 69], [61, 64, 69], [59, 62, 66], [59, 62, 67], [62, 66, 69], [61, 66, 69], [62, 67, 71], [61, 64, 69], [59, 62, 66], [59, 62, 67], [62, 66, 69], [61, 64, 69], [59, 64, 67], [59, 62, 67], [57, 62, 64], [57, 61, 64]];
      const grund = [38, 37, 35, 43, 38, 42, 43, 45, 35, 43, 38, 45, 40, 43, 45, 45];
      for (let b = 0; b < bis; b++) {
        const t = b * T;
        for (let i = 0; i < 4; i++) o.push(d => bum(d, t + i * 4 * s16, .85), d => becken(d, t + (i * 4 + 2) * s16, .8, .1), d => becken(d, t + (i * 4 + 3) * s16, .35), d => bass(d, t + i * 4 * s16, s16 * 1.2, grund[b], .7), d => bass(d, t + (i * 4 + 2) * s16, s16 * 1.7, grund[b] + 12, .85));
        o.push(d => klatsch(d, t + 4 * s16, .95), d => klatsch(d, t + 12 * s16, 1), d => bass(d, t + 15 * s16, s16 * .8, grund[b] + 7, .7));
        akk[b].forEach(m => { o.push(d => flaeche(d, t, T * .94, m - 12, .11, 900)); for (const [s, l] of b % 2 ? [[2, 1.4], [6, 1.4], [10, 3]] : [[3, 1.4], [6, 1.4], [11, 2]]) o.push(d => flaeche(d, t + s * s16, l * s16, m, .17, 2600, .008, .08)); });
        if (b % 8 === 7) [[13, 240], [14, 180], [15, 125]].forEach(([s, f]) => o.push(d => tom(d, t + s * s16, f, .6)));
      }
      const mel = [[0, [0, 78, 2], [3, 81, 3], [6, 78, 2], [8, 76, 2], [11, 74, 5]], [1, [2, 76, 2], [4, 73, 2], [6, 76, 4], [12, 69, 4]], [2, [0, 74, 2], [3, 78, 3], [6, 76, 2], [8, 74, 2], [11, 71, 5]], [3, [2, 71, 2], [4, 74, 2], [6, 79, 4], [12, 78, 4]], [4, [0, 81, 3], [3, 78, 3], [6, 74, 2], [10, 76, 2], [12, 78, 4]], [5, [0, 73, 4], [6, 69, 2], [8, 73, 2], [10, 78, 6]], [6, [0, 79, 2], [3, 83, 3], [6, 81, 2], [8, 79, 2], [10, 74, 4]], [7, [0, 76, 8], [10, 78, 2], [12, 76, 4]],
        [8, [2, 78, 2], [4, 83, 4], [10, 81, 2], [12, 78, 4]], [9, [2, 79, 2], [4, 83, 4], [10, 86, 6]], [10, [0, 85, 2], [2, 86, 2], [4, 81, 6], [12, 78, 4]], [11, [0, 76, 6], [8, 73, 2], [10, 76, 4]], [12, [0, 79, 3], [3, 76, 3], [6, 79, 2], [10, 83, 6]], [13, [0, 81, 3], [3, 79, 3], [6, 74, 6]], [14, [2, 76, 2], [4, 78, 2], [6, 81, 6]], [15, [0, 85, 4], [6, 81, 2], [8, 78, 2], [10, 76, 4]]];
      melodie(mel.filter(x => x[0] < bis), (s, m, l) => { o.push(d => glocke(d, s * s16, l * s16, m, .42), d => glocke(d, (s + 3) * s16, l * s16, m, .13)); });
      return o;
    } }
  };

  /* Auf gleiche Lautheit bringen; Spitzen weich begrenzen wie ein voll ausgesteuertes Band. */
  function aussteuern(d) { let q = 0; for (let i = 0; i < d.length; i += 3) q += d[i] * d[i]; const g = .27 / sqrt(q / (d.length / 3)); for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * g * 1.1) * .92; return d; }
  /* Fürs Spulen: tiefpassgefiltert und halbe Abtastrate, damit das schnell gelesene Band nicht spiegelt. */
  function zeitraffer(d) {
    const n = d.length, h = n >> 1, vor = new Float32Array(h), rueck = new Float32Array(h), a = 1 - exp(-TAU * 1600 / SR); let x = 0, y = 0, z = 0, hoch = 0;
    for (let i = -4000; i < n; i++) { x += a * (d[(i + n) % n] - x); y += a * (x - y); z += a * (y - z); hoch += .05 * (z - hoch); if (i >= 0 && !(i & 1) && i >> 1 < h) vor[i >> 1] = z - hoch; }
    for (let i = 0; i < h; i++) rueck[i] = vor[h - 1 - i];
    return { vor, rueck };
  }
  /* Das ganze Band in kleinen Portionen rechnen, damit die Seite dabei flüssig bleibt. */
  const baender = {}, luft = () => new Promise(r => setTimeout(r));
  function band(seite) {
    return baender[seite] ||= (async () => {
      const s = STUECKE[seite], d = new Float32Array(Math.round(s.takt * s.takte * SR)); let t = performance.now();
      for (const note of s.noten()) { note(d); if (performance.now() - t > 6) { await luft(); t = performance.now(); } }
      await luft(); aussteuern(d); await luft();
      return (baender[seite].fertig = { dauer: d.length / SR, normal: d, ...zeitraffer(d) });
    })();
  }
  const puffer = (ctx, d, sr) => { const b = ctx.createBuffer(1, d.length, sr); b.copyToChannel(d, 0); return b; };
  let auftakt = null;                                   // ein einzelner Takt für die Regalprobe
  const einTakt = () => { if (!auftakt) { const s = STUECKE.A; auftakt = new Float32Array(Math.round((s.takt + .5) * SR)); s.noten(1).forEach(n => n(auftakt)); aussteuern(auftakt); } return auftakt; };

  /* ---------- Mechanik ---------- */
  function mischer(k, raum = .12) { const g = k.ctx.createGain(); g.connect(k.aus); g.connect(k.hall('zimmer', raum)); return g; }
  /* Harter Kunststoff schlägt auf ein Blechchassis. */
  function klack(k, t, p = 1, hell = 1) {
    const ziel = mischer(k); p *= .86;
    k.stoss({ t, dauer: .004, freq: leicht(2900 * hell), q: .8, pegel: .62 * p, ziel });
    k.stoss({ t: t + .0012, dauer: .016, freq: leicht(1150 * hell), q: 1, pegel: .6 * p, ziel });
    k.koerper({ t, pegel: .5 * p, streuung: .05, ziel, moden: [[128, .9, .06], [306, .75, .05], [718, .5, .032], [1240 * hell, .4, .022]] });
    k.koerper({ t: t + .001, pegel: .13 * p, streuung: .03, ziel, moden: [[868, .6, .12], [1590, .6, .15], [2430, .45, .1], [3650, .22, .07]] });
  }
  function feder(k, t, dauer, p = 1, von = 380, bis = 900) {
    k.stoss({ t, an: dauer * .8, dauer: dauer * .3, freq: leicht(von), bis, q: 2.2, art: 'rosa', pegel: .26 * p, ziel: mischer(k, .06) });
    for (let i = 0; i < 3; i++) k.stoss({ t: t + dauer * (.2 + .25 * i + random() * .08), dauer: .003, freq: leicht(2100, .3), q: 3, pegel: .05 * p });
  }
  function tasteRein(k, t, p = 1) {
    k.stoss({ t, dauer: .006, freq: leicht(1700), q: 1, pegel: .1 * p });
    feder(k, t + .006, .052, p);
    klack(k, t + leicht(.062, .06), leicht(p, .08));
    k.koerper({ t: t + .082, pegel: .3 * p, streuung: .05, ziel: mischer(k), moden: [[96, .9, .07], [212, .6, .05], [534, .3, .03]] });   // Kopfschlitten
    k.stoss({ t: t + .083, dauer: .01, freq: 620, q: 1.2, pegel: .22 * p });
  }
  function tasteRaus(k, t, p = 1) {
    klack(k, t, leicht(.62 * p), 1.22);
    k.stoss({ t: t + leicht(.017), dauer: .005, freq: 1900, q: 1.4, pegel: .16 * p }); k.stoss({ t: t + leicht(.031), dauer: .004, freq: 2300, q: 1.6, pegel: .08 * p });
    k.koerper({ t: t + .002, pegel: .05 * p, moden: [[1130, .8, .16], [1710, .5, .12]] });                       // Zugfeder klingt nach
  }
  function riegel(k, t, p = 1) { k.stoss({ t, dauer: .004, freq: leicht(2300), q: 1.2, pegel: .4 * p }); k.koerper({ t, pegel: .25 * p, moden: [[410, .7, .03], [980, .6, .025], [2150, .3, .03]] }); }
  function klappeAuf(k, t) {
    const ziel = mischer(k, .1); riegel(k, t);
    k.stoss({ t: t + .02, an: .1, dauer: .5, freq: 720, bis: 240, q: .9, art: 'rosa', pegel: .13, ziel });        // Dämpfer: Fett und Luft
    for (let i = 0; i < 7; i++) k.stoss({ t: t + .05 + i * leicht(.058, .2), dauer: .004, freq: leicht(1300, .3), q: 4, pegel: .035, ziel });
    k.koerper({ t: t + .52, pegel: .34, ziel, moden: [[104, .9, .08], [232, .6, .06], [505, .35, .04], [1180, .1, .03]] });
    k.koerper({ t: t + .61, pegel: .1, ziel, moden: [[118, .8, .06], [251, .6, .05]] });
  }
  function klappeZu(k, t) { k.stoss({ t, an: .12, dauer: .06, freq: 300, bis: 800, q: .9, art: 'rosa', pegel: .1 }); klack(k, t + .16, .85, .88); riegel(k, t + .172, .8); klappern(k, t + .165, .4); }
  /* Leichte Polystyrolschale, in der zwei Wickel lose liegen. */
  function klappern(k, t, p = 1) {
    const ziel = mischer(k, .1);
    for (const [x, a] of [[0, 1], [leicht(.027), .55], [leicht(.055), .7], [leicht(.09), .3], [leicht(.118), .18]]) {
      k.stoss({ t: t + x, dauer: .004, freq: leicht(3300), q: 1.1, pegel: .3 * a * p, ziel });
      k.koerper({ t: t + x, pegel: .26 * a * p, streuung: .06, ziel, moden: [[590, .7, .03], [1130, .8, .024], [1870, .5, .02], [2740, .4, .014]] });
    }
  }
  function schaben(k, t, dauer, p = 1) { k.stoss({ t, an: dauer * .4, dauer: dauer * .6, freq: 1500, bis: 2400, q: .8, art: 'rosa', pegel: .12 * p }); }
  const knistern = (k, t, p = 1) => { k.stoss({ t, dauer: leicht(.012, .5), freq: leicht(3600, .35), q: 1.5, pegel: .11 * p }); k.stoss({ t: t + .004, dauer: .03, freq: leicht(1900, .3), q: .9, art: 'rosa', pegel: .08 * p }); };
  /* Bandende: Das Band strafft sich, der Motor zieht dagegen. */
  function straff(k, t) { k.koerper({ t, pegel: .3, moden: [[88, .9, .09], [176, .5, .07], [640, .2, .04]] }); k.stoss({ t, dauer: .012, freq: 900, q: 1.5, pegel: .22 }); k.stoss({ t: t + .02, an: .26, dauer: .06, freq: 260, bis: 520, q: 3, art: 'rosa', pegel: .16 }); }

  /* Kleiner Breitbandlautsprecher im Kunststoffgehäuse */
  function lautsprecher(k, pegel = 1) {
    const c = k.ctx, ein = c.createGain(), kurve = new Float32Array(513); for (let i = 0; i < 513; i++) { const x = i / 256 - 1; kurve[i] = Math.tanh(x * 1.6) / Math.tanh(1.6); }
    ein.gain.value = .19 * pegel; let x = ein;
    const f = (typ, freq, Q, g = 0) => { const b = c.createBiquadFilter(); b.type = typ; b.frequency.value = freq; b.Q.value = Q; b.gain.value = g; x = x.connect(b); };
    f('highpass', 190, .8); f('highpass', 150, .7); f('peaking', 420, 1, 2.5); f('peaking', 1450, .8, 3); const ws = c.createWaveShaper(); ws.curve = kurve; x = x.connect(ws);
    f('peaking', 2900, 2, 2.5); f('lowpass', 5000, .75); f('lowpass', 6200, .6);
    x.connect(k.aus); x.connect(k.hall('gehaeuse', .2)); x.connect(k.hall('zimmer', .07)); return ein;
  }
  /* Bandrauschen: höhenlastig, geht wie die Musik durch den Lautsprecher */
  function rauschen(k, ziel, p = 1) { const r = k.rauschen(), h = k.ctx.createBiquadFilter(), g = k.ctx.createGain(); h.type = 'highpass'; h.frequency.value = 2600; h.Q.value = .4; g.gain.value = .02 * p; r.connect(h).connect(g).connect(ziel); return r; }
  /* Gleichlauf: Wow aus Wickel und Riemen, Flutter aus Tonwelle und Andruckrolle */
  function schwankung(k, rate, t) { for (const [f, a] of [[.62, .0042], [1.7, .0018], [8.4, .0013], [11.3, .0008]]) { const o = k.merke(k.ctx.createOscillator()), g = k.ctx.createGain(); o.frequency.value = leicht(f, .08); g.gain.value = a; o.connect(g).connect(rate); o.start(t); (rate.lfo ||= []).push(o); } }
  /* Motor, Riemen, Zwischenräder. tempo 1 = Wiedergabe, etwa 2.2 = Spulen. */
  function motor(k, t) {
    const c = k.ctx, aus = c.createGain(), quellen = [], regler = []; aus.gain.value = 0; aus.connect(k.aus); aus.connect(k.hall('gehaeuse', .3));
    const osz = (typ, f, p, tp) => { const o = k.merke(c.createOscillator()), g = c.createGain(), l = c.createBiquadFilter(); o.type = typ; o.frequency.value = f * .3; l.type = 'lowpass'; l.frequency.value = tp; g.gain.value = p; o.connect(l).connect(g).connect(aus); o.start(t); quellen.push(o); regler.push((x, u, tau) => o.frequency.setTargetAtTime(f * x, u, tau)); return g; };
    osz('sawtooth', 58, .03, 330); osz('sawtooth', 116.7, .022, 700); osz('triangle', 408, .008, 1800);
    const r = k.rauschen('rosa'), b = c.createBiquadFilter(), g = c.createGain(), l = k.merke(c.createOscillator()), lg = c.createGain();
    b.type = 'bandpass'; b.frequency.value = 760; b.Q.value = .5; g.gain.value = .035; l.frequency.value = 5.6; lg.gain.value = .014; l.connect(lg).connect(g.gain); r.connect(b).connect(g).connect(aus); r.start(t, random() * 3); l.start(t); quellen.push(r, l);
    /* Sirren der Spulräder und Reibung des Wickels, erst beim Spulen offen */
    const sirr = c.createGain(); sirr.gain.value = 0; sirr.connect(aus);
    const s1 = k.merke(c.createOscillator()), s2 = k.merke(c.createOscillator()), sg1 = c.createGain(), sg2 = c.createGain(); s1.type = s2.type = 'triangle'; sg1.gain.value = .04; sg2.gain.value = .018; s1.connect(sg1).connect(sirr); s2.connect(sg2).connect(sirr); s1.start(t); s2.start(t);
    const w = k.rauschen('rosa'), wb = c.createBiquadFilter(), wg = c.createGain(), wl = k.merke(c.createOscillator()), wlg = c.createGain(); wb.type = 'bandpass'; wb.Q.value = 1; wg.gain.value = .3; wlg.gain.value = .1; wl.connect(wlg).connect(wg.gain); w.connect(wb).connect(wg).connect(sirr); w.start(t, 1); wl.start(t); quellen.push(s1, s2, w, wl);
    return {
      tempo(x, u, tau = .1) { regler.forEach(f => f(x, u, tau)); }, laut(p, u, tau = .06) { aus.gain.setTargetAtTime(p, u, tau); },
      spulen(p, v, hub, u) { sirr.gain.setTargetAtTime(p, u, .08); s1.frequency.setTargetAtTime(190 + 34 * v, u, .05); s2.frequency.setTargetAtTime((190 + 34 * v) * 1.507, u, .05); wb.frequency.setTargetAtTime(800 + 58 * v, u, .05); wl.frequency.setTargetAtTime(max(.5, hub), u, .05); },
      halt(u) { aus.gain.setTargetAtTime(0, u, .09); quellen.forEach(q => { try { q.stop(u + .7); } catch {} }); }
    };
  }

  function probe(k, t0) {
    const d = einTakt(), T = STUECKE.A.takt, t = max(t0, k.jetzt + .01), an = t + .09, ende = an + T + .16;
    tasteRein(k, t);
    const m = motor(k, t + .05); m.tempo(1, t + .06, .1); m.laut(.6, t + .06, .08); m.tempo(.2, ende, .12); m.halt(ende + .02);
    const ls = lautsprecher(k), q = k.merke(k.ctx.createBufferSource()), g = k.ctx.createGain(); q.buffer = puffer(k.ctx, d, SR);
    q.playbackRate.setValueAtTime(.05, an); q.playbackRate.setTargetAtTime(1, an, .075); schwankung(k, q.playbackRate, an); q.playbackRate.setTargetAtTime(.02, ende, .03);
    g.gain.setValueAtTime(0, an); g.gain.linearRampToValueAtTime(1, an + .02); g.gain.setValueAtTime(1, ende); g.gain.linearRampToValueAtTime(0, ende + .07);
    q.connect(g).connect(ls); q.start(an); q.stop(ende + .1); q.playbackRate.lfo.forEach(o => o.stop(ende + .1)); const r = rauschen(k, g); r.start(an); r.stop(ende + .1);
    tasteRein(k, ende - .075, .55); tasteRaus(k, ende);
    return ende - t0 + .4;
  }

  /* ---------- Zeichnung ---------- */
  const P = { silber: ['#c8ced0', '#a4adb1', '#eef1f1'], hell: ['#dfe3e3', '#c3cacc', '#fbfcfb'], schwarz: ['#2b2927', '#1c1a19', '#4d4946'], tief: ['#191716', '#100f0e', '#2f2c2a'], creme: ['#efe2c4', '#d3c19a', '#fcf5e2'], rot: ['#d43a2b', '#a52a1e', '#ee6a58'], band: '#3b2620', gelb: ['#f2b51d', '#c98d0c', '#ffd565'] };
  let nr = 0;
  /* Grundton, darauf beschnitten Schattenfläche rechts/unten und Lichtkante oben/links */
  function kasten(x, y, w, h, r, [g, s, l], { re = 4, un = 4, li = 2.4, pre = 'kassette-', verlauf } = {}) {
    const id = pre + 'k' + (++nr); let f = g, def = `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/></clipPath>`;
    if (verlauf) { def += `<linearGradient id="${id}v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${g}"/><stop offset="1" stop-color="${verlauf}"/></linearGradient>`; f = `url(#${id}v)`; }
    return `<defs>${def}</defs><g clip-path="url(#${id})"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/><path d="M${x + w} ${y}V${y + h}H${x}l${un * 1.5} ${-un}H${x + w - re}V${y + re * 1.5}z" fill="${s}"/><path d="M${x} ${y + h}V${y}H${x + w}l${-li} ${li}H${x + r * .3 + li}L${x + li} ${y + r * .3 + li}V${y + h - li}z" fill="${l}"/></g>`;
  }
  const schraube = (x, y, r, [g, s, l] = P.silber, w = 35) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${s}"/><circle cx="${x - .5}" cy="${y - .5}" r="${r - .9}" fill="${g}"/><g transform="translate(${x - .5} ${y - .5}) rotate(${w})" fill="${s}"><rect x="${-r * .7}" y="${-r * .16}" width="${r * 1.4}" height="${r * .32}"/><rect x="${-r * .16}" y="${-r * .7}" width="${r * .32}" height="${r * 1.4}"/></g>`;

  /* Eigene Handschrift: ein Strich je Buchstabe, Grundlinie bei 0 */
  const HAND = { N: [17, 'M2 0L3-17 12-1 14-18'], F: [14, 'M2.5 0L3.5-17 14-18.5M3-9L11.5-10'], a: [13, 'M9-8.5C6-11 1-9 1-4 1 1 6.500 1 9-5L9.500-9C9-4 9-1 12 0'], b: [13, 'M2.500-18L1.500-1M1.500-5C4-11 11-10 10-4 9 1 4 1 1.500-1'], c: [11, 'M9-8C5-11 1-8 1-4 1 1 6 1 9.500-2'], d: [14, 'M9-8.500C6-11 1-9 1-4 1 1 6 1 9-4L10.500-18C9.500-8 9-2 12 0'], e: [12, 'M1.500-5C5-5 9-6 8.500-8.500 7.500-11 1-9 1-4 1 1 6 1 10-2'], h: [12.500, 'M2.500-18L1.500 0M1.500-5C4-10 8.800-11 8.500-6L8.800 0'], i: [6, 'M2.500-9L2 0M3.200-14.500L3.400-13.800'], r: [9.500, 'M2-9L2 0M2-5C3-8.500 5.500-10 8.500-9'], s: [10, 'M8.500-8.500C5-11 1-9 2.500-6.500 4-4.500 8.500-5 7.500-2 6 1 2 .5 .5-1.500'], t: [10, 'M4.500-15.500L3.500-3C3.500 0 6 .5 8-1M.5-9.500L8.800-10.500'], u: [13, 'M1.500-9C1-3 1 .5 4.500 0 7-.5 8.500-3 9-9L9-2C9 0 10.500 0 12-.5'], "'": [6, 'M4-18L2.500-13'], 8: [12, 'M9-15C5-20 0-15 4.500-11 9.500-7 9.500 0 4.500 0 0 0 0-6 5-9.500 8.500-12 11-14 9-15'], 4: [12, 'M6.500-17.500L1-5.500 11-6.500M8.500-11L8 .5'] };
  const schrift = (text, x, y, s, farbe, dick = 2.5) => { let v = 0, o = ''; for (const z of text) { const h = HAND[z]; if (h) o += `<path transform="translate(${v} 0)" d="${h[1]}"/>`; v += h ? h[0] : 8; } return `<g transform="translate(${x} ${y}) rotate(-1.6) scale(${s})" fill="none" stroke="${farbe}" stroke-width="${dick / s}" stroke-linecap="round" stroke-linejoin="round">${o}</g>`; };

  /* Kassette, 3 Einheiten je Millimeter: 300 x 190, Wickelachsen bei 86.5/213.5 */
  const HL = 86.5, HR = 213.5, HY = 91, R0 = 11, R1 = 25;
  const zahnrad = (dorn = true) => `<circle r="33" fill="#efeade"/><path d="M33 0A33 33 0 0 1-23.300 23.300L-21 21A29.700 29.700 0 0 0 29.700 0z" fill="#cfc6b1"/><rect x="-3" y="-31" width="6" height="8" fill="#b9ad93"/><circle r="17" fill="#211c19"/>${[0, 60, 120, 180, 240, 300].map(w => `<rect x="-2.800" y="-17.500" width="5.600" height="7.500" rx="1" fill="#efeade" transform="rotate(${w})"/>`).join('')}${dorn ? `<g class="dorn"><circle r="8.500" fill="#8d9699"/><circle cx="-.8" cy="-.8" r="6.500" fill="#c8ced0"/>${[30, 150, 270].map(w => `<rect x="-2" y="-13" width="4" height="7" fill="#8d9699" transform="rotate(${w})"/>`).join('')}</g>` : ''}`;
  const kassette = () => `<defs><clipPath id="kassette-fenster"><rect x="50" y="61" width="200" height="60" rx="30"/></clipPath></defs>
    ${kasten(0, 0, 300, 190, 8, P.creme, { re: 5, un: 5, verlauf: '#e6d6b2' })}
    <rect x="21" y="0" width="17" height="7" fill="#6f6148"/><rect x="262" y="0" width="17" height="7" fill="#6f6148"/>
    ${[[13, 16], [287, 16], [13, 174], [287, 174]].map(([x, y], i) => schraube(x, y, 5.500, ['#d8ccae', '#a3946f'], i * 23 + 10)).join('')}
    <rect x="25" y="17" width="253" height="123" rx="5" fill="#c9b78f"/>
    <rect x="23" y="15" width="253" height="123" rx="5" fill="#fbf6e8"/>
    <path d="M23 122h253v5H23z" fill="#d9502c"/><path d="M23 127h253v5H23z" fill="#f0a22e"/><path d="M23 132h253v1a5 5 0 0 1-5 5H28a5 5 0 0 1-5-5z" fill="#1d6f78"/>
    <path d="M62 50h204v1.500H62z" fill="#c5bca4"/>
    <rect x="30" y="22" width="26" height="30" rx="3" fill="#1b1712"/>
    <g class="seite-a"><path d="M36.500 46l5-18h3.400l5 18h-3.700l-.9-3.700h-4.700l-.9 3.700zm4.900-6.800h3.100L43 32.600z" fill="#fbf6e8"/>${schrift("Nachtbus '84", 68, 45, 1.3, '#27418c')}</g>
    <g class="seite-b"><path fill-rule="evenodd" d="M36.800 28h6.600c3.600 0 5.400 1.900 5.400 4.600 0 1.900-.9 3.200-2.500 3.900 2 .6 3.100 2.100 3.100 4.300 0 3.200-2.100 5.200-5.900 5.200h-6.700zm3.600 3v4.300h2.400c1.600 0 2.400-.7 2.400-2.200 0-1.400-.8-2.100-2.300-2.100zm0 7.200V43h2.700c1.700 0 2.600-.8 2.600-2.400s-.9-2.400-2.700-2.400z" fill="#fbf6e8"/>${schrift("Freibad '84", 72, 45, 1.3, '#27418c')}</g>
    <rect x="47" y="58" width="206" height="66" rx="33" fill="#d3c19a"/>
    <g clip-path="url(#kassette-fenster)"><rect x="50" y="61" width="200" height="60" fill="#bcae90"/>
      <circle class="wickel-l" cx="${HL}" cy="${HY}" r="60" fill="${P.band}"/><circle class="wickel-r" cx="${HR}" cy="${HY}" r="50" fill="${P.band}"/>
      <path d="M150 91m-46-30l20 0-12 60-20 0z" fill="#fff" opacity=".07"/>
      <g transform="translate(${HL} ${HY})"><g class="rad-l">${zahnrad()}</g><circle class="wisch-l" r="13.500" fill="none" stroke="#b6b0a3" stroke-width="7.500" opacity="0"/></g>
      <g transform="translate(${HR} ${HY})"><g class="rad-r">${zahnrad()}</g><circle class="wisch-r" r="13.500" fill="none" stroke="#b6b0a3" stroke-width="7.500" opacity="0"/></g>
      <path d="M50 61h200v4H50z" fill="#1b1712" opacity=".28"/><path d="M50 61h4v60h-4z" fill="#1b1712" opacity=".16"/>
      <path d="M128 61h44l-10 60h-44z" fill="#fff" opacity=".13"/></g>
    <g fill="#1b1712"><rect x="133" y="112" width="1.600" height="8"/><rect x="141.200" y="114" width="1.600" height="6"/><rect x="149.200" y="112" width="1.600" height="8"/><rect x="157.200" y="114" width="1.600" height="6"/><rect x="165.200" y="112" width="1.600" height="8"/></g>
    <path d="M46 190L56 146H244L254 190z" fill="#dccba4"/><path d="M56 146H244l.6 2.600H55.400z" fill="#fcf5e2"/><path d="M244 146L254 190H248L239 150z" fill="#bfae85"/>
    <g fill="#4a3f2f"><circle cx="86" cy="172" r="6.500"/><circle cx="214" cy="172" r="6.500"/><rect x="112" y="167" width="11" height="11" rx="1.500"/><rect x="177" y="167" width="11" height="11" rx="1.500"/></g>
    ${schraube(150, 164, 5, ['#d8ccae', '#a3946f'], 70)}
    <path d="M70 185.500H230V190H70z" fill="#4a3f2f"/><path d="M70 186.800H230V189.200H70z" fill="#5a3a2e"/>`;

  /* Zwei Aufstellungen: breit und für das Telefon */
  const BREIT = { W: 740, H: 532, o: 46, x: 24, y: 134, w: 688, u: 522, oben: 20, griff: [44, 58, 24], schwarz: 400, fach: { x: 358, y: 150, s: 1 }, instr: { x: 48, y: 152, s: 1 }, gitter: { x: 48, y: 216, w: 292, h: 168, raster: 8 }, tasten: { x: 46, y: 432, w: 644, h: 78, text: 422, fs: 13.500 }, hand: { x: 197, y: 262, s: 1.04 }, stift: { x: 88, y: 115, s: .89, l: 122 }, heb: 120, schrauben: 1 };
  const SCHMAL = { W: 324, H: 428, o: 2, x: 0, y: 50, w: 324, u: 422, oben: 12, griff: [6, 20, 13], schwarz: 340, fach: { x: 17, y: 58, s: .862 }, instr: { x: 182, y: 271, s: .8 }, gitter: { x: 17, y: 272, w: 156, h: 58, raster: 7 }, tasten: { x: 9, y: 361, w: 306, h: 54, text: 355, fs: 11.300 }, hand: { x: 162, y: 246, s: .96 }, stift: { x: 74, y: 36, s: .62, l: 96 }, heb: 60, schrauben: 0 };
  const FB = 336, FH = 236, HUB = 13;                               // Fachmaße vor Skalierung
  const NAMEN = { auf: ['AUFNAHME', 'AUFN.'], rueck: ['ZURÜCK', 'ZURÜCK'], play: ['WIEDERGABE', 'START'], vor: ['VOR', 'VOR'], stopp: ['STOPP / AUSWURF', 'STOPP'], pause: ['PAUSE', 'PAUSE'] };
  const ZEICHEN = { auf: '<circle r="9"/>', rueck: '<path d="M-1 0L15-10V10zM-17 0L-1-10V10z"/>', play: '<path d="M-9-12L13 0-9 12z"/>', vor: '<path d="M1 0L-15-10V10zM17 0L1-10V10z"/>', stopp: '<path d="M-22-8h16V8h-16zM5 1.500L14-9l9 10.500zM5 4.500h18V8H5z"/>', pause: '<path d="M-9-10h6V10h-6zM3-10h6V10H3z"/>' };

  function geraet(L, schmal) {
    nr = 0; const { x, y, w, u, oben, fach: F, gitter: G, tasten: T } = L, tb = T.w / 6, id = 'kassette-';
    const griff = ([gx, gy, gh]) => { const r = schmal ? 9 : 20, a = L.x + gx, b = L.x + w - gx, d = schmal ? 7 : 13, g = schmal ? 70 : 170; return `
      <path d="M${a} ${y - 4}V${gy + r}q0-${r} ${r}-${r}H${b - r}q${r} 0 ${r} ${r}V${y - 4}h-${d}V${gy + gh}H${a + d}V${y - 4}z" fill="${P.silber[0]}"/>
      <path d="M${a} ${y - 4}V${gy + r}q0-${r} ${r}-${r}H${b - r}l-3 2.400H${a + r}q-${r - 2.4} 0-${r - 2.4} ${r - 2.4}V${y - 4}z" fill="${P.silber[2]}"/>
      <path d="M${b} ${y - 4}V${gy + r}l-4 2V${y - 4}zM${a + d} ${gy + gh}H${b - d}v-4H${a + d}z" fill="${P.silber[1]}"/>
      ${kasten(L.x + g, gy - 3, w - 2 * g, gh + 6, schmal ? 6 : 9, P.schwarz)}
      ${schmal ? '' : Array.from({ length: 14 }, (_, i) => `<path d="M${L.x + w / 2 - 98 + i * 15} ${gy + 3}h5v${gh - 5}h-5z" fill="${P.schwarz[1]}"/>`).join('')}`; };
    const taste = (n, i) => { const a = T.x + i * tb + 1.5, b = tb - 3, rot = n === 'auf', [g, s, l] = rot ? P.rot : P.hell, o = schmal ? 9 : 13, h = T.h, name = NAMEN[n][schmal ? 1 : 0];
      return `<g class="taste" data-taste="${n}" role="button" tabindex="0" aria-pressed="false">
        <defs><clipPath id="${id}t${i}"><rect x="${a}" y="${T.y - 2}" width="${b}" height="${h + 2}" rx="4"/></clipPath></defs>
        <rect x="${a - 1.5}" y="${T.y - (schmal ? 18 : 24)}" width="${tb}" height="${h + (schmal ? 18 : 24)}" fill="transparent"/>
        <rect x="${a}" y="${T.y - 2}" width="${b}" height="${h + 2}" rx="4" fill="#0b0a0a"/>
        <g clip-path="url(#${id}t${i})"><g class="kappe"><path d="M${a} ${T.y + o + 6}V${T.y + 3}q0-3 3-3H${a + b - 3}q3 0 3 3V${T.y + o + 6}z" fill="${l}"/>
          <rect x="${a}" y="${T.y + o}" width="${b}" height="${h}" fill="${g}"/><path d="M${a + b} ${T.y + o}V${T.y + h}H${a}V${T.y + h - 5}H${a + b - 4}V${T.y + o}z" fill="${s}"/><path d="M${a} ${T.y + o}H${a + b}v2.200H${a + 2.2}V${T.y + h}H${a}z" fill="${rot ? '#f58b7a' : '#ffffff'}"/>
          <g transform="translate(${a + b / 2} ${T.y + o + (h - o) / 2}) scale(${schmal ? .74 : 1})" fill="${rot ? '#fff' : '#23201e'}">${ZEICHEN[n]}</g></g>
          <path class="schatten" d="M${a} ${T.y - 2}H${a + b}v7H${a + 7}V${T.y + h}H${a}z" fill="#000"/></g>
        <text x="${a + b / 2}" y="${T.text}" text-anchor="middle" font-size="${T.fs}" fill="${rot ? '#ff8f80' : '#d9dedd'}">${name}</text>
        <rect class="fokus" x="${a + 1}" y="${T.y - 1}" width="${b - 2}" height="${h}" rx="4"/></g>`; };
    const punkte = (n, f) => `<pattern id="${id}${n}" width="${G.raster}" height="${G.raster}" patternUnits="userSpaceOnUse" x="${G.x + 6}" y="${G.y + 6}"><circle cx="${G.raster / 4}" cy="${G.raster / 4}" r="${G.raster * .21}" fill="${f}"/><circle cx="${G.raster * .75}" cy="${G.raster * .75}" r="${G.raster * .21}" fill="${f}"/></pattern>`;
    const gx = G.x + G.w / 2, gy = G.y + G.h / 2, gr = schmal ? 38 : 74, loch = `x="${G.x + 6}" y="${G.y + 6}" width="${G.w - 12}" height="${G.h - 12}"`;
    return `<svg viewBox="0 ${L.o} ${L.W} ${L.H - L.o}" role="group" aria-label="Kassettenrekorder">
      <defs>${punkte('p1', '#0c0b0b')}${punkte('p2', '#6d655d')}${punkte('p3', '#a59b8e')}
        <clipPath id="${id}konus"><circle class="konus" cx="${gx}" cy="${gy}" r="${gr}"/></clipPath><clipPath id="${id}kalotte"><circle class="kalotte" cx="${gx}" cy="${gy}" r="${gr * .36}"/></clipPath>
        <clipPath id="${id}zw"><rect x="0" y="0" width="72" height="34"/></clipPath><clipPath id="${id}skala"><rect x="0" y="0" width="92" height="48" rx="3"/></clipPath>
        <clipPath id="${id}innen"><rect x="0" y="0" width="${FB}" height="${FH}" rx="10"/></clipPath></defs>
      <path d="M${x + 6} ${L.H}L${x + 14} ${u - 8}H${x + w - 4}L${min(L.W, x + w + 28)} ${L.H}z" fill="rgba(0,0,0,.22)"/>
      ${griff(L.griff)}
      <path d="M${x + 10} ${y - oben}H${x + w - 10}L${x + w - 3} ${y + 5}H${x + 3}z" fill="#e6eaea"/><path d="M${x + w * .62} ${y - oben}H${x + w - 10}L${x + w - 3} ${y + 5}H${x + w * .7}z" fill="#d3d9da"/>
      ${kasten(x, y, w, u - y, 9, P.silber, { re: 6, un: 6, verlauf: '#b9c1c4' })}
      <path d="M${x} ${L.schwarz}h${w}V${u - 9}a9 9 0 0 1-9 9H${x + 9}a9 9 0 0 1-9-9z" fill="${P.schwarz[0]}"/><path d="M${x + w} ${L.schwarz + 2}V${u - 9}a9 9 0 0 1-9 9H${x + 9}a9 9 0 0 1-7-3.500q2 .5 4 .5H${x + w - 12}q7 0 7-7V${L.schwarz + 9}z" fill="${P.schwarz[1]}"/><path d="M${x} ${L.schwarz}h${w}v2.400H${x}z" fill="${P.schwarz[2]}"/>
      ${schmal ? '' : `<path d="M${x + 60} ${u}h54v6l-4 4h-46l-4-4zM${x + w - 114} ${u}h54v6l-4 4h-46l-4-4z" fill="#141211"/>`}
      ${L.schrauben ? [[x + 14, y + 14], [x + w - 14, y + 14], [x + 14, L.schwarz - 14], [x + w - 14, L.schwarz - 14]].map(([a, b], i) => schraube(a, b, 5, P.silber, 20 + i * 31)).join('') : ''}
      ${kasten(G.x, G.y, G.w, G.h, 9, P.schwarz)}<rect ${loch} fill="url(#${id}p1)"/><g clip-path="url(#${id}konus)"><rect ${loch} fill="url(#${id}p2)"/></g><g clip-path="url(#${id}kalotte)"><rect ${loch} fill="url(#${id}p3)"/></g>
      <g transform="translate(${L.instr.x} ${L.instr.y}) scale(${L.instr.s})">
        ${schmal ? '' : `<g transform="translate(0 0)">${kasten(0, 0, 100, 54, 6, P.schwarz)}<g transform="translate(4 3)"><rect width="92" height="48" rx="3" fill="#f3ead2"/><g clip-path="url(#${id}skala)"><path d="M10 32A52 52 0 0 1 82 32" fill="none" stroke="#1b1712" stroke-width="2"/><path d="M63 21.500A52 52 0 0 1 82 32" fill="none" stroke="#d43a2b" stroke-width="5"/>${[-46, -30, -15, 0, 15].map(a => `<rect x="45.200" y="9" width="1.600" height="7" fill="#1b1712" transform="rotate(${a} 46 66)"/>`).join('')}<rect class="nadel" x="45" y="12" width="2" height="60" fill="#1b1712" transform="rotate(-46 46 66)"/><path d="M0 40h92v8H0z" fill="#2b2927"/></g></g></g>`}
        <g class="zaehler" role="button" tabindex="0" transform="translate(${schmal ? 0 : 122} 0)">
          <rect x="-4" y="${schmal ? 0 : -4}" width="${schmal ? 158 : 130}" height="${schmal ? 70 : 62}" fill="transparent"/>
          <g transform="translate(0 ${schmal ? 14 : 5})">${kasten(0, 0, 80, 42, 5, P.schwarz)}<g transform="translate(4 4)"><g clip-path="url(#${id}zw)">${[0, 1, 2].map(i => `<g transform="translate(${i * 24} 0)"><rect width="23" height="34" fill="${i === 2 ? '#e9e4d6' : '#121010'}"/><g class="rolle">${Array.from({ length: 11 }, (_, z) => `<text x="11.500" y="${25 + z * 34}" text-anchor="middle" font-size="24" font-weight="600" fill="${i === 2 ? '#1b1712' : '#f3efe4'}">${z % 10}</text>`).join('')}</g><path d="M0 0h23v5H0zM0 29h23v5H0z" fill="#000" opacity=".28"/></g>`).join('')}</g></g>
          <g class="nullknopf" transform="translate(90 9)"><circle cx="12" cy="12" r="12.500" fill="#7f898d"/><g class="kappe"><circle cx="12" cy="12" r="10.500" fill="${P.schwarz[0]}"/><path d="M4 7A10 10 0 0 1 18 4" fill="none" stroke="${P.schwarz[2]}" stroke-width="2.200"/></g></g></g>
          <rect class="fokus" x="-4" y="${schmal ? 6 : -3}" width="126" height="${schmal ? 58 : 58}" rx="6"/></g>
        <g transform="translate(${schmal ? 146 : 262} ${schmal ? 35 : 26})"><circle r="${schmal ? 9 : 8}" fill="#7f898d"/><circle class="lampe" r="${schmal ? 7 : 6}" fill="#5e1710"/><path d="M-3.500-1A3.800 3.800 0 0 1 0-4.200" stroke="#fff" stroke-width="1.600" fill="none" opacity=".5"/></g>
        ${schmal ? '' : `<text x="262" y="51" text-anchor="middle" font-size="12.500" fill="#33302d">AN</text>`}
      </g>
      <g class="fach" transform="translate(${F.x} ${F.y}) scale(${F.s})">
        <rect x="-3" y="-3" width="${FB + 6}" height="${FH + 6}" rx="12" fill="#8f999d"/><path d="M-3 ${FH - 8}v2a9 9 0 0 0 9 9H${FB - 6}a9 9 0 0 0 9-9V8L${FB} 4V${FH - 10}a10 10 0 0 1-10 10H8z" fill="#eef1f1"/>
        <g clip-path="url(#${id}innen)"><rect width="${FB}" height="${FH}" fill="#141211"/><path d="M0 0H${FB}V26H0z" fill="#0a0909"/><path d="M18 26H${FB - 18}V${FH}H18z" fill="#201d1b"/><path d="M18 26H${FB - 18}v3H18z" fill="#34302c"/>
          ${[HL, HR].map((h, i) => `<g transform="translate(${18 + h} ${20 + HY})"><circle r="24" fill="#171514"/><g class="dorn-${i ? 'r' : 'l'}"><circle r="13" fill="#8d9699"/><circle cx="-1" cy="-1" r="10" fill="#c8ced0"/>${[30, 150, 270].map(a => `<rect x="-3" y="-20" width="6" height="11" rx="1" fill="#aab3b6" transform="rotate(${a})"/>`).join('')}</g></g>`).join('')}
          <g class="schlitten"><rect x="128" y="196" width="80" height="48" rx="3" fill="#4a4643"/><rect x="146" y="186" width="44" height="34" rx="4" fill="#c8ced0"/><rect x="146" y="186" width="44" height="5" fill="#eef1f1"/><rect x="166" y="186" width="3" height="34" fill="#5a5450"/><circle cx="232" cy="204" r="14" fill="#0c0b0b"/><circle cx="232" cy="204" r="5" fill="#8d9699"/></g></g>
      </g>
      <g class="platz-fach"></g>
      <g class="klappe" role="button" tabindex="0"><g class="klappe-form">
        <path fill-rule="evenodd" d="M10 0H${FB - 10}a10 10 0 0 1 10 10V${FH - 10}a10 10 0 0 1-10 10H10a10 10 0 0 1-10-10V10A10 10 0 0 1 10 0zM26 15a9 9 0 0 0-9 9V${FH - 36}a9 9 0 0 0 9 9H${FB - 26}a9 9 0 0 0 9-9V24a9 9 0 0 0-9-9z" fill="${P.schwarz[0]}"/>
        <path d="M0 ${FH - 12}V10A10 10 0 0 1 10 0H${FB - 10}l3 2.600H11A8.400 8.400 0 0 0 2.600 11V${FH - 12}z" fill="${P.schwarz[2]}"/><path d="M${FB} 10V${FH - 10}a10 10 0 0 1-10 10H10l4-4H${FB - 12}a8 8 0 0 0 8-8V12z" fill="${P.schwarz[1]}"/>
        <path d="M17 ${FH - 36}V24a9 9 0 0 1 9-9H${FB - 26}a9 9 0 0 1 9 9V${FH - 36}a9 9 0 0 1-9 9H26a9 9 0 0 1-9-9z" fill="#dff1f0" opacity=".06" class="glas"/>
        <path class="glas" d="M44 15H128L52 ${FH - 27}H26a9 9 0 0 1-9-9V96z" fill="#fff" opacity=".1"/><path class="glas" d="M146 15h20L88 ${FH - 27}H68z" fill="#fff" opacity=".1"/>
        <path class="klappe-kante" d="M2 0H${FB - 2}l-6-9H8z" fill="#6a645f"/>
        <rect class="fokus" x="4" y="4" width="${FB - 8}" height="${FH - 8}" rx="8"/></g></g>
      ${Object.keys(NAMEN).map(taste).join('')}
      <g class="platz-hand"></g>
      <g class="salat" aria-hidden="true"><path class="s1"/><path class="s2"/></g>
      <g class="stift" role="slider" tabindex="0" aria-label="Bleistift" aria-valuemin="0" aria-valuemax="100">
        <g class="liegt" transform="translate(${L.stift.x} ${L.stift.y}) scale(${L.stift.s})"><rect x="0" y="${schmal ? -46 : -20}" width="318" height="${schmal ? 84 : 54}" fill="transparent"/><path d="M12 20H314l8 3H20z" fill="rgba(0,0,0,.22)"/>
          <path d="M44 0H312V6.500H44z" fill="${P.gelb[2]}"/><path d="M44 6.500H312V14H44z" fill="${P.gelb[0]}"/><path d="M44 14H312V20H44z" fill="${P.gelb[1]}"/><path d="M296 0h16v20h-16z" fill="#1b1712" opacity=".85"/><path d="M289 0h4v20h-4z" fill="#fbf6e8"/>
          <path d="M44 0L10 8v4l34 8c4-3 4-5 0-6.500 4-2 4-5 0-7 4-2 4-4 0-6.500z" fill="#e9c795"/><path d="M44 20L10 12v-1.500l37 6z" fill="#c79f68"/><path d="M10 8v4L0 10z" fill="#33302d"/><rect class="fokus" x="-4" y="-8" width="326" height="36" rx="6"/></g>
        <g class="kurbel"><path class="griffzone" fill="transparent" d="M10-24H${L.stift.l + 22}V24H10z"/><g class="kurbel-form"><path d="M4 9L${L.stift.l - 4} 26 ${L.stift.l + 6} 14 4 0z" fill="rgba(0,0,0,.2)"/><path d="M0-6L${L.stift.l}-12V-4L0-2z" fill="${P.gelb[2]}"/><path d="M0-2L${L.stift.l}-4V5L0 2.500z" fill="${P.gelb[0]}"/><path d="M0 2.500L${L.stift.l} 5V12L0 6z" fill="${P.gelb[1]}"/>
          <path d="M${L.stift.l - 24}-10.800L${L.stift.l}-12V12L${L.stift.l - 24} 10.800z" fill="#1b1712" opacity=".85"/><path d="M${L.stift.l}-12.500l8 4.500v16l-8 4.500-7-4.500v-16z" fill="#e9c795"/><circle cx="${L.stift.l + .5}" r="3.600" fill="#33302d"/></g><rect class="fokus" x="6" y="-17" width="${L.stift.l + 8}" height="34" rx="6"/></g>
      </g></svg>`;
  }

  /* ---------- Gerät ---------- */
  const V = 47.625, LAENGE = 200;                        // Bandgeschwindigkeit in mm/s, Spieldauer je Seite in Sekunden
  const WICKEL = 50;                                      // Drehzahl des Wickeldorns beim Spulen, rad/s
  const radius = p => sqrt(R0 * R0 + (R1 * R1 - R0 * R0) * klemme(p / LAENGE, 0, 1));
  const weich = p => p * p * (3 - 2 * p), federnd = p => 1 - exp(-6 * p) * cos(9 * p);
  const ruhig = matchMedia('(prefers-reduced-motion:reduce)');

  function aufbau(buehne, k) {
    buehne.innerHTML = '<p class="zeile" aria-live="polite"></p><div class="platz"></div>';
    const zeile = buehne.querySelector('.zeile'), platz = buehne.querySelector('.platz');
    /* Zustand: pos = Sekunden Band auf dem rechten Wickel, ort der Kassette, lose = Schlaufe außerhalb der Schale (0 bis 1) */
    const T = { auf: false, rueck: false, play: false, vor: false, stopp: false, pause: false };
    const z = { seite: 'A', pos: 68.2, ort: 'fach', tuer: 0, tuerZiel: 0, lose: 0, v: 0, ziel: 0, tau: .1, wl: 0, wr: 0, dl: 0, dr: 0, zahl: 42, salat: 0, fest: false, ende: false, wann: 0, starts: 0, flip: 1, form: random() * 9 };
    const stift = { ort: 'oben', a: .6, x: 0, y: 0 };
    let L, schmal, svg, E = {}, pose = {}, ton = null, laeuft = false, ablauf = [], zug = null, pegel = 0;
    const $ = s => svg.querySelector(s);

    /* ----- Ton ----- */
    const jetzt = () => k.jetzt + .005;
    function anwerfen() {
      if (ton) return ton; const t = jetzt();
      ton = { ls: lautsprecher(k), m: motor(k, t), kopf: k.ctx.createGain(), mess: k.ctx.createAnalyser(), q: null };
      ton.kopf.gain.value = 0; ton.kopf.connect(ton.ls); ton.mess.fftSize = 512; ton.kopf.connect(ton.mess); ton.daten = new Float32Array(512);
      ton.m.laut(.6, t + .02); ton.m.tempo(1, t + .02, .09); return ton;
    }
    function abstellen() { if (!ton) return; const t = jetzt(), a = ton; ton = null; a.kopf.gain.cancelScheduledValues(t); a.kopf.gain.setTargetAtTime(0, t, .022); a.m.tempo(.15, t, .13); a.m.spulen(0, 4, 3, t); a.m.halt(t + .05); quelleAus(a, t + .15); }
    function quelleAus(a, t) { if (!a.q) return; const q = a.q; a.q = null; q.g.gain.setTargetAtTime(0, max(t - .03, k.jetzt), .008); try { q.src.stop(t + .05); q.src.playbackRate.lfo.forEach(o => o.stop(t + .05)); q.r?.stop(t + .05); } catch {} }
    /* Bandquelle passend zur Laufrichtung ab der jetzigen Bandstelle ansetzen */
    async function lesen() {
      const art = !T.play || z.ort !== 'fach' ? null : T.vor ? 'vor' : T.rueck ? 'rueck' : 'normal';
      if (!ton || ton.art === art) return; const a = ton, t = jetzt(); a.art = art; quelleAus(a, t + .02);
      if (!art) return;
      const b = await band(z.seite); if (ton !== a || a.art !== art) return;
      const u = jetzt(), src = k.merke(k.ctx.createBufferSource()), g = k.ctx.createGain(), sr = art === 'normal' ? SR : SR / 2;
      src.buffer = (b.puffer ||= {})[art] ||= puffer(k.ctx, b[art], sr); src.loop = true; const D = src.buffer.duration, o = ((z.pos % D) + D) % D;
      src.playbackRate.setValueAtTime(max(.02, abs(z.v)), u); src.playbackRate.setTargetAtTime(max(.0001, abs(z.ziel)), u, z.tau); schwankung(k, src.playbackRate, u);
      g.gain.setValueAtTime(0, u); g.gain.linearRampToValueAtTime(art === 'normal' ? 1 : .72, u + .02); src.connect(g).connect(a.kopf); src.start(u, art === 'rueck' ? D - o : o);
      const r = rauschen(k, g, art === 'normal' ? 1 : .8); r.start(u);
      if (art !== 'normal') { const l = k.merke(k.ctx.createOscillator()), lg = k.ctx.createGain(); l.frequency.value = 17; lg.gain.value = .16; l.connect(lg).connect(g.gain); l.start(u); src.playbackRate.lfo.push(l); }  // der Kopf streift das Band nur
      a.q = { src, g, r };
    }
    const kopf = (p, tau = .02) => ton?.kopf.gain.setTargetAtTime(p, jetzt(), tau);
    function tempo(ziel, tau) { z.ziel = ziel; z.tau = tau; const r = ton?.q?.src.playbackRate; if (r) { const t = jetzt(); r.cancelScheduledValues(t); r.setTargetAtTime(max(.0001, abs(ziel)), t, tau); } }

    /* ----- Laufwerk ----- */
    const drin = () => z.ort === 'fach', laufend = () => T.play || T.vor || T.rueck;
    const spulTempo = () => (T.vor ? radius(z.pos) : -radius(LAENGE - z.pos)) * WICKEL / V * (T.play ? .34 : 1);
    function stellen(tau) {                              // Tastenstand in Motor, Kopf und Bandtempo übersetzen
      if (!laufend()) { tempo(0, .035); abstellen(); return; }
      if (z.tuerZiel) schliessen();
      const spult = T.vor || T.rueck; anwerfen(); ton.m.tempo(spult ? 2.1 : 1, jetzt(), spult ? .22 : .09);
      if (!drin()) { ton.m.spulen(spult ? .6 : 0, 12, 7, jetzt()); return; }
      tempo(spult ? spulTempo() : T.pause ? 0 : 1, tau ?? (spult ? .32 : T.pause ? .02 : .08));
      kopf(T.play && (spult || !T.pause) ? 1 : 0); lesen();
      if (z.lose > .04 && !T.pause) { if (T.play && !spult) { z.fest = false; z.salat = 0; z.wann = .35; } else { tempo(0, .05); z.ende = true; k.nach(.45, () => herausspringen('Das Band klemmt. Hol die Kassette heraus und wickle die Schlaufe auf.')); } }
      else if (T.play && !spult && !z.wann && !vorfuehrung) { z.starts++; z.wann = z.starts > 3 && random() < .07 ? 2.5 + random() * 6 : 0; if (z.wann) z.starts = 0; }
    }
    function tasten(neu) { Object.assign(T, neu); for (const n in T) { const e = E.tasten[n]; e.classList.toggle('rein', T[n]); if (n !== 'stopp' && n !== 'auf') e.setAttribute('aria-pressed', T[n]); } benennen(); }
    function herausspringen(text = 'Das Band ist zu Ende, die Taste springt von selbst heraus.') { z.ende = false; if (!laufend()) return; const t = jetzt(); if (T.play) tasteRaus(k, t, 1.35); if (T.vor || T.rueck) tasteRaus(k, t + .012, 1.35); tasten({ play: false, vor: false, rueck: false }); z.v = 0; z.wann = 0; z.salat = 0; z.fest = false; stellen(); sagen(text); weiter(); }
    function anschlagen() { if (z.ende) return; z.ende = true; z.v = 0; tempo(0, .015); kopf(0, .03); straff(k, jetzt()); ton?.m.tempo(.55, jetzt(), .09); k.nach(.36, () => herausspringen()); }

    let gedrueckt = null, vorfuehrung = false;
    function druck(n) {
      if (gedrueckt) loslassen(); const t = jetzt(), warLaufend = laufend(); gedrueckt = { n, seit: performance.now(), cue: false };
      if (n === 'stopp') {
        tasten({ stopp: true });
        if (warLaufend || T.pause) { tasteRein(k, t, .75); tasteRaus(k, t + .066, warLaufend ? 1 : .7); if (T.play && (T.vor || T.rueck)) tasteRaus(k, t + .081, .8); tasten({ play: false, vor: false, rueck: false, pause: false }); z.wann = 0; z.fest = false; z.salat = 0; stellen(); sagen(z.lose > .04 ? 'Bandsalat. Drück Stopp noch einmal und hol die Kassette heraus.' : 'Drück Stopp noch einmal, dann springt das Fach auf.'); }
        else if (!z.tuerZiel) { tasteRein(k, t, .6); oeffnen(t + .05); }
        else tasteRein(k, t, .5);
      } else if (n === 'auf') {                            // Der Fühlhebel findet keine Lasche und sperrt die Taste
        tasten({ auf: true }); k.stoss({ t, dauer: .006, freq: 1500, pegel: .1 }); k.koerper({ t: t + .03, pegel: .34, moden: [[148, .9, .05], [390, .6, .04], [1050, .3, .02]] }); k.stoss({ t: t + .03, dauer: .008, freq: 1300, pegel: .2 });
        sagen(drin() ? 'Aufnahme gesperrt: Die Lasche oben an der Kassette ist herausgebrochen.' : 'Ohne Kassette bleibt die Aufnahmetaste gesperrt.');
      } else if (n === 'pause') {
        if (T.pause) { k.stoss({ t, dauer: .005, freq: 1800, pegel: .12 }); tasteRaus(k, t + .05, .8); } else tasteRein(k, t, .85);
        tasten({ pause: !T.pause }); if (T.play && !T.vor && !T.rueck && !z.fest) stellen(T.pause ? .02 : .06);
        sagen(T.pause ? (T.play ? 'Pause: Der Motor läuft weiter, nur das Band steht.' : 'Pause ist eingerastet. Das Band startet erst, wenn du sie löst.') : null);
      } else {
        const schon = T[n], alt = ['play', 'vor', 'rueck'].filter(m => m !== n && T[m] && !(m === 'play' && drin() && z.lose <= .04 && !z.fest));
        if (z.ende) { gedrueckt = null; return; }
        tasteRein(k, t, schon ? .4 : 1); alt.forEach((m, i) => tasteRaus(k, t + .056 + i * .012, .9));
        if (schon && !(n === 'play' && alt.length)) return;
        const neu = {}; alt.forEach(m => neu[m] = false); neu[n] = true; if (n !== 'play' && T.play && !('play' in neu)) gedrueckt.cue = true;
        tasten(neu); stellen();
        sagen(!drin() ? null : n === 'play' ? null : T.play ? 'Der Kopf liegt noch am Band: So klingt Musik beim Spulen.' : n === 'vor' ? 'Das Band spult vor. Am Ende springt die Taste heraus.' : 'Das Band spult zurück. Am Ende springt die Taste heraus.');
      }
      weiter();
    }
    function loslassen() {
      const g = gedrueckt; gedrueckt = null; if (!g) return;
      if (g.n === 'stopp' || g.n === 'auf') { tasten({ [g.n]: false }); tasteRaus(k, jetzt() + .01, .32); }
      else if (g.cue && T[g.n] && performance.now() - g.seit > 380) { tasteRaus(k, jetzt(), .8); tasten({ [g.n]: false }); stellen(.09); sagen(null); weiter(); }
    }

    /* ----- Fach und Kassette ----- */
    const schritt = (d, f, ende) => { ablauf.push({ d: ruhig.matches ? d * .5 : d, f, ende, t: 0 }); weiter(); };
    function fachPose(hub = 0, o = z.tuer) { const F = L.fach, y = FH - (FH - (20 + 95 - hub)) * (1 - .23 * o); return { x: F.x + F.s * (FB / 2), y: F.y + F.s * y, sx: F.s * (1 + .025 * o), sy: F.s * (1 - .23 * o), r: 0 }; }
    const handPose = () => ({ x: L.hand.x, y: L.hand.y, sx: L.hand.s, sy: L.hand.s, r: -1.5 });
    const misch = (a, b, p) => { const o = {}; for (const n in a) o[n] = a[n] + (b[n] - a[n]) * p; return o; };
    function oeffnen(t = jetzt()) { if (z.tuerZiel) return; z.tuerZiel = 1; klappeAuf(k, t); if (z.lose > .04) for (let i = 0; i < 6; i++) knistern(k, t + .1 + i * .07, .8); const o = z.tuer; schritt(.62, p => { z.tuer = o + (1 - o) * federnd(p); if (drin()) pose = fachPose(HUB * p); }, () => { z.tuer = 1; benennen(); sagen(null); }); benennen(); }
    function schliessen(still) { if (!z.tuerZiel) return; stiftWeg(); z.tuerZiel = 0; if (!still) klappeZu(k, jetzt()); const o = z.tuer; schritt(.18, p => { z.tuer = o * (1 - p * p); if (drin()) pose = fachPose(HUB * (1 - p)); }, () => { z.tuer = 0; benennen(); sagen(null); }); benennen(); }
    const ebene = wo => { const f = document.activeElement === E.kass ? E.kass : null; $(wo === 'hand' ? '.platz-hand' : '.platz-fach').append(E.kass); f?.focus({ preventScroll: true }); };
    function herausnehmen(von) {
      if (!drin() || !z.tuerZiel || ablauf.length) return; z.ort = 'hand'; klappern(k, jetzt(), .5); schaben(k, jetzt(), .2);
      if (von) { ebene('hand'); return; }
      const a = pose, b = { ...a, y: a.y - L.heb }; let ob = false;
      schritt(.26, p => pose = misch(a, b, weich(p)), () => ebene('hand')); schritt(.36, p => pose = misch(b, handPose(), weich(p)), () => { klappern(k, jetzt(), .25); benennen(); sagen(null); }); benennen();
    }
    function einlegen() {
      if (drin() || ablauf.length) return; stiftWeg(); if (!z.tuerZiel) oeffnen();
      const a = pose, hoch = { ...fachPose(HUB, 1) }; hoch.y -= L.heb; z.ort = 'fach';
      schritt(.32, p => pose = misch(a, hoch, weich(p)), s => { ebene('fach'); if (!s) schaben(k, jetzt(), .2); });
      schritt(.2, p => pose = misch(hoch, fachPose(HUB, 1), p * p), s => { if (!s) klappern(k, jetzt(), 1); });
      schritt(.22, () => {}, s => schliessen(s)); benennen(); 
    }
    function umdrehen() {
      if (drin() || ablauf.length) return; stiftWeg(); schaben(k, jetzt(), .12, .7); klappern(k, jetzt() + .2, .6); let um = false; const a = pose, b = handPose();
      schritt(.42, p => { z.flip = max(.03, abs(cos(PI * weich(p)))); pose = misch(a, b, p); pose.y -= sin(PI * p) * 10; if (p > .5 && !um) { um = true; z.seite = z.seite === 'A' ? 'B' : 'A'; z.pos = LAENGE - z.pos; [z.wl, z.wr] = [-z.wr, -z.wl]; seite(); } }, () => { z.flip = 1; benennen(); sagen('Seite ' + z.seite + ' liegt jetzt vorn. Zieh die Kassette ins Fach.'); });
      band(z.seite === 'A' ? 'B' : 'A');
    }
    const seite = () => { E.kass.classList.toggle('b', z.seite === 'B'); };
    const imFach = (x, y) => { const F = L.fach; return x > F.x - 20 && x < F.x + FB * F.s + 20 && y > F.y - 40 && y < F.y + FH * F.s; };

    /* ----- Bleistift ----- */
    const nabe = wo => { const dx = ((wo === 'links' ? HL : HR) - 150) * pose.sx, dy = (HY - 95) * pose.sy, a = pose.r * PI / 180; return { x: pose.x + dx * cos(a) - dy * sin(a), y: pose.y + dx * sin(a) + dy * cos(a) }; };
    const greifbar = () => !ablauf.length && (z.ort === 'hand' || z.tuerZiel === 1);
    function stiftRein(wo) { stift.ort = wo; riegel(k, jetzt(), .35); klappern(k, jetzt(), .2); benennen(); sagen(z.lose > .04 ? (wo === 'rechts' ? 'Dreh den Bleistift gegen den Uhrzeigersinn, bis die Schlaufe weg ist.' : 'Dreh den Bleistift im Uhrzeigersinn, bis die Schlaufe weg ist.') : 'Dreh den Bleistift im Kreis, dann wandert das Band.'); zeichnen(); }
    function stiftWeg() { if (stift.ort === 'oben') return; stift.ort = 'oben'; const t = jetzt(); k.koerper({ t: t + .05, pegel: .14, moden: [[1480, .7, .03], [2900, .5, .02], [820, .4, .03]] }); k.koerper({ t: t + .11, pegel: .07, moden: [[1520, .7, .025], [3010, .5, .02]] }); benennen(); sagen(null); zeichnen(); }
    let rast = 0;
    /* Drehen am rechten Wickel gegen den Uhrzeiger (oder links mit ihm) wickelt auf; zuerst verschwindet die Schlaufe. */
    function kurbeln(da) {
      const rechts = stift.ort === 'rechts', auf = rechts ? -da : da, vorher = z.lose; stift.a += da;
      if (z.lose > .001 || (z.lose > 0 && auf > 0)) { z.lose = klemme(z.lose - auf / (TAU * 3.6), 0, 1.15); if (z.lose < .012 && auf > 0) z.lose = 0; if (rechts) z.wr += da; else z.wl += da; if (random() < abs(da) * 1.6) knistern(k, jetzt(), .7); }
      else { const mm = -da * radius(rechts ? z.pos : LAENGE - z.pos), neu = klemme(z.pos + mm / V, 0, LAENGE), ist = (neu - z.pos) * V; z.pos = neu; z.wr -= ist / radius(z.pos); z.wl -= ist / radius(LAENGE - z.pos); if (!ist && random() < .3) straffLeise(); }
      rast += abs(da); if (rast > .26) { rast %= .26; const t = jetzt(); k.stoss({ t, dauer: .003, freq: leicht(2700, .2), q: 2, pegel: leicht(.1, .3) }); k.koerper({ t, pegel: .06, streuung: .08, moden: [[640, .7, .018], [1420, .6, .014], [2300, .4, .01]] }); k.stoss({ t, an: .02, dauer: .05, freq: leicht(1700, .2), q: .8, art: 'rosa', pegel: .06 }); }
      if (vorher > 0 && z.lose === 0) { klappern(k, jetzt(), .35); sagen('Gerettet. Leg die Kassette wieder ein, sie spielt weiter.'); }
      benennen(true); zeichnen();
    }
    const straffLeise = () => k.koerper({ t: jetzt(), pegel: .08, moden: [[210, .8, .03], [480, .4, .02]] });
    let zupf = 0;
    function zupfen(dy) { const v = z.lose; z.lose = klemme(z.lose + dy, 0, 1); zupf += abs(z.lose - v); if (zupf > .035) { zupf = 0; knistern(k, jetzt(), .9); } if (z.lose > .1 && v <= .1) sagen('Das Band hängt heraus. Der Bleistift liegt oben auf dem Gerät.'); zeichnen(); }

    /* ----- Beschriftung ----- */
    function sagen(text) {
      zeile.textContent = text || (z.lose > .04 && z.tuerZiel ? (drin() ? 'Bandsalat. Hol die Kassette heraus.' : stift.ort === 'oben' ? 'Steck den Bleistift in eine Spule und wickle das Band auf.' : 'Dreh den Bleistift im Kreis, bis die Schlaufe weg ist.') : z.fest || z.salat ? 'Bandsalat. Drück Stopp, bevor es schlimmer wird.'
        : !drin() && laufend() ? 'Ohne Kassette drehen sich nur die leeren Wickeldorne.' : !drin() ? 'Antippen dreht die Kassette um. Zum Einlegen ziehst du sie ins Fach.' : z.tuerZiel ? 'Tippe die Kassette an, dann kommt sie heraus.' : T.play && T.pause ? 'Pause ist eingerastet. Löse sie, dann läuft das Band.' : T.play ? 'Halte Vor oder Zurück dazu gedrückt, dann zwitschert das Band.' : `Seite ${z.seite} liegt im Fach. Drück ${schmal ? 'Start' : 'Wiedergabe'}.`);
    }
    function benennen(nurStift) {
      const s = (e, n, v) => { if (e.getAttribute(n) !== String(v)) e.setAttribute(n, v); }, wo = stift.ort;
      s(E.stift, 'aria-valuenow', Math.round(z.pos / LAENGE * 100));
      s(E.stift, 'aria-valuetext', wo === 'oben' ? 'liegt auf dem Gerät, Eingabetaste steckt ihn in die Spule' : z.lose > 0 ? `steckt in der Spule ${wo}, noch ${Math.max(1, Math.round(z.lose * 100))} Prozent Schlaufe` : `steckt in der Spule ${wo}, ${Math.round(z.pos / LAENGE * 100)} Prozent des Bandes sind rechts`);
      if (nurStift) return;
      s(E.tasten.stopp, 'aria-label', laufend() ? 'Stopp' : 'Stopp und Auswurf'); s(E.klappe, 'aria-label', !drin() ? 'Kassette einlegen' : z.tuerZiel ? 'Kassettenfach schließen' : 'Kassettenfach öffnen');
      s(E.kass, 'tabindex', z.tuerZiel || !drin() ? 0 : -1); s(E.kass, 'aria-hidden', !z.tuerZiel && drin()); s(E.kass, 'aria-label', drin() ? `Kassette Seite ${z.seite} herausnehmen` : `Kassette umdrehen, Seite ${z.seite} liegt vorn`);
      s(E.zupf, 'tabindex', drin() ? -1 : 0); s(E.zupf, 'aria-hidden', drin()); E.kass.classList.toggle('hand', !drin()); svg.classList.toggle('griffbereit', drin() && z.tuerZiel === 1);
    }

    /* ----- Bild ----- */
    /* Loses Band als flache, sich verdrehende Schleife: zwei Umrisse, dunkel und mit heller Kante */
    function schlaufe() {
      const n = 150, l = min(1.1, z.lose), o = z.form, pts = [];
      for (let i = 0; i <= n; i++) { const s = i / n, w = Math.pow(sin(PI * s), .5) * sqrt(l), g = 33 + 16 * sin(TAU * 1.3 * s + o), f = TAU * 6 * s + o; pts.push([92 + 116 * s + w * (l * 74 * sin(TAU * 1.5 * s + o * 1.7) + g * 1.3 * cos(f)), 187 + w * (l * 58 + l * 34 * sin(TAU * s + o) + g * (1 + sin(f)) * .8), .9 + 4.4 * abs(cos(f * .75 + o))]); }
      const seiten = [-1, -.1, 1].map(v => pts.map(([x, y, b], i) => { const p = pts[max(0, i - 1)], q = pts[min(n, i + 1)], dx = q[0] - p[0], dy = q[1] - p[1], h = Math.hypot(dx, dy) || 1; return `${(x - dy / h * b * v).toFixed(1)} ${(y + dx / h * b * v).toFixed(1)}`; }));
      const flaeche = (u, v) => 'M' + u.join('L') + 'L' + [...v].reverse().join('L') + 'z';
      return [flaeche(seiten[0], seiten[2]), flaeche(seiten[0], seiten[1])];
    }
    function zeichnen() {
      if (!svg) return; const F = L.fach, at = (e, n, v) => { if (e['_' + n] !== v) { e['_' + n] = v; e.setAttribute(n, v); } }, g = w => (w * 180 / PI % 360).toFixed(1), o = z.tuer;
      const m = `translate(${pose.x.toFixed(2)} ${pose.y.toFixed(2)}) rotate(${pose.r.toFixed(2)}) scale(${(pose.sx * z.flip).toFixed(4)} ${pose.sy.toFixed(4)}) translate(-150 -95)`;
      at(E.kass, 'transform', m); at(E.salat, 'transform', m);
      at(E.wl, 'r', (radius(LAENGE - z.pos) * 3).toFixed(1)); at(E.wr, 'r', (radius(z.pos) * 3).toFixed(1));
      at(E.rl, 'transform', `rotate(${g(z.wl)})`); at(E.rr, 'transform', `rotate(${g(z.wr)})`); at(E.dl, 'transform', `rotate(${g(z.wl)})`); at(E.dr, 'transform', `rotate(${g(z.wr)})`);
      const wisch = w => klemme((abs(w) - 14) / 22, 0, .8).toFixed(2); at(E.vl, 'opacity', wisch(z.dl)); at(E.vr, 'opacity', wisch(z.dr));
      at(E.klappe.firstElementChild, 'transform', `translate(${(F.x + F.s * FB / 2).toFixed(2)} ${(F.y + F.s * FH).toFixed(2)}) scale(${(F.s * (1 + .025 * o)).toFixed(4)} ${(F.s * (1 - .23 * o)).toFixed(4)}) translate(${-FB / 2} ${-FH})`); at(E.kante, 'opacity', min(1, max(0, o * 3)).toFixed(2));
      at(E.schlitten, 'transform', `translate(0 ${T.play && !T.pause ? -9 : 0})`);
      const n = ((z.zahl % 1000) + 1000) % 1000, h = L.instr.s ? 34 : 34; [100, 10, 1].forEach((s, i) => { const x = n / s, voll = floor(x), rest = i === 2 ? x - voll : klemme((x - voll) * s - (s - 1), 0, 1); at(E.rollen[i], 'transform', `translate(0 ${(-(voll % 10 + rest) * h).toFixed(1)})`); });
      const an = laufend(); E.lampe.classList.toggle('an', an);
      if (E.nadel) at(E.nadel, 'transform', `rotate(${(-46 + klemme(pegel, 0, 1.15) * 78).toFixed(1)} 46 66)`);
      const s = ruhig.matches ? 0 : pegel; at(E.konus, 'r', (E.konusR * (1 + s * .035)).toFixed(1)); at(E.kalotte, 'r', (E.konusR * .36 * (1 + s * .1)).toFixed(1));
      E.salat.style.display = z.lose > .004 ? '' : 'none'; if (z.lose > .004) { const [d1, d2] = schlaufe(); at(E.s1, 'd', d1); at(E.s2, 'd', d2); }
      const lieg = stift.ort === 'oben'; E.liegt.style.display = lieg ? '' : 'none'; E.kurbel.style.display = lieg ? 'none' : '';
      if (!lieg) { const p = stift.ort === 'zug' ? stift : nabe(stift.ort), a = stift.ort === 'zug' ? -.75 : stift.a; at(E.kurbel, 'transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${g(a)})`); at(E.form, 'transform', cos(a) < 0 ? 'scale(1 -1)' : 'scale(1 1)'); }
    }

    /* Eine Bildschleife, solange sich etwas bewegt. Dasselbe Bandtempo steuert Wickel, Zählwerk und Ton. */
    function weiter() { if (laeuft) return; laeuft = true; let r = 0; k.bild((_, d) => (laeuft = tick(min(d, .05), r++))); }
    const LEIERN = [[0, .8, .07], [.3, 1.05, .06], [.55, .66, .09], [.9, .88, .07], [1.2, .42, .1], [1.5, .6, .06], [1.75, .03, .13]];
    function tick(d, bildnr) {
      let lebt = false; const a = ablauf[0];
      if (a) { lebt = true; a.t += d; const p = a.d ? min(1, a.t / a.d) : 1; a.f(p); if (p >= 1) { ablauf.shift(); a.ende?.(); } }
      if (gedrueckt) lebt = true;
      const an = laufend(), spult = T.vor || T.rueck;
      if (an || abs(z.v) > .004) {
        lebt = true;
        if (spult && drin() && !z.ende) { z.ziel = spulTempo(); if (bildnr % 4 === 0) { const r = ton?.q?.src.playbackRate; if (r) r.setTargetAtTime(abs(z.ziel), jetzt(), .12); } }
        z.v += (z.ziel - z.v) * (1 - exp(-d / z.tau)); if (!an && abs(z.v) < .004) z.v = 0;
        const p = z.pos + z.v * d; z.dr = -z.v * V / radius(z.pos); z.dl = -z.v * V / radius(LAENGE - z.pos);
        if (an && !drin()) { const w = spult ? 46 : 6; z.dr = T.rueck ? 0 : -w; z.dl = T.rueck ? w : 0; }
        if (z.salat) z.dr *= .1;
        z.pos = klemme(p, 0, LAENGE); z.wr += z.dr * d; z.wl += z.dl * d;
        const alt = floor(z.zahl); z.zahl += -z.dr * d / TAU; if (spult && floor(z.zahl) !== alt) k.stoss({ t: jetzt(), dauer: .002, freq: leicht(3000, .2), q: 2, pegel: .035 });
        if (spult && ton && drin()) ton.m.spulen(T.play ? .3 : .82, abs(z.v), abs(T.vor ? z.dr : z.dl) / TAU, jetzt());
        if (drin() && an && !z.ende && ((z.v > 0 && p >= LAENGE) || (z.v < 0 && p <= 0))) anschlagen();
        if (T.play && !spult && !T.pause && drin() && z.wann > 0 && (z.wann -= d) <= 0) { z.wann = 0; z.salat = .001; z.lose = max(z.lose, .02); z.form = random() * 9; sagen(null); }
        if (z.salat && !z.fest) {
          const vor = z.salat; z.salat += d; for (const [t, v, tau] of LEIERN) if (vor <= t + .001 && z.salat > t) tempo(v, tau);
          z.lose = max(z.lose, weich(min(1, z.salat / 2.3))); if (random() < d * 16) knistern(k, jetzt(), .8); if (z.salat > 1.5) kopf(0, .22);
          if (z.salat > 2.4) { z.fest = true; tempo(0, .05); ton?.m.tempo(.86, jetzt(), .2); }
        } else if (z.fest && random() < d * 7) knistern(k, jetzt(), .55);
      } else { z.dl = z.dr = 0; }
      let ziel = 0; if (ton?.q) { ton.mess.getFloatTimeDomainData(ton.daten); let q = 0; for (const x of ton.daten) q += x * x; ziel = sqrt(q / 512) * 2.6; }
      pegel += (ziel - pegel) * (1 - exp(-d / (ziel > pegel ? .05 : .16))); if (pegel > .01) lebt = true; else pegel = 0;
      zeichnen(); return lebt;
    }

    /* ----- Hände ----- */
    const punkt = e => { const m = svg.getScreenCTM().inverse(); return { x: e.clientX * m.a + m.e, y: e.clientY * m.d + m.f }; };
    const eingabe = (e, fn, los) => { e.addEventListener('keydown', x => { if (x.key !== 'Enter' && x.key !== ' ') return; x.preventDefault(); if (!x.repeat) fn(x); }); if (los) { e.addEventListener('keyup', x => { if (x.key === 'Enter' || x.key === ' ') los(); }); e.addEventListener('blur', () => los()); } };
    /* Ziehen und Antippen: bewegt(p, alt, start) während des Zugs, zuletzt fertig(p, gezogen) */
    function greifen(e, anfang) {
      e.addEventListener('pointerdown', x => { if (x.button || zug) return; const p = punkt(x), h = anfang(p, x); if (!h) return; x.stopPropagation(); x.preventDefault(); e.setPointerCapture(x.pointerId); zug = { id: x.pointerId, start: p, alt: p, weit: false, h }; });
      e.addEventListener('pointermove', x => { if (!zug || zug.id !== x.pointerId) return; const p = punkt(x); if (!zug.weit && Math.hypot(p.x - zug.start.x, p.y - zug.start.y) < 7) return; const erst = !zug.weit; zug.weit = true; zug.h.bewegt?.(p, zug.alt, zug.start, erst); zug.alt = p; });
      e.addEventListener('touchstart', x => { if (zug) x.preventDefault(); }, { passive: false });     // touch-action wirkt an SVG-Gruppen nicht überall
      const aus = x => { if (!zug || zug.id !== x.pointerId) return; const q = zug; zug = null; q.h.fertig(x.type === 'pointercancel' ? q.alt : punkt(x), q.weit, x.type === 'pointercancel'); };
      e.addEventListener('pointerup', aus); e.addEventListener('pointercancel', aus);
    }

    function binden() {
      for (const [n, e] of Object.entries(E.tasten)) {
        let warte = 0;
        /* Mit dem Finger erst nach einem Augenblick, damit Scrollen über die Tasten nichts auslöst. */
        e.addEventListener('pointerdown', x => { if (x.button || gedrueckt || warte) return; x.preventDefault(); if (x.pointerType === 'touch') warte = setTimeout(() => { warte = 0; druck(n); }, 90); else { e.setPointerCapture(x.pointerId); druck(n); } });
        e.addEventListener('pointerup', () => { if (warte) { clearTimeout(warte); warte = 0; druck(n); setTimeout(loslassen, 110); } else loslassen(); });
        e.addEventListener('pointercancel', () => { clearTimeout(warte); warte = 0; loslassen(); });
        eingabe(e, () => druck(n), () => { if (gedrueckt?.n === n) loslassen(); });
      }
      const nullen = () => { const t = jetzt(); k.stoss({ t, dauer: .004, freq: 2400, q: 1.5, pegel: .22 }); for (let i = 0; i < 6; i++) k.stoss({ t: t + .03 + i * .014, dauer: .002, freq: leicht(3000), q: 2, pegel: .09 }); k.koerper({ t: t + .11, pegel: .12, moden: [[920, .7, .03], [2050, .5, .02]] }); const a = ((z.zahl % 1000) + 1000) % 1000; schritt(.14, p => z.zahl = a * (1 - p), () => z.zahl = 0); };
      E.zaehler.addEventListener('click', nullen); eingabe(E.zaehler, nullen);
      const klappe = () => { if (ablauf.length) return; if (!drin()) einlegen(); else if (z.tuerZiel) schliessen(); else if (laufend()) { k.koerper({ t: jetzt(), pegel: .15, moden: [[240, .8, .04], [610, .5, .03]] }); } else { const t = jetzt(); tasten({ stopp: true }); tasteRein(k, t, .6); k.nach(.12, () => tasten({ stopp: false })); oeffnen(t + .05); } };
      E.klappe.addEventListener('click', klappe); eingabe(E.klappe, klappe);
      E.kass.addEventListener('keydown', x => { if (x.target !== E.kass || (x.key !== 'Enter' && x.key !== ' ')) return; x.preventDefault(); if (x.repeat) return; drin() ? herausnehmen() : umdrehen(); });
      let ab = null;
      greifen(E.kass, (p, x) => { if (ablauf.length || (drin() && !z.tuerZiel)) return null; return {
        bewegt(q, _, s, erst) { if (erst) { if (drin()) { herausnehmen(true); E.kass.setPointerCapture(zug.id); } stiftWeg(); ab = { x: pose.x - s.x, y: pose.y - s.y }; } pose = { ...pose, x: q.x + ab.x, y: q.y + ab.y, sx: L.hand.s, sy: L.hand.s, r: 0 }; zeichnen(); },
        fertig(q, weit, abbruch) { if (!weit) { if (!abbruch) drin() ? herausnehmen() : umdrehen(); return; } if (imFach(pose.x, pose.y) && !abbruch) einlegen(); else { const a = pose; schritt(.22, t => pose = misch(a, handPose(), weich(t)), () => { benennen(); sagen(null); }); } } }; });
      greifen(E.zupf, p => drin() || ablauf.length ? null : { bewegt(q, alt) { zupfen((q.y - alt.y) / 130); }, fertig(q, weit, abbruch) { if (!weit && !abbruch) umdrehen(); } });
      eingabe(E.zupf, () => { zupfen(.18); zupfen(.18); });
      const winkel = (p, n) => Math.atan2(p.y - n.y, p.x - n.x);
      const dreh = (q, alt) => { const n = nabe(stift.ort); if (Math.hypot(q.x - n.x, q.y - n.y) < 16) return; if (Math.hypot(alt.x - n.x, alt.y - n.y) < 16) { stift.a = winkel(q, n); zeichnen(); return; } let d = winkel(q, n) - winkel(alt, n); d -= TAU * Math.round(d / TAU); kurbeln(d); };
      const stecken = p => { for (const wo of ['rechts', 'links']) { const n = nabe(wo); if (greifbar() && Math.hypot(p.x - n.x, p.y - n.y) < 30 * L.hand.s) return wo; } };
      greifen(E.stift, () => ({
        bewegt(q, alt) { if (stift.ort === 'oben') { stift.ort = 'zug'; k.koerper({ t: jetzt(), pegel: .08, moden: [[1500, .7, .02], [2900, .5, .015]] }); } if (stift.ort === 'zug') { stift.x = q.x; stift.y = q.y; const wo = stecken(q); if (wo) { stift.a = -.75; stiftRein(wo); } else zeichnen(); } else dreh(q, alt); },
        fertig(q, weit) { if (stift.ort === 'zug') { stiftWeg(); sagen(greifbar() ? 'Setz die Spitze auf eine der beiden Spulen.' : 'Der Bleistift passt erst, wenn das Fach offen ist.'); } else if (!weit) stift.ort === 'oben' ? (greifbar() ? (stift.a = .6, stiftRein('rechts')) : (k.koerper({ t: jetzt(), pegel: .12, moden: [[1500, .7, .03], [2950, .5, .02]] }), sagen('Der Bleistift passt erst, wenn das Fach offen ist.'))) : stiftWeg(); }
      }));
      E.stift.addEventListener('keydown', x => {
        const s = { ArrowRight: .35, ArrowDown: .35, ArrowLeft: -.35, ArrowUp: -.35 }[x.key];
        if (s && stift.ort !== 'oben') { x.preventDefault(); kurbeln(s / 2); kurbeln(s / 2); }
        else if (x.key === 'Escape' && stift.ort !== 'oben') { x.preventDefault(); stiftWeg(); }
        else if ((x.key === 'Enter' || x.key === ' ') && !x.repeat) { x.preventDefault(); if (stift.ort === 'rechts') stiftRein('links'); else if (stift.ort === 'links') stiftWeg(); else if (greifbar()) { stift.a = .6; stiftRein('rechts'); } else { k.koerper({ t: jetzt(), pegel: .12, moden: [[1500, .7, .03], [2950, .5, .02]] }); sagen('Der Bleistift passt erst, wenn das Fach offen ist.'); } }
      });
    }

    function stellAuf() {
      const s = buehne.clientWidth > 0 && buehne.clientWidth <= 480; if (svg && s === schmal) return;
      if (svg) { ruhe(); k.ruhe(); } schmal = s; L = s ? SCHMAL : BREIT; platz.innerHTML = geraet(L, s); svg = platz.firstElementChild; svg.classList.toggle('schmal', s);
      const kass = document.createElementNS('http://www.w3.org/2000/svg', 'g'); kass.setAttribute('class', 'kassette'); kass.setAttribute('role', 'button'); kass.innerHTML = '<rect class="wurf" x="9" y="11" width="300" height="190" rx="8" fill="rgba(0,0,0,.24)"/>' + kassette() + '<rect class="fokus" x="3" y="3" width="294" height="184" rx="8"/><g class="zupf" role="button" aria-label="Am Band ziehen"><rect x="66" y="148" width="168" height="52" fill="transparent"/><rect class="fokus" x="70" y="150" width="160" height="40" rx="5"/></g>';
      $('.platz-fach').append(kass);
      E = { kass, tasten: {}, wl: $('.wickel-l'), wr: $('.wickel-r'), rl: $('.rad-l'), rr: $('.rad-r'), vl: $('.wisch-l'), vr: $('.wisch-r'), dl: $('.dorn-l'), dr: $('.dorn-r'), klappe: $('.klappe'), kante: $('.klappe-kante'), schlitten: $('.schlitten'), rollen: [...svg.querySelectorAll('.rolle')], lampe: $('.lampe'), nadel: $('.nadel'), konus: $('.konus'), kalotte: $('.kalotte'), konusR: +$('.konus').getAttribute('r'), salat: $('.salat'), s1: $('.s1'), s2: $('.s2'), stift: $('.stift'), liegt: $('.liegt'), kurbel: $('.kurbel'), form: $('.kurbel-form'), zaehler: $('.zaehler'), zupf: $('.zupf') };
      E.zaehler.setAttribute('aria-label', 'Bandzählwerk auf null stellen'); const namen = { auf: 'Aufnahme', rueck: 'Zurückspulen', play: 'Wiedergabe', vor: 'Vorspulen', stopp: 'Stopp und Auswurf', pause: 'Pause' };
      svg.querySelectorAll('.taste').forEach(e => { const n = e.dataset.taste; E.tasten[n] = e; e.setAttribute('aria-label', namen[n]); if (n === 'stopp' || n === 'auf') e.removeAttribute('aria-pressed'); });
      if (z.ort === 'hand') { ebene('hand'); pose = handPose(); } else pose = fachPose(HUB * z.tuer);
      binden(); seite(); tasten({}); sagen(null); zeichnen();
    }

    /* Haus: alles anhalten. Kassette, Seite, Bandstelle und Bandsalat bleiben, wie der Besucher sie hinterlassen hat. */
    function ruhe() {
      vorfuehrung = false; ton = null; laeuft = false; gedrueckt = null; zug = null; pegel = 0;
      while (ablauf.length) { const a = ablauf.shift(); a.f(1); a.ende?.(true); } laeuft = false;
      if (stift.ort === 'zug') stift.ort = 'oben'; z.tuer = z.tuerZiel; z.flip = 1; z.v = z.ziel = 0; z.dl = z.dr = 0; z.wann = 0; z.salat = 0; z.fest = false; z.ende = false;
      ebene(z.ort); pose = z.ort === 'hand' ? handPose() : fachPose(HUB * z.tuer); tasten({ play: false, vor: false, rueck: false, pause: false, stopp: false, auf: false }); benennen(); sagen(null); zeichnen();
    }

    async function vorfuehren() {
      Object.assign(z, { seite: 'A', pos: 68.2, ort: 'fach', tuer: 0, tuerZiel: 0, lose: 0, zahl: 42, wann: 0, starts: 0 }); stift.ort = 'oben'; ruhe(); seite(); vorfuehrung = true;
      const tippe = async (n, s = .12) => { druck(n); await k.warte(s); loslassen(); };
      band('A').then(() => band('B')); await k.warte(.35);
      await tippe('play'); await k.warte(2.6);
      await tippe('vor', 1.5); await k.warte(1.2);
      await tippe('stopp'); await k.warte(.5); await tippe('stopp'); await k.warte(.75);
      herausnehmen(); await k.warte(.85); umdrehen(); await k.warte(.65); einlegen(); await k.warte(1.15);
      await tippe('play'); await k.warte(2.3); await tippe('stopp'); await k.warte(.5); vorfuehrung = false; z.starts = 0;
    }

    for (const art of ['pointerenter', 'pointerdown', 'focusin']) buehne.addEventListener(art, () => band(z.seite), { passive: true });
    stellAuf(); new ResizeObserver(stellAuf).observe(buehne);
    return { vorfuehren, ruhe };
  }

  /* ---------- Kleine Ansicht für das Regal ---------- */
  function mini() {
    const m = { pre: 'kassette-m-' }, K = (x, y, w, h, r, f, o) => kasten(x, y, w, h, r, f, { ...m, re: 2.5, un: 2.5, li: 1.6, ...o });
    return `<svg viewBox="0 0 240 200" aria-hidden="true">
      <path d="M12 200L16 194H222L238 200z" fill="rgba(0,0,0,.22)"/>
      <path d="M20 62V42q0-12 12-12H208q12 0 12 12V62h-8V43q0-4-4-4H32q-4 0-4 4V62z" fill="${P.silber[1]}"/><path d="M20 62V42q0-12 12-12H208l-2 2H32q-10 0-10 10V62z" fill="${P.silber[2]}"/>${K(66, 27, 108, 15, 5, P.schwarz)}
      <path d="M16 56H224L230 67H10z" fill="#eef1f1"/>${K(10, 65, 220, 131, 6, P.silber, { verlauf: '#b9c1c4' })}<path d="M10 151H230V190a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6z" fill="${P.schwarz[0]}"/><path d="M10 151H230v2H10z" fill="${P.schwarz[2]}"/>
      ${K(18, 74, 84, 69, 5, P.schwarz)}<circle cx="60" cy="108.500" r="29" fill="#5f5750"/><circle cx="60" cy="108.500" r="10.500" fill="#a59b8e"/>${Array.from({ length: 9 }, (_, i) => `<path d="M22 ${79.5 + i * 7}h76v3.200H22z" fill="#191716"/>`).join('')}
      ${K(110, 72, 112, 74, 5, P.schwarz)}<rect x="117" y="78" width="98" height="62" rx="4" fill="#efe2c4"/><path d="M117 78h98v2H121a2 2 0 0 0-2 2v58h-2z" fill="#fcf5e2"/><rect x="125" y="83" width="82" height="41" rx="2" fill="#fbf6e8"/><path d="M125 116h82v3H125z" fill="#d9502c"/><path d="M125 119h82v3H125z" fill="#f0a22e"/><path d="M125 122h82v2H125z" fill="#1d6f78"/>
      <rect x="133" y="92" width="66" height="21" rx="10.500" fill="#bcae90"/><path d="M133 102.500a10.500 10.500 0 0 1 10.500-10.500h18a24 24 0 0 1 0 21h-18a10.500 10.500 0 0 1-10.500-10.500zM199 102.500a10.500 10.500 0 0 1-10.500 10.500H175a20 20 0 0 1 0-21h13.500a10.500 10.500 0 0 1 10.500 10.500z" fill="${P.band}"/><circle cx="145" cy="102.500" r="8" fill="#efeade"/><circle cx="187" cy="102.500" r="8" fill="#efeade"/><circle cx="145" cy="102.500" r="3.800" fill="#211c19"/><circle cx="187" cy="102.500" r="3.800" fill="#211c19"/>
      <path d="M134 140l3-12h58l3 12z" fill="#d3c19a"/><path d="M117 78h26L122 140h-5z" fill="#fff" opacity=".2"/>
      ${[0, 1, 2, 3, 4, 5].map(i => { const x = 17 + i * 34.6, [g, s, l] = i ? P.hell : P.rot; return `<rect x="${x}" y="160" width="32" height="30" rx="2" fill="#0b0a0a"/><path d="M${x} ${i === 2 ? 164 : 160}h32v6h-32z" fill="${l}"/><path d="M${x} ${i === 2 ? 169 : 165}h32V190h-32z" fill="${g}"/><path d="M${x + 32} ${i === 2 ? 169 : 165}V190h-32v-2.500h29.500V${i === 2 ? 169 : 165}z" fill="${s}"/>`; }).join('')}
    </svg>`;
  }

  Museum.exponat({
    id: 'kassette', name: 'Kassettenrekorder', zeit: 'Vorgestellt 1963 in Berlin, alltäglich von den 1970ern bis in die 1990er',
    bedienung: 'Drück die schweren Tasten. Nach dem zweiten Stopp springt das Fach auf, dann kannst du die Kassette herausziehen, umdrehen, am Band zupfen und den Bandsalat mit dem Bleistift wieder aufwickeln.',
    schild: {
      was: 'Ein kleines Tonbandgerät zum Mitnehmen, das Musik nicht nur abspielte, sondern auch aufnahm. Damit hielten Leute Lieder aus dem Radio fest, stellten Mixtapes zusammen und hörten Hörspiele. Ein sechskantiger Bleistift gehörte dazu: Er greift genau in die Zähne der Spulen, und mit ihm ließ sich Bandsalat von Hand wieder aufwickeln.',
      ende: 'Erst kam die CD, ab Ende der 1990er Jahre dann die selbst gebrannte CD und die MP3-Datei. In Deutschland brachten Kassetten 2008 noch 21 Millionen Euro Umsatz, ab 2014 nur noch etwa eine Million im Jahr.',
      klang: 'Eine Taste drückt gegen eine Feder den Tonkopf und eine Gummirolle ans Band, rastet ein und wirft dabei die vorige heraus. Dann zieht eine Stahlwelle das Band mit 4,76 Zentimetern pro Sekunde am Kopf vorbei. Ist der Riemen müde, schwankt dieses Tempo und mit ihm die Tonhöhe, und ab etwa 0,2 Prozent hörst du es leiern. Hältst du beim Spulen die Wiedergabe gedrückt, liest der Kopf dieselbe Musik um ein Vielfaches schneller, und sie zwitschert.'
    },
    quellen: [
      { titel: 'Wikipedia: Compact Cassette (Vorstellung, Bandgeschwindigkeit, Schreibschutz, Bleistift)', url: 'https://de.wikipedia.org/wiki/Compact_Cassette' },
      { titel: 'Wikipedia: Kassettenrekorder (Laufwerk, Tasten, Abschaltung am Bandende, Verbreitung)', url: 'https://de.wikipedia.org/wiki/Kassettenrekorder' },
      { titel: 'Wikipedia: Gleichlaufschwankung (Ursachen und Hörbarkeit)', url: 'https://de.wikipedia.org/wiki/Gleichlaufschwankung' },
      { titel: 'web.de: Hörspiele und Mixtapes, die Kompaktkassette lebt (Nutzung, Umsätze in Deutschland)', url: 'https://web.de/magazine/digital/hoerspiele-mixtapes-kompaktkassette-lebt-32284488' }
    ],
    mini: mini(), probe, aufbau
  });
})();
