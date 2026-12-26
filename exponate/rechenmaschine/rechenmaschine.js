/* Sprossenradmaschine: sechs Einstellhebel, fünfstelliges Umdrehungszählwerk, zehnstelliges Resultatwerk auf einem Schlitten.
   Sie rechnet nicht mit Zahlen, sondern mit Zähnen: Jede Kurbeldrehung ist ein Plan aus Ereignissen auf 360 Grad,
   und Ziffernräder wie Klang lesen beide aus diesem Plan. */
(() => {
  'use strict';
  const X = 'rechenmaschine', P = X + '-', zuf = (a, b) => a + Math.random() * (b - a), klemme = (x, a, b) => Math.max(a, Math.min(b, x));
  const HEBEL = 6, ZAEHLER = 5, STELLEN = 10, SCHUEBE = STELLEN - HEBEL, VOLL = 10 ** STELLEN;
  const zahl = r => r.reduce((s, d, i) => s + d * 10 ** i, 0), schreib = n => String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0');

  /* ------------------------------------------------------------------ Mechanik
     Erst greifen die Sprossen (je Ziffer so viele, wie eingestellt sind, von Rad zu Rad leicht versetzt), danach streichen
     die Zehnerfinger von rechts nach links vorbei. Beide Drehrichtungen sind spiegelgleich gebaut. */
  const SPROSSE = 118, TEILUNG = 13, VERSATZ = 1.15, FINGER = 246, FINGERWEG = 9.4, HUB = 7;
  function umlauf(v, dir) {
    const res = v.res.slice(), umd = v.umd.slice(), rs = res.map(() => []), us = umd.map(() => []), merk = Array(STELLEN).fill(false), ev = [], sinn = v.sinn || dir;
    const tritt = (werk, liste, i, g, s) => { liste[i].push(g); werk[i] += s; const um = werk[i] > 9 || werk[i] < 0; if (um) werk[i] = s > 0 ? 0 : 9; return um; };
    const uebertraege = [];
    ev.push({ g: 4, art: 'los' });
    for (let g = 14; g < 350; g += 14) ev.push({ g, art: 'sperr' });
    let um = tritt(umd, us, v.schub, 46, dir * sinn); ev.push({ g: 46, art: 'zaehler' });
    for (let i = v.schub + 1, g = 58; um && i < ZAEHLER; i++, g += 8) { um = tritt(umd, us, i, g, dir * sinn); ev.push({ g, art: 'zaehler' }); }
    for (let i = 0; i < 9; i++) for (let c = 0; c < HEBEL; c++) {
      if (dir > 0 ? i >= v.ein[c] : i < 9 - v.ein[c]) continue;
      const g = SPROSSE + i * TEILUNG + c * VERSATZ, s = c + v.schub;
      ev.push({ g, art: 'zahn', s });
      if (tritt(res, rs, s, g, dir)) { merk[s] = true; ev.push({ g: g + 3, art: 'melder', s }); }
    }
    for (let f = 1; f + v.schub < STELLEN; f++) {
      const s = f + v.schub, g = FINGER + (f - 1) * FINGERWEG;
      if (!merk[s - 1]) continue;
      uebertraege.push(s); ev.push({ g, art: 'uebertrag', s });
      if (tritt(res, rs, s, g, dir)) merk[s] = true;
    }
    if (merk[STELLEN - 1]) ev.push({ g: FINGER + (STELLEN - v.schub) * FINGERWEG - 6, art: 'glocke' });
    merk.forEach((m, s) => m && ev.push({ g: 340 + s * 1.3, art: 'zurueck', s }));
    ev.push({ g: 360, art: 'heim' });
    ev.sort((a, b) => a.g - b.g);
    const glocke = merk[STELLEN - 1];
    return { dir, ev, rs, us, us_s: dir * sinn, von: v, uebertraege, glocke, nach: { ...v, res, umd, sinn, stock: v.stock + (glocke ? dir : 0) } };
  }
  const gedreht = (liste, phi) => { let n = 0; for (const g of liste) n += klemme((phi - g) / HUB, 0, 1); return n; };

  /* Eine Hand kurbelt nicht gleichmäßig: langsam aus der Rast, schnell über den Scheitel. u und Ergebnis laufen von 0 bis 1. */
  const SCHWUNG = 0.42, weg = u => u - SCHWUNG / (2 * Math.PI) * Math.sin(2 * Math.PI * u);
  function umkehr(w) { let a = 0, b = 1; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (weg(m) < w) a = m; else b = m; } return (a + b) / 2; }

  /* ------------------------------------------------------------------ Klang
     Jedes Teil der Mechanik ist ein kurzer, selbst gerechneter Puffer in mehreren Fassungen.
     moden: [Hz, Pegel, Zeitkonstante in ms], rausch: [Hz, Güte, Pegel, Zeitkonstante in ms], ab: Versatz in ms */
  const TEILE = {
    zahn:      { ms: 60, n: 14, s: [{ streu: .09, rausch: [[2700, .8, 1.1, 1]], moden: [[318, .13, 8], [735, .24, 7], [1290, .36, 6], [2170, .36, 4.5], [3280, .18, 3]] }, { ab: 2.6, g: .45, rausch: [[2000, 1, .8, 1.4]], moden: [[930, .3, 5], [1720, .2, 4]] }] },
    melder:    { ms: 40, n: 5, s: [{ rausch: [[3300, 1.2, .8, .9]], moden: [[1900, .3, 5], [2860, .26, 3.5], [560, .2, 8]] }] },
    uebertrag: { ms: 110, n: 9, s: [{ rausch: [[1900, .7, 1.1, 1.8]], moden: [[262, .4, 20], [505, .42, 15], [905, .38, 12], [1610, .3, 8], [2640, .16, 5]] }, { ab: 4.5, g: .6, rausch: [[2500, 1, .8, 1]], moden: [[1240, .34, 8], [2150, .25, 5]] }] },
    sperr:     { ms: 35, n: 7, s: [{ rausch: [[2300, 1.1, 1, .8]], moden: [[1480, .3, 4], [2550, .26, 3], [430, .2, 7]] }] },
    los:       { ms: 90, n: 4, s: [{ rausch: [[2400, .9, .9, 1.4]], moden: [[620, .36, 14], [1420, .36, 11], [2320, .24, 7]] }, { ab: 9, g: .5, rausch: [[1500, 1, .7, 2]], moden: [[310, .4, 16], [980, .3, 9]] }] },
    heim:      { ms: 330, n: 5, s: [{ rausch: [[1500, .6, 1.1, 3.2]], moden: [[112, .36, 38], [187, .5, 34], [326, .5, 27], [655, .36, 20], [1190, .26, 14], [2210, .13, 8]] }, { ab: 15, g: .42, rausch: [[2100, .9, .8, 1.6]], moden: [[205, .5, 26], [760, .34, 14], [1650, .2, 8]] }, { ab: 33, g: .16, rausch: [[2000, 1, .7, 1.4]], moden: [[690, .4, 10]] }] },
    block:     { ms: 140, n: 4, s: [{ rausch: [[1900, .8, 1, 2]], moden: [[285, .5, 24], [540, .4, 17], [1130, .34, 11], [2050, .2, 7]] }] },
    rast:      { ms: 80, n: 9, s: [{ rausch: [[2100, .9, .9, 1.3]], moden: [[410, .36, 13], [960, .4, 9], [1760, .3, 6], [2900, .14, 3.5]] }, { ab: 5, g: .5, rausch: [[2800, 1.1, .7, .9]], moden: [[1310, .32, 6]] }] },
    klinke:    { ms: 220, n: 5, s: [{ g: .4, rausch: [[2300, 1, .8, 1.4]], moden: [[1350, .4, 9]] }, { ab: 13, rausch: [[1300, .7, 1, 3.6]], moden: [[142, .5, 36], [248, .52, 28], [530, .4, 20], [1080, .28, 13], [1950, .16, 8]] }] },
    gleit:     { ms: 190, n: 3, s: [{ g: 1, an: 45, rausch: [[820, .8, 1, 42], [1900, 1, .35, 34]] }] },
    ratsch:    { ms: 45, n: 9, s: [{ rausch: [[3000, .9, 1, .9]], moden: [[760, .26, 7], [1560, .34, 5], [2620, .3, 3.5], [3700, .1, 2.5]] }] },
    ende:      { ms: 160, n: 4, s: [{ rausch: [[1700, .8, 1, 2.2]], moden: [[228, .46, 26], [470, .42, 20], [1010, .34, 13], [1880, .22, 9]] }] },
    feder:     { ms: 190, n: 4, s: [{ g: .4, rausch: [[1200, .9, .5, 24]], moden: [[392, .18, 46], [1130, .12, 30]] }, { ab: 118, rausch: [[2100, .9, .8, 1.6]], moden: [[540, .4, 14], [1330, .34, 9]] }] },
    glocke:    { ms: 1900, n: 2, s: [{ g: .3, rausch: [[2600, 1, .8, 1.3]], moden: [[980, .3, 9]] }, { ab: .6, streu: .004, moden: [[1868, .5, 360], [1879, .36, 330], [4420, .07, 130], [4461, .04, 110], [934, .05, 90]] }] },
    papier:    { ms: 260, n: 3, s: [{ an: 22, rausch: [[3100, .6, .9, 38]] }, { ab: 90, g: .7, an: 9, rausch: [[2100, .7, .9, 30]] }] }
  };
  function rechne(ctx, { ms, s }) {
    const sr = ctx.sampleRate, n = Math.ceil(ms / 1000 * sr), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    for (const { ab = 0, g = 1, an = .15, streu = .035, moden = [], rausch = [] } of s) {
      const i0 = Math.round(ab / 1000 * sr * (ab ? zuf(.86, 1.14) : 1));
      for (const [f, p, tau] of moden) {
        const w = 2 * Math.PI * f * zuf(1 - streu, 1 + streu) / sr, r = Math.exp(-1000 / (tau * sr)), c = 2 * r * Math.cos(w), a = g * p * (streu > .01 ? zuf(.74, 1.26) : 1);
        for (let i = i0, y1 = 0, y2 = -a * Math.sin(w) / r; i < n; i++) { const y = c * y1 - r * r * y2; d[i] += y; y2 = y1; y1 = y; }
      }
      for (const [f, q, p, tau] of rausch) {
        const F = 2 * Math.sin(Math.PI * Math.min(f * zuf(.93, 1.07), sr / 6.5) / sr), r = Math.exp(-1000 / (tau * sr)), auf = Math.max(2, sr * an / 1000);
        for (let i = i0, lo = 0, ba = 0, h = g * p; i < n && h > 1e-5; i++) { const x = (Math.random() * 2 - 1) * h * Math.min(1, (i - i0) / auf); lo += F * ba; ba += F * (x - lo - ba / q); d[i] += ba; if (i - i0 > auf) h *= r; }
      }
    }
    let m = 0; const aus = Math.min(n, sr * .008) | 0;
    for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(d[i]));
    for (let i = 0; i < n; i++) d[i] *= (i > n - aus ? (n - i) / aus : 1) / (m || 1);
    return b;
  }
  const bank = new WeakMap();
  function fassung(ctx, name) {
    let l = bank.get(ctx); if (!l) bank.set(ctx, l = {});
    const t = l[name] ||= { liste: [], zuletzt: -1 };
    let i; do i = Math.floor(Math.random() * TEILE[name].n); while (i === t.zuletzt);
    t.zuletzt = i; return t.liste[i] ||= rechne(ctx, TEILE[name]);
  }
  function klang(k, t, name, pegel, { rate = 1, blech = .28, raum = .13 } = {}) {
    const q = k.merke(k.ctx.createBufferSource()), g = k.ctx.createGain();
    q.buffer = fassung(k.ctx, name); q.playbackRate.value = rate * zuf(.985, 1.015); g.gain.value = pegel;
    q.connect(g).connect(k.aus); if (blech) g.connect(k.hall('gehaeuse', blech)); if (raum) g.connect(k.hall('zimmer', raum));
    q.start(Math.max(0, t));
  }
  /* Ein Ereignis aus dem Plan. kraft hängt vom Kurbeltempo ab, jedes Ziffernrad hat seine eigene Stimmlage. */
  function ereignis(k, e, t, kraft) {
    const lage = 1.1 - .021 * (e.s || 0), w = zuf(.82, 1.14) * kraft;
    if (e.art === 'zahn') klang(k, t + zuf(0, .0011), 'zahn', .27 * w, { rate: lage });
    else if (e.art === 'uebertrag') klang(k, t, 'uebertrag', .42 * w, { rate: lage });
    else if (e.art === 'melder') klang(k, t, 'melder', .1 * w, { rate: lage, raum: 0 });
    else if (e.art === 'zurueck') klang(k, t, 'melder', .07 * w, { rate: .8 * lage, raum: 0 });
    else if (e.art === 'zaehler') klang(k, t, 'zahn', .17 * w, { rate: 1.24 });
    else if (e.art === 'sperr') klang(k, t, 'sperr', .042 * w, { raum: 0 });
    else if (e.art === 'los') klang(k, t, 'los', .22 * w);
    else if (e.art === 'heim') klang(k, t, 'ende', .2 * w);
    else if (e.art === 'glocke') klang(k, t, 'glocke', .3, { blech: .2, raum: .3 });
  }
  /* Bleibt die Kurbel stehen, fällt ihr Griff zurück in seine Vertiefung. Wer weiterkurbelt, hört das nicht. */
  const riegel = (k, t, kraft = 1) => klang(k, t, 'heim', .5 * zuf(.9, 1.08) * kraft, { raum: .22 });
  /* Eine ganze Umdrehung auf der Audio-Uhr: ab Winkel phi0 in T Sekunden je voller Drehung. kette: Der Griff ist schon gezogen. */
  function dreheKlang(k, plan, t0, T, u0 = 0, kette = false) {
    const phi0 = weg(u0) * 360, kraft = klemme(.62 + .24 / T, .75, 1.15), zeit = g => t0 + (umkehr(g / 360) - u0) * T;
    for (const e of plan.ev) if (e.g > phi0 && !(kette && e.art === 'los')) ereignis(k, e, zeit(e.g), e.art === 'heim' || e.art === 'los' ? kraft : kraft * (.8 + .25 * Math.sin(e.g / 360 * Math.PI)));
    const r = k.rauschen('rosa'), f = k.ctx.createBiquadFilter(), g = k.ctx.createGain(), t1 = t0 + (1 - u0) * T;   // Reibung der Trommel
    f.type = 'bandpass'; f.frequency.setValueAtTime(420, t0); f.frequency.linearRampToValueAtTime(760, (t0 + t1) / 2); f.frequency.linearRampToValueAtTime(400, t1); f.Q.value = .8;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.035 * kraft, (t0 + t1) / 2); g.gain.linearRampToValueAtTime(0, t1);
    r.connect(f).connect(g).connect(k.aus); r.start(t0, zuf(0, 3)); r.stop(t1 + .02);
  }
  /* Löschen: Eine Welle nimmt jedes Ziffernrad mit, sobald sie an seiner Ziffer vorbeikommt. Darum rasselt es zum Ende hin dichter. */
  const RUHT = .14, DURCH = .86, rest = p => 10 * klemme((DURCH - p) / (DURCH - RUHT), 0, 1);
  function loeschplan(werk) {
    const ev = [{ p: .05, art: 'los' }];
    for (let r = 10; r >= 1; r--) werk.forEach((d, i) => { if (d >= r) ev.push({ p: DURCH - (r - 1) / 10 * (DURCH - RUHT) - .036 + i * .0032, art: 'ratsch', i }); });
    return ev.concat({ p: .93, art: 'ende' }).sort((a, b) => a.p - b.p);
  }
  function loeschEreignis(k, e, t, kraft = 1) {
    if (e.art === 'ratsch') klang(k, t, 'ratsch', .2 * zuf(.8, 1.15) * kraft, { rate: 1.08 - .02 * e.i });
    else klang(k, t, e.art, (e.art === 'ende' ? .34 : .12) * kraft);
  }

  function probe(k, t) {
    let v = { ein: [8, 7, 3, 9, 4, 1], res: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], umd: [0, 0, 0, 0, 0], schub: 0, sinn: 0, stock: 0 }, x = 0;
    for (const T of [.62, .55, .58]) { const p = umlauf(v, 1); dreheKlang(k, p, t + x, T, 0, x > 0); v = p.nach; x += T; }
    riegel(k, t + x + .03); x += .24; for (const e of loeschplan(v.res)) loeschEreignis(k, e, t + x + e.p * .34, 1.1);
    klang(k, t + x + .38, 'feder', .16); return x + .85;
  }

  /* ------------------------------------------------------------------ Zeichnung */
  const ELFENBEIN = ['#f4edda', '#ded4bb', '#b3a88c'], SCHWARZ = ['#50565a', '#25282b', '#141618'], NICKEL = ['#f3f5f5', '#c2c9cc', '#87919a'], ROT = ['#ee7a63', '#cf3c2b', '#8e2118'], HOLZ = ['#c57f4f', '#95532f', '#5f311b'], PAPIER = ['#fffdf6', '#f9f1dd', '#dbcda9'];
  const n1 = x => +x.toFixed(1);
  /* Kasten mit Lichtkante oben links und Schattenfläche unten rechts */
  const kasten = (x, y, w, h, r, [hell, grund, tief], l = 2, s = 4) => `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${r}" fill="${tief}"/><rect x="${n1(x)}" y="${n1(y)}" width="${n1(w - s)}" height="${n1(h - s)}" rx="${r}" fill="${hell}"/><rect x="${n1(x + l)}" y="${n1(y + l)}" width="${n1(w - s - l)}" height="${n1(h - s - l)}" rx="${Math.max(0, r - 1)}" fill="${grund}"/>`;
  const schraube = (x, y, r = 5, w = 35) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${NICKEL[2]}"/><circle cx="${x - .7}" cy="${y - .7}" r="${r - 1}" fill="${NICKEL[1]}"/><path d="M${x - r + 1.5} ${y}H${x + r - 1.5}" stroke="#5c656b" stroke-width="1.6" transform="rotate(${w} ${x} ${y})"/>`;
  const fokus = (x, y, w, h, r = 6) => `<rect class="fokus" x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${r}" fill="none" stroke="#ffc400" stroke-width="3.5"/>`;
  const rund = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;

  /* Zwei Anordnungen derselben Maschine: breit ganz, auf dem Telefon näher heran und links angeschnitten.
     p ist das Raster der Hebel, q das der Resultatstellen. Auf dem Telefon sind die Stellen schmaler, damit alle zehn in jeder Schlittenstellung zu sehen sind. */
  const BREIT = { b: 740, h: 530, p: 46, x0: 462, q: 46, xr: 462, links: 8, rechts: 540, oben: 200, dach: 14, tafel: [209, 200], fenster: [218, 33, 25], schlitz: [272, 13.9], ziffer: 13,
    schlitten: [418, 62], walze: [427, 43, 34], sockel: [480, 32], grund: 522, kurbel: { x: 572, y: 302, rx: 42, ry: 86, sh: 15, l: 72, d: 31 },
    zaehler: { x: 34, y: 236, p: 30, h: 38, fs: 26 }, plus: [493, 224], minus: [493, 334], taste: 48, wippe: [596, 482, 48, 34], glocke: [72, 186, 1.15],
    loesch: { umd: [64, 378, 44], ein: [148, 378, 44], res: null }, zettel: [150, 8, 344, 200] };
  const SCHMAL = { b: 360, h: 474, p: 44, x0: 248, q: 25, xr: 243, links: -420, rechts: 276, oben: 86, dach: 8, tafel: [150, 188], fenster: [156, 29, 22], schlitz: [204, 13.7], ziffer: 12.5,
    schlitten: [345, 64], walze: [355, 43, 27], sockel: [409, 50], grund: 466, kurbel: { x: 291, y: 249, rx: 24, ry: 70, sh: 10, l: 56, d: 32 },
    zaehler: { x: 8, y: 98, p: 23, h: 32, fs: 21 }, plus: [313, 91], minus: [265, 91], taste: 44, wippe: [268, 412, 44, 44], glocke: [332, 77, .8],
    loesch: { umd: [150, 132, 30], ein: [195, 132, 30], res: [240, 132, 30] }, zettel: [8, 4, 300, 100] };

  const streifen = (n, x, y, p, h, fs, name, farbe = '#f6f2e6') => {                     // Ziffernräder hinter einem Fenster, Stelle 0 rechts
    let s = `<clipPath id="${P}${name}"><rect x="${n1(x)}" y="${y}" width="${n1(n * p)}" height="${h}" rx="3"/></clipPath><g class="walzen" clip-path="url(#${P}${name})"><rect x="${n1(x)}" y="${y}" width="${n1(n * p)}" height="${h}" fill="#17191b"/>`;
    for (let i = 0; i < n; i++) { const cx = x + (n - 1 - i + .5) * p;
      s += `<rect x="${n1(cx - p / 2 + 2)}" y="${y}" width="${n1(p - 4)}" height="${h}" fill="#2c3033"/><g data-w="${name}${i}">`;
      for (let z = -1; z < 11; z++) s += `<text x="${n1(cx)}" y="${n1(y + h / 2 + fs * .35 + z * h)}" font-size="${fs}" font-weight="650" text-anchor="middle" fill="${farbe}">${(z + 10) % 10}</text>`;
      s += '</g>'; }
    return s + `<rect x="${n1(x)}" y="${y}" width="${n1(n * p)}" height="${n1(h * .16)}" fill="#000" opacity=".42"/><rect x="${n1(x)}" y="${n1(y + h * .87)}" width="${n1(n * p)}" height="${n1(h * .13)}" fill="#000" opacity=".3"/></g>`;
  };
  const loeschhebel = (name, [x, y, l], text) => `<g class="loesch" data-n="${name}" role="button" tabindex="0" aria-label="${text}"><rect x="${x - (l > 40 ? 33 : 24)}" y="${y - l - 12}" width="${l > 40 ? 66 : 48}" height="${l + 24}" fill="transparent"/>
      <rect x="${x - 13}" y="${y - 9}" width="26" height="18" rx="5" fill="${ELFENBEIN[2]}"/><g class="hebelarm" data-x="${x}" data-y="${y}"><path d="M${x - 3.6} ${y}L${x - 2.6} ${y - l}H${x + 2.6}L${x + 3.6} ${y}Z" fill="${NICKEL[2]}"/><path d="M${x - 3.6} ${y}L${x - 2.6} ${y - l}H${x}V${y}Z" fill="${NICKEL[0]}"/>
      <circle cx="${x}" cy="${y - l}" r="9.5" fill="${ROT[2]}"/><circle cx="${x - 1}" cy="${y - l - 1}" r="8.3" fill="${ROT[1]}"/><path d="M${x - 6} ${y - l - 1}a5.5 5.5 0 0 1 5-5" fill="none" stroke="${ROT[0]}" stroke-width="2.4" stroke-linecap="round"/></g>${schraube(x, y, 6, 20)}${fokus(x - 21, y - l - 13, 42, l + 26)}</g>`;

  function maschineSvg(L) {
    const { p, x0, q, xr, links, rechts, oben, dach } = L, [ty, th] = L.tafel, tl = x0 - (HEBEL - 1) * p - p / 2 - 6, tb = HEBEL * p + 12, [sy, sh] = L.schlitten, [fy, fh, ffs] = L.fenster, [zy, zd] = L.schlitz, [wy, wh, wfs] = L.walze, [by, bh] = L.sockel, Z = L.zaehler, schmal = L === SCHMAL, K = L.kurbel;
    const br = rechts - links, rand = schmal ? 5 : 10, sl = xr - (STELLEN - .5) * q - rand, sb = STELLEN * q + 2 * rand;
    let s = '';
    /* Kontaktschatten, Zettel, Glocke */
    s += `<path d="M${links + 14} ${L.grund - 6}H${rechts + 70}L${rechts + (schmal ? 84 : 176)} ${L.grund + 4}H${links + 40}Z" fill="rgba(0,0,0,.22)"/><g class="blatt" role="button" tabindex="0"></g>`;
    { const [gx, gy, f] = L.glocke; s += `<g transform="translate(${gx} ${gy}) scale(${f})"><g class="glocke"><path d="M-3-18h6v-5h-6z" fill="${NICKEL[2]}"/><path d="M-20 0a20 19 0 0 1 40 0z" fill="${NICKEL[2]}"/><path d="M-20 0a20 19 0 0 1 32-15c-6 3-8 9-8 15z" fill="${NICKEL[1]}"/><path d="M-15-3a15 14 0 0 1 9-11" fill="none" stroke="${NICKEL[0]}" stroke-width="3" stroke-linecap="round"/></g><rect x="-22" y="-1" width="44" height="4" fill="${NICKEL[2]}"/></g>`; }
    /* Gehäuse: Dach, rechte Seite, Front */
    s += `<path d="M${links + 14} ${oben + 4}L${links + 24} ${oben - dach}H${rechts + 8}L${rechts} ${oben + 4}Z" fill="${ELFENBEIN[0]}"/><path d="M${rechts - 12} ${oben + 2}L${rechts + 8} ${oben - dach}L${rechts + 16} ${oben + 4}V${by + bh - 12}L${rechts - 6} ${by + bh}Z" fill="#8e8469"/>`;
    s += `<clipPath id="${P}rumpf"><path d="${rund(links, oben, br, by + bh - oben, 14)}"/></clipPath><g clip-path="url(#${P}rumpf)"><rect x="${links}" y="${oben}" width="${br}" height="${by + bh - oben}" fill="${ELFENBEIN[2]}"/><rect x="${links}" y="${oben}" width="${br - 7}" height="${sy - oben}" fill="${ELFENBEIN[0]}"/><rect x="${links + 3}" y="${oben + 3}" width="${br - 10}" height="${sy - oben}" fill="url(#${P}front)"/>
      <rect x="${links}" y="${sy - 8}" width="${br}" height="${by - sy + 8}" fill="#6f6750"/><rect x="${links}" y="${sy - 8}" width="${br}" height="7" fill="#4d4737"/><path d="M${links} ${by - 9}H${rechts}" stroke="#4d4737" stroke-width="6" stroke-dasharray="3 4"/>
      <rect x="${links}" y="${by}" width="${br}" height="${bh}" fill="${ELFENBEIN[2]}"/><rect x="${links}" y="${by}" width="${br - 7}" height="${bh - 9}" fill="${ELFENBEIN[1]}"/><rect x="${links}" y="${by}" width="${br - 7}" height="2.5" fill="${ELFENBEIN[0]}"/></g>`;
    for (const x of schmal ? [40, 226] : [40, 478]) s += `<rect x="${x - 21}" y="${by + bh}" width="42" height="${L.grund - by - bh}" rx="2" fill="#1a1c1e"/>`;
    s += schmal ? schraube(18, by + 24, 6, 60) + schraube(250, by + 24, 6, 15) : schraube(24, 218, 5) + schraube(24, 400, 5, 80) + schraube(24, by + 14, 5, 15) + schraube(520, by + 14, 5, 60);
    s += `<text x="${schmal ? 134 : 262}" y="${by + (schmal ? 30 : 18)}" font-size="13" font-weight="600" text-anchor="middle" fill="#4c4636">Schlitten ziehen</text>`;
    /* Umdrehungszählwerk */
    s += kasten(Z.x - 7, Z.y - 7, ZAEHLER * Z.p + 14, Z.h + 14, 5, ['#8e9599', '#3a3f43', '#191b1d'], 2, 2) + streifen(ZAEHLER, Z.x, Z.y, Z.p, Z.h, Z.fs, 'u') + `<path class="zeiger" d="M-6-8H6L0 1Z" fill="${ROT[1]}"/>`;
    if (!schmal) s += `<text x="${Z.x + ZAEHLER * Z.p / 2}" y="${Z.y + Z.h + 26}" font-size="13" font-weight="600" text-anchor="middle" fill="#4c4636">Umdrehungen</text>`;
    s += loeschhebel('umd', L.loesch.umd, 'Umdrehungszählwerk löschen') + loeschhebel('ein', L.loesch.ein, 'Einstellhebel auf null stellen');
    if (schmal) s += loeschhebel('res', L.loesch.res, 'Resultatwerk löschen');
    else s += [['umd', 'Zähler'], ['ein', 'Hebel']].map(([n, t]) => `<text x="${L.loesch[n][0]}" y="${L.loesch[n][1] + 24}" font-size="13" font-weight="600" text-anchor="middle" fill="#4c4636">${t}</text>`).join('');
    if (schmal) s += [['umd', 'Zähler'], ['ein', 'Hebel'], ['res', 'Resultat']].map(([n, t]) => `<text x="${L.loesch[n][0]}" y="148" font-size="11" font-weight="650" text-anchor="middle" fill="#4c4636" style="font-stretch:80%">${t}</text>`).join('');
    /* Einstellwerk: schwarze Tafel mit Schlitzen, Ziffern und Hebeln */
    s += kasten(tl, ty, tb, th, 7, SCHWARZ, 2, 3) + `<rect x="${tl + 3}" y="${zy + zd * 2.2}" width="${tb - 7}" height="${zd * 2.6}" fill="#fff" opacity=".045"/>` + streifen(HEBEL, x0 - (HEBEL - .5) * p, fy, p, fh, ffs, 'e', '#ffd766');
    for (let c = HEBEL - 1; c >= 0; c--) {
      const x = x0 - c * p; let zz = '';
      for (let z = 0; z < 10; z++) zz += `<text x="${x - 15.5}" y="${n1(zy + z * zd + L.ziffer * .35)}" font-size="${L.ziffer}" font-weight="550" text-anchor="middle" fill="#d9d4c4">${z}</text>`;
      s += `<g class="spalte" data-c="${c}" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="9" aria-label="Einstellhebel ${['Einer', 'Zehner', 'Hunderter', 'Tausender', 'Zehntausender', 'Hunderttausender'][c]}"><rect x="${x - p / 2}" y="${zy - 16}" width="${p}" height="${n1(9 * zd + 32)}" fill="transparent"/>
        <rect x="${x - 4}" y="${zy - 9}" width="8" height="${n1(9 * zd + 18)}" rx="4" fill="#0b0c0d"/><path d="M${x + 4.8} ${zy - 5}V${n1(zy + 9 * zd + 5)}" stroke="#4a5054" stroke-width="1.6"/>${zz}
        <g class="hebel" data-c="${c}"><rect x="${x - 7}" y="${zy + 1}" width="25" height="12" rx="4" fill="#000" opacity=".45"/>${kasten(x - 10, zy - 7.5, 25, 15, 4, NICKEL, 2, 3)}<path d="M${x - 5} ${zy - .8}H${x + 8}" stroke="${NICKEL[2]}" stroke-width="2"/></g>${fokus(x - p / 2 + 2, zy - 15, p - 4, 9 * zd + 30, 5)}</g>`;
    }
    /* Schlitten mit Resultatwerk */
    s += `<g class="schlitten" role="slider" tabindex="0" aria-label="Schlitten" aria-valuemin="1" aria-valuemax="${SCHUEBE + 1}"><rect x="${sl}" y="${sy - 2}" width="${sb + (schmal ? 0 : 44)}" height="${sh + 4}" fill="transparent"/>
      ${schmal ? '' : kasten(sl + sb - 8, sy + 6, 50, sh - 10, 6, ELFENBEIN, 2, 4)}${kasten(sl, sy, sb, sh, 6, ELFENBEIN, 2.5, 4)}${streifen(STELLEN, xr - (STELLEN - .5) * q, wy, q, wh, wfs, 'r')}
      ${[3, 6].map(i => `<path d="M${xr - i * q + q / 2 - 5} ${wy + wh + 1}h10v5l-5 5-5-5z" fill="#d49a2a"/>`).join('')}${fokus(sl - 2, sy - 3, sb + 4, sh + 6, 8)}${schmal ? '' : loeschhebel('res', [sl + sb + 17, sy + sh - 14, 32], 'Resultatwerk löschen')}</g>`;
    s += `<path d="M${xr - 7} ${sy - 7}h14l-7 9z" fill="${ROT[1]}" pointer-events="none"/>`;
    /* Schlittenwippe rechts unten, Drehrichtungstafeln, Kurbel */
    { const [x, y, b, h] = L.wippe, m = x + b; s += `<path d="M${rechts - 10} ${by + 8}H${m}V${by + (schmal ? 38 : 24)}H${rechts - 10}Z" fill="#8e8469"/><g class="wippenbild" data-x="${m}" data-y="${y + h / 2}">${kasten(x + 1, y + 3, 2 * b - 2, h - 6, 8, NICKEL, 2, 4)}</g>`;
      s += [[-1, 'links', x], [1, 'rechts', m]].map(([d, t, a]) => `<g class="wippe" data-d="${d}" role="button" tabindex="0" aria-label="Schlitten eine Stelle nach ${t}"><rect x="${a}" y="${y - (schmal ? 0 : 6)}" width="${b}" height="${schmal ? h : 46}" fill="transparent"/><path transform="translate(${a + b / 2} ${y + h / 2 - 1}) scale(${d} 1)" d="M-6-8L7 0-6 8Z" fill="#2b2f32"/>${fokus(a + 1, y + 1, b - 2, h - 2, 8)}</g>`).join('') + `<path d="M${m} ${y + 6}V${y + h - 9}" stroke="${NICKEL[2]}" stroke-width="2"/>`; }
    if (!schmal) s += `<path d="M96 330l9-5M101 334l12-7M170 322l7-4" stroke="${ELFENBEIN[2]}" stroke-width="1.400"/>`;
    if (schmal) s += kasten(260, 77, 100, 71, 8, ELFENBEIN, 2, 4);
    for (const [d, [x, y]] of [[1, L.plus], [-1, L.minus]]) { const t = L.taste, c = t / 2;
      s += `<g class="richtung" data-d="${d}" role="button" tabindex="0" aria-label="${d > 0 ? 'Einmal vorwärts kurbeln, addieren' : 'Einmal rückwärts kurbeln, abziehen'}"><rect x="${x}" y="${y}" width="${t}" height="${t}" fill="transparent"/>${kasten(x + 3, y + 3, t - 6, t - 6, 7, d > 0 ? SCHWARZ : ELFENBEIN, 2, 3)}
        <g transform="translate(${x + c - 1} ${y + c - 1}) scale(${d} 1)" fill="none" stroke="${d > 0 ? '#f4edda' : '#2b2f32'}" stroke-width="2.6" stroke-linecap="round"><path d="M-8 11.5A14 14 0 1 1 9 10.5"/><path d="M14.5 8.5L8.6 11 7.6 4.8" stroke-linejoin="round"/></g><path d="M${x + c - 6} ${y + c - 1}h10${d > 0 ? 'm-5-5v10' : ''}" stroke="${d > 0 ? '#ffd766' : ROT[1]}" stroke-width="3" fill="none"/>${fokus(x + 1, y + 1, t - 2, t - 2, 8)}</g>`; }
    s += `<rect x="${rechts + 2}" y="${K.y - 22}" width="13" height="44" rx="5" fill="#6d6550"/><rect x="${rechts + 6}" y="${K.y - 10}" width="${K.x - rechts}" height="20" rx="4" fill="${NICKEL[2]}"/><rect x="${rechts + 6}" y="${K.y - 10}" width="${K.x - rechts}" height="9" fill="${NICKEL[0]}"/>`;
    s += `<g class="arm"></g><g class="griff" role="button" tabindex="0" aria-label="Kurbel. Pfeil nach rechts dreht vorwärts und addiert, Pfeil nach links dreht rückwärts und zieht ab.">
      <rect x="-24" y="${-K.d / 2 - 9}" width="${K.l + 32}" height="${K.d + 18}" fill="transparent"/><rect x="0" y="-5" width="16" height="10" fill="${NICKEL[2]}"/><path d="M12 ${-K.d / 2 + 5}Q${K.l * .5} ${-K.d / 2 - 3} ${K.l - 5} ${-K.d / 2 + 2}Q${K.l + 3} 0 ${K.l - 5} ${K.d / 2 - 2}Q${K.l * .5} ${K.d / 2 + 3} 12 ${K.d / 2 - 5}Q8 0 12 ${-K.d / 2 + 5}Z" fill="${HOLZ[2]}"/><path d="M12 ${-K.d / 2 + 5}Q${K.l * .5} ${-K.d / 2 - 3} ${K.l - 5} ${-K.d / 2 + 2}Q${K.l - 1} -4 ${K.l - 2} ${K.d * .14}Q${K.l * .5} ${K.d * .26} 11 ${K.d * .1}Q9 -3 12 ${-K.d / 2 + 5}Z" fill="${HOLZ[1]}"/><path d="M17 ${-K.d / 2 + 7}Q${K.l * .5} ${-K.d / 2 + 1} ${K.l - 10} ${-K.d / 2 + 5}" stroke="${HOLZ[0]}" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M${K.l * .34} ${-K.d / 2 + 1}q-3 ${K.d / 2} 0 ${K.d - 2}" stroke="${HOLZ[2]}" stroke-width="2" fill="none"/>${fokus(-10, -K.d / 2 - 6, K.l + 16, K.d + 12, 12)}</g>`;
    return `<defs><linearGradient id="${P}front" x1="0" y1="0" x2="0" y2="1"><stop offset=".1" stop-color="#e6dcc5"/><stop offset="1" stop-color="#d3c8ad"/></linearGradient></defs>` + s;
  }

  const MINI = (() => {
    const z = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" fill="#f6f2e6"/>`;
    let s = `<path d="M26 194H196L226 200H36Z" fill="rgba(0,0,0,.2)"/><path d="M66 78L60 22l74-6 6 62z" fill="${PAPIER[1]}"/><path d="M134 16l6 62h-7l-6-61.500z" fill="${PAPIER[2]}"/><path d="M72 36l40-3M73 48l46-4M75 60l30-2" stroke="#8b8069" stroke-width="4"/>`;
    s += `<path d="M20 72L26 62H176L170 72Z" fill="${ELFENBEIN[0]}"/><path d="M166 74L176 62 180 72V184L166 192Z" fill="#8e8469"/>` + kasten(14, 70, 158, 122, 7, ELFENBEIN, 2.5, 5) + `<rect x="14" y="148" width="158" height="28" fill="#6f6750"/>`;
    s += kasten(66, 78, 96, 66, 4, SCHWARZ, 2, 2);
    [2, 5, 1, 4, 3].forEach((h, i) => { const x = 77 + i * 18.5; s += `<rect x="${x - 2.5}" y="84" width="5" height="54" rx="2.500" fill="#090a0b"/>` + kasten(x - 7, 84 + h * 7.5, 15, 10, 2.5, NICKEL, 1.5, 2); });
    s += kasten(22, 82, 36, 18, 2.5, SCHWARZ, 1.5, 1.5) + [26, 34, 42, 50].map(x => z(x, 86, 5, 9)).join('');
    s += `<path d="M30 138L32 116h4l2 22z" fill="${NICKEL[2]}"/><circle cx="34" cy="114" r="6.500" fill="${ROT[1]}"/>`;
    s += kasten(8, 148, 176, 30, 4, ELFENBEIN, 2, 3) + `<rect x="14" y="153" width="160" height="18" rx="2" fill="#17191b"/>` + [0, 1, 2, 3, 4, 5, 6, 7].map(i => z(20 + i * 19.6, 156, 11, 12)).join('');
    s += `<rect x="24" y="191" width="26" height="9" fill="#1a1c1e"/><rect x="132" y="191" width="26" height="9" fill="#1a1c1e"/>`;
    s += `<rect x="176" y="102" width="16" height="12" fill="${NICKEL[2]}"/><path d="M185 112L192 60h9L198 112Z" fill="${NICKEL[2]}"/><path d="M185 112L192 60h4.500L191 112Z" fill="${NICKEL[0]}"/><circle cx="191.500" cy="109" r="8.500" fill="${NICKEL[1]}"/>`;
    s += `<rect x="196" y="47" width="36" height="21" rx="8" fill="${HOLZ[2]}"/><rect x="196" y="47" width="34" height="15" rx="7" fill="${HOLZ[1]}"/><path d="M203 51.500h20" stroke="${HOLZ[0]}" stroke-width="2.500" stroke-linecap="round"/>`;
    return `<svg viewBox="0 0 240 200" aria-hidden="true">${s}</svg>`;
  })();

  /* ------------------------------------------------------------------ Rechenzettel: jede Aufgabe ist eine Folge von Schritten, die er am Stand der Maschine abhakt */
  const ZUVIEL = 'Einmal zu viel. Dreh 1-mal vorwärts.';
  const AUFGABEN = [
    { titel: '27 × 14', loesung: '378', ergebnis: 'Fertig: 378. Im Zählwerk steht die 14.',
      schritte: ['Rote Hebel ziehen: alles auf null.', 'Stell 27 ein.', 'Kurble 4-mal vorwärts.', 'Schieb den Schlitten eins nach rechts.', 'Kurble noch 1-mal vorwärts.'],
      wo(s) {
        if (s.r === 378 && s.u === 14) return [5];
        if (s.wert !== 27 * s.u) return [0];
        if (s.e !== 27) return [1, s.u ? 'Stell wieder 27 ein.' : 0];
        if (s.u === 4) return s.schub === 1 ? [4] : [3, s.schub > 1 ? 'Schieb den Schlitten auf die zweite Stelle.' : 0];
        if (s.schub) return [2, 'Schieb den Schlitten ganz nach links.'];
        return [2, s.u > 4 ? 'Eine zu viel: Dreh 1-mal rückwärts.' : s.u ? `Kurble noch ${4 - s.u}-mal vorwärts.` : 0];
      } },
    { titel: '378 : 14', loesung: '27', ergebnis: 'Fertig: 27, abgelesen im Zählwerk.',
      schritte: ['Bring 378 ins Resultatwerk.', 'Lösch den Zähler, stell 14 ein.', 'Schieb den Schlitten eins nach rechts.', 'Kurble rückwärts, solange es geht.', 'Schlitten zurück, rückwärts bis null.'],
      wo(s) {
        const passt = s.e === 14 && s.wert === 378 - 14 * s.u;
        if (passt && s.u === 27) return [5];
        if (passt && s.u) return [s.u > 19 && s.u < 30 ? 4 : 3, s.stock ? (s.wert < -14 * 10 ** s.schub ? 'Zu weit: Dreh vorwärts bis über null.' : ZUVIEL) : s.u === 20 && !s.schub ? 'Kurble rückwärts bis null.' : 0];
        if (s.r === 378) return s.e === 14 && !s.u ? [s.schub === 1 ? 3 : 2] : [1, s.e === 14 ? 'Lösch den Zähler.' : !s.u ? 'Stell 14 ein.' : 0];
        return [0, s.r || s.u || s.schub ? 'Alles auf null, Schlitten nach links.' : s.e === 378 ? 'Kurble 1-mal vorwärts.' : 'Stell 378 ein.'];
      } },
    { titel: '99\u00a0999 + 1', loesung: '100\u00a0000', ergebnis: 'Fertig: Ein Übertrag stößt den nächsten an.',
      schritte: ['Alles auf null, Schlitten nach links.', 'Stell 99\u00a0999 ein, kurble 1-mal vorwärts.', 'Lösch die Hebel, stell 1 ein.', 'Zieh die Kurbel ganz langsam herum.'],
      wo(s) {
        if (s.r === 100000) return [4];
        if (s.schub || (s.r && s.r !== 99999)) return [0];
        return !s.r ? [1, s.e === 99999 ? 'Kurble 1-mal vorwärts.' : s.e ? 'Stell 99\u00a0999 ein.' : 0] : s.e === 1 ? [3] : [2];
      } },
    { frei: true }
  ];

  /* ------------------------------------------------------------------ Aufbau */
  function aufbau(buehne, k) {
    const ruhig = matchMedia('(prefers-reduced-motion:reduce)');
    buehne.innerHTML = '<div class="szene"><svg role="group" aria-label="Rechenmaschine mit Einstellhebeln, Kurbel und Schlitten"></svg><p class="ansage" role="status"></p></div>';
    const szene = buehne.firstElementChild, svg = szene.firstElementChild, ansage = szene.lastElementChild;
    let L = null, dx = 0, E = {};

    /* Stand der Maschine in Grundstellung; Stelle 0 ist die Einerstelle */
    let z = { ein: Array(HEBEL).fill(0), res: Array(STELLEN).fill(0), umd: Array(ZAEHLER).fill(0), schub: 0, sinn: 0, stock: 0 };                         // stock: wie oft das Resultatwerk über (+) oder unter (−) seinen Rand gelaufen ist
    let gang = null, folgt = null, offen = 0, halten = 0, zug = null, fertigRuf = null;           // laufende Umdrehung, die nächste, wartende Umdrehungen, gehaltene Taste, Hand an der Kurbel
    let hebelLage = z.ein.slice(), schubLage = 0, schieb = null, stell = null, rueckfall = null, wippt = 0, glockeBis = 0;
    const loesch = { ein: null, umd: null, res: null }, stufen = [];
    let laeuft = false, blatt = 0, streife = [], letzterTon = 0;

    /* ----- Ton: Solange der Browser den Ton noch nicht freigibt, nicht alles aufstauen ----- */
    const darf = () => { if (k.ctx.state === 'running') return true; const n = performance.now(); if (n - letzterTon < 150) return false; letzterTon = n; return true; };
    const ton = (name, pegel, o = {}) => { if (darf()) klang(k, k.jetzt + .008 + (o.spaeter || 0), name, pegel, o); };

    /* ----- Anordnung ----- */
    function layout() {
      const w = buehne.clientWidth || 665, schmal = w <= 480, neu = schmal ? SCHMAL : BREIT, voll = schmal ? Math.max(360, innerWidth) : 740;
      if (neu !== L) { L = neu; szene.classList.toggle('schmal', schmal); svg.innerHTML = `<g class="alles">${maschineSvg(L)}</g>`; sammeln(); binden(); }
      dx = voll - L.b; svg.setAttribute('viewBox', `0 0 ${voll} ${L.h}`); svg.firstElementChild.setAttribute('transform', `translate(${dx} 0)`);
      zettel(); zeichne(true);
    }
    function sammeln() {
      const $ = s => svg.querySelector(s), $$ = s => [...svg.querySelectorAll(s)];
      E = { griff: $('.griff'), arm: $('.arm'), schlitten: $('.schlitten'), blatt: $('.blatt'), zeiger: $('.zeiger'), glocke: $('.glocke'), wippe: $('.wippenbild'), spalten: $$('.spalte'), hebel: [], w: {}, l: {}, alt: {} };
      $$('.hebel').forEach(h => E.hebel[+h.dataset.c] = h); $$('[data-w]').forEach(g => E.w[g.dataset.w] = g); $$('.loesch').forEach(g => E.l[g.dataset.n] = g.querySelector('.hebelarm'));
    }
    const punkt = e => { const r = svg.getBoundingClientRect(), f = (L.b + dx) / r.width; return { x: (e.clientX - r.left) * f - dx, y: (e.clientY - r.top) * f }; };
    const setze = (el, key, wert) => { if (E.alt[key] !== wert) { E.alt[key] = wert; el.setAttribute('transform', wert); } };

    /* ----- Bild ----- */
    const kurbelpunkt = a => { const K = L.kurbel, r = a * Math.PI / 180; return { x: K.x - K.rx * Math.sin(r), y: K.y + K.ry * Math.cos(r) + K.sh * Math.sin(r) }; };
    const winkel = () => gang ? gang.phi * gang.plan.dir : 0;
    function zeichne(alles) {
      if (alles) E.alt = {};
      const K = L.kurbel, e = kurbelpunkt(winkel()), hoehe = { e: L.fenster[1], u: L.zaehler.h, r: L.walze[1] };
      const rolle = (name, i, wert) => setze(E.w[name + i], name + i, `translate(0 ${(-(((wert % 10) + 10) % 10) * hoehe[name]).toFixed(1)})`);
      /* Kurbelarm */
      const lx = e.x - K.x, ly = e.y - K.y, len = Math.hypot(lx, ly) || 1, nx = -ly / len, ny = lx / len, q = (x, y, s) => `${n1(x + nx * s)} ${n1(y + ny * s)}`, key = n1(e.x) + ',' + n1(e.y), licht = nx + ny < 0 ? 1 : -1;
      if (E.alt.arm !== key) { E.alt.arm = key;
        E.arm.innerHTML = `<path d="M${q(K.x, K.y, 9)}L${q(e.x, e.y, 6.5)}L${q(e.x, e.y, -6.5)}L${q(K.x, K.y, -9)}Z" fill="${NICKEL[2]}"/><path d="M${q(K.x, K.y, 9 * licht)}L${q(e.x, e.y, 6.5 * licht)}L${q(e.x, e.y, -1 * licht)}L${q(K.x, K.y, -1 * licht)}Z" fill="${NICKEL[1]}"/><path d="M${q(K.x, K.y, 8 * licht)}L${q(e.x, e.y, 5.5 * licht)}" stroke="${NICKEL[0]}" stroke-width="2.4"/>
          <ellipse cx="${K.x}" cy="${K.y}" rx="11" ry="15" fill="${NICKEL[2]}"/><ellipse cx="${K.x - 1.5}" cy="${K.y - 1.5}" rx="9.5" ry="13" fill="${NICKEL[1]}"/><ellipse cx="${K.x}" cy="${K.y}" rx="4" ry="5.500" fill="#5c656b"/><ellipse cx="${n1(e.x)}" cy="${n1(e.y)}" rx="8" ry="11" fill="${NICKEL[2]}"/><ellipse cx="${n1(e.x - 1)}" cy="${n1(e.y - 1)}" rx="7" ry="9.500" fill="${NICKEL[0]}"/>`; }
      setze(E.griff, 'griff', `translate(${n1(e.x)} ${n1(e.y)})`);
      /* Ziffernräder */
      const v = gang ? gang.plan.von : z, lr = loesch.res, lu = loesch.umd;
      for (let i = 0; i < STELLEN; i++) rolle('r', i, lr && lr.vor ? Math.min(lr.vor[i], rest(lr.p)) : v.res[i] + (gang ? gang.plan.dir * gedreht(gang.plan.rs[i], gang.phi) : 0));
      for (let i = 0; i < ZAEHLER; i++) rolle('u', i, lu && lu.vor ? Math.min(lu.vor[i], rest(lu.p)) : v.umd[i] + (gang ? gang.plan.us_s * gedreht(gang.plan.us[i], gang.phi) : 0));
      for (let c = 0; c < HEBEL; c++) { rolle('e', c, hebelLage[c]); setze(E.hebel[c], 'h' + c, `translate(0 ${(hebelLage[c] * L.schlitz[1]).toFixed(1)})`); }
      /* Schlitten, Zeiger, Löschhebel, Wippe, Glocke */
      setze(E.schlitten, 'schlitten', `translate(${(schubLage * L.q).toFixed(1)} 0)`);
      setze(E.zeiger, 'zeiger', `translate(${n1(L.zaehler.x + (ZAEHLER - .5 - schubLage) * L.zaehler.p)} ${L.zaehler.y - 1})`);
      for (const n in loesch) { const a = E.l[n]; setze(a, 'l' + n, `rotate(${((loesch[n] ? loesch[n].p : 0) * 74).toFixed(1)} ${a.dataset.x} ${a.dataset.y})`); }
      setze(E.wippe, 'wippe', `rotate(${wippt * 5} ${E.wippe.dataset.x} ${E.wippe.dataset.y})`);
      const g = glockeBis - performance.now(); setze(E.glocke, 'glocke', g > 0 && !ruhig.matches ? `translate(${(Math.sin(g / 7) * g / 420).toFixed(1)} 0)` : '');
    }
    function los() { if (laeuft) return; laeuft = true; k.bild((s, d) => { const w = schritt(Math.min(d, .05)); zeichne(); return laeuft = w; }); }

    /* ----- Ein Bild weiter. Hände bewegen sich in Echtzeit, selbst laufende Teile auf der hörbaren Audio-Uhr. ----- */
    function schritt(dt) {
      let an = false; const jetzt = performance.now();
      if (gang && gang.auto) { laufen(); an = true; } else if (zug) { ziehen(dt); an = true; }
      if (rueckfall && gang) { gang.phi = Math.max(0, gang.phi - 220 * dt); an = true; if (!gang.phi) { gang = rueckfall = null; ton('los', .1); } }
      if (stufen.length) { stufen.slice().forEach(s => { if (s.schritt(dt) === false) stufen.splice(stufen.indexOf(s), 1); }); an = true; }
      return an || jetzt < glockeBis || !!gang;
    }

    /* ----- Kurbel, von selbst: Der ganze Umlauf wird im Voraus vertont, das Bild folgt der Hörzeit ----- */
    function anlassen(v, dir, t0, T, { plan = umlauf(v, dir), u0 = 0, kette = false } = {}) { dreheKlang(k, plan, t0, T, u0, kette); return { plan, auto: true, t0, T, u0, t1: t0 + (1 - u0) * T, phi: weg(u0) * 360, seit: performance.now() }; }
    const naechste = () => { if (offen) { const d = Math.sign(offen); offen -= d; return d; } return halten; };
    function laufen() {
      const t = k.hoerzeit;
      if (!folgt && !zug && k.jetzt > gang.t1 - .1) { const d = naechste(); if (d) folgt = anlassen(gang.plan.nach, d, Math.max(gang.t1, k.jetzt + .01), halten ? .54 : .6 * zuf(.97, 1.03), { kette: true }); else if (!gang.riegel) { gang.riegel = true; riegel(k, Math.max(gang.t1, k.jetzt) + .03); } }
      if (t >= gang.t1 || (k.ctx.state !== 'running' && performance.now() - gang.seit > 900)) return daheim();
      gang.phi = weg(klemme(gang.u0 + (t - gang.t0) / gang.T, 0, 1)) * 360; laeutet();
    }
    function laeutet() { if (gang.plan.glocke && !gang.gelaeutet && gang.phi >= gang.plan.ev.find(e => e.art === 'glocke').g) { gang.gelaeutet = true; glockeBis = performance.now() + 900; } }
    function daheim() {                                                         // Umdrehung vollendet, die Kurbel rastet ein
      const p = gang.plan; if (p.glocke) laeutet(); z = p.nach; gang = folgt; folgt = null; notiere(p);
      if (zug) { zug.kette = true; zug.ziel -= 360 * p.dir; if (!gang && zug.wartet) { zug.wartet = false; zug.ziel = 0; } }
      melde(p); if (!gang) { const d = zug ? 0 : naechste(); if (d) gang = anlassen(z, d, k.jetzt + .012, .6, { kette: true }); else if (fertigRuf) { const f = fertigRuf; fertigRuf = null; f(); } }
    }
    function drehe(dir) {                                                       // eine Umdrehung bestellen
      if (schieb || Object.values(loesch).some(l => l && l.zieht)) return ton('block', .2);
      if (gesperrt()) return void k.nach(.06, () => drehe(dir));               // der Schlitten rastet noch ein, die Hand wartet kurz
      if (gang) { if (gang.auto || zug) { if (Math.abs(offen + dir) < 13) offen += dir; } else auslaufen(); return los(); }
      stellen(); gang = anlassen(z, dir, k.jetzt + .012, .7 * zuf(.97, 1.03)); los();
    }
    function auslaufen(T = .66) { if (!gang || gang.auto) return; rueckfall = null; gang = anlassen(z, 0, k.jetzt + .012, T, { plan: gang.plan, u0: umkehr(klemme(gang.phi / 360, 0, .999)) }); los(); }
    const gesperrt = () => !!schieb || Object.values(loesch).some(Boolean) || Math.abs(schubLage - Math.round(schubLage)) > .01;

    /* ----- Kurbel in der Hand: folgt dem Finger im Kreis. Ist eine Drehung begonnen, geht es nur noch vorwärts. ----- */
    function fingerwinkel(p) { const K = L.kurbel, s = (K.x - (p.x - zug.ox)) / K.rx, c = (p.y - zug.oy - K.y - K.sh * s) / K.ry; zug.quer = Math.abs(s) * K.rx; return Math.hypot(s, c) < .3 ? null : Math.atan2(s, c) * 180 / Math.PI; }
    function ziehen(dt) {
      if (zug.wartet) return;
      if (!gang) { if (Math.abs(zug.ziel) < 3 || (zug.quer < 5 && Math.abs(zug.ziel) < 140)) return; if (gesperrt()) { if (!zug.stumm) { zug.stumm = true; ton('block', .24); } zug.ziel = 0; return; } stellen(); gang = { plan: umlauf(z, Math.sign(zug.ziel)), phi: 0 }; }
      const dir = gang.plan.dir; let soll = zug.ziel * dir;
      if (soll > gang.phi) {
        const a = gang.phi, b = Math.min(soll, a + 1500 * dt, 360), tempo = (b - a) / Math.max(dt, .004), kraft = klemme(.42 + tempo / 950, .42, 1.15); zug.hakt = false; gang.phi = b;
        for (const e of gang.plan.ev) if (e.g > a && e.g <= b && !(zug.kette && e.art === 'los') && darf()) ereignis(k, e, k.jetzt + .008 + (e.g - a) / (b - a) * Math.min(dt, .03), kraft);
        laeutet(); if (b >= 360) daheim();
      } else if (gang.phi < 28) { gang.phi = Math.max(0, soll); if (!gang.phi) gang = null; }
      else if (soll < gang.phi - 9) { if (!zug.hakt) { zug.hakt = true; ton('block', .3); } if (soll < gang.phi - 360) zug.ziel += 360 * dir; }
    }
    function greifen(e) {
      const p = punkt(e), a = kurbelpunkt(winkel()); rueckfall = null; halten = 0;
      zug = { id: e.pointerId, ox: p.x - a.x, oy: p.y - a.y, px: e.clientX, py: e.clientY, weit: 0, quer: 0, seit: performance.now(), wartet: !!(gang && gang.auto), w: ((winkel() + 540) % 360) - 180, ziel: gang && !gang.auto ? winkel() : 0 };
      E.griff.setPointerCapture(e.pointerId); los();
    }
    function fuehren(e) {
      if (!zug || e.pointerId !== zug.id) return;
      zug.weit = Math.max(zug.weit, Math.hypot(e.clientX - zug.px, e.clientY - zug.py));
      const w = fingerwinkel(punkt(e)); if (w === null) return;
      let d = ((w - zug.w + 540) % 360) - 180; const dir = gang && !gang.auto ? gang.plan.dir : 0;
      if (Math.abs(d) > 140) d = Math.abs(d) * (dir || 1) === d ? d : d + 360 * (dir || 1);     // gerade durch die Mitte gezogen: weiter in Drehrichtung
      zug.w = w; if (!zug.wartet) zug.ziel += d; los();
    }
    function loslassen(e) {
      if (!zug || e.pointerId !== zug.id) return; const tipp = zug.weit < 7 && performance.now() - zug.seit < 500, kette = zug.kette; zug = null;
      if (gang && !gang.auto) { if (gang.phi < 28) { rueckfall = true; if (tipp && e.type === 'pointerup') { gang = rueckfall = null; drehe(1); } los(); } else auslaufen(); }
      else if (tipp && e.type === 'pointerup') drehe(1); else if (kette && darf()) riegel(k, k.jetzt + .01);
    }

    /* ----- Einstellhebel ----- */
    const frei = () => {                                                        // andere Teile sind gesperrt, solange die Kurbel unterwegs ist
      if (!gang) return true; if (gang.auto) return false;
      z = gang.plan.nach; const p = gang.plan; gang = rueckfall = null; notiere(p); melde(p); return true;
    };
    function hebelAuf(c, wert, kraft = 1) {
      wert = klemme(Math.round(wert), 0, 9); const vor = z.ein[c]; if (wert === vor) return; const r = wert > vor ? 1 : -1;
      z = { ...z, ein: z.ein.map((x, i) => i === c ? wert : x) };
      for (let i = 1, n = Math.abs(wert - vor); i <= n; i++) ton('rast', .2 * kraft * zuf(.85, 1.1), { rate: 1 + .022 * (vor + r * i) - .02 * c, spaeter: (i - 1) * .011 });
      E.spalten.find(s => +s.dataset.c === c).setAttribute('aria-valuenow', wert); pruefe();
    }
    function hebelFahrt(c, ziel) {                                              // Raste für Raste zum Ziel, auch für Tastatur und Vorführung
      let pos = z.ein[c]; const alt = stufen.findIndex(s => s.c === c); if (alt >= 0) stufen.splice(alt, 1);
      return new Promise(fertig => { stufen.push({ c, ziel, fertig, schritt(dt) { const d = ziel - pos, w = Math.min(Math.abs(d), dt * 30); pos += Math.sign(d) * w; hebelLage[c] = pos; if (Math.abs(pos - z.ein[c]) >= .5) hebelAuf(c, Math.round(pos)); if (Math.abs(ziel - pos) < 1e-6) { hebelAuf(c, ziel); hebelLage[c] = ziel; fertig(); return false; } } }); los(); });
    }
    const stellen = () => { for (const s of stufen.filter(s => s.c !== undefined)) { hebelAuf(s.c, s.ziel); hebelLage[s.c] = s.ziel; stufen.splice(stufen.indexOf(s), 1); s.fertig(); } stellEnde(); };      // Die Kurbel verriegelt die Hebel
    const stellEnde = () => { if (stell) { hebelLage[stell.c] = z.ein[stell.c]; stell = null; los(); zeichne(); } };

    /* ----- Schlitten ----- */
    function schubAuf(n) { n = klemme(n, 0, SCHUEBE); if (n === z.schub) return; z = { ...z, schub: n }; ton('klinke', .42 * zuf(.9, 1.1), { rate: 1.05 - .025 * n }); E.schlitten.setAttribute('aria-valuenow', n + 1); E.schlitten.setAttribute('aria-valuetext', `Stelle ${n + 1}`); pruefe(); }
    function schubFahrt(ziel) {
      ziel = klemme(ziel, 0, SCHUEBE); const alt = stufen.findIndex(s => s.schub); if (alt >= 0) stufen.splice(alt, 1);
      if (Math.abs(ziel - schubLage) > .3) ton('gleit', .1);
      return new Promise(fertig => { stufen.push({ schub: true, schritt(dt) { const d = ziel - schubLage; schubLage += Math.sign(d) * Math.min(Math.abs(d), dt * 9); if (Math.abs(schubLage - ziel) < .28) schubAuf(ziel); if (Math.abs(schubLage - ziel) < 1e-6) { schubLage = ziel; fertig(); return false; } } }); los(); });
    }
    function schubTaste(d) {
      if (!frei() || Object.values(loesch).some(Boolean)) return ton('block', .2);
      const lauf = stufen.find(s => s.schub), n = z.schub + d; wippt = d; los(); k.nach(.14, () => { wippt = 0; los(); });
      if (n < 0 || n > SCHUEBE) return ton('block', .24); if (!lauf) schubFahrt(n);
    }

    /* ----- Löschhebel: p läuft von 0 (Ruhe) bis 1 (durchgezogen) ----- */
    function loeschStart(n) { const vor = (n === 'ein' ? z.ein : z[n]).slice(); return loesch[n] = { p: 0, vor, ev: loeschplan(vor) }; }
    function loeschZu(n, p, dt) {
      const l = loesch[n], a = l.p; p = Math.max(l.vor ? 0 : a, p); if (p > a) for (const e of l.ev) if (e.p > a && e.p <= p && darf()) loeschEreignis(k, e, k.jetzt + .008 + (e.p - a) / (p - a) * Math.min(dt, .03), klemme(.55 + (p - a) / dt / 6, .55, 1.1));
      l.max = Math.max(l.max || 0, p); l.p = p < a && l.max > RUHT ? a : p;
      if (n === 'ein' && l.vor) hebelLage = l.vor.map(d => Math.min(d, rest(l.p)));
    }
    function loeschFertig(n) {
      const l = loesch[n]; if (!l || !l.vor) return; l.vor = null; l.ev = [];
      if (n === 'ein') { z = { ...z, ein: Array(HEBEL).fill(0) }; hebelLage = z.ein.slice(); E.spalten.forEach(s => s.setAttribute('aria-valuenow', 0)); }
      else z = n === 'res' ? { ...z, res: Array(STELLEN).fill(0), stock: 0 } : { ...z, umd: Array(ZAEHLER).fill(0), sinn: 0 };
      if (n === 'res') streife = []; ansage.textContent = ''; pruefe();
    }
    function loeschLauf(n) {                                                    // zu Ende ziehen und zurückfedern
      const l = loesch[n] || loeschStart(n); let zurueck = false; l.zieht = false;
      return new Promise(fertig => { stufen.push({ l: n, schritt(dt) {
        if (loesch[n] !== l) { fertig(); return false; }
        if (!zurueck) { loeschZu(n, Math.min(1, l.p + dt / .34), dt); if (l.p >= 1) { loeschFertig(n); zurueck = true; ton('feder', .15); } }
        else { l.p = Math.max(0, l.p - dt / .13); if (!l.p) { loesch[n] = null; fertig(); return false; } } } }); los(); });
    }

    /* ----- Rechenzettel ----- */
    const stand = () => ({ e: zahl(z.ein), r: zahl(z.res), u: zahl(z.umd), schub: z.schub, stock: z.stock, wert: zahl(z.res) + z.stock * VOLL });
    const pruefe = () => zettel();
    function notiere(p) {                                                       // freies Blatt: was die Maschine wirklich getan hat
      const n = zahl(p.von.ein) * 10 ** p.von.schub, l = streife.at(-1); if (l && l.n === n && l.d === p.dir) l.mal++; else streife.push({ n, d: p.dir, mal: 1 }); if (streife.length > 12) streife.shift();
    }
    const minus = n => n < 0 ? `\u2212${schreib(-n)}` : schreib(n);
    const deute = s => !s.stock ? '' : s.stock > 0 ? `Zu groß! Vorne fehlt eine ${s.stock}.` : `${s.wert === -1 ? 'Lauter Neunen!' : 'Unter null!'} Das heißt ${minus(s.wert)}.`;
    function melde(p) { const s = stand(); ansage.textContent = `Resultatwerk ${s.r}, Umdrehungen ${s.u}. ${p.glocke ? 'Die Glocke läutet. ' : ''}${deute(s)}`; pruefe(); }
    let zettelAlt = '';
    function zettel() {
      const A = AUFGABEN[blatt], s = stand(), [stufe, hinweis] = A.frei ? [] : A.wo(s), schmal = L === SCHMAL, [x, y, b, h] = L.zettel, zeilen = [], klein = schmal ? 15 : 16.6; let kopf = A.titel;
      const haken = '<path d="M-14-5l4 4 7-9" fill="none" stroke="#2f7a52" stroke-width="2.600"/>', pfeil = `<path d="M-13-11l9 5.500-9 5.500z" fill="${ROT[1]}"/>`;
      if (A.frei) {
        const l = streife.slice(schmal ? -1 : -3); kopf = 'Eigene Rechnung';
        if (!l.length) zeilen.push(['', schmal ? 'Stell eine Zahl ein und kurble.' : 'Stell eine Zahl ein und kurble los.', 1], ['', schmal ? 'Hier steht, was die Maschine rechnet.' : 'Hier steht dann, was die Maschine rechnet.', 0]);
        l.forEach(q => zeilen.push(['', `${q.d > 0 ? '+' : '\u2212'} ${schreib(q.n)}${q.mal > 1 ? `, ${q.mal}-mal` : ''}`, 0]));
        if (l.length) zeilen.push(['', deute(s) || `= ${schreib(s.r)}`, 1]);
      } else {
        const fertig = stufe >= A.schritte.length, wink = deute(s);
        if (schmal) { zeilen.push([fertig ? haken : pfeil, fertig ? A.ergebnis : hinweis || A.schritte[stufe], 1]); if (wink) zeilen.unshift(['', wink, 0]); else zeilen.push(['', fertig ? 'Tippe für die nächste Aufgabe.' : `Schritt ${stufe + 1} von ${A.schritte.length}`, 0]); }
        else { A.schritte.forEach((q, i) => zeilen.push(i < stufe ? [haken, q, 0] : i === stufe ? [pfeil, hinweis || q, 1] : ['', q, 0])); if (fertig) kopf = `${A.titel} = ${A.loesung}`; if (wink) zeilen.push(['', wink, 1]); }
      }
      const y0 = schmal ? 46 : zeilen.length > 5 ? 62 : 68, dy = schmal ? 21 : zeilen.length > 5 ? 20.5 : 23.5;
      const html = `<g transform="rotate(${schmal ? 0 : -1.2} ${x + b / 2} ${y + h})">${schmal ? '' : `<path d="M${x + 9} ${y + 7}H${x + b + 5}V${y + h}H${x + 9}Z" fill="#c9bb95"/>`}<path d="M${x} ${y}H${x + b - 26}L${x + b} ${y + 26}V${y + h}H${x}Z" fill="${PAPIER[2]}"/><path d="M${x} ${y}H${x + b - 26}L${x + b - 4} ${y + 22}V${y + h}H${x}Z" fill="${PAPIER[1]}"/><path d="M${x} ${y}H${x + b - 26}V${y + 2.5}H${x + 2.5}V${y + h}H${x}Z" fill="${PAPIER[0]}"/><path d="M${x + b - 26} ${y}V${y + 26}H${x + b}Z" fill="#cbbb90"/>
        <text x="${x + (schmal ? 12 : 22)}" y="${y + (schmal ? 23 : 36)}" font-size="${schmal ? 18 : kopf.length > 9 ? 22 : 26}" font-weight="750" fill="#211c15"></text>${zeilen.map((q, i) => `<g transform="translate(${x + (schmal ? 28 : 38)} ${n1(y + y0 + i * dy)})">${q[0]}<text font-size="${klein}" font-weight="${q[2] ? 680 : 450}" fill="${q[2] ? '#211c15' : '#675d49'}"></text></g>`).join('')}
        <text class="weiter" x="${x + b - (schmal ? 32 : 36)}" y="${y + (schmal ? 22 : 35)}" text-anchor="end" font-size="${schmal ? 14 : 16}" font-weight="600" fill="#8e2118" text-decoration="underline">${schmal || kopf.length > 9 ? 'Nächste' : 'Nächste Aufgabe'}</text></g>${fokus(x - 2, y - 2, b + 4, h - 8, 6)}`;
      const t = [kopf, ...zeilen.map(q => q[1])], neu = html + t.join('|'); if (neu === zettelAlt && E.blatt.firstChild) return; zettelAlt = neu;
      E.blatt.innerHTML = html; [...E.blatt.querySelectorAll('text:not(.weiter)')].forEach((el, i) => { el.textContent = t[i]; });
      E.blatt.setAttribute('aria-label', `Rechenzettel: ${kopf}. ${zeilen.filter(q => q[2]).map(q => q[1]).join(' ')} Antippen für die nächste Aufgabe.`);
    }
    function blaettern(n = (blatt + 1) % AUFGABEN.length) { blatt = n; ton('papier', .12); pruefe(); }

    /* ----- Bedienung ----- */
    function binden() {
      const druck = (el, fn) => { el.addEventListener('click', fn); el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) fn(); } }); };
      druck(E.blatt, () => blaettern());
      /* Kurbel */
      E.griff.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); E.griff.focus({ preventScroll: true }); greifen(e); });
      E.griff.addEventListener('pointermove', fuehren); for (const a of ['pointerup', 'pointercancel']) E.griff.addEventListener(a, loslassen);
      const taste = e => e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === '+' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' || e.key === '-' ? -1 : 0;
      E.griff.addEventListener('keydown', e => { const d = taste(e); if (d) { e.preventDefault(); if (!e.repeat && halten !== d) { halten = d; if (!gang) drehe(d); else if (!gang.auto) auslaufen(); } } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) drehe(1); } });
      E.griff.addEventListener('keyup', e => { if (taste(e)) halten = 0; }); E.griff.addEventListener('blur', () => { halten = 0; });
      svg.querySelectorAll('.richtung').forEach(g => { const d = +g.dataset.d;                 // Tafeln + und −: antippen dreht einmal, halten dreht weiter
        g.addEventListener('pointerdown', e => { if (e.button) return; g.setPointerCapture(e.pointerId); drehe(d); if (gang) halten = d; });
        for (const a of ['pointerup', 'pointercancel', 'lostpointercapture']) g.addEventListener(a, () => { halten = 0; });
        g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) drehe(d); } }); });
      /* Einstellhebel */
      E.spalten.forEach(g => { const c = +g.dataset.c; g.setAttribute('aria-valuenow', z.ein[c]);
        const lage = e => (punkt(e).y - L.schlitz[0]) / L.schlitz[1];
        g.addEventListener('pointerdown', e => { if (e.button) return; if (!frei() || loesch.ein) return ton('block', .2); g.setPointerCapture(e.pointerId); const p = lage(e); stell = { id: e.pointerId, c, ab: Math.abs(p - z.ein[c]) < 1.3 ? p - z.ein[c] : null, y: e.clientY }; if (stell.ab === null) { hebelFahrt(c, klemme(Math.round(p), 0, 9)); stell.fahrt = true; stell.ab = p - klemme(Math.round(p), 0, 9); } });
        g.addEventListener('pointermove', e => { if (!stell || stell.id !== e.pointerId) return; if (stell.fahrt && Math.abs(e.clientY - stell.y) < 6) return; stell.fahrt = false; const i = stufen.findIndex(s => s.c === c); if (i >= 0) stufen.splice(i, 1); const p = klemme(lage(e) - stell.ab, 0, 9); hebelLage[c] = p; hebelAuf(c, p); los(); });
        for (const a of ['pointerup', 'pointercancel']) g.addEventListener(a, e => { if (stell && stell.id === e.pointerId) { if (stell.fahrt) stell = null; else stellEnde(); } });
        g.addEventListener('keydown', e => {
          const nach = d => { const n = E.spalten.find(s => +s.dataset.c === c + d); if (n) n.focus(); };
          if (/^[0-9]$/.test(e.key) || e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); if (!frei() || loesch.ein) return ton('block', .2);
            const lauf = stufen.find(s => s.c === c); if (/^[0-9]$/.test(e.key)) { hebelFahrt(c, +e.key); nach(-1); } else if (!lauf) hebelFahrt(c, klemme(z.ein[c] + (e.key === 'ArrowUp' ? 1 : -1), 0, 9)); }
          else if (e.key === 'ArrowLeft') { e.preventDefault(); nach(1); } else if (e.key === 'ArrowRight') { e.preventDefault(); nach(-1); } }); });
      /* Schlitten: ziehen, Pfeiltasten oder Wippe */
      E.schlitten.setAttribute('aria-valuenow', z.schub + 1); E.schlitten.setAttribute('aria-valuetext', `Stelle ${z.schub + 1}`);
      E.schlitten.addEventListener('pointerdown', e => { if (e.button || e.target.closest('.loesch')) return; if (!frei() || Object.values(loesch).some(Boolean)) return ton('block', .2); const i = stufen.findIndex(s => s.schub); if (i >= 0) stufen.splice(i, 1); E.schlitten.setPointerCapture(e.pointerId); schieb = { id: e.pointerId, x: punkt(e).x - schubLage * L.q, alt: schubLage }; });
      E.schlitten.addEventListener('pointermove', e => { if (!schieb || schieb.id !== e.pointerId) return; const roh = (punkt(e).x - schieb.x) / L.q, n = klemme(roh, 0, SCHUEBE), r = Math.round(n), hakt = n - r; schubLage = r + Math.sign(hakt) * Math.pow(Math.abs(hakt) * 2, 1.5) / 2;          // die Klinke zieht zur Raste
        if (Math.abs(schubLage - schieb.alt) > .5) { schieb.alt = schubLage; ton('gleit', .07); } if (Math.abs(hakt) < .42) schubAuf(r);
        if ((roh < -.35 || roh > SCHUEBE + .35) && !schieb.an) { schieb.an = true; ton('ende', .3); } else if (roh > 0 && roh < SCHUEBE) schieb.an = false; los(); });
      for (const a of ['pointerup', 'pointercancel']) E.schlitten.addEventListener(a, e => { if (schieb && schieb.id === e.pointerId) { schieb = null; schubFahrt(Math.round(schubLage)); } });
      E.schlitten.addEventListener('keydown', e => { if (e.target !== E.schlitten) return; const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0; if (d) { e.preventDefault(); schubTaste(d); } });
      svg.querySelectorAll('.wippe').forEach(g => druck(g, () => schubTaste(+g.dataset.d)));
      /* Löschhebel: ziehen oder antippen */
      svg.querySelectorAll('.loesch').forEach(g => { const n = g.dataset.n; let start = null;
        const anfang = () => { if (!frei()) { ton('block', .2); return false; } if (loesch[n]) return false; const alt = stufen.findIndex(s => n === 'ein' ? s.c !== undefined : false); if (alt >= 0) stufen.splice(alt, 1); loeschStart(n); return true; };
        g.addEventListener('pointerdown', e => { if (e.button) return; e.stopPropagation(); if (!anfang()) return; g.setPointerCapture(e.pointerId); start = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }; loesch[n].zieht = true; los(); });
        g.addEventListener('pointermove', e => { if (!start || start.id !== e.pointerId || !loesch[n]) return; const j = performance.now(), dt = klemme((j - start.t) / 1000, .004, .04); start.t = j; loeschZu(n, klemme(Math.max(e.clientX - start.x, e.clientY - start.y, 0) / 46, 0, 1), dt); if (loesch[n].p >= 1) loeschFertig(n); los(); });
        for (const a of ['pointerup', 'pointercancel']) g.addEventListener(a, e => { if (start && start.id === e.pointerId) { start = null; if (loesch[n]) loeschLauf(n); } });
        g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); if (!e.repeat && anfang()) loeschLauf(n); } }); });
    }
    /* Hat der Besucher in die Vorführung gegriffen, aber nicht nach der Kurbel, läuft eine halbe Umdrehung noch aus. */
    for (const a of ['pointerdown', 'keydown']) buehne.addEventListener(a, () => { if (gang && !gang.auto && !zug && !rueckfall) auslaufen(); for (const n in loesch) if (loesch[n] && !loesch[n].zieht && !stufen.some(s => s.l === n)) loeschLauf(n); if (!schieb && !stufen.some(s => s.schub) && schubLage !== z.schub) schubFahrt(z.schub); });

    layout(); new ResizeObserver(layout).observe(buehne); addEventListener('resize', layout);

    /* ----- Vorführung: 27 × 14 ----- */
    const umdrehungen = (dir, n) => new Promise(f => { drehe(dir); offen += dir * (n - 1); fertigRuf = f; });
    async function vorfuehren() {
      blaettern(0); const s = stand(), alles = [];
      if (s.schub) await schubFahrt(0);
      if (s.r) alles.push(loeschLauf('res')); if (s.u) alles.push(k.warte(.1).then(() => loeschLauf('umd'))); if (s.e) alles.push(k.warte(.2).then(() => loeschLauf('ein')));
      await Promise.all(alles); await k.warte(.35);
      await hebelFahrt(1, 2); await k.warte(.18); await hebelFahrt(0, 7); await k.warte(.4);
      await umdrehungen(1, 4); await k.warte(.3);
      wippt = 1; k.nach(.15, () => { wippt = 0; }); await schubFahrt(1); await k.warte(.35);
      await umdrehungen(1, 1); await k.warte(1.7);
      await Promise.all([loeschLauf('res'), k.warte(.28).then(() => loeschLauf('umd')), k.warte(.5).then(() => loeschLauf('ein'))]);
      await schubFahrt(0); await k.warte(.3);
    }
    function ruhe({ eingriff = false } = {}) {
      offen = halten = 0; folgt = null; fertigRuf = null; laeuft = false; zug = stell = schieb = null; rueckfall = null; wippt = 0; stufen.length = 0; glockeBis = 0;
      hebelLage = z.ein.slice();
      if (eingriff) { if (gang) gang = { plan: gang.plan, phi: gang.phi }; for (const n in loesch) if (loesch[n]) { loesch[n].zieht = false; if (n === 'ein' && loesch[n].vor) hebelLage = loesch[n].vor.map(d => Math.min(d, rest(loesch[n].p))); } }
      else { if (gang) { z = gang.plan.nach; gang = null; } for (const n in loesch) if (loesch[n]) { loeschFertig(n); loesch[n] = null; } schubLage = z.schub; }
      zettel(); zeichne();
    }
    return { vorfuehren, ruhe };
  }

  Museum.exponat({
    id: X, name: 'Rechenmaschine', zeit: 'In Büros ab Anfang des 20. Jahrhunderts, gebaut bis in die 1970er Jahre',
    bedienung: 'Stell mit den Hebeln eine Zahl ein und dreh die Kurbel im Kreis: vorwärts zählt sie dazu, rückwärts zieht sie ab. Der Zettel zeigt dir, wie man damit malnimmt und teilt.',
    schild: {
      was: 'Eine Maschine für alle vier Grundrechenarten, angetrieben nur von einer Kurbel. Ein Braunschweiger Werk brachte sein erstes Modell 1892 heraus, warb mit dem Spruch „Gehirn von Stahl“ und hatte bis 1932 schon 100 000 Maschinen verkauft. Sie standen in Büros, und in der Landvermessung rechnete man damit Strecken und Flächen aus.',
      ende: 'Fast hundert Jahre lang wurde die Bauart mit den Sprossenrädern hergestellt, dann überholten sie in den 1970er Jahren die elektronischen Rechner. In einem Blog erinnert sich jemand, dass solche Maschinen noch Mitte der 1970er an einem Physikinstitut benutzt wurden.',
      klang: 'Jeder Hebel schiebt aus einem Rad so viele Zähne heraus, wie die Ziffer groß ist. Beim Kurbeln stoßen sie die Ziffernräder weiter, darum rattert eine 9 neunmal und eine 1 nur einmal. Danach streichen kleine Finger von rechts nach links vorbei und reichen die Überträge weiter, einen nach dem anderen. Der letzte Hebel in dieser Reihe hebt den Hammer einer Glocke an.'
    },
    quellen: [
      { titel: 'John Wolff’s Web Museum: The Original-Odhner Pinwheel Calculator, technische Beschreibung (Sprossen, Zehnerfinger, Glocke)', url: 'https://www.johnwolff.au/calculators/Tech/OdhnerPinwheel/OdhnerPinwheel.htm' },
      { titel: 'John Wolff’s Web Museum: Pinwheel Calculators (Bauzeit bis in die 1970er)', url: 'https://www.johnwolff.au/calculators/pinwheel/pinwheel.htm' },
      { titel: 'Rechnerlexikon: Rechenvorgänge und Technik einer Sprossenrad-Rechenmaschine (Sperren, Schlitten, Löschen)', url: 'https://boelter.rechnerlexikon.de/_Triumphator/pics_1/DemoTyp1.pdf' },
      { titel: 'Wie man mit einer Sprossenrad-Rechenmaschine rechnet (Bedienung, Glocke bei Über- und Unterlauf)', url: 'https://www.boelter.rechnerlexikon.de/anleitung_sprossenrad.pdf' },
      { titel: 'Gebrauchs-Anweisung für die „Thales“ Rechenmaschine (Klingelzeichen und Neunen beim Teilen)', url: 'https://archive.org/details/thales_202012' },
      { titel: 'Universität Utrecht: Calculating with a pinwheel machine (negative Ergebnisse)', url: 'https://webspace.science.uu.nl/~doorm101/rekenmachine/htm/calcpin.htm' },
      { titel: 'Jaap’s Mechanical Calculators Page: Brunsviga (Bauformen, Stellenzahl, Zählrichtung)', url: 'https://www.jaapsch.net/mechcalc/brunsviga.htm' },
      { titel: 'Heinz Nixdorf MuseumsForum bei museum-digital: Brunsviga Modell B (Büros, 1892, 100 000 Maschinen bis 1932)', url: 'https://owl.museum-digital.de/object/5264' },
      { titel: 'Wikipedia: Brunsviga (Werbespruch)', url: 'https://de.wikipedia.org/wiki/Brunsviga' },
      { titel: 'TU Braunschweig: Die Brunsviga D13Z für geodätische Rechenarbeiten', url: 'https://www.tu-braunschweig.de/fileadmin/Redaktionsgruppen/Institute_Fakultaet_3/IGP/Forschung/Objekt_15.pdf' },
      { titel: 'Blog nzeldes.com: Odhner Pinwheel Calculator (Erinnerung an Glocke und Institut)', url: 'https://nzeldes.com/?p=1339' }
    ],
    mini: MINI, probe, aufbau
  });
})();
