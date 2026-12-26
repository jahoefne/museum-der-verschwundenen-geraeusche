/* Schreibmaschine: mechanische Büromaschine mit Typenhebeln, Hemmung, Glocke und Wagenrücklauf. */
(() => {
  'use strict';

  const zuf = (a, b) => a + Math.random() * (b - a);

  /* ------------------------------------------------------------------ Klang
     Jedes Ereignis der Mechanik ist ein kurzer, selbst gerechneter Puffer in mehreren Fassungen:
     moden = [Hz, Pegel, Zeitkonstante in ms], rausch = [Filterfrequenz, Güte, Pegel, Zeitkonstante in ms, tief?], ab = Versatz in ms. */
  const TEILE = {
    finger:   { ms: 60,  n: 4, s: [{ rausch: [[1100, .7, .5, 3, 1]], moden: [[205, .5, 8], [640, .3, 5]] }] },
    hebel:    { ms: 50,  n: 5, s: [{ rausch: [[2600, 1.4, .6, 1.8]], moden: [[1750, .3, 8], [3080, .22, 6]] }, { ab: 7, g: .5, rausch: [[2100, 1.2, .5, 1.5]], moden: [[1320, .3, 6]] }] },
    type:     { ms: 260, n: 7, s: [
      { rausch: [[3400, .5, 2.1, 1.1], [1700, .8, 1, 6], [5400, .8, .9, 2.4]], moden: [[158, .2, 28], [286, .31, 22], [466, .33, 17], [815, .33, 20], [1185, .34, 23], [1690, .33, 18], [2340, .28, 14], [3140, .2, 10], [4250, .09, 6]] },
      { ab: 1.5, moden: [[552, .09, 46], [1012, .055, 60], [1430, .035, 52]] }] },
    hemmung:  { ms: 80,  n: 6, s: [{ rausch: [[3500, 1.1, .8, 1.1]], moden: [[2050, .32, 7], [2890, .26, 5], [3900, .1, 4]] }, { ab: 3.6, g: .8, rausch: [[2500, 1, .6, 1.6]], moden: [[242, .5, 14], [1510, .3, 8], [2360, .2, 6]] }] },
    rueckfall:{ ms: 110, n: 5, s: [{ rausch: [[900, .7, .7, 5, 1]], moden: [[372, .5, 14], [715, .36, 11], [1440, .16, 9], [2580, .06, 8]] }, { ab: 10, g: .45, rausch: [[1300, .9, .5, 3]], moden: [[690, .4, 9], [1620, .2, 7]] }] },
    leer:     { ms: 170, n: 4, s: [{ rausch: [[760, .7, 1, 8, 1]], moden: [[128, .55, 32], [243, .55, 21], [428, .34, 15], [905, .1, 12]] }, { ab: 13, g: .4, rausch: [[1500, 1, .5, 2]], moden: [[610, .4, 9]] }] },
    heben:    { ms: 240, n: 3, s: [{ g: .3, rausch: [[1500, .8, .6, 16]] }, { ab: 34, rausch: [[1400, .7, .8, 6, 1]], moden: [[118, .6, 42], [204, .5, 34], [362, .34, 24], [910, .18, 18], [1770, .08, 12]] }] },
    senken:   { ms: 240, n: 3, s: [{ rausch: [[1100, .7, .9, 7, 1]], moden: [[104, .7, 48], [178, .5, 36], [330, .36, 24], [780, .16, 18], [2100, .05, 10]] }, { ab: 21, g: .35, rausch: [[1700, 1, .5, 3]], moden: [[240, .5, 20], [980, .3, 12]] }] },
    zahn:     { ms: 40,  n: 9, s: [{ rausch: [[2900, .9, 1, .9]], moden: [[1470, .34, 5], [2560, .3, 4], [3650, .12, 3], [505, .22, 6]] }] },
    ratsche:  { ms: 90,  n: 5, s: [{ rausch: [[2100, 1, .9, 1.6]], moden: [[925, .42, 12], [1640, .36, 10], [2770, .16, 6], [310, .3, 12]] }, { ab: 5, g: .5, rausch: [[2900, 1, .6, 1]] }] },
    anschlag: { ms: 420, n: 3, s: [{ rausch: [[2300, .6, .9, 5, 1], [1500, .8, .5, 9]], moden: [[91, .7, 62], [147, .6, 52], [264, .46, 40], [612, .22, 46], [1118, .15, 38], [2040, .08, 22], [3180, .03, 14]] },
      { ab: 27, g: .32, rausch: [[1900, .9, .7, 3]], moden: [[160, .6, 30], [840, .3, 18]] }, { ab: 46, g: .16, rausch: [[2300, .9, .7, 2]], moden: [[930, .3, 14]] }] },
    glocke:   { ms: 2300, n: 2, s: [{ g: .25, rausch: [[3000, 1, .7, 1.4]], moden: [[1160, .3, 9]] }, { ab: .6, streu: .004, moden: [[2296, .55, 420], [2305, .4, 380], [5480, .055, 170], [5512, .03, 150], [3730, .05, 60], [1148, .045, 90]] }] },
    klirr:    { ms: 180, n: 4, s: [{ rausch: [[2600, .8, 1, 2.2]], moden: [[1240, .34, 20], [1980, .36, 24], [2870, .24, 18], [3920, .1, 12], [420, .3, 14]] }, { ab: 16, g: .55, rausch: [[2100, 1, .7, 2]], moden: [[1560, .4, 14], [2440, .26, 11]] }, { ab: 38, g: .3, rausch: [[1800, 1, .6, 2]], moden: [[1310, .4, 12]] }] }
  };

  function rechne(ctx, { ms, s }) {
    const sr = ctx.sampleRate, n = Math.ceil(ms / 1000 * sr), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    for (const { ab = 0, g = 1, streu = .035, moden = [], rausch = [] } of s) {
      const i0 = Math.round(ab / 1000 * sr * (ab ? zuf(.85, 1.15) : 1));
      for (const [f, p, tau] of moden) {
        const w = 2 * Math.PI * f * zuf(1 - streu, 1 + streu) / sr, r = Math.exp(-1000 / (tau * sr)), a = g * p * (streu > .01 ? zuf(.72, 1.28) : 1), c = 2 * r * Math.cos(w);
        let y1 = 0, y2 = -a * Math.sin(w) / r;                  // gedämpfte Schwingung als Rekursion, beginnt bei null
        for (let i = i0; i < n; i++) { const y = c * y1 - r * r * y2; d[i] += y; y2 = y1; y1 = y; }
      }
      for (const [f, q, p, tau, tief] of rausch) {
        const F = 2 * Math.sin(Math.PI * Math.min(f * zuf(.93, 1.07), sr / 6.5) / sr), r = Math.exp(-1000 / (tau * sr));
        let lo = 0, ba = 0, h = g * p; const an = Math.max(2, sr * .00015);
        for (let i = i0; i < n && h > 1e-5; i++) { const x = (Math.random() * 2 - 1) * h * Math.min(1, (i - i0) / an); lo += F * ba; ba += F * (x - lo - ba / q); d[i] += tief ? lo : ba; h *= r; }
      }
    }
    let m = 0; const ende = Math.min(n, sr * .01) | 0;
    for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(d[i]));
    for (let i = 0; i < n; i++) d[i] *= (i > n - ende ? (n - i) / ende : 1) / (m || 1);
    return b;
  }
  const bank = new WeakMap();
  function teil(ctx, name) {
    let l = bank.get(ctx); if (!l) bank.set(ctx, l = {});
    if (!l[name]) { l[name] = []; for (let i = 0; i < TEILE[name].n; i++) l[name].push(rechne(ctx, TEILE[name])); l[name].letzt = -1; }
    let i; do i = Math.floor(Math.random() * l[name].length); while (l[name].length > 1 && i === l[name].letzt);
    l[name].letzt = i; return l[name][i];
  }
  /* Ein Ereignis abspielen: trocken, dazu Blechgehäuse und etwas Büro. */
  function klang(k, t, name, pegel, { rate = 1, blech = .3, raum = .14 } = {}) {
    const q = k.merke(k.ctx.createBufferSource()), g = k.ctx.createGain();
    q.buffer = teil(k.ctx, name); q.playbackRate.value = rate * zuf(.985, 1.015); g.gain.value = pegel;
    q.connect(g).connect(k.aus);
    if (blech) g.connect(k.hall('gehaeuse', blech)); if (raum) g.connect(k.hall('zimmer', raum));
    q.start(Math.max(0, t));
  }

  const FLUG = .03;                                         // von der Taste bis zum Abdruck
  /* Der ganze Anschlag. lage (0..1) ist der Platz im Hebelkorb: Jede Type klingt etwas anders. */
  function klangAnschlag(k, t, { lage = .5, kraft = 1, schritt = true, flug = FLUG } = {}) {
    const rate = .95 + .1 * lage, t1 = t + flug * zuf(.94, 1.08), p = kraft * zuf(.86, 1.1);
    klang(k, t, 'finger', .085 * p, { raum: 0 });
    klang(k, t + flug * .42, 'hebel', .05 * p, { rate, raum: 0 });
    klang(k, t1, 'type', .6 * p, { rate, blech: .45, raum: .24 });
    if (schritt) klang(k, t1 + zuf(.02, .025), 'hemmung', .2 * zuf(.85, 1.15));
    klang(k, t1 + zuf(.052, .066), 'rueckfall', .18 * zuf(.8, 1.2), { rate });
  }
  function klangLeer(k, t) { klang(k, t, 'leer', .32 * zuf(.9, 1.1)); klang(k, t + zuf(.028, .034), 'hemmung', .17); klang(k, t + zuf(.085, .1), 'rueckfall', .06); }
  function klangGlocke(k, t) { klang(k, t, 'glocke', .29, { blech: .1, raum: .2 }); }
  function klangSchaltung(k, t) { klang(k, t, 'hebel', .08); klang(k, t + .012, 'ratsche', .26); klang(k, t + .043, 'ratsche', .32, { rate: 1.05 }); return .07; }
  /* Wagenlauf über n Zeichen: Die Klinke rattert über die Zähne, zwei Klicks je Zeichen, erst langsam, dann schneller. */
  const laufdauer = n => n ? .15 + .0112 * n : 0, KRUMM = 1.32;
  function klangLauf(k, t, n) {
    const T = laufdauer(n), z = n * 2;
    for (let i = 1; i <= z; i++) klang(k, t + T * Math.pow(i / z, 1 / KRUMM) + zuf(-.0011, .0011), 'zahn', (.1 + .11 * i / z) * (i % 2 ? 1 : .66) * zuf(.75, 1.2), { rate: i % 2 ? 1 : 1.08, raum: .06 });
    if (n > 1) { const r = k.rauschen('rosa'), f = k.ctx.createBiquadFilter(), g = k.ctx.createGain(); f.type = 'bandpass'; f.frequency.setValueAtTime(380, t); f.frequency.linearRampToValueAtTime(820, t + T); f.Q.value = .8;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.1, t + T * .85); g.gain.linearRampToValueAtTime(0, t + T + .012); r.connect(f).connect(g).connect(k.aus); r.start(t, zuf(0, 3)); r.stop(t + T + .05); }
    klang(k, t + T, 'anschlag', n > 2 ? .34 + .22 * Math.min(1, n / 20) : .16, { raum: .2 });
    return T;
  }

  /* ------------------------------------------------------------------ Bau */
  const BREITE = 28, SCHRITT = 10, GLOCKE = 8, ZEILE = 20, X0 = 370, Y0 = 206, WEG = BREITE * SCHRITT / 2;
  const REIHEN = [[...'234567890ß´'].map((z, i) => [z, '"§%/&\'()=?`'[i]]), [...'qwertzuiopü'], [...'asdfghjklöä'], [...'yxcvbnm', [',', ';'], ['.', ':'], ['-', '_']]]
    .map(r => r.map(z => Array.isArray(z) ? z : [z, z.toUpperCase()]));
  const TASTEN = {}, ORT = {};                              // ORT: Zeichen → [Taste, groß?]
  /* Die Hebel liegen spaltenweise nebeneinander: 2 q a y 3 w s x … */
  { let i = 0; for (let s = 0; s < 11; s++) for (const r of REIHEN) if (r[s]) { const [a, b] = r[s]; TASTEN[a] = { nr: i++, klein: a, gross: b, dx: zuf(-.35, .35), dy: zuf(-.75, .75), rot: zuf(-1.6, 1.6) }; ORT[a] = [a, false]; ORT[b] = [a, true]; } }
  const HEBEL = Object.keys(TASTEN).length;
  /* Was die Maschine nicht hat, behilft sie sich wie früher: 1 ist ein kleines l, das Ausrufezeichen entsteht aus zwei Typen. */
  const ERSATZ = { '1': 'l', '!': "'\b.", '„': '"', '“': '"', '”': '"', '‚': "'", '‘': "'", '’': "'", '–': '-', '—': '-', '…': '...', 'ẞ': 'SS', '\u00a0': ' ' };
  function zerlegen(z) {
    if (z === ' ' || ORT[z]) return [z]; if (ERSATZ[z]) return [...ERSATZ[z]];
    const [g, ...m] = z.normalize('NFD'); if (ORT[g] && m[0] === '\u0301') return ['´', g]; if (ORT[g] && m[0] === '\u0300') return ['`', g];
    return ORT[g] ? [g] : [];
  }

  /* Farben: schwarzer Lack mit blauem Licht, Nickel, Papier */
  const L = ['#0b0c11', '#14161d', '#1f232d', '#303848', '#5d6d88'], N = ['#f2f4f3', '#c9cfd2', '#98a1a8', '#646c74', '#3c424a'], P = ['#f8f1df', '#ebe1c8', '#d3c7aa'];
  const nummer = v => { let i = 0; return () => `schreibmaschine-${v}${++i}`; };
  /* Eine Form: Grundton, darauf beschnitten Lichtkante oben links und Schattenfläche unten rechts. */
  const former = id => (d, grund, { licht, schatten, l = 2.5, s = 6, innen = '' } = {}) => {
    const c = id(), ring = `M-900-900H1900V1900H-900Z${d}`;
    return `<clipPath id="${c}"><path d="${d}"/></clipPath><g clip-path="url(#${c})"><path d="${d}" fill="${grund}"/>${innen}${schatten ? `<path d="${ring}" fill-rule="evenodd" fill="${schatten}" transform="translate(${-s} ${-s})"/>` : ''}${licht ? `<path d="${ring}" fill-rule="evenodd" fill="${licht}" transform="translate(${l} ${l})"/>` : ''}</g>`;
  };
  const kasten = (x, y, b, h, r = 0) => { r = Math.min(r, b / 2, h / 2); return `M${x + r} ${y}h${b - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - b}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`; };
  const oval = (x, y, a, b) => `M${x - a} ${y}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0z`;
  const f1 = x => Math.round(x * 10) / 10;

  /* Hebelkorb: Drehpunkte auf dem Segment, Köpfe im Halbkreis davor. Alle treffen sich beim Schlag im Druckpunkt. */
  function hebelLage(nr) {
    const w = (171 - 162 * nr / (HEBEL - 1)) * Math.PI / 180, c = Math.cos(w), s = Math.sin(w);
    return { px: X0 + 54 * c, py: 262 + 32 * s, kx: X0 + 132 * c, ky: 244 + 84 * s };
  }
  /* weg 0 = in Ruhe, 1 = am Papier. Projektion der wirklichen Vierteldrehung um den Drehpunkt. */
  function hebelBild(nr, weg, ziel = 0) {
    const { px, py, kx, ky } = hebelLage(nr), w = weg * Math.PI / 2, zx = X0 + ziel, zy = 201;
    const x = px + (kx - px) * Math.cos(w) + (zx - px) * Math.sin(w), y = py + (ky - py) * Math.cos(w) + (zy - py) * Math.sin(w);
    const n = Math.hypot(x - px, y - py) || 1, ux = (x - px) / n, uy = (y - py) / n, a = 1.7 + weg * .9, b = 1.2 + weg * .8, h = 5.5 + 2 * weg, k = 2.5 + weg * 2;
    const q = (o, r, m) => `${f1(x + ux * o - uy * r * m)} ${f1(y + uy * o + ux * r * m)}`;
    return `<path d="M${f1(px - uy * a)} ${f1(py + ux * a)}L${q(0, b, 1)}L${q(0, b, -1)}L${f1(px + uy * a)} ${f1(py - ux * a)}z" fill="${weg ? N[1] : N[3]}"/><path d="M${q(-h, k, 1)}L${q(h, k, 1)}L${q(h, k, -1)}L${q(-h, k, -1)}z" fill="${N[2]}"/><path d="M${q(-h, k, 1)}L${q(h, k, 1)}L${q(h, k * .1, 1)}L${q(-h, k * .1, 1)}z" fill="${N[0]}"/>`;
  }

  /* Eine Taste. m = Maß (1 am Gerät, größer auf dem Telefon) */
  const PFEIL = { um: 'M0-8L8 1H3.4V7H-3.4V1H-8z', fest: 'M0-9L8 0H3.4V4H-3.4V0H-8zM-6 6H6V8.6H-6z', rueck: 'M-9 0L0-7.5V-2.8H9V2.8H0V7.5z' };
  function taste(id, x, y, m, b = 0) {
    const a = 17.2 * m, h = 15.6 * m, t = TASTEN[id], rund = (r, dy) => b ? kasten(-b / 2 + a - r * a, -h * r + dy, b - 2 * (a - r * a), 2 * h * r, h * r) : oval(0, dy, a * r, h * r);
    const schrift = !t ? `<path d="${PFEIL[id]}" fill="#f4f1e6" transform="scale(${m * .92})"/>`
      : t.gross === t.klein.toUpperCase() && t.klein !== t.gross ? `<text y="${6 * m}" font-size="${17.5 * m}">${t.gross}</text>`
      : /[,.´-]/.test(id) ? `<text y="${1.5 * m}" font-size="${19 * m}">${t.gross}</text><text y="${10.5 * m}" font-size="${19 * m}">${t.klein}</text>`
      : `<text y="${-1.4 * m}" font-size="${13 * m}">${t.gross.replace('&', '&amp;')}</text><text y="${10.6 * m}" font-size="${13 * m}">${t.klein}</text>`;
    const bh = b || 41 * m;
    return `<g class="taste" data-t="${id}" transform="translate(${f1(x)} ${f1(y)})"><path d="${kasten(-3 * m, 8 * m, 6 * m, 26 * m)}" fill="${N[4]}"/><path d="${kasten(-3 * m, 8 * m, 2 * m, 26 * m)}" fill="${N[3]}"/><g class="kopf-t"><path d="${rund(1, 5 * m)}" fill="${N[3]}"/><path d="${rund(1, 2 * m)}" fill="${N[2]}"/><path d="${rund(1, 0)}" fill="${N[1]}"/><path d="${rund(.94, -.7 * m)}" fill="${N[0]}"/><path d="${rund(.83, 0)}" fill="${L[1]}"/>${b ? `<path d="${kasten(-b / 2 + 11 * m, -10.4 * m, b - 22 * m, 2.4 * m, 1.2 * m)}" fill="${L[4]}"/>` : `<path d="M${f1(-a * .7)} ${f1(-h * .16)}A${f1(a * .76)} ${f1(h * .76)} 0 0 1 ${f1(a * .3)} ${f1(-h * .69)}A${f1(a * .86)} ${f1(h * .86)} 0 0 0 ${f1(-a * .7)} ${f1(-h * .16)}z" fill="${L[4]}"/>`}${schrift}</g><rect class="feld-t" x="${-bh / 2}" y="${-20.5 * m}" width="${bh}" height="${41 * m}" fill="transparent"/></g>`;
  }
  const leiste = (x, y, b, h, m) => `<g class="taste" data-t=" " transform="translate(${x} ${y})"><g class="kopf-t"><path d="${kasten(-b / 2, -h / 2 + 5, b, h, 7)}" fill="${L[0]}"/><path d="${kasten(-b / 2, -h / 2, b, h, 7)}" fill="${L[2]}"/><path d="${kasten(-b / 2 + 2, -h / 2 + 1.5, b - 4, h * .46, 5)}" fill="${L[3]}"/><path d="${kasten(-b / 2 + 5, -h / 2 + 1.5, b - 10, 2.4, 1.2)}" fill="${L[4]}"/></g><rect class="feld-t" x="${-b / 2 - 4}" y="${-20 * m}" width="${b + 8}" height="${42 * m}" fill="transparent"/></g>`;

  /* Jede Tastenreihe steht hinter einer Stufe, in der ihre Hebel verschwinden. */
  const stufe = (x, y, b, h) => `<path d="M${x} ${y}h${b}v${h}h${-b}z" fill="${L[1]}"/><path d="M${x} ${y}h${b}v1.6h${-b}z" fill="${L[2]}"/>`;
  /* Tastenfeld am Gerät und, größer und ohne Ziffern, für das Telefon */
  const FELD = (() => {
    let s = ''; const X = [134, 154.5, 165, 185.5], Y = [388, 429, 470, 511];
    REIHEN.forEach((r, j) => { r.forEach(([z], i) => { s += taste(z, X[j] + 41 * i, Y[j], 1); }); if (j === 0) s += taste('rueck', 585, Y[0], 1); if (j === 2) s += taste('fest', 124, Y[2], 1); if (j === 3) s += taste('um', 137, Y[3], 1, 50) + taste('um', 601, Y[3], 1, 46); s += stufe(112, Y[j] + 25, 516, 15); });
    return s + leiste(370, 554, 300, 19, 1);
  })();
  const TELEFON = (() => {
    let s = ''; const X = [0, 28, 42, 88], Y = [0, 27, 73, 119], m = 1.13;
    REIHEN.forEach((r, j) => { if (!j) return; r.forEach(([z], i) => { s += taste(z, X[j] + 46.5 * i, Y[j], m); }); if (j === 1) s += taste('rueck', 541, 27, m); if (j === 3) s += taste('um', 33, 119, m, 52); s += stufe(0, Y[j] + 28, 568, 16); });
    return `<svg class="tastenfeld" viewBox="0 0 568 198" width="568" height="198" aria-hidden="true"><rect width="568" height="198" fill="${L[0]}"/>${s}${leiste(284, 165, 420, 22, 1.06)}<path d="M0 186h568v12H0z" fill="${L[1]}"/><path d="M0 186h568v2.5H0z" fill="${L[4]}"/></svg>`;
  })();

  function zeichnung() {
    const F = former(nummer('')), hebel = Array.from({ length: HEBEL }, (_, i) => `<g data-h="${i}">${hebelBild(i, 0)}</g>`).join('');
    const spule = (x, r) => `<g>${F(oval(x, 272, 43, 25), L[1], { licht: L[3], schatten: L[0], s: 4 })}<path d="${oval(x, 268, 35, 20)}" fill="${N[3]}"/><path d="${oval(x, 266, 35, 20)}" fill="${N[1]}"/><path d="${oval(x + 1.5, 267, 31, 17.4)}" fill="${L[1]}"/><path d="${oval(x + 1.5, 267, 21, 11.8)}" fill="${N[2]}"/><g class="spule" data-x="${x}"></g><path d="${oval(x, 266, 7, 4.4)}" fill="${N[4]}"/><path d="${oval(x, 263.5, 7, 4.4)}" fill="${N[0]}"/></g>`;
    let skala = ''; for (let i = 0; i <= 40; i++) skala += `M${-200.6 + i * 10} 226h1.2v${i % 5 ? 4 : 8}h-1.2z`;
    const rippen = x => [0, 5, 10, 15, 20].map(i => `<path d="M${x + 3 + i} 178h2v34h-2z" fill="${L[3]}"/>`).join('');
    const kork = 'M170 246H570Q590 246 592 266L597 332Q600 356 622 366Q643 376 644 400L649 560Q650 582 628 582H112Q90 582 91 560L96 400Q97 376 118 366Q140 356 143 332L148 266Q150 246 170 246Z';
    return `<svg class="geraet" viewBox="0 0 740 600" aria-hidden="true">
      <path d="M96 574H640L716 592Q720 598 706 598H130z" fill="rgba(0,0,0,.22)"/>
      <g class="stapel" role="button" tabindex="0" aria-label="Neues Blatt einspannen"><path d="M610 556L716 556L734 574V590H620z" fill="${P[2]}"/><path d="M610 552L714 552L733 571H620z" fill="${P[0]}"/><path d="M620 571H733V574H620zM620 578H734V580H620zM620 584H734V586H620z" fill="${P[1]}"/><path d="M640 552L714 552L733 571H664z" fill="${P[1]}"/><rect x="646" y="534" width="92" height="62" fill="transparent"/></g>
      <path d="M186 241H554V258H186z" fill="${L[1]}"/><path d="M186 241H554V243H186z" fill="${L[3]}"/>
      <g class="wagen">
        ${F('M-200 176L-194 122Q-192 108-178 108H178Q192 108 194 122L200 176Z', L[2], { licht: L[4], schatten: L[0], s: 7, innen: `<path d="M-196 108H-160L-172 176H-204z" fill="${L[3]}"/>` })}
        <g class="fluegel">${F(kasten(-262, 176, 34, 38, 5), L[1], { licht: L[4], schatten: L[0], innen: rippen(-260) })}${F(kasten(228, 176, 34, 38, 5), L[1], { licht: L[4], schatten: L[0], innen: rippen(230) })}</g>
        <path d="M-232 188h8v14h-8zM224 188h8v14h-8z" fill="${N[2]}"/>
        <path d="M-206 168H206V232H-206z" fill="#26282e"/><path d="M-206 172H206V180H-206z" fill="#474b54"/><path d="M-206 174H206V176.5H-206z" fill="#747a86"/><path d="M-206 208H206V232H-206z" fill="#17181c"/>
        <g class="blatt"></g>
        ${F(kasten(-228, 142, 24, 100, 7), L[1], { licht: L[4], schatten: L[0], s: 5 })}${F(kasten(204, 142, 24, 100, 7), L[1], { licht: L[4], schatten: L[0], s: 5 })}
        <path d="${oval(-216, 160, 4.5, 4.5)}${oval(216, 160, 4.5, 4.5)}${oval(-216, 226, 4.5, 4.5)}${oval(216, 226, 4.5, 4.5)}" fill="${N[2]}"/><path d="M-220 158.8h8v2.2h-8zM212 158.8h8v2.2h-8zM-220 224.8h8v2.2h-8zM212 224.8h8v2.2h-8z" fill="${N[4]}"/>
        <path d="M-204 222H204V237H-204z" fill="${N[2]}"/><path d="M-204 222H204V224.5H-204z" fill="${N[0]}"/><path d="${skala}" fill="${N[4]}"/><path d="M-226 237H226V252H-226z" fill="${L[0]}"/><path d="M-226 237H226V239.5H-226z" fill="${L[3]}"/>
        <rect class="zug" x="-262" y="164" width="524" height="74" fill="transparent"/>
      </g>
      <g class="hebel" role="button" tabindex="0" aria-label="Wagenrücklauf: Hebel ziehen"></g>
      ${F(kork, L[1], { licht: L[4], schatten: L[0], s: 9, innen: `<path d="M148 246H592L594 262H146z" fill="${L[2]}"/><path d="M148 262Q168 262 172 290L176 340Q178 362 150 374Q112 386 110 420L104 582H80V240H148z" fill="${L[2]}"/><path d="M152 270Q159 268 161 290L164 336Q165 352 147 362Q143 350 146 330z" fill="${L[3]}"/>` })}
      ${spule(193)}${spule(547)}
      ${F('M226 246H514Q514 344 370 344Q226 344 226 246Z', L[0], { schatten: L[3], s: 3 })}
      <path d="M302 254A68 46 0 0 0 438 254L424 254A54 32 0 0 1 316 254Z" fill="${N[4]}"/><path d="M302 254A68 46 0 0 0 438 254L434 254A64 42.5 0 0 1 306 254Z" fill="${N[2]}"/>
      <g class="korb">${hebel}</g>
      <path class="band1" fill="#26262c"/><path class="band2" fill="#a83224"/>
      <path d="M350 214h6v30h-6zM384 214h6v30h-6z" fill="${N[1]}"/><path d="M350 214h2v30h-2zM384 214h2v30h-2z" fill="${N[0]}"/><path d="M350 238h40v7h-40z" fill="${N[2]}"/><path d="M350 238h40v2h-40z" fill="${N[0]}"/>
      <g class="flug"></g>
      <g class="loesen"><path d="M250 150H490V344H250z" fill="transparent"/></g>
      <path d="${kasten(112, 368, 516, 200, 14)}" fill="${L[0]}"/><path d="M628 382V554Q628 568 614 568H126Q121 568 118 566H612Q625 566 625 552V376Q628 379 628 382z" fill="${L[3]}"/>
      <g class="feld">${FELD}</g>
      <g class="schild">${F(kasten(262, 345, 216, 21, 4), N[1], { licht: N[0], schatten: N[2], l: 1.6, s: 2 })}<path d="${oval(269.5, 355.5, 2, 2)}${oval(470.5, 355.5, 2, 2)}" fill="${N[3]}"/><text x="370" y="361" text-anchor="middle"></text></g>
      <path d="M118 582h44v6q0 4-4 4h-36q-4 0-4-4zM578 582h44v6q0 4-4 4h-36q-4 0-4-4z" fill="${L[0]}"/>
    </svg>`;
  }

  const MINI = (() => {
    const F = former(nummer('m-')); let t = '';
    [[137, 46, 9, 17.5], [154, 52, 9, 17.2], [171, 57, 8, 17.4]].forEach(([y, x, n, d]) => { for (let i = 0; i <= n - 1; i++) t += `<path d="${oval(x + i * d, y + 1.5, 6.6, 6)}" fill="${N[3]}"/><path d="${oval(x + i * d, y, 6.6, 6)}" fill="${N[0]}"/><path d="${oval(x + i * d, y, 4.2, 3.7)}" fill="${L[1]}"/>`; });
    let h = ''; for (let i = 0; i < 13; i++) { const w = (168 - 156 * i / 12) * Math.PI / 180; h += `<path d="M${f1(116 + 14 * Math.cos(w))} ${f1(90 + 9 * Math.sin(w))}L${f1(116 + 36 * Math.cos(w) - 1.8)} ${f1(88 + 26 * Math.sin(w))}h3.6z" fill="${N[1]}"/>`; }
    return `<svg viewBox="0 0 240 200" aria-hidden="true">
      <path d="M36 192H204L226 198Q228 200 222 200H46z" fill="rgba(0,0,0,.22)"/>
      ${F('M62 64L66 34H176L180 64Z', L[2], { licht: L[4], schatten: L[1], l: 2, s: 4 })}
      <path d="M20 57h20v20H20zM202 57h20v20h-20z" fill="${L[1]}"/><path d="M20 57h20v3H20zM202 57h20v3h-20z" fill="${L[4]}"/>
      <path d="M44 54H198V80H44z" fill="#2b2d34"/><path d="M44 57H198V60H44z" fill="#747a86"/>
      ${F('M74 78V10Q74 6 78 6H160Q164 6 164 10V78Z', P[0], { licht: '#fffaf0', schatten: P[2], l: 2, s: 4 })}
      <path d="M86 24h54v4H86zM86 36h62v4H86zM86 48h34v4H86zM86 66h28v4H86z" fill="#3a342c"/>
      ${F(kasten(34, 44, 12, 42, 4), L[1], { licht: L[4], l: 1.6 })}${F(kasten(196, 44, 12, 42, 4), L[1], { licht: L[4], l: 1.6 })}
      <path d="M38 54Q16 54 15 36" fill="none" stroke="${N[2]}" stroke-width="7"/><path d="M38 52.5Q14 52.5 13.5 34" fill="none" stroke="${N[0]}" stroke-width="5"/><path d="${kasten(5, 8, 18, 34, 9)}" fill="${N[2]}"/><path d="${kasten(4, 7, 17, 33, 8.5)}" fill="${N[0]}"/><path d="${oval(39, 53, 5, 5)}" fill="${N[1]}"/>
      <path d="M44 78H198V83H44z" fill="${N[1]}"/>
      ${F('M48 83H186Q194 83 195 92L197 112Q198 120 205 124Q212 128 212 138L214 184Q214 194 204 194H32Q22 194 22 184L24 138Q24 128 31 124Q38 120 39 112L41 92Q42 83 48 83Z', L[1], { licht: L[4], schatten: L[0], l: 2.4, s: 5, innen: `<path d="M41 83H195V90H41zM22 194V130Q40 122 44 100L48 90H36V194z" fill="${L[2]}"/>` })}
      <path d="M74 83H158Q158 119 116 119Q74 119 74 83Z" fill="${L[0]}"/>${h}
      <path d="${oval(58, 95, 11, 6.5)}${oval(176, 95, 11, 6.5)}" fill="${N[2]}"/><path d="${oval(58, 95, 4, 2.4)}${oval(176, 95, 4, 2.4)}" fill="${L[1]}"/>
      <path d="${kasten(32, 126, 172, 62, 7)}" fill="${L[0]}"/>${t}
      <path d="${kasten(70, 181, 96, 7, 3)}" fill="${L[3]}"/><path d="${kasten(70, 181, 96, 2.4, 1.2)}" fill="${L[4]}"/>
      <path d="M34 194h16v4q0 2-2 2h-12q-2 0-2-2zM186 194h16v4q0 2-2 2h-12q-2 0-2-2z" fill="${L[0]}"/></svg>`;
  })();

  /* ------------------------------------------------------------------ Probe fürs Regal */
  function probe(k, t) {
    /* Zwei Wörter mit menschlichem Rhythmus, dann Glocke, letzter Buchstabe, Rücklauf. */
    let x = 0; const takt = [.118, .096, .132, .104, .17, .15, .101, .092, .127, .108];
    takt.forEach((d, i) => { if (i === 5) klangLeer(k, t + x); else klangAnschlag(k, t + x, { lage: zuf(0, 1), kraft: i === 0 || i === 6 ? 1.05 : zuf(.72, .98) }); if (i === 8) klangGlocke(k, t + x + .062); x += d * zuf(.95, 1.05); });
    klangAnschlag(k, t + x, { lage: .6, kraft: 1 }); x += .36;
    x += klangSchaltung(k, t + x); x += klangLauf(k, t + x, 26);
    return x + .55;
  }

  /* ------------------------------------------------------------------ Gerät */
  function aufbau(buehne, k) {
    const ruhig = matchMedia('(prefers-reduced-motion:reduce)'), grob = matchMedia('(hover:none) and (pointer:coarse)');
    buehne.innerHTML = `<div class="maschine" role="application" tabindex="0" aria-label="Schreibmaschine. Tippe mit deiner Tastatur. Die Eingabetaste zieht den Wagen zurück, Escape löst verhakte Hebel.">
        <div class="ausschnitt">${zeichnung()}</div>
        <div class="griffe"><input type="text" aria-label="Text für die Schreibmaschine" placeholder="Hier tippen" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="enter" maxlength="200"><button type="button" class="zurueck" aria-label="Wagen zurückziehen"><svg viewBox="0 0 44 44" width="44" height="44" aria-hidden="true"><path d="M8 12h5v20H8zM18 19h12v-7l10 10-10 10v-7H18z" fill="currentColor"/></svg></button><button type="button" class="neu" aria-label="Neues Blatt einspannen"><svg viewBox="0 0 44 44" width="44" height="44" aria-hidden="true"><path d="M12 8h14l7 7v21H12z" fill="currentColor"/><path d="M26 8l7 7h-7z" fill="${N[2]}"/></svg></button></div>
        <div class="schieber">${TELEFON}</div>
      </div><p class="ansage" aria-live="polite"></p>`;
    const $ = s => buehne.querySelector(s), svg = $('.geraet'), wagen = $('.wagen'), blatt = $('.blatt'), korb = $('.korb'), flug = $('.flug'), hebel = $('.hebel'), maschine = $('.maschine'), feld = $('.griffe input'), schild = $('.schild text'), ansage = $('.ansage');
    const eng = () => $('.schieber').offsetParent !== null;

    /* Zustand */
    let papier = [], zeile = 0, spalte = 0;                 // papier[zeile] = [{ z, s, … }]
    let umschalt = null;                                    // null | 'halten' | 'einmal' | 'fest' | 'selbst'
    let vorgefuehrt = false, feststellen = false, klemmt = null, laeuft = false, schlange = [], arbeitet = false, letzte = [], zug = null, bandweg = 0;
    /* Anzeige */
    let ist = WEG, soll = WEG, rolle = 0, hub = 0, schwung = 0, haltenSoll = false;

    const ort = s => WEG - s * SCHRITT;
    const schreibeSchild = (text, kurz, sagen) => { if (schild.textContent !== text) schild.textContent = text; feld.placeholder = kurz || 'Hier tippen'; if (sagen && ansage.textContent !== text) ansage.textContent = text; };
    function lage() {
      const voll = spalte >= BREITE; buehne.classList.toggle('voll', voll && !klemmt); buehne.classList.toggle('klemmt', !!klemmt);
      if (klemmt) schreibeSchild('Verhakt: Hebel antippen', 'Verhakt, antippen', 1); else if (voll) schreibeSchild('Zeilenende: Hebel ziehen', 'Zeilenende', 1);
      else schreibeSchild(vorgefuehrt || maschine.contains(document.activeElement) ? '' : grob.matches ? 'Tippe auf die Tasten' : 'Anklicken und lostippen');
    }

    /* Papier: wächst mit jeder Zeile aus der Walze; ist es lang genug, fällt es nach hinten über. */
    const PX = -174, PB = 340;
    blatt.innerHTML = `<path class="b-schatten" fill="${L[0]}"/><path class="b-grund" fill="${P[0]}"/><path class="b-rand" fill="${P[1]}"/><path class="b-kante" fill="#fffaf0"/><path d="M${PX} 169H${PX + PB}V175H${PX}z" fill="#f1e9d3"/><path d="M${PX} 212H${PX + PB}V222H${PX}z" fill="${P[1]}"/><path d="M${PX} 217H${PX + PB}V222H${PX}z" fill="${P[2]}"/>
      <clipPath id="schreibmaschine-text"><rect x="${PX}" y="0" width="${PB}" height="232"/></clipPath><g clip-path="url(#schreibmaschine-text)"><g class="schrift"></g></g>
      <path class="b-falz" fill="${P[2]}"/><path class="b-falz2" fill="${P[0]}"/>
      <path d="M${PX - 6} 160h22v7h-14v26h-8zM${PX + PB + 6} 160h-22v7h14v26h8z" fill="${N[2]}"/><path d="M${PX - 6} 160h22v2.4h-19.6v30.6h-2.4zM${PX + PB - 16} 160h22v2.4h-22z" fill="${N[0]}"/>`;
    const schrift = blatt.querySelector('.schrift'), bp = n => blatt.querySelector('.b-' + n), textrechteck = blatt.querySelector('clipPath rect');
    function zeichnePapier() {
      const roh = Y0 - 112 - rolle * ZEILE, o = Math.max(26, roh), falz = Math.min(13, Math.max(0, 26 - roh)), r = PX + PB;
      bp('schatten').setAttribute('d', `M${r - 4} ${Math.max(o + 12, 110)}H${r + 9}V170H${r - 4}z`);
      bp('grund').setAttribute('d', `M${PX} ${o}H${r}V222H${PX}z`); bp('rand').setAttribute('d', `M${r - 9} ${o}H${r}V222H${r - 9}z`); bp('kante').setAttribute('d', `M${PX} ${o}H${falz ? PX : r}v2.5H${PX + 2.5}V222H${PX}z`);
      bp('falz').setAttribute('d', falz ? `M${PX} ${o + falz}V${o}Q${PX} ${o - 9} ${PX + 9} ${o - 9}H${r - 9}Q${r} ${o - 9} ${r} ${o}V${o + falz}z` : 'M0 0');
      bp('falz2').setAttribute('d', falz ? `M${PX + 2} ${o + 1}Q${PX + 2} ${o - 7} ${PX + 10} ${o - 7}H${r - 10}Q${r - 3} ${o - 7} ${r - 3} ${o + falz * .35}H${PX + 2}z` : 'M0 0');
      textrechteck.setAttribute('y', o + falz + 1); textrechteck.setAttribute('height', 232 - o - falz);
      schrift.setAttribute('transform', `translate(0 ${f1(Y0 - rolle * ZEILE)})`);
    }
    function marke(z, s, zl, m) {
      const t = document.createElementNS('http://www.w3.org/2000/svg', 'text'); t.textContent = z;
      t.setAttribute('transform', `translate(${f1(s * SCHRITT - WEG + m.x)} ${(zl * ZEILE + m.y).toFixed(2)}) rotate(${m.r.toFixed(1)})`); t.setAttribute('opacity', m.o.toFixed(2)); t.dataset.zl = zl;
      schrift.append(t);
    }
    function drucke(id, gross) {
      const T = TASTEN[id], z = gross ? T.gross : T.klein, m = { x: T.dx + zuf(-.25, .25), y: T.dy * (gross ? .8 : 1) + zuf(-.35, .35) + (gross && umschalt === 'selbst' ? zuf(-.9, 0) : 0), r: T.rot + zuf(-.7, .7), o: zuf(.74, 1) };
      (papier[zeile] ||= []).push({ z, s: spalte, m }); marke(z, spalte, zeile, m);
      if (schrift.childElementCount > 340) schrift.querySelectorAll('text').forEach(t => { if (+t.dataset.zl < zeile - 10) t.remove(); });
    }
    function fuelle() { schrift.replaceChildren(); papier.forEach((l, i) => l && i > zeile - 11 && l.forEach(a => marke(a.z, a.s, i, a.m))); }

    /* Anzeige des Wagens und des Hebels */
    const zieh = $('.wagen .zug');
    function zeichneWagen() {
      wagen.setAttribute('transform', `translate(${f1(X0 + ist)} ${f1(-hub * 9)})`);
      const tief = eng(), px = X0 + ist - 216, sw = schwung * 24, gx = tief ? Math.max(178, px + 4) + sw : Math.max(-26, px - 50) + sw, gy = tief ? 232 : 118 - hub * 9 + schwung * 3, vy = (tief ? 226 : 156) - hub * 9;
      const arm = (o, a, b) => tief ? `M${f1(px)} ${f1(vy + a + o)}L${f1(gx)} ${f1(gy + a + o)}V${f1(gy + b + o)}L${f1(px)} ${f1(vy + b + o)}z`
        : `M${f1(px)} ${f1(vy - a + o)}Q${f1(gx + a + o)} ${f1(vy - a + o)} ${f1(gx + a + o)} ${f1(gy)}H${f1(gx + b + o)}Q${f1(gx + b + o)} ${f1(vy - b + o)} ${f1(px)} ${f1(vy - b + o)}z`;
      hebel.innerHTML = `<path d="${arm(3, -5, 5)}" fill="${N[3]}"/><path d="${arm(0, -5, 5)}" fill="${N[1]}"/><path d="${arm(0, -5, -2)}" fill="${N[0]}"/>
        <path d="${oval(px, vy, 10, 10)}" fill="${N[3]}"/><path d="${oval(px - 1, vy - 1, 8.4, 8.4)}" fill="${N[1]}"/><path d="M${f1(px - 6)} ${f1(vy - 2.2)}h10v2.4h-10z" fill="${N[4]}"/>
        <path d="${kasten(f1(gx - 11), f1(gy - 29), 24, 50, 11)}" fill="${N[3]}"/><path d="${kasten(f1(gx - 13), f1(gy - 31), 23, 50, 11)}" fill="${N[1]}"/><path d="${kasten(f1(gx - 9.5), f1(gy - 24), 4.5, 36, 2.2)}" fill="${N[0]}"/>
        <rect x="${f1(gx - 34)}" y="${f1(gy - 34)}" width="${tief ? 62 : 70}" height="66" fill="transparent"/>`;
    }
    function zeichneBand() { const y = 216 - bandweg * 15; $('.band1').setAttribute('d', `M222 262L352 ${y}H388L518 262V267L388 ${y + 6}H352L222 267z`); $('.band2').setAttribute('d', `M222 267L352 ${y + 6}H388L518 267V272L388 ${y + 12}H352L222 272z`);
      buehne.querySelectorAll('.spule').forEach((g, i) => { const x = +g.dataset.x, a = (i ? 1 : -1) * band * .22; g.innerHTML = [0, 1, 2].map(j => `<path d="${oval(f1(x + 1 + 14 * Math.cos(a + j * 2.09)), f1(267 + 7.8 * Math.sin(a + j * 2.09)), 3, 1.9)}" fill="${L[1]}"/>`).join(''); }); }
    let band = 0;

    /* Eine Schleife für alles, was sich nachlaufend bewegt; sie endet, wenn alles steht. */
    let schleife = false;
    function rege() {
      if (schleife) return; schleife = true;
      k.bild((_, d) => {
        d = Math.min(d || .016, .05); const nah = (a, b, tau) => Math.abs(b - a) < .02 ? b : a + (b - a) * (1 - Math.exp(-d / tau));
        if (!laeuft && !zug) ist = nah(ist, soll, .012);
        rolle = nah(rolle, zeile, .035); hub = nah(hub, umschalt ? 1 : 0, .018); if (!haltenSoll) schwung = nah(schwung, 0, .03); bandweg = nah(bandweg, 0, .035);
        zeichneWagen(); zeichnePapier(); zeichneBand();
        return schleife = laeuft || !!zug || ist !== soll || rolle !== zeile || hub !== (umschalt ? 1 : 0) || schwung !== 0 || bandweg !== 0;
      });
    }

    /* Tasten am Gerät und auf dem Telefon */
    const koepfe = id => buehne.querySelectorAll(`.taste[data-t="${CSS.escape(id)}"] .kopf-t`), unten = new Map();
    function druecke(id, dauer = .1) { unten.get(id)?.(); koepfe(id).forEach(g => g.setAttribute('transform', 'translate(0 6)')); if (dauer) unten.set(id, k.nach(dauer, () => hoch(id))); }
    function hoch(id) { unten.delete(id); koepfe(id).forEach(g => g.removeAttribute('transform')); }

    /* Typenhebel */
    const ruhend = nr => korb.children[nr];
    function schwinge(nr) {
      if (ruhig.matches) return;                            // das schnelle Zucken weglassen, gedruckt wird trotzdem
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); flug.append(g); ruhend(nr).style.visibility = 'hidden';
      const auf = FLUG, halt = .02, ab = .075;
      g.innerHTML = hebelBild(nr, .45);
      k.bild(s => {
        const w = s < auf ? .45 + .55 * s / auf : s < auf + halt ? 1 : 1 - Math.pow((s - auf - halt) / ab, 1.4);
        if (w <= 0) { g.remove(); ruhend(nr).style.visibility = ''; return false; }
        g.innerHTML = hebelBild(nr, w); return true;
      });
    }
    function verhake(a, b) {
      const na = TASTEN[a].nr, nb = TASTEN[b].nr; klemmt = [a, b]; flug.replaceChildren(); [...korb.children].forEach(h => { h.style.visibility = ''; });
      ruhend(na).style.visibility = ruhend(nb).style.visibility = 'hidden';
      flug.innerHTML = hebelBild(na, .86, nb > na ? 3 : -3) + hebelBild(nb, .8, nb > na ? -4 : 4);
      druecke(a, 0); druecke(b, 0); bandweg = 1; rege(); schlange = [];
      const t = k.jetzt + .004; klang(k, t, 'finger', .1); klang(k, t + .02, 'klirr', .42, { rate: zuf(.95, 1.05) }); klang(k, t + .075, 'hebel', .12);
      lage();
    }
    function loese() {
      if (!klemmt) return; const [a, b] = klemmt, na = TASTEN[a].nr, nb = TASTEN[b].nr; klemmt = null; letzte = [];
      const t = k.jetzt + .004; klang(k, t, 'hebel', .2); klang(k, t + .085, 'rueckfall', .3, { rate: .95 }); klang(k, t + .15, 'rueckfall', .34, { rate: 1.06 }); klang(k, t + .158, 'hebel', .12);
      hoch(a); hoch(b);
      k.bild(s => { const w = x => Math.max(0, .84 * (1 - Math.pow(Math.max(0, x) / .085, 1.5)));
        flug.innerHTML = (w(s) ? hebelBild(na, w(s)) : '') + (w(s - .065) ? hebelBild(nb, w(s - .065)) : ''); if (!w(s)) ruhend(na).style.visibility = ''; if (w(s - .065)) return true; flug.replaceChildren(); ruhend(nb).style.visibility = ''; return false; });
      lage();
    }

    /* Der Wagen geht einen Schritt; acht Zeichen vor dem Rand schlägt er die Glocke an. */
    function schritt(t, verzug) {
      spalte++; const z = ort(spalte); k.nach(verzug, () => { soll = z; rege(); }); if (spalte === BREITE - GLOCKE) klangGlocke(k, t + verzug + .012); if (spalte >= BREITE) lage();
    }
    function stumpf(id) { druecke(id, .07); const t = k.jetzt + .004; klang(k, t, 'finger', .2); klang(k, t + .014, 'hebel', .11, { rate: .8 }); }

    /* Ein Anschlag. Liefert false, wenn die Maschine sperrt. */
    function schlage(id, gross) {
      const jetzt = performance.now(), T = TASTEN[id], tot = id === '´';
      if (laeuft || zug?.zieht) return false;
      if (klemmt) { stumpf(id); return false; }
      if (id === ' ') { if (spalte >= BREITE) { stumpf(id); return false; } druecke(id); const t = k.jetzt + .004; klangLeer(k, t); schritt(t, .03); return true; }
      if (spalte >= BREITE) { stumpf(id); return false; }
      letzte = letzte.filter(x => jetzt - x.t < 110 && x.id !== id); const nachbar = letzte.at(-1);
      letzte.push({ id, t: jetzt });
      if (nachbar && (letzte.length > 2 || jetzt - nachbar.t < 18)) { verhake(nachbar.id, id); return false; }
      const t = k.jetzt + .004; druecke(id); klangAnschlag(k, t, { lage: T.nr / HEBEL, kraft: zuf(.8, 1.02) * (gross ? 1.06 : 1), schritt: !tot });
      drucke(id, gross); schwinge(T.nr); band++; bandweg = ruhig.matches ? 0 : 1; rege(); if (!tot) schritt(t, .05);
      if (umschalt === 'einmal') k.nach(.13, () => { if (umschalt === 'einmal') umschalten(null); });
      return true;
    }
    function umschalten(art) {
      const vorher = umschalt; if (vorher === art) return; umschalt = art;
      if (!!vorher !== !!art) { klang(k, k.jetzt + .004, art ? 'heben' : 'senken', art ? .3 : .34); rege(); }
      art === 'fest' ? druecke('fest', 0) : hoch('fest'); art && art !== 'fest' ? druecke('um', 0) : hoch('um');
    }
    function ruecktaste() { druecke('rueck'); if (klemmt) return loese(); if (laeuft) return; const t = k.jetzt + .004; klang(k, t, 'finger', .12); if (spalte > 0) { spalte--; soll = ort(spalte); klang(k, t + .022, 'ratsche', .17, { rate: 1.15 }); klang(k, t + .06, 'hemmung', .1); rege(); } else klang(k, t + .015, 'hebel', .1); lage(); }

    /* Zeichen, die als Text ankommen (echte Tastatur, Textfeld): Die Maschine schaltet selbst um, wenn nötig. */
    async function tippe(z) {
      if (z === '\b') { ruecktaste(); return true; }
      if (z === ' ') return schlage(' ');
      let [id, gross] = ORT[z]; if (umschalt === 'fest' || umschalt === 'einmal') gross = true;
      if (gross && !umschalt) { umschalten('selbst'); await k.warte(.07); }
      const ok = schlage(id, gross);
      if (umschalt === 'selbst') { await k.warte(.1); const n = schlange[0]; if (umschalt === 'selbst' && !(n && ORT[n]?.[1])) umschalten(null); }
      return ok;
    }
    /* Einfacher Fall sofort, damit Anschlag und Finger zusammenfallen; alles andere in die Schlange. */
    function eingabe(z, tempo = 0) {
      const teile = z === '\b' ? [z] : zerlegen(z);
      if (!teile.length) { ansage.textContent = 'Diese Type hat die Maschine nicht.'; return stumpf(' '); }
      if (!arbeitet && !laeuft && !zug?.zieht && !tempo && teile.length === 1 && (z === ' ' || z === '\b' || ORT[z]?.[1] === !!umschalt || umschalt === 'fest' || umschalt === 'einmal' || klemmt)) { tippe(teile[0]); return; }
      if (schlange.length < 120) schlange.push(...teile); arbeite();
    }
    async function arbeite() {
      if (arbeitet) return; arbeitet = true;
      while (schlange.length) {
        if (laeuft || zug?.zieht) { await k.warte(.03); continue; }
        const z = schlange.shift(); if (!await tippe(z) && (klemmt || spalte >= BREITE)) { schlange = []; feldLeeren(); break; }
        await k.warte(z === '\b' || schlange[0] === '\b' ? .11 : zuf(.085, .125));
      }
      arbeitet = false; feldAbgleich();
    }

    /* Zeilenschaltung und Rücklauf */
    function schalte() { zeile++; rege(); }
    async function ruecklauf() {
      if (laeuft || zug) return; if (klemmt) loese();
      laeuft = true; const n = spalte, von = ist, t = k.jetzt + .005, v = klangSchaltung(k, t), T = klangLauf(k, t + v, n); let geschaltet = false;
      haltenSoll = true; spalte = 0; soll = WEG; feldLeeren();
      await new Promise(fertig => {
        rege(); k.bild(s => {
          schwung = Math.min(1, s / v); if (!geschaltet && s > .02) { geschaltet = true; zeile++; }
          const p = T ? Math.min(1, Math.max(0, (s - v) / T)) : +(s >= v); ist = von + (WEG - von) * Math.pow(p, KRUMM);
          if (p < 1) return true; laeuft = false; haltenSoll = false; rege(); fertig(); return false;
        });
      });
      klang(k, k.jetzt + .05, 'hebel', .12); lage();
    }
    /* Von Hand: erst schwenkt der Hebel und schaltet die Zeile, dann nimmt er den Wagen mit. */
    function zugBeginn(e, amHebel) {
      if (laeuft || e.button > 0) return; if (klemmt) loese();
      const m = svg.getScreenCTM().a; zug = { id: e.pointerId, x: e.clientX, m, von: ist, amHebel, zieht: false, geschaltet: false, zahn: Math.round((WEG - ist) / 5), t: performance.now(), ziel: e.currentTarget };
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    function zugWeiter(e) {
      if (!zug || e.pointerId !== zug.id) return; const dx = (e.clientX - zug.x) / zug.m;
      if (!zug.zieht) { if (Math.abs(dx) < 4) return; zug.zieht = true; haltenSoll = true; rege(); }
      if (zug.amHebel) { schwung = Math.min(1, Math.max(0, dx / 24)); if (schwung === 1 && !zug.geschaltet) { zug.geschaltet = true; klangSchaltung(k, k.jetzt + .004); schalte(); } }
      const weg = Math.max(0, zug.amHebel ? dx - 24 : dx), neu = Math.min(WEG, zug.von + weg); if (neu <= ist) { if (weg <= 0) return; zug.t = performance.now(); return; }
      const jetzt = performance.now(), dauer = Math.min(.05, Math.max(.008, (jetzt - zug.t) / 1000)), z = Math.round((WEG - neu) / 5), tempo = Math.min(1, (neu - ist) / SCHRITT / dauer / 70); zug.t = jetzt;
      const n = Math.min(12, zug.zahn - z); for (let i = 1; i <= n; i++) klang(k, k.jetzt + .004 + dauer * .8 * i / n, 'zahn', (.1 + .11 * tempo) * zuf(.75, 1.2) * (i % 2 ? 1 : .7), { raum: .06 });
      if (z < zug.zahn) zug.zahn = z; if (neu === WEG && ist < WEG) klang(k, k.jetzt + .006 + dauer * .8, 'anschlag', .16 + .4 * tempo, { raum: .2 });
      ist = neu; spalte = Math.round((WEG - ist) / SCHRITT);
    }
    function zugEnde(e, ab) {
      if (!zug || e.pointerId !== zug.id) return; const z = zug; zug = null; haltenSoll = false;
      if (!z.zieht) { if (z.amHebel && !ab) ruecklauf(); return; }
      spalte = Math.max(0, Math.min(BREITE, Math.round((WEG - ist) / SCHRITT))); soll = ort(spalte); if (z.amHebel) klang(k, k.jetzt + .03, 'hebel', .12); feldLeeren(); rege(); lage();
    }
    for (const [el, h] of [[hebel, true], [zieh, false]]) {
      el.addEventListener('pointerdown', e => zugBeginn(e, h)); el.addEventListener('pointermove', zugWeiter);
      el.addEventListener('pointerup', e => zugEnde(e)); el.addEventListener('pointercancel', e => zugEnde(e, true));
    }

    /* Neues Blatt: das alte ziehen, das neue einrollen */
    function neuesBlatt() {
      if (laeuft) return; if (klemmt) loese();
      const alt = blatt.cloneNode(true); alt.classList.add('fort'); alt.querySelector('clipPath').remove(); alt.querySelector('.b-schatten').remove(); alt.querySelector('[clip-path]').removeAttribute('clip-path'); alt.lastElementChild.remove(); alt.lastElementChild.remove();
      blatt.after(alt); papier = []; zeile = 0; rolle = -4.6; schrift.replaceChildren(); schlange = []; feldLeeren();
      const t = k.jetzt + .005; for (let i = 0; i < 17; i++) klang(k, t + .3 * Math.pow(i / 17, .8), 'zahn', .07 * zuf(.7, 1.2), { rate: .8, raum: .05 });
      k.stoss({ t, dauer: .34, an: .05, freq: 1500, bis: 3600, q: .6, art: 'rosa', pegel: .16 });
      for (let i = 0; i < 9; i++) klang(k, t + .42 + i * .052 + zuf(-.006, .006), 'ratsche', .15 * zuf(.8, 1.15), { rate: .92 });
      blatt.style.visibility = 'hidden';
      k.bild(s => { alt.setAttribute('transform', `translate(0 ${f1(-250 * Math.pow(Math.min(1, s / .34), 1.5))})`); alt.setAttribute('opacity', Math.min(1, Math.max(0, (.36 - s) / .14)).toFixed(2)); if (s < .36) return true; alt.remove(); return false; });
      k.nach(.4, () => { blatt.style.visibility = ''; const v = rolle; zeichnePapier(); k.bild(s => { rolle = v * (1 - Math.min(1, s / .5)); zeichnePapier(); return s < .5; }); });
      if (spalte) k.nach(.55, () => { const z = spalte; if (z && !laeuft) { zeile--; ruecklauf(); } });
      lage();
    }

    /* ---- Eingaben ---- */
    const vonTaste = e => e.target.closest?.('.taste')?.dataset.t;
    function drueckeTaste(id) {
      if (id === 'rueck') return ruecktaste(); if (id === 'fest') return umschalten(umschalt === 'fest' ? null : 'fest'); if (id === 'um') return umschalten(umschalt ? null : 'einmal');
      if (laeuft || arbeitet) { if (id === ' ') schlange.push(' '); else schlange.push(umschalt ? TASTEN[id].gross : TASTEN[id].klein); return arbeite(); }
      schlage(id, !!umschalt);
    }
    /* Maus schlägt beim Drücken an, der Finger beim Loslassen, damit man über die Tasten hinweg scrollen kann. */
    const finger = new Map();
    for (const el of [$('.feld'), $('.schieber')]) {
      el.addEventListener('pointerdown', e => { const id = vonTaste(e); if (!id || e.button > 0) return; if (e.pointerType === 'mouse') { drueckeTaste(id); finger.set(e.pointerId, id); } else finger.set(e.pointerId, { id }); });
      el.addEventListener('pointermove', e => { const f = finger.get(e.pointerId); if (e.pointerType !== 'mouse' || typeof f !== 'string' || !(e.buttons & 1)) return; const id = vonTaste(e); if (id && id !== f) { finger.set(e.pointerId, id); if (TASTEN[id]) drueckeTaste(id); } });
      el.addEventListener('pointerup', e => { const f = finger.get(e.pointerId); finger.delete(e.pointerId); if (f?.id && vonTaste(e) === f.id) drueckeTaste(f.id); });
      el.addEventListener('pointercancel', e => finger.delete(e.pointerId)); el.addEventListener('pointerleave', e => finger.delete(e.pointerId));
    }
    $('.loesen').addEventListener('click', loese);
    const stapel = $('.stapel'); stapel.addEventListener('click', neuesBlatt); $('.neu').addEventListener('click', neuesBlatt); $('.zurueck').addEventListener('click', () => ruecklauf());

    maschine.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.isComposing) return; if (!klemmt) lage(); const imFeld = e.target === feld, knopf = e.target !== maschine && !imFeld;
      if (e.key === 'Enter' || knopf && e.key === ' ') { if (e.target.closest('.griffe button')) return; e.preventDefault(); if (e.repeat) return; return e.target === stapel ? neuesBlatt() : void ruecklauf(); }
      if (e.key === 'Escape' && klemmt) { e.preventDefault(); return loese(); }
      if (e.key === 'Backspace') { if (imFeld && feld.value) return; e.preventDefault(); if (!e.repeat) eingabe('\b'); return; }
      if (e.key === 'Shift') { if (!e.repeat && umschalt !== 'fest' && !imFeld) umschalten('halten'); return; }
      if (imFeld) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const auf = e.key === 'ArrowUp'; if (laeuft || auf && zeile < 1) return; zeile += auf ? -1 : 1; klang(k, k.jetzt + .004, 'ratsche', .2, { rate: auf ? .9 : 1 }); klang(k, k.jetzt + .035, 'ratsche', .22); if (auf) fuelle(); return rege(); }
      if (e.key === 'ArrowRight') { e.preventDefault(); return eingabe(' '); } if (e.key === 'ArrowLeft') { e.preventDefault(); return eingabe('\b'); }
      if ([...e.key].length !== 1) return;
      e.preventDefault(); if (e.repeat) return;
      const caps = !!e.getModifierState?.('CapsLock'); if (caps !== feststellen) { feststellen = caps; if (caps || umschalt === 'fest') umschalten(caps ? 'fest' : null); }
      eingabe(e.key);
    });
    maschine.addEventListener('keyup', e => { if (e.key === 'Shift' && umschalt === 'halten') umschalten(null); });
    maschine.addEventListener('pointerdown', () => maschine.classList.add('gezeigt'), true); maschine.addEventListener('blur', () => maschine.classList.remove('gezeigt'));
    maschine.addEventListener('focusin', lage); maschine.addEventListener('focusout', () => { if (umschalt === 'halten') umschalten(null); setTimeout(lage); });

    /* Textfeld für die Systemtastatur: Was dazukommt, wird getippt, was verschwindet, wird zurückgesetzt. */
    let stand = '';
    function feldLeeren() { feld.value = stand = ''; }
    function feldAbgleich() { if (stand.length > BREITE + 4) feldLeeren(); }
    feld.addEventListener('input', () => {
      const neu = feld.value; let i = 0; while (i < stand.length && i < neu.length && stand[i] === neu[i]) i++;
      if (klemmt) { stumpf(' '); feld.value = stand; return; }
      for (let j = stand.length; j > i; j--) eingabe('\b', 1); for (const z of [...neu.slice(i)].slice(0, 60)) eingabe(z, 1); stand = neu;
    });

    /* ---- Vorführung ---- */
    async function schreibe(text) {
      for (let i = 0; i < text.length; i++) { const z = text[i]; await tippe(z); await k.warte((z === ' ' ? .13 : z === ',' ? .18 : .1) * zuf(.8, 1.22) - (ORT[z]?.[1] ? .06 : 0)); }
    }
    async function vorfuehren() {
      vorgefuehrt = true; lage();
      if (spalte) { await ruecklauf(); await k.warte(.25); }
      await schreibe('Gleich klingelt die Glocke'); await k.warte(.4); await ruecklauf(); await k.warte(.2);
      await schreibe('Zu schnell'); verhake('j', 'k'); await k.warte(1); loese(); await k.warte(.4);
      await schreibe(', schon verhakt.'); await k.warte(.3); await ruecklauf(); await k.warte(.2); vorgefuehrt = false; lage();
    }
    function ruhe() {
      vorgefuehrt = false; schleife = laeuft = arbeitet = haltenSoll = false; zug = klemmt = umschalt = null; schlange = []; letzte = []; finger.clear();
      unten.clear(); buehne.querySelectorAll('.kopf-t').forEach(g => g.removeAttribute('transform')); buehne.querySelectorAll('.fort').forEach(g => g.remove()); blatt.style.visibility = '';
      flug.replaceChildren(); [...korb.children].forEach(h => { h.style.visibility = ''; });
      ist = soll = ort(spalte); rolle = zeile; hub = schwung = bandweg = 0; zeichneWagen(); zeichnePapier(); zeichneBand(); lage();
    }

    /* Auf dem Blatt steht schon etwas, der Wagen wartet mitten in der Zeile. */
    ['Guten Tag,', '', 'du bist dran: '].forEach((t, i, a) => { zeile = i; spalte = 0; for (const z of t) { if (z !== ' ') drucke(...ORT[z]); spalte++; } });
    ruhe(); new ResizeObserver(() => { zeichneWagen(); }).observe(buehne);
    return { vorfuehren, ruhe };
  }

  Museum.exponat({
    id: 'schreibmaschine', name: 'Schreibmaschine',
    zeit: 'In deutschen Büros bis in die 1980er Jahre',
    bedienung: 'Schreib mit deiner Tastatur oder auf den runden Tasten, und wenn es klingelt, sind noch acht Zeichen Platz: Dann ziehst du links den Hebel nach rechts. Drückst du mehrere Tasten zugleich, verhaken sich die Typenhebel, bis du sie antippst.',
    schild: {
      was: 'Auf ihr entstand, was ein Büro verließ: Briefe, Rechnungen, Akten. Noch 1978 brachten in der Bundesrepublik rund zwei Millionen Menschen, die meisten davon Frauen, Tag für Tag von Hand zu Papier, was andere verfasst hatten. Änderte jemand den Text, tippten sie ihn oft noch einmal.',
      ende: 'Computer und Drucker nahmen ihr die Arbeit ab, seit 2003 zählt sie nicht mehr zu den Waren, mit denen die Statistik die Verbraucherpreise misst. 2011 meldeten viele Zeitungen, in Indien habe die letzte Schreibmaschinenfabrik der Welt geschlossen. Das stimmte nicht: Dort war schon 2009 Schluss, und in Shanghai wurden noch 2015 mechanische Maschinen gebaut.',
      klang: 'In jedem Buchstaben stecken mehrere Geräusche. Die Taste schleudert einen Hebel hoch, seine Type schlägt durch das Farbband auf Papier und Walze und fällt klappernd in den Korb zurück. Dazwischen klickt die Hemmung: Eine Feder zieht den Wagen nach links, eine Klinke lässt ihn nach jedem Anschlag nur einen Zahn weiter. Ziehst du den Wagen zurück, rattert die Klinke über alle Zähne, bis er am Rand anschlägt.'
    },
    quellen: [
      { titel: 'Wikipedia: Schreibmaschine (Aufbau, Verbreitung, letzte Hersteller)', url: 'https://de.wikipedia.org/wiki/Schreibmaschine' },
      { titel: 'Patent US 2815109: Hemmung einer Schreibmaschine, 1957', url: 'https://patents.google.com/patent/US2815109A/en' },
      { titel: 'Computerwoche, 27. Oktober 1978: Die Tage der mechanischen Büromaschine sind gezählt', url: 'https://www.computerwoche.de/article/2849059/die-tage-der-mechanischen-bueromaschine-sind-gezaehlt.html' },
      { titel: 'Gulf News, 2011: Der indische Hersteller nennt 2009 als Ende der Produktion', url: 'https://gulfnews.com/business/worlds-last-typewriter-factory-shuts-shop-1.800654' },
      { titel: 'Wikipedia (englisch): Typewriter (Standard in Büros bis in die 1980er Jahre)', url: 'https://en.wikipedia.org/wiki/Typewriter' },
      { titel: 'WinFuture, 27. April 2011: Verdrängung in Deutschland in den 1980er Jahren, zugleich Beispiel für die Meldung vom letzten Hersteller', url: 'https://winfuture.de/news,62867.html' },
      { titel: 'NPR, 26. April 2011: Has The Last Typewriter Factory Closed? Not Really', url: 'https://www.kunc.org/npr-news/2011-04-26/has-the-last-typewriter-factory-closed-not-really' }
    ],
    mini: MINI, probe, aufbau
  });
})();
