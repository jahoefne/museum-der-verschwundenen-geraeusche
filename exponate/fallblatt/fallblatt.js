/* Fallblattanzeiger: fünf Zeilen, jede Stelle eine Trommel, die nur vorwärts und Blatt für Blatt läuft. */
(() => {
  'use strict';

  /* ---------- Trommeln ---------- */
  const blatt = (z, farbe = '') => ({ z, farbe });
  const ZEICHEN = [...' ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ0123456789.-/()&\',!?:+'].map(z => blatt(z));      // 52 Blätter
  const ZIFFERN = [...' 0123456789'].map(z => blatt(z));
  const GLEISE = [...ZIFFERN, ...[...'0123456789'].map(z => blatt(z, 'gelb')), blatt('–', 'rot')];
  const HINWEISE = [
    ['', ''], ['Bitte einsteigen', ''], ['Zug fährt ein', ''], ['5 Min später', 'gelb'], ['10 Min später', 'gelb'], ['20 Min später', 'gelb'],
    ['60 Min später', 'gelb'], ['Gleiswechsel', 'gelb'], ['Fällt aus', 'rot'], ['Nur Kurzzug', ''], ['Nur bei Ebbe', ''], ['Hält überall', ''],
    ['Rückfahrt offen', ''], ['Ansage beachten', ''], ['Sonderzug', ''], ['Ohne Halt', '']
  ].map(([z, f]) => blatt(z, f));
  const H = Object.fromEntries(HINWEISE.map((b, i) => [b.z, i]));
  const TAKT = 0.06;                                     // ein Blatt alle 60 ms, drei Schwingungen des 50-Hz-Netzes

  /* Erfundener Fahrplan. Er läuft im Kreis, die Uhrzeit läuft weiter. */
  const ZUEGE = [
    ['SCHILDA', 3, 'Bitte einsteigen', 5], ['ATLANTIS', 11, '10 Min später', 6], ['KRÄHWINKEL', 7, 'Gleiswechsel', 3], ['BIELEFELD', 5, 'Fällt aus', 5],
    ['ÜBERMORGEN', 14, '', 8], ['RUNGHOLT', 2, 'Nur bei Ebbe', 4], ['LILIPUT', 1, 'Nur Kurzzug', 7], ['UTOPIA', 9, '60 Min später', 2],
    ['TRIPSDRILL', 8, '', 6], ['ELDORADO', 12, 'Rückfahrt offen', 9], ['VINETA', 6, '5 Min später', 4], ['NIMMERLAND', 13, 'Ohne Halt', 5],
    ['POSEMUCKEL', 4, 'Hält überall', 3], ['AVALON', 10, 'Gleiswechsel', 7], ['THULE', 15, 'Ansage beachten', 6], ['ORPLID', 3, '', 5]
  ];

  /* Eingetipptes auf das bringen, was auf der Trommel steht: ß wird SS, É wird E, Unbekanntes fällt weg. */
  const VORRAT = new Set(ZEICHEN.map(b => b.z));
  const aufTrommel = s => [...String(s).normalize('NFC').replace(/ß/g, 'ss').toUpperCase().replace(/[‐‑‒–—]/g, '-').replace(/[’‘´`]/g, "'")]
    .map(z => VORRAT.has(z) ? z : z.normalize('NFD')[0]).filter(z => VORRAT.has(z)).join('');

  /* ---------- Klang ---------- */
  const VOR = 0.012;                                     // so lange schleift das Blatt vor dem Aufschlag
  const vorrat = new WeakMap(), wege = new WeakMap(), zf = (a, b) => a + Math.random() * (b - a);

  /* Ein Blattwechsel als fertiger Puffer: Schleifen, harter Aufschlag, zweiter Kontakt, Blechgehäuse. */
  function blattklang(ctx, breit) {
    const sr = ctx.sampleRate, n = Math.ceil(sr * (breit ? 0.12 : 0.075)), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    const f = breit ? 0.62 : 1, w = 2 * Math.PI;
    const platte = [[1720, .55, .0034], [2390, .8, .0028], [3180, .7, .0021], [4260, .42, .0014]].map(([h, p, a]) => [h * f * zf(.93, 1.07), p * zf(.7, 1.2), a * (breit ? 1.7 : 1), zf(0, w)]);
    const blech = [[315, .075, .014], [520, .10, .012], [905, .11, .008]].map(([h, p, a]) => [h * (breit ? .72 : 1) * zf(.86, 1.16), p * zf(.8, 1.2) * (breit ? 1.7 : 1), a * (breit ? 1.5 : 1), 0]);
    const zwei = zf(.0032, .0068), leiser = zf(.28, .5);
    let hoch = 0, vor = 0, t1 = 0, t2 = 0, spitze = 0;
    const lp = 1 - Math.exp(-w * (breit ? 4200 : 5600) / sr);
    const schlag = t => { if (t < 0) return 0; let s = 0; for (const [h, p, a, ph] of platte) s += p * Math.exp(-t / a) * Math.sin(w * h * t + ph); return s; };
    for (let i = 0; i < n; i++) {
      const t = i / sr - VOR, r = Math.random() * 2 - 1; hoch = 0.72 * (hoch + r - vor); vor = r;
      let s = 0;
      if (t < 0) s = hoch * 0.10 * Math.pow(1 + t / VOR, 2);
      else {
        s = schlag(t) + leiser * schlag(t - zwei) + hoch * (1.5 * Math.exp(-t / .0008) + .22 * Math.exp(-t / .005));
        for (const [h, p, a] of blech) s += p * (1 - Math.exp(-t / .0006)) * Math.exp(-t / a) * Math.sin(w * h * t);
      }
      t1 += lp * (s - t1); t2 += lp * (t1 - t2); d[i] = t2; spitze = Math.max(spitze, Math.abs(t2));
    }
    const aus = Math.floor(sr * .004);
    for (let i = 0; i < n; i++) d[i] *= Math.min(1, (n - i) / aus) / spitze;
    return b;
  }

  /* Je Klang (Raum oder Regal) ein Satz Wege: sieben Plätze im Stereobild, dahinter trocken und Bahnhofshalle. */
  function weg(k) {
    const aus = k.aus, alt = wege.get(k); if (alt && alt.aus === aus) return alt;
    const c = k.ctx, summe = c.createBiquadFilter(), plaetze = []; summe.type = 'highpass'; summe.frequency.value = 170; summe.Q.value = .5;
    if (!vorrat.has(c)) vorrat.set(c, { schmal: Array.from({ length: 12 }, () => blattklang(c, false)), breit: Array.from({ length: 5 }, () => blattklang(c, true)) });
    const halle = c.createGain(), tief = c.createBiquadFilter(); tief.type = 'highpass'; tief.frequency.value = 420; halle.gain.value = 1;
    summe.connect(aus); summe.connect(tief).connect(halle).connect(k.hall('halle', 0.75));
    for (let i = 0; i < 7; i++) { const p = c.createStereoPanner(); p.pan.value = (i / 6 - .5) * 1.3; p.connect(summe); plaetze.push(p); }
    const neu = { aus, summe, plaetze, puffer: vorrat.get(c) }; wege.set(k, neu); return neu;
  }

  /* Ein Blatt schlägt zur Audiozeit t auf. ort 0 bis 1 von links nach rechts, dichte = Zahl der laufenden Module. */
  function klick(k, t, { ort = .5, breit = false, stimme = 1, dichte = 1, pegel = 1 }) {
    const w = weg(k), c = k.ctx, q = k.merke(c.createBufferSource()), g = c.createGain(), satz = breit ? w.puffer.breit : w.puffer.schmal;
    q.buffer = satz[Math.floor(Math.random() * satz.length)];
    const rate = stimme * zf(.975, 1.025); q.playbackRate.value = rate;
    g.gain.value = pegel * (breit ? .62 : .54) * zf(.62, 1.05) * Math.pow(1 + dichte / 7, -.33);
    q.connect(g).connect(w.plaetze[Math.max(0, Math.min(6, Math.round(ort * 6)))]); q.start(Math.max(c.currentTime, t - VOR / rate));
  }
  const relais = (k, t, pegel = 1) => {
    const z = weg(k).summe;
    k.stoss({ t, dauer: .005, freq: 1500, q: .9, pegel: .30 * pegel, ziel: z });
    k.koerper({ t, pegel: .30 * pegel, moden: [[190, .5, .05], [420, .4, .03], [1130, .3, .014]], ziel: z });
    k.stoss({ t: t + zf(.010, .014), dauer: .004, freq: 2300, q: 1.2, pegel: .13 * pegel, ziel: z });
  };

  /* Für das Regal: eine ganze Zeile blättert um, alles sofort auf der Audio-Uhr geplant. */
  function probe(k, t) {
    const wege = [...'KÖTZSCHENBRO'].map((z, s) => [ZEICHEN.findIndex(b => b.z === z), .2 + s * .045, false]);      // aus der leeren Zeile heraus
    [3, 9, 6, 8].forEach((n, s) => wege.push([n, .02 + s * .04, false])); [6, 13].forEach((n, s) => wege.push([n, .78 + s * .04, false])); wege.push([9, .95, true]);
    relais(k, t, .8);
    const alle = []; let ende = 0;
    for (const [n, ort, breit] of wege) {
      const von = t + .07 + Math.random() * TAKT, stimme = zf(.9, 1.12), m = n;
      for (let j = 0; j < m; j++) alle.push([von + j * TAKT + zf(-.003, .003), ort, breit, stimme]);
      ende = Math.max(ende, m * TAKT);
    }
    for (const [zeit, ort, breit, stimme] of alle) klick(k, zeit, { ort, breit, stimme, pegel: 1.08, dichte: alle.reduce((a, x) => a + (Math.abs(x[0] - zeit) < TAKT / 2), 0) });
    return ende + .85;
  }

  /* ---------- Zeichnung ---------- */
  const FARBE = {
    '':   { oben: '#30343a', unten: '#24272c', licht: '#4b5058', schrift: '#f7f4ec', spalt: '#08090b' },
    gelb: { oben: '#ffc81f', unten: '#efb000', licht: '#ffe48a', schrift: '#1b1712', spalt: '#a87900' },
    rot:  { oben: '#d63a2d', unten: '#ba2a20', licht: '#f07e70', schrift: '#ffffff', spalt: '#7d150e' }
  };

  /* Reisende von hinten, 150 hoch, Füße auf y=150. Grundton, Schattenseite rechts, Lichtkante links. */
  function figur(id, x, y, s, formen, breite, mehr = '') {
    const alle = formen.map(d => `<path d="${d}"/>`).join('');
    return `<g transform="translate(${x} ${y}) scale(${s}) translate(0 -150)"><path d="M${breite * .1} 147h${breite * .8}l${breite * .9} 6h${-breite * .95}z" fill="rgba(0,0,0,.22)"/>
      <clipPath id="fallblatt-${id}">${alle}</clipPath><g clip-path="url(#fallblatt-${id})"><rect x="-10" width="${breite + 20}" height="152" fill="#2f66bd"/>
      <g fill="#102c60" transform="translate(2.2 1.2)">${alle}</g><g fill="#0b2149" transform="translate(${breite * .55} 3)">${alle}</g></g>${mehr}</g>`;
  }
  const FRAU = ['M27 0c8 0 12 6 12 14 0 6 1 10 2 13H13c1-3 2-7 2-13C15 6 19 0 27 0z', 'M20 25h14c8 1 12 5 13 12l4 36c1 5-5 7-7 2l-4-22 5 47H9l5-47-4 22c-2 5-8 3-7-2l4-36c1-7 5-11 13-12z', 'M17 98h8l-1 44h2v6H15v-6zM29 98h8l2 44v6H29v-6z'];
  const KIND = ['M20 62c7 0 11 5 11 11s-4 12-11 12S9 79 9 73s4-11 11-11z', 'M14 84h11l3-1 9-19c2-4 8-2 6 2L33 90l-3 13 2 23H8l2-23-2 11c-1 3-6 3-6-1l3-21c1-5 3-8 9-9z', 'M11 126h7v16l1 6h-9zM22 126h7l1 22h-9l1-6z'];
  const MANN = ['M30 0c7 0 10 5 10 12S36 25 30 25s-10-6-10-13S23 0 30 0z', 'M25 21h10v5c10 1 16 5 17 13l5 38c1 6-6 7-8 2l-4-22 2 38H13l2-38-4 22c-2 5-9 4-8-2l5-38c1-8 7-12 17-13z', 'M16 92h28l-1 50 3 6H34l-3-40h-2l-3 40H14l3-6z'];
  const RUCKSACK = '<path d="M19 33h22a5 5 0 0 1 5 5v36a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4V38a5 5 0 0 1 5-5z" fill="#1c4488"/><path d="M40 33h1a5 5 0 0 1 5 5v36a4 4 0 0 1-4 4H18a4 4 0 0 1-3.5-2H37a4 4 0 0 0 4-4z" fill="#143368"/><path d="M20 55h16v14H20z" fill="#173a75"/><path d="M20 55h16v2H20z" fill="#2f66bd"/><path d="M19 33h22l2 1.5H18a4 4 0 0 0-2.5 3.5V73H14V38a5 5 0 0 1 5-5z" fill="#3f78d0"/>';
  const koffer = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s}) translate(0 -46)"><path d="M3 44h34l22 5H12z" fill="rgba(0,0,0,.22)"/><path d="M12 8V0h16v8h-3V3H15v5z" fill="#0b2149"/><path d="M2 7h36a2 2 0 0 1 2 2v35a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z" fill="#ffc400"/><path d="M33 7h5a2 2 0 0 1 2 2v35a2 2 0 0 1-2 2H4l-2-4h29z" fill="#d99a00"/><path d="M2 7h36v2.5H2.5V44H0V9a2 2 0 0 1 2-2z" fill="#ffe07a"/><path d="M8 9.5h3.5V46H8zM27 9.5h3.5V46H27z" fill="#8a5f00"/></g>`;

  const schraube = (x, y) => `<circle cx="${x}" cy="${y}" r="3" fill="#0a0b0d"/><path d="M${x - 2.6} ${y - .4}a2.6 2.6 0 0 1 5.2 0z" fill="#5a6068"/><path d="M${x - 2} ${y + 1.2}l4-2.4" stroke="#0a0b0d"/>`;

  function gehaeuse(m) {
    const { T, y0, o, eng, r, fuss } = m, u = m.unten, tx = eng ? 12 : 20;
    const stange = x => `<path d="M${x} ${m.hoch}h9v${y0 + 5 - m.hoch}h-9z" fill="#8d97a8"/><path d="M${x + 5.5} ${m.hoch}h3.5v${y0 + 5 - m.hoch}h-3.5z" fill="#56617a"/><path d="M${x} ${m.hoch}h2v${y0 + 5 - m.hoch}h-2z" fill="#c5cddb"/>
      ${m.hoch ? '' : `<path d="M${x - 9} 0h27v5h-27z" fill="#8d97a8"/><path d="M${x - 9} 0h27v1.5h-27z" fill="#c5cddb"/>`}<path d="M${x - 11} ${y0 - 3}h31v9h-31z" fill="#3c414a"/><path d="M${x - 11} ${y0 - 3}h31v2h-31z" fill="#6c737f"/>`;
    const t = (x, y, s, text, mehr = '') => `<text x="${x}" y="${y}" font-size="${s}" ${mehr}>${text}</text>`;
    const schlitze = eng ? '' : [0, 1, 2, 3, 4, 5].map(i => `<path d="M${(r + 280 + T - r - 192) / 2 - 27 + i * 10} ${u - 48}h4v24h-4z" fill="#08090b"/><path d="M${(r + 280 + T - r - 192) / 2 - 23 + i * 10} ${u - 48}h1v24h-1z" fill="#454a52"/>`).join('');
    return `<path d="M14 ${y0 + 16}h${T - 14}l${m.B - T} 10V${u + 8}H${m.B - T + 8}L6 ${u}z" fill="rgba(0,0,0,.22)"/>
      ${stange(Math.round(T * .17))}${stange(Math.round(T * .83) - 9)}
      <path d="M7 ${y0}h${T - 14}l7 ${o}H0z" fill="#4a4f58"/><path d="M7 ${y0}h${T - 14}l1 1.5H6z" fill="#737a86"/>
      <path d="M0 ${y0 + o}h${T}v${u - y0 - o - 3}a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3z" fill="#1b1d21"/>
      <path d="M${T - 6} ${y0 + o}h6v${u - y0 - o - 3}a3 3 0 0 1-3 3H3l-2-5h${T - 7}z" fill="#101114"/>
      <path d="M0 ${y0 + o}h${T}v2H2.5V${u - 2}L0 ${u - 3}z" fill="#5c626c"/>
      <path d="M${r - 4} ${m.fy - 4}h${T - 2 * r + 8}v${m.fh + 8}h${-(T - 2 * r + 8)}z" fill="#08090b"/><path d="M${r - 4} ${m.fy + m.fh + 4}h${T - 2 * r + 8}v1.5h${-(T - 2 * r + 8)}z" fill="#3e434b"/>
      ${schlitze}
      <g fill="#f7f4ec">${t(r, y0 + o + (eng ? 25 : 34), eng ? 21 : 29, 'Abfahrt', 'font-weight="720" letter-spacing="-.2"')}</g>
      <g fill="#aeb4be" font-weight="520">${t(T - r, y0 + o + (eng ? 24 : 31), eng ? 12 : 13, 'Fahrplan frei erfunden', 'text-anchor="end"')}
      ${m.spalten.map(([x, s]) => t(x, m.fy - 10, eng ? 12 : 13, s)).join('')}</g>
      ${eng ? '' : schraube(8.5, y0 + o + 10) + schraube(T - 10, y0 + o + 10) + schraube(8.5, u - 9) + schraube(T - 10, u - 9)}
      ${figur('frau', T * (eng ? .13 : .16), fuss, m.s, FRAU, 54)}${figur('kind', T * (eng ? .13 : .16) + 52 * m.s, fuss + 1, m.s, KIND, 40)}${koffer(T * (eng ? .13 : .16) - 40 * m.s, fuss + 1, m.s * .98)}
      ${figur('mann', T * .74, fuss - 1, m.s * 1.03, MANN, 60, RUCKSACK)}`;
  }

  /* Regalbild: dieselbe Tafel mit wenigen großen Klappen. Buchstabenformen aus Balken, kein Text. */
  function mini() {
    const F = { L: 'M4 3h4v12h6v4H4z', E: 'M4 3h10v4H8v2h5v4H8v2h6v4H4z', H: 'M3 3h4v6h4V3h4v16h-4v-6H7v6H3z', T: 'M3 3h12v4h-4v12H7V7H3z', I: 'M7 3h4v16H7z', O: 'M3 3h12v16H3zM7 7v8h4V7z', U: 'M3 3h4v12h4V3h4v16H3z', A: 'M3 3h12v16h-4v-5H7v5H3zM7 7v3.5h4V7z', P: 'M3 3h12v11H7v5H3zM7 7v3.5h4V7z', S: 'M3 3h12v4H7v2h8v10H3v-4h8v-2H3z', C: 'M3 3h12v4H7v8h8v4H3z', D: 'M3 3h9l3 3v10l-3 3H3zM7 7v8h4V7z' };
    const zeile = (y, wort, f, l) => [...wort].map((z, i) => `<g transform="translate(${19 + i * 20} ${y})"><path d="M0 0h18v22H0z" fill="#24272c"/><path d="M0 0h18v11H0z" fill="#363a41"/><path d="M0 0h18v1.5H0z" fill="#565c65"/>${F[z] ? `<path d="${F[z]}" fill="#f7f4ec" fill-rule="evenodd"/>` : ''}<path d="M0 10.5h18v1.2H0z" fill="#08090b"/></g>`).join('') +
      `<g transform="translate(${19 + wort.length * 20 + 4} ${y})"><path d="M0 0h${l}v22H0z" fill="${f[1]}"/><path d="M0 0h${l}v11H0z" fill="${f[0]}"/><path d="M0 0h${l}v1.5H0z" fill="${f[2]}"/><path d="M0 10.5h${l}v1.2H0z" fill="#08090b"/></g>`;
    const g = ['#ffc81f', '#efb000', '#ffe48a'], r = ['#d63a2d', '#ba2a20', '#f07e70'], d = ['#363a41', '#24272c', '#565c65'];
    return `<svg viewBox="0 0 240 200" aria-hidden="true"><path d="M20 200h200l20-9V84h-20z" fill="rgba(0,0,0,.22)"/>
      ${[52, 180].map(x => `<path d="M${x} 38h9v34h-9z" fill="#8d97a8"/><path d="M${x + 5.5} 38h3.5v34h-3.5z" fill="#56617a"/><path d="M${x} 38h2v34h-2z" fill="#dfe5ee"/>`).join('')}
      <path d="M16 68h200l6 9H10z" fill="#4a4f58"/><path d="M16 68h200l1 1.5H15z" fill="#737a86"/><path d="M10 77h212v123H10z" fill="#1b1d21"/><path d="M216 77h6v123H12l-2-4h206z" fill="#101114"/><path d="M10 77h212v2H12.5v121H10z" fill="#5c626c"/>
      <path d="M15 86h200v106H15z" fill="#08090b"/>
      ${zeile(90, 'SCHILDA', d, 48)}${zeile(116, 'UTOPIA ', g, 48)}${zeile(142, 'LILIPUT', d, 48)}${zeile(168, 'THULE  ', r, 48)}</svg>`;
  }

  /* ---------- Gerät ---------- */
  function aufbau(buehne, k) {
    buehne.innerHTML = `<div class="halle"><svg class="bild" role="img" aria-label="Große schwarze Abfahrtstafel, die an zwei Stangen über drei Reisenden hängt"></svg>
      <div class="tafel" tabindex="0" role="application" aria-roledescription="Fallblattanzeiger" aria-label="Klappen der Abfahrtstafel. Wähle mit den Pfeiltasten eine Stelle und lass mit der Eingabetaste ein Blatt fallen."><canvas aria-hidden="true"></canvas><i class="marke" hidden></i></div>
      <form class="pult"><label><span>Dein Ziel</span><input type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done"></label><button type="button">Zug abfahren lassen</button></form>
      <table class="nurtext"><caption>Abfahrtstafel, Fahrplan frei erfunden</caption><thead><tr><th scope="col">Zeit</th><th scope="col">Ziel</th><th scope="col">Gleis</th><th scope="col">Hinweis</th></tr></thead><tbody></tbody></table><p class="nurtext" aria-live="polite"></p></div>`;
    const $ = s => buehne.querySelector(s), halle = $('.halle'), svg = $('.bild'), tafel = $('.tafel'), leinwand = $('canvas'), marke = $('.marke'), pult = $('.pult'), feld = $('input'), taste = $('button'), koerper = $('tbody'), ansage = $('p');
    const stift = leinwand.getContext('2d'), ruhig = matchMedia('(prefers-reduced-motion:reduce)');

    /* Fahrplan */
    let uhr = 14 * 60 + 7, zug = 0;
    const naechster = () => { const [ziel, gleis, h, bis] = ZUEGE[zug++ % ZUEGE.length], u = uhr % 1440; uhr += bis; return { zeit: String(Math.floor(u / 60)).padStart(2, '0') + String(u % 60).padStart(2, '0'), ziel, gleis, hinweis: H[h] }; };
    const zeilen = Array.from({ length: 5 }, naechster);

    /* Maße und Module */
    let m = null, module = [], bilder = new Map(), wahl = 0;
    function vermessen(B) {
      const eng = B <= 560, dpr = Math.min(3, Math.max(1, devicePixelRatio || 1)), T = B - (eng ? 6 : 12), r = eng ? 7 : 16, rund = x => Math.floor(x * dpr) / dpr;
      const y0 = eng ? 22 : 34, o = eng ? 7 : 10, zh = eng ? 38 : 42, abstand = eng ? 43 : 48, fy = y0 + o + (eng ? 60 : 78), fh = 4 * abstand + zh, unten = fy + fh + (eng ? 62 : 70);
      const s = eng ? .62 : .96, hoehe = unten + Math.round(150 * s) + (eng ? 14 : 18);
      const innen = T - 2 * r, stellen = eng ? (B > 430 ? 14 : 10) : 12, punkt = eng ? 5 : 8, hb = eng ? 0 : Math.round(innen * .232);
      const luft = eng ? 8 : 14, b = rund((innen - punkt - luft * (eng ? 2 : 3) - hb) / (4 + stellen + 2)), lz = eng ? rund((innen - punkt - b * (6 + stellen)) / 2) : luft, xZiel = 4 * b + punkt + lz, xGleis = xZiel + stellen * b + lz, xHin = xGleis + 2 * b + lz;
      m = { B, T, r, y0, o, eng, dpr, zh, abstand, fy, fh, unten, s, hoehe, b, punkt, stellen, innen, fuss: hoehe - 5, hoch: 0, spalten: [[r, 'Zeit'], [r + xZiel, 'Ziel'], [r + xGleis, 'Gleis'], ...(eng ? [] : [[r + xHin, 'Hinweis']])] };
      const lage = [];
      for (let i = 0; i < 4; i++) lage.push(['zeit', i, i * b + (i > 1 ? punkt : 0), b, ZIFFERN]);
      for (let i = 0; i < stellen; i++) lage.push(['ziel', i, xZiel + i * b, b, ZEICHEN]);
      for (let i = 0; i < 2; i++) lage.push(['gleis', i, xGleis + i * b, b, GLEISE]);
      if (!eng) lage.push(['hinweis', 0, xHin, rund(innen - xHin), HINWEISE]);
      module = zeilen.flatMap((_, z) => lage.map(([art, i, x, w, trommel], s) => ({ z, s, art, i, x, w, y: rund(z * abstand), trommel, pos: 0, ziel: 0, kopf: 0, lande: [], start: 0, j: 0, ende: 0, faellt: TAKT, ort: (x + w / 2) / innen, breit: w > 2 * b, stimme: zf(.9, 1.12) })));
      m.jeZeile = lage.length; wahl = Math.min(wahl, module.length - 1);
      for (const x of module) x.pos = x.kopf = x.ziel = soll(x);
    }
    /* Welches Blatt gehört an diese Stelle? */
    function soll(x) {
      const zl = zeilen[x.z];
      if (x.art === 'zeit') return 1 + +zl.zeit[x.i];
      if (x.art === 'ziel') return Math.max(0, ZEICHEN.findIndex(b => b.z === (zl.ziel[x.i] || ' ')));
      if (x.art === 'hinweis') return zl.hinweis;
      if (zl.hinweis === H['Fällt aus']) return GLEISE.length - 1;
      const z = String(zl.gleis).padStart(2, ' ')[x.i]; return z === ' ' ? 0 : 1 + +z + (zl.hinweis === H.Gleiswechsel ? 10 : 0);
    }

    /* Jedes Blatt wird je Größe einmal gezeichnet und danach nur noch als halbes Bild kopiert. */
    function blattbild(x, i) {
      const name = x.art + (x.trommel === ZEICHEN || x.trommel === ZIFFERN ? 'n' : '') + i; if (bilder.has(name)) return bilder.get(name);
      const c = document.createElement('canvas'), d = m.dpr, w = x.w, h = m.zh, g = c.getContext('2d'), { z, farbe } = x.trommel[i], f = FARBE[farbe], halb = h / 2;
      c.width = Math.round(w * d); c.height = Math.round(h * d); g.scale(d, d);
      const form = (y, hh, ro, ru) => { g.beginPath(); g.moveTo(1 + ro, y); g.lineTo(w - 1 - ro, y); g.lineTo(w - 1, y + ro); g.lineTo(w - 1, y + hh - ru); g.lineTo(w - 1 - ru, y + hh); g.lineTo(1 + ru, y + hh); g.lineTo(1, y + hh - ru); g.lineTo(1, y + ro); g.closePath(); };
      g.fillStyle = f.oben; form(1, halb - 1.5, 1.5, 0); g.fill(); g.fillStyle = f.unten; form(halb + .5, halb - 2.5, 0, 1.5); g.fill();
      g.fillStyle = f.licht; g.fillRect(2.5, 1, w - 5, 1); g.globalAlpha = .55; g.fillRect(1, 2.5, 1, halb - 3); g.globalAlpha = 1;
      if (z.trim()) {
        const gross = x.art === 'hinweis' ? Math.min(24, w / 6.5) : m.eng ? 28 : 33, platz = w - (x.art === 'hinweis' ? 18 : m.eng ? 3.5 : 4.5);
        g.font = `${x.art === 'hinweis' ? 600 : 640} condensed ${gross}px ${schrift}`; g.fillStyle = f.schrift; g.textAlign = x.art === 'hinweis' ? 'left' : 'center'; g.textBaseline = 'alphabetic';
        const breite = g.measureText(z).width, stauch = Math.min(1, platz / breite); g.save(); g.translate(x.art === 'hinweis' ? 9 : w / 2, halb + gross * (x.art === 'hinweis' ? .37 : .35)); g.scale(stauch, 1); g.fillText(z, 0, 0); g.restore();
      }
      bilder.set(name, c); return c;
    }
    const schrift = getComputedStyle(buehne).fontFamily || 'Archivo, sans-serif';

    /* Ein Modul zeichnen. p: Weg des fallenden Blatts 0 bis 1, prall: leichtes Nachfedern nach dem letzten Aufschlag. */
    function malen(x, p = 0, prall = 0) {
      const g = stift, { w, trommel } = x, h = m.zh, halb = h / 2, d = m.dpr, jetzt = blattbild(x, x.pos), H2 = jetzt.height / 2, W2 = jetzt.width;
      g.save(); g.translate(x.x, x.y); g.fillStyle = '#0c0d10'; g.fillRect(0, 0, w, h);
      const oben = (b, c = 1) => g.drawImage(b, 0, 0, W2, H2, 0, halb - halb * c, w, halb * c), unten = (b, c = 1) => g.drawImage(b, 0, H2, W2, H2, 0, halb, w, halb * c);
      const decke = (farbe, a, y, hh) => { if (a > .01) { g.fillStyle = farbe; g.globalAlpha = a; g.fillRect(1, y, w - 2, hh); g.globalAlpha = 1; } };
      if (p > 0) {
        const neu = blattbild(x, (x.pos + 1) % trommel.length), c = Math.cos(Math.PI * p);
        oben(neu); unten(jetzt); decke('#000', .5 * (1 - p), 1, halb - 1); decke('#000', .42 * p, halb, halb - 2);
        if (c > 0) { oben(jetzt, c); decke('#000', .62 * (1 - c), halb - halb * c, halb * c); }        // Vorderseite kippt aus dem Licht
        else { unten(neu, -c); decke('#fff', .34 * (1 + c), halb, -halb * c); }                          // Rückseite fängt das Licht von oben
        const kante = c > 0 ? halb - halb * c : halb - halb * c; g.fillStyle = '#8b919b'; g.globalAlpha = 1 - Math.abs(c); g.fillRect(1.5, kante - .5, w - 3, 1); g.globalAlpha = 1;
      } else {
        oben(jetzt); unten(jetzt);
        if (prall > 0) { decke('#000', .6, halb, halb - 1); unten(jetzt, 1 - prall); decke('#fff', prall, halb, halb * (1 - prall)); }
      }
      if (x.breit) g.globalCompositeOperation = 'darken'; g.fillStyle = x.breit ? FARBE[trommel[x.pos].farbe].spalt : '#08090b'; g.fillRect(0, halb - .5, w, x.breit ? 1 : 1.2); g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#6b717b'; g.fillRect(0, halb - 2.5, 1, 5); g.fillRect(w - 1, halb - 2.5, 1, 5);      // Achse links und rechts
      g.fillStyle = '#3a3e45'; g.fillRect(2.5, h - 1, w - 5, .7);                                          // Kante des Blattstapels
      g.restore();
    }
    function allesMalen() {
      stift.setTransform(m.dpr, 0, 0, m.dpr, 0, 0); stift.clearRect(0, 0, m.innen, m.fh); stift.fillStyle = '#d9d6ce';
      for (let z = 0; z < 5; z++) for (const y of [.36, .62]) stift.fillRect(2 * m.b + m.punkt / 2 - 1.250, Math.round(z * m.abstand + m.zh * y), 2.5, 2.5);
      for (const x of module) malen(x);
    }
    /* Steht die Überschrift neben der Bühne, reichen die Stangen bis zur Oberkante des Raums. */
    const wand = buehne.closest('.raum'), kopf = wand?.querySelector('.kopf');
    function aufhaengen(neu) {
      const b = buehne.getBoundingClientRect(), hoch = kopf && kopf.getBoundingClientRect().left >= b.right ? Math.min(0, Math.floor(wand.getBoundingClientRect().top - b.top)) : 0;
      if (neu || hoch !== m.hoch) { m.hoch = hoch; svg.innerHTML = gehaeuse(m); }
    }
    function einrichten(B) {
      vermessen(B); bilder = new Map();
      halle.style.height = m.hoehe + 'px'; svg.setAttribute('viewBox', `0 0 ${B} ${m.hoehe}`); svg.setAttribute('width', B); svg.setAttribute('height', m.hoehe); aufhaengen(true);
      tafel.style.cssText = `left:${m.r}px;top:${m.fy}px;width:${m.innen}px;height:${m.fh}px`;
      leinwand.width = Math.round(m.innen * m.dpr); leinwand.height = Math.round(m.fh * m.dpr);
      pult.style.cssText = `left:${m.r}px;top:${m.fy + m.fh + (m.eng ? 10 : 14)}px;width:${m.innen}px`; feld.maxLength = m.stellen; feld.placeholder = m.eng ? 'Dein Ziel' : 'hier tippen'; feld.setAttribute('aria-label', `Dein Ziel, höchstens ${m.stellen} Zeichen, erscheint in der untersten Zeile`);
      allesMalen(); vorlesen(); markieren();
    }

    /* Textfassung für Vorleseprogramme: immer der Endstand. */
    const lies = (z, art) => module.filter(x => x.z === z && x.art === art).map(x => x.trommel[x.ziel].z).join('').trim();
    const normal = s => s.toLowerCase().replace(/(^|[^\p{L}'])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
    const zeileText = z => { const zeit = lies(z, 'zeit'), h = m.eng ? HINWEISE[zeilen[z].hinweis].z : lies(z, 'hinweis'); return [zeit.slice(0, 2) + ':' + zeit.slice(2), normal(lies(z, 'ziel')), lies(z, 'gleis').replace('––', 'kein Gleis'), h]; };
    function vorlesen(text) {
      koerper.replaceChildren(...zeilen.map((_, z) => { const tr = document.createElement('tr'); for (const s of zeileText(z)) { const td = document.createElement('td'); td.textContent = s; tr.append(td); } return tr; }));
      if (text) ansage.textContent = text();
    }

    /* ---------- Lauf: ein Ereignis je Blatt. Es bekommt eine Landezeit, zu der es sichtbar aufschlägt und klickt. ---------- */
    const VORLAUF = .13; let laeuft = false, runde = 0, versatz = -Infinity, verzug = null, meldung = null, wartende = [];
    const uhrzeit = () => performance.now() / 1000;
    const amLauf = x => x.kopf !== x.ziel || x.lande.length > 0;
    function schritt() {
      const jetzt = uhrzeit(), c = k.ctx, an = c.state === 'running'; let aktiv = 0, bewegt = false;
      /* Lautsprecher brauchen Zeit: bis 50 ms wird der Klick vorgezogen, was darüber liegt (Funkkopfhörer), wartet das Bild ab. */
      const spaet = an ? Math.min(.05, c.outputLatency || c.baseLatency || 0) : 0;
      if (an) { versatz = Math.max(versatz, c.currentTime - jetzt); verzug ??= Math.max(0, Math.min(.2, (c.outputLatency || 0) - .05)); }
      const sicht = jetzt - (verzug || 0);
      for (const x of module) if (amLauf(x)) aktiv++;
      for (const x of module) {
        if (!amLauf(x) && !x.ende) continue; bewegt = true;
        while (x.kopf !== x.ziel) {
          const t = Math.max(x.start + x.j * TAKT + (x.j ? zf(-.003, .003) : 0), x.lande.length ? x.lande.at(-1) + .02 : 0); if (t > jetzt + VORLAUF) break;
          x.lande.push(t); x.j++; x.kopf = (x.kopf + 1) % x.trommel.length;
          if (an && t > jetzt - .03) klick(k, t + versatz - spaet, { ort: x.ort, breit: x.breit, stimme: x.stimme, dichte: aktiv });
        }
        let gelandet = false;
        while (x.lande.length && x.lande[0] <= sicht) { x.lande.shift(); x.pos = (x.pos + 1) % x.trommel.length; gelandet = true; if (!x.lande.length && x.kopf === x.ziel) { x.ende = sicht; x.faellt = TAKT; } }
        if (ruhig.matches) { if (x.ende) { x.ende = 0; malen(x); } continue; }
        if (x.lande.length) { const u = 1 - (x.lande[0] - sicht) / x.faellt; if (u > 0 || gelandet) malen(x, u > 0 ? Math.pow(Math.min(1, u), 1.5) : 0); }
        else if (x.ende) { const u = (sicht - x.ende) / .12; if (u >= 1) { x.ende = 0; malen(x); } else malen(x, 0, .13 * Math.sin(Math.PI * u) * (1 - u)); }
        else if (gelandet) malen(x);
      }
      if (bewegt) return true;
      laeuft = false; vorlesen(meldung); meldung = null; const w = wartende; wartende = []; w.forEach(f => f()); return false;
    }
    /* Module auf neue Blätter schicken. Wer schon läuft, läuft einfach weiter bis zum neuen Ziel. */
    function schicke(liste, text, { zeilenweise = false, langsam = false } = {}) {
      const jetzt = uhrzeit(); if (text) meldung = text;
      for (const [x, ziel] of liste) {
        const lief = amLauf(x); x.ziel = ziel; if (lief || x.kopf === ziel) continue;
        x.j = 0; x.faellt = langsam ? .115 : TAKT; x.start = jetzt + (langsam ? .115 : .07 + Math.random() * TAKT + (zeilenweise ? x.z * .2 + x.s / m.jeZeile * .1 : 0)); x.ende = 0;
      }
      if (!laeuft) { laeuft = true; versatz = -Infinity; verzug = null; k.bild(schritt); }
    }
    const fertig = () => new Promise(r => laeuft ? wartende.push(r) : r());
    /* Beim allerersten Antippen schläft der Ton noch: kurz auf ihn warten, damit das erste Blatt zu hören ist. */
    function bereit(fn) {
      if (k.ctx.state === 'running') return fn();
      const nr = runde; let schon = false; const los = () => { if (!schon && nr === runde) { schon = true; fn(); } };
      k.wecken().then(los, los); k.nach(.35, los);
    }

    /* ---------- Bedienung ---------- */
    const einBlatt = x => schicke([[x, (x.ziel + 1) % x.trommel.length]], () => { const z = x.trommel[x.ziel].z; return `Zeile ${x.z + 1}, ${{ zeit: 'Zeit', ziel: 'Ziel', gleis: 'Gleis', hinweis: 'Hinweis' }[x.art]}: ${z.trim() || 'leer'}`; }, { langsam: true });
    const zeigeZeilen = (z, text, mehr) => schicke(module.filter(x => z === undefined || x.z === z).map(x => [x, soll(x)]), text, mehr);
    function abfahrt() {
      relais(k, k.jetzt + .01); zeilen.shift(); zeilen.push(naechster());
      if (!zeilen[0].hinweis) zeilen[0].hinweis = H['Bitte einsteigen'];
      zeigeZeilen(undefined, () => 'Die Zeilen sind aufgerückt. ' + zeilen.map((_, z) => { const [t, ziel, g, h] = zeileText(z); return `${t} ${ziel}, ${/^\d/.test(g) ? 'Gleis ' : ''}${g}${h ? ', ' + h : ''}.`; }).join(' '), { zeilenweise: true });
    }
    const planzug = () => { const zl = zeilen[4]; zl.plan ??= { ziel: zl.ziel, hinweis: zl.hinweis }; return zl; };
    function wunsch(text) {
      const zl = planzug(), neu = aufTrommel(text).slice(0, m.stellen);
      zl.ziel = neu || (text ? '' : zl.plan.ziel); zl.hinweis = neu ? H.Sonderzug : zl.plan.hinweis;
      zeigeZeilen(4, () => `Unterste Zeile: ${normal(lies(4, 'ziel')) || 'leer'}`);
    }
    feld.addEventListener('input', () => { const t = feld.value; feld.setCustomValidity(t.trim() && !aufTrommel(t).trim() ? 'Auf der Trommel stehen nur lateinische Buchstaben, Ziffern und wenige Satzzeichen.' : ''); bereit(() => wunsch(feld.value)); });
    pult.addEventListener('submit', e => { e.preventDefault(); if (pult.reportValidity() && matchMedia('(pointer:coarse)').matches) feld.blur(); });
    taste.addEventListener('click', () => bereit(() => { feld.value = ''; feld.setCustomValidity(''); abfahrt(); }));

    const treffer = e => {
      const r = leinwand.getBoundingClientRect(), px = (e.clientX - r.left) * m.innen / r.width, py = (e.clientY - r.top) * m.fh / r.height, z = Math.max(0, Math.min(4, Math.floor((py + (m.abstand - m.zh) / 2) / m.abstand)));
      let best = null, weit = Infinity; for (const x of module) if (x.z === z) { const d = Math.max(x.x - px, px - x.x - x.w, 0); if (d < weit) { weit = d; best = x; } } return best;
    };
    /* Maus und Stift: sofort beim Drücken, gedrückt darüberwischen lässt weitere Blätter fallen. Finger: Tippen oder quer wischen, senkrecht scrollt die Seite. */
    let zeiger = null;
    const wische = e => { const x = treffer(e); if (x && x !== zeiger.zuletzt) { zeiger.zuletzt = x; wahl = module.indexOf(x); bereit(() => einBlatt(x)); } };
    tafel.addEventListener('pointerdown', e => { if (e.button || zeiger) return; zeiger = { id: e.pointerId, x: e.clientX, zuletzt: null, finger: e.pointerType === 'touch' }; if (!zeiger.finger) { try { tafel.setPointerCapture(e.pointerId); } catch {} wische(e); } });
    tafel.addEventListener('pointermove', e => { if (!zeiger || e.pointerId !== zeiger.id) return; if (zeiger.finger && Math.abs(e.clientX - zeiger.x) < 8 && !zeiger.zuletzt) return; wische(e); });
    tafel.addEventListener('pointerup', e => { if (!zeiger || e.pointerId !== zeiger.id) return; if (zeiger.finger && !zeiger.zuletzt) wische(e); zeiger = null; });
    for (const art of ['pointercancel', 'lostpointercapture']) tafel.addEventListener(art, () => { zeiger = null; });
    tafel.addEventListener('click', e => { if (e.detail === 0) bereit(() => einBlatt(module[wahl])); });      // Vorleseprogramme klicken ohne Zeiger
    function markieren(an) {
      if (an !== undefined) marke.hidden = !an; const x = module[wahl]; if (!x) return;
      marke.style.cssText = `left:${x.x}px;top:${x.y}px;width:${x.w}px;height:${m.zh}px`;
    }
    tafel.addEventListener('focus', () => markieren(tafel.matches(':focus-visible'))); tafel.addEventListener('blur', () => markieren(false));
    tafel.addEventListener('keydown', e => {
      const x = module[wahl], n = m.jeZeile, geh = { ArrowLeft: x.s > 0 ? -1 : 0, ArrowRight: x.s < n - 1 ? 1 : 0, ArrowUp: x.z > 0 ? -n : 0, ArrowDown: x.z < 4 ? n : 0, Home: -x.s, End: n - 1 - x.s }[e.key];
      if (geh !== undefined) { e.preventDefault(); wahl += geh; markieren(true); const y = module[wahl]; ansage.textContent = `Zeile ${y.z + 1}, ${y.trommel[y.ziel].z.trim() || 'leer'}`; }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); markieren(true); bereit(() => einBlatt(x)); }
    });

    /* Größe und Schrift */
    let breite = 0;
    const waechter = new ResizeObserver(() => { const B = Math.round(buehne.clientWidth); if (!B) return; if (B !== breite) { breite = B; einrichten(B); } else aufhaengen(); });
    waechter.observe(buehne); if (wand) waechter.observe(wand);
    document.fonts?.load(`640 condensed 30px ${schrift}`, 'AÄM8').then(() => { if (m) { bilder = new Map(); allesMalen(); } }).catch(() => {});

    const WORTE = ['Nach Hause', 'Ans Meer', 'Zum Mond', 'Zur Oma', 'Ins Blaue']; let folge = 0, wort = '';
    let vorher = null;                                   // Eingabe des Besuchers, solange die Vorführung das Feld benutzt
    const feldZurueck = () => { if (vorher !== null) { feld.value = vorher; vorher = null; } taste.classList.remove('gedrueckt'); };
    return {
      async vorfuehren() {
        markieren(false); vorher = feld.value;
        const eine = (z, s) => { wahl = z * m.jeZeile + s; markieren(true); einBlatt(module[wahl]); };
        eine(1, 4); await k.warte(.5); eine(1, 5); await k.warte(.45); eine(1, 6); await k.warte(.55); markieren(false);
        taste.classList.add('gedrueckt'); abfahrt(); await k.warte(.18); taste.classList.remove('gedrueckt'); await fertig(); await k.warte(.35);
        wort = WORTE[folge++ % WORTE.length]; feld.value = '';
        for (const z of wort) { feld.value += z; wunsch(feld.value); await k.warte(zf(.1, .19)); }
        wort = ''; await fertig(); await k.warte(.9); feldZurueck();
      },
      ruhe() {
        runde++; laeuft = false; wartende = []; meldung = null; zeiger = null; feldZurueck();
        if (wort) { planzug().ziel = aufTrommel(wort); zeilen[4].hinweis = H.Sonderzug; for (const x of module) if (x.z === 4) x.ziel = soll(x); wort = ''; } marke.hidden = !tafel.matches(':focus-visible');
        if (!m) return; let offen = false;
        for (const x of module) if (amLauf(x) || x.ende) { offen = true; x.lande = []; x.pos = x.kopf = x.ziel; x.ende = 0; x.faellt = TAKT; malen(x); }
        if (offen) vorlesen();
      }
    };
  }

  Museum.exponat({
    id: 'fallblatt', name: 'Fallblattanzeiger',
    zeit: 'An deutschen Bahnhöfen ab etwa Mitte der 1970er, abgelöst seit den frühen 2000ern',
    bedienung: 'Tippe eine Klappe an, dann fällt genau ein Blatt. Lass den obersten Zug abfahren, oder tippe dein eigenes Ziel ein und sieh zu, wie es sich in die unterste Zeile blättert.',
    schild: {
      was: 'Auf der großen Tafel in der Halle bestand jede Stelle aus einem Stapel bedruckter Klappen. Änderte sich etwas, hörte man es, bevor man es las, und so bekam sie den Spitznamen Klappertafel. Das Prinzip stammt von einer Uhr, die Josef Pallweber 1890 patentieren ließ, und 1956 verkaufte die Firma Solari aus Udine ihre ersten Bahnhofstafeln nach Lüttich.',
      ende: 'Anfang der 2000er Jahre kamen LCD-Anzeiger an die Bahnhöfe. Auf ihnen kann jeder Text stehen, ohne dass jemand neue Blätter druckt und von Hand einsetzt. Die Tafel im Frankfurter Hauptbahnhof lief bis September 2005, und bei der Berliner S-Bahn mussten Fallblattanzeiger weichen, weil sie nicht zum neuen Informationssystem der Bahn passten.',
      klang: 'Ein kleiner Synchronmotor dreht die Trommel im Takt des Stromnetzes. Für Module der Firma Krone nennt ein Bastler 60 Millisekunden von Blatt zu Blatt, das sind genau drei Netzschwingungen. Jedes Blatt rutscht aus seiner Halterung, kippt und schlägt als trockener Klick auf den Stapel. Weil die Trommel nur vorwärts läuft, fällt von A nach B ein einziges Blatt, von B nach A fallen bei 52 Blättern 51, und so prasselt die Tafel erst dicht und tröpfelt am Ende in einzelnen Klicks aus.'
    },
    quellen: [
      { titel: 'Wikipedia: Fallblattanzeige', url: 'https://de.wikipedia.org/wiki/Fallblattanzeige' },
      { titel: 'Eisenbahningenieur 5/2024: Daten-Governance für IT-Systeme (PDF der Deutschen Bahn)', url: 'https://infoplattform-personenbahnhoefe.deutschebahn.com/resource/blob/12978414/bde8c843d057afdd12d380f699271a20/Artikel-im-EI_5_2024_3-data.pdf' },
      { titel: 'SIGNAL 2/2006: Hightech und Blechschild, neue Zugzielanzeiger der Berliner S-Bahn', url: 'https://signalarchiv.de/Meldungen/10002865' },
      { titel: 'Hackaday: Airport Split-Flap Letters Carry On As Spotify Display (Messwert im Kommentar von Gérald)', url: 'https://hackaday.com/2020/02/11/airport-split-flap-letters-carry-on-as-spotify-display/' }
    ],
    mini: mini(), probe, aufbau
  });
})();
