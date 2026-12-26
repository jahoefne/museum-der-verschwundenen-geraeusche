/* Wählscheibentelefon, Tischapparat der Deutschen Bundespost nach Art des FeTAp 611. */
(() => {
  'use strict';
  const X = 'waehlscheibe', zufall = (a, b) => a + Math.random() * (b - a), klemme = (x, a, b) => Math.max(a, Math.min(b, x)), misch = (a, b, u) => a + (b - a) * u;

  /* ---------- Nummernschalter: 43 Umdrehungen je Minute, zehn Impulse je Sekunde, 62 ms offen, 38 ms zu ---------- */
  const SCHRITT = 25.8, TEMPO = 258, OFFEN = 0.062, LEER = 2 * SCHRITT;      // Grad je Impuls, Grad je Sekunde, Leerlauf vor dem ersten Impuls
  const anschlag = n => (n + 2) * SCHRITT;                                   // n = 1…10, die Null zählt zehn
  const loch = n => -65.6 - (n - 1) * SCHRITT;                               // Ruhelage der Löcher in SVG-Grad
  /* Zeitpunkte der Impulse, wenn die Scheibe aus dem Winkel a frei zurückläuft. Der Leerlauf vorweg bleibt stumm. */
  function impulse(a, leer = LEER) {
    const z = [];
    for (let m = Math.floor(a / SCHRITT + 1e-6); m > 0; m--) { const weg = a - m * SCHRITT; if (weg >= leer - 0.35 * SCHRITT) z.push(weg / TEMPO); }
    return z;
  }

  /* ---------- Klang ---------- */
  const lager = new WeakMap(), pulte = new WeakMap();
  const merk = (ctx, name, fn) => { const l = lager.get(ctx) || lager.set(ctx, {}).get(ctx); return l[name] || (l[name] = fn()); };
  function puffer(ctx, sek, sr, fn) { const b = ctx.createBuffer(1, Math.ceil(sek * sr), sr); fn(b.getChannelData(0), sr); return b; }
  /* Gummigelagerte Mechanik im ABS-Gehäuse: trocken, etwas Gehäuse, ein wenig Zimmer. */
  function pult(k) {
    const bus = k.aus; let p = pulte.get(bus);
    if (!p) { p = k.ctx.createBiquadFilter(); p.type = 'lowpass'; p.frequency.value = 5200; p.Q.value = 0.6; p.connect(bus); p.connect(k.hall('gehaeuse', 0.22)); p.connect(k.hall('zimmer', 0.1)); pulte.set(bus, p); }
    return p;
  }
  function spiele(k, b, t, pegel = 1, { ziel = pult(k), tempo = 1, schleife = false, ab = 0 } = {}) {
    const q = k.merke(k.ctx.createBufferSource()), g = k.ctx.createGain();
    q.buffer = b; q.playbackRate.value = tempo; q.loop = schleife; g.gain.value = pegel; q.connect(g).connect(ziel); q.start(t, ab); return { q, g };
  }
  /* Gedämpfte Eigentöne und ein kurzer Rauschstoß, direkt in den Puffer gerechnet. moden: [Hz, Pegel, Sekunden bis -60 dB] */
  function schlag(d, sr, t, pegel, moden, rausch = 0, rdauer = 0.003) {
    const o = Math.max(0, Math.round(t * sr));
    for (const [f, p, ab] of moden) {
      const w = 2 * Math.PI * f * zufall(0.985, 1.015) / sr, a = Math.exp(-6.9 / (ab * sr)); let e = pegel * p;
      for (let i = 0; o + i < d.length && e > 2e-5; i++) { d[o + i] += e * Math.sin(w * i) * Math.min(1, i / 6); e *= a; }
    }
    if (rausch) { let v = 0, e = pegel * rausch; const a = Math.exp(-1 / (rdauer * sr)); for (let i = 0; o + i < d.length && e > 2e-5; i++) { const x = Math.random() * 2 - 1; d[o + i] += e * (x - v); v = x; e *= a; } }
  }
  function filter(typ, f, q, sr) {                                           // Biquad als Funktion
    const w = 2 * Math.PI * f / sr, al = Math.sin(w) / (2 * q), c = Math.cos(w), a0 = 1 + al;
    const b0 = typ === 'bp' ? al : typ === 'tp' ? (1 - c) / 2 : (1 + c) / 2, b1 = typ === 'bp' ? 0 : typ === 'tp' ? 1 - c : -1 - c, b2 = typ === 'bp' ? -al : b0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    return x => { const y = (b0 * x + b1 * x1 + b2 * x2 + 2 * c * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
  }

  /* Rücklauf: Fliehkraftregler surrt, der Nocken öffnet und schließt den Impulskontakt, am Ende schlägt die Scheibe an. */
  function ruecklauf(k, t, a, leer) {
    const T = a / TEMPO, z = impulse(a, leer), ctx = k.ctx;
    const b = puffer(ctx, T + 0.24, ctx.sampleRate, (d, sr) => {
      const luft = filter('bp', 2100, 0.9, sr), hell = filter('bp', 4300, 1.6, sr), bauch = filter('bp', 420, 1.4, sr);
      let regler = Math.random() * 6, rad = 0, v = 0; const n = Math.floor(T * sr), wob = Math.random() * 6;
      for (let i = 0; i < n + 0.03 * sr && i < d.length; i++) {
        const s = i / sr, phase = ((T - s) / 0.1) % 1, last = Math.exp(-Math.pow((phase < 0.5 ? phase : phase - 1) / 0.09, 2));   // der Nocken bremst bei jedem Impuls kurz
        const soll = s < T ? 1 - 0.05 * last : 0; v += (soll - v) * (s < T ? 1 / (0.012 * sr) : 1 / (0.006 * sr));
        regler += 2 * Math.PI * 47 * v / sr; rad += 2 * Math.PI * 47 * 21 * v / sr;
        const backen = 0.12 + 1.15 * (0.5 + 0.5 * Math.sin(regler)) ** 2.2 + 0.12 * Math.sin(2 * regler + 1), r = (Math.random() * 2 - 1) * v * v;
        d[i] += 0.35 * luft(r * backen) + 0.065 * hell(r * (0.3 + 0.7 * backen)) + 0.48 * bauch(r * (0.35 + 0.6 * backen + 0.4 * last));
        d[i] += v * v * (0.7 + 0.3 * Math.sin(regler)) * (0.015 * Math.sin(rad) + 0.008 * Math.sin(2 * rad + 1) + 0.011 * Math.sin(rad / 3 + Math.sin(s * 9 + wob)));
      }
      for (const s of z) {
        const p = zufall(0.88, 1.08);
        schlag(d, sr, s, 0.52 * p, [[690, 0.5, 0.034], [1340, 0.5, 0.022], [2480, 0.4, 0.014], [3650, 0.18, 0.009]], 0.34, 0.0013);
        schlag(d, sr, s + OFFEN * zufall(0.99, 1.01), 0.2 * p, [[540, 0.6, 0.03], [1120, 0.5, 0.02], [2050, 0.3, 0.012]], 0.3, 0.0011);
      }
      const e = klemme(a / 150, 0.45, 1);
      schlag(d, sr, T, 0.4 * e, [[236, 0.55, 0.075], [431, 0.55, 0.06], [905, 0.4, 0.04], [1730, 0.3, 0.022], [2900, 0.18, 0.012]], 0.35, 0.002);
      schlag(d, sr, T + 0.021, 0.17 * e, [[470, 0.5, 0.04], [1250, 0.4, 0.02]], 0.2, 0.0015);
      for (let i = 0; i < d.length; i++) { const x = Math.abs(d[i]); if (x > 0.36) d[i] = Math.sign(d[i]) * (0.36 + 0.2 * Math.tanh((x - 0.36) / 0.2)); }      // Spitzen weich begrenzen
    });
    spiele(k, b, t); return { dauer: T, impulse: z };
  }

  /* Ein Zahn der Aufzugsperre, vorgerechnet in sechs Spielarten; die Hand bestimmt, wie dicht sie fallen. */
  const zahn = (k, t, pegel) => spiele(k, merk(k.ctx, 'zahn' + Math.floor(Math.random() * 6), () => puffer(k.ctx, 0.05, k.ctx.sampleRate, (d, sr) => {
    schlag(d, sr, 0, 0.4, [[880, 0.4, 0.02], [1750, 0.5, 0.013], [3050, 0.32, 0.008]], 0.3, 0.001);
    const f = filter('bp', 1500, 0.8, sr); for (let i = 0; i < d.length; i++) d[i] += 0.16 * f(Math.random() * 2 - 1) * Math.sin(Math.PI * i / d.length);   // Schleifen und Federspannung
  })), t, pegel * zufall(0.75, 1.15), { tempo: zufall(0.92, 1.1) });
  const ZAHN = SCHRITT / 5, zug = u => u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u);
  function aufziehen(k, t, a, dauer) {                                       // für Probe, Antippen und Vorführung
    for (let w = ZAHN, i = 0; w < a; w += ZAHN, i++) { const u = w / a, s = u < 0.5 ? Math.sqrt(u / 2) : 1 - Math.sqrt((1 - u) / 2); zahn(k, t + s * dauer + zufall(-0.002, 0.002), 0.38 + 0.42 * Math.sin(Math.PI * s) + 0.12 * u); }
  }
  /* Finger am Anschlag: weich vom Finger, hart vom Kunststoff. */
  function stopp(k, t, pegel = 1) {
    const ziel = pult(k);
    k.stoss({ t, dauer: 0.03, freq: 700, bis: 300, typ: 'lowpass', pegel: 0.5 * pegel, ziel });
    k.koerper({ t, pegel: 0.34 * pegel, ziel, moden: [[212, 0.8, 0.07], [385, 0.6, 0.05], [1180, 0.25, 0.025], [2300, 0.14, 0.012]] });
    k.stoss({ t: t + 0.007, dauer: 0.006, freq: 2600, q: 1.4, pegel: 0.12 * pegel, ziel });
  }
  function gabel(k, t, hoch) {
    const ziel = pult(k), klick = (s, p, f) => { k.stoss({ t: t + s, dauer: 0.005, freq: 2900 * f, q: 1.2, pegel: 0.32 * p, ziel }); k.koerper({ t: t + s, pegel: 0.3 * p, ziel, moden: [[510 * f, 0.7, 0.045], [1430 * f, 0.5, 0.025], [2650 * f, 0.25, 0.012]] }); };
    if (hoch) { k.stoss({ t: t - 0.004, dauer: 0.05, freq: 1200, q: 0.7, pegel: 0.05, an: 0.02, ziel }); klick(0.012, 0.7, 1); klick(0.012 + zufall(0.012, 0.022), 0.45, 1.13); }
    else { klick(0, 0.8, 0.92); klick(zufall(0.008, 0.014), 0.5, 1.05); }
  }
  /* Weckerschale: eine einzige, darum schriller als die beiden Schalen der Vorgänger. Teiltöne [Hz, Pegel, Sekunden] */
  const SCHALE = [[1712, 0.85, 1.5], [1721, 0.4, 1.3], [2986, 0.42, 0.9], [4270, 0.34, 0.6], [4306, 0.14, 0.5], [6120, 0.03, 0.25]];
  function auflegen(k, t, pegel = 1) {
    const ziel = pult(k), zwei = zufall(0.024, 0.046);
    for (const [s, p, f] of [[0, 1, 1], [zwei, 0.7, 1.09], [zwei + 0.07, 0.16, 1.04]]) {
      k.stoss({ t: t + s, dauer: 0.012, freq: 1900 * f, q: 0.8, pegel: 0.42 * p * pegel, ziel });
      k.koerper({ t: t + s, pegel: 0.5 * p * pegel, ziel, moden: [[176, 0.7, 0.09], [318 * f, 0.7, 0.075], [640 * f, 0.5, 0.05], [1190 * f, 0.35, 0.03], [2240 * f, 0.2, 0.015]] });
    }
    gabel(k, t + 0.012, false);
    k.koerper({ t: t + 0.003, pegel: 0.03 * pegel, streuung: 0, moden: SCHALE.slice(0, 5) });      // die Schale summt ganz leise mit
  }
  /* 25 Hz Rufstrom: Der Klöppel schwingt 25-mal je Sekunde hin und her und trifft die Schale auf beiden Seiten. */
  const laeuten = ctx => merk(ctx, 'laeuten', () => puffer(ctx, 2.6, ctx.sampleRate, (d, sr) => {
    const res = SCHALE.map(([f, p, ab]) => { const r = Math.exp(-6.9 / (ab * sr)); return { a: 2 * r * Math.cos(2 * Math.PI * f / sr), b: -r * r, g: p * Math.sin(2 * Math.PI * f / sr), y: 0, z: 0 }; });
    const treffer = new Map(); for (let j = 0; j < 50; j++) treffer.set(Math.round((0.012 + j * 0.02 + zufall(-0.0008, 0.0008)) * sr), (j % 2 ? 0.78 : 1) * zufall(0.85, 1.1) * Math.min(1, 0.45 + j * 0.14));
    for (let i = 0; i < d.length; i++) {
      const h = treffer.get(i); if (h) for (const x of res) { x.y *= 0.5; x.z *= 0.5; }              // der Klöppel dämpft, was er gerade anschlägt
      let s = 0; for (const x of res) { const y = x.a * x.y + x.b * x.z + (h ? h * x.g : 0); x.z = x.y; x.y = y; s += y; }
      d[i] = 0.16 * s;
    }
    for (const [i, h] of treffer) schlag(d, sr, i / sr, 0.07 * h, [[330, 0.6, 0.03], [760, 0.5, 0.02]], 0.35, 0.001);
  }));

  /* ---------- Leitung: alles, was aus der Hörkapsel kommt, auf 300 bis 3400 Hz begrenzt ---------- */
  const SR = 16000;
  /* Hörtöne der Bundespost bis 1979: um 475 Hz, zwei überlagerte Sinustöne. Takt in ms, Ton und Pause im Wechsel. */
  const HOERTON = { waehlton: [200, 300, 700, 800], freiton: [1000, 4000], besetzt: [125, 475] };
  const hoerton = (ctx, art) => merk(ctx, art, () => puffer(ctx, HOERTON[art].reduce((a, b) => a + b) / 1000, SR, d => {
    let t = 0; HOERTON[art].forEach((ms, j) => { const von = t, bis = t + ms / 1000; t = bis; if (j % 2) return;
      for (let i = Math.floor(von * SR); i < bis * SR; i++) { const s = i / SR, h = Math.min(1, (s - von) / 0.004, (bis - s) / 0.006), x = Math.sin(2 * Math.PI * 475 * s) + 0.42 * Math.sin(2 * Math.PI * 450 * s); d[i] = h * 0.5 * (x + 0.09 * x * x * x); } });
  }));

  /* Kleine Formantsprache. Vokale: F1, F2, F3. Akzent durch ' vor dem Laut. */
  const VOKAL = { a: [740, 1280, 2500], A: [760, 1240, 2500], E: [540, 1780, 2500], e: [370, 2150, 2700], I: [370, 1950, 2550], i: [280, 2200, 2900], O: [560, 960, 2400], o: [380, 760, 2350], U: [380, 900, 2300], u: [300, 760, 2250], Y: [370, 1500, 2200], 9: [510, 1450, 2300], 2: [380, 1480, 2200], '@': [460, 1450, 2450], 6: [600, 1250, 2400] };
  const KLINGER = { m: [250, 1050, 2200, 0.4], n: [250, 1550, 2500, 0.4], N: [260, 1950, 2500, 0.36], l: [340, 1250, 2600, 0.5], r: [430, 1100, 2250, 0.3], j: [280, 2200, 2850, 0.5], v: [280, 1050, 2250, 0.25], z: [270, 1600, 2500, 0.22] };
  const ZISCH = { s: [3300, 0.5], S: [2450, 0.6], C: [2900, 0.36], x: [1350, 0.32], f: [1900, 0.13] }, PLOPP = { p: 850, b: 850, t: 3000, d: 2800, k: 1750, g: 1700 };
  function sprich(text, { f0 = 112, groesse = 1, tempo = 1 } = {}) {
    const bilder = [], zeichen = [...text]; let ziel = [500, 1500, 2500], akzent = false;
    const halte = (ms, stimme, zisch = 0, zf = 0, hauch = 0) => { for (let i = 0; i < Math.round(ms / tempo / 5); i++) bilder.push([ziel, stimme, zisch, zf, hauch, akzent ? 1 : 0]); };
    zeichen.forEach((c, i) => {
      const danach = zeichen.slice(i + 1).find(x => VOKAL[x]);
      if (c === "'") akzent = true;
      else if (VOKAL[c]) { ziel = VOKAL[c]; const lang = 'Aeiou2'.includes(c); halte(akzent ? (lang ? 165 : 105) : (lang ? 105 : 68), 1); if (!VOKAL[zeichen[i + 1]]) akzent = false; }
      else if (KLINGER[c]) { ziel = KLINGER[c]; halte(62, KLINGER[c][3], c === 'z' ? 0.12 : c === 'v' ? 0.04 : 0, c === 'z' ? 3200 : 1900); }
      else if (ZISCH[c]) halte(c === 's' || c === 'S' ? 88 : 72, 0, ZISCH[c][1], ZISCH[c][0]);
      else if (PLOPP[c]) { const weich = 'bdg'.includes(c); if (danach) ziel = VOKAL[danach]; halte(weich ? 34 : 48, weich ? 0.1 : 0); halte(10, 0, weich ? 0.35 : 0.7, PLOPP[c]); if (!weich) halte(18, 0, 0, 0, 0.35); }
      else if (c === 'h') { if (danach) ziel = VOKAL[danach]; halte(55, 0.05, 0, 0, 0.4); }
      else halte(c === ' ' ? 18 : c === ',' ? 190 : 420, 0);
    });
    const n = bilder.length * SR / 200, d = new Float32Array(n), F = [500, 1500, 2500], st = [0, 0, 0, 0]; let phase = 0, vor = 0, ton = f0, zx = 0, zy = 0, zc = [0, 0, 0], y1 = [0, 0, 0, 0], y2 = [0, 0, 0, 0], ko = [];
    const pol = (f, bw) => { const c = -Math.exp(-2 * Math.PI * bw / SR), b = 2 * Math.exp(-Math.PI * bw / SR) * Math.cos(2 * Math.PI * f / SR); return [1 - b - c, b, c]; };
    for (let i = 0; i < n; i++) {
      const nr = Math.floor(i * 200 / SR), [zi, av, an, zf, ah, ak] = bilder[nr];
      if (i % 16 === 0) {
        for (let j = 0; j < 3; j++) F[j] += (zi[j] * groesse - F[j]) * 0.055;
        ko = [pol(F[0], 75), pol(F[1], 95), pol(F[2], 140), pol(3350, 260)]; if (zf) zc = pol(zf, 650);
        st[0] += (av - st[0]) * 0.13; st[1] += (an - st[1]) * 0.22; st[2] += (ah - st[2]) * 0.15;
        ton += (f0 * (1.1 - 0.24 * nr / bilder.length + 0.16 * ak) - ton) * 0.03;
      }
      phase += ton * (1 + 0.012 * Math.sin(i / SR * 31)) / SR; if (phase >= 1) phase -= 1;
      const puls = phase < 0.42 ? Math.sin(Math.PI * phase / 0.42) ** 2 : phase < 0.52 ? -0.25 * Math.sin(Math.PI * (phase - 0.42) / 0.1) : 0, r = Math.random() * 2 - 1;
      let x = (puls - vor) * 9 * st[0] + r * 0.35 * st[2] + r * 0.02 * st[0]; vor = puls;
      for (let j = 0; j < 4; j++) { const [a, b, c] = ko[j], y = a * x + b * y1[j] + c * y2[j]; y2[j] = y1[j]; y1[j] = y; x = y; }
      const z = zc[0] * r + zc[1] * zx + zc[2] * zy; zy = zx; zx = z;
      d[i] = x + z * 0.55 * st[1];
    }
    let max = 0; for (const x of d) max = Math.max(max, Math.abs(x)); for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] / (max || 1) * 1.7) * 0.6;
    return d;
  }
  const EINER = ["n'Ul", "'aIns", "tsv'aI", "dr'aI", "f'i6", "f'Ynf", "z'Eks", "z'ib@n", "'axt", "n'OIn", "ts'en", "'Elf", "tsv'9lf"], ZEHNER = ['', '', "tsv'antsIC", "dr'aIsIC", "f'I6tsIC", "f'YnftsIC"];
  function zahl(n) { if (n < 13) return EINER[n]; if (n < 20) return (n === 16 ? "z'EC" : n === 17 ? "z'ip" : EINER[n - 10]) + 'tsen'; const e = n % 10; return (e ? (e === 1 ? "'aIn" : EINER[e]) + 'Unt' : '') + ZEHNER[Math.floor(n / 10)]; }
  /* Zehn Sekunden Zeitansage. Der Ton liegt am Anfang der Schleife, also genau auf der vollen Zehnersekunde deiner Uhr. */
  function zeitansage(ctx, wann) {
    const std = wann.getHours(), min = wann.getMinutes(), sek = wann.getSeconds();
    const s = sprich(`baIm n'Ekst@n t'on Ist Es,${std === 1 ? "'aIn" : zahl(std)} 'u6,${min === 1 ? "'aIn@" : zahl(min)} min'ut${min === 1 ? '@' : '@n'} Unt,${zahl(sek)} zek'Und@n.`);
    return puffer(ctx, 10, SR, d => {
      for (let i = 0; i < 0.35 * SR; i++) { const t = i / SR; d[i] = 0.42 * Math.sin(2 * Math.PI * 1000 * t) * Math.min(1, t / 0.004, (0.35 - t) / 0.01); }
      d.set(s.subarray(0, 9 * SR), Math.max(0.5 * SR, Math.floor(9.75 * SR - s.length)));
    });
  }
  const STIMMEN = {
    gerda: ["j'A, hal'o? hir Ist g'Erda. ax, d'u bIst Es. vi S'2n, das du 'anrufst. Ic hab gerad@ k'ux@n Im 'Of@n. rUf dOx Sp'Et6 nOx mAl 'an, jA?", { f0: 205, groesse: 1.13, tempo: 1.02 }],
    herr: ["hal'o? v'er Ist dA? n'aIn, hir Ist kaIn b'Ek6. zi hab@n zIC f6v'elt. 'aUf vid6h2r@n.", { f0: 104, groesse: 0.97 }],
    amt: ["f'Ernmeld@amt, gut@n t'Ak. bIt@ v'art@n zi, bIt@ v'art@n zi.", { f0: 188, groesse: 1.1 }],
    anruf: ["hal'o? Ic bIn Es. hast du g'eStan das g'eg@n@ konts'Ert Im r'AdIo geh'2rt? v'und6bA6. alzo, bIs z'OntAk dan. tS'Ys.", { f0: 176, groesse: 1.08, tempo: 1.03 }]
  };
  const stimme = (ctx, wer) => merk(ctx, 'stimme_' + wer, () => { const s = sprich(...STIMMEN[wer].map((x, i) => i ? x : x.replace(/c/g, 'C'))); const b = ctx.createBuffer(1, s.length, SR); b.copyToChannel(s, 0); return b; });

  function leitungAuf(k, t) {
    const c = k.ctx, g = v => { const x = c.createGain(); x.gain.value = v; return x; }, f = (type, fr, q, gain = 0) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = fr; x.Q.value = q; x.gain.value = gain; return x; };
    const ein = g(1), kurz = g(1), aus = g(0.145), r = k.rauschen('rosa'), rg = g(0.012);
    ein.connect(kurz).connect(f('highpass', 300, 0.54)).connect(f('highpass', 300, 1.31)).connect(f('peaking', 1500, 0.9, 4)).connect(f('lowpass', 3400, 0.54)).connect(f('lowpass', 3400, 1.31)).connect(aus);
    aus.connect(k.aus); aus.connect(k.hall('zimmer', 0.1)); r.connect(rg).connect(ein); r.start(t);
    return { ein, kurz, aus, rauschen: r, quelle: null };
  }

  /* ---------- Zeichnung ---------- */
  const G = { hell: '#d2cfc0', licht: '#c2bfaf', grund: '#b3b0a0', mittel: '#a09d8d', dunkel: '#878475', tief: '#69665a', nacht: '#45433b' };       // Kieselgrau
  const C = { hell: '#fbf6e8', grund: '#eee5cf', dunkel: '#cfc3a8', tief: '#ab9f85' };                                                            // Elfenbein
  /* Grundform mit Lichtkante oben links und Schattenfläche unten rechts, beides auf die Form beschnitten. */
  const form = (id, d, [hell, grund, dunkel], [lx, ly] = [2, 2.6], [sx, sy] = [5, 9], innen = '') =>
    `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})"><path d="${d}" fill="${hell}"/><path d="${d}" fill="${grund}" transform="translate(${lx} ${ly})"/>${innen}<path d="M-900-900H900V900H-900Z${d}" fill-rule="evenodd" fill="${dunkel}" transform="translate(${-sx} ${-sy})"/></g>`;
  const pol = (r, w) => { const b = w * Math.PI / 180; return [r * Math.cos(b), r * Math.sin(b)]; }, P = (r, w) => pol(r, w).map(x => x.toFixed(1)).join(' ');
  const kreis = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

  const RUMPF = 'M-108-354C-138-344-160-304-166-244L-172-74C-173-50-167-28-154-13H154C167-28 173-50 172-74L166-244C160-304 138-344 108-354Z';
  const FRONT = 'M-90-361C-110-360-121-350-125-331L-165-80C-168-62-161-52-145-52H145C161-52 168-62 165-80L125-331C121-350 110-360 90-361C40-365-40-365-90-361Z';
  const SCHUERZE = 'M-167-84H167C170-54 163-30 151-12H-151C-163-30-170-54-167-84Z';
  const SCHALEN = 'M-233 118C-240 70-222 34-180 20C-125 4-60 0 0 0C60 0 125 4 180 20C222 34 240 70 233 118C195 133 150 123 120 98C112 78 97 63 78 60C40 56-40 56-78 60C-97 63-112 78-120 98C-150 123-195 133-233 118Z';
  const KAPPE = 'M-233 118C-195 133-150 123-120 98C-115 120-122 139-141 149C-166 161-204 160-221 147C-230 139-234 129-233 118Z', KAPPE_R = 'M233 118C195 133 150 123 120 98C115 120 122 139 141 149C166 161 204 160 221 147C230 139 234 129 233 118Z';
  const LR = 93, LOCH = 17.5, SCHEIBE = 114, KARTE = 66;

  const hoererSvg = p => `<path d="M-206 50L-245 45Q-252 46-251 52Q-249 58-243 58L-210 72Z" fill="${G.dunkel}"/><path d="M-206 50L-245 45Q-252 46-251 51L-212 59Z" fill="${G.licht}"/>
    ${form(p + 'kl', KAPPE, [C.hell, C.grund, C.dunkel], [2, 3], [7, 8])}${form(p + 'kr', KAPPE_R, [C.hell, C.grund, C.dunkel], [2, 3], [9, 8])}
    ${form(p + 'ho', SCHALEN, [G.hell, G.grund, G.dunkel], [1.6, 3], [6, 13], `<path d="M-228 66C-214 44-190 34-160 27C-100 12-50 9 0 9S100 12 160 27C186 33 206 42 218 58C200 50 176 46 150 41C100 31 50 28 0 28S-100 31-150 41C-186 48-210 56-228 66Z" fill="${G.licht}"/><path d="M-150 41C-172 46-190 52-204 62C-196 78-176 84-156 78C-140 72-132 56-150 41Z" fill="${G.licht}"/>`)}
    <path d="M-196 38C-184 30-166 25-146 21L-143 25C-164 30-180 36-190 43ZM-134 19C-96 12-60 9-24 8L-24 12C-60 13-96 16-132 22Z" fill="#e9e6da"/>`;

  function apparatSvg(p, gross) {
    const loecher = Array.from({ length: 10 }, (_, i) => i + 1), hin = loecher.map(n => { const [x, y] = pol(LR, loch(n)); return [n, x, y]; });
    const platte = `<circle r="121" fill="${G.dunkel}"/><path d="M${P(121, 135)}A121 121 0 0 0 ${P(121, -45)}A121 121 0 0 1 ${P(121, 135)}Z" fill="${G.hell}"/><circle r="118" fill="${G.nacht}"/><circle r="115.5" fill="${C.dunkel}"/><circle cx="1.5" cy="2" r="113.5" fill="${C.grund}"/>`;
    return `<path d="M-92-391C-50-396 50-396 92-391C107-389 114-378 122-344H-122C-114-378-107-389-92-391Z" fill="${G.mittel}"/><path d="M-92-391C-50-396 50-396 92-391C107-389 114-378 122-344H96L88-388H-88L-96-344H-122C-114-378-107-389-92-391Z" fill="${G.licht}"/><path d="M-96-390.4C-50-396 50-396 96-390.4L98-387C50-392-50-392-98-387Z" fill="${G.hell}"/><path d="M92-391C107-389 114-378 122-344H100L90-388Z" fill="${G.dunkel}"/>
      <path d="M-94-381C-46-386 46-386 94-381L106-346H-106Z" fill="${G.tief}"/><path d="M-94-381C-46-386 46-386 94-381L97-373C48-378-48-378-97-373Z" fill="${G.nacht}"/>
      <g class="stoessel">${[-66, 66].map(x => `<path d="M${x - 10}-376q0-7 7-7h6q7 0 7 7v28h-20z" fill="${C.grund}"/><path d="M${x + 4}-383q6 1 6 7v28h-7v-30q0-4-2-5z" fill="${C.dunkel}"/>`).join('')}</g>
      ${form(p + 'ru', RUMPF, [G.licht, G.mittel, G.tief], [3, 2], [13, 0], `<path d="M0-400H200V0H0Z" fill="${G.dunkel}"/>`)}
      <path d="M-150-14H150L144-1H-144Z" fill="${C.dunkel}"/><path d="M-150-14H66L60-1H-144Z" fill="${C.grund}"/>
      ${form(p + 'su', SCHUERZE, [G.grund, G.mittel, G.dunkel], [2, 0], [22, 3])}
      ${form(p + 'fr', FRONT, [G.hell, 'url(#' + p + 'fv)', G.mittel], [2.4, 2.6], [7, 0], `<path d="M70-400H200V0H128Z" fill="${G.grund}" opacity=".55"/><g class="grifflicht"><path d="M-140-380H170V-352C120-338 90-344 60-346C20-349-20-349-60-346C-90-344-112-338-140-318Z" fill="${G.dunkel}" opacity=".55"/></g>`)}
      <path d="M-160-66C-157-56-153-52-145-52H92L92-55H-143C-151-55-155-59-157-70Z" fill="${G.hell}"/>
      <g transform="translate(0 -212)">${platte}
        ${gross ? `<g font-size="23" font-weight="700" text-anchor="middle" fill="#26241f" aria-hidden="true">${hin.map(([n, x, y]) => `<text x="${x.toFixed(1)}" y="${(y + 8.2).toFixed(1)}">${n % 10}</text>`).join('')}</g>` : ''}
        <g class="scheibe"><path class="platte" d="${kreis(0, 0, SCHEIBE)}${hin.map(([, x, y]) => kreis(+x.toFixed(2), +y.toFixed(2), LOCH)).join('')}" fill-rule="evenodd" fill="${gross ? '#d9dcd2' : '#a7a596'}" fill-opacity="${gross ? '.74' : '1'}"/>
          ${gross ? '' : `<circle r="${KARTE}" fill="${C.hell}"/>`}</g>
        ${gross ? `<path d="M${P(113.6, 172)}A113.6 113.6 0 0 1 ${P(113.6, -80)}L${P(110.8, -80)}A110.8 110.8 0 0 0 ${P(110.8, 172)}Z" fill="#fff" opacity=".9"/><path d="M${P(114, 100)}A114 114 0 0 0 ${P(114, -14)}L${P(111, -14)}A111 111 0 0 1 ${P(111, 100)}Z" fill="${G.dunkel}" opacity=".6"/>
        <g class="raender">${hin.map(([n]) => `<g data-n="${n}"><path d="${kreis(0, 0, LOCH)}${kreis(1.6, 2.2, LOCH - 1.2)}" fill-rule="evenodd" fill="#6f6d62"/><path d="M${P(LOCH, 100)}A${LOCH} ${LOCH} 0 0 0 ${P(LOCH, -10)}L${P(LOCH + 2.2, -10)}A${LOCH + 2.2} ${LOCH + 2.2} 0 0 1 ${P(LOCH + 2.2, 100)}Z" fill="#fff" opacity=".9"/></g>`).join('')}</g>
        <g class="karte"><circle r="${KARTE + 3}" fill="${G.dunkel}"/><circle r="${KARTE + 1.4}" cx="1" cy="1.4" fill="#fff"/><circle r="${KARTE}" fill="#f7f1e0"/><path d="${kreis(0, 0, KARTE)}${kreis(-1.6, -3, KARTE - 1)}" fill-rule="evenodd" fill="#dfd3b6"/>
          <path d="M-46-11.4H46V-10.4H-46ZM-46 13.6H46V14.6H-46Z" fill="#a99e86"/><g font-size="13" font-weight="650" fill="#26241f">${[['Zeit', '119'], ['Kino', '3 18 55'], ['Gerda', '4 72 06']].map(([a, b], i) => `<text x="-45" y="${-18.5 + i * 25}">${a}</text><text x="45" y="${-18.5 + i * 25}" text-anchor="end">${b}</text>`).join('')}</g>
          <path d="M-60.5-3.2a3.2 3.2 0 1 0 .1 0ZM60.5-3.2a3.2 3.2 0 1 0 .1 0Z" fill="${G.dunkel}"/></g>
        <g class="ziffern">${hin.map(([n, x, y]) => `<g class="ziffer" data-n="${n}" role="button" tabindex="${n === 1 ? 0 : -1}" aria-label="Ziffer ${n % 10} wählen"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="22.2" fill="transparent"/><circle class="fokus" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="19.6" fill="none" stroke="#1b1712" stroke-width="3.5"/></g>`).join('')}</g>
        <circle class="finger" r="14" fill="#1b1712" opacity="0"/>` : ''}
        <path d="M${P(66, 15)}L${P(80, 21)}L${P(122, 29)}L${P(125, 48)}L${P(112, 47)}Z" fill="#000" opacity=".22"/>${form(p + 'st', `M${P(64, 12)}Q${P(68, 17)} ${P(76, 19)}L${P(121, 27)}L${P(124, 45)}Q${P(114, 45)} ${P(106, 41)}Z`, ['#d9dcdb', '#9b9f9f', '#6b6f70'], [1.6, 2.6], [1, 5])}<path d="M${P(121, 27)}L${P(128, 28)}L${P(130, 44)}L${P(124, 45)}Z" fill="#55595a"/>
      </g>`;
  }

  const BLEISTIFT = ['M10 3C3 4 2 27 10 27S18 4 9 3', 'M4 10L11 3V27', 'M3 9C4 1 16 1 15 9C14 16 6 21 3 27H17', 'M4 5C8 1 16 2 14 9C13 13 9 14 8 14C13 14 17 17 15 23C13 28 5 28 3 24', 'M11 3L3 18H17M13 11V28', 'M15 3H6L5 13C9 10 16 12 15 20C14 28 5 28 3 24', 'M14 4C7 6 3 14 4 21C5 28 15 28 15 20C15 14 7 13 4 20', 'M3 4H16C12 11 9 19 8 27M6 15H14', 'M10 14C4 11 4 3 10 3S16 11 10 14C2 17 3 27 10 27S18 17 10 14', 'M15 9C14 3 4 3 4 10C4 16 13 16 15 9C15 16 13 23 9 27'];
  const ZETTEL = 'M0 0H150V176H0Z';

  function aufbau(buehne, k) {
    const ruhig = matchMedia('(prefers-reduced-motion:reduce)'), p = X + '-';
    buehne.innerHTML = `<div class="szene"><svg viewBox="0 0 740 530" role="group" aria-label="Wählscheibentelefon">
      <defs><linearGradient id="${p}fv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bbb8a8"/><stop offset="1" stop-color="#aeab9b"/></linearGradient></defs>
      <path class="schatten" fill="rgba(0,0,0,.22)"/><path class="hoererschatten" fill="rgba(0,0,0,.22)" opacity="0"/>
      <g class="schnur" fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="${G.tief}" stroke-width="7"/><path stroke="${G.tief}" stroke-width="14.5"/><path stroke="${G.grund}" stroke-width="5.4"/><path stroke="${G.hell}" stroke-width="2"/></g>
      <g class="apparat">${apparatSvg(p, true)}</g>
      <g class="zettel"></g>
      <g class="hoerer" role="button" tabindex="0" aria-label="Hörer abnehmen"><path class="greif" d="M-262 0Q0-60 250 0V165H100V70H-100V165H-262Z" fill="transparent"/>${hoererSvg(p)}<path class="fokus" d="${SCHALEN}" fill="none" stroke="#1b1712" stroke-width="4"/></g>
    </svg><button type="button" class="knopf klingel">Klingeln lassen</button><p class="ansage" role="status"></p></div>`;
    const $ = s => buehne.querySelector(s), szene = $('.szene'), svg = $('svg'), hoerer = $('.hoerer'), wahl = $('.ziffern'), scheibe = $('.scheibe'), karte = $('.karte'), finger = $('.finger'), stoessel = $('.stoessel'), ansage = $('.ansage'), klingel = $('.klingel');
    const raender = [...buehne.querySelectorAll('.raender g')], ziffern = [...buehne.querySelectorAll('.ziffer')], schnur = [...buehne.querySelectorAll('.schnur path')];

    /* Zustand */
    let mass = {}, pose = {}, tween = null, ab = false, phase = '', leitung = null, uhr = null;
    let winkel = 0, leer = 0, lauf = null, zieh = null, griff = null, folge = [], automat = null, amAnschlag = false, zahnrest = 0;
    let bildLaeuft = false, ruettel = 0, rufe = 0, rufton = null, letzter = 0;
    const notiz = [];                                                        // { nr, marke } je Verbindung, bleibt bei ruhe() stehen

    /* ----- Anordnung: breit steht der abgenommene Hörer links am Gerät, schmal schwebt er über der Gabel ----- */
    function layout() {
      const w = buehne.clientWidth || 665, schmal = w < 560, voll = schmal ? Math.max(360, innerWidth) : 740, h = schmal ? 476 : 530, gr = schmal ? 1 : 1.07, cx = schmal ? voll / 2 : 404, fuss = h - 9;
      if (mass.schmal === schmal && mass.voll === voll) return;
      mass = { schmal, voll, h, gr, cx, fuss, auf: { x: cx, y: fuss - 428 * gr, w: 0 }, weg: schmal ? { x: cx - 8, y: fuss - 470, w: -4 } : { x: 52, y: fuss - 266 * gr, w: -70 } };
      szene.classList.toggle('schmal', schmal); svg.setAttribute('viewBox', `0 0 ${voll} ${h}`);
      $('.apparat').setAttribute('transform', `translate(${cx} ${fuss}) scale(${gr})`);
      $('.schatten').setAttribute('d', `M${cx - 146 * gr} ${fuss - 5}H${cx + 150 * gr}L${cx + (schmal ? 190 : 224)} ${fuss + 7}H${cx - 128 * gr}Z` + (schmal ? '' : `M604 ${fuss - 4}H730L752 ${fuss + 6}H612Z`));
      $('.hoererschatten').setAttribute('d', `M92 ${fuss - 3}H160L246 ${fuss + 7}H100Z`);
      pose = { ...(ab ? mass.weg : mass.auf) }; tween = null; seil.neu(); zettel(); zeichne();
    }

    /* ----- Spiralschnur: eine Kette aus Punkten mit Gewicht, die auf dem Tisch liegen bleibt ----- */
    const seil = (() => {
      const N = 34, q = Array.from({ length: N }, () => ({ x: 0, y: 0, a: 0, b: 0 })); let still = 0;
      const enden = () => {
        const b = pose.w * Math.PI / 180, dreh = (x, y) => (x *= mass.gr, y *= mass.gr, [pose.x + x * Math.cos(b) - y * Math.sin(b), pose.y + x * Math.sin(b) + y * Math.cos(b)]);
        const spitze = dreh(-247, 51), zieher = dreh(-263, 58), u = klemme(-pose.w / 70, 0, 1), boden = mass.fuss - 9;      // Tülle, ein Stück glattes Kabel, dann die Wendel
        const bei = (o, dy) => [o[0], Math.min(o[1] + dy, boden)]; return [bei(dreh(misch(-268, -246, u), misch(82, 26, u)), 0), [mass.cx - 146 * mass.gr, mass.fuss - 20], spitze, bei(zieher, 0)];
      };
      const fern = () => klemme(Math.hypot(pose.x - mass.auf.x, pose.y - mass.auf.y) / 330, 0, 1);
      function schritt() {
        const [[ax, ay], [bx, by]] = enden(), L = Math.max(Math.hypot(ax - bx, ay - by) * 1.02, misch(500, 262, fern())), s = L / (N - 1), boden = mass.fuss - 8; let weg = 0;
        for (const o of q) { const vx = (o.x - o.a) * 0.93, vy = (o.y - o.b) * 0.93; o.a = o.x; o.b = o.y; o.x += vx; o.y += vy + 0.34; }
        for (let r = 0; r < 26; r++) {
          q[0].x = ax; q[0].y = ay; q[N - 1].x = bx; q[N - 1].y = by;
          for (let i = 1; i < N; i++) { const u = q[i - 1], v = q[i], dx = v.x - u.x, dy = v.y - u.y, d = Math.hypot(dx, dy) || 1, f = (d - s) / d / 2; u.x += dx * f; u.y += dy * f; v.x -= dx * f; v.y -= dy * f; }
          for (let i = 4; i < N; i++) { const u = q[i - 4], v = q[i], dx = v.x - u.x, dy = v.y - u.y, d = Math.hypot(dx, dy) || 1; if (d < 3.55 * s) { const f = (d - 3.55 * s) / d * 0.16; u.x += dx * f; u.y += dy * f; v.x -= dx * f; v.y -= dy * f; } }
          for (const o of q) if (o.y > boden) { o.y = boden; o.x += (o.a - o.x) * 0.4; }
        }
        for (const o of q) weg = Math.max(weg, Math.abs(o.x - o.a) + Math.abs(o.y - o.b));
        still = weg < 0.06 ? still + 1 : 0; return still < 12;
      }
      function zeichnen() {
        const [[ax, ay], , [sx, sy], [mx, my]] = enden(), z = x => x.toFixed(1); let d = `M${z(ax)} ${z(ay)}`; for (let i = 1; i < N; i++) d += `L${z(q[i].x)} ${z(q[i].y)}`;
        schnur[0].setAttribute('d', `M${z(sx)} ${z(sy)}Q${z(mx)} ${z(my)} ${z(ax)} ${z(ay)}` + `M${z(q[N - 2].x)} ${z(q[N - 2].y)}L${z(q[N - 1].x + 20)} ${z(q[N - 1].y)}`); schnur[1].setAttribute('d', d);
        let ringe = '', glanz = '', rest = 0;
        for (let i = 1; i < N; i++) { const u = q[i - 1], v = q[i], dx = v.x - u.x, dy = v.y - u.y, l = Math.hypot(dx, dy) || 1, tx = dx / l, ty = dy / l; let nx = -ty, ny = tx; if (nx + ny > 0) { nx = -nx; ny = -ny; }
          for (; rest < l; rest += 7.6) { const x = u.x + tx * rest, y = u.y + ty * rest, e = (nx * 6.4 + tx * 1.6), f = (ny * 6.4 + ty * 1.6); ringe += `M${z(x + e)} ${z(y + f)}L${z(x - e)} ${z(y - f)}`; glanz += `M${z(x + e - 0.7)} ${z(y + f - 0.7)}L${z(x + e * 0.25 - 0.7)} ${z(y + f * 0.25 - 0.7)}`; } rest -= l; }
        schnur[2].setAttribute('d', ringe); schnur[3].setAttribute('d', glanz);
      }
      return { schritt, zeichnen, neu() { const [[ax, ay], [bx, by]] = enden(); q.forEach((o, i) => { const u = i / (N - 1); o.x = o.a = misch(ax, bx, u) - Math.sin(Math.PI * u) * 60; o.y = o.b = misch(ay, by, u); }); still = 0; for (let i = 0; i < 420 && schritt(); i++); } };
    })();

    function zettel() {
      const g = $('.zettel'), { schmal, fuss, cx } = mass, zeilen = schmal ? notiz.slice(-1) : notiz.slice(-3);
      const schreib = (n, y, letzte) => { const eng = n.nr.length > 6 ? 0.62 : 0.86; return `<g transform="translate(${schmal ? 12 : 15} ${y}) scale(${eng} .86)" stroke="${letzte ? '#2b2922' : '#8b8576'}" stroke-width="2.7" fill="none" stroke-linecap="round" stroke-linejoin="round">${[...n.nr].map((z, i) => `<path class="${letzte && i === n.nr.length - 1 && n.frisch ? 'frisch' : ''}" pathLength="1" d="${BLEISTIFT[z]}" transform="translate(${i * 21 + (i % 2)} ${i % 3 - 1})"/>`).join('')}${n.marke === 'besetzt' ? `<path d="M-4 17L${n.nr.length * 21 + 2} 12" stroke="#c0321c"/>` : n.marke === 'da' ? `<path d="M${n.nr.length * 21 + 5} 17l5 7 9-17" stroke="#2c6e3f"/>` : ''}</g>`; };
      g.innerHTML = schmal
        ? `<g transform="translate(${cx - 168} ${fuss - 58}) rotate(-1)">${form(p + 'ze', 'M0 0H176V60H0Z', ['#fffdf6', '#fbf5e4', '#e3d9c1'], [2, 2], [3, 3])}${zeilen.map(n => schreib(n, 9, true)).join('')}<text class="stand" x="14" y="${zeilen.length ? 52 : 36}" font-size="${zeilen.length ? 14 : 16}" font-weight="600" fill="#5d584b"></text></g>`
        : `<g transform="translate(594 ${fuss - 180}) rotate(2.5)"><path d="M6 172L146 176L150 183L10 180Z" fill="#8d8571"/>${form(p + 'ze', ZETTEL, ['#fffdf6', '#fbf5e4', '#e3d9c1'], [2, 2], [4, 3], `<path d="M0 0H150V22H0Z" fill="#7c2b17"/><path d="M0 22H150V24H0ZM12 66H138V67.2H12ZM12 104H138V105.2H12ZM12 142H138V143.2H12Z" fill="#cdc2a6"/>`)}${zeilen.map((n, i) => schreib(n, 37 + i * 38, i === zeilen.length - 1)).join('')}<text class="stand" x="14" y="162" font-size="16" font-weight="600" fill="#5d584b"></text></g>`;
      stand();
    }
    const STAND = { waehlton: 'Wählton', wahl: 'wählt', freiton: 'Freiton', besetzt: 'besetzt', zeit: 'Zeitansage', da: 'verbunden', klingelt: 'Es klingelt', erst: 'Erst auflegen' };
    function stand(neu) { if (neu !== undefined) { phase = neu; ansage.textContent = STAND[neu] || ''; } const t = $('.stand'); if (t) t.textContent = STAND[phase] || ''; }

    /* ----- Bild ----- */
    function zeichne() {
      const j = ruettel > performance.now() && !ruhig.matches ? 1 : 0;
      hoerer.setAttribute('transform', `translate(${(pose.x + j * zufall(-1.1, 1.1)).toFixed(2)} ${(pose.y + j * zufall(-1.6, 0)).toFixed(2)}) rotate(${(pose.w + j * zufall(-0.25, 0.25)).toFixed(2)}) scale(${mass.gr})`);
      const fern = klemme(Math.hypot(pose.x - mass.auf.x, pose.y - mass.auf.y) / 14, 0, 1);
      stoessel.setAttribute('transform', `translate(0 ${((1 - fern) * 9).toFixed(1)})`);
      $('.grifflicht').setAttribute('opacity', 1 - klemme((mass.auf.y - pose.y) / 40 + Math.abs(pose.x - mass.auf.x) / 90, 0, 1));
      $('.hoererschatten').setAttribute('opacity', mass.schmal ? 0 : klemme(1 - Math.hypot(pose.x - mass.weg.x, pose.y - mass.weg.y) / 60, 0, 1));
      scheibe.setAttribute('transform', `rotate(${winkel.toFixed(2)})`); karte.setAttribute('transform', `rotate(${winkel.toFixed(2)})`);
      raender.forEach(r => r.setAttribute('transform', `translate(${P(LR, loch(+r.dataset.n) + winkel)})`));
      if (automat && automat.a !== undefined) { const [x, y] = pol(LR, loch(automat.n) + winkel); finger.setAttribute('cx', x); finger.setAttribute('cy', y); finger.setAttribute('opacity', 0.5); } else finger.setAttribute('opacity', 0);
      seil.zeichnen();
    }
    function los() { letzter = performance.now(); if (bildLaeuft) return; bildLaeuft = true; k.bild((s, d) => { const weiter = schritt(Math.min(d, 0.05)); zeichne(); return (bildLaeuft = weiter); }); }
    function schritt(dt) {
      const jetzt = performance.now(); let weiter = false;
      if (tween) { const u = klemme((jetzt - tween.t0) / tween.dauer, 0, 1), e = tween.fall ? 1 - Math.pow(1 - Math.pow(u, 1.7), 1.15) : 1 - Math.pow(1 - u, 3), h = Math.sin(Math.PI * e) * tween.hub;
        pose = { x: misch(tween.von.x, tween.nach.x, e), y: misch(tween.von.y, tween.nach.y, e) - h, w: misch(tween.von.w, tween.nach.w, e) }; if (u >= 1) { const f = tween.fertig; tween = null; f && f(); } weiter = true; }
      if (automat && automat.a !== undefined) { const u = klemme((jetzt - automat.t0) / automat.dauer, 0, 1); winkel = automat.a * zug(u); weiter = true; }
      else if (lauf) { winkel = Math.max(0, lauf.a - TEMPO * (jetzt - lauf.t0) / 1000); weiter = true; }
      else if (griff && griff.haelt) { folgen(dt); weiter = true; }
      for (let i = ruhig.matches ? 80 : 2, r = true; i-- && r;) { r = seil.schritt(); weiter = weiter || r; }
      return weiter || !!griff || !!zieh || ruettel > jetzt;
    }

    /* ----- Wählen von Hand: Die Scheibe hängt am Finger, vorwärts frei, rückwärts höchstens so schnell, wie der Regler erlaubt ----- */
    function folgen(dt) {
      const ende = anschlag(griff.n), soll = klemme(griff.zug, 0, ende), vor = winkel;
      if (soll > winkel) {
        winkel = Math.min(soll, winkel + 1500 * dt); const w = winkel - vor; leer = Math.min(LEER, leer + w); zahnrest += w;
        const z = Math.min(7, Math.floor(zahnrest / ZAHN)), tempo = w / Math.max(dt, 0.008); zahnrest -= z * ZAHN;
        for (let i = 0; i < z; i++) zahn(k, k.jetzt + 0.004 + i * dt / z, klemme(0.2 + tempo / 900, 0.22, 0.75) * (0.85 + 0.3 * winkel / 300));
        if (winkel >= ende - 0.01 && !amAnschlag) { amAnschlag = true; stopp(k, k.jetzt + 0.006, klemme(0.35 + tempo / 700, 0.4, 1)); }
      } else if (soll < winkel - 0.2) {
        winkel = Math.max(soll, winkel - TEMPO * dt); const w = vor - winkel; if (winkel < ende - 6) amAnschlag = false;
        for (let m = Math.floor(vor / SCHRITT); m > 0 && m * SCHRITT > winkel; m--) if (m * SCHRITT <= vor && leer - (vor - m * SCHRITT) <= 0.35 * SCHRITT) { griff.schon++; if (griff.schon === 1) ersterImpuls(); zahn(k, k.jetzt + 0.004, 1.1); }
        leer = Math.max(0, leer - w);
      }
      kurzschluss(winkel > 0.5);
    }
    function ablaufen(schon = 0) {                                           // loslassen: ab hier bestimmt der Regler das Tempo
      const a = winkel, { dauer, impulse: z } = ruecklauf(k, k.jetzt + 0.012, a, leer);
      lauf = { a, t0: performance.now() + 12 }; amAnschlag = false; los();
      if (!schon && z.length) k.nach(z[0] + 0.012, ersterImpuls);
      k.nach(dauer + 0.02, () => { lauf = null; winkel = 0; leer = 0; zahnrest = 0; kurzschluss(false); const n = schon + z.length; if (n) ziffer(n % 10); weiter(); los(); });
    }
    function weiter() {                                                      // Scheibe steht: wartender Finger oder nächste Ziffer aus der Folge
      if (griff && !griff.haelt) { griff.haelt = true; griff.schon = 0; los(); }
      else if (folge.length && !automat && !lauf && !griff) automatisch(folge.shift());
    }
    function automatisch(n) {
      if (automat || lauf || griff) { if (folge.length < 14) folge.push(n); return; }
      const a = anschlag(n), dauer = 0.2 + a / 900, t = k.jetzt + 0.012;
      automat = { n, a, dauer: dauer * 1000, t0: performance.now() + 12 }; leer = LEER; kurzschluss(true); aufziehen(k, t, a, dauer); stopp(k, t + dauer, 0.8); los();
      k.nach(dauer + 0.075, () => { winkel = a; automat = null; ablaufen(); });
    }

    /* ----- Hörer ----- */
    function hinlegen(auf, dauer) {
      const nach = auf ? mass.auf : mass.weg; if (ruhig.matches) dauer = 0.12;
      tween = { von: { ...pose }, nach, dauer: dauer * 1000, t0: performance.now(), fall: auf, hub: ruhig.matches || mass.schmal ? 0 : auf ? 34 : 26, fertig: auf ? einhaengen : null }; los();
    }
    function abheben() {
      if (ab) return; ab = true; hoerer.setAttribute('aria-label', 'Hörer auflegen'); const t = k.jetzt + 0.012; gabel(k, t, true); planUhr(null);
      leitung = leitungAuf(k, t + 0.02); kurzschluss(winkel > 0.5);
      if (rufe) { rufe = 0; ruettel = 0; if (rufton) { rufton.g.gain.setTargetAtTime(0, t, 0.02); rufton = null; } stand('da'); planUhr(0.7, () => rede('anruf')); }
      else { stand(''); planUhr(0.32, () => { stand('waehlton'); linie('waehlton'); planUhr(24, besetzt); }); }
    }
    function einhaengen() {
      if (!ab) { auflegen(k, k.jetzt + 0.008, 0.45); return; }
      ab = false; hoerer.setAttribute('aria-label', 'Hörer abnehmen'); const t = k.jetzt + 0.008; auflegen(k, t); folge = []; const n = notiz.at(-1); if (n) { n.offen = false; n.frisch = false; }
      if (leitung) { leitung.aus.gain.setTargetAtTime(0, t, 0.004); leitung.quelle?.q.stop(t + 0.1); leitung.rauschen.stop(t + 0.1); leitung = null; }
      stand(''); planUhr(40, klingeln);
    }
    function planUhr(s, fn) { uhr && uhr(); uhr = s == null ? null : k.nach(s, fn); }

    /* ----- Amt ----- */
    function kurzschluss(zu) { if (leitung && leitung.zu !== zu) { leitung.zu = zu; leitung.kurz.gain.setTargetAtTime(zu ? 0 : 1, k.jetzt, 0.002); } }          // der Arbeitskontakt schließt den Hörer kurz, solange die Scheibe läuft
    function linie(b, { ab: von = 0, t = k.jetzt + 0.01, einmal = false, pegel = 1 } = {}) {
      if (!leitung) return; if (leitung.quelle) { leitung.quelle.g.gain.setTargetAtTime(0, t - 0.005, 0.003); leitung.quelle.q.stop(t + 0.05); leitung.quelle = null; }
      if (b) leitung.quelle = spiele(k, typeof b === 'string' ? hoerton(k.ctx, b) : b, t, pegel, { ziel: leitung.ein, schleife: !einmal, ab: von });
    }
    const knacken = (n = 1) => { if (leitung) for (let i = 0; i < n; i++) { const t = k.jetzt + 0.02 + i * zufall(0.035, 0.07); k.stoss({ t, dauer: 0.008, freq: zufall(900, 1900), q: 0.8, pegel: zufall(0.12, 0.3), ziel: leitung.ein }); } };       // Wähler drehen sich im Amt
    function ersterImpuls() { if (ab && phase === 'waehlton') { linie(null); stand('wahl'); planUhr(9, besetzt); } }
    function ziffer(z) {
      if (!ab || phase !== 'wahl') return;
      let n = notiz.at(-1); if (!n || !n.offen) { n = { nr: '', marke: '', offen: true }; notiz.push(n); if (notiz.length > 3) notiz.shift(); }
      n.nr += z; n.frisch = true; zettel(); knacken(2 + Math.floor(Math.random() * 3)); const ziel = wohin(n.nr);
      planUhr(ziel ? 1 : 9, () => { n.offen = false; n.frisch = false; knacken(4); ziel ? ziel(n) : besetzt(); });
    }
    function wohin(nr) {
      if (nr === '119') return zeit;
      if (/^11/.test(nr)) return nr.length < 3 ? null : n => { stand('da'); marke(n, 'da'); rede('amt'); };
      if (nr.length < (nr[0] === '0' ? 9 : 5)) return null;
      if (nr === '47206') return n => freiton(2.5, 'gerda', n);
      const rest = [...nr].reduce((s, z) => s + +z, 0) % 3;
      return nr === '31855' || rest === 0 ? besetzt : rest === 1 ? n => freiton(6.6, 'herr', n) : n => freiton(31, null, n);
    }
    function marke(n, m) { if (n) { n.marke = m; n.frisch = false; zettel(); } }
    function besetzt(n) { if (!ab) return; const x = n || notiz.at(-1); if (x) { x.offen = false; if (n) x.marke = 'besetzt'; } stand('besetzt'); if (n) marke(n, 'besetzt'); linie('besetzt'); planUhr(null); }
    function freiton(dauer, wer, n) { stand('freiton'); linie('freiton'); planUhr(dauer, () => { if (!wer) return besetzt(); marke(n, 'da'); stand('da'); linie(null); knacken(2); planUhr(0.55, () => rede(wer)); }); }
    function rede(wer) { const b = stimme(k.ctx, wer); linie(b, { einmal: true, pegel: 1.6 }); planUhr(b.duration + 0.9, () => { knacken(2); planUhr(0.5, besetzt); }); }
    /* Die Ansage läuft im Takt deiner Uhr: Man kommt mittendrin dazu, und der Ton fällt auf die volle Zehnersekunde. */
    function zeit(n, ab0) {
      stand('zeit'); marke(n, 'da'); const jetzt = Date.now(), rest = ab0 ?? 10 - (jetzt / 1000 % 10); let t = k.jetzt + 0.03, wann = new Date(Math.round(jetzt / 1000 + rest) * 1000); if (ab0 !== undefined) wann = new Date(Math.ceil(jetzt / 10000) * 10000);
      linie(zeitansage(k.ctx, wann), { t, ab: 10 - rest, einmal: true, pegel: 1.6 });
      const folgeAnsage = () => { t += t0; t0 = 10; wann = new Date(+wann + 10000); linie(zeitansage(k.ctx, wann), { t, einmal: true, pegel: 1.6 }); planUhr(Math.max(1, t - k.jetzt + 9), folgeAnsage); }; let t0 = rest;
      planUhr(Math.max(0, rest - 0.6), folgeAnsage);
    }

    /* ----- Ankommender Anruf ----- */
    function klingeln() {
      if (ab) { ansage.textContent = STAND.erst; const s = $('.stand'); if (s) s.textContent = STAND.erst; k.nach(1.6, () => stand()); return; }
      if (rufe) return; rufe = 1; stand('klingelt');
      const runde = () => { if (!rufe) return; if (rufe++ > 6) { rufe = 0; stand(''); return; } rufton = spiele(k, laeuten(k.ctx), k.jetzt + 0.02, 0.8, { tempo: zufall(0.997, 1.003) }); ruettel = performance.now() + 1050; los(); planUhr(5, runde); };
      runde();
    }

    /* ----- Zeiger ----- */
    const ort = (e, el) => { const m = el.getScreenCTM().inverse(); return new DOMPoint(e.clientX, e.clientY).matrixTransform(m); };
    hoerer.addEventListener('pointerdown', e => {
      if (e.button || zieh) return; hoerer.setPointerCapture(e.pointerId); const o = ort(e, svg); tween = null; zieh = { id: e.pointerId, x: o.x, y: o.y, von: { ...pose }, weit: false, war: ab }; los();
    });
    hoerer.addEventListener('pointermove', e => {
      if (!zieh || e.pointerId !== zieh.id) return; const o = ort(e, svg), dx = o.x - zieh.x, dy = o.y - zieh.y; if (!zieh.weit && Math.hypot(dx, dy) < 6) return; zieh.weit = true;
      const x = zieh.von.x + dx, y = Math.min(zieh.von.y + dy, mass.weg.y + 20), fern = Math.hypot(x - mass.auf.x, y - mass.auf.y), u = klemme((fern - 20) / 230, 0, 1);
      if (!ab && fern < 14) pose = { ...mass.auf, y: mass.auf.y - fern / 3 }; else { if (!ab) abheben(); pose = { x, y: Math.abs(x - mass.auf.x) < 170 ? Math.min(y, mass.auf.y) : y, w: mass.weg.w * u }; }
      if (ab && zieh.war !== null && fern < 9) { pose = { ...mass.auf }; einhaengen(); zieh.war = null; } los();
    });
    const hoererLos = e => {
      if (!zieh || e.pointerId !== zieh.id) return; const { weit, war } = zieh; zieh = null;
      if (!weit && e.type === 'pointercancel') return hinlegen(!ab, 0.3);
      if (!weit) return umlegen();
      if (war === null) return; const fern = Math.hypot(pose.x - mass.auf.x, pose.y - mass.auf.y); hinlegen(!ab || fern < (war ? 130 : 34), 0.34);
    };
    hoerer.addEventListener('pointerup', hoererLos); hoerer.addEventListener('pointercancel', hoererLos);
    function umlegen() { if (ab) hinlegen(true, 0.5); else { abheben(); hinlegen(false, 0.62); } }

    const winkelVon = o => Math.atan2(o.y, o.x) * 180 / Math.PI;
    wahl.addEventListener('pointerdown', e => {
      if (e.button || griff) return; const el = e.target.closest('.ziffer'); if (!el) return;
      wahl.setPointerCapture(e.pointerId); fokus(+el.dataset.n, false); const o = ort(e, wahl);
      griff = { id: e.pointerId, n: +el.dataset.n, w: winkelVon(o), zug: 0, schon: 0, seit: performance.now(), weg: 0, x: o.x, y: o.y, haelt: !lauf && !automat && !folge.length }; los();
    });
    wahl.addEventListener('pointermove', e => {
      if (!griff || e.pointerId !== griff.id) return; const o = ort(e, wahl), w = winkelVon(o); let d = w - griff.w; d -= 360 * Math.round(d / 360); griff.w = w;
      griff.zug = klemme(griff.zug + d, -20, anschlag(griff.n) + 25); griff.weg = Math.max(griff.weg, Math.hypot(o.x - griff.x, o.y - griff.y));
    });
    const scheibeLos = e => {
      if (!griff || e.pointerId !== griff.id) return; const g = griff; griff = null;
      const getippt = e.type === 'pointerup' && g.weg < 9 && performance.now() - g.seit < 600;
      if (!g.haelt) { if (getippt || g.zug > 0.8 * anschlag(g.n)) automatisch(g.n); return; }
      if (getippt && winkel < 9) { winkel = 0; automatisch(g.n); } else if (winkel > 0.5 || g.schon) ablaufen(g.schon); else { winkel = 0; kurzschluss(false); weiter(); }
    };
    wahl.addEventListener('pointerup', scheibeLos); wahl.addEventListener('pointercancel', scheibeLos);
    klingel.addEventListener('click', klingeln);

    /* ----- Tastatur: Zifferntasten überall am Gerät, Pfeile auf der Scheibe ----- */
    function fokus(n, holen = true) { ziffern.forEach(z => z.setAttribute('tabindex', +z.dataset.n === n ? 0 : -1)); if (holen) ziffern[n - 1].focus(); }
    szene.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; const z = e.target.closest?.('.ziffer'), knopf = e.key === 'Enter' || e.key === ' ';
      if (/^[0-9]$/.test(e.key)) { e.preventDefault(); if (!e.repeat) automatisch(+e.key || 10); }
      else if (e.target === hoerer && knopf) { e.preventDefault(); if (!e.repeat && !zieh) umlegen(); }
      else if (z && knopf) { e.preventDefault(); if (!e.repeat) automatisch(+z.dataset.n); }
      else if (z && /^Arrow/.test(e.key)) { e.preventDefault(); fokus((+z.dataset.n - 1 + (e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? 1 : 9)) % 10 + 1); }
    });

    new ResizeObserver(layout).observe(buehne); layout();

    return {
      async vorfuehren() {
        automat = null; await k.warte(0.2); umlegen(); await k.warte(2.3);
        for (const n of [1, 1, 9]) { automatisch(n); await k.warte(0.2 + anschlag(n) / 900 + 0.1 + (n + 2) / 10 + 0.12); }
        planUhr(null); await k.warte(0.45); const n = notiz.at(-1); if (n) n.offen = false; knacken(3); zeit(n, 3.9);
        await k.warte(4.6); umlegen(); await k.warte(1.1); planUhr(null);
      },
      ruhe() {
        uhr = null; leitung = null; rufton = null; rufe = 0; ruettel = 0; ab = false; tween = null; zieh = null; griff = null; lauf = null; automat = null; folge = []; winkel = 0; leer = 0; zahnrest = 0; amAnschlag = false; bildLaeuft = false;
        hoerer.setAttribute('aria-label', 'Hörer abnehmen'); const n = notiz.at(-1); if (n) { n.offen = false; n.frisch = false; }
        pose = { ...mass.auf }; stand(''); zettel(); seil.neu(); zeichne();
      }
    };
  }

  Museum.exponat({
    id: X, name: 'Wählscheibentelefon', zeit: 'In westdeutschen Wohnungen von 1963 bis etwa 1988',
    bedienung: 'Nimm den Hörer ab und zieh die Scheibe mit dem Finger im Loch bis zum Anschlag, oder tippe die Ziffern an. In der Mitte stehen drei Nummern: Bei zweien meldet sich jemand.',
    schild: {
      was: 'Der Fernsprechtischapparat 61 löste 1963 das schwere Bakelittelefon W 48 ab. Er gehörte der Bundespost, zu Hause stand er nur zur Miete, und wegen seiner Farbe Kieselgrau hieß er bald „Graue Maus“. Über 20 Millionen Stück wurden gebaut, und für viele Familien war es das erste eigene Telefon: 1963 hatten 19 Prozent der westdeutschen Haushalte einen Anschluss, 1984 waren es 88.',
      ende: 'Ab November 1976 lieferte die Bundespost Telefone mit Tasten aus, gegen Aufpreis. Aufgearbeitete graue Apparate schloss sie noch bis etwa 1988 an. 1997 war das deutsche Telefonnetz ganz auf digitale Technik umgebaut, und kein Wähler im Amt drehte sich mehr im Takt der Scheibe mit.',
      klang: 'Beim Aufziehen spannst du nur eine Feder, gewählt wird auf dem Rückweg. Ein Fliehkraftregler hält die Scheibe dabei auf etwa 43 Umdrehungen in der Minute: Zwei Backen schleifen in einer Trommel und bremsen umso fester, je schneller sie kreisen, daher das Surren. Zugleich unterbricht ein Kontakt zehnmal in der Sekunde die Leitung, je 62 Millisekunden lang, und diese Klicks zählt das Amt: einer ist die Eins, zehn sind die Null. Der Wählton davor morste bis 1979 ein A für Amt, kurz und lang.'
    },
    quellen: [
      { titel: 'Wikipedia: Nummernschalter, mit Impulsdiagramm des NrS 61', url: 'https://de.wikipedia.org/wiki/Nummernschalter' },
      { titel: 'Wikipedia: Fernsprechtischapparat', url: 'https://de.wikipedia.org/wiki/Fernsprechtischapparat' },
      { titel: 'Wikipedia: Hörton, Abschnitt zu den früheren Tönen', url: 'https://de.wikipedia.org/wiki/H%C3%B6rton' },
      { titel: 'Industriemuseum Region Teltow: Digitalisierung in der Fernsprechtechnik', url: 'https://brandenburg.museum-digital.de/object/76265' },
      { titel: 'Wikipedia: Zeitansage, die Rufnummer 119', url: 'https://de.wikipedia.org/wiki/Zeitansage' }
    ],
    mini: `<svg viewBox="0 0 240 200" aria-hidden="true"><defs><linearGradient id="${X}-m-fv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bbb8a8"/><stop offset="1" stop-color="#aeab9b"/></linearGradient></defs><path d="M52 196H190L222 200H60Z" fill="rgba(0,0,0,.22)"/><g transform="translate(120 199.5) scale(.452)">${apparatSvg(X + '-m-', false)}<g transform="translate(0 -428)">${hoererSvg(X + '-m-')}</g></g></svg>`,
    probe(k, t) {                                                            // eine Null: aufziehen, Anschlag, zehn Impulse
      const a = anschlag(10), dauer = 0.52; aufziehen(k, t, a, dauer); stopp(k, t + dauer, 0.8);
      return dauer + 0.08 + ruecklauf(k, t + dauer + 0.08, a, LEER).dauer + 0.25;
    },
    aufbau
  });
})();
