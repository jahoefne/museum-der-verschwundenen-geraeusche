/* Kohleofen: eiserner Dauerbrandofen mit Glimmerscheiben, um 1920 bis 1960. Ein kleines Modell aus Brennstoff, Luft und Hitze treibt Bild und Klang. */
(() => {
  'use strict';
  const { sin, cos, exp, PI, min, max, abs, sqrt, floor, random, sign } = Math, X = 'kohleofen';
  const klemme = (x, a, b) => max(a, min(b, x)), zufall = (a, b) => a + random() * (b - a), leicht = (x, s = .1) => x * (1 + (random() * 2 - 1) * s);
  const weich = u => u * u * (3 - 2 * u), r1 = x => Math.round(x * 10) / 10, ruhig = matchMedia('(prefers-reduced-motion:reduce)');

  /* ---------- Das Feuer: Brennstoff, Luft und Hitze ---------- */
  /* Zeitraffer: Eine Minute hier entspricht grob einer guten Stunde am echten Ofen. Alle Größen laufen von 0 bis 1. */
  const ART = {
    brikett: { gas: 1, gasrate: .034, brand: .017, zuend: .30, asche: .13, b: 57, h: 26 },
    kohle:   { gas: .7, gasrate: .032, brand: .021, zuend: .36, asche: .15, b: 60, h: 23 },
    holz:    { gas: 1, gasrate: .13, brand: .055, zuend: 1.3, asche: .03, b: 62, h: 13 }
  };
  const SPALTE = [94, 144, 194], ROST = 375, PLATZ = 12;

  function modell() {
    const z = { tuer: 0, luft: .3, lade: 0, rost: .25, kasten: .2, H: .3, E: .34, W: .6, gas: 0, F: .06, glut: .55, bett: .6, holz: 0, dampf: 0, luftig: 0, unten: 0, sperre: 0, stuecke: [] };
    const bettHoch = () => 6 + 16 * z.bett;
    z.neu = (art, spalte, extra) => { const s = { art, s: spalte, m: 1, fl: ART[art].gas, g: 0, x: SPALTE[spalte], y: 0, v: 0, liegt: false, r: 0, w: 0, ...extra }; z.stuecke.push(s); return s; };
    z.hoch = s => ART[s.art].h * (.34 + .66 * s.m);
    /* Zielhöhe jedes Stücks: Glutbett, dann alles, was in der Spalte darunter liegt. */
    z.lager = () => { const h = [0, 0, 0].map(() => ROST - bettHoch() + 4); for (const s of z.stuecke) { s.ziel = h[s.s]; h[s.s] -= z.hoch(s); } return h; };
    z.spalte = x => { const h = z.lager(); let b = 0; for (let i = 1; i < 3; i++) if (Math.abs(SPALTE[i] - x) - (h[i] - h[b]) * .9 < Math.abs(SPALTE[b] - x)) b = i; return b; };
    z.auf = () => klemme(z.tuer / 1.2, 0, 1);
    z.schritt = dt => {
      const auf = z.auf(), durch = (1 - .75 * z.rost) * (1 - .8 * klemme((z.kasten - .8) * 5, 0, 1)), zug = .3 + .7 * z.H;
      const unten = zug * (.012 + .99 * z.luft * (1 - z.lade) + 1.15 * z.lade) * durch, luft = unten + .24 * auf;
      z.unten = unten; z.luftig = luft; z.sperre = max(0, z.sperre - dt);
      const warm = klemme(.62 * z.glut * z.bett + .75 * z.H, 0, 1.2);
      let gas = 0, holz = 0, kalt = 0, brand = 0;
      for (const s of z.stuecke) {
        if (!s.liegt) continue; const A = ART[s.art];
        s.g = klemme(s.g + (A.zuend * warm * (.12 + 1.5 * luft) * (1 - s.g) - .035 * klemme(1 - luft * 9, 0, 1) * s.g) * dt, 0, 1);
        const aus = min(s.fl, A.gasrate * warm * (.6 + s.g) * dt); s.fl -= aus; gas += aus; if (s.art === 'holz') holz += aus * 2.2;
        const weg = A.brand * s.g * (.1 + klemme(luft * 1.5, 0, 1)) * dt; s.m -= weg; brand += weg; z.rost = min(1, z.rost + weg * A.asche); z.bett = min(1, z.bett + weg * .42); kalt += 1 - s.g;
      }
      z.stuecke = z.stuecke.filter(s => s.m > .06);
      /* Gas verbrennt nur, wenn Luft da ist. Der Rest sammelt sich im Feuerraum. */
      gas = gas / max(dt, 1e-4) * 13; const satt = z.glut > .08 || z.H > .15 ? klemme(luft * 2.6 - .1, 0, 1.6) : 0, sofort = min(gas, satt);
      const nach = auf < .1 && luft > .16 ? min(z.gas * .9, satt) : 0;
      z.gas = klemme(z.gas + (gas - sofort) * .17 * (1 - min(1, auf * 6)) * dt - nach * .55 * dt - z.gas * (.012 + 1.5 * auf) * dt, 0, 1);
      const F = max(.14 * z.glut * klemme(luft * 2, 0, 1), klemme((sofort * .85 + nach * 1.5) * (.55 + .45 * min(1, luft * 2.2)), 0, 1.15)); z.F += (F - z.F) * min(1, dt * 1.5);
      z.holz += (klemme(holz / max(dt, 1e-4) * 3, 0, 1) - z.holz) * min(1, dt * 1.2);
      z.bett += (.22 - z.bett) * (.006 + .02 * min(1, luft)) * dt * (z.bett > .22 ? 1 : 3);
      const ziel = klemme(.2 + 1.5 * luft, 0, 1) * (1 - min(.72, .13 * kalt)); z.glut += (ziel - z.glut) * .5 * dt;
      const Q = klemme(.72 * z.F + .42 * z.glut * z.bett * klemme(luft * 2, 0, 1) + 5 * brand / max(dt, 1e-4), 0, 1.12); z.H += (Q * (1 - .25 * auf) - z.H) * .24 * dt;
      const vor = z.E; z.E += (z.H - z.E) * .06 * dt; z.dE = (z.E - vor) / max(dt, 1e-4);
      z.W = klemme(z.W + (.034 * max(0, z.E - .18) - .0022 * z.W) * dt, .2, 1);
      z.dampf += ((z.W >= 1 ? klemme((z.E - .3) * 1.9, 0, 1) : 0) - z.dampf) * min(1, .55 * dt); if (z.dampf < .004) z.dampf = 0;
      if (auf > .1 && z.gas > .22 && z.glut > .05 && !z.sperre) { const wucht = z.gas; z.gas = 0; z.F = 1.15; z.sperre = 2.5; return wucht; }
      return 0;
    };
    return z;
  }

  /* ---------- Klang: Vorrat an kurzen Rissen, Rieseln und langsamen Schwankungen, je Audiokontext einmal gerechnet ---------- */
  const lager = new WeakMap();
  function vorrat(c) {
    let v = lager.get(c); if (v) return v;
    const sr = c.sampleRate, puffer = (s, fn, rate = sr) => { const b = c.createBuffer(1, Math.ceil(s * rate), rate), d = b.getChannelData(0); fn(d, rate); return b; };
    /* Ein Riss: Rauschimpuls durch einen kleinen Resonator. */
    const riss = (d, a, f, tau, p) => { const w = 2 * PI * f / sr, r = exp(-1 / (tau * sr)), k1 = 2 * r * cos(w), k2 = r * r; let y1 = 0, y2 = 0; const n = min(d.length - a, floor(tau * 9 * sr)); for (let i = 0; i < n; i++) { const an = exp(-i / (tau * .35 * sr)), y = (random() * 2 - 1) * an * p * sqrt(1 - r) * 2.2 + k1 * y1 - k2 * y2; y2 = y1; y1 = y; d[a + i] += y; } };
    const norm = (d, p) => { let m = 0; for (const x of d) m = max(m, abs(x)); for (let i = 0; i < d.length; i++) d[i] *= p / (m || 1); };
    const knack = (von, bis, t0, t1, dick) => puffer(.045, d => { const n = 1 + floor(random() * 2.6); for (let i = 0; i < n; i++) riss(d, floor(i * zufall(.001, .007) * sr), von * Math.pow(bis / von, random()), zufall(t0, t1), i ? zufall(.2, .7) : 1); if (dick) riss(d, 0, zufall(170, 330), .006, .8); norm(d, 1); });
    v = {
      fein: Array.from({ length: 9 }, () => knack(2200, 5600, .0002, .0009)),
      mittel: Array.from({ length: 8 }, () => knack(1100, 3400, .0005, .0022)),
      grob: Array.from({ length: 7 }, () => knack(520, 1700, .0012, .005, true)),
      /* Glut: dichtes, sehr leises Ticken mit wenigen lauteren Rissen. */
      glut: puffer(5.3, d => { let t = 0; while ((t += -Math.log(1 - random()) / 34) < 5.25) riss(d, floor(t * sr), zufall(1600, 5200), zufall(.0002, .0009), Math.pow(random(), 5) * .9 + .06); norm(d, 1); }),
      /* Asche rieselt: tausende winzige Körner, anfangs dicht. */
      riesel: puffer(1.7, d => { let t = 0; while ((t += -Math.log(1 - random()) / (1500 * exp(-t * 3.2) + 12)) < 1.65) riss(d, floor(t * sr), zufall(1300, 5000), zufall(.00015, .0005), Math.pow(random(), 3) + .08); norm(d, 1); }),
      schwank: [[.25, 2.2], [1.5, 9]].map(([a, b]) => puffer(8, (d, rate) => { const o = Array.from({ length: 34 }, () => { const f = Math.round(8 * a * Math.pow(b / a, random())) / 8; return [f, random() * 6.283, 1 / Math.pow(f, .4)]; }), s = 40, g = []; for (let i = 0; i <= d.length / s; i++) { let y = 0; for (const [f, p, m] of o) y += m * sin(2 * PI * f * i * s / rate + p); g.push(y); } for (let i = 0; i < d.length; i++) { const j = floor(i / s), u = i % s / s; d[i] = g[j] * (1 - u) + g[j + 1] * u; } norm(d, 1); }, 8000))
    };
    lager.set(c, v); return v;
  }
  const spiele = (k, b, t, pegel, ziel, tempo = 1) => { const c = k.ctx, q = k.merke(c.createBufferSource()), g = c.createGain(); q.buffer = b; q.playbackRate.value = tempo; g.gain.value = pegel; q.connect(g).connect(ziel); q.start(t); return q; };
  const knacks = (k, t, art, pegel, ziel) => { const v = vorrat(k.ctx)[art]; spiele(k, v[floor(random() * v.length)], t, pegel, ziel, zufall(.82, 1.22)); };

  /* Gusseisen klingt dumpf und kurz: Der Graphit im Metall schluckt die Schwingung. Blech klingt heller und länger. */
  const EISEN = { tuer: [[138, .6, .1], [226, .5, .085], [371, .42, .06], [612, .3, .045], [1040, .18, .03], [1730, .1, .018]], rost: [[263, .4, .09], [447, .4, .075], [742, .34, .055], [1190, .26, .04], [2050, .14, .022]] };
  const BLECH = [[212, .3, .16], [387, .32, .2], [655, .3, .22], [1010, .26, .19], [1530, .2, .15], [2380, .13, .11], [3150, .07, .07]];
  const eisen = (k, t, art, p, ziel = k.aus, hell = 1) => k.koerper({ t, pegel: p, streuung: .03, ziel, moden: EISEN[art].map(([f, a, d]) => [f * hell, a, d]) });
  const blech = (k, t, p, ziel = k.aus, hell = 1, kurz = 1) => k.koerper({ t, pegel: p, streuung: .04, ziel, moden: BLECH.map(([f, a, d]) => [f * hell, a, d * kurz]) });

  function klinke(k, t, p = 1) { k.stoss({ t, dauer: .006, freq: 2600, q: 1.2, pegel: .2 * p }); k.koerper({ t, pegel: .2 * p, moden: [[1420, .5, .022], [2360, .35, .016], [880, .4, .03]] }); }
  function tuerZu(k, t, p = 1, raum) {
    for (const z of raum ? [k.aus, raum] : [k.aus]) { eisen(k, t, 'tuer', .62 * p, z); k.stoss({ t, dauer: .03, freq: 420, q: .7, pegel: .5 * p, ziel: z }); }
    k.stoss({ t, dauer: .012, freq: 1700, q: .8, pegel: .24 * p }); klinke(k, t + leicht(.034), .9 * p);
    for (let i = 0; i < 3; i++) k.koerper({ t: t + .05 + i * zufall(.018, .03), pegel: .09 * p * (1 - i * .28), moden: [[leicht(3050), .4, .012], [leicht(1850), .5, .016]] });   // Glimmerscheiben klirren nach
  }
  /* Brennstoff fällt auf Rost und Glut. */
  function poltern(k, t, art, p, raum) {
    const auf = (t, p, h = 1) => { const st = [[205, .55, .05], [430, .5, .034], [860, .32, .02], [1650, .14, .012]].map(([f, a, d]) => [f * h, a, d]); k.koerper({ t, pegel: .55 * p, moden: st, streuung: .06 }); k.stoss({ t, dauer: .012, freq: 900 * h, q: .7, pegel: .3 * p }); };
    if (art === 'brikett') { auf(t, p); eisen(k, t + .001, 'rost', .3 * p, k.aus, .82); if (raum) eisen(k, t, 'rost', .3 * p, raum, .82); const a = zufall(.075, .11); auf(t + a, p * .42, 1.12); eisen(k, t + a, 'rost', .1 * p); auf(t + a + zufall(.05, .08), p * .16, 1.2); }
    else if (art === 'holz') { for (const [d, q] of [[0, 1], [zufall(.05, .08), .5], [zufall(.12, .17), .28]]) k.koerper({ t: t + d, pegel: .42 * p * q, streuung: .05, moden: [[540, .55, .045], [1010, .45, .034], [1720, .28, .02], [2900, .1, .01]] }); eisen(k, t, 'rost', .1 * p); }
    else { const n = 15; for (let i = 0; i < n; i++) { const d = .42 * Math.pow(i / n, 1.25) + random() * .03, q = p * zufall(.25, 1) * (1 - .55 * i / n), h = zufall(.8, 1.7); k.koerper({ t: t + d, pegel: .3 * q, streuung: .1, moden: [[620 * h, .5, .02], [1180 * h, .42, .013], [2300 * h, .2, .007]] }); if (random() < .4) eisen(k, t + d, 'rost', .12 * q); } }
    for (let i = 0; i < 5; i++) knacks(k, t + .03 + random() * .3, 'fein', .12 * p * random(), k.aus);
  }
  function schippen(k, t) { for (let i = 0; i < 17; i++) { const u = i / 17; k.stoss({ t: t + u * .3 + random() * .012, dauer: zufall(.008, .022), freq: zufall(1500, 3400), q: 1.4, pegel: .16 * sin(PI * (u * .8 + .15)) * zufall(.4, 1) }); if (i % 3 === 0) k.koerper({ t: t + u * .3, pegel: .1, streuung: .1, moden: [[760, .5, .018], [1390, .4, .012]] }); } blech(k, t + .02, .07, k.aus, 1.25, .6); }
  const schaufelTock = (k, t, p = 1) => { k.stoss({ t, dauer: .005, freq: 2400, pegel: .14 * p }); blech(k, t, .16 * p, k.aus, 1.32, .8); };
  /* Ein Ruck am Rüttelhebel: Eisen schleift über Eisen und schlägt am Ende an. */
  function ruck(k, t, p, raum) {
    for (let i = 0; i < 5; i++) k.stoss({ t: t - .055 + i * .011 + random() * .004, dauer: .012, freq: zufall(700, 1700), q: 1.1, pegel: .1 * p * zufall(.5, 1) });
    eisen(k, t, 'rost', .62 * p, k.aus, leicht(1, .05)); if (raum) eisen(k, t, 'rost', .4 * p, raum); k.stoss({ t, dauer: .009, freq: 1500, q: .8, pegel: .3 * p });
    for (let i = 0; i < 4; i++) k.stoss({ t: t + .02 + random() * .09, dauer: zufall(.006, .02), freq: zufall(500, 1300), q: 1, pegel: .1 * p * random() });
  }
  function riesel(k, t, p) { spiele(k, vorrat(k.ctx).riesel, t, .3 * p, k.aus, zufall(.85, 1.1)); for (let i = 0; i < 7 * p; i++) k.koerper({ t: t + .06 + Math.pow(random(), 1.5) * .7, pegel: .05 * p * random(), streuung: .1, moden: [[720, .4, .05], [1480, .4, .035], [2600, .2, .02]] }); }
  /* Wärme dehnt das Metall: Guss tickt trocken, das Blechrohr antwortet mit einem kleinen Ton. */
  function ticken(k, t, p, rohr) { if (rohr) { k.koerper({ t, pegel: .16 * p, streuung: .12, moden: [[1180, .4, .07], [2140, .32, .05], [3260, .14, .03], [410, .3, .05]] }); k.stoss({ t, dauer: .003, freq: 3000, pegel: .06 * p }); } else { k.koerper({ t, pegel: .2 * p, streuung: .16, moden: [[930, .45, .014], [1980, .4, .009], [2900, .16, .006]] }); k.stoss({ t, dauer: .002, freq: 2500, pegel: .1 * p }); } }
  /* Verpuffung: Druckwelle, Stichflamme, dann klappert alles, was lose ist. */
  function wumm(k, t, p, raum) {
    const c = k.ctx, r = k.rauschen('braun'), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.Q.value = .8; f.frequency.setValueAtTime(260, t); f.frequency.exponentialRampToValueAtTime(1500, t + .05); f.frequency.exponentialRampToValueAtTime(110, t + .8);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.4 * p, t + .035); g.gain.exponentialRampToValueAtTime(.35 * p, t + .3); g.gain.exponentialRampToValueAtTime(.0001, t + 1.1); r.connect(f).connect(g); g.connect(k.aus); g.connect(raum); r.start(t, random() * 3); r.stop(t + 1.2);
    k.ton({ t, freq: 96, bis: 41, dauer: .42, an: .012, ab: .3, pegel: .42 * p });
    for (let i = 0; i < 9; i++) blech(k, t + .06 + i * zufall(.03, .05) + i * i * .003, .2 * p * Math.pow(.78, i) * zufall(.6, 1), k.aus, i % 2 ? .8 : 1.1, .7);
    for (let i = 0; i < 6; i++) k.koerper({ t: t + .09 + i * zufall(.045, .06), pegel: .15 * p * Math.pow(.74, i), streuung: .03, moden: [[1730, .4, .06], [2880, .3, .05], [3900, .12, .03]] });   // der Kesseldeckel
  }

  /* ---------- Dauerklang des Feuers: Fauchen, Zug an der Luftrosette, Flattern, Glut, Türangel, Kessel ---------- */
  function feuerwerk(k) {
    const c = k.ctx, v = vorrat(c), G = (x, ziel) => { const g = c.createGain(); g.gain.value = x; if (ziel) g.connect(ziel); return g; }, B = (typ, f, q, ziel) => { const b = c.createBiquadFilter(); b.type = typ; b.frequency.value = f; b.Q.value = q; if (ziel) b.connect(ziel); return b; };
    const raum = k.hall('zimmer', .2), aus = G(1, k.aus), send = G(.5, raum); aus.connect(send);
    const alle = [], quelle = (b, ziel, tempo = 1, start = k.jetzt) => { const q = k.merke(c.createBufferSource()); alle.push(q); q.buffer = b; q.loop = true; q.playbackRate.value = tempo; q.connect(ziel); q.start(start, random() * (b.duration - .1)); return q; };
    const [langsam, schnell] = v.schwank, wackel = (b, ziel, tempo) => { const g = G(0); g.connect(ziel); quelle(b, g, tempo); return g.gain; };
    const rauschen = (art, ziel) => { const r = k.rauschen(art); alle.push(r); r.connect(ziel); r.start(k.jetzt, random() * 3.5); return r; };
    /* Fauchen: tiefes Rauschen, dazu die Eigentöne des Rohrs. */
    const hp = B('highpass', 48, .6, aus), gF = G(0, hp), tief = B('lowpass', 210, .5, gF), gR = G(0, hp); rauschen('braun', tief); const mF = wackel(langsam, gF.gain, 1);
    for (const [f, q, p] of [[92, 7, 1], [184, 8, .8], [277, 9, .5]]) { const g = G(p, gR); rauschen('braun', B('bandpass', f, q, g)); } const mR = wackel(langsam, gR.gain, .7);
    /* Zug: Luft, die durch die Rosette pfeift. */
    const gZ = G(0, aus), zf = B('bandpass', 900, 1.1, gZ); rauschen('rosa', zf); const mZ = wackel(schnell, gZ.gain, .6);
    /* Alles aus dem Feuerraum geht durch die Tür: zu klingt es dumpf, offen hell. */
    const tuer = B('lowpass', 2400, .4, aus), gL = G(0, tuer), lf = B('bandpass', 340, .7, gL); rauschen('rosa', lf); const mL = wackel(schnell, gL.gain, 1.2);
    const gG = G(0, tuer); quelle(v.glut, gG, .97);
    /* Türangel: Haften und Gleiten, gehört durch die Platte der Tür. */
    const o = k.merke(c.createOscillator()), gQ = G(0); o.type = 'sawtooth'; o.frequency.value = 300; for (const [f, p] of [[690, .5], [1240, .55], [2050, .3]]) gQ.connect(B('bandpass', f, 9, G(p, aus))); o.connect(gQ); o.start(); alle.push(o); wackel(schnell, o.frequency, 2).value = 26;
    /* Wasser: Dampfblasen fallen in sich zusammen, später brodelt es. */
    const gW = G(0, aus), wf = B('bandpass', 700, 1.1, gW); rauschen('weiss', wf); const mW = wackel(langsam, gW.gain, 1.6), gB = G(0, aus); rauschen('braun', B('bandpass', 310, 1.6, gB)); const mB = wackel(schnell, gB.gain, 1.5);
    let pfeife = null;
    const s = (p, x, tau = .09) => p.setTargetAtTime(x, k.jetzt, tau);
    return {
      raum, tuer, aus,
      stelle(z, quietsch, warn = 1) {
        const auf = z.auf(), zug = klemme(z.unten, 0, 1), fauch = klemme(Math.pow(z.F, .8) * (.25 + zug) + .18 * zug * z.H, 0, 1.25) * (1 - .35 * auf);
        s(gF.gain, .34 * fauch, .16); s(mF, .23 * fauch, .16); s(gR.gain, .58 * fauch * (1 - .5 * auf)); s(mR, .4 * fauch); s(tief.frequency, 210 + 330 * fauch + 200 * auf, .2);
        /* Enger Spalt: wenig Luft, aber schnell, also höher und dünner. */
        const spalt = klemme(z.luft + .6 * z.lade, .02, 1), hz = zug * (.35 + .65 * z.H) * .42 * (1 + .5 * (1 - spalt)); s(gZ.gain, hz * .34); s(mZ, hz * .16); s(zf.frequency, 520 + 900 * Math.pow(1 - spalt, 1.5) + 260 * zug);
        s(tuer.frequency, 2300 + 8700 * auf * auf + 900 * auf, .05); s(gL.gain, .3 * z.F * (.7 + .5 * auf)); s(mL, .2 * z.F * (.7 + .5 * auf)); s(gG.gain, (.05 + .16 * z.glut) * z.glut * (.75 + .6 * auf) * warn);
        s(gQ.gain, quietsch.p, .018); s(o.frequency, quietsch.f, .03);
        const heiss = klemme((z.W - .66) / .26, 0, 1), sing = z.W < 1 ? heiss * heiss * (z.W > .93 ? 1 - (z.W - .93) * 8 : 1) : .3 * z.dampf; s(gW.gain, .05 * sing, .3); s(mW, .02 * sing, .3); s(wf.frequency, 430 + 620 * heiss, .3);
        const brodel = z.W > .96 ? klemme((z.W - .96) * 25, 0, 1) * (.25 + .75 * (z.dampf || 0)) : 0; s(gB.gain, .5 * brodel, .3); s(mB, .5 * brodel, .3);
        const fl = z.floete ? klemme(z.dampf || 0, 0, 1) : 0;
        if (fl > .02 && !pfeife) {
          const a = k.merke(c.createOscillator()), b = k.merke(c.createOscillator()), g = G(0, aus), h = G(.16, g), n = B('bandpass', 1600, 16, G(1.1, g)); a.connect(g); b.connect(h); rauschen('weiss', n); a.frequency.value = 1480; b.frequency.value = 2960; a.start(); b.start(); alle.push(a, b); const am = wackel(schnell, g.gain, 2.4); const w1 = wackel(schnell, a.frequency, 1.7), w2 = wackel(schnell, b.frequency, 1.7); pfeife = { a, b, g, h, n, am, w1, w2 };
        }
        if (pfeife) {                                                    // erst ein fester Ton wie eine angeblasene Flasche, dann steigt er mit dem Dampf
          const f = 1480 + 1300 * Math.pow(klemme((fl - .18) / .82, 0, 1), .85), p = .115 * klemme(fl * 3, 0, 1) * (.55 + .45 * fl); s(pfeife.a.frequency, f, .16); s(pfeife.b.frequency, 2 * f, .16); s(pfeife.n.frequency, f, .16); s(pfeife.g.gain, p, .1); s(pfeife.am, p * (fl < .3 ? .75 : .16), .1); s(pfeife.w1, fl < .3 ? 30 : 11); s(pfeife.w2, fl < .3 ? 60 : 22);
        }
      },
      ende(tau = .5) { aus.gain.setTargetAtTime(0, k.jetzt, tau); for (const q of alle) try { q.stop(k.jetzt + tau * 7); } catch { /* schon still */ } }
    };
  }
  /* Knistern: Risse kommen selten allein. Jeder kann einen Schauer weiterer nach sich ziehen. */
  function knistern(k, von, bis, rate, art, ziel, laut = 1) {
    const starke = []; let t = von;
    while (rate > .05 && (t += -Math.log(1 - random()) / rate) < bis) {
      const u = random(), wucht = Math.pow(random(), 3.2), a = u < .5 ? 'fein' : u < .86 ? 'mittel' : 'grob', p = min(.4, laut * (.05 + .62 * wucht) * (a === 'grob' ? 1.1 : a === 'mittel' ? .85 : .6));
      knacks(k, t, a, p, ziel); if (p > .22) starke.push([t, p]);
      if (random() < art) { let d = 0, q = p; const n = 2 + floor(random() * random() * 11); for (let i = 0; i < n; i++) { d += zufall(.005, .05) * (1 + i * .1); q *= zufall(.62, 1.02); knacks(k, t + d, random() < .65 ? 'fein' : 'mittel', q * .8, ziel); } }
    }
    return starke;
  }

  /* Probe fürs Regal: Tür quietscht, zwei Briketts poltern, Tür zu, das Feuer zieht an und knackt. */
  function probe(k, t) {
    const c = k.ctx, v = vorrat(c), aus = c.createGain(); aus.connect(k.aus); aus.connect(k.hall('zimmer', .16));
    const B = (typ, f, q, ziel) => { const b = c.createBiquadFilter(); b.type = typ; b.frequency.value = f; b.Q.value = q; b.connect(ziel); return b; }, G = ziel => { const g = c.createGain(); g.gain.value = 0; g.connect(ziel); return g; };
    klinke(k, t, .9);
    const o = k.merke(c.createOscillator()), gq = c.createGain(); o.type = 'sawtooth'; gq.gain.setValueAtTime(0, t); for (const [f, p] of [[690, .5], [1240, .55], [2050, .3]]) { const g = G(aus); g.gain.value = p; gq.connect(B('bandpass', f, 9, g)); }
    o.connect(gq); [[.03, 265], [.12, 330], [.22, 300], [.32, 410], [.42, 372]].forEach(([d, f]) => o.frequency.linearRampToValueAtTime(f, t + d)); [[.04, .0], [.1, .11], [.19, .05], [.3, .15], [.4, .04], [.46, 0]].forEach(([d, p]) => gq.gain.linearRampToValueAtTime(p, t + d)); o.start(t); o.stop(t + .5);
    poltern(k, t + .5, 'brikett', .85); poltern(k, t + .76, 'brikett', .66); tuerZu(k, t + 1.16, .7, k.hall('zimmer', .16));
    const kurve = (p, l) => { p.setValueAtTime(l[0][1], t + l[0][0]); for (const [d, x] of l.slice(1)) p.linearRampToValueAtTime(x, t + d); };
    const hp = B('highpass', 48, .6, aus), gf = G(hp), r = k.rauschen('braun'), lp = B('lowpass', 480, .5, gf); r.connect(lp); kurve(gf.gain, [[0, .1], [1.1, .16], [1.35, .22], [2.1, .52], [2.5, .46], [2.95, 0]]); r.start(t, 1); r.stop(t + 3);
    const lfo = k.merke(c.createBufferSource()), lg = c.createGain(); lfo.buffer = v.schwank[1]; lg.gain.value = 0; kurve(lg.gain, [[1, 0], [2, .26], [2.8, 0]]); lfo.connect(lg).connect(gf.gain); lfo.start(t); lfo.stop(t + 3);
    for (const [f, p] of [[92, .8], [184, .75], [277, .55]]) { const g = G(hp), n = k.rauschen('braun'); kurve(g.gain, [[1.1, 0], [2.1, p], [2.5, p], [2.95, 0]]); n.connect(B('bandpass', f, 7, g)); n.start(t, random() * 3); n.stop(t + 3); }
    knistern(k, t + .5, t + 1.15, 13, .3, aus, .5); const dumpf = B('lowpass', 3600, .4, aus); knistern(k, t + 1.25, t + 2.75, 17, .45, dumpf, 1.35);
    return 3;
  }

  /* ---------- Zeichnung. Maße in Zeichnungseinheiten: Der Ofen ist 290 breit, der Boden liegt bei y = 560. ---------- */
  const E = ['#121316', '#1d1f24', '#2b2e35', '#3a3e47', '#525863', '#7b8492'], N = ['#6f777e', '#aeb5b9', '#eef1f1'], R = ['#2f363e', '#46505a', '#63707b', '#93a3ad'], K = ['#1e1815', '#30271f', '#4a3d31', '#6d5b49'], S = ['#21392f', '#35574a', '#4c7565', '#84ab98'], HOLZ = ['#8f6233', '#c79250', '#e8bd7c'], EMAIL = ['#b9b093', '#e6dfc6', '#fbf8ea'], BLAU = ['#1f3a5c', '#34608c'];
  const misch = (a, b, u) => { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * klemme(u, 0, 1)).toString(16).padStart(2, '0')).join(''); };
  const stufen = (l, u) => { const n = l.length - 1, i = min(n - 1, floor(klemme(u, 0, 1) * n)); return misch(l[i], l[i + 1], klemme(u, 0, 1) * n - i); };
  const P = (d, f, x = '') => `<path d="${d}" fill="${f}"${x && ' ' + x}/>`;
  /* Rechteckige Platte mit Lichtkante oben/links und Schatten unten/rechts. */
  const platte = (x, y, w, h, [dunkel, grund, hell], r = 3, s = 4, l = 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${dunkel}"/>` + P(`M${x} ${y + r}a${r} ${r} 0 0 1 ${r}-${r}H${x + w - s}V${y + h - s}H${x + r}a${r} ${r} 0 0 1-${r}-${r}z`, hell) + P(`M${x + l} ${y + l + r}a${r} ${r} 0 0 1 ${r}-${r}H${x + w - s}V${y + h - s}H${x + l}z`, grund);
  const schraube = (x, y, r = 3.4, f = E) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f[1]}"/><circle cx="${x - .5}" cy="${y - .6}" r="${r - .9}" fill="${f[4]}"/><rect x="${x - r * .6}" y="${y - .8}" width="${r * 1.1}" height="1.3" fill="${f[1]}" transform="rotate(-28 ${x} ${y})"/>`;

  /* Das Ofenrohr: aus der Platte hoch, übers Knie nach rechts und in die Wandrosette. */
  function rohr(xe) {
    const C = [266, 78], keil = i => { const a = PI + i * PI / 6, b = a + PI / 6, p = (r, w) => `${r1(C[0] + r * cos(w))} ${r1(C[1] + r * sin(w))}`; return P(`M${p(61, a)}L${p(61, b)}L${p(7, b)}L${p(7, a)}z`, [R[2], misch(R[1], R[2], .55), misch(R[2], R[3], .25)][i]) + P(`M${p(61, a)}L${p(61, b)}L${p(56, b)}L${p(56, a)}z`, R[3]) + P(`M${p(20, a)}L${p(20, b)}L${p(7, b)}L${p(7, a)}z`, R[1]) + P(`M${p(61.5, b)}L${p(58, b - .03)}L${p(7, b - .03)}L${p(7, b)}z`, R[0]); };
    return `<circle cx="${xe + 6}" cy="53" r="43" fill="rgba(0,0,0,.16)"/>` + `<circle cx="${xe}" cy="46" r="43" fill="${R[1]}"/><circle cx="${xe - 1.5}" cy="44.5" r="41" fill="${R[3]}"/><circle cx="${xe}" cy="46" r="38.5" fill="${R[2]}"/>` +
      P(`M266 17H${xe}a27 27 0 0 1 0 54H266z`, R[2]) + P(`M266 17H${xe}a27 27 0 0 1 24 15q-10-9-24-9H266z`, R[3]) + P(`M266 58H${xe + 24}A27 27 0 0 1 ${xe} 71H266z`, R[1]) + P(`M${xe} 17a27 27 0 0 1 0 54q14-10 14-27T${xe} 17z`, R[1]) + P(`M${xe + 8} 19a27 27 0 0 1 0 50q10-9 10-25T${xe + 8} 19z`, R[0]) +
      [312, xe - 34].map(x => `<rect x="${x}" y="15" width="7" height="58" rx="2" fill="${R[1]}"/><rect x="${x}" y="15" width="7" height="9" rx="2" fill="${R[3]}"/><rect x="${x + 5}" y="16" width="2" height="56" fill="${R[0]}"/>`).join('') +
      [0, 1, 2].map(keil).join('') + P('M205 78h54v48h-54z', R[2]) + P('M205 78h5v48h-5z', R[3]) + P('M243 78h16v48h-16z', R[1]) +
      P('M205 78h54v48h-54z', '#c4391c', 'class="rohrglut" opacity="0"') + `<rect x="203" y="92" width="58" height="7" rx="2" fill="${R[1]}"/><rect x="203" y="92" width="9" height="7" rx="2" fill="${R[3]}"/><rect x="203" y="97" width="58" height="2" fill="${R[0]}"/>` +
      `<ellipse cx="232" cy="127" rx="37" ry="8.5" fill="${E[1]}"/><path d="M195 126a37 8.5 0 0 1 74 0a37 6 0 0 0-74 0z" fill="${E[5]}"/><path d="M205 121h54v5a27 5.5 0 0 1-54 0z" fill="${R[1]}"/><path d="M205 121h7v7q-7-1-7-3z" fill="${R[3]}"/>`;
  }

  const FUSS = 'M16 502H64C62 520 46 522 40 533C37 540 42 544 47 549H16C10 545 11 538 16 531C22 521 14 516 16 502z';
  const OEFFNUNG = 'M62 232a16 16 0 0 1 16-16H210a16 16 0 0 1 16 16V386H62z';

  /* Der Korpus ohne bewegliche Teile und ohne Feuer. */
  function korpus() {
    const perlen = Array.from({ length: 17 }, (_, i) => { const x = 49 + i * 12; return `<circle cx="${x}" cy="186" r="4.6" fill="${E[1]}"/><circle cx="${x - .8}" cy="185" r="3.3" fill="${E[4]}"/>`; }).join('');
    const saeule = (x, dunkler) => platte(x, 176, 28, 308, [E[1], dunkler ? E[2] : E[3], E[5]], 4, 4, 2) + [7, 15].map(d => `<rect x="${x + d}" y="204" width="5" height="256" rx="2.5" fill="${E[1]}"/><rect x="${x + d + 3.6}" y="206" width="1.6" height="252" fill="${dunkler ? E[3] : E[4]}"/>`).join('') + platte(x - 2, 178, 32, 14, [E[1], E[2], E[5]], 3, 3, 2) + platte(x - 2, 470, 32, 14, [E[1], E[2], E[4]], 3, 3, 2);
    return P('M284 500L306 549H40L70 505z', 'rgba(0,0,0,.35)') + P('M72 502h22v36h-16q4-18-6-36zM196 502h24q-10 16-6 36h-18z', E[0]) + `<g transform="translate(290 0) scale(-1 1)">${P(FUSS, E[1])}</g>` + P('M276 531c-8-10 0-15-2-29h-9c0 16 8 22 5 34 -2 7-3 10-2 13h6c6-4 5-11 2-18z', E[0]) + P(FUSS, E[2]) + P('M16 502h5c-2 14 6 20 0 29-5 8-6 14 0 18h-5C10 545 11 538 16 531C22 521 14 516 16 502z', E[4]) +
      `<rect x="8" y="160" width="274" height="330" fill="${E[1]}"/>` + P('M8 160H262V490H8z', E[2]) + P('M42 170H248V490H42z', misch(E[1], E[2], .5)) + platte(42, 172, 206, 26, [E[1], E[2], E[4]], 3, 3, 2) + perlen + saeule(10, false) + saeule(252, true) +
      `<rect x="44" y="203" width="202" height="195" rx="18" fill="${E[0]}"/><path d="M50 398V220q0-14 14-14H224q14 0 14 12v-4q0-11-16-11H62q-18 0-18 18V398z" fill="${E[3]}"/>` +
      `<rect x="48" y="401" width="194" height="87" rx="4" fill="${E[0]}"/>` +
      platte(-6, 484, 302, 20, [E[1], E[2], E[5]], 4, 5, 2) + P('M-3 496H290V499H-3z', E[1]) + platte(243, 398, 42, 30, [E[1], E[3], E[5]], 4, 3, 2) + `<rect x="247" y="408" width="34" height="9" rx="4.5" fill="${E[0]}"/>`;
  }
  /* Obere Platte mit Kochstelle. */
  const deckplatte = () => P('M-10 152L14 117H276L300 152z', E[3]) + P('M-10 152L14 117H20L-2 152z', E[5]) + P('M14 117H276L277.5 119H12.6z', E[5]) + P('M262 117h14L300 152H280z', E[2]) + `<ellipse cx="100" cy="135" rx="70" ry="13.5" fill="${E[1]}"/><ellipse cx="100" cy="136" rx="67" ry="12" fill="${E[2]}"/><ellipse cx="100" cy="135.5" rx="67" ry="12.5" class="plattenglut" fill="#b8361a" opacity="0"/><ellipse cx="100" cy="136" rx="46" ry="8" fill="${E[1]}"/>` + platte(-13, 150, 316, 15, [E[1], E[2], E[5]], 4, 5, 2) + P('M-13 158H303V161H-13z', E[1]) + P('M10 165H280V171H10z', E[0]);

  /* Feuertür: Zeichnung in Türmaßen, x = 0 an der Angel, 190 breit. */
  const SCHEIBE = [[25, 238], [74, 228], [123, 238]], scheibe = ([x, y]) => `M${x} 324V${y + 21}a21 ${y === 228 ? 24 : 21} 0 0 1 42 0V324z`;
  const TUER = 'M0 222a16 16 0 0 1 16-16H174a16 16 0 0 1 16 16V386a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8z';
  function tuerAussen() {
    const faecher = Array.from({ length: 7 }, (_, i) => { const w = (i - 3) * 25; return `<g transform="rotate(${w} 95 381)">${P('M95 372C86 360 87 346 95 337C103 346 104 360 95 372z', E[1])}${P('M95 372C86 360 87 346 95 337z', i < 5 ? E[4] : E[3])}</g>`; }).join('');
    const rahmen = SCHEIBE.map(([x, y]) => `<path fill-rule="evenodd" d="M${x - 5} 329V${y + 21}a26 ${y === 228 ? 29 : 26} 0 0 1 52 0V329z${scheibe([x, y])}" fill="${E[1]}"/><path d="M${x - 5} 329V${y + 21}a26 26 0 0 1 15-24l1 3a23 23 0 0 0-13 21V329z" fill="${E[0]}"/><path d="M${x + 42} 324V${y + 21}l3 0V327H${x}l0-3z" fill="${E[5]}"/>`).join('');
    return `<path fill-rule="evenodd" d="${TUER}${SCHEIBE.map(scheibe).join('')}" fill="${E[2]}"/>` + P('M0 222a16 16 0 0 1 16-16H174l-3 3H17A14 14 0 0 0 3 223V390l-3-4z', E[5]) + P('M190 222V386a8 8 0 0 1-8 8H8l-4-4H180a5 5 0 0 0 5-5V214z', E[1]) + rahmen +
      SCHEIBE.map((s, i) => P(scheibe(s), '#7a3a12', 'class="glimmer" fill-opacity=".34"') + `<path d="M${s[0] + 6} ${s[1] + 26}q3-14 14-17l4 0q-12 6-13 20V${290 + i * 6}l-5 8z" fill="#ffe9c4" opacity=".2"/><path d="M${s[0]} ${300 + i * 4}l14 ${8 - i * 3}l-9 ${16 - i * 2}h-5z" fill="#3a1c0c" opacity=".3"/>`).join('') +
      P('M46 383a49 46 0 0 1 98 0z', E[3]) + P('M46 383a49 46 0 0 1 49-46v3a46 43 0 0 0-46 43z', E[5]) + faecher + `<path d="M79 383a16 14 0 0 1 32 0z" fill="${E[1]}"/><path d="M82 383a13 11 0 0 1 26 0z" fill="${E[4]}"/>` + [[14, 222], [14, 380], [176, 380]].map(([x, y]) => schraube(x, y)).join('') +
      [246, 352].map(y => platte(-7, y, 20, 24, [E[0], E[2], E[5]], 3, 3, 2) + `<rect x="-5" y="${y + 8}" width="15" height="2" fill="${E[0]}"/><rect x="-5" y="${y + 15}" width="15" height="2" fill="${E[0]}"/>`).join('');
  }
  const riegel = () => platte(168, 268, 15, 54, [N[0], N[1], N[2]], 4, 3, 2) + schraube(175.5, 275, 2.6, ['', N[0], '', '', N[2]]) + schraube(175.5, 315, 2.6, ['', N[0], '', '', N[2]]) + `<g class="griff"><path d="M171 291h22q8 0 8-8V262q0-6 6-6t6 6v24q0 16-16 16H171z" fill="${N[0]}"/><path d="M171 291h22q8 0 8-8V262q0-6 6-6 -2 2-2 8v20q0 11-10 11H171z" fill="${N[2]}"/>${[0, 1, 2, 3, 4].map(i => `<path d="M200 ${262 + i * 6.2}l14-3v3.4l-14 3z" fill="${N[0]}"/>`).join('')}<circle cx="175.5" cy="296" r="8" fill="${N[0]}"/><circle cx="174.5" cy="295" r="6" fill="${N[1]}"/></g>`;
  const tuerInnen = () => P(TUER, E[1]) + P('M190 222V386a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8l4 3H180a6 6 0 0 0 6-6V212z', E[4]) + `<rect x="13" y="218" width="164" height="164" rx="8" fill="${E[0]}"/><rect x="17" y="222" width="158" height="158" rx="6" fill="#3a3330"/>` + SCHEIBE.map(s => P(scheibe(s), '#6b4a30') + `<path d="M${s[0]} 324V300l42-18V324z" fill="#2c211b"/>`).join('') + `<rect x="17" y="336" width="158" height="9" fill="#262120"/>` + [[28, 358], [95, 362], [162, 358]].map(([x, y]) => schraube(x, y, 4)).join('');

  /* Aschekasten mit Luftrosette, Mitte der Rosette bei 102/455. */
  const ROS = [101, 455];
  function kastenfront() {
    const loch = Array.from({ length: 4 }, (_, i) => { const a = (i * 90 - 22.5) * PI / 180, b = a + PI / 4, q = (r, w) => `${r1(ROS[0] + r * cos(w))} ${r1(ROS[1] + r * sin(w))}`; return `M${q(8, a)}L${q(22, a)}A22 22 0 0 1 ${q(22, b)}L${q(8, b)}A8 8 0 0 0 ${q(8, a)}z`; }).join('');
    return { loch, svg: platte(52, 424, 186, 61, [E[0], E[2], E[5]], 4, 5, 2.5) + P('M56 478H232V481H56z', E[1]) + schraube(60, 433) + schraube(229, 433) + schraube(60, 474) + schraube(229, 474) + platte(141, 436, 82, 37, [E[1], E[3], E[5]], 5, 3, 2) };
  }
  const knopf = (x, y) => `<ellipse cx="${x + 5}" cy="${y + 8}" rx="15" ry="11" fill="${E[1]}"/><circle cx="${x}" cy="${y}" r="13.5" fill="${N[0]}"/><path d="M${x - 13.5} ${y}a13.5 13.5 0 0 1 24-8.5a13 13 0 0 1-19 18.5a13.5 13.5 0 0 1-5-10z" fill="${N[1]}"/><path d="M${x - 9} ${y - 2}a9 9 0 0 1 11-7q-8 3-9 11z" fill="${N[2]}"/>`;

  /* Emaillierter Kessel mit Flöte, steht bei x = 100, y = 142. */
  function kessel() {
    return P('M49 74C42 34 60 10 100 10S158 34 151 74l-8-2C148 40 136 19 100 19S52 40 57 72z', N[0]) + P('M49 74C42 34 60 10 100 10q24 0 38 11-15-8-38-8C64 13 47 36 53 73z', N[2]) + P('M72 9.5Q100 1 128 9.5q6 2 5 8t-7 5Q100 15 74 22.5q-6 1-7-5t5-8z', E[1]) + P('M72 9.5Q100 1 128 9.5q4 1.5 5 4Q100 4 68 14q1-3.3 4-4.5z', E[4]) +
      P('M50 112C34 108 27 92 21 74L8 62l12-9 15 14c5 14 9 21 20 24z', EMAIL[0]) + P('M46 104C36 98 30 88 25 74L11 62l9-7 13 14c5 14 9 21 20 24z', EMAIL[1]) + P('M8 62l12-9 6 5.5-11 9.5z', BLAU[0]) +
      P('M39 126C36 96 50 72 76 66h48c26 6 40 30 37 60 -1 11-7 16-17 16H56c-10 0-16-5-17-16z', EMAIL[0]) + P('M39 126C36 96 50 72 76 66h40c20 8 30 30 27 58 -1 9-6 14-16 18H56c-10 0-16-5-17-16z', EMAIL[1]) + P('M39 126C36 96 50 72 76 66h8C58 76 46 98 47 128c0 7 2 11 6 14 -9-1-13-7-14-16z', EMAIL[2]) + P('M60 116C60 98 68 84 82 77q6-2 5 3 -13 9-15 34 -1 8-6 8t-6-6z', '#fff') + P('M39.5 128h121q-1.5 14-16.5 14H56q-15 0-16.5-14z', BLAU[0]) + P('M39.5 128h108q-3 9-14 14H56q-15 0-16.5-14z', BLAU[1]) +
      `<g class="deckel">` + P('M66 68C68 52 84 46 100 46s32 6 34 22z', EMAIL[0]) + P('M66 68C68 52 84 46 100 46q14 0 22 6 0 10-8 16z', EMAIL[1]) + P('M66 68C68 52 84 46 100 46q-20 5-26 22z', EMAIL[2]) + P('M62 66h76q3 0 3 3t-3 3H62q-3 0-3-3t3-3z', BLAU[0]) + P('M62 66h66v3H59.5q.5-3 2.5-3z', BLAU[1]) + `<circle cx="100" cy="42" r="8" fill="${E[1]}"/><path d="M92.5 41a7.5 7.5 0 0 1 11-6q-7 2-8 10z" fill="${E[4]}"/></g>`;
  }
  /* Flöte: Kappe mit Loch auf der Tülle, Drehpunkt bei 20/56. */
  const floete = () => P('M5 65L22 51l-9-12L-5 53z', N[0]) + P('M5 65l11-9L7 43.5-5 53z', N[1]) + P('M7 65.5L-6 53.5l3-2.2L10 63z', N[2]) + P('M-6 55l-4-6 20-15.5 4.5 5.5z', E[1]) + P('M-10 49l20-15.5 1.5 2L-8 51.5z', E[4]) + `<circle cx="1" cy="45" r="2.6" fill="#000"/><path d="M14 40l8-8 5 5-7 9z" fill="${E[2]}"/><circle cx="25" cy="33" r="6.5" fill="#8f2416"/><circle cx="24" cy="32" r="5" fill="#d2402a"/>`;

  /* Ein Stück Brennstoff, Mitte unten bei 0/0. Die Klassen färbt das Feuer um. */
  const ei = (x, y, w = 0) => `<g transform="translate(${x} ${y}) rotate(${w})"><ellipse rx="12.5" ry="9.5" fill="${K[0]}" class="grund"/><ellipse cx="-1" cy="-1.3" rx="10.8" ry="7.6" fill="${K[1]}" class="flaeche"/><path d="M-10-2.5q3-6 10-6.2q-6 2-7 7z" fill="${K[3]}" class="licht"/></g>`;
  const FORM = {
    brikett: P('M-28.5-20q0-6 6-6H22.5q6 0 6 6V-5q0 5-5 5H-23.5q-5 0-5-5z', K[0], 'class="grund"') + P('M-28.5-20q0-6 6-6H20q5 0 5 5V-7q0 4-4 4H-28.5z', K[1], 'class="flaeche"') + P('M-28.5-20q0-6 6-6H19l3 2.5H-20q-6 0-6 6V-4q-2.5-.5-2.5-2z', K[3], 'class="licht"') + `<rect x="-14" y="-18.5" width="26" height="10.5" rx="5" fill="${K[0]}" class="grund"/><path d="M-9-8h16q5 0 5-5.5l-2 .5q-1 3-4 3H-7z" fill="${K[2]}" class="licht"/>`,
    kohle: ei(-17, -9, -14) + ei(18, -9, 12) + ei(1, -9.5, 4) + ei(-9, -17, 20) + ei(10, -17, -18),
    holz: P('M-31-2L-30-12 27-14 31-3 29 0-29 1z', HOLZ[0], 'class="grund"') + P('M-31-3L-30-12 27-14 24-4z', HOLZ[1], 'class="flaeche"') + P('M-30-12L27-14l-1 2.5L-30-9z', HOLZ[2], 'class="licht"') + P('M-22-6.5l26-1.5v1.2l-26 1.5zM6-10l14-.8v1.2L6-8.8z', HOLZ[0], 'class="grund"')
  };
  const FARBEN = { grund: [[K[0], '#5a1a0c', '#b8300f', '#e6551a'], [HOLZ[0], '#3a1c10', '#a83210', '#e0561c']], flaeche: [[K[1], '#7a220e', '#dd4a14', '#ff8a2b'], [HOLZ[1], '#4c2412', '#d44812', '#ff8f2e']], licht: [[K[3], '#a8401a', '#ff8a2a', '#ffd363'], [HOLZ[2], '#7b3a18', '#ff8f2e', '#ffd86b']] };
  const RISSE = { brikett: 'M-21-15l7 4 5-6 2 1-6 9-9-6zM3-6l6-8 9 2 5-7 1.5 1-5 9-10-2-4 7z', kohle: 'M-24-10l9 3 6-4 1 2-7 5-9-4zM6-9l7 2 8-5 1 2-8 7-8-3z', holz: 'M-26-6l16-3 9 2 20-3v2l-20 4-9-2-16 3z' };

  /* Kohlenschütte, Maße um den Fußpunkt links unten. Die Schaufel steckt zwischen Rückwand und Kohlen. */
  const EIER = [[24, -152, 10], [48, -148, -12], [74, -150, 8], [100, -157, -20], [124, -167, 14], [36, -164, 18], [61, -162, -8], [87, -166, 16], [112, -176, -6], [50, -174, 4], [75, -177, -16], [98, -183, 12], [30, -139, -8], [57, -135, 12], [84, -137, -10], [110, -145, 6], [131, -156, -10]];
  const schuetteHinten = () => P('M4 0H150L176 5 164 12H20z', 'rgba(0,0,0,.22)') + P('M2-146C22-176 92-200 150-184L120-120 20-116z', S[0]) + P('M2-146C22-176 92-200 150-184l-4 4C92-194 26-170 8-143z', S[3]);
  const schuetteVorn = () => EIER.map(e => ei(...e)).join('') + P('M2-146C28-120 104-126 150-184L126-4q-1 4-6 4H30q-5 0-6-4z', S[0]) + P('M2-146C26-122 90-126 128-158L110-4q-1 4-5 4H30q-5 0-6-4z', S[1]) + P('M2-146q8 8 22 12L42-4q1 4 5 4H30q-5 0-6-4z', S[2]) + P('M2-146C28-120 104-126 150-184l-1 9C106-116 30-110 3-140z', S[3]) + P('M20-34H124l-1 7H21z', S[0]) + P('M20-34H112l-1 4H20.5z', S[3]) + P('M46-104q32 10 60-8l-2 6q-28 16-57 8z', N[0]) + P('M46-104q32 10 60-8l-1 3q-28 16-58.5 8z', N[2]) + schraube(45, -103, 4.5) + schraube(107, -112, 4.5);
  /* Schaufel, Ursprung am Griffansatz des Blatts; das Blatt zeigt nach unten. */
  const schaufel = () => P('M-3.5-104h7V4h-7z', E[1]) + P('M-3.5-104h2.5V4h-2.5z', E[4]) + P('M-7-150q0-6 7-6t7 6v44q0 5-7 5t-7-5z', HOLZ[0]) + P('M-7-150q0-6 7-6 3 0 4 1 -1 26-1 53-10 1-10-4z', HOLZ[1]) + P('M-7-150q0-6 7-6 -4 3-4 8v42q-3-1-3-3z', HOLZ[2]) + P('M-22 2q22-10 44 0l3 44q-25 14-50 0z', E[1]) + P('M-22 2q22-10 44 0l1 10q-23-10-46 0z', E[4]) + P('M-17 14q17-7 34 0l2 28q-19 9-38 0z', E[2]);
  const stapelSvg = () => P('M-60 0H64L92 5 80 10H-50z', 'rgba(0,0,0,.22)') + `<g transform="translate(-30 0)">${FORM.brikett}</g><g transform="translate(30 0)">${FORM.brikett}</g><g transform="translate(-30 -26)">${FORM.brikett}</g><g class="oben" transform="translate(30 -26) rotate(-2)">${FORM.brikett}</g>`;
  const scheiteSvg = () => `<g transform="translate(-24 0) rotate(1.5)">${FORM.holz}</g><g transform="translate(29 -1) rotate(-3)">${FORM.holz}</g><g class="oben" transform="translate(0 -13) rotate(3)">${FORM.holz}</g>`;

  const bodenblech = () => P('M290 540L322 560H372L330 540z', 'rgba(0,0,0,.22)') + P('M-34 557L-12 537H304L328 557z', '#8b8781') + P('M-34 557L-12 537H-6L-26 557z', '#b9b4ab') + P('M-12 537H304l2 2H-14z', '#b9b4ab') + P('M-34 557H328v4H-34z', '#5b5752');
  const innenraum = () => `<rect x="62" y="216" width="164" height="172" fill="#1a100c"/>` + P('M84 216H204V366H84z', '#2c1a13', 'class="ruecken"') + Array.from({ length: 5 }, (_, i) => { const y = 236 + i * 27; return `<rect x="84" y="${y}" width="120" height="2.5" fill="#160d0a"/>` + (i % 2 ? [114, 172] : [142]).map(x => `<rect x="${x}" y="${y - 24.5}" width="2.5" height="25" fill="#160d0a"/>`).join(''); }).join('') + P('M62 216H84V366L62 386z', '#21140f', 'class="wange"') + P('M226 216H204V366L226 386z', '#150c09');
  const roststab = () => P('M62 379H226V386H62z', E[1]) + P('M62 379H226V381H62z', E[4]) + Array.from({ length: 11 }, (_, i) => `<path d="M${68 + i * 15} 372h7v9h-7z" fill="${E[2]}"/><path d="M${68 + i * 15} 372h2v9h-2z" fill="${E[4]}"/>`).join('');
  /* Eine Flammenzunge mit Fuß bei x/y. */
  const zunge = (x, y, w, h, s) => `M${r1(x - w)} ${r1(y)}C${r1(x - w * 1.7 - s * .3)} ${r1(y - h * .3)} ${r1(x + w * .25 - s * .9)} ${r1(y - h * .56)} ${r1(x + s)} ${r1(y - h)}C${r1(x + w * .1 - s * .1)} ${r1(y - h * .66)} ${r1(x + w * 1.9 + s * .4)} ${r1(y - h * .42)} ${r1(x + w)} ${r1(y)}Q${r1(x)} ${r1(y + 7)} ${r1(x - w)} ${r1(y)}z`;
  const FLAMME = ['#d8431a', '#ff8a22', '#ffd257'];
  const glutbett = (hoch, art = 0) => { let d = `M60 388V${ROST - hoch * .55}`; for (let i = 0; i < 9; i++) { const x = 60 + i * 21, y = ROST - hoch * (.62 + .38 * sin(PI * (i + .5) / 9)) + (i % 2 ? 3 : 0) + (i % 3 === art ? 2 : 0); d += `L${x + 4} ${r1(y + 2)}L${x + 11} ${r1(y - 2)}L${x + 18} ${r1(y + 1)}`; } return d + 'L228 388z'; };

  const BREIT = { w: 740, ofen: 80, rohr: 556, schuette: [410, 546, 1.16], stapel: [672, 557], scheite: [672, 505] };
  const SCHMAL = { w: 440, ofen: 14, rohr: 364, schuette: [311, 540, .82], stapel: [376, 557], scheite: [376, 505] };
  const HOEHE = 560, WEIT = 1.86, HX = 48, STECKT = [70, -168, -13];           // STECKT: wo und wie schräg die Schaufel in der Schütte steckt

  function aufbau(buehne, k) {
    const fokus = (x, y, w, h, r = 6) => `<rect class="fokus" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`, feld = (x, y, w, h) => `<rect class="feld" x="${x}" y="${y}" width="${w}" height="${h}" fill="transparent"/>`, kf = kastenfront();
    buehne.innerHTML = `<p class="zeile" role="status" aria-live="polite"></p><svg viewBox="0 0 740 ${HOEHE}" role="group" aria-label="Kohleofen mit Kohlenschütte und Wasserkessel">
      <defs><clipPath id="${X}-raum"><path d="${OEFFNUNG}"/></clipPath><clipPath id="${X}-fall"><path d="M54 401H236V560H54z"/></clipPath></defs>
      <g class="ofen">${bodenblech()}${P('M62 557L92 537H226L262 557z', '#ffb765', 'class="schein" opacity="0"')}${korpus()}
        <g clip-path="url(#${X}-raum)">${innenraum()}<path class="schimmer0"/><path class="schimmer1"/><path class="f0" fill="${FLAMME[0]}"/><path class="f1" fill="${FLAMME[1]}"/><path class="f2" fill="${FLAMME[2]}"/><g class="stuecke"></g><path class="bett"/><path class="bett2"/><path class="blau" fill="#6f8fe0"/><path class="v0" fill="${FLAMME[1]}"/><path class="v1" fill="${FLAMME[2]}"/><path class="rauch" fill="#57483c"/><path class="funken" fill="#ffd98a"/></g>
        ${roststab()}<path class="kante" d="M62 232a16 16 0 0 1 16-16H210a16 16 0 0 1 16 16V240a18 18 0 0 0-18-18H82a16 16 0 0 0-16 16V372h-4z" fill="${E[0]}"/>
        ${Array.from({ length: 10 }, (_, i) => `<path d="M${65 + i * 17} 401h8v8l-4 4-4-4z" fill="${E[2]}" class="zahn"/>`).join('')}
        <path class="wanne" fill="${E[0]}"/><path class="asche" fill="#a69c93"/><path class="asche2" fill="#cdc5bc"/><g clip-path="url(#${X}-fall)"><path class="fall" fill="#c9c0b6"/><path class="fallglut" fill="#ff8f3a"/></g>
        <g class="kasten zieh" role="button" tabindex="0" aria-label="Aschekasten herausziehen" aria-pressed="false">${kf.svg}${knopf(182, 455)}${feld(140, 424, 100, 66)}${fokus(140, 430, 88, 50)}
          <g class="rosette zieh" role="slider" tabindex="0" aria-label="Luftrosette" aria-valuemin="0" aria-valuemax="100">${feld(52, 422, 87, 66)}<circle cx="${ROS[0] + 1}" cy="${ROS[1] + 1.5}" r="28.5" fill="${E[0]}"/><circle cx="${ROS[0]}" cy="${ROS[1]}" r="27.5" fill="${E[4]}"/><circle cx="${ROS[0] + .8}" cy="${ROS[1] + .8}" r="26.5" fill="${E[1]}"/><path class="loch" d="${kf.loch}"/>
            <g class="scheibe"><path fill-rule="evenodd" d="M${ROS[0] - 25} ${ROS[1]}a25 25 0 1 0 50 0a25 25 0 1 0-50 0z${kf.loch}" fill="${N[1]}"/><path d="M${ROS[0] - 4.5} ${ROS[1] - 30}h9l1.5 12h-12z" fill="${N[0]}"/><path d="M${ROS[0] - 4.5} ${ROS[1] - 30}h5l1 12h-7.5z" fill="${N[2]}"/></g><path d="M${ROS[0] - 25} ${ROS[1]}a25 25 0 0 1 32-24l-1 2.5a22.5 22.5 0 0 0-28.5 21.5z" fill="${N[2]}"/><path d="M${ROS[0] + 25} ${ROS[1]}a25 25 0 0 1-32 24l1-2.5a22.5 22.5 0 0 0 28.5-21.5z" fill="${N[0]}"/><circle cx="${ROS[0]}" cy="${ROS[1]}" r="6.5" fill="${N[0]}"/><circle cx="${ROS[0] - .8}" cy="${ROS[1] - 1}" r="4.8" fill="${N[2]}"/>${fokus(68, 423, 66, 63, 32)}</g></g>
        <g class="ruettel zieh" role="slider" tabindex="0" aria-label="Rüttelhebel am Rost" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0">${feld(238, 382, 62, 62)}<g class="hebel"><rect x="256" y="406.5" width="16" height="11" rx="3" fill="${E[4]}"/>${knopf(264, 411)}</g>${fokus(241, 388, 50, 48, 24)}</g>
        ${deckplatte()}<g class="rohr"></g>
        <g class="kessel" role="button" tabindex="0" aria-label="Flöte vom Kessel klappen">${feld(-12, 2, 178, 144)}<g class="koerper">${kessel()}<g class="floete">${floete()}</g></g>${fokus(2, 4, 164, 140)}</g><path class="dampf" fill="#fff"/>
        <g class="tuer" role="button" tabindex="0" aria-label="Feuertür öffnen" aria-pressed="false"><path class="blatt" fill="${E[3]}"/><path class="blatt2" fill="${E[5]}"/><g class="innen">${tuerInnen()}</g><g class="aussen">${tuerAussen()}${riegel()}</g>${feld(0, 0, 10, 10)}${fokus(46, 204, 210, 194, 16)}</g>
        <path class="s0" fill="${FLAMME[0]}"/><path class="s1" fill="${FLAMME[1]}"/><path class="s2" fill="${FLAMME[2]}"/><path class="qualm" fill="#4a3f38"/><path class="funken2" fill="#ffd98a"/>
      </g>
      <g class="schuette">${schuetteHinten()}<g class="quelle zieh" data-art="kohle" role="button" tabindex="0" aria-label="Eine Schaufel Eierkohlen auflegen"><g class="schaufel" transform="translate(${STECKT[0]} ${STECKT[1]}) rotate(${STECKT[2]})">${schaufel()}</g>${schuetteVorn()}${feld(10, -300, 130, 215)}${fokus(-2, -200, 156, 204)}</g></g>
      <g class="stapel"><g class="quelle zieh" data-art="brikett" role="button" tabindex="0" aria-label="Ein Brikett auflegen">${stapelSvg()}${feld(-62, -52, 124, 58)}${fokus(-62, -55, 124, 58)}</g></g>
      <g class="scheite"><g class="quelle zieh" data-art="holz" role="button" tabindex="0" aria-label="Ein Stück Anmachholz auflegen">${scheiteSvg()}${feld(-62, -61, 124, 61)}${fokus(-62, -34, 124, 36)}</g></g>
      <g class="hand" visibility="hidden"><g data-art="brikett">${FORM.brikett}</g><g data-art="holz">${FORM.holz}</g><g data-art="kohle">${schaufel()}<g class="ladung" transform="translate(0 42) rotate(-38) scale(.86)">${FORM.kohle}</g></g></g>
    </svg>`;
    const $ = s => buehne.querySelector(s), svg = $('svg'), zeile = $('.zeile'), e = {};
    for (const n of ['ofen', 'schein', 'ruecken', 'wange', 'schimmer0', 'schimmer1', 'f0', 'f1', 'f2', 'stuecke', 'bett', 'bett2', 'blau', 'v0', 'v1', 'rauch', 'funken', 'funken2', 'wanne', 'asche', 'asche2', 'fall', 'fallglut', 'kasten', 'rosette', 'loch', 'scheibe', 'ruettel', 'hebel', 'rohr', 'kessel', 'koerper', 'floete', 'deckel', 'dampf', 'tuer', 'blatt', 'blatt2', 'innen', 'aussen', 'griff', 's0', 's1', 's2', 'qualm', 'schuette', 'schaufel', 'stapel', 'scheite', 'hand', 'plattenglut']) e[n] = $('.' + n);
    const zaehne = [...svg.querySelectorAll('.zahn')], glimmer = [...svg.querySelectorAll('.glimmer')], tuerfeld = e.tuer.querySelector('.feld'), handteile = [...e.hand.children], attr = (n, o) => { for (const a in o) n.setAttribute(a, o[a]); };

    const z = Object.assign(modell(), { floete: true, knopf: 0, griff: 0 });
    z.neu('brikett', 1, { m: .55, fl: .1, g: .8, liegt: true, r: 3 }); z.neu('brikett', 0, { m: .4, fl: 0, g: .75, liegt: true, r: -4 }); z.F = .5; z.lager(); z.stuecke.forEach(s => s.y = s.ziel);
    let L = BREIT, werk = null, anhalten = null, laeuft = false, uhr = 0, tonBis = 0, stellT = 0, tickT = 0, leer = 0, tempo = 1, fahrten = [], zug = null, hand = null, blitz = null, huepf = 0, tuerZiel = null, tuerV = 0, tuerVor = 0, kratz = 0, meldung = null, funken = [], asche = [], puffs = [], geleert = false, demo = false;
    const jetzt = () => k.jetzt + .012, raum = () => werk ? werk.raum : k.hall('zimmer', .2);

    /* ----- Bewegungen auf der Bilduhr ----- */
    function fahre(o, was, ziel, dauer, fertig, kurve = weich) { fahrten = fahrten.filter(f => f.o !== o || f.was !== was); fahrten.push({ o, was, von: o[was], ziel, dauer, t: 0, fertig, kurve }); los(); }
    const halt = (o, was) => { fahrten = fahrten.filter(f => f.o !== o || f.was !== was); };
    function los() { leer = 0; if (!werk) { werk = feuerwerk(k); tonBis = 0; } if (laeuft) return; laeuft = true; tuerVor = z.tuer; anhalten = k.bild((_, d) => { const weiter = bild(min(d, .05)); if (!weiter) laeuft = false; return weiter; }); }

    /* ----- Teile, die etwas auslösen ----- */
    const offen = () => z.tuer > .85;
    function anTuer(neu) {                                                 // die Tür verlässt oder erreicht den Rahmen
      if (neu > .015 && z.tuer <= .015) { klinke(k, jetzt()); e.tuer.setAttribute('aria-pressed', 'true'); e.tuer.setAttribute('aria-label', 'Feuertür schließen'); }
      if (neu <= .015 && z.tuer > .015) { tuerZu(k, jetzt(), klemme(.32 + abs(tuerV) * .16, .3, 1.15), raum()); neu = 0; for (const s of z.stuecke) s.w = 1; e.tuer.setAttribute('aria-pressed', 'false'); e.tuer.setAttribute('aria-label', 'Feuertür öffnen'); }
      z.tuer = neu;
    }
    function tuerAuf(auf, dauer = .8, fertig) { tuerZiel = null; const f = { get w() { return z.tuer; }, set w(x) { anTuer(x); } }; fahrten = fahrten.filter(a => !a.tuer); fahrten.push({ o: f, was: 'w', von: z.tuer, ziel: auf ? WEIT : 0, dauer, t: 0, fertig, tuer: true, kurve: auf ? weich : u => u * u * (1.6 - .6 * u) }); los(); }
    function einwurf(art, x, y, v = 0) {
      if (z.stuecke.length >= PLATZ) { sagen('Mehr passt nicht hinein. Mit so viel Kohle erstickt das Feuer ohnehin.', 5); return false; }
      const s = z.neu(art, z.spalte(klemme(x, 80, 208)), { y: klemme(y, 232, 330), v, r: zufall(-9, 9), rz: zufall(-5, 5) }); s.x0 = klemme(x, 84, 204); s.x = s.x0; stueckBauen(s); los(); return true;
    }
    function ascheFaellt(n, glut) { if (ruhig.matches) n = min(n, 6); for (let i = 0; i < n; i++) asche.push({ x: zufall(62, 230), y: 404 + random() * 4, v: zufall(0, 60), t: -random() * .35, g: random() < glut, a: zufall(1.5, 3.4) }); }
    function schlag(p) {                                                    // Rüttelhebel am Anschlag
      const war = z.rost; ruck(k, jetzt() + .05, p, raum()); z.rost = max(0, z.rost - .17 * p); z.kasten = min(1, z.kasten + .035 * p * (.4 + war)); z.glut = min(1, z.glut + .1 * p * (z.luft + .2)); z.bett = max(.18, z.bett - .012 * p);
      if (war > .04) { riesel(k, jetzt() + .07, .35 + .8 * war * p); ascheFaellt(4 + 26 * war * p, .1 + .35 * z.glut); } for (const s of z.stuecke) { s.w = 1; if (random() < .4) s.r = klemme(s.r + zufall(-4, 4), -10, 10); } spritzen(3 + 5 * p * z.glut, 300, 366, 60); los();
    }
    function spritzen(n, _, y, v) { if (ruhig.matches) return; for (let i = 0; i < n && funken.length < 70; i++) funken.push({ x: zufall(76, 212), y: y - random() * 14, vx: zufall(-26, 26), vy: -zufall(.6, 2) * v, t: zufall(.35, 1.1), a: zufall(1.4, 2.8) }); }
    function ruetteln(n = 4, fertig) { const hin = i => { if (!i) return fahre(z, 'knopf', 0, .14, fertig); fahre(z, 'knopf', i % 2 ? 1 : -1, i === n ? .11 : .17, () => { schlag(leicht(.85, .15)); hin(i - 1); }); }; hin(n); }
    function kastenAuf(auf, fertig) { fahre(z, 'lade', auf ? 1 : 0, .55, fertig); }
    function anLade(neu, vor) {
      if (abs(neu - vor) > .0005) { kratz += abs(neu - vor); while (kratz > .035) { kratz -= .035; k.stoss({ t: jetzt() + random() * .02, dauer: zufall(.01, .028), freq: zufall(900, 2300), q: 1.3, pegel: leicht(.085, .4) }); if (random() < .3) blech(k, jetzt(), .035, k.aus, .9, .5); } }
      if (neu >= .985 && vor < .985) { blech(k, jetzt(), .2, k.aus, .8); eisen(k, jetzt(), 'rost', .16); if (z.kasten > .04 && !geleert) { geleert = true; const voll = z.kasten; riesel(k, jetzt() + .28, .9 + voll); riesel(k, jetzt() + .5, .6 * voll); k.stoss({ t: jetzt() + .3, dauer: .5, freq: 700, bis: 300, q: .6, art: 'rosa', pegel: .16 * voll }); for (let i = 0; i < 3; i++) puffs.push({ x: 150 + zufall(-50, 50), y: 470, r: 10, vx: zufall(-12, 20), vy: -zufall(10, 26), t: 0, d: 1.5, hell: 1 }); fahre(z, 'kasten', 0, .7); sagen('Der Kasten ist leer. Schieb ihn wieder hinein.', 4); } e.kasten.setAttribute('aria-pressed', 'true'); e.kasten.setAttribute('aria-label', 'Aschekasten hineinschieben'); }
      if (neu <= .015 && vor > .015) { eisen(k, jetzt(), 'rost', .34, k.aus, .8); blech(k, jetzt(), .13, k.aus, .8, .6); z.lade = 0; if (meldung?.s.startsWith('Der Kasten')) meldung = null; e.kasten.setAttribute('aria-pressed', 'false'); e.kasten.setAttribute('aria-label', 'Aschekasten herausziehen'); } if (neu < .6) geleert = false;
    }
    function anLuft(neu, vor) {
      kratz += abs(neu - vor) * 1.6; while (kratz > .05) { kratz -= .05; k.stoss({ t: jetzt() + random() * .015, dauer: zufall(.006, .018), freq: zufall(1300, 2900), q: 2, pegel: leicht(.05, .5) }); }
      if ((neu === 0 && vor > 0) || (neu === 1 && vor < 1)) k.koerper({ t: jetzt(), pegel: .22, moden: [[1180, .5, .03], [2050, .34, .02], [540, .35, .035]] }); attr(e.rosette, { 'aria-valuenow': Math.round(neu * 100), 'aria-valuetext': neu < .02 ? 'zu' : neu > .98 ? 'ganz offen' : `${Math.round(neu * 100)} Prozent offen` });
    }
    function luftAuf(ziel, dauer = .7) { fahre(z, 'luft', ziel, dauer); }
    function floeteUm() { z.floete = !z.floete; k.koerper({ t: jetzt(), pegel: .2, moden: [[1640, .5, .06], [2710, .34, .05], [3900, .12, .03]] }); fahre(e, 'fl', z.floete ? 0 : 1, .16); e.kessel.setAttribute('aria-label', z.floete ? 'Flöte vom Kessel klappen' : 'Flöte auf den Kessel klappen'); }
    e.fl = 0;
    function verpuffen(p) { const w = klemme(.45 + p * .8, 0, 1.15); wumm(k, jetzt(), w, raum()); blitz = { t: 0, p: w }; huepf = 1; tonBis = 0; knistern(k, k.jetzt + .2, k.jetzt + 1.2, 22, .5, werk.tuer, .7); if (!ruhig.matches) for (let i = 0; i < 26; i++) funken.push({ x: zufall(90, 200), y: zufall(270, 360), vx: zufall(-190, 150), vy: -zufall(20, 240), t: zufall(.5, 1.4), a: zufall(1.6, 3.2), frei: 1 }); for (let i = 0; i < 6; i++) puffs.push({ x: 144 + zufall(-50, 50), y: zufall(210, 260), r: zufall(9, 17), vx: zufall(-26, 30), vy: -zufall(40, 95), t: -.42 - i * .06, d: 1.9 }); for (const s of z.stuecke) { s.w = 1; s.r = zufall(-10, 10); } sagen('Verpuffung! Drinnen stand Gas, die Tür gab ihm Luft. Nächstes Mal: erst Rosette auf, warten, dann die Tür.', 11); }

    /* ----- Brennstoff in der Hand ----- */
    const ursprung = art => { const [x, y, s = 1] = L[{ brikett: 'stapel', holz: 'scheite', kohle: 'schuette' }[art]]; return art === 'brikett' ? { x: x + 30, y: y - 26, r: -2 } : art === 'holz' ? { x, y: y - 13, r: 3 } : { x: x + STECKT[0] * s, y: y + STECKT[1] * s, r: STECKT[2] }; };
    const obenauf = (art, da) => (art === 'kohle' ? e.schaufel : e[{ brikett: 'stapel', holz: 'scheite' }[art]].querySelector('.oben')).setAttribute('visibility', da ? 'inherit' : 'hidden');
    function nehmen(art) { if (hand) zurueck(true); hand = { art, ...ursprung(art) }; obenauf(art, false); e.hand.querySelector('.ladung').setAttribute('visibility', 'inherit'); if (art === 'kohle') schippen(k, jetzt()); else if (art === 'brikett') { k.stoss({ t: jetzt(), dauer: .05, freq: 1100, q: .8, pegel: .1 }); k.koerper({ t: jetzt(), pegel: .14, moden: [[480, .5, .02], [960, .3, .014]] }); } else k.koerper({ t: jetzt(), pegel: .13, moden: [[690, .5, .03], [1340, .4, .02]] }); los(); }
    function zurueck(sofort) { const h = hand; if (!h) return; const heim = () => { obenauf(h.art, true); if (hand === h) hand = null; }; if (sofort) { fahrten = fahrten.filter(f => f.o !== h); return heim(); } h.leer = true; const u = ursprung(h.art); fahre(h, 'x', u.x, .26); fahre(h, 'r', u.r, .26); fahre(h, 'y', u.y, .28, () => { heim(); h.art === 'kohle' ? schaufelTock(k, jetzt(), .8) : poltern(k, jetzt(), h.art, .16); }); }
    const imMaul = h => { const x = h.x - L.ofen, y = h.y - (h.art === 'kohle' ? -34 : 12); return x > 34 && x < 262 && y > 176 && y < 408; };
    function ablegen(v = 0) {                                               // loslassen: ins Feuer, gegen die Tür oder zurück
      const h = hand; if (!h) return;
      if (!imMaul(h)) return zurueck();
      if (!offen()) { eisen(k, jetzt(), 'tuer', .3); poltern(k, jetzt(), h.art, .2); sagen('Die Tür ist noch zu.', 3); return zurueck(); }
      if (h.art !== 'kohle') { const u = h; if (einwurf(h.art, u.x - L.ofen, u.y, v)) { obenauf(h.art, true); hand = null; } else zurueck(); return; }
      if (z.stuecke.length >= PLATZ) { einwurf('kohle', 0, 0); return zurueck(); }
      fahre(h, 'r', 74, .16, () => { h.leer = true; e.hand.querySelector('.ladung').setAttribute('visibility', 'hidden'); einwurf('kohle', h.x - L.ofen - 30, h.y + 18, v); schaufelTock(k, jetzt() + .03, .7); fahre(h, 'r', 60, .14, () => zurueck()); });
    }
    /* Tippen oder Enter: das Stück fliegt von selbst hinein, die Tür geht vorher auf. */
    function wirf(art, weite) {
      const flug = () => { nehmen(art); const h = hand, u = { ...ursprung(art) }, zx = L.ofen + (weite ?? zufall(100, 190)) + (art === 'kohle' ? 34 : 0), zy = art === 'kohle' ? 262 : 292, f = { u: 0 }; fahrten.push({ o: { set u(p) { h.x = u.x + (zx - u.x) * p; h.y = u.y + (zy - u.y) * p - sin(PI * p) * 90; h.r = u.r + ((art === 'kohle' ? 40 : -14) - u.r) * p; }, get u() { return 0; } }, was: 'u', von: 0, ziel: 1, dauer: demo ? .4 : .46, t: 0, kurve: x => x, fertig: () => ablegen(150) }); los(); };
      if (z.tuer < 1) tuerAuf(true, .7, flug); else flug();
    }

    /* ----- Hinweise über dem Ofen ----- */
    function sagen(s, dauer = 4) { meldung = { s, bis: uhr + dauer }; hinweis(); }
    function hinweis() {
      if (meldung && uhr > meldung.bis) meldung = null;
      const n = z.stuecke.length, s = meldung ? meldung.s : z.gas > .3 && z.tuer < .1 && z.F < .4 ? 'Drinnen steht unverbranntes Gas. Willst du wirklich jetzt die Tür aufreißen?'  : z.gas > .4 && z.tuer < .1 && !demo ? 'Jetzt brennt das Gas im Ofen ab. Warte kurz, dann die Tür.' : z.E > .96 ? 'Der Ofen glüht schon. Dreh die Luft zu.' : z.W >= 1 && z.floete && z.dampf > .1 ? 'Das Wasser kocht. Tipp den Kessel an, dann ist die Flöte still.' : z.kasten > .86 ? 'Der Aschekasten ist voll. Zieh ihn heraus.' : z.rost > .68 ? 'Asche verstopft den Rost. Rüttle rechts am Knopf.' : z.luft < .03 && !z.lade && z.glut < .4 && laeuft ? 'Luft zu, das Feuer schläft ein. Jetzt entsteht Kohlenmonoxid, und das hörst du nicht.' : n > 7 && z.glut < .34 ? 'Das war viel auf einmal. Das Feuer erstickt fast, gib ihm Luft.' : !n && z.F < .2 ? (z.tuer > .8 ? 'Nur noch Glut. Leg Briketts, Kohlen oder Holz auf.' : 'Nur noch Glut. Mach die Tür auf und leg etwas nach.') : !laeuft ? (z.tuer > .8 ? 'Leg Briketts, Kohlen oder Holz auf.' : 'Das Feuer ist klein geworden. Mach die Feuertür auf und leg nach.') : z.tuer > .8 ? (n > 1 ? 'Tür zu, dann zieht der Ofen.' : 'Leg Briketts, Kohlen oder Holz auf.') : z.luft < .5 && z.F < .6 ? 'Dreh an der Luftrosette, dann zieht das Feuer an.' : z.F > .7 ? 'Es zieht. Hör auf das Rohr.' : 'Die Kohlen glühen durch.';
      if (zeile.textContent !== s) zeile.textContent = s;
    }

    /* ----- Ein Bild ----- */
    function bild(dt) {
      uhr += dt;
      for (const f of [...fahrten]) { if (!fahrten.includes(f)) continue; f.t += dt; const u = min(1, f.t / f.dauer); f.o[f.was] = f.von + (f.ziel - f.von) * f.kurve(u); if (u >= 1) { fahrten = fahrten.filter(x => x !== f); f.fertig?.(); } }
      if (tuerZiel !== null) { let n = z.tuer + (tuerZiel - z.tuer) * min(1, dt * 16); if (abs(tuerZiel - n) < .004) n = tuerZiel; anTuer(n); }
      tuerV += ((z.tuer - tuerVor) / max(dt, .004) - tuerV) * .4; tuerVor = z.tuer;
      if (z.lade !== merk.lade) { anLade(z.lade, merk.lade); merk.lade = z.lade; } if (z.luft !== merk.luft) { anLuft(z.luft, merk.luft); merk.luft = z.luft; }
      /* Brennstoff fällt, landet, sackt nach. */
      const vorher = z.stuecke; z.lager();
      for (const s of z.stuecke) {
        if (!s.liegt) { s.v += 1500 * dt; s.y += s.v * dt; const u = klemme((s.y - 232) / max(20, s.ziel - 232), 0, 1); s.x = s.x0 + (SPALTE[s.s] - s.x0) * u; if (s.y >= s.ziel) { s.y = s.ziel; s.liegt = true; s.r = s.rz; poltern(k, jetzt(), s.art, klemme(.35 + s.v / 900, .4, 1.15), raum()); spritzen(5 + 9 * z.glut, 0, 362, 70); if (random() < .8) ascheFaellt(5, .3); for (const o of z.stuecke) if (o !== s) o.w = .6; } }
        else if (abs(s.ziel - s.y) > .3) { s.y += (s.ziel - s.y) * min(1, dt * 5); }
        s.w *= exp(-dt * 9);
      }
      for (let rest = dt * tempo; rest > 0; rest -= .034) { const w = z.schritt(min(rest, .034)); if (w) verpuffen(w); }
      for (const s of vorher) if (!z.stuecke.includes(s)) { s.el?.remove(); for (let i = 0; i < 4; i++) knacks(k, jetzt() + i * zufall(.01, .05), 'grob', .14 * random(), werk.tuer); eisen(k, jetzt(), 'rost', .05); spritzen(8, 0, 360, 60); }

      /* Klang im Vorlauf planen. */
      stellT -= dt; const T = k.jetzt;
      if (stellT <= 0) { stellT = .045; const v = abs(tuerV), s = .5 + .5 * sin(z.tuer * 10.5 + 1.1) * sin(z.tuer * 4.7 + .4); werk.stelle(z, { p: z.tuer > .02 ? min(.5, v * .19) * klemme((s - .28) * 2.2, .08, 1) : 0, f: 255 + 62 * min(v, 4) + 58 * sin(z.tuer * 7) }, leer > 5 ? klemme((9 - leer) / 4, 0, 1) : 1); hinweis(); }
      if (tonBis < T) tonBis = T + .02;
      while (tonBis < T + .15) { const stark = knistern(k, tonBis, tonBis + .08, (.7 * z.glut * klemme(z.H * 3, 0, 1) + 8 * z.F + 11 * z.holz) * (leer > 5 ? 0 : 1), .16 + .3 * z.holz, werk.tuer, .45 + .55 * z.F + .4 * z.holz); if (stark.length) spritzen(2 + stark.length * 3, 0, 340, 80); tonBis += .08; }
      if ((tickT -= dt) <= 0) { const n = abs(z.dE) * (demo ? 90 : 75); if (n > .25) ticken(k, T + .02, zufall(.25, 1) * klemme(.35 + n * .16, 0, .9), random() < .42); tickT = min(4, -Math.log(1 - random()) / max(.05, n)); }

      /* Funken, Asche, Rauch */
      for (const f of funken) { f.t -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += (f.frei ? 330 : -20) * dt; f.vx += zufall(-120, 120) * dt; } funken = funken.filter(f => f.t > 0);
      for (const a of asche) { a.t += dt; if (a.t > 0) { a.v += 700 * dt; a.y += a.v * dt; } } asche = asche.filter(a => a.y < 432 + 40 * z.lade);
      for (const p of puffs) { p.t += dt; if (p.t > 0) { p.x += p.vx * dt; p.y += p.vy * dt; p.r += 24 * dt; } } puffs = puffs.filter(p => p.t < p.d);
      if (blitz && (blitz.t += dt) > .62) blitz = null; huepf *= exp(-dt * 4.5); if (huepf < .01) huepf = 0;
      if (z.dampf > .05 && random() < dt * (3 + 9 * z.dampf)) puffs.push(z.floete ? { x: -2, y: 44, r: 2.5, vx: -zufall(50, 80), vy: -zufall(26, 46), t: 0, d: zufall(.6, .9), dampf: 1 } : { x: 14, y: 58, r: 5, vx: -zufall(16, 34), vy: -zufall(30, 48), t: 0, d: zufall(.9, 1.4), dampf: 1 });
      zeichne();

      const ruhigGenug = !z.stuecke.length && z.F < .1 && !z.dampf && z.H < .3 && !fahrten.length && !zug && !hand && !puffs.length && !blitz && abs(tuerV) < .01; leer = ruhigGenug ? leer + dt : 0;
      if (leer > 9 && tuerZiel === null) { werk.ende(); werk = null; return false; }
      return true;
    }
    const merk = { lade: 0, luft: z.luft };

    /* ----- Zeichnen: nur Attribute ändern, damit ein Zug nie abreißt ----- */
    function stueckBauen(s) { const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.innerHTML = FORM[s.art] + `<path d="${RISSE[s.art]}" fill="#ffe08a" class="riss" opacity="0"/>`; e.stuecke.append(g); s.el = g; s.f = ['grund', 'flaeche', 'licht'].map(c => [...g.querySelectorAll('.' + c)]); s.riss = g.lastElementChild; }
    const flackern = (i, t) => ruhig.matches || !laeuft ? .62 + .3 * sin(i * 2.4) : .62 + .24 * sin(t * 7.3 + i * 2.1) * sin(t * 3.1 + i) + .16 * sin(t * 12.7 + i * 4.2);
    const punkte = l => l.map(p => `M${r1(p.x)} ${r1(p.y)}h${r1(p.a)}v${r1(p.a)}h${-r1(p.a)}z`).join('');
    const wolke = p => { const r = p.r, y = p.y, x = p.x; return `M${r1(x - r)} ${r1(y)}a${r1(r)} ${r1(r * .82)} 0 1 1 ${r1(r * 2)} 0a${r1(r)} ${r1(r * .82)} 0 1 1${r1(-r * 2)} 0z`; };
    let farbT = 0, zahl = 0;
    function zeichne() {
      const t = uhr, F = laeuft ? z.F : max(z.F * .55, .62 * klemme(z.glut * 1.6 - .2, 0, 1)), auf = z.auf(), hoch = 6 + 16 * z.bett, glut = z.glut, hell = klemme(max(F * .9, glut * (.3 + .5 * z.bett)), 0, 1); zahl++;
      /* Tür: Drehung um die linke Angel, Tiefe rückt nach unten. */
      const c = cos(z.tuer), s = sin(z.tuer), dick = 11, vorn = c > 0, m = (dx, dy) => `matrix(${c.toFixed(4)} ${(s * .2).toFixed(4)} 0 1 ${r1(HX + dx)} ${r1(dy)})`, dx = -dick * s, dy = dick * .2 * (c - 1), px = HX + 190 * c, py = 38 * s;
      attr(e.aussen, { visibility: vorn && c > .015 ? 'inherit' : 'hidden', transform: m(dx, dy) }); attr(e.innen, { visibility: !vorn && c < -.015 ? 'inherit' : 'hidden', transform: m(0, 0) }); if (vorn) e.griff.setAttribute('transform', `rotate(${r1(-z.griff * 26)} 175.5 296)`);
      const kante = s > .01; attr(e.blatt, { d: kante ? `M${r1(px)} ${r1(218 + py)}L${r1(px + dx)} ${r1(218 + py + dy)}V${r1(388 + py + dy)}L${r1(px)} ${r1(388 + py)}z` : 'M0 0' }); attr(e.blatt2, { d: kante ? `M${r1(px + dx)} ${r1(218 + py + dy)}h1.8V${r1(388 + py + dy)}h-1.8z` : 'M0 0' });
      { const l = min(HX - 4, px + dx - (vorn ? 0 : 14)), r = max(HX + 14, px + (vorn ? 20 * c + 6 : 0)); attr(tuerfeld, { x: r1(vorn && z.tuer < .3 ? HX - 4 : l - (abs(c) < .4 ? 22 : 0)), y: 204, width: r1(max(46, r - l + (abs(c) < .4 ? 30 : 0))), height: r1(196 + py) }); }
      attr(e.schein, { opacity: r1(auf * hell * .8 * 10) / 10 });
      /* Feuerraum */
      if (!(zahl % 3) || !laeuft) {
        const rk = stufen(['#22140e', '#4a2414', '#8f3f18', '#c9641f'], hell); attr(e.ruecken, { fill: rk }); attr(e.wange, { fill: misch(rk, '#140b07', .45) });
        /* Widerschein der Glut auf der Rückwand, in zwei flachen Stufen. */
        const sh = 26 + 74 * hell, bogen = (b, h) => `M${144 - b} 380V${r1(368 - h * .45)}Q${144 - b * .55} ${r1(368 - h)} 144 ${r1(368 - h)}T${144 + b} ${r1(368 - h * .45)}V380z`; attr(e.schimmer0, { d: bogen(82, sh * 1.5), fill: misch(rk, '#e8641c', .16 + .34 * hell) }); attr(e.schimmer1, { d: bogen(74, sh * .82), fill: misch(rk, '#ff9a3c', .22 + .5 * hell) });
        attr(e.bett, { d: glutbett(hoch), fill: stufen(['#241612', '#6b200f', '#c03d12', '#f0681f'], glut) }); attr(e.bett2, { d: glutbett(hoch * .62, 1), fill: stufen(['#2e1a13', '#97300f', '#f0701e', '#ffb545'], glut) }); attr(e.loch, { fill: stufen(['#1a0f0b', '#7a2610', '#e8641c', '#ffb347'], klemme(glut * .75 + F * .3, 0, 1) * (.35 + .65 * z.bett)) }); zaehne.forEach((n, i) => n.setAttribute('fill', misch(E[2], '#d2491a', klemme((glut - .25) * z.bett * (.8 + .3 * sin(i * 2.7)), 0, .85))));
        const gl = misch('#5f2c10', '#ffb04a', hell); glimmer.forEach(n => attr(n, { fill: gl, 'fill-opacity': r1((.42 - .14 * hell) * 100) / 100 })); attr(e.plattenglut, { opacity: r1(klemme((z.E - .62) * 1.5, 0, .55) * 100) / 100 }); e.rohrglut?.setAttribute('opacity', r1(klemme((z.E - .8) * 2.4, 0, .5) * 100) / 100);
      }
      z.lager(); const spitze = [0, 0, 0].map(() => ROST - hoch + 4); for (const p of z.stuecke) if (p.liegt) spitze[p.s] = min(spitze[p.s], p.y - z.hoch(p));
      let f0 = '', f1 = '', f2 = '', v0 = '', v1 = '', bl = '';
      if (F > .02) for (let i = 0; i < 7; i++) {
        const x = 78 + i * 22, j = klemme(Math.round((x - 94) / 50), 0, 2), fuss = min(ROST - 4, spitze[j] + 16), h = F * (78 + 128 * flackern(i, t)) * (.72 + .5 * sin(PI * (i + .5) / 7)), w = 13 + 7 * F, sw = laeuft && !ruhig.matches ? (sin(t * 4.1 + i * 1.7) * 8 + sin(t * 9.3 + i * 2.9) * 4) * (.4 + .6 * F) + auf * -4 : sin(i * 2.2) * 8; if (h < 4) continue;
        f0 += zunge(x, fuss + 6, w, h, sw); f1 += zunge(x, fuss + 6, w * .7, h * .7, sw * .8); f2 += zunge(x, fuss + 5, w * .4, h * .42, sw * .6); if (i % 2) { const h2 = h * .34; v0 += zunge(x + 6, 374, w * .62, h2, -sw * .5); v1 += zunge(x + 6, 374, w * .34, h2 * .55, -sw * .4); }
      }
      const blau = klemme((glut - .55) * 3, 0, 1) * klemme(1.1 - F * 2.6, 0, 1) * klemme(z.luftig * 3, 0, 1); if (blau > .05) for (let i = 0; i < 7; i++) bl += zunge(80 + i * 21, ROST - hoch * .7, 7, blau * (12 + 18 * flackern(i + 3, t * .7)), sin(t * 3 + i) * 2);
      attr(e.f0, { d: f0 }); attr(e.f1, { d: f1 }); attr(e.f2, { d: f2 }); attr(e.v0, { d: v0 }); attr(e.v1, { d: v1 }); attr(e.blau, { d: bl, opacity: .75 });
      for (const p of z.stuecke) {
        if (!p.el) stueckBauen(p); const q = laeuft && !ruhig.matches ? sin(t * 46 + p.s) * p.w * 1.6 : 0; p.el.setAttribute('transform', `translate(${r1(p.x + q)} ${r1(p.y)}) rotate(${r1(p.r)}) scale(${(.72 + .28 * p.m).toFixed(3)} ${(.34 + .66 * p.m).toFixed(3)})`);
        if (!(zahl % 5) || p.neu === undefined) { p.neu = 1; const o = p.art === 'holz' ? 1 : 0, u = klemme(p.g * (.86 + .1 * glut), 0, 1); ['grund', 'flaeche', 'licht'].forEach((n, i) => { const f = misch(stufen(FARBEN[n][o], u), '#9a8b80', klemme((.35 - p.m) * 1.1, 0, .3)); p.f[i].forEach(x => x.setAttribute('fill', f)); }); p.riss.setAttribute('opacity', r1(klemme(p.g * 1.3 - .3, 0, .9) * 10) / 10); }
      }
      /* Unverbranntes Gas steht von oben her dunkel im Feuerraum. */
      if (z.gas > .02) { const y = 216 + 150 * Math.pow(z.gas, .7), a = laeuft && !ruhig.matches ? t : 0; attr(e.rauch, { d: `M60 212H228V${r1(y + 6 * sin(a * 1.3))}Q206 ${r1(y + 20 + 8 * sin(a * 1.7))} 184 ${r1(y)}T140 ${r1(y + 4 * sin(a))}T100 ${r1(y)}T60 ${r1(y + 5 * sin(a * 1.1 + 2))}z`, opacity: r1(klemme(z.gas * 1.5, 0, .86) * klemme(1.15 - F, .15, 1) * 100) / 100 }); } else attr(e.rauch, { d: 'M0 0' });
      attr(e.funken, { d: punkte(funken.filter(f => !f.frei)) }); attr(e.funken2, { d: punkte(funken.filter(f => f.frei)) });
      /* Aschekasten, Rosette, Hebel */
      const zu = 46 * z.lade, voll = z.kasten; attr(e.kasten, { transform: `translate(0 ${r1(zu)})` }); attr(e.wanne, { d: zu > 1 ? `M56 426H234L238 ${r1(427 + zu)}H52z` : 'M0 0' });
      if (zu > 2) { const u = 428 + zu, h = 3 + 15 * voll; attr(e.asche, { d: voll > .02 ? `M62 ${r1(u)}Q70 ${r1(u - h - 4)} 104 ${r1(u - h - 6)}T168 ${r1(u - h * 1.3 - 6)}T228 ${r1(u)}z` : 'M0 0' }); attr(e.asche2, { d: voll > .02 ? `M78 ${r1(u - h * .7)}Q96 ${r1(u - h - 5)} 116 ${r1(u - h - 5)}T168 ${r1(u - h * 1.3 - 5)}Q150 ${r1(u - h * .8 - 2)} 118 ${r1(u - h * .7 - 2)}z` : 'M0 0' }); } else { attr(e.asche, { d: 'M0 0' }); attr(e.asche2, { d: 'M0 0' }); }
      attr(e.fall, { d: punkte(asche.filter(a => !a.g)) }); attr(e.fallglut, { d: punkte(asche.filter(a => a.g)) }); attr(e.scheibe, { transform: `rotate(${r1((z.luft - 1) * 45)} ${ROS[0]} ${ROS[1]})` }); attr(e.hebel, { transform: `translate(${r1(z.knopf * 13)} 0)` });
      /* Kessel, Dampf, Stichflamme */
      const koch = ruhig.matches || !laeuft ? 0 : klemme((z.W - .9) * 9, 0, 1) * .8 + (z.dampf || 0) * .9, zit = koch ? sin(t * 61) * koch * .7 : 0; attr(e.koerper, { transform: `translate(${r1(huepf && !ruhig.matches ? sin(t * 50) * huepf * 2 : 0)} ${r1(huepf && !ruhig.matches ? -abs(sin(t * 21)) * huepf * 9 : 0)})` }); attr(e.deckel, { transform: `translate(0 ${r1(-abs(zit) - (huepf && !ruhig.matches ? abs(sin(t * 27)) * huepf * 12 : 0))})` }); attr(e.floete, { transform: `rotate(${r1(e.fl * 98)} 25 50)` });
      attr(e.dampf, { d: puffs.filter(p => p.dampf && p.t > 0).map(p => wolke({ ...p, r: p.r * min(1, (p.d - p.t) / p.d * 2) })).join(''), opacity: .8 }); attr(e.qualm, { d: puffs.filter(p => !p.dampf && !p.hell && p.t > 0).map(p => wolke({ ...p, r: p.r * min(1, (p.d - p.t) * 1.6) })).join(''), opacity: .82 });
      if (blitz) { const b = Math.pow(sin(PI * min(1, blitz.t / .62)), .6) * blitz.p, w = ruhig.matches ? 0 : sin(t * 38) * 7, lohe = (g, a) => `M${r1(108 + 6 * a)} 392C${r1(60 - 74 * b * g)} ${r1(372 + 16 * b)} ${r1(22 - 66 * b * g)} ${r1(330 + w)} ${r1(42 - 40 * b * g)} ${r1(276 - 60 * b * g)}C${r1(66 - 10 * b * g)} ${r1(290)} ${r1(62)} ${r1(230 - 60 * b * g)} ${r1(96 + w)} ${r1(196 - 116 * b * g)}C${r1(112)} ${r1(230 - 40 * b)} ${r1(140 - w)} ${r1(196 - 60 * b * g)} ${r1(166 + w)} ${r1(168 - 104 * b * g)}C${r1(176)} ${r1(220 - 20 * b)} ${r1(208)} ${r1(226 - 40 * b * g)} ${r1(236 + 34 * b * g)} ${r1(206 - 54 * b * g)}C${r1(238 + 40 * b * g)} ${r1(290)} ${r1(256 + 30 * b * g)} ${r1(330 - w)} ${r1(182 - 6 * a)} 392Q144 ${r1(402 - 5 * a)} ${r1(108 + 6 * a)} 392z`; attr(e.s0, { d: lohe(1, 0) }); attr(e.s1, { d: lohe(.62, 2) }); attr(e.s2, { d: lohe(.2, 4) }); } else for (const n of ['s0', 's1', 's2']) attr(e[n], { d: 'M0 0' });
      /* Hand */
      if (hand) { e.hand.setAttribute('visibility', 'visible'); handteile.forEach(n => n.setAttribute('visibility', n.dataset.art === hand.art ? 'inherit' : 'hidden')); e.hand.setAttribute('transform', `translate(${r1(hand.x)} ${r1(hand.y)}) rotate(${r1(hand.r)})${hand.art === 'kohle' ? ` scale(${L.schuette[2]})` : ''}`); } else { e.hand.setAttribute('visibility', 'hidden'); handteile.forEach(n => n.setAttribute('visibility', 'hidden')); }
    }

    /* ----- Zeiger und Tastatur ----- */
    const ort = x => new DOMPoint(x.clientX, x.clientY).matrixTransform(svg.getScreenCTM().inverse());
    function greifen(el, start) {
      el.addEventListener('pointerdown', x => { if (x.button || zug) return; x.stopPropagation(); const p = ort(x), h = start(p); if (!h) return; el.setPointerCapture(x.pointerId); zug = { id: x.pointerId, el, h, p, alt: p, zeit: performance.now(), weit: false, v: 0 }; los(); });
      el.addEventListener('pointermove', x => { if (!zug || zug.el !== el || x.pointerId !== zug.id) return; const q = ort(x); if (!zug.weit && Math.hypot(q.x - zug.p.x, q.y - zug.p.y) < 5) return; const d = max(.004, (performance.now() - zug.zeit) / 1000); zug.v += ((q.y - zug.alt.y) / d - zug.v) * .5; zug.zeit = performance.now(); const erst = !zug.weit; zug.weit = true; zug.h.zieh?.(q, zug.alt, zug.p, erst); zug.alt = q; los(); });
      const ende = x => { if (!zug || zug.el !== el || x.pointerId !== zug.id) return; const g = zug; zug = null; g.weit ? g.h.los?.(g) : x.type === 'pointerup' ? g.h.tipp?.() : g.h.los?.(g); los(); }; el.addEventListener('pointerup', ende); el.addEventListener('pointercancel', ende);
    }
    const taste = (el, enter, pfeil) => el.addEventListener('keydown', x => { if (x.target !== el) return; if (x.key === 'Enter' || x.key === ' ') { x.preventDefault(); if (!x.repeat) { los(); enter(); } } else { const r = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[x.key]; if (r && pfeil) { x.preventDefault(); los(); pfeil(r, x.repeat); } } });
    const klappen = () => { fahre(z, 'griff', 1, .1, () => fahre(z, 'griff', 0, .3)); tuerAuf(z.tuer < .5, .8); };
    greifen(e.tuer, () => { const c0 = cos(z.tuer); return { zieh(q, _, p) { fahrten = fahrten.filter(f => !f.tuer); if (z.tuer < .02) z.griff = 1; fahre(z, 'griff', 0, .4); tuerZiel = klemme(Math.acos(klemme(c0 + (q.x - p.x) / 165, -1, 1)), 0, WEIT); }, los() { const zu = z.tuer < .3 || (tuerV < -1.6 && z.tuer < 1.2); tuerZiel = null; if (zu) tuerAuf(false, .22); }, tipp: klappen }; }); taste(e.tuer, klappen);
    greifen(e.kasten, () => { const l0 = z.lade; return { zieh(q, _, p) { halt(z, 'lade'); z.lade = klemme(l0 + (q.y - p.y) / 52, 0, 1); }, los() { if (z.lade < .3) kastenAuf(false); }, tipp: () => kastenAuf(z.lade < .5) }; }); taste(e.kasten, () => kastenAuf(z.lade < .5));
    const winkel = q => Math.atan2(q.y - ROS[1] - 46 * z.lade, q.x - L.ofen - ROS[0]);
    greifen(e.rosette, () => ({ zieh(q, a) { halt(z, 'luft'); let d = winkel(q) - winkel(a); d -= 2 * PI * Math.round(d / (2 * PI)); z.luft = klemme(z.luft + klemme(d, -.5, .5) / (PI / 4), 0, 1); }, los() {}, tipp: () => luftAuf(z.luft > .5 ? 0 : 1) })); taste(e.rosette, () => luftAuf(z.luft > .5 ? 0 : 1), r => { const f = fahrten.find(f => f.o === z && f.was === 'luft'); luftAuf(klemme(Math.round((f ? f.ziel : z.luft) * 10 + r) / 10, 0, 1), .16); });
    greifen(e.ruettel, () => { const k0 = z.knopf; let seite = 0; return { zieh(q, a, p) { halt(z, 'knopf'); const n = klemme(k0 + (q.x - p.x) / 15, -1, 1); z.knopf = n; if (abs(n) > .92 && sign(n) !== seite) { seite = sign(n); schlag(klemme(.45 + abs(q.x - a.x) * .05, .5, 1.1)); } else if (abs(n) < .3) seite = 0; }, los() { fahre(z, 'knopf', 0, .16); }, tipp: () => ruetteln(4) }; }); taste(e.ruettel, () => ruetteln(4), (r, w) => { if (w && fahrten.some(f => f.was === 'knopf')) return; fahre(z, 'knopf', r, .1, () => { schlag(leicht(.8)); fahre(z, 'knopf', 0, .13); }); });
    greifen(e.kessel, () => ({ tipp: floeteUm })); taste(e.kessel, floeteUm);
    svg.querySelectorAll('.quelle').forEach(el => { const art = el.dataset.art; greifen(el, () => { let dx = 0, dy = 0; return { zieh(q, _, p, erst) { if (erst) { nehmen(art); dx = art === 'kohle' ? 14 : 0; dy = art === 'kohle' ? -34 : 12; } if (!hand) return; hand.x = q.x + dx; hand.y = q.y + dy; hand.r = art === 'kohle' ? 38 : klemme((q.x - p.x) * .05, -14, 14); }, los(g) { ablegen(klemme(g.v, 0, 900)); }, tipp: () => { if (!hand || hand.leer) wirf(art); } }; }); taste(el, () => { if (!hand || hand.leer) wirf(art); }); });

    /* ----- Aufstellung: breit nebeneinander, auf dem Telefon die Kohlen rechts vor der Schütte ----- */
    function stellAuf() {
      const n = buehne.clientWidth > 0 && buehne.clientWidth <= 480 ? SCHMAL : BREIT; if (e.rohr.childNodes.length && n === L) return; L = n; if (hand) zurueck(true);
      svg.setAttribute('viewBox', `0 0 ${L.w} ${HOEHE}`); e.ofen.setAttribute('transform', `translate(${L.ofen} 0)`); e.rohr.innerHTML = rohr(L.rohr); e.rohrglut = e.rohr.querySelector('.rohrglut'); for (const t of ['schuette', 'stapel', 'scheite']) { const [x, y, s = 1] = L[t]; e[t].setAttribute('transform', `translate(${x} ${y}) scale(${s})`); } zeichne();
    }

    function ruhe() {
      anhalten?.(); anhalten = null; werk?.ende(.03); fahrten = []; if (hand) zurueck(true); zug = null; tuerZiel = null; tuerV = 0; laeuft = false; werk = null; demo = false; tempo = 1; blitz = null; huepf = 0; funken = []; asche = []; puffs = []; meldung = null; leer = 0;
      z.knopf = 0; z.griff = 0; if (z.tuer < .3) { z.tuer = 0; attr(e.tuer, { 'aria-pressed': 'false', 'aria-label': 'Feuertür öffnen' }); } if (z.lade < .3) z.lade = 0; e.fl = z.floete ? 0 : 1; z.W = min(z.W, .9); z.dampf = 0; z.F = min(z.F, .8); merk.lade = z.lade; merk.luft = z.luft; z.lager(); for (const s of z.stuecke) if (!s.liegt) { s.liegt = true; s.x = SPALTE[s.s]; s.y = s.ziel; } hinweis(); zeichne();
    }

    async function vorfuehren() {
      for (const s of z.stuecke) s.el?.remove(); Object.assign(z, { tuer: 0, luft: .25, lade: 0, rost: .7, kasten: .3, H: .34, E: .45, W: .84, gas: 0, F: .1, glut: .62, bett: .6, holz: 0, floete: true, stuecke: [] }); ruhe(); demo = true; tempo = 1.5; merk.luft = z.luft; z.neu('brikett', 1, { m: .4, fl: 0, g: .8, liegt: true, r: 4 }); z.lager(); z.stuecke[0].y = z.stuecke[0].ziel;
      los(); await k.warte(.25); sagen('Tür auf und nachlegen: Holz, Briketts, eine Schaufel Kohlen.', 9); klappen(); await k.warte(.95);
      for (const [a, x] of [['holz', 104], ['brikett', 178], ['kohle', 112]]) { wirf(a, x); await k.warte(a === 'kohle' ? 1.05 : .62); }
      wirf('brikett', 146); await k.warte(.75); tuerAuf(false, .62); await k.warte(.95);
      sagen('Am Rost rütteln, damit die Asche fällt und Luft durchkommt.', 9); ruetteln(4); await k.warte(1.05); sagen('Luftrosette auf: Jetzt zieht der Ofen.', 2.6); luftAuf(1, .8); fahre(z, 'E', .92, 3.4); fahre(z, 'W', 1, 2.1); await k.warte(4.4);
      floeteUm(); await k.warte(.75); sagen('Luft zu, das Feuer kommt zur Ruhe.', 5); luftAuf(0, .5); tempo = 3; fahre(z, 'E', .3, .9); await k.warte(.75); werk?.ende(.12); await k.warte(.55);
      z.luft = .3; floeteStill(); ruhe();
    }
    const floeteStill = () => { z.floete = true; z.W = .8; z.gas = 0; z.glut = max(z.glut, .5); };

    stellAuf(); hinweis(); anLuft0(); new ResizeObserver(stellAuf).observe(buehne);
    function anLuft0() { attr(e.rosette, { 'aria-valuenow': Math.round(z.luft * 100), 'aria-valuetext': `${Math.round(z.luft * 100)} Prozent offen` }); }
    return { vorfuehren, ruhe };
  }

  /* ---------- Kleine Ansicht für das Regal: dieselben Formen, Tür zu, Feuer hinter den Scheiben ---------- */
  function mini() {
    const kf = kastenfront(), id = `${X}-m-raum`;
    return `<svg viewBox="0 0 240 200" aria-hidden="true"><defs><clipPath id="${id}"><path d="${OEFFNUNG}"/></clipPath></defs><path d="M34 200L44 193H214L228 200z" fill="rgba(0,0,0,.22)"/><g transform="translate(28 .4) scale(.3565)">${korpus()}
      <g clip-path="url(#${id})"><rect x="60" y="214" width="170" height="176" fill="#7c3416"/>${[0, 1, 2].map(j => P([[92, 1], [146, 1.12], [198, .94]].map(([x, h]) => zunge(x, 380, 30 * [1, .7, .4][j], 158 * h * [1, .72, .44][j], 6)).join(''), FLAMME[j])).join('')}</g>
      <g>${kf.svg}${knopf(182, 455)}<circle cx="101" cy="455" r="27" fill="${N[1]}"/><path d="${kf.loch}" fill="#e8641c"/><circle cx="101" cy="455" r="6.5" fill="${N[2]}"/></g>${knopf(264, 411)}${deckplatte()}${rohr(424)}${kessel()}${floete()}<g transform="translate(48 0)">${tuerAussen()}${riegel()}</g>
      <g transform="translate(364 552) scale(1.12)">${schuetteHinten().replace(/<path[^>]*rgba[^>]*>/, '')}<g transform="translate(70 -168) rotate(-13)">${schaufel()}</g>${schuetteVorn()}</g></g></svg>`;
  }

  Museum.exponat({
    id: X, name: 'Kohleofen', zeit: 'Allein in Berlin 1990 noch in über 400.000 Wohnungen',
    bedienung: 'Mach die Feuertür auf, leg Briketts, Kohlen oder Holz hinein und dreh unten an der Luftrosette. Rüttle rechts am Knopf, wenn Asche den Rost verstopft, und tipp den Kessel an, wenn er pfeift.',
    schild: {
      was: 'Er heizte das Zimmer, in dem er stand, und wollte dafür bedient werden: Kohlen aus dem Keller holen, nachlegen, Asche wegtragen. Zwei Autorinnen der Stuttgarter Zeitung erinnern sich, dass zu Hause abends Briketts in Zeitungspapier gewickelt wurden, damit die Glut bis zum Morgen hielt. 1978 hatten in der Bundesrepublik noch gut acht Millionen Wohnungen Ofenheizung, nicht alle davon mit Kohle.',
      ende: 'Fernwärme und Gas lösten ihn ab, im Westen Berlins seit den frühen 1970ern, im Osten vor allem nach 1990. Damals standen in über 400.000 Berliner Wohnungen Kohleöfen, 2005 waren es noch etwa 40.000. Vermissen muss man die Gefahr nicht: Fehlt der Glut Luft, entsteht Kohlenmonoxid, und dieses Gas sieht, riecht und hört man nicht.',
      klang: 'Heiße Luft steigt im Rohr auf und zieht frische durch die Rosette nach: Je mehr das Feuer bekommt, desto lauter faucht es. Holz knistert, weil Wasser darin zu Dampf wird und die Zellen sprengt. Gusseisen klingt dumpf, denn der Graphit im Metall dämpft die Schwingung, und in der Wärme dehnt es sich und knackt. Im Kessel fallen Dampfblasen im kühleren Wasser rauschend zusammen, bis der Dampf durch zwei Löcher strömt und die Flöte pfeift.'
    },
    quellen: [
      { titel: 'Umweltatlas Berlin: Überwiegende Heizungsarten 2005 (Zahl der Kohleöfen 1990 und 2005)', url: 'https://www.berlin.de/umweltatlas/energie/gebaeudewaerme/2005/einleitung/' },
      { titel: 'Statistisches Jahrbuch 1981, Schaubild: Bewohnte Wohnungen 1978 nach Art der Beheizung (PDF)', url: 'https://digi.bib.uni-mannheim.de/fileadmin/statjahrb/514402342_1981/pdf/514402342_0215.pdf' },
      { titel: 'Freilichtmuseum Roscheider Hof: Füll- und Regulierofen mit drei Glimmerscheiben, Vorbild für die Zeichnung', url: 'https://rlp.museum-digital.de/object/89789' },
      { titel: 'Stuttgarter Zeitung: Wie bei uns früher geheizt wurde (Erinnerungen, Briketts in Zeitungspapier)', url: 'https://www.stuttgarter-zeitung.de/lokales/stuttgart/wie-bei-uns-frueher-geheizt-wurde-ofendienst-heizgeiz-und-oelkanne-was-wir-als-kinder-uebers-heizen-lernten-78965837.html' },
      { titel: 'Bedienungsanleitung eines Kaminofens für Holz und Briketts: Verpuffung, Rütteln, Nachlegen (PDF)', url: 'https://image.hagebau.de/pdf/1000000000143563.pdf' },
      { titel: 'Bedienungsanleitung eines Dauerbrandofens: Rüttelhebel, Aschekasten, Braunkohlenbriketts (PDF)', url: 'https://media.hornbach.de/hb/ownersmanual/as.47008236.pdf' },
      { titel: 'hausjournal.net: Kamingeräusche (Zug im Schornstein, Knacken durch Wärmedehnung)', url: 'https://www.hausjournal.net/kamin-geraeusche' },
      { titel: 'wissenschaft.de: Kohlenmonoxid entsteht bei Sauerstoffmangel', url: 'https://wissenschaft.de/artikel/kohlenmonoxid-die-unsichtbare-gefahr' },
      { titel: 'MSD Manual: Kohlenmonoxidvergiftung', url: 'https://www.msdmanuals.com/de/heim/verletzungen-und-vergiftung/vergiftung/kohlenmonoxidvergiftung' },
      { titel: 'web.de: Warum knistert ein Holzfeuer?', url: 'https://web.de/magazine/wissen/wissenschaft-technik/knistert-holzfeuer-16726034' },
      { titel: 'hausjournal.net: Eigenschaften von Grauguss (Dämpfung durch Graphit)', url: 'https://www.hausjournal.net/grauguss-eigenschaften' },
      { titel: 'wissenschaft.de: Warum kocht Wasser laut?', url: 'https://wissenschaft.de/artikel/warum-kocht-wasser-laut' },
      { titel: 'University of Cambridge: How the kettle got its whistle', url: 'https://www.cam.ac.uk/research/news/how-the-kettle-got-its-whistle' },
      { titel: 'Maker Portal: Acoustic Signature of a Tea Kettle (gemessen: 1500 bis 3000 Hz)', url: 'https://makersportal.com/blog/2017/9/24/acoustic-signature-of-a-tea-kettle' },
      { titel: 'Andy Farnell: Designing Sound, Practical 11, Fire (Aufbau des Feuerklangs)', url: 'https://mitp-content-server.mit.edu/books/content/sectbyfn/books_pres_0/8375/designing_sound.zip/practical11.html' }
    ],
    mini: mini(), probe, aufbau
  });
})();
