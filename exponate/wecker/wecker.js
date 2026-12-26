/* Mechanischer Wecker mit zwei Glocken: Gehwerk und Weckwerk mit je eigener Feder. */
(() => {
  'use strict';
  const X = 'wecker', zufall = (a, b) => a + Math.random() * (b - a), klemme = (x, a, b) => Math.max(a, Math.min(b, x)), misch = (a, b, u) => a + (b - a) * u, rest = (x, n) => ((x % n) + n) % n;
  const weich = u => u * u * (3 - 2 * u);

  /* ---------- Klang ---------- */
  const lager = new WeakMap(), pulte = new WeakMap();
  const merk = (ctx, name, fn) => { const l = lager.get(ctx) || lager.set(ctx, {}).get(ctx); return l[name] || (l[name] = fn()); };
  function puffer(ctx, sek, fn) { const sr = ctx.sampleRate, b = ctx.createBuffer(1, Math.ceil(sek * sr), sr); fn(b.getChannelData(0), sr); return b; }
  /* Schlag auf einen Körper, in den Puffer d gerechnet. moden: [Hz, Pegel, Sekunden bis -60 dB] */
  function schlag(d, sr, t, pegel, moden, rausch = 0, rdauer = 0.001) {
    const o = Math.floor(t * sr);
    for (const [f, p, ab] of moden) {
      const w = 2 * Math.PI * f * zufall(0.985, 1.015) / sr, a = Math.exp(-6.9 / (ab * sr)); let e = pegel * p;
      for (let i = 0; o + i < d.length && e > 1e-5; i++) { d[o + i] += e * Math.sin(w * i) * Math.min(1, i / 5); e *= a; }
    }
    if (rausch) { let v = 0, e = pegel * rausch; const a = Math.exp(-1 / (rdauer * sr)); for (let i = 0; o + i < d.length && e > 1e-5; i++) { const x = Math.random() * 2 - 1; d[o + i] += e * (x + 0.6 * v) * 0.7; v = x; e *= a; } }
  }
  const DECKE = 17000, LAUT = 1.4;
  /* Alles läuft durch ein Pult: jede Schale einzeln, dazu die Mechanik, am Ende das Kissen als Tiefpass. */
  function pult(k) {
    const bus = k.aus; let p = pulte.get(bus);
    if (!p) {
      const c = k.ctx, g = v => { const x = c.createGain(); x.gain.value = v; return x; };
      p = { schale: [g(1), g(1)], mechanik: g(1), decke: c.createBiquadFilter(), ab: g(1) };
      p.decke.type = 'lowpass'; p.decke.frequency.value = DECKE; p.decke.Q.value = 0.5;
      for (const x of [...p.schale, p.mechanik]) x.connect(p.decke);
      p.ab.gain.value = LAUT; p.decke.connect(p.ab); p.ab.connect(bus); p.ab.connect(k.hall('zimmer', 0.16)); pulte.set(bus, p);
    }
    return p;
  }
  function polstern(k, u, teller = 0) { const p = pult(k), t = k.jetzt;                // Kissen dämpft, der Teller strahlt zusätzlich ab
    p.decke.frequency.setTargetAtTime(DECKE * Math.pow(620 / DECKE, u), t, 0.03); p.ab.gain.setTargetAtTime(LAUT * (1 + 0.25 * u + 0.3 * teller * (1 - u)), t, 0.03); }
  function spiele(k, b, t, pegel, ziel = pult(k).mechanik, tempo = 1) {
    const q = k.merke(k.ctx.createBufferSource()), g = k.ctx.createGain();
    q.buffer = b; q.playbackRate.value = tempo; g.gain.value = pegel; q.connect(g).connect(ziel); q.start(t); return { q, g, t };
  }

  /* Tick und Tack: je drei Schläge. Der Hebelstein trifft die Ankergabel, der Zahn gibt Schwung, der nächste Zahn fällt.
     Den Abstand vom ersten zum dritten Schlag bestimmt die Schwingungsweite: t = asin(Hebewinkel / 2A) / (pi f), hier 52 Grad und 2 Hz. */
  const hebezeit = feder => Math.asin(52 / (2 * misch(170, 255, feder))) / (Math.PI * 2);
  const TEIL = [
    [0.42, [[3150, 0.45, 0.010], [1790, 0.5, 0.014], [930, 0.32, 0.022]], 0.4, 0.0005],
    [0.22, [[2480, 0.4, 0.008], [1370, 0.42, 0.012]], 0.6, 0.0009],
    [1.0, [[2060, 0.55, 0.026], [3380, 0.32, 0.013], [1190, 0.55, 0.034], [655, 0.42, 0.055], [4550, 0.06, 0.006], [212, 0.3, 0.07]], 0.36, 0.0007]];
  const teil = (ctx, n, tack) => merk(ctx, `teil${n}${tack}${Math.floor(Math.random() * 4)}`, () => puffer(ctx, 0.09, (d, sr) => {
    const [p, m, r, rd] = TEIL[n]; schlag(d, sr, 0, p, m.map(([f, q, ab], i) => [f * (tack ? 0.89 : 1), q * (tack && i < 2 ? 0.72 : 1) * (tack && f < 1000 ? 1.35 : 1), ab]), r * (tack ? 0.7 : 1), rd);
  }));
  function ticken(k, t, tack, feder, pegel = 1) {
    const h = hebezeit(feder), l = 0.095 * misch(0.72, 1.12, feder) * pegel * (tack ? 0.86 : 1);
    spiele(k, teil(k.ctx, 0, tack), t, l * zufall(0.9, 1.1)); spiele(k, teil(k.ctx, 1, tack), t + h * zufall(0.5, 0.68), l * zufall(0.6, 1.2)); spiele(k, teil(k.ctx, 2, tack), t + h, l * zufall(0.93, 1.07));
  }

  /* Glockenschalen. Die Lage der Teiltöne (1 : 2,36 : 4,08 : 6,15 : 8,57) ist an 88 Uhrenglocken gemessen (Marolt und Lefeber 2010).
     Jeder Teilton besteht aus zwei eng benachbarten, weil keine Schale ganz rund ist: Sie schweben. Oben ist die Reihe gedämpft, sonst wird es schrill. */
  const GRUND = [1012, 1071], TEILTON = [[1, 0.5, 1.6, 0.0042], [2.358, 0.85, 0.85, 0.0051], [4.077, 0.4, 0.46, 0.0033], [6.151, 0.024, 0.28, 0.004], [8.57, 0.008, 0.15, 0.003]];
  const glocke = (ctx, s, hart) => merk(ctx, `glocke${s}${hart ? 'h' : 'w'}${Math.floor(Math.random() * 3)}`, () => puffer(ctx, 1.7, (d, sr) => {
    for (const [v, p, ab, spalt] of TEILTON) for (const [seite, teilp] of [[-0.5, zufall(0.55, 0.8)], [0.5, zufall(0.3, 0.55)]]) {
      const w = 2 * Math.PI * GRUND[s] * v * (1 + seite * spalt) / sr, a = Math.exp(-6.9 / (ab * sr)), an = Math.max(3, sr * (hart ? 0.00012 : 0.0004));
      let e = p * teilp * zufall(0.85, 1.12) * (hart ? 1 : Math.pow(v, -0.8)); const c = 2 * Math.cos(w); let y1 = 0, y2 = -Math.sin(w);          // Rekursion statt Sinus je Abtastwert
      for (let i = 0; i < d.length; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; d[i] += e * y * (i < an ? i / an : 1); e *= a; }
    }
    schlag(d, sr, 0, hart ? 0.34 : 0.12, [[2900, 0.3, 0.008], [1650, 0.35, 0.012]], 0.5, 0.0006);
    const n = d.length, f = Math.floor(sr * 0.25); for (let i = 1; i <= f; i++) d[n - i] *= i / f;
  }));
  /* Blechdose, Räder und Nachttisch rappeln bei jedem Schlag mit. */
  const klapper = (ctx) => merk(ctx, 'klapper' + Math.floor(Math.random() * 5), () => puffer(ctx, 0.11, (d, sr) => {
    schlag(d, sr, 0, 0.5, [[158, 0.6, 0.075], [334, 0.5, 0.05], [612, 0.45, 0.035], [1240, 0.3, 0.02], [2210, 0.14, 0.012]], 0.24, 0.0012);
    for (let i = 0; i < 3; i++) schlag(d, sr, zufall(0.008, 0.045), zufall(0.05, 0.12), [[zufall(800, 1100), 0.5, 0.014], [zufall(1900, 2600), 0.4, 0.008]], 0.4, 0.0006);
  }));
  /* Löffel auf Emailleteller: kurzes Prellen, der dünne Teller scheppert nach. */
  const scheppern = (ctx) => merk(ctx, 'schepper' + Math.floor(Math.random() * 7), () => puffer(ctx, 0.34, (d, sr) => {
    let t = zufall(0.001, 0.016), p = 1; const h = zufall(0.95, 1.06);
    for (let i = 0; i < 4; i++) { schlag(d, sr, t, 0.42 * p, [[438 * h, 0.4, 0.2], [932 * h, 0.55, 0.24], [1521 * h, 0.5, 0.18], [2264 * h, 0.4, 0.12], [3190 * h, 0.22, 0.07], [4420, 0.05, 0.03]], 0.4, 0.0006); t += zufall(0.007, 0.03) * (1 - i * 0.12); p *= zufall(0.45, 0.8); }
  }));
  /* Ein Hammerschlag: seite 0 links, 1 rechts, kraft 0 bis 1. */
  function anschlag(k, t, seite, kraft, { teller = 0, dumpf = 0 } = {}) {
    const p = pult(k), aus = [], b = spiele(k, glocke(k.ctx, seite, kraft > 0.5), t, 0.09 * kraft * zufall(0.86, 1.12), p.schale[seite]); aus.push(b);
    if (dumpf) b.g.gain.setTargetAtTime(0, t + 0.004, 0.05);                 // Stoff liegt an der Schale an
    aus.push(spiele(k, klapper(k.ctx), t, (dumpf ? 0.3 : 0.17) * misch(0.35, 1, kraft) * zufall(0.75, 1.15), p.mechanik, zufall(0.94, 1.07)));
    for (let i = 0; i < teller; i++) if (Math.random() < 0.85) aus.push(spiele(k, scheppern(k.ctx), t + zufall(0, 0.03), (i ? 0.3 : 0.24) * misch(0.3, 1, kraft) * zufall(0.5, 1.2), p.mechanik, (i ? 1.19 : 1) * zufall(0.97, 1.03)));
    return aus;
  }

  /* Das Weckwerk: Der Hammer sitzt auf der Ankerwelle, nichts bremst ihn außer der Feder. Je Schlag wird sie um denselben Schritt entspannt. */
  const VOLL = 330, KNAPP = 0.045;                                           // Schläge je Aufzug, Rest für die letzten einzelnen Schläge
  function naechster(w) {
    if (w.E <= 0) return null;
    const matt = w.E < KNAPP ? w.E / KNAPP : 1, tempo = 17.5 * Math.sqrt(0.1 + 0.9 * w.E) * misch(0.3, 1, matt), an = [0, 2.7, 2, 1.6, 1.3, 1.15][w.n] ?? 1;
    w.t += an / tempo * zufall(0.955, 1.045); w.seite = 1 - w.seite; const n = w.n++;
    let kraft = (0.4 + 0.6 * Math.sqrt(w.E)) * misch(0.35, 1, matt) * [0.3, 0.45, 0.6, 0.8][n < 4 ? n : 3] / 0.8;
    if (matt < 0.8 && !w.seite) kraft *= 0.18;                               // am Ende reicht der Schwung nur noch bis zur rechten Schale
    w.E = Math.max(0, w.E - 1 / VOLL); return { t: w.t, seite: w.seite, kraft: Math.min(1, kraft), E: w.E };
  }

  const einmal = (k, name, sek, fn) => merk(k.ctx, name, () => puffer(k.ctx, sek, fn));
  const klack = (k, t, p = 1) => spiele(k, einmal(k, 'klack', 0.14, (d, sr) => { schlag(d, sr, 0, 0.6, [[520, 0.6, 0.05], [1240, 0.5, 0.03], [2310, 0.3, 0.014]], 0.35, 0.001); schlag(d, sr, 0.031, 0.26, [[610, 0.5, 0.04], [1480, 0.4, 0.02]], 0.3, 0.001); }), t, 0.34 * p, undefined, zufall(0.95, 1.05));
  const zahn = (k, t, p, stramm) => spiele(k, merk(k.ctx, 'zahn' + Math.floor(Math.random() * 6), () => puffer(k.ctx, 0.12, (d, sr) => { schlag(d, sr, 0, 0.5, [[760, 0.5, 0.034], [1630, 0.55, 0.02], [2880, 0.28, 0.01], [410, 0.36, 0.07]], 0.34, 0.0009); schlag(d, sr, zufall(0.004, 0.008), 0.16, [[1100, 0.5, 0.014]], 0.4, 0.0006); })), t, 0.4 * p * zufall(0.78, 1.12), undefined, misch(0.92, 1.12, stramm) * zufall(0.97, 1.03));
  const holz = (k, t, p, f = 1) => spiele(k, einmal(k, 'holz', 0.2, (d, sr) => schlag(d, sr, 0, 0.7, [[128, 0.6, 0.11], [246, 0.6, 0.08], [430, 0.35, 0.045], [905, 0.14, 0.02]], 0.16, 0.002)), t, p, undefined, f * zufall(0.95, 1.05));
  const druecker = (k, t, rein) => { spiele(k, einmal(k, 'druck', 0.08, (d, sr) => schlag(d, sr, 0, 0.5, [[1420, 0.5, 0.016], [2590, 0.35, 0.009], [560, 0.5, 0.035]], 0.35, 0.0008)), t, rein ? 0.42 : 0.3, undefined, rein ? 0.94 : 1.12); };
  const tellerklang = (k, t, p, f = 1) => spiele(k, scheppern(k.ctx), t, p, undefined, f * zufall(0.97, 1.03));
  const stoff = (k, t, p) => { k.stoss({ t, dauer: 0.2, freq: 900, bis: 380, q: 0.6, art: 'rosa', pegel: 0.3 * p, an: 0.05 }); k.stoss({ t: t + 0.16, dauer: 0.1, freq: 260, typ: 'lowpass', art: 'rosa', pegel: 0.5 * p, an: 0.012 }); };

  /* ---------- Zeichnung ---------- */
  const R = { hell: '#ff8f78', licht: '#ee5a42', grund: '#dc432d', dunkel: '#a92c1c', tief: '#771b12' };              // Lack
  const N = { hell: '#fbfcfc', licht: '#dfe4e7', grund: '#bfc8ce', dunkel: '#87929b', tief: '#58636c', nacht: '#333c44' };   // Nickel
  const B = { hell: '#fdf9ec', grund: '#f3ead2', dunkel: '#d9ccab', tinte: '#26211b' };                                // Zifferblatt
  const M = { hell: '#f7dd92', grund: '#d3a546', dunkel: '#9a7029', tief: '#664816' };                                 // Messing
  const H = { hell: '#e2a067', licht: '#c98149', grund: '#b06a37', dunkel: '#85481f', tief: '#5b2f14' };               // Holz
  const W = { hell: '#ffffff', grund: '#e9edf4', dunkel: '#c3cde0', tief: '#94a3c2', streif: '#6f8fc9' };              // Wäsche
  const E = { hell: '#ffffff', grund: '#eef0ec', dunkel: '#c4ccce', blau: '#2457a6', tief: '#163a73' };                // Emaille
  const z = x => x.toFixed(1), pol = (r, w) => { const b = (w - 90) * Math.PI / 180; return [r * Math.cos(b), r * Math.sin(b)]; }, P = (r, w) => pol(r, w).map(z).join(' ');
  const kreis = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  /* Grundform mit Lichtkante oben links und Schattenfläche unten rechts, beides auf die Form beschnitten. */
  const form = (id, d, [hell, grund, dunkel], [lx, ly] = [2, 2.6], [sx, sy] = [5, 7], innen = '') =>
    `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})"><path d="${d}" fill="${hell}"/><path d="${d}" fill="${grund}" transform="translate(${z(lx)} ${z(ly)})"/>${innen}<path d="M-900-900H900V900H-900Z${d}" fill-rule="evenodd" fill="${dunkel}" transform="translate(${z(-sx)} ${z(-sy)})"/></g>`;
  const FUSS = 146, NEIG = 29;                                               // Mitte des Gehäuses über der Standfläche, Neigung der Schalen
  const dreh = (x, y, w) => { const b = -w * Math.PI / 180; return [x * Math.cos(b) - y * Math.sin(b), x * Math.sin(b) + y * Math.cos(b)]; };

  const KUPPEL = 'M-51 3C-52-25-32-43 0-43S52-25 51 3Q51 7 47 7H-47Q-51 7-51 3Z';
  const schaleSvg = (p, s) => {
    const w = s * NEIG, [x, y] = pol(141, w), [lx, ly] = dreh(2, 2.6, w), [sx, sy] = dreh(9, 9, w);
    return `<g transform="translate(${z(x)} ${z(y)}) rotate(${w})"><path d="M-6 0H6V20H-6Z" fill="${N.tief}"/><path d="M-6 0H-1V20H-6Z" fill="${N.dunkel}"/>
      <g class="zittert">${form(`${p}ku${s > 0 ? 'r' : 'l'}`, KUPPEL, [N.hell, N.grund, N.dunkel], [lx, ly], [sx, sy], `<path d="${s < 0 ? 'M-34-8C-30-26-14-35 4-36C-8-30-18-20-20-4Z' : 'M-44-2C-42-20-34-32-20-37C-30-26-34-12-33 0Z'}" fill="${N.hell}"/>`)}<path d="M-51 1Q-51 7-47 7H47Q51 7 51 1V4H-51Z" fill="${N.tief}" opacity=".55"/></g>
      <path d="M-8-49H8V-42H-8Z" fill="${N.dunkel}"/><path d="M-8-49H1V-42H-8Z" fill="${N.licht}"/></g>`;
  };
  const BUEGEL = `M${P(192, -NEIG)}C-88-236 88-236 ${P(192, NEIG)}`;
  /* Alles, was vorn und hinten gleich aussieht: Bügel, Hammer, Schalen, Abstellknopf */
  const kopfSvg = p => `<g class="stopp" role="button" tabindex="0" aria-label="Wecker abstellen" aria-pressed="false"><g transform="rotate(72)"><path d="M-7-137H7V-120H-7Z" fill="${N.dunkel}"/><g class="kappe">${form(p + 'ka', 'M-15-152Q-15-156-11-156H11Q15-156 15-152V-139H-15Z', [B.hell, B.grund, B.dunkel], dreh(2, 2, 72), dreh(4, 4, 72))}</g></g><circle cx="${z(pol(143, 72)[0])}" cy="${z(pol(143, 72)[1])}" r="24" fill="transparent"/><circle class="fokus" cx="${z(pol(146, 72)[0])}" cy="${z(pol(146, 72)[1])}" r="21"/></g>
    <path d="M-13-131H13V-116H-13Z" fill="${R.tief}"/>
    <g class="hammer"><path d="M-2.4-100V-146H2.4V-100Z" fill="${N.dunkel}"/><path d="M-2.4-100V-146H0V-100Z" fill="${N.licht}"/>${form(p + 'ha', 'M-12-162Q-12-165-9-165H9Q12-165 12-162V-145Q12-142 9-142H-9Q-12-142-12-145Z', [M.hell, M.grund, M.dunkel], [2, 2], [3, 3])}</g>
    ${[-1, 1].map(s => `<g class="schale" data-s="${s < 0 ? 0 : 1}" role="button" tabindex="0" aria-label="${s < 0 ? 'Linke' : 'Rechte'} Glocke antippen">${schaleSvg(p, s)}<path class="fokus" transform="translate(${P(141, s * NEIG)}) rotate(${s * NEIG})" d="${KUPPEL}"/></g>`).join('')}
    <g class="griff"><path d="${BUEGEL}" fill="none" stroke="transparent" stroke-width="40"/><path d="${BUEGEL}" fill="none" stroke="${N.tief}" stroke-width="9" stroke-linecap="round" transform="translate(1 1.5)"/><path d="${BUEGEL}" fill="none" stroke="${N.grund}" stroke-width="7" stroke-linecap="round"/><path d="${BUEGEL}" fill="none" stroke="${N.hell}" stroke-width="2.4" stroke-linecap="round" transform="translate(-1 -1.8)"/></g>`;
  const fuesse = p => [-1, 1].map(s => form(`${p}f${s > 0 ? 'r' : 'l'}`, `M${s * 44} 108L${s * 70} 96L${s * 84} 136Q${s * 86} 146 ${s * 77} 146H${s * 68}Q${s * 62} 146 ${s * 59} 140Z`, [N.hell, N.grund, N.dunkel], [2, 2], [5, 4])).join('');
  const dose = (p, innen) => `<circle cy="-9" r="126" fill="${R.dunkel}"/><path d="M${P(126, -78)}A126 126 0 0 1 ${P(126, 34)}L${P(120, 34)}A120 120 0 0 0 ${P(120, -78)}Z" fill="${R.licht}" transform="translate(0 -9)"/>${form(p + 'do', kreis(0, 0, 127), [R.hell, R.grund, R.dunkel], [2, 3], [7, 8], innen)}`;

  const LUME = 'var(--lume,#d6cda6)', zeigerForm = { gross: 'M-3.6 16L-5.4-22L-1.7-91H1.7L5.4-22L3.6 16Z', klein: 'M-4.4 14L-8-28L-2-62H2L8-28L4.4 14Z', weck: 'M-1.9 18V-46H-8L0-69L8-46H1.9V18Z' };
  function vornSvg(p, gross) {
    const strich = Array.from({ length: 60 }, (_, i) => `<path d="M${P(101, i * 6)}L${P(i % 5 ? 97 : 93.5, i * 6)}" stroke-width="${i % 5 ? 1.4 : 3.4}"/>`).join('');
    return `${dose(p, '')}
      <path d="${kreis(0, 0, 116)}" fill="${N.dunkel}"/><path d="M${P(116, -110)}A116 116 0 0 1 ${P(116, 45)}L${P(108, 45)}A108 108 0 0 0 ${P(108, -110)}Z" fill="${N.hell}"/><path d="M${P(116, 70)}A116 116 0 0 1 ${P(116, 215)}L${P(108, 215)}A108 108 0 0 0 ${P(108, 70)}Z" fill="${N.tief}"/>
      <circle r="107" fill="${B.dunkel}"/><circle cx="1.5" cy="2.5" r="105.5" fill="${B.grund}"/>
      <g stroke="${B.tinte}">${gross ? strich : Array.from({ length: 12 }, (_, i) => `<path d="M${P(98, i * 30)}L${P(i % 3 ? 82 : 72, i * 30)}" stroke-width="${i % 3 ? 7 : 11}"/>`).join('')}</g>
      ${gross ? `<g font-size="21" font-weight="700" text-anchor="middle" fill="${B.tinte}" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => { const [x, y] = pol(79, (i + 1) * 30); return `<text x="${z(x)}" y="${z(y + 7.4)}">${i + 1}</text>`; }).join('')}</g>` : ''}`;
  }
  const zeigerSvg = () => `<g class="z-weck"><path d="${zeigerForm.weck}" fill="${R.grund}"/></g>
    <g class="z-klein"><path d="${zeigerForm.klein}" fill="${B.tinte}"/><path d="M-1.6-10L-4.4-28L-.6-52H.6L4.4-28L1.6-10Z" fill="${LUME}"/></g>
    <g class="z-gross"><path d="${zeigerForm.gross}" fill="${B.tinte}"/><path d="M-1.6-12L-2.8-23L-.5-76H.5L2.8-23L1.6-12Z" fill="${LUME}"/></g>
    <g class="z-sek"><path d="M-.9 24L-.7-95H.7L.9 24ZM-3 24H3V10H-3Z" fill="${B.tinte}"/></g><circle r="6.5" fill="${N.tief}"/><circle cx="-.8" cy="-1" r="4.6" fill="${N.licht}"/>`;

  const FLUEGEL = 'M-7-6C-14-22-36-25-41-13C-44-4-42 5-40 12C-34 24-14 22-7 7Q0 12 7 7C14 22 34 24 40 12C42 5 44-4 41-13C36-25 14-22 7-6Q0-11-7-6Z';
  const schluesselSvg = (p, n, x, y, name, wort) => `<g class="schluessel" data-n="${n}" transform="translate(${x} ${y})" role="slider" tabindex="0" aria-label="${name}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><circle r="45" fill="transparent"/>
      <path d="M${P(48, 305)}A48 48 0 0 1 ${P(48, 22)}L${P(44.5, 22)}A44.5 44.5 0 0 0 ${P(44.5, 305)}ZM${P(54, 20)}L${P(46.5, 42)}L${P(38.5, 20)}Z" fill="${N.nacht}"/>
      <circle r="13" cx="1.5" cy="3" fill="${N.dunkel}"/><g class="dreht"><path d="${FLUEGEL}" fill="${N.tief}" opacity=".5" transform="translate(2.5 5)"/>${form(p + 'sl' + n, FLUEGEL, [M.hell, M.grund, M.dunkel], [1.6, 2], [3, 4], `<path d="${kreis(-27, -1, 6)}${kreis(27, -1, 6)}" fill="${M.tief}"/>`)}<circle r="8" fill="${M.dunkel}"/><circle cx="-1" cy="-1.2" r="6" fill="${M.hell}"/></g>
      <text y="52" font-size="13" font-weight="700" text-anchor="middle" letter-spacing=".04em" fill="${N.nacht}">${wort}</text><circle class="fokus" r="46"/></g>`;
  const radSvg = (n, x, y, name) => `<g class="rad" data-n="${n}" transform="translate(${x} ${y})" role="slider" tabindex="0" aria-label="${name}" aria-valuemin="0" aria-valuemax="1439" aria-valuenow="0"><circle r="24" fill="transparent"/><circle cx="1.5" cy="3" r="13" fill="${N.dunkel}"/><g class="dreht"><path d="${Array.from({ length: 24 }, (_, i) => `${i ? 'L' : 'M'}${P(i % 2 ? 13.6 : 11.8, i * 15)}`).join('')}Z" fill="${n === 'zeit' ? N.nacht : R.grund}"/><path d="M-1.4-9H1.4V-2H-1.4Z" fill="${N.hell}"/></g><circle class="fokus" r="19"/></g>`;
  const hintenSvg = p => `${dose(p + 'h', '')}<g transform="translate(0 1)">${form(p + 'rw', kreis(0, 0, 113), [N.hell, 'url(#' + p + 'rv)', N.dunkel], [2, 3], [4, 5])}
      <circle r="99" fill="none" stroke="${N.dunkel}" stroke-width="1.6" opacity=".6"/>
      ${[[92, 34], [-92, 34]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="${N.tief}"/><path d="M${x - 3.6} ${y - 1.8}l7.2 3.6" stroke="${N.licht}" stroke-width="1.8"/>`).join('')}
      <circle cy="73" r="28" fill="${N.dunkel}"/><circle cx=".8" cy="74.2" r="26" fill="#1d2226"/>
      <g transform="translate(0 73)"><circle r="7" fill="${M.tief}"/><g class="unruh"><path d="${kreis(0, 0, 22)}${kreis(0, 0, 17.5)}" fill-rule="evenodd" fill="${M.grund}"/><path d="M-19-2H19V2H-19Z" fill="${M.grund}"/><circle r="4" fill="${M.hell}"/><circle cy="-19.7" r="2.6" fill="${M.hell}"/></g><path class="spirale" fill="none" stroke="#9fb4c9" stroke-width="1"/></g>
      <path d="M${P(97, -15)}A97 97 0 0 1 ${P(97, 15)}L${P(91, 15)}A91 91 0 0 0 ${P(91, -15)}Z" fill="${N.tief}"/><path d="M-1-101H5V-87H-1Z" fill="${M.grund}"/><text x="-35" y="-84" font-size="14" font-weight="700" text-anchor="middle" fill="${N.nacht}">−</text><text x="35" y="-84" font-size="14" font-weight="700" text-anchor="middle" fill="${N.nacht}">+</text>
      </g>${schluesselSvg(p, 'weck', -49, -17, 'Weckwerk aufziehen', 'WECKER')}${schluesselSvg(p, 'geh', 49, -17, 'Gehwerk aufziehen', 'UHR')}${radSvg('alarm', -54, 72, 'Weckzeit stellen')}${radSvg('zeit', 54, 72, 'Zeiger stellen')}`;

  /* Kissen: liegt flach auf dem Bett oder hängt über dem Wecker. Beide Formen haben dieselben Punkte und lassen sich mischen. */
  const FLACH = [-156, -16, -146, -30, -146, -46, -150, -62, -152, -74, -140, -82, -118, -86, -70, -104, 70, -104, 118, -86, 140, -82, 152, -74, 150, -62, 146, -46, 146, -30, 156, -16, 150, 2, 60, 5, 0, 5, -60, 5, -150, 2, -156, -16];
  const DRUEBER = [-178, 20, -152, -14, -166, -88, -150, -152, -140, -214, -104, -250, -66, -288, -40, -314, 40, -314, 66, -288, 104, -250, 140, -214, 150, -152, 166, -88, 152, -14, 178, 20, 124, 0, 62, 34, 0, 20, -62, 8, -120, 34, -178, 20];
  const kissenForm = u => { const q = FLACH.map((x, i) => z(misch(x, DRUEBER[i], u))); return `M${q[0]} ${q[1]}C${q.slice(2).join(' ')}Z`; };
  const streifen = u => [-125, -90, -54, -18, 18, 54, 90, 125].map(x => { const o = x * misch(0.94, 0.52, u), b = x * misch(1.02, 1.5, u), m = x * misch(1.05, 1.12, u), y0 = misch(-112, -330, u), y1 = misch(12, 44, u), ym = (y0 + y1) / 2, d = misch(2.6, 3.6, u); return `M${z(o - d)} ${z(y0)}Q${z(m - d)} ${z(ym)} ${z(b - d)} ${z(y1)}H${z(b + d)}Q${z(m + d)} ${z(ym)} ${z(o + d)} ${z(y0)}Z`; }).join('');
  const FALTEN = 'M-98-246C-116-180-104-108-126-26C-92-96-90-170-98-246ZM98-246C108-170 100-110 118-34C132-110 122-190 98-246ZM-30-300C-44-220-26-140-40-52C-14-130-18-220-30-300ZM44-292C48-210 36-150 50-70C66-150 64-220 44-292Z';

  const LOEFFEL = 'M-52-3C-52-9-38-11-27-9C-20-8-17-4-10-3.4L50-5Q56-5 56-1.5T50 2L-10 1.4C-17 2-20 5-27 5.6C-38 6-52 3-52-3Z';
  const loeffelSvg = id => `${form(id, LOEFFEL, [N.hell, N.grund, N.dunkel], [1, 1.6], [2, 2])}<path d="M-46-3C-45-6.5-36-7.6-29-6.6C-24-6-22-3.4-22-2C-28 1-44 1-46-3Z" fill="${N.dunkel}"/>`;

  /* Himmel über den Tag: Stunde, oben, unten */
  const HIMMEL = [[0, '#0b0e2c', '#1a1d48'], [4.6, '#14183f', '#352f66'], [6, '#5a5590', '#e08a78'], [7, '#8fb0d8', '#f7cf9c'], [8.5, '#7dbde6', '#cfe8f2'], [16.5, '#6fb4e2', '#c9e6f2'], [18.6, '#6f86bd', '#f5b270'], [20, '#40407c', '#c76a6e'], [21.5, '#14183f', '#2c2a60'], [24, '#0b0e2c', '#1a1d48']];
  const farbe = (a, b, u) => '#' + [1, 3, 5].map(i => Math.round(misch(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), u)).toString(16).padStart(2, '0')).join('');
  const himmel = h => { const i = Math.max(1, HIMMEL.findIndex(x => x[0] >= h)), a = HIMMEL[i - 1], b = HIMMEL[i], u = (h - a[0]) / (b[0] - a[0]); return [farbe(a[1], b[1], u), farbe(a[2], b[2], u)]; };
  const helle = h => klemme(Math.min((h - 5.2) / 2.2, (21 - h) / 2.2), 0, 1);

  const uhrzeit = m => { m = Math.floor(rest(m, 1440)); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
  const jetztMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes() + (d.getSeconds() + d.getMilliseconds() / 1000) / 60; };

  function aufbau(buehne, k) {
    const ruhig = matchMedia('(prefers-reduced-motion:reduce)'), p = X + '-';
    buehne.innerHTML = `<p class="zeile" role="status"></p><div class="szene"><svg viewBox="0 0 740 520" role="group" aria-label="Wecker mit zwei Glocken auf einem Nachttisch">
      <defs><linearGradient id="${p}rv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ccd3d8"/><stop offset="1" stop-color="#bac3c9"/></linearGradient><linearGradient id="${p}hi" x1="0" y1="0" x2="0" y2="1"><stop class="oben" offset="0"/><stop class="unten" offset="1"/></linearGradient><clipPath id="${p}fe"><path d="M0 0H160V196H0Z"/></clipPath></defs>
      <g class="fenster still"></g><g class="bett"></g><g class="tisch"></g>
      <path class="nacht moebel still" fill="#1a1440"/>
      <g class="lade" role="button" tabindex="0" aria-expanded="false" aria-label="Schublade öffnen"></g>
      <g class="loeffel2" role="button" tabindex="-1" aria-label="Zweiten Löffel auf den Teller legen"></g>
      <g class="teller" role="button" tabindex="0" aria-pressed="false" aria-label="Wecker auf den Teller mit Löffel stellen"></g>
      <g class="wecker"><path class="kontakt still" d="M-88 -9H84L126 3H-70Z" fill="rgba(0,0,0,.26)"/><g transform="translate(0 ${-FUSS})"><path class="flanke" fill="${R.dunkel}"/>
        <g class="kopf">${kopfSvg(p)}</g>
        <g class="leib">${fuesse(p)}<g class="vorn">${vornSvg(p, true)}
          <g class="blatt"><circle r="107" fill="transparent"/>${zeigerSvg()}
            <g class="s-gross" role="slider" tabindex="0" aria-label="Zeiger vorstellen" aria-valuemin="0" aria-valuemax="1439"><path d="M-22-104H22V-58H-22Z" fill="transparent"/><path class="fokus" d="M-9-98H9V22H-9Z"/></g>
            <g class="s-weck" role="slider" tabindex="0" aria-label="Weckzeit stellen" aria-valuemin="0" aria-valuemax="719"><path d="M-22-62H22V-14H-22Z" fill="transparent"/><path class="fokus" d="M-11-66H11V22H-11Z"/></g></g>
          <g class="still"><path d="M${P(103, -76)}A103 103 0 0 1 ${P(103, -28)}L${P(103, 156)}A103 103 0 0 1 ${P(103, 196)}Z" fill="#fff" opacity=".13"/></g></g>
          <g class="hinten" display="none">${hintenSvg(p)}</g></g></g></g>
      <g class="vorntisch still"></g>
      <g class="kissen" role="button" tabindex="0" aria-pressed="false" aria-label="Kissen über den Wecker legen"></g>
      <circle class="finger still" r="15" fill="#1b1712" opacity="0"/>
    </svg><button type="button" class="knopf drehen">Umdrehen</button><button type="button" class="knopf jetzt" hidden>Richtige Zeit</button></div>`;
    const $ = s => buehne.querySelector(s), szene = $('.szene'), svg = $('svg'), wecker = $('.wecker'), leib = $('.leib'), kopf = $('.kopf'), flanke = $('.flanke'), vorn = $('.vorn'), hinten = $('.hinten'), hammer = $('.hammer'), zittern = [...buehne.querySelectorAll('.zittert')], blatt = $('.blatt'), stopp = $('.stopp'), teller = $('.teller'), kissen = $('.kissen'), lade = $('.lade'), loeffel2 = $('.loeffel2'), zeile = $('.zeile'), finger = $('.finger'), knopfDrehen = $('.drehen'), knopfJetzt = $('.jetzt');
    const setz = (el, n, v) => el.setAttribute(n, v);

    /* ----- Zustand ----- */
    let L = {}, x = 0, hub = 0, blick = 0, versatz = 0, weck = 0, aus = false, faellig = false, gehoben = false;
    const feder = { weck: 0.36, geh: 0.55 }, winkel = { weck: 24, geh: -18, zeit: 0, alarm: 0 }, zahnweg = { weck: 0, geh: 0 };
    let auflage = 0, deckung = 0, schub = 0, zweiter = 0, lebt = false, laeutet = null, bildLaeuft = false, demo = null, sichtbar = false, sek = 0, sagtBis = 0, sekZaehl = 0;
    const tweens = new Map(), gehalten = new Set();
    { const j = jetztMin(); weck = rest(Math.ceil((j + 22) / 5) * 5, 720); }           // steht beim ersten Besuch kurz vor dem Läuten
    const zeigt = () => rest(jetztMin() + versatz, 1440);

    /* ----- Anordnung ----- */
    function layout() {
      const b = buehne.clientWidth || 665, schmal = b < 480, B0 = schmal ? Math.max(360, innerWidth) : 740; if (L.schmal === schmal && L.W === B0) return;
      L = schmal ? { schmal, W: B0, H: 432, gr: 0.94, stand: 358, ux: B0 / 2 + 10, tx: B0 + 14, tr: 90, bett: 54, kx: -78, links: 62, rechts: B0 + 40 } : { schmal, W: 740, H: 520, gr: 1.1, stand: 418, ux: 322, tx: 620, tr: 112, bett: 138, kx: 6, links: 156, rechts: 738 };
      L.contact = L.tx - L.tr - 76 * L.gr; szene.classList.toggle('schmal', schmal); setz(svg, 'viewBox', `0 0 ${L.W} ${L.H}`); x = L.ux; moebel(); alles();
    }
    function moebel() {
      const { stand: s, H: h, links: l, rechts: r, W: w, schmal } = L, o = s - 13, v = s + 9, k1 = v + (schmal ? 9 : 13), u = h - 9, ld = [l + 26, k1 + 5, r - 26, schmal ? u - 6 : u - 14];
      L.ld = ld; const fx = schmal ? w - 124 : 530, fy = schmal ? 58 : 18, fs = schmal ? 0.74 : 1;
      $('.fenster').innerHTML = `<g transform="translate(${fx} ${fy}) scale(${fs})"><path d="M-12-12H172V208H-12Z" fill="#cbbf9f"/><path d="M-12-12H172V-9H-9V208H-12Z" fill="#fffaf0"/><path d="M-9-9H168V205H-9Z" fill="#efe6d0"/><g clip-path="url(#${p}fe)"><path d="M0 0H160V196H0Z" fill="url(#${p}hi)"/><g class="sterne" fill="#f6f1d8">${[[22, 24, 1.6], [58, 14, 1.1], [98, 34, 1.4], [138, 20, 1.7], [40, 62, 1.1], [120, 70, 1.2], [76, 86, 1], [150, 98, 1.3], [14, 102, 1.2]].map(([a, b, c]) => `<circle cx="${a}" cy="${b}" r="${c}"/>`).join('')}</g>
        <g class="sonne"><circle r="15" fill="#ffd766"/><path d="M-10.6-10.6A15 15 0 0 1 10.6-10.6A15 15 0 0 0-10.6 10.6A15 15 0 0 1-10.6-10.6Z" fill="#fff0b8"/></g><g class="mond"><path d="M4-14A14.5 14.5 0 1 0 14 6A12 12 0 0 1 4-14Z" fill="#f7efcf"/></g>
        <g class="daecher"><path class="fern" d="M0 158L22 140L44 158V150H52V160L78 138L104 160H112L136 142L160 160V196H0Z"/><path class="nah" d="M0 178L34 152L68 178V196H0ZM74 196V170H82V158H90V170L118 150L160 180V196Z"/></g><g class="lichter" fill="#ffcf5e"><path d="M27 172H36V183H27ZM112 172H121V183H112ZM128 176H136V186H128Z"/></g></g>
        <path d="M76 0H84V196H76ZM0 92H160V99H0Z" fill="#efe6d0"/><path d="M76 0H78V196H76ZM0 92H160V94H0Z" fill="#fffaf0"/><path d="M0 0H160V5H5V196H0Z" fill="#000" opacity=".22"/><path d="M-20 205H180V217H-20Z" fill="#dccfae"/><path d="M-20 205H180V208H-20Z" fill="#fffaf0"/></g>`;
      $('.bett').innerHTML = `<path d="M-3000 ${s - 6}H${l - 34}Q${L.bett - 2} ${s - 6} ${L.bett - 2} ${s + 12}V${u}H-3000Z" fill="${W.dunkel}"/><path d="M-3000 ${s - 6}H${L.bett - 26}Q${L.bett - 4} ${s - 5} ${L.bett - 4} ${s + 12}V${s + 26}Q${L.bett - 60} ${s + 36} ${L.bett - 110} ${s + 28}T-3000 ${s + 30}Z" fill="${W.grund}"/><path d="M-3000 ${s - 6}H${L.bett - 26}V${s - 3}H-3000Z" fill="${W.hell}"/><path d="M-3000 ${s + 40}H${L.bett - 8}V${s + 46}H-3000ZM-3000 ${s + 52}H${L.bett - 8}V${s + 55}H-3000Z" fill="${W.streif}" opacity=".7"/>`;
      $('.tisch').innerHTML = `<path d="M${l + 14} ${u - 3}H${r - 10}L${r + 18} ${u + 5}H${l + 30}Z" fill="rgba(0,0,0,.22)"/><path d="M${l + 16} ${k1}H${l + 40}V${u}H${l + 22}ZM${r - 40} ${k1}H${r - 16}L${r - 22} ${u}H${r - 40}Z" fill="${H.tief}"/><path d="M${l + 8} ${k1}H${r - 8}V${ld[3] + 5}H${l + 8}Z" fill="${H.dunkel}"/><path d="M${l + 8} ${k1}H${l + 11}V${ld[3] + 5}H${l + 8}Z" fill="${H.licht}"/><path d="M${ld[0]} ${ld[1]}H${ld[2]}V${ld[3]}H${ld[0]}Z" fill="#33190a"/>
        <path d="M${l + 14} ${o}H${r - 14}L${r} ${v}H${l}Z" fill="${H.licht}"/><path d="M${l + 14} ${o}H${r - 14}L${r - 12} ${o + 3}H${l + 12}Z" fill="${H.hell}"/><path d="M${l + 60} ${o + 8}H${l + 230}M${l + 150} ${o + 14}H${r - 180}M${r - 150} ${o + 8}H${r - 40}" stroke="${H.grund}" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M${l} ${v}H${r}V${k1 - 2}Q${r} ${k1} ${r - 3} ${k1}H${l + 3}Q${l} ${k1} ${l} ${k1 - 2}Z" fill="${H.grund}"/><path d="M${l} ${v}H${r}V${v + 2.4}H${l}Z" fill="${H.hell}"/><path d="M${l + 3} ${k1}H${r - 3}V${k1 + 4}H${l + 6}Z" fill="#000" opacity=".28"/>`;
      const kn = (ld[0] + ld[2]) / 2 + (schmal ? -10 : 0), ky = (ld[1] + ld[3]) / 2;
      lade.innerHTML = `<path d="M${ld[0] - 4} ${ld[1] - 10}H${ld[2] + 4}V${ld[3] + 8}H${ld[0] - 4}Z" fill="transparent"/><path class="innen" fill="#4a260f"/><g class="front"><path d="M${ld[0] + 2} ${ld[1] + 1}H${ld[2] - 2}V${ld[3] - 1}H${ld[0] + 2}Z" fill="${H.grund}"/><path d="M${ld[0] + 2} ${ld[1] + 1}H${ld[2] - 2}V${ld[1] + 3.6}H${ld[0] + 4.6}V${ld[3] - 1}H${ld[0] + 2}Z" fill="${H.hell}"/><path d="M${ld[2] - 7} ${ld[1] + 4}H${ld[2] - 2}V${ld[3] - 1}H${ld[0] + 5}V${ld[3] - 5}H${ld[2] - 7}Z" fill="${H.dunkel}"/><path d="M${ld[0] + 40} ${ky - 6}C${ld[0] + 120} ${ky - 14} ${ld[0] + 150} ${ky + 6} ${ld[0] + 210} ${ky - 2}M${ld[2] - 200} ${ky + 6}C${ld[2] - 140} ${ky - 6} ${ld[2] - 90} ${ky + 8} ${ld[2] - 30} ${ky - 1}" fill="none" stroke="${H.dunkel}" stroke-width="1.6" opacity=".55"/>
        <circle cx="${kn + 2}" cy="${ky + 3}" r="11" fill="${H.tief}"/><circle cx="${kn}" cy="${ky}" r="10.5" fill="${M.dunkel}"/><circle cx="${kn - 1}" cy="${ky - 1.4}" r="8.8" fill="${M.grund}"/><path d="M${kn - 7} ${ky - 3}A7.5 7.5 0 0 1 ${kn + 1} ${ky - 8.6}A9 9 0 0 0 ${kn - 7} ${ky - 3}Z" fill="${M.hell}"/><path class="nacht" fill="#1a1440" d="M${ld[0] + 2} ${ld[1] + 1}H${ld[2] - 2}V${ld[3] - 1}H${ld[0] + 2}Z"/></g><path class="fokus" d="M${ld[0]} ${ld[1]}H${ld[2]}V${ld[3]}H${ld[0]}Z"/>`;
      setz($('.moebel'), 'd', `M-3000 ${s - 6}H${l - 34}Q${L.bett - 2} ${s - 6} ${L.bett - 2} ${s + 12}V${u}H-3000ZM${l + 14} ${o}H${r - 14}L${r} ${v}V${k1}H${r - 8}V${ld[3] + 5}H${r - 17}L${r - 22} ${u}H${r - 40}V${ld[3] + 5}H${l + 40}V${u}H${l + 22}L${l + 17} ${ld[3] + 5}H${l + 8}V${k1}H${l}V${v}Z`);
      const t = L.tr; teller.innerHTML = `<path d="M${-t} -2L${t + 8} -2L${t + 26} 8H${-t + 26}Z" fill="rgba(0,0,0,.24)"/><path d="M${-t - 6} -40H${t + 14}V20H${-t - 6}Z" fill="transparent"/><path d="M${-t * 0.5} 4H${t * 0.5}L${t * 0.6} -4H${-t * 0.6}Z" fill="${E.dunkel}"/><path d="M${-t} -13C${-t * 0.86} 3 ${-t * 0.5} 6 0 6S${t * 0.86} 3 ${t} -13Z" fill="${E.grund}"/><path d="M${t * 0.2} 6C${t * 0.6} 6 ${t * 0.88} 1 ${t} -13H${t * 0.8}C${t * 0.7} 0 ${t * 0.5} 4 ${t * 0.2} 6Z" fill="${E.dunkel}"/>
        <ellipse cy="-13" rx="${t}" ry="11" fill="${E.blau}"/><ellipse cx="-.6" cy="-13.4" rx="${t - 3}" ry="9.2" fill="${E.hell}"/><ellipse cx="1" cy="-12.4" rx="${t * 0.72}" ry="6" fill="${E.dunkel}"/><ellipse cx="2" cy="-11.4" rx="${t * 0.7}" ry="5" fill="${E.grund}"/><path d="M${t * 0.55} -19.5l7 1.5l-3 2.2l-6-1.2Z" fill="${E.tief}"/>
        <g class="l1" transform="translate(${t * 0.42} -16) rotate(-7)">${loeffelSvg(p + 'l1')}</g><g class="l2b" display="none" transform="translate(${-t * 0.3} -15) rotate(5) scale(-1 1)">${loeffelSvg(p + 'l2')}</g><path class="fokus" d="M${-t - 5} -32H${t + 10}V10H${-t - 5}Z"/>`;
      loeffel2.innerHTML = `<path d="M-60-22H64V22H-60Z" fill="transparent"/>${loeffelSvg(p + 'l3')}<path class="fokus" d="M-58-14H62V12H-58Z"/>`;
      $('.vorntisch').innerHTML = `<path d="M${-t} -13C${-t * 0.86} 3 ${-t * 0.5} 6 0 6S${t * 0.86} 3 ${t} -13C${t * 0.8} -4 ${t * 0.5} -2 0 -2S${-t * 0.8} -4 ${-t} -13Z" fill="${E.hell}"/><path d="M${-t} -13C${-t * 0.8} -4 ${-t * 0.5} -2 0 -2S${t * 0.8} -4 ${t} -13L${t - 1} -11C${t * 0.8} -1.4 ${t * 0.5} 0.6 0 0.6S${-t * 0.8} -1.4 ${-t + 1} -11Z" fill="${E.blau}"/>`;
      kissen.innerHTML = `<path class="kform" fill="${W.hell}"/><clipPath id="${p}ki"><path class="kform"/></clipPath><g clip-path="url(#${p}ki)"><path class="kform" fill="${W.grund}" transform="translate(2 4)"/><path class="kstreif" fill="${W.streif}" opacity=".75"/><path class="falten" d="${FALTEN}" fill="${W.dunkel}"/><path class="kform2" fill="${W.dunkel}" fill-rule="evenodd" transform="translate(-10 -12)"/></g><path class="kform nacht" fill="#1a1440"/><path class="kform fokus"/>`;
    }

    /* ----- Bild ----- */
    function zeiger() {
      const m = zeigt(); if (!lebt) sek = Math.floor(m * 60 % 60) * 6;
      setz($('.z-gross'), 'transform', `rotate(${z(m % 60 * 6)})`); setz($('.s-gross'), 'transform', `rotate(${z(m % 60 * 6)})`); setz($('.z-klein'), 'transform', `rotate(${z(m % 720 / 2)})`);
      setz($('.z-weck'), 'transform', `rotate(${z(weck / 2)})`); setz($('.s-weck'), 'transform', `rotate(${z(weck / 2)})`); setz($('.z-sek'), 'transform', `rotate(${z(sek)})`);
      for (const [s, w, n] of [['.s-gross', m, Math.floor(m)], ['.s-weck', weck, Math.round(weck) % 720], ['.rad[data-n=zeit]', m, Math.floor(m)], ['.rad[data-n=alarm]', weck, Math.round(weck) % 720]]) { setz($(s), 'aria-valuenow', n); setz($(s), 'aria-valuetext', uhrzeit(Math.round(w * 10) / 10) + ' Uhr'); }
      knopfJetzt.hidden = Math.abs(versatz) < 0.5 || !!demo; draussen(m / 60);
    }
    let zuletztHimmel = -1;
    function draussen(h) {
      if (Math.abs(h - zuletztHimmel) < 0.02) return; zuletztHimmel = h;
      const [o, u] = himmel(h), hell = helle(h), s = (h - 5.6) / 14.8, n = rest(h - 19.5, 24) / 10.5;
      setz($('.oben'), 'stop-color', o); setz($('.unten'), 'stop-color', u); setz($('.sterne'), 'opacity', z(1 - klemme(hell * 3, 0, 1)));
      setz($('.sonne'), 'transform', `translate(${z(misch(-10, 170, s))} ${z(176 - 150 * Math.sin(Math.PI * klemme(s, -0.1, 1.1)))})`); setz($('.mond'), 'transform', `translate(${z(misch(-16, 176, klemme(n, 0, 1)))} ${z(150 - 118 * Math.sin(Math.PI * klemme(n, 0, 1)))})`);
      setz($('.fern'), 'fill', farbe('#1d1d45', '#8fa6bd', hell)); setz($('.nah'), 'fill', farbe('#0a0b22', '#6b4a55', hell)); setz($('.lichter'), 'display', (h > 17.6 && h < 23.3) || (h > 5.2 && h < 7.4) ? 'inline' : 'none');
      buehne.querySelectorAll('.nacht').forEach(q => setz(q, 'opacity', (0.34 * (1 - hell)).toFixed(2))); svg.style.setProperty('--lume', farbe('#a9efb4', '#d6cda6', hell));
    }
    function stellung(dx = 0, dw = 0) {
      const c = Math.cos(blick * Math.PI), si = Math.sin(blick * Math.PI), ab = Math.max(0.02, Math.abs(c)), s = 30 * si;
      const y = L.stand - hub - (auflage > 0.62 ? 8 * weich((auflage - 0.62) / 0.38) : 0);
      setz(wecker, 'transform', `translate(${(x + dx).toFixed(2)} ${y.toFixed(2)}) rotate(${dw.toFixed(2)}) scale(${L.gr})`);
      setz(leib, 'transform', `translate(${z(c > 0 ? s : -s)} 0) scale(${ab.toFixed(3)} 1)`); setz(kopf, 'transform', `scale(${Math.max(0.34, ab).toFixed(3)} 1)`); setz(vorn, 'display', c > 0 ? 'inline' : 'none'); setz(hinten, 'display', c > 0 ? 'none' : 'inline');
      setz(stopp, 'transform', c > 0 ? '' : 'scale(-1 1)');
      if (si > 0.02) { const r = z(127 * ab); setz(flanke, 'display', 'inline'); setz(flanke, 'd', `M${z(-s)} -127H${z(s)}A${r} 127 0 0 1 ${z(s)} 127H${z(-s)}A${r} 127 0 0 1 ${z(-s)} -127Z`); } else setz(flanke, 'display', 'none');
      setz($('.kontakt'), 'transform', `translate(0 ${z((L.stand - y) / L.gr)})`); setz($('.kontakt'), 'opacity', z(klemme(1 - hub / 60, 0.3, 1) * (auflage > 0.6 ? 0.5 : 1)));
    }
    function beiwerk(dw = 0) {
      const tx = misch(L.tx, x, weich(auflage)), ty = L.stand + 4, an = auflage > 0.62;
      setz(teller, 'transform', `translate(${(tx + dw * 1.5).toFixed(2)} ${ty}) rotate(${(dw * 0.6).toFixed(2)})`); setz($('.vorntisch'), 'transform', `translate(${(tx + dw * 1.5).toFixed(2)} ${ty}) rotate(${(dw * 0.6).toFixed(2)})`); setz($('.vorntisch'), 'opacity', an ? 1 : 0);
      setz($('.l1'), 'transform', `translate(${z(L.tr * misch(0.42, 0.74, weich(auflage)) + zufall(-1, 1) * dw * 3)} ${z(-16 + zufall(-1, 0) * Math.abs(dw) * 4)}) rotate(${z(-7 + dw * 9)})`);
      setz($('.l2b'), 'display', zweiter >= 1 ? 'inline' : 'none'); setz($('.l2b'), 'transform', `translate(${z(-L.tr * misch(0.3, 0.74, weich(auflage)) + zufall(-1, 1) * dw * 3)} ${z(-15 + zufall(-1, 0) * Math.abs(dw) * 4)}) rotate(${z(5 - dw * 10)}) scale(-1 1)`);
      const e = weich(deckung), kx = misch(L.kx, x, e), ky = misch(L.stand - 2, L.stand - hub - 76 * L.gr, e) - Math.sin(Math.PI * e) * (L.schmal ? 70 : 120), f = kissenForm(e);
      setz(kissen, 'transform', `translate(${(kx + dw * 2).toFixed(2)} ${ky.toFixed(2)}) scale(${misch(1, L.gr, e).toFixed(3)})`); kissen.querySelectorAll('.kform').forEach(q => setz(q, 'd', f)); setz($('.kform2'), 'd', 'M-900-900H900V900H-900Z' + f); setz($('.kstreif'), 'd', streifen(e)); setz($('.falten'), 'opacity', z(klemme(e * 2 - 1, 0, 0.9)));
      const [a, b, c, d] = L.ld, tief = 24 * schub; setz($('.front'), 'transform', `translate(${z((a + c) / 2)} ${z(b + tief)}) scale(${(1 + 0.03 * schub).toFixed(3)}) translate(${z(-(a + c) / 2)} ${-b})`); setz($('.innen'), 'd', `M${a} ${b}H${c}L${z(c + 4 * schub)} ${z(b + tief + 2)}H${z(a - 4 * schub)}Z`);
      const u = weich(zweiter); setz(loeffel2, 'display', (schub > 0.3 || zweiter > 0) && zweiter < 1 ? 'inline' : 'none'); setz(loeffel2, 'transform', `translate(${z(misch((a + c) / 2 + 74, tx - L.tr * 0.3, u))} ${z(misch(b + 12, ty - 15, u) - Math.sin(Math.PI * u) * 60)}) rotate(${z(misch(-4, 5, u))}) scale(${z(misch(1, -1, u) || 0.1)} 1)`);
    }
    function mechanik() {
      for (const n of ['weck', 'geh']) { const el = $(`.schluessel[data-n=${n}]`); setz(el.querySelector('.dreht'), 'transform', `rotate(${z(winkel[n])})`); setz(el, 'aria-valuenow', Math.round(feder[n] * 100)); setz(el, 'aria-valuetext', `Feder zu ${Math.round(feder[n] * 100)} Prozent gespannt`); }
      for (const n of ['zeit', 'alarm']) setz($(`.rad[data-n=${n}] .dreht`), 'transform', `rotate(${z(winkel[n])})`);
      setz($('.stopp .kappe'), 'transform', aus ? 'translate(0 11)' : ''); setz(stopp, 'aria-pressed', aus);
    }
    function hammerAuf(w) { setz(hammer, 'transform', `rotate(${w.toFixed(2)} 0 -100)`); }
    function alles() { zeiger(); stellung(); beiwerk(); mechanik(); if (!laeutet) hammerAuf(0); knopfDrehen.textContent = 'Umdrehen'; }
    function sagen(text, sek = 0) { if (!sek && performance.now() < sagtBis) return; if (sek) { sagtBis = performance.now() + sek * 1000; k.nach(sek + 0.05, () => { if (performance.now() >= sagtBis) lage(); }); } if (zeile.textContent !== text) zeile.textContent = text; }
    function lage() {                                                        // was man gerade tun könnte
      if (demo && !laeutet) return;
      if (laeutet) return sagen(deckung > 0.5 ? 'Unter dem Kissen brummt er nur noch.' : auflage > 0.5 ? (zweiter ? 'Mit zwei Löffeln verschläft hier niemand.' : 'Auf dem Teller scheppert der Löffel mit.') : 'Er läutet. Drück den hellen Knopf.');
      if (blick > 0.5) return sagen(feder.weck > 0.97 && feder.geh > 0.97 ? 'Beide Federn sind stramm.' : 'Zieh beide Werke auf: links Wecker, rechts Uhr.');
      if (feder.weck <= 0.004) return sagen('Die Weckfeder ist abgelaufen. Dreh ihn um.');
      if (aus) return sagen('Abgestellt. Ein Druck, und er weckt wieder.');
      sagen(rest(weck - zeigt(), 720) < 125 ? 'Dreh die Zeiger vor, bis der kleine auf dem roten steht.' : 'Dreh den roten Zeiger ein Stück vor den kleinen.');
    }

    /* ----- Bewegung: eine Schleife, die nur läuft, solange sich etwas rührt ----- */
    function fahre(name, von, nach, dauer, fn, fertig) { if (ruhig.matches && !/demo|zug|zeit/.test(name)) dauer = Math.min(dauer, 0.08); tweens.set(name, { von, nach, t0: performance.now(), dauer: dauer * 1000, fn, fertig }); los(); }
    function los() { if (bildLaeuft) return; bildLaeuft = true; k.bild(() => (bildLaeuft = schritt())); }
    let ausschlag = 0;
    function schritt() {
      const jetzt = performance.now(); let weiter = false;
      for (const [n, t] of tweens) { const u = klemme((jetzt - t.t0) / t.dauer, 0, 1); t.fn(misch(t.von, t.nach, weich(u))); if (u >= 1) { tweens.delete(n); t.fertig?.(); } weiter = true; }
      let dx = 0, dw = 0;
      if (laeutet || ausschlag > 0.02) {
        const h = k.hoerzeit, folge = laeutet ? laeutet.folge : []; let a = null, b = null; for (const f of folge) { if (f.t <= h) a = f; else { b = f; break; } }
        while (folge.length > 2 && folge[1].t < h - 0.1) folge.shift();
        if (a) {
          ausschlag = a.kraft; const w = 15; if (!a.gesehen) { a.gesehen = true; geschlagen(a); }
          const u = b ? klemme((h - a.t) / (b.t - a.t), 0, 1) : klemme((h - a.t) / 0.12, 0, 1), von = a.seite ? w : -w, nach = b ? (b.seite ? w : -w) * Math.min(1, b.kraft * 2.2) : 0;
          hammerAuf(ruhig.matches ? (Math.floor(h * 2) % 2 ? 6 : -6) : misch(von, nach, weich(u)));
        }
        if (!laeutet) { ausschlag *= 0.8; hammerAuf(0); }
        if (!ruhig.matches) { dx = zufall(-1, 1) * 1.5 * ausschlag; dw = zufall(-0.7, 0.7) * ausschlag; zittern.forEach(g => setz(g, 'transform', `translate(${z(zufall(-1, 1) * ausschlag)} ${z(zufall(-1, 1) * ausschlag)})`)); }
        weiter = true;
      }
      if (blick > 0.5 && lebt) { unruhe(); weiter = true; }
      stellung(dx, dw); beiwerk(auflage > 0.62 ? dw : dw * 0.12 * (x > L.contact - 3 ? 5 : 0)); return weiter;
    }
    let tickBild = 0, tickSeite = 0;
    function unruhe() {                                                      // Unruh: eine Halbschwingung je Tick, am schnellsten im Moment des Ticks
      const u = klemme((k.hoerzeit - tickBild) / 0.25, 0, 1.1), a = misch(170, 255, feder.geh) * (ruhig.matches ? 0.3 : 1), w = Math.sin(Math.PI * u) * a * (tickSeite ? -1 : 1); setz($('.unruh'), 'transform', `rotate(${z(w)})`);
      let d = ''; for (let i = 0; i <= 40; i++) { const v = i / 40, r = misch(5, 14.5 + w / 170, v); d += (i ? 'L' : 'M') + P(r, v * 900 + w * (1 - v)); } setz($('.spirale'), 'd', d);
    }
    function geschlagen(f) {                                                 // der Hammer hat sichtbar getroffen
      if (blick > 0.5) mechanik();
      if (laeutet && auflage < 0.02 && !tweens.has('auflage') && !gehoben && deckung < 0.4) {
        const vor = x; x = klemme(x + (L.schmal ? 0.18 : 0.5) * f.kraft + zufall(-1.1, 1.1) * f.kraft * 0.8, L.schmal ? 176 : 288, L.contact);
        if (x >= L.contact - 0.5 && Math.random() < 0.45) { tellerklang(k, k.jetzt + 0.01, 0.16 * f.kraft, 1.1); if (vor < L.contact - 0.5) sagen('Jetzt stößt er an den Teller. Stell ihn drauf.', 3); }
      }
    }

    /* ----- Uhrwerk ----- */
    let tickT = 0, tickN = 0;
    function leben() { if (lebt) return; lebt = true; tickT = k.jetzt + 0.09; sekZaehl = Math.floor(zeigt() * 240) % 240; polstern(k, deckung, auflage); planen(); lage(); if (blick > 0.5) los(); }
    function planen() {
      if (tickT < k.jetzt) tickT = k.jetzt + 0.03;
      while (tickT < k.jetzt + 0.34) {
        const t = tickT, n = tickN++; ticken(k, t, n % 2, feder.geh); tickT += 0.25 + (n % 2 ? 0.006 : -0.006) + zufall(-0.0004, 0.0004);        // Abfallfehler: Tick und Tack liegen nicht genau mittig
        k.nach(Math.max(0, t - k.hoerzeit), () => { tickBild = t; tickSeite = n % 2; sekZaehl = (sekZaehl + 1) % 240; const soll = Math.floor(zeigt() * 240) % 240; if (Math.min(rest(soll - sekZaehl, 240), rest(sekZaehl - soll, 240)) > 2) sekZaehl = soll; sek = sekZaehl * 1.5; pruefe(); if (blick < 0.5) zeiger(); });
      }
      k.nach(0.12, planen);
    }
    /* Einmal in zwölf Stunden fällt ein Hebel in eine Kerbe und gibt den Hammer frei. Nach einer Dreiviertelstunde hebt ihn das Rad wieder heraus. */
    function pruefe() {
      if (tweens.has('zeit')) return;                                        // die Zeiger laufen gerade von selbst zurück
      const seit = rest(zeigt() - weck, 720), f = seit < 45; if (f === faellig) return; faellig = f;
      if (!f) { if (laeutet) schluss(); return; }
      if (!lebt) return; klack(k, k.jetzt + 0.01, 1);
      if (aus) sagen('Verschlafen! Der Knopf ist noch gedrückt.', 3); else if (feder.weck <= 0.004) sagen('Klack, und nichts. Seine Feder ist nicht aufgezogen.', 3); else laeuten();
    }
    function laeuten() { if (laeutet || aus || !faellig || feder.weck <= 0.004 || !lebt) return; laeutet = { E: feder.weck, n: 0, t: k.jetzt + 0.05, seite: 0, folge: [], quellen: [] }; sagtBis = 0; lage(); laeuteLauf(laeutet); los(); }
    function laeuteLauf(w) {
      if (laeutet !== w) return; if (w.t < k.jetzt - 0.05) w.t = k.jetzt;
      while (w.t < k.jetzt + 0.11) {
        if (w.gespannt) { w.E = Math.min(1, w.E + w.gespannt); w.gespannt = 0; }
        const s = naechster(w); if (!s) { feder.weck = 0; mechanik(); k.nach(Math.max(0, w.t - k.jetzt) + 0.25, () => { if (laeutet === w) { laeutet = null; mechanik(); sagen('Abgelaufen. Dreh ihn um und zieh ihn auf.', 6); } }); return; }
        w.folge.push(s); feder.weck = s.E; winkel.weck -= 1260 / VOLL;
        w.quellen.push(...anschlag(k, s.t, s.seite, s.kraft, { teller: auflage > 0.9 ? 1 + (zweiter >= 1) : 0, dumpf: deckung > 0.6 }));
      }
      if (w.quellen.length > 60) w.quellen.splice(0, w.quellen.length - 40);
      k.nach(0.03, () => laeuteLauf(w));
    }
    function schluss() { const w = laeutet; if (!w) return; laeutet = null; for (const q of w.quellen) if (q.t > k.jetzt) try { q.q.stop(); } catch {} druecker(k, k.jetzt + 0.02, true); mechanik(); lage(); }
    function stellen(dm) { leben(); if (dm > 0) { while (dm > 0) { const s = Math.min(dm, 20); versatz += s; dm -= s; pruefe(); } } else { versatz += dm; pruefe(); } versatz = rest(versatz + 720, 1440) - 720; kratzen(); zeiger(); if (laeutet) lage(); else sagen(`Es ist ${uhrzeit(zeigt())} Uhr.`, 1.2); }
    function weckStellen(dm) { leben(); const vor = weck; weck = rest(weck + dm, 720); if (aus) knopfDruck(false); pruefe(); kratzen(0.7); if (Math.floor(vor / 10) !== Math.floor(weck / 10)) druecker(k, k.jetzt + 0.01, false); zeiger(); const h = zeigt(), n = weck > rest(h, 720) === h < 720 ? weck : weck + 720; if (laeutet) lage(); else sagen(`Weckzeit ${uhrzeit(Math.round(n))} Uhr.`, 1.2); }
    let letztesKratzen = 0;
    function kratzen(f = 1) { const t = k.jetzt; if (t - letztesKratzen < 0.045) return; letztesKratzen = t; k.stoss({ t: t + 0.008, dauer: 0.05, freq: zufall(1500, 2100) * f, q: 1.1, art: 'rosa', pegel: zufall(0.05, 0.09), an: 0.012 }); if (Math.random() < 0.3) zahn(k, t + 0.012, 0.09, 1); }

    /* ----- Aufziehen: ein Zahn alle 26 Grad, dreieinhalb Umdrehungen bis die Feder stramm ist ----- */
    const ZAHN = 360 / 14; let festT = 0;
    function aufziehen(n, grad) {
      if (grad <= 0) return; leben(); const vorher = feder[n];
      if (vorher >= 1) { if (k.jetzt - festT > 0.6) { festT = k.jetzt; holz(k, k.jetzt + 0.01, 0.4, 1.5); k.stoss({ t: k.jetzt + 0.01, dauer: 0.09, freq: 700, bis: 1300, q: 5, pegel: 0.2, an: 0.02 }); fahre('fest', 0, 1, 0.16, u => { setz($(`.schluessel[data-n=${n}] .dreht`), 'transform', `rotate(${z(winkel[n] + 5 * Math.sin(Math.PI * u))})`); }); sagen('Stramm. Weiter geht es nicht.', 2); } return; }
      const g = Math.min(grad, (1 - vorher) * 1260 + 0.01); feder[n] = Math.min(1, vorher + g / 1260); if (n === 'weck' && laeutet) laeutet.gespannt = (laeutet.gespannt || 0) + g / 1260;
      winkel[n] += g; zahnweg[n] += g; const zahl = Math.floor(zahnweg[n] / ZAHN); zahnweg[n] -= zahl * ZAHN;
      for (let i = 0; i < Math.min(6, zahl); i++) zahn(k, k.jetzt + 0.006 + i * 0.012, misch(0.62, 1, feder[n]), feder[n]);
      mechanik(); lage(); if (n === 'weck' && faellig) laeuten();
    }

    /* ----- Umdrehen, Hinstellen, Zudecken ----- */
    let huepft = false;
    function umdrehen(nach = blick > 0.5 ? 0 : 1, dauer = 0.5) {
      const von = blick, hin = nach ? 1 : 0; if (Math.abs(von - hin) < 0.01) return; if (deckung > 0.3) zudecken(false);
      holz(k, k.jetzt + 0.01, 0.12, 1.4); fahre('blick', von, hin, dauer, v => { blick = v; if (!gehoben) hub = Math.sin(Math.PI * Math.abs(v - von) / Math.abs(hin - von)) * 13; }, () => { hub = 0; blick = hin; if (!hin) setz($('.unruh'), 'transform', ''); absetzen(0.3); mechanik(); zeiger(); lage(); });
    }
    function absetzen(p) { const t = k.jetzt + 0.01; if (auflage > 0.5) { tellerklang(k, t, 0.22 * p / 0.3); return; } holz(k, t, p); holz(k, t + zufall(0.02, 0.04), p * 0.6, 1.1); if (!laeutet) for (const s of [0, 1]) spiele(k, glocke(k.ctx, s, false), t + 0.004, 0.022 * p / 0.3, pult(k).schale[s]); }
    function aufTeller(an = auflage < 0.5) {
      const von = auflage; teller.setAttribute('aria-pressed', an); setz(teller, 'aria-label', an ? 'Wecker vom Teller nehmen' : 'Wecker auf den Teller mit Löffel stellen');
      if (deckung > 0.3) zudecken(false); k.stoss({ t: k.jetzt + 0.02, dauer: 0.28, freq: 1500, bis: 2300, q: 0.9, art: 'rosa', pegel: 0.09, an: 0.06 });
      const x0 = x; fahre('auflage', von, an ? 1 : 0, 0.62, v => { const u = Math.abs(v - von) / Math.max(0.01, Math.abs((an ? 1 : 0) - von)); auflage = v; hub = Math.sin(Math.PI * klemme(u * 1.02, 0, 1)) * 26; x = misch(x0, L.ux, u); }, () => { hub = 0; auflage = an ? 1 : 0; polstern(k, deckung, auflage); const t = k.jetzt + 0.01; if (an) { tellerklang(k, t, 0.42); tellerklang(k, t + 0.05, 0.2, 1.12); } else absetzen(0.3); lage(); if (an && !laeutet) sagen(zweiter >= 1 ? GESCHICHTE : 'Da steht er gut. Jetzt lass ihn läuten.', zweiter >= 1 ? 9 : 4); });
    }
    const GESCHICHTE = 'So wurde Anfang der 1960er ein Praktikant auf dem Feldberg wach.';
    function zudecken(an = deckung < 0.5) {
      setz(kissen, 'aria-pressed', an); setz(kissen, 'aria-label', an ? 'Kissen wegnehmen' : 'Kissen über den Wecker legen'); stoff(k, k.jetzt + 0.02, 1);
      fahre('deckung', deckung, an ? 1 : 0, 0.5, v => { deckung = v; polstern(k, klemme((v - 0.45) / 0.4, 0, 1), auflage); }, () => { deckung = an ? 1 : 0; if (!an) sagtBis = 0; lage(); if (an && !laeutet) sagen('Zugedeckt. Man hört ihn kaum noch ticken.', 4); });
    }
    function schublade(an = schub < 0.5) {
      setz(lade, 'aria-expanded', an); setz(lade, 'aria-label', an ? 'Schublade schließen' : 'Schublade öffnen'); setz(loeffel2, 'tabindex', an && !zweiter ? 0 : -1); const t = k.jetzt + 0.01;
      k.stoss({ t, dauer: 0.24, freq: 420, bis: an ? 620 : 330, q: 1.2, art: 'rosa', pegel: 0.32, an: 0.05 }); holz(k, t + 0.27, an ? 0.3 : 0.6); if (!zweiter) tellerklang(k, t + 0.26, 0.05, 1.5);
      fahre('schub', schub, an ? 1 : 0, 0.28, v => { schub = v; }, () => { schub = an ? 1 : 0; if (an && !zweiter) sagen('Noch ein Löffel. Leg ihn auf den Teller.', 4); });
    }
    function zweiterLoeffel() { if (zweiter) return; setz(loeffel2, 'tabindex', -1); zweiter = 0.001; fahre('zweiter', 0.001, 1, 0.5, v => { zweiter = Math.min(0.999, v); }, () => { zweiter = 1; const t = k.jetzt + 0.01; tellerklang(k, t, 0.4, 1.15); tellerklang(k, t + 0.07, 0.2, 1.2); beiwerk(); if (auflage > 0.5) sagen(GESCHICHTE, 9); else sagen('Zwei Löffel. Jetzt den Teller unter den Wecker.', 5); }); }
    function knopfDruck(rein = !aus) {
      if (rein === aus) return; leben(); aus = rein; const w = laeutet; if (rein && w) schluss(); else druecker(k, k.jetzt + 0.01, rein); mechanik(); lage(); if (!rein && faellig) laeuten();
    }
    function antippen(s) { const t = k.jetzt + 0.01; spiele(k, glocke(k.ctx, s, false), t, 0.2, pult(k).schale[s]); k.stoss({ t, dauer: 0.012, freq: 900, pegel: 0.05 }); if (!ruhig.matches) { ausschlag = 0.4; los(); } }
    function halten(s, an) { const g = pult(k).schale[s].gain; if (an) gehalten.add(s); else gehalten.delete(s); g.cancelScheduledValues(k.jetzt); g.setTargetAtTime(an ? 0.05 : 1, k.jetzt, an ? 0.025 : 0.01); }

    /* ----- Zeiger und Finger ----- */
    const ort = e => { const m = svg.getScreenCTM().inverse(); return new DOMPoint(e.clientX, e.clientY).matrixTransform(m); };
    const winkelUm = (e, lx, ly) => { const o = ort(e); return Math.atan2(o.y - (L.stand - hub + (ly - FUSS) * L.gr), o.x - (x + lx * L.gr)) * 180 / Math.PI; };
    /* Zug an einem Teil: fn bekommt den Weg und die Drehung seit dem letzten Ereignis. */
    function zug(el, { an, zieht, ab }) {
      let id = null, s = null;
      el.addEventListener('pointerdown', e => { if (e.button || id !== null) return; const c = an(e); if (!c) return; id = e.pointerId; el.setPointerCapture(id); el.classList.add('zieht'); s = { ...c, x0: e.clientX, y0: e.clientY, weit: 0, w: c.mitte ? winkelUm(e, ...c.mitte) : 0 }; });
      el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; let dw = 0; if (s.mitte) { const w = winkelUm(e, ...s.mitte); dw = rest(w - s.w + 180, 360) - 180; s.w = w; } const f = L.W / svg.clientWidth; s.weit = Math.max(s.weit, Math.hypot(e.clientX - s.x0, e.clientY - s.y0)); zieht?.({ dw, dx: (e.clientX - s.x0) * f, dy: (e.clientY - s.y0) * f, s }); });
      const los = e => { if (e.pointerId !== id) return; id = null; el.classList.remove('zieht'); ab?.({ s, getippt: e.type === 'pointerup' && s.weit < 7, abbruch: e.type === 'pointercancel', dx: (e.clientX - s.x0) * L.W / svg.clientWidth }); s = null; };
      el.addEventListener('pointerup', los); el.addEventListener('pointercancel', los); abbrueche.push(() => { id = null; s = null; el.classList.remove('zieht'); });
    }
    const abbrueche = [];
    zug(blatt, {
      an(e) {
        const o = ort(e), dx = (o.x - x) / L.gr, dy = (o.y - (L.stand - hub - FUSS * L.gr)) / L.gr, r = Math.hypot(dx, dy), w = Math.atan2(dx, -dy) * 180 / Math.PI, nah = a => Math.abs(rest(w - a + 180, 360) - 180) * Math.PI / 180 * r;
        const g = nah(zeigt() % 60 * 6), a = nah(weck / 2), welch = r < 66 && a < 15 && a < g ? 'weck' : g < 13 ? 'gross' : r < 64 && a < 30 ? 'weck' : 'gross';
        return r < 8 ? null : { mitte: [0, 0], welch };
      },
      zieht({ dw, s }) { if (s.welch === 'weck') weckStellen(dw * 2); else stellen(dw / 6); }, ab() { lage(); }
    });
    for (const el of buehne.querySelectorAll('.schluessel')) { const n = el.dataset.n, mitte = [n === 'weck' ? -49 : 49, -17]; zug(el, { an: () => ({ mitte }), zieht: ({ dw }) => { if (dw > 0) aufziehen(n, dw); }, ab: ({ getippt }) => { if (getippt) halbe(n); } }); }
    for (const el of buehne.querySelectorAll('.rad')) { const n = el.dataset.n, mitte = [n === 'alarm' ? -54 : 54, 72]; zug(el, { an: () => ({ mitte }), zieht: ({ dw }) => rad(n, dw), ab: lage }); }
    function rad(n, dw) { winkel[n] += dw; if (n === 'alarm') weckStellen(dw / 6); else stellen(dw / 6); mechanik(); }
    function halbe(n, grad = 180, dauer = 0.42) { let vor = 0; fahre('zug-' + n, 0, grad, dauer, v => { aufziehen(n, v - vor); vor = v; }); }
    zug($('.griff'), {
      an: () => ({ von: x }), zieht({ dx, s }) { if (s.weit < 7) return; if (!gehoben) { gehoben = true; tweens.delete('blick'); blick = Math.round(blick); holz(k, k.jetzt + 0.01, 0.1, 1.5); if (deckung > 0.3) zudecken(false); if (auflage > 0.5) { aufTeller(false); tweens.delete('auflage'); auflage = 0; } } hub = 18; x = klemme(s.von + dx, L.schmal ? 130 : 292, L.tx); los(); stellung(); beiwerk(); },
      ab({ getippt }) { if (getippt) return umdrehen(); if (!gehoben) return; gehoben = false; if (x > L.contact + 26) return aufTeller(true); const x0 = x; x = Math.min(x, L.contact); fahre('hub', 18, 0, 0.12, v => { hub = v; x = misch(x, Math.min(x0, L.contact), 0.5); }, () => { hub = 0; absetzen(0.5); }); }
    });
    const schieben = (el, richtung, tu, stand) => zug(el, { an: () => ({}), ab: ({ getippt, dx, abbruch }) => { if (!abbruch && (getippt || dx * richtung * (stand() ? -1 : 1) > 26)) tu(); } });
    schieben(teller, -1, () => aufTeller(), () => auflage > 0.5); schieben(kissen, 1, () => zudecken(), () => deckung > 0.5);
    stopp.addEventListener('pointerdown', e => { if (!e.button) knopfDruck(); });
    for (const el of buehne.querySelectorAll('.schale')) { const s = +el.dataset.s; el.addEventListener('pointerdown', e => { if (e.button) return; el.setPointerCapture(e.pointerId); const seite = blick > 0.5 ? 1 - s : s; el.seite = seite; if (laeutet) halten(seite, true); else antippen(seite); }); for (const a of ['pointerup', 'pointercancel']) el.addEventListener(a, () => { if (gehalten.has(el.seite)) halten(el.seite, false); }); }
    lade.addEventListener('click', () => schublade()); loeffel2.addEventListener('click', zweiterLoeffel); knopfDrehen.addEventListener('click', () => umdrehen());
    function richtig(dauer = 0.6) { const von = versatz, nach = Math.abs(versatz) < 720 ? 0 : versatz; faellig = rest(jetztMin() - weck, 720) < 45; if (laeutet) schluss(); fahre('zeit', von, nach, dauer, v => { versatz = v; kratzen(); zeiger(); }, () => { versatz = 0; faellig = rest(zeigt() - weck, 720) < 45; zeiger(); lage(); }); }
    knopfJetzt.addEventListener('click', () => { knopfDrehen.focus({ preventScroll: true }); richtig(); });

    /* ----- Tastatur ----- */
    const TASTE = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 };
    szene.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; const el = e.target, r = TASTE[e.key], druck = e.key === 'Enter' || e.key === ' ', c = el.classList; if (el.tagName === 'BUTTON' || (!r && !druck)) return; e.preventDefault();
      if (r) { if (c.contains('s-gross')) stellen(r * 3); else if (c.contains('s-weck')) weckStellen(r * 5); else if (c.contains('schluessel')) { if (r > 0) aufziehen(el.dataset.n, Math.min(180, r * 26)); } else if (c.contains('rad')) rad(el.dataset.n, r * 18); return; }
      if (e.repeat && !c.contains('schluessel')) return;
      if (c.contains('schluessel')) { if (e.repeat) aufziehen(el.dataset.n, 26); else halbe(el.dataset.n); } else if (c.contains('stopp')) knopfDruck(); else if (c.contains('schale')) antippen(+el.dataset.s); else if (el === teller) aufTeller(); else if (el === kissen) zudecken(); else if (el === lade) schublade(); else if (el === loeffel2) { zweiterLoeffel(); teller.focus(); }
    });
    for (const a of ['pointerdown', 'keydown']) buehne.addEventListener(a, leben);

    new IntersectionObserver(e => { sichtbar = e[0].isIntersecting; if (sichtbar && !lebt) zeiger(); }).observe(buehne);
    setInterval(() => { if (sichtbar && !lebt && !document.hidden) zeiger(); }, 1000);
    new ResizeObserver(layout).observe(buehne); layout(); faellig = rest(zeigt() - weck, 720) < 45; lage();

    function zeigeFinger(lx, ly, an = 0.5) { setz(finger, 'opacity', an); setz(finger, 'cx', z(x + lx * L.gr)); setz(finger, 'cy', z(L.stand + (ly - FUSS) * L.gr)); }
    return {
      async vorfuehren() {
        demo = { versatz, weck, E: feder.weck, aus }; deckung = 0; polstern(k, 0, auflage); aus = false; schub = 0; faellig = rest(zeigt() - weck, 720) < 45; alles(); leben(); knopfJetzt.hidden = true; sagen('Vier Schläge in der Sekunde.', 1.4);
        await k.warte(1.2); umdrehen(1); await k.warte(0.75); sagen('Das Weckwerk hat eine eigene Feder.', 2); feder.weck = Math.min(feder.weck, 0.45);
        zeigeFinger(-49 - 30, -17); let v0 = 0; fahre('demo', 0, 540, 1.5, v => { aufziehen('weck', v - v0); v0 = v; const [a, b] = pol(30, winkel.weck - 90); zeigeFinger(-49 + a, -17 + b); });
        await k.warte(1.75); setz(finger, 'opacity', 0); umdrehen(0); await k.warte(0.75);
        weck = rest(Math.round(zeigt() / 5) * 5 + 25, 720); faellig = false; zeiger(); const ziel = rest(weck - zeigt(), 720) + 0.6, a0 = versatz; sagen('Vorstellen bis zur Weckzeit.', 1.3);
        fahre('demo', 0, ziel, 1.3, v => { versatz = a0 + v; kratzen(); pruefe(); zeiger(); const [a, b] = pol(82, zeigt() % 60 * 6); zeigeFinger(a, b); }); await k.warte(1.4); setz(finger, 'opacity', 0);
        await k.warte(3.2); { const [a, b] = pol(158, 72); zeigeFinger(a, b); } await k.warte(0.25); knopfDruck(true); await k.warte(0.35); setz(finger, 'opacity', 0); await k.warte(1.3);
        const d = demo; demo = null; if (d) { weck = d.weck; const von = versatz; faellig = rest(jetztMin() + d.versatz - weck, 720) < 45; fahre('zeit', von, d.versatz, 0.5, v => { versatz = v; kratzen(); zeiger(); }, () => { faellig = rest(zeigt() - weck, 720) < 45; }); if (!auflage) { const x0 = x; fahre('heim', x0, L.ux, 0.4, v => { x = v; }); } await k.warte(0.6); knopfDruck(d.aus); zeiger(); lage(); await k.warte(0.5); }
      },
      ruhe({ eingriff } = {}) {
        lebt = false; laeutet = null; bildLaeuft = false; gehalten.clear(); ausschlag = 0; sagtBis = 0; hub = 0; gehoben = false; setz(finger, 'opacity', 0); zittern.forEach(g => g.removeAttribute('transform'));
        const offen = [...tweens.keys()]; tweens.clear(); blick = Math.round(blick); auflage = Math.round(auflage); deckung = Math.round(deckung); schub = Math.round(schub); zweiter = zweiter ? 1 : 0;
        if (demo && !eingriff) { versatz = demo.versatz; weck = demo.weck; aus = demo.aus; } else if (offen.includes('zeit') && !eingriff) versatz = 0; demo = null;
        if (!eingriff) { abbrueche.forEach(f => f()); blick = 0; if (!auflage) x = L.ux; }
        faellig = rest(zeigt() - weck, 720) < 45; alles(); lage();
      }
    };
  }

  Museum.exponat({
    id: X, name: 'Glockenwecker', zeit: 'Massenware aus dem Schwarzwald, von den 1880er Jahren bis etwa 1980',
    bedienung: 'Dreh den großen Zeiger vor, bis der kleine auf dem roten Weckzeiger steht: Dann läutet es, bis du den hellen Knopf drückst. Auf der Rückseite ziehst du beide Federn auf, und Teller, Kissen und Schublade darfst du auch benutzen.',
    schild: {
      was: 'Um 1900 waren rund 70 Prozent aller Uhren aus dem Schwarzwald Wecker. Wer in der Fabrik arbeitete, musste pünktlich sein, und einfache, sparsam gebaute Werke nach amerikanischem Vorbild machten den Wecker erschwinglich. Er hatte zwei Federn, eine für die Uhr und eine nur fürs Läuten.',
      ende: 'Um 1980 hatten billige Quarzwerke die mechanischen Uhrwerke weitgehend vom Markt verdrängt. Danach nahm das Telefon dem Wecker die Arbeit ab: 2025 sagten in einer Umfrage 74 Prozent der Smartphone-Nutzer, das Gerät habe ihren Wecker ganz oder größtenteils ersetzt.',
      klang: 'Ein Tick besteht aus drei Schlägen: Die Unruh stößt den Anker an, das Ankerrad gibt ihr neuen Schwung, dann fällt sein nächster Zahn hart auf den Anker. Bei Weckern passiert das oft viermal in der Sekunde. Der Hammer dagegen sitzt selbst auf einem Anker und schlägt so schnell, wie seine eigene Feder ihn treibt. Lässt sie nach, wird das Läuten langsamer und matter. Jede Glockenschale klingt in mehreren Tönen, die nicht zueinander passen, und zwei Schalen zusammen klingen erst recht schief.'
    },
    quellen: [
      { titel: 'Uhrensammlung der Stadt Schramberg: Babywecker „Nutmeg“, Junghans, zum Anteil der Wecker um 1900', url: 'https://bawue.museum-digital.de/object/1340' },
      { titel: 'Uhrensammlung der Stadt Schramberg: Junghans Weckerwerk 10, amerikanische Bauweise', url: 'https://bawue.museum-digital.de/object/1339' },
      { titel: 'Uhrenindustriemuseum Villingen-Schwenningen: Glockenwecker, Mauthe, 1920 bis 1923', url: 'https://bawue.museum-digital.de/object/1251' },
      { titel: 'Deutsches Uhrenmuseum: Die Schwarzwälder Uhrenindustrie im 20. Jahrhundert', url: 'https://blog.deutsches-uhrenmuseum.de/2018/10/25/uhrenindustrie-im-20-jhd/' },
      { titel: 'Deutsches Uhrenmuseum: Kein Wetter ohne Wecker, der Praktikant auf dem Feldberg', url: 'https://blog.deutsches-uhrenmuseum.de/2017/07/24/wetterstation/' },
      { titel: 'Bitkom: Was das Smartphone heute alles ersetzt, 2025', url: 'https://www.bitkom.org/Presse/Presseinformation/Wecker-Kamera-Navi-was-das-Smartphone-heute-alles-ersetzt' },
      { titel: 'Witschi: Prüfung von mechanischen Uhren, Schlaggeräusch der Ankerhemmung (PDF)', url: 'https://www.witschi.com/wp-content/uploads/firmwares/PUrQ7loZ/20251118_-witschi_pruefmethoden-mechanischer-uhren_de.pdf' },
      { titel: 'Wikipedia (englisch): Balance wheel, Schlagzahl von Weckern', url: 'https://en.wikipedia.org/wiki/Balance_wheel' },
      { titel: 'Schweizer Patent CH297902A: Weckerwerk, Hammer auf der Ankerwelle', url: 'https://patents.google.com/patent/CH297902A/de' },
      { titel: 'Marolt und Lefeber: Transcribing Recordings of Bell-Playing Clocks, 88 gemessene Uhrenglocken (PDF)', url: 'https://archives.ismir.net/ismir2010/paper/000057.pdf' },
      { titel: 'Wikipedia (englisch): Alarm clock, Mechanik mit zwei Glocken', url: 'https://en.wikipedia.org/wiki/Alarm_clock' }
    ],
    mini: `<svg viewBox="0 0 240 200" aria-hidden="true"><path d="M66 195H172L216 200H78Z" fill="rgba(0,0,0,.22)"/><g transform="translate(118 199.5) scale(.535) translate(0 ${-FUSS})">${kopfSvg(X + '-m-').replace(/ (role|tabindex|aria-label|aria-pressed)="[^"]*"| class="[a-z]+"|<(circle|path) class="fokus"[^>]*>/g, '')}${fuesse(X + '-m-')}${vornSvg(X + '-m-', false)}<g transform="rotate(205)"><path d="${zeigerForm.weck}" fill="${R.grund}"/></g><g transform="rotate(-52)"><path d="M-7 14V-60H7V14Z" fill="${B.tinte}"/></g><g transform="rotate(48)"><path d="M-5 16V-90H5V16Z" fill="${B.tinte}"/></g><circle r="9" fill="${B.tinte}"/></g></svg>`,
    probe(k, t) {                                                            // ein paar Ticks, die Auslösung, und dann läutet es
      pult(k).ab.gain.value = 2.3;
      for (let i = 0; i < 4; i++) ticken(k, t + i * 0.25 + (i % 2 ? -0.006 : 0), i % 2, 0.8);
      const w = { E: 1, n: 0, t: t + 0.97, seite: 0 }; klack(k, t + 0.93);
      for (let s; (s = naechster(w)) && s.t < t + 2.35;) anschlag(k, s.t, s.seite, s.kraft);
      return 3;
    },
    aufbau
  });
})();
