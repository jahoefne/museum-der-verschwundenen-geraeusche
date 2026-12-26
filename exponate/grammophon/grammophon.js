/* Trichtergrammophon um 1920. Ein Federwerk treibt die Platte, der Winkel der Platte bestimmt die Stelle in der Rille,
   und die Drehzahl steuert die Abspielrate stufenlos: Bild, Tempo und Tonhöhe hängen an derselben Zahl. */
(() => {
  'use strict';
  const { sin, cos, exp, pow, PI, min, max, abs, sqrt, floor, round, random, atan2, acos, tanh, hypot } = Math, TAU = PI * 2;
  const klemme = (x, a, b) => max(a, min(b, x)), leicht = (a, s = .1) => a * (1 + (random() * 2 - 1) * s), weich = x => x * x * (3 - 2 * x);

  /* ---------- Die Platte: „Kurbelfox“, eigener Foxtrott, 40 Takte und ein Schluss ---------- */
  const SR = 22050, TR = 60 / 78, TAKT = 1.2, VOR = 1.6, RILLEN = 68, U = RILLEN * TR;   // TR: Dauer einer Umdrehung bei 78 U/min
  const SPRUNG = 15.86 * TR;                                                             // hier springt die Nadel eine Rille zurück
  const hz = m => 440 * pow(2, (m - 69) / 12);
  /* z = { d: Float32Array, von: Sekunde des ersten Werts } */
  function lege(z, t, dauer, fn) {
    const a = round((t - z.von) * SR), n = floor(dauer * SR), e = min(n, z.d.length - a); if (a >= z.d.length || a + n < 0) return;
    for (let i = 0; i < e; i++) { const w = fn(i / SR); if (a + i >= 0) z.d[a + i] += w; }
  }
  const kante = (p, d) => p < d ? (p /= d, p + p - p * p - 1) : p > 1 - d ? (p = (p - 1) / d, p * p + p + p + 1) : 0, saege = (p, d) => 2 * p - 1 - kante(p, d);
  const huelle = (s, dauer, an, ab) => min(1, s / an) * (s < dauer ? 1 : max(0, 1 - (s - dauer) / ab));

  /* Blech und Streicher: Sägezahn durch zwei Tiefpässe, die mit dem Atem auf- und zugehen */
  function blas(z, t, dauer, m, p, { an = .018, ab = .05, dumpf = 700, hell = 2600, fall = 7, halt = .45, vib = .006, vibHz = 5.8, von = m, zieh = .06 } = {}) {
    const f0 = hz(m), f1 = hz(von); let a = 0, x = 0, y = 0;
    lege(z, t, dauer + ab, s => {
      const f = (f1 === f0 ? f0 * (1 - .012 * exp(-s * 60)) : f1 * pow(f0 / f1, weich(min(1, s / zieh)))) * (1 + vib * sin(TAU * vibHz * s) * klemme((s - .12) * 6, 0, 1)), dp = f / SR;
      a = (a + dp) % 1; const e = halt + (1 - halt) * exp(-s * fall), g = 1 - exp(-TAU * (dumpf + hell * e * min(1, s / an)) / SR);
      x += g * (saege(a, dp) - x); y += g * (x - y); return p * y * e * huelle(s, dauer, an, ab);
    });
  }
  /* Klarinette: nur ungerade Teiltöne, dazu etwas Atem */
  function klarinette(z, t, dauer, m, p, von = m) {
    const f0 = hz(m), f1 = hz(von); let a = random(), x = 0;
    lege(z, t, dauer + .04, s => { const f = f1 * pow(f0 / f1, min(1, s / .05)) * (1 + .003 * sin(TAU * 5.2 * s)), dp = f / SR; a = (a + dp) % 1;
      const q = (saege(a, dp) - saege((a + .5) % 1, dp)) * .5; x += .42 * (q + (random() - .5) * .08 - x); return p * x * huelle(s, dauer, .014, .04) * (.75 + .25 * exp(-s * 9)); });
  }
  /* Tuba statt Kontrabass: Für die Aufnahme ohne Mikrofon war der Streicherbass zu leise */
  function tuba(z, t, dauer, m, p) {
    const w = TAU * hz(m); lege(z, t, dauer + .06, s => { const b = exp(-s * 7), f = w * s; return p * huelle(s, dauer, .014, .06) * (.55 + .45 * b) * (.7 * sin(f) + .55 * sin(2 * f + .4) + .42 * sin(3 * f + 1) + (.2 + .2 * b) * sin(4 * f) + .2 * b * sin(5 * f + 2) + .12 * b * sin(6 * f)); });
  }
  /* Banjo: angezupfte Saiten nach Karplus und Strong auf einem Trommelfell */
  function banjo(z, t, toene, p) {
    toene.forEach((m, j) => {
      const N = SR / hz(m), n = floor(N), q = N - n, r = new Float32Array(n + 1); let v = 0, i = 0, tief = 0, alt = 0;
      for (let k = 0; k <= n; k++) { const w = random() * 2 - 1; r[k] = w - .3 * v; v = w; }
      lege(z, t + j * .007, .26, s => { const a = r[i], b = r[(i + 1) % (n + 1)], y = a * (1 - q) + b * q; const f = .5 * (y + alt); alt = y; r[i] = f * .984; i = (i + 1) % (n + 1); tief += .05 * (f - tief); return p * (f - tief) * exp(-s * 9) * min(1, (.26 - s) * 40); });
    });
  }
  /* Holzblock statt Trommel: Die kleine Trommel übersteuerte leicht die Aufnahmemembran */
  const holzblock = (z, t, p) => { const f = leicht(985, .01); lege(z, t, .09, s => p * (sin(TAU * f * s) * exp(-s * 62) + .5 * sin(TAU * f * 1.62 * s) * exp(-s * 85) + (s < .002 ? random() - .5 : 0))); };
  const zisch = (z, t, p, d = .12) => { let v = 0; lege(z, t, d * 2.5, s => { const w = random() * 2 - 1, h = w - v; v = w; return p * h * .4 * exp(-s * 2.6 / d); }); };

  const AKKORD = { F: [[60, 65, 69], 41, 36, 57], D7: [[60, 66, 69], 38, 45, 54], G7: [[59, 65, 67], 43, 38, 53], C7: [[58, 64, 67], 36, 43, 52], A7: [[61, 64, 67], 45, 40, 55], B: [[62, 65, 70], 46, 41, 53], H: [[62, 65, 68], 47, 41, 53] };
  const TAKTE = 'F D7 G7 C7  F F D7 D7 G7 C7 F C7  F F D7 D7 G7 C7 F/B F  A7 A7 D7 D7 G7 G7 C7 C7  F F D7 D7 G7 C7 F F  B H F/D7 G7/C7'.split(/\s+/);
  /* [Achtel im Takt, Ton, Länge] */
  const THEMA = [[[0, 69, 1], [1, 72, 1], [2, 74, 1], [3, 72, 3], [6, 69, 2]], [[0, 65, 1], [1, 69, 1], [2, 72, 1], [3, 69, 3], [6, 67, 1], [7, 68, 1]], [[0, 69, 1], [1, 72, 1], [2, 74, 1], [3, 72, 3], [6, 74, 2]], [[0, 69, 3], [3, 66, 3], [6, 69, 2]],
    [[0, 71, 1], [1, 74, 1], [2, 77, 1], [3, 76, 3], [6, 74, 2]], [[0, 70, 1], [1, 72, 1], [2, 76, 1], [3, 74, 3], [6, 72, 1], [7, 70, 1]], [[0, 69, 3], [3, 72, 3], [6, 65, 2]], [[0, 67, 4], [5, 72, 1], [6, 70, 1], [7, 67, 1]]];
  const SCHLUSS = [[[0, 69, 1], [1, 72, 1], [2, 77, 1], [3, 77, 3], [6, 74, 2]], [[0, 77, 3]]];
  const MELODIE = [...[[[0, 77, 1], [1, 76, 1], [2, 77, 1], [3, 72, 3], [6, 69, 2]], [[0, 74, 1], [1, 73, 1], [2, 74, 1], [3, 69, 3], [6, 66, 2]], [[0, 71, 1], [1, 70, 1], [2, 71, 1], [3, 67, 3], [6, 65, 2]], [[0, 64, 2], [3, 67, 1], [4, 70, 2], [6, 72, 1], [7, 68, 1]]],
    ...THEMA, ...THEMA.slice(0, 6), ...SCHLUSS,
    [[0, 73, 4], [4, 76, 2], [6, 79, 2]], [[0, 76, 3], [3, 73, 3], [6, 69, 2]], [[0, 74, 4], [4, 78, 2], [6, 81, 2]], [[0, 78, 3], [3, 74, 3], [6, 72, 2]], [[0, 74, 1], [1, 77, 1], [2, 79, 2], [4, 83, 4]], [[0, 81, 2], [2, 79, 2], [4, 77, 2], [6, 74, 2]], [[0, 76, 1], [1, 75, 1], [2, 76, 1], [3, 79, 3], [6, 76, 2]], [[0, 72, 1], [2, 72, 1], [3, 73, 1], [4, 74, 1], [5, 75, 1], [6, 76, 1], [7, 68, 1]],
    ...THEMA.slice(0, 6), ...SCHLUSS,
    [[0, 74, 2], [2, 77, 2], [4, 82, 3]], [[0, 74, 2], [2, 77, 2], [4, 80, 3]], [[0, 81, 2], [2, 77, 1], [3, 72, 1], [4, 74, 2], [6, 78, 2]], [[0, 79, 2], [2, 77, 1], [3, 74, 1], [4, 76, 1], [5, 72, 1], [6, 74, 1], [7, 76, 1]], [[0, 77, 1]]];

  /* Alle Stimmen als Liste [Beginn, Ende, zeichne(z)] */
  const partitur = () => {
    const o = [], A = TAKT / 8, zu = (t, d, fn) => o.push([t, t + d + .4, fn]), wo = (b, e) => VOR + b * TAKT + (floor(e / 2) * 2 + (e % 2 ? 1.2 : 0)) * A;   // leicht punktierte Achtel
    TAKTE.forEach((name, b) => {
      const teil = name.split('/').map(n => AKKORD[n]), halb = teil[1] || teil[0], pause = b === 26 || b === 27, geige = b > 19 && b < 28;
      [0, 2, 4, 6].forEach(e => {
        const [bj, tief, quinte] = e < 4 ? teil[0] : halb; if (pause && e) return;
        if (e % 4 === 0) zu(wo(b, e), .22, z => tuba(z, wo(b, e), .2, e && !teil[1] ? quinte : tief, .37));
        zu(wo(b, e), .3, z => banjo(z, wo(b, e) + leicht(.002, 1), bj, e % 4 ? .52 : .3));
      });
      if (!pause) for (const [e, p] of [[0, .3], [2, .55], [3, .3], [4, .28], [6, .55], [7, .26]]) zu(wo(b, e), .1, z => holzblock(z, wo(b, e), leicht(p, .12) * .5));
      if (!pause && b > 3) { const m = teil[0][3], n = (AKKORD[(TAKTE[b + 1] || 'F').split('/')[0]])[3]; zu(wo(b, 0), .8, z => blas(z, wo(b, 0), A * 4.6, m, .22, { dumpf: 420, hell: 1300, an: .03, fall: 4 })); zu(wo(b, 6), .4, z => blas(z, wo(b, 6), A * 1.9, n, .26, { dumpf: 420, hell: 1700, an: .03, von: n - 4, zieh: .22 })); }
      const arp = [...teil[0][0], teil[0][0][0] + 12].map(m => m + 12), muster = b % 2 ? [3, 2, 1, 2, 3, 2, 1, 0] : [0, 1, 2, 3, 2, 3, 2, 1];
      if ((b > 11 && b < 20 && b % 2) || (b > 27 && b < 36)) muster.forEach((i, e) => zu(wo(b, e), .2, z => klarinette(z, wo(b, e), A * .82, arp[i], .17)));
      if (geige && !pause) MELODIE[b].forEach(([e, m, l]) => zu(wo(b, e), l * A, z => { blas(z, wo(b, e), l * A * .95, m, .3, { an: .05, ab: .07, dumpf: 900, hell: 2400, halt: .8, fall: 3, vib: .009, vibHz: 6.3, von: m - 1, zieh: .05 }); klarinette(z, wo(b, e), l * A * .9, m - 12, .2); }));
    });
    MELODIE.forEach((takt, b) => { if (b < 20 || b > 25) takt.forEach(([e, m, l]) => { zu(wo(b, e), l * A, z => blas(z, wo(b, e), l * A * (l > 1 ? .86 : .74), m, .46)); if (b < 4 || b > 35) zu(wo(b, e), l * A, z => klarinette(z, wo(b, e), l * A * .8, m + 12, .16)); }); });
    for (const [b, e, p] of [[3, 6, .5], [19, 2, .6], [27, 0, .5], [35, 2, .6], [39, 6, .4], [40, 0, .8]]) zu(wo(b, e), .3, z => zisch(z, wo(b, e), p));
    zu(wo(40, 0), .3, z => { banjo(z, wo(40, 0), [60, 65, 69, 77], .5); tuba(z, wo(40, 0), .16, 41, .42); blas(z, wo(40, 0), .14, 57, .3, { dumpf: 500 }); });
    return o;
  };

  /* Rillenrauschen und Knistern. Kratzer liegen fest auf der Platte und kehren darum bei jeder Umdrehung wieder. */
  const KRATZER = (() => { let s = 7; const w = () => (s = (s * 16807) % 2147483647) / 2147483647; return Array.from({ length: 11 }, () => ({ phi: w(), von: w() * RILLEN * .85, lang: 3 + w() * 16, p: .1 + .2 * w() })); })();
  function knacks(d, i, p, breit = 3) { for (let j = 0; j < breit * 5; j++) if (i + j >= 0 && i + j < d.length) d[i + j] += p * (j < breit ? 1 : -.55) * exp(-j / breit * .9) * (.7 + .6 * random()); }
  function rille(z, a, b) {                                                   // Stück [a, b) der Rohwerte
    const d = z.d; let tief = 0, brumm = 0;
    for (let i = a; i < b; i++) { const u = z.von + i / SR, w = random() * 2 - 1, um = u / TR; tief += .3 * (w - tief); brumm += .012 * (w - brumm); d[i] += (.032 * w + .028 * tief) * (1 + .42 * cos(TAU * um + 1) + .12 * cos(TAU * 2 * um)) + .12 * brumm; }
    for (let i = a; i < b; i += -Math.log(1 - random()) * SR / 26) knacks(d, floor(i), min(.4, .02 / pow(random() + .004, .62)) * (random() < .5 ? -1 : 1), 1 + floor(random() * 3));
    const n0 = floor((z.von + a / SR) / TR) - 1, n1 = (z.von + b / SR) / TR, im = u => { const i = round((u - z.von) * SR); return i >= a && i < b ? i : -1; };
    for (let n = n0; n <= n1; n++) {
      for (const k of KRATZER) if (n > k.von && n < k.von + k.lang) { const i = im((n + k.phi) * TR); if (i >= 0) knacks(d, i, k.p * leicht(1, .3), 3); }
      const u = n * TR + SPRUNG % TR; if (u < SPRUNG + TR * 2.5) { const i = im(u - .002); if (i >= 0) { knacks(d, i, .62, 6); knacks(d, i + 90, -.4, 5); knacks(d, i + 260, .2, 8); } }
      if (n >= RILLEN - 2) { const i = im((n + .4) * TR); if (i >= 0) { knacks(d, i, .3, 8); knacks(d, i + 330, -.2, 9); } }   // Naht der Auslaufrille
    }
  }
  const PRESSUNG = .6;                                                       // Musik weich begrenzt, wie der Schreiber der Aufnahme
  const pressen = (d, a, b) => { for (let i = a; i < b; i++) d[i] = tanh(d[i] * PRESSUNG * 1.5) * .8; };
  const ausschnitt = (von, dauer) => { const z = { d: new Float32Array(round(dauer * SR)), von }; for (const [a, b, fn] of partitur()) if (a < von + dauer && b > von) fn(z); pressen(z.d, 0, z.d.length); rille(z, 0, z.d.length); return z.d; };
  const puffer = d => { const b = new AudioBuffer({ length: d.length, sampleRate: SR, numberOfChannels: 1 }); b.copyToChannel(d, 0); return b; };
  /* Die ganze Seite in kleinen Portionen rechnen, damit nichts ruckelt. */
  let scheibe = null, fertig = null;
  const presse = () => scheibe ||= (async () => {
    const z = { d: new Float32Array(round(U * SR)), von: 0 }, n = z.d.length; let t = performance.now(); const luft = async () => { if (performance.now() - t > 7) { await new Promise(r => setTimeout(r)); t = performance.now(); } };
    for (const [, , fn] of partitur()) { fn(z); await luft(); }
    for (let i = 0; i < n; i += 30000) { pressen(z.d, i, min(n, i + 30000)); rille(z, i, min(n, i + 30000)); await luft(); }
    return (fertig = { vor: puffer(z.d), rueck: puffer(z.d.slice().reverse()) });
  })();

  /* ---------- Vom Trichter ins Zimmer ---------- */
  /* Messungen an Victrola-Trichtern: unten 144 bis 280 Hz, oben 2200 bis 2600 Hz. Dazwischen steht die Luftsäule in mehreren Resonanzen. */
  function schallweg(k) {
    const c = k.ctx, ein = c.createGain(), stumpf = c.createGain(), kurve = new Float32Array(1025); let x = ein;
    for (let i = 0; i < 1025; i++) { const v = i / 512 - 1; kurve[i] = tanh(v * 5 + .5) * .5 - tanh(.5) * .5 + .12 * sin(v * 23); }
    const f = (typ, freq, Q, g = 0) => { const b = c.createBiquadFilter(); b.type = typ; b.frequency.value = freq; b.Q.value = Q; b.gain.value = g; x = x.connect(b); };
    const ws = c.createWaveShaper(), summe = c.createGain(); ws.curve = kurve; stumpf.gain.value = 0; ein.connect(summe); ein.connect(ws).connect(stumpf).connect(summe); x = summe;
    f('highpass', 250, .9); f('highpass', 200, .7);
    for (const [q, g, Q] of [[345, 3, 3.2], [560, -2.5, 2], [735, 5.5, 4], [1130, 6.5, 3.5], [1520, -2, 3], [1870, 8, 3.5], [2350, 6, 4]]) f('peaking', q, Q, g);
    f('lowpass', 2650, .9); f('lowpass', 3000, .7); f('lowpass', 4200, .6);
    x.connect(k.aus); x.connect(k.hall('zimmer', .16));
    const h = c.createBiquadFilter(), t = c.createBiquadFilter(), g = c.createGain(); h.type = 'highpass'; h.frequency.value = 2300; t.type = 'lowpass'; t.frequency.value = 5200; g.gain.value = .1;   // die Nadel selbst, direkt an der Platte
    summe.connect(h).connect(t).connect(g).connect(k.aus);
    return { ein, stumpf };
  }
  const mischer = (k, raum = .14) => { const g = k.ctx.createGain(); g.connect(k.aus); g.connect(k.hall('zimmer', raum)); return g; };
  const KASTEN = [[142, .9, .1], [236, .7, .08], [418, .45, .05], [765, .2, .03]];

  /* ---------- Mechanik ---------- */
  /* Ein Zahn des Sperrrads unter der Klinke. Je strammer die Feder, desto härter und höher. */
  function zahn(k, t, F, p = 1) {
    const h = 1 + .7 * F, ziel = mischer(k); p *= .55 + .55 * F;
    k.stoss({ t, dauer: .003, freq: leicht(3000 * h, .06), q: 1.1, pegel: .42 * p, ziel });
    k.stoss({ t: t + .0012, dauer: .011, freq: leicht(1250 * h, .06), q: 1.5, pegel: .42 * p, ziel });
    k.koerper({ t, pegel: .3 * p, streuung: .03, ziel, moden: [[285 * h, .5, .05], [655 * h, .6, .06], [1420 * h, .5, .05], [2380 * h, .22, .035]] });
    k.koerper({ t: t + .001, pegel: .13 * p, streuung: .04, ziel, moden: KASTEN });
  }
  /* Die Lagen der Feder reiben aneinander: kurze Rucke, die mit der Spannung enger und höher werden. */
  function knarz(k, t, F, p = 1) {
    const n = 4 + floor(random() * 5), ziel = mischer(k, .1); let x = 0, d = leicht(.017 - .007 * F, .15);
    for (let i = 0; i < n; i++) { const e = sin(PI * (i + .6) / (n + .2)); k.stoss({ t: t + x, dauer: .006, freq: leicht((380 + 420 * F) * (1 + i * .03), .05), q: 5, pegel: .5 * e * p * F, ziel }); k.stoss({ t: t + x, dauer: .003, freq: leicht(1500 + 700 * F), q: 3, pegel: .1 * e * p * F, ziel }); x += d; d *= .97; }
  }
  function anschlag(k, t) { k.koerper({ t, pegel: .5, streuung: .03, ziel: mischer(k), moden: [[118, .9, .1], [251, .6, .08], [540, .35, .05], [1330, .2, .04]] }); k.stoss({ t, dauer: .008, freq: 900, q: 1, pegel: .35 }); knarz(k, t + .02, 1, .8); }
  function hebel(k, t, los) {
    const ziel = mischer(k);
    k.stoss({ t, dauer: .004, freq: 2500, q: 1.2, pegel: .34, ziel }); k.koerper({ t, pegel: .3, ziel, moden: [[520, .5, .04], [1240, .5, .05], [2210, .25, .04]] }); k.koerper({ t: t + .002, pegel: .32, ziel, moden: KASTEN });
    k.stoss({ t: t + .012, an: los ? .004 : .02, dauer: los ? .05 : .26, freq: los ? 700 : 520, bis: los ? 1100 : 240, q: .9, art: 'rosa', pegel: los ? .12 : .2, ziel });      // Filz am Tellerrand
  }
  /* Nadel trifft Schellack: Man hört es durch den Trichter. */
  function aufsetzen(k, t, ziel, p = 1) {
    k.stoss({ t, dauer: .05, freq: 420, q: .7, pegel: 1.1 * p, ziel }); k.stoss({ t: t + .001, dauer: .012, freq: 1900, q: 1, pegel: 1 * p, ziel });
    k.koerper({ t, pegel: .8 * p, ziel, moden: [[310, .8, .07], [735, .6, .06], [1870, .4, .04]] }); k.stoss({ t: t + leicht(.045), dauer: .02, freq: 900, q: .8, pegel: .35 * p, ziel });
  }
  function abheben(k, t, ziel) { k.stoss({ t, dauer: .018, freq: 1400, bis: 2600, q: 1.2, pegel: .7, ziel }); k.stoss({ t: t + .02, dauer: .03, freq: 420, q: .8, pegel: .3, ziel }); }
  function ratsch(k, t, ziel, p = 1) { k.stoss({ t, an: .012, dauer: .05, freq: 1300, bis: 2300, q: .8, pegel: 1.5 * p, ziel }); k.stoss({ t: t + .05, dauer: .03, freq: 500, q: .8, pegel: .9 * p, ziel }); }
  function klopfen(k, t, p = 1) { const ziel = mischer(k, .2); k.stoss({ t, dauer: .01, freq: 480, q: .8, pegel: .5 * p, ziel }); k.koerper({ t, pegel: .55 * p, streuung: .03, ziel, moden: [[142, 1, .12], [236, .8, .1], [418, .5, .06], [765, .2, .03]] }); }
  function ablage(k, t) { const ziel = mischer(k); k.stoss({ t, dauer: .005, freq: 1800, q: 1.2, pegel: .22, ziel }); k.koerper({ t, pegel: .25, ziel, moden: [[418, .6, .05], [905, .5, .05], [1710, .3, .05]] }); }
  /* Hundert Stahlnadeln in einer Blechdose, dann die Klemmschraube der Schalldose */
  function nadeldose(k, t) {
    const ziel = mischer(k, .12); k.stoss({ t, dauer: .006, freq: 2100, q: 1, pegel: .36, ziel }); k.koerper({ t, pegel: .28, ziel, moden: [[830, .6, .09], [1490, .6, .11], [2310, .4, .08], [3480, .2, .05]] });
    for (let i = 0; i < 34; i++) { const x = t + .1 + .32 * pow(random(), .8), p = .1 * random() + .03; k.stoss({ t: x, dauer: .002, freq: leicht(3900, .25), q: 3, pegel: p, ziel }); k.ton({ t: x, freq: leicht(3700, .2), dauer: .012, an: .0005, ab: .01, pegel: p * .16, ziel }); }
    for (let i = 0; i < 4; i++) k.stoss({ t: t + .62 + i * .085, an: .02, dauer: .03, freq: leicht(1500 + i * 160), q: 5, pegel: .16, ziel });
    k.stoss({ t: t + .98, dauer: .005, freq: 2500, q: 1.3, pegel: .26, ziel });
  }

  /* ---------- Zeichnung ---------- */
  const misch = (a, b, t) => '#' + [1, 3, 5].map(i => round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
  const z1 = x => x.toFixed(1), weg = p => 'M' + p.map(q => z1(q[0]) + ' ' + z1(q[1])).join('L') + 'Z';
  /* Blick auf das Deck: X nach rechts, Y nach vorn. */
  const MX = 340, MY = 406, SCHERE = -.12, KIPP = .32, eben = (X, Y, h = 0) => [MX + X + SCHERE * Y, MY + KIPP * Y - h];
  const TELLER = 14, R = 168, RA = 160, RE = 72;                              // Rillen von RA (außen) bis RE (innen)
  const PX = 190, PY = -215, LANG = 290, PD = hypot(PX, PY);                  // Drehpunkt und Länge des Tonarms
  const winkel = r => atan2(PY, PX) + acos(klemme((r * r - PD * PD - LANG * LANG) / (2 * LANG * PD), -1, 1)), nadelort = r => { const a = winkel(r); return [PX + LANG * cos(a), PY + LANG * sin(a)]; };
  const RUHE = 214, radius = u => RA - (RA - RE) * u / U, stelle = r => (RA - r) / (RA - RE) * U;

  /* Der Trichter: neun Blütenblätter, in Ringen von der Kehle zum Rand, je nach Lage zum Licht getönt */
  function trichter(fein, n = 9) {
    const M = [212, 180], T = [262, 200], RX = 158, RY = 172, dreh = -.1;
    const punkt = (phi, s, q) => { const rho = .925 + .085 * pow(sin(PI * klemme(q, 0, 1)), .75), x = RX * rho * cos(phi), y = RY * rho * sin(phi), rx = M[0] + x * cos(dreh) - y * sin(dreh), ry = M[1] + x * sin(dreh) + y * cos(dreh); return [T[0] + (rx - T[0]) * s, T[1] + (ry - T[1]) * s]; };
    const blatt = (i, s0, s1, q0 = 0, q1 = 1) => { const p = [], N = fein ? 12 : 6; for (let j = 0; j <= N; j++) { const q = q0 + (q1 - q0) * j / N; p.push(punkt((i + q) * TAU / n, s1, q)); } for (let j = N; j >= 0; j--) { const q = q0 + (q1 - q0) * j / N; p.push(punkt((i + q) * TAU / n, s0, q)); } return p; };
    const ringe = [[.0, .15, '#0a262c'], [.15, .3, '#123f45'], [.3, .5, '#1f6266'], [.5, .74, '#3d918b'], [.74, .965, '#7cc3b2']]; let s = '';
    /* Rücken: Der Trichter verjüngt sich nach hinten rechts zum Knie */
    s += `<path d="M262 30C334 46 402 132 462 170C500 194 548 196 570 232L577 268H540L536 250C528 230 500 226 462 236C400 252 346 296 292 330Z" fill="#17484d"/>
      <path d="M262 30C334 46 402 132 462 170C500 194 548 196 570 232L564 232C544 204 500 204 458 180C396 142 334 60 262 44Z" fill="#3a8580"/>
      <path d="M300 306C372 262 420 224 466 214C504 206 532 214 545 236L550 268H540L536 250C528 230 500 226 462 236C400 252 346 296 292 330Z" fill="#0f343a"/>`;
    if (fein) s += `<path d="M330 78C390 150 430 184 470 192C506 199 540 204 556 234L554 234C538 208 506 203 468 197C426 190 384 156 326 86Z" fill="#102f35"/><path d="M352 178C400 196 440 200 474 203C508 206 534 212 550 236L548 236C532 216 508 210 474 208C438 206 396 202 350 186Z" fill="#0c2a30"/>`;
    for (let i = 0; i < n; i++) {
      const licht = cos((i + .5) * TAU / n + dreh - .85);                       // innen trifft das Licht von oben links die Wand unten rechts
      s += `<path d="${weg(blatt(i, .5, 1))}" fill="${misch('#e2b04a', licht > 0 ? '#ffe3a0' : '#8a5f22', abs(licht) * .55)}"/>`;
      ringe.forEach(([a, b, f], j) => { s += `<path d="${weg(blatt(i, a, b))}" fill="${misch(f, licht > 0 ? '#eafff2' : '#07222a', (licht > 0 ? .3 : .42) * abs(licht) * (.4 + j * .15))}"/>`; });
      s += `<path d="${weg(blatt(i, .13, .965, .5, 1))}" fill="#06222a" opacity=".13"/>`;
      if (fein) s += `<path d="${weg(blatt(i, .2, .965, 0, .035))}" fill="#c9983e" opacity=".75"/><path d="${weg(blatt(i, .4, .93, .2, .26))}" fill="#fff" opacity="${z1(.12 + .1 * max(0, licht))}"/>`;
    }
    const kehle = Array.from({ length: 24 }, (_, j) => [T[0] + 17 * cos(j * TAU / 24), T[1] + 20 * sin(j * TAU / 24)]);
    return s + `<path d="${weg(kehle)}" fill="#04151a"/>`;
  }

  function kasten(id, fein) {
    let s = `<path d="M174 342H574L526 470H126Z" fill="#c4803f"/><path d="M174 342H574L572 346H173Z" fill="#e2a663"/><path d="M526 470L574 342V560L526 584Z" fill="#6f3a1c"/><path d="M526 470H126V584H526Z" fill="#a85f2e"/><path d="M126 470H526L528 465H128Z" fill="#e7b070"/>
      <path d="M118 566H534V592H118Z" fill="#8c4a22"/><path d="M534 566L582 540V570L534 592Z" fill="#542a13"/><path d="M118 566H534V570H118Z" fill="#cf8d4d"/><path d="M118 582H534V592H118Z" fill="#6f3818"/>`;
    if (!fein) return s + `<path d="M160 490H492V550H160Z" fill="#8c4a22"/><path d="M168 498H484V550H168Z" fill="#c4803f"/>`;
    /* Front: Eckleisten, Füllung mit Maserung, Messingschild */
    s += `<path d="M126 470H146V566H126Z" fill="#b96d37"/><path d="M506 470H526V566H506Z" fill="#8c4a22"/>${[131, 137, 511, 517].map(x => `<path d="M${x} 480H${x + 2.5}V558H${x}Z" fill="#6f3818"/>`).join('')}
      <path d="M160 484H492V554H160Z" fill="#7d4320"/><path d="M165 490H492V554H165Z" fill="#d99a57"/><path d="M165 490H487V549H165Z" fill="#bd763b"/>
      <g clip-path="url(#${id}-f)" fill="#a5622e">${[[496, 60, 8], [505, 200, 5], [516, 130, 9], [527, 260, 6], [538, 90, 7], [545, 220, 5]].map(([y, x, h]) => `<path d="M165 ${y}C${165 + x * .5} ${y - h} ${165 + x} ${y + h} ${x + 260} ${y}S480 ${y - h} 490 ${y - 1}V${y + 1.4}C480 ${y - h + 3} ${x + 330} ${y + h} ${x + 260} ${y + 2.6}S${165 + x * .5} ${y - h + 3.4} 165 ${y + 1.8}Z"/>`).join('')}</g>
      <path d="M284 505H368V533H284Z" fill="#7a5320"/><path d="M283 503H366V530H283Z" fill="#d9a848"/><path d="M283 503H366V505.5H283Z" fill="#fbe3a4"/><path d="M294 511.5H355V514H294ZM304 518H345V520.500H304Z" fill="#7a5320"/>
      <circle cx="288.500" cy="517" r="1.800" fill="#7a5320"/><circle cx="360.500" cy="517" r="1.800" fill="#7a5320"/>
      <path d="M176 350H562L519 463H135Z" fill="#b57236"/><path d="M176 350H562L561 353H175Z" fill="#8c4a22"/><path d="M136 458H521L519 463H135Z" fill="#d99a57"/>`;
    return s;
  }
  const lage = `matrix(1 0 ${SCHERE} ${KIPP} ${MX} ${MY - TELLER})`;
  const etikett = fein => `<circle r="55" fill="#e9552f"/><path d="M-55 0A55 55 0 0 1 55 0Z" fill="#f6e3b4"/>${fein ? Array.from({ length: 9 }, (_, i) => { const a = PI + (i + .5) * PI / 9; return `<path d="M0 0L${z1(54 * cos(a - .09))} ${z1(54 * sin(a - .09))}L${z1(54 * cos(a + .09))} ${z1(54 * sin(a + .09))}Z" fill="#e9552f"/>`; }).join('') + `<circle r="24" fill="#1d5c63"/><path d="M-36 24H36V29H-36ZM-26 35H26V39H-26Z" fill="#f6e3b4"/><circle r="55" fill="none" stroke="#7a2413" stroke-width="2.500"/>` : `<circle r="20" fill="#1d5c63"/>`}`;
  function teller(fein) {
    return `<g transform="matrix(1 0 ${SCHERE} ${KIPP} ${MX} ${MY})"><circle r="178" cx="6" cy="14" fill="#5e3115" opacity=".55"/><circle r="172" fill="#6e6a66"/></g><path d="M${MX - 172} ${MY - 9}H${MX + 172}V${MY}H${MX - 172}Z" fill="#8f8a84"/>
      <g transform="matrix(1 0 ${SCHERE} ${KIPP} ${MX} ${MY - 9})"><circle r="172" fill="#d2ccc2"/><circle r="170" fill="#8f8a84"/></g><g transform="matrix(1 0 ${SCHERE} ${KIPP} ${MX} ${MY - 11})"><circle r="${R}" fill="#0a090b"/></g>
      <g transform="${lage}"><circle r="${R}" fill="#1c1a1f"/>${fein ? `<circle r="${RA + 2}" fill="#232127"/><circle r="${RE - 2}" fill="#17151a"/>${Array.from({ length: 10 }, (_, i) => `<circle r="${RA - 4 - i * 8.4}" fill="none" stroke="${i % 3 ? '#1a181d' : '#312e37'}" stroke-width="${i % 3 ? 1.6 : 1.2}"/>`).join('')}` : ''}
      <path d="M0 0L${z1(R * cos(3.5))} ${z1(R * sin(3.5))}A${R} ${R} 0 0 1 ${z1(R * cos(4.05))} ${z1(R * sin(4.05))}Z" fill="#fff" opacity=".13"/><path d="M0 0L${z1(R * cos(.42))} ${z1(R * sin(.42))}A${R} ${R} 0 0 1 ${z1(R * cos(.86))} ${z1(R * sin(.86))}Z" fill="#fff" opacity=".09"/>`;
  }
  const kurbelteile = `<path class="stange" fill="#8f8a84"/><path class="stange-l" fill="#e4ded3"/><g class="griff"><path d="M-9 -9H4V9H-9Z" fill="#6e6a66"/><path d="M4 -8C12 -13 40 -13 50 -9Q55 0 50 9C40 13 12 13 4 8Z" fill="#2a2024"/><path d="M4 -8C12 -13 40 -13 50 -9L51 -6C40 -9 14 -9 4 -5Z" fill="#75616a"/><path d="M4 3C14 7 40 7 52 3Q52 6 50 9C40 13 12 13 4 8Z" fill="#150f12"/><circle cx="-3" r="7" fill="#c9c2b6"/></g>`;
  const KX = 592, KY = 470, KRX = 28, KRY = 64, kurbelpunkt = w => [KX + KRX * cos(w), KY + KRY * sin(w)];
  function kurbelstange(w) {
    const [x, y] = kurbelpunkt(w), dx = x - KX, dy = y - KY, l = hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    const eck = (a, b, c, d) => weg([[KX + nx * a, KY + ny * a], [x + nx * b, y + ny * b], [x + nx * c, y + ny * c], [KX + nx * d, KY + ny * d]]), licht = nx + ny < 0 ? 1 : -1;
    return [eck(9, 6.5, -6.5, -9), eck(9 * licht, 6.5 * licht, 3.5 * licht, 5 * licht), x, y];
  }
  const kurbelfuss = `<path d="M541 458H560V484H541Z" fill="#7a5320"/><path d="M541 458H560V463H541Z" fill="#f3d58a"/><path d="M558 463H594V479H558Z" fill="#8f8a84"/><path d="M558 463H594V467H558Z" fill="#e4ded3"/><path d="M558 474H594V479H558Z" fill="#5d5955"/>`, kurbelnabe = `<circle cx="${KX}" cy="${KY}" r="12" fill="#5d5955"/><circle cx="${KX - 1}" cy="${KY - 1}" r="10" fill="#b7b0a5"/><circle cx="${KX - 1}" cy="${KY - 1}" r="4" fill="#5d5955"/>`;
  /* Halter hinten am Kasten: trägt Knie und Tonarm */
  const JX = 557, JY = 292, halter = `<path d="M560 268H574V388H560Z" fill="#7a5320"/><path d="M560 268H565V388H560Z" fill="#d9a848"/><path d="M548 372H584V384H548Z" fill="#9a6f26"/><path d="M548 372H584V375H548Z" fill="#f3d58a"/>`,
    knie = `<path d="M534 260H584V276H534Z" fill="#b5842f"/><path d="M534 260H584V264H534Z" fill="#fbe3a4"/><path d="M570 264H584V276H570Z" fill="#7a5320"/><path d="M539 276H579V304Q559 314 539 304Z" fill="#b7b0a5"/><path d="M539 276H549V308Q543 307 539 304Z" fill="#ece6db"/><path d="M568 276H579V304Q574 307 568 309Z" fill="#6e6a66"/>`;
  /* Tonarm: Rohr vom Knie zur Schalldose, für jede Stellung neu gerechnet */
  function arm(r, hub) {
    const [X, Y] = nadelort(r), n = eben(X, Y, TELLER + 2 + hub * 20), S = [n[0] + 7, n[1] - 42], B = [S[0] + 3, S[1] - 6], C = [JX - 14, B[1] - 26 + (JY - B[1]) * .1], a = [], b = [], l1 = [], l2 = [], s1 = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12, u = 1 - t, x = u * u * JX + 2 * u * t * C[0] + t * t * B[0], y = u * u * (JY + 6) + 2 * u * t * C[1] + t * t * B[1], dx = 2 * u * (C[0] - JX) + 2 * t * (B[0] - C[0]), dy = 2 * u * (C[1] - JY - 6) + 2 * t * (B[1] - C[1]), l = hypot(dx, dy), nx = dy / l, ny = -dx / l, w = 13 - 5.5 * t; a.push([x + nx * w, y + ny * w]); b.push([x - nx * w, y - ny * w]); l1.push([x + nx * w * .55, y + ny * w * .55]); l2.push([x + nx * w * .1, y + ny * w * .1]); s1.push([x - nx * w * .45, y - ny * w * .45]); }
    const oben = ([, y1], [, y2]) => y1 < y2, hell = oben(a[8], b[8]) ? a : b;
    return { S, n, rohr: weg([...a, ...b.slice().reverse()]), licht: weg([...(hell === a ? [...l1, ...l2.reverse()] : [...s1, ...l2.reverse()])]), schatten: weg([...(hell === a ? [...s1, ...b.reverse()] : [...l1, ...a.reverse()])]), boden: eben(X + 6, Y + 6, TELLER) };
  }
  const schalldose = `<path d="M1 28L-7 42L-6 43.500L4 30Z" fill="#8f8a84"/><path class="nadel" d="M-5.500 40L-8 43" stroke="#f4f1ea" stroke-width="2.200" stroke-linecap="round"/><ellipse cx="-9" rx="17" ry="31" fill="#5d5955"/><path d="M-9 -31H0V31H-9Z" fill="#8f8a84"/><path d="M-9 -31H0V-25H-9Z" fill="#e4ded3"/><path d="M-9 20H0V31H-9Z" fill="#5d5955"/><ellipse rx="17" ry="31" fill="#e0b04e"/><ellipse cx=".8" cy="1.500" rx="15.500" ry="29" fill="#9a6f26"/><ellipse rx="13" ry="25" fill="#cfc7b0"/><path d="M-13 0A13 25 0 0 1 4 -23.800L-7 20Q-13 12 -13 0Z" fill="#e9e3d0"/><path d="M-1.600 0H1.600L3 34H-1Z" fill="#5d5955"/><circle r="4" fill="#5d5955"/><circle cx="-1" cy="-1" r="2" fill="#e4ded3"/>`;
  const huellebild = `<g transform="rotate(-5 60 590)"><path d="M8 376H190V592H8Z" fill="#c9a86d"/><path d="M4 372H186V588H4Z" fill="#ead6a6"/><path d="M4 372H186V375H4Z" fill="#fff4d2"/><path d="M4 372H7V588H4Z" fill="#fff4d2"/>
      <path d="M16 384H174V576H16Z" fill="#1d5c63"/><g fill="#e9552f" clip-path="url(#grammophon-h)">${Array.from({ length: 7 }, (_, i) => { const a = PI * (1.06 + i * .125); return `<path d="M95 480L${z1(95 + 110 * cos(a))} ${z1(480 + 110 * sin(a))}L${z1(95 + 110 * cos(a + .2))} ${z1(480 + 110 * sin(a + .2))}Z"/>`; }).join('')}</g>
      <path d="M4 372H186V384H4ZM4 384H16V588H4Z" fill="#ead6a6"/><path d="M4 372H186V375H4Z" fill="#fff4d2"/><path d="M4 372H7V588H4Z" fill="#fff4d2"/><circle cx="95" cy="480" r="46" fill="#ead6a6"/><circle cx="96.500" cy="481.500" r="40" fill="#9b7f4a"/><circle cx="95" cy="480" r="40" fill="#1c1a1f"/><circle cx="95" cy="480" r="30" fill="#e9552f"/><path d="M65 480A30 30 0 0 1 125 480Z" fill="#f6e3b4"/><circle cx="95" cy="480" r="4" fill="#1c1a1f"/>
      <path d="M22 540H100V545H22ZM22 551H78V555H22Z" fill="#ead6a6"/></g>`;
  const dosenbild = `<path d="M40 598L112 598L124 600H44Z" fill="rgba(0,0,0,.22)"/><path d="M36 577H104V598H36Z" fill="#b83a22"/><path d="M94 577H104V598H94Z" fill="#7a2413"/><path d="M36 594H104V598H36Z" fill="#7a2413"/><path d="M46 582H84V592H46Z" fill="#f6e3b4"/><path d="M52 588L78 585.500V588.500Z" fill="#3a3338"/>
      <g class="deckel"><path d="M33 570H107V579H33Z" fill="#e0b04e"/><path d="M33 570H107V572.500H33Z" fill="#fbe3a4"/><path d="M97 572H107V579H97Z" fill="#9a6f26"/></g>`;

  const mini = (() => {
    const [st, sl, gx, gy] = kurbelstange(-.9), a = arm(120, 0);
    return `<svg viewBox="0 0 240 200" aria-hidden="true"><g transform="translate(0.500 2) scale(.33)"><path d="M150 592H560L640 598H190Z" fill="rgba(0,0,0,.22)"/>${kasten('grammophon-m', false)}${teller(false)}${etikett(false)}</g>${halter}${kurbelfuss}<path d="${st}" fill="#8f8a84"/><path d="${sl}" fill="#e4ded3"/><g transform="translate(${z1(gx)} ${z1(gy)})"><path d="M-2 -11H50Q56 0 50 11H-2Z" fill="#2a2024"/><path d="M-2 -11H50L52 -6H-2Z" fill="#75616a"/></g>${kurbelnabe}${trichter(false)}${knie}<path d="${a.rohr}" fill="#8f8a84"/><path d="${a.licht}" fill="#ece6db"/><g transform="translate(${z1(a.S[0])} ${z1(a.S[1])})">${schalldose}</g></g></svg>`;
  })();

  const TITEL = 'Kurbelfox', LAUT = .42;
  Museum.exponat({
    id: 'grammophon', name: 'Grammophon',
    zeit: 'Trichtergerät um 1920, als Koffer verbreitet bis in die frühen 1950er',
    bedienung: 'Zieh rechts die Kurbel auf, löse vorn links die Bremse und setz den Tonarm auf die Platte. Du kannst die Platte mit dem Finger bremsen oder schieben und nachkurbeln, wenn die Musik müde wird.',
    schild: { 
      was: 'Das Grammophon spielt Musik ganz ohne Strom: Eine Feder dreht die Platte, ein Trichter macht sie laut. Schallplatten und Radio trugen in den 1920ern Tanzmusik wie den Foxtrott in den Alltag vieler Menschen. Eine Seite dauerte gut drei Minuten, dann war meist eine neue Stahlnadel fällig, und die gab es in Dosen zu 100 oder 200 Stück.',
      ende: 'Schon ab etwa 1910 galten die großen Trichter als unfein und verschwanden nach und nach im Gehäuse. Seit Ende der 1920er wurden Platten immer öfter elektrisch abgetastet, nur Koffergrammophone hielten sich bis in die frühen 1950er. Dann kam die Vinylplatte, deren weiche Rillen eine Stahlnadel zerstört, und in der Bundesrepublik endete 1958 die Produktion der Schellackplatten, in der DDR 1961.',
      klang: 'Die Rille schüttelt die Nadel, die Nadel rüttelt an einer Membran in der Schalldose, und der Trichter trägt das Zittern ins Zimmer. Er lässt nur die Mitte durch: Bei Messungen an alten Geräten blieb unter 100 bis 300 und über 1900 bis 2800 Hertz kaum etwas übrig. Die Platte besteht bis zu zwei Dritteln aus Füllstoffen wie Schiefermehl, sie rauscht, schleift die Nadel ab, und jeder Kratzer knackt einmal pro Umdrehung, also alle 0,77 Sekunden. Ein Fliehkraftregler hält das Tempo, bis die Feder zu schwach wird, dann sinken Tempo und Tonhöhe gemeinsam.'
    },
    quellen: [
      { titel: 'Wikipedia: Grammophon (Federwerk, Fliehkraftregler, Nadeln, Trichter, Koffergeräte)', url: 'https://de.wikipedia.org/wiki/Grammophon' },
      { titel: 'Deutschlandmuseum: Parlophon-Trichtergrammophon, um 1920', url: 'https://www.deutschlandmuseum.de/en/?p=7369' },
      { titel: 'Bundeszentrale für politische Bildung: Roaring Twenties, Schlager und Tanz auf Schallplatte', url: 'https://www.bpb.de/themen/zeit-kulturgeschichte/sound-des-jahrhunderts/210142/roaring-twenties/' },
      { titel: 'Paul C. Edie: Fundamentals of Acoustic Horns, Messungen an Victrola-Trichtern', url: 'https://victor-victrola.com/victrola%20horns.htm' },
      { titel: 'Victor-Victrola Page: Wie oft man kurbelt, und dass man während der Platte nachkurbeln kann', url: 'https://victor-victrola.com/how%20many%20turns%20of%20the%20crank%20should%20be%20made.htm' },
      { titel: 'City of London Phonograph and Gramophone Society: The Spring Motor', url: 'http://www.clpgs.org.uk/the-spring-motor.html' },
      { titel: 'Schweizer Patent 122104 von 1926: Unterdrückung des Regulatorgeräusches bei Grammophonen', url: 'https://patents.google.com/patent/CH122104A/de' },
      { titel: 'Wikipedia: Phonograph record (78 U/min, Füllstoffe, Verschleiß der Nadeln, hängende Rille)', url: 'https://en.wikipedia.org/wiki/Phonograph_record' },
      { titel: 'Deutsches Patent 856366 der Grammophon-Gesellschaft von 1949: Grundgeräusch der Schellackplatte', url: 'https://patents.google.com/patent/DE856366C/de' },
      { titel: 'Wikipedia: Schallplatte (Ende der Schellackplatte 1958 und 1961)', url: 'https://de.wikipedia.org/wiki/Schallplatte' },
      { titel: 'Wikipedia: History of sound recording (Tuba und Holzblock bei Aufnahmen ohne Mikrofon)', url: 'https://en.wikipedia.org/wiki/History_of_sound_recording' }
    ],
    mini,

    /* Nadel setzt auf, zwei Takte Foxtrott, dann läuft die Feder ab. */
    probe(k, t) {
      const w = schallweg(k), q = k.merke(k.ctx.createBufferSource()), g = k.ctx.createGain(), a = VOR + 12 * TAKT - .06;
      q.buffer = puffer(ausschnitt(a, 3)); w.ein.gain.value = LAUT; aufsetzen(k, t, w.ein, .3);
      q.playbackRate.setValueAtTime(1, t); q.playbackRate.setValueAtTime(1, t + 1.75); q.playbackRate.linearRampToValueAtTime(.34, t + 2.7);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .02); g.gain.setValueAtTime(1, t + 1.75); g.gain.linearRampToValueAtTime(.45, t + 2.6); g.gain.linearRampToValueAtTime(0, t + 2.75);
      q.connect(g).connect(w.ein); q.start(t + .01); q.stop(t + 2.8); return 2.85;
    },
    aufbau
  });

  /* ---------- Das Gerät im Raum ---------- */
  const DT = .02, VORLAUF = .07, ZAEHNE = 12, AUFZUG = 14, LAUFZEIT = 70, KNAPP = .2;   // eine volle Feder: 14 Kurbeldrehungen, gut eine Minute Musik
  function aufbau(buehne, k) {
    const ruhig = matchMedia('(prefers-reduced-motion:reduce)');
    const fork = (() => { const [X, Y] = nadelort(RUHE), [x, y] = eben(X, Y); return `<path d="M${z1(x - 11)} ${z1(y - 1)}H${z1(x + 11)}V${z1(y + 4)}H${z1(x - 11)}Z" fill="#7a5320"/><path d="M${z1(x - 3)} ${z1(y - 24)}H${z1(x + 3)}V${z1(y + 1)}H${z1(x - 3)}Z" fill="#d9a848"/><path d="M${z1(x - 9)} ${z1(y - 32)}H${z1(x - 5)}V${z1(y - 25)}H${z1(x + 5)}V${z1(y - 32)}H${z1(x + 9)}V${z1(y - 21)}H${z1(x - 9)}Z" fill="#e0b04e"/>`; })();
    const [BX, BY] = eben(-166, 172), phiS = SPRUNG / TR % 1, [sx, sy] = nadelort(radius(SPRUNG)), beta = atan2(sy, sx) - phiS * TAU;
    const riss = (() => { const p = []; for (let i = 0; i <= 7; i++) { const r = R - i * (R - radius(SPRUNG) + 3) / 7, a = beta + [0, .012, -.006, .014, .002, .018, .004, .01][i]; p.push(`${z1(r * cos(a))} ${z1(r * sin(a))}`); } return 'M' + p.join('L'); })();
    buehne.innerHTML = `<p class="tipp" aria-live="polite"></p><svg viewBox="0 0 740 600" role="group" aria-label="Trichtergrammophon">
      <path d="M150 590H566L700 600H176Z" fill="rgba(0,0,0,.22)"/>
      <g class="rand">${huellebild}</g>
      <g class="holz" role="button" tabindex="0" aria-label="An den Holzkasten klopfen">${kasten('grammophon', true)}</g><clipPath id="grammophon-h"><path d="M16 384H174V576H16Z"/></clipPath><clipPath id="grammophon-f"><path d="M165 490H487V549H165Z"/></clipPath>
      <g class="platte" role="button" tabindex="0" aria-label="Platte mit dem Finger bremsen. Leertaste halten bremst, Pfeiltasten schieben.">${teller(true)}
        <g class="dreh">${etikett(true)}<path d="${riss}" fill="none" stroke="#a9a3b0" stroke-width="1.700" vector-effect="non-scaling-stroke"/><path d="M-96 -92A133 133 0 0 1 -60 -119" fill="none" stroke="#4a4651" stroke-width="2"/><path d="M40 118A125 125 0 0 0 70 103" fill="none" stroke="#4a4651" stroke-width="1.600"/></g>
        <circle r="6" fill="#5d5955"/></g><path d="M${MX - 4} ${MY - TELLER - 13}H${MX + 4}V${MY - TELLER}H${MX - 4}Z" fill="#b7b0a5"/><path d="M${MX - 4} ${MY - TELLER - 13}H${MX - 1}V${MY - TELLER}H${MX - 4}Z" fill="#f4f1ea"/><ellipse cx="${MX}" cy="${MY - TELLER - 13}" rx="4" ry="1.800" fill="#f4f1ea"/></g>
      <g class="bremse" role="switch" tabindex="0" aria-label="Bremse" aria-checked="true"><ellipse class="fang" cx="${z1(BX + 14)}" cy="${z1(BY - 6)}" rx="50" ry="44"/><ellipse cx="${z1(BX)}" cy="${z1(BY + 2)}" rx="16" ry="6.500" fill="#6f3818"/><g class="hebel"><path d="M-6 -4L34 -16L37 -9L-3 5Z" fill="#8f8a84"/><path d="M-6 -4L34 -16L35 -13.500L-5 -1Z" fill="#e4ded3"/><path d="M30 -22L44 -25L46 -10L33 -7Z" fill="#7c2436"/><path d="M30 -22L44 -25L44.600 -21.500L31 -18.500Z" fill="#b8475c"/></g><ellipse cx="${z1(BX)}" cy="${z1(BY - 2)}" rx="10" ry="5.500" fill="#5d5955"/><ellipse cx="${z1(BX - .5)}" cy="${z1(BY - 4)}" rx="9" ry="4.800" fill="#c9c2b6"/><g class="knauf"><path d="M-3 -18H3V0H-3Z" fill="#8f8a84"/><circle cy="-22" r="8.500" fill="#2a2024"/><circle cx="-2.500" cy="-24.500" r="3" fill="#75616a"/></g></g>
      ${fork}${halter}${kurbelfuss}
      <g class="kurbel" role="slider" tabindex="0" aria-label="Kurbel, zieht die Feder auf" aria-valuemin="0" aria-valuemax="100" aria-valuenow="10"><ellipse class="fang" cx="${KX + 24}" cy="${KY}" rx="68" ry="92"/>${kurbelteile}${kurbelnabe}</g>
      ${trichter(true)}${knie}
      <ellipse class="armschatten" rx="26" ry="8" fill="#000" opacity=".35"/>
      <g class="arm" role="slider" tabindex="0" aria-label="Tonarm" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><path class="fang rohrfang"/><path class="rohr" fill="#8f8a84"/><path class="rohr-s" fill="#5d5955"/><path class="rohr-l" fill="#f4f1ea"/><g class="dose"><ellipse class="fang" cx="-3" cy="2" rx="46" ry="46"/>${schalldose}</g></g>
      <g class="rand nadeln" role="button" tabindex="0" aria-label="Nadeldose: neue Stahlnadel einsetzen"><path class="fang" d="M24 518H116V602H24Z"/>${dosenbild}</g></svg>`;
    const $ = s => buehne.querySelector(s), svg = $('svg'), tipp = $('.tipp'), gDreh = $('.dreh'), gArm = $('.arm'), gKurbel = $('.kurbel'), gPlatte = $('.platte'), gBremse = $('.bremse'), gHebel = $('.hebel'), gKnauf = $('.knauf'), gDeckel = $('.deckel'), dose = $('.dose'), nadelbild = $('.dose .nadel');
    const rohr = $('.rohr'), rohrS = $('.rohr-s'), rohrL = $('.rohr-l'), rohrFang = $('.rohrfang'), schatten = $('.armschatten'), stange = $('.stange'), stangeL = $('.stange-l'), griff = $('.griff');

    /* F: Federspannung, w: Drehzahl (1 = 78 U/min), th: Umdrehungen, u: Stelle in der Rille (Sekunden bei 78) oder null, r: Radius der Nadel */
    const Z = { F: .1, bremse: true, w: 0, eff: 0, th: .3, u: null, r: RUHE, hub: .55, kw: -1.05, zahn: 0, stumpf: 0, finger: null, landen: 0, haenger: 0, hopser: -9, raffer: 1, vorher: 0, eile: 0 };
    let E = null, quelle = null, laeuft = false, ts = 0, verlauf = [], armzug = null, kurbelzug = null, tasteKurbel = false, demo = false, bilder = 0, knall = 0, falsch = 0;
    const hubziel = () => Z.u !== null ? 0 : Z.r === RUHE && !armzug ? .55 : Z.landen ? 0 : 1;

    /* ---- Ton ---- */
    function motor() {
      if (E && E.bus === k.aus) return E;
      const c = k.ctx, s = schallweg(k), tempo = c.createGain(), r = k.rauschen('rosa'), b1 = c.createBiquadFilter(), b2 = c.createBiquadFilter(), am = c.createGain(), g = c.createGain(), lfo = k.merke(c.createOscillator()), tiefe = c.createGain(), zahnrad = k.merke(c.createOscillator()), zg = c.createGain(), rf = k.rauschen('rosa'), bf = c.createBiquadFilter(), gf = c.createGain();
      tempo.gain.value = pow(abs(Z.eff), .7); s.ein.gain.value = LAUT; tempo.connect(s.ein);
      b1.type = b2.type = bf.type = 'bandpass'; b1.Q.value = 2.5; b2.Q.value = 3; bf.Q.value = .8; bf.frequency.value = 600; g.gain.value = gf.gain.value = 0; tiefe.gain.value = .45; am.gain.value = .55; zahnrad.type = 'triangle'; zg.gain.value = .05;
      r.connect(b1).connect(am); r.connect(b2).connect(am); lfo.connect(tiefe).connect(am.gain); zahnrad.connect(zg).connect(am); am.connect(g); g.connect(k.aus); g.connect(k.hall('zimmer', .14)); rf.connect(bf).connect(gf).connect(k.aus);
      r.start(); rf.start(); lfo.start(); zahnrad.start();
      return (E = { bus: k.aus, weg: s, tempo, still() { g.gain.setTargetAtTime(0, c.currentTime, .02); for (const q of [r, rf, lfo, zahnrad]) q.stop(c.currentTime + .15); E = null; },
        stell() { const t = c.currentTime, w = max(.02, abs(Z.w)); for (const [p, v] of [[b1.frequency, 540 * w], [b2.frequency, 1280 * w], [lfo.frequency, 15.6 * w], [zahnrad.frequency, 187 * w], [g.gain, .13 * pow(w, 1.4)], [s.stumpf.gain, .34 * pow(Z.stumpf, 1.6)], [s.ein.gain, LAUT * (1 - .25 * pow(Z.stumpf, 1.6))], [gf.gain, Z.finger ? .16 * min(1.5, abs(Z.w - Z.finger.w)) : 0]]) p.setTargetAtTime(v, t, .03); } });
    }
    function starte(t) {
      const c = k.ctx, vor = Z.eff >= 0, q = k.merke(c.createBufferSource()), g = c.createGain(); q.buffer = vor ? fertig.vor : fertig.rueck; Z.u = klemme(Z.u, .02, U - .01);
      let grenze = Infinity; if (vor) { grenze = Z.u < SPRUNG ? SPRUNG : U; q.loop = true; q.loopEnd = grenze; q.loopStart = grenze - TR; }
      q.playbackRate.setValueAtTime(abs(Z.eff), t); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .005); q.connect(g).connect(E.tempo); q.start(t, vor ? Z.u : U - Z.u);
      quelle = { q, g, vor, grenze, rate: q.playbackRate };
    }
    function stoppe(t) { if (!quelle) return; const { q, g } = quelle; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(1, t); g.gain.linearRampToValueAtTime(0, t + .008); q.stop(t + .02); quelle = null; }

    /* ---- Werk: rechnet dem Ton in kleinen Schritten voraus ---- */
    function voran(dx, t) {
      Z.th += dx / TR; if (Z.u === null) return; Z.u += dx;
      if (quelle && Z.u >= quelle.grenze) { Z.u -= TR; if (quelle.grenze === SPRUNG) { Z.haenger++; Z.hopser = t; } }
      Z.u = klemme(Z.u, .02, U); Z.stumpf = min(1, Z.stumpf + abs(dx) / U);
    }
    function schritt(t) {
      const knapp = Z.u !== null ? KNAPP : KNAPP * .7; let ziel = Z.bremse || Z.F <= 0 ? 0 : min(1, pow(Z.F / knapp, .7)); if (ziel < .13) ziel = 0;
      if (Z.finger) { const f = Z.finger; if (!f.fest && performance.now() - f.zuletzt > 70) f.w = 0; const mu = (1.5 + 8 * min(1, (performance.now() - f.seit) / 450)) * DT; Z.w += klemme(f.w - Z.w, -mu, mu); }
      else if (Z.bremse) Z.w -= klemme(Z.w, -2.3 * DT, 2.3 * DT); else { Z.w += (ziel - Z.w) * DT / (ziel > Z.w ? .5 : .8); if (!ziel && Z.w < .03) Z.w = 0; }
      Z.F = klemme(Z.F - Z.w * DT / LAUFZEIT * Z.raffer, 0, 1);
      const alt = Z.eff; Z.eff = Z.w * (1 + .0035 * sin(TAU * Z.th) + .0012 * sin(TAU * Z.th * 6.3));
      if (Z.landen && t >= Z.landen) { Z.landen = 0; if (Z.r > RA + 5) { Z.r = RUHE; ablage(k, t); } else { const n = klemme(round(stelle(Z.r) / TR - (Z.th % 1 + 1) % 1), 0, RILLEN - 1); Z.u = (n + (Z.th % 1 + 1) % 1) * TR; Z.haenger = 0; aufsetzen(k, t, E.weg.ein, abs(Z.w) > .05 ? .32 : .16); } }
      if (quelle && (abs(Z.eff) < .004 || quelle.vor !== Z.eff >= 0)) stoppe(t);
      if (!quelle && fertig && Z.u !== null && abs(Z.eff) > .006 && !(Z.eff < 0 && Z.u < .05)) starte(t);
      if (quelle) quelle.rate.linearRampToValueAtTime(min(4, abs(Z.eff)), t + DT);
      E.tempo.gain.linearRampToValueAtTime(min(1.1, pow(abs(Z.eff), .7)), t + DT);
      voran((alt + Z.eff) / 2 * DT, t); verlauf.push([t + DT, Z.th, Z.u === null ? Z.r : radius(Z.u)]); if (verlauf.length > 60) verlauf.splice(0, 20);
    }
    function wach() { motor(); falsch = 0; if (laeuft) return; laeuft = true; ts = 0; verlauf = []; k.bild(bild); }
    function bild() {
      const jetzt = k.jetzt; motor();
      if (ts < jetzt) { if (ts) voran((jetzt + .004 - ts) * Z.eff, jetzt); ts = jetzt + .004; E.tempo.gain.setValueAtTime(pow(abs(Z.eff), .7), ts); if (quelle) quelle.rate.setValueAtTime(abs(Z.eff), ts); }
      while (ts < jetzt + VORLAUF) { schritt(ts); ts += DT; }
      E.stell(); const h = hubziel(); Z.hub += (h - Z.hub) * .34; if (abs(h - Z.hub) < .01) Z.hub = h;
      zeichne(); if (++bilder % 12 === 0) rat();
      if (Z.w || Z.finger || Z.landen || Z.hub !== h || armzug) return true;
      stoppe(jetzt); E.still(); laeuft = false; rat(); return false;
    }
    function zeichne() {
      let th = Z.th, r = Z.u === null ? Z.r : radius(Z.u), hub = Z.hub;
      if (laeuft && verlauf.length) { const h = k.hoerzeit; let i = verlauf.length - 1; while (i > 0 && verlauf[i][0] > h) i--; const a = verlauf[i], b = verlauf[i + 1] || a, q = b === a ? 0 : klemme((h - a[0]) / (b[0] - a[0]), 0, 1); th = a[1] + (b[1] - a[1]) * q; if (Z.u !== null) r = a[2]; if (!ruhig.matches && Z.u !== null) { const d = h - Z.hopser; hub += (d > 0 && d < .4 ? .45 * exp(-d * 16) : 0) + .05 * sin(TAU * th) * min(1, abs(Z.w)); } }
      gDreh.setAttribute('transform', `rotate(${((th % 1) * 360).toFixed(1)})`);
      const a = arm(r, hub); rohr.setAttribute('d', a.rohr); rohrFang.setAttribute('d', a.rohr); rohrS.setAttribute('d', a.schatten); rohrL.setAttribute('d', a.licht); dose.setAttribute('transform', `translate(${z1(a.S[0])} ${z1(a.S[1])})`);
      schatten.setAttribute('cx', z1(a.boden[0])); schatten.setAttribute('cy', z1(a.boden[1])); Z.nx = a.n[0];
    }
    function zeichneKurbel() { const [a, b, x, y] = kurbelstange(Z.kw); stange.setAttribute('d', a); stangeL.setAttribute('d', b); griff.setAttribute('transform', `translate(${z1(x)} ${z1(y)})`); }
    function zeichneBremse() { gHebel.setAttribute('transform', `translate(${z1(BX)} ${z1(BY - 3)}) rotate(${Z.bremse ? -4 : 32})`); gKnauf.setAttribute('transform', `translate(${z1(BX + (Z.bremse ? -3 : 3))} ${z1(BY - 5)}) rotate(${Z.bremse ? -14 : 16})`); gBremse.setAttribute('aria-checked', Z.bremse); }

    /* ---- Was der Raum dazu sagt ---- */
    function rat() {
      const hin = Z.u !== null, F = Z.F; let s;
      if (falsch > performance.now()) s = 'Andersherum: Die Klinke hält das Werk fest, damit die Feder nicht zurückschnellt.';
      else if (kurbelzug || tasteKurbel) s = F >= 1 ? 'Stramm. Das reicht hier für gut eine Minute, damals für eine ganze Plattenseite.' : F > .55 ? 'Hörst du, wie die Feder strammer wird?' : 'Weiter, bis sie stramm ist.';
      else if (hin && Z.haenger > 1 && Z.w > .1) s = 'Die Platte hat einen Sprung, die Nadel hängt fest. Stups den Tonarm an.';
      else if (hin && Z.u > U - TR * 1.5 && Z.w > .1) s = 'Die Seite ist zu Ende. Heb den Tonarm ab.';
      else if (!Z.bremse && F < KNAPP * .85 && (Z.w > 0 || F < .03)) s = Z.w > .05 ? hin ? 'Die Feder läuft ab. Kurbel nach, während die Musik spielt.' : 'Die Feder läuft ab. Kurbel nach.' : 'Die Feder ist abgelaufen. Dreh die Kurbel rechts.';
      else if (Z.bremse) s = F < .3 ? 'Dreh rechts die Kurbel und zieh die Feder auf.' : hin ? 'Die Nadel liegt schon auf. Löse vorn links die Bremse.' : 'Löse vorn links die Bremse.';
      else if (!hin) s = 'Setz den Tonarm auf die Platte, wohin du magst.';
      else if (Z.stumpf > .9) s = 'Die Nadel ist stumpf und schnarrt. In der roten Dose liegen neue.';
      else if (Z.u > U * .55) s = 'Den Bass bläst eine Tuba, und statt der Trommel klopft ein Holzblock. Beides kam bei Aufnahmen ohne Mikrofon vor.';
      else s = `Du hörst den „${TITEL}“, für dieses Museum geschrieben.`;
      if (tipp.textContent !== s) tipp.textContent = s;
      const p = round(F * 100); if (+gKurbel.getAttribute('aria-valuenow') !== p) { gKurbel.setAttribute('aria-valuenow', p); gKurbel.setAttribute('aria-valuetext', p < 3 ? 'Feder schlaff' : p < 35 ? 'Feder kaum gespannt' : p < 75 ? 'Feder halb gespannt' : p < 100 ? 'Feder fast stramm' : 'Feder stramm'); }
      const o = hin ? round(Z.u / U * 100) : 0; gArm.setAttribute('aria-valuenow', o); gArm.setAttribute('aria-valuetext', hin ? `auf der Platte, ${o} Prozent` : Z.r === RUHE ? 'auf der Ablage' : 'angehoben');
    }

    /* ---- Kurbel ---- */
    function kurbeln(d) {
      if (Z.F >= 1) { if (performance.now() - knall > 700) { knall = performance.now(); anschlag(k, k.jetzt + .01); rat(); } return; }
      Z.kw = (Z.kw + d) % TAU; Z.F = min(1, Z.F + d / TAU / AUFZUG); const vor = Z.zahn; Z.zahn += d / TAU * ZAEHNE; const n = floor(Z.zahn) - floor(vor), t = k.jetzt + .008;
      for (let i = 0; i < min(n, 4); i++) { zahn(k, t + i * .02, Z.F); if (random() < .1 + .22 * Z.F && Z.F > .22) knarz(k, t + i * .02 + .012, Z.F, .8); }
      zeichneKurbel(); if (++bilder % 6 === 0) rat();
    }
    const ort = e => { const m = svg.getScreenCTM(); return [(e.clientX - m.e) / m.a, (e.clientY - m.f) / m.d]; };
    const kurbelwinkel = e => { const [x, y] = ort(e); return atan2((y - KY) / KRY, (x - KX - 14) / 46); }, drall = (a, b) => ((a - b + PI) % TAU + TAU) % TAU - PI;
    const greife = (el, fn) => el.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); el.focus({ preventScroll: true }); try { el.setPointerCapture(e.pointerId); } catch {} el.classList.add('zieht'); fn(e); });
    const ende = (el, fn) => { for (const a of ['pointerup', 'pointercancel']) el.addEventListener(a, e => { el.classList.remove('zieht'); fn(e, a === 'pointercancel'); }); };
    greife(gKurbel, e => { presse(); kurbelzug = { w: kurbelwinkel(e), zurueck: 0 }; rat(); });
    const punkte = (e, fn) => { const l = e.getCoalescedEvents?.() || []; (l.length ? l : [e]).forEach(fn); };   // auch was zwischen zwei Bildern geschah
    gKurbel.addEventListener('pointermove', ev => { if (kurbelzug) punkte(ev, e => { const w = kurbelwinkel(e), d = drall(w, kurbelzug.w); kurbelzug.w = w; if (d > 0) { kurbelzug.zurueck = max(0, kurbelzug.zurueck - d); falsch = 0; kurbeln(d); } else { kurbelzug.zurueck -= d; if (kurbelzug.zurueck > 1.4) { kurbelzug.zurueck = 0; falsch = performance.now() + 2500; zahn(k, k.jetzt + .01, Z.F, 1.2); k.nach(2.6, rat); rat(); } } }); });
    ende(gKurbel, () => { if (!kurbelzug) return; kurbelzug = null; klinke(); });
    function klinke() { if (Z.F > .15 && Z.F < 1) { zahn(k, k.jetzt + .02, Z.F, .55); Z.kw -= .1; zeichneKurbel(); } rat(); }
    const KURBELT = ['ArrowRight', 'ArrowUp', 'Enter', ' '];
    gKurbel.addEventListener('keydown', e => { if (!KURBELT.includes(e.key)) return; e.preventDefault(); if (tasteKurbel) return; presse(); tasteKurbel = true; k.bild((s, d) => { if (!tasteKurbel) return false; kurbeln(min(d, .05) * 1.25 * TAU); }); rat(); });
    for (const a of ['keyup', 'blur']) gKurbel.addEventListener(a, () => { if (tasteKurbel) { tasteKurbel = false; klinke(); } });

    /* ---- Bremse ---- */
    function bremse(an) { if (Z.bremse === an) return; Z.bremse = an; hebel(k, k.jetzt + .01, !an); zeichneBremse(); presse(); wach(); rat(); }
    const tippen = (el, fn) => { el.addEventListener('click', fn); el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) fn(e); } }); };
    tippen(gBremse, () => bremse(!Z.bremse));

    /* ---- Tonarm ---- */
    function heb() { if (Z.u !== null) { Z.r = radius(Z.u); Z.u = null; motor(); stoppe(k.jetzt + .002); abheben(k, k.jetzt + .002, E.weg.ein); } Z.landen = 0; wach(); }
    function senke(s = .1) { motor(); Z.landen = k.jetzt + s; if (Z.r > RA + 5) Z.r = RUHE; presse(); wach(); }
    /* Anstoßen: Die Nadel springt ein, zwei Rillen weiter und kommt so auch aus dem Sprung frei. */
    function stups(n) { wach(); const t = max(ts, k.jetzt + .01); k.stoss({ t: k.jetzt + .01, dauer: .01, freq: 700, q: 1, pegel: .25 }); if (Z.u === null) return; if (abs(Z.w) > .03) ratsch(k, t, E.weg.ein, .3 * min(1, abs(Z.w))); stoppe(t); Z.u = klemme(Z.u + n * TR, .02, U - .02); if (n > 0 || Z.u > SPRUNG) Z.haenger = 0; Z.hopser = t; rat(); }
    const rAusX = x => { let a = RE, b = RUHE + 4; for (let i = 0; i < 16; i++) { const m = (a + b) / 2, [X, Y] = nadelort(m); if (eben(X, Y)[0] < x) a = m; else b = m; } return a; };
    const schwenke = (nach, s) => { const von = Z.r; return new Promise(r => k.bild(t => { const q = min(1, t / s); Z.r = von + (nach - von) * weich(q); if (q < 1) { zeichne(); return; } Z.r = nach; r(); return false; })); };
    greife(gArm, e => { presse(); armzug = { x: ort(e)[0] - Z.nx, sx: e.clientX, sy: e.clientY, zog: false }; });
    gArm.addEventListener('pointermove', e => { if (!armzug) return; if (!armzug.zog) { if (hypot(e.clientX - armzug.sx, e.clientY - armzug.sy) < 5) return; armzug.zog = true; heb(); } Z.r = rAusX(ort(e)[0] - armzug.x); if (!laeuft) wach(); });
    ende(gArm, async (e, ab) => { if (!armzug) return; const zog = armzug.zog; armzug = null; if (zog || (Z.u === null && Z.r !== RUHE)) return senke(); if (ab) return; auflegen(); });
    async function auflegen() { if (Z.u !== null) return stups(2); if (Z.eile) return; Z.eile = 1; Z.r = RUHE - .01; wach(); await schwenke(RA - .5, .7); Z.eile = 0; senke(); }
    let armuhr = null;
    gArm.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) { presse(); auflegen(); } return; }
      const d = { ArrowLeft: -6, ArrowDown: -6, ArrowRight: 6, ArrowUp: 6 }[e.key]; if (!d) return; e.preventDefault(); presse(); heb();
      Z.r = Z.r > RA + 1 ? (d < 0 ? RA - .5 : RUHE) : max(RE + .5, Z.r + d); if (Z.r > RA) Z.r = d > 0 ? RUHE : RA - .5; armuhr?.(); armuhr = k.nach(.28, () => senke(.08));
    });

    /* ---- Finger auf der Platte ---- */
    const plattenwinkel = e => { const [x, y] = ort(e), Y = (y - MY + TELLER) / KIPP, X = x - MX - SCHERE * Y; return [atan2(Y, X), hypot(X, Y)]; };
    greife(gPlatte, e => { presse(); const t = performance.now(); Z.finger = { w: 0, a: plattenwinkel(e)[0], zuletzt: t, seit: t }; k.stoss({ t: k.jetzt + .005, dauer: .02, freq: 380, q: .8, pegel: .2 }); wach(); });
    gPlatte.addEventListener('pointermove', ev => { const f = Z.finger; if (!f || f.fest) return; let dreh = 0, fern = 0; punkte(ev, e => { const [a, r] = plattenwinkel(e); dreh += drall(a, f.a); f.a = a; fern = r; }); const t = performance.now(), d = (t - f.zuletzt) / 1000; if (d < .004) { f.rest = (f.rest || 0) + dreh; return; } dreh += f.rest || 0; f.rest = 0; if (fern > 25) f.w = klemme(f.w * .35 + .65 * dreh / TAU * TR / min(d, .1), -3.5, 3.5); f.zuletzt = t; });
    ende(gPlatte, () => { Z.finger = null; });
    gPlatte.addEventListener('keydown', e => { const w = { ' ': 0, Enter: 0, ArrowLeft: -.8, ArrowDown: -.8, ArrowRight: 1.5, ArrowUp: 1.5 }[e.key]; if (w === undefined) return; e.preventDefault(); if (e.repeat) return; presse(); Z.finger = { w, fest: true, seit: performance.now() - 100 }; wach(); });
    for (const a of ['keyup', 'blur']) gPlatte.addEventListener(a, () => { if (Z.finger?.fest) Z.finger = null; });

    /* ---- Kasten und Nadeldose ---- */
    tippen($('.holz'), () => { klopfen(k, k.jetzt + .01); if (Z.u !== null && Z.w > .05) stups(random() < .6 ? 1 : -1); });
    tippen($('.nadeln'), async () => {
      if (Z.eile) return; Z.eile = 1; const weg = Z.u !== null || Z.r !== RUHE; if (weg) { heb(); await schwenke(RUHE - .01, .45); Z.r = RUHE; ablage(k, k.jetzt + .01); }
      nadeldose(k, k.jetzt + .05); gDeckel.setAttribute('transform', 'translate(-10 -13) rotate(-16 40 575)'); await k.warte(.62); nadelbild.setAttribute('stroke', '#ffffff'); Z.stumpf = 0; await k.warte(.42); gDeckel.removeAttribute('transform'); Z.eile = 0; rat();
    });

    /* Auf dem Telefon rückt alles an das Gerät heran. */
    new ResizeObserver(() => { const schmal = buehne.clientWidth <= 480; svg.setAttribute('viewBox', schmal ? '44 0 640 600' : '0 0 740 600'); buehne.querySelectorAll('.rand').forEach((g, i) => schmal ? g.setAttribute('transform', `translate(${i ? 30 : 64} 0)`) : g.removeAttribute('transform')); }).observe(buehne);
    zeichne(); zeichneKurbel(); zeichneBremse(); rat();

    const fahre = (s, fn) => new Promise(r => k.bild((t, d) => { fn(min(1, t / s), min(d, .05)); if (t < s) return; r(); return false; }));
    const drehe = (s, n) => { let war = 0; return fahre(s, q => { const x = q < 1 ? q - .04 * sin(TAU * 3 * q) : 1; if (x > war) { kurbeln((x - war) * n * TAU); war = x; } }); };
    return {
      async vorfuehren() {
        demo = true; presse(); if (Z.u !== null) heb(); if (Z.r !== RUHE) await schwenke(RUHE, .4); Z.r = RUHE; Z.landen = 0; Z.stumpf = min(Z.stumpf, .3); Z.vorher = Z.F; if (!Z.bremse) bremse(true);
        Z.F = min(Z.F, .08); tasteKurbel = true; await drehe(2.1, 4); tasteKurbel = false; klinke(); await k.warte(.25);
        bremse(false); await k.warte(.55); Z.r = RUHE - .01; await schwenke(radius(15.75), .75); senke(); await presse(); await k.warte(3.2);
        Z.raffer = 8; await k.warte(2.9); Z.raffer = 1; tasteKurbel = true; await drehe(1.5, 3); tasteKurbel = false; klinke(); await k.warte(1.3);
        heb(); await schwenke(RUHE, .55); Z.r = RUHE; ablage(k, k.jetzt + .01); bremse(true); await k.warte(.7); demo = false; Z.F = max(Z.F, Z.vorher); rat();
      },
      ruhe({ eingriff } = {}) {
        const lief = demo; demo = false; if (lief) Z.F = max(Z.F, Z.vorher); laeuft = false; quelle = E = null; ts = 0; verlauf = []; Z.raffer = 1; Z.eile = 0; Z.landen = 0; tasteKurbel = false; gDeckel.removeAttribute('transform');
        if (eingriff) { queueMicrotask(() => { if (Z.w || Z.hub !== hubziel()) wach(); if (Z.u === null && Z.r !== RUHE) k.nach(.5, () => { if (Z.u === null && Z.r !== RUHE && !armzug) senke(); }); rat(); }); return; }
        Z.finger = null; armzug = kurbelzug = null; Z.w = Z.eff = 0; Z.bremse = true; if (lief || Z.u === null) { Z.u = null; Z.r = RUHE; } Z.hub = hubziel(); falsch = 0; zeichne(); zeichneBremse(); rat();
      }
    };
  }
})();
