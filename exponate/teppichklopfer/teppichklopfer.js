/* Teppichklopfer: Hinterhof mit Teppichstange. Der Teppich ist ein gerechnetes Tuch, der Hof eine gerechnete Raumantwort.
   Schlagklang nach einer Aufnahme des Projekts Work With Sounds (2015): Anstieg unter 1 ms, 7 ms Kraft, nach 20 ms 25 dB leiser,
   Schwerpunkt 400 bis 630 Hz, Flattern bis 0,4 s, Echos nach 40, 137, 225 und 338 ms, etwa 0,9 s von Schlag zu Schlag. */
(() => {
  'use strict';
  const X = 'teppichklopfer', p = X + '-', TAU = Math.PI * 2;
  const klemme = (x, a, b) => Math.min(b, Math.max(a, x)), misch = (a, b, u) => a + (b - a) * u;
  const zufall = (a, b) => a + Math.random() * (b - a), r1 = x => +x.toFixed(1), weich = u => u * u * (3 - 2 * u);
  const ruhig = matchMedia('(prefers-reduced-motion:reduce)');

  /* ================= Klang ================= */

  /* Der Hof: 24 m bis zum Haus gegenüber, 12 m hinter uns, 9 und 14 m zu den Seitenflügeln, oben offen. Spiegelquellen bei 343 m/s. */
  const HOF = { l: -9, r: 14, v: -12, h: 24 }, antworten = new WeakMap(), sender = new WeakMap();
  function hofantwort(ctx) {
    if (antworten.has(ctx)) return antworten.get(ctx);
    const sr = ctx.sampleRate, n = Math.floor(sr * 1.5), b = ctx.createBuffer(2, n, sr), B = HOF.r - HOF.l, T = HOF.h - HOF.v, direkt = 2.3;
    const lagen = [0, 1, 2, 3].map(() => [new Float32Array(n), new Float32Array(n)]);
    const spiegel = (a, l) => { const r = []; for (let m = -2; m <= 2; m++) r.push([2 * m * l, Math.abs(2 * m)], [2 * a + 2 * m * l, Math.abs(2 * m - 1)]); return r; };
    for (const [x, nx] of spiegel(HOF.l, B)) for (const [y, ny] of spiegel(HOF.v, T)) {
      const z = nx + ny; if (!z || z > 6) continue; const gegenueber = nx < 2 && Math.abs(y - 2 * HOF.h) < 1 ? 1.9 : 1;
      const weg = Math.hypot(x - 0.4, y + 2.2), t = (weg - direkt) / 343, g = 3.7 * gegenueber * direkt / weg * Math.pow(0.8, z), i0 = Math.floor(t * sr); if (i0 >= n - 400) continue;
      const seite = klemme(x / weg, -1, 1) * 0.75, lage = lagen[Math.min(3, z - 1)];
      for (let q = 0, a = g; q < 5; q++, a *= 0.55) { const i = i0 + (q ? Math.floor(Math.random() * sr * 0.0016 * (1 + z)) : 0), s = q && Math.random() < 0.4 ? -a : a; lage[0][i] += s * Math.sqrt(0.5 - seite / 2); lage[1][i] += s * Math.sqrt(0.5 + seite / 2); }
    }
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      [5200, 3800, 2700, 1900].forEach((f, j) => { const a = 1 - Math.exp(-TAU * f / sr), q = lagen[j][c]; let y = 0; for (let i = 0; i < n; i++) d[i] += (y += a * (q[i] - y)); });
      let y = 0; for (let i = Math.floor(sr * 0.045); i < n; i++) { const t = i / sr; y += 0.22 * ((Math.random() * 2 - 1) - y); d[i] += y * 0.011 * Math.pow(10, -3 * t / 1.15) * Math.min(1, (t - 0.045) * 18); }
    }
    antworten.set(ctx, b); return b;
  }
  function hof(k) {                                                          // je Bus genau ein Faltungshall: nach ruhe() ist k.aus ein neuer Knoten
    const bus = k.aus; let c = sender.get(bus);
    if (!c) { c = k.ctx.createConvolver(); c.normalize = false; c.buffer = hofantwort(k.ctx); c.connect(bus); sender.set(bus, c); }
    return c;
  }
  function spiele(k, puffer, t, pegel, { ziel, echo = 1, seite = 0, tief = 0, tempo = 1 } = {}) {
    const q = k.merke(k.ctx.createBufferSource()), g = k.ctx.createGain(); q.buffer = puffer; q.playbackRate.value = tempo; g.gain.value = pegel; let a = g; q.connect(g);
    if (tief) { const f = k.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = tief; f.Q.value = 0.5; a.connect(f); a = f; }
    if (seite && k.ctx.createStereoPanner) { const s = k.ctx.createStereoPanner(); s.pan.value = seite; a.connect(s); a = s; }
    a.connect(ziel || k.aus); if (echo) { const e = k.ctx.createGain(); e.gain.value = echo; a.connect(e).connect(hof(k)); }
    q.start(t); return q;
  }

  /* Ein Schlag auf den Teppich, Probe für Probe gerechnet: Die Schlaufen treffen kurz nacheinander, das Gewebe und die Luft dahinter
     antworten stark gedämpft, dann klatscht die vordere Lage auf die hintere und flattert aus. */
  function knall(ctx, { st = 0.7, flach = 1, rand = 0, oben = 0, masse = 1, hell = 1 }) {
    const sr = ctx.sampleRate, n = Math.floor(sr * 0.75), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0), kraft = new Float32Array(Math.floor(sr * 0.05));
    const zahl = Math.round(3 + 5 * flach), fenster = 0.0075 - 0.0025 * st;
    for (let i = 0; i < zahl; i++) {
      const t = i ? Math.pow(Math.random(), 1.4) * fenster : 0, br = zufall(0.0006, 0.0013) * (1.5 - 0.7 * st) / hell, a = i ? zufall(0.3, 0.75) : 1, i0 = Math.floor(t * sr), m = Math.max(3, Math.floor(br * sr));
      for (let j = 0; j < m; j++) kraft[i0 + j] += a * Math.sin(Math.PI * j / m) ** 2 * 2 / m;
    }
    const f = (0.9 + 0.35 * oben + 0.12 * rand) / Math.sqrt(masse), tief = flach * (1 - 0.55 * rand) * (1 - 0.3 * oben);
    const moden = [[78, 0.018, 0.3 * tief], [132, 0.013, 0.34 * tief], [215, 0.0085, 0.26], [345, 0.0062, 0.4], [490, 0.005, 0.5], [700, 0.0036, 0.34], [1080, 0.0026, 0.3 * hell], [1750, 0.0018, 0.34 * hell], [2900, 0.0012, 0.4 * hell]];
    const bis = Math.floor(sr * 0.13);
    for (const [f0, tau, a] of moden) {
      const w = TAU * f0 * f * zufall(0.94, 1.06) / sr, r = Math.exp(-1 / (tau * sr)), c1 = 2 * r * Math.cos(w), c2 = r * r, e = a * Math.sin(w); let y1 = 0, y2 = 0;
      for (let i = 0; i < bis; i++) { const y = c1 * y1 - c2 * y2 + (kraft[i] || 0); y2 = y1; y1 = y; d[i] += y * e; }
    }
    for (let i = 0, t0 = 1 - Math.exp(-TAU * 260 / sr), y = 0, z = 0; i < bis; i++) { y += t0 * (d[i] - y); z += t0 * (d[i] - y - z); d[i] = d[i] - y - z * 0.5; }      // eine kleine Fläche strahlt Tiefes schlecht ab
    let h = 0, l = 0, l2 = 0; const ah = 1 - Math.exp(-TAU * 420 / sr), al = 1 - Math.exp(-TAU * (2900 + 2300 * st) * hell / sr);
    for (let i = 0, m = Math.floor(sr * 0.05); i < m; i++) { const t = i / sr, hk = t < 0.0055 ? 1 : Math.exp(-(t - 0.0055) / 0.0031), w = Math.random() * 2 - 1; l += al * (w - l); l2 += al * (l - l2); h += ah * (l2 - h); d[i] += (l2 - h) * hk * Math.min(1, t / 0.0003) * 1.15 * (0.55 + 0.45 * st); }
    /* zweite Lage und Flattern: weiche Klapse in immer größerem Abstand, am Rand mehr davon */
    const klapse = [[zufall(0.026, 0.04), 0.26 * flach, 0.007, 420]]; let t = zufall(0.06, 0.085);
    for (let a = 0.15 * (1 + 1.3 * rand); t < 0.6; t += zufall(0.04, 0.085) * (1 + t)) klapse.push([t, a * Math.exp(-t / (0.2 + 0.1 * rand)) * zufall(0.5, 1.2), zufall(0.012, 0.024), zufall(500, 1100)]);
    for (const [t0, a, tau, fg] of klapse) {
      const i0 = Math.floor(t0 * sr), m = Math.min(n - i0, Math.floor(tau * 6 * sr)), g = 1 - Math.exp(-TAU * fg / sr), g2 = 1 - Math.exp(-TAU * 160 / sr); let x = 0, x2 = 0;
      for (let i = 0; i < m; i++) { const s = i / sr; x += g * ((Math.random() * 2 - 1) - x); x2 += g2 * (x - x2); d[i0 + i] += (x - x2) * 2.6 * a * Math.min(1, s / 0.004) * Math.exp(-s / tau); }
    }
    let x = 0; for (let i = 0; i < n; i++) { const s = i / sr; x += 0.1 * ((Math.random() * 2 - 1) - x); d[i] = Math.tanh((d[i] + x * 0.085 * (1 + rand) * Math.exp(-s / 0.16) * Math.min(1, s / 0.01)) * 2.1) * Math.min(1, (n - i) / (0.05 * sr)); }   // im Hof ist der Knall so laut, dass das Ohr ihn staucht
    return b;
  }

  /* Stahlrohr, 48 mm dick, zwischen den Pfosten 2,4 m lang: Biegemoden nach Bernoulli, f ~ β². Die tiefste (51 Hz) hört man kaum. */
  const ROHR = [7.853, 10.996, 14.137, 17.279, 20.42, 23.562, 26.704, 29.845, 32.987].map(b => 50.7 * (b / 4.73) ** 2);
  function rohr(k, t, pegel, { frei = 1, tempo = 1, ziel } = {}) {
    const st = [0.3, 0.55, 0.85, 0.75, 0.6, 0.45, 0.34, 0.24, 0.14], ab = [0.6, 0.9, 1.0, 0.85, 0.66, 0.5, 0.38, 0.28, 0.2];
    const g = k.ctx.createGain(); g.gain.value = 1; g.connect(ziel || k.aus); g.connect(hof(k));
    k.koerper({ t, pegel, streuung: 0.004, moden: ROHR.map((f, i) => [f * tempo, st[i] * zufall(0.6, 1.1) * 0.3, ab[i] * misch(0.25, 1, frei)]), ziel: g });
    return g;
  }
  function klirren(k, t, pegel) {                                            // lose Schellen und Ösen am Gestell
    for (let i = 0, s = zufall(0.004, 0.012); i < 4; i++, s += zufall(0.013, 0.045)) { const a = pegel * Math.pow(0.55, i); k.stoss({ t: t + s, dauer: 0.004, freq: zufall(2300, 3900), q: 3, pegel: a * 0.7 }); rohr(k, t + s, a * 0.4, { frei: 0.12, tempo: zufall(1.4, 1.5) }); }
  }
  /* Hiebton: Wirbel lösen sich hinter dem 6 mm dicken Rattan mit f = 0,2 · v / d ab. 15 m/s ergeben 500 Hz. */
  const hiebton = v => klemme(0.2 * v / 0.006, 60, 1100);
  function sausen(k, t, dauer, v, pegel) {
    const r = k.rauschen('rosa'), g = k.ctx.createGain(), n = 10; g.gain.setValueAtTime(0, t);
    for (const [teil, q, a] of [[1, 3.2, 1], [0.36, 2, 0.7]]) {
      const f = k.ctx.createBiquadFilter(), h = k.ctx.createGain(); f.type = 'bandpass'; f.Q.value = q; h.gain.value = a * 2.2; f.frequency.setValueAtTime(hiebton(v * 0.12) * teil, t);
      for (let i = 1; i <= n; i++) f.frequency.linearRampToValueAtTime(Math.max(50, hiebton(v * misch(0.12, 1, (i / n) ** 1.6)) * teil), t + dauer * i / n);
      r.connect(f).connect(h).connect(g);
    }
    for (let i = 1; i <= n; i++) g.gain.linearRampToValueAtTime(pegel * (i / n) ** 3.4, t + dauer * i / n);
    g.gain.linearRampToValueAtTime(0, t + dauer + 0.014); g.connect(k.aus); const e = k.ctx.createGain(); e.gain.value = 0.4; g.connect(e).connect(hof(k)); r.start(t, zufall(0, 3)); r.stop(t + dauer + 0.05);
  }

  /* Der ganze Treffer. was: 'teppich', 'stange' oder 'pfosten'. */
  function treffer(k, t, s) {
    const { was = 'teppich', st = 0.7, oben = 0 } = s;
    if (was !== 'teppich') {
      const l = 0.2 + 0.8 * st; k.stoss({ t, dauer: 0.006, freq: 1500, q: 0.7, pegel: 0.32 * l }); k.koerper({ t, pegel: 0.3 * l, moden: [[610, 0.6, 0.03], [1130, 0.4, 0.02], [310, 0.4, 0.03]] });
      rohr(k, t, 0.62 * l, was === 'pfosten' ? { tempo: 1.62, frei: 0.5 } : {}); klirren(k, t, 0.09 * l); return;
    }
    spiele(k, knall(k.ctx, s), t, 0.16 + 0.48 * Math.pow(st, 1.2));
    rohr(k, t + 0.004, (0.028 + 0.1 * oben ** 1.5) * st, { frei: 0.22 + 0.2 * oben }); if (st > 0.45) klirren(k, t + 0.012, (0.012 + 0.03 * oben) * st);
  }

  /* Turmuhr, weit weg: vier Viertelschläge zur vollen Stunde */
  function glocke(k, t, schlaege) {
    const f = k.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500; f.connect(k.aus); f.connect(hof(k));
    for (let i = 0; i < schlaege; i++) k.koerper({ t: t + i * 1.05, pegel: 0.055, streuung: 0.0006, moden: [[196, 0.3, 3.4], [392, 0.75, 2.6], [466, 0.5, 2], [587, 0.25, 1.5], [784, 0.7, 1.7], [1176, 0.22, 0.9], [1568, 0.12, 0.6]].map(m => [m[0] * (i % 2 ? 0.84 : 1), m[1], m[2]]), ziel: f });
  }
  function fensterlaut(k, t, auf, seite) {
    const s = k.ctx.createStereoPanner ? k.ctx.createStereoPanner() : k.ctx.createGain(); if (s.pan) s.pan.value = seite; s.connect(k.aus); s.connect(hof(k));
    if (auf) { k.stoss({ t, dauer: 0.01, freq: 1300, pegel: 0.12, ziel: s }); k.koerper({ t, pegel: 0.09, moden: [[240, 0.7, 0.06], [530, 0.5, 0.04]], ziel: s }); for (let i = 0; i < 7; i++) k.stoss({ t: t + 0.05 + i * 0.022 + zufall(0, 0.008), dauer: 0.012, freq: 620 + i * 60, q: 9, pegel: 0.09, ziel: s }); k.koerper({ t: t + 0.24, pegel: 0.07, moden: [[180, 0.8, 0.07], [410, 0.4, 0.05]], ziel: s }); }
    else { k.stoss({ t, dauer: 0.02, freq: 700, q: 0.7, pegel: 0.3, ziel: s }); k.koerper({ t, pegel: 0.26, moden: [[118, 0.9, 0.1], [265, 0.7, 0.07], [610, 0.3, 0.04]], ziel: s }); for (let i = 0; i < 5; i++) k.koerper({ t: t + 0.012 + i * 0.021, pegel: 0.03 * 0.7 ** i, moden: [[2100, 0.5, 0.03], [2950, 0.4, 0.025]], ziel: s }); }
  }
  function tuchzug(k, t, dauer) {                                            // Teppich rutscht über das Rohr
    const r = k.rauschen('rosa'), f = k.ctx.createBiquadFilter(), g = k.ctx.createGain(); f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(1300, t + dauer);
    g.gain.setValueAtTime(0, t); for (let i = 1; i < 12; i++) g.gain.linearRampToValueAtTime(zufall(0.08, 0.2) * Math.sin(Math.PI * i / 12), t + dauer * i / 12); g.gain.linearRampToValueAtTime(0, t + dauer); r.connect(f).connect(g).connect(k.aus); r.start(t, zufall(0, 3)); r.stop(t + dauer + 0.05);
  }

  /* Gemecker ohne Worte: Kehlkopfpuls durch vier Formanten, je Silbe [Vokal, Dauer, Tonhöhe, Pause davor]. */
  const VOKAL = { a: [760, 1250, 2500], ä: [600, 1700, 2450], e: [430, 2000, 2600], i: [300, 2200, 2950], o: [460, 860, 2350], u: [330, 780, 2200], ö: [430, 1500, 2300] };
  const REDEN = [
    { text: ['Es ist elf! Schluss', 'mit der Klopferei!'], silben: [['ä', 0.13, 1.1], ['i', 0.12, 1.15], ['ä', 0.26, 1.42], ['u', 0.2, 1.3, 0.16], ['i', 0.1, 1.1], ['e', 0.1, 1.08], ['o', 0.17, 1.38], ['ä', 0.1, 1.15], ['a', 0.3, 0.95]] },
    { text: ['Von sieben bis elf!', 'Steht auf dem Schild!'], silben: [['o', 0.14, 1.12], ['i', 0.17, 1.4], ['e', 0.09, 1.1], ['i', 0.12, 1.12], ['ä', 0.3, 1.5], ['ä', 0.2, 1.35, 0.16], ['a', 0.13, 1.2], ['e', 0.1, 1.12], ['i', 0.34, 1.02]] },
    { text: ['Jetzt reicht’s! Ich', 'schreib dem Hauswirt!'], silben: [['ä', 0.16, 1.4], ['a', 0.36, 1.72], ['i', 0.1, 1.2, 0.14], ['a', 0.2, 1.55], ['e', 0.1, 1.25], ['a', 0.22, 1.6], ['i', 0.36, 1.05]] }
  ];
  function dauerVon(rede) { return rede.silben.reduce((s, x) => s + x[1] + (x[3] || 0.018), 0.05); }
  function gemecker(ctx, rede) {
    const sr = ctx.sampleRate, n = Math.floor(sr * (dauerVon(rede) + 0.15)), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0); let ph = 0, i0 = Math.floor(0.03 * sr), f0 = 150, vor = VOKAL.ä; const z = [0, 1, 2, 3].map(() => [0, 0]);
    for (const [v, dauer, hoch, luecke = 0.018] of rede.silben) {
      i0 += Math.floor(luecke * sr); const m = Math.floor(dauer * sr), F = VOKAL[v];
      for (let i = 0; i < m && i0 + i < n; i++) {
        const u = i / m, s = i / sr, ziel = 138 * hoch * (1 + 0.1 * Math.sin(Math.PI * Math.min(1, u * 1.3)) - 0.12 * u); f0 += (ziel - f0) * 0.0016;
        ph += f0 * (1 + 0.012 * Math.sin(TAU * 27 * s) + 0.02 * (Math.random() - 0.5)) / sr; if (ph >= 1) ph -= 1;
        const puls = ph < 0.62 ? Math.sin(Math.PI * ph / 0.62) ** 2 * (1 - 0.35 * ph) - 0.42 : -0.42, q = puls + (Math.random() - 0.5) * 0.16, hk = Math.min(1, s / 0.022) * Math.min(1, (dauer - s) / 0.035), ein = Math.min(1, s / 0.055); let y = 0;
        for (let j = 0; j < 4; j++) { const f = j < 3 ? misch(j ? vor[j] : 230, F[j], weich(ein)) : 3400, bw = [95, 120, 190, 280][j], r = Math.exp(-Math.PI * bw / sr), c = 2 * r * Math.cos(TAU * f / sr), yy = c * z[j][0] - r * r * z[j][1] + q * (1 - r) * 2; z[j][1] = z[j][0]; z[j][0] = yy; y += yy * [1, 1.15, 0.6, 0.25][j]; }
        d[i0 + i] += Math.tanh(y * 1.6) * hk * (0.55 + 0.35 * hoch);
      }
      i0 += m; vor = F;
    }
    let a = 0, c = 0; const g = 1 - Math.exp(-TAU * 260 / sr); for (let i = 0; i < n; i++) { a += g * (d[i] - a); const y = d[i] - a; c += g * (y - c); d[i] = y - c; }      // aus dem Fenster kommt wenig Tiefes an
    return b;
  }

  /* ================= Teppiche ================= */
  const FRANSE = 13;
  const malen = g => ({ f: (c, x, y, b, h) => { g.fillStyle = c; g.fillRect(x, y, b, h); }, weg: (c, d) => { g.fillStyle = c; g.fill(new Path2D(d)); }, kreis: (c, x, y, r) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } });
  const raute = (m, c, x, y, a, b, n) => { for (let i = 0; i < n; i++) { const h = b / n, w = a * (1 - i / n); m.f(c, x - w, y - (i + 1) * h, 2 * w, h + 0.3); m.f(c, x - w, y + i * h - 0.3, 2 * w, h + 0.3); } };   // Treppenkanten wie geknüpft
  const TEPPICHE = [
    { name: 'Orientteppich', klang: { masse: 1.15, hell: 0.85 }, traege: 1, staub: 1, rolle: ['#1f2c50', '#b3252f', '#f0dcae', '#b3252f'], rueck: '#7d3a3c',
      muster(g, w, h) {
        const m = malen(g), R = '#b5262f', N = '#1f2c50', C = '#f3dfb4', G = '#dd9b2c', T = '#2c7f88', D = '#8d1a27', innen = 47;
        m.f(R, 0, 0, w, h);
        const feld = () => { g.save(); g.beginPath(); g.rect(innen, -40, w - 2 * innen, h - innen + 40); g.clip(); };
        feld(); for (let j = -1, y = 6; y < h; j++, y += 21) for (let x = w / 2 - 252 + (j & 1 ? 0 : 14); x < w; x += 28) { raute(m, D, x, y, 7, 7, 4); raute(m, (j + Math.round(x / 28)) % 3 ? G : C, x, y, 3.4, 3.4, 2); }
        const gross = (y, s) => { for (const [a, b, n, c] of [[122, 118, 11, C], [115, 111, 11, N], [99, 95, 10, T], [93, 89, 10, N], [84, 80, 9, G], [79, 75, 9, R], [52, 49, 6, C], [47, 44, 6, N], [30, 28, 4, G], [25, 23, 4, R], [10, 9, 2, C]]) raute(m, c, w / 2, y, a * s, b * s, n); for (const q of [-1, 1]) { raute(m, C, w / 2 + q * 66 * s, y, 8 * s, 8 * s, 3); raute(m, C, w / 2, y + q * 62 * s, 8 * s, 8 * s, 3); } };
        const s = Math.min(1, (w - 2 * innen) / 262); gross(h * 0.47, s); gross(h * 0.47 - 250 * s, s);
        for (const q of [-1, 1]) { const x = q < 0 ? innen : w - innen; for (const [a, c] of [[72, C], [66, N], [50, G], [45, T], [28, C], [23, R]]) raute(m, c, x, h - innen, a * s, a * s, 7); }
        g.restore();
        const kante = (c, a, b) => { m.f(c, a, -40, b - a, h + 40 - a); m.f(c, w - b, -40, b - a, h + 40 - a); m.f(c, a, h - b, w - 2 * a, b - a); };
        kante(N, 0, 5); kante(C, 5, 8); kante(N, 8, 38); kante(C, 38, 41); kante(D, 41, 45); kante(G, 45, 47);
        const glied = (x, y, i) => { raute(m, i & 1 ? R : T, x, y, 10, 10, 5); raute(m, C, x, y, 6, 6, 3); raute(m, i & 1 ? T : R, x, y, 3, 3, 2); };
        const zahl = Math.round((w - 46) / 26), sb = (w - 46) / zahl; for (let i = 0; i <= zahl; i++) { glied(23 + i * sb, h - 23, i); if (i < zahl) raute(m, G, 23 + (i + 0.5) * sb, h - 23, 2.6, 5, 3); }
        for (let i = 1, y = h - 23 - 26; y > -20; i++, y -= 26) for (const x of [23, w - 23]) { glied(x, y, i); raute(m, G, x, y + 13, 5, 2.6, 3); }
        return '#efe0bd';
      } },
    { name: 'Teppich mit Nierenmuster', klang: { masse: 0.95, hell: 1 }, traege: 0.95, staub: 0.9, rolle: ['#2c3140', '#e6ab2e', '#e8614c', '#8ecbb8'], rueck: '#4a4d58',
      muster(g, w, h) {
        const m = malen(g), A = '#2c3140', S = '#e6ab2e', K = '#e8614c', M = '#8ecbb8', C = '#f4e8cf', F = w / 384;
        m.f(A, 0, 0, w, h); g.save(); g.scale(F, h / 326);
        const niere = (c, x, y, s, dreh) => { g.save(); g.translate(x, y); g.rotate(dreh); g.scale(s, s); m.weg(c, 'M-50-8C-50-36-22-42 2-32C18-25 24-34 40-28C60-20 58 14 36 24C18 32 6 14-10 20C-32 30-50 16-50-8Z'); g.restore(); };
        const strich = (x1, y1, x2, y2) => { g.strokeStyle = C; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); m.kreis(C, x1, y1, 5); m.kreis(S, x2, y2, 5); };
        niere(M, 84, 74, 1.25, 0.3); niere(S, 268, 60, 1.35, -0.5); niere(K, 178, 176, 1.45, 0.1); niere(C, 322, 190, 1.05, 1.2); niere(S, 70, 226, 1.1, -0.8); niere(M, 276, 286, 1.1, 0.4); niere(K, 20, 330, 0.9, 0.6);
        niere(A, 86, 74, 0.55, 0.3); niere(K, 268, 60, 0.6, -0.5); niere(A, 178, 176, 0.62, 0.1); niere(M, 322, 190, 0.42, 1.2); niere(C, 70, 226, 0.45, -0.8);
        strich(150, 24, 192, 104); strich(192, 104, 118, 132); strich(330, 116, 246, 128); strich(246, 128, 262, 232); strich(130, 276, 196, 262); strich(196, 262, 178, 316); strich(346, 262, 372, 306); strich(16, 128, 38, 172);
        m.weg(C, 'M336 20L366 32L340 52Z'); m.weg(K, 'M118 306L146 312L126 334Z'); m.weg(M, 'M20 14L46 20L26 38Z'); m.weg(S, 'M352 236L376 224L372 250Z');
        g.restore(); m.f('#1f2330', 0, -20, 5, h + 20); m.f('#1f2330', w - 5, -20, 5, h + 20); m.f('#1f2330', 0, h - 6, w, 6); return null;
      } },
    { name: 'Flickenteppich', klang: { masse: 0.62, hell: 1.25 }, traege: 0.8, staub: 0.75, rolle: ['#3b6ea5', '#f2ead6', '#d8483c', '#efb63a'], rueck: '#8b8577',
      muster(g, w, h) {
        const m = malen(g), F = ['#d8483c', '#f2ead6', '#3b6ea5', '#efb63a', '#5b9a6b', '#f2ead6', '#8b4a7a', '#2f3e55', '#f2ead6', '#e58a4e', '#3b6ea5', '#d8483c', '#efb63a']; let q = 7;
        const wuerfel = () => (q = (q * 16807) % 2147483647) / 2147483647;
        for (let y = -8, i = 0; y < h; i++) { const d = 7 + Math.floor(wuerfel() * 3) * 5, c = F[i % F.length]; m.f(c, 0, y, w, d); for (let z = 0; z < d; z += 5) for (let x = (z / 5 & 1) * 6 - 3; x < w; x += 12) { m.f('rgba(20,18,30,.16)', x + 5, y + z, 6, 4.6); if (wuerfel() < 0.16) m.f(F[Math.floor(wuerfel() * F.length)], x, y + z, 11, 4.6); } y += d; }
        for (let x = 9; x < w; x += 12) m.f('rgba(255,250,235,.2)', x, -10, 1.4, h + 10); return '#f2ead6';
      } }
  ];

  /* ================= Zeichnung ================= */
  /* Der Kopf des Klopfers ist ein Knoten in einem Zug: drei Rohre laufen nebeneinander, an jeder Kreuzung abwechselnd oben und unten. */
  const KNOTEN = (() => {
    const P = 7, Q = 3, N = 720, z = []; for (let i = 0; i < N; i++) { const a = i / N * Q * TAU, c = Math.cos(P * a / Q); let dw = ((a % TAU) / TAU + 1) % 1; dw = Math.min(dw, 1 - dw); const aussen = c > 0 && dw < 0.09 ? 1 : 0, r = 0.64 + 0.36 * c + aussen * 0.42 * Math.cos(dw / 0.09 * Math.PI / 2) ** 2 * c; z.push([Math.sin(a) * r * 52, Math.cos(a) * r * 55]); }
    const normal = i => { const a = z[(i + N - 1) % N], b = z[(i + 1) % N], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
    const bahn = (von, bis, ab) => { let s = ''; for (let i = von; i <= bis; i += 2) { const j = (i + N) % N, [x, y] = z[j], [nx, ny] = normal(j); s += (i === von ? 'M' : 'L') + r1(x + nx * ab) + ' ' + r1(y + ny * ab); } return s; };
    const kreuz = []; for (let i = 0; i < N; i++) for (let j = i + 6; j < N; j++) { if (i < 6 && j > N - 6) continue; const a = z[i], b = z[(i + 1) % N], c = z[j], d = z[(j + 1) % N], n = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (!n) continue; const u = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / n, v = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / n; if (u >= 0 && u < 1 && v >= 0 && v < 1) kreuz.push([i, j]); }
    const alle = kreuz.flatMap(([i, j], n) => [[i, n], [j, n]]).sort((a, b) => a[0] - b[0]), oben = []; alle.forEach(([i], n) => { if (n % 2) oben.push(i); });
    const lagen = (von, ab) => von.map(([a, b]) => bahn(a, b, ab)).join('');
    const ganz = [[0, N]], kurz = oben.map(i => [i - 11, i + 11]);
    return { ganz: [-4.3, 0, 4.3].map(a => lagen(ganz, a)).join(''), kurz: [-4.3, 0, 4.3].map(a => lagen(kurz, a)).join(''), mitte: lagen(ganz, 0), mitteKurz: lagen(kurz, 0) };
  })();
  function klopferSvg(q) {
    const rohrstrich = (d, w) => `<path d="${d}" stroke="#7c4a1c" stroke-width="${w}"/><path d="${d}" stroke="#c8893c" stroke-width="${w - 1.1}" transform="translate(-.35 -.35)"/><path d="${d}" stroke="#ecc07a" stroke-width="${r1(w * 0.3)}" transform="translate(-.9 -.9)"/>`;
    const dreh = []; for (let y = 70; y < 222; y += 9) dreh.push(`M-9 ${y + 9}L9 ${y - 3}V${y - 0.6}L-9 ${y + 11.4}Z`);
    const wickel = []; for (let y = 72; y < 94; y += 4.4) wickel.push(`M-9 ${r1(y)}H9`);
    return `<g fill="none" stroke-linejoin="round" stroke-linecap="butt">${rohrstrich(KNOTEN.ganz, 4.5)}<path d="${KNOTEN.mitteKurz}" stroke="#5b3413" stroke-width="15.4"/>${rohrstrich(KNOTEN.kurz, 4.5)}</g>
      <clipPath id="${q}griff"><path d="M-6.5 74H6.5L7.5 214A7.5 7.5 0 0 1-7.5 214Z"/></clipPath><g clip-path="url(#${q}griff)"><path d="M-9 60H9V230H-9Z" fill="#c8893c"/><path d="M-9 60H-3.4V230H-9Z" fill="#e3ad62"/><path d="M4 60H9V230H4Z" fill="#a3682a"/><path d="${dreh.join('')}" fill="#7c4a1c"/></g>
      <path d="M-8.6 70H8.6V94H-8.6Z" fill="#a3682a"/><path d="${wickel.join('')}" stroke="#e3ad62" stroke-width="2.6"/><path d="M4.4 70H8.6V94H4.4Z" fill="#7c4a1c" opacity=".5"/>
      <path d="M-8.4 200H8.4V222Q8.4 226 4 226H-4Q-8.4 226-8.4 222Z" fill="#8f979b"/><path d="M-8.4 200H-4.6V224Q-8.4 225-8.4 222Z" fill="#c9d0d3"/><path d="M4 200H8.4V222Q8.4 226 4 226Z" fill="#6a7377"/><path d="M-8.4 204.5H8.4V206.5H-8.4Z" fill="#6a7377"/>`;
  }
  /* Fläche mit beschnittenem Schatten rechts unten und schmaler Lichtkante oben links */
  const form = (id, d, [licht, grund, schatten], [sx, sy], [lx, ly], innen = '') => `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})"><path d="${d}" fill="${schatten}"/><g transform="translate(${-sx} ${-sy})"><path d="${d}" fill="${licht}"/><g clip-path="url(#${id})"><path d="${d}" transform="translate(${lx} ${ly})" fill="${grund}"/></g></g>${innen}</g>`;
  const kasten = (x, y, b, h, r = 0) => r ? `M${x + r} ${y}H${x + b - r}Q${x + b} ${y} ${x + b} ${y + r}V${y + h - r}Q${x + b} ${y + h} ${x + b - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z` : `M${x} ${y}H${x + b}V${y + h}H${x}Z`;

  const BREIT = { W: 740, H: 584, boden: 565, st: 178, pl: 58, pr: 684, dick: 15, tx: 152, tw: 384, th: 322, gr: 1.24, ruhe: { x: 594, y: 306, th: -11 }, hand: [600, 700],
    nachbar: [66, 66, 58, 82], zank: [612, 60, 76, 92], uhr: [330, 44, 25], schild: [16, 226, 84, 74, 0], rolle: [110, 304, 40], tag: [364, 50, 14.5], blase: [368, 82] };
  const SCHMAL = { W: 460, H: 664, boden: 639, st: 226, pl: 24, pr: 436, dick: 17, tx: 56, tw: 318, th: 306, gr: 1.16, ruhe: { x: 368, y: 404, th: -8 }, hand: [400, 800],
    nachbar: [34, 78, 62, 88], zank: [352, 72, 80, 96], uhr: [196, 46, 28], schild: [180, 143, 100, 70, 1], rolle: [58, 560, 46], tag: [234, 53, 17], blase: [84, 76] };

  function hausSvg(M) {
    const { W, boden: b } = M, schmal = W < 600, li = schmal ? 118 : 172, re = schmal ? 330 : 566;
    const F = (x, y, w, h) => `<path d="${kasten(x, y, w, h)}" fill="#7eb0c7"/><path d="${kasten(x, y, w, 4)}M${x} ${y}h3v${h}h-3Z" fill="#6c9fb7"/><path d="M${x + w / 2 - 1.5} ${y}h3v${h}h-3ZM${x} ${r1(y + h * 0.32)}h${w}v3h${-w}Z" fill="#b3dbe9"/><path d="${kasten(x - 4, y + h, w + 8, 5)}" fill="#b9dfec"/><path d="${kasten(x - 4, y + h + 5, w + 8, 4)}" fill="#7eb0c7"/>`;
    const reihe = (xs, y0, w, h, weg) => { let s = ''; for (let y = y0; y + h < b - 14; y += h + (schmal ? 58 : 54)) for (const x of xs) if (!weg(x, y)) s += F(x, y, w, h); return s; };
    const [nx, ny, nw, nh] = M.nachbar, [zx, zy, zw, zh] = M.zank, [ux, uy, ur] = M.uhr;
    /* hinten der Turm, dann das Haus gegenüber, vorn die beiden Seitenflügel */
    return `<path d="M${ux - ur - 9} ${b}V${uy - ur - 4}L${ux} ${uy - ur - 34}L${ux + ur + 9} ${uy - ur - 4}V${b}Z" fill="#9ccade"/><path d="M${ux} ${uy - ur - 34}L${ux + ur + 9} ${uy - ur - 4}V${b}H${ux + ur}V${uy - ur - 4}Z" fill="#8fc0d5"/>
      <path d="M${li - 30} ${b}V${schmal ? 100 : 92}H${re + 30}V${b}Z" fill="#96c6da"/><path d="M${li - 30} ${schmal ? 92 : 84}H${re + 30}V${schmal ? 101 : 93}H${li - 30}Z" fill="#7fb2c9"/>${schmal ? '' : reihe([204, 262, 412, 470], 112, 34, 46, () => false)}
      <path d="M8 ${b}V${schmal ? 58 : 46}L${li / 2 + 4} ${schmal ? 22 : 8}L${li} ${schmal ? 58 : 46}V${b}Z" fill="#8bbed3"/><path d="M${li - 12} ${b}V${schmal ? 53 : 42}L${li} ${schmal ? 58 : 46}V${b}Z" fill="#7bafc6"/><path d="M8 ${schmal ? 58 : 46}L${li / 2 + 4} ${schmal ? 22 : 8}L${li} ${schmal ? 58 : 46}V${schmal ? 66 : 54}L${li / 2 + 4} ${schmal ? 30 : 16}L8 ${schmal ? 66 : 54}Z" fill="#6fa3bb"/>
      <path d="M${re} ${b}V${schmal ? 50 : 38}H${W - 8}V${b}Z" fill="#8bbed3"/><path d="M${W - 20} ${b}V${schmal ? 50 : 38}H${W - 8}V${b}Z" fill="#7bafc6"/><path d="M${re - 6} ${schmal ? 42 : 30}H${W - 2}V${schmal ? 51 : 39}H${re - 6}Z" fill="#6fa3bb"/><path d="M${re + 26} ${schmal ? 42 : 30}V${schmal ? 18 : 8}H${re + 46}V${schmal ? 42 : 30}Z" fill="#7bafc6"/><path d="M${re + 23} ${schmal ? 16 : 6}H${re + 49}V${schmal ? 22 : 12}H${re + 23}Z" fill="#6fa3bb"/>
      ${F(nx, ny, nw, nh)}${F(zx, zy, zw, zh)}${schmal ? reihe([nx], ny + nh + 62, nw, nh, () => false) + reihe([zx], zy + zh + 62, zw, zh, () => false) : reihe([32, 104], ny + nh + 54, 46, 78, () => false) + reihe([612], zy + zh + 54, 76, 92, () => false)}
      <circle cx="${ux}" cy="${uy}" r="${ur}" fill="#6fa3bb"/><circle cx="${ux}" cy="${uy}" r="${ur - 3}" fill="#f1f7f8"/><path d="${[...Array(12)].map((_, i) => { const a = i * TAU / 12, r0 = ur - (i % 3 ? 7 : 9.5); return `M${r1(ux + Math.sin(a) * r0)} ${r1(uy - Math.cos(a) * r0)}L${r1(ux + Math.sin(a) * (ur - 4.6))} ${r1(uy - Math.cos(a) * (ur - 4.6))}`; }).join('')}" stroke="#2d4b5a" stroke-width="2"/>`;
  }
  /* Offenes Fenster: dunkler Raum, zwei Flügel, Platz für eine Figur */
  function fensterAuf(M, [x, y, w, h], figur, id) {
    return `<path d="${kasten(x, y, w, h)}" fill="#29404e"/><path d="${kasten(x, y, w, 6)}M${x} ${y}h5v${h}h-5Z" fill="#1c2f3b"/><clipPath id="${id}"><path d="M${x} ${y - 30}H${x + w}V${y + h}H${x}Z"/></clipPath><g clip-path="url(#${id})">${figur}</g>
      <path d="M${x} ${y}L${x - 15} ${y + 7}V${y + h + 9}L${x} ${y + h}Z" fill="#d9eef5"/><path d="M${x - 3} ${y + 7}L${x - 12} ${y + 12}V${y + h + 1}L${x - 3} ${y + h - 4}Z" fill="#8fc0d5"/><path d="M${x + w} ${y}L${x + w + 15} ${y + 7}V${y + h + 9}L${x + w} ${y + h}Z" fill="#b9dfec"/><path d="M${x + w + 3} ${y + 7}L${x + w + 12} ${y + 12}V${y + h + 1}L${x + w + 3} ${y + h - 4}Z" fill="#7eb0c7"/>
      <path d="${kasten(x - 4, y + h, w + 8, 5)}" fill="#d9eef5"/><path d="${kasten(x - 4, y + h + 5, w + 8, 4)}" fill="#7eb0c7"/>`;
  }
  const HERR = `<g class="herr"><path d="M-34 60C-36 30-24 20-10 18H10C24 20 36 30 34 60Z" fill="#e9b28d"/><path d="M-23 60V34C-23 26-19 21-14 19.5L-9 19C-8 28 8 28 9 19L14 19.5C19 21 23 26 23 34V60Z" fill="#f4f1e6"/><path d="M12 60V24L15 20C20 22 23 27 23 34V60Z" fill="#d8d3c3"/><path d="M-7 8H7V22C4 27-4 27-7 22Z" fill="#d1946d"/>
    <path d="M-15-9C-15-26 15-26 15-9V2C15 13 7 17 0 17S-15 13-15 2Z" fill="#f0bd98"/><path d="M8-19C13-16 15-13 15-9V2C15 11 10 15 4 16.6C11 8 12-8 8-19Z" fill="#d99d76"/><path d="M-15-6C-19-7-19 3-15 3ZM15-6C19-7 19 3 15 3Z" fill="#d99d76"/><path d="M-15-8C-16-15-14-19-11-21C-13-15-13-12-13-8ZM15-8C16-15 14-19 11-21C13-15 13-12 13-8Z" fill="#6f675f"/>
    <g class="braue"><path d="M-10-9L-2-5.6V-3L-10-6.2ZM10-9L2-5.6V-3L10-6.2Z" fill="#574f48"/></g><circle cx="-5.4" cy="-1.6" r="1.7" fill="#2b2320"/><circle cx="5.4" cy="-1.6" r="1.7" fill="#2b2320"/><path d="M-2.6 4.4C-2.6-1 2.6-1 2.6 4.4Z" fill="#dc8d68"/><ellipse class="mund" cx="0" cy="11" rx="4.6" ry="1.4" fill="#5c1f1c"/><path d="M-9.5 9C-8 4.5-3 4.6 0 6.4C3 4.6 8 4.5 9.5 9C6 8-0 9-0 9S-6 8-9.5 9Z" fill="#574f48"/>
    <g class="faust"><path d="M25 62L21 40L30 14L38 17L36 44L40 62Z" fill="#e9b28d"/><path d="M31 14L38 17L36 44L40 62H34L31 42Z" fill="#cf946c"/><path d="M25 0H41Q44 0 44 4V13Q44 17 40 17H28Q24 17 24 13V3Q24 0 25 0Z" fill="#f0bd98"/><path d="M29 0V9M34 0V9M39 0V9" stroke="#cf946c" stroke-width="1.6"/></g></g>`;
  const NACHBARIN = `<g class="nachbarin"><path d="M-26 62C-28 34-18 24-8 22H8C18 24 28 34 26 62Z" fill="#3f7f6c"/><path d="M10 23C19 25 28 34 26 62H12Z" fill="#2f6555"/><path d="M-12-6C-12-19 12-19 12-6V4C12 14 6 18 0 18S-12 14-12 4Z" fill="#f0bd98"/><path d="M-15 0C-18-26 18-26 15 0C10-9 4-13-3-13C-8-12-12-7-15 0ZM-5 17L0 13L5 17L9 25L0 21L-9 25Z" fill="#d8483c"/><path d="M8-17C15-13 17-7 15 0C13-4 11-7 8-9Z" fill="#b23328"/><circle cx="-4.6" cy="1" r="1.5" fill="#2b2320"/><circle cx="4.6" cy="1" r="1.5" fill="#2b2320"/><path d="M-4.5 8.5C-2 11.5 2 11.5 4.5 8.5C3 13.5-3 13.5-4.5 8.5Z" fill="#8f2f2a"/></g>`;
  function gestellSvg(M) {
    const { st, pl, pr, dick: d, boden: b } = M, G = ['#7fae8d', '#3f7a5e', '#2b5a46'], fuss = b + 3;
    const pfosten = x => `<path d="${kasten(x - d * 1.5, fuss - 7, d * 3, 13)}" fill="#8d9599"/><path d="${kasten(x - d * 1.5, fuss - 7, d * 3, 3)}" fill="#c3cacc"/><path d="${kasten(x + d * 0.6, fuss - 4, d * 0.9, 10)}" fill="#6f787c"/><path d="${kasten(x - d / 2, st, d, fuss - 5 - st)}" fill="${G[1]}"/><path d="${kasten(x - d / 2, st, 2.6, fuss - 5 - st)}" fill="${G[0]}"/><path d="${kasten(x + d * 0.14, st, d * 0.36, fuss - 5 - st)}" fill="${G[2]}"/>`;
    const rost = [[pl - 5, 0.32, 7, 20], [pr - 2, 0.62, 6, 26], [pl - 1, 0.8, 5, 14], [pr - 6, 0.22, 4, 12]].map(([x, u, w, h]) => { const y = misch(st, b, u); return `<path d="M${r1(x)} ${r1(y)}L${r1(x + w)} ${r1(y + 3)}L${r1(x + w * 0.8)} ${r1(y + h)}L${r1(x + w * 0.2)} ${r1(y + h * 0.7)}Z" fill="#a4603a"/>`; }).join('');
    const bogen = (x, s) => `<path d="${kasten(x - d * 0.78, st - d * 0.78, d * 1.56, d * 1.9, 5)}" fill="${G[1]}"/><path d="M${r1(x - d * 0.78)} ${r1(st - d * 0.78 + 5)}q0-5 5-5h${r1(d * 1.56 - 10)}q5 0 5 5v-1.8h${r1(-d * 1.56)}Z" fill="${G[0]}"/><path d="${kasten(x + d * 0.4, st - d * 0.5, d * 0.38, d * 1.62)}" fill="${G[2]}"/><circle cx="${x}" cy="${st}" r="3.4" fill="${G[2]}"/><circle cx="${x - 0.8}" cy="${st - 0.8}" r="2.2" fill="${G[0]}"/>`;
    return `<path d="M${pl - 10} ${b + 3}H${pl + 26}L${pl + 62} ${b + 14}H${pl + 6}ZM${pr - 10} ${b + 3}H${pr + 22}L${M.W - 2} ${b + 12}H${pr + 6}Z" fill="rgba(0,0,0,.22)"/>${pfosten(pl)}${pfosten(pr)}
      <path d="${kasten(pl, st - d / 2, pr - pl, d)}" fill="${G[1]}"/><path d="${kasten(pl, st - d / 2, pr - pl, 3)}" fill="${G[0]}"/><path d="${kasten(pl, st + d * 0.16, pr - pl, d * 0.34)}" fill="${G[2]}"/>${rost}${bogen(pl)}${bogen(pr)}`;
  }
  function schildSvg([x, y, w, h, wand]) {
    const gr = wand ? 17 : 14.2, m = x + w / 2, z = (t, dy, s, g = 650) => `<text x="${m}" y="${r1(y + dy)}" font-size="${s}" font-weight="${g}" text-anchor="middle" fill="#1d3b66">${t}</text>`;
    return `${form(p + 'sch', kasten(x, y, w, h, 5), ['#ffffff', '#f6f3e9', '#cfcabb'], [2.5, 3], [2, 2], `<path d="M${x + 5} ${y + 5}h${w - 10}v${h - 10}h${10 - w}Z" fill="none" stroke="#1d3b66" stroke-width="1.6"/>`)}<circle cx="${m}" cy="${y + 5}" r="2.6" fill="#8d9599"/><circle cx="${m}" cy="${y + h - 5}" r="2.6" fill="#8d9599"/>${z('Klopfzeit', h * 0.33, gr, 750)}${z('Di und Fr', h * 0.58, gr)}${z('7–11 Uhr', h * 0.83, gr)}`;
  }
  function rolleSvg(M, art) {                                                // der nächste Teppich, gerollt, lehnt am Pfosten
    const [x, y, d] = M.rolle, F = TEPPICHE[art].rolle, u = M.boden + 6, liegt = M.W < 600, L = liegt ? 190 : u - y;
    const band = (a, b, c) => `<path d="${kasten(-d / 2, L * a, d, L * (b - a))}" fill="${c}"/>`;
    const innen = band(0, 1, F[0]) + band(0.06, 0.1, F[2]) + band(0.12, 0.22, F[1]) + band(0.24, 0.27, F[3]) + band(0.36, 0.64, F[1]) + band(0.42, 0.58, F[2]) + band(0.46, 0.54, F[3]) + band(0.73, 0.76, F[3]) + band(0.78, 0.88, F[1]) + band(0.9, 0.94, F[2]);
    const koerper = `<clipPath id="${p}ro"><path d="M${-d / 2} 0V${L}A${d / 2} ${d * 0.16} 0 0 0 ${d / 2} ${L}V0Z"/></clipPath><g clip-path="url(#${p}ro)"><g>${innen}<path d="${kasten(-d / 2, L, d, 12)}" fill="${F[0]}"/></g><path d="${kasten(-d / 2, 0, 3, L + 12)}" fill="rgba(255,255,255,.35)"/><path d="${kasten(d * 0.18, 0, d * 0.32, L + 12)}" fill="rgba(20,14,30,.28)"/><path d="M${-d / 2} ${L * 0.31}H${d / 2}V${L * 0.31 + 4}H${-d / 2}ZM${-d / 2} ${L * 0.69}H${d / 2}V${L * 0.69 + 4}H${-d / 2}Z" fill="#e9dcc0"/></g>
      <ellipse cx="0" cy="0" rx="${d / 2}" ry="${d * 0.17}" fill="${TEPPICHE[art].rueck}"/><path d="M${-d * 0.34} 0A${d * 0.34} ${d * 0.11} 0 1 1 0 ${d * 0.11}M${-d * 0.18} 0A${d * 0.18} ${d * 0.055} 0 1 1 ${d * 0.05} ${d * 0.05}" fill="none" stroke="rgba(20,14,30,.55)" stroke-width="2"/>`;
    return liegt ? `<path d="M${x - 20} ${u - 4}H${x + L + 8}L${x + L + 26} ${u + 7}H${x + 4}Z" fill="rgba(0,0,0,.22)"/><g transform="translate(${x + L - 12} ${u - d / 2}) rotate(90)">${koerper}</g><path class="flaeche" d="${kasten(x - 30, u - 62, L + 44, 66)}" fill="transparent"/>`
      : `<path d="M${x - 16} ${u - 3}H${x + d - 4}L${x + d + 34} ${u + 8}H${x + 6}Z" fill="rgba(0,0,0,.22)"/><g transform="translate(${x} ${y}) rotate(-5 0 ${L})">${koerper}<path class="flaeche" d="${kasten(-d * 0.7, -14, d * 1.4, L + 20)}" fill="transparent"/></g>`;
  }

  /* ================= Das Tuch: hängende Membran, am Rohr fest, unten frei ================= */
  function tuch(w, h) {
    const NX = 29, NY = 25, n = NX * NY, gx = w / (NX - 1), gy = h / (NY - 1), Z = new Float32Array(n), V = new Float32Array(n), A = new Float32Array(n), F = new Float32Array(n), ZX = new Float32Array(n), ZY = new Float32Array(n), K = new Float32Array(n);
    const g = 9.81 * 285 * 1.15;                                             // 285 Einheiten sind ein Meter
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const u = i / (NX - 1), v = j / (NY - 1); F[j * NX + i] = 2.9 * Math.pow(v, 0.8) * (Math.sin(u * 11.4 + 0.6) * 0.62 + Math.sin(u * 19.7 + 2 + v) * 0.38); }
    const o = { w, h, NX, NY, gx, gy, Z, ZX, ZY, K, F, traege: 1, wucht: 0,
      schritt(dt) {
        const teile = Math.max(1, Math.ceil(dt / 0.0042)), s = dt / teile, cx = 330 * 330 / (gx * gx), zaeh = ruhig.matches ? 5.5 : 1.35 / o.traege; let e = 0;
        for (let q = 0; q < teile; q++) {
          for (let j = 1; j < NY; j++) {
            const oben = g * (h - (j - 0.5) * gy) / (gy * gy), unten = j < NY - 1 ? g * (h - (j + 0.5) * gy) / (gy * gy) : 0;
            for (let i = 0; i < NX; i++) {
              const c = j * NX + i, z = Z[c], l = i ? c - 1 : c, r = i < NX - 1 ? c + 1 : c, d = j < NY - 1 ? c + NX : c;
              let a = oben * (Z[c - NX] - z) + unten * (Z[d] - z) + cx * (Z[l] + Z[r] - 2 * z);
              a += 26 * (V[l] + V[r] + V[c - NX] + V[d] - 4 * V[c]) - zaeh * V[c];
              if (z < -30) a -= 900 * (z + 30) + 12 * V[c];                  // dahinter hängt die zweite Lage
              A[c] = a;
            }
          }
          for (let c = NX; c < n; c++) { V[c] += A[c] * s; Z[c] += V[c] * s; }
        }
        for (let c = NX; c < n; c += 7) e = Math.max(e, Math.abs(V[c]) * 0.05 + Math.abs(Z[c])); o.wucht = e; return e > 0.35;
      },
      stoss(x, y, r, kraft) {
        for (let j = 1; j < NY; j++) for (let i = 0; i < NX; i++) { const q = ((i * gx - x) ** 2 + (j * gy - y) ** 2) / (r * r); if (q < 6) { const e = Math.exp(-q); V[j * NX + i] -= kraft * e; Z[j * NX + i] -= kraft * 0.012 * e; } }
      },
      neigung() {                                                            // Ableitungen und aufgelaufene Verkürzung für das Bild
        for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
          const c = j * NX + i, l = i ? c - 1 : c, r = i < NX - 1 ? c + 1 : c, a = j ? c - NX : c, d = j < NY - 1 ? c + NX : c;
          ZX[c] = (Z[r] + F[r] - Z[l] - F[l]) / ((r - l) * gx); ZY[c] = (Z[d] + F[d] - Z[a] - F[a]) / ((d - a) / NX * gy);
          const s = j ? (Z[c] - Z[a]) / gy : 0; K[c] = j ? K[a] + s * s * 0.5 * gy : 0;
        }
      },
      mitte() { let s = 0; for (let i = 0; i < NX; i++) s += Z[n - 1 - i]; return s / NX; },
      still() { Z.fill(0); V.fill(0); o.neigung(); }
    };
    o.neigung(); return o;
  }

  /* ================= Das Gerät ================= */
  function aufbau(buehne, k) {
    buehne.innerHTML = `<div class="szene"><svg class="hinten" aria-hidden="true"></svg><canvas class="teppich" aria-hidden="true"></canvas><svg class="vorn" role="group" aria-label="Hinterhof mit Teppichstange"></svg><canvas class="staub" aria-hidden="true"></canvas><p class="ansage" aria-live="polite"></p></div>`;
    const szene = buehne.firstElementChild, $ = s => szene.querySelector(s), hinten = $('.hinten'), vorn = $('.vorn'), lein = $('.teppich'), luft = $('.staub'), ansage = $('.ansage');
    let M = null, T = null, art = 0, einzug = 0, wechsel = null, wach = false, laeuft = false, vorfuehrung = false;
    const DX = 40, DY = 34, schmutz = new Float32Array(DX * DY); let koernung = null, bild = null, farbe = null, maske = null, korn = null, TS = 2, TB = 0, TH = 0;

    /* ----- Teppichmuster und Schmutz ----- */
    function verschmutzen() { let q = 11 + art * 7; const w = () => (q = (q * 16807) % 2147483647) / 2147483647, f = [...Array(7)].map(() => [w() * DX, w() * DY, 5 + w() * 9, w()]); for (let j = 0; j < DY; j++) for (let i = 0; i < DX; i++) { let s = 0.8; for (const [x, y, r, a] of f) s += (a - 0.4) * 0.35 * Math.exp(-((i - x) ** 2 + (j - y) ** 2) / (r * r)); schmutz[j * DX + i] = klemme(s, 0.62, 1); } }
    function weben() {                                                       // Muster einmal malen, dazu Maske und Korn
      const s = klemme((lein.clientWidth || 300) / (M.tw + 80) * Math.min(2, devicePixelRatio || 1), 1.4, 2); TS = s; TB = Math.ceil(M.tw * s); TH = Math.ceil((M.th + FRANSE) * s);
      const c = document.createElement('canvas'); c.width = TB; c.height = TH; const g = c.getContext('2d', { willReadFrequently: true }); g.scale(s, s); g.save(); g.beginPath(); g.rect(0, 0, M.tw, M.th); g.clip(); const franse = TEPPICHE[art].muster(g, M.tw, M.th); g.restore();
      if (franse) for (let x = 1.5; x < M.tw - 2; x += 4.6) { g.fillStyle = Math.round(x / 4.6) % 3 ? franse : '#d3c19b'; g.fillRect(x, M.th - 1, 2.9, FRANSE - 1.5 - (Math.round(x * 7) % 5) * 0.8); }
      const d = g.getImageData(0, 0, TB, TH).data; farbe = new Uint8Array(TB * TH * 3); maske = new Uint8Array(TB * TH); korn = new Float32Array(TB * TH);
      let z = 0; for (let i = 0; i < TB * TH; i++) { farbe[i * 3] = d[i * 4]; farbe[i * 3 + 1] = d[i * 4 + 1]; farbe[i * 3 + 2] = d[i * 4 + 2]; maske[i] = d[i * 4 + 3]; z += 0.55 * ((Math.random() - 0.5) - z); korn[i] = z * 0.34 + (i > TB ? (korn[i - TB] || 0) * 0.45 : 0); }
      lein.width = Math.ceil((M.tw + 80) * s); lein.height = Math.ceil((M.th + 74) * s); bild = lein.getContext('2d').createImageData(lein.width, lein.height);
    }
    /* Bild des Tuchs: Rückwärts gesucht, welcher Fleck des Teppichs an jeder Stelle zu sehen ist. Licht in fünf Stufen, ohne Verlauf. */
    const STAUB = [181, 168, 143], ZL = 9; let gitter = null;
    function teppichMalen() {
      const { tw: w, th: h } = M, s = TS, B = lein.width, H = lein.height, D = new Uint32Array(bild.data.buffer), nx = Math.ceil(B / s / ZL) + 1, ny = Math.ceil(H / s / ZL) + 1; D.fill(0);
      if (!gitter || gitter.length < nx * ny * 4) gitter = new Float32Array(nx * ny * 4);
      const { NX, NY, gx, gy, Z, ZX, ZY, K } = T, gesamt = h + FRANSE, ab = einzug * (gesamt + 12);
      for (let j = 0, q = 0; j < ny; j++) for (let i = 0; i < nx; i++, q += 4) {
        const x = i * ZL - 40, y = j * ZL - 12; let u = x, v = y, sx = 0, sy = 0;
        for (let m = 0; m < 3; m++) {
          const a = klemme(u / gx, 0, NX - 1.001), b = klemme(v / gy, 0, NY - 1.001), ia = a | 0, ib = b | 0, fa = a - ia, fb = b - ib, c = ib * NX + ia, g0 = (1 - fa) * (1 - fb), g1 = fa * (1 - fb), g2 = (1 - fa) * fb, g3 = fa * fb;
          const z = Z[c] * g0 + Z[c + 1] * g1 + Z[c + NX] * g2 + Z[c + NX + 1] * g3, kz = K[c] * g0 + K[c + 1] * g1 + K[c + NX] * g2 + K[c + NX + 1] * g3;
          u = w / 2 + (x - w / 2) / (1 + z * 0.0016); v = y + kz - z * 0.36 * Math.min(1, Math.max(0, v) / 60);
          if (m === 2) { sx = ZX[c] * g0 + ZX[c + 1] * g1 + ZX[c + NX] * g2 + ZX[c + NX + 1] * g3; sy = ZY[c] * g0 + ZY[c + 1] * g1 + ZY[c + NX] * g2 + ZY[c + NX + 1] * g3; }
        }
        const du = klemme(u / w * (DX - 1), 0, DX - 1.001), dv = klemme((v + ab) / h * (DY - 1), 0, DY - 1.001), e = (dv | 0) * DX + (du | 0), eu = du % 1, ev = dv % 1;
        gitter[q] = u; gitter[q + 1] = v; gitter[q + 2] = klemme((sx * 0.95 + sy * 1.15) * 5.2, -3, 3);
        gitter[q + 3] = (schmutz[e] * (1 - eu) + schmutz[e + 1] * eu) * (1 - ev) + (schmutz[e + DX] * (1 - eu) + schmutz[e + DX + 1] * eu) * ev;
      }
      const L = [0.7, 0.8, 0.9, 1, 1.07, 1.14, 1.2], zp = ZL * s;
      for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        const q = (j * nx + i) * 4, r = q + 4, a = q + nx * 4, b = a + 4;
        if (Math.max(gitter[q], gitter[r], gitter[a], gitter[b]) < 0 || Math.min(gitter[q], gitter[r], gitter[a], gitter[b]) >= w || Math.max(gitter[a + 1], gitter[b + 1]) < -9 || Math.min(gitter[q + 1], gitter[r + 1]) + ab >= gesamt) continue;
        const x0 = Math.ceil(i * zp), x1 = Math.min(B, Math.ceil((i + 1) * zp)), y0 = Math.ceil(j * zp), y1 = Math.min(H, Math.ceil((j + 1) * zp));
        for (let y = y0; y < y1; y++) {
          const fy = (y - j * zp) / zp, l0 = gitter[q] + (gitter[a] - gitter[q]) * fy, l1 = gitter[q + 1] + (gitter[a + 1] - gitter[q + 1]) * fy, l2 = gitter[q + 2] + (gitter[a + 2] - gitter[q + 2]) * fy, l3 = gitter[q + 3] + (gitter[a + 3] - gitter[q + 3]) * fy;
          const du = (gitter[r] + (gitter[b] - gitter[r]) * fy - l0) / zp, dv = (gitter[r + 1] + (gitter[b + 1] - gitter[r + 1]) * fy - l1) / zp, dl = (gitter[r + 2] + (gitter[b + 2] - gitter[r + 2]) * fy - l2) / zp, dd = (gitter[r + 3] + (gitter[b + 3] - gitter[r + 3]) * fy - l3) / zp;
          let m = x0 - i * zp, u = l0 + du * m, v = l1 + dv * m, li = l2 + dl * m, sm = l3 + dd * m;
          for (let x = x0, o = y * B + x0; x < x1; x++, o++, u += du, v += dv, li += dl, sm += dd) {
            if (u < 0 || u >= w || v < -9) continue; const vt = v + ab; if (vt >= gesamt) continue;
            const t = ((Math.max(0, vt) * s) | 0) * TB + ((u * s) | 0), al = maske[t]; if (!al) continue;
            let stufe = Math.round(li); if (v < -5) stufe = 2; else if (v < 3) stufe = 1; else if (v > 9 && v < 15) stufe -= 1;
            const f = L[stufe < -3 ? 0 : stufe > 3 ? 6 : stufe + 3], k0 = sm + korn[t], st = k0 < 0.06 ? 0 : Math.min(0.8, Math.round(k0 * 7) / 7 * 0.8), e = 1 - st;
            const R = (farbe[t * 3] * e + STAUB[0] * st) * f, G = (farbe[t * 3 + 1] * e + STAUB[1] * st) * f, Bl = (farbe[t * 3 + 2] * e + STAUB[2] * st) * f;
            D[o] = al << 24 | (Bl > 255 ? 255 : Bl) << 16 | (G > 255 ? 255 : G) << 8 | (R > 255 ? 255 : R);
          }
        }
      }
      lein.getContext('2d').putImageData(bild, 0, 0);
      const m = T.mitte(), hint = $('.rueck'); if (hint) hint.setAttribute('transform', `translate(${r1(m * 0.1)} ${M.st}) scale(1 ${(Math.max(0.01, 1 - einzug) * (1 + m * 0.0009)).toFixed(4)})`);
    }

    /* ----- Staub: flache Wolken, jede eine einzige Fläche ----- */
    let wolken = [], fussel = []; const lg = luft.getContext('2d');
    function stauben(x, y, menge, st) {
      if (menge < 0.03) return; const n = Math.round(4 + 9 * Math.min(1, menge)), g = (15 + 24 * Math.min(1, menge)) * (M.W < 600 ? 0.95 : 1), kr = [];
      for (let i = 0; i < n; i++) { const a = zufall(0, TAU), w = Math.sqrt(Math.random()), v = zufall(40, 130) * (0.5 + st); kr.push({ x: x + Math.cos(a) * w * 34, y: y + Math.sin(a) * w * 30, vx: Math.cos(a) * v + zufall(4, 40), vy: Math.sin(a) * v * 0.8 - zufall(0, 34), r: g * zufall(0.55, 1.15) * (1 - w * 0.35) }); }
      wolken.push({ kr, t: 0, dauer: zufall(1.7, 2.5) * (0.7 + 0.5 * Math.min(1, menge)), dicht: 0.5 + 0.35 * Math.min(1, menge) }); if (wolken.length > 9) wolken.shift();
      for (let i = 0; i < 5 + 12 * menge && fussel.length < 90; i++) { const a = zufall(0, TAU), v = zufall(60, 320) * (0.4 + st); fussel.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, t: 0, d: zufall(0.5, 1.3), g: zufall(1.4, 3.2) }); }
    }
    function staubMalen(dt) {
      const s = luft.width / M.W, wind = ruhig.matches ? 0 : 1; lg.setTransform(s, 0, 0, s, 0, 0); lg.clearRect(0, 0, M.W, M.H);
      for (const w of wolken) {
        w.t += dt; const u = w.t / w.dauer, gr = u < 0.22 ? 0.35 + 0.65 * Math.sin(u / 0.22 * Math.PI / 2) : 1 - ((u - 0.22) / 0.78) ** 1.7; if (gr <= 0) continue;
        for (const c of w.kr) { const b = Math.exp(-dt * 3.1); c.vx = c.vx * b + wind * 26 * (1 - b); c.vy = c.vy * b + wind * -9 * (1 - b); c.x += c.vx * dt; c.y += c.vy * dt; }
        const lage = (f, dx, dy, m) => { lg.fillStyle = f; lg.beginPath(); for (const c of w.kr) { const r = c.r * gr * m; if (r > 0.6) { lg.moveTo(c.x + dx * c.r + r, c.y + dy * c.r); lg.arc(c.x + dx * c.r, c.y + dy * c.r, r, 0, TAU); } } lg.fill(); };
        lage(`rgba(196,181,153,${w.dicht})`, 0, 0, 1); lage(`rgba(232,221,197,${w.dicht})`, -0.2, -0.24, 0.66);
      }
      wolken = wolken.filter(w => w.t < w.dauer); lg.fillStyle = '#a4967a';
      for (const f of fussel) { f.t += dt; const b = Math.exp(-dt * 2.6); f.vx = f.vx * b + wind * 12 * (1 - b); f.vy = f.vy * b + 34 * (1 - b); f.x += f.vx * dt; f.y += f.vy * dt; const g = f.g * Math.min(1, (f.d - f.t) * 4); if (g > 0) lg.fillRect(f.x, f.y, g, g); }
      fussel = fussel.filter(f => f.t < f.d); return wolken.length + fussel.length > 0;
    }

    /* ----- Aufbau je nach Breite ----- */
    function layout() {
      const neu = buehne.clientWidth <= 480 ? SCHMAL : BREIT;
      if (neu !== M) {
        M = neu; szene.classList.toggle('schmal', M === SCHMAL); szene.style.aspectRatio = `${M.W}/${M.H}`; for (const s of [hinten, vorn]) s.setAttribute('viewBox', `0 0 ${M.W} ${M.H}`);
        T = tuch(M.tw, M.th); T.traege = TEPPICHE[art].traege; zeichneSzene(); hand = { ...M.ruhe, z: 0, vx: 0, vy: 0, vth: 0, vz: 0, da: false }; ziel = { x: M.tx + M.tw * 0.5, y: M.st + M.th * 0.5 };
        for (const [c, x, y, w, h] of [[lein, M.tx - 40, M.st - 12, M.tw + 80, M.th + 74], [luft, 0, 0, M.W, M.H]]) Object.assign(c.style, { left: x / M.W * 100 + '%', top: y / M.H * 100 + '%', width: w / M.W * 100 + '%', height: h / M.H * 100 + '%' });
      }
      const s = Math.min(2, devicePixelRatio || 1); luft.width = Math.round(luft.clientWidth * s) || 1; luft.height = Math.round(luft.clientHeight * s) || 1; weben(); stellen(); teppichMalen(); if (!laeuft) staubMalen(0);
    }
    function zeichneSzene() {
      const { tx, tw, th, st, W, boden: b } = M, [nx, ny, nw, nh] = M.nachbar;
      hinten.innerHTML = hausSvg(M) + `<g class="fenster"></g><g class="laeufer"></g><path d="M${tx + 14} ${b - 6}H${tx + tw - 6}L${tx + tw + 44} ${b + 9}H${tx + 62}Z" fill="rgba(0,0,0,.22)"/><g class="rueck"></g>` + `<g class="gestell">${gestellSvg(M)}</g>` + schildSvg(M.schild);
      const re = 44 * W / Math.max(300, buehne.clientWidth || 700) / 2 + 2;
      vorn.innerHTML = `<g class="rolle" role="button" tabindex="0" aria-label="Den nächsten Teppich aufhängen"></g>
        <path class="stange" role="button" tabindex="0" aria-label="Auf die Stange schlagen" d="M${M.pl - re} ${M.boden}V${st - re}H${M.pr + re}V${M.boden}H${M.pr - re}V${st + re}H${M.pl + re}V${M.boden}Z" fill="transparent"/>
        <rect class="ziel" role="button" tabindex="0" aria-label="Auf den Teppich klopfen. Pfeiltasten zielen, Leertaste halten holt aus" x="${tx}" y="${st + 9}" width="${tw}" height="${th}" fill="transparent"/>
        <g class="uhrwerk" role="button" tabindex="0" aria-label="Turmuhr vorstellen"><circle cx="${M.uhr[0]}" cy="${M.uhr[1]}" r="${Math.max(M.uhr[2], re)}" fill="transparent"/><path class="gross" stroke="#1d3543" stroke-width="2.6" stroke-linecap="round"/><path class="klein" stroke="#1d3543" stroke-width="3.6" stroke-linecap="round"/><circle cx="${M.uhr[0]}" cy="${M.uhr[1]}" r="2.6" fill="#1d3543"/></g>
        <text class="tag" x="${M.tag[0]}" y="${M.tag[1]}" font-size="${M.tag[2]}" font-weight="650" fill="#1b3a4a"></text>
        <clipPath id="${p}auf"><path d="M${tx - 4} ${st - 9}H${tx + tw + 4}V${st + th + 6}H${tx - 4}Z"/></clipPath><g clip-path="url(#${p}auf)"><g class="wurf" opacity=".26"><path d="${KNOTEN.mitte}" fill="none" stroke="#140a10" stroke-width="13"/><path d="M-7 66H7V224H-7Z" fill="#140a10"/></g></g>
        <g class="blase"></g><g class="klopfer">${klopferSvg(p)}<path d="M-58-60H58V60H26V240H-26V60H-58Z" fill="transparent"/></g>`;
      $('.laeufer').innerHTML = `<g class="matte">${form(p + 'ma', `M${nx + 5} ${ny + nh - 2}H${nx + nw - 7}V${ny + nh + 40}H${nx + 5}Z`, ['#f7d98a', '#e9b63f', '#b98722'], [3, 0], [2, 2], [8, 17, 26].map(y => `<path d="${kasten(nx, ny + nh + y, nw, 4)}" fill="#c8453a"/>`).join('') + `<path d="${kasten(nx, ny + nh + 36, nw, 4)}" fill="#f6ecd2"/>`)}</g>`;
      $('.fenster').innerHTML = ''; $('.fenster').setAttribute('aria-hidden', 'true'); rolleZeigen(); fensterStand(); uhrStellen(); rueckZeigen();
    }
    function rolleZeigen() { $('.rolle').innerHTML = rolleSvg(M, (art + 1) % TEPPICHE.length); $('.rolle').setAttribute('aria-label', `${TEPPICHE[(art + 1) % TEPPICHE.length].name} aufhängen`); }
    function rueckZeigen() { const f = TEPPICHE[art].rueck, w = M.tw, h = M.th; $('.rueck').innerHTML = `<path d="M${M.tx + 7} 0H${M.tx + w + 9}V${h + 7}H${M.tx + 7}Z" fill="${f}"/><path d="M${M.tx + 7} ${h - 4}H${M.tx + w + 9}V${h + 7}H${M.tx + 7}ZM${M.tx + w} 0H${M.tx + w + 9}V${h + 7}H${M.tx + w}Z" fill="rgba(20,12,26,.32)"/>`; }

    /* ----- Uhr, Fenster, Nachbarn ----- */
    let zeit = 560, tag = 'Dienstag', uhrBild = 560, aerger = 0, redet = null, zankAuf = 0, nachbarAuf = 0, gespraech = 0, armW = 0, ruettel = 0;
    const verboten = () => zeit >= 660;
    function uhrStellen() {
      const [x, y, r] = M.uhr, h = (l, w) => `M${x} ${y}L${r1(x + Math.sin(w) * l)} ${r1(y - Math.cos(w) * l)}`; $('.gross').setAttribute('d', h(r - 7, uhrBild / 60 * TAU)); $('.klein').setAttribute('d', h(r - 13, uhrBild / 720 * TAU));
      const m = Math.round(Math.abs(uhrBild - zeit) > 45 ? zeit : uhrBild); $('.tag').textContent = `${M.W < 600 ? tag.slice(0, 2) : tag}, ${Math.floor(m / 60)}.${String(m % 60).padStart(2, '0')}${M.W < 600 ? '' : ' Uhr'}`;
    }
    function vorruecken(min) {
      if (verboten()) return; zeit = Math.min(660, zeit + min); if (vorfuehrung) zeit = Math.min(zeit, 650);
      if (verboten()) { aerger = 0; glocke(k, k.jetzt + 0.5, 4); ansage.textContent = 'Es schlägt elf. Die Klopfzeit ist vorbei.'; } los();
    }
    function naechsterTag() { tag = tag === 'Dienstag' ? 'Freitag' : 'Dienstag'; zeit = 420; uhrBild = -300;                 // die Zeiger laufen sichtbar weiter
      aerger = 0; ansage.textContent = `${tag}, 7 Uhr. Es darf wieder geklopft werden.`; los(); }
    function fensterStand() {
      const f = $('.fenster'), z = zankAuf > 0.02, n = nachbarAuf > 0.02; if (f.dataset.stand === `${z}${n}${M.W}`) { figuren(); return; } f.dataset.stand = `${z}${n}${M.W}`;
      f.innerHTML = (z ? fensterAuf(M, M.zank, HERR, p + 'fz') : '') + (n ? fensterAuf(M, M.nachbar, NACHBARIN, p + 'fn') : '');
      const l = $('.laeufer'), alt = l.querySelector('.arm'); if (n && !alt) l.insertAdjacentHTML('beforeend', `<g class="arm"><path d="M-5-4L22 10L18 19L-8 6Z" fill="#3f7f6c"/><path d="M18 8L27 14L23 21L15 17Z" fill="#f0bd98"/><g transform="translate(22 14) rotate(20)"><path d="M-2 0H2V22H-2Z" fill="#c8893c"/><path d="M0 20C-15 24-13 44 0 44S15 24 0 20ZM-7 26L7 38M7 26L-7 38" fill="none" stroke="#c8893c" stroke-width="3.4"/></g></g>`); else if (!n && alt) alt.remove(); figuren();
    }
    function figuren() {
      const [x, y, w, h] = M.zank, [nx, ny, nw, nh] = M.nachbar, gr = w / 74, h1 = $('.herr'), n1 = $('.nachbarin'), arm = $('.arm');
      if (h1) { const r = redet ? Math.sin(performance.now() / 70) * 1.1 : 0; h1.setAttribute('transform', `translate(${r1(x + w / 2 - 3 + (ruhig.matches ? 0 : r))} ${r1(y + h - 46 * gr + (1 - weich(zankAuf)) * 78)}) scale(${r1(gr * 10) / 10})`); const o = redet ? mundOffen() : 0; h1.querySelector('.mund').setAttribute('ry', r1(1.2 + o * 5)); h1.querySelector('.faust').setAttribute('transform', `translate(0 ${r1(aerger >= 2 ? (ruhig.matches ? 0 : Math.sin(performance.now() / 55) * 4 * (redet ? 1 : 0)) : 74)})`); h1.querySelector('.braue').setAttribute('transform', `translate(0 ${r1(-o * 2)})`); }
      if (n1) n1.setAttribute('transform', `translate(${r1(nx + nw * 0.42)} ${r1(ny + nh - 40 + (1 - weich(nachbarAuf)) * 70)})`);
      if (arm) arm.setAttribute('transform', `translate(${r1(nx + nw * 0.42 + 14)} ${r1(ny + nh - 14 + (1 - weich(nachbarAuf)) * 60)}) rotate(${r1(-62 + armW * 74)} 0 0)`);
      const mt = $('.matte'); if (mt) mt.setAttribute('transform', `translate(${r1(armW * 1.5)} ${r1(armW * 2)})`);
    }
    function mundOffen() { if (!redet) return 0; const t = k.hoerzeit - redet.t; let s = 0.03; for (const [, d, , l = 0.018] of redet.rede.silben) { s += l; if (t >= s && t < s + d) return Math.sin(Math.PI * (t - s) / d); s += d; } return 0; }
    function blaseZeigen(zeilen) {
      const g = $('.blase'); if (!zeilen) { g.innerHTML = ''; return; } const schmal = M.W < 600, [x, y] = M.blase, gr = schmal ? 20 : 17, b = schmal ? 244 : 212, h = gr * 2.5 + 20, hoch = y + h;
      g.innerHTML = `<path d="M${x + b - 3} ${y + h * 0.3}L${x + b + (schmal ? 24 : 26)} ${y + h * 0.22}L${x + b - 3} ${y + h * 0.66}Z" fill="#fffdf6"/><path d="${kasten(x + 3, y + 5, b, h, 13)}" fill="rgba(0,0,0,.22)"/><path d="${kasten(x, y, b, h, 13)}" fill="#fffdf6"/>${zeilen.map((z, i) => `<text x="${x + b / 2}" y="${r1(y + 12 + gr * (0.9 + i * 1.22))}" font-size="${gr}" font-weight="650" text-anchor="middle" fill="#1b1712">${z}</text>`).join('')}`;
    }
    function schimpfen() {
      if (redet || !verboten()) return; const rede = REDEN[Math.min(2, aerger)], t = k.jetzt + (zankAuf > 0.5 ? 0.25 : 0.75); aerger++; if (zankAuf < 0.5) fensterlaut(k, k.jetzt + 0.25, true, 0.55); redet = { rede, t, bis: t + dauerVon(rede) }; zankAuf = Math.max(zankAuf, 0.03);
      const b = gemecker(k.ctx, rede); spiele(k, b, t, 0.3, { seite: 0.45, tief: 3400, echo: 0.8 }); blaseZeigen(rede.text); ansage.textContent = `Ein Nachbar meckert aus dem Fenster: ${rede.text.join(' ')}`;
      k.nach(t - k.jetzt + dauerVon(rede) + (aerger > 2 ? 0.35 : 0.9), () => {
        redet = null; if (aerger > 2) { blaseZeigen(null); zankZu = true; fensterlaut(k, k.jetzt + 0.16, false, 0.55); k.nach(1.1, () => { naechsterTag(); }); }
        else k.nach(1.6, () => { if (!redet) blaseZeigen(null); k.nach(3, () => { if (!redet) { zankZu = true; fensterlaut(k, k.jetzt + 0.2, false, 0.55); los(); } }); }); los();
      }); zankZu = false; los();
    }
    let zankZu = false, takt = [], taktUhr = null, armHieb = 0;
    /* Klopfst du einen Rhythmus, also nicht bloß gleichmäßig, klopft die Nachbarin ihn nach. Auf „tam, tata, tam tam“ gehört die Antwort „tam tam“. */
    function mitzaehlen(t, st) {
      if (vorfuehrung) return; takt = takt.filter(x => t - x.t < 8); if (takt.length && t - takt.at(-1).t > 1.3) takt = []; takt.push({ t, st }); taktUhr && taktUhr();
      const ab = takt.slice(1).map((x, i) => x.t - takt[i].t), lang = Math.max(...ab, 0.3); taktUhr = k.nach(klemme(lang * 1.5, 0.75, 1.35), antworten2);
    }
    function antworten2() {
      const f = takt; takt = []; if (f.length < 3 || f.length > 12 || verboten() || redet) return; const ab = f.slice(1).map((x, i) => x.t - f[i].t), eben = Math.max(...ab) / Math.min(...ab) < 1.5;
      if (eben && !(gespraech > performance.now() && f.length < 7)) return;
      const n = Math.min(...ab.length === 4 ? [ab[0], ab[3]] : [1]), shave = ab.length === 4 && Math.abs(ab[1] / n - 0.5) < 0.17 && Math.abs(ab[2] / n - 0.5) < 0.17 && ab[3] / ab[0] > 0.7 && ab[3] / ab[0] < 1.4;
      const t0 = k.jetzt + (nachbarAuf > 0.5 ? 0.12 : 0.6); if (nachbarAuf < 0.5) fensterlaut(k, k.jetzt + 0.02, true, -0.55); nachbarAuf = Math.max(0.03, nachbarAuf);
      const folge = shave ? [{ t: 0, st: 0.9 }, { t: n, st: 1 }] : f.map(x => ({ t: x.t - f[0].t, st: x.st }));
      for (const x of folge) { const s = { st: klemme(x.st, 0.4, 0.9), flach: 1, rand: 0.5, masse: 0.42, hell: 1.2 }; spiele(k, knall(k.ctx, s), t0 + x.t, 0.34 * (0.4 + 0.6 * s.st), { seite: -0.5, tief: 2600, echo: 1.3, tempo: zufall(0.98, 1.02) }); plan(t0 + x.t - 0.09, () => { armHieb = 1; }); }
      gespraech = performance.now() + (t0 - k.jetzt + folge.at(-1).t + 14) * 1000; ansage.textContent = shave ? 'Gegenüber setzt jemand die letzten zwei Schläge dazu.' : 'Eine Nachbarin klopft deinen Rhythmus zurück.'; los();
    }

    /* ----- Hand und Klopfer. z ist der Abstand vom Teppich: 1 ausgeholt, 0 aufgeschlagen ----- */
    let hand, ziel, hieb = null, griff = null, heimkehr = 0, schwebt = false, wind = null, plaene = [], bereit = 0;
    const lagewinkel = (x, y) => klemme(-Math.atan2(M.hand[0] - x + (M.W < 600 ? 0 : 60), M.hand[1] - y) * 180 / Math.PI, -66, -4);
    const versatz = z => [z * 24, -z * 30];
    const plan = (t, fn) => plaene.push({ t, not: performance.now() + (t - k.jetzt) * 1000 + 450, fn });
    const drehen = (x, y, th) => { const a = th * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };
    function stellen() {
      const { x, y, th, z } = hand, [dx, dy] = versatz(z); $('.klopfer').setAttribute('transform', `translate(${r1(x + dx)} ${r1(y + dy)}) rotate(${r1(th + z * 9)}) scale(${(M.gr * (1 + 0.17 * z)).toFixed(3)})`);
      $('.wurf').setAttribute('transform', `translate(${r1(x + 7 + z * 30)} ${r1(y + 8 + z * 46)}) rotate(${r1(th)}) scale(${M.gr})`); $('.wurf').setAttribute('opacity', (0.32 - 0.14 * z).toFixed(2));
    }
    function wo(x, y) {                                                      // was trifft der Kopf an dieser Stelle?
      const u = (x - M.tx) / M.tw, v = (y - M.st) / M.th;
      if (u > -0.05 && u < 1.05 && v > 0.045 && v < 1.06 && !wechsel) return { was: 'teppich', u: klemme(u, 0, 1), v: klemme(v, 0, 1), rand: klemme(1 - Math.min(u, 1 - u) / 0.2, 0, 1) * 0.85 + klemme((v - 0.86) / 0.14, 0, 1) * 0.5, oben: klemme(1 - (v - 0.03) / 0.3, 0, 1) };
      if (Math.abs(y - M.st) < 36 && x > M.pl - 20 && x < M.pr + 20) return { was: 'stange' };
      if (Math.min(Math.abs(x - M.pl), Math.abs(x - M.pr)) < 34 && y > M.st && y < M.boden) return { was: 'pfosten' };
      return null;
    }
    function einschlag(x, y, st, flach, t) {                                 // Ton jetzt planen, Bild folgt, wenn man es hört
      const o = wo(x, y); if (!o) return false; const e = TEPPICHE[art], rand = Math.min(1, o.rand || 0);
      treffer(k, t, { ...e.klang, was: o.was, st, flach, rand, oben: o.oben || 0 }); mitzaehlen(t, st);
      plan(t, () => {
        if (o.was === 'teppich') {
          const tx = o.u * M.tw, ty = o.v * M.th; T.stoss(tx, ty, misch(20, 43, flach), (560 + 980 * st) * misch(0.75, 1, flach) / Math.sqrt(e.klang.masse)); if (rand > 0.4) T.stoss(o.u < 0.5 ? 0 : M.tw, ty + 20, 60, -300 * st * rand);
          stauben(M.tx + tx, M.st + ty, putzen(o.u, o.v, st, flach) * e.staub, st);
        } else { ruettel = 1; T.stoss(M.tw / 2, 20, 300, 60 * st); }
      });
      const zu = verboten(); if (o.was === 'teppich') vorruecken(5); if (zu && st > 0.32) k.nach(Math.max(0.1, t - k.jetzt) + 0.3, schimpfen); los(); return true;
    }
    function putzen(u, v, st, flach) {
      let weg = 0; const cx = u * (DX - 1), cy = v * (DY - 1), r = misch(3, 6.2, flach) * (0.8 + 0.35 * st);
      for (let j = 0; j < DY; j++) for (let i = 0; i < DX; i++) { const c = j * DX + i, q = ((i - cx) ** 2 + ((j - cy) * 1.05) ** 2) / (r * r), a = Math.min(schmutz[c], (0.62 * Math.exp(-q) + 0.011) * (0.45 + 0.7 * st) * (0.35 + schmutz[c])); schmutz[c] -= a; weg += a; }
      const rest = schmutz.reduce((a, b) => a + b, 0) / schmutz.length; if (rest < 0.05 && !sauber) { sauber = true; ansage.textContent = `Der ${TEPPICHE[art].name} ist sauber. Daneben wartet der nächste.`; } return klemme(weg / 34, 0, 1.2);
    }
    let sauber = false;

    function ausholen(x, y) { if (hieb && !hieb.fertig) return; hand.zx = x; hand.zy = y; hand.zz = 1; hand.da = true; heimkehr = 0; los(); }
    function zuschlagen(x, y, st, flach = 1) {
      const t0 = k.jetzt + 0.008, d = 0.092 - 0.026 * st, t = Math.max(t0 + d, bereit + 0.03); bereit = t;
      sausen(k, Math.max(t0, t - 0.15), Math.min(0.15, t - t0), 9 + 12 * st, 0.05 + 0.09 * st); hieb = { x, y, st, t0: t - d, t, von: { ...hand }, fertig: false }; hand.da = true; hand.zx = x; hand.zy = y; hand.zz = 0.42; heimkehr = performance.now() + 1500;
      if (!einschlag(x, y, st, flach, t)) los(); else los();
    }
    function heim() { if (griff || schwebt) return; hand.da = false; heimkehr = 0; los(); }

    /* Freier Schwung: Der Kopf hängt am Zeiger. Bremst oder dreht ein schneller Zug, ist das der Schlag. Zurückziehen heißt ausholen. */
    const SCHWELLE = 520;
    function windAn() { if (wind) return; const g = k.ctx.createGain(), f = k.ctx.createBiquadFilter(), f2 = k.ctx.createBiquadFilter(), r = k.rauschen('rosa'); g.gain.value = 0; f.type = f2.type = 'bandpass'; f.Q.value = 3; f2.Q.value = 1.6; f.frequency.value = 100; f2.frequency.value = 80; r.connect(f).connect(g); r.connect(f2).connect(g); g.connect(k.aus); r.start(); wind = { g, f, f2, r }; }
    function windAus() { if (!wind) return; const t = k.jetzt; wind.g.gain.cancelScheduledValues(t); wind.g.gain.setTargetAtTime(0, t, 0.03); wind.r.stop(t + 0.25); wind = null; }
    function windStellen(v) { if (!wind) return; const ms = klemme(v / 260, 0, 24), t = k.jetzt, f = hiebton(ms); wind.f.frequency.setTargetAtTime(f, t, 0.018); wind.f2.frequency.setTargetAtTime(Math.max(50, f * 0.36), t, 0.018); wind.g.gain.setTargetAtTime(klemme((ms / 20) ** 3 * 0.42, 0, 0.42), t, 0.02); }
    function zugPruefen(v, ende) {
      const g = griff, q = g.zug, jetzt = performance.now();
      if (q.max && q.max < SCHWELLE && g.vx * q.dx + g.vy * q.dy < 0) { if (q.dx * g.rx + q.dy * g.ry < 0) g.gespannt = true; q.x = g.x; q.y = g.y; q.max = 0; }      // langsam ausgeholt: Der Schlag beginnt am Umkehrpunkt
      if (v > q.max) { q.max = v; q.dx = g.vx / v; q.dy = g.vy / v; }
      if (q.max < SCHWELLE) { if (v < 90) { q.x = g.x; q.y = g.y; q.max = 0; g.gespannt = true; } return; }
      const um = (g.vx * q.dx + g.vy * q.dy) < 0, auf = wo(hand.x, hand.y)?.was === 'teppich'; if (auf) { q.px = hand.x; q.py = hand.y; } const vorbei = !auf && q.px !== undefined;      // über die Kante hinaus: Er streift sie noch
      if (!ende && !um && !vorbei && v > 0.38 * q.max) return;
      const weit = Math.hypot(g.x - q.x, g.y - q.y), hin = q.dx * g.rx + q.dy * g.ry > -0.3; const { max, dx, dy } = q; g.zug = { x: g.x, y: g.y, max: 0, dx: 0, dy: 0 }; if (weit < 30) return;
      if (!hin && !ende) { hand.zz = 1; g.gespannt = true; return; } if (!g.gespannt || jetzt - g.letzter < 130) return;
      const a = drehen(0, 1, hand.th), quer = Math.abs(dx * a[1] - dy * a[0]), st = klemme((max - 380) / 2700, 0.14, 1); g.letzter = jetzt; g.rx = misch(g.rx, dx, 0.8); g.ry = misch(g.ry, dy, 0.8);
      const n = klemme(quer, 0, 1), o = einschlag(vorbei ? q.px : hand.x, vorbei ? q.py : hand.y, st, klemme(0.2 + 0.95 * n, 0.2, 1), k.jetzt + 0.004); if (o) { g.gespannt = false; hand.z = 0; hand.zz = 0.4; hand.vz = 3; g.traf = true; }      // ohne neues Ausholen kein zweiter Treffer
    }

    /* ----- Bild für Bild ----- */
    function schritt(dt) {
      const jetzt = performance.now(), hz = wach ? k.hoerzeit : 0; let weiter = false;
      if (plaene.length) { const reif = plaene.filter(q => hz >= q.t || jetzt > q.not); plaene = plaene.filter(q => !reif.includes(q)); reif.forEach(q => q.fn()); weiter = true; }
      /* Klopfer */
      if (hieb && !hieb.fertig) {
        const u = klemme((hz - hieb.t0) / (hieb.t - hieb.t0), 0, 1), e = u ** 2.1, v = hieb.von, th = lagewinkel(hieb.x, hieb.y); hand.x = misch(v.x, hieb.x, Math.min(1, e * 1.05)); hand.y = misch(v.y, hieb.y, Math.min(1, e * 1.05)); hand.z = misch(Math.max(v.z, 0.7), 0, u ** 2.6); hand.th = misch(v.th, th, e) + (1 - u) * u * 26;
        if (u >= 1 || jetzt > hieb.not) { hieb.fertig = true; hand.z = 0; hand.vz = 5.5; hand.vx = hand.vy = 0; hand.vth = 40; } hieb.not ??= jetzt + 900; weiter = true;
      } else if (griff && griff.frei) {
        if (jetzt - griff.zeit > Math.max(26, griff.abstand * 2.2)) {                    // der Finger steht wirklich, es fehlt nicht nur ein Ereignis
          griff.vx *= 0.5; griff.vy *= 0.5; const v = Math.hypot(griff.vx, griff.vy); zugPruefen(v); windStellen(v); }
        const soll = lagewinkel(hand.x, hand.y) - klemme(griff.vx * 0.011, -22, 22); hand.th += (soll - hand.th) * (1 - Math.exp(-dt * 16)); feder(dt, 'z', hand.zz ?? 0.5, 24, 0.75);
        const [dx, dy] = versatz(hand.z), s = M.gr * (1 + 0.17 * hand.z), [gx, gy] = drehen(griff.lx * s, griff.ly * s, hand.th + hand.z * 9); hand.x = griff.x - gx - dx; hand.y = griff.y - gy - dy; weiter = true;
      } else {
        const r = hand.da ? { x: hand.zx, y: hand.zy, z: hand.zz } : { ...M.ruhe, z: 0 }, th = hand.da ? lagewinkel(r.x, r.y) : M.ruhe.th, w = hand.da ? 24 : 9;
        feder(dt, 'x', r.x, w, 1); feder(dt, 'y', r.y, w, 1); feder(dt, 'z', r.z, hand.da ? 22 : 9, 0.72); feder(dt, 'th', th, w * 0.8, 0.8);
        if (heimkehr && jetzt > heimkehr) heim(); const unruhe = Math.hypot(hand.x - r.x, hand.y - r.y) + Math.abs(hand.z - r.z) * 40 + Math.abs(hand.th - th) + Math.hypot(hand.vx, hand.vy) * 0.05 + Math.abs(hand.vz) * 4; if (unruhe > 0.6 || heimkehr || griff) weiter = true; else Object.assign(hand, { x: r.x, y: r.y, z: r.z, th, vx: 0, vy: 0, vz: 0, vth: 0 });
      }
      stellen();
      /* Teppich */
      if (wechsel) { const u = (jetzt - wechsel.t) / 1000; if (u < 0.55) einzug = weich(u / 0.55); else { if (!wechsel.neu) { wechsel.neu = true; art = (art + 1) % TEPPICHE.length; T.traege = TEPPICHE[art].traege; sauber = false; verschmutzen(); weben(); rueckZeigen(); rolleZeigen(); } einzug = 1 - klemme((u - 0.6) / 0.62, 0, 1) ** 1.6; if (u > 1.22) { einzug = 0; wechsel = null; T.stoss(M.tw / 2, M.th, 220, -240); } } weiter = true; }
      const tuchLaeuft = T.schritt(Math.min(dt, 0.034)); if (tuchLaeuft || wechsel || tuchWar) { if (!tuchLaeuft) T.still(); else T.neigung(); teppichMalen(); } tuchWar = tuchLaeuft || !!wechsel; if (tuchLaeuft) weiter = true;
      if (staubMalen(dt)) weiter = true;
      if (ruettel > 0.02) { ruettel *= Math.exp(-dt * 7); const r = ruhig.matches ? 0 : ruettel; hinten.querySelector('.gestell')?.setAttribute('transform', `translate(${r1(Math.sin(jetzt / 9) * r * 1.6)} ${r1(Math.cos(jetzt / 7) * r * 1.4)})`); weiter = true; }
      /* Uhr und Fenster */
      if (Math.abs(uhrBild - zeit) > 0.3) { uhrBild += (zeit - uhrBild) * (1 - Math.exp(-dt * (Math.abs(uhrBild - zeit) > 40 ? 3.2 : 7))); if (Math.abs(uhrBild - zeit) <= 0.3) uhrBild = zeit; uhrStellen(); weiter = true; }
      const zs = redet || (zankAuf > 0 && !zankZu) ? 1 : 0, ns = gespraech > jetzt ? 1 : 0; armW = armHieb ? Math.min(1, armW + dt * 13) : armW * Math.exp(-dt * 9); if (armW >= 1) armHieb = 0;
      if (zankAuf !== zs || nachbarAuf !== ns || redet || armW > 0.01) { const naehern = (a, b) => Math.abs(a - b) < dt * 4 ? b : a + Math.sign(b - a) * dt * 4; zankAuf = naehern(zankAuf, zs); nachbarAuf = naehern(nachbarAuf, ns); fensterStand(); weiter = true; } if (gespraech > jetzt) weiter = true; else if (gespraech) { gespraech = 0; if (wach) fensterlaut(k, k.jetzt + 0.2, false, -0.55); }
      return weiter;
    }
    let tuchWar = false;
    function feder(dt, was, soll, w, d) { const v = 'v' + was, n = Math.max(1, Math.ceil(dt / 0.008)), s = dt / n; for (let i = 0; i < n; i++) { hand[v] += (w * w * (soll - hand[was]) - 2 * d * w * hand[v]) * s; hand[was] += hand[v] * s; } }
    function los() { if (laeuft) return; laeuft = true; k.bild((s, d) => (laeuft = schritt(Math.min(0.05, d)))); }

    /* ----- Zeiger ----- */
    const ort = e => { const r = vorn.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * M.W, y: (e.clientY - r.top) / r.height * M.H }; };
    const start = (e, el, frei, lx, ly) => { const o = ort(e); el.setPointerCapture(e.pointerId); griff = { id: e.pointerId, el, frei, lx, ly, x: o.x, y: o.y, x0: o.x, y0: o.y, vx: 0, vy: 0, zeit: performance.now(), seit: performance.now(), letzter: 0, gespannt: true, abstand: 16, uhr: e.timeStamp, rx: -0.6, ry: 0.7, zug: { x: o.x, y: o.y, max: 0, dx: 0, dy: 0 }, maus: e.pointerType === 'mouse' }; wach = true; return o; };
    vorn.addEventListener('pointerdown', e => {
      if (e.button || griff) return; const el = e.target.closest('.klopfer,.ziel,.stange'); if (!el) return;
      if (el.matches('.klopfer')) {
        const o = ort(e), [dx, dy] = versatz(hand.z), s = M.gr * (1 + 0.17 * hand.z), [lx, ly] = drehen(o.x - hand.x - dx, o.y - hand.y - dy, -(hand.th + hand.z * 9)); start(e, el, true, lx / s, ly / s); hieb = null; hand.da = true; hand.zz = 0.5; heimkehr = 0; windAn();
      } else { const o = start(e, el, false, 0, 0); ausholen(o.x, o.y); }
      los();
    });
    vorn.addEventListener('pointermove', e => {
      if (!griff) { if (e.pointerType === 'mouse' && !e.buttons && !vorfuehrung) schweben(e); return; }
      if (e.pointerId !== griff.id) return; const g = griff, o = ort(e), jetzt = performance.now(), dt = Math.max(3, e.timeStamp - g.uhr) / 1000, a = 1 - Math.exp(-dt / 0.026); g.uhr = e.timeStamp; if (dt < 0.12) g.abstand += (dt * 1000 - g.abstand) * 0.35;
      g.vx += ((o.x - g.x) / dt - g.vx) * a; g.vy += ((o.y - g.y) / dt - g.vy) * a; g.x = o.x; g.y = o.y; g.zeit = jetzt; g.weg = Math.max(g.weg || 0, Math.hypot(o.x - g.x0, o.y - g.y0));
      if (!g.frei) { if (g.weg < 16) return; if (g.el.matches('.ziel') || g.maus) { g.frei = true; hieb = null; g.zug.x = o.x; g.zug.y = o.y; windAn(); } else return; }                    // aus dem Druck wird ein Schwung
      const v = Math.hypot(g.vx, g.vy); if (v > 250 && g.vx * g.rx + g.vy * g.ry < 0) hand.zz = 1; zugPruefen(v); windStellen(v); los();
    });
    const ende = e => {
      if (!griff || e.pointerId !== griff.id) return; const g = griff, dauer = performance.now() - g.seit; griff = null; windAus();
      if (e.type === 'pointercancel') { hand.zz = 0.4; heimkehr = performance.now() + 250; los(); return; }
      if (!g.frei || (g.weg || 0) < 9) {
        let x = g.frei ? klemme(hand.x, M.tx + 40, M.tx + M.tw * 0.86) : g.x0, y = g.frei ? klemme(hand.y, M.st + 60, M.st + M.th - 40) : g.y0; if (g.el.matches('.stange') && Math.abs(y - M.st) < 40) y = M.st;
        zuschlagen(x, y, klemme(0.5 + dauer / 1300, 0.5, 1) * zufall(0.95, 1), zufall(0.86, 1)); return;
      }
      griff = g; if (performance.now() - g.zeit < 60 && g.zug.max > SCHWELLE) zugPruefen(Math.hypot(g.vx, g.vy), true); griff = null; Object.assign(hand, { zx: hand.x, zy: hand.y, zz: 0.4, vx: 0, vy: 0, vth: 0 }); heimkehr = performance.now() + 900; los();
    };
    vorn.addEventListener('pointerup', ende); vorn.addEventListener('pointercancel', ende);
    /* Die Maus führt den Klopfer schon vor dem Klick über den Teppich. */
    function schweben(e) {
      const o = ort(e), drauf = o.x > M.tx - 6 && o.x < M.tx + M.tw + 6 && o.y > M.st - 24 && o.y < M.st + M.th + 10; if (!drauf) { if (schwebt) { schwebt = false; heimkehr = performance.now() + 350; los(); } return; }
      schwebt = true; heimkehr = 0; Object.assign(hand, { da: true, zx: o.x, zy: o.y, zz: 0.4 }); los();
    }
    vorn.addEventListener('pointerleave', () => { if (schwebt && !griff) { schwebt = false; heimkehr = performance.now() + 250; los(); } });

    /* ----- Tasten ----- */
    const taste = e => e.key === 'Enter' || e.key === ' '; let gehalten = 0;
    vorn.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; const el = e.target.closest('[role=button]'); if (!el) return; wach = true;
      if (taste(e)) { e.preventDefault(); if (e.repeat || gehalten) return; if (el.matches('.rolle')) return tauschen(); if (el.matches('.uhrwerk')) return vorstellen(); gehalten = performance.now(); const s = el.matches('.stange') ? [M.pr - (M.pr - M.tx - M.tw) / 2, M.st] : [ziel.x, ziel.y]; ausholen(...s); }
      else if (el.matches('.ziel') && /^Arrow/.test(e.key)) { e.preventDefault(); const q = 30; ziel.x = klemme(ziel.x + (e.key === 'ArrowRight' ? q : e.key === 'ArrowLeft' ? -q : 0), M.tx + 6, M.tx + M.tw - 6); ziel.y = klemme(ziel.y + (e.key === 'ArrowDown' ? q : e.key === 'ArrowUp' ? -q : 0), M.st + 34, M.st + M.th - 4); Object.assign(hand, { da: true, zx: ziel.x, zy: ziel.y, zz: gehalten ? 1 : 0.4 }); heimkehr = performance.now() + 2500; los(); }
    });
    vorn.addEventListener('keyup', e => { if (!taste(e) || !gehalten) return; e.preventDefault(); const d = performance.now() - gehalten, el = e.target.closest('[role=button]'); gehalten = 0; const s = el && el.matches('.stange') ? [M.pr - (M.pr - M.tx - M.tw) / 2, M.st] : [ziel.x, ziel.y]; zuschlagen(s[0] + zufall(-5, 5), s[1] + zufall(-4, 4) * (s[1] !== M.st), klemme(0.55 + d / 1300, 0.55, 1), zufall(0.86, 1)); });
    vorn.addEventListener('focusout', () => { if (gehalten) { gehalten = 0; heim(); } });
    vorn.addEventListener('click', e => { const el = e.target.closest('.rolle,.uhrwerk'); if (!el || !e.detail) return; wach = true; el.matches('.rolle') ? tauschen() : vorstellen(); });
    function tauschen() { if (wechsel) return; const t = k.jetzt + 0.01; tuchzug(k, t, 0.5); tuchzug(k, t + 0.6, 0.55); spiele(k, knall(k.ctx, { st: 0.25, flach: 1, rand: 1, masse: 1.3, hell: 0.5 }), t + 1.2, 0.35); rohr(k, t + 1.2, 0.06, { frei: 0.3 }); wechsel = { t: performance.now() }; ansage.textContent = `${TEPPICHE[(art + 1) % TEPPICHE.length].name} hängt auf der Stange.`; los(); }
    function vorstellen() { k.stoss({ dauer: 0.006, freq: 1900, q: 2, pegel: 0.1 }); if (verboten()) { if (!redet) { zankZu = true; naechsterTag(); } } else { vorruecken(20); if (!verboten()) ansage.textContent = `${tag}, ${Math.floor(zeit / 60)}.${String(zeit % 60).padStart(2, '0')} Uhr`; } los(); }

    verschmutzen(); new ResizeObserver(() => { const b = buehne.clientWidth; if (b && b !== layout.b) { layout.b = b; layout(); } }).observe(buehne); layout.b = buehne.clientWidth; layout();

    return {
      async vorfuehren() {
        wach = true; vorfuehrung = true; schwebt = false; const P = (u, v) => [M.tx + M.tw * u, M.st + M.th * v];
        if (verboten()) naechsterTag();                                      // vorgeführt wird nur in der Klopfzeit
        const los1 = async (u, v, st, warte, flach = 1) => { ausholen(...P(u, v)); await k.warte(0.2 + 0.16 * st); zuschlagen(...P(u, v), st, flach); await k.warte(warte - 0.2 - 0.16 * st); };
        await k.warte(0.15);
        await los1(0.5, 0.42, 0.5, 0.95); await los1(0.42, 0.6, 0.7, 0.9); await los1(0.6, 0.55, 0.85, 0.9); await los1(0.35, 0.36, 0.95, 0.9);
        await los1(0.95, 0.7, 0.85, 1.05); await los1(0.62, 0.28, 0.9, 0.9);
        ausholen(M.pr - 60, M.st); await k.warte(0.4); zuschlagen(M.pr - 60, M.st, 0.7); await k.warte(1.35);
        for (const [u, v, w] of [[0.48, 0.5, 0.46], [0.55, 0.62, 0.3], [0.44, 0.7, 0.3], [0.52, 0.45, 0.5]]) await los1(u, v, 0.8, Math.max(w, 0.36));
        await k.warte(0.5); heim(); await k.warte(1.1); vorfuehrung = false;
      },
      ruhe({ eingriff } = {}) {
        plaene = []; hieb = null; griff = null; wind = null; redet = null; taktUhr = null; takt = []; gehalten = 0; bereit = 0; heimkehr = 0; vorfuehrung = false; laeuft = false; armHieb = 0; armW = 0; gespraech = 0; ruettel = 0; zankAuf = nachbarAuf = 0; zankZu = false; blaseZeigen(null); fensterStand();
        if (aerger) { aerger = 0; } uhrBild = zeit; uhrStellen(); if (wechsel) { if (!wechsel.neu) { art = (art + 1) % TEPPICHE.length; T.traege = TEPPICHE[art].traege; sauber = false; verschmutzen(); weben(); rueckZeigen(); rolleZeigen(); } wechsel = null; einzug = 0; }
        if (eingriff) { hand.zx = hand.x; hand.zy = hand.y; hand.zz = 0.4; hand.vx = hand.vy = hand.vz = hand.vth = 0; heimkehr = performance.now() + 1200; teppichMalen(); return; }
        wolken = []; fussel = []; schwebt = false; hand = { ...M.ruhe, z: 0, vx: 0, vy: 0, vth: 0, vz: 0, da: false }; T.still(); tuchWar = false; stellen(); teppichMalen(); staubMalen(0);
      }
    };
  }

  function miniSvg() {
    const q = p + 'm-', R = '#b5262f', N = '#1f2c50', C = '#f3dfb4', T = '#2c7f88', S = '#dd9b2c', rt = (x, y, a, b, c) => { let d = ''; const n = 4; for (let i = 0; i < n; i++) { const w = a * (1 - i / n), h = b / n; d += `M${r1(x - w)} ${r1(y - (i + 1) * h)}h${r1(2 * w)}v${r1(2 * (i + 1) * h)}h${r1(-2 * w)}Z`; } return `<path d="${d}" fill="${c}"/>`; };
    const pf = x => `<path d="${kasten(x - 7, 192, 14, 8)}" fill="#8d9599"/><path d="${kasten(x - 4, 26, 8, 168)}" fill="#3f7a5e"/><path d="${kasten(x - 4, 26, 2, 168)}" fill="#7fae8d"/><path d="${kasten(x + 1.4, 26, 2.6, 168)}" fill="#2b5a46"/>`;
    return `<svg viewBox="0 0 240 200" aria-hidden="true"><path d="M20 196H222L236 200H34Z" fill="rgba(0,0,0,.22)"/>${pf(18)}${pf(216)}<path d="${kasten(12, 22, 210, 9)}" fill="#3f7a5e"/><path d="${kasten(12, 22, 210, 2.4)}" fill="#7fae8d"/><path d="${kasten(12, 28, 210, 3)}" fill="#2b5a46"/>
      <path d="${kasten(44, 26, 138, 134)}" fill="#6b2b30"/><clipPath id="${q}t"><path d="${kasten(38, 19, 138, 134)}"/></clipPath><g clip-path="url(#${q}t)"><path d="${kasten(38, 19, 138, 134)}" fill="${N}"/><path d="${kasten(54, 10, 106, 128)}" fill="${C}"/><path d="${kasten(57, 10, 100, 125)}" fill="${R}"/>${[33, 55, 77, 99, 121].map(y => rt(46, y, 5, 5, C) + rt(168, y, 5, 5, C)).join('')}${[46, 66, 86, 107, 128, 148, 168].map(x => rt(x, 145.5, 5, 5, C)).join('')}${rt(107, 78, 44, 48, C)}${rt(107, 78, 39, 43, N)}${rt(107, 78, 29, 32, T)}${rt(107, 78, 22, 25, S)}${rt(107, 78, 18, 20, R)}<path d="${kasten(38, 19, 138, 3)}" fill="rgba(255,255,255,.4)"/><path d="${kasten(38, 31, 138, 4)}" fill="rgba(20,14,30,.25)"/><path d="${kasten(172, 19, 4, 134)}" fill="rgba(20,14,30,.25)"/></g><path d="M40 153V158M46 153V158M52 153V158M58 153V158M64 153V158M70 153V158M76 153V158M82 153V158M88 153V158M94 153V158M100 153V158M106 153V158M112 153V158M118 153V158M124 153V158M130 153V158M136 153V158M142 153V158M148 153V158M154 153V158M160 153V158M166 153V158M172 153V158" stroke="#efe0bd" stroke-width="3"/>
      <g transform="translate(160 86) rotate(-15) scale(.52)" opacity=".28"><path d="${KNOTEN.mitte}" transform="translate(10 14)" fill="none" stroke="#140a10" stroke-width="13"/></g><g transform="translate(160 84) rotate(-15) scale(.53)">${klopferSvg(q)}</g></svg>`;
  }

  Museum.exponat({
    id: X, name: 'Teppichklopfer', zeit: 'Auf deutschen Höfen bis in die 1960er Jahre',
    bedienung: 'Pack den Klopfer und schwing ihn gegen den Teppich, oder drück auf eine staubige Stelle: Je länger du ausholst, desto fester der Schlag. Klopf auch mal einen Rhythmus und hör dann hin.',
    schild: {
      was: 'Ein Schläger aus Rattan, von Hand zu einem flachen Knoten geschlungen. Damit klopfte man den Staub aus Teppichen, die im Hof über einer Stange hingen, und das ganze Haus hörte mit: Irgendwo werde immer geklopft, klagte 1908 der Philosoph Theodor Lessing in seiner Streitschrift gegen den Lärm. Hausordnungen legten Klopfzeiten fest, in einem Wiener Mietshaus der 1950er Jahre zum Beispiel dienstags und freitags von 7 bis 11 Uhr.',
      ende: 'Ab den 1960er Jahren verdrängten ihn Staubsauger und elektrische Klopfer: 1973 besaßen 91 von 100 westdeutschen Haushalten einen Staubsauger. In Neuensee in Franken, lange ein Zentrum der Klopfermacher, endete die Herstellung nach Angaben eines Versandhauses um 1985. Als Prügel für Kinder blieb der Teppichklopfer noch bis in die späten 1970er Jahre in Gebrauch.',
      klang: 'Kurz vor dem Schlag pfeift das Rohr leise, weil sich hinter ihm Luftwirbel ablösen, bei 6 Millimetern Dicke und 15 Metern pro Sekunde etwa 500 in jeder Sekunde. Der Knall ist trocken: In einer Aufnahme von 2015 hat er nach zwei Hundertstelsekunden fast alle Kraft verloren, danach flattert nur noch das Gewebe. Dann antwortet der Hof: Das Haus gegenüber steht hier 24 Meter entfernt, sein Echo braucht 0,14 Sekunden.'
    },
    quellen: [
      { titel: 'Wikipedia: Teppichklopfer', url: 'https://de.wikipedia.org/wiki/Teppichklopfer' },
      { titel: 'museum-digital Rheinland-Pfalz: Fünf Teppichklopfer aus Rattan, Herstellung, Neuensee und Verdrängung', url: 'https://rlp.museum-digital.de/object/130387' },
      { titel: 'Manufactum: Teppichklopfer aus Rattan, Maße und das Ende der Herstellung in Neuensee', url: 'https://manufactum.com/rattan-carpet-beater-a212823' },
      { titel: 'Theodor Lessing: Der Lärm (1908), viertes Kapitel', url: 'https://projekt-gutenberg.org/authors/theodor-lessing/books/der-laerm/chapter/6' },
      { titel: 'Oberster Gerichtshof, Wien, 12. Oktober 1955: Streit um das Teppichklopfen im Hof, 2 Ob 576/55', url: 'https://www.ris.bka.gv.at/Dokumente/Justiz/JJT_19551012_OGH0002_0020OB00576_5500000_000/JJT_19551012_OGH0002_0020OB00576_5500000_000.html' },
      { titel: 'Statistisches Jahrbuch 1975, Tabelle 25.7: Ausstattung privater Haushalte 1973', url: 'https://digi.bib.uni-mannheim.de/fileadmin/statjahrb/514402342_1975/pdf/514402342_0488.pdf' },
      { titel: 'Wikimedia Commons: Teppichklopfen an der Stange, Aufnahme des Projekts Work With Sounds, 2015', url: 'https://commons.wikimedia.org/wiki/File:Carpet_beater.webm' },
      { titel: 'Wikipedia: Kármánsche Wirbelstraße, Abschnitt zum Ton einer geschwungenen Gerte', url: 'https://de.wikipedia.org/wiki/K%C3%A1rm%C3%A1nsche_Wirbelstra%C3%9Fe' }
    ],
    mini: miniSvg(),
    probe(k, t) {                                                            // drei Schläge im gemessenen Abstand von etwa 0,9 s
      const e = TEPPICHE[0].klang; for (const [s, st, oben, rand] of [[0.17, 0.72, 0.1, 0], [1.06, 0.88, 0, 0.1], [1.93, 1, 0.45, 0]]) { sausen(k, t + s - 0.15, 0.15, 9 + 12 * st, 0.05 + 0.09 * st); treffer(k, t + s, { ...e, st, oben, rand, flach: 1 }); }
      return 2.95;
    },
    aufbau
  });
})();
