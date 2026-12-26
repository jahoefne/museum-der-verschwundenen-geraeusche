/* Zweitakt-Moped: Ein Motormodell rechnet jede Zündung einzeln. Aus ihm kommen Klang, Drehzahl, Fahrt und Qualm. */
(() => {
  'use strict';
  const { sin, cos, exp, PI, min, max, abs, sqrt, floor, random, tanh } = Math, TAU = PI * 2;
  const leicht = (a, s = .1) => a * (1 + (random() * 2 - 1) * s), klemme = (x, a, b) => max(a, min(b, x));

  /* ---------- Der Motor: Zündung für Zündung gerechnet, Abtastwert für Abtastwert ----------
     Winkel der Kurbelwelle in Radiant, 0 = Kolben oben. Der Auslass öffnet bei etwa 95 Grad und schließt bei 265 Grad. */
  const AUF = 1.66, UEBER = 2.1, ZU = 4.62, GAENGE = [0, 36, 21.5, 14], RAD = .27, MASSE = 105, TRAEGHEIT = .0034, UPM = 60 / TAU, PEGEL = .47;

  function motor(sr) {
    const dt = 1 / sr, m = {
      /* Hebel: gas, choke, hahn, kup (1 = gezogen), bremse, offen (1 = Einsatz fehlt), tritt (Pedal, 0 bis 1) */
      gas: 0, choke: 0, hahn: 0, gang: 0, kup: 0, bremse: 0, offen: 0, tritt: 0, kurz: 0,
      w: 0, v: 0, phi: 0, pedal: 0, temp: 0, fett: .1, kammer: 0, weg: 0, zuend: 0, fehl: 0, stark: 0, letzte: 9, hust: 0, laeuft: false, zeit: 0, puffs: []
    };
    const N = 4096, rohr = new Float32Array(N); let ri = 0;
    let rest = .3, arb = 0, druck = 0, gasI = 0, kupI = 0, offI = 0, bremsI = 0, stoss = 0, Tlast = 0, phiG = 0, pedalV = 0;
    let lp = 0, t1 = 0, t2 = 0, h0 = 0, h1 = 0, z1 = 0, saug = 0, sq = 0, n1 = 0, n2 = 0, wind = 0, bl = 0, amp = 0, schlag = 0, schlagT = 0;
    const res = (f, ab) => { const r = exp(-1 / (ab * sr)); return [2 * r * cos(TAU * f / sr), -r * r, 0, 0, 1 - r]; };
    /* Topf: Eigentöne des Schalldämpfers. Rippen: dünnes Aluminium, klirrt bei jedem Umkehrpunkt des Kolbens. */
    const topf = [[236, .01], [418, .008], [860, .006], [1290, .005], [1980, .004]].map(x => res(...x)), topfP = [.35, .8, 1.3, 1.5, 1.5];
    const rippen = [[1420, .016], [2130, .022], [2890, .02], [3710, .014], [4530, .009]].map(x => res(...x)), rippenP = [.7, .8, .9, .6, .28];
    const kasten = [res(290, .006), res(640, .004)], quietsch = res(1720, .03);
    const klingt = (f, x) => { const y = f[4] * x + f[0] * f[2] + f[1] * f[3]; f[3] = f[2]; f[2] = y; return y; };
    let runde = 0, zufall = 1, dreh = 1, kupT = 0, F = 0, reib = .4, fuell = .3, guete = 0;

    m.rechne = (L, R, n) => {
      for (let i = 0; i < n; i++) {
        if (!(i & 15)) langsam(16 * dt);
        /* Drehmoment: Verbrennung nach dem oberen Umkehrpunkt, davor Verdichtung */
        let T = Tlast; const p = m.phi;
        if (arb > 0 && p > .12 && p < AUF) T += arb / (AUF - .12);
        if (p > TAU - 1.3) T -= dreh * sin(PI * (p - TAU + 1.3) / 1.3); else if (p < 1.3) T += dreh * .94 * sin(PI * p / 1.3);
        let w = m.w + T / TRAEGHEIT * dt;
        if (w < .6 && T <= Tlast && pedalV <= 0) w = 0;
        if (w < 0) w = 0;
        m.w = w;
        let q = p + w * dt;
        if (p < AUF && q >= AUF) { druck = arb > 0 ? arb / 30 : .035 * fuell + .02 * (w > 20); arb = 0; schlag += .35 * druck; m.stark = druck; }
        if (p < UEBER && q >= UEBER) spuelen();
        if (q >= TAU) { q -= TAU; zuenden(); }
        m.phi = q; phiG += (m.gang ? m.v / RAD * GAENGE[m.gang] / 3.1 : 0) * dt; if (phiG > TAU) phiG -= TAU;

        /* Auspuff: Der Druckstoß läuft durchs Rohr, am offenen Ende kehrt er mit umgekehrtem Vorzeichen zurück. */
        const weiss = Math.random() * 2 - 1; let s = 0, dicht = .86;
        if (q > AUF && q < ZU) { const x = q - AUF, b = max(.06, w * (.00018 - .00007 * offI)); s = druck * (x / b) * exp(1 - x / b); s += fuell * .05 * sin(PI * x / (ZU - AUF)) * min(1, w / 150) - druck * .1 * sin(PI * x / (ZU - AUF)); dicht = .45; }
        s *= 1 + weiss * .22;
        const D = lang, a = ri - D, a0 = floor(a), fr = a - a0, echo = rohr[a0 & (N - 1)] * (1 - fr) + rohr[(a0 + 1) & (N - 1)] * fr;
        lp += lpk * (echo - lp);
        const y = s - lp * (.8 - .26 * offI) * dicht; rohr[ri & (N - 1)] = y; ri++;
        let aus = echo * .14 + (echo - h0) * (6 + 5 * offI); h0 = echo;
        aus = aus > 0 ? aus * (1 + .7 * aus) : aus * .8;                                 // Der Stoß steilt sich auf, der Sog nicht
        t1 += tk1 * (aus - t1); t2 += tk2 * (t1 - t2);
        let k = 0; for (let j = 0; j < 5; j++) k += topfP[j] * klingt(topf[j], t1 * 6);
        n1 += .28 * (weiss - n1); const zisch = (weiss - n1) * abs(t1) * (.14 + .3 * offI);
        let x = t2 * (.62 + .5 * offI) + k * (1 - .25 * offI) + (t1 - t2) * .9 * offI + zisch;
        z1 += hp * (x - z1); x -= z1;                                                     // Tiefe Töne strahlt das kleine Rohr kaum ab

        /* Ansaugen: Solange der Kolben oben ist, zieht der Kurbelraum durch den Vergaser Luft. */
        const e = p > 5.1 ? p - 5.1 : p < 1.18 ? p + 1.183 : -1; saug = e >= 0 ? sin(PI * e / 2.363) * fuell * min(1, w / 90) : 0;
        n2 += .12 * (weiss - n2); const zug = saug * (1 + 2.2 * n2);
        const luft = klingt(kasten[0], (zug - sq) * 26) + klingt(kasten[1], (zug - sq) * 16 + saug * weiss * .8); sq = zug;

        /* Kolben, Rippen, Zahnräder, Fahrtwind */
        schlagT *= .86; if (schlag > 0) { schlagT = schlag; schlag = 0; }
        let kl = 0; const st = schlagT * (.6 + .8 * weiss); for (let j = 0; j < 5; j++) kl += rippenP[j] * klingt(rippen[j], st);
        const sing = sin(19 * q) * (.55 + .45 * sin(q)) * gesang1 + sin(13 * phiG) * gesang2;
        wind += .05 * (weiss - wind); const wi = wind * fahrt;
        const schl = klingt(quietsch, weiss) * bremsT + (weiss - n1) * bremsT * .05;

        const ex = x * lautE, me = luft * lautS + kl * lautK + sing + wi + schl;
        let l = ex * .92 + me * .55, r = ex * .7 + me * .85;
        L[i] = l / (1 + abs(l) * .7) * PEGEL; R[i] = r / (1 + abs(r) * .7) * PEGEL;
      }
      m.zeit += n * dt;
    };

    const hp = 1 - exp(-TAU * 150 * dt); let lang = 200, lpk = .2, tk1 = .1, tk2 = .1, gesang1 = 0, gesang2 = 0, fahrt = 0, bremsT = 0, lautE = 1, lautS = 1, lautK = 1;
    function langsam(d) {
      const zu = (a, b, t) => a + (b - a) * min(1, d / t), g0 = gasI;
      gasI = zu(gasI, m.gas, .03); kupI = zu(kupI, m.kup, .02); offI = zu(offI, m.offen, .03); bremsI = zu(bremsI, m.bremse, .05);
      stoss = max(0, stoss + (gasI - g0) * 1.6 - stoss * d / .16);
      const w = m.w, n = w * UPM;
      /* Kickstarter: Freilauf, das Pedal nimmt die Kurbelwelle nur mit, wenn es schneller ist. */
      const ziel = klemme(m.tritt, 0, 1), dp = klemme((ziel - m.pedal) / .03, -3.2, 5.2); pedalV = dp; m.pedal = klemme(m.pedal + dp * d, 0, 1);
      Tlast = dp > 0 ? klemme((dp * 19 - w) * .35, 0, 9) : 0;
      /* Füllung: Der Gasschieber drosselt, der Auspuff hilft nur in seinem Drehzahlbereich. */
      const A = .054 + .946 * Math.pow(gasI, 1.5), nn = n / 8000, zugig = .52 + .62 * exp(-Math.pow((n - 4700) / 2300, 2)) - .75 * klemme((n - 5300) / 1500, 0, 1), frei = .54 + .74 * exp(-Math.pow((n - 6000) / 2700, 2)) - .72 * klemme((n - 7300) / 1500, 0, 1);
      fuell = A / sqrt(A * A + nn * nn + 1e-6) * max(.04, zugig + (frei - zugig) * offI) * 1.1; if (n < 700) fuell = min(fuell, .3 + .25 * gasI);
      dreh = (1.1 + 1.6 * fuell) * min(1, .35 + w / 120);
      reib = .3 + .0005 * w + 1.15e-6 * w * w + (n > 9300 ? (n - 9300) * .01 : 0); Tlast -= w > 0 ? reib * min(1, w / 6) : 0;
      /* Kupplung und Fahrt */
      F = -(m.v > .02 ? 15 + .43 * m.v * m.v : 0) - bremsI * 640 * min(1, m.v / .4);
      if (m.gang) {
        const i = GAENGE[m.gang], dw = w - m.v / RAD * i, greif = Math.pow(klemme(1.12 - kupI, 0, 1), 1.6); kupT = tanh(dw / 5) * 9.5 * greif; if (dw < 0) kupT *= .55;
        Tlast -= kupT; F += kupT * i / RAD * .9;
      } else kupT = 0;
      m.v = max(0, m.v + F / MASSE * d); m.weg += m.v * d;
      /* Kraftstoff: Schwimmerkammer, Anfettung, Motorwärme */
      m.kammer = klemme(m.kammer + (m.hahn ? d / .5 : 0) - w * d / TAU * .0042, 0, 1); m.letzte += d; m.laeuft = m.letzte < .4 && w > 30;
      m.temp = klemme(m.temp + (m.laeuft ? d / 14 : -d / 240), 0, 1);
      if (!m.laeuft && w < 1) m.fett = max(.1, m.fett - d * .012);
      /* Klangfarbe folgt Last und Drehzahl ohne Sprünge */
      const kurz = 1 - .1 * min(1, fuell); lang = sr * .00405 * kurz; lpk = 1 - exp(-TAU * 2100 * dt); tk1 = 1 - exp(-TAU * (4200 + 3800 * offI) * dt); tk2 = 1 - exp(-TAU * (1900 + 3400 * offI) * dt);
      const u = min(1, w / 600); lautE = (2.4 + .6 * offI) / (1 + 3.6 * u); lautS = .32 + .3 * fuell; lautK = 1.1 + .5 * u;
      gesang1 = zu(gesang1, (.004 + .016 * abs(kupT) / 4) * u, .05); gesang2 = zu(gesang2, .02 * min(1, m.v / 9) * (.3 + min(1, abs(kupT) / 4)), .05);
      fahrt = zu(fahrt, .16 * Math.pow(m.v / 11, 2), .1); bremsT = bremsI * min(1, m.v / 3) * .1;
    }
    /* Spülen: Frischgas schiebt den Rest hinaus. Bei wenig Gas bleibt viel Verbranntes zurück. */
    function spuelen() { rest *= 1 - klemme(.2 + .82 * fuell, 0, .93) * (1 + (random() - .5) * .16); }
    function zuenden() {
      const w = m.w, k = m.choke, soll = klemme(m.kammer / .3, 0, 1) * (1.06 + 1.45 * k * (1 - .45 * gasI));
      m.fett += (soll - m.fett) * (w < 110 ? .085 + .16 * gasI : .05); runde++;
      const mix = m.fett / (1 + .95 * (1 - m.temp)) - stoss * (w < 330 ? .5 : .12); m.mix = mix;
      guete = klemme((mix - .52) / .22, 0, 1) * klemme((2.2 - mix) / .52, 0, 1);
      const rein = (1 - rest) * guete; schlag += (.05 + .5 * Math.pow(w / 600, 1.3)) * (.6 + .8 * random());
      if (m.kammer > 0 && !m.kurz && w > 34 && rein > .39 + (random() + random() - 1) * .3) {
        arb = 42 * fuell * rein * (.86 + .28 * random()); rest = 1; m.letzte = 0;
        if (m.temp < .02 && w < 150 && m.hust++ < 2) m.fett *= .5;                       // Ganz kalt schlägt sich der Sprit nieder: Er hustet und stirbt wieder
        m.zuend++; m.puffs.push([m.zeit, arb / 30, mix]);
      } else { m.fehl++; rest = max(rest, .12); }
    }
    return m;
  }

  /* ---------- Handgriffe ---------- */
  const klick = (k, t, p = 1, f = 2600) => { k.stoss({ t, dauer: .004, freq: leicht(f), q: 1.1, pegel: .3 * p }); k.koerper({ t, pegel: .22 * p, streuung: .04, moden: [[f * .38, .7, .03], [f * .82, .5, .025], [f * 1.31, .25, .018]] }); };
  function hahnKlang(k, t) { k.stoss({ t, an: .05, dauer: .06, freq: 1100, bis: 1700, q: 4, art: 'rosa', pegel: .12 }); k.koerper({ t: t + .02, pegel: .05, moden: [[1480, .6, .06], [2210, .4, .05]] }); klick(k, t + .1, .9, 2100); }
  function chokeKlang(k, t) { klick(k, t, .6, 3000); k.stoss({ t: t + .015, an: .02, dauer: .03, freq: 1900, q: 2, art: 'rosa', pegel: .12 }); klick(k, t + .055, 1, 1900); }
  /* Klinke greift ins Zahnrad, später schlägt das Pedal gegen seinen Anschlag */
  function kickRein(k, t) { klick(k, t, .9, 1700); for (let i = 0; i < 5; i++) k.stoss({ t: t + .018 + i * leicht(.021, .2), dauer: .004, freq: leicht(2300, .2), q: 2, pegel: .13 }); k.stoss({ t: t + .01, an: .05, dauer: .2, freq: 620, bis: 1250, q: 3, art: 'rosa', pegel: .2 }); }
  function kickRaus(k, t) { k.koerper({ t, pegel: .3, streuung: .04, moden: [[182, .9, .07], [415, .6, .06], [1130, .5, .09], [2380, .3, .07]] }); k.stoss({ t, dauer: .006, freq: 2100, q: 1, pegel: .26 }); k.koerper({ t: t + .002, pegel: .05, moden: [[760, .7, .25], [1390, .5, .2]] }); }
  function gangKlang(k, t, p) { klick(k, t - .03 > k.jetzt ? t - .03 : t, .5, 2400); k.koerper({ t, pegel: .34 * p, streuung: .05, moden: [[148, .9, .06], [336, .7, .05], [910, .4, .03], [1720, .25, .03]] }); k.stoss({ t, dauer: .009, freq: 950, q: .9, pegel: .3 * p }); }
  function rasten(k, t) { klick(k, t, .55, 2900); }
  function einsatzRaus(k, t) { k.stoss({ t, an: .1, dauer: .09, freq: 1300, bis: 2100, q: 1.6, art: 'rosa', pegel: .3 }); k.stoss({ t: t + .17, dauer: .03, freq: 420, q: 2.4, pegel: .5 }); blech(k, t + .42, 1); blech(k, t + leicht(.55, .04), .45); blech(k, t + leicht(.63, .03), .2); }
  function einsatzRein(k, t) { k.stoss({ t, an: .1, dauer: .05, freq: 2000, bis: 1000, q: 1.6, art: 'rosa', pegel: .3 }); blech(k, t + .14, .7); }
  function blech(k, t, p) { k.koerper({ t, pegel: .3 * p, streuung: .03, moden: [[622, .7, .16], [1187, .7, .2], [1930, .5, .14], [2870, .35, .1], [3950, .15, .06]] }); k.stoss({ t, dauer: .005, freq: 2600, q: .8, pegel: .3 * p }); }
  function fensterKlang(k, t, auf) { const ziel = k.ctx.createGain(); ziel.connect(k.aus); ziel.connect(k.hall('zimmer', .2)); k.koerper({ t, ziel, pegel: .3, moden: [[210, .8, .06], [520, .6, .05], [1340, .3, .03]] }); if (auf) k.stoss({ t: t + .03, ziel, an: .2, dauer: .1, freq: 700, bis: 980, q: 9, art: 'rosa', pegel: .35 }); for (const x of auf ? [.3, .37] : [.05]) { k.koerper({ t: t + x, ziel, pegel: .2, moden: [[260, .8, .05], [690, .5, .04], [2900, .15, .1]] }); } }
  /* Trillerpfeife: zwei dicht liegende Töne, die Kugel zerhackt den Luftstrom */
  function pfiff(k, t) {
    const c = k.ctx, g = c.createGain(), tr = c.createGain(), lfo = k.merke(c.createOscillator()), tief = c.createGain(); g.gain.value = 1; tr.gain.value = .6; lfo.type = 'triangle'; lfo.frequency.value = 36; tief.gain.value = .55;
    lfo.connect(tief).connect(tr.gain); tr.connect(g); g.connect(k.aus); g.connect(k.hall('zimmer', .25)); lfo.start(t); lfo.stop(t + 1.1);
    for (const [x, d] of [[0, .22], [.3, .6]]) { for (const [f, p] of [[2380, .15], [2510, .11], [4800, .012]]) k.ton({ t: t + x, freq: f * .93, bis: f, dauer: d, pegel: p, an: .02, ab: .05, ziel: tr }); k.stoss({ t: t + x, an: .03, dauer: d, freq: 2500, q: 2.2, pegel: .1, ziel: tr }); }
  }
  /* ---------- Zeichnung ---------- */
  const f1 = x => Math.round(x * 10) / 10, H = [150, 442], V = [598, 442], ROT = '#cf3a28', ROTD = '#a42a1c', ROTH = '#ea6a50', CREME = '#f4ead2';
  const polar = (x, y, r, a) => f1(x + r * cos(a * PI / 180)) + ' ' + f1(y + r * sin(a * PI / 180));
  const ring = (x, y, r1, r2, a, b, farbe) => `<path fill="${farbe}" d="M${polar(x, y, r2, a)}A${r2} ${r2} 0 ${b - a > 180 ? 1 : 0} 1 ${polar(x, y, r2, b)}L${polar(x, y, r1, b)}A${r1} ${r1} 0 ${b - a > 180 ? 1 : 0} 0 ${polar(x, y, r1, a)}Z"/>`;
  const rohr = (d, b, grund, hell, dunkel) => `<path d="${d}" fill="none" stroke="${dunkel}" stroke-width="${b}"/><path d="${d}" fill="none" stroke="${grund}" stroke-width="${b * .8}" transform="translate(-.6 ${f1(-b * .1)})"/><path d="${d}" fill="none" stroke="${hell}" stroke-width="${f1(b * .2)}" transform="translate(-.8 ${f1(-b * .28)})"/>`;

  function rad([x, y], mini) {
    let speichen = '';
    const n = mini ? 12 : 36;
    for (let i = 0; i < n; i++) { const a = i * 360 / n, q = mini ? 0 : i % 2 ? 34 : -34; speichen += `M${polar(x, y, 22, a + q)}L${polar(x, y, 85, a)}`; }
    return `<circle cx="${x}" cy="${y}" r="96" fill="none" stroke="#262122" stroke-width="24"/>${ring(x, y, 105, 108, 175, 290, '#5b5351')}<circle cx="${x}" cy="${y}" r="93" fill="none" stroke="#3b3534" stroke-width="2.5"/>
      <circle cx="${x}" cy="${y}" r="82" fill="none" stroke="#c3cacd" stroke-width="7"/>${ring(x, y, 79, 85.5, -20, 130, '#8e989d')}${ring(x, y, 83, 86, 180, 280, '#f3f6f6')}
      <circle class="wisch" cx="${x}" cy="${y}" r="79" fill="#dfe9e6" opacity="0"/><g class="dreh"><path class="speichen" d="${speichen}" stroke="#d7dddf" stroke-width="${mini ? 3.4 : 1.7}" fill="none"/>${mini ? '' : `<path class="speichen" d="M${polar(x, y, 78, 200)}L${polar(x, y, 66, 200)}" stroke="#2a2526" stroke-width="4"/>`}</g>
      <circle cx="${x}" cy="${y}" r="31" fill="#a9b1b5"/>${ring(x, y, 0, 31, -40, 140, '#8b9499')}<circle cx="${x}" cy="${y}" r="24" fill="#c4cbce"/>${ring(x, y, 28.5, 31, 170, 290, '#eef1f2')}<circle cx="${x}" cy="${y}" r="8" fill="#5e676c"/><circle cx="${x - .8}" cy="${y - .8}" r="5" fill="#dfe4e6"/>`;
  }

  /* Federbein, Gabel und Zylinder in eigenen, gedrehten Koordinaten: y läuft die Achse entlang. */
  function federbein() {
    let s = ''; for (let i = 0; i < 9; i++) s += `<path d="M-10 ${22 + i * 8.4}L10 ${17 + i * 8.4}v4.6L-10 ${26.6 + i * 8.4}z" fill="#d9dfe1"/><path d="M2 ${19 + i * 8.4}L10 ${17 + i * 8.4}v4.6L2 ${23.6 + i * 8.4}z" fill="#97a1a6"/>`;
    return `<g transform="translate(228 306) rotate(26)"><rect x="-4" y="0" width="8" height="140" fill="#5c656a"/><rect x="-9" y="2" width="18" height="18" rx="4" fill="#3a3432"/>${s}<rect x="-8" y="94" width="16" height="34" rx="3" fill="#a3acb0"/><rect x="3" y="94" width="5" height="34" fill="#7e888d"/></g>`;
  }
  function gabel(p) {
    let balg = ''; for (let i = 0; i < 7; i++) balg += `<rect x="${-12 + (i % 2)}" y="${74 + i * 9.4}" width="${24 - 2 * (i % 2)}" height="8" rx="3.6" fill="${i % 2 ? '#2b2625' : '#35302e'}"/>`;
    return `<g transform="translate(500 212) rotate(-23.1)"><rect x="-7" y="130" width="14" height="118" fill="#b7bfc3"/><rect x="2" y="130" width="5" height="118" fill="#879196"/><rect x="-7" y="130" width="2.5" height="118" fill="#eef1f2"/>
      ${balg}<rect x="-13" y="6" width="26" height="68" rx="5" fill="${ROT}"/><path d="M4 6h4a5 5 0 0 1 5 5v58a5 5 0 0 1-5 5H4z" fill="${ROTD}"/><rect x="-13" y="10" width="2.6" height="60" fill="${ROTH}"/><rect x="-15" y="-2" width="30" height="11" rx="3" fill="#c3cacd"/><rect x="-15" y="-2" width="30" height="3" rx="1.5" fill="#f3f6f6"/></g>`;
  }
  function zylinder(mini) {
    const n = mini ? 6 : 9, h = 84 / n; let s = `<rect x="-30" y="-86" width="60" height="92" fill="#3c4143"/>`;
    for (let i = 0; i < n; i++) { const kopf = i < n / 3, b = kopf ? 82 - i : 90, y = -88 + i * h; s += `<rect x="${-b / 2}" y="${f1(y)}" width="${b}" height="${f1(h * .62)}" rx="1.6" fill="${kopf ? '#c2c9cc' : '#8d9599'}"/><rect x="${f1(b / 2 - 22)}" y="${f1(y)}" width="22" height="${f1(h * .62)}" rx="1.6" fill="${kopf ? '#929b9f' : '#666e72'}"/>${mini ? '' : `<rect x="${-b / 2}" y="${f1(y)}" width="${b - 24}" height="1.6" fill="${kopf ? '#f1f4f4' : '#b3babd'}"/>`}`; }
    return `<g transform="translate(402 408) rotate(11)">${s}${mini ? '' : `<rect x="4" y="-104" width="11" height="16" fill="#f2f0ea"/><rect x="11" y="-104" width="4" height="16" fill="#cfcabd"/><rect x="0" y="-118" width="19" height="17" rx="4" fill="#2b2625"/>`}</g>`;
  }

  /* Das ganze Fahrzeug von rechts, Räder auf y=550. mini lässt Kleinteile weg. */
  function moped(p, mini) {
    const id = n => `${p}${n}`, nur = s => mini ? '' : s;
    return `<defs><linearGradient id="${id('tank')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dc4933"/><stop offset="1" stop-color="${ROT}"/></linearGradient><linearGradient id="${id('chrom')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfe5e7"/><stop offset="1" stop-color="#aab3b8"/></linearGradient>
      <clipPath id="${id('tk')}"><path d="M336 298C334 262 352 240 392 234C430 228 480 229 500 246C511 255 512 272 506 285C499 300 480 313 452 315L362 317C344 317 337 312 336 298Z"/></clipPath><clipPath id="${id('sb')}"><path d="M146 262C147 246 162 239 190 239L300 246C322 247 336 239 350 243C360 247 358 262 350 271L334 285H180C158 285 145 277 146 262Z"/></clipPath></defs>
      <g class="stand"><path d="M322 496l14 4-26 50h-22v-5l12-3z" fill="#5c656a"/><path d="M322 496l5 1.4-27 49.6h-12v-2l12-3z" fill="#8a9398"/></g>
      <path d="M296 440l14 26-160-16v-15z" fill="${ROTD}"/><path d="M150 435l146 5 3 5-149-6z" fill="${ROTH}"/>
      <g class="hinten">${rad(H, mini)}</g><g class="vorn">${rad(V, mini)}</g>
      <g class="wackel">
        <path d="M598 442l-20-104M598 442l44-94" stroke="#a7b0b4" stroke-width="5" fill="none"/>
        ${ring(...V, 98, 123, -164, -28, ROT)}${ring(...V, 98, 104, -164, -28, ROTD)}${ring(...V, 98, 123, -52, -28, ROTD)}${ring(...V, 119.5, 123, -150, -55, ROTH)}
        ${ring(...H, 98, 125, -176, -20, ROT)}${ring(...H, 98, 104, -176, -20, ROTD)}${ring(...H, 121.5, 125, -170, -82, ROTH)}
        ${nur(`<path d="M18 420l16-4 5 40-15 3z" fill="#f6f3ea"/><path d="M31 416.800l3-.8 5 40-3 .6z" fill="#cfcabd"/><path d="M22 428l11-2.600M23.500 437l11-2.600M25 446l11-2.600" stroke="#22201f" stroke-width="3.400"/>`)}
        <path d="M22 388l16-7 8 24-18 6q-9-10-6-23z" fill="#8e1a14"/><path d="M22 388l9-4 6 24-9 3q-9-10-6-23z" fill="#d6392c"/>
        <path d="M176 284h166l8 30-26 26-2 104-18 22-34-10-14-116-84-24z" fill="${ROT}"/><path d="M324 340l-2 104-18 22-14-4 8-126 52-22z" fill="${ROTD}"/>
        <path d="M488 236l28 8 14 48-22 24-60 6v-40z" fill="${ROTD}"/>
        ${federbein()}
        <path d="M226 300l92-3 8 34-20 66-40 5q-34-46-40-102z" fill="${CREME}"/><path d="M318 297l8 34-20 66-13 1.700 18-66-8-35.200z" fill="#cfc09c"/><path d="M226 300l92-3 .7 3-92.300 3z" fill="#fffaf0"/>
        ${nur(`<path d="M250 326h42M253 336h40M257 346h36" stroke="#8d8063" stroke-width="4" stroke-linecap="round"/><circle cx="286" cy="381" r="5" fill="#a9b1b5"/><path d="M283 382.500l6-3" stroke="#5e676c" stroke-width="1.800"/>`)}
        <path d="M146 262C147 246 162 239 190 239L300 246C322 247 336 239 350 243C360 247 358 262 350 271L334 285H180C158 285 145 277 146 262Z" fill="#332d2b"/><g clip-path="url(#${id('sb')})"><path d="M140 268q100 6 216-1v22H140z" fill="#231f1e"/><path d="M150 251q10-9 40-9l110 7q24 0 50-3" fill="none" stroke="#6b605a" stroke-width="3.500"/>${nur('<path d="M146 268q100 6 210-1" fill="none" stroke="#f4ead2" stroke-width="2.600"/><path d="M196 243l4 24M232 245l2 25M268 247v23M304 248l-3 22" stroke="#231f1e" stroke-width="3"/>')}</g>
        ${zylinder(mini)}
        ${nur('<path d="M424 292c22-2 40-4 58-10" fill="none" stroke="#2b2625" stroke-width="5"/>')}
        <path d="M306 434C306 414 322 404 346 404H434C454 404 464 420 464 440C464 474 448 502 418 503H340C318 502 306 478 306 434Z" fill="#b3bbbf"/><path d="M464 440C464 474 448 502 418 503H340C322 502 311 486 307 460C330 486 360 490 394 488C430 486 452 470 454 410Q464 420 464 440Z" fill="#8b959a"/><path d="M309 424Q314 405 346 404H434L436 407H348Q320 408 312 424Z" fill="#eef2f3"/>
        <circle cx="408" cy="452" r="37" fill="#8b959a"/><circle cx="406" cy="450" r="35.500" fill="#c6cdd0"/><path d="M431 425A35.500 35.500 0 0 1 381 475 43 43 0 0 0 431 425Z" fill="#a4adb2"/>${nur('<circle cx="406" cy="450" r="17" fill="#a4adb2"/><circle cx="405" cy="449" r="15" fill="#d3d9dc"/><g fill="#6a7479"><circle cx="406" cy="420" r="3"/><circle cx="406" cy="480" r="3"/><circle cx="376" cy="450" r="3"/><circle cx="436" cy="450" r="3"/><circle cx="446" cy="416" r="3"/><circle cx="350" cy="414" r="3"/><circle cx="328" cy="492" r="3"/></g>')}
        ${rohr('M448 386C480 384 490 404 484 436C476 484 446 514 398 514H296', 17, '#c3cacd', '#f7f9f9', '#7f8a8f')}${nur('<path d="M448 386C462 385 472 388 478 395" fill="none" stroke="#a9875c" stroke-width="14" opacity=".75"/><rect x="438" y="372" width="11" height="28" rx="2" fill="#737d82"/>')}
        <g class="einsatz"><path d="M40 490h96v22H40z" fill="#6f797e"/><path d="M40 490h96v4H40z" fill="#a9b2b6"/>${nur('<g fill="#3a4043"><circle cx="72" cy="502" r="3"/><circle cx="88" cy="502" r="3"/><circle cx="104" cy="502" r="3"/><circle cx="120" cy="502" r="3"/></g>')}<path d="M10 494h32v14H10z" fill="#98a2a7"/><path d="M10 494h32v4H10z" fill="#e6ebec"/><path d="M10 494h6v14h-6z" fill="#3a4043"/><path d="M34 482h12v38H34z" fill="#c3cacd"/><path d="M34 482h12v7H34z" fill="#f7f9f9"/><path d="M34 508h12v12H34z" fill="#7f8a8f"/></g>
        <path d="M44 480Q42 480 42 484V518Q42 522 46 522L252 527C272 527 286 522 300 522V505C286 505 272 480 252 479Z" fill="url(#${id('chrom')})"/><path d="M43 505L252 510C274 510 286 512 300 513V522C286 522 272 527 252 527L46 522Q42 522 42 518Z" fill="#7f8a8f"/><path d="M48 486L252 485C266 486 274 494 284 501L280 503C270 495 264 491 252 490L48 491Z" fill="#fff"/><path class="loch" d="M42 485q0-5 4-5h5v42h-5q-4 0-4-5z" fill="#2b2625" display="none"/>${nur('<path d="M206 479.200h9l1 47h-9z" fill="#6a7479"/><path d="M206 479.200h3l1 47h-3z" fill="#a4adb2"/>')}
        <path d="M306 366h16v26h-16z" fill="#2b2625"/><path d="M306 366h16v5h-16z" fill="#6b605a"/><rect x="318" y="360" width="50" height="36" rx="3" fill="#a7b0b4"/><path d="M352 360h13q3 0 3 3v30q0 3-3 3h-13z" fill="#808a8f"/><path d="M321 360h31v3h-34q0-3 3-3z" fill="#eef1f2"/><path d="M327 396h32v18q-16 12-32 0z" fill="#c3cacd"/><path d="M346 396h13v18q-6 5-13 6z" fill="#8b959a"/><path d="M327 396h32v4h-32z" fill="#737d82"/><rect x="330" y="350" width="26" height="12" rx="4" fill="#8b959a"/><rect x="330" y="350" width="20" height="12" rx="4" fill="#d3dadc"/>${nur('<circle cx="334" cy="381" r="5" fill="#a8842f"/><circle cx="333.500" cy="380.500" r="3.600" fill="#dcb95a"/><path d="M331 382.500l5-4" stroke="#7a5c1c" stroke-width="1.500"/><circle cx="342" cy="372" r="2.500" fill="#6a7479"/>')}
        ${nur('<path d="M344 360v-14q0-20 12-34" fill="none" stroke="#2b2625" stroke-width="4"/><path class="schlauch" d="M373 334q2 20-14 34" fill="none" stroke="#e9d9a8" stroke-width="7"/><path d="M371 334q1 18-14 31" fill="none" stroke="#fff" stroke-width="1.800" opacity=".7"/>')}
        <path d="M336 298C334 262 352 240 392 234C430 228 480 229 500 246C511 255 512 272 506 285C499 300 480 313 452 315L362 317C344 317 337 312 336 298Z" fill="url(#${id('tank')})"/>
        <g clip-path="url(#${id('tk')})"><path d="M330 300Q420 306 490 280Q506 268 508 244L520 330H330Z" fill="${ROTD}"/><path d="M341 280Q348 246 394 238Q440 232 486 240" fill="none" stroke="#f29a83" stroke-width="5"/><path d="M346 300Q346 268 382 262L470 262Q478 280 452 296Q440 302 346 300Z" fill="${CREME}"/><path d="M454 295Q478 280 470 262h-8q6 18-16 34z" fill="#cfc09c"/>${nur('<path d="M364 292Q366 274 388 271L444 271Q447 282 432 289Q422 293 364 292Z" fill="#332d2b"/><path d="M380 275l-4 16M394 272l-3 19M408 272l-2 19M422 272l-1 18" stroke="#5a504b" stroke-width="3"/>')}</g>
        <path d="M404 226h40v8h-40z" fill="#8b959a"/><path d="M400 219h48q3 0 3 4v5h-54v-5q0-4 3-4z" fill="#c9d0d3"/><path d="M400 219h48l1 2.600h-50z" fill="#fff"/>
        ${gabel(p)}
        <path d="M574 200q-44 0-56 22-6 14 0 26 12 18 56 18z" fill="${ROT}"/><path d="M518 240q4 24 56 26v-14q-40 0-56-12z" fill="${ROTD}"/><path d="M570 203q-34 1-46 17" fill="none" stroke="#f29a83" stroke-width="4"/>
        <path class="licht" d="M582 203q16 12 16 30t-16 30z" fill="#e8dfc4"/><path d="M572 197h9q4 0 4 5v62q0 5-4 5h-9z" fill="#c3cacd"/><path d="M572 197h9q3 0 4 4h-13z" fill="#fff"/><path d="M572 250h13v14q0 5-4 5h-9z" fill="#87919600"/><path d="M579 206h6v58q0 5-4 5h-2z" fill="#879196"/>
        ${mini ? rohr('M500 212C496 190 488 176 462 172L408 178', 15, '#c3cacd', '#fff', '#7f8a8f') : rohr('M500 214C497 190 488 177 462 174L440 175', 9, '#c3cacd', '#fff', '#7f8a8f')}
        <path d="M396 171l60-5q7 0 7 8t-6 9l-58 5q-8 0-8-8t5-9z" fill="#332d2b"/><path d="M396 171l60-5q4 0 6 3l-66 6q-3-3 0-4z" fill="#6b605a"/>${nur('<path d="M468 186q-20 8-56 14" fill="none" stroke="#c3cacd" stroke-width="5" stroke-linecap="round"/>')}
        <path d="M372 478h12v20h-12z" fill="#6a7479"/><rect x="352" y="492" width="52" height="15" rx="6" fill="#2b2625"/><rect x="354" y="492" width="48" height="4" rx="2" fill="#7a6e67"/>${nur('<path d="M362 498v8M370 498v8M378 498v8M386 498v8M394 498v8" stroke="#4d4541" stroke-width="3"/>')}
      </g>`;
  }
  const HEBEL = `<path d="M-10 -8L84 -5V5L-10 8Z" fill="#8b959a"/><path d="M-10 -8L84 -5V-1L-10 -2Z" fill="#eef1f2"/><circle r="15" fill="#8b959a"/><circle cx="-1" cy="-1" r="12.500" fill="#c6cdd0"/><circle r="5" fill="#5e676c"/><rect x="80" y="-19" width="17" height="38" rx="6" fill="#2b2625"/><path d="M84 -13h9M84 -5h9M84 3h9M84 11h9" stroke="#6b605a" stroke-width="3"/>`;

  /* Lenker, wie ihn der Fahrer sieht: 540 mal 158 */
  const RILLEN = 11;
  function lenker(p) {
    const griff = (x, n) => `<rect x="${x}" y="84" width="120" height="42" rx="11" fill="#2b2625"/><g clip-path="url(#${p}g${n})"><g class="rillen" fill="#4d4541">${`<rect x="${x + 7}" width="106" height="3" rx="1.500"/>`.repeat(RILLEN)}</g><rect x="${x}" y="84" width="120" height="6" fill="#7a6e67"/><rect x="${x}" y="114" width="120" height="12" fill="#000" opacity=".35"/></g>`;
    const hebel = s => `<path d="M${s ? 366 : 174} 58Q${s ? 420 : 120} 30 ${s ? 512 : 28} 36" fill="none" stroke="#7f8a8f" stroke-width="13" stroke-linecap="round"/><path d="M${s ? 366 : 174} 56Q${s ? 420 : 120} 28 ${s ? 512 : 28} 34" fill="none" stroke="#d3dadc" stroke-width="8.500" stroke-linecap="round"/><path d="M${s ? 372 : 168} 51Q${s ? 424 : 116} 26 ${s ? 508 : 32} 31.500" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round"/><circle cx="${s ? 522 : 18}" cy="36" r="10" fill="#aab3b8"/><circle cx="${s ? 520.500 : 16.500}" cy="34" r="7" fill="#e9eeef"/>`;
    const striche = (() => { let d = '', e = ''; for (let i = 0; i <= 16; i++) { const a = 150 + i * 15; const s = `M${polar(270, 74, i % 4 ? 38 : 34, a)}L${polar(270, 74, 43, a)}`; i % 4 ? e += s : d += s; } return `<path d="${d}" stroke="${CREME}" stroke-width="3.400"/><path d="${e}" stroke="${CREME}" stroke-width="1.800"/>`; })();
    const zahl = (n, a, r, kl) => { const [x, y] = polar(270, 74, r, a).split(' '); return `<text class="${kl}" x="${x}" y="${+y + (kl === 'gross' ? 6.500 : 4.500)}">${n}</text>`; };
    return `<defs><clipPath id="${p}g0"><rect x="4" y="84" width="120" height="42" rx="11"/></clipPath><clipPath id="${p}g1"><rect x="416" y="84" width="120" height="42" rx="11"/></clipPath><clipPath id="${p}tr"><rect x="124" y="79" width="38" height="52" rx="4"/></clipPath><clipPath id="${p}kr"><rect x="394" y="80" width="22" height="50" rx="4"/></clipPath></defs>
      ${rohr('M60 105H176C204 105 208 114 230 114H310C332 114 336 105 364 105H480', 17, '#c3cacd', '#fff', '#7f8a8f')}
      <circle cx="270" cy="77" r="62" fill="${ROTD}"/><circle cx="268.500" cy="75" r="60.500" fill="${ROT}"/>${ring(268.5, 75, 57, 60.5, 175, 290, '#f29a83')}<circle cx="270" cy="74" r="52" fill="#8b959a"/><circle cx="269" cy="73" r="50.500" fill="#dfe5e7"/><circle cx="270" cy="74" r="46" fill="#26211f"/>${ring(270, 74, 43.5, 46, 30, 130, '#4a423e')}
      ${striche}${zahl(20, 210, 24, 'klein')}${zahl(40, 270, 24, 'klein')}${zahl(60, 330, 24, 'klein')}${zahl(80, 30, 24, 'klein')}${zahl(40, 270, 21, 'gross')}
      <g class="nadel" transform="rotate(150 270 74)"><path d="M258 72.500L308 73.200V74.800L258 75.500Z" fill="#ff5a3c"/></g><circle cx="270" cy="74" r="7" fill="#8b959a"/><circle cx="269.300" cy="73.300" r="5" fill="#eef1f2"/>
      <g class="teil kupplung" tabindex="0" role="button" aria-label="Kupplung ziehen, solange gedrückt" aria-pressed="false"><rect class="hit" x="-2" y="0" width="184" height="75" fill="transparent"/><g class="bewegt">${hebel(0)}</g><rect x="164" y="50" width="20" height="50" rx="4" fill="#8b959a"/><rect x="164" y="50" width="15" height="50" rx="4" fill="#c3cacd"/><circle cx="173" cy="60" r="5" fill="#5e676c"/><rect class="fokus" x="2" y="18" width="180" height="52" rx="8"/></g>
      <g class="teil bremse" tabindex="0" role="button" aria-label="Bremse ziehen, solange gedrückt" aria-pressed="false"><rect class="hit" x="358" y="0" width="184" height="75" fill="transparent"/><g class="bewegt">${hebel(1)}</g><rect x="356" y="50" width="20" height="50" rx="4" fill="#8b959a"/><rect x="356" y="50" width="15" height="50" rx="4" fill="#c3cacd"/><circle cx="366" cy="60" r="5" fill="#5e676c"/><rect class="fokus" x="358" y="18" width="180" height="52" rx="8"/></g>
      <g class="teil gang" tabindex="0" role="slider" aria-label="Gangschaltung, Drehgriff links" aria-valuemin="0" aria-valuemax="3" aria-valuenow="0" aria-valuetext="Leerlauf"><rect class="hit" x="-2" y="76" width="176" height="76" fill="transparent"/>${griff(4, 0)}<rect x="124" y="79" width="38" height="52" rx="4" fill="#d9cba6"/><g clip-path="url(#${p}tr)"><rect x="124" y="79" width="38" height="52" fill="${CREME}"/><g class="zahlen">${[1, 0, 2, 3].map(n => `<text x="143">${n}</text>`).join('')}</g><rect x="124" y="79" width="38" height="8" fill="#000" opacity=".18"/><rect x="124" y="122" width="38" height="9" fill="#000" opacity=".28"/></g><path d="M176 97v16l-13-8z" fill="${ROT}"/><rect class="fokus" x="0" y="77" width="166" height="56" rx="8"/></g>
      <g class="teil gas" tabindex="0" role="slider" aria-label="Gasgriff rechts" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><rect class="hit" x="394" y="76" width="148" height="76" fill="transparent"/>${griff(416, 1)}<rect x="394" y="80" width="22" height="50" rx="4" fill="#c3cacd"/><g clip-path="url(#${p}kr)"><rect class="marke" x="394" y="84" width="22" height="7" fill="${ROT}"/><rect x="394" y="80" width="22" height="6" fill="#fff" opacity=".8"/><rect x="394" y="120" width="22" height="10" fill="#000" opacity=".28"/></g><rect class="fokus" x="390" y="77" width="148" height="56" rx="8"/></g>
      <g class="teil aus" tabindex="0" role="button" aria-label="Zündung kurzschließen, Motor aus"><rect class="hit" x="318" y="76" width="75" height="76" fill="transparent"/><rect x="336" y="88" width="34" height="34" rx="7" fill="#2b2625"/><path d="M343 88h20q7 0 7 3.500h-34q0-3.500 7-3.500z" fill="#6b605a"/><circle cx="353" cy="106.500" r="11.500" fill="#8e1a14"/><circle class="druck" cx="353" cy="104.500" r="11.500" fill="#e2422f"/><rect class="fokus" x="332" y="84" width="42" height="42" rx="8"/></g>
      <g class="namen"><text x="92" y="14">Kupplung</text><text x="448" y="14">Bremse</text><text x="64" y="146">Gang</text><text x="476" y="146">Gas</text><text x="353" y="146">Aus</text></g>`;
  }
  /* ---------- Straße: Ton in Ton mit der Wand, nur Menschen und Schilder sind bunt. Fußpunkt aller Teile ist y=0. ---------- */
  const T1 = '#74c7b8', T2 = '#69bcac', T3 = '#5cae9e', TH = '#97ded1', RUNDE = 5600, FERN = 1480, SCHUTZMANN = 3350;
  const haus = (b, h, giebel, r = '') => `<path d="M0 0V${-h}H${b}V0z" fill="${T2}"/><path d="M${b - 34} 0V${-h}H${b}V0z" fill="${T3}"/><path d="M-22 ${-h}L${b / 2 - 20} ${-h - giebel}H${b / 2 + 20}L${b + 22} ${-h}z" fill="${T3}"/><path d="M-22 ${-h}L${b / 2 - 20} ${-h - giebel}h8L-8 ${-h}z" fill="${TH}"/><rect y="-26" width="${b}" height="26" fill="${T3}"/>${r}`;
  const fenster = (x, y, b = 84, h = 118) => `<rect x="${x}" y="${y}" width="${b}" height="${h}" fill="${TH}"/><path d="M${x + 7} ${y + 7}h${b / 2 - 10}v${h - 14}h${10 - b / 2}zM${x + b / 2 + 3} ${y + 7}h${b / 2 - 10}v${h - 14}h${10 - b / 2}z" fill="${T3}"/><rect x="${x - 6}" y="${y + h}" width="${b + 12}" height="7" fill="${TH}"/>`;
  const baum = (h, r) => `<rect x="-7" y="${-h * .5}" width="14" height="${h * .5}" fill="${T3}"/><ellipse cy="${-h * .66}" rx="${r}" ry="${h * .34}" fill="${T2}"/><path d="M${r * .25} ${-h * .985}A${r} ${h * .34} 0 0 1 ${-r * .3} ${-h * .335}Q${r * .7} ${-h * .5} ${r * .25} ${-h * .985}z" fill="${T3}"/>`;
  const pfosten = `<path d="M-8 0V-86L8 -94V0z" fill="#f3f1e8"/><path d="M3 0V-91.500L8 -94V0z" fill="#cfd3c8"/><path d="M-8 -66L8 -72V-56L-8 -50z" fill="#2b2625"/><rect x="-4" y="-66" width="7" height="13" fill="#d6392c"/>`;
  const mast = `<path d="M-6 0L-4 -520H4L6 0z" fill="${T3}"/><rect x="-44" y="-496" width="88" height="8" fill="${T3}"/><rect x="-34" y="-466" width="68" height="8" fill="${T3}"/>`;
  const laterne = `<path d="M-5 0L-3 -400H3L5 0z" fill="${T3}"/><path d="M0 -400q0 -26 34 -26h30v9H34q-24 0 -24 17z" fill="${T3}"/><path d="M52 -426h52l-8 20H60z" fill="${TH}"/><path d="M60 -406h36l-6 8H66z" fill="#f4ead2"/>`;
  const tafel = (aus, p) => `<rect x="-66" y="-250" width="8" height="250" fill="#8f999d"/><rect x="58" y="-250" width="8" height="250" fill="#8f999d"/><rect x="-104" y="-330" width="208" height="92" rx="8" fill="#22201f"/><rect x="-101" y="-327" width="202" height="86" rx="6" fill="#f5c21b"/><path d="M95 -327q6 0 6 6v74q0 6-6 6h-8v-86z" fill="#dba90c"/><text class="ort" x="-3" y="-276">Knattern</text>${aus ? `<path d="M-97 -247L89 -327H101V-321L-85 -241H-101z" fill="#d6392c"/>` : ''}`;
  const zaun = (() => { let s = ''; for (let i = 0; i < 12; i++) s += `<path d="M${i * 26} 0v-86l7-9 7 9V0z" fill="${i % 2 ? T2 : T3}"/>`; return s + `<path d="M-6 -66h320v9H-6zM-6 -30h320v9H-6z" fill="${T3}"/>`; })();
  const busch = `<path d="M-90 0q-14-54 32-62 8-42 54-36 34-28 62 6 44-2 40 44 22 20 6 48z" fill="${T2}"/><path d="M40 0q34-28 18-92 44-2 40 44 22 20 6 48z" fill="${T3}"/>`;

  /* Das Fenster zu Hause: Läden, zwei Flügel, dahinter die Nachbarin mit Lockenwicklern. */
  const daheim = p => `<g transform="translate(66 -472)"><rect x="-6" y="-6" width="104" height="152" fill="${CREME}"/><rect x="0" y="0" width="92" height="140" fill="#234440"/><g clip-path="url(#${p}fe)"><g class="oma" transform="translate(0 150)">
      <path d="M8 150Q8 96 46 94Q86 96 86 150z" fill="#8a4a7d"/><path d="M60 98Q86 100 86 150H70z" fill="#6d3663"/><path d="M38 78h18v20q-9 8-18 0z" fill="#d79c7c"/><ellipse cx="46" cy="62" rx="23" ry="26" fill="#efbd9b"/><path d="M58 40q12 10 10 28-2 14-14 19 8-22 4-47z" fill="#d79c7c"/>
      <g fill="#c9d3d6"><rect x="18" y="38" width="17" height="14" rx="6"/><rect x="37" y="28" width="18" height="15" rx="6"/><rect x="57" y="37" width="17" height="14" rx="6"/><rect x="16" y="54" width="10" height="14" rx="5"/><rect x="66" y="54" width="10" height="14" rx="5"/></g><g fill="#e2422f"><rect x="21" y="43" width="11" height="4"/><rect x="40" y="33" width="12" height="4"/><rect x="60" y="42" width="11" height="4"/></g>
      <path d="M32 55l11 4M60 55l-11 4" stroke="#6a4a3a" stroke-width="3"/><circle cx="38" cy="63" r="2.600" fill="#22201f"/><circle cx="54" cy="63" r="2.600" fill="#22201f"/><ellipse cx="46" cy="76" rx="6" ry="4.500" fill="#7c2a22"/><g class="faust"><path d="M78 140l-8-50 13-3 11 50z" fill="#8a4a7d"/><rect x="66" y="70" width="20" height="21" rx="7" fill="#efbd9b"/><path d="M70 77h13M70 83h13" stroke="#d79c7c" stroke-width="2.400"/></g></g></g>
      <g class="fluegel links"><path d="M0 0h46v140H0z" fill="${CREME}"/><path d="M7 8h32v56H7zM7 72h32v60H7z" fill="#a9ded4"/><path d="M7 8h14L7 40zM7 72h20L7 116z" fill="#d6f1ea"/></g><g class="fluegel rechts"><path d="M46 0h46v140H46z" fill="${CREME}"/><path d="M53 8h32v56H53zM53 72h32v60H53z" fill="#a9ded4"/><path d="M53 8h14L53 40zM53 72h20L53 116z" fill="#d6f1ea"/></g>
      ${[-44, 98].map(x => `<rect x="${x}" y="-6" width="38" height="152" fill="#2c7d74"/><rect x="${x + 30}" y="-6" width="8" height="152" fill="#1f625a"/><path d="M${x + 6} 6h22M${x + 6} 18h22M${x + 6} 30h22M${x + 6} 42h22M${x + 6} 54h22M${x + 6} 78h22M${x + 6} 90h22M${x + 6} 102h22M${x + 6} 114h22M${x + 6} 126h22" stroke="#1f625a" stroke-width="5"/>`).join('')}
      <path d="M-10 146h112v9H-10z" fill="#fff8e6"/><g fill="#3c8a57"><circle cx="8" cy="142" r="9"/><circle cx="28" cy="140" r="10"/><circle cx="50" cy="142" r="9"/><circle cx="70" cy="140" r="10"/><circle cx="86" cy="143" r="8"/></g><g fill="#e2422f"><circle cx="5" cy="135" r="6"/><circle cx="19" cy="132" r="6.500"/><circle cx="35" cy="134" r="6"/><circle cx="48" cy="132" r="6.500"/><circle cx="63" cy="135" r="6"/><circle cx="77" cy="131" r="6.500"/><circle cx="89" cy="137" r="5"/></g><path d="M-6 146H98l-5 20H-1z" fill="#9a5b38"/><path d="M78 146h20l-5 20H76z" fill="#7a4528"/></g>
      <g class="blase" transform="translate(112 -500)" opacity="0"><path d="M-80 -42h160q8 0 8 8v26q0 8-8 8h-58l-22 20 2-20h-82q-8 0-8-8v-26q0-8 8-8z" fill="#fffaf0"/><text y="-15">Ruhe da unten!</text></g>`;

  const schutzmann = `<g class="mann"><path d="M-26 0V-150H26V0H4L0 -120L-4 0z" fill="#24382f"/><path d="M8 0h18v-150H6z" fill="#1a2a23"/><path d="M-30 -8h28v10h-34q0-8 6-10zM4 -8h26q8 2 8 10H4z" fill="#22201f"/><path d="M-34 -150V-262Q-34 -282 -14 -286H14Q34 -282 34 -262V-150z" fill="#2f5a46"/><path d="M14 -286Q34 -282 34 -262V-150H14z" fill="#244736"/><rect x="-35" y="-176" width="70" height="12" fill="#f3f1e8"/><rect x="-5" y="-177" width="13" height="14" fill="#c9a43a"/><circle cx="0" cy="-200" r="3" fill="#c9a43a"/><circle cx="0" cy="-226" r="3" fill="#c9a43a"/><circle cx="0" cy="-252" r="3" fill="#c9a43a"/>
      <path d="M-34 -274q-14 8 -16 40l-4 76h16l8-70z" fill="#2f5a46"/><rect x="-55" y="-162" width="18" height="20" rx="7" fill="#fbf9f2"/><path d="M-9 -302H9V-280Q0 -272 -9 -280z" fill="#d79c7c"/><ellipse cy="-318" rx="21" ry="25" fill="#efbd9b"/><path d="M8 -341q14 6 13 24-1 18-14 23 8-20 1-47z" fill="#d79c7c"/><circle cx="-7" cy="-318" r="2.600" fill="#22201f"/><circle cx="9" cy="-318" r="2.600" fill="#22201f"/><path d="M-10 -306q5-5 10-1 5-4 11 1-5 4-11 2-6 2-10-2z" fill="#6a4a3a"/><path d="M-28 -334q0-28 28-28t28 28z" fill="#fbf9f2"/><path d="M8 -361q20 4 20 27H14q2-16-6-27z" fill="#d5d8cf"/><path d="M-28 -334h56v7h-56z" fill="#22201f"/><circle cx="0" cy="-343" r="5" fill="#c9a43a"/>
      <g class="arm" transform="rotate(0 30 -266)"><path d="M22 -276q18 2 20 20l4 92H28l-8-78z" fill="#244736"/><rect x="26" y="-170" width="19" height="21" rx="7" fill="#fbf9f2"/><path d="M32 -152h7v44h-7z" fill="#8f999d"/><circle cx="35.500" cy="-90" r="24" fill="#d6392c"/><circle cx="35.500" cy="-90" r="16" fill="#fbf9f2"/></g></g>`;

  const ORTE = [
    [-70, haus(470, 412, 100)], [-12, '', 'heim'], [440, zaun], [860, laterne], [980, haus(400, 380, 96, fenster(48, -330) + fenster(262, -330) + `<rect x="156" y="-170" width="84" height="170" fill="${TH}"/><rect x="164" y="-162" width="68" height="162" fill="${T3}"/><circle cx="222" cy="-80" r="4" fill="${TH}"/>` + fenster(48, -160, 84, 100) + fenster(262, -160, 84, 100))], [1500, busch], [1680, tafel(1)],
    [1980, baum(430, 78)], [2130, pfosten], [2290, mast], [2460, pfosten], [2600, baum(390, 92)], [2790, pfosten], [2930, mast], [3110, busch], [3570, mast], [3700, baum(440, 70)], [3830, pfosten], [3960, baum(380, 96)], [4200, mast], [4400, tafel(0)], [4620, haus(380, 360, 90, fenster(50, -310) + fenster(242, -310) + fenster(50, -150, 84, 96) + fenster(242, -150, 84, 96))], [5130, laterne], [5260, busch], [SCHUTZMANN, '', 'polizei']
  ];
  const HUEGEL = `M0 0V-150Q120 -214 260 -182T560 -230T860 -170T1160 -240T1480 -150V0z`;
  const kirche = `<path d="M690 -190v-96h64v-96l22-62 22 62v192z" fill="${T1}"/>`;
  const land = p => `<defs><clipPath id="${p}fe"><rect width="92" height="140"/></clipPath></defs><g class="szene"><g class="fern">${[0, 1].map(i => `<g transform="translate(${i * FERN} 544)"><path d="${HUEGEL}" fill="${T1}"/>${kirche}</g>`).join('')}</g>
    ${ORTE.map(([x, bild, art], i) => `<g class="ding" data-i="${i}" transform="translate(${x} 544)">${art === 'heim' ? daheim(p) : art === 'polizei' ? schutzmann : bild}</g>`).join('')}<g class="striche">${[0, 1, 2, 3, 4].map(i => `<path d="M${i * 240} 551h110l-6 6H${i * 240 - 6}z" fill="#e8f3ea" opacity=".6"/>`).join('')}</g></g>`;

  /* ---------- Regal ---------- */
  const mini = `<svg viewBox="0 0 240 200" aria-hidden="true"><path d="M22 200L30 193H226L238 200z" fill="rgba(0,0,0,.22)"/><g transform="translate(6 23.500) scale(.32)">${moped('moped-m-', true)}<g transform="translate(338 470) rotate(-142)">${HEBEL}</g></g></svg>`;

  function probe(k, t) {
    const c = k.ctx, sr = c.sampleRate, dauer = 2.9, n = floor(dauer * sr), b = c.createBuffer(2, n, sr), L = b.getChannelData(0), R = b.getChannelData(1), m = motor(sr), B = 256;
    Object.assign(m, { hahn: 1, kammer: 1, fett: 1, temp: 1 });
    for (let i = 0; i + B <= n; i += B) {
      const s = i / sr; m.tritt = s < .2 ? s / .17 : 0; m.gas = s > .13 && s < .34 ? .22 : s > 1.12 && s < 1.5 ? .75 : 0;
      if (s > .35 && !m.laeuft) { m.w = max(m.w, 150); m.fett = 1; }                     // Im Regal springt er immer an
      m.rechne(L.subarray(i, i + B), R.subarray(i, i + B), B);
    }
    const q = k.merke(c.createBufferSource()), g = c.createGain(); q.buffer = b; g.gain.setValueAtTime(1, t + dauer - .3); g.gain.linearRampToValueAtTime(0, t + dauer - .02);
    q.connect(g); g.connect(k.aus); g.connect(k.hall('zimmer', .07)); q.start(t); kickRein(k, t); kickRaus(k, t + .47);
    return dauer;
  }

  /* ---------- Bedienung ---------- */
  const REIHE = [1, 0, 2, 3], NAMEN = ['Leerlauf', '1. Gang', '2. Gang', '3. Gang'], BLOCK = 1024, VOR = .115, PXM = 58, RUHEWINKEL = -142, HUB = 78;

  function aufbau(buehne, k) {
    const ruhig = matchMedia('(prefers-reduced-motion:reduce)');
    buehne.innerHTML = `<p class="zeile" aria-live="polite"></p><div class="bild"><svg class="land" aria-hidden="true">${land('moped-l-')}</svg><svg class="geraet" role="group" aria-label="Moped mit Lenker">
      <g class="szene"><path class="schatten" d="M60 556L90 547H690L738 556z" fill="rgba(0,0,0,.22)"/><path class="zuege" fill="none" stroke="#2b2625" stroke-width="5.500"/><path class="zuege" fill="none" stroke="#6b605a" stroke-width="1.600"/><g class="fahrzeug">${moped('moped-')}</g>
        <g class="teil hahn" tabindex="0" role="button" aria-label="Benzinhahn" aria-pressed="false"><rect class="hit" x="332" y="232" width="104" height="104" fill="transparent"/><path d="M364 312h20v14h-5v11h-10v-11h-5z" fill="#a8842f"/><path d="M364 312h13v14h-8v11h0v-11h-5z" fill="#dcb95a"/><g class="arm"><rect x="-5" y="-5.500" width="36" height="11" rx="5" fill="#8e1a14"/><rect x="-5" y="-5.500" width="35" height="7.500" rx="3.700" fill="#e2422f"/><circle r="4" fill="#f1dda0"/></g><circle class="fokus" cx="378" cy="322" r="32"/></g>
        <g class="teil choke" tabindex="0" role="button" aria-label="Choke" aria-pressed="false"><rect class="hit" x="282" y="337" width="102" height="102" fill="transparent"/><g class="arm"><rect x="0" y="-4" width="34" height="8" fill="#737d82"/><rect x="0" y="-4" width="34" height="3" fill="#dfe5e7"/><circle cx="36" r="10" fill="#1b1816"/><circle cx="35" cy="-1" r="8" fill="#4a423e"/><circle cx="32.500" cy="-4" r="2.600" fill="#a89c94"/><circle r="6" fill="#dfe5e7"/><circle r="3" fill="#5e676c"/></g><circle class="fokus" cx="326" cy="350" r="42"/></g>
        <g class="teil topf" tabindex="0" role="button" aria-label="Schalldämpfereinsatz herausziehen" aria-pressed="false"><rect class="hit" x="-14" y="447" width="112" height="104" fill="transparent"/><g class="liegt" display="none"><path d="M-62 -6H40V16H-62z" fill="#6f797e"/><path d="M-62 -6H40V-1H-62z" fill="#a9b2b6"/><g fill="#3a4043"><circle cx="-28" cy="7" r="3"/><circle cx="-12" cy="7" r="3"/><circle cx="4" cy="7" r="3"/><circle cx="20" cy="7" r="3"/></g><path d="M-92 -2h32v14h-32z" fill="#98a2a7"/><path d="M-92 -2h32v4h-32z" fill="#e6ebec"/><path d="M-92 -2h6v14h-6z" fill="#3a4043"/><path d="M-68 -14h12v38h-12z" fill="#c3cacd"/><path d="M-68 -14h12v7h-12z" fill="#f7f9f9"/><path d="M-68 12h12v12h-12z" fill="#7f8a8f"/></g><rect class="fokus" x="2" y="472" width="94" height="58" rx="10"/></g>
        <g class="teil kick" tabindex="0" role="button" aria-label="Kickstarter treten"><g class="dreh"><rect class="hit" x="34" y="-51" width="106" height="102" fill="transparent"/>${HEBEL}<rect class="fokus" x="70" y="-28" width="36" height="56" rx="8"/></g></g>
        <g class="qualm">${'<circle r="0" fill="#e6f1f8" opacity="0"/>'.repeat(22)}</g>
        <circle class="wink" r="21" fill="none" stroke="#fff" stroke-width="5"/></g>
      <g class="lenker">${lenker('moped-')}<circle class="wink" r="21" fill="none" stroke="#fff" stroke-width="5"/></g></svg></div>`;
    const $ = s => buehne.querySelector(s), $$ = s => [...buehne.querySelectorAll(s)], bild = $('.bild'), geraet = $('.geraet'), zeile = $('.zeile');
    const T = Object.fromEntries(['hahn', 'choke', 'topf', 'kick', 'kupplung', 'bremse', 'gang', 'gas', 'aus'].map(n => [n, $('.' + n)]));
    const dinge = $$('.ding').map((el, i) => ({ el, x: ORTE[i][0], art: ORTE[i][2], an: true })), fern = $('.fern'), striche = $('.striche'), fahrzeug = $('.fahrzeug'), wackel = $('.fahrzeug .wackel'), stand = $('.stand'), raeder = [['.hinten', H], ['.vorn', V]].map(([s, p]) => [$(s + ' .dreh'), p]);
    const speichen = $$('.speichen'), wisch = $$('.wisch'), nadel = $('.nadel'), licht = $('.licht'), schlauch = $('.schlauch'), rillen = $$('.rillen').map(r => [...r.children]), zahlen = [...$('.zahlen').children], marke = $('.marke'), kickArm = $('.kick .dreh'), einsatz = $('.einsatz'), liegt = $('.liegt');
    const qualm = [...$('.qualm').children].map(el => ({ el, t: 9 })), oma = $('.oma'), faust = $('.faust'), fluegel = $$('.fluegel'), blase = $('.blase'), mann = $('.mann'), arm = $('.mann .arm'), winke = $$('.wink');
    const setz = (el, n, w) => { if (el['_' + n] !== w) { el['_' + n] = w; el.setAttribute(n, w); } };

    let schmal = null, massstab = 1;
    const mass = () => {
      const s = buehne.clientWidth <= 480; massstab = (buehne.clientWidth || 740) / 740; if (s === schmal) return; schmal = s;
      $$('.bild>svg').forEach(v => v.setAttribute('viewBox', `0 0 740 ${s ? 772 : 560}`)); $$('.szene').forEach(g => g.setAttribute('transform', `translate(14 ${s ? 212 : 0})`)); $('.lenker').setAttribute('transform', s ? 'translate(3 4) scale(1.36)' : 'translate(200 2)');
      $$('.zuege').forEach(z => z.setAttribute('d', s ? 'M296 -70C300 40 420 120 494 214M560 -70C580 60 540 120 508 206' : 'M360 108C366 170 440 176 496 216M572 108C566 166 530 176 510 210'));
    };

    /* h: wie die Hebel stehen. m: der Motor, erst da, wenn der Ton geweckt ist. */
    const h = { hahn: 0, choke: 0, offen: 0, gas: 0, kup: 0, bremse: 0, tritt: 0, kurz: 0 };
    let m = null, laeuft = false, rahmen = 0, naechst = 0, bus = null, schalt = null, wunsch = 0, kick0 = -1, getreten = false, spur = [], jetzt = null, wolken = [], letzteWolke = 0, vorher = false, tritte = 0;
    const s0 = () => ({ t: 0, rpm: 0, v: 0, weg: 0, pedal: 0, phi: 0, mix: 0, temp: m ? m.temp : 0, an: false, gang: wunsch });
    let ereignis = ['', 0], griff = 1, heimAerger = 0, omaAuf = 0, omaZiel = 0, omaBis = 0, omaMal = 0, armHoch = 0, gepfiffen = 0, halt = 0, ablage = 0, zieh = null, gerufen = false, uhr = 0;
    const melde = (text, s = 4) => { ereignis = [text, uhr + s]; };

    /* ---------- Motor: Blöcke im Voraus rechnen und lückenlos aneinanderhängen ---------- */
    function stelle(t, d) {
      if (kick0 >= 0) { const s = t - kick0; h.tritt = s < 0 ? 0 : s < .19 ? s / .18 : s < .29 ? 1 : 0; if (s >= .29) kick0 = -1; }
      if (h.tritt > .02 && !getreten) { getreten = true; tritte++; kickRein(k, t); }
      if (getreten && h.tritt < .02 && m.pedal < .02) { getreten = false; kickRaus(k, t); }
      let sk = 0, lupf = 0;
      if (schalt) {
        if (schalt.hand || m.gang !== wunsch) schalt.kup = min(1, schalt.kup + d / .09); else { schalt.kup -= d / (m.v < 1.6 ? .7 : .26); if (schalt.kup <= 0) schalt = null; }
        if (schalt) { sk = schalt.kup; lupf = (m.v < 1.6 ? .3 : .9) * (schalt.hand ? sk : sk * sk); if (m.gang !== wunsch && sk > .8 && t - (schalt.letzt || 0) > .075) { const i = REIHE.indexOf(m.gang); m.gang = REIHE[i + Math.sign(REIHE.indexOf(wunsch) - i)]; schalt.letzt = t; gangKlang(k, t, m.v > .5 || m.w > 50 ? 1 : .6); } }
      }
      m.kup = max(h.kup, sk); m.gas = h.gas * (1 - lupf); m.hahn = h.hahn; m.choke = h.choke; m.bremse = h.bremse; m.offen = h.offen; m.tritt = h.tritt; m.kurz = h.kurz;
      if (h.kurz && m.w < 1) h.kurz = 0;
    }
    function pumpe() {
      const c = k.ctx, sr = c.sampleRate, da = c.currentTime; m ||= motor(sr);
      if (!bus || bus.alt !== k.aus) { const ziel = c.createGain(); ziel.gain.value = .66; ziel.connect(k.aus); ziel.connect(k.hall('zimmer', .07)); bus = { alt: k.aus, ziel }; naechst = 0; }
      let ein = false; if (naechst < da + .004) { rahmen = Math.ceil((da + .03) * sr); naechst = rahmen / sr; ein = true; }
      while (naechst < da + VOR) {
        stelle(naechst, BLOCK / sr); const b = c.createBuffer(2, BLOCK, sr), L = b.getChannelData(0), R = b.getChannelData(1), z0 = m.zeit; m.rechne(L, R, BLOCK);
        if (ein) { for (let i = 0; i < 256; i++) { L[i] *= i / 256; R[i] *= i / 256; } ein = false; }
        const q = k.merke(c.createBufferSource()); q.buffer = b; q.connect(bus.ziel); q.start(naechst);
        for (const [z, p, mix] of m.puffs) wolken.push([naechst + z - z0, p, mix]); m.puffs.length = 0;
        rahmen += BLOCK; naechst = rahmen / sr;
        spur.push({ t: naechst, rpm: m.w * UPM, v: m.v, weg: m.weg, pedal: m.pedal, phi: m.phi, mix: m.mix || 0, temp: m.temp, kammer: m.kammer, an: m.laeuft, gang: m.gang, kurz: h.kurz });
      }
      if (spur.length > 60) spur.splice(0, spur.length - 60);
    }
    function an() {
      if (laeuft) return; laeuft = true; let still = 0;
      k.bild((s, d) => {
        d = min(d, .1); pumpe(); zeichne(d);
        const wach = m.w || m.v || h.tritt > 0 || m.pedal > .002 || kick0 >= 0 || schalt || jetzt.rpm > 1 || qualm.some(q => q.t < 1) || omaAuf > 0 || armHoch > 0 && armHoch < 1 || uhr < ereignis[1];
        still = wach ? 0 : still + d; if (still > .4) { laeuft = false; return false; }
      });
    }

    /* ---------- Bild ---------- */
    function zeichne(d) {
      uhr += d; const t = laeuft ? k.hoerzeit : 0; let i = spur.length - 1; while (i > 0 && spur[i].t > t) i--; const a = spur[i], b = spur[i + 1];
      if (a) { const f = b ? klemme((t - a.t) / (b.t - a.t), 0, 1) : 0, mi = n => b ? a[n] + (b[n] - a[n]) * f : a[n]; jetzt = { ...a, rpm: mi('rpm'), v: mi('v'), weg: mi('weg'), pedal: mi('pedal') }; } else jetzt ||= s0();
      const z = jetzt, kmh = z.v * 3.6, x0 = z.weg * PXM * (ruhig.matches ? .4 : 1);
      if (vorher && !z.an) grundDesEndes(z); vorher = z.an;

      const dreh = z.weg / RAD * 180 / PI % 360, blur = klemme((z.v - 1.6) / 3.5, 0, 1);
      for (const [el, [x, y]] of raeder) setz(el, 'transform', `rotate(${f1(dreh)} ${x} ${y})`);
      const op = f1(1 - .85 * blur); speichen.forEach(e => setz(e, 'opacity', op)); wisch.forEach(e => setz(e, 'opacity', f1(blur * .34 * 10) / 10));
      setz(stand, 'transform', z.v > .15 ? 'rotate(58 322 498)' : '');
      const zitter = ruhig.matches || !z.an ? 0 : 1.9 * exp(-z.rpm / 2600) + .35, ph = random() * .8 + uhr * z.rpm / 60 * TAU;
      setz(wackel, 'transform', zitter ? `translate(${f1(cos(ph) * zitter * .5)} ${f1(sin(ph) * zitter)})` : '');

      for (const e of dinge) { let x = (e.x - x0) % RUNDE; if (x < -540) x += RUNDE; if (e.art === 'polizei' && halt) x = e.halt; const da = x < 800; if (da) setz(e.el, 'transform', `translate(${f1(x)} 544)`); if (da !== e.an) { e.an = da; e.el.setAttribute('display', da ? 'inline' : 'none'); } e.jetzt = x; }
      setz(fern, 'transform', `translate(${f1(-(x0 * .22) % FERN)} 0)`); setz(striche, 'transform', `translate(${f1(-(x0 * 1.7) % 240)} 0)`);
      if (h.offen) { const x = 120 - (z.weg - ablage) * PXM * 1.7; setz(liegt, 'display', x > -400 ? 'inline' : 'none'); setz(liegt, 'transform', `translate(${f1(x)} 532)`); }

      setz(nadel, 'transform', `rotate(${f1(150 + min(82, kmh + (z.v > .5 && !ruhig.matches ? sin(uhr * 23) * .7 : 0)) * 3)} 270 74)`);
      setz(licht, 'fill', z.rpm < 500 ? '#e8dfc4' : z.rpm < 2200 ? '#f6e6a6' : '#fff3b0'); setz(schlauch, 'stroke', h.hahn ? '#d08a3c' : '#e9d9a8');
      setz(kickArm, 'transform', `translate(338 470) rotate(${f1(RUHEWINKEL - HUB * klemme(zieh === 'kick' ? h.tritt : z.pedal, 0, 1))})`);
      lenkerBild(d); wolkenBild(d, t, z); leute(d, z, kmh, x0); rat(z, kmh);
    }
    function lenkerBild(d) {
      const ziel = REIHE.indexOf(wunsch) + (zieh === 'gang' ? drehung : 0); griff += (ziel - griff) * min(1, d * 22 + .02); if (abs(ziel - griff) < .003) griff = ziel;
      [griff * .8, h.gas * 1.5].forEach((w, n) => rillen[n].forEach((r, i) => { const a = ((i / RILLEN * PI + w) % PI + PI) % PI - PI / 2, y = 105 + 20 * sin(a), hh = max(.6, 4.6 * cos(a)); setz(r, 'y', f1(y - hh / 2)); setz(r, 'height', f1(hh)); }));
      zahlen.forEach((e, i) => { const a = (griff - i) * .78; setz(e, 'transform', `translate(0 ${f1(105 + 31 * sin(klemme(a, -1.5, 1.5)))}) scale(1 ${f1(max(.05, cos(a)) * 10) / 10})`); setz(e, 'opacity', abs(a) > 1.3 ? 0 : f1(1 - .75 * min(1, abs(a)))); });
      setz(marke, 'transform', `translate(0 ${f1(-4 + 34 * h.gas)})`);
      const kup = max(h.kup, schalt ? schalt.kup : 0); setz(T.kupplung.querySelector('.bewegt'), 'transform', `translate(0 ${f1((griff - 1) * 2.5)}) rotate(${f1(-13 * kup)} 172 60)`); setz(T.bremse.querySelector('.bewegt'), 'transform', `rotate(${f1(13 * h.bremse)} 368 60)`);
    }
    function wolkenBild(d, t, z) {
      while (wolken.length && wolken[0][0] <= t) {
        const [z0, p, mix] = wolken.shift(); if (z0 - letzteWolke < (z.v > 3 ? .05 : .085)) continue; letzteWolke = z0;
        const q = qualm.reduce((a, b) => b.t > a.t ? b : a); Object.assign(q, { t: 0, x: 8 + random() * 4, y: 501 + random() * 4, vx: -34 - 60 * p - z.v * 34, vy: -8 - random() * 14, r: 6 + 7 * p, dick: klemme(.2 + .5 * (1 - z.temp) + max(0, mix - 1.1) * .55 + p * .12, 0, .85) });
      }
      for (const q of qualm) { if (q.t > 1) continue; q.t += d / (1.5 + .5 * q.dick); const fahr = z.v * 26; q.vx += ((-fahr + 10) - q.vx) * d * 2.2; q.vy += (-46 - q.vy) * d * 1.6; q.x += q.vx * d; q.y += q.vy * d; q.r += d * (20 + 24 * q.dick); setz(q.el, 'cx', f1(q.x)); setz(q.el, 'cy', f1(q.y)); setz(q.el, 'r', f1(q.r)); setz(q.el, 'opacity', q.t >= 1 ? 0 : f1(q.dick * (1 - q.t) * min(1, q.t * 12) * 100) / 100); }
    }
    function leute(d, z, kmh, x0) {
      const zuhause = min((x0 % RUNDE + RUNDE) % RUNDE, RUNDE - (x0 % RUNDE + RUNDE) % RUNDE) < 90 && z.v < .4;
      if (zuhause && z.rpm > (h.offen ? 2600 : 3800)) heimAerger += d * (h.offen ? 1.9 : 1); else heimAerger = max(0, heimAerger - d * .3);
      if (heimAerger > 1.9 && !omaZiel && omaAuf === 0) { omaZiel = 1; omaBis = uhr + 4.5; omaMal++; fensterKlang(k, k.jetzt + .02, true); blase.querySelector('text').textContent = omaMal > 1 ? 'Ich ruf die Polizei!' : 'Ruhe da unten!'; if (omaMal > 1) gerufen = true; }
      if (omaZiel && (uhr > omaBis || !zuhause)) { omaZiel = 0; heimAerger = 0; fensterKlang(k, k.jetzt + .25, false); }
      const alt = omaAuf; omaAuf = klemme(omaAuf + (omaZiel ? d / .35 : -d / .4), 0, 1);
      if (alt || omaAuf) { const auf = klemme(omaAuf * 1.8, 0, 1), rauf = klemme(omaAuf * 1.8 - .8, 0, 1); setz(fluegel[0], 'transform', `scale(${f1((1 - .8 * auf) * 100) / 100} 1)`); setz(fluegel[1], 'transform', `translate(${f1(92 * .8 * auf)} 0) scale(${f1((1 - .8 * auf) * 100) / 100} 1)`); setz(oma, 'transform', `translate(0 ${f1(150 - 148 * rauf)})`); setz(faust, 'transform', ruhig.matches ? '' : `translate(0 ${f1(-10 * abs(sin(uhr * 9)))})`); setz(blase, 'opacity', rauf > .9 ? 1 : 0); }

      const p = dinge.find(e => e.art === 'polizei'), sieht = p.jetzt < 720 && p.jetzt > -60, schuld = h.offen || kmh > 46 || gerufen;
      if (!halt && sieht && z.v > 1 && schuld && !gepfiffen) { gepfiffen = uhr; pfiff(k, k.jetzt + .02); melde(h.offen ? 'Der Schutzmann pfeift: Halt an! Er hört den offenen Auspuff.' : gerufen ? 'Der Schutzmann pfeift: Halt an! Die Nachbarin hat angerufen.' : 'Der Schutzmann pfeift: Halt an! Du bist zu schnell.', 6); }
      if (gepfiffen && !halt && z.v < .1 && uhr - gepfiffen < 14) { halt = 1; p.halt = min(p.jetzt, -120) < -400 ? -130 : p.jetzt > 0 && p.jetzt < 740 ? p.jetzt : -130; gerufen = false; if (!h.offen) melde('Er hebt den Finger und lässt dich weiterfahren.', 5); }
      if (gepfiffen && !halt && uhr - gepfiffen > 14) gepfiffen = 0;
      if (halt === 1) { p.halt += (96 - p.halt) * min(1, d * 3); if (h.offen) melde('„So nicht. Der Schalldämpfer kommt wieder rein.“', .6); else if (z.v > .2) halt = 2; else if (halt === 1 && p.mahnt) { melde('Er nickt. Du darfst weiterfahren.', 4); } p.mahnt = h.offen; }
      if (halt && z.v > .2) halt = 2; if (halt === 2) { p.halt -= z.v * PXM * d; if (p.halt < -200) { halt = gepfiffen = 0; } }
      const hoch = sieht && schuld && z.v > .3 || halt === 1 && h.offen || gepfiffen && !halt && sieht; armHoch = klemme(armHoch + (hoch ? d / .22 : -d / .3), 0, 1); setz(arm, 'transform', `rotate(${f1(-168 * armHoch)} 30 -266)`);
    }

    /* ---------- Was als Nächstes dran ist ---------- */
    let satz = '', wechsel = 0;
    function grundDesEndes(z) {
      const text = z.kurz || h.kurz ? 'Zündung kurzgeschlossen, Motor aus.' : z.kammer < .12 ? 'Aus. Der Benzinhahn war zu, der Vergaser ist leer.' : z.mix > 1.66 ? 'Abgesoffen: zu viel Benzin. Choke zurück, Gas ganz auf, dann ein paarmal treten.' : z.gang && !kuppelt() ? 'Abgewürgt. Gib mehr Gas, bevor die Kupplung kommt.' : z.temp < .5 && !h.choke ? 'Er hustet nur. Kalt braucht er den Choke.' : 'Er hustet nur. Gleich noch einmal treten.';
      melde(text, z.kurz || h.kurz ? 2 : 3.5);
    }
    const kuppelt = () => h.kup > .6 || schalt && schalt.kup > .7;
    function rat(z, kmh) {
      let t, w = null; const kalt = z.temp < .45, fett = z.mix > 1.66, treten = zieh === 'kick' || z.pedal > .05;
      if (!z.an && z.rpm < 1100) {
        if (!h.hahn) [t, w] = ['Dreh unter dem Tank den Benzinhahn auf.', 'hahn'];
        else if (wunsch) [t, w] = ['Links ist noch ein Gang drin. Dreh auf 0, dann treten.', 'gang'];
        else if (fett) [t, w] = h.choke ? ['Abgesoffen. Leg den Choke zurück.', 'choke'] : h.gas < .6 ? ['Abgesoffen. Dreh das Gas ganz auf, dann treten.', 'gas'] : ['Jetzt ein paarmal treten, bis er wieder frei ist.', 'kick'];
        else if (kalt && !h.choke) [t, w] = ['Der Motor ist kalt. Leg am Vergaser den Choke um.', 'choke'];
        else [t, w] = [tritte ? 'Tritt den Kickstarter noch einmal, mit Schwung.' : 'Tritt den Kickstarter mit Schwung nach unten.', 'kick'];
      } else if (!z.an) t = satz;
      else if (!h.hahn && z.kammer < .75) [t, w] = ['Der Hahn ist zu. Noch reicht der Rest im Vergaser.', 'hahn'];
      else if (z.mix > 1.55 && h.choke) [t, w] = ['Zu fett: Er stottert und qualmt. Leg den Choke zurück.', 'choke'];
      else if (z.temp < .085 && !wunsch) t = 'Er meldet sich. Hör hin, ob er durchläuft.';
      else if (!wunsch && z.v < .5) [t, w] = z.rpm > 2400 ? ['Mit Gas im ersten Gang einkuppeln: links drehen und loslassen.', 'gang'] : ['Er läuft. Dreh rechts am Gas, dann links den ersten Gang ein.', 'gas'];
      else if (wunsch && wunsch < 3 && z.rpm > 5200) [t, w] = ['Er dreht aus. Links den nächsten Gang einlegen.', 'gang'];
      else if (wunsch && h.gas < .08 && z.rpm < 2100) t = 'Er kriecht im Standgas. Dreh rechts am Gas.';
      else if (wunsch > 1 && z.rpm < 1700) t = 'Er quält sich. Gib Gas oder schalte zurück.';
      else t = z.v < .5 ? 'Er läuft.' : 'Zum Anhalten: Gas zu, links auf 0, rechts bremsen.';
      if (uhr < ereignis[1]) t = ereignis[0];
      if (t !== satz && (uhr > wechsel || uhr < ereignis[1])) { satz = t; wechsel = uhr + .45; zeile.textContent = t; }
      const orte = { hahn: [0, 380, 322], choke: [0, 312, 348], kick: [0, 263, 411], gang: [1, 82, 105], gas: [1, 474, 105] }, o = w && !treten && !demo ? orte[w] : null;
      winke.forEach((e, i) => { setz(e, 'display', o && o[0] === i ? 'inline' : 'none'); if (o && o[0] === i) { setz(e, 'cx', o[1]); setz(e, 'cy', o[2]); } });
    }

    /* ---------- Hebel ---------- */
    function knopfBild() {
      T.hahn.setAttribute('aria-pressed', !!h.hahn); T.hahn.classList.toggle('an', !!h.hahn); T.choke.setAttribute('aria-pressed', !!h.choke); T.choke.classList.toggle('an', !!h.choke);
      T.topf.setAttribute('aria-pressed', !!h.offen); T.topf.setAttribute('aria-label', h.offen ? 'Schalldämpfereinsatz wieder einsetzen' : 'Schalldämpfereinsatz herausziehen'); einsatz.setAttribute('display', h.offen ? 'none' : 'inline'); einsatz.removeAttribute('transform'); setz($('.loch'), 'display', h.offen ? 'inline' : 'none'); if (!h.offen) setz(liegt, 'display', 'none');
      T.gas.setAttribute('aria-valuenow', Math.round(h.gas * 100)); T.gas.setAttribute('aria-valuetext', h.gas < .01 ? 'zu' : Math.round(h.gas * 100) + ' Prozent'); T.gang.setAttribute('aria-valuenow', wunsch); T.gang.setAttribute('aria-valuetext', NAMEN[wunsch]);
    }
    const frisch = () => { wechsel = 0; knopfBild(); an(); };
    function hahn(v = !h.hahn) { h.hahn = +v; hahnKlang(k, k.jetzt + .01); frisch(); }
    function choke(v = !h.choke) { h.choke = +v; chokeKlang(k, k.jetzt + .01); frisch(); }
    function topf(v = !h.offen) { h.offen = +v; if (v) { ablage = jetzt ? jetzt.weg : 0; einsatzRaus(k, k.jetzt + .01); melde('Der Schalldämpfer ist draußen: lauter und schneller. Erlaubt war das nie.', 5); liegt.classList.remove('faellt'); void liegt.getBoundingClientRect(); liegt.classList.add('faellt'); } else { einsatzRein(k, k.jetzt + .01); if (!halt) ereignis[1] = 0; } frisch(); }
    function kick() { if (kick0 >= 0) return; an(); kick0 = max(naechst, k.jetzt) + .005; }
    function gang(n) { n = klemme(n, 0, 3); if (n === wunsch) return; wunsch = n; schalt ||= { kup: 0, hand: false }; rasten(k, k.jetzt + .01); frisch(); }
    function gas(v) { h.gas = klemme(v, 0, 1); frisch(); }
    const halten = (n, v) => { h[n] = v; T[n].setAttribute('aria-pressed', v > .5); an(); };

    let gas0 = 0, gang0 = 1, drehung = 0, topfWeg = 0;
    /* Ziehen: an(e) beim Greifen, zug(dy, dx) in Zeichnungseinheiten, ab(bewegt) beim Loslassen */
    function greifbar(el, { an: los, zug, ab }) {
      let id = null, x, y, weit; const ende = e => { if (e.pointerId !== id) return; id = null; ab?.(weit, e); };
      el.addEventListener('pointerdown', e => { if (id !== null || e.button) return; id = e.pointerId; x = e.clientX; y = e.clientY; weit = false; try { el.setPointerCapture(id); } catch {} los?.(e); });
      el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const f = massstab * (el.closest('.lenker') && schmal ? 1.36 : 1), dx = (e.clientX - x) / f, dy = (e.clientY - y) / f; if (abs(dx) + abs(dy) > 5) weit = true; if (weit) zug?.(dy, dx); });
      for (const a of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(a, ende);
    }
    const taste = (el, fn, los) => { el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) fn(); } }); if (los) { el.addEventListener('keyup', e => { if (e.key === 'Enter' || e.key === ' ') los(); }); el.addEventListener('blur', los); } };
    T.hahn.addEventListener('click', () => hahn()); taste(T.hahn, () => hahn()); T.choke.addEventListener('click', () => choke()); taste(T.choke, () => choke());
    T.aus.addEventListener('pointerdown', () => { h.kurz = 1; T.aus.classList.add('unten'); klick(k, k.jetzt + .01, .8, 2400); an(); }); for (const a of ['pointerup', 'pointercancel', 'pointerleave']) T.aus.addEventListener(a, () => T.aus.classList.remove('unten')); taste(T.aus, () => { h.kurz = 1; klick(k, k.jetzt + .01, .8, 2400); an(); });
    greifbar(T.topf, { zug(dy, dx) { if (!h.offen) { topfWeg = dx; einsatz.setAttribute('transform', `translate(${f1(klemme(dx, -105, 0))} 0)`); } }, ab(weit, e) { const weg = topfWeg; topfWeg = 0; if (e.type === 'pointercancel') return knopfBild(); if (!weit || h.offen || weg < -40) topf(); else knopfBild(); } }); taste(T.topf, () => topf());
    greifbar(T.kick, { an() { an(); }, zug(dy) { zieh = 'kick'; kick0 = -1; h.tritt = klemme(dy / 92, 0, 1); an(); }, ab(weit, e) { zieh = null; if (!weit && e.type !== 'pointercancel') kick(); else { if (jetzt && !jetzt.an && jetzt.rpm < 250 && h.tritt > .5) melde('Das war zu langsam. Tritt mit mehr Schwung.', 2.5); h.tritt = 0; } } }); taste(T.kick, kick);
        greifbar(T.gas, { an() { gas0 = h.gas; }, zug(dy) { gas(gas0 + dy / 105); } });
    greifbar(T.gang, { an() { gang0 = REIHE.indexOf(wunsch); drehung = 0; schalt = { kup: schalt ? schalt.kup : 0, hand: true }; zieh = 'gang'; an(); },
      zug(dy) { const f = klemme(gang0 + dy / 34, -.3, 3.3), i = klemme(Math.round(f), 0, 3); if (REIHE[i] !== wunsch) gang(REIHE[i]); drehung = klemme(f - i, -.5, .5); },
      ab(weit, e) { zieh = null; drehung = 0; if (!weit && e.type !== 'pointercancel') gang(wunsch === 3 ? 0 : wunsch + 1); if (schalt) schalt.hand = false; an(); } });
    for (const n of ['kupplung', 'bremse']) { const f = n === 'kupplung' ? 'kup' : 'bremse', setze = v => { if (v === 1 && h[f] < .1) k.stoss({ dauer: .02, freq: 1500, q: 1.5, pegel: .08 }); h[f] = v; T[n].setAttribute('aria-pressed', v > .5); an(); }; greifbar(T[n], { an() { setze(1); }, zug(dy) { setze(klemme(1 + dy / 38, 0, 1)); }, ab() { setze(0); } }); taste(T[n], () => setze(1), () => { if (h[f]) setze(0); }); }
    T.gas.addEventListener('keydown', e => { const s = { ArrowUp: .06, ArrowRight: .06, ArrowDown: -.06, ArrowLeft: -.06, PageUp: .25, PageDown: -.25, Home: -1, End: 1 }[e.key]; if (s) { e.preventDefault(); gas(h.gas + s); } });
    T.gang.addEventListener('keydown', e => { const s = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, Home: -3, End: 3 }[e.key]; if (s && !e.repeat) { e.preventDefault(); gang(wunsch + s); } else if (s) e.preventDefault(); });

    /* ---------- Vorführung und Ruhe ---------- */
    let demo = false;
    const gleiten = (von, bis, s) => k.bild(t => { gas(von + (bis - von) * min(1, t / s)); return t < s; });
    function schalten(n) { gang(n); if (schalt) { schalt.hand = true; k.nach(.2, () => { if (schalt) schalt.hand = false; }); } }
    async function vorfuehren() {
      m = null; Object.assign(h, { hahn: 0, choke: 0, offen: 0, gas: 0 }); ruhe(); demo = true; knopfBild();
      melde('Zuerst der Benzinhahn.', 1); await k.warte(.3); hahn(1); await k.warte(.55); melde('Kalt braucht er den Choke, also mehr Benzin.', 2); choke(1); await k.warte(.6); kick(); await k.warte(1.1);
      for (let i = 0; i < 5; i++) { if (m.laeuft && m.w > 90) break; melde('Er hustet nur. Noch einmal treten.', 1.5); kick(); await k.warte(.8); }
      melde('Er läuft. Im Stand zündet oft nur jede zweite Umdrehung.', 2.4); await k.warte(.3); gleiten(0, .4, .15); await k.warte(.4); gleiten(.4, 0, .12); await k.warte(.7); if (!m.laeuft) { kick(); await k.warte(.8); }
      gleiten(0, .5, .25); await k.warte(.2); melde('Erster Gang: Kupplung ziehen, drehen, kommen lassen.', 2); schalten(1); await k.warte(.75); gleiten(.5, .9, .4); await k.warte(.95);
      melde('Zweiter Gang, die Drehzahl fällt und steigt wieder.', 1.6); schalten(2); await k.warte(1.35); melde('Dritter Gang. Jetzt ist er warm: Choke zurück.', 1.8); schalten(3); await k.warte(.7); choke(0); await k.warte(.75);
      melde('Gas weg, Leerlauf, bremsen.', 2.4); gleiten(.9, 0, .2); await k.warte(.2); schalten(0); await k.warte(.1); halten('bremse', 1); while (m.v > .05) await k.warte(.1); halten('bremse', 0); await k.warte(.35);
      h.kurz = 1; klick(k, k.jetzt + .01, .8, 2400); await k.warte(.45); hahn(0); await k.warte(.25); demo = false;
    }
    function ruhe({ eingriff = false } = {}) {
      const weiter = eingriff && m && (m.w > 0 || m.v > 0); laeuft = false; bus = null; naechst = 0; kick0 = -1; demo = false; h.tritt = 0; h.bremse = 0; h.kup = 0; h.kurz = 0; wolken.length = 0; ereignis[1] = 0;
      if (eingriff) { if (schalt) { schalt.hand = false; } if (weiter) setTimeout(() => { if (m && !laeuft && (m.w > 0 || m.v > 0)) an(); }); spur = spur.slice(-1); return knopfBild(); }
      if (m) { Object.assign(m, { w: 0, v: 0, weg: 0, gang: 0, pedal: 0, tritt: 0, phi: 0, laeuft: false }); m.puffs.length = 0; }
      h.gas = 0; wunsch = 0; schalt = null; griff = 1; spur = []; jetzt = null; zieh = null; getreten = false; vorher = false; ablage = 0; heimAerger = 0; omaZiel = 0; omaAuf = .001; armHoch = 0; halt = 0; gepfiffen = 0; tritte = 0; satz = ''; wechsel = 0;
      for (const q of qualm) { q.t = 9; setz(q.el, 'opacity', 0); } T.aus.classList.remove('unten'); T.kupplung.setAttribute('aria-pressed', false); T.bremse.setAttribute('aria-pressed', false); knopfBild(); zeichne(0); zeichne(.02);
    }
    new ResizeObserver(mass).observe(buehne); mass(); ruhe();
    return { vorfuehren, ruhe };
  }

  Museum.exponat({
    id: 'moped', name: 'Zweitakt-Moped', zeit: 'So getauft 1953, Anfang der 1980er vom Mokick abgelöst',
    bedienung: 'Benzinhahn auf, Choke umlegen, Kickstarter treten: Läuft er, drehst du rechts Gas und links die Gänge ein. Hinten am Auspuff lässt sich etwas herausziehen, aber dann hören dich alle.',
    schild: {
      was: 'Zwei Räder, 50 Kubikzentimeter Hubraum und für viele mit 15 oder 16 das erste Stück Freiheit, zum Eiscafé oder in die Disco. Im Westen durfte das Mofa ab 1965 nur 25 fahren, Moped und Mokick 40 und ab 1986 dann 50, in der DDR waren 60 erlaubt. Unseres ist ein Mokick: Es hat einen Kickstarter statt der Pedale, die dem Moped seinen Namen gaben.',
      ende: 'Das Moped mit Pedalen wich Anfang der 1980er Jahre dem Mokick, in den 1990ern kamen die Roller. Dem Zweitakter selbst setzten die Abgasregeln zu, denn ein Teil seines Benzins entweicht unverbrannt durch den Auspuff. Seit 2018 muss jedes neue Kleinkraftrad in der EU mindestens Euro 4 schaffen, und das gelingt nur noch wenigen Zweitaktern, etwa mit besonderen Vergasern.',
      klang: 'Ein Zweitakter zündet bei jeder Umdrehung der Kurbelwelle, bei 6000 in der Minute also hundertmal pro Sekunde. Im Leerlauf bleibt so viel Abgas im Zylinder, dass oft erst die zweite Ladung zündet, dafür mit fast doppeltem Druck: Dieses Stolpern ist das Rängdängdäng. Jeder Stoß läuft durch Krümmer und Topf, und fehlt dort der Schalldämpfer, kommt er fast ungebremst heraus.'
    },
    quellen: [
      { titel: 'Wikipedia: Moped, über den Namen von 1953, die Pedale und die Verdrängung durch das Mokick', url: 'https://de.wikipedia.org/wiki/Moped' },
      { titel: 'Wikipedia: Kleinkraftrad, über Klassen, Höchstgeschwindigkeiten in West und Ost, Roller und Euro 4', url: 'https://de.wikipedia.org/wiki/Kleinkraftrad' },
      { titel: 'Wikipedia: Mofa, über die 25-km/h-Klasse von 1965 und das Frisieren', url: 'https://de.wikipedia.org/wiki/Mofa' },
      { titel: 'Wikipedia (englisch): Four-stroking, warum ein Zweitakter im Leerlauf nur jedes zweite Mal zündet', url: 'https://en.wikipedia.org/wiki/Four-stroking' },
      { titel: 'Wikipedia: Zweitaktmotor, über Zündfolge, Spülverluste, Auspuffresonanz und unruhigen Leerlauf', url: 'https://de.wikipedia.org/wiki/Zweitaktmotor' },
      { titel: 'Wikipedia: Simson S 51, technische Daten eines 50-Kubik-Zweitakters (3,7 PS bei 5500 Umdrehungen)', url: 'https://de.wikipedia.org/wiki/Simson_S_51' },
      { titel: 'Motorrad: 50er im Vergleich, über Klang, Drehzahlen und das Leben mit 15 und 16', url: 'https://www.motorradonline.de/klassiker/50er-von-hercules-kreidler-ktm-puch-yamaha-und-zuendapp-im-vergleich-wir-sind-wieder-16/' },
      { titel: 'Verordnung (EU) 168/2013, Anhang IV: Termine für Euro 4 bei Kleinkrafträdern, neue Typen 2017, alle Neufahrzeuge 2018', url: 'https://gesetze.legal/eu/vo_eu_2013_168/anhang_iv' },
      { titel: 'Motorrad: Zweitakt-Vergaser für 50er mit Euro 4 und Euro 5', url: 'https://www.motorradonline.de/ratgeber/dellorto-bringt-zweitakter-vergaser-mit-euro-5-raengdaengdaeng-mit-euro-5' },
      { titel: 'Husqvarna: Kaltstart eines Zweitakters, erst mit Choke, nach dem ersten Zünden ohne', url: 'https://www.husqvarna.com/at/support/husqvarna-self-service/so-starten-sie-eine-benzin-motorsense-ka-70320/' },
      { titel: 'Hausjournal: Warum ein kleiner Benzinmotor absäuft und was dagegen hilft', url: 'https://www.hausjournal.net/motorsaege-abgesoffen' },
      { titel: 'Fachanwalt.de: Mofa frisieren, die üblichen Eingriffe und warum sie verboten sind', url: 'https://www.fachanwalt.de/magazin/verkehrsrecht/mofa-frisieren' }
    ],
    mini, probe, aufbau
  });
})();
