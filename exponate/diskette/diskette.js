/* Diskettenlaufwerk, 3,5 Zoll. Jeder Kopfschritt ist ein Ereignis { t, spur } auf der Audio-Uhr:
   Aus derselben Liste entstehen der Klang (folge) und das Bild (treibe). */
(() => {
  'use strict';

  /* ---------- Technik (Datenblatt Tandy 1000 HX: 80 Spuren, 300/min, 3 ms je Spur, 15 ms Beruhigung, 0,5 s Anlauf) */
  const SPUREN = 80, SCHRITT = 0.003, RUHEZEIT = 0.015, UMLAUF = 0.2, ANLAUF = 0.5;

  /* ---------- Klang: der einzelne Schritt */
  /* Resonanzen von Rotor, Schlitten und Blech: [Hz, Stärke, Abklingzeit]. Wechselnde Vorzeichen, sonst löschen sich Nachbarn dazwischen aus. */
  const MODEN = [[112, 0.4, 0.015], [226, -0.55, 0.009], [345, 0.5, 0.007], [560, -0.42, 0.007], [930, 0.36, 0.006], [1480, -0.28, 0.0045], [2300, 0.18, 0.0034], [3450, -0.08, 0.0022]];
  const ANSCHLAG = [[148, 0.6, 0.022], [352, 0.75, 0.017], [688, 0.65, 0.013], [1130, 0.55, 0.01], [1870, 0.36, 0.007], [2850, 0.18, 0.004]];
  const lager = new Map();                       // je Abtastrate: Schrittkerne und Motorschleife

  function kern(sr, moden, ton, klick) {
    const n = Math.floor(sr * 0.09), d = new Float32Array(n); let tief = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr; let x = 0;
      for (const [f, a, ab] of moden) x += a * Math.sin(6.28319 * f * ton * t) * Math.exp(-t / ab);
      tief += 0.42 * (Math.random() * 2 - 1 - tief);
      d[i] = (x + tief * klick * Math.exp(-t / 0.0012)) * Math.min(1, t / 0.0004);
    }
    return d;
  }
  /* Vier Wicklungsphasen des Motors, einwärts und auswärts leicht verschieden, dazu der Anschlag. */
  function klangteile(sr) {
    if (!lager.has(sr)) lager.set(sr, {
      schritt: [0, 1, 2, 3, 4, 5, 6, 7].map(i => kern(sr, MODEN, [1, 1.012, 0.994, 1.018][i & 3] * (i > 3 ? 0.97 : 1), [0.6, 0.5, 0.66, 0.46][i & 3])),
      anschlag: [1, 1.03, 0.96].map(f => kern(sr, ANSCHLAG, f, 0.9)), motor: motorschleife(sr)
    });
    return lager.get(sr);
  }

  /* Eine dichte Folge von Schritten in einen Puffer rechnen. schritte: [{ z, spur, ri, kraft, an }], z ab t in Sekunden. */
  function folge(k, t, schritte, pegel = 0.5) {
    const ctx = k.ctx, sr = ctx.sampleRate, teile = klangteile(sr), n = Math.ceil((schritte.at(-1).z + 0.095) * sr);
    const b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0), PHASE = [1, 0.9, 0.97, 0.86];
    for (const s of schritte) {
      const p = s.spur & 3, K = s.an ? teile.anschlag[Math.floor(Math.random() * 3)] : teile.schritt[p + (s.ri < 0 ? 4 : 0)];
      const g = s.kraft * (s.an ? 1 : PHASE[p]) * (0.95 + Math.random() * 0.1), o = Math.round(s.z * sr), ende = Math.min(K.length, n - o);
      for (let i = 0; i < ende; i++) d[o + i] += K[i] * g;
    }
    const q = k.merke(ctx.createBufferSource()), g = ctx.createGain();
    q.buffer = b; g.gain.value = pegel; q.connect(g); g.connect(k.aus); g.connect(k.hall('gehaeuse', 0.3)); q.start(t);
    return { q, g, ende: t + b.duration };
  }
  /* Gleicht die Resonanzen aus, damit beim Spielen kein Ton herausknallt: Pegel der Obertöne aus dem Schrittkern. */
  const ausgleich = new Map();
  function tonkraft(sr, f) {
    const key = sr + '/' + f.toFixed(1); if (ausgleich.has(key)) return ausgleich.get(key);
    const K = klangteile(sr).schritt[0]; let e = 0;
    for (let h = 1; h <= 12; h++) { let c = 0, s = 0; const w = 6.28319 * f * h / sr; for (let i = 0; i < K.length; i++) { c += K[i] * Math.cos(w * i); s += K[i] * Math.sin(w * i); } e += (c * c + s * s) * 2; }
    const g = Math.min(1.1, 0.36 * (0.34 / (Math.sqrt(e) * f / sr)) ** 0.75); ausgleich.set(key, g); return g;
  }
  /* Fahrt von Spur zu Spur; ueber = Schrittbefehle, die am Anschlag vor Spur 0 verpuffen. */
  function fahrplan(von, nach, ueber = 0, dt = SCHRITT) {
    const n = Math.abs(nach - von), ri = Math.sign(nach - von) || -1, s = [];
    for (let i = 1; i <= n; i++) s.push({ z: (i - 1) * dt, spur: von + ri * i, ri, kraft: n < 4 ? 0.8 : i === n ? 0.72 : 0.46 });
    /* Am Anschlag springt der blockierte Motor nach jeder vollen Phasenfolge zurück: jeder vierte Befehl knallt. */
    for (let i = 0; i < ueber; i++) s.push({ z: (n + i) * dt, spur: nach, ri, kraft: i & 3 ? 0.06 : 0.27 + 0.08 * Math.random(), an: true });
    return s;
  }

  /* Spindel: fünf Umdrehungen als nahtlose Schleife. Die Scheibe schleift in ihrer Hülle, bei jeder Umdrehung gleich. */
  function motorschleife(sr) {
    const n = Math.round(sr), u = n / 5, grund = Float32Array.from({ length: Math.ceil(u) }, () => Math.random() * 2 - 1), d = new Float32Array(n);
    let a = 0, b = 0, c = 0;
    for (let lauf = 0; lauf < 2; lauf++) for (let i = 0; i < n; i++) {        // zweiter Durchgang mit eingeschwungenen Filtern
      const w = (i % u) / u, um = x => 0.5 + 0.5 * Math.cos(6.28319 * (w - x));
      const reiben = 0.2 + 0.75 * um(0.18) ** 3 + 0.4 * um(0.61) ** 9, x = (grund[Math.floor(i % u)] * 0.75 + (Math.random() * 2 - 1) * 0.5) * reiben;
      a += 0.24 * (x - a); b += 0.24 * (a - b); c += 0.045 * (b - c);
      const t = i / n;
      d[i] = (b - c) * 1.5 + 0.1 * (0.8 + 0.2 * um(0.3)) * (Math.sin(6.28319 * 120 * t) + 0.55 * Math.sin(6.28319 * 240 * t + 1) + 0.22 * Math.sin(6.28319 * 605 * t));
    }
    return d;
  }
  function spindelAn(k, t, pegel = 0.2) {
    const ctx = k.ctx, q = k.merke(ctx.createBufferSource()), g = ctx.createGain(), roh = klangteile(ctx.sampleRate).motor, b = ctx.createBuffer(1, roh.length, ctx.sampleRate);
    b.copyToChannel(roh, 0); q.buffer = b; q.loop = true;
    q.playbackRate.setValueAtTime(0.12, t); q.playbackRate.exponentialRampToValueAtTime(1, t + ANLAUF);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pegel * 1.25, t + 0.2); g.gain.linearRampToValueAtTime(pegel, t + ANLAUF + 0.15);
    q.connect(g); g.connect(k.aus); g.connect(k.hall('gehaeuse', 0.3)); q.start(t);
    k.stoss({ t, dauer: 0.03, freq: 300, q: 1.2, pegel: 0.16 });
    return { aus(t2) { g.gain.cancelScheduledValues(t2); g.gain.setValueAtTime(pegel, t2); g.gain.linearRampToValueAtTime(0, t2 + 0.42); q.playbackRate.cancelScheduledValues(t2); q.playbackRate.setValueAtTime(1, t2); q.playbackRate.exponentialRampToValueAtTime(0.1, t2 + 0.42); q.stop(t2 + 0.45); } };
  }

  /* ---------- Klang: Einschub und Auswurf */
  const nah = x => x * (0.96 + Math.random() * 0.08);
  function klangSchieben(k, t, dauer, pegel = 0.1) {
    k.stoss({ t, dauer, freq: nah(900), bis: nah(1900), q: 0.8, art: 'rosa', pegel, an: dauer * 0.3 });
    for (let z = 0.02; z < dauer; z += 0.03 + Math.random() * 0.04) k.stoss({ t: t + z, dauer: 0.006, freq: nah(2300), q: 2, pegel: pegel * 0.5 });
  }
  function klangSchieber(k, t, richtung = 1) {                       // Metallschieber gleitet auf oder schnappt zu
    k.stoss({ t, dauer: 0.05, freq: nah(richtung > 0 ? 2300 : 3300), bis: nah(richtung > 0 ? 3300 : 2100), q: 2.5, pegel: 0.13, an: 0.012 });
    k.koerper({ t: t + 0.05, pegel: 0.1, moden: [[1910, 0.7, 0.035], [2780, 0.6, 0.03], [4120, 0.25, 0.02]] });
  }
  function klangRaste(k, t) {                                        // zwei Schläge: Riegel springt, Korb fällt auf die Spindel
    const h = k.hall('gehaeuse', 0.3), zwei = (o) => { o.connect(h); };
    zwei(k.stoss({ t, dauer: 0.012, freq: nah(1900), q: 0.9, pegel: 0.34 }));
    zwei(k.koerper({ t, pegel: 0.24, moden: [[238, 0.6, 0.05], [642, 0.55, 0.04], [1340, 0.5, 0.03], [2520, 0.25, 0.018]] }));
    const u = t + 0.066;
    zwei(k.stoss({ t: u, dauer: 0.02, freq: nah(1100), q: 0.8, pegel: 0.46 }));
    zwei(k.koerper({ t: u, pegel: 0.4, moden: [[126, 0.8, 0.075], [318, 0.65, 0.055], [774, 0.5, 0.045], [1620, 0.34, 0.03], [2950, 0.12, 0.03]] }));
    k.koerper({ t: u + 0.012, pegel: 0.05, moden: [[2140, 0.6, 0.13], [3370, 0.3, 0.09]] });
    return u;
  }
  function klangKnopf(k, t, leer) {
    k.stoss({ t, dauer: 0.007, freq: nah(2100), q: 1.2, pegel: 0.26 });
    k.koerper({ t, pegel: leer ? 0.24 : 0.16, moden: [[410, 0.6, 0.03], [980, 0.5, 0.02], [1840, 0.3, 0.014]] });
  }
  function klangAuswurf(k, t) {
    const h = k.hall('gehaeuse', 0.3); klangKnopf(k, t);
    const u = t + 0.055;                                             // Korb hebt sich, Feder schiebt
    k.stoss({ t: u, dauer: 0.016, freq: nah(1500), q: 0.8, pegel: 0.6 }).connect(h);
    k.koerper({ t: u, pegel: 0.5, moden: [[172, 0.7, 0.06], [455, 0.6, 0.05], [1080, 0.5, 0.035], [2210, 0.25, 0.02]] }).connect(h);
    k.koerper({ t: u + 0.004, pegel: 0.075, moden: [[1460, 0.5, 0.2], [2330, 0.45, 0.16], [3480, 0.25, 0.11]] });
    k.stoss({ t: u + 0.01, dauer: 0.11, freq: 1300, bis: 2400, q: 0.8, art: 'rosa', pegel: 0.24, an: 0.03 });
    klangSchieber(k, u + 0.05, -1);
    k.stoss({ t: u + 0.13, dauer: 0.012, freq: nah(800), q: 0.9, pegel: 0.28 });
  }

  /* ---------- Beethoven, Für Elise, eine Oktave tiefer. Linke und rechte Hand greifen so ineinander, dass eine Stimme reicht. */
  const TON = { c: -9, d: -7, e: -5, f: -4, g: -2, a: 0, h: 2 };
  const hz = n => 440 * 2 ** ((TON[n[0]] + (n.includes('#') ? 1 : 0) + (parseInt(n.at(-1)) - 4) * 12) / 12);
  const THEMA = 'e4 d#4 e4 h3 d4 c4|a3 e2 a2 c3 e3 a3|h3 e2 g#2 e3 g#3 h3|c4 e2 a2 e3 e4 d#4|e4 d#4 e4 h3 d4 c4|a3 e2 a2 c3 e3 a3|h3 e2 g#2 e3 c4 h3';
  const MITTE = 'a3 e2 a2 h3 c4 d4|e4 g2 c3 g3 f4 e4|d4 g2 h2 f3 e4 d4|c4 e2 a2 e3 d4 c4|h3 e2 e3 e4 e3 e4|d#4 e4 d#4 e4 d#4 e4';
  const ELISE = ('e4 d#4|' + THEMA + '|' + MITTE + '|d#4 e4 e4 d#4|' + THEMA + '|a3:4').split('|').map(t => t.split(' ').map(n => n.split(':')));
  const SECHZEHNTEL = 0.185;

  /* ---------- Zeichnung */
  const S = 2.4, LIEGT = 0.72;                                       // Bildpunkte je Millimeter; Stauchung waagerechter Flächen
  const NABE = 238, SCHLITZ = 327, ANSATZ = SCHLITZ + 82, WEG = 38;  // Mitte der eingelegten Diskette, Schlitz, Diskette davor, Kopfhub
  const FARBE = { gelesen: '#ffc400', formatiert: '#8fe3d6', kaputt: '#ff5b40' };

  /* Handschrift als Federstriche, damit sie überall gleich aussieht: [Pfad, Vorschub] */
  const HAND = {
    B: ['M0 0V-34M0 -34C15 -37 18 -20 1 -18M1 -18C23 -20 20 2 0 0', 23], F: ['M0 0V-34H18M0 -18H13', 20], E: ['M17 -34H0V0H17M0 -18H13', 22], S: ['M17 -30C10 -38 -2 -34 1 -25C4 -17 18 -18 17 -8C16 2 3 3 -1 -5', 22],
    r: ['M0 0V-20M0 -12C3 -20 8 -22 12 -18', 14], i: ['M0 0V-20M1 -29v.5', 8], e: ['M1 -10H14C14 -24 0 -23 0 -9C0 3 10 2 14 -4', 18], f: ['M4 0V-26C4 -36 12 -36 15 -32M-2 -19H12', 14], l: ['M0 -34V-5C0 0 3 1 6 -1', 9],
    k: ['M0 0V-34M12 -20L1 -9L13 0', 16], a: ['M13 -17C4 -24 -1 -15 0 -8C1 3 11 1 13 -8M13 -20V-5C13 0 15 1 18 -1', 21], p: ['M0 -20V12M0 -12C4 -23 15 -22 14 -9C13 2 3 3 0 -4', 18], u: ['M0 -20V-7C0 3 10 1 12 -7M12 -20V0', 17], ü: ['M0 -20V-7C0 3 10 1 12 -7M12 -20V0M3 -29v.5M10 -30v.5', 17],
    t: ['M4 -30V-6C4 0 8 1 11 -1M-3 -20H11', 14], s: ['M12 -17C5 -24 -1 -15 4 -11C10 -8 14 -6 10 -2C7 2 1 1 -1 -3', 15], '?': ['M0 -27C1 -38 15 -36 13 -26C12 -19 6 -19 6 -10M6 -1v.5', 16], 1: ['M0 -26L8 -34V0', 15], 9: ['M13 -25C10 -37 -1 -34 0 -24C1 -15 13 -17 13 -26C13 -14 11 -5 5 0', 18]
  };
  const hand = (wort, x, y, gr, farbe, dicke = 4.4) => { let v = 0; const p = [...wort].map(z => { const [d, w] = HAND[z], g = `<path transform="translate(${v} ${v % 3 - 1})" d="${d}"/>`; v += w; return g; }).join('');
    return `<g transform="translate(${x} ${y}) scale(${gr}) skewX(-7)" fill="none" stroke="${farbe}" stroke-width="${dicke / gr}" stroke-linecap="round" stroke-linejoin="round">${p}</g>`; };

  const DISKETTEN = [
    { id: 'briefe', name: 'Briefe 1991', tut: 'wird gelesen', farbe: ['#2458b5', '#1b4590', '#5d8be0'], streifen: '#e0402f', wort: hand('Briefe', -66, 64, 1.12, '#1d3587') + hand('1991', -64, 102, 0.8, '#1d3587') },
    { id: 'leer', name: 'leer', tut: 'wird formatiert', farbe: ['#34303b', '#25222b', '#69636f'], streifen: '#9a94a3', wort: hand('leer', -56, 92, 1.5, '#4a4650', 5) },
    { id: 'kaputt', name: 'Spiele, kaputt?', tut: 'hat eine beschädigte Spur', farbe: ['#ee6a1f', '#cb5313', '#ffa15f'], streifen: '#f3b71b', wort: hand('Spiele', -60, 63, 0.95, '#1f1c22') + '<path d="M-68 52L46 46" stroke="#b3211c" stroke-width="5" stroke-linecap="round"/>' + hand('kaputt?', -66, 101, 0.98, '#b3211c') },
    { id: 'elise', name: 'Für Elise', tut: 'spielt Musik auf dem Schrittmotor', farbe: ['#0f8375', '#0a675c', '#4bb8a8'], streifen: '#0f8375', wort: hand('Für', -66, 66, 1.12, '#1f1c22') + hand('Elise', -34, 102, 1.05, '#1f1c22') }
  ];

  const KOERPER = 'M-102 -113H88L108 -93V107a6 6 0 0 1-6 6H-102a6 6 0 0 1-6-6V-107a6 6 0 0 1 6-6z';
  function diskette(d, vor) {                                        // 90 x 94 mm, Schieber oben, Etikett unten
    const [g, s, l] = d.farbe;
    return `<path d="${KOERPER}" fill="${g}"/><g clip-path="url(#${vor}form)"><path d="M100 -113V105H-108V113H108V-113z" fill="${s}"/><path d="M-108 113V-113H88V-109H-104V113z" fill="${l}"/></g>
      <path d="M-62 -113H72V-34H-62z" fill="${s}"/><path d="M-94 -96l7-10 7 10z" fill="${s}"/>
      <path d="M8 -108H48V-42H8z" fill="#1c1719"/><path d="M8 -80H48V-42H8z" fill="#4c3a33"/>
      <g class="schieber"><path fill-rule="evenodd" d="M-54 -113H64V-36H-54zM14 -103V-48H40V-103z" fill="#c3c9cd"/><path d="M58 -113H64V-36H-54V-41H58z" fill="#959da3"/><path d="M-54 -36V-113H64V-110H-51V-36z" fill="#eef1f2"/><path d="M-44 -76H4M-44 -70H4" stroke="#a9b0b5" stroke-width="2"/></g>
      <path d="M-88 14a4 4 0 0 1 4-4H84a4 4 0 0 1 4 4V113H-88z" fill="#f7f3e8"/><path d="M80 10H84a4 4 0 0 1 4 4V113H80z" fill="#ddd6c4"/><path d="M-88 14a4 4 0 0 1 4-4H84a4 4 0 0 1 4 4V24H-88z" fill="${d.streifen}"/>
      <path d="M-78 71H76M-78 107H76" stroke="#cfc8b6" stroke-width="1.6"/>${d.wort}
      <path d="M-104 92h11v13h-11zM93 92h11v13H93z" fill="#1c1719"/>`;
  }

  /* Tasten: weiße Tasten der kleinen und eingestrichenen Oktave bis e′, das sind 330 Schritte pro Sekunde */
  const NAMEN = ['c', 'cis', 'd', 'dis', 'e', 'f', 'fis', 'g', 'gis', 'a', 'b', 'h'];
  const tasten = von => { const r = []; for (let m = von; m <= 64; m++) { const n = m % 12, s = [1, 3, 6, 8, 10].includes(n); r.push({ m, schwarz: s, name: NAMEN[n] + (m >= 60 ? '′' : ''), f: 440 * 2 ** ((m - 69) / 12) }); } return r; };

  const AUFTEILUNG = {
    breit: { W: 740, H: 584, y0: 0, gx: 16, gw: 700, cx: 366, oben: 8, ob: 27, px: 36, pw: 660, teil: 8, kx: 128, kb: 48, von: 48, ky: 476, kh: 94,
      platz: i => ({ x: [125, 128, 609, 604][i], y: [84, 219, 85, 220][i], s: 0.79, f: LIEGT, r: [-4, 3, 3, -5][i] }) },
    schmal: { W: 420, H: 620, y0: 30, gx: 6, gw: 402, cx: 207, oben: 32, ob: 47, px: 16, pw: 382, teil: 4.6, kx: 11, kb: 57, von: 53, ky: 451, kh: 116,
      platz: i => ({ x: 57 + i * 102, y: 610, s: 0.385, f: 1, r: [-2, 1.5, -1, 2.5][i] }) }
  };

  function szene(L) {
    const { W, H, y0, gx, gw, cx, oben, ob, px, pw, teil, kx, kb, ky, kh } = L, gr = gx + gw, breit = L === AUFTEILUNG.breit, X = x => cx + x;
    const boden = breit ? 566 : 566, bx = px + (pw - SPUREN * teil) / 2;
    const schraube = (x, y, r = 4) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.78}" fill="#d9dee1"/><path d="M${x - r * 0.6} ${y + 0.6}L${x + r * 0.6} ${y - 0.8}" stroke="#5f666d" stroke-width="1.4"/>`;
    const gehaeuse = `
      <path d="M${gx + 14} ${boden}H${W - 2}L${W - 22} ${boden + 16}H${gx + 22}z" fill="rgba(0,0,0,.22)"/>
      <path d="M${gx + 26} ${boden - 2}h44v12h-44zM${gr - 70} ${boden - 2}h44v12h-44z" fill="#2c2730"/>
      <path d="M${gx} 300V${oben + 9}a9 9 0 0 1 9-9H${gr - 9}a9 9 0 0 1 9 9V300z" fill="#efe6d0"/>
      <path d="M${gr - 12} ${oben}H${gr - 9}a9 9 0 0 1 9 9V300H${gr - 12}z" fill="#d8ccb0"/>
      <path d="M${gx} 300V${oben + 9}a9 9 0 0 1 9-9H${gr - 9}V${oben + 3}H${gx + 11}a8 8 0 0 0-8 8V300z" fill="#fbf6e8"/>
      <path d="M${gx} 300H${gr}V${boden - 5}a5 5 0 0 1-5 5H${gx + 5}a5 5 0 0 1-5-5z" fill="#dccfb2"/>
      <path d="M${gr - 12} 300H${gr}V${boden - 5}a5 5 0 0 1-5 5H${gx + 5}a5 5 0 0 1-5-5V${boden - 12}H${gr - 12}z" fill="#bfb191"/>
      <path d="M${gx} ${boden - 12}V300H${gr}V303H${gx + 3}V${boden - 12}z" fill="#f8f1de"/>`;
    /* Links Schalter und Taktanzeige, rechts Lüftungsschlitze: nur auf der breiten Bühne */
    const front = !breit ? '' : `
      <path d="M${gx + 24} 308h176v57h-176z" fill="#cdbf9f"/><path d="M${gx + 27} 311h173v54h-173z" fill="#e6dcc3"/><path d="M${gx + 27} 363h173v2h-173z" fill="#f8f1de"/>
      <path d="M${gx + 38} 321h44v32h-44z" fill="#241f28"/><path d="M${gx + 38} 321h44v3h-44z" fill="#120e15"/><path d="M${gx + 45} 329h11M${gx + 45} 337h11M${gx + 45} 345h11M${gx + 56} 329v16M${gx + 64} 329h11M${gx + 64} 337h11M${gx + 64} 345h11M${gx + 75} 329v16" stroke="#ff5b40" stroke-width="3" stroke-linecap="square"/>
      ${[[98, 'Turbo', 5], [148, 'Reset', 0]].map(([x, n, tief]) => `<path d="M${gx + x} 320h38v20h-38z" fill="#b3a585"/><path d="M${gx + x} ${318 + tief}h38v${18 - tief * 0.4}h-38z" fill="#f4ecd8"/><path d="M${gx + x + 33} ${318 + tief}h5v${18 - tief * 0.4}h-5z" fill="#d8ccb0"/><text class="druck" x="${gx + x + 19}" y="356" text-anchor="middle">${n}</text>`).join('')}
      ${[0, 1, 2, 3, 4, 5].map(i => `<path d="M${X(150)} ${313 + i * 8.6}h${gr - X(150) - 26}v4h-${gr - X(150) - 26}z" fill="#b3a585"/><path d="M${X(150)} ${316 + i * 8.6}h${gr - X(150) - 26}v1.6h-${gr - X(150) - 26}z" fill="#f4ecd8"/>`).join('')}
      <path d="M${gx + 30} 470h48v66h-48z" fill="#bfb191"/><path d="M${gx + 33} 473h42v60h-42z" fill="#3a343f"/><path d="M${gx + 36} 476h36v27h-36z" fill="#5b5462"/><path d="M${gx + 36} 476h36v3h-36z" fill="#85808d"/><path d="M${gx + 54} 483v12" stroke="#fff" stroke-width="3"/><circle cx="${gx + 54}" cy="518" r="5" fill="none" stroke="#fff" stroke-width="2.6"/>
      ${[0, 1, 2, 3, 4, 5, 6].map(i => `<path d="M${gr - 76} ${474 + i * 10}h48v5h-48z" fill="#b3a585"/><path d="M${gr - 76} ${478 + i * 10}h48v1.6h-48z" fill="#f4ecd8"/>`).join('')}`;
    /* Der Ausschnitt: Schnittkanten rot gestrichen wie an Schaumodellen */
    const innen = `
      <path d="M${X(-137)} ${ob - 6}h274V296h-274z" fill="#d83a2a"/><path d="M${X(-137)} ${ob - 6}h274v2h-270V296h-4z" fill="#f0705c"/>
      <path d="M${X(-131)} ${ob}h262V290h-262z" fill="#2b2530"/><path d="M${X(-131)} ${ob}h262v8h-262z" fill="#a32519"/>
      <g clip-path="url(#diskette-oeffnung)">
        <path d="M${X(-126)} 50C${X(-104)} 50 ${X(-112)} 66 ${X(-88)} 66H${X(-34)}V${ob}H${X(-126)}z" fill="#b9b3a7"/><path d="M${X(-114)} ${ob}C${X(-114)} 48 ${X(-100)} 62 ${X(-88)} 66M${X(-98)} ${ob}V56M${X(-82)} ${ob}V64M${X(-66)} ${ob}V64M${X(-50)} ${ob}V64" stroke="#918b80" stroke-width="1.6" fill="none"/><path d="M${X(-36)} ${ob}V66" stroke="#d83a2a" stroke-width="3"/>
        <path d="M${X(-124)} 66H${X(124)}V300H${X(-124)}z" fill="#8e969d"/><path d="M${X(-124)} 66H${X(124)}V72H${X(-116)}V300H${X(-124)}z" fill="#cdd3d7"/><path d="M${X(116)} 72H${X(124)}V300H${X(116)}z" fill="#646b73"/>
        <path d="M${X(-116)} 72H${X(116)}V80H${X(-116)}z" fill="#747c84"/>
        <path d="M${X(-34)} 80H${X(66)}V178H${X(-34)}z" fill="#3e424a"/>
        <path d="M${X(-110)} 84H${X(-42)}V150H${X(-110)}z" fill="#1f6d52"/><path d="M${X(-110)} 84H${X(-42)}V87H${X(-107)}V150H${X(-110)}z" fill="#46967a"/><path d="M${X(-104)} 60H${X(-46)}V78H${X(-104)}z" fill="#26222b"/><path d="M${X(-104)} 60H${X(-46)}V63H${X(-104)}z" fill="#57515f"/>
        <path d="M${X(-98)} 98h30v18h-30zM${X(-98)} 126h18v14h-18z" fill="#211d26"/><path d="M${X(-98)} 98h30v3h-30zM${X(-98)} 126h18v2.5h-18z" fill="#55505d"/><path d="M${X(-95)} 95v3M${X(-88)} 95v3M${X(-81)} 95v3M${X(-74)} 95v3M${X(-95)} 116v3M${X(-88)} 116v3M${X(-81)} 116v3M${X(-74)} 116v3" stroke="#d9dee1" stroke-width="2.6"/>
        <path d="M${X(-72)} 124h6v4h-6zM${X(-72)} 132h6v4h-6zM${X(-60)} 98h8v5h-8zM${X(-60)} 108h8v5h-8zM${X(-60)} 140h12v5h-12z" fill="#e2b64a"/><path d="M${X(-60)} 122h9v9h-9z" fill="#c3c9cd"/>
        <path d="M${X(76)} 92H${X(110)}V146H${X(76)}z" fill="#a6adb3"/><path d="M${X(76)} 92H${X(110)}V95H${X(79)}V146H${X(76)}z" fill="#d9dee1"/>${schraube(X(93), 104)}${schraube(X(93), 134)}<path d="M${X(68)} 100h12v14h-12z" fill="#211d26"/>
        <g transform="translate(${cx} ${NABE}) scale(1 ${LIEGT})"><circle r="98" fill="#7b838b"/><circle r="86" fill="#1f6d52"/><circle r="74" cy="3" fill="#575e66"/><circle r="74" fill="#b4bbc0"/><path d="M-74 0A74 74 0 0 1 0 -74L0 -66A66 66 0 0 0 -66 0z" fill="#e6eaec"/>
          <g class="spindel"><path d="M0 -52A52 52 0 0 1 45 -26L36 -21A42 42 0 0 0 0 -42zM0 52A52 52 0 0 1 -45 26L-36 21A42 42 0 0 0 0 42z" fill="#8f979e"/><circle r="29" fill="#d9dee1"/><circle r="29" fill="none" stroke="#979fa6" stroke-width="3"/><circle r="8" fill="#4b5159"/><path d="M12 8h13v7H12z" fill="#e2b64a"/></g></g>
        <path d="M${X(-114)} 170h7v112h-7z" fill="#5f666d"/><path d="M${X(107)} 170h7v112h-7z" fill="#545b62"/>${[...Array(9)].map((_, i) => `<path d="M${X(-115)} ${177 + i * 7}l9 4M${X(106)} ${177 + i * 7}l9 4" stroke="#e6eaec" stroke-width="2.4"/>`).join('')}
      </g>`;
    const schnitt = `<g class="schnitt" transform="translate(${cx} ${NABE}) scale(1 ${LIEGT})" display="none"><g class="blende"><circle r="104" fill="#d83a2a"/><circle r="100" fill="#26202a"/><circle r="97" fill="#4b3a34"/><path d="M0 0L-97 0A97 97 0 0 1 -48 -84z" fill="#5f4b43"/><path d="M0 0L97 0A97 97 0 0 1 48 84z" fill="#3b2d29"/>
      <g class="ringe" fill="none">${[...Array(SPUREN)].map((_, i) => `<circle r="${(95 - i * 53 / 79).toFixed(2)}" stroke-width=".8"/>`).join('')}</g>
      <circle r="36" fill="#6b554c"/><g class="nabe"><circle r="31" fill="#c3c9cd"/><path d="M-31 0A31 31 0 0 1 0 -31V-26A26 26 0 0 0 -26 0z" fill="#f1f4f5"/><path d="M-6 -6h12v12h-12z" fill="#2b2530"/><path d="M12 5h13v8h-13z" fill="#2b2530"/><circle cx="-17" cy="-9" r="4.5" fill="#d83a2a"/></g></g></g>`;
    const kopf = `<g clip-path="url(#diskette-oeffnung)">
        <path d="M${X(-29)} 82h6v92h-6z" fill="#d9dee1"/><path d="M${X(-25)} 82h2v92h-2z" fill="#8e969d"/>
        <path d="M${X(38)} 94h11v78h-11z" fill="url(#diskette-gewinde)"/><path d="M${X(46)} 94h3v78h-3z" fill="rgba(60,30,0,.35)"/>
        <path d="M${X(18)} 88h52v8h-52z" fill="#747c84"/>${schraube(X(23), 92, 3)}${schraube(X(65), 92, 3)}
        <path d="M${X(20)} 56h48v32h-48z" fill="#c3c9cd"/><path d="M${X(58)} 56h10v32h-10zM${X(20)} 84h48v4h-48z" fill="#8f979e"/><path d="M${X(20)} 56h48v3h-45v29h-3z" fill="#f1f4f5"/><path d="M${X(29)} 64h24v16h-24z" fill="#5a2f16"/><path class="spule" d="M${X(31)} 66h9v12h-9z" fill="#e08a3c"/><path class="spule" d="M${X(42)} 66h9v12h-9z" fill="#e08a3c"/>
        <g class="schlitten griff" data-griff="kopf">
          <path d="M${X(-24)} 122H${X(38)}L${X(24)} 158L${X(21)} 188H${X(-1)}L${X(-6)} 158z" fill="rgba(0,0,0,.25)"/>
          <path d="M${X(-62)} 104h34v13h-34z" fill="#c9772c"/><path d="M${X(-62)} 108h34M${X(-62)} 112h34" stroke="#8f4d15" stroke-width="1.4"/>
          <path d="M${X(-27)} 116H${X(27)}L${X(15)} 152L${X(12)} 178H${X(-12)}L${X(-15)} 152z" fill="#dfe3e6"/><path d="M${X(14)} 116H${X(27)}L${X(15)} 152L${X(12)} 178H${X(5)}z" fill="#a9b1b7"/><path d="M${X(-27)} 116h3L${X(-12)} 152L${X(-9)} 178H${X(-12)}L${X(-15)} 152z" fill="#fff"/><path d="M${X(-5)} 126h10l-2 26h-6z" fill="#5f666d"/>
          <path d="M${X(-9)} 165h18v13h-18z" fill="#2b2530"/><path d="M${X(-2)} 165h4v13h-4z" fill="#e2b64a"/>
          <path d="M${X(-36)} 98H${X(56)}V122H${X(-36)}z" fill="#484d56"/><path d="M${X(-36)} 98H${X(56)}V101H${X(-33)}V122H${X(-36)}z" fill="#7d8590"/><path d="M${X(-36)} 118H${X(56)}V122H${X(-36)}z" fill="#30343b"/>${schraube(X(-14), 109)}${schraube(X(14), 109)}<path d="M${X(35)} 102h17v15h-17z" fill="#e2b64a"/><path d="M${X(47)} 102h5v15h-5zM${X(35)} 114h17v3h-17z" fill="#ad8023"/>
          <path d="M${X(-46)} 86H${X(66)}V190H${X(-46)}z" fill="transparent"/>
        </g></g>`;
    const blende = `
      <path d="M${X(-131)} 305h262v63h-262z" fill="#a89a7a"/><path d="M${X(-128)} 308h256v57h-256z" fill="#eadfc7"/><path d="M${X(-128)} 308h256v3h-253v54h-3z" fill="#fbf6e8"/><path d="M${X(122)} 311h6v54h-256v-5h250z" fill="#c8bb9b"/>
      <path d="M${X(-36)} 316h72l-6 26h-60z" fill="#cbbe9f"/><path d="M${X(-32)} 336h64l-2 6h-60z" fill="#f4ecd8"/>
      <path d="M${X(-117)} 321h234v12h-234z" fill="#231e22"/><path d="M${X(-117)} 330h234v3h-234z" fill="#4a424a"/>
      <path d="M${X(-106)} 345h20v9h-20z" fill="#a89a7a"/><path class="lampe" d="M${X(-104)} 347h16v5h-16z" fill="#3f5a3c"/>
      <g class="griff auswurf" data-griff="auswurf" role="button" tabindex="0" aria-label="Auswurftaste"><path d="M${X(65)} 317h62v58h-62z" fill="transparent"/><path d="M${X(74)} 342h42v15h-42z" fill="#8f8263"/><g class="knopfteil"><path d="M${X(76)} 341h38v13h-38z" fill="#d3c6a6"/><path d="M${X(76)} 341h38v3h-38z" fill="#fbf6e8"/><path d="M${X(109)} 344h5v10h-5z" fill="#b6a886"/></g></g>`;
    const leiste = `<g class="griff leiste" data-griff="leiste" role="slider" tabindex="0" aria-label="Schreib-Lese-Kopf" aria-valuemin="0" aria-valuemax="79" aria-valuenow="0">
      <path d="M${px - 3} 375h${pw + 6}v70h-${pw + 6}z" fill="#bfb191"/><path d="M${px} 377h${pw}v65h-${pw}z" fill="#241f28"/><path d="M${px} 377h${pw}v4h-${pw}z" fill="#120e15"/>
      <text class="meldung" x="${bx}" y="400"></text><text class="spurzahl" x="${bx + SPUREN * teil - 1}" y="400" text-anchor="end"></text>
      <g class="balken">${[...Array(SPUREN)].map((_, i) => `<rect x="${(bx + i * teil).toFixed(1)}" y="409" width="${(teil * 0.72).toFixed(1)}" height="20"/>`).join('')}</g>
      <g class="zeiger"><path d="M${bx + teil * 0.36 - 1.7} 406h3.4v24l5.3 8h-14l5.3 -8z" fill="#fff"/></g></g>`;
    const T = tasten(L.von); let w = 0;
    for (const t of T) { t.x = t.schwarz ? kx + w * kb : kx + w++ * kb; }
    const taste = t => t.schwarz
      ? `<g class="griff taste dunkel" data-griff="taste" data-m="${t.m}" role="button" tabindex="-1" aria-label="${t.name}"><path d="M${t.x - (kb < 55 ? 24 : 26.5)} ${ky}h${kb < 55 ? 48 : 53}v${kh * 0.5}h-${kb < 55 ? 48 : 53}z" fill="transparent"/><g class="hub"><path d="M${t.x - 15} ${ky}h30v${kh * 0.46}h-30z" fill="#1d1920"/><path class="flaeche" d="M${t.x - 15} ${ky}h30v${kh * 0.38}h-30z" fill="#3b3541"/><path d="M${t.x - 15} ${ky}h3v${kh * 0.38}h-3z" fill="#6c6575"/></g></g>`
      : `<g class="griff taste hell" data-griff="taste" data-m="${t.m}" role="button" tabindex="-1" aria-label="${t.name}"><g class="hub"><path d="M${t.x + 1} ${ky}h${kb - 2}v${kh - 3}a3 3 0 0 1-3 3h-${kb - 8}a3 3 0 0 1-3-3z" fill="#c4b99f"/><path class="flaeche" d="M${t.x + 1} ${ky}h${kb - 2}v${kh - 12}h-${kb - 2}z" fill="#f7f1e2"/><path d="M${t.x + 1} ${ky}h3v${kh - 12}h-3z" fill="#fffdf6"/><path d="M${t.x + kb - 5} ${ky}h4v${kh - 12}h-4z" fill="#ddd3bd"/><text x="${t.x + kb / 2}" y="${ky + kh - 21}" text-anchor="middle">${t.name}</text></g></g>`;
    const kw = w * kb, tastatur = `<path d="M${kx - 4} ${ky + kh + 8}h${kw + (breit ? 40 : 14)}l-10 -18h-20z" fill="rgba(0,0,0,.22)"/>
      <path d="M${kx - 10} ${ky - 1}a8 8 0 0 1 8-8h${kw + 4}a8 8 0 0 1 8 8v${kh + 4}a6 6 0 0 1-6 6h-${kw + 8}a6 6 0 0 1-6-6z" fill="#3c3643"/><path d="M${kx - 10} ${ky + 6}v-7a8 8 0 0 1 8-8h${kw + 4}a8 8 0 0 1 6 3h-${kw + 7}a8 8 0 0 0-8 8z" fill="#6c6575"/><path d="M${kx + kw} ${ky - 6}h4a6 6 0 0 1 6 6v${kh + 3}a6 6 0 0 1-6 6h-${kw + 8}a6 6 0 0 1-6-6h${kw + 10}z" fill="#29242e"/><path d="M${kx - 1} ${ky - 2}h${kw + 2}v${kh + 2}h-${kw + 2}z" fill="#1a161d"/>
      <g class="tasten" role="group" aria-label="Klaviatur für den Schrittmotor">${T.filter(t => !t.schwarz).map(taste).join('')}${T.filter(t => t.schwarz).map(taste).join('')}</g>`;
    return `<svg viewBox="0 ${y0} ${W} ${H}" role="group" aria-label="Aufgeschnittener Computer mit Diskettenlaufwerk">
      <defs><clipPath id="diskette-form"><path d="${KOERPER}"/></clipPath><clipPath id="diskette-oeffnung"><path d="M${X(-131)} ${ob}h262V290h-262z"/></clipPath>
        <clipPath id="diskette-schacht"><path d="M${X(-131)} ${ob + 8}h262V290h-262zM-400 ${SCHLITZ}H1400V1400H-400z"/></clipPath><clipPath id="diskette-iris"><circle r="104"/></clipPath>
        <pattern id="diskette-gewinde" width="11" height="6" patternUnits="userSpaceOnUse"><path d="M0 0h11v6H0z" fill="#c9962f"/><path d="M0 4L11 1V4L0 7zM0 -2L11 -5V-2L0 1z" fill="#8a611a"/></pattern></defs>
      ${gehaeuse}${front}${innen}${blende}${leiste}${tastatur}
      <g class="ablage"></g><g clip-path="url(#diskette-schacht)"><g class="schacht"></g></g><g clip-path="url(#diskette-oeffnung)">${schnitt}</g>${kopf}<g class="frei"></g></svg><p class="leise" aria-live="polite"></p>`;
  }

  const mini = `<svg viewBox="0 0 240 200" aria-hidden="true"><defs><clipPath id="diskette-m-f"><path d="M0 0H122L134 9V80H0z"/></clipPath></defs>
    <path d="M22 196H238L226 200H22z" fill="rgba(0,0,0,.22)"/>
    <path d="M12 70V28a6 6 0 0 1 6-6H222a6 6 0 0 1 6 6V70z" fill="#efe6d0"/><path d="M220 22h2a6 6 0 0 1 6 6V70h-8z" fill="#d0c4a7"/><path d="M12 70V28a6 6 0 0 1 6-6H222V25H20a5 5 0 0 0-5 5V70z" fill="#fffaf0"/>
    <path d="M44 30H196V66H44z" fill="#d83a2a"/><path d="M48 34H192V66H48z" fill="#2b2530"/><path d="M56 40H184V66H56z" fill="#8e969d"/><ellipse cx="120" cy="64" rx="52" ry="22" fill="#d9dee1"/><path d="M68 66a52 24 0 0 1 104 0z" fill="#4b3a34"/><path d="M106 34h28l-6 26h-16z" fill="#eef1f2"/><path d="M122 34h12l-6 26h-8z" fill="#a9b1b7"/><path d="M150 38h26v16h-26z" fill="#c9962f"/>
    <path d="M12 70H228V192a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4z" fill="#d9ccae"/><path d="M218 70h10V192a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4v-4H218z" fill="#b8aa89"/><path d="M12 188V70H228V73H15V188z" fill="#fbf6e8"/>
    <path d="M38 82H202V122H38z" fill="#b0a281"/><path d="M40 84H200V120H40z" fill="#eadfc7"/><path d="M46 90H194V99H46z" fill="#231e22"/><path d="M50 107h18v7H50z" fill="#3fbf52"/><path d="M168 106h24v9h-24z" fill="#b6a886"/>
    <g transform="translate(53 97)"><path d="M6 0H140V82H14z" fill="rgba(0,0,0,.22)"/><g clip-path="url(#diskette-m-f)"><path d="M0 -20H134V80H0z" fill="#2458b5"/><path d="M127 0H134V80H0V74H127z" fill="#1b4590"/><path d="M0 0H4V80H0z" fill="#5d8be0"/><path d="M14 22H120V80H14z" fill="#f7f3e8"/><path d="M14 22H120V31H14z" fill="#e0402f"/><path d="M114 31H120V80H114z" fill="#ddd6c4"/><path d="M26 48C34 36 38 58 46 46S58 40 64 48 80 40 88 47M26 65C36 56 42 72 52 62S66 60 72 64" fill="none" stroke="#1d3587" stroke-width="5" stroke-linecap="round"/></g></g></svg>`;

  /* ---------- Probe für das Regal: Einlegen, Anlauf, Spur 0 suchen, lesen */
  function probe(k, t) {
    klangSchieben(k, t, 0.17, 0.12); klangSchieber(k, t + 0.1); const u = klangRaste(k, t + 0.19), m = spindelAn(k, u + 0.09);
    let z = u + 0.42;
    folge(k, z, fahrplan(34, 0, 9)); z += 43 * SCHRITT + 0.2;
    for (const [von, nach, dann] of [[0, 1, 0.215], [1, 2, 0.215], [2, 3, 0.215], [3, 30, 0.3], [30, 31, 0.215], [31, 32, 0.2]]) { folge(k, z, fahrplan(von, nach)); z += Math.abs(nach - von) * SCHRITT + dann; }
    m.aus(z); return z + 0.5 - t;
  }

  /* ---------- Das Gerät */
  function aufbau(buehne, k) {
    const ruhig = matchMedia('(prefers-reduced-motion:reduce)');
    let L, svg, el, spur = 28, plan = 28, ereignisse = [], stimmen = [], spindel = null, winkel = 0, tempo = 0;
    let lauf = 0, treibt = false, drin = null, mechanik = false, taste = null, folgt = null, spieler = null, zeigt = '', ansage = '', gestossen = false, eigen = false, frei = 0;
    const zustand = new Array(SPUREN).fill(null), finger = new Map(), D = DISKETTEN.map((d, i) => ({ ...d, i, ort: 'ablage' }));

    /* --- Bild --- */
    function baue() {
      const schmal = buehne.clientWidth > 0 && buehne.clientWidth <= 480; L = schmal ? AUFTEILUNG.schmal : AUFTEILUNG.breit;
      buehne.innerHTML = szene(L); svg = buehne.querySelector('svg');
      el = Object.fromEntries(['ablage', 'schacht', 'frei', 'schnitt', 'blende', 'nabe', 'spindel', 'schlitten', 'lampe', 'knopfteil', 'meldung', 'spurzahl', 'zeiger', 'leiste', 'auswurf', 'leise'].map(n => [n, buehne.querySelector('.' + n)]));
      el.ringe = [...svg.querySelectorAll('.ringe circle')]; el.balken = [...svg.querySelectorAll('.balken rect')]; el.spulen = [...svg.querySelectorAll('.spule')];
      el.tasten = new Map([...svg.querySelectorAll('.taste')].map(t => [+t.dataset.m, t])); el.tasten.get(L.von).setAttribute('tabindex', '0');
      el.gewinde = svg.querySelector('#diskette-gewinde');
      for (const d of D) {
        const t = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        t.innerHTML = `<g class="griff scheibe" data-griff="diskette" data-i="${d.i}" role="button" tabindex="0"><path class="schatten" d="${KOERPER}" fill="rgba(0,0,0,.22)"/>${diskette(d, 'diskette-')}</g>`;
        d.g = t.firstElementChild; d.schieber = d.g.querySelector('.schieber'); d.schatten = d.g.querySelector('.schatten');
        el.ablage.append(d.g); if (d.ort === 'drin') einbau(d); else heim(d);
      }
      zustand.forEach((_, i) => faerbe(i, zustand[i])); setzeKopf(spur); schreibe(zeigt || leerText());
    }
    const leerText = () => 'Laufwerk leer. Wähle eine Diskette.';
    function schreibe(text, laut) { if (zeigt !== text) el.meldung.textContent = zeigt = text; if (laut && ansage !== text) el.leise.textContent = ansage = text; }
    function faerbe(i, art) { zustand[i] = art; el.ringe[i].setAttribute('stroke', art ? FARBE[art] : 'none'); el.balken[i].setAttribute('fill', art ? FARBE[art] : '#574f60'); }
    function leeren() { for (let i = 0; i < SPUREN; i++) if (zustand[i]) faerbe(i, null); }
    function setzeKopf(s) {
      spur = s; el.schlitten.setAttribute('transform', `translate(0 ${(s / 79 * WEG).toFixed(2)})`); el.zeiger.setAttribute('transform', `translate(${(s * L.teil).toFixed(1)} 0)`);
      el.gewinde.setAttribute('patternTransform', `translate(0 ${(s * 1.5) % 6})`); if (!ruhig.matches) el.spulen.forEach((p, i) => p.setAttribute('fill', (s & 1) === i ? '#ffc06b' : '#b3621f'));
      el.spurzahl.textContent = 'Spur ' + s; el.leiste.setAttribute('aria-valuenow', s); el.leiste.setAttribute('aria-valuetext', 'Spur ' + s);
    }
    const lampe = an => el.lampe.setAttribute('fill', an ? '#54e36a' : '#3f5a3c');
    const drehe = w => { el.nabe.setAttribute('transform', `rotate(${w})`); el.spindel.setAttribute('transform', `rotate(${w})`); };

    /* Disketten: x, y, s = Größe, f = Stauchung (1 aufrecht, 0,72 liegend), r = Drehung, h = Höhe über dem Grund, o = Schieber offen */
    function lege(d, w) {
      Object.assign(d, w);
      d.g.setAttribute('transform', `translate(${d.x.toFixed(1)} ${d.y.toFixed(1)}) scale(${d.s.toFixed(3)} ${(d.s * d.f).toFixed(3)}) rotate(${d.r.toFixed(2)})`);
      d.schatten.setAttribute('transform', `translate(${5 + d.h * 14} ${5 + d.h * 24})`); d.schieber.setAttribute('transform', `translate(${(-46 * d.o).toFixed(1)} 0)`);
    }
    function ebene(d, wo) { if (d.g.parentNode === wo) return; const f = document.activeElement === d.g; wo.append(d.g); if (f) d.g.focus({ preventScroll: true }); }
    const benenne = d => d.g.setAttribute('aria-label', d.ort === 'drin' ? `Diskette „${d.name}“ liegt im Laufwerk, noch einmal starten` : `Diskette „${d.name}“ einlegen, ${d.tut}`);
    function platz(d) { const p = L.platz(d.i); return { ...p, y: p.f === 1 ? p.y - 113 * p.s + 36 : p.y, h: 0, o: 0 }; }
    function heim(d) { d.ort = 'ablage'; ebene(d, el.ablage); lege(d, platz(d)); benenne(d); }
    function einbau(d) { d.ort = 'drin'; drin = d; ebene(d, el.schacht); lege(d, { x: L.cx, y: NABE + 2, s: 1, f: LIEGT, r: 0, h: 0, o: 1 }); d.schatten.setAttribute('display', 'none'); el.schnitt.removeAttribute('display'); el.blende.setAttribute('transform', 'scale(1)'); benenne(d); }
    const glatt = p => p * p * (3 - 2 * p);
    /* Bewegung auf der Audio-Uhr, damit Bild und Klang zusammenbleiben. Bricht ruhe() ab, löst sie nie auf. */
    function gleite(t0, dauer, fn) { return new Promise(ja => k.bild(() => { const p = Math.min(1, Math.max(0, (k.jetzt - t0) / dauer)); fn(p); if (p === 1) { ja(); return false; } })); }
    function reise(d, ziel, dauer, t0 = k.jetzt) { const a = { x: d.x, y: d.y, s: d.s, f: d.f, r: d.r, h: d.h, o: d.o }; return gleite(t0, dauer, p => { const q = glatt(p), w = {}; for (const n in a) w[n] = a[n] + ((ziel[n] ?? a[n]) - a[n]) * q; lege(d, w); }); }

    /* --- Uhrwerk: arbeitet die Ereignisse zur Audiozeit ab --- */
    function plane(t, tu) { const e = { t, tu }; let i = ereignisse.length; while (i && ereignisse[i - 1].t > t) i--; ereignisse.splice(i, 0, e); treibe(); }
    function treibe() {
      if (treibt) return; treibt = true;
      k.bild((_, dt) => {
        const t = k.jetzt; let neu = -1, ruck = false;
        while (ereignisse.length && ereignisse[0].t <= t) { const e = ereignisse.shift(); if (e.spur !== undefined) { neu = e.spur; ruck ||= e.ruck; } else e.tu(); }
        if (neu >= 0 && neu !== spur) setzeKopf(neu);
        if (ruck !== gestossen && !ruhig.matches) { gestossen = ruck; el.schlitten.setAttribute('transform', `translate(0 ${(spur / 79 * WEG - (ruck ? 2 : 0)).toFixed(2)})`); }
        taste?.weiter(t); folgt?.(t);
        const soll = spindel ? 1 : 0; tempo += Math.max(-dt / 0.4, Math.min(dt / ANLAUF, soll - tempo));
        if (tempo > 0.001 && !ruhig.matches) drehe(winkel = (winkel + 360 / UMLAUF * tempo * dt) % 360);
        if (!ereignisse.length && !spindel && tempo <= 0.001 && !taste && !folgt) { treibt = false; return false; }
      });
    }
    /* Schritte planen: Klang und Bild aus derselben Liste. Liefert die Zeit, zu der der Kopf steht. */
    function schritte(t, s, pegel) {
      if (!s.length) return t;
      const v = folge(k, t, s, pegel); stimmen = stimmen.filter(x => x.ende > k.jetzt); stimmen.push(v);
      for (const x of s) { const e = { t: t + x.z, spur: x.spur, ruck: x.an && x.kraft > 0.2 }; let i = ereignisse.length; while (i && ereignisse[i - 1].t > e.t) i--; ereignisse.splice(i, 0, e); }
      plan = s.at(-1).spur; treibe(); return (frei = t + s.at(-1).z + RUHEZEIT);
    }
    const fahre = (t, ziel, ueber = 0) => schritte(t, fahrplan(plan, ziel, ueber));
    function halt() {                                                // laufende Schritte abwürgen, Kopf bleibt, wo er ist
      const t = k.jetzt; for (const v of stimmen) if (v.ende > t) { v.g.gain.setTargetAtTime(0, t, 0.006); try { v.q.stop(t + 0.05); } catch {} }
      stimmen = []; ereignisse = []; plan = spur; frei = 0; loslassen();
    }
    function motorAn(t) { if (!spindel) { spindel = spindelAn(k, t); treibe(); } }
    function motorAus() { if (spindel) { spindel.aus(k.jetzt + 0.005); spindel = null; } }
    const bis = async (t, nr) => { const d = t - k.jetzt - 0.14; if (d > 0) await k.warte(d); return nr === lauf; };
    /* Laufendes Programm beenden, weil der Besucher selbst eingreift. */
    function uebernimm() { lauf++; halt(); eigen = true; lampe(true); if (spindel) plane(k.jetzt + 1.5, motorAus); }

    /* --- Was die Disketten tun --- */
    async function start(d) {
      const nr = ++lauf; halt(); leeren(); eigen = false; let t = k.jetzt + 0.04;
      lampe(true); motorAn(t); schreibe(`„${d.name}“ liegt im Laufwerk`, true); t += ANLAUF + 0.05;
      plane(t, () => schreibe('Sucht Spur 0'));
      if (plan < 12) t = fahre(t, plan + 24) + 0.09;
      t = fahre(t, 0, 7) + 0.16;
      if (!await bis(t, nr)) return;
      await ({ briefe: lesen, leer: formatieren, kaputt: scheitern, elise: musizieren })[d.id](t, nr);
    }
    function schluss(t, text) { plane(t, () => { lampe(false); schreibe(text, true); }); plane(t + 1.6, motorAus); }
    /* Eine Spur lesen dauert je Seite eine Umdrehung, also 0,4 s für beide. */
    function leseSpur(t, s, art, text) { t = fahre(t, s); plane(t, () => schreibe(text)); t += 2 * UMLAUF; plane(t - 0.03, () => faerbe(s, art)); return t; }
    async function lesen(t, nr) {
      const teile = [['Liest das Inhaltsverzeichnis', 0, 1], ['Liest MAMA.TXT', 2, 6], ['Liest STEUER.TXT', 24, 30], ['Liest REZEPTE.TXT', 9, 12], ['Liest LIEBE.TXT', 51, 60], ['Liest KUENDIG.TXT', 70, 73]];
      for (const [text, von, ende] of teile) for (let s = von; s <= ende; s++) { t = leseSpur(t, s, 'gelesen', text); if (!await bis(t, nr)) return; }
      schluss(fahre(t, 0) + 0.1, 'Alle Briefe gelesen');
    }
    async function formatieren(t, nr) {
      for (let s = 0; s < SPUREN; s++) { t = leseSpur(t, s, 'formatiert', `Formatiert, ${Math.round(s / 0.8)} % fertig`); if (!await bis(t, nr)) return; }
      schluss(fahre(t, 0) + 0.1, 'Fertig formatiert, 80 Spuren');
    }
    async function scheitern(t, nr) {
      for (const s of [0, 1, 34, 35, 36]) { t = leseSpur(t, s, 'gelesen', 'Liest SPIEL.EXE'); if (!await bis(t, nr)) return; }
      for (let v = 1; v <= 3; v++) {
        t = leseSpur(t, 37, 'kaputt', v > 1 ? `Spur 37 unlesbar, ${v}. Versuch` : 'Spur 37 unlesbar'); t += UMLAUF; if (!await bis(t, nr)) return;
        plane(t, () => schreibe('Zurück auf Spur 0, neu zählen'));   // 80 Schrittbefehle: 37 fahren, 43 schlagen an
        t = fahre(t, 0, 43) + 0.28; if (!await bis(t, nr)) return;
      }
      schluss(t, 'Lesefehler auf Spur 37. Abbruch.');
    }
    async function musizieren(t, nr) {
      plane(t, () => { motorAus(); schreibe('Der Motor spielt „Für Elise“', true); }); t += 0.45;
      let ri = 1;
      for (const takt of ELISE) {
        const s = []; let z = 0; const t0 = t;
        for (const [name, lang = 1] of takt) {
          const f = hz(name), kraft = tonkraft(k.ctx.sampleRate, f), dauer = lang * SECHZEHNTEL, n = Math.max(3, Math.floor((dauer - 0.014) * f)), m = Math.round(69 + 12 * Math.log2(f / 440)); let p = s.length ? s.at(-1).spur : plan;
          for (let i = 0; i < n; i++) { if (p + ri > 79 || p + ri < 0) ri = -ri; p += ri; s.push({ z: z + i / f, spur: p, ri, kraft: kraft * (1 - 0.3 * i / n) }); }
          plane(t0 + z, () => druecke(m, true)); plane(t0 + z + dauer - 0.03, () => druecke(m, false)); z += dauer;
        }
        schritte(t, s); t = t0 + z; if (!await bis(t, nr)) return;
      }
      schluss(t + 0.2, '„Für Elise“ ist zu Ende');
    }

    /* --- Einlegen und Auswerfen --- */
    async function schiebeEin(d, dauer = 0.3) {                      // ab der jetzigen Lage im Schacht bis zur Raste
      mechanik = true; d.ort = 'unterwegs'; ebene(d, el.schacht); d.schatten.setAttribute('display', 'none');
      const y0 = d.y, t0 = k.jetzt + 0.02, rest = (y0 - NABE) / (ANSATZ - NABE); dauer *= Math.max(0.25, rest);
      if (rest > 0.12) klangSchieben(k, t0, dauer, 0.12); if (d.o < 0.4) klangSchieber(k, t0 + dauer * 0.55);
      klangRaste(k, t0 + dauer);
      await gleite(t0, dauer, p => { const y = y0 + (NABE - 5 - y0) * p; lege(d, { x: L.cx, y, s: 1, f: LIEGT, r: 0, h: 0, o: Math.min(1, Math.max(d.o, ((ANSATZ - y) / (ANSATZ - NABE) - 0.6) * 2.6)) }); });
      await gleite(t0 + dauer + 0.02, 0.05, p => lege(d, { y: NABE - 5 + 7 * p }));
      einbau(d); if (!ruhig.matches) gleite(k.jetzt, 0.24, p => el.blende.setAttribute('transform', `scale(${(0.05 + 0.95 * glatt(p)).toFixed(3)})`));
      mechanik = false; start(d);
    }
    async function einlegen(d) {
      if (mechanik) { if (d.ort === 'hand') zurueck(d); return; }
      if (d.ort === 'drin') return start(d);
      if (drin) await auswerfen();
      mechanik = true; lauf++; halt(); d.ort = 'unterwegs'; ebene(d, el.frei);
      klangGreifen(); await reise(d, { x: L.cx, y: ANSATZ + 8, s: 1, f: LIEGT, r: 0, h: 0.5, o: 0 }, 0.34);
      lege(d, { y: ANSATZ, h: 0 }); await schiebeEin(d);
    }
    const klangGreifen = () => k.stoss({ t: k.jetzt + 0.005, dauer: 0.03, freq: nah(1500), q: 0.9, art: 'rosa', pegel: 0.12, an: 0.006 });
    async function auswerfen() {
      const d = drin, t = k.jetzt + 0.01; el.knopfteil.setAttribute('transform', 'translate(0 2)'); k.nach(0.13, () => el.knopfteil.removeAttribute('transform'));
      if (!d || mechanik) { klangKnopf(k, t, true); return; }
      mechanik = true; lauf++; halt(); lampe(false); drin = null; d.ort = 'unterwegs'; motorAus(); klangAuswurf(k, t); treibe();
      await gleite(t, 0.05, () => {}); el.schnitt.setAttribute('display', 'none'); leeren(); schreibe(leerText());
      await gleite(t + 0.055, 0.12, p => lege(d, { y: NABE + 2 + (ruhig.matches ? 78 : 86 * Math.sin(p * 1.7) / 0.9917) * p, o: Math.max(0, 1 - p * 1.6) }));
      await k.warte(0.2); d.schatten.removeAttribute('display');
      await reise(d, { y: ANSATZ + 6 }, 0.16); ebene(d, el.frei); mechanik = false; k.nach(0.24, () => klangAblegen()); await reise(d, platz(d), 0.3); if (d.ort === 'unterwegs') heim(d);
    }
    const klangAblegen = () => { const t = k.jetzt + 0.005; k.stoss({ t, dauer: 0.014, freq: nah(950), q: 0.8, pegel: 0.2 }); k.koerper({ t, pegel: 0.12, moden: [[290, 0.7, 0.04], [710, 0.5, 0.03], [1630, 0.25, 0.015]] }); };
    async function zurueck(d) { d.ort = 'unterwegs'; ebene(d, el.frei); d.schatten.removeAttribute('display'); k.nach(0.2, klangAblegen); await reise(d, platz(d), 0.26); if (d.ort === 'unterwegs') heim(d); }

    /* --- Selbst fahren und spielen --- */
    function druecke(m, an) { const t = el.tasten.get(m); if (t) t.classList.toggle('unten', an); }
    function loslassen() { taste = null; folgt = null; svg.querySelectorAll('.taste.unten').forEach(t => t.classList.remove('unten')); }
    function spiele(m) {
      uebernimm(); druecke(m, true); const f = 440 * 2 ** ((m - 69) / 12), T = tasten(m)[0], kraft = tonkraft(k.ctx.sampleRate, f); let z = k.jetzt + 0.012, ri = plan > 40 ? -1 : 1;
      schreibe(`${T.name}: ${Math.round(f)} Schritte pro Sekunde`, true);
      taste = { m, weiter(t) {
        if (z > t + 0.09) return; if (z < t) z = t + 0.01;
        const s = []; let p = plan, t0 = z; while (z < t + 0.15) { if (p + ri > 79 || p + ri < 0) ri = -ri; p += ri; s.push({ z: z - t0, spur: p, ri, kraft }); z += 1 / f; } schritte(t0, s);
      } }; taste.weiter(k.jetzt); treibe();
    }
    function tasteLos() { if (taste) { halt(); lampe(false); if (spindel) plane(k.jetzt + 1.5, motorAus); } }
    /* Der Kopf läuft dem Finger nach, höchstens ein Schritt alle 3 ms. */
    function verfolge() {
      let ziel = plan, z = 0, zeit = 0, zahl = 0;
      folgt = t => {
        const s = []; let t0 = 0; if (z < t + 0.006) z = t + 0.006;
        while (plan !== ziel && z < t + 0.034) { const ab = Math.abs(ziel - plan), ri = Math.sign(ziel - plan); if (!s.length) t0 = z; plan += ri; s.push({ z: z - t0, spur: plan, ri, kraft: ab > 3 ? 0.45 : 0.7 }); z += Math.max(SCHRITT, 0.045 / ab); }
        zahl += s.length; if (s.length) schritte(t0, s);
        if (t - zeit > 0.16) { const v = Math.round(zahl / (t - zeit)); schreibe(v > 25 ? `Fahrt: ${Math.min(333, v)} Schritte pro Sekunde` : 'Du bewegst den Kopf'); zeit = t; zahl = 0; }
      };
      treibe(); return s => { ziel = Math.max(0, Math.min(79, Math.round(s))); };
    }
    function fertigGezogen() { folgt = null; plane(Math.max(k.jetzt, frei) + 0.1, () => { lampe(false); schreibe(`Kopf steht auf Spur ${spur}`, true); }); }

    /* --- Zeiger --- */
    const punkt = e => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    /* Die schwarzen Tasten haben für Finger eine breite Trefferfläche, die Maus trifft genau. */
    function tonBei(g, p, e) { const m = +g.dataset.m, dx = p.x - g.querySelector('.flaeche').getBBox().x - 15; return e.pointerType === 'mouse' && g.matches('.dunkel') && Math.abs(dx) > 17 ? m + Math.sign(dx) : m; }
    const teilVon = e => { const g = e.target.closest?.('[data-griff]'); return g && svg.contains(g) ? g : null; };
    buehne.addEventListener('pointerdown', e => {
      const g = teilVon(e); if (!g || e.button) return; const p = punkt(e), art = g.dataset.griff; let griff = null;
      if (art === 'auswurf') { auswerfen(); return; }
      if (art === 'taste') {
        spiele(tonBei(g, p, e));
        griff = { los: tasteLos, zieh(q, ev) { const n = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('.taste'); const m = n && tonBei(n, q, ev); if (n && taste && m !== taste.m) spiele(m); } };
      }
      if (art === 'leiste' || art === 'kopf') {
        if (mechanik) return; uebernimm(); let setze = null; const s0 = spur, bx = L.px + (L.pw - SPUREN * L.teil) / 2, spurBei = q => Math.max(0, Math.min(79, Math.floor((q.x - bx) / L.teil)));
        if (art === 'leiste') { const s = spurBei(p); if (Math.abs(s - spur) > 2) fahre(k.jetzt + 0.012, s); }
        griff = { zieh(q) { setze ??= verfolge(); setze(art === 'leiste' ? spurBei(q) : s0 + (q.y - p.y) / WEG * 79); }, los() { if (setze) { const f = folgt; plane(k.jetzt + 0.06, () => { if (folgt === f) fertigGezogen(); }); } else fertigGezogen(); } };
      }
      if (art === 'diskette') griff = greife(D[+g.dataset.i], p, e);
      if (griff) { finger.set(e.pointerId, griff); try { svg.setPointerCapture(e.pointerId); } catch {} if (e.pointerType === 'mouse' && art !== 'diskette') e.preventDefault(), g.focus({ preventScroll: true }); }
    });
    function greife(d, p, e0) {
      if (d.ort !== 'ablage') return d.ort === 'drin' ? { zieh() {}, los() { einlegen(d); } } : null;
      let gezogen = false, imSchacht = false, letzt = 0; const s0 = d.s, f0 = d.f, dx = p.x - d.x, dy = p.y - d.y, start0 = { x: e0.clientX, y: e0.clientY };
      return {
        zieh(q, ev) {
          if (!gezogen) { if (Math.hypot(ev.clientX - start0.x, ev.clientY - start0.y) < 6) return; gezogen = true; d.ort = 'hand'; ebene(d, el.frei); klangGreifen(); }
          if (d.ort !== 'hand') return;
          const w = Math.min(1, d.s + 0.05), gr = w / s0, x = q.x - dx * gr, y = q.y - dy * gr; let f = f0 + (LIEGT - f0) * (w - s0) / (1 - s0 || 1);
          const nahe = Math.abs(x - L.cx) < (imSchacht ? 95 : 62) && !mechanik;
          if (nahe && drin && y > ANSATZ - 60 && y < ANSATZ + 110) auswerfen();
          if (nahe && !drin && w > 0.98 && (imSchacht || y > ANSATZ - 50) && y < ANSATZ + 34) {
            if (!imSchacht) { imSchacht = true; ebene(d, el.schacht); d.schatten.setAttribute('display', 'none'); letzt = ANSATZ; uebernimm(); lampe(false); }
            const yy = Math.max(NABE, Math.min(ANSATZ, y)), tief = (ANSATZ - yy) / (ANSATZ - NABE);
            if (Math.abs(yy - letzt) > 9) { klangSchieben(k, k.jetzt + 0.005, 0.05, 0.07); letzt = yy; }
            const o = Math.min(1, Math.max(0, (tief - 0.6) * 2.6)); if (o > 0.4 && d.o <= 0.4) klangSchieber(k, k.jetzt + 0.005);
            lege(d, { x: L.cx, y: yy, s: 1, f: LIEGT, r: 0, h: 0, o }); if (tief > 0.84) schiebeEin(d); return;
          }
          if (imSchacht) { imSchacht = false; ebene(d, el.frei); d.schatten.removeAttribute('display'); }
          lege(d, { x, y, s: w, f, r: d.r * 0.8, h: Math.min(1, d.h + 0.15), o: 0 });
        },
        los(ab) {
          if (!gezogen) { if (!ab) einlegen(d); return; }
          if (d.ort !== 'hand') return;
          if (ab) return zurueck(d);
          if (imSchacht) return d.y < ANSATZ - 14 ? schiebeEin(d) : zurueck(d);
          if (Math.abs(d.x - L.cx) < 150 && d.y > 70 && d.y < 500) einlegen(d); else zurueck(d);
        }
      };
    }
    buehne.addEventListener('pointermove', e => { const g = finger.get(e.pointerId); if (g?.zieh) g.zieh(punkt(e), e); });
    for (const art of ['pointerup', 'pointercancel']) buehne.addEventListener(art, e => { const g = finger.get(e.pointerId); if (g) { finger.delete(e.pointerId); g.los(art === 'pointercancel'); } });
    buehne.addEventListener('dragstart', e => e.preventDefault());

    /* --- Tastatur und Vorlesehilfen --- */
    buehne.addEventListener('keydown', e => {
      const g = teilVon(e); if (!g) return; const art = g.dataset.griff, los = e.key === 'Enter' || e.key === ' ';
      if (art === 'leiste') {
        const w = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10, Home: -99, End: 99 }[e.key]; if (!w) return; e.preventDefault(); if (mechanik) return;
        if (!eigen) uebernimm(); lampe(true); schreibe('Du bewegst den Kopf');
        const t = fahre(Math.max(k.jetzt + 0.01, frei), Math.max(0, Math.min(79, plan + w))); plane(t + 0.25, () => { if (frei < k.jetzt) lampe(false); }); return;
      }
      if (art === 'taste') {
        const alle = [...el.tasten.keys()], m = +g.dataset.m, n = { ArrowRight: m + 1, ArrowLeft: m - 1, Home: alle[0], End: 64 }[e.key];
        if (n && el.tasten.has(n)) { e.preventDefault(); g.setAttribute('tabindex', '-1'); el.tasten.get(n).setAttribute('tabindex', '0'); el.tasten.get(n).focus(); }
        else if (los) { e.preventDefault(); if (!e.repeat && !taste) spiele(m); } return;
      }
      if (!los) return; e.preventDefault(); if (e.repeat) return;
      if (art === 'auswurf') auswerfen(); if (art === 'diskette') einlegen(D[+g.dataset.i]);
    });
    buehne.addEventListener('keyup', e => { if ((e.key === 'Enter' || e.key === ' ') && teilVon(e)?.dataset.griff === 'taste') tasteLos(); });
    buehne.addEventListener('focusout', e => { if (taste && !finger.size && e.target.closest?.('.taste')) tasteLos(); });
    buehne.addEventListener('click', e => { if (e.detail) return; const g = teilVon(e); if (g?.dataset.griff === 'diskette') einlegen(D[+g.dataset.i]); if (g?.dataset.griff === 'auswurf') auswerfen(); });

    baue();
    new ResizeObserver(() => { const s = buehne.clientWidth > 0 && buehne.clientWidth <= 480; if (buehne.clientWidth && (L === AUFTEILUNG.schmal) !== s) { ruhe(); baue(); } }).observe(buehne);

    /* --- Vorführung und Ruhe --- */
    function ruhe() {
      lauf++; ereignisse = []; stimmen = []; spindel = null; tempo = 0; treibt = false; mechanik = false; eigen = false; frei = 0; finger.clear(); loslassen(); plan = spur;
      lampe(false); el.knopfteil.removeAttribute('transform');
      for (const d of D) if (d.ort !== 'drin' && d.ort !== 'ablage') { if (drin === d) drin = null; d.schatten.removeAttribute('display'); heim(d); }
      if (spieler && drin) { const d = drin; drin = null; el.schnitt.setAttribute('display', 'none'); d.schatten.removeAttribute('display'); heim(d); leeren(); }
      if (drin) el.blende.setAttribute('transform', 'scale(1)'); else el.schnitt.setAttribute('display', 'none');
      spieler = null; schreibe(drin ? `„${drin.name}“ liegt im Laufwerk` : leerText());
    }
    async function vorfuehren() {
      if (drin) await auswerfen();
      spieler = true;
      await einlegen(D[0]); await k.warte(3.9); await auswerfen();
      await einlegen(D[3]); await k.warte(4.25); await auswerfen();
      spieler = null; await k.warte(0.3);
    }
    return { vorfuehren, ruhe };
  }

  Museum.exponat({
    id: 'diskette', name: 'Diskettenlaufwerk', zeit: 'In Computern von den 1980er Jahren bis etwa 2005',
    bedienung: 'Schieb eine Diskette in den Schlitz oder tippe sie an, jede tut etwas anderes. Zieh den Kopf über die 80 Spuren oder spiel den Schrittmotor auf den Tasten: Schnelle Schritte werden zum Ton.',
    schild: {
      was: 'Auf eine Diskette passten 1,44 Megabyte: Briefe, Steuererklärungen, Spielstände. Man trug sie in der Jackentasche ins Büro, tauschte sie auf dem Schulhof und schrieb von Hand darauf, was drin war. Das Laufwerk saß vorn im Rechner, und man hörte ihm an, ob es vorankam.',
      ende: 'Sony stellte das Format 1981 vor. Apple ließ das Laufwerk 1998 im iMac weg, andere Hersteller folgten ab etwa 2004, denn USB-Sticks fassten mehr. Sony kündigte für März 2011 das Ende an, und übrig blieb das Bild der Diskette, auf das man bis heute zum Speichern klickt.',
      klang: 'Ein Schrittmotor bewegt den Kopf: ein Stromstoß, ein Ruck, eine Spur weiter. Beim Lesen hörst du jeden Ruck einzeln, bei einem Schritt alle 3 Millisekunden verschmelzen sie zu einem Ton von 333 Hertz, fast genau einem e′. Findet der Rechner keine Daten, befiehlt er dem Kopf so viele Schritte nach außen, dass er sicher auf Spur 0 ankommt. Jeder überzählige Schritt schlägt gegen den Anschlag, und das ist das gefürchtete Knattern. Bastler machen aus solchen Schrittfolgen Musik: Das polnische Floppotron begann 2011 mit zwei Laufwerken, 2022 waren es 512.'
    },
    quellen: [
      { titel: 'Tandy 1000 HX, Technisches Handbuch, S. 370: Daten des 3,5-Zoll-Laufwerks', url: 'https://www.manualslib.com/manual/1366743/Tandy-1000-Hx.html?page=370' },
      { titel: 'Raymond Chen, Microsoft: Woher das Knattern im Diskettenlaufwerk kommt', url: 'https://devblogs.microsoft.com/oldnewthing/20110714-00/?p=10153/' },
      { titel: 'IT Brief: Sony beendet die Diskettenproduktion', url: 'https://itbrief.com.au/story/sony-ends-floppy-disk-production' },
      { titel: 'Wikipedia: Diskette', url: 'https://de.wikipedia.org/wiki/Diskette' },
      { titel: 'Make: Wie man mit Diskettenlaufwerken Musik macht (englisch)', url: 'https://makezine.com/projects/how-to-create-floppy-drive-music' },
      { titel: 'Wikipedia: Floppotron (englisch)', url: 'https://en.wikipedia.org/wiki/Floppotron' }
    ],
    mini, probe, aufbau
  });
})();
