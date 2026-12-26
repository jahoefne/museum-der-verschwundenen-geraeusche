/* Drehorgel: 20 Tonstufen, 31 Pfeifen. Ein Modell aus Kurbel, Schöpfbälgen, Magazinbalg und Lochband treibt Bild und Klang zugleich. */
(() => {
  'use strict';
  const { sin, cos, exp, PI, min, max, abs, round, floor, ceil, random, atan2, hypot, pow } = Math, TAU = PI * 2;
  const leicht = (a, s = .1) => a * (1 + (random() * 2 - 1) * s), klemme = (x, a, b) => max(a, min(b, x)), mische = (a, b, x) => a + (b - a) * x, mod = (x, n) => ((x % n) + n) % n;
  const ruhig = matchMedia('(prefers-reduced-motion:reduce)');

  /* ---------- Tonvorrat: die verbreitete 20er-Skala von f bis d''' ---------- */
  const MIDI = [53, 58, 60, 62, 63, 64, 65, 67, 69, 70, 72, 74, 75, 76, 77, 79, 81, 82, 84, 86], ZEILEN = 20, ERSTE_MESSING = 9;
  const NAME = ['f', 'b', 'c′', 'd′', 'es′', 'e′', 'f′', 'g′', 'a′', 'b′', 'c″', 'd″', 'es″', 'e″', 'f″', 'g″', 'a″', 'b″', 'c‴', 'd‴'];
  /* Temperierung für 20er-Orgeln nach Höffle, Abweichung in Cent */
  const CENT = { 0: 6, 2: 2, 3: 4, 4: 0, 5: 6, 7: 4, 9: 0, 10: 6 }, hz = m => 440 * pow(2, (m - 69 + CENT[m % 12] / 100) / 12);
  /* Jede Pfeife ist ein wenig anders: feste Streuung in Cent und eigener Druck, bei dem sie verstummt. */
  const EIGEN = [1.4, -1.8, .6, -2.2, 1.9, -.7, 2.3, -1.2, .3, -1.6, 1.1, -2, 1.7, -.4, .9, -1.5, 2.1, -.9, 1.3, -1.1], KRIT = MIDI.map((m, i) => .15 + .13 * mod(i * .618, 1));

  /* ---------- Bänder: Maße in Millimetern, 63 mm je Kurbelumdrehung ---------- */
  const VORSCHUB = 63, LOCH = 3, FEIN = 10;
  const rastern = b => { const n = ceil(b.L * FEIN), r = b.raster = new Uint8Array(n * ZEILEN); b.n = n; for (const x of b.noten) { const a = round(x.s * FEIN), e = round((x.s + x.l + .8) * FEIN); for (let i = a; i < e; i++) r[x.r * n + mod(i, n)] = 1; } return b; };
  function weise(id, name, q, viertel, vorlauf, info, fuellen) {
    const b = { id, name, info, L: q * viertel, zelle: q / 2, noten: [], flicken: [], anfang: q * viertel - vorlauf };
    const n = (m, s, d, luecke = 2.2) => b.noten.push({ r: MIDI.indexOf(m), s: mod(s * q, b.L), l: max(LOCH, d * q - luecke) });
    /* Melodie als Folge [Ton, Dauer in Vierteln]; gleiche Töne hintereinander brauchen 4 mm Papier dazwischen. */
    const folge = (s, liste, um = 0) => { liste.forEach(([m, d], i) => { if (m) n(m + um, s, d, liste[i + 1] && liste[i + 1][0] === m ? 4.2 : 2.2); s += d; }); return s; };
    fuellen({ n, folge, akkord: (ms, s, d) => ms.forEach(m => n(m, s, d, 4.2)) });
    return rastern(b);
  }
  const F = [65, 69, 72], C7 = [64, 67, 70], B = [62, 65, 70], ES = [63, 67, 70], F7 = [63, 65, 69];
  const WEISEN = {
    /* Volksweise, F-Dur, Walzer. Ab Takt 5 zweistimmig. */
    augustin: () => weise('augustin', 'O du lieber Augustin', 25, 48, 8, '„O du lieber Augustin“. Beim Walzer zögerte man in Wien gern mit der Kurbel.', ({ folge, n, akkord }) => {
      const a = [[84, 1.5], [86, .5], [84, .5], [82, .5], [81, 1], [77, 1], [77, 1], [79, 1], [72, 1], [72, 1], [81, 1], [77, 1], [77, 1]], schluss = [[84, 1.5], [86, .5], [84, .5], [82, .5], [81, 1], [77, 1], [77, 1], [79, 1], [72, 1], [72, 1]];
      const unter = [[81, 1.5], [82, .5], [81, .5], [79, .5], [77, 1], [74, 1], [72, 1], [76, 1], [70, 1], [70, 1]];
      folge(0, a); folge(12, schluss); folge(12, unter); folge(21, [[77, 1], [72, .5], [74, .5], [76, .5], [77, .5]]);
      folge(24, [[79, 1], [72, 1], [72, 1], [81, 1], [77, 1], [77, 1], [79, 1], [72, 1], [72, 1], [81, 1], [77, 1], [77, 1]]); folge(24, [[76, 1], [0, 2], [77, 1], [72, 1], [72, 1], [76, 1], [0, 2], [77, 1], [72, 1], [72, 1]]);
      folge(36, schluss); folge(36, unter); folge(45, [[77, 1], [81, .5], [79, .5], [77, .6]]);
      [F, F, C7, F, F, F, C7, F, C7, F, C7, F, F, F, C7, F].forEach((h, i) => { const t = i * 3; n(h === F ? (i % 2 ? 60 : 53) : 60, t, .9); akkord(h === F ? [65, 69] : [64, 67, 70], t + 1, .55); if (i !== 15) akkord(h === F ? [65, 69] : [64, 67, 70], t + 2, .5); });
      n(53, 45, .9);
    }),
    /* Carl Maria von Weber, Der Freischütz, Nr. 14; nach der volkstümlichen Fassung, F-Dur */
    jungfernkranz: () => weise('jungfernkranz', 'Der Jungfernkranz', 38, 32, 20.2, 'Webers „Jungfernkranz“: 1822 hörte Heinrich Heine ihn in Berlin auf Schritt und Tritt.', ({ folge, n, akkord }) => {
      const s = .25, kopf = [[60, s], [59, s], [60, s], [62, s], [64, .5], [55, .5]], kopf2 = [[60, s], [59, s], [60, s], [62, s], [64, .5], [0, s], [64, s]], lauf = [[62, .75], [64, s], [62, s], [60, s], [59, s], [57, s]];
      const um = 17, l = [...kopf, ...kopf2, ...lauf, [55, s], [53, s], [52, 1], [55, .5], ...kopf, ...kopf2, ...lauf, [55, .5], [59, s], [57, s], [55, 1],
        [60, 1], [64, 1], [67, 1], [64, 1], [62, s], [60, s], [59, s], [60, s], [62, .5], [64, .5], [60, 2], [62, s], [55, s], [55, .5], [62, s], [55, s], [55, .5], [60, s], [62, s], [64, 1.5], [67, .5], [65, s], [64, s], [62, s], [60, s], [59, s], [57, s], [55, s], [53, s], [52, 1], [55, .5]];
      folge(0, l.map(([m, d]) => [m && m + um, d]));
      folge(16, [[72, 1], [77, 1], [81, 1], [77, 1], [70, .5], [74, .5], [76, .5], [79, .5], [72, .5], [69, .5], [72, .9]]);
      [F, F, C7, F, F, F, C7, C7, F, F, C7, F, C7, F, C7, F].forEach((h, i) => { for (const v of [0, 1]) { const t = i * 2 + v; n(h === F ? (v ? 60 : 53) : 60, t, .5, 3); akkord(h === F ? [65, 69] : v ? [64, 70] : [64, 67], t + .5, .4); } });
    }),
    /* Schwäbische Volksweise, 1827 von Friedrich Silcher aufgeschrieben, B-Dur */
    mussidenn: () => weise('mussidenn', 'Muss i denn', 43, 28, 22.2, '„Muss i denn“, eine Weise aus Württemberg, 1827 von Friedrich Silcher gesetzt.', ({ folge, n, akkord }) => {
      const s = .25, A = 70, H = 72, Cis = 74, D = 75, E = 77, Fis = 79, Gis = 81, a = 82;
      const m = [[A, s], [H, s], [Cis, .5], [Cis, s], [E, s], [D, .5], [D, s], [Fis, s], [E, .5], [E, s], [D, s], [Cis, 1], [E, .5], [E, s], [D, s], [Cis, .5], [Cis, s], [E, s], [D, .5], [D, .5], [H, .5], [E, .5], [Cis, 1], [0, .5],
        [A, s], [Cis, s], [H, .75], [Cis, s], [D, .5], [H, .5], [Cis, .75], [D, s], [E, .5], [E, s], [E, s], [Fis, .5], [Fis, .5], [a, .5], [Gis, s], [Fis, s], [E, 1], [0, .5], [A, s], [Cis, s], [E, .5], [E, s], [Fis, s], [E, .5], [E, s], [a, s], [E, .5], [E, s], [D, s], [Cis, 1],
        [E, .5], [E, s], [D, s], [Cis, .5], [Cis, s], [E, s], [D, .5], [D, .5], [H, .5], [E, .5], [Cis, 1]];
      folge(-.5, m);
      folge(2, [[Cis, .5], [Cis, s], [H, s], [A, 1], [Cis, .5], [Cis, s], [H, s], [A, 1]]); folge(12, [[D, .5], [D, .5], [Fis, .5], [E, s], [D, s], [Cis, 1]]); folge(18, [[Cis, .5], [Cis, s], [H, s], [A, 1], [Cis, .5], [Cis, s], [H, s], [A, 1]]);
      [[B, ES], [B, B], [B, B], [F7, F7], [B, B], [F7, F7], [B, B], [ES, F7], [B, B], [B, B], [B, B], [B, B], [F7, F7], [B, B]].forEach((p, i) => p.forEach((h, v) => { const t = i * 2 + v; n(h === F7 ? 53 : v && h === B ? 53 : 58, t, .5, 3); akkord(h === B ? [62, 65] : h === ES ? [63, 67] : [63, 69], t + .5, .4); }));
    }),
    eigen: () => rastern({ id: 'eigen', name: 'Dein Band', info: 'Ein leeres Band. Tippe Löcher hinein, zieh sie nach rechts länger, dann kurbel.', L: 504, zelle: 15.75, noten: [], flicken: [], anfang: 0, liniert: true }),
    probe: () => rastern({ id: 'probe', name: 'Dein Band', info: 'Das Band aus der Vorführung. Deins wartet noch: Tippe auf „leeres Band“.', L: 504, zelle: 15.75, noten: [], flicken: [], anfang: 0, liniert: true })
  };

  /* ---------- Pfeifen: jede wird einmal gerechnet, mit Ansprache und einer nahtlosen Schleife ---------- */
  const SR = 44100, lager = {};
  function pfeifenton(r, messing) {
    const key = r + (messing ? 'm' : 'h'); if (lager[key]) return lager[key];
    /* Messing steht etwas höher als Holz: daraus entsteht die Schwebung */
    const soll = hz(MIDI[r]) * pow(2, (messing ? 5 - EIGEN[19 - r] * .7 : EIGEN[r]) / 1200), M = round(soll * .9), N = round(M * SR / soll), f = M * SR / N, A = round(.17 * SR), d = new Float32Array(A + N), w = TAU * f / SR, hoch = r / 19;
    /* Gedackt: fast nur ungerade Teiltöne. Offen: alle. */
    const teil = messing ? [1, .46, .25, .12, .06, .028, .012].map((a, i) => a * pow(mische(1.05, .72, hoch), i)) : [1, .03, .3, .012, .085, .005, .026].map((a, i) => a * pow(mische(1.12, .74, hoch), i));
    const tau = .005 + 3.4 / f, tc = .006 + 1.8 / f;
    teil.forEach((a, i) => { const h = i + 1, ph = i * 1.9 + r, ww = w * h, t1 = tau * (i ? .75 : 1) * SR; if (f * h > 9000) return; for (let n = 0; n < A + N; n++) { const x = n / t1, e = x > 9 ? 1 : 1 - exp(-pow(x, 1.5)); d[n] += a * e * sin(ww * n + ph); } });
    /* Spucken: kurz klingt ein Oberton vor, beim Gedackten der dritte, beim offenen Rohr der zweite und vierte */
    for (const [h, a] of messing ? [[2.02, .34], [4.05, .1]] : [[3.03, .4], [5.08, .1]]) if (f * h < 6000) for (let n = 0; n < A; n++) { const x = n / SR / tc; d[n] += a * x * exp(1 - x) * (x > 8 ? 0 : 1) * sin(w * h * n); }
    /* Wind: Rauschen, das die Pfeife selbst färbt. Im Kreis gefiltert, damit die Schleife nicht knackt. */
    const roh = new Float32Array(N); for (let i = 0; i < N; i++) roh[i] = random() * 2 - 1;
    const band = (fr, q, p, puff) => { const c = cos(TAU * fr / SR), al = sin(TAU * fr / SR) / (2 * q), a0 = 1 + al; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; const aus = new Float32Array(N); for (let u = 0; u < 2; u++) for (let i = 0; i < N; i++) { const y = (al * roh[i] - al * x2 + 2 * c * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = roh[i]; y2 = y1; y1 = y; aus[i] = y; }
      for (let n = 0; n < A + N; n++) { const x = n / SR / tc; d[n] += aus[mod(n - A, N)] * (p * min(1, x * .5) + puff * x * exp(1 - x) * (x > 9 ? 0 : 1)); } };
    band(f, 7, .14, .3); band(min(3600, f * 3.1), 1.1, .022, .34);
    return (lager[key] = { d, von: A / SR, bis: (A + N) / SR, f });
  }
  /* Vorab rechnen, in kleinen Portionen */
  const vorrat = () => { const l = [...MIDI.map((m, i) => [i, 0]), ...MIDI.map((m, i) => [i, 1]).slice(ERSTE_MESSING)]; const w = () => { const t = performance.now(); while (l.length && performance.now() - t < 7) pfeifenton(...l.shift()); if (l.length) setTimeout(w, 20); }; w(); };
  const PEGEL_H = MIDI.map((m, i) => i < 2 ? .3 : i < 10 ? .115 : mische(.2, .15, (i - 10) / 9)), PEGEL_M = MIDI.map((m, i) => mische(.15, .1, (i - 9) / 10));

  /* ---------- Das Werk ---------- */
  function Werk(k) {
    let kn = null, puffer = new Map();
    const w = { phi: 0, pos: 0, V: 0, P: 0, messing: true, band: null, offen: new Uint8Array(ZEILEN), spricht: new Uint8Array(ZEILEN), leck: .36, knoten: () => kn };
    const buf = (r, m) => { const key = r + 'x' + m, p = pfeifenton(r, m); if (!puffer.has(key)) { const b = k.ctx.createBuffer(1, p.d.length, SR); b.copyToChannel(p.d, 0); puffer.set(key, b); } return [puffer.get(key), p]; };
    function bauen(t) {
      const c = k.ctx, bus = k.aus, g = v => { const x = c.createGain(); x.gain.value = v; return x; }, fi = (typ, f, q = .7, gain = 0) => { const x = c.createBiquadFilter(); x.type = typ; x.frequency.value = f; x.Q.value = q; x.gain.value = gain; return x; };
      kn = { bus, c, tont: Array(ZEILEN).fill(null) };
      const summe = g(.47), hell = kn.hell = fi('lowpass', 1500, .5), kasten = fi('peaking', 420, .8, 2.5); kn.ein = g(1); kn.laut = g(0); kn.direkt = g(.75);
      kn.ein.connect(hell).connect(kasten).connect(kn.laut).connect(summe); kn.direkt.connect(summe); kn.summe = summe;
      summe.connect(bus); summe.connect(k.hall('zimmer', .1));
      /* Hinterhof: zwei Hauswände werfen den Klang zurück */
      for (const [z, p] of [[.053, .13], [.081, .09]]) { const v = c.createDelay(.2), tp = fi('lowpass', 1900), a = g(p); v.delayTime.value = z; summe.connect(v).connect(tp).connect(a).connect(bus); }
      const q = kn.hoehe = k.merke(c.createConstantSource()); q.offset.value = 0; q.start(t);
      /* Blasebalg, Papier und Überdruckventil */
      const rausch = (art, typ, f, qq) => { const r = k.rauschen(art), b = fi(typ, f, qq), a = g(0); r.connect(b).connect(a).connect(bus); r.start(t, random() * 3); return a; };
      kn.balg = rausch('rosa', 'bandpass', 430, .8); kn.papier = rausch('weiss', 'bandpass', 3400, .7); kn.ueber = rausch('rosa', 'bandpass', 1500, 1.1); kn.zug = rausch('rosa', 'bandpass', 900, .6);
    }
    const da = t => { if (!kn || kn.bus !== k.aus) { if (kn && kn.c !== k.ctx) puffer = new Map(); w.spricht.fill(0); bauen(t); } return kn; };
    function an(r, t, p, ziel, pegel = 1) {
      const c = k.ctx, liste = [];
      for (const m of w.messing && r >= ERSTE_MESSING ? [0, 1] : [0]) {
        const [b, x] = buf(r, m), q = k.merke(c.createBufferSource()), g = c.createGain(); q.buffer = b; q.loop = true; q.loopStart = x.von; q.loopEnd = x.bis;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime((m ? PEGEL_M : PEGEL_H)[r] * pegel * leicht(1, .06), t + .004 + .02 * (1 - min(1, p)));
        kn.hoehe.connect(q.playbackRate); q.connect(g).connect(ziel); q.start(t); liste.push({ q, g, f: x.f });
      }
      return liste;
    }
    const aus = (l, t) => l.forEach(({ q, g, f }) => { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .009 + 1.6 / f); q.stop(t + .12 + 16 / f); });
    /* Membranventil: ein kleiner lederner Klaps */
    const klapp = (t, p, zu) => { k.stoss({ t, dauer: zu ? .009 : .006, freq: leicht(zu ? 820 : 1350, .15), q: 1.3, art: 'rosa', pegel: leicht(.05, .3) * p, ziel: kn.summe }); };
    w.ton = (r, t, dauer) => { da(t); const alt = w.messing; w.messing = false; const l = an(r, t, 1, kn.direkt, .6); w.messing = alt; aus(l, t + dauer); };
    let letzt = 0;
    /* Ein kurzer Zeitschritt: Kurbel dreht um dphi, alles Hörbare liegt bei t */
    w.schritt = (t, dphi, dt) => {
      da(t); const b = w.band, vorher = w.phi; w.phi += dphi; w.pos = mod(w.pos + dphi * VORSCHUB, b.L);
      const th = w.phi * TAU, tempo = abs(dphi) / dt, hub = (abs(sin(th)) + abs(cos(th))) / 1.273; let stimmen = 0, verbrauch = w.leck * (.25 + .75 * w.P);
      const i0 = floor(w.pos * FEIN) % b.n;
      for (let r = 0; r < ZEILEN; r++) {
        const o = b.raster[r * b.n + i0];
        if (o !== w.offen[r]) { w.offen[r] = o; if (tempo > .02 || o) klapp(t, .5 + min(.7, tempo * .4), !o); }
        const s = o && w.P > KRIT[r] + (w.spricht[r] ? 0 : .07) ? 1 : 0;
        if (s !== w.spricht[r]) { w.spricht[r] = s; if (s) kn.tont[r] = an(r, t + .004, w.P, kn.ein); else if (kn.tont[r]) { aus(kn.tont[r], t + .004); kn.tont[r] = null; } }
        if (w.spricht[r]) stimmen += w.messing && r >= ERSTE_MESSING ? 2 : 1;
        if (o) verbrauch += (r < 2 ? .5 : r < 10 ? .18 : .12 + (w.messing ? .12 : 0)) * w.P;
      }
      /* Balg: zwei Doppelschöpfer, um eine Vierteldrehung versetzt, also vier Stöße je Umdrehung */
      const zu = abs(dphi) * 2.3 * hub, ab = verbrauch * dt; w.V += zu - ab; const ueber = max(0, w.V - 1); w.V = klemme(w.V, 0, 1);
      const ziel = w.V > .42 ? .93 + .07 * w.V + min(.09, max(0, tempo - .9) * .07) : .96 * pow(w.V / .42, .8); w.P += (ziel + .035 * (hub - 1) * min(1, tempo * 2) - w.P) * (1 - exp(-dt / .03)); w.P = max(0, w.P);
      if (floor(w.phi * 4) !== floor(vorher * 4) && tempo > .08) { const p = min(1, tempo); k.koerper({ t, pegel: .062 * p, streuung: .12, ziel: kn.bus, moden: [[118, .9, .07], [236, .5, .05], [530, .25, .03]] }); k.stoss({ t: t + .004, dauer: .035, freq: leicht(620), bis: 300, q: .8, art: 'rosa', pegel: .06 * p, ziel: kn.bus }); if (mod(floor(w.phi * 4), 4) === 2) k.stoss({ t: t + .05, an: .02, dauer: .05, freq: leicht(1750, .08), bis: 2100, q: 14, pegel: .035 * p, ziel: kn.bus }); }
      if (t - letzt > .007 || t < letzt) {
        letzt = t; const p = w.P, ce = p > .86 ? 14 * (p - 1) : -2 - 92 * pow((.86 - p) / .7, 1.4), ta = .012;
        kn.hoehe.offset.setTargetAtTime(pow(2, max(-115, ce) / 1200) - 1, t, ta); kn.laut.gain.setTargetAtTime(pow(min(1.1, p), 1.15) * (stimmen > 4 ? pow(4 / stimmen, .4) : 1), t, ta); kn.hell.frequency.setTargetAtTime(700 + 6200 * p * p, t, ta);
        kn.balg.gain.setTargetAtTime(.075 * min(1.6, tempo) * pow(hub, 3), t, .02); kn.papier.gain.setTargetAtTime(.011 * min(2.2, tempo), t, .02); kn.ueber.gain.setTargetAtTime(ueber > 0 ? min(.06, .03 * tempo) : 0, t, .03); kn.zug.gain.setTargetAtTime(p > .05 && p < .75 ? .035 * (1 - abs(p - .4) / .35) : 0, t, .04);
      }
    };
    w.neu = luft => { kn = null; w.spricht.fill(0); w.offen.fill(0); if (!luft) w.V = w.P = 0; };
    w.bereit = t => da(t);
    return w;
  }

  /* ---------- Einzelgeräusche ---------- */
  const holz = (k, t, p, f = 1) => k.koerper({ t, pegel: p, streuung: .05, moden: [[172 * f, .8, .06], [388 * f, .5, .045], [910 * f, .25, .025]] });
  function hieb(k, t, p = 1) {                                       // Hammer auf Locheisen, Brett darunter
    k.stoss({ t, dauer: .004, freq: leicht(2900), q: .9, pegel: .34 * p }); holz(k, t, .4 * p, 1.1); k.koerper({ t, pegel: .06 * p, streuung: .03, moden: [[2650, .7, .07], [4120, .3, .04]] });
    k.stoss({ t: t + .003, dauer: .02, freq: 1700, q: .8, art: 'rosa', pegel: .12 * p });
  }
  const rascheln = (k, t, dauer, p = 1) => { for (let i = 0; i < 5; i++) k.stoss({ t: t + dauer * i / 6 + random() * .03, an: .02, dauer: leicht(dauer / 5, .4), freq: leicht(2300, .4), q: .8, pegel: leicht(.055, .4) * p }); };
  function einlegen(k, t) { rascheln(k, t, .34, 1.1); holz(k, t + .05, .16, 1.3); k.stoss({ t: t + .4, dauer: .006, freq: 1600, q: 1, pegel: .2 }); holz(k, t + .4, .3, .9); }
  function register(k, t, raus) { k.stoss({ t, an: .03, dauer: .03, freq: raus ? 700 : 900, q: 1.4, art: 'rosa', pegel: .1 }); k.stoss({ t: t + .06, dauer: .005, freq: 1500, q: 1, pegel: .2 }); holz(k, t + .06, .34, raus ? 1.15 : .95); }
  const muenze = (k, t, p, metall) => { k.koerper({ t, pegel: .22 * p, streuung: .06, moden: [[96, .9, .06], [190, .5, .05]] }); k.stoss({ t, dauer: .02, freq: 500, q: .8, art: 'rosa', pegel: .16 * p }); if (metall) for (const [x, a] of [[.006, 1], [.055, .5], [.09, .25]]) k.koerper({ t: t + x, pegel: .11 * a * p, streuung: .02, moden: [[2480, .6, .16], [3910, .5, .11], [4860, .16, .08]] }); };

  function probe(k, t) {
    const w = Werk(k), T = 2.85; w.band = WEISEN.augustin(); w.pos = w.band.anfang; w.V = .35; w.P = .9; let v = 0; const h = .002;
    for (let s = 0; s < T; s += h) { v += ((s < 1.98 ? 1.02 : 0) - v) * (1 - exp(-h / (s < 1.98 ? .06 : .1))); if (s > 1.98) { w.leck = .8; w.V = min(w.V, .5); } w.schritt(t + s, v * h, h); }
    const kn = w.bereit(t + T); for (const a of ['balg', 'papier', 'ueber', 'zug']) kn[a].gain.setTargetAtTime(0, t + T + .004, .02);
    return T + .1;
  }

  /* ---------- Zeichnung ---------- */
  const P = { petrol: ['#1f6d6d', '#144f51', '#4c9c96'], tief: ['#12393c', '#0b2628', '#1e5456'], creme: ['#f8ead0', '#dfc79a', '#fffaf0'], gold: ['#ebb441', '#b97f22', '#ffe49a'], holz: ['#dda562', '#b17a3f', '#f4cf98'], braun: ['#7d4b2d', '#58331e', '#a87048'], gelb: ['#f4c04a', '#c98f24', '#ffe28f'], leder: ['#c98b5a', '#995f38', '#e6b487'], eisen: ['#4a4f55', '#2f3338', '#8b939b'], papier: ['#fbf3dd', '#e2d3ac', '#fffdf4'], rosa: ['#f6c3b8', '#dd8f86', '#ffe9e0'] };
  let nr = 0;
  const re = (x, y, w, h, f, r = 0, z = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}"${r ? ` rx="${r}"` : ''} fill="${f}"${z ? ' ' + z : ''}/>`, pf = (d, f, z = '') => `<path d="${d}" fill="${f}"${z ? ' ' + z : ''}/>`, kr = (x, y, r, f, z = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"${z ? ' ' + z : ''}/>`;
  /* Grundton, darauf beschnitten Schatten rechts/unten und Lichtkante oben/links; form ist Rechteck oder Pfad */
  function koerper(form, [x, y, w, h], [g, s, l], { rechts = 5, unten = 5, licht = 2.4, pre = 'drehorgel-' } = {}) {
    const id = pre + 'k' + (++nr);
    return `<defs><clipPath id="${id}">${form}</clipPath></defs><g clip-path="url(#${id})">${re(x, y, w, h, g)}${pf(`M${x + w} ${y}V${y + h}H${x}l${unten} ${-unten}H${x + w - rechts}V${y + rechts}z`, s)}${pf(`M${x} ${y + h}V${y}H${x + w}l${-licht} ${licht}H${x + licht}V${y + h - licht}z`, l)}</g>`;
  }
  const kasten = (x, y, w, h, r, f, o) => koerper(re(x, y, w, h, '#000', r), [x, y, w, h], f, o);
  const blume = (x, y, s, f = P.rosa, d = 0) => `<g transform="translate(${x} ${y}) scale(${s}) rotate(${d})">${[0, 72, 144, 216, 288].map(a => `<ellipse cy="-5.600" rx="4.700" ry="5.400" transform="rotate(${a})" fill="${a > 60 && a < 230 ? f[1] : f[0]}"/>`).join('')}${kr(0, 0, 6, f[0])}${kr(.8, .8, 3.600, f[1])}${kr(0, 0, 3, P.gold[0])}</g>`;
  const blatt = (x, y, s, d, f = ['#8dbb6c', '#64934a']) => `<g transform="translate(${x} ${y}) rotate(${d}) scale(${s})">${pf('M0 0C4-7 13-7 18 0 13 6 4 6 0 0z', f[0])}${pf('M0 0C6-1 13-1 18 0 13 6 4 6 0 0z', f[1])}</g>`;
  const strauss = (x, y, s, sp = 1) => `<g transform="translate(${x} ${y}) scale(${s * sp} ${s})">${blatt(6, 2, 1.15, 14)}${blatt(18, 7, 1, -12)}${blatt(4, -4, 1, -34)}${blatt(-6, 2, 1.1, 168)}${blatt(-4, -5, .9, 214)}${blume(0, 0, 1.05)}${blume(17, -3, .72, [P.creme[0], P.creme[1]], 30)}${blume(-15, -4, .66, [P.creme[0], P.creme[1]], 10)}</g>`;

  /* Pfeifen im wahren Verhältnis: gedackt eine Viertelwelle lang, offen eine halbe */
  function holzpfeife(r, x, fuss, w, je, s) {
    const h = max(15 * s, 343 / hz(MIDI[r]) / 4 * je), F = 7 * s, u = fuss - F, o = u - h, m = u - 7 * s, [g, d, l] = P.holz;
    return `<g class="pfeife holz-${r}">${re(x + w * .3, u, w * .4, F, d)}${re(x + 1, o - 3.5 * s, w - 2, 4 * s, '#7c4f28')}${re(x + w / 2 - 1.4 * s, o - 8 * s, 2.8 * s, 5 * s, '#9a6a3a', 1)}${re(x, o, w, h, g)}${re(x + w * .72, o, w * .28, h, d)}${re(x, o, 1.5, h, l)}${re(x, o, w, 1.4, l)}${re(x, m, w, 7 * s, '#a36a34')}${pf(`M${x + 1.2} ${m - 12 * s}H${x + w - 1.2}L${x + w - 2.2} ${m - 2.4 * s}H${x + 2.2}z`, '#f7dcae')}${re(x + 1.6, m - 2.6 * s, w - 3.2, 2.8 * s, '#33200f')}<rect class="glanz" x="${x}" y="${o}" width="${w}" height="${h}" fill="#fff8df" opacity="0"/></g>`;
  }
  function messingpfeife(r, x, fuss, w, je, s) {
    const h = 343 / hz(MIDI[r]) / 2 * je, F = 17 * s, u = fuss - F, o = u - h, m = u - 1.5 * s, [g, d, l] = P.gold;
    return `<g class="pfeife messing-${r}">${pf(`M${x} ${u}H${x + w}L${x + w * .66} ${fuss}H${x + w * .34}z`, g)}${pf(`M${x + w * .62} ${u}H${x + w}L${x + w * .66} ${fuss}H${x + w * .54}z`, d)}${re(x, o, w, h, g)}${re(x + w * .68, o, w * .32, h, d)}${re(x + w * .16, o, w * .13, h, l)}<ellipse cx="${x + w / 2}" cy="${o}" rx="${w / 2}" ry="${2.3 * s}" fill="${l}"/><ellipse cx="${x + w / 2}" cy="${o + .3}" rx="${w / 2 - 1.3}" ry="${1.4 * s}" fill="#6f4a10"/>${pf(`M${x + w * .14} ${m}V${m - 8 * s}Q${x + w / 2} ${m - 17 * s} ${x + w * .86} ${m - 8 * s}V${m}z`, '#cc9230')}${re(x + w * .14, m - 2.4 * s, w * .72, 2.6 * s, '#33200f')}<rect class="glanz" x="${x}" y="${o}" width="${w}" height="${h}" fill="#fffbe6" opacity="0"/></g>`;
  }
  function pfeifenwerk(x0, x1, fuss, je, s) {
    const bm = 13.2 * s, l = 1.5 * s, mitte = (x0 + x1) / 2, halb = 5.5 * (bm + l), platz = mitte - halb - x0 - 3 * s, gew = i => mische(1.35, .74, i / 9), sum = [...Array(10)].reduce((a, _, i) => a + gew(i), 0), e = (platz - 10 * l) / sum;
    let o = '', xl = x0, xr = x1;
    for (let i = 0; i < 10; i++) { const w = gew(i) * e; o += holzpfeife(i * 2, xl, fuss, w, je, s); xl += w + l; xr -= w; o += holzpfeife(i * 2 + 1, xr, fuss, w, je, s); xr -= l; }
    for (let i = 10; i >= 0; i--) { const v = i ? ceil(i / 2) * (i % 2 ? -1 : 1) : 0; o += messingpfeife(ERSTE_MESSING + i, mitte + v * (bm + l) - bm / 2, fuss, bm, je, s); }
    return o;
  }
  const lochkette = (n, X, y, r) => { const z = max(1, ceil((n.l - LOCH) / 4.7) + 1), st = z > 1 ? (n.l - LOCH) / (z - 1) : 0; let d = ''; for (let i = 0; i < z; i++) d += `M${((n.s + LOCH / 2 + i * st) * X - r).toFixed(1)} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`; return d; };
  const wagenrad = (x, y, r) => `<g transform="translate(${x} ${y})">${kr(0, 0, r, P.eisen[1])}${pf(`M0 0`, 'none')}<path fill-rule="evenodd" fill="${P.gelb[0]}" d="M${-r + 4} 0a${r - 4} ${r - 4} 0 1 0 ${2 * r - 8} 0a${r - 4} ${r - 4} 0 1 0 ${-2 * r + 8} 0zM${-r + 13} 0a${r - 13} ${r - 13} 0 1 1 ${2 * r - 26} 0a${r - 13} ${r - 13} 0 1 1 ${-2 * r + 26} 0z"/><path fill="${P.gelb[1]}" d="M${(r - 4) * .82} ${-(r - 4) * .57}A${r - 4} ${r - 4} 0 0 1 ${-(r - 4) * .57} ${(r - 4) * .82}L${-(r - 9) * .57} ${(r - 9) * .82}A${r - 9} ${r - 9} 0 0 0 ${(r - 9) * .82} ${-(r - 9) * .57}z"/>${[...Array(10)].map((_, i) => `<g transform="rotate(${i * 36 + 9})">${pf(`M-3 -9L-2.300 ${-r + 12}H2.300L3 -9z`, i > 1 && i < 6 ? P.gelb[1] : P.gelb[0])}${re(-3, -r * .55, 6, 4, P.petrol[0])}</g>`).join('')}${kr(0, 0, 13, P.petrol[1])}${kr(-1, -1, 11.500, P.petrol[0])}${kr(0, 0, 6, P.gold[1])}${kr(-.8, -.8, 4.800, P.gold[0])}</g>`;

  /* Zwei Aufstellungen: Wagen auf der Straße und, fürs Telefon, der Kasten von nahem */
  const BREIT = { W: 740, H: 566, nische: [62, 60, 428, 152], je: 252, s: 1, fenster: [54, 230, 444, 190], spule: 24, leiste: 192, lb: 18, zeile: 8.6, rand: 13.3, kurbel: [627, 214, 62, 74], griff: 15, zone: 96, balg: [544, 320, 166, 138], rollen: [[214, 492], [292, 492], [370, 492], [448, 492]], rolle: [74, 52], zug: [366, 424, 132, 46], hut: [648, 508, 92, 56] };
  const SCHMAL = { W: 324, H: 440, nische: [12, 18, 204, 92], je: 150, s: .62, fenster: [8, 116, 308, 184], spule: 13, leiste: 84, lb: 15, zeile: 8.8, rand: 8.4, kurbel: [249, 372, 48, 58], griff: 14, zone: 68, balg: [224, 18, 88, 92], rollen: [[6, 304], [92, 304], [6, 349], [92, 349]], rolle: [84, 44], zug: [6, 395, 84, 45], hut: [94, 392, 80, 48] };
  const ROLLEN = [['augustin', ['Augustin']], ['jungfernkranz', ['Jungfern-', 'kranz']], ['mussidenn', ['Muss i', 'denn']], ['eigen', ['leeres', 'Band']]];

  function rolle(id, zeilen, x, y, w, h) {
    const eigen = id === 'eigen', yy = y + 3, hh = h - 6, farbe = { augustin: P.gold[0], jungfernkranz: P.rosa[0], mussidenn: '#a9cfa0', eigen: P.papier[0] }[id];
    const text = (f, a = '') => zeilen.map((z, i) => `<text x="${x + w / 2}" y="${y + h / 2 + (zeilen.length > 1 ? i * 13 - 2 : 4.5)}" fill="${f}"${a}>${z}</text>`).join('');
    return `<g class="rolle" data-band="${id}" role="button" tabindex="0" aria-pressed="false" aria-label="${{ augustin: 'O du lieber Augustin', jungfernkranz: 'Der Jungfernkranz', mussidenn: 'Muss i denn', eigen: 'Leeres Band zum Selbststanzen' }[id]} einlegen">${re(x, y, w, h, 'transparent')}
      <g class="leer">${re(x + 2, yy, w - 4, hh, P.tief[1], 4)}${re(x + 2, yy + hh - 3, w - 4, 3, P.tief[2], 1.5)}${text(P.creme[0])}</g>
      <g class="voll">${re(x + 7, yy + 3, w - 14, hh - 6, P.papier[0])}${re(x + 7, yy + hh * .68, w - 14, hh * .32 - 3, P.papier[1])}${re(x + 7, yy + 3, w - 14, 2.4, P.papier[2])}${re(x + 12, yy + 3, w - 24, hh - 6, farbe)}${pf(`M${x + 12} ${yy + hh - 3}h${w - 24}v-6h-${w - 24}z`, '#1b1712', 'opacity=".16"')}${eigen ? re(x + 12, yy + 3, 1.5, hh - 6, P.papier[1]) + re(x + w - 13.5, yy + 3, 1.5, hh - 6, P.papier[1]) : ''}
      ${kasten(x + 2, yy, 6, hh, 2, P.braun, { rechts: 2, unten: 4, licht: 1.4 })}${kasten(x + w - 8, yy, 6, hh, 2, P.braun, { rechts: 2, unten: 4, licht: 1.4 })}${text('#1b1712')}</g></g>`;
  }
  const hut = ([x, y, w, h]) => { const c = x + w / 2, u = y + h - 2; return `<g class="hut" role="button" tabindex="0" aria-label="Eine Münze in den Hut werfen">${re(x, y, w, h, 'transparent')}
    <ellipse cx="${c + 5}" cy="${u - 3}" rx="${w * .47}" ry="6" fill="#000" opacity=".22"/><ellipse cx="${c}" cy="${u - 9}" rx="${w * .47}" ry="9" fill="#2f2b36"/><ellipse cx="${c}" cy="${u - 11}" rx="${w * .47}" ry="8.500" fill="#4a4456"/>
    <path d="M${c - w * .3} ${u - 13}C${c - w * .3} ${u - 27} ${c - w * .27} ${u - 34} ${c - w * .25} ${u - 36}H${c + w * .25}C${c + w * .27} ${u - 34} ${c + w * .3} ${u - 27} ${c + w * .3} ${u - 13}A${w * .3} 6 0 0 1 ${c - w * .3} ${u - 13}z" fill="#4a4456"/><path d="M${c + w * .13} ${u - 36}H${c + w * .25}C${c + w * .27} ${u - 34} ${c + w * .3} ${u - 27} ${c + w * .3} ${u - 13}Q${c + w * .26} ${u - 9} ${c + w * .13} ${u - 7.500}z" fill="#37323f"/><path d="M${c - w * .29} ${u - 19}Q${c} ${u - 11} ${c + w * .29} ${u - 19}L${c + w * .3} ${u - 13}A${w * .3} 6 0 0 1 ${c - w * .3} ${u - 13}z" fill="#8f3a4a"/>
    <ellipse cx="${c}" cy="${u - 36}" rx="${w * .25}" ry="5" fill="#625b70"/><ellipse cx="${c}" cy="${u - 35.500}" rx="${w * .225}" ry="3.900" fill="#221e28"/><g class="geld"></g></g>`; };

  function geraet(L, schmal) {
    const [nx, ny, nw, nh] = L.nische, [fx, fy, fw, fh] = L.fenster, [kx, ky, kr0, rad] = L.kurbel, [bx, by, bw, bh] = L.balg, [zx, zy, zw, zh] = L.zug; let o = '';
    if (!schmal) {
      o += pf('M60 566L700 566 740 556H90z', '#000', 'opacity=".22"');
      /* Prospekt: geschwungene Krone, bemalt */
      const krone = 'M32 62C34 44 52 44 66 42 104 38 118 16 170 14 210 12 236 2 276 2S342 12 382 14C434 16 448 38 486 42 500 44 518 44 520 62z';
      o += koerper(pf(krone, '#000'), [32, 2, 488, 62], P.petrol, { licht: 0, rechts: 7, unten: 4 }) + pf('M32 62C34 44 52 44 66 42 104 38 118 16 170 14 210 12 236 2 276 2S342 12 382 14C340 14 314 5 276 5S210 15 170 17C120 19 106 41 66 45 54 47 38 47 36 62z', P.petrol[2]);
      o += koerper(pf('M78 54C120 48 132 26 176 24 214 22 240 12 276 12S338 22 376 24C420 26 432 48 474 54z', '#000'), [78, 12, 396, 42], P.creme, { licht: 0, rechts: 0, unten: 3 }) + pf('M376 24C420 26 432 48 474 54H466C430 49 418 29 376 27 338 25 312 13 276 12 314 12 338 22 376 24z', P.creme[1]);
      o += strauss(150, 44, 1.05, -1) + strauss(402, 44, 1.05) + blatt(196, 40, 1.05, -14) + blatt(356, 40, 1.05, 194) + blatt(108, 50, .8, 178) + blatt(444, 50, .8, 2);
      o += kasten(243, 13, 66, 42, 21, P.gold, { rechts: 6, unten: 6 }) + `<defs><clipPath id="drehorgel-bild"><rect x="248" y="18" width="56" height="32" rx="16"/></clipPath></defs><g clip-path="url(#drehorgel-bild)">${re(248, 18, 56, 32, '#bfe0dd')}${kr(290, 27, 5, '#fff3c4')}${pf('M244 40C256 30 266 32 276 38 288 28 300 32 310 38V52H244z', '#8dbb6c')}${pf('M244 46C262 38 284 42 310 45V52H244z', '#64934a')}${re(262, 33, 7, 8, P.creme[0])}${pf('M260.500 33L265.500 27 270.500 33z', '#c8604f')}</g>`;
      o += kr(66, 38, 9, P.gold[1]) + kr(64.500, 36.500, 7.500, P.gold[0]) + kr(486, 38, 9, P.gold[1]) + kr(484.500, 36.500, 7.500, P.gold[0]);
      o += kasten(34, 60, 484, 412, 4, P.petrol, { rechts: 7, unten: 6 });
      /* gedrehte Säulen */
      for (const x of [40, 494]) { const id = 'drehorgel-s' + x; o += `<defs><clipPath id="${id}"><rect x="${x}" y="72" width="18" height="134"/></clipPath></defs>${re(x - 2, 66, 22, 7, P.gold[0], 2)}<g clip-path="url(#${id})">${re(x, 72, 18, 134, P.creme[0])}${[...Array(12)].map((_, i) => pf(`M${x - 2} ${84 + i * 13}l22 -13v6l-22 13z`, P.gold[0])).join('')}${re(x + 12, 72, 6, 134, '#1b1712', 0, 'opacity=".16"')}${re(x, 72, 2, 134, '#fff', 0, 'opacity=".5"')}</g>${re(x - 2, 205, 22, 7, P.gold[1], 2)}`; }
    } else {
      o += pf('M8 440H300L324 434V430H20z', '#000', 'opacity=".22"');
      o += kasten(0, 6, 324, 432, 10, P.petrol, { rechts: 5, unten: 6 });
      o += kasten(6, 0, 40, 14, 7, P.gold, { rechts: 3, unten: 3, licht: 1.6 }) + kasten(278, 0, 40, 14, 7, P.gold, { rechts: 3, unten: 3, licht: 1.6 }) + strauss(162, 9, .62) + blatt(186, 10, .7, 4) + blatt(138, 10, .7, 176);
    }
    /* Nische mit Pfeifen */
    const nid = 'drehorgel-nische', bogen = schmal ? 12 : 26;
    o += `<defs><clipPath id="${nid}"><path d="M${nx} ${ny + nh}V${ny + bogen}Q${nx} ${ny} ${nx + bogen} ${ny}H${nx + nw - bogen}Q${nx + nw} ${ny} ${nx + nw} ${ny + bogen}V${ny + nh}z"/></clipPath></defs><g clip-path="url(#${nid})">${re(nx, ny, nw, nh, P.tief[0])}${pf(`M${nx} ${ny}H${nx + nw}V${ny + 8 * L.s}H${nx + 6 * L.s}V${ny + nh}H${nx}z`, P.tief[1])}${re(nx, ny + nh - 12 * L.s, nw, 12 * L.s, P.braun[0])}${re(nx, ny + nh - 12 * L.s, nw, 2, P.braun[2])}</g>${pfeifenwerk(nx + 7 * L.s, nx + nw - 5 * L.s, ny + nh - 5 * L.s, L.je, L.s)}`;
    if (!schmal) o += kasten(34, 212, 484, 12, 2, P.gold, { rechts: 3, unten: 4 });
    /* Spieltisch: Lochband zwischen zwei Rollen, davor die Leiste */
    const px = L.zeile / 3.85, x0 = fx + L.spule, x1 = fx + fw - L.spule, yZ = r => fy + fh - L.rand - r * L.zeile - (fh - 2 * L.rand - 19 * L.zeile) / 2, spule = x => re(x, fy, L.spule, fh, P.papier[1]) + re(x + L.spule * .16, fy, L.spule * .4, fh, P.papier[0]) + re(x + L.spule * .22, fy, L.spule * .14, fh, P.papier[2]) + re(x, fy, L.spule, 5, P.braun[0]) + re(x, fy + fh - 5, L.spule, 5, P.braun[1]);
    if (!schmal) o += kasten(fx - 8, fy - 5, fw + 16, fh + 10, 5, P.creme, { rechts: 4, unten: 4 });
    o += `<defs><clipPath id="drehorgel-fenster"><rect x="${fx}" y="${fy}" width="${fw}" height="${fh}" rx="3"/></clipPath><clipPath id="drehorgel-bahn"><rect x="${x0 - 1}" y="${fy}" width="${x1 - x0 + 2}" height="${fh}"/></clipPath></defs>
      <g pointer-events="none" clip-path="url(#drehorgel-fenster)">${re(fx, fy, fw, fh, P.tief[1])}<g clip-path="url(#drehorgel-bahn)">${re(x0 - 1, fy + 3, x1 - x0 + 2, fh - 6, P.papier[0])}${re(x0 - 1, fy + fh - 7, x1 - x0 + 2, 4, P.papier[1])}
      ${MIDI.map((m, r) => re(x0, yZ(r) - .5, x1 - x0, 1, r < 2 ? '#d9b98a' : r < 10 ? '#e8dcbb' : '#d9d2b4')).join('')}${re(x0, yZ(9) - L.zeile / 2 - .6, x1 - x0, 1.2, '#cdb98a')}${re(x0, yZ(1) - L.zeile / 2 - .6, x1 - x0, 1.2, '#cdb98a')}
      <g class="bahn"></g><g class="vorschau"></g>${pf(`M${x0} ${fy}h9l-5 ${fh}h-4z`, '#1b1712', 'opacity=".16"')}${pf(`M${x1} ${fy}h-6v${fh}h6z`, '#1b1712', 'opacity=".12"')}</g>${spule(fx)}${spule(fx + fw - L.spule)}</g><g class="band" role="application" tabindex="0" aria-roledescription="Lochband" aria-label="Lochband">${re(fx, fy, fw, fh, 'transparent')}</g>`;
    /* Leiste aus Messing mit zwanzig Bohrungen: darunter sieht man das Papier laufen */
    const lx = L.leiste - L.lb / 2, lo = L.zeile * .36;
    o += `<g class="spielleiste" pointer-events="none"><path fill-rule="evenodd" fill="${P.gold[0]}" d="M${lx} ${fy - 3}h${L.lb}v${fh + 6}h${-L.lb}z${MIDI.map((m, r) => `M${L.leiste - lo} ${yZ(r)}a${lo} ${lo} 0 1 1 ${2 * lo} 0a${lo} ${lo} 0 1 1 ${-2 * lo} 0z`).join('')}"/>${re(lx, fy - 3, 2, fh + 6, P.gold[2])}${re(lx + L.lb - 3, fy - 3, 3, fh + 6, P.gold[1])}${re(lx, fy - 3, L.lb, 5, P.gold[1])}${re(lx, fy + fh - 2, L.lb, 5, P.gold[1])}${MIDI.map((m, r) => kr(L.leiste, yZ(r), lo, '#d8362a', `class="luft-${r}" opacity="0"`)).join('')}</g>`;
    if (!schmal) {
      o += kasten(50, 432, 296, 32, 4, P.creme, { rechts: 3, unten: 3 }) + strauss(76, 449, .72) + strauss(320, 449, .72, -1) + '<text class="weise" x="198" y="453.500" text-anchor="middle" fill="#1b1712"></text>';
      /* Werkseite */
      o += koerper(pf('M530 130C532 112 556 110 576 108 596 106 602 94 627 94S658 106 678 108C698 110 722 112 724 130z', '#000'), [530, 94, 194, 36], P.petrol, { licht: 0, rechts: 7, unten: 0 }) + pf('M530 130C532 112 556 110 576 108 596 106 602 94 627 94S658 106 678 108C656 107.500 652 96.500 627 96.500S598 108.500 577 110.500C558 112.500 535 115 533.500 130z', P.petrol[2]) + kr(627, 112, 8, P.gold[1]) + kr(626, 111, 6.800, P.gold[0]) + blatt(638, 113, .8, 6) + blatt(616, 113, .8, 174) + kasten(530, 126, 194, 346, 4, P.petrol, { rechts: 7, unten: 6 });
      o += kasten(540, 136, 174, 172, 6, P.creme, { rechts: 4, unten: 4 }) + [[556, 152, 45], [698, 152, 135], [556, 292, -45], [698, 292, 225]].map(([x, y, d]) => `<g transform="translate(${x} ${y}) rotate(${d})">${blatt(2, 0, .9, -26)}${blatt(2, 0, .9, 26)}${blume(0, 0, .75)}</g>`).join('');
      o += kasten(bx - 5, by - 5, bw + 10, bh + 10, 4, P.gold, { rechts: 3, unten: 3 });
    } else o += kasten(bx - 3, by - 3, bw + 6, bh + 6, 4, P.gold, { rechts: 2, unten: 2, licht: 1.6 }) + kasten(180, 304, 138, 132, 8, P.creme, { rechts: 4, unten: 4 }) + blume(194, 318, .6) + blume(304, 318, .6) + blume(194, 424, .6) + blume(304, 424, .6);
    o += `<defs><clipPath id="drehorgel-balg"><rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="2"/></clipPath></defs><g class="balg" clip-path="url(#drehorgel-balg)">${re(bx, by, bw, bh, P.tief[1])}<path class="feder" fill="none" stroke="${P.eisen[2]}" stroke-width="${2.4 * (schmal ? .8 : 1)}" stroke-linejoin="round"/><path class="mag-h" fill="${P.leder[0]}"/><path class="mag-d" fill="${P.leder[1]}"/><rect class="deckel" height="${schmal ? 5 : 8}" fill="${P.holz[0]}"/><rect class="deckel2" height="${schmal ? 1.5 : 2.4}" fill="${P.holz[2]}"/>${re(bx, by + bh * .53, bw, bh * .065, P.holz[1])}${re(bx, by + bh * .53, bw, 2, P.holz[2])}<path class="sch-o" fill="${P.leder[0]}"/><path class="sch-u" fill="${P.leder[1]}"/><path class="sch-b" fill="${P.holz[0]}"/>${re(bx, by + bh - bh * .06, bw, bh * .06, P.holz[1])}${re(bx + bw / 2 - 3, by + bh * .59, 6, bh * .36, P.holz[1])}</g>`;
    if (!schmal) {
      /* Wagen */
      o += kasten(16, 470, 712, 16, 3, P.braun, { rechts: 6, unten: 5 }) + pf('M20 474C6 470 4 452 5 436H-1V432H14V436C13 452 16 462 26 468z', P.braun[0]) + kasten(0, 424, 15, 14, 4, P.eisen, { rechts: 3, unten: 3 });
      o += kasten(204, 484, 328, 66, 4, P.braun, { rechts: 6, unten: 6 }) + re(210, 490, 316, 56, P.braun[1], 2) + re(210, 490, 316, 5, '#3f2414', 2);
      o += wagenrad(120, 512, 54) + wagenrad(592, 512, 54);
      o += re(226, 550, 10, 16, P.eisen[1]) + re(500, 550, 10, 16, P.eisen[1]);
    }
    o += ROLLEN.map(([id, z], i) => rolle(id, z, ...L.rollen[i], ...L.rolle)).join('');
    /* Registerzug für die offenen Messingpfeifen */
    const zym = zy + zh / 2, zk = zx + zw - (schmal ? 17 : 30), zr = schmal ? 11 : 14;
    o += `<g class="zug" role="switch" tabindex="0" aria-checked="true" aria-label="Registerzug Messing">${re(zx, zy, zw, zh, 'transparent')}${kasten(zx + 2, zym - 16, zw - (schmal ? 20 : 34), 32, 4, P.creme, { rechts: 3, unten: 3, licht: 1.8 })}<text x="${zx + (schmal ? 7 : 12)}" y="${zym + 4.5}" fill="#1b1712">Messing</text>${kr(zk, zym, zr - 1, P.tief[1])}<g class="knauf">${re(zk - 5, zym - 4, 12, 8, P.gold[1])}${kr(zk + 6, zym + 1.500, zr + 1, P.braun[1])}${kr(zk + 5, zym, zr, P.braun[0])}${kr(zk + 4.500, zym - .5, zr * .64, P.creme[0])}${pf(`M${zk - 2} ${zym - 7}a10 10 0 0 1 12 -2l-1.500 2a8 8 0 0 0 -9 1.500z`, P.braun[2])}</g></g>`;
    /* Pleuel und Kurbelrad */
    if (!schmal) o += `<g class="pleuel">${kr(kx + 3, ky + 4, 25, '#1b1712', 'opacity=".2"')}${kr(kx, ky, 25, P.eisen[1])}${kr(kx, ky, 22.500, P.eisen[0])}<path class="pl-2" fill="${P.eisen[1]}"/><circle class="bz-2" r="5" fill="${P.eisen[1]}"/><path class="pl-1" fill="${P.eisen[2]}"/><circle class="bz-1" r="5" fill="${P.eisen[2]}"/></g>`;
    o += `<g class="kurbel" role="slider" tabindex="0" aria-label="Kurbel" aria-valuemin="-130" aria-valuemax="130" aria-valuenow="0" aria-valuetext="steht">${kr(kx, ky, L.zone, 'transparent')}<g transform="translate(${kx} ${ky})">
      <path fill="#1b1712" opacity=".2" fill-rule="evenodd" d="M${-rad + 5} 6a${rad} ${rad} 0 1 0 ${2 * rad} 0a${rad} ${rad} 0 1 0 ${-2 * rad} 0zM${-rad + 15} 6a${rad - 10} ${rad - 10} 0 1 1 ${2 * rad - 20} 0a${rad - 10} ${rad - 10} 0 1 1 ${-2 * rad + 20} 0z"/>
      <g class="dreh">${[45, 135, 225, 315].map(a => `<g transform="rotate(${a})">${pf(`M-4 0L-3 ${-rad + 6}H3L4 0z`, P.petrol[1])}</g>`).join('')}</g>
      <path fill="${P.petrol[0]}" fill-rule="evenodd" d="M${-rad} 0a${rad} ${rad} 0 1 0 ${2 * rad} 0a${rad} ${rad} 0 1 0 ${-2 * rad} 0zM${-rad + 11} 0a${rad - 11} ${rad - 11} 0 1 1 ${2 * rad - 22} 0a${rad - 11} ${rad - 11} 0 1 1 ${-2 * rad + 22} 0z"/>
      <path fill="${P.petrol[1]}" d="M${rad * .77} ${-rad * .64}A${rad} ${rad} 0 0 1 ${-rad * .64} ${rad * .77}L${-(rad - 5) * .64} ${(rad - 5) * .77}A${rad - 5} ${rad - 5} 0 0 0 ${(rad - 5) * .77} ${-(rad - 5) * .64}z"/><path fill="${P.petrol[2]}" d="M${-rad * .77} ${rad * .64}A${rad} ${rad} 0 0 1 ${rad * .64} ${-rad * .77}L${(rad - 2.500) * .64} ${-(rad - 2.500) * .77}A${rad - 2.500} ${rad - 2.500} 0 0 0 ${-(rad - 2.500) * .77} ${(rad - 2.500) * .64}z"/>
      <g class="dreh">${pf(`M-8 4L-5.500 ${-kr0}H5.500L8 4z`, P.gold[0])}${pf(`M2 4L1.500 ${-kr0}H5.500L8 4z`, P.gold[1])}</g>${kr(0, 0, 14, P.gold[1])}${kr(-1, -1, 12.500, P.gold[0])}${kr(0, 0, 5.500, P.eisen[1])}
      <g class="knopfgriff">${kr(2, 3, L.griff, '#1b1712', 'opacity=".25"')}${kr(0, 0, L.griff, P.braun[1])}${kr(-1.200, -1.200, L.griff - 1.800, P.braun[0])}${kr(-L.griff * .3, -L.griff * .32, L.griff * .32, P.braun[2])}</g></g></g>`;
    o += hut(L.hut) + '<g class="fall" pointer-events="none"></g>';
    return { html: `<svg viewBox="0 0 ${L.W} ${L.H}" role="group" aria-label="Straßendrehorgel">${o}</svg>`, px, x0, x1, yZ };
  }

  /* Vereinfacht fürs Regal */
  const MINI = (() => {
    const o = { pre: 'drehorgel-m-' }, r = (x, y, w, h, q, f, z = {}) => kasten(x, y, w, h, q, f, { ...o, ...z }), rad = (x, y) => `${kr(x, y, 23, P.eisen[1])}${kr(x, y, 20.500, P.creme[0])}${kr(x, y, 15, '#b97f22')}${[0, 45, 90, 135].map(a => `<rect x="${x - 2}" y="${y - 16}" width="4" height="32" fill="${P.creme[0]}" transform="rotate(${a} ${x} ${y})"/>`).join('')}${kr(x, y, 6, P.petrol[0])}`;
    const pfeif = [[30, 40, 9, 1], [40, 32, 8, 1], [49, 24, 7, 1], [57, 30, 9, 0], [67, 38, 9, 0], [77, 46, 9, 0], [87, 38, 9, 0], [97, 30, 9, 0], [107, 24, 7, 1], [115, 32, 8, 1], [124, 40, 9, 1]];
    return `<svg viewBox="0 0 240 200" aria-hidden="true">${pf('M34 200H206L222 194H50z', '#000', 'opacity=".22"')}
      ${pf('M18 44C24 34 40 38 48 26 60 18 72 14 81 14S104 18 116 26C124 38 140 34 146 44z', P.petrol[0])}${pf('M36 42C52 38 56 24 82 22 108 24 112 38 128 42z', P.creme[0])}${kr(82, 33, 7, P.gold[0])}
      ${r(16, 42, 132, 118, 4, P.petrol, { rechts: 5, unten: 4 })}${re(24, 48, 116, 52, P.tief[1], 5)}
      ${pfeif.map(([x, h, w, holz]) => re(x, 97 - h, w, h, holz ? P.holz[0] : P.gold[0]) + re(x + w * .68, 97 - h, w * .32, h, holz ? P.holz[1] : P.gold[1]) + re(x + 1.5, 88, w - 3, 3, '#33200f')).join('')}
      ${re(16, 100, 132, 5, P.gold[0])}${re(24, 109, 116, 38, P.papier[0], 2)}${[[62, 113, 18], [88, 119, 8], [100, 113, 8], [112, 125, 20], [70, 131, 8], [84, 137, 14], [104, 137, 8], [118, 131, 8], [30, 119, 14], [32, 137, 12]].map(([x, y, w]) => re(x, y, w, 4.6, P.tief[1], 2.3)).join('')}${re(50, 106, 8, 44, P.gold[0], 1)}${re(55.500, 106, 2.500, 44, P.gold[1])}
      ${r(152, 62, 64, 98, 4, P.petrol, { rechts: 5, unten: 4 })}${re(160, 118, 48, 36, P.tief[1], 2)}${pf('M166 124h36l-5 5 5 5-5 5 5 5H166l5-5-5-5 5-5z', P.leder[0])}${re(163, 120, 42, 5, P.holz[0])}${re(160, 146, 48, 8, P.holz[1])}
      ${kr(184, 90, 21, P.creme[1])}${kr(184, 90, 16, P.petrol[1])}${pf('M180 91L201 66 208 71 188 94z', P.gold[0])}${kr(205, 68, 9, P.braun[1])}${kr(204, 67, 7.500, P.braun[0])}
      ${r(10, 158, 212, 9, 2, P.braun, { rechts: 3, unten: 3 })}${rad(50, 177)}${rad(184, 177)}</svg>`;
  })();

  /* ---------- Aufbau ---------- */
  function aufbau(buehne, k) {
    buehne.innerHTML = '<p class="ansage" aria-live="polite"></p><button type="button" class="knopf neu" hidden>Neues Band</button><div class="orgel"></div>';
    const ansage = buehne.querySelector('.ansage'), ort = buehne.querySelector('.orgel'), neuKnopf = buehne.querySelector('.neu');
    const w = Werk(k), baender = { eigen: WEISEN.eigen() }; let L, G, svg, $, schmal = null;
    const laden = id => id === 'eigen' ? baender.eigen : WEISEN[id]();
    w.band = laden('augustin'); w.pos = w.band.anfang;
    let hand = 0, griff = null, tempo = 0, ziel = 0, taste = 0, tastentempo = 1, laeuft = false, zeit = 0, spur = [], bild = { pos: w.pos, V: 0, P: 0, m: 0 }, strich = null, zeiger = null, vorherBand = null, geld = 0, weg = 0, luftnot = 0, rueck = false, sagtBis = 0, zuletztMaske = -1, letzterGroschen = -1e6;
    const sag = (t, sek = 0) => { if (!sek && performance.now() < sagtBis) return; sagtBis = sek ? performance.now() + sek * 1000 : 0; if (ansage.textContent !== t) ansage.textContent = t; };

    /* ---- Zeichnen ---- */
    function stellen() {
      const s = buehne.clientWidth <= 480; if (s === schmal) return; schmal = s; L = s ? SCHMAL : BREIT; G = geraet(L, s); ort.innerHTML = G.html; svg = ort.firstElementChild; $ = x => svg.querySelector(x); zuletztMaske = -1;
      $.pfeifen = MIDI.map((m, r) => [$('.holz-' + r), $('.messing-' + r)]); $.luft = MIDI.map((m, r) => $('.luft-' + r)); $.lauf = $('.bahn'); $.dreh = svg.querySelectorAll('.dreh'); $.griff = $('.knopfgriff');
      verdrahten(); bandMalen(); malen(); beschriften(); hutMalen();
    }
    function bandMalen() {
      const b = w.band, X = G.px, r = LOCH / 2 * X, h0 = L.fenster[1] + 3, hh = L.fenster[3] - 6;
      const linien = b.liniert ? [...Array(round(b.L / b.zelle))].map((_, i) => re((i * b.zelle * X - .5).toFixed(1), h0, i % 4 ? 1 : 1.6, hh, i % 4 ? '#e5d8b4' : '#cdb98a')).join('') : '';
      const inhalt = `${linien}${re((-1.5 * X).toFixed(1), h0, 9, hh, P.papier[1], 0, 'opacity=".75"')}${b.flicken.map(n => re((n.s * X - 3).toFixed(1), G.yZ(n.r) - L.zeile * .52, (n.l * X + 6).toFixed(1), L.zeile * 1.04, '#fffef6', 1) + re((n.s * X - 3).toFixed(1), G.yZ(n.r) + L.zeile * .36, (n.l * X + 6).toFixed(1), 1.3, '#d3c08f')).join('')}<path d="${b.noten.map(n => lochkette(n, X, G.yZ(n.r).toFixed(1), r)).join('')}" fill="${P.tief[1]}"/>`;
      $.lauf.innerHTML = [-1, 0, 1].map(i => `<g transform="translate(${(i * b.L * X).toFixed(1)} 0)">${inhalt}</g>`).join('');
    }
    function malen() {
      const x = L.leiste - bild.pos * G.px; $.lauf.setAttribute('transform', `translate(${x.toFixed(2)} 0)`);
      if (bild.m !== zuletztMaske) { zuletztMaske = bild.m; for (let r = 0; r < ZEILEN; r++) { const an = bild.m >> r & 1; $.pfeifen[r][0].classList.toggle('an', !!an); $.pfeifen[r][1]?.classList.toggle('an', !!an && w.messing); $.luft[r].setAttribute('opacity', an ? 1 : 0); } }
      const a = hand * 360; for (const d of $.dreh) d.setAttribute('transform', `rotate(${mod(a, 360).toFixed(1)})`);
      const th = hand * TAU; $.griff.setAttribute('transform', `translate(${(sin(th) * L.kurbel[2]).toFixed(1)} ${(-cos(th) * L.kurbel[2]).toFixed(1)})`);
      /* Magazinbalg hebt sich mit der Luft, die Schöpfer pumpen im Wechsel */
      const [bx, by, bw, bh] = L.balg, u = by + bh * .53, dh = schmal ? 5 : 8, o = u - 6 - dh - bild.V * bh * .33, mx = bx + bw * .15, mw = bw * .7, f = 3, st = (u - o - dh) / (f * 2), ein = bw * .05; let l = `M${mx} ${o + dh}`, r = '', re1 = '';
      for (let i = 1; i <= f * 2; i++) { l += `L${mx + (i % 2 ? ein : 0)} ${o + dh + i * st}`; re1 = `L${mx + mw - (i % 2 ? ein : 0)} ${o + dh + i * st}` + re1; }
      r = `M${mx + mw * .8} ${u}` + re1 + `L${mx + mw} ${o + dh}H${mx + mw * .8}z`;
      $('.mag-h').setAttribute('d', l + re1 + `L${mx + mw} ${o + dh}z`); $('.mag-d').setAttribute('d', r + [...Array(f)].map((_, i) => `M${mx + ein} ${o + dh + (i * 2 + 1) * st}H${mx + mw - ein}L${mx + mw} ${o + dh + (i * 2 + 2) * st}H${mx}z`).join(''));
      for (const c of ['.deckel', '.deckel2']) { const d = $(c); d.setAttribute('x', mx - bw * .04); d.setAttribute('y', o); d.setAttribute('width', mw + bw * .08); }
      const fz = by - 2, fh = o - fz, cx = bx + bw / 2; $('.feder').setAttribute('d', `M${cx} ${fz}` + [...Array(6)].map((_, i) => `L${cx + (i % 2 ? -1 : 1) * bw * .055} ${fz + fh * (i + .5) / 6}`).join('') + `L${cx} ${o}`);
      const so = by + bh * .6, su = by + bh * .94, sm = (so + su) / 2, hubh = (su - so) * .3, il = bx + bw / 2 - 3, ir = bx + bw / 2 + 3, al = bx + bw * .07, ar = bx + bw * .93, yl = sm + sin(th) * hubh, yr = sm + cos(th) * hubh, bd = schmal ? 3 : 5;
      $('.sch-o').setAttribute('d', `M${al} ${so}H${il}V${sm}L${al} ${yl}l${bw * .035} ${(so - yl) / 2}zM${ar} ${so}H${ir}V${sm}L${ar} ${yr}l${-bw * .035} ${(so - yr) / 2}z`); $('.sch-u').setAttribute('d', `M${al} ${su}H${il}V${sm}L${al} ${yl}l${bw * .035} ${(su - yl) / 2}zM${ar} ${su}H${ir}V${sm}L${ar} ${yr}l${-bw * .035} ${(su - yr) / 2}z`);
      $('.sch-b').setAttribute('d', `M${il} ${sm - bd / 2}L${al - bw * .05} ${yl - bd / 2}v${bd}L${il} ${sm + bd / 2}zM${ir} ${sm - bd / 2}L${ar + bw * .05} ${yr - bd / 2}v${bd}L${ir} ${sm + bd / 2}z`);
      if (!schmal) { const [kx, ky] = L.kurbel, e = 18, x1 = kx + cos(th) * e, y1 = ky + sin(th) * e, x2 = kx - sin(th) * e, y2 = ky + cos(th) * e, bz = (c, x, y) => { c.setAttribute('cx', x.toFixed(1)); c.setAttribute('cy', y.toFixed(1)); }, stab = (x1, y1, x2, y2) => { const d = hypot(x2 - x1, y2 - y1), nx = (y2 - y1) / d * 3, ny = -(x2 - x1) / d * 3; return `M${(x1 + nx).toFixed(1)} ${(y1 + ny).toFixed(1)}L${(x2 + nx).toFixed(1)} ${(y2 + ny).toFixed(1)}L${(x2 - nx).toFixed(1)} ${(y2 - ny).toFixed(1)}L${(x1 - nx).toFixed(1)} ${(y1 - ny).toFixed(1)}z`; };
        $('.pl-1').setAttribute('d', stab(x1, y1, al - 4, yl)); $('.pl-2').setAttribute('d', stab(x2, y2, ar + 4, yr)); bz($('.bz-1'), x1, y1); bz($('.bz-2'), x2, y2); }
    }
    function beschriften() {
      const id = w.band.id === 'probe' ? 'eigen' : w.band.id; svg.querySelectorAll('.rolle').forEach(e => { const an = e.dataset.band === id; e.classList.toggle('drin', an); e.setAttribute('aria-pressed', an); });
      const t = $('.weise'); if (t) t.textContent = w.band.name; $('.zug').setAttribute('aria-checked', w.messing); $('.zug').classList.toggle('rein', !w.messing);
      $('.band').classList.toggle('stanzbar', !!w.band.liniert); $('.band').setAttribute('aria-label', `Lochband: ${w.band.name}. Pfeiltasten bewegen das Locheisen, Eingabe stanzt oder klebt zu.`);
      neuKnopf.hidden = !(w.band.id === 'eigen' && (w.band.noten.length || w.band.flicken.length)); ansage.classList.toggle('schmaler', !neuKnopf.hidden);
    }
    const grundtext = () => w.band.id === 'eigen' && w.band.noten.length ? 'Dein Band. Kurbel, dann spielt die Orgel deine Löcher.' : w.band.id === 'augustin' && !hand ? 'Zieh die Kurbel im Kreis, dann spielt die Orgel.' : w.band.info;

    /* ---- Lauf: Kurbel, Wind, Band ---- */
    const LAT = .03;
    function los() {
      if (laeuft) return; laeuft = true; zeit = k.jetzt; spur = []; let stillseit = 0; w.bereit(zeit + LAT); svg.classList.add('laeuft');
      k.bild((s, d) => {
        d = min(d, .12); const alt = zeit; zeit += d; const diff = k.jetzt - zeit; if (abs(diff) > .06) zeit = max(k.jetzt, alt); else zeit += diff * .06; zeit = max(zeit, alt);
        if (d > 0) {
          const n = max(1, ceil(d / .002)), h = d / n; let p1 = w.phi;
          if (griff) { p1 = w.phi + klemme((hand - w.phi) * (1 - exp(-d / .024)), -.4, .4); tempo = mische(tempo, (p1 - w.phi) / d, 1 - exp(-d / .05)); }
          for (let i = 0; i < n; i++) {
            let dp; if (griff) dp = (p1 - spurPhi(p1, n - i)) / (n - i); else { const zz = taste ? taste * tastentempo : ziel; tempo += (zz - tempo) * (1 - exp(-h / (zz ? .11 : .2))); if (!zz && abs(tempo) < .012) tempo = 0; dp = tempo * h; }
            const pa = w.pos; w.schritt(max(alt + (zeit - alt) * (i + 1) / n + LAT, k.jetzt + .003), dp, h); if (dp > 0 && w.pos < pa) runde();
            if (dp) weg = dp > 0 ? weg + dp * VORSCHUB : 0;
          }
          if (!griff) hand = w.phi;
        }
        let m = 0; for (let r = 0; r < ZEILEN; r++) if (w.spricht[r]) m |= 1 << r;
        spur.push({ t: zeit + LAT, pos: w.pos, V: w.V, P: w.P, m }); zeigen(); malen(); melden(d);
        /* Ausruhen, wenn nichts mehr klingt und der Balg liegt */
        const ruht = !griff && !taste && !ziel && !tempo && w.V < .002; stillseit = ruht ? stillseit + d : 0;
        if (stillseit > .4) { laeuft = false; svg.classList.remove('laeuft'); bild = { pos: w.pos, V: 0, P: 0, m: 0 }; malen(); const kn = w.knoten(); if (kn) for (const a of ['balg', 'papier', 'ueber', 'zug']) kn[a].gain.setTargetAtTime(0, k.jetzt + LAT + .01, .02); return false; }
      });
    }
    const spurPhi = () => w.phi;
    /* Gezeigt wird, was man gerade hört, nicht was gerade geplant wird. */
    function zeigen() {
      const h = k.ctx.state === 'running' ? k.hoerzeit : Infinity; let i = 0; while (i < spur.length - 1 && spur[i + 1].t <= h) i++; if (i) spur.splice(0, i);
      const a = spur[0], b = spur[1]; if (!b || a.t > h) { bild = a; return; } const x = klemme((h - a.t) / (b.t - a.t || 1), 0, 1); let dp = b.pos - a.pos; const N = w.band.L; if (dp > N / 2) dp -= N; if (dp < -N / 2) dp += N;
      bild = { pos: mod(a.pos + dp * x, N), V: mische(a.V, b.V, x), P: a.P, m: a.m };
    }
    function melden(d) {
      const u = round(tempo * 60), e = $('.kurbel'); if (abs(u - e.ariaValueNow) > 4 || !u !== !+e.ariaValueNow) { e.setAttribute('aria-valuenow', klemme(u, -130, 130)); e.setAttribute('aria-valuetext', u ? `${abs(u)} Umdrehungen je Minute${u < 0 ? ' rückwärts' : ''}` : 'steht'); }
      const offen = w.offen.some(x => x), dreht = abs(tempo) > .05; luftnot = offen && dreht && w.P < .72 ? luftnot + d : 0;
      if (griff && griff.touch && k.ctx.state !== 'running') return sag('Lass kurz los, dann darf dein Telefon Ton machen.', .5);
      if (vorherBand) return;
      if (luftnot > .35) sag('Der Wind geht aus. Kurbel schneller.', 1.2); else if (tempo < -.25 && !rueck) { rueck = true; sag('Rückwärts gelesen: Jetzt kommt das Ende zuerst.', 3); } else if (tempo > .2) { rueck = false; sag(grundtext()); }
    }
    /* Ein ganzes Lied durchgekurbelt: Jemand hat zugehört. */
    function runde() { if (weg >= w.band.L * .97 && !vorherBand && w.band.noten.length > 3 && performance.now() - letzterGroschen > 18000) { weg = 0; letzterGroschen = performance.now(); k.nach(.5, () => werfen(true)); } }

    /* ---- Bedienung ---- */
    const punkt = e => { const m = svg.getScreenCTM().inverse(); return { x: e.clientX * m.a + m.e, y: e.clientY * m.d + m.f }; };
    function verdrahten() {
      const kur = $('.kurbel'), bnd = $('.band'), winkel = p => atan2(p.x - L.kurbel[0], -(p.y - L.kurbel[1])) / TAU;
      kur.onpointerdown = e => { if (e.button) return; e.preventDefault(); kur.focus({ preventScroll: true }); kur.setPointerCapture(e.pointerId); const p = punkt(e); hand = w.phi; griff = { id: e.pointerId, a: winkel(p), touch: e.pointerType === 'touch' }; taste = ziel = 0; kur.classList.add('gefasst'); los(); };
      kur.onpointermove = e => { if (!griff || griff.id !== e.pointerId) return; const p = punkt(e); if (hypot(p.x - L.kurbel[0], p.y - L.kurbel[1]) < 9) return; const a = winkel(p); let da = a - griff.a; da -= round(da); griff.a = a; hand += da; };
      const frei = e => { if (!griff || griff.id !== e.pointerId) return; griff = null; kur.classList.remove('gefasst'); tempo = klemme(tempo, -3, 3); if (abs(tempo) < .1) tempo = 0; };
      kur.onpointerup = frei; kur.onpointercancel = frei; kur.onlostpointercapture = frei;
      kur.onkeydown = e => { const r = { ArrowRight: 1, ' ': 1, Enter: 1, ArrowLeft: -1 }[e.key]; if (r) { e.preventDefault(); taste = r; los(); } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); tastentempo = klemme(tastentempo + (e.key === 'ArrowUp' ? .1 : -.1), .2, 2); sag(`Tempo: ${round(tastentempo * 60)} Umdrehungen je Minute. Halte die Pfeiltaste nach rechts gedrückt.`, 2); } };
      kur.onkeyup = e => { if ({ ArrowRight: 1, ' ': 1, Enter: 1, ArrowLeft: 1 }[e.key]) taste = 0; }; kur.onblur = () => { taste = 0; };
      svg.querySelectorAll('.rolle').forEach(r => { r.onclick = () => wechseln(r.dataset.band); druck(r); });
      $('.zug').onclick = () => { w.messing = !w.messing; register(k, k.jetzt + .01, w.messing); umstellen(); beschriften(); sag(w.messing ? 'Holz und Messing zusammen: Der Ton schwebt.' : 'Nur die gedackten Holzpfeifen: hohl und weich.', 2.500); }; druck($('.zug'));
      $('.hut').onclick = () => werfen(false); druck($('.hut'));

      /* Stanzen: Zeile folgt dem Finger, nach rechts oder links wird der Ton länger, beim Loslassen fällt der Hammer. */
      const ziele = e => { const p = punkt(e), b = w.band, z = klemme(round((G.yZ(0) - p.y) / L.zeile), 0, 19), u = mod(bild.pos + (p.x - L.leiste) / G.px, b.L); return { r: z, u, x: p.x, y: p.y, drin: p.y > L.fenster[1] - 14 && p.y < L.fenster[1] + L.fenster[3] + 14 && p.x > G.x0 && p.x < G.x1 }; };
      const zelle = u => floor(u / w.band.zelle), n = () => round(w.band.L / w.band.zelle);
      const umfang = z => { let a = strich ? strich.c : zelle(z.u), l = 1; if (strich) { let d = zelle(z.u) - strich.c; const N = n(); d = d > N / 2 ? d - N : d < -N / 2 ? d + N : d; if (d < 0) a = mod(a + d, N); l = min(12, abs(d) + 1); } return { r: z.r, c: a, l }; };
      bnd.onpointerdown = e => { if (e.button || strich) return; const z = ziele(e); if (!z.drin) return; if (w.band.liniert) e.preventDefault(); bnd.focus({ preventScroll: true }); bnd.setPointerCapture(e.pointerId); zeiger = null; strich = { id: e.pointerId, c: zelle(z.u), von: treffer(z.r, z.u), r: z.r }; geist(umfang(z), z); };
      bnd.onpointermove = e => { const z = ziele(e); if (strich && strich.id !== e.pointerId) return; if (!z.drin || (!strich && e.pointerType === 'touch')) return geist(null); if (strich && (z.r !== strich.r || zelle(z.u) !== strich.c)) strich.von = null; geist(umfang(z), z); };
      bnd.onpointerup = e => { if (!strich || strich.id !== e.pointerId) return; const z = ziele(e), t = umfang(z), auf = strich.von; strich = null; geist(null); if (!z.drin) return; if (auf) kleben(auf); else stanzen(t); };
      bnd.onpointercancel = () => { strich = null; geist(null); }; bnd.onpointerleave = () => { if (!strich) geist(null); };
      bnd.onkeydown = e => {
        const s = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key], b = w.band, N = n();
        if (s) { e.preventDefault(); if (!zeiger) zeiger = { r: 12, c: mod(zelle(bild.pos) + 3, N), l: 1 }; else if (e.shiftKey && s[1]) zeiger.l = klemme(zeiger.l + s[1], 1, 12); else { zeiger.r = klemme(zeiger.r + s[0], 0, 19); zeiger.c = mod(zeiger.c + s[1], N); }
          /* Läuft das Eisen aus dem Fenster, rückt das Band nach. */
          let x = zeiger.c * b.zelle - bild.pos; x -= round(x / b.L) * b.L; const re0 = (G.x1 - L.leiste) / G.px - b.zelle * 1.1, li0 = (G.x0 - L.leiste) / G.px; if (!laeuft && (x > re0 || x < li0)) { w.pos = bild.pos = mod(bild.pos + (x > re0 ? x - re0 : x - li0), b.L); rascheln(k, k.jetzt + .01, .08, .5); malen(); }
          geist(zeiger); sag(`${NAME[zeiger.r]}, Achtel ${zeiger.c + 1}${treffer(zeiger.r, (zeiger.c + .3) * b.zelle) ? ', gelocht' : ''}.`, 2); }
        else if ((e.key === 'Enter' || e.key === ' ') && zeiger) { e.preventDefault(); const t = treffer(zeiger.r, (zeiger.c + .3) * b.zelle); t ? kleben(t) : stanzen(zeiger); geist(zeiger); }
      };
      bnd.onblur = () => { zeiger = null; geist(null); };
    }
    const druck = e => { e.onkeydown = x => { if (x.key === 'Enter' || x.key === ' ') { x.preventDefault(); if (!x.repeat) e.onclick(); } }; };
    /* Klingende Pfeifen beim Registerwechsel neu ansetzen */
    const umstellen = () => { for (let r = ERSTE_MESSING; r < ZEILEN; r++) if (w.spricht[r]) { const kn = w.knoten(); kn?.tont[r]?.forEach(({ q, g }) => { g.gain.setTargetAtTime(0, k.jetzt, .015); q.stop(k.jetzt + .15); }); w.spricht[r] = 0; } zuletztMaske = -1; };

    const stumm = () => { const kn = w.knoten(); if (kn) kn.tont.forEach((l, r) => { l?.forEach(({ q, g }) => { g.gain.setTargetAtTime(0, k.jetzt, .015); q.stop(k.jetzt + .15); }); kn.tont[r] = null; }); w.spricht.fill(0); w.offen.fill(0); };
    function wechseln(id, still) {
      if (w.band.id !== id || id !== 'eigen') { w.band = laden(id); w.pos = w.band.anfang; }
      vorherBand = null; stumm(); spur = []; bild = { ...bild, pos: w.pos }; weg = 0; zeiger = strich = null; geist(null); if (!still) { einlegen(k, k.jetzt + .01); tempo *= .3; } sagtBis = 0; bandMalen(); malen(); beschriften(); sag(w.band.id === 'probe' ? 'Und so stanzt man selbst.' : grundtext());
    }
    neuKnopf.onclick = () => { baender.eigen = w.band = WEISEN.eigen(); wechseln('eigen'); w.pos = bild.pos = 0; malen(); $('.band').focus({ preventScroll: true }); };

    const treffer = (r, u) => w.band.noten.find(n => { if (n.r !== r) return false; const d = mod(u - n.s + 1.6, w.band.L); return d < n.l + 3.2; });
    const alsNote = ({ r, c, l }) => ({ r, s: c * w.band.zelle + .6, l: l * w.band.zelle - 4.2 });
    function geist(t, p) {
      const v = $('.vorschau'); if (!t) { v.innerHTML = ''; return; }
      const b = w.band, n = alsNote(t), X = G.px; let x = n.s - bild.pos; x -= round(x / b.L) * b.L; if ((x + n.l) * X + L.leiste < G.x0) x += b.L; const xx = L.leiste + x * X, y = G.yZ(t.r), weg0 = p && strich ? strich.von : treffer(t.r, n.s + 1);
      const ty = y < L.fenster[1] + 60 ? y + (p && strich ? 46 : 32) : y - (p && strich ? 34 : 20), tx = klemme(xx + n.l * X / 2, G.x0 + 26, G.x1 - 26), txt = weg0 ? 'zu' : NAME[t.r];
      v.innerHTML = `${re(G.x0, y - L.zeile / 2, G.x1 - G.x0, L.zeile, '#ee6a5f', 0, 'opacity=".22"')}<path d="${lochkette({ s: 0, l: n.l }, X, y.toFixed(1), LOCH / 2 * X)}" transform="translate(${xx.toFixed(1)} 0)" fill="${weg0 ? '#fffef6' : '#c23a2e'}" opacity=".9"/>${re(tx - 20, ty - 13, 40, 24, '#1b1712', 5)}<text x="${tx}" y="${ty + 4.5}" text-anchor="middle" fill="#fff">${txt}</text>`;
    }
    function stanzen({ r, c, l }, leise) {
      const b = w.band, n = alsNote({ r, c, l }), t = k.jetzt + .012, z = min(5, l); for (let i = 0; i < z; i++) hieb(k, t + i * leicht(.058, .12), leicht(i ? .75 : 1, .1));
      /* Überlappende Löcher derselben Zeile gehen im neuen auf; geklebte Flicken darunter verschwinden. */
      b.noten = b.noten.filter(a => !(a.r === r && mod(a.s - n.s + .01, b.L) + a.l <= n.l + .02)); b.flicken = b.flicken.filter(a => !(a.r === r && mod(a.s - n.s + 1, b.L) < n.l + 2)); b.noten.push(n); rastern(b); w.ton(r, t + z * .058 + .03, .16 + .05 * l);
      bandMalen(); beschriften(); if (!leise && !vorherBand) sag(b.liniert ? grundtext() : 'Gestanzt. Diese Weise hat jetzt einen Ton mehr.', 1.600); schnipsel(n);
    }
    function kleben(n) { const b = w.band; b.noten = b.noten.filter(x => x !== n); b.flicken.push(n); rastern(b); rascheln(k, k.jetzt + .01, .16, 1.300); k.stoss({ t: k.jetzt + .16, dauer: .02, freq: 700, q: .8, art: 'rosa', pegel: .2 }); bandMalen(); beschriften(); sag('Zugeklebt.', 1.200); }

    /* ---- Kleinteile in der Luft ---- */
    function schnipsel(n) {
      if (ruhig.matches) return; const f = $('.fall'); let x = n.s - bild.pos; x -= round(x / w.band.L) * w.band.L; const x0 = L.leiste + (x + 1.500) * G.px, y0 = G.yZ(n.r), g = document.createElementNS('http://www.w3.org/2000/svg', 'g'), teile = [...Array(min(6, 1 + round(n.l / 4)))].map((_, i) => ({ vx: leicht(18, 1.500) + 8, vy: -40 - random() * 40, x: i * 8, r: random() * 6 }));
      g.innerHTML = teile.map(() => `<ellipse rx="${LOCH / 2 * G.px}" ry="${LOCH / 2 * G.px}" fill="${P.papier[0]}"/>`).join(''); f.append(g);
      k.bild(s => { teile.forEach((t, i) => { const c = g.children[i]; c.setAttribute('transform', `translate(${(x0 + t.x + t.vx * s + sin(s * 9 + t.r) * 4).toFixed(1)} ${min(L.H - 3, y0 + t.vy * s + 260 * s * s).toFixed(1)}) scale(1 ${(.35 + .65 * abs(cos(s * 11 + t.r))).toFixed(2)})`); }); if (s > 1.700) { g.remove(); return false; } });
    }
    function hutMalen() { const [x, y, ww, h] = L.hut, c = x + ww / 2, u = y + h - 37.500; $('.geld').innerHTML = [...Array(min(geld, 7))].map((_, i) => `<ellipse cx="${c + [-6, 5, -1, 10, -11, 2, -4][i]}" cy="${u + [1, .8, -.3, 0, .2, -1.200, -1.400][i]}" rx="4.200" ry="1.900" fill="${i % 3 ? P.gold[0] : '#c9ced2'}"/>`).join(''); }
    /* Die eigene Münze oder ein Groschen aus dem Fenster, in Papier gewickelt, damit man ihn im Hof wiederfindet */
    function werfen(fenster) {
      const [x, y, ww, h] = L.hut, c = x + ww / 2, u = y + h - 38, f = $('.fall'), g = document.createElementNS('http://www.w3.org/2000/svg', 'g'), voll = geld > 0;
      const da = () => { g.remove(); geld++; hutMalen(); sag(fenster ? 'Ein Groschen aus dem Fenster, in Papier gewickelt.' : 'Danke!', fenster ? 5 : 2); if (!laeuft) k.nach(fenster ? 5 : 2, () => sag(grundtext())); };
      const T = fenster ? .85 : .42; muenze(k, k.jetzt + (ruhig.matches ? .02 : T), fenster ? 1.200 : 1, !fenster || voll);
      if (ruhig.matches) return da();
      g.innerHTML = fenster ? `${pf('M-9-4L-4-9 5-8 10-1 6 8-3 9-10 4z', '#bfe0e0')}${pf('M1-8L5-8 10-1 6 8-3 9 4 1z', '#8dbdc2')}` : `<ellipse rx="6" ry="6" fill="${P.gold[1]}"/><ellipse cx="-.8" cy="-.8" rx="4.800" ry="4.800" fill="${P.gold[0]}"/>`; f.append(g);
      k.bild(s => { const p = s / T; if (p >= 1) { da(); return false; } const yy = fenster ? mische(-30, u, p * p) : u - 78 * (1 - pow(p * 1.62 - .62, 2)) * (p < .38 ? 1 : 1) + (p > .38 ? 0 : 0); g.setAttribute('transform', `translate(${(fenster ? c + 14 * (1 - p) : c + 26 * (1 - p)).toFixed(1)} ${min(u + 2, yy).toFixed(1)}) rotate(${(s * 500).toFixed(0)}) scale(1 ${fenster ? 1 : (.2 + .8 * abs(cos(s * 26))).toFixed(2)})`); });
    }

    /* ---- Vorführung ---- */
    async function vorfuehren() {
      const alt = w.band.id, altPos = w.pos, altReg = w.messing; vorherBand = { id: alt, band: w.band, pos: altPos, messing: altReg };
      const merk = vorherBand, setze = (b, pos) => { stumm(); w.band = b; w.pos = pos; spur = []; bild = { ...bild, pos }; bandMalen(); malen(); beschriften(); };
      if (w.band.id !== 'augustin') einlegen(k, k.jetzt + .01); { const b = WEISEN.augustin(); setze(b, b.anfang); } w.messing = false; beschriften(); sag('Kurbeln pumpt Luft und zieht das Band weiter.'); sagtBis = 0;
      await k.warte(.25); ziel = 1.02; los(); await k.warte(2.750); register(k, k.jetzt + .01, true); w.messing = true; umstellen(); beschriften(); sag('Dazu die offenen Messingpfeifen.');
      await k.warte(1.150); ziel = .82; await k.warte(.35); ziel = 1.080; await k.warte(.9); sag('Zu langsam: Der Wind geht aus.'); ziel = .12; await k.warte(1.250); ziel = 0; await k.warte(.85);
      setze(WEISEN.probe(), 0); w.V = 0; einlegen(k, k.jetzt + .01); sag('Und auf ein leeres Band stanzt du selbst.'); await k.warte(.6);
      for (const [r, c, l] of [[10, 1, 1], [13, 2, 1], [15, 3, 1], [18, 4, 3], [2, 4, 3]]) { stanzen({ r, c, l }, true); await k.warte(l > 1 ? .3 : .24); }
      await k.warte(.15); ziel = 1.050; los(); await k.warte(2.300); ziel = 0; await k.warte(.700);
      vorherBand = null; w.V = w.P = 0; w.messing = merk.messing; stumm(); setze(merk.band, merk.pos); sagtBis = 0; sag(grundtext());
    }
    function ruhe({ eingriff } = {}) {
      griff = null; taste = ziel = tempo = 0; laeuft = false; spur = []; svg.classList.remove('laeuft'); const kur = $('.kurbel'); kur.classList.remove('gefasst'); kur.setAttribute('aria-valuenow', 0); kur.setAttribute('aria-valuetext', 'steht'); strich = null; if (!eingriff) zeiger = null; geist(null); $('.fall').innerHTML = ''; w.neu(eingriff); hand = w.phi; sagtBis = 0; weg = 0;
      if (vorherBand) { const v = vorherBand; vorherBand = null; w.messing = v.messing;
        /* Beim Eingriff bleibt liegen, was unter dem Finger liegt; ein leeres eigenes Band übernimmt das Vorgeführte. */
        if (eingriff) { if (w.band.id === 'probe' && !baender.eigen.noten.length) { baender.eigen = w.band; w.band.id = 'eigen'; w.band.info = WEISEN.eigen().info; } else if (w.band.id === 'probe') w.band.name = 'Vorgeführtes Band'; } else { w.band = v.band; w.pos = v.pos; } }
      bild = { pos: w.pos, V: w.V, P: w.P, m: 0 }; if (!eingriff) bandMalen(); beschriften(); malen(); sag(grundtext());
    }

    new ResizeObserver(stellen).observe(buehne); stellen(); sag(grundtext());
    const sicht = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { sicht.disconnect(); setTimeout(vorrat, 250); } }, { rootMargin: '300px' }); sicht.observe(buehne);
    return { vorfuehren, ruhe };
  }

  Museum.exponat({
    id: 'drehorgel', name: 'Drehorgel', zeit: 'Auf Straßen und in Höfen vom 18. Jahrhundert bis in die 1930er Jahre',
    bedienung: 'Zieh die Kurbel im Kreis: Sie pumpt den Wind und schiebt das Lochband weiter. Leg eine andere Rolle ein, oder nimm das leere Band und stanze deine eigene Melodie.',
    schild: {
      was: 'Eine Orgel auf Rädern, die man mit einer Kurbel spielt. In Berlin und Wien brauchte man dafür eine behördliche Erlaubnis, und in Berlin bekamen Kriegsinvaliden sie oft anstelle einer Pension. Viele Leierkastenleute mieteten das teure Instrument und teilten abends ihre Münzen mit dem Verleiher.',
      ende: 'In Wien zählte man 1838 rund 800 Werkelmänner, 1900 noch 120 und 1958 drei; ab 1930 gab es dort keine neuen Lizenzen mehr. In Berlin hatten Anfang der 1930er Jahre etwa 800 eine Zulassung, dann verboten die Nationalsozialisten das Betteln. Dazu kamen der lautere Straßenverkehr, das Radio und die Schallplatte.',
      klang: 'Die Kurbel treibt Blasebälge an und zieht zugleich das Band über eine Leiste mit zwanzig Bohrungen. Kommt ein Loch darüber, entweicht dort ein Hauch Luft, eine Membran gibt nach und lässt Wind in die Pfeife. Die Holzpfeifen sind oben verschlossen: Sie klingen dadurch eine Oktave tiefer und hohl, denn vor allem die ungeraden Teiltöne bleiben übrig. Geht der Wind aus, sinkt der Ton um fast einen Halbton, bevor er abreißt.'
    },
    quellen: [
      { titel: 'Juliane Schumacher: Er hat den Dreh raus. taz, 22. Januar 2009 (Zulassungen, Kriegsinvaliden, Verleih in Berlin)', url: 'https://taz.de/!742308' },
      { titel: 'Wien Geschichte Wiki: Werkelmann (Zahl der Lizenzen von 1838 bis 1958)', url: 'https://www.geschichtewiki.wien.gv.at/Werkelmann' },
      { titel: 'Wikipedia: Leierkastenmann (Bewilligungen, Miete, Verschwinden in den 1930er Jahren)', url: 'https://de.wikipedia.org/wiki/Leierkastenmann' },
      { titel: 'Wikipedia: Drehorgel (Bauweise, Straßeninstrument seit dem frühen 18. Jahrhundert)', url: 'https://de.wikipedia.org/wiki/Drehorgel' },
      { titel: 'Mella Waldstein: Der Himmel voller Drehorgeln. Museumsmanagement Niederösterreich, PDF (Verleih in Wien, Zögern beim Walzer)', url: 'https://www.noemuseen.at/fileadmin/user_upload/News/Blog_Wunderwerkel_Kamptal/Der_Himmel_voller_Drehorgeln.pdf' },
      { titel: 'J. Elke Ertle: Leierkastenmann of Yore (Münzen, in Papier gewickelt)', url: 'https://walled-in-berlin.com/j-elke-ertle/leierkastenmann-of-yore/' },
      { titel: 'Heinrich Heine: Briefe aus Berlin, zweiter Brief, 16. März 1822', url: 'https://www.textlog.de/heine/essays/briefe-berlin/ii-brief' },
      { titel: 'Hans Beijer: Tragbare 20er Drehorgel, Kapitel 5: Windlade, PDF (Membranventil)', url: 'https://bluemich.net/drehorgel/beijer/deutsche-anleitung/5-windlade.pdf' },
      { titel: 'Wolf-G. Blümich: Temperierung einer 20er Drehorgel, PDF', url: 'https://bluemich.net/drehorgel/drehorgel-stimmen.pdf' },
      { titel: 'Harald M. Müller: Einführung in das Arrangieren für Drehorgeln (Lochgröße, Bandgeschwindigkeit)', url: 'https://www.haraldmmueller.de/arrco_de.html' },
      { titel: 'Hal O’Rourke: 20-Note Organ Scale, Mechanical Music Digest 1999', url: 'https://www.mmdigest.com/Archives/Digests/199910/1999.10.14.05.html' },
      { titel: 'Wikipedia: Gedackt (verschlossene Pfeifen)', url: 'https://de.wikipedia.org/wiki/Gedackt' },
      { titel: 'Colin Pykett: The Physical Modelling of Organ Flue Pipes (Ansprache, sinkender Druck)', url: 'https://www.colinpykett.org.uk/complete-physical-modelling.htm' },
      { titel: 'Wikipedia: Muss i denn (Melodie, Friedrich Silcher 1827)', url: 'https://en.wikipedia.org/wiki/Muss_i_denn' },
      { titel: 'Essener Volksliedsammlung, Nr. F0179: Jungfernkranz (Melodie)', url: 'https://github.com/cuthbertLab/music21/blob/master/music21/corpus/essenFolksong/fink0.abc' }
    ],
    mini: MINI, probe, aufbau
  });
})();
