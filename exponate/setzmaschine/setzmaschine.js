/* Zeilensetzmaschine: Zeilenguss für Bleisatz. Matrizen fallen aus dem Magazin, werden gesammelt, ausgeschlossen, abgegossen und wieder abgelegt. */
(() => {
  'use strict';

  const zuf = (a, b) => a + Math.random() * (b - a), klemme = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), f1 = x => Math.round(x * 10) / 10;
  const weich = x => { x = klemme(x); return x * x * (3 - 2 * x); }, teilweg = (u, a, b) => weich((u - a) / (b - a)), misch = (a, b, x) => a + (b - a) * x;

  /* ------------------------------------------------------------------ Klang
     Vorbild ist eine Aufnahme von 2014 (Quelle unten): Grundtakt 0,27 s mit Zwischenschlag, Brummband um 450 Hz, Moden der Matrizen
     bei 1,3 / 1,7 / 4,8 / 6,1 / 8,4 / 9 bis 9,7 / 12 kHz, je Matrize ein Bündel aus drei bis fünf Schlägen in 60 bis 100 ms.
     moden = [Hz, Pegel, Zeitkonstante in ms], rausch = [Filterfrequenz, Güte, Pegel, Zeitkonstante in ms, tief?], ab = Versatz in ms. */
  const MESSING = [[1335, .13, 20], [1744, .2, 19], [2960, .28, 18], [4823, .44, 20], [6115, .4, 22], [8419, .27, 18], [9350, .19, 16], [12200, .08, 10]];
  const leiser = (m, f) => m.map(([a, b, c]) => [a, b * f, c]);
  const TEILE = {
    finger:   { ms: 60,  n: 5, s: [{ rausch: [[1500, .8, .6, 2.5, 1]], moden: [[310, .4, 8], [880, .35, 6], [1720, .16, 5]] }] },
    ausloesung: { ms: 60, n: 6, s: [{ rausch: [[3600, 1, .7, 1.4]], moden: [[861, .2, 8], [1723, .3, 8], [3660, .3, 7]] }, { ab: 9, g: .5, rausch: [[2900, 1, .6, 1.2]], moden: [[2450, .3, 7]] }] },
    band:     { ms: 60,  n: 6, s: [{ rausch: [[2600, .9, .7, 2.6]], moden: [[1240, .3, 9], [2700, .3, 8], [4823, .25, 8]] }] },
    matrize:  { ms: 260, n: 14, s: [
      { streu: .06, rausch: [[6200, .8, .9, 5], [3000, .8, .5, 5]], moden: MESSING },
      { ab: 23, g: .72, streu: .06, rausch: [[5200, .9, .7, 5]], moden: MESSING },
      { ab: 50, g: .85, streu: .06, rausch: [[4200, .8, .8, 6]], moden: [...MESSING, [640, .12, 16]] },
      { ab: 84, g: .3, streu: .06, rausch: [[5600, 1, .6, 3]], moden: leiser(MESSING, .8) }] },
    keil:     { ms: 420, n: 5, s: [{ rausch: [[3300, .8, .9, 4], [1500, .8, .5, 6]], moden: [[742, .3, 34], [1280, .34, 40], [2110, .3, 52], [3340, .26, 60], [4790, .14, 48]] }, { ab: 31, g: .55, rausch: [[2800, .9, .7, 3]], moden: [[1280, .3, 30], [2110, .32, 44], [3340, .2, 40]] }, { ab: 70, g: .3, moden: [[2110, .3, 36], [3340, .24, 36]] }] },
    fach:     { ms: 150, n: 12, s: [{ streu: .08, rausch: [[4100, .8, .8, 3.5]], moden: [[1421, .24, 14], [1895, .3, 14], [2498, .26, 13], [3833, .34, 13], [4565, .3, 12], [5383, .26, 11], [7063, .2, 10], [8786, .12, 8]] }, { ab: 24, g: .42, streu: .08, rausch: [[3600, 1, .6, 2.5]], moden: [[1895, .3, 10], [3833, .3, 10], [5383, .2, 8]] }] },
    heber:    { ms: 60,  n: 6, s: [{ rausch: [[3300, 1, .5, 2]], moden: [[452, .3, 11], [861, .28, 9], [1723, .3, 8], [4823, .2, 8]] }] },
    glocke:   { ms: 1500, n: 2, trieb: .2, s: [{ g: .3, rausch: [[3200, 1, .7, 1.2]] }, { ab: .5, streu: .004, moden: [[2640, .5, 260], [2652, .36, 230], [6380, .05, 90], [4210, .06, 60], [1320, .05, 60]] }] },
    hebel:    { ms: 320, n: 3, s: [{ rausch: [[1500, .8, .9, 7], [3000, .8, .5, 4]], moden: [[212, .5, 26], [463, .4, 22], [1080, .34, 18], [2230, .24, 14]] }, { ab: 62, g: .7, rausch: [[2100, .8, .8, 6]], moden: [[592, .4, 20], [1389, .34, 18], [2960, .2, 12]] }, { ab: 118, g: .5, rausch: [[2400, .8, .8, 5]], moden: [[775, .34, 16], [1820, .3, 14]] }] },
    schlitten:{ ms: 420, n: 3, s: [{ rausch: [[2600, .5, 1.3, 5], [900, .7, .8, 10, 1]], moden: [[129, .5, 44], [388, .42, 34], [678, .4, 30], [1087, .42, 28], [1389, .34, 26], [2830, .2, 18], [6115, .12, 14]] }, { ab: 34, g: .4, rausch: [[2300, .8, .8, 6]], moden: [[592, .4, 22], [1249, .34, 18]] }, { ab: 90, g: .22, rausch: [[3000, 1, .7, 4]], moden: [[1744, .3, 14]] }] },
    faller:   { ms: 380, n: 3, s: [{ rausch: [[800, .7, 1, 12, 1], [2100, .8, .5, 6]], moden: [[96, .6, 46], [171, .5, 38], [344, .4, 30], [732, .3, 24], [1520, .16, 16]] }, { ab: 28, g: .4, rausch: [[1900, .9, .7, 5]], moden: [[463, .4, 22], [1180, .3, 16]] }] },
    backen:   { ms: 220, n: 3, s: [{ rausch: [[1300, .8, .9, 7]], moden: [[284, .5, 22], [592, .42, 20], [1249, .3, 16], [2540, .16, 10]] }] },
    keile:    { ms: 340, n: 3, s: [0, 13, 24, 37, 52, 66].map((ab, i) => ({ ab, g: .3 + i * .1, rausch: [[2200 + i * 150, .8, .8, 5]], moden: [[640, .22, 14], [1720, .34, 15], [2164, .3, 14], [3560, .26, 13]] })) },
    schub:    { ms: 620, n: 2, s: [{ rausch: [[420, .7, 1.4, 26, 1], [1700, .7, .7, 16]], moden: [[62, .9, 90], [88, .7, 74], [141, .5, 54], [262, .36, 40], [495, .24, 30], [1070, .14, 22]] }, { ab: 40, g: .5, rausch: [[1800, .8, .8, 14]], moden: [[441, .3, 26], [1561, .24, 20], [1809, .24, 20], [2229, .2, 18]] }] },
    abriss:   { ms: 460, n: 2, s: [{ rausch: [[700, .7, 1.2, 14, 1], [1800, .8, .4, 9]], moden: [[104, .5, 54], [218, .4, 46], [463, .62, 44], [732, .55, 38], [1260, .24, 24], [1906, .12, 16]] }, { ab: 46, g: .34, rausch: [[1200, .9, .8, 8]], moden: [[592, .5, 26], [980, .3, 20]] }] },
    bleizeile:{ ms: 420, n: 5, s: [{ rausch: [[900, .7, 1, 9, 1], [2400, .8, .5, 4]], moden: [[236, .5, 28], [418, .5, 26], [690, .44, 22], [1130, .3, 16], [1980, .14, 10]] }, { ab: 58, g: .5, rausch: [[1500, .8, .8, 5]], moden: [[418, .4, 22], [820, .4, 18], [1490, .2, 12]] }, { ab: 97, g: .26, rausch: [[1700, .9, .7, 4]], moden: [[690, .4, 16], [1240, .24, 12]] }] },
    arm:      { ms: 360, n: 3, s: [{ rausch: [[1100, .7, 1, 9, 1], [2700, .8, .5, 5]], moden: [[151, .5, 40], [327, .46, 32], [702, .4, 26], [1410, .3, 20], [2690, .18, 14]] }, { ab: 41, g: .4, rausch: [[2300, .9, .7, 5]], moden: [[702, .3, 18], [1744, .3, 14]] }] },
    walze:    { ms: 60,  n: 6, s: [{ rausch: [[2100, .8, 1, 6], [900, .8, .4, 8]] }] }
  };

  function rechne(ctx, { ms, s, trieb = 1.9 }) {
    const sr = ctx.sampleRate, n = Math.ceil(ms / 1000 * sr), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    for (const { ab = 0, g = 1, streu = .035, moden = [], rausch = [] } of s) {
      const i0 = Math.round(ab / 1000 * sr * (ab ? zuf(.72, 1.3) : 1)), gg = g * (ab ? zuf(.6, 1.25) : 1);
      for (const [f, p, tau] of moden) {
        const w = 2 * Math.PI * f * zuf(1 - streu, 1 + streu) / sr, r = Math.exp(-1000 / (tau * sr)), a = gg * p * (streu > .01 ? zuf(.55, 1.4) : 1), c = 2 * r * Math.cos(w);
        let y1 = 0, y2 = -a * Math.sin(w) / r;
        for (let i = i0; i < n; i++) { const y = c * y1 - r * r * y2; d[i] += y; y2 = y1; y1 = y; }
      }
      for (const [f, q, p, tau, tief] of rausch) {
        const F = 2 * Math.sin(Math.PI * Math.min(f * zuf(.92, 1.08), sr / 6.5) / sr), r = Math.exp(-1000 / (tau * sr));
        let lo = 0, ba = 0, h = gg * p; const an = Math.max(2, sr * .0002);
        for (let i = i0; i < n && h > 1e-5; i++) { const x = (Math.random() * 2 - 1) * h * Math.min(1, (i - i0) / an); lo += F * ba; ba += F * (x - lo - ba / q); d[i] += tief ? lo : ba; h *= r; }
      }
    }
    let m = 0; const ende = Math.min(n, sr * .01) | 0;
    for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(d[i]));
    const norm = Math.tanh(trieb);                          // sanfte Sättigung: Die Spitzen werden runder, der Körper trägt
    for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] / (m || 1) * trieb) / norm * (i > n - ende ? (n - i) / ende : 1);
    return b;
  }

  /* Die laufende Maschine als nahtlose Schleife: Zwischenwelle 220 Umdrehungen je Minute, Hauptriemen dreimal langsamer.
     Gerechnet wird im Kreis, damit an der Naht nichts knackt. */
  const UMDREHUNG = 60 / 220;
  function rechneLauf(ctx) {
    const sr = ctx.sampleRate, n = Math.round(12 * UMDREHUNG * sr), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    const filter = (f, q, p, huelle) => {
      const F = 2 * Math.sin(Math.PI * f / sr), w = new Float32Array(n); for (let i = 0; i < n; i++) w[i] = Math.random() * 2 - 1;
      let lo = 0, ba = 0; for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { lo += F * ba; ba += F * (w[i] - lo - ba / q); if (r) d[i] += ba * p * (huelle ? huelle(i / sr) : 1); }
    };
    const welle = (t, T, tiefe) => 1 - tiefe + tiefe * Math.cos(2 * Math.PI * t / T);
    filter(452, 9, .04, t => .8 + .2 * welle(t, UMDREHUNG * 3, .6)); filter(866, 10, .012); filter(190, 1.2, .05, t => .7 + .3 * welle(t, UMDREHUNG * 3, .8));
    filter(1500, .7, .012, t => .6 + .4 * welle(t, UMDREHUNG, .7)); filter(4200, .8, .009, t => .7 + .3 * welle(t, UMDREHUNG / 2, .6));
    const schlag = (t, f, p, tau) => { const i0 = Math.round(t * sr), w = 2 * Math.PI * f * zuf(.985, 1.015) / sr, L = Math.round(tau * 7 * sr); for (let j = 0; j < L; j++) d[(i0 + j) % n] += p * Math.sin(w * j) * Math.exp(-j / (tau * sr)); };
    const tipp = (t, f, p, tau) => { const i0 = Math.round(t * sr), F = 2 * Math.sin(Math.PI * f / sr); let lo = 0, ba = 0; for (let j = 0; j < tau * 7 * sr; j++) { lo += F * ba; ba += F * ((Math.random() * 2 - 1) * Math.exp(-j / (tau * sr)) - lo - ba); d[(i0 + j) % n] += ba * p; } };
    for (let i = 0; i < 24; i++) {
      const t = i * UMDREHUNG / 2 + zuf(-.004, .004) + .01, g = (i % 2 ? .55 : 1.2) * zuf(.75, 1.2);
      schlag(t, 452, .075 * g, .014); schlag(t, 861, .05 * g, .01); schlag(t, 1723, .045 * g, .008); schlag(t, 4823, .02 * g, .006); tipp(t, 2600, .16 * g, .0022);
      if (i % 6 === 0) { schlag(t + .05, 118, .17 * zuf(.85, 1.1), .03); schlag(t + .05, 236, .07, .02); tipp(t + .05, 700, .3, .006); }   // Riemenschloss läuft über die Scheibe
    }
    return b;
  }
  /* Gießrad: grobes Rollen der Zähne, dazu das Schaben des Messers, das den Fuß der Zeile glättet. */
  function rechneRad(ctx) {
    const sr = ctx.sampleRate, T = .74, n = Math.round(T * sr), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0); let lo = 0, ba = 0, l2 = 0, b2 = 0, ph = 0;
    const F = 2 * Math.sin(Math.PI * 620 / sr), G = 2 * Math.sin(Math.PI * 3300 / sr);
    for (let i = 0; i < n; i++) {
      const x = i / n, v = Math.sin(Math.PI * Math.min(1, x * 1.02)); ph += (18 + 26 * v) / sr;
      const zahn = Math.pow(.5 + .5 * Math.cos(2 * Math.PI * ph), 5), w = Math.random() * 2 - 1;
      lo += F * ba; ba += F * (w * (.25 + zahn) * v - lo - ba / 1.1); l2 += G * b2; b2 += G * (w * (x > .32 && x < .8 ? Math.sin(Math.PI * (x - .32) / .48) : 0) * (.6 + .4 * zahn) - l2 - b2 / .9);
      d[i] = ba * .9 + b2 * .34;
    }
    let m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); for (let i = 0; i < n; i++) d[i] /= m; return b;
  }

  const bank = new WeakMap(), lager = ctx => bank.get(ctx) || bank.set(ctx, {}).get(ctx);
  function teil(ctx, name) {
    const T = TEILE[name], l = lager(ctx)[name] ||= { letzt: -1, f: [] };          // Fassungen entstehen erst, wenn sie gebraucht werden
    let i; do i = Math.floor(Math.random() * T.n); while (T.n > 1 && i === l.letzt);
    l.letzt = i; return l.f[i] ||= rechne(ctx, T);
  }
  const eigen = (ctx, name, fn) => { const l = lager(ctx); return l[name] || (l[name] = fn(ctx)); };
  /* Ein Ereignis abspielen: trocken, dazu das Eisen der Maschine und etwas Setzersaal. lage -1..1 = links..rechts */
  function klang(k, t, name, pegel, { rate = 1, eisen = .22, raum = .16, lage = 0 } = {}) {
    const q = k.merke(k.ctx.createBufferSource()), g = k.ctx.createGain(); let aus = g;
    q.buffer = teil(k.ctx, name); q.playbackRate.value = rate * zuf(.985, 1.015); g.gain.value = pegel; q.connect(g);
    if (lage) { aus = k.ctx.createStereoPanner(); aus.pan.value = lage; g.connect(aus); }
    aus.connect(k.aus); if (eisen) aus.connect(k.hall('gehaeuse', eisen)); if (raum) aus.connect(k.hall('zimmer', raum));
    q.start(Math.max(0, t));
  }
  /* Heißes Metall schießt in die Form: kurzer Druck, Zischen, das in der Höhe abfällt. */
  function klangGuss(k, t, dauer = .55, pegel = 1) {
    klang(k, t, 'schub', .66 * pegel, { raum: .22 });
    const r = k.rauschen(), f = k.ctx.createBiquadFilter(), g = k.ctx.createGain(); f.type = 'bandpass'; f.Q.value = .8;
    f.frequency.setValueAtTime(2400, t); f.frequency.linearRampToValueAtTime(4400, t + .09); f.frequency.exponentialRampToValueAtTime(2100, t + dauer);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.24 * pegel, t + .05); g.gain.setTargetAtTime(.08 * pegel, t + .09, .1); g.gain.setTargetAtTime(0, t + dauer * .72, .07);
    r.connect(f).connect(g).connect(k.aus); g.connect(k.hall('zimmer', .16)); r.start(t, zuf(0, 3)); r.stop(t + dauer + .4);
    for (let i = 0; i < 4; i++) { const s = t + .05 + i * .075 + zuf(0, .03); k.ton({ t: s, freq: zuf(150, 230), bis: zuf(90, 120), dauer: .05, pegel: .05 * pegel, an: .008, ab: .03 }); }
  }
  function klangRad(k, t, pegel = .2) { const q = k.merke(k.ctx.createBufferSource()), g = k.ctx.createGain(); q.buffer = eigen(k.ctx, 'rad', rechneRad); q.playbackRate.value = zuf(.97, 1.03); g.gain.value = pegel; q.connect(g).connect(k.aus); g.connect(k.hall('gehaeuse', .3)); q.start(t); }
  const LAUFPEGEL = .5;
  function klangLauf(k, t, { an = .55, pegel = LAUFPEGEL } = {}) {
    const q = k.merke(k.ctx.createBufferSource()), g = k.ctx.createGain(); q.buffer = eigen(k.ctx, 'lauf', rechneLauf); q.loop = true;
    q.playbackRate.setValueAtTime(an ? .22 : 1, t); if (an) q.playbackRate.setTargetAtTime(1, t, an / 3); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pegel, t + (an || .03));
    q.connect(g).connect(k.aus); g.connect(k.hall('zimmer', .14)); q.start(t, zuf(0, 2)); return { q, g };
  }

  /* ------------------------------------------------------------------ Tastatur
     Belegung nach der Maschine im Gutenberg-Museum Mainz, spaltenweise von links. Jede Taste gehört zu einem Kanal im Magazin,
     in derselben Reihenfolge. q1 bis q3 sind Ausschluss in drei Dicken, r1 und r2 die umrandeten Gegenstücke, die leere Taste bleibt leer. */
  const SPALTEN = ['e n i a t x', 'r d g o v c', 'u m l h w y', 'b f s k p z', 'q1 q2 q3 ch ⁄ j', 'r1 r2 fi Ü ß q', '. ä ö ü Q J', '’ & Ä leer ‘ /', ') : Ö , - ;', '1 2 3 4 5 (', '6 7 8 9 0 –', 'E N I A T X', 'R D G O V C', 'U M L H W Y', 'B F S K P Z'].map(s => s.split(' '));
  const LISTE = SPALTEN.flat(), KANAL = Object.fromEntries(LISTE.map((z, i) => [z, i])), QUADER = { q1: 5, q2: 8, q3: 14, r1: 5, r2: 8, leer: 5 };
  const ERSATZ = { "'": '’', '`': '‘', '—': '–', '‚': ',', '\u00a0': ' ', '“': '“', '”': '“' };
  /* Dicken nach den Laufweiten einer Zeitungsantiqua, in Tausendsteln des Schriftkegels */
  const DICKE = { i: 278, j: 278, l: 278, t: 278, f: 333, r: 333, s: 389, a: 444, c: 444, e: 444, z: 444, 'ä': 444, m: 778, w: 722, '.': 250, ',': 250, ':': 278, ';': 278, '-': 333, '–': 500, '/': 278, '⁄': 278, '(': 333, ')': 333, '’': 300, '‘': 300, '&': 760, '!': 333, '?': 444, '„': 444, '“': 444, '"': 400, ch: 930, fi: 556, I: 340, J: 389, S: 556, E: 611, F: 556, L: 611, P: 556, T: 611, Z: 611, B: 667, C: 667, M: 889, W: 944 };
  const dicke = z => z === ' ' ? 5 : QUADER[z] || Math.max(5.6, (DICKE[z] || (z >= 'A' && z <= 'Ü' && z.toLowerCase() !== z ? 715 : 500)) * .0172 + .6);
  const blind = z => z in QUADER;

  /* ------------------------------------------------------------------ Maße der Zeichnung */
  const MASS = 226, MH = 34, KLEIN = .5, XE = 322, YS = 312, VX = 42, VY = 378, YT = 258, YB = 44, RADX = 155, RADY = 446;
  const PULT = { x: 322, y: 404, sx: 25, sy: 25, b: 21.5, h: 19 };
  const kanalOben = i => 337 + 3.95 * i, kanalUnten = i => 329.5 + 4.1 * i, bandY = x => 314 - (x - 336) * .141;
  const FUSS = 206, STUFE = 8.2;                            // Unterkante des Magazins, Höhe einer Matrize im Stapel

  /* Farben: Hammerschlaglack, Stahl, Messing, Blei, Papier */
  const G = ['#1a2629', '#26363a', '#33474c', '#48616a', '#6f8b93', '#a5bcc0'], N = ['#f2f4f3', '#c9cfd2', '#98a1a8', '#646c74', '#3c424a', '#22272c'];
  const M = ['#ffe9a6', '#efc256', '#cf9930', '#a06f1e', '#67450f'], B = ['#f3f6f8', '#c5ccd2', '#97a1aa', '#69737c', '#434b54'], P = ['#fbf6e6', '#ece3cb', '#cfc3a6'];

  const nummer = v => { let i = 0; return () => `setzmaschine-${v}${++i}`; };
  /* Eine Form: Grundton, darauf beschnitten Schattenfläche unten rechts und Lichtkante oben links. */
  const former = id => (d, grund, { licht, schatten, l = 2.2, s = 5, innen = '' } = {}) => {
    const c = id(), ring = `M-900-900H1900V1900H-900Z${d}`;
    return `<clipPath id="${c}"><path d="${d}"/></clipPath><g clip-path="url(#${c})"><path d="${d}" fill="${grund}"/>${innen}${schatten ? `<path d="${ring}" fill-rule="evenodd" fill="${schatten}" transform="translate(${-s} ${-s})"/>` : ''}${licht ? `<path d="${ring}" fill-rule="evenodd" fill="${licht}" transform="translate(${l} ${l})"/>` : ''}</g>`;
  };
  const kasten = (x, y, b, h, r = 0) => { r = Math.min(r, b / 2, h / 2); return `M${f1(x + r)} ${f1(y)}h${f1(b - 2 * r)}a${r} ${r} 0 0 1 ${r} ${r}v${f1(h - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${r}h${f1(2 * r - b)}a${r} ${r} 0 0 1 ${-r} ${-r}v${f1(2 * r - h)}a${r} ${r} 0 0 1 ${r} ${-r}z`; };
  const oval = (x, y, a, b = a) => `M${f1(x - a)} ${f1(y)}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0z`;
  const flach = (d, f) => `<path d="${d}" fill="${f}"/>`;
  const schraube = (x, y, r = 3.4) => flach(oval(x, y, r), N[2]) + flach(oval(x - .5, y - .6, r * .74), N[1]) + `<path d="M${x - r * .7} ${y - .6}h${r * 1.4}v1.3h${-r * 1.4}z" fill="${N[4]}"/>`;

  /* Eine Matrize von der Kante gesehen, so wie sie im Magazin, im Sammler und an der Schiene hängt. */
  function matrizeBild(z) {
    const w = dicke(z);
    if (z === ' ') return keilBild(5, 1);
    return `<path d="M0 0H${f1(w)}V${MH}H0z" fill="${M[2]}"/><path d="M0 0H${f1(w)}V5.5H0zM0 28.5H${f1(w)}V${MH}H0z" fill="${M[3]}"/><path d="M0 7.5H${f1(w)}V26.5H0z" fill="${blind(z) ? M[2] : M[1]}"/><path d="M0 0H1.1V${MH}H0z" fill="${M[0]}"/><path d="M${f1(w - 1.1)} 0H${f1(w)}V${MH}H${f1(w - 1.1)}z" fill="${M[4]}"/>${blind(z) ? '' : `<text x="${f1(w / 2)}" y="21.6">${z === '&' ? '&amp;' : z}</text>`}`;
  }
  /* Spatienkeil: Stahl, unten breiter. hub 1 = hängt tief, 0 = ganz hochgetrieben. */
  const keilBild = (w, hub) => { const t = 34 + 25 * hub; return `<path d="M0-3H${f1(w)}V${MH + 3}H0z" fill="${N[2]}"/><path d="M0-3H1.4V${MH + 3}H0z" fill="${N[0]}"/><path d="M${f1(w * .22)} ${MH + 3}H${f1(w * .78)}V${f1(t)}H${f1(w * .22)}z" fill="${N[3]}"/><path d="M${f1(w * .22)} ${MH + 3}h1.2V${f1(t)}h-1.2z" fill="${N[1]}"/>`; };

  /* ------------------------------------------------------------------ Tasten */
  const zeichenAuf = z => z === '&' ? '&amp;' : z === '⁄' ? '/' : z;
  function taste(z, x, y, b, h, schrift) {
    const c = LISTE.indexOf(z) / 6 | 0, mitte = c > 3 && c < 11, T = mitte ? ['#121517', '#262b2e', '#383e42', '#5f686d', '#f3f0e4'] : ['#6c7472', '#c3c8c1', '#dfe2da', '#fbfbf5', '#1d211f'];
    const r = Math.min(4, b * .16), hoch = h * .16, qb = { q1: .12, r1: .12, q2: .24, r2: .3, q3: .36 }[z];
    const zettel = z === '⁄' ? flach(kasten(x - b * .3, y - h * .4 - hoch / 2, b * .6, h * .66, 1), '#e7d59a') : '';
    const auf = z === 'leer' ? '' : qb ? (z[0] === 'q' ? flach(kasten(x - b * qb / 2, y - h * .22 - hoch / 2, b * qb, h * .4), T[4]) : `<path d="${kasten(x - b * qb / 2 - 1.5, y - h * .22 - hoch / 2 - 1.2, b * qb + 3, h * .4 + 2.4)}${kasten(x - b * qb / 2 + .4, y - h * .22 - hoch / 2 + .7, b * qb - .8, h * .4 - 1.4)}" fill-rule="evenodd" fill="#c9ad63"/>`)
      : `${zettel}<text x="${f1(x)}" y="${f1(y + schrift * .33 - hoch / 2)}" font-size="${schrift}" fill="${zettel ? '#1d211f' : T[4]}">${zeichenAuf(z)}</text>`;
    return `<g data-z="${LISTE.indexOf(z)}">${flach(kasten(x - b / 2, y - h / 2 + hoch, b, h - hoch * .3, r), T[0])}<g class="kappe">${flach(kasten(x - b / 2, y - h / 2, b, h - hoch * .2, r), T[1])}${flach(kasten(x - b / 2 + 1, y - h / 2 + .8, b - 3, h - hoch - 2, r), T[2])}<path d="M${f1(x - b / 2 + r)} ${f1(y - h / 2 + .6)}h${f1(b - 2 * r)}v1.3h${f1(2 * r - b)}z" fill="${T[3]}"/>${auf}</g></g>`;
  }

  /* ------------------------------------------------------------------ Die Maschine */
  function zeichnung() {
    const id = nummer(''), F = former(id);
    const lack = (d, o = {}) => F(d, G[2], { licht: G[4], schatten: G[1], ...o }), stahl = (d, o = {}) => F(d, N[2], { licht: N[0], schatten: N[3], l: 1.6, s: 2.5, ...o });
    let kanaele = '', stapel = '', faecher = '';
    for (let i = 0; i <= 90; i += 1) if (i % 6 === 0) kanaele += `M${f1(kanalOben(i) - 2.3)} 72h.9L${f1(kanalUnten(i) - 1.6)} 208h-.9z`;
    for (let i = 0; i < 90; i++) { const a = f1(kanalUnten(i)), o = f1(kanalOben(i)); stapel += `<path data-k="${i}" d="M${a} ${FUSS}L${o} 72" stroke="${M[(i * 7 % 5 < 2) ? 3 : 2]}" stroke-width="3.4" stroke-dasharray="6.9 1.3"/><path data-k="${i}" d="M${f1(a - 1.15)} ${FUSS}L${f1(o - 1.1)} 72" stroke="${M[i % 3 ? 1 : 0]}" stroke-width="1" stroke-dasharray="6.9 1.3"/>`; }
    for (let i = 0; i <= 90; i += 3) { const x = kanalUnten(i) - 2; faecher += `M${f1(x)} 212h1V${f1(bandY(x) - 30)}h-1z`; }
    const zaehne = Array.from({ length: 65 }, (_, i) => `M${304 + i * 6.1} 45h3l-1.5 3z`).join('');
    const tasten = LISTE.map((z, i) => taste(z, PULT.x + PULT.sx * (i / 6 | 0), PULT.y + PULT.sy * (i % 6), PULT.b, PULT.h, 13.2)).join('');
    const gewinde = `<pattern id="setzmaschine-gewinde" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M0 0h9v9H0z" fill="${N[3]}"/><path d="M0 9L5 0h2.4L2.4 9z" fill="${N[1]}"/><path d="M4.6 9L9.6 0H9V9z" fill="${N[4]}"/></pattern>`;
    const riemen = `<pattern id="setzmaschine-riemen" width="12" height="272" patternUnits="userSpaceOnUse"><path d="M0 0h12v272H0z" fill="#5b3a20"/><path d="M0 0h2v272H0z" fill="#8a5c36"/><path d="M0 40h12v7H0z" fill="#c9a06a"/><path d="M0 42.5h12v2H0z" fill="#3a2412"/></pattern>`;
    const mulde = a => { const d = kasten(RADX - 57, RADY - 52, 114, 12, 1); return `<g transform="rotate(${a} ${RADX} ${RADY})">${flach(kasten(RADX - 62, RADY - 57, 124, 22, 3), N[3])}${flach(kasten(RADX - 61, RADY - 56, 122, 2, 1), N[1])}${flach(d, N[5])}</g>`; };
    return `<svg class="geraet" viewBox="0 0 740 600" aria-hidden="true"><defs>${gewinde}${riemen}</defs>
      <path d="M44 582H708L738 594Q740 599 730 599H70z" fill="rgba(0,0,0,.22)"/>
      <g class="balken"></g>
      ${lack('M304 60H332V360H304z', { s: 8 })}
      ${lack('M694 26H732V372H694z', { s: 7 })}
      <g class="riemenweg"><path d="M709 40h12v300h-12z" fill="url(#setzmaschine-riemen)"/><path d="M709 40h12v6h-12z" fill="rgba(0,0,0,.35)"/></g>

      ${lack('M300 14H716Q722 14 722 20V70H300z', { licht: G[5], l: 2.6 })}
      ${flach('M308 24H700V66H308z', G[0])}
      <path class="spindel" d="M308 26H700V34H308z" fill="url(#setzmaschine-gewinde)"/>${flach('M308 26H700V28H308z', 'rgba(255,255,255,.35)')}
      ${flach('M306 38H702V45H306z', N[2])}${flach('M306 38H702V40H306z', N[0])}${flach(zaehne, N[3])}
      ${flach(oval(715, 40, 16), G[0])}${stahl(oval(715, 38, 15), { s: 4 })}<g class="scheibe" data-m="715 38">${flach(oval(715, 38, 9.5), N[4])}<path d="M713.4 28.5h3.2v19h-3.2zM705.5 36.4h19v3.2h-19z" fill="${N[1]}"/></g>${flach(oval(715, 38, 3.4), N[0])}

      ${F('M322 66H704L710 214H316z', N[2], { licht: N[0], schatten: N[3], l: 2.4, s: 3 })}
      <clipPath id="setzmaschine-magazin"><path d="M333 72H693L699 208H327z"/></clipPath>
      ${flach('M333 72H693L699 208H327z', '#14100a')}
      <g clip-path="url(#setzmaschine-magazin)"><g class="magazin" fill="none">${stapel}</g>${flach(kanaele, N[4])}<path d="M333 72H693L693.4 82H332.6z" fill="rgba(0,0,0,.45)"/><path d="M430 72H474L400 208H350z" fill="rgba(255,255,255,.07)"/><path d="M490 72H502L432 208H419z" fill="rgba(255,255,255,.07)"/></g>
      ${stahl('M319 128H707L707.4 138H318.6z')}${schraube(326, 133, 2.6)}${schraube(700, 133, 2.6)}
      ${flach('M322 203H704V214H322z', N[3])}${flach('M322 203H704V205H322z', N[0])}<g class="wehr">${flach(Array.from({ length: 90 }, (_, i) => `M${f1(kanalUnten(i) - 1.2)} 207h2.4v5h-2.4z`).join(''), N[5])}</g>

      ${flach('M322 214H704V262L336 316H322z', G[0])}${flach(faecher, G[3])}
      ${flach(`M704 214V262L336 316H322V308L700 254V214z`, G[1])}
      <path d="M336 316L704 262.5V268L336 321.5z" fill="${N[5]}"/><path class="band" d="M340 316.8L700 264.4" stroke="#b98b54" stroke-width="3.4" stroke-dasharray="11 3" fill="none"/>
      ${flach(oval(702, 266, 8), N[3])}${flach(oval(701, 265, 5), N[1])}
      ${lack('M336 322L704 268V362H292V322z', { licht: G[3], schatten: G[1] })}

      <g class="kiste">${F('M284 176H322V250H296L284 236z', N[2], { licht: N[0], schatten: N[3], l: 2, s: 4 })}${flach('M290 184H316V226H290z', N[5])}${[0, 1, 2, 3].map(i => flach(`M${293 + i * 5.6} 186h3.4v38h-3.4z`, i % 2 ? N[1] : N[2])).join('')}${schraube(303, 238, 2.8)}</g>

      <g class="kessel-bild">${lack('M20 316H92V452H20z', { s: 7 })}
        ${F('M12 300H100V310Q100 352 86 372H26Q12 352 12 310z', N[4], { licht: N[2], schatten: N[5], l: 2.4, s: 8 })}
        ${flach(oval(56, 301, 44, 11), N[3])}${flach(oval(56, 300, 44, 10), N[2])}${flach(oval(56, 301, 38, 8), N[5])}${flach(oval(56, 302.4, 36.5, 6.6), B[2])}<path class="spiegel" d="M26 301Q40 297 60 297.5L48 303Q36 304 26 303z" fill="${B[0]}"/>
        <g class="kolben">${flach('M52 262H60V303H52z', N[2])}${flach('M52 262H54.4V303H52z', N[0])}${flach(kasten(44, 254, 24, 10, 3), N[3])}${flach(kasten(44, 254, 24, 3, 1.5), N[1])}</g>
        ${flach(kasten(18, 330, 26, 26, 13), N[0])}${flach(oval(31, 343, 10.6), P[0])}<path d="M31 343L24.5 337.5L26 336z" fill="#b3261e"/>${flach(oval(31, 343, 1.8), N[4])}</g>

      ${lack('M22 362H300V584H22z', { schatten: G[1], s: 6 })}${flach('M40 374H270V420H40z', G[0])}${flach('M34 430H278V520H34z', G[0])}
      ${flach(oval(RADX + 3, RADY + 4, 77), '#0d1315')}${F(oval(RADX, RADY, 77), N[4], { licht: N[2], schatten: N[5], l: 3, s: 9 })}
      <g class="rad">${[0, 90, 180, 270].map(mulde).join('')}<g class="guss" transform="rotate(0 ${RADX} ${RADY})" display="none">${flach(kasten(RADX - 56.5, RADY - 51.5, 113, 11), B[1])}${flach(kasten(RADX - 56.5, RADY - 51.5, 113, 3), B[0])}</g>${[45, 135, 225, 315].map(a => `<g transform="rotate(${a} ${RADX} ${RADY})">${flach(oval(RADX, RADY - 55, 5), N[5])}${flach(oval(RADX, RADY - 55, 3), N[2])}</g>`).join('')}${flach(oval(RADX, RADY, 20), N[3])}${flach(oval(RADX, RADY, 11), N[5])}<path d="M${RADX - 2} ${RADY - 19}h4v8h-4zM${RADX - 2} ${RADY + 11}h4v8h-4z" fill="${N[1]}"/></g>

      ${stahl('M26 364H284V375H26z')}${stahl('M26 415H284V427H26z', { s: 3 })}
      ${F('M22 358H41V432H22z', G[3], { licht: G[5], schatten: G[1], s: 3 })}${F('M269 358H288V432H269z', G[3], { licht: G[5], schatten: G[1], s: 3 })}${schraube(31.5, 367)}${schraube(278.5, 367)}${schraube(31.5, 423)}${schraube(278.5, 423)}
      <g class="backe-l">${stahl('M30 380H41V411H30z')}</g><g class="backe-r">${stahl('M269 380H280V411H269z')}</g>

      <g class="schiff-bild">${F('M28 503H284L292 584H20z', N[1], { licht: N[0], schatten: N[3], l: 2.4, s: 4 })}${flach('M38 506H272L274 580H36z', N[4])}${flach('M38 506H272L272.1 509H37.9z', N[5])}<g class="zeilen"></g></g>

      <g class="sammler">${stahl('M88 298H342V308H88z')}${flach('M92 308H338V350H92z', N[5])}${flach(`M${XE - MASS} 308h1.6v42h-1.6z`, M[1])}${stahl('M88 349H342V357H88z')}<rect x="88" y="296" width="254" height="60" fill="transparent"/></g>
      <g class="stern" data-m="336 330">${flach(oval(336, 330, 11), N[3])}<path d="M334 317h4v26h-4zM323 328h26v4h-26zM325.6 322.5l2.8-2.8 18 18-2.8 2.8zM343.6 319.7l2.8 2.8-18 18-2.8-2.8z" fill="${N[1]}"/>${flach(oval(336, 330, 4), N[4])}</g>

      ${lack('M292 356H734V392H292z', { licht: G[5], schatten: G[2], innen: flach('M292 356H734V366H292z', G[3]) })}
      ${lack('M292 384H734V566H292z', { schatten: G[1] })}${flach('M296 389H690V549H296z', '#15191b')}${Array.from({ length: 6 }, (_, j) => flach(`M296 ${393 + j * 25 + 20}H690v4H296z`, '#23292c')).join('')}
      <g class="tasten">${tasten}</g>
      <g class="paddel" data-z="-1">${flach(kasten(298, 396, 12, 146, 5), '#0b0d0e')}<g class="kappe">${flach(kasten(297, 393, 12, 146, 5), N[2])}${flach(kasten(297, 393, 9.5, 144, 4.5), N[1])}${flach(kasten(299, 397, 2.4, 136, 1.2), N[0])}</g></g>
      <rect class="tastfeld" x="294" y="391" width="395" height="156" fill="transparent"/>
      ${flach('M700 400H718V526H700z', '#101415')}${flach('M700 400H702V526H700z', G[0])}<g class="hebel">${flach(kasten(705, 412, 8, 40, 2), N[2])}${flach('M705 412h2.4v38h-2.4z', N[0])}${flach(oval(711, 415, 15), '#5f0f0a')}${flach(oval(709.5, 412.5, 15), '#c23a26')}${flach(oval(705, 407.5, 5.5, 4), '#ec8a72')}</g>
      ${stahl('M290 549H736V568H290z', { l: 2.4, s: 5 })}${schraube(312, 558)}${schraube(714, 558)}
      ${lack('M16 566H736V590H16z', { licht: G[4], schatten: G[0], s: 6 })}${flach('M30 588H74V596H30zM676 588H720V596H676z', G[0])}
      <g class="papier" transform="rotate(-1.2 566 334)">${flach('M444 306H694V357H444z', 'rgba(0,0,0,.28)')}${F('M440 302H690V353H440z', P[0], { licht: '#fffdf4', schatten: P[1], s: 4 })}${flach(kasten(550, 296, 32, 11, 2), N[3])}${flach(kasten(550, 296, 32, 4, 2), N[1])}<text x="452" y="323"></text><text x="452" y="343"></text></g>
      <g class="lift">${flach(kasten(-8, -5, MASS + 16, 46, 2), G[0])}${stahl(kasten(-9, -8, MASS + 18, 7, 1.5))}${stahl(kasten(-9, 36, MASS + 18, 6, 1.5))}</g>
      <g class="kopf">${flach(kasten(-238, -6, 244, 44, 3), G[0])}${stahl(kasten(-242, -13, 252, 12, 2), { s: 3 })}${flach(Array.from({ length: 38 }, (_, i) => `M${-234 + i * 6.2} -1h3.4l-1.7 3.4z`).join(''), N[3])}${stahl(kasten(-242, -13, 9, 52, 2))}${flach(oval(-117, -13, 11), N[3])}${flach(oval(-118, -14, 7.5), N[1])}</g>
      <g class="teile"></g>
      <g class="vorn">${flach('M88 346H342V349H88z', N[1])}</g>
      <g class="ziele">
        <g class="schalter" role="button" tabindex="0" aria-label="Motor">${flach(kasten(672, 366, 46, 17, 3), G[0])}<g class="ein">${flach(kasten(675, 368, 18, 12, 2), '#2f7d43')}${flach(kasten(675, 368, 18, 3, 1.5), '#7fc48e')}</g><g class="halt">${flach(kasten(697, 368, 18, 12, 2), '#a32a1c')}${flach(kasten(697, 368, 18, 3, 1.5), '#e58571')}</g><rect x="662" y="345" width="66" height="46" fill="transparent"/></g>
        <g class="hebelgriff" role="button" tabindex="0" aria-label="Zeile gießen: Hebel ziehen"><rect x="689" y="391" width="48" height="146" fill="transparent"/></g>
        <g class="schiff" role="button" tabindex="0" aria-label="Schiff mit Bleizeilen: Abzug machen"><rect x="22" y="502" width="268" height="80" fill="transparent"/></g>
        <g class="kessel" role="button" tabindex="0" aria-label="Schmelzkessel: Bleizeilen einschmelzen"><rect x="10" y="288" width="78" height="82" fill="transparent"/></g>
      </g></svg>`;
  }

  /* Tastenfeld für das Telefon, 44er Raster */
  const TELEFON = () => { let s = ''; LISTE.forEach((z, i) => { s += taste(z, 22 + 44 * (i / 6 | 0), 22 + 44 * (i % 6), 39, 37, 20); });
    return `<svg class="tasten tf2" viewBox="0 0 660 264" width="660" height="264" aria-hidden="true">${flach('M0 0H660V264H0z', '#15191b')}${s}<rect class="feld2" width="660" height="264" fill="transparent"/><rect class="lauf2" width="88" height="264" fill="transparent"/></svg>`; };

  const MINI = (() => {
    const F = former(nummer('m-')); let k = '', t = '';
    for (let i = 0; i < 17; i++) k += flach(`M${f1(105 + i * 6.3)} ${f1(74 - (i * 5 % 4) * .5)}L${f1(107 + i * 6.05)} ${28 + (i * 7 % 5) * 4}h3.8L${f1(109.4 + i * 6.3)} 74z`, i % 3 ? M[2] : M[1]);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 10; i++) t += flach(kasten(101 + i * 11.4, 127 + j * 12.5, 9, 9.4, 2), i > 3 && i < 7 ? N[3] : N[1]);
    return `<svg viewBox="0 0 240 200" aria-hidden="true"><path d="M20 194H222L236 198Q238 200 232 200H30z" fill="rgba(0,0,0,.22)"/>
      ${flach('M20 146L62 24L70 27L30 148z', G[1])}${flach('M20 146L62 24L64.4 25L23 147z', G[4])}
      ${F('M94 6H222V196H94z', G[2], { licht: G[4], schatten: G[1], l: 2.4, s: 6 })}${flach('M98 11H214V20H98z', G[0])}${flach('M98 13H214V16H98z', N[1])}
      ${F(kasten(48, 10, 52, 13, 2), N[1], { licht: N[0], schatten: N[3], l: 2, s: 3 })}${flach('M54 23h5v9h-5zM62 23h7v9h-7zM72 23h5v9h-5zM80 23h8v9h-8z', M[2])}
      ${F('M100 24H214L217 78H97z', N[2], { licht: N[0], schatten: N[3], l: 2, s: 3 })}${flach('M104 28H210L213 74H101z', '#14100a')}${k}
      ${flach('M97 80H217V88L104 106H97z', G[0])}${flach('M104 104L217 86V90L104 108z', '#b98b54')}
      ${F('M8 112H52Q52 138 44 146H16Q8 138 8 112z', N[4], { licht: N[2], schatten: N[5], l: 2, s: 5 })}${flach(oval(30, 112, 22, 5), B[1])}
      ${F('M10 142H100V194H10z', G[2], { licht: G[4], schatten: G[1], l: 2.4, s: 5 })}${flach(oval(54, 166, 25), G[0])}${F(oval(53, 165, 23), N[4], { licht: N[2], schatten: N[5], l: 2, s: 5 })}${flach(kasten(37, 148, 32, 6, 1), B[0])}${flach(kasten(37, 176, 32, 6, 1), N[2])}${flach(oval(53, 165, 6), N[2])}
      ${flach(kasten(26, 104, 84, 15, 2), N[5])}${flach('M26 104H110V107H26zM26 117H110V120H26z', N[1])}${[0, 1, 2, 3, 4, 5, 6, 7].map(i => flach(`M${47 + i * 7.6} 107h6v10h-6z`, i === 3 ? N[1] : M[1]) + flach(`M${51.6 + i * 7.6} 107h1.4v10h-1.4z`, M[3])).join('')}
      ${F('M94 116H228V180H94z', G[3], { licht: G[5], schatten: G[1], l: 2.4, s: 5 })}${flach('M97 122H219V177H97z', '#15191b')}${t}${flach(oval(222, 132, 8), '#c23a26')}${flach(oval(219.6, 129, 3), '#ec8a72')}
      ${F('M4 184H232V196H4z', G[2], { licht: G[4], schatten: G[0], l: 2.4, s: 3 })}${flach('M12 196H32V200H12zM206 196H226V200H206z', G[0])}</svg>`;
  })();

  /* ------------------------------------------------------------------ Umlauf: Zeiten in Sekunden ab Hebel.
     Die echte Maschine brauchte rund neun Sekunden, hier sind es fünf bis zum ersten Ablegen. */
  const U = { heben: .28, schub: .6, ab: .68, unten: .98, backen: 1.1, keil1: 1.22, keil2: 1.52, druck: 1.9, guss: 1.98, abriss: 2.72, armAb: 2.7, auf: 2.86, oben: 3.16, radAn: 2.92, armUnten: 3.36, rueber: 3.42, haengt: 3.76, radAus: 3.64, raus: 3.78, liegt: 4.12, armAuf: 3.96, armOben: 4.9, ablegen: 5.02 };
  const TAKT = .125, FAHRT = 520;

  function klangUmlauf(k, t, Z) {
    const s = (n, u, p, o) => klang(k, t + u, n, p, o);
    s('hebel', 0, .3, { rate: .95, lage: -.1 }); s('schlitten', U.schub, .5, { raum: .24, lage: -.3 }); s('faller', U.unten, .42, { lage: -.35 });
    s('backen', U.backen, .24, { lage: -.35 }); s('keile', U.keil1, .2, { rate: 1.06, lage: -.35 }); s('keile', U.keil2, .27, { rate: .96, lage: -.35 }); s('backen', U.druck, .28, { rate: .8, lage: -.4 });
    klangGuss(k, t + U.guss, .56);
    s('abriss', U.abriss, .46, { raum: .22, lage: -.3 }); klangRad(k, t + U.radAn, .17); s('faller', U.oben, .15, { rate: 1.3, lage: -.3 }); s('backen', U.radAus, .26, { rate: 1.12, lage: -.3 });
    s('arm', U.armUnten, .28, { lage: -.3 }); for (let i = 0; i < Math.min(11, Z.teile.length); i++) s('fach', U.rueber + i * .029 + zuf(0, .012), .19 * zuf(.6, 1.2), { rate: zuf(.95, 1.12), lage: -.2 });
    Z.teile.filter(m => m.z === ' ').slice(0, 6).forEach((m, i) => s('keil', U.haengt + .13 + i * .055 + zuf(0, .02), .2 * zuf(.7, 1.1), { rate: 1.08, lage: -.1 }));
    s('bleizeile', U.liegt, .42, { lage: -.35 }); s('arm', U.armOben, .34, { rate: 1.08, lage: -.1 });
  }
  const LEISE = .34;
  function klangAblage(k, t, kanal, landung) {
    klang(k, t, 'heber', .12 * zuf(.8, 1.2), { raum: .08 });
    klang(k, landung, 'fach', LEISE * zuf(.55, 1.15), { rate: zuf(.92, 1.14), lage: kanal / 90 * .9 - .3 });
  }
  function klangMatrize(k, t, w, pegel = 1) { klang(k, t, 'matrize', .46 * pegel * zuf(.72, 1.1), { rate: 1.13 - w * .012, lage: -.08 }); }
  function klangTaste(k, t) { klang(k, t, 'finger', .13 * zuf(.8, 1.15), { raum: .06, lage: .1 }); }

  /* ------------------------------------------------------------------ Probe fürs Regal */
  function probe(k, t) {
    klangLauf(k, t, { an: 0 });
    let x = .08; [.1, .13, .09, .16, .1, .12, .08].forEach((d, i) => { klangTaste(k, t + x - .05); klangMatrize(k, t + x + .06, zuf(6, 13), i % 3 ? .9 : 1.1); x += d * zuf(.92, 1.08); });
    x += .12; klang(k, t + x, 'schlitten', .46, { raum: .24 }); x += .24; klangGuss(k, t + x, .5); x += .52; klang(k, t + x, 'bleizeile', .4); x += .16;
    for (let i = 0; i < 9; i++) { klang(k, t + x + i * .095, 'heber', .12); klang(k, t + x + .05 + i * .095 + zuf(0, .06), 'fach', .4 * zuf(.6, 1.1), { rate: zuf(.92, 1.14) }); }
    return 2.9;
  }

  /* Übungstext der Vorführung: Jede Vorführung setzt die nächste Zeile. */
  const VORLAGE = ['Der Setzer tippt, und oben', 'rasselt es: Messing fällt,', 'Blei zischt, eine Zeile', 'liegt glänzend da.'];
  const SCHIFFMASS = { x: VX, y: 508, h: 11.8, voll: 6, max: 10 };

  /* ------------------------------------------------------------------ Gerät */
  function aufbau(buehne, k) {
    const ruhig = matchMedia('(prefers-reduced-motion:reduce)');
    buehne.innerHTML = `<div class="maschine" role="application" tabindex="0" aria-label="Zeilensetzmaschine. Tippe eine Zeile mit deiner Tastatur. Die Eingabetaste gießt sie, die Rücktaste nimmt eine Matrize heraus.">
        <div class="ausschnitt">${zeichnung()}<button type="button" class="knopf zum-abzug" hidden>Abzug</button></div><p class="hinweis" aria-hidden="true"></p>
        <div class="pult"><button type="button" class="spatium" aria-label="Wortzwischenraum"><svg viewBox="0 0 44 264" width="44" height="264" aria-hidden="true">${flach('M0 0H44V264H0z', '#15191b')}${flach(kasten(9, 9, 27, 250, 9), '#0b0d0e')}<g class="kappe">${flach(kasten(8, 5, 27, 250, 9), N[2])}${flach(kasten(8, 5, 23, 246, 8), N[1])}${flach(kasten(12, 12, 4, 230, 2), N[0])}</g></svg></button><div class="schieber">${TELEFON()}</div><button type="button" class="gabel" aria-label="Zeile gießen"><svg viewBox="0 0 52 264" width="52" height="264" aria-hidden="true">${flach('M0 0H52V264H0z', G[2])}${flach('M0 0H2V264H0z', G[4])}${flach(kasten(16, 20, 22, 224, 4), '#101415')}<g class="hebel">${flach(kasten(22, 44, 10, 74, 3), N[2])}${flach('M22 44h3v72h-3z', N[0])}${flach(oval(28, 45, 20), '#5f0f0a')}${flach(oval(26, 41, 20), '#c23a26')}${flach(oval(19, 34, 7, 5), '#ec8a72')}</g></svg></button></div>
      </div><button type="button" class="abzug" hidden></button><button type="button" class="knopf einschmelzen" hidden>Zeilen einschmelzen</button><p class="ansage" aria-live="polite"></p>`;
    const $ = s => buehne.querySelector(s), $$ = s => [...buehne.querySelectorAll(s)], svg = $('.geraet'), maschine = $('.maschine'), blatt = $('.abzug');
    const T = { teile: $('.teile'), balken: $('.balken'), kopf: $('.kopf'), lift: $('.lift'), rad: $('.rad'), guss: $('.guss'), kolben: $('.kolben'), sammler: $('.sammler'), zeilen: $('.zeilen'), backeR: $('.backe-r'), band: $('.band'), stern: $('.stern'), scheibe: $('.scheibe'), gewinde: $('#setzmaschine-gewinde'), riemen: $('#setzmaschine-riemen') };
    const eng = () => $('.pult').offsetParent !== null;
    const setze = (el, a, v) => { const n = '_' + a; if (el[n] !== v) { el[n] = v; el.setAttribute(a, v); } };
    const neu = (html, eltern) => { const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.innerHTML = html; eltern.append(g); return g; };

    /* Zustand */
    let satz = [], umlaeufe = [], weg = [], bleie = [], sammlerFrei = 0, letzteAnkunft = 0, geklingelt = false, letzteTat = 0, getippt = -9;
    let motor = null, tempo = 0, phase = 0, laeuft = false, hZuletzt = 0, hebelweg = 0, hebelZiel = 0, hebelZu = null, vorfuehrung = null, vorlage = 0, neuer = null, gezogen = false;
    const vorrat = LISTE.map((z, i) => 13 + (i * 5 % 4)), stand = vorrat.slice(), rutsch = vorrat.map(() => -9), stapel = LISTE.map((z, i) => $$(`.magazin [data-k="${i}"]`));

    /* Zettel am Halter: sagt, was als Nächstes geht */
    const zettel = $$('.papier text');
    function merk(a, b = '', sagen = true) { if (zettel[0].textContent === a && zettel[1].textContent === b) return; zettel[0].textContent = a; zettel[1].textContent = b; $('.hinweis').textContent = `${a} ${b}`; if (sagen) $('.ansage').textContent = `${a} ${b}`; }
    const grund = sagen => bleie.length ? bleie.length % 2 ? merk('Tippe die nächste Zeile oder', 'mach einen Abzug vom Schiff.', sagen) : merk('Die Tasten sind nach Häufigkeit', 'sortiert. Fahr links hinunter.', sagen) : merk('Tippe eine Zeile. Dann rechts', 'den roten Hebel ziehen.', sagen);

    const breite = l => l.reduce((s, m) => s + m.w, 0);
    function stapelBild(i, off = 0) {
      const x = klemme(stand[i] * STUFE / (FUSS - 72)), a = kanalUnten(i), o = kanalOben(i), y = FUSS - (FUSS - 72) * x;
      stapel[i].forEach((p, j) => { const d = j ? 1.15 : 0; setze(p, 'd', `M${f1(a - d)} ${FUSS}L${f1(misch(a, o, x) - d)} ${f1(y)}`); setze(p, 'stroke-dashoffset', f1(-off)); });
    }

    /* ---- Motor */
    function motorAn(t) {
      if (motor) return 0; motor = klangLauf(k, t); klang(k, t, 'backen', .12, { rate: 1.3 }); return .3;
    }
    function motorAus() {
      if (!motor) return; const t = k.jetzt, { q, g } = motor; motor = null;
      klang(k, t, 'backen', .1, { rate: 1.2 }); q.playbackRate.cancelScheduledValues(t); q.playbackRate.setTargetAtTime(.12, t, .42); g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(LAUFPEGEL, t); g.gain.linearRampToValueAtTime(0, t + 1.25); q.stop(t + 1.3);
    }
    const tat = () => { letzteTat = Math.max(letzteTat, k.jetzt); los(); };

    /* ---- Tippen: Die Taste löst nur aus. Fallen, Rutschen und Klimpern macht die Schwerkraft. */
    function anschlag(z, { wann = 0, still = false } = {}) {
      if (z === '"') z = !satz.length || satz.at(-1).z === ' ' ? '„' : '“';
      z = ERSATZ[z] || z; const kanal = z === ' ' ? -2 : z in KANAL ? KANAL[z] : -1;
      if (kanal === -1 && !DICKE[z]) return false;
      schliesse(); const anlauf = motorAn(k.jetzt + .01), jetzt = Math.max(k.jetzt + .01, wann); tat(); getippt = jetzt;
      druecke(kanal); klangTaste(k, jetzt);
      const w = dicke(z);
      if (breite(satz) + w > MASS + .01) { if (!still) { klang(k, jetzt + .03, 'backen', .16, { rate: 1.4 }); merk('Die Zeile ist voll.', 'Zieh am roten Hebel.'); } return false; }
      const t = Math.max(jetzt + anlauf, sammlerFrei + .02), m = { z, w, kanal, t0: t + (kanal >= 0 ? .07 : .03), el: neu(matrizeBild(z), T.teile) };
      m.x0 = kanal >= 0 ? kanalUnten(kanal) - w / 4 : kanal === -2 ? XE - 14 : XE + 34;
      m.t1 = m.t0 + .11; m.ta = kanal >= 0 ? m.t1 + .05 + (m.x0 - XE) / 1300 : m.t0 + .16;
      m.ta = letzteAnkunft = Math.max(m.ta, letzteAnkunft + zuf(.042, .055)); m.el.style.display = 'none';
      if (kanal >= 0) { klang(k, t + .06, 'ausloesung', .07 * zuf(.8, 1.2), { lage: kanal / 90 * .8 - .3 }); klang(k, m.t1, 'band', .06 * zuf(.7, 1.2), { lage: kanal / 90 * .6 - .2 }); m.faellt = true; }
      if (z === ' ') klang(k, m.ta, 'keil', .26 * zuf(.85, 1.1), { lage: -.1 }); else klangMatrize(k, m.ta, w, kanal < 0 ? .5 : 1);
      satz.push(m);
      if (!geklingelt && MASS - breite(satz) < 30 && !still) { geklingelt = true; klang(k, m.ta + .05, 'glocke', .13, { eisen: .1, raum: .2 }); merk('Es klingelt: Gleich ist die', 'Zeile voll. Dann der Hebel.'); }
      else if (satz.length === 6 && !still && !vorfuehrung) merk('Fertig? Der rote Hebel', 'gießt deine Zeile in Blei.', false);
      if (t - jetzt > .7 && !still) merk('Du bist schneller', 'als die Maschine.');
      if (/eniatxrdgovc$/.test(satz.map(m => m.z).join('').replace(/ /g, ''))) merk('So füllten Setzer in den USA', 'verpatzte Zeilen: etaoin shrdlu');
      return true;
    }
    function heraus() {                                      // Die letzte Matrize von Hand aus dem Sammler nehmen
      const m = satz.pop(); if (!m) return; tat(); getippt = k.jetzt; m.ende = Math.max(k.jetzt, m.t0) + .02; weg.push(m); letzteAnkunft = 0;
      if (MASS - breite(satz) > 34) geklingelt = false; klang(k, k.jetzt + .01, 'band', .1); klang(k, k.jetzt + .16, 'fach', .12, { lage: .3 });
    }
    function druecke(kanal) {
      const i = kanal === -2 ? -1 : kanal; if (kanal === -1) return;
      for (const g of [...$$(`[data-z="${i}"]`), ...(i < 0 ? [$('.spatium')] : [])]) { g.classList.add('tief'); clearTimeout(g._u); g._u = setTimeout(() => g.classList.remove('tief'), 110); }
    }

    /* ---- Gießen */
    function giessen() {
      schliesse(); const da = motorAn(k.jetzt + .01); tat(); const t = k.jetzt + .01 + da; klang(k, k.jetzt + .01, 'hebel', .2, { rate: 1.25, lage: .4 });
      if (!satz.length) { merk('Der Sammler ist leer.', 'Tippe zuerst eine Zeile.'); return false; }
      const vor = umlaeufe.at(-1); if (vor && vor.t0 > k.jetzt) { merk('Eine Zeile wartet noch.', 'Die Maschine kommt nach.'); return false; }
      /* Kurze Zeilen brauchen Ausschluss, sonst spritzt Blei durch die Lücken. Der Setzer tippte ihn selbst. */
      let i = 0; const luecken = satz.filter(m => m.z === ' ').length;
      for (let rest = MASS - breite(satz); rest > (luecken ? luecken * 9 : 5) || (i && rest > luecken * 5 + 5);) { const q = ['q3', 'q2', 'q1'].find(q => QUADER[q] <= rest); if (!q) break; anschlag(q, { wann: t + .04 + i++ * .058, still: true }); rest = MASS - breite(satz); }
      const teile = satz, b = breite(teile), plus = luecken ? (MASS - b) / luecken : 0; satz = []; geklingelt = false;
      const t0 = Math.max(letzteAnkunft + .1, t + .06, vor ? vor.t0 + vor.dauer : 0);
      let x = 0, xj = 0, r = 0; for (const m of teile) { m.x = x; m.xj = xj; x += m.w; m.wj = m.w + (m.z === ' ' ? plus : 0); xj += m.wj; }
      for (const m of [...teile].reverse()) if (m.z !== ' ') { r += m.w; m.pr = r; }
      const Z = { teile, t0, b, plus, r, ab: teile.filter(m => m.z !== ' ').reverse(), blei: bleiAus(teile), demo: !!vorfuehrung };
      klangUmlauf(k, t0, Z);
      Z.ab.forEach((m, i) => { m.te = t0 + U.ablegen + i * TAKT + zuf(-.018, .018); m.xo = m.kanal >= 0 ? kanalOben(m.kanal) - m.w / 4 : 697; m.tf = m.te + (m.xo - 304) / FAHRT; m.tl = m.tf + (m.kanal >= 0 ? .1 : .16) + zuf(0, .03); klangAblage(k, m.te, m.kanal < 0 ? 90 : m.kanal, m.tl); });
      Z.dauer = Math.max(4.25, U.ablegen + Z.ab.length * TAKT + .15 - U.armAb); Z.ende = Math.max(t0 + U.armOben, ...Z.ab.map(m => m.tl)) + .1;
      sammlerFrei = t0 + U.schub + .05; letzteTat = Z.ende; umlaeufe.push(Z); Z.fehl = /eniatx/.test(teile.map(m => m.z).join('').replace(/ /g, '')); Z.blei.fehl = Z.fehl;
      if (!Z.fehl && !vorfuehrung) merk('Das Blei schießt ein. Du kannst', 'schon weitertippen.', false);
      return true;
    }
    /* Aus den Matrizen wird Text: Wörter mit Ort und Breite, damit Bleizeile und Abzug denselben Satz zeigen. */
    function bleiAus(teile) {
      const w = []; let a = null;
      for (const m of teile) { if (m.z === ' ' || blind(m.z)) { a = null; continue; } if (!a) w.push(a = { t: '', x: m.xj, b: 0 }); a.t += m.z === '⁄' ? '/' : m.z; a.b += m.w; }
      return { w, dreh: zuf(-.16, .16), dx: zuf(-.7, .7) };
    }
    const worte = (l, y, f) => l.w.map(({ x, b }) => `<text x="${f1(x + .4)}" y="${y}" textLength="${f1(b - .8)}" lengthAdjust="spacingAndGlyphs"${f || ''}></text>`).join('');
    const fuelle = (el, l) => el.querySelectorAll('text').forEach((t, i) => { t.textContent = l.w[i].t; });
    function bleiEl(l) {
      const g = neu(`${flach(`M0 0H${MASS}V10.8H0z`, B[1])}${flach(`M0 0H${MASS}V1.6H0z`, B[0])}${flach(`M0 9H${MASS}V10.8H0z`, B[2])}${flach(`M${MASS - 2.4} 0H${MASS}V10.8H${MASS - 2.4}z`, B[2])}<g transform="translate(${MASS} 0) scale(-1 1)">${worte(l, 8.9)}</g>`, T.zeilen); g.setAttribute('class', 'blei'); fuelle(g, l); return g;
    }
    function aufsSchiff(l) { l.el = bleiEl(l); bleie.push(l); while (bleie.length > SCHIFFMASS.max) bleie.shift().el.remove(); ordne(); $('.zum-abzug').hidden = false; }
    const fach = i => { const s = i - Math.max(0, bleie.length - SCHIFFMASS.voll); return s < 0 ? null : [VX, SCHIFFMASS.y + s * SCHIFFMASS.h]; };
    function ordne() { bleie.forEach((l, i) => { const p = fach(i); l.el.style.display = p ? '' : 'none'; if (p && l !== neuer?.l) l.el.setAttribute('transform', `translate(${p[0]} ${f1(p[1])})`); }); }

    /* ---- Abzug: einfärben, Papier auflegen, abziehen */
    function abzug() {
      if (!blatt.hidden) return schliesse(); tat();
      if (!bleie.length) { klang(k, k.jetzt + .01, 'backen', .12); return merk('Das Schiff ist leer.', 'Gieß zuerst eine Zeile.'); }
      const t = k.jetzt + .01; for (let i = 0; i < 26; i++) klang(k, t + i * .021 + zuf(0, .01), 'walze', .13 * Math.sin(Math.PI * (i + 1) / 27) * zuf(.7, 1.2), { raum: .06, lage: -.4 });
      k.stoss({ t: t + .62, dauer: .16, freq: 1500, bis: 700, q: .7, art: 'rosa', pegel: .3 }); k.stoss({ t: t + .95, dauer: .3, freq: 1100, bis: 3800, q: .8, pegel: .11, an: .06 }); k.stoss({ t: t + 1.2, dauer: .12, freq: 2900, q: .8, pegel: .07, an: .02 });
      k.nach(ruhig.matches ? .05 : .7, () => {
        const H = 74 + bleie.length * 20, rot = l => l.fehl ? `<path d="M-8 -5.5C40 -9 150 -2 ${MASS + 4} -7" fill="none" stroke="#c3261a" stroke-width="2.6" stroke-linecap="round"/><path d="M${MASS + 6} -9C${MASS + 12} -19 ${MASS + 23} -15 ${MASS + 18} -6C${MASS + 14} 1 ${MASS + 8} 2 ${MASS + 10} 8C${MASS + 12} 13 ${MASS + 20} 9 ${MASS + 16} 2C${MASS + 14} -3 ${MASS + 9} -5 ${MASS + 5} -5" fill="none" stroke="#c3261a" stroke-width="2.4" stroke-linecap="round"/>` : '';
        blatt.innerHTML = `<svg viewBox="0 0 290 ${H}" aria-hidden="true">${flach(`M4 5H290V${H}H4z`, 'rgba(0,0,0,.25)')}${flach(`M0 0H285V${H - 6}H0z`, P[0])}${flach(`M279 0H285V${H - 6}H279zM0 ${H - 11}H285V${H - 6}H0z`, P[1])}${flach(`M30 34H${30 + MASS}V35.6H30z`, '#26221d')}<text class="titelei" x="30" y="25"></text>${bleie.map((l, i) => `<g class="druck" transform="translate(${f1(30 + l.dx)} ${58 + i * 20}) rotate(${f1(l.dreh * 10) / 10})">${worte(l, 0)}${rot(l)}</g>`).join('')}</svg>`;
        blatt.querySelector('.titelei').textContent = 'Korrekturabzug'; blatt.querySelectorAll('.druck').forEach((g, i) => fuelle(g, bleie[i]));
        blatt.setAttribute('aria-label', `Abzug: ${bleie.map(l => l.w.map(w => w.t).join(' ')).join(' / ')}. Weglegen`);
        blatt.hidden = false; $('.einschmelzen').hidden = false; $('.zum-abzug').hidden = true; void blatt.offsetWidth; blatt.classList.add('oben');
        merk('Dein Satz, richtig herum.', 'Antippen legt ihn weg.');
      });
      walze(t);
    }
    function schliesse() { if (blatt.hidden) return; blatt.classList.remove('oben'); blatt.hidden = true; $('.einschmelzen').hidden = true; $('.zum-abzug').hidden = !bleie.length; grund(false); }
    let rolle = null;
    function walze(t) { if (ruhig.matches) return; rolle?.el.remove(); rolle = { t, el: neu(`${flach(kasten(34, 0, 242, 20, 9), '#0d0e10')}${flach(kasten(40, 3, 230, 4, 2), '#3a3f45')}${flach('M22 8h12v4h-12zM276 8h12v4h-12z', N[2])}`, T.zeilen.parentNode) }; }
    function schmelzen() {
      schliesse(); tat(); const t = k.jetzt + .01, l = bleie; if (!l.length) { klang(k, t, 'faller', .14, { rate: 1.5 }); return merk('280 Grad heißes Blei.', 'Hier landen alte Zeilen.'); }
      bleie = []; l.forEach((b, i) => { b.tw = t + .05 + i * .075; b.von = (b.el.getAttribute('transform') || '').match(/[\d.]+/g)?.map(Number) || [VX, 508]; weg.push(b); klang(k, b.tw + .24, 'bleizeile', .2 * zuf(.7, 1.1), { rate: zuf(.95, 1.15), lage: -.5 }); });
      const e = t + .3 + l.length * .075, r = k.rauschen(), f = k.ctx.createBiquadFilter(), g = k.ctx.createGain(); f.type = 'bandpass'; f.frequency.value = 3600; f.Q.value = .7; g.gain.setValueAtTime(0, t + .2); g.gain.linearRampToValueAtTime(.09, e); g.gain.setTargetAtTime(0, e, .22); r.connect(f).connect(g).connect(k.aus); r.start(t + .2); r.stop(e + 1.4);
      $('.zum-abzug').hidden = true; letzteTat = Math.max(letzteTat, e); merk('Das Blei ist wieder flüssig', 'und reicht für neue Zeilen.');
    }

    /* ---- Bild: alle Orte folgen der Audio-Uhr */
    const ansicht = { ganz: [0, 0, 740, 382.3], setzen: [96, 180, 412, 212.9], giessen: [4, 244, 412, 212.9], schiff: [0, 383, 412, 212.9], ablegen: [196, 0, 530, 273.8] };
    let kamera = null;
    function filme(dt, h) {
      if (!eng()) { if (kamera) { kamera = null; svg.setAttribute('viewBox', '0 0 740 600'); maschine.classList.remove('fern'); } return false; }
      const Z = umlaeufe.find(z => h < z.ende), u = Z ? h - Z.t0 : -1, tippt = h - getippt < 1.1 && (satz.length || !Z);
      const n = tippt || (Z && u < 0) || (!Z && satz.length) ? 'setzen' : Z ? (u < 3.3 ? 'giessen' : u < 4.7 ? 'schiff' : 'ablegen') : bleie.length || weg.length ? 'schiff' : 'ganz', z = ansicht[n];
      if (!kamera || !dt || ruhig.matches) kamera = z.slice(); else { const f = 1 - Math.exp(-dt * 7.5); kamera = kamera.map((v, i) => v + (z[i] - v) * f); }
      const fertig = kamera.every((v, i) => Math.abs(v - z[i]) < .4); if (fertig) kamera = z.slice();
      setze(svg, 'viewBox', kamera.map(f1).join(' ')); maschine.classList.toggle('fern', kamera[2] > 500); return !fertig;
    }
    const stell = (m, x, y, s = 1, w = 0) => { const v = `translate(${f1(x)} ${f1(y)})${w ? ` rotate(${f1(w)})` : ''}${s !== 1 ? ` scale(${Math.round(s * 1000) / 1000})` : ''}`; setze(m.el, 'transform', v); if (m.zu !== false) { m.zu = false; m.el.style.display = ''; } const n = s < .8; if (m.winzig !== n) { m.winzig = n; m.el.classList.toggle('winzig', n); } };
    const verschwinde = m => { m.el.remove(); m.fort = true; };

    function matrizenImSatz(h) {
      let r = 0; for (let i = satz.length - 1; i >= 0; i--) { const m = satz[i], da = klemme((h - m.ta) / .035); m.xr = r += m.w * da; }
      for (const m of satz) { if (h < m.t0) continue; flug(m, h, XE - m.xr, YS); }
    }
    function flug(m, h, zx, zy) {
      if (m.faellt && h >= m.t0) { m.faellt = false; stand[m.kanal]--; rutsch[m.kanal] = h; }
      if (h >= m.ta) return stell(m, zx, zy);
      if (m.kanal === -2) { const x = klemme((h - m.t0) / (m.ta - m.t0)); return stell(m, XE - m.w * x * 0 - 8 * (1 - x), misch(214, YS, x * x)); }
      if (m.kanal === -1) { const x = weich((h - m.t0) / (m.ta - m.t0)); return stell(m, misch(m.x0, XE, x), misch(YS - 60, YS, x)); }
      const yb = bandY(m.x0) - MH - 2;
      if (h < m.t1) { const x = klemme((h - m.t0) / (m.t1 - m.t0)); return stell(m, m.x0, misch(FUSS - 14, yb, x * x), misch(KLEIN, 1, x)); }
      const x = klemme((h - m.t1) / (m.ta - m.t1)), sx = misch(m.x0, XE, x); stell(m, sx, Math.min(YS, bandY(Math.max(336, sx)) - MH - 2 + 3 * Math.sin(x * 40) * (1 - x) * (ruhig.matches ? 0 : 1)), 1, -8 * Math.min(1, (1 - x) * 5));
    }

    function umlaufBild(Z, h) {
      const u = h - Z.t0;
      if (u < 0) { let r = 0; for (let i = Z.teile.length - 1; i >= 0; i--) { const m = Z.teile[i]; r += m.w * klemme((h - m.ta) / .035); if (h >= m.t0) flug(m, h, XE - r, YS); } return; }
      const j = .45 * teilweg(u, U.keil1, U.keil1 + .1) + .55 * teilweg(u, U.keil2, U.keil2 + .16), Lv = VX + (MASS - Z.b) / 2, L = misch(XE - Z.b, Lv, teilweg(u, .3, U.schub));
      const y = u < 1.1 ? misch(misch(YS, YT, teilweg(u, .02, U.heben)), VY, Math.pow(klemme((u - U.ab) / (U.unten - U.ab)), 1.7)) : misch(VY, YT, teilweg(u, U.auf, U.oben));
      const a = armLage(u), kopf = armOrt(a);
      const voll = u >= U.guss && u < U.abriss; if (voll !== !!Z.voll) { Z.voll = voll; T.teile.classList.toggle('voll', voll); }
      for (const m of Z.teile) {
        if (m.fort) continue;
        if (m.z === ' ') {
          const hub = Math.round((1 - j) * 20) / 20, bw = misch(m.w, m.wj, j); if (m.hub !== hub) { m.hub = hub; m.el.innerHTML = keilBild(bw, hub); }
          if (u < U.rueber) stell(m, misch(L + m.x, VX + m.xj, j), y);
          else { const x = teilweg(u, U.rueber, U.haengt), z = teilweg(u, U.haengt, U.haengt + .34); if (z >= 1) verschwinde(m); else stell(m, misch(misch(VX + m.xj, VX + m.xj + 46, x), 300, z), misch(YT, 186, z), misch(1, .7, z)); }
        } else if (h < m.te) {
          const v = teilweg(u, U.rueber, U.haengt), s = u < U.haengt ? 1 : kopf.s, ab = u < U.ablegen ? 0 : Z.weg || 0;
          stell(m, misch(misch(L + m.x, VX + m.xj, j), kopf.x - (m.pr - ab) * s, v), u < U.haengt ? y : kopf.y, s);
        } else if (h < m.tf) stell(m, Math.min(m.xo, 304 + (h - m.te) * FAHRT), YB + 1, KLEIN);
        else if (h < m.tl) { const x = klemme((h - m.tf) / (m.tl - m.tf)), ziel = m.kanal >= 0 ? FUSS - Math.min(16, stand[m.kanal] + 1) * STUFE - 6 : 180; stell(m, m.kanal >= 0 ? m.xo : 697 + 6 * x, misch(YB, Math.max(YB + 14, ziel), x * x), KLEIN); }
        else { if (m.kanal >= 0) stand[m.kanal]++, stapelBild(m.kanal); verschwinde(m); }
      }
      if (u >= U.ablegen) { const z = Z.ab.reduce((s, m) => h >= m.te ? Math.max(s, m.pr) : s, 0); Z.weg = (Z.weg || 0) + (z - (Z.weg || 0)) * .4; }
      if (u >= U.raus && !Z.gelegt) { Z.gelegt = true; neuer = { l: Z.blei, t: Z.t0 + U.raus }; aufsSchiff(Z.blei); }
      if (h >= Z.ende) { Z.teile.forEach(m => m.fort || verschwinde(m)); Z.fertig = true; if (!vorfuehrung && !satz.length) Z.fehl ? merk('Die Zeile ist verdorben. Mach', 'trotzdem einen Abzug.') : grund(); }
    }
    const armLage = u => u < U.armAb ? 0 : u < U.haengt ? teilweg(u, U.armAb, U.armUnten) : 1 - teilweg(u, U.armAuf, U.armOben);
    const armOrt = a => ({ x: misch(304, 316, a), y: misch(YB, YT, a), s: misch(KLEIN, 1, a) });

    let armVor = -1;
    function maschinenBild(h) {
      let a = 0, lift = VY, hub = 0, rad = 0, blei = false, sam = 0, kol = 0, backe = 7;
      for (const Z of umlaeufe) {
        const u = h - Z.t0; if (u < 0 || u > 5.2) continue; a = Math.max(a, armLage(u));
        if (u < 4.2) { lift = u < 1.1 ? misch(misch(VY, YT, teilweg(u, 0, U.heben)), VY, Math.pow(klemme((u - U.ab) / (U.unten - U.ab)), 1.7)) : misch(misch(VY, YT, teilweg(u, U.auf, U.oben)), VY, teilweg(u, U.haengt + .1, 4.2)); }
        if (u < U.schub + .2) sam = teilweg(u, .02, U.heben) - teilweg(u, U.schub, U.schub + .16);
        if (u > U.guss - .06 && u < 3.1) kol = teilweg(u, U.guss - .06, U.guss + .08) - teilweg(u, U.abriss - .1, U.abriss + .25);
        if (u > 1 && u < U.auf + .1) backe = 7 * (1 - teilweg(u, 1, U.backen) + teilweg(u, U.abriss, U.auf));
        if (u >= U.guss && u < U.raus) { blei = true; } if (u > U.radAn && u < U.raus + .01) rad = 180 * teilweg(u, U.radAn, U.radAus);
      }
      setze(T.sammler, 'transform', `translate(0 ${f1(-54 * sam)})`); setze(T.lift, 'transform', `translate(${VX} ${f1(lift)})`); setze(T.kolben, 'transform', `translate(0 ${f1(24 * kol)})`);
      setze(T.backeR, 'transform', `translate(${f1(backe)} 0)`); setze(T.rad, 'transform', `rotate(${f1(-rad)} ${RADX} ${RADY})`); setze(T.guss, 'display', blei ? 'inline' : 'none');
      if (a !== armVor) {
        armVor = a; const o = armOrt(a), x = o.x - 117 * o.s, y = o.y - 13 * o.s, dx = x - 58, dy = y - 452, n = Math.hypot(dx, dy), qx = -dy / n, qy = dx / n, e = 6 + 5 * o.s, p = (f, q, r) => `${f1(58 + dx * f + qx * q * r)} ${f1(452 + dy * f + qy * q * r)}`;
        setze(T.kopf, 'transform', `translate(${f1(o.x)} ${f1(o.y)}) scale(${Math.round(o.s * 1000) / 1000})`);
        T.balken.innerHTML = `${flach(`M${p(0, 1, 15)}L${p(1, 1, e)}L${p(1, -1, e)}L${p(0, -1, 15)}z`, G[2])}${flach(`M${p(0, -1, 15)}L${p(1, -1, e)}L${p(1, -1, e - 2.6)}L${p(0, -1, 12)}z`, G[4])}${flach(`M${p(0, 1, 15)}L${p(1, 1, e)}L${p(1, 1, e - 4)}L${p(0, 1, 9)}z`, G[1])}${flach(`M${p(.36, 1, 5)}L${p(.86, 1, 2.4)}L${p(.86, -1, 2.4)}L${p(.36, -1, 5)}z`, G[1])}`;
      }
    }
    function laufBild(dt) {
      const ziel = motor ? 1 : 0; tempo += (ziel - tempo) * (1 - Math.exp(-dt / (motor ? .2 : .42))); if (!motor && tempo < .015) tempo = 0;
      phase += dt * tempo; if (!tempo) return false;
      setze(T.gewinde, 'patternTransform', `translate(${f1(phase * 44 % 9)} 0)`); setze(T.riemen, 'patternTransform', `translate(709 ${f1(phase * 332 % 272)})`); setze(T.band, 'stroke-dashoffset', f1(phase * 260 % 14));
      setze(T.scheibe, 'transform', `rotate(${f1(phase * 640 % 360)} 715 38)`); setze(T.stern, 'transform', `rotate(${f1(-phase * 1320 % 360)} 336 330)`); return true;
    }
    function hebelBild(dt) {
      if (!gezogen && hebelZu && k.jetzt > hebelZu) { hebelZiel = 0; hebelZu = null; }
      const vor = hebelweg; hebelweg += (hebelZiel - hebelweg) * (1 - Math.exp(-dt * (hebelZiel ? 26 : 13))); if (Math.abs(hebelweg - hebelZiel) < .3) hebelweg = hebelZiel;
      if (vor !== hebelweg) $$('.hebel').forEach(g => setze(g, 'transform', `translate(0 ${f1(hebelweg * (g.closest('.gabel') ? 1.45 : 1))})`)); return hebelweg !== hebelZiel || !!hebelZu || gezogen;
    }
    function nebenher(h) {
      rutsch.forEach((t, i) => { if (t > 0) { const x = (h - t) / .1; stapelBild(i, x < 1 ? STUFE * (1 - klemme(x)) : 0); if (x >= 1) rutsch[i] = -9; } });
      weg = weg.filter(m => {
        if (m.tw) { const x = klemme((h - m.tw) / .26); if (h < m.tw) return true; if (x >= 1) { m.el.remove(); return false; } m.el.style.display = ''; m.el.setAttribute('transform', `translate(${f1(misch(m.von[0], 40, x))} ${f1(misch(m.von[1], 296, x) - 40 * Math.sin(Math.PI * x))}) scale(${f1(misch(1, .15, x) * 10) / 10})`); return true; }
        if (h < m.ende) return true; const x = (h - m.ende) / .22; if (x >= 1) { if (m.kanal >= 0 && !m.faellt) { stand[m.kanal]++; stapelBild(m.kanal); } verschwinde(m); return false; }
        stell(m, XE - m.w + 60 * x, YS - 70 * x); m.el.setAttribute('opacity', f1(1 - x)); return true;
      });
      if (neuer) { const i = bleie.indexOf(neuer.l), p = i < 0 ? null : fach(i), x = klemme((h - neuer.t) / (U.liegt - U.raus)), l = neuer.l; if (!p || x >= 1) { neuer = null; ordne(); } else l.el.setAttribute('transform', `translate(${f1(misch(RADX - 56, p[0], x))} ${f1(misch(RADY + 41, p[1], x * x))}) scale(${f1(misch(.5, 1, x) * 100) / 100})`); }
      if (rolle) { const x = (h - rolle.t) / .62; if (x >= 1) { rolle.el.remove(); rolle = null; } else rolle.el.setAttribute('transform', `translate(0 ${f1(498 + 66 * Math.sin(Math.PI * klemme(x)))})`); }
    }
    function bild(dt) {
      const h = hZuletzt = k.hoerzeit;
      matrizenImSatz(h); umlaeufe.forEach(Z => umlaufBild(Z, h)); umlaeufe = umlaeufe.filter(Z => !Z.fertig); maschinenBild(h); nebenher(h);
      const dreht = laufBild(dt), hebt = hebelBild(dt), film = filme(dt, h);
      if (motor && !umlaeufe.length && !vorfuehrung && k.jetzt - letzteTat > 14) motorAus();
      return dreht || hebt || film || !!motor || umlaeufe.length > 0 || weg.length > 0 || !!neuer || !!rolle || satz.some(m => h < m.ta + .1);
    }
    function los() { if (laeuft) return; laeuft = true; k.bild((s, dt) => { if (bild(Math.min(dt, .1))) return true; laeuft = false; return false; }); }

    /* ---- Bedienung */
    const ort = (el, e, vb) => { const r = el.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * vb[0], (e.clientY - r.top) / r.height * vb[1]]; };
    /* Tastenfeld: drücken, halten, mit dem Finger darüberfahren. nr() liefert die Nummer der Taste oder null. */
    function tastfeld(el, nr, sofort) {
      let vor = null, uhr = null, wartet = null;
      const halt = () => { uhr?.(); uhr = null; };
      const drueck = (i, bleibt) => { vor = i; if (i === null) return; anschlag(i < 0 ? ' ' : LISTE[i]); halt(); if (!bleibt) return; const noch = () => { if (vor === i) { anschlag(i < 0 ? ' ' : LISTE[i]); uhr = k.nach(.15, noch); } }; uhr = k.nach(.45, noch); };
      el.addEventListener('pointerdown', e => {
        if (e.button) return; const i = nr(e); if (e.pointerType === 'touch' && !sofort(e, i)) { wartet = [i, e.clientX, e.clientY]; return; }
        el.setPointerCapture(e.pointerId); drueck(i, true);
      });
      el.addEventListener('pointermove', e => { if (vor === null) return; for (const p of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const i = nr(p); if (i === null || i === vor) continue; /* übersprungene Tasten derselben Spalte nachholen */ if (i >= 0 && vor >= 0 && (i / 6 | 0) === (vor / 6 | 0)) { const s = Math.sign(i - vor); for (let j = vor + s; j !== i; j += s) drueck(j); } drueck(i); } });
      const aus = e => { if (wartet && e.type === 'pointerup' && Math.hypot(e.clientX - wartet[1], e.clientY - wartet[2]) < 12 && wartet[0] !== null) anschlag(wartet[0] < 0 ? ' ' : LISTE[wartet[0]]); wartet = null; vor = null; halt(); };
      for (const a of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(a, aus);
    }
    const nrGross = e => { const [x, y] = ort($('.tastfeld'), e, [395, 156]), c = Math.round((x + 294 - PULT.x) / PULT.sx), r = klemme(Math.round((y + 391 - PULT.y) / PULT.sy), 0, 5); return x < 16 ? -1 : c < 0 || c > 14 ? null : c * 6 + r; };
    tastfeld($('.tastfeld'), nrGross, (e, i) => i >= 0 && i < 12);
    const nrKlein = e => { const [x, y] = ort($('.tf2'), e, [660, 264]), c = Math.floor(x / 44), r = klemme(Math.floor(y / 44), 0, 5); return c < 0 || c > 14 ? null : c * 6 + r; };
    tastfeld($('.feld2'), nrKlein, () => false); tastfeld($('.lauf2'), nrKlein, () => true);
    $('.spatium').addEventListener('click', () => anschlag(' '));

    /* Der Hebel: ziehen oder antippen. Er löst einmal aus, wenn er unten ist. */
    function hebel(el, weg) {
      let y0 = null, ausgeloest = false;
      el.addEventListener('pointerdown', e => { if (e.button) return; el.setPointerCapture(e.pointerId); y0 = e.clientY; ausgeloest = false; gezogen = true; los(); });
      el.addEventListener('pointermove', e => { if (y0 === null) return; hebelZiel = hebelweg = klemme((e.clientY - y0) / el.getBoundingClientRect().height * weg, 0, 66); $$('.hebel').forEach(g => setze(g, 'transform', `translate(0 ${f1(hebelweg * (g.closest('.gabel') ? 1.45 : 1))})`)); if (hebelweg > 42 && !ausgeloest) { ausgeloest = true; giessen(); } });
      const ab = e => { if (y0 === null) return; const kurz = e.type === 'pointerup' && Math.abs(e.clientY - y0) < 8 && !ausgeloest; y0 = null; gezogen = false; if (kurz) zieh(); else { hebelZiel = 0; los(); } };
      for (const a of ['pointerup', 'pointercancel']) el.addEventListener(a, ab);
    }
    function zieh() { hebelZiel = 62; hebelZu = k.jetzt + .24; los(); return giessen(); }
    hebel($('.hebelgriff'), 146); hebel($('.gabel'), 182);
    $('.gabel').addEventListener('click', e => { if (!e.detail) zieh(); });
    const schalte = () => { if (motor) { if (umlaeufe.length) return merk('Erst wird die Zeile', 'fertig gegossen.'); motorAus(); los(); } else { motorAn(k.jetzt + .01); tat(); } };
    const knoepfe = [['.schalter', schalte], ['.schiff', abzug], ['.kessel', schmelzen], ['.hebelgriff', zieh]];
    for (const [s, fn] of knoepfe) { const el = $(s); if (s !== '.hebelgriff') el.addEventListener('click', fn); el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) fn(); } }); }
    $('.sammler').addEventListener('click', heraus); $('.zum-abzug').addEventListener('click', abzug); blatt.addEventListener('click', () => { schliesse(); maschine.focus({ preventScroll: true }); }); $('.einschmelzen').addEventListener('click', schmelzen);
    maschine.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && !e.target.closest('button,[role=button]')) { e.preventDefault(); maschine.focus({ preventScroll: true }); } });
    let wiederholt = 0;
    maschine.addEventListener('keydown', e => {
      if (e.metaKey || (e.ctrlKey && !e.altKey) || e.isComposing) return;
      if (e.key === 'Escape') return schliesse();
      if (e.target.closest('button')) return;
      if (e.repeat) { if (performance.now() - wiederholt < 90) { if (e.key.length === 1) e.preventDefault(); return; } } wiederholt = performance.now();
      if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat) zieh(); } else if (e.key === 'Backspace') { e.preventDefault(); heraus(); }
      else if (e.key.length === 1) { e.preventDefault(); anschlag(e.key); }
    });
    blatt.addEventListener('keydown', e => { if (e.key === 'Escape') { schliesse(); maschine.focus({ preventScroll: true }); } });

    LISTE.forEach((z, i) => stapelBild(i)); maschinenBild(-1); grund(false); filme(0, 0);
    new ResizeObserver(() => { if (!laeuft) filme(0, hZuletzt); }).observe(buehne);

    /* Alles, was in der Luft hängt, an seinen Platz bringen. Fertige Zeilen bleiben, der Sammler auch. */
    function aufraeumen() {
      for (const Z of umlaeufe) { if (!Z.gelegt) aufsSchiff(Z.blei); Z.teile.forEach(m => m.fort || verschwinde(m)); }
      umlaeufe = []; neuer = null; weg.forEach(m => m.el.remove()); weg = []; rolle?.el.remove(); rolle = null;
      if (vorfuehrung) { satz.forEach(m => m.el.remove()); satz = vorfuehrung.satz; satz.forEach(m => { T.teile.append(m.el); }); vorfuehrung = null; }
      satz.forEach(m => { m.t0 = m.t1 = m.ta = -1; m.faellt = false; }); stand.forEach((_, i) => { stand[i] = vorrat[i] - satz.filter(m => m.kanal === i).length; rutsch[i] = -9; stapelBild(i); });
      motor = null; tempo = 0; laeuft = false; sammlerFrei = letzteAnkunft = 0; getippt = -9; geklingelt = MASS - breite(satz) < 30; if (!gezogen) { hebelweg = hebelZiel = 0; hebelZu = null; $$('.hebel').forEach(g => setze(g, 'transform', 'translate(0 0)')); }
      ordne(); matrizenImSatz(0); maschinenBild(-1); filme(0, 0); buehne.querySelectorAll('.tief').forEach(g => g.classList.remove('tief')); if (blatt.hidden) grund(false);
    }

    return {
      async vorfuehren() {
        schliesse(); vorfuehrung = { satz }; satz.forEach(m => m.el.remove()); satz = []; geklingelt = false;
        merk('Jede Taste löst eine Matrize', 'aus. Schau ihr hinterher.', false); motorAn(k.jetzt + .01); tat(); await k.warte(.42);
        for (const z of VORLAGE[vorlage++ % VORLAGE.length]) { anschlag(z); await k.warte(zuf(.066, .1) * (z === ' ' ? 1.3 : 1)); }
        await k.warte(.42); merk('Hebel: Keile füllen die Zeile,', 'dann schießt das Blei ein.', false); zieh(); const Z = umlaeufe.at(-1);
        await k.warte(Z.t0 + U.haengt - k.jetzt); merk('Der Arm hebt die Matrizen hoch,', 'jede fällt in ihren Kanal.', false);
        await k.warte(Z.ende - k.jetzt + .12); motorAus(); await k.warte(.9);
        const alt = vorfuehrung; vorfuehrung = null; if (alt) { satz.forEach(m => m.el.remove()); satz = alt.satz; satz.forEach(m => T.teile.append(m.el)); } grund(false); los();
      },
      ruhe() { aufraeumen(); }
    };
  }

  /* ------------------------------------------------------------------ Texte */
  Museum.exponat({
    id: 'setzmaschine',
    name: 'Zeilensetzmaschine',
    zeit: 'In deutschen Zeitungshäusern von 1897 bis in die 1970er Jahre',
    bedienung: 'Tippe eine Zeile, auf deiner Tastatur oder an der Maschine, und zieh dann den roten Hebel. Die gegossenen Zeilen sammeln sich unten links im Schiff: Tipp sie an, und du bekommst einen Abzug.',
    schild: {
      was: 'Zeitungen wurden aus Blei gesetzt, und diese Maschine goss es Zeile für Zeile: Jede Taste ließ eine kleine Gussform aus Messing fallen, eine Matrize. War die Reihe abgegossen, räumte die Maschine ihre Matrizen selbst wieder ein. Von Hand schaffte ein Setzer rund 1.400 Zeichen in der Stunde, an der Maschine waren es etwa 6.000.',
      ende: 'In den 1970er Jahren verdrängten Fotosatz und Bildschirme das Blei: bei der Rheinpfalz im Frühjahr 1977, bei der Frankenpost in Hof am 20. Januar 1978. Wenige Wochen später streikten Drucker und Setzer drei Wochen lang, viele Verleger sperrten aus. Laut Gewerkschaft ging es nicht um Lohn, sondern um den Beruf: Der neue Tarifvertrag sicherte Fachkräften wie den Schriftsetzern für acht Jahre Gestaltung und Korrektur an den neuen Textsystemen.',
      klang: 'Eine Matrize schlägt nie nur einmal auf: Sie fällt aus dem Magazin, rutscht über ein Band und prallt im Sammler mehrmals gegen ihre Nachbarn. Weil jedes Plättchen anders breit ist und anders trifft, klimpert es immer ähnlich und nie gleich. Nach dem Guss hängen die Matrizen mit ihren Zähnen an einer Schiene, und jede fällt genau dort, wo die Zähne keinen Halt mehr finden. Darum rasselt deine Zeile am Ende noch einmal, hier schneller als im Original, das für einen Umlauf fast neun Sekunden brauchte.'
    },
    quellen: [
      { titel: 'Sounds of Changes: Tonaufnahme einer Zeilensetzmaschine von 1959, Vorlage für den Klang (englisch)', url: 'https://www.soundsofchanges.eu/sound/linotype-line-casting-machine/' },
      { titel: 'Druckmarkt Schweiz 82 (2015): A Line of Types, erste Bestellungen deutscher Zeitungen 1897', url: 'https://www.druckmarkt.com/archiv/ch/82/34_A%20Line%20of%20Types.pdf' },
      { titel: 'Wikipedia: Linotype-Setzmaschine, Aufbau, Tastatur und Leistung', url: 'https://de.wikipedia.org/wiki/Linotype-Setzmaschine' },
      { titel: 'Wikipedia: Linotype machine, Umlaufzeit und Ablegen der Matrizen (englisch)', url: 'https://en.wikipedia.org/wiki/Linotype_machine' },
      { titel: 'Gutenberg-Museum Mainz: Foto der deutschen Tastatur, Vorlage für die Belegung', url: 'https://www.nothingisreal.com/photos/Mainz_2005-07-17/Gutenberg_Museum/tn/img_0205.jpg.index.html' },
      { titel: 'Wikipedia: Etaoin shrdlu, die Unsinnszeile der Setzer (englisch)', url: 'https://en.wikipedia.org/wiki/Etaoin_shrdlu' },
      { titel: 'Die Rheinpfalz: Gutenbergs eifrige Erben, Ende des Bleisatzes 1977', url: 'https://www.rheinpfalz.de/startseite_artikel,-gutenbergs-eifrige-erben-_arid,5114532.html' },
      { titel: 'Stadtarchiv Hof: letzter Bleisatz bei der Frankenpost, 20. Januar 1978', url: 'https://www.deutsche-digitale-bibliothek.de/item/CW75E5EKVPOVS7JNWR4UOKAPG6YW4QVI' },
      { titel: 'Gewerkschaftliche Monatshefte 5/1978: Leonhard Mahlein, Vorsitzender der IG Druck und Papier, über den Streik', url: 'https://library.fes.de/gmh/main/pdf-files/gmh/1978/1978-05-a-261.pdf' },
      { titel: 'Gewerkschaftliche Monatshefte 5/1978: Tarifvertrag über rechnergesteuerte Textsysteme im Wortlaut', url: 'https://library.fes.de/gmh/main/pdf-files/gmh/1978/1978-05-Dokumentationen-303.pdf' }
    ],
    mini: MINI, probe, aufbau
  });
})();
