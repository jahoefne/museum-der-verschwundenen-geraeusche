/* Dampflokomotive: aufgeschnittene Zweizylinderlok. Ein Laufmodell (Dampf, Reibung, Bremse) rechnet auf der Audio-Uhr
   ein Stück voraus und löst Auspuffschläge, Schienenstöße und Pumpenhübe aus. Das Bild liest denselben Verlauf. */
(() => {
  'use strict';
  const { sin, cos, exp, PI, min, max, abs, sqrt, floor, random, pow, atan2, asin, tanh } = Math, TAU = PI * 2, GRAD = 180 / PI;
  const leicht = (a, s = .08) => a * (1 + (random() * 2 - 1) * s), klemme = (x, a = 0, b = 1) => max(a, min(b, x)), misch = (a, b, x) => a + (b - a) * x;

  /* ---------- Maße: 80 Einheiten je Meter, Schienenoberkante bei y = 0, die Lok fährt nach rechts ---------- */
  const M = 80, RAD_M = .875, RAD = 70, ACHSEN = [412, 262, 112], AY = -70, KURBEL = 26, STANGE = 200, LAUF = [652, -36, 36];
  const SCHIENE = 15, SCHLAG_M = TAU * RAD_M / 4;           // Meter je Schienenlänge und je Auspuffschlag
  /* Der Auslass öffnet kurz vor dem Totpunkt, viermal je Umdrehung. Keine Steuerung ist ganz gleichmäßig eingestellt. */
  const TAKT = [{ w: 70, p: .86, f: .95 }, { w: 160, p: 1, f: 1 }, { w: 251.5, p: .8, f: 1.05 }, { w: 338, p: .93, f: .98 }];

  /* ---------- Klang ---------- */
  const druckstoesse = new WeakMap();
  /* Druckwelle eines Schlags: steiler Anstieg, dann schwingt die Rauchkammer nach. */
  function druckstoss(c) {
    if (druckstoesse.has(c)) return druckstoesse.get(c);
    const sr = c.sampleRate, n = floor(sr * .2), b = c.createBuffer(1, n, sr), d = b.getChannelData(0); let tief = 0;
    for (let i = 0; i < n; i++) { const s = i / sr; tief += .22 * ((random() * 2 - 1) - tief); d[i] = min(1, s / .0035) * (cos(TAU * 61 * s) * exp(-s * 24) + .45 * cos(TAU * 118 * s + 1) * exp(-s * 38) + tief * 1.5 * exp(-s * 46)) * min(1, (n - i) / 400); }
    druckstoesse.set(c, b); return b;
  }
  const kurve = (() => { const f = new Float32Array(1025); for (let i = 0; i < 1025; i++) f[i] = tanh((i / 512 - 1) * 2.4) / tanh(2.4); return f; })();

  function klangwerk(k, t0) {
    const c = k.ctx, aus = c.createGain(), halle = k.hall('halle', .14), quellen = []; aus.connect(k.aus);
    const g = v => { const x = c.createGain(); x.gain.value = v; return x; };
    const bq = (typ, f, q = 1, db = 0) => { const x = c.createBiquadFilter(); x.type = typ; x.frequency.value = f; x.Q.value = q; x.gain.value = db; return x; };
    const kette = (...n) => { for (let i = 1; i < n.length; i++) n[i - 1].connect(n[i]); return n.at(-1); };
    const rausch = art => { const r = k.rauschen(art); r.start(t0, random() * 3.5); quellen.push(r); return r; };
    const osz = (typ, f) => { const o = k.merke(c.createOscillator()); o.type = typ; o.frequency.value = f; o.start(t0); quellen.push(o); return o; };
    const zu = (p, v, t, tau = .05) => p.setTargetAtTime(v, t, tau);

    /* Schornstein: ein beidseitig offenes Rohr von gut einem Meter, von heißem Dampf durchströmt */
    const kamin = g(1), formen = c.createWaveShaper(); formen.curve = kurve;
    const rohr = kette(kamin, bq('highpass', 52, .7), bq('peaking', 176, 2.3, 8), bq('peaking', 352, 2.6, 6), bq('peaking', 545, 2.6, 5), bq('peaking', 1150, 1.3, 3), g(.62), formen, bq('lowpass', 4300, .5), g(.42));
    rohr.connect(aus); rohr.connect(halle);
    const bauch = g(0), hauch = g(0);
    kette(rausch('rosa'), bq('lowpass', 1700, .4), bauch, kamin); kette(rausch('weiss'), bq('bandpass', 2500, .5), hauch, kamin);

    /* Zylinderhähne */
    const hahn = g(0); kette(rausch('weiss'), bq('highpass', 900, .5), bq('bandpass', 2700, .5), bq('lowpass', 5200, .5), hahn, aus); hahn.connect(halle);
    /* Rollen auf der Schiene */
    const rollen = g(0), rollton = bq('lowpass', 180, .6); kette(rausch('rosa'), rollton, rollen, aus);
    /* Bremse: Klötze reiben, dazu ein wandernder Quietschton */
    const reiben = g(0), quietsch = g(0), wirr = rausch('braun'), hub = g(75), toene = [[1210, .5], [1835, .34], [2710, .13]].map(([f, p]) => { const o = osz('triangle', f), x = g(p), l = osz('sine', leicht(23, .4)), lg = g(p * .55); wirr.connect(hub); hub.connect(o.frequency); kette(l, lg); lg.connect(x.gain); kette(o, x, quietsch); return { o, f }; });
    kette(rausch('rosa'), bq('bandpass', 760, .7), reiben, aus); kette(quietsch, bq('lowpass', 3600, .5), aus); quietsch.connect(halle);
    /* Schleudern: Radreifen schmirgeln auf der Schiene */
    const schmirgel = g(0), schmirgelton = bq('bandpass', 1500, 2.2); kette(rausch('weiss'), schmirgelton, schmirgel, aus);
    /* Im Stand: Hilfsbläser im Schornstein, Sieden im Kessel, feines Säuseln an den Ventilen */
    const ruheton = g(0), saeusel = bq('bandpass', 1500, 1.6), wander = osz('sine', .23), wg = g(420); kette(wander, wg); wg.connect(saeusel.frequency);
    kette(rausch('rosa'), bq('bandpass', 420, .6), g(.5), ruheton, aus); kette(rausch('weiss'), saeusel, g(.2), ruheton); kette(rausch('braun'), bq('lowpass', 130, .7), g(.36), ruheton);
    /* Sicherheitsventil */
    const ventil = g(0); kette(rausch('weiss'), bq('bandpass', 1500, .35), bq('lowpass', 4200, .5), ventil, aus); kette(rausch('braun'), g(.8), ventil); ventil.connect(halle);
    let letzter = 0, dicht = true;

    return {
      /* kraft 0..1: Druck beim Auslass. n: Schläge pro Sekunde. Bei hohem Tempo füllt sich die Lücke, die Schläge verschmelzen. */
      schlag(t, kraft, n, i) {
        const u = TAKT[i], h = klemme(kraft), eng = klemme((n - 6) / 12), rest = .24 * eng, p = pow(h, .55) * u.p * leicht(1, .07) * (1 - .38 * eng), an = .0025 + .008 * (1 - h), ab = min(.04 + .075 * h, .36 / max(n, 1));
        zu(bauch.gain, p * 1.5, t, an); zu(bauch.gain, p * 1.5 * rest, t + an * 3 + .016 * h * (1 - .8 * eng), ab);
        zu(hauch.gain, p * (.05 + .3 * h), t, an * .7); zu(hauch.gain, p * .2 * h * rest, t + an * 2.6, ab * .62);
        if (h > .015) { const q = k.merke(c.createBufferSource()), x = g(p * .8 * (1 - .45 * eng)); q.buffer = druckstoss(c); q.playbackRate.value = leicht((.82 + .4 * h) * u.f, .035); q.connect(x).connect(kamin); q.start(t); }
        letzter = t; dicht = false;
      },
      still(t, n) { if (!dicht && t - letzter > max(.3, 2.2 / max(n, .1))) { zu(bauch.gain, 0, t, .08); zu(hauch.gain, 0, t, .05); dicht = true; } },
      hahn(t, p, dauer) { zu(hahn.gain, p * .21, t, .018); zu(hahn.gain, p * .012, t + dauer, .05); },
      hahnZu(t) { zu(hahn.gain, 0, t, .05); },
      dauer(t, z) {
        zu(rollen.gain, .55 * pow(klemme(z.v / 25), .8), t); zu(rollton.frequency, 140 + 22 * z.v, t);
        const b = z.bz * klemme(z.v * 1.6), laut = b * (.62 + .38 * sin(z.th + 1)) * (z.v < 5 ? 1 : max(.12, 1 - (z.v - 5) / 9));
        zu(reiben.gain, .42 * b * klemme(.35 + z.v / 14), t); zu(quietsch.gain, .15 * laut * laut, t, .05); toene.forEach(x => zu(x.o.frequency, x.f * (.9 + .1 * klemme(z.v / 5)), t, .08));
        zu(schmirgel.gain, .16 * klemme(z.schlupf / 7), t, .03); zu(schmirgelton.frequency, 900 + 70 * z.schlupf, t);
        zu(ruheton.gain, .17 - .11 * klemme(z.v / 6), t, .4);
      },
      ventil(t, an) { zu(ventil.gain, an ? .3 : 0, t, an ? .035 : .06); if (!an) k.stoss({ t: t + .12, dauer: .02, freq: 900, pegel: .2 }); },
      halt(t) { zu(aus.gain, 0, t, .5); quellen.forEach(q => { try { q.stop(t + 3); } catch {} }); }
    };
  }

  /* Pfeife: eine Glocke über einem Ringspalt. Halb gezogen spricht sie tiefer an als ganz gezogen. */
  function pfeife(k, t) {
    const c = k.ctx, aus = c.createGain(), quellen = [], g = v => { const x = c.createGain(); x.gain.value = v; return x; }; aus.gain.value = 0;
    const f0 = 470, stimmen = [[1, .5], [1.0045, .22], [2, .035], [3, .11], [5, .025]].map(([v, p]) => { const o = k.merke(c.createOscillator()), x = g(p); o.frequency.value = f0 * v * .8; o.connect(x).connect(aus); o.start(t); quellen.push(o); return { o, v }; });
    const atem = k.rauschen(), am = c.createBiquadFilter(), ag = g(.55), zisch = c.createBiquadFilter(), zg = g(0), beben = k.rauschen('rosa'), bf = c.createBiquadFilter(), bg = g(.35);
    am.type = 'bandpass'; am.Q.value = 7; am.frequency.value = f0; zisch.type = 'bandpass'; zisch.Q.value = .5; zisch.frequency.value = 2600; bf.type = 'lowpass'; bf.frequency.value = 22;
    atem.connect(am).connect(ag).connect(aus); atem.connect(zisch).connect(zg).connect(k.aus); beben.connect(bf).connect(bg).connect(aus.gain); atem.start(t, random() * 3); beben.start(t, random() * 3); quellen.push(atem, beben); bg.gain.value = 0;
    const echo = c.createDelay(1), ef = c.createBiquadFilter(), eg = g(.16); echo.delayTime.value = .46; ef.type = 'lowpass'; ef.frequency.value = 900;   // Waldrand
    aus.connect(k.aus); aus.connect(k.hall('halle', .3)); aus.connect(echo).connect(ef).connect(eg).connect(k.aus);
    return {
      zug(z, u, druck = 1) {
        const spricht = klemme((z - .1) / .22), hoch = klemme((z - .4) / .55), s = hoch * hoch * (3 - 2 * hoch), f = misch(372, 498, s) * (1 + .035 * (z - .5)) * (.97 + .03 * druck);
        stimmen.forEach(x => x.o.frequency.setTargetAtTime(f * x.v, u, .035)); am.frequency.setTargetAtTime(f, u, .035);
        const p = spricht * (.2 + .18 * s) * druck; aus.gain.setTargetAtTime(p, u, .03); bg.gain.setTargetAtTime(p * .5, u, .05); zg.gain.setTargetAtTime(klemme(z * 3) * (.05 + .05 * z), u, .03);
      },
      halt(u) { stimmen.forEach(x => x.o.frequency.setTargetAtTime(330 * x.v, u, .09)); aus.gain.setTargetAtTime(0, u, .045); bg.gain.setTargetAtTime(0, u, .03); zg.gain.setTargetAtTime(0, u + .03, .07); quellen.forEach(q => { try { q.stop(u + .8); } catch {} }); }
    };
  }

  const ton = {
    /* Räder und Gestänge lösen sich aus der Ruhe: Reibung, die ruckt und immer schneller nachgibt */
    aechzen(k, t, p = 1) { let x = 0, d = .085; for (let i = 0; i < 11; i++) { k.koerper({ t: t + x, pegel: .2 * p * (.5 + i / 14), streuung: .04, moden: [[96, .8, .05], [187 + i * 5, .7, .06], [402 + i * 9, .35, .035], [905, .12, .02]] }); x += leicht(d, .25); d *= .86; } },
    pumpe(k, t, auf, p) {
      k.stoss({ t, an: .006, dauer: .13, freq: auf ? 760 : 590, bis: auf ? 420 : 340, q: .7, art: 'rosa', pegel: .2 * p });
      k.koerper({ t: t + .018, pegel: .24 * p, streuung: .03, moden: [[auf ? 98 : 84, .9, .07], [231, .45, .05], [640, .3, .035], [1370, .16, .03], [2240, .06, .025]] }); k.stoss({ t: t + .018, dauer: .006, freq: 2100, q: 1.4, pegel: .1 * p });
    },
    fuge(k, t, v, p) { const a = p * klemme(.3 + v / 16); k.koerper({ t, pegel: .34 * a, streuung: .05, moden: [[71, 1, .07], [158, .6, .05], [436, .35, .03], [1010, .12, .02]] }); k.stoss({ t, dauer: .007, freq: leicht(1700, .15), q: 1.1, pegel: .26 * a }); },
    gestaenge(k, t, p) { k.koerper({ t, pegel: .09 * p, streuung: .03, moden: [[318, .5, .03], [742, .6, .06], [1690, .4, .07], [2930, .14, .04]] }); },
    luft(k, t, p, auf) { k.stoss({ t, an: .01, dauer: .18 + .45 * p, freq: auf ? 2600 : 1700, bis: auf ? 1200 : 900, q: .6, pegel: .06 + .16 * p }); },
    dampfzug(k, t, p) { k.stoss({ t, an: .1, dauer: .4, freq: 420, bis: 950, q: .8, art: 'rosa', pegel: .3 * p }); },
    raste(k, t, p = 1) { k.stoss({ t, dauer: .004, freq: leicht(2300), q: 1.4, pegel: .13 * p }); k.koerper({ t, pegel: .08 * p, moden: [[410, .6, .03], [1180, .5, .03], [2460, .2, .03]] }); },
    halt(k, t) { k.koerper({ t, pegel: .28, moden: [[63, 1, .11], [139, .6, .08], [330, .3, .05], [820, .1, .04]] }); k.koerper({ t: t + .16, pegel: .16, moden: [[71, 1, .09], [228, .5, .06]] }); },
    sand(k, t) { k.koerper({ t, pegel: .16, moden: [[520, .7, .09], [1140, .5, .08], [1910, .25, .06]] }); for (let i = 0; i < 5; i++) k.stoss({ t: t + .1 + i * .22, an: .08, dauer: .2, freq: leicht(3000, .1), q: .7, pegel: .035 }); }
  };

  function probe(k, t0) {
    const t = max(t0, k.jetzt + .005) + .02, w = klangwerk(k, t - .015), zeiten = []; for (let i = 0; i < 13; i++) zeiten.push(.98 * (sqrt(i + 1) - 1));
    zeiten.forEach((x, i) => { const n = 1 / (.98 * (sqrt(i + 2) - sqrt(i + 1))); w.schlag(t + x, .8 - .022 * i, n, i % 4); if (i < 4) w.hahn(t + x + .06, .5 - .1 * i, .16); if (i % 2) ton.gestaenge(k, t + x + .04, .8); });
    w.hahnZu(t + 1.2); const ende = zeiten.at(-1); w.still(t + ende + .32, 9);
    const p = pfeife(k, t + 1.5); p.zug(.4, t + 1.52); p.zug(1, t + 1.66); p.halt(t + 2.42); w.halt(t + ende + .1); return 3;
  }

  /* ---------- Zeichnung ---------- */
  const F = { schwarz: ['#2d2c31', '#1c1b1f', '#55545c'], tief: ['#211f23', '#151417', '#3a383f'], graphit: ['#403e44', '#2b292e', '#68666e'], rot: ['#c8342b', '#97241d', '#e8695c'], stahl: ['#c7ced2', '#939da3', '#f3f6f7'], matt: ['#8b949a', '#646d73', '#b9c1c6'], messing: ['#dba93c', '#a87619', '#f8da8c'], gruen: ['#2c4a44', '#1c322e', '#4a766e'], holz: ['#8a4f2b', '#62351b', '#b5764a'], creme: ['#f7edd8', '#dccdb0', '#fffaf0'], schnitt: '#e04a38' };
  let nr = 0;
  /* Grundton, darauf beschnitten die Schattenfläche rechts und unten und die Lichtkante oben und links */
  const teil = (d, [g, s, l], schatten, licht) => { const id = 'dampflok-c' + ++nr; return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})"><path fill="${g}" d="${d}"/>${schatten ? `<path fill="${s}" d="${schatten}"/>` : ''}${licht ? `<path fill="${l}" d="${licht}"/>` : ''}</g>`; };
  const kasten = (x, y, w, h, r, f, { re = 4, un = 4, li = 2.4 } = {}) => teil(`M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${2 * r - w}q${-r} 0 ${-r} ${-r}v${2 * r - h}q0 ${-r} ${r} ${-r}z`, f, `M${x + w} ${y}v${h}h${-w}l${un * 1.5} ${-un}h${w - re - un * 1.5}v${re * 1.5 - h + un}z`, `M${x} ${y + h}v${-h}h${w}l${-li} ${li}h${li * 2 + r * .3 - w}L${x + li} ${y + r * .3 + li}v${h - r * .3 - 2 * li}z`);
  const pol = (r, w) => `${(r * cos(w / GRAD)).toFixed(2)} ${(r * sin(w / GRAD)).toFixed(2)}`;
  const ring = (a, b, v, z) => `M${pol(a, v)}A${a} ${a} 0 ${z - v > 180 ? 1 : 0} 1 ${pol(a, z)}L${pol(b, z)}A${b} ${b} 0 ${z - v > 180 ? 1 : 0} 0 ${pol(b, v)}z`;
  const mond = (r, v, z, k = 1.35) => `M${pol(r, v)}A${r} ${r} 0 ${z - v > 180 ? 1 : 0} 1 ${pol(r, z)}A${r * k} ${r * k} 0 0 0 ${pol(r, v)}z`;
  const knopf = (x, y, r, [g, s, l]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${s}"/><circle cx="${x - r * .09}" cy="${y - r * .09}" r="${r * .88}" fill="${g}"/><path transform="translate(${x} ${y})" d="${mond(r * .9, 175, 275, 1.12)}" fill="${l}"/>`;
  const nieten = (x, y, n, dx, dy, farbe = '#1c1b1f') => Array.from({ length: n }, (_, i) => `<circle cx="${x + i * dx}" cy="${y + i * dy}" r="1.7" fill="${farbe}"/>`).join('');

  const speichen = n => `<g class="speichen">${Array.from({ length: n }, (_, i) => `<path transform="rotate(${(i + .5) * 360 / n})" d="M-3.9-14L-2.7-56h5.4L3.9-14z"/>`).join('')}</g>`;
  const treibrad = (x, haupt) => `<g transform="translate(${x} ${AY})"><circle r="${RAD + 3}" fill="#59626a"/><circle r="${RAD}" fill="#b3bcc1"/><path fill="#eef2f3" d="${ring(RAD, RAD - 3, 170, 290)}"/><path fill="#87929a" d="${ring(RAD, RAD - 7.5, -12, 125)}"/><circle r="62" fill="#2a1412"/><circle class="wisch" r="55" fill="#93271f" opacity="0"/>
    <g class="dreh" fill="#c8342b">${speichen(15)}<path fill-rule="evenodd" d="M62 0A62 62 0 1 1-62 0 62 62 0 0 1 62 0zM54 0A54 54 0 1 0-54 0 54 54 0 0 0 54 0z"/><path fill="#a92a22" d="M${pol(56, haupt ? 122 : 134)}A56 56 0 0 1 ${pol(56, haupt ? 238 : 226)}z"/><path fill="#8d2019" d="M${pol(56, haupt ? 122 : 134)}L${pol(56, haupt ? 238 : 226)}l-3 2L${pol(53, haupt ? 125 : 137)}z"/><circle r="18"/><path fill="#d94a3e" d="M-9-15L${KURBEL}-12a12 12 0 0 1 0 24L-9 15a15 15 0 0 1 0-30z"/><circle r="9" fill="#939da3"/><circle cx="-1" cy="-1" r="7" fill="#c7ced2"/></g>
    <path d="${mond(62, -25, 125, 1.3)}" fill="#1a0a08" opacity=".26"/><path d="${mond(62, 178, 282, 1.13)}" fill="#ffd9c9" opacity=".22"/></g>`;
  const laufrad = `<g transform="translate(${LAUF[0]} ${LAUF[1]})"><circle r="39" fill="#59626a"/><circle r="36" fill="#b3bcc1"/><path fill="#eef2f3" d="${ring(36, 33.6, 170, 290)}"/><path fill="#87929a" d="${ring(36, 31, -12, 125)}"/><circle r="30" fill="#2a1412"/><g class="lauf" fill="#c8342b">${Array.from({ length: 10 }, (_, i) => `<path transform="rotate(${i * 36})" d="M-2.6-8L-1.9-27h3.8L2.6-8z"/>`).join('')}<path fill-rule="evenodd" d="M30 0A30 30 0 1 1-30 0 30 30 0 0 1 30 0zM25 0A25 25 0 1 0-25 0 25 25 0 0 0 25 0z"/><circle r="10"/></g><circle r="5.500" fill="#c7ced2"/><path d="${mond(30, -25, 125, 1.3)}" fill="#1a0a08" opacity=".26"/></g>`;
  const pumpe = `<g class="pumpe"><path fill="#151417" opacity=".5" d="M494-250h34v98h-34z"/><rect x="503" y="-212" width="7" height="24" fill="#646d73"/><g class="pumpstange"><rect x="502" y="-216" width="9" height="30" fill="#c7ced2"/><rect x="502" y="-216" width="3" height="30" fill="#f3f6f7"/><rect x="499" y="-203" width="15" height="4" rx="1" fill="#8b949a"/></g>${kasten(490, -254, 33, 42, 5, F.graphit)}<path fill="#68666e" d="M487-251h39v4h-39zM487-219h39v4h-39z"/>${kasten(488, -190, 37, 38, 5, F.graphit)}<path fill="#68666e" d="M485-188h43v4h-43zM492-176h29v2h-29zM492-169h29v2h-29zM492-162h29v2h-29z"/>${kasten(501, -262, 11, 10, 3, F.messing, { re: 2, un: 2, li: 1.6 })}</g>`;

  /* Kessel, Rauchkammer, Führerhaus: alles, was mit jedem Schlag ein wenig wiegt */
  const AUFBAU = `
    <path fill="#1c1b1f" d="M60-160H176V-98H60z"/>
    ${teil('M56-286H542V-152H56z', F.schwarz, 'M56-190H542V-152H56z', 'M56-286H542V-283.500H56z')}
    <path fill="#3c3b41" d="M56-283.500H542v9H56z"/><path fill="#5d5c65" d="M66-263H536v4H66z"/>
    ${[168, 292, 416, 533].map(x => `<path fill="#46454c" d="M${x}-287h7v97h-7z"/><path fill="#26252a" d="M${x}-190h7v38h-7z"/><path fill="#7a7982" d="M${x}-263h7v4h-7z"/>`).join('')}
    <path fill="#1c1b1f" d="M70-228H538v3H70z"/><path fill="#9aa3a9" d="M70-232H538v4H70z"/>${[96, 214, 338, 458].map(x => `<rect x="${x}" y="-236" width="6" height="11" rx="2" fill="#8b949a"/>`).join('')}
    ${teil('M540-292H652V-150H540z', F.graphit, 'M540-186H652V-150H540zM646-292h6v142h-6z', 'M540-292H652V-289.500H540z')}<path fill="#56545b" d="M540-289.500H646v9H540z"/>${nieten(545, -276, 11, 0, 11, '#2b292e')}${nieten(641, -276, 11, 0, 11, '#201e22')}
    ${teil('M652-280h5q9 8 9 58t-9 58h-5z', F.schwarz, 'M652-200h14v36h-14z', 'M652-280h5q3 3 5 9h-10z')}<path fill="#8b949a" d="M652-262h9v5h-9zM652-190h9v5h-9z"/>${kasten(663, -227, 9, 10, 3, F.stahl, { re: 2, un: 2, li: 1.5 })}
    <path fill="${F.schnitt}" d="M553-266q0-7 7-7h60q7 0 7 7v90q0 7-7 7h-60q-7 0-7-7z"/><path fill="#1d1716" d="M558-265q0-3 3-3h58q3 0 3 3v88q0 3-3 3h-58q-3 0-3-3z"/><path fill="#352a28" d="M558-268h12v94h-12z"/>${[-258, -245, -232, -219, -206, -193].map(y => `<path fill="#120d0c" d="M558 ${y}h12v7h-12z"/>`).join('')}
    <path fill="#6d6b73" d="M577-268h30l4 27-7 3-3-9v-21h-18v21l-3 9-7-3z"/><path class="strahl" fill="#fff6e8" opacity="0" d="M588-216h8l5 52-5-104h-8l-5 104z"/><path class="strahl" fill="#fff6e8" opacity="0" d="M587-212h10l3-34v-24h-16v24z"/>
    ${teil('M581-174v-22l5-18h12l5 18v22z', F.matt, 'M596-216h8v42h-10z', 'M581-174v-22l5-18h3l-5 18v22z')}
    ${teil('M572-292l4-54h32l4 54z', F.schwarz, 'M598-346h14v54h-10z', 'M572-292l4-54h5l-4 54z')}${teil('M564-292q8-1 10-10h36q2 9 10 10v4h-56z', F.schwarz, 'M602-304h20v18h-20z', 'M564-292q8-1 10-10h12v2h-10q-2 9-10 10z')}${kasten(570, -356, 44, 12, 3, F.graphit)}
    ${teil('M330-280v-26q0-24 29-24t29 24v26z', F.schwarz, 'M374-332h20v54h-20z', 'M330-280v-26q0-24 29-24v3q-25 0-25 21v26z')}<path fill="#5d5c65" d="M340-303q2-13 12-16l1 3q-8 3-9 13z"/>${teil('M322-282q8-2 9-9h56q1 7 9 9v5h-74z', F.schwarz, 'M374-292h24v16h-24z', 'M322-282q8-2 9-9h14v2h-12q-1 7-9 9z')}
    <g class="ventile">${[276, 292].map(x => `${kasten(x, -312, 11, 28, 2, F.messing, { re: 3, un: 2, li: 1.8 })}<path fill="#a87619" d="M${x - 2}-299h15v3h-15z"/>`).join('')}${kasten(272, -290, 35, 9, 2, F.schwarz)}</g>
    <g class="pfeifenkopf"><rect x="232" y="-296" width="8" height="14" fill="#a87619"/>${kasten(226, -302, 20, 7, 2, F.messing, { re: 3, un: 2, li: 1.6 })}<rect x="234" y="-308" width="4" height="8" fill="#a87619"/>${kasten(227, -330, 18, 24, 5, F.messing, { re: 4, un: 2, li: 2 })}<rect x="233" y="-335" width="6" height="6" rx="2" fill="#a87619"/></g><path class="zugdraht" fill="none" stroke="#1c1b1f" stroke-width="2" d="M232-292L62-296"/>
    <g class="sanddom" role="button" tabindex="0" aria-label="Sanddom: Sand auf die Schiene streuen"><rect x="402" y="-350" width="76" height="76" fill="#000" opacity="0"/>${teil('M416-280v-22q0-12 12-12h24q12 0 12 12v22z', F.graphit, 'M452-316h14v38h-14z', 'M416-280v-22q0-12 12-12h24v2.600h-22q-11 0-11 11v20z')}${kasten(424, -321, 32, 8, 3, F.schwarz)}<path fill="#68666e" d="M412-284h56v4h-56z"/></g>
    <path fill="none" stroke="#1c1b1f" stroke-width="6" d="M452-283v84q0 10 5 14l24 18v16"/><path fill="none" stroke="#5d5c65" stroke-width="3.500" d="M451-283v84q0 10 5 14l24 18v16"/><path fill="none" stroke="#1c1b1f" stroke-width="6" d="M424-283v104q0 8-8 12l-60 14"/><path fill="none" stroke="#5d5c65" stroke-width="3.500" d="M423-283v104q0 8-8 12l-60 14"/>
    ${pumpe}
    ${teil('M4-334H66V-108H4z', F.schwarz, 'M58-334h8v226H4v-8h54z', 'M4-334H66v2.500H4z')}<path fill="#17151a" d="M14-300h38v64H14z"/><path fill="#8a4f2b" d="M11-236h44v6H11z"/><path fill="#b5764a" d="M11-236h44v2H11z"/><path fill="#3a383f" d="M14-300h38v3H14z"/><circle cx="25" cy="-272" r="7" fill="#a87619"/><circle cx="24.500" cy="-272.500" r="5" fill="#f7edd8"/><circle cx="42" cy="-276" r="5" fill="#a87619"/><circle cx="41.600" cy="-276.400" r="3.400" fill="#f7edd8"/><path fill="#646d73" d="M20-256h27v3.500H20z"/><path fill="#c8342b" d="M43-260h7v11h-7z"/>${teil('M2-344h66q8 0 10 6v6H2z', F.graphit, 'M2-335h80v4H2z', 'M2-344h66q6 0 8 3H2z')}${kasten(17, -214, 34, 17, 3, F.messing, { re: 2, un: 2, li: 1.6 })}<path fill="#6b490d" d="M22-207h24v3H22z"/><path fill="${F.schnitt}" d="M0-344h5V-104H0z"/>`;
  const RAHMEN = `<path fill="#3b1613" d="M4-126H640l26 14h28v52H596l-16 14H90L70-60H4z"/><path fill="#2a0f0d" d="M4-78H694v18H596l-16 14H90L70-60H4z"/><path fill="${F.schnitt}" d="M0-126h5v66H0z"/>
    ${[187, 337].map(x => `<g class="klotz"><path fill="#1c1b1f" d="M${x - 3}-132h6v44h-6z"/><path fill="#55545c" d="M${x - 7}-92h9q-4 20 0 40h-9z"/><path fill="#7b7a83" d="M${x - 7}-92h3v40h-3z"/></g>`).join('')}`;
  const UMLAUF = `${teil('M4-153H618l22 12 40 24h22v7h-24l-42-25-20-11H4z', F.graphit, 'M4-148H616l22 12 42 26H4z', 'M4-153H618l22 12 40 24h22v2h-23l-40-24-22-12H4z')}`;
  const FRONT = `${kasten(692, -112, 12, 54, 2, F.rot)}${kasten(704, -93, 18, 18, 2, F.graphit)}${teil('M722-104h6q7 2 7 20t-7 20h-6z', F.stahl, 'M722-78h14v18h-14z', 'M722-104h6l2 1v5h-8z')}<path fill="#1c1b1f" d="M700-116h14v5h-14z"/>${kasten(676, -146, 22, 25, 4, F.graphit)}<path fill="#ffe9a8" d="M698-143h4q3 4 3 9t-3 9h-4z"/><path fill="#68666e" d="M682-151h10v6h-10z"/>`;
  /* Zylinder und Schieberkasten, aufgeschnitten: Die Schnittkanten sind rot, wie an Lehrmodellen */
  const ZYLINDER = `${kasten(520, -142, 102, 38, 5, F.schwarz)}${kasten(524, -106, 94, 70, 6, F.schwarz)}<path fill="#3a383f" d="M524-104h9v66h-9zM609-104h9v66h-9z"/>${nieten(528.5, -96, 6, 0, 10, '#6d6b73')}${nieten(613.5, -96, 6, 0, 10, '#1c1b1f')}
    <path fill="${F.schnitt}" d="M530-135h82v24h-8v14h4v54H534v-54h4v-14h-8z"/><path fill="#2a2423" d="M534-131h74v17H534zM542-116h9v22h-9zM591-116h9v22h-9zM539-93h64v46h-64z"/>
    <rect class="frisch" x="550" y="-131" width="42" height="17" fill="#fff1dc" opacity=".15"/><rect class="kammer-l" x="539" y="-93" width="20" height="46" fill="#fff1dc"/><rect class="kammer-r" x="583" y="-93" width="20" height="46" fill="#fff1dc"/>
    <g class="schieber"><rect x="497" y="-125" width="104" height="4" fill="#c7ced2"/><rect x="541" y="-131" width="11" height="17" fill="#c7ced2"/><rect x="541" y="-131" width="3" height="17" fill="#f3f6f7"/><rect x="590" y="-131" width="11" height="17" fill="#c7ced2"/><rect x="590" y="-131" width="3" height="17" fill="#f3f6f7"/></g>
    <g class="kolben"><rect x="476" y="-73.500" width="98" height="7" fill="#c7ced2"/><rect x="476" y="-73.500" width="98" height="2" fill="#f3f6f7"/><rect x="564" y="-93" width="14" height="46" rx="1" fill="#c7ced2"/><rect x="564" y="-93" width="3" height="46" fill="#f3f6f7"/><path fill="#646d73" d="M569-93h2v46h-2zM574-93h2v46h-2z"/></g>
    ${kasten(516, -80, 12, 20, 2, F.matt)}<path fill="#646d73" d="M533-36h5v9h-5zM605-36h5v9h-5z"/><path fill="#a87619" d="M531-29h9v6h-9zM603-29h9v6h-9z"/>`;
  const stab = (l, a, b, f = F.stahl, nut = true) => `<path fill="${f[1]}" d="M0-${a}L${l}-${b}V${b}L0 ${a}z"/><path fill="${f[0]}" d="M0-${a}L${l}-${b}V${b * .5}L0 ${a * .5}z"/><path fill="${f[2]}" d="M0-${a}L${l}-${b}v1.800L0-${a - 1.8}z"/>${nut ? `<path fill="${f[1]}" d="M22-1.400H${l - 18}v2.800H22z"/>` : ''}`;
  const auge = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#939da3"/><circle cx="${x - .8}" cy="${y - .8}" r="${r - 1.4}" fill="#c7ced2"/><path transform="translate(${x} ${y})" fill="#f3f6f7" d="${ring(r - .4, r - 2.2, 175, 285)}"/><circle cx="${x}" cy="${y}" r="${r * .42}" fill="#646d73"/>`;
  const GESTAENGE = `<g class="kuppel"><g transform="translate(112 ${AY})">${stab(300, 5.5, 5.5)}</g>${ACHSEN.map(x => auge(x, AY, 11)).join('')}</g>
    <path fill="#2b292e" d="M424-146h9l-1 48h-7z"/><path fill="#55545c" d="M424-146h2.500l-.5 48h-1.500z"/>${teil('M424-98H526v11H424z', F.matt, 'M424-90H526v3H424z', 'M424-98H526v2.400H424z')}
    <g class="treib">${stab(STANGE, 8, 5)}${auge(0, 0, 13.5)}</g>
    <g class="kreuz"><path fill="#646d73" d="M445-98h34v7h-34z"/>${teil('M444-90h36v14l8 3v7l-8 3v14h-8v8h-8v-8h-20z', F.stahl, 'M444-58h36v16h-36zM474-90h14v40h-8z', 'M444-90h36v2.400h-33.600v36h-2.400z')}<path fill="#939da3" d="M466-49h30v6h-30z"/><path fill="#f3f6f7" d="M466-49h30v1.800h-30z"/>${auge(462, AY, 7.5)}</g>
    <g class="schwinge"><path fill="#646d73" d="M-7-36q8 36 0 72h9q8-36 0-72z"/><path fill="#c7ced2" d="M-7-36q8 36 0 72h3.500q8-36 0-72z"/><path fill="#2a2423" d="M-1.500-27q6 27 0 54h2.600q6-27 0-54z"/><circle r="5.500" fill="#939da3"/><circle cx="-.6" cy="-.6" r="4" fill="#f3f6f7"/><circle cy="36" r="5" fill="#939da3"/></g>
    <g class="schubstange">${stab(128, 3.2, 3.2, F.stahl, false)}<circle r="4.500" fill="#646d73"/><circle cx="128" r="4.500" fill="#939da3"/></g>
    <g class="voreil">${stab(85, 3.4, 3.4, F.stahl, false)}<circle r="4.500" fill="#939da3"/><circle cx="85" r="4.500" fill="#939da3"/></g>
    <g class="exzenter">${stab(113, 3.6, 3.6, F.stahl, false)}<circle r="5.500" fill="#939da3"/><circle cx="113" r="5.500" fill="#939da3"/></g>
    <g class="gegen"><path fill="#646d73" d="M31-4.500L4.500-15.500a6 6 0 0 0-9 6.500L22 7z"/><path fill="#c7ced2" d="M30-5L4-15.500a6 6 0 0 0-7 3L25 1z"/><circle cx="${KURBEL}" r="7" fill="#c7ced2"/><circle cx="${KURBEL}" r="3" fill="#646d73"/><circle cy="-12" r="4" fill="#f3f6f7"/></g>
    <path fill="#646d73" d="M364-150h18v18h-18z"/><path fill="#8b949a" d="M364-150h4v18h-4z"/>`;

  const mast = `<g class="mast"><path fill="#c98f62" d="M-5-416H5V0H-5z"/><path fill="#b47b50" d="M1-416H5V0H1z"/><path fill="#c98f62" d="M-34-404H34v6H-34zM-28-386H28v6H-28z"/><path fill="#b47b50" d="M-34-400H34v2H-34zM-28-382H28v2H-28z"/>${[-30, 30].map(x => `<path fill="#e9f0ea" d="M${x - 4}-412h8v8h-8z"/>`).join('')}${[-24, 24].map(x => `<path fill="#e9f0ea" d="M${x - 4}-394h8v8h-8z"/>`).join('')}</g>`;
  const GLEIS = `<path fill="#a58b78" d="M0 12H740V34H0z"/><path fill="#8c7463" d="M0 25H740V34H0z"/><g class="schotter">${Array.from({ length: 34 }, (_, i) => `<path fill="${i % 3 ? '#bda48f' : '#7d6757'}" d="M${i * 25 - 30} ${15 + (i * 7) % 11}l5-4 6 2 1 5-8 1z"/>`).join('')}</g><g class="schwellen">${Array.from({ length: 17 }, (_, i) => `<path fill="#6a4331" d="M${i * 50 - 50} 11h22v13h-22z"/><path fill="#8d5c43" d="M${i * 50 - 50} 11h22v2.500h-22z"/><path fill="#4b2d20" d="M${i * 50 - 34} 13.500h6v10.500h-6z"/><path fill="#3c3b41" d="M${i * 50 - 47} 8h16v3.500h-16z"/>`).join('')}</g><g class="fahrt" opacity="0"><path fill="#8f7362" d="M0 11.500H740V34H0z"/><path fill="#795a49" d="M0 12H740v10H0z"/><path fill="#a08675" d="M0 26H740v2H0z"/></g>
    <path fill="#6f7a81" d="M0 0H740V10H0z"/><path fill="#e3e9ec" d="M0 0H740V3H0z"/><path fill="#4f585e" d="M0 8H740V10H0z"/>${[0, 1].map(() => `<g class="lasche"><path fill="#3f474c" d="M-23 3.500h46v5h-46z"/><path fill="#8b949a" d="M-23 3.500h46v1.300h-46z"/>${[-16, -7, 7, 16].map(x => `<circle cx="${x}" cy="6" r="1.500" fill="#c7ced2"/>`).join('')}<path fill="#1c1b1f" d="M-1.200 0h2.400v10h-2.400z"/></g>`).join('')}`;

  /* ---------- Führerpult ---------- */
  const REGLERWEG = 32, BREMSWEG = 58, ZUGWEG = 40;
  const REGLER = `<path fill="${F.gruen[1]}" d="${ring(74, 60, -128, -52)}"/><path fill="#8b949a" d="${ring(72, 62, -127, -53)}"/><path fill="#b9c1c6" d="${ring(72, 70, -127, -53)}"/>${Array.from({ length: 11 }, (_, i) => `<path fill="#3a4146" transform="rotate(${-REGLERWEG + i * REGLERWEG / 5})" d="M-1.100-72h2.200v5h-2.200z"/>`).join('')}
    <g class="regler" role="slider" tabindex="0" aria-label="Regler" aria-orientation="horizontal" aria-valuemin="0" aria-valuemax="100"><rect x="-24" y="-107" width="48" height="60" fill="#000" opacity="0"/><path fill="#646d73" d="M-5.500 0L-4-74h8L5.500 0z"/><path fill="#c7ced2" d="M-5.500 0L-4-74h5L1.500 0z"/><path fill="#f3f6f7" d="M-5.500 0L-4-74h1.800L-3 0z"/>${kasten(-9, -72, 18, 10, 2, F.stahl, { re: 3, un: 3, li: 1.8 })}<g transform="translate(0 9)">${teil('M-7-78q-6-9-5-18a12 12 0 0 1 24 0q1 9-5 18z', F.rot, 'M4-108h10v32H2q6-14 2-32z', 'M-7-78q-6-9-5-18a12 12 0 0 1 9-11v3q-6 3-6 9 0 9 5 17z')}</g></g>${knopf(0, 0, 11, F.stahl)}<path fill="#646d73" d="M-5-1.200H5v2.400H-5z"/>`;
  const BREMSE = `<path fill="${F.gruen[1]}" d="M-46 6h92v14h-92z"/>${teil('M-48 4h96v11h-96z', F.messing, 'M-48 11h96v4h-96z', 'M-48 4h96v2h-96z')}${kasten(-50, 0, 9, 19, 2, F.messing, { re: 3, un: 2, li: 1.6 })}${kasten(41, 0, 9, 19, 2, F.messing, { re: 3, un: 2, li: 1.6 })}${knopf(0, 0, 23, F.messing)}${knopf(0, 0, 16, ['#c79431', '#a87619', '#f8da8c'])}
    <g class="bremse" role="slider" tabindex="0" aria-label="Bremse" aria-orientation="horizontal" aria-valuemin="0" aria-valuemax="100"><rect x="-23" y="-76" width="46" height="62" fill="#000" opacity="0"/><path fill="#a87619" d="M-7 0L-4.500-46h9L7 0a7 7 0 0 1-14 0z"/><path fill="#dba93c" d="M-7 0L-4.500-46h5.500L2 5a7 7 0 0 1-9-5z"/><path fill="#f8da8c" d="M-7 0L-4.500-46h2L-4.500 0z"/>${teil('M-6-42q-6-6-5-13a11 11 0 0 1 22 0q1 7-5 13z', F.holz, 'M4-67h9v26H2q5-12 2-26z', 'M-6-42q-6-6-5-13a11 11 0 0 1 8-10.500v3q-5 3-5 8 0 7 4.500 12.500z')}</g>${knopf(0, 0, 7, F.messing)}`;
  const ZUG = `<rect x="-9" y="-3" width="18" height="7" rx="3.500" fill="#12211e"/><path class="kette" fill="none" stroke="#c7ced2" stroke-width="3" stroke-dasharray="4 2.200" d="M0 0V18"/><g class="zuggriff" role="button" tabindex="0" aria-label="Pfeifenzug. Leertaste halten für den hohen Ton, Pfeil nach unten für den tiefen"><rect x="-25" y="4" width="50" height="60" fill="#000" opacity="0"/><path fill="none" stroke="#939da3" stroke-width="3" d="M0 21a5 5 0 1 1 .1 0z"/>${teil('M-6 20h12q3 2 3 6l3 22q0 13-12 13t-12-13l3-22q0-4 3-6z', F.holz, 'M3 18h12v46H-4q10-8 9-16z', 'M-6 20h12v2h-10q-2 2-2 5l-3 21q0 7 3 10-6-3-6-10l3-22q0-4 3-6z')}<path fill="#dba93c" d="M-8 24h16l.6 4h-17.200z"/></g>`;
  const uhr = (farbe, oben, werte) => `<circle r="42" fill="#a87619"/><circle cx="-1" cy="-1" r="39.500" fill="#dba93c"/><path fill="#f8da8c" d="${ring(41, 38.6, 170, 290)}"/><circle r="35" fill="#dccdb0"/><circle cx=".8" cy=".8" r="33.500" fill="#f7edd8"/>${farbe}${Array.from({ length: 11 }, (_, i) => `<path fill="#1b1712" transform="rotate(${-130 + i * 26})" d="M-${i % 5 ? .8 : 1.3}-32h${i % 5 ? 1.6 : 2.6}v${i % 5 ? 5 : 8}h-${i % 5 ? 1.6 : 2.6}z"/>`).join('')}<g class="fein">${werte.map(([x, y, w]) => `<text x="${x}" y="${y}">${w}</text>`).join('')}<text y="28">${oben}</text></g><g class="nadel"><path fill="#1b1712" d="M-2.600 7L-.9-28H.9L2.600 7z"/></g><circle r="4.500" fill="#1b1712"/><circle cx="-1" cy="-1" r="1.600" fill="#8b949a"/>`;
  const MANO = uhr(`<path fill="#c8342b" d="${ring(33, 27, -12, 40)}"/>`, 'bar', [[-15, 14, '0'], [0, -11, '10'], [15, 14, '20']]), TACHO = uhr('', 'km/h', [[-15, 14, '0'], [0, -11, '50'], [14, 14, '100']]);

  const LAGEN = {
    breit: { b: 740, h: 592, x: 0, y: 410, m: 1, pult: 442, felder: [[20, 196], [224, 178], [624, 78]], regler: [118, 580], bremse: [313, 562], zug: [663, 480], schild: [412, 456, 202, 30], mano: [462, 541, 1], tacho: [564, 541, 1], titel: 471 },
    schmal: { b: 324, h: 480, x: -129.2, y: 279, m: .68, pult: 301, felder: [[3, 124], [130, 109], [242, 79]], regler: [65, 470], bremse: [184.5, 452], zug: [281, 367], schild: [6, 306, 230, 32], mano: [260, 323, .44], tacho: [303, 323, .44], titel: 359 }
  };
  const pult = l => { const o = l.titel - 15, u = l.h + 4, B = l.b; return `<path fill="#000" opacity=".22" d="M${B - 20} ${l.h - 16}L${B + 14} ${l.h}H${B - 20}z"/>
    ${teil(`M0 ${l.pult}H${B}V${l.h}H0z`, F.gruen, `M${B - 7} ${l.pult + 9}h7V${l.h}H0v-5H${B - 7}z`, `M0 ${l.pult}H${B}v9H0z`)}<path fill="#1c322e" d="M0 ${l.pult + 9}H${B - 2}v2.500H0z"/><path fill="#6b9a91" d="M0 ${l.pult}H${B}v2H0z"/>
    ${l.felder.map(([x, w]) => `<path fill="#1c322e" d="M${x + 5} ${o}h${w - 10}q5 0 5 5V${l.h}H${x}V${o + 5}q0-5 5-5z"/><path fill="#223c37" d="M${x + 6} ${o + 2.5}h${w - 9}q4 1 4 5V${l.h}H${x + 3}V${o + 6}q0-3 3-3.500z"/><path fill="#4a766e" d="M${x + w} ${o + 6}h1.800V${l.h}H${x + w}z"/>`).join('')}
    ${kasten(...l.schild, 4, F.creme, { re: 3, un: 3, li: 2 })}${B > 500 ? [[416.5, 471], [609, 471]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="#a58b78"/>`).join('') : ''}
    <g class="worte">${['REGLER', 'BREMSE', 'PFEIFE'].map((w, i) => `<text x="${l.felder[i][0] + l.felder[i][1] / 2}" y="${l.titel}">${w}</text>`).join('')}<text x="${l.regler[0] - 45}" y="${l.regler[1] - 4}">ZU</text><text x="${l.regler[0] + 44}" y="${l.regler[1] - 4}">AUF</text><text x="${l.bremse[0] - 38}" y="${l.bremse[1] - 48}">LOS</text><text x="${l.bremse[0] + 36}" y="${l.bremse[1] - 48}">FEST</text></g>`; };

  const MINI = (() => {
    const rad = (x, r) => `<circle cx="${x}" cy="${200 - r}" r="${r}" fill="#939da3"/><circle cx="${x}" cy="${200 - r}" r="${r - 3}" fill="#2a1412"/><g transform="translate(${x} ${200 - r})" fill="#c8342b">${Array.from({ length: 8 }, (_, i) => `<path transform="rotate(${i * 45 + 10})" d="M-1.800 0V${-(r - 5)}h3.600V0z"/>`).join('')}<path fill-rule="evenodd" d="M${r - 3} 0a${r - 3} ${r - 3} 0 1 1-${2 * r - 6} 0 ${r - 3} ${r - 3} 0 0 1 ${2 * r - 6} 0zM${r - 7} 0a${r - 7} ${r - 7} 0 1 0-${2 * r - 14} 0 ${r - 7} ${r - 7} 0 0 0 ${2 * r - 14} 0z"/><circle r="${r * .28}"/></g>`;
    return `<svg viewBox="0 0 240 200" aria-hidden="true"><path fill="#000" opacity=".2" d="M20 196h206l12 4H20z"/>
      ${[[172, 26, 17], [150, 17, 14], [130, 23, 10]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#e2d3bd"/><circle cx="${x - 1.500}" cy="${y - 2}" r="${r - 2}" fill="#fffaf0"/>`).join('')}
      <path fill="#3b1613" d="M20 150h198v26H20z"/><path fill="#2d2c31" d="M62 82H206v64H62z"/><path fill="#1c1b1f" d="M62 126H206v20H62z"/><path fill="#5d5c65" d="M62 82H206v3H62zM70 93H168v3H70z"/><path fill="#403e44" d="M172 79h36v70h-36z"/><path fill="#2b292e" d="M172 130h36v19h-36z"/><path fill="#68666e" d="M172 79h36v3h-36z"/><path fill="#8b949a" d="M208 92h4v44h-4z"/>
      <path fill="#2d2c31" d="M179 79l2-33h18l2 33z"/><path fill="#55545c" d="M179 79l2-33h4l-2 33z"/><path fill="#403e44" d="M177 40h26v8h-26z"/><path fill="#68666e" d="M177 40h26v2.500h-26z"/>
      <path fill="#2d2c31" d="M96 82V70q0-12 14-12t14 12v12z"/><path fill="#55545c" d="M96 82V70q0-12 14-12v2.500q-11 0-11 10V82z"/><path fill="#dba93c" d="M142 66h9v16h-9z"/><path fill="#f8da8c" d="M142 66h3v16h-3z"/>
      <path fill="#2d2c31" d="M14 58h52v94H14z"/><path fill="#1c1b1f" d="M60 58h6v94h-6zM14 144h52v8H14z"/><path fill="#6b2b22" d="M23 72h30v28H23z"/><path fill="#ffc97a" d="M23 88h14v12H23z"/><path fill="#403e44" d="M10 50h62v9H10z"/><path fill="#68666e" d="M10 50h62v2.500H10z"/><path fill="#dba93c" d="M25 112h26v9H25z"/>
      <path fill="#68666e" d="M12 148H206l12 9h8v5H12z"/><path fill="#c8342b" d="M218 158h7v22h-7z"/><path fill="#c7ced2" d="M225 163h4v-3h4v17h-4v-3h-4z"/>
      ${rad(44, 25)}${rad(97, 25)}${rad(150, 25)}${rad(198, 15)}<path fill="#2d2c31" d="M178 154h34v24h-34z"/><path fill="#e04a38" d="M182 158h26v16h-26z"/><path fill="#fff1dc" d="M185 161h9v10h-9z"/><path fill="#c7ced2" d="M194 161h5v10h-5z"/>
      <path fill="#c7ced2" d="M52 180H158v5H52z"/><path fill="#f3f6f7" d="M52 180H158v1.800H52z"/><path fill="#939da3" d="M104 179l74-14 1 5-74 15z"/>${[52, 105, 158].map(x => `<circle cx="${x}" cy="182.500" r="5" fill="#c7ced2"/><circle cx="${x}" cy="182.500" r="2" fill="#646d73"/>`).join('')}</svg>`;
  })();

  /* ---------- Gerät ---------- */
  function aufbau(buehne, k) {
    buehne.innerHTML = `<svg class="bild" role="group" aria-label="Dampflokomotive von der Seite, Zylinder und Rauchkammer aufgeschnitten"><defs><clipPath id="dampflok-rand"><rect y="-520" height="620"/></clipPath><linearGradient id="dampflok-draht" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#c98f62" stop-opacity="0"/><stop offset=".14" stop-color="#c98f62"/><stop offset=".86" stop-color="#c98f62"/><stop offset="1" stop-color="#c98f62" stop-opacity="0"/></linearGradient></defs>
      <g class="szene"><g clip-path="url(#dampflok-rand)"><g class="fern"><path class="draehte" fill="none" stroke="url(#dampflok-draht)" stroke-width="1.800"/>${mast}</g>${GLEIS}<path fill="#000" opacity=".22" d="M30 0H736L744 6H40z"/>${RAHMEN}</g>
        <g clip-path="url(#dampflok-rand)"><g class="wiegen">${AUFBAU}</g>${ACHSEN.map((x, i) => treibrad(x, i === 1)).join('')}${laufrad}<g class="funken">${ACHSEN.map(x => `<path fill="#ffd36b" transform="translate(${x} 0)" d=""/>`).join('')}</g><path fill="#646d73" d="M334-140h5v116h-5zM484-152h5v128h-5z"/><path fill="#8b949a" d="M334-140h2v116h-2zM484-152h2v128h-2z"/><g class="sandstrahl" opacity="0"><path fill="#f2d08a" d="M333-25h7l8 25h-22zM483-25h7l8 25h-22z"/><path fill="#d8b06a" d="M337-25h3l8 25h-8zM487-25h3l8 25h-8z"/></g>
          ${UMLAUF}${FRONT}${ZYLINDER}${GESTAENGE}</g><g class="wolken" aria-hidden="true"><g></g><g></g></g></g>
      <g class="pult"></g><g class="uhr mano">${MANO}</g><g class="uhr tacho">${TACHO}</g><text class="schild"></text>
      <g class="ort-regler">${REGLER}</g><g class="ort-bremse">${BREMSE}</g><g class="ort-zug">${ZUG}</g></svg><p class="leise" aria-live="polite"></p>`;
    const $ = s => buehne.querySelector(s), $$ = s => [...buehne.querySelectorAll(s)], svg = $('.bild'), ruhig = matchMedia('(prefers-reduced-motion:reduce)');
    const satz = (e, a, v) => e.setAttribute(a, v), z1 = x => x.toFixed(1), z2 = x => x.toFixed(2);
    const E = Object.fromEntries(['fern', 'draehte', 'mast', 'schotter', 'schwellen', 'fahrt', 'wiegen', 'lauf', 'kuppel', 'treib', 'kreuz', 'schwinge', 'schubstange', 'voreil', 'exzenter', 'gegen', 'schieber', 'kolben', 'frisch', 'kammer-l', 'kammer-r', 'sandstrahl', 'regler', 'bremse', 'zuggriff', 'kette', 'schild', 'leise', 'pumpstange', 'sanddom', 'zugdraht', 'wolken'].map(n => [n, $('.' + n)]));
    const dreh = $$('.dreh'), wisch = $$('.wisch'), speich = $$('.speichen'), strahl = $$('.strahl'), laschen = $$('.lasche'), kloetze = $$('.klotz'), funken = $$('.funken path'), nadelP = $('.mano .nadel'), nadelV = $('.tacho .nadel');

    /* r Regler, b Bremshebel, z Pfeifenzug (je 0..1). v Lok und u Radumfang in m/s, th Radwinkel, x Weg in m, ps Schieberkasten, pk Kessel in bar, bz Bremszylinder. */
    const S = { r: 0, b: 1, z: 0, v: 0, u: 0, th: 222 / GRAD, x: 0, ps: 0, bz: 1, pk: 14.8, feuer: .12, luft: .9, sand: 0, fuellung: .78, nass: 1, schleudert: false, steht: true, blaest: false, hub: 0, naechsterHub: 0 };
    let werk = null, pfiff = null, zeit = 0, verlauf = [], ereignisse = [], zuletzt = 0, lage = null, gesagt = '', geschleudert = 0;

    /* ----- Laufmodell: rechnet in Schritten von 5 ms bis kurz vor die Zukunft ----- */
    const DT = .005, ACHSWEG = [...ACHSEN, LAUF[0]].map(a => a / M), TENDER = [-1.9, -4.1, -5.9, -8.1];
    function schritt() {
      const t = zeit, w = werk, u0 = S.u, v0 = S.v, x0 = S.x, th0 = S.th * GRAD, kraftvoll = klemme(S.pk / 15, .5, 1.05);
      S.ps += (pow(S.r, 1.15) * kraftvoll / (1 + S.u / (10 + 30 * S.r)) - S.ps) * DT / (S.r > .01 ? .32 : .16);
      S.bz += (S.b - S.bz) * DT / (S.b > S.bz ? .3 : .5); S.sand = max(0, S.sand - DT / 7); S.fuellung += (misch(.78, .24, klemme(S.v / 15)) - S.fuellung) * DT / .8;
      const zug = 2.7 * S.ps / (1 + S.v / 14) / (1 + pow(max(0, S.u - S.v) / 20, 3)), bremse = 3.1 * S.bz, last = .07 + .00085 * S.v * S.v, haft = S.sand > .02 ? 4 : 1.5;
      if (!S.schleudert && zug - bremse * 1.2 > haft && S.v < 14) { S.schleudert = true; geschleudert++; }
      if (S.schleudert) {
        const gleit = S.sand > .02 ? 2.6 : .6, netto = zug - gleit - bremse; S.u += netto * DT / (netto > 0 ? .14 : .045); S.v = max(0, S.v + (gleit - last - bremse * .4) * DT);
        if (S.u <= S.v) { S.u = S.v; S.schleudert = false; ton.halt(k, t); }
      } else {
        const a = zug - last - bremse; S.v = S.v + a * DT; if (S.v <= 0 || (S.steht && a <= 0)) S.v = 0; S.u = S.v;
      }
      S.th += S.u / RAD_M * DT; S.x += S.v * DT; const n = S.u / SCHLAG_M, th1 = S.th * GRAD;
      if (S.steht && S.u > .012) { S.steht = false; ton.aechzen(k, t, klemme(.35 + S.ps)); if (S.nass > .4) S.hahn = 2.2; }
      if (!S.steht && S.u < .004 && u0 >= .004 || !S.steht && S.u === 0) { S.steht = true; S.th = th1 / GRAD; if (v0 > 0 && S.bz > .1) ton.halt(k, t); w.hahnZu(t); }
      /* Auslass öffnet: ein Schlag. Danach zischt es am Hahn der Seite, die gerade gefüllt wird. */
      if (S.u > 0) for (let i = 0; i < 4; i++) {
        const w0 = floor((th0 - TAKT[i].w) / 360), w1 = floor((th1 - TAKT[i].w) / 360);
        if (w1 > w0) {
          const te = t + DT * klemme((w1 * 360 + TAKT[i].w - th0) / max(1e-6, th1 - th0)), kraft = S.ps > .01 ? klemme(S.ps * (.4 + .85 * S.fuellung)) : .004 * klemme(S.u / 5);
          w.schlag(te, kraft, n, i); ereignisse.push({ t: te, art: 'schlag', kraft, n, i });
          if (S.ps < .12 && S.u > .6) ton.gestaenge(k, te + .02, klemme(S.u / 9) * (i % 2 ? .6 : 1));
          if (S.hahn > 0 && S.ps > .02) { S.hahn -= .25; w.hahn(te + .03, klemme(.45 + S.ps), min(.32, .55 / max(n, .8))); ereignisse.push({ t: te + .03, art: 'hahn', vorn: i > 1 }); if (S.hahn <= 0) { w.hahnZu(te + .6); S.nass = 0; } }
        }
      }
      for (const [liste, p] of [[ACHSWEG, 1], [TENDER, .5]]) for (const a of liste) { const j = floor((S.x + a) / SCHIENE); if (j > floor((x0 + a) / SCHIENE) && S.v > .05) ton.fuge(k, t, S.v, p * leicht(1, .15)); }
      /* Kessel: Jeder Schlag facht das Feuer an, auch nach dem Halt kocht es weiter. */
      const blas = klemme(S.ps * S.u / 7); S.feuer += (max(.12, blas) - S.feuer) * DT / (blas > S.feuer ? 5 : 15);
      S.pk = klemme(S.pk + (S.feuer * .2 - .15 * S.ps * klemme(S.u / 12) - .09 * S.z - (S.blaest ? .28 : 0)) * DT, 11, 16.3);
      if (!S.blaest && S.pk > 16) { S.blaest = true; w.ventil(t, true); ereignisse.push({ t, art: 'ventil', an: true }); } else if (S.blaest && S.pk < 15.1) { S.blaest = false; w.ventil(t, false); ereignisse.push({ t, art: 'ventil', an: false }); }
      if (S.steht) S.nass = min(1, S.nass + DT / 9);
      /* Luftpumpe: höchstens zwei Hübe je Sekunde, der Druckregler hält sie an */
      S.luft = max(0, S.luft - DT * .0035 - max(0, S.b - S.bz) * DT * .5); if (S.luft < .93) S.pumpt = true; if (S.luft > 1) S.pumpt = false;
      if (S.pumpt && t > S.naechsterHub) { S.hub ^= 1; S.luft += .016; S.naechsterHub = t + leicht(S.luft < .8 ? .52 : .78, .03); ton.pumpe(k, t, S.hub, .9 - .6 * klemme(S.v / 5)); ereignisse.push({ t, art: 'hub', auf: S.hub }); }
      zeit += DT; verlauf.push({ t: zeit, th: S.th, x: S.x, v: S.v, u: S.u, ps: S.ps, f: S.fuellung, bz: S.bz });
    }
    function rechnen() {
      const w = werk; if (!w) return; if (zeit < k.jetzt) zeit = k.jetzt + .01;
      const bis = k.jetzt + .13; while (zeit < bis && werk) schritt();
      if (zeit > bis - .05) { w.dauer(zeit, { v: S.v, bz: S.bz, th: S.th, schlupf: S.schleudert ? S.u - S.v : 0 }); w.still(zeit, S.u / SCHLAG_M); }
      while (verlauf.length > 400) verlauf.splice(0, 100);
      k.nach(.03, () => { if (werk === w) rechnen(); });
    }
    function starten() {
      zuletzt = performance.now(); if (werk) return;
      const t = k.jetzt + .015; werk = klangwerk(k, t); luftraum(); zeit = t; verlauf = []; ereignisse = []; S.naechsterHub = t + .5; if (S.blaest) werk.ventil(t, true);
      rechnen(); const w = werk; k.bild((s, d) => werk === w && bild(min(d, .05)));
    }
    /* Nach zwanzig Sekunden Stillstand ohne Berührung schläft die Lok ein. */
    function einschlafen() { const w = werk; werk = null; w.halt(k.jetzt + .02); stellen(S); }

    /* ----- Bild ----- */
    function stand(t) {
      let i = verlauf.length - 1; if (i < 0) return S; while (i > 0 && verlauf[i].t > t) i--; const a = verlauf[i], b = verlauf[i + 1]; if (!b || t <= a.t) return a;
      const q = klemme((t - a.t) / (b.t - a.t)); return { ...b, th: misch(a.th, b.th, q), x: misch(a.x, b.x, q) };
    }
    const quer = (e, ax, ay, bx, by) => satz(e, 'transform', `translate(${z2(ax)} ${z2(ay)}) rotate(${z2(atan2(by - ay, bx - ax) * GRAD)})`);
    let puls = 0, sandet = 0, blasen = false, letzterText = 0;
    function stellen(z) {
      const c = cos(z.th), s = sin(z.th), grad = (z.th * GRAD) % 360, px = KURBEL * c, py = KURBEL * s, f = z.f ?? z.fuellung;
      dreh.forEach(e => satz(e, 'transform', `rotate(${z1(grad)})`)); satz(E.lauf, 'transform', `rotate(${z1((z.x * M / LAUF[2] * GRAD) % 360)})`);
      const wi = klemme((z.u - 4) / 8); wisch.forEach(e => satz(e, 'opacity', z2(wi * .9))); speich.forEach(e => satz(e, 'opacity', z2(1 - wi * .72)));
      satz(E.kuppel, 'transform', `translate(${z2(px)} ${z2(py)})`); const kx = ACHSEN[1] + px + sqrt(STANGE * STANGE - py * py);
      quer(E.treib, ACHSEN[1] + px, AY + py, kx, AY); satz(E.kreuz, 'transform', `translate(${z2(kx - 462)} 0)`); satz(E.kolben, 'transform', `translate(${z2(kx - 462)} 0)`);
      /* Steuerung: Gegenkurbel, Schwinge, Schieberschubstange, Voreilhebel */
      satz(E.gegen, 'transform', `translate(${ACHSEN[1]} ${AY}) rotate(${z1(grad)})`); const ex = ACHSEN[1] + 12 * s, ey = AY - 12 * c, SX = 373, SY = -118; let a = 0;
      for (let i = 0; i < 4; i++) { const fx = SX + 36 * sin(a), fy = SY + 36 * cos(a), l = sqrt((fx - ex) ** 2 + (fy - ey) ** 2); a -= (l - 113) / 36; }
      const fx = SX + 36 * sin(a), fy = SY + 36 * cos(a); quer(E.exzenter, ex, ey, fx, fy); satz(E.schwinge, 'transform', `translate(${SX} ${SY}) rotate(${z1(-a * GRAD)})`);
      const h = 34 * f, bx = SX + h * sin(a) + 3, by = SY + h * cos(a), rx = bx + sqrt(128 * 128 - (by + 133) ** 2), vx = kx + 32; quer(E.schubstange, bx, by, rx, -133); quer(E.voreil, rx, -133, vx, -46);
      satz(E.schieber, 'transform', `translate(${z2(klemme((rx + (vx - rx) * .115 - 497.500) * 1, -13, 13))} 0)`);
      /* Zylinderfüllung: hell, wo der Dampf drückt */
      const links = kx + 102 - 539, rechts = 603 - (kx + 116), g = ((grad % 360) + 360) % 360, dr = klemme(z.ps * 1.3 + .02 * (z.u > 0)), druckL = g > 180 && g < 338 ? 1 : .22, druckR = g < 160 ? 1 : .22;
      satz(E['kammer-l'], 'width', z1(max(0, links))); satz(E['kammer-r'], 'x', z1(kx + 116)); satz(E['kammer-r'], 'width', z1(max(0, rechts))); satz(E['kammer-l'], 'opacity', z2(.1 + .9 * dr * druckL)); satz(E['kammer-r'], 'opacity', z2(.1 + .9 * dr * druckR)); satz(E.frisch, 'opacity', z2(.1 + .85 * dr));
      kloetze.forEach(e => satz(e, 'transform', `translate(${z1(-3 + 3 * z.bz)} 0)`)); landschaft(z);
    }
    function landschaft(z) {
      const [von, bis] = lage.sicht, x = ruhig.matches ? 0 : z.x, weg = x * M;
      satz(E.schwellen, 'transform', `translate(${z1(-(weg % 50))} 0)`); satz(E.schotter, 'transform', `translate(${z1(-(weg % 75))} 0)`);
      const schnell = ruhig.matches ? 0 : klemme((z.v - 5) / 6); satz(E.fahrt, 'opacity', z2(schnell * .8));
      laschen.forEach((e, i) => { const S0 = SCHIENE * M, p = (((i * S0 / 1 - weg) % (2 * S0)) + 2 * S0) % (2 * S0); satz(e, 'transform', `translate(${z1(p > 2 * S0 - 60 ? p - 2 * S0 : p)} 0)`); });
      /* Masten und Drähte ziehen langsamer vorbei, die Drähte heben und senken sich */
      const FELD = 2300, s = weg * .6 - 405, mx = ((-s % FELD) + FELD) % FELD, m = mx > bis + 60 ? mx - FELD : mx; satz(E.mast, 'transform', `translate(${z1(m)} 0)`); E.mast.style.opacity = z2(klemme(min(m - von - 30, bis - 30 - m) / 90));
      let d = ''; for (const [o, y] of [[-30, -408], [30, -408], [-24, -390]]) for (let i = 0; i <= 16; i++) { const X = misch(von, bis, i / 16), q = ((((X - o + s) % FELD) + FELD) % FELD) / FELD; d += `${i ? 'L' : 'M'}${X.toFixed(0)} ${z1(y + 128 * q * (1 - q))}`; } satz(E.draehte, 'd', d);
    }

    /* Dampf und Rauch: flache Bälle mit Schattenseite, aus einem festen Vorrat */
    const wolken = Array.from({ length: 64 }, () => { const [a, b] = [...E.wolken.children].map(g => { const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.style.display = 'none'; g.append(c); return c; }); return { a, b, lebt: 0 }; }); let wnr = 0;
    const TOENE = { dampf: ['#ead9c6', '#fffaf2'], rauch: ['#b3a499', '#d6cabf'], dunkel: ['#7d7169', '#a0948c'], sand: ['#d8b06a', '#f2d08a'] };
    function wolke(x, y, vx, vy, r, wuchs, dauer, ton = 'dampf', deck = 1) {
      const w = wolken[wnr++ % wolken.length], [a, b] = TOENE[ton]; Object.assign(w, { x, y, vx, vy, r, wuchs, dauer, lebt: dauer, deck }); satz(w.a, 'fill', a); satz(w.b, 'fill', b); w.a.style.display = w.b.style.display = '';
    }
    /* Der Rauch soll die Überschrift nicht zudecken: Er steigt nur so hoch, wie über der Lok Platz ist. */
    let decke = -430, steig = 1;
    function luftraum() { const r = svg.getBoundingClientRect(), kopf = buehne.parentElement?.querySelector('.kopf'), frei = kopf ? klemme(r.top - kopf.getBoundingClientRect().bottom, 6, 170) : 20; decke = -(lage.y + frei * lage.b / (r.width || lage.b)) / lage.m; steig = klemme((-356 - decke) / 170, .4, 1); }
    const weg = w => { w.a.style.display = w.b.style.display = 'none'; };
    function ziehen(d, v) {
      for (const w of wolken) if (w.lebt > 0) {
        w.lebt -= d; if (w.lebt <= 0) { weg(w); continue; }
        const q = 1 - w.lebt / w.dauer; w.vx += (-v * M * .55 - w.vx) * d * 2.2; w.vy *= exp(-d * .9); w.x += w.vx * d; w.y += w.vy * d; w.r += w.wuchs * d;
        const [von, bis] = lage.sicht, rand = klemme(min(w.x - von + 6, bis + 10 - w.x) / 50) * klemme((w.y - w.r - decke) / 26); const o = z2(w.deck * rand * klemme((1 - q) * 2.2));
        satz(w.a, 'cx', z1(w.x + w.r * .1)); satz(w.a, 'cy', z1(w.y + w.r * .13)); satz(w.a, 'r', z1(w.r)); satz(w.a, 'opacity', o); satz(w.b, 'cx', z1(w.x)); satz(w.b, 'cy', z1(w.y)); satz(w.b, 'r', z1(w.r * .93)); satz(w.b, 'opacity', o);
      }
    }
    function bild(d) {
      const t = k.hoerzeit, z = stand(t); let schlaege = 0;
      while (ereignisse.length && ereignisse[0].t <= t) {
        const e = ereignisse.shift();
        if (e.art === 'schlag') { puls = max(puls, klemme(.2 + e.kraft * 1.4) * (e.kraft > .02)); if (e.kraft > .02 && (e.n < 9 || e.i % 2)) { const st = .55 + .6 * e.kraft; if (e.n < 7) wolke(592 + leicht(9, .6), -352, leicht(30, .8), -leicht(70 + 90 * e.kraft, .3) * steig, leicht(6 + 5 * e.kraft, .3), 14, .9 + .4 * st, e.kraft > .5 ? 'rauch' : 'dampf', .95); wolke(592 + leicht(0, 1), -360, leicht(16, .6), -leicht(95 + 120 * e.kraft, .2) * steig, leicht(9 + 9 * e.kraft, .2), leicht(17 + 12 * st, .3), min(1.7, 1 + st), e.kraft > .5 ? 'dunkel' : e.kraft > .2 ? 'rauch' : 'dampf'); } }
        if (e.art === 'hahn') for (let i = 0; i < 2; i++) wolke(e.vorn ? 612 : 536, -24, e.vorn ? leicht(120, .4) : leicht(-60, .5), leicht(10, .8), 5, 30, .8, 'dampf', .92);
        if (e.art === 'hub') { S.hubZiel = e.auf ? -6 : 6; if (z.v < 1) wolke(598, -358, 4, -34, 4, 7, 1.1, 'dampf', .7); }
        if (e.art === 'ventil') { blasen = e.an; if (e.an) sagen('Das Sicherheitsventil bläst ab.'); }
      }
      S.hubLage = (S.hubLage ?? 6) + ((S.hubZiel ?? 6) - (S.hubLage ?? 6)) * min(1, d * 16); satz(E.pumpstange, 'transform', `translate(0 ${z1(S.hubLage)})`);
      if (blasen && random() < d * 48) wolke(289 + (random() - .5) * 14, -318, (random() - .5) * 46, -leicht(290, .25) * steig, 5, 42 * steig, 1);
      if (S.z > .08 && random() < d * (10 + 26 * S.z)) wolke(236, -304, (random() - .5) * 50, -leicht(40 + 90 * S.z, .3), 4, 16 + 20 * S.z, .75);
      if (z.v < .3 && random() < d * 1.3) wolke(592, -358, 5, -30, 4, 6, 1.6, 'dampf', .75);
      sandet = max(0, sandet - d); satz(E.sandstrahl, 'opacity', sandet > 0 ? 1 : 0); if (sandet > 0 && random() < d * 22) wolke(random() < .5 ? 336 : 486, -4, leicht(0, 1) + (random() - .5) * 60, -14, 3, 12, .6, 'sand', .85);
      puls *= exp(-d * 11); strahl.forEach(e => satz(e, 'opacity', z2(min(.95, puls)))); stellen(z); ziehen(d, z.v);
      const schl = max(0, z.u - z.v); if (!ruhig.matches) satz(E.wiegen, 'transform', `translate(${z1(-puls * .9)} ${z1(-puls * 1.1 + (schl > 1 ? (random() - .5) * 1.6 : 0) + klemme(z.v / 12) * .7 * sin(z.th * 2))})`);
      funken.forEach((e, i) => satz(e, 'd', schl > 2 && !ruhig.matches && random() < .7 ? `M-8-1l${-leicht(16, .5)} ${-leicht(9, .7)} 6 7zM-4-2l${-leicht(26, .4)} ${-leicht(3, .8)} 8 4z` : ''));
      satz(nadelP, 'transform', `rotate(${z1(-130 + S.pk * 13)})`); satz(nadelV, 'transform', `rotate(${z1(-130 + min(100, z.u * 3.6) * 2.6)})`);
      if ((letzterText -= d) < 0) { letzterText = .22; beschriften(z); }
      if (S.steht && !S.r && !S.z && !S.blaest && !S.hand && performance.now() - zuletzt > 20000 && S.feuer < .3) { einschlafen(); return false; }
    }
    function beschriften(z = S) {
      const n = z.u / SCHLAG_M; let a, laut = '';
      if (S.schleudert) { a = geschleudert > 1 ? 'Im vorderen Dom ist Sand' : 'Zu viel Dampf: Regler zu!'; laut = 'Die Räder schleudern. ' + (geschleudert > 1 ? 'Im Sanddom ist Sand.' : 'Nimm den Regler zurück.'); }
      else if (S.blaest && z.v < 1) a = 'Das Sicherheitsventil bläst';
      else if (z.v < .02) a = S.b > .12 ? (S.r > .05 ? 'Die Bremse hält sie fest' : 'Löse zuerst die Bremse') : S.r > .05 ? 'Sie stemmt sich in die Räder' : 'Öffne langsam den Regler';
      else if (S.b > .12) a = 'Die Bremsklötze packen zu';
      else if (z.ps < .02) a = 'Kein Dampf mehr, sie rollt';
      else a = n < 1.5 ? 'Vier Schläge je Umdrehung' : `${Math.round(n)} Schläge pro Sekunde`;
      if (E.schild.textContent !== a) E.schild.textContent = a; if (laut) sagen(laut); else if (z.v < .02 && S.steht) gesagt = '';
    }
    function sagen(s) { if (s !== gesagt) { gesagt = s; E.leise.textContent = s; } }

    /* ----- Bedienung ----- */
    function zeigeHebel() {
      satz(E.regler, 'transform', `rotate(${z1(-REGLERWEG + 2 * REGLERWEG * S.r)})`); satz(E.bremse, 'transform', `rotate(${z1(-BREMSWEG + 2 * BREMSWEG * S.b)})`);
      satz(E.zuggriff, 'transform', `translate(0 ${z1(S.z * ZUGWEG)})`); satz(E.kette, 'd', `M0 0V${z1(18 + S.z * ZUGWEG)}`); satz(E.zugdraht, 'd', `M232 ${z1(-292 + S.z * 5)}L62-296`);
      const pr = Math.round(S.r * 100), pb = Math.round(S.b * 100); satz(E.regler, 'aria-valuenow', pr); satz(E.regler, 'aria-valuetext', pr ? pr + ' Prozent offen' : 'zu'); satz(E.bremse, 'aria-valuenow', pb); satz(E.bremse, 'aria-valuetext', pb < 5 ? 'gelöst' : pb > 95 ? 'fest' : pb + ' Prozent angezogen');
    }
    function setzeRegler(r) {
      r = klemme(r); const alt = S.r, t = k.jetzt + .01; S.r = r; if (floor(r * 10 + .02) !== floor(alt * 10 + .02)) ton.raste(k, t); if (r > alt) { S.oeffnen = (S.oeffnen || 0) + r - alt; if (S.oeffnen > .12) { ton.dampfzug(k, t, klemme(S.oeffnen * 1.4, .25)); S.oeffnen = 0; } } else S.oeffnen = 0;
      zeigeHebel();
    }
    let luftwarte = 0;
    function setzeBremse(b) {
      b = klemme(b); luftwarte += b - S.b; S.b = b; if (abs(luftwarte) > .14 || (abs(luftwarte) > .02 && (b === 0 || b === 1))) { ton.luft(k, k.jetzt + .01, klemme(abs(luftwarte) * 1.3, .15), luftwarte < 0); luftwarte = 0; } zeigeHebel();
    }
    function setzeZug(z) {
      S.z = klemme(z); const t = k.jetzt + .01;
      if (S.z > .04) { pfiff ||= pfeife(k, t); pfiff.zug(S.z, t, klemme(S.pk / 14, .6, 1.05)); } else if (pfiff) { pfiff.halt(t); pfiff = null; }
      zeigeHebel();
    }
    const punkt = e => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [p.x, p.y]; };
    function greifen(el, an, zieh, los) {
      let nr = null, merk; el.addEventListener('pointerdown', e => { if (nr !== null || e.button) return; nr = e.pointerId; el.setPointerCapture(nr); el.classList.add('hand'); starten(); S.hand = el; merk = an(punkt(e)); });
      el.addEventListener('pointermove', e => { if (e.pointerId === nr) { zuletzt = performance.now(); starten(); zieh(punkt(e), merk); } });
      const ende = e => { if (e.pointerId !== nr) return; nr = null; el.classList.remove('hand'); S.hand = null; zuletzt = performance.now(); los?.(); };
      for (const a of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(a, ende);
    }
    /* Hebel folgen dem Winkel um ihre Achse, ohne beim Anfassen zu springen. */
    const winkel = (p, o) => atan2(p[0] - o[0], o[1] - p[1]) * GRAD;
    const hebel = (el, ort, weg, lies, setz) => {
      greifen(el, p => ({ w: winkel(p, lage[ort]), v: lies() }), (p, m) => { let d = winkel(p, lage[ort]) - m.w; if (d > 180) d -= 360; if (d < -180) d += 360; if (abs(d) < 150) setz(m.v + d / (2 * weg)); });
      el.addEventListener('keydown', e => {
        const s = { ArrowRight: .05, ArrowUp: .05, ArrowLeft: -.05, ArrowDown: -.05, PageUp: .2, PageDown: -.2 }[e.key], v = e.key === 'Home' ? 0 : e.key === 'End' ? 1 : s ? Math.round((lies() + s) * 100) / 100 : null;
        if (v !== null) { e.preventDefault(); starten(); setz(v); }
      });
    };
    hebel(E.regler, 'regler', REGLERWEG, () => S.r, setzeRegler); hebel(E.bremse, 'bremse', BREMSWEG, () => S.b, setzeBremse);
    greifen(E.zuggriff, p => { setzeZug(.36); return p[1]; }, (p, y) => setzeZug(.36 + (p[1] - y) / ZUGWEG * .8), () => setzeZug(0));
    /* Tastatur: gehalten klingt sie, ein kurzer Druck gibt einen kurzen Pfiff */
    let tasteSeit = 0; const zugLos = () => { if (!tasteSeit) return; const rest = max(0, .28 - (performance.now() - tasteSeit) / 1000); tasteSeit = 0; k.nach(rest, () => { if (!tasteSeit && S.hand !== E.zuggriff) setzeZug(0); }); };
    E.zuggriff.addEventListener('keydown', e => { const z = { ' ': 1, Enter: 1, ArrowUp: 1, ArrowDown: .42 }[e.key]; if (!z) return; e.preventDefault(); starten(); if (!e.repeat || !tasteSeit) tasteSeit = performance.now(); if (S.z !== z) setzeZug(z); });
    E.zuggriff.addEventListener('keyup', zugLos); E.zuggriff.addEventListener('blur', zugLos);
    function sanden() { starten(); S.sand = 1; sandet = 1.4; ton.sand(k, k.jetzt + .01); E.sanddom.classList.remove('klopf'); void E.sanddom.getBoundingClientRect(); E.sanddom.classList.add('klopf'); }
    E.sanddom.addEventListener('click', sanden); E.sanddom.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) sanden(); } });
    /* Auch wer nur auf die Lok tippt, weckt sie, aber nicht, wer auf dem Telefon über sie hinweg scrollt. Nach einem Eingriff rollt sie so weiter. */
    buehne.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' || !S.steht) starten(); }); buehne.addEventListener('click', starten); buehne.addEventListener('keydown', e => { if (e.key !== 'Tab' && e.key !== 'Shift') starten(); });

    /* ----- Anordnung ----- */
    function einrichten() {
      const l = buehne.clientWidth <= 480 ? LAGEN.schmal : LAGEN.breit; if (l === lage) return; lage = l; l.sicht = [-l.x / l.m, (l.b - l.x) / l.m]; const [von, bis] = l.sicht;
      satz(svg, 'viewBox', `0 0 ${l.b} ${l.h}`); svg.classList.toggle('schmal', l === LAGEN.schmal); satz($('.szene'), 'transform', `translate(${l.x} ${l.y}) scale(${l.m})`); const r = $('#dampflok-rand rect'), v = $('#dampflok-draht'); satz(r, 'x', von); satz(r, 'width', bis - von); satz(v, 'x1', von); satz(v, 'x2', bis);
      $('.pult').innerHTML = pult(l); for (const n of ['regler', 'bremse', 'zug']) satz($('.ort-' + n), 'transform', `translate(${l[n].join(' ')})`); for (const n of ['mano', 'tacho']) satz($('.' + n), 'transform', `translate(${l[n][0]} ${l[n][1]}) scale(${l[n][2]})`);
      satz(E.schild, 'x', l.schild[0] + l.schild[2] / 2); satz(E.schild, 'y', l.schild[1] + l.schild[3] / 2 + 5); stellen(S);
    }
    einrichten(); new ResizeObserver(einrichten).observe(buehne);
    satz(nadelP, 'transform', `rotate(${z1(-130 + S.pk * 13)})`); satz(nadelV, 'transform', 'rotate(-130)'); zeigeHebel(); beschriften();

    /* ----- Vorführung ----- */
    const fahre = (setz, von, bis, dauer) => new Promise(ja => k.bild(s => { const q = klemme(s / dauer); setz(misch(von, bis, q * q * (3 - 2 * q))); if (q >= 1) { ja(); return false; } }));
    return {
      async vorfuehren() {
        starten(); await k.warte(.25);
        await fahre(setzeZug, 0, 1, .12); await k.warte(.34); await fahre(setzeZug, 1, .42, .1); await k.warte(.22); setzeZug(0);
        await fahre(setzeBremse, S.b, 0, .3); await fahre(setzeRegler, 0, .56, .5); await k.warte(3.9);
        await fahre(setzeRegler, .56, .74, .4); await k.warte(2.4); await fahre(setzeRegler, .74, 0, .3); await fahre(setzeBremse, 0, 1, .5);
        while (!S.steht) await k.warte(.08); await k.warte(.7);
      },
      ruhe({ eingriff } = {}) {
        werk = null; pfiff = null; tasteSeit = 0; S.z = 0; ereignisse = []; verlauf = [];
        if (!eingriff) {
          Object.assign(S, { r: 0, b: 1, bz: 1, v: 0, u: 0, ps: 0, schleudert: false, steht: true, blaest: false, sand: 0, hahn: 0, feuer: .12, pk: min(S.pk, 15) }); blasen = false; sandet = 0; puls = 0;
          wolken.forEach(w => { w.lebt = 0; weg(w); }); strahl.forEach(e => satz(e, 'opacity', 0)); funken.forEach(e => satz(e, 'd', '')); satz(E.sandstrahl, 'opacity', 0); satz(E.wiegen, 'transform', ''); satz(nadelV, 'transform', 'rotate(-130)'); stellen(S); beschriften();
        }
        zeigeHebel();
      }
    };
  }

  Museum.exponat({
    id: 'dampflok', name: 'Dampflokomotive', zeit: 'Planmäßig auf Normalspur: Bundesbahn bis 1977, Reichsbahn bis 1988',
    bedienung: 'Löse die Bremse und öffne langsam den Regler. Zieh auch an der Pfeife: halb gezogen klingt sie tief, ganz gezogen hoch.',
    schild: {
      was: 'Eine Dampflok fuhr man zu zweit. Der Lokführer bediente Regler und Bremse, der Heizer schaufelte Kohle: bei einer Lok der Baureihe 50 grob eine Tonne auf 50 Kilometer, in einer Schicht bis zu 13 Tonnen. Hier siehst du eine Lok mit zwei Zylindern, an den roten Kanten ist sie aufgeschnitten.',
      ende: 'Bei der Bundesbahn wurden die letzten beiden am 26. Oktober 1977 in Emden abgestellt, danach galt auf ihrem Netz ein Dampflokverbot, das sie erst 1985 lockerte. Die Reichsbahn in der DDR verabschiedete sich auf Normalspur am 29. Oktober 1988 mit einer Fahrt ab Halberstadt, einzelne Züge fuhren noch bis 1989. Auf den Schmalspurbahnen im Harz fahren Dampfloks heute noch nach Fahrplan.',
      klang: 'Jeder Zylinder stößt seinen Dampf zweimal je Radumdrehung aus, und die Kurbeln links und rechts sind um eine Vierteldrehung versetzt: Das ergibt vier Schläge. Der Dampf schießt durch das Blasrohr in den Schornstein, reißt den Rauch mit und facht so das Feuer an. Beim Anfahren steht er noch unter hohem Druck, wenn er hinausdarf, darum bellt die Lok dann so. Bei Treibrädern mit 1,75 Metern Durchmesser, wie sie die preußische P 8 hatte, sind es bei 40 Kilometern pro Stunde acht Schläge in der Sekunde.'
    },
    quellen: [
      { titel: 'Wikipedia: Dampflokomotive (Blasrohr, Kurbelversatz, Ende des Betriebs)', url: 'https://de.wikipedia.org/wiki/Dampflokomotive' },
      { titel: 'Wikipedia: Bahnstrecke Rheine–Emden Süd (Oktober 1977, Dampflokverbot)', url: 'https://de.wikipedia.org/wiki/Bahnstrecke_Rheine%E2%80%93Emden_S%C3%BCd' },
      { titel: 'Wikipedia: DR-Baureihe 50.35 (Oktober 1988, letzte Einsätze 1989)', url: 'https://de.wikipedia.org/wiki/DR-Baureihe_50.35' },
      { titel: 'Wikipedia: Harzer Schmalspurbahnen', url: 'https://de.wikipedia.org/wiki/Harzer_Schmalspurbahnen' },
      { titel: 'Wikipedia: Heizer (Kohle je Schicht)', url: 'https://de.wikipedia.org/wiki/Heizer' },
      { titel: 'Wikipedia: Preußische P 8 (Treibräder, zwei Zylinder)', url: 'https://de.wikipedia.org/wiki/Preu%C3%9Fische_P_8' },
      { titel: 'Wikipedia (englisch): SR Lord Nelson class (vier Schläge je Umdrehung als Regel)', url: 'https://en.wikipedia.org/wiki/SR_Lord_Nelson_class' },
      { titel: 'Wikipedia (englisch): Cutoff (Füllung und Auspuffgeräusch)', url: 'https://en.wikipedia.org/wiki/Cutoff_(steam_engine)' },
      { titel: 'Wikipedia (englisch): Steam whistle (Einheitspfeife, halber Zug)', url: 'https://en.wikipedia.org/wiki/Steam_whistle' },
      { titel: 'Wikipedia (englisch): Locomotive wheelslip', url: 'https://en.wikipedia.org/wiki/Locomotive_wheelslip' },
      { titel: 'Wikipedia: Sandstreuer (Sanddom)', url: 'https://de.wikipedia.org/wiki/Sandstreuer' },
      { titel: 'Z21: Bedienungsanleitung Führerstand der BR 52, für Modellbahner (Regler, Schleudern, Zylinderhähne)', url: 'https://www.z21.eu/media/Kwc_Basic_DownloadTag_Component/47-2143-1291-downloadTag/default/dc766606/1538553804/z21-fuehrerstand-der-br-52.pdf' },
      { titel: 'Eisenbahnmuseum Alter Bahnhof Lette: Werkstattheft von Heinz Conrady (Luftpumpe und Druckregler)', url: 'https://www.bahnhof-lette.de/fileadmin/files/Monatsgeschichte_Maerz_2023/8_PDFsam_2023-03_Heinz_Conrady.pdf' },
      { titel: 'US-Vorschrift 49 CFR 230.71 (Hubzahl von Dampfluftpumpen)', url: 'https://www.law.cornell.edu/cfr/text/49/230.71' }
    ],
    mini: MINI, probe, aufbau
  });
})();
