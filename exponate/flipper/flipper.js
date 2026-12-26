/* Flipperautomat, elektromechanisch, frei gestaltet nach Geräten der frühen 1970er Jahre. Spiel: „Großer Krach“. */
(() => {
  'use strict';
  const X = 'flipper', zufall = (a, b) => a + Math.random() * (b - a), klemme = (x, a, b) => Math.max(a, Math.min(b, x)), misch = (a, b, u) => a + (b - a) * u;

  /* ---------- Spielfeld: 500 breit, 700 lang, ungefähr Millimeter. y wächst zum Spieler hin. ---------- */
  const KUGEL = 13.5, GEFAELLE = 780, TAKT = 0.001;
  const BAHN = { x: 470, y: 628 }, LOCH = { x: 404, y: 252 }, MITTE = 230;      // Mitte zwischen linker Wand (14) und Trennwand (446)
  /* Sinus und Kosinus gerundet: So läuft die Vorführung in jedem Browser gleich ab. */
  const fein = x => Math.round(x * 1e7) / 1e7;
  const bogen = (cx, cy, r, von, bis, n) => Array.from({ length: n + 1 }, (_, i) => { const w = (von + (bis - von) * i / n) * Math.PI / 180; return [cx + r * fein(Math.cos(w)), cy + r * fein(Math.sin(w))]; });
  const RAND = [[14, 700], ...bogen(184, 184, 170, 180, 270, 12), ...bogen(318, 184, 170, 270, 360, 12), [488, 700]];
  const STOFF = { holz: [0.34, 0.03], draht: [0.38, 0.02], gummi: [0.7, 0.05], blech: [0.42, 0.03] };       // Rückprall, Reibung
  const WAENDE = [];
  function wand(art, r, punkte, mehr = {}) { for (let i = 1; i < punkte.length; i++) WAENDE.push({ art, r, a: punkte[i - 1], b: punkte[i], e: STOFF[art][0], mu: STOFF[art][1], ...mehr }); }
  const spiegeln = p => p.map(([x, y]) => [2 * MITTE - x, y]);
  /* Alles, was links und rechts gleich ist */
  const FUEHRUNG = [[48, 486], [48, 576], [138, 627]], SCHLEUDER = [[92, 474], [92, 547], [128, 572]], ZIEL = [[16, 440], [54, 392]], ZIELDACH = [[54, 392], [14, 330]];
  const STEGE = [162.5, 207.5, 252.5, 297.5], STEG = [92, 134], TRENNER = [[449, 700], [449, 212]], PRELLER = [[56, 124], [106, 58]], TOR = [[449, 212], [488, 192]];
  wand('holz', 0, RAND); wand('holz', 3, TRENNER);
  wand('blech', 0, TOR, { einweg: [-0.456, -0.89], tor: true });
  wand('gummi', 5, PRELLER);
  for (const x of STEGE) wand('draht', 3.5, [[x, STEG[0]], [x, STEG[1]]]);
  for (const s of [0, 1]) {
    const m = s ? spiegeln : p => p, seite = s ? 'r' : 'l';
    wand('draht', 3, m(FUEHRUNG)); wand('holz', 0, m(ZIELDACH)); wand('blech', 2, m(ZIEL), { ziel: s ? 4 : 0 });
    const [A, B, C] = m(SCHLEUDER); wand('gummi', 4, [A, B, C]); wand('gummi', 4, [A, C], { schleuder: seite });
  }
  const TUERME = [{ x: 148, y: 232, r: 31 }, { x: 312, y: 232, r: 31 }, { x: 230, y: 316, r: 31 }];
  /* Drähte im Holz, über die die Kugel rollt: K R A C H liegt links am Ziel, in den drei Gassen oben und rechts am Ziel. */
  const DRAEHTE = [{ x: 185, y: 113, b: 1 }, { x: 230, y: 113, b: 2 }, { x: 275, y: 113, b: 3 }, { x: 72, y: 536, art: 'innen' }, { x: 388, y: 536, art: 'innen' }, { x: 31, y: 560, art: 'aussen' }, { x: 429, y: 560, art: 'aussen' }];
  const FINGER = { l: { x: 145, y: 635, z: 1 }, r: { x: 315, y: 635, z: -1 } }, FLANG = 69, STIFT = { x: 230, y: 684, r: 6 }, LOCHZEIT = 1.02, RUHE_W = 0.49, AUF_W = -0.5;

  function neuesFeld(saat = 1) {
    return { x: BAHN.x, y: BAHN.y, vx: 0, vy: 0, ort: 'bahn', t: 0, still: 0, strom: true, stift: true, stiftZeit: 0, retter: { l: true, r: true }, wort: [0, 0, 0, 0, 0], lochZeit: 0, saat, drauf: DRAEHTE.map(() => false), pause: { l: 0, r: 0, t0: 0, t1: 0, t2: 0, z0: 0, z4: 0, loch: 0 },
      finger: { l: { w: RUHE_W, v: 0, an: false }, r: { w: RUHE_W, v: 0, an: false } } };
  }
  const wuerfel = s => { s.saat = (s.saat * 16807) % 2147483647; return s.saat / 2147483647; };

  /* Ein Buchstabe leuchtet auf. Ist das Wort voll, geht es von vorn los, und die Kicker sind wieder gespannt. */
  function buchstabe(s, i, melde) {
    if (!s.strom || s.wort[i]) return; s.wort[i] = 1; melde('buchstabe', 1, i);
    if (s.wort.every(Boolean)) { s.wort = [0, 0, 0, 0, 0]; s.retter = { l: true, r: true }; melde('krach', 1, 0); }
  }

  /* Ein Zeitschritt von einer Millisekunde. melde(art, kraft, was) ruft alles hervor, was man hört und zählt. */
  function schritt(s, melde) {
    const h = TAKT; s.t += h;
    for (const n in s.pause) if (s.pause[n] > 0) s.pause[n] -= h;
    for (const n of ['l', 'r']) {
      const f = s.finger[n], hoch = f.an && s.strom, vor = f.w;
      if (hoch) f.v = Math.max(-21, f.v - 1500 * h); else f.v = Math.min(13, f.v + 420 * h);
      f.w += f.v * h;
      if (f.w <= AUF_W) { if (f.v < -2 && vor > AUF_W) melde('fingerauf', 1, n); f.w = AUF_W; if (hoch) f.v = 0; }
      if (f.w >= RUHE_W) { if (f.v > 2 && vor < RUHE_W) melde('fingerab', f.v / 13, n); f.w = RUHE_W; if (!hoch) f.v = 0; }
    }
    if (s.ort === 'loch' && (s.lochZeit -= h) <= 0) { s.ort = 'spiel'; s.pause.loch = 0.4; s.vx = -(330 + 60 * wuerfel(s)); s.vy = 150; melde('auswurf', 1, 0); }
    if (s.ort !== 'spiel') return;
    s.vy += GEFAELLE * h; const zaeh = 1 - 0.11 * h; s.vx *= zaeh; s.vy *= zaeh;
    s.x += s.vx * h; s.y += s.vy * h;

    /* Stoß mit einem Hindernis, das an der Berührstelle die Geschwindigkeit (ux, uy) hat */
    const stoss = (nx, ny, tief, e, mu, ux = 0, uy = 0) => {
      const rx = s.vx - ux, ry = s.vy - uy, vn = rx * nx + ry * ny; s.x += nx * tief; s.y += ny * tief;
      if (vn >= 0) return 0;
      const prall = -vn < 45 ? 0 : e * (1 - 0.18 * Math.min(1, -vn / 1600)), tx = -ny, ty = nx, vt = rx * tx + ry * ty, reib = Math.min(Math.abs(vt), mu * -vn * (1 + prall)) * Math.sign(vt);
      s.vx += -(1 + prall) * vn * nx - reib * tx; s.vy += -(1 + prall) * vn * ny - reib * ty; return -vn;
    };
    const schub = (nx, ny, v) => { const vn = s.vx * nx + s.vy * ny; s.vx += (v - vn) * nx; s.vy += (v - vn) * ny; };

    for (const w of WAENDE) {
      const [ax, ay] = w.a, [bx, by] = w.b, dx = bx - ax, dy = by - ay, u = Math.max(0, Math.min(1, ((s.x - ax) * dx + (s.y - ay) * dy) / (dx * dx + dy * dy)));
      const ex = s.x - ax - u * dx, ey = s.y - ay - u * dy, dd = ex * ex + ey * ey, weit = KUGEL + w.r; if (dd >= weit * weit) continue;
      if (w.einweg) { const seite = (s.x - ax) * w.einweg[0] + (s.y - ay) * w.einweg[1], vn = s.vx * w.einweg[0] + s.vy * w.einweg[1]; if (seite <= 0 || vn >= 0) { if (vn > 0 && !s.imTor) { s.imTor = true; melde('tor', vn, w); } continue; } }
      const d = Math.sqrt(dd) || 1e-6, nx = ex / d, ny = ey / d, wucht = stoss(nx, ny, weit - d, w.e, w.mu);
      if (wucht <= 0) continue;
      if (w.schleuder && wucht > 95 && s.strom && u > 0.08 && u < 0.92 && s.pause[w.schleuder] <= 0) { s.pause[w.schleuder] = 0.09; schub(nx, ny, 560 + 120 * wuerfel(s)); melde('schleuder', wucht, w.schleuder); }
      else if (w.ziel !== undefined && wucht > 60 && s.pause['z' + w.ziel] <= 0) { s.pause['z' + w.ziel] = 0.12; if (!s.stift && s.strom) { s.stift = true; s.stiftZeit = 0; melde('stiftauf', 1, 0); } melde('ziel', wucht, w.ziel); buchstabe(s, w.ziel, melde); }
      else if (wucht > 26) melde('prall', wucht, w.art);
    }
    if (s.imTor && s.y < 150) s.imTor = false;

    TUERME.forEach((b, i) => {
      const ex = s.x - b.x, ey = s.y - b.y, dd = ex * ex + ey * ey, weit = KUGEL + b.r; if (dd >= weit * weit) return;
      const d = Math.sqrt(dd) || 1e-6, nx = ex / d, ny = ey / d, wucht = stoss(nx, ny, weit - d, 0.55, 0.03);
      if (wucht > 14 && s.strom && s.pause['t' + i] <= 0) { s.pause['t' + i] = 0.07; schub(nx, ny, 640 + 170 * wuerfel(s)); melde('turm', wucht, i); }
      else if (wucht > 26) melde('prall', wucht, 'gummi');
    });

    for (const n of ['l', 'r']) {
      const F = FINGER[n], f = s.finger[n], c = fein(Math.cos(f.w)), q = fein(Math.sin(f.w)), dx = F.z * c * FLANG, dy = q * FLANG;
      const u = Math.max(0, Math.min(1, ((s.x - F.x) * dx + (s.y - F.y) * dy) / (FLANG * FLANG))), ex = s.x - F.x - u * dx, ey = s.y - F.y - u * dy, weit = KUGEL + 10 - 3.5 * u, dd = ex * ex + ey * ey;
      if (dd >= weit * weit) continue;
      const d = Math.sqrt(dd) || 1e-6, nx = ex / d, ny = ey / d, v = f.v * F.z, wucht = stoss(nx, ny, weit - d, Math.abs(f.v) > 1 ? 0.3 : 0.48, 0.04, -v * u * dy, v * u * dx);
      if (wucht > 30) melde(Math.abs(f.v) > 1 ? 'treffer' : 'prall', wucht, 'gummi');
    }

    if (s.stift) {
      const ex = s.x - STIFT.x, ey = s.y - STIFT.y, d = Math.sqrt(ex * ex + ey * ey), weit = KUGEL + STIFT.r;
      if (d < weit) { const wucht = stoss(ex / d, ey / d, weit - d, 0.5, 0.03); if (wucht > 26) melde('prall', wucht, 'gummi'); if (s.stiftZeit <= 0) s.stiftZeit = 1.6; }
      if (s.stiftZeit > 0) { s.stiftZeit -= h; if (s.stiftZeit <= 0) { s.stift = false; melde('stiftab', 1, 0); } }
    }
    /* Unten in den Außenbahnen sitzt je ein Kicker, der die Kugel einmal rettet. */
    if (s.y > 604 && s.vy > 0 && s.strom) for (const n of ['l', 'r']) if (s.retter[n] && (n === 'l' ? s.x < 60 : s.x > 400 && s.x < 446)) { s.retter[n] = false; s.vy = -(900 + 140 * wuerfel(s)); s.vx = 0; melde('kicker', 1, n); }
    DRAEHTE.forEach((r, i) => { const da = Math.abs(s.x - r.x) < 15 && Math.abs(s.y - r.y) < 11; if (da !== s.drauf[i]) { s.drauf[i] = da; melde(da ? 'draht' : 'drahtauf', Math.hypot(s.vx, s.vy), i); if (da && r.b) buchstabe(s, r.b, melde); } });
    const lx = s.x - LOCH.x, ly = s.y - LOCH.y, tempo = Math.sqrt(s.vx * s.vx + s.vy * s.vy);
    if (s.pause.loch <= 0 && lx * lx + ly * ly < 150 && tempo < 620) { s.ort = 'loch'; s.x = LOCH.x; s.y = LOCH.y; s.vx = s.vy = 0; s.lochZeit = LOCHZEIT; melde('loch', tempo, 0); buchstabe(s, s.wort.indexOf(0), melde); return; }
    if (tempo > 2700) { s.vx *= 2700 / tempo; s.vy *= 2700 / tempo; }
    if (s.x > 452 && s.y >= BAHN.y) { const v = s.vy; s.y = BAHN.y; if (v > 60) { s.vy = -0.3 * v; melde('prall', v, 'gummi'); } else { s.ort = 'bahn'; s.x = BAHN.x; s.vx = s.vy = 0; melde('liegt', v, 0); } return; }
    if (s.y > 700 && s.x < 449) { s.ort = 'weg'; melde('weg', tempo, 0); return; }
    /* Bleibt sie irgendwo hängen, gibt sich das Holz nach zwei Sekunden einen Ruck. */
    s.still = tempo < 7 && !s.finger.l.an && !s.finger.r.an ? s.still + h : 0; if (s.still > 2) { s.still = 0; s.vx += 160 * (wuerfel(s) - 0.5); s.vy -= 90; melde('ruck', 0, 0); }
  }
  const schuss = (s, zug) => { s.ort = 'spiel'; s.still = 0; s.vx = 0; s.vy = -(260 + 1390 * zug); };
  /* Der Spieler der Vorführung: drückt, wenn die Kugel über den Finger rollt. */
  function hand(s, geduld = 1) {
    const aus = {};
    for (const n of ['l', 'r']) {
      const F = FINGER[n], nah = (s.x - F.x) * F.z, f = s.finger[n], ueber = s.y - F.y;
      aus[n] = s.ort === 'spiel' && nah > 26 * geduld && nah < 84 && ueber > -34 - Math.max(0, s.vy) * 0.03 && ueber < 34 && (s.vy > -40 || f.an && f.v !== 0);
    }
    return aus;
  }

  /* ---------- Klang: Spulen, Holz, Stahl und drei Klangstäbe. Jeder Schlag wird einmal gerechnet und dann mit Streuung abgespielt. ---------- */
  const lager = new WeakMap(), pulte = new WeakMap();
  const merk = (ctx, name, fn) => { const l = lager.get(ctx) || lager.set(ctx, {}).get(ctx); return l[name] || (l[name] = fn()); };
  function puffer(ctx, sek, fn) { const sr = ctx.sampleRate, b = ctx.createBuffer(1, Math.ceil(sek * sr), sr); fn(b.getChannelData(0), sr); return b; }
  /* Gedämpfte Eigentöne [Hz, Pegel, Sekunden bis -60 dB] und ein Rauschstoß, dessen Höhen „hell“ bestimmt */
  function schlag(d, sr, t, pegel, moden, rausch = 0, rdauer = 0.002, hell = 0.5, streu = 0.02) {
    const o = Math.max(0, Math.round(t * sr));
    for (const [f, p, ab] of moden) {
      const w = 2 * Math.PI * f * zufall(1 - streu, 1 + streu) / sr, a = Math.exp(-6.9 / (ab * sr)); let e = pegel * p;
      for (let i = 0; o + i < d.length && e > 1e-5; i++) { d[o + i] += e * Math.sin(w * i) * Math.min(1, i / 8); e *= a; }
    }
    if (rausch) { let v = 0, e = pegel * rausch; const a = Math.exp(-1 / (rdauer * sr)); for (let i = 0; o + i < d.length && e > 1e-5; i++) { v += hell * (Math.random() * 2 - 1 - v); d[o + i] += e * v * Math.min(1, i / 5); e *= a; } }
  }
  /* Klangstäbe: Der große ist nach Händlermaßen (174,6 x 3,2 mm Aluminium) auf 541 Hz gerechnet, der mittlere (160,3 mm) auf 642 Hz; der kleine ergänzt den Molldreiklang.
     Biegeschwingung eines freien Stabes: 1 : 2,756 : 5,404. Der Stößel trifft die Mitte, dort hat der zweite Teilton einen Knoten. */
  const STAB = [811, 642, 541];                                              // 10, 100, 1000 Punkte
  const stab = i => (d, sr) => {
    const f = STAB[i], lang = [1.15, 1.35, 1.6][i];
    schlag(d, sr, 0, 0.3, [[f, 0.95, lang], [f * 1.0035, 0.3, lang * 0.8], [f * 2.756, 0.07, 0.3], [f * 5.404, 0.15, 0.2], [f * 3.46, 0.04, 0.12]], 0, 0, 0, 0.0008);
    schlag(d, sr, 0, 0.2, [[178, 0.6, 0.05], [410, 0.35, 0.03], [1250, 0.3, 0.012]], 0.35, 0.0012, 0.35);     // Stößel mit Kunststoffspitze, Resonanzkasten
    schlag(d, sr, 0.052, 0.05, [[240, 0.6, 0.04], [690, 0.5, 0.025]], 0.4, 0.002, 0.3);                       // Stößel fällt auf sein Polster zurück
  };
  const KLAENGE = {
    turm: [4, 0.34, (d, sr) => {                                             // Blattkontakt, Ring knallt aufs Holz, Feder zieht ihn hoch
      schlag(d, sr, 0, 0.1, [[2300, 0.6, 0.01]], 0.8, 0.0008, 0.8);
      schlag(d, sr, 0.007, 0.62, [[88, 0.75, 0.12], [143, 0.9, 0.12], [229, 0.65, 0.09], [408, 0.45, 0.06], [770, 0.32, 0.045], [1460, 0.26, 0.05], [2190, 0.24, 0.075], [3080, 0.1, 0.05]], 0.9, 0.0028, 0.42);
      const z = zufall(0.05, 0.062); schlag(d, sr, z, 0.2, [[300, 0.6, 0.045], [1180, 0.5, 0.04], [2540, 0.3, 0.06]], 0.6, 0.0016, 0.5);
    }],
    schleuder: [3, 0.3, (d, sr) => {
      schlag(d, sr, 0, 0.08, [[2100, 0.6, 0.01]], 0.8, 0.0008, 0.8);
      schlag(d, sr, 0.006, 0.6, [[112, 0.85, 0.1], [181, 0.85, 0.09], [344, 0.6, 0.07], [265, 0.35, 0.14], [690, 0.4, 0.04], [1320, 0.26, 0.03], [2050, 0.12, 0.025]], 0.8, 0.0025, 0.35);
      schlag(d, sr, zufall(0.045, 0.055), 0.17, [[230, 0.6, 0.05], [850, 0.5, 0.03]], 0.5, 0.0016, 0.4);
    }],
    fingerauf: [3, 0.22, (d, sr) => schlag(d, sr, 0, 0.5, [[82, 0.95, 0.09], [134, 0.85, 0.085], [258, 0.5, 0.05], [545, 0.42, 0.04], [1160, 0.34, 0.03], [2300, 0.17, 0.02]], 0.8, 0.0016, 0.45)],
    fingerab: [3, 0.18, (d, sr) => { schlag(d, sr, 0, 0.3, [[101, 0.6, 0.07], [207, 0.5, 0.05], [700, 0.28, 0.03], [1550, 0.13, 0.015]], 0.5, 0.0018, 0.3); schlag(d, sr, zufall(0.018, 0.026), 0.1, [[190, 0.6, 0.04], [640, 0.4, 0.02]], 0.3, 0.0014, 0.3); }],
    treffer: [3, 0.14, (d, sr) => schlag(d, sr, 0, 0.42, [[172, 0.7, 0.055], [412, 0.45, 0.035], [930, 0.25, 0.016]], 0.45, 0.0016, 0.25)],
    holz: [4, 0.2, (d, sr) => schlag(d, sr, 0, 0.42, [[205, 0.65, 0.07], [388, 0.55, 0.055], [850, 0.42, 0.035], [1720, 0.28, 0.02], [3700, 0.06, 0.03]], 0.6, 0.0012, 0.5)],
    gummi: [3, 0.16, (d, sr) => schlag(d, sr, 0, 0.4, [[148, 0.75, 0.06], [304, 0.4, 0.035], [720, 0.14, 0.014]], 0.35, 0.002, 0.16)],
    draht: [3, 0.22, (d, sr) => schlag(d, sr, 0, 0.3, [[1210, 0.4, 0.09], [2290, 0.42, 0.13], [3700, 0.16, 0.1], [330, 0.4, 0.04]], 0.5, 0.001, 0.6)],
    ziel: [3, 0.26, (d, sr) => {                                             // Blechscheibe an einer Blattfeder: Sie flattert zwei-, dreimal nach
      schlag(d, sr, 0, 0.5, [[186, 0.5, 0.055], [620, 0.55, 0.05], [1290, 0.5, 0.06], [2400, 0.3, 0.07]], 0.7, 0.0016, 0.5);
      for (const [t, p] of [[0.017, 0.22], [0.032, 0.12], [0.046, 0.06]]) schlag(d, sr, t * zufall(0.94, 1.06), p, [[660, 0.6, 0.03], [1380, 0.6, 0.03], [2500, 0.3, 0.03]], 0.5, 0.001, 0.6);
    }],
    kontakt: [4, 0.05, (d, sr) => schlag(d, sr, 0, 0.3, [[1750, 0.5, 0.018], [3150, 0.22, 0.012], [640, 0.35, 0.016]], 0.7, 0.0009, 0.6)],
    relais: [5, 0.07, (d, sr) => { schlag(d, sr, 0, 0.3, [[590, 0.45, 0.025], [1420, 0.55, 0.018], [2650, 0.3, 0.012]], 0.7, 0.001, 0.55); schlag(d, sr, 0.004, 0.1, [[2100, 0.6, 0.01]], 0.6, 0.0008, 0.7); }],
    rolle: [5, 0.2, (d, sr) => {                                             // Die Spule zieht die Klinke zurück, erst beim Loslassen schiebt die Feder die Walze eine Ziffer weiter
      schlag(d, sr, 0, 0.24, [[520, 0.55, 0.03], [1090, 0.6, 0.024], [2180, 0.3, 0.016]], 0.7, 0.0012, 0.5);
      const z = zufall(0.045, 0.053); schlag(d, sr, z, 0.36, [[248, 0.45, 0.07], [376, 0.6, 0.05], [742, 0.5, 0.036], [1610, 0.34, 0.02], [2820, 0.12, 0.012]], 0.7, 0.0016, 0.45);
      schlag(d, sr, z + 0.013, 0.09, [[420, 0.6, 0.03], [1500, 0.4, 0.015]], 0.5, 0.001, 0.5);
    }],
    nocken: [4, 0.05, (d, sr) => schlag(d, sr, 0, 0.16, [[880, 0.5, 0.018], [2050, 0.4, 0.012], [330, 0.4, 0.02]], 0.6, 0.0014, 0.4)],
    klopfer: [2, 0.6, (d, sr) => {                                           // Stahlstößel gegen das Gehäuse: Der ganze Kasten ist die Trommel
      schlag(d, sr, 0, 0.95, [[94, 0.8, 0.2], [161, 1, 0.17], [243, 0.8, 0.13], [472, 0.62, 0.08], [880, 0.5, 0.055], [1690, 0.36, 0.035], [2850, 0.14, 0.02]], 1.5, 0.0022, 0.5);
      schlag(d, sr, 0.058, 0.16, [[290, 0.7, 0.05], [1050, 0.4, 0.03]], 0.6, 0.0016, 0.4);
    }],
    loch: [2, 0.3, (d, sr) => { for (const [t, p] of [[0, 0.5], [0.075, 0.22], [0.12, 0.09]]) schlag(d, sr, t * zufall(0.94, 1.06), p, [[134, 0.85, 0.08], [282, 0.55, 0.06], [610, 0.35, 0.04], [1500, 0.12, 0.02]], 0.4, 0.0018, 0.3); }],
    trog: [2, 0.5, (d, sr) => {                                              // unter der Blende: Kugel läuft in die Rinne und klackt an den Auswerfer
      let v = 0, u = 0; const n = 0.34 * sr; for (let i = 0; i < n; i++) { v += 0.09 * (Math.random() * 2 - 1 - v); u += 0.02 * (v - u); d[i] += 0.55 * (v - u) * Math.sin(Math.PI * i / n) ** 0.7 * (0.7 + 0.3 * Math.sin(i / sr * 190)); }
      schlag(d, sr, 0, 0.32, [[120, 0.8, 0.08], [250, 0.5, 0.05]], 0.4, 0.002, 0.25); schlag(d, sr, 0.34, 0.42, [[196, 0.6, 0.06], [840, 0.4, 0.05], [1910, 0.3, 0.06], [3300, 0.1, 0.05]], 0.5, 0.0012, 0.5);
    }],
    abzug: [2, 0.5, (d, sr) => {                                             // Feder schnellt vor, Stange trifft die Kugel, dann flattert die Feder aus
      schlag(d, sr, 0, 0.5, [[126, 0.8, 0.09], [318, 0.55, 0.06], [840, 0.36, 0.05], [2480, 0.26, 0.05], [3900, 0.08, 0.03]], 0.7, 0.0016, 0.5);
      for (let i = 1; i < 6; i++) schlag(d, sr, 0.028 * i * zufall(0.95, 1.05), 0.16 / i, [[540, 0.5, 0.04], [1310, 0.5, 0.05], [2060, 0.3, 0.05]], 0.3, 0.001, 0.5);
    }],
    feder: [4, 0.05, (d, sr) => schlag(d, sr, 0, 0.1, [[720, 0.5, 0.02], [1640, 0.4, 0.016]], 0.8, 0.003, 0.25)],
    gehaeuse: [2, 0.5, (d, sr) => { schlag(d, sr, 0, 0.62, [[57, 1, 0.17], [93, 0.75, 0.15], [204, 0.35, 0.08]], 0.4, 0.004, 0.1); for (let i = 0; i < 7; i++) schlag(d, sr, zufall(0.01, 0.17), zufall(0.02, 0.05), [[STAB[i % 3], 0.8, 0.25], [2300, 0.4, 0.04], [1300, 0.4, 0.03]], 0.4, 0.001, 0.6); }],
    glocke0: [2, 1.3, stab(0)], glocke1: [2, 1.5, stab(1)], glocke2: [2, 1.75, stab(2)]
  };
  const NAMEN = Object.keys(KLAENGE), GESAMT = NAMEN.reduce((n, a) => n + KLAENGE[a][0], 0);
  const klangpuffer = (ctx, name, i) => merk(ctx, name + '#' + i, () => puffer(ctx, KLAENGE[name][1], KLAENGE[name][2]));
  function vorrechnen(ctx, nr) { for (const n of NAMEN) { if (nr < KLAENGE[n][0]) { klangpuffer(ctx, n, nr); return; } nr -= KLAENGE[n][0]; } }

  /* Alles läuft durch den Kasten: ein Begrenzer gegen Übersteuerung, etwas Gehäuse, wenig Raum. */
  function pult(k) {
    const bus = k.aus; let p = pulte.get(bus);
    if (!p) {
      const c = k.ctx, ein = c.createGain(), b = c.createDynamicsCompressor(), tief = c.createBiquadFilter(), aus = c.createGain(); ein.gain.value = 0.86; tief.type = 'highpass'; tief.frequency.value = 42;
      b.threshold.value = -13; b.knee.value = 8; b.ratio.value = 5; b.attack.value = 0.003; b.release.value = 0.11;
      aus.gain.value = 0.56; ein.connect(tief).connect(b).connect(aus).connect(bus); aus.connect(k.hall('gehaeuse', 0.18)); aus.connect(k.hall('zimmer', 0.13));
      p = { ein, letzte: {}, starts: [], roll: null, motor: null, brumm: {} }; pulte.set(bus, p);
    }
    return p;
  }
  /* Ein Schlag zur Zeit t. Derselbe Schlag höchstens alle 24 ms, und nie mehr als acht Schläge in 60 ms. */
  function klang(k, name, t, pegel = 1, tempo = 1) {
    const p = pult(k), c = k.ctx; if (pegel < 0.02 || Math.abs(t - (p.letzte[name] ?? -9)) < 0.024) return;
    p.starts = p.starts.filter(x => x > t - 0.06); if (p.starts.length > 7 && pegel < 0.9) return;
    p.starts.push(t); p.letzte[name] = t;
    const q = k.merke(c.createBufferSource()), g = c.createGain(); q.buffer = klangpuffer(c, name, Math.floor(Math.random() * KLAENGE[name][0])); q.playbackRate.value = tempo; g.gain.value = pegel; q.connect(g).connect(p.ein); q.start(t);
  }
  const glocke = (k, i, t, pegel = 1) => klang(k, 'glocke' + i, t, pegel * zufall(0.86, 1.06));
  const rolle = (k, t, pegel = 1) => klang(k, 'rolle', t, pegel * zufall(0.8, 1.1), zufall(0.95, 1.06));

  /* Die Stahlkugel auf dem lackierten Holz: tausend winzige Stöße in die Platte. Tempo der Kugel = Tempo der Schleife. */
  const rollpuffer = ctx => merk(ctx, 'roll', () => puffer(ctx, 2.2, (d, sr) => {
    const res = [[128, 0.9, 7], [214, 1, 9], [355, 0.8, 9], [590, 0.55, 8], [940, 0.36, 6], [1650, 0.17, 5]].map(([f, g, q]) => { const r = Math.exp(-Math.PI * f / q / sr); return { a: 2 * r * Math.cos(2 * Math.PI * f / sr), b: -r * r, g: g * (1 - r) * 5, y: 0, z: 0 }; });
    const n = d.length, blend = Math.floor(0.2 * sr), roh = new Float32Array(n + blend); let v = 0;
    for (let i = 0; i < roh.length; i++) { const x = (Math.random() < 1100 / sr ? (Math.random() * 2 - 1) * 5 : 0) + 0.28 * (Math.random() * 2 - 1); let s = 0; for (const o of res) { const y = o.a * o.y + o.b * o.z + o.g * x; o.z = o.y; o.y = y; s += y; } v += 0.5 * (s - v); roh[i] = v; }
    let max = 0; for (const x of roh) max = Math.max(max, Math.abs(x));
    for (let i = 0; i < n; i++) { const u = i < blend ? i / blend : 1; d[i] = 0.5 * (roh[i] * Math.sqrt(u) + (i < blend ? roh[n + i] * Math.sqrt(1 - u) : 0)) / max; }
  }));
  function rollen(k, t, tempo) {
    const p = pult(k), c = k.ctx;
    if (!p.roll) { if (tempo < 20) return; const q = k.merke(c.createBufferSource()), f = c.createBiquadFilter(), g = c.createGain(); q.buffer = rollpuffer(c); q.loop = true; f.type = 'lowpass'; f.frequency.value = 600; g.gain.value = 0; q.connect(f).connect(g).connect(p.ein); q.start(t, Math.random() * 2); p.roll = { q, f, g }; }
    const u = Math.min(1, tempo / 1500); p.roll.g.gain.setTargetAtTime(tempo < 20 ? 0 : 0.035 + 0.42 * Math.pow(u, 1.25), t, 0.03); p.roll.q.playbackRate.setTargetAtTime(0.5 + 1.15 * u, t, 0.04); p.roll.f.frequency.setTargetAtTime(420 + 3200 * u, t, 0.04);
  }
  /* Haltespule am 50-Hertz-Netz: Der Anker wird hundertmal in der Sekunde angezogen. */
  function brummen(k, n, t, an) {
    const p = pult(k), c = k.ctx;
    if (an && !p.brumm[n]) {
      const o = k.merke(c.createOscillator()), g = c.createGain(), welle = merk(c, 'brumm', () => c.createPeriodicWave(new Float32Array(9), new Float32Array([0, 1, 0.62, 0.5, 0.24, 0.3, 0.1, 0.14, 0.05])));
      o.setPeriodicWave(welle); o.frequency.value = 100; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.075, t + 0.03); g.gain.setTargetAtTime(0.036, t + 0.05, 0.12); o.connect(g).connect(p.ein); o.start(t); p.brumm[n] = { o, g };
    } else if (!an && p.brumm[n]) { const { o, g } = p.brumm[n]; p.brumm[n] = null; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.006); o.stop(t + 0.08); }
  }
  /* Steuermotor: 26 Umdrehungen je Minute. Eine Dritteldrehung ist ein Arbeitsgang, in ihr schließt der Zählkontakt fünfmal. */
  const GANG = 60 / 26 / 3, ERSTER = GANG * 24 / 120, ABSTAND = GANG * 19 / 120;
  const motorpuffer = ctx => merk(ctx, 'motor', () => puffer(ctx, 1, (d, sr) => {
    let v = 0, u = 0; for (let i = 0; i < d.length; i++) { const s = i / sr, w = 2 * Math.PI * s; v += 0.1 * (Math.random() * 2 - 1 - v); u += 0.03 * (v - u); const zahn = 0.5 + 0.5 * Math.sin(w * 52); d[i] = 0.16 * Math.sin(w * 100) + 0.09 * Math.sin(w * 200 + 1) + 0.05 * Math.sin(w * 300) + 0.05 * Math.sin(w * 416) * zahn + 0.75 * (v - u) * (0.3 + 0.7 * zahn ** 3); }
    const n = 0.03 * sr; for (let i = 0; i < n; i++) { const x = i / n; d[i] = d[i] * x + d[d.length - 1] * (1 - x) * 0.5; }
  }));
  function motorlauf(k, t, dauer) {
    const c = k.ctx, p = pult(k), q = k.merke(c.createBufferSource()), g = c.createGain(); q.buffer = motorpuffer(c); q.loop = true;
    q.playbackRate.setValueAtTime(0.6, t); q.playbackRate.linearRampToValueAtTime(1, t + 0.05); q.playbackRate.setValueAtTime(1, t + dauer); q.playbackRate.linearRampToValueAtTime(0.5, t + dauer + 0.07);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.2, t + 0.03); g.gain.setValueAtTime(0.2, t + dauer); g.gain.linearRampToValueAtTime(0, t + dauer + 0.08);
    q.connect(g).connect(p.ein); q.start(t); q.stop(t + dauer + 0.1); klang(k, 'relais', t, 0.5); klang(k, 'kontakt', t + dauer, 0.5);
  }

  /* Regalprobe: Kugel raus, drei Treffer am Schlagturm, fünfhundert Punkte, Freispiel */
  function probe(k, t) {
    klang(k, 'abzug', t, 0.9);
    const p = pult(k), q = k.merke(k.ctx.createBufferSource()), g = k.ctx.createGain(); q.buffer = rollpuffer(k.ctx); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.36, t + 0.04); g.gain.linearRampToValueAtTime(0.1, t + 0.42); g.gain.linearRampToValueAtTime(0, t + 0.5);
    q.playbackRate.setValueAtTime(1.6, t); q.playbackRate.linearRampToValueAtTime(0.7, t + 0.45); q.connect(g).connect(p.ein); q.start(t); q.stop(t + 0.52);
    for (const [x, w] of [[0.46, 1], [0.62, 0.8], [0.74, 0.92]]) { klang(k, 'turm', t + x, w); glocke(k, 0, t + x + 0.02); rolle(k, t + x + 0.018, 0.7); }
    const m = t + 0.86; klang(k, 'loch', m, 0.8); motorlauf(k, m + 0.05, GANG);
    for (let i = 0; i < 5; i++) { const z = m + 0.05 + ERSTER + i * ABSTAND; klang(k, 'nocken', z - 0.008, 0.8); glocke(k, 1, z + 0.012, 0.9); rolle(k, z, 0.9); }
    klang(k, 'klopfer', m + 0.05 + GANG + 0.12, 1);
    return 2.7;
  }

  /* ---------- Zeichnung: Alles auf dem Spielfeld geht durch dieselbe Projektion, breit flacher, schmal steiler gesehen. ---------- */
  const LANG = 745, WORT = ['K', 'R', 'A', 'C', 'H'];
  const F = { creme: ['#fff8e6', '#f2e3c3', '#cfb98f', '#a58d63'], rot: ['#ff8a6b', '#e24b31', '#b13320', '#7c2013'], petrol: ['#45a7a4', '#16757c', '#0e545c', '#083b43'], senf: ['#ffdc82', '#f1b330', '#c6891d', '#8d5e10'], ahorn: ['#f8e2b4', '#ebcd92', '#cba468', '#8e6836'], chrom: ['#ffffff', '#c6cfd6', '#828e98', '#444e58'], nacht: ['#56418a', '#2f1f54', '#1d1138', '#0f0822'] };
  const BREIT = { name: 'breit', b: 664, h: 600, S: 1, k: 0.28, A: 352, mx: 332, yb: 502, zf: 0.8, rand: 24 };
  const SCHMAL = { name: 'schmal', b: 324, h: 480, S: 0.595, k: 0.12, A: 284, mx: 162, yb: 396, zf: 0.72, rand: 15 };
  const projektion = ({ S, k, A, mx, yb, zf }) => (x, y, z = 0) => { const d = (LANG - y) / LANG, s = 1 / (1 + k * d); return [mx + (x - 250) * S * s, yb - A * (1 + k) * d * s - z * S * s * zf, S * s]; };
  const xy = q => q[0].toFixed(1) + ' ' + q[1].toFixed(1), linie = p => 'M' + p.map(xy).join('L'), umriss = p => linie(p) + 'Z', flaeche = (d, f, mehr = '') => `<path d="${d}" fill="${f}" ${mehr}/>`;
  const kreis = (x, y, r, n = 30, von = 0, bis = 360) => bogen(x, y, r, von, bis, n);
  const kapsel = (ax, ay, bx, by, ra, rb = ra) => { const w = Math.atan2(by - ay, bx - ax) * 180 / Math.PI; return [...bogen(bx, by, rb, w - 90, w + 90, 9), ...bogen(ax, ay, ra, w + 90, w + 270, 9)]; };
  const stern = (x, y, r1, r2, n, dreh = 0) => Array.from({ length: 2 * n }, (_, i) => { const w = dreh + Math.PI * i / n, r = i % 2 ? r2 : r1; return [x + r * Math.cos(w), y + r * Math.sin(w)]; });
  function huelle(p) {                                                        // konvexe Hülle: Mantel eines Körpers aus Grund- und Deckfläche
    const q = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]), dreh = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), halb = l => { const h = []; for (const x of l) { while (h.length > 1 && dreh(h.at(-2), h.at(-1), x) <= 0) h.pop(); h.push(x); } h.pop(); return h; };
    return [...halb(q), ...halb(q.reverse())];
  }
  const weg = (q, dx, dy) => q.map(([x, y]) => [x + dx, y + dy]);

  function zeichner(L) {
    const p = projektion(L), schmal = L === SCHMAL, auf = (q, z = 0) => q.map(([x, y]) => p(x, y, z)), flach = (q, f, z = 0, mehr) => flaeche(umriss(auf(q, z)), f, mehr), E = schmal ? 0.8 : 1.3;
    /* Körper mit Mantel, heller Kante und Deckfläche */
    const koerper = (q, z0, z1, [hell, grund, dunkel], mehr = '') => { const o = auf(q, z1); return flaeche(umriss(huelle([...auf(q, z0), ...o])), dunkel, mehr) + flaeche(umriss(o), hell) + flaeche(umriss(weg(o, E, E * 1.1)), grund); };
    const schatten = (q, w = 7) => flach(weg(q, w, w * 0.8), 'rgba(20,8,30,.24)');
    const pfosten = (x, y, r = 5, h = 20) => schatten(kreis(x, y, r, 12)) + koerper(kreis(x, y, r + 2.4, 14), 7, 13, F.rot) + koerper(kreis(x, y, r - 1, 12), 13, h, F.creme);
    return { p, schmal, auf, flach, koerper, schatten, pfosten, E };
  }

  /* Das Holz mit allem, was flach aufgedruckt ist */
  function boden(L, z) {
    const { p, flach, auf, schmal } = z, G = X + '-', rand16 = umriss(auf([[14, LANG + 30], ...RAND.slice(1, -1), [488, LANG + 30]], 16)), s = [];
    s.push(`<clipPath id="${G}feld"><path d="${rand16}"/></clipPath>`);
    const U = LANG + 30, aussen = [[-L.rand, 0], [500 + L.rand, 0], [500 + L.rand, U], [-L.rand, U]], holz = [[-10, 2], [510, 2], [510, U], [-10, U]];
    s.push(flach(aussen, F.chrom[2], 18), flach([[-L.rand, 0], [-L.rand + 6, 0], [-L.rand + 6, U], [-L.rand, U]], F.chrom[0], 18), flach([[510, 0], [516, 0], [516, U], [510, U]], F.chrom[1], 18), flach(holz, F.petrol[1], 17));
    for (const m of [0, 1]) { const q = [[-10, 2], [120, 2], [60, 60], [14, 130], [14, 300], [-10, 300]].map(([x, y]) => [m ? 500 - x : x, y]); s.push(flach(q, m ? F.petrol[2] : F.petrol[0], 17)); }
    s.push(`<g clip-path="url(#${G}feld)">`, flaeche(rand16, F.ahorn[3]), flach([[14, LANG + 30], ...RAND.slice(1, -1), [488, LANG + 30]], F.ahorn[1]));
    for (const [x, b] of [[60, 5], [122, 3], [196, 6], [281, 4], [352, 3], [418, 6]]) s.push(flach([[x, 14], [x + b, 14], [x + b + 7, LANG], [x + 3, LANG]], F.ahorn[0], 0, 'opacity=".6"'));
    /* Schallwellen: unten das große Ohr der Scheibe, oben die Zone der Schlagtürme */
    const M = [230, 536]; for (const [r, f] of [[206, F.senf[1]], [184, F.ahorn[1]], [170, F.rot[1]], [140, F.ahorn[0]], [126, F.petrol[1]], [94, F.creme[1]], [80, F.nacht[1]]]) s.push(flach(kreis(...M, r, 48), f));
    s.push(flach(stern(...M, 74, 42, 11, 0.14), F.senf[1]), flach(stern(...M, 56, 34, 11, 0.4), F.creme[0]));
    const T = [230, 262]; s.push(flach(kreis(...T, 186, 48), F.senf[1]), flach(kreis(...T, 174, 48), F.petrol[1]), flach(kreis(...T, 174, 48, 20, 110), F.petrol[2], 0, 'opacity=".55"'));
    for (const b of TUERME) s.push(flach(stern(b.x, b.y, 62, 43, 14, 0.1), F.creme[1]), flach(kreis(b.x, b.y, 41), F.rot[1]));
    /* obere Gassen und Seitenbahnen */
    s.push(flach([[159, 88], [301, 88], [301, 152], [159, 152]], F.nacht[1])); for (const x of [185, 230, 275]) s.push(flach([[x - 17, 90], [x + 17, 90], [x + 17, 150], [x - 17, 150]], F.ahorn[0]));
    for (const x of [31, 429]) s.push(flach([[x - 13, 486], [x + 13, 486], [x + 13, 590], [x - 13, 590]], F.rot[1]));
    for (const x of [70, 390]) s.push(flach([[x - 13, 480], [x + 13, 480], [x + 13, 560], [x - 13, 560]], F.petrol[1]));
    s.push(flach([[452, 214], [488, 214], [488, LANG + 30], [452, LANG + 30]], F.nacht[1])); for (let i = 0; i < 7; i++) s.push(flach([[458, 600 - i * 34], [482 - i % 2 * 9, 600 - i * 34], [482 - i % 2 * 9, 595 - i * 34], [458, 595 - i * 34]], F.senf[1]));
    /* Lampen im Holz */
    ORTE.wort.forEach(([x, y], i) => { const [a, b, g] = p(x, y); s.push(flach(kreis(x, y, 22), F.nacht[2]), `<g class="lampe" data-l="w${i}">${flach(kreis(x, y, 18.5), 'currentColor')}${flach(kreis(x - 4, y - 5, 11), '#fff', 0, 'class="glanz"')}<text transform="translate(${a.toFixed(1)} ${(b + (schmal ? 5.6 : 6.6) * g / L.S).toFixed(1)})" font-size="${schmal ? 16 : 19}">${WORT[i]}</text></g>`); });
    for (const [n, x] of [['l', 31], ['r', 429]]) s.push(`<g class="lampe" data-l="r${n}">${flach([[x, 598], [x + 12, 624], [x + 5, 624], [x + 5, 648], [x - 5, 648], [x - 5, 624], [x - 12, 624]], 'currentColor')}</g>`);
    [[185, 1], [230, 2], [275, 3]].forEach(([x, i]) => s.push(`<g class="lampe" data-l="w${i}">${flach(kreis(x, 170, 8.5, 18), 'currentColor')}</g>`));
    for (const [x, i] of [[86, 0], [374, 4]]) { const m = i ? -1 : 1; s.push(`<g class="lampe" data-l="w${i}">${flach([[x + 20 * m, 446], [x - 12 * m, 432], [x - 2 * m, 424], [x - 22 * m, 414], [x - 26 * m, 436], [x - 17 * m, 434], [x + 14 * m, 450]], 'currentColor')}</g>`); }
    /* Drähte, Loch, Schattenwurf der Aufbauten */
    for (const d of DRAEHTE) s.push(flach([[d.x - 2.4, d.y - 14], [d.x + 2.4, d.y - 14], [d.x + 2.4, d.y + 14], [d.x - 2.4, d.y + 14]], F.nacht[2]), flach([[d.x - 1.4, d.y - 12], [d.x + 1, d.y - 12], [d.x + 1, d.y + 11], [d.x - 1.4, d.y + 11]], F.chrom[0]));
    s.push(flach(kreis(LOCH.x, LOCH.y, 24), F.senf[1]), flach(kreis(LOCH.x, LOCH.y, 18.5), F.chrom[1]), flach(kreis(LOCH.x + 1, LOCH.y + 1.4, 16.5), F.nacht[3]), flach(kreis(LOCH.x + 2, LOCH.y + 5, 11), '#000'));
    s.push(flach([[14, 14], [488, 14], [488, 26], [14, 26]], 'rgba(20,8,30,.2)'), flach([[14, 150], [22, 150], [22, LANG], [14, LANG]], 'rgba(20,8,30,.16)'), '</g>');
    return s.join('');
  }
  const ORTE = { wort: [[134, 428], [180, 410], [230, 404], [280, 410], [326, 428]] };

  /* Alles, was aus dem Holz ragt, nach Tiefe sortiert: Die Kugel läuft davor und dahinter. */
  function aufbauten(L, z) {
    const { p, auf, flach, koerper, schatten, pfosten, schmal } = z, t = [], m2 = 2 * MITTE, spi = (q, s) => s ? spiegeln(q) : q;
    /* Bogen oben: Innenwand */
    const oben = RAND.slice(1, -1); t.push([-1, flaeche(umriss([...auf(oben, 16), ...auf(oben, 0).reverse()]), F.ahorn[2])]);
    t.push([125, schatten(kapsel(...PRELLER[0], ...PRELLER[1], 5)) + koerper(kapsel(...PRELLER[0], ...PRELLER[1], 5), 5, 13, F.rot) + pfosten(...PRELLER[1], 4) + pfosten(...PRELLER[0], 4)]);
    for (const x of STEGE) t.push([STEG[1], schatten(kapsel(x, STEG[0], x, STEG[1], 3.5), 5) + koerper(kapsel(x, STEG[0], x, STEG[1], 4.5), 0, 12, F.creme)]);
    TUERME.forEach((b, i) => {
      const f = [F.rot, F.senf, F.creme][i], [cx, cy, g] = p(b.x, b.y, 38), hut = kreis(b.x, b.y, 30);
      t.push([b.y, schatten(kreis(b.x, b.y, 31), 12) + koerper(kreis(b.x, b.y, 31), 0, 3, F.creme) + koerper(kreis(b.x, b.y, 21), 3, 30, F.creme) +
        `<g class="ring" data-i="${i}">${flaeche(umriss(auf(kreis(b.x, b.y, 28), 22)) + umriss(auf(kreis(b.x, b.y, 22), 22).reverse()), F.chrom[2], 'fill-rule="evenodd"')}${flaeche(umriss(auf(kreis(b.x, b.y, 28), 23.6)) + umriss(auf(kreis(b.x, b.y, 23.5), 23.6).reverse()), F.chrom[0], 'fill-rule="evenodd"')}</g>` +
        `<g class="hut" data-i="${i}">${koerper(hut, 31, 37, f)}${flach(stern(b.x, b.y, 24, 15, 9, 0.2 + i), i === 2 ? F.petrol[1] : F.creme[0], 37)}${flach(kreis(b.x, b.y, 12.5, 20), F.nacht[1], 37)}<path class="licht" d="${umriss(auf(kreis(b.x, b.y, 30), 37))}" fill="#fff6cf"/><text x="${cx.toFixed(1)}" y="${(cy + 4.2 * g / L.S * (schmal ? 0.9 : 1)).toFixed(1)}" font-size="${schmal ? 0 : 12}" fill="#fff8e6">10</text></g>`]);
    });
    /* Ziele K und H: Blechscheiben vor den Seitenwänden */
    for (const s of [0, 1]) {
      const [a, b] = spi(ZIEL, s), dach = spi(ZIELDACH, s), wandx = s ? 446 : 14, i = s ? 4 : 0, block = [a, b, dach[1], [wandx, a[1]]], [cx, cy] = [(p(...a, 17)[0] + p(...b, 17)[0]) / 2, (p(...a, 17)[1] + p(...b, 17)[1]) / 2];
      t.push([a[1], koerper(block, 0, 26, F.petrol) + `<g class="ziel" data-i="${i}">${flaeche(umriss([p(...a, 4), p(...b, 4), p(...b, 34), p(...a, 34)]), F.chrom[2])}${flaeche(umriss(weg([p(...a, 5), p(...b, 5), p(...b, 34), p(...a, 34)], s ? 1.4 : -1.4, 1.6)), F.senf[1])}<text x="${(cx + (s ? 1 : -1)).toFixed(1)}" y="${(cy + (schmal ? 2.2 : 3.4)).toFixed(1)}" font-size="${schmal ? 12 : 17}" fill="${F.nacht[2]}">${WORT[i]}</text></g>`]);
    }
    /* Schleudern: Gummi um drei Pfosten, darüber eine bedruckte Platte */
    for (const s of [0, 1]) {
      const q = spi(SCHLEUDER, s), [A, B, C] = q, n = s ? 'r' : 'l', c = [(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3], innen = q.map(([x, y]) => [misch(x, c[0], 0.42), misch(y, c[1], 0.42)]);
      t.push([C[1], flach(weg(q, 9, 8), 'rgba(20,8,30,.24)') + `<path class="gummi" data-n="${n}" fill="none" stroke="${F.rot[2]}" stroke-width="${(8 * L.S).toFixed(1)}" stroke-linejoin="round"/><path class="gummi" data-n="${n}" fill="none" stroke="${F.rot[1]}" stroke-width="${(5 * L.S).toFixed(1)}" stroke-linejoin="round"/>` + q.map(a => koerper(kreis(...a, 4, 12), 13, 21, F.creme)).join('') + koerper(huelle(q.flatMap(a => kreis(...a, 6, 12))), 21, 23.5, F.senf) + flach(innen, F.nacht[1], 23.5) + q.map(a => flach(kreis(...a, 2.4, 10), F.chrom[2], 24)).join('')]);
    }
    for (const s of [0, 1]) { const f = spi(FUEHRUNG, s); t.push([627, schatten(kapsel(...f[0], ...f[1], 3), 5) + schatten(kapsel(...f[1], ...f[2], 3), 5) + koerper(kapsel(...f[1], ...f[2], 3.4), 2, 13, F.chrom) + koerper(kapsel(...f[0], ...f[1], 3.4), 2, 13, F.chrom) + pfosten(f[0][0], f[0][1], 3.4)]); }
    t.push([0, koerper([[446, 212], [452, 212], [452, LANG + 26], [446, LANG + 26]], 0, 16, F.ahorn)]);
    t.push([206, `<g class="tor"></g>`]);
    t.push([STIFT.y, `<g class="stift"></g>`]);
    t.push([BAHN.y + 14, `<g class="stange"></g>`]);
    for (const n of ['l', 'r']) t.push([690, `<g class="finger" data-n="${n}"><path fill="${F.rot[2]}"/><path fill="${F.rot[1]}"/><path fill="${F.creme[0]}"/><path fill="${F.creme[1]}"/><path fill="${F.chrom[2]}"/></g>`]);
    return t.sort((a, b) => a[0] - b[0]).map(([y, svg]) => `<g data-y="${Math.round(y)}">${svg}</g>`).join('');
  }

  /* Blende mit den Spielkarten: Darunter verschwindet die Kugel. */
  function blende(L, z) {
    const { p, flach, schmal } = z, q = [[14, 692], [168, 706], [196, 722], [264, 722], [292, 706], [446, 692], [446, LANG + 30], [14, LANG + 30]], [lx] = p(24, 762, 16);
    const karte = (x0, x1, t) => flach([[x0, 705], [x1, 707], [x1, 762], [x0, 762]], F.creme[2], 16) + flach([[x0, 705], [x1 - 2, 707], [x1 - 2, 760], [x0, 760]], F.creme[0], 16.6) + (schmal ? [714, 729, 744].map(y => flach([[x0 + 9, y], [x1 - 14, y], [x1 - 14, y + 4], [x0 + 9, y + 4]], F.creme[2], 17)).join('') : t);
    const text = (x, a) => a.map((s, i) => `<text x="${x}" y="${479.6 + i * 13}" font-size="12" fill="#1d1138" class="karte">${s}</text>`).join('');
    return flach(weg(q.slice(0, 6), 3, -7).concat([[446, 720], [14, 720]]), 'rgba(20,8,30,.26)') + flach(q, F.petrol[2], 12) + flach(q, F.petrol[0], 16) + flach(weg(q, 0, 3), F.petrol[1], 16) + karte(22, 164, text((lx + 7).toFixed(1), ['Finger: Pfeil ← →', 'Abzug: Pfeil ↓ halten'])) + karte(296, 438, text((p(296, 742, 16)[0] + 8).toFixed(1), ['K R A C H beleuchten', 'gibt ein Freispiel']));
  }

  /* Kopfteil: Trichter links, Ohr rechts, dazwischen das Zählwerk */
  const WALZE = { breit: { x: 229, y: 60, b: 38, l: 4, h: 43, f: 34 }, schmal: { x: 92, y: 43, b: 26, l: 2.5, h: 31, f: 24 } };
  function kopf(L) {
    const s = L === SCHMAL, G = X + '-', f = (d, c, m) => flaeche(d, c, m), o = [], W = WALZE[L.name];
    const T = s ? { oben: 'M12 3H312L318 10H6Z', kasten: 'M6 10H318L311 105H13Z', schein: 'M6 10H318L317.6 12.4H8.6L15.6 105H13Z', kante: 'M311 10H318L311 105H304Z', glas: 'M14 17H310L304 98H20Z' } : { oben: 'M42 3H622L632 12H32Z', kasten: 'M32 12H632L616 142H48Z', schein: 'M32 12H632L631.6 14.6H34.8L51 142H48Z', kante: 'M620 12H632L616 142H604Z', glas: 'M46 22H618L605 132H59Z' };
    o.push(f(T.oben, F.creme[0]), f(T.kasten, F.creme[1]), f(T.kante, F.creme[2]), f(T.schein, F.creme[0]), `<clipPath id="${G}glas"><path d="${T.glas}"/></clipPath><g clip-path="url(#${G}glas)">`, f(T.glas, F.nacht[2]));
    const [cx, cy] = s ? [30, 60] : [118, 80], radien = s ? [330, 270, 214, 164, 120, 82, 50] : [560, 470, 388, 314, 248, 190, 140, 98, 62];
    radien.forEach((r, i) => o.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${[F.petrol[2], F.petrol[1]][i % 2]}"/>`)); if (!s) o.push(`<circle cx="${cx}" cy="${cy}" r="60" fill="${F.rot[1]}"/>`);
    if (!s) {                                                                // Schalltrichter und Ohr
      o.push(f('M52 96C74 92 88 78 104 50L118 122C96 112 78 108 54 112Z', F.senf[2]), f('M52 96C74 92 88 78 104 50L111 86C92 98 74 102 53 104Z', F.senf[1]), `<ellipse cx="112" cy="86" rx="16" ry="38" transform="rotate(-11 112 86)" fill="${F.senf[0]}"/><ellipse cx="113.5" cy="86.5" rx="13" ry="34" transform="rotate(-11 113 86)" fill="${F.senf[3]}"/><ellipse cx="116" cy="88" rx="7" ry="21" transform="rotate(-11 116 88)" fill="${F.nacht[3]}"/>`);
      o.push(f('M545 66C545 40 588 34 594 64C598 86 580 90 577 106C574 122 550 124 549 106C548 96 545 84 545 66Z', F.rot[2]), f('M548 66C548 44 584 40 588 64C591 84 575 88 571 104C568 117 553 118 552 104C551 94 548 84 548 66Z', '#f4bd98'), f('M555 68C556 52 578 50 580 66C581 78 570 80 566 92L560 90C562 78 572 76 571 67C570 60 562 61 561 70L564 80L557 82Z', '#b9694c'));
    }
    const titel = (x, y, c) => `<text x="${x}" y="${y}" font-size="${s ? 19 : 32}" class="titel" fill="${c}">GROSSER KRACH</text>`; o.push(titel(s ? 163.4 : 334, s ? 37.5 : 52.4, F.nacht[3]), titel(s ? 162 : 332, s ? 36 : 50, F.senf[0]));
    const B = 5 * W.b + 4 * W.l; o.push(`<rect x="${W.x - 6}" y="${W.y - 5}" width="${B + 12}" height="${W.h + 10}" rx="4" fill="${F.chrom[2]}"/><rect x="${W.x - 6}" y="${W.y - 5}" width="${B + 11}" height="${W.h + 9}" rx="4" fill="${F.chrom[1]}"/><rect x="${W.x - 3.5}" y="${W.y - 2.5}" width="${B + 7}" height="${W.h + 5}" rx="2" fill="${F.nacht[3]}"/>`);
    for (let i = 0; i < 5; i++) { const x = W.x + i * (W.b + W.l); o.push(`<svg x="${x}" y="${W.y}" width="${W.b}" height="${W.h}" viewBox="0 0 ${W.b} ${W.h}"><rect width="${W.b}" height="${W.h}" fill="${F.creme[0]}"/><g class="${i < 4 ? 'walze' : 'null'}" data-i="${3 - i}">${[0, 1].map(j => `<text x="${W.b / 2}" y="${(W.h / 2 + W.f * 0.35 - j * W.h).toFixed(1)}" font-size="${W.f}" fill="#1d1138">0</text>`).join('')}</g><rect width="${W.b}" height="${W.h * 0.13}" fill="#1d1138" opacity=".34"/><rect y="${W.h * 0.84}" width="${W.b}" height="${W.h * 0.16}" fill="#1d1138" opacity=".42"/></svg>`); }
    const fenster = (x, y, b, h, cl, wort, ty) => `<rect x="${x}" y="${y}" width="${b}" height="${h}" rx="3" fill="${F.nacht[3]}"/><rect x="${x + 2}" y="${y + 2}" width="${b - 4}" height="${h - 4}" rx="2" fill="${F.creme[0]}"/><text class="${cl}" x="${x + b / 2}" y="${y + h / 2 + (s ? 6 : 8)}" font-size="${s ? 17 : 23}" fill="#1d1138">0</text><text class="wort ${cl}-wort" x="${x + b / 2}" y="${ty}" font-size="${s ? 11.5 : 12.5}" fill="${F.creme[0]}">${wort}</text>`;
    o.push(s ? fenster(29, 42, 40, 26, 'kugelzahl', 'Kugel', 84) : fenster(161, 62, 38, 32, 'kugelzahl', 'Kugel', 111), s ? fenster(255, 42, 40, 26, 'freizahl', 'Frei', 84) : fenster(467, 62, 38, 32, 'freizahl', 'Freispiele', 111));
    const lampe = (x, y, b, h, n, w) => `<g class="lampe schild" data-l="${n}"><rect x="${x}" y="${y}" width="${b}" height="${h}" rx="2.5" fill="currentColor"/><text x="${x + b / 2}" y="${y + h / 2 + 4.2}" font-size="${s ? 11.5 : 12}">${w}</text></g>`;
    o.push(s ? lampe(92, 80, 76, 15, 'aus', 'Spiel aus') + lampe(174, 80, 58, 15, 'tilt', 'TILT') : lampe(238, 111, 90, 17, 'aus', 'Spiel aus') + lampe(336, 111, 90, 17, 'tilt', 'TILT'));
    o.push(s ? '' : f('M60 22H150L96 132H40Z', '#fff', 'opacity=".07"') + f('M168 22H190L136 132H114Z', '#fff', 'opacity=".07"'), '</g>');
    return o.join('');
  }

  const SCHLUESSEL = (x, y, g) => `<g transform="translate(${x} ${y}) scale(${g})"><circle r="9" fill="${F.chrom[3]}"/><circle cx="-.7" cy="-.9" r="7.6" fill="${F.chrom[1]}"/><path d="M-1.4-4H1.4V4H-1.4Z" fill="${F.nacht[3]}"/><path d="M-1.6 1H1.6V11H-1.6Z" fill="${F.senf[2]}"/><path d="M0 9C7 9 9 13 9 17S5 25 0 25S-9 21-9 17S-7 9 0 9ZM0 14A3 3 0 1 0 .1 14Z" fill-rule="evenodd" fill="${F.senf[2]}"/><path d="M0 9C6 9 7.6 13 7.6 16.6S4 23.6-.6 23.6S-9 21-9 17S-7 9 0 9ZM-.4 13.4A3.6 3.6 0 1 0-.3 13.4Z" fill-rule="evenodd" fill="${F.senf[1]}"/></g>`;
  function front(L, z) {
    const s = L === SCHMAL, o = [], f = flaeche, C = F.creme, M = F.chrom;
    if (!s) {
      o.push(f('M94 566H108L104 588H95Z', M[3]), f('M556 566H570L569 588H560Z', M[3]));
      o.push(f('M42 596L74 592H112L98 600H44ZM584 596L606 592H652L664 600H590Z', 'rgba(0,0,0,.3)'));
      o.push(f('M56 510H608V570H56Z', C[1]), `<clipPath id="${X}-front"><path d="M56 510H608V570H56Z"/></clipPath><g clip-path="url(#${X}-front)">`);
      const wl = (y, a, h) => { let d = `M40 ${y}`; for (let i = 0; i < 40; i++) d += `L${48 + i * 15} ${y + (i % 2 ? -a : a) * (0.35 + 0.65 * Math.abs(Math.sin(i * 0.55)))}`; for (let i = 39; i >= 0; i--) d += `L${48 + i * 15} ${y + h + (i % 2 ? -a : a) * (0.35 + 0.65 * Math.abs(Math.sin(i * 0.55)))}`; return d + 'Z'; };
      o.push(f(wl(534, 15, 60), F.petrol[1]), f(wl(530, 15, 11), F.rot[1]), f(wl(545, 15, 5), F.senf[1]), f('M596 510H608V570H596Z', 'rgba(60,30,10,.28)'), f('M56 516H59V570H56Z', C[0]), f('M56 565H608V570H56Z', 'rgba(40,16,20,.35)'), '</g>');
      for (const m of [0, 1]) { const x = v => m ? 664 - v : v; o.push(f(`M${x(46)} 514H${x(66)}L${x(58)} 598H${x(44)}Z`, M[2]), f(m ? `M${x(66)} 514H${x(63)}L${x(55.4)} 598H${x(58)}Z` : 'M46 514H49L46.6 598H44Z', M[0]), f(m ? `M${x(46)} 514H${x(52)}L${x(49)} 598H${x(44)}Z` : 'M66 514H60L53 598H58Z', M[3]), `<path d="M${x(40)} 596H${x(64)}V600H${x(40)}Z" fill="${F.nacht[3]}"/>`, ...[528, 552].map(y => `<circle cx="${x(54)}" cy="${y}" r="3.4" fill="${M[3]}"/><circle cx="${x(54) - 0.6}" cy="${y - 0.7}" r="2.6" fill="${M[1]}"/>`)); }
      o.push(f('M52 500H612V516H52Z', M[2]), f('M52 500H612V503H52Z', M[0]), f('M52 503H612V510H52Z', M[1]));
      o.push(`<path d="M264 519H400V567H264Z" fill="${M[3]}"/><path d="M264 519H400V521.5H266.5V567H264Z" fill="${M[1]}"/><path d="M270 525H342V562H270Z" fill="${F.nacht[3]}"/><path d="M272 527H340V560H272Z" fill="${M[2]}"/><path d="M272 527H340V529H274V560H272Z" fill="${M[1]}"/><rect x="279" y="534" width="4" height="19" rx="2" fill="${F.nacht[3]}"/><text x="314" y="541.5" font-size="12" fill="${F.nacht[3]}">1 Spiel</text><text x="314" y="554.5" font-size="12" fill="${F.nacht[3]}">20 Pf</text>`);
    } else {
      o.push(f('M4 398H320V480H4Z', C[1]), f('M4 398H7V480H4Z', C[0]), f('M313 398H320V480H313Z', C[2]), f('M4 470L40 452L76 470L112 452L148 470L184 452L220 470L256 452L292 470L320 456V480H4Z', F.petrol[1]), f('M4 478H320V480H4Z', 'rgba(40,16,20,.4)'));
      o.push(f('M0 395H324V406H0Z', M[2]), f('M0 395H324V397H0Z', M[0]), f('M0 397H324V402H0Z', M[1]), `<path d="M111 412H159V474H111Z" fill="${M[3]}"/><path d="M111 412H159V414H113V474H111Z" fill="${M[1]}"/><path d="M118 420H124V438H118Z" fill="${F.nacht[3]}"/><path d="M126 420H152V438H126Z" fill="${M[2]}"/>`);
    }
    return o.join('');
  }
  const DAUMEN = (x, n) => { const m = n === 'l' ? 1 : -1, c = x + 50; return `<g class="taste" data-n="${n}" role="button" tabindex="0" aria-label="${n === 'l' ? 'Linker' : 'Rechter'} Flipperfinger"><rect x="${x}" y="411" width="100" height="64" rx="9" fill="${F.nacht[2]}"/><g class="kappe"><rect x="${x + 3}" y="412" width="94" height="58" rx="7" fill="${F.rot[2]}"/><rect x="${x + 3}" y="412" width="94" height="53" rx="7" fill="${F.rot[0]}"/><rect x="${x + 4.6}" y="414" width="92.4" height="51" rx="6" fill="${F.rot[1]}"/><g transform="translate(${c} 440) scale(${m} 1)"><path d="M-22-9A9 9 0 0 0-26 8L20 13A5 5 0 0 0 21 4Z" transform="rotate(-22)" fill="${F.creme[0]}"/><circle cx="-23" cy="7.6" r="3.4" fill="${F.rot[2]}"/></g></g><rect class="fokus" x="${x - 1}" y="409" width="102" height="68" rx="10"/></g>`; };

  /* ---------- Unter dem Spielfeld: der Kasten mit Relais, Steuermotor, Glockenspiel, Tilt-Pendel und Klopfer ---------- */
  const KUPFER = ['#f0a469', '#c56f38', '#8f4a22'], RELAIS = 8, PLATZ = { motor: [128, 372], pendel: [84, 650], trafo: [236, 654], klopfer: [404, 650] }, STAEBE = [[428, 152], [350, 172], [272, 192]];   // 10, 100, 1000
  function kasten(L, z) {
    const { p, flach, koerper, schatten, auf, schmal } = z, o = [], fs = schmal ? 11.5 : 12.5, U = LANG + 30;
    const tag = (x, y, t) => { const [a, b] = p(x, y), w = t.length * fs * 0.56 + 10; return `<rect x="${(a - w / 2).toFixed(1)}" y="${(b - fs * 0.62).toFixed(1)}" width="${w.toFixed(1)}" height="${(fs * 1.32).toFixed(1)}" rx="2" fill="${F.creme[0]}"/><text x="${a.toFixed(1)}" y="${(b + fs * 0.4).toFixed(1)}" font-size="${fs}" fill="${F.nacht[2]}">${t}</text>`; };
    const teil = (t, name, svg, [x, y, b, h]) => `<g class="teil" data-t="${t}" role="button" tabindex="0" aria-label="${name}"><rect x="${x}" y="${y}" width="${b}" height="${h}" fill="transparent"/>${svg}<rect class="fokus" x="${x}" y="${y}" width="${b}" height="${h}" rx="6"/></g>`;
    const kasten_ = (x0, y0, x1, y1, hz) => { const a = p(x0, y0, hz), b = p(x1, y1); return [Math.round(a[0]), Math.round(a[1]), Math.round(b[0] - a[0]), Math.round(b[1] - a[1])]; };
    o.push(flach([[-L.rand, 0], [500 + L.rand, 0], [500 + L.rand, U], [-L.rand, U]], F.chrom[2], 18), flach([[-L.rand, 0], [-L.rand + 6, 0], [-L.rand + 6, U], [-L.rand, U]], F.chrom[0], 18), flach([[-10, 2], [510, 2], [510, U], [-10, U]], F.ahorn[1], 17), flach([[2, 2], [498, 2], [498, U], [2, U]], F.ahorn[3], 17), flach([[10, 4], [490, 4], [490, U], [10, U]], F.ahorn[2]), flach([[10, 4], [490, 4], [490, 60], [10, 60]], 'rgba(20,8,30,.3)'), flach([[10, 60], [26, 60], [26, U], [10, U]], 'rgba(20,8,30,.22)'));
    /* Kabelbaum */
    const draht = (pts, f, v) => `<path d="${pts.map((q, i) => { const [a, b] = p(q[0] + v, q[1] + v, 3); return i ? `Q${xy(p(q[2] + v, q[3] + v, 3))} ${a.toFixed(1)} ${b.toFixed(1)}` : `M${a.toFixed(1)} ${b.toFixed(1)}`; }).join('')}" fill="none" stroke="${f}" stroke-width="${2.4 * L.S + 0.4}" stroke-linecap="round"/>`;
    [F.rot[1], F.senf[1], F.petrol[0], F.creme[1], F.nacht[0]].forEach((f, i) => { const v = i * 4.5; o.push(draht([[212, 190], [212, 480, 204, 330], [236, 600, 214, 560]], f, v), draht([[212, 470], [90, 566, 206, 548]], f, v), draht([[226, 500], [398, 580, 236, 566]], f, v), draht([[212, 250], [170, 330, 206, 300]], f, v)); });
    /* Relaisbank: Spule, Anker, Kontaktfedern */
    let r = koerper([[34, 176], [466, 176], [466, 206], [34, 206]], 0, 5, F.chrom);
    for (let i = 0; i < RELAIS; i++) { const [a, b, g] = p(62 + i * 54, 194, 4); r += `<g transform="translate(${a.toFixed(1)} ${b.toFixed(1)}) scale(${g.toFixed(3)})"><path d="M-19 0H19V-4H-19Z" fill="${F.chrom[3]}"/><path d="M-14-4V-38H8V-4Z" fill="${KUPFER[2]}"/><path d="M-14-4V-38H4V-4Z" fill="${KUPFER[1]}"/><path d="M-14-4V-38H-10V-4Z" fill="${KUPFER[0]}"/><path d="M-14-16H8V-28H-14Z" fill="${[F.creme[0], F.senf[0], F.creme[0], F.rot[0]][i % 4]}"/><path d="M12 0V-40H14.4V0ZM16.6 0V-36H18.6V0Z" fill="${F.senf[1]}"/><g class="anker" data-i="${i}"><path d="M-18-40L16-46V-42L-18-36Z" fill="${F.chrom[2]}"/><path d="M-18-42L16-48V-45L-18-39Z" fill="${F.chrom[0]}"/></g></g>`; }
    o.push(teil('relais', 'Relaisbank: darüberstreichen', r + tag(250, 236, 'Relais'), kasten_(30, 226, 470, 250, 66)));
    /* Steuermotor */
    const [mx, my] = PLATZ.motor; let m = schatten(kreis(mx, my, 74), 16) + koerper(kreis(mx, my, 40), 0, 26, F.nacht) + koerper(kreis(mx, my, 76, 40), 26, 32, F.creme) + flach(kreis(mx, my, 56, 36), F.creme[2], 32.5) + flach(kreis(mx, my, 53, 36), F.creme[1], 33) + `<g class="stifte"></g>` + koerper(kreis(mx, my, 13, 18), 32, 44, F.senf);
    m += koerper([[196, 356], [214, 356], [214, 392], [196, 392]], 0, 34, F.nacht) + `<g class="nocken">${[0, 7, 14].map(d => flaeche(umriss([p(186, 366 + d, 38), p(214, 366 + d, 38), p(214, 366 + d, 41), p(186, 366 + d, 41)]), F.senf[0])).join('')}</g>`;
    o.push(teil('motor', 'Steuermotor: eine Dritteldrehung, fünf Schritte', m + tag(mx, 478, 'Steuermotor'), kasten_(40, 494, 218, 496, 262)));
    /* Glockenspiel: Aluminiumstäbe auf dem Resonanzkasten */
    o.push(schatten([[236, 300], [466, 300], [466, 508], [236, 508]], 12), koerper([[236, 300], [466, 300], [466, 508], [236, 508]], 0, 22, F.ahorn));
    STAEBE.forEach(([x, l], i) => { const y1 = 496, y0 = y1 - l, q = [[x - 29, y0], [x + 29, y0], [x + 29, y1], [x - 29, y1]], n = 0.224 * l, [tx, ty, g] = p(x, y1 - l * 0.4, 34); o.push(teil('stab' + i, `Klangstab für ${10 ** (i + 1)} Punkte`, flach([[x - 22, y0 + 14], [x + 22, y0 + 14], [x + 22, y1 - 12], [x - 22, y1 - 12]], F.nacht[2], 22.5) + `<g class="stab" data-i="${i}">${koerper(q, 30, 34, F.chrom)}${[y0 + n, y1 - n].map(y => flach(kreis(x, y, 6.5, 14), F.nacht[2], 34.5) + flach(kreis(x, y, 2.6, 10), F.chrom[2], 35)).join('')}<text x="${tx.toFixed(1)}" y="${(ty + 5).toFixed(1)}" font-size="${schmal ? 14 : 17}" fill="${F.nacht[2]}">${10 ** (i + 1)}</text></g>`, kasten_(x - 37, y0 + 30, x + 37, y1 + 14, 60))); });
    o.push(tag(350, 532, 'Glockenspiel'));
    /* Trafo */
    const [ax, ay] = PLATZ.trafo; o.push(schatten([[ax - 44, ay - 30], [ax + 44, ay - 30], [ax + 44, ay + 24], [ax - 44, ay + 24]], 12), koerper([[ax - 44, ay - 30], [ax + 44, ay - 30], [ax + 44, ay + 24], [ax - 44, ay + 24]], 0, 34, F.nacht), koerper([[ax - 24, ay - 38], [ax + 24, ay - 38], [ax + 24, ay + 32], [ax - 24, ay + 32]], 0, 40, [KUPFER[0], KUPFER[1], KUPFER[2]]));
    /* Tilt-Pendel: Kegel in einem Blechring */
    const [px, py] = PLATZ.pendel, [ra, rb, rg] = p(px, py, 34), pd = schatten(kreis(px, py, 26), 10) + koerper([[px - 40, py - 34], [px - 30, py - 34], [px - 30, py - 20], [px - 40, py - 20]], 0, 96, F.chrom) + flaeche(umriss([p(px - 40, py - 28, 96), p(px + 6, py - 4, 96), p(px + 6, py - 4, 91), p(px - 40, py - 28, 91)]), F.chrom[2]) + `<g class="pendel" data-x="${p(px, py, 93)[0].toFixed(1)}" data-y="${p(px, py, 93)[1].toFixed(1)}"></g>` + flaeche(umriss(auf(kreis(px, py, 25), 30)) + umriss(auf(kreis(px, py, 20), 30).reverse()), F.chrom[3], 'fill-rule="evenodd"') + flaeche(umriss(auf(kreis(px, py, 25), 34)) + umriss(auf(kreis(px, py, 20.5), 34).reverse()), F.chrom[0], 'fill-rule="evenodd"');
    o.push(teil('pendel', 'Tilt-Pendel anstoßen', pd + tag(px + 14, py + 56, 'Tilt-Pendel'), kasten_(28, 716, 160, 718, 162)));
    /* Klopfer: Spule quer, Stößel gegen das Blech an der Kastenwand */
    const [bx, by] = PLATZ.klopfer; let c = schatten([[bx - 50, by - 16], [bx + 60, by - 16], [bx + 60, by + 20], [bx - 50, by + 20]], 10) + koerper([[bx + 58, by - 30], [bx + 70, by - 30], [bx + 70, by + 30], [bx + 58, by + 30]], 0, 70, F.chrom) + `<g class="stoessel">${flaeche(umriss([p(bx, by, 40), p(bx + 40, by, 40), p(bx + 40, by, 30), p(bx, by, 30)]), F.chrom[1])}${flaeche(umriss([p(bx, by, 40), p(bx + 40, by, 40), p(bx + 40, by, 37), p(bx, by, 37)]), F.chrom[0])}</g>` + koerper([[bx - 48, by - 20], [bx - 42, by - 20], [bx - 42, by + 20], [bx - 48, by + 20]], 0, 58, F.nacht) + koerper([[bx - 42, by - 14], [bx + 12, by - 14], [bx + 12, by + 14], [bx - 42, by + 14]], 14, 52, KUPFER) + koerper([[bx + 12, by - 20], [bx + 18, by - 20], [bx + 18, by + 20], [bx + 12, by + 20]], 0, 58, F.nacht);
    o.push(teil('klopfer', 'Klopfer', c + tag(bx + 2, by + 56, 'Klopfer'), kasten_(342, 716, 486, 718, 130)));
    return o.join('');
  }

  /* ---------- Vorführung: Diese Kugel läuft in jedem Browser gleich. Gesucht unter vielen, damit sie alles zeigt. ---------- */
  const DEMO = { saat: 4250, zug: 0.872, bis: 6, wort: [0, 1, 1, 1, 1] };

  function aufbau(buehne, k) {
    const ruhig = matchMedia('(prefers-reduced-motion:reduce)');
    buehne.innerHTML = `<div class="szene"></div><p class="ansage" role="status"></p>`;
    const szene = buehne.firstElementChild, ansage = buehne.lastElementChild;
    let L, z, p, svg, T = {};

    /* Zustand */
    let s = neuesFeld(1 + Math.floor(Math.random() * 1e9)), rest = 0, uhr = 0, laeuft = false, demo = null, vorrat = 0;
    const spiel = { kugel: 1, frei: 0, punkte: 0, aus: false, tilt: false, nochmal: false, seit: 0, endzahl: null };
    let ziffern = [0, 0, 0, 0], frei = [0, 0, 0, 0], plan = [], schau = [], horcher = [], motorBis = 0;
    const walzen = [0, 1, 2, 3].map(() => ({ steht: 0, folgt: [], u: 0 }));
    const wackel = { x: 0, y: 0, vx: 0, vy: 0 }, pendel = { x: 0, y: 0, vx: 0, vy: 0 }, blitz = { t0: 0, t1: 0, t2: 0, l: 0, r: 0, z0: 0, z4: 0, tor: 0 };
    let zug = 0, zugVon = null, zugArt = '', federRest = 0, zahn = 0;
    const drauf = new Map();                                                 // Zeiger oder Taste -> Finger

    const sagen = t => { ansage.textContent = t; };
    const strom = () => !spiel.aus && !spiel.tilt;

    /* ----- Ablauf auf der Audio-Uhr: erst planen, dann kurz vorher auslösen, damit der Takt nicht von Bildern abhängt ----- */
    const dann = (t, fn) => { plan.push({ t, fn }); plan.sort((a, b) => a.t - b.t); wach(); };
    const zeige = (t, fn) => { schau.push({ t, fn }); };
    function planen() {
      const vor = k.jetzt + 0.036; while (plan.length && plan[0].t <= vor) { const e = plan.shift(); e.fn(Math.max(e.t, k.jetzt + 0.002)); }
      const h = k.hoerzeit; if (schau.length) { const jetzt = schau.filter(e => e.t <= h); schau = schau.filter(e => e.t > h); jetzt.forEach(e => e.fn()); }
    }

    /* ----- Zählwerk ----- */
    function stufe(i, t) {
      t = Math.max(t, frei[i]); frei[i] = t + 0.098;
      dann(t, t => {
        klang(k, 'relais', t - 0.01, 0.35); rolle(k, t); if (i < 3) { glocke(k, i, t + 0.013); zeige(t, () => { regung.stab[i] = 0.12; regung.anker[2 + i] = 0.07; }); }
        const neu = (ziffern[i] + 1) % 10; ziffern[i] = neu; zeige(t + 0.05, () => { walzen[i].folgt.push(neu); }); if (!neu && i < 3) stufe(i + 1, t + 0.055);
      });
    }
    function gang(t, impuls, danach) {                                       // ein Arbeitsgang des Steuermotors: fünf Impulse
      const t0 = Math.max(t, motorBis); motorBis = t0 + GANG;
      dann(t0, t => { motorlauf(k, t, GANG); zeige(t, () => { dreh.basis = (dreh.basis + 120) % 360; dreh.von = t; }); });
      for (let i = 0; i < 5; i++) dann(t0 + ERSTER + i * ABSTAND, t => { klang(k, 'nocken', t - 0.008, 0.7); zeige(t, () => { regung.nocken = 0.05; }); impuls(t, i); });
      dann(t0 + GANG, t => danach?.(t));
    }
    function punkte(stelle, anzahl, t) {
      spiel.punkte = (spiel.punkte + anzahl * 10 ** stelle) % 10000;
      if (anzahl === 1) stufe(stelle, t); else gang(t, t => stufe(stelle, t));
    }
    function nullen(t, danach) {
      gang(t, t => {
        const offen = ziffern.map((v, i) => v ? i : -1).filter(i => i >= 0); offen.forEach((i, j) => { ziffern[i] = (ziffern[i] + 1) % 10; const neu = ziffern[i]; if (j < 2) rolle(k, t + j * 0.006, 0.95); zeige(t + 0.05, () => walzen[i].folgt.push(neu)); });
      }, t => ziffern.some(Boolean) ? nullen(t, danach) : danach(t));
    }
    const walzenStellen = () => walzen.forEach((w, i) => { w.folgt = []; w.u = 0; w.steht = ziffern[i]; walzeZeichnen(i); });
    const ausPunkten = () => { ziffern = [0, 1, 2, 3].map(i => Math.floor(spiel.punkte / 10 ** i) % 10); };

    /* ----- Spielablauf ----- */
    function neuesSpiel() {
      if (spiel.frei) spiel.frei--; Object.assign(spiel, { kugel: 1, punkte: 0, aus: false, tilt: false, nochmal: false, endzahl: null }); s.wort = [0, 0, 0, 0, 0]; s.ort = s.ort === 'bahn' ? 'bahn' : 'weg';
      const t = k.jetzt + 0.01; for (let i = 0; i < 4; i++) klang(k, 'relais', t + i * 0.027, zufall(0.5, 0.9), zufall(0.9, 1.1)); stand(); sagen('Neues Spiel, Kugel 1');
      nullen(t + 0.12, t => { if (s.ort !== 'bahn') kugelRein(t + 0.05); });
    }
    function kugelRein(t) {
      dann(t, t => { klang(k, 'schleuder', t, 0.7, 0.9); klang(k, 'trog', t + 0.06, 0.45, 1.25); zeige(t + 0.36, () => { const wort = s.wort; s = neuesFeld(1 + Math.floor(Math.random() * 1e9)); s.wort = wort; spiel.tilt = false; s.strom = true; stand(); }); });
    }
    function kugelWeg(t) {
      klang(k, 'trog', t + 0.03, 0.9); for (const n of ['l', 'r']) s.finger[n].an && brummen(k, n, t, false);
      if (demo) return;
      const kurz = s.t - spiel.seit < 9 && !spiel.nochmal && !spiel.tilt;
      if (kurz) { spiel.nochmal = true; sagen('Die Kugel war nur kurz im Spiel. Du bekommst sie noch einmal.'); }
      else { spiel.nochmal = false; spiel.kugel++; }
      if (spiel.kugel > 5) { dann(t + 0.75, schluss); return; }
      gang(t + 0.7, () => {}, t => { if (!kurz) sagen('Kugel ' + spiel.kugel); stand(); kugelRein(t + 0.02); });
    }
    /* Am Ende zieht der Automat eine Endzahl. Stimmt sie mit den letzten beiden Ziffern überein, klopft er ein Freispiel. */
    function schluss(t) {
      spiel.kugel = 5; spiel.aus = true; s.strom = false; s.wort = [0, 0, 0, 0, 0]; spiel.endzahl = Math.floor(Math.random() * 10);
      for (let i = 0; i < 6; i++) klang(k, 'relais', t + i * 0.021, zufall(0.4, 0.8), zufall(0.88, 1.1)); klang(k, 'gummi', t + 0.05, 0.5);
      sagen(`Spiel aus. ${spiel.punkte * 10} Punkte.`); if (spiel.endzahl === spiel.punkte % 10) dann(t + 0.6, freispiel); stand();
    }
    function freispiel(t) { spiel.frei = Math.min(9, spiel.frei + 1); klang(k, 'klopfer', t); regung.stoessel = 0.1; sagen('Freispiel!'); zeige(t, () => { stand(); stoss(0, -1.6); }); }
    function tilt(t) {
      if (!strom()) return; spiel.tilt = true; s.strom = false; for (const n of ['l', 'r']) brummen(k, n, t, false);
      for (let i = 0; i < 7; i++) klang(k, 'relais', t + i * 0.019, zufall(0.5, 1), zufall(0.8, 1.05)); klang(k, 'fingerab', t + 0.03, 1, 0.8); sagen('Tilt! Die Kugel ist verloren.'); stand();
      if (s.ort === 'bahn') dann(t + 1.2, () => { spiel.tilt = false; s.strom = true; stand(); });
    }

    /* ----- Was die Physik meldet, wird hier zu Klang, Punkten und Licht ----- */
    let zp = 0;
    function melde(art, kraft, was) {
      const t = zp, w = klemme(kraft / 1300, 0, 1), laut = Math.pow(w, 0.8);
      if (art === 'fingerauf') klang(k, 'fingerauf', t, zufall(0.85, 1), zufall(0.96, 1.05));
      else if (art === 'fingerab') klang(k, 'fingerab', t, 0.75 * kraft, zufall(0.95, 1.06));
      else if (art === 'treffer') klang(k, 'treffer', t, 0.25 + laut);
      else if (art === 'prall') klang(k, was === 'blech' ? 'draht' : was, t, 0.06 + 1.1 * laut, zufall(0.93, 1.07) * (1 + 0.12 * w));
      else if (art === 'turm') { klang(k, 'turm', t, zufall(0.8, 1), zufall(0.96, 1.05)); blitz['t' + was] = 0.11; punkte(0, 1, t + 0.018); }
      else if (art === 'schleuder') { klang(k, 'schleuder', t, zufall(0.8, 1), zufall(0.96, 1.05)); blitz[was] = 0.1; punkte(0, 1, t + 0.02); }
      else if (art === 'ziel') { klang(k, 'ziel', t, 0.4 + laut, zufall(0.95, 1.05)); blitz['z' + was] = 0.12; if (strom()) s.wort[was] ? punkte(1, 1, t + 0.02) : punkte(1, 5, t + 0.03); }
      else if (art === 'draht') { klang(k, 'kontakt', t, 0.4 + 0.5 * laut, zufall(0.95, 1.06)); if (strom()) DRAEHTE[was].art === 'aussen' ? punkte(2, 1, t + 0.02) : punkte(1, 1, t + 0.02); }
      else if (art === 'drahtauf') klang(k, 'kontakt', t, 0.22, zufall(1.05, 1.2));
      else if (art === 'tor') { klang(k, 'draht', t, 0.35, 1.25); blitz.tor = 0.7; }
      else if (art === 'loch') { klang(k, 'loch', t, 0.5 + laut); if (strom()) punkte(1, 5, t + 0.06); }
      else if (art === 'auswurf' || art === 'kicker') klang(k, 'schleuder', t, 1, art === 'kicker' ? 0.84 : 0.92);
      else if (art === 'stiftab' || art === 'stiftauf') klang(k, 'fingerab', t, art === 'stiftauf' ? 1 : 0.7, 1.3);
      else if (art === 'krach') { dann(t + 0.03, freispiel); punkte(2, 5, t + 0.2); }
      else if (art === 'liegt') klang(k, 'draht', t, 0.2, 0.9);
      else if (art === 'ruck') klang(k, 'gehaeuse', t, 0.3);
      else if (art === 'weg') kugelWeg(t);
      if ('buchstabe krach kicker weg stiftab stiftauf auswurf'.includes(art)) stand();
    }

    /* ----- Bedienung ----- */
    function finger(n, an, wer) {
      if (an) { if (drauf.get(wer) === n) return; drauf.set(wer, n); } else if (!drauf.delete(wer)) return;
      const f = s.finger[n], soll = [...drauf.values()].includes(n); if (f.an === soll) return; stelleFinger(n, soll);
    }
    function stelleFinger(n, an) {
      const t = k.jetzt + 0.004; s.finger[n].an = an; svg.querySelectorAll(`.taste[data-n="${n}"]`).forEach(e => e.classList.toggle('an', an));
      if (s.strom) { klang(k, 'kontakt', t, 0.4); if (an) brummen(k, n, t + 0.02, true); } else if (an) klang(k, 'kontakt', t, 0.3); if (!an) brummen(k, n, t, false);
      wach();
    }
    const alleLos = () => { drauf.clear(); for (const n of ['l', 'r']) s.finger[n].an && stelleFinger(n, false); };
    function ziehen(v) {                                                    // Zug am Abzug, 0 bis 1: Die Feder knarzt mit jedem Gang
      const alt = Math.floor(zug * 13); zug = klemme(v, 0, 1); const neu = Math.floor(zug * 13); if (neu !== alt) klang(k, 'feder', k.jetzt + 0.004, 0.5 + 0.7 * zug, 0.8 + 0.5 * zug); wach();
    }
    function loslassen() {
      const v = zug; zug = 0; federRest = v; zugVon = null; zugArt = ''; if (v < 0.03) return; if (offen()) { klappen(false); return; } const t = k.jetzt + 0.006;
      klang(k, 'abzug', t, 0.25 + 0.75 * v, 0.9 + 0.15 * v);
      if (spiel.aus) { if (!plan.length) neuesSpiel(); } else if (s.ort === 'bahn') { schuss(s, v); spiel.seit = s.t; } wach();
    }
    /* Kurz angetippt zieht der Abzug von selbst bis knapp vor den Anschlag. */
    const tippzug = () => { zugArt = 'tipp'; zugVon = zufall(0.66, 0.95); wach(); };
    /* Nach einem Eingriff in die Vorführung steht der Abzug noch gezogen da. Greift die Hand woanders hin, geht er zurück. */
    const lockern = () => { if (zug && !zugArt && !zieh) { zug = 0; stangeZeichnen(); } };
    const stoss = (x, y) => { if (!ruhig.matches) { wackel.vx += x * 55; wackel.vy += y * 55; } };
    function ruetteln(x, y) {
      const t = k.jetzt + 0.006; klang(k, 'gehaeuse', t, zufall(0.75, 1), zufall(0.92, 1.08)); stoss(x, y); for (const [a, v] of [['vx', x], ['vy', y]]) pendel[a] += Math.abs(pendel[a]) > 1 ? Math.sign(pendel[a]) * Math.abs(v) * 9 : v * 9;      // jeder Stoß schaukelt das Pendel weiter auf
      if (s.ort === 'spiel') { s.vx += x * 150 + zufall(-25, 25); s.vy += y * 150; } wach();
    }
    const starten = () => { if (offen()) klappen(false); if (!plan.length || spiel.aus) { klang(k, 'relais', k.jetzt + 0.005, 0.9); if (s.ort === 'spiel') return; plan = []; motorBis = 0; neuesSpiel(); } };

    /* ----- Unter dem Spielfeld ----- */
    const klappe = { u: 0, ziel: 0 }, regung = { anker: new Array(RELAIS).fill(0), stab: [0, 0, 0], nocken: 0, stoessel: 0 }, dreh = { von: -9, basis: 0 };
    const offen = () => klappe.ziel === 1;
    function klappen(auf) {
      const t = k.jetzt + 0.006; if (offen() === auf) return;
      if (auf && s.ort !== 'bahn') { plan = []; schau = []; motorBis = 0; ausPunkten(); walzenStellen(); const w = s.wort, r = s.retter; s = neuesFeld(1 + Math.floor(Math.random() * 1e9)); s.wort = w; s.retter = r; s.strom = !spiel.aus; spiel.tilt = false; stand(); }
      klang(k, 'kontakt', t, 0.9, 0.7); klang(k, 'relais', t + 0.09, 0.7, 0.8); klang(k, 'gehaeuse', t + (auf ? 0.2 : 0.42), auf ? 0.35 : 0.9); klang(k, 'holz', t + 0.44, 0.8, 0.8); klappe.ziel = auf ? 1 : 0; T.schloss.classList.toggle('auf', auf); sagen(auf ? 'Das Spielfeld ist hochgeklappt. Jedes Teil lässt sich antippen.' : 'Das Spielfeld ist wieder unten.'); wach();
    }
    function klappenZeichnen(d) {
      if (klappe.u !== klappe.ziel) klappe.u = ruhig.matches ? klappe.ziel : klemme(klappe.u + (klappe.ziel ? d : -d) / 0.42, 0, 1); const u = klappe.u, y0 = p(0, 0, 17)[1], v = u * u * (3 - 2 * u);
      setz(T.kasten, 'display', u > 0 ? 'inline' : 'none'); setz(T.feld, 'display', u < 1 ? 'inline' : 'none'); setz(T.feld, 'transform', u ? `translate(0 ${y0}) scale(1 ${(1 - 0.94 * v).toFixed(3)}) translate(0 ${-y0})` : ''); if (u) kastenZeichnen(d);
    }
    function kastenZeichnen(d) {
      const w = dreh.basis + 120 * klemme(((laeuft ? k.hoerzeit : 1e9) - dreh.von) / GANG, 0, 1), [mx, my] = PLATZ.motor, o = []; for (let g = 0; g < 3; g++) for (let i = 0; i < 5; i++) { const a = (w + g * 120 + i * 19 - 101) * Math.PI / 180, x = mx + 64 * Math.cos(a), y = my + 64 * Math.sin(a); o.push([y, z.koerper(kreis(x, y, 4.4, 10), 32, 45, F.rot)]); } T.stifte.innerHTML = o.sort((a, b) => a[0] - b[0]).map(x => x[1]).join('');
      regung.anker.forEach((v, i) => { setz(T.anker[i], 'transform', v > 0 ? 'translate(0 5) rotate(-6)' : ''); regung.anker[i] = Math.max(0, v - d); }); regung.stab.forEach((v, i) => { setz(T.staebe[i], 'transform', `translate(0 ${v > 0.09 ? -3 : v > 0 ? -1 : 0})`); regung.stab[i] = Math.max(0, v - d); });
      setz(T.nocken, 'transform', regung.nocken > 0 ? 'translate(2.5 0)' : ''); regung.nocken = Math.max(0, regung.nocken - d); setz(T.stoessel, 'transform', `translate(${regung.stoessel > 0.05 ? 18 * L.S : 0} 0)`); regung.stoessel = Math.max(0, regung.stoessel - d);
      const x0 = +T.pendel.dataset.x, y0 = +T.pendel.dataset.y, g = p(...PLATZ.pendel)[2], x = klemme(pendel.x, -1.85, 1.85) * 6.8 * g, y = 57 * L.zf * g + klemme(pendel.y, -1.85, 1.85) * 3.4 * g;
      T.pendel.innerHTML = `<path d="M${x0 - 1.2} ${y0}L${(x0 + x - 1.2).toFixed(1)} ${(y0 + y).toFixed(1)}h2.4L${x0 + 1.2} ${y0}Z" fill="${F.chrom[1]}"/><g transform="translate(${(x0 + x).toFixed(1)} ${(y0 + y).toFixed(1)}) scale(${g.toFixed(3)})"><path d="M-13-8H13L3 26H-3Z" fill="${F.senf[2]}"/><path d="M-13-8H4L1 26H-3Z" fill="${F.senf[1]}"/><ellipse cy="-8" rx="13" ry="6" fill="${F.senf[0]}"/></g>`;
    }
    function teilSpielen(e, x = 0) {
      const a = e.dataset.t, t = k.jetzt + 0.006; wach();
      if (a === 'relais') { const r = e.firstElementChild.getBoundingClientRect(), i = x ? klemme(Math.floor((x - r.left) / r.width * RELAIS), 0, RELAIS - 1) : Math.floor(Math.random() * RELAIS); if (regung.anker[i] > 0) return; regung.anker[i] = 0.09; klang(k, 'relais', t, zufall(0.8, 1.1), 0.84 + i * 0.045); dann(t + 0.085, t => klang(k, 'relais', t, 0.45, 0.95 + i * 0.045)); }
      else if (a === 'motor') { if (motorBis - k.jetzt < 1) punkte(1, 5, t); }
      else if (a === 'klopfer') { klang(k, 'klopfer', t); regung.stoessel = 0.1; stoss(0, -1.4); }
      else if (a === 'pendel') { pendel.vx += (pendel.vx < 0 ? -1 : 1) * 11; klang(k, 'draht', t, 0.14, 0.7); }
      else punkte(+a[4], 1, t);
    }

    /* ----- Schleife: läuft nur, solange sich etwas bewegt ----- */
    function wach() { if (laeuft || !svg) return; laeuft = true; rest = 0; k.bild(takt); }
    function takt(_, d) {
      const schrittweite = Math.min(d, 0.05); uhr += schrittweite; rest += schrittweite; const n = Math.floor(rest / TAKT + 1e-6), basis = k.jetzt + 0.006; rest -= n * TAKT;
      if (vorrat < GESAMT) vorrechnen(k.ctx, vorrat++);
      if (zugArt === 'taste') ziehen(zug + d / 1.05); else if (zugArt === 'tipp') { ziehen(zug + d / 0.34); if (zug >= zugVon) loslassen(); }
      for (let i = 0; i < n; i++) { zp = basis + i * TAKT; if (demo?.hand) demoHand(); schritt(s, melde); }
      pendeln(schrittweite); planen(); rollen(k, k.jetzt + 0.01, s.ort === 'spiel' ? Math.hypot(s.vx, s.vy) : 0);
      zeichnen(schrittweite); if (horcher.length) horcher = horcher.filter(h => !h.wenn() || (h.fertig(), false));
      const bewegt = s.ort === 'spiel' || s.ort === 'loch' || plan.length || schau.length || horcher.length || zug || zugArt || federRest > 0.002 || klappe.u !== klappe.ziel || dreh.von + GANG > k.hoerzeit || [...regung.anker, ...regung.stab, regung.nocken, regung.stoessel].some(v => v > 0) || s.finger.l.an || s.finger.r.an || s.finger.l.v || s.finger.r.v
        || walzen.some(w => w.u || w.folgt.length) || Object.values(blitz).some(v => v > 0) || Math.abs(wackel.x) + Math.abs(wackel.y) + Math.abs(wackel.vx) + Math.abs(wackel.vy) > 0.05 || Math.hypot(pendel.x, pendel.y, pendel.vx / 9, pendel.vy / 9) > 0.03;
      return laeuft = !!bewegt;
    }
    function pendeln(d) {                                                   // Tilt-Pendel im Kasten: berührt es seinen Ring, ist die Kugel verloren
      for (let i = 0; i < 4; i++) { const h = d / 4; for (const a of ['x', 'y']) { pendel['v' + a] += (-81 * pendel[a] - 1.4 * pendel['v' + a]) * h; pendel[a] += pendel['v' + a] * h; wackel['v' + a] += (-2600 * wackel[a] - 42 * wackel['v' + a]) * h; wackel[a] += wackel['v' + a] * h; } }
      if (Math.hypot(pendel.x, pendel.y) > 1.8 && !spiel.tilt) { klang(k, 'draht', k.jetzt + 0.004, 0.6, 1.4); tilt(k.jetzt + 0.02); }
    }

    /* ----- Bild ----- */
    const setz = (e, a, v) => e.setAttribute(a, v);
    function walzeZeichnen(i) { const w = walzen[i], g = T.walzen?.[i]; if (!g) return; g.children[0].textContent = w.steht; g.children[1].textContent = w.folgt[0] ?? (w.steht + 1) % 10; setz(g, 'transform', `translate(0 ${(w.u * WALZE[L.name].h).toFixed(1)})`); }
    function fingerZeichnen(n) {
      const F_ = FINGER[n], w = s.finger[n].w, tx = F_.x + F_.z * Math.cos(w) * FLANG, ty = F_.y + Math.sin(w) * FLANG, q = kapsel(F_.x, F_.y, tx, ty, 10, 6.5), i = kapsel(F_.x, F_.y, tx, ty, 7.2, 4), oben = z.auf(q, 15), innen = z.auf(i, 16.5), g = T.finger[n].children;
      setz(g[0], 'd', umriss(huelle([...z.auf(q, 2), ...oben]))); setz(g[1], 'd', umriss(oben)); setz(g[2], 'd', umriss(innen)); setz(g[3], 'd', umriss(weg(innen, 1, 1.3))); setz(g[4], 'd', umriss(z.auf(kreis(F_.x, F_.y, 3, 10), 17)));
    }
    function gummiZeichnen(n, u) { const q = n === 'r' ? spiegeln(SCHLEUDER) : SCHLEUDER, [A, B, C] = q, m = n === 'r' ? -1 : 1, mx = (A[0] + C[0]) / 2 + 13 * u * m, my = (A[1] + C[1]) / 2 - 5 * u, d = umriss(z.auf([A, B, C, [mx, my]], 10)); T.gummi[n].forEach(e => setz(e, 'd', d)); }
    function torZeichnen() {
      const u = blitz.tor > 0 ? Math.sin((0.7 - blitz.tor) * 22) * blitz.tor / 0.7 : 0, [a, b] = TOR, o = []; for (let i = 0; i < 4; i++) { const v = 0.12 + i * 0.25, x = misch(a[0], b[0], v), y = misch(a[1], b[1], v); o.push(umriss([p(x - 1.2, y, 15), p(x + 1.2, y, 15), p(x + 1.2, y - 16 * Math.abs(u), 2 + 8 * Math.abs(u)), p(x - 1.2, y - 16 * Math.abs(u), 2 + 8 * Math.abs(u))])); }
      T.tor.innerHTML = flaeche(o.join(''), F.chrom[2]) + z.koerper(kapsel(...a, ...b, 2), 14, 17, F.chrom);
    }
    const stiftZeichnen = () => { T.stift.innerHTML = s.stift ? z.schatten(kreis(STIFT.x, STIFT.y, 6, 14)) + z.koerper(kreis(STIFT.x, STIFT.y, 6, 14), 0, 17, F.rot) + z.flach(kreis(STIFT.x, STIFT.y, 3, 10), F.chrom[0], 17.5) : z.flach(kreis(STIFT.x, STIFT.y, 6.5, 14), F.nacht[1]) + z.flach(kreis(STIFT.x, STIFT.y, 5, 14), F.chrom[2]); };
    function stangeZeichnen() {
      const u = zug + federRest, y = BAHN.y + KUGEL + 1.5 + 42 * u, o = []; for (let i = 0; i <= 9; i++) { const v = misch(y + 26, 742, i / 9); o.push(p(470 + (i % 2 ? 8 : -8), v, 9)); }
      T.stange.innerHTML = z.koerper(kapsel(470, y + 5, 470, LANG, 3), 6, 10, F.chrom) + `<path d="${linie(o)}" fill="none" stroke="${F.chrom[2]}" stroke-width="${2.6 * L.S}" stroke-linejoin="round"/>` + z.koerper(kapsel(464, y + 4, 476, y + 4, 4), 4, 14, F.rot);
      const [x, ky, weit] = L === SCHMAL ? [295, 428, 28] : [553, 541, 32]; setz(T.knauf, 'transform', `translate(${x} ${(ky + weit * u).toFixed(1)}) scale(${(1 + 0.1 * u).toFixed(3)})`); setz(T.welle, 'd', `M${x - 3.4} ${ky - 6}H${x + 3.4}V${(ky + weit * u).toFixed(1)}H${x - 3.4}Z`); setz(T.abzug, 'aria-valuenow', Math.round(zug * 100));
    }
    let ort = null;
    function kugelZeichnen() {
      const da = s.ort !== 'weg'; setz(T.kugel, 'display', da ? 'inline' : 'none'); setz(T.kschatten, 'display', da && s.ort !== 'loch' ? 'inline' : 'none'); if (!da) return;
      const tief = s.ort === 'loch' ? -9 : 0, [x, y, g] = p(s.x, s.y, KUGEL + tief); setz(T.kugel, 'transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${g.toFixed(3)})`);
      const [sx, sy] = p(s.x + 7, s.y + 5); setz(T.kschatten, 'transform', `translate(${sx.toFixed(1)} ${sy.toFixed(1)}) scale(${g.toFixed(3)})`);
      /* hinter allem, was weiter vorn steht; unter den Fingern hindurch erst, wenn sie wirklich vorbei ist */
      let tiefe = s.y; for (const n of ['l', 'r']) { const f = FINGER[n], u = (s.x - f.x) * f.z; if (u > -12 && u < 80 && s.y > f.y + u * Math.tan(s.finger[n].w) + 4) tiefe = 691; }
      let vor = T.ebenen.find(e => e.y > tiefe); vor = vor ? vor.e : null; if (vor !== ort || !T.kugel.parentNode) { ort = vor; T.stapel.insertBefore(T.kugel, vor); }
    }
    function zeichnen(d) {
      fingerZeichnen('l'); fingerZeichnen('r'); kugelZeichnen();
      walzen.forEach((w, i) => { if (w.folgt.length) { w.u += d / (w.folgt.length > 1 ? 0.035 : 0.06); if (w.u >= 1) { w.u = 0; w.steht = w.folgt.shift(); } walzeZeichnen(i); } });
      for (const n in blitz) if (blitz[n] > 0) {
        const alt = blitz[n]; blitz[n] = Math.max(0, alt - d); const v = blitz[n];
        if (n[0] === 't' && n !== 'tor') { const i = +n[1]; T.licht[i].style.opacity = v > 0 ? 0.8 : 0; setz(T.ringe[i], 'transform', `translate(0 ${(v > 0.045 ? 9 : v > 0 ? 4 : 0) * L.S})`); }
        else if (n === 'l' || n === 'r') gummiZeichnen(n, v > 0.05 ? 1 : v / 0.05); else if (n === 'tor') torZeichnen();
        else setz(T.ziele[n[1]], 'transform', `translate(${((n === 'z0' ? -3 : 3) * Math.sin(v * 90) * v / 0.12).toFixed(1)} 0)`);
      }
      if (zug || federRest || zugArt || T.zugAlt) { stangeZeichnen(); T.zugAlt = zug || federRest; federRest = Math.max(0, federRest - d * 22); if (federRest === 0 && !zug) stangeZeichnen(); }
      setz(T.geraet, 'transform', `translate(${klemme(wackel.x, -6, 6).toFixed(1)} ${klemme(wackel.y, -5, 5).toFixed(1)})`); if (klappe.u || klappe.ziel) klappenZeichnen(d);
    }
    /* Lampen, Fenster, Schalterstellungen */
    function stand() {
      if (!svg) return; const an = { aus: spiel.aus, tilt: spiel.tilt, rl: s.retter.l && strom(), rr: s.retter.r && strom() }; for (let i = 0; i < 5; i++) an['w' + i] = !!s.wort[i] && strom();
      svg.querySelectorAll('.lampe').forEach(e => e.classList.toggle('an', !!an[e.dataset.l])); svg.classList.toggle('dunkel', !strom());
      const endzahl = spiel.aus && spiel.endzahl !== null; T.kugelzahl.textContent = endzahl ? spiel.endzahl + '0' : spiel.kugel; T.kugelwort.textContent = endzahl ? 'Endzahl' : 'Kugel'; T.freizahl.textContent = spiel.frei; stiftZeichnen();
    }

    /* ----- Aufstellen: zwei Anordnungen, breit und fürs Telefon ----- */
    function stellAuf() {
      const breite = buehne.clientWidth; if (!breite) return; const neu = breite <= 480 ? SCHMAL : BREIT; if (neu === L) return;
      if (svg) { ruhe(); k.ruhe(); } L = neu; z = zeichner(L); p = z.p; T = {}; const schmal = L === SCHMAL, eck = (a, b, c, d) => umriss([p(a, b), p(c, b), p(c, d), p(a, d)]);
      const [kx, ky] = schmal ? [295, 422] : [553, 541];
      szene.innerHTML = `<svg viewBox="0 0 ${L.b} ${L.h}" class="${L.name}" role="group" aria-label="Flipperautomat Großer Krach">
        ${schmal ? '' : `<path d="M40 594H624L664 600H36Z" fill="rgba(0,0,0,.22)"/>`}<g class="geraet">
        <g class="kopf" role="button" tabindex="0" aria-label="Kopfteil: antippen rüttelt am Gerät">${kopf(L)}<rect class="fokus" x="${schmal ? 5 : 31}" y="${schmal ? 2 : 2}" width="${schmal ? 314 : 602}" height="${schmal ? 103 : 140}" rx="5"/></g>
        ${schmal ? '' : `<path d="M96 142H568V151H96Z" fill="${F.nacht[3]}"/><path d="M96 142H568V144H96Z" fill="${F.chrom[3]}"/>`}
        <g class="kasten" display="none">${kasten(L, z)}<path class="brett" d="${umriss([p(-10, 0, 17), p(510, 0, 17), p(510, 0, -26), p(-10, 0, -26)])}" fill="${F.ahorn[3]}"/><path d="${umriss([p(-10, 0, 17), p(510, 0, 17), p(510, 0, 11), p(-10, 0, 11)])}" fill="${F.petrol[1]}"/>${Array.from({ length: 9 }, (_, i) => { const [a, b, g] = p(40 + i * 52, 0, -8); return `<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="${(7 * g).toFixed(1)}" fill="${F.chrom[2]}"/><circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="${(4 * g).toFixed(1)}" fill="${F.senf[0]}"/>`; }).join('')}</g>
        <g class="feld" role="application" tabindex="0" aria-label="Spielfeld. Pfeil links und rechts bewegen die Flipperfinger, Pfeil runter halten und loslassen schießt die Kugel ab, die Leertaste rüttelt.">
          ${boden(L, z)}<ellipse class="kschatten" rx="15" ry="${schmal ? 9.5 : 8}" fill="rgba(20,8,30,.34)"/><g class="stapel">${aufbauten(L, z)}</g>
          <g class="kugel"><circle r="13.5" fill="#39424d"/><circle cx="-.9" cy="-1.3" r="12.2" fill="#8b97a3"/><path d="M-12.6-2A12.4 12.4 0 0 1 11-7C5-1-6 1-12.6-2Z" fill="#d3dbe1"/><ellipse cx="-4.4" cy="-6.6" rx="4" ry="2.7" transform="rotate(-24 -4.4 -6.6)" fill="#fff"/><path d="M-8 8.4A11.4 11.4 0 0 0 9 6.6C4 9.4-3 10-8 8.4Z" fill="#e9c98c" opacity=".7"/></g>
          <path class="nacht" d="${umriss(z.auf([[14, 14], [488, 14], [488, LANG], [14, LANG]], 0))}" clip-path="url(#${X}-feld)" fill="#0f0822"/>
          ${blende(L, z)}
          <g class="spiegel" clip-path="url(#${X}-feld)">${flaeche(schmal ? 'M70 100H130L40 400H-20Z' : 'M196 140H300L150 510H46ZM322 140H346L196 510H172Z', '#fff', 'opacity=".07"')}</g>
          <path class="zone" data-n="l" d="${eck(-24, 0, 230, LANG + 20)}"/><path class="zone" data-n="r" d="${eck(230, 0, 448, LANG + 20)}"/>
          <path class="fokus" d="${umriss(z.auf([[-L.rand, 0], [500 + L.rand, 0], [500 + L.rand, LANG + 40], [-L.rand, LANG + 40]], 18))}"/></g>
        ${front(L, z)}
        ${schmal ? DAUMEN(8, 'l') + DAUMEN(162, 'r') : `<rect class="leiste" x="50" y="499" width="464" height="19" fill="transparent"/>
        <g class="start" role="button" tabindex="0" aria-label="Neues Spiel starten"><rect x="128" y="519" width="116" height="47" rx="5" fill="${F.creme[1]}"/><rect x="128" y="519" width="116" height="47" rx="5" fill="transparent"/><circle cx="154" cy="543" r="15.5" fill="${F.chrom[3]}"/><g class="kappe"><circle cx="154" cy="543" r="13" fill="${F.rot[2]}"/><circle cx="153.4" cy="541.8" r="12" fill="${F.rot[0]}"/><circle cx="154" cy="542.8" r="11.4" fill="${F.rot[1]}"/></g><text x="207" y="548" font-size="15" class="startwort" fill="${F.nacht[2]}">Start</text><rect class="fokus" x="127" y="518" width="118" height="49" rx="6"/></g>`}
        <g class="schloss" role="button" tabindex="0" aria-label="Schlüssel drehen und das Spielfeld hochklappen"><rect x="${schmal ? 110 : 346}" y="${schmal ? 408 : 517}" width="50" height="${schmal ? 68 : 52}" fill="transparent"/>${SCHLUESSEL(schmal ? 135 : 371, schmal ? 450 : 535, schmal ? 0.86 : 1)}<rect class="fokus" x="${schmal ? 110 : 347}" y="${schmal ? 410 : 519}" width="${schmal ? 50 : 52}" height="${schmal ? 66 : 48}" rx="5"/></g>
        <g class="abzug" role="slider" tabindex="0" aria-label="Abzug: nach unten ziehen und loslassen" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-orientation="vertical"><path class="griff" d="${schmal ? 'M266 330H324V480H266Z' : umriss([p(449, 470), p(520, 470), [600, 502], [600, 598], [524, 598], [524, 502]])}" fill="transparent"/><circle cx="${kx}" cy="${ky}" r="${schmal ? 13 : 17}" fill="${F.chrom[3]}"/><circle cx="${kx - 0.8}" cy="${ky - 1}" r="${schmal ? 11.6 : 15.4}" fill="${F.chrom[1]}"/><path class="welle" fill="${F.chrom[2]}"/><g class="knauf"><circle r="${schmal ? 17 : 15}" fill="${F.nacht[3]}"/><circle cx="-.8" cy="-1" r="${schmal ? 15.6 : 13.6}" fill="${F.nacht[1]}"/><ellipse cx="-4.5" cy="-6" rx="5" ry="3.2" transform="rotate(-28 -4.5 -6)" fill="${F.nacht[0]}"/></g><rect class="fokus" x="${schmal ? 268 : 530}" y="${schmal ? 405 : 519}" width="${schmal ? 54 : 46}" height="${schmal ? 70 : 74}" rx="8"/></g>
        </g></svg>`;
      svg = szene.firstElementChild; const $ = q => svg.querySelector(q), alle = q => [...svg.querySelectorAll(q)];
      Object.assign(T, { geraet: $('.geraet'), feld: $('.feld'), stapel: $('.stapel'), kugel: $('.kugel'), kschatten: $('.kschatten'), walzen: alle('.walze').sort((a, b) => a.dataset.i - b.dataset.i), kugelzahl: $('.kugelzahl'), kugelwort: $('.kugelzahl-wort'), freizahl: $('.freizahl'),
        finger: { l: $('.finger[data-n=l]'), r: $('.finger[data-n=r]') }, gummi: { l: alle('.gummi[data-n=l]'), r: alle('.gummi[data-n=r]') }, ringe: alle('.ring').sort((a, b) => a.dataset.i - b.dataset.i), licht: alle('.hut').sort((a, b) => a.dataset.i - b.dataset.i).map(h => h.querySelector('.licht')), ziele: { 0: $('.ziel[data-i="0"]'), 4: $('.ziel[data-i="4"]') },
        tor: $('.tor'), stift: $('.stift'), stange: $('.stange'), knauf: $('.knauf'), welle: $('.welle'), abzug: $('.abzug'), start: $('.start'), schloss: $('.schloss'), kasten: $('.kasten'), stifte: $('.stifte'), nocken: $('.nocken'), anker: alle('.anker'), staebe: alle('.stab').sort((a, b) => a.dataset.i - b.dataset.i), pendel: $('.pendel'), stoessel: $('.stoessel') });
      T.ebenen = [...T.stapel.children].map(e => ({ y: +e.dataset.y, e })); ort = undefined;
      gummiZeichnen('l', 0); gummiZeichnen('r', 0); torZeichnen(); stangeZeichnen(); fingerZeichnen('l'); fingerZeichnen('r'); kugelZeichnen(); walzenStellen(); stand(); klappe.u = klappe.ziel; klappenZeichnen(0);
    }

    /* ----- Zeiger und Tasten. Alles hängt am Gerät, nichts an der Seite. ----- */
    const teil = (e, q) => e.target.closest?.(q), hoehe = () => svg.getBoundingClientRect().height / L.h; let zieh = null;
    szene.addEventListener('pointerdown', e => {
      if (e.button) return; wach(); let g; if (!teil(e, '.abzug')) lockern();
      if ((g = teil(e, '.zone,.taste'))) { if (g.matches('.taste') && spiel.aus && !plan.length) { starten(); return; } g.setPointerCapture(e.pointerId); finger(g.dataset.n, true, e.pointerId); }
      else if ((g = teil(e, '.abzug'))) { g.setPointerCapture(e.pointerId); zieh = { id: e.pointerId, y: e.clientY, weit: false, von: zug }; zugArt = ''; ziehen(Math.max(0.02, zug)); }
      else if ((g = teil(e, '.teil'))) { if (g.dataset.t === 'relais') { g.setPointerCapture(e.pointerId); zieh = { id: e.pointerId, relais: g }; } teilSpielen(g, e.clientX); }
      else if (teil(e, '.kopf,.leiste')) { const r = svg.getBoundingClientRect(), u = (e.clientX - r.left) / r.width - 0.5; ruetteln(u < -0.12 ? 1 : u > 0.12 ? -1 : 0, Math.abs(u) > 0.12 ? -0.35 : -1); }
    });
    szene.addEventListener('pointermove', e => { if (zieh?.id === e.pointerId && zieh.relais) teilSpielen(zieh.relais, e.clientX); else if (zieh?.id === e.pointerId) { const w = (e.clientY - zieh.y) / hoehe() / (L === SCHMAL ? 42 : 52); if (Math.abs(w) > 0.08) zieh.weit = true; if (zieh.weit) ziehen(Math.max(0.02, zieh.von + w)); } });
    const hoch = e => { if (drauf.has(e.pointerId)) finger(drauf.get(e.pointerId), false, e.pointerId); if (zieh?.id === e.pointerId && zieh.relais) zieh = null; if (zieh?.id === e.pointerId) { const weit = zieh.weit || zieh.von > 0.1; zieh = null; if (e.type === 'pointercancel') { zug = 0; stangeZeichnen(); } else if (weit) loslassen(); else { zug = 0; tippzug(); } } };
    for (const a of ['pointerup', 'pointercancel', 'lostpointercapture']) szene.addEventListener(a, hoch);
    szene.addEventListener('contextmenu', e => { if (teil(e, '.zone,.taste,.abzug')) e.preventDefault(); });
    const TASTEN = { ArrowLeft: 'l', a: 'l', y: 'l', ArrowRight: 'r', l: 'r', m: 'r' }, taste = e => e.key.length === 1 ? e.key.toLowerCase() : e.key;
    szene.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; const t = taste(e), n = TASTEN[t], druck = t === 'Enter' || t === ' '; wach(); if (t !== 'ArrowDown' && !(druck && teil(e, '.abzug'))) lockern();
      if (n) { e.preventDefault(); if (!e.repeat) finger(n, true, 'k' + t); }
      else if (t === 'ArrowDown' || druck && teil(e, '.abzug')) { e.preventDefault(); if (!e.repeat && zugArt !== 'taste') { zugArt = 'taste'; zug = Math.max(0.02, zug); } }
      else if (druck && teil(e, '.taste')) { e.preventDefault(); if (!e.repeat) spiel.aus && !plan.length ? starten() : finger(teil(e, '.taste').dataset.n, true, 'k' + t); }
      else if (druck && teil(e, '.schloss')) { e.preventDefault(); if (!e.repeat) klappen(!offen()); }
      else if (druck && teil(e, '.teil')) { e.preventDefault(); if (!e.repeat) teilSpielen(teil(e, '.teil')); }
      else if (druck && teil(e, '.start')) { e.preventDefault(); if (!e.repeat) starten(); }
      else if (t === ' ' || t === 'ArrowUp' || t === 'Enter' && teil(e, '.kopf')) { e.preventDefault(); if (!e.repeat) { const seite = Math.random() < 0.5 ? 1 : -1; ruetteln(seite * 0.8, -0.6); } }
      else if (t === 'Enter' && teil(e, '.feld') && spiel.aus) starten();
    });
    szene.addEventListener('keyup', e => { const t = taste(e); if (drauf.has('k' + t)) finger(drauf.get('k' + t), false, 'k' + t); if (zugArt === 'taste' && (t === 'ArrowDown' || t === 'Enter' || t === ' ')) loslassen(); });
    szene.addEventListener('focusout', () => { for (const w of [...drauf.keys()]) if (typeof w === 'string') finger(drauf.get(w), false, w); if (zugArt === 'taste') { zugArt = ''; zug = 0; stangeZeichnen(); } });
    szene.addEventListener('click', e => { if (teil(e, '.schloss')) klappen(!offen()); if (teil(e, '.start')) { T.start.classList.add('an'); setTimeout(() => T.start?.classList.remove('an'), 130); starten(); } });

    /* ----- Vorführung ----- */
    const bis = wenn => new Promise(fertig => { horcher.push({ wenn, fertig }); wach(); });
    function demoHand() { const h = s.t < DEMO.bis ? hand(s) : {}; for (const n of ['l', 'r']) { const f = s.finger[n]; demo.zeit[n] -= TAKT; if (f.an ? demo.zeit[n] <= 0 : h[n] && demo.zeit[n] <= 0) { demo.zeit[n] = f.an ? 0.1 : 0.13; f.an = !f.an; const t = zp; klang(k, 'kontakt', t, 0.4); brummen(k, n, t + 0.01, f.an); } } }
    async function vorfuehren() {
      if (offen()) { klappen(false); await bis(() => klappe.u === 0); }
      demo = { merk: { ...spiel, wort: s.wort, retter: s.retter }, hand: false, zeit: { l: 0, r: 0 } }; Object.assign(spiel, { kugel: 1, aus: false, tilt: false }); s = neuesFeld(DEMO.saat); s.wort = [...DEMO.wort]; stand(); kugelZeichnen();
      const t = k.jetzt + 0.05; for (let i = 0; i < 3; i++) klang(k, 'relais', t + i * 0.03, zufall(0.5, 0.9)); let fertig = false; nullen(t + 0.08, () => { spiel.punkte = 0; fertig = true; }); await bis(() => fertig);
      const v0 = uhr; await bis(() => { const u = Math.min(1, (uhr - v0) / 0.55); ziehen(DEMO.zug * Math.sin(u * Math.PI / 2)); return u >= 1; }); await k.warte(0.12); zug = DEMO.zug; loslassen(); s.t = spiel.seit = 0; demo.hand = true;
      await bis(() => s.ort === 'weg' && !plan.length); await k.warte(0.6); const m = demo.merk; demo = null; zurueck(m); kugelRein(k.jetzt + 0.01); await bis(() => s.ort === 'bahn'); await k.warte(0.35);
    }
    function zurueck(m) { Object.assign(spiel, { kugel: m.kugel, frei: m.frei, punkte: m.punkte, aus: m.aus, tilt: false, nochmal: m.nochmal, endzahl: m.endzahl }); s.wort = [...m.wort]; s.retter = { ...m.retter }; s.strom = !m.aus; ausPunkten(); walzenStellen(); stand(); }
    function ruhe({ eingriff } = {}) {
      laeuft = false; plan = []; schau = []; horcher = []; motorBis = 0; frei = [0, 0, 0, 0]; federRest = 0; if (!eingriff) zug = 0; zugArt = ''; zugVon = null; zieh = null; if (!svg) return; klappe.u = klappe.ziel; dreh.von = -9; regung.anker.fill(0); regung.stab.fill(0); regung.nocken = regung.stoessel = 0;
      drauf.clear(); for (const n of ['l', 'r']) { s.finger[n].an = false; svg.querySelectorAll(`.taste[data-n="${n}"]`).forEach(e => e.classList.remove('an')); }
      const m = demo?.merk; demo = null;
      /* Greift jemand in die Vorführung ein, gehört die laufende Kugel ihm. Sonst liegt sie wieder in der Bahn. */
      if (eingriff && m) { const spielte = m.punkte || m.kugel > 1; if (spielte && !m.aus) { const w = s.wort, r = s.retter; zurueck(m); s.wort = w; s.retter = r; } else Object.assign(spiel, { kugel: 1, aus: false, tilt: false, nochmal: false, endzahl: null }); spiel.seit = s.t; }
      else if (m) { s = neuesFeld(1 + Math.floor(Math.random() * 1e9)); zurueck(m); }
      else if (s.ort !== 'bahn') { const w = s.wort, r = s.retter; s = neuesFeld(1 + Math.floor(Math.random() * 1e9)); s.wort = w; s.retter = r; s.strom = !spiel.aus; spiel.tilt = false; }
      if (!eingriff) { for (const n of ['l', 'r']) Object.assign(s.finger[n], { w: RUHE_W, v: 0 }); Object.assign(wackel, { x: 0, y: 0, vx: 0, vy: 0 }); Object.assign(pendel, { x: 0, y: 0, vx: 0, vy: 0 }); for (const n in blitz) blitz[n] = blitz[n] > 0 ? 1e-6 : 0; zeichnen(0.01); }
      ausPunkten(); walzenStellen(); stangeZeichnen(); stand();
    }
    stellAuf(); new ResizeObserver(stellAuf).observe(buehne);
    return { vorfuehren, ruhe };
  }

  /* ---------- Regalbild ---------- */
  const turmMini = (x, y, f, r = 13) => `<ellipse cx="${x + 3}" cy="${y + 9}" rx="${r}" ry="${r * 0.55}" fill="rgba(20,8,30,.28)"/><path d="M${x - r * 0.66} ${y - 1}H${x + r * 0.66}V${y + 6}A${r * 0.66} 4 0 0 1 ${x - r * 0.66} ${y + 6}Z" fill="${F.creme[2]}"/><ellipse cx="${x}" cy="${y + 1.6}" rx="${r}" ry="${r * 0.56}" fill="${f[2]}"/><ellipse cx="${x}" cy="${y - 1.4}" rx="${r}" ry="${r * 0.56}" fill="${f[0]}"/><ellipse cx="${x + 0.7}" cy="${y - 0.8}" rx="${r - 1}" ry="${r * 0.5}" fill="${f[1]}"/><ellipse cx="${x}" cy="${y - 1.2}" rx="${r * 0.46}" ry="${r * 0.25}" fill="${F.creme[0]}"/>`;
  const MINI = `<svg viewBox="0 0 240 200" aria-hidden="true"><defs><clipPath id="${X}-m-glas"><path d="M31 18H209L202 62H38Z"/></clipPath><clipPath id="${X}-m-feld"><path d="M64 74H176L194 146H46Z"/></clipPath></defs>
    <path d="M40 195H204L224 200H36Z" fill="rgba(0,0,0,.22)"/><path d="M62 172H69L66 192H61ZM171 172H178L179 192H174Z" fill="${F.chrom[3]}"/>
    <path d="M30 6H210L216 11H24Z" fill="${F.creme[0]}"/><path d="M24 11H216L208 68H32Z" fill="${F.creme[1]}"/><path d="M211 11H216L208 68H203Z" fill="${F.creme[2]}"/><path d="M24 11H216L215.7 13H26.4L34 68H32Z" fill="${F.creme[0]}"/>
    <g clip-path="url(#${X}-m-glas)"><path d="M20 10H220V70H20Z" fill="${F.petrol[2]}"/><circle cx="58" cy="42" r="128" fill="${F.petrol[1]}"/><circle cx="58" cy="42" r="96" fill="${F.petrol[2]}"/><circle cx="58" cy="42" r="66" fill="${F.petrol[1]}"/><circle cx="58" cy="42" r="26" fill="${F.rot[1]}"/><path d="M30 48C42 46 50 40 58 27L66 57C54 53 44 52 30 56Z" fill="${F.senf[1]}"/><ellipse cx="62" cy="42" rx="7.5" ry="17" transform="rotate(-11 62 42)" fill="${F.senf[0]}"/><ellipse cx="63" cy="42.4" rx="4.6" ry="12.5" transform="rotate(-11 63 42)" fill="${F.nacht[3]}"/>
      <path d="M190 34C190 23 206 21 208 33C209 42 202 44 201 50C200 56 191 57 191 50C190.6 46 190 41 190 34Z" transform="translate(-6 0)" fill="#f4bd98"/><path d="M190 35C190 29 198 28 199 34C199 39 194 40 193 46" transform="translate(-4.5 1)" fill="none" stroke="#b9694c" stroke-width="2.6"/></g>
    <rect x="80" y="26" width="92" height="28" rx="3" fill="${F.chrom[1]}"/><rect x="82" y="28" width="89" height="25" rx="2" fill="${F.nacht[3]}"/>${[0, 1, 2, 3].map(i => `<rect x="${84 + i * 21.5}" y="30" width="19.5" height="21" fill="${F.creme[0]}"/><rect x="${84 + i * 21.5}" y="47" width="19.5" height="4" fill="${F.creme[2]}"/><path d="${['M-3-6H3V6H-3ZM-.6-3.4V3.4H.6V-3.4Z', 'M-1.6-6H1.6V6H-1.6Z', 'M-4-6H4V-3L.6 6H-2.8L.4-3H-4Z', 'M-3-6H3V6H-3ZM-.6-3.4V3.4H.6V-3.4Z'][i]}" fill-rule="evenodd" transform="translate(${93.7 + i * 21.5} 40)" fill="${F.nacht[2]}"/>`).join('')}
    <path d="M58 70H182L203 148H37Z" fill="${F.chrom[2]}"/><path d="M58 70H61L41 148H37Z" fill="${F.chrom[0]}"/><path d="M61.5 70H178.5L198.5 148H41.5Z" fill="${F.petrol[2]}"/>
    <g clip-path="url(#${X}-m-feld)"><path d="M40 70H200V150H40Z" fill="${F.ahorn[1]}"/><ellipse cx="116" cy="97" rx="48" ry="25" fill="${F.senf[1]}"/><ellipse cx="116" cy="97" rx="44" ry="22" fill="${F.petrol[1]}"/><ellipse cx="114" cy="140" rx="60" ry="27" fill="${F.senf[1]}"/><ellipse cx="114" cy="140" rx="52" ry="23" fill="${F.rot[1]}"/><ellipse cx="114" cy="140" rx="38" ry="16.5" fill="${F.creme[0]}"/><ellipse cx="114" cy="140" rx="30" ry="12.5" fill="${F.nacht[1]}"/><path d="M171 90H179L192 150H178Z" fill="${F.nacht[1]}"/></g>
    ${turmMini(96, 89, F.rot)}${turmMini(136, 89, F.senf)}${turmMini(116, 104, F.creme, 14)}
    ${[84, 99, 114, 129, 144].map((x, i) => `<ellipse cx="${x}" cy="${[121, 119, 118, 119, 121][i]}" rx="5.6" ry="3.4" fill="${i < 3 ? '#ffe25a' : '#a8743f'}"/>`).join('')}
    <path d="M71 134L78 130.5L107 141.5A3.4 3.4 0 0 1 105 148L73 140Z" fill="${F.rot[2]}"/><path d="M71 133A4.5 4.5 0 0 1 78 129L107 139A3 3 0 0 1 105 145L73 137Z" fill="${F.creme[0]}"/><path d="M157 134L150 130.5L121 141.5A3.4 3.4 0 0 0 123 148L155 140Z" fill="${F.rot[2]}"/><path d="M157 133A4.5 4.5 0 0 0 150 129L121 139A3 3 0 0 0 123 145L155 137Z" fill="${F.creme[0]}"/>
    <circle cx="158" cy="110" r="7" fill="#39424d"/><circle cx="157.5" cy="109.3" r="6.3" fill="#8b97a3"/><path d="M151.4 109A6.3 6.3 0 0 1 163 106.2C160 109 155 110.5 151.4 109Z" fill="#d3dbe1"/><circle cx="155.2" cy="105.8" r="1.7" fill="#fff"/>
    <path d="M37 152H203V176H37Z" fill="${F.creme[1]}"/><path d="M37 168L47 158L57 168L67 158L77 168L87 158L97 168V176H37ZM143 168L153 158L163 168L173 158L183 168L193 158L203 168V176H143Z" fill="${F.petrol[1]}"/><path d="M37 163L47 153L57 163L67 153L77 163L87 153L97 163V168L87 158L77 168L67 158L57 168L47 158L37 168ZM143 163L153 153L163 163L173 153L183 163L193 153L203 163V168L193 158L183 168L173 158L163 168L153 158L143 168Z" fill="${F.rot[1]}"/><path d="M97 154H143V175H97Z" fill="${F.chrom[3]}"/><path d="M97 154H143V155.6H98.6V175H97Z" fill="${F.chrom[1]}"/><path d="M103 159H122V170H103Z" fill="${F.chrom[2]}"/><circle cx="132" cy="164" r="4" fill="${F.senf[1]}"/><path d="M37 174H203V176H37Z" fill="rgba(40,16,20,.4)"/>
    <path d="M34 146H206V153H34Z" fill="${F.chrom[2]}"/><path d="M34 146H206V150H34Z" fill="${F.chrom[1]}"/><path d="M34 146H206V147.4H34Z" fill="${F.chrom[0]}"/><circle cx="190" cy="163" r="6" fill="${F.nacht[3]}"/><circle cx="189.5" cy="162.5" r="5.2" fill="${F.nacht[1]}"/>
    <path d="M33 153H43L39 200H32Z" fill="${F.chrom[2]}"/><path d="M33 153H36L34.5 200H32Z" fill="${F.chrom[0]}"/><path d="M207 153H197L201 200H208Z" fill="${F.chrom[2]}"/><path d="M207 153H203L205 200H208Z" fill="${F.chrom[3]}"/></svg>`;

  Museum.exponat({
    id: X, name: 'Flipperautomat',
    zeit: 'Fabrikneu in Deutschland ab 1958, elektromechanisch bis Ende 1979',
    bedienung: 'Zieh unten rechts am Abzug, lass los und halte die Kugel oben: links und rechts tippen oder Pfeiltasten. Ein Klaps aufs Kopfteil rüttelt am Gerät, zu viele lösen Tilt aus.',
    schild: {
      was: 'Ein Münzspiel, bei dem man eine 27 Millimeter dicke Stahlkugel mit zwei Flipperfingern auf dem schrägen Holz hält. Um 1960 kostete ein Spiel in Deutschland meist 20 Pfennig. 1979 standen hier rund 200.000 Flipper öffentlich, und man fand sie damals sogar in Waschsalons.',
      ende: '1977 erschien der erste elektronische Flipper in Großserie, Ende 1979 der letzte elektromechanische. Ziffernanzeigen und elektronische Töne lösten Zählrollen und Klangstäbe ab. Dann zogen Videospiele die Spieler weg: Für 2010 schätzte das ifo Institut noch 2.250 aufgestellte Flipper in Deutschland.',
      klang: 'Hier gibt es keinen Lautsprecher: Fast jedes Geräusch macht eine Spule, die einen Eisenkern anzieht, und die Zählrolle klackt sogar zweimal, weil sie erst weiterspringt, wenn die Spule loslässt. Für 500 Punkte dreht sich ein Motor mit 26 Umdrehungen in der Minute um ein Drittel weiter, dabei schließt ein Kontakt fünfmal: fünf Schritte und fünf Töne in nicht einmal einer Sekunde. Der kürzeste Metallstab klingt für 10 Punkte, der längste für 1000, und ein Freispiel meldet der Klopfer, der gegen das Gehäuse schlägt.'
    },
    quellen: [
      { titel: 'Wikipedia: Flipperautomat (Geschichte in Deutschland, Preise, Bestand 1979, Klopfer, Tilt)', url: 'https://de.wikipedia.org/wiki/Flipperautomat' },
      { titel: 'PinWiki: EM Repair (Steuermotor mit 26 Umdrehungen, fünf Impulse je Dritteldrehung, Brummen der Flipperspulen, englisch)', url: 'https://pinwiki.com/wiki/index.php/EM_Repair' },
      { titel: 'PinWiki: EM / SS Pinball Comparison (Klang, Anzeige und Neigung alter und neuer Flipper, englisch)', url: 'https://pinwiki.com/wiki/index.php/EM_/_SS_Pinball_Comparison' },
      { titel: 'Home Pinball Repair: EM Score Reels (wann die Zählrolle weiterspringt, englisch)', url: 'https://homepinballrepair.com/em-score-reels-gottlieb/' },
      { titel: 'Fun With Pinball: Chimes, Vibrations and Pitches (Klangstäbe, englisch)', url: 'https://www.funwithpinball.com/learn/chimes-vibrations-and-pitches' },
      { titel: 'Fun With Pinball: Small Boards (Steuermotor, Glockenspiel, Klopfer, englisch)', url: 'https://www.funwithpinball.com/exhibits/small-boards-page-2' },
      { titel: 'Fun With Pinball: Animated Score Motor Circuits (Ablauf einer Dritteldrehung in Grad, englisch)', url: 'https://www.funwithpinball.com/learn/animated-score-motor-circuits' },
      { titel: 'ifo Institut: Wirtschaftsentwicklung Unterhaltungsautomaten 2010 (Tabelle 1, Bestand an Flippern)', url: 'https://gluecksspiel.uni-hohenheim.de/fileadmin/einrichtungen/gluecksspiel/Oekonomie/IFO2011.pdf' },
      { titel: 'Arcade Express: Standard Steel Pinball 27 mm (Kugelmaß, englisch)', url: 'https://arcadexpress.com/en/pinball/1109-standard-steel-pinball-27mm-1-1-16-pinball.html' }
    ],
    mini: MINI, probe, aufbau
  });
})();
