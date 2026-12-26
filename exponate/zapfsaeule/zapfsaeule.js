/* Zapfsäule mit mechanischem Preisrechenwerk: Rollen für Mark und Liter, Kurbel zum Nullstellen, Zapfpistole. */
(() => {
  'use strict';
  const X = 'zapfsaeule', PI2 = Math.PI * 2;
  const zufall = (a, b) => a + Math.random() * (b - a), klemme = (x, a, b) => Math.max(a, Math.min(b, x)), misch = (a, b, u) => a + (b - a) * u;
  const sanft = u => u * u * (3 - 2 * u);

  /* Normalbenzin im Jahresdurchschnitt, Pfennig je Liter (ADAC), 1950 bis 1980 */
  const VON = 1950, PREISE = [56.3, 64.5, 65.8, 65.2, 64.0, 63.3, 64.1, 65.3, 62.2, 62.1, 59.8, 58.0, 57.6, 57.4, 57.3, 57.3, 54.4, 59.2, 62.5, 58.2, 56.8, 59.3, 62.3, 69.4, 83.3, 83.1, 89.3, 86.7, 89.3, 97.8, 114.8];
  const BIS = VON + PREISE.length - 1, preisIm = j => PREISE[j - VON];
  const HALB = j => preisIm(j) > 99.9;                                  // drei Stellen: Bei 99,9 Pfennig ist das Rechenwerk am Ende
  const rechnet = j => HALB(j) ? preisIm(j) / 2 : preisIm(j);
  const AUTOMATIK = 1966;                                               // Zulassung des ersten selbsttätig schließenden Zapfventils
  const VOLLGAS = 1.0, KENN = 1.7;                                      // Liter je Sekunde bei ganz gezogenem Griff, Kennlinie des Ventils
  const TANK = 42;
  const komma = (x, n = 2) => x.toFixed(n).replace('.', ',');

  /* Stellung der Rollen: Die kleinste läuft durch, jede andere rückt auf deren letzter Ziffer um eins weiter. */
  function rollen(x, n) {
    const r = [x % 10]; let bruch = klemme(r[0] - 9, 0, 1);
    for (let i = 1; i < n; i++) { const g = Math.floor(x / 10 ** i + 1e-9) % 10; r[i] = g + bruch; bruch = g === 9 ? bruch : 0; }
    return r;
  }

  /* ---------- Klang ---------- */
  const lager = new WeakMap(), pulte = new WeakMap();
  const merk = (ctx, name, fn) => { const l = lager.get(ctx) || lager.set(ctx, {}).get(ctx); return l[name] || (l[name] = fn()); };
  function puffer(ctx, sek, fn, norm = 1) {
    const sr = ctx.sampleRate, n = Math.ceil(sek * sr), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0); fn(d, sr, n);
    if (norm) { let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(d[i])); for (let i = 0; i < n; i++) d[i] *= norm / (m || 1); }
    return b;
  }
  /* Schlag auf einen Körper: Moden [Hz, Pegel, Abklingzeit] und Rauschanteile [Pegel, Dauer, Tiefpass Hz, Hochpass Hz, Beginn]. Je sechs Fassungen. */
  function schlag(ctx, name, sek, moden, rausch, streuung = 0.03) {
    return merk(ctx, name, () => Array.from({ length: 6 }, () => puffer(ctx, sek, (d, sr, n) => {
      for (const [f, a, ab, t0 = 0] of moden) {
        const w = PI2 * f * (1 + zufall(-streuung, streuung)) / sr, ph = zufall(0, 0.6), q = Math.exp(-6.9 / (ab * sr)), s = Math.floor(t0 * sr); let h = a * zufall(0.8, 1.15);
        for (let i = s; i < n; i++) { d[i] += h * Math.sin(w * (i - s) + ph) * Math.min(1, (i - s) / (0.0005 * sr)); h *= q; }
      }
      for (const [a, dauer, tp, hp, t0 = 0] of rausch) {
        const kt = 1 - Math.exp(-PI2 * tp / sr), kh = 1 - Math.exp(-PI2 * hp / sr), q = Math.exp(-6.9 / (dauer * sr)), s = Math.floor(t0 * sr); let x = 0, x2 = 0, y = 0, h = a;
        for (let i = s; i < n; i++) { x += kt * (Math.random() * 2 - 1 - x); x2 += kt * (x - x2); y += kh * (x2 - y); d[i] += h * (x2 - y) * Math.min(1, (i - s) / (0.0004 * sr)); h *= q; }
      }
      const aus = Math.floor(0.004 * sr); for (let i = 0; i < aus; i++) d[n - 1 - i] *= i / aus;
    })));
  }
  const KLANG = {
    ziffer: c => schlag(c, 'ziffer', 0.022, [[2350, 0.5, 0.008], [3480, 0.3, 0.006], [1180, 0.35, 0.01]], [[1, 0.005, 5200, 900]], 0.05),
    ueber: c => schlag(c, 'ueber', 0.075, [[1420, 0.6, 0.03], [2260, 0.42, 0.022], [3350, 0.2, 0.014], [640, 0.55, 0.04], [310, 0.4, 0.045]], [[1.1, 0.008, 6200, 700]]),
    liter: c => schlag(c, 'liter', 0.085, [[1130, 0.6, 0.036], [1870, 0.4, 0.024], [2900, 0.16, 0.014], [520, 0.6, 0.045], [262, 0.45, 0.05]], [[1, 0.009, 5000, 500]]),
    schalter: c => schlag(c, 'schalter', 0.13, [[880, 0.5, 0.04], [1730, 0.4, 0.028], [2710, 0.2, 0.02], [235, 0.7, 0.07], [120, 0.5, 0.09]], [[1.2, 0.01, 6000, 700], [0.5, 0.012, 4000, 500, 0.022]]),
    ventil: c => schlag(c, 'ventil', 0.12, [[1180, 0.5, 0.03], [2080, 0.45, 0.026], [3150, 0.24, 0.018], [410, 0.4, 0.05]], [[1, 0.008, 7000, 900]]),
    klack: c => schlag(c, 'klack', 0.24, [[1320, 0.8, 0.07], [2190, 0.62, 0.05], [3260, 0.32, 0.03], [560, 0.5, 0.09], [190, 0.8, 0.12], [96, 0.6, 0.16]], [[1.5, 0.012, 7500, 900], [0.6, 0.014, 5000, 700, 0.028]]),
    stutzen: c => schlag(c, 'stutzen', 0.34, [[640, 0.45, 0.1], [1085, 0.4, 0.075], [1790, 0.28, 0.05], [2640, 0.14, 0.03], [172, 0.6, 0.2], [108, 0.4, 0.26]], [[0.9, 0.012, 5200, 600], [0.5, 0.01, 4500, 600, 0.055], [0.3, 0.012, 4000, 600, 0.09]]),
    blech: c => schlag(c, 'blech', 0.6, [[118, 0.9, 0.3], [187, 0.75, 0.26], [263, 0.55, 0.22], [391, 0.42, 0.17], [574, 0.36, 0.13], [842, 0.26, 0.1], [1290, 0.2, 0.06], [2050, 0.12, 0.035]], [[1.4, 0.016, 5000, 350], [0.7, 0.016, 4200, 350, 0.047], [0.35, 0.014, 3800, 350, 0.082]]),
    riegel: c => schlag(c, 'riegel', 0.16, [[720, 0.6, 0.05], [1510, 0.4, 0.034], [2380, 0.2, 0.02], [290, 0.6, 0.07], [146, 0.5, 0.09]], [[1.1, 0.01, 5200, 500]]),
    tafel: c => schlag(c, 'tafel', 0.09, [[930, 0.5, 0.028], [1660, 0.36, 0.02], [420, 0.5, 0.04]], [[1, 0.009, 4600, 500]]),
    stoss: c => schlag(c, 'stoss', 0.34, [[62, 1, 0.24], [94, 0.6, 0.2], [148, 0.3, 0.12]], [[0.4, 0.05, 420, 40]]),
    tropfen: c => schlag(c, 'tropfen', 0.06, [[1150, 0.4, 0.02], [620, 0.5, 0.025]], [[0.7, 0.007, 3600, 500]], 0.2),
    muenze: c => schlag(c, 'muenze', 0.4, [[2870, 0.5, 0.16], [4310, 0.3, 0.12], [1930, 0.2, 0.07]], [[0.4, 0.004, 6000, 1500]], 0.09)
  };
  /* Zwei Wege nach draußen: Das Zählwerk sitzt hinter Glas im Blechkasten, Pistole und Tank sind im Freien. */
  function pult(k) {
    const bus = k.aus; let p = pulte.get(bus); if (p) return p;
    const c = k.ctx, f = (typ, hz, q, g = 0) => { const x = c.createBiquadFilter(); x.type = typ; x.frequency.value = hz; x.Q.value = q; x.gain.value = g; return x; };
    const kiste = k.hall('gehaeuse', 0.34), platz = k.hall('zimmer', 0.09);
    const werk = f('peaking', 1500, 0.9, 3), glas = f('lowpass', 5600, 0.6); werk.connect(glas); glas.connect(bus); glas.connect(kiste); glas.connect(platz);
    const frei = f('lowpass', 7200, 0.5); frei.connect(bus); frei.connect(platz);
    p = { werk, frei, kiste }; pulte.set(bus, p); return p;
  }
  function spiele(k, name, t, pegel, ziel, tempo = 1) {
    const l = KLANG[name](k.ctx), q = k.ctx.createBufferSource(), g = k.ctx.createGain();
    q.buffer = l[Math.floor(Math.random() * l.length)]; q.playbackRate.value = tempo * zufall(0.975, 1.025); g.gain.value = pegel * zufall(0.86, 1.1);
    q.connect(g).connect(ziel); k.merke(q).start(Math.max(0, t)); return q;
  }

  /* Übertrag: Der Zahn der kleinen Rolle schlägt gegen ein stehendes Ritzel. Rücken mehrere Rollen zugleich, folgen die Schläge dicht aufeinander. */
  function pfennig(k, t, n, schnell) {
    const w = pult(k).werk;
    spiele(k, 'ziffer', t + zufall(0, schnell ? 0.0022 : 0), misch(0.17, 0.11, schnell), w, misch(0.95, 1.08, schnell));
    if (n % 10 === 0) spiele(k, 'ueber', t, misch(0.28, 0.38, schnell), w);
    if (n % 100 === 0) { spiele(k, 'ueber', t + 0.006, 0.42, w, 0.84); spiele(k, 'riegel', t + 0.004, 0.13, w); }
    if (n % 1000 === 0) { spiele(k, 'ueber', t + 0.013, 0.36, w, 0.7); spiele(k, 'riegel', t + 0.014, 0.18, w, 0.85); }
  }
  function zehntel(k, t, n) {
    const w = pult(k).werk;
    if (n % 10 === 0) spiele(k, 'liter', t, 0.34, w);
    if (n % 100 === 0) spiele(k, 'liter', t + 0.007, 0.36, w, 0.82);
  }

  /* Dauerklänge. Motor vierpolig am 50-Hz-Netz: 100 Hz Brummen. Pumpe 750 Umdrehungen je Minute, zehn Flügel (geschätzt): 125 Hz. */
  const brumm = c => merk(c, 'brumm', () => puffer(c, 1, (d, sr, n) => {
    const t = [[50, 0.12], [100, 1], [200, 0.34], [300, 0.2], [400, 0.07], [500, 0.05], [600, 0.06]].map(x => [...x, zufall(0, PI2)]);
    for (let i = 0; i < n; i++) for (const [f, a, p] of t) d[i] += a * Math.sin(PI2 * f * i / sr + p);
  }));
  const pumpe = c => merk(c, 'pumpe', () => puffer(c, 2, (d, sr, n) => {
    const h = [1, 0.62, 0.5, 0.3, 0.26, 0.16, 0.14, 0.09, 0.07, 0.05].map(a => [a, zufall(0, PI2)]), fl = Array.from({ length: 10 }, () => zufall(0.75, 1.2)); let r = 0, r2 = 0;
    for (let i = 0; i < n; i++) {
      const s = i / sr, welle = s * 12.5, fluegel = welle * 10, v = fl[Math.floor(fluegel) % 10], ph = fluegel % 1; let x = 0;
      h.forEach(([a, p], j) => { x += a * Math.sin(PI2 * 125 * (j + 1) * s + p); });
      r += 0.16 * (Math.random() * 2 - 1 - r); r2 += 0.03 * (r - r2);                                                    // jeder Flügel schabt kurz an der Wand
      d[i] = x * 0.42 * v * (1 + 0.2 * Math.sin(PI2 * welle)) + (r - r2) * 3.4 * Math.pow(1 - ph, 3) * v + 0.5 * Math.sin(PI2 * 24 * s) + 0.16 * Math.sin(PI2 * 48 * s + 1);
    }
    const b = Math.floor(0.012 * sr); for (let i = 0; i < b; i++) d[n - b + i] = misch(d[n - b + i], d[i], i / b * 0.5);
  }));
  const wagenlauf = c => merk(c, 'wagen', () => puffer(c, 1, (d, sr, n) => {                                              // Leerlauf, 30 Zündungen je Sekunde
    let tief = 0, y = 0; const st = Array.from({ length: 30 }, () => zufall(0.65, 1.15));
    for (let i = 0; i < n; i++) { const z = i / sr * 30, ph = z % 1, a = st[Math.floor(z) % 30]; const e = Math.exp(-ph * 7); tief += 0.06 * ((Math.random() * 2 - 1) - tief); y += 0.12 * (a * e * (Math.sin(PI2 * 82 * ph / 30) + tief * 2.4) - y); d[i] = y; }
  }));

  function motorAn(k, t, sofort) {
    const c = k.ctx, p = pult(k), an = sofort ? 0.04 : 0.42;
    const g = (v, ziel) => { const x = c.createGain(); x.gain.value = v; x.connect(ziel); return x; };
    const f = (typ, hz, q) => { const x = c.createBiquadFilter(); x.type = typ; x.frequency.value = hz; x.Q.value = q; return x; };
    const alles = g(1.25, p.werk);
    const schleife = b => { const q = c.createBufferSource(); q.buffer = b; q.loop = true; k.merke(q); return q; };
    const b = schleife(brumm(c)), bg = g(0, alles); b.connect(bg);
    bg.gain.setValueAtTime(0, t); bg.gain.linearRampToValueAtTime(sofort ? 0.045 : 0.1, t + 0.02); bg.gain.exponentialRampToValueAtTime(0.045, t + an + 0.05);
    const u = schleife(pumpe(c)), uf = f('lowpass', 900, 0.7), ug = g(0, alles); u.connect(uf).connect(ug);
    u.playbackRate.setValueAtTime(sofort ? 0.9 : 0.12, t); u.playbackRate.setTargetAtTime(0.985, t, an / 3.2);
    ug.gain.setValueAtTime(0, t); ug.gain.linearRampToValueAtTime(0.1, t + an * 0.7);
    /* Überströmventil: Solange die Pistole zu ist, läuft das Benzin im Kreis. */
    const um = k.rauschen('rosa'), umf = f('bandpass', 1250, 1.1), umg = g(0, alles); um.connect(umf).connect(umg); umg.gain.setValueAtTime(0, t); umg.gain.linearRampToValueAtTime(0.035, t + an);
    /* Schlauch und Strahl */
    const s = k.rauschen('rosa'), sf = f('bandpass', 760, 0.55), sg = g(0, p.frei); s.connect(sf).connect(sg);
    const r = k.rauschen('weiss'), r1 = f('bandpass', 150, 9), r2 = f('bandpass', 450, 8), rg = g(0, p.frei), r2g = g(0.45, rg); r.connect(r1).connect(rg); r.connect(r2).connect(r2g);
    for (const q of [b, u, um, s, r]) q.start(t, q === b || q === u ? 0 : zufall(0, 3));
    let naechste = t;
    return {
      stelle(z, q, voll) {                                                          // q = Durchfluss 0…1, voll = Füllstand 0…1
        const e = 0.03, lauf = q > 0.002 ? 1 : 0;
        u.playbackRate.setTargetAtTime(misch(0.985, 1.012, q), z, 0.08); ug.gain.setTargetAtTime(misch(0.1, 0.085, q), z, 0.06); uf.frequency.setTargetAtTime(misch(900, 1500, q), z, 0.08);
        umg.gain.setTargetAtTime(0.035 * (1 - 0.85 * q), z, 0.05);
        sg.gain.setTargetAtTime(lauf * (0.018 + 0.17 * Math.pow(q, 1.2)), z, e); sf.frequency.setTargetAtTime(misch(520, 1050, q), z, 0.06);
        const luft = 0.55 * (1 - klemme(voll, 0, 1)) + 0.075, ton = 343 / (4 * luft);          // Luftsäule über dem Benzin: Sie wird kürzer, der Ton steigt
        r1.frequency.setTargetAtTime(ton, z, 0.08); r2.frequency.setTargetAtTime(ton * 2.9, z, 0.08);
        rg.gain.setTargetAtTime(lauf * (0.05 + 0.6 * Math.pow(q, 0.8)) * misch(1, 0.72, klemme(voll, 0, 1)), z, e);
      },
      gluck(von, bis, q, voll) {                                                    // Luftblasen im Stutzen, je mehr Durchfluss, desto dichter
        if (q < 0.03) { naechste = Math.max(naechste, bis); return; }
        while (naechste < bis) {
          if (naechste >= von) { const f0 = misch(260, 420, klemme(voll, 0, 1)) * (1 + Math.max(0, voll - 0.75) * 4) * zufall(0.75, 1.5); k.ton({ t: naechste, freq: f0, bis: f0 * zufall(1.25, 1.7), dauer: zufall(0.03, 0.07), pegel: 0.05 * Math.sqrt(q) * zufall(0.4, 1.2), an: 0.006, ab: 0.025, ziel: p.frei }); }
          naechste = Math.max(naechste, von - 0.01) + zufall(0.35, 1.7) * misch(0.2, 0.055, q);
        }
      },
      aus(z) {
        for (const x of [bg, ug, umg]) { x.gain.cancelScheduledValues(z); x.gain.setTargetAtTime(0, z + (x === bg ? 0 : 0.08), x === bg ? 0.012 : 0.2); }
        for (const x of [sg, rg]) { x.gain.cancelScheduledValues(z); x.gain.setTargetAtTime(0, z, 0.03); }
        u.playbackRate.cancelScheduledValues(z); u.playbackRate.setTargetAtTime(0.08, z, 0.33);
        for (const q of [b, u, um, s, r]) q.stop(z + 1.4);
      }
    };
  }
  const druckstoss = (k, t, q) => { spiele(k, 'stoss', t, 0.55 * q, pult(k).frei); spiele(k, 'ventil', t, 0.12 + 0.2 * q, pult(k).frei, 0.94); };

  /* Regalprobe: Motor läuft, Griff auf, die Rollen nehmen Fahrt auf, werden wieder langsam, Klack. */
  function probe(k, t) {
    const m = motorAn(k, t, true), T0 = 0.18, ENDE = 2.42, preis = 63.3;
    const q = s => s < T0 || s > ENDE ? 0 : Math.min(1, (s - T0) / 0.36) ** 1.5 * (s < 1.55 ? 1 : Math.max(0.3, 1 - (s - 1.55) / 0.42) ** 1.6);
    spiele(k, 'ventil', t + T0 - 0.02, 0.3, pult(k).frei);
    let pf = 1962.4, l = 30.96; const dt = 0.002;
    for (let s = T0; s < ENDE; s += dt) {
      const dl = q(s) * VOLLGAS * dt, a = pf, b = l; pf += dl * preis; l += dl;
      if (Math.floor(pf) > Math.floor(a)) pfennig(k, t + s, Math.floor(pf), klemme(q(s) * 1.4, 0, 1));
      if (Math.floor(l * 10) > Math.floor(b * 10)) zehntel(k, t + s, Math.floor(l * 10));
    }
    for (let s = 0; s < ENDE; s += 0.05) { m.stelle(t + s, q(s), 0.72 + s * 0.1); m.gluck(t + s, t + s + 0.05, q(s), 0.7); }
    spiele(k, 'klack', t + ENDE, 0.52, pult(k).frei); druckstoss(k, t + ENDE + 0.004, 0.4); m.aus(t + ENDE + 0.02); m.stelle = null;
    return 3;
  }

  /* ---------- Zeichnung ---------- */
  const BREIT = { schmal: false, vb: [0, 0, 740, 590], wdx: 0, schnitt: 737 }, SCHMAL = { schmal: true, vb: [138, 62, 446, 528], wdx: -50, schnitt: 584 };
  const HAKEN = { x: 459, y: 284, w: -90 }, KURBEL = { x: 214, y: 379 }, AUSLASS = { x: 442, y: 127 }, SPITZE = [112, 22];
  const DM = { y: 104, h: 62, p: 54, fs: 46 }, LIT = { y: 178, h: 54, p: 48, fs: 40 }, SPALTE = [166, 213, 270, 317], RB = 44;
  const stutzen = L => ({ x: 590 + L.wdx, y: 378 });
  const imTank = L => { const w = 12, a = w * Math.PI / 180, s = stutzen(L); return { x: s.x + 9 - (SPITZE[0] * Math.cos(a) - SPITZE[1] * Math.sin(a)), y: s.y + 7 - (SPITZE[0] * Math.sin(a) + SPITZE[1] * Math.cos(a)), w }; };
  const LACKE = [['#efe3c4', '#d4c59f', '#fbf5e3'], ['#4c8a6c', '#397055', '#76ad90'], ['#8b3048', '#6d2136', '#ae566c'], ['#f1c45a', '#d3a238', '#fadf9b'], ['#a9b4ba', '#8a969d', '#cbd4d8']];

  const ziffern = (b, h, p, fs) => Array.from({ length: 12 }, (_, i) => `<text x="${b / 2}" y="${(i - 1) * p + h / 2 + fs * 0.355}" font-size="${fs}">${(i + 9) % 10}</text>`).join('');
  const rolle = (x, y, b, h, p, fs, name, schlieren = 0, farbe = '#f3ebd6') => `<svg class="rolle" x="${x}" y="${y}" width="${b}" height="${h}" data-r="${name}"><rect width="${b}" height="${h}" fill="${farbe}"/>
    ${`<g class="band">${ziffern(b, h, p, fs)}</g>`.repeat(1 + schlieren)}
    <path d="M0 0h${b}v${h * 0.12}H0zM0 ${h * 0.88}h${b}V${h}H0z" fill="#1d1712" opacity=".4"/><path d="M0 ${h * 0.12}h${b}v${h * 0.1}H0zM0 ${h * 0.78}h${b}v${h * 0.1}H0z" fill="#1d1712" opacity=".13"/><path d="M${b - 2.5} 0h2.5v${h}h-2.5z" fill="#1d1712" opacity=".2"/></svg>`;
  const schraube = (x, y, r = 3.6, w = 30) => `<g transform="translate(${x} ${y}) rotate(${w})"><circle r="${r}" fill="#8f979e"/><circle cx="-.5" cy="-.6" r="${r - 1}" fill="#c3cad0"/><path d="M${-r + 1} -.6h${2 * r - 2}v1.3h${-2 * r + 2}z" fill="#5d646b"/></g>`;

  /* Die Pistole zeigt im eigenen Maß nach rechts, Nullpunkt in der Griffmitte. */
  const PISTOLE = `
    <path d="M46 -9 H72 Q100 -9 113 10 L121 24 L107 31 L98 16 Q89 6 70 6 H46Z" fill="#c4cbd1"/><path d="M46 1 H72 Q91 2 101 14 L109 30 L107 31 L98 16 Q89 6 70 6 H46Z" fill="#8b939a"/><path d="M46 -9 H72 Q100 -9 113 10 L111 11 Q98 -6 72 -6 H46Z" fill="#eef2f4"/>
    <path d="M58 -10.500h4v18h-4zM65 -10.500h4v18h-4zM72 -10.300h4v18h-4z" fill="#737b82"/>
    <path d="M-66 9 L-58 44 Q-56 52 -46 52 H18 Q31 52 34 40 L38 20" fill="none" stroke="#6f777e" stroke-width="7" stroke-linejoin="round"/><path d="M-68 9 L-60 43 Q-57.500 50 -46 50 H18" fill="none" stroke="#a9b1b8" stroke-width="2.500"/>
    <g class="hebel"><path d="M31 11 Q20 24 2 25 L-44 27 Q-54 27 -54 33 Q-53 38 -44 37 L6 35 Q30 32 41 18Z" fill="#33302f"/><path d="M29 13 Q19 24 2 25 L-44 27 Q-52 27.500 -53.500 32 Q-50 29.500 -44 29.500 L3 27.800 Q22 26 32 15Z" fill="#6b6765"/></g>
    <path d="M-80 -11 H-66 V11 H-80Q-84 11 -84 7 V-7 Q-84 -11 -80 -11Z" fill="#8b939a"/><path d="M-80 -11 H-66 V-7 H-84 Q-84 -11 -80 -11Z" fill="#dfe5e9"/>
    <path d="M-66 -14 H10 Q16 -24 30 -24 Q48 -24 52 -10 V8 Q50 21 34 22 H18 Q10 21 6 14 H-66Z" fill="#b3bac1"/><path d="M-66 7 H9 Q14 15 24 15 H34 Q47 14 52 3 V8 Q50 21 34 22 H18 Q10 21 6 14 H-66Z" fill="#838b92"/><path d="M-66 -14 H10 Q16 -24 30 -24 Q40 -24 46 -18 Q38 -21 30 -21 Q18 -21 12 -11 H-66Z" fill="#eef2f4"/>
    <path d="M-60 -16 H2 Q7 -16 7 -11 V9 Q7 15 2 15 H-60 Q-65 15 -65 9 V-11 Q-65 -16 -60 -16Z" fill="#2b2827"/><path d="M-65 6 H7 V9 Q7 15 2 15 H-60 Q-65 15 -65 9Z" fill="#191716"/><path d="M-60 -16 H2 Q5 -16 6.300 -13.500 H-64 Q-63 -16 -60 -16Z" fill="#5a5553"/>
    <path d="M-52 -9h4v18h-4zM-42 -9h4v18h-4zM-32 -9h4v18h-4zM-22 -9h4v18h-4zM-12 -9h4v18h-4z" fill="#100f0e"/>
    <path d="M22 -33 h16 l3 10 h-22z" fill="#8b939a"/><path d="M22 -33 h16 l.8 2.600 h-17.600z" fill="#eef2f4"/><circle cx="31" cy="-1" r="7.500" fill="#838b92"/><circle cx="30.300" cy="-1.800" r="5.600" fill="#d5dbdf"/>`;

  const UMRISS = 'M760 224 C668 222 596 260 552 350 C540 382 510 400 501 436 L494 470 V522 Q494 536 508 536 H760Z';
  function wagen(L) {
    const s = stutzen(BREIT), c = L.schnitt - L.wdx;
    return `<g class="wagenlage" transform="translate(${L.wdx} 0)"><g class="wagen"><g clip-path="url(#${X}-schnitt)">
      <path d="M500 590 H${c} V580 H508Z" fill="#000" opacity=".22"/>
      <circle cx="648" cy="520" r="82" fill="#1f1b19"/>
      <path class="l0" d="${UMRISS}"/>
      <g clip-path="url(#${X}-umriss)"><path class="l1" d="M494 500 H760 V540 H494Z"/><path class="l2" d="M760 224 C668 222 596 260 552 350 C540 382 510 400 501 436 L494 470 h3.500 L505 437 C514 403 543 385 555.500 351 C599 264 669 226 760 227.500Z"/>
        <path class="l1" d="M560 352 C566 362 584 356 604 348 L760 346 v3 L606 351 C586 361 566 366 560 352Z"/></g>
      <path d="M760 250 C694 249 642 270 611 326 Q606 337 616 337 H760Z" fill="#cdd4d9"/><path d="M760 255 C697 254 648 274 617 327 Q615 332 620 332 H760Z" fill="#2d3b45"/><path d="M700 258 L664 332 H640 L676 266Z" fill="#41525e"/><path d="M722 256 L686 332 H677 L713 257Z" fill="#41525e"/>
      <path class="l0" d="M546 536 C538 470 566 414 640 408 C702 404 738 432 760 470 V536 H732 A84 84 0 0 0 564 536Z"/><path class="l2" d="M546 536 C538 470 566 414 640 408 C702 404 738 432 760 470 V474 C738 436 702 408 640 411.500 C569 417.500 542 472 549.500 536Z"/><path class="l1" d="M564 536 A84 84 0 0 1 732 536 H724 A76 76 0 0 0 572 536Z"/>
      <circle cx="648" cy="520" r="67" fill="#2a2624"/><path d="M648 453 a67 67 0 0 1 0 134 a67 67 0 0 0 58 -67 a67 67 0 0 0 -58 -67Z" fill="#1a1716"/><circle cx="648" cy="520" r="50" fill="#f0eadb"/><circle cx="648" cy="520" r="39" fill="#c8332a"/><circle cx="648" cy="520" r="30" fill="#aab2b8"/><circle cx="646.500" cy="518.500" r="27" fill="#dfe5e8"/><path d="M628 507 a24 24 0 0 1 22 -11 a25 25 0 0 0 -22 11Z" fill="#fff"/>
      <path d="M516 414 q17 -7 17 11 v16 q0 13 -12 13 h-13 q-4 -26 8 -40Z" fill="#cdd4d9"/><path d="M518 419 q10 -4 10 7 v13 q0 9 -9 9 h-7 q-2 -18 6 -29Z" fill="#c22a20"/><path d="M518 419 q10 -4 10 7 v2 q-3 -6 -8 -5 q-7 4 -8 16 q0 -12 6 -20Z" fill="#ee6a5c"/>
      <path d="M484 488 q0 -9 9 -9 h72 q8 0 8 10 t-8 10 h-72 q-9 0 -9 -11Z" fill="#b4bcc3"/><path d="M484 488 q0 -9 9 -9 h72 q5 0 7 4 h-80 q-7 0 -8 6Z" fill="#f4f7f8"/><path d="M485 493 q2 6 8 6 h72 q6 0 7.500 -5 h-80Z" fill="#7d868d"/><rect x="514" y="470" width="13" height="37" rx="6" fill="#c9d0d6"/><rect x="522" y="472" width="5" height="33" rx="2.500" fill="#8b949b"/><rect x="514.800" y="473" width="3" height="28" rx="1.500" fill="#fff"/>
      <g class="deckel"><path class="l1" d="M607 362 l9 -3 l24 -14 q8 6 6 24 q-2 16 -11 21 l-24 -6z"/><path class="l0" d="M612 361 l26 -14 q6 7 4 22 q-2 14 -9 18 l-23 -7z"/><path class="l2" d="M612 361 l26 -14 q1.500 2 2.400 4 l-26 13z"/></g>
      <circle cx="${s.x}" cy="${s.y}" r="22" class="l1"/><circle cx="${s.x}" cy="${s.y}" r="19" fill="#aab2b8"/><path d="M${s.x - 19} ${s.y} a19 19 0 0 1 38 0 a19 16 0 0 0 -38 0Z" fill="#eef2f4"/><circle cx="${s.x}" cy="${s.y}" r="14.500" fill="#15110f"/>
      <path class="rinnsal" d="M${s.x} ${s.y + 17} C${s.x - 4} 412 566 432 556 470 C551 496 552 520 552 586" fill="none" stroke="#d8942a" stroke-width="7" stroke-linecap="round" pathLength="100" stroke-dasharray="100 200" stroke-dashoffset="100.500"/>
      <ellipse class="lache" cx="556" cy="585" rx="0" ry="0" fill="#d8942a"/>
      <g clip-path="url(#${X}-ganz)"><path d="M${c - 6} 200 h6 v400 h-6z" fill="#d3372b"/><path d="M${c - 6} 200 h1.500 v400 h-1.500z" fill="#f07a6c"/></g>
    </g></g></g>`;
  }

  function saeule(L) {
    const dunkel = '#a82a20', fs = L.schmal ? 16 : 14;
    return `
      <path d="M134 590 H478 L430 578 H134Z" fill="#000" opacity=".22"/>
      ${L.schmal ? '' : `<path d="M176 58h10v14h-10zM374 58h10v14h-10z" fill="#8b939a"/><rect x="160" y="14" width="240" height="48" rx="9" fill="#f7f1e2"/><path d="M391 14 q9 0 9 9 v30 q0 9 -9 9 h-222 q-7 0 -8.500 -6 h222 q8 0 8 -8z" fill="#dccfb0"/><path d="M160 23 q0 -9 9 -9 h222 q5 0 7.500 4 h-226 q-9 0 -9 8 v26 q-3.500 -3 -3.500 -7z" fill="#fff"/><text x="280" y="48" font-size="28" class="kopfschrift" text-anchor="middle" fill="#c22f24">NORMAL</text>`}
      <path d="M140 86 L154 68 H406 L420 86Z" fill="#e8695c"/><path d="M140 86 L154 68 H406 L407.500 70 H156 L144 86Z" fill="#f49b90"/>
      <path d="M140 94 Q140 82 152 82 H408 Q420 82 420 94 V566 H140Z" fill="#d3372b"/><path d="M406 82 h2 q12 0 12 12 V566 H406Z" fill="${dunkel}"/><path d="M140 94 Q140 82 152 82 H406 V85 H153 Q143 85 143 95 V566 H140Z" fill="#ee7568"/>
      <rect x="134" y="558" width="292" height="28" rx="3" fill="#2a2624"/><path d="M134 561 q0 -3 3 -3 h286 q3 0 3 3z" fill="#57504c"/><path d="M412 561 h14 v22 q0 3 -3 3 h-11z" fill="#171413"/>

      <rect x="150" y="92" width="250" height="194" rx="14" fill="#c4cbd1"/><path d="M400 106 V272 Q400 286 386 286 H164 Q155 286 151.500 279 H380 Q393 279 393 266 V96 Q400 99 400 106Z" fill="#8b939a"/><path d="M150 106 Q150 92 164 92 H386 Q393 92 397 97 H166 Q155 97 155 108 V276 Q150 275 150 270Z" fill="#f3f6f7"/>
      <rect x="158" y="99" width="234" height="180" rx="8" fill="#1d1816"/>
      ${SPALTE.map((x, i) => rolle(x, DM.y, RB, DM.h, DM.p, DM.fs, 'd' + (3 - i), i === 3 ? 4 : 0)).join('')}
      <text x="263.500" y="${DM.y + DM.h - 3}" class="weiss" font-size="40" text-anchor="middle">,</text><text x="365" y="${DM.y + 21}" class="weiss" font-size="${fs + 1}">DM</text>
      ${[0, 1, 2].map(i => rolle(SPALTE[i], LIT.y, RB, LIT.h, LIT.p, LIT.fs, 'l' + (2 - i), i === 2 ? 4 : 0)).join('')}
      <text x="263.500" y="${LIT.y + LIT.h - 3}" class="weiss" font-size="36" text-anchor="middle">,</text><text x="320" y="${LIT.y + LIT.h - 6}" class="weiss" font-size="${fs + 1}">LITER</text>
      <text x="170" y="263" class="weiss einheit" font-size="${fs}">1 LITER</text>
      ${[0, 1, 2].map(i => rolle([246, 272, 304][i], 243, 24, 28, 28, 22, 'p' + (2 - i), 0, '#f7d774')).join('')}
      <text x="300" y="268" class="weiss" font-size="22" text-anchor="middle">,</text><text x="334" y="263" class="weiss" font-size="${fs}">PF</text>
      <path d="M176 99 H232 L196 279 H158 V189Z" fill="#fff" opacity=".07"/><path d="M250 99 H264 L228 279 H214Z" fill="#fff" opacity=".07"/>

      <path d="M140 298 H420 V306 H140Z" fill="#c4cbd1"/><path d="M140 298 H420 V300.500 H140Z" fill="#f3f6f7"/><path d="M406 298 H420 V306 H406Z" fill="#8b939a"/>
      <text x="${KURBEL.x}" y="${L.schmal ? 325 : 324}" class="weiss eng" font-size="${fs}" text-anchor="middle">NULLSTELLEN</text>
      <circle cx="${KURBEL.x + 2}" cy="${KURBEL.y + 3}" r="46" fill="#8f2219"/><circle cx="${KURBEL.x}" cy="${KURBEL.y}" r="46" fill="#c4cbd1"/><path d="M${KURBEL.x - 46} ${KURBEL.y} a46 46 0 0 1 92 0 a46 43 0 0 0 -92 0Z" fill="#f3f6f7"/><circle cx="${KURBEL.x}" cy="${KURBEL.y}" r="40" fill="#3a3533"/><path d="M${KURBEL.x - 40} ${KURBEL.y} a40 40 0 0 1 80 0 a40 36 0 0 0 -80 0Z" fill="#231f1e"/>
      <path d="M${KURBEL.x - 20.5} ${KURBEL.y - 20.5} A29 29 0 0 1 ${KURBEL.x + 22} ${KURBEL.y - 19}" fill="none" stroke="#f3ebd6" stroke-width="3.500"/><path d="M${KURBEL.x + 29} ${KURBEL.y - 9.500} l-13.500 -5 l9.500 -10.500z" fill="#f3ebd6"/>
      <circle cx="${345 + 2}" cy="${KURBEL.y + 3}" r="35" fill="#8f2219"/><circle cx="345" cy="${KURBEL.y}" r="35" fill="#c4cbd1"/><path d="M310 ${KURBEL.y} a35 35 0 0 1 70 0 a35 32 0 0 0 -70 0Z" fill="#f3f6f7"/><circle cx="345" cy="${KURBEL.y}" r="28" fill="#7b4a10"/>
      <g clip-path="url(#${X}-schau)"><path class="sprit" d="M315 ${KURBEL.y - 30} h60 v60 h-60z" fill="#e0a033"/><path d="M315 ${KURBEL.y + 12} h60 v20 h-60z" fill="#c07f1c"/><g class="blasen"></g><g class="rad"><path d="M-3.200 -23 h6.400 v46 h-6.400z M-23 -3.200 h46 v6.400 h-46z" fill="#5d3a12"/><circle r="6.500" fill="#d9dfe3"/></g><path d="M322 ${KURBEL.y - 8} a24 24 0 0 1 19 -17 l3 5 a19 19 0 0 0 -16 14z" fill="#fff" opacity=".6"/></g>
      ${schraube(154, 316)}${schraube(394, 316, 3.6, 70)}${schraube(154, 438, 3.6, 110)}${schraube(394, 438, 3.6, 10)}

      <path d="M156 452 H404 V548 H156Z" fill="#f3ebd6"/><path d="M394 452 H404 V548 H156 V541 H394Z" fill="#d6c8a6"/><path d="M156 452 H404 V454.500 H158.500 V548 H156Z" fill="#fffaf0"/>
      ${[0, 1, 2, 3, 4].map(i => `<path d="M176 ${470 + i * 13} h70 q3 0 3 3 t-3 3 h-70 q-3 0 -3 -3 t3 -3z" fill="#4a423c"/><path d="M175 ${476 + i * 13} h72 v1.500 h-72z" fill="#fffaf0"/>`).join('')}
      <circle cx="372" cy="500" r="9" fill="#8b939a"/><circle cx="371" cy="499" r="7.500" fill="#dfe5e9"/><path d="M370 494h2.500v10h-2.500z" fill="#4a423c"/>
      <g class="doppelt" transform="rotate(-3 280 500)"><path d="M182 462 h200 v72 h-200z" fill="#000" opacity=".2" transform="translate(4 5)"/><path d="M182 462 h200 v72 h-200z" fill="#e5cd9c"/><path d="M182 462 h200 v2.500 h-197.500 v69.500 h-2.500z" fill="#f5e4bf"/><text x="281" y="490" font-size="18" text-anchor="middle" fill="#2a211a">Zu zahlen:</text><text x="281" y="519" font-size="26" text-anchor="middle" fill="#b3261c" class="dick">das Doppelte</text></g>

      <path d="M420 115 h8 v3 h18 v18 h-18 v3 h-8z" fill="#c4cbd1"/><path d="M420 115 h8 v3 h18 v3 h-26z" fill="#f3f6f7"/><path d="M420 132 h26 v4 h-18 v3 h-8z" fill="#8b939a"/>
      <path d="M420 176 h26 v34 h-26z" fill="${dunkel}"/>
      <g class="taster"><path d="M420 262 h20 q5 0 5 4.500 t-5 4.500 h-20z" fill="#dfe5e9"/><path d="M420 267 h24.500 q-1 4 -4.500 4 h-20z" fill="#8b939a"/></g>`;
  }
  const HAUBE = `<path d="M434 166 q0 -10 10 -10 h52 q10 0 10 10 v40 h-72z" fill="#d3372b"/><path d="M494 156 h2 q10 0 10 10 v40 h-12z" fill="#a82a20"/><path d="M434 166 q0 -10 10 -10 h50 v3 h-49 q-8 0 -8 8 v39 h-3z" fill="#ee7568"/><path d="M434 199 h72 v7 h-72z" fill="#8f2219"/>`;
  const TAFEL = `
    <path d="M40 590 H128 L96 580 H40Z" fill="#000" opacity=".22"/><path d="M57 320 h12 v264 h-12z" fill="#c9d0d6"/><path d="M64 320 h5 v264 h-5z" fill="#8b949b"/><path d="M57 320 h2 v264 h-2z" fill="#f4f7f8"/><path d="M34 574 h58 l5 12 h-68z" fill="#8f8a83"/><path d="M34 574 h58 l1.200 3 h-60.400z" fill="#b9b3a9"/>
    <rect x="2" y="112" width="122" height="122" rx="6" fill="#f7f1e2"/><path d="M118 112 q6 0 6 6 v110 q0 6 -6 6 h-110 q-4 0 -5.500 -3.500 h110 q5 0 5 -5z" fill="#d6c8a6"/><path d="M2 118 q0 -6 6 -6 h110 q4 0 5.500 3.500 v25 h-121.500z" fill="#c22f24"/><path d="M2 118 q0 -6 6 -6 h110 q3 0 4.500 2.500 h-115 q-3 0 -3 4 v22 h-2.500z" fill="#ee7568"/>
    <text x="62.500" y="133" font-size="15" text-anchor="middle" class="weiss">BENZIN</text>
    ${[8, 41, 83].map((x, i) => `<g class="platte"><rect x="${x}" y="150" width="31" height="48" rx="2.500" fill="#2a2624"/><path d="M${x} 152.500 q0 -2.500 2.500 -2.500 h26 q2.500 0 2.500 2.500z" fill="#5d5651"/><text x="${x + 15.500}" y="187" font-size="36" text-anchor="middle" fill="#f7f1e2" data-t="${i}"></text></g>`).join('')}
    <path d="M75 189.500 h5.500 v5 q-.5 5 -4.500 7 l-1 -1.800 q2 -1.500 2.200 -4.200 h-2.200z" fill="#2a2624"/><text x="62.500" y="221" font-size="14" text-anchor="middle" fill="#2a2624" class="fein">Pf je Liter</text>
    <rect x="2" y="242" width="122" height="98" rx="6" fill="#2a2624"/><path d="M2 248 q0 -6 6 -6 h110 q4 0 5.500 3 h-114 q-5 0 -5 5 v86 q-2.500 -1.500 -2.500 -5z" fill="#5d5651"/><text x="63" y="276" font-size="30" text-anchor="middle" fill="#f7d774" class="jahrzahl dick"></text>`;

  function geraet(L) {
    const [x, y, b, h] = L.vb, c = L.schnitt - L.wdx, s = stutzen(L);
    return `<svg viewBox="${x} ${y} ${b} ${h}" role="group" aria-label="Zapfsäule">
      <defs><clipPath id="${X}-schnitt"><path d="M470 200H${c}V600H470Z"/></clipPath><clipPath id="${X}-umriss"><path d="${UMRISS}"/></clipPath><clipPath id="${X}-ganz"><path d="${UMRISS}"/><circle cx="648" cy="520" r="67"/></clipPath><clipPath id="${X}-schau"><circle cx="345" cy="${KURBEL.y}" r="28"/></clipPath></defs>
      ${wagen(L)}${L.schmal ? '' : TAFEL}${saeule(L)}
      <g class="kurbel" tabindex="0" role="button" aria-label="Kurbel: Zählwerk nullstellen und Motor einschalten"><circle cx="${KURBEL.x}" cy="${KURBEL.y}" r="50" fill="transparent"/><g class="arm" transform="translate(${KURBEL.x} ${KURBEL.y})"><path d="M-7 0 h14 l-1.500 34 h-11z" fill="#aab2b8"/><path d="M2.500 0 h4.500 l-1.500 34 h-3z" fill="#7d868d"/><circle r="13" fill="#8b939a"/><circle cx="-1" cy="-1.200" r="11" fill="#dfe5e9"/><circle r="3.500" fill="#5d646b"/><circle cx="1.500" cy="36" r="14" fill="#120f0e"/><circle cy="34" r="13.500" fill="#2b2827"/><path d="M-10 29 a11 11 0 0 1 9 -7.500 a12 12 0 0 0 -6 10z" fill="#7a7472"/></g></g>
      <g class="halter" tabindex="-1" role="button" aria-label="Zapfpistole einhängen"><path d="M416 146 h104 v224 h-104z" fill="transparent"/></g>
      <g class="schlauch"><path class="s0" fill="none" stroke="#1c1918" stroke-width="13" stroke-linecap="round"/><path class="s1" fill="none" stroke="#5b5452" stroke-width="2.600" stroke-linecap="round" transform="translate(-2.500 -2.500)"/></g>
      <g class="pistole" tabindex="0"><path class="griff" d="M-92 -34 H16 V62 H-92Z" fill="transparent"/><path class="kopf" d="M16 -42 H126 V44 H60 L40 62 H16Z" fill="transparent"/><g class="bild">${PISTOLE}</g></g>
      <g class="rand"><path d="M${s.x - 12} ${s.y + 9} A15.500 15.500 0 0 0 ${s.x + 15} ${s.y - 2} L${s.x + 19} ${s.y} A19 19 0 0 1 ${s.x - 15} ${s.y + 12}Z" fill="#aab2b8"/></g>
      ${HAUBE}<g class="nass"></g></svg>`;
  }

  const MINI = `<svg viewBox="0 0 240 200" aria-hidden="true"><path d="M28 200 H216 L196 194 H28Z" fill="#000" opacity=".2"/>
    <path d="M150 34 h8 q8 0 8 8 v2" fill="none" stroke="#aab2b8" stroke-width="9"/><path d="M166 42 C222 60 222 214 188 188 C176 178 184 160 184 140" fill="none" stroke="#231f1e" stroke-width="9" stroke-linecap="round"/><path d="M168 45 C214 66 214 196 190 184" fill="none" stroke="#5b5452" stroke-width="2"/>
    <path d="M50 4 h84 q5 0 5 5 v11 q0 5 -5 5 h-84 q-5 0 -5 -5 v-11 q0 -5 5 -5z" fill="#fbf6e9"/><path d="M134 4 q5 0 5 5 v11 q0 5 -5 5 h-84 q-3 0 -4.500 -3 h83 q4 0 4 -4z" fill="#d6c8a6"/><path d="M58 10.500 h68 v8 h-68z" fill="#c22f24"/>
    <path d="M32 34 l6 -9 h108 l6 9z" fill="#f08a7e"/><path d="M32 38 q0 -6 6 -6 h108 q6 0 6 6 v156 h-120z" fill="#d3372b"/><path d="M144 32 h2 q6 0 6 6 v156 h-8z" fill="#a82a20"/><path d="M32 38 q0 -6 6 -6 h106 v2.500 h-105 q-4 0 -4 5 v154.500 h-3z" fill="#f49b90"/><path d="M28 188 h128 v12 h-128z" fill="#2a2624"/>
    <rect x="40" y="40" width="100" height="74" rx="6" fill="#dfe5e9"/><path d="M140 46 v62 q0 6 -6 6 h-88 q-4 0 -5.500 -3 h88 q6 0 6 -6 v-63z" fill="#8b939a"/><rect x="45" y="45" width="90" height="64" rx="3" fill="#1d1816"/>
    <path d="M50 50 h17 v26 h-17zM70 50 h17 v26 h-17zM93 50 h17 v26 h-17zM113 50 h17 v26 h-17zM50 82 h17 v21 h-17zM70 82 h17 v21 h-17zM93 82 h17 v21 h-17z" fill="#f6efdc"/><path d="M54 55 h9 v4 l-5 12 h-4 l5 -12 h-5zM74 55 h9 v16 h-9zM97 55 h9 v16 h-9zM117 55 h9 v16 h-9zM57 86 h4 v13 h-4zM74 86 h9 v13 h-9zM97 86 h9 v13 h-9z" fill="#231f1e"/><path d="M77 59 h3 v8 h-3zM100 59 h3 v8 h-3zM120 59 h3 v8 h-3zM77 89 h3 v7 h-3zM100 89 h3 v7 h-3z" fill="#f6efdc"/>
    <path d="M32 119 h120 v4 h-120z" fill="#dfe5e9"/><circle cx="66" cy="139" r="13" fill="#dfe5e9"/><circle cx="66" cy="139" r="10" fill="#2b2827"/><path d="M63.500 139 h5 v11 h-5z" fill="#dfe5e9"/><circle cx="66" cy="151" r="5" fill="#120f0e"/><circle cx="114" cy="139" r="12" fill="#dfe5e9"/><circle cx="114" cy="139" r="9" fill="#e0a033"/><path d="M41 160 h102 v22 h-102z" fill="#f3ebd6"/><path d="M48 165 h34 v3 h-34zM48 171 h34 v3 h-34zM48 177 h34 v3 h-34z" fill="#4a423c"/>
    <g transform="translate(183 106) rotate(-90) scale(.5)">${PISTOLE.replace(' class="hebel"', '')}</g><path d="M166 40 h30 q5 0 5 5 v14 h-40 v-14 q0 -5 5 -5z" fill="#d3372b"/><path d="M196 40 q5 0 5 5 v14 h-6 v-19z" fill="#a82a20"/><path d="M152 45 h10 v12 h-10z" fill="#a82a20"/></svg>`;

  /* ---------- Aufträge und Kommentare ---------- */
  const AUFTRAEGE = [{ dm: 5 }, { dm: 20 }, { voll: 1 }, { dm: 10 }, { dm: 20 }], WORT = { 5: 'fünf', 10: 'zehn', 20: 'zwanzig' };
  const wunsch = a => a.voll ? '„Einmal voll, bitte.“' : `„Für ${WORT[a.dm]} Mark, bitte.“`;
  const pfennige = n => n === 1 ? 'Ein Pfennig' : `${n} Pfennig`;
  function urteil(a, pf, z) {                                                 // pf = zu zahlender Betrag in Pfennig
    const b = komma(pf / 100), halb = HALB(z.jahr) ? `Auf der Säule ${komma(pf / 200)}, zu zahlen ${b}. ` : '';
    if (z.ueber > 0.25) return ['„Halt, da läuft es ja raus!“', `${halb || b + ' Mark, '}${halb ? 'E' : 'e'}in Teil davon liegt auf dem Boden.`];
    if (a.voll) {
      if (z.tank < TANK - 1.2) return ['„Da geht noch was rein.“', `${b} Mark, aber der Tank ist noch nicht voll.`];
      return pf % 100 === 0 ? ['„Voll, und dann noch glatt!“', `${halb}${b} Mark. Das gelingt selten.`] : ['„Voll. Danke!“', `${halb}${komma(z.liter, 1)} Liter für ${b} Mark.`];
    }
    const d = pf - a.dm * 100, W = WORT[a.dm][0].toUpperCase() + WORT[a.dm].slice(1);
    if (d === 0) return [`„${W} Mark, auf den Pfennig!“`, `${halb}Genau getroffen${z.treffer > 1 ? `, schon zum ${z.treffer}. Mal` : ''}.`];
    if (d > 0) return d < 10 ? [`„${b}. Fast!“`, `${halb}${pfennige(d)} zu viel.`] : [`„${b}? Ich hatte ${WORT[a.dm]} gesagt.“`, `${halb}${d < 100 ? pfennige(d) : komma(d / 100) + ' Mark'} zu viel.`];
    return -d < 10 ? [`„${b}. Fast!“`, `${halb}${pfennige(-d)} zu wenig.`] : [`„${b}? Da fehlt noch was.“`, `${halb}${-d < 100 ? pfennige(-d) : komma(-d / 100) + ' Mark'} zu wenig.`];
  }

  /* ---------- Gerät ---------- */
  function aufbau(buehne, k) {
    const ruhig = matchMedia('(prefers-reduced-motion:reduce)');
    buehne.innerHTML = `<div class="ruf" aria-live="polite"><p class="satz"></p><p class="tipp"></p></div><div class="szene"></div>
      <div class="jahr" role="group" aria-label="Jahr und Benzinpreis"><button type="button" class="knopf" data-j="-1" aria-label="Ein Jahr früher"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 4v16L6 12z" fill="currentColor"/></svg></button><p class="stand" aria-live="polite"><b></b><span></span></p><button type="button" class="knopf" data-j="1" aria-label="Ein Jahr später"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4v16l10-8z" fill="currentColor"/></svg></button></div>`;
    const $ = (s, e = buehne) => e.querySelector(s), $$ = (s, e = buehne) => [...e.querySelectorAll(s)], szene = $('.szene');
    let L = null, svg, el = {}, zug = null, M = null, schleifeAn = false, spur = [], vorfuehrung = false;

    /* Zustand. pf und liter laufen der Audio-Uhr nach, anz zeigt, was man gerade hört. */
    const z = { jahr: 1955, nr: 0, auftrag: AUFTRAEGE[0], lack: 0, pf: 1139, liter: 18, tank: 6, grenze: TANK, ueber: 0, treffer: 0, null: false, motor: false, fertig: false, urteil: null,
      ort: 'haken', pos: { ...HAKEN }, offen: 0, soll: 0, rast: false, zu: false, q: 0, t: 0, frei: 0, kurbel: 0, halt: 0, start: null, dreht: false, rad: 0, fahrt: 0, merk: '', gestoert: 0 };
    const anz = { pf: z.pf, liter: z.liter, tank: z.tank, ueber: 0, q: 0 };
    const auto = () => z.jahr >= AUTOMATIK, preis = () => rechnet(z.jahr), faktor = () => HALB(z.jahr) ? 2 : 1;

    /* ----- Anzeige ----- */
    const text = (e, t) => { if (e && e.textContent !== t) e.textContent = t; };
    function band(name, p, h, tempo) {                                         // tempo in Ziffern je Sekunde: Schnelle Rollen verwischen
      const r = el.rollen[name]; if (!r) return; const n = tempo > 9 ? r.length : 1, weg = Math.min(4, tempo / 26);
      r.forEach((b, i) => { b.style.display = i < n ? '' : 'none'; if (i < n) { b.setAttribute('transform', `translate(0 ${(-(((p - (n > 1 ? i * weg / n : 0)) % 10 + 10) % 10) * h).toFixed(2)})`); b.setAttribute('opacity', n > 1 ? 0.36 : 1); } });
    }
    function zaehlwerk() {
      let d = rollen(anz.pf, 4), l = rollen(anz.liter * 10, 3);
      if (z.start) { const rest = 10 * (1 - z.kurbel / 360); d = z.start.d.map(p => Math.min(p, rest)); l = z.start.l.map(p => Math.min(p, rest)); }
      d.forEach((p, i) => band('d' + i, p, DM.p, i ? 0 : anz.q * preis())); l.forEach((p, i) => band('l' + i, p, LIT.p, i ? 0 : anz.q * 10));
    }
    function hebel() { el.hebel.setAttribute('transform', `rotate(${(11 * z.offen).toFixed(2)} 30 14)`); }
    function pistole() {
      const p = z.pos, a = p.w * Math.PI / 180; el.pistole.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.w.toFixed(1)})`);
      /* Der Schlauch ist immer gleich lang: Durchhang suchen, bis die Länge stimmt. */
      const A = AUSLASS, dx = -Math.cos(a), dy = -Math.sin(a), B = { x: p.x + dx * 80, y: p.y + dy * 80 }; let lo = 0, hi = 520, w;
      for (let i = 0; i < 9; i++) {
        const s = (lo + hi) / 2, c1 = { x: A.x + 120, y: A.y + s * 0.9 }, c2 = { x: B.x + dx * 60, y: B.y + dy * 60 + s * 0.75 }; let len = 0, vx = A.x, vy = A.y;
        for (let j = 1; j <= 14; j++) { const u = j / 14, v = 1 - u, x = v * v * v * A.x + 3 * v * v * u * c1.x + 3 * v * u * u * c2.x + u * u * u * B.x, y = v * v * v * A.y + 3 * v * v * u * c1.y + 3 * v * u * u * c2.y + u * u * u * B.y; len += Math.hypot(x - vx, y - vy); vx = x; vy = y; }
        if (len < 640) lo = s; else hi = s; w = [c1, c2];
      }
      const d = `M${A.x} ${A.y} C${w[0].x.toFixed(1)} ${w[0].y.toFixed(1)} ${w[1].x.toFixed(1)} ${w[1].y.toFixed(1)} ${B.x.toFixed(1)} ${B.y.toFixed(1)}`; el.s0.setAttribute('d', d); el.s1.setAttribute('d', d);
      el.taster.setAttribute('transform', z.ort === 'haken' ? '' : 'rotate(-24 420 266)'); svg.classList.toggle('steckt', z.ort === 'tank'); svg.classList.toggle('haengt', z.ort === 'haken');
    }
    function arm() { el.arm.setAttribute('transform', `translate(${KURBEL.x} ${KURBEL.y}) rotate(${z.kurbel.toFixed(1)})`); }
    function wagenbild() {
      const c = LACKE[z.lack]; ['--l0', '--l1', '--l2'].forEach((n, i) => el.wagen.style.setProperty(n, c[i])); el.wagen.setAttribute('transform', `translate(${z.fahrt.toFixed(1)} 0)`);
      const u = klemme(anz.ueber / 0.35, 0, 1); el.rinnsal.setAttribute('stroke-dashoffset', (100.5 - 100.5 * u).toFixed(1)); el.rinnsal.style.display = u > 0 ? '' : 'none';
      const g = klemme((anz.ueber - 0.25) * 34, 0, 54); el.lache.setAttribute('rx', g.toFixed(1)); el.lache.setAttribute('ry', (g * 0.085).toFixed(1));
    }
    function griffrolle() {                                                    // am Haken ein Knopf, im Tank ein Regler
      const p = el.pistole, t = z.ort === 'tank';
      if (p.dataset.ort !== z.ort) {
        p.dataset.ort = z.ort; p.setAttribute('role', t ? 'slider' : 'button'); p.setAttribute('aria-label', t ? 'Griff der Zapfpistole' : 'Zapfpistole abnehmen und in den Tank stecken');
        for (const [n, v] of [['aria-valuemin', 0], ['aria-valuemax', 100], ['aria-orientation', 'vertical']]) t ? p.setAttribute(n, v) : p.removeAttribute(n);
        if (!t) { p.removeAttribute('aria-valuenow'); p.removeAttribute('aria-valuetext'); } el.halter.setAttribute('tabindex', t ? '0' : '-1');
      }
      if (t) { const v = Math.round(z.soll * 10) * 10; if (p.getAttribute('aria-valuenow') !== String(v)) { p.setAttribute('aria-valuenow', v); p.setAttribute('aria-valuetext', v ? `${v} Prozent gezogen` : 'zu'); } }
    }
    function tipp() {
      if (z.merk) return z.merk;
      const a = z.auftrag, soll = a.dm ? a.dm * 100 / faktor() : 0;
      if (z.ort !== 'tank') return z.null && z.motor ? 'Der Motor läuft. Steck die Pistole in den Tank.' : HALB(z.jahr) ? 'Bei 99,9 Pfennig ist das Rechenwerk am Ende. Es zählt den halben Preis.' : 'Nimm die Zapfpistole ab.';
      if (!z.motor) return 'Dreh die Kurbel einmal herum. Erst dann läuft der Motor an.';
      if (z.zu) return 'Klack: Der Tank ist voll, die Pistole hat abgeschaltet.';
      if (anz.ueber > 0) return 'Diese Pistole schaltet nicht von selbst ab.';
      if (z.rast) return soll && soll - anz.pf < 200 / faktor() && anz.pf < soll ? 'Gleich! Tipp den Griff an, er löst sich.' : 'Der Griff ist eingerastet. Antippen löst ihn.';
      if (soll) {
        const rest = Math.round(soll - anz.pf); if (rest === 0 && z.q < 0.01) return 'Häng die Pistole wieder ein.'; if (rest < 0) return z.q > 0.01 ? 'Loslassen!' : 'Häng die Pistole wieder ein.';
        if (anz.pf > 0.5) return rest < 150 / faktor() ? 'Jetzt sachte, Pfennig für Pfennig.' : 'Weiter oben läuft es schneller, ganz oben rastet der Griff ein.';
      } else if (anz.pf > 0.5) return z.tank > TANK - 0.05 && auto() ? 'Der Tank ist voll. Häng die Pistole wieder ein.' : auto() ? 'Lass laufen: Die Pistole schaltet selbst ab.' : 'Hör auf das Gluckern: Je voller, desto höher.';
      return 'Drück den Griff und zieh ihn nach oben.';
    }
    function sag() { text(el.satz, z.urteil ? z.urteil[0] : wunsch(z.auftrag)); text(el.tipp, z.urteil ? z.urteil[1] : tipp()); }
    function preistafel() {
      const t = komma(preisIm(z.jahr), 1), drei = preisIm(z.jahr) > 99.9, r = Math.round(rechnet(z.jahr) * 10), zf = drei ? ['1', '1', '4'] : [t[0], t[1], t[3]];
      if (drei) { const s = String(Math.round(preisIm(z.jahr) * 10)); zf[0] = s.slice(0, 2); zf[1] = s[2]; zf[2] = s[3]; }
      $$('[data-t]', svg).forEach((e, i) => { text(e, zf[i]); e.style.fontStretch = zf[i].length > 1 ? '62%' : ''; e.setAttribute('font-size', zf[i].length > 1 ? 31 : 36); });
      text($('.jahrzahl', svg), String(z.jahr)); text(el.stand.firstChild, String(z.jahr)); text(el.stand.lastChild, `${t} Pf`);
      [r % 10, Math.floor(r / 10) % 10, Math.floor(r / 100)].forEach((p, i) => band('p' + i, p, 28, 0)); svg.classList.toggle('halb', HALB(z.jahr));
      $$('.jahr button').forEach(b => { b.disabled = b.dataset.j < 0 ? z.jahr <= VON : z.jahr >= BIS; });
    }
    function alles() { zaehlwerk(); hebel(); pistole(); arm(); wagenbild(); griffrolle(); preistafel(); el.rad.setAttribute('transform', `translate(345 ${KURBEL.y}) rotate(${z.rad.toFixed(1)})`); sag(); }

    /* ----- Zapfen: Die Rechnung läuft der Audio-Uhr ein kleines Stück voraus und legt jeden Übertrag genau auf seinen Zeitpunkt ----- */
    const VORLAUF = 0.07, DT = 0.004;
    function schritt() {
      const t = z.t; z.t += DT;
      const ziel = z.motor && t >= z.frei && z.ort === 'tank' ? VOLLGAS * Math.pow(z.soll, KENN) : 0;
      z.q += (ziel - z.q) * (1 - Math.exp(-DT / (ziel > z.q ? 0.085 : 0.04)));
      if (ziel === 0 && z.q < 0.004) {
        if (z.q > 0) { z.q = 0; let r = Math.round(z.pf); if (r <= z.halt && z.pf > z.halt + 0.02) r = z.halt + 1; if (r > z.pf) pfennig(k, t, r, 0); z.pf = z.halt = r; }          // Die kleine Rolle kommt auf einer Ziffer zur Ruhe, der kürzeste Druck gibt einen Pfennig
      } else {
        const dl = z.q * DT, a = z.pf, b = z.liter; z.pf += dl * preis(); z.liter += dl; z.tank += dl;
        const na = Math.floor(z.pf), nb = Math.floor(z.liter * 10);
        if (na > Math.floor(a)) pfennig(k, t + DT * (na - a) / (z.pf - a), na, klemme(z.q * 1.4, 0, 1));
        if (nb > Math.floor(b * 10)) zehntel(k, t + DT * (nb / 10 - b) / dl, nb);
        if (z.tank >= z.grenze) {
          if (auto()) { spiele(k, 'klack', t, 0.62, pult(k).frei); druckstoss(k, t + 0.004, z.q); z.soll = 0; z.rast = false; z.zu = true; z.grenze = Math.min(TANK + 0.8, z.tank + 0.2); }
          else { z.ueber += dl; if (Math.random() < DT * 26) spiele(k, 'tropfen', t + zufall(0, 0.05), zufall(0.05, 0.16), pult(k).frei, zufall(0.7, 1.4)); }
        }
      }
      spur.push({ t, pf: z.pf, liter: z.liter, tank: z.tank, ueber: z.ueber, q: z.q });
    }
    function takt() {
      if (!M || !z.motor) return; const jetzt = k.jetzt, von = z.t;
      if (z.t < jetzt) z.t = jetzt + 0.004;
      while (z.t < jetzt + VORLAUF) schritt();
      M.stelle(Math.max(jetzt, z.t - 0.03), z.q, z.tank / TANK); M.gluck(Math.max(von, jetzt), z.t, z.q, z.tank / TANK);
      k.nach(0.022, takt);
    }
    function starten(sofort) {
      const t = k.jetzt + 0.012; z.motor = true; if (!sofort) spiele(k, 'schalter', t, 0.5, pult(k).werk);
      M = motorAn(k, t + 0.02, sofort); z.t = t; z.frei = t + (sofort ? 0.05 : 0.4); spur = []; takt(); lauf();
    }
    function stoppen() {
      if (!z.motor) return; const t = k.jetzt + 0.01; z.motor = false; z.soll = 0; z.rast = false; z.q = 0; z.pf = Math.round(z.pf);
      spiele(k, 'schalter', t + 0.03, 0.34, pult(k).werk, 0.9); if (M) M.aus(t + 0.03); M = null; lauf();
    }

    /* ----- Bilder, solange sich etwas bewegt ----- */
    function lauf() { if (!schleifeAn) { schleifeAn = true; k.bild(bild); } }
    function bild(s, d) {
      const t = k.hoerzeit; let i = 0; while (i < spur.length - 1 && spur[i + 1].t <= t) i++; if (i) spur.splice(0, i);
      const e = spur[0] && spur[0].t <= t ? spur[0] : null;
      if (e) Object.assign(anz, { pf: e.pf, liter: e.liter, tank: e.tank, ueber: e.ueber, q: e.q });
      if (!z.motor && spur.length < 2) { Object.assign(anz, { pf: z.pf, liter: z.liter, tank: z.tank, ueber: z.ueber, q: 0 }); spur = []; }
      z.offen += (z.soll - z.offen) * (1 - Math.exp(-(d || 0.016) / 0.035)); if (Math.abs(z.soll - z.offen) < 0.003) z.offen = z.soll;
      if (anz.q > 0.002) z.rad = (z.rad + anz.q * 620 * (d || 0.016)) % 360; el.rad.setAttribute('transform', `translate(345 ${KURBEL.y}) rotate(${z.rad.toFixed(1)})`);
      zaehlwerk(); hebel(); wagenbild(); griffrolle(); sag();
      return schleifeAn = z.motor || z.offen !== z.soll || spur.length > 0;
    }

    /* ----- Kurbel: Klinken nehmen eine Rolle nach der anderen mit zurück auf null ----- */
    function drehe(grad, spanne = 0.016) {
      if (z.motor) return false;
      if (!z.start) { z.start = { d: rollen(z.pf, 4), l: rollen(z.liter * 10, 3) }; spiele(k, 'riegel', k.jetzt + 0.008, 0.28, pult(k).werk); }
      const a = z.kurbel, b = Math.min(360, a + grad), t = k.jetzt + 0.008, w = pult(k).werk, v = klemme(grad / spanne / 520, 0.12, 1.3), ev = [];
      for (let g = Math.floor(a / 12) + 1; g * 12 <= b; g++) ev.push([g * 12, 0]);
      for (const p of [...z.start.d, ...z.start.l]) { const ab = 360 * (1 - p / 10); if (p > 0.02 && ab > a && ab <= b) ev.push([ab, 2]); for (let n = Math.ceil(p) - 1; n > 0; n--) { const g = 360 * (1 - n / 10); if (g > a && g <= b) ev.push([g, 1]); } }
      for (const [g, art] of ev) { const x = t + (g - a) / (b - a || 1) * spanne + zufall(0, 0.003); spiele(k, art === 2 ? 'ueber' : 'ziffer', x, [0.1, 0.2, 0.3][art] * misch(0.6, 1, Math.min(1, v)), w, art === 1 ? zufall(0.74, 0.96) : zufall(0.9, 1.1)); }
      z.kurbel = b; arm(); zaehlwerk();
      if (b >= 360) genullt(); return z.kurbel;
    }
    function genullt() {
      z.pf = z.liter = z.halt = anz.pf = anz.liter = 0; z.kurbel = 0; z.start = null; z.null = true; z.merk = ''; const t = k.jetzt + 0.01;
      spiele(k, 'riegel', t, 0.5, pult(k).werk, 0.86); spiele(k, 'ueber', t + 0.004, 0.34, pult(k).werk, 0.72); arm(); zaehlwerk();
      if (z.ort !== 'haken') { z.motor = true; k.nach(0.13, () => starten()); } sag();
    }
    function kurbeln(tempo = 440) {                                            // ganze Umdrehung von selbst
      if (z.dreht) return Promise.resolve(); if (z.motor) return Promise.resolve(gesperrt()); z.dreht = true;
      return new Promise(fertig => k.bild((s, d) => { if (!z.dreht) { fertig(); return false; } const v = tempo * klemme(0.25 + s * 3, 0, 1); drehe(Math.max(1, v * Math.min(0.05, d || 0.016)), 0.016); if (z.null && !z.start) { z.dreht = false; fertig(); return false; } }));
    }
    function gesperrt() {
      const t = k.jetzt + 0.01; spiele(k, 'riegel', t, 0.34, pult(k).werk, 0.8); z.merk = 'Solange der Motor läuft, ist die Kurbel gesperrt.'; k.nach(2.6, () => { z.merk = ''; sag(); }); sag();
      if (!ruhig.matches) k.bild(s => { z.kurbel = 5 * Math.sin(s * 38) * Math.exp(-s * 14); arm(); if (s > 0.3) { z.kurbel = 0; arm(); return false; } });
    }

    /* ----- Zapfpistole ----- */
    function abheben() {
      if (z.urteil) naechster(true);
      const t = k.jetzt + 0.008; spiele(k, 'stutzen', t, 0.26, pult(k).werk, 1.18); spiele(k, 'schalter', t + 0.05, 0.4, pult(k).werk, 1.06); z.merk = '';
      if (z.null && !z.motor) { z.motor = true; k.nach(0.12, () => starten()); }
    }
    function einstecken() { z.ort = 'tank'; z.pos = imTank(L); const t = k.jetzt + 0.006; spiele(k, 'stutzen', t, 0.44, pult(k).frei); spiele(k, 'stoss', t + 0.01, 0.2, pult(k).frei, 1.5); pistole(); griffrolle(); sag(); }
    function herausziehen() { z.soll = 0; z.rast = false; z.zu = false; spiele(k, 'stutzen', k.jetzt + 0.008, 0.2, pult(k).frei, 1.1); if (z.liter > 0.2 && z.motor) nachtropfen(); }
    function nachtropfen() {                                                   // Was noch im Auslauf stand
      const n = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) k.nach(0.22 + i * zufall(0.24, 0.42), () => {
        if (z.ort === 'haken') return; const a = z.pos.w * Math.PI / 180, x = z.pos.x + 113 * Math.cos(a) - 27 * Math.sin(a), y0 = z.pos.y + 113 * Math.sin(a) + 27 * Math.cos(a), c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        c.setAttribute('r', 3.2); c.setAttribute('cx', x); c.setAttribute('fill', '#d8942a'); el.nass.append(c); const dauer = Math.sqrt(Math.max(0.05, (584 - y0) / 1700)); spiele(k, 'tropfen', k.jetzt + dauer, zufall(0.14, 0.24), pult(k).frei);
        k.bild(s => { const u = Math.min(1, s / dauer); c.setAttribute('cy', y0 + (584 - y0) * u * u); if (u < 1) return true; c.remove(); return false; });
      });
    }
    function einhaengen() {
      z.ort = 'haken'; z.pos = { ...HAKEN }; z.merk = ''; const t = k.jetzt + 0.006; spiele(k, 'blech', t, 0.56, pult(k).werk); spiele(k, 'stutzen', t + 0.016, 0.3, pult(k).werk, 0.9); if (z.motor) stoppen(); pistole(); griffrolle();
      if (z.liter > 0.02 && !z.urteil && z.null) abrechnen(); sag();
    }
    function abrechnen() {
      z.null = false; Object.assign(anz, { pf: z.pf, liter: z.liter }); const pf = Math.round(z.pf) * faktor(), a = z.auftrag;
      if (a.dm && pf === a.dm * 100 && !vorfuehrung) z.treffer++;
      z.urteil = urteil(a, pf, z); if (a.dm ? pf === a.dm * 100 : pf % 100 === 0 && z.tank > TANK - 1.2) [0.42, 0.55, 0.61, 0.83].forEach((s, i) => spiele(k, 'muenze', k.jetzt + s + zufall(0, 0.03), [0.2, 0.15, 0.1, 0.06][i], pult(k).frei));
      if (!vorfuehrung) k.nach(4.2, () => naechster(false));
    }
    function neuerWagen(nr) { z.nr = nr; z.auftrag = AUFTRAEGE[nr % AUFTRAEGE.length]; z.lack = nr % LACKE.length; z.tank = anz.tank = z.auftrag.voll ? zufall(20, 24) : 4; z.grenze = TANK; z.ueber = anz.ueber = 0; z.zu = false; z.urteil = null; z.fahrt = 0; }
    function naechster(sofort) {
      if (sofort || ruhig.matches) { neuerWagen(z.nr + 1); wagenbild(); sag(); return; }
      const t = k.jetzt + 0.02, p = pult(k).frei, q = k.ctx.createBufferSource(), g = k.ctx.createGain(), nr = z.nr + 1, W = 300; q.buffer = wagenlauf(k.ctx); q.loop = true; q.connect(g).connect(p); k.merke(q).start(t); q.stop(t + 2.3);
      q.playbackRate.setValueAtTime(0.75, t); q.playbackRate.linearRampToValueAtTime(1.9, t + 0.8); q.playbackRate.setValueAtTime(1.6, t + 1); q.playbackRate.linearRampToValueAtTime(0.8, t + 1.9);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.3, t + 0.12); g.gain.setValueAtTime(0.3, t + 0.5); g.gain.linearRampToValueAtTime(0.03, t + 0.95); g.gain.linearRampToValueAtTime(0.26, t + 1.6); g.gain.setValueAtTime(0.26, t + 1.95); g.gain.linearRampToValueAtTime(0, t + 2.1);
      let da = false; k.bild(s => {
        if (z.nr !== nr - 1 && !da) return false;
        if (s > 0.95 && !da) { da = true; neuerWagen(nr); sag(); }
        z.fahrt = s < 0.95 ? W * (s / 0.95) ** 2 : W * (1 - klemme((s - 0.95) / 0.9, 0, 1)) ** 2; wagenbild(); return s < 1.9;
      });
    }
    function fliege(ziel, dauer = 0.6) {
      const von = { ...z.pos }, zu = ziel === 'tank' ? imTank(L) : HAKEN, n = ++z.gestoert;
      if (z.ort === 'tank') herausziehen(); else if (z.ort === 'haken') abheben(); z.ort = 'hand'; griffrolle(); sag();
      return new Promise(fertig => k.bild(s => {
        if (n !== z.gestoert) { fertig(); return false; } const u = sanft(Math.min(1, s / dauer)), bogen = Math.sin(Math.PI * u) * 26;
        z.pos = { x: misch(von.x, zu.x, u) - (ziel === 'tank' ? bogen * 0.4 : bogen * 0.4), y: misch(von.y, zu.y, u) - bogen, w: misch(von.w, zu.w, sanft(klemme(u * 1.25 - 0.1, 0, 1))) }; pistole();
        if (u < 1) return true; ziel === 'tank' ? einstecken() : einhaengen(); fertig(); return false;
      }));
    }

    /* ----- Bedienung ----- */
    const punkt = e => { const m = svg.getScreenCTM().inverse(); return { x: e.clientX * m.a + m.e, y: e.clientY * m.d + m.f }; };
    const spannung = () => Math.max(40, 52 * svg.clientWidth / 740 + 10);
    function griffZu(basis) {
      z.zu = false; if (z.rast) { z.rast = false; spiele(k, 'ventil', k.jetzt + 0.006, 0.2, pult(k).frei, 1.3); } else spiele(k, 'ventil', k.jetzt + 0.006, 0.26, pult(k).frei);
      z.soll = basis; lauf(); if (!z.motor) { z.merk = ''; sag(); }
    }
    function griffLos() { if (z.rast) return; if (z.soll > 0) { if (z.q > 0.02) druckstoss(k, k.jetzt + 0.03, z.q); else spiele(k, 'ventil', k.jetzt + 0.006, 0.14, pult(k).frei, 0.9); } z.soll = 0; lauf(); }
    function pistoleAn(e) {
      if (e.button || zug) return; const p = punkt(e), kopf = e.target.classList.contains('kopf');
      if (z.ort === 'tank' && !kopf) { const basis = z.rast ? 1 : 0.42; zug = { art: 'griff', id: e.pointerId, y: e.clientY, basis }; griffZu(basis); }
      else { zug = { art: 'hand', id: e.pointerId, von: z.ort, x: p.x, y: p.y, weg: 0, los: z.ort === 'hand' }; if (zug.los) z.gestoert++; }
      el.pistole.setPointerCapture(e.pointerId);
    }
    function pistoleZug(e) {
      if (!zug || zug.id !== e.pointerId || zug.art === 'dreh') return;
      if (zug.art === 'griff') {
        if (z.zu) return; const s = zug.basis + (zug.y - e.clientY) / spannung() * 0.6;
        if (s > 1.2 && !z.rast && z.motor) { z.rast = true; spiele(k, 'ventil', k.jetzt + 0.006, 0.24, pult(k).frei, 1.45); } else if (s < 1.02 && z.rast) z.rast = false;
        z.soll = klemme(s, 0, 1); lauf(); return;
      }
      const p = punkt(e); zug.weg = Math.max(zug.weg, Math.hypot(p.x - zug.x, p.y - zug.y));
      if (!zug.los) { if (zug.weg < 7) return; zug.los = true; if (z.ort === 'tank') herausziehen(); else abheben(); z.ort = 'hand'; z.gestoert++; griffrolle(); sag(); }
      const T = imTank(L), u = klemme((p.x - 455) / (stutzen(L).x - 455), 0, 1), w = misch(-90, T.w, sanft(u)), a = w * Math.PI / 180, gx = misch(10, 40, u);      // Die Hand hält die Pistole zwischen Griff und Kopf
      const [vx, vy, vb, vh] = L.vb; z.pos = { x: klemme(p.x, vx + 20, vx + vb - 10) - gx * Math.cos(a), y: klemme(p.y, vy + 20, vy + vh - 20) - gx * Math.sin(a), w }; pistole();
    }
    function pistoleAus(e) {
      if (!zug || zug.id !== e.pointerId || zug.art === 'dreh') return; const g = zug; zug = null;
      if (g.art === 'griff') return griffLos();
      if (!g.los) return e.type === 'pointercancel' ? undefined : void fliege(g.von === 'tank' ? 'haken' : 'tank');
      const T = stutzen(L), a = z.pos.w * Math.PI / 180, sx = z.pos.x + 112 * Math.cos(a), sy = z.pos.y + 112 * Math.sin(a);
      fliege(Math.hypot(sx - T.x, sy - T.y) < Math.hypot(z.pos.x - HAKEN.x, z.pos.y - HAKEN.y) + 20 ? 'tank' : 'haken', 0.22);
    }
    const winkel = e => { const p = punkt(e); return Math.atan2(p.y - KURBEL.y, p.x - KURBEL.x) * 180 / Math.PI; };
    function kurbelAn(e) { if (e.button || zug || z.dreht) return; if (z.motor) return gesperrt(); zug = { art: 'dreh', id: e.pointerId, w: winkel(e), t: e.timeStamp, weg: 0, x: e.clientX, y: e.clientY }; el.kurbel.setPointerCapture(e.pointerId); }
    function kurbelZug(e) {
      if (!zug || zug.art !== 'dreh' || zug.id !== e.pointerId) return; const w = winkel(e), d = ((w - zug.w + 540) % 360) - 180, dt = klemme((e.timeStamp - zug.t) / 1000, 0.004, 0.06);
      zug.weg = Math.max(zug.weg, Math.hypot(e.clientX - zug.x, e.clientY - zug.y)); if (zug.weg < 5) return;
      zug.w = w; zug.t = e.timeStamp; if (d > 0 && !z.motor && !zug.fertig) { if (drehe(d, dt) === 0) zug.fertig = true; }       // Rückwärts sperrt die Klinke
    }
    function kurbelAus(e) { if (!zug || zug.art !== 'dreh' || zug.id !== e.pointerId) return; const tippen = zug.weg < 5; zug = null; if (tippen && e.type === 'pointerup') kurbeln(); }

    const TASTEN = [' ', 'Enter'];
    function pistoleTaste(e) {
      const auf = ['ArrowUp', 'ArrowRight', 'PageUp'].includes(e.key), ab = ['ArrowDown', 'ArrowLeft', 'PageDown'].includes(e.key), druck = TASTEN.includes(e.key);
      if (z.ort !== 'tank') { if (druck) { e.preventDefault(); if (!e.repeat && z.ort === 'haken') fliege('tank'); } return; }
      if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); if (!e.repeat) fliege('haken'); return; }
      if (!auf && !ab && !druck && e.key !== 'Home' && e.key !== 'End') return; e.preventDefault();
      if (druck) { if (!e.repeat) { if (z.rast) { griffZu(0); griffLos(); } else { griffZu(0.42); z.taste = true; } } return; }
      const s = e.key === 'Home' ? 0 : e.key === 'End' ? 1 : klemme(Math.round((z.soll + (auf ? 0.1 : -0.1)) * 10) / 10, 0, 1);
      if (s === z.soll) return; if (z.taste && s) { z.soll = s; lauf(); return; } z.taste = false; if (!s) { z.rast = false; griffLos(); } else { if (!z.soll) griffZu(s); z.soll = s; z.rast = true; lauf(); }        // Mit den Pfeiltasten bleibt der Griff stehen
    }
    function pistoleTasteAus(e) { if (TASTEN.includes(e.key) && z.taste) { z.taste = false; if (!z.rast) griffLos(); } }
    let kt = null;
    function kurbelTaste(e) {
      const pfeil = ['ArrowRight', 'ArrowUp'].includes(e.key); if (!pfeil && !TASTEN.includes(e.key)) return; e.preventDefault(); if (e.repeat || z.dreht) return; if (z.motor) return gesperrt();
      if (!pfeil) return void kurbeln(); kt = e.key; k.bild((s, d) => { if (!kt || z.motor) return false; return drehe(Math.max(1, 330 * (d || 0.016))) !== 0; });                  // Pfeiltaste: dreht, solange sie gedrückt ist
    }

    function jahrStellen(n) {
      const j = klemme(z.jahr + n, VON, BIS); if (j === z.jahr) return;
      if (z.motor || z.ort !== 'haken') { spiele(k, 'riegel', k.jetzt + 0.01, 0.2, pult(k).werk); z.merk = 'Der Preis lässt sich nur ändern, wenn die Pistole hängt.'; sag(); return; }
      z.jahr = j; z.merk = j === AUTOMATIK && n > 0 ? 'Ab jetzt schaltet die Pistole ab, wenn der Tank voll ist.' : j === AUTOMATIK - 1 && n < 0 ? 'Diese Pistole schaltet noch nicht von selbst ab.' : '';
      const t = k.jetzt + 0.01, p = pult(k); for (let i = 0; i < 3; i++) spiele(k, 'tafel', t + i * 0.045 + zufall(0, 0.012), 0.3, p.frei, zufall(0.85, 1.15)); spiele(k, 'ziffer', t + 0.05, 0.25, p.werk); spiele(k, 'ueber', t + 0.11, 0.2, p.werk);
      preistafel(); sag();
    }
    el.satz = $('.satz'); el.tipp = $('.tipp'); el.stand = $('.stand');
    for (const b of $$('.jahr button')) {                                       // Gedrückt halten blättert weiter
      let halt = null, viel = false; const n = +b.dataset.j, aus = () => { if (halt) halt(); halt = null; };
      b.onpointerdown = () => { viel = false; const weiter = () => { viel = true; jahrStellen(n); halt = k.nach(0.13, weiter); }; queueMicrotask(() => { aus(); halt = k.nach(0.45, weiter); }); };
      for (const a of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(a, aus); b.onclick = () => { if (!viel) jahrStellen(n); viel = false; };
    }

    /* ----- Aufstellen, Ruhe, Vorführung ----- */
    function stellAuf() {
      const s = buehne.clientWidth <= 480; if (!buehne.clientWidth || L && L.schmal === s) return; if (svg) { ruhe(); k.ruhe(); } L = s ? SCHMAL : BREIT;
      szene.innerHTML = geraet(L); svg = szene.firstElementChild; const q = (n, w) => { el[n] = $(w || '.' + n, svg); };
      for (const n of ['pistole', 'hebel', 'kurbel', 'arm', 'halter', 'taster', 'wagen', 'rinnsal', 'lache', 'rad', 'nass', 's0', 's1']) q(n);
      el.rollen = {}; $$('.rolle', svg).forEach(r => { el.rollen[r.dataset.r] = $$('.band', r); });
      el.pistole.addEventListener('pointerdown', pistoleAn); el.pistole.addEventListener('pointermove', pistoleZug); for (const a of ['pointerup', 'pointercancel']) el.pistole.addEventListener(a, pistoleAus);
      el.pistole.addEventListener('keydown', pistoleTaste); el.pistole.addEventListener('keyup', pistoleTasteAus); el.pistole.addEventListener('blur', () => { if (z.taste) { z.taste = false; griffLos(); } });
      el.kurbel.addEventListener('pointerdown', kurbelAn); el.kurbel.addEventListener('pointermove', kurbelZug); for (const a of ['pointerup', 'pointercancel']) el.kurbel.addEventListener(a, kurbelAus);
      el.kurbel.addEventListener('keydown', kurbelTaste); el.kurbel.addEventListener('keyup', () => { kt = null; }); el.kurbel.addEventListener('blur', () => { kt = null; });
      const zurueck = () => { if (z.ort === 'tank') { fliege('haken'); el.pistole.focus({ preventScroll: true }); } else if (z.ort === 'haken') fliege('tank'); };
      el.halter.addEventListener('click', zurueck); el.halter.addEventListener('keydown', e => { if (TASTEN.includes(e.key)) { e.preventDefault(); if (!e.repeat) zurueck(); } });
      z.pos = z.ort === 'tank' ? imTank(L) : { ...HAKEN }; alles();
    }
    function ruhe(o = {}) {
      const eingriff = o.eingriff === true, lief = z.motor; schleifeAn = false; M = null; spur = []; zug = null; kt = null; z.taste = false; z.soll = z.offen = z.q = 0; z.rast = false; z.merk = ''; z.dreht = false; z.gestoert++; z.fahrt = 0;
      z.pf = Math.round(z.pf); if (el.nass) el.nass.textContent = '';
      if (!eingriff) { if (z.start) { z.pf = z.liter = 0; z.start = null; z.null = true; } z.kurbel = 0; } else if (!z.start) z.kurbel = 0;     // Eine angefangene Kurbeldrehung bleibt unter der Hand stehen
      if (z.urteil) neuerWagen(vorfuehrung ? z.nr : z.nr + 1); Object.assign(anz, { pf: z.pf, liter: z.liter, tank: z.tank, ueber: z.ueber, q: 0 });
      if (!eingriff) {
        z.motor = false; if (z.ort !== 'haken') { if (z.liter > 0) { z.null = false; neuerWagen(z.nr); } z.ort = 'haken'; } z.pos = { ...HAKEN }; if (vorfuehrung) neuerWagen(z.nr);
      } else {
        /* Der Besucher übernimmt: Alles bleibt, wo es ist, der Motor läuft weiter, eine Pistole in der Luft findet ihren Platz. */
        if (z.null && z.ort !== 'haken') z.motor = true; else z.motor = false;
        queueMicrotask(() => { if (z.motor && !M) starten(lief); }); setTimeout(() => { if (z.ort === 'hand' && !zug) fliege('tank', 0.3); }, 40);
      }
      vorfuehrung = false; if (svg) alles();
    }
    async function vorfuehren() {
      z.auftrag = { dm: 5 }; z.tank = anz.tank = 6; z.grenze = TANK; z.ueber = anz.ueber = 0; z.urteil = null; vorfuehrung = true; sag();
      await k.warte(0.15); await fliege('tank', 0.5); await k.warte(0.1); await kurbeln(520); await k.warte(0.62);
      const ziel = 500 / faktor(); griffZu(0.5);
      await new Promise(fertig => k.bild(() => {
        const rest = ziel + 0.12 - z.pf - z.q * preis() * 0.04; if (rest <= 0.3) { griffLos(); fertig(); return false; }
        z.soll = klemme(Math.pow(klemme(rest * 2.6, 5, 200) / preis(), 1 / KENN), 0.12, 1); return true;
      }));
      await k.warte(0.35); await fliege('haken', 0.5); await k.warte(1.3);
      vorfuehrung = false; neuerWagen(z.nr); wagenbild(); sag();
    }
    stellAuf(); new ResizeObserver(stellAuf).observe(buehne);
    return { vorfuehren, ruhe };
  }

  Museum.exponat({
    id: X, name: 'Zapfsäule', zeit: 'Mechanische Preisanzeige von der Mitte der 1930er bis zum Ende der 1970er',
    bedienung: 'Nimm die Zapfpistole ab, dreh die Kurbel einmal herum und zieh den Griff nach oben: je weiter, desto schneller. Die Pfeile stellen das Jahr ein, und mit dem Jahr ändern sich Preis und Pistole.',
    schild: {
      was: 'Die Säule holte das Benzin aus dem Tank im Boden, maß es und rechnete den Preis gleich mit aus. Bedient wurde sie vom Tankwart, seit 1952 ein Lehrberuf. Vor jedem Wagen drehte er das Zählwerk von Hand auf null, und bei Säulen wie dieser sprang der Motor vorher nicht an.',
      ende: '1969 eröffnete Aral die erste Tankstelle zum Selbstbedienen, und in den 1970er Jahren zog sich der Tankwart zurück. 1976 wurde in Deutschland der erste elektronische Preisrechner für Zapfsäulen entwickelt, er löste die Rollen nach und nach ab. Viele Rechenwerke kannten ohnehin nur Preise bis 99,9 Pfennig, und 1980 kostete der Liter Normal im Schnitt 114,8.',
      klang: 'Auf dem Weg zum Schlauch dreht das Benzin einen Messer, und der treibt über Zahnräder die Rollen an. Die kleinste läuft durch; ist sie einmal herum, schlägt ihr Zahn gegen ein stehendes Ritzel und reißt die nächste Rolle eine Ziffer weiter. Darum klackt es alle zehn Pfennig, und du hörst, wie schnell es läuft. Damit zwanzig Mark nicht fast eine Minute dauern, pumpt unsere Säule einen Liter je Sekunde, gut anderthalbmal so schnell wie üblich.'
    },
    quellen: [
      { titel: 'ADAC: Kraftstoffpreise im Jahresdurchschnitt seit 1950, Pfennig je Liter', url: 'https://www.adac.de/verkehr/tanken-kraftstoff-antrieb/deutschland/kraftstoffpreisentwicklung/' },
      { titel: 'Wikipedia: Zapfsäule (Preisanzeige, mechanische Rechenwerke, 35 Liter je Minute, 1976)', url: 'https://de.wikipedia.org/wiki/Zapfs%C3%A4ule' },
      { titel: 'Patent DE 816765, Bopp & Reuther 1950: Mengen- und Preisanzeiger mit Zahlenrollen, Klinken und Handkurbel', url: 'https://patents.google.com/patent/DE816765C/de' },
      { titel: 'Patent AT 215320, 1959: Zapfsäule, deren Motor erst nach der Nullstellung anläuft', url: 'https://patents.google.com/patent/AT215320B/de' },
      { titel: 'Patent US 3950633, Kienzle: Zehnerübertragung, bei der der Zahn auf das stehende Ritzel schlägt', url: 'https://patents.google.com/patent/US3950633A/en' },
      { titel: 'Patent DE 2460430, Kienzle 1974: dreistellige Preisrechenwerke enden bei 99,9 Pfennig', url: 'https://patents.google.com/patent/DE2460430A1/de' },
      { titel: 'Elaflex: Firmengeschichte mit den ersten Zapfventilen, die selbst abschalten', url: 'https://elaflex.de/en/company/history' },
      { titel: 'auto motor und sport, 2022: Eine Tankstelle rechnet mit halbem Preis, zu zahlen ist das Doppelte', url: 'https://www.auto-motor-und-sport.de/verkehr/hans-brunner-und-das-zapfsaeulen-problem-sprit-zum-halben-preis/' },
      { titel: 'MeinAuto: 100 Jahre Aral, erste Selbstbedienung 1969', url: 'https://www.meinauto.de/news/100-jahre-aral-tankstelle-mit-tradition' },
      { titel: 'CIO: Der Beruf des Tankwarts und sein Rückzug seit den 1970er Jahren', url: 'https://www.cio.de/article/3688673/tankwart-jobs-im-wandel.html' },
      { titel: 'arXiv, 2024: Beim Einschenken verrät die Tonhöhe den Füllstand (The Sound of Water)', url: 'https://arxiv.org/abs/2411.11222' },
      { titel: 'Gilbarco: Pumpen für Zapfsäulen, Drehzahlen und Lautstärke', url: 'https://www.gilbarco.com/mea/sites/gilbarco.com.mea/files/GPU90%20Brochure.pdf' }
    ],
    mini: MINI, probe, aufbau
  });
})();
