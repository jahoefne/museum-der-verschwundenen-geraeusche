/* Nebelhorn: Diaphon mit Trichter, Luftkessel und Uhrwerk. Erst Luft und Klang, dann die Zeichnung, dann die Bedienung. */
(() => {
  'use strict';

  const TAU = Math.PI * 2, klemm = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), weich = x => { x = klemm(x); return x * x * (3 - 2 * x); }, misch = (a, b, x) => a + (b - a) * x;
  const VOLL = 2.4, SCHALL = 340, WEIT = 1200;                       // bar, m/s, Meter bis zum Schiff

  /* ---------- Luft und Kolben ----------
     Zwei Ventile: Die Motorluft treibt den Kolben, die Sprechluft macht den Ton. Beim Schließen fällt die Motorluft zuerst,
     der Kolben wird langsamer, während noch Sprechluft durch die Schlitze strömt. Das ist der Grunzer. */
  const neueLuft = p => ({ p, hebel: 0, traege: 0, pm: 0, ps: 0, a: 0, f: 62, an: false });
  function atmen(l, dt) {
    for (let rest = dt; rest > 0; rest -= .004) {
      const h = Math.min(.004, rest), geh = (x, ziel, tau) => x + (ziel - x) * Math.min(1, h / tau);
      l.traege = l.hebel > l.traege ? geh(l.traege, l.hebel, .03) : Math.max(l.hebel, l.traege - h / .66);   // das große Ventil schließt träge
      const mz = l.p * weich((l.hebel - .18) / .55), sz = l.p * weich((l.traege - .04) / .8);
      l.pm = geh(l.pm, mz, mz > l.pm ? .05 : .03); l.ps = geh(l.ps, sz, sz > l.ps ? .05 : .04);
      const treibt = l.an = l.pm > (l.an ? .55 : .75);                  // darunter bleibt der Kolben stecken
      l.f = treibt ? geh(l.f, 180 * (.8 + .2 * Math.min(1.05, l.pm / 2.3)), .075) : geh(l.f, l.ps > .05 ? 93 : 62, .13);
      l.a = treibt ? geh(l.a, weich((l.pm - .1) / .8), .085) : geh(l.a, 0, .8);
      l.p = Math.max(0, l.p - .3 * (l.ps / VOLL) * h);
    }
  }
  /* Was davon zu hören ist: Anteile der drei gerechneten Schichten, Pegel, Rauschen, Tempo. */
  function hoerbar(l) {
    const q = klemm(l.ps / VOLL), v = weich((q - .5) / .42), w = 1 - weich((q - .12) / .35);
    return { voll: v, weich: w, mitte: (1 - v) * (1 - w), pegel: Math.pow(q, .55) * l.a * Math.min(1.9, 180 / l.f), hauch: Math.pow(q, .8) * (1 - .72 * l.a), rate: l.f / 180 };
  }

  /* Eine Schleife aus dem Kolbenweg gerechnet: 90 Hübe je Sekunde, je Hub stehen die Schlitze zweimal übereinander, also 180 Luftstöße.
     Großer Hub: kurze harte Stöße. Kleiner Hub: Die Schlitze schließen nie ganz, der Ton bleibt weich. */
  const lager = new WeakMap(), SR = 32000;
  function schicht(hub, breite, rauh) {
    const sr = SR, huebe = 170, n = Math.round(huebe / 90 * sr), d = new Float32Array(n), fein = 4;
    const rand = () => Math.random() * 2 - 1, zeit = Array.from({ length: huebe }, () => rand() * .03), kraft = Array.from({ length: huebe }, () => 1 + rand() * .035);
    const luft = Float32Array.from({ length: n }, rand); let mittel = 0, vor = 0, t1 = 0, r1 = 0;
    for (let runde = 0; runde < 2; runde++) for (let i = 0; i < n; i++) {
      let s = 0;
      for (let j = 0; j < fein; j++) {
        const u = (i + j / fein) / n * huebe, z = Math.floor(u), b = u - z, z2 = (z + 1) % huebe, m = weich(b);
        const x = hub * misch(kraft[z], kraft[z2], m) * Math.sin(TAU * b + misch(zeit[z], zeit[z2], m)) - .016;
        s += Math.max(0, 1 - Math.abs(x) / breite);
      }
      s /= fein; r1 += .7 * (luft[i] - r1);
      t1 += .5 * (s * (1 + r1 * rauh) - t1);                          // Schlitzkanten sind nicht unendlich scharf
      const y = t1 + (t1 - vor) * sr / 5200; vor = t1;                // der Trichter strahlt Änderungen stärker ab
      if (runde) { d[i] = y; mittel += y / n; }
    }
    let q = 0; for (let i = 0; i < n; i++) { d[i] -= mittel; q += d[i] * d[i]; }
    q = .2 / Math.sqrt(q / n); for (let i = 0; i < n; i++) d[i] *= q;
    const b = new AudioBuffer({ length: n, sampleRate: sr, numberOfChannels: 1 }); b.copyToChannel(d, 0); return b;
  }
  /* Echo über Wasser: drei verschmierte Rückwürfe und eine dünne Fahne, Höhen verlieren sich mit der Zeit. */
  function raumecho(ctx) {
    const sr = ctx.sampleRate, n = Math.floor(sr * 3.4), b = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let y = 0, q = 0;
      const wurf = [[.62 + c * .03, .035, 1], [1.24 - c * .04, .07, .62], [2.15 + c * .05, .12, .36]];
      for (let i = 0; i < n; i++) {
        const t = i / sr; let h = .05 * Math.exp(-t * 1.5) * weich(t / .3);
        for (const [m, w, p] of wurf) { const x = (t - m) / w; if (x > -3 && x < 5) h += p * (x < 0 ? Math.exp(-x * x * 3) : Math.exp(-x * 1.3)); }
        y += misch(.32, .1, klemm(t / 2.5)) * (Math.random() * 2 - 1 - y); d[i] = y * h * weich((n - i) / (sr * .3)); q += d[i] * d[i];
      }
      q = 1 / Math.sqrt(q); for (let i = 0; i < n; i++) d[i] *= q;
    }
    return b;
  }
  let schichten = null;
  const kolbenton = () => schichten ||= { voll: schicht(1.75, .62, .5), mitte: schicht(1.15, .72, .7), weich: schicht(.62, .95, 1.1) };
  const echoVon = ctx => lager.get(ctx) || lager.set(ctx, raumecho(ctx)).get(ctx);

  const knoten = (k, art, werte = {}) => { const n = k.ctx['create' + art](); for (const w in werte) if (n[w] instanceof AudioParam) n[w].value = werte[w]; else n[w] = werte[w]; return n; };
  const kette = (...n) => { n.reduce((a, b) => (a.connect(b), b)); return n[0]; };
  const filter = (k, type, frequency, Q = .7, gain = 0) => knoten(k, 'BiquadFilter', { type, frequency, Q, gain });
  const schleife = (k, buffer, t) => { const q = k.merke(knoten(k, 'BufferSource', { buffer, loop: true })); q.start(t, Math.random() * buffer.duration); return q; };

  /* Der Weg vom Horn zum Ohr: Laufzeit, Höhenverlust, Pegel, Echo. Zwei Verzögerer im Wechsel, damit eine Bootsfahrt nicht leiert. */
  function strecke(k) {
    const ein = knoten(k, 'Gain'), tief = filter(k, 'lowpass', 9000, .4), weg = knoten(k, 'Gain'), a = k.ctx.createDelay(5), b = k.ctx.createDelay(5), ga = knoten(k, 'Gain', { gain: 1 }), gb = knoten(k, 'Gain', { gain: 0 });
    const echo = knoten(k, 'Convolver', { normalize: false, buffer: echoVon(k.ctx) }), ge = knoten(k, 'Gain', { gain: .1 }), nah = knoten(k, 'Gain');
    ein.connect(tief).connect(weg); weg.connect(a).connect(ga).connect(k.aus); weg.connect(b).connect(gb).connect(k.aus);
    ga.connect(echo); gb.connect(echo); kette(echo, filter(k, 'highpass', 140), ge, k.aus); nah.connect(k.aus);
    const s = { ein, nah, echo, aus: k.aus, m: -1, frei: 0, seite: 0 };
    s.auf = (m, nebel, t, sofort) => {
      const x = m / WEIT, stell = (p, v) => sofort ? p.setValueAtTime(v, t) : p.setTargetAtTime(v, t, .06);
      stell(tief.frequency, (8200 * Math.exp(-m / 330) + 900) * (1 - .3 * nebel * x)); stell(weg.gain, misch(1, .3, Math.pow(x, .5))); stell(ge.gain, misch(.085, .5, Math.pow(x, .7))); stell(nah.gain, misch(1, .1, Math.pow(x, .35)));
      if (sofort || (Math.abs(m - s.m) > 3 && t >= s.frei)) {
        const an = s.seite ? [a, ga, gb] : [b, gb, ga]; s.seite ^= 1; s.m = m; s.frei = t + .1;
        an[0].delayTime.setValueAtTime(m < 25 ? 0 : m / SCHALL, t);
        if (sofort) { an[1].gain.setValueAtTime(1, t); an[2].gain.setValueAtTime(0, t); } else { an[1].gain.setTargetAtTime(1, t, .02); an[2].gain.setTargetAtTime(0, t, .02); }
      }
    };
    return s;
  }

  /* Die Stimme des Horns: drei Schichten, überblendet nach Druck, dazu Luftrauschen, alles durch die Resonanzen des Trichters. */
  function stimme(k, ziel, t) {
    const v = kolbenton(), g = {}, q = {}, summe = knoten(k, 'Gain'), pegel = knoten(k, 'Gain', { gain: 0 }), hauch = knoten(k, 'Gain', { gain: 0 }), wind = k.rauschen('weiss');
    for (const s of ['voll', 'mitte', 'weich']) { q[s] = schleife(k, v[s], t); g[s] = knoten(k, 'Gain', { gain: 0 }); q[s].connect(g[s]).connect(summe); }
    const kurve = new Float32Array(513); for (let i = 0; i < 513; i++) kurve[i] = Math.tanh((i / 256 - 1) * 1.5) / Math.tanh(1.5);
    kette(summe, pegel, filter(k, 'highpass', 78, .8), filter(k, 'peaking', 185, 1.1, 3), filter(k, 'peaking', 365, 1.6, 4), filter(k, 'peaking', 560, 2, 5), filter(k, 'peaking', 1080, 1.8, 5), filter(k, 'lowpass', 2900, .5), knoten(k, 'WaveShaper', { curve: kurve, oversample: '2x' }), filter(k, 'lowpass', 5200, .6), knoten(k, 'Gain', { gain: .56 }), ziel);
    kette(wind, filter(k, 'bandpass', 1300, .55), filter(k, 'peaking', 640, 1.5, 6), hauch, filter(k, 'lowpass', 4200, .5), ziel); wind.start(t, Math.random() * 3);
    return {
      stelle(l, t, rampe) {
        const h = hoerbar(l), setze = (p, x) => rampe ? p.linearRampToValueAtTime(x, t) : p.setTargetAtTime(x, t, .014);
        for (const s in g) { setze(g[s].gain, h[s]); setze(q[s].playbackRate, h.rate * (1 + .0035 * Math.sin(t * 9.1) * Math.sin(t * 3.7))); }
        setze(pegel.gain, h.pegel * .95); setze(hauch.gain, h.hauch * .11);
      },
      ende(t) { for (const x of [...Object.values(q), wind]) x.stop(t); }
    };
  }

  /* Ein anderer Rufer: das Typhon eines Schiffs, tiefer und runder, mit eigenem Weg zum Ohr. */
  function schiffshorn(k, s, t, dauer, meter) {
    const x = klemm(meter / WEIT), an = t + meter / SCHALL, g = knoten(k, 'Gain', { gain: 0 }), mix = knoten(k, 'Gain', { gain: misch(1.5, .5, Math.pow(x, .6)) }), senden = knoten(k, 'Gain', { gain: misch(.5, 1.4, x) });
    for (const [art, rate, p] of [['voll', .583, .5], ['mitte', .5865, .5], ['mitte', .735, .28]]) {
      const q = schleife(k, kolbenton()[art], an), h = knoten(k, 'Gain', { gain: p }); q.playbackRate.setValueAtTime(rate * .86, an); q.playbackRate.setTargetAtTime(rate, an, .09); q.playbackRate.setTargetAtTime(rate * .9, an + dauer, .16); q.stop(an + dauer + 1.4); q.connect(h).connect(g);
    }
    g.gain.setValueAtTime(0, an); g.gain.linearRampToValueAtTime(.8, an + .22); g.gain.linearRampToValueAtTime(1, an + .9); g.gain.setTargetAtTime(0, an + dauer, .12);
    kette(g, filter(k, 'highpass', 70), filter(k, 'peaking', 330, 1.3, 6), filter(k, 'peaking', 700, 1.6, 4), filter(k, 'lowpass', misch(3000, 1000, Math.pow(x, .6)), .5), mix, s.aus); mix.connect(senden).connect(s.echo);
    return an;
  }

  /* Kleine Mechanik: Hebel, Ventil, Kompressor, Uhrwerk, Wasser. */
  const zufall = (a, b) => a + Math.random() * (b - a);
  const geraeusch = {
    hebel(k, z, t, p = 1) { k.stoss({ t, dauer: .012, freq: zufall(1700, 2100), pegel: .22 * p, ziel: z }); k.koerper({ t, pegel: .16 * p, ziel: z, streuung: .03, moden: [[318, .6, .1], [742, .5, .07], [1630, .3, .045]] }); },
    ventil(k, z, t, p = 1) { k.stoss({ t, dauer: .05, freq: 210, typ: 'lowpass', pegel: .5 * p, ziel: z }); k.koerper({ t: t + .004, pegel: .22 * p, ziel: z, streuung: .03, moden: [[142, .8, .16], [455, .5, .1], [1210, .3, .06]] }); },
    hub(k, z, t, p, last) {
      const v = p * zufall(.85, 1.1);
      k.stoss({ t, dauer: .11, freq: zufall(620, 760), bis: 1100, q: .8, pegel: (last ? .1 : .035) * v, an: .02, art: 'rosa', ziel: z });
      k.stoss({ t: t + .115, dauer: .05, freq: last ? 125 : 95, typ: 'lowpass', pegel: (last ? .5 : .2) * v, an: .004, ziel: z });
      k.koerper({ t: t + .12, pegel: (last ? .075 : .04) * v, ziel: z, streuung: .02, moden: [[236, .7, .07], [905, .5, .04], [2140, .3, .022]] });
    },
    abblasen(k, z, t) { k.stoss({ t, dauer: .42, freq: 2600, bis: 1100, q: .7, pegel: .12, an: .008, ziel: z }); geraeusch.hebel(k, z, t, .5); },
    tick(k, z, t, hoch) { k.stoss({ t, dauer: .005, freq: hoch ? 3300 : 2600, q: 3, pegel: .1 * zufall(.8, 1.1), ziel: z }); k.koerper({ t, pegel: .028, ziel: z, streuung: .02, moden: [[hoch ? 1460 : 1210, .6, .03], [2890, .3, .02]] }); },
    ruder(k, z, t, p) { k.stoss({ t, dauer: .16, freq: zufall(480, 700), bis: zufall(900, 1300), q: 1.1, pegel: .13 * p, an: .03, art: 'rosa', ziel: z }); k.stoss({ t: t + .1, dauer: .09, freq: zufall(1100, 1500), bis: 600, q: 2, pegel: .06 * p, an: .01, ziel: z }); },
    blech(k, z, t) { k.stoss({ t, dauer: .01, freq: 2400, pegel: .16, ziel: z }); k.koerper({ t, pegel: .1, ziel: z, streuung: .02, moden: [[690, .6, .16], [1512, .5, .12], [2475, .3, .08]] }); }
  };

  /* ---------- Kennungen: Umlauf 30 Sekunden, [Beginn, Dauer] ---------- */
  const UMLAUF = 30;
  const SCHEIBEN = [
    { name: 'Darßer Ort', nocken: [[0, 3], [4, 1], [6, 1]], sagt: 'Darßer Ort: lang, kurz, kurz, das Morsezeichen D.' },
    { name: 'Sassnitz', nocken: [[0, 2.5], [10, 2.5], [20, 2.5]], sagt: 'Sassnitz: alle 10 Sekunden ein Ton.' },
    { name: 'Portland Bill', nocken: [[0, 3.5]], sagt: 'Portland Bill: ein Ton alle 30 Sekunden.' }
  ];

  /* ---------- Zeichnung ---------- */
  const F = { rot: '#c8432c', rotTief: '#9a2e1e', rotHell: '#dd6348', rotLicht: '#f0a088', gruen: '#2f6153', gruenTief: '#22493f', gruenHell: '#437b6b', gruenLicht: '#86b3a4', eisen: '#2c343a', eisenTief: '#1c2226', eisenHell: '#434e56', eisenLicht: '#76838c', messing: '#cb9b3e', messingTief: '#99702a', messingHell: '#ebc874', creme: '#f3ebd7', cremeTief: '#d8ccb0', holz: '#7f4628', holzTief: '#5d301a', holzHell: '#9c5d3c' };
  const r1 = x => Math.round(x * 10) / 10;
  const rand = (x, y, b, h, r, f, z = '') => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(b)}" height="${r1(h)}" rx="${r}" fill="${f}" ${z}/>`;
  const kreis = (x, y, r, f, z = '') => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="${f}" ${z}/>`;
  const oval = (x, y, a, b, f, z = '') => `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(a)}" ry="${r1(b)}" fill="${f}" ${z}/>`;
  const weg = (d, f, z = '') => `<path d="${d}" fill="${f}" ${z}/>`;
  const schraube = (x, y, r = 2.6) => kreis(x, y, r, F.eisenLicht) + kreis(x + .5, y + .6, r * .62, F.eisen);

  /* Der Trichter liegt auf der x-Achse, Hals bei 0, Mündung bei 400. */
  const LANG = 400, radius = x => 14 * Math.exp(x * .00488) + 25 * Math.pow(x / LANG, 7);
  const profil = (a, b, von = 0, bis = LANG) => { const o = [], u = []; for (let i = 0; i <= 26; i++) { const x = misch(von, bis, i / 26), r = radius(x); o.push(r1(x) + ' ' + r1(r * a)); u.unshift(r1(x) + ' ' + r1(r * b)); } return `M${o.join('L')}L${u.join('L')}Z`; };
  const ring = (x, dick, ueber) => { const r = radius(x) + ueber, s = radius(x + dick) + ueber; return `M${x} ${r1(-r)}A${r1(r * .34)} ${r1(r)} 0 0 0 ${x} ${r1(r)}L${x + dick} ${r1(s)}A${r1(s * .34)} ${r1(s)} 0 0 1 ${x + dick} ${r1(-s)}Z`; };
  function trichter(id, fein = true) {
    const flansch = x => {
      const r = radius(x) + 5, d = 8;
      return `<clipPath id="${id}fuge${x}"><path d="${profil(-.985, .985, x - 60, x + 40)}"/></clipPath><g clip-path="url(#${id}fuge${x})">${weg(ring(x + d, 5, 1), '#a83320')}</g><clipPath id="${id}ring${x}"><path d="${ring(x, d, 5)}"/></clipPath>` + weg(ring(x, d, 5), '#d5543b') + `<g clip-path="url(#${id}ring${x})">${rand(x - r, r * .3, r + 20, r, 0, F.rotTief)}${rand(x - r, -r - 2, r + 20, r * .42, 0, '#e8765c')}</g>` + `<g clip-path="url(#${id}fuge${x})">${weg(ring(x, 2, 5), F.rotLicht, 'opacity=".55"')}</g>`
        + (fein ? [-.7, -.35, 0, .35, .7].map(w => schraube(x + d / 2 + .5 - r * .34 * Math.sqrt(1 - w * w), w * r, 2)).join('') : '');
    };
    return `<clipPath id="${id}schlund"><ellipse cx="403" cy="0" rx="37" ry="114"/></clipPath>
      ${weg(profil(-1, 1), F.rot)}${weg(profil(.34, 1), F.rotTief)}${weg(profil(.34, .52), '#b13a26')}${weg(profil(-.86, -.5), F.rotHell)}${weg(profil(-.76, -.7, 20, 380), F.rotLicht)}
      ${[96, 206, 306].map(flansch).join('')}
      ${oval(400, 0, 43, 124, F.rotTief)}${oval(399, -1.5, 42, 122.5, F.rotHell)}${oval(403, 0, 37, 114, '#8d2a1b')}
      <g clip-path="url(#${id}schlund)">${oval(392, -7, 37, 108, '#6b1c11')}${oval(383, -6, 29, 84, '#4a120a')}${oval(372, -4, 20, 57, '#2c0a06')}${oval(362, -2, 11, 31, '#140403')}
      ${fein ? weg('M372 -114C352 -60 352 60 372 114L377 114C358 60 358 -60 377 -114Z', '#7f2517', 'opacity=".8"') : ''}</g>`;
  }
  /* Kopf des Horns: Gehäuse mit Schauglas auf den geschlitzten Kolben. */
  function kopf(id, fein = true) {
    return `${rand(-104, -26, 22, 54, 5, F.eisenTief)}${rand(-104, -26, 22, 20, 5, F.eisenHell)}
      <clipPath id="${id}kopf"><rect x="-88" y="-38" width="92" height="76" rx="7"/></clipPath>
      ${rand(-88, -38, 92, 76, 7, F.eisen)}<g clip-path="url(#${id}kopf)">${rand(-88, 16, 92, 24, 0, F.eisenTief)}${rand(-88, -38, 92, 9, 0, F.eisenHell)}${rand(-88, -38, 92, 2.5, 0, F.eisenLicht)}</g>
      ${rand(0, -45, 12, 90, 3, F.eisen)}${rand(0, -45, 12, 26, 3, F.eisenHell)}${rand(0, -45, 2.5, 90, 1, F.eisenLicht)}${fein ? [-36, -14, 14, 36].map(y => schraube(6.5, y, 2.6)).join('') : ''}
      ${kreis(-43, 0, 27, F.messingTief)}${kreis(-44, -1, 25.5, F.messing)}${weg('M-68 -6A25 25 0 0 1 -34 -24L-36 -20A21 21 0 0 0 -64 -4Z', F.messingHell)}
      <clipPath id="${id}glas"><circle cx="-43" cy="0" r="19.5"/></clipPath>
      ${kreis(-43, 0, 19.5, '#14191c')}<g clip-path="url(#${id}glas)"><g class="kolben geist" opacity="0">${[-90, -76, -62, -48, -34, -20, -6].map(x => rand(x, -13, 7, 26, 2, F.messing)).join('')}</g><g class="kolben">${[-90, -76, -62, -48, -34, -20, -6].map(x => rand(x, -13, 7, 26, 2, F.messingHell)).join('')}</g>${rand(-66, -21, 48, 8, 0, F.eisenHell)}${rand(-66, 13, 48, 8, 0, F.eisen)}${fein ? weg('M-60 -4L-46 -18H-38L-62 8Z', '#fff', 'opacity=".22"') : ''}</g>`;
  }

  function kessel(id, x, y, b, h, boden, fein = true) {
    const r = Math.min(46, h * .3), baender = b > 200 ? [.2, .5, .8] : [.14, .86];
    return `${[.17, .83].map(p => weg(`M${r1(x + b * p - 20)} ${y + h - 26}H${r1(x + b * p + 20)}L${r1(x + b * p + 26)} ${boden}H${r1(x + b * p - 26)}Z`, F.eisen) + weg(`M${r1(x + b * p + 8)} ${y + h - 26}H${r1(x + b * p + 20)}L${r1(x + b * p + 26)} ${boden}H${r1(x + b * p + 12)}Z`, F.eisenTief)).join('')}
      <clipPath id="${id}kessel"><rect x="${x}" y="${y}" width="${b}" height="${h}" rx="${r}"/></clipPath>
      ${rand(x, y, b, h, r, F.gruen)}<g clip-path="url(#${id}kessel)">${rand(x, y, b, h * .2, 0, F.gruenHell)}${rand(x, y + 2, b, 3, 0, F.gruenLicht)}${rand(x, y + h * .7, b, h * .3, 0, F.gruenTief)}${weg(`M${x + b - 24} ${y}Q${x + b - 4} ${y + h / 2} ${x + b - 24} ${y + h}H${x + b}V${y}Z`, F.gruenTief)}
      ${baender.map(p => { const m = x + b * p; return rand(m - 6, y, 12, h, 0, '#29564a') + rand(m - 6, y, 2.5, h, 0, F.gruenHell) + (fein ? Array.from({ length: Math.floor(h / 15) }, (_, i) => kreis(m + 1, y + 10 + i * 15, 2, i * 15 < h * .6 ? F.gruenLicht : F.gruenHell)).join('') : ''); }).join('')}</g>`;
  }
  const winkel = p => -135 + 270 * klemm(p, 0, 3) / 3;
  function manometer(x, y, r) {
    let s = kreis(x + 2, y + 3, r, F.gruenTief) + kreis(x, y, r, F.messingTief) + kreis(x - .8, y - 1, r - 1.5, F.messing) + weg(`M${x - r + 2} ${y}A${r - 2} ${r - 2} 0 0 1 ${x} ${y - r + 2}V${y - r + 5}A${r - 5} ${r - 5} 0 0 0 ${x - r + 5} ${y}Z`, F.messingHell) + kreis(x, y, r - 6, F.creme) + weg(`M${x - r + 6} ${y}A${r - 6} ${r - 6} 0 0 1 ${x + (r - 6) * .7} ${y - (r - 6) * .714}L${x + (r - 10) * .7} ${y - (r - 10) * .714 + 3}A${r - 9} ${r - 9} 0 0 0 ${x - r + 9} ${y + 2}Z`, F.cremeTief);
    const am = (p, q) => { const w = winkel(p) * Math.PI / 180; return [r1(x + Math.sin(w) * q), r1(y - Math.cos(w) * q)]; };
    for (let p = 0; p <= 12; p++) s += `<rect x="${x - (p % 4 ? .8 : 1.4)}" y="${y - r + 9}" width="${p % 4 ? 1.6 : 2.8}" height="${p % 4 ? 5 : 8}" fill="#1b1712" transform="rotate(${winkel(p / 4)} ${x} ${y})"/>`;
    const [ax, ay] = am(2.4, r - 8), [bx, by] = am(3, r - 8), [cx, cy] = am(3, r - 12), [dx, dy] = am(2.4, r - 12);
    s += weg(`M${ax} ${ay}A${r - 8} ${r - 8} 0 0 1 ${bx} ${by}L${cx} ${cy}A${r - 12} ${r - 12} 0 0 0 ${dx} ${dy}Z`, F.rot);
    for (let p = 0; p <= 3; p++) { const [tx, ty] = am(p, r - 24); s += `<text x="${tx}" y="${ty + 5.4}" font-size="15" text-anchor="middle">${p}</text>`; }
    return s + `<text x="${x}" y="${y + r * .56}" font-size="13" text-anchor="middle">bar</text><g class="nadel" transform="rotate(${winkel(VOLL)} ${x} ${y})" data-x="${x}" data-y="${y}">${weg(`M${x - 2.6} ${y + 11}L${x - 1} ${y - r + 13}H${x + 1}L${x + 2.6} ${y + 11}Z`, '#1b1712')}</g>${kreis(x, y, 5.2, F.messingTief)}${kreis(x - .6, y - .8, 3.6, F.messingHell)}`;
  }

  /* Kompressor, Fußpunkt (0,0) links unten, 160 breit, 226 hoch; Schwungrad um (62,-64). */
  function kompressor(id) {
    const speiche = i => `<g transform="rotate(${i * 72})">${weg('M-5 -8L-3.6 -46H3.6L5 -8Z', F.cremeTief)}${weg('M-5 -8L-3.6 -46H-1L-1.5 -8Z', F.creme)}</g>`;
    return `${rand(6, -10, 158, 10, 2, F.eisenTief)}
      <clipPath id="${id}block"><path d="M52 -10V-112Q52 -122 62 -122H150Q160 -122 160 -112V-10Z"/></clipPath>
      ${weg('M52 -10V-112Q52 -122 62 -122H150Q160 -122 160 -112V-10Z', F.eisen)}<g clip-path="url(#${id}block)">${rand(140, -122, 22, 112, 0, F.eisenTief)}${rand(52, -122, 110, 3, 0, F.eisenLicht)}${rand(52, -40, 110, 30, 0, F.eisenTief)}</g>
      ${rand(128, -98, 22, 34, 4, F.eisenHell)}${rand(128, -98, 22, 2.5, 1, F.eisenLicht)}${[-90, -80, -71].map(y => rand(132, y, 14, 3.5, 1, F.eisenTief)).join('')}
      ${rand(86, -208, 58, 88, 3, F.eisenTief)}${[0, 1, 2, 3, 4, 5, 6].map(i => rand(78, -206 + i * 12, 74, 7, 2.5, F.eisen) + rand(78, -206 + i * 12, 74, 2.2, 1, F.eisenLicht) + rand(136, -204 + i * 12, 16, 5, 2, F.eisenTief)).join('')}
      ${rand(80, -224, 70, 17, 4, F.eisen)}${rand(80, -224, 70, 5, 3, F.eisenHell)}${schraube(90, -213)}${schraube(140, -213)}
      <g class="kipp">${rand(98, -236, 34, 7, 3, F.messing)}${rand(98, -236, 34, 2.5, 1, F.messingHell)}</g>${rand(111, -240, 8, 18, 2, F.messingTief)}
      <g class="teil rad" tabindex="0" role="button" aria-pressed="false" aria-label="Schwungrad des Kompressors: anwerfen oder anhalten, Pfeil rechts dreht von Hand">
      ${kreis(62, -64, 62, 'transparent')}<g class="schwung" transform="translate(62 -64)">
        ${weg('M0 -58A58 58 0 1 1 -.1 -58ZM0 -44A44 44 0 1 0 .1 -44Z', F.cremeTief, 'fill-rule="evenodd"')}${[0, 1, 2, 3, 4].map(speiche).join('')}${kreis(0, 0, 13, F.eisen)}${kreis(-1, -1.5, 8, F.eisenHell)}<g transform="rotate(36)">${kreis(0, -51, 8.5, F.rotTief)}${kreis(-.8, -52, 7, F.rot)}</g></g>
        ${weg('M-41 -41A58 58 0 0 1 20 -54.4L18.6 -50.7A54 54 0 0 0 -38.2 -38.2Z', F.creme, 'transform="translate(62 -64)" pointer-events="none"')}${weg('M58 0A58 58 0 0 1 -20 54.4L-18.4 50A53.5 53.5 0 0 0 53.5 0Z', '#a89b7c', 'transform="translate(62 -64)" pointer-events="none"')}</g>`;
  }

  /* Uhrwerk mit Nockenscheibe, 116 breit, Oberkante (0,0), Scheibe um (58,62). */
  function uhrwerk(id, h) {
    return `<clipPath id="${id}uhr"><rect x="0" y="0" width="116" height="${h}" rx="6"/></clipPath>
      ${rand(0, 0, 116, h, 6, F.holz)}<g clip-path="url(#${id}uhr)">${rand(104, 0, 12, h, 0, F.holzTief)}${rand(0, 0, 116, 9, 0, F.holzHell)}${rand(0, 0, 116, 2.5, 0, '#c58b66')}${rand(0, h - 12, 116, 12, 0, F.holzTief)}</g>
      <g class="teil uhr" tabindex="0" role="button" aria-pressed="false" aria-label="Uhrwerk anlassen oder anhalten">
      ${kreis(58, 62, 53, F.eisenTief)}${kreis(57.4, 61, 51.5, F.eisen)}
      <g class="scheibe" transform="rotate(0 58 62)">${kreis(58, 62, 41, F.cremeTief)}${kreis(58, 62, 38, F.creme)}<path class="nocken" fill="${F.messing}"/><path class="nockenlicht" fill="${F.messingHell}"/>${Array.from({ length: 30 }, (_, i) => `<rect x="57.4" y="${i % 5 ? 28 : 28}" width="${i % 5 ? 1.2 : 2}" height="${i % 5 ? 4 : 8}" fill="#1b1712" transform="rotate(${i * 12} 58 62)"/>`).join('')}${[0, 120, 240].map(w => `<g transform="rotate(${w} 58 62)">${weg('M50 42A22 22 0 0 1 66 42L62 52A11 11 0 0 0 54 52Z', F.eisen)}</g>`).join('')}</g>
      ${kreis(58, 62, 7, F.messingTief)}${kreis(57.4, 61, 5, F.messingHell)}
      <g class="taster">${weg('M55 -8H61V8L58 14L55 8Z', F.messingTief)}${weg('M55 -8H58V14L55 8Z', F.messingHell)}</g>${rand(48, -14, 20, 9, 3, F.eisen)}${rand(48, -14, 20, 2.5, 1, F.eisenLicht)}</g>
      <g class="teil schild" tabindex="0" role="button" aria-label="Kennung wechseln">${rand(4, 118, 108, 50, 0, 'transparent')}${rand(6, 120, 104, 46, 4, F.messingTief)}${rand(6, 120, 103, 44.5, 4, F.creme)}${rand(6, 120, 103, 2.5, 1, '#fff')}
        <text class="name" x="13" y="138" font-size="13.4"></text><rect x="14" y="152" width="88" height="3" rx="1.5" fill="${F.cremeTief}"/><path class="muster" fill="${F.rot}"/></g>`;
  }
  const sektor = (von, dauer, a, b) => {                              // die Scheibe läuft rechts herum, also liegen spätere Nocken links
    const p = (s, r) => { const w = -s / UMLAUF * TAU; return `${r1(58 + Math.sin(w) * r)} ${r1(62 - Math.cos(w) * r)}`; }, gross = dauer > UMLAUF / 2 ? 1 : 0;
    return `M${p(von, a)}L${p(von, b)}A${b} ${b} 0 ${gross} 0 ${p(von + dauer, b)}L${p(von + dauer, a)}A${a} ${a} 0 ${gross} 1 ${p(von, a)}Z`;
  };

  const leuchtturm = `${weg('M-58 4C-50 -8 -36 -6 -28 -18C-18 -26 14 -26 22 -16C32 -12 42 -2 46 4Z', '#4d5d61')}${weg('M4 -23C16 -23 20 -18 23 -15C32 -12 42 -2 46 4H12Z', '#3c4a4e')}
      ${weg('M-13 -20L-8.5 -104H8.5L13 -20Z', F.creme)}${weg('M3 -104H8.5L13 -20H5Z', F.cremeTief)}${weg('M-11.6 -46L-10.2 -72H10.2L11.6 -46Z', F.rot)}${weg('M3.4 -72H10.2L11.6 -46H4.2Z', F.rotTief)}
      ${rand(-13, -108, 26, 5, 1, F.eisen)}${rand(-7, -122, 14, 14, 1, '#5d6b70')}<rect class="lampe" x="-5" y="-121" width="10" height="12" fill="#ffe9a3"/>${weg('M-9 -122L0 -133L9 -122Z', F.rotTief)}${rand(-1, -139, 2, 7, 1, F.eisen)}`;
  /* Dampfer nach rechts, Wasserlinie y=0, 124 breit. */
  const dampfer = `${rand(-44, -40, 62, 14, 1, F.creme)}${rand(-44, -28, 62, 4, 0, F.cremeTief)}${rand(-4, -52, 22, 13, 1, F.creme)}${rand(-2, -49, 18, 4, 0, F.eisen)}${rand(8, -52, 10, 13, 1, F.cremeTief, 'opacity=".6"')}${[-38, -29, -20, -11, 4].map(x => kreis(x, -33, 2, F.eisen)).join('')}
      ${weg('M-32 -40L-30 -66H-14L-13 -40Z', F.messing)}${weg('M-20 -40L-19 -66H-14L-13 -40Z', F.messingTief)}${weg('M-30.4 -60L-30 -67H-14L-13.7 -60Z', F.eisen)}${rand(33, -58, 2.4, 40, 1, F.eisen)}${rand(-54, -46, 2, 24, 1, F.eisen)}
      ${weg('M-62 -26H40L64 -30L50 0H-52Q-60 -8 -62 -26Z', '#2a363e')}${weg('M-62 -26H40L64 -30L62 -26.4L40 -22.6H-61.6Z', '#5b6b75')}${weg('M-58.6 -9H54.2L50 0H-52Q-56 -4 -58.6 -9Z', F.rotTief)}`;
  const boot = `${weg('M-7 -14L-9 -31Q-8 -40 2 -40Q11 -39 12 -28L13 -12Z', '#e9b52c')}${weg('M4 -39.6Q11 -38 12 -28L13 -12H5Z', '#bd8c17')}${kreis(2, -46, 7, '#e8b793')}${weg('M-9 -47Q-6 -56 2 -56Q11 -56 12 -48L15 -45H-10Z', '#e9b52c')}${weg('M4 -56Q11 -55 12 -48L15 -45H5Z', '#bd8c17')}
      ${weg('M9 -34L20 -44L13 -50L10 -47L14 -43.6L5 -37Z', '#e9b52c')}${kreis(11.5, -48.5, 3, '#e8b793')}
      ${weg('M-36 -17L38 -19Q36 -2 24 0H-26Q-34 -5 -36 -17Z', F.holz)}${weg('M-36 -17L38 -19L37.4 -14.8L-35.4 -12.6Z', F.holzHell)}${weg('M-33.5 -7L35 -8Q32 -1 24 0H-26Q-31 -3 -33.5 -7Z', F.holzTief)}${weg('M-14 -20L-24 6L-28 10L-26 1L-17 -21Z', '#c79a6b')}`;
  const wolke = (b, h) => `M${-b} 0C${-b - h * .7} 0 ${-b - h * .7} ${-h * .8} ${-b * .8} ${-h * .8}C${-b * .7} ${-h * 1.5} ${-b * .3} ${-h * 1.5} ${-b * .2} ${-h}C${-b * .05} ${-h * 1.35} ${b * .35} ${-h * 1.35} ${b * .4} ${-h * .8}C${b * .65} ${-h * 1.1} ${b * .9} ${-h * .9} ${b * .9} ${-h * .6}C${b + h * .7} ${-h * .7} ${b + h * .6} 0 ${b} 0Z`;

  /* Zwei Aufstellungen: breit fürs Museum, schmal fürs Telefon. */
  const BREIT = { b: 740, h: 578, horn: [122, 220, 1], rohr: 78, ventil: 322, arm: 138, kessel: [16, 384, 268, 158], mano: [206, 462, 52], stativ: 298, kompressor: [300, 578, 1], druck: 'M382 354V332H270V392', uhr: [490, 396, 1, 182], steuer: 'M548 390V368H250Q240 368 240 358V322H100',
    see: { hor: 262, unten: 556, links: 330, rechts: 746 }, boot: [[676, 520], [650, 300]], gross: [1, .4], turm: [702, 268, 1], schiff: [596, 276, .72], sonne: [646, 62, 176], tafel: true };
  const SCHMAL = { b: 360, h: 478, horn: [64, 88, .53], rohr: 41, ventil: 196, arm: 100, kessel: [3, 262, 152, 198], mano: [79, 372, 50], stativ: 168, kompressor: [150, 478, .62], druck: 'M210 340V318H140V270', uhr: [246, 306, .97, 178], steuer: 'M302 300V290H172V196H60',
    see: { hor: 172, unten: 464, links: 150, rechts: 364 }, boot: [[316, 270], [318, 212]], gross: [.72, .4], turm: [296, 176, .5], schiff: [222, 184, .5], sonne: [334, 46, 122], tafel: false };

  function meer(s) {
    const h = s.unten - s.hor, w = wuerfel(11), t = ['#64868f', '#5e818c', '#587b87', '#537682', '#4e717e']; let o = '', y = s.hor, i = 0;
    while (y < s.unten - 3) {                                        // Zeilen aus Wasser: hinten schmal, vorn breit, an den Enden ausgefranst
      const p = (y - s.hor) / h, d = misch(4.5, 11, p), franse = misch(26, 62, p), x1 = s.links + w() * 60, x2 = s.rechts - w() * franse * (i % 3 ? 1 : .25) - (1 - weich(p * 5)) * 22;
      o += rand(x1, y, x2 - x1, d + (i % 4 === 3 ? -1.6 : .6), d / 2, t[Math.min(4, Math.floor(p * 5))]); y += d; i++;
    }
    for (let j = 1; j < 30; j++) { const p = j / 30, b = misch(12, 46, p) * (.5 + w() * .8), x = misch(s.links + 70, s.rechts - 40 - b, w()); o += rand(x, s.hor + 5 + p * (h - 14), b, misch(1.5, 3.2, p), 1.6, j % 3 ? '#7a9ba5' : '#96b2ba'); }
    return o;
  }
  const wuerfel = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  function station(L) {
    const id = 'nebelhorn-', s = L.see, [hx, hy, hs] = L.horn, [kx, ky, kb, kh] = L.kessel, [sx, s0, s1] = L.sonne, R = L.rohr, V = L.ventil, d = L.b > 500 ? 15 : 11;
    const stativ = (x, b) => weg(`M${x - 6} ${hy - 20 * hs}H${x + 6}L${x + b} ${L.h}H${x + b - 11}L${x} ${hy + 90 * hs}L${x - b + 11} ${L.h}H${x - b}Z`, F.eisen) + weg(`M${x + 1} ${hy - 20 * hs}H${x + 6}L${x + b} ${L.h}H${x + b - 5}Z`, F.eisenTief);
    return `<svg class="station" viewBox="0 0 ${L.b} ${L.h}" role="group" aria-label="Nebelsignalstation">
      <defs><linearGradient id="${id}dunst" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--wand,#86a1aa)"/><stop offset="1" stop-color="var(--wand,#86a1aa)" stop-opacity=".25"/></linearGradient><clipPath id="${id}see"><rect x="${s.links}" y="${s.hor}" width="${s.rechts - s.links - 6}" height="${s.unten - s.hor}" rx="12"/></clipPath></defs>
      <g class="strahl">${weg(`M${L.turm[0]} ${r1(L.turm[1] - 115 * L.turm[2])}L${L.turm[0] - 150 * L.turm[2]} ${r1(L.turm[1] - 152 * L.turm[2])}V${r1(L.turm[1] - 92 * L.turm[2])}Z`, '#ffeeb0', 'opacity=".42"')}</g>
      <g class="teil sonne" tabindex="0" role="slider" aria-label="Nebel" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100">${rand(sx - 1, s0, 2, s1 - s0, 1, '#1b1712', 'opacity=".28"')}<text x="${sx}" y="${s0 - 28}" font-size="14" text-anchor="middle">klar</text><g class="ball">${kreis(0, 0, 27, 'transparent')}${kreis(0, 0, L.tafel ? 22 : 19, '#c9d3d1')}${kreis(0, 0, L.tafel ? 22 : 19, '#ffd95c', 'class="warm"')}${weg(L.tafel ? 'M-15.5 -15.5A22 22 0 0 1 8 -20.5L7 -18A19.4 19.4 0 0 0 -13.6 -13.6Z' : 'M-13.4 -13.4A19 19 0 0 1 7 -17.7L6 -15.4A16.6 16.6 0 0 0 -11.7 -11.7Z', '#fff3c4', 'class="warm"')}</g></g>
      <g transform="translate(${L.turm[0]} ${L.turm[1]}) scale(${L.turm[2]})">${leuchtturm}</g>
      ${meer(s)}<g class="schiff">${dampfer}</g>
      <rect class="dunst" x="${s.links - 20}" y="${s.hor - 150 * L.turm[2]}" width="${s.rechts - s.links + 24}" height="${r1(s.unten - s.hor + 150 * L.turm[2])}" fill="url(#${id}dunst)" pointer-events="none"/>
      <g class="baenke" pointer-events="none">${[[-.02, .2, 1.05, 15, '#a9bfc6'], [.62, .04, .8, 11, '#b7cad0'], [.3, .4, .7, 12, '#b4c8ce'], [.78, .62, .62, 12, '#a9bfc6']].map(([x, y, g, h, f], i) => `<g class="bank" data-x="${r1(misch(s.links + 90, s.rechts - 60, x))}" data-y="${r1(misch(s.hor + 8, s.unten, y))}" data-t="${i % 2 ? 1 : -1}">${weg(wolke(80 * g * L.gross[0], h), f)}</g>`).join('')}</g>
      <text x="${sx}" y="${s1 + (L.tafel ? 38 : 32)}" font-size="14" text-anchor="middle" pointer-events="none">Nebel</text>
      <g class="schiff nah">${dampfer}</g><g class="wellen" clip-path="url(#${id}see)" pointer-events="none"></g><g class="dampf" opacity="0">${kreis(0, 0, 6, F.creme)}${kreis(7, -5, 8, F.creme)}${kreis(17, -8, 6, F.creme)}</g>
      <g class="teil boot" tabindex="0" role="slider" aria-label="Boot: wie weit weg du zuhörst" aria-valuemin="0" aria-valuemax="${WEIT}">${kreis(0, -20, 34, 'transparent', 'class="fang"')}<g class="rumpf">${boot}</g><g class="fahne">${rand(-1.2, -10, 2.4, 20, 1, F.eisen)}${weg('M-34 -30H34V-8H-34Z', F.creme)}${weg('M-34 -11H34V-8H-34Z', F.cremeTief)}<text class="weite" x="0" y="-14" font-size="14" text-anchor="middle"></text></g></g>

      ${weg(`M${kx + 14} ${L.h}H${L.uhr[0] + 116 * L.uhr[2]}L${L.uhr[0] + 116 * L.uhr[2] + 26} ${L.h + 6}H${kx + 30}Z`, 'rgba(0,0,0,.22)')}
      ${stativ(L.stativ, L.b > 500 ? 26 : 17)}
      <path d="${L.steuer}" fill="none" stroke="#8f5a34" stroke-width="${d * .3}" stroke-linejoin="round"/><path d="${L.druck}" fill="none" stroke="${F.eisenTief}" stroke-width="${d * .8}" stroke-linejoin="round"/><path d="${L.druck}" fill="none" stroke="${F.eisenHell}" stroke-width="${d * .3}" stroke-linejoin="round" transform="translate(${-d * .15} ${-d * .15})"/>
      ${rand(R - d, hy + 20 * hs, d * 2, ky - hy - 10 * hs, 0, F.eisen)}${rand(R + d * .2, hy + 20 * hs, d * .8, ky - hy - 10 * hs, 0, F.eisenTief)}${rand(R - d, hy + 20 * hs, d * .25, ky - hy - 10 * hs, 0, F.eisenLicht)}
      <g class="horn" transform="translate(${hx} ${hy}) rotate(-7) scale(${hs})">${trichter(id)}${kopf(id)}</g>
      ${rand(R - d * 1.6, hy + 40 * hs, d * 3.2, 9, 2, F.eisenHell)}${rand(R - d * 1.6, hy + 40 * hs + 6, d * 3.2, 4, 1, F.eisenTief)}
      <g class="stoesse" pointer-events="none"></g>
      ${kessel(id, kx, ky, kb, kh, L.h)}${rand(R - d * 1.7, ky - 7, d * 3.4, 12, 3, F.eisen)}${rand(R - d * 1.7, ky - 7, d * 3.4, 3, 1, F.eisenLicht)}
      ${L.tafel ? rand(44, 436, 88, 50, 3, F.messingTief) + rand(44, 436, 87, 48.5, 3, F.messing) + rand(44, 436, 87, 2.5, 1, F.messingHell) + `<text x="88" y="456" font-size="13" text-anchor="middle">Nenndruck</text><text x="88" y="475" font-size="15" text-anchor="middle">2,4 bar</text>` : ''}
      ${manometer(...L.mano)}
      <g transform="translate(${L.kompressor[0]} ${L.kompressor[1]}) scale(${L.kompressor[2]})">${kompressor(id)}</g>
      <g transform="translate(${L.uhr[0]} ${L.uhr[1]}) scale(${L.uhr[2]})">${uhrwerk(id, L.uhr[3])}</g>
      <g>${rand(R - d * 1.5, V - 30, d * 3, 60, 6, F.messingTief)}${rand(R - d * 1.5, V - 30, d * 2.6, 58, 6, F.messing)}${rand(R - d * 1.5, V - 30, d * 2.6, 9, 5, F.messingHell)}${rand(R - d * 1.9, V - 36, d * 3.8, 9, 2, F.eisen)}${rand(R - d * 1.9, V + 27, d * 3.8, 9, 2, F.eisen)}${rand(R - d * 1.9, V - 36, d * 3.8, 2.5, 1, F.eisenLicht)}${rand(R - d * 1.9, V + 27, d * 3.8, 2.5, 1, F.eisenLicht)}</g>
      <g class="teil hebel" tabindex="0" role="slider" aria-label="Ventilhebel: gedrückt halten, um das Horn zu blasen" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><g class="arm" transform="translate(${R} ${V}) rotate(-15)">
        ${rand(-10, -26, L.arm + 40, 56, 20, 'transparent')}${weg(`M0 -7L${L.arm - 20} -4.5V4.5L0 7Z`, F.eisen)}${weg(`M0 1L${L.arm - 20} .6V4.5L0 7Z`, F.eisenTief)}${weg(`M0 -7L${L.arm - 20} -4.5V-2.4L0 -4.6Z`, F.eisenLicht)}
        ${rand(L.arm - 26, -11, 52, 22, 11, F.rotTief)}${rand(L.arm - 26, -11, 51, 19.5, 10, F.rot)}${rand(L.arm - 18, -8.5, 34, 4, 2, F.rotLicht)}${kreis(0, 0, 13, F.eisenTief)}${kreis(-.8, -1, 11.5, F.eisenHell)}${kreis(0, 0, 4.5, F.eisen)}</g></g>
    </svg>`;
  }

  const mini = () => `<svg viewBox="0 0 240 200" aria-hidden="true"><path d="M30 197H196L226 200H40Z" fill="rgba(0,0,0,.22)"/>
      ${weg('M118 70H128L146 200H136L123 112L110 200H100Z', F.eisen)}${rand(25, 60, 13, 60, 0, F.eisen)}
      <g transform="translate(54 74) rotate(-8) scale(.415)">${trichter('nebelhorn-m-', false)}${kopf('nebelhorn-m-', false)}</g>
      <g transform="translate(0 0)">${kessel('nebelhorn-m-', 10, 114, 108, 74, 200, false)}</g>
      ${kreis(66, 150, 25, F.messing)}${kreis(66, 150, 20, F.creme)}<rect x="64.4" y="133" width="3.4" height="20" rx="1.5" fill="#1b1712" transform="rotate(50 66 150)"/>
      <g transform="translate(136 200) scale(.56)">${kompressor('nebelhorn-m-')}</g></svg>`.replace(/ (class|tabindex|role|aria-pressed|aria-label)="[^"]*"/g, '');

  /* ---------- Bedienung ---------- */
  function aufbau(buehne, k) {
    buehne.innerHTML = '<p class="meldung" aria-live="polite"></p><div class="platz"></div>';
    const meldung = buehne.querySelector('.meldung'), platz = buehne.querySelector('.platz'), ruhig = matchMedia('(prefers-reduced-motion:reduce)');
    let L = BREIT, $, ton = null;
    const z = { luft: neueLuft(VOLL), hand: 0, griff: null, demo: 0, vorfuehrung: false, motor: false, leer: true, rad: 0, tempo: 0, dreht: null, uhr: false, uhrzeit: 0, platte: 0, eigene: [], schneidet: null, nebel: .62, u: 0, zeit: 0, wach: 0, lauf: false, ruhtSeit: 0, wellen: [], naechsteWelle: 0, toene: [], bloest: false, zugSchuld: 0, drift: 0, taktzahl: 0, schiff: { art: 'wartet', t: 0, sperre: 0 } };
    const START = 'Der Kessel ist voll. Zieh den roten Hebel und halt ihn unten.';
    const melde = t => { if (meldung.textContent !== t) meldung.textContent = t; };
    const meter = (u = z.u) => 15 + (WEIT - 15) * Math.pow(u, 1.7), stelle = m => Math.pow(klemm((m - 15) / (WEIT - 15)), 1 / 1.7);
    const sagWeite = m => m < 20 ? 'am Horn' : m > 990 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(m / 10) * 10 + ' m';
    const scheibe = () => SCHEIBEN[z.platte] || { name: z.platte === 3 && z.eigene.length ? 'Deine Scheibe' : 'Leere Scheibe', nocken: z.platte === 3 ? z.eigene : [], sagt: z.eigene.length ? 'Deine eigene Kennung.' : 'Eine leere Scheibe: Was du mit dem Hebel gibst, schneidet das Uhrwerk mit.' };

    /* Klang nur auf Bedienung hin bauen; nach ruhe() ist alles neu. */
    const klang = () => { if (!ton || ton.s.aus !== k.aus) { ton = { s: strecke(k) }; ton.s.auf(meter(), z.nebel, k.jetzt, true); } return ton; };
    const mach = (art, ...x) => geraeusch[art](k, klang().s.nah, k.jetzt + .008, ...x);

    function zeichne() {
      platz.innerHTML = station(L); const q = s => platz.querySelector(s), alle = s => [...platz.querySelectorAll(s)];
      $ = { svg: q('svg'), horn: q('.horn'), hornort: q('.horn').getAttribute('transform'), kolben: alle('.kolben'), nadel: q('.nadel'), rad: q('.rad'), schwung: q('.schwung'), kipp: q('.kipp'), uhr: q('.uhr'), scheibe: q('.scheibe'), nocken: q('.nocken'), licht: q('.nockenlicht'), taster: q('.taster'), schild: q('.schild'), name: q('.name'), muster: q('.muster'), hebel: q('.hebel'), arm: q('.arm'), sonne: q('.sonne'), ball: q('.ball'), warm: alle('.warm'), dunst: q('.dunst'), baenke: q('.baenke'), bank: alle('.bank'), schiff: q('.schiff'), nah: q('.schiff.nah'), dampf: q('.dampf'), boot: q('.boot'), rumpf: q('.rumpf'), fahne: q('.fahne'), weite: q('.weite'), wellen: q('.wellen'), stoesse: q('.stoesse'), strahl: q('.strahl') };
      const w = Array.from({ length: 26 }, () => '<path opacity="0"/>').join(''); $.wellen.innerHTML = w; $.stoesse.innerHTML = Array.from({ length: 5 }, () => `<path fill="${F.creme}" opacity="0"/>`).join('');
      binden(); platte(); wetter(); bootstelle(); bild0();
    }
    const setze = (el, a, w) => { if (el.getAttribute(a) !== String(w)) el.setAttribute(a, w); };

    /* Zeichnung nachführen */
    function platte() {
      const s = scheibe(); $.name.textContent = s.name;
      $.nocken.setAttribute('d', s.nocken.map(([a, d]) => sektor(a, d, 37, 48)).join('') || 'M0 0'); $.licht.setAttribute('d', s.nocken.map(([a, d]) => sektor(a, d, 45.5, 48)).join('') || 'M0 0');
      $.muster.setAttribute('d', s.nocken.map(([a, d]) => `M${r1(14 + a / UMLAUF * 88)} 148.5h${r1(Math.max(2.6, d / UMLAUF * 88))}v10h${-r1(Math.max(2.6, d / UMLAUF * 88))}z`).join('') || 'M0 0');
      $.schild.setAttribute('aria-label', `Kennung wechseln, eingelegt: ${s.name}. ${s.sagt}`);
    }
    function wetter() {
      const n = z.nebel, [x, a, b] = L.sonne; $.ball.setAttribute('transform', `translate(${x} ${r1(misch(a, b, n))})`); for (const w of $.warm) w.setAttribute('opacity', r1(klemm(1.15 - n * 1.25) * 10) / 10);
      $.dunst.setAttribute('opacity', r1(n * 100) / 100 * .98); $.baenke.setAttribute('opacity', r1(weich((n - .12) / .6) * 100) / 100);
      setze($.sonne, 'aria-valuenow', Math.round(n * 100)); for (const b of $.bank) b.setAttribute('transform', b.getAttribute('transform') || `translate(${b.dataset.x} ${b.dataset.y})`); $.sonne.setAttribute('aria-valuetext', n < .3 ? 'klare Sicht' : n < .65 ? 'dunstig' : 'dichter Nebel');
    }
    function bootstelle() {
      const [[ax, ay], [bx, by]] = L.boot, x = misch(ax, bx, z.u), y = misch(ay, by, z.u), g = misch(...L.gross, z.u), wippt = ruhig.matches || !z.lauf ? 0 : Math.sin(z.zeit * 1.9) * 2.2;
      $.boot.setAttribute('transform', `translate(${r1(x)} ${r1(y)})`); $.rumpf.setAttribute('transform', `scale(${r1(g * 100) / 100}) rotate(${r1(wippt)})`); $.fahne.setAttribute('transform', `translate(0 ${r1(-58 * g + 2)})`);
      const m = meter(); if (z.gesagt !== Math.round(m) || !$.weite.textContent) { z.gesagt = Math.round(m); $.weite.textContent = sagWeite(m); setze($.boot, 'aria-valuenow', Math.round(m)); $.boot.setAttribute('aria-valuetext', m < 20 ? 'am Horn' : `${sagWeite(m)}, der Schall braucht ${(m / SCHALL).toFixed(1).replace('.', ',')} Sekunden`); }
    }
    function bild0() {
      const l = z.luft, [nx, ny] = L.mano;
      $.arm.setAttribute('transform', `translate(${L.rohr} ${L.ventil}) rotate(${r1(misch(-15, 24, l.hebel))})`); setze($.hebel, 'aria-valuenow', Math.round(l.hebel * 100));
      $.nadel.setAttribute('transform', `rotate(${r1(winkel(l.p) + (z.motor && !z.leer && !ruhig.matches ? Math.sin(z.rad) * .9 : 0) + (l.a > .1 && !ruhig.matches ? (Math.random() - .5) * 2.4 * l.a : 0))} ${nx} ${ny})`);
      $.schwung.setAttribute('transform', `translate(62 -64) rotate(${r1(z.rad * 180 / Math.PI % 360)})`); $.kipp.setAttribute('transform', `rotate(${r1(Math.sin(z.rad) * 7)} 115 -232)`);
      setze($.rad, 'aria-pressed', z.motor); setze($.uhr, 'aria-pressed', z.uhr);
      $.scheibe.setAttribute('transform', `rotate(${r1(z.uhrzeit / UMLAUF * 360)} 58 62)`); $.taster.setAttribute('transform', `translate(0 ${nockt() ? -5 : 0})`);
      const s = klemm(l.a) * 6, w = z.zeit * TAU * 7.3 * l.f / 180; $.kolben[1].setAttribute('transform', `translate(${r1(Math.sin(w) * s)} 0)`); $.kolben[0].setAttribute('transform', `translate(${r1(-Math.sin(w) * s)} 0)`); $.kolben[0].setAttribute('opacity', r1(klemm(l.a) * .7));
      const b = ruhig.matches ? 0 : klemm(l.a * l.ps / VOLL) * 1.1; $.horn.setAttribute('transform', b > .02 ? `translate(${r1((Math.random() - .5) * b * 2)} ${r1((Math.random() - .5) * b * 2)}) ${$.hornort}` : $.hornort);
      schiffbild();
    }
    function schiffbild() {
      const s = z.schiff, [x, y, g] = L.schiff, [tx] = L.turm, breit = L.b > 500;
      if (s.art === 'faehrt') {
        const p = klemm((s.t - 5) / 13), w = weich(p), X = misch(x, L.see.rechts - (breit ? 58 : 34), w), Y = misch(y, y + (breit ? 62 : 26), Math.sin(p * Math.PI / 2)), G = g * misch(1, 1.35, w);
        for (const e of [$.schiff, $.nah]) e.setAttribute('transform', `translate(${r1(X)} ${r1(Y)}) scale(${r1(G * 100) / 100})`);
        $.schiff.setAttribute('opacity', 0); $.nah.setAttribute('opacity', r1(misch(klemm(1 - z.nebel), 1, weich((s.t - 1.5) / 4)) * (1 - weich((p - .82) / .18)) * 100) / 100); s.x = X; s.y = Y; s.g = G;
      } else {
        const da = s.art === 'weg' ? weich((s.t - 3) / 3) : 1; for (const e of [$.schiff, $.nah]) e.setAttribute('transform', `translate(${x} ${y}) scale(${g})`);
        $.schiff.setAttribute('opacity', r1(da * 100) / 100); $.nah.setAttribute('opacity', 0); s.x = x; s.y = y; s.g = g;
      }
      const auf = s.puste ? klemm((z.zeit - s.puste) / 1.6) : 1; $.dampf.setAttribute('opacity', auf < 1 ? r1((1 - auf) * 90) / 100 : 0); if (auf < 1) $.dampf.setAttribute('transform', `translate(${r1(s.x - 22 * s.g)} ${r1(s.y - 70 * s.g - auf * 16)}) scale(${r1((.4 + auf * .8) * s.g * 100) / 100})`);
    }
    /* Schallwellen laufen im gleichen Tempo übers Wasser, in dem der Ton beim Boot ankommt. */
    function wellenbild() {
      const jetzt = k.hoerzeit, [[ax, ay], [bx, by]] = L.boot, w = $.wellen.children, breit = L.b > 500; let i = 0;
      z.wellen = z.wellen.filter(v => jetzt - v.t < WEIT / SCHALL + .3);
      for (const v of z.wellen) {
        const m = (jetzt - v.t) * SCHALL, u = stelle(v.her ? WEIT - m : m); if (m < 0 || m > WEIT || i >= w.length) continue;
        const x = misch(ax, bx, u) - (breit ? 34 : 18), y = misch(ay + (breit ? 24 : 16), by - 8, u), b = misch(breit ? 104 : 62, breit ? 62 : 40, u), h = misch(breit ? 22 : 14, 5, u) * (v.her ? -1 : 1), d = misch(4.6, 1.8, u) * (v.her ? -1 : 1), e = w[i++];
        e.setAttribute('d', `M${r1(x - b)} ${r1(y)}Q${r1(x)} ${r1(y - h * 2)} ${r1(x + b)} ${r1(y)}Q${r1(x)} ${r1(y - h * 2 + d * 2)} ${r1(x - b)} ${r1(y)}Z`); e.setAttribute('fill', v.her ? '#ffe39a' : F.creme); e.setAttribute('opacity', r1(v.p * misch(.95, .5, u) * 100) / 100);
      }
      for (; i < w.length; i++) if (w[i].getAttribute('opacity') !== '0') w[i].setAttribute('opacity', 0);
      const [hx, hy, hs] = L.horn, ax2 = hx + 404 * hs * .9925, ay2 = hy - 404 * hs * .1219; [...$.stoesse.children].forEach((e, j) => {
        const p = klemm(z.luft.a * z.luft.ps / VOLL * 1.4), f = (z.zeit * 1.7 + j / 5) % 1, r = (46 + f * 96) * hs, o = p * (1 - f) * .75;
        if (o < .02) { if (e.getAttribute('opacity') !== '0') e.setAttribute('opacity', 0); return; }
        const x = ax2 + r * .74, b = (92 + f * 46) * hs, d = (7 - f * 4) * hs, bauch = r * .5; e.setAttribute('d', `M${r1(x)} ${r1(ay2 - b)}Q${r1(x + bauch)} ${r1(ay2)} ${r1(x)} ${r1(ay2 + b)}Q${r1(x + bauch - d * 2)} ${r1(ay2)} ${r1(x)} ${r1(ay2 - b)}Z`); e.setAttribute('opacity', r1(o * 100) / 100);
      });
    }

    const nockt = () => z.uhr && z.schneidet === null && scheibe().nocken.some(([a, d]) => (z.uhrzeit - a + UMLAUF) % UMLAUF < d);

    /* ---------- Der Takt: ein Schritt je Bild, solange sich etwas rührt ---------- */
    function los() { z.ruhtSeit = 0; if (!z.lauf) { z.lauf = true; k.bild(schritt); } }
    function schritt(_, d) {
      const dt = Math.min(.05, d), l = z.luft, t = k.jetzt, T = klang(); z.zeit += dt; z.drift += dt;
      /* Hebel */
      const nock = nockt(), ziel = Math.max(z.hand, z.demo, nock ? 1 : 0, z.zeit < z.zugSchuld ? 1 : 0), vor = l.hebel, eil = ziel > l.hebel ? 13 : 9; l.hebel += klemm(ziel - l.hebel, -eil * dt, eil * dt);
      if (vor < .5 && l.hebel >= .5) geraeusch.hebel(k, T.s.nah, t + .005, .8); if (vor > .06 && l.hebel <= .06) geraeusch.ventil(k, T.s.nah, t + .005, .9);
      /* Schwungrad und Kompressor */
      const alt = z.rad;
      if (z.dreht) { z.rad += z.dreht.schuld; z.tempo = misch(z.tempo, z.dreht.schuld / Math.max(dt, .008), .25); z.dreht.schuld = 0; }
      else { if (z.motor) z.tempo += (24 - z.tempo) * dt / .7; else if (!z.kurbelt) z.tempo *= Math.exp(-dt / .8); else z.tempo += (9 - z.tempo) * dt / .25; z.rad += z.tempo * dt; }
      const weg = Math.abs(z.rad - alt), hub = Math.floor(z.rad / TAU) - Math.floor(alt / TAU);
      if (weg && !z.leer) l.p += weg / TAU * .05;
      if (!z.leer && l.p >= VOLL) { z.leer = true; l.p = VOLL; if (z.tempo) geraeusch.abblasen(k, T.s.nah, t + .01); if (z.motor && !z.vorfuehrung && !z.uhr) melde('2,4 bar: voll. Der Kompressor läuft jetzt leer mit.'); } else if (z.leer && l.p < VOLL - .2) z.leer = false;
      if (hub) geraeusch.hub(k, T.s.nah, t + .02 - klemm((Math.abs(z.rad / TAU - Math.round(z.rad / TAU)) * TAU) / Math.max(4, Math.abs(z.tempo)), 0, .016), klemm(Math.abs(z.tempo) / 20, .25, 1), !z.leer);
      motorbett(T, t);
      /* Uhrwerk */
      if (z.uhr) {
        z.uhrzeit = (z.uhrzeit + dt) % UMLAUF; const takte = Math.floor(z.zeit * 2.5); if (takte !== z.taktzahl) { z.taktzahl = takte; geraeusch.tick(k, T.s.nah, t + .008, takte % 2); }
        if (z.schneidet) { const s = z.schneidet; if ((z.hand > .3 || z.zeit < z.zugSchuld) && s[1] < 12) { s[1] = (z.uhrzeit - s[0] + UMLAUF) % UMLAUF; platte(); } else z.schneidet = null; }
      }
      atmen(l, dt);
      /* Stimme: beim ersten Hauch bauen, nach dem letzten wegräumen */
      if (!T.horn && l.traege > .03) T.horn = stimme(k, T.s.ein, t);
      if (T.horn) { T.horn.stelle(l, t); if (l.traege < .01 && l.ps < .004) { T.horn.ende(t + .15); T.horn = null; } }
      T.s.auf(meter(), z.nebel, t);
      see(T, t);
      /* Töne merken: für Wellen und für das Schiff */
      const toent = l.an && l.a > .35;
      if (toent && !z.bloest) z.toene.push([z.zeit, z.zeit]); if (toent) z.toene.at(-1)[1] = z.zeit; else if (z.bloest && !z.vorfuehrung && meldung.textContent === START && z.toene.at(-1)?.[1] - z.toene.at(-1)?.[0] > .8) melde('Das Grunzen am Schluss ist der Kolben: Er läuft aus.'); z.bloest = toent;
      if (toent && z.zeit > z.naechsteWelle) { z.naechsteWelle = z.zeit + .26; z.wellen.push({ t, p: klemm(l.ps / 1.6, .3, 1) }); }
      if (z.toene.length && !toent && z.zeit - z.toene.at(-1)[1] > 2.3) { urteil(z.toene); z.toene = []; }
      if (!toent && z.motor === false && l.p < .75 && !z.vorfuehrung && l.hebel > .4) melde('Dem Kessel geht die Luft aus. Tipp das Schwungrad an, dann füllt er sich.');
      seefahrt(dt, t, T);
      for (const b of $.bank) { const x = +b.dataset.x, y = +b.dataset.y, w = ruhig.matches ? 0 : Math.sin(z.drift * .11 * (1 + y % 3 * .2) + x) * 13 * b.dataset.t; b.setAttribute('transform', `translate(${r1(x + w)} ${y})`); }
      bild0(); bootstelle(); wellenbild();
      const still = !z.griff && !z.dreht && !z.kurbelt && !z.fasst && !z.motor && !z.uhr && !z.vorfuehrung && Math.abs(z.tempo) < .15 && l.hebel < .001 && !T.horn && !z.wellen.length && !z.toene.length && z.schiff.art === 'wartet';
      z.ruhtSeit = still ? z.ruhtSeit + dt : 0;
      if (z.ruhtSeit > 5) { z.lauf = false; z.tempo = 0; T.see?.stop(t + .2); T.see = null; return false; }
    }
    function motorbett(T, t) {
      const v = Math.abs(z.tempo) / 24; if (v > .04 && !T.motor) { const r = k.rauschen('braun'), g = knoten(k, 'Gain', { gain: 0 }), a = filter(k, 'bandpass', 98, 3), b = filter(k, 'bandpass', 205, 5); r.connect(a).connect(g); r.connect(b).connect(g); g.connect(T.s.nah); r.start(t); T.motor = { r, g, a, b }; }
      if (T.motor) { T.motor.g.gain.setTargetAtTime(.24 * v * v, t, .05); T.motor.a.frequency.setTargetAtTime(40 + 58 * v, t, .05); T.motor.b.frequency.setTargetAtTime(80 + 125 * v, t, .05); if (v < .02) { T.motor.r.stop(t + .3); T.motor = null; } }
    }
    function see(T, t) {
      if (!T.see) { const r = k.rauschen('rosa'), f = filter(k, 'bandpass', 420, .5), g = knoten(k, 'Gain', { gain: 0 }); kette(r, f, g, k.aus); r.start(t, Math.random() * 3); T.see = r; T.seeg = g; T.seef = f; }
      const w = .5 + .5 * Math.sin(z.zeit * 1.05) * Math.sin(z.zeit * .37 + 1), aus = klemm((5 - z.ruhtSeit) / 2.5), an = klemm(z.zeit / 1.5); T.seeg.gain.setTargetAtTime((.02 + .035 * w) * aus * an, t, .15); T.seef.frequency.setTargetAtTime(330 + 260 * w, t, .2);
    }

    /* ---------- Draußen hört jemand mit ---------- */
    function urteil(toene) {
      if (z.vorfuehrung || z.schiff.art !== 'wartet') return; const d = toene.map(([a, b]) => b - a); if (Math.max(...d) < .25) return;
      if (z.nebel < .35) return melde('Bei klarer Sicht braucht dich das Schiff nicht. Zieh die Sonne herunter.');
      const passt = d.length === 3 && d[0] > 1.5 * Math.max(d[1], d[2]) && Math.max(d[1], d[2]) < 2.2;
      if (!passt && z.zeit < z.schiff.sperre) return;
      z.schiff = { art: passt ? 'faehrt' : 'stoppt', t: 0, sperre: 0, x: 0, y: 0, g: 1, rufe: passt ? [[1.7, 4.4]] : [[1.7, 4], [7.7, 4]] };
    }
    function seefahrt(dt, t, T) {
      const s = z.schiff; if (s.art === 'wartet') return; s.t += dt;
      while (s.rufe?.length && s.t >= s.rufe[0][0]) {
        const [, dauer] = s.rufe.shift(), an = schiffshorn(k, T.s, t + .02, dauer, Math.max(60, WEIT - meter())); s.puste = z.zeit; if (an - t > .8) melde('Drüben pufft Dampf auf. Der Ton ist noch unterwegs zu dir.');
        for (let i = 0; i < dauer; i += .42) z.wellen.push({ t: t + i, p: .8, her: true });
        const wort = s.art === 'faehrt' ? 'Das Schiff hat das D vom Darßer Ort erkannt und meldet: Ich bin in Fahrt.' : s.rufe.length ? 'Horch, da antwortet jemand.' : 'Zwei lange Töne: Das Schiff hat gestoppt. Auf seiner Karte steht hier lang, kurz, kurz.'; k.nach(Math.max(.1, an - t + (s.rufe.length || s.art === 'faehrt' ? .4 : 1.5)), () => melde(wort));
      }
      if (s.art === 'faehrt' && s.t > 18.5) { z.schiff = { art: 'weg', t: 0, sperre: 0 }; melde('Sicher vorbei. Der Nächste ist schon unterwegs.'); }
      else if (s.art === 'weg' && s.t > 6) z.schiff = { art: 'wartet', t: 0, sperre: 0 };
      else if (s.art === 'stoppt' && s.t > 16) z.schiff = { art: 'wartet', t: 0, sperre: z.zeit + 14 };
    }

    /* ---------- Hände ---------- */
    const ort = e => { const m = $.svg.getScreenCTM(); return { x: (e.clientX - m.e) / m.a, y: (e.clientY - m.f) / m.d }; };
    const ziehe = (el, { ab, zug, auf }) => {
      let wer = null;
      el.addEventListener('pointerdown', e => { if (wer !== null || e.button) return; wer = e.pointerId; try { el.setPointerCapture(wer); } catch {} el.classList.add('fasst'); los(); ab(ort(e), e); });
      el.addEventListener('pointermove', e => { if (e.pointerId === wer) zug(ort(e), e); });
      const ende = e => { if (e.pointerId !== wer) return; wer = null; el.classList.remove('fasst'); auf(ort(e), e.type === 'pointerup'); };
      for (const a of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(a, ende);
    };
    const zieheHebel = v => { if (v > .3 && z.platte === 3 && !z.uhr && !z.eigene.length) uhr(true); if (v > .3 && z.platte >= 3 && z.uhr && !z.schneidet && z.hand <= .3) schneide(); z.hand = v; };
    function schneide() { if (z.platte === 4) { z.eigene = []; z.platte = 3; } if (z.eigene.length >= 10) z.eigene.shift(); z.schneidet = [z.uhrzeit, .1]; z.eigene.push(z.schneidet); platte(); melde('Das Uhrwerk schneidet mit.'); }
    function uhr(an) {
      if (z.uhr === an) return; z.uhr = an; z.schneidet = null; mach('blech'); los();
      if (an) { const n = scheibe().nocken; z.uhrzeit = n.length ? (n[0][0] - .7 + UMLAUF) % UMLAUF : 0; melde(scheibe().sagt + (n.length && !z.motor && z.luft.p < 1.6 ? ' Lass den Kompressor mitlaufen.' : '')); } else melde('Das Uhrwerk steht.');
    }
    function wechsle() {
      const viele = z.eigene.length ? 5 : 4; let p = (z.platte + 1) % viele; z.platte = p; z.schneidet = null; mach('blech'); los(); platte(); const n = scheibe().nocken; if (z.uhr && n.length) z.uhrzeit = (n[0][0] - .9 + UMLAUF) % UMLAUF; melde(scheibe().sagt);
    }
    function motor(an) { if (z.motor === an) return; z.motor = an; los(); mach('hebel', .7); melde(an ? z.leer ? 'Der Kompressor läuft. Der Kessel ist schon voll.' : 'Der Kompressor füllt den Kessel.' : 'Der Kompressor steht.'); }
    const rudern = () => { const w = Math.abs(z.u - z.ruder); if (w > .07) { z.ruder = z.u; mach('ruder', klemm(w * 5, .5, 1.2)); } };
    const fahr = u => { z.u = klemm(u); if (z.ruder === undefined) z.ruder = z.u; rudern(); los(); const m = meter(); melde(m < 20 ? 'Du stehst direkt am Horn.' : `Du hörst jetzt ${sagWeite(m)} weit weg zu. Der Ton braucht ${(m / SCHALL).toFixed(1).replace('.', ',')} Sekunden.`); };
    const neble = n => { z.nebel = klemm(n); wetter(); los(); melde(n < .3 ? 'Klare Sicht. Da braucht dich niemand.' : n < .65 ? 'Es wird diesig.' : 'Dichter Nebel. Jetzt zählt nur noch, was man hört.'); };

    function binden() {
      let halt = 0, y0 = 0, frei = false, abUm = 0;
      ziehe($.hebel, {
        ab(p) { z.griff = true; y0 = p.y; frei = false; if (z.luft.hebel > .3) zieheHebel(z.luft.hebel); abUm = z.zeit; const start = performance.now(); halt = start; k.nach(.11, () => { if (z.griff && !frei && halt === start) zieheHebel(1); }); },
        zug(p) { if (!frei && Math.abs(p.y - y0) < 9) return; frei = true; const w = Math.atan2(p.y - L.ventil, Math.max(20, p.x - L.rohr)) * 180 / Math.PI; zieheHebel(klemm((w + 13) / 32)); },
        auf() { if (!frei && z.hand === 0) { zieheHebel(1); z.zugSchuld = z.zeit + .28; } z.hand = 0; z.griff = null; halt = 0; }
      });
      const taste = (el, f) => el.addEventListener('keydown', e => { if (f(e) !== false) e.preventDefault(); });
      taste($.hebel, e => { if (e.key === ' ' || e.key === 'Enter') { if (!e.repeat) { z.griff = 'taste'; los(); zieheHebel(1); } } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { z.griff = 'pfeil'; los(); zieheHebel(klemm(z.hand + .2)); } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { los(); zieheHebel(klemm(z.hand - .2)); if (z.hand < .01) z.griff = null; } else return false; });
      const lass = () => { if (typeof z.griff === 'string') { z.hand = 0; z.griff = null; } };
      $.hebel.addEventListener('keyup', e => { if ((e.key === ' ' || e.key === 'Enter') && z.griff === 'taste') lass(); }); $.hebel.addEventListener('blur', lass);

      const mitte = () => { const [x, y, g] = L.kompressor; return [x + 62 * g, y - 64 * g]; }; let w0 = 0, summe = 0, lief = false;
      const winkelVon = p => { const [x, y] = mitte(); return Math.atan2(p.y - y, p.x - x); };
      ziehe($.rad, {
        ab(p) { w0 = winkelVon(p); summe = 0; lief = z.motor; },
        zug(p) { let d = winkelVon(p) - w0; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; w0 += d; summe += d; if (!z.dreht && Math.abs(summe) > .12) { z.motor = false; z.dreht = { schuld: summe }; } else if (z.dreht) z.dreht.schuld += d; },
        auf(_, echt) { if (!z.dreht) { if (echt) motor(!lief); return; } z.dreht = null; if (Math.abs(z.tempo) > 3 && Math.abs(summe) > 1.6) { z.motor = false; motor(true); } else if (Math.abs(summe) > .6) melde('Von Hand geht es langsam. Mit mehr Schwung springt der Kompressor an.'); }
      });
      taste($.rad, e => { if (e.key === ' ' || e.key === 'Enter') { if (!e.repeat) motor(!z.motor); } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { if (!z.motor) z.kurbelt = true; los(); } else return false; });
      for (const a of ['keyup', 'blur']) $.rad.addEventListener(a, () => { z.kurbelt = false; });

      $.uhr.addEventListener('click', () => uhr(!z.uhr)); $.schild.addEventListener('click', wechsle);
      taste($.uhr, e => { if (e.key !== ' ' && e.key !== 'Enter') return false; if (!e.repeat) uhr(!z.uhr); }); taste($.schild, e => { if (e.key !== ' ' && e.key !== 'Enter') return false; if (!e.repeat) wechsle(); });

      let versatz = 0; const bootU = y => { const [[, a], [, b]] = L.boot; return (y - a) / (b - a); }, sonneN = y => (y - L.sonne[1]) / (L.sonne[2] - L.sonne[1]);
      ziehe($.boot, { ab(p) { z.fasst = true; versatz = bootU(p.y) - z.u; z.ruder = z.u; }, zug(p) { fahr(bootU(p.y) - versatz); }, auf() { z.fasst = false; } });
      ziehe($.sonne, { ab(p) { z.fasst = true; versatz = sonneN(p.y) - z.nebel; if (Math.abs(versatz) > .32) { versatz = 0; neble(sonneN(p.y)); } }, zug(p) { neble(sonneN(p.y) - versatz); }, auf() { z.fasst = false; } });
      const regler = (el, lies, setz) => taste(el, e => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 3, PageDown: -3 }[e.key]; if (d) setz(lies() + d * .06); else if (e.key === 'Home') setz(0); else if (e.key === 'End') setz(1); else return false; });
      regler($.boot, () => z.u, fahr); regler($.sonne, () => z.nebel, n => neble(n));
    }
    for (const a of ['pointerdown', 'keydown']) buehne.addEventListener(a, () => { if (z.offen) { z.offen = false; los(); } });

    const einrichten = () => { const neu = (platz.clientWidth || 700) <= 480 ? SCHMAL : BREIT; if (neu !== L || !$) { L = neu; z.hand = 0; z.griff = z.dreht = null; z.fasst = false; zeichne(); } };
    einrichten(); new ResizeObserver(einrichten).observe(platz); melde(START);
    /* Die Schleifen schon rechnen, wenn der Raum in Sicht kommt: Dann spricht das Horn beim ersten Zug sofort an. */
    const blick = new IntersectionObserver(x => { if (x.some(e => e.isIntersecting)) { blick.disconnect(); setTimeout(kolbenton, 250); } }); blick.observe(platz);

    const gleite = (feld, nach, sek) => new Promise(fertig => { const von = z[feld], t0 = z.zeit; k.bild(() => { const p = klemm((z.zeit - t0) / sek); z[feld] = misch(von, nach, weich(p)); if (feld === 'u') { z.ruder ??= z.u; rudern(); } if (p >= 1) { fertig(); return false; } }); });
    return {
      async vorfuehren() {
        const heim = z.u; z.vorfuehrung = true; z.luft.p = 1.5; z.leer = false; los();
        if (z.nebel < .5) { z.nebel = .62; wetter(); } if (heim > .02) await gleite('u', 0, .8);
        z.motor = true; mach('hebel', .7); melde('Der Kompressor füllt den Kessel.'); await k.warte(2.1);
        melde('Hebel ziehen: Druckluft jagt einen geschlitzten Kolben hin und her.'); z.demo = 1; await k.warte(2.7);
        melde('Hebel los: Der Kolben läuft aus, und das Horn grunzt.'); z.demo = 0; await k.warte(1.5);
        melde('Jetzt fährst du mit dem Boot hinaus.'); await gleite('u', .7, 1.5);
        melde('Der Ton braucht zwei Sekunden bis zu dir.'); z.demo = 1; await k.warte(.9); z.demo = 0; await k.warte(3.2);
        z.motor = false; await gleite('u', heim, 1); z.vorfuehrung = false; z.toene = []; melde(START); z.luft.p = Math.max(z.luft.p, 2.2);
      },
      ruhe({ eingriff } = {}) {
        ton = null; z.lauf = false; z.vorfuehrung = false; z.demo = 0; z.wellen = []; z.toene = []; z.bloest = false; z.zugSchuld = 0; z.naechsteWelle = 0; z.ruhtSeit = 0;
        z.luft.pm = z.luft.ps = z.luft.a = z.luft.traege = 0; z.luft.an = false; z.luft.f = 62; z.motor = false; z.kurbelt = false; z.uhr = false; z.schneidet = null; z.schiff = { art: 'wartet', t: 0, sperre: z.zeit + 6 };
        if (eingriff) { z.offen = true; melde('Jetzt bist du dran.'); return; }                     // der Hebel fällt im nächsten Schritt von selbst zurück
        z.hand = 0; z.griff = null; z.dreht = null; z.fasst = false; z.tempo = 0; z.luft.hebel = 0; z.luft.p = VOLL; z.leer = true; platte(); bild0(); bootstelle(); melde(START);
        for (const e of [...$.wellen.children, ...$.stoesse.children]) e.setAttribute('opacity', 0);
      }
    };
  }

  /* ---------- Regalprobe: ein Zug am Hebel, in einem Stück vorausgerechnet ---------- */
  function probe(k, t) {
    const s = strecke(k), l = neueLuft(VOLL), h = stimme(k, s.ein, t), zu = 1.35, ende = 2.5; s.auf(12, .5, t, true);
    geraeusch.hebel(k, s.nah, t, .8); h.stelle(l, t, false); 
    for (let x = .02; x < ende; x += .01) { l.hebel = klemm(x < zu ? (x - .02) * 12 : 1 - (x - zu) * 9); atmen(l, .01); h.stelle(l, t + x, true); }
    geraeusch.ventil(k, s.nah, t + zu + .12, .9); h.ende(t + ende + .1);
    return 2.9;
  }

  Museum.exponat({
    id: 'nebelhorn', name: 'Nebelhorn', zeit: 'Auf Rügen ab 1904, vor Schottland bis 2005',
    bedienung: 'Zieh den roten Hebel, bis dem Kessel die Luft ausgeht, und wirf das Schwungrad an, damit er sich wieder füllt. Mit dem Boot fährst du zum Zuhören hinaus, mit der Sonne ziehst du Nebel auf, und dann hört draußen jemand mit.',
    schild: {
      was: 'Wenn Nebel das Leuchtfeuer verschluckte, musste die Küste rufen. Am Darßer Ort, in Wustrow und auf Rügen taten das Sirenen und Trompeten mit Druckluft, und jede Station gab ihre eigene Folge aus Tönen und Pausen, an der man sie erkannte. Am Darßer Ort waren die Motoren irgendwann so abgenutzt, dass die Sirene erst nach rund zehn Minuten in Gang kam.',
      ende: 'Druckluft war teuer im Unterhalt, deshalb kamen in den 1930er Jahren elektrische Membransender. Auch sie verstummten: auf Stubbenkammer Ende 1986, auf der Greifswalder Oie und in Wustrow 1987, im Emder Außenhafen im Dezember 2020; Schottlands letztes Nebelhorn tönte am 4. Oktober 2005. Seit Schiffe ihren Ort per Satellit bestimmen, sind die großen, weit tragenden Hörner meist überflüssig.',
      klang: 'In einem Diaphon treibt Druckluft einen geschlitzten Kolben 90-mal in der Sekunde hin und her. Auf dem Hinweg und auf dem Rückweg stehen seine Schlitze je einmal vor denen des Zylinders, das macht 180 Luftstöße. Lässt du los, geht zuerst dem Kolben die Luft aus: Er wird langsamer, während noch Luft durch die Schlitze strömt, und der Ton grunzt nach unten weg. Unser Horn folgt dem von Portland Bill in England; auf Rügen arbeitete eine ähnliche Kolbensirene.'
    },
    quellen: [
      { titel: 'US-Patent 2854944: Aufbau des Diaphons, 90 Hübe und 180 Hertz, 30 bis 35 psi Betriebsdruck', url: 'https://patents.google.com/patent/US2854944A/en' },
      { titel: 'The Diaphone Fog Signal: Motorluft, Sprechluft und die Entstehung des Grunzers', url: 'https://ccanadaht3.com/2012/04/16/the-diaphone-fog-signal/' },
      { titel: 'Wikipedia: Portland Bill Lighthouse, Diaphon von 1940 mit 180 Hertz und Uhrwerk', url: 'https://en.wikipedia.org/wiki/Portland_Bill_Lighthouse' },
      { titel: 'Deutsche Leuchtfeuer: Darßer Ort, Druckluftsirenen und die Kennung D', url: 'https://www.deutsche-leuchtfeuer.de/ostsee/darsser-ort.html' },
      { titel: 'Deutsche Leuchtfeuer: Nebelsignalstation Stubbenkammer', url: 'https://www.deutsche-leuchtfeuer.de/ostsee/stubbenkammer-nebelsignalstation.html' },
      { titel: 'Deutsche Leuchtfeuer: Wustrow', url: 'https://www.deutsche-leuchtfeuer.de/ostsee/wustrow.html' },
      { titel: 'Deutsche Leuchtfeuer: Greifswalder Oie', url: 'https://www.deutsche-leuchtfeuer.de/ostsee/greifswalder-oie.html' },
      { titel: 'Wikipedia: Leuchtturm Wustrow', url: 'https://de.wikipedia.org/wiki/Leuchtturm_Wustrow' },
      { titel: 'Deutsche Leuchtfeuer: Emden Außenhafen', url: 'https://www.deutsche-leuchtfeuer.de/binnen/ems/emden-aussenhafen.html' },
      { titel: 'Baken-Net: Sassnitz, Nebelhorn von 1904 und seine Kennung', url: 'https://www.baken-net.de/sassnitz_molen.htm' },
      { titel: 'Wikipedia: Northern Lighthouse Board, letztes Nebelhorn auf Skerryvore', url: 'https://en.wikipedia.org/wiki/Northern_Lighthouse_Board' },
      { titel: 'Wikipedia: Foghorn, Kennungen und Bedeutung der Satellitennavigation', url: 'https://en.wikipedia.org/wiki/Foghorn' },
      { titel: 'Internationale Regel 35: Schallsignale bei verminderter Sicht', url: 'https://www.law.cornell.edu/cfr/text/33/83.35' },
      { titel: 'Wikipedia: Schallsignal, Länge der Töne', url: 'https://de.wikipedia.org/wiki/Schallsignal_(Schifffahrt)' },
      { titel: 'Wikipedia: Schallgeschwindigkeit', url: 'https://de.wikipedia.org/wiki/Schallgeschwindigkeit' }
    ],
    mini: mini(), probe, aufbau
  });
})();
