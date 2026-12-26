/* Klappenschrank: Handvermittlung für zehn Teilnehmer mit Ortsbatterie, drei Schnurpaaren und Kurbelinduktor. */
(() => {
  'use strict';
  const X = 'klappenschrank', zufall = (a, b) => a + Math.random() * (b - a), klemme = (x, a, b) => Math.max(a, Math.min(b, x)), misch = (a, b, u) => a + (b - a) * u, eins = l => l[Math.floor(Math.random() * l.length)];

  /* ---------- Das Dorf: zehn Anschlüsse ----------
     st: f Grundton, tr Länge des Ansatzrohrs (über 1 = kürzer), tempo Silben je Sekunde, spanne Sprechmelodie, hauch, rau, zitter */
  const LEUTE = [
    { ort: 'Bäckerei', wer: 'Frau Krause', nom: 'die Bäckerei', akk: 'die Bäckerei', wo: 'in der Bäckerei', st: { f: 208, tr: 1.14, tempo: 5.9, spanne: .2, hauch: .1, rau: .01 },
      gruss: 'Bäckerei Krause, ja bitte?', falsch: 'Huch! Ich wollte doch %.', trost: 'Macht nichts. Brötchen hätte ich trotzdem.', abgang: 'Dann muss der Teig eben warten.', kreuz: 'Wer redet denn da vom Nebentisch?' },
    { ort: 'Doktor', wer: 'Doktor Brand', nom: 'der Doktor', akk: 'den Doktor', wo: 'beim Doktor', st: { f: 98, tr: .98, tempo: 4.7, spanne: .13, hauch: .06, rau: .014 },
      gruss: 'Brand. Wo tut es weh?', falsch: 'Moment. Ich hatte % verlangt.', trost: 'Falsch verbunden? Wie lange haben Sie das schon?', abgang: 'Nun gut. Trinken Sie viel, und gute Besserung.', kreuz: 'Seit wann höre ich denn Stimmen?' },
    { ort: 'Bahnhof', wer: 'Vorsteher Knoll', nom: 'der Bahnhof', akk: 'den Bahnhof', wo: 'am Bahnhof', st: { f: 132, tr: 1.01, tempo: 6.4, spanne: .07, hauch: .04, rau: .012 },
      gruss: 'Bahnhof, Knoll!', falsch: 'Falsches Gleis! Ich wollte %!', trost: 'Dann steigen Sie hier bitte wieder aus!', abgang: 'Irrfahrt beendet. Ich fahre neu ab.', kreuz: 'Achtung! Zwei Züge auf einem Gleis!' },
    { ort: 'Gasthof', wer: 'Rosa', nom: 'der Gasthof', akk: 'den Gasthof', wo: 'im Gasthof', st: { f: 172, tr: 1.09, tempo: 5.6, spanne: .24, hauch: .08, rau: .035 },
      gruss: 'Gasthof, hier ist Rosa!', falsch: 'Nanu, ich wollte %!', trost: 'Ach was, bleiben Sie dran. Heute gibt es Eintopf.', abgang: 'Na, war trotzdem nett mit Ihnen!', kreuz: 'Sind jetzt alle dran? Dann geht die Runde auf mich!' },
    { ort: 'Schmiede', wer: 'Anton', nom: 'die Schmiede', akk: 'die Schmiede', wo: 'in der Schmiede', st: { f: 80, tr: .92, tempo: 3.7, spanne: .08, hauch: .07, rau: .02 },
      gruss: 'Schmiede.', falsch: 'Oh. Eigentlich %.', trost: 'Hm. Pferd oder Zaun?', abgang: 'Tut mir leid. Wiederhören.', kreuz: 'Das sind aber viele.' },
    { ort: 'Pfarrhaus', wer: 'Pfarrer Albers', nom: 'das Pfarrhaus', akk: 'das Pfarrhaus', wo: 'im Pfarrhaus', st: { f: 114, tr: .97, tempo: 4, spanne: .3, hauch: .07, rau: .008 },
      gruss: 'Pfarrhaus, Albers am Apparat.', falsch: 'Verzeihung, ich suchte %.', trost: 'Es gibt keine Zufälle. Kommen Sie am Sonntag.', abgang: 'Dann war das wohl eine Prüfung.', kreuz: 'Liebe Gemeinde, bitte einer nach dem anderen.' },
    { ort: 'Schule', wer: 'Lehrerin Linde', nom: 'die Schule', akk: 'die Schule', wo: 'in der Schule', st: { f: 224, tr: 1.18, tempo: 5, spanne: .17, hauch: .08, rau: .006 },
      gruss: 'Schule, Linde.', falsch: 'Da stimmt etwas nicht. Ich wollte %.', trost: 'Dann üben wir das: erst denken, dann kurbeln.', abgang: 'Setzen. Ich meine: auf Wiederhören.', kreuz: 'Ruhe dahinten! Wer spricht, meldet sich.' },
    { ort: 'Gärtnerei', wer: 'Herr Winter', nom: 'die Gärtnerei', akk: 'die Gärtnerei', wo: 'in der Gärtnerei', st: { f: 158, tr: 1.03, tempo: 4.2, spanne: .15, hauch: .16, rau: .03, zitter: .035 },
      gruss: 'Gärtnerei Winter, wer spricht?', falsch: 'Ach herrje, ich wollte %.', trost: 'Wie schade. Die Dahlien hätten sich gefreut.', abgang: 'Nichts für ungut. Und das Gießen nicht vergessen.', kreuz: 'So voll war mein Telefon noch nie.' },
    { ort: 'Mühle', wer: 'Müller Grob', nom: 'die Mühle', akk: 'die Mühle', wo: 'in der Mühle', st: { f: 108, tr: .95, tempo: 5.1, spanne: .18, hauch: .05, rau: .045 },
      gruss: 'Mühle! Lauter bitte, es klappert!', falsch: 'Was? Ich wollte %!', trost: 'Was? Zwei Säcke? Schreib ich auf!', abgang: 'Was? Wer? Ach, egal!', kreuz: 'Was? Wer sind die alle?' },
    { ort: 'Villa', wer: 'Frau von Stetten', nom: 'die Villa', akk: 'die Villa', wo: 'in der Villa', st: { f: 246, tr: 1.2, tempo: 4.6, spanne: .34, hauch: .12, rau: .008 },
      gruss: 'Hier bei von Stetten.', falsch: 'Ich hatte ausdrücklich % verlangt.', trost: 'Bei uns ist man nie falsch. Höchstens unangemeldet.', abgang: 'Unerhört. Im wörtlichen Sinn.', kreuz: 'Wer sind diese Leute in meiner Leitung?' }
  ];
  const AMT = -1, [BAECKER, DOKTOR, BAHNHOF, GASTHOF, SCHMIED, PFARRER, SCHULE, GAERTNER, MUEHLE, VILLA] = LEUTE.keys(), AMTSTIMME = { f: 212, tr: 1.16, tempo: 5.6, spanne: .14, hauch: .08, rau: .006 };

  /* Gespräche: [wer, Text], wer = 'a' (Anrufer) oder 'b' (Gerufener). F merkt sich, was im Dorf schon passiert ist. */
  const HUND = [['b', 'Bahnhof, Knoll!'], ['a', 'Haben Sie zufällig einen Dackel?'], ['b', 'Auf Gleis eins! Er lässt den Zug nicht abfahren!'], ['a', 'Dann wartet der Zug eben, bis Baron so weit ist.']];
  const MEHL = [['b', 'Grob! Wo bleibt mein Mehl?'], ['a', 'In meiner Lunge.'], ['b', 'Ohne Mehl kein Bienenstich!'], ['a', 'Für wen denn?'], ['b', 'Darf ich nicht sagen. Für den Doktor.']];
  const ANRUFE = [
    { id: 'hund', von: VILLA, nach: GASTHOF, wenn: F => !F.hund, wunsch: 'Den Gasthof, Fräulein, und zwar geschwind!',
      reden: () => [['b', 'Gasthof, hier ist Rosa!'], ['a', 'Mein Dackel ist fort. Ist Baron bei Ihnen in der Küche?'], ['b', 'War er. Er ging mit drei Würsten Richtung Bahnhof!'], ['a', 'Das ist kein Diebstahl. Das ist Appetit.']], dann: F => { F.wurst = 1; } },
    { id: 'kuchen', von: DOKTOR, nach: BAECKER, wunsch: 'Die Bäckerei, bitte.',
      reden: () => [['b', 'Bäckerei Krause, ja bitte?'], ['a', 'Ein Blech Bienenstich. Aber ohne Aufsehen.'], ['b', 'Herr Doktor! Mir haben Sie Kuchen verboten!'], ['a', 'Ihnen, ja.']], dann: F => { F.kuchen = 1; } },
    { id: 'gleis', von: BAHNHOF, nach: VILLA, wenn: F => F.wurst && !F.hund, wunsch: 'Amt! Die Villa! Betriebsstörung!',
      reden: () => [['b', 'Hier bei von Stetten.'], ['a', 'Ihr Dackel sitzt auf Gleis eins! Der Mittagszug steht!'], ['b', 'Baron fährt nur erster Klasse.'], ['a', 'Dann holen Sie ihn bitte erster Klasse ab!']], dann: F => { F.hund = 1; } },
    { id: 'rosen', von: SCHMIED, nach: GAERTNER, wunsch: 'Äh. Die Gärtnerei. Wenn es geht.',
      reden: () => [['b', 'Gärtnerei Winter, wer spricht?'], ['a', 'Anton. Ich brauche Blumen. Rote.'], ['b', 'Für wen denn?'], ['a', 'Für … den Amboss.'], ['b', 'Dann nehmen wir Rosen. Ambosse mögen Rosen.']], dann: F => { F.rosen = 1; } },
    { id: 'husten', von: MUEHLE, nach: DOKTOR, wunsch: 'Den Doktor! Ich staube!',
      reden: F => [['b', 'Brand. Wo tut es weh?'], ['a', 'Ich huste, Herr Doktor!'], ['b', 'Und was husten Sie?'], ['a', 'Weizen!'], ['b', F.kuchen ? 'Dann essen Sie Kuchen. Nein! Suppe. Ich meinte Suppe.' : 'Dann machen Sie einmal das Fenster auf.']] },
    { id: 'chor', von: PFARRER, nach: SCHULE, wenn: F => !F.probe, wunsch: 'Die Schule, bitte. Es geht um den Chor.',
      reden: () => [['b', 'Schule, Linde.'], ['a', 'Mir fehlt ein Bass. Am Sonntag singt sonst nur die Orgel.'], ['b', 'Der Schmied singt beim Hämmern. Man hört ihn bis in die Klasse.'], ['a', 'Und das sagen Sie so leise?']], dann: F => { F.bass = 1; } },
    { id: 'mehl', von: BAECKER, nach: MUEHLE, wenn: F => F.kuchen && !F.mehl, wunsch: 'Die Mühle! Sonst gibt es morgen keine Brötchen!',
      reden: () => [['b', 'Mühle! Lauter bitte, es klappert!'], ...MEHL.map(([w, s]) => [w === 'a' ? 'b' : 'a', s])], dann: F => { F.mehl = 1; } },
    { id: 'plappern', von: GAERTNER, nach: SCHULE, wenn: F => F.rosen, wunsch: 'Die Schule. Ich darf ja eigentlich nichts sagen.',
      reden: () => [['b', 'Schule, Linde.'], ['a', 'Ich soll Ihnen nicht verraten, dass Rosen kommen.'], ['b', 'Von wem denn?'], ['a', 'Vom Amboss.'], ['b', 'Dann weiß ich Bescheid.']], dann: F => { F.verraten = 1; } },
    { id: 'probe', von: PFARRER, nach: SCHMIED, wenn: F => F.bass && !F.probe, wunsch: 'Die Schmiede, bitte. In einer höheren Sache.',
      reden: () => [['b', 'Schmiede.'], ['a', 'Anton, du singst am Sonntag Bass.'], ['b', 'Ich kann keine Noten.'], ['a', 'Lehrerin Linde übt mit dir.'], ['b', 'Wann? Jetzt?']], dann: F => { F.probe = 1; } },
    { id: 'faesser', von: GASTHOF, nach: BAHNHOF, wunsch: 'Den Bahnhof! Mein Bier steht bei denen!',
      reden: F => [['b', 'Bahnhof, Knoll!'], ['a', 'Wo bleiben meine sechs Fässer?'], ...(F.hund ? [['b', 'Fünf! Eines hat der Dackel umgeworfen!'], ['a', 'Trinkt der jetzt auch?'], ['b', 'Er schläft. Auf Gleis zwei.']] : [['b', 'Auf Gleis eins! Ein Dackel sitzt davor!'], ['a', 'Dann geben Sie ihm keine Wurst. Das kenne ich.']])] },
    { id: 'sieben', von: SCHULE, nach: SCHMIED, wenn: F => F.probe || F.mut, wunsch: 'Die Schmiede. Und bitte nicht mithören.', heimlich: 1,
      reden: F => [['b', 'Schmiede.'], ['a', 'Um sieben ist Probe. Bring die Rosen ruhig mit.'], ['b', F.rosen ? 'Welche Rosen?' : 'Woher weißt du von den Rosen?'], ['a', F.verraten ? 'Herr Winter kann nicht schweigen.' : 'Du singst beim Hämmern davon.'], ['b', 'Um sieben. Ich komme um sechs.'], ['a', 'Und das Amt lächelt. Ich höre es genau.', 'lauscher']] }
  ];
  /* Falsch verbunden und doch richtig: Diese Paare haben sich etwas zu sagen. */
  const PAARE = {
    [VILLA + '-' + BAHNHOF]: { wenn: F => !F.hund, reden: () => HUND, dann: F => { F.hund = 1; }, erledigt: ['hund', 'gleis'] },
    [MUEHLE + '-' + BAECKER]: { wenn: F => !F.mehl, reden: () => [['b', 'Bäckerei Krause, ja bitte?'], ['a', 'Was? Ich wollte den Doktor!'], ...MEHL], dann: F => { F.mehl = 1; }, erledigt: ['mehl'], nochmal: 1 },
    [SCHMIED + '-' + SCHULE]: { wenn: F => !F.mut, reden: () => [['b', 'Schule, Linde.'], ['a', '… …'], ['b', 'Anton? Ich höre dich atmen.'], ['a', 'Falsch verbunden. Leider. Nein, gar nicht leider.'], ['b', 'Dann ruf morgen wieder falsch an.']], dann: F => { F.mut = 1; }, nochmal: 1 },
    [PFARRER + '-' + SCHMIED]: { wenn: F => !F.probe, reden: () => [['b', 'Schmiede.'], ['a', 'Verzeihung, ich wollte die Schule.'], ['b', 'Die wollte ich auch schon anrufen.'], ['a', 'Aber Anton! Deine Stimme ist ja ein Bass!']], dann: F => { F.bass = F.probe = 1; }, erledigt: ['chor', 'probe'] },
    [DOKTOR + '-' + GASTHOF]: { wenn: F => !F.kuchen, reden: () => [['b', 'Gasthof, hier ist Rosa!'], ['a', 'Einen Bienenstich. Äh. Gegen Heuschnupfen.'], ['b', 'Herr Doktor, das war der Gasthof. Aber jetzt weiß ich es.']], nochmal: 1 },
    [BAHNHOF + '-' + SCHULE]: { wenn: F => !F.hund, reden: () => [['b', 'Schule, Linde.'], ['a', 'Hier Bahnhof! Vermissen Sie einen Dackel?'], ['b', 'Nein. Aber bei mir säße er wenigstens still.']], nochmal: 1 }
  };
  const einsetzen = (s, i, fall = 'akk') => s.replace('%', LEUTE[i][fall]);

  /* ---------- Klang ---------- */
  const lager = new WeakMap(), wege = new WeakMap(), SR = 16000;
  const merk = (ctx, name, fn) => { const l = lager.get(ctx) || lager.set(ctx, {}).get(ctx); return l[name] || (l[name] = fn()); };
  const puffer = (ctx, sek, sr, fn) => { const b = ctx.createBuffer(1, Math.ceil(sek * sr), sr); fn(b.getChannelData(0), sr); return b; };
  function spiele(k, b, t, pegel, ziel, { tempo = 1, schleife = false, dauer } = {}) {
    const q = k.merke(k.ctx.createBufferSource()), g = k.ctx.createGain(); q.buffer = b; q.playbackRate.value = tempo; q.loop = schleife; g.gain.value = pegel;
    q.connect(g).connect(ziel); q.start(t); if (dauer) q.stop(t + dauer); return { q, g };
  }
  /* Zwei Wege: Holzschrank im Zimmer und die Hörmuschel. Nach ruhe() ist k.aus neu, darum hängen beide am Bus. */
  function weg(k) {
    const bus = k.aus; let w = wege.get(bus); if (w) return w;
    const c = k.ctx, filter = (typ, f, q = .7, dB = 0) => { const n = c.createBiquadFilter(); n.type = typ; n.frequency.value = f; n.Q.value = q; n.gain.value = dB; return n; };
    const pegel = (g, ...ziele) => { const n = c.createGain(); n.gain.value = g; ziele.forEach(z => n.connect(z)); return n; };
    const holz = filter('lowpass', 6200, .6); holz.connect(pegel(.42, bus, k.hall('gehaeuse', .2), k.hall('zimmer', .1)));
    const ohr = c.createGain(), form = c.createWaveShaper(), kurve = new Float32Array(513); for (let i = 0; i < 513; i++) { const x = (i - 256) / 256 * 1.6; kurve[i] = Math.tanh(x * 1.25 + .12) - Math.tanh(.12); } form.curve = kurve;
    let n = ohr; for (const f of [filter('highpass', 300), filter('highpass', 300), filter('peaking', 1150, .9, 5), form, filter('lowpass', 3400), filter('lowpass', 3400), filter('highpass', 120)]) { n.connect(f); n = f; }
    n.connect(pegel(.23, bus, k.hall('gehaeuse', .12)));
    const fern = filter('lowpass', 3000, .5); fern.connect(pegel(.9, bus)); fern.connect(k.hall('zimmer', .7));
    w = { holz, ohr, fern, tore: [] }; wege.set(bus, w); return w;
  }
  /* Je Schnurpaar ein Tor: Es ist nur offen, wenn der Mithörhebel umgelegt ist. */
  const tor = (k, p, offen) => { const w = weg(k); if (!w.tore[p]) { const g = w.tore[p] = k.ctx.createGain(); g.gain.value = offen ? 1 : 0; g.connect(w.ohr); } return w.tore[p]; };

  function klappeFaellt(k, t, pegel = 1) {
    const h = weg(k).holz, l = .8 * pegel * zufall(.88, 1.08); k.stoss({ t, dauer: .005, freq: 3300, q: 1.4, pegel: .26 * l, ziel: h });
    [[.058, 1], [.058 + zufall(.042, .052), .38], [.058 + zufall(.072, .088), .16]].forEach(([d, g]) => { const a = t + d;
      k.stoss({ t: a, dauer: .006, freq: zufall(2300, 2900), q: .8, pegel: .75 * l * g, ziel: h });
      k.koerper({ t: a, pegel: .62 * l * g, moden: [[1640, .4, .075], [2790, .34, .055], [4180, .12, .03]], ziel: h });
      k.koerper({ t: a, pegel: .8 * l * g, moden: [[186, .6, .1], [338, .4, .07], [540, .2, .045]], ziel: h }); });
  }
  function klappeHoch(k, t) { const h = weg(k).holz; k.stoss({ t, dauer: .012, freq: 1500, q: .7, pegel: .12, ziel: h }); k.stoss({ t: t + .04, dauer: .005, freq: 3000, pegel: .3, ziel: h }); k.koerper({ t: t + .04, pegel: .25, moden: [[1700, .4, .04], [300, .5, .05]], ziel: h }); }
  /* Schnarrwecker: Der Anker unterbricht seinen eigenen Strom, etwa 118 Mal je Sekunde, und schlägt aufs Holz. */
  const schnarrband = ctx => merk(ctx, 'schnarre', () => puffer(ctx, 1, 24000, (d, sr) => {
    const n = d.length; for (let p = 0; p < 118; p++) { const s = Math.floor((p + zufall(-.05, .05)) / 118 * sr), g = zufall(.75, 1.1);
      for (const [f, a, ab] of [[262, .5, .006], [655, .8, .005], [1240, .7, .0035], [2150, .5, .0026], [3300, .2, .0018]]) { const ff = f * zufall(.97, 1.03); for (let i = 0; i < sr * .03; i++) d[(s + i + n) % n] += g * a * Math.exp(-i / sr / ab) * Math.sin(2 * Math.PI * ff * i / sr); }
      for (let i = 0; i < 26; i++) d[(s + i + n) % n] += zufall(-.35, .35) * g * (1 - i / 26); }
  }));
  function schnarren(k, t, dauer, pegel = 1) {
    const { q, g } = spiele(k, schnarrband(k.ctx), t, 0, weg(k).holz, { schleife: true, dauer: dauer + .08 }), l = .34 * pegel;
    q.playbackRate.setValueAtTime(.7, t); q.playbackRate.exponentialRampToValueAtTime(1, t + .06); q.playbackRate.setValueAtTime(1, t + dauer - .03); q.playbackRate.linearRampToValueAtTime(.82, t + dauer + .06);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(l, t + .03); g.gain.setValueAtTime(l, t + dauer - .02); g.gain.linearRampToValueAtTime(0, t + dauer + .06);
  }
  function stoepselRein(k, t, pegel = 1) {
    const { holz: h, ohr } = weg(k), l = pegel * zufall(.9, 1.1);
    k.stoss({ t, dauer: .03, freq: 3200, bis: 2200, q: .8, pegel: .16 * l, an: .006, ziel: h }); k.stoss({ t: t + .026, dauer: .004, freq: 4000, pegel: .42 * l, ziel: h });
    const a = t + .05 + zufall(0, .008); k.stoss({ t: a, dauer: .007, freq: 1900, q: .8, pegel: .85 * l, ziel: h });
    k.koerper({ t: a, pegel: .5 * l, moden: [[2340, .4, .07], [3680, .22, .045], [1210, .25, .05]], ziel: h }); k.koerper({ t: a, pegel: .95 * l, moden: [[232, .6, .09], [418, .4, .06], [690, .2, .04]], ziel: h });
    k.stoss({ t: t + .028, dauer: .01, freq: 1400, q: .5, pegel: .3, ziel: ohr });
  }
  function stoepselRaus(k, t) {
    const { holz: h, ohr } = weg(k); k.stoss({ t, dauer: .004, freq: 3600, pegel: .4, ziel: h }); k.stoss({ t: t + .006, dauer: .04, freq: 2300, bis: 3600, q: .7, pegel: .2, an: .008, ziel: h });
    k.koerper({ t: t + .044, pegel: .4, moden: [[2500, .4, .05], [3900, .2, .03], [520, .4, .04]], ziel: h }); k.stoss({ t: t + .004, dauer: .012, freq: 1100, q: .5, pegel: .35, ziel: ohr });
  }
  const rollen = (k, t, pegel) => { const h = weg(k).holz; k.stoss({ t, dauer: .007, freq: zufall(850, 1250), q: 1.6, art: 'rosa', pegel: .9 * pegel, ziel: h }); k.stoss({ t, dauer: .002, freq: zufall(2600, 3400), pegel: .3 * pegel, ziel: h }); };
  /* Losgelassene Schnur: Das Gewicht fällt, die Rolle rattert immer schneller, dann setzt der Stöpsel auf. */
  function schnurZurueck(k, t, dauer, wucht = 1) {
    const h = weg(k).holz, weite = 34 * dauer / .45; for (let i = 1; i < weite; i++) rollen(k, t + dauer * Math.sqrt(i / weite), (.12 + .3 * Math.sqrt(i / weite)) * wucht);
    k.stoss({ t, dauer: dauer, freq: 700, bis: 2100, q: .9, art: 'rosa', pegel: .24 * wucht, an: dauer * .7, ziel: h });
    const a = t + dauer; k.stoss({ t: a, dauer: .008, freq: 1500, q: .7, pegel: .8 * wucht, ziel: h }); k.koerper({ t: a, pegel: 1.05 * wucht, moden: [[158, .6, .12], [402, .4, .07], [745, .2, .045], [2300, .1, .04]], ziel: h });
    const b = a + zufall(.05, .075); k.koerper({ t: b, pegel: .62 * wucht, moden: [[112, .7, .17], [296, .35, .1], [610, .15, .06]], ziel: h }); k.stoss({ t: b, dauer: .006, freq: 900, pegel: .3 * wucht, ziel: h });
  }
  function hebelKlack(k, t, auf) { const h = weg(k).holz; k.stoss({ t, dauer: .005, freq: auf ? 2500 : 2100, pegel: .28, ziel: h }); k.koerper({ t: t + .018, pegel: .36, moden: [[1450, .3, .03], [520, .5, .04], [260, .5, .05]], ziel: h }); k.stoss({ t: t + .018, dauer: .005, freq: 1700, pegel: .32, ziel: h }); if (auf) k.stoss({ t: t + .02, dauer: .008, freq: 1300, q: .5, pegel: .3, ziel: weg(k).ohr }); }

  /* Die Klingel beim Gerufenen: zwei Schalen, der Klöppel schlägt je Halbwelle eine an. */
  const glocke = (ctx, i) => merk(ctx, 'glocke' + i, () => puffer(ctx, .55, 24000, (d, sr) => { const f = [1190, 1410][i];
    for (const [v, a, ab] of [[1, .55, .16], [2.41, .5, .1], [4.12, .2, .05], [.5, .12, .05]]) for (let j = 0; j < d.length; j++) d[j] += a * Math.sin(2 * Math.PI * f * v * j / sr) * Math.exp(-j / sr / ab) * Math.min(1, j / 12);
    for (let j = 0; j < 60; j++) d[j] += zufall(-.3, .3) * (1 - j / 60); }));
  /* Kurbelinduktor: Zahnrad fünf zu eins, der Anker rastet je Umlauf zweimal zwischen den Magnetpolen ein. */
  const ankerband = ctx => merk(ctx, 'anker', () => puffer(ctx, .06, 24000, (d, sr) => { for (const [f, a, ab] of [[96, .8, .016], [214, .6, .011], [470, .35, .007], [1050, .2, .004]]) for (let j = 0; j < d.length; j++) d[j] += a * Math.sin(2 * Math.PI * f * j / sr) * Math.exp(-j / sr / ab); }));
  function getriebe(k) {
    const c = k.ctx, h = weg(k).holz, g = c.createGain(), o = k.merke(c.createOscillator()), of = c.createBiquadFilter(), og = c.createGain(), r = k.rauschen('rosa'), rf = c.createBiquadFilter(), rg = c.createGain(), t = k.jetzt;
    g.gain.value = 0; o.type = 'sawtooth'; o.frequency.value = 60; of.type = 'bandpass'; of.Q.value = .8; of.frequency.value = 700; og.gain.value = .16; rf.type = 'bandpass'; rf.Q.value = .9; rf.frequency.value = 900; rg.gain.value = .8;
    o.connect(of).connect(og).connect(g); r.connect(rf).connect(rg).connect(g); g.connect(h); o.start(t); r.start(t, Math.random() * 3);
    return { stelle(v) { const a = k.jetzt, u = Math.min(1.6, v / 3.33); o.frequency.setTargetAtTime(24 + 84 * v, a, .03); of.frequency.setTargetAtTime(420 + 900 * u, a, .04); rf.frequency.setTargetAtTime(500 + 1400 * u, a, .04); g.gain.setTargetAtTime(.24 * Math.pow(u, .8), a, .035); },
      halt() { const a = k.jetzt; g.gain.setTargetAtTime(0, a, .04); o.stop(a + .3); r.stop(a + .3); } };
  }
  function ankerschlag(k, t, u) { spiele(k, ankerband(k.ctx), t, .27 * Math.min(1.1, .35 + u * .7) * zufall(.85, 1.1), weg(k).holz, { tempo: zufall(.94, 1.06) }); }

  /* ---------- Stimmen: Glottispuls durch fünf Formanten, Laute grob aus dem Text gelesen ---------- */
  const V = { a: [740, 1280, 2500], e: [400, 2050, 2650], ä: [560, 1800, 2550], i: [300, 2180, 2950], o: [420, 830, 2450], u: [320, 850, 2300], ö: [420, 1480, 2250], ü: [310, 1680, 2250], y: [310, 1680, 2250], '@': [480, 1450, 2450], R: [600, 1220, 2400], n: [270, 1350, 2400], m: [260, 980, 2250], l: [340, 1350, 2650], r: [450, 1150, 2300], w: [300, 900, 2250], j: [290, 2150, 2850] };
  /* Ein Laut: [Dauer, Stimme, Geräusch, Geräuschfrequenz, Formanten von, nach, ist Silbe] */
  function laute(wort, betont) {
    const s = wort.toLowerCase().replace(/[^a-zäöüß]/g, ''), z = []; let i = 0, silbe = 0, letzter = '@';
    const nimm = m => s.startsWith(m, i) && (i += m.length, true), vokal = (v, nach, lang) => { silbe++; const st = silbe === 1 && betont; z.push([(lang ? .135 : .085) * (st ? 1.25 : 1), st ? 1 : .82, 0, 0, V[v], V[nach || v], 1, st]); letzter = nach || v; };
    const reib = (d, a, f) => z.push([d, 0, a, f, V[letzter], V[letzter], 0]), klang = (v, d, a) => z.push([d, a, 0, 0, V[v], V[v], 0]);
    while (i < s.length) {
      const rest = s.length - i;
      if (nimm('sch')) reib(.085, .5, 2300); else if (nimm('ch')) reib(.07, .3, 'eiäöün@'.includes(letzter) ? 2900 : 1500);
      else if (nimm('ei') || nimm('ai')) vokal('a', 'i', 1); else if (nimm('au')) vokal('a', 'u', 1); else if (nimm('eu') || nimm('äu')) vokal('o', 'ü', 1); else if (nimm('ie')) vokal('i', 0, 1);
      else if (silbe && rest <= 2 && nimm('er')) vokal('R'); else if (silbe && rest <= 2 && s[i] === 'e') { i++; vokal('@'); }
      else if ('aeiouäöüy'.includes(s[i])) { const v = s[i++]; let lang = false; if (s[i] === v || s[i] === 'h') { i++; lang = true; } vokal(v, 0, lang || (s[i + 1] && 'aeiouäöü'.includes(s[i + 1]))); }
      else if (nimm('ng')) klang('n', .06, .45); else if (nimm('ck') || nimm('tt') || nimm('pp')) { z.push([.05, 0, 0, 0, V[letzter], V[letzter], 0]); reib(.016, .55, 1700); }
      else { const c = s[i++]; if (s[i] === c) i++;
        if (c === 'm') klang('m', .06, .45); else if (c === 'n') klang('n', .055, .45); else if (c === 'l') klang('l', .055, .6); else if (c === 'r') klang('r', .045, .55); else if (c === 'w' || c === 'v' && i > 1) klang('w', .05, .4); else if (c === 'j') klang('j', .05, .5);
        else if (c === 's' || c === 'ß') reib(c === 'ß' ? .09 : .075, .3, 3400); else if (c === 'f' || c === 'v') reib(.07, .22, 2600); else if (c === 'z' || c === 'x') { z.push([.035, 0, 0, 0, V[letzter], V[letzter], 0]); reib(.075, .36, 3400); } else if (c === 'h') reib(.045, .16, 1300);
        else { const weich = 'bdg'.includes(c); z.push([weich ? .035 : .05, weich ? .12 : 0, 0, 0, V.w, V[letzter], 0]); reib(weich ? .008 : .018, weich ? .3 : .5, { p: 900, b: 800, t: 3000, d: 2600 }[c] || 1700); } }
    }
    if (!silbe && z.length) z.push([.1, .5, 0, 0, V['@'], V['@'], 1]);
    return z;
  }
  /* Liefert { b: AudioBuffer, dauer, worte: [Sekunden] }. */
  function stimme(ctx, text, st) {
    const woerter = text.split(/\s+/), folge = [], worte = [], frage = /\?\s*$/.test(text), ruf = /!/.test(text); let zeit = 0;
    const dazu = l => { folge.push(l); zeit += l[0]; }, pause = d => dazu([d, 0, 0, 0, V['@'], V['@'], 0]); pause(.03);
    for (const w of woerter) {
      worte.push(zeit); if (/^…/.test(w)) { reibAtem(); continue; }
      const kurz = w.replace(/[^a-zäöüßA-ZÄÖÜ]/g, '').length <= 3, l = laute(w, !kurz), ende = /[.!?…:]$/.test(w), n = l.filter(x => x[6]).length || 1;
      const ist = l.reduce((a, x) => a + x[0], 0), soll = Math.max(n / st.tempo, ist * .55), f = klemme(soll / ist, .6, 1.7);
      l.forEach((x, j) => { x[0] *= x[6] || x[1] ? f : Math.sqrt(f); if (ende && j >= l.length - 3 && x[6]) x[0] *= 1.45; x[8] = ende; x[9] = /\?$/.test(w); dazu(x); });
      if (ende) pause(.2 / Math.sqrt(st.tempo / 5)); else if (/,$/.test(w)) pause(.11); else pause(.012);
    }
    function reibAtem() { dazu([.12, 0, 0, 0, V['@'], V['@'], 0]); dazu([.32, 0, .07, 1200, V['@'], V['@'], 0]); dazu([.12, 0, 0, 0, V['@'], V['@'], 0]); }
    pause(.05);
    const schritt = .005, T = Math.ceil(zeit / schritt), sp = [0, 1, 2, 3, 4, 5].map(() => new Float32Array(T)), hoehe = new Float32Array(T); let a = 0, j = 0;
    for (let i = 0; i < T; i++) { const z = i * schritt; while (j < folge.length - 1 && z >= a + folge[j][0]) a += folge[j++][0]; const l = folge[j], u = klemme((z - a) / l[0], 0, 1);
      sp[0][i] = l[1] * (l[6] ? .75 + .25 * Math.sin(Math.PI * Math.min(1, u * 1.3)) : 1); sp[1][i] = l[2]; sp[2][i] = l[3] || 2000; for (let f = 0; f < 3; f++) sp[3 + f][i] = misch(l[4][f], l[5][f], u) * st.tr;
      hoehe[i] = (l[7] ? st.spanne : 0) + (l[8] && l[6] ? (l[9] ? st.spanne * 1.7 * u : -st.spanne * .8) : 0); }
    const glatt = (x, r) => x.map((_, i) => { let s = 0; for (let j = i - r; j <= i + r; j++) s += x[klemme(j, 0, T - 1)]; return s / (2 * r + 1); });
    const av = glatt(sp[0], 2), af = glatt(sp[1], 1), F = [glatt(sp[3], 4), glatt(sp[4], 4), glatt(sp[5], 4)], fh = glatt(glatt(hoehe, 9), 7);
    const n = Math.ceil(zeit * SR), d = new Float32Array(n), proT = Math.round(schritt * SR), BW = [80, 110, 160, 240, 300], z1 = new Float64Array(6), z2 = new Float64Array(6), ka = new Float64Array(6), kb = new Float64Array(6), kc = new Float64Array(6);
    const stell = (m, f, bw) => { const c = -Math.exp(-2 * Math.PI * bw / SR), b = 2 * Math.exp(-Math.PI * bw / SR) * Math.cos(2 * Math.PI * Math.min(f, 7400) / SR); ka[m] = 1 - b - c; kb[m] = b; kc[m] = c; };
    let ph = 0, vor = 0, alt = 0, f0 = st.f, wackel = 0, kraft = 1;
    for (let i = 0; i < n; i++) {
      const q = Math.min(T - 1, Math.floor(i / proT));
      if (i % proT === 0) { for (let m = 0; m < 3; m++) stell(m, F[m][q], BW[m]); stell(3, 3500 * st.tr, BW[3]); stell(4, 4400 * st.tr, BW[4]); stell(5, sp[2][q], 700);
        const s = q / T; f0 = st.f * (1.08 - .2 * s + (frage ? 0 : -.03 * s)) * (ruf ? 1.07 : 1) * (1 + fh[q]) * (1 + (st.zitter || 0) * Math.sin(2 * Math.PI * 5.6 * i / SR)); }
      ph += f0 * (1 + wackel) / SR; if (ph >= 1) { ph -= 1; wackel = zufall(-1, 1) * st.rau; kraft = 1 + zufall(-1, 1) * st.rau * 4; }
      const puls = ph < .4 ? .5 * (1 - Math.cos(Math.PI * ph / .4)) : ph < .58 ? Math.cos(Math.PI / 2 * (ph - .4) / .18) : 0, r = Math.random() * 2 - 1;
      let x = ((puls - vor) * 5.5 * kraft + r * st.hauch * (.25 + puls)) * av[q]; vor = puls;
      for (let m = 0; m < 5; m++) { const y = ka[m] * x + kb[m] * z1[m] + kc[m] * z2[m]; z2[m] = z1[m]; z1[m] = y; x = y; }
      const g = ka[5] * r * af[q] + kb[5] * z1[5] + kc[5] * z2[5]; z2[5] = z1[5]; z1[5] = g;
      d[i] = (x - .62 * alt) * 1.7 + g * 1.1; alt = x;
    }
    let e = 0, m = 0; for (let i = 0; i < n; i++) if (Math.abs(d[i]) > .01) { e += d[i] * d[i]; m++; } const v = .2 / Math.sqrt(e / (m || 1) || 1);
    const b = ctx.createBuffer(1, n, SR), o = b.getChannelData(0); for (let i = 0; i < n; i++) o[i] = Math.tanh(d[i] * v * 1.1) * Math.min(1, (n - i) / 200);
    return { b, dauer: zeit, worte };
  }
  /* Was man hinter manchen Stimmen hört. */
  function umgebung(k, wer, t, dauer, ziel) {
    if (wer === SCHMIED) for (const d of [dauer + .02, dauer + .3]) { k.koerper({ t: t + d, pegel: .1, moden: [[1830, .5, .4], [2870, .35, .3], [890, .2, .1]], ziel }); k.stoss({ t: t + d, dauer: .006, freq: 2600, pegel: .1, ziel }); }
    if (wer === MUEHLE) for (let d = .05; d < dauer; d += .21) k.koerper({ t: t + d + zufall(0, .015), pegel: .16, moden: [[430, .6, .05], [980, .35, .03]], ziel });
    if (wer === GASTHOF) for (let i = 0; i < 2; i++) k.koerper({ t: t + zufall(.1, dauer), pegel: .05, moden: [[2350, .6, .25], [3150, .3, .18]], ziel });
    if (wer === BAHNHOF) k.stoss({ t: t + dauer * .5, dauer: .5, an: .15, freq: 1900, q: .5, pegel: .035, ziel });
  }

  /* ---------- Zeichnung ---------- */
  const HOLZ = ['#d0935a', '#b3713a', '#7f4b24'], TIEF = ['#7c4a28', '#5f3519', '#412210'], MESSING = ['#f6d98f', '#d9a94e', '#96702a'], CREME = ['#fff8e4', '#f1e5c6', '#c7b68e'], SCHWARZ = ['#544b48', '#2d2624', '#171211'], STAHL = ['#e4e8ea', '#b9c0c5', '#7d868c'];
  const SCHNUR = [['#e8604b', '#c93f2c', '#8c2518'], ['#5fb58e', '#2f8a63', '#1c5a40'], ['#f3dfae', '#dcc083', '#a48748']];
  const r_ = (x, y, w, h, r, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`, p_ = (d, f) => `<path d="${d}" fill="${f}"/>`, k_ = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
  /* Platte: Lichtkante oben links, Schatten unten rechts. */
  const platte = (x, y, w, h, r, [l, g, s], d = 3) => r_(x, y, w, h, r, s) + r_(x, y, w - d, h - d, r, l) + r_(x + 2, y + 2, w - d - 2, h - d - 2, Math.max(0, r - 1), g);
  const t_ = (x, y, gr, s, f, mehr = '') => `<text x="${x}" y="${y}" font-size="${gr}" fill="${f}" ${mehr}>${s}</text>`, MITTE = 'text-anchor="middle"';
  const schraube = (x, y, w = 30) => k_(x, y, 3.4, '#7a5a22') + k_(x - .5, y - .5, 2.8, '#e2b965') + `<path d="M-2.4 0H2.4" stroke="#6d4f1c" stroke-width="1.1" transform="translate(${x - .4} ${y - .4}) rotate(${w})"/>`;
  const maser = (x, y, w, h, n, f) => { let s = ''; for (let i = 0; i < n; i++) { const a = y + h * (i + .5) / n, l = w * (.3 + .6 * ((i * 37 % 11) / 11)), o = x + (w - l) * ((i * 53 % 17) / 17); s += `<path d="M${o} ${a}q${l * .3} -2.5 ${l * .5} 0t${l * .5} .5q${-l * .25} 2.6 ${-l * .5} 1.5t${-l * .5} -2z" fill="${f}"/>`; } return s; };

  /* Zwei Anordnungen: der Schrank in der Breite und eine hohe für das Telefon. */
  const BREIT = { name: 'breit', W: 740, H: 500, x: 58, b: 664, fx: 74, fy: 34, zb: 126.4, zh: 100, klappe: [72, 38, 6], schild: [104, 18, 47, 14.5], klinke: 82, jr: 12, nr: 18, streif: [242, 52], gx: g => 140 + g * 133, gb: 133, schluss: [42, 26, -34], hebel: 10, dx: 30, loch: 362, tisch: [342, 380, 396], links: [74, 512], fach: [404, 484], gross: 1, induktor: [522, 242, 184, 242], kurbel: [614, 392, 66], schnarre: [546, 254], fuss: [484, 500] };
  const SCHMAL = { name: 'schmal', W: 324, H: 386, x: 2, b: 318, fx: 9, fy: 18, zb: 60.8, zh: 82, klappe: [46, 27, 3], schild: [56, 15, 35.5, 12], klinke: 65, jr: 10.5, nr: 14.5, streif: [186, 46], gx: g => 60 + g * 101, gb: 101, schluss: [34, 24, -29], hebel: 7, dx: 25, loch: 286, tisch: [272, 298, 308], links: [9, 313], fach: [313, 374], gross: .84, induktor: null, kurbel: [264, 342, 27], schnarre: [158, 320], fuss: [374, 386] };
  const zelle = (L, i) => ({ x: L.fx + (i % 5) * L.zb, y: L.fy + Math.floor(i / 5) * L.zh, get cx() { return this.x + L.zb / 2; }, get jy() { return this.y + L.klinke; } });
  const loch = (L, j) => ({ x: L.gx(j >> 1) + (j % 2 ? L.dx : -L.dx), y: L.loch });

  function klappe(x, y, w, h, text, nr) {                               // Rahmen, Schauzeichen dahinter, Klappe mit Scharnier unten
    return platte(x - w / 2 - 4, y - 4, w + 8, h + 8, 4, SCHWARZ, 2) + r_(x - w / 2, y, w, h, 2, '#d8402a') + r_(x - w / 2, y, w, 4, 1, '#a92b1a') + t_(x, y + h / 2 + nr * .32, nr, text, '#fff6e0', MITTE + ' font-weight="800"')
      + `<g class="blatt" data-h="${y + h}">${platte(x - w / 2, y, w, h, 2, MESSING, 3)}${(text === 'Ende' ? '' : t_(x - 1, y + h / 2 + nr * .32, nr, text, '#4a3410', MITTE + ' font-weight="750"'))}</g>` + r_(x - w / 2 - 1, y + h - 2, w + 2, 4, 2, '#7a5a22') + r_(x - w / 2 - 1, y + h - 2, w + 1, 2, 1, '#e2b965');
  }
  function schrank(L) {
    const { x, b, W } = L, S = L.name === 'schmal', R = x + b, [ty, tv, tu] = L.tisch, [fo, fu] = L.fach, [lx, lr] = L.links, sk = S ? 1.5 : 3; let s = '';
    s += p_(S ? `M${x + 8} ${L.H}H${W}l-6 -8H${x + 8}z` : `M${x + 20} ${L.H}H${W + 8}L${R + 4} ${L.H - 16}H${x + 20}z`, 'rgba(0,0,0,.22)');
    if (!S) s += r_(26, 96, 34, 6, 3, '#7d868c') + r_(26, 96, 34, 3.5, 1.7, '#e4e8ea') + r_(24, 86, 6, 15, 3, '#7d868c') + r_(24, 86, 3.6, 14, 1.8, '#e4e8ea') + r_(52, 88, 7, 22, 2, MESSING[2]) + r_(52, 88, 5, 21, 2, MESSING[0]);   // Haken für die Sprechgarnitur
    /* Korpus */
    s += r_(x, S ? 6 : 14, b, L.fuss[1] - (S ? 10 : 20), 3, HOLZ[2]) + r_(x, S ? 6 : 14, b - 6, L.fuss[1] - (S ? 12 : 24), 3, HOLZ[1]) + r_(x, S ? 6 : 14, 2.5, L.fuss[1] - 20, 1, HOLZ[0]) + maser(x + 3, 30, 11, 330, S ? 2 : 6, '#a4642f');
    s += p_(S ? `M${x + 6} 0H${R - 6}L${R + 2} 6H${x - 2}z` : `M${x + 14} 0H${R - 14}L${R + 6} 12H${x - 6}z`, '#dda56c') + p_(S ? `M${R - 60} 0H${R - 6}L${R + 2} 6H${R - 48}z` : `M${R - 190} 0H${R - 14}L${R + 6} 12H${R - 160}z`, '#c88c52');
    s += S ? platte(x - 2, 6, b + 4, 8, 1.5, HOLZ, 2) : platte(x - 6, 12, b + 12, 14, 2, HOLZ, 3) + r_(x, 26, b, 4, 0, '#8a5228');
    /* Feld mit den Klappen */
    const fb = L.zb * 5, fh = L.zh * 2; s += r_(L.fx - 3, L.fy - 2, fb + 6, fh + 4, 3, '#33190b') + r_(L.fx - 1, L.fy + 2, fb + 4, fh + 2, 2, '#c4854c') + r_(L.fx - 1, L.fy, fb + 1, fh + 1, 2, TIEF[1]) + r_(L.fx - 1, L.fy, fb + 1, S ? 3 : 5, 1, TIEF[2]) + maser(L.fx + 4, L.fy + 6, fb - 10, fh - 10, S ? 9 : 14, '#6a3d20');
    for (let i = 1; i < 5; i++) s += r_(L.fx + i * L.zb - 1, L.fy + 5, 1.5, fh - 8, 0, TIEF[2]) + r_(L.fx + i * L.zb + .5, L.fy + 5, 1, fh - 8, 0, TIEF[0]);
    s += r_(L.fx + 2, L.fy + L.zh - 1, fb - 4, 1.5, 0, TIEF[2]) + r_(L.fx + 2, L.fy + L.zh + .5, fb - 4, 1, 0, TIEF[0]);
    /* Leiste mit Schlussklappen und Hebeln */
    const [sy, sh] = L.streif; s += platte(lx - 3, sy, lr - lx + 6, sh, 3, ['#c4854c', '#a26230', '#6d3d1c'], sk) + maser(lx + 4, sy + 4, lr - lx - 12, sh - 10, 3, '#965827');
    /* Fach mit Rückwand, Schnurhalter */
    s += r_(lx - 3, fo - 4, (S ? 150 : lr - lx + 6), fu - fo + 6, 2, '#23110a') + r_(lx - 3, fo - 4, (S ? 150 : lr - lx + 6), 7, 0, '#150a06');
    /* Tisch: Oberseite, Kante */
    const vor = S ? 3 : 7; s += p_(`M${lx - 2} ${ty}H${lr + 2}L${lr + vor} ${tv}H${lx - vor}z`, '#d79d63') + p_(`M${lr - (S ? 80 : 130)} ${ty}H${lr + 2}L${lr + vor} ${tv}H${lr - (S ? 60 : 100)}z`, '#c78b50') + maser(lx + 6, ty + 3, lr - lx - 14, tv - ty - 5, S ? 3 : 5, '#c98f55') + platte(lx - vor, tv, lr - lx + 2 * vor, tu - tv, 2, HOLZ, sk);
    s += r_(lx - vor + 2, tu, lr - lx + 2 * vor - 4, S ? 3 : 5, 0, 'rgba(20,8,2,.35)');
    for (let j = 0; j < 6; j++) { const h = loch(L, j); s += `<ellipse cx="${h.x + 1}" cy="${h.y + 1.5}" rx="${13 * L.gross}" ry="${6.4 * L.gross}" fill="#80511f"/><ellipse cx="${h.x}" cy="${h.y}" rx="${12.5 * L.gross}" ry="${6 * L.gross}" fill="${MESSING[1]}"/><ellipse cx="${h.x - .5}" cy="${h.y - .7}" rx="${11 * L.gross}" ry="${4.8 * L.gross}" fill="${MESSING[0]}"/><ellipse cx="${h.x}" cy="${h.y}" rx="${8.6 * L.gross}" ry="${3.6 * L.gross}" fill="#1a0d06"/>`; }
    /* Induktor */
    const [kx, ky, kr] = L.kurbel;
    if (!S) { const [ix, iy, iw, ih] = L.induktor; s += platte(ix, iy, iw, ih, 4, ['#cb8d54', '#aa6935', '#6d3d1c'], 4) + maser(ix + 8, iy + 70, iw - 20, ih - 84, 9, '#9d5e2c') + [[ix + 11, iy + 11, 20], [ix + iw - 13, iy + 11, 70], [ix + 11, iy + ih - 13, 110], [ix + iw - 13, iy + ih - 13, 45]].map(a => schraube(...a)).join(''); }
    else s += r_(156, fo - 3, 159, fu - fo + 5, 3, '#a26230') + maser(160, fo, 150, 56, 5, '#965827');
    if (!S) s += platte(576, 302, 76, 21, 2, MESSING, 2) + t_(613, 317, 13.5, 'Rufen', '#4a3410', MITTE + ' font-weight="700"');
    s += k_(kx + 2, ky + 3, kr * .62, '#6d3d1c') + k_(kx, ky, kr * .62, STAHL[2]) + k_(kx - 1, ky - 1, kr * .6, STAHL[0]) + k_(kx, ky, kr * .56, STAHL[1]) + p_(`M${kx - kr * .5} ${ky + kr * .25}A${kr * .56} ${kr * .56} 0 0 0 ${kx + kr * .5} ${ky + kr * .25}A${kr * .62} ${kr * .75} 0 0 1 ${kx - kr * .5} ${ky + kr * .25}z`, '#9da6ac');
    for (const a of [45, 135, 225, 315]) s += schraube(kx + Math.cos(a * Math.PI / 180) * kr * .43, ky + Math.sin(a * Math.PI / 180) * kr * .43, a);
    /* Fuß */
    s += S ? r_(x - 1, L.fuss[0] + 1, b + 2, L.fuss[1] - L.fuss[0] - 5, 1.5, HOLZ[2]) + r_(x - 1, L.fuss[0] + 1, b - 1, 4, 1, HOLZ[1]) : platte(x - 8, L.fuss[0] + 1, b + 16, 13, 2, ['#c4854c', '#99592a', '#643617'], 3);
    if (!S) s += garnitur();
    return s;
  }
  /* Sprechgarnitur: Stahlbügel, Hörmuschel, Trichter zum Umhängen. */
  function garnitur() {
    const bogen = (r, w, f) => `<path d="M${29 - r} 146C${29 - r} ${132 - r} ${29 + r} ${132 - r} ${29 + r} 146" fill="none" stroke="${f}" stroke-width="${w}" stroke-linecap="round"/>`;
    return `<g transform="translate(0 -21)"><path d="M20 172C8 214 40 214 32 250M32 300C28 350 44 372 62 389" fill="none" stroke="#2a4a3c" stroke-width="5" stroke-linecap="round"/><path d="M19 172C7 214 39 214 31 250M31 300C27 350 43 372 61 388" fill="none" stroke="#4f9574" stroke-width="2" stroke-linecap="round"/>`
      + bogen(18.5, 7, '#6d767c') + bogen(19, 4, '#cfd5d9') + bogen(20, 1.4, '#f4f7f8') + platte(42, 142, 11, 24, 5, ['#b98a5a', '#8d5f34', '#5f3b1c'], 3)
      + r_(6.5, 140, 9, 12, 2, STAHL[2]) + r_(6.5, 140, 6, 12, 2, STAHL[0]) + `<ellipse cx="17" cy="164" rx="15" ry="20" fill="#171211"/><ellipse cx="15.5" cy="162.5" rx="13.5" ry="18.5" fill="#544b48"/><ellipse cx="16.5" cy="164" rx="12.5" ry="17" fill="#2d2624"/><ellipse cx="17.5" cy="165" rx="6.5" ry="9.5" fill="#171211"/><path d="M8 153q2 -6 7 -7q-4 3 -5 9z" fill="#8f8682"/>`
      + p_('M16 246L48 246L41 292Q32 300 23 292z', '#171211') + p_('M16 246L46 246L39.5 290Q32 297 24 290z', '#544b48') + p_('M19 249L46 249L39.5 290Q32 297 26 290z', '#2d2624') + `<ellipse cx="32" cy="246" rx="18" ry="7.5" fill="#6b625e"/><ellipse cx="32.5" cy="247" rx="14.5" ry="5" fill="#120d0b"/>` + r_(24, 296, 16, 7, 3, MESSING[2]) + r_(24, 296, 13, 4, 2, MESSING[0]) + '</g>';
  }
  /* Stöpsel: stehend (Ursprung = Loch im Tisch) und in der Klinke steckend (Ursprung = Klinke). */
  const stehend = ([l, g, s]) => r_(-8, -38, 16, 40, 3, s) + r_(-8, -38, 12, 40, 3, l) + r_(-6, -38, 10, 40, 1, g) + r_(-8.5, -8, 17, 4, 1, s) + r_(-9, -44, 18, 8, 2, MESSING[2]) + r_(-9, -44, 14.5, 6, 2, MESSING[0]) + r_(-6.5, -42.5, 12, 5, 1, MESSING[1])
    + r_(-4.5, -59, 9, 16, 1, MESSING[2]) + r_(-4.5, -59, 6, 16, 1, MESSING[0]) + r_(-2.5, -59, 4, 16, 0, MESSING[1]) + r_(-3, -62, 6, 4, 0, '#211a17') + p_('M-3 -61.5q-3 -4 0 -7q3 -3 6 0q3 3 0 7z', MESSING[2]) + p_('M-2.6 -62q-2 -3.5 0 -6q2 -2 4 -.6q-1 3 0 6.6z', MESSING[0]);
  const steckend = ([l, g, s]) => `<ellipse cx="4" cy="8" rx="13" ry="12" fill="rgba(20,8,2,.38)"/>` + k_(1, 1, 10.5, MESSING[2]) + k_(0, 0, 10, MESSING[0]) + k_(.8, .8, 8.6, MESSING[1]) + `<g class="griff">` + r_(-8.5, -4, 17, 34, 6, s) + r_(-8.5, -4, 13, 33, 6, l) + r_(-6.3, -2.5, 11, 31, 5, g) + r_(-5, 26, 10, 7, 2.5, s) + r_(-5, 26, 7, 6, 2, g) + `</g>`;
  const gewicht = s => `<g class="gew">` + k_(0, 0, 7 * s, STAHL[2]) + k_(-.6, -.6, 6 * s, STAHL[1]) + k_(0, 0, 2 * s, '#40484d') + r_(-7.5 * s, 7 * s, 15 * s, 22 * s, 2.5, '#4c5358') + r_(-7.5 * s, 7 * s, 11 * s, 21 * s, 2.5, '#a9b2b8') + r_(-5.7 * s, 8.6 * s, 10 * s, 19 * s, 1.5, '#7f898f') + `</g>`;

  /* ---------- Das Gerät ---------- */
  function aufbau(buehne, k) {
    const ruhig = matchMedia('(prefers-reduced-motion:reduce)'), DEMO = { id: 'kuchen', von: DOKTOR, nach: BAECKER, wunsch: 'Die Bäckerei, bitte.', reden: () => [['b', 'Bäckerei Krause!'], ['a', 'Ein Blech Bienenstich. Ohne Aufsehen.']], dann: F => { F.kuchen = 1; } };
    buehne.innerHTML = '<div class="sprech"><p class="hinweis" aria-hidden="true"></p><div class="blase" hidden aria-hidden="true"><b></b><p></p><i></i></div></div><div class="geraet"></div><p class="vorlesen" aria-live="polite"></p>';
    const $ = s => buehne.querySelector(s), geraet = $('.geraet'), feldHinweis = $('.hinweis'), feldBlase = $('.blase'), vorlesen = $('.vorlesen');
    let L = null, svg, el;
    const S = LEUTE.slice(0, 6).map((_, j) => ({ j, ort: 'ruhe', an: null, ziel: null, x: 0, y: 0, schwung: 0 })), T = LEUTE.map(() => ({ ruf: null, klappe: false, u: 0 })), P = [0, 1, 2].map(() => ({ hebel: false, schluss: false, u: 0, gesp: null, gedreht: 0, klingelt: false, rest: false, rede: null }));
    let F = {}, fertig = new Set(), wartende = [], plan = [], uhr = 0, redeBis = 0, dran = 0, laeuft = 0, demo = null, schnarrt = true, geschafft = 0, zug = null, spricht = -2;
    const kur = { w: -38, weg: 0, v: 0, auto: 0, halt: false, zug: null, soll: 0, an: false };

    /* ----- Uhr: läuft nur, solange etwas ansteht, und bleibt bei ruhe() stehen ----- */
    let vorher = 0;
    const spaeter = (sek, fn, marke) => { plan.push({ z: uhr + sek, fn, marke }); weiter(); }, vergiss = m => { plan = plan.filter(e => e.marke !== m); };
    function weiter() { if (laeuft) return; const nr = laeuft = Math.random() + 1; vorher = performance.now(); k.nach(.001, () => schritt(nr)); }
    function schritt(nr) {
      if (nr !== laeuft) return; const n = performance.now(); uhr += Math.min(.25, (n - vorher) / 1000); vorher = n;
      for (let e; (e = plan.filter(x => x.z <= uhr).sort((a, b) => a.z - b.z)[0]);) { plan.splice(plan.indexOf(e), 1); e.fn(); }
      gespraeche(); if (!plan.length && !P.some(p => p.gesp && !p.gesp.zu)) { laeuft = 0; return; } k.nach(.04, () => schritt(nr));
    }

    /* ----- Anzeige ----- */
    const enden = p => [S[2 * p].an, S[2 * p + 1].an], anzahl = p => enden(p).filter(x => x !== null).length, stoepselIn = i => S.findIndex(s => s.an === i || s.ziel === i);
    function hinweis(s) { feldBlase.hidden = true; feldHinweis.hidden = false; feldHinweis.textContent = s; vorlesen.textContent = s; markiere(-2); }
    function markiere(i) { if (spricht >= 0) el.schilder[spricht]?.setAttribute('fill', CREME[1]); spricht = i; if (i >= 0) el.schilder[i].setAttribute('fill', '#ffd45c'); }
    function blase(r) {
      const p = feldBlase.querySelector('p'), wer = r.wer === AMT ? null : LEUTE[r.wer]; feldBlase.querySelector('b').textContent = wer ? (wer.wer.startsWith(wer.ort) ? wer.wer : `${wer.wer}, ${wer.ort}`) : 'Du, am Klappenschrank'; vorlesen.textContent = (wer ? wer.wer : 'Du') + ': ' + r.text;
      const teile = r.text.split(/\s+/).map(w => { const s = document.createElement('span'); s.textContent = w; s.className = 'noch'; return s; }); p.replaceChildren(...teile.flatMap((s, i) => i ? [' ', s] : [s]));
      feldHinweis.hidden = true; feldBlase.hidden = false; markiere(r.wer);
      const B = buehne.clientWidth || L.W, x = (r.wer === AMT ? (L.name === 'breit' ? 40 : L.W / 2) : zelle(L, r.wer).cx) / L.W * B, w = feldBlase.offsetWidth, links = klemme(x - w * .4, 0, B - w); feldBlase.style.left = links + 'px'; feldBlase.querySelector('i').style.left = klemme(x - links, 22, w - 22) + 'px';
      k.bild(s => { if (P.every(q => q.rede !== r)) return false; const z = s > r.dauer + 1.5 ? 1e9 : k.hoerzeit - r.t; let offen = false; teile.forEach((e, i) => { if (r.worte[i] <= z) e.className = ''; else offen = true; }); return offen; });
    }
    function tippText() {
      const p = P[dran], n = anzahl(dran), [a, b] = enden(dran), i = a ?? b;
      if (p.gesp && !p.gesp.zu && !p.hebel) return 'Das Gespräch läuft ohne dich. Am Hebel hörst du wieder mit.';
      if (p.gesp && p.gesp.zu) return p.gesp.nett ? 'Lehrerin Linde blieb ungestört. Das war anständig von dir. Zieh beide Stöpsel.' : 'Die Schlussklappe ist gefallen. Zieh beide Stöpsel heraus.';
      if (n === 2 && !p.gesp) { const [c, t] = T[b].ruf && !T[a].ruf ? [b, a] : [a, b]; return T[c].ruf ? `Jetzt kurbeln, damit es ${LEUTE[t].wo} klingelt.` : `Niemand hat das bestellt. Kurbel, und es klingelt ${LEUTE[a].wo} und ${LEUTE[b].wo}.`; }
      if (n === 1 && T[i].ruf && T[i].ruf.gehoert) return `${LEUTE[i].wer} möchte ${LEUTE[T[i].ruf.call.nach].akk}. Steck den zweiten Stöpsel dorthin.`;
      if (n === 1 && p.rest) return 'Und jetzt den zweiten.';
      const ruf = T.findIndex(t => t.klappe); if (ruf >= 0) return `Klappe ${ruf + 1} ist gefallen. Steck einen Stöpsel in die Klinke darunter.`;
      if (n === 1 && !T[i].ruf) return 'Diese Leitung ist still. Verbinde sie ruhig trotzdem mit jemandem.';
      const zu = P.findIndex(q => q.gesp?.zu); if (zu >= 0) return 'Eine Schlussklappe ist gefallen. Zieh das Paar heraus.';
      if (P.some(q => q.gesp)) return 'Alles verbunden. An den Hebeln hörst du mit.';
      return 'Alle Klappen sind oben. Gleich ruft jemand an.';
    }
    /* Der Hinweis wartet, bis niemand mehr spricht. */
    function tippBald(sek = .2) { vergiss('tipp'); spaeter(Math.max(sek, redeBis - uhr + 1.3), () => { if (P.some(q => q.hebel && q.gesp && !q.gesp.zu) || uhr < redeBis) return; hinweis(tippText()); }, 'tipp'); }

    function setzeStecker(s) {
      const e = el.stecker[s.j], h = loch(L, s.j), g = L.gross, kabel = el.kabel[s.j]; if (s.ort === 'ruhe') { s.x = h.x; s.y = h.y; } if (s.ort === 'hand') { s.x = h.x; s.y = h.y - 14 * g; }
      let ax = s.x, ay = s.y;
      if (s.ort === 'klinke') { const z = zelle(L, s.an), w = klemme(Math.atan2(h.x - z.cx, 240) * 40, -22, 22) + s.schwung * .3, b = w * Math.PI / 180; e.g.setAttribute('transform', `translate(${z.cx} ${z.jy}) scale(${g})`); e.griff.setAttribute('transform', `rotate(${-w})`); ax = z.cx + Math.sin(b) * 31 * g; ay = z.jy + Math.cos(b) * 31 * g; s.x = z.cx; s.y = z.jy + 34 * g; }
      else e.g.setAttribute('transform', `translate(${s.x.toFixed(1)} ${s.y.toFixed(1)}) scale(${g})`);
      const steckt = s.ort === 'klinke'; if (e.steckt !== steckt) { e.steckt = steckt; e.auf.style.display = steckt ? 'none' : ''; e.ein.style.display = steckt ? '' : 'none'; e.ziel.setAttribute('y', steckt ? -16 : -72); e.ziel.setAttribute('height', steckt ? 56 : 82); }
      const len = Math.hypot(ax - h.x, ay - h.y); kabel.style.display = len < 3 ? 'none' : '';
      if (len >= 3) { const c = klemme(len * .38, 6, 90), d = `M${ax.toFixed(1)} ${ay.toFixed(1)}C${(ax + s.schwung).toFixed(1)} ${(ay + c).toFixed(1)} ${(h.x + s.schwung * .6).toFixed(1)} ${(h.y - c * 1.1).toFixed(1)} ${h.x} ${h.y}`; for (const q of kabel.children) q.setAttribute('d', d); }
      const [fo, fu] = L.fach, S_ = L.name === 'schmal', gx = S_ ? 24 + s.j * 23 : h.x, ruh = fu - (S_ ? 28 : 34), y = Math.max(fo + 9, ruh - Math.hypot(s.x - h.x, s.y - h.y) * (S_ ? .11 : .15)), m = 6.4 * g;
      el.gew[s.j].firstElementChild.setAttribute('d', `M${gx - m} ${fo - 4}V${y}M${gx + m} ${fo - 4}V${y}`); el.gew[s.j].lastElementChild.setAttribute('transform', `translate(${gx} ${y.toFixed(1)})`);
    }
    const setzeBlatt = (g, u) => { const h = +g.dataset.h; g.setAttribute('transform', `translate(0 ${h}) scale(1 ${(1 - 1.12 * u).toFixed(3)}) translate(0 ${-h})`); const z = g.querySelector('text'); if (z) z.style.display = u > .6 ? 'none' : ''; };
    function setzeKlappen() { T.forEach((t, i) => { t.u = t.klappe ? 1 : 0; setzeBlatt(el.blatt[i], t.u); }); P.forEach((p, i) => { p.u = p.schluss ? 1 : 0; setzeBlatt(el.schluss[i], p.u); }); namen(); }
    function namen() {
      T.forEach((t, i) => el.zellen[i].setAttribute('aria-label', `Klinke ${i + 1}, ${LEUTE[i].ort}${t.klappe ? ', Klappe gefallen' : ''}${stoepselIn(i) >= 0 ? ', Stöpsel steckt' : ''}`));
      P.forEach((p, i) => { el.hebel[i].setAttribute('aria-checked', p.hebel); el.hebel[i].setAttribute('aria-label', `Mithörhebel Schnurpaar ${i + 1}${p.schluss ? ', Schlussklappe gefallen' : ''}`); el.knebel[i].setAttribute('transform', `translate(0 ${p.hebel ? 11 * L.gross : -11 * L.gross})`); });
      el.schnarre.setAttribute('aria-checked', schnarrt); el.schalter.setAttribute('transform', `rotate(${schnarrt ? 24 : -24})`);
    }
    function setzeKurbel() { const [x, y, r] = L.kurbel, b = kur.w * Math.PI / 180; el.arm.setAttribute('transform', `translate(${x} ${y}) rotate(${kur.w.toFixed(1)})`); el.knauf.setAttribute('transform', `translate(${(x + Math.cos(b) * r).toFixed(1)} ${(y + Math.sin(b) * r).toFixed(1)})`); }
    function bewegeBlatt(o, g, auf) {                                 // Klappe fallen lassen oder heben, im Takt des Tons
      const nr = o.nr = (o.nr || 0) + 1, von = o.u, start = k.jetzt + .012; k.bild(s => { if (o.nr !== nr) return false; const z = s > 1 ? 1 : k.hoerzeit - start;
        if (auf) o.u = misch(von, 0, klemme(z / .06, 0, 1)); else { const q = klemme(z / .058, 0, 1), n = z - .058; o.u = q < 1 ? q * q : 1 - (ruhig.matches ? 0 : Math.max(0, .2 * Math.exp(-n * 26) * Math.abs(Math.sin(n * 62)))); } setzeBlatt(g(), o.u); return z < .3; });
    }

    /* ----- Anrufe ----- */
    function klappeRunter(i) { T[i].klappe = true; klappeFaellt(k, k.jetzt + .012); bewegeBlatt(T[i], () => el.blatt[i]); if (schnarrt) { schnarren(k, k.jetzt + .1, 1.15); wackeln(1.15); } namen(); }
    function wackeln(d) { if (ruhig.matches) return; k.bild(s => { const an = s < d; el.anker?.setAttribute('transform', an ? `translate(${Math.random() * 1.6 - .8} 0)` : ''); return an; }); }
    function anrufen(i, ruf) { T[i].ruf = ruf; ruf.gehoert = false; klappeRunter(i); let mal = 0; const mahnen = () => { if (!T[i].klappe || demo) return; if (schnarrt) { schnarren(k, k.jetzt + .02, .4, .7); wackeln(.4); } if (++mal < 2) spaeter(12, mahnen, 'mahnen' + i); }; spaeter(11, mahnen, 'mahnen' + i); tippBald(.3); }
    const planeAnruf = sek => { const alt = plan.find(e => e.marke === 'ruf'); if (demo || alt && alt.z <= uhr + sek) return; vergiss('ruf'); spaeter(sek, naechster, 'ruf'); };
    const frei = i => stoepselIn(i) < 0 && !T[i].ruf;
    function naechster() {
      if (demo || T.some(t => t.klappe) || !P.some((_, p) => !anzahl(p))) return; if (zug) return planeAnruf(2);
      const w = wartende.find(x => x.ab <= uhr && frei(x.i)); if (w) { wartende.splice(wartende.indexOf(w), 1); return anrufen(w.i, w.ruf); }
      const unterwegs = new Set(wartende.map(x => x.ruf.call.id)); P.forEach(p => p.gesp?.ruf && unterwegs.add(p.gesp.ruf.call.id));
      const c = ANRUFE.find(a => !fertig.has(a.id) && !unterwegs.has(a.id) && (!a.wenn || a.wenn(F)) && frei(a.von) && stoepselIn(a.nach) < 0); if (c) return anrufen(c.von, { call: c, text: c.wunsch });
      if (wartende.length || P.some(p => p.gesp && !p.gesp.zu)) return planeAnruf(2.5); if (P.some((_, p) => anzahl(p))) return;   // loesen() ruft wieder hierher
      F = {}; fertig.clear(); hinweis('Im Dorf ist alles geregelt. Am nächsten Morgen fällt die erste Klappe.'); vergiss('tipp'); planeAnruf(5);
    }
    function nochmal(i, ruf, text, sek = 5) { wartende.push({ i, ruf: { call: ruf.call, text: einsetzen(text, ruf.call.nach) }, ab: uhr + sek }); T[i].ruf = null; planeAnruf(sek + .1); }
    function sprechen(p, wer, text) {
      const st = wer === AMT ? AMTSTIMME : LEUTE[wer].st, s = stimme(k.ctx, text, st), t = k.jetzt + .05, z = tor(k, p, P[p].hebel); spiele(k, s.b, t, wer === AMT ? .42 : .8, z); umgebung(k, wer, t, s.dauer, z);
      const r = P[p].rede = { wer, text, worte: s.worte, t, dauer: s.dauer }; if (P[p].hebel) { redeBis = uhr + s.dauer + .05; vergiss('tipp'); blase(r); } return s.dauer;
    }
    function wunschHoeren(p, i) {
      const ruf = T[i].ruf; if (!ruf || !enden(p).includes(i) || P[p].gesp) return; const d = sprechen(p, AMT, demo ? 'Hier Amt?' : 'Hier Amt. Was beliebt?');
      spaeter(d + .15, () => { if (T[i].ruf !== ruf || !enden(p).includes(i) || P[p].gesp) return; sprechen(p, i, ruf.text); ruf.gehoert = true; tippBald(); }, 'w' + p);
    }
    function pruefe(p) {
      const [a, b] = enden(p), n = anzahl(p), i = a ?? b; vergiss('w' + p); if (P[p].gesp || !n) return;
      const neu = [a, b].find(x => x !== null && T[x].ruf && !T[x].ruf.gehoert);
      if (n === 2 && T[a].ruf && T[b].ruf) spaeter(.7, () => beginnen(p), 'w' + p); else if (neu !== undefined) spaeter(.3, () => wunschHoeren(p, neu), 'w' + p); else tippBald(.15);
    }

    /* ----- Gespräche ----- */
    function beginnen(p) {
      let [a, b] = enden(p); if (a === null || b === null || P[p].gesp) return; if (T[b].ruf && (!T[a].ruf || T[b].ruf.call.nach === a)) [a, b] = [b, a];
      const ruf = T[a].ruf, c = ruf?.call, paar = c && c.nach !== b && PAARE[a + '-' + b], A = LEUTE[a], B = LEUTE[b]; vergiss('w' + p); vergiss('k' + p);
      const g = { a, b, ruf, n: 0, faellig: uhr + .3, zu: false, gehoert: P[p].hebel };
      if (c && c.nach === b) Object.assign(g, { art: 'recht', zeilen: c.reden(F), dann: c.dann, call: c });
      else if (paar && paar.wenn(F)) Object.assign(g, { art: 'paar', zeilen: paar.reden(F), dann: paar.dann, erledigt: paar.erledigt, nochmal: paar.nochmal });
      else if (ruf && T[b].ruf) Object.assign(g, { art: 'beide', zeilen: [['a', `Hallo? Ist dort ${LEUTE[c.nach].nom}?`], ['b', `Nein. Und Sie sind nicht ${LEUTE[T[b].ruf.call.nach].nom}?`], ['a', A.abgang], ['b', B.abgang]] });
      else if (ruf) Object.assign(g, { art: 'falsch', zeilen: [['b', B.gruss], ['a', einsetzen(A.falsch, c.nach)], ['b', B.trost], ['a', A.abgang]] });
      else Object.assign(g, { art: 'ohne', zeilen: [['b', B.gruss], ['a', A.gruss], ['b', 'Sie haben doch angerufen!'], ['a', 'Ich? Bei mir hat es geklingelt!'], ['b', 'Dann war es das Amt.'], ['a', A.abgang]] });
      g.zeilen = g.zeilen.slice(); P[p].gesp = g; k.stoss({ t: k.jetzt + .02, dauer: .012, freq: 1500, q: .5, pegel: .5, ziel: tor(k, p, P[p].hebel) }); if (geschafft && !demo) planeAnruf(6); namen();
    }
    function gespraeche() {
      const offen = P.filter(q => q.hebel && q.gesp && !q.gesp.zu); if (offen.length > 1 && !(offen[0].gesp.kreuz && offen[1].gesp.kreuz)) kreuzen(offen[0].gesp, offen[1].gesp);
      P.forEach((q, p) => { const g = q.gesp; if (!g || g.zu || uhr < g.faellig || g.wartet?.()) return; if (q.hebel && uhr < redeBis) { g.faellig = redeBis + .12; return; }
        while (g.zeilen[g.n]?.[2] === 'lauscher' && !q.hebel) g.n++;
        const z = g.zeilen[g.n]; if (!z) return beenden(p); g.n++; const d = sprechen(p, z[0] === 'a' ? g.a : z[0] === 'b' ? g.b : z[0], z[1]); g.bis = uhr + d; g.faellig = uhr + d + (demo ? .2 : q.hebel ? zufall(.28, .5) : 4); });   // Unbelauscht lassen sie sich Zeit
    }
    /* Zwei offene Hebel legen beide Schnurpaare auf dieselbe Sprechgarnitur: Alle vier hören einander. */
    function kreuzen(g, h) {
      g.kreuz = h.kreuz = true; const da = [g.a, g.b, h.a, h.b], beide = (x, y) => da.includes(x) && da.includes(y); let z = [[h.a, LEUTE[h.a].kreuz], [g.a, LEUTE[g.a].kreuz], [h.b, LEUTE[h.b].kreuz]];
      if (beide(VILLA, BAHNHOF) && !F.hund) { z = [[BAHNHOF, 'Ist da die Villa? Hier sitzt ein Dackel!'], [VILLA, 'Baron! Bleib, wo du bist!'], z[0][0] === VILLA || z[0][0] === BAHNHOF ? z[1] : z[0]]; F.hund = 1; fertig.add('hund').add('gleis'); }
      else if (beide(SCHMIED, SCHULE) && !F.mut) { z = [[SCHULE, 'Anton? Bist du das?'], [SCHMIED, 'Ja. Nein. Ja.'], ...z.filter(x => x[0] !== SCHMIED && x[0] !== SCHULE).slice(0, 1)]; F.mut = 1; }
      g.zeilen.splice(g.n, 0, ...z); g.faellig = h.faellig = Math.max(uhr, redeBis) + .1; const soweit = g.n + z.length; h.wartet = () => g.n < soweit && P.some(q => q.gesp === g && q.hebel && !g.zu);
    }
    function erledigen(g) { if (g.fertig) return; g.fertig = true; g.dann?.(F); if (g.call) fertig.add(g.call.id); g.erledigt?.forEach(x => fertig.add(x)); geschafft++; }
    function beenden(p) {                                              // Abläuten: Der Strom des Teilnehmers wirft die Schlussklappe
      const q = P[p], g = q.gesp; g.zu = true; g.nett = g.call?.heimlich && !g.gehoert; erledigen(g);
      if (g.ruf && T[g.a].ruf === g.ruf) { if (g.art === 'recht' || g.art === 'paar' && !g.nochmal) T[g.a].ruf = null; else nochmal(g.a, g.ruf, g.art === 'paar' ? 'Danke, das war auch gut. Und jetzt bitte %.' : eins(['Das war knapp daneben. Bitte noch einmal %.', 'Falsch verbunden. Bitte %.', 'Noch einmal, bitte. Ich wollte %.']), 6); }
      if (g.art === 'beide' && T[g.b].ruf) nochmal(g.b, T[g.b].ruf, 'Und bei mir war es auch falsch. Bitte %.', 14);
      q.schluss = true; klappeFaellt(k, k.jetzt + .012, .8); bewegeBlatt(q, () => el.schluss[p]); if (schnarrt) { schnarren(k, k.jetzt + .09, .3, .75); wackeln(.3); } if (anzahl(dran) < 2) dran = p; namen(); tippBald(.5);
    }
    function schlussHoch(p) { if (!P[p].schluss) return; P[p].schluss = false; klappeHoch(k, k.jetzt + .02); bewegeBlatt(P[p], () => el.schluss[p], true); }

    /* ----- Schnüre und Stöpsel ----- */
    function rauschStand() { const an = P.some((p, i) => p.hebel && anzahl(i)); if (an && !el.netz) { const c = k.ctx, r = k.rauschen('rosa'), g = c.createGain(), t = k.jetzt; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05, t + .1); r.connect(g).connect(weg(k).ohr); r.start(t, Math.random() * 3); el.netz = { r, g }; } else if (!an && el.netz) { const t = k.jetzt; el.netz.g.gain.setTargetAtTime(0, t, .03); el.netz.r.stop(t + .2); el.netz = null; } }
    function hebel(p, auf, laut = true) {
      if (P[p].hebel === auf) return; P[p].hebel = auf; const t = k.jetzt; tor(k, p, auf).gain.setTargetAtTime(auf ? 1 : 0, t, .008); if (laut) hebelKlack(k, t + .01, auf); const r = P[p].rede, g = P[p].gesp;
      if (auf) { dran = p; if (g) { g.gehoert = true; g.faellig = Math.min(g.faellig, Math.max(uhr, g.bis || 0) + .3); } if (r && k.jetzt < r.t + r.dauer) { redeBis = Math.max(redeBis, uhr + r.t + r.dauer - k.jetzt); blase(r); } } else if (!P.some(q => q.hebel && q.gesp && !q.gesp.zu)) { redeBis = 0; tippBald(.5); } rauschStand(); namen(); weiter();
    }
    function pendeln(s) { if (ruhig.matches) { s.schwung = 0; return setzeStecker(s); } const a = zufall(9, 15) * (Math.random() < .5 ? -1 : 1), nr = s.nr = (s.nr || 0) + 1; k.bild(z => { if (s.nr !== nr) return false; const f = Math.exp(-z * 3.2); s.schwung = z > 1.6 ? 0 : a * f * Math.cos(z * 11); setzeStecker(s); return z <= 1.6; }); }
    function stecke(s, i) {
      const p = s.j >> 1; Object.assign(s, { ort: 'klinke', an: i, ziel: null }); stoepselRein(k, k.jetzt + .008); if (T[i].klappe) { T[i].klappe = false; vergiss('mahnen' + i); klappeHoch(k, k.jetzt + .05); bewegeBlatt(T[i], () => el.blatt[i], true); }
      dran = p; P[p].rest = false; P[p].gedreht = 0; P[p].klingelt = false; P.forEach((q, n) => { if (n !== p) hebel(n, false); }); hebel(p, true, false); pendeln(s); rauschStand(); namen(); pruefe(p);
    }
    function loesen(s) {                                               // aus der Klinke ziehen; was dann läuft, entscheidet der Schnurzustand
      const i = s.an, p = s.j >> 1, q = P[p], g = q.gesp; s.an = null; s.nr = (s.nr || 0) + 1; s.schwung = 0; stoepselRaus(k, k.jetzt + .006); vergiss('w' + p); vergiss('k' + p); q.gedreht = 0; q.klingelt = false; q.rede = null;
      if (g) {
        q.gesp = null; if (!g.zu) { const fast = g.n >= g.zeilen.length; if (fast && g.art !== 'falsch') erledigen(g); if (g.ruf && T[g.a].ruf === g.ruf) { if (fast && g.art === 'recht') T[g.a].ruf = null; else nochmal(g.a, g.ruf, 'Wir wurden getrennt. Bitte noch einmal %.', 5); } if (g.art === 'beide' && T[g.b].ruf) nochmal(g.b, T[g.b].ruf, 'Hier war plötzlich niemand mehr. Bitte %.', 12);
          const rest = enden(p).find(x => x !== null); redeBis = 0; if (rest !== undefined && !fast && q.hebel && !demo) spaeter(.5, () => { if (enden(p).includes(rest) && !q.gesp) { sprechen(p, rest, eins(['Hallo? Sind Sie noch da?', 'Hallo? Hallo, Amt?'])); tippBald(); } }, 'w' + p); }
        else schlussHoch(p); q.rest = true;
      } else if (T[i].ruf) { const r = T[i].ruf; if (r.gehoert || r.text !== r.call.wunsch) nochmal(i, r, 'Hallo, Amt? Ich wollte %.', 5); else { wartende.push({ i, ruf: r, ab: uhr + 4 }); T[i].ruf = null; planeAnruf(4.1); } }
      if (!anzahl(p)) { q.rest = false; hebel(p, false, !demo); planeAnruf(g ? 2.4 : 5); } rauschStand(); namen(); tippBald(.25);
    }
    function fliege(s, zx, zy, dauer, form, ende) { const x = s.x, y = s.y, nr = s.nr = (s.nr || 0) + 1; s.ort = 'flug'; s.schwung = 0; k.bild(z => { if (s.nr !== nr) return false; const u = klemme(z / dauer, 0, 1), f = form(u); s.x = misch(x, zx, f); s.y = misch(y, zy, f); if (u >= 1) { ende(); return false; } setzeStecker(s); return true; }); }
    function zurueck(s) {
      const h = loch(L, s.j), weit = Math.hypot(s.x - h.x, s.y - h.y) / (L.name === 'schmal' ? .8 : 1), d = klemme(.14 + weit / 760, .12, .52); s.ziel = null; schnurZurueck(k, k.jetzt + .01, d, klemme(.35 + weit / 300, .4, 1));
      fliege(s, h.x, h.y, d, u => u * u * (1.6 - .6 * u), () => { s.ort = 'ruhe'; setzeStecker(s); namen(); });
    }
    function bringe(s, i, dauer = .3) { const z = zelle(L, i), g = L.gross; s.ziel = i; S.forEach(o => { if (o !== s && o.ort === 'hand') zurueck(o); }); for (let n = 1; n < 7; n++) rollen(k, k.jetzt + dauer * n / 7, .22); fliege(s, z.cx, z.jy + 44 * g, dauer, u => 1 - (1 - u) ** 2.4, () => stecke(s, i)); }
    function tippe(i) {                                                // Klinke angetippt oder mit der Eingabetaste gewählt
      const j = stoepselIn(i); if (j >= 0) { if (S[j].an === i) { loesen(S[j]); zurueck(S[j]); } return; }
      const hand = S.find(s => s.ort === 'hand'); if (hand) return bringe(hand, i);
      const halb = p => !P[p].rest && S[2 * p].ort !== S[2 * p + 1].ort && anzahl(p) === 1 && !P[p].gesp, leer = p => S[2 * p].ort === 'ruhe' && S[2 * p + 1].ort === 'ruhe'; let p = -1;
      if (!T[i].klappe) p = halb(dran) ? dran : [0, 1, 2].findIndex(halb); if (p < 0) p = [0, 1, 2].findIndex(leer); if (p < 0) return hinweis('Alle Schnüre stecken. Zieh erst ein Paar heraus.');
      bringe(S[2 * p].an === null && S[2 * p].ort === 'ruhe' ? S[2 * p] : S[2 * p + 1], i);
    }

    /* ----- Kurbel ----- */
    const rufPaar = () => [dran, 0, 1, 2].find(p => anzahl(p) === 2 && !P[p].gesp) ?? -1;
    function abheben(p, mal = 0) { if (P[p].gesp || anzahl(p) < 2) return; if (kur.v > .5 && mal < 8) return spaeter(.25, () => abheben(p, mal + 1), 'k' + p); beginnen(p); }
    function autsch() { const p = P.findIndex((q, n) => q.hebel && anzahl(n) === 1), i = p < 0 ? undefined : enden(p).find(x => x !== null); if (i === undefined || !T[i].ruf?.gehoert || T[i].ruf.autsch || uhr < redeBis) return; T[i].ruf.autsch = true; sprechen(p, i, 'Au! Nicht in mein Ohr!'); tippBald(); }
    function kurbeln() {
      if (kur.an) return; kur.an = true; const werk = getriebe(k); let glockeNr = 0;
      k.bild((_, dt) => {
        const d = klemme(dt || .016, .001, .05); let dw;
        if (kur.zug) { dw = klemme(kur.soll - kur.w, -1700 * d, 1700 * d); kur.v = misch(kur.v, Math.abs(dw) / 360 / d, .3); }
        else { const soll = kur.auto > 0 || kur.halt ? 3.33 : 0; kur.auto -= d; kur.v += (soll - kur.v) * Math.min(1, d * (soll ? 7 : 8)); dw = kur.v * 360 * d; kur.soll = kur.w + dw; }
        const alt = kur.weg, u = kur.v / 3.33, p = rufPaar(); kur.weg += Math.abs(dw); kur.w += dw; setzeKurbel(); werk.stelle(kur.v);
        for (let n = Math.floor(alt / 36) + 1; n <= kur.weg / 36; n++) {
          const t = k.jetzt + .02 + d * (n * 36 - alt) / (kur.weg - alt); ankerschlag(k, t, u);
          if (p >= 0 && u > .12) { glockeNr ^= 1; spiele(k, glocke(k.ctx, glockeNr), t, klemme(u, .15, 1.1) * .15 * zufall(.75, 1.1), weg(k).fern, { tempo: zufall(.997, 1.003) }); }
          else if (P.some((q, i) => q.hebel && anzahl(i) === 1)) k.stoss({ t, dauer: .012, freq: 500, q: .6, pegel: .45 * Math.min(1, u), ziel: weg(k).ohr });
        }
        if (p >= 0) { P[p].gedreht += Math.abs(dw) / 360; if (P[p].gedreht > (demo ? 2.2 : 1.3) && !P[p].klingelt) { P[p].klingelt = true; spaeter(demo ? .35 : .7, () => abheben(p), 'k' + p); } } else if (kur.weg - alt > 0 && Math.floor(alt / 360) !== Math.floor(kur.weg / 360)) autsch();
        if (!kur.zug && !kur.halt && kur.auto <= 0 && kur.v < .06) { kur.an = false; kur.v = 0; werk.halt(); return false; }
      });
    }

    /* ----- Aufbauen und bedienen ----- */
    function baue(neu) {
      L = neu; const [kw, kh, ky] = L.klappe, [sw, sh, sy, sg] = L.schild, g = L.gross, S_ = L.name === 'schmal', [stry, strh] = L.streif, my = stry + strh / 2, [cx, cy, cr] = L.kurbel, [scx, scy] = L.schnarre; let s = schrank(L);
      S.forEach((_, j) => { s += `<g class="zug"><path d="" fill="none" stroke="${SCHNUR[j >> 1][1]}" stroke-width="${3.4 * g}"/>${gewicht(g)}</g>`; });
      T.forEach((_, i) => { const z = zelle(L, i); s += `<g class="zelle" data-i="${i}" role="button" tabindex="0">${r_(z.x + 1, z.y + 1, L.zb - 2, L.zh - 2, 4, 'transparent')}
        <g>${r_(z.cx - sw / 2, z.y + sy, sw, sh, 1.5, '#2b1408')}<rect class="schildchen" x="${z.cx - sw / 2}" y="${z.y + sy}" width="${sw - 1.5}" height="${sh - 1.5}" rx="1.5" fill="${CREME[1]}"/>${t_(z.cx - .5, z.y + sy + sh / 2 + sg * .34 - .7, sg, LEUTE[i].ort, '#2a1d14', MITTE + ' font-weight="600"')}</g>${klappe(z.cx, z.y + ky, kw, kh, i + 1, L.nr)}
        ${k_(z.cx + 1.4, z.jy + 1.8, L.jr + 1, '#2b1408')}${k_(z.cx, z.jy, L.jr + .5, MESSING[2])}${k_(z.cx - .6, z.jy - .6, L.jr - .4, MESSING[0])}${k_(z.cx + .3, z.jy + .3, L.jr - 1.6, MESSING[1])}${k_(z.cx, z.jy, L.jr * .56, '#6d4f1c')}${k_(z.cx + .4, z.jy + .6, L.jr * .48, '#120a06')}</g>`; });
      P.forEach((_, p) => { const x = L.gx(p), [w, h, dx] = L.schluss, hx = x + L.hebel, f = SCHNUR[p];
        s += klappe(x + dx, my - h / 2 - (S_ ? 0 : 1), w, h, 'Ende', S_ ? 12.5 : 13.5) + `<g class="hebel" data-p="${p}" role="switch" tabindex="0">${r_(hx - 22, my - (S_ ? 23 : 25), S_ ? 53 : 74, S_ ? 46 : 50, 4, 'transparent')}${platte(hx - 10 * g, my - 20 * g, 20 * g, 40 * g, 3, MESSING, 2)}${r_(hx - 3 * g, my - 15 * g, 6 * g, 30 * g, 3 * g, '#1d1108')}<g class="knebel">${k_(hx + 1.5, my + 2, 7.5 * g, 'rgba(20,8,2,.4)')}${k_(hx, my, 7.5 * g, f[2])}${k_(hx - .7, my - .7, 6.6 * g, f[0])}${k_(hx + .2, my + .2, 5.4 * g, f[1])}</g>${t_(hx + 14 * g, my + 4.5, S_ ? 12 : 13.5, 'hören', S_ ? '#fff3da' : '#fff3da', 'font-weight="600"')}</g>`; });
      const bw = S_ ? 46 : 56, bh = S_ ? 34 : 40;
      s += `<g class="schnarre" role="switch" tabindex="0" aria-label="Schnarrwecker">${r_(scx - 4, scy - 4, S_ ? 54 : 148, S_ ? 58 : 52, 4, 'transparent')}`;
      if (S_) s += platte(scx, scy + 9, bw, bh, 4, SCHWARZ, 2) + `<g class="anker">${r_(scx + 7, scy + 32, 30, 3.5, 1.5, STAHL[1])}</g>` + `<g transform="translate(${scx + 22} ${scy + 25})">` + k_(0, 0, 8, MESSING[2]) + k_(-.6, -.6, 7, MESSING[1]) + `<g class="schalter">${r_(-2, -14, 4, 15, 2, '#fff3da')}</g></g>` + t_(scx + 23, scy + 53, 11.5, 'Schnarre', '#fff3da', MITTE + ' font-weight="600"');
      else s += platte(scx, scy, bw, bh, 5, SCHWARZ, 3) + `<g class="anker">${[0, 1, 2, 3].map(i => r_(scx + 9 + i * 10, scy + 9, 4.5, 21, 2, i % 2 ? '#0e0a09' : '#120d0b')).join('')}${r_(scx + 7, scy + 17, 38, 4, 1.5, STAHL[1])}</g>` + `<g transform="translate(${scx + 76} ${scy + 22})">` + k_(1, 2, 12, '#6d3d1c') + k_(0, 0, 11.5, MESSING[2]) + k_(-.7, -.7, 10.4, MESSING[0]) + k_(.2, .2, 9, MESSING[1]) + `<g class="schalter">${r_(-2.5, -18, 6, 20, 3, '#171211')}${r_(-3, -18, 4.6, 19, 2.3, '#544b48')}</g></g>` + t_(scx + 92, scy + 26, 13.5, 'Schnarre', '#fff3da', 'font-weight="600"');
      s += '</g>';
      s += `<g class="kurbel" role="button" tabindex="0" aria-label="Kurbel zum Rufen. Eingabe oder Pfeil rechts gedrückt halten.">${k_(cx, cy, S_ ? 44 : cr + 24, 'transparent')}<g class="arm">${p_(`M-6 ${-8 * g}L${cr} ${-5 * g}V${7 * g}L-6 ${11 * g}z`, 'rgba(20,8,2,.3)')}${p_(`M0 ${-8 * g}L${cr} ${-5 * g}V${5 * g}L0 ${8 * g}z`, STAHL[2])}${p_(`M0 ${-8 * g}L${cr} ${-5 * g}V${2 * g}L0 ${4 * g}z`, STAHL[0])}${p_(`M0 ${-5 * g}L${cr} ${-3 * g}V${2 * g}L0 ${4 * g}z`, STAHL[1])}</g>${k_(cx, cy, 11 * g, STAHL[2])}${k_(cx - .8, cy - .8, 9.8 * g, STAHL[0])}${k_(cx, cy, 8.4 * g, STAHL[1])}${k_(cx, cy, 3.4 * g, '#59626a')}<g class="knauf">${k_(3, 5, 15 * g, 'rgba(20,8,2,.35)')}${k_(0, 0, 15 * g, '#5f1f17')}${k_(-1, -1, 13.8 * g, '#e8705c')}${k_(.4, .4, 12.4 * g, '#b93c2b')}${`<ellipse cx="${-4 * g}" cy="${-5 * g}" rx="${4 * g}" ry="${2.6 * g}" fill="#f0a08f" transform="rotate(-35)"/>`}</g></g>`;
      s += r_(0, 0, 1, 1, 0, 'none') + `<circle class="fang" r="${L.jr + 7}" fill="none" stroke="#fff3da" stroke-width="3" display="none"/>`;
      S.forEach((_, j) => { const f = SCHNUR[j >> 1]; s += `<g class="kabel" fill="none" stroke-linecap="round"><path stroke="${f[2]}" stroke-width="${6.4 * g}"/><path stroke="${f[1]}" stroke-width="${4.6 * g}"/><path stroke="${f[0]}" stroke-width="${2 * g}" stroke-dasharray="3 3.4"/></g>`; });
      S.forEach((_, j) => { const f = SCHNUR[j >> 1], w = 44 / g; s += `<g class="stecker" data-j="${j}"><rect class="ziel" x="${-w / 2}" y="-72" width="${w}" height="82" fill="transparent"/><g class="auf">${stehend(f)}</g><g class="ein" style="display:none">${steckend(f)}</g></g>`; });
      geraet.innerHTML = `<svg class="${L.name}" viewBox="0 0 ${L.W} ${L.H}" role="group" aria-label="Klappenschrank mit zehn Anschlüssen, drei Schnurpaaren und Kurbel">${s}</svg>`; svg = geraet.firstElementChild;
      const alle = q => [...svg.querySelectorAll(q)], blaetter = alle('.blatt');
      el = { zellen: alle('.zelle'), schilder: alle('.schildchen'), blatt: blaetter.slice(0, 10), schluss: blaetter.slice(10), hebel: alle('.hebel'), knebel: alle('.knebel'), schnarre: $('.schnarre'), schalter: $('.schalter'), anker: $('.anker'), arm: $('.arm'), knauf: $('.knauf'), fang: $('.fang'), gew: alle('.zug'), kabel: alle('.kabel'), netz: el?.netz,
        stecker: alle('.stecker').map(g => ({ g, auf: g.querySelector('.auf'), ein: g.querySelector('.ein'), griff: g.querySelector('.griff'), ziel: g.querySelector('.ziel'), steckt: false })) };
      S.forEach(x => { if (x.ort === 'flug' || x.ort === 'zug') x.ort = 'ruhe'; setzeStecker(x); }); setzeKlappen(); setzeKurbel(); const m = spricht; spricht = -2; markiere(m);
    }
    const ort = e => { const m = svg.getScreenCTM().inverse(); return new DOMPoint(e.clientX, e.clientY).matrixTransform(m); };
    const fang = (s, q) => { let best = null, weite = 1e9; const spitze = { x: s.x, y: s.y - 62 * L.gross }; T.forEach((_, i) => { const z = zelle(L, i); if (stoepselIn(i) >= 0) return; const d = Math.min(Math.hypot(spitze.x - z.cx, (spitze.y - z.jy) * .8), q.x > z.x && q.x < z.x + L.zb && q.y > z.y && q.y < z.y + L.zh ? 12 + Math.hypot(q.x - z.cx, q.y - z.jy) * .5 : 1e9); if (d < weite) { weite = d; best = i; } }); return weite < L.zb * .42 ? best : null; };
    const zeigeFang = i => { if (i === null) return el.fang.setAttribute('display', 'none'); const z = zelle(L, i); el.fang.setAttribute('cx', z.cx); el.fang.setAttribute('cy', z.jy); el.fang.removeAttribute('display'); };
    /* Nach einem Eingriff in die Vorführung hängt vielleicht noch ein Stöpsel in der Luft: Er fällt zurück, wenn ihn niemand greift. */
    const auffangen = () => { S.forEach(s => { if (s.lose) { s.lose = false; if (s !== zug?.s && s.ort === 'flug') zurueck(s); } }); if (!laeuft && (plan.length || P.some(p => p.gesp && !p.gesp.zu))) { rauschStand(); weiter(); } if (!plan.length && !T.some(t => t.ruf) && !P.some(p => p.gesp)) planeAnruf(4); };

    buehne.addEventListener('pointerdown', e => {
      if (e.button) return; const g = e.target.closest('.stecker'), c = e.target.closest('.kurbel'), q = ort(e);
      if (g && !zug) { const s = S[+g.dataset.j]; if (s.ort === 'flug') { s.nr++; s.ziel = null; s.ort = 'zug'; } zug = { s, g, id: e.pointerId, x: q.x, y: q.y, dx: s.x - q.x, dy: s.y - q.y, bewegt: s.ort === 'zug', weg: 0, lx: s.x, ly: s.y }; g.setPointerCapture(e.pointerId); }
      else if (c && !kur.zug) { const [x, y] = L.kurbel; kur.zug = { id: e.pointerId, w: Math.atan2(q.y - y, q.x - x) * 180 / Math.PI, weg: 0 }; kur.soll = kur.w; kur.auto = 0; c.setPointerCapture(e.pointerId); }
      auffangen();
    });
    buehne.addEventListener('pointermove', e => {
      if (zug && e.pointerId === zug.id) {
        const q = ort(e), s = zug.s; if (!zug.bewegt) { if (Math.hypot(q.x - zug.x, q.y - zug.y) < 6) return; zug.bewegt = true; S.forEach(o => { if (o !== s && o.ort === 'hand') zurueck(o); }); if (s.an !== null) { loesen(s); zug.dy = Math.min(zug.dy, 40 * L.gross); } s.ort = 'zug'; }
        s.x = klemme(q.x + zug.dx, 4, L.W - 4); s.y = Math.min(q.y + zug.dy, loch(L, s.j).y); setzeStecker(s); const d = Math.hypot(s.x - zug.lx, s.y - zug.ly); zug.lx = s.x; zug.ly = s.y; zug.weg += d; if (zug.weg > 13) { zug.weg %= 13; rollen(k, k.jetzt + .004, klemme(.1 + d / 60, .1, .5)); } zeigeFang(fang(s, q));
      } else if (kur.zug && e.pointerId === kur.zug.id) {
        const q = ort(e), [x, y] = L.kurbel, w = Math.atan2(q.y - y, q.x - x) * 180 / Math.PI; if (Math.hypot(q.x - x, q.y - y) < 7) return; const d = ((w - kur.zug.w + 540) % 360) - 180; kur.zug.w = w; kur.zug.weg += Math.abs(d); if (kur.zug.weg > 5) { kur.soll += d; kurbeln(); }
      }
    });
    const los = (e, ab) => {
      if (zug && e.pointerId === zug.id) { const { s, bewegt } = zug, q = ort(e); zug = null; el.fang.setAttribute('display', 'none');
        if (bewegt) { const i = ab ? null : fang(s, q); if (i === null) zurueck(s); else stecke(s, i); }
        else if (!ab) { if (s.ort === 'klinke') { loesen(s); zurueck(s); } else if (s.ort === 'hand') zurueck(s); else if (s.ort === 'ruhe') { S.forEach(o => { if (o.ort === 'hand') zurueck(o); }); s.ort = 'hand'; rollen(k, k.jetzt + .005, .4); rollen(k, k.jetzt + .04, .3); setzeStecker(s); vergiss('tipp'); if (uhr >= redeBis) hinweis('Tippe die Klinke an, in die er soll.'); } } }
      else if (kur.zug && e.pointerId === kur.zug.id) { const kurz = kur.zug.weg < 6; kur.zug = null; if (kurz && !ab) { kur.auto = 1.05; kurbeln(); } }
    };
    buehne.addEventListener('pointerup', e => los(e, false)); buehne.addEventListener('pointercancel', e => los(e, true));
    const handeln = z => { const c = z.closest('.zelle'), h = z.closest('.hebel'), n = z.closest('.schnarre'); if (c) tippe(+c.dataset.i); else if (h) hebel(+h.dataset.p, !P[+h.dataset.p].hebel); else if (n) { schnarrt = !schnarrt; hebelKlack(k, k.jetzt + .01, false); if (schnarrt) { schnarren(k, k.jetzt + .06, .28, .8); wackeln(.28); } namen(); } else return false; return true; };
    buehne.addEventListener('click', e => { if (!e.target.closest('.stecker')) handeln(e.target); });
    buehne.addEventListener('keydown', e => {
      auffangen(); const los = e.key === 'Enter' || e.key === ' '; if (e.target.closest('.kurbel')) { if (los || e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); if (!e.repeat) kur.auto = 1.05; kur.halt = true; kurbeln(); } return; }
      if (los && !e.repeat && handeln(e.target)) e.preventDefault(); else if (los && e.target.closest('g')) e.preventDefault();
    });
    buehne.addEventListener('keyup', e => { if (e.target.closest('.kurbel')) kur.halt = false; }); buehne.addEventListener('focusout', () => { kur.halt = false; });
    new ResizeObserver(() => { const n = buehne.clientWidth <= 480 ? SCHMAL : BREIT; if (n !== L && !zug) baue(n); }).observe(buehne);

    /* ----- Grundstellung und Vorführung ----- */
    function leeren() { S.forEach(s => { s.nr = (s.nr || 0) + 1; Object.assign(s, { ort: 'ruhe', an: null, ziel: null, schwung: 0, lose: false }); setzeStecker(s); }); T.forEach(t => { t.ruf = null; t.klappe = false; t.nr = (t.nr || 0) + 1; }); P.forEach(p => { Object.assign(p, { hebel: false, schluss: false, gesp: null, gedreht: 0, klingelt: false, rest: false, rede: null }); p.nr = (p.nr || 0) + 1; }); plan = []; redeBis = 0; dran = 0; setzeKlappen(); }
    /* Eine Klappe liegt unten und wartet auf den Besucher. */
    function grundstellung() { leeren(); wartende = []; const c = ANRUFE.find(a => !fertig.has(a.id) && (!a.wenn || a.wenn(F))) || ANRUFE[0]; T[c.von].ruf = { call: c, text: c.wunsch }; T[c.von].klappe = true; setzeKlappen(); hinweis(tippText()); }
    baue((buehne.clientWidth || 740) <= 480 ? SCHMAL : BREIT); grundstellung();

    const bis = async (fn, max = 9) => { for (let i = 0; i < max / .04 && !fn(); i++) await k.warte(.04); };
    return {
      async vorfuehren() {
        demo = { F: { ...F }, fertig: new Set(fertig) }; leeren(); wartende = []; el.netz = null; hinweis('Der Doktor kurbelt an seinem Apparat.'); await k.warte(.2);
        anrufen(DOKTOR, { call: DEMO, text: DEMO.wunsch }); await k.warte(1); bringe(S[0], DOKTOR, .42); await bis(() => T[DOKTOR].ruf?.gehoert && uhr >= redeBis);
        bringe(S[1], BAECKER, .42); await k.warte(.75); kur.auto = .95; kurbeln(); await bis(() => P[0].gesp?.zu, 12); await k.warte(.55);
        loesen(S[0]); zurueck(S[0]); await k.warte(.38); loesen(S[1]); zurueck(S[1]); await k.warte(.75);
        F = demo.F; fertig = demo.fertig; demo = null; el.netz = null; grundstellung();
      },
      ruhe({ eingriff = false } = {}) {
        const war = demo; laeuft = 0; demo = null; Object.assign(kur, { an: false, zug: null, halt: false, auto: 0, v: 0, soll: kur.w }); el.netz = null; el.anker?.removeAttribute('transform'); redeBis = 0;
        feldBlase.querySelectorAll('.noch').forEach(s => { s.className = ''; });
        P.forEach(p => { p.rede = null; const g = p.gesp; if (g && !g.zu) { if (g.bis > uhr + .4 && g.n) g.n--; g.faellig = uhr + .4; } });
        if (war) { F = war.F; fertig = war.fertig; }
        if (war && !eingriff) return grundstellung();
        if (zug && !eingriff) { zug.s.ort = 'ruhe'; zug = null; el.fang.setAttribute('display', 'none'); }
        S.forEach(s => { s.schwung = 0; if (s.ort === 'flug') { if (eingriff) { s.lose = true; s.nr++; return; } s.ort = 'ruhe'; s.ziel = null; } if (!eingriff || s.ort !== 'klinke') setzeStecker(s); }); setzeKlappen();
      }
    };
  }

  /* ---------- Regal ---------- */
  const MINI = (() => {
    const kl = (x, y, auf) => r_(x - 2, y - 2, 34, 22, 3, '#2d2624') + (auf ? r_(x, y, 30, 18, 1.5, '#d8402a') + r_(x, y + 16, 30, 7, 1.5, MESSING[2]) + r_(x, y + 16, 28, 5, 1.5, MESSING[1]) : r_(x, y, 30, 18, 1.5, MESSING[2]) + r_(x, y, 28, 16, 1.5, MESSING[0]) + r_(x + 2, y + 2, 26, 14, 1, MESSING[1])) + k_(x + 15.6, y + 31, 6.4, MESSING[2]) + k_(x + 15, y + 30.4, 5.8, MESSING[0]) + k_(x + 15, y + 30.6, 3.4, '#1a0d06');
    const st = (x, y, f) => r_(x - 5, y - 26, 10, 27, 2, f[2]) + r_(x - 5, y - 26, 7, 27, 2, f[1]) + r_(x - 3, y - 39, 6, 13, 1, MESSING[2]) + r_(x - 3, y - 39, 3.6, 13, 1, MESSING[0]) + k_(x, y - 41, 3, MESSING[1]);
    const ka = (d, f) => `<path d="${d}" fill="none" stroke="${f[2]}" stroke-width="6" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${f[1]}" stroke-width="3.6" stroke-linecap="round"/>`;
    return `<svg viewBox="0 0 240 200" aria-hidden="true">${p_('M30 200H232L218 190H30z', 'rgba(0,0,0,.22)')}${r_(18, 12, 200, 184, 3, HOLZ[2])}${r_(18, 12, 195, 181, 3, HOLZ[1])}${r_(18, 12, 3, 181, 1, HOLZ[0])}${p_('M24 2H212L222 12H14z', '#dda56c')}${platte(12, 11, 212, 9, 2, HOLZ, 2)}
      ${r_(28, 26, 180, 90, 3, '#33190b')}${r_(30, 28, 177, 87, 2, TIEF[1])}${[0, 1, 2, 3].map(i => kl(37 + i * 44, 33, i === 2) + kl(37 + i * 44, 76, 0)).join('')}
      ${p_('M22 142H212L218 156H16z', '#d79d63')}${platte(14, 155, 206, 9, 2, HOLZ, 2)}${r_(28, 166, 98, 25, 2, '#23110a')}${[40, 62, 84, 106].map((x, i) => r_(x - 5, i === 1 || i === 2 ? 170 : 175, 10, 13, 2, '#a9b2b8')).join('')}
      ${st(44, 150, SCHNUR[0])}${st(114, 150, SCHNUR[2])}${ka('M140 72C138 110 68 120 68 149', SCHNUR[0])}${ka('M53 116C54 134 92 128 92 149', SCHNUR[1])}${r_(135, 58, 11, 17, 4, SCHNUR[0][2])}${r_(135, 58, 8, 16, 4, SCHNUR[0][1])}${r_(47, 102, 11, 17, 4, SCHNUR[1][2])}${r_(47, 102, 8, 16, 4, SCHNUR[1][1])}
      ${k_(172, 166, 20, STAHL[2])}${k_(171, 165, 19, STAHL[1])}${p_('M170 160L200 141L204 147L174 171z', STAHL[0])}${k_(172, 165, 6, '#59626a')}${k_(203, 144, 10, '#5f1f17')}${k_(202, 143, 9, '#c94a37')}</svg>`;
  })();

  Museum.exponat({
    id: X, name: 'Klappenschrank', zeit: 'In westdeutschen Ortsämtern bis April 1966 im Dienst',
    bedienung: 'Eine Klappe ist gefallen: Steck einen Stöpsel in die Klinke darunter, hör dir den Wunsch an, steck den zweiten und kurbel. Ob du richtig verbindest, entscheidest du.',
    schild: {
      was: 'Bevor Telefone einander selbst fanden, stellte ein Mensch jede Verbindung her, an einem Schrank mit einer Klappe und einer Klinke für jeden Anschluss. Davor saßen meist Frauen: 1897 waren es in Deutschland knapp 4.000, zehn Jahre später rund 16.000. Sie mussten ledig sein und bleiben, wer heiratete, verlor die Stelle, und wiederholte Fehler kosteten Lohn. Hier kosten sie nichts.',
      ende: '1908 nahm in Hildesheim das erste deutsche Ortsamt den Betrieb auf, in dem Wähler die Arbeit machten. Am 29. April 1966 ging in Uetze der letzte Klappenschrank der Bundespost außer Dienst, zuletzt für 374 Teilnehmer; in der DDR hielt sich einer laut Wikipedia bis 1987. Mit den Schnüren verschwand ein Beruf, und mit ihm die Sorge mancher Teilnehmer, am Schrank werde verbotenerweise mitgehört.',
      klang: 'Wer anrief, kurbelte am eigenen Apparat: Der Strom zog im Schrank den Riegel weg, die Klappe fiel und schaltete, etwa nachts, eine Schnarre ein, bis jemand sie wieder hob; unsere gibt früher Ruhe. Bei rund 200 Kurbelumdrehungen in der Minute und einer Übersetzung von fünf zu eins liefert der Induktor knapp 17 Perioden je Sekunde, und bei jedem Richtungswechsel trifft der Klöppel eine der beiden Glockenschalen. Die Schnüre schnurren zurück, weil unter dem Tisch Gewichte an Rollen hängen. Die Stimmen sind Gemurmel im Telefonband von 300 bis 3400 Hz; ihr Klang und der Ton der Schnarre sind geschätzt, und die ferne Klingel haben wir dir dazugegeben.'
    },
    quellen: [
      { titel: 'Museum für Kommunikation Frankfurt: Exchange Here, How May We Help? (Google Arts & Culture, englisch)', url: 'https://artsandculture.google.com/story/-wVBHt0Ki7HnLA' },
      { titel: 'Cyclopedia of Telephony and Telegraphy, Band 1: Kurbelinduktor, Wecker, Klappen, Schnurgewichte und Nachtschnarre (Project Gutenberg)', url: 'https://gutenberg.org/files/15617/15617-h/15617-h.htm' },
      { titel: 'Wikipedia: Klappenschrank', url: 'https://de.wikipedia.org/wiki/Klappenschrank' },
      { titel: 'Wikipedia: Telefonist', url: 'https://de.wikipedia.org/wiki/Telefonist' },
      { titel: 'Hannover.de: Hannoversches Fernmeldemuseum, die Handvermittlung aus Uetze', url: 'https://www.hannover.de/Kultur-Freizeit/Museen-Ausstellungen/Museumsf%C3%BChrer/Museen-von-A-bis-Z/Hannoversches-Fernmeldemuseum' },
      { titel: 'Museum für Kommunikation Bern: Verbunden mit der Welt. Die historischen Telefonzentralen, mit der Frage „Was beliebt?“ und der Klage über das Mithören (PDF)', url: 'https://www.mfk.ch/fileadmin/files/02_Forschen/01_Sammlung/04_Entdecken/20210623_Publikation_Telefonzentralen_Jaq-TH.pdf' },
      { titel: 'Wikipedia: Kurbelinduktor', url: 'https://de.wikipedia.org/wiki/Kurbelinduktor' },
      { titel: 'Wikipedia: Voice frequency, das Telefonband von 300 bis 3400 Hz', url: 'https://en.wikipedia.org/wiki/Voice_frequency' }
    ],
    mini: MINI,
    probe(k, t) {                                                       // Klappe, Schnarre, Stöpsel, ein Wort, Kurbel und Klingel
      klappeFaellt(k, t + .02); schnarren(k, t + .1, .5, .9); stoepselRein(k, t + .74, 1.1);
      const s = stimme(k.ctx, 'Hier Amt?', AMTSTIMME); spiele(k, s.b, t + .9, .75, weg(k).ohr);
      const a = t + 1.62, dauer = 1; for (let i = 0, z = 0; z < dauer; i++) { const v = 3.33 * Math.min(1, .45 + z * 2.4) * (z > .85 ? .8 : 1), u = v / 3.33; ankerschlag(k, a + z, u); spiele(k, glocke(k.ctx, i % 2), a + z, .15 * u * zufall(.75, 1.1), weg(k).fern); z += 1 / (v * 10); }
      const r = k.rauschen('rosa'), f = k.ctx.createBiquadFilter(), g = k.ctx.createGain(); f.type = 'bandpass'; f.Q.value = .9; f.frequency.setValueAtTime(600, a); f.frequency.linearRampToValueAtTime(1900, a + .4); g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(.24, a + .3); g.gain.setValueAtTime(.24, a + dauer - .15); g.gain.linearRampToValueAtTime(0, a + dauer + .05); r.connect(f).connect(g).connect(weg(k).holz); r.start(a); r.stop(a + dauer + .1);
      return 2.95;
    },
    aufbau
  });
})();
