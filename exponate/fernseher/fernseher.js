/* Röhrenfernseher: Farbgerät der Siebziger mit sechs Programmen, Zimmerantenne und Bildröhre auf Canvas. */
(() => {
  'use strict';

  const zufall = (a, b) => a + Math.random() * (b - a);
  const enge = (x, a, b) => Math.min(b, Math.max(a, x));
  const weich = (a, b, x) => { x = enge((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

  /* ───────────── Klang ───────────── */

  /* Schwerer Netzschalter: Weg, Federschlag, Schlag ins Gehäuse, nachklingende Feder. */
  function schalter(k, t, ein) {
    const v = zufall(0.92, 1.06), s = t + 0.035, laut = ein ? 1 : 0.88;
    k.stoss({ t, dauer: 0.028, freq: 900 * v, q: 0.8, pegel: 0.09 });
    k.stoss({ t: s, dauer: 0.005, freq: 3100 * v, q: 0.7, pegel: 0.38 * laut });
    k.stoss({ t: s + 0.001, dauer: 0.022, freq: 780 * v, q: 0.9, pegel: 0.42 * laut });
    const tief = ein ? 1 : 1.13;
    for (const ziel of [k.aus, k.hall('zimmer', 0.22)])
      k.koerper({ t: s, pegel: (ziel === k.aus ? 0.27 : 0.22) * laut, ziel, moden: [[104 * tief, 0.9, 0.13], [187 * tief, 0.7, 0.15], [342 * tief, 0.55, 0.1], [618, 0.34, 0.07], [1270, 0.24, 0.04], [2350, 0.12, 0.022]] });
    k.koerper({ t: s + 0.002, pegel: 0.09, moden: [[1830, 0.5, 0.2], [2745, 0.35, 0.14], [3980, 0.16, 0.08]] });
    const r = s + zufall(0.1, 0.13);                          // Finger weg, der Knopf federt zurück
    k.stoss({ t: r, dauer: 0.009, freq: 1700 * v, q: 0.9, pegel: 0.16 });
    k.koerper({ t: r, pegel: 0.09, moden: [[260, 0.8, 0.05], [540, 0.6, 0.04], [1430, 0.3, 0.02]] });
  }

  /* Entmagnetisierung: Netzstrom durch die Spule, 50 Hz. Die Kraft geht mit dem Quadrat des Feldes, also brummt es
     mit 100 Hz und etwas 50 Hz; bei starkem Ausschlag schlägt das Blech an. Der Kaltleiter würgt den Strom ab. */
  function entmagnetisieren(k, t, stark) {
    const c = k.ctx, sr = c.sampleRate, n = Math.floor(sr * 1.7), b = c.createBuffer(1, n, sr), d = b.getChannelData(0), ph = zufall(0, 3);
    const obertoene = [[50, 0.2, 1], [100, 0.8, 1], [200, 0.62, 1.15], [300, 0.5, 1.35], [400, 0.36, 1.6], [500, 0.26, 1.9], [600, 0.2, 2.2], [800, 0.12, 2.6], [1000, 0.08, 3]].map(([f, p, x], i) => [f * 6.28319, p, x, i * i * 1.9 + zufall(-0.4, 0.4)]);
    let blech = 0;
    for (let i = 0; i < n; i++) {
      const s = i / sr, e = (0.6 * Math.exp(-s / 0.2) + 0.4 * Math.exp(-s / 0.5)) * weich(0, 0.03, s) * Math.min(1, (1.7 - s) / 0.25);
      let y = 0; for (const [w, p, x, o] of obertoene) y += p * Math.pow(e, x) * Math.sin(w * s + o);
      const feld = e * (Math.sin(314.159 * s + ph) + 0.15), anschlag = Math.max(0, feld * feld - 0.16);
      blech += 0.5 * (anschlag * (Math.random() * 2 - 1) - blech);
      d[i] = Math.tanh(y * 0.75) + blech * 1.7;
    }
    const q = k.merke(c.createBufferSource()), hp = c.createBiquadFilter(), g = c.createGain();
    q.buffer = b; hp.type = 'highpass'; hp.frequency.value = 48; g.gain.value = 0.34 * stark; q.connect(hp); hp.connect(g);
    for (const [f, guete, p] of [[207, 7, 0.5], [452, 13, 0.7], [703, 12, 0.8], [1190, 9, 0.8]]) {   // Bleche und Halterungen
      const bp = c.createBiquadFilter(), bg = c.createGain(); bp.type = 'bandpass'; bp.frequency.value = f * zufall(0.99, 1.01); bp.Q.value = guete; bg.gain.value = p;
      hp.connect(bp).connect(bg).connect(g);
    }
    g.connect(k.aus); g.connect(k.hall('zimmer', 0.2)); q.start(t);
  }

  /* Hochspannung auf dem Glas: vereinzelte winzige Entladungen, erst dicht, dann seltener. */
  function knistern(k, t, dauer, pegel) {
    const c = k.ctx, sr = c.sampleRate, n = Math.floor(sr * dauer), b = c.createBuffer(1, n, sr), d = b.getChannelData(0);
    let s = 0.004;
    while (s < dauer - 0.01) {
      const x = s / dauer, a = Math.pow(Math.random(), 2.6) * (1 - x * 0.8), f = zufall(2300, 6200), ab = zufall(0.00012, 0.0006), o = Math.floor(s * sr);
      for (let i = 0; i < sr * 0.004 && o + i < n; i++) d[o + i] += a * Math.exp(-i / sr / ab) * (Math.sin(6.283 * f * i / sr) * 0.6 + (Math.random() - 0.5) * 0.9);
      s += -Math.log(1 - Math.random()) / (Math.random() < 0.3 ? 420 : 75 * (1.15 - x));
    }
    let zisch = 0; for (let i = 0; i < n; i++) { const x = i / n, w = Math.random() * 2 - 1; d[i] += (w - zisch) * 0.02 * Math.sin(Math.PI * Math.pow(x, 0.4)); zisch = w; }
    const q = k.merke(c.createBufferSource()), hp = c.createBiquadFilter(), g = c.createGain(); q.buffer = b; hp.type = 'highpass'; hp.frequency.value = 1500; g.gain.value = pegel;
    q.connect(hp).connect(g); g.connect(k.aus); g.connect(k.hall('zimmer', 0.2)); q.start(t);
  }

  /* Programmtasten mit gegenseitiger Auslösung: Die neue rastet ein, die alte springt heraus. */
  function tastenklang(k, t, loesen) {
    const v = zufall(0.94, 1.07);
    k.stoss({ t, dauer: 0.007, freq: 2400 * v, q: 0.8, pegel: 0.24 });
    k.koerper({ t, pegel: 0.17, moden: [[310 * v, 0.8, 0.06], [655 * v, 0.6, 0.045], [1490 * v, 0.4, 0.025], [2900, 0.15, 0.015]] });
    if (loesen) {
      const s = t + zufall(0.028, 0.04);
      k.stoss({ t: s, dauer: 0.012, freq: 1500 * v, q: 0.8, pegel: 0.3 });
      k.koerper({ t: s, pegel: 0.24, moden: [[214 * v, 0.9, 0.08], [447 * v, 0.7, 0.06], [980, 0.4, 0.035], [2120, 0.25, 0.05]] });
    }
    k.stoss({ t: t + zufall(0.1, 0.13), dauer: 0.006, freq: 1900 * v, pegel: 0.07 });
  }

  /* Kleiner Ovallautsprecher im Holzkasten: wenig Bass, Kastenton um 230 Hz, Präsenz, oben Schluss. */
  function lautsprecher(k, laut) {
    const c = k.ctx, ein = c.createGain(), aus = c.createGain(); let x = ein;
    for (const [typ, f, q, p] of [['highpass', 165, 0.8], ['peaking', 232, 1.6, 6], ['peaking', 640, 1.2, -3], ['peaking', 1450, 1.4, 3], ['peaking', 2900, 1.5, 4], ['lowpass', 5600, 0.6], ['lowpass', 6800, 0.7]]) {
      const b = c.createBiquadFilter(); b.type = typ; b.frequency.value = f; b.Q.value = q; if (p) b.gain.value = p; x.connect(b); x = b;
    }
    aus.gain.value = laut; x.connect(aus); aus.connect(k.aus); aus.connect(k.hall('gehaeuse', 0.25)); aus.connect(k.hall('zimmer', 0.12));
    return { ein, aus };
  }

  /* Töne der Programme, alle selbst geschrieben. [Halbton über a1, Länge in Schritten] */
  const hz = n => 440 * Math.pow(2, n / 12);
  const PRAERIE = [[7, 2], [10, 1], [12, 1], [14, 4], [12, 1], [10, 1], [7, 2], [5, 4], [7, 2], [10, 1], [7, 1], [5, 2], [2, 2], [7, 6], [null, 2]];
  const WARTEN = [[3, 7, 10], [0, 3, 7], [5, 8, 12], [-2, 2, 5]];
  const NACHT = [[15, 1], [12, 1], [8, 1], [10, 2], [12, 1], [13, 1], [10, 1], [7, 1], [8, 3], [17, 1], [13, 1], [10, 1], [12, 2], [15, 1], [13, 1], [10, 1], [7, 1], [8, 3]];
  const NACHTSCHLAG = 0.6, NACHTENDE = 24 * NACHTSCHLAG + 1.6, GALOPP = 0.44;
  const glocke = (k, ziel, t, f, pegel, ab = 1.4) => k.koerper({ t, pegel, ziel, streuung: 0.001, moden: [[f, 0.8, ab], [f * 2.01, 0.14, ab * 0.5], [f * 4.02, 0.12, ab * 0.22]] });

  /* ───────────── Fernsehprogramme, je 320 × 240 ───────────── */

  const B = 320, H = 240;
  const flaeche = (g, farbe, x, y, b, h) => { g.fillStyle = farbe; g.fillRect(x, y, b, h); };
  const scheibe = (g, farbe, x, y, r) => { g.fillStyle = farbe; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const vieleck = (g, farbe, p) => { g.fillStyle = farbe; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.fill(); };
  const schrift = (g, text, x, y, gr, farbe, lage = 'center', dicke = 700) => { g.font = `${dicke} ${gr}px Archivo,"Helvetica Neue",Arial,sans-serif`; g.textAlign = lage; g.fillStyle = farbe; g.fillText(text, x, y); };

  function testbild(g) {
    flaeche(g, '#70706e', 0, 0, B, H);
    for (let x = 0; x <= B; x += 20) flaeche(g, '#d8d8d4', x - 0.75, 0, 1.5, H);
    for (let y = 0; y <= H; y += 20) flaeche(g, '#d8d8d4', 0, y - 0.75, B, 1.5);
    for (let i = 0; i < 16; i++) for (const y of [0, 228]) flaeche(g, (i + (y ? 1 : 0)) % 2 ? '#f0f0ec' : '#101010', i * 20, y, 20, 12);
    for (let i = 0; i < 12; i++) for (const x of [0, 308]) flaeche(g, (i + (x ? 1 : 0)) % 2 ? '#f0f0ec' : '#101010', x, i * 20, 12, 20);
    flaeche(g, '#c8641e', 20, 80, 20, 80); flaeche(g, '#1f8c8a', 280, 80, 20, 80);
    g.save(); g.beginPath(); g.arc(160, 120, 104, 0, 7); g.clip();
    flaeche(g, '#efefea', 0, 0, B, H);
    for (let i = 0; i < 24; i += 2) {                          // Fächer für die Schärfe
      const a = Math.PI + (i + 0.5) * Math.PI / 24, b = a + Math.PI / 24;
      vieleck(g, '#141414', [160, 104, 160 + 130 * Math.cos(a), 104 + 130 * Math.sin(a), 160 + 130 * Math.cos(b), 104 + 130 * Math.sin(b)]);
    }
    scheibe(g, '#efefea', 160, 104, 34); scheibe(g, '#d8432a', 160, 104, 24); scheibe(g, '#efefea', 160, 104, 13);
    ['#d9c21c', '#28b3b8', '#2fa345', '#b53ba6', '#c9322b', '#2b46b8'].forEach((f, i) => flaeche(g, f, 52 + i * 36, 104, 36.5, 42));
    flaeche(g, '#141414', 0, 146, B, 24);
    [10, 7, 5, 4, 3].forEach((w, i) => { flaeche(g, '#efefea', 62 + i * 40, 146, 36, 24); for (let x = 0; x < 36; x += w) flaeche(g, '#141414', 62 + i * 40 + x, 146, w / 2, 24); });
    ['#141414', '#444', '#777', '#aaa', '#d6d6d2', '#fff'].forEach((f, i) => flaeche(g, f, 70 + i * 30, 170, 30.5, 18));
    flaeche(g, '#141414', 0, 188, B, 40);
    schrift(g, 'TESTBILD', 160, 205, 16, '#f4f4ee', 'center', 750);
    g.restore();
    g.strokeStyle = '#f4f4ee'; g.lineWidth = 2.5; g.beginPath(); g.arc(160, 120, 104, 0, 7); g.stroke();
  }

  function uhr(g) {
    flaeche(g, '#1c3f7c', 0, 0, B, H); flaeche(g, '#163265', 0, 178, B, 62);
    const d = new Date(), s = d.getSeconds(), m = d.getMinutes() + s / 60, h = d.getHours() % 12 + m / 60;
    scheibe(g, '#0f2650', 164, 101, 82); scheibe(g, '#f3efe4', 160, 97, 82);
    const strich = (w, a, b, dick, farbe) => { g.save(); g.translate(160, 97); g.rotate(w * Math.PI / 30); flaeche(g, farbe, -dick / 2, -b, dick, b - a); g.restore(); };
    for (let i = 0; i < 60; i++) strich(i, i % 5 ? 71 : 60, 76, i % 5 ? 2 : 5.5, '#1a1a1c');
    strich(h * 5, -12, 42, 8, '#1a1a1c'); strich(m, -12, 66, 6, '#1a1a1c'); strich(s, -20, 62, 2.6, '#e0561f');
    scheibe(g, '#e0561f', 160, 97, 5.5);
    schrift(g, 'Gleich: Nachrichten', 160, 215, 21, '#f3efe4');
  }

  function pferd(g, x, y, p) {
    g.save(); g.translate(x, y - Math.abs(Math.sin(p)) * 4); g.rotate(Math.sin(p) * 0.05); g.scale(1.45, 1.45);
    g.fillStyle = g.strokeStyle = '#121212'; g.lineCap = 'round'; g.lineJoin = 'round';
    const bein = (hx, hy, ph, hinten) => {
      const a = Math.sin(p + ph) * 0.95 + (hinten ? -0.1 : 0.15), knick = Math.max(0, Math.cos(p + ph)) * 1.25 + 0.1;
      const kx = hx + Math.sin(a) * 12, ky = hy + Math.cos(a) * 12, u = a - knick, fx = kx + Math.sin(u) * 12.5, fy = ky + Math.cos(u) * 12.5;
      g.lineWidth = 5; g.beginPath(); g.moveTo(hx, hy); g.lineTo(kx, ky); g.stroke();
      g.lineWidth = 2.8; g.beginPath(); g.moveTo(kx, ky); g.lineTo(fx, fy); g.lineTo(fx + 2, fy + 0.6); g.stroke();
    };
    bein(-17, 3, 0.2, true); bein(-14, 4, 0.9, true); bein(16, 4, 2.6, false); bein(19, 3, 3.3, false);
    for (const e of [[0, 0, 24, 8.5], [14, -1, 11, 10], [-15, -1.5, 12, 10]]) { g.beginPath(); g.ellipse(...e, 0, 0, 7); g.fill(); }
    vieleck(g, '#121212', [10, -8, 25, -27, 33, -24, 25, 4]);
    vieleck(g, '#121212', [25, -27, 28, -33, 31, -28, 45, -18, 43.5, -13, 38, -13.5, 30, -18]);
    g.lineWidth = 4.5; g.beginPath(); g.moveTo(-25, -6); g.quadraticCurveTo(-36, -14 + Math.sin(p) * 3, -45, -3 + Math.sin(p - 1) * 5); g.stroke();
    g.lineWidth = 6; g.beginPath(); g.moveTo(-1, -9); g.lineTo(5, 1); g.lineTo(2, 10); g.stroke();
    vieleck(g, '#121212', [-6, -8, 5, -8, 8, -28, -3, -29]);
    g.lineWidth = 4; g.beginPath(); g.moveTo(4, -25); g.lineTo(11, -16); g.lineTo(21, -17); g.stroke();
    g.beginPath(); g.ellipse(4, -33, 4.4, 5.2, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(4.5, -36.5, 11, 2.2, -0.06, 0, 7); g.fill(); vieleck(g, '#121212', [-1.5, -36, 0, -45, 4, -43.6, 8, -45, 10, -36]);
    g.restore();
  }

  function western(g, s) {
    flaeche(g, '#bdbdbd', 0, 0, B, H); flaeche(g, '#cfcfcf', 0, 84, B, 90);
    scheibe(g, '#ededed', 214, 92, 52);
    const fern = -(s * 5) % 400;
    for (const o of [0, 400]) {
      vieleck(g, '#999', [fern + o + 10, 172, fern + o + 30, 112, fern + o + 84, 108, fern + o + 100, 172]);
      vieleck(g, '#999', [fern + o + 236, 172, fern + o + 246, 128, fern + o + 292, 126, fern + o + 306, 172]);
      vieleck(g, '#898989', [fern + o + 64, 172, fern + o + 84, 108, fern + o + 100, 172]); vieleck(g, '#898989', [fern + o + 282, 172, fern + o + 292, 126, fern + o + 306, 172]);
    }
    flaeche(g, '#6e6e6e', 0, 168, B, 72); flaeche(g, '#474747', 0, 196, B, 44);
    const nah = i => ((i * 233 - s * 92) % 466 + 466) % 466 - 60;
    for (const i of [0, 1]) { const x = nah(i), h = 1 + i * 0.35; g.fillStyle = '#2b2b2b'; for (const [a, b, c, d, r] of [[0, -62, 11, 64, 5], [-15, -40, 7, 22, 3.5], [-15, -26, 18, 7, 3.5], [19, -52, 7, 26, 3.5], [8, -32, 18, 7, 3.5]]) { g.beginPath(); g.roundRect(x + a * h, 200 + b * h, c * h, d * h, r * h); g.fill(); } }
    const p = s / GALOPP * Math.PI * 2;
    for (let i = 0; i < 6; i++) { const a = (s * 1.6 + i / 6) % 1; scheibe(g, `rgba(150,150,150,${0.5 * (1 - a)})`, 118 - a * 96 - i * 2, 212 - a * 14, 3 + a * 9); }
    pferd(g, 158, 170, p);
    for (let i = 0; i < 26; i++) { const x = ((i * 71 - s * 185) % 360 + 360) % 360 - 20; flaeche(g, i % 3 ? '#2b2b2b' : '#5e5e5e', x, 218 + (i * 37) % 20, 5 + i % 4 * 4, 1.5); }
    if (Math.floor(s * 2.3) % 5 === 1) flaeche(g, 'rgba(240,240,240,.35)', 60 + Math.floor(s * 2.3) * 47 % 220, 0, 1, H);
  }

  function geduld(g, s) {
    flaeche(g, '#ead9ae', 0, 0, B, H);
    const mx = 320, my = 250;
    ['#6b2f1c', '#c94a1e', '#e88a25', '#f0bd45'].forEach((f, i) => scheibe(g, f, mx, my, 176 - i * 27));
    scheibe(g, '#ead9ae', mx, my, 68);
    g.strokeStyle = '#6b2f1c'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 196); g.bezierCurveTo(40, 196, 40, 214, 68, 214); g.stroke();
    g.fillStyle = '#6b2f1c'; g.beginPath(); g.roundRect(66, 205, 22, 18, 5); g.fill(); flaeche(g, '#6b2f1c', 87, 208, 9, 3.4); flaeche(g, '#6b2f1c', 87, 216.5, 9, 3.4);
    g.beginPath(); g.roundRect(112, 202, 17, 24, 5); g.fill();
    ['Wir bitten', 'um einen Moment', 'Geduld'].forEach((z, i) => schrift(g, z, 28, 58 + i * 30, 25, '#6b2f1c', 'left', 750));
    for (let i = 0; i < 3; i++) scheibe(g, Math.floor(s * 1.25) % 3 === i ? '#c94a1e' : '#d9bf86', 36 + i * 20, 148, 5.5);
  }

  const FENSTER = Array.from({ length: 34 }, (_, i) => [i, (i * 7919) % 97 / 97]);
  function nacht(g, s) {
    flaeche(g, '#131b40', 0, 0, B, H); flaeche(g, '#1c2856', 0, 128, B, 60);
    for (let i = 0; i < 46; i++) { const x = (i * 97 + 13) % 316, y = (i * 53 + 7) % 126, an = i % 6 || Math.floor(s * 0.8 + i) % 4; if (an) flaeche(g, i % 4 ? '#8d97c4' : '#e9ecfb', x, y, i % 4 ? 1.6 : 2.4, i % 4 ? 1.6 : 2.4); }
    scheibe(g, '#f1e2ac', 240, 66, 34); scheibe(g, '#e0cd8f', 252, 56, 7); scheibe(g, '#e0cd8f', 232, 78, 5); scheibe(g, '#e0cd8f', 226, 56, 3.5);
    const haus = [[0, 172, 56], [50, 150, 44], [94, 182, 60], [150, 160, 48], [196, 176, 66], [258, 144, 62]];
    haus.forEach(([x, y, b], i) => { flaeche(g, i % 2 ? '#0a0e22' : '#0d122b', x, y, b, H - y); if (i % 2) vieleck(g, '#0a0e22', [x - 4, y, x + b / 2, y - 20, x + b + 4, y]); else flaeche(g, '#0d122b', x + b * 0.6, y - 12, 7, 14); });
    FENSTER.forEach(([i, z]) => { const [x, y, b] = haus[i % 6], sp = Math.floor(i / 6), px = x + 9 + sp % 3 * 15, py = y + 12 + Math.floor(sp / 3) * 20; if (px + 8 < x + b && z * NACHTENDE * 0.95 + 0.8 > s) flaeche(g, '#efb94c', px, py, 7, 9); });
    g.fillStyle = g.strokeStyle = '#05070f'; const kx = 166, ky = 141;       // Katze auf dem First
    g.beginPath(); g.ellipse(kx, ky - 7, 8, 11, 0.12, 0, 7); g.fill(); scheibe(g, '#05070f', kx + 4, ky - 20, 6.4); vieleck(g, '#05070f', [kx - 2, ky - 22, kx - 0.5, ky - 31, kx + 4, ky - 25]); vieleck(g, '#05070f', [kx + 4, ky - 25, kx + 9, ky - 31, kx + 10, ky - 21]);
    g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(kx - 6, ky + 1); g.quadraticCurveTo(kx - 20, ky + 7, kx - 21 + Math.sin(s * 1.5) * 4, ky - 6); g.stroke();
    schrift(g, 'Sendeschluss', 24, 62, 25, '#f1ecd8', 'left', 750); schrift(g, 'Gute Nacht', 24, 86, 18, '#aeb7e0', 'left', 600);
  }

  /* Auf Taste 6 sendet niemand. Bei genau einer Antennenstellung scheint ein ferner Sender durch. */
  function ferne(g) {
    flaeche(g, '#8a8a8a', 0, 0, B, H);
    for (let i = 0; i < 8; i++) flaeche(g, i % 2 ? '#e8e8e8' : '#1a1a1a', i * 40, 0, 40, 60);
    scheibe(g, '#f0f0f0', 160, 140, 78); scheibe(g, '#1a1a1a', 160, 140, 56); scheibe(g, '#f0f0f0', 160, 140, 34); flaeche(g, '#1a1a1a', 156, 60, 8, 160); flaeche(g, '#1a1a1a', 80, 136, 160, 8);
  }

  const SENDER = [
    { name: 'Testbild', winkel: 20, echo: 98, versatz: 11, male: testbild },
    { name: 'Uhr vor den Nachrichten', winkel: 66, echo: 146, versatz: 14, male: uhr },
    { name: 'Western', winkel: 112, echo: 28, versatz: 10, male: western },
    { name: 'Störungstafel', winkel: 0, echo: 80, versatz: 16, male: geduld },
    { name: 'Sendeschluss', winkel: 150, echo: 60, versatz: 12, male: nacht },
    { name: 'Schnee', winkel: 88, echo: 10, versatz: 9, fern: true, male: ferne }
  ];

  /* Ein Dipol empfängt mit dem Quadrat des Kosinus, vorn und hinten gleich. Das Echo kommt von der Hauswand gegenüber. */
  function empfang(sender, grad, sendet = true) {
    const c2 = a => Math.cos(a * Math.PI / 180) ** 2, direkt = c2(grad - sender.winkel), umweg = c2(grad - sender.echo);
    if (!sendet) return { guete: 0, geist: 0 };
    if (sender.fern) return { guete: 0.4 * weich(0.93, 1, direkt), geist: 0.2 };
    return { guete: Math.max(0.09, weich(0.06, 0.94, direkt)), geist: enge(0.6 * umweg * umweg / (direkt + 0.12), 0, 0.62) };
  }

  /* ───────────── Zeichnung ───────────── */

  /* Körper: Schattenton rechts und unten, Lichtkante oben und links, Grundton. */
  const form = (id, x, y, b, h, r, [licht, grund, schatten], lk = 2.5, sk = 4) => `<clipPath id="fernseher-${id}"><rect x="${x}" y="${y}" width="${b}" height="${h}" rx="${r}"/></clipPath><g clip-path="url(#fernseher-${id})"><rect x="${x}" y="${y}" width="${b}" height="${h}" fill="${schatten}"/><rect x="${x - sk}" y="${y - sk}" width="${b}" height="${h}" rx="${r}" fill="${licht}"/><rect x="${x + lk}" y="${y + lk}" width="${b - lk - sk}" height="${h - lk - sk}" rx="${Math.max(0, r - lk)}" fill="${grund}"/></g>`;
  /* Gewölbte Bildröhre: runde Ecken, leicht ausbauchende Seiten. */
  const roehre = (x, y, b, h, e, w) => `M${x + w + e} ${y + w}Q${x + b / 2} ${y - w} ${x + b - w - e} ${y + w}Q${x + b - w - 1} ${y + w + 1} ${x + b - w} ${y + w + e}Q${x + b + w} ${y + h / 2} ${x + b - w} ${y + h - w - e}Q${x + b - w - 1} ${y + h - w - 1} ${x + b - w - e} ${y + h - w}Q${x + b / 2} ${y + h + w} ${x + w + e} ${y + h - w}Q${x + w + 1} ${y + h - w - 1} ${x + w} ${y + h - w - e}Q${x - w} ${y + h / 2} ${x + w} ${y + w + e}Q${x + w + 1} ${y + w + 1} ${x + w + e} ${y + w}Z`;

  const WEISS = ['#fffefa', '#ede7da', '#cfc6b5'], DUNKEL = ['#15110f', '#2d2723', '#4c433b'], TASTE = ['#fffaf0', '#e8dfcd', '#b7ab96'], AN = ['#ffd58a', '#f6a531', '#c06f13'], ROT = ['#ff9a72', '#dd4a22', '#9b2c10'], ALU = ['#f4f2ee', '#c8c5be', '#8f8b83'];

  const BREIT = {
    b: 740, h: 590, deck: [40, 166, 660, 47, 23], front: [30, 184, 680, 388, 28], innen: [47, 201, 646, 354, 15], maske: [58, 212, 432, 332, 30], schirm: [71, 225, 406, 306], ecke: 22, woelbung: 7,
    antenne: { x: 282, y: 163, l: 177, feld: [112, 4, 340, 172] },
    tasten: [0, 1, 2, 3, 4, 5].map(i => [500 + i % 3 * 63, 212 + (i > 2 ? 54 : 0), 57, 48]),
    regler: [0, 1, 2].map(i => ({ feld: [500 + i * 63, 328, 57, 112], schiene: [528.5 + i * 63, 336, 528.5 + i * 63, 408], text: [528.5 + i * 63, 434] })),
    netz: [500, 452, 57, 70], netztext: [528.5, 540], gitter: [566, 452, 118, 92]
  };
  const SCHMAL = {
    b: 324, h: 470, deck: [9, 84, 306, 27, 13], front: [4, 94, 312, 362, 17], innen: [13, 103, 294, 344, 10], maske: [19, 109, 282, 216, 20], schirm: [26, 116, 268, 202], ecke: 15, woelbung: 5,
    antenne: { x: 126, y: 83, l: 92, feld: [28, 0, 196, 92] },
    tasten: [0, 1, 2, 3, 4, 5].map(i => [18 + i * 48.2, 331, 44, 46]),
    regler: [0, 1, 2].map(i => ({ feld: [80 + i * 75, 385, 71, 54], schiene: [91 + i * 75, 420, 140 + i * 75, 420], text: [115.5 + i * 75, 400] })),
    netz: [18, 387, 52, 50]
  };
  const REGLER = [['Ton', 'Lautstärke'], ['Hell', 'Helligkeit'], ['Farbe', 'Farbe']];

  function geraetSvg(L) {
    const [fx, fy, fb, fh] = L.front, [ix, iy, ib, ih, ir] = L.innen, [mx, my, mb, mh, mr] = L.maske, [sx, sy, sb, sh] = L.schirm, gross = L === BREIT, m = gross ? 1 : 0.55;
    const loch = roehre(sx, sy, sb, sh, L.ecke, L.woelbung), unten = fy + fh, A = L.antenne, [dx, dy, db] = L.deck;
    const kasten = (x, y, b, h, r) => `M${x + r} ${y}h${b - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - b}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;
    const ohneLoch = (x, y, b, h, r, f) => `<path fill-rule="evenodd" fill="${f}" d="${kasten(x, y, b, h, r)}${loch}"/>`;
    const rand = (id, [x, y, b, h, r], [licht, grund, schatten], lk, sk) => `<clipPath id="fernseher-${id}"><path clip-rule="evenodd" d="${kasten(x, y, b, h, r)}${loch}"/></clipPath><g clip-path="url(#fernseher-${id})"><rect x="${x}" y="${y}" width="${b}" height="${h}" fill="${schatten}"/><rect x="${x - sk}" y="${y - sk}" width="${b}" height="${h}" rx="${r}" fill="${licht}"/><rect x="${x + lk}" y="${y + lk}" width="${b - lk - sk}" height="${h - lk - sk}" rx="${r - lk}" fill="${grund}"/></g>`;
    let s = `<path d="M${fx + 40 * m} ${unten + 4 * m}H${fx + fb - 6}L${L.b} ${L.h}H${fx + 74 * m}z" fill="rgba(0,0,0,.22)"/>`;
    /* Sockel */
    s += `<path d="M${fx + 60 * m} ${unten - 4}h${fb - 120 * m}l${-8 * m} ${L.h - unten - 2}h${16 * m - fb + 120 * m}z" fill="#1d1815"/><path d="M${fx + 60 * m} ${unten - 4}h${fb - 120 * m}l-1 ${7 * m}h${-fb + 120 * m + 2}z" fill="#0f0c0a"/>`;
    /* Oberseite mit Lüftungsschlitzen */
    s += form('deck', ...L.deck, ['#ffffff', '#fbf7ee', '#ded6c7'], 2, 5);
    for (let x = dx + db * 0.62; x < dx + db - 34 * m; x += 13 * m) s += `<rect x="${x}" y="${dy + 7 * m}" width="${7 * m}" height="${4.5 * m}" rx="${2 * m}" fill="#a59b89"/>`;
    /* Schale, dunkle Front, Röhrenmaske: alle mit Loch für das Bild darunter */
    s += rand('front', L.front, WEISS, 3 * (gross ? 1 : 0.8), 6 * (gross ? 1 : 0.7));
    s += rand('innen', [ix, iy, ib, ih, ir], DUNKEL, 3, 2);
    s += rand('maske', [mx, my, mb, mh, mr], ['#0b0908', '#16120f', '#3b332d'], 3, 2);
    /* Glas: Schattenkante rechts unten, flache Spiegelung oben links */
    s += `<clipPath id="fernseher-glas"><path d="${loch}"/></clipPath><g clip-path="url(#fernseher-glas)"><path fill-rule="evenodd" fill="rgba(0,0,0,.2)" d="M${sx - 9} ${sy - 9}h${sb + 18}v${sh + 18}h${-sb - 18}z${roehre(sx - 3, sy - 3, sb - 3 * m, sh - 3 * m, L.ecke, L.woelbung)}"/>
      <path fill="rgba(255,255,255,.13)" d="M${sx + sb * 0.07} ${sy + sh * 0.4}Q${sx + sb * 0.045} ${sy + sh * 0.13} ${sx + sb * 0.1} ${sy + sh * 0.075}Q${sx + sb * 0.2} ${sy + sh * 0.045} ${sx + sb * 0.36} ${sy + sh * 0.04}L${sx + sb * 0.2} ${sy + sh * 0.4}z"/><path fill="rgba(255,255,255,.09)" d="M${sx + sb * 0.39} ${sy + sh * 0.039}L${sx + sb * 0.46} ${sy + sh * 0.036}L${sx + sb * 0.3} ${sy + sh * 0.4}H${sx + sb * 0.23}z"/></g>`;
    /* Gebrauchsspuren an der Schale */
    if (gross) s += `<path d="M688 566q9-3 14-12l3 2q-5 10-14 14z" fill="#b9ae9b"/><path d="M36 300v26" stroke="#d8cfbf" stroke-width="2"/><circle cx="${ix + 9}" cy="${iy + ih - 9}" r="3.4" fill="#5b5148"/><path d="M${ix + 6.8} ${iy + ih - 9}h4.4" stroke="#1d1815" stroke-width="1.2"/>`;
    /* Lautsprechergitter */
    if (L.gitter) { const [x, y, b, h] = L.gitter; s += form('gitter', x, y, b, h, 8, ['#0d0a09', '#1a1512', '#4c433b'], 2.5, 1.5); for (let i = 0; i < 11; i++) s += `<rect x="${x + 9 + i * 9.3}" y="${y + 8}" width="5.4" height="${h - 16}" rx="1.5" fill="#4a4139"/><rect x="${x + 9 + i * 9.3}" y="${y + 8}" width="1.8" height="${h - 16}" fill="#75695d"/>`; }
    /* Programmtasten */
    L.tasten.forEach(([x, y, b, h], i) => { s += `<g class="taste" data-p="${i}" role="button" tabindex="0" aria-label="Programm ${i + 1}, ${SENDER[i].name}"><rect x="${x}" y="${y}" width="${b}" height="${h}" rx="6" fill="#0f0c0a"/><g class="kappe">${form('t' + i, x + 2, y + 1, b - 4, h - 5, 5, TASTE, 2.5, 3.5)}<g class="an">${form('u' + i, x + 2, y + 1, b - 4, h - 5, 5, AN, 2, 3)}</g><text x="${x + b / 2}" y="${y + h / 2 + 5}">${i + 1}</text></g><rect class="fokus" x="${x - 1}" y="${y - 1}" width="${b + 2}" height="${h + 2}" rx="7"/></g>`; });
    /* Schieberegler */
    L.regler.forEach(({ feld: [x, y, b, h], schiene: [x1, y1, x2, y2], text: [tx, ty] }, i) => {
      const quer = y1 === y2;
      s += `<g class="schieber" data-r="${i}" role="slider" tabindex="0" aria-label="${REGLER[i][1]}" aria-valuemin="0" aria-valuemax="100" aria-orientation="${quer ? 'horizontal' : 'vertical'}"><rect x="${x}" y="${y}" width="${b}" height="${h}" rx="6" fill="#2d2723"/>`;
      if (!quer) for (let j = 0; j <= 4; j++) s += `<rect x="${x1 - 20}" y="${y1 + j * (y2 - y1) / 4 - 0.75}" width="40" height="1.5" fill="#6a5f55"/>`;
      s += quer ? `<rect x="${x1 - 6}" y="${y1 - 3.5}" width="${x2 - x1 + 12}" height="7" rx="3.5" fill="#0f0c0a"/>` : `<rect x="${x1 - 4}" y="${y1 - 6}" width="8" height="${y2 - y1 + 12}" rx="4" fill="#0f0c0a"/>`;
      s += `<g class="knauf">${quer ? form('k' + i, -9, -12, 18, 24, 4, ALU, 2, 3) + '<rect x="-1" y="-8" width="2" height="15" fill="#4a453f"/>' : form('k' + i, -17, -9, 34, 18, 4, ALU, 2, 3) + '<rect x="-12" y="-1.4" width="23" height="2" fill="#4a453f"/>'}</g><text x="${tx}" y="${ty}">${REGLER[i][0]}</text><rect class="fokus" x="${x - 1}" y="${y - 1}" width="${b + 2}" height="${h + 2}" rx="7"/></g>`;
    });
    /* Netzschalter */
    { const [x, y, b, h] = L.netz, cx = x + b / 2, cy = y + h / 2 - 1; s += `<g class="netz" role="button" tabindex="0" aria-label="Netzschalter"><rect x="${x}" y="${y}" width="${b}" height="${h}" rx="8" fill="#0f0c0a"/><g class="kappe">${form('netz', x + 3, y + 1, b - 6, h - 7, 6, ROT, 3, 5)}<path d="M${cx - 6.5} ${cy - 6.5}a9.4 9.4 0 1 0 13 0" fill="none" stroke="#fff3e6" stroke-width="3" stroke-linecap="round"/><path d="M${cx} ${cy - 11}v9" stroke="#fff3e6" stroke-width="3" stroke-linecap="round"/></g><rect class="fokus" x="${x - 1}" y="${y - 1}" width="${b + 2}" height="${h + 2}" rx="9"/></g>`; if (L.netztext) s += `<text x="${L.netztext[0]}" y="${L.netztext[1]}">Netz</text>`; }
    /* Zimmerantenne: Fuß und zwei Teleskopstäbe, die Stäbe werden bei jeder Drehung neu gerechnet */
    s += `<g class="antenne" role="slider" tabindex="0" aria-label="Zimmerantenne drehen" aria-valuemin="0" aria-valuemax="359"><rect x="${A.feld[0]}" y="${A.feld[1]}" width="${A.feld[2]}" height="${A.feld[3]}" fill="transparent"/>
      <path d="M${A.x + 26 * m} ${A.y + 9 * m}c${36 * m} ${10 * m} ${62 * m} ${5 * m} ${84 * m} ${-1 * m}S${A.x + 146 * m} ${A.y + 6 * m} ${A.x + 152 * m} ${dy + 0.5}" fill="none" stroke="#4a4139" stroke-width="${Math.max(2, 3.4 * m)}"/>
      <ellipse cx="${A.x + 7 * m}" cy="${A.y + 14 * m}" rx="${43 * m}" ry="${7.5 * m}" fill="#d3cabb"/><g class="hinten"></g>
      <path d="M${A.x - 38 * m} ${A.y + 2 * m}h${76 * m}v${8 * m}a${38 * m} ${9 * m} 0 0 1 ${-76 * m} 0z" fill="#1d1815"/><ellipse cx="${A.x}" cy="${A.y + 2 * m}" rx="${38 * m}" ry="${10 * m}" fill="#4a4139"/><ellipse cx="${A.x + 1.5 * m}" cy="${A.y + 3.5 * m}" rx="${35.5 * m}" ry="${8.4 * m}" fill="#352e29"/><g class="marke"></g>
      <path d="M${A.x - 16 * m} ${A.y + 1 * m}q0 ${-20 * m} ${16 * m} ${-20 * m}t${16 * m} ${20 * m}a${16 * m} ${5 * m} 0 0 1 ${-32 * m} 0z" fill="#2d2723"/><path d="M${A.x - 16 * m} ${A.y + 1 * m}q0 ${-20 * m} ${16 * m} ${-20 * m}q${-9 * m} ${5 * m} ${-10 * m} ${23 * m}z" fill="#5b5148"/><g class="vorne"></g>
      <rect class="fokus" x="${A.x - 52 * m}" y="${A.y - 26 * m}" width="${104 * m}" height="${48 * m}" rx="8"/></g>`;
    return `<svg viewBox="0 0 ${L.b} ${L.h}" role="group" aria-label="Röhrenfernseher mit Zimmerantenne">${s}</svg>`;
  }

  /* Ein Teleskopstab aus drei Rohren mit Lichtkante. */
  function stab(x, y, dx, dy, m) {
    let s = ''; const n = Math.hypot(dx, dy) || 1, ox = -Math.abs(dy) / n, oy = -Math.abs(dx) / n * 0.6;
    for (const [a, b, d] of [[0, 0.42, 6.4], [0.42, 0.74, 4.8], [0.74, 1, 3.2]]) {
      const w = Math.max(1.6, d * m), p = [x + dx * a, y + dy * a, x + dx * b, y + dy * b], v = i => p[i] + (i % 2 ? oy : ox) * w * 0.24;
      s += `<path d="M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${p[2].toFixed(1)} ${p[3].toFixed(1)}" stroke="#6f757a" stroke-width="${w}"/><path d="M${v(0).toFixed(1)} ${v(1).toFixed(1)}L${v(2).toFixed(1)} ${v(3).toFixed(1)}" stroke="#e4e8ea" stroke-width="${w * 0.45}"/>`;
    }
    return s + `<circle cx="${x + dx}" cy="${y + dy}" r="${4.6 * m + 0.8}" fill="#2d2723"/><circle cx="${x + dx - 1.2 * m}" cy="${y + dy - 1.4 * m}" r="${1.9 * m}" fill="#8a7f74"/>`;
  }

  const mini = `<svg viewBox="0 0 240 200" aria-hidden="true"><path d="M30 194h186l20 6H44z" fill="rgba(0,0,0,.22)"/><path d="M46 188h148l-4 12H50z" fill="#1d1815"/>
    <path d="M96 66L46 8M96 66L160 4" stroke="#6f757a" stroke-width="5" stroke-linecap="round"/><path d="M95 65L45 7M95 65L159 3" stroke="#eef1f2" stroke-width="2"/><circle cx="46" cy="8" r="4.5" fill="#2d2723"/><circle cx="160" cy="5" r="4.5" fill="#2d2723"/><path d="M80 68q0-14 16-14t16 14z" fill="#2d2723"/>
    <rect x="17" y="64" width="206" height="40" rx="10" fill="#fffdf7"/><rect x="12" y="71" width="216" height="121" rx="12" fill="#cfc6b5"/><rect x="12" y="71" width="212" height="117" rx="12" fill="#fffefa"/><rect x="14" y="73" width="210" height="115" rx="11" fill="#ede7da"/>
    <rect x="21" y="80" width="198" height="103" rx="7" fill="#2d2723"/><rect x="25" y="84" width="130" height="95" rx="11" fill="#14100e"/>
    <clipPath id="fernseher-m-r"><path d="M42 90Q90 86 138 90Q148 91 149 101Q152 131 149 162Q148 172 138 173Q90 177 42 173Q32 172 31 162Q28 131 31 101Q32 91 42 90Z"/></clipPath><g clip-path="url(#fernseher-m-r)"><rect x="26" y="84" width="130" height="95" fill="#6f7c74"/><circle cx="90" cy="131" r="37" fill="#f1efe6"/><clipPath id="fernseher-m-k"><circle cx="90" cy="131" r="33"/></clipPath><g clip-path="url(#fernseher-m-k)"><path d="M57 94h11v74H57z" fill="#d9c21c"/><path d="M68 94h11v74H68z" fill="#28b3b8"/><path d="M79 94h11v74H79z" fill="#2fa345"/><path d="M90 94h11v74H90z" fill="#b53ba6"/><path d="M101 94h11v74h-11z" fill="#c9322b"/><path d="M112 94h12v74h-12z" fill="#2b46b8"/><path d="M57 146h66v20H57z" fill="#14100e"/></g><path d="M36 122Q33 98 44 94Q56 91 74 91L58 122z" fill="rgba(255,255,255,.24)"/></g>
    <g fill="#e8dfcd"><rect x="161" y="86" width="15" height="13" rx="2.5" fill="#f6a531"/><rect x="180" y="86" width="15" height="13" rx="2.5"/><rect x="199" y="86" width="15" height="13" rx="2.5"/><rect x="161" y="103" width="15" height="13" rx="2.5"/><rect x="180" y="103" width="15" height="13" rx="2.5"/><rect x="199" y="103" width="15" height="13" rx="2.5"/></g>
    <rect x="161" y="124" width="53" height="22" rx="3" fill="#14100e"/><path d="M165 128h45M165 135h45M165 142h45" stroke="#6b6056" stroke-width="3"/><rect x="161" y="154" width="22" height="22" rx="4" fill="#dd4a22"/><path d="M161 154h22v3h-19v19h-3z" fill="#ff9a72"/><circle cx="201" cy="165" r="9.5" fill="#8f8b83"/><circle cx="200" cy="164" r="8.5" fill="#d8d5ce"/></svg>`;

  /* ───────────── Exponat ───────────── */

  function aufbau(buehne, k) {
    const ruhig = matchMedia('(prefers-reduced-motion:reduce)');
    buehne.innerHTML = '<div class="rahmen"><canvas aria-hidden="true"></canvas><div class="huelle"></div><p class="melder" aria-live="polite"></p></div>';
    const rahmen = buehne.firstElementChild, schirm = rahmen.querySelector('canvas'), huelle = rahmen.querySelector('.huelle'), melder = rahmen.querySelector('.melder');
    const sg = schirm.getContext('2d');
    const leinwand = o => { const c = document.createElement('canvas'); c.width = B; c.height = H; return c.getContext('2d', o); };
    const quelle = leinwand({ willReadFrequently: true }), bild = leinwand(), daten = bild.createImageData(B, H);
    const koerner = new Float32Array(16384); { let v = 0; for (let i = 0; i < koerner.length; i++) { const n = Math.random() + Math.random() - 1; koerner[i] = n * 0.75 + v * 0.45; v = n; } }

    let L = null, muster = null, an = false, seit = 0, warm = -1e9, prog = 0, winkel = 45, werte = [0.6, 0.5, 0.6], ton = null, sendung = 0, start = 0, zeigt = null, rollen = 0, zitter = 0, gemerkt = null;
    const $ = s => huelle.querySelector(s), $$ = s => [...huelle.querySelectorAll(s)];
    const uhrzeit = () => performance.now() / 1000;
    const sendet = () => prog !== 4 || uhrzeit() - start < NACHTENDE;
    const lage = () => empfang(SENDER[prog], winkel, sendet());

    /* ── Anzeige der Bedienteile ── */
    function antenneZeigen(wackeln = 0) {
      const A = L.antenne, m = L === BREIT ? 1 : 0.55, w = winkel * Math.PI / 180, y0 = A.y - 12 * m, teile = [0, Math.PI].map((o, i) => {
        const l = A.l * (i ? 1 : 0.94), dx = Math.cos(w + o) * l * 0.74, tiefe = Math.sin(w + o);
        return [tiefe, stab(A.x + Math.cos(w + o) * 7 * m, y0, dx + wackeln * (i ? 1 : -0.8), -l * 0.665 + tiefe * l * 0.15, m)];
      }).sort((a, b) => a[0] - b[0]);
      $('.hinten').innerHTML = teile[0][1]; $('.vorne').innerHTML = teile[1][1];
      $('.marke').innerHTML = `<ellipse cx="${A.x + Math.cos(w) * 29 * m}" cy="${A.y + 3 * m + Math.sin(w) * 6 * m}" rx="${3.4 * m}" ry="${2 * m}" fill="#f6a531"/>`;
      const g = lage().guete, a = $('.antenne'); a.setAttribute('aria-valuenow', Math.round((winkel % 360 + 360) % 360)); a.setAttribute('aria-valuetext', `${Math.round((winkel % 360 + 360) % 360)} Grad, Empfang ${g > 0.9 ? 'klar' : g > 0.6 ? 'leicht verrauscht' : g > 0.25 ? 'stark verrauscht' : 'fast nur Schnee'}`);
    }
    function reglerZeigen() { $$('.schieber').forEach((r, i) => { const [x1, y1, x2, y2] = L.regler[i].schiene, v = y1 === y2 ? werte[i] : 1 - werte[i]; r.querySelector('.knauf').setAttribute('transform', `translate(${x1 + (x2 - x1) * v} ${y1 + (y2 - y1) * v})`); r.setAttribute('aria-valuenow', Math.round(werte[i] * 100)); }); }
    function tastenZeigen() {
      $$('.taste').forEach((t, i) => { const drin = i === prog; t.setAttribute('aria-pressed', drin); t.classList.toggle('leuchtet', drin && an); t.querySelector('.kappe').setAttribute('transform', `translate(0 ${drin ? 3 : 0})`); });
      const n = $('.netz'); n.setAttribute('aria-pressed', an); n.querySelector('.kappe').setAttribute('transform', `translate(0 ${an ? 4 : 0})`);
    }
    function einrichten() {
      const neu = buehne.clientWidth <= 480 ? SCHMAL : BREIT;
      if (neu !== L) {
        L = neu; rahmen.classList.toggle('schmal', L === SCHMAL); huelle.innerHTML = geraetSvg(L);
        const [x, y, b, h] = [L.schirm[0] - 2, L.schirm[1] - 2, L.schirm[2] + 4, L.schirm[3] + 4], p = v => (v * 100).toFixed(3) + '%'; Object.assign(schirm.style, { left: p(x / L.b), top: p(y / L.h), width: p(b / L.b), height: p(h / L.h) });
        verdrahten(); antenneZeigen(); reglerZeigen(); tastenZeigen();
      }
      const r = Math.min(devicePixelRatio || 1, 2), b = Math.max(1, Math.round(rahmen.clientWidth * (L.schirm[2] + 4) / L.b * r)), h = Math.max(1, Math.round(rahmen.clientWidth * (L.schirm[3] + 4) / L.b * r));
      if (schirm.width !== b || schirm.height !== h) {
        schirm.width = b; schirm.height = h;
        const z = document.createElement('canvas'), hoch = Math.max(3, Math.round(h / 100)); z.width = 1; z.height = hoch; const zg = z.getContext('2d'); zg.fillStyle = 'rgba(0,0,0,.2)'; zg.fillRect(0, 0, 1, Math.max(1, Math.floor(hoch / 2.4))); muster = sg.createPattern(z, 'repeat');
        if (an) bildNeu();
      }
    }

    /* ── Bildröhre ── */
    /* Mischt Bild, Geisterbild, Farbe und Schnee Zeile für Zeile wie ein schwacher Empfänger. */
    function empfangen(s) {
      const { guete, geist } = lage(), S = SENDER[prog]; S.male(quelle, s);
      const q = quelle.getImageData(0, 0, B, H).data, z = daten.data, sig = 0.1 + 0.9 * weich(0, 0.75, guete), traegt = guete < 0.02 ? 0 : sig;
      const schnee = 8 + 108 * Math.pow(1 - guete, 1.25), satt = werte[2] / 0.6 * weich(0.2, 0.5, guete), hell = (werte[1] - 0.5) * 150, reissen = Math.pow(1 - guete, 3) * 9, v = S.versatz, gn = geist / (1 + geist * 0.7), dn = 1 - gn * 0.55;
      if (!ruhig.matches) rollen = guete > 0.03 && guete < 0.12 ? (rollen + 1.6) % H : rollen > 1 && rollen < H - 24 ? rollen + 24 : 0; else rollen = 0;
      let zucken = 0;
      for (let y = 0; y < H; y++) {
        zucken = zucken * 0.86 + (Math.random() - 0.5) * reissen * 0.8; const dx = ruhig.matches ? 0 : Math.round(zucken);
        const zeile = ((y + Math.floor(rollen)) % H) * B; let o = y * B * 4, r = ruhig.matches ? (y * 7919 & 8191) : Math.floor(Math.random() * 15000);
        for (let x = 0; x < B; x++, o += 4) {
          const a = zeile + enge(x - dx, 0, B - 1), g = zeile + enge(x - dx - v, 0, B - 1), i = a * 4, j = g * 4;
          const R = q[i] * dn + q[j] * gn, G = q[i + 1] * dn + q[j + 1] * gn, U = q[i + 2] * dn + q[j + 2] * gn, Y = 0.3 * R + 0.59 * G + 0.11 * U;
          const n = koerner[r++] * schnee + hell, grau = 84 + n + (Y - 84) * traegt, f = satt * traegt;
          z[o] = grau + (R - Y) * f; z[o + 1] = grau + (G - Y) * f; z[o + 2] = grau + (U - Y) * f + 3; z[o + 3] = 255;
        }
      }
      bild.putImageData(daten, 0, 0);
    }
    const licht = () => { const s = uhrzeit() - seit, [a, b] = warm > -1e8 && seit - warm < 25 ? [0.8, 2] : [1.9, 4.1]; return [weich(a, b, s), weich(a + 0.25, b + 0.3, s), weich(a + 0.5, b + 0.6, s)]; };
    function zeigen() {
      const [r, g, b] = licht(), W = schirm.width, h = schirm.height, gross = 1.07 - 0.07 * g;
      sg.globalCompositeOperation = 'source-over'; sg.globalAlpha = 1; sg.clearRect(0, 0, W, h);
      sg.fillStyle = `rgba(9,13,12,${0.3 + 0.55 * g})`; sg.fillRect(0, 0, W, h);
      if (r > 0.004) {
        /* Rot wird zuerst hell, Blau zuletzt */
        const farbig = b < 0.995;
        if (farbig) { bild.globalCompositeOperation = 'multiply'; bild.fillStyle = `rgb(${r * 255},${g * 255},${b * 255})`; bild.fillRect(0, 0, B, H); bild.globalCompositeOperation = 'source-over'; }
        sg.globalCompositeOperation = 'lighter'; sg.imageSmoothingEnabled = true; sg.drawImage(bild.canvas, W * (1 - gross) / 2, h * (1 - gross) / 2, W * gross, h * gross);
        sg.globalCompositeOperation = 'source-over'; sg.fillStyle = muster; sg.fillRect(0, 0, W, h);
      }
    }
    function bildNeu() { if (an) { empfangen(uhrzeit() - start); zeigen(); } }
    const dunkel = () => { sg.globalCompositeOperation = 'source-over'; sg.globalAlpha = 1; sg.clearRect(0, 0, schirm.width, schirm.height); };
    function laufen() {
      zeigt?.(); let zuletzt = -1, sek = -1, warAn = true;
      zeigt = k.bild(s => {
        if (!an) return false;
        if (zitter > 0) { zitter = Math.max(0, zitter - (s - Math.max(0, zuletzt)) * 0.9); if (!ruhig.matches && s - zuletzt >= 0.038) antenneZeigen(Math.sin(s * 71) * 3.4 * zitter * zitter); }
        const da = sendet(); if (warAn && !da) { tonStellen(); antenneZeigen(); } warAn = da;
        if (ruhig.matches) {                                     // Standbilder: neu nur beim Hellwerden, je Sekunde bei der Uhr
          const jetzt = prog === 1 ? new Date().getSeconds() : da ? 0 : 1, l = licht()[2];
          if (l < 1 ? s - zuletzt > 0.25 : jetzt !== sek) { zuletzt = s; sek = l < 1 ? -1 : jetzt; bildNeu(); }
          return true;
        }
        if (s - zuletzt < 0.038) return true;
        zuletzt = s; bildNeu(); return true;
      });
    }
    /* Ausschalten: Das Bild fällt zur Zeile, dann zum Punkt, der Punkt leuchtet nach. */
    function zusammenfallen(kraft) {
      const W = schirm.width, h = schirm.height, still = ruhig.matches, letzte = document.createElement('canvas'); letzte.width = B; letzte.height = H; letzte.getContext('2d').drawImage(bild.canvas, 0, 0);
      zeigt?.(); zeigt = k.bild(s => {
        if (an) return false; dunkel();
        const nach = still ? s + 0.4 : s, dimm = Math.max(0, 1 - nach / 1.2); sg.fillStyle = `rgba(9,13,12,${0.85 * dimm})`; sg.fillRect(0, 0, W, h);
        if (kraft < 0.05) return s < 1.2;
        const y = Math.max(0.008, 1 - weich(0, 0.13, nach)), x = Math.max(0.012, 1 - weich(0.09, 0.32, nach));
        if (nach < 0.33) {
          sg.globalAlpha = kraft; sg.drawImage(letzte, W * (1 - x) / 2, h * (1 - y) / 2, W * x, Math.max(2, h * y));
          sg.globalAlpha = kraft * weich(0.05, 0.13, nach); sg.fillStyle = '#e9f3ff'; const d = Math.max(2, h * 0.009); sg.beginPath(); sg.roundRect(W * (1 - x) / 2, h / 2 - d / 2, W * x, d, d / 2); sg.fill(); sg.globalAlpha = 1; return true;
        }
        const l = kraft * Math.exp(-(nach - 0.33) / 0.85), rr = h * 0.011 * (0.65 + 0.35 * l);
        for (const [gr, a] of [[4.6, 0.1], [2.5, 0.22], [1, 1]]) { sg.fillStyle = `rgba(${206 + 40 * l},${228 + 18 * l},255,${a * Math.min(1, l * 1.25)})`; sg.beginPath(); sg.ellipse(W / 2, h / 2, rr * gr * 1.15, rr * gr, 0, 0, 7); sg.fill(); }
        if (l > 0.02) return true; dunkel(); return false;
      });
    }

    /* ── Ton ── */
    function tonBauen(t) {
      const c = k.ctx, sp = lautsprecher(k, 0), rausch = c.createGain(), r = k.rauschen(), sprech = c.createGain();
      rausch.gain.value = 0; r.connect(rausch).connect(sp.ein); r.start(t); sprech.gain.value = 0; sprech.connect(sp.ein);
      const brumm = k.merke(c.createOscillator()), bg = c.createGain(); brumm.type = 'triangle'; brumm.frequency.value = 100; bg.gain.value = 0.006; brumm.connect(bg).connect(sp.ein); brumm.start(t);
      /* Zeilentransformator: 15 625 Hz, direkt aus dem Gerät, mit −46 dBFS */
      const pfeif = k.merke(c.createOscillator()), pg = c.createGain(); pfeif.frequency.value = 11000; pg.gain.value = 0; pfeif.frequency.setValueAtTime(11000, t + 0.25); pfeif.frequency.exponentialRampToValueAtTime(15625, t + 0.6); pg.gain.setValueAtTime(0, t + 0.25); pg.gain.linearRampToValueAtTime(0.005, t + 1.2); pfeif.connect(pg).connect(k.aus); pfeif.start(t);
      ton = { sp, rausch, sprech, pfeif, pg, sender: null, dauernd: [], immer: [r, brumm, pfeif], frei: t + 1.05 };
      sp.aus.gain.setValueAtTime(0, t); sp.aus.gain.setValueAtTime(0, ton.frei); sp.aus.gain.linearRampToValueAtTime(lautheit(), ton.frei + 0.45);
    }
    const lautheit = () => Math.pow(werte[0], 1.7) * 1.9;
    function tonStellen(t = k.jetzt) {
      if (!ton) return; const { guete } = lage(), z = 0.045;
      ton.rausch.gain.setTargetAtTime(0.004 + 0.16 * Math.pow(1 - guete, 1.3), t, z); ton.sprech.gain.setTargetAtTime(sendet() ? weich(0.04, 0.72, guete) : 0, t, z);
      ton.pfeif.frequency.setTargetAtTime(15625 - (1 - weich(0.05, 0.2, guete)) * 90, Math.max(t, ton.frei), 0.3);   // ohne Sender läuft die Zeile frei
    }
    function folge(nr, t0, schritt, fn) { let i = 0, t = t0; const lauf = () => { if (nr !== sendung || !an) return; while (t < k.jetzt + 0.4) { if (t > k.jetzt - 0.02) fn(i, t); i++; t += schritt; } k.nach(0.15, lauf); }; lauf(); }
    function melodie(noten, i, fn) { let s = 0, summe = noten.reduce((a, n) => a + n[1], 0), p = i % summe; for (const [n, l] of noten) { if (s === p && n !== null) fn(n, l); s += l; } }
    function senden(t) {
      const nr = ++sendung; start = uhrzeit(); if (!ton) return;
      if (ton.sender) { const alt = ton.sender; alt.gain.setTargetAtTime(0, t, 0.012); ton.dauernd.forEach(q => q.stop(t + 0.12)); ton.dauernd = []; k.nach(0.15, () => alt.disconnect()); }
      const z = ton.sender = k.ctx.createGain(); z.connect(ton.sprech); z.gain.setValueAtTime(0, t); z.gain.linearRampToValueAtTime(1, t + 0.16);
      const halten = q => { ton.dauernd.push(q); return q; };
      if (prog === 0) halten(k.ton({ t, freq: 1000, dauer: 3600, pegel: 0.095, an: 0.05, ziel: z }).o);
      if (prog === 1) {
        folge(nr, k.jetzt + (1000 - Date.now() % 1000) / 1000, 1, (i, tt) => {
          const sek = Math.round((Date.now() / 1000) + (tt - k.jetzt)) % 60;
          k.stoss({ t: tt, dauer: 0.006, freq: i % 2 ? 2300 : 2650, q: 2, pegel: 0.5, ziel: z }); k.koerper({ t: tt, pegel: 0.2, ziel: z, moden: [[880, 0.6, 0.04], [1720, 0.5, 0.03]] });
          if (sek === 0) [3, 7, 10].forEach((n, j) => glocke(k, z, tt + j * 0.02, hz(n), 0.22, 2.4));
        });
        for (const [n, p] of [[-21, 0.05], [-14, 0.03], [-9, 0.022]]) halten(k.ton({ t, freq: hz(n), dauer: 3600, typ: 'triangle', pegel: p, an: 0.8, ziel: z }).o);
      }
      if (prog === 2) {
        const wind = halten(k.rauschen('rosa')), wf = k.ctx.createBiquadFilter(), wg = k.ctx.createGain(); wf.type = 'bandpass'; wf.frequency.value = 520; wf.Q.value = 1.2; wg.gain.value = 0.09; wind.connect(wf).connect(wg).connect(z); wind.start(t);
        folge(nr, t, GALOPP, (i, tt) => {
          [0, 0.115, 0.225].forEach((d, j) => { const v = zufall(0.93, 1.07); k.koerper({ t: tt + d + zufall(-0.006, 0.006), pegel: [0.14, 0.18, 0.24][j] * zufall(0.85, 1.1), ziel: z, moden: [[235 * v, 0.9, 0.05], [410 * v, 0.7, 0.04], [905 * v, 0.35, 0.02]] }); k.stoss({ t: tt + d, dauer: 0.014, freq: 1300 * v, pegel: 0.1, ziel: z }); });
          melodie(PRAERIE, i, (n, l) => {                        // gepfiffen, mit etwas Vibrato
            const d = l * GALOPP * 0.94, { o } = k.ton({ t: tt, freq: hz(n), dauer: d, typ: 'sine', pegel: 0.15, an: 0.05, ab: 0.1, ziel: z }), lfo = k.merke(k.ctx.createOscillator()), lg = k.ctx.createGain();
            lfo.frequency.value = 5.4; lg.gain.setValueAtTime(0, tt); lg.gain.linearRampToValueAtTime(hz(n) * 0.013, tt + 0.35); lfo.connect(lg).connect(o.frequency); lfo.start(tt); lfo.stop(tt + d + 0.1);
          });
        });
      }
      if (prog === 3) folge(nr, t, 0.29, (i, tt) => {
        const takt = Math.floor(i / 8) % 4, a = WARTEN[takt], p = i % 8;
        if (p === 0 || p === 3 || p === 4) k.ton({ t: tt, freq: hz(a[p === 3 ? 2 : 0] - 24), dauer: 0.32, typ: 'triangle', pegel: 0.17, an: 0.008, ab: 0.12, ziel: z });
        if (p === 2 || p === 5) a.forEach(n => k.ton({ t: tt, freq: hz(n - 12), dauer: 0.24, typ: 'triangle', pegel: 0.045, an: 0.012, ab: 0.12, ziel: z }));
        const n = [[2, 1, null, 0, 1, null, 2, null], [1, null, 2, 1, null, 0, null, null], [2, null, 1, 0, 1, 2, null, null], [2, 1, null, 0, null, 1, null, null]][takt][p];
        if (n !== null) glocke(k, z, tt, hz(a[n]), 0.13, 0.7);
      });
      if (prog === 4) NACHT.reduce((p, [n, l]) => { const tt = t + 0.35 + p * NACHTSCHLAG; glocke(k, z, tt, hz(n - 5), 0.3, 1.9); if (p % 3 === 0) k.ton({ t: tt, freq: hz([-21, -19, -14, -9, -16, -21, -14, -9][p / 3 % 8]), dauer: 1.7, typ: 'triangle', pegel: 0.1, an: 0.06, ab: 0.5, ziel: z }); return p + l; }, 0);
      if (prog === 5) folge(nr, t, 0.5, (i, tt) => k.ton({ t: tt, freq: hz([0, 3, 7, 3][i % 4]), dauer: 0.42, pegel: 0.4, ziel: z }));
    }

    /* ── Bedienung ── */
    function einschalten() {
      const t = k.jetzt + 0.01; schalter(k, t, true); an = true; seit = uhrzeit(); zitter = 1;
      const kalt = 1 - 0.7 * Math.exp(-(seit - warm) / 14);       // nach kurzer Pause ist der Kaltleiter noch heiß und die Spule brummt schwächer
      entmagnetisieren(k, t + 0.045, kalt); knistern(k, t + 0.75, 2.6, 0.17);
      tonBauen(t + 0.04); senden(t + 0.04); tonStellen(t + 0.04); tastenZeigen(); melder.textContent = `An. Programm ${prog + 1}, ${SENDER[prog].name}`; laufen();
    }
    function ausschalten() {
      const t = k.jetzt + 0.01, kraft = licht()[1]; schalter(k, t, false); an = false; warm = uhrzeit(); sendung++;
      if (ton) {
        const { sp, pfeif, pg, frei } = ton, s = t + 0.035, g = sp.aus.gain, war = s < frei ? 0 : lautheit(); g.cancelScheduledValues(s); g.setValueAtTime(war, s); g.setTargetAtTime(0, s + 0.02, 0.03);
        k.koerper({ t: s, pegel: 0.16, moden: [[78, 0.9, 0.12], [230, 0.5, 0.06]] });
        pg.gain.cancelScheduledValues(s); pg.gain.setTargetAtTime(0, s, 0.03); pfeif.frequency.cancelScheduledValues(s); pfeif.frequency.setValueAtTime(15625, s); pfeif.frequency.exponentialRampToValueAtTime(9000, s + 0.16);
        const alt = ton; ton = null; [...alt.immer, ...alt.dauernd].forEach(q => q.stop(s + 0.5)); k.nach(0.6, () => { alt.sp.ein.disconnect(); alt.sp.aus.disconnect(); alt.pg.disconnect(); });
      }
      knistern(k, t + 0.09, 1.3, 0.24); tastenZeigen(); antenneZeigen(); melder.textContent = 'Aus'; zusammenfallen(kraft);
    }
    const netz = () => an ? ausschalten() : einschalten();
    function waehlen(p) {
      const t = k.jetzt + 0.01; tastenklang(k, t, p !== prog); if (p === prog && !(an && !sendet())) return;
      prog = p; tastenZeigen(); melder.textContent = `Programm ${p + 1}, ${SENDER[p].name}`;
      if (an && ton) { k.koerper({ t: t + 0.03, pegel: 0.3, ziel: ton.sp.ein, moden: [[190, 0.8, 0.07], [320, 0.4, 0.04]] }); k.stoss({ t: t + 0.03, dauer: 0.07, freq: 2200, q: 0.5, pegel: 0.16, ziel: ton.sp.ein }); }
      if (an) { senden(t + 0.05); tonStellen(t + 0.04); if (ruhig.matches) bildNeu(); }
      antenneZeigen();
    }
    let knarz = 0;
    function drehen(neu, hoerbar = true) {
      const d = Math.abs(neu - winkel); winkel = neu; antenneZeigen(); if (ton) tonStellen(); if (an && ruhig.matches) bildNeu();
      if (hoerbar && (knarz += d) > 5) { knarz = 0; const t = k.jetzt + 0.01; k.stoss({ t, dauer: zufall(0.01, 0.03), freq: zufall(480, 1100), q: 3, pegel: zufall(0.02, 0.06) }); if (Math.random() < 0.2) k.koerper({ t, pegel: 0.018, moden: [[1240, 0.6, 0.25], [2010, 0.4, 0.18]] }); }
    }
    let kratz = 0;
    function schieben(i, v) {
      v = enge(v, 0, 1); if (v === werte[i]) return; const d = Math.abs(v - werte[i]); werte[i] = v; reglerZeigen(); const t = k.jetzt;
      if (i === 0 && ton) { const g = ton.sp.aus.gain; if (t < ton.frei + 0.46) { g.cancelScheduledValues(ton.frei); g.setValueAtTime(0, ton.frei); g.linearRampToValueAtTime(lautheit(), ton.frei + 0.45); } else g.setTargetAtTime(lautheit(), t, 0.02); }
      if ((kratz += d) > 0.03) { kratz = 0; k.stoss({ t: t + 0.005, dauer: 0.012, freq: zufall(1800, 3200), q: 1.5, pegel: zufall(0.015, 0.035) }); if (i === 0 && ton && Math.random() < 0.4) k.stoss({ t: t + 0.01, dauer: 0.008, freq: 1800, pegel: 0.14, ziel: ton.sp.ein }); }
      if (an && ruhig.matches) bildNeu();
    }

    function verdrahten() {
      const druck = (el, fn) => { el.addEventListener('click', fn); el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) fn(); if (e.key === 'Enter' || e.key === ' ') e.preventDefault(); }); };
      druck($('.netz'), netz); $$('.taste').forEach((t, i) => druck(t, () => waehlen(i)));
      const ziehbar = (el, los, zug, ende) => {
        let id = null; const schluss = e => { if (e.pointerId === id) { id = null; ende?.(); } };
        el.addEventListener('pointerdown', e => { if (id !== null || e.button > 0) return; id = e.pointerId; el.setPointerCapture(id); los(e); });
        el.addEventListener('pointermove', e => { if (e.pointerId === id) zug(e); });
        for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, schluss);
      };
      const punkt = e => { const r = huelle.firstElementChild.getBoundingClientRect(); return [(e.clientX - r.x) * L.b / r.width, (e.clientY - r.y) * L.b / r.width]; };
      $$('.schieber').forEach((el, i) => {
        const setzen = e => { const [x, y] = punkt(e), [x1, y1, x2, y2] = L.regler[i].schiene; schieben(i, y1 === y2 ? (x - x1) / (x2 - x1) : (y2 - y) / (y2 - y1)); };
        ziehbar(el, setzen, setzen);
        el.addEventListener('keydown', e => { const s = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05, PageUp: 0.2, PageDown: -0.2 }[e.key], z = { Home: 0, End: 1 }[e.key]; if (s === undefined && z === undefined) return; e.preventDefault(); schieben(i, Math.round((z ?? werte[i] + s) * 100) / 100); });
      });
      const a = $('.antenne'); let x0, w0;
      ziehbar(a, e => { x0 = punkt(e)[0]; w0 = winkel; a.classList.add('greift'); }, e => drehen(w0 - (punkt(e)[0] - x0) * 90 / L.antenne.l), () => a.classList.remove('greift'));
      a.addEventListener('keydown', e => { const s = { ArrowUp: 4, ArrowRight: 4, ArrowDown: -4, ArrowLeft: -4, PageUp: 20, PageDown: -20 }[e.key], z = { Home: 0, End: 359 }[e.key]; if (s === undefined && z === undefined) return; e.preventDefault(); drehen(z ?? winkel + s); });
    }

    einrichten(); new ResizeObserver(einrichten).observe(buehne);

    const drehfahrt = (bis, dauer) => new Promise(fertig => { const von = winkel; k.bild(s => { const x = weich(0, dauer, s); drehen(von + (bis - von) * x); if (s < dauer) return true; fertig(); return false; }); });
    return {
      async vorfuehren() {
        gemerkt = [prog, winkel]; prog = 0; winkel = 62; tastenZeigen(); antenneZeigen();
        await k.warte(0.25); einschalten(); await k.warte(3.7);
        await drehfahrt(20, 1.3); await k.warte(0.7);
        waehlen(2); await k.warte(0.6); await drehfahrt(112, 1.5); await k.warte(1.8);
        ausschalten(); await k.warte(2.6);
        [prog, winkel] = gemerkt; gemerkt = null; tastenZeigen(); antenneZeigen();
      },
      ruhe() {
        if (an) warm = uhrzeit(); an = false; ton = null; sendung++; zeigt?.(); zeigt = null; zitter = 0; rollen = 0;
        if (gemerkt) { [prog, winkel] = gemerkt; gemerkt = null; }
        dunkel(); $('.antenne').classList.remove('greift'); tastenZeigen(); antenneZeigen(); melder.textContent = '';
      }
    };
  }

  function probe(k, t) {
    schalter(k, t, true); entmagnetisieren(k, t + 0.05, 1); knistern(k, t + 0.7, 1.2, 0.17);
    const sp = lautsprecher(k, 0.8), g = k.ctx.createGain(), r = k.rauschen(), aus = t + 2.15;
    g.gain.value = 0; g.gain.setValueAtTime(0, t + 0.75); g.gain.linearRampToValueAtTime(0.24, t + 1.1); g.gain.setValueAtTime(0.24, t + 1.45); g.gain.linearRampToValueAtTime(0.05, t + 1.75); g.gain.setValueAtTime(0.05, aus); g.gain.linearRampToValueAtTime(0, aus + 0.05);
    r.connect(g).connect(sp.ein); r.start(t + 0.7); r.stop(aus + 0.1);
    k.ton({ t: t + 1.4, freq: 1000, dauer: aus + 0.04 - t - 1.4, pegel: 0.085, an: 0.3, ab: 0.03, ziel: sp.ein });
    schalter(k, aus, false); knistern(k, aus + 0.08, 0.75, 0.26);
    return 2.95;
  }

  Museum.exponat({
    id: 'fernseher', name: 'Röhrenfernseher', zeit: 'Farbig ab 1967, vom Flachbildschirm überholt 2006',
    bedienung: 'Drücke den roten Netzschalter und warte, bis das Bild kommt. Wähle eines der sechs Programme und drehe die Zimmerantenne, bis Schnee und Geisterbild verschwinden.',
    schild: {
      was: 'Der Farbfernseher der Siebziger war ein schwerer Kasten um eine Glasröhre, und abends saß die Familie davor. Zum Umschalten stand man meist auf und drückte am Gerät eine Taste. Wer keinen Anschluss an eine Dachantenne hatte, stellte eine Zimmerantenne obendrauf und drehte sie, bis das Bild stand.',
      ende: 'Zuerst verschwand die Nachtruhe: Das Erste hatte 1995 zum letzten Mal Sendeschluss, das ZDF 1996. Im Jahr 2006 wurden in Deutschland erstmals mehr Flachbildschirme als Röhrengeräte verkauft. Im November 2008 war auch der letzte große analoge Fernsehsender vom Netz, und mit ihm ging der Schnee auf dem Bildschirm.',
      klang: 'Das kräftige Brummen nach dem Einschalten ist Absicht: Durch eine Spule um die Bildröhre fließt Wechselstrom, der in wenigen Sekunden auf null abklingt und so die Lochmaske entmagnetisiert. Danach pfeift der Zeilentransformator, denn sein Kern schwingt mit 15\u202f625 Hertz, einmal für jede Bildzeile. Kinder hören diesen Ton oft, viele Erwachsene nicht. Auch hier läuft er ganz leise mit, solange der Fernseher an ist.'
    },
    quellen: [
      { titel: 'Wikipedia (englisch): Cathode-ray tube, zu Zeilenpfeifen und Entmagnetisierung', url: 'https://en.wikipedia.org/wiki/Cathode-ray_tube' },
      { titel: 'Wikipedia: Sendeschluss', url: 'https://de.wikipedia.org/wiki/Sendeschluss' },
      { titel: 'Wikipedia: Fernsehgerät', url: 'https://de.wikipedia.org/wiki/Fernsehger%C3%A4t' },
      { titel: 'Digital Production: Letzter analoger Fernseh-Grundnetzsender vom Netz genommen (2008)', url: 'https://digitalproduction.com/2008/11/26/letzter-analoger-fernseh-grundnetzsender-vom-netz-genommen/' }
    ],
    mini, probe, aufbau
  });
})();
