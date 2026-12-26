/* Handkaffeemühle: hölzerne Schoßmühle mit Stahltrichter, Kegelmahlwerk, Stellhebel und Schublade. */
(() => {
  'use strict';
  const X = 'kaffeemuehle', zufall = (a = 0, b = 1) => a + Math.random() * (b - a), klemme = (x, a, b) => Math.max(a, Math.min(b, x)), misch = (a, b, u) => a + (b - a) * u;
  const reihe = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)), eins = l => l[Math.floor(Math.random() * l.length)];
  const BOGEN = Math.PI / 180, NEIGUNG = 0.33;                               // Blick leicht von oben: Tiefe erscheint auf ein Drittel verkürzt

  /* ---------- Klang: vorgerechnete Brüche, Zähne und Aufschläge, dazu ein Holzkasten als Resonanzkörper ---------- */
  const lager = new WeakMap(), kaesten = new WeakMap();
  const merk = (ctx, name, fn) => { const l = lager.get(ctx) || lager.set(ctx, {}).get(ctx); return l[name] || (l[name] = fn()); };
  function puffer(ctx, sek, fn) { const b = ctx.createBuffer(1, Math.ceil(sek * ctx.sampleRate), ctx.sampleRate); fn(b.getChannelData(0), ctx.sampleRate); return b; }
  /* Gedämpfte Eigentöne [Hz, Pegel, Sekunden bis -60 dB] und ein Knacks aus Rauschen */
  function schlag(d, sr, t, pegel, moden, rausch = 0, rdauer = 0.001) {
    const o = Math.max(0, Math.round(t * sr));
    for (const [f, p, ab] of moden) { const w = 2 * Math.PI * f / sr, a = Math.exp(-6.9 / (ab * sr)); let e = pegel * p; for (let i = 0; o + i < d.length && e > 2e-5; i++) { d[o + i] += e * Math.sin(w * i) * Math.min(1, i / 4); e *= a; } }
    if (rausch) { let v = 0, e = pegel * rausch; const a = Math.exp(-1 / (rdauer * sr)); for (let i = 0; o + i < d.length && e > 2e-5; i++) { const x = Math.random() * 2 - 1; d[o + i] += e * (x - 0.7 * v); v = x; e *= a; } }
  }
  const KLANG = {
    /* Eine geröstete Bohne bricht: feine Vorläufer, der Bruch selbst, dann Nachbrüche der Splitter */
    bruch: ctx => reihe(16, () => puffer(ctx, 0.075, (d, sr) => {
      const haupt = zufall(0.003, 0.011), tief = zufall(330, 720);
      for (let i = 0; i < 3; i++) schlag(d, sr, zufall(0, haupt), zufall(0.05, 0.2), [[zufall(1500, 3800), 0.6, 0.006]], 0.5, 0.0004);
      schlag(d, sr, haupt, 0.8, [[tief, 0.7, 0.03], [tief * zufall(1.9, 2.4), 0.6, 0.018], [zufall(1700, 2900), 0.45, 0.009]], 0.75, zufall(0.0006, 0.0016));
      for (let i = 0, x = haupt, q = 0.55, n = zufall(3, 9); i < n; i++) { x += zufall(0.0015, 0.009); q *= zufall(0.55, 0.98); schlag(d, sr, x, q, [[zufall(900, 3600), 0.6, 0.008]], 0.5, 0.0005); }
    })),
    splitter: ctx => reihe(18, () => puffer(ctx, 0.03, (d, sr) => {
      for (let i = 0, x = 0, q = 0.7, n = 1 + Math.floor(Math.random() * 3); i < n; i++) { schlag(d, sr, x, q, [[zufall(700, 1500), 0.45, 0.012], [zufall(1700, 3900), 0.6, 0.007]], 0.55, 0.0005); x += zufall(0.002, 0.008); q *= zufall(0.4, 0.9); }
    })),
    korn: ctx => reihe(12, () => puffer(ctx, 0.035, (d, sr) => {             // Weizen: kleiner, härter, heller
      schlag(d, sr, 0.0005, 0.8, [[zufall(1900, 2700), 0.7, 0.012], [zufall(3100, 4400), 0.5, 0.008], [zufall(480, 700), 0.3, 0.02]], 0.6, 0.0004);
      for (let i = 0, x = 0, n = zufall(1, 4); i < n; i++) { x += zufall(0.001, 0.006); schlag(d, sr, x, zufall(0.1, 0.4), [[zufall(2200, 4600), 0.6, 0.006]], 0.5, 0.0003); }
    })),
    zahn: ctx => reihe(10, () => puffer(ctx, 0.07, (d, sr) => schlag(d, sr, 0, 0.6, [[zufall(1130, 1190), 0.35, 0.05], [zufall(1880, 1960), 0.6, 0.06], [zufall(2900, 3020), 0.5, 0.045], [zufall(4150, 4350), 0.22, 0.028]], 0.35, 0.0004))),
    blech: ctx => reihe(8, () => puffer(ctx, 0.16, (d, sr) => { schlag(d, sr, 0, 0.6, [[zufall(840, 900), 0.4, 0.13], [zufall(1620, 1780), 0.6, 0.11], [zufall(2500, 2800), 0.5, 0.08], [zufall(3700, 4100), 0.25, 0.05]], 0.4, 0.0006); schlag(d, sr, zufall(0.02, 0.05), 0.15, [[1700, 0.6, 0.07], [2650, 0.5, 0.05]], 0.3, 0.0004); })),
    tock: ctx => reihe(8, () => puffer(ctx, 0.04, (d, sr) => { schlag(d, sr, 0, 0.7, [[zufall(520, 760), 0.6, 0.02], [zufall(1250, 1750), 0.6, 0.012], [zufall(2200, 2900), 0.3, 0.007]], 0.5, 0.0006); schlag(d, sr, zufall(0.007, 0.018), 0.2, [[zufall(900, 1900), 0.6, 0.01]], 0.4, 0.0004); })),
    /* Splitter zwischen den Zähnen: lose Folge winziger Brüche mit sehr ungleichen Pegeln, kein Rauschen */
    mahlgut: ctx => puffer(ctx, 2.3, (d, sr) => {
      for (let i = 0; i < 520; i++) schlag(d, sr, zufall(0, 2.28), Math.min(0.9, 0.05 / Math.pow(Math.random() + 0.004, 0.62)), [[zufall(420, 1100), 0.6, 0.012], [zufall(1200, 2900), 0.45, 0.006]], 0.4, 0.0005);
    }),
    /* Stahl schleift auf Stahl: Rauschen, dessen Hüllkurve ruckt */
    schaben: ctx => puffer(ctx, 1.7, (d, sr) => { let h = 0, z = 0; for (let i = 0; i < d.length; i++) { if (Math.random() < 260 / sr) z = Math.pow(Math.random(), 2.5); h += (z - h) * 0.004; d[i] = (Math.random() * 2 - 1) * (0.12 + h) * Math.min(1, i / 400, (d.length - i) / 400); } })
  };
  const klangvorrat = (k, art) => merk(k.ctx, art, () => KLANG[art](k.ctx));

  function kasten(k) {
    const bus = k.aus; let b = kaesten.get(bus);
    if (!b) {
      const c = k.ctx, g = v => { const x = c.createGain(); x.gain.value = v; return x; }, tp = c.createBiquadFilter(), hp = c.createBiquadFilter(), holz = c.createConvolver(), weich = c.createWaveShaper();
      holz.buffer = merk(c, 'holz', () => puffer(c, 0.14, (d, sr) => { schlag(d, sr, 0, 1, [[172, 0.5, 0.1], [247, 0.9, 0.12], [358, 1, 0.1], [512, 0.8, 0.085], [703, 0.65, 0.07], [948, 0.45, 0.05], [1310, 0.3, 0.035], [1790, 0.2, 0.02]], 0.25, 0.003); }));
      tp.type = 'lowpass'; tp.frequency.value = 6200; tp.Q.value = 0.5; hp.type = 'highpass'; hp.frequency.value = 150;
      weich.oversample = '2x'; weich.curve = Float32Array.from({ length: 1025 }, (_, i) => { const x = (i / 512 - 1) * 2, a = Math.abs(x); return Math.sign(x) * (a < 0.3 ? a : 0.3 + 0.36 * Math.tanh((a - 0.3) / 0.36)); });      // laute Brüche werden rund statt spitz
      b = { ein: g(1), stahl: g(1) }; const hohl = g(1.25), dumpf = g(0.4), ende = g(0.95);
      b.ein.connect(tp); b.stahl.connect(tp); b.ein.connect(holz); b.stahl.connect(dumpf).connect(holz); holz.connect(hohl).connect(ende); tp.connect(ende); tp.connect(k.hall('zimmer', 0.09));
      ende.connect(hp).connect(weich).connect(bus); kaesten.set(bus, b);
    }
    return b;
  }
  function spiele(k, art, t, pegel, { tempo = 1, weg = 'ein' } = {}) {
    const q = k.merke(k.ctx.createBufferSource()), g = k.ctx.createGain(); q.buffer = eins(klangvorrat(k, art)); q.playbackRate.value = tempo; g.gain.value = pegel; q.connect(g).connect(kasten(k)[weg]); q.start(t);
  }
  /* Etwas fällt in den Trichter: auf blankem Stahl klingt es, auf Bohnen nicht mehr. fuell 0…1 */
  function landen(k, t, fuell, art = 'bohne') {
    const p = zufall(0.35, 1), hoch = art === 'weizen' ? 1.5 : art === 'stein' ? 1.2 : 1;
    if (Math.random() > fuell * 1.5) spiele(k, 'blech', t, 0.34 * p * (art === 'stein' ? 1.8 : art === 'weizen' ? 0.6 : 1), { tempo: zufall(0.93, 1.08) * misch(1, 0.92, fuell), weg: 'stahl' });
    spiele(k, 'tock', t, 0.42 * p * (art === 'weizen' ? 0.7 : 1), { tempo: zufall(0.85, 1.2) * hoch });
  }
  function holz(k, t, pegel, hoch = 1) {                                     // Holz auf Holz
    const ziel = kasten(k).ein; k.stoss({ t, dauer: 0.012, freq: 1300 * hoch, q: 0.7, pegel: 0.5 * pegel, ziel });
    k.koerper({ t, pegel: 0.55 * pegel, ziel, moden: [[208 * hoch, 0.8, 0.09], [391 * hoch, 0.7, 0.07], [742 * hoch, 0.45, 0.04], [1420 * hoch, 0.25, 0.02]] });
  }

  /* ---------- Mahlwerk: Es rechnet in Winkeln, nicht in Sekunden. Darum klingt schnelles Kurbeln dicht und langsames nach einzelnen Bohnen. ---------- */
  const ZAEHNE = 32, TEIL = 360 / ZAEHNE;
  const STUFEN = [                                                           // grob bis fein: Bohnen je Umdrehung, Splitter je Bohne, Widerstand in Grad, Tonlage, Stahl auf Stahl
    { rate: 3.3, splitter: 5, zug: 3, hoch: 0.8, stahl: 0.5 }, { rate: 2.7, splitter: 7, zug: 4.2, hoch: 0.9, stahl: 0.65 }, { rate: 2.2, splitter: 9, zug: 5.5, hoch: 1, stahl: 0.85 },
    { rate: 1.7, splitter: 12, zug: 7, hoch: 1.12, stahl: 1.05 }, { rate: 1.3, splitter: 15, zug: 9, hoch: 1.25, stahl: 1.35 }];
  function mahlwerk(k, haus) {
    const zahnpegel = reihe(ZAEHNE, () => zufall(0.45, 1.2));                // jeder Zahn klingt bei jeder Umdrehung gleich, aber anders als sein Nachbar
    const w = { phi: 0, soll: 0, v: 0, mu: 0, naechste: 0, plan: [], kaffee: 0, mehl: 0, grad: 2, rate: 0, klemmt: false, zurueck: 0, druck: 0, ruck: 15, dauer: null };
    w.last = () => 1 - Math.exp(-(w.kaffee + w.mehl) * 0.65);
    const plane = (a, art, p, s = 0) => { let i = w.plan.length; while (i && w.plan[i - 1].a > a) i--; w.plan.splice(i, 0, { a, art, p, s }); };
    function packen() {
      const art = haus.nimm(), S = STUFEN[w.grad], a = w.mu; if (!art) return;
      if (art === 'stein') { plane(a + zufall(8, 20), 'stein', 1, 1e9); return; }
      const n = S.splitter * zufall(0.7, 1.35);
      if (art === 'weizen') { for (let i = 0; i < 3; i++) plane(a + zufall(3, 70), 'korn', zufall(0.4, 0.9), S.zug * zufall(0.4, 1.4)); w.mehl += 1; }
      else { plane(a + zufall(3, 14), 'bruch', zufall(0.55, 0.95) * (Math.random() < 0.2 ? 1.45 : 1), S.zug * zufall(0.6, 1.8)); if (Math.random() < 0.6) plane(a + zufall(15, 75), 'bruch', zufall(0.2, 0.55), S.zug * zufall(0.2, 0.9)); w.kaffee += 1; }
      for (let i = 0; i < n; i++) { const u = Math.pow(Math.random(), 1.4); plane(a + 14 + u * 380, 'splitter', misch(0.5, 0.13, u) * Math.pow(zufall(0.25, 1), 1.5), Math.random() < 0.2 ? S.zug * 0.5 : 0); }
    }
    function brechen(e, t) {
      const S = STUFEN[w.grad], schwung = klemme(0.75 + w.v / 1600, 0.7, 1.3);
      if (e.art === 'splitter') spiele(k, 'splitter', t, 0.8 * e.p * schwung, { tempo: S.hoch * zufall(0.8, 1.25) });
      else spiele(k, e.art, t, (e.art === 'korn' ? 0.5 : 0.78) * e.p * schwung, { tempo: S.hoch * zufall(0.85, 1.18) });
    }
    function stein(t) {
      w.klemmt = true; w.zurueck = 0; w.druck = 0; const b = kasten(k);
      k.stoss({ t, dauer: 0.014, freq: 2300, q: 0.7, pegel: 0.75, ziel: b.ein }); k.koerper({ t, pegel: 0.5, ziel: b.stahl, moden: [[1165, 0.5, 0.16], [1930, 0.5, 0.12], [3080, 0.4, 0.07], [286, 0.9, 0.12]] }); holz(k, t + 0.004, 0.9, 0.8); haus.klemmt();
    }
    const druecken = t => { const b = kasten(k), p = zufall(0.6, 1); k.stoss({ t, dauer: 0.03, freq: 1750 * zufall(0.8, 1.2), q: 1.6, pegel: 0.42 * p, ziel: b.stahl }); k.koerper({ t, pegel: 0.13 * p, ziel: b.stahl, moden: [[1165, 0.5, 0.07], [1930, 0.5, 0.05]] }); for (let i = 0, x = 0; i < 4; i++) { x += zufall(0.008, 0.02); holz(k, t + x, zufall(0.12, 0.42) * p, zufall(0.7, 1.1)); } };
    w.loesen = () => { w.klemmt = false; w.plan = w.plan.filter(e => e.art !== 'stein'); };
    /* Dauerklänge gibt es nur, solange sich die Kurbel dreht. */
    function an(t) {
      const c = k.ctx, b = kasten(k), lauf = (art, typ, f, q, ziel) => { const s = k.merke(c.createBufferSource()), fi = c.createBiquadFilter(), g = c.createGain(); s.buffer = klangvorrat(k, art); s.loop = true; fi.type = typ; fi.frequency.value = f; fi.Q.value = q; g.gain.value = 0; s.connect(fi).connect(g).connect(ziel); s.start(t, zufall(0, 1.5)); return { s, fi, g }; };
      w.dauer = { gut: lauf('mahlgut', 'lowpass', 3600, 0.5, b.ein), stahl: lauf('schaben', 'bandpass', 2300, 1.1, b.stahl) };
    }
    w.aus = t => { if (!w.dauer) return; for (const x of Object.values(w.dauer)) { x.g.gain.cancelScheduledValues(t); x.g.gain.setTargetAtTime(0, t, 0.02); x.s.stop(t + 0.2); } w.dauer = null; };
    w.vergiss = () => { w.dauer = null; w.v = 0; w.soll = w.phi; };

    /* Ein Zeitschritt: Die Kurbel folgt dem Finger elastisch. Eine Bohne hält sie fest, bis genug Kraft da ist. */
    w.schritt = (dt, t) => {
      const S = STUFEN[w.grad], last = w.last(); w.soll = klemme(w.soll, w.phi - 60, w.phi + 60);
      const vor = w.phi, zug = w.soll - w.phi; w.v += (klemme(zug * misch(62, 38, last), -1000, misch(1300, 950, last)) - w.v) * Math.min(1, dt * 55);
      let rest = zug > 0 ? klemme(w.v * dt, 0, zug) : klemme(w.v * dt, zug, 0); const ganz = Math.abs(rest) || 1;
      if (rest < 0) {
        w.phi += rest; w.zurueck -= rest; if (w.klemmt && w.zurueck > 38) { w.loesen(); spiele(k, 'blech', t + dt * 0.5, 0.4, { tempo: 1.25, weg: 'stahl' }); haus.frei(); }
        if (haus.voll() && Math.random() < -rest / 34) spiele(k, 'tock', t + Math.random() * dt, zufall(0.08, 0.26), { tempo: zufall(0.7, 1) });       // die Bohnen rumpeln nur, die Schneiden greifen nicht
      } else while (rest > 0) {
        const e = w.plan[0], a = Math.min(e ? e.a : Infinity, haus.voll() ? w.naechste : Infinity) - w.mu;
        if (a > rest) { w.phi += rest; w.mu += rest; break; }
        const s = Math.max(0, a); w.phi += s; w.mu += s; rest -= s; const wann = t + dt * (1 - rest / ganz);
        if (e && e.a <= w.mu + 1e-6) {
          if (e.art === 'stein') { if (!w.klemmt) stein(wann); else if (w.soll - w.phi > w.druck + w.ruck) { w.druck = w.soll - w.phi; w.ruck = zufall(9, 26); druecken(wann); } w.druck = Math.max(0, w.druck - dt * 85); w.v = 0; w.zurueck = 0; break; }
          if (e.s > w.soll - w.phi) { w.v = 0; break; }
          w.plan.shift(); brechen(e, wann);
        } else { packen(); w.naechste = w.mu + 360 / (w.rate || S.rate) * zufall(0.3, 1.7); }
      }
      const weg = w.phi - vor, tempo = Math.abs(weg) / Math.max(dt, 0.001);
      if (weg > 0) {                                                         // was durch ist, fällt in die Schublade
        const u = 1 - Math.exp(-weg / 165), leer = w.kaffee + w.mehl < 0.02, a = leer ? w.kaffee : w.kaffee * u, b = leer ? w.mehl : w.mehl * u; w.kaffee -= a; w.mehl -= b; if (a + b) haus.pulver(a, b); haus.gedreht(weg);
      }
      /* Zahn an Zahn: leer schnurrt der Stahl hell, voller Bohnen berührt er sich kaum. Die Welle läuft nicht ganz rund. */
      if (weg) for (let n = Math.ceil(Math.min(vor, w.phi) / TEIL); n * TEIL < Math.max(vor, w.phi); n++) {
        const rund = 0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.cos((n * TEIL - 40) * BOGEN), 1.4), p = zahnpegel[((n % ZAEHNE) + ZAEHNE) % ZAEHNE] * rund * S.stahl * (1 - 0.86 * last) * klemme(tempo / 520, 0.22, 1.25) * (weg < 0 ? 0.55 : 1);
        if (p > 0.02) spiele(k, 'zahn', t + dt * klemme(Math.abs(n * TEIL - vor) / Math.abs(weg), 0, 1), 0.34 * p * zufall(0.8, 1.15), { tempo: (weg < 0 ? 0.86 : 1) * misch(0.94, 1.06, w.grad / 4) * zufall(0.985, 1.015), weg: 'stahl' });
      }
      if (weg && !w.dauer) an(t);
      if (w.dauer) {
        const v = tempo / 540, rund = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.cos((w.phi - 70) * BOGEN), 2), { gut, stahl } = w.dauer;
        gut.g.gain.setTargetAtTime(0.5 * last * Math.min(1.3, v), t, 0.012); gut.s.playbackRate.setTargetAtTime(klemme(0.45 + 0.6 * v, 0.4, 1.7) * S.hoch, t, 0.02);
        stahl.g.gain.setTargetAtTime(0.22 * rund * S.stahl * (1 - 0.9 * last) * Math.min(1.4, v), t, 0.012); stahl.fi.frequency.setTargetAtTime(klemme(1500 + 900 * v, 1300, 3400), t, 0.03);
      }
      return weg;
    };
    return w;
  }

  /* ---------- Zeichnung. Nullpunkt: Boden unter der Mitte der Vorderkante ---------- */
  const H = { hell: '#e6b478', licht: '#d6a062', grund: '#c58a4a', mittel: '#b3793d', dunkel: '#8f5c2c', tief: '#6b421f', nacht: '#24130a' };   // Buche
  const N = { hell: '#a9693c', licht: '#8f5229', grund: '#77411f', dunkel: '#572d15', tief: '#3b1d0d' };                                         // Nussbaum
  const S = { glanz: '#f3f6f7', hell: '#d6dde0', grund: '#b5bfc4', mittel: '#929ea5', dunkel: '#6b7880', tief: '#47525a', nacht: '#2c353b' };     // Stahl
  const M = { hell: '#f4d98d', grund: '#d3a646', dunkel: '#a07827', tief: '#6e5018' };                                                           // Messing
  const form = (id, d, [hell, grund, dunkel], [lx, ly] = [2, 2.4], [sx, sy] = [5, 6], innen = '', feld = 'M-145-330H145V80H-145Z') =>
    `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})"><path d="${d}" fill="${hell}"/><path d="${d}" fill="${grund}" transform="translate(${lx} ${ly})"/>${innen}<path d="${feld}${d}" fill-rule="evenodd" fill="${dunkel}" transform="translate(${-sx} ${-sy})"/></g>`;
  const oval = (x, y, a, b) => `M${x - a} ${y}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0Z`, z1 = x => x.toFixed(1);
  const RAND = -312, TIEFE = 34, ARM = -354, RADIUS = 178;                   // Trichterrand, Trichtertiefe, Höhe und Länge der Kurbel

  const KORPUS = 'M-118-27C-107-80-107-152-118-207H118C107-152 107-80 118-27Z', kante = y => 118 - 10.5 * Math.sin(Math.PI * (y + 207) / 180);
  const zinken = [-1, 1].map(s => reihe(8, i => { const y = -203 + i * 22; return `M${s * (kante(y) + 2)} ${y}L${s * (kante(y) - 13)} ${y + 1.5}V${y + 9.5}L${s * (kante(y + 11) + 2)} ${y + 11}Z`; }).join('')).join('');
  const MASERUNG = 'M-104-196C-60-190-20-199 30-194C62-191 84-195 104-193V-190C80-192 60-188 28-191C-20-196-62-187-104-192ZM-102-126C-90-122-82-130-80-120V-117C-84-126-92-119-102-122ZM80-128C90-122 96-128 104-125V-122C96-125 90-119 80-124ZM-104-34C-60-38-20-30 30-35C60-38 84-33 104-36V-33C80-30 60-35 30-32C-20-27-60-35-104-31ZM-100-72C-94-76-86-70-80-74V-71C-86-67-94-73-100-69ZM80-66C88-70 94-64 102-68V-65C94-61 88-67 80-63Z';
  function kastenSvg(p, gross) {
    return `<path d="M-127-29H127L135-20H-135Z" fill="${N.hell}"/><path d="M-116-29H127L135-20H-104Z" fill="${N.dunkel}"/>${form(p + 'fu', 'M-135-20H135V-4Q135 0 131 0H-131Q-135 0-135-4Z', [N.hell, N.grund, N.dunkel], [1.5, 2.5], [5, 5])}
      ${form(p + 'ko', KORPUS, [H.hell, H.grund, H.dunkel], [2.4, 0], [7, 0], `<path d="M58-210H130V0H76Z" fill="${H.mittel}"/><path d="${MASERUNG}" fill="${H.dunkel}" opacity=".55"/><path d="${zinken}" fill="${H.tief}" opacity=".7"/><path d="M-120-207H120V-199H-120Z" fill="${H.dunkel}"/>`)}
      <path d="M-78-114H78V-38H-78Z" fill="${H.tief}"/><path d="M-76-112H76V-40H-76Z" fill="${H.nacht}"/>
      <path d="M-119-287H119L134-223H-134Z" fill="${N.hell}"/><path d="M-117-285H121L136-222H-131Z" fill="${N.licht}"/><path d="M119-287L134-223H122L109-287Z" fill="${N.grund}"/>
      ${form(p + 'pl', 'M-134-223H134V-210Q134-206 130-206H-130Q-134-206-134-210Z', [N.hell, N.grund, N.dunkel], [1.5, 2.4], [5, 4])}
      <path d="M-60-236C-20-228 66-226 104-240C124-250 118-264 96-268L60-250Z" fill="rgba(0,0,0,.22)"/>
      ${gross ? `<path d="${oval(-108, -233, 4.6, 2.2)}${oval(108, -233, 4.6, 2.2)}${oval(-97, -277, 3.8, 1.7)}${oval(97, -277, 3.8, 1.7)}" fill="${M.grund}"/><path d="M-111-233.4H-105V-232.6H-111ZM105-233.4H111V-232.6H105ZM-99-277.3H-95V-276.7H-99ZM95-277.3H99V-276.7H95Z" fill="${M.tief}"/>` : ''}`;
  }
  const BECHER = `M-107 ${RAND}C-105-276-86-252-60-245C-30-238 30-238 60-245C86-252 105-276 107 ${RAND}A107 35.5 0 0 1-107 ${RAND}Z`;
  const trichterHinten = p => `<path d="${oval(0, -249, 82, 26)}" fill="${S.dunkel}"/><path d="${oval(-1, -251.5, 81, 25)}" fill="${S.hell}"/><path d="${oval(1, -250, 78, 24)}" fill="${S.mittel}"/>
      <path d="${oval(0, RAND, 107, 35.5)}" fill="${S.glanz}"/><path d="${oval(1, RAND + 1.2, 105, 34.5)}" fill="${S.mittel}"/>
      <clipPath id="${p}in"><path d="${oval(0, RAND, 101.5, 32)}"/></clipPath><g clip-path="url(#${p}in)"><path d="${oval(0, RAND, 102, 33)}" fill="${S.dunkel}"/><path d="M-104-350H-20C-60-330-66-300-40-270H-104Z" fill="${S.tief}"/><path d="M104-350H52C84-330 80-300 40-270H104Z" fill="${S.mittel}"/><path d="${oval(0, RAND + 34, 34, 13)}" fill="${S.nacht}"/></g>`;
  const trichterVorn = p => `${form(p + 'be', BECHER, [S.glanz, 'url(#' + p + 'st)', S.dunkel], [2, 0], [9, 3], `<path d="M-84-300C-80-272-66-256-50-250L-38-247C-56-258-66-276-68-296Z" fill="${S.glanz}"/><path d="M48-300C46-276 38-256 24-244H70L110-280V-306Z" fill="${S.mittel}"/>`)}
      <path d="M-107 ${RAND}A107 35.5 0 0 0 107 ${RAND}L103.5 ${RAND}A103.5 32.6 0 0 1-103.5 ${RAND}Z" fill="${S.hell}"/><path d="M-107 ${RAND}A107 35.5 0 0 0-20 ${RAND + 34.9}L-20 ${RAND + 33.2}A105.5 34 0 0 1-105.5 ${RAND}Z" fill="${S.glanz}"/>`;
  const buegel = `<path d="M-6-348H6V-300H-6Z" fill="${S.dunkel}"/><path d="M-104-315L104-315V-311H-104Z" fill="${S.hell}"/><path d="M-104-311H104V-305H-104Z" fill="${S.dunkel}"/><path d="${oval(0, -309, 17, 6.4)}" fill="${S.tief}"/><path d="${oval(0, -313, 17, 6.4)}" fill="${S.hell}"/><path d="${oval(1, -312.4, 14.6, 5)}" fill="${S.grund}"/><path d="M-6-346H6V-312H-6Z" fill="${S.grund}"/><path d="M-6-346H-2.6V-312H-6Z" fill="${S.glanz}"/><path d="M2-346H6V-312H2Z" fill="${S.dunkel}"/>`;
  const NAH = 'M-72-80H72V80H-72Z';                                          // Schattenfeld kleiner Teile, damit der Browser beim Fokussieren nicht zu weit rollt
  const KNAUF = 'M-10-2C-13-12-22-20-22-37C-22-54-11-62 0-62S22-54 22-37C22-20 13-12 10-2Z';
  const knaufSvg = p => `<path d="${oval(0, 0, 13, 5)}" fill="${S.tief}"/><path d="${oval(-0.5, -2, 12, 4.4)}" fill="${S.hell}"/>${form(p + 'kn', KNAUF, [N.hell, N.grund, N.tief], [2, 2], [8, 4], `<path d="M4-70H30V0H0C10-14 14-30 4-70Z" fill="${N.dunkel}"/>`, NAH)}<path d="M-14-48C-12-55-6-58 0-58C-6-54-9-50-10-42C-11-38-16-41-14-48Z" fill="#d79a68"/>`;
  /* Kurbelarm: ein flacher Stahl, der beim Drehen kürzer und länger erscheint */
  function armPfade(phi) {
    const b = phi * BOGEN, ux = Math.cos(b), uy = Math.sin(b) * NEIGUNG, nx = -Math.sin(b), ny = Math.cos(b) * NEIGUNG, ex = ux * RADIUS, ey = ARM + uy * RADIUS - 12;
    const ecken = (h, a = 12, c = 9) => [[nx * a, ARM + ny * a + h], [ex + nx * c, ey + ny * c + h], [ex - nx * c, ey - ny * c + h], [-nx * a, ARM - ny * a + h]], zug = l => 'M' + l.map(q => z1(q[0]) + ' ' + z1(q[1])).join('L') + 'Z', o = ecken(0), u = ecken(9);
    return { ex, ey, oben: zug(o), seite: zug(u) + o.map((q, i) => zug([q, o[(i + 1) % 4], u[(i + 1) % 4], u[i]])).join(''), glanz: zug(ecken(0, ny < 0 || nx > 0 ? -12 : 12, ny < 0 || nx > 0 ? -9 : 9).slice(0, 2).concat(ecken(0, 0, 0).slice(1, 2), ecken(0, 0, 0).slice(0, 1))) };
  }
  const nabe = `<path d="M-15-364V-352A15 5.4 0 0 0 15-352V-364Z" fill="${M.dunkel}"/><path d="M-15-364V-352A15 5.4 0 0 0-3-346.9V-364Z" fill="${M.grund}"/><path d="${oval(0, -364, 15, 5.4)}" fill="${M.hell}"/><path d="${oval(0.8, -363.4, 13, 4.4)}" fill="${M.grund}"/>`;
  const LADE = 'M-74-107Q-74-110-71-110H71Q74-110 74-107V-45Q74-42 71-42H-71Q-74-42-74-45Z';
  const ladeSvg = (p, gross) => `<g class="trog">${gross ? `<path d="M-74-156H74V-104H-74Z" fill="${H.dunkel}"/><path d="M-68-151H68V-104H-68Z" fill="${H.tief}"/><path d="M-68-151H68V-143H-68Z" fill="${H.nacht}"/><path class="pulver"/><path class="koerner"/><path class="helle"/><path d="M-74-156H-68V-106H-74Z" fill="${H.licht}"/><path d="M68-156H74V-106H68Z" fill="${H.mittel}"/>` : ''}</g>
      ${form(p + 'la', LADE, [H.hell, H.licht, H.dunkel], [2, 2.6], [5, 5], `<path d="M30-112H80V-40H46Z" fill="${H.grund}"/><path d="M-70-96C-30-101 10-92 70-97V-94C10-89-30-98-70-93ZM-70-56C-30-60 20-52 70-57V-54C20-49-30-57-70-53Z" fill="${H.mittel}"/>`, 'M-85-125H85V-30H-85Z')}
      <path d="${oval(5, -69, 15, 13)}" fill="rgba(0,0,0,.22)"/>${form(p + 'kf', oval(0, -76, 14, 14), [N.hell, N.grund, N.tief], [1.6, 2], [4, 4], '', 'M-85-125H85V-30H-85Z')}<path d="${oval(-4.5, -81, 4, 3)}" fill="#d79a68"/>`;

  /* Behälter, Nullpunkt in ihrer Mitte */
  const dose = p => `<path d="${oval(0, -62, 51, 16)}" fill="#f2b7a6"/><path d="${oval(0, -61, 48, 14)}" fill="#5b1409"/><g class="vorrat"></g>
      ${form(p + 'do', 'M-51-62A51 16 0 0 0 51-62V52A51 14 0 0 1-51 52Z', ['#ee6a50', '#cf3a22', '#96230f'], [2.4, 0], [8, 0], '<path d="M20-60H60V80H26Z" fill="#b62e18"/><path d="M-51-46A51 16 0 0 0 51-46V-40A51 16 0 0 1-51-40ZM-51 40A51 15 0 0 0 51 40V46A51 15 0 0 1-51 46Z" fill="#f4dfb4"/><path d="M-44-20Q0-8 44-20V22Q0 34-44 22Z" fill="#f8edd2"/><path d="M26-14Q36-17 44-20V22Q36 25 28 27Z" fill="#e4d2a8"/>', NAH)}
      <path d="M-51-62A51 16 0 0 0 51-62L48-62A48 13.6 0 0 1-48-62Z" fill="#f4826a"/>`;
  const sack = p => `<path d="${oval(0, -46, 46, 16)}" fill="#d9c9a2"/><path d="${oval(0, -45, 40, 12)}" fill="#6d5629"/><g class="vorrat"></g>
      ${form(p + 'sa', 'M-46-46A46 16 0 0 0 46-46C50-30 57-10 57 14C57 38 52 54 44 58C20 65-20 65-44 58C-52 54-57 38-57 14C-57-10-50-30-46-46Z', ['#fbf3da', '#e9dcb8', '#bfab7c'], [2.6, 0], [8, 4], '<path d="M24-34C38-10 34 30 22 64H70V-40Z" fill="#d8c89d"/><path d="M-34-28C-40-8-42 10-38 30L-35 30C-38 10-36-8-30-26ZM-14-24C-16-16-17-8-16 0L-13 0C-14-8-12-16-10-23ZM8 52C20 50 30 46 38 40L39 43C30 50 20 54 8 55Z" fill="#c9b888"/>', NAH)}
      <path d="M-48-52C-52-44-49-34-43-32C-16-24 16-24 43-32C49-34 52-44 48-52C46-42 24-33 0-33S-46-42-48-52Z" fill="#fbf3da"/><path d="M-46-37C-16-27 16-27 46-37C45-34 44-32 43-32C16-24-16-24-43-32C-44-32-45-34-46-37Z" fill="#c9b888"/>`;
  const schuesselHinten = `<path d="${oval(0, -58, 78, 25)}" fill="#16324c"/><path d="${oval(0, -57, 72, 21.5)}" fill="#cfd8dc"/><path d="M-72-57A72 21.5 0 0 1 20-77.6C-20-70-46-60-50-42C-64-46-72-51-72-57Z" fill="#aebac1"/>`;
  const schuesselVorn = p => `${form(p + 'sc', 'M-78-58A78 25 0 0 0 78-58C74-30 60-14 44-8L42 0A42 6 0 0 1-42 0L-44-8C-60-14-74-30-78-58Z', ['#ffffff', '#eef2f2', '#b4c0c6'], [2.4, 0], [9, 4], '<path d="M30-40C28-20 20-6 10 8H60L90-60Z" fill="#d7dfe2"/><path d="M-44-9A44 7 0 0 0 44-9V-5A44 7 0 0 1-44-5Z" fill="#b4c0c6"/>')}
      <path d="M-78-58A78 25 0 0 0 78-58L77-52A77 25 0 0 1-77-52Z" fill="#1d4163"/><path d="M-78-58A78 25 0 0 0-10-33.2L-10-31A78 25 0 0 1-77.6-55Z" fill="#5b87ab"/>`;
  const BOHNE = '<ellipse rx="12" ry="8.2" fill="#26120a"/><ellipse cx="-.7" cy="-1" rx="11" ry="7" fill="#603417"/>';
  const TEILE = {
    bohne0: BOHNE + '<path d="M-11.4-1.4C-6-4.6-3.6 1 1 0C5-1 6.6-3.6 11-1.6L10.8 .4C6.6-1.4 5.4 1.2 1.4 2.2C-3.6 3.2-6-2.2-11.4 .8Z" fill="#26120a"/><path d="M-7.4-5.2C-3-7.6 3-7.7 7-5.5C2-6-3-5.6-7.4-5.2Z" fill="#a66d3d"/>',
    bohne1: BOHNE + '<path d="M-8.4-3.6C-5-7.4 3-7.8 7.6-5C3-5.6-1-5-4-3.4C-6-2.3-9.4-1.8-8.4-3.6Z" fill="#a66d3d"/>',
    weizen: [[-5, -3.4, -24], [4.6, -2, 28], [-0.6, 4, 4]].map(([x, y, w]) => `<g transform="translate(${x} ${y}) rotate(${w})"><ellipse rx="7.6" ry="3.7" fill="#8f641c"/><ellipse cx="-.4" cy="-.7" rx="6.9" ry="2.9" fill="#dcab4c"/><path d="M-6.6-.4H6.6V.6H-6.6Z" fill="#a87828"/></g>`).join(''),
    stein: '<path d="M-9.5 2L-7-5.6L.6-8L8.4-5L10.4 1.6L5.6 7.4L-4.6 7.6Z" fill="#59636b"/><path d="M-9.5 2L-7-5.6L.6-8L8.4-5L4 0L-3 2.6Z" fill="#aab5bb"/><path d="M-7-5.6L.6-8L3-6.2L-4-3Z" fill="#dfe6e9"/>'
  };
  const teileDefs = p => Object.entries(TEILE).map(([n, s]) => `<g id="${p}${n}">${s}</g>`).join('');
  const verlauf = p => `<linearGradient id="${p}st" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#cdd5d9"/><stop offset="1" stop-color="#aab5bb"/></linearGradient>`;
  /* Ruhende Bohnen, für Vorrat und Regal */
  const haufen = (p, l) => l.map(([x, y, w, a]) => `<use href="#${p}${a}" transform="translate(${x} ${y}) rotate(${w})"/>`).join('');
  const DOSENVORRAT = [[-30, -64, 12, 'bohne0'], [-10, -69, -20, 'bohne1'], [14, -69, 24, 'bohne0'], [33, -64, -14, 'bohne1'], [-20, -58, 30, 'bohne1'], [3, -61, 4, 'bohne0'], [24, -57, -28, 'bohne0'], [-3, -53, -10, 'bohne1']];
  const SACKVORRAT = [[-26, -47, 0, 'weizen'], [-9, -51, 60, 'weizen'], [9, -51, 20, 'weizen'], [26, -47, 80, 'weizen'], [-15, -42, 100, 'weizen'], [4, -43, 40, 'weizen'], [20, -40, 10, 'weizen']];

  /* Liegeplätze im Trichter: Lagen von unten nach oben, dicht, leicht verwürfelt */
  const PLAETZE = (() => {
    let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647, l = [];
    [[7, 24], [15, 44], [23, 62], [31, 82], [40, 72], [48, 52]].forEach(([h, weit], lage) => { const n = []; for (let z = -weit, i = lage % 2; z <= weit; z += 16.5, i++) for (let x = -weit + (i % 2) * 11; x <= weit; x += 22) if (Math.hypot(x, z) <= weit) n.push({ x: x + (r() - 0.5) * 9, z: z + (r() - 0.5) * 8, h: h + (r() - 0.5) * 4 }); n.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)); l.push(...n); });
    return l;
  })();
  const VOLL = 105, PORTION = 35;

  function aufbau(buehne, k) {
    const ruhig = matchMedia('(prefers-reduced-motion:reduce)'), p = X + '-';
    const behaelter = (name, art, bez, text, y, gr, fokus) => `<g class="behaelter" data-art="${art}" role="button" tabindex="0" aria-label="${bez}"><g class="innen">${art === 'bohne' ? dose(p) : sack(p)}<text y="${y}" text-anchor="middle" font-size="${gr}" font-weight="800" fill="${art === 'bohne' ? '#7d1c0b' : '#6d5629'}">${text}</text><path class="fokus" d="${fokus}" fill="none" stroke="#fff" stroke-width="4"/></g></g>`;
    buehne.innerHTML = `<div class="szene"><p class="stand"></p><svg role="group" aria-label="Handkaffeemühle"><defs>${verlauf(p)}${teileDefs(p)}
        <clipPath id="${p}auf"><path d="M-110-112H110V80H-110Z"/></clipPath><clipPath id="${p}fuell"><path d="M-101 ${RAND}A101 31.6 0 0 0 101 ${RAND}V-480H-101Z"/></clipPath><clipPath id="${p}hauf"><path d="M-72-57A72 21.5 0 0 0 72-57V-140H-72Z"/></clipPath></defs>
      <g class="welt"><g class="schatten" fill="rgba(0,0,0,.22)"><path/><path/><path/></g>
        <g class="schuessel">${schuesselHinten}<g class="haufen" clip-path="url(#${p}hauf)"></g>${schuesselVorn(p)}</g>
        ${behaelter('dose', 'bohne', 'Bohnen in den Trichter schütten', 'KAFFEE', 8, 20, 'M-55-66H55V70H-55Z')}
        ${behaelter('sack', 'weizen', 'Weizen in den Trichter schütten', 'WEIZEN', 22, 19, 'M-61-66H61V68H-61Z')}
        ${kastenSvg(p, true)}
        <g class="hebel" role="slider" tabindex="0" aria-label="Mahlgrad" aria-valuemin="1" aria-valuemax="5"><path d="M-86-196H86V-124H-86Z" fill="transparent"/>${form(p + 'sk', 'M-80-184Q-80-189-75-189H75Q80-189 80-184V-133Q80-128 75-128H-75Q-80-128-80-133Z', [M.hell, M.grund, M.dunkel], [1.6, 2], [3, 3], '', 'M-90-200H90V-120H-90Z')}
          <path d="M-54-169H54V-159H-54Z${reihe(5, i => `M${-51 + i * 24}-160h6v7h-6Z`).join('')}" fill="${M.tief}"/><path d="M-54-169H54V-166.5H-54Z" fill="${H.nacht}"/><path d="${oval(-72, -164, 3, 3)}${oval(72, -164, 3, 3)}" fill="${M.dunkel}"/>
          <g font-size="16" font-weight="750" fill="#4a340d"><text x="-70" y="-136">GROB</text><text x="70" y="-136" text-anchor="end">FEIN</text></g>
          <g class="griffel"><path d="${oval(4, -154, 13, 11)}" fill="rgba(0,0,0,.22)"/><path d="M-3.5-168H3.5V-158H-3.5Z" fill="${S.hell}"/>${form(p + 'he', oval(0, -160, 12.5, 12.5), ['#f2816a', '#cf3a22', '#8e2210'], [1.6, 2], [4, 4], '', 'M-30-190H30V-130H-30Z')}<path d="${oval(-4, -165, 3.4, 2.4)}" fill="#ffd2c4"/></g><path class="fokus" d="M-84-193H84V-124H-84Z" fill="none" stroke="#fff" stroke-width="4"/></g>
        <g class="trichter"><path d="M-112-360H112V-240H-112Z" fill="transparent"/>${trichterHinten(p)}<g clip-path="url(#${p}fuell)"><path d="M-6-312H6V-270H-6Z" fill="${S.tief}"/><g class="bohnen"></g></g>${trichterVorn(p)}</g>
        <g class="kurbel" role="slider" tabindex="0" aria-label="Kurbel, Pfeil nach rechts gedrückt halten zum Mahlen, Pfeil nach links für rückwärts" aria-valuemin="0" aria-valuenow="0">${buegel}
          <path class="seite" fill="${S.dunkel}"/><path class="oben" fill="${S.grund}"/><path class="glanz" fill="${S.glanz}"/>${nabe}<path class="kerbe" fill="${M.tief}"/>
          <g class="knauf"><circle cy="-28" r="42" fill="transparent"/>${knaufSvg(p)}<path class="fokus" d="${oval(0, -30, 30, 38)}" fill="none" stroke="#fff" stroke-width="4"/></g></g>
        <g class="fallend"></g>
        <g class="stein" role="button" tabindex="0" aria-label="Stein herausnehmen" style="display:none"><circle r="34" fill="transparent"/><use href="#${p}stein" transform="scale(1.15)"/><circle class="fokus" r="20" fill="none" stroke="#fff" stroke-width="4"/></g>
        <g class="funde"></g>
        <g class="oeffnung" clip-path="url(#${p}auf)"><g class="lade" role="button" tabindex="0" aria-label="Schublade aufziehen">${ladeSvg(p, true)}<path class="fokus" d="M-78-114H78V-38H-78Z" fill="none" stroke="#fff" stroke-width="4"/></g></g>
        <path class="staub"/>
      </g></svg><p class="ansage" role="status"></p></div>`;
    const $ = s => buehne.querySelector(s), szene = $('.szene'), svg = $('svg'), welt = $('.welt'), kurbel = $('.kurbel'), knauf = $('.knauf'), hebel = $('.hebel'), griffel = $('.griffel'), ladeEl = $('.lade'), oeffnung = $('.oeffnung'), steinEl = $('.stein'), standEl = $('.stand'), ansage = $('.ansage'), topf = $('.bohnen'), luft = $('.fallend'), staubEl = $('.staub'), schatten = buehne.querySelectorAll('.schatten path');
    const [doseEl, sackEl] = buehne.querySelectorAll('.behaelter'); doseEl.querySelector('.vorrat').innerHTML = haufen(p, DOSENVORRAT); sackEl.querySelector('.vorrat').innerHTML = haufen(p, SACKVORRAT);

    /* Zustand */
    let mass = {}, bildLaeuft = false, uhr = 0, griff = null, antrieb = 0, antriebZiel = 0, vorfuehrung = false, meldung = '', meldungBis = 0;
    let drin = [], schluckt = [], flug = [], koerner = [], bohnenWach = true, zumStein = 12, steinLos = null, funde = 0;
    const zaehl = { grad: 0, bohnen: 0, weizen: 0, fertig: false }, lade = { stand: 'zu', auf: 0, frei: false, x: 0, y: 0, w: 0, griff: null, voll: { kaffee: 0, mehl: 0, fein: 0.5 } }, schuessel = [];
    const teile = [{ el: doseEl, art: 'bohne', hoch: 64, mund: 46 }, { el: sackEl, art: 'weizen', hoch: 48, mund: 42 }].map(b => ({ ...b, x: 0, y: 0, w: 0, guss: 0, griff: null, takt: 0 }));

    const werk = mahlwerk(k, {
      voll: () => drin.length > 0,
      nimm() {                                                               // die unterste Bohne an der Welle wird gepackt, die darüber rutschen nach
        let best = null, wert = Infinity; for (const b of drin) { if (vorfuehrung && b.art === 'stein') continue; const q = PLAETZE[b.platz], n = Math.hypot(q.x, q.z) + q.h * 1.6 + zufall(0, 14); if (n < wert) { wert = n; best = b; } }
        if (!best) return null; drin.splice(drin.indexOf(best), 1); schluckt.push({ ...best, u: 0 }); nachrutschen(best.platz); bohnenWach = true; if (best.art === 'bohne') zaehl.bohnen++; else if (best.art === 'weizen') zaehl.weizen++; zaehl.fertig = false; return best.art;
      },
      pulver(a, b) { const v = lade.voll, neu = a + b, alt = v.kaffee + v.mehl; v.kaffee += a; v.mehl += b; v.fein = (v.fein * alt + werk.grad / 4 * neu) / (alt + neu || 1); },
      gedreht(weg) { if (drin.length || werk.last() > 0.04) zaehl.grad += weg; else if (!zaehl.fertig && zaehl.bohnen + zaehl.weizen) { zaehl.fertig = true; sage(bilanz()); } },
      klemmt() { sage('Klemmt! Dreh die Kurbel ein Stück zurück.'); }, frei() { steinHoch(); sage('Ein Stein! Tipp ihn an, dann ist er draußen.'); }
    });

    /* ----- Anordnung ----- */
    function layout() {
      const w = buehne.clientWidth || 665, schmal = w < 560, breit = schmal ? Math.max(360, innerWidth) : 740, hoch = schmal ? 446 : 556; if (mass.schmal === schmal && mass.breit === breit) return;
      const s = schmal ? 0.745 : 1, cx = schmal ? breit / 2 : 345, rand = cx / s;
      mass = { schmal, breit, s, dosen: schmal ? [{ x: rand - 48, y: -117, q: 0.84 }, { x: rand - 48, y: -48, q: 0.78 }] : [{ x: 216, y: -64, q: 1 }, { x: 332, y: -58, q: 1 }], schuessel: schmal ? { x: -rand + 57, q: 0.67 } : { x: -254, q: 1 } };
      szene.classList.toggle('schmal', schmal); svg.setAttribute('viewBox', `0 0 ${breit} ${hoch}`); welt.setAttribute('transform', `translate(${cx} ${hoch - 9}) scale(${s})`);
      $('.schuessel').setAttribute('transform', `translate(${mass.schuessel.x} 0) scale(${mass.schuessel.q})`); const b = mass.schuessel.x, q = mass.schuessel.q;
      [`M-134-3H134L${schmal ? 160 : 196} 8H-120ZM${b - 40 * q}-2H${b + 42 * q}L${b + 74 * q} 7H${b - 30 * q}Z`, schmal ? '' : 'M166-4H266L292 8H176Z', schmal ? `M${rand - 90}-4H${rand - 6}L${rand + 20} 7H${rand - 84}Z` : 'M280-4H378L402 8H292Z'].forEach((d, i) => schatten[i].setAttribute('d', d));
      for (const [i, t] of teile.entries()) { t.heim = mass.dosen[i]; Object.assign(t, { x: t.heim.x, y: t.heim.y, w: 0 }); t.el.querySelector('.innen').setAttribute('transform', `scale(${t.heim.q})`); }
      lade.ueber = { x: b + (schmal ? 66 : 54), y: schmal ? -72 : -98, w: -118 }; bohnenWach = true; zeichne();
    }
    const giesspose = t => { const w = -116 * BOGEN, q = t.heim.q, lx = -t.mund * q, ly = -t.hoch * q; return { x: 14 - (lx * Math.cos(w) - ly * Math.sin(w)), y: RAND - 74 - (lx * Math.sin(w) + ly * Math.cos(w)), w: -116 }; };

    /* ----- Bohnen im Trichter ----- */
    const besetzt = new Map();                                               // Platznummer -> Bohne
    function einlegen(b, ab) { let i = ab; while (besetzt.has(i)) i++; if (b.art !== 'stein' && Math.random() < 0.4) { let j = i + 1 + Math.floor(Math.random() * 4); if (!besetzt.has(j) && j < PLAETZE.length) i = j; } b.platz = Math.min(i, PLAETZE.length - 1); besetzt.set(b.platz, b); drin.push(b); bohnenWach = true; }
    const steinHoch = () => einlegen({ art: 'stein', bild: 'stein', x: 0, z: 8, h: 10, w: 20 }, Math.max(0, PLAETZE.findIndex((q, i) => !besetzt.has(i) && q.z > 2 && q.h > 12 && Math.abs(q.x) > 24)));      // dort, wo man ihn sieht
    function nachrutschen(loch) {                                            // das Loch wandert nach oben, bis keine Bohne mehr darüber liegt
      besetzt.delete(loch);
      for (;;) { const o = PLAETZE[loch]; let nah = null, wert = 40; for (const b of drin) if (b.platz > loch) { const q = PLAETZE[b.platz], n = Math.hypot(q.x - o.x, q.z - o.z, (q.h - o.h) * 0.8) + (b.art === 'stein' ? 0 : zufall(0, 6)); if (n < wert) { wert = n; nah = b; } }
        if (!nah) break; const frei = nah.platz; besetzt.delete(frei); nah.platz = loch; besetzt.set(loch, nah); loch = frei; }
      const oben = drin.reduce((a, b) => b.platz > a.platz ? b : a, { platz: 0 }); if (oben.platz > drin.length + 5) { besetzt.delete(oben.platz); let i = 0; while (besetzt.has(i)) i++; oben.platz = i; besetzt.set(i, oben); }
    }
    const neueBohne = art => ({ art, bild: art === 'bohne' ? eins(['bohne0', 'bohne1']) : art, w: zufall(-48, 48), x: 0, z: 0, h: 0 });
    const topfPool = [], luftPool = [];
    const lege = (pool, ort, i, b, x, y, w, s = 1) => { let u = pool[i]; if (!u) { u = pool[i] = { el: document.createElementNS('http://www.w3.org/2000/svg', 'use') }; ort.append(u.el); } if (u.bild !== b.bild) u.el.setAttribute('href', `#${p}${u.bild = b.bild}`); if (!u.da) { u.da = true; u.el.removeAttribute('display'); } u.el.setAttribute('transform', `translate(${z1(x)} ${z1(y)}) rotate(${z1(w)})` + (s === 1 ? '' : ` scale(${s.toFixed(2)})`)); };
    const raeume = (pool, ab) => { for (let i = ab; i < pool.length; i++) if (pool[i].da) { pool[i].da = false; pool[i].el.setAttribute('display', 'none'); } };
    const ortVon = b => [b.x, RAND + b.z * NEIGUNG + (TIEFE - b.h) * 0.94];
    function bohnenBild() {
      const l = [...schluckt, ...drin].map(b => [b, ...ortVon(b)]).sort((a, b) => a[2] - b[2]); let i = 0, st = null;
      for (const [b, x, y] of l) { lege(topfPool, topf, i++, b, x, y, b.w, b.u ? 1 - b.u * 0.7 : 1); if (b.art === 'stein' && b.u === undefined) st = [x, y]; }
      raeume(topfPool, i); const zeigen = st && !steinLos; if (zeigen) steinEl.setAttribute('transform', `translate(${z1(st[0])} ${z1(st[1])})`);
      steinEl.style.display = zeigen ? '' : 'none';
    }
    function bohnenSchritt(dt) {
      let wach = false; const e = 1 - Math.exp(-dt * 13), v = Math.abs(werk.v) / 540;
      for (const b of drin) { const q = PLAETZE[b.platz], dx = q.x - b.x, dz = q.z - b.z, dh = q.h - b.h; b.x += dx * e; b.z += dz * e; b.h += dh * e; const weg = Math.abs(dx) + Math.abs(dz) + Math.abs(dh); if (weg > 0.4) { b.w += dx * e * 1.6; wach = true; } }
      if (v > 0.05 && !ruhig.matches) for (const b of drin) { const n = Math.hypot(b.x, b.z); if (n < 46) { const s = (1 - n / 46) * Math.min(1, v) * 1.7; b.x += zufall(-s, s); b.z += zufall(-s, s); b.w += zufall(-5, 5) * s; wach = true; } }
      schluckt = schluckt.filter(b => { b.u += dt * 6.5; b.x *= 1 - e; b.z *= 1 - e; b.h -= dt * 170; b.w += dt * 500; wach = true; return b.u < 1; });
      return wach;
    }

    /* ----- Schütten ----- */
    function lippe(t) { const w = t.w * BOGEN, q = t.heim.q, x = -t.mund * q, y = -t.hoch * q; return [t.x + x * Math.cos(w) - y * Math.sin(w), t.y + x * Math.sin(w) + y * Math.cos(w)]; }
    function fallen(t) {
      if (drin.length + flug.length >= VOLL) { t.guss = 0; if (!meldung) sage('Der Trichter ist voll. Jetzt wird gemahlen.'); return false; }
      if (zaehl.fertig) Object.assign(zaehl, { grad: 0, bohnen: 0, weizen: 0, fertig: false });
      const stein = t.art === 'bohne' && !vorfuehrung && --zumStein <= 0; if (stein) zumStein = Math.round(zufall(75, 140));
      const b = neueBohne(stein ? 'stein' : t.art), [x, y] = lippe(t); flug.push(Object.assign(b, { fx: x + zufall(-9, 9), fy: y + zufall(-4, 6), vx: zufall(-50, 30), vy: zufall(30, 120), vw: zufall(-600, 600) })); return true;
    }
    function giessen(t, menge) { if (drin.length + flug.length >= VOLL) { sage('Der Trichter ist voll. Jetzt wird gemahlen.'); return; } if (t.guss || t.griff) return; t.guss = menge; t.takt = 0; rascheln(5); los(); }
    const rascheln = n => { for (let i = 0; i < n; i++) spiele(k, 'tock', k.jetzt + 0.015 + zufall(0, 0.16), zufall(0.05, 0.16), { tempo: zufall(0.7, 1.1) }); };
    function behaelterSchritt(t, dt) {
      const g = giesspose(t); let zx = t.heim.x, zy = t.heim.y, zw = 0;
      if (t.griff) { zx = t.griff.zx; zy = t.griff.zy; const u = klemme(1 - (Math.hypot(zx - g.x, zy - g.y) - 26) / 120, 0, 1); zw = g.w * u * u * (3 - 2 * u); t.x = zx; t.y = zy; }
      else if (t.guss > 0) ({ x: zx, y: zy, w: zw } = g);
      const e = 1 - Math.exp(-dt * (ruhig.matches ? 30 : 10)); t.x += (zx - t.x) * e; t.y += (zy - t.y) * e; t.w += (zw - t.w) * e;
      const [mx] = lippe(t);
      if (t.w < -88 && Math.abs(mx) < 92 && (t.griff || t.guss > 0)) for (t.takt += dt * misch(14, 42, klemme((-t.w - 88) / 26, 0, 1)); t.takt > 1; t.takt--) if (fallen(t) && t.guss > 0) t.guss--;
      return !!t.griff || t.guss > 0 || Math.abs(zx - t.x) + Math.abs(zy - t.y) + Math.abs(zw - t.w) > 0.3 || ((t.x = zx), (t.y = zy), (t.w = zw), false);
    }
    function flugSchritt(dt) {
      flug = flug.filter(b => {
        b.vy += 1500 * dt; b.fx += b.vx * dt; b.fy += b.vy * dt; b.w += b.vw * dt; const boden = RAND + 14 - Math.min(26, drin.length * 0.3) + Math.random() * 10; if (b.fy < boden) return true;
        b.x = klemme(b.fx, -88, 88); b.z = zufall(-20, 26); b.h = klemme(TIEFE - (b.fy - RAND - b.z * NEIGUNG) / 0.94, 4, 60); landen(k, zeit(), Math.min(1, drin.length / 45), b.art); einlegen(b, 0); return false;
      });
      if (steinLos) { const s = steinLos; s.vy += 1500 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.w += s.vw * dt; if (s.y > s.boden) { s.y = s.boden; const kraft = klemme(s.vy / 900, 0, 1); if (kraft > 0.1) { holz(k, zeit(), 0.45 * kraft, 1.5); spiele(k, 'korn', zeit(), 0.5 * kraft, { tempo: 0.8 }); } s.vy *= -0.38; s.vx *= 0.6; s.vw *= 0.5; if (Math.abs(s.vy) < 60) { liegen(s); steinLos = null; } } }
      return flug.length > 0 || !!steinLos;
    }
    function flugBild() { let i = 0; for (const b of flug) lege(luftPool, luft, i++, b, b.fx, b.fy, b.w); if (steinLos) lege(luftPool, luft, i++, { bild: 'stein' }, steinLos.x, steinLos.y, steinLos.w); raeume(luftPool, i); }
    function liegen(s) { const u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', `#${p}stein`); u.setAttribute('transform', `translate(${z1(s.x)} ${z1(s.y)}) rotate(${z1(s.w % 60)})`); const f = $('.funde'); f.append(u); if (f.children.length > 5) f.firstChild.remove(); }
    function steinHeraus() {
      const b = drin.find(x => x.art === 'stein'); if (!b) return; const [x, y] = ortVon(b); drin.splice(drin.indexOf(b), 1); nachrutschen(b.platz); bohnenWach = true;
      steinLos = { x, y, w: 0, vx: (-88 + funde++ % 5 * 27 - x) / 1.2, vy: -430, vw: -500, boden: 1 };
      spiele(k, 'blech', k.jetzt + 0.01, 0.3, { tempo: 1.2, weg: 'stahl' }); sage('Der Stein ist draußen. Weiter geht es.'); if (document.activeElement === steinEl) kurbel.focus(); los();
    }

    /* ----- Schublade und Schüssel ----- */
    const imKasten = () => lade.voll.kaffee + lade.voll.mehl;
    const mischfarbe = (a, b, u) => '#' + [0, 2, 4].map(i => Math.round(misch(parseInt(a.substr(i, 2), 16), parseInt(b.substr(i, 2), 16), u)).toString(16).padStart(2, '0')).join('');
    const pulverfarbe = v => { const m = v.mehl / (v.kaffee + v.mehl || 1); return [mischfarbe(mischfarbe('43230f', '74451f', v.fein).slice(1), 'efe2c2', m), mischfarbe(mischfarbe('2a1409', '5b3315', v.fein).slice(1), 'cdb98b', m), mischfarbe(mischfarbe('7a4a25', '8d5a30', v.fein).slice(1), 'fdf6e2', m)]; };
    const STREU = (() => { let q = 11; const z = () => (q = q * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 9; i++) z(); return reihe(150, () => [z(), z(), 0.55 + z() * 0.9]); })();
    const korn = (x, y, g) => `M${z1(x)} ${z1(y)}l${z1(g)} ${z1(-g * 0.5)}l${z1(g * 0.6)} ${z1(g * 0.7)}l${z1(-g * 1.1)} ${z1(g * 0.4)}Z`;
    let ladeAlt = '';
    function ladeBild() {
      const v = lade.voll, n = imKasten(), stand = [n.toFixed(1), v.fein.toFixed(2)].join(); ladeEl.setAttribute('transform', lade.frei ? `translate(${z1(lade.x)} ${z1(lade.y)}) rotate(${z1(lade.w)} 0 -80)${mass.schmal ? ` translate(0 -80) scale(${z1(misch(1, 0.8, klemme(-lade.w / 118, 0, 1)))}) translate(0 80)` : ''}` : `translate(0 ${z1(lade.auf * 44)})`);
      if (lade.frei) oeffnung.removeAttribute('clip-path'); else oeffnung.setAttribute('clip-path', `url(#${p}auf)`);
      if (stand === ladeAlt) return; ladeAlt = stand; const pu = $('.pulver'), ko = $('.koerner'), he = $('.helle'); if (n < 0.4) { for (const e of [pu, ko, he]) e.setAttribute('d', ''); return; }
      const [grund, dunkel, hell] = pulverfarbe(v), y = misch(-116, -147, klemme(Math.pow(n / 75, 0.6), 0, 1)), g = misch(5.2, 1.5, v.fein); pu.setAttribute('fill', grund); ko.setAttribute('fill', dunkel);
      pu.setAttribute('d', `M-68-104V${z1(y + 9)}C-44 ${z1(y + 7)}-26 ${z1(y)} 0 ${z1(y)}S44 ${z1(y + 7)} 68 ${z1(y + 9)}V-104Z`);
      const streu = l => l.map(([a, b, c]) => { const x = -64 + a * 122, oben = y + 9 * Math.pow(Math.abs(x) / 68, 1.5) + 4; return korn(x, oben + b * (-106 - oben), g * c); }).join(''); ko.setAttribute('d', streu(STREU.slice(0, 80))); he.setAttribute('fill', hell); he.setAttribute('d', streu(STREU.slice(80, 125)));
    }
    function schuesselBild() {
      let rest = schuessel.reduce((a, b) => a + b.n, 0), html = ''; const alle = rest, streu = (l, b, h, y, g) => l.map(([a, c, e]) => { const x = (a * 2 - 1) * b * 0.86, q = Math.sqrt(1 - (x / b) ** 2); return korn(x, misch(y - h * q * 0.8, y + b * 0.24 * q, c), g * e); }).join('');
      schuessel.forEach((v, nr) => { const u = Math.pow(klemme(rest / 180, 0, 1), 0.3), b = 70 * u, h = 5 + 26 * u * Math.min(1, alle / 120), [grund, dunkel, hell] = pulverfarbe(v), y = -50 - 10 * u, g = misch(4.6, 1.3, v.fein);
        html += `<path d="M${z1(-b)} ${z1(y)}C${z1(-b * 0.6)} ${z1(y - h * 0.5)} ${z1(-b * 0.3)} ${z1(y - h)} 0 ${z1(y - h)}S${z1(b * 0.6)} ${z1(y - h * 0.5)} ${z1(b)} ${z1(y)}A${z1(b)} ${z1(b * 0.3)} 0 0 1 ${z1(-b)} ${z1(y)}Z" fill="${grund}"/><path d="M${z1(-b * 0.7)} ${z1(y - h * 0.36)}C${z1(-b * 0.4)} ${z1(y - h * 0.75)} ${z1(-b * 0.2)} ${z1(y - h)} 0 ${z1(y - h)}C${z1(-b * 0.1)} ${z1(y - h * 0.5)} ${z1(-b * 0.3)} ${z1(y)} ${z1(-b * 0.5)} ${z1(y + 3)}Z" fill="${hell}" opacity=".5"/><path d="${streu(STREU.slice(nr * 7, nr * 7 + 55), b, h, y, g)}" fill="${dunkel}"/><path d="${streu(STREU.slice(nr * 7 + 60, nr * 7 + 90), b, h, y, g)}" fill="${hell}"/>`; rest -= v.n; });
      $('.haufen').innerHTML = html;
    }
    const schleifen = (weg, dt) => { lade.rest = (lade.rest || 0) + Math.abs(weg); const v = Math.abs(weg) / Math.max(dt, 0.008); while (lade.rest > 0.07) { lade.rest -= 0.07; k.stoss({ t: zeit() + zufall(0, dt), dauer: zufall(0.012, 0.03), freq: zufall(420, 1250), q: 1.1, pegel: klemme(0.05 + v * 0.022, 0.05, 0.22) * zufall(0.5, 1.2), an: 0.004, ziel: kasten(k).ein }); } };
    function ladeSchritt(dt) {
      const l = lade, e = 1 - Math.exp(-dt * (ruhig.matches ? 34 : 12)), vor = l.auf; let wach = false;
      if (l.griff) wach = true;
      else if (l.stand === 'ueber') { if (!l.frei) { l.auf = Math.min(1, l.auf + dt * 6); if (l.auf >= 1) { l.frei = true; l.x = 0; l.y = 44; l.w = 0; } wach = true; } else { const z = l.ueber, r = Math.abs(z.x - l.x) + Math.abs(z.y - l.y) + Math.abs(z.w - l.w); l.x += (z.x - l.x) * e; l.y += (z.y - l.y) * e; l.w += (z.w - l.w) * e; wach = r > 0.4; } }
      else if (l.frei) { l.x -= l.x * e; l.y += (44 - l.y) * e; l.w -= l.w * e; wach = true; if (Math.abs(l.x) + Math.abs(44 - l.y) + Math.abs(l.w) < 3) { l.frei = false; l.auf = 1; holz(k, zeit(), 0.3, 1.25); } }
      else { const z = l.stand === 'offen' ? 1 : 0, s = klemme(z - l.auf, -dt * 5, dt * 5); l.auf += s; wach = Math.abs(z - l.auf) > 0.001; }
      if (!l.frei && l.auf !== vor) { schleifen(l.auf - vor, dt); if (l.auf <= 0 && vor > 0) holz(k, zeit(), 0.75); else if (l.auf >= 1 && vor < 1) holz(k, zeit(), 0.35, 1.3); }
      if (koerner.length) { wach = true; koerner = koerner.filter(q => { q.vy += 1300 * dt; q.x += q.vx * dt; q.y += q.vy * dt; return q.y < q.bis; }); staubEl.setAttribute('d', koerner.map(q => korn(q.x, q.y, q.g)).join('')); }
      return wach;
    }
    const BEZ = { zu: 'Schublade aufziehen', offen: 'Schublade über die Schüssel halten', ueber: 'Gegen die Schublade klopfen' };
    function ladeStand(s) {
      lade.stand = s; ladeEl.setAttribute('aria-label', BEZ[s]); los(); const n = imKasten(); if (s === 'zu') meldung = '';
      if (s === 'offen') sage(n < 0.4 ? 'Noch nichts drin.' : mass.schmal ? 'Zieh sie über die Schüssel oder tipp noch mal.' : 'Zieh sie nach links über die Schüssel oder tipp noch einmal.');
      if (s === 'ueber') sage(n < 0.4 ? 'Die Schublade ist leer.' : 'Jetzt klopf gegen die Schublade.');
    }
    function klopfen(kraft = 1) {
      const v = lade.voll, n = imKasten(), t = k.jetzt + 0.012, q = mass.schuessel.q, sx = mass.schuessel.x; lade.x += 5; lade.y += 7; lade.w -= 5; los();
      holz(k, t, 0.68 * kraft, zufall(1.05, 1.2)); k.koerper({ t: t + 0.001, pegel: 0.2 * kraft, ziel: kasten(k).stahl, moden: [[612, 0.6, 0.2], [1370, 0.6, 0.16], [2240, 0.35, 0.1], [3310, 0.2, 0.06]] });   // Emaille klingt kurz mit
      if (n > 0.4) {
        const teil = n < 6 ? n : n * zufall(0.42, 0.58), u = teil / n, p2 = { kaffee: v.kaffee * u, mehl: v.mehl * u, fein: v.fein, n: teil }; v.kaffee -= p2.kaffee; v.mehl -= p2.mehl; if (n - teil < 0.4) v.kaffee = v.mehl = 0;
        const oben = schuessel.at(-1); if (oben && Math.abs(oben.mehl / oben.n - p2.mehl / teil) < 0.12 && Math.abs(oben.fein - p2.fein) < 0.1) { oben.n += teil; oben.kaffee += p2.kaffee; oben.mehl += p2.mehl; } else schuessel.push(p2);
        while (schuessel.length > 5 || schuessel.reduce((a, b) => a + b.n, 0) > 210) { if (schuessel.length > 1) schuessel.shift(); else { schuessel[0].n = 210; break; } }
        staubEl.setAttribute('fill', pulverfarbe(p2)[0]); const g = misch(6, 3, v.fein); for (let i = 0; i < 34; i++) koerner.push({ x: sx + zufall(-34, 22) * q, y: -118 * misch(1, q, 0.4) - zufall(0, 46), vx: zufall(-26, 26), vy: zufall(0, 150), g: g * zufall(0.6, 1.2), bis: -52 * q });
        k.stoss({ t: t + 0.06, dauer: 0.2, freq: 1500, bis: 600, q: 0.5, typ: 'lowpass', art: 'rosa', pegel: 0.09 * kraft, an: 0.05, ziel: kasten(k).ein }); k.nach(0.12, schuesselBild);
      }
      if (imKasten() < 0.4) k.nach(0.65, () => { if (lade.stand === 'ueber' && !lade.griff) { ladeStand('zu'); sage(n > 0.4 ? fertig() : 'Leer.'); } });
    }

    /* ----- Mahlgrad ----- */
    const NAMEN = ['grob', 'eher grob', 'mittel', 'eher fein', 'fein'];
    function stelle(g, laut = true) {
      g = klemme(Math.round(g), 0, 4); if (g !== werk.grad && laut) { const b = kasten(k), t = k.jetzt + 0.01, h = 1 + g * 0.05; k.stoss({ t, dauer: 0.006, freq: 3000 * h, q: 1.2, pegel: 0.4, ziel: b.stahl }); k.koerper({ t, pegel: 0.24, ziel: b.stahl, moden: [[930 * h, 0.6, 0.05], [2110 * h, 0.5, 0.035], [3480 * h, 0.25, 0.02]] }); spiele(k, 'tock', t + 0.004, 0.25); }
      werk.grad = g; griffel.setAttribute('transform', `translate(${-48 + g * 24} 0)`); hebel.setAttribute('aria-valuenow', g + 1); hebel.setAttribute('aria-valuetext', NAMEN[g]);
    }

    /* ----- Anzeige ----- */
    const drehungen = () => Math.round(zaehl.grad / 360), um = n => n === 1 ? '1 Umdrehung' : n + ' Umdrehungen';
    const bilanz = () => `Leer. ${um(Math.max(1, drehungen()))} für ${zaehl.bohnen ? zaehl.bohnen + (zaehl.bohnen === 1 ? ' Bohne' : ' Bohnen') + (zaehl.weizen ? ' und Weizen' : '') : 'eine Handvoll Weizen'}. Zieh die Schublade auf.`;
    const fertig = () => { const v = schuessel.at(-1); const mehl = v ? v.mehl / v.n : 0; return mehl > 0.85 ? `Mehl aus der Kaffeemühle, nach ${um(drehungen())}.` : mehl > 0.08 ? 'Kaffee und Mehl gemischt. Das trinkt keiner.' : zaehl.bohnen >= 62 ? `Eine Tasse Kaffee: ${um(drehungen())}, ${zaehl.bohnen} Bohnen.` : `Das waren ${zaehl.bohnen} Bohnen. Für eine Tasse nimmt man etwa 70.`; };
    function sage(s, sek = 5) { meldung = s; meldungBis = performance.now() + sek * 1000; if (standEl.textContent !== s) { standEl.textContent = s; ansage.textContent = s; } }
    function stand() {
      if (meldung && performance.now() < meldungBis && !(griff && werk.v > 60 && !werk.klemmt && performance.now() > meldungBis - 3400)) return; if (werk.klemmt) return; meldung = '';
      const b = drin.filter(x => x.art === 'bohne').length, m = drin.some(x => x.art === 'weizen'), rest = b ? `${b === 1 ? '1 Bohne' : b + ' Bohnen'}${m ? ' und Weizen' : ''}` : 'etwas Weizen', d = Math.floor(zaehl.grad / 360);
      const s = drin.length && !b && !m ? 'Da liegt nur noch ein Stein. Tipp ihn an.' : drin.length ? (zaehl.grad < 90 ? `${rest} im Trichter. Dreh die Kurbel.` : `${um(d)}, noch ${rest}`) : werk.last() > 0.04 && zaehl.grad ? `${um(d)}, der Trichter ist leer` : imKasten() > 0.4 ? (zaehl.fertig ? bilanz() : 'Kurbel weiter, bis es hell schnurrt.') : 'Schütte Bohnen in den Trichter.';
      if (standEl.textContent !== s) standEl.textContent = s;
    }
    let wertAlt = '';
    function kurbelBild() {
      const a = armPfade(werk.phi); $('.seite').setAttribute('d', a.seite); $('.oben').setAttribute('d', a.oben); $('.glanz').setAttribute('d', a.glanz); knauf.setAttribute('transform', `translate(${z1(a.ex)} ${z1(a.ey)})`);
      const b = (werk.phi + 30) * BOGEN, x = Math.cos(b) * 11, y = Math.sin(b) * 3.6; $('.kerbe').setAttribute('d', `M${z1(-x)} ${z1(-364.6 - y)}L${z1(x)} ${z1(-364.6 + y)}V${z1(-362.8 + y)}L${z1(-x)} ${z1(-362.8 - y)}Z`);
      if (wertAlt !== standEl.textContent) { wertAlt = standEl.textContent; kurbel.setAttribute('aria-valuenow', drehungen()); kurbel.setAttribute('aria-valuetext', wertAlt); }
    }
    function zeichne() { teile.forEach((t, i) => { t.el.setAttribute('transform', `translate(${z1(t.x)} ${z1(t.y)}) rotate(${z1(t.w)})`); schatten[i + 1].setAttribute('opacity', klemme(1 - Math.hypot(t.x - t.heim.x, t.y - t.heim.y) / 70, 0, 1).toFixed(2)); }); if (bohnenWach) bohnenBild(); flugBild(); ladeBild(); stand(); kurbelBild(); }

    /* ----- Ein Taktgeber für alles, der nur läuft, solange sich etwas bewegt ----- */
    const zeit = () => (uhr = Math.max(uhr, k.jetzt + 0.012), uhr);
    function los() { if (bildLaeuft) return; bildLaeuft = true; uhr = 0; let still = 0; k.bild((s, d) => { const dt = klemme(d, 0.001, 0.05), w = schritt(dt); still = w ? 0 : still + dt; zeichne(); if (still > 0.25 && !meldung) { werk.aus(k.jetzt); return (bildLaeuft = false); } return true; }); }
    function schritt(dt) {
      let wach = false; const t = zeit(); if (t > k.jetzt + 0.09) uhr = k.jetzt + 0.02;
      if (antriebZiel || Math.abs(antrieb) > 4) { antrieb += (antriebZiel - antrieb) * Math.min(1, dt * 6); if (!antriebZiel && Math.abs(antrieb) < 12) antrieb = 0; werk.soll += antrieb * dt; wach = true; }
      if (griff || antrieb || Math.abs(werk.soll - werk.phi) > 0.05 || Math.abs(werk.v) > 1) { werk.schritt(dt, uhr); wach = true; if (!griff && !antrieb && (werk.klemmt || Math.abs(werk.v) < 25)) werk.soll = werk.phi, werk.v = 0; } else if (werk.dauer) werk.aus(k.jetzt);
      for (const b of teile) wach = behaelterSchritt(b, dt) || wach;
      wach = flugSchritt(dt) || wach; bohnenWach = bohnenSchritt(dt) || bohnenWach && !(bohnenWach = false); wach = bohnenWach || wach; wach = ladeSchritt(dt) || wach; uhr = Math.max(uhr, t) + dt; if (meldung && performance.now() > meldungBis) stand(); return wach;
    }

    const zuschieben = () => { if (lade.stand === 'ueber' && !lade.griff) ladeStand('zu'); };                // die Mühle braucht ihre Schublade
    /* ----- Zeiger ----- */
    const ort = e => new DOMPoint(e.clientX, e.clientY).matrixTransform(welt.getScreenCTM().inverse()), rund = d => d - 360 * Math.round(d / 360);
    function fassen(el, { runter, zug, hoch }) {
      let id = null; el.addEventListener('pointerdown', e => { if (e.button || id !== null) return; const o = ort(e); if (runter(o, e) === false) return; id = e.pointerId; el.setPointerCapture(id); los(); });
      el.addEventListener('pointermove', e => { if (e.pointerId === id) { zug(ort(e)); los(); } });
      for (const art of ['pointerup', 'pointercancel']) el.addEventListener(art, e => { if (e.pointerId !== id) return; id = null; hoch(ort(e), art === 'pointercancel'); los(); });
    }
    /* Der Finger darf eine flache Ellipse oder einen runden Kreis beschreiben: Die Mühle misst, wie rund er kreist. */
    fassen(kurbel, {
      runter(o) { const a = armPfade(werk.phi); griff = { ox: o.x - a.ex, oy: o.y - a.ey, x: a.ex, y: a.ey - ARM + 12, weit: RADIUS, hoch: RADIUS * NEIGUNG }; werk.soll = werk.phi; antrieb = antriebZiel = 0; zuschieben(); },
      zug(o) {
        const g = griff, x = o.x - g.ox, y = o.y - g.oy - ARM + 12; if (Math.hypot(x, y) < 16) return; g.weit = Math.max(g.weit * 0.985, Math.abs(x), 30); g.hoch = Math.max(g.hoch * 0.985, Math.abs(y), 10);
        const r = klemme(g.hoch / g.weit, NEIGUNG, 1), d = rund((Math.atan2(y / r, x) - Math.atan2(g.y / r, g.x)) / BOGEN); g.x = x; g.y = y; werk.soll += d;
        if (r < 0.5) werk.soll += rund(Math.atan2(y / NEIGUNG, x) / BOGEN - werk.soll) * Math.min(0.15, Math.abs(d) / 90);
      },
      hoch() { griff = null; werk.soll = werk.phi + (werk.klemmt ? 0 : klemme(werk.v * 0.05 * (1 - werk.last()), -30, 40)); }
    });
    fassen(hebel, { runter(o) { stelle((o.x + 48) / 24); }, zug(o) { stelle((o.x + 48) / 24); }, hoch() {} });
    for (const t of teile) fassen(t.el, {
      runter(o) { t.griff = { dx: o.x - t.x, dy: o.y - t.y, x: o.x, y: o.y, zx: t.x, zy: t.y, weit: false, war: t.guss }; },
      zug(o) { const g = t.griff; if (!g.weit) { if (Math.hypot(o.x - g.x, o.y - g.y) < 7) return; g.weit = true; t.guss = 0; rascheln(4); } const gr = mass.breit / mass.s; g.zx = klemme(o.x - g.dx, -gr / 2, gr / 2 + 60); g.zy = klemme(o.y - g.dy, -470, t.heim.y); },
      hoch(o, abbruch) { const g = t.griff; t.griff = null; if (!g.weit && !abbruch && !g.war) giessen(t, PORTION); else if (g.weit) rascheln(3); }
    });
    fassen(ladeEl, {
      runter(o) { lade.griff = { x: o.x, y: o.y, auf: lade.auf, lx: lade.x, ly: lade.y, weit: false }; },
      zug(o) {
        const g = lade.griff, dx = o.x - g.x, dy = o.y - g.y; if (!g.weit && Math.hypot(dx, dy) < 6) return; g.weit = true;
        if (!lade.frei) { const vor = lade.auf; lade.auf = klemme(g.auf + dy / 44, 0, 1); if (lade.auf !== vor) schleifen(lade.auf - vor, 0.016); if (lade.auf >= 1 && vor < 1) holz(k, zeit(), 0.35, 1.3); if (lade.auf > 0.6 && Math.hypot(dx, dy - (1 - g.auf) * 44) > 34 || Math.abs(dx) > 40) { lade.frei = true; g.lx = 0; g.ly = 44 - (1 - g.auf) * 44; } }
        if (lade.frei) { lade.x = g.lx + dx; lade.y = Math.min(g.ly + dy, 50); const u = klemme((lade.x / lade.ueber.x - 0.4) / 0.5, 0, 1); lade.w = lade.ueber.w * u * u * (3 - 2 * u); }
      },
      hoch(o, abbruch) {
        const g = lade.griff; lade.griff = null; if (!g.weit) { if (!abbruch) ladeTipp(); return; }
        if (lade.frei) ladeStand(lade.x < lade.ueber.x * 0.5 ? 'ueber' : 'offen'); else { ladeStand(lade.auf > 0.4 ? 'offen' : 'zu'); }
      }
    });
    function ladeTipp() { if (lade.stand === 'zu') ladeStand('offen'); else if (lade.stand === 'offen') ladeStand(imKasten() > 0.4 ? 'ueber' : 'zu'); else klopfen(); }
    steinEl.addEventListener('pointerdown', e => { if (!e.button) steinHeraus(); });
    szene.addEventListener('pointerdown', los);

    /* ----- Tastatur ----- */
    const taste = e => e.key === 'Enter' || e.key === ' ';
    for (const t of teile) t.el.addEventListener('keydown', e => { if (taste(e)) { e.preventDefault(); if (!e.repeat) giessen(t, PORTION); } });
    ladeEl.addEventListener('keydown', e => { if (taste(e)) { e.preventDefault(); if (!e.repeat) { ladeTipp(); los(); } } });
    steinEl.addEventListener('keydown', e => { if (taste(e)) { e.preventDefault(); steinHeraus(); } });
    hebel.addEventListener('keydown', e => { const s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (s) { e.preventDefault(); stelle(werk.grad + s); } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); stelle(e.key === 'End' ? 4 : 0); } });
    kurbel.addEventListener('keydown', e => { const s = { ArrowRight: 1, ArrowUp: 1, ' ': 1, Enter: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!s) return; e.preventDefault(); if (!griff) antriebZiel = s * (e.shiftKey ? 640 : 430); zuschieben(); los(); });
    kurbel.addEventListener('keyup', () => { antriebZiel = 0; }); kurbel.addEventListener('blur', () => { antriebZiel = 0; });

    for (let i = 0; i < PORTION; i++) { const b = neueBohne('bohne'); einlegen(b, 0); Object.assign(b, PLAETZE[b.platz]); }
    werk.phi = werk.soll = 28; stelle(2, false); new ResizeObserver(layout).observe(buehne); layout();

    const bis = async (fn, sek) => { for (let n = sek * 20; n-- > 0 && !fn();) await k.warte(0.05); };
    return {
      async vorfuehren() {
        vorfuehrung = true; if (werk.klemmt) { werk.loesen(); steinHoch(); } if (lade.stand !== 'zu') ladeStand('zu'); await k.warte(0.15);
        if (drin.length < 22) { giessen(teile[0], 24); await bis(() => !teile[0].guss && !flug.length, 3); await k.warte(0.25); }
        werk.rate = Math.max(3, drin.length / 6.5); sage('Jede Bohne bricht einzeln.', 2); antriebZiel = 560; los(); await bis(() => zaehl.fertig || !drin.length && werk.last() < 0.05, 6.4); await k.warte(0.75);      // leer schnurrt der Stahl
        antriebZiel = 0; werk.rate = 0; await k.warte(0.35); ladeStand('offen'); await k.warte(0.6); ladeStand('ueber'); await k.warte(0.75);
        for (const f of [0.8, 1, 0.9]) { if (lade.stand !== 'ueber') break; klopfen(f); await k.warte(0.36); }
        lade.voll.kaffee = lade.voll.mehl = 0; ladeStand('zu'); sage(fertig(), 3); await k.warte(0.5); if (!drin.length) { giessen(teile[0], PORTION); await bis(() => !teile[0].guss && !flug.length, 3); } await k.warte(0.8); vorfuehrung = false;
      },
      ruhe({ eingriff = false } = {}) {
        vorfuehrung = false; bildLaeuft = false; antrieb = antriebZiel = 0; werk.rate = 0; werk.vergiss(); uhr = 0; for (const t of teile) t.guss = 0;
        if (eingriff) return;                                                // was gerade unterwegs ist, kehrt mit dem nächsten Bild von dort zurück, wo es ist
        griff = null; for (const t of teile) { t.griff = null; Object.assign(t, { x: t.heim.x, y: t.heim.y, w: 0 }); }
        for (const b of flug) { einlegen(b, 0); Object.assign(b, PLAETZE[b.platz], { w: b.w % 60 }); } flug = []; for (const b of drin) { const { x, z, h } = PLAETZE[b.platz]; Object.assign(b, { x, z, h }); } schluckt = []; if (steinLos) { liegen({ ...steinLos, y: steinLos.boden }); steinLos = null; }
        koerner = []; staubEl.setAttribute('d', ''); schuesselBild(); Object.assign(lade, { stand: 'zu', auf: 0, frei: false, x: 0, y: 0, w: 0, griff: null }); ladeEl.setAttribute('aria-label', BEZ.zu); meldung = ''; bohnenWach = true; zeichne(); bohnenWach = false;
      }
    };
  }

  const m = X + '-m-', arm0 = armPfade(24);
  Museum.exponat({
    id: X, name: 'Handkaffeemühle', zeit: 'In deutschen Küchen von etwa 1850 bis in die 1970er Jahre',
    bedienung: 'Dreh die Kurbel im Kreis, bis die Mühle leer schnurrt, dann zieh die Schublade auf und klopf das Pulver in die Schüssel. Aus Dose und Sack schüttest du nach, am roten Hebel stellst du den Mahlgrad.',
    schild: {
      was: 'Zum Mahlen setzte man sich hin und hielt die Mühle zwischen den Beinen fest, daher der Name Schoßmühle. Etwa ab 1850 wurde sie in großer Zahl gebaut. Eine Leserin der Rheinpfalz erinnert sich, dass sie und ihr Bruder auch Weizen vom Feld damit mahlen mussten, je eine halbe Stunde, dann war der andere dran.',
      ende: 'Ab 1962 verkaufte Melitta Kaffee schon gemahlen und vakuumverpackt. Wer weiter selbst mahlte, brauchte bald keine Kurbel mehr: Spätestens ab den 1960er Jahren verdrängten elektrische Mühlen die Handmühle, Anfang der 1970er eroberten sie nach und nach den Markt. In den kleinen Geräten für zu Hause kreist meist ein Messer, das die Bohnen zerschlägt.',
      klang: 'Rohe Kaffeebohnen lassen sich fast platt drücken, geröstete brechen sofort. Ein Kegel mit eingeschnittenen Rillen drückt sie einzeln gegen einen Kranz, jeder Bruch ist ein eigenes Knacken, und der Holzkasten klingt mit. Die Splitter rutschen in den enger werdenden Spalt und brechen weiter, deshalb knistert es noch, wenn der Trichter schon leer ist. Danach streift nur noch Rille an Rille, und die Mühle schnurrt.'
    },
    quellen: [
      { titel: 'Wikipedia: Kaffeemühle, Abschnitte zu Schoßmühlen und Kegelmahlwerk', url: 'https://de.wikipedia.org/wiki/Kaffeem%C3%BChle' },
      { titel: 'Kaffeemühlenmuseum Wiernsheim, Audioguide: Das 20. Jahrhundert', url: 'https://www.museum.de/audioguide/422/17/DE' },
      { titel: 'Die Rheinpfalz, 2015: Schluck für Schluck Nostalgie, Leser erzählen von ihren Kaffeemühlen', url: 'https://www.rheinpfalz.de/lokal/landau_artikel,-schluck-f%C3%BCr-schluck-nostalgie-_arid,471642.html' },
      { titel: 'Lebensmittel Praxis: Melitta und der vakuumverpackte Kaffee', url: 'https://lebensmittelpraxis.de/marken-kaffee/13234-melitta-melitta-macht-kaffee-zum-genuss.html' },
      { titel: 'ZwickRoell und Hochschule Geisenheim: Wie Kaffeebohnen unter Druck brechen', url: 'https://www.zwickroell.com/news-events/case-studies/geisenheim-university/' },
      { titel: 'Patent DE 548554, 1932: Mahlkegel, Mahlring und Stellschraube einer Schoßkaffeemühle', url: 'https://patents.google.com/patent/DE548554C/de' },
      { titel: 'Patentanmeldung P 42226, 1950: Kaffeemühle mit Vorbrecher und Stellhebel in Rasten', url: 'https://patents.google.com/patent/DEP0042226DA/de' },
      { titel: 'Jura: 70 Bohnen für eine Tasse Kaffee', url: 'https://www.jura.com/en/about-coffee/barista-overview/70-bohnen-fuer-eine-tasse-kaffee' },
      { titel: 'EurekAlert, 2025: Steine zwischen Kaffeebohnen, am Klang erkannt', url: 'https://www.eurekalert.org/news-releases/1077439' }
    ],
    mini: `<svg viewBox="0 0 240 200" aria-hidden="true"><defs>${verlauf(m)}${teileDefs(m)}</defs><g transform="translate(88 199) scale(.452)"><path d="M-134-3H134L156 3H-120ZM196-4H290L318 3H206Z" fill="rgba(0,0,0,.22)"/><g transform="translate(236 -64)">${dose(m)}${haufen(m, DOSENVORRAT)}<path d="M-51-62A51 16 0 0 0 51-62L48-62A48 13.6 0 0 1-48-62Z" fill="#f4826a"/></g>${kastenSvg(m, false)}${ladeSvg(m, false)}${trichterHinten(m)}${haufen(m, [[-62, -318, 20, 'bohne0'], [-30, -326, -20, 'bohne1'], [4, -328, 10, 'bohne0'], [38, -325, -30, 'bohne1'], [66, -317, 24, 'bohne0'], [-44, -307, 40, 'bohne1'], [-14, -311, 0, 'bohne0'], [20, -310, 26, 'bohne1'], [48, -304, -12, 'bohne0'], [-24, -297, -16, 'bohne0'], [6, -294, 30, 'bohne1'], [30, -295, 0, 'bohne0']])}${trichterVorn(m)}${buegel}<path d="${arm0.seite}" fill="${S.dunkel}"/><path d="${arm0.oben}" fill="${S.grund}"/><path d="${arm0.glanz}" fill="${S.glanz}"/>${nabe}<g transform="translate(${z1(arm0.ex)} ${z1(arm0.ey)})">${knaufSvg(m)}</g></g></svg>`,
    probe(k, t) {                                                            // ein paar Bohnen fallen hinein, werden gemahlen, dann läuft die Mühle leer
      for (let i = 0; i < 8; i++) landen(k, t + 0.01 + i * 0.045 + zufall(0, 0.03), i / 16);
      let rest = 8, s = 0.42; const w = mahlwerk(k, { voll: () => rest > 0, nimm: () => rest-- > 0 ? 'bohne' : null, pulver() {}, gedreht() {}, klemmt() {}, frei() {} }), dt = 1 / 90; w.rate = 3.6;
      for (; s < 2.75; s += dt) { w.soll += klemme((s - 0.42) / 0.25, 0, 1) * klemme((2.75 - s) / 0.12, 0, 1) * (560 + 70 * Math.sin(s * 5)) * dt; w.schritt(dt, t + s); }
      w.aus(t + s); return 2.95;
    },
    aufbau
  });
})();
