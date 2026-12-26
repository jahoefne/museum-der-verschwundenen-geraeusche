/* Tastenhandy um 2000 neben einem Radiowecker: Mehrfachtippen, eigene Klingeltöne und das Knattern der GSM-Störung. */
(() => {
  'use strict';
  const X = 'tastenhandy', zufall = (a, b) => a + Math.random() * (b - a), klemme = (x, a, b) => Math.max(a, Math.min(b, x)), wuerfel = l => l[Math.floor(Math.random() * l.length)];

  /* ---------- Funk: Ein Rahmen dauert 120/26 ms und hat acht Zeitschlitze, dem Handy gehört einer ---------- */
  const RAHMEN = 0.12 / 26, SCHLITZ = RAHMEN / 8, ZUGRIFF = 88 / 270833;
  /* Signalisierung vor Anruf und SMS (SDCCH/8, Tabelle in GSM 05.02): je 51 Rahmen ein Block aus vier Stößen,
     dazu alle 102 Rahmen ein zweiter Block. Der Unterkanal, den das Netz zuteilt, verschiebt den Rhythmus. */
  function signalisierung(dauer, n = Math.floor(Math.random() * 8)) {
    const d = 15 + 4 * n, a = n < 4 ? 47 + 4 * n : n === 4 ? 98 : 4 * (n - 5), los = 0.36, stoesse = [[0, ZUGRIFF, 1]], bloecke = [0];
    for (let f = 0; f * RAHMEN < dauer - los - 0.02; f++) {
      const g = f + d, i = g % 51 - d, j = g % 102 - a, u = i >= 0 && i < 4 ? i : j >= 0 && j < 4 ? j : -1; if (u < 0) continue;
      stoesse.push([los + f * RAHMEN, SCHLITZ, f < 330 ? 1 : 0.84]); if (!u) bloecke.push(los + f * RAHMEN);
    }
    return { stoesse, bloecke, dauer };
  }
  /* Gespräch (TCH/F): 26 Rahmen, einer bleibt leer. Schweigst du, funkt das Handy nur noch hin und wieder. */
  const gespraech = reden => { const z = []; for (let f = 0; f < 104; f++) if (reden ? f % 26 !== 25 : f % 26 === 12 || f >= 52 && f < 60) z.push([f * RAHMEN, SCHLITZ, 0.86]); return z; };
  /* Der Verstärker im Radio richtet die Funkstöße gleich: Übrig bleibt die Hüllkurve, ohne Gleichanteil, leicht übersteuert. */
  function stoerung(ctx, stoesse, dauer, schleife) {
    const sr = ctx.sampleRate, n = Math.round(dauer * sr), h = new Float32Array(n), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0), c = Math.exp(-2 * Math.PI * 120 / sr);
    for (const [t, l, p] of stoesse) { const a = t * sr, e = (t + l) * sr; for (let i = Math.floor(a); i < e && i < n; i++) h[i] = p * (Math.min(i + 1, e) - Math.max(i, a)); }
    let x = 0, y = 0; for (let r = schleife ? 3 : 1; r--;) for (let i = 0; i < n; i++) { y = c * (y + h[i] - x); x = h[i]; d[i] = Math.tanh(1.7 * y); }
    return b;
  }

  /* ---------- Klangwege: Radiolautsprecher, Summer, Hörmuschel, Tisch ---------- */
  const pulte = new WeakMap(), lager = new WeakMap();
  const merk = (ctx, name, fn) => { const l = lager.get(ctx) || lager.set(ctx, {}).get(ctx); return l[name] || (l[name] = fn()); };
  function pult(k) {
    const bus = k.aus; let p = pulte.get(bus); if (p) return p;
    const c = k.ctx, f = (type, freq, q, g = 0) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = freq; n.Q.value = q; n.gain.value = g; return n; }, g = v => { const n = c.createGain(); n.gain.value = v; return n; };
    const weg = (...n) => { n.reduce((a, b) => (a.connect(b), b)); return n[0]; };
    const ende = f('lowpass', 4200, 0.7), summerEnde = f('lowpass', 5000, 0.6), ohrEnde = f('lowpass', 3300, 0.8), holz = f('lowpass', 4200, 0.5), bass = f('highpass', 70, 0.7), haut = f('lowpass', 6500, 0.5);
    const laut = weg(g(1), f('highpass', 170, 0.8), f('peaking', 430, 1.1, 6), f('peaking', 1500, 1.2, 3), ende);
    ende.connect(bus); ende.connect(k.hall('zimmer', 0.1));
    const summer = weg(g(1), f('highpass', 520, 0.7), f('peaking', 2700, 2, 8), summerEnde); summerEnde.connect(bus); summerEnde.connect(k.hall('gehaeuse', 0.12));
    const ohr = weg(g(1), f('highpass', 380, 0.8), f('peaking', 1300, 1, 5), ohrEnde); ohrEnde.connect(bus); ohrEnde.connect(k.hall('gehaeuse', 0.1));
    const tisch = weg(g(1), bass, holz); holz.connect(bus); holz.connect(k.hall('zimmer', 0.09));
    const huelle = weg(g(1), haut); haut.connect(bus); haut.connect(k.hall('gehaeuse', 0.25)); haut.connect(k.hall('zimmer', 0.04));
    const stoer = g(1), radio = g(1), musik = g(0); stoer.connect(radio); musik.connect(radio); radio.connect(laut);
    p = { stoer, radio, musik, summer, ohr, tisch, holz, huelle }; pulte.set(bus, p); return p;
  }
  function spiele(k, puffer, t, ziel, pegel = 1, schleife = false, ab = 0) {
    const q = k.merke(k.ctx.createBufferSource()), g = k.ctx.createGain(); q.buffer = puffer; q.loop = schleife; g.gain.value = pegel; q.connect(g).connect(ziel); q.start(t, ab);
    return { q, g, stopp: (z = k.jetzt, sanft = 0.006) => { g.gain.setTargetAtTime(0, z, sanft); q.stop(z + sanft * 8); } };
  }

  /* Gummitaste: Matte gibt nach, darunter schnappt eine Metallkuppel. Loslassen klingt heller und leiser. */
  function klick(k, t, stark = 1, auf = false) {
    const z = pult(k).huelle, p = stark * zufall(0.85, 1.1), h = zufall(0.96, 1.05);
    if (auf) { k.stoss({ t, dauer: 0.006, freq: 2500 * h, q: 1.4, pegel: 0.09 * p, ziel: z }); k.koerper({ t, pegel: 0.06 * p, ziel: z, moden: [[930 * h, 0.8, 0.018], [1840 * h, 0.5, 0.012]] }); return; }
    k.stoss({ t: t - 0.003, dauer: 0.016, freq: 620, q: 0.7, art: 'rosa', pegel: 0.2 * p, an: 0.003, ziel: z });
    k.stoss({ t: t + 0.004, dauer: 0.007, freq: 1750 * h, q: 1.2, pegel: 0.34 * p, ziel: z });
    k.koerper({ t: t + 0.004, pegel: 0.2 * p, ziel: z, moden: [[255 * h, 0.9, 0.035], [640 * h, 0.8, 0.028], [1190 * h, 0.5, 0.016], [2150 * h, 0.25, 0.009]] });
  }
  const tastenton = (k, t, f = 1480, dauer = 0.045, pegel = 0.035) => k.ton({ t, freq: f, typ: 'square', dauer, pegel, an: 0.002, ab: 0.006, ziel: pult(k).summer });

  /* Klingeltöne: eine Stimme, Rechteck. Schreibweise 8c#2 = Achtel cis in der zweiten Oktave, 16- = Pause. */
  const STUFE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, h: 11 }, hertz = n => 523.25 * 2 ** (n / 12);
  const lesen = s => s.split(' ').map(x => { const [, l, p, n, k, o] = /^(\d+)(\.?)([a-h]|-)(#?)(\d?)$/.exec(x); return [n === '-' ? null : STUFE[n] + (k ? 1 : 0) + 12 * ((+o || 1) - 1), 4 / l * (p ? 1.5 : 1)]; });
  const KLINGEL = [
    ['Klingel', 150, lesen('32a1 32c#2 '.repeat(12) + '2-')],
    ['Limette', 132, lesen('16g1 16h1 16d2 16- 16f#2 8e2 16- 16a1 16c#2 16e2 16- 16g2 8f#2 16- 16h2 16- 16a2 16f#2 8d2 8- 16g1 16a1 16h1 16- 4d2 8-')],
    ['Für Elise', 74, lesen('16e2 16d#2 16e2 16d#2 16e2 16h1 16d2 16c2 8a1 16- 16c1 16e1 16a1 8h1 16- 16e1 16g#1 16h1 8c2 16- 16e1 16e2 16d#2 16e2 16d#2 16e2 16h1 16d2 16c2 8a1 16- 16c1 16e1 16a1 8h1 16- 16e1 16c2 16h1 4a1 8-')],
    ['Alla turca', 128, lesen('16h1 16a1 16g#1 16a1 8c2 8- 16d2 16c2 16h1 16c2 8e2 8- 16f2 16e2 16d#2 16e2 16h2 16a2 16g#2 16a2 16h2 16a2 16g#2 16a2 4c3 8a2 8c3 8h2 8a2 8g2 8a2 8h2 8a2 8g2 8a2 8h2 8a2 8g2 8f#2 4e2 8-')],
    ['An die Freude', 190, lesen('4e1 4e1 4f1 4g1 4g1 4f1 4e1 4d1 4c1 4c1 4d1 4e1 4.e1 8d1 2d1 4e1 4e1 4f1 4g1 4g1 4f1 4e1 4d1 4c1 4c1 4d1 4e1 4.d1 8c1 2c1 4-')]
  ];
  const SMSTON = [[7, 0.25], [null, 0.12], [7, 0.12], [null, 0.13], [14, 0.25], [null, 0.12], [19, 0.6]];
  /* Der Summer schwingt bei 2700 Hz am stärksten, darum bekommen hohe Töne weniger Strom. */
  const summerpegel = (n, p = 0.095) => p * Math.min(1, (1400 / hertz(n)) ** 1.2);
  function melodie(k, t, noten, bpm, pegel = 0.095) {
    const o = k.merke(k.ctx.createOscillator()), g = k.ctx.createGain(), schlag = 60 / bpm, marken = []; o.type = 'square'; g.gain.setValueAtTime(0, t); let z = t;
    for (const [n, l] of noten) {
      const d = l * schlag; marken.push(z - t);
      if (n != null) { const an = Math.min(0.92 * d, d - 0.008); o.frequency.setValueAtTime(hertz(n), z); g.gain.setValueAtTime(0, z); const p = summerpegel(n, pegel); g.gain.linearRampToValueAtTime(p, z + 0.002); g.gain.setValueAtTime(p, z + an - 0.002); g.gain.linearRampToValueAtTime(0, z + an); }
      z += d;
    }
    o.connect(g).connect(pult(k).summer); o.start(t); o.stop(z + 0.02);
    return { dauer: z - t, t, marken, stopp() { const j = k.jetzt; g.gain.cancelScheduledValues(j); g.gain.setTargetAtTime(0, j, 0.003); try { o.stop(j + 0.03); } catch {} } };
  }

  /* Vibrationsmotor: Ein exzentrisches Gewicht dreht sich etwa 170-mal je Sekunde. Seine Fliehkraft ist größer als das Gewicht des Handys,
     also hüpft es: Flug und Aufschlag werden gerechnet, jeder Aufschlag regt Tischplatte und Schale an. */
  const DREH = 172, HOLZ = [[98, 0.5, 0.05], [171, 0.9, 0.04], [318, 1, 0.03], [545, 0.8, 0.018], [905, 0.65, 0.01], [1680, 0.42, 0.005], [2750, 0.24, 0.003]];
  const drehzahl = (t, dauer) => t < dauer ? 1 - Math.exp(-t / 0.075) : (1 - Math.exp(-dauer / 0.075)) * Math.exp(-(t - dauer) / 0.1);
  function brummen(ctx, dauer) {
    const sr = ctx.sampleRate, n = Math.floor((dauer + 0.4) * sr), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0), dt = 1 / sr, kraft = zufall(1.9, 2.5);
    const m = HOLZ.map(([f, p, ab]) => { const r = Math.exp(-1 / (ab * sr)), h = f * zufall(0.97, 1.03); return { a: 2 * r * Math.cos(2 * Math.PI * h / sr), b: -r * r, p: p * Math.sin(2 * Math.PI * h / sr), x: 0, y: 0 }; });
    let w = zufall(0, 6), z = 0, v = 0, rassel = 0, max = 0;
    for (let i = 0; i < n; i++) {
      const u = drehzahl(i * dt, dauer); w += 2 * Math.PI * DREH * u * dt; const a = 9.81 * (kraft * u * u * Math.sin(w) - 1); let s = 0;
      if (z <= 0 && a <= 0 && v <= 0) { s = -a * 0.0011 * u; z = 0; v = 0; } else { v += a * dt; z += v * dt; if (z <= 0 && v < 0) { s = -v * 22; rassel = -v * 9; v *= -0.25; z = 0; } }
      rassel *= 0.982; s += rassel * (Math.random() - 0.5); let y = 0;
      for (const q of m) { const r = q.a * q.x + q.b * q.y + s; q.y = q.x; q.x = r; y += r * q.p; }
      d[i] = y; max = Math.max(max, Math.abs(y));
    }
    for (let i = 0; i < n; i++) d[i] *= 0.9 / (max || 1) * Math.min(1, (n - i) / (0.05 * sr)); return b;
  }

  /* Hörmuschel: Gebrabbel ohne Worte, Silben aus einer Stimmlippe und drei Formanten, dazu das Telefonband. */
  const VOKAL = [[750, 1250], [480, 1900], [310, 2150], [480, 900], [340, 780], [610, 1650]];
  function gebrabbel(ctx, silben, hoehe, muede = 1) {
    const sr = ctx.sampleRate, z = []; let t = 0.03; for (let i = 0; i < silben; i++) { const l = zufall(0.11, 0.19) * muede; z.push([t, l, ...wuerfel(VOKAL), zufall(0.9, 1.15)]); t += l + (Math.random() < 0.2 ? 0.09 : 0.02); }
    const n = Math.floor((t + 0.1) * sr), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0), f = [0, 0, 0].map(() => [0, 0]); let ph = 0, F1 = 500, F2 = 1500, max = 0, s = 0;
    for (let i = 0; i < n; i++) {
      const x = i / sr; while (s < z.length - 1 && x > z[s + 1][0]) s++; const [a, l, f1, f2, h] = z[s], u = (x - a) / l; F1 += (f1 - F1) * 0.0009; F2 += (f2 - F2) * 0.0009;
      const e = u > 0 && u < 1 ? Math.min(1, u * 7, (1 - u) * 4) : 0, ton = hoehe * h * (1.08 - 0.22 * x / (n / sr)) * (1 + 0.012 * Math.sin(35 * x)); ph += ton / sr; if (ph > 1) ph--;
      const q = (ph < 0.4 ? Math.sin(Math.PI * ph / 0.4) ** 2 : 0) * e + (u > 0 && u < 0.16 ? (Math.random() - 0.5) * 0.7 : 0); let y = 0;
      [[F1, 80, 1], [F2, 120, 0.7], [2700, 200, 0.35]].forEach(([fr, bw, p], j) => { const r = Math.exp(-Math.PI * bw / sr), m = f[j], w = q * (1 - r) + 2 * r * Math.cos(2 * Math.PI * fr / sr) * m[0] - r * r * m[1]; m[1] = m[0]; m[0] = w; y += w * p; });
      d[i] = y; max = Math.max(max, Math.abs(y));
    }
    for (let i = 0; i < n; i++) d[i] *= 0.8 / (max || 1); return b;
  }

  /* Nachtprogramm im Radiowecker, selbst komponiert: vier Akkorde, Bass und eine kleine Melodie auf einem E-Piano. */
  function nachtprogramm(ctx) {
    return merk(ctx, 'nacht', () => {
      const sr = 22050, S = 60 / 69, n = Math.floor(16 * S * sr), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
      const ton = (schlag, midi, laenge, p) => { const f = 440 * 2 ** ((midi - 69) / 12), a = Math.floor(schlag * S * sr), l = Math.floor(laenge * S * sr); for (let i = 0; i < l; i++) { const t = i / sr, e = Math.min(1, t * 160) * Math.exp(-t * 1.7) * Math.min(1, (l - i) / 900), w = 2 * Math.PI * f * t; d[(a + i) % n] += p * e * Math.sin(w + 1.3 * Math.exp(-t * 5) * Math.sin(2 * w)); } };
      [[41, 57, 60, 64, 67], [46, 57, 62, 65, 69], [43, 58, 62, 65, 69], [48, 58, 62, 64, 69]].forEach((a, i) => { ton(i * 4, a[0], 2.4, 0.3); ton(i * 4 + 2.5, a[0] + 12, 1.4, 0.16); a.slice(1).forEach((m, j) => { ton(i * 4 + j * 0.05, m, 3.4, 0.13); ton(i * 4 + 2.5 + j * 0.03, m, 1.3, 0.06); }); });
      for (const [s, m, l] of [[0.5, 76, 1], [1.5, 74, 0.5], [2, 72, 1.6], [4.5, 69, 0.8], [5.5, 72, 0.5], [6, 77, 1.8], [8.5, 74, 1], [9.5, 72, 0.5], [10, 70, 1.6], [12.5, 69, 0.5], [13, 67, 0.5], [13.5, 64, 2.2]]) ton(s, m, l + 0.6, 0.24);
      return b;
    });
  }

  /* ---------- Rasterschrift, selbst gezeichnet: Zeichen, Breite, Spalten zu je zwei Stellen in Basis 36 ---------- */
  const SCHRIFT = `a50w2c2c2c3cb53j201w1w1kc41k1w1w1wd51k1w1w203je51k2c2c2c0of4043i0505g51k90909070h53j0804043ci13hj3747471k43j0g141wl21r1sm73g043c04043c00n53g0804043co51k1w1w1w1kp5e4141w1w1kq51k1w1w14e4r43g080404s4202c2c10t4041r1w1wu51o1s1s0w3gv50s0w1s0w0sw51o1s1k1s1ox51w140g141wy51o8w8w8070z42s2c2c24ä50w2d2c2d3cö51k1x1w1x1kü51o1t1s0x3gß53i0121261cA53i0h0h0h3iB53j2121211iC51q1t1t1t0yD53j1t1t1t1qE53j2121211tF53j09090901G51q1t21211mH53j0808083jI31t3j1tJ50w1s1t1r01K53j080k0y1tL53j1s1s1s1sM53j020c023jN53j0204083jO51q1t1t1t1qP53j09090906Q51q1t290x2mR53j090p151yS51y2121211dT501013j0101U51r1s1s1s1rV50v0w1s0w0vW53j0w0o0w3jX52r0k080k2rY503043c0403Z52p29211x1vÄ53d0k0k0k3dÖ51l1w1w1w1lÜ51p1s1s1s1p051q29211x1q131u3j1s252q2921211y351t2121211i450o0k0i3j0g55131x1x1x1l651q2121211c750135090503851i2121211i95062121211q.11s,2745c?50201290906!12n'103-408080808:110(21q1t)21t1q+508081q0808/52o0g080403*5160s1q0s16#50k3j0k3j0k€50k1q2d1t0y;23k2s"3030003&51i212d0y28%52r0j082s2r=40k0k0k0k`, Z = { ' ': [0, 0, 0] };
  for (let i = 0; i < SCHRIFT.length;) { const c = SCHRIFT[i], w = +SCHRIFT[i + 1], s = []; for (let j = 0; j < w; j++) s.push(parseInt(SCHRIFT.substr(i + 2 + 2 * j, 2), 36)); Z[c] = s; i += 2 + 2 * w; }
  const breit = s => [...s].reduce((b, c) => b + (Z[c] || Z['?']).length + 1, -1);
  function umbruch(s, b = 82) {
    const z = []; let l = '';
    for (const wort of s.split(/(?<= )/)) {
      if (breit(l + wort.trimEnd()) > b && l) { z.push(l); l = ''; }
      let w = wort; while (breit(w.trimEnd()) > b) { let n = w.length; while (breit(w.slice(0, n)) > b) n--; z.push(w.slice(0, n)); w = w.slice(n); }
      l += w;
    }
    z.push(l); return z;
  }

  /* ---------- Zeichnung ---------- */
  const TASTEN = [['1', '.,?'], ['2', 'abc'], ['3', 'def'], ['4', 'ghi'], ['5', 'jkl'], ['6', 'mno'], ['7', 'pqrs'], ['8', 'tuv'], ['9', 'wxyz'], ['*', '€&+'], ['0', ''], ['#', 'aA']];
  const LEIB = 'M4 78C4 45 28 25 62 24C90 23 119 23 147 24C181 25 205 45 205 78C205 135 202 170 202 214C202 262 205 305 204 346C202 379 178 394 147 395C119 396 90 396 62 395C31 394 7 379 5 346C4 305 7 262 7 214C7 170 4 135 4 78Z';
  const KANTE = 'M5 346C4 305 7 262 7 214C7 170 4 135 4 78C4 45 28 25 62 24C90 23 119 23 147 24C166 24.5 183 31 193 43';
  const kissen = (x, y, w, h, r, [tief, dunkel, hell, grund]) => `<rect x="${x - 1.5}" y="${y - 0.5}" width="${w + 3}" height="${h + 4}" rx="${r + 1.5}" fill="${tief}"/><g class="kappe"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${dunkel}"/><rect x="${x}" y="${y}" width="${w - 2.5}" height="${h - 3.5}" rx="${r - 1}" fill="${hell}"/><rect x="${x + 2}" y="${y + 2}" width="${w - 4.5}" height="${h - 5.5}" rx="${r - 2}" fill="${grund}"/>`;
  const GUMMI = ['#372b6e', '#aaa5c4', '#ffffff', '#e6e3f0'], SILBER = ['#372b6e', '#9591ab', '#f1eff8', '#cbc7d9'];
  const HOERER = 'M-9.5 1.5C-9.5 -5.5 9.5 -5.5 9.5 1.5C9.5 4.5 4.5 4.5 4 1C3.6 -1.4 -3.6 -1.4 -4 1C-4.5 4.5 -9.5 4.5 -9.5 1.5Z';
  function handySvg() {
    const taste = (t, x, y, w, h, name, r, farben, innen) => `<g class="taste" data-t="${t}" role="button" tabindex="0" aria-label="${name}"><rect x="${x - (t.length > 1 ? 0.5 : 2)}" y="${y - (t.length > 1 ? 4 : 3)}" width="${w + (t.length > 1 ? 1 : 4)}" height="${h + (t.length > 1 ? 8.5 : 6.2)}" fill="transparent"/>${kissen(x, y, w, h, r, farben)}${innen}</g></g>`;
    let s = '';
    [['links', 'Linke Taste'], ['hoch', 'Hoch'], ['runter', 'Runter'], ['rechts', 'Rechte Taste']].forEach(([t, n], i) => {
      const x = 13.5 + i * 46, y = 162 + (i % 3 ? 1.5 : 0), m = x + 21.5;
      s += taste(t, x, y, 44, 38, n, i % 3 ? 9 : 14, SILBER, i === 0 ? `<path d="${HOERER}" transform="translate(${m} ${y + 19}) rotate(-38)" fill="#1e8a4c"/>` : i === 3 ? `<path d="${HOERER}" transform="translate(${m} ${y + 20})" fill="#cf2f3b"/>` : `<path d="${i === 1 ? 'M-7 5L0 -6L7 5Z' : 'M-7 -5L0 6L7 -5Z'}" transform="translate(${m} ${y + 19})" fill="#2a2350"/>`);
    });
    TASTEN.forEach(([t, b], i) => {
      const x = 17.5 + (i % 3) * 59, y = 206 + Math.floor(i / 3) * 46 + (i % 3 === 1 ? 2.5 : 0), name = t === '0' ? '0, Leerzeichen' : t === '#' ? 'Raute, Groß und Klein' : t === '*' ? 'Stern, Sonderzeichen' : t === '1' ? '1, Satzzeichen' : t + ', ' + b;
      s += taste(t, x, y, 56, 40, name, 15, GUMMI, `<text x="${x + 9}" y="${y + 25}" class="zahl">${t}</text>` + (t === '0' ? `<path d="M${x + 27} ${y + 20}v5h17v-5h-2v3h-13v-3z" fill="#5a5284"/>` : `<text x="${x + 49}" y="${y + 24}" class="abc">${b.replace('&', '&amp;')}</text>`));
    });
    return `<svg class="handy" viewBox="0 0 209 403"><defs><clipPath id="${X}-leib"><path d="${LEIB}"/></clipPath><linearGradient id="${X}-lack" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6d58bd"/><stop offset="1" stop-color="#5f4bac"/></linearGradient></defs>
      <path class="schatten" d="${LEIB}M23 46V11Q23 1 32.5 1Q42 1 42 11V46Z" transform="translate(13 9)" fill="rgba(0,0,0,.22)"/>
      <g class="wellen" fill="none" stroke="#2a2350" stroke-width="4"><path d="M17 -3A20 20 0 0 0 17 25M48 -3A20 20 0 0 1 48 25"/><path d="M7 -11A33 33 0 0 0 7 33M58 -11A33 33 0 0 1 58 33"/><path d="M-3 -19A46 46 0 0 0 -3 41M68 -19A46 46 0 0 1 68 41"/></g>
      <g class="koerper">
      <path d="${LEIB}" transform="translate(0 8)" fill="#33276b"/>
      <path d="M23 46V11Q23 1 32.5 1Q42 1 42 11V46Z" fill="#2a2350"/><path d="M23 46V11Q23 1 32.5 1Q28 3 28 12V46Z" fill="#6a60a0"/><path d="M37 46V7Q42 8 42 12V46Z" fill="#1a1538"/>
      <g class="griff" role="slider" tabindex="0" aria-label="Handy auf dem Tisch verschieben" aria-valuemin="0" aria-valuemax="100">
        <path d="${LEIB}" fill="url(#${X}-lack)"/><g clip-path="url(#${X}-leib)"><path d="M205 60C196 100 194 170 193 214C192 262 197 305 194 340C190 372 168 385 140 387C110 389 60 390 20 372L0 410H215Z" fill="#4a398f"/><path d="${KANTE}" fill="none" stroke="#a294e2" stroke-width="5"/></g>
        <path d="M88 35h33a3 3 0 0 1 0 6h-33a3 3 0 0 1 0-6z" fill="#2a2350"/><path d="M92 38h3m3 0h3m3 0h3m3 0h3m3 0h3" stroke="#6a60a0" stroke-width="2"/><circle cx="166" cy="38" r="2.6" fill="#2a2350"/>
        <path d="M21 60Q22 46 37 46H172Q187 46 188 60C189 95 188 122 185 145Q183 158 169 158.5H40Q26 158 24 145C21 122 20 95 21 60Z" fill="#1d1738"/><path d="M21.5 72Q21 47 39 47H172Q181 47 185 52" fill="none" stroke="#463c74" stroke-width="2"/>
        <rect class="glas" x="26" y="50" width="157" height="105" rx="5"/><path d="M26 55a5 5 0 0 1 5-5H178a5 5 0 0 1 5 5v1H28.5V154.5a5 5 0 0 1-2.5-4.5z" fill="rgba(40,24,0,.2)"/>
      </g>
      <g transform="translate(31 53) scale(1.750)" pointer-events="none"><path class="pixel geist" transform="translate(.45 .55)"/><path class="pixel"/><rect class="cursor" width="1" height="8" y="-20"/></g>
      <path d="M118 50H150L112 155H80Z" fill="rgba(255,255,255,.1)" pointer-events="none"/>
      ${s}</g></svg>`;
  }
  /* Leuchtziffern: sieben Segmente, leicht geneigt */
  const SEGMENT = { a: 'M4 0H22L18 5H8Z', b: 'M24 2V22L19.5 19V7Z', c: 'M24 26V46L19.5 41V29Z', d: 'M4 48H22L18 43H8Z', e: 'M2 26V46L6.5 41V29Z', f: 'M2 2V22L6.5 19V7Z', g: 'M4.5 24L8 21.5H18L21.5 24L18 26.5H8Z' }, ZIFFER = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
  const led = (n, x) => `<g transform="translate(${x} 0)">${Object.keys(SEGMENT).map(s => `<path d="${SEGMENT[s]}" fill="${ZIFFER[n].includes(s) ? '#ff4a36' : '#3c0f10'}"/>`).join('')}</g>`;
  const ledUhr = (h, m) => led(Math.floor(h / 10), 0) + led(h % 10, 31) + led(Math.floor(m / 10), 73) + led(m % 10, 104);
  function radioSvg() {
    let loecher = ''; for (let r = 0; r < 9; r++) for (let c = 0; c < 6; c++) loecher += `M${266 + c * 8.6 + (r % 2) * 4.3} ${57 + r * 8.8}h.01`;
    return `<svg class="radio" viewBox="0 0 330 158"><defs><linearGradient id="${X}-front" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eceae4"/><stop offset="1" stop-color="#dcd9d0"/></linearGradient><clipPath id="${X}-kiste"><rect x="0" y="32" width="330" height="118" rx="14"/></clipPath></defs>
      <path d="M10 148H330L352 160H34Z" fill="rgba(0,0,0,.22)"/><path d="M34 146h38v8h-38zM258 146h38v8h-38z" fill="#4a4740"/>
      <path d="M26 0H304Q312 0 316 7L330 46H0L14 7Q18 0 26 0Z" fill="#f8f7f3"/><path d="M304 0Q312 0 316 7L330 46H300L282 0Z" fill="#d9d6cc"/>
      <g class="schlummer" role="button" tabindex="0" aria-label="Radio ein und aus" aria-pressed="true"><rect x="70" y="-44" width="190" height="75" fill="transparent"/><path d="M92 8H238L246 27H84Z" fill="#8d8a80"/><g class="kappe"><path d="M92 5H238L246 23H84Z" fill="#6f7480"/><path d="M92 5H238L239 8H91Z" fill="#a4a9b4"/><path d="M84.9 21H245L246 25H84Z" fill="#4c505a"/></g></g>
      <rect x="0" y="32" width="330" height="118" rx="14" fill="url(#${X}-front)"/><g clip-path="url(#${X}-kiste)"><path d="M322 30H332V152H0V142H306Q322 142 322 126Z" fill="#b9b5a8"/><path d="M1.250 150V46Q1.250 33.250 14 33.250H320" fill="none" stroke="#fffefa" stroke-width="2.5"/></g>
      <rect x="18" y="50" width="162" height="82" rx="8" fill="#b9b5a8"/><rect x="16" y="48" width="162" height="82" rx="8" fill="#1d0a0c"/><path d="M16 56a8 8 0 0 1 8-8H92L60 130H24a8 8 0 0 1-8-8z" fill="rgba(255,255,255,.05)"/>
      <g transform="translate(34 60) skewX(-4)"><g class="uhr"></g><path class="doppelpunkt" d="M61 13h6v6h-6zM60 30h6v6h-6z" fill="#ff4a36"/></g><circle class="lampe" cx="36" cy="120" r="3"/><text x="44" y="124.5" class="druck rot">Radio</text>
      <g class="lautsprecher"><path d="${loecher}" stroke="#57534a" stroke-width="4.6" stroke-linecap="round"/></g>
      <g class="knopfrad" role="slider" tabindex="0" aria-label="Lautstärke des Radios" aria-valuemin="1" aria-valuemax="5"><circle cx="221" cy="92" r="37" fill="transparent"/><path d="M${[0, 1, 2, 3, 4].map(i => { const w = (-220 + i * 65) * Math.PI / 180; return `${(221 + 34 * Math.cos(w)).toFixed(1)} ${(92 + 34 * Math.sin(w)).toFixed(1)}h.01`; }).join('M')}" stroke="#8d8a80" stroke-width="4" stroke-linecap="round"/><circle cx="224" cy="96" r="27" fill="#b9b5a8"/><circle cx="221" cy="92" r="27" fill="#4c505a"/><path d="M196 86A26 26 0 0 1 236 71" fill="none" stroke="#a4a9b4" stroke-width="2.5"/><circle cx="220" cy="91" r="20" fill="#6f7480"/><g class="zeiger"><rect x="230" y="89.5" width="15" height="5" rx="2.5" fill="#fff"/></g></g></svg>`;
  }
  /* Buchenkommode: Platte von oben, darunter die Kante der Schublade */
  function tischSvg(art, B, H, hinten, vorn, ein) {
    const o = H - vorn, p = `M${ein + 22} ${hinten}H${B - ein - 22}Q${B - ein} ${hinten} ${B - ein + 2} ${hinten + 18}L${B - 1} ${o - 16}Q${B} ${o} ${B - 14} ${o}H14Q0 ${o} 1 ${o - 16}L${ein - 2} ${hinten + 18}Q${ein} ${hinten} ${ein + 22} ${hinten}Z`, id = `${X}-platte-${art}`, W = B / 740;
    const maser = [[0.1, 0.2, 0.5, 3], [0.45, 0.31, 0.4, 2.4], [0.04, 0.43, 0.36, 3.4], [0.5, 0.52, 0.46, 3], [0.12, 0.64, 0.6, 2.6], [0.55, 0.76, 0.4, 3.4], [0.02, 0.87, 0.42, 3]].map(([x, y, l, d]) => { const Y = hinten + y * (o - hinten); return `<path d="M${x * B} ${Y}Q${(x + l * 0.4) * B} ${Y - d} ${(x + l) * B} ${Y + 1}Q${(x + l * 0.5) * B} ${Y + d} ${x * B} ${Y}Z" fill="#d6a062"/>`; }).join('');
    return `<svg class="tisch ${art}" viewBox="0 0 ${B} ${H}" aria-hidden="true"><defs><clipPath id="${id}"><path d="${p}"/></clipPath></defs>
      <path d="M8 ${o - 10}H${B - 8}V${H}H8Z" fill="#a86f38"/><path d="M8 ${o}H${B - 8}V${o + 9}H8Z" fill="#8a5829"/><path d="M${B - 22 * W} ${o}H${B - 8}V${H}H${B - 22 * W}Z" fill="#8a5829"/>${vorn > 24 ? `<path d="M26 ${o + 18}H${B - 30}V${H}H26Z" fill="#bb8045"/><path d="M26 ${o + 18}H${B - 30}V${o + 20.5}H26Z" fill="#d39a5c"/>` : ''}
      <path d="${p}" transform="translate(0 5)" fill="#c38b4e"/><path d="${p}" fill="#e2b176"/><g clip-path="url(#${id})">${maser}<path d="M0 ${hinten}H${B}V${hinten + 3}H0Z" fill="#f1cb98"/><path d="M${B - ein - 5} 0H${B}V${H}H${B - 7}Z" fill="#cf9859"/>
      ${art === 'gross' ? '<path d="M640 176a40 22 0 1 0 .1 0zm0 5a35 18 0 1 1-.1 0z" fill="#c08a50" fill-rule="evenodd"/>' : ''}</g></svg>`;
  }
  const MINI = (() => {
    const m = `${X}-m-`; let t = ''; for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) t += `<rect x="${138 + c * 23.5}" y="${106 + r * 20 + (c === 1 ? 1 : 0)}" width="21" height="16" rx="6" fill="#aaa5c4"/><rect x="${138 + c * 23.5}" y="${106 + r * 20 + (c === 1 ? 1 : 0)}" width="20" height="14" rx="6" fill="#f4f2fa"/>`;
    return `<svg viewBox="0 0 240 200" aria-hidden="true"><defs><clipPath id="${m}l"><path d="M126 52Q126 26 152 25Q172 23 194 25Q219 26 219 52V170Q218 194 192 196Q172 197 152 196Q127 194 126 170Z"/></clipPath></defs>
      <path d="M20 194H222L240 200H30Z" fill="rgba(0,0,0,.22)"/><path d="M30 192h22v8h-22zM96 192h22v8h-22z" fill="#4a4740"/><path d="M26 92H150V120H8Z" fill="#fbfaf7"/><path d="M40 98H112L116 108H36Z" fill="#6f7480"/><rect x="8" y="112" width="150" height="84" rx="9" fill="#e4e1d9"/><path d="M8 178H158V187Q158 196 149 196H17Q8 196 8 187Z" fill="#b9b5a8"/>
      <rect x="17" y="123" width="98" height="50" rx="5" fill="#1d0a0c"/><g transform="translate(24 131) scale(.7)">${ledUhr(23, 47)}<path d="M61 13h6v6h-6zM60 30h6v6h-6z" fill="#ff4a36"/></g>
      <g fill="none" stroke="#2a2350" stroke-width="5"><path d="M132 4A16 16 0 0 0 132 26M160 4A16 16 0 0 1 160 26"/><path d="M122 -4A28 28 0 0 0 122 34"/></g>
      <path d="M139 44V9Q139 3 146 3Q153 3 153 9V44Z" fill="#2a2350"/><path d="M126 58Q126 30 152 29Q172 27 194 29Q219 30 219 58V174Q218 198 192 200Q172 201 152 200Q127 198 126 174Z" fill="#33276b"/><path d="M126 52Q126 26 152 25Q172 23 194 25Q219 26 219 52V170Q218 194 192 196Q172 197 152 196Q127 194 126 170Z" fill="#6450b2"/>
      <g clip-path="url(#${m}l)"><path d="M210 20H222V200H124V189H190Q210 188 210 168Z" fill="#4a398f"/><path d="M127.5 180V52Q128 27 154 26.5H196" fill="none" stroke="#a294e2" stroke-width="4"/></g>
      <rect x="135" y="38" width="75" height="48" rx="8" fill="#1d1738"/><rect x="140" y="43" width="65" height="38" rx="3" fill="#ffb938"/><path d="M146 50h36v5h-36zM146 60h50v5h-50zM146 70h24v5h-24z" fill="#3a2404"/><rect x="138" y="91" width="21" height="11" rx="5" fill="#1e8a4c"/><rect x="185" y="91" width="21" height="11" rx="5" fill="#cf2f3b"/><rect x="162" y="91" width="20" height="11" rx="4" fill="#cbc7d9"/>${t}</svg>`;
  })();
  /* ---------- Leute, alle erfunden ---------- */
  const ERSTE = { von: 'Jule', text: 'Hi! Heute Abend Kino? Schreib schnell zurück, mein Akku ist fast leer. Jule' };
  const POST = [
    { von: 'Timo', text: 'Hat dein Radio grad auch geknattert? Das war ich. Timo' },
    { von: 'Jule', text: 'Leg das Handy mal weit weg vom Radio, dann simse ich noch mal. Hörst du was?' },
    { von: 'Oma Grete', text: 'LIEBES KIND WIE MACHT MAN KLEINE BUCHSTABEN? GRUSS OMA' },
    { von: 'Timo', text: 'Tipp mal *#06# ein. Nicht anrufen, nur tippen!' }
  ];
  const ANRUFE = [
    { von: 'Jule', hoehe: 215, reden: ['Na endlich!', 'Ich steh schon am Kiosk.', 'Dein Radio hört man ja bis hier!', 'Beeil dich. Tschüss!'] },
    { von: 'Oma Grete', hoehe: 180, muede: 1.35, reden: ['Hallo? Ist da jemand?', 'Ich hab nur was gedrückt.', 'Wo legt man denn hier auf?'] },
    { von: 'Timo', hoehe: 118, reden: ['Hi, ich bins.', 'Mein Akku piept schon.', 'Bring bitte auf jeden Fall'] }
  ];
  let rest = 0;
  function antwort(s) {
    const n = 160 - laenge(s), uhr = /\b([1-9]|1\d|2[0-3])\b/.exec(s);
    if (/€/.test(s)) return 'Weißt du, dass das € für zwei Zeichen zählt? Jule';
    if (/hdl|hdgdl|lieb/i.test(s)) return 'Hdgdl 2! :) Jule';
    if (/oma/i.test(s)) return 'Oma simst jetzt auch?! Jule';
    if (/radio|knatter|brumm/i.test(s)) return 'Meins knattert auch, kurz bevor du schreibst. Jule';
    if (s.length > 4 && /[A-Z]/.test(s) && !/[a-z]/.test(s)) return 'Schrei nicht so! Drück mal die Raute. Jule';
    if (laenge(s) > 139) return 'Puh, ein Roman. Und kein Zeichen zu viel. Jule';
    if (uhr) return `Um ${uhr[1]}? Passt! Ich bring Popcorn mit. Jule`;
    if (/\?/.test(s)) return 'Gute Frage. Ich frag Timo und simse dir. Jule';
    if (/\b(nein|nee|nicht|kann|keine)\b/i.test(s)) return 'Schade. Dann morgen? Jule';
    if (/\b(ja|jo|ok|klar|gern|gerne|super)\b/i.test(s)) return 'Super! Um 8 am Kiosk. Klingel kurz durch. Jule';
    if (laenge(s) < 4) return `Mehr nicht? Du hattest noch ${n} Zeichen! Jule`;
    return ['Haha. Also um 8 am Kiosk? Jule', 'Moment, der Bus kommt. Meld mich gleich. Jule', 'Bin dabei! Bring Timo mit. Jule'][rest++ % 3];
  }
  /* Eine SMS fasst 140 Byte, das sind 160 Zeichen zu sieben Bit. Das Eurozeichen steht nicht im Grundalphabet und braucht zwei Plätze. */
  const laenge = s => [...s].reduce((n, c) => n + (c === '€' ? 2 : 1), 0), VOLL = 160;
  const FOLGE = { 1: '.,?!:\'()-"1', 2: 'abcä2', 3: 'def3', 4: 'ghi4', 5: 'jkl5', 6: 'mnoö6', 7: 'pqrsß7', 8: 'tuvü8', 9: 'wxyz9', 0: ' 0', '*': '€&+*/%=;#' };
  const MENUE = ['SMS schreiben', 'Eingang', 'Klingeltöne', 'Komponist', 'Signal'], SIGNAL = ['Ton + Brummen', 'nur Ton', 'nur Brummen'];
  const WERT = [0.25, 0.5, 1, 2, 4], WERTNAME = ['1/16', '1/8', '1/4', '1/2', '1/1'], NOTE = ['c', 'd', 'e', 'f', 'g', 'a', 'h'], TEMPO = 140;
  const note = o => o.n == null ? null : [0, 2, 4, 5, 7, 9, 11][o.n] + o.kreuz + 12 * o.okt;
  const neuerStand = () => ({ seite: 'start', wahl: 0, roll: 0, text: '', takt: null, art: 'Abc', nummer: '', post: [{ ...ERSTE, neu: true }], lies: null, ton: 1, signal: 0, eigen: [[4, 0, 0, 0], [6, 0, 0, 0], [4, 0, 1, 1], [2, 0, 1, 0], [6, 0, 0, 1], [1, 0, 1, 2]].map(([n, kreuz, okt, l]) => ({ n, kreuz, okt, l })), ort: 6, ruf: null, satz: '', meldung: '' });

  /* ---------- Gerät ---------- */
  function aufbau(buehne, k) {
    buehne.innerHTML = `<div class="szene">${tischSvg('gross', 740, 600, 104, 40, 14)}${tischSvg('klein', 324, 480, 58, 10, 5)}${radioSvg()}
      <div class="zettel"><p class="rat"></p><div class="wer"><button type="button" class="knopf ruf">Ruf mich an</button><button type="button" class="knopf simse">Schreib mir</button></div></div>${handySvg()}<p class="ansage" role="status"></p></div>`;
    const $ = s => buehne.querySelector(s), szene = $('.szene'), handy = $('.handy'), griff = $('.griff'), radio = $('.radio'), rat = $('.rat'), ansage = $('.ansage'), schlummer = $('.schlummer'), rad = $('.knopfrad');
    const tasten = Object.fromEntries([...buehne.querySelectorAll('.taste')].map(e => [e.dataset.t, e])), pixel = [...buehne.querySelectorAll('.pixel')], cursor = $('.cursor'), glas = $('.glas');
    const ruhig = matchMedia('(prefers-reduced-motion:reduce)');
    let S = neuerStand(), gemerkt = null, post = 0, anruf = 0;

    /* ----- Bildschirm: 84 mal 58 Punkte ----- */
    const B = 84, H = 58, bild = new Uint8Array(B * H);
    const punkt = (x, y, v) => { if (x >= 0 && x < B && y >= 0 && y < H) bild[y * B + x] = v; };
    const kasten = (x, y, w, h, v = 1) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) punkt(i, j, v); };
    const schreib = (s, x, y, v = 1, g = 1) => { for (const c of s) { const z = Z[c] || Z['?']; z.forEach((b, i) => { for (let r = 0; r < 9; r++) if (b >> r & 1) kasten(x + i * g, y + r * g, g, g, v); }); x += (z.length + 1) * g; } return x; };
    const rechts = (s, x, y, v) => schreib(s, x - breit(s), y, v), mitte = (s, y, v = 1, g = 1) => schreib(s, Math.round((B - breit(s) * g) / 2), y, v, g);
    const brief = (x, y) => { kasten(x, y, 9, 7); kasten(x + 1, y + 1, 7, 5, 0); [[1, 1], [2, 2], [3, 3], [4, 3], [5, 3], [6, 2], [7, 1]].forEach(([i, j]) => punkt(x + i, y + j, 1)); };
    const kopf = (l, r = '') => { schreib(l, 1, 0); if (r) rechts(r, 83, 0); kasten(0, 9, B, 1); };
    const liste = (l, wahl, zeichen) => { const ab = klemme(wahl - 2, 0, Math.max(0, l.length - 3)); l.slice(ab, ab + 3).forEach((s, i) => { const da = ab + i === wahl, y = 12 + i * 11; if (da) kasten(0, y - 1, B, 11); schreib(s, 3, y + 1, da ? 0 : 1); if (zeichen === ab + i) { const n = da ? 0 : 1; kasten(78, y + 5, 3, 3, n); kasten(80, y, 1, 6, n); kasten(81, y + 1, 1, 2, n); } }); };
    const text = () => S.text + (S.takt ? zeichen() : '');
    const zeichen = () => { const { t, i } = S.takt, l = FOLGE[t], c = l[i % l.length]; return S.takt.gross ? (c === 'ß' ? c : c.toUpperCase()) : c; };
    const uhrzeit = () => { const d = new Date(); return [d.getHours(), d.getMinutes()]; };
    const LINKS = { start: () => S.post.some(p => p.neu) ? 'Lesen' : 'Menü', menue: () => 'Wählen', schreiben: () => 'Senden', eingang: () => 'Lesen', lesen: () => 'Antwort', toene: () => 'Wählen', komponist: () => spielt ? 'Stopp' : 'Spielen', signal: () => 'Wählen', nummer: () => 'Anrufen', klingelt: () => 'Abheben', gespraech: () => 'Reden', imei: () => 'Ok', waehlt: () => '', sendet: () => '' };
    const RECHTS = { start: () => '', schreiben: () => S.text || S.takt ? 'Löschen' : 'Zurück', komponist: () => S.eigen.length && S.ort ? 'Löschen' : 'Zurück', nummer: () => 'Löschen', klingelt: () => 'Nein', gespraech: () => 'Auflegen', waehlt: () => 'Auflegen', sendet: () => '', imei: () => '' };
    const funkRat = () => !R.an ? 'Das Radio ist aus und bleibt still.' : naehe() > 0.45 ? 'Hörst du das Radio? Schieb das Handy weg.' : 'So weit weg stört das Handy kaum noch.';
    const RAT = {
      start: () => S.post.some(p => p.neu) ? `${S.post.find(p => p.neu).von} hat geschrieben. Linke Taste: lesen.` : 'Linke Taste: Menü. Oder gleich eine Nummer tippen.',
      menue: () => 'Mit den Pfeilen blättern, links wählen.', eingang: () => 'Mit den Pfeilen blättern, links wählen.', signal: () => 'Soll es klingeln oder über den Tisch wandern?',
      lesen: () => S.post.some(p => p.neu) ? 'Noch eine neue SMS! Rechte Taste: zurück.' : 'Mit den Pfeilen blättern. Linke Taste: antworten.', toene: () => 'Mit den Pfeilen anhören, links wählen.',
      schreiben: () => 'Für ein s viermal die 7. Leerzeichen auf der 0.', sendet: () => funkRat(),
      komponist: () => '1 bis 7 sind c bis h. 8 kürzer, 9 länger, * Oktave, # Halbton, 0 Pause.', nummer: () => 'Linke Taste: anrufen.', waehlt: () => funkRat(),
      klingelt: () => 'Linke Taste: abheben. Und pass auf, es wandert!', gespraech: () => 'Halt „Reden“ gedrückt und schieb das Handy am Gehäuse umher.', imei: () => 'Diese Nummer hat jedes Handy nur für sich.'
    };
    function zeigen() {
      bild.fill(0); let cx = -9, cy = -20; const s = S.seite;
      if (s === 'start') {
        [2, 4, 6, 8].forEach((h, i) => kasten(1 + i * 3, 8 - h, 2, h)); kasten(70, 1, 12, 7); kasten(71, 2, 10, 5, 0); kasten(72, 3, 6, 3); kasten(82, 3, 1, 3);
        const [h, m] = uhrzeit(); mitte(`${h}:${String(m).padStart(2, '0')}`, 13, 1, 2);
        const neu = S.post.filter(p => p.neu).length; if (S.meldung) mitte(S.meldung, 35); else if (neu) { brief(13, 36); schreib(neu + ' neue SMS', 26, 35); } else mitte('Limettennetz', 35);
      } else if (s === 'menue') { kopf('Menü', `${S.wahl + 1}/${MENUE.length}`); liste(MENUE, S.wahl); }
      else if (s === 'eingang') { kopf('Eingang', String(S.post.length)); liste(S.post.map(p => p.von + (p.neu ? ' (neu)' : '')), S.wahl); }
      else if (s === 'toene') { kopf('Klingeltöne', `${S.wahl + 1}/${KLINGEL.length + 1}`); liste([...KLINGEL.map(x => x[0]), 'Eigener'], S.wahl, S.ton); }
      else if (s === 'signal') { kopf('Signal'); liste(SIGNAL, S.wahl, S.signal); }
      else if (s === 'lesen') { const p = S.lies, z = umbruch(p.text); kopf(p.von, z.length > 3 ? `${S.roll + 1}/${z.length - 2}` : ''); z.slice(S.roll, S.roll + 3).forEach((x, i) => schreib(x, 1, 12 + i * 11)); }
      else if (s === 'schreiben') {
        if (S.takt) { let x = 1; const l = FOLGE[S.takt.t], j = S.takt.i % l.length; [...l].forEach((c, i) => { const w = c === ' ' ? 4 : breit(c); if (i === j) kasten(x - 1, 0, w + 2, 9); if (c === ' ') kasten(x, 6, 4, 1, i === j ? 0 : 1); else schreib(S.takt.gross && c !== 'ß' ? c.toUpperCase() : c, x, 0, i === j ? 0 : 1); x += w + 3; }); kasten(0, 9, B, 1); }
        else kopf(S.art === '123' ? '123' : S.art === 'Abc' ? (satzanfang() ? 'Abc' : 'abc') : S.art, String(VOLL - laenge(S.text)));
        const z = umbruch(text() || ' '), l = z.slice(-3); l.forEach((x, i) => schreib(x, 1, 12 + i * 11)); cx = 1 + (l.at(-1).trim() || l.at(-1) ? breit(l.at(-1)) + 1 : 0); cy = 12 + (l.length - 1) * 11; if (S.takt) { const w = breit(zeichen()); kasten(cx - w - 1, cy + 8, w, 1); cx = -9; cy = -20; } if (cx > 82) cx = 83;
      } else if (s === 'sendet') { brief(37 - welle * 3 % 9, 14); [0, 1, 2].forEach(i => { if (i <= welle % 4 - 1) kasten(52 + i * 6, 17, 3, 1); }); mitte('Sende SMS', 28); }
      else if (s === 'nummer') { const z = S.nummer.match(/.{1,7}/g) || []; z.slice(-2).forEach((x, i) => schreib(x, 1, 6 + i * 20, 1, 2)); }
      else if (s === 'waehlt') { mitte(S.nummer.slice(-14), 10); mitte(S.satz || 'verbinde', 26); }
      else if (s === 'klingelt') { mitte(S.ruf.von, 8); mitte('ruft an', 20); if (welle % 2 || ruhig.matches) { kasten(4, 14, 1, 10); kasten(7, 16, 1, 6); kasten(79, 14, 1, 10); kasten(76, 16, 1, 6); } }
      else if (s === 'gespraech') { const d = Math.max(0, Math.floor(S.ruf.zeit)); kopf(S.ruf.von, `${Math.floor(d / 60)}:${String(d % 60).padStart(2, '0')}`); umbruch(verkehr?.redet ? '(Du redest.)' : S.satz).slice(0, 3).forEach((x, i) => schreib(x, 1, 12 + i * 11)); }
      else if (s === 'imei') { mitte('Gerätenummer', 6); mitte('000000-00-', 18); mitte('002000-8', 29); }
      else if (s === 'komponist') {
        kopf('Eigener', `${S.eigen.length}/40`); const b = S.eigen.map(o => [2, 4, 7, 12, 20][o.l]), xs = []; let x = 2; b.forEach(w => { xs.push(x); x += w + 1; }); xs.push(x);
        const jetzt = spielt ? spielt.i + 1 : S.ort, ab = Math.max(0, xs[jetzt] - 62), o = S.eigen[jetzt - 1];
        S.eigen.forEach((e, i) => { const n = note(e), y = n == null ? 0 : 32 - Math.round(n * 0.58), da = i === jetzt - 1; if (n == null) kasten(xs[i] - ab, 33, b[i], 1); else { kasten(xs[i] - ab, y - (da ? 1 : 0), b[i], da ? 4 : 2); } });
        if (!spielt) { cx = xs[S.ort] - ab - 1; cy = 0; for (let y = 11; y < 34; y += 2) punkt(cx, y, 1); cx = -9; cy = -20; }
        schreib(o ? (o.n == null ? 'Pause' : NOTE[o.n] + (o.kreuz ? '#' : '') + (o.okt + 1)) : '1 - 7 = Noten', 1, 36); if (o) rechts(WERTNAME[o.l], 83, 36);
      }
      const l = LINKS[s]?.() ?? 'Ok', r = (RECHTS[s] || (() => 'Zurück'))(); schreib(l, 1, 48); rechts(r, 83, 48);
      let d = ''; for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) if (bild[y * B + x]) { let e = x; while (e < B && bild[y * B + e]) e++; d += `M${x} ${y}h${e - x}v1h${x - e}z`; x = e; }
      pixel.forEach(p => p.setAttribute('d', d || 'M0 0')); cursor.setAttribute('x', cx); cursor.setAttribute('y', cy); cursor.setAttribute('visibility', cx < 0 ? 'hidden' : 'visible');
      tasten.links.setAttribute('aria-label', 'Linke Taste' + (l ? ': ' + l : '')); tasten.rechts.setAttribute('aria-label', 'Rechte Taste' + (r ? ': ' + r : ''));
      const tipp = ablauf && ablauf.art !== 'senden' && ablauf.art !== 'wahl' ? (R.an ? 'Hörst du das Radio? Gleich kommt etwas an.' : 'Das Radio ist aus. Jetzt warnt dich nichts.') : (RAT[s] || (() => ''))(); if (rat.textContent !== tipp) rat.textContent = tipp;
    }
    const sag = s => { ansage.textContent = s; };
    let dunkel = null; function licht() { glas.classList.add('an'); dunkel?.(); dunkel = k.nach(14, () => glas.classList.remove('an')); }
    let welle = 0;

    /* ----- Lage auf dem Tisch, Abstand zum Lautsprecher, Reibung ----- */
    const RAND = 0.975, schmal = () => szene.clientWidth <= 480, nah = () => schmal() ? RAND : 0.565, fern = () => schmal() ? 0 : RAND, lage = { x: nah(), w: 0 }; let cm = 4, reib = null;
    function stellen(jx = 0, jy = 0) { handy.style.setProperty('--x', lage.x.toFixed(4)); handy.style.transform = `translate(${jx.toFixed(2)}px,${jy.toFixed(2)}px) rotate(${lage.w.toFixed(2)}deg)`; }
    function abstand() {
      const r = radio.getBoundingClientRect(), h = handy.getBoundingClientRect(); if (!r.width) return cm; const m = r.width / 20;                   // der Wecker ist 20 cm breit
      const b = griff.getBoundingClientRect(), a = { x: b.left + b.width * 0.14, y: b.top - b.height * 0.04 }; cm = Math.max(1.5, Math.hypot(a.x - (r.left + r.width * 0.876), a.y - (r.top + r.height * 0.6)) / m);
      return cm;
    }
    const naehe = () => 1 / (1 + (cm / 6.5) ** 2.3);
    function koppeln() {
      abstand(); griff.setAttribute('aria-valuenow', Math.round(lage.x * 100)); griff.setAttribute('aria-valuetext', `etwa ${Math.round(cm)} Zentimeter vom Lautsprecher des Radioweckers`);
      if (k._bus) pult(k).stoer.gain.setTargetAtTime(naehe(), k.jetzt, 0.02);
    }
    function schleifen(v) {                                                 // v in Bühnenbreiten je Sekunde
      if (!reib) { const q = k.rauschen('rosa'), f = k.ctx.createBiquadFilter(), g = k.ctx.createGain(); f.type = 'bandpass'; f.Q.value = 0.8; g.gain.value = 0; q.connect(f).connect(g).connect(pult(k).tisch); q.start(k.jetzt, Math.random() * 3); reib = { q, f, g }; }
      const s = Math.min(1, Math.abs(v) / 1.6); reib.g.gain.setTargetAtTime(s ** 0.7 * 0.3, k.jetzt, 0.025); reib.f.frequency.setTargetAtTime(380 + 900 * s, k.jetzt, 0.04);
    }
    const schluss = () => { if (reib) { reib.g.gain.setTargetAtTime(0, k.jetzt, 0.03); reib.q.stop(k.jetzt + 0.3); reib = null; } };
    function ruecken(x) { const v = lage.x; lage.x = klemme(x, 0, RAND); stellen(); koppeln(); return lage.x - v; }
    function gleiten(ziel, dauer) { const von = lage.x, w = lage.w; if (Math.abs(ziel - von) < 0.004) return; k.bild((s, d) => { const u = Math.min(1, s / dauer), e = u * u * (3 - 2 * u); lage.w = w * (1 - e); const v = ruecken(von + (ziel - von) * e); if (d) schleifen(v / d); if (u >= 1) schluss(); return u < 1; }); }

    /* ----- Funk und Radio ----- */
    let funk = [], verkehr = null, laeuft = false;
    const R = { an: true, laut: 1 };
    function wach() {                                                       // nach jeder Ruhe neu: Radio auf den eingestellten Stand bringen
      const p = pult(k); p.stoer.gain.value = naehe(); radioStellen(p);
      if (!p.laeuft) { p.laeuft = true; const h = k.rauschen('rosa'), g = k.ctx.createGain(); g.gain.value = 0.0035; h.connect(g).connect(p.radio); h.start(); }
    }
    function radioStellen(p = pult(k)) {
      p.radio.gain.setTargetAtTime(R.an ? 1 : 0, k.jetzt, 0.01); p.musik.gain.setTargetAtTime([0, 0.05, 0.1, 0.2, 0.36][R.laut - 1], k.jetzt, 0.05);
      if (R.an && R.laut > 1 && !p.nacht) { const b = nachtprogramm(k.ctx); p.nacht = spiele(k, b, k.jetzt + 0.02, p.musik, 1, true, Math.random() * b.duration); }
    }
    function radioBild() {
      radio.classList.toggle('an', R.an); schlummer.setAttribute('aria-pressed', R.an); rad.setAttribute('aria-valuenow', R.laut); rad.setAttribute('aria-valuetext', ['ganz leise', 'leise', 'mittel', 'laut', 'voll auf'][R.laut - 1]);
      $('.zeiger').setAttribute('transform', `rotate(${-220 + (R.laut - 1) * 65} 221 92)`);
    }
    let stand = ''; function uhrStellen() { const [h, m] = uhrzeit(), s = h + ':' + m; if (s !== stand) { stand = s; $('.uhr').innerHTML = ledUhr(h, m); if (S.seite === 'start') zeigen(); } }
    function funken(dauer) { const t = k.jetzt + 0.03, s = signalisierung(dauer); spiele(k, stoerung(k.ctx, s.stoesse, dauer), t, pult(k).stoer, 0.36); funk.push({ t, ...s }); bewegen(); }
    function verbinden() {                                                  // Verkehrskanal: zwei Schleifen im selben Takt, gesprochen und geschwiegen
      const t = k.jetzt + 0.03, l = 104 * RAHMEN, p = pult(k).stoer, voll = spiele(k, stoerung(k.ctx, gespraech(true), l, true), t, p, 0, true), leer = spiele(k, stoerung(k.ctx, gespraech(false), l, true), t, p, 0.34, true);
      verkehr = { t, l, redet: false, reden(an) { this.redet = an; voll.g.gain.setTargetAtTime(an ? 0.34 : 0, k.jetzt, 0.002); leer.g.gain.setTargetAtTime(an ? 0 : 0.34, k.jetzt, 0.002); }, stopp() { voll.stopp(); leer.stopp(); } }; bewegen();
    }
    function sendetGerade(z) {
      funk = funk.filter(f => z < f.t + f.dauer);
      if (funk.some(f => f.bloecke.some(b => z >= f.t + b && z < f.t + b + 0.075))) return true;
      if (!verkehr || z < verkehr.t) return false; const u = (z - verkehr.t) % verkehr.l / RAHMEN; return verkehr.redet || u % 26 >= 12 && u % 26 < 20 || u >= 52 && u < 66;
    }

    /* ----- Bewegung: Wellen an der Antenne, Wandern beim Brummen ----- */
    let vib = null, haelt = false;
    function rappeln(dauer) {
      const t = k.jetzt + 0.02, p = pult(k); p.holz.frequency.value = haelt ? 420 : 4200; vib = { t, dauer, ton: spiele(k, brummen(k.ctx, dauer), t, p.tisch, haelt ? 0.18 : 0.36), zug: (lage.x > 0.86 ? -1 : 1) * zufall(0.05, 0.1), dreh: zufall(-1, 1) > 0 ? 1 : -1, x: 0, y: 0 }; bewegen();
    }
    const stillen = () => { if (vib) { vib.ton.stopp(k.jetzt, 0.02); vib = null; stellen(); } };
    function bewegen() {
      if (laeuft) return; laeuft = true; let an = null, wellenUhr = 0;
      k.bild((s, d) => {
        const z = k.hoerzeit, sendet = sendetGerade(z); if (sendet !== an) { an = sendet; szene.classList.toggle('funkt', sendet); radio.classList.toggle('stoert', sendet && R.an && naehe() > 0.12); }
        if (vib) {
          const u = z - vib.t, kraft = u < 0 ? 0 : drehzahl(u, vib.dauer);
          if (u > vib.dauer + 0.4) { vib = null; stellen(); koppeln(); }
          else if (haelt) stellen(); else { lage.x = klemme(lage.x + vib.zug * kraft * d * zufall(0.2, 1.8), 0, RAND); lage.w = klemme(lage.w + vib.dreh * kraft * d * zufall(0, 5), -4.5, 4.5); if (Math.abs(lage.w) > 4.2) vib.dreh = -Math.sign(lage.w); const j = ruhig.matches ? 0 : 1.7 * kraft; stellen(zufall(-j, j), zufall(-j, j) * 0.6); koppeln(); }
        }
        if (spielt) { const u = z - spielt.t; if (u > spielt.dauer) { spielt = null; zeigen(); } else { let i = 0; while (i + 1 < spielt.marken.length && spielt.marken[i + 1] <= u) i++; if (i !== spielt.i) { spielt.i = i; zeigen(); } } }
        if (S.ruf && S.ruf.seit) S.ruf.zeit = z - S.ruf.seit; const w = Math.floor(s * 4); if (w !== wellenUhr) { wellenUhr = w; welle++; if (['sendet', 'klingelt', 'gespraech'].includes(S.seite)) zeigen(); }
        const weiter = vib || spielt || verkehr || funk.length || S.ruf; if (!weiter) { laeuft = false; szene.classList.remove('funkt'); radio.classList.remove('stoert'); } return !!weiter;
      });
    }

    /* ----- Klingeln, Abläufe ----- */
    let spielt = null, laut = null, uhren = [], ablauf = null, eilig = null;
    const plan = (s, fn) => { const u = k.nach(s, fn); uhren.push(u); return u; }, absagen = () => { uhren.forEach(u => u()); uhren = []; };
    const tonStopp = () => { laut?.stopp(); laut = null; spielt?.m.stopp(); spielt = null; };
    const eigen = () => S.eigen.map(o => [note(o), WERT[o.l]]);
    const klingelton = i => i < KLINGEL.length ? [KLINGEL[i][2], KLINGEL[i][1]] : [S.eigen.length ? [...eigen(), [null, 2]] : [[0, 1], [null, 1]], TEMPO];
    function seite(s, mehr = {}) { Object.assign(S, { seite: s, wahl: 0, roll: 0, meldung: '' }, mehr); zeigen(); }
    function kommt(p) { S.post.unshift({ ...p, neu: true }); if (S.post.length > 8) S.post.pop(); }

    function smsBekommen(p, knopf) {
      if (ablauf || S.ruf) { if (!knopf) plan(2, () => smsBekommen(p)); return; } if (p === offen) offen = null; ablauf = { art: 'sms', p }; funken(3.1); zeigen();
      plan(2.75, () => { const x = ablauf.p; ablauf = null; kommt(x); licht(); if (S.seite === 'menue') S.seite = 'start'; S.meldung = ''; if (S.signal !== 2) melodie(k, k.jetzt + 0.03, SMSTON, 150); if (S.signal !== 1) rappeln(S.signal ? 0.9 : 0.75); zeigen(); sag('Neue SMS von ' + x.von); });
    }
    function senden() {
      const s = S.text.trim(); if (!s || ablauf) { tastenton(k, k.jetzt + 0.02, 420, 0.12); return; }
      ablauf = { art: 'senden', p: { von: 'Jule', text: antwort(s) } }; S.text = ''; S.art = 'Abc'; seite('sendet'); sag('SMS wird gesendet'); funken(3.3);
      plan(3.3, () => { const p = ablauf.p; ablauf = null; if (S.seite === 'sendet') seite('start', { meldung: 'Gesendet' }); sag('Gesendet'); offen = p; plan(zufall(2, 3.4), () => smsBekommen(p)); });
    }
    let offen = null;                                                       // eine Antwort, die noch unterwegs ist, geht auch bei Ruhe nicht verloren

    function angerufenWerden(wer) {
      if (ablauf || S.ruf) return; ablauf = { art: 'ruf' }; funken(2.9); zeigen();
      plan(2.9, () => {
        ablauf = null; festlegen(); tonStopp(); S.ruf = { ...wer, vorher: ['sendet', 'waehlt'].includes(S.seite) ? 'start' : S.seite, wahl: S.wahl }; S.seite = 'klingelt'; licht(); verbinden(); zeigen(); sag(wer.von + ' ruft an'); let n = 0; const [noten, bpm] = klingelton(S.ton);
        const runde = () => { if (n > 14) return beenden('Anruf verpasst'); if (S.signal !== 1) rappeln(1.05); licht(); n += 2; plan(2, runde); }, lied = () => { laut = melodie(k, k.jetzt + 0.03, noten, bpm); plan(laut.dauer + 0.02, lied); };
        runde(); if (S.signal !== 2) lied();
      });
    }
    function annehmen() {
      absagen(); tonStopp(); stillen(); S.seite = 'gespraech'; S.ruf.seit = k.jetzt; S.ruf.zeit = 0; S.satz = ''; zeigen(); let i = 0;
      const satz = () => { if (i >= S.ruf.reden.length) { knack(); return beenden('Aufgelegt'); } S.satz = S.ruf.reden[i++]; const b = gebrabbel(k.ctx, Math.round(S.satz.length / 3.1), S.ruf.hoehe, S.ruf.muede); laut = spiele(k, b, k.jetzt + 0.03, pult(k).ohr, 0.42); zeigen(); sag(S.satz); plan(b.duration + zufall(0.7, 1.1), satz); };
      plan(0.6, satz);
    }
    const knack = () => { for (let i = 0; i < 3; i++) k.ton({ t: k.jetzt + 0.05 + i * 0.4, freq: 425, dauer: 0.2, pegel: 0.09, ziel: pult(k).ohr }); };
    function beenden(meldung) { absagen(); laut?.stopp(); laut = null; stillen(); verkehr?.stopp(); verkehr = null; const r = S.ruf; S.ruf = null; S.satz = ''; if (r) { S.seite = r.vorher; S.wahl = r.wahl; } else S.seite = 'start'; if (S.seite === 'start') S.meldung = meldung; zeigen(); sag(meldung); if (offen && !ablauf) { const p = offen; plan(4, () => smsBekommen(p)); } }
    function waehlen() {
      if (ablauf) return; ablauf = { art: 'wahl' }; S.seite = 'waehlt'; S.satz = ''; zeigen(); funken(2.6);
      plan(2.6, () => { S.satz = 'besetzt'; zeigen(); sag('Besetzt'); for (let i = 0; i < 4; i++) k.ton({ t: k.jetzt + 0.05 + i * 0.96, freq: 425, dauer: 0.48, pegel: 0.1, ziel: pult(k).ohr }); plan(4, () => { ablauf = null; seite('start'); }); });
    }

    /* ----- Mehrfachtippen ----- */
    const satzanfang = () => !S.text || /[.!?] ?$/.test(S.text);
    let taktUhr = null;
    function festlegen() { taktUhr?.(); taktUhr = null; if (S.takt) { S.text += zeichen(); S.takt = null; if (S.seite === 'schreiben') zeigen(); } }
    function tippen(t) {
      if (t === '#') { festlegen(); S.art = { Abc: 'ABC', ABC: 'abc', abc: '123', 123: 'Abc' }[S.art]; return zeigen(); }
      if (S.takt && S.takt.t === t) S.takt.i++;
      else { festlegen(); if (laenge(S.text) >= VOLL - (t === '*' ? 1 : 0)) return voll(); if (S.art === '123' && t !== '*') { S.text += t; return zeigen(); } S.takt = { t, i: 0, gross: S.art === 'ABC' || S.art === 'Abc' && satzanfang() }; }
      taktUhr?.(); taktUhr = k.nach(1.3, festlegen); zeigen();
    }
    const voll = () => { tastenton(k, k.jetzt + 0.03, 420, 0.16, 0.06); sag('160 Zeichen, mehr passt nicht'); };

    /* ----- Komponist: Die Taste klingt, solange du sie hältst ----- */
    let halteton = null, letzter = null;
    function noteAn(n, l) { noteAus(); if (letzter) { letzter.g.gain.cancelScheduledValues(k.jetzt); letzter.g.gain.setTargetAtTime(0, k.jetzt, 0.002); } const o = k.merke(k.ctx.createOscillator()), g = k.ctx.createGain(), t = k.jetzt + 0.012; o.type = 'square'; o.frequency.value = hertz(n); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(summerpegel(n), t + 0.003); o.connect(g).connect(pult(k).summer); o.start(t); o.stop(t + 4); halteton = letzter = { o, g, bis: t + Math.min(0.5, l * 60 / TEMPO * 0.9) }; }
    function noteAus() { if (!halteton) return; const { o, g, bis } = halteton, t = Math.max(k.jetzt, bis); halteton = null; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.004); o.stop(t + 0.05); }
    function komponieren(t) {
      if (spielt) { tonStopp(); } const o = S.eigen[S.ort - 1];
      if (/[0-7]/.test(t)) { if (S.eigen.length >= 40) return voll(); const v = S.eigen.slice(0, S.ort).reverse().find(x => x.n != null); S.eigen.splice(S.ort++, 0, { n: t === '0' ? null : t - 1, kreuz: 0, okt: v ? v.okt : 0, l: o ? o.l : 1 }); S.ton = KLINGEL.length; }
      else if (!o) return;
      else if (t === '8') o.l = Math.max(0, o.l - 1); else if (t === '9') o.l = Math.min(4, o.l + 1); else if (o.n == null) return;
      else if (t === '*') o.okt = (o.okt + 1) % 3; else if (t === '#') o.kreuz = o.n === 2 || o.n === 6 ? 0 : 1 - o.kreuz;
      const x = S.eigen[S.ort - 1]; S.ton = KLINGEL.length; zeigen(); if (x.n != null) noteAn(note(x), WERT[x.l]);
    }
    function vorspielen(noten, bpm, mit) { tonStopp(); const m = melodie(k, k.jetzt + 0.05, noten, bpm); if (mit) { spielt = { t: m.t, dauer: m.dauer, marken: m.marken, i: 0, m }; bewegen(); } else laut = m; zeigen(); }

    /* ----- Was die Tasten bedeuten ----- */
    const oeffnen = p => { p.neu = false; seite('lesen', { lies: p }); sag(`${p.von}: ${p.text}`); };
    const HANDLUNG = {
      start(t) {
        if (t === 'links') { const i = S.post.findIndex(p => p.neu); if (i >= 0) oeffnen(S.post[i]); else seite('menue'); }
        else if (t === 'hoch' || t === 'runter') seite('menue'); else if (t !== 'rechts') { S.nummer = t; seite('nummer'); }
      },
      menue(t) {
        const n = +t; if (n >= 1 && n <= 5) S.wahl = n - 1; else if (blaettern(t, MENUE.length) || t !== 'links') return t === 'rechts' && seite('start');
        [() => seite('schreiben'), () => seite('eingang'), () => seite('toene', { wahl: S.ton }), () => seite('komponist', { ort: S.eigen.length }), () => seite('signal', { wahl: S.signal })][S.wahl]();
      },
      eingang(t) { if (blaettern(t, S.post.length)) return; if (t === 'links') { if (S.post[S.wahl]) oeffnen(S.post[S.wahl]); } else if (t === 'rechts') seite('menue', { wahl: 1 }); },
      lesen(t) { const n = Math.max(0, umbruch(S.lies.text).length - 3); if (t === 'hoch') S.roll = Math.max(0, S.roll - 1); else if (t === 'runter') S.roll = Math.min(n, S.roll + 1); else if (t === 'links') return seite('schreiben'); else if (t === 'rechts') return seite('start'); zeigen(); },
      schreiben(t) {
        if (t === 'links') { festlegen(); return senden(); } if (t === 'hoch') return; if (t === 'runter') return festlegen();
        if (t === 'rechts') { if (S.takt) { taktUhr?.(); S.takt = null; } else if (S.text) S.text = [...S.text].slice(0, -1).join(''); else return seite('start'); return zeigen(); } tippen(t);
      },
      toene(t) {
        const n = KLINGEL.length + 1; if (blaettern(t, n)) return vorspielen(...klingelton(S.wahl)); if (t === 'links') { S.ton = S.wahl; vorspielen(...klingelton(S.wahl)); sag('Klingelton gewählt'); } else if (t === 'rechts') { tonStopp(); seite('menue', { wahl: 2 }); }
      },
      komponist(t) {
        if (t === 'links') { if (spielt) { tonStopp(); zeigen(); } else if (S.eigen.length) vorspielen(eigen(), TEMPO, true); }
        else if (t === 'hoch' || t === 'runter') { tonStopp(); S.ort = klemme(S.ort + (t === 'hoch' ? -1 : 1), 0, S.eigen.length); zeigen(); const o = S.eigen[S.ort - 1]; if (o && o.n != null) noteAn(note(o), WERT[o.l]); }
        else if (t === 'rechts') { tonStopp(); if (S.eigen.length && S.ort) { S.eigen.splice(--S.ort, 1); zeigen(); } else seite('menue', { wahl: 3 }); } else komponieren(t);
      },
      signal(t) { if (blaettern(t, 3)) return; if (t === 'links') { S.signal = S.wahl; if (S.signal !== 2) melodie(k, k.jetzt + 0.05, SMSTON, 150); if (S.signal !== 1) rappeln(0.6); zeigen(); } else if (t === 'rechts') seite('menue', { wahl: 4 }); },
      nummer(t) {
        if (t === 'rechts') { S.nummer = S.nummer.slice(0, -1); return S.nummer ? zeigen() : seite('start'); } if (t === 'links') return waehlen(); if (t === 'hoch' || t === 'runter') return;
        S.nummer = (S.nummer + t).slice(-14); if (S.nummer === '*#06#') { seite('imei'); sag('Gerätenummer 000000 00 002000 8'); } else zeigen();
      },
      imei() { seite('start'); }, sendet() { },
      waehlt(t) { if (t === 'rechts') { absagen(); ablauf = null; k.ruhe(); funk = []; laeuft = false; wach(); licht(); seite('start'); } },
      klingelt(t) { if (t === 'links') annehmen(); else if (t === 'rechts') beenden('Weggedrückt'); },
      gespraech(t) { if (t === 'rechts') beenden('Aufgelegt'); else if (t === 'links' && verkehr) { verkehr.reden(true); laut?.g.gain.setTargetAtTime(0.1, k.jetzt, 0.03); } }
    };
    function blaettern(t, n) { if (!n || t !== 'hoch' && t !== 'runter') return false; S.wahl = (S.wahl + (t === 'hoch' ? n - 1 : 1)) % n; zeigen(); return true; }

    /* ----- Tasten ----- */
    let unten = null, vorher = null;
    function druck(t) {
      if (unten) hoch(); wach(); licht(); unten = { t, uhr: null }; tasten[t].classList.add('unten'); klick(k, k.jetzt + 0.012, 1);
      const stumm = S.seite === 'komponist' && t !== 'links' && t !== 'rechts' || S.seite === 'gespraech' || S.seite === 'toene'; if (!stumm) tastenton(k, k.jetzt + 0.016);
      vorher = { text: S.text, takt: S.takt && { ...S.takt }, art: S.art, seite: S.seite, nummer: S.nummer }; const s = S.seite; HANDLUNG[s](t);
      if (s === 'schreiben' && /^\d$/.test(t) && S.art !== '123') unten.uhr = k.nach(0.65, () => { if (S.takt) { S.takt.i = FOLGE[t].indexOf(t); festlegen(); tastenton(k, k.jetzt + 0.01); } });
      if (s === 'schreiben' && t === 'rechts') unten.uhr = k.nach(0.7, () => { if (S.seite === 'schreiben' && S.text) { S.text = ''; S.takt = null; zeigen(); tastenton(k, k.jetzt + 0.01, 700, 0.1); } });
    }
    function hoch() {
      if (!unten) return; const { t, uhr } = unten; unten = null; uhr?.(); tasten[t].classList.remove('unten'); klick(k, k.jetzt + 0.01, 0.9, true); noteAus();
      if (verkehr?.redet) { verkehr.reden(false); laut?.g?.gain?.setTargetAtTime(0.42, k.jetzt, 0.05); }
    }
    function kurz(t) { druck(t); k.nach(0.085, hoch); }
    for (const [t, e] of Object.entries(tasten)) {
      e.addEventListener('pointerdown', x => { if (x.button) return; e.setPointerCapture(x.pointerId); druck(t); });
      e.addEventListener('pointerup', () => { if (unten?.t === t) hoch(); });
      e.addEventListener('pointercancel', () => { if (unten?.t !== t) return; hoch(); if (S.seite === vorher.seite && ['schreiben', 'nummer'].includes(S.seite)) { taktUhr?.(); Object.assign(S, vorher); zeigen(); if (S.takt) festlegen(); } });      // aus dem Tippen wurde Scrollen: Zeichen zurücknehmen
    }

    /* Tastatur: Ziffern überall am Handy, im Editor auch Buchstaben. Sie werden Taste für Taste getippt. */
    let folge = [];
    const buchstabe = c => { const t = Object.keys(FOLGE).find(t => FOLGE[t].includes(c.toLowerCase())); if (!t || c === ' ') return; const n = FOLGE[t].indexOf(c.toLowerCase()) + 1; folge.push('fest'); for (let i = 0; i < n; i++) folge.push(t); if (folge.length < 90) abspulen(); };
    function abspulen() { if (eilig) return; const x = folge.shift(); if (!x) return; if (x === 'fest') { festlegen(); return abspulen(); } if (S.seite !== 'schreiben') { folge = []; return; } druck(x); eilig = k.nach(0.045, () => { hoch(); eilig = k.nach(0.04, () => { eilig = null; abspulen(); }); }); }
    let gedrueckt = null;
    handy.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; const z = e.target.closest?.('.taste'), p = e.key;
      if (e.target === griff && (p === 'ArrowLeft' || p === 'ArrowRight')) { e.preventDefault(); wach(); const v = ruecken(lage.x + (p === 'ArrowLeft' ? -0.04 : 0.04)); if (v) { schleifen(0.7); eile?.(); eile = k.nach(0.13, schluss); } return; }
      const t = /^[0-9*#]$/.test(p) ? p : p === 'Backspace' ? 'rechts' : p === 'ArrowUp' ? 'hoch' : p === 'ArrowDown' ? 'runter' : p === 'Enter' || p === ' ' ? (z ? z.dataset.t : 'links') : null;
      if (t) { e.preventDefault(); if (e.repeat) return; gedrueckt = p; druck(t); } else if (S.seite === 'schreiben' && /^[a-zäöüß.,?!:'()\-€]$/i.test(p)) { e.preventDefault(); buchstabe(p); }
    });
    let eile = null;
    handy.addEventListener('keyup', e => { if (e.key === gedrueckt) { gedrueckt = null; hoch(); } });
    handy.addEventListener('focusout', () => { if (gedrueckt) { gedrueckt = null; hoch(); } });

    /* Handy am Gehäuse schieben */
    let zug = null;
    griff.addEventListener('pointerdown', e => { if (e.button || zug) return; griff.setPointerCapture(e.pointerId); wach(); zug = { id: e.pointerId, x: e.clientX, von: lage.x, w: lage.w, weg: szene.clientWidth - handy.clientWidth, t: performance.now() }; haelt = true; if (vib) { vib.ton.g.gain.setTargetAtTime(0.2, k.jetzt, 0.02); pult(k).holz.frequency.setTargetAtTime(420, k.jetzt, 0.02); } });
    griff.addEventListener('pointermove', e => { if (!zug || e.pointerId !== zug.id) return; const n = performance.now(), dt = Math.max(0.008, (n - zug.t) / 1000); zug.t = n; lage.w = zug.w * Math.max(0, 1 - Math.abs(e.clientX - zug.x) / 60); const v = ruecken(zug.von + (e.clientX - zug.x) / zug.weg); schleifen(v / dt); eile?.(); eile = k.nach(0.09, schluss); });
    const loslassen = e => { if (!zug || e.pointerId !== zug.id) return; zug = null; haelt = false; schluss(); if (vib) { vib.ton.g.gain.setTargetAtTime(0.36, k.jetzt, 0.03); pult(k).holz.frequency.setTargetAtTime(4200, k.jetzt, 0.03); } };
    griff.addEventListener('pointerup', loslassen); griff.addEventListener('pointercancel', loslassen);

    /* Radiowecker */
    function schalten() { R.an = !R.an; radioBild(); wach(); const t = k.jetzt + 0.012; k.stoss({ t, dauer: 0.012, freq: 1300, q: 0.9, pegel: 0.4, ziel: pult(k).huelle }); k.koerper({ t, pegel: 0.35, ziel: pult(k).huelle, moden: [[210, 0.9, 0.06], [540, 0.6, 0.035], [1320, 0.3, 0.015]] }); schlummer.classList.add('unten'); k.nach(0.12, () => schlummer.classList.remove('unten')); sag(R.an ? 'Radio an' : 'Radio aus'); }
    schlummer.addEventListener('click', schalten);
    function drehen(n) { n = klemme(n, 1, 5); if (n === R.laut) return; R.laut = n; radioBild(); wach(); k.stoss({ t: k.jetzt + 0.01, dauer: 0.005, freq: 2300, q: 1.5, pegel: 0.18, ziel: pult(k).huelle }); }
    let kurbel = null; const winkel = e => { const o = new DOMPoint(e.clientX, e.clientY).matrixTransform(radio.getScreenCTM().inverse()); return Math.atan2(o.y - 92, o.x - 221) * 180 / Math.PI; };
    rad.addEventListener('pointerdown', e => { if (e.button) return; rad.setPointerCapture(e.pointerId); wach(); kurbel = { id: e.pointerId, w: winkel(e), summe: 0, von: R.laut, weg: 0 }; });
    rad.addEventListener('pointermove', e => { if (!kurbel || e.pointerId !== kurbel.id) return; let d = winkel(e) - kurbel.w; d -= 360 * Math.round(d / 360); kurbel.w += d; kurbel.summe += d; kurbel.weg += Math.abs(d); drehen(Math.round(kurbel.von + kurbel.summe / 50)); });
    rad.addEventListener('pointerup', e => { if (kurbel && kurbel.weg < 8) drehen(R.laut % 5 + 1); kurbel = null; }); rad.addEventListener('pointercancel', () => { kurbel = null; });
    radio.addEventListener('keydown', e => {
      if (e.target === schlummer && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (!e.repeat) schalten(); }
      if (e.target === rad && /^Arrow/.test(e.key)) { e.preventDefault(); drehen(R.laut + (e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : -1)); }
    });
    $('.ruf').addEventListener('click', () => { wach(); if (!ablauf && !S.ruf) angerufenWerden(ANRUFE[anruf++ % ANRUFE.length]); });
    $('.simse').addEventListener('click', () => { wach(); if (!ablauf && !S.ruf) smsBekommen(POST[post++ % POST.length], true); });

    radioBild(); uhrStellen(); zeigen(); stellen(); setInterval(uhrStellen, 5000);
    requestAnimationFrame(koppeln); new ResizeObserver(koppeln).observe(szene);

    return {
      async vorfuehren() {
        gemerkt = { S, an: R.an }; S = neuerStand(); S.post = []; S.signal = 0; seite('start'); R.an = true; radioBild(); wach();
        if (Math.abs(lage.x - nah()) > 0.01 || lage.w) { gleiten(nah(), 0.5); await k.warte(0.55); }
        smsBekommen(ERSTE); await k.warte(4.1); kurz('links'); await k.warte(1.3); kurz('links'); await k.warte(0.6);
        for (const [t, n] of [['6', 3], ['5', 2]]) { for (let i = 0; i < n; i++) { kurz(t); await k.warte(0.17); } await k.warte(0.12); }
        await k.warte(0.35); kurz('links'); await k.warte(0.9); gleiten(fern(), 1.7); await k.warte(2.7); absagen(); ablauf = null; offen = null; await k.warte(0.5);
        gleiten(nah(), 0.6); await k.warte(0.65); S = gemerkt.S; R.an = gemerkt.an; gemerkt = null; radioBild(); radioStellen(); zeigen();
      },
      ruhe({ eingriff } = {}) {
        if (gemerkt) { S = gemerkt.S; R.an = gemerkt.an; gemerkt = null; radioBild(); ablauf = null; offen = null; }
        if (S.takt) { S.text += zeichen(); S.takt = null; }
        const p = ablauf?.p || offen; if (p) kommt(p); ablauf = null; offen = null; if (S.ruf) { S.seite = S.ruf.vorher; S.wahl = S.ruf.wahl; S.ruf = null; } if (['sendet', 'waehlt', 'imei'].includes(S.seite)) S.seite = 'start'; S.meldung = ''; S.satz = '';
        Object.values(tasten).forEach(e => e.classList.remove('unten')); schlummer.classList.remove('unten'); glas.classList.remove('an'); szene.classList.remove('funkt'); radio.classList.remove('stoert');
        unten = null; gedrueckt = null; halteton = letzter = null; reib = null; vib = null; verkehr = null; funk = []; laeuft = false; spielt = null; laut = null; uhren = []; folge = []; eilig = null; eile = null; taktUhr = null; dunkel = null; zug = null; haelt = false; kurbel = null; if (!eingriff) lage.w = 0; stellen(); zeigen();
      }
    };
  }

  Museum.exponat({
    id: X, name: 'Tastenhandy',
    zeit: 'Um 2000, bei 48 Millionen Anschlüssen in Deutschland',
    bedienung: 'Drück die linke Taste, lies die SMS und tippe eine Antwort. Horch dabei auf den Radiowecker, zieh das Handy am Gehäuse von ihm weg und komponier im Menü deinen eigenen Klingelton.',
    schild: {
      was: 'Ein Telefon für die Hosentasche, auf dem man mit dem Daumen schrieb: Eine SMS fasste höchstens 160 Zeichen, und für ein s drückte man viermal die 7. Mit Guthabenkarte konnte ein Anruf in ein fremdes Netz fast zwei Mark in der Minute kosten. Und lag das Handy neben dem Radiowecker, knatterte der, bevor es klingelte.',
      ende: '2012 wurden in Deutschland 59,8 Milliarden SMS verschickt, 2025 noch 2,9 Milliarden: Messenger auf dem Smartphone haben sie verdrängt. Auch das Knattern im Radio verschwand, denn die Netze nach GSM funken anders. Bis Ende 2028 wollen Telekom, Vodafone und Telefónica ihre GSM-Netze abschalten.',
      klang: 'Im GSM-Netz teilen sich bis zu acht Handys eine Frequenz. Darum funkt jedes nur in Stößen, 0,577 Millisekunden lang und 217-mal in der Sekunde, und ein Verstärker in der Nähe macht aus diesem An und Aus einen Ton. Vor dem Klingeln sprechen sich Handy und Netz erst ab: alle 51 Takte vier Stöße, jedes zweite Mal noch vier dazwischen. So knattert der Radiowecker mal einzeln, mal doppelt, und du weißt es vor dem Klingeln.'
    },
    quellen: [
      { titel: 'Oona Räisänen: The GSM buzz, mit Messbildern und Erklärungen in den Kommentaren (englisch)', url: 'https://www.windytan.com/2013/01/the-gsm-buzz.html' },
      { titel: 'ETSI: GSM 05.02, Tabelle der Rahmen für Signalisierung und Gespräch (englisch, PDF)', url: 'https://www.etsi.org/deliver/etsi_gts/05/0502/05.01.00_60/gsmts_0502v050100p.pdf' },
      { titel: 'Shure: What’s That Noise? Warum GSM in Tonanlagen zu hören war (englisch)', url: 'https://www.shure.com/en-US/insights/whats-that-noise-and-how-to-fix-it' },
      { titel: 'Slashdot: Kommentare zu knatternden Radioweckern, auch zum ausgeschalteten Radio (englisch)', url: 'https://mobile.slashdot.org/story/08/10/27/1526226/why-your-clock-radio-is-all-abuzz-about-iphones' },
      { titel: 'Wikipedia: Discontinuous transmission, Sendepausen beim Schweigen (englisch)', url: 'https://en.wikipedia.org/wiki/Discontinuous_transmission' },
      { titel: 'teltarif.de: Das Jahr 2000, Anschlüsse und Minutenpreise', url: 'https://www.teltarif.de/chronik/2000/' },
      { titel: 'teltarif.de: SMS in Deutschland von 2012 bis 2025', url: 'https://www.teltarif.de/arch/2026/kw21/s103691.html' },
      { titel: 'Bundesnetzagentur: Abschaltung der 2G-Netze', url: 'https://www.bundesnetzagentur.de/2gabschaltung' },
      { titel: 'Wikipedia: Multi-tap, das Mehrfachtippen (englisch)', url: 'https://en.wikipedia.org/wiki/Multi-tap' },
      { titel: 'Wikipedia: GSM 03.38, der Zeichensatz der SMS (englisch)', url: 'https://en.wikipedia.org/wiki/GSM_03.38' },
      { titel: 'Patent US 5953408: Telefon mit Summer, Rechtecksignal und Frequenzgang (englisch)', url: 'https://patents.google.com/patent/US5953408A/en' },
      { titel: 'teltarif.de: GSM-Steuercodes, darunter *#06#', url: 'https://www.teltarif.de/mobilfunk/gsm-steuercodes.html' }
    ],
    mini: MINI,
    probe(k, t) {                                                            // erst das Radio, dann das Handy
      const s = signalisierung(1.96, 1), p = pult(k); spiele(k, stoerung(k.ctx, s.stoesse, s.dauer), t, p.stoer, 0.34);
      melodie(k, t + 2, SMSTON, 150, 0.09); spiele(k, brummen(k.ctx, 0.6), t + 2.02, p.tisch, 0.3); return 3;
    },
    aufbau
  });
})();
