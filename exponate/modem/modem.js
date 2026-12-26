/* 56k-Modem: Der ganze Verbindungsaufbau wird als Signal gerechnet (Tonwahl, V.8, V.21, V.34, V.90),
   durch Leitung und Gehäuselautsprecher geschickt und auf dem Monitor live zerlegt. */
(() => {
  'use strict';

  /* ---------- Signale ---------- */
  const SR = 24000, ZP = 2 * Math.PI, NUMMER = '030 23125 617';   // Nummer aus dem Block, den die Bundesnetzagentur für Filme freihält
  const zufall = (a, b) => a + Math.random() * (b - a), klemm = (x, a, b) => Math.min(b, Math.max(a, x));

  /* Sinus; spruenge = Zeitpunkte, an denen die Phase um 180° kippt; am = Anteil der 15-Hz-Schwankung */
  function sinus(d, t, dauer, f, a, { spruenge = [], am = 0, rampe = 0.002, phase = 0 } = {}) {
    const n0 = Math.round(t * SR), n = Math.round(dauer * SR), r = rampe * SR, w = ZP * f / SR; let ph = phase, j = 0;
    for (let i = 0; i < n; i++) {
      if (j < spruenge.length && i >= spruenge[j] * SR) { ph += Math.PI; j++; }
      d[n0 + i] += a * Math.min(1, i / r, (n - i) / r) * (am ? 1 + am * Math.sin(ZP * 15 * i / SR) : 1) * Math.sin(ph); ph += w;
    }
  }
  /* V.21: 300 bit/s, Umtastung zwischen zwei Tönen ohne Phasenbruch */
  function fsk(d, t, bits, eins, nul, a) {
    const n0 = Math.round(t * SR), je = SR / 300, n = Math.round(bits.length * je); let ph = 0;
    for (let i = 0; i < n; i++) { ph += ZP * (bits[Math.min(bits.length - 1, Math.floor(i / je))] ? eins : nul) / SR; d[n0 + i] += a * Math.min(1, i / 40, (n - i) / 40) * Math.sin(ph); }
    return bits.length / 300;
  }
  /* INFO-Folgen: 600 bit/s, eine Eins kippt die Phase */
  function dpsk(d, t, anzahl, f, a) {
    const n0 = Math.round(t * SR), je = SR / 600, n = Math.round(anzahl * je), w = ZP * f / SR; let v = 1, z = 1, bit = -1;
    for (let i = 0; i < n; i++) { const b = Math.floor(i / je); if (b !== bit) { bit = b; if (Math.random() < 0.5) z = -z; } v += (z - v) * 0.16; d[n0 + i] += a * v * Math.min(1, i / 30, (n - i) / 30) * Math.sin(w * i); }
    return anzahl / 600;
  }
  /* Impulsformen: Wurzel-Kosinus (10 % Überhang) für V.34, gefensterter sinc für die 8000 PCM-Werte je Sekunde */
  const FEIN = 128, WEITE = 6, form = f => Float32Array.from({ length: 2 * WEITE * FEIN + 1 }, (_, i) => f(i / FEIN - WEITE));
  const rrc = form(x => { const b = 0.1; if (!x) return 1 - b + 4 * b / Math.PI; if (Math.abs(Math.abs(4 * b * x) - 1) < 1e-6) return b / Math.SQRT2 * ((1 + 2 / Math.PI) * Math.sin(Math.PI / 4 / b) + (1 - 2 / Math.PI) * Math.cos(Math.PI / 4 / b)); return (Math.sin(Math.PI * x * (1 - b)) + 4 * b * x * Math.cos(Math.PI * x * (1 + b))) / (Math.PI * x * (1 - (4 * b * x) ** 2)); });
  const sinc = form(x => (x ? Math.sin(Math.PI * x * 0.92) / (Math.PI * x) : 0.92) * (0.5 + 0.5 * Math.cos(Math.PI * x / WEITE)));
  /* winkel: Phasenlage je Schritt */
  function qam(d, t, winkel, a, baud = 3200, fc = 1829) {
    const n = winkel.length, n0 = Math.round(t * SR), N = Math.round(n / baud * SR), re = winkel.map(Math.cos), im = winkel.map(Math.sin);
    for (let i = 0; i < N; i++) {
      const x = i * baud / SR, m = Math.floor(x); let I = 0, Q = 0;
      for (let s = Math.max(0, m - WEITE + 1); s <= m + WEITE && s < n; s++) { const p = rrc[Math.round((x - s + WEITE) * FEIN)] || 0; I += re[s] * p; Q += im[s] * p; }
      const ph = ZP * fc * i / SR; d[n0 + i] += a * (I * Math.cos(ph) - Q * Math.sin(ph));
    }
    return n / baud;
  }
  function pcm(d, t, werte, a) {
    const n = werte.length, n0 = Math.round(t * SR), N = Math.round(n / 8000 * SR);
    for (let i = 0; i < N; i++) { const x = i / 3, m = Math.floor(x); let y = 0; for (let s = Math.max(0, m - WEITE + 1); s <= m + WEITE && s < n; s++) y += werte[s] * (sinc[Math.round((x - s + WEITE) * FEIN)] || 0); d[n0 + i] += a * y; }
    return n / 8000;
  }
  /* Verwürfler: aus lauter Einsen wird eine Folge, die wie Zufall aussieht und wie Rauschen klingt */
  function verwuerfelt(n, takt) { const r = new Uint8Array(n + 23); for (let i = 0; i < 23; i++) r[i] = Math.random() < 0.5 ? 1 : 0; for (let i = 23; i < r.length; i++) r[i] = 1 ^ r[i - takt] ^ r[i - 23]; return r.subarray(23); }
  const trn = (n, takt) => { const b = verwuerfelt(2 * n, takt); return Float32Array.from({ length: n }, (_, i) => Math.PI / 4 + Math.PI / 2 * (2 * b[2 * i] + b[2 * i + 1])); };
  const S = Float32Array.from({ length: 144 }, (_, i) => Math.PI / 4 + (i % 2 ? Math.PI / 2 : 0) + (i >= 128 ? Math.PI : 0));          // S und die umgekehrte Folge
  const PP = Float32Array.from({ length: 288 }, (_, i) => { const s = Math.floor(i / 4) % 12, j = i % 4; return Math.PI * (s % 3 === 1 ? s * j + 4 : s * j) / 6; });
  const trn1d = n => Float32Array.from(verwuerfelt(n, 5), b => b ? 1 : -1);
  const SD = Float32Array.from({ length: 432 }, (_, i) => [1, 0, 1, -1, 0, -1][i % 6] * (i >= 384 ? -1 : 1));
  const RI = n => Float32Array.from({ length: n }, (_, i) => [1, 1, 1, -1, -1, -1][i % 6]);
  /* DIL: Die Gegenstelle spielt die Stufen der Digitalleitung von laut nach leise durch. Weil die Stufen
     logarithmisch liegen, klingt das feste Vorzeichenmuster aus wie eine Glocke. Das Muster wählt jedes Modem selbst. */
  const stufe = u => ((2 * (u & 15) + 33 << (u >> 4)) - 33) / 8031;
  const MUSTER = [1, 1, 1, 1, 1, -1, 1, 1, 1, -1, -1, -1, -1, -1, 1, -1, -1, -1];
  const dil = (n, von = 119, bis = 12) => Float32Array.from({ length: n }, (_, i) => { const x = i / n, u = Math.round(von + (bis - von) * Math.floor(x * 48) / 47); return MUSTER[i % 18] * (i % 3 === 1 ? stufe(Math.max(12, u - 14)) : stufe(u)) / 0.75; });

  /* Prüftöne L1/L2: 21 Kosinustöne im 150-Hz-Raster, vier Plätze bleiben frei */
  const KAMM = [[150, 0], [300, 1], [450, 0], [600, 0], [750, 0], [1050, 0], [1350, 0], [1500, 0], [1650, 1], [1950, 0], [2100, 0], [2250, 1], [2550, 0], [2700, 1], [2850, 0], [3000, 1], [3150, 1], [3300, 1], [3450, 1], [3600, 0], [3750, 0]];
  const kamm = (d, t, dauer, a) => { for (const [f, u] of KAMM) sinus(d, t, dauer, f, a, { phase: Math.PI / 2 + u * Math.PI, rampe: 0.0015 }); };
  /* V.8: zehn Einsen, Gleichlaufzeichen, dann Bytes mit Start- und Stoppbit */
  const oktett = b => [0, ...Array.from({ length: 8 }, (_, i) => b >> i & 1), 1];
  const MENUE = [...Array(10).fill(1), ...[0xE0, 0xC1, 0x65, 0x10, 0x10, 0x2A, 0x47].flatMap(oktett)], CJ = [0, 0, 0].flatMap(oktett);
  const MFV = { 1: [697, 1209], 2: [697, 1336], 3: [697, 1477], 4: [770, 1209], 5: [770, 1336], 6: [770, 1477], 7: [852, 1209], 8: [852, 1336], 9: [852, 1477], 0: [941, 1336] };
  const ziffer = (d, t, z, dauer = 0.075) => { sinus(d, t, dauer, MFV[z][0], 0.17); sinus(d, t, dauer, MFV[z][1], 0.215); };
  const knack = (d, t, a) => { const n0 = Math.round(t * SR); for (let i = 0; i < 90; i++) d[n0 + i] += a * Math.exp(-i / 14) * Math.cos(i * 0.55); };
  const ansam = (d, t, dauer) => sinus(d, t, dauer, 2100, 0.27, { am: 0.2, spruenge: [1, 2, 3, 4, 5, 6].map(x => x * 0.45) });

  /* Leitung: Je schlechter, desto mehr Höhen verliert die Gegenstelle, desto mehr Rauschen und Knistern */
  function leitung(ich, dort, g, bis) {
    const n = ich.length, ende = Math.round(bis * SR), c = 0.3 + 0.7 * g, pegel = 10 ** (-(29 + 27 * g) / 20); let tief = 0, knist = 0;
    for (let i = 0; i < n; i++) {
      tief += c * (dort[i] - tief); let y = ich[i] + tief * (1.25 - 0.25 * g);
      if (i < ende) { y += pegel * (Math.random() + Math.random() + Math.random() - 1.5) * 1.4; if (Math.random() < (1 - g) ** 2 * 16 / SR) knist = zufall(-0.5, 0.5); y += knist; knist *= -0.72; }
      ich[i] = y;
    }
    return ich;
  }

  /* Ergebnis der Vermessung: V.90 in Stufen von 8000/6 bit/s, bei schlechter Leitung nur V.34 in Stufen von 2400 bit/s */
  function ergebnis(g) {
    if (g > 0.34) { const i = klemm(Math.round(3 + (g - 0.34) / 0.66 * 15 + zufall(-0.8, 0.8)), 3, 18); return { v90: true, rate: Math.floor((21 + i) * 8000 / 6) }; }
    return { v90: false, rate: 2400 * klemm(Math.round(7 + g / 0.34 * 6 + zufall(-0.6, 0.6)), 7, 13) };
  }

  /* Der ganze Anruf. Liefert Signal, Phasen und die Zeitpunkte, an denen etwas passiert. */
  function anruf(g) {
    const { v90, rate } = ergebnis(g), T = 17.05, ich = new Float32Array(T * SR), dort = new Float32Array(T * SR), phasen = [], ziffern = [];
    const p = (von, kurz, wer, frage, fach) => { if (phasen.length) phasen.at(-1).bis = von; phasen.push({ von, bis: T, kurz, wer, frage, fach }); };
    let t;
    p(0, 'Wählton', 'amt', 'Die Leitung ist frei', 'Wählton, 425 Hz');
    sinus(dort, 0.1, 0.87, 425, 0.2, { rampe: 0.004 });
    p(1, 'Tonwahl', 'ich', 'Ich rufe diese Nummer an', 'Tonwahl, zwei Töne je Ziffer');
    t = 1.03; for (const z of NUMMER.replace(/ /g, '')) { ziffer(ich, t, z); ziffern.push(t); t += 0.14; }
    p(2.6, 'Freiton', 'amt', 'Drüben klingelt es', 'Freiton, 425 Hz');
    knack(dort, 2.72, 0.3); knack(dort, 2.79, 0.18); sinus(dort, 2.98, 1, 425, 0.19, { rampe: 0.004 }); knack(dort, 4.1, 0.4); knack(dort, 4.106, 0.25);
    /* V.8 */
    p(4.2, 'ANSam', 'dort', 'Bist du ein Modem?', 'Antwortton 2100 Hz, schwankt 15-mal je Sekunde');
    p(5.1, 'Echo', 'dort', 'Echosperren aus!', 'Phasensprung alle 450 ms, als Knacks zu hören');
    ansam(dort, 4.2, 2.37);
    p(5.86, 'CM', 'ich', 'Das hier kann ich', 'CM nach V.21: 980 und 1180 Hz, 300 bit/s');
    t = 5.88; for (let i = 0; i < 5; i++) t += fsk(ich, t, MENUE, 980, 1180, 0.21);
    p(6.65, 'JM', 'dort', v90 ? 'Dann nehmen wir V.90' : 'Versuchen wir V.90', 'JM nach V.21: 1650 und 1850 Hz, 300 bit/s');
    let j = 6.66; for (let i = 0; i < 3; i++) j += fsk(dort, j, MENUE, 1650, 1850, 0.2);
    fsk(ich, t, CJ, 980, 1180, 0.21);
    /* Phase 2: Laufzeit messen, Leitung ausmessen */
    p(7.6, 'A und B', 'beide', 'Wie lang ist der Weg?', 'Töne A und B: 2400 und 1200 Hz, Phasenumkehr als Stoppuhr');
    const info = (d, u, bits, f, a) => { if (f === 2400) sinus(d, u, bits / 600, 1800, a * 0.5); return dpsk(d, u, bits, f, a); };
    t = 7.68; const a0 = info(ich, t, 49, 2400, 0.17), b0 = info(dort, t + 0.03, 62, 1200, 0.17);
    sinus(ich, t + a0, 0.6, 2400, 0.17, { spruenge: [0.2, 0.33] }); sinus(dort, t + 0.03 + b0, 0.52, 1200, 0.17, { spruenge: [0.2] });
    p(8.4, 'L1 und L2', 'beide', 'Wie gut ist die Leitung?', 'Prüftöne L1 und L2: 21 Töne im Abstand von 150 Hz');
    kamm(dort, 8.42, 0.16, 0.09); kamm(dort, 8.58, 0.4, 0.045); sinus(ich, 8.86, 0.12, 2400, 0.15, { spruenge: [0.06] });
    kamm(ich, 9.02, 0.16, 0.085); kamm(ich, 9.18, 0.34, 0.0425);
    info(dort, 9.55, 109, 1200, 0.17); info(ich, 9.75, 70, 2400, 0.17);
    /* Phase 3: Entzerrer einstellen */
    p(9.95, 'TRN', 'ich', v90 ? 'Stell dich auf mich ein' : 'Dann eben langsamer', v90 ? 'Training TRN: verwürfelte Einsen, 3200 Schritte je Sekunde' : 'Es reicht nur für V.34, Training mit 3200 Schritten je Sekunde');
    t = 9.98; t += qam(ich, t, S, 0.16); t += qam(ich, t, PP, 0.16); qam(ich, t, trn(Math.floor((11.42 - t) * 3200), 18), 0.16);
    if (v90) {
      p(11.45, 'TRN1d', 'dort', 'Und du dich auf mich', 'Training TRN1d: 8000 Schritte je Sekunde');
      t = 11.47; t += pcm(dort, t, SD, 0.3); pcm(dort, t, trn1d(Math.floor((13.02 - t) * 8000)), 0.205);
      p(13.06, 'DIL', 'dort', 'Welche Stufen kommen an?', 'DIL: Pegel von laut nach leise, das Boing');
      qam(ich, 13.03, S, 0.13); pcm(dort, 13.11, dil(5200), 0.62); pcm(dort, 13.78, dil(5400), 0.62); qam(ich, 13.09, trn(4350, 18), 0.022); qam(ich, 14.47, S, 0.13);
    } else {
      p(11.45, 'TRN', 'dort', 'Stell dich auf mich ein', 'Training der Gegenstelle, ebenfalls nach V.34');
      t = 11.47; t += qam(dort, t, S, 0.17); t += qam(dort, t, PP, 0.17); qam(dort, t, trn(Math.floor((14.45 - t) * 3200), 5), 0.17);
    }
    /* Phase 4: beide gleichzeitig */
    p(14.55, 'Phase 4', 'beide', 'Jetzt beide zugleich', 'Phase 4: letzter Abgleich in beide Richtungen');
    if (v90) { pcm(dort, 14.57, RI(1500), 0.15); pcm(dort, 14.76, trn1d(12200), 0.2); } else { qam(dort, 14.57, S, 0.16); qam(dort, 14.62, trn(5250, 5), 0.165); }
    qam(ich, 14.8, S, 0.13); qam(ich, 14.85, trn(4500, 18), 0.135);
    p(16.3, 'Stille', 'still', 'Verbunden', `CONNECT ${rate}, der Lautsprecher schaltet ab`);
    return { d: leitung(ich, dort, g, 16.29), phasen, ziffern, dauer: T, aus: 16.29, v90, rate };
  }

  /* ---------- Gehäuse und Lautsprecher ---------- */
  function puffer(k, d) { const b = k.ctx.createBuffer(1, d.length, SR); b.getChannelData(0).set(d); return b; }
  /* Telefonkanal 300 bis 3400 Hz, dann der kleine Lautsprecher im Kunststoffgehäuse */
  function lautsprecher(k, pegel) {
    const glied = (type, frequency, Q, gain = 0) => { const f = k.ctx.createBiquadFilter(); f.type = type; f.frequency.value = frequency; f.Q.value = Q; f.gain.value = gain; return f; };
    const kette = [glied('highpass', 300, 0.54), glied('highpass', 300, 1.31), glied('lowpass', 3400, 0.54), glied('lowpass', 3400, 1.31), glied('peaking', 1150, 1.1, 3.5), glied('peaking', 2500, 1.6, 3)], g = k.ctx.createGain();
    g.gain.value = pegel; kette.reduce((a, b) => a.connect(b)).connect(g); g.connect(k.aus); g.connect(k.hall('gehaeuse', 0.1));
    return { ein: kette[0], g };
  }
  function relais(k, t, p = 1) {
    for (const [v, a] of [[0, 1], [zufall(0.0026, 0.0036), 0.45]]) {
      k.stoss({ t: t + v, dauer: 0.004, freq: zufall(3300, 3900), q: 0.8, pegel: 0.42 * a * p });
      k.koerper({ t: t + v, pegel: 0.34 * a * p, moden: [[610, 0.5, 0.035], [1480, 0.5, 0.022], [2650, 0.35, 0.014]] });
    }
  }
  function klappern(k, t, p = 1) {
    for (const [v, a] of [[0, 1], [zufall(0.03, 0.05), 0.55], [zufall(0.085, 0.1), 0.22]]) {
      k.stoss({ t: t + v, dauer: 0.009, freq: zufall(1500, 1900), q: 0.9, pegel: 0.4 * a * p });
      k.koerper({ t: t + v, pegel: 0.42 * a * p, streuung: 0.03, moden: [[295, 0.6, 0.07], [720, 0.45, 0.045], [1310, 0.3, 0.03], [2240, 0.15, 0.02]] });
    }
  }

  /* Regalprobe: Ende der Tonwahl, Antwortton mit Phasensprung, V.8-Zwitschern, Prüftöne, Rauschen, Boing */
  function kurzfassung() {
    const T = 2.9, ich = new Float32Array(T * SR), dort = new Float32Array(T * SR);
    ziffer(ich, 0, 6, 0.09); ziffer(ich, 0.16, 1, 0.09); ziffer(ich, 0.32, 7, 0.09);
    knack(dort, 0.5, 0.3); ansam(dort, 0.53, 0.72);
    fsk(ich, 1.12, MENUE.slice(0, 80), 980, 1180, 0.21); fsk(dort, 1.33, MENUE, 1650, 1850, 0.2);
    kamm(dort, 1.66, 0.12, 0.075);
    let t = 1.8; t += qam(ich, t, S, 0.16); qam(ich, t, trn(1200, 18), 0.16); t = 2.2; t += pcm(dort, t, SD, 0.3); pcm(dort, t, trn1d(2000), 0.2); pcm(dort, 2.52, dil(2700), 0.6);
    return leitung(ich, dort, 0.85, 2.86);
  }

  /* ---------- Zeichnung ---------- */
  const BEIGE = { o: '#e8dec5', g: '#d6cab0', s: '#bdb092', t: '#9c8f72', l: '#f3ecd9' };
  const rohr = (x, y, w, h, r) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"`;

  /* Monitor auf dem Rechnergehäuse. B Breite, S Bildausschnitt [x, y, b, h], u Unterkante der Front, R Rechner [y, h] */
  function monitor(id, B, S, u, R, klasse, gross) {
    const [sx, sy, sb, sh] = S, o = gross ? 20 : 11, r = gross ? 14 : 10, H = R[0] + R[1], ri = 12;
    const schlitze = Array.from({ length: gross ? 17 : 11 }, (_, i) => { const n = gross ? 17 : 11, x = B * (0.2 + 0.6 * i / (n - 1)), k = (x - B / 2) * 0.05; return `<path d="M${x - k} ${o * 0.28}h${B * 0.016}l${k * 0.9} ${o * 0.42}h${-B * 0.016}z"/>`; }).join('');
    const ry = R[0], rh = R[1], fy = ry + (gross ? 13 : 8), fh = H - fy - 5;
    const laufwerke = gross ? `
      <g transform="translate(236 ${fy + 10})">${rohr(0, 0, 176, 26, 3)} fill="#cabd9f"/><path d="M0 3a3 3 0 0 1 3-3h170a3 3 0 0 1 3 3z" fill="${BEIGE.t}"/>${rohr(5, 5, 166, 11, 2)} fill="${BEIGE.o}"/><path d="M5 15.5h166" stroke="${BEIGE.t}" stroke-width="1.5"/><circle cx="14" cy="21" r="2.4" fill="#4b4436"/>${rohr(150, 18.5, 18, 4.5, 1.5)} fill="${BEIGE.l}"/>${rohr(132, 19.5, 6, 2.5, 1)} fill="#6d6246"/></g>
      <g transform="translate(236 ${fy + 41})">${rohr(0, 0, 128, 21, 3)} fill="#cabd9f"/><path d="M0 3a3 3 0 0 1 3-3h122a3 3 0 0 1 3 3z" fill="${BEIGE.t}"/>${rohr(8, 6, 112, 4.5, 1)} fill="#39342a"/><path d="M52 6h24v7H52z" fill="#a99c7d"/>${rohr(103, 13, 14, 5, 1.5)} fill="${BEIGE.l}"/>${rohr(9, 14, 6, 2.5, 1)} fill="#6d6246"/></g>
      <g fill="${BEIGE.t}">${Array.from({ length: 9 }, (_, i) => rohr(24 + i * 9, fy + 12, 4, 46, 2) + '/>').join('')}</g>
      <circle cx="152" cy="${fy + 32}" r="13" fill="${BEIGE.s}"/><circle cx="151" cy="${fy + 31}" r="11" fill="${BEIGE.o}"/><path d="M147 ${fy + 27.5}a5.4 5.4 0 1 0 8 0M151 ${fy + 24.5}v6" fill="none" stroke="#8a7d60" stroke-width="1.8" stroke-linecap="round"/>
      ${rohr(184, fy + 24, 10, 4.5, 1.5)} fill="#7cc06a"/><rect class="hdd" x="184" y="${fy + 35}" width="10" height="4.5" rx="1.5" fill="#5a4a26"/>`
      : `${rohr(B * 0.42, fy + 7, 130, 17, 2)} fill="#cabd9f"/>${rohr(B * 0.42 + 4, fy + 10, 122, 7, 1.5)} fill="${BEIGE.o}"/><g fill="${BEIGE.t}">${Array.from({ length: 6 }, (_, i) => rohr(22 + i * 8, fy + 7, 3.5, 40, 1.7) + '/>').join('')}</g><circle cx="92" cy="${fy + 16}" r="8" fill="${BEIGE.o}"/>`;
    const ky = sy + sh + ri, kb = u - ky, km = ky + kb / 2 + (gross ? 2 : 0);
    return `<svg class="${klasse}" viewBox="0 0 ${B} ${H}" aria-hidden="true"><defs>
      <linearGradient id="modem-${id}-f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dbd0b7"/><stop offset="1" stop-color="#cfc2a5"/></linearGradient>
      <clipPath id="modem-${id}-c">${rohr(0, o - 2, B, u - o + 2, r)}/></clipPath><clipPath id="modem-${id}-r">${rohr(gross ? 6 : 2, fy - 2, B - (gross ? 12 : 4), fh + 2, 5)}/></clipPath></defs>
      <path d="M${gross ? 24 : 12} ${H - 5}H${B - 8}V${H}H${gross ? 30 : 16}z" fill="#2a2620"/>
      <path d="M${gross ? 20 : 10} ${ry}H${B - (gross ? 20 : 10)}L${B - (gross ? 6 : 2)} ${fy + 2}H${gross ? 6 : 2}z" fill="${BEIGE.o}"/>
      <path d="M${B * 0.2} ${ry}H${B * 0.86}L${B * 0.9} ${fy}H${B * 0.24}z" fill="${BEIGE.s}"/>
      <g clip-path="url(#modem-${id}-r)"><rect x="0" y="${fy - 2}" width="${B}" height="${fh + 2}" fill="url(#modem-${id}-f)"/><rect x="0" y="${fy - 2}" width="${B}" height="2.5" fill="${BEIGE.l}"/><path d="M${B - (gross ? 22 : 12)} ${fy - 2}H${B}V${H}H0V${H - 14}H${B - (gross ? 22 : 12)}z" fill="${BEIGE.s}"/>${laufwerke}</g>
      <path d="M${B * 0.27} ${u - 2}H${B * 0.73}L${B * 0.79} ${ry + (gross ? 7 : 4)}H${B * 0.21}z" fill="#6f6550"/><path d="M${B * 0.27} ${u - 2}H${B * 0.45}L${B * 0.42} ${ry + (gross ? 7 : 4)}H${B * 0.21}z" fill="#857a60"/>
      <path d="M${B * 0.075} 0H${B * 0.925}L${B - r / 2} ${o + 2}H${r / 2}z" fill="${BEIGE.o}"/><path d="M${B * 0.8} 0H${B * 0.925}L${B - r / 2} ${o + 2}H${B * 0.85}z" fill="#d9cdb2"/><g fill="${BEIGE.t}">${schlitze}</g>
      <g clip-path="url(#modem-${id}-c)"><rect x="0" y="${o - 2}" width="${B}" height="${u - o + 2}" fill="url(#modem-${id}-f)"/><path d="M${B - (gross ? 16 : 7)} ${o}H${B}V${u}H0V${u - (gross ? 9 : 5)}H${B - (gross ? 16 : 7)}z" fill="${BEIGE.s}"/><path d="M0 ${o - 2}H${B}v3H3V${u}H0z" fill="${BEIGE.l}"/></g>
      <path d="M${sx - ri} ${sy - ri}H${sx + sb + ri}L${sx + sb} ${sy}H${sx}z" fill="#a3967a"/><path d="M${sx - ri} ${sy - ri}L${sx} ${sy}V${sy + sh}L${sx - ri} ${sy + sh + ri}z" fill="#b5a88b"/><path d="M${sx + sb + ri} ${sy - ri}L${sx + sb} ${sy}V${sy + sh}L${sx + sb + ri} ${sy + sh + ri}z" fill="#e2d8bf"/><path d="M${sx - ri} ${sy + sh + ri}H${sx + sb + ri}L${sx + sb} ${sy + sh}H${sx}z" fill="${BEIGE.l}"/>
      ${rohr(sx - 3, sy - 3, sb + 6, sh + 6, 12)} fill="#14151d"/>
      <g transform="translate(${B - (gross ? 150 : 104)} ${km})">${[0, 1, 2, 3].map(i => `${rohr(i * (gross ? 17 : 13), -3, gross ? 12 : 9, gross ? 7 : 5, 2)} fill="${BEIGE.t}"/>${rohr(i * (gross ? 17 : 13), -4, gross ? 12 : 9, gross ? 6 : 4, 2)} fill="${BEIGE.o}"/>`).join('')}
        ${rohr(gross ? 90 : 64, gross ? -8 : -6, gross ? 26 : 20, gross ? 16 : 11, 3)} fill="${BEIGE.t}"/>${rohr(gross ? 90 : 64, gross ? -9 : -7, gross ? 25 : 19, gross ? 14 : 10, 3)} fill="${BEIGE.o}"/><circle cx="${gross ? 78 : 57}" cy="0" r="${gross ? 3 : 2.4}" fill="#7cc06a"/></g>
    </svg>`;
  }

  const LEDS = ['HS', 'AA', 'CD', 'OH', 'RD', 'SD', 'TR', 'MR'];
  const LED_SINN = { HS: 'schnelle Verbindung', AA: 'nimmt Anrufe an', CD: 'Träger erkannt', OH: 'Leitung belegt', RD: 'empfängt Daten', SD: 'sendet Daten', TR: 'Rechner bereit', MR: 'Modem bereit' };
  const MODEM = `<defs><linearGradient id="modem-g-f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfd1cd"/><stop offset="1" stop-color="#bfc2bd"/></linearGradient><clipPath id="modem-g-c"><rect x="0" y="20" width="230" height="58" rx="8"/></clipPath></defs>
    <path d="M14 78h22v6H14zM192 78h22v6h-22z" fill="#1c1a1c"/>
    <path d="M17 0H209L226 22H4z" fill="#e6e7e3"/><path d="M176 0H209L226 22H189z" fill="#d6d8d3"/>
    <g fill="#8c908b">${[0, 1, 2, 3].flatMap(z => Array.from({ length: 11 }, (_, i) => `<ellipse cx="${71 + i * 8.8 - z * 1.2 + (i - 5) * z * 0.35}" cy="${4.5 + z * 4.3}" rx="2.1" ry="1.1"/>`)).join('')}</g>
    <g clip-path="url(#modem-g-c)"><rect x="0" y="20" width="230" height="58" fill="url(#modem-g-f)"/><path d="M0 20h230v3H3v55H0z" fill="#f4f5f2"/><path d="M221 24h9v54H0v-7h221z" fill="#a2a69f"/></g>
    <rect x="9" y="29" width="210" height="40" rx="5" fill="#8f938d"/><rect x="10" y="30" width="210" height="40" rx="5" fill="#1d1417"/><path d="M15 30h86l-17 40H15a5 5 0 0 1-5-5V35a5 5 0 0 1 5-5z" fill="#2a1c20"/>
    ${LEDS.map((n, i) => { const x = 24.5 + i * 25.9; return `<g class="led" data-n="${n}"><title>${n}: ${LED_SINN[n]}</title><rect x="${x - 7}" y="37" width="14" height="8" rx="2" fill="#541a18"/><rect class="an" x="${x - 7}" y="37" width="14" height="8" rx="2" fill="#ff4632"/><rect class="an" x="${x - 5}" y="38.5" width="6" height="2" rx="1" fill="#ffb9a8"/><text x="${x}" y="62.5">${n}</text></g>`; }).join('')}`;

  const TASTEN = Array.from({ length: 12 }, (_, i) => { const x = 86 + i % 3 * 21, y = 89 + Math.floor(i / 3) * 14.5; return `<rect x="${x + 1}" y="${y + 1.5}" width="16" height="10" rx="2.5" fill="#2c4a38"/><rect x="${x}" y="${y}" width="16" height="10" rx="2.5" fill="#efe9da"/>`; }).join('');
  const TELEFON = `<defs><linearGradient id="modem-t-f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6f9a78"/><stop offset="1" stop-color="#5f8a69"/></linearGradient><clipPath id="modem-t-c"><path d="M36 62h138q9 0 12 9l19 72q3 13-10 13H15q-13 0-10-13l19-72q3-9 12-9z"/></clipPath></defs>
    <path d="M52 44h12v22H52zM146 44h12v22h-12z" fill="#426a4d"/><path d="M52 44h4v22h-4zM146 44h4v22h-4z" fill="#86ad8d"/>
    <g clip-path="url(#modem-t-c)"><rect y="60" width="210" height="98" fill="url(#modem-t-f)"/><path d="M184 60l24 92v8H0v-9h196z" fill="#4c7557"/><path d="M36 62h138v3H37q-7 0-9 7L9 143H5l19-72q3-9 12-9z" fill="#94b99a"/></g>
    <path d="M78 81h70q4 0 5 4l5 59q0 5-5 5H73q-5 0-5-5l5-59q1-4 5-4z" fill="#4c7557"/>${TASTEN}
    <rect x="34" y="92" width="26" height="15" rx="2" fill="#efe9da"/><rect x="37" y="97" width="15" height="2" fill="#8f8a7a"/><rect x="37" y="101" width="10" height="2" fill="#8f8a7a"/>
    <path class="schnur" fill="none" stroke="#3c5f46" stroke-width="5" stroke-linecap="round"/><path class="schnur" fill="none" stroke="#7aa583" stroke-width="1.6" stroke-linecap="round" transform="translate(-1 -1)"/>
    <g class="hoerer"><path d="M20 24Q105-6 190 24L182 46Q105 24 28 46z" fill="#5f8a69"/><path d="M20 24Q105-6 190 24L189 27.5Q105-2 21 27.5z" fill="#94b99a"/><path d="M28 46Q105 24 182 46L184 40Q105 17 26 40z" fill="#4c7557"/>
      <path d="M12 22h38q8 0 8 8v24q0 10-10 10H14Q4 64 4 54V32q0-10 8-10z" fill="#6f9a78"/><path d="M4 50v4q0 10 10 10h34q10 0 10-10V30l-5-6v24q0 8-8 8H12q-6 0-8-6z" fill="#4c7557"/><path d="M12 22h36v3H14q-7 0-7 8v16H4V32q0-10 8-10z" fill="#94b99a"/>
      <path d="M160 22h38q8 0 8 10v22q0 10-10 10h-34q-10 0-10-10V30q0-8 8-8z" fill="#6f9a78"/><path d="M152 50v4q0 10 10 10h34q10 0 10-10V32l-5-8v24q0 8-8 8h-33q-6 0-8-6z" fill="#4c7557"/><path d="M162 22h34v3h-34q-7 0-7 8v14h-3V30q0-8 10-8z" fill="#94b99a"/></g>`;

  /* Wand hinter den Geräten: Konsole, Anschlussdose, Kabel, Schlagschatten */
  const WAND = `<path d="M500 548H740V536L520 470z" fill="rgba(0,0,0,.22)"/>
    <path d="M524 283H738L728 318H546z" fill="rgba(0,0,0,.22)"/><path d="M538 275h14v26l-14-10zM706 275h14v16l-14 10z" fill="#5d3a26"/>
    <path d="M526 256H724L738 270H512z" fill="#b07a4c"/><path d="M548 256H724L738 270H574z" fill="#8d5f3a"/><path d="M512 270H738V281H512z" fill="#9a683f"/><path d="M512 270H738v2.5H512z" fill="#c99565"/><path d="M724 272.5h14V281H512v-3H724z" fill="#7c5131"/>
    <g fill="none" stroke-linecap="round"><g stroke="#0c0f26" stroke-width="6"><path d="M730 262C742 300 742 330 728 356Q712 384 690 376"/><path d="M664 402C664 440 720 430 712 474"/></g>
      <g stroke="#c9c4b4" stroke-width="4.5"><path d="M727 260C739 298 739 328 725 354Q709 382 687 374"/><path d="M661 398C661 438 717 428 709 474"/></g><path d="M484 520C506 528 512 500 536 484" stroke="#b9ae93" stroke-width="7"/></g>
    <path d="M640 356h56v56h-56z" fill="rgba(0,0,0,.22)"/><rect x="634" y="348" width="56" height="56" rx="5" fill="#e9e5d8"/><path d="M684 352q6 0 6 6v41q0 5-5 5h-46q-5 0-5-4h50z" fill="#c5c0b0"/><rect x="636" y="348" width="50" height="2.5" rx="1.2" fill="#fbf9f1"/>
    <rect x="644" y="362" width="8" height="22" rx="2" fill="#2a2830"/><rect x="655" y="368" width="14" height="34" rx="3" fill="#f7f4ea"/><path d="M665 368h4v34h-11v-4h7z" fill="#cbc6b7"/><rect x="672" y="364" width="18" height="18" rx="3" fill="#f7f4ea"/><path d="M672 378h14v-14h4v18h-18z" fill="#cbc6b7"/><circle cx="662" cy="355" r="2.2" fill="#9d9888"/>`;

  /* Das Foto, das nie fertig wird */
  const FOTO = `<svg class="foto" viewBox="0 0 240 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M0 0h240v160H0z" fill="#e0b257"/><path d="${Array.from({ length: 8 }, (_, i) => `M${8 + i * 32} 0h14v110h-14z`).join('')}" fill="#d6a446"/>
    <rect x="166" y="8" width="52" height="38" fill="#7a4a2c"/><rect x="171" y="13" width="42" height="28" fill="#a9d0d6"/><path d="M171 33q10-5 21 0t21 0v8h-42z" fill="#2f6f8f"/><path d="M186 32l8-15v15z" fill="#fff"/><path d="M182 32h20l-4 5h-12z" fill="#a8321f"/>
    <path d="M14 78q0-14 14-14h184q14 0 14 14v82H14z" fill="#a8321f"/><path d="M14 78q0-14 14-14h184q14 0 14 14l-3 2q0-12-12-12H29q-12 0-12 12z" fill="#c9513b"/><path d="M118 66h4v62h-4z" fill="#8a2717"/><path d="M26 124h188v36H26z" fill="#bb4330"/><path d="M0 92q0-10 12-10t14 10v68H0zM214 92q0-10 14-10t12 10v68h-26z" fill="#8a2717"/>
    <path d="M196 122q22-6 18-26-1-8-8-6-5 2-2 9 3 11-14 11z" fill="#33323d"/><path d="M62 128Q58 78 108 76q30-2 62 6 34 10 32 46z" fill="#33323d"/><path d="M118 80q34-2 56 8 26 12 24 40h-14q2-32-66-48z" fill="#45434f"/><path d="M60 122h70v10H60z" fill="#f1ece0"/><path d="M150 122h40v8h-40z" fill="#2a2932"/>
    <path d="M62 62L64 34 84 48zM122 62L120 34 100 48z" fill="#33323d"/><path d="M67 52l1-10 8 6zM117 52l-1-10-8 6z" fill="#c98a86"/><ellipse cx="92" cy="74" rx="34" ry="29" fill="#33323d"/><path d="M66 60q26-24 52 0-26-12-52 0z" fill="#45434f"/>
    <path d="M92 74l16 16q-4 13-16 13T76 90z" fill="#f1ece0"/><ellipse cx="78" cy="70" rx="8" ry="7" fill="#e8d24a"/><ellipse cx="106" cy="70" rx="8" ry="7" fill="#e8d24a"/><ellipse cx="78" cy="70" rx="2.6" ry="6.5" fill="#1b1712"/><ellipse cx="106" cy="70" rx="2.6" ry="6.5" fill="#1b1712"/><path d="M88 82h8l-4 5z" fill="#c9665f"/><path d="M92 87v3q-4 5-8 2m8-2q4 5 8 2" fill="none" stroke="#33323d" stroke-width="1.5" stroke-linecap="round"/><path d="M52 80l20 3M52 90l20-2M132 80l-20 3M132 90l-20-2" stroke="#cfcad6" stroke-width="1"/></svg>`;

  const SCHIRM = `<div class="reiter" role="tablist" aria-label="Fenster auf dem Monitor">${[['wahl', 'Wählen'], ['klang', 'Klang'], ['seite', 'Seite']].map(([b, n]) => `<button type="button" role="tab" data-b="${b}">${n}</button>`).join('')}</div>
    <div class="blatt wahl" role="tabpanel" aria-label="Wählen"><p class="nr"><span>Nummer</span><b>${NUMMER}</b></p>
      <div class="guete"><p><b>Leitung</b> <span class="wort"></span></p><svg class="draht" viewBox="0 0 360 40" preserveAspectRatio="none" aria-hidden="true"><path fill="none" stroke="#1b1712" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg><input type="range" min="0" max="100" value="85" step="1" aria-label="Qualität der Telefonleitung"></div>
      <button type="button" class="haupt">Verbinden</button></div>
    <div class="blatt klang" role="tabpanel" aria-label="Klang"><div class="sicht"><div class="rolle"><div class="streifen"><canvas aria-hidden="true"></canvas><div class="phasen" role="group" aria-label="Abschnitte der Aufzeichnung"></div><i class="nadel"></i></div></div><div class="hz" aria-hidden="true"><span><b>3 kHz</b></span><span><b>2 kHz</b></span><span><b>1 kHz</b></span></div></div>
      <div class="unter"><div class="satz"><p class="wer"></p><p class="frage"></p><p class="fach"></p></div><div class="tasten"><button type="button" class="vor" aria-label="Vorheriger Abschnitt"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 4.5 7 12l8.5 7.5z" fill="currentColor"/></svg></button><button type="button" class="nach" aria-label="Nächster Abschnitt"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 4.5 17 12l-8.5 7.5z" fill="currentColor"/></svg></button></div></div></div>
    <div class="blatt seite" role="tabpanel" aria-label="Seite"><div class="blatt-innen"><div class="links"><h4>Kater Paul</h4><p>Willkommen auf Pauls eigener Seite!</p><p class="neu">Neu: Paul auf dem Sofa</p><p class="zaehler" aria-hidden="true">${'000412'.split('').map(z => `<i>${z}</i>`).join('')}</p></div><div class="rahmen">${FOTO}</div></div>
      <p class="fuss"><span class="stand"></span><span class="tempo"></span></p>
      <div class="meldung" role="status" hidden><p class="m1"></p><p class="m2"></p><div><button type="button" class="ansehen">Klang ansehen</button><button type="button" class="neu-waehlen">Neu wählen</button></div></div></div>
    <i class="glas"></i>`;

  const MINI = `<defs><clipPath id="modem-m-c"><rect x="52" y="24" width="136" height="92" rx="8"/></clipPath></defs><path d="M22 200H236L222 190H40z" fill="rgba(0,0,0,.22)"/>
    <path d="M44 2H196L202 14H38z" fill="${BEIGE.o}"/><rect x="34" y="12" width="172" height="118" rx="9" fill="${BEIGE.g}"/><path d="M196 14q10 0 10 8v99q0 9-9 9H43q-9 0-9-7h162z" fill="${BEIGE.s}"/><path d="M34 21q0-9 9-9h154v3H46q-9 0-9 9v98h-3z" fill="${BEIGE.l}"/><path d="M84 130h72l8 12H76z" fill="#857a60"/>
    <g clip-path="url(#modem-m-c)"><rect x="52" y="24" width="136" height="92" fill="#1a1a4a"/><path d="M52 92h18v-8h-18zM74 78h9v-8h-9zM74 98h9v-8h-9zM86 62h9v-8h-9zM86 98h9v-8h-9zM98 72h22v-8h-22z" fill="#ffc400"/><path d="M124 34h5v76h-5zM133 34h4v76h-4z" fill="#f26b21"/><path d="M142 32h46v78h-46z" fill="#c23a24"/><path d="M142 46h46v12h-46zM142 74h46v9h-46zM142 95h46v7h-46z" fill="#f26b21"/></g>
    <path d="M22 194h20v6H22zM196 194h20v6h-20z" fill="#1c1a1c"/><path d="M28 134H210L225 150H13z" fill="#eceded"/><rect x="10" y="148" width="218" height="47" rx="7" fill="#c7cac5"/><path d="M219 150q9 0 9 6v32q0 7-7 7H17q-7 0-7-5h209z" fill="#a2a69f"/><rect x="20" y="157" width="196" height="29" rx="5" fill="#1d1417"/>
    ${[0, 1, 2, 3, 4, 5, 6].map(i => `<rect x="${31 + i * 26}" y="165" width="17" height="12" rx="3" fill="${[0, 2, 3, 4, 6].includes(i) ? '#ff4632' : '#541a18'}"/>`).join('')}`;

  /* ---------- Gerät ---------- */
  const PPS = 60, FMIN = 150, FMAX = 3700, ZEILEN = 220;
  /* Farbskala des Spektrogramms aus den Wandfarben des Museums, leise bis laut */
  const FARBEN = [[11, 14, 34], [32, 28, 84], [110, 30, 74], [190, 50, 34], [242, 107, 33], [255, 196, 0], [255, 246, 214]];
  const farbe = v => { const x = klemm(v, 0, 0.9999) * (FARBEN.length - 1), i = Math.floor(x), r = x - i; return FARBEN[i].map((c, j) => c + (FARBEN[i + 1][j] - c) * r); };
  const LUT = Array.from({ length: 256 }, (_, i) => farbe(i / 255));
  const WER = { amt: 'Vermittlung', ich: 'Dein Modem', dort: 'Gegenstelle', beide: 'Beide Modems', still: 'Online' };
  const FOTO_KB = 34, TEXT_KB = 2;

  function aufbau(buehne, k) {
    buehne.innerHTML = `<div class="szene"><svg class="wand" viewBox="0 0 740 548" aria-hidden="true">${WAND}</svg>${monitor('a', 500, [34, 52, 432, 324], 434, [446, 102], 'monitor gross', true)}${monitor('b', 324, [14, 26, 296, 262], 316, [324, 128], 'monitor klein', false)}
      <div class="schirm">${SCHIRM}</div>
      <svg class="modem" viewBox="0 0 230 84" role="button" tabindex="0">${MODEM}</svg>
      <svg class="telefon" viewBox="0 0 210 158" role="button" tabindex="0" aria-label="Telefonhörer abnehmen">${TELEFON}</svg><p class="wink" aria-hidden="true">Hörer abnehmen?</p></div>`;
    const $ = s => buehne.querySelector(s), $$ = s => [...buehne.querySelectorAll(s)], ruhig = matchMedia('(prefers-reduced-motion:reduce)');
    const schirm = $('.schirm'), modem = $('.modem'), telefon = $('.telefon'), rolle = $('.rolle'), leinwand = $('canvas'), phasenfeld = $('.phasen'), nadel = $('.nadel'), regler = $('input'), haupt = $('.haupt'), meldung = $('.meldung');
    const g2 = leinwand.getContext('2d', { willReadFrequently: false });

    let zustand = 'aus', guete = 0.85;                     // aus | verbindet | online
    let auf = null;                                        // Aufzeichnung des letzten Anrufs
    let spieler = null, gewaehlt = -1, ab = false, fertig = null, geladen = 0;

    /* Anzeigen */
    const leds = Object.fromEntries($$('.led').map(e => [e.dataset.n, e]));
    const led = (n, an) => { if (leds[n].an !== an) { leds[n].an = an; leds[n].classList.toggle('leuchtet', an); } };
    const ledsStellen = () => { led('MR', true); led('TR', true); led('AA', false); led('OH', zustand !== 'aus'); led('CD', zustand === 'online'); led('HS', zustand === 'online'); led('RD', false); led('SD', false); hdd(false); };
    const hdd = an => $('.hdd').setAttribute('fill', an ? '#f2a93b' : '#5a4a26');
    const flackern = (rd, sd) => { if (ruhig.matches) { led('RD', rd > 0); led('SD', sd > 0); return; } led('RD', Math.random() < rd); led('SD', Math.random() < sd); };
    function zeige(blatt) {
      const imBlatt = document.activeElement.closest?.('.blatt') && schirm.contains(document.activeElement);
      schirm.dataset.blatt = blatt;
      for (const b of $$('.reiter button')) { const an = b.dataset.b === blatt; b.setAttribute('aria-selected', an); b.tabIndex = an ? 0 : -1; b.disabled = b.dataset.b === 'klang' ? !auf : b.dataset.b === 'seite' ? !geladen && zustand !== 'online' : false; }
      if (imBlatt && !document.activeElement.closest?.(`.${blatt}`)) $(`.reiter [data-b=${blatt}]`).focus({ preventScroll: true });   // Tastaturfokus nicht im verdeckten Blatt verlieren
      if (blatt === 'klang' && auf) rolle.scrollLeft = gewaehlt >= 0 ? auf.phasen[gewaehlt].von * PPS - rolle.clientWidth * 0.3 : zustand === 'verbindet' ? rolle.scrollLeft : 0;
    }
    function stelle(z) {
      zustand = z; buehne.dataset.zustand = z; haupt.textContent = z === 'aus' ? 'Verbinden' : 'Auflegen'; regler.disabled = z !== 'aus';
      modem.setAttribute('aria-label', z === 'aus' ? 'Modem: verbinden' : 'Modem: auflegen'); ledsStellen();
    }
    function satz(wer, frage, fach) { const w = $('.wer'); w.textContent = WER[wer] || wer; w.dataset.wer = wer; $('.frage').textContent = frage; $('.fach').textContent = fach; }
    const einladung = () => satz('Aufzeichnung', 'Tippe einen Abschnitt an', 'und hör ihn einzeln noch einmal.');

    /* Leitungsregler */
    const zacken = Array.from({ length: 91 }, () => Math.random() * 2 - 1);
    function leitungZeigen() {
      const g = guete, s = (1 - g) ** 1.4; $('.wort').textContent = g > 0.82 ? 'kurzer Weg, sauberes Kabel' : g > 0.58 ? 'gewöhnliche Hausleitung' : g > 0.34 ? 'langer Weg, altes Kabel' : 'feuchte Klemme, es rauscht';
      $('.draht path').setAttribute('d', 'M' + zacken.map((z, i) => `${i * 4} ${(20 + Math.sin(i * 0.42) * 9 * (0.35 + 0.65 * g) + z * 17 * s).toFixed(1)}`).join('L')); regler.setAttribute('aria-valuetext', $('.wort').textContent); regler.style.setProperty('--w', g * 100 + '%');
    }
    regler.oninput = () => { guete = regler.value / 100; leitungZeigen(); };

    /* Spektrogramm: eine Bildspalte je Sechzigstelsekunde aus dem AnalyserNode am Bus */
    const spalte = g2.createImageData(1, ZEILEN);
    function zeichneSpalten(x0, x1, werte, hzJeFach) {
      for (let y = 0; y < ZEILEN; y++) {
        const f = (FMAX - (FMAX - FMIN) * y / (ZEILEN - 1)) / hzJeFach, i = Math.floor(f), db = werte[i] + (werte[i + 1] - werte[i]) * (f - i), c = LUT[klemm(Math.round((db + 90) / 56 * 255), 0, 255) || 0];
        spalte.data.set([c[0], c[1], c[2], 255], y * 4);
      }
      for (let x = x0; x < x1; x++) g2.putImageData(spalte, x, 0);
    }
    function neueAufzeichnung(a) {
      auf = a; a.bis = 0; gewaehlt = -1; const b = Math.ceil(a.dauer * PPS); leinwand.width = b; leinwand.height = ZEILEN; $('.streifen').style.width = leinwand.style.width = b + 'px';
      g2.fillStyle = `rgb(${FARBEN[0]})`; g2.fillRect(0, 0, b, ZEILEN); phasenfeld.replaceChildren(); schirm.classList.remove('fertig');
    }
    function phaseAnlegen(i) {
      const p = auf.phasen[i], b = document.createElement('button'); b.type = 'button'; b.className = 'phase'; b.dataset.wer = p.wer; b.disabled = true; b.tabIndex = -1; b.style.left = p.von * PPS + 'px';
      const s = document.createElement('span'); s.textContent = p.kurz; b.append(s); b.setAttribute('aria-label', `${WER[p.wer]}: ${p.frage} ${p.fach}. Anhören`); b.onclick = () => waehle(i); phasenfeld.append(b); return b;
    }
    /* Aufzeichnung abschließen, auch wenn der Anruf mittendrin endet */
    function abschliessen(bis) {
      if (!auf) return; auf.bis = Math.min(auf.dauer, bis); auf.phasen = auf.phasen.filter(p => p.von < auf.bis - 0.05); if (!auf.phasen.length) { auf = null; return; }
      auf.phasen.at(-1).bis = auf.bis; const b = $$('.phase'); b.slice(auf.phasen.length).forEach(e => e.remove());
      auf.phasen.forEach((p, i) => { const e = b[i] || phaseAnlegen(i); e.disabled = false; e.tabIndex = i ? -1 : 0; e.style.width = (p.bis - p.von) * PPS + 'px'; });
      $('.streifen').style.width = Math.ceil(auf.bis * PPS) + 'px'; schirm.classList.add('fertig'); nadel.style.display = 'none';
    }

    function spielerAus() { if (!spieler) return; const { q, g } = spieler, t = k.jetzt; spieler = null; g.gain.setTargetAtTime(0, t, 0.006); try { q.stop(t + 0.05); } catch {} nadel.style.display = 'none'; }
    function spiele(t, von, dauer) {
      const q = k.merke(k.ctx.createBufferSource()), { ein, g } = lautsprecher(k, 0.32); q.buffer = auf.puffer; q.connect(ein); q.start(t, von, dauer); spieler = { q, g }; return spieler;
    }

    /* Einen Abschnitt der fertigen Aufzeichnung noch einmal hören */
    function waehle(i, holen) {
      if (!auf || !schirm.classList.contains('fertig')) return;
      i = klemm(i, 0, auf.phasen.length - 1); const p = auf.phasen[i], e = $$('.phase'); gewaehlt = i; spielerAus();
      e.forEach((b, j) => { b.setAttribute('aria-pressed', j === i); b.tabIndex = j === i ? 0 : -1; }); schirm.classList.add('mit-wahl'); satz(p.wer, p.frage, p.fach); if (holen) e[i].focus({ preventScroll: true });
      const m = p.von * PPS - (rolle.clientWidth - (p.bis - p.von) * PPS) / 2; rolle.scrollTo({ left: m, behavior: ruhig.matches ? 'auto' : 'smooth' });
      const t0 = k.jetzt + 0.03, d = p.bis - p.von, s = spiele(t0, p.von, d); nadel.style.display = 'block';
      k.bild(() => { if (spieler !== s) return false; const x = k.jetzt - t0; nadel.style.transform = `translateX(${(p.von + klemm(x, 0, d)) * PPS}px)`; if (x > d) { spielerAus(); return false; } });
    }

    /* Anruf */
    async function verbinden() {
      if (zustand !== 'aus') return; if (ab) hoererAuf();
      spielerAus(); geladen = 0; meldung.hidden = true; stelle('verbindet'); schirm.classList.remove('mit-wahl');
      neueAufzeichnung(anruf(guete)); auf.puffer = puffer(k, auf.d); auf.d = null; satz('amt', 'Die Leitung ist frei', 'Wählton, 425 Hz'); zeige('klang'); rolle.scrollLeft = 0;
      const a = auf, mess = k.ctx.createAnalyser(); mess.fftSize = 2048; mess.smoothingTimeConstant = 0; mess.minDecibels = -120; k.aus.connect(mess);
      const werte = new Float32Array(mess.frequencyBinCount), hz = k.ctx.sampleRate / mess.fftSize, t0 = k.jetzt + 0.12, halb = mess.fftSize / 2 / k.ctx.sampleRate;
      relais(k, t0 - 0.02); relais(k, t0 + a.aus, 0.8); spiele(t0, 0, a.dauer);
      let x = 0, i = -1, knopf = null; nadel.style.display = 'block';
      return new Promise(ok => {
        fertig = ok;
        k.bild(() => {
          if (zustand !== 'verbindet' || auf !== a) return false;
          const t = k.jetzt - t0, xn = klemm(Math.floor((t - halb) * PPS), 0, leinwand.width); a.bis = Math.max(0, t);
          if (xn > x) { mess.getFloatFrequencyData(werte); zeichneSpalten(x, xn, werte, hz); x = xn; }
          while (i + 1 < a.phasen.length && t >= a.phasen[i + 1].von) { if (knopf) knopf.style.width = (a.phasen[i].bis - a.phasen[i].von) * PPS + 'px'; i++; knopf = phaseAnlegen(i); const p = a.phasen[i]; satz(p.wer, p.frage, p.fach); if (p.wer === 'still') { led('CD', true); led('HS', true); } }
          if (knopf) knopf.style.width = Math.max(0, xn - a.phasen[i].von * PPS) + 'px';
          if (a.phasen[i]?.kurz === 'Tonwahl') $('.fach').textContent = `Tonwahl, zwei Töne je Ziffer: ${gewaehlteZiffern(a.ziffern.filter(z => z <= t).length)}`;
          led('SD', !!a.phasen[i] && ['CM', 'TRN'].includes(a.phasen[i].kurz) && (ruhig.matches || Math.random() < 0.6));
          nadel.style.transform = `translateX(${xn}px)`; rolle.scrollLeft = xn - rolle.clientWidth * 0.82;
          if (t >= a.dauer) { spieler = null; abschliessen(a.dauer); online(); return false; }
        });
      });
    }
    const gewaehlteZiffern = n => { let s = ''; for (const z of NUMMER) { if (z !== ' ' && !n--) break; s += z; } return s.trim(); };

    function online() {
      stelle('online'); geladen = 0.001; einladung(); zeige('seite'); const ok = fertig; fertig = null; ok?.(true);
      const jeSek = auf.rate / 8000, zeilen = 80, foto = $('.foto'), t0 = performance.now(); $('.tempo').textContent = `${auf.rate.toLocaleString('de-DE')} bit/s`; meldung.hidden = true;
      let z = 0; seiteBis(0);
      k.bild(() => {
        if (zustand !== 'online') return false;
        const kb = klemm(((performance.now() - t0) / 1000 - 0.25) * jeSek, 0, TEXT_KB + FOTO_KB); geladen = Math.max(0.001, kb); seiteBis(kb);
        const n = Math.floor(klemm((kb - TEXT_KB) / FOTO_KB, 0, 1) * zeilen); if (n !== z || !n) { z = n; foto.style.clipPath = `inset(0 0 ${100 - n / zeilen * 100}% 0)`; }
        if (kb >= TEXT_KB + FOTO_KB) { led('RD', false); led('SD', false); hdd(false); $('.stand').textContent = `Fertig nach ${((TEXT_KB + FOTO_KB) / jeSek).toFixed(1).replace('.', ',')} Sekunden`; return false; }
        if (Math.random() < 0.3 || ruhig.matches) { flackern(0.75, 0.18); hdd(!ruhig.matches && Math.random() < 0.3); }
      });
    }
    function seiteBis(kb) {
      const teile = $$('.links>*'); teile.forEach((e, i) => { e.style.visibility = kb > TEXT_KB * (i + 0.5) / teile.length ? 'visible' : 'hidden'; }); $('.rahmen').style.visibility = kb > TEXT_KB * 0.9 ? 'visible' : 'hidden';
      $('.stand').textContent = kb <= 0 ? 'Verbunden, warte auf Antwort' : kb < TEXT_KB ? 'Lade Text' : `Foto: ${Math.floor(kb - TEXT_KB)} von ${FOTO_KB} KB`;
    }

    /* Ende der Verbindung. grund: 'hoerer' | 'aufgelegt' */
    function trennen(grund) {
      const vorher = zustand; if (vorher === 'aus') return; if (vorher === 'verbindet') { spielerAus(); abschliessen(auf.bis); }
      stelle('aus'); const ok = fertig; fertig = null; ok?.(false);
      const m2 = grund === 'hoerer' ? 'Im Haus hat jemand den Hörer abgenommen. Telefon und Modem teilen sich eine Leitung.' : 'Du hast aufgelegt.';
      if (vorher === 'online') { $('.stand').textContent = geladen >= TEXT_KB + FOTO_KB ? 'Nicht mehr verbunden' : `Abgebrochen bei ${Math.floor(geladen)} von ${TEXT_KB + FOTO_KB} KB`; $('.tempo').textContent = ''; $('.m1').textContent = 'Verbindung getrennt'; $('.m2').textContent = m2; meldung.hidden = false; zeige(schirm.dataset.blatt); }
      else if (auf) { satz('NO CARRIER', 'Verbindung abgebrochen', m2); schirm.dataset.blatt = 'klang'; zeige('klang'); rolle.scrollLeft = 1e6; } else zeige('wahl');
    }
    const schalten = () => { if (zustand === 'aus') verbinden(); else { relais(k, k.jetzt + 0.01); trennen('aufgelegt'); } };

    /* Telefon: hängt an derselben Leitung */
    const hoerer = $('.hoerer'), schnur = $$('.schnur'); let hub = 0;
    function hoererStellen(h) {
      hub = h; hoerer.setAttribute('transform', `translate(${-6 * h} ${-46 * h}) rotate(${-9 * h} 105 40)`);
      const a = -9 * h * Math.PI / 180, dx = 12 - 105, dy = 60 - 40, x0 = 105 + dx * Math.cos(a) - dy * Math.sin(a) - 6 * h, y0 = 40 + dx * Math.sin(a) + dy * Math.cos(a) - 46 * h, x1 = 20, y1 = 138, n = 9; let d = `M${x0.toFixed(1)} ${y0.toFixed(1)}`;
      for (let i = 1; i <= n * 8; i++) { const s = i / (n * 8), w = s * n * ZP, bauch = Math.sin(Math.PI * s) * -7 * (1 - 0.6 * h); d += `L${(x0 + (x1 - x0) * s + bauch + Math.sin(w) * 5 * Math.min(1, 6 * s, 6 * (1 - s))).toFixed(1)} ${(y0 + (y1 - y0) * s + (Math.cos(w) - 1) * 2.2).toFixed(1)}`; }
      schnur.forEach(e => e.setAttribute('d', d));
    }
    function heben(ziel) { if (ruhig.matches) return hoererStellen(ziel); const von = hub; k.bild(s => { const x = Math.min(1, s / 0.2), e = 1 - (1 - x) ** 3; hoererStellen(von + (ziel - von) * e); return x < 1; }); }
    let ohr = null, abNr = 0;
    /* Hörmuschel: enges Band, leise */
    function muschel(p) { const [h, l, l2] = [['highpass', 520, 0.7], ['lowpass', 3100, 2], ['lowpass', 3300, 0.7]].map(([type, f, Q]) => { const b = k.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = Q; return b; }), g = k.ctx.createGain(); g.gain.value = p; h.connect(l).connect(l2).connect(g).connect(k.aus); return { ein: h, g }; }
    function hoererAuf() { if (!ab) return; ab = false; abNr++; $('.wink').hidden = false; klappern(k, k.jetzt + 0.05, 1); if (ohr) { ohr.g.gain.setTargetAtTime(0, k.jetzt, 0.008); ohr = null; } heben(0); telefon.setAttribute('aria-label', 'Telefonhörer abnehmen'); }
    /* Abheben: Man hört die Modems in der Leitung rauschen, bis das eigene aufgibt; danach den Wählton */
    async function hoererAb() {
      if (ab) return hoererAuf();
      ab = true; $('.wink').hidden = true; const nr = ++abNr, t = k.jetzt + 0.01, m = ohr = muschel(0.5); telefon.setAttribute('aria-label', 'Telefonhörer auflegen');
      k.stoss({ t, dauer: 0.012, freq: 1500, q: 0.8, pegel: 0.32 }); k.koerper({ t: t + 0.004, pegel: 0.3, moden: [[330, 0.6, 0.05], [860, 0.4, 0.03], [1650, 0.25, 0.02]] }); heben(1);
      let warte = 0.3;
      if (zustand !== 'aus') {
        const r = k.rauschen(), g = k.ctx.createGain(); g.gain.setValueAtTime(0, t + 0.08); g.gain.linearRampToValueAtTime(0.5, t + 0.1); for (let x = 0.14; x < 0.78; x += zufall(0.04, 0.11)) g.gain.setValueAtTime(zufall(0.3, 0.58), t + x); g.gain.setValueAtTime(0, t + 0.82); r.connect(g).connect(m.ein); r.start(t + 0.08); r.stop(t + 0.9);
        if (zustand === 'verbindet') spieler?.g.gain.setTargetAtTime(0, t + 0.25, 0.02);
        relais(k, t + 0.82, 0.9); await k.warte(0.84); if (zustand !== 'aus') trennen('hoerer'); warte = 0.2;
      }
      if (nr !== abNr) return; const t1 = k.jetzt + warte; k.ton({ t: t1, freq: 425, dauer: 0.85, pegel: 0.26, an: 0.006, ab: 0.006, ziel: m.ein });
      await k.warte(warte + 0.92); if (nr === abNr) hoererAuf();
    }

    /* Bedienung */
    haupt.onclick = schalten; $('.neu-waehlen').onclick = () => zeige('wahl'); $('.ansehen').onclick = () => { gewaehlt = -1; schirm.classList.remove('mit-wahl'); einladung(); zeige('klang'); };
    $$('.reiter button').forEach(b => { b.onclick = () => zeige(b.dataset.b); b.onkeydown = e => { const r = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!r) return; e.preventDefault(); const l = $$('.reiter button').filter(x => !x.disabled), n = l[(l.indexOf(b) + r + l.length) % l.length]; zeige(n.dataset.b); n.focus({ preventScroll: true }); }; });
    phasenfeld.onkeydown = e => { const r = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (r) { e.preventDefault(); waehle($$('.phase').indexOf(document.activeElement) + r, true); } };
    $('.vor').onclick = () => waehle(gewaehlt < 0 ? 0 : gewaehlt - 1); $('.nach').onclick = () => waehle(gewaehlt + 1);
    for (const [e, tun] of [[modem, schalten], [telefon, hoererAb]]) { e.onclick = tun; e.onkeydown = v => { if (v.key === 'Enter' || v.key === ' ') { v.preventDefault(); if (!v.repeat) tun(); } }; }

    hoererStellen(0); leitungZeigen(); stelle('aus'); zeige('wahl');

    return {
      async vorfuehren() {
        zeige('wahl'); haupt.classList.add('gedrueckt'); await k.warte(0.25); haupt.classList.remove('gedrueckt');
        if (!await verbinden()) return; await k.warte(2.1); await hoererAb(); await k.warte(0.25);
        meldung.hidden = true; einladung(); zeige('klang');
      },
      ruhe() {
        haupt.classList.remove('gedrueckt'); spieler = null; ohr = null; abNr++; ab = false; $('.wink').hidden = false; fertig = null; hoererStellen(0); telefon.setAttribute('aria-label', 'Telefonhörer abnehmen'); nadel.style.display = 'none';
        if (zustand === 'verbindet') { abschliessen(auf ? auf.bis : 0); if (auf) einladung(); }
        if (zustand === 'online') { $('.stand').textContent = geladen >= TEXT_KB + FOTO_KB ? 'Nicht mehr verbunden' : `Abgebrochen bei ${Math.floor(geladen)} von ${TEXT_KB + FOTO_KB} KB`; $('.tempo').textContent = ''; }
        if (zustand !== 'aus') { stelle('aus'); zeige(schirm.dataset.blatt === 'klang' && !auf ? 'wahl' : schirm.dataset.blatt); } else ledsStellen();
      }
    };
  }

  Museum.exponat({
    id: 'modem', name: '56k-Modem', zeit: 'Der letzte Einwahltarif in Deutschland endete im Januar 2023',
    bedienung: 'Klicke auf „Verbinden“ und lies mit, was die beiden Modems einander fragen. Danach kannst du jeden Abschnitt einzeln anhören, die Leitung verschlechtern oder mitten im Laden den Hörer abnehmen.',
    schild: {
      was: 'Ein Modem übersetzte die Daten des Computers in Töne, damit sie durch eine Leitung passten, die nur für Sprache gebaut war. Abgerechnet wurde meist nach Minuten über die Telefonrechnung. Und wer im Haus zum Hörer griff, warf die anderen aus dem Netz.',
      ende: 'Im Juli 1999 gingen in acht deutschen Städten die ersten T-DSL-Anschlüsse in Betrieb: 768 kbit/s statt höchstens 56. 2008 zählte die Telekom gut 13 Millionen DSL-Anschlüsse. Die Einwahl überlebte in der Nische, bis Vodafone im Januar 2023 den letzten Tarif abschaltete.',
      klang: 'Durch das Telefonnetz passt nur der Bereich der Sprache, etwa 300 bis 3300 Hz. Deshalb hört man mit, wie zwei Modems sich einigen: Ein Ton von 2100 Hz schaltet die Echosperren im Netz ab, 21 Prüftöne messen die Leitung aus, und das Rauschen danach sind verwürfelte Daten, an denen sich beide Seiten aufeinander einstellen. Steht die Verbindung, geht der Lautsprecher aus. Unser Anruf ist auf 16 Sekunden gestrafft, der Mitschnitt in der ersten Quelle dauert 28; die übertragenen Bits und Trainingsmuster sind nachempfunden, nicht bitgenau.'
    },
    quellen: [
      { titel: 'Shannon Capacity: Dial-up Internet, ein V.90-Verbindungsaufbau Schritt für Schritt (englisch)', url: 'https://www.shannon-capacity.com/a/dialup.html' },
      { titel: 'RFC 4734: Antwortton ANSam, V.8 und die Frequenzen von V.21 (englisch)', url: 'https://rfc-editor.org/rfc/rfc4734' },
      { titel: 'US-Patent 6452963: Prüftöne L1 und L2 im 150-Hz-Raster, Töne A und B (englisch)', url: 'https://patents.google.com/patent/US6452963B1/en' },
      { titel: 'Intel-Modemhandbuch: Liste der V.90-Verbindungsraten (englisch)', url: 'https://auto.manualsonline.com/manuals/mfg/intel/md566x.html?p=57' },
      { titel: 'Microsoft: Welche Raten ein 56k-Modem in der Praxis erreicht (englisch)', url: 'https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-server-2003/cc782253(v=ws.10)' },
      { titel: 'Wikipedia: Hörton, die Töne der deutschen Vermittlungsstellen', url: 'https://de.wikipedia.org/wiki/H%C3%B6rton' },
      { titel: 'Teltarif: Das war Internet by Call, Surfen per Modem und ISDN', url: 'https://www.teltarif.de/schmalband' },
      { titel: 'Wikipedia: T-DSL, Start und Anschlusszahlen', url: 'https://de.wikipedia.org/wiki/T-DSL' },
      { titel: 'Bundesnetzagentur: Rufnummern für Medienproduktionen, daher die Nummer auf dem Bildschirm', url: 'https://bundesnetzagentur.de/DE/Fachthemen/Telekommunikation/Nummerierung/DramaNumbers/artikel.html' }
    ],
    mini: `<svg viewBox="0 0 240 200" aria-hidden="true">${MINI}</svg>`,
    probe(k, t) {
      const q = k.merke(k.ctx.createBufferSource()), { ein } = lautsprecher(k, 0.32); q.buffer = puffer(k, kurzfassung()); q.connect(ein); q.start(t); relais(k, t + 2.87, 0.8); return 2.98;
    },
    aufbau
  });
})();
