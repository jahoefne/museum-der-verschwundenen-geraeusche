/* Registrierkasse: Ladenkasse mit Tasten, Kurbel, Fähnchen, Glocke und Geldlade. Ein kleiner Laden im Dezember 1913. */
(() => {
  'use strict';
  const { sin, cos, exp, PI, min, max, abs, sqrt, floor, random, round, atan2, sign } = Math, TAU = PI * 2;
  const zuf = (a, b) => a + random() * (b - a), klemme = (x, a, b) => max(a, min(b, x)), f1 = x => round(x * 10) / 10, ID = 'registrierkasse-';

  /* ------------------------------------------------------------------ Geld
     Durchmesser und Gewicht der Reichsmünzen; daraus rechnet der Klangteil die Teiltöne. */
  const GELD = {
    m5:  { wert: 500, mm: 38, g: 27.78, art: 'silber', name: 'Fünfmarkstück', kurz: '5 M', zahl: '5' },
    m2:  { wert: 200, mm: 28, g: 11.11, art: 'silber', name: 'Zweimarkstück', kurz: '2 M', zahl: '2' },
    m1:  { wert: 100, mm: 24, g: 5.556, art: 'silber', name: 'Markstück', kurz: '1 M', zahl: '1' },
    p50: { wert: 50, mm: 20, g: 2.778, art: 'silber', name: 'halbes Markstück', kurz: '½ M', zahl: '½' },
    p10: { wert: 10, mm: 21, g: 4, art: 'nickel', name: 'Zehnpfennigstück', kurz: '10 Pf', zahl: '10' },
    p5:  { wert: 5, mm: 18, g: 2.5, art: 'nickel', name: 'Fünfpfennigstück', kurz: '5 Pf', zahl: '5' },
    g10: { wert: 1000, mm: 19.5, g: 3.98, art: 'gold', name: 'goldenes Zehnmarkstück', zahl: '10' },
    s5:  { wert: 500, schein: true, name: 'Fünfmarkschein', zahl: '5' }
  };
  const FAECHER = ['m5', 'm2', 'm1', 'p50', 'p10', 'p5'];
  const geld = p => { const m = floor(p / 100), r = p % 100; return m && r ? `${m} Mark ${r < 10 ? '0' + r : r}` : m ? `${m} Mark` : `${r} Pfennig`; };
  const mz = (p, eins, viele) => p === 100 ? eins : viele;
  const preis = p => p < 100 ? `${p} Pf` : `${floor(p / 100)},${String(p % 100).padStart(2, '0')} M`;

  /* ------------------------------------------------------------------ Klang
     Jedes Ereignis ist ein selbst gerechneter Puffer in mehreren Fassungen.
     moden = [Hz, Pegel, Zeitkonstante in ms], rausch = [Filterfrequenz, Güte, Pegel, Zeitkonstante in ms, tief?], ab = Versatz in ms. */
  const TEILE = {
    taste:   { ms: 190, n: 5, s: [{ g: .32, rausch: [[850, .7, .6, 4, 1]], moden: [[176, .6, 10], [410, .3, 7]] },
      { ab: 27, rausch: [[2500, .8, .9, 1.7]], moden: [[232, .5, 19], [560, .3, 20], [905, .34, 24], [1580, .38, 27], [2460, .27, 18], [3700, .1, 9]] },
      { ab: 35, g: .45, rausch: [[2100, 1, .6, 1.4]], moden: [[1960, .35, 12], [385, .45, 14]] }] },
    loesen:  { ms: 260, n: 4, s: [{ rausch: [[2100, .9, .8, 2]], moden: [[310, .4, 14], [1240, .4, 18], [2180, .3, 13]] }, { ab: 13, g: .7, rausch: [[2500, 1, .7, 1.5]], moden: [[1420, .4, 15], [520, .3, 14]] }, { ab: 31, g: .4, moden: [[980, .4, 16], [2300, .25, 10]] }, { g: .12, moden: [[613, .5, 60], [934, .4, 48]] }] },
    zahn:    { ms: 70, n: 9, s: [{ rausch: [[2300, .9, .9, 1]], moden: [[590, .38, 9], [1370, .42, 8], [2240, .34, 6], [3350, .13, 4]] }, { ab: 4.6, g: .42, rausch: [[1700, 1, .7, 1.2]], moden: [[430, .5, 10], [1660, .3, 6]] }] },
    sperre:  { ms: 200, n: 3, s: [{ rausch: [[1500, .8, .9, 3]], moden: [[158, .7, 24], [335, .55, 20], [810, .4, 18], [1690, .22, 14], [2600, .1, 9]] }, { ab: 16, g: .4, rausch: [[2200, 1, .6, 1.6]], moden: [[1180, .4, 14]] }] },
    fall:    { ms: 220, n: 4, s: [{ rausch: [[2700, .7, 1, 2.6]], moden: [[690, .35, 16], [1460, .42, 17], [2680, .32, 13], [4050, .12, 7]] }, { ab: 15, g: .75, rausch: [[2200, .8, .8, 2]], moden: [[820, .35, 14], [1730, .4, 15], [3080, .2, 10]] }, { ab: 34, g: .4, moden: [[1540, .4, 14], [610, .4, 12]] }] },
    hoch:    { ms: 240, n: 5, s: [{ g: .22, rausch: [[1500, .8, .8, 9]] }, { ab: 17, rausch: [[2900, .8, .9, 1.6]], moden: [[480, .35, 16], [1110, .38, 26], [2030, .42, 33], [3440, .2, 19], [4650, .06, 10]] }, { ab: 36, g: .36, rausch: [[2600, 1, .6, 1.2]], moden: [[1160, .4, 20], [2110, .36, 22]] }, { ab: 51, g: .16, moden: [[1130, .4, 16], [2060, .3, 18]] }] },
    rad:     { ms: 36, n: 6, s: [{ rausch: [[3300, 1.1, .8, .8]], moden: [[1720, .35, 4], [2860, .3, 3], [760, .25, 6]] }] },
    druck:   { ms: 280, n: 3, s: [{ rausch: [[1300, .6, 1, 4], [620, .7, .9, 9, 1]], moden: [[119, .75, 34], [248, .6, 26], [505, .4, 19], [1140, .2, 13], [2050, .1, 9]] }, { ab: 41, g: .3, rausch: [[1700, .9, .7, 2.4]], moden: [[310, .5, 18], [1290, .3, 12]] }] },
    glocke:  { ms: 3600, n: 2, s: [{ g: .3, rausch: [[2800, 1, .7, 1.3]], moden: [[1240, .35, 9]] }, { ab: .6, streu: .003, moden: [[1864, .5, 560], [1873, .42, 500], [4880, .19, 210], [4921, .12, 190], [7930, .03, 90], [3350, .03, 60], [932, .04, 80]] }] },
    klinke:  { ms: 150, n: 3, s: [{ rausch: [[2100, .9, .9, 1.8]], moden: [[410, .55, 15], [960, .46, 18], [2120, .3, 14], [3060, .12, 8]] }] },
    feder:   { ms: 620, n: 3, s: [{ streu: .05, moden: [[139, .4, 70], [231, .34, 95], [371, .28, 115], [602, .2, 95], [897, .13, 75], [1284, .07, 55]] }] },
    bums:    { ms: 520, n: 4, s: [{ rausch: [[430, .6, 1.1, 13, 1], [1500, .8, .5, 3.5]], moden: [[71, .6, 58], [113, .85, 54], [174, .7, 46], [259, .5, 36], [412, .34, 25], [755, .18, 17], [1340, .08, 11]] }, { ab: 66, g: .24, rausch: [[600, .7, .8, 7, 1]], moden: [[128, .7, 40], [282, .5, 28], [640, .2, 14]] }] },
    zu:      { ms: 420, n: 4, s: [{ rausch: [[700, .6, 1, 9, 1], [2000, .8, .7, 3]], moden: [[86, .7, 48], [141, .75, 44], [216, .6, 36], [334, .45, 28], [585, .3, 20], [1080, .16, 15]] }, { ab: 8, g: .7, rausch: [[2300, .9, .9, 1.6]], moden: [[470, .4, 16], [1010, .45, 19], [2230, .3, 14]] }] },
    block:   { ms: 190, n: 3, s: [{ rausch: [[900, .7, .8, 5, 1]], moden: [[147, .7, 27], [304, .55, 21], [683, .32, 15], [1480, .12, 9]] }] },
    klappe:  { ms: 240, n: 3, s: [{ rausch: [[2500, .9, .6, 1.6]], moden: [[684, .34, 30], [1470, .42, 40], [2610, .24, 26], [260, .3, 16]] }, { ab: 24, g: .5, moden: [[1470, .4, 34], [890, .3, 20]] }] },
    papier:  { ms: 320, n: 3, s: [0, 34, 62, 97, 141, 188, 236].map((ab, i) => ({ ab, g: [.5, 1, .6, .8, .45, .5, .25][i], streu: .2, rausch: [[2600, .7, .8, 9], [1100, .6, .5, 14]] })) },
    sack:    { ms: 300, n: 3, s: [{ rausch: [[380, .6, 1.1, 24, 1], [1700, .7, .18, 30]], moden: [[78, .7, 42], [132, .5, 32]] }] },
    blech:   { ms: 460, n: 3, s: [{ rausch: [[900, .7, .8, 6, 1]], moden: [[92, .6, 36], [308, .36, 62], [715, .4, 74], [1180, .28, 62], [1930, .13, 40]] }, { ab: 55, g: .3, moden: [[715, .5, 40], [1240, .4, 34], [120, .5, 24]] }] },
    korb:    { ms: 330, n: 3, s: [0, 27, 60, 112, 150].map((ab, i) => ({ ab, g: [1, .5, .35, .28, .15][i], streu: .15, rausch: [[950, .9, .8, 6]], moden: [[190, .5, 16], [620, .4, 11], [1130, .22, 8]] })) }
  };

  function rausche(d, sr, t, f, q, p, tau, tief) {
    const F = 2 * sin(PI * min(f, sr / 6.5) / sr), r = exp(-1 / (tau * sr)), i0 = max(0, round(t * sr)), an = max(2, sr * .00015); let lo = 0, ba = 0, h = p;
    for (let i = i0; i < d.length && h > 1e-5; i++) { const x = (random() * 2 - 1) * h * min(1, (i - i0) / an); lo += F * ba; ba += F * (x - lo - ba / q); d[i] += tief ? lo : ba; h *= r; }
  }
  /* Ein Teilton, den mehrere Treffer nacheinander anstoßen. Jede Berührung dämpft, was vom vorigen Treffer noch klingt. */
  function schwinge(d, sr, f, p, tau, treffer, rest = .4) {
    if (f > sr * .44) return;
    const w = TAU * f / sr, r = exp(-1 / (tau * sr)), c = 2 * r * cos(w), rr = r * r, s = sin(w); let y1 = 0, y2 = 0, n = 0, naechst = round(treffer[0][0] * sr);
    for (let i = naechst; i < d.length; i++) {
      let x = 0; if (i === naechst) { y1 *= rest; y2 *= rest; x = p * treffer[n][1] * s * zuf(.7, 1.2); n++; naechst = treffer[n] ? max(i + 1, round(treffer[n][0] * sr)) : -1; }
      const y = c * y1 - rr * y2 + x; d[i] += y; y2 = y1; y1 = y;
    }
  }
  function fertig(ctx, d) {
    const b = ctx.createBuffer(1, d.length, ctx.sampleRate), e = floor(ctx.sampleRate * .008); let m = 0;
    for (const x of d) m = max(m, abs(x));
    for (let i = 0; i < d.length; i++) d[i] *= (i > d.length - e ? (d.length - i) / e : 1) / (m || 1);
    b.copyToChannel(d, 0); return b;
  }
  function rechneTeil(ctx, { ms, s }) {
    const sr = ctx.sampleRate, d = new Float32Array(Math.ceil(ms / 1000 * sr));
    for (const { ab = 0, g = 1, streu = .035, moden = [], rausch = [] } of s) {
      const t = ab / 1000 * (ab ? zuf(.86, 1.14) : 1);
      for (const [f, p, tau] of moden) schwinge(d, sr, f * zuf(1 - streu, 1 + streu), g * p, tau / 1000, [[t, 1]]);
      for (const [f, q, p, tau, tief] of rausch) rausche(d, sr, t, f * zuf(.93, 1.07), q, g * p, tau / 1000, tief);
    }
    return fertig(ctx, d);
  }

  /* Münzen als frei schwingende Scheiben: f = λ² / (2π a²) · √(E h² / (12 ρ (1 − ν²))).
     Der tiefste Ton teilt sich in zwei, weil das Prägebild die Scheibe ungleich macht. 0,96 gleicht an gemessene Münzen an. */
  const METALL = { silber: { rho: 10300, E: 78e9, nu: .37, Q: 2300 }, nickel: { rho: 8900, E: 140e9, nu: .33, Q: 1900 }, gold: { rho: 17200, E: 85e9, nu: .4, Q: 1700 }, blei: { rho: 9100, E: 32e9, nu: .4, Q: 13 } };
  const WURZELN = [[5.253 * .97, 1], [5.253 * 1.035, .8], [9.084, .42], [12.23, .4], [21.6, .16]];
  function teiltoene(typ, art = GELD[typ].art) {
    const { mm, g } = GELD[typ], { rho, E, nu, Q } = METALL[art], a = mm / 2000, h = g / 1000 / (METALL[GELD[typ].art].rho * PI * a * a);
    const s = .96 * sqrt(E * h * h / (12 * rho * (1 - nu * nu))) / (TAU * a * a);
    return WURZELN.map(([l, p]) => { const f = l * s; return [f, p * min(1, Math.pow(6000 / f, .8)), min(.22, Q / (PI * f))]; }).filter(m => m[0] < 15000);
  }
  /* boden: marmor, holz (auf andere Münzen im Fach) oder teller (Messing). Die Münze springt, wackelt und liegt. */
  function rechneMuenze(ctx, typ, boden, falsch) {
    const sr = ctx.sampleRate, d = new Float32Array(round(sr * (boden === 'marmor' ? 1.05 : .7))), gross = GELD[typ].mm / 38;
    const e = { marmor: falsch ? .3 : .47, holz: .22, teller: .36 }[boden] * zuf(.92, 1.08), treffer = []; let t = .001, v = 1, dt = .235 * e;
    while (dt > .011 && treffer.length < 9) { treffer.push([t, v * zuf(.85, 1.1)]); t += dt * zuf(.93, 1.07); v *= e * 1.25; dt *= e * 1.12; }
    if (!falsch && boden !== 'holz') { let s = .03 + .012 * gross, p = .3; for (let i = 0; i < 6 + 9 * gross; i++) { treffer.push([t, p * zuf(.6, 1.2)]); t += s * zuf(.92, 1.08); s *= .87; p *= .86; } }
    const kurz = { marmor: 1, holz: .3, teller: .7 }[boden];
    for (const [f, p, tau] of teiltoene(typ, falsch ? 'blei' : undefined)) schwinge(d, sr, f * zuf(.994, 1.006), p * .62, tau * kurz, treffer, boden === 'holz' ? .2 : .55);
    for (const [u, a] of treffer) {
      if (boden === 'marmor') { rausche(d, sr, u, falsch ? 1500 : 3300, .7, a * (falsch ? 1.5 : 1), falsch ? .0022 : .0009); if (a > .12) { schwinge(d, sr, zuf(520, 560) * (falsch ? .8 : 1), .3 * a * (.5 + gross), .012, [[u, 1]]); schwinge(d, sr, zuf(1330, 1420) * (falsch ? .75 : 1), .3 * a, .008, [[u, 1]]); } if (falsch) schwinge(d, sr, zuf(205, 225), .5 * a, .016, [[u, 1]]); }
      if (boden === 'holz') { rausche(d, sr, u, 2500, .8, a * .7, .0012); schwinge(d, sr, zuf(270, 330), .4 * a * (.4 + gross), .013, [[u, 1]]); schwinge(d, sr, zuf(640, 760), .24 * a, .009, [[u, 1]]); }
      if (boden === 'teller') { rausche(d, sr, u, 2900, .8, a * .7, .001); if (a > .1) for (const [f, p, tau] of [[742, .3, .07], [1610, .3, .085], [2740, .2, .06]]) schwinge(d, sr, f * zuf(.99, 1.01), p * a * (.25 + .5 * gross), tau * .7, [[u, 1]]); }
    }
    return fertig(ctx, d);
  }
  /* Eine ganze Lade voll Münzen, die gegeneinander rutschen. */
  function rechneKlirren(ctx) {
    const sr = ctx.sampleRate, d = new Float32Array(round(sr * .85)); let t = .002;
    for (let i = 0; i < 46; i++) {
      const a = exp(-t * 6.5) * zuf(.25, 1), ton = teiltoene(FAECHER[floor(random() * 6)]);
      for (const [f, p, tau] of ton.slice(0, 4)) schwinge(d, sr, f * zuf(.97, 1.03), p * a, min(tau, zuf(.012, .05)), [[t, 1]]);
      rausche(d, sr, t, zuf(1900, 3600), 1, a * .55, .0011); if (i % 4 === 0) schwinge(d, sr, zuf(420, 900), a * .3, .012, [[t, 1]]);
      t += zuf(.002, .02) * (1 + t * 4); if (t > .72) break;
    }
    return fertig(ctx, d);
  }

  const bank = new WeakMap();
  function hole(ctx, name, n, bau) {
    let l = bank.get(ctx); if (!l) bank.set(ctx, l = {});
    const e = l[name] ||= { nr: floor(random() * n), b: [] }; e.nr = (e.nr + 1 + floor(random() * max(1, n - 1))) % n;
    return e.b[e.nr] ||= bau();
  }
  /* Ein Ereignis abspielen: trocken, dazu das Gehäuse und etwas Laden. */
  function gib(k, t, puffer, pegel, { rate = 1, kasten = .22, raum = .12, tief } = {}) {
    const q = k.merke(k.ctx.createBufferSource()), g = k.ctx.createGain(); let aus = g;
    q.buffer = puffer; q.playbackRate.value = rate * zuf(.985, 1.015); g.gain.value = pegel; q.connect(g);
    if (tief) { const f = k.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = tief; g.connect(f); aus = f; }
    aus.connect(k.aus); if (kasten) aus.connect(k.hall('gehaeuse', kasten)); if (raum) aus.connect(k.hall('zimmer', raum));
    q.start(max(0, t));
  }
  const teil = (k, t, name, pegel, o) => gib(k, t, hole(k.ctx, name, TEILE[name].n, () => rechneTeil(k.ctx, TEILE[name])), pegel, o);
  const PEGEL = { m5: .5, m2: .37, m1: .31, p50: .24, p10: .28, p5: .27, g10: .36 };
  function klangMuenze(k, t, typ, boden, { falsch, kraft = 1 } = {}) {
    if (GELD[typ].schein) return teil(k, t, 'papier', .16 * kraft, { kasten: 0 });
    gib(k, t, hole(k.ctx, `${typ}-${boden}${falsch ? '-f' : ''}`, 3, () => rechneMuenze(k.ctx, typ, boden, falsch)), PEGEL[typ] * kraft * (falsch ? 1.25 : 1) * (boden === 'marmor' ? 1 : .8) * zuf(.88, 1.08), { kasten: 0, raum: .14 });
  }
  const klirren = (k, t, kraft) => gib(k, t, hole(k.ctx, 'klirren', 4, () => rechneKlirren(k.ctx)), .34 * kraft, { rate: zuf(.96, 1.05), kasten: .15, tief: 5000 + 9000 * min(1, kraft) });

  const klangTaste = (k, t) => teil(k, t, 'taste', .42 * zuf(.88, 1.1), { rate: zuf(.95, 1.06) });
  const klangGlocke = (k, t) => teil(k, t, 'glocke', .36, { kasten: .05, raum: .2 });
  function klangAuf(k, t) { teil(k, t, 'klinke', .34); teil(k, t + .004, 'feder', .2, { kasten: .3 }); }
  function klangAnschlag(k, t, kraft) { teil(k, t, 'bums', .6 * kraft, { kasten: .15, raum: .2 }); klirren(k, t + .003, kraft); }
  function klangZu(k, t, kraft) { teil(k, t, 'zu', .62 * kraft, { kasten: .25, raum: .2 }); klirren(k, t + .004, .85 * kraft); }

  /* Reibung, deren Stärke und Höhe der Bewegung folgen: Lade auf Holzschienen, Getriebe hinter der Kurbel. */
  function reibung(k, art) {
    const c = k.ctx, r = k.rauschen('rosa'), f = c.createBiquadFilter(), g = c.createGain(), l = c.createBiquadFilter(), lade = art === 'lade';
    f.type = 'bandpass'; f.Q.value = lade ? .6 : 1.6; f.frequency.value = 300; l.type = 'lowpass'; l.frequency.value = 2400; g.gain.value = 0;
    r.connect(f).connect(l).connect(g); g.connect(k.aus); g.connect(k.hall('gehaeuse', .3)); r.start(k.jetzt, zuf(0, 3));
    return {
      setz(v, t = k.jetzt) { v = min(1, abs(v)); g.gain.setTargetAtTime((lade ? .5 : .16) * Math.pow(v, .8), t, .012); f.frequency.setTargetAtTime(lade ? 210 + 520 * v : 330 + 420 * v, t, .02); },
      aus() { const t = k.jetzt; g.gain.setTargetAtTime(0, t, .018); try { r.stop(t + .15); } catch {} }
    };
  }

  /* Was die Kurbel auf ihrem Weg auslöst: [Winkel in Grad, Ereignis]. Bedienung und Regalprobe benutzen dieselbe Folge. */
  function kurbelfolge({ alt, neu, raeder }) {
    const l = [[7, 'sperre']];
    for (let w = 16, i = 0; w < 304; w += 12, i++) l.push([w, 'zahn', i]);
    if (alt) l.push([98, 'fall']);
    for (let i = 0; i < neu; i++) l.push([150 + i * 17, 'hoch', i]);
    for (let i = 0; i < raeder; i++) l.push([208 + i * 4, 'rad', i]);
    l.push([264, 'druck'], [312, 'glocke'], [327, 'lade'], [348, 'loesen']);
    return l.sort((a, b) => a[0] - b[0]);
  }
  const FOLGE = {
    sperre: (k, t) => teil(k, t, 'sperre', .3), fall: (k, t) => teil(k, t, 'fall', .42), druck: (k, t) => teil(k, t, 'druck', .44, { raum: .16 }),
    hoch: (k, t, i) => teil(k, t, 'hoch', .4 * zuf(.9, 1.1), { rate: 1 + .05 * i }), rad: (k, t, i) => teil(k, t, 'rad', .11 * zuf(.7, 1.2), { rate: 1 + .012 * i }),
    zahn: (k, t, i) => teil(k, t, 'zahn', (i % 2 ? .13 : .18) * zuf(.75, 1.2), { rate: i % 2 ? 1.06 : 1, raum: .05 }), glocke: klangGlocke, lade: klangAuf, loesen: (k, t) => teil(k, t, 'loesen', .24)
  };
  const DREH = 1.05, drehung = s => 360 * (s - .125 * sin(TAU * s));   // eine Umdrehung in gut einer Sekunde, mit An- und Auslauf

  function probe(k, t0) {
    klangTaste(k, t0); klangTaste(k, t0 + .19);
    const t = t0 + .34, D = .86; let s = 0, s0 = 0;
    for (const [w, name, i] of kurbelfolge({ alt: true, neu: 2, raeder: 8 })) { while (drehung(s) < w) s += .002; FOLGE[name](k, t + s * D, i); if (name === 'lade') s0 = t + s * D; }
    klangAnschlag(k, s0 + .27, .95);
    const r = reibung(k, 'lade'); r.setz(0, t0); r.setz(.8, s0 + .02); r.setz(0, s0 + .26);
    klangMuenze(k, s0 + .78, 'm5', 'marmor', { kraft: 1.1 });
    return s0 + 1.75 - t0;
  }

  /* ------------------------------------------------------------------ Zeichnung */
  const M = ['#fbe9b4', '#d9a945', '#a97625', '#754a15', '#43280d'];          // Messing, hell bis tief
  const H = ['#b06a42', '#7f4027', '#5d2a1a', '#3d1a12'], N = ['#f5f6f4', '#cfd4d4', '#99a2a6', '#5f686e'], E = ['#fffdf4', '#f3ecd9', '#d8cdb2'];
  const STEIN = ['#ffffff', '#ece9e4', '#cbc6c1', '#9d979a'], DUNKEL = ['#4d3018', '#352010', '#20130a'], ROT = ['#d9634d', '#b23a28', '#86261a'];
  const MUENZ = { silber: ['#ffffff', '#dfe3e2', '#a9b1b4', '#737c81'], blei: ['#eef0f2', '#cdd2d8', '#9aa1ab', '#6a717b'], nickel: ['#f4efe2', '#cfc7b3', '#9c9379', '#6d654f'], gold: ['#fff1b8', '#f0c04a', '#c08a1e', '#85590f'] };

  let nr = 0, vor = ID;
  /* Eine Form: Grundton, darauf beschnitten Lichtkante oben links und Schattenfläche unten rechts. */
  function form(d, grund, { licht, schatten, l = 2.4, s = 5, innen = '', um = [-900, -900, 1900, 1900] } = {}) {
    const c = vor + 'c' + ++nr, ring = `M${um[0]} ${um[1]}H${um[2]}V${um[3]}H${um[0]}Z${d}`;
    return `<clipPath id="${c}"><path d="${d}"/></clipPath><g clip-path="url(#${c})"><path d="${d}" fill="${grund}"/>${innen}${schatten ? `<path d="${ring}" fill-rule="evenodd" fill="${schatten}" transform="translate(${-s} ${-s})"/>` : ''}${licht ? `<path d="${ring}" fill-rule="evenodd" fill="${licht}" transform="translate(${l} ${l})"/>` : ''}</g>`;
  }
  const kasten = (x, y, b, h, r = 0) => { r = min(r, b / 2, h / 2); return `M${f1(x + r)} ${f1(y)}h${f1(b - 2 * r)}a${r} ${r} 0 0 1 ${r} ${r}v${f1(h - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${r}h${f1(2 * r - b)}a${r} ${r} 0 0 1 ${-r} ${-r}v${f1(2 * r - h)}a${r} ${r} 0 0 1 ${r} ${-r}z`; };
  const oval = (x, y, a, b) => `M${f1(x - a)} ${f1(y)}a${f1(a)} ${f1(b)} 0 1 0 ${f1(2 * a)} 0a${f1(a)} ${f1(b)} 0 1 0 ${f1(-2 * a)} 0z`;
  const text = (x, y, g, t, farbe, w = 700, extra = '') => `<text x="${x}" y="${y}" font-size="${g}" font-weight="${w}" fill="${farbe}" ${extra}>${t}</text>`;
  /* Perlstab und Ranken: Relief aus drei leicht versetzten Lagen */
  const relief = d => `<path d="${d}" fill="${M[3]}" transform="translate(1.1 1.5)"/><path d="${d}" fill="${M[0]}" transform="translate(-.9 -1)"/><path d="${d}" fill="${M[1]}"/>`;
  const perlen = (x, y, b, n, r = 2.1) => { let d = ''; for (let i = 0; i < n; i++) d += oval(x + b * i / (n - 1), y, r, r); return relief(d); };
  function schnecke(x, y, r0, r1, a0, um, d0, d1) {
    const n = 34, aussen = [], innen = [];
    for (let i = 0; i <= n; i++) { const p = i / n, a = (a0 + um * 360 * p) * PI / 180, r = r0 + (r1 - r0) * Math.pow(p, .8), w = (d0 + (d1 - d0) * p) / 2 * min(1, .25 + p * 5); aussen.push(`${f1(x + (r + w) * cos(a))} ${f1(y + (r + w) * sin(a))}`); innen.unshift(`${f1(x + (r - w) * cos(a))} ${f1(y + (r - w) * sin(a))}`); }
    return `M${aussen.join('L')}L${innen.join('L')}z${oval(x, y, r1 + 1, r1 + 1)}`;
  }
  const blatt = (x, y, l, b, w) => { const c = cos(w * PI / 180), s = sin(w * PI / 180), p = (u, v) => `${f1(x + u * c - v * s)} ${f1(y + u * s + v * c)}`; return `M${p(0, 0)}Q${p(l * .25, -b)} ${p(l, 0)}Q${p(l * .35, b)} ${p(0, 0)}z`; };
  /* Ein Feld Akanthusranken, etwa 100 x 70, spiegelbar */
  const ranke = () => relief(schnecke(66, 40, 27, 3.5, 150, 1.55, 6.5, 3.5) + schnecke(24, 24, 15, 2.6, 20, 1.4, 5, 3) + schnecke(22, 58, 11, 2.4, -40, -1.3, 4.4, 2.6) + blatt(38, 32, 24, 7, -62) + blatt(40, 52, 20, 6, 60) + blatt(90, 22, 17, 5, -40) + blatt(92, 58, 15, 5, 38) + blatt(8, 40, 15, 4.5, 180) + blatt(62, 9, 16, 4, -12));

  /* Münzen: liegend (q = .5) oder dem Betrachter zugewandt (q = 1) */
  const radius = typ => GELD[typ].schein ? 34 : GELD[typ].mm * .61;
  function muenzbild(typ, falsch) {
    if (GELD[typ].schein) return `<g class="dreh"><path d="M-37-20H37V20H-37z" fill="#7f9c98"/><path d="M-37-20H37V-17.500H-34.500V20H-37z" fill="#dfeae0"/><path d="M-33-16H33V16H-33z" fill="#c9dcd0"/><path d="M-31-14H31V14H-31z" fill="#a9c6bd"/><circle cx="-18" cy="0" r="10" fill="#dce8dc"/><path d="M-22 7c0-8 2-12 5-12s4 5 4 12z" fill="#6f908c"/><g class="wert">${text(12, 7, 21, '5', '#274c4a', 800, 'text-anchor="middle"')}</g></g>`;
    const r = radius(typ), [h, g, s, t] = MUENZ[falsch ? 'blei' : GELD[typ].art];
    return `<g class="rand"><circle r="${r}" fill="${t}"/></g><g class="dreh"><circle r="${r}" fill="${s}"/><circle r="${r - 1}" fill="${g}"/><path d="M${-r + 1} 0A${r - 1} ${r - 1} 0 0 1 ${f1((r - 1) * .5)} ${f1(-(r - 1) * .866)}A${f1(r * 1.25)} ${f1(r * 1.25)} 0 0 0 ${-r + 1} 0z" fill="${h}"/><circle r="${f1(r * .76)}" fill="${s}" opacity=".45"/><circle r="${f1(r * .7)}" fill="${g}"/><path class="bild" d="M0 ${f1(-r * .5)}l${f1(r * .16)} ${f1(r * .2)} ${f1(r * .36)}${f1(-r * .1)}-${f1(r * .1)} ${f1(r * .42)}-${f1(r * .24)} ${f1(r * .1)}-${f1(r * .18)} ${f1(r * .34)}-${f1(r * .18)}-${f1(r * .34)}-${f1(r * .24)}-${f1(r * .1)}-${f1(r * .1)}-${f1(r * .42)} ${f1(r * .36)} ${f1(r * .1)}z" fill="${s}"/><g class="wert">${text(0, f1(r * .42), f1(max(14, r * 1.15)), GELD[typ].zahl, t, 800, 'text-anchor="middle"')}</g></g>`;
  }
  const lege = (el, q, wert) => { el.querySelector('.dreh').setAttribute('transform', `scale(1 ${f1(q * 100) / 100})`); el.querySelector('.rand')?.setAttribute('transform', `translate(0 ${f1(3.4 * (1 - q))}) scale(1 ${f1(q * 100) / 100})`); el.classList.toggle('zeigt', !!wert); };
  const liegend = typ => { const r = radius(typ), [h, g, s, t] = MUENZ[GELD[typ].art]; return `<g id="${ID}l-${typ}"><path d="${oval(0, 2.6, r, r * .5)}" fill="${t}"/><path d="${oval(0, 0, r, r * .5)}" fill="${s}"/><path d="${oval(0, 0, r - 1, r * .5 - .8)}" fill="${g}"/><path d="M${f1(-r + 1)} 0A${f1(r - 1)} ${f1(r * .5 - .8)} 0 0 1 ${f1(r * .5)} ${f1(-r * .43)}A${f1(r * 1.3)} ${f1(r * .62)} 0 0 0 ${f1(-r + 1)} 0z" fill="${h}"/><path d="${oval(0, .4, r * .66, r * .3)}" fill="${s}" opacity=".5"/></g>`; };

  /* Waren: stehen mit der Unterkante auf y = 0, Mitte bei x = 0, höchstens 72 breit */
  const WAREN = {
    kaffee: () => `${form('M-25 0L-28-60Q-27-66-22-66H22Q27-66 28-60L25 0Q0 3-25 0z', '#c79556', { licht: '#e9c48c', schatten: '#9a6d36', s: 6 })}${form('M-26-66L-22-80H23L26-66Q0-62-26-66z', '#b5824a', { licht: '#e9c48c', schatten: '#8a5f30', s: 3, l: 1.8 })}<path d="M-9-80H9V-71H-9z" fill="#8a2f22"/>${form(kasten(-21, -50, 42, 30, 3), E[1], { licht: E[0], schatten: E[2], s: 2, l: 1.4 })}${text(0, -30, 13, 'Kaffee', '#4a2413', 750, 'text-anchor="middle" style="font-stretch:78%"')}`,
    butter: () => `<path d="${oval(0, -5, 36, 7)}" fill="#a9b3b8"/><path d="${oval(0, -7, 36, 7)}" fill="#f4f5f2"/><path d="${oval(0, -7, 27, 4.500)}" fill="#d5dadb"/><path d="M-24-32L-16-41H27L20-32z" fill="#fff0a8"/><path d="M20-32L27-41V-15L20-7z" fill="#d1a63f"/>${form('M-24-32H20V-7H-24z', '#f3d470', { licht: '#fff0a8', schatten: '#e2bb52', s: 3, l: 1.8 })}<path d="M-13-24l3 4 4-6 4 6 4-6 4 6 3-4-2 10h-18z" fill="#dcb44c"/>`,
    mehl: () => `${form('M-31-3Q-37-34-25-62Q-20-72-9-74H9Q21-72 26-62Q37-34 31-3Q0 3-31-3z', '#eee6d4', { licht: '#ffffff', schatten: '#c9bda4', s: 7 })}<path d="M-12-74Q-20-88-8-92Q0-86 9-93Q20-87 12-74Q0-70-12-74z" fill="#ddd2bb"/><path d="M-12-76H12V-70H-12z" fill="#8d5a34"/><path d="M-14-72Q-16-60-21-52M13-71Q17-60 20-50" stroke="#c9bda4" stroke-width="2.500" fill="none"/>${text(0, -28, 17, 'Mehl', '#3b4f86', 800, 'text-anchor="middle"')}`,
    eier: () => `<path d="M-30-24A30 44 0 0 1 30-24" fill="none" stroke="#7b4f27" stroke-width="5"/><path d="M-30-25A30 44 0 0 1 29-29" fill="none" stroke="#c18c50" stroke-width="2"/>${[[-20, -30], [-5, -34], [11, -33], [22, -28], [-13, -26], [3, -27]].map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="8.500" ry="10" fill="${i % 2 ? '#d9b48c' : '#f6ead6'}"/><path d="M${x - 6} ${y - 2}q1-6 6-6" stroke="#fffaf0" stroke-width="2" fill="none"/>`).join('')}${form('M-35-24H35Q34-6 26 0H-26Q-34-6-35-24z', '#b07a40', { licht: '#dcae72', schatten: '#7b4f27', s: 5, innen: `<path d="M-40-17H40M-40-9H40" stroke="#8d5d30" stroke-width="2.600"/><path d="${[-26, -13, 0, 13, 26].map(x => `M${x}-24V0`).join('')}" stroke="#d09c60" stroke-width="3"/>` })}`,
    milch: () => `<path d="M-19-70A19 27 0 0 1 19-70" fill="none" stroke="#6e787e" stroke-width="4"/>${form('M-23-2V-48Q-22-56-13-60V-70H13V-60Q22-56 23-48V-2Q0 3-23-2z', '#c2cacd', { licht: '#f3f6f6', schatten: '#8b959b', s: 7, innen: '<path d="M-14-60V0H-8V-60z" fill="#e6ebec"/><path d="M-30-46H30V-42H-30zM-30-12H30V-8H-30z" fill="#939da3"/>' })}${form('M-16-70Q-14-78 0-79Q14-78 16-70Q0-66-16-70z', '#aeb7bb', { licht: '#f3f6f6', schatten: '#7f898f', s: 3, l: 1.500 })}<circle cy="-80" r="3.500" fill="#7f898f"/>`,
    oel: () => `<path d="M12-58L31-74L34-70L17-50z" fill="#8f3322"/><path d="M-10-66A12 12 0 0 1 12-66" fill="none" stroke="#5c6a72" stroke-width="4"/>${form('M-24 0V-46Q-23-56-6-60H8Q23-56 24-46V0z', '#2f7f8a', { licht: '#6fb8bd', schatten: '#1f5a65', s: 6 })}${form(kasten(-18, -38, 36, 22, 2), E[1], { licht: E[0], schatten: E[2], s: 2, l: 1.300 })}${text(0, -22, 13, 'Erdöl', '#8f3322', 800, 'text-anchor="middle" style="font-stretch:85%"')}<path d="M-6-66H8V-59H-6z" fill="#c9a24a"/>`,
    bohnen: () => `${form('M-28-2Q-34-26-25-44H25Q34-26 28-2Q0 3-28-2z', '#c9a877', { licht: '#ecd3a8', schatten: '#9c7c4e', s: 6 })}<path d="${oval(0, -45, 27, 9)}" fill="#a78556"/><path d="${oval(0, -46, 23, 7)}" fill="#7a5a38"/>${[[-14, -48], [-5, -50], [5, -49], [14, -47], [-9, -45], [1, -45], [10, -44], [-17, -45], [18, -45], [-2, -52]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="3.300" fill="#f5ecd8"/><path d="M${x - 3} ${y + 2.500}q3 1.500 6-.5" stroke="#cdbd9c" stroke-width="1.300" fill="none"/>`).join('')}${text(0, -16, 14, 'Bohnen', '#5b3518', 750, 'text-anchor="middle" style="font-stretch:80%"')}`
  };
  const STOFF = { kaffee: 'sack', butter: 'korb', mehl: 'sack', eier: 'korb', milch: 'blech', oel: 'blech', bohnen: 'sack' };

  /* Zwei Aufstellungen: breit und für das Telefon, alle Maße in Einheiten der Zeichnung */
  const BREIT = {
    B: 740, H: 552, lade: { x: 166, y: 382, b: 368, h: 62, hub: 88 }, kurbel: { x: 574, y: 246, rx: 19, ry: 74, griff: 50, dick: 23 }, zahl: [292, 345], teller: [664, 434, 62], fahnen: { y: 66, h: 46, oben: 38, unten: 94, m: [276, 62], z: [385, 54], e: [443, 54], kv: [360, 190] },
    r: 17.500, hoch: 44, breit: 41, tasten: { m: [1, 2, 3, 4, 5].map((_, i) => [194 + i * 42, 222]), z: Array.from({ length: 9 }, (_, i) => [186 + i * 41, 284]), e: [[410, 222]], kv: [476, 222, 78] }, klappe: [282, 128, 136, 44], waren: [[72, 446]], warenZwei: [[37, 446], [108, 446]], hoehe: 1
  };
  const SCHMAL = {
    B: 360, H: 400, lade: { x: 4, y: 266, b: 352, h: 46, hub: 88 }, kurbel: { x: 312, y: 112, rx: 11, ry: 64, griff: 33, dick: 24 }, zahl: [78, 236], teller: [228, 238, 62], fahnen: { y: 31, h: 42, oben: 7, unten: 56, m: [66, 58], z: [170, 50], e: [224, 50], kv: [150, 180] },
    r: 19, hoch: 46, breit: 47, tasten: { m: [0, 1, 2, 3, 4].map(i => [30 + i * 47, 98]), z: [[30, 190], [77, 190], [124, 190], [171, 190], [30, 144], [77, 144], [124, 144], [171, 144], [218, 144]], e: [[265, 144]], kv: [265, 98, 47] }, klappe: [198, 169, 90, 44], hoehe: .8
  };

  function tasteBild(L, art, wert, x, y, b = 0) {
    const r = L.r, h = r * .93, kv = art === 'kv', mark = art === 'm', emaille = kv ? ROT : mark ? ['#5a5560', '#26222b', '#17141b'] : E, schrift = kv || mark ? '#fff8ea' : '#2a1c12', bb = b ? b - (b > 60 ? 9 : 1) : 0;
    const rund = (q, dy) => b ? kasten(x - bb / 2 + r * (1 - q), y - h * q + dy, bb - 2 * r * (1 - q), 2 * h * q, h * q) : oval(x, y + dy, r * q, h * q);
    const lab = kv ? text(x, y - 1.500, b > 60 ? 13 : 11.300, 'Kein', schrift, 700, 'text-anchor="middle" class="eng"') + text(x, y + 11.500, b > 60 ? 13 : 11.300, 'Verkauf', schrift, 700, 'text-anchor="middle" class="eng"') : text(x, y + 6, mark ? 15.500 : 17, mark ? wert + ' M' : wert, schrift, 750, `text-anchor="middle"${mark ? ' class="eng"' : ''}`);
    const name = kv ? 'Kein Verkauf' : mark ? `${wert} Mark` : `${wert} Pfennig`;
    return `<g class="taste" data-art="${art}" data-wert="${wert}" role="button" tabindex="0" aria-pressed="false" aria-label="${name}"><path d="${oval(x, y + r + 8, r * .55, 4.500)}" fill="${DUNKEL[2]}"/><path d="${kasten(x - 3.500, y + 6, 7, r + 5)}" fill="${N[2]}"/><path d="${kasten(x - 3.500, y + 6, 2.500, r + 5)}" fill="${N[0]}"/><g class="kopf-t"><path d="${rund(1, 5)}" fill="${N[3]}"/><path d="${rund(1, 2)}" fill="${N[2]}"/><path d="${rund(1, 0)}" fill="${N[1]}"/><path d="${rund(.95, -.7)}" fill="${N[0]}"/><path d="${rund(.84, 0)}" fill="${emaille[1]}"/><path d="M${f1(x - (b ? bb / 2 - 7 : r * .7))} ${f1(y - h * .2)}Q${f1(x - (b ? bb / 2 - 9 : r * .55))} ${f1(y - h * .72)} ${f1(x + r * .1)} ${f1(y - h * .72)}Q${f1(x - r * .45)} ${f1(y - h * .5)} ${f1(x - (b ? bb / 2 - 7 : r * .7))} ${f1(y - h * .2)}z" fill="${emaille[0]}"/>${lab}</g><rect x="${x - (b || L.breit) / 2}" y="${y - L.hoch / 2}" width="${b || L.breit}" height="${L.hoch}" fill="transparent"/></g>`;
  }
  const tastenfeld = L => L.tasten.m.map(([x, y], i) => tasteBild(L, 'm', i + 1, x, y)).join('') + L.tasten.e.map(([x, y]) => tasteBild(L, 'e', 5, x, y)).join('') + tasteBild(L, 'kv', 1, ...L.tasten.kv) + L.tasten.z.map(([x, y], i) => tasteBild(L, 'z', (i + 1) * 10, x, y)).join('');

  function fahne(L, art) { const [x, b] = L.fahnen[art], h = L.fahnen.h, y = L.fahnen.y; return `<g class="fahne f-${art}" transform="translate(0 ${h + 24})"><path d="${kasten(x - 2.500, y, 5, h + 30)}" fill="${N[2]}"/>${form(kasten(x - b / 2, y - h / 2, b, h, 4), art === 'kv' ? ROT[1] : E[1], { licht: art === 'kv' ? ROT[0] : E[0], schatten: art === 'kv' ? ROT[2] : E[2], s: 3, l: 2 })}${art === 'kv' ? text(x, y + 7.500, 22, 'Kein Verkauf', '#fff8ea', 750, 'text-anchor="middle" class="eng"') : text(x, y + h * .32, h * .92, '0', '#241710', 800, 'text-anchor="middle"')}</g>`; }

  /* Die Lade: hinten Scheine und Gold, vorn sechs ausgehöhlte Münzfächer, davor die Blende */
  function ladeBild(L) {
    const { b, h, hub } = L.lade, w = (b - 12) / 6, g = 6;
    return `<g class="lade"><path d="${kasten(0, -hub, b, hub + 4)}" fill="${H[2]}"/><path d="M6 ${-hub}H${b - 6}V-4H6z" fill="#c78f57"/><path d="M6 ${-hub + 30}H${b - 6}V${-hub + 34}H6z" fill="#e6b980"/>
      <path d="${kasten(10, -hub + 2, b * .56, 27, 3)}" fill="#7b4a29"/><path d="${kasten(b * .56 + 15, -hub + 2, b * .44 - 25, 27, 3)}" fill="#7b4a29"/><g class="scheine"></g><g class="gold"></g>
      <path d="M6-15.500H${b - 6}V0H6z" fill="#e6b980"/>${FAECHER.map((t, i) => `<g class="fach" data-t="${t}" role="button" tabindex="-1" aria-label="${GELD[t].name} herausgeben"><path d="${kasten(g + i * w + 2.500, -hub + 35, w - 5, 37, 9)}" fill="#6b3d21"/><path d="${kasten(g + i * w + 4.500, -hub + 39, w - 9, 32, 8)}" fill="#8d5730"/><path d="M${f1(g + i * w + 12)} ${-hub + 69}H${f1(g + (i + 1) * w - 12)}q6 0 7-6v4q-1 6-8 6H${f1(g + i * w + 11)}q-6 0-7-5q2 1 8 1z" fill="#e6b980"/><g class="haufen" transform="translate(${f1(g + (i + .5) * w)} ${-hub + 57})"></g>${text(f1(g + (i + .5) * w), -3.500, 12.800, GELD[t].kurz, '#3a1d0f', 750, 'text-anchor="middle"')}<rect x="${f1(g + i * w)}" y="${-hub + 30}" width="${f1(w)}" height="${hub - 30}" fill="transparent"/></g>`).join('')}
      <g class="blende" role="button" tabindex="0" aria-label="Lade zuschieben">${form(kasten(0, 0, b, h, 3), H[1], { licht: H[0], schatten: H[2], s: 5, um: [-7, -7, b + 7, h + 7], innen: `<path d="M0 ${h * .3}Q${b * .3} ${h * .2} ${b * .5} ${h * .34}T${b} ${h * .26}V${h * .33}Q${b * .7} ${h * .3} ${b * .5} ${h * .4}T0 ${h * .36}zM0 ${h * .72}Q${b * .3} ${h * .62} ${b * .6} ${h * .74}T${b} ${h * .7}V${h * .75}Q${b * .7} ${h * .8} ${b * .5} ${h * .78}T0 ${h * .77}z" fill="${H[2]}" opacity=".55"/>` })}
        ${relief(`${kasten(9, 7, b - 18, 2.600)}${kasten(9, h - 10, b - 18, 2.600)}${kasten(9, 7, 2.600, h - 14)}${kasten(b - 12, 7, 2.600, h - 14)}`)}${h > 50 ? `<g transform="translate(18 13) scale(.52)">${ranke()}</g><g transform="translate(${b - 18} 13) scale(-.52 .52)">${ranke()}</g>` : ''}
        <path d="${kasten(b / 2 - 37, h * .3 + 3, 78, h * .46, 12)}" fill="${H[3]}"/>${form(`M${b / 2 - 40} ${h * .3}H${b / 2 + 40}V${h * .46}Q${b / 2 + 38} ${h * .78} ${b / 2} ${h * .78}T${b / 2 - 40} ${h * .46}z`, M[1], { licht: M[0], schatten: M[2], s: 4, l: 2, um: [b / 2 - 48, 0, b / 2 + 48, h] })}<path d="M${b / 2 - 31} ${h * .62}Q${b / 2} ${h * .74} ${b / 2 + 31} ${h * .62}Q${b / 2} ${h * .86} ${b / 2 - 31} ${h * .62}z" fill="${M[4]}" opacity=".5"/>
        <g transform="translate(${b * .7} ${h * .5})"><path d="${oval(0, 0, 8, 9)}" fill="${M[1]}"/><circle cx="0" cy="-2" r="2.600" fill="${M[4]}"/><path d="M-1.300-1H1.300L2.200 5H-2.200z" fill="${M[4]}"/></g></g></g>`;
  }

  /* Kurbel an der rechten Seite. Weil sie seitlich sitzt, sieht man ihren Kreis als schmale Ellipse. */
  function kurbelBild(L, w) {
    const { x, y, rx, ry, griff, dick } = L.kurbel, a = w * PI / 180, px = x + rx * sin(a), py = y - ry * cos(a), nah = 1 + .1 * sin(a), n = Math.hypot(px - x, py - y) || 1, ux = (px - x) / n, uy = (py - y) / n;
    const arm = (o, u) => `M${f1(x - uy * o)} ${f1(y + ux * o)}L${f1(px - uy * u)} ${f1(py + ux * u)}L${f1(px + uy * u)} ${f1(py - ux * u)}L${f1(x + uy * o)} ${f1(y - ux * o)}z`, d = dick * nah / 2, g = griff * nah;
    return `<path d="${arm(9, 7)}" fill="${N[3]}" transform="translate(3 2)"/><path d="${arm(9, 7)}" fill="${N[1]}"/><path d="${arm(2.500, 2)}" fill="${N[2]}"/><circle cx="${x}" cy="${y}" r="13" fill="${N[2]}"/><circle cx="${x - 1}" cy="${y - 1}" r="11" fill="${N[1]}"/><circle cx="${x}" cy="${y}" r="5" fill="${N[3]}"/><circle cx="${f1(px)}" cy="${f1(py)}" r="9.500" fill="${N[2]}"/><circle cx="${f1(px - .8)}" cy="${f1(py - .8)}" r="7.500" fill="${N[0]}"/>
      <path d="${kasten(px + 4, py - d * .5, 8, d, 1)}" fill="${N[2]}"/><path d="M${f1(px + 10)} ${f1(py - d * .62)}q${f1(g * .4)} ${f1(-d * .75)} ${f1(g * .72)} ${f1(-d * .2)}q${f1(g * .14)} ${f1(d * .3)} ${f1(g * .1)} ${f1(d * .82)}q0 ${f1(d * .6)} ${f1(-g * .16)} ${f1(d * .8)}q${f1(-g * .34)} ${f1(d * .5)} ${f1(-g * .66)} ${f1(-d * .1)}z" fill="#241a1c"/><path d="M${f1(px + 12)} ${f1(py - d * .52)}q${f1(g * .38)} ${f1(-d * .62)} ${f1(g * .64)} ${f1(-d * .16)}q${f1(-g * .3)} ${f1(-d * .1)} ${f1(-g * .62)} ${f1(d * .5)}z" fill="#6d5a60"/>`;
  }

  const marmor = (x0, x1, y0, X0, X1, y1, dicke) => form(`M${x0} ${y0}H${x1}L${X1} ${y1}H${X0}z`, STEIN[1], { licht: STEIN[0], schatten: STEIN[2], s: 3, l: 2, innen: `<path d="M${X0} ${y1 - 7}Q${x0 + 60} ${y0 + 12} ${x0 + 120} ${y0 + 20}T${x1 - 60} ${y0 + 8}T${X1} ${y1 - 12}" fill="none" stroke="${STEIN[2]}" stroke-width="2.200"/><path d="M${x0 + 70} ${y0}Q${x0 + 95} ${y0 + 16} ${x0 + 150} ${y1}M${x1 - 90} ${y0}Q${x1 - 130} ${y0 + 18} ${x1 - 110} ${y1}" fill="none" stroke="${STEIN[3]}" stroke-width="1.200" opacity=".7"/>` }) + `<path d="M${X0} ${y1}H${X1}V${y1 + dicke}H${X0}z" fill="${STEIN[2]}"/><path d="M${X0} ${y1}H${X1}V${y1 + 2}H${X0}z" fill="${STEIN[0]}"/>`;
  const teller = ([x, y, r]) => `<path d="${oval(x + 8, y + 6, r + 2, r * .28)}" fill="rgba(0,0,0,.22)"/><path d="${oval(x, y + 3, r, r * .3)}" fill="${M[3]}"/><path d="${oval(x, y, r, r * .3)}" fill="${M[1]}"/><path d="M${x - r} ${y}A${r} ${r * .3} 0 0 1 ${x + r * .4} ${f1(y - r * .275)}A${r * 1.2} ${r * .34} 0 0 0 ${x - r} ${y}z" fill="${M[0]}"/><path d="${oval(x, y + .500, r * .8, r * .21)}" fill="${M[2]}"/><path d="${oval(x, y + 2.500, r * .78, r * .18)}" fill="#e2b658"/>`;

  function maschine(L, schmal) {
    nr = 0; vor = ID;
    const { x: lx, y: ly, b: lb, h: lh } = L.lade, F = L.fahnen, [kx, ky, kb, kh] = L.klappe;
    const zaehlwerk = `<g class="klappe" role="button" tabindex="0" aria-expanded="false" aria-label="Klappe der Tagessumme"><path d="${kasten(kx - 4, ky - 4, kb + 8, kh + 8, 5)}" fill="${M[3]}"/><path d="${kasten(kx, ky, kb, kh, 3)}" fill="${DUNKEL[2]}"/><g class="raeder">${[0, 1, 2, 3].map(i => { const b = schmal ? 17 : 21, a = schmal ? 20 : 25, x = kx + kb / 2 + (i - 1.5) * a + (i > 1 ? 4 : -4); return `<path d="${kasten(x - b / 2, ky + 7, b, kh - 14, 2)}" fill="${E[1]}"/><path d="${kasten(x - b / 2, ky + 7, b, 5)}" fill="${E[2]}"/><path d="${kasten(x - b / 2, ky + kh - 12, b, 5)}" fill="${E[2]}"/>${text(x, ky + kh / 2 + 7.500, 21, '0', '#241710', 750, 'text-anchor="middle"')}`; }).join('')}<path d="M${kx + kb / 2 - 2.200} ${ky + kh - 15}h4.600v5q-.5 5-5 6l-.6-1.800q2.600-1.200 2.600-4.200h-1.600z" fill="${E[0]}"/></g>
      <g class="deckel">${form(kasten(kx, ky, kb, kh, 3), M[1], { licht: M[0], schatten: M[2], s: 4, l: 2, um: [kx - 6, ky - 6, kx + kb + 6, ky + kh + 6] })}${text(kx + kb / 2, ky + kh / 2 + 5, schmal ? 13 : 15, 'Tagessumme', M[4], 750, 'text-anchor="middle" class="eng"')}</g><rect x="${kx - 4}" y="${ky - 4}" width="${kb + 8}" height="${kh + 8}" fill="transparent"/></g>`;
    const theke = schmal
      ? `<path d="M0 300H360V320H0z" fill="#8a4b34"/><path d="M0 320H360V400H0z" fill="#5a2b25"/><path d="M0 320H360V323H0z" fill="#b46d4c"/><path d="M0 330H360V333H0z" fill="#3f1c1b"/>`
      : `<path d="M22 418H712L728 460H6z" fill="#8a4b34"/><path d="M22 418H712L713 420.500H21z" fill="#b46d4c"/><path d="M6 460H728V474H6z" fill="#6d3529"/><path d="M6 460H728V462.500H6z" fill="#b46d4c"/><path d="M720 474H740L734 552H722z" fill="rgba(0,0,0,.22)"/>${form('M16 474H718V552H16z', '#5a2b25', { schatten: '#43201d', s: 8, innen: `<path d="M0 474H740V481H0z" fill="#3f1c1b"/>${[34, 208, 382, 556].map(x => `<path d="${kasten(x, 494, 146, 70)}" fill="#43201d"/><path d="${kasten(x + 4, 498, 142, 66)}" fill="#6d3529"/><path d="${kasten(x + 4, 498, 142, 2.500)}" fill="#8a4b34"/><path d="${kasten(x + 4, 498, 2.500, 60)}" fill="#8a4b34"/>`).join('')}` })}`;
    const unterbau = schmal
      ? `${form('M0 256H360V318H0z', H[1], { licht: H[0], schatten: H[2], s: 4 })}<path d="${kasten(2, ly, 356, lh)}" fill="${H[3]}"/>`
      : `<path d="M140 446H560L600 456H150z" fill="rgba(0,0,0,.22)"/>${form('M150 372H550V446H150z', H[1], { licht: H[0], schatten: H[2], s: 6 })}<path d="${kasten(lx - 4, ly - 3, lb + 8, lh + 5, 3)}" fill="${H[3]}"/>${form('M142 445H558V452H142z', M[1], { licht: M[0], schatten: M[3], s: 2, l: 1.500 })}`;
    const wandung = schmal
      ? `${form('M4 60H292Q300 60 300 68V222H0V68Q0 60 4 60z', M[1], { licht: M[0], schatten: M[2], s: 5 })}${form(kasten(5, 73, 285, 143, 8), DUNKEL[0], { innen: `<path d="M0 121H300V167H0z" fill="${DUNKEL[1]}"/><path d="M0 167H300V220H0z" fill="${DUNKEL[2]}"/><path d="M0 121H300V123H0zM0 167H300V169H0z" fill="${M[3]}"/><path d="M0 73H300V78H0z" fill="${DUNKEL[2]}"/>` })}`
      : `${form('M176 104H524Q538 104 539 118L543 232Q546 288 556 332H144Q154 288 157 232L161 118Q162 104 176 104z', M[1], { licht: M[0], schatten: M[2], s: 8, l: 3 })}
        <g transform="translate(172 116)">${ranke()}</g><g transform="translate(528 116) scale(-1 1)">${ranke()}</g>${perlen(284, 121, 132, 17, 1.900)}${perlen(284, 181, 132, 17, 1.900)}
        ${form('M176 192H524Q531 192 532 200L540 320Q540 327 533 327H167Q160 327 160 320L168 200Q169 192 176 192z', DUNKEL[0], { innen: `<path d="M150 255H550V330H150z" fill="${DUNKEL[1]}"/><path d="M150 255H550V257.500H150z" fill="${M[2]}"/><path d="M150 192H550V199H150z" fill="${DUNKEL[2]}"/><path d="M150 314H550V330H150z" fill="${DUNKEL[2]}"/>` })}
        ${form(kasten(540, 214, 18, 64, 5), M[2], { licht: M[0], schatten: M[3], s: 3, l: 1.500 })}<path d="${kasten(556, 240, 14, 12)}" fill="${N[2]}"/><path d="${kasten(556, 240, 14, 4)}" fill="${N[0]}"/>
        <path d="${kasten(112, 150, 50, 58, 4)}" fill="${M[3]}"/>${form(kasten(108, 146, 50, 58, 4), M[1], { licht: M[0], schatten: M[2], s: 4, l: 2 })}<path d="${kasten(114, 151, 38, 6, 2)}" fill="${M[4]}"/>${relief(schnecke(133, 180, 14, 2.500, 200, 1.500, 4.500, 2.600))}<g clip-path="url(#${ID}streifen)"><g class="streifen"><g class="band"><path d="${kasten(116, 78, 34, 160)}" fill="${E[1]}"/><path d="${kasten(116, 78, 2, 160)}" fill="${E[0]}"/><path d="${kasten(147, 78, 3, 160)}" fill="${E[2]}"/></g><g class="zeilen"></g></g></g>`;
    const fenster = schmal
      ? `${form('M8 62V8Q8 0 16 0H284Q292 0 292 8V62z', M[1], { licht: M[0], schatten: M[2], s: 4 })}<path d="M15 ${F.oben}H285V${F.unten}H15z" fill="${DUNKEL[2]}"/>`
      : `${form('M206 28Q236 27 252 15Q276 0 350 0T448 15Q464 27 494 28V34H206z', M[1], { licht: M[0], schatten: M[2], s: 4 })}${relief(schnecke(238, 23, 6, 1.500, 180, 1.200, 3, 2) + schnecke(462, 23, 6, 1.500, 0, -1.200, 3, 2) + blatt(262, 19, 26, 4, -14) + blatt(438, 19, 26, 4, 194))}${text(350, 23.500, 17, 'Betrag', M[4], 780, 'text-anchor="middle" style="font-stretch:115%"')}
        ${form('M196 113V36Q196 29 203 29H497Q504 29 504 36V113z', M[1], { licht: M[0], schatten: M[2], s: 5 })}${perlen(204, 33.500, 292, 33, 1.700)}<path d="M208 ${F.oben}H492V${F.unten}H208z" fill="${DUNKEL[2]}"/>`;
    const [mx] = F.m, zx = (F.z[0] + F.e[0]) / 2;
    return `<svg class="geraet" viewBox="0 0 ${L.B} ${L.H}" role="group" aria-label="Registrierkasse mit Tasten, Kurbel und Geldlade"><defs>${Object.keys(GELD).filter(t => !GELD[t].schein).map(liegend).join('')}
      <clipPath id="${ID}schlitz"><path d="M-20 ${ly}H${L.B + 20}V${L.H + 40}H-20z"/></clipPath><clipPath id="${ID}fenster"><path d="M${schmal ? 15 : 208} ${F.oben}H${schmal ? 285 : 492}V${F.unten}H${schmal ? 15 : 208}z"/></clipPath><clipPath id="${ID}streifen"><path d="M100 40H170V154H100z"/></clipPath></defs>
      ${theke}${schmal ? '' : `<g class="waren"></g>${teller(L.teller)}`}${unterbau}
      <g clip-path="url(#${ID}schlitz)">${ladeBild(L)}<path class="schatten" d="M${lx} ${ly}H${lx + lb}V${ly + 9}H${lx}z" fill="rgba(30,10,5,.45)" opacity="0"/></g>
      <g class="oben">${wandung}${fenster}<g clip-path="url(#${ID}fenster)"><path d="M0 ${F.oben}H740V${F.oben + 7}H0z" fill="#0e0805"/>${['m', 'z', 'e', 'kv'].map(a => fahne(L, a)).join('')}<path d="M${schmal ? 40 : 232} ${F.unten}L${schmal ? 82 : 280} ${F.oben}H${schmal ? 112 : 314}L${schmal ? 70 : 266} ${F.unten}zM${schmal ? 80 : 280} ${F.unten}L${schmal ? 122 : 328} ${F.oben}H${schmal ? 130 : 338}L${schmal ? 88 : 290} ${F.unten}z" fill="#fff" opacity=".13"/></g>
      ${schmal ? text(mx + 42, 38, 15, 'M', M[0], 750, 'text-anchor="middle"') + text(266, 38, 15, 'Pf', M[0], 750, 'text-anchor="middle"') : text(mx, 106, 13, 'Mark', M[4], 750, 'text-anchor="middle"') + text(zx, 106, 13, 'Pfennig', M[4], 750, 'text-anchor="middle"')}
      ${schmal ? marmor(4, 356, 218, 0, 360, 255, 8) + teller(L.teller) : marmor(170, 530, 330, 146, 554, 363, 9)}${tastenfeld(L)}${zaehlwerk}</g>
      ${schmal ? `<path d="${kasten(298, 98, 12, 28, 3)}" fill="${M[2]}"/>` : ''}<g class="kurbel" role="button" tabindex="0" aria-label="Kurbel drehen"><g class="arm">${kurbelBild(L, 0)}</g><rect x="${schmal ? 294 : 548}" y="${L.kurbel.y - L.kurbel.ry - 18}" width="${schmal ? 66 : 104}" height="${L.kurbel.ry * 2 + 36}" fill="transparent"/></g>
      <g class="lose"></g></svg>`;
  }

  const MINI = (() => {
    vor = ID + 'm-'; nr = 0;
    const f = (d, g, l, s, o = {}) => form(d, g, { licht: l, schatten: s, l: 2.4, s: 5, ...o }), b = ['#f6d98d', '#bd8427', '#8b5a16', '#57340c'];
    const s = `<svg viewBox="0 0 240 200" aria-hidden="true"><path d="M30 196H214L228 200H30z" fill="rgba(0,0,0,.22)"/>${f('M62 22Q74 21 84 14Q92 8 108 8T132 14Q142 21 154 22V28H62z', b[1], b[0], b[2])}${f('M58 26H158V72H58z', b[1], b[0], b[2])}<path d="M66 33H150V66H66z" fill="#23140a"/><path d="M74 38H98V66H74zM108 38H125V66H108zM128 38H145V66H128z" fill="#fff8e6"/><path fill-rule="evenodd" d="M111 42H122V62H111zM114 45V50H119V45zM114 53V59H119V53zM131 42H143V46H135V50H143V62H131V58H139V54H131zM80 42H92V62H80zM84 46V58H88V46z" fill="#23140a"/>
      ${f('M50 70H166Q172 70 173 77L180 142H36L43 77Q44 70 50 70z', b[1], b[0], b[2])}<path d="M52 82H164L170 136H46z" fill="#2c1a0d"/><path d="M49 108H167L167.500 111H48.700z" fill="${b[2]}"/>${[0, 1, 2, 3, 4, 5].map(i => `<circle cx="${62 + i * 18.400}" cy="97" r="8" fill="#8f999e"/><circle cx="${62 + i * 18.400}" cy="95" r="7" fill="${i === 5 ? '#c4442f' : '#fffaf0'}"/>`).join('')}${[0, 1, 2, 3, 4, 5].map(i => `<circle cx="${59 + i * 19.600}" cy="124" r="8.500" fill="#8f999e"/><circle cx="${59 + i * 19.600}" cy="122" r="7.500" fill="#fffaf0"/>`).join('')}
      <path d="M38 142H178L186 153H30z" fill="#ece9e4"/><path d="M30 153H186V157H30z" fill="#b4aeac"/>${f('M32 157H184V196H32z', '#7f4027', '#b06a42', '#5d2a1a')}<path d="M40 162H176V172H40z" fill="#2f130c"/><path d="M42 164H174V174H42z" fill="#c78f57"/><g fill="#8b959a"><path d="${oval(58, 171, 10, 5)}"/><path d="${oval(84, 171, 9, 5)}"/><path d="${oval(108, 171, 8, 4.500)}"/></g><g fill="#f4f6f5"><path d="${oval(58, 169, 10, 5)}"/><path d="${oval(84, 169, 9, 5)}"/><path d="${oval(108, 169, 8, 4.500)}"/></g><g fill="#f0c04a"><path d="${oval(133, 169, 8, 4.500)}"/><path d="${oval(156, 169, 8, 4.500)}"/></g>
      ${f('M36 173H180V198H36z', '#934c2e', '#c57d52', '#5d2a1a')}<path d="M90 181H126V185Q124 193 108 193T90 185z" fill="${b[0]}"/><path d="M92 183H126V185Q124 193 108 193T92 187z" fill="${b[1]}"/>
      <path d="M178 98H190V110H178z" fill="${b[2]}"/><path d="M186 99L190 54L198 54L199 104A7 7 0 0 1 186 106z" fill="#cfd4d4"/><path d="M194 54H198L199 104L194 110z" fill="#99a2a6"/><circle cx="194" cy="54" r="7" fill="#f5f6f4"/><path d="M198 47Q214 40 222 47Q226 54 222 61Q214 68 198 61z" fill="#241a1c"/><path d="M200 49Q212 44 219 49Q210 49 200 54z" fill="#6d5a60"/></svg>`;
    vor = ID; return s;
  })();

  /* ------------------------------------------------------------------ Laden
     Preise vom Dezember 1913 aus Karlsruhe, je Kilo, Liter oder zehn Stück, auf die bestellte Menge umgerechnet. */
  const KUNDEN = [
    { ware: [['kaffee', 85]], wunsch: 'Ein halbes Pfund Kaffee, bitte.', gibt: 'm1' },
    { ware: [['butter', 150]], wunsch: 'Ein Pfund Tafelbutter, bitte.', gibt: 'm2', falsch: true },
    { ware: [['mehl', 200]], wunsch: 'Fünf Kilo Weizenmehl, bitte.', gibt: 'm5' },
    { ware: [['oel', 20]], wunsch: 'Einen Liter Erdöl, bitte.', gibt: 'p50' },
    { ware: [['milch', 55], ['eier', 80]], wunsch: 'Zweieinhalb Liter Milch und zehn Kisteneier.', gibt: 'm2' },
    { ware: [['bohnen', 40]], wunsch: 'Ein Kilo Bohnen, bitte.', gibt: 'm1' },
    { ware: [['mehl', 200], ['butter', 150]], wunsch: 'Fünf Kilo Weizenmehl und ein Pfund Tafelbutter.', gibt: 's5' },
    { ware: [['eier', 110]], wunsch: 'Zehn Trinkeier, bitte.', gibt: 'm2', falsch: true },
    { ware: [['kaffee', 170], ['milch', 110]], wunsch: 'Ein Pfund Kaffee und fünf Liter Milch.', gibt: 'g10' },
    { ware: [['butter', 75], ['kaffee', 85]], wunsch: 'Je ein halbes Pfund Butter und Kaffee.', gibt: 'm5' }
  ];
  const HINLEGEN = { m1: 'Eine Mark', m2: 'Ein Zweimarkstück', m5: 'Ein Fünfmarkstück', p50: 'Ein halbes Markstück', s5: 'Ein Fünfmarkschein', g10: 'Ein Zehner in Gold' };
  const ANFANG = { m5: 5, m2: 7, m1: 9, p50: 10, p10: 14, p5: 14, g10: 2, s5: 2 };

  function aufbau(buehne, k) {
    const ruhig = matchMedia('(prefers-reduced-motion:reduce)');
    buehne.innerHTML = `<div class="kundschaft"><svg class="korb" viewBox="0 0 150 100" aria-hidden="true"></svg><p class="ansage" aria-live="polite"></p><button type="button" class="knopf zurueck" hidden>Zurückgeben</button></div><div class="platz"></div>`;
    const q = s => buehne.querySelector(s), platz = q('.platz'), ansage = q('.ansage'), knopf = q('.zurueck');
    let L = null, svg, teile = {};

    /* Zustand des Ladens */
    const gedrueckt = { m: 0, z: 0, e: 0, kv: 0 }, oben = { m: 1, z: 1, e: 0, kv: null }, fach = { ...ANFANG }, lose = new Set(), streifen = ['1,10'];
    let kunde = null, naechster = 0, schritt = 'tippen', summe = 0, ohneVerkauf = 0, bleiInLade = 0, klappeAuf = false;
    const kurbel = { w: 0, folge: [], auto: false, halten: false, reib: null, ruhezeit: 0 }, lade = { x: 0, v: 0, zu: true, zieh: false, lauf: false, reib: null };
    const sage = t => { if (ansage.textContent !== t) ansage.textContent = t; };
    const bar = () => Object.keys(fach).reduce((s, t) => s + fach[t] * GELD[t].wert, 0); let grundstock = bar();
    const aufTeller = () => [...lose].filter(m => m.ort === 'teller').reduce((s, m) => s + GELD[m.typ].wert, 0), zahlung = () => [...lose].find(m => m.vomKunden);

    /* Alle Bewegungen laufen in einer Schleife. ruhe() führt sie ohne Ton sofort zu Ende. */
    const vorgaenge = new Set(); let laeuft = false, leise = false;
    function lauf(dauer, schrittFn, ende, warte = 0) {
      if (leise) { schrittFn?.(1); ende?.(); return; }
      vorgaenge.add({ t: -warte, dauer, schrittFn, ende }); if (laeuft) return; laeuft = true;
      k.bild((_, d) => {
        d = min(d, .1);
        for (const v of [...vorgaenge]) { if (!vorgaenge.has(v)) continue; v.t += d; if (v.t < 0) continue; const p = v.dauer ? min(1, v.t / v.dauer) : 1; v.schrittFn?.(p); if (p >= 1) { vorgaenge.delete(v); v.ende?.(); } }
        if (!vorgaenge.size) { laeuft = false; return false; }
      });
    }
    const spaeter = (s, fn) => lauf(0, null, fn, s), ton = fn => { if (!leise) fn(k.jetzt + .012); };
    const verzug = () => leise ? 0 : klemme(k.jetzt - k.hoerzeit, 0, .25);

    /* ---------- Fähnchen, Zählwerk, Streifen ---------- */
    function fahneStellen(a, p) { teile.fahne[a].setAttribute('transform', `translate(0 ${f1((1 - p) * (L.fahnen.h + 24))})`); }
    function fahneHoch(a, z) { oben[a] = z; if (a !== 'kv') teile.fahne[a].querySelector('text').textContent = z; lauf(ruhig.matches ? .05 : .15, p => { if (oben[a] !== null) fahneStellen(a, ruhig.matches ? p : p < .5 ? 1.16 * sin(p * PI) : 1 + .16 * cos((p - .5) * PI) * (1 - p) * 2 * cos((p - .5) * 9)); }, () => fahneStellen(a, oben[a] === null ? 0 : 1)); }
    function fahnenRunter() { for (const a in oben) if (oben[a] !== null) { oben[a] = null; lauf(.075, p => fahneStellen(a, 1 - p * p)); } }
    function raederStellen() { const z = String(summe % 10000).padStart(4, '0'); teile.raeder.forEach((t, i) => { t.textContent = z[i]; }); }
    function streifenZeichnen(schub = 0) { if (!teile.zeilen) return; const l = streifen.slice(-5); teile.streifen.setAttribute('transform', `translate(0 ${f1(schub)})`); if (schub && teile.zeilen.childElementCount === l.length && teile.letzter === streifen.length) return; teile.letzter = streifen.length;
      teile.zeilen.innerHTML = l.map((z, i) => `<text x="133" y="${147 - (l.length - 1 - i) * 15}" font-size="13" font-weight="650" fill="#3b2a55" text-anchor="middle" class="eng">${z}</text>`).join(''); teile.band.setAttribute('transform', `translate(0 ${53 - l.length * 15})`); }

    /* ---------- Tasten ---------- */
    function tastenZeichnen() { for (const t of teile.tasten) { const an = gedrueckt[t.dataset.art] === +t.dataset.wert; t.setAttribute('aria-pressed', an); t.querySelector('.kopf-t').setAttribute('transform', `translate(0 ${an ? 9 : 0})`); } }
    function druecke(art, wert) {
      if (kurbel.w > 7) { ton(t => teil(k, t, 'block', .16)); sage('Die Tasten sind gesperrt, bis die Kurbel ganz herum ist.'); return; }
      const war = gedrueckt[art] === wert, andere = art === 'kv' ? gedrueckt.m || gedrueckt.z || gedrueckt.e : gedrueckt[art] || gedrueckt.kv;
      if (war) { gedrueckt[art] = 0; ton(t => teil(k, t, 'loesen', .2)); }
      else { if (art === 'kv') gedrueckt.m = gedrueckt.z = gedrueckt.e = 0; else gedrueckt.kv = 0; gedrueckt[art] = wert; ton(t => { klangTaste(k, t); if (andere) teil(k, t + .03, 'loesen', .16); }); }
      tastenZeichnen(); if (lade.zu) wegweisen();
    }
    const betrag = () => gedrueckt.m * 100 + gedrueckt.z + gedrueckt.e;
    function wegweisen() {
      if (schritt !== 'tippen' || !kunde) return; const b = betrag();
      if (gedrueckt.kv) sage('„Kein Verkauf“ öffnet die Lade ohne Betrag. Dreh die Kurbel.');
      else if (b === kunde.preis) sage(`${geld(b)} ${mz(b, 'ist', 'sind')} gedrückt. Jetzt die Kurbel einmal herumdrehen.`);
      else bitten();
    }
    function bitten() { sage(`„${kunde.wunsch}“ Das macht ${geld(kunde.preis)}.${naechster < 2 ? ' Drück den Betrag auf den Tasten.' : ''}`); }

    /* ---------- Kurbel ---------- */
    const kurbelZeichnen = () => { teile.arm.innerHTML = kurbelBild(L, kurbel.w); };
    function stocken(warum) {
      if (kurbel.stockt) return; kurbel.stockt = true; ton(t => teil(k, t, 'block', .34)); sage(warum); const w = kurbel.w;
      lauf(ruhig.matches ? 0 : .16, p => { if (kurbel.w === w || p === 1) teile.arm.innerHTML = kurbelBild(L, kurbel.w + 7 * sin(p * PI)); }, () => { kurbelZeichnen(); if (!kurbel.zug) kurbel.stockt = false; });
    }
    function ereignis([, name, i], t) {
      if (!leise) FOLGE[name](k, t, i);
      const v = verzug();
      if (name === 'fall') spaeter(v, fahnenRunter);
      if (name === 'hoch') { const [a, z] = kurbel.neu[i]; spaeter(v, () => fahneHoch(a, z)); }
      if (name === 'druck') { streifen.push(kurbel.kv ? 'K. V.' : preis(kurbel.betrag).replace(/ (Pf|M)$/, '').replace(/^(\d\d?)$/, (_, p) => '0,' + p.padStart(2, '0'))); lauf(.12, p => streifenZeichnen(15 * (1 - p))); summe += kurbel.betrag; if (kurbel.kv) ohneVerkauf++; raederStellen(); }
      if (name === 'lade') { lade.zu = false; lade.v = 1.4; treiben(); }
      if (name === 'loesen') { gedrueckt.m = gedrueckt.z = gedrueckt.e = gedrueckt.kv = 0; tastenZeichnen(); }
    }
    /* Dreht um d Grad weiter. Was dabei überstrichen wird, klingt zum passenden Bruchteil der Bildzeit. */
    function drehe(d, dt) {
      if (d <= 0) return false;
      if (kurbel.w === 0) {
        if (!lade.zu) { stocken('Solange die Lade offen ist, sperrt die Kurbel.'); return false; }
        if (!betrag() && !gedrueckt.kv) { stocken('Erst eine Taste drücken, dann lässt sich die Kurbel drehen.'); return false; }
        const b = betrag(); kurbel.betrag = b; kurbel.kv = !!gedrueckt.kv; kurbel.neu = kurbel.kv ? [['kv', 1]] : [...(b >= 100 ? [['m', floor(b / 100)]] : []), ['z', floor(b / 10) % 10], ['e', b % 10]];
        kurbel.folge = kurbelfolge({ alt: Object.values(oben).some(x => x !== null), neu: kurbel.neu.length, raeder: kurbel.kv ? 0 : min(12, floor(b / 100) + floor(b / 10) % 10 + (b % 10 ? 5 : 0)) });
      }
      const w0 = kurbel.w, w1 = min(360, w0 + d); kurbel.w = w1;
      while (kurbel.folge.length && kurbel.folge[0][0] <= w1) { const e = kurbel.folge.shift(); ereignis(e, leise ? 0 : k.jetzt + .012 + dt * klemme((e[0] - w0) / (w1 - w0), 0, 1)); }
      if (!leise) schnurren(d / max(dt, .004) / 500);
      if (w1 >= 360) { kurbel.w = 0; herum(); }
      kurbelZeichnen(); return kurbel.w > 0;
    }
    function schnurren(v) {
      if (!kurbel.reib) { kurbel.reib = reibung(k, 'kurbel'); k.bild(() => { if (kurbel.reib && performance.now() > kurbel.ruhezeit) { kurbel.reib.aus(); kurbel.reib = null; return false; } return !!kurbel.reib; }); }
      kurbel.ruhezeit = performance.now() + 90; kurbel.reib.setz(v);
    }
    function vonSelbst() {
      if (kurbel.auto) return; let s = 0;
      if (kurbel.w > 0) while (s < 1 && drehung(s) < kurbel.w) s += .004;
      if (leise) { drehe(360, .01); return; }
      kurbel.auto = true; let erst = true;
      k.bild((_, d) => { if (!kurbel.auto) return false; if (erst) { erst = false; d = 1 / 60; } s = min(1, s + d / DREH); const ziel = s >= 1 ? 360 : drehung(s); if (ziel <= kurbel.w) return true; if (!drehe(ziel - kurbel.w, d)) { kurbel.auto = false; return false; } });
    }
    function herum() {
      const { betrag: b, kv } = kurbel;
      if (kv) { spaeter(.75, () => { if (!lade.zu) sage(schritt === 'wechseln' ? 'Die Glocke hat dich verraten, aber hier fehlt ja noch Wechselgeld. Gib es heraus.' : 'Von hinten ruft der Chef: „Wer ist da an der Kasse?“ Nimm nichts, er zählt nach.'); }); return; }
      if (schritt !== 'tippen' || !kunde) return;
      schritt = 'wechseln'; kunde.getippt = b; spaeter(.62, () => zahlen(kunde.gibt, kunde.falsch));
    }

    /* ---------- Lade ---------- */
    function ladeStellen() {
      teile.lade.setAttribute('transform', `translate(${L.lade.x} ${f1(L.lade.y + lade.x * L.lade.hub)})`); teile.schatten.setAttribute('opacity', lade.x > .03 ? 1 : 0);
      const auf = lade.x > .7; if (teile.auf !== auf) { teile.auf = auf; for (const f of teile.faecher) f.setAttribute('tabindex', auf ? 0 : -1); }
    }
    function treiben() {
      if (leise) { lade.x = 1; lade.v = 0; ladeStellen(); return; }
      if (lade.lauf) return; lade.lauf = true; lade.reib = reibung(k, 'lade');
      k.bild((_, d) => {
        d = min(d || 1 / 60, .05);
        if (!lade.zieh) for (let n = Math.ceil(d / .002), h = d / n, i = 0; i < n && lade.lauf; i++) {
          const a = lade.zu ? 0 : lade.x < .25 ? (lade.v > 0 ? 66 : 9) * (1 - lade.x / .25) : 0; lade.v += a * h;
          const r = 3.2 * h; lade.v = abs(lade.v) <= r && a < 3.2 ? 0 : lade.v - sign(lade.v) * r; lade.x += lade.v * h;
          if (lade.x >= 1) { lade.x = 1; if (lade.v > .5) { ton(t => klangAnschlag(k, t, klemme(lade.v / 3.4, .12, 1.1))); wackeln(1, lade.v); if (lade.schub && schritt !== 'wechseln') sage('Zu sanft, die Feder drückt die Lade wieder auf. Gib ihr mehr Schwung.'); } lade.schub = false; lade.v *= -.2; if (abs(lade.v) < .3) lade.v = 0; }
          if (lade.x <= 0) { lade.x = 0; if (lade.v < -.2) schliessen(-lade.v); else lade.v = 0; }
        }
        lade.reib.setz(lade.v / 4); ladeStellen();
        if (!lade.zieh && !lade.v && (lade.zu || lade.x >= .25)) { lade.reib.aus(); lade.reib = null; lade.lauf = false; return false; }
        return lade.lauf;
      });
    }
    function wackeln(r, v) { if (ruhig.matches) return; lauf(.16, p => teile.oben.setAttribute('transform', `translate(0 ${f1(r * min(2, v * .5) * sin(p * PI * 3) * (1 - p))})`), () => teile.oben.removeAttribute('transform')); }
    function schliessen(v) {
      lade.x = 0; lade.v = 0; lade.zu = true; ton(t => klangZu(k, t, klemme(v / 5, .22, 1.1))); wackeln(-1, v); ladeStellen(); spaeter(.35, nachgezaehlt);
    }
    function zuschieben() {
      if (lade.zu) { ton(t => { teil(k, t, 'block', .2); klirren(k, t, .12); }); sage('Die Lade ist verriegelt. Nur die Kurbel gibt sie frei.'); return; }
      if (leise) { lade.x = 0; lade.zu = true; ladeStellen(); return; }
      lade.v = -6.2; treiben();
    }
    /* Die Lade ist zu: Der Chef merkt, was fehlt, und die Kundschaft auch. */
    function nachgezaehlt() {
      if (!lade.zu) return;
      if (schritt === 'wechseln') { sage(zahlung() ? 'Das Geld liegt noch da. Mit „Kein Verkauf“ und der Kurbel geht die Lade wieder auf.' : '„Und mein Wechselgeld?“ Mit „Kein Verkauf“ und der Kurbel geht die Lade wieder auf.'); return; }
      const weg = [...lose].reduce((s, m) => s + GELD[m.typ].wert, 0);
      if (weg) { sage(`Der Chef zählt nach: „Da ${mz(weg, 'fehlt', 'fehlen')} ${geld(weg)}!“ Mit „Kein Verkauf“ kannst du das Geld zurücklegen.`); if (schritt === 'fertig') spaeter(3.4, kommen); return; }
      if (schritt === 'fertig' && bleiInLade) {
        const typ = kunde.gibt, m = neueMuenze(typ, true, L.zahl[0] + 60, L.zahl[1] - 100); bleiInLade = 0; m.ort = 'flug'; m.el.setAttribute('tabindex', -1);
        fallen(m, L.zahl[0] + 20, L.zahl[1], .3, 'marmor'); sage(`Der Chef lässt dein ${GELD[typ].name} auf den Marmor fallen. „Hör doch hin: Blei!“ Echtes Silber klingt.`);
        spaeter(2.9, () => { weg_(m); kommen(); }); return;
      }
      if (schritt === 'fertig') kommen(); else wegweisen();
    }

    /* ---------- Münzen, die nicht in der Lade liegen ---------- */
    function neueMuenze(typ, falsch, x, y) {
      const el = document.createElementNS('http://www.w3.org/2000/svg', 'g'), r = radius(typ), h = max(r + 3, 24); el.setAttribute('class', 'muenze'); el.setAttribute('role', 'button'); el.setAttribute('tabindex', '0');
      el.innerHTML = `${muenzbild(typ, falsch)}<rect x="${-h}" y="${-h * .96}" width="${2 * h}" height="${h * 1.92}" fill="transparent"/>`; teile.lose.append(el);
      const m = { typ, falsch, el, x, y, ort: 'hand' }; lose.add(m); stelle(m, x, y, .5); greifbar(m); return m;
    }
    const stelle = (m, x, y, q = .5, wert = false, gr = 1) => { m.x = x; m.y = y; m.el.setAttribute('transform', `translate(${f1(x)} ${f1(y)})${gr === 1 ? '' : ` scale(${f1(gr * 100) / 100})`}`); lege(m.el, q, wert); };
    const weg_ = m => { m.el.remove(); lose.delete(m); };
    const LAGE = [[-28, 1], [5, -5], [30, 2], [-8, 6], [16, 8], [-36, -5], [0, 0], [38, -4], [-20, -7]];
    function platzAuf(ort) { const n = [...lose].filter(m => m.ort === ort).length, [x, y] = ort === 'teller' ? L.teller : L.zahl, [a, b] = LAGE[n % LAGE.length]; return ort === 'teller' ? [x + a, y + b - floor(n / 9) * 4] : [x + (n ? 58 * n : 0) % 200, y]; }
    /* Fällt von der Hand auf eine Unterlage und prellt sichtbar nach. */
    function fallen(m, x, y, dauer, boden, kraft = 1, ende) {
      const x0 = m.x, y0 = m.y, auf = 26 * L.hoehe, um = ruhig.matches ? 0 : 1 + floor(random() * 2), nr = m.flug = {}; m.ort = 'flug';
      if (!leise) klangMuenze(k, k.jetzt + max(.005, dauer - verzug()), m.typ, boden, { falsch: m.falsch, kraft });
      lauf(dauer, p => { if (m.flug === nr) stelle(m, x0 + (x - x0) * p, y0 + (y - y0) * p * p - auf * 4 * p * (1 - p), max(.18, abs(cos(PI * um * p)) * (1 - .5 * p))); }, () => {
        if (m.flug !== nr) return; stelle(m, x, y, .5); if (ende) return ende();
        if (!leise && !ruhig.matches && !GELD[m.typ].schein && boden !== 'holz') lauf(.2, p => { const h = p < .62 ? 7 * sin(p / .62 * PI) : 2.2 * sin((p - .62) / .38 * PI); if (m.flug === nr) stelle(m, x, y - h * (m.falsch ? .3 : 1), .5 - .02 * h); }, () => { if (m.flug === nr) stelle(m, x, y, .5); });
      });
    }
    function hinlegen(m, ort, dauer = .3, kraft = 1) { const [x, y] = platzAuf(ort); fallen(m, x, y, dauer, ort === 'teller' ? 'teller' : 'marmor', kraft); m.ort = ort; beschriften(m); if (ort === 'teller') pruefen(); }
    function beschriften(m) { const n = GELD[m.typ].name; m.el.setAttribute('aria-label', m.ort === 'teller' ? `${n} vom Teller zurück in die Lade` : `${n} in die Lade legen`); }
    function einlegen(m) {
      if (lade.x < .7) { ton(t => teil(k, t, 'block', .14)); sage('Die Lade ist zu. Mit „Kein Verkauf“ und der Kurbel geht sie auf.'); return false; }
      const i = FAECHER.indexOf(m.typ), { x, y, b, hub } = L.lade, zx = i < 0 ? x + b * (GELD[m.typ].schein ? .28 : .78) : x + 6 + (i + .5) * (b - 12) / 6, zy = y + lade.x * hub - hub + (i < 0 ? 15 : 55), vomKunden = m.vomKunden;
      if (document.activeElement === m.el) teile.faecher[4].focus({ preventScroll: true });
      m.vomKunden = false; m.ort = 'flug'; m.el.setAttribute('tabindex', -1); knopfZeigen();
      fallen(m, zx, zy, .27, GELD[m.typ].schein ? 'marmor' : 'holz', 1, () => { weg_(m); if (m.falsch) bleiInLade++; else fach[m.typ]++; haufen(m.typ); if (vomKunden) sage(rest() ? `Gib ${geld(rest())} heraus.` : ''); pruefen(); }); return true;
    }
    function zahlen(typ, falsch) {
      const m = neueMuenze(typ, falsch, L.zahl[0] - 90, L.zahl[1] - 120); m.vomKunden = true; hinlegen(m, 'marmor', .34, 1.1); m.vomKunden = true; knopfZeigen();
      const wort = GELD[typ].schein || typ === 'g10' ? 'ihn' : /^Eine /.test(HINLEGEN[typ]) ? 'sie' : 'es';
      sage(kunde.getippt !== kunde.preis ? `„Oben ${mz(kunde.getippt, 'steht', 'stehen')} ${geld(kunde.getippt)}!“ ${HINLEGEN[typ]} liegt da, zurück ${mz(kunde.rueck, 'gehört', 'gehören')} ${geld(kunde.rueck)}.` : `${HINLEGEN[typ]} liegt auf dem Marmor. Leg ${wort} in die Lade und gib ${geld(kunde.rueck)} heraus.`);
    }
    function knopfZeigen() { const z = zahlung(); knopf.hidden = !z; buehne.classList.toggle('zahlt', !!z); }
    function zurueckgeben() {
      const m = zahlung(); if (!m || m.ort !== 'marmor') return;
      m.flug = null; if (!m.falsch) { sage(GELD[m.typ].schein ? '„Mit dem Schein stimmt alles!“ Leg ihn in die Lade.' : '„Die ist echt, hören Sie doch!“ Leg sie in die Lade.'); if (!GELD[m.typ].schein) { stelle(m, m.x, m.y - 70, 1); hinlegen(m, 'marmor', .22, 1.15); } return; }
      m.vomKunden = false; m.ort = 'flug'; const x0 = m.x, y0 = m.y; ton(t => klangMuenze(k, t, m.typ, 'marmor', { falsch: true, kraft: .35 }));
      lauf(.4, p => stelle(m, x0 + (L.schmal ? -110 : -190) * p, y0 - 60 * sin(p * PI * .6) + 40 * p, .5 + .4 * p), () => weg_(m)); kunde.falsch = false; knopfZeigen();
      sage('„Oh. Das hat man mir wohl angedreht.“ Du hast das falsche Geldstück am Klang erkannt.'); spaeter(1.7, () => { if (schritt === 'wechseln' && !zahlung()) zahlen(kunde.gibt, false); });
    }
    const rest = () => kunde ? kunde.rueck - aufTeller() : 0;
    function pruefen() {
      if (schritt !== 'wechseln') return; const r = rest();
      if (r < 0) { sage(`Das ${mz(-r, 'ist', 'sind')} ${geld(-r)} zu viel. Tipp auf eine Münze im Teller, dann wandert sie zurück.`); return; }
      if (r > 0) { sage(aufTeller() ? `Noch ${geld(r)}.` : zahlung() ? `Leg das Geld in die Lade und gib ${geld(r)} heraus.` : `Gib ${geld(r)} heraus.`); return; }
      if (zahlung()) { sage('Das Wechselgeld stimmt. Jetzt noch das Geld vom Marmor in die Lade.'); return; }
      if ([...lose].some(m => m.ort === 'flug')) return;
      schritt = 'fertig'; spaeter(.55, () => {
        const l = [...lose].filter(m => m.ort === 'teller'); ton(t => l.slice(0, 4).forEach((m, i) => klangMuenze(k, t + i * .045, m.typ, 'holz', { kraft: .5 })));
        for (const m of l) { m.ort = 'flug'; const { x, y } = m; lauf(.3, p => { stelle(m, x + 60 * p, y - 70 * p, .5 + .4 * p); m.el.setAttribute('opacity', 1 - p * p); }, () => weg_(m)); }
        warenZeichnen(true); sage(`„Stimmt genau. Auf Wiedersehen!“ Schieb die Lade mit Schwung zu.`);
      });
    }

    /* ---------- Fächer und Haufen ---------- */
    const STREU = Array.from({ length: 9 }, (_, i) => [sin(i * 2.4 + 1) * .8, cos(i * 1.9) * .7]);
    function haufen(typ) {
      const i = FAECHER.indexOf(typ), n = min(fach[typ], 8);
      if (i < 0) { const g = typ === 's5' ? teile.scheine : teile.gold, { b, hub } = L.lade; g.innerHTML = typ === 's5' ? Array.from({ length: n }, (_, j) => `<g transform="translate(${f1(b * .28 + j * 5)} ${-hub + 17 - j}) scale(1 .5)">${muenzbild('s5')}</g>`).join('') : Array.from({ length: n }, (_, j) => `<use href="#${ID}l-g10" x="${f1(b * .72 + j % 4 * 22)}" y="${-hub + 17 - j}"/>`).join(''); return; }
      const w = (L.lade.b - 12) / 6, r = radius(typ), sx = max(1.5, w / 2 - r - 5), sy = max(1.5, 13 - r * .5);
      teile.faecher[i].querySelector('.haufen').innerHTML = Array.from({ length: n }, (_, j) => `<use href="#${ID}l-${typ}" x="${f1(STREU[j][0] * sx)}" y="${f1(STREU[j][1] * sy + 2 - j * (r > 16 ? 1.7 : .6))}"/>`).join('');
    }
    function nimm(typ, x, y) {
      if (lade.x < .7) return null; if (!fach[typ]) { sage('Dieses Fach ist leer. Nimm andere Münzen.'); return null; }
      fach[typ]--; haufen(typ); return neueMuenze(typ, false, x, y);
    }
    const fachMitte = f => { const i = FAECHER.indexOf(f), { x, y, b, hub } = L.lade; return [x + 6 + (i + .5) * (b - 12) / 6, y + (lade.x - 1) * hub + 57]; };

    /* ---------- Kundschaft ---------- */
    function warenZeichnen(leer) {
      const w = leer || !kunde ? [] : kunde.ware, orte = w.length > 1 ? BREIT.warenZwei : BREIT.waren;
      const schild = (x, y, p, m = 1) => `<g transform="translate(${x} ${y}) rotate(-2)">${form(kasten(-34 * m, -14, 68 * m, 28, 2), E[1], { licht: E[0], schatten: E[2], s: 2.500, l: 1.600 })}${text(0, 6.500, 18, preis(p), '#3a1d0f', 780, 'text-anchor="middle" class="eng"')}</g>`;
      vor = ID + 'w'; nr = 0;
      const bild = w.map(([name, p], i) => `<g transform="translate(${orte[i][0]} ${orte[i][1]})${w.length > 1 ? '' : ' scale(1.28)'}"><path d="M-28-4H34L42 3H-24z" fill="rgba(0,0,0,.22)"/>${WAREN[name]()}</g>`).join('') + w.map(([, p], i) => schild(orte[i][0] - 2, orte[i][1] + 1, p, .97)).join('');
      if (teile.waren) teile.waren.innerHTML = bild; else q('.korb').innerHTML = w.map(([name, p], i) => `<g transform="translate(${w.length > 1 ? 38 + i * 74 : 75} 92)">${WAREN[name]()}</g>`).join('') + w.map(([, p], i) => schild(w.length > 1 ? 38 + i * 74 : 75, 84, p)).join('');
      vor = ID; return w;
    }
    function kommen(nummer) {
      const n = nummer ?? naechster, v = KUNDEN[n % KUNDEN.length]; naechster = n + 1; schritt = 'tippen';
      /* Kleingeld geht sonst aus: Der Chef füllt knappe Fächer nach, das zählt zum Bestand vom Morgen. */
      for (const t of FAECHER) if (fach[t] < min(6, ANFANG[t])) { grundstock += (ANFANG[t] - fach[t]) * GELD[t].wert; fach[t] = ANFANG[t]; haufen(t); }
      const p = v.ware.reduce((s, w) => s + w[1], 0); kunde = { ...v, preis: p, rueck: GELD[v.gibt].wert - p }; if (n >= KUNDEN.length) kunde.falsch = /^m[25]/.test(v.gibt) && random() < .4;
      warenZeichnen(); ton(t => kunde.ware.forEach(([w], i) => teil(k, t + i * .24, STOFF[w], .3, { kasten: .1, raum: .16 }))); wegweisen(); knopfZeigen();
    }

    /* ---------- Bedienung ---------- */
    const punkt = e => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [p.x, p.y]; };
    /* Maus sofort, Finger beim Loslassen: So bleibt Scrollen möglich, und der Ton darf auf dem Telefon starten. */
    function druckbar(el, fn) {
      let maus = false; el.addEventListener('pointerdown', e => { if (e.button) return; maus = e.pointerType === 'mouse'; if (maus) fn(); });
      el.addEventListener('click', () => { if (!maus) fn(); maus = false; }); el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); fn(); } });
    }
    function ziehen(el, { an, zieh, los }) {
      let id = null, st;
      el.addEventListener('pointerdown', e => { if (e.button || id !== null) return; const [x, y] = punkt(e); st = { x0: x, y0: y, x, y, t: e.timeStamp, vy: 0, weg: 0 }; if (an(st, e) === false) return; id = e.pointerId; try { el.setPointerCapture(id); } catch {} });
      el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const [x, y] = punkt(e), t = e.timeStamp, dt = max(4, t - st.t) / 1000; st.vy = st.vy * .4 + (y - st.y) / dt * .6; st.dt = dt; st.t = t; st.weg = max(st.weg, Math.hypot(x - st.x0, y - st.y0)); const alt = [st.x, st.y]; st.x = x; st.y = y; zieh(st, alt); });
      const schluss = ab => e => { if (e.pointerId !== id) return; id = null; if (e.timeStamp - st.t > 110) st.vy = 0; los(st, ab); }; el.addEventListener('pointerup', schluss(false)); el.addEventListener('pointercancel', schluss(true));
    }
    const inLade = (x, y) => lade.x > .7 && x > L.lade.x - 8 && x < L.lade.x + L.lade.b + 8 && y > L.lade.y - 4 && y < L.lade.y + L.lade.hub + 18;
    const aufMarmor = (x, y) => L.schmal ? y > 200 && y < 266 && x < 160 : x > 140 && x < 560 && y > 296 && y < 380;
    const beiKundschaft = (x, y) => L.schmal ? y < 60 : x < 146 && y > 300;
    const tragen = (m, x, y) => { m.ort = 'hand'; m.flug = null; stelle(m, x, y - (L.schmal ? 26 : 6), 1, true, 1.12); };
    function ablegen(m, x, y) {
      const hoch = klemme((L.zahl[1] - y) / 90, .35, 1.15);
      if (m.vomKunden) { if (inLade(x, y) && einlegen(m)) return; if (beiKundschaft(x, y)) { m.ort = 'marmor'; zurueckgeben(); return; } m.ort = 'flug'; const px = klemme(x, L.zahl[0] - 60, L.zahl[0] + (L.schmal ? 20 : 180)); fallen(m, px, L.zahl[1], .1 + .12 * hoch, 'marmor', hoch); m.ort = 'marmor'; return; }
      if (inLade(x, y) && einlegen(m)) return;
      if (aufMarmor(x, y)) { m.ort = 'flug'; fallen(m, klemme(x, L.zahl[0] - 60, L.zahl[0] + (L.schmal ? 20 : 180)), L.zahl[1], .1 + .12 * hoch, 'marmor', hoch); m.ort = 'marmor'; beschriften(m); return; }
      hinlegen(m, 'teller', .2, hoch);
    }
    function greifbar(m) {
      ziehen(m.el, { an: () => m.ort !== 'flug', zieh: st => { if (st.weg > 5) tragen(m, st.x, st.y); }, los: (st, ab) => { if (st.weg > 5) return ab ? hinlegen(m, m.vomKunden ? 'marmor' : 'teller', .2) : ablegen(m, st.x, st.y); if (!ab) einlegen(m); } });
      m.el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (m.ort !== 'flug') einlegen(m); } else if ((e.key === 'Delete' || e.key === 'Backspace') && m.vomKunden) { e.preventDefault(); zurueckgeben(); } });
    }

    function einrichten() {
      const schmal = buehne.clientWidth <= 480; if (L && L.schmal === schmal) return;
      const liegt = [...lose].map(({ typ, falsch, ort, vomKunden }) => ({ typ, falsch, ort, vomKunden })); lose.clear();
      L = { ...(schmal ? SCHMAL : BREIT), schmal }; platz.innerHTML = maschine(L, schmal); svg = platz.firstElementChild;
      const s = x => svg.querySelector(x), alle = x => [...svg.querySelectorAll(x)];
      teile = { lade: s('.lade'), faecher: alle('.fach'), scheine: s('.scheine'), gold: s('.gold'), schatten: s('.schatten'), oben: s('.oben'), arm: s('.arm'), lose: s('.lose'), waren: s('.waren'), tasten: alle('.taste'), raeder: alle('.raeder text'), zeilen: s('.zeilen'), band: s('.band'), streifen: s('.streifen'), deckel: s('.deckel'), klappe: s('.klappe'), fahne: Object.fromEntries(['m', 'z', 'e', 'kv'].map(a => [a, s('.f-' + a)])) };
      for (const t of teile.tasten) druckbar(t, () => druecke(t.dataset.art, +t.dataset.wert));
      druckbar(teile.klappe, klappe);
      /* Kurbel: Der Finger zieht sie im Kreis um die Achse, ein Tipp dreht sie von selbst. */
      const achse = L.kurbel, winkel = st => atan2((st.x - achse.x) / 46, -(st.y - achse.y) / achse.ry) * 180 / PI, el = s('.kurbel');
      ziehen(el, {
        an: st => { kurbel.auto = false; kurbel.halten = false; kurbel.zug = true; kurbel.stockt = false; kurbel.rueck = 0; st.w = winkel(st); },
        zieh: st => { const w = winkel(st), d = ((w - st.w + 540) % 360) - 180; st.w = w; if (st.weg < 4 || kurbel.fertig) return; if (d < 0) { kurbel.rueck -= d; if (kurbel.rueck > 45) stocken('Die Sperrklinke lässt die Kurbel nur rechtsherum laufen.'); return; } const vorher = kurbel.w; if (!drehe(min(d, 1500 * st.dt), min(st.dt, .06)) && vorher > 300) kurbel.fertig = true; },
        los: (st, ab) => { kurbel.zug = false; kurbel.stockt = false; if (!ab && st.weg < 6 && !kurbel.fertig) vonSelbst(); kurbel.fertig = false; }
      });
      el.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat) { kurbel.stockt = false; vonSelbst(); } return; }
        if (![' ', 'ArrowRight', 'ArrowDown'].includes(e.key)) return; e.preventDefault(); if (e.repeat || kurbel.halten) return; kurbel.halten = true; kurbel.auto = false; kurbel.stockt = false;
        k.bild((_, d) => { if (!kurbel.halten) return false; if (!d) return; if (!drehe(330 * min(d, .1), d)) { kurbel.halten = false; return false; } });
      });
      for (const a of ['keyup', 'blur']) el.addEventListener(a, () => { kurbel.halten = false; });
      /* Lade: zuschieben, mit Schwung loslassen oder antippen */
      ziehen(s('.blende'), {
        an: () => { if (lade.zu) return; lade.zieh = true; lade.v = 0; lade.x1 = lade.x; treiben(); },
        zieh: st => { if (lade.zu || !lade.zieh) return; lade.x = klemme(lade.x1 + (st.y - st.y0) / L.lade.hub, 0, 1); lade.v = st.vy / L.lade.hub; ladeStellen(); if (lade.x <= .012) { lade.zieh = false; schliessen(max(.8, -lade.v)); } },
        los: (st, ab) => { const zog = lade.zieh; lade.zieh = false; if (!zog && !lade.zu) return; if (st.weg < 5 && !ab) return zuschieben(); if (!lade.zu) { lade.v = klemme(st.vy / L.lade.hub, -9, 6); if (!lade.v && lade.x < .25) lade.v = .01; lade.schub = lade.x < .8; treiben(); } }
      });
      s('.blende').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); zuschieben(); } });
      for (const f of teile.faecher) {
        const typ = f.dataset.t; let m = null;
        ziehen(f, { an: st => { m = null; return lade.x > .7; }, zieh: st => { if (!m && st.weg > 5) m = nimm(typ, st.x, st.y); if (m) tragen(m, st.x, st.y); }, los: (st, ab) => { if (m) return ab ? einlegen(m) : ablegen(m, st.x, st.y); if (!ab) heraus(typ); } });
        f.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); heraus(typ); } });
      }
      for (const t in fach) haufen(t);
      for (const l of liegt) { const ort = l.ort === 'marmor' ? 'marmor' : 'teller', [x, y] = platzAuf(ort), m = neueMuenze(l.typ, l.falsch, x, y); m.ort = ort; m.vomKunden = l.vomKunden; beschriften(m); }
      tastenZeichnen(); raederStellen(); streifenZeichnen(); kurbelZeichnen(); ladeStellen(); klappeStellen(klappeAuf ? 1 : 0); warenZeichnen(schritt === 'fertig'); knopfZeigen();
      for (const a in oben) { if (oben[a] !== null && a !== 'kv') teile.fahne[a].querySelector('text').textContent = oben[a]; fahneStellen(a, oben[a] === null ? 0 : 1); }
    }
    function heraus(typ) { const [x, y] = fachMitte(typ), m = nimm(typ, x, y); if (m) { ton(t => klirren(k, t, .1)); hinlegen(m, 'teller', .34); } }

    const klappeStellen = p => { const [, y] = L.klappe; teile.deckel.querySelector('text').setAttribute('opacity', p > .4 ? 0 : 1); teile.deckel.setAttribute('transform', `translate(0 ${f1(y * p * .86)}) scale(1 ${f1((1 - .86 * p) * 100) / 100})`); teile.klappe.setAttribute('aria-expanded', klappeAuf); };
    function klappe() {
      klappeAuf = !klappeAuf; const auf = klappeAuf; ton(t => teil(k, t, 'klappe', .3)); lauf(ruhig.matches ? 0 : .14, p => klappeStellen(auf ? p : 1 - p)); if (!auf) { if (schritt === 'tippen') wegweisen(); return; }
      const oft = ohneVerkauf ? ` ${ohneVerkauf === 1 ? 'Einmal' : ohneVerkauf + '-mal'} „Kein Verkauf“.` : '', d = bar() - grundstock - summe;
      if (!summe && !d) sage(`Hier liest der Chef abends die Tagessumme ab. Noch steht sie auf null.${oft}`);
      else if (schritt === 'wechseln') sage(`Registriert: ${geld(summe)}.${oft} Ob die Lade stimmt, zeigt sich nach dem Wechseln.`);
      else sage(d ? `Registriert: ${geld(summe)}, aber in der Lade ${d < 0 ? mz(-d, 'fehlt', 'fehlen') : mz(d, 'ist', 'sind')} ${geld(abs(d))}${d < 0 ? '' : ' zu viel'}.${oft}` : `Registriert: ${geld(summe)}, und genau so viel ist seit heute früh in die Lade gekommen.${oft}`);
    }

    knopf.addEventListener('click', zurueckgeben);
    const weiter = () => {
      if (kurbel.offen) { kurbel.offen = false; if (!kurbel.zug && !kurbel.halten && kurbel.w > 0) vonSelbst(); }
      if (lade.offen) { lade.offen = false; if (!lade.zieh && !lade.zu && lade.x < 1) { lade.v = lade.v || 2; treiben(); } }
    };
    for (const a of ['pointerdown', 'keydown']) buehne.addEventListener(a, weiter);
    new ResizeObserver(() => einrichten()).observe(buehne);
    einrichten(); leise = true; kommen(0); leise = false;

    /* ---------- Haus ---------- */
    function ruhe({ eingriff } = {}) {
      if (kurbel.auto && !eingriff) { kurbel.auto = false; leise = true; if (kurbel.w > 0) drehe(360, .01); leise = false; }
      if (eingriff) { kurbel.offen = kurbel.auto; lade.offen = lade.lauf && !lade.zu; }
      kurbel.auto = kurbel.halten = kurbel.stockt = false; kurbel.reib = null;
      if (lade.lauf && !lade.zieh && !eingriff) { if (lade.v < 0 && lade.x > 0) { lade.x = 0; lade.zu = true; } else if (!lade.zu) lade.x = 1; lade.v = 0; }
      if (lade.lauf) lade.v = 0; lade.lauf = false; lade.reib = null;
      leise = true; laeuft = false; for (let n = 0; vorgaenge.size && n < 20; n++) { const l = [...vorgaenge]; vorgaenge.clear(); for (const v of l) { v.schrittFn?.(1); v.ende?.(); } } leise = false;
      if (lade.zu && schritt === 'fertig') { leise = true; nachgezaehlt(); leise = false; }
      kurbelZeichnen(); ladeStellen();
    }
    async function vorfuehren() {
      /* Angefangenes abräumen: Alles Geld zurück in die Lade, Lade zu, Tasten hoch. */
      leise = true; for (const m of [...lose]) { if (!m.vomKunden) fach[m.typ]++; weg_(m); } bleiInLade = 0; for (const t in fach) haufen(t); lade.x = lade.v = 0; lade.zu = true; ladeStellen(); if (kurbel.w > 0) { kurbel.w = 0; kurbel.folge = []; kurbelZeichnen(); }
      gedrueckt.m = gedrueckt.z = gedrueckt.e = gedrueckt.kv = 0; tastenZeichnen(); leise = false;
      kommen(0); await k.warte(1); druecke('z', 80); await k.warte(.5); druecke('e', 5); await k.warte(.7); vonSelbst();
      await k.warte(DREH + 1.75); einlegen(zahlung()); await k.warte(1); heraus('p10'); await k.warte(.6); heraus('p5');
      await k.warte(2); zuschieben(); await k.warte(1.5);
    }
    return { vorfuehren, ruhe };
  }

  Museum.exponat({
    id: 'registrierkasse', name: 'Registrierkasse', zeit: 'In deutschen Läden von etwa 1900 bis in die 1970er',
    bedienung: 'Du bedienst einen Laden im Dezember 1913: Drück den Betrag auf den Tasten, dreh die Kurbel im Kreis und gib das Wechselgeld aus den Fächern heraus. Schieb die Lade dann mit Schwung zu, sonst springt sie wieder auf.',
    schild: {
      was: 'Der Wirt James Ritty aus Ohio ließ sich 1879 eine Kasse patentieren, weil seine Angestellten Geld einsteckten. Darum zeigen die Fähnchen jeden Betrag dem ganzen Laden, und die Glocke meldet dem Chef, dass jemand an der Lade ist. In einem Textilgeschäft im Sauerland tat so eine Kasse von etwa 1900 bis 1978 Dienst.',
      ende: 'Elektronische Kassen verdrängten die Mechanik in den 1970ern. Im April 1976 meldeten die Anker-Werke in Bielefeld Konkurs an, die seit 1900 Registrierkassen bauten. Zwei Monate später ließ die Konkurrenz in Augsburg die Maschinen versteigern, auf denen sie mechanische Kassen gebaut hatte.',
      klang: 'Die Kurbel stößt eine ganze Kette an: Alte Fähnchen fallen, neue springen hoch, Zählräder rücken weiter, ein Hammer druckt, ein zweiter schlägt die Glocke. Dann löst sich eine Klinke, und eine Feder wirft die Lade heraus, bis das Holz anschlägt und die Münzen klirren. Jede Münze klingt nach Größe, Gewicht und Metall, unter den silbernen das Fünfmarkstück am tiefsten. Auf der Marmorplatte ließen Kaufleute sie springen, denn falsches Geld verriet sich am Klang.'
    },
    quellen: [
      { titel: 'Museum der Stadt Lennestadt: Registrierkasse aus einem Textilgeschäft, um 1900 bis 1978, mit Marmorplatte für die Klangprobe', url: 'https://westfalen.museum-digital.de/object/4720' },
      { titel: 'Stadtmuseum Hagen: Registrierkasse der Bäckerei Falkenroth, Kurbel, Klingelzeichen und Zweck der Glocke', url: 'https://westfalen.museum-digital.de/object/5762' },
      { titel: 'SPARK Museum: To Catch a Thief, über Rittys Kasse und die Glocke', url: 'https://www.sparkmuseum.org/?p=8367' },
      { titel: 'Library of Congress: Necessity is the Mother of Invention, Rittys Patent von 1879', url: 'https://blogs.loc.gov/inside_adams/2010/11/necessity-is-the-mother-of-invention/' },
      { titel: 'Berliner Hochschule für Technik: Kasse Modell 313 mit No-Sale-Taste, eigenem Zähler dafür und Fünferstufen', url: 'https://public.bht-berlin.de/hamann/national/index.html' },
      { titel: 'US-Patent 773058 (1904): Kurbel, Fähnchen, Druckwerk und No-Sale-Zähler', url: 'https://patents.google.com/patent/US773058A/en' },
      { titel: 'US-Patent 735066 (1903): Eine Feder drückt die Lade auf, sobald die Klinke löst', url: 'https://patents.google.com/patent/US735066A/en' },
      { titel: 'Heinz Nixdorf MuseumsForum: Registrierkassen, Anker und der Konkurs von 1976', url: 'https://www.hnf.de/en/permanent-exhibition/exhibition-areas/the-mechanization-of-information-technology/cash-registers-posting-calculating-deposits.html' },
      { titel: 'Computerwoche, 25. Juni 1976: Exitus in Bielefeld', url: 'https://www.computerwoche.de/article/2852124/exitus-in-bielefeld.html' },
      { titel: 'Computerwoche, 2. Juli 1976: Maschinen für mechanische Kassen versteigert', url: 'https://www.computerwoche.de/article/2852253/ncr-maschinen-versteigert.html' },
      { titel: 'Computerwoche, 23. Mai 1975: Die Elektronik verdrängt die Mechanik', url: 'https://www.computerwoche.de/article/2866683/ncr-reduziert-personal.html' },
      { titel: 'Badische Landesbibliothek: Kleinhandelspreise im Dezember 1913, hier die Spalte Karlsruhe', url: 'https://digital.blb-karlsruhe.de/download/pdf/1381052.pdf' },
      { titel: 'Wikipedia: Silbermünzen des Kaiserreichs, Gewicht und Durchmesser', url: 'https://en.wikipedia.org/wiki/List_of_silver_coins_of_the_German_Empire' },
      { titel: 'Chandra: Can One Hear the Fate of a Coin?, gemessene Eigentöne einer Münze', url: 'https://cs.stanford.edu/%7Ekach/can-one-hear-the-fate-of-a-coin.pdf' },
      { titel: 'Siwek u. a.: Acoustic Signature Analysis, gemessene Eigentöne einer Silbermünze', url: 'https://arxiv.org/pdf/2604.27803' }
    ],
    mini: MINI, probe, aufbau
  });
})();
