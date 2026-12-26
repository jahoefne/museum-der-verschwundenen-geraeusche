/* Mechanischer Webstuhl: acht Schäfte, fliegender Schützen, Riemenantrieb.
   Eine einzige Größe treibt alles: phi, die Umdrehungen der Kurbelwelle. Bild, Gewebe und Klang lesen sie nur ab. */
(() => {
  'use strict';
  const { sin, cos, asin, atan2, exp, PI, min, max, abs, sqrt, floor, round, random, sign } = Math, TAU = PI * 2;
  const klemme = (x, a, b) => max(a, min(b, x)), rest = (a, b) => ((a % b) + b) % b, streu = (a, s) => a * (1 + (random() * 2 - 1) * s);
  const weich = p => { p = klemme(p, 0, 1); return p * p * (3 - 2 * p); };

  /* ---------- Takt eines Schusses, in Umdrehungen ab dem Anschlag der Lade.
     Nach dem Zeitkreis bei Roberts, Tappet and Dobby Looms: Schlag gut ein Viertel nach dem Anschlag,
     der Schützen braucht rund 100 Grad, die Schäfte wechseln eine halbe Umdrehung lang. ---------- */
  const SCHLAG = .278, FANG = .555, WECHSEL = .64, W0 = 135 / 60;
  const PLAN = [[0, 'anschlag'], [.055, 'regler'], [.13, 'schaft', 3], [.245, 'nocke'], [SCHLAG, 'schlag'], [SCHLAG + .012, 'flug'], [.33, 'reib'], [.385, 'reib'], [.44, 'reib'], [.5, 'reib'], [FANG, 'fang'], [WECHSEL, 'schaft', 1], [.78, 'karte'], [.89, 'schaft', 2]];

  /* ---------- Klang: Jeder Stoß wird einmal in vier Fassungen gerechnet und dann nur noch abgespielt ---------- */
  function form(sr, dauer, moden, rausch, leicht = .025) {
    const n = floor(sr * dauer), d = new Float32Array(n);
    for (const [f0, p0, ab, t0 = 0] of moden) {
      const f = TAU * streu(f0, leicht) / sr, p = streu(p0, .15), a = floor(t0 * sr), z = exp(-1 / (ab * sr)); let e = p;
      for (let i = a; i < n; i++) { d[i] += e * sin(f * (i - a)) * min(1, (i - a) / 12); e *= z; if (e < 1e-5) break; }
    }
    for (const [f0, q, p0, ab, t0 = 0, an = .0006] of rausch) {
      const w = TAU * streu(f0, leicht * 2) / sr, al = sin(w) / (2 * q), a0 = 1 + al, b0 = al / a0, a1 = -2 * cos(w) / a0, a2 = (1 - al) / a0, a = floor(t0 * sr), p = streu(p0, .12) * sqrt(q) * 2.2;
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let i = a; i < n; i++) { const t = (i - a) / sr, x = random() * 2 - 1, y = b0 * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; const e = (t < an ? t / an : exp(-(t - an) / ab)); if (t > an && e < 1e-4) break; d[i] += p * y * e; }
    }
    /* Weiche Sättigung wie bei einem überfahrenen Ohr, dazu etwas weniger Höhen oberhalb von 8 kHz */
    const gl = 1 - exp(-TAU * 8000 / sr); let y = 0; for (let i = 0; i < n; i++) { y += gl * (d[i] - y); d[i] = Math.tanh(y * 1.25) / 1.25; }
    const aus = floor(sr * .012); for (let i = 0; i < aus; i++) d[n - 1 - i] *= i / aus;
    return d;
  }
  /* Der Schützen rollt über die unteren Kettfäden: Rauschen, das im Takt der Fäden knistert. */
  function flugform(sr) {
    const n = floor(sr * .3), d = new Float32Array(n); let a = 0, b = 0, faden = 0;
    for (let i = 0; i < n; i++) { const x = i / n, w = random() * 2 - 1; a += .16 * (w - a); b += .035 * (a - b); if (random() < 260 / sr) faden = .7 + random() * .6; faden *= 1 - 70 / sr; d[i] = ((a - b) * (.55 + faden) * 1.6) * sin(PI * Math.pow(x, .7)) * (1 - .3 * x); }
    return d;
  }
  const REZEPTE = {
    /* Schlagstock und lederner Treiber treffen den Schützen: der lauteste Moment */
    schlag: s => form(s, .3, [[92, .16, .03], [214, .34, .03], [463, .5, .024], [905, .5, .016], [1480, .42, .011], [2350, .28, .007]], [[1500, .7, 1.9, .012], [3000, .8, 1.5, .008], [700, .8, .8, .016], [380, .8, .3, .035, .004]]),
    /* Schützenkasten: erst bremst die Klappe, dann prallt er auf den Treiber */
    fang: s => form(s, .3, [[118, .16, .035, .021], [186, .24, .03], [402, .38, .024, .021], [770, .4, .017], [1390, .3, .01, .021], [1950, .2, .008]], [[1050, .7, 1, .013], [2300, .8, .95, .008], [900, .7, 1, .016, .021], [2600, .9, .85, .007, .021], [500, 1, .22, .02, .052]]),
    /* Die Lade ist ein schwerer Balken: Stoß in Gestell und Boden, dazu schwirrt das Blatt */
    anschlag: s => form(s, .42, [[56, .26, .06], [88, .3, .05], [143, .36, .042], [262, .34, .03], [610, .24, .022], [1130, .12, .02]], [[240, .6, .6, .03], [900, .6, 1, .022], [2500, .7, 1, .024, .002], [3400, 1.4, .4, .04, .003]]),
    schaft: s => form(s, .14, [[540, .2, .012], [1180, .16, .01], [1870, .1, .007]], [[900, .7, .34, .012], [1900, .8, .44, .008], [2400, 1, .34, .01, .016 + random() * .01], [1300, .9, .3, .008, .031 + random() * .012]], .08),
    nocke: s => form(s, .16, [[330, .35, .02], [830, .26, .02], [1420, .16, .014]], [[1200, .8, .5, .008], [420, .8, .4, .018]], .05),
    klinke: s => form(s, .09, [[1240, .2, .012], [2210, .16, .008]], [[2300, 1, .5, .004], [1200, 1, .25, .006, .009]], .06),
    reib: s => form(s, .08, [[260, .1, .012]], [[620, .7, .4, .016, 0, .006], [1500, .8, .2, .01, .004, .004]], .1),
    hebel: s => form(s, .4, [[196, .5, .05], [428, .42, .06], [905, .3, .05], [1610, .2, .035], [2480, .1, .025]], [[1400, .7, .8, .009], [500, .8, .5, .02], [2600, .9, .3, .006, .045]], .05),
    holz: s => form(s, .16, [[310, .5, .02], [690, .4, .016], [1240, .24, .01]], [[1600, .8, .4, .005], [800, .8, .3, .01, .03]], .08),
    stift: s => form(s, .07, [[980, .3, .009], [1720, .2, .006]], [[2100, 1, .4, .003]], .12),
    riemen: s => form(s, .2, [[74, .4, .04]], [[260, .7, .5, .03, 0, .008], [900, .7, .22, .02, 0, .006]], .06),
    schleif: s => form(s, .4, [], [[720, 3, .5, .12, 0, .05], [1180, 3, .3, .1, .02, .06]], .06),
    reiss: s => form(s, .25, [[1650, .3, .05], [2470, .16, .035]], [[2600, .9, .9, .004], [1200, 1, .3, .012, .004]], .04),
    knoten: s => form(s, .22, [[420, .1, .02]], [[1700, 1, .3, .02, 0, .01], [1300, 1, .35, .025, .09, .01]], .1),
    flug: flugform
  };
  /* Gerechnet wird immer mit 48 kHz, abgespielt mit jeder Rate des Ausgangs. */
  const SR = 48000, vorrat = {}, puffer = new WeakMap();
  const fassungen = name => vorrat[name] ||= Array.from({ length: name === 'anschlag' || name === 'flug' ? 3 : 4 }, () => REZEPTE[name](SR));
  function laden(ctx, name) { const p = puffer.get(ctx) || puffer.set(ctx, {}).get(ctx); return p[name] ||= fassungen(name).map(d => { const b = ctx.createBuffer(1, d.length, SR); b.copyToChannel(d, 0); return b; }); }
  /* Vorrechnen, sobald der Raum in Sicht kommt, damit der erste Handgriff nicht wartet */
  function vorrechnen() { const name = Object.keys(REZEPTE).find(x => !vorrat[x]); if (name) { fassungen(name); setTimeout(vorrechnen, 20); } }
  function spiel(k, name, t, pegel = 1, pan = 0, tempo = 1, bis = null, dauer = 0) {
    const c = k.ctx, l = laden(c, name), q = k.merke(c.createBufferSource()), g = c.createGain(), p = c.createStereoPanner();
    q.buffer = l[floor(random() * l.length)]; q.playbackRate.value = streu(tempo, .018); g.gain.value = streu(pegel, .09);
    p.pan.setValueAtTime(pan, t); if (bis !== null) p.pan.linearRampToValueAtTime(bis, t + dauer);
    q.connect(g).connect(p); p.connect(k.aus); p.connect(k.hall('halle', .16)); q.start(max(t, 0)); return q;
  }
  /* Ein Ereignis im Takt. seite: -1, wenn der Schützen von links kommt. zahl: wie viele Schäfte wechseln. */
  function ereignis(k, art, t, w, seite, zahl = 4, teil = 1) {
    const kraft = Math.pow(klemme(w / W0, .03, 1.15), .85), hell = .9 + .1 * min(1, w / W0), eigen = seite < 0 ? 1 : 1.055;   // links und rechts sind nie gleich
    t += (random() - .5) * .003 + (seite < 0 ? .002 : 0);
    if (art === 'anschlag') spiel(k, 'anschlag', t, .86 * kraft, .04, hell);
    else if (art === 'schlag') spiel(k, 'schlag', t, 1.08 * kraft, seite * .62, hell * eigen);
    else if (art === 'fang') spiel(k, 'fang', t, .9 * kraft, -seite * .62, hell / eigen);
    else if (art === 'nocke') spiel(k, 'nocke', t, .2 * kraft, seite * .45, hell);
    else if (art === 'flug') { if (w > .9) { const d = (FANG - SCHLAG) / w; spiel(k, 'flug', t, .15 * kraft, seite * .6, .3 / d, -seite * .6, d); } }
    else if (art === 'reib') { if (w <= .9) spiel(k, 'reib', t, .3 * sqrt(kraft), 0, .9 + random() * .25); }
    else if (art === 'karte') { spiel(k, 'klinke', t, .28 * kraft, -.5, .9); spiel(k, 'holz', t + .012 / max(.4, w), .07 * kraft, -.5, 1.2); }
    else if (art === 'regler') spiel(k, 'klinke', t, .14 * kraft, -.35, 1.3);
    else if (art === 'schaft') for (let i = 0, m = teil === 2 ? 1 : 1 + round(zahl / 3); i < m && zahl; i++) spiel(k, 'schaft', t + i * (.011 + random() * .012), (.1 + .034 * zahl) * kraft * (teil === 2 ? .5 : 1), (random() - .5) * .7, .85 + random() * .35);
  }

  /* Die übrigen Stühle im Saal: vorab gerechnete Schleifen, jeder Stuhl mit eigenem Takt, Platz und Abstand. */
  const SAAL = [1, 3, 8, 32], GRUPPEN = [[2, 3.2, 5], [5, 5, 10], [24, 8, 26]], schleifen = new Map();
  function schleife(nr) {
    if (schleifen.has(nr)) return schleifen.get(nr);
    const sr = SR, [zahl, nah, fern] = GRUPPEN[nr], n = sr * 6, L = new Float32Array(n), R = new Float32Array(n), spur = new Float32Array(n);
    for (let s = 0; s < zahl; s++) {
      spur.fill(0); const picks = 2 * round((5.6 + random() * 1.9)), schritt = n / picks, ab = random() * n, ab2 = random() * .06;
      const lege = (name, phase, p) => { const l = fassungen(name), d = l[floor(random() * l.length)]; let o = floor(rest(ab + phase * schritt + random() * 90, n)); for (let i = 0; i < d.length; i++) { spur[o] += p * d[i]; if (++o >= n) o = 0; } };
      for (let i = 0; i < picks; i++) { lege('anschlag', i, .62); lege('schlag', i + SCHLAG + ab2, streu(.7, .1)); lege('fang', i + FANG + ab2, streu(.6, .1)); lege('schaft', i + WECHSEL, .22); }
      const weit = nah + random() * (fern - nah), g = 1.7 / weit, a = 1 - exp(-TAU * klemme(52000 / weit, 2400, 12000) / sr), pan = random() * 1.8 - .9, gl = g * cos((pan + 1) * PI / 4), gr = g * sin((pan + 1) * PI / 4), v = floor(random() * .0006 * sr); let y = 0;
      for (let i = 0; i < n; i++) { y += a * (spur[i] - y); L[i] += gl * y; R[(i + v) % n] += gr * y; }
    }
    const o = [L, R]; schleifen.set(nr, o); return o;
  }

  /* ---------- Bewegung auf der Audio-Uhr: Stücke mit Anlauf oder Bremse ---------- */
  function werk() {
    let s = [{ t: 0, p: 0, w: 0, z: 0, tau: 1 }];
    const an = t => { let i = s.length - 1; while (i && s[i].t > t) i--; return s[i]; };
    const phi = t => { const a = an(t), d = max(0, t - a.t); if (a.ende) return d >= a.ende ? a.ziel : a.p + a.w * d - .5 * a.w / a.ende * d * d; return a.p + a.z * d + (a.w - a.z) * a.tau * (1 - exp(-d / a.tau)); };
    const om = t => { const a = an(t), d = max(0, t - a.t); return a.ende ? max(0, a.w * (1 - d / a.ende)) : a.z + (a.w - a.z) * exp(-d / a.tau); };
    const setze = (t, neu) => { const p = phi(t), w = om(t); s = s.filter(a => a.t < t).slice(-6); s.push({ t, p, w, ...neu }); if (s.length === 1) s.unshift({ t: 0, p, w: 0, z: 0, tau: 1 }); };
    return { phi, om, ab(p, t = 0) { s = [{ t, p, w: 0, z: 0, tau: 1 }]; }, tempo(t, z, tau) { setze(t, { z, tau }); },
      halt(t) { const p = phi(t), w = max(.05, om(t)); let ziel = floor(p + .16 * w / W0 + .4) + .6; if (ziel < p + .12) ziel++; setze(t, { ende: 2 * (ziel - p) / w, ziel }); return t + 2 * (ziel - p) / w; },
      /* Wann erreicht die Welle p? Zwischen a und b halbieren. */
      wann(p, a, b) { for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (phi(m) < p) a = m; else b = m; } return b; } };
  }

  /* ---------- Bindungen: Bit j gesetzt = Schaft j oben ---------- */
  const reihe = f => i => { let b = 0; for (let j = 0; j < 8; j++) if (f(j, rest(i, 8))) b |= 1 << j; return b; };
  const karte = f => Array.from({ length: 8 }, (_, i) => reihe(f)(i));
  const KARTEN = {
    leinwand: { name: 'Leinwand', satz: 'Leinwand: Bei jedem Schuss geht jeder zweite Kettfaden hoch.', bits: karte((j, i) => (i + j) % 2 === 0) },
    koeper: { name: 'Köper', satz: 'Köper: Jeder Schuss rückt einen Faden weiter. So entsteht der schräge Grat.', bits: karte((j, i) => rest(j - i, 4) < 2) },
    fischgrat: { name: 'Fischgrat', satz: 'Fischgrat: Der schräge Grat kehrt alle vier Fäden um.', bits: karte((j, i) => rest(j < 4 ? j - i : 9 - j - i, 4) < 2) },
    eigen: { name: 'Eigene', satz: 'Jeder Stift hebt einen Schaft. Steck dir ein Muster.', bits: karte((j, i) => { const d = abs(j - 3.5) + abs(i - 3.5); return d % 4 === 1 || d % 4 === 2; }) }
  };
  /* Schussgarne: Name, Grundton, Licht, Schatten */
  const GARN = [['Blau', '#2f529f', '#5b7cc4', '#1d3570'], ['Rot', '#b0203c', '#d6566a', '#7a1229'], ['Gelb', '#e3a92a', '#f6cd68', '#a87712'], ['Grün', '#2c7a58', '#58a582', '#1a5239'], ['Weiß', '#eee6d3', '#fffdf5', '#b9ad92']];
  const KETTE = ['#f2e9d5', '#fffaf0', '#cbbc9b'], VOLL = 72;

  /* ---------- Maße in Zeicheneinheiten ---------- */
  const B = 740, H = 560, P = 7, N = 48, XL = 162, XR = XL + N * P, YF = 268, YA = 208, YB = 390, HUB = 20;
  const oben = j => 110 - 4 * j, auge = j => 168 - 4 * j, unten = j => 236 - 4 * j;
  const IRON = ['#2c4a46', '#4d736c', '#1c3230', '#122321'], STAHL = ['#aeb8ba', '#e4eaea', '#76838a'], HOLZ = ['#cf9a55', '#ecc68a', '#a97236', '#74491f'];

  /* Ein Stück Stoff, Faden für Faden. bits: gehobene Schäfte, f: Garn (null = Schuss fehlt), risse: gerissene Kettfäden */
  function maleReihe(g, y, bits, vor, f, p, n, risse) {
    const F = f === null ? null : GARN[f]; g.fillStyle = F ? F[3] : '#2a1a14'; g.fillRect(0, y, n * p, p);
    const auf = j => (bits >> (j & 7) & 1) && !risse?.has(j);
    if (F) for (let j = 0; j < n; j++) if (!auf(j)) {
      let e = j; while (e + 1 < n && !auf(e + 1)) e++;
      const x = j * p, w = (e - j + 1) * p; g.fillStyle = F[1]; g.fillRect(x - p * .08, y + p * .07, w + p * .16, p * .84); g.fillStyle = F[2]; g.fillRect(x + p * .16, y + p * .1, w - p * .32, p * .2); g.fillStyle = F[3]; g.fillRect(x, y + p * .74, w, p * .17); j = e;
    }
    if (F && risse) for (const j of risse) { g.fillStyle = 'rgba(28,14,8,.62)'; g.fillRect(j * p + p * .3, y, p * .42, p); }   // Gasse, wo der Kettfaden fehlt
    for (let j = 0; j < n; j++) if (!risse?.has(j) && (auf(j) || !F)) {
      const x = j * p; g.fillStyle = KETTE[0]; g.fillRect(x + p * .1, y, p * .8, p); g.fillStyle = KETTE[1]; g.fillRect(x + p * .14, y, p * .2, p); g.fillStyle = KETTE[2]; g.fillRect(x + p * .7, y, p * .2, p);
      if (F && vor !== null && !(vor >> (j & 7) & 1)) { g.fillStyle = 'rgba(40,22,12,.3)'; g.fillRect(x + p * .1, y + p * .84, p * .8, p * .16); }
    } else if (F && vor !== null && (vor >> (j & 7) & 1) && !risse?.has(j)) { g.fillStyle = 'rgba(40,22,12,.28)'; g.fillRect(j * p + p * .1, y + p, p * .8, p * .14); }
  }

  /* ---------- Zeichnung ---------- */
  const r = (x, y, w, h, f, rx = 0, mehr = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"${rx ? ` rx="${rx}"` : ''}${mehr}/>`;
  const p = (d, f, mehr = '') => `<path d="${d}" fill="${f}"${mehr}/>`;
  const l = (d, f, b, mehr = '') => `<path d="${d}" fill="none" stroke="${f}" stroke-width="${b}"${mehr}/>`;
  const niete = (x, y, R = 3.4) => `<circle cx="${x}" cy="${y}" r="${R}" fill="${IRON[2]}"/><circle cx="${x - .6}" cy="${y - .7}" r="${R - 1}" fill="${IRON[1]}"/>`;
  /* Gusseisen: Grundton, Schatten rechts und unten, Lichtkante links und oben */
  const guss = (x, y, w, h, rx = 2, T = IRON) => r(x, y, w, h, T[0], rx) + r(x + w - min(w * .28, 9), y + 1, min(w * .28, 9), h - 2, T[2], min(rx, 3)) + r(x + 1, y + h - 3, w - 2, 3, T[2], 1) + r(x, y + 1, 2.4, h - 3, T[1], 1) + r(x + 1, y, w - 3, 2.4, T[1], 1);

  const HINTEN = `<svg class="hinten" viewBox="0 0 ${B} ${H}" aria-hidden="true">
    <path d="M110 548H740V560H136z" fill="rgba(0,0,0,.22)"/>
    ${p(`M140 52H520V470H140z`, 'rgba(24,12,8,.42)')}${p('M140 52H520V470L330 300z', 'rgba(24,12,8,.12)')}
    ${[128, 556].map(x => guss(x, 0, 34, 42, 3) + niete(x + 7, 7) + niete(x + 27, 7) + niete(x + 7, 35) + niete(x + 27, 35)).join('')}
    ${r(0, 14, B, 12, STAHL[0])}${r(0, 14, B, 3, STAHL[1])}${r(0, 22, B, 4, STAHL[2])}
    ${[128, 556].map(x => p(`M${x + 5} 8h24v24h-24z`, IRON[3]) + guss(x + 4, 9, 26, 22, 5)).join('')}
    ${[60, 250, 420].map(x => r(x, 10, 13, 20, STAHL[2], 2) + r(x, 10, 10, 20, STAHL[0], 2) + r(x, 10, 10, 3, STAHL[1], 1)).join('')}
    <g class="schrauben">${[60, 250, 420].map(x => `<circle cx="${x + 5}" cy="20" r="2.4" fill="${IRON[2]}"/>`).join('')}</g>
    ${r(646, 0, 54, 41, IRON[3], 4)}${r(646, 0, 48, 41, '#8d979a', 4)}${r(646, 5, 48, 7, '#cfd6d6')}${r(646, 30, 48, 11, '#667277', 3)}
    ${guss(120, 40, 26, 372, 3)}${guss(514, 40, 26, 372, 3)}
    ${[120, 514].map(x => [150, 230, 310].map(y => r(x + 8, y, 9, 46, IRON[3], 4)).join('')).join('')}
    ${r(126, 64, 408, 9, STAHL[2], 3)}
    ${r(XL - 2, 50, N * P + 4, 40, '#d9ccb0')}${r(XL - 2, 50, N * P + 4, 9, KETTE[1])}${r(XL - 2, 59, N * P + 4, 12, KETTE[0])}${r(XL - 2, 80, N * P + 4, 10, '#ab9b7a')}
    ${l(Array.from({ length: 24 }, (_, i) => `M${XL + 4 + i * 14.2} 50v40`).join(''), 'rgba(110,86,50,.3)', 1.6)}
    ${[148, 498].map(x => guss(x, 40, 13, 62, 4)).join('')}
  </svg>`;

  const zaehne = (x, y0, y1, w) => Array.from({ length: floor((y1 - y0) / 5) }, (_, i) => r(x, y0 + i * 5 + 1, w, 2.6, STAHL[1])).join('');
  const bein = x => p(`M${x} 402h26v96q0 40 14 62h-54q14-22 14-62z`, IRON[0]) + p(`M${x + 18} 402h8v96q0 40 14 62h-14q-8-22-8-62z`, IRON[2]) + p(`M${x} 402h2.6v96q0 40-12 62h-4.6q14-22 14-62z`, IRON[1]) + r(x + 8, 424, 8, 60, IRON[3], 4);
  const VORN = `<svg class="vorn" viewBox="0 0 ${B} ${H}" aria-hidden="true">
    ${guss(112, 34, 436, 16, 5)}${[180, 256, 332, 408, 484].map(x => r(x - 13, 39, 22, 6, IRON[3], 3)).join('')}${niete(126, 42)}${niete(533, 42)}
    ${[212, 448].map(x => `<circle cx="${x}" cy="52" r="8" fill="${IRON[2]}"/><circle cx="${x - 1}" cy="51" r="6" fill="${STAHL[0]}"/><circle cx="${x}" cy="52" r="2" fill="${IRON[3]}"/>`).join('')}
    <g class="mechanik">${guss(14, 58, 112, 40, 5)}${r(24, 66, 60, 20, IRON[3], 3)}${r(27, 69, 54, 3, STAHL[2])}${r(27, 75, 54, 3, STAHL[2])}${r(27, 81, 54, 2.5, STAHL[2])}${niete(97, 68)}${niete(110, 68)}${niete(97, 87)}${niete(110, 87)}
      ${r(14, 97, 108, 7, STAHL[0], 3)}${r(14, 97, 108, 2.4, STAHL[1], 1)}</g>
    ${bein(118)}${bein(516)}
    ${guss(100, 382, 62, 34, 4)}${guss(498, 382, 62, 34, 4)}${niete(112, 393)}${niete(112, 406)}${niete(545, 393)}${niete(545, 406)}
    ${r(146, 420, 15, 66, IRON[2], 3)}${zaehne(146, 421, 485, 12)}${guss(499, 420, 13, 66, 3)}${r(100, 447, 50, 11, STAHL[2], 3)}${r(100, 447, 48, 4, STAHL[1], 2)}
    <g class="kurbelwelle">${r(556, 366, 162, 13, STAHL[2])}${r(556, 366, 162, 5, STAHL[1])}</g>
    ${guss(706, 346, 20, 214, 4)}${guss(700, 354, 32, 34, 6)}${niete(708, 361, 2.8)}${niete(724, 381, 2.8)}
    ${[[648, '#6d7a7e', '#98a4a7', '#4f5b60'], [674, '#8d979a', '#cfd6d6', '#667277']].map(([x, a, b, c]) => r(x, 318, 24, 110, a, 4) + r(x, 332, 24, 18, b) + r(x, 398, 24, 30, c, 4) + r(x + 20, 320, 4, 106, IRON[3])).join('')}
    <g class="treibriemen"><path class="riemen" fill="#85542e"/><path class="riemenlicht" fill="#ab7747"/><path class="riemenschatten" fill="#5d3719"/><g class="naht">${r(-10, -6, 20, 12, '#4a2b12', 1)}${[-6, 0, 6].map(x => r(x - 1, -4, 2, 8, '#d8c19a')).join('')}</g></g>
    <g class="gabel">${r(-46, 300, 60, 6, STAHL[0], 3)}${r(-46, 300, 60, 2, STAHL[1], 1)}${r(-15, 290, 5, 26, STAHL[2], 2)}${r(10, 290, 5, 26, STAHL[2], 2)}${r(-15, 290, 2, 26, STAHL[1], 1)}${r(10, 290, 2, 26, STAHL[1], 1)}</g>
  </svg>`;

  const speiche = w => `<g transform="rotate(${w} 60 60)">${p('M54 60L56.4 16H63.6L66 60z', IRON[0])}${p('M61 60L61 16H63.6L66 60z', IRON[2])}${p('M54 60L56.4 16H58.2L56.4 60z', IRON[1])}</g>`;
  const RAD = `<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M60 4a56 56 0 1 0 .01 0zM60 17a43 43 0 1 1-.01 0z" fill="${STAHL[0]}"/><g class="dreh">${[0, 72, 144, 216, 288].map(speiche).join('')}<circle cx="60" cy="60" r="14" fill="${IRON[2]}"/><circle cx="59" cy="59" r="12" fill="${IRON[0]}"/><circle cx="60" cy="60" r="5" fill="${STAHL[0]}"/>${r(59, 55, 2, 10, IRON[3])}<circle cx="60" cy="11" r="8.6" fill="${HOLZ[3]}"/><circle cx="59.4" cy="10.4" r="7.4" fill="${HOLZ[0]}"/><circle cx="57.6" cy="8.4" r="3" fill="${HOLZ[1]}"/></g>
    ${l('M20 99.5A56 56 0 0 1 4 60A56 56 0 0 1 60 4', STAHL[1], 3)}${l('M99 20.5A55 55 0 0 1 60 115A55 55 0 0 1 28 104.5', STAHL[2], 4)}${l('M90 91A43.5 43.5 0 0 1 16.5 60A43.5 43.5 0 0 1 29 29', IRON[3], 2, ' opacity=".55"')}</svg>`;
  const HEBEL = `<svg viewBox="0 0 96 130" aria-hidden="true">${guss(6, 78, 84, 28, 6)}${r(16, 86, 64, 10, IRON[3], 5)}${r(70, 82, 6, 8, IRON[3])}${niete(12, 84, 2.6)}${niete(84, 100, 2.6)}<g class="arm">${p('M44 122L45 40H51L52 122z', STAHL[0])}${p('M49 122L49 40H51L52 122z', STAHL[2])}${r(45, 40, 1.8, 80, STAHL[1])}${p('M40 42q-3-14-2-26q1-12 10-12t10 12q1 12-2 26z', HOLZ[0])}${p('M50 42V5q7 2 8 11q1 12-2 26z', HOLZ[2])}${l('M41 34q-2-10-1-18q1-8 6-9', HOLZ[1], 2.4)}${r(39.5, 38, 17, 6, STAHL[2], 2)}${r(39.5, 38, 17, 2, STAHL[1], 1)}</g><circle cx="48" cy="121" r="7.5" fill="${IRON[2]}"/><circle cx="47.4" cy="120.4" r="5.6" fill="${IRON[1]}"/></svg>`;
  const SAALBILD = `<svg viewBox="0 0 96 112" aria-hidden="true">${r(3, 3, 92, 56, 'rgba(0,0,0,.2)', 5)}${r(2, 1, 92, 56, '#d8cdb2', 5)}${r(2, 1, 92, 53, '#f4ecd8', 5)}<g class="marken">${Array.from({ length: 32 }, (_, i) => r(8 + (i % 8) * 10.2, 25 + floor(i / 8) * 7, 8, 4.6, '#cfc3a6', 1)).join('')}</g>
    ${guss(10, 76, 76, 20, 5)}${[0, 1, 2, 3].map(i => r(19 + i * 17.6, 79, 5, 9, IRON[3], 2)).join('')}<g class="arm">${r(45.4, 62, 5.2, 44, STAHL[0], 2)}${r(48.6, 62, 2, 44, STAHL[2], 1)}<circle cx="48" cy="66" r="7.6" fill="${HOLZ[2]}"/><circle cx="47.4" cy="65.2" r="6.6" fill="${HOLZ[0]}"/><circle cx="45.6" cy="63.4" r="2.6" fill="${HOLZ[1]}"/></g><circle cx="48" cy="105" r="5.4" fill="${IRON[2]}"/><circle cx="47.6" cy="104.6" r="3.8" fill="${IRON[1]}"/></svg>`;
  const SPULE = G => `<svg viewBox="0 0 40 58" aria-hidden="true">${r(16, 1, 8, 57, HOLZ[0], 3)}${r(20.5, 1, 3.5, 57, HOLZ[2], 2)}${r(16.6, 2, 1.8, 12, HOLZ[1])}${p('M15 9h10l8 34q1 5-3 5H10q-4 0-3-5z', G[1])}${p('M22 9h3l8 34q1 5-3 5h-6q3-20-2-39z', G[3], ' opacity=".6"')}${l('M15 11L8.4 42', G[2], 2)}${l('M14 16l12 3M12.6 22l15 4M11.4 28l17.6 5M9.6 35l21 5', G[3], 1.3, ' opacity=".55"')}${r(12, 48, 16, 9, HOLZ[2], 2)}${r(12, 50.5, 16, 1.6, STAHL[1])}${r(12, 54, 16, 1.6, STAHL[1])}</svg>`;

  /* Regalbild */
  const MINI = (() => {
    const c = 8, x0 = 76, y0 = 106, z = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 11; j++) if (rest(j < 6 ? j - i : 11 - j - i, 4) < 2) z.push(`M${x0 + j * c} ${y0 + i * 7}h${c}v7h-${c}z`);
    const I = IRON;
    return `<svg viewBox="0 0 240 200" aria-hidden="true"><path d="M40 193H236L226 200H40z" fill="rgba(0,0,0,.22)"/>
      ${r(50, 14, 14, 180, I[0])}${r(60, 14, 5, 180, I[2])}${r(176, 14, 14, 180, I[0])}${r(186, 14, 5, 180, I[2])}${r(50, 14, 2, 180, I[1])}${r(176, 14, 2, 180, I[1])}
      ${r(64, 24, 112, 100, '#3b1f16')}${r(70, 20, 100, 16, KETTE[0])}${r(70, 30, 100, 6, KETTE[2])}
      ${r(44, 8, 152, 11, I[0], 3)}${r(44, 8, 152, 3, I[1], 1)}${r(44, 16, 152, 3, I[2], 1)}
      ${[0, 1].map(i => r(68, 42 + i * 8, 104, 6, HOLZ[i ? 0 : 2]) + r(68, 42 + i * 8, 104, 2, HOLZ[1])).join('')}
      ${l(Array.from({ length: 11 }, (_, j) => `M${80 + j * 8} 56L${80 + j * 8} ${106}`).join(''), KETTE[0], 3.4)}
      ${r(20, 78, 200, 20, HOLZ[0], 3)}${r(20, 78, 200, 4, HOLZ[1], 2)}${r(20, 92, 200, 6, HOLZ[2], 2)}
      ${p('M88 82q24-9 62 0q4 3 0 6q-38 9-62 0q-5-3 0-6z', '#6b3417')}${r(104, 81.6, 30, 6.4, '#2f529f', 2)}${p('M88 82l-9 3l9 3zM150 82l9 3l-9 3z', '#e4eaea')}
      ${r(x0, y0, 88, 42, GARN[0][1])}<path d="${z.join('')}" fill="${KETTE[0]}"/>
      ${r(44, 148, 152, 12, I[0], 3)}${r(44, 148, 152, 3, I[1], 1)}${r(x0, 148, 88, 12, GARN[0][3])}${r(x0, 148, 88, 4, GARN[0][1])}
      ${r(x0, 164, 88, 24, GARN[0][1])}${r(x0, 164, 88, 6, GARN[0][2])}${r(x0, 180, 88, 8, GARN[0][3])}${r(68, 162, 8, 28, I[0], 2)}${r(164, 162, 8, 28, I[2], 2)}
      <circle cx="42" cy="140" r="25" fill="${STAHL[2]}"/><circle cx="41" cy="139" r="24" fill="${STAHL[1]}"/><circle cx="42" cy="140" r="17" fill="#ffc400"/>${l('M42 123V157M27 131L57 149M27 149L57 131', I[0], 5)}<circle cx="42" cy="140" r="6" fill="${I[2]}"/>
      ${r(204, 0, 14, 130, '#85542e')}${r(204, 0, 4, 130, '#ab7747')}${r(200, 108, 22, 50, STAHL[2], 4)}${r(200, 114, 22, 9, STAHL[1])}${r(204, 104, 14, 40, '#85542e')}${r(190, 130, 12, 7, STAHL[2])}
      ${r(40, 190, 34, 10, I[0], 2)}${r(166, 190, 34, 10, I[0], 2)}</svg>`;
  })();

  const ruhig = matchMedia('(prefers-reduced-motion:reduce)');

  /* ==================== Das bedienbare Gerät ==================== */
  function aufbau(buehne, k) {
    buehne.innerHTML = `<p class="stand" aria-live="polite"></p><div class="platz">
      <div class="bild"><div class="innen">${HINTEN}<canvas class="web" role="img" aria-label="Kette, Schäfte, Lade und Schützen des Webstuhls, davor der wachsende Stoff"></canvas>${VORN}
        <div class="kette" tabindex="0" role="slider" aria-label="Kettfaden wählen, mit der Eingabetaste reißen lassen oder anknoten" aria-valuemin="1" aria-valuemax="${N}" aria-valuenow="1"></div>
        <button type="button" class="strang" aria-label="Musterkarte öffnen"></button></div></div>
      <div class="rad" tabindex="0" role="slider" aria-label="Handrad: den Stuhl von Hand drehen" aria-valuemin="0" aria-valuemax="359" aria-valuenow="0">${RAD}</div>
      <div class="hebel" tabindex="0" role="switch" aria-checked="false" aria-label="Einrückhebel: Riemen auf den Stuhl legen">${HEBEL}<span class="wort">Einrücken</span></div>
      <div class="saal" tabindex="0" role="slider" aria-label="Stühle im Saal" aria-valuemin="1" aria-valuemax="32" aria-valuenow="1">${SAALBILD}<span class="zahl"></span></div>
      <div class="kiste"><div class="karten" role="group" aria-label="Muster"></div><div class="spulen" role="group" aria-label="Schussgarn"></div></div>
      <div class="brett" role="group" aria-label="Musterkarte" hidden><div class="brettkopf"><span>Deine Musterkarte</span><button type="button" class="fertig">Fertig</button></div><div class="raster"></div></div>
    </div>`;
    const $ = s => buehne.querySelector(s), stand = $('.stand'), innen = $('.innen'), cv = $('.web'), g = cv.getContext('2d');
    const E = { rad: $('.rad'), dreh: $('.rad .dreh'), hebel: $('.hebel'), arm: $('.hebel .arm'), wort: $('.hebel .wort'), saal: $('.saal'), saalarm: $('.saal .arm'), marken: [...buehne.querySelectorAll('.marken rect')], zahl: $('.saal .zahl'), karten: $('.karten'), spulen: $('.spulen'), brett: $('.brett'), raster: $('.raster'), kette: $('.kette'), strang: $('.strang'),
      riemen: $('.riemen'), licht: $('.riemenlicht'), schatten: $('.riemenschatten'), naht: $('.naht'), gabel: $('.gabel'), schrauben: [...buehne.querySelectorAll('.schrauben circle')] };

    /* ----- Zustand ----- */
    const START = 48, w = werk();
    const z = { phi: START + .42, art: 'steht', karte: 'koeper', farbe: 0, h: 0, hZiel: 0, rastet: false, saal: 0, wegT: 0, vT: 0, ruheAb: 0, zeiger: -1, brettZu: true, letzte: '' };
    let n = START, tuch = null, tg = null, s = 1, lauf = null, ton = null, saalton = null, plan = 0, steht = 0, handziel = 0, handhalten = 0, zuckt = 0;
    const reihen = new Map(), faecher = new Map(), risse = new Set(); let spulen = [{ ab: -1e9, bis: START + VOLL, f: 0 }];
    /* Was vor uns gewebt wurde: ein Musterstück aus allen Bindungen */
    const frueher = i => { const a = START - 1 - i, [kt, f] = a < 13 ? ['koeper', 0] : a < 15 ? ['leinwand', 2] : a < 17 ? ['leinwand', 4] : a < 31 ? ['fischgrat', 1] : a < 33 ? ['leinwand', 4] : ['leinwand', 0]; return { b: KARTEN[kt].bits[rest(i, 8)], f, r: null }; };
    const reiheVon = i => reihen.get(i) || frueher(i);
    const fach = i => { if (!faecher.has(i)) faecher.set(i, KARTEN[z.karte].bits[rest(i, 8)]); return faecher.get(i); };
    const spuleBei = i => { let a = spulen[0]; for (const x of spulen) if (x.ab <= i) a = x; return a; };
    const faden = i => { const a = spuleBei(i); return i < a.bis ? a.f : null; };
    const seite = i => rest(i, 2) ? 1 : -1;                         // gerade Schüsse fliegen von links nach rechts

    function sagen(t) { if (t !== z.letzte) { z.letzte = t; stand.textContent = t; } }
    const GRUND = 'Zieh am Hebel nach rechts oder dreh das Handrad.';

    /* ----- Gewebe ----- */
    const T = 64, zeile = i => rest(-i, T) * P;
    function malZeile(i) { if (!tg) return; const x = reiheVon(i); maleReihe(tg, zeile(i), x.b, reiheVon(i - 1).b, x.f, P, N, x.r); }
    function messen() {
      const dpr = min(devicePixelRatio || 1, 2), b = innen.clientWidth; if (!b) return;
      cv.width = round(b * dpr); cv.height = round(b * dpr * H / B); s = cv.width / B;
      tuch = document.createElement('canvas'); tuch.width = Math.ceil(N * P * s); tuch.height = Math.ceil(T * P * s); tg = tuch.getContext('2d'); tg.setTransform(s, 0, 0, s, 0, 0);
      for (let i = n - T; i < n; i++) malZeile(i); malen();
    }
    function weben(phi) {                                          // Reihen anfügen oder beim Zurückdrehen auftrennen
      while (phi >= n + 1) { reihen.set(n, { b: fach(n), f: faden(n), r: risse.size ? new Set(risse) : null }); n++; malZeile(n - 1); if (reihen.size > 500) reihen.delete(n - 501); }
      while (phi < n) { n--; reihen.delete(n); malZeile(n - T); malZeile(n - 1); }
    }

    /* ----- Bild ----- */
    const hub = (j, phi) => { const u = phi + 1 - WECHSEL, i = floor(u), v = u - i, neu = fach(i) >> j & 1 ? 1 : -1; if (v >= .5) return neu; const alt = fach(i - 1) >> j & 1 ? 1 : -1; return alt + (neu - alt) * weich(v / .5); };
    const block = (x, y, b, h, f, li, sch, kante = 2) => { g.fillStyle = f; g.fillRect(x, y, b, h); g.fillStyle = sch; g.fillRect(x, y + h - kante, b, kante); g.fillStyle = li; g.fillRect(x, y, b, kante); };
    const rund = (x, y, b, h, R, f) => { g.fillStyle = f; g.beginPath(); g.roundRect(x, y, b, h, R); g.fill(); };

    function schuetzen(x, y, geist = 0) {
      const i = floor(z.phi) + (z.phi - floor(z.phi) > FANG ? 1 : 0), a = spuleBei(i), F = GARN[a.f], voll = klemme((a.bis - i) / VOLL, 0, 1); g.globalAlpha = geist || 1;
      const rumpf = (dy, f, h) => { g.fillStyle = f; g.beginPath(); g.moveTo(x - 46, y - h + dy); g.quadraticCurveTo(x, y - h - 3 + dy, x + 46, y - h + dy); g.lineTo(x + 55, y + dy); g.lineTo(x + 46, y + h + dy); g.quadraticCurveTo(x, y + h + 2 + dy, x - 46, y + h + dy); g.lineTo(x - 55, y + dy); g.fill(); };
      rumpf(1, '#3d1c0c', 7.5); rumpf(0, '#7d4220', 7); g.fillStyle = '#a9663a'; g.fillRect(x - 44, y - 7.4, 88, 2.2);
      if (!geist) { rund(x - 32, y - 4, 62, 8.4, 3, '#2b140a'); if (voll > 0) { const d = 1.6 + 2.6 * voll, L = 14 + 34 * voll; rund(x - 26, y - d, L, 2 * d, 2, F[1]); g.fillStyle = F[2]; g.fillRect(x - 25, y - d, L - 2, 1.3); } g.fillStyle = HOLZ[1]; g.fillRect(x - 28, y - .8, 54, 1.6); }
      for (const q of [-1, 1]) { g.fillStyle = STAHL[1]; g.beginPath(); g.moveTo(x + q * 45, y - 6.4); g.lineTo(x + q * 58, y); g.lineTo(x + q * 45, y + 6.4); g.fill(); g.fillStyle = STAHL[2]; g.beginPath(); g.moveTo(x + q * 45, y + 1); g.lineTo(x + q * 58, y); g.lineTo(x + q * 45, y + 6.4); g.fill(); }
      g.globalAlpha = 1;
    }

    function malen() {
      if (!tuch) return; const phi = z.phi, i = floor(phi), f = phi - i, schnell = ruhig.matches && z.art === 'lauf' && w.om(k.jetzt) > .8;
      const back = schnell ? .8 : .5 - .5 * cos(TAU * f), yl = YF - (YF - YA) * back + zuckt, hb = []; for (let j = 0; j < 8; j++) hb.push(schnell ? (j % 2 ? .35 : -.35) : hub(j, phi));
      g.setTransform(s, 0, 0, s, 0, 0); g.clearRect(0, 0, B, H);
      /* Kette hinter den Schäften */
      g.lineCap = 'butt'; g.lineWidth = 2.6; g.strokeStyle = '#bfae8a'; g.beginPath(); for (let j = 0; j < N; j++) if (!risse.has(j)) { const x = XL + (j + .5) * P, a = j & 7; g.moveTo(x, 84); g.lineTo(x, auge(a) - hb[a] * HUB); } g.stroke();
      /* Schäfte, der hinterste zuerst */
      for (let a = 7; a >= 0; a--) {
        const d = -hb[a] * HUB, y = oben(a) + d, dunkel = a / 7;
        g.fillStyle = '#6d4424'; for (const x of [212, 448]) g.fillRect(x - 3, 54, 6, y - 54);
        g.strokeStyle = dunkel > .5 ? '#8b9497' : '#b9c1c2'; g.lineWidth = 1.3; g.beginPath(); for (let j = a; j < N; j += 8) { const x = XL + (j + .5) * P; g.moveTo(x, y + 8); g.lineTo(x, unten(a) + d); } g.stroke();
        block(152, unten(a) + d, 356, 7, HOLZ[2], HOLZ[0], HOLZ[3]); block(150, y, 360, 9, dunkel > .5 ? HOLZ[2] : HOLZ[0], dunkel > .5 ? HOLZ[0] : HOLZ[1], HOLZ[3], 2.2);
        g.fillStyle = STAHL[2]; g.fillRect(150, y, 6, 9); g.fillRect(504, y, 6, 9);
      }
      /* Kette zwischen Schaft und Blatt */
      const hinter = (farbe, dick, dx = 0) => { g.strokeStyle = farbe; g.lineWidth = dick; g.beginPath(); for (let j = 0; j < N; j++) if (!risse.has(j)) { const x = XL + (j + .5) * P + dx, a = auge(j & 7), e = a - hb[j & 7] * HUB, t = (YF - yl) / (YF - a); g.moveTo(x, YF + (e - YF) * t); g.lineTo(x, e); } g.stroke(); };
      hinter('#dccfb2', 3); hinter(KETTE[1], .9, -.8);
      g.fillStyle = IRON[3]; for (let j = 0; j < N; j++) { const a = j & 7; g.fillRect(XL + (j + .5) * P - 1.4, auge(a) - hb[a] * HUB - 2.6, 2.8, 5.2); }
      /* Lade: Stelzen, Klotz mit Schützenbahn, Blatt */
      const yb = yl + 11;
      for (const x of [138, 510]) { g.fillStyle = IRON[2]; g.fillRect(x, yb + 20, 12, 420 - yb); g.fillStyle = IRON[0]; g.fillRect(x, yb + 20, 8, 420 - yb); }
      g.fillStyle = HOLZ[1]; g.fillRect(34, yb, 592, 8); block(34, yb + 8, 592, 25, HOLZ[0], '#dfae6c', HOLZ[3], 3); g.fillStyle = HOLZ[2]; g.fillRect(34, yb + 24, 592, 6);
      g.fillStyle = 'rgba(20,12,8,.16)'; g.fillRect(XL - 6, yl - 36, N * P + 12, 47);
      g.strokeStyle = 'rgba(214,222,222,.85)'; g.lineWidth = 1.1; g.beginPath(); for (let j = 0; j <= N; j++) { g.moveTo(XL + j * P, yl - 36); g.lineTo(XL + j * P, yb); } g.stroke();
      block(XL - 11, yl - 36, 7, 48, STAHL[0], STAHL[1], STAHL[2]); block(XR + 4, yl - 36, 7, 48, STAHL[0], STAHL[1], STAHL[2]);
      rund(120, yl - 50, 420, 15, 6, HOLZ[3]); rund(120, yl - 50, 420, 13, 6, HOLZ[0]); g.fillStyle = HOLZ[1]; g.fillRect(126, yl - 50, 408, 3); g.fillStyle = HOLZ[2]; g.fillRect(126, yl - 41, 408, 4);
      /* Kästen, Rückwand */
      for (const x of [40, 502]) { g.fillStyle = HOLZ[3]; g.fillRect(x, yb - 22, 118, 24); g.fillStyle = HOLZ[2]; g.fillRect(x, yb - 24, 118, 5); g.fillStyle = HOLZ[1]; g.fillRect(x, yb - 24, 118, 1.6); g.fillStyle = STAHL[2]; g.fillRect(x + 10, yb - 13, 98, 2.4); }
      /* Untere Fäden, Schützen und Schuss, obere Fäden */
      const vorne = wahl => { for (const [farbe, dick, dx] of [[KETTE[2], 4, .3], [KETTE[0], 3.2, -.1], [KETTE[1], 1, -1]]) { g.strokeStyle = farbe; g.lineWidth = dick; g.beginPath(); for (let j = 0; j < N; j++) if (!risse.has(j) && wahl(hb[j & 7])) { const x = XL + (j + .5) * P + dx, a = auge(j & 7), e = a - hb[j & 7] * HUB, t = (YF - yl) / (YF - a); g.moveTo(x, YF); g.lineTo(x, YF + (e - YF) * t); } g.stroke(); } };
      vorne(h => h <= 0);
      const S = seite(i), u = klemme((f - SCHLAG + .01) / (FANG - SCHLAG + .01), 0, 1), weg = u < 1 ? u * (1.04 - .04 * u) : 1 - .012 * max(0, sin((f - FANG) * 42)) * exp(-(f - FANG) * 30), xa = S < 0 ? 99 : 561, xb = 660 - xa, xs = xa + (xb - xa) * weg, ys = yb - 7;
      const F = faden(i), anker = S < 0 ? XL : XR, vorF = faden(i - 1);
      if (!schnell && (u > 0 ? F !== null : vorF !== null && F !== null)) {
        const G = GARN[F], q = -S; g.lineCap = 'round'; g.lineJoin = 'round';
        const bahn = () => { g.beginPath(); g.moveTo(anker, YF - 1); if (abs(xs - anker) > 60 && u > 0) { g.quadraticCurveTo(anker + q * 3, yb - 2, anker + q * 34, yb - 3); g.lineTo(u >= 1 ? (S < 0 ? XR : XL) : xs - q * 40, yb - 3); } g.lineTo(xs - q * 24, ys + 1); g.stroke(); };
        g.strokeStyle = G[3]; g.lineWidth = 4; bahn(); g.strokeStyle = G[1]; g.lineWidth = 2.8; bahn(); g.lineCap = 'butt';
      }
      if (schnell) schuetzen(99, ys); else { if (u > .03 && u < .97 && z.art === 'lauf' && w.om(k.jetzt) > 1) { schuetzen(xs + S * 62, ys, .18); schuetzen(xs + S * 32, ys, .32); } schuetzen(xs, ys); }
      vorne(h => h > 0);
      /* Kästen, Vorderwand mit Klappe; dahinter der Treiber */
      for (const [x, q] of [[40, -1], [502, 1]]) {
        const schlaegt = q === S && f > SCHLAG - .03 && f < SCHLAG + .12 ? weich(1 - abs(f - SCHLAG - .02) / .1) : 0;
        g.fillStyle = '#5d3719'; g.fillRect((q < 0 ? x - 4 + schlaegt * 34 : x + 112 - schlaegt * 34), yb - 17, 10, 19);
        block(x, yb - 3, 118, 13, HOLZ[0], HOLZ[1], HOLZ[2], 2.6); g.fillStyle = STAHL[0]; g.fillRect(x + 26, yb, 66, 5); g.fillStyle = STAHL[1]; g.fillRect(x + 26, yb, 66, 1.4); g.fillStyle = IRON[2]; for (const c of [32, 86]) { g.beginPath(); g.arc(x + c, yb + 2.6, 1.8, 0, TAU); g.fill(); }
        /* Schlagstock */
        const xs2 = q < 0 ? 46 + schlaegt * 30 : 614 - schlaegt * 30; g.strokeStyle = HOLZ[3]; g.lineWidth = 9; g.beginPath(); g.moveTo(xs2, yb + 6); g.lineTo(q < 0 ? 58 : 602, 392); g.stroke(); g.strokeStyle = HOLZ[0]; g.lineWidth = 6.4; g.beginPath(); g.moveTo(xs2 - 1, yb + 6); g.lineTo((q < 0 ? 58 : 602) - 1, 392); g.stroke();
        g.fillStyle = '#5d3719'; g.fillRect(xs2 - 7, yb + 14, 14, 9);
      }
      /* Gerissene Fäden hängen herab */
      if (risse.size) { g.strokeStyle = KETTE[0]; g.lineWidth = 2; for (const j of risse) { const x = XL + (j + .5) * P, e = auge(j & 7) - hb[j & 7] * HUB; g.beginPath(); g.moveTo(x, e); g.quadraticCurveTo(x + 4, e + 14, x - 2 + (j % 3) * 2, e + 26); g.stroke(); g.beginPath(); g.moveTo(x, YF); g.quadraticCurveTo(x + 5, YF - 8, x - 3, YF - 13); g.stroke(); } }
      if (z.zeiger >= 0) { const x = XL + (z.zeiger + .5) * P; g.fillStyle = '#ffc400'; g.beginPath(); g.moveTo(x, YF - 8); g.lineTo(x - 7, YF - 22); g.lineTo(x + 7, YF - 22); g.fill(); }

      /* Stoff: Fläche, Kante des Brustbaums, Fall, Warenbaum */
      const zug = f < .1 && phi >= START ? (1 - weich(f / .1)) * P : 0, q0 = zeile(n - 1), hoch = T * P;
      const lege = (ab, len, y, h) => { let a = rest(q0 + ab, hoch), rst = len, yy = y; while (rst > .01) { const m = min(rst, hoch - a), hh = h * m / len; g.drawImage(tuch, 0, a * s, N * P * s, m * s, XL, yy, N * P, hh); rst -= m; yy += hh; a = 0; } };
      lege(0, YB - YF + zug, YF - zug, YB - YF + zug);
      g.fillStyle = 'rgba(30,14,8,.2)'; g.fillRect(XL, YF - zug, N * P, 3 + 5 * (1 - back)); g.fillStyle = 'rgba(30,14,8,.14)'; g.fillRect(XR - 26, YF, 26, YB - YF);
      lege(YB - YF + zug, 26, YB, 26); g.fillStyle = 'rgba(255,250,235,.34)'; g.fillRect(XL, YB - 3, N * P, 5); g.fillStyle = 'rgba(24,10,6,.24)'; g.fillRect(XL, YB + 8, N * P, 18); g.fillStyle = 'rgba(24,10,6,.55)'; g.fillRect(XL, YB + 26, N * P, 9);
      const yw = 425, R = 30; let ab = YB - YF + zug + 40; for (let q = 0; q < 12; q++) { const y1 = q * 5, a1 = asin((y1 - R) / R), a2 = asin(min(1, (y1 + 5 - R) / R)), len = (a2 - a1) * R; lege(ab, len, yw + y1, 5.3); ab += len; }
      g.fillStyle = 'rgba(24,10,6,.42)'; g.fillRect(XL, yw, N * P, 5); g.fillStyle = 'rgba(255,250,235,.2)'; g.fillRect(XL, yw + 9, N * P, 9); g.fillStyle = 'rgba(24,10,6,.3)'; g.fillRect(XL, yw + 38, N * P, 22);
      /* Musterkarte: eine Kette aus Holzleisten, je Schuss rückt eine Leiste weiter */
      const bits = KARTEN[z.karte].bits, vz = i + weich((f - .72) / .16), i0 = floor(vz); g.save(); g.beginPath(); g.rect(14, 100, 112, 112); g.clip();
      g.fillStyle = STAHL[2]; g.fillRect(28, 100, 3, 106); g.fillRect(109, 100, 3, 106);
      for (let q = -1; q < 9; q++) { const y = 105 + (q - (vz - i0)) * 12.4, b = bits[rest(i0 + q + 1, 8)]; if (y > 196) continue; block(20, y, 100, 10.6, HOLZ[0], HOLZ[1], HOLZ[2], 1.8); for (let j = 0; j < 8; j++) { const x = 27.5 + j * 12.2, an = b >> j & 1; g.fillStyle = an ? HOLZ[3] : '#5a3514'; g.beginPath(); g.arc(x, y + 5.4, an ? 4.2 : 2.2, 0, TAU); g.fill(); if (an) { g.fillStyle = KETTE[0]; g.beginPath(); g.arc(x - .4, y + 4.9, 3.5, 0, TAU); g.fill(); } } }
      g.restore();

      /* Teile außerhalb der Leinwand */
      E.dreh.setAttribute('transform', `rotate(${(rest(phi, 1) * 360).toFixed(1)} 60 60)`);
      const a = -17 + 34 * z.h; E.arm.setAttribute('transform', `rotate(${a.toFixed(2)} 48 121)`);
      const xu = 686 - 26 * z.h, xo = 673 + 13 * (1 - z.h) - 13 * z.h; E.riemen.setAttribute('d', `M${xo - 10} 0H${xo + 10}L${xu + 10} 330V424H${xu - 10}V330z`); E.licht.setAttribute('d', `M${xo - 10} 0H${xo - 6.5}L${xu - 6.5} 330V416H${xu - 10}V330z`); E.schatten.setAttribute('d', `M${xo + 6} 0H${xo + 10}L${xu + 10} 330V424H${xu - 10}V414H${xu + 6}V330z`);
      const yn = rest(z.wegT * 420, 760); E.naht.style.display = yn < 420 ? '' : 'none'; E.naht.setAttribute('transform', `translate(${(xo + (xu - xo) * min(1, yn / 330)).toFixed(1)} ${yn.toFixed(1)})`); E.gabel.setAttribute('transform', `translate(${xu.toFixed(1)} 0)`);
      const dr = z.wegT * 14; E.schrauben.forEach((c, q) => { const y = sin(dr + q * 2); c.setAttribute('cy', 20 + 7 * y); c.style.display = cos(dr + q * 2) > 0 ? '' : 'none'; });
    }

    /* ----- Dauerton: Transmission, Räder und Riemen ----- */
    function anwerfen() {
      if (ton) return; const c = k.ctx, t = k.jetzt, band = (art, f, q) => { const r = k.rauschen(art), b = c.createBiquadFilter(), v = c.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; v.gain.value = 0; r.connect(b).connect(v).connect(k.aus); r.start(t, random() * 3); return [v.gain, b.frequency, r]; };
      const o = k.merke(c.createOscillator()), og = c.createGain(), of = c.createBiquadFilter(); o.type = 'triangle'; o.frequency.value = 20; of.type = 'lowpass'; of.frequency.value = 500; og.gain.value = 0; o.connect(of).connect(og).connect(k.aus); o.start(t);
      ton = { welle: band('braun', 86, .8), rad: band('rosa', 390, .9), o, og };
    }
    function brummen(t, tempo, tau) { if (!ton) return; const v = z.vZiel, x = tempo / W0; ton.welle[0].setTargetAtTime(.045 * v + .05 * x, t, tau + .1); ton.rad[0].setTargetAtTime(.02 * v + .17 * x, t, tau); ton.rad[1].setTargetAtTime(240 + 190 * x, t, tau); ton.o.frequency.setTargetAtTime(24 + 114 * x, t, tau); ton.og.gain.setTargetAtTime(.026 * x, t, tau); }
    function saalton_(an) {
      if (!an) { if (saalton) { const t = k.jetzt; saalton.g.gain.setTargetAtTime(0, t, .25); saalton.gruppen.forEach(x => x && x.q.stop(t + 1.6)); saalton = null; } return; }
      const c = k.ctx, t = k.jetzt; if (!saalton) { const sg = c.createGain(); sg.connect(k.aus); sg.connect(k.hall('halle', .4)); saalton = { g: sg, gruppen: [] }; }
      for (let i = 0; i < 3; i++) { const soll = i < z.saal ? 1 : 0; let x = saalton.gruppen[i]; if (!x && !soll) continue;
        if (!x) { const [L, R] = schleife(i), b = c.createBuffer(2, L.length, SR), q = k.merke(c.createBufferSource()), v = c.createGain(); b.copyToChannel(L, 0); b.copyToChannel(R, 1); q.buffer = b; q.loop = true; v.gain.value = 0; q.connect(v).connect(saalton.g); q.start(t + .02, random() * 5); x = saalton.gruppen[i] = { q, v }; }
        x.v.gain.setTargetAtTime(soll, t, .35); }
    }

    /* ----- Antrieb ----- */
    const LAUFSATZ = 'Der Stuhl läuft: 135 Schüsse in der Minute.';
    const tempoAus = h => h < .3 ? 0 : h > .9 ? W0 : W0 * (.32 + .68 * (h - .3) / .6);
    function wachen() { if (lauf) return; lauf = true; k.bild((t, d) => { const weiter = takt(min(d, .1)); if (!weiter) lauf = null; return weiter; }); }
    function werkAn() { z.ruheAb = 0; z.vZiel = 1; anwerfen(); brummen(k.jetzt, z.art === 'lauf' ? w.om(k.jetzt) : 0, .3); wachen(); }
    function fahren(ziel, tau) {                                   // der Riemen treibt mit ziel Umdrehungen je Sekunde
      const t = k.jetzt + .015; werkAn();
      if (z.art !== 'lauf') { z.art = 'lauf'; w.ab(z.phi, t); plan = z.phi; }
      steht = 0; w.tempo(t, ziel, tau); brummen(t, ziel, tau); wachen();
    }
    function bremsen(t = k.jetzt + .02) { if (z.art !== 'lauf' || steht) return; steht = w.halt(t); brummen(t, 0, .12); spiel(k, 'schleif', t, .16, .1, .8); z.ruheAb = steht + 2.5; }
    function ausrasten(t, satz) {                                  // Hebel springt aus der Rast, Riemen läuft auf die Losscheibe
      z.rastet = false; z.hZiel = 0; spiel(k, 'hebel', t, .55, .5, 1.04); spiel(k, 'riemen', t + .05, .4, .6); bremsen(t + .01); if (satz) sagen(satz); schalter();
    }
    function schalter() { E.hebel.setAttribute('aria-checked', z.rastet); E.wort.textContent = z.rastet ? 'Anhalten' : 'Einrücken'; }

    /* Alles, was bis kurz nach jetzt fällig wird, auf der Audio-Uhr planen */
    function planen() {
      const jetzt = k.jetzt, bis = jetzt + .14, pBis = w.phi(bis);
      for (let sicher = 0; sicher < 60; sicher++) {
        const i = floor(plan), f = plan - i; let nx = null; for (const e of PLAN) if (i + e[0] > plan + 1e-6) { nx = [i + e[0], e, i]; break; } if (!nx) nx = [i + 1, PLAN[0], i + 1];
        if (nx[0] > pBis) break; const t = max(jetzt + .002, w.wann(nx[0], jetzt - .05, bis)), [art, teil] = [nx[1][1], nx[1][2]]; plan = nx[0]; stoss(art, teil, nx[2], t, w.om(t));
        /* Der Schusswächter tastet nur jeden zweiten Schuss: Fehlt der Faden, schlägt er den Hebel heraus. */
        if (art === 'anschlag' && nx[2] - 1 >= START && seite(nx[2] - 1) < 0 && faden(nx[2] - 1) === null && z.rastet && !steht) { spiel(k, 'nocke', t + .03, .4, .4); const tt = t + .05; bremsen(tt); z.rastet = false; k.nach(max(0, tt - jetzt), () => { z.hZiel = 0; spiel(k, 'hebel', k.jetzt + .005, .6, .5); schalter(); sagen('Die Spule ist leer, der Schusswächter hat abgestellt. Leg eine neue Spule ein.'); E.spulen.classList.add('fehlt'); }); }
      }
    }
    function stoss(art, teil, i, t, om) {
      if (art === 'schaft') { const neu = teil === 3 ? i : i + 1, a = fach(neu) ^ fach(neu - 1); let c = 0; for (let q = 0; q < 8; q++) c += a >> q & 1; ereignis(k, art, t, om, 0, c, teil); }
      else ereignis(k, art, t, om, seite(i));
    }

    /* ----- Handbetrieb: Die Welle folgt dem Finger, jedes Teil klingt, wenn man es erreicht ----- */
    function handSatz() {
      const i = floor(z.phi), f = z.phi - i, leer = faden(i) === null;
      sagen(f < .08 || f > .92 ? 'Anschlag: Das Blatt drückt den Schussfaden an den Stoff.' : f < SCHLAG ? 'Das Fach ist offen: Ein Teil der Kette liegt oben, der andere unten.' : f < FANG + .02 ? (leer ? 'Der Schützen fliegt leer: Die Spule ist zu Ende.' : `Schuss: Der Schützen trägt den Faden nach ${seite(i) < 0 ? 'rechts' : 'links'}.`) : 'Die Schäfte wechseln, die Lade kommt nach vorn.');
    }
    function drehen(neu, om) {
      neu = max(neu, START - 14 + .01, n - 200); const alt = z.phi, t = k.jetzt + .004; if (neu === alt) return;
      if (neu > alt) { let q = alt, m = 0; while (m++ < 40) { const i = floor(q); let nx = null; for (const e of PLAN) if (i + e[0] > q + 1e-6) { nx = [i + e[0], e, i]; break; } if (!nx) nx = [i + 1, PLAN[0], i + 1]; if (nx[0] > neu) break; q = nx[0]; if (m < 16) stoss(nx[1][1], nx[1][2], nx[2], t + m * .004, om); } }
      else for (const [x] of [[FANG], [WECHSEL], [.13], [SCHLAG]]) if (floor(alt - x) > floor(neu - x)) spiel(k, x === SCHLAG ? 'holz' : 'schaft', t, .25, (random() - .5) * .6, .8);
      if (neu < alt) { const a = spulen[spulen.length - 1], i = floor(neu) + (neu - floor(neu) > SCHLAG ? 1 : 0); if (a.ab > i) { a.bis -= a.ab - i; a.ab = i; } }
      z.phi = neu; weben(neu); handSatz(); E.spulen.classList.toggle('fehlt', faden(floor(neu)) === null);
      E.rad.setAttribute('aria-valuenow', round(rest(neu, 1) * 360) % 360); E.rad.setAttribute('aria-valuetext', z.letzte);
    }
    function zurHand() { if (z.art === 'lauf') { const p = w.phi(k.hoerzeit); if (z.rastet) { z.rastet = false; spiel(k, 'hebel', k.jetzt + .005, .5, .5); schalter(); } z.hZiel = 0; z.phi = max(p, n); steht = 0; brummen(k.jetzt, 0, .1); z.ruheAb = k.jetzt + 1.5; } z.art = 'hand'; }

    /* ----- Ein Bild ----- */
    function takt(d) {
      const jetzt = k.jetzt, hoer = k.hoerzeit; let weiter = false;
      if (z.art === 'lauf') {
        planen(); const p = w.phi(hoer); if (p > z.phi) { z.phi = p; weben(p); } weiter = true;
        if (steht && hoer > steht + .01) { z.phi = w.phi(steht + 1); weben(z.phi); z.art = 'steht'; steht = 0; }
      }
      if (handhalten) handziel = max(handziel, z.phi + .12 * handhalten) * (handhalten > 0) + min(handziel, z.phi + .12 * handhalten) * (handhalten < 0);
      if (z.art === 'hand' && abs(handziel - z.phi) > .0004 && !z.griff) { const v = klemme((handziel - z.phi) * 9, -.75, .75); drehen(abs(handziel - z.phi) < .003 ? handziel : z.phi + v * d, abs(v)); weiter = true; }
      if (z.fahrt) { z.fahrt(d); weiter = true; }
      if (handhalten || z.griff) weiter = true;
      /* Hebel federt oder rastet */
      if (abs(z.hZiel - z.h) > .002) { z.h += (z.hZiel - z.h) * min(1, d * 22); weiter = true; } else z.h = z.hZiel;
      /* Transmission läuft an und aus */
      if (z.ruheAb && jetzt > z.ruheAb && z.vZiel) { z.vZiel = 0; brummen(jetzt, 0, .6); const alt = ton; ton = null; if (alt) for (const q of [alt.welle[2], alt.rad[2], alt.o]) q.stop(jetzt + 3.5); }
      z.vT += ((z.vZiel || 0) - z.vT) * min(1, d * 2.6); if (z.vT > .01) { const vor = z.wegT; z.wegT += z.vT * d * 1.05; weiter = true; if (floor(vor * 420 / 760) !== floor(z.wegT * 420 / 760)) spiel(k, 'riemen', jetzt + .005, .16 * z.vT, .6); }
      if (zuckt) { zuckt = abs(zuckt) < .3 ? 0 : -zuckt * .7; weiter = true; }
      malen(); return weiter;
    }

    /* ----- Einrückhebel ----- */
    {
      const e = E.hebel; let zug = null;
      e.addEventListener('pointerdown', x => {
        if (x.button) return; e.setPointerCapture(x.pointerId); zug = { x: x.clientX, h: z.h, weg: 0, rast: z.rastet || z.h > .9, b: e.clientWidth * .5 }; werkAn();
        if (zug.rast && z.art !== 'lauf') { z.rastet = true; fahren(W0, .13); }                    // Eingriff in die Vorführung: Der Hebel bleibt unter dem Finger
      });
      e.addEventListener('pointermove', x => {
        if (!zug) return; const dx = x.clientX - zug.x; zug.weg = max(zug.weg, abs(dx)); if (zug.weg < 6) return;
        const h = klemme(zug.h + dx / zug.b, 0, 1), alt = z.h; z.h = z.hZiel = h; wachen();
        if (h > .92 && !z.rastet) { z.rastet = true; spiel(k, 'hebel', k.jetzt + .005, .62, .5); fahren(W0, .1); sagen(LAUFSATZ); schalter(); }
        else if (h < .8 && z.rastet) { z.rastet = false; spiel(k, 'hebel', k.jetzt + .005, .3, .5, 1.2); schalter(); }
        if (!z.rastet) { const v = tempoAus(h); if (v && abs(v - (zug.v || 0)) > .06) { zug.v = v; fahren(v, .22); if (random() < .5) spiel(k, 'schleif', k.jetzt + .01, .1 + .12 * (1 - h), .6, .8 + h * .4); sagen(`Der Riemen schleift noch: etwa ${round(v * 6) * 10} Schüsse in der Minute. Zieh weiter, bis der Hebel einrastet.`); } else if (!v && zug.v !== 0 && z.art === 'lauf') { zug.v = 0; bremsen(); } }
      });
      const los = x => { if (!zug) return; const tipp = zug.weg < 6 && x.type === 'pointerup', war = zug.rast; zug = null; if (tipp) return um(war); if (!z.rastet) { z.hZiel = 0; if (z.art === 'lauf' && !steht) { spiel(k, 'riemen', k.jetzt + .01, .35, .6); bremsen(); sagen('Vor der Rast losgelassen: Der Riemen läuft zurück auf die Losscheibe.'); } z.ruheAb ||= k.jetzt + 2.5; } else z.hZiel = 1; wachen(); };
      e.addEventListener('pointerup', los); e.addEventListener('pointercancel', los);
      e.addEventListener('keydown', x => { const an = x.key === 'ArrowRight' || x.key === 'ArrowUp', ab = x.key === 'ArrowLeft' || x.key === 'ArrowDown'; if (x.key === 'Enter' || x.key === ' ') { x.preventDefault(); if (!x.repeat) um(z.rastet); } else if (an || ab) { x.preventDefault(); if (an !== z.rastet) um(z.rastet); } });
      e.addEventListener('click', x => { if (x.detail === 0) um(z.rastet); });
    }
    function um(an) { if (an) { ausrasten(k.jetzt + .005, 'Der Riemen läuft wieder leer, der Stuhl steht.'); z.ruheAb ||= k.jetzt + 2.5; wachen(); } else einruecken(); }
    function einruecken() { z.hZiel = 1; z.rastet = true; spiel(k, 'hebel', k.jetzt + .02, .62, .5); spiel(k, 'riemen', k.jetzt + .05, .4, .6); fahren(W0, .13); sagen(LAUFSATZ); schalter(); }

    /* ----- Handrad ----- */
    {
      const e = E.rad; let zug = null; const winkel = x => { const b = e.getBoundingClientRect(); return atan2(x.clientY - b.top - b.height / 2, x.clientX - b.left - b.width / 2) / TAU; };
      e.addEventListener('pointerdown', x => { if (x.button) return; e.setPointerCapture(x.pointerId); zurHand(); z.griff = true; handziel = z.phi; zug = { a: winkel(x), t: performance.now(), v: 0 }; wachen(); });
      e.addEventListener('pointermove', x => { if (!zug) return; const a = winkel(x), t = performance.now(); let da = a - zug.a; da -= round(da); if (abs(da) < .002) return; const v = abs(da) / max(.008, (t - zug.t) / 1000); zug.v += (min(v, 3) - zug.v) * .4; zug.a = a; zug.t = t; drehen(z.phi + da, max(.12, zug.v * .7)); handziel = z.phi; wachen(); });
      const los = () => { if (!zug) return; zug = null; z.griff = false; handziel = z.phi; }; e.addEventListener('pointerup', los); e.addEventListener('pointercancel', los);
      e.addEventListener('keydown', x => { const r = x.key === 'ArrowRight' || x.key === 'ArrowUp' || x.key === ' ' || x.key === 'Enter' ? 1 : x.key === 'ArrowLeft' || x.key === 'ArrowDown' ? -1 : 0; if (!r) return; x.preventDefault(); if (x.repeat) { handhalten = r; return; } zurHand(); handziel = z.phi + .14 * r; handhalten = r; wachen(); });
      const auf = () => { handhalten = 0; }; e.addEventListener('keyup', auf); e.addEventListener('blur', auf);
    }

    /* ----- Saal ----- */
    function saal(neu, still) {
      neu = klemme(neu, 0, 3); const alt = z.saal; z.saal = neu; const m = SAAL[neu]; E.saal.setAttribute('aria-valuenow', m); E.saal.setAttribute('aria-valuetext', m === 1 ? 'Ein Stuhl' : m + ' Stühle'); E.zahl.textContent = m === 1 ? '1 Stuhl' : m + ' Stühle'; E.marken.forEach((r, i) => r.setAttribute('fill', i < m ? IRON[0] : '#cfc3a6')); E.saalarm.setAttribute('transform', `rotate(${-24 + neu * 16} 48 105)`);
      if (still || alt === neu) return; werkAn(); spiel(k, 'hebel', k.jetzt + .005, .4, .6, 1.2); saalton_(neu > 0);
      z.ruheAb = neu || z.art === 'lauf' ? 0 : k.jetzt + 2;
      sagen(['Die anderen Stühle stehen wieder.', 'Zwei Nachbarstühle laufen mit, jeder in seinem eigenen Takt.', 'Acht Stühle: Die einzelnen Schläge verschwimmen.', '32 Stühle: Reden geht jetzt nicht mehr.'][neu]);
    }
    {
      const e = E.saal; let zug = null;
      e.addEventListener('pointerdown', x => { if (x.button) return; e.setPointerCapture(x.pointerId); zug = { x: x.clientX, s: z.saal, weg: 0 }; });
      e.addEventListener('pointermove', x => { if (!zug) return; const dx = x.clientX - zug.x; zug.weg = max(zug.weg, abs(dx)); if (zug.weg > 7) saal(round(zug.s + dx / (e.clientWidth * .2))); });
      const los = x => { if (!zug) return; const tipp = zug.weg <= 7 && x.type === 'pointerup'; zug = null; if (tipp) saal(z.saal > 2 ? 0 : z.saal + 1); }; e.addEventListener('pointerup', los); e.addEventListener('pointercancel', los);
      e.addEventListener('keydown', x => { const r = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[x.key]; if (r) { x.preventDefault(); saal(z.saal + r); } else if ((x.key === 'Enter' || x.key === ' ') && !x.repeat) { x.preventDefault(); saal(z.saal > 2 ? 0 : z.saal + 1); } });
    }

    /* ----- Muster und Garn ----- */
    const muster = {}, garne = [];
    for (const n in KARTEN) { const b = document.createElement('button'); b.type = 'button'; b.className = 'karte'; b.innerHTML = '<canvas width="144" height="72" aria-hidden="true"></canvas><span></span>'; b.lastChild.textContent = KARTEN[n].name; b.onclick = () => { if (n === 'eigen' && z.karte === 'eigen') return brett(!E.brett.hidden ? false : true); waehle(n); if (n === 'eigen') brett(true); else brett(false); }; E.karten.append(b); muster[n] = b; }
    GARN.forEach((G, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'spule'; b.setAttribute('aria-label', 'Spule ' + G[0]); b.innerHTML = SPULE(G); b.onclick = () => spule(i); E.spulen.append(b); garne.push(b); });
    function proben() { for (const n in muster) { const c = muster[n].firstChild.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.scale(1, 1); for (let i = 8; i >= 0; i--) maleReihe(c, 72 - (i + 1) * 9, KARTEN[n].bits[i & 7], KARTEN[n].bits[(i + 7) & 7], z.farbe, 9, 16, null); } }
    function waehle(n, still) {
      z.karte = n; for (const m in muster) { muster[m].classList.toggle('an', m === n); muster[m].setAttribute('aria-pressed', m === n); }
      vergessen(); if (!still) { spiel(k, 'holz', k.jetzt + .005, .5, -.4, .8); spiel(k, 'klinke', k.jetzt + .09, .4, -.5, .8); sagen(KARTEN[n].satz); } rasterMalen(); malenBald();
    }
    /* Fächer, die noch nicht begonnen haben, richten sich nach der neuen Karte. */
    function vergessen() { const ab = floor((z.art === 'lauf' ? max(plan, z.phi) : z.phi) + 1 - WECHSEL); for (const i of faecher.keys()) if (i > ab) faecher.delete(i); else if (i < ab - 40) faecher.delete(i); }
    function spule(i, still) {
      const laeuft = z.art === 'lauf' && !steht, p = floor(z.art === 'lauf' ? max(plan, z.phi) : z.phi), f = z.phi - floor(z.phi); let ab = laeuft ? p + 1 : f < SCHLAG ? p : f > FANG ? p + 1 : p; if (laeuft && rest(ab, 2)) ab++;   // im Lauf kommt der neue Schützen von links
      const war = faden(p); z.farbe = i; spulen = spulen.filter(a => a.ab < ab).slice(-3); spulen.push({ ab, bis: ab + VOLL, f: i }); E.spulen.classList.remove('fehlt'); farben();
      if (!still) { spiel(k, 'holz', k.jetzt + .005, .5, .2, 1.1); spiel(k, 'klinke', k.jetzt + .11, .35, .2, .8); sagen(laeuft ? `${GARN[i][0]}: Der nächste Schützen von links bringt die neue Farbe.` : war === null ? 'Neue Spule eingelegt. Rück den Riemen wieder ein.' : `Im Schützen liegt jetzt eine volle Spule ${GARN[i][0]}.`); }
      proben(); rasterMalen(); malenBald();
    }
    const farben = () => garne.forEach((b, i) => { b.classList.toggle('an', i === z.farbe); b.setAttribute('aria-pressed', i === z.farbe); });
    const malenBald = () => { if (!lauf) malen(); };

    /* ----- Musterkarte stecken: oben liegt der jüngste Schuss, so wie im Stoff ----- */
    const loecher = []; let fokus = 0;
    for (let q = 0; q < 64; q++) { const b = document.createElement('div'); b.className = 'loch'; b.setAttribute('role', 'checkbox'); b.tabIndex = q ? -1 : 0; b.setAttribute('aria-label', `Schuss ${8 - (q >> 3)}, Schaft ${(q & 7) + 1}`); b.innerHTML = '<i></i>'; E.raster.append(b); loecher.push(b); }
    function rasterMalen() { E.brett.style.setProperty('--schuss', GARN[z.farbe][1]); loecher.forEach((b, q) => { const an = KARTEN[z.karte].bits[7 - (q >> 3)] >> (q & 7) & 1; b.classList.toggle('an', !!an); b.setAttribute('aria-checked', !!an); }); }
    function setze(q, an) { const i = 7 - (q >> 3), bit = 1 << (q & 7), K = KARTEN; if (z.karte !== 'eigen') { K.eigen.bits = K[z.karte].bits.slice(); waehle('eigen', true); } if (!!(K.eigen.bits[i] & bit) === an) return; K.eigen.bits[i] ^= bit; vergessen(); spiel(k, 'stift', k.jetzt + .004, .5, -.4 + (q & 7) * .1, an ? 1 : .8); rasterMalen(); proben(); malenBald(); const alle = K.eigen.bits.reduce((a, b) => a | b), jede = K.eigen.bits.reduce((a, b) => a & b); sagen(!alle ? 'Ohne Stift hebt sich kein Faden, dann hält der Schuss nicht.' : jede === 255 ? 'Alle Fäden oben: Der Schuss liegt nur darunter und hält nicht.' : KARTEN.eigen.satz); }
    function brett(auf) { if (E.brett.hidden === !auf) return; E.brett.hidden = !auf; E.strang.setAttribute('aria-expanded', auf); muster.eigen.setAttribute('aria-expanded', auf); rasterMalen(); }
    E.strang.onclick = () => { const auf = E.brett.hidden; brett(auf); if (auf) { spiel(k, 'holz', k.jetzt + .005, .5, -.4, .8); sagen(KARTEN.eigen.satz); } }; $('.fertig').onclick = () => { brett(false); spiel(k, 'holz', k.jetzt + .005, .5, -.4, .9); muster[z.karte].focus({ preventScroll: true }); };
    {
      const e = E.raster; let an = null; const treffer = x => { const b = e.getBoundingClientRect(), a = floor((x.clientX - b.left) / b.width * 8), c = floor((x.clientY - b.top) / b.height * 8); return a < 0 || a > 7 || c < 0 || c > 7 ? -1 : c * 8 + a; };
      e.addEventListener('pointerdown', x => { if (x.button) return; const q = treffer(x); if (q < 0) return; e.setPointerCapture(x.pointerId); an = !loecher[q].classList.contains('an'); setze(q, an); });
      e.addEventListener('pointermove', x => { if (an === null) return; const q = treffer(x); if (q >= 0) setze(q, an); });
      for (const a of ['pointerup', 'pointercancel']) e.addEventListener(a, () => { an = null; });
      e.addEventListener('keydown', x => { const r = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 8, ArrowUp: -8 }[x.key]; if (r) { x.preventDefault(); const q = fokus + r; if (q < 0 || q > 63) return; loecher[fokus].tabIndex = -1; fokus = q; loecher[q].tabIndex = 0; loecher[q].focus(); } else if (x.key === ' ' || x.key === 'Enter') { x.preventDefault(); setze(fokus, !loecher[fokus].classList.contains('an')); } });
    }

    /* ----- Kettfäden reißen und knoten ----- */
    function kettfaden(j) { if (risse.has(j)) { risse.delete(j); spiel(k, 'knoten', k.jetzt + .005, .7, (j / N - .5)); sagen('Angeknotet. Der Faden bindet wieder mit.'); } else { risse.add(j); spiel(k, 'reiss', k.jetzt + .005, .7, (j / N - .5)); sagen('Ein Kettfaden ist gerissen. Im Stoff bleibt eine Gasse, bis du ihn wieder antippst.'); } ansage(j); malenBald(); }
    const ansage = j => { E.kette.setAttribute('aria-valuenow', j + 1); E.kette.setAttribute('aria-valuetext', `Kettfaden ${j + 1}, ${risse.has(j) ? 'gerissen' : 'ganz'}`); };
    E.kette.addEventListener('click', x => { const b = E.kette.getBoundingClientRect(); let j = klemme(floor((x.clientX - b.left) / b.width * N), 0, N - 1); for (const r of risse) if (abs(r - j) < 2.2) j = r; kettfaden(j); });
    E.kette.addEventListener('keydown', x => { const r = { ArrowRight: 1, ArrowLeft: -1 }[x.key]; if (r) { x.preventDefault(); z.zeiger = klemme((z.zeiger < 0 ? N / 2 : z.zeiger) + r, 0, N - 1); ansage(z.zeiger); malenBald(); } else if (x.key === 'Enter' || x.key === ' ') { x.preventDefault(); if (z.zeiger < 0) z.zeiger = N / 2; kettfaden(z.zeiger); } });
    E.kette.addEventListener('blur', () => { z.zeiger = -1; malenBald(); });

    /* ----- Vorführung ----- */
    const fahrt = (ziel, dauer) => new Promise(fertig => { const a = z.phi; let t = 0; z.art = 'hand'; handziel = z.phi; z.griff = true; z.fahrt = d => { t += d; const x = min(1, t / dauer), neu = a + (ziel - a) * x; drehen(neu, (ziel - a) / dauer); if (x >= 1) { z.fahrt = null; z.griff = false; handziel = z.phi; fertig(); } }; wachen(); });
    let gemerkt = null;
    async function vorfuehren() {
      gemerkt = [z.karte, z.farbe]; brett(false); risse.clear(); if (faden(floor(z.phi)) === null || spuleBei(floor(z.phi)).bis - z.phi < 40) spule(z.farbe, true);
      const i = floor(z.phi); await fahrt(i + 1.12, 1.4); await fahrt(i + 2.12, 3); await k.warte(.2);
      einruecken(); await k.warte(1.7); waehle('fischgrat'); await k.warte(.7); spule(z.farbe === 1 ? 2 : 1); await k.warte(4.6);
      ausrasten(k.jetzt + .005, 'Der Riemen läuft wieder leer, der Stuhl steht.'); await k.warte(1.5); const [a, b] = gemerkt; gemerkt = null; waehle(a, true); spule(b, true); sagen(GRUND);
    }
    let ziel = null; for (const a of ['pointerdown', 'keydown']) buehne.addEventListener(a, x => { ziel = x.target; }, true);
    function ruhe({ eingriff } = {}) {
      const amHebel = eingriff && E.hebel.contains(ziel), amSaal = eingriff && E.saal.contains(ziel);
      if (z.art === 'lauf') { z.phi = max(z.phi, n); steht = 0; } z.art = 'steht'; z.fahrt = null; z.griff = false; handhalten = 0; handziel = z.phi; lauf = null; ton = saalton = null; z.vZiel = z.vT = 0; z.ruheAb = 0; plan = z.phi; zuckt = 0;
      if (!amHebel) { z.h = z.hZiel = 0; z.rastet = false; } else z.h = z.hZiel = z.rastet ? 1 : z.h;
      if (!amSaal) saal(0, true); if (gemerkt) { const [a, b] = gemerkt; gemerkt = null; waehle(a, true); spule(b, true); }
      schalter(); if (!eingriff) sagen(faden(floor(z.phi)) === null ? 'Die Spule ist leer. Leg eine neue ein.' : GRUND); malen();
    }

    saal(0, true); farben(); proben(); waehle('koeper', true); schalter(); sagen(GRUND); ansage(0); weben(z.phi);
    new ResizeObserver(messen).observe(innen);
    const sicht = new IntersectionObserver(x => { if (x[0].isIntersecting) { sicht.disconnect(); vorrechnen(); } }, { rootMargin: '300px' }); sicht.observe(innen);
    return { vorfuehren, ruhe };
  }

  Museum.exponat({
    id: 'webstuhl', name: 'Mechanischer Webstuhl',
    zeit: 'In Webereien vom 19. bis weit ins 20. Jahrhundert',
    bedienung: 'Zieh den Hebel nach rechts, bis er einrastet, oder dreh das Handrad und sieh dir jeden Schuss einzeln an. Such dir Muster und Garn aus, steck eine eigene Musterkarte und hol mit dem kleinen Hebel den ganzen Saal dazu.',
    schild: { was: 'Er schießt Faden für Faden quer durch die gespannte Kette und schlägt jeden fest, so wächst der Stoff. Eine Weberin oder ein Weber versorgte meist vier bis sechs Stühle zugleich, knotete gerissene Fäden an und legte neue Spulen ein. Reden ging im Lärm nicht: In Lancashire las man von den Lippen, in den Jutefabriken von Dundee sprach man mit den Fingern, und ein Tippen ans Kinn hieß, der Vorarbeiter kommt.', ende: 'Der Schützen ist schwer und muss bei jedem Schuss beschleunigt und wieder gebremst werden. Baumwollstühle kamen im 19. Jahrhundert so auf 120 bis 150 Schuss in der Minute, eine Luftdüsenmaschine aus dem Jahr 2000 schafft bis zu 1000. Ab 1953 kamen Maschinen ohne Schützen in die Fabriken, doch weltweit zählte man Anfang des 21. Jahrhunderts noch rund vier Millionen von der alten Art.', klang: 'In jedem Schuss stecken drei Stöße: Der Schlagstock trifft den Schützen, der Kasten gegenüber fängt ihn ab, dann stößt die Lade den Faden an den Stoff. Am lautesten ist der Schlag auf den Schützen, und weil der hin und her fliegt, knallt es abwechselnd links und rechts. In Websälen maß man um die 100 Dezibel, gleichmäßig laut vom tiefen Rumpeln bis zum hellen Klappern. Viele, die dort lange arbeiteten, wurden schwerhörig.' },
    quellen: [
      { titel: 'Meyers Konversations-Lexikon 1888: Weben, mit mechanischen Webstühlen (Wikisource)', url: 'https://de.wikisource.org/wiki/MKL1888:Weben' },
      { titel: 'Thomas Roberts: Tappet and Dobby Looms, Zeitkreis der Bewegungen, Schützenschlag und Schusswächter (Project Gutenberg)', url: 'https://www.gutenberg.org/ebooks/33176' },
      { titel: 'El-Dakhakhny, Noweir, Kamel 1975: Study of Some Parameters Affecting Noise Level in Textile Spinning and Weaving Mills, mit Oktavspektren aus fünf Websälen', url: 'https://stacks.cdc.gov/view/cdc/184049/cdc_184049_DS1.pdf' },
      { titel: 'Institut für Arbeitsschutz der DGUV: Lärmminderung von Webmaschinen, Projekt 4075', url: 'https://www.dguv.de/ifa/forschung/projektverzeichnis/bia_4075.jsp' },
      { titel: 'Science Museum Group: Lancashire Loom, mit Mee-maw, dem Lippenlesen im Websaal', url: 'https://collection.sciencemuseumgroup.org.uk/objects/co8404973/lancashire-loom' },
      { titel: 'Thames Festival Trust: Lily Thomson, Weberin in Dundee ab 1954, erzählt', url: 'https://thamesfestivaltrust.org/read-watch-listen/oral-history-lily-thomson/' },
      { titel: 'TextilTechnikum Mönchengladbach: The Development of Textile Technology', url: 'https://artsandculture.google.com/story/GwVBktufFk01IQ' },
      { titel: 'Encyclopedia.com: Weaving Machinery, mit der ersten Projektilmaschine von 1953', url: 'https://encyclopedia.com/fashion/encyclopedias-almanacs-transcripts-and-maps/weaving-machinery' },
      { titel: 'Wikipedia: Webmaschine, mit den weltweiten Zahlen', url: 'https://de.wikipedia.org/wiki/Webmaschine' }
    ],
    mini: MINI,
    probe(k, t) {
      const w = werk(), bits = KARTEN.koeper.bits, dauer = 2.75; spiel(k, 'hebel', t, .6, .5); w.ab(.05, t); w.tempo(t + .02, W0, .05);
      for (const [art, f, v] of [['braun', 90, .06], ['rosa', 430, .12]]) { const q = k.rauschen(art), b = k.ctx.createBiquadFilter(), g = k.ctx.createGain(); b.type = 'bandpass'; b.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .3); g.gain.setValueAtTime(v, t + dauer - .25); g.gain.linearRampToValueAtTime(0, t + dauer + .1); q.connect(b).connect(g).connect(k.aus); q.start(t); q.stop(t + dauer + .15); }
      for (let i = 0; i < 8; i++) for (const [f, art, teil] of PLAN) { const ph = i + f; if (ph <= .05) continue; const te = w.wann(ph, t, t + 6); if (te > t + dauer - .06) return dauer; ereignis(k, art, te, w.om(te), i % 2 ? 1 : -1, 4, teil); }
      return dauer;
    },
    aufbau
  });
})();
