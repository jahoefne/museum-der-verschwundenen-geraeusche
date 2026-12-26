/* Nadeldrucker: neun Nadeln, 960 Punktspalten je Sekunde, Endlospapier.
   Bild und Ton haben dieselbe Quelle: die Spalten einer Druckzeile. Aus ihnen entstehen die Punkte und die Schläge. */
(() => {
  'use strict';

  /* ---------- Schrift: 5 Spalten, 9 Reihen (7 + 2 Unterlänge), je Reihe eine Ziffer zur Basis 32 ---------- */
  const SCHRIFT = {};
  `A ehhvhhh|B uhhuhhu|C ehggghe|D sihhhis|E vgguggv|F vgguggg|G ehgnhhf|H hhhvhhh|I e44444e|J 72222ic|K hikokih|L ggggggv|M hrllhhh
N hhpljhh|O ehhhhhe|P uhhuggg|Q ehhhlid|R uhhukih|S fgge11u|T v444444|U hhhhhhe|V hhhhha4|W hhhllla|X hha4ahh|Y hhha444|Z v1248gv
0 ehjlphe|1 4c4444e|2 eh1248v|3 v2421he|4 26aiv22|5 vgu11he|6 68guhhe|7 v124888|8 ehhehhe|9 ehhf12c
a 00e1fhf|b ggmphhu|c 00egghe|d 11djhhf|e 00ehvge|f 698s888|g 00fhhhf1e|h ggmphhh|i 40c444e|j 2062222ic|k ggikoki|l c44444e|m 00qllhh
n 00mphhh|o 00ehhhe|p 00uhhhugg|q 00fhhhf11|r 00mpggg|s 00fge1u|t 88s8896|u 00hhhjd|v 00hhha4|w 00hhlla|x 00ha4ah|y 00hhhhf1e|z 00v248v
Ä hehhvhh|Ö hehhhhe|Ü h0hhhhe|ä a0e1fhf|ö a0ehhhe|ü a0hhhjd|ß cikihhm|. 00000cc|, 00000cc48|: 00cc0cc|; 00cc0cc48|! 4444404|? eh12404|' 448|" aaa
( 2488842|) 8422248|[ e88888e|] e22222e|/ 01248g|\\ 0g8421|+ 044v44|- 000v|* 04lel4|= 00v0v|< 248g842|> 8421248|% op248j3|& cik8lid|# aavavaa
@ eh1dlle|$ 4fke5u4|€ 69s8s96|§ 68ca62c|° ciic|² ci48u|√ 7444kc4|_ 0000000v|~ 008l2|^ 4ah|× 0ha4ah`
    .split(/[|\n]/).forEach(z => { const g = z.trimStart(), r = g.slice(2); SCHRIFT[g[0]] = [...Array(9)].map((_, i) => parseInt(r[i] || '0', 32)); });
  SCHRIFT[' '] = Array(9).fill(0);
  const ERSATZ = { '–': '-', '—': '-', '„': '"', '“': '"', '”': '"', '»': '"', '«': '"', '’': "'", '‘': "'", '`': "'", '´': "'", '…': '...', '\t': ' ', '|': '/', '{': '(', '}': ')', 'ẞ': 'ß', '·': '*', '•': '*', 'æ': 'ae', 'ø': 'o' };
  const setzbar = s => [...String(s).normalize('NFC')].map(c => SCHRIFT[c] || c === '\n' ? c : ERSATZ[c] ?? (b => SCHRIFT[b] ? b : /\p{Extended_Pictographic}/u.test(c) ? '*' : /\p{M}|\p{Cf}/u.test(c) ? '' : '?')(c.normalize('NFD')[0])).join('');

  /* Text einer Zeile als Punktspalten: Bit 0 ist die oberste Nadel. */
  function spalten(text, n) {
    const s = new Uint16Array(n * 6);
    [...text].slice(0, n).forEach((c, i) => SCHRIFT[c].forEach((reihe, y) => { for (let x = 0; x < 5; x++) if (reihe >> (4 - x) & 1) s[i * 6 + x] |= 1 << y; }));
    return s;
  }
  /* Schönschrift: das Punktbild verdoppelt und an Schrägen geglättet, zerlegt in zwei Durchgänge mit halbem Versatz. */
  function schoen(s) {
    const an = (x, y) => y >= 0 && y < 9 && x >= 0 && x < s.length ? s[x] >> y & 1 : 0, a = new Uint16Array(s.length * 2), b = new Uint16Array(s.length * 2);
    for (let x = 0; x < s.length; x++) for (let y = 0; y < 9; y++) {
      const p = an(x, y), o = an(x, y - 1), u = an(x, y + 1), l = an(x - 1, y), r = an(x + 1, y);
      if (l === o && l !== u && o !== r ? o : p) a[2 * x] |= 1 << y;
      if (o === r && o !== l && r !== u ? r : p) a[2 * x + 1] |= 1 << y;
      if (u === l && u !== r && l !== o ? l : p) b[2 * x] |= 1 << y;
      if (r === u && r !== o && u !== l ? u : p) b[2 * x + 1] |= 1 << y;
    }
    return [a, b];
  }
  function umbruch(text, n) {
    const zeilen = [];
    for (const absatz of setzbar(text).split('\n')) {
      let z = '';
      for (let w of absatz.split(' ')) {
        while (w.length > n) { if (z) { zeilen.push(z); z = ''; } zeilen.push(w.slice(0, n)); w = w.slice(n); }
        if (z && z.length + 1 + w.length > n) { zeilen.push(z); z = w; } else z = z ? z + ' ' + w : w;
      }
      zeilen.push(z);
    }
    while (zeilen.length && !zeilen.at(-1)) zeilen.pop();
    return zeilen;
  }

  /* ---------- Druckstücke ---------- */
  const mittig = (t, n) => ' '.repeat(Math.max(0, Math.floor((n - t.length) / 2))) + t;
  const textwerk = (text, n) => umbruch(text, n).map(zeile => ({ zeile }));
  function tabelle(n) {
    const zeile = (a, b, c) => mittig(String(a).padStart(4) + String(b).padStart(9) + String(c).padStart(12), n);
    const strich = z => mittig(z.repeat(25), n);
    return ['QUADRATE UND WURZELN', strich('='), zeile('n', 'n²', '√n'), strich('-'),
      ...[2, 3, 5, 7, 11].map(x => zeile(x, x * x, Math.sqrt(x).toFixed(5).replace('.', ','))), strich('=')].map((z, i) => ({ zeile: i ? z : mittig(z, n) }));
  }
  /* Ein Punktbild in Streifen zu acht Nadeln. */
  function streifen(breite, hoehe, an) {
    const werk = [];
    for (let y0 = 0; y0 < hoehe; y0 += 8) {
      const s = new Uint16Array(breite);
      for (let x = 0; x < breite; x++) for (let y = 0; y < 8 && y0 + y < hoehe; y++) if (an(x, y0 + y)) s[x] |= 1 << y;
      werk.push({ punkte: s });
    }
    return werk;
  }
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  /* Mond über einem See: Grautöne als Punktmuster, Berge als Vollflächen, das Wasser als Linien. */
  function nachtbild(breite) {
    const H = 112, B = breite / 60, see = 0.98;                       // Maße in Zoll: waagerecht 60, senkrecht 72 Punkte
    const berg = (x, m, h, s) => h - Math.abs(x - m) * s;
    const grat = x => Math.max(berg(x, B * .16, .52, .62), berg(x, B * .4, .34, .5), berg(x, B * .92, .66, .8), berg(x, B * .7, .3, .45)) + .025 * Math.sin(x * 23) + .018 * Math.sin(x * 51);
    return streifen(breite, H, (px, py) => {
      const x = px / 60, y = py / 72, mx = B * .6, my = .42, m = Math.hypot(x - mx, y - my);
      let t;                                                          // Schwärzung 0 bis 1
      if (px < 1 || px > breite - 2 || py < 1 || py > H - 2) return true;
      if (m < .29) t = Math.hypot(x - mx + .08, y - my + .07) < .06 || Math.hypot(x - mx - .1, y - my + .02) < .045 || Math.hypot(x - mx - .01, y - my - .13) < .05 ? .2 : m > .272 ? 1 : 0;
      else if (y > see) {
        const w = y - see, weg = Math.abs(x - mx - .03 * Math.sin(y * 60)) < .1 + w * .42;
        if (weg) return (py + (px >> 4)) % 4 === 0 && Math.abs(x - mx) > .03 + .08 * Math.abs(Math.sin(py * 1.7));
        return py % 2 === 0 || py % 8 === 3;
      } else {
        const g = grat(x), h = see - y;
        if (h < g) { const ab = g - h; return !(g > .4 && ab < .15 + .03 * Math.sin(x * 70) && Math.sin(x * 31 + ab * 18) < .55 && ab > .014); }
        t = .62 - y * .62 - Math.max(0, .5 - m) * .5;
        if ((px * 37 + py * 101 + (px * py) % 13) % 487 === 0) return false;
      }
      return t * 16 > BAYER[(py & 3) * 4 + (px & 3)] + .5;
    });
  }
  /* Banner: das Wort liegt quer, je Druckstreifen kommen acht Punktreihen dazu. */
  function banner(wort, breite) {
    const w = (umbruch(wort.toUpperCase().replace(/\n/g, ' '), 8)[0] || '!').trim() || '!', u = 11, h = Math.floor(breite * .68 / 7), links = Math.floor((breite - 7 * h) / 2), L = (w.length * 6 - 1) * u + 8;
    return streifen(breite, L, (x, y) => {
      const r = 6 - Math.floor((x - links) / h), s = Math.floor((y - 4) / u), g = SCHRIFT[w[Math.floor(s / 6)]], rand = Math.min(x, breite - 1 - x);
      if (rand === 3 || rand === 4 || rand === 7) return true;
      if (rand > 11 && rand < links - 6) return y % 4 === 0 && (rand + y) % 8 === 4;
      return y >= 4 && r >= 0 && r < 7 && s % 6 < 5 && g && g[r] >> (4 - s % 6) & 1;
    });
  }

  /* ---------- Mechanik: der Wagen fährt mit begrenzter Beschleunigung ---------- */
  const TEMPO = 960, ZUG = TEMPO / 0.03;                               // Spalten je Sekunde, je Sekunde²
  function strecke(p, ziel, v, t0, teile) {                            // von Stillstand zu Stillstand
    const weg = Math.abs(ziel - p), r = Math.sign(ziel - p); if (weg < .01) return t0;
    const vs = Math.min(v, Math.sqrt(weg * ZUG)), ta = vs / ZUG, tk = (weg - vs * ta) / vs;
    teile.push({ t: t0, d: ta, p, v: 0, a: r * ZUG }, { t: t0 + ta, d: tk, p: p + r * vs * ta / 2, v: r * vs, a: 0 }, { t: t0 + ta + tk, d: ta, p: ziel - r * vs * ta / 2, v: r * vs, a: -r * ZUG });
    return t0 + 2 * ta + tk;
  }
  /* Zeile von Spalte a bis b ab Ruhelage p0, in der Richtung, die schneller fertig ist. */
  function bewegung(p0, a, b, v) {
    const eine = r => {
      const lauf = v * v / 2 / ZUG, von = r > 0 ? a : b, bis = r > 0 ? b : a, teile = []; let t = 0, p = p0;
      const anlauf = von - r * lauf;
      if (r * (anlauf - p0) < -.01) { t = strecke(p0, anlauf, TEMPO, 0, teile); p = anlauf; }
      const ta = v / ZUG, p1 = p + r * lauf, tk = Math.abs(bis - p1) / v;
      teile.push({ t, d: ta, p, v: 0, a: r * ZUG }, { t: t + ta, d: tk, p: p1, v: r * v, a: 0 }, { t: t + ta + tk, d: ta, p: bis, v: r * v, a: -r * ZUG });
      return { teile, r, v, a, b, erste: t + ta + Math.abs(von - p1) / v, letzte: t + ta + tk, dauer: t + 2 * ta + tk, ende: bis + r * lauf };
    };
    const x = eine(1), y = eine(-1); return x.dauer <= y.dauer ? x : y;
  }
  const ort = (teile, t) => { let s = teile[0]; for (const q of teile) if (q.t <= t) s = q; const u = Math.max(0, Math.min(s.d, t - s.t)); return s.p + s.v * u + s.a * u * u / 2; };

  /* ---------- Klang: gerechnet in eigene Puffer, eine Zeile = ein Puffer ---------- */
  const zufall = () => Math.random() * 2 - 1;
  function moden(d, sr, t, pegel, liste, streuung = .02) {             // gedämpfte Eigenschwingungen
    const i0 = Math.max(0, Math.round(t * sr));
    for (const [f, p, ab] of liste) {
      const w = 2 * Math.PI * f * (1 + zufall() * streuung) / sr, q = Math.exp(-4.6 / (ab * sr)), n = Math.min(d.length - i0, Math.ceil(ab * sr * 1.4));
      let y1 = 0, y2 = 0, x = p * pegel * Math.sin(w); const c = 2 * q * Math.cos(w), e = q * q;
      for (let i = 0; i < n; i++) { const y = c * y1 - e * y2 + x; x = 0; d[i0 + i] += y; y2 = y1; y1 = y; }
    }
  }
  function zisch(d, sr, t, dauer, pegel, tief, hoch) {                 // Rauschstoß zwischen zwei Eckfrequenzen
    const i0 = Math.max(0, Math.round(t * sr)), n = Math.min(d.length - i0, Math.ceil(dauer * sr)), a = 1 - Math.exp(-6.28 * hoch / sr), b = 1 - Math.exp(-6.28 * tief / sr); let x = 0, y = 0;
    for (let i = 0; i < n; i++) { x += a * (zufall() - x); y += b * (x - y); const u = i / n; d[i0 + i] += (x - y) * pegel * Math.min(1, i / (sr * .0006)) * (1 - u) * (1 - u); }
  }
  /* Ein Nadelschlag: Aufprall durch Farbband und Papier auf die Gummiwalze, 0,4 ms später fällt der Anker im Kopf zurück. */
  const schlaege = new Map();
  function schlagform(sr) {
    if (schlaege.has(sr)) return schlaege.get(sr);
    const formen = [0, 1, 2, 3].map(() => {
      const d = new Float32Array(Math.ceil(sr * .011));
      zisch(d, sr, 0, .0011, .5, 700, 3600);
      moden(d, sr, 0, 1, [[2150, .62, .0032], [3050, .5, .0024], [4150, .16, .0016], [1240, .42, .0048], [560, .34, .009]], .035);
      moden(d, sr, .00042, 1, [[2650, .3, .0028], [1720, .2, .0036]], .035);
      return d;
    });
    schlaege.set(sr, formen); return formen;
  }
  const ANSCHLAG = [[118, .9, .06], [205, .6, .045], [410, .3, .025]];
  function klangZeile(sr, bew, s) {
    const d = new Float32Array(Math.ceil((bew.dauer + .1) * sr)), formen = schlagform(sr);
    if (s) for (let i = bew.a; i <= bew.b; i++) {
      let n = 0; for (let x = s[i]; x; x &= x - 1) n++;
      if (!n) continue;
      const t = (bew.erste + (bew.r > 0 ? i - bew.a : bew.b - i) / bew.v + zufall() * .000014) * sr, i0 = Math.floor(t), u = t - i0, f = formen[Math.random() * 4 | 0], p = .33 * Math.pow(n / 9, .58) * (1 + zufall() * .13);
      for (let j = 0; j < f.length && i0 + j + 1 < d.length; j++) { d[i0 + j] += f[j] * p * (1 - u); d[i0 + j + 1] += f[j] * p * u; }
    }
    /* Schrittmotor: ein Schritt je zwei Spalten, die Tonhöhe folgt der Geschwindigkeit. Dazu das Rollen auf der Stange. */
    let roll = 0;
    for (const q of bew.teile) {
      const i0 = Math.round(q.t * sr), n = Math.round(q.d * sr), laut = q.a ? .034 : .017;
      for (let i = 0; i < n && i0 + i < d.length; i++) { const u = i / sr, w = Math.PI * (q.p + q.v * u + q.a * u * u / 2), v = Math.abs(q.v + q.a * u) / TEMPO; roll += .09 * (zufall() - roll); d[i0 + i] += Math.min(1, v * 6) * (laut * (Math.sin(w) + .55 * Math.sin(2 * w + .4) + .3 * Math.sin(3 * w)) + roll * .1 * v); }
    }
    for (const q of bew.teile) if (q.a * q.v < 0) { const v = Math.abs(q.v) / TEMPO; moden(d, sr, q.t + q.d * .7, .1 * v, ANSCHLAG, .06); zisch(d, sr, q.t + q.d * .7, .006, .06 * v, 500, 2600); }
    return d;
  }
  /* Papiervorschub: 36 Schritte und 150 ms je Zeile von 1/6 Zoll; Zahnräder, Traktorstifte und ein Nachrucken am Ende. */
  const VORSCHUBTEMPO = 91, vorschubdauer = (um, eilig) => um / (VORSCHUBTEMPO * (eilig ? 1.25 : 1)) + .018;
  function klangVorschub(sr, um, eilig) {
    const T = vorschubdauer(um, eilig), d = new Float32Array(Math.ceil((T + .12) * sr)), n = Math.max(1, Math.round(um * 3));
    moden(d, sr, 0, .12, [[165, .8, .035], [390, .6, .025], [880, .5, .012]], .05);
    for (let i = 0; i < n; i++) {
      const t = .009 + (T - .018) * (i / n) + zufall() * .00012, stift = i % 9 === 4;
      moden(d, sr, t, (stift ? .17 : .1) * (eilig ? .72 : 1) * (1 + zufall() * .25), [[470, .5, .009], [1130, .7, .006], [1960, .45, .0035]], .05);
      if (stift) zisch(d, sr, t, .007, .22, 1100, 3800);
    }
    for (let t = 0; t < T; t += .012) zisch(d, sr, t, .02, .05 * (1 + zufall() * .5), 1400, 4200);   // Papier an der Haube
    moden(d, sr, T, .2, [[142, .8, .05], [310, .7, .03], [760, .5, .018], [1500, .3, .008]], .05); zisch(d, sr, T, .009, .14, 700, 3000);
    return d;
  }
  /* Perforation: jeder Steg reißt einzeln. */
  function klangRiss(sr, stege, dauer) {
    const d = new Float32Array(Math.ceil((dauer + .05) * sr));
    for (let i = 0; i < stege; i++) { const t = dauer * (i + Math.random() * .8) / stege, p = .3 + Math.random() * .7; zisch(d, sr, t, .003 + Math.random() * .006, p * .95, 900, 4200); moden(d, sr, t, p * .09, [[720, .6, .008], [1640, .7, .005]], .2); }
    return d;
  }
  function klangBlatt(sr, dauer, pegel) {                              // loses Papier, das sich bewegt und durchschlägt
    const d = new Float32Array(Math.ceil((dauer + .05) * sr));
    zisch(d, sr, 0, dauer, pegel, 220, 1500);
    for (let i = 0; i < 9; i++) { const t = dauer * Math.random() * .8; zisch(d, sr, t, .012 + Math.random() * .02, pegel * .6, 900, 3400); moden(d, sr, t, pegel * .12, [[260, .7, .03], [540, .5, .02]], .3); }
    return d;
  }
  /* Haube, Gehäuse und Tisch färben alles gemeinsam. Je Bus einmal gebaut, denn nach ruhe() ist k.aus neu. */
  const ketten = new WeakMap();
  function kette(k) {
    const aus = k.aus; if (ketten.has(aus)) return ketten.get(aus);
    const c = k.ctx, f = (type, freq, gain, Q) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = freq; b.gain.value = gain; b.Q.value = Q; return b; };
    const ein = c.createGain(), teile = [f('peaking', 185, 5, 1.4), f('peaking', 640, 4, 2.2), f('peaking', 1900, 2, 1.2), f('lowpass', 4300, 0, .5), f('lowpass', 5600, 0, .7)];
    teile.reduce((a, b) => a.connect(b), ein).connect(aus);
    teile.at(-1).connect(k.hall('zimmer', .1)); teile[1].connect(k.hall('gehaeuse', .16));
    ketten.set(aus, ein); return ein;
  }
  function spiele(k, d, t) { const b = k.ctx.createBuffer(1, d.length, k.ctx.sampleRate), q = k.merke(k.ctx.createBufferSource()); b.copyToChannel(d, 0); q.buffer = b; q.connect(kette(k)); q.start(Math.max(t, k.ctx.currentTime)); return q; }
  function tastenklick(k, t, tief) { const z = kette(k); k.stoss({ t, dauer: .007, freq: tief ? 1500 : 2500, pegel: .3, ziel: z }); k.koerper({ t, pegel: tief ? .4 : .2, moden: tief ? [[170, .8, .07], [420, .6, .04], [980, .4, .02]] : [[520, .6, .02], [1350, .5, .012]], ziel: z }); k.stoss({ t: t + .055 + Math.random() * .02, dauer: .005, freq: 2000, pegel: .1, ziel: z }); }

  /* Plant eine Folge von Zeilen auf der Audio-Uhr. Bild und Regalprobe benutzen dasselbe Werk. */
  function neuesWerk(k, melde = () => {}) {
    const w = { kopf: -14, tKopf: 0, tPapier: 0, pos: 0 };
    const sr = () => k.ctx.sampleRate;
    w.zeit = t => { w.tKopf = Math.max(w.tKopf, t); w.tPapier = Math.max(w.tPapier, t); };
    w.vorschub = (um, ab = 0, eilig) => { if (um <= 0) return; const t = Math.max(ab, w.tPapier), dauer = vorschubdauer(um, eilig); spiele(k, klangVorschub(sr(), um, eilig), t); melde({ typ: 'vorschub', t, dauer, von: w.pos, um }); w.pos += um; w.tPapier = t + dauer; };
    w.durchgang = (s, halb) => {
      let a = 0, b = s.length - 1; while (a < s.length && !s[a]) a++; if (a === s.length) return 0; while (!s[b]) b--;
      const v = halb ? TEMPO / 2 : TEMPO, m = halb ? 2 : 1, bew = bewegung(w.kopf, a / m, b / m, v);
      Object.assign(bew, { a, b, v: TEMPO });                          // ab hier zählen die Spalten: immer 960 je Sekunde
      const t = Math.max(w.tKopf, w.tPapier + .006 - bew.erste);
      spiele(k, klangZeile(sr(), bew, s), t); melde({ typ: 'zeile', t, dauer: bew.dauer, bew, s, m, y: w.pos });
      w.kopf = bew.ende; w.tKopf = t + bew.dauer; return t + bew.letzte + .004;
    };
    w.fahre = (ziel, v = TEMPO, ab = 0) => { const teile = [], dauer = strecke(w.kopf, ziel, v, 0, teile), t = Math.max(ab, w.tKopf); if (!dauer) return; const bew = { teile, dauer }; spiele(k, klangZeile(sr(), bew), t); melde({ typ: 'fahrt', t, dauer, bew }); w.kopf = ziel; w.tKopf = t + dauer; };
    w.zeile = (s, vor, nlq) => {
      if (!nlq) { const t = w.durchgang(s); return w.vorschub(vor, t); }
      const [a, b] = schoen(s); let t = w.durchgang(a, true); w.vorschub(.5, t); t = w.durchgang(b, true); w.vorschub(vor - .5, t);
    };
    return w;
  }

  /* ---------- Zeichnung ---------- */
  const F = { vorn: '#d9c89b', oben: '#e8dbb6', licht: '#f5ecd0', schatten: '#bba877', tief: '#96865a', dunkel: '#2a221c', walze: '#3b3633', walzeL: '#57504b', stahl: '#aeb2b4', stahlL: '#d9dcdc', stahlD: '#7d8286', papier: '#faf8f0', papier2: '#f3f0e5', streifen: '#d9ead6', band: '#1d1b20', rechner: '#403c42', rechnerO: '#5a5560', rechnerS: '#2d2a30', glas: '#b9c49a', glasL: '#c8d2ac', taste: '#e4dcc8', tasteS: '#b3a98f' };
  const BREIT = { W: 740, H: 600, S: 32, zeilen: 12, cx: 2.6, px: 82.5, pb: 575, rand: 24, luft: 14, yt: 322, hu: 424, fuss: 590, kopf: 1, bucht: 34, deck: [22, 8], heim: -14,
    rechner: { x: 54, y: 477, b: 632, glas: [68, 490, 320, 102], tasten: [[400, 491, 64, 47], [469, 491, 64, 47], [538, 491, 64, 47], [607, 491, 64, 47]], los: [400, 544, 271, 48] },
    knoepfe: { y: 430, h: 46, x: [320, 397, 474, 551, 636], b: 72 }, schriftgr: 13.5 };
  const SCHMAL = { W: 324, H: 480, S: 28, zeilen: 14, cx: 1.5, px: 17, pb: 290, rand: 14, luft: 5, yt: 222, hu: 282, fuss: 474, kopf: .58, bucht: 9, deck: [5, 2], heim: -4,
    rechner: { x: 3, y: 342, b: 318, glas: [9, 352, 306, 72], tasten: [[9, 430, 52, 45], [64, 430, 52, 45], [119, 430, 60, 45], [182, 430, 60, 45]], los: [246, 430, 69, 45] },
    knoepfe: { y: 288, h: 46, x: [7, 68, 129, 190, 251], b: 60 }, schriftgr: 12.2 };
  const KNOEPFE = [['online', 'Online'], ['zeile', 'Zeile'], ['seite', 'Seite'], ['schoen', 'Schön'], ['netz', 'Netz']];
  const STUECKE = [['text', 'Text'], ['bild', 'Bild'], ['banner', 'Banner'], ['tabelle', 'Tabelle']];
  const kasten = (x, y, b, h, f, r = 0) => `<rect x="${x}" y="${y}" width="${b}" height="${h}"${r ? ` rx="${r}"` : ''} fill="${f}"/>`;
  const flaeche = (d, f, mehr = '') => `<path d="${d}" fill="${f}" ${mehr}/>`;

  function bildHinten(m) {
    const { W, yt, hu, fuss, bucht: u, deck: [o, q] } = m, k = m.kopf, d = [2.5 * k + 1, 9 * k + 2];
    const draht = (x, y, b, h) => kasten(x, y, b, h, '#8b8299') + kasten(x, y, Math.min(b, d[0] * .4) === b ? b : (b > h ? b : d[0] * .4), b > h ? d[0] * .4 : h, '#c3bccf');
    return flaeche(`M${W * .1} ${fuss - 8 * k}H${W - 10 * k}L${W + 16 * k} ${fuss + 5 * k}H${W * .1}z`, 'rgba(0,0,0,.22)') +
      draht(W * .27, 7, d[0], yt) + draht(W * .73 - d[0], 7, d[0], yt) + draht(W * .27 - 26 * k, 7, W * .46 + 52 * k, d[0]) +
      /* Oberseite des Gehäuses und Bucht mit Walze */
      flaeche(`M${o} ${yt - 12 * k}Q${o + 2 * k} ${yt - 20 * k} ${o + 12 * k} ${yt - 20 * k}H${W - o - 12 * k}Q${W - o - 2 * k} ${yt - 20 * k} ${W - o} ${yt - 12 * k}L${W - q} ${hu + 6}H${q}z`, F.oben) +
      flaeche(`M${o + 12 * k} ${yt - 20 * k}H${W - o - 12 * k}V${yt - 17.5 * k}H${o + 10 * k}z`, F.licht) + flaeche(`M${W - o - 12 * k} ${yt - 20 * k}Q${W - o - 2 * k} ${yt - 20 * k} ${W - o} ${yt - 12 * k}L${W - q} ${hu + 6}H${W - q - 12 * k}z`, F.schatten) +
      kasten(u, yt - 8 * k, W - 2 * u, hu - yt + 4 * k, F.dunkel, 5 * k) +
      kasten(u + 5 * k, yt + 26 * k, W - 2 * u - 10 * k, 46 * k, F.walze) + kasten(u + 5 * k, yt + 26 * k, W - 2 * u - 10 * k, 9 * k, F.walzeL) + kasten(u + 5 * k, yt + 58 * k, W - 2 * u - 10 * k, 14 * k, '#2c2826') +
      kasten(u, yt + 30 * k, 12 * k, 38 * k, F.stahlD, 2) + kasten(W - u - 12 * k, yt + 30 * k, 12 * k, 38 * k, F.stahlD, 2);
  }
  function bildVorn(m) {
    const { W, yt, hu, fuss, bucht: u, px, pb, deck: [, q] } = m, k = m.kopf, R = m.rechner, [gx, gy, gb, gh] = R.glas, rr = R.x + R.b, unten = m.H;
    const traktor = (x, r) => `<g transform="translate(${x} ${yt + 6 * k}) scale(${r * k} ${k})"><rect x="-15" y="0" width="40" height="34" rx="3" fill="#6d665d"/><rect x="-15" y="0" width="40" height="3" fill="#8e867a"/><rect x="9" y="3" width="16" height="31" fill="#575048"/><rect x="-6" y="9" width="6" height="17" rx="3" fill="#2f2a26"/></g>`;
    const knopf = ([id, wort], i) => { const x = m.knoepfe.x[i], b = m.knoepfe.b, y = m.knoepfe.y, h = m.knoepfe.h, ky = y + 13, kh = h - 15, rot = id === 'netz';
      return `<g data-taste="${id}">${kasten(x + 2, ky, b - 4, kh + 2, F.tief, 4)}<g class="kappe">${kasten(x + 2, ky, b - 4, kh, rot ? '#c9bd9c' : '#8f8573', 4)}${kasten(x + 2, ky, b - 4, kh - 3, rot ? '#efe6cb' : '#b2a78f', 4)}${kasten(x + 6, ky, b - 12, 2, rot ? '#fbf6e4' : '#cdc3ab')}<text x="${x + b / 2}" y="${ky + kh / 2 + m.schriftgr * .28}" font-size="${m.schriftgr}">${wort}</text></g>${id === 'zeile' || id === 'seite' ? '' : `<rect class="led" x="${x + b / 2 - 8}" y="${y + 4}" width="16" height="5" rx="2.5"/>`}</g>`; };
    const taste = ([id, wort], i) => { const [x, y, b, h] = R.tasten[i]; return `<g data-taste="${id}">${kasten(x, y + 3, b, h - 3, '#1d1b20', 5)}<g class="kappe">${kasten(x, y, b, h - 3, F.tasteS, 5)}${kasten(x, y, b, h - 7, F.taste, 5)}${kasten(x + 4, y, b - 8, 2, '#f7f2e4')}<text x="${x + b / 2}" y="${y + h / 2 + 2}" font-size="${m.schriftgr}">${wort}</text></g><rect class="wahl" x="${x + b / 2 - 10}" y="${y + h - 12}" width="20" height="3.5" rx="1.5"/></g>`; };
    const [lx, ly, lb, lh] = R.los;
    let s = `<defs><clipPath id="nadeldrucker-bucht"><rect x="${u}" y="${yt - 8 * k}" width="${W - 2 * u}" height="${hu - yt + 4 * k}" rx="${5 * k}"/></clipPath><clipPath id="nadeldrucker-front"><path d="M${q} ${hu + 5}H${W - q}V${fuss - 6}a6 6 0 0 1-6 6H${q + 6}a6 6 0 0 1-6-6z"/></clipPath><linearGradient id="nadeldrucker-haube" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a5434" stop-opacity=".2"/><stop offset="1" stop-color="#573823" stop-opacity=".42"/></linearGradient></defs>`;
    /* Traktoren, Führungsstangen, Wagen */
    s += `<g clip-path="url(#nadeldrucker-bucht)">${traktor(px + m.rand / 2 - 6 * k, 1)}${traktor(px + pb - m.rand / 2 + 6 * k, -1)}
      ${kasten(u, yt + 78 * k, W - 2 * u, 6 * k, F.stahl)}${kasten(u, yt + 78 * k, W - 2 * u, 1.8 * k, F.stahlL)}${kasten(u, yt + 95 * k, W - 2 * u, 3 * k, '#15110e')}
      <path class="kabel" fill="none" stroke="#b9b2a4" stroke-width="${4 * k}"/>
      <g class="wagen"><g transform="scale(${k})">
        ${kasten(-52, 26, 104, 34, F.band, 5)}${kasten(-52, 26, 104, 3, '#3f3b45', 1.5)}${kasten(26, 29, 26, 31, '#131116', 4)}<circle cx="-34" cy="45" r="8" fill="#3f3b45"/><path d="M-39 45h10M-34 40v10" stroke="${F.band}" stroke-width="2.5"/>
        ${flaeche('M-15 28L-7 12H7L15 28z', '#2c2930')}${kasten(-11, 15, 22, 3, '#55505c')}
        ${kasten(-20, 24, 40, 40, F.stahlD, 2)}${[0, 1, 2, 3, 4, 5].map(i => kasten(-20 + i * 7, 24, 4, 40, F.stahl) + kasten(-20 + i * 7, 24, 1.4, 40, F.stahlL)).join('')}
        ${kasten(-58, 60, 116, 12, '#4b453f', 2)}${kasten(-58, 60, 116, 2.5, '#6f685f')}</g></g></g>`;
    /* Rauchbraune Haube mit gezahnter Abreißkante */
    const hy = yt + 1, hb = hu - 3 * k; let zahn = `M${u - 5 * k} ${hy + 7 * k}V${hy}`; const zb = 5 * k; for (let x = u - 5 * k; x < W - u + 4 * k; x += zb) zahn += `l${zb / 2} ${-2.6 * k}l${zb / 2} ${2.6 * k}`;
    s += flaeche(`M${u - 5 * k} ${hy}H${W - u + 5 * k}L${W - u + 13 * k} ${hb}H${u - 13 * k}z`, 'url(#nadeldrucker-haube)') +
      flaeche(`M${W * .1} ${hy + 8 * k}H${W * .2}L${W * .16} ${hb}H${W * .06}z`, 'rgba(255,240,215,.13)') + flaeche(`M${W * .22} ${hy + 8 * k}H${W * .235}L${W * .195} ${hb}H${W * .18}z`, 'rgba(255,240,215,.13)') +
      flaeche(zahn + `V${hy + 7 * k}z`, '#8a6a4c') + kasten(u - 5 * k, hy + .5, W - 2 * u + 10 * k, 1.6 * k, '#b8977a') + kasten(u - 13 * k, hb - 5 * k, W - 2 * u + 26 * k, 5 * k, '#5d432f') + kasten(u - 13 * k, hb - 5 * k, W - 2 * u + 26 * k, 1.5 * k, '#93755a');
    /* Front */
    s += `<g clip-path="url(#nadeldrucker-front)">${kasten(0, hu, W, fuss - hu, F.vorn)}${kasten(0, hu + 5, W, 2.6, F.licht)}${kasten(W - q - 12 * k, hu, 12 * k, fuss - hu, F.schatten)}${kasten(0, fuss - 12 * k, W, 12 * k, F.schatten)}${kasten(q, hu, 2.4, fuss - hu, F.licht)}`;
    if (W > 500) {
      for (let i = 0; i < 13; i++) s += kasten(34 + i * 11, 440, 6, 30, F.tief, 3) + kasten(35.5 + i * 11, 441.5, 4.5, 27, '#5d5236', 2);
      s += kasten(190, 442, 112, 26, F.schatten, 2) + kasten(191.5, 443.5, 110.5, 24.5, '#efe5c6', 2) + `<text x="247" y="460" font-size="13.5">9 Nadeln</text>`;
      for (const x of [30, W - 32]) s += `<circle cx="${x}" cy="572" r="5" fill="${F.tief}"/><circle cx="${x - .7}" cy="571.3" r="4" fill="#cbb986"/><path d="M${x - 3.4} 573.4l5.4-4.2" stroke="${F.tief}" stroke-width="1.6"/>`;
      for (let i = 0; i < 4; i++) s += kasten(22, 496 + i * 12, 20, 4, F.schatten, 2) + kasten(W - 46, 496 + i * 12, 20, 4, F.tief, 2);
    }
    s += '</g>' + KNOEPFE.map(knopf).join('');
    /* Walzenknopf */
    if (W > 500) s += `<g>${kasten(W - 13, 344, 13, 50, '#2b2724', 3)}<g class="rad" clip-path="url(#nadeldrucker-rad)"></g>${kasten(W - 13, 344, 13, 3, '#57504b', 1.5)}</g>`;
    /* Der Rechner davor: Anzeige und Tasten */
    s += flaeche(`M${rr - 6} ${R.y + 4}L${Math.min(W, rr + 15)} ${R.y + 26}V${fuss}H${Math.min(W, rr + 15)}L${rr - 6} ${unten}z`, 'rgba(0,0,0,.22)') +
      flaeche(`M${R.x + 8} ${R.y}H${rr - 8}L${rr} ${R.y + 9}V${unten - 5}a5 5 0 0 1-5 5H${R.x + 5}a5 5 0 0 1-5-5V${R.y + 9}z`, F.rechner) + flaeche(`M${R.x + 8} ${R.y}H${rr - 8}L${rr} ${R.y + 9}H${R.x}z`, F.rechnerO) + kasten(R.x + 8, R.y, R.b - 16, 1.8, '#7d7786') +
      flaeche(`M${rr - 8} ${R.y + 9}H${rr}V${unten - 5}a5 5 0 0 1-5 5H${R.x + 5}a5 5 0 0 1-5-5V${unten - 6}H${rr - 8}z`, F.rechnerS) +
      kasten(gx, gy, gb, gh, '#1d1b20', 5) + kasten(gx + 6, gy + 6, gb - 12, gh - 12, F.glas, 2) + kasten(gx + 6, gy + 6, gb - 12, 3, '#98a37b') + flaeche(`M${gx + gb - 6 - gh * .9} ${gy + 9}h${gh * .5}L${gx + gb - 6 - gh * .9} ${gy + gh - 6}h${-gh * .5}z`, F.glasL) +
      STUECKE.map(taste).join('') +
      `<g data-taste="los">${kasten(lx, ly + 3, lb, lh - 3, '#1d1b20', 5)}<g class="kappe">${kasten(lx, ly, lb, lh - 3, '#b85f22', 5)}${kasten(lx, ly, lb, lh - 7, '#f0883a', 5)}${kasten(lx + 4, ly, lb - 8, 2, '#ffb77e')}<text class="los" x="${lx + lb / 2}" y="${ly + lh / 2 + 2}" font-size="${m.schriftgr + 1}">Drucken</text></g></g>`;
    return s;
  }
  /* ---------- Regalbild ---------- */
  const MINI = (() => {
    const zeilen = [22, 32, 42, 58, 68, 78], l = [88, 70, 80, 84, 52, 66];
    return `<svg viewBox="0 0 240 200" aria-hidden="true">${flaeche('M36 200H232L214 150H60z', 'rgba(0,0,0,.22)')}
      ${flaeche('M26 104H214L220 142H20z', '#efe4c4')}${kasten(34, 108, 172, 28, '#2a221c', 3)}${kasten(38, 117, 164, 12, '#4b4541')}
      ${kasten(52, 4, 136, 120, '#fffdf6')}${kasten(180, 4, 8, 120, '#e4e0d2')}${kasten(64, 17, 112, 32, '#cfe6cc')}${kasten(64, 85, 112, 28, '#cfe6cc')}
      ${[10, 24, 38, 52, 66, 80, 94].map(y => `<circle cx="58" cy="${y}" r="3" fill="#e5a800"/><circle cx="182" cy="${y}" r="3" fill="#e5a800"/>`).join('')}
      ${zeilen.map((y, i) => `<path d="M72 ${y}H${72 + l[i]}" stroke="#26232b" stroke-width="4.6" stroke-dasharray="${i % 2 ? '14 3 22 4 9 3' : '20 4 10 3 26 4'}"/>`).join('')}
      <path d="M72 94H124" stroke="#26232b" stroke-width="4.6" stroke-dasharray="20 4 10 3"/>
      ${kasten(116, 100, 30, 22, '#1d1b20', 2)}${kasten(124, 104, 14, 24, '#b9bdbf')}${kasten(128, 104, 2.5, 24, '#7d8286')}${kasten(133, 104, 2.5, 24, '#7d8286')}
      ${flaeche('M30 108H210L215 140H25z', '#5a3a24', 'opacity=".55"')}${kasten(30, 106, 180, 4, '#a07c5c')}
      ${flaeche('M14 140H226V194a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6z', '#d9c89b')}${kasten(14, 140, 212, 4, '#f7efd6')}${flaeche('M212 144H226V194a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6V190H212z', '#b09c69')}
      ${[0, 1, 2, 3, 4].map(i => kasten(28 + i * 10, 154, 5, 26, '#7a6b43', 2)).join('')}
      ${[0, 1, 2].map(i => kasten(104 + i * 26, 160, 21, 16, '#7a6b43', 2) + kasten(104 + i * 26, 158, 21, 14, '#a89b80', 2)).join('')}${kasten(184, 158, 16, 14, '#d8452b', 2)}${kasten(108, 150, 12, 4, '#3f9a47', 2)}</svg>`;
  })();

  /* ---------- Das Gerät ---------- */
  const GRUSS = 'Guten Tag,\ndies ist ein Nadeldrucker.\nJeder Punkt ist ein Schlag.\nMit freundlichen Grüßen';
  function selbsttest(n) {
    const satz = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ0123456789abcdefghijklmnopqrstuvwxyzäöüß!?&%$§()/+*='; const z = ['SELBSTTEST 9 NADELN'.padEnd(n)];
    for (let i = 0; i < 9; i++) z.push((satz + satz).slice(i * 7, i * 7 + n)); return z;
  }

  function aufbau(buehne, k) {
    buehne.innerHTML = `<div class="feld"><svg class="hinten" aria-hidden="true"></svg><canvas class="papier" aria-hidden="true"></canvas><svg class="vorn" aria-hidden="true"></svg>
      <div class="riss" role="slider" tabindex="0" aria-label="Papier an der Perforation abreißen" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" hidden></div>
      <div class="knoepfe" role="group" aria-label="Tasten am Drucker"></div>
      <div class="rechner" role="group" aria-label="Rechner"><textarea class="eingabe" rows="3" spellcheck="false" autocomplete="off" aria-label="Dein Text für den Drucker"></textarea><p class="stand" role="status"></p></div>
      <div class="ausriss" hidden><i></i><canvas role="img"></canvas></div></div>`;
    const $ = s => buehne.querySelector(s), feld = $('.feld'), hinten = $('.hinten'), vorn = $('.vorn'), papier = $('.papier'), rissgriff = $('.riss'), eingabe = $('.eingabe'), stand = $('.stand'), ausriss = $('.ausriss');
    const ruhig = matchMedia('(prefers-reduced-motion:reduce)');
    let M = null, e = 1, dpr = 1, form, OBEN = 18;                      // form: Punktreihen je Seite
    /* Zustand des Druckers */
    let an = true, online = true, nlq = false, wahl = 'text';
    let oben = 0, pos = 0, wagen = -14;                                // oben: oberste Seite, die noch hängt; pos: Papierstelle unter Nadel 1
    let seiten = new Map(), auftragAb = 0;
    let auftrag = [], gesamt = 0, plan = [], werk = null, taktet = false, malt = false, fertig = null, laeuft = false, riss = { f: 0, seite: 1 };
    const texte = { text: GRUSS, banner: 'JUHU' }, tasten = {};

    /* ---- Papier ---- */
    const cy = () => M.cx * 60 / 72, yVon = d => M.yt + (OBEN + d - pos) * cy();
    function neueSeite(nr) {
      const c = document.createElement('canvas'), s = e * dpr; c.width = Math.round(M.pb * s); c.height = Math.ceil(form * cy() * s) + 1;
      const g = c.getContext('2d'), h = form * cy(); g.scale(s, s);
      g.fillStyle = nr & 1 ? F.papier2 : F.papier; g.fillRect(0, 0, M.pb, h + 1);
      g.fillStyle = F.streifen; for (let y = 18; y < form - 6; y += 72) g.fillRect(M.rand + 2, y * cy(), M.pb - 2 * M.rand - 4, Math.min(36, form - y) * cy());
      g.fillStyle = 'rgba(70,60,40,.07)'; g.fillRect(M.pb - 4 * M.kopf, 0, 4 * M.kopf, h); g.fillRect(0, h - 5 * M.kopf, M.pb, 5 * M.kopf);
      g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(0, 0, 2, h);
      g.fillStyle = 'rgba(90,80,60,.42)';
      for (const x of [M.rand, M.pb - M.rand]) for (let y = 1; y < h; y += 4) g.fillRect(x - .4, y, .9, 2);
      for (let x = 1; x < M.pb; x += 6 * M.kopf + 1) { g.fillRect(x, -.6, 4 * M.kopf, 1.2); g.fillRect(x, h - .6, 4 * M.kopf, 1.2); }
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; const r = M.rand * .25;
      for (let y = 9; y < form; y += 18) for (const x of [M.rand / 2, M.pb - M.rand / 2]) { g.beginPath(); g.arc(x, y * cy(), r, 0, 7); g.fill(); }
      g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(80,60,60,.35)';
      for (let y = 9; y < form; y += 18) for (const x of [M.rand / 2, M.pb - M.rand / 2]) { g.beginPath(); g.arc(x, y * cy(), r, 3.3, 5.4); g.arc(x + .8, y * cy() + 1.1, r, 5.4, 3.3, true); g.fill(); }
      return { c, g };
    }
    const seite = nr => { let s = seiten.get(nr); if (!s) { seiten.set(nr, s = { ...neueSeite(nr), punkte: [] }); for (const n of seiten.keys()) if (n < oben - 1 && n < auftragAb) seiten.delete(n); } return s; };
    /* Setzt die Punkte einer Spalte. x in Spalten, y in Punktreihen, bits je Nadel. */
    function setze(x, y, bits, fein) {
      const rx = M.cx * .47, px = M.rand + M.luft + (x + .5) * M.cx;
      for (let n = 0; n < 9; n++) if (bits >> n & 1) {
        const d = y + n + .5, nr = Math.floor(d / form), g = seite(nr).g;
        g.fillStyle = `rgba(32,28,44,${(fein ? .84 : .74) + Math.random() * .16})`; g.beginPath(); g.arc(px + zufall() * .08, (d - nr * form) * cy(), rx, 0, 7); g.fill();
      }
    }
    function maleZeile(ev, bis) {                                      // malt alle Spalten, deren Schlag schon war
      const b = ev.bew, n = b.b - b.a + 1; ev.i ??= 0;
      const soll = Math.min(n, Math.floor((bis - ev.t - b.erste) * b.v) + 1);
      for (; ev.i < soll; ev.i++) { const i = b.r > 0 ? b.a + ev.i : b.b - ev.i; if (ev.s[i]) setze(i / ev.m, ev.y, ev.s[i], ev.m === 2); }
    }
    /* Zeigt das Papier: Seiten von oben, die Abreißstelle hebt sich in schmalen Bahnen. */
    function zeige() {
      const g = papier.getContext('2d'), s = e * dpr, H = M.yt + 74 * M.kopf; g.setTransform(s, 0, 0, s, 0, 0); g.clearRect(0, 0, M.W, H);
      const p = naht(), dach = M.yt - form * cy() - .4;
      g.save(); g.beginPath(); g.rect(0, dach, M.W, H - dach); g.clip();
      for (let nr = Math.max(oben, Math.floor((pos - OBEN - M.yt / cy()) / form)); yVon(nr * form) < H; nr++) {
        const y = yVon(nr * form), h = form * cy(), c = seite(nr).c;
        if (riss.f > 0 && p !== null && nr < p) {
          const b = M.pb / 64;
          for (let i = 0; i < 64; i++) { const u = riss.seite > 0 ? i / 64 : 1 - i / 64, auf = u < riss.f ? Math.pow((riss.f - u) / 1, 1.4) * 44 * M.kopf : 0; g.drawImage(c, i / 64 * c.width, 0, c.width / 64, c.height, M.px + i * b, y - auf, b + .3, h); }
        } else g.drawImage(c, M.px, y, M.pb, h);
      }
      /* Papier biegt sich unter die Walze und oben über den Draht */
      g.fillStyle = 'rgba(60,45,35,.16)'; g.fillRect(M.px, M.yt + 62 * M.kopf, M.pb, 6 * M.kopf); g.fillStyle = 'rgba(60,45,35,.34)'; g.fillRect(M.px, M.yt + 68 * M.kopf, M.pb, 6 * M.kopf);
      if (yVon(oben * form) < dach - .5) { g.fillStyle = 'rgba(60,45,35,.2)'; g.fillRect(M.px, dach, M.pb, 3); g.fillStyle = 'rgba(60,45,35,.08)'; g.fillRect(M.px, dach + 3, M.pb, 5); }
      g.restore();
      const w = vorn.querySelector('.wagen'), x = M.px + M.rand + M.luft + (wagen + .5) * M.cx, y = M.yt + 17 * M.kopf;
      w.setAttribute('transform', `translate(${x.toFixed(2)} ${(y + 7 * M.kopf).toFixed(2)})`);
      const ky = M.yt + 91 * M.kopf, a = M.W * .5, xm = (a + x + M.pb * .56) / 2; vorn.querySelector('.kabel').setAttribute('d', `M${a} ${ky + 6 * M.kopf}H${xm}Q${xm + 16 * M.kopf} ${ky + M.kopf} ${xm} ${ky - 4 * M.kopf}H${x}`);
      const rad = vorn.querySelector('.rad'); if (rad) { let z = ''; for (let i = 0; i < 10; i++) { const u = ((i * 5.2 + pos * .9) % 52 + 52) % 52 - 1; if (u > 2 && u < 48) z += kasten(M.W - 13, 344 + 50 - u, 13, 2, '#4b4541'); } rad.innerHTML = z; }
      const griff = p !== null && !beschaeftigt() && ausriss.hidden; rissgriff.hidden = !griff;
      if (griff) { const y2 = yVon(p * form); rissgriff.style.top = `calc(${y2} * var(--e))`; }
    }
    /* Die unterste Perforation, die über der Abreißkante liegt. */
    function naht() { const p = Math.floor((pos - OBEN + .01) / form); return p > oben && yVon(p * form) > 24 ? p : null; }
    const beschaeftigt = () => plan.length > 0 || auftrag.length > 0;

    /* ---- Druckwerk ---- */
    const uhr = () => k.jetzt - Math.min(.2, k.ctx.outputLatency || 0);
    function dasWerk() { if (!werk) { werk = neuesWerk(k, ev => { plan.push(ev); bilder(); }); werk.kopf = wagen; werk.pos = pos; } werk.zeit(k.jetzt + .012); return werk; }
    function bilder() {
      if (malt) return; malt = true;
      k.bild(() => {
        const t = uhr();
        for (const ev of plan) {
          if (ev.t > t) continue;
          if (ev.sagt) { if (online) melden(ev.sagt); ev.sagt = ''; }
          const u = Math.min(1, (t - ev.t) / ev.dauer);
          if (ev.typ === 'vorschub') pos = ev.von + ev.um * u; else { wagen = ort(ev.bew.teile, t - ev.t); if (ev.s) maleZeile(ev, t); }
        }
        plan = plan.filter(ev => ev.t + ev.dauer > t);
        zeige();
        if (plan.length || laeuft && online) return true;
        return malt = false;
      });
    }
    /* Füllt den Plan immer nur knapp voraus. So wirken Online und Schön schon ab der nächsten Zeile. */
    function takt() {
      if (!laeuft) return taktet = false;
      const w = dasWerk();
      while (auftrag.length && online && an && Math.min(w.tKopf, w.tPapier) < k.jetzt + .16) {
        const z = auftrag.shift(), ab = plan.length;
        if (z.seite) { const ziel = (Math.floor((w.pos - OBEN + .01) / form) + 1) * form + OBEN; if (w.pos - OBEN - Math.floor((w.pos - OBEN + .01) / form) * form > .1) w.vorschub(ziel - w.pos, w.tKopf - .03, true); w.fahre(M.heim); }
        else if (z.punkte) w.zeile(z.punkte, 8, false);
        else w.zeile(spalten(z.zeile, M.S), 12, z.nlq ?? nlq);
        if (!z.seite && plan[ab]) plan[ab].sagt = `Druckt ${z.punkte ? 'Streifen' : 'Zeile'} ${gesamt - auftrag.filter(x => !x.seite).length} von ${gesamt}`;
      }
      if (auftrag.length || plan.length) { k.nach(.04, takt); return; }
      laeuft = taktet = false; bereit(); zeige(); const f = fertig; fertig = null; f?.();
    }
    function drucke(werkstueck) {
      if (!werkstueck.length) return Promise.resolve();
      ablegen(true); heile(); auftragAb = Math.floor((pos - OBEN + .01) / form);
      inhalt = werkstueck[0].punkte ? letztes === 'bild' ? 'Mond über einem See' : 'Banner' : werkstueck.map(z => z.zeile.trim()).join(' '); auftrag = [...werkstueck, { seite: 1 }]; gesamt = werkstueck.length; starte(); return new Promise(r => fertig = r);
    }
    function starte() { laeuft = true; beschriften(); melden(online ? 'Der Drucker empfängt' : 'Der Drucker ist offline. Drück Online.'); if (!taktet) { taktet = true; takt(); } bilder(); }
    const heile = () => { if (riss.f) { riss.f = 0; zeige(); } };

    /* ---- Anzeige ---- */
    const melden = s => { if (stand.textContent === s) return; stand.setAttribute('aria-live', s.startsWith('Druckt ') ? 'off' : 'polite'); stand.textContent = s; };
    function bereit() { beschriften(); melden(!an ? 'Der Drucker ist aus.' : !online ? 'Offline' : naht() !== null ? 'Fertig. Zieh quer über die Lochlinie.' : 'Bereit'); }
    function beschriften() {
      vorn.dataset.an = an; vorn.dataset.online = online && an; vorn.dataset.schoen = nlq && an; vorn.dataset.wahl = wahl;
      const l = vorn.querySelector('.los'); if (l) l.textContent = laeuft ? 'Stopp' : 'Drucken'; if (tasten.los) tasten.los.setAttribute('aria-label', laeuft ? 'Druck stoppen' : 'Drucken');
      tasten.online?.setAttribute('aria-pressed', online); tasten.schoen?.setAttribute('aria-pressed', nlq); tasten.netz?.setAttribute('aria-pressed', an);
      for (const [id] of STUECKE) tasten[id]?.setAttribute('aria-pressed', wahl === id);
    }
    function waehle(id) {
      if (texte[wahl] !== undefined) texte[wahl] = eingabe.value;
      wahl = id; const frei = id in texte; eingabe.readOnly = !frei; eingabe.maxLength = id === 'banner' ? 8 : 160;
      eingabe.value = frei ? texte[id] : id === 'bild' ? `Mond über dem See, ${M.S * 6} mal 112 Punkte in 14 Streifen` : 'Quadrate und Wurzeln der ersten fünf Primzahlen';
      eingabe.setAttribute('aria-label', id === 'banner' ? 'Dein Wort für das Banner, höchstens acht Zeichen' : frei ? 'Dein Text für den Drucker' : 'Gewähltes Druckstück'); beschriften();
    }

    /* ---- Tasten ---- */
    const druck = id => { const g = vorn.querySelector(`[data-taste="${id}"]`); if (g) { g.classList.add('gedrueckt'); setTimeout(() => g.classList.remove('gedrueckt'), 110); } };
    const TUN = {
      online() { if (!an) return melden('Der Drucker ist aus.'); online = !online; if (laeuft) { beschriften(); online ? melden('Druckt weiter') : melden('Angehalten. Online druckt weiter.'); if (online) { werk?.zeit(k.jetzt + .05); bilder(); } } else bereit(); },
      zeile() { vorschub(false); }, seite() { vorschub(true); },
      schoen() { if (!an) return melden('Der Drucker ist aus.'); nlq = !nlq; beschriften(); if (!laeuft) melden(nlq ? 'Schönschrift: zwei Durchgänge' : 'Entwurf: ein Durchgang'); },
      netz() { if (an) { ablegen(true); anhalten(); k.ruhe(); an = false; tastenklick(k, k.jetzt + .01, true); bereit(); zeige(); } else einschalten(); },
      los() {
        if (laeuft) { if (gesamt) { auftrag = auftrag.length ? [{ seite: 1 }] : []; online = true; beschriften(); melden('Gestoppt'); } return; }
        if (!an) return melden('Der Drucker ist aus. Schalte ihn mit Netz ein.');
        if (texte[wahl] !== undefined) texte[wahl] = eingabe.value;
        const w = wahl === 'text' ? textwerk(eingabe.value, M.S) : wahl === 'bild' ? nachtbild(M.S * 6) : wahl === 'banner' ? banner(eingabe.value, M.S * 6) : tabelle(M.S);
        if (!w.length) { melden('Tippe zuerst einen Text ein.'); eingabe.focus(); return; }
        drucke(w);
      }
    };
    for (const [id] of STUECKE) TUN[id] = () => { waehle(id); if (!laeuft) bereit(); };
    function vorschub(ganz) {
      if (!an) return melden('Der Drucker ist aus.');
      if (laeuft && (online || plan.length)) return melden(online ? 'Erst Online drücken, dann vorschieben.' : 'Moment, die Zeile läuft noch.');
      ablegen(true); heile(); const w = dasWerk();
      if (ganz) { const nr = Math.floor((w.pos - OBEN + .01) / form); w.vorschub((nr + 1) * form + OBEN - w.pos, 0, true); } else w.vorschub(12);
      if (!laeuft) { gesamt = 0; letztes = 'text'; inhalt = 'leeres Papier'; auftragAb = Math.floor((pos - OBEN + .01) / form); laeuft = true; taktet = true; takt(); } bilder();
    }
    function einschalten() {
      an = true; online = true; beschriften(); melden('Der Kopf sucht den Anschlag'); tastenklick(k, k.jetzt + .01, true);
      const w = dasWerk(), t0 = k.jetzt; w.zeit(t0 + .22);
      w.fahre(-22, 420);                                               // langsam an den linken Anschlag, dort rutscht der Motor ein paar Schritte
      const d = new Float32Array(Math.ceil(.22 * k.ctx.sampleRate)), tA = w.tKopf - .012; for (let i = 0; i < 5; i++) moden(d, k.ctx.sampleRate, i * .0115, .3 * (1 - i * .13), [[132, .8, .05], [340, .7, .03], [910, .5, .014], [1880, .3, .007]], .04); spiele(k, d, tA);
      w.tKopf += .1; w.fahre(M.S * 6 * .6); w.fahre(M.heim); w.vorschub(.5, w.tKopf - .05); w.pos -= .5; plan.at(-1).um = 0;
      gesamt = 0; laeuft = taktet = true; takt(); bilder(); return new Promise(r => fertig = r);
    }
    /* ---- Abreißen ---- */
    let zuletzt = 0, stegrest = 0;
    function reisse(bis) {                                             // bis: 0..1, hörbar Steg für Steg
      if (bis <= riss.f) return; const STEGE = 96;
      stegrest += (bis - riss.f) * STEGE; riss.f = Math.min(1, bis); const n = Math.floor(stegrest); stegrest -= n;
      if (n) { const t = k.jetzt + .006, d = Math.max(.012, Math.min(.09, t - zuletzt)); zuletzt = t; spiele(k, klangRiss(k.ctx.sampleRate, n, d), t); }
      rissgriff.setAttribute('aria-valuenow', Math.round(riss.f * 100));
    }
    function vollends(sek = .16) { const von = riss.f; zuletzt = k.jetzt; return new Promise(r => k.bild(s => { reisse(von + (1 - von) * Math.min(1, s / sek)); zeige(); if (s < sek) return true; abgerissen(); r(); return false; })); }
    function abgerissen() {
      const p = naht(); if (p === null) return; const ab = Math.max(oben, Math.min(auftragAb, p - 1)), n = p - ab, s = e * dpr, hE = form * cy(), quer = letztes === 'banner', sr = k.ctx.sampleRate;
      const c = ausriss.querySelector('canvas'); c.width = Math.round(M.pb * s); c.height = Math.round(n * hE * s); const g = c.getContext('2d');
      for (let i = 0; i < n; i++) g.drawImage(seite(ab + i).c, 0, Math.round(i * hE * s));
      const y0 = yVon(ab * form); oben = p; riss.f = 0; stegrest = 0; for (const nr of seiten.keys()) if (nr < oben) seiten.delete(nr);
      c.setAttribute('aria-label', `Abgerissener Ausdruck: ${inhalt}`);
      ausriss.style.cssText = `left:calc(${M.px} * var(--e));top:calc(${y0} * var(--e));width:calc(${M.pb} * var(--e));height:calc(${n * hE} * var(--e))`;
      ausriss.style.transition = 'none'; ausriss.style.opacity = 1; ausriss.style.transform = `translateY(${-24 * M.kopf * e}px) rotate(${riss.seite * .8}deg)`; ausriss.hidden = false;
      spiele(k, klangBlatt(sr, .34, .5), k.jetzt + .01); spiele(k, klangBlatt(sr, .16, .3), k.jetzt + (ruhig.matches ? .05 : .55));
      const mx = M.W / 2 - (M.px + M.pb / 2), gross = quer ? Math.min((M.W - 24) / (n * hE), (M.hu - 20) / M.pb) : Math.min(1, (M.hu + 20) / (n * hE)), mitte = quer || n > 1 ? M.hu / 2 + 14 : M.yt / 2 + 58 * M.kopf;
      ausriss.offsetWidth; ausriss.style.transition = ruhig.matches ? 'none' : ''; ausriss.style.transform = `translate(${mx * e}px,${(mitte - y0 - n * hE / 2) * e}px) rotate(${quer ? -91.5 : -2.2}deg) scale(${gross})`;
      ausriss.classList.toggle('quer', quer);
      rissgriff.setAttribute('aria-valuenow', 0); melden('Abgerissen'); zeige(); ablegeuhr?.(); ablegeuhr = k.nach(8, () => ablegen());
    }
    let ablegeuhr = null, letztes = 'text', inhalt = 'Selbsttest';
    function ablegen(sofort) {
      ablegeuhr?.(); ablegeuhr = null; if (ausriss.hidden || ausriss.dataset.geht && !sofort) return;
      const weg = () => { ausriss.hidden = true; delete ausriss.dataset.geht; };
      if (ruhig.matches || document.hidden) return weg();
      ausriss.dataset.geht = 1; ausriss.style.opacity = 0; ausriss.style.transform += ' translateY(40px)'; setTimeout(() => { if (ausriss.dataset.geht) { weg(); if (!laeuft) { bereit(); zeige(); } } }, 320);
    }
    ausriss.onclick = () => ablegen();
    eingabe.onkeydown = ev => { if (ev.key === 'Enter' && !ev.isComposing && (wahl !== 'text' || ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); if (!laeuft) tasten.los.click(); } };
    let greift = null;
    const anteil = ev => { const r = rissgriff.getBoundingClientRect(), x = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)); return riss.seite > 0 ? x : 1 - x; };
    rissgriff.onpointerdown = ev => { if (greift !== null || beschaeftigt()) return; ev.preventDefault(); greift = ev.pointerId; rissgriff.setPointerCapture(ev.pointerId); if (!riss.f) { const r = rissgriff.getBoundingClientRect(); riss.seite = ev.clientX < r.left + r.width / 2 ? 1 : -1; } zuletzt = k.jetzt; };
    rissgriff.onpointermove = ev => { if (ev.pointerId !== greift) return; reisse(anteil(ev)); zeige(); if (riss.f > .985) { greift = null; abgerissen(); } };
    rissgriff.onpointerup = rissgriff.onpointercancel = ev => { if (ev.pointerId !== greift) return; greift = null; if (riss.f > .55 && ev.type === 'pointerup') vollends(.14); };
    rissgriff.onkeydown = ev => {
      if (beschaeftigt() || naht() === null) return;
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); vollends(.5).then(() => tasten.los.focus({ preventScroll: true })); }
      else if (ev.key === 'ArrowRight' || ev.key === 'ArrowUp') { ev.preventDefault(); if (!riss.f) riss.seite = 1; zuletzt = k.jetzt - .05; reisse(riss.f + .1); zeige(); if (riss.f > .985) { abgerissen(); tasten.los.focus({ preventScroll: true }); } }
    };

    /* ---- Aufbau je Breite ---- */
    function vermesse() {
      const b = buehne.clientWidth; if (!b) return;
      const neu = b < 630 ? SCHMAL : BREIT, e2 = Math.min(b, neu === SCHMAL ? 420 : 760) / neu.W, d2 = Math.min(3, Math.max(1.5, devicePixelRatio || 1));
      if (neu === M && Math.abs(e2 - e) < .002 && d2 === dpr) return;
      const wechsel = neu !== M; if (wechsel && M) { anhalten(); }
      const alt = seiten; M = neu; e = e2; dpr = d2; form = M.zeilen * 12;
      feld.style.setProperty('--e', e + 'px'); feld.style.width = M.W * e + 'px'; feld.style.height = M.H * e + 'px'; feld.dataset.form = M === BREIT ? 'breit' : 'schmal';
      papier.width = Math.round(M.W * e * dpr); papier.height = Math.round((M.yt + 74 * M.kopf) * e * dpr); papier.style.height = (M.yt + 74 * M.kopf) * e + 'px';
      if (wechsel) {
        for (const [s, inhalt] of [[hinten, bildHinten(M)], [vorn, bildVorn(M)]]) { s.setAttribute('viewBox', `0 0 ${M.W} ${M.H}`); s.innerHTML = inhalt; }
        const platz = (el, x, y, w, h) => { el.style.cssText = `left:calc(${x} * var(--e));top:calc(${y} * var(--e));width:calc(${w} * var(--e));height:calc(${h} * var(--e))`; };
        KNOEPFE.forEach(([id], i) => platz(tasten[id], M.knoepfe.x[i], M.knoepfe.y, M.knoepfe.b, M.knoepfe.h));
        STUECKE.forEach(([id], i) => platz(tasten[id], ...M.rechner.tasten[i])); platz(tasten.los, ...M.rechner.los);
        const [gx, gy, gb, gh] = M.rechner.glas; platz(eingabe, gx + 12, gy + 9, gb - 24, 0); eingabe.style.height = M === BREIT ? '57px' : '36px'; platz(stand, gx + 12, gy + gh - 25, gb - 24, 17);
        rissgriff.style.left = `calc(${M.px} * var(--e))`; rissgriff.style.width = `calc(${M.pb} * var(--e))`;
        /* Frisch aufgestellt: der Selbsttest hängt noch im Gerät */
        seiten = new Map(); oben = 0; auftragAb = 0; wagen = M.heim; pos = form + OBEN; werk = null; letztes = 'text'; ablegen(true);
        selbsttest(M.S).forEach((z, i) => spalten(z, M.S).forEach((b, x) => { if (b) setze(x, OBEN + i * 12, b, false); }));
        if (!(wahl in texte)) waehle(wahl);
      } else { seiten = new Map(); for (const [nr, s] of alt) { const n = seite(nr); n.g.save(); n.g.setTransform(1, 0, 0, 1, 0, 0); n.g.drawImage(s.c, 0, 0, n.c.width, n.c.height); n.g.restore(); } ablegen(true); }
      bereit(); zeige();
    }
    const knopfreihe = $('.knoepfe'), rechner = $('.rechner');
    const NAMEN = { online: 'Online', zeile: 'Eine Zeile vorschieben', seite: 'Bis zur nächsten Seite vorschieben', schoen: 'Schönschrift', netz: 'Netzschalter', los: 'Drucken', text: 'Eigenen Text wählen', bild: 'Punktbild wählen', banner: 'Banner wählen', tabelle: 'Zahlentabelle wählen' };
    for (const [id] of [...KNOEPFE, ...STUECKE, ['los']]) {
      const b = tasten[id] = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', NAMEN[id]); b.dataset.id = id;
      b.onclick = () => { druck(id); if (id !== 'netz') tastenklick(k, k.jetzt + .008); if (id === 'los' && !laeuft && an) letztes = wahl; TUN[id](); }; (KNOEPFE.some(x => x[0] === id) ? knopfreihe : rechner).append(b);
    }
    /* Alles anhalten; was schon gedruckt ist, bleibt auf dem Papier. */
    function anhalten() {
      for (const ev of plan) if (ev.typ === 'vorschub' && M) pos = ev.von + ev.um;
      pos = Math.round(pos * 2) / 2; plan = []; auftrag = []; werk = null; laeuft = taktet = malt = false; fertig = null; wagen = M ? M.heim : -14; greift = null; ablegeuhr = null;
    }
    eingabe.value = texte.text; eingabe.maxLength = 160; vermesse(); new ResizeObserver(vermesse).observe(buehne);

    return {
      ruhe() { anhalten(); an = true; online = true; riss.f = 0; ausriss.hidden = true; delete ausriss.dataset.geht; if (M) { bereit(); zeige(); } },
      async vorfuehren() {
        if (naht() !== null) { riss.seite = 1; await k.warte(.25); await vollends(.75); await k.warte(1.5); ablegen(); await k.warte(.2); }
        druck('netz'); await einschalten(); await k.warte(.2);
        druck('los'); tastenklick(k, k.jetzt + .008); letztes = 'text';
        const text = (z, n) => ({ zeile: z, nlq: n });
        await drucke([text('Entwurf: ein Durchgang,', false), text('schnell und ein wenig blass.', false), text('', false), text('Schönschrift: zwei Durchgänge', true), text('um einen halben Punkt', true), text('versetzt.', true)].map(z => z.zeile.length > M.S ? { ...z, zeile: 'Schönschrift: zweimal, dabei' } : z));
        await k.warte(.6);
      }
    };
  }

  Museum.exponat({
    id: 'nadeldrucker', name: 'Nadeldrucker',
    zeit: 'An Bürorechnern und Heimcomputern von etwa 1980 bis Mitte der 1990er Jahre',
    bedienung: 'Tippe deinen Text in die Anzeige, drücke Drucken und reiß das Blatt danach quer an der Lochlinie ab. Schön druckt jede Zeile zweimal und leicht versetzt, Online hält den Druck an.',
    schild: {
      was: 'Ein Nadeldrucker schreibt nicht mit Buchstaben, sondern mit einer Reihe dünner Drähte, hier sind es neun, die durch ein Farbband auf das Papier schlagen. Aus ihren Punkten entstanden in den 1980er Jahren Rechnungen, Listen, Schulreferate und meterlange Banner. Das Papier kam als endloser Stapel und wurde an den Lochrändern durch das Gerät gezogen.',
      ende: 'Leise war er nie: 1989 schrieb die Computerwoche, fast alle Modelle lägen deutlich über 55 Dezibel, und sah den Tintenstrahler schon an seiner Stelle. Um 1995 hatte der Tintenstrahl ihn im Massenmarkt überholt, im Büro druckte der Laser. Ganz weg ist er nicht. Wo ein Formular mehrere Durchschläge hat, muss noch immer etwas zuschlagen.',
      klang: 'Ein schnelles Modell mit neun Nadeln schaffte 160 Zeichen in der Sekunde, jedes sechs Punktspalten breit. Das sind 960 Schläge je Sekunde, bei späteren Geräten noch mehr, und so dicht hört das Ohr keine Schläge mehr, sondern einen Ton knapp unter dem zweigestrichenen h. Jede Wortlücke schneidet ein Loch hinein, eine Linie ergibt einen dünnen Dauerton, und je mehr Nadeln zugleich treffen, desto lauter kreischt es. Dazwischen hörst du den Schrittmotor des Wagens und das kurze Ratschen, mit dem die Stacheln das Papier weiterziehen.'
    },
    quellen: [
      { titel: 'Handbuch Epson FX-80: 160 Zeichen je Sekunde und 150 ms je Zeilenvorschub (Seite 334), Zeichenraster mit sechs Spalten (Seite 274)', url: 'https://www.manualslib.com/manual/1226962/Epson-Fx-80.html?page=334' },
      { titel: 'US-Patent 5,240,336: Nadeldrucker mit gedämpftem Druckgeräusch, Nadelfrequenz 1157 Hz, 64 bis 67 dB(A)', url: 'https://patents.google.com/patent/US5240336' },
      { titel: 'Computerwoche, 22. September 1989: Lautstarker Kampf um den leisen Luxus im Büro', url: 'https://www.computerwoche.de/article/2776146/lautstarker-kampf-um-den-leisen-luxus-im-buero.html' },
      { titel: 'Wikipedia (englisch): Dot matrix printing', url: 'https://en.wikipedia.org/wiki/Dot_matrix_printing' }
    ],
    mini: MINI,
    probe(k, t) {
      const w = neuesWerk(k); w.zeit(t); w.kopf = -14;
      const z1 = 'Jeder Punkt ist ein Schlag, und tausend Schläge   sind ein Ton.', z2 = 'In den Lücken zwischen den Wörtern   ist es   kurz still. ------';
      w.zeile(spalten(z1, z1.length), 12); w.zeile(spalten(z2, z2.length), 12); w.vorschub(24, w.tPapier + .09, true); w.fahre(-14);
      return Math.max(w.tKopf, w.tPapier) - t + .15;
    },
    aufbau
  });
})();
