/* Rohrpost: Hausrohrpost eines Amtes in den dreißiger Jahren, nach der Büchse aus dem Berliner Haupttelegrafenamt.
   Eine Simulation (Gebläse, Unterdruck, Weichen, Büchsen auf ihrer Bahn) läuft auf der Audio-Uhr und treibt Klang und Bild. */
(() => {
  'use strict';
  const { sin, cos, exp, PI, min, max, abs, sqrt, floor, round, random, sign, hypot } = Math;
  const klemme = (x, a, b) => max(a, min(b, x)), mix = (a, b, t) => a + (b - a) * t, leicht = (a, s = .1) => a * (1 + (random() * 2 - 1) * s), glatt = x => { x = klemme(x, 0, 1); return x * x * (3 - 2 * x); };
  const SCHALL = 343, DT = .004, EIGEN = 17, FALL = .24;

  /* ---------- Das Haus: vier Ämter an einem Strang. tief = Meter Rohr hinter der Wand, lesen = Sekunden bis zur Antwort ---------- */
  const AEMTER = [
    { nr: 12, name: 'Registratur', zur: 'zur Registratur', tief: 19, lesen: 1.9 },
    { nr: 27, name: 'Kasse', zur: 'zur Kasse', tief: 10, lesen: 1.5 },
    { nr: 35, name: 'Kantine', zur: 'zur Kantine', tief: 12.5, lesen: 1.3 },
    { nr: 48, name: 'Direktion', zur: 'zur Direktion', tief: 25, lesen: 2.1 }
  ];

  /* ---------- Aufteilung: breit und Telefon. PX = Bildpunkte je Meter Rohr ---------- */
  const BREIT = {
    art: 'breit', W: 740, H: 600, PX: 76, D: 36, S: 1, sx: 88, rx: 652, y: 132, R: 64, mund: 276, rmund: 268, fl: 42, xs: [208, 320, 432, 544], br: 27, ohr: [370, 200],
    schild: { w: 106, h: 44, y: 160, xs: [208, 320, 432, 544], z: 19, n: 14, stauch: 100 }, tafel: { x: 150, y: 216, w: 440, h: 130 }, mano: { x: 204, y: 281, r: 46 },
    lampen: [{ x: 272, y: 256 }, { x: 272, y: 306 }], lampeR: 11, plakette: { x: 384, y: 226, w: 195, h: 110, z: 13.2 }, gestell: { x: 240, ys: [386, 430] }, halterY: 376, pad: 468,
    block: { x: 346, y: 358, w: 166, h: 126 }, brot: { x: 562, y: 474 }, korb: { x: 653, y: 396, w: 98, b: 486 }, tisch: { h: 470, v: 510 }, boden: 582, blatt: { x: 158, y: 208, w: 424 }, auf: 125, ringHit: 32
  };
  const SCHMAL = {
    art: 'schmal', W: 324, H: 480, PX: 43, D: 28, S: .82, sx: 36, rx: 288, y: 70, R: 32, mund: 184, rmund: 180, fl: 19, xs: [90, 137, 184, 231], br: 14, ohr: [162, 100],
    schild: { w: 64, h: 44, y: 90, xs: [63, 129, 195, 261], z: 16, n: 12, stauch: 78 }, tafel: null, mano: { x: 116, y: 170, r: 29 },
    lampen: [{ x: 163, y: 157 }, { x: 163, y: 183 }], lampeR: 8, plakette: { x: 76, y: 206, w: 182, h: 27, z: 13 }, gestell: { x: 168, ys: [256, 300] }, halterY: 264, pad: 340,
    block: { x: 10, y: 356, w: 188, h: 100 }, brot: { x: 252, y: 414 }, korb: { x: 287, y: 278, w: 66, b: 348 }, tisch: { h: 324, v: 452 }, boden: 462, blatt: { x: 6, y: 140, w: 312 }, auf: 105, ringHit: 54
  };

  /* Bahn aus geraden Stücken und Viertelbögen. Alle Längen in Bildpunkten. */
  function bahn(p, radien) {
    const teile = [], bogen = []; let [x, y] = p[0], len = 0;
    for (let i = 1; i < p.length; i++) {
      const [nx, ny] = p[i], dx = sign(nx - x), dy = sign(ny - y), r = i < p.length - 1 ? radien[i - 1] : 0, ex = nx - dx * r, ey = ny - dy * r, l = abs(ex - x) + abs(ey - y);
      teile.push({ x, y, dx, dy, l, von: len }); len += l;
      if (r) {
        const ax = sign(p[i + 1][0] - nx), ay = sign(p[i + 1][1] - ny), b = r * PI / 2;
        teile.push({ r, cx: ex + ax * r, cy: ey + ay * r, dx, dy, ax, ay, l: b, von: len }); bogen.push([len, len + b]); len += b; x = nx + ax * r; y = ny + ay * r;
      }
    }
    const punkt = s => {
      const t = s >= len ? teile.at(-1) : teile.find(q => s < q.von + q.l), u = s - t.von;
      if (!t.r) return [t.x + t.dx * u, t.y + t.dy * u, t.dx, t.dy];
      const w = u / t.r, c = cos(w), n = sin(w); return [t.cx - t.ax * t.r * c + t.dx * t.r * n, t.cy - t.ay * t.r * c + t.dy * t.r * n, t.dx * c + t.ax * n, t.dy * c + t.ay * n];
    };
    /* Pfad von s0 bis s1, um o nach links (in Fahrtrichtung) versetzt */
    const pfad = (s0, s1, o = 0) => {
      const s = [s0]; for (const t of teile) { if (t.von > s0 && t.von < s1) s.push(t.von); if (t.r) for (let i = 1; i < 14; i++) { const u = t.von + t.l * i / 14; if (u > s0 && u < s1) s.push(u); } }
      s.push(s1); return 'M' + s.map(u => { const [x, y, dx, dy] = punkt(u); return (x + dy * o).toFixed(1) + ' ' + (y - dx * o).toFixed(1); }).join('L');
    };
    return { len, punkt, pfad, bogen };
  }
  const merkGeo = new Map();
  function geometrie(L) {
    if (merkGeo.has(L)) return merkGeo.get(L);
    const { sx, rx, y, R, mund, rmund, fl, xs, br } = L, ke = br * .6;
    const ring = bahn([[sx, mund], [sx, y], [rx, y], [rx, rmund]], [R, R]);
    const hin = xs.map(x => bahn([[sx, mund], [sx, y], [x, y], [x, fl]], [R, ke])), heim = xs.map(x => bahn([[x, fl], [x, y], [rx, y], [rx, rmund]], [ke, R]));
    const a = mund - y - R + R * PI / 2, weiche = xs.map(x => a + x - sx - R), ab = xs.map(() => y - fl);      // Ort der Weichen auf dem Strang, Länge der Abzweige
    const glas = []; if (L === SCHMAL) glas.push([14, 40]);
    for (let i = 0; i < 3; i++) glas.push([weiche[i] + br + (L === SCHMAL ? 2 : 8), weiche[i + 1] - br - (L === SCHMAL ? 2 : 8)]);
    glas.push(L === SCHMAL ? [ring.len - 40, ring.len - 14] : [ring.len - 64, ring.len - 14]);
    const g = { ring, hin, heim, weiche, ab, glas, lb: 180 * L.S / L.PX, muffen: [...glas.flat(), ...weiche.flatMap(w => [w - br, w + br]), ...ring.bogen.flat()].sort((p, q) => p - q) };
    merkGeo.set(L, g); return g;
  }

  /* ---------- Einzelne Geräusche. t ist absolute Audiozeit, z das Ziel ---------- */
  const DOSE = [[402, .55, .075], [935, .5, .055], [1610, .34, .04], [2540, .2, .028], [3820, .08, .018]];
  const G = {
    klappeAuf(k, t, z = k.aus) { k.stoss({ t, dauer: .007, freq: 2100, q: 1.2, pegel: .2, ziel: z }); k.koerper({ t: t + .002, pegel: .16, moden: [[610, .5, .06], [1420, .32, .05], [2650, .14, .035]], ziel: z }); k.stoss({ t: t + .05, dauer: .03, freq: 700, q: .9, pegel: .1, ziel: z }); },
    klappeZu(k, t, p = 1, z = k.aus) {
      for (const [d, v] of [[0, 1], [leicht(.047), .34], [leicht(.081), .12]]) {
        k.stoss({ t: t + d, dauer: .02, freq: 1300, q: .7, pegel: .42 * v * p, ziel: z }); k.koerper({ t: t + d, pegel: .34 * v * p, moden: [[leicht(212, .03), .7, .07], [548, .6, .09], [1290, .4, .07], [2380, .22, .05], [3640, .08, .03]], ziel: z });
      }
    },
    /* Kopf und Schwanz der Büchse dichten ab: Luftschlag im Rohr */
    schlupp(k, t, z = k.aus) { k.stoss({ t, dauer: .05, freq: 520, bis: 1500, q: 1.6, art: 'rosa', pegel: .5, an: .004, ziel: z }); k.stoss({ t, dauer: .035, freq: 1900, q: .8, pegel: .12, ziel: z }); },
    knall(k, t, z = k.aus) {
      k.ton({ t, freq: 168, bis: 52, dauer: .17, pegel: .54, an: .003, ab: .12, ziel: z }); k.stoss({ t, dauer: .1, freq: 380, typ: 'lowpass', q: .8, pegel: .7, an: .002, ziel: z });
      k.stoss({ t, dauer: .045, freq: 1150, bis: 330, q: 1.1, pegel: .42, ziel: z }); k.koerper({ t, pegel: .13, moden: [[286, .7, .12], [741, .4, .09], [1520, .25, .06]], ziel: z });
    },
    /* Büchse gegen die Rohrwand: Dose und Messing zugleich */
    klack(k, t, z, p = 1) { const s = leicht(1, .13); k.stoss({ t, dauer: .009, freq: 2300 * s, q: 1, pegel: .5 * p, ziel: z }); k.koerper({ t, pegel: .42 * p, streuung: .04, moden: DOSE.map(([f, a, d]) => [f * s, a, d]).slice(0, 4), ziel: z }); },
    kontakt(k, t, z, p = 1) { k.stoss({ t, dauer: .004, freq: 3400, q: 1.6, pegel: .26 * p, ziel: z }); k.koerper({ t, pegel: .07 * p, moden: [[2140, .5, .02], [3300, .3, .015]], ziel: z }); },
    weiche(k, t, p = 1, z = k.aus) { k.stoss({ t, dauer: .005, freq: 3000, q: 1.4, pegel: .16 * p, ziel: z }); const u = t + leicht(.034); k.stoss({ t: u, dauer: .018, freq: 950, q: .8, pegel: .42 * p, ziel: z }); k.koerper({ t: u, pegel: .3 * p, moden: [[178, .8, .06], [430, .5, .05], [1010, .35, .04], [2210, .12, .025]], ziel: z }); },
    korb(k, t, voll, z = k.aus) {
      let d = 0, v = 1;
      for (let i = 0; i < 3; i++) {
        k.stoss({ t: t + d, dauer: .05, freq: 260, typ: 'lowpass', pegel: .6 * v, an: .002, ziel: z }); k.ton({ t: t + d, freq: 124, bis: 74, dauer: .09, pegel: .3 * v, an: .002, ab: .07, ziel: z }); k.stoss({ t: t + d, dauer: .012, freq: 1700, q: .8, pegel: .36 * v, ziel: z });
        k.koerper({ t: t + d, pegel: .5 * v, streuung: .03, moden: DOSE.map(([f, a, e]) => [f, a, e * (voll ? 1 : 1.9)]), ziel: z });
        for (let j = 0; j < 4; j++) k.koerper({ t: t + d + .006 + j * leicht(.013, .4), pegel: .05 * v, streuung: .05, moden: [[1830, .4, .11], [2960, .3, .09], [4350, .12, .05]], ziel: z });   // Drahtkorb
        d += leicht(i ? .055 : .088); v *= i ? .4 : .32;
      }
    },
    ablegen(k, t, p = 1) { k.stoss({ t, dauer: .02, freq: 700, q: .7, pegel: .22 * p }); k.koerper({ t, pegel: .2 * p, moden: [[168, .6, .06], [402, .4, .05], [935, .2, .035]] }); },
    raste(k, t, p = 1) { k.stoss({ t, dauer: .004, freq: leicht(2700, .06), q: 1.3, pegel: .24 * p }); k.koerper({ t, pegel: .1 * p, streuung: .03, moden: [[1240, .5, .022], [2510, .35, .016]] }); },
    papier(k, t, dauer = .3, p = 1) { for (let x = 0; x < dauer; x += leicht(.021, .6)) k.stoss({ t: t + x, dauer: leicht(.016, .6), freq: leicht(3000, .35), q: .7, pegel: leicht(.085, .7) * p, an: .002 }); },
    riss(k, t) { const n = 16; for (let i = 0; i < n; i++) k.stoss({ t: t + i * leicht(.011, .3), dauer: .013, freq: 1700 + i * 130, q: .8, pegel: leicht(.12, .5), an: .001 }); },
    deckel(k, t) { k.stoss({ t, dauer: .006, freq: 2400, q: 1, pegel: .2 }); k.koerper({ t, pegel: .15, moden: [[935, .5, .04], [1610, .4, .03]] }); k.stoss({ t: t + .07, dauer: .005, freq: 3100, q: 1.4, pegel: .16 }); },
    brot(k, t, z = k.aus, p = 1) { k.stoss({ t, dauer: .09, freq: 620, bis: 190, q: 1.4, art: 'rosa', pegel: .8 * p, an: .004, ziel: z }); k.ton({ t, freq: 150, bis: 70, dauer: .11, pegel: .3 * p, an: .004, ab: .08, ziel: z }); for (let i = 0; i < 5; i++) k.stoss({ t: t + .03 + i * leicht(.016, .5), dauer: .012, freq: leicht(1300, .4), q: 3, pegel: .13 * p, ziel: z }); },
    /* Klopfen ans Messingrohr: wo man klopft, bestimmt die Tonhöhe */
    klopfen(k, t, x) { const f = mix(520, 860, x); k.stoss({ t, dauer: .006, freq: 1800, q: .8, pegel: .3 }); k.koerper({ t, pegel: .3, streuung: .006, moden: [[f * .42, .3, .12], [f, .6, .55], [f * 2.71, .3, .34], [f * 5.1, .1, .16]] }); },
    amt(k, t, j, weit) {                                                            // Ankunft weit weg: erst der Aufprall, dann hört man das Amt
      const c = k.ctx, f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.value = klemme(1500 - weit * 32, 480, 1500); g.gain.value = 1.5 / (1 + weit * .13); f.connect(g); g.connect(k.aus); g.connect(k.hall('halle', .5));
      G.klack(k, t, f, .8); k.ton({ t, freq: 110, bis: 66, dauer: .1, pegel: .4, ab: .08, ziel: f }); G.klack(k, t + leicht(.09), f, .35);
      const u = t + .55;
      if (j === 0) { for (let i = 0; i < 9; i++) k.stoss({ t: u + i * leicht(.03, .3), dauer: .03, freq: 420, q: .9, pegel: .12, ziel: f }); k.stoss({ t: u + .42, dauer: .06, freq: 260, typ: 'lowpass', pegel: .7, ziel: f }); }     // Schublade
      if (j === 1) for (const d of [0, .24]) { k.stoss({ t: u + d, dauer: .05, freq: 300, typ: 'lowpass', pegel: .8, ziel: f }); k.koerper({ t: u + d, pegel: .2, moden: [[190, .6, .07], [510, .3, .04]], ziel: f }); }                        // Stempel
      if (j === 2) for (let i = 0; i < 6; i++) k.koerper({ t: u + i * leicht(.07, .6), pegel: .22, streuung: .12, moden: [[1180, .5, .12], [2050, .3, .08]], ziel: f });                                                                          // Teller
      if (j === 3) { k.stoss({ t: u + .3, dauer: .09, freq: 210, typ: 'lowpass', pegel: .6, ziel: f }); }                                                                                                                                     // eine Tür
    }
  };

  /* Rollen im Rohr, einmal gerechnet: dichtes, unregelmäßiges Anschlagen einer Dose mit Filzringen */
  const rollLager = new WeakMap();
  function rollen(ctx) {
    if (rollLager.has(ctx)) return rollLager.get(ctx);
    const sr = ctx.sampleRate, n = floor(sr * 3), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0); let br = 0;
    for (let i = 0; i < n; i++) { br = (br + .035 * (random() * 2 - 1)) / 1.035; d[i] = br * 1.7 * (.75 + .25 * sin(i / n * 2 * PI * 27)); }
    for (let t = 0; t < 3; t += -Math.log(1 - random()) / 46 + .003) {
      const p = .1 + .5 * random() ** 2.4, s = leicht(1, .16);
      for (const [f, a, ab] of [[388, 1, .03], [905, .7, .02], [1620, .42, .012], [2700, .2, .007]]) { const w = 2 * PI * f * s / sr, a0 = floor(t * sr), m = floor(ab * 4 * sr); for (let i = 0; i < m; i++) d[(a0 + i) % n] += p * a * .42 * sin(w * i) * exp(-i / (ab * sr)); }
    }
    rollLager.set(ctx, b); return b;
  }

  /* Bauteile für Dauerstimmen: jeder Regler bekommt seinen Startwert bei t, danach nur Rampen */
  const rampe = (p, v, t) => p.linearRampToValueAtTime(v, t);
  const pegel = (c, v, t) => { const g = c.createGain(); g.gain.setValueAtTime(v, t); return g; };
  const filter = (c, typ, f, q, t) => { const x = c.createBiquadFilter(); x.type = typ; x.frequency.setValueAtTime(f, t); x.Q.value = q; return x; };

  /* Stimme einer fahrenden Büchse. Reibung und Leckluft laufen durch die Luftsäule zwischen Rohröffnung und Büchse:
     ein Kammfilter mit der Laufzeit 2L/c und wechselndem Vorzeichen, dazu die drei tiefsten Töne c/4L, 3c/4L, 5c/4L. */
  function fahrstimme(k, t, leer) {
    const c = k.ctx, rosa = k.rauschen('rosa'), weiss = k.rauschen('weiss'), roll = k.merke(c.createBufferSource()); roll.buffer = rollen(c); roll.loop = true;
    const rf = filter(c, 'lowpass', 300, .5, t), rg = pegel(c, 0, t), hf = filter(c, 'bandpass', 1300, .7, t), hg = pegel(c, 0, t), og = pegel(c, 0, t), luft = pegel(c, 1, t), summe = pegel(c, 1, t);
    rosa.connect(rf).connect(rg).connect(luft); weiss.connect(hf).connect(hg).connect(luft); roll.connect(og).connect(summe);
    const trocken = pegel(c, .34, t); luft.connect(trocken).connect(summe);
    const kamm = [1, 2, 3, 4].map(i => { const d = c.createDelay(.5), g = pegel(c, 0, t); d.delayTime.setValueAtTime(.002 * i, t); luft.connect(d).connect(g).connect(summe); return { d, g, i, v: (i % 2 ? -1 : 1) * .78 ** i }; });
    const toene = [1, 3, 5].map(n => { const f = filter(c, 'bandpass', 700, n === 1 ? 10 : 13, t), g = pegel(c, 0, t); luft.connect(f).connect(g).connect(summe); return { f, g, n, v: [0, 6.5, 0, 4.2, 0, 2.6][n] }; });
    const weg = c.createDelay(1), fern = filter(c, 'lowpass', 6000, .4, t), laut = pegel(c, 0, t), seite = c.createStereoPanner(), z = pegel(c, .14, t), h = pegel(c, 0, t);
    weg.delayTime.setValueAtTime(.005, t); summe.connect(weg).connect(fern).connect(laut).connect(seite).connect(k.aus); laut.connect(z).connect(k.hall('zimmer', .6)); laut.connect(h).connect(k.hall('halle', .8));
    for (const q of [rosa, weiss]) q.start(t, random() * 3); roll.start(t, random() * 2.8);
    return {
      ziel: summe,
      setze(t, { v, L, d, tief, pan, enge }) {
        const a = klemme(v / 9, 0, 1.4), nah = exp(-L / 2.4), wand = tief > 0 ? .5 * exp(-tief / 15) : 1;
        rampe(rg.gain, .62 * a ** 1.3 + enge * .1, t); rampe(rf.frequency, 240 + 1900 * a, t); rampe(hg.gain, .11 * a ** 2 + enge * .16, t); rampe(hf.frequency, enge ? 1500 : 1100 + 1700 * a, t);
        rampe(og.gain, (leer ? .62 : .42) * a ** 1.2, t); rampe(roll.playbackRate, .3 + .8 * a, t);
        for (const x of kamm) { rampe(x.d.delayTime, min(.49, x.i * 2 * L / SCHALL), t); rampe(x.g.gain, x.v * nah, t); }
        const f = klemme(SCHALL / 4 / (L + .09), 28, 980); for (const x of toene) { rampe(x.f.frequency, min(5200, f * x.n), t); rampe(x.g.gain, x.v * exp(-L / 1.9) * klemme(a * 2, 0, 1), t); }
        rampe(weg.delayTime, min(.9, (d + tief) / SCHALL), t); rampe(fern.frequency, tief > 0 ? 260 + 1500 * exp(-tief / 9) : 6500, t); rampe(laut.gain, wand / (.45 + .5 * d), t);
        rampe(seite.pan, klemme(pan, -.75, .75), t); rampe(h.gain, tief > 0 ? klemme(tief / 9, .1, 1) : .03, t);
      },
      ende(t) { rampe(laut.gain, 0, t + .05); for (const q of [rosa, weiss, roll]) try { q.stop(t + .12); } catch {} }
    };
  }

  /* Gebläse im Keller: Netzbrumm des Motors, Schaufelton, Luft. Klemmt das Rohr, läuft es leichter und höher. */
  function geblaesestimme(k, t) {
    const c = k.ctx, o = [[47.5, 'sawtooth', .5], [95.3, 'triangle', .3], [285, 'sine', .05], [570, 'sine', .022]].map(([f, typ, a]) => { const q = k.merke(c.createOscillator()), g = pegel(c, a, t); q.type = typ; q.frequency.setValueAtTime(f * .2, t); q.connect(g); q.start(t); return { q, g, f, a }; });
    const tief = filter(c, 'lowpass', 210, .6, t), aus = pegel(c, 0, t), luft = k.rauschen('rosa'), lf = filter(c, 'lowpass', 340, .5, t), lg = pegel(c, .22, t), heul = pegel(c, 1, t); luft.connect(lf).connect(lg).connect(aus); luft.start(t, random() * 3);
    o[0].g.connect(tief); o[1].g.connect(tief); tief.connect(aus); o[2].g.connect(heul); o[3].g.connect(heul); heul.connect(aus); aus.connect(k.aus);
    return {
      setze(t, n, last, stau) { for (const x of o) rampe(x.q.frequency, max(8, x.f * n * last), t); rampe(aus.gain, .026 * n ** 1.5, t); rampe(heul.gain, 1 + stau * 5, t); },
      ende(t) { rampe(aus.gain, 0, t + .05); for (const x of o) try { x.q.stop(t + .1); } catch {} try { luft.stop(t + .1); } catch {} }
    };
  }
  /* Offene Klappe: Die Luft reißt am Rand ab, ein enger Spalt pfeift, die weite Öffnung rauscht. */
  function sogstimme(k, t) {
    const c = k.ctx, w = k.rauschen('weiss'), r = k.rauschen('rosa'), pf = filter(c, 'bandpass', 2300, 5, t), pg = pegel(c, 0, t), rf = filter(c, 'lowpass', 900, .5, t), rg = pegel(c, 0, t), aus = pegel(c, 1, t);
    w.connect(pf).connect(pg).connect(aus); r.connect(rf).connect(rg).connect(aus);
    const saeule = [[212, 1], [355, .8], [498, .55], [640, .35]].map(([f, a]) => { const x = filter(c, 'bandpass', f, 13, t), g = pegel(c, a * 2.2, t); rg.connect(x).connect(g).connect(aus); return x; }); aus.connect(k.aus); aus.connect(k.hall('zimmer', .25));
    w.start(t, random() * 3); r.start(t, random() * 3);
    return {
      setze(t, o, p, zu) { const s = klemme(p / 1200, 0, 1.3), a = o ** .6 * s * (zu ? .45 : 1); rampe(pf.frequency, mix(2700, 1150, glatt(o)), t); rampe(pg.gain, a * mix(.5, .16, glatt(o)), t); rampe(rf.frequency, 380 + 1500 * o, t); rampe(rg.gain, a * .34, t); saeule.forEach((x, i) => rampe(x.frequency, [212, 355, 498, 640][i] * (zu ? .82 : 1 + .06 * o), t)); },
      ende(t) { rampe(aus.gain, 0, t + .04); for (const q of [w, r]) try { q.stop(t + .08); } catch {} }
    };
  }

  /* ---------- Die Anlage ---------- */
  class Anlage {
    constructor(k, L, melde = () => {}) { this.k = k; this.L = L; this.g = geometrie(L); this.melde = melde; this.t = 0; this.still(); }
    still() { this.fahrten = []; this.amt = []; this.weiche = [0, 0, 0, 0]; this.klappe = this.o = this.n = this.p = this.nachlauf = this.klopfer = 0; this.halter = null; this.motor = this.sog = null; this.takt = 0; this.rot = false; }
    get aktiv() { return this.n > .004 || this.fahrten.length > 0 || this.amt.length > 0 || this.klappe > 0; }
    get stau() { return this.fahrten.some(f => f.klemmt !== false); }
    anwerfen(s = 5) { this.nachlauf = max(this.nachlauf, this.t + s); }

    /* Ort der Büchsenmitte: Bildpunkt, Meter hinter der Wand */
    ort(f, s = f.s - f.lb / 2) {
      const { PX } = this.L, g = this.g;
      if (f.weg === 'heim') { const h = AEMTER[f.j].tief; return s < h ? [...g.heim[f.j].punkt(0).slice(0, 2), h - s] : [...g.heim[f.j].punkt((s - h) * PX).slice(0, 2), 0]; }
      if (f.j == null) return [...g.ring.punkt(s * PX).slice(0, 2), 0];
      const l = g.hin[f.j].len / PX; return s < l ? [...g.hin[f.j].punkt(s * PX).slice(0, 2), 0] : [...g.hin[f.j].punkt(g.hin[f.j].len).slice(0, 2), s - l];
    }
    strang(f) { return f.weg === 'heim' ? f.s - AEMTER[f.j].tief - this.g.ab[f.j] / this.L.PX + this.g.weiche[f.j] / this.L.PX : f.s; }          // Kopf auf dem gemeinsamen Strang

    einsaugen(h, t) {
      const f = { ...h, weg: 'hin', j: null, s: -.1, v: .6, klemmt: false, spur: [], lb: h.art === 'buechse' ? this.g.lb : .7, tempo: h.art === 'brot' ? 4.6 : h.art === 'zettel' ? 11 : h.leer ? 9.9 : 9 };
      f.total = this.g.ring.len / this.L.PX; f.stimme = fahrstimme(this.k, t, h.leer); this.marken(f); this.fahrten.push(f); this.halter = null; this.melde(t, 'los', f);
    }
    /* Was auf dem Weg passiert, nach Ort sortiert */
    marken(f) {
      const { k, g, L } = this, m = [], PX = L.PX, an = (s, fn) => { if (s >= f.s) m.push({ s, fn }); }, weich = f.art !== 'buechse', kl = (t, p) => weich ? (f.art === 'brot' ? G.brot(k, t, f.stimme.ziel, p * .35) : k.stoss({ t, dauer: .02, freq: 2400, q: .8, pegel: .1 * p, ziel: f.stimme.ziel })) : G.klack(k, t, f.stimme.ziel, p);
      const bogen = (a, b, p) => { for (const [u, q] of [[.15, .5], [.5, 1], [.72, .55], [1.02, .8], [1.5, .4]]) an((mix(a, b, u) + leicht(4, 1)) / PX, t => kl(t, leicht(p * q, .3))); };
      const tief = (von, l) => { for (let x = 1.6; x < l; x += leicht(3.1, .35)) { an(von + x, t => kl(t, leicht(.75, .4))); an(von + x + .5, t => kl(t, leicht(.4, .5))); } };
      if (f.weg === 'hin') {
        an(.12, t => weich ? G.brot(k, t, k.aus, f.art === 'brot' ? 1 : .15) : G.schlupp(k, t));
        an(f.lb + .02, t => { this.melde(t, 'verschluckt', f); if (!weich) G.knall(k, t); });
        an(L === BREIT ? .62 : .5, t => { if (!weich) { G.kontakt(k, t, k.aus, .9); G.kontakt(k, t + .045, k.aus, .8); this.lesen(f, t + .03); } });
        const ende = f.j == null ? g.ring.len : g.weiche[f.j], [a, b] = g.ring.bogen[0]; bogen(a, b, .9);
        for (const u of g.muffen) if (u < ende && u > b) an(u / PX, t => kl(t, leicht(.34, .45)));
        if (f.j == null) {
          g.weiche.forEach((w, i) => an(w / PX - .12, t => this.tor(f, i, t))); bogen(...g.ring.bogen[1], .9);
          if (f.art === 'brot') an((g.glas[0][0] + g.glas[0][1]) / 2 / PX + f.lb / 2, t => { if (!f.geschoben) { f.klemmt = 'brot'; this.klopfer = 0; G.brot(k, t, f.stimme.ziel, .9); this.melde(t, 'stau', f); } });
        } else { const l = g.hin[f.j].len / PX; bogen(g.weiche[f.j] - 14, g.weiche[f.j] + 14, 1); an(l, t => kl(t, .8)); tief(l, AEMTER[f.j].tief); }
      } else {
        const h = AEMTER[f.j].tief, v = h + (g.ab[f.j] - g.weiche[f.j]) / PX; tief(0, h); an(h, t => kl(t, .8));
        an(h + g.ab[f.j] / PX - .14, t => { if (this.fahrten.some(x => x.klemmt === f.j)) { f.klemmt = 'heim'; this.klopfer = 0; G.klack(k, t, k.aus, 1); G.knall(k, t); this.melde(t, 'stau', f); } });
        bogen((h * PX + g.ab[f.j]) - 14, (h * PX + g.ab[f.j]) + 14, 1);
        an(h + g.ab[f.j] / PX + f.lb, t => { this.weiche[f.j] = 0; G.weiche(k, t + .05, .5); this.melde(t + .08, 'weiche', this.weiche.slice()); for (const x of this.fahrten) if (x.klemmt === f.j) x.frei = t + .12; });
        for (const u of g.muffen) if (u > g.weiche[f.j]) an(v + u / PX, t => kl(t, leicht(.34, .45)));
        bogen(v * PX + g.ring.bogen[1][0], v * PX + g.ring.bogen[1][1], .9);
      }
      f.marken = m.sort((a, b) => a.s - b.s);
    }
    lesen(f, t) { if (f.ziel >= 0 && this.weiche[f.ziel] === 0) { this.weiche[f.ziel] = 1; G.weiche(this.k, t, .9); this.melde(t + .03, 'weiche', this.weiche.slice()); } }
    /* Vor jeder Weiche: Steht sie auf Abzweig, geht es hinein, egal wessen Nummer. Steht sie auf Rückfahrt, ist zu. */
    tor(f, i, t) {
      if (f.art !== 'buechse') return;
      if (f.ziel === i && this.weiche[i] === 0) this.lesen(f, t);
      if (this.weiche[i] === 1) { f.j = i; f.fehl = f.ziel !== i; f.total = this.g.hin[i].len / this.L.PX + AEMTER[i].tief; this.marken(f); }
      else if (this.weiche[i] === 2) { f.klemmt = i; f.frei = Infinity; G.klack(this.k, t, this.k.aus, .9); G.knall(this.k, t); this.klopfer = 0; this.melde(t, 'stau', f); }
    }
    klopfen(t) { if (this.stau && ++this.klopfer >= 3) for (const f of this.fahrten) if (f.klemmt === 'heim' || f.klemmt === 'brot') f.frei = t + .1; }

    schritt() {
      const t = this.t, k = this.k, { PX } = this.L, g = this.g, stau = this.stau;
      const an = this.fahrten.length > 0 || this.amt.length > 0 || this.klappe > .04 || t < this.nachlauf;
      this.n = klemme(this.n + (an ? (1.02 - this.n) / .4 : -(this.n + .02) / .8) * DT, 0, 1);
      this.o += (this.klappe - this.o) * DT / .016;
      const zu = this.halter || this.fahrten.some(f => f.s < f.lb), soll = 1200 * this.n ** 2 * (stau ? 1.52 : this.o > .03 ? 1 - this.o * (zu ? .28 : .74) : this.fahrten.length ? .76 : 1); this.p += (soll - this.p) * DT / (stau ? .3 : .09);
      if (this.halter && this.o > .5 && this.p > 470) this.einsaugen(this.halter, t);

      for (const f of [...this.fahrten]) {
        if (f.klemmt !== false) { f.v = 0; if (t >= (f.frei ?? Infinity)) { const i = f.klemmt; f.klemmt = false; f.frei = undefined; f.v = 1; if (typeof i === 'number') this.tor(f, i, t); G.klack(k, t, k.aus, .7); if (!this.stau) this.melde(t, 'frei', f); } }
        else {
          let vz = f.tempo * klemme(sqrt(this.p / 900), .25, 1.12); const rest = f.total - f.s;
          if (f.weg === 'heim' || f.j == null) if (rest < 1.7) vz = min(vz, 3.3 + rest * 3);                                          // Luftpolster vor dem Auslass
          f.v += (vz - f.v) * DT / (vz < f.v ? .07 : .25); f.s += f.v * DT;
          const u = this.strang(f);                                                                                                  // Auf ein steckendes Butterbrot aufgefahren
          for (const b of this.fahrten) if (b.klemmt === 'brot' && b !== f && (f.weg === 'heim' ? u > g.weiche[f.j] / PX : f.j == null) && u > b.s - b.lb && u < b.s + .5) { b.klemmt = false; b.frei = undefined; b.geschoben = true; b.v = f.v; b.tempo = 8.6; G.brot(k, t, k.aus, 1); this.melde(t, 'frei', b); }
        }
        while (f.marken.length && f.s >= f.marken[0].s && f.klemmt === false) f.marken.shift().fn(t);
        if (this.takt % 3 === 0) f.spur.push([t, f.s]);
        if (f.s >= f.total && f.klemmt === false) this.fertig(f, t);
      }
      const frei = !this.fahrten.length; if (frei === this.rot) { this.rot = !frei; this.melde(t, 'besetzt', !frei); }
      for (let i = 0; i < 4; i++) if (this.weiche[i] === 1 && !this.fahrten.some(f => f.weg === 'hin' && (f.ziel === i || f.j === i))) { this.weiche[i] = 0; G.weiche(k, t, .45); this.melde(t + .03, 'weiche', this.weiche.slice()); }
      const a = this.amt[0];
      if (a && t >= a.fertig && !this.fahrten.length && !(this.halter && this.o > .2)) {
        this.amt.shift(); this.weiche[a.j] = 2; this.melde(t, 'weiche', this.weiche.slice());
        const f = { ...a.f, weg: 'heim', j: a.j, s: 0, v: .5, klemmt: false, frei: undefined, leer: false, spur: [], tempo: 9 }; f.total = AEMTER[a.j].tief + g.heim[a.j].len / PX; f.stimme = fahrstimme(k, t, false); this.marken(f); this.fahrten.push(f); this.melde(t, 'heim', f);
      }
      if (this.takt++ % 2 === 0) this.klang(t + DT, stau);
      this.t += DT;
    }
    fertig(f, t) {
      const k = this.k; f.stimme.ende(t); this.fahrten.splice(this.fahrten.indexOf(f), 1); f.schluss = t;
      if (f.weg === 'hin' && f.j != null) { const weit = AEMTER[f.j].tief; G.amt(k, t + .06 + weit / SCHALL, f.j, weit); this.amt.push({ f, j: f.j, fertig: t + AEMTER[f.j].lesen }); this.melde(t, 'amt', f); }
      else {
        this.melde(t, 'aus', f); this.melde(t + FALL, 'korb', f); this.anwerfen(3.5); const u = t + FALL * .5;
        if (f.art === 'buechse') { k.stoss({ t: u, dauer: .06, freq: 700, bis: 260, q: 1.2, art: 'rosa', pegel: .5, an: .003 }); k.ton({ t: u, freq: 210, bis: 96, dauer: .08, pegel: .22, an: .003, ab: .06 }); G.korb(k, t + FALL, !f.leer); }
        else if (f.art === 'brot') G.brot(k, t + FALL, k.aus, .9); else G.papier(k, t + .05, .5, .8);
      }
    }
    klang(t, stau) {
      const k = this.k, { PX, ohr, W } = this.L;
      if (!this.motor && this.n > .01) this.motor = geblaesestimme(k, t);
      if (this.motor && (this.takt - 1) % 8 === 0) { this.motor.setze(t + .02, this.n, stau ? 1.13 : this.o > .1 ? .955 : this.fahrten.length ? .975 : 1, stau ? 1 : 0); if (this.n < .008) { this.motor.ende(t + .02); this.motor = null; } }
      if (!this.sog && this.o > .015 && this.p > 20) this.sog = sogstimme(k, t);
      if (this.sog) { this.sog.setze(t, klemme(this.o, 0, 1), this.p, this.halter || this.fahrten.some(f => f.s < f.lb)); if (this.o < .012) { this.sog.ende(t); this.sog = null; } }
      for (const f of this.fahrten) {
        const [x, y, tief] = this.ort(f), d = hypot((x - ohr[0]) / PX, (y - ohr[1]) / PX, .7), hinten = f.weg === 'heim' ? 99 : f.s < f.lb ? .02 + (f.lb - max(0, f.s)) * .11 : f.s - f.lb + .02, vorn = f.weg === 'heim' || f.j == null ? max(.02, f.total - f.s) : 99;
        f.stimme.setze(t, { v: f.v, L: min(hinten, vorn, 6), d, tief, pan: (x / W - .5) * 1.5, enge: f.klemmt !== false ? 1 : 0 });
      }
    }
    schluss(t) { this.motor?.ende(t); this.sog?.ende(t); for (const f of this.fahrten) f.stimme.ende(t); }
  }

  /* ---------- Was die Ämter antworten ---------- */
  const VORSCHLAEGE = ['Gibt es heute Linsensuppe?', 'Bitte um Gehaltserhöhung.', 'Wo ist die Akte Müller?', 'Ist noch Tee da?', 'Ich brauche eine Büroklammer.', 'Urlaub ab Montag?', 'Danke für gestern.', 'Hiermit beschwere ich mich.'];
  const THEMEN = [
    ['gehalt', /gehalt|lohn|geld|vorschuss|erhöhung|bezahl|spesen|prämie|rechnung|\bmark\b|euro/i], ['urlaub', /urlaub|ferien|feierabend|krank|verreis|freier tag/i],
    ['tee', /\btee\b|kaffee|kakao|trinke|durst|\bbier\b|wasser/i], ['essen', /suppe|linsen|essen|hunger|mittag|kuchen|wurst|\bbrot|butterbrot|schnitzel|nachtisch|pudding|kartoffel/i],
    ['akte', /akte|ordner|müller|archiv|unterlagen|vorgang|dokument|formular/i], ['material', /klammer|bleistift|stempel|papier|radiergummi|kugelschreiber|locher|tinte|schere/i],
    ['digital', /mail|internet|computer|handy|wlan|whatsapp|\bfax|online|passwort|\bki\b|\bchat|\bapp\b/i], ['beschwerde', /beschwer|zu laut|kalt|kaputt|schlecht|unverschämt|ärger|\bhaar\b|skandal|reicht/i],
    ['liebe', /liebe dich|verliebt|herz|kuss|küss|schatz|tanzen|heirat|rendezvous/i], ['dank', /dank/i], ['gruss', /hallo|guten (tag|morgen|abend)|\bmoin|servus|grüß|gruß|\bhi\b/i]
  ];
  const thema = s => (THEMEN.find(([, r]) => r.test(s)) || [s.includes('?') ? 'frage' : 'sonst'])[0];
  const ANTWORTEN = [
    { /* Registratur */
      gehalt: 'Ihr Wunsch ist abgelegt unter W. Dort liegen bereits elf von Ihnen.', akte: 'Die Akte Müller ist da. Müller fehlt seit Dienstag.', essen: 'Suppe führen wir nur als Vorgang. Er ist seit drei Jahren offen.',
      material: 'Büroklammern gibt es nur gegen Rückgabe einer Büroklammer.', urlaub: 'Urlaub steht zwischen Urkunde und Ursache. Da kommt man schlecht hin.', tee: 'Hier wird nicht getrunken. Der Fleck auf Akte 9 ist historisch.',
      dank: 'Ihr Dank hat die Nummer 318. Bitte bei Rückfragen angeben.', beschwerde: 'Beschwerden bitte dreifach. Die dritte bekommen Sie zurück.', liebe: 'Herzliches kommt unter Verschiedenes. Es ist unser dünnster Ordner.',
      digital: 'Dieses Wort kennen wir nicht. Es liegt jetzt unter X, da war noch Platz.', gruss: 'Guten Tag. Dieser Gruß ist zehn Jahre aufzubewahren.', frage: 'Die Antwort liegt im dritten Keller. Das Licht dort ist beantragt.', sonst: 'Gelesen, gelocht, abgeheftet. Worum ging es?',
      leer: 'Eine leere Büchse. Wir haben sie unter L abgelegt, aber dann fehlte sie Ihnen ja.', brot: 'Das Butterbrot ist gelocht und abgeheftet. Die Butter kam durch bis Seite zwölf.', nochmal: 'Zum zweiten Mal eingegangen. Zum zweiten Mal abgelegt.',
      fehl: x => `Das sollte ${x}. Wir haben vorsorglich eine Abschrift behalten.` },
    { /* Kasse */
      gehalt: 'Wir haben noch einmal nachgezählt. Es bleibt dabei.', akte: 'Müller schuldet uns 40 Pfennig. Wenn Sie die Akte finden, sagen Sie Bescheid.', essen: 'Suppe ist eine Auslage. Auslagen beantragen Sie bitte vor dem Löffeln.',
      material: 'Eine Büroklammer ist bewilligt. Bitte unterschreiben Sie hier, hier und auf der Klammer.', urlaub: 'Urlaub ist günstig, solange Sie nicht zurückkommen.', tee: 'Tee lief unter Repräsentation. Die Repräsentation ist gestrichen.',
      dank: 'Dank können wir nicht verbuchen. Haben Sie es passend?', beschwerde: 'Eine Beschwerde kostet 50 Pfennig. Eine Beschwerde über die 50 Pfennig kostet eine Mark.', liebe: 'Das ist freundlich, hat aber keinen Gegenwert.',
      digital: 'Zahlen Sie das bar?', gruss: 'Guten Tag zurück. Damit sind wir quitt.', frage: 'Fragen sind kostenlos. Antworten nicht.', sonst: 'Geprüft und für zu teuer befunden.',
      leer: 'Betrag dankend erhalten. Quittung liegt bei.', brot: 'Butterbrot eingezahlt. Nach Abzug der Gebühren bleibt Ihnen die Rinde.', nochmal: 'Doppelte Buchung. Wir antworten nur einmal.',
      fehl: x => `Das sollte ${x}. Wir haben es trotzdem gelesen und berechnet.` },
    { /* Kantine */
      gehalt: 'Mehr gibt es bei uns nur vom Kartoffelbrei.', akte: 'Müller war heute zweimal da. Beide Male Linsen.', essen: 'Linsensuppe gibt es bis eins. Danach heißt sie Eintopf.',
      material: 'Büroklammern haben wir keine mehr. Bitte kauen Sie heute gründlich.', urlaub: 'Fahren Sie ruhig. Ihre Suppe hält sich.', tee: 'Tee liegt bei. Das heiße Wasser ging nicht durchs Rohr.',
      dank: 'So etwas schreibt uns sonst keiner. Es hängt jetzt über dem Herd.', beschwerde: 'Das Haar war von uns. Der Knopf nicht.', liebe: 'Das ging an die ganze Küche. Drei haben zugesagt.',
      digital: 'Das steht heute nicht auf der Karte.', gruss: 'Mahlzeit.', frage: 'Ja. Außer freitags.', sonst: 'Verstanden. Mit Senf oder ohne?',
      leer: 'Für Nachschlag bitte den Teller schicken, nicht die Büchse.', brot: 'Eigene Speisen sind in der Kantine nicht gestattet. Es war aber gut.', nochmal: 'Ja, ja. Steht schon auf dem Herd.',
      fehl: x => `Das sollte ${x}. Wir reichen es weiter, sobald es trocken ist.` },
    { /* Direktion */
      gehalt: 'Der Herr Direktor hat gelacht. Das ist selten, wir danken Ihnen.', akte: 'Der Herr Direktor heißt Müller. Bitte legen Sie die Akte zurück.', essen: 'Der Herr Direktor isst auswärts. Er hatte die Linsen schon einmal.',
      material: 'Der Herr Direktor benutzt keine Büroklammern. Er hat Leute.', urlaub: 'Genehmigt für gestern.', tee: 'Der Tee ist für Besuch. Sie sind kein Besuch.',
      dank: 'Der Herr Direktor weiß nicht, wofür, nimmt es aber an.', beschwerde: 'Der Herr Direktor hat Ihre Beschwerde gehört. Das Rohr ist sehr laut.', liebe: 'Der Herr Direktor ist verheiratet. Das Vorzimmer nicht.',
      digital: 'So etwas wünscht der Herr Direktor nicht im Haus.', gruss: 'Der Herr Direktor grüßt nicht zurück. Das Vorzimmer schon.', frage: 'Darüber wird entschieden. Wer entscheidet, wird noch entschieden.', sonst: 'Der Herr Direktor hat Ihren Zettel gewendet. Hinten stand auch nichts.',
      leer: 'Der Herr Direktor dankt für Ihre klaren Worte.', brot: 'Der Herr Direktor lässt fragen, ob es davon noch eins mit Schinken gibt.', nochmal: 'Der Herr Direktor hat schon Ihre erste Nachricht nicht gelesen.',
      fehl: x => `Das sollte ${x}. Der Herr Direktor hat es persönlich genommen.` }
  ];
  const BEILAGEN = {                                                                 // [Amt, Thema]: was mit in der Büchse liegt
    '2tee': `<svg class="beilage" viewBox="0 0 92 60" aria-hidden="true"><path d="M20 14C34 2 52 4 60 16" fill="none" stroke="#a59b80" stroke-width="2"/><path d="M4 8h20v17H4z" fill="#c23b2c"/><path d="M4 22h20v3H4z" fill="#8f2a1f"/><path d="M50 20l8-6h14l8 6v34H50z" fill="#e4d9bd"/><path d="M54 32h22v18H54z" fill="#8a5a34"/><path d="M74 16l6 4v34h-6z" fill="#c9bc99"/></svg>`,
    '1brot': `<svg class="beilage" viewBox="0 0 92 60" aria-hidden="true"><path d="M8 48C4 14 40 6 58 10s30 18 24 40h-9c4-20-6-30-20-32S16 24 18 48z" fill="#8a5227"/><path d="M8 48C4 14 40 6 58 10l-2 4C36 12 12 22 13 48z" fill="#b87a40"/><path d="M26 46h4v3h-4zM40 40h3v3h-3zM54 47h4v3h-4z" fill="#b87a40"/></svg>`,
    '1leer': `<svg class="beilage" viewBox="0 0 92 60" aria-hidden="true"><path d="M6 4h80v50l-5-4-5 4-5-4-5 4-5-4-5 4-5-4-5 4-5-4-5 4-5-4-5 4-5-4-5 4-5-4-5 4z" fill="#e9e0c4"/><path d="M12 10h40v3H12zM12 17h30v3H12z" fill="#8c8369"/><text x="80" y="40" text-anchor="end" font-size="18" font-weight="750" fill="#26221d">0,00</text></svg>`,
    '1material': `<svg class="beilage" viewBox="0 0 92 60" aria-hidden="true"><path d="M30 18h34a11 11 0 0 1 0 24H22a16 16 0 0 1 0-32h42" fill="none" stroke="#7d868e" stroke-width="4" stroke-linecap="round"/><path d="M30 16h34" stroke="#cfd5da" stroke-width="1.5"/></svg>`
  };

  /* ---------- Zeichnung ---------- */
  const F = { H: '#f7df9b', G: '#d5a849', M: '#b88a35', S: '#96692a', T: '#6f4a18', eisen: '#2b303a', eisenL: '#4d5563', eisenT: '#1a1d24', email: '#f6efdc', emailS: '#dcd1b3', tinte: '#1f2430', filz: '#a33c2e', filzL: '#c4594a', filzT: '#7a2a20', alu: '#c5cbd1', aluL: '#eff2f4', aluS: '#98a1aa', papier: '#f8f2df', papierS: '#e2d7b8', holz: '#9c6539', holzL: '#c08a55', holzS: '#7b4a26', holzT: '#5e371b' };
  const n1 = x => (+x).toFixed(1);

  /* Messingrohr zwischen s0 und s1. licht = +1: beleuchtete Seite liegt links in Fahrtrichtung */
  const rohr = (b, s0, s1, D, licht) => {
    const st = (o, w, f) => `<path d="${b.pfad(s0, s1, o * licht * D)}" fill="none" stroke="${f}" stroke-width="${n1(w * D)}"/>`;
    return st(0, 1, F.G) + st(-.31, .38, F.M) + st(-.41, .18, F.S) + st(.29, .1, F.H);
  };
  const quer = (b, s) => { const [x, y, dx, dy] = b.punkt(s); return `translate(${n1(x)} ${n1(y)}) rotate(${Math.round(Math.atan2(dy, dx) * 180 / PI)})`; };
  /* Muffe: Ring quer zum Rohr. In eigener Lage gezeichnet, Licht je nach Richtung */
  const muffe = (b, s, D, l = 9, licht = 1) => { const h = D / 2 + 4; return `<g transform="${quer(b, s)}"><rect x="${-l / 2}" y="${-h}" width="${l}" height="${2 * h}" rx="2" fill="${F.G}"/><rect x="${-l / 2}" y="${licht > 0 ? h * .3 : -h}" width="${l}" height="${h * .7}" rx="2" fill="${F.S}"/><rect x="${-l / 2}" y="${licht > 0 ? -h + 1 : h - 4}" width="${l}" height="3" fill="${F.H}"/><rect x="${l / 2 - 2}" y="${-h}" width="2" height="${2 * h}" fill="${F.T}" opacity=".55"/></g>`; };

  /* Büchse liegend, Kopf rechts, Mitte im Ursprung, 180 lang, 36 hoch. kurz = ohne Ziffern, für die Schaugläser */
  const buechsenkoerper = (i, kurz) => {
    const walze = (x, w, h, a, l, s, r = 2) => `<rect x="${x}" y="${-h / 2}" width="${w}" height="${h}" rx="${r}" fill="${a}"/><rect x="${x}" y="${n1(h * .16)}" width="${w}" height="${n1(h * .34)}" rx="${r}" fill="${s}"/><rect x="${x + 1}" y="${n1(-h / 2 + 2.5)}" width="${w - 2}" height="3" fill="${l}"/>`;
    return walze(-90, 14, 26, F.G, F.H, F.S, 4) + walze(-78, 156, 30, F.alu, F.aluL, F.aluS)
      + `<rect x="-58" y="-9" width="50" height="17" rx="4" fill="#20242d"/><g class="inhalt" data-b="${i}"></g><path d="M-54-6h30l-4 4h-26z" fill="#fff" opacity=".22"/>`
      + walze(-78, 15, 36, F.filz, F.filzL, F.filzT, 3) + `<path d="M-74-18v36M-70-18v36M-66-18v36" stroke="${F.filzT}" stroke-width="1" opacity=".5"/>`
      + walze(66, 14, 36, F.filz, F.filzL, F.filzT, 3) + `<path d="M70-18v36M74-18v36" stroke="${F.filzT}" stroke-width="1" opacity=".5"/>`
      + `<path d="M80-13h4q8 3 8 13t-8 13h-4z" fill="#7a5230"/><path d="M80 4h11q-2 7-7 9h-4z" fill="#543619"/><path d="M80-11h4q3 1 5 5h-9z" fill="#a3744a"/>`
      + (kurz ? walze(-3, 67, 34, F.G, F.H, F.S) + '<path d="M2-12h24v24H2zM35-12h24v24H35z" fill="#f6efdc"/>' : '');
  };
  const INHALT = { zettel: '<path d="M-54-7h42v13h-42z" fill="#f8f2df"/><path d="M-54 2h42v4h-42z" fill="#d8ccac"/><path d="M-50-3h20M-50 1h13" stroke="#5a6386" stroke-width="1.5"/>', antwort: '<path d="M-54-7h42v13h-42z" fill="#f8f2df"/><path d="M-54 2h42v4h-42z" fill="#d8ccac"/><path d="M-36-7h7v13h-7z" fill="#c23b2c"/>', brot: '<path d="M-54-6h42v12h-42z" fill="#a86a35"/><path d="M-54-2h42v4h-42z" fill="#f2cf5b"/><path d="M-54 2h42v1.500h-42z" fill="#e9e0c4"/>' };
  const ring = (n, x) => `<g class="teil ring" data-n="${n}" tabindex="0" role="spinbutton" aria-valuemin="0" aria-valuemax="9"><rect x="${x}" y="-17.500" width="32" height="35" rx="3" fill="${F.G}"/><g clip-path="url(#rohrpost-ring${n})"><rect x="${x + 3}" y="-17.500" width="26" height="35" fill="${F.email}"/><g class="ziffern"><text></text><text></text><text></text></g><path d="M${x + 3} -17.500h26v5h-26z" fill="#fff" opacity=".6"/><path d="M${x + 3} 10h26v8h-26z" fill="#b9ab84" opacity=".75"/></g><path d="M${x} 10h3v7.500h-3zM${x + 29} 10h3v7.500h-3z" fill="${F.S}"/><path d="M${x}-14.500h3v4h-3zM${x + 29}-14.500h3v4h-3z" fill="${F.H}"/><rect class="hit" data-n="${n}" fill="transparent"/><rect class="fokus" x="${x - 2}" y="-22" width="36" height="44" rx="5" fill="none" stroke="#fff" stroke-width="3"/></g>`;
  const buechse = (i, L) => {
    const h = L === SCHMAL ? 54 : 46;
    return `<g class="huelle"><g class="b" data-i="${i}"><g class="teil buechse" tabindex="0" role="button"><rect x="-92" y="${-h / 2}" width="184" height="${h}" fill="transparent"/>${buechsenkoerper(i)}<rect class="fokus" x="-95" y="-23" width="190" height="46" rx="8" fill="none" stroke="#fff" stroke-width="3"/></g>${ring(0, -4)}${ring(1, 30)}</g></g>`;
  };

  const brotbild = (s = 1) => `<g transform="scale(${s})"><path d="M-35-9l9-15q3-4 8-4h38q5 0 7 4l8 15v13q0 4-5 4h-60q-5 0-5-4z" fill="#6b3e1f"/><path d="M-32-9l8-13q2-3 6-3h37q3 0 5 3l7 13z" fill="#c99a63"/><path d="M-32-9l8-13q2-3 6-3h14l-9 16z" fill="#dcb17c"/><path d="M-20-19h4l-1 2h-4zM-6-14h5l-1 2.500h-5zM8-21h4l1 2h-4zM18-14h5l1 2.500h-5zM-24-13h3l-1 2h-3zM3-11h3v1.500h-3z" fill="#a97842"/><path d="M-35-9h70v5h-70z" fill="#8a5227"/><path d="M-36-4h72v3.500q-4 4-9 1-6 4-12 .5-8 4-15 0-7 4-13 0-8 4-14 0-6 2-9-1.500z" fill="#f6d35a"/><path d="M-34 1.500h68v2.500q0 4-5 4h-58q-5 0-5-4z" fill="#7a4622"/><path d="M12-4h24v3.500q-4 4-9 1-6 4-12 .5h-3z" fill="#d9ae3c"/><path d="M14 2.500h20v1.500q0 4-5 4h-15zM14-9h21v5h-21z" fill="#5e3518" opacity=".55"/></g>`;
  const teller = L => { const { x, y } = L.brot; return `<ellipse cx="${x + 5}" cy="${y + 10}" rx="44" ry="7" fill="#000" opacity=".22"/><ellipse cx="${x}" cy="${y + 5}" rx="44" ry="8" fill="#d5dade"/><ellipse cx="${x}" cy="${y + 3}" rx="44" ry="7.500" fill="#f3f5f6"/><ellipse cx="${x}" cy="${y + 4}" rx="31" ry="4.500" fill="#d5dade"/>`; };

  function trichter(x, y, D, unten) {                                                 // Mündung: Trichter mit Wulst, y = Unterkante
    const a = D / 2 + 1, b = D / 2 + 9; return `<path d="M${x - a} ${y - 26}h${2 * a}L${x + b} ${y - 5}v5H${x - b}v-5z" fill="${F.G}"/><path d="M${x + a * .3} ${y - 26}h${a * .7}L${x + b} ${y - 5}v5h${-b * .72}z" fill="${F.S}"/><path d="M${x - a + 2} ${y - 25}h4l-8 20h-4z" fill="${F.H}"/><rect x="${x - b - 2}" y="${y - 6}" width="${2 * b + 4}" height="7" rx="3" fill="${F.M}"/><rect x="${x - b - 1}" y="${y - 6}" width="${b + 6}" height="2.500" rx="1.200" fill="${F.H}"/><rect x="${x - a - 3}" y="${y - 31}" width="${2 * a + 6}" height="7" rx="2" fill="${F.M}"/><rect x="${x - a - 2}" y="${y - 31}" width="${a + 4}" height="2.500" fill="${F.H}"/>${unten ? `<rect x="${x - b - 2}" y="${y}" width="${2 * b + 4}" height="3" rx="1.500" fill="${F.T}"/>` : ''}`;
  }
  const glasrahmen = (g, s0, s1, D, i, l) => {
    const w = s1 - s0, m = (s0 + s1) / 2;
    return { hinten: `<g transform="${quer(g.ring, m)}"><rect x="${-w / 2 - 2}" y="${-D / 2}" width="${w + 4}" height="${D}" fill="#2c5890"/><rect x="${-w / 2 - 2}" y="${-D / 2}" width="${w + 4}" height="${D * .34}" fill="#4a7ab4"/><rect x="${-w / 2 - 2}" y="${D * .26}" width="${w + 4}" height="${D * .24}" fill="#1d4274"/><g clip-path="url(#rohrpost-glas${i})"><g class="durch" data-g="${i}">${[0, 1].map(j => `<g class="kopie" data-i="${j}" visibility="hidden">${buechsenkoerper(j, true)}</g>`).join('')}<g class="kopie" data-i="brot" visibility="hidden">${brotbild(.62)}</g><g class="kopie" data-i="zettel" visibility="hidden"><path d="M-14-8l24 4 5 11-25-4z" fill="#f8f2df"/></g></g></g></g>`,
      vorn: `<g transform="${quer(g.ring, m)}"><g class="schmiere" data-g="${i}" visibility="hidden"><path d="M${-w / 2} ${-D * .1}q${w * .3} ${-D * .3} ${w * .6} 0t${w * .4} ${D * .12}v${D * .2}q${-w * .3} ${D * .16} ${-w * .5} 0t${-w * .5} 0z" fill="#f2d873" opacity=".95"/></g><rect x="${-w / 2}" y="${-D / 2 + 3}" width="${w}" height="${D * .16}" fill="#eef6ff" opacity=".72"/><rect x="${-w / 2}" y="${D * .3}" width="${w}" height="${D * .1}" fill="#a9cbf5" opacity=".4"/></g>` + (l ? muffe(g.ring, s0 - 3, D, 9, i === l.r ? -1 : 1) + muffe(g.ring, s1 + 3, D, 9, i === l.r ? -1 : 1) : '') };
  };

  function wand(L) {
    const g = geometrie(L), { D, sx, rx, y, xs, br, fl } = L, r = g.ring, B = L === BREIT, e = r.bogen[1][1], glas = g.glas.map(([a, b], i) => glasrahmen(g, a, b, D, i, D > 30 || i === 0 || i === 4 ? { r: g.glas.length - 1 } : null));
    let s = `<g transform="translate(${B ? 9 : 5} ${B ? 11 : 7})" opacity=".24">${`<path d="${r.pfad(0, r.len)}" fill="none" stroke="#000" stroke-width="${D}"/>`}${xs.map(x => `<path d="M${x} ${y}V${fl}" stroke="#000" stroke-width="${D}"/><circle cx="${x}" cy="${y}" r="${br}"/><circle cx="${x}" cy="${fl}" r="${D * .78}"/>`).join('')}</g>`;
    /* Wanddurchführungen und Abzweige */
    for (const x of xs) {
      const R = D * .78; s += `<circle cx="${x}" cy="${fl}" r="${R}" fill="${F.eisen}"/><path d="M${x - R} ${fl}a${R} ${R} 0 0 1 ${R * 1.7} ${-R * .71}a${R + 3} ${R + 3} 0 0 0 ${-R * 1.55} ${R * .9}z" fill="${F.eisenL}"/>`;
      for (const [a, b] of [[-.72, -.3], [.72, -.3], [-.62, .48], [.62, .48]]) s += `<circle cx="${n1(x + a * R)}" cy="${n1(fl + b * R)}" r="${B ? 2.4 : 1.5}" fill="${F.alu}"/>`;
      const q = D / 2; s += `<path d="M${x - q} ${y}V${fl}a${q} ${q} 0 0 1 ${D} 0V${y}z" fill="${F.G}"/><path d="M${x + q * .24} ${y}V${fl - q * .9}a${q} ${q} 0 0 1 ${q * .76} ${q * .9}V${y}z" fill="${F.M}"/><path d="M${x + q * .62} ${y}V${fl - q * .6}a${q} ${q} 0 0 1 ${q * .38} ${q * .6}V${y}z" fill="${F.S}"/><path d="M${x - q * .68} ${y}V${fl}q0 ${-q * .5} ${q * .55} ${-q * .66}l0 3q${-q * .3} ${q * .2} ${-q * .3} ${q * .6}V${y}z" fill="${F.H}"/>`;
    }
    /* Strang mit Schaugläsern */
    s += glas.map(q => q.hinten).join('');
    const stuecke = []; let a = 0; for (const [u, v] of g.glas) { stuecke.push([a, u]); a = v; } stuecke.push([a, r.len]);
    for (const [u, v] of stuecke) { if (u < e && v > e) s += rohr(r, u, e, D, 1) + rohr(r, e, v, D, -1); else s += rohr(r, u, v, D, u >= e ? -1 : 1); }
    s += muffe(r, r.bogen[0][0], D) + muffe(r, r.bogen[0][1], D) + muffe(r, r.bogen[1][0], D) + muffe(r, e, D, 9, -1) + glas.map(q => q.vorn).join('');
    /* Weichen: Gussgehäuse mit Zeiger */
    s += xs.map((x, i) => `<g><circle cx="${x}" cy="${y}" r="${br}" fill="${F.eisen}"/><path d="M${x - br} ${y}a${br} ${br} 0 0 1 ${br * 1.72} ${-br * .7}a${br} ${br} 0 0 0 ${-br * 1.5} ${br * .82}z" fill="${F.eisenL}"/><circle cx="${x}" cy="${y}" r="${br * .7}" fill="${F.S}"/><circle cx="${x}" cy="${y}" r="${br * .62}" fill="${F.email}"/><path d="M${x + br * .44} ${y - br * .44}a${br * .62} ${br * .62} 0 0 1 ${-br * .88} ${br * .88}a${br * .8} ${br * .8} 0 0 0 ${br * .88} ${-br * .88}z" fill="${F.emailS}"/><g class="zeiger" data-i="${i}" transform="rotate(0 ${x} ${y})"><path d="M${x - br * .46} ${y - br * .1}h${br * .52}v${-br * .2}l${br * .42} ${br * .3}l${-br * .42} ${br * .3}v${-br * .2}h${-br * .52}z" fill="${F.tinte}"/></g></g>`).join('');
    /* Kontaktkasten: tastet die Ringe ab */
    if (B) s += `<rect x="${sx - 27}" y="204" width="54" height="34" rx="4" fill="${F.eisen}"/><path d="M${sx + 14} 204h9q4 0 4 4v26q0 4-4 4h-9z" fill="${F.eisenT}"/><rect x="${sx - 26}" y="205" width="50" height="3" rx="1.500" fill="${F.eisenL}"/><rect x="${sx - 17}" y="213" width="34" height="16" rx="2" fill="#11141a"/>${[-10, 0, 10].map(d => `<path d="M${sx + d - 2.500} 213h5v9l-2.500 4-2.500-4z" fill="${F.G}"/>`).join('')}`;
    s += trichter(sx, L.mund, D, true) + trichter(rx, L.rmund, D);
    const hit = `<path d="${r.pfad(0, r.len)}" fill="none" stroke="transparent" stroke-width="${max(D, 44)}" pointer-events="stroke"/>`;
    return `<g class="teil leitung" tabindex="0" role="button" aria-label="Ans Rohr klopfen"><g class="rohre">${s}</g>${hit}<rect class="fokus" x="${sx - D / 2 - 8}" y="${fl - D}" width="${rx - sx + D + 16}" height="${y - fl + D * 1.6}" rx="10" fill="none" stroke="#fff" stroke-width="3"/></g>`;
  }
  const schilder = L => { const q = L.schild, B = L === BREIT; return AEMTER.map((a, i) => { const x = q.xs[i] - q.w / 2; return `<g class="teil schild" data-i="${i}" tabindex="0" role="button" aria-label="${a.name}, Nummer ${a.nr}. An der Büchse einstellen"><g class="tafel">${B ? `<path d="M${x + 14} ${L.y + 24}h4v${q.y - L.y - 20}h-4zM${x + q.w - 18} ${L.y + 24}h4v${q.y - L.y - 20}h-4z" fill="${F.eisenT}"/>` : ''}<rect x="${x + 4}" y="${q.y + 5}" width="${q.w}" height="${q.h}" rx="5" fill="#000" opacity=".22"/><rect x="${x}" y="${q.y}" width="${q.w}" height="${q.h}" rx="5" fill="${F.emailS}"/><rect x="${x}" y="${q.y}" width="${q.w - 2.500}" height="${q.h - 3}" rx="5" fill="${F.email}"/><path d="M${x + 5} ${q.y}h${q.w - 12}v2h${-q.w + 10}v${q.h - 12}h-2v${-q.h + 14}q0-4 4-4z" fill="#fff"/><g fill="${F.tinte}" text-anchor="middle"><text x="${q.xs[i]}" y="${q.y + (B ? 19 : 18.5)}" font-size="${q.z}" font-weight="800" style="font-stretch:112%">${a.nr}</text><text x="${q.xs[i]}" y="${q.y + (B ? 35 : 34)}" font-size="${q.n}" font-weight="620" style="font-stretch:${q.stauch}%">${a.name}</text></g>${B ? `<circle cx="${x + 8}" cy="${q.y + q.h / 2 - 1}" r="2.200" fill="${F.S}"/><circle cx="${x + q.w - 10}" cy="${q.y + q.h / 2 - 1}" r="2.200" fill="${F.S}"/>` : ''}</g><rect class="fokus" x="${x - 4}" y="${q.y - 4}" width="${q.w + 8}" height="${q.h + 8}" rx="8" fill="none" stroke="#fff" stroke-width="3"/></g>`; }).join(''); };

  const REGELN = ['Zettel in die Büchse', 'Nummer einstellen', 'Büchse unter das Rohr', 'Klappe öffnen', 'Bei Rot nicht senden!', 'Klemmt es, ans Rohr klopfen'];
  function tafel(L) {
    const { mano: m, lampen: la, lampeR: lr, plakette: p, tafel: t } = L, B = L === BREIT; let s = '';
    if (t) s += `<rect x="${t.x + 8}" y="${t.y + 10}" width="${t.w}" height="${t.h}" rx="4" fill="#000" opacity=".22"/><rect x="${t.x}" y="${t.y}" width="${t.w}" height="${t.h}" rx="4" fill="#b9c1c7"/><rect x="${t.x}" y="${t.y}" width="${t.w - 5}" height="${t.h - 5}" rx="4" fill="#e6eaec"/><path d="M${t.x + 6} ${t.y}h${t.w - 16}v2.500H${t.x + 3}v${t.h - 14}h-2.500V${t.y + 6}z" fill="#fff"/>
      <path d="M${t.x + 100} ${t.y + 3}l26 34-8 40 30 50h9l-29-52 9-39-25-33zM${t.x + 232} ${t.y + 125}l-14-38 12-40-20-44h-7l20 45-12 39 13 38zM${t.x + 126} ${t.y + 38}l44 12 40-6v-4l-40 5-43-12z" fill="#cdd4d9"/>${[[8, 8], [t.w - 13, 8], [8, t.h - 13], [t.w - 13, t.h - 13]].map(([a, b]) => `<circle cx="${t.x + a}" cy="${t.y + b}" r="3.500" fill="${F.S}"/><circle cx="${t.x + a - .6}" cy="${t.y + b - .6}" r="2.600" fill="${F.G}"/>`).join('')}`;
    /* Unterdruckmesser */
    const w = v => (-128 + v / 2000 * 256) * PI / 180, an = (v, r) => `${n1(m.x + sin(w(v)) * r)} ${n1(m.y - cos(w(v)) * r)}`, r = m.r;
    s += `<circle cx="${m.x + 4}" cy="${m.y + 5}" r="${r}" fill="#000" opacity=".2"/><circle cx="${m.x}" cy="${m.y}" r="${r}" fill="${F.S}"/><circle cx="${m.x - 1}" cy="${m.y - 1}" r="${r - 1.5}" fill="${F.G}"/><path d="M${m.x - r * .93} ${m.y}a${r * .93} ${r * .93} 0 0 1 ${r * 1.58} ${-r * .66}a${r} ${r} 0 0 0 ${-r * 1.46} ${r * .74}z" fill="${F.H}"/><circle cx="${m.x}" cy="${m.y}" r="${r * .85}" fill="${F.T}"/><circle cx="${m.x}" cy="${m.y}" r="${r * .82}" fill="#f8f5ea"/>
      <path d="M${an(1600, r * .7)}A${r * .7} ${r * .7} 0 0 1 ${an(2000, r * .7)}L${an(2000, r * .58)}A${r * .58} ${r * .58} 0 0 0 ${an(1600, r * .58)}z" fill="#c23b2c"/><path d="${[0, 400, 800, 1200, 1600, 2000].map(v => `M${an(v, r * .74)}L${an(v, r * .56)}`).join('')}" stroke="${F.tinte}" stroke-width="${B ? 2 : 1.6}"/>${B ? `<path d="${[200, 600, 1000, 1400, 1800].map(v => `M${an(v, r * .74)}L${an(v, r * .64)}`).join('')}" stroke="${F.tinte}" stroke-width="1.200"/><text x="${m.x}" y="${m.y + 31}" font-size="12.600" font-weight="600" fill="${F.tinte}" text-anchor="middle" style="font-stretch:80%">mm WS</text>` : ''}
      <g class="nadel" transform="rotate(-128 ${m.x} ${m.y})"><path d="M${m.x - 2.200} ${m.y + r * .2}L${m.x - .8} ${m.y - r * .68}h1.600L${m.x + 2.200} ${m.y + r * .2}z" fill="${F.tinte}"/></g><circle cx="${m.x}" cy="${m.y}" r="${r * .11}" fill="${F.S}"/>`;
    for (const [i, name, c] of [[0, 'Besetzt', 'rot'], [1, 'Angekommen', 'gruen']]) { const q = la[i]; s += `<circle cx="${q.x + 1.500}" cy="${q.y + 2}" r="${lr + 3}" fill="#000" opacity=".2"/><circle cx="${q.x}" cy="${q.y}" r="${lr + 3}" fill="${F.S}"/><circle cx="${q.x - .7}" cy="${q.y - .7}" r="${lr + 1.800}" fill="${F.G}"/><circle class="lampe" data-c="${c}" cx="${q.x}" cy="${q.y}" r="${lr}" fill="${c === 'rot' ? '#5c1a14' : '#1c4a2c'}"/><path d="M${q.x - lr * .62} ${q.y - lr * .1}a${lr * .62} ${lr * .62} 0 0 1 ${lr * .6} ${-lr * .55}l0 ${lr * .24}a${lr * .4} ${lr * .4} 0 0 0 ${-lr * .36} ${lr * .32}z" fill="#fff" opacity=".6"/><text x="${q.x + lr + 7}" y="${q.y + 4.500}" font-size="${B ? 13.5 : 12}" font-weight="620" fill="${B ? F.tinte : '#fff'}" style="font-stretch:${B ? 88 : 80}%">${name}</text>`; }
    /* Dienstanweisung: der Pfeil steht beim nächsten Schritt */
    s += `<rect x="${p.x + 2}" y="${p.y + 3}" width="${p.w}" height="${p.h}" rx="3" fill="#000" opacity=".2"/><rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="3" fill="${F.S}"/><rect x="${p.x}" y="${p.y}" width="${p.w - 1.500}" height="${p.h - 1.500}" rx="3" fill="${F.G}"/><rect x="${p.x + 3}" y="${p.y + 3}" width="${p.w - 6}" height="${p.h - 6}" rx="1.500" fill="${F.email}"/>`;
    s += B ? REGELN.map((q, i) => `<text class="regel" data-i="${i}" x="${p.x + 22}" y="${n1(p.y + 18.5 + i * 16.2)}" font-size="${p.z}" font-weight="560" fill="${i > 3 ? '#a82c1f' : F.tinte}" style="font-stretch:90%">${i < 4 ? i + 1 + '  ' : ''}${q}</text>`).join('') + `<path class="pfeil" d="M${p.x + 9} ${p.y + 9}l8 5-8 5z" fill="#a82c1f"/>` : `<text class="regel eine" x="${p.x + p.w / 2}" y="${p.y + 18}" font-size="${p.z}" font-weight="620" fill="${F.tinte}" text-anchor="middle" style="font-stretch:92%"></text>`;
    return s;
  }
  function tisch(L) {
    const { tisch: t, W, H, boden, gestell: g, pad, sx, korb: k, S } = L, B = L === BREIT, l = B ? 22 : -2, r = W - l, e = B ? 16 : 8, l2 = l + e, r2 = r - e;
    let s = `<path d="M${l + 30} ${boden + 6}L${r} ${boden - 4}h${B ? 34 : 14}L${r - 10} ${H}H${l + 20}z" fill="#000" opacity=".22"/>`;
    s += `<path d="M${l2} ${t.h}H${r2}L${r} ${t.v}H${l}z" fill="${F.holz}"/><path d="M${l2} ${t.h}H${r2}l1.500 3H${l2 - 1.500}z" fill="${F.holzL}"/><path d="M${mix(l, r, .3)} ${t.h + 3}H${mix(l, r, .72)}L${mix(l, r, .6)} ${t.v}H${mix(l, r, .1)}z" fill="${F.holzL}" opacity=".32"/><path d="M${r2 - 60} ${t.h}H${r2}L${r} ${t.v}h-40z" fill="${F.holzS}" opacity=".6"/>
      <rect x="${l}" y="${t.v}" width="${r - l}" height="${B ? 13 : 9}" rx="2" fill="${F.holzL}"/><rect x="${l}" y="${t.v + 5}" width="${r - l}" height="${B ? 8 : 4}" fill="${F.holzS}"/><rect x="${l2 - 4}" y="${t.v + (B ? 13 : 9)}" width="${r2 - l2 + 8}" height="${H - t.v - (B ? 13 : 9)}" fill="${F.holz}"/><rect x="${l2 - 4}" y="${t.v + (B ? 13 : 9)}" width="${r2 - l2 + 8}" height="${B ? 7 : 4}" fill="${F.holzT}" opacity=".55"/><rect x="${r2 - 14}" y="${t.v + (B ? 13 : 9)}" width="18" height="${H - t.v - (B ? 13 : 9)}" fill="${F.holzS}"/>`;
    if (B) for (const x of [58, 274, 490]) s += `<rect x="${x}" y="534" width="192" height="48" rx="3" fill="${F.holzT}"/><rect x="${x + 2}" y="536" width="187" height="43" rx="2" fill="${F.holz}"/><rect x="${x + 2}" y="536" width="187" height="2.500" fill="${F.holzL}"/><rect x="${x + 2}" y="572" width="187" height="7" fill="${F.holzS}"/><rect x="${x + 66}" y="548" width="60" height="16" rx="2" fill="${F.S}"/><rect x="${x + 66}" y="548" width="58.500" height="14.500" rx="2" fill="${F.G}"/><rect x="${x + 70}" y="551" width="51" height="8.500" fill="${F.email}"/>`;
    else s += `<rect x="${W / 2 - 30}" y="${t.v + 13}" width="60" height="9" rx="2" fill="${F.S}"/><rect x="${W / 2 - 30}" y="${t.v + 13}" width="58" height="3" rx="1.500" fill="${F.G}"/>`;
    /* Filzteller unter dem Saugrohr */
    s += `<ellipse cx="${sx + 4}" cy="${pad + 9}" rx="${30 * S}" ry="${7 * S}" fill="#000" opacity=".22"/><ellipse cx="${sx}" cy="${pad + 6}" rx="${29 * S}" ry="${7 * S}" fill="${F.S}"/><ellipse cx="${sx}" cy="${pad + 3}" rx="${29 * S}" ry="${7 * S}" fill="${F.G}"/><ellipse cx="${sx}" cy="${pad + 2}" rx="${24 * S}" ry="${5 * S}" fill="${F.filz}"/>`;
    /* Ablage für zwei Büchsen */
    const b = g.ys[1] + 19 * S, u = B ? 484 : 334; for (const x of [g.x - 66 * S, g.x + 58 * S]) s += `<path d="M${x - 7} ${g.ys[0] - 24 * S}h14V${u}h-14z" fill="${F.holzS}"/><path d="M${x - 7} ${g.ys[0] - 24 * S}h3V${u}h-3z" fill="${F.holzL}"/><path d="M${x - 12} ${u}h24v5h-24z" fill="${F.holzT}"/>`;
    s += `<rect x="${g.x - 84 * S}" y="${b}" width="${168 * S}" height="7" rx="2" fill="${F.holzS}"/><rect x="${g.x - 84 * S}" y="${b}" width="${168 * S}" height="2.500" rx="1.200" fill="${F.holzL}"/>`;
    /* Korb, hintere Hälfte */
    s += `<path d="M${k.x - k.w / 2 + 10} ${k.b}h${k.w}l14 8H${k.x - k.w / 2 + 4}z" fill="#000" opacity=".22"/><path d="M${k.x - k.w / 2} ${k.y}h${k.w}l-7 ${k.b - k.y}h${-k.w + 14}z" fill="#101f3b" opacity=".45"/><path d="M${k.x - k.w / 2} ${k.y - 6}h${k.w}v3h${-k.w}z" fill="#7f8993"/>${[.2, .4, .6, .8].map(q => `<path d="M${n1(k.x - k.w / 2 + k.w * q)} ${k.y - 4}V${k.b - 4}" stroke="#6d7781" stroke-width="2"/>`).join('')}<path d="M${k.x - k.w / 2 + 6} ${k.b - 9}h${k.w - 12}l-1 8h${-k.w + 14}z" fill="${F.filz}"/><path d="M${k.x - k.w / 2 + 6} ${k.b - 9}h${k.w - 12}v2.500h${-k.w + 12}z" fill="${F.filzL}"/>`;
    return s;
  }
  const korbvorn = L => { const { x, y, w, b } = L.korb, l = x - w / 2, h = b - y; let s = ''; for (let i = 0; i <= 6; i++) { const u = i / 6; s += `<path d="M${n1(l + w * u)} ${y}L${n1(l + 7 + (w - 14) * u)} ${b}" stroke="#aeb7bf" stroke-width="${L === BREIT ? 2.6 : 2}"/>`; } for (const u of [.36, .7]) s += `<path d="M${n1(l + 7 * u)} ${n1(y + h * u)}h${n1(w - 14 * u)}" stroke="#aeb7bf" stroke-width="2"/>`; return s + `<rect x="${l - 3}" y="${y - 2}" width="${w + 6}" height="6" rx="3" fill="#8d97a1"/><rect x="${l - 3}" y="${y - 2}" width="${w + 5}" height="2.600" rx="1.300" fill="#e6eaed"/><rect x="${l + 4}" y="${b - 3}" width="${w - 8}" height="5" rx="2" fill="#7f8993"/>`; };
  function block(L) {
    const { x, y, w, h } = L.block, S = L === SCHMAL; return `<path d="M${x + 8} ${y + h}h${w - 4}l${S ? 8 : 12} 7H${x + 14}z" fill="#000" opacity=".22"/><rect x="${x + 2}" y="${y + 6}" width="${w}" height="${h - 2}" rx="2" fill="#c9bd9b"/><rect x="${x + 1}" y="${y + 4}" width="${w}" height="${h - 3}" rx="2" fill="${F.papierS}"/><rect x="${x}" y="${y + 2}" width="${w}" height="${h - 4}" rx="2" fill="${F.papier}"/>${[0, 1, 2].map(i => `<path d="M${x + 11} ${y + (S ? 47 : 53) + i * 22}h${w - 22}" stroke="#c7bd9f" stroke-width="1.200"/>`).join('')}
      <g class="teil ecke" tabindex="0" role="button" aria-label="Zettel in die Büchse stecken"><rect x="${x + w - 46}" y="${y + h - 46}" width="48" height="48" fill="transparent"/><path d="M${x + w} ${y + h - 30}v28h-28z" fill="#c9bd9b"/><path d="M${x + w} ${y + h - 30}q-22 0-20 8 4 8-8 20l0 0z" fill="#fffaf0"/><path d="M${x + w} ${y + h - 30}q-22 0-20 8l3 5z" fill="${F.papierS}"/><rect class="fokus" x="${x + w - 42}" y="${y + h - 42}" width="44" height="44" rx="6" fill="none" stroke="#fff" stroke-width="3"/></g>
      <g class="teil abriss" tabindex="0" role="button" aria-label="Zettel abreißen, nächster Vorschlag"><rect x="${x}" y="${y - (S ? 12 : 8)}" width="${w}" height="${S ? 44 : 36}" fill="transparent"/><rect x="${x - 2}" y="${y - 2}" width="${w + 4}" height="${S ? 24 : 27}" rx="2" fill="#1d2433"/><rect x="${x - 2}" y="${y - 2}" width="${w + 3}" height="3" rx="1.500" fill="#4d5668"/><text x="${x + 10}" y="${y + (S ? 15 : 17)}" font-size="${S ? 12.5 : 13.5}" font-weight="620" fill="#f6efdc" style="font-stretch:92%">Zettel</text><path d="M${x + w - 22} ${y + (S ? 6 : 8)}a7 7 0 1 1-6 3.600" fill="none" stroke="#f6efdc" stroke-width="2"/><path d="M${x + w - 24} ${y + (S ? 2 : 4)}l7 4-6 5z" fill="#f6efdc"/><rect class="fokus" x="${x - 4}" y="${y - 4}" width="${w + 8}" height="${S ? 28 : 31}" rx="5" fill="none" stroke="#fff" stroke-width="3"/></g>`;
  }
  const klappenbild = L => { const S = L.S, r = L.D / 2 + 8; return `<g class="teil klappe" tabindex="0" role="button" aria-label="Klappe am Saugrohr" aria-pressed="false"><g class="arm"><path class="stange" stroke="${F.eisenT}" stroke-width="5" stroke-linecap="round"/><path class="stange2" stroke="${F.eisenL}" stroke-width="1.600" stroke-linecap="round"/></g><g class="scheibe"><ellipse rx="${r}" ry="${r * .27}" cy="4" fill="${F.eisenT}"/><ellipse rx="${r}" ry="${r * .27}" fill="${F.eisen}"/><path d="M${-r} 0a${r} ${r * .27} 0 0 1 ${r * 1.8} ${-r * .12}a${r} ${r * .22} 0 0 0 ${-r * 1.7} ${r * .16}z" fill="${F.eisenL}"/></g><g class="knauf"><circle r="23" fill="transparent"/><circle cx="1.500" cy="2.500" r="${10.500 * (S + 1) / 2}" fill="#000" opacity=".25"/><circle r="${10.500 * (S + 1) / 2}" fill="#8f2a1f"/><circle cx="-1" cy="-1" r="${9 * (S + 1) / 2}" fill="#c93f2e"/><path d="M-6-2a6.500 6.500 0 0 1 5-5l.5 2.500a4 4 0 0 0-3 3z" fill="#f4a596"/><circle class="fokus" r="17" fill="none" stroke="#fff" stroke-width="3"/></g><circle class="zapfen" r="5.500" fill="${F.S}"/><circle class="zapfen" r="3.500" fill="${F.G}"/></g>`; };

  const MINI = `<svg viewBox="0 0 240 200" aria-hidden="true"><path d="M30 200l10-8h190l6 8z" fill="#000" opacity=".22"/>
    <path d="M42 122V74a34 34 0 0 1 34-34h88a34 34 0 0 1 34 34v44" fill="none" stroke="#a87a2c" stroke-width="22"/><path d="M42 122V74a34 34 0 0 1 34-34h88a34 34 0 0 1 34 34v44" fill="none" stroke="#7c5519" stroke-width="22" stroke-dasharray="0 74 52 400" opacity="0"/><path d="M39 122V74a37 37 0 0 1 37-37h88a37 37 0 0 1 26 11" fill="none" stroke="#d9ac4c" stroke-width="13"/><path d="M194 80v38" stroke="#d9ac4c" stroke-width="13"/><path d="M36 122V74a40 40 0 0 1 40-40h88" fill="none" stroke="#fae7ae" stroke-width="3.500"/><path d="M190 80v38" stroke="#fae7ae" stroke-width="3.500"/>
    <path d="M94 29h52v22H94z" fill="#3a689f"/><path d="M100 32h46v16h-46z" fill="#c5cbd1"/><path d="M108 31h20v18h-20z" fill="#f6efdc"/><path d="M134 29h8v22h-8z" fill="#b8402f"/><path d="M94 31h52v4H94z" fill="#fff" opacity=".45"/><path d="M88 26h7v28h-7zM145 26h7v28h-7zM28 72h28v7H28zM184 74h28v7h-28z" fill="#8f6424"/><path d="M88 26h7v4h-7zM145 26h7v4h-7z" fill="#fae7ae"/>
    <path d="M30 118h24l7 13H23z" fill="#c4943c"/><path d="M44 118h10l7 13H48z" fill="#96692a"/><path d="M186 114h24l7 13h-38z" fill="#c4943c"/><path d="M200 114h10l7 13h-13z" fill="#96692a"/>
    <path d="M76 74h88v60H76z" fill="#a9b2b9"/><path d="M76 74h85v57H76z" fill="#eef1f2"/><circle cx="105" cy="103" r="22" fill="#8f6424"/><circle cx="104" cy="102" r="20" fill="#d9ac4c"/><circle cx="105" cy="103" r="16" fill="#fbf8ee"/><path d="M103 107l12-16 3 2-11 16z" fill="#c23b2c"/><circle cx="143" cy="92" r="8" fill="#c23b2c"/><circle cx="143" cy="114" r="8" fill="#2f8a4c"/>
    <path d="M30 136h24v24H30z" fill="#c5cbd1"/><path d="M46 136h8v24h-8z" fill="#98a1aa"/><path d="M28 134h28v8H28zM28 154h28v7H28z" fill="#b8402f"/>
    <path d="M174 146l22-30 13 9-20 34z" fill="#c5cbd1"/><path d="M188 126l8-11 14 9-7 12z" fill="#b8402f"/><path d="M170 138h54l-6 26h-42z" fill="#5d6771" opacity=".55"/><path d="M172 139l5 24M184 139l3 24M197 139v24M210 139l-3 24M222 139l-5 24M172 150h50" stroke="#eef1f2" stroke-width="2.500"/><path d="M168 135h58v5h-58z" fill="#7f8993"/>
    <path d="M18 160h204l6 12H12z" fill="#b97f4a"/><path d="M12 172h216v28H12z" fill="#8a5630"/><path d="M12 172h216v5H12z" fill="#5e371b"/><path d="M214 177h14v23h-14z" fill="#6d4021"/><path d="M106 183h28v9h-28z" fill="#d9ac4c"/></svg>`;

  /* ---------- Bedienung ---------- */
  function aufbau(buehne, k) {
    const ruhig = matchMedia('(prefers-reduced-motion:reduce)'), $ = (s, e = buehne) => e.querySelector(s), $$ = (s, e = buehne) => [...e.querySelectorAll(s)];
    const z = { b: [{ i: 0, r: [3, 5], inhalt: null, ort: 'gestell' }, { i: 1, r: [2, 7], inhalt: null, ort: 'gestell' }], halter: null, brot: { ort: 'teller', s: 1 }, vorschlag: 0, text: VORSCHLAEGE[0], letzte: null, schmiere: -1, stau: false, rot: false, gesehen: new Set() };
    const kl = { w: 0, soll: 0, griff: false, seit: 0 }, nadel = { v: 0, w: 0 }, zeiger = [0, 0, 0, 0], zeigerZiel = [0, 0, 0, 0];
    let L = null, E = {}, anlage = null, post = [], bilder = [], zuege = [], laeuft = false, stumm = false, warten = null;

    const ton = fn => { if (!stumm) fn(k.jetzt + .012); };
    const ansage = s => { if (E.ansage) E.ansage.textContent = s; };
    const nummer = b => ((round(b.r[0]) % 10 + 10) % 10) * 10 + (round(b.r[1]) % 10 + 10) % 10, zwei = n => String(n).padStart(2, '0');
    const amtVon = b => { const n = nummer(b); return n === 13 ? 0 : AEMTER.findIndex(a => a.nr === n); };

    /* Zeichnen und Platz nehmen */
    const heim = (b, ort) => {
      if (ort === 'halter') return [L.sx, L.halterY, -90];
      if (ort === 'korb') return [L.korb.x + (b.i ? 13 : -13) * L.S, L.korb.b - 12 - 88 * L.S, b.i ? -96 : -84];
      return [L.gestell.x, L.gestell.ys[b.i], 0];
    };
    const stell = b => b.el?.setAttribute('transform', `translate(${n1(b.x)} ${n1(b.y)}) rotate(${n1(b.w)}) scale(${L.S * (b.gross || 1)})`);
    const zeige = (b, an) => b.el?.setAttribute('visibility', an ? 'visible' : 'hidden');
    const huelle = (b, art) => { const h = b.el?.parentNode; if (art) h.setAttribute('clip-path', `url(#rohrpost-${art})`); else h?.removeAttribute('clip-path'); };
    function ziffern(b) {
      b.ringe.forEach((g, n) => {
        const v = b.r[n], m = round(v), f = v - m; $$('.ziffern text', g).forEach((t, j) => { t.textContent = ((m + j - 1) % 10 + 10) % 10; t.setAttribute('x', n ? 46 : 12); t.setAttribute('y', n1((j - 1 - f) * 26 + 8)); });
        g.setAttribute('aria-valuenow', (m % 10 + 10) % 10);
      });
    }
    function beschrifte(b) {
      const was = b.inhalt ? { zettel: 'mit Zettel', brot: 'mit Butterbrot', antwort: 'mit Antwort' }[b.inhalt.art] : 'leer', tun = b.ort === 'korb' ? 'Öffnen' : b.ort === 'halter' ? 'Zurück ins Gestell' : b.ort === 'gestell' ? 'Unter das Saugrohr stellen' : 'Unterwegs im Rohr';
      b.koerper.setAttribute('aria-label', `Büchse ${b.i + 1}, ${was}, Nummer ${zwei(nummer(b))}. ${tun}`);
      $$(`.inhalt[data-b="${b.i}"]`).forEach(g => { g.innerHTML = b.inhalt ? INHALT[b.inhalt.art] : ''; }); schritt();
    }
    /* Der Pfeil auf der Dienstanweisung */
    function schritt() {
      if (!L || !E.ansage) return;
      const da = z.b.filter(b => b.ort === 'gestell'), voll = da.find(b => b.inhalt), korb = z.b.some(b => b.ort === 'korb'), hb = z.halter;
      const i = z.stau ? 5 : hb ? (z.rot ? 4 : hb.i !== undefined && hb.inhalt && amtVon(hb) < 0 ? 1 : 3) : z.rot ? -1 : korb ? -2 : voll ? (amtVon(voll) < 0 ? 1 : 2) : da.length ? 0 : -1;
      if (L === BREIT) { E.pfeil.setAttribute('visibility', i < 0 ? 'hidden' : 'visible'); if (i >= 0) E.pfeil.setAttribute('transform', `translate(0 ${n1(i * 16.2)})`); }
      else { E.regel.textContent = i === -2 ? 'Büchse im Korb antippen' : i < 0 ? 'Büchse ist unterwegs' : (i < 4 ? i + 1 + '. ' : '') + REGELN[i]; E.regel.setAttribute('fill', i > 3 ? '#a82c1f' : F.tinte); }
    }
    const lampen = () => { E.rot.setAttribute('fill', z.rot ? '#ff5636' : '#5c1a14'); E.gruen.setAttribute('fill', z.b.some(b => b.ort === 'korb') || z.brot.ort === 'korb' ? '#4fdc7c' : '#1c4a2c'); };
    const stellBrot = () => { const b = z.brot; E.brot.setAttribute('transform', `translate(${n1(b.x)} ${n1(b.y)}) scale(${n1(b.s * 100) / 100 * (L === SCHMAL ? .92 : 1)})`); E.brot.setAttribute('visibility', b.ort === 'buechse' || b.ort === 'rohr' || b.ort === 'weg' ? 'hidden' : 'visible'); };
    const brotHeim = ort => ort === 'halter' ? [L.sx, L.pad - 5] : ort === 'korb' ? [L.korb.x, L.korb.b - 16] : [L.brot.x, L.brot.y - 4];
    function zeigeKlappe() {
      const pin = L.sx - L.D / 2 - 11, y = L.mund + 5, a = kl.w * PI / 180, d1 = L.sx - pin, d2 = d1 + L.D / 2 + 25, ort = d => [n1(pin + d * cos(a)), n1(y + d * sin(a) * .32)], [kx, ky] = ort(d2), [sx, sy] = ort(d1);
      E.scheibe.setAttribute('transform', `translate(${sx} ${sy})`); E.knauf.setAttribute('transform', `translate(${kx} ${ky})`); E.stange.setAttribute('d', `M${pin} ${y + 3}L${kx} ${+ky + 2}`); E.stange2.setAttribute('d', `M${pin} ${y + 1.5}L${kx} ${ky}`);
      E.zapfen.forEach(q => q.setAttribute('transform', `translate(${pin} ${y + 1})`)); E.klappe.setAttribute('aria-pressed', kl.w > 20);
    }
    const oeffnung = () => glatt(kl.w / L.auf * 1.2);

    /* Bewegungen im Bild, unabhängig vom Rohr */
    function zug(wer, dauer, fn, ende) { zuege = zuege.filter(q => q.wer !== wer); zuege.push({ wer, dauer, fn, ende, u: 0 }); lauf(); }
    function gehe(b, ort, dauer = .4, danach) {
      const [x0, y0, w0] = [b.x, b.y, b.w], [x1, y1, w1] = heim(b, ort), hoch = min(34, hypot(x1 - x0, y1 - y0) * .16); b.ort = 'weg'; if (z.halter === b && ort !== 'halter') z.halter = null; huelle(b); zeige(b, true);
      zug(b, dauer, u => { const e = glatt(u); b.x = mix(x0, x1, e); b.y = mix(y0, y1, e) - sin(PI * u) * hoch; b.w = mix(w0, w1, e); b.gross = 1; stell(b); }, () => { b.ort = ort; ton(t => G.ablegen(k, t, ort === 'halter' ? .8 : 1)); beschrifte(b); lampen(); danach?.(); });
    }
    function brotGehe(ort, dauer = .35, danach) { const b = z.brot, [x0, y0, s0] = [b.x, b.y, b.s], [x1, y1] = brotHeim(ort); b.ort = 'flug'; zug(b, dauer, u => { const e = glatt(u); b.x = mix(x0, x1, e); b.y = mix(y0, y1, e) - sin(PI * u) * 18; b.s = mix(s0, ort === 'korb' ? .8 : 1, e); stellBrot(); }, () => { b.ort = ort; stellBrot(); lampen(); danach?.(); }); }

    /* Büchse füllen, stellen, öffnen */
    const aktive = () => (z.halter?.i !== undefined ? z.halter : null) || (z.letzte?.ort === 'gestell' ? z.letzte : null) || z.b.find(b => b.ort === 'gestell' && b.inhalt) || z.b.find(b => b.ort === 'gestell') || null;
    const zumFuellen = () => (z.halter?.i !== undefined && !z.halter.inhalt ? z.halter : null) || z.b.find(b => b.ort === 'gestell' && !b.inhalt) || aktive();
    function einlegen(b, inhalt) {
      if (b.inhalt?.art === 'brot' && inhalt.art !== 'brot') { z.brot.ort = 'teller'; [z.brot.x, z.brot.y] = brotHeim('teller'); stellBrot(); }
      b.inhalt = inhalt; z.letzte = b; ton(t => { if (inhalt.art === 'brot') G.brot(k, t, k.aus, .3); else G.papier(k, t, .22); G.deckel(k, t + .2); }); beschrifte(b); ansage(`${inhalt.art === 'brot' ? 'Butterbrot' : 'Zettel'} liegt in Büchse ${b.i + 1}.`);
    }
    function naechsterZettel(klang = true) { z.vorschlag = (z.vorschlag + 1) % VORSCHLAEGE.length; z.text = VORSCHLAEGE[z.vorschlag]; E.notiz.value = z.text; if (klang) ton(t => G.riss(k, t)); }
    function rolleZu(b, text, abreissen, danach) {                                    // Zettel rollt sich zusammen und fliegt in die Büchse
      const { x, y, w, h } = L.block, x0 = x + w * .55, y0 = y + h * .55; ton(t => { G.riss(k, t); G.papier(k, t + .14, .26, .8); });
      E.rolle.setAttribute('visibility', 'visible'); if (abreissen) naechsterZettel(false);
      zug('rolle', .46, u => { const e = glatt(u); E.rolle.setAttribute('transform', `translate(${n1(mix(x0, b.x, e))} ${n1(mix(y0, b.y, e) - sin(PI * u) * 30)}) rotate(${n1(mix(-18, b.w, e))}) scale(${n1(mix(130, 78, e) * L.S) / 100})`); }, () => { E.rolle.setAttribute('visibility', 'hidden'); einlegen(b, { art: 'zettel', text }); danach?.(); });
    }
    function zettelRein() { const s = E.notiz.value.trim(), b = zumFuellen(); if (!b) return ansage('Beide Büchsen sind unterwegs.'); if (!s) { E.notiz.focus(); return; } rolleZu(b, s, true); }
    function unterRohr(b) {
      if (z.halter && z.halter !== b) { if (z.halter.i !== undefined) gehe(z.halter, 'gestell'); else brotGehe('teller'); }
      gehe(b, 'halter', .38, () => { z.halter = b; schritt(); }); z.letzte = b; anlage.anwerfen(5);
    }
    function blattWeg() { if (!E.blatt.hidden) { E.blatt.hidden = true; ton(t => G.papier(k, t, .16, .7)); } }
    function oeffnen(b) {
      const q = b.inhalt; b.inhalt = null; ton(t => { G.deckel(k, t); if (q && q.art !== 'brot') G.papier(k, t + .12, .3); });
      if (q?.art === 'antwort') { zeigeBlatt(q); if (q.brot) { z.brot.ort = 'teller'; [z.brot.x, z.brot.y] = brotHeim('teller'); z.brot.s = .2; brotGehe('teller', .5); } }
      else if (q?.art === 'zettel') zeigeBlatt({ von: 'Stelle 17', nr: EIGEN, auf: nummer(b) === EIGEN ? 'Das war deine eigene Nummer. Dein Zettel lautet:' : `Keine Weiche kennt die ${zwei(nummer(b))}. Dein Zettel kommt zurück:`, text: q.text, eigen: true });
      else if (q?.art === 'brot') { [z.brot.x, z.brot.y] = [b.x, b.y - 40]; brotGehe('teller', .5); ansage('Das Butterbrot ist wieder da.'); }
      gehe(b, 'gestell', .45); z.letzte = b;
    }
    function zeigeBlatt(q) {
      const [a, b] = $$('.von span', E.blatt); a.textContent = q.von; b.textContent = q.eigen ? 'Zurück an Absender' : `${q.nr} an ${EIGEN}`; $('.auf', E.blatt).textContent = q.auf; const t = $('.antwort', E.blatt); t.textContent = q.text; t.classList.toggle('eigen', !!q.eigen);
      const f = $('.fuss', E.blatt); $('.beilage', f)?.remove(); if (q.beilage) f.insertAdjacentHTML('afterbegin', BEILAGEN[q.beilage]);
      E.blatt.hidden = false; E.blatt.classList.remove('auf-rollen'); void E.blatt.offsetWidth; E.blatt.classList.add('auf-rollen'); ansage(`${q.von} schreibt: ${q.text}`);
    }
    /* Das Amt antwortet auf Ziel und Nachricht */
    function antworte(b, f) {
      const j = f.j, q = b.inhalt, A = ANTWORTEN[j], n = nummer(b), wem = AEMTER[f.ziel]?.zur || `an Stelle ${zwei(n)}`; let text, beilage, auf;
      if (!q) { text = A.leer; auf = 'Auf Ihre leere Büchse'; beilage = j + 'leer'; }
      else if (q.art === 'brot') { text = A.brot; auf = 'Auf Ihr Butterbrot'; beilage = j + 'brot'; }
      else { const th = thema(q.text), m = j + q.text.toLowerCase(); text = z.gesehen.has(m) ? A.nochmal : A[th]; beilage = z.gesehen.has(m) ? '' : j + th; z.gesehen.add(m); auf = `Auf „${q.text}“`; }
      if (n === 13 && !f.fehl) { text = 'Zimmer 13 gibt es nicht, da ist eine Wand. Wir haben Ihre Büchse trotzdem kurz hingehalten.'; beilage = ''; }
      if (f.fehl) { text = A.fehl(wem); beilage = ''; }
      b.inhalt = { art: 'antwort', von: AEMTER[j].name, nr: AEMTER[j].nr, auf, text, beilage: BEILAGEN[beilage] ? beilage : null, brot: q?.art === 'brot' }; b.r = [1, 7]; ziffern(b); beschrifte(b);
    }
    function drehe(b, ziel, dauer = .5) { const von = b.r.map(v => ((v % 10) + 10) % 10), d = ziel.map((q, n) => { let e = q - von[n]; if (e > 5) e -= 10; if (e < -5) e += 10; return e; }); zug('dreh' + b.i, dauer, u => stelleRing(b, von.map((v, n) => v + d[n] * glatt(u))), () => { b.r = b.r.map(v => (round(v) % 10 + 10) % 10); ziffern(b); beschrifte(b); }); }
    function stelleRing(b, neu) { const alt = b.r; b.r = neu; neu.forEach((v, n) => { if (round(v) !== round(alt[n])) ton(t => G.raste(k, t, leicht(1, .2))); }); ziffern(b); }
    function schildTipp(i) {
      const b = aktive(), g = E.schilder[i]; ton(t => { k.stoss({ t, dauer: .006, freq: 2300, pegel: .12 }); k.koerper({ t, pegel: .1, moden: [[690 + i * 40, .5, .16], [1830, .3, .1]] }); });
      if (!ruhig.matches) zug('schild' + i, .7, u => g.setAttribute('transform', `rotate(${n1(sin(u * 20) * 2.4 * (1 - u))} ${L.schild.xs[i]} ${L.y})`), () => g.removeAttribute('transform'));
      if (!b) return ansage('Beide Büchsen sind unterwegs.'); z.letzte = b; drehe(b, [floor(AEMTER[i].nr / 10), AEMTER[i].nr % 10]); ansage(`${AEMTER[i].name}, Nummer ${AEMTER[i].nr}, ist an Büchse ${b.i + 1} eingestellt.`);
    }

    /* Meldungen der Anlage: kommen auf der Audio-Uhr und werden im Bild umgesetzt, wenn man sie hört */
    const melde = (t, name, f) => { post.push({ t, name, f }); post.sort((a, b) => a.t - b.t); };
    function geschieht(name, f) {
      const b = f?.art === 'buechse' ? z.b[f.b] : null;
      if (name === 'los') { bilder.push(f); z.halter = null; if (b) { b.ort = 'rohr'; huelle(b, 'saug'); beschrifte(b); } else if (f.art === 'brot') { z.brot.ort = 'rohr'; stellBrot(); } schritt(); }
      if (name === 'verschluckt') { if (!kl.griff) kl.soll = 0; }
      if (name === 'weiche') f.forEach((v, i) => { zeigerZiel[i] = [0, -90, 45][v]; });
      if (name === 'besetzt') { z.rot = f; lampen(); schritt(); }
      if (name === 'amt') { b.ort = 'fern'; antworte(b, f); }
      if (name === 'heim') bilder.push(f);
      if (name === 'aus') {
        if (b) { b.ort = 'fall'; const [x1, y1, w1] = heim(b, 'korb'), y0 = L.rmund - 90 * L.S; huelle(b, 'fang'); zeige(b, true); zug(b, FALL, u => { b.x = mix(L.rx, x1, u * u); b.y = mix(y0, y1, .4 * u + .6 * u * u); b.w = mix(-90, w1, u * u); stell(b); }, () => { huelle(b); let v = 6; zug(b, .3, u => { b.y = y1 - abs(sin(u * PI * 2)) * v * (1 - u); stell(b); }); }); }
        else if (f.art === 'brot') { z.brot.x = L.rx; z.brot.y = L.rmund; z.brot.s = .6; brotGehe('korb', FALL); }
        else { E.rolle.setAttribute('visibility', 'visible'); zug('rolle', .9, u => E.rolle.setAttribute('transform', `translate(${n1(L.rx + sin(u * 9) * 16)} ${n1(mix(L.rmund, L.korb.b - 14, u))}) rotate(${n1(sin(u * 9) * 40)}) scale(${L.S})`), () => { E.rolle.setAttribute('visibility', 'hidden'); }); ansage('Der Zettel ist ohne Büchse einmal im Kreis geflattert.'); }
      }
      if (name === 'korb') { if (b) { b.ort = 'korb'; beschrifte(b); ansage(b.inhalt?.art === 'antwort' ? 'Eine Antwort liegt im Korb.' : 'Die Büchse ist zurück und liegt im Korb.'); } lampen(); schritt(); }
      if (name === 'stau') { z.stau = true; if (f.art === 'brot') z.schmiere = 0; ansage('Das Rohr klemmt. Klopf dagegen.'); schritt(); }
      if (name === 'frei') { z.stau = false; schritt(); schmiere(); }
      if (warten && warten.name === name) { const w = warten; warten = null; w.fn(); }
    }
    const schmiere = () => $$('.schmiere').forEach((g, i) => g.setAttribute('visibility', i === z.schmiere ? 'visible' : 'hidden'));

    /* Eine Schleife für alles, läuft nur, solange sich etwas bewegt */
    const stand = (f, t) => { const q = f.spur; if (!q.length || t < q[0][0]) return null; while (q.length > 2 && q[1][0] <= t) q.shift(); const [a, b] = q; return b ? mix(a[1], b[1], klemme((t - a[0]) / (b[0] - a[0]), 0, 1)) : a[1]; };
    function lauf() {
      if (laeuft) return; laeuft = true; anlage.t = max(anlage.t, k.jetzt + .006);
      k.bild((s, dd) => {
        const d = min(dd, .05), jetzt = k.jetzt, hoer = k.hoerzeit, vor = kl.w;
        if (!kl.griff) { const v = kl.soll > kl.w ? 520 : 900; kl.w = kl.soll > kl.w ? min(kl.soll, kl.w + v * d) : max(kl.soll, kl.w - v * d); if (vor > 0 && kl.w === 0) ton(t => G.klappeZu(k, t, .9)); if (kl.w > 0 && (kl.seit += d) > 8) kl.soll = 0; }
        if (kl.w !== vor || s === 0) zeigeKlappe();
        anlage.klappe = kl.w > 1 ? max(.02, oeffnung()) : 0;
        anlage.halter = !z.halter ? null : z.halter.i !== undefined ? (z.halter.ort === 'halter' ? { art: 'buechse', b: z.halter.i, ziel: amtVon(z.halter), leer: !z.halter.inhalt } : null) : { art: 'brot', ziel: -1 };
        if (anlage.t < jetzt + .004) anlage.t = jetzt + .004;
        while (anlage.t < jetzt + .045) { const vorher = anlage.halter; anlage.schritt(); if (vorher && !anlage.halter) z.halter = null; }
        while (post.length && post[0].t <= hoer) { const q = post.shift(); geschieht(q.name, q.f); }
        for (const q of [...zuege]) { q.u = min(1, q.u + d / q.dauer); q.fn(q.u); if (q.u >= 1 && zuege.includes(q)) { zuege.splice(zuege.indexOf(q), 1); q.ende?.(); } }

        const sichtbar = {}; let ruckel = 0;
        bilder = bilder.filter(f => {
          if (f.schluss && hoer > f.schluss) return false; const u = stand(f, hoer); if (u === null) return true;
          const b = f.art === 'buechse' ? z.b[f.b] : null, w = u - f.s + anlage.strang(f), g = geometrie(L), halb = f.lb * L.PX / 2;
          if (f.weg === 'hin' && b) { if (u < f.lb + .15) { b.x = L.sx; b.y = L.mund - u * L.PX + halb; b.w = -90; stell(b); } else zeige(b, false); }
          if (f.weg === 'hin' && f.art === 'brot' && u < f.lb) { z.brot.x = L.sx; }
          const grenze = f.j == null ? null : g.weiche[f.j] / 1; if (w > 0) ruckel = max(ruckel, f.klemmt !== false ? 0 : 1);
          g.glas.forEach(([a, c], i) => { if (grenze !== null && (f.weg === 'hin' ? a > grenze : a < grenze)) return; const o = w * L.PX - halb - (a + c) / 2; if (abs(o) < halb + (c - a) / 2 + 4) sichtbar[i + '-' + (b ? f.b : f.art)] = o + (f.klemmt !== false && !ruhig.matches ? (random() - .5) * 1.6 : 0); });
          return true;
        });
        for (const c of E.kopien) { const o = sichtbar[c.schluessel]; if (o === undefined) { if (c.an) { c.el.setAttribute('visibility', 'hidden'); c.an = false; } } else { c.el.setAttribute('transform', `translate(${n1(o)} 0) scale(${L.S})`); if (!c.an) { c.el.setAttribute('visibility', 'visible'); c.an = true; } } }
        z.stoss = (z.stoss || 0) * exp(-d * 9); const r = ruhig.matches ? 0 : ruckel * .55 + z.stoss; E.rohre.setAttribute('transform', r > .05 ? `translate(${n1((random() - .5) * r)} ${n1((random() - .5) * r * 1.6)})` : 'translate(0 0)');

        nadel.v += ((anlage.p - nadel.w) * 160 - nadel.v * 15) * d; nadel.w = klemme(nadel.w + nadel.v * d, 0, 2050); const zitter = z.stau && !ruhig.matches ? (random() - .5) * 40 : 0; E.nadel.setAttribute('transform', `rotate(${n1(-128 + (nadel.w + zitter) / 2000 * 256)} ${L.mano.x} ${L.mano.y})`);
        zeiger.forEach((v, i) => { if (v !== zeigerZiel[i]) { zeiger[i] = abs(v - zeigerZiel[i]) < 2 ? zeigerZiel[i] : v + (zeigerZiel[i] - v) * min(1, d * 26); E.zeiger[i].setAttribute('transform', `rotate(${n1(zeiger[i])} ${L.xs[i]} ${L.y})`); } });
        const weiter = anlage.aktiv || post.length || zuege.length || bilder.length || kl.w > 0 || kl.soll > 0 || nadel.w > 3 || z.stoss > .05 || zeiger.some((v, i) => v !== zeigerZiel[i]);
        if (!weiter) { laeuft = false; return false; }
      });
    }

    /* Ziehen, Tippen, Tasten: ein Muster für alle Teile */
    const punkt = e => { const m = E.vorn.getScreenCTM(); return [(e.clientX - m.e) / m.a, (e.clientY - m.f) / m.d]; };
    function ziehen(el, h) {
      let id = null, p0, weit = false, zuletzt = 0; const griff = { lassen() { id = null; } };
      el.addEventListener('pointerdown', e => { if (id !== null || e.button || (h.darf && !h.darf(e))) return; id = e.pointerId; try { el.setPointerCapture(id); } catch {} p0 = punkt(e); weit = false; h.start?.(p0); });
      el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const p = punkt(e); if (!weit && hypot(p[0] - p0[0], p[1] - p0[1]) > 5) { weit = true; h.los?.(p0); } if (weit) h.zug?.(p, p0); });
      const aus = ab => e => { if (e.pointerId !== id) return; id = null; zuletzt = performance.now(); if (weit) h.ende?.(punkt(e), ab); else if (ab) h.ab?.(); else h.tipp?.(punkt(e)); };
      el.addEventListener('pointerup', aus(false)); el.addEventListener('pointercancel', aus(true));
      el.addEventListener('click', e => { if (e.detail === 0 && performance.now() - zuletzt > 400) h.tipp?.(null); });
      if (h.taste !== false) el.addEventListener('keydown', e => { if (h.taste?.(e)) return e.preventDefault(); if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); h.tipp?.(null); } });
      return griff;
    }
    const knopf = (el, fn) => { el.addEventListener('click', e => fn(e.detail ? punkt(e) : null)); el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); fn(null); } }); };
    const sog = () => kl.w > L.auf * .5 && anlage.p > 250, amMund = ([x, y]) => abs(x - L.sx) < 34 && y > L.mund - 30 && y < L.mund + 46;
    const trifft = p => z.b.find(b => { if (b.ort !== 'gestell' && b.ort !== 'halter') return false; const a = b.w * PI / 180, dx = p[0] - b.x, dy = p[1] - b.y, l = dx * cos(a) + dy * sin(a), q = -dx * sin(a) + dy * cos(a); return abs(l) < 104 * L.S && abs(q) < 36; });
    const winken = p => { const t = p && trifft(p); for (const b of z.b) { const g = b === t ? 1.05 : 1; if ((b.gross || 1) !== g) { b.gross = g; stell(b); } } return t; };

    function bedienen() {
      for (const b of z.b) {
        let d = [0, 0], vorher; const griff = ziehen(b.koerper, {
          darf: () => ['gestell', 'halter', 'korb'].includes(b.ort), tipp() { if (b.ort === 'gestell') unterRohr(b); else if (b.ort === 'halter') gehe(b, 'gestell'); else if (b.ort === 'korb') oeffnen(b); },
          los(p) { vorher = b.ort; zuege = zuege.filter(q => q.wer !== b); d = [b.x - p[0], b.y - p[1]]; if (z.halter === b) z.halter = null; b.ort = 'hand'; b.el.parentNode.before(z.b[1 - b.i].el.parentNode); ton(t => G.ablegen(k, t, .35)); lauf(); schritt(); },
          zug(p) {
            b.x = p[0] + d[0]; b.y = p[1] + d[1]; const [hx, hy] = heim(b, 'halter'), nah = glatt(1.15 - hypot(b.x - hx, b.y - hy) / 210); b.w += (-90 * nah - b.w) * .35; stell(b);
            if (sog() && abs(b.x - hx) < 24 && abs(b.y - hy) < 46) { griff.lassen(); [b.x, b.y, b.w] = heim(b, 'halter'); stell(b); b.ort = 'halter'; z.halter = b; z.letzte = b; }
          },
          ende(p, ab) { const [hx, hy] = heim(b, 'halter'); if (!ab && hypot(b.x - hx, b.y - hy) < 92) unterRohr(b); else if (vorher === 'korb') oeffnen(b); else gehe(b, 'gestell', .3); }
        });
        b.ringe.forEach((g, n) => {
          const plus = s => { z.letzte = b; const v = b.r.slice(); v[n] = round(v[n]) + s; zug('ring' + b.i + n, .12, u => stelleRing(b, b.r.map((x, m) => m === n ? mix(v[n] - s, v[n], u) : x)), () => { b.r[n] = (v[n] % 10 + 10) % 10; ziffern(b); beschrifte(b); }); };
          let v0; ziehen(g, {
            darf: () => ['gestell', 'halter', 'korb'].includes(b.ort), tipp: () => { if (b.ort === 'korb') return oeffnen(b); plus(1); }, los() { v0 = b.r[n]; z.letzte = b; lauf(); },
            zug(p, p0) { const q = b.w < -45 ? p[0] - p0[0] : p[1] - p0[1]; const v = b.r.slice(); v[n] = v0 - q / (24 * L.S); stelleRing(b, v); },
            ende() { const von = b.r[n], zu = round(von); zug('ring' + b.i + n, .1, u => { b.r[n] = mix(von, zu, u); ziffern(b); }, () => { b.r[n] = (zu % 10 + 10) % 10; ziffern(b); beschrifte(b); }); },
            taste(e) { if (e.key === 'ArrowUp' || e.key === 'ArrowRight') plus(1); else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') plus(-1); else if (/^[0-9]$/.test(e.key)) { const v = b.r.map(x => (round(x) % 10 + 10) % 10); v[n] = +e.key; z.letzte = b; drehe(b, v, .3); } else return false; return true; }
          });
        });
      }
      const brot = ziehen(E.brot, {
        darf: () => ['teller', 'halter', 'korb'].includes(z.brot.ort),
        tipp() { const b = zumFuellen(); if (z.brot.ort !== 'teller') { if (z.halter === z.brot) z.halter = null; return brotGehe('teller'); } if (!b) return ansage('Beide Büchsen sind unterwegs.'); const q = z.brot, [x0, y0] = [q.x, q.y]; q.ort = 'flug'; zug(q, .36, u => { const e = glatt(u); q.x = mix(x0, b.x, e); q.y = mix(y0, b.y, e) - sin(PI * u) * 40; q.s = mix(1, .5, e); stellBrot(); }, () => { q.ort = 'buechse'; q.s = 1; stellBrot(); einlegen(b, { art: 'brot' }); }); },
        los() { zuege = zuege.filter(q => q.wer !== z.brot); if (z.halter === z.brot) z.halter = null; z.brot.ort = 'hand'; ton(t => G.brot(k, t, k.aus, .12)); lampen(); lauf(); },
        zug(p) { z.brot.x = p[0]; z.brot.y = p[1]; stellBrot(); winken(p); if (sog() && amMund(p)) { brot.lassen(); winken(null); anlage.einsaugen({ art: 'brot', ziel: -1 }, anlage.t); } },
        ende(p, ab) { const b = winken(p); winken(null); if (b && !ab) { z.brot.ort = 'buechse'; z.brot.s = 1; stellBrot(); einlegen(b, { art: 'brot' }); } else if (!ab && !z.halter && hypot(p[0] - L.sx, p[1] - L.halterY) < 110 * L.S) brotGehe('halter', .2, () => { z.halter = z.brot; anlage.anwerfen(5); schritt(); }); else brotGehe('teller'); },
        taste(e) { if (e.key !== 'ArrowLeft' || z.brot.ort !== 'teller' || z.halter) return false; brotGehe('halter', .4, () => { z.halter = z.brot; anlage.anwerfen(5); schritt(); }); return true; }
      });
      const zettelzug = griff => ({
        los() { E.notiz.blur(); ton(t => { G.riss(k, t); G.papier(k, t + .12, .2, .7); }); E.rolle.setAttribute('visibility', 'visible'); z.gezogen = E.notiz.value.trim(); lauf(); },
        zug(p) { E.rolle.setAttribute('transform', `translate(${n1(p[0])} ${n1(p[1])}) rotate(-16) scale(${L.S * 1.15})`); winken(p); if (sog() && amMund(p)) { griff().lassen(); winken(null); E.rolle.setAttribute('visibility', 'hidden'); anlage.einsaugen({ art: 'zettel', ziel: -1 }, anlage.t); } },
        ende(p, ab) { const b = winken(p); winken(null); E.rolle.setAttribute('visibility', 'hidden'); if (b && !ab && z.gezogen) { einlegen(b, { art: 'zettel', text: z.gezogen }); naechsterZettel(false); } else ton(t => G.papier(k, t, .14, .6)); }
      });
      const ecke = ziehen(E.ecke, { ...zettelzug(() => ecke), tipp: zettelRein });
      const blatt = ziehen(E.notiz, { ...zettelzug(() => blatt), darf: () => document.activeElement !== E.notiz, tipp() { E.notiz.focus(); }, taste: false });
      let maus = true; E.notiz.addEventListener('pointerdown', e => { maus = e.pointerType === 'mouse'; }); E.notiz.addEventListener('mousedown', e => { if (maus && document.activeElement !== E.notiz) e.preventDefault(); });      // Finger: das Handy öffnet seine Tastatur selbst
      E.notiz.addEventListener('input', () => { z.text = E.notiz.value = E.notiz.value.replace(/\n/g, ' '); ton(t => k.stoss({ t, dauer: .02, freq: leicht(3600, .2), q: 1.2, pegel: .035 })); });
      E.notiz.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); E.notiz.blur(); zettelRein(); } });
      knopf(E.abriss, () => naechsterZettel()); E.schilder.forEach((g, i) => knopf(g.closest('.schild'), () => schildTipp(i)));
      ziehen(E.klappe, {
        start() { kl.seit = 0; anlage.anwerfen(4); lauf(); }, los() { kl.griff = true; if (kl.w === 0) ton(t => G.klappeAuf(k, t)); },
        zug(p) { const pin = L.sx - L.D / 2 - 11; kl.w = klemme(Math.acos(klemme((p[0] - pin) / (L.D + 36), -1, 1)) * 180 / PI, 0, L.auf); },
        ende() { kl.griff = false; kl.seit = 0; kl.soll = kl.w > L.auf * .55 ? L.auf : 0; if (kl.w === 0) ton(t => G.klappeZu(k, t, .6)); }, ab() { kl.griff = false; },
        tipp() { kl.seit = 0; anlage.anwerfen(4); if (kl.soll === 0) { if (kl.w === 0) ton(t => G.klappeAuf(k, t)); kl.soll = L.auf; } else kl.soll = 0; lauf(); }
      });
      knopf(E.leitung, p => {
        if (p && z.schmiere >= 0) { const [a, c] = geometrie(L).glas[z.schmiere], [x, y] = geometrie(L).ring.punkt((a + c) / 2); if (hypot(p[0] - x, p[1] - y) < 34) { z.schmiere = -1; schmiere(); ton(t => { for (let i = 0; i < 3; i++) k.ton({ t: t + i * .11, freq: leicht(1250, .1), bis: leicht(1700, .1), dauer: .08, pegel: .05, an: .02 }); }); return; } }
        ton(t => { G.klopfen(k, t, p ? klemme(p[0] / L.W, 0, 1) : random()); lauf(); anlage.klopfen(t); }); z.stoss = 5; lauf();
      });
      $('.korbflaeche').addEventListener('click', () => { const b = z.b.find(b => b.ort === 'korb'); if (b) oeffnen(b); });               // Danebengetippt zählt auch
      E.blatt.addEventListener('click', blattWeg);
    }

    function baue() {
      L = buehne.clientWidth && buehne.clientWidth <= 540 ? SCHMAL : BREIT; anlage = new Anlage(k, L, melde); const { W, H } = L, g = geometrie(L), pro = (v, m) => (v / m * 100).toFixed(3) + '%', o = L.block, B = L === BREIT;
      buehne.innerHTML = `<div class="szene ${L.art}"><svg class="hinten" viewBox="0 0 ${W} ${H}"><defs>${g.glas.map(([a, c], i) => `<clipPath id="rohrpost-glas${i}"><rect x="${(a - c) / 2 - 2}" y="${-L.D / 2}" width="${c - a + 4}" height="${L.D}"/></clipPath>`).join('')}
        <clipPath id="rohrpost-ring0"><rect x="-1" y="-17" width="26" height="34"/></clipPath><clipPath id="rohrpost-ring1"><rect x="33" y="-17" width="26" height="34"/></clipPath><clipPath id="rohrpost-saug"><rect x="-40" y="${L.mund}" width="${W}" height="${H}"/></clipPath><clipPath id="rohrpost-fang"><rect x="-40" y="${L.rmund}" width="${W + 80}" height="${H}"/></clipPath></defs>
        ${wand(L)}${schilder(L)}${tafel(L)}${tisch(L)}${block(L)}${teller(L)}</svg>
        <textarea class="notiz" rows="3" maxlength="56" aria-label="Deine Nachricht" placeholder="Schreib etwas" enterkeyhint="send" autocomplete="off" spellcheck="false" style="left:${pro(o.x + 11, W)};top:${pro(o.y + (B ? 34 : 28), H)};width:${pro(o.w - 20, W)};height:${pro(67, H)}"></textarea>
        <svg class="vorn" viewBox="0 0 ${W} ${H}"><rect class="teil korbflaeche" x="${L.korb.x - L.korb.w / 2 - 4}" y="${L.korb.y - 90 * L.S}" width="${L.korb.w + 8}" height="${L.korb.b - L.korb.y + 90 * L.S}" fill="transparent"/>${z.b.map(b => buechse(b.i, L)).join('')}<g class="teil brot" tabindex="0" role="button" aria-label="Butterbrot in die Büchse legen. Pfeil links legt es direkt unter das Saugrohr"><rect x="-38" y="-32" width="76" height="48" fill="transparent"/>${brotbild()}<rect class="fokus" x="-40" y="-30" width="80" height="42" rx="8" fill="none" stroke="#fff" stroke-width="3"/></g><g class="korbvorn">${korbvorn(L)}</g>${klappenbild(L)}
        <g class="rolle" visibility="hidden"><path d="M-34-11h62q8 0 8 11t-8 11h-62z" fill="${F.papier}"/><path d="M-34 3h69q-1 8-7 8h-62z" fill="${F.papierS}"/><ellipse cx="-34" rx="5" ry="11" fill="#c9bd9b"/><ellipse cx="-33.500" rx="2.500" ry="6" fill="${F.papier}"/></g></svg>
        <div class="blatt" hidden style="left:${pro(L.blatt.x, W)};top:${pro(L.blatt.y, H)};width:${pro(L.blatt.w, W)}"><div class="schatten"></div><div class="papier"><p class="von"><span></span><span></span></p><p class="auf"></p><p class="antwort"></p><div class="fuss"><button type="button">Weglegen</button></div></div></div><p class="ansage" aria-live="polite"></p></div>`;
      E = { szene: $('.szene'), vorn: $('.vorn'), notiz: $('.notiz'), blatt: $('.blatt'), ansage: $('.ansage'), rolle: $('.rolle'), brot: $('.brot'), ecke: $('.ecke'), abriss: $('.abriss'), klappe: $('.klappe'), scheibe: $('.scheibe'), knauf: $('.knauf'), stange: $('.stange'), stange2: $('.stange2'), zapfen: $$('.zapfen'), leitung: $('.leitung'), rohre: $('.rohre'), schilder: $$('.schild .tafel'), nadel: $('.nadel'), pfeil: $('.pfeil'), regel: $('.regel.eine'), rot: $('.lampe[data-c=rot]'), gruen: $('.lampe[data-c=gruen]'), zeiger: $$('.zeiger') };
      E.kopien = $$('.durch').flatMap(d => $$('.kopie', d).map(el => ({ el, schluessel: d.dataset.g + '-' + el.dataset.i, an: false })));
      E.notiz.value = z.text;
      for (const b of z.b) {
        b.el = $(`.b[data-i="${b.i}"]`); b.koerper = $('.buechse', b.el); b.ringe = $$('.ring', b.el); if (!['gestell', 'halter', 'korb'].includes(b.ort)) b.ort = 'gestell';
        b.ringe.forEach((r, n) => { r.setAttribute('aria-label', `Büchse ${b.i + 1}, ${n ? 'Einerring' : 'Zehnerring'}`); const h = $('.hit', r), w = B ? 36 : 54; h.setAttribute('x', n ? 29.5 : 29.5 - w); h.setAttribute('width', w); h.setAttribute('y', B ? -24 : -27); h.setAttribute('height', B ? 48 : 54); $$('text', r).forEach(t => { t.setAttribute('text-anchor', 'middle'); t.setAttribute('font-size', 22); t.setAttribute('font-weight', 800); t.setAttribute('fill', F.tinte); }); });
        [b.x, b.y, b.w] = heim(b, b.ort); b.gross = 1; stell(b); ziffern(b); beschrifte(b);
      }
      if (!['teller', 'halter', 'korb', 'buechse'].includes(z.brot.ort)) z.brot.ort = 'teller'; [z.brot.x, z.brot.y] = brotHeim(z.brot.ort); z.brot.s = 1; stellBrot(); zeigeKlappe(); lampen(); schmiere(); bedienen(); mass();
    }
    const mass = () => { const w = E.szene.clientWidth; if (w) E.szene.style.setProperty('--m', w / L.W); };

    function ruhe({ eingriff } = {}) {
      stumm = true; laeuft = false; warten = null; z.stau = z.rot = false;
      for (const b of z.b) if (['rohr', 'fern', 'fall'].includes(b.ort)) { zuege = zuege.filter(q => q.wer !== b); const o = b.ort === 'fall' || b.inhalt?.art === 'antwort' ? 'korb' : 'gestell'; b.ort = o; [b.x, b.y, b.w] = heim(b, o); b.gross = 1; huelle(b); zeige(b, true); stell(b); }
      anlage.still(); post = []; bilder = []; E.kopien.forEach(c => { c.el.setAttribute('visibility', 'hidden'); c.an = false; }); zeigerZiel.fill(0); E.rohre.setAttribute('transform', 'translate(0 0)');
      if (z.brot.ort === 'rohr') { z.brot.ort = 'teller'; z.brot.s = 1; [z.brot.x, z.brot.y] = brotHeim('teller'); stellBrot(); }
      kl.soll = 0; kl.griff = false;
      if (!eingriff) {
        for (let i = 0; i < 9 && zuege.length; i++) { const q = zuege; zuege = []; for (const x of q) { x.fn(1); x.ende?.(); } }
        zuege = []; kl.w = 0; zeigeKlappe(); nadel.v = nadel.w = 0; E.nadel.setAttribute('transform', `rotate(-128 ${L.mano.x} ${L.mano.y})`); zeiger.fill(0); E.zeiger.forEach((g, i) => g.setAttribute('transform', `rotate(0 ${L.xs[i]} ${L.y})`)); laeuft = false;
      } else if (zuege.length || kl.w > 0 || nadel.w > 3) Promise.resolve().then(lauf);                      // Was sich gerade bewegt, kommt leise an
      z.b.forEach(beschrifte); lampen(); schritt(); stumm = false;
    }
    const bis = name => new Promise(fn => { warten = { name, fn }; });
    async function vorfuehren() {
      blattWeg(); let b = z.b.find(b => b.ort === 'gestell' && !b.inhalt) || z.b.find(b => b.ort === 'gestell') || z.b.find(b => b.ort === 'halter');
      if (!b) { b = z.b[0]; oeffnen(b); await k.warte(1.6); blattWeg(); }
      if (z.halter && z.halter !== b) { if (z.halter.i !== undefined) gehe(z.halter, 'gestell'); else brotGehe('teller'); }
      const alt = b.r.slice(); const spruch = '2' + (E.notiz.value.trim() || VORSCHLAEGE[0]).toLowerCase(); z.gesehen.delete(spruch);
      if (!b.inhalt) { rolleZu(b, E.notiz.value.trim() || VORSCHLAEGE[0], false); await k.warte(.75); }
      drehe(b, [3, 5], .55); await k.warte(.75); if (b.ort !== 'halter') unterRohr(b); await k.warte(.75);
      ton(t => G.klappeAuf(k, t)); kl.seit = 0; kl.soll = L.auf; lauf(); await bis('korb'); await k.warte(.45); oeffnen(b); z.gesehen.delete(spruch); await k.warte(3); blattWeg(); drehe(b, alt, .4); await k.warte(.5);
    }
    baue(); new ResizeObserver(() => { const w = buehne.clientWidth; if (!w) return; if ((w <= 540) !== (L === SCHMAL)) { ruhe(); z.text = E.notiz.value; baue(); } else mass(); }).observe(buehne);
    return { vorfuehren, ruhe };
  }

  Museum.exponat({
    id: 'rohrpost', name: 'Rohrpost',
    zeit: '1907 im Kaufhaus, Ende der 1990er noch in einer Redaktion',
    bedienung: 'Steck einen Zettel in die Büchse, stell an ihren Ringen eine Nummer ein, stell sie unter das Saugrohr und zieh die Klappe auf. Das Butterbrot passt auch hinein.',
    schild: {
      was: 'Luft trieb kleine Büchsen durch Rohre von Zimmer zu Zimmer, mit Akten, Belegen oder Geld. Im Kaufhaus des Westens hingen 1907 alle 154 Kassen an solchen Rohren, in einem Berliner Versicherungshaus fuhren 1916 rund 900 Büchsen am Tag. Das Ziel stellte man an Ringen auf der Büchse ein: Kontakte im Rohr lasen sie ab und legten die Weichen um.',
      ende: 'Unter Berlins Straßen endete die öffentliche Rohrpost 1963 im Westen und 1976 im Osten. In den Häusern kam die E-Mail: Eine Redakteurin erinnert sich, dass bei ihr Ende der 1990er die letzte Büchse fuhr. Ganz still ist es nicht, denn in der Charité waren es 2002 noch etwa 3500 am Tag und im Kanzleramt Anfang 2024 rund 1000 im Monat.',
      klang: 'Die Büchse sitzt mit Filzringen fast dicht im Rohr, und die Luft zwischen ihr und der Öffnung klingt wie eine Orgelpfeife, die an einem Ende zu ist: je länger die Säule, desto tiefer der Ton. Deshalb sinkt das Rauschen, wenn die Büchse davonfährt, und steigt, wenn sie kommt. An Bögen und Muffen schlägt sie gegen die Wand, und eine Autorin der taz fand, das klinge in der Charité wie auf einer Kegelbahn. Hausrohrposten fuhren 8 bis 10 Meter in der Sekunde, unsere etwa 9; Rohrlängen und Lautstärken sind geschätzt.'
    },
    quellen: [
      { titel: 'Museumsstiftung Post und Telekommunikation: Rohrpostbüchse der Hausrohrpost im Haupttelegrafenamt Berlin, 1930er Jahre', url: 'https://onlinesammlung.museumsstiftung.de/detail/collection/0972226f-65be-43b2-b931-0289ddf04b63' },
      { titel: 'Polytechnisches Journal 331 (1916): Kasten, Die Hausrohrpostanlage im Geschäftsgebäude der Nordstern-Versicherung in Berlin-Schöneberg', url: 'http://dingler.bbaw.de/articles/ar331019.html' },
      { titel: 'taz, 26. August 2002: Pneumatische Beförderung (die Rohrpost der Charité, Klang, Kodierringe, Tempo)', url: 'https://taz.de/Pneumatische-Befoerderung/!1092406/' },
      { titel: 'taz: Inszenierte Rekorde (Kassen und Rohre im Kaufhaus des Westens 1907)', url: 'https://taz.de/!1760812/' },
      { titel: 'Studienkreis Bochumer Bunker: Rohrpost (Einstellringe, Abtastung, Weichen, Zeitschalter am Gebläse)', url: 'https://bochumer-bunker.de/rohrpost.html' },
      { titel: 'Forum an der Museumsinsel: Rohrpost im Haupttelegraphenamt (Tempo der Hausrohrpost, Büchsen)', url: 'https://www.forum-museumsinsel.de/rohrpost/' },
      { titel: 'Wikipedia: Rohrpost in Berlin', url: 'https://de.wikipedia.org/wiki/Rohrpost_in_Berlin' },
      { titel: 'Pyrolirium: Rohrpost, für immer verschwunden? (Erinnerung einer Redakteurin)', url: 'https://pyrolim.de/pyropro/rohrpost-fuer-immer-verschwunden/' },
      { titel: 't3n, 14. Januar 2024: Rohrpost im Kanzleramt', url: 'https://t3n.de/news/rohrpost-kanzleramt-kommunikationssystem-1601735/' },
      { titel: 'Wikipedia: Gedackt (einseitig geschlossene Pfeife)', url: 'https://de.wikipedia.org/wiki/Gedackt' }
    ],
    mini: MINI,
    probe(k, t) {                                                                     // Einmal im Kreis: Klappe, Einsaugen, zwei Bögen, Korb
      const a = new Anlage(k, BREIT); a.t = t; a.n = 1; a.p = 1200; a.anwerfen(3); a.halter = { art: 'buechse', b: 0, ziel: -1, leer: false }; G.klappeAuf(k, t + .02);
      while (a.t < t + 2.55) { const s = a.t - t; a.klappe = s < .06 ? 0 : s < .75 ? glatt((s - .06) / .26) : glatt(1 - (s - .75) / .12); if (s > 2.2) a.nachlauf = 0; if (s > .86 && !a.zu) { a.zu = true; G.klappeZu(k, a.t, .7); } a.schritt(); }
      a.schluss(a.t); return 2.6;
    },
    aufbau
  });
})();
