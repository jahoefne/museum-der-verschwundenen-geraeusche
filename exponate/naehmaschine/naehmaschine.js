/* Tretnähmaschine, von hinten gesehen: Dort kommt der genähte Stoff heraus.
   Ein Schwungradmodell (Winkel th und Drehzahl om, beides in Umdrehungen des großen Rads) treibt Bild und Klang zugleich. */
(() => {
  'use strict';
  const { sin, cos, exp, abs, min, max, floor, sqrt, sign, pow, atan2, PI, random, round } = Math, TAU = PI * 2;
  const klemme = (x, a, b) => max(a, min(b, x)), leicht = (a, s = .08) => a * (1 + (random() * 2 - 1) * s), bruch = x => x - floor(x), misch = (a, b, t) => a + (b - a) * t;
  const weich = x => { x = klemme(x, 0, 1); return x * x * (3 - 2 * x); };

  /* ---------- Mechanik ---------- */
  /* Das Handrad hat ein Viertel des Schwungraddurchmessers: vier Stiche je Tritt. In Ruhe steht die Nadel oben. */
  const UEBER = 4, RUHE = .12, VERSATZ = .57;
  const oben = th => th * UEBER + VERSATZ, hoehe = th => cos(TAU * th);         // hoehe: vordere Trittkante, 1 = oben
  /* Ein Stich, Anteile einer Handraddrehung ab Nadel oben */
  const STICH = [['transportAb', .04], ['fadenhebel', .15], ['einstich', .28], ['schiffHinten', .5], ['transportAuf', .8], ['schiffVorn', .97]];
  /* Riemen: Rillenradius 96 unten, 24 oben */
  const RAD = { x: 150, y: 410, r: 96 }, HAND = { x: 150, y: 128, r: 24 }, ALPHA = Math.asin((RAD.r - HAND.r) / (RAD.y - HAND.y));
  const TRUM = (RAD.y - HAND.y) * cos(ALPHA), BOGEN_O = HAND.r * (PI - 2 * ALPHA), RIEMEN = 2 * TRUM + BOGEN_O + RAD.r * (PI + 2 * ALPHA);
  const KLAMMER = [['klammerOben', TRUM / RIEMEN], ['klammerUnten', (2 * TRUM + BOGEN_O) / RIEMEN]];

  const neuesWerk = () => ({ th: RUHE, om: 0, riemen: .2, anlauf: false });
  /* Kreuzt der Wert von a nach b eine Marke p + n? Liefert den Anteil des Schritts, sonst null. */
  const kreuzt = (a, b, p) => { const n = floor(b - p) - floor(a - p); if (!n) return null; const m = n > 0 ? floor(b - p) + p : floor(a - p) + p; return klemme((m - a) / (b - a), 0, 1); };

  /* kraft > 0 drückt die vordere Trittkante hinunter. hand: Drehzahl, die eine Hand am Rad erzwingt, sonst null. */
  function schritt(z, dt, kraft, hand, melde, schub = 0) {
    const s = sin(TAU * z.th), a = z.th, b = z.riemen;
    if (hand !== null) { z.om += (hand - z.om) * min(1, dt * 45); if (abs(z.om) < .002) z.om = 0; z.anlauf = false; }
    else {
      let T = kraft * s;
      if (abs(z.om) < .12 && abs(kraft) > .4 && abs(s) < .5 && kraft * hoehe(z.th) > 0) T = max(T, 1.1);    // am toten Punkt hilft die Hand am Rad ein wenig nach
      z.om += (T + schub) * dt;
      const r = (.23 + .2 * abs(z.om)) * dt; z.om = abs(z.om) > r ? z.om - sign(z.om) * r : 0;
      /* Auslauf: Das Gewicht des Tritts zieht das Rad in seine Ruhelage. */
      if (abs(kraft) < .01 && !schub) {
        const d = z.om >= 0 ? bruch(RUHE - z.th) : bruch(z.th - RUHE), v = abs(z.om), r = z.om < 0 ? -1 : 1, weg = v * v / .7;
        if (v < .5 && (v > 0 || (d > .003 && d < .997))) {
          if (!z.anlauf && d <= max(.06, weg) && d > weg * .7) z.anlauf = true;
          if (z.anlauf) { z.om = r * min(.5, sqrt(.7 * d)); if (d < .0025 || d > .9) { z.om = 0; z.th = RUHE + round(z.th - RUHE); z.anlauf = false; } }
          else z.om = r * max(v, .2);
        }
      } else z.anlauf = false;
    }
    z.th += z.om * dt; z.riemen += z.om * dt * TAU * RAD.r / RIEMEN;
    if (!z.om || !melde) return;
    const v = abs(z.om), r = sign(z.om), pruef = (x, y, art, p) => { const t = kreuzt(x, y, p); if (t !== null) melde(art, t * dt, v, r, x + (y - x) * t); };
    for (const [art, p] of STICH) pruef(oben(a), oben(z.th), art, p);
    pruef(a, z.th, 'pleuelOben', 0); pruef(a, z.th, 'pleuelUnten', .5);
    for (const [art, p] of KLAMMER) pruef(b, z.riemen, art, p);
  }
  /* Ein geübter Fuß: drückt immer im richtigen Moment, bis das Rad die Drehzahl ziel hält. */
  const fuss = (z, ziel) => { const r = sign(ziel) || 1; return r * sign(sin(TAU * z.th) || 1) * klemme((abs(ziel) - z.om * r) * 2.4 + .34 + .34 * abs(ziel), 0, 1.75); };

  /* Gezogener Tritt. Aus dem Stand zieht der Finger wie an einer Feder. Läuft das Rad, gibt er den Takt vor:
     Seine Stellung und Richtung nennen den Winkel, an dem das Rad stehen müsste. Weit daneben heißt aus dem Tritt, das bremst. */
  const zug = soll => ({ soll, alt: soll, takt: 0, weg: 0, still: 0, w: null });
  function zugkraft(z, g, dt) {
    const dg = g.soll - g.alt; g.alt = g.soll; g.still = abs(dg) > .0005 ? 0 : g.still + dt; g.weg += (dg / dt - g.weg) * min(1, dt * 30);
    const ruht = g.still > .09 && abs(g.soll) < .98 || g.still > .22, f = klemme(5 * (hoehe(z.th) - g.soll), -3.2, 3.2), s = sin(TAU * z.th);
    if (z.om < .15) { g.w = null; return [ruht && f * s * z.om < 0 ? f * .15 : f, 0, false]; }
    if (ruht) { g.w = null; g.takt *= exp(-dt * 3); return [.011, 0, false]; }
    const a = Math.acos(klemme(g.soll, -1, 1)) / TAU, w = (abs(g.soll) > .98 ? g.soll < 0 ? .5 : 0 : g.weg < 0 ? a : 1 - a);
    if (g.w !== null) { let d = w - g.w; d -= round(d); g.takt += (klemme(d / dt, -.5, 3.5) - g.takt) * min(1, dt * 3.5); } else g.takt = max(g.takt, z.om); g.w = w;
    let e = w - z.th; e -= round(e);
    if (abs(e) > .36) return g.takt - z.om > .15 ? [.011, 1.3, false] : [.011, z.om > .3 ? -1.4 : 0, z.om > .3];
    return [.011, klemme(5 * e + 3.5 * (klemme(g.takt, 0, 2.6) - z.om), -2, 3.4) + .23 + .2 * z.om, false];
  }
  /* Angetippter Tritt, seite 1 = vordere Kante, -1 = hintere. Zur falschen Zeit bremst der Fuß, nur hinten angetreten dreht das stehende Rad rückwärts. */
  function tippkraft(z, seite, alter) {
    const f = 3 * seite, hilft = f * sin(TAU * z.th) * (z.om || seite) > 0;
    if (hilft) return f; if (z.om > .35) return alter < .22 ? f * .6 : 0;
    return seite > 0 && z.om > -.15 ? fuss(z, .8) : f;
  }

  /* ---------- Klang ---------- */
  /* moden: [Hz, Pegel, Abklingzeit bis -60 dB]; rausch: [Hz, Güte, Pegel, Abklingzeit, Beginn] */
  const TEILE = {
    /* Das Schiffchen liegt lose in seinem Träger und schlägt bei jeder Umkehr an. */
    schiffHinten: { d: .12, moden: [[1210, .46, .05], [1930, .8, .042], [2790, .46, .03], [3980, .14, .016], [455, .5, .07]], rausch: [[2500, .8, 1.05, .009, 0], [2900, 1.2, .5, .007, .0055]] },
    schiffVorn: { d: .11, moden: [[1390, .5, .044], [2240, .7, .036], [3150, .38, .024], [4420, .1, .013], [520, .42, .06]], rausch: [[2900, .8, .85, .008, 0], [2300, 1.2, .45, .007, .004]] },
    /* Nadel durch Stoff: weich und tief */
    einstich: { d: .07, moden: [[236, .7, .04], [415, .4, .026], [1480, .12, .014]], rausch: [[760, .7, 1.3, .018, 0]] },
    /* Gezahntes Blech hebt sich gegen das Füßchen, schiebt, fällt. */
    transportAuf: { d: .11, moden: [[620, .55, .032], [980, .4, .022], [1720, .14, .015]], rausch: [[1500, .8, .7, .01, 0], [1350, .7, .24, .07, .008]] },
    transportAb: { d: .07, moden: [[505, .55, .034], [1180, .3, .02], [2600, .14, .012]], rausch: [[1900, .9, .7, .009, 0]] },
    /* Hebel oben, Faden strafft sich, die Fadenfeder schnellt zurück. */
    fadenhebel: { d: .13, moden: [[2380, .4, .024], [3460, .26, .016], [1610, .16, .11]], rausch: [[3300, 1, .7, .006, 0], [3000, .8, .16, .035, -1]] },
    /* Kurbelzapfen und Trittlager: Spiel im Lager, zweimal je Umdrehung */
    pleuelOben: { d: .26, moden: [[74, 1, .16], [128, .75, .13], [214, .4, .09], [386, .24, .06], [742, .1, .045]], rausch: [[330, .8, 1, .03, 0]] },
    pleuelUnten: { d: .26, moden: [[88, 1, .15], [151, .7, .12], [262, .42, .08], [468, .22, .05], [905, .1, .04]], rausch: [[420, .8, .9, .026, 0]] },
    klammerOben: { d: .06, moden: [[1650, .5, .018], [840, .4, .024]], rausch: [[2100, 1, .9, .008, 0]] },
    klammerUnten: { d: .12, moden: [[690, .5, .07], [1130, .3, .05], [318, .5, .05]], rausch: [[1500, 1, .8, .01, 0]] },
    knarz: { d: .22, moden: [[118, .6, .1], [243, .5, .08]], rausch: [[640, 4, 1.1, .03, 0], [700, 4, .9, .03, .035], [590, 4, .9, .035, .065], [760, 4, .7, .04, .1]] },
    knirsch: { d: .16, moden: [[330, .4, .05], [870, .25, .03]], rausch: [[900, 1.5, 1, .03, 0], [1400, 2, .8, .03, .03], [1100, 2, .7, .04, .07]] },
    /* Holzrolle auf ihrem Dorn */
    rolle: { d: .12, moden: [[560, .5, .05], [1130, .7, .04], [1870, .4, .028]], rausch: [[1900, 1, .8, .008, 0], [1700, 1, .4, .008, .04]] }
  };
  const lager = new WeakMap();
  function male(ctx, { d: dauer, moden, rausch }) {
    const sr = ctx.sampleRate, n = floor(sr * (dauer + .02)), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    for (const [f0, p, ab] of moden) { const w = TAU * leicht(f0, .025) / sr, q = exp(-6.9 / (ab * sr)); let e = p; for (let i = 0; i < n && e > 1e-5; i++) { d[i] += e * sin(w * i) * min(1, i / (sr * .0005)); e *= q; } }
    for (const [f0, guete, p, ab, von] of rausch) {
      const f = 2 * sin(PI * leicht(f0, .06) / sr), zieht = von < 0; let lo = 0, ba = 0;
      for (let i = zieht ? 0 : floor(von * sr), j = 0; i < n; i++, j++) { const x = random() * 2 - 1; lo += f * ba; ba += f * (x - lo - ba / guete); const s = j / sr; d[i] += p * ba * (zieht ? sin(PI * min(1, s / ab)) : min(1, s / .0004) * exp(-6.9 * s / (ab * 2.2))); if (zieht && s > ab) break; }
    }
    for (let i = 0; i < 80; i++) d[n - 1 - i] *= i / 80;
    return b;
  }
  const vorrat = (ctx, art) => { let l = lager.get(ctx); if (!l) lager.set(ctx, l = {}); return l[art] ||= Array.from({ length: 5 }, () => male(ctx, TEILE[art])); };

  /* Eisenkopf und Gestell stehen auf und unter derselben Holzplatte: vier Resonanzen, die jeder Schlag anstößt. */
  const netze = new WeakMap();
  function netz(k) {
    const aus = k.aus; let n = netze.get(aus); if (n) return n;
    const c = k.ctx, g = v => { const x = c.createGain(); x.gain.value = v; return x; }, hall = k.hall('zimmer', .16);
    n = { kopf: g(1), unten: g(1) };
    for (const [f, q, p] of [[109, 7, 2.1], [173, 8, 2.4], [258, 9, 2.1], [407, 9, 1.3]]) { const b = c.createBiquadFilter(), x = g(p); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; n.kopf.connect(b); b.connect(x); x.connect(aus); x.connect(hall); }
    n.kopf.connect(aus); n.unten.connect(aus); n.kopf.connect(hall); n.unten.connect(hall);
    netze.set(aus, n); return n;
  }
  function spiele(k, art, t, pegel, hoch = 1, unten = false) {
    const v = vorrat(k.ctx, art), q = k.ctx.createBufferSource(), g = k.ctx.createGain(), n = netz(k);
    q.buffer = v[floor(random() * v.length)]; q.playbackRate.value = leicht(hoch, .03); g.gain.value = leicht(pegel, .14);
    q.connect(g).connect(unten ? n.unten : n.kopf); k.merke(q).start(max(t, 0)); return q;
  }
  const PEGEL = { schiffHinten: .33, schiffVorn: .26, einstich: .19, transportAuf: .17, transportAb: .18, fadenhebel: .15, pleuelOben: .25, pleuelUnten: .225, klammerOben: .08, klammerUnten: .1 };
  /* Doppelt so schnell heißt: härter und heller, nicht nur öfter. */
  function schlag(k, art, t, v, faktor = 1) {
    const x = v / 1.25, tief = art.startsWith('pleuel') || art === 'klammerUnten';
    spiele(k, art, t, PEGEL[art] * faktor * (tief ? .35 + .65 * pow(x, .8) : .2 + .8 * pow(x, .95)), .93 + .07 * min(2, x), tief);
  }
  /* Was zwischen den Schlägen läuft: Radlager, Leder auf Eisen, das Sirren der Mechanik oben */
  function lauf(k) {
    const c = k.ctx, n = netz(k), stimme = (art, typ, f, q) => { const r = k.rauschen(art), b = c.createBiquadFilter(), g = c.createGain(); b.type = typ; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; r.connect(b).connect(g).connect(n.unten); r.start(c.currentTime, random() * 3); return { r, b, g }; };
    const s = [stimme('braun', 'lowpass', 150, .7), stimme('rosa', 'bandpass', 480, .8), stimme('rosa', 'bandpass', 1750, .7)];
    return {
      /* Pegel aus Drehzahl und Radstellung: Riemen und Lager atmen mit jeder Umdrehung. */
      werte(v, th) { const x = min(2, v / 1.25), m = 1 + .3 * sin(TAU * th), h = 1 + .4 * sin(TAU * 2 * th + 1); return [.1 * pow(x, 1.1) * m, .1 * pow(x, 1.3) * h, .036 * pow(x, 1.7)]; },
      stelle(v, th) { const t = c.currentTime; this.werte(v, th).forEach((p, i) => s[i].g.gain.setTargetAtTime(p, t, .03)); s[1].b.frequency.setTargetAtTime(330 + 150 * v, t, .05); },
      kurven(t, dauer, reihe) { for (let i = 0; i < 3; i++) s[i].g.gain.setValueCurveAtTime(Float32Array.from(reihe, w => w[i]), t, dauer); },
      ende(t = c.currentTime) { s.forEach(x => { x.g.gain.setTargetAtTime(0, t, .04); x.r.stop(t + .3); }); }
    };
  }
  function reissen(k, t) {
    spiele(k, 'knirsch', t, .5); const n = netz(k).kopf;
    k.stoss({ t: t + .05, dauer: .006, freq: 3400, q: .8, pegel: .5, ziel: n });
    k.ton({ t: t + .05, freq: leicht(940), bis: 300, dauer: .16, typ: 'triangle', pegel: .16, an: .001, ab: .13, ziel: n });
    spiele(k, 'schiffHinten', t + .085, .5, .8); spiele(k, 'pleuelUnten', t + .09, .4, 1.1, true);
  }
  function faedeln(k, t) {
    spiele(k, 'rolle', t, .3); const n = netz(k).kopf;
    k.stoss({ t: t + .1, an: .35, dauer: .28, freq: 1500, bis: 3400, q: 1.1, art: 'rosa', pegel: .2, ziel: n });
    for (let i = 0; i < 6; i++) spiele(k, 'rolle', t + .14 + i * leicht(.085, .2), .07, 1.2);
    spiele(k, 'fadenhebel', t + .8, .22);
  }
  const rascheln = (k, v) => k.stoss({ t: k.jetzt + .005, an: .03, dauer: .09, freq: leicht(1500, .3), q: .6, art: 'rosa', pegel: .13 * min(1, v), ziel: netz(k).unten });

  /* ---------- Zeichnung ---------- */
  const F = {
    lack: '#1f2129', lackLicht: '#565d70', lackTief: '#101116', lackHell: '#343845',
    gold: '#e0ad45', goldHell: '#f8dd90', goldTief: '#a87a20',
    eisen: '#30343f', eisenTief: '#1c1f27', eisenLicht: '#626979',
    holz: '#a8622f', holzOben: '#c98346', holzTief: '#74401d', holzLicht: '#e6ab6c', holzDunkel: '#54290f',
    stahl: '#c5cad0', stahlTief: '#868e97', stahlHell: '#f2f4f6',
    stoff: '#2c4690', stoffTief: '#20336d', stoffLicht: '#4a66b4', punkte: '#e4e9f8',
    korb: '#d2a662', korbTief: '#a97b3b', korbLicht: '#ecc98b', korbInnen: '#6b4a1f'
  };
  const GARNE = [['gelb', '#ffcb3a', '#d79c12'], ['rot', '#ff5b45', '#c63420'], ['weiß', '#ffffff', '#c9cede'], ['mint', '#83e6bb', '#4bb88a']];
  const EBENE = r => `matrix(.46 .12 0 1 ${r.x} ${r.y})`;                 // Räder stehen quer zum Blick
  const ring = (a, i) => `M${-a} 0a${a} ${a} 0 1 0 ${2 * a} 0a${a} ${a} 0 1 0 ${-2 * a} 0zM${-i} 0a${i} ${i} 0 1 1 ${2 * i} 0a${i} ${i} 0 1 1 ${-2 * i} 0z`;
  /* Grundton mit auf die Form beschnittener Schattenfläche: Der helle Teil ist die nach links oben verschobene Form. */
  const flaeche = (id, d, grund, tief, dx = -6, dy = -7) => `<clipPath id="naehmaschine-${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${tief}"/><g clip-path="url(#naehmaschine-${id})"><path d="${d}" fill="${grund}" transform="translate(${dx} ${dy})"/></g>`;
  const drehen = (n, f) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${i * 360 / n})">${f(i)}</g>`).join('');

  const BEIN = c => `M${c - 20} 262h40v12c-2 14-11 18-12 36c-1 30 6 52 6 96c0 40-6 56-4 92c1 30 8 50 16 68l2 12h-56l2-12c8-18 15-38 16-68c2-36-4-52-4-92c0-44 7-66 6-96c-1-18-10-22-12-36z`;
  const bein = (c, nr) => `<g transform="translate(-15 -13)"><path fill="${F.eisenTief}" d="${BEIN(c)}"/><circle cx="${c - 15}" cy="584" r="7" fill="#14161b"/><circle cx="${c + 15}" cy="584" r="7" fill="#14161b"/></g>
    <circle cx="${c - 17}" cy="587" r="9" fill="#14161b"/><circle cx="${c + 17}" cy="587" r="9" fill="#14161b"/><circle cx="${c - 18}" cy="586" r="3.5" fill="${F.eisenLicht}"/><circle cx="${c + 16}" cy="586" r="3.5" fill="${F.eisenLicht}"/>
    ${flaeche('bein' + nr, BEIN(c), F.eisen, F.eisenTief, -6, -1)}<path d="M${c - 18.5} 274c2 14 11 18 12 36c1 30-6 52-6 96c0 40 6 56 4 92c-1 28-8 49-15 65" fill="none" stroke="${F.eisenLicht}" stroke-width="2.4"/><circle cx="${c}" cy="404" r="5" fill="${F.gold}"/><path d="M${c} 318l3.5 20-3.5 20-3.5-20zM${c} 450l3.5 18-3.5 18-3.5-18z" fill="${F.gold}"/>`;

  /* Gusseisernes Rankenwerk zwischen den Beinen */
  const RANKE = 'M244 296C300 296 352 316 394 366M244 474C300 474 352 454 394 404M286 385C286 344 334 338 346 366C354 388 330 402 318 388C312 378 322 370 328 376M250 300C268 330 270 440 250 470M286 385C286 426 334 432 346 404M250 385H286';
  const gitter = (() => { const h = `<path d="${RANKE}" stroke="${F.eisenTief}" stroke-width="10"/><path d="${RANKE}" stroke="${F.eisen}" stroke-width="7" transform="translate(-1 -1)"/><path d="${RANKE}" stroke="${F.eisenLicht}" stroke-width="1.8" transform="translate(-3 -3)"/>`;
    return `<g fill="none" stroke-linecap="round">${h}<g transform="translate(880) scale(-1 1)">${h}</g></g><ellipse cx="440" cy="385" rx="52" ry="40" fill="${F.eisenTief}"/><ellipse cx="438" cy="383" rx="49" ry="37" fill="${F.eisen}"/><ellipse cx="438" cy="383" rx="41" ry="29" fill="none" stroke="${F.gold}" stroke-width="2.5"/><g transform="translate(438 383) scale(1 .74)" fill="${F.gold}">${drehen(8, () => '<path d="M0-6c5-8 5-18 0-26c-5 8-5 18 0 26z"/>')}<circle r="5" fill="${F.goldHell}"/></g>`; })();

  /* Fußtritt als Gitter, für die Neigung nur in der Höhe gestaucht */
  const TRITT = { x: 334, y: 538, halb: 31, hub: 16 };
  const trittgitter = (() => {
    const p = (u, v) => `${(u * (88 + 6 * v)).toFixed(1)} ${(v * TRITT.halb).toFixed(1)}`; let d = `M${p(-1, -1)}L${p(1, -1)}L${p(1, 1)}L${p(-1, 1)}z`;
    const raute = (u, v, a, b, teil) => { const e = [[u, v - b], [u + a, v], [u, v + b], [u - a, v]]; const q = teil ? e.filter((_, i) => i !== (teil < 0 ? 2 : 0)) : e; d += 'M' + q.map(([x, y]) => p(x, y)).join('L') + 'z'; };
    for (let i = 0; i < 9; i++) for (const v of [-.37, .37]) raute(-.8 + i * .2, v, .078, .3);
    for (let i = 0; i < 8; i++) { raute(-.7 + i * .2, 0, .078, .3); raute(-.7 + i * .2, -.76, .066, .24, 1); raute(-.7 + i * .2, .76, .066, .24, -1); }
    return d;
  })();

  const ARM = 'M202 214C211 190 206 160 205 128C204 92 208 61 238 60C300 57 420 58 508 60Q548 61 549 94V148Q549 156 541 156H505Q497 156 497 148V134Q496 119 480 117C430 113 340 113 298 117C272 120 263 136 264 160C265 186 270 203 286 214Z';
  const ZIER = `<path d="M0-9c4 4 4 8 0 9c-4-1-4-5 0-9zM0 9c4-4 4-8 0-9c-4 1-4 5 0 9zM-9 0c4-4 8-4 9 0c-1 4-5 4-9 0zM9 0c-4-4-8-4-9 0c1 4 5 4 9 0z"/>`;
  const SCHWUNG = `<path d="M14 0C26-15 48-15 58-3C64 7 54 14 48 8C44 3 50-2 53 1M22 3C34 15 56 14 74 4C84-2 92-2 96 4" fill="none" stroke-width="2.4" stroke-linecap="round"/><path stroke="none" d="M30-10c3-8 10-10 17-8c-3 7-9 11-17 8zM38 11c6 6 13 6 18 2c-5-5-11-6-18-2zM66-3c4-8 11-10 18-7c-4 7-10 10-18 7zM76 5c5 6 11 7 17 4c-4-5-10-7-17-4z"/>`;

  const ROLLE = `<rect x="297" y="8" width="5" height="54" fill="${F.stahl}"/><rect x="284" y="17" width="31" height="8" rx="3" fill="#e2b57c"/><rect x="284" y="51" width="31" height="8" rx="3" fill="#c2905a"/><path d="M284 20q0-3 3-3h25" fill="none" stroke="#f6d7a8" stroke-width="2"/><g class="garn"><rect x="287" y="25" width="25" height="26" class="g1"/><rect x="303" y="25" width="9" height="26" class="g2"/><path class="wickel" d="M287 31l25-3M287 37l25-3M287 43l25-3M287 49l25-3" fill="none" stroke-width="1.4"/></g>`;

  const KORB = 'M410 476H642L620 584Q618 593 608 593H444Q434 593 432 584Z';
  const geflecht = (() => { let a = '', b = ''; for (let r = 0; r < 8; r++) { const y = 490 + r * 12.6, x0 = 413 + r * 2.6, x1 = 639 - r * 2.6, n = 12, w = (x1 - x0) / n; for (let i = 0; i < n; i++) { const s = `M${(x0 + i * w + 1).toFixed(1)} ${(y + 5).toFixed(1)}q${(w / 2 - 1).toFixed(1)}-9 ${(w - 2).toFixed(1)} 0v3q${(1 - w / 2).toFixed(1)}-7 ${(2 - w).toFixed(1)} 0z`; if ((i + r) % 2) a += s; else b += s; } } return `<path d="${a}" fill="${F.korbLicht}"/><path d="${b}" fill="${F.korbTief}"/>`; })();

  const BILD = `<svg viewBox="0 0 740 600" role="group" aria-label="Tretnähmaschine, von hinten gesehen">
  <path d="M190 582H690L736 600H176z" fill="rgba(0,0,0,.22)"/>
  <g class="ruettel">
  <path d="M228 534H664v7H228z" fill="${F.eisenTief}"/>
  ${gitter}
  <path d="M574 262H686V336H574z" fill="${F.holzTief}"/><path d="M574 262H680V330H574z" fill="${F.holz}"/><path d="M588 274H668V320H588z" fill="${F.holzTief}"/><path d="M590 276H668V320H590z" fill="#96562a"/>
  <g class="pleuel"><path class="stange" stroke="${F.holzTief}" stroke-width="9" stroke-linecap="round"/><path class="stange" stroke="${F.holzLicht}" stroke-width="5" stroke-linecap="round" transform="translate(-1 0)"/></g>
  <path d="M150 404H232V416H150z" fill="${F.stahlTief}"/><path d="M150 404H232V408H150z" fill="${F.stahlHell}"/>
  <g class="rad unten-rad">
    <g transform="translate(9 1) ${EBENE(RAD)}"><path fill-rule="evenodd" d="${ring(104, 89)}" fill="${F.eisenTief}"/></g>
    <path class="riemen-u" fill="none" stroke="#5b3117" stroke-width="5.5"/><path class="riemen-u" fill="none" stroke="#a4683a" stroke-width="2" transform="translate(-1.2 0)"/>
    <g transform="${EBENE(RAD)}"><g class="dreh-unten">${drehen(6, () => `<path d="M-5-12C-16-40 12-60-3-93h11C20-58-4-42 8-12z" fill="${F.eisen}"/><path d="M-4-14C-15-41 13-61-2-92" fill="none" stroke="${F.eisenLicht}" stroke-width="2.6"/>`)}<circle r="20" fill="${F.eisenTief}"/><circle r="18" fill="${F.eisen}"/>${drehen(6, () => `<circle cy="-13" r="2" fill="${F.gold}"/>`)}</g>
      <path fill-rule="evenodd" d="${ring(104, 88)}" fill="${F.eisen}"/><path d="M-103 6A103 103 0 0 1 52-89" fill="none" stroke="${F.eisenLicht}" stroke-width="3.4"/><path d="M88 0A88 88 0 0 1-50 72" fill="none" stroke="${F.eisenTief}" stroke-width="4"/><circle r="96" fill="none" stroke="${F.gold}" stroke-width="2"/><circle r="8" fill="${F.stahl}"/><circle r="4" fill="${F.stahlTief}"/></g>
    <rect class="flaeche" x="98" y="300" width="106" height="222"/>
  </g>
  <g class="tritt" tabindex="0" role="button" aria-label="Fußtritt. Leertaste halten zum Treten, Pfeil nach unten tritt falsch herum an.">
    <path class="buegel" fill="none" stroke="${F.eisenTief}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/><circle class="buegel-kopf" cx="172" r="7" fill="${F.stahl}"/>
    <path class="trittkante" fill="${F.eisenTief}"/><g class="trittplatte"><path d="${trittgitter}" fill-rule="evenodd" fill="#414756"/></g><path class="trittlicht" fill="none" stroke="${F.eisenLicht}" stroke-width="2.4"/>
    <path d="M238 531h10v13h-10zM420 531h10v13h-10z" fill="${F.eisenTief}"/>
    <rect class="flaeche" x="228" y="484" width="204" height="112"/>
  </g>
  ${bein(227, 1)}${bein(664, 2)}
  <path d="M410 476Q526 452 642 476Q526 500 410 476z" fill="${F.korbInnen}"/>
  <path d="M424 480c6-26 34-32 52-18c14-16 48-18 62-2c18-14 52-6 56 8c16-4 30 4 32 14z" fill="${F.stoffTief}"/><path d="M430 478c8-20 30-24 44-12c-12 0-26 4-32 14zM544 470c14-10 38-8 44 4c-16-4-30-2-38 6z" fill="${F.stoff}"/>
  <path d="M84 204H686L706 238H62z" fill="${F.holzOben}"/><path d="M620 204H686L706 238H600z" fill="#b87339"/><path d="M96 211H330M420 208H640M80 222H200M300 228H470M560 219H690M74 232H240M520 233H650" stroke="${F.holz}" stroke-width="1.6" fill="none" opacity=".7"/>
  <path d="M62 238H706V256Q706 263 699 263H69Q62 263 62 256z" fill="${F.holzTief}"/><path d="M62 238H706V250H62z" fill="${F.holz}"/><path d="M62 238H706v3H62z" fill="${F.holzLicht}"/>
  <path class="loch" d="M124 213a6 3 0 1 0 12 0a6 3 0 1 0-12 0zM166 225a6 3 0 1 0 12 0a6 3 0 1 0-12 0z" fill="${F.holzDunkel}"/>
  <path d="M196 236H600l-10-6H206z" fill="rgba(0,0,0,.22)"/>
  <g class="kopf">
  <path class="riemen-o" fill="none" stroke="#5b3117" stroke-width="5.5"/><path class="riemen-o" fill="none" stroke="#a4683a" stroke-width="2" transform="translate(-1.2 0)"/><path class="klammer" stroke="${F.stahlHell}" stroke-width="3.4" stroke-linecap="round"/>
  <path d="M188 214Q188 209 193 209H580Q586 209 586 214V228Q586 233 580 233H194Q188 233 188 228z" fill="${F.lackTief}"/><path d="M188 214Q188 209 193 209H580Q586 209 586 214V227H188z" fill="${F.lack}"/><path d="M190 213Q191 210 195 210H580" fill="none" stroke="${F.lackLicht}" stroke-width="2"/><path d="M198 215H577V223H198z" fill="none" stroke="${F.gold}" stroke-width="1.6"/>
  <path d="M152 116H214V140H152z" fill="${F.lackTief}"/><path d="M152 116H214V132H152z" fill="${F.lack}"/><path d="M152 116H214V119H152z" fill="${F.lackLicht}"/><path d="M182 114h8v28h-8z" fill="${F.stahlTief}"/><path d="M182 114h5v28h-5z" fill="${F.stahl}"/>
  <g class="handrad" tabindex="0" role="button" aria-label="Handrad. Pfeil nach oben halten dreht vorwärts, Pfeil nach unten rückwärts.">
    <g transform="translate(8 1) ${EBENE(HAND)}"><circle r="27" fill="${F.lackTief}"/><path fill-rule="evenodd" d="${ring(46, 36)}" fill="${F.lackTief}"/></g>
    <g transform="${EBENE(HAND)}"><g class="dreh-oben">${drehen(5, () => `<path d="M-6-8L-4.500-38h9L6-8z" fill="${F.lack}"/><path d="M-5-10L-3.500-37" stroke="${F.lackLicht}" stroke-width="2.4" fill="none"/>`)}</g><path fill-rule="evenodd" d="${ring(46, 35)}" fill="${F.stahlTief}"/><path fill-rule="evenodd" d="${ring(46, 37)}" fill="${F.stahl}"/><path d="M-44 6A44 44 0 0 1 24-37" fill="none" stroke="${F.stahlHell}" stroke-width="4"/><circle r="13" fill="${F.stahlTief}"/><circle r="11" cx="-2" cy="-1" fill="${F.stahl}"/><g class="dreh-oben"><path d="M-8 0H8" stroke="${F.stahlTief}" stroke-width="3"/></g></g>
    <rect class="flaeche" x="108" y="78" width="84" height="102"/>
  </g>
  <g class="stoffbahn" tabindex="0" role="slider" aria-label="Stoff führen" aria-orientation="horizontal" aria-valuemin="-72" aria-valuemax="72" aria-valuenow="0">
    <path class="tuch" fill="${F.stoff}"/><path class="punkte" fill="none" stroke="${F.punkte}" stroke-width="4.600" stroke-linecap="round"/><path class="falte1" fill="${F.stoffTief}" opacity=".55"/><path class="falte2" fill="${F.stoffTief}" opacity=".34"/><path class="falte3" fill="${F.stoffLicht}" opacity=".5"/><path class="bug" fill="none" stroke="${F.stoffLicht}" stroke-width="3" opacity=".8"/>
    <path class="nahtschatten" fill="none" stroke="#14214c" stroke-width="3.6" stroke-linecap="round" transform="translate(1.2 1.6)" opacity=".7"/><path class="loecher" fill="none" stroke="#0f1a40" stroke-width="3" stroke-linecap="round"/><g class="naht" fill="none" stroke-width="3.6" stroke-linecap="round"></g><g class="knoten" fill="none" stroke-width="2.300" stroke-linecap="round"></g>
  </g>
  <g class="lauf-nadel"><path class="nadel" stroke="${F.stahlHell}" stroke-width="3"/><path class="nadelstange" stroke="${F.stahlTief}" stroke-width="8"/><path class="nadelstange" stroke="${F.stahl}" stroke-width="4.500" transform="translate(-1.300 0)"/><path class="nadelhalter" fill="${F.stahl}"/></g>
  <path d="M534 152h9v46h-9z" fill="${F.stahlTief}"/><path d="M534 152h5v46h-5z" fill="${F.stahl}"/><path d="M530 164h17v9h-17z" fill="${F.stahlTief}"/><path d="M546 166c14 0 22 5 24 14c-8-4-14-4-24-5z" fill="${F.stahl}"/>
  <path d="M534 196h9l3 13q0 4-5 5h-8l-6 4h-15q-2-5 4-6l12-3z" fill="${F.stahlTief}"/><path d="M534 196h7l1 10l-22 8h-8q0-3 4-4l12-3z" fill="${F.stahlHell}"/>
  ${flaeche('arm', ARM, F.lack, F.lackTief, -5, -8)}
  <path d="M236 64C300 61 420 62 508 64Q540 65 544 92" fill="none" stroke="${F.lackLicht}" stroke-width="3"/><path d="M209 128C208 96 212 66 238 64" fill="none" stroke="${F.lackLicht}" stroke-width="3"/><path d="M214 126C213 98 218 74 240 72C262 70 300 69 330 69C280 74 238 78 230 128C228 160 232 186 226 206C216 190 215 160 214 126z" fill="${F.lackHell}" opacity=".7"/>
  <g fill="${F.gold}" stroke="${F.gold}"><path d="M296 108C340 104 430 104 482 108M262 74C330 70 440 70 506 73" fill="none" stroke-width="1.8"/>
    <g transform="translate(390 89)"><g transform="scale(1.150)" stroke="none">${ZIER}<circle r="3" fill="${F.goldHell}"/></g><g transform="scale(.95)">${SCHWUNG}</g><g transform="scale(-.95 .95)">${SCHWUNG}</g></g>
    <path d="M212 196c8 6 16 6 22 0c6 6 18 8 34 6M509 142h28" fill="none" stroke-width="2"/><path stroke="none" d="M523 76c6 8 6 16 0 24c-6-8-6-16 0-24zM523 104c4 5 4 11 0 16c-4-5-4-11 0-16zM507 88c7 0 11 3 13 8c-7 1-11-2-13-8zM539 88c-7 0-11 3-13 8c7 1 11-2 13-8z"/></g>
  <circle cx="236" cy="150" r="21" fill="${F.stahlTief}"/><circle cx="235" cy="149" r="19.500" fill="${F.stahl}"/><path d="M217 152A19 19 0 0 1 242 131" fill="none" stroke="${F.stahlHell}" stroke-width="2.6"/><g transform="translate(235 149)" fill="${F.stahlTief}">${drehen(6, () => '<path d="M0-4c3.500-3 3.500-8 0-11c-3.500 3-3.500 8 0 11z"/>')}<circle r="2.600"/></g>
  <path d="M541 70q8 6 8 24v54q0 8-8 8h-3V68z" fill="${F.stahl}"/><path d="M546 80q3 6 3 14v54q0 8-8 8h-1q4-2 4-8V84z" fill="${F.stahlTief}"/>
  <path d="M497 48h5v14h-5z" fill="${F.stahl}"/><circle cx="500" cy="48" r="4" fill="${F.stahlHell}"/>
  <path class="hebel" fill="none" stroke="${F.stahlTief}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path class="hebel" fill="none" stroke="${F.stahlHell}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" transform="translate(-.8 -.8)"/>
  <circle cx="553" cy="146" r="8" fill="${F.stahlTief}"/><circle cx="552" cy="145" r="6" fill="${F.stahlHell}"/><circle cx="552" cy="145" r="2.500" fill="${F.stahlTief}"/>
  <path class="faden" fill="none" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" pathLength="1"/>
  <g class="spule" tabindex="0" role="button" aria-label="Garnrolle, Garn gelb. Wechselt die Farbe.">${ROLLE}<rect class="flaeche" x="257" y="-4" width="86" height="82"/></g>
  </g>
  <path d="M640 206c-2-16 10-24 24-24s26 8 24 24c-2 12-46 12-48 0z" fill="#a62a20"/><path d="M640 204c-2-15 10-22 24-22c8 0 14 2 18 7c-4 12-20 20-41 20z" fill="#d94531"/><path d="M664 182c-8 4-14 14-14 26M664 182c6 6 8 16 6 30" fill="none" stroke="#8d2018" stroke-width="1.8"/><path d="M664 184l-9-5 7-1 2-6 3 6 7 1z" fill="#4f7a3c"/><path d="M676 190l12-13M652 192l-9-14" stroke="${F.stahl}" stroke-width="1.8"/><circle cx="689" cy="176" r="3.400" fill="#ffe9a8"/><circle cx="642" cy="177" r="3.400" fill="#fff"/>
  ${flaeche('korb', KORB, F.korb, F.korbTief, -7, -2)}<g clip-path="url(#naehmaschine-korb)">${geflecht}<path d="M606 470H650V600H590z" fill="${F.korbInnen}" opacity=".28"/></g>
  <path d="M406 474Q406 467 413 467H639Q646 467 646 474V480Q646 487 639 487H413Q406 487 406 480z" fill="${F.korbTief}"/><path d="M406 474Q406 467 413 467H639Q646 467 646 474V478H406z" fill="${F.korb}"/><path d="M410 470H640" stroke="${F.korbLicht}" stroke-width="2.6"/><path d="M420 468l10 18M442 468l10 18M464 468l10 18M486 468l10 18M508 468l10 18M530 468l10 18M552 468l10 18M574 468l10 18M596 468l10 18M618 468l10 18" stroke="${F.korbTief}" stroke-width="2.6"/>
  </g></svg>`;

  const MINI = `<svg viewBox="0 0 240 200" aria-hidden="true"><path d="M52 194H214L236 200H50z" fill="rgba(0,0,0,.22)"/>
    <path d="M70 96C90 120 90 160 70 184M206 96C186 120 186 160 206 184M74 102C110 108 160 150 204 176M204 102C160 108 110 150 74 176" fill="none" stroke="#30343f" stroke-width="6"/><circle cx="138" cy="139" r="13" fill="#30343f"/><circle cx="138" cy="139" r="6" fill="#e0ad45"/>
    <path d="M62 88h20l-4 14c-4 24 0 60 8 90l2 8H54l2-8c8-30 12-66 8-90zM196 88h20l-4 14c-4 24 0 60 8 90l2 8H188l2-8c8-30 12-66 8-90z" fill="#30343f"/><path d="M63 96l3 8c4 24 0 60-8 90M197 96l3 8c4 24 0 60-8 90" stroke="#626979" stroke-width="2" fill="none"/>
    <path d="M27 134L36 54M55 132L46 54" stroke="#74401d" stroke-width="3.500" fill="none"/>
    <path d="M44 130h28v6H44z" fill="#868e97"/><g transform="matrix(.5 .1 0 1 40 136)"><path d="M0-40V40M-35-20L35 20M-35 20L35-20" stroke="#30343f" stroke-width="7"/><circle r="41" fill="none" stroke="#1c1f27" stroke-width="12"/><circle r="42" fill="none" stroke="#3b404d" stroke-width="8"/><circle r="9" fill="#c5cad0"/></g>
    <path d="M92 170h84l6 18H84z" fill="#1c1f27"/><path d="M92 170h84l5 14H86z" fill="#3b404d"/><path d="M100 175h68M96 180h76" stroke="#14161b" stroke-width="2.500" stroke-dasharray="7 4"/>
    <path d="M20 68H224L232 80H12z" fill="#c98346"/><path d="M12 80H232V90H12z" fill="#74401d"/><path d="M12 80H232V86H12z" fill="#a8622f"/><path d="M12 80H232V82H12z" fill="#e6ab6c"/>
    <path d="M36 66L38 58M46 74L46 56" stroke="#74401d" stroke-width="3.500"/>
    <path d="M54 70H198V79H54z" fill="#1f2129"/><path d="M42 34H70V42H42z" fill="#1f2129"/>
    <path d="M140 71H204L208 80V150H136V80z" fill="#20336d"/><path d="M140 71H196L199 80V150H136V80z" fill="#2c4690"/><path d="M172 74V84Q154 96 168 108T170 130T168 150" fill="none" stroke="#ffcb3a" stroke-width="4" stroke-dasharray="7 3"/>
    <path d="M169 48h6v24h-6zM182 48h5v20l3 4h-20l12-5z" fill="#c5cad0"/>
    <path d="M58 72C62 60 60 48 60 34Q61 12 78 12H176Q192 12 192 26V50H170V38Q170 32 162 32H98Q84 33 84 48Q84 62 92 72z" fill="#101116"/><path d="M58 72C62 60 60 48 60 34Q61 12 78 12H176Q188 12 189 24V46H172V34Q170 28 162 28H94Q80 30 80 46Q80 62 86 72z" fill="#23262f"/><path d="M62 30Q64 15 78 14.500H176" fill="none" stroke="#626979" stroke-width="2.500"/>
    <path d="M100 22c8-7 14-6 20 0c6 6 12 7 20 0" fill="none" stroke="#e0ad45" stroke-width="3.500" stroke-linecap="round"/><circle cx="72" cy="46" r="6.500" fill="#e0ad45"/>
    <g transform="matrix(.5 .1 0 1 41 38)"><circle r="17" fill="none" stroke="#868e97" stroke-width="7"/><circle r="17.500" fill="none" stroke="#c5cad0" stroke-width="4"/><path d="M0-14V14M-14 0H14" stroke="#1f2129" stroke-width="5"/><circle r="5" fill="#c5cad0"/></g>
    <path d="M98 0h14v3h-2v7h2v3H98v-3h2V3h-2z" fill="#e2b57c"/><path d="M100 3h10v7h-10z" fill="#ff5b45"/></svg>`;

  /* ---------- Stoff: Weg s vom Nadelpunkt, quer q; oben liegt er auf dem Tisch, dahinter hängt er in den Korb ---------- */
  const NADEL = 520, KANTE = 50, ENDE = 306, STICHLAENGE = 8.5, HUB = 72;
  const tuchY = s => s < KANTE ? 216 + s * .48 : 240 + (s - KANTE) * .97;
  const vorschub = (u, glatt) => { const w = u - .8, f = bruch(w); return STICHLAENGE * (glatt ? w : floor(w) + weich(f / .24)); };
  const KNOTEN = Array.from({ length: 3 }, () => { let d = 'M0 0', a = random() * TAU; for (let i = 0; i < 15; i++) { a += 1.8 + random() * 1.6; const r = 6 + random() * 9, b = a - 1; d += `Q${(cos(b) * r * 1.5).toFixed(1)} ${(sin(b) * r * 1.1).toFixed(1)} ${(cos(a) * r).toFixed(1)} ${(sin(a) * r * .7).toFixed(1)}`; } return d; });

  Museum.exponat({
    id: 'naehmaschine', name: 'Tretnähmaschine',
    zeit: 'In westdeutschen Haushalten bis in die 1970er Jahre verbreitet',
    bedienung: 'Tritt den breiten Fußtritt im Takt hinunter und hinauf, oder halte ihn einfach gedrückt. Läuft die Naht, führ den Stoff nach links und rechts, deine Füße treten dabei weiter.',
    schild: {
      was: 'Du siehst die Maschine von hinten, wo der genähte Stoff herauskommt. Sie stand in bürgerlichen Wohnungen ebenso wie bei Arbeiterinnen, die zu Hause für die Kleiderindustrie nähten. In den 1890er Jahren zahlten Berliner Näherinnen ihre Maschine mit bis zu 1,50 Mark in der Woche ab, fast zwei Jahre lang, wenn nichts dazwischenkam.',
      ende: 'Der Elektromotor löste die Füße ab, aber spät: 1969 hatten in der Bundesrepublik noch 37 Prozent der Haushalte eine mechanische Nähmaschine und nur 26 Prozent eine elektrische, erst 1973 war es umgekehrt. Später nähten immer weniger Leute ihre Kleidung selbst. 2004 fragte die Haushaltsstatistik schon gar nicht mehr nach Nähmaschinen.',
      klang: 'Zwei Takte laufen übereinander. Unten klopft bei jedem Tritt das Gestänge, oben rattert es viermal so schnell, denn ein Tritt ergibt vier Stiche. Jeder Stich ist selbst eine Folge von Geräuschen: Die Nadel sticht ein, ein Schiffchen mit dem Unterfaden schwingt durch die Schlinge und zurück, ein Hebel zieht den Faden fest, ein gezahntes Blech schiebt den Stoff weiter. Ein Nähbuch von etwa 1918 rät, erst nur das Treten zu üben, bis das Rad immer vorwärts läuft und nie rückwärts.'
    },
    quellen: [
      { titel: 'Karin Hausen: Technischer Fortschritt und Frauenarbeit im 19. Jahrhundert. Zur Sozialgeschichte der Nähmaschine (Gewerkschaftliche Monatshefte 11/1980)', url: 'https://library.fes.de/gmh/main/pdf-files/gmh/1980/1980-11-a-741.pdf' },
      { titel: 'Statistisches Jahrbuch 1970, Seite 467: Ausstattung privater Haushalte 1969', url: 'https://digi.bib.uni-mannheim.de/fileadmin/statjahrb/514402342_1970/pdf/514402342_0487.pdf' },
      { titel: 'Statistisches Jahrbuch 1975, Seite 488: Ausstattung privater Haushalte 1973', url: 'https://digi.bib.uni-mannheim.de/fileadmin/statjahrb/514402342_1975/pdf/514402342_0488.pdf' },
      { titel: 'wissenschaft.de: Haushaltsgeräte gehen mit der Zeit (2004)', url: 'https://www.wissenschaft.de/allgemein/haushaltsgeraete-gehen-mit-der-zeit/' },
      { titel: 'Ida Hornung: Wie schneidere ich selbst? Kapitel „Das Maschinennähen“, Stuttgart um 1918 (Badische Landesbibliothek)', url: 'https://digital.blb-karlsruhe.de/download/pdf/4287151.pdf' },
      { titel: 'University of Texas: Mechanical Advantage of a Treadle Sewing Machine (vier Stiche je Tritt)', url: 'https://cloud.wikis.utexas.edu/wiki/spaces/RMD/pages/51053849/Conclusion+Mechanical+Advantage' },
      { titel: 'Singer Sewing Info: Maschinen mit Schwingschiffchen, Tretgestell und vier Stichen je Tritt', url: 'https://www.singersewinginfo.co.uk/singer_machines/domestic_machines/models/28/' },
      { titel: 'Wikipedia (englisch): Vibrating shuttle, Ablauf eines Stichs', url: 'https://en.wikipedia.org/wiki/Vibrating_shuttle' },
      { titel: 'ISMACS: Anleitung einer Maschine mit Schwingschiffchen (Handrad nur in eine Richtung drehen)', url: 'https://ismacs.net/singer_sewing_machine_company/manuals/singer-model-28-sewing-machine-manual.pdf' },
      { titel: 'museum-digital: Tretnähmaschine aus Bielefeld, 1900 bis 1920, Aufbau und Maße', url: 'https://westfalen.museum-digital.de/object/27811' }
    ],
    mini: MINI,

    /* Dieselbe Mechanik wie im Raum, nur vorab gerechnet: antreten, Fahrt aufnehmen, Hand aufs Rad. */
    probe(k, t) {
      const z = neuesWerk(), l = lauf(k), reihe = [], dt = 1 / 250, brems = 2.15; z.om = .5; let x = 0, n = 0;
      while (x < 2.8) {
        const f = x < brems ? fuss(z, 1.5) : 0;
        if (x >= brems) { z.om = max(0, z.om - 2.9 * dt); z.anlauf = false; }
        if (z.om > 0 || x < brems) schritt(z, dt, f || (x < brems ? .011 : 0), x >= brems ? z.om : null, (art, dx, v) => schlag(k, art, t + x + dx, v));
        if (n++ % 5 === 0) reihe.push(l.werte(z.om, z.th)); x += dt;
      }
      reihe.push([0, 0, 0]); l.kurven(t, 2.8, reihe); l.ende(t + 2.82);
      k.stoss({ t: t + brems, an: .03, dauer: .45, freq: 700, bis: 380, q: .8, art: 'rosa', pegel: .1, ziel: netz(k).unten });
      return 2.9;
    },

    aufbau(buehne, k) {
      buehne.innerHTML = `<p class="lage" aria-hidden="true"></p><p class="ansage" role="status"></p>${BILD}`;
      const $ = s => buehne.querySelector(s), alle = s => [...buehne.querySelectorAll(s)], svg = $('svg');
      const ruhig = matchMedia('(prefers-reduced-motion:reduce)'), schmal = matchMedia('(max-width:560px)');
      const E = { lage: $('.lage'), ansage: $('.ansage'), ruettel: $('.kopf'), unten: $('.dreh-unten'), oben: alle('.dreh-oben'), stange: alle('.stange'), klammer: $('.klammer'), platte: $('.trittplatte'), kante: $('.trittkante'), licht: $('.trittlicht'), buegel: $('.buegel'), bkopf: $('.buegel-kopf'),
        nadel: $('.nadel'), nstange: alle('.nadelstange'), halter: $('.nadelhalter'), hebel: alle('.hebel'), faden: $('.faden'), wickel: $('.wickel'), tuch: $('.tuch'), punkte: $('.punkte'), falten: [$('.falte1'), $('.falte2'), $('.falte3')], bug: $('.bug'), naht: $('.naht'), nschatten: $('.nahtschatten'), loecher: $('.loecher'), knoten: $('.knoten'), stoff: $('.stoffbahn'), tritt: $('.tritt'), hand: $('.handrad'), rad: $('.unten-rad'), spule: $('.spule') };
      const setz = (e, a, v) => e.setAttribute(a, v), alleD = (l, v) => l.forEach(e => setz(e, 'd', v));

      const ausschnitt = () => setz(svg, 'viewBox', schmal.matches ? '88 -8 580 608' : '0 0 740 600');
      schmal.addEventListener('change', ausschnitt); ausschnitt();

      /* ---- Zustand ---- */
      const z = neuesWerk();
      const M = { naht: [], X: 0, ziel: 0, Xl: 0, faden: 'heil', wirr: 0, vorw: 0, garn: 0, tau: 0, einf: 0, schwung: 0, tempo: 1.2 };
      const G = { fuss: null, rad: null, stoff: null, trittTaste: 0, radTaste: 0, stoffTaste: 0, stoffBis: -9 };
      let stopp = null, klangLauf = null, uhr = 0, verzug = .05, verlauf = [], demo = null, pause = null, letzte = {};
      /* Damit man gleich sieht, was geht: ein Stück Naht ist schon da. */
      { const S = vorschub(oben(RUHE)); for (let i = 38; i > 0; i--) M.naht.push({ s: S - i * STICHLAENGE + 1.6, q: 34 * sin(i * .38) * min(1, i / 7), tau: -1, garn: 0, an: i < 38 }); }

      /* ---- Zeichnen ---- */
      const punktRiemen = u => {
        let x = bruch(u) * RIEMEN; const a = ALPHA, p = (c, b) => [c.r * cos(b), c.y - c.r * sin(b)];
        if (x < TRUM) { const [z0, y0] = p(RAD, a), [z1, y1] = p(HAND, a), t = x / TRUM; return [misch(z0, z1, t), misch(y0, y1, t)]; } x -= TRUM;
        if (x < BOGEN_O) return p(HAND, a + x / HAND.r); x -= BOGEN_O;
        if (x < TRUM) { const [z0, y0] = p(HAND, PI - a), [z1, y1] = p(RAD, PI - a), t = x / TRUM; return [misch(z0, z1, t), misch(y0, y1, t)]; } x -= TRUM;
        return p(RAD, PI - a + x / RAD.r);
      };
      const eb = ([q, y]) => [156 + q * .46, y + q * .12];
      { const p = (r, b) => eb([r.r * cos(b), r.y - r.r * sin(b)]), [n0x, n0y] = p(RAD, ALPHA), [n1x, n1y] = p(HAND, ALPHA), [f0x, f0y] = p(RAD, PI - ALPHA), [f1x, f1y] = p(HAND, PI - ALPHA);
        const bei = (ax, ay, bx, by, y) => { const t = (y - ay) / (by - ay); return `${misch(ax, bx, t).toFixed(1)} ${y}`; };
        alleD(alle('.riemen-u'), `M${n0x} ${n0y}L${n1x} ${n1y}M${f0x} ${f0y}L${f1x} ${f1y}`);
        alleD(alle('.riemen-o'), `M${bei(n0x, n0y, n1x, n1y, 225)}L${n1x} ${n1y}M${bei(f0x, f0y, f1x, f1y, 213)}L${f1x} ${f1y}`); }

      const tuchX = (s, q, X, Xl) => { const t = s < KANTE ? 0 : (s - KANTE) / (ENDE - KANTE); return NADEL + misch(X, Xl, min(1, t * 1.6)) * (1 - .72 * t * t) + q * (1 - .1 * t) + 4 * t; };
      const STUFEN = [-16, 0, 25, KANTE, 80, 115, 155, 200, 250, ENDE];
      function zeichneTuch(X, Xl) {
        const P = (s, q) => `${tuchX(s, q, X, Xl).toFixed(1)} ${tuchY(s).toFixed(1)}`, band = (a, b, von = 0) => { const st = STUFEN.slice(von); return 'M' + st.map(s => P(s, a)).join('L') + 'L' + st.slice().reverse().map(s => P(s, typeof b === 'function' ? b(s) : b)).join('L') + 'z'; };
        setz(E.tuch, 'd', band(-94, 94)); setz(E.falten[0], 'd', band(74, 94)); setz(E.falten[1], 'd', band(-52, s => -52 + 15 * klemme((s - KANTE) / 120, 0, 1), 3)); setz(E.falten[2], 'd', band(-94, -90)); setz(E.bug, 'd', `M${P(KANTE, -92)}L${P(KANTE, 72)}`);
      }
      function zeichneNaht(S, tau, X, Xl) {
        const P = (s, q) => [tuchX(s, q, X, Xl), tuchY(s)], f = v => v.toFixed(1); let d = '';
        const r0 = floor(S / 27);
        for (let r = r0; S - r * 27 < ENDE; r--) { const s = S - r * 27; if (s < -14) continue; for (let i = -3; i <= 3; i++) { const q = i * 27 + (r & 1 ? 13.5 : 0); if (q > 90) continue; const [x, y] = P(s, q); d += `M${f(x)} ${f(y)}h.01`; } }
        for (let s = S - (r0 + 1) * 27; s > -14; s -= 27) { const r = round((S - s) / 27); for (let i = -3; i <= 3; i++) { const q = i * 27 + (r & 1 ? 13.5 : 0); if (q <= 90) { const [x, y] = P(s, q); d += `M${f(x)} ${f(y)}h.01`; } } }
        setz(E.punkte, 'd', d);
        const je = GARNE.map(() => ''); let loch = '', vor = null, kn = [];
        for (const n of M.naht) {
          if (n.tau > tau) break; const s = S - n.s; if (s > ENDE) { vor = n; continue; }
          const p = P(s, n.q); if (n.knoten) { kn.push([n, p]); continue; }
          if (n.loch) loch += `M${f(p[0])} ${f(p[1])}h.01`;
          else if (n.an && vor && !vor.loch) { const a = P(S - vor.s, vor.q); je[n.garn] += `M${f(misch(a[0], p[0], .17))} ${f(misch(a[1], p[1], .17))}L${f(misch(a[0], p[0], .83))} ${f(misch(a[1], p[1], .83))}`; }
          vor = n;
        }
        /* vom letzten Einstich zur Nadel */
        if (vor && !vor.loch && !vor.knoten && M.faden === 'heil') { const a = P(S - vor.s, vor.q); if (S - vor.s > 1) je[M.garn] += `M${f(misch(a[0], NADEL, .17))} ${f(misch(a[1], 216, .17))}L${f(misch(a[0], NADEL, .8))} ${f(misch(a[1], 216, .8))}`; }
        while (E.naht.childElementCount < GARNE.length) { const e = document.createElementNS(svg.namespaceURI, 'path'); setz(e, 'stroke', GARNE[E.naht.childElementCount][1]); E.naht.append(e); }
        je.forEach((v, i) => setz(E.naht.children[i], 'd', v)); setz(E.nschatten, 'd', je.join('')); setz(E.loecher, 'd', loch);
        kn = kn.slice(-3); while (E.knoten.childElementCount < 3) E.knoten.append(document.createElementNS(svg.namespaceURI, 'path'));
        [0, 1, 2].forEach(i => { const e = E.knoten.children[i], x = kn[i]; if (!x) return setz(e, 'd', ''); setz(e, 'd', x[0].knoten); setz(e, 'stroke', GARNE[x[0].garn][1]); setz(e, 'transform', `translate(${f(x[1][0])} ${f(x[1][1])}) scale(${x[0].gross} ${x[0].gross * (S - x[0].s < KANTE ? .6 : 1)})`); });
      }
      const hebelY = u => { const f = bruch(u - .13); return misch(92, 134, f < .62 ? weich(f / .62) : 1 - weich((f - .62) / .38)); };   // fällt langsam, reißt schnell hoch
      function zeichne() {
        const tau = M.tau - verzug; while (verlauf.length > 2 && verlauf[1].tau <= tau) verlauf.shift();
        const a = verlauf[0], b = verlauf[1] || a, m = a ? klemme((tau - a.tau) / ((b.tau - a.tau) || 1), 0, 1) : 0;
        const th = a ? misch(a.th, b.th, m) : z.th, rie = a ? misch(a.rie, b.rie, m) : z.riemen, X = a ? misch(a.X, b.X, m) : M.X, Xl = a ? misch(a.Xl, b.Xl, m) : M.Xl, v = a ? abs(b.om) : 0;
        const u = oben(th), f = x => x.toFixed(2);
        setz(E.unten, 'transform', `rotate(${f(-360 * bruch(th))})`); E.oben.forEach(e => setz(e, 'transform', `rotate(${f(-360 * bruch(u))})`));
        const [kx, ky] = eb(punktRiemen(rie)), [kx2, ky2] = eb(punktRiemen(rie + .012)); setz(E.klammer, 'd', ky < 212 ? `M${f(kx)} ${f(ky)}L${f(kx2)} ${f(ky2)}` : '');
        /* Kurbel, Pleuel, Tritt */
        const h = hoehe(th), nah = TRITT.y + TRITT.halb - TRITT.hub * h, fern = 2 * TRITT.y - nah, bz = -TRITT.hub * sin(TAU * th);
        alleD(E.stange, `M${f(162 + bz * .46)} ${f(RAD.y - TRITT.hub * h + bz * .12)}L172 ${f(nah)}`);
        setz(E.platte, 'transform', `translate(${TRITT.x} ${TRITT.y}) scale(1 ${f((nah - TRITT.y) / TRITT.halb)})`);
        setz(E.kante, 'd', `M${TRITT.x - 94} ${f(nah - 1)}h188v7h-188z`); setz(E.licht, 'd', `M${TRITT.x - 93} ${f(nah - 1)}L${TRITT.x - 82} ${f(fern + 1)}H${TRITT.x + 81}`);
        setz(E.buegel, 'd', `M172 ${f(nah)}H${TRITT.x - 90}`); setz(E.bkopf, 'cy', f(nah));
        /* Nadel, Fadenhebel, Faden */
        const hub = 15 * (1 - cos(TAU * u)), spitze = 200 + hub, hy = hebelY(u);
        alleD(E.nstange, `M${NADEL} 150V${f(168 + hub)}`); setz(E.nadel, 'd', `M${NADEL} ${f(176 + hub)}V${f(min(217, spitze))}`); setz(E.halter, 'd', `M${NADEL - 6} ${f(164 + hub)}h12v10h-3v3h-6v-3h-3z`);
        alleD(E.hebel, `M546 ${f(misch(hy, 116, .6))}L566 ${f(hy)}`);
        const g = GARNE[M.garn], start = `M311 40L500 48L551 139L558 ${f(146)}L566 ${f(hy)}`; let fd;
        if (M.faden === 'gerissen') { const w = ruhig.matches ? 0 : 5 * sin(M.tau * 7) * min(1, v + .15); fd = `${start}Q${f(578 + w)} ${f(hy + 22)} ${f(572 + w)} ${f(hy + 40)}T${f(580 + w * 1.6)} ${f(hy + 62)}`; }
        else fd = `${start}L551 157L${NADEL + 4} ${f(170 + hub)}L${NADEL} ${f(min(216, spitze - 4))}`;
        setz(E.faden, 'd', fd); setz(E.faden, 'stroke', g[1]); setz(E.faden, 'stroke-dasharray', M.faden === 'neu' ? `${f(klemme((M.tau - M.einf) / .8, 0, 1))} 1` : 'none');
        const S = vorschub(u, ruhig.matches); setz(E.wickel, 'transform', `translate(0 ${f(-3 * bruch(S / 21))})`);
        zeichneTuch(X, Xl); zeichneNaht(S, tau, X, Xl);
        if (!ruhig.matches) { const r = .45 * pow(min(1.6, v / 1.25), 1.5); setz(E.ruettel, 'transform', r > .02 ? `translate(${f((random() - .5) * r)} ${f(-abs(sin(TAU * u)) * r)})` : ''); }
      }
      function garnfarbe() { const g = GARNE[M.garn]; alle('.g1').forEach(e => setz(e, 'fill', g[1])); alle('.g2').forEach(e => setz(e, 'fill', g[2])); setz(E.wickel, 'stroke', g[2]);
        setz(E.spule, 'aria-label', M.faden === 'gerissen' ? 'Garnrolle. Faden neu einfädeln.' : `Garnrolle, Garn ${g[0]}. Wechselt die Farbe.`); E.spule.classList.toggle('ruft', M.faden === 'gerissen'); }
      function sage(text, laut = true) { if (letzte.text === text) return; letzte.text = text; E.lage.textContent = text; if (laut) E.ansage.textContent = text; }
      function lagebericht() {
        if (M.faden === 'gerissen') return sage('Der Faden ist gerissen. Tipp auf die Garnrolle.');
        if (M.faden === 'neu') return sage('Der Faden läuft durch.', false);
        if (z.om < -.03) return sage('Das Rad läuft rückwärts!');
        if (z.om > .02 && z.om <= .3) return sage('Langsam, Stich für Stich.', false);
        if (z.om > .3) { if (M.tau - (letzte.tau ?? -9) > .5) { letzte.tau = M.tau; const n = round(z.om * 60 / 2) * 2; sage(`${n} Tritte und ${n * 4} Stiche in der Minute`, false); } return; }
        letzte.tau = -9; if (!z.om) sage(M.gelaufen ? 'Die Maschine steht.' : 'Drück den Fußtritt hinunter.', false);
      }

      /* ---- Ablauf ---- */
      const klangBereit = () => k.ctx.state === 'running';
      function melde(art, dx, v, r, u) {
        const t = uhr + dx;
        if (art === 'einstich') einstich(u, r, t);
        if (art === 'fadenhebel' && M.faden !== 'heil') { if (klangBereit()) schlag(k, art, t, v, .4); return; }
        if (klangBereit()) schlag(k, art, t, v);
      }
      function einstich(u, r, t) {
        const s = vorschub(u, ruhig.matches), q = -M.X;
        if (M.faden !== 'heil') { M.naht.push({ s, q, tau: M.tau, loch: true, garn: M.garn }); return; }
        if (r > 0) { const vor = M.naht[M.naht.length - 1]; M.naht.push({ s, q, tau: M.tau, garn: M.garn, an: !!vor && !vor.loch && !M.neuerFaden }); M.neuerFaden = false; if (++M.vorw > 2) M.wirr = 0; }
        else {
          /* Rückwärts: Die Schlingen werden nicht mehr festgezogen, unter der Nadel wächst ein Nest, dann reißt es. */
          M.vorw = 0; M.wirr++; const nest = M.nest && M.wirr > 1 ? M.nest : (M.nest = { s, q, tau: M.tau, garn: M.garn, knoten: KNOTEN[floor(random() * 3)], gross: .4 });
          if (M.wirr === 1) M.naht.push(nest); nest.s = s; nest.gross = min(1.25, .4 + .28 * M.wirr);
          if (klangBereit()) spiele(k, 'knirsch', t, .3 + .1 * M.wirr);
          if (M.wirr >= 3) { M.faden = 'gerissen'; M.neuerFaden = true; nest.gross = 1.3; z.om *= .45; if (klangBereit()) reissen(k, t + .02); garnfarbe(); }
        }
      }
      /* Was Fuß und Hand gerade tun: [Kraft auf die vordere Trittkante, erzwungene Drehzahl, Schub im Takt des Fingers] */
      function eingabe(d) {
        if (M.faden === 'neu') return [0, 0];
        if (demo) { const x = demo.t += d; if (x < .75) return [0, .62 * weich(x / .5)]; M.ziel = x < 2.4 || x > 8.4 ? M.ziel * (1 - min(1, d * 2)) : 50 * sin((x - 2.4) * 1.9) * min(1, (x - 2.4)); if (x > 7.2 && bruch(z.th) > .08 && bruch(z.th) < .22) demo.frei = true; /* von hier läuft das Rad ohne Ehrenrunde aus */ if (!demo.frei) return [fuss(z, x < 2 ? 1 : 1 + min(.6, (x - 2) * .2)), null]; return [0, null]; }
        if (G.rad) { const g = G.rad, alt = performance.now() - g.zeit > 70; if (alt) g.om *= exp(-d * 25); return [0, g.om]; }
        if (G.radTaste) return [0, .3 * G.radTaste];
        if (G.trittTaste) return [fuss(z, 1.3 * G.trittTaste), null];
        if (G.fuss) {
          const g = G.fuss, alter = (performance.now() - g.seit) / 1000, s = sin(TAU * z.th);
          if (g.zug) { const [f, schub, daneben] = zugkraft(z, g.zug, max(d, .001)); if (daneben) knarzen(); return [f, null, schub]; }
          if (alter > .42) return [fuss(z, (1.1 + .4 * min(1, (alter - .42) / 4)) * (sign(z.om) || g.seite)), null];
          const f = tippkraft(z, g.seite, alter); if (f * s * z.om < -.3) knarzen(); return [f, null];
        }
        if ((G.stoff || M.tau < G.stoffBis) && z.om > .2) return [fuss(z, M.tempo), null];
        return [0, null];
      }
      function knarzen() { if (M.tau - (M.knarz ?? -9) < .3 || !klangBereit()) return; M.knarz = M.tau; spiele(k, 'knarz', k.jetzt + .01, .34, 1, true); }

      function bild(_, d) {
        d = min(d, .05); const jetzt = klangBereit() ? k.jetzt : 0, soll = jetzt + .045;
        if (abs(uhr - soll) > .07) uhr = soll; else uhr += (soll - uhr) * .08;
        const [kraft, hand, schub] = eingabe(d), n = max(1, Math.ceil(d / .004)), dt = d / n;
        for (let i = 0; i < n && d > 0; i++) { M.tau += dt; schritt(z, dt, kraft, hand, melde, schub); uhr += dt; }
        if (z.om) M.gelaufen = true;
        if (M.faden === 'neu' && M.tau - M.einf > .85) { M.faden = 'heil'; M.wirr = 0; M.neuerFaden = true; garnfarbe(); }
        /* Der Stoff gibt nur nach, solange die Nadel nicht in ihm steckt. */
        if (G.stoffTaste) M.ziel = klemme(M.ziel + G.stoffTaste * 105 * d, -HUB, HUB);
        const steckt = bruch(oben(z.th)) > .28 && bruch(oben(z.th)) < .72, vor = M.X; M.X += (M.ziel - M.X) * min(1, d * (steckt && z.om ? 5 : 26)); M.Xl += (M.X - M.Xl) * min(1, d * (ruhig.matches ? 60 : 9));
        const ruck = abs(M.X - vor) / max(d, .001) / 260; if (ruck > .15 && klangBereit() && M.tau - (M.rasch ?? -9) > .07) { M.rasch = M.tau; rascheln(k, ruck); }
        setz(E.stoff, 'aria-valuenow', round(M.ziel));
        /* Bild zum Ton: so weit zurück, wie der Lautsprecher hinterherhinkt; unter dem Finger höchstens 60 ms. */
        const hinkt = klangBereit() ? max(0, uhr - k.hoerzeit) : 0, zielVerzug = min(hinkt, G.fuss || G.rad || G.stoff ? .06 : .3); verzug += klemme(zielVerzug - verzug, -.5 * d, .5 * d);
        verlauf.push({ tau: M.tau, th: z.th, rie: z.riemen, X: M.X, Xl: M.Xl, om: z.om });
        const S = vorschub(oben(z.th)); while (M.naht.length > 2 && S - M.naht[1].s > ENDE + 20) M.naht.shift();
        if (klangBereit()) { if (z.om && !klangLauf) klangLauf = lauf(k); klangLauf?.stelle(abs(z.om), z.th); if (!z.om && klangLauf) { klangLauf.ende(); klangLauf = null; } }
        zeichne(); lagebericht();
        const lebt = z.om || demo || G.fuss || G.rad || G.stoff || G.trittTaste || G.radTaste || G.stoffTaste || M.faden === 'neu' || abs(M.ziel - M.X) > .1 || abs(M.X - M.Xl) > .1;
        if (!lebt) { M.nach = (M.nach || 0) + d; if (M.nach > .4) { M.nach = 0; stopp = null; return false; } } else M.nach = 0;
      }
      /* Greift jemand in die laufende Vorführung, läuft das Rad unter seinem Finger weiter. */
      function schwungBehalten() { if (pause && performance.now() - pause.zeit < 250) z.om = pause.om; pause = null; }
      function los() {
        schwungBehalten(); if (stopp) return; verlauf = [{ tau: M.tau, th: z.th, rie: z.riemen, X: M.X, Xl: M.Xl, om: z.om }]; stopp = k.bild(bild);
      }

      /* ---- Hände und Füße ---- */
      const punkt = e => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
      function greifen(el, name, an, zieht, ab) {
        el.addEventListener('pointerdown', e => {
          if (e.button || G[name]) return; e.preventDefault(); schwungBehalten(); el.focus?.({ preventScroll: true, focusVisible: false }); const p = punkt(e);
          G[name] = { id: e.pointerId, ...an(p) }; try { el.setPointerCapture(e.pointerId); } catch {} el.classList.add('greift'); los();
        });
        el.addEventListener('pointermove', e => { const g = G[name]; if (g && g.id === e.pointerId) zieht(g, punkt(e)); });
        const ende = e => { const g = G[name]; if (!g || g.id !== e.pointerId) return; G[name] = null; el.classList.remove('greift'); ab?.(g); };
        for (const art of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(art, ende);
      }
      greifen(E.tritt, 'fuss', p => ({ seite: p.y < 519 ? -1 : 1, y: p.y, y0: p.y, seit: performance.now(), zug: null }), (g, p) => {
        if (!g.zug && abs(p.y - g.y0) < 5) return; if (!g.zug) { g.zug = zug(hoehe(z.th)); g.y = g.y0; }
        g.zug.soll = klemme(g.zug.soll - g.seite * (p.y - g.y) / 21, -1, 1); g.y = p.y;
      });
      /* Räder: Winkel um die Achse in der Radebene */
      const drehgriff = (el, rad, ueber) => { const w = p => { const x = (p.x - rad.x) / .46; return atan2(p.y - rad.y - .12 * x, x) / TAU; };
        greifen(el, 'rad', p => ({ w: w(p), zeit: performance.now(), om: 0 }), (g, p) => { const n = w(p), jetzt = performance.now(), dt = max(4, jetzt - g.zeit) / 1000; let dw = n - g.w; dw -= round(dw); g.w = n; g.zeit = jetzt; const v = klemme(-dw / dt / ueber, -2.2, 2.2); g.om += (v - g.om) * min(1, dt * 28); }, g => { if (performance.now() - g.zeit < 90) z.om = g.om; }); };
      drehgriff(E.hand, HAND, UEBER); drehgriff(E.rad, RAD, 1);
      greifen(E.stoff, 'stoff', p => { M.tempo = klemme(z.om, .7, 1.7); return { x: p.x - M.ziel }; }, (g, p) => { M.ziel = klemme(p.x - g.x, -HUB, HUB); });

      function einfaedeln() { M.faden = 'neu'; M.einf = M.tau; los(); faedeln(k, k.jetzt + .02); garnfarbe(); }
      const spule = () => { if (M.faden === 'gerissen') return einfaedeln(); if (M.faden !== 'heil') return; M.garn = (M.garn + 1) % GARNE.length; garnfarbe(); spiele(k, 'rolle', k.jetzt + .01, .34); los(); };
      E.spule.addEventListener('click', spule);

      const tasten = (el, plan, ab) => {
        el.addEventListener('keydown', e => { const f = plan[e.key]; if (!f) return; e.preventDefault(); if (!e.repeat) { schwungBehalten(); f(); los(); } });
        const los_ = () => ab(); el.addEventListener('keyup', e => { if (plan[e.key]) { e.preventDefault(); los_(); } }); el.addEventListener('blur', los_);
      };
      const treten = r => () => { G.trittTaste = r; }, drehe = r => () => { G.radTaste = r; }, fuehre = r => () => { if (!G.stoffTaste && M.tau >= G.stoffBis) M.tempo = klemme(z.om, .7, 1.7); G.stoffTaste = r; };
      tasten(E.tritt, { ' ': treten(1), Enter: treten(1), ArrowUp: treten(1), ArrowDown: treten(-1) }, () => { G.trittTaste = 0; });
      tasten(E.hand, { ArrowUp: drehe(1), ArrowRight: drehe(1), ' ': drehe(1), Enter: drehe(1), ArrowDown: drehe(-1), ArrowLeft: drehe(-1) }, () => { G.radTaste = 0; });
      tasten(E.stoff, { ArrowLeft: fuehre(-1), ArrowRight: fuehre(1), Home: () => { M.ziel = -HUB; }, End: () => { M.ziel = HUB; } }, () => { if (G.stoffTaste) G.stoffBis = M.tau + 1.4; G.stoffTaste = 0; });
      tasten(E.spule, { ' ': spule, Enter: spule }, () => {});

      garnfarbe(); zeichne(); lagebericht();

      return {
        async vorfuehren() {
          if (M.faden !== 'heil') { einfaedeln(); await k.warte(1.1); }
          demo = { t: 0 }; los();
          while (demo.t < 8.4 || z.om) { await k.warte(.1); if (!demo) return; }
          demo = null; M.ziel = 0;
        },
        ruhe({ eingriff } = {}) {
          const om = z.om; demo = null; stopp = null; klangLauf = null; z.om = 0; z.anlauf = false;
          Object.assign(G, { trittTaste: 0, radTaste: 0, stoffTaste: 0, stoffBis: -9 });
          if (M.faden === 'neu') { M.faden = 'heil'; M.neuerFaden = true; }
          if (eingriff) pause = { om, zeit: performance.now() };
          else { for (const n of ['fuss', 'rad', 'stoff']) G[n] = null; alle('.greift').forEach(e => e.classList.remove('greift')); z.th = floor(z.th - RUHE + .5) + RUHE; M.ziel = M.X = M.Xl = 0; }
          verlauf = []; verzug = 0; garnfarbe(); zeichne(); lagebericht();
        }
      };
    }
  });
})();
