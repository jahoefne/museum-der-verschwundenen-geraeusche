/* Morsetaste mit Morseschreiber nach dem Normalfarbschreiber der Reichstelegraphie, dazu ein Empfänger für den Funk. */
(() => {
  'use strict';
  const X = 'morsetaste', zufall = (a, b) => a + Math.random() * (b - a), klemme = (x, a, b) => Math.max(a, Math.min(b, x)), misch = (a, b, u) => a + (b - a) * u;

  /* ---------- Alphabet, Lesen, Antworten ---------- */
  const ABC = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..', 'Ä': '.-.-', 'Ö': '---.', 'Ü': '..--', CH: '----' };
  const MEHR = { 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.', '.': '.-.-.-', ',': '--..--', '?': '..--..', '-': '-....-', '/': '-..-.', '+': '.-.-.', '=': '-...-' };
  const CODE = { ...ABC, ...MEHR, SOS: '...---...' }, LESE = Object.fromEntries(Object.entries(CODE).map(([z, c]) => [c, z]));
  const zeichenVon = c => LESE[c] || (/^\.{7,}$/.test(c) ? 'irr' : '*');          // acht Punkte heißen Irrung
  const mitte = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

  /* Wo trennen sich kurz und lang? Gesucht ist die deutlichste Lücke in der Nähe dessen, was bisher galt. */
  function trenne(werte, vorgabe, mind) {
    const s = [...werte].sort((a, b) => a - b); let beste = 0, wo = 0;
    for (let i = 1; i < s.length; i++) { const r = s[i] / s[i - 1], m = Math.sqrt(s[i] * s[i - 1]), wert = Math.log(r) - 0.45 * Math.abs(Math.log(m / vorgabe)); if (r > mind && wert > beste) { beste = wert; wo = m; } }
    return wo;
  }
  /* Liest frei gegebene Zeichen. marken: { a, e } in Sekunden; lern: { strich, luecke } sind die zuletzt gelernten Grenzen.
     Jedes Zeichen wird im Vergleich mit seinen Nachbarn beurteilt, darum darf das Tempo unterwegs schwanken. */
  function hand(m, lern) {
    const D = m.map(x => Math.max(0.025, x.e - x.a)), G = m.slice(1).map((x, i) => Math.max(0.01, x.a - m[i].e)), nah = (a, i, n) => a.slice(Math.max(0, i - n), i + n + 1), lang = [], grenze = [];
    for (let i = 0; i < m.length; i++) {
      const w = nah(D, i, 9); let g = trenne(w, lern.strich, 1.65);
      if (!g) {                                                                    // alle gleich lang: Die Pausen verraten, ob es Punkte oder Striche sind
        const p = nah(G, i, 9).filter(x => x < 3 * mitte(w)); g = lern.strich * (p.length > 1 ? klemme(Math.pow(1.6 * mitte(p) / mitte(w), 0.8), 0.6, 1.7) : 1);
      }
      grenze.push(g); lang.push(D[i] > g);
    }
    const punkte = D.filter((_, i) => !lang[i]), striche = D.filter((_, i) => lang[i]), u = punkte.length ? mitte(punkte) : striche.length ? mitte(striche) / 3 : lern.strich / 1.8;
    const zwischen = G.map((_, i) => trenne(nah(G, i, 9), 2.2 * u, 1.5) || klemme(lern.luecke, 1.8 * u, 4.2 * u));
    const weit = G.filter((g, i) => g > zwischen[i]), wort = weit.length > 1 ? trenne(weit, Math.max(5 * u, 2.2 * mitte(weit)), 1.9) || Math.max(5 * u, 2.2 * mitte(weit)) : Math.max(5 * u, 2.4 * (zwischen.at(-1) || lern.luecke));
    const gruppen = []; let code = '', von = 0;
    for (let i = 0; i < m.length; i++) { code += lang[i] ? '-' : '.'; if (i === m.length - 1 || G[i] > zwischen[i]) { gruppen.push({ von, bis: i, code, text: zeichenVon(code), abstand: von > 0 && G[von - 1] > wort }); code = ''; von = i + 1; } }
    return { gruppen, u, strich: grenze.at(-1) || lern.strich, luecke: zwischen.length ? mitte(zwischen) : lern.luecke };
  }
  /* Marken mit z stammen von der Mechanik und tragen ihr Zeichen schon bei sich. */
  function lesen(marken, lern) {
    const g = []; let stand = null;
    for (let i = 0, j; i < marken.length; i = j) {
      const z = marken[i].z; j = i; while (j < marken.length && marken[j].z === z) j++;
      if (z) g.push({ von: i, bis: j - 1, code: z.code, text: z.text, abstand: z.abstand && i > 0 });
      else { stand = hand(marken.slice(i, j), lern); for (const x of stand.gruppen) g.push({ ...x, von: x.von + i, bis: x.bis + i, abstand: x.abstand || (x.von === 0 && i > 0 && marken[i].a - marken[i - 1].e > 1.2) }); }
    }
    return { gruppen: g, stand };
  }
  function textVon(gruppen) {
    let s = ''; for (const g of gruppen) { if (g.text === 'irr') s = s.replace(/\s*\S*\s*$/, ''); else s += (g.abstand && s ? ' ' : '') + g.text; }
    const w = s.split(' '); return w.length > 2 && w.every(x => x.length === 1) ? w.join('') : s;    // wer nach jedem Buchstaben nachschlägt, meint trotzdem ein Wort
  }
  /* Zerlegt Klartext in Tastendrucke: { a, d, z } in Punktlängen. Strich 3, im Zeichen 1, zwischen Zeichen 3, zwischen Wörtern 7. */
  const nurMorsbar = s => s.toUpperCase().replace(/ẞ|ß/g, 'SS').replace(/[^A-ZÄÖÜ0-9.,?\-/+= ]/g, '').replace(/\s+/g, ' ').trim();
  function zerlege(text) {
    const el = []; let t = 0, abstand = false;
    for (const wort of nurMorsbar(text).split(' ')) {
      for (const text of wort === 'SOS' ? ['SOS'] : wort.match(/CH|./g) || []) {
        const z = { text, code: CODE[text], abstand }; abstand = false;
        for (const c of z.code) { const d = c === '-' ? 3 : 1; el.push({ a: t, d, z }); t += d + 1; } t += 2; z.letzte = el.at(-1);
      }
      t += 4; abstand = true;
    }
    return el;
  }

  const NAMEN = new Set('ADA ADAM AGNES ALEX ALEXANDER ALINA ALMA AMELIE ANDREA ANDREAS ANGELA ANJA ANKE ANNA ANNE ANTON ARNE ARTHUR AXEL AYSE BARBARA BEN BENJAMIN BERND BERTA BIRGIT BJOERN BRIGITTE BRUNO CARL CARLA CARLO CAROLIN CHARLOTTE CHRISTIAN CHRISTINA CHRISTOPH CLARA CLAUDIA CORNELIA DANIEL DANIELA DAVID DENNIS DIETER DIRK DORIS EDITH ELENA ELIAS ELISA ELISABETH ELKE ELLA ELSA EMIL EMILIA EMMA ERIK ERNA ERNST ESRA EVA FABIAN FATMA FELIX FINN FLORIAN FRANK FRANZ FRANZISKA FRIDA FRIEDA FRIEDRICH FRITZ GABI GEORG GERD GERDA GISELA GRETA GUENTER HANNA HANNAH HANNES HANS HEIDI HEIKE HEINZ HELGA HELMUT HENRI HENRY HILDE HORST IDA INA INGE INGRID IRENE IRIS JAN JANA JENS JOHANNA JOHANNES JONAS JONATHAN JOSEF JULIA JULIAN JULIUS KAI KARIN KARL KATHARINA KATJA KATRIN KERSTIN KLARA KLAUS KURT LARA LARS LAURA LEA LENA LENI LEO LEON LEONIE LINA LINUS LISA LOTTE LOUIS LOUISA LUCA LUCAS LUIS LUISA LUISE LUKAS MAIK MANFRED MANUEL MARA MARC MARCEL MARCO MARCUS MARGARETE MARIA MARIE MARIO MARION MARK MARKUS MARLENE MARTA MARTIN MARTINA MATHILDA MATTHIAS MAX MAYA MEHMET MELANIE MIA MICHAEL MIRA MONA MONIKA MORITZ MUSTAFA NADINE NELE NICO NICOLE NIKLAS NILS NINA NOAH NORA OLAF OLGA OLIVER OLIVIA OSKAR OTTO PATRICK PAUL PAULA PAULINE PETER PETRA PHILIPP PIA RAINER RALF RENATE RICHARD RITA ROBERT ROLF ROSA RUDI RUTH SABINE SANDRA SARA SARAH SEBASTIAN SELMA SILKE SIMON SOFIA SONJA SOPHIE STEFAN STEFANIE STEFFEN SUSANNE SVEN TANJA THEO THERESA THOMAS TILL TIM TINA TOBIAS TOM ULI ULLA ULRICH URSULA UTE UWE VERA VIKTOR VOLKER WALTER WERNER WILLI WOLFGANG YUSUF'.split(' '));
  const glatt = s => s.replace(/Ä/g, 'AE').replace(/Ö/g, 'OE').replace(/Ü/g, 'UE');
  const sprechbar = w => /[AEIOUYÄÖÜ]/.test(w) && !/[^AEIOUYÄÖÜ]{8}|(.)\1\1/.test(w) && w.length > 1;

  /* Was die Gegenstelle erwidert. lage: { funk, ort, name, frage, tempo }; Rückgabe { text, notiz, name, frage }. */
  function erwidere(text, lage) {
    const t = glatt(text).replace(/[+=.,]/g, ' ').replace(/\s+/g, ' ').trim(), worte = t.split(' '), eng = t.replace(/ /g, ''), { funk, ort, name } = lage, hat = r => r.test(t), an = name ? ' ' + name : '', n = (text, notiz = '', mehr = {}) => ({ text, notiz, ...mehr });
    const taufe = w => n('MOIN ' + w, `${ort} merkt sich deinen Namen.`, { name: w });
    const sterne = (t.match(/\*/g) || []).length;
    if (!eng || sterne && sterne >= eng.length / 3) return n('WIE BITTE?', `${ort} konnte ${sterne > 1 ? sterne + ' Zeichen' : 'ein Zeichen'} nicht lesen. Ein Strich ist dreimal so lang wie ein Punkt.`);
    if (/^(SOS)+$/.test(eng)) return funk ? n('WO SEID IHR?', 'Bei SOS mussten auf See alle anderen Funker sofort schweigen.', { frage: 'ort' }) : n('SOS? NIE GEHÖRT', 'SOS war ein Zeichen für den Funk auf See, 1906 in Berlin international vereinbart. Unser Mann am Draht kennt es nicht.');
    if (lage.frage === 'ort' && sprechbar(eng)) return n('HILFE KOMMT', `Als Ort steht jetzt „${text}“ im Funktagebuch.`);
    const vor = t.match(/^(?:HIER (?:IST |SPRICHT )?|ICH BIN |ICH HEISSE |MEIN NAME IST )([A-Z]+)$/);
    if (vor && sprechbar(vor[1])) return taufe(text.trim().split(' ').at(-1));
    if (hat(/^(HALLO|MOIN|HI|HEY|SERVUS|GRUESS GOTT|GUTEN (TAG|MORGEN|ABEND)|TAG|AHOI|CQ|QRL)\b/)) { const w = worte.at(-1); return NAMEN.has(w) ? taufe(w) : name ? n('MOIN' + an) : n('MOIN. WER DA?', '', { frage: 'name' }); }
    if (worte.length === 1 && NAMEN.has(eng)) return taufe(text.trim());
    if (hat(/\b(CUXHAVEN|NORDDEICH|DAN|KND|KAV)\b/)) return n('JA HIER');
    if (hat(/MORSE|GERKE/)) return n('WELCHE EHRE', 'Das Alphabet auf der Tafel geht auf Friedrich Gerke zurück. Er schrieb Morses Code 1848 für die Linie Hamburg–Cuxhaven um.');
    if (hat(/PARIS/)) return n('TEMPO ' + klemme(lage.tempo, 1, 60), `An „Paris“ misst man das Morsetempo. Du gibst etwa ${klemme(lage.tempo, 1, 60)} Wörter in der Minute.`);
    if (hat(/WETTER|REGEN|STURM|WIND/)) return funk ? n('WIND NW 7') : n('ES REGNET');
    if (hat(/UHRZEIT|SPAET|WELCHE ZEIT|^ZEIT/)) { const d = new Date(); return n(`${d.getHours()} UHR ${d.getMinutes() || ''}`.trim()); }
    if (hat(/LIEB|KUSS|HERZ|SCHATZ/)) return n('BITTE DIENSTLICH');
    if (hat(/DOOF|IDIOT|BLOED|SCHEISS|MIST|ARSCH|DUMM|FUCK|KACK/)) return n('NA NA NA');
    if (hat(/TSCHUESS|SCHLUSS|\bENDE\b|\bADE\b|GUTE NACHT|WIEDERSEHEN|\bBYE\b/)) return n('TSCHÜSS' + an);
    if (hat(/DANKE/)) return n('GERN' + an);
    if (hat(/HILFE/)) return n('WAS IST LOS?');
    if (hat(/^(JA|JAWOHL|OK)\b/)) return n('GUT' + an);
    if (hat(/^(NEIN|NEE|NOE)\b/)) return n('SCHADE');
    if (hat(/TEST|^V+$/)) return n('KOMMT AN');
    if (hat(/WIE GEHT/)) return n('GUT. UND DIR?');
    if (hat(/^WER\b/)) return n('HIER ' + ort.toUpperCase());
    if (hat(/^WO\b/)) return n(funk ? 'AN DER NORDSEE' : 'AN DER ELBE');
    if (eng.length > 2 && /^[EISH5]+$/.test(eng) && !/^(EIS|SIE|SEI|HEISS|SEHE|EHE|HIE)$/.test(eng)) return n('LÄNGER DRÜCKEN', 'Lauter Punkte. Für einen Strich hältst du die Taste etwa dreimal so lange.');
    if (eng.length > 1 && /^(T|M|O|CH|0)+$/.test(eng) && !/^(OMO|OTTO|MOTTO)$/.test(eng)) return n('KÜRZER TIPPEN', 'Lauter Striche. Für einen Punkt tippst du die Taste nur kurz an.');
    if (lage.frage === 'name' && worte.length < 3 && sprechbar(eng)) return taufe(text.trim().split(' ').at(-1));
    if (/^\d+$/.test(eng)) return n(eng.length < 5 ? String(+eng + 1) : 'ZU VIELE ZAHLEN', eng.length < 5 ? `${ort} zählt weiter.` : '');
    if (eng.length === 1) return n(eng + ' GELESEN', 'Ein Buchstabe kam an. Gib ruhig ein ganzes Wort.');
    if (/\?$/.test(eng) || hat(/^(WAS|WANN|WIE|WARUM|WELCHE)\b/)) return n('WEISS NICHT');
    if (!worte.some(sprechbar)) return n('UNSINN?', `${ort} las „${text}“ und hält das für Unsinn.`);
    const w = text.replace(/[^A-ZÄÖÜ0-9 ]/g, '').split(' ').filter(sprechbar).sort((a, b) => b.length - a.length)[0], kurz = w.length > 11 ? 'LANGES WORT' : w;
    const wahl = kurz !== w ? ['LANGES WORT'] : [w + '? ERZÄHL', w + ' NOTIERT', w + '? SO SO', w + ' KAM AN']; return n(wahl[Math.floor(Math.random() * wahl.length)]);
  }

  /* ---------- Klang ---------- */
  const lager = new WeakMap(), pulte = new WeakMap();
  const merk = (ctx, name, fn) => { const l = lager.get(ctx) || lager.set(ctx, {}).get(ctx); return l[name] || (l[name] = fn()); };
  function puffer(ctx, sek, fn) { const sr = ctx.sampleRate, b = ctx.createBuffer(1, Math.ceil(sek * sr), sr); fn(b.getChannelData(0), sr); return b; }
  /* Nahtlose Schleife: Das überstehende Ende wird in den Anfang geblendet. */
  function schleife(ctx, sek, fn) {
    return puffer(ctx, sek, (d, sr) => { const x = Math.floor(0.12 * sr), lang = new Float32Array(d.length + x); fn(lang, sr); d.set(lang.subarray(0, d.length)); for (let i = 0; i < x; i++) { const u = i / x; d[i] = d[i] * u + lang[d.length + i] * (1 - u); } });
  }
  /* Gedämpfte Eigentöne und ein kurzer Rauschstoß, direkt in den Puffer gerechnet. moden: [Hz, Pegel, Sekunden bis -60 dB] */
  function schlag(d, sr, t, pegel, moden, rausch = 0, rdauer = 0.0015) {
    const o = Math.max(0, Math.round(t * sr));
    for (const [f, p, ab] of moden) {
      const w = 2 * Math.PI * f * zufall(0.985, 1.015) / sr, a = Math.exp(-6.9 / (ab * sr)); let e = pegel * p;
      for (let i = 0; o + i < d.length && e > 2e-5; i++) { d[o + i] += e * Math.sin(w * i) * Math.min(1, i / 6); e *= a; }
    }
    if (rausch) { let v = 0, e = pegel * rausch; const a = Math.exp(-1 / (rdauer * sr)); for (let i = 0; o + i < d.length && e > 2e-5; i++) { const x = Math.random() * 2 - 1; d[o + i] += e * (x - v) * 0.6; v = x; e *= a; } }
  }
  function filter(typ, f, q, sr) {                                           // Biquad als Funktion
    const w = 2 * Math.PI * f / sr, al = Math.sin(w) / (2 * q), c = Math.cos(w), a0 = 1 + al, b0 = typ === 'bp' ? al : typ === 'tp' ? (1 - c) / 2 : (1 + c) / 2, b1 = typ === 'bp' ? 0 : typ === 'tp' ? 1 - c : -1 - c, b2 = typ === 'bp' ? -al : b0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return x => { const y = (b0 * x + b1 * x1 + b2 * x2 + 2 * c * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
  }

  /* Messing auf Holzkasten: trocken, etwas Kasten, wenig Zimmer. */
  function pult(k) {
    const bus = k.aus; let p = pulte.get(bus);
    if (!p) { p = k.ctx.createBiquadFilter(); p.type = 'lowpass'; p.frequency.value = 6800; p.Q.value = 0.6; p.connect(bus); p.connect(k.hall('gehaeuse', 0.2)); p.connect(k.hall('zimmer', 0.09)); pulte.set(bus, p); }
    return p;
  }
  function spiele(k, b, t, pegel = 1, { ziel = pult(k), tempo = 1, rund = false } = {}) {
    const q = k.merke(k.ctx.createBufferSource()), g = k.ctx.createGain(); q.buffer = b; q.playbackRate.value = tempo; q.loop = rund; g.gain.value = pegel; q.connect(g).connect(ziel); q.start(t); return { q, g };
  }
  /* Vier Schläge je Zeichen. Beim Drücken trifft der Tastenhebel die vordere Schiene und der Magnet zieht den Schreibhebel hart auf die untere Schraube.
     Beim Loslassen wirft die Feder den Tastenhebel auf die hintere Schiene, der Schreibhebel fällt weicher an die obere Schraube zurück. */
  const SCHLAEGE = {
    tasteAb: (d, sr) => { schlag(d, sr, 0, 0.42, [[196, 0.55, 0.07], [418, 0.6, 0.05], [1010, 0.5, 0.032], [1930, 0.5, 0.022], [3050, 0.4, 0.014]], 0.35, 0.0011); schlag(d, sr, zufall(0.005, 0.008), 0.12, [[1500, 0.5, 0.015], [2600, 0.4, 0.01]], 0.2); },
    tasteAuf: (d, sr) => { schlag(d, sr, 0, 0.4, [[238, 0.65, 0.08], [545, 0.6, 0.055], [1240, 0.42, 0.035], [2250, 0.28, 0.02], [3400, 0.16, 0.012]], 0.24, 0.0016); schlag(d, sr, zufall(0.013, 0.019), 0.17, [[260, 0.5, 0.05], [610, 0.6, 0.04], [1320, 0.4, 0.02]], 0.2); schlag(d, sr, 0.002, 0.035, [[312, 0.6, 0.16], [787, 0.5, 0.12]]); },
    ankerAn: (d, sr) => { schlag(d, sr, 0, 0.6, [[655, 0.4, 0.045], [1480, 0.5, 0.034], [2620, 0.6, 0.03], [3880, 0.38, 0.02], [5050, 0.08, 0.01]], 0.4, 0.0009); schlag(d, sr, zufall(0.004, 0.0065), 0.2, [[1520, 0.4, 0.02], [2700, 0.5, 0.016]], 0.25); },
    ankerAb: (d, sr) => { schlag(d, sr, 0, 0.42, [[352, 0.6, 0.06], [864, 0.6, 0.045], [1690, 0.46, 0.03], [2710, 0.24, 0.018]], 0.24, 0.0014); schlag(d, sr, zufall(0.008, 0.012), 0.12, [[900, 0.5, 0.03], [1750, 0.4, 0.02]], 0.15); },
    zahn: (d, sr) => { schlag(d, sr, 0, 0.4, [[430, 0.4, 0.04], [1310, 0.5, 0.024], [2380, 0.45, 0.016], [3600, 0.2, 0.01]], 0.3, 0.001); schlag(d, sr, 0.009, 0.14, [[880, 0.5, 0.03], [1900, 0.4, 0.015]], 0.2); },
    messer: (d, sr) => { schlag(d, sr, 0, 0.45, [[270, 0.6, 0.07], [720, 0.6, 0.05], [1650, 0.5, 0.035], [2900, 0.35, 0.02]], 0.35, 0.002); const f = filter('bp', 2400, 1.2, sr); for (let i = 0; i < 0.05 * sr; i++) d[i] += 0.12 * f(Math.random() * 2 - 1) * Math.sin(Math.PI * i / (0.05 * sr)); schlag(d, sr, 0.052, 0.35, [[230, 0.7, 0.08], [540, 0.5, 0.05], [1380, 0.4, 0.03]], 0.25, 0.002); },
    bremse: (d, sr) => { schlag(d, sr, 0, 0.3, [[310, 0.6, 0.05], [940, 0.4, 0.03], [2100, 0.25, 0.015]], 0.3, 0.003); }
  };
  const klopf = (k, art, t, pegel = 1) => spiele(k, merk(k.ctx, art + Math.floor(Math.random() * 5), () => puffer(k.ctx, 0.2, SCHLAEGE[art])), t, pegel * zufall(0.88, 1.08), { tempo: zufall(0.975, 1.025) });
  const ANZUG = 0.011, ABFALL = 0.007;                                       // der Magnet braucht einen Moment
  function drueck(k, t, pegel, taste = true) { if (taste) klopf(k, 'tasteAb', t, 0.68 * pegel); klopf(k, 'ankerAn', t + ANZUG, 0.86 * pegel); }
  function loese(k, t, pegel, taste = true) { if (taste) klopf(k, 'tasteAuf', t, 0.8 * pegel); klopf(k, 'ankerAb', t + ABFALL, 0.9 * pegel); }

  /* Laufwerk: Der zweiflügelige Windfang dreht sich rund 3040-mal je Minute, also 50,75-mal je Sekunde. Er schlägt Luft, und die Räder davor klicken im passenden Verhältnis. */
  const laufwerk = ctx => merk(ctx, 'laufwerk', () => schleife(ctx, 4, (d, sr) => {
    const F = 50.75, luft = filter('bp', 760, 0.7, sr), hell = filter('bp', 2300, 1.1, sr), brumm = filter('tp', 210, 0.8, sr);
    for (let i = 0; i < d.length; i++) {
      const s = i / sr, fl = (0.5 + 0.5 * Math.cos(4 * Math.PI * F * s)) ** 2, ei = 1 + 0.35 * Math.sin(2 * Math.PI * 1.75 * s), r = Math.random() * 2 - 1;
      d[i] = 0.34 * luft(r) * (0.25 + fl) * ei + 0.1 * hell(r) * (0.4 + 0.6 * fl) + 0.05 * brumm(r) + 0.012 * ei * Math.sin(2 * Math.PI * 2 * F * s) + 0.007 * Math.sin(2 * Math.PI * 4 * F * s + 1);
    }
    const streu = Array.from({ length: 64 }, () => zufall(0.6, 1.25));
    for (let n = 0, t; (t = n / F) < d.length / sr; n++) schlag(d, sr, t, 0.035 * streu[n % 29], [[1180, 0.5, 0.012], [2350, 0.4, 0.008]], 0.12, 0.0008);
    for (let n = 0, t; (t = n / 14) < d.length / sr; n++) schlag(d, sr, t + 0.004 * streu[n % 8], 0.11 * streu[(n % 8) + 30], [[690, 0.6, 0.022], [1540, 0.5, 0.014], [2900, 0.25, 0.008]], 0.2, 0.0009);
    for (let n = 0, t; (t = n / 2) < d.length / sr; n++) schlag(d, sr, t + 0.03, 0.1 * streu[(n % 8) + 40], [[240, 0.7, 0.05], [580, 0.5, 0.03]], 0.12, 0.002);
  }));

  /* Drei Sendearten von Norddeich. Der Knallfunkensender knarrt mit rund 30 Funken je Sekunde, der Löschfunkensender singt mit rund 1000,
     der Röhrensender ist selbst stumm: Seinen Ton erzeugt erst der Empfänger, darum wandert die Höhe beim Abstimmen. */
  const SENDER = [
    { jahr: 1907, ort: -0.8, ruf: 'KND', art: 'Knallfunkensender', satz: 'Knallfunken: etwa 30 Funken je Sekunde, darum knarrt es.' },
    { jahr: 1913, ort: 0, ruf: 'KAV', art: 'Löschfunkensender', satz: 'Löschfunken: etwa 1000 Funken je Sekunde, darum singt es.' },
    { jahr: 1995, ort: 0.8, ruf: 'DAN', art: 'Pfeifton', satz: 'Der Pfeifton entsteht im Empfänger. Dreh weiter, und er ändert seine Höhe.' }];
  const naehe = (skala, i) => Math.exp(-(((skala - SENDER[i].ort) / 0.14) ** 2)), pfeife = skala => Math.abs(820 + (skala - 0.8) * 2600);
  const knallfunken = ctx => merk(ctx, 'knall', () => schleife(ctx, 2, (d, sr) => {
    const a = filter('bp', 1150, 1.5, sr), b = filter('bp', 2300, 2, sr), p = new Float32Array(d.length);
    for (let n = 0; n < 63; n++) { const o = Math.floor((n / 30 + zufall(-0.0025, 0.0025) + 0.004) * sr), st = zufall(0.65, 1.1); for (let i = 0; i < 0.011 * sr && o + i < d.length; i++) p[o + i] += st * (Math.random() * 2 - 1) * Math.exp(-i / (0.0024 * sr)); }
    for (let i = 0; i < d.length; i++) d[i] = Math.tanh(2.6 * a(p[i]) + 1.5 * b(p[i]));
  }));
  const loeschfunken = ctx => merk(ctx, 'loesch', () => schleife(ctx, 2, (d, sr) => {
    const l = filter('tp', 2700, 0.7, sr); let ph = 0, st = 1; for (let i = 0; i < d.length; i++) { ph += (1000 + 3 * Math.sin(2 * Math.PI * 1.5 * i / sr)) / sr; if (ph >= 1) { ph -= 1; st = zufall(0.78, 1.12); } d[i] = 1.5 * l(st * (Math.exp(-ph * 5) - 0.2)); }
  }));
  const aether = ctx => merk(ctx, 'aether', () => schleife(ctx, 7, (d, sr) => {
    const f = filter('bp', 1050, 0.55, sr); for (let i = 0; i < d.length; i++) { const s = i / sr; d[i] = 0.5 * f(Math.random() * 2 - 1) * (1 + 0.22 * Math.sin(2 * Math.PI * s * 3 / 7) + 0.16 * Math.sin(2 * Math.PI * s * 8 / 7 + 2)); }
    for (let n = 0; n < 60; n++) { const t = zufall(0, 7), p = 0.55 * Math.random() ** 3 + 0.05, l = zufall(0.001, 0.006); schlag(d, sr, t, p, [[zufall(700, 1600), 0.4, l * 4]], 0.8, l); }      // Luftstörungen knacken
  }));

  /* Empfänger mit Kopfhörer: Alles läuft durch das enge Band der Hörmuschel. eigen und fern sind die beiden Tore für die Morsezeichen. */
  function funkAuf(k, t, skala) {
    const c = k.ctx, g = v => { const x = c.createGain(); x.gain.value = v; return x; }, bq = (type, f, q, gain = 0) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; x.gain.value = gain; return x; };
    const mix = g(1), aus = g(0), traeger = g(1), eigen = g(0), fern = g(0), schwund = g(0.72), rausch = g(0.11);
    mix.connect(bq('highpass', 260, 0.6)).connect(bq('peaking', 980, 1.1, 5)).connect(bq('lowpass', 3000, 0.8)).connect(bq('lowpass', 4200, 0.6)).connect(aus).connect(k.aus);
    aus.gain.setValueAtTime(0, t); aus.gain.linearRampToValueAtTime(1, t + 0.35);
    spiele(k, aether(c), t, 1, { ziel: rausch, rund: true }); rausch.connect(mix);
    const o = k.merke(c.createOscillator()); o.frequency.value = pfeife(skala); o.start(t);
    const nah = SENDER.map((_, i) => g(naehe(skala, i))); spiele(k, knallfunken(c), t, 0.42, { ziel: nah[0], rund: true }); spiele(k, loeschfunken(c), t, 0.16, { ziel: nah[1], rund: true }); o.connect(g(0.16)).connect(nah[2]); nah.forEach(x => x.connect(traeger));
    traeger.connect(eigen).connect(mix); traeger.connect(fern).connect(schwund).connect(mix);
    for (const [f, tief] of [[0.19, 0.2], [0.47, 0.12]]) { const l = k.merke(c.createOscillator()); l.frequency.value = f * zufall(0.8, 1.2); l.connect(g(tief)).connect(schwund.gain); l.start(t); }
    return { eigen: eigen.gain, fern: fern.gain, aus: aus.gain, stimm(s) { const j = k.jetzt; o.frequency.setTargetAtTime(pfeife(s), j, 0.012); nah.forEach((x, i) => x.gain.setTargetAtTime(naehe(s, i), j, 0.015)); } };
  }
  /* Tonanfang und Tonende laufen über 5 ms, sonst knackt es. */
  const tor = (p, an, t, voll = 1) => { p.setValueAtTime(an ? 0 : voll, t); p.linearRampToValueAtTime(an ? voll : 0, t + 0.005); };

  /* ---------- Zeichnung ---------- */
  const M = { hell: '#f7de96', licht: '#e6c164', grund: '#cfa347', mittel: '#b88b33', dunkel: '#94701f', tief: '#694b16', nacht: '#43300f' };       // Messing
  const H = { hell: '#c98459', licht: '#a9603a', grund: '#8f4b2b', mittel: '#7b3f23', dunkel: '#64311a', tief: '#472010' };                          // Mahagoni
  const T = { hell: '#e9c08a', licht: '#d6a56a', grund: '#bd8752', mittel: '#a97443', dunkel: '#8f5f34', tief: '#6b4522' };                          // Eiche des Tischs
  const E = { hell: '#77727e', licht: '#47434d', grund: '#2b282f', dunkel: '#19171c' };                                                               // Ebonit
  const S = { hell: '#f2f4f4', grund: '#bfc7c9', dunkel: '#868f93', tief: '#596165' };                                                                // Stahl
  const C = { hell: '#fffdf5', grund: '#faf2de', dunkel: '#e2d5b8', tief: '#b8a987' };                                                                // Papier
  const TINTE = '#28305f';
  /* Grundform mit Lichtkante oben links und Schattenfläche unten rechts, beides auf die Form beschnitten. */
  const form = (id, d, [hell, grund, dunkel], [lx, ly] = [2, 2.4], [sx, sy] = [4, 5], innen = '') =>
    `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})"><path d="${d}" fill="${hell}"/><path d="${d}" fill="${grund}" transform="translate(${lx} ${ly})"/>${innen}<path d="M-900-900H900V900H-900Z${d}" fill-rule="evenodd" fill="${dunkel}" transform="translate(${-sx} ${-sy})"/></g>`;
  const kasten = (x, y, b, h, r = 0) => r ? `M${x + r} ${y}h${b - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${2 * r - b}q${-r} 0 ${-r} ${-r}v${2 * r - h}q0 ${-r} ${r} ${-r}z` : `M${x} ${y}h${b}v${h}h${-b}z`;
  const kreis = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
  const pol = (r, w) => { const b = w * Math.PI / 180; return [r * Math.cos(b), r * Math.sin(b)]; }, P = (r, w) => pol(r, w).map(x => x.toFixed(1)).join(' ');
  const rund = (id, x, y, r, [a, b, c]) => form(id, kreis(x, y, r), [a, b, c], [r * 0.09 + 0.6, r * 0.12 + 0.7], [r * 0.14, r * 0.18]);
  const schraube = (x, y, r = 4, w = 30) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${S.dunkel}"/><circle cx="${x - r * 0.12}" cy="${y - r * 0.16}" r="${r * 0.84}" fill="${S.grund}"/><path d="M${-r * 0.75}-.7h${r * 1.5}v1.4h${-r * 1.5}z" transform="translate(${x} ${y}) rotate(${w})" fill="${S.tief}"/>`;
  const zahnrad = (r, n, tief) => { let d = ''; for (let i = 0; i < n; i++) { const w = 360 / n, a = i * w; d += `${i ? 'L' : 'M'}${P(r - tief, a)}L${P(r, a + w * 0.2)}L${P(r, a + w * 0.5)}L${P(r - tief, a + w * 0.7)}`; } return d + 'Z'; };
  /* Gerändelter Schraubkopf, von der Seite gesehen */
  const raendel = (id, x, y, b, h, f = M) => form(id, kasten(x - b / 2, y, b, h, Math.min(2.5, h / 3)), [f.hell, f.grund, f.dunkel], [1.2, 1.6], [b * 0.2, 1.4], `<path d="${Array.from({ length: Math.floor(b / 3) }, (_, i) => `M${x - b / 2 + 2 + i * 3} ${y}v${h}`).join('')}" stroke="${f.dunkel}" stroke-width=".8" opacity=".55"/>`);

  /* Morseschreiber von vorn, Ursprung unten links am Holzkasten, 330 breit. Hinten liegt alles, was hinter dem Papier sitzt. */
  const PEN = [103, -181], TROMMEL = [161, -103];
  function schreiberHinten(p, gross) {
    return `${form(p + 'sk', kasten(3, -38, 324, 38, 2), [H.licht, H.mittel, H.tief], [2, 2], [5, 4])}
      ${form(p + 'sl', kasten(32, -33, 264, 29, 1), [H.hell, H.grund, H.dunkel], [1.6, 2], [3, 3], `<path d="M32-24c60 5 130-6 264 1v2c-130-7-200 5-264-1zM32-13c90-5 160 5 264-1v1.6c-104 6-180-4-264 1z" fill="${H.licht}" opacity=".5"/>`)}
      <path d="M4-63H326L332-52H-2Z" fill="${H.hell}"/><path d="M6-62H325L331-52H0Z" fill="${H.licht}"/>${form(p + 'sp', kasten(-2, -53, 334, 16, 3), [H.hell, H.grund, H.tief], [2, 2.4], [5, 4])}
      ${rund(p + 'sg', 164, -18, 9, [M.hell, M.grund, M.dunkel])}<circle cx="162" cy="-20.500" r="3" fill="${M.hell}"/>
      <path d="M222-62H318L325-56H226Z" fill="#000" opacity=".22"/>
      ${form(p + 'sb', kasten(16, -73, 300, 12, 2), [M.hell, M.grund, M.tief], [2, 2.6], [4, 3])}${schraube(26, -66.500, 3, 10)}${schraube(306, -66.500, 3, 70)}
      <path d="M36-218L44-224H224L220-218Z" fill="${M.hell}"/><path d="M42-219L46-223H222L219-219Z" fill="${M.licht}"/>
      ${form(p + 'sg1', kasten(35, -218, 186, 146), [M.hell, M.mittel, M.tief], [2.4, 2.4], [4, 0])}
      <path d="M43-209H212V-80H43Z" fill="${M.dunkel}"/><path d="M43-209H212V-204H49V-80H43Z" fill="${M.tief}"/><path d="M118-204H212V-176L150-80H60Z" fill="${M.mittel}" opacity=".55"/>
      ${gross ? `<g class="fluegel" transform="translate(66 0)"><path d="M-1.600-140H1.600V-82H-1.600Z" fill="${S.grund}"/><path class="blatt" d="M-12-124H12V-100H-12Z" fill="${M.hell}"/></g>
      <g transform="translate(172 -168)"><g class="r1"><path d="${zahnrad(35, 46, 3.4)}" fill="${M.licht}"/><path d="${kreis(0, 0, 28)}" fill="${M.grund}"/><path d="M0-28A28 28 0 0 1 28 0H0Z" fill="${M.licht}"/><path d="M0 28A28 28 0 0 1-28 0H0Z" fill="${M.licht}"/></g>${rund(p + 'sa1', 0, 0, 5, [S.hell, S.grund, S.dunkel])}</g>
      <g transform="translate(126 -190)"><g class="r2"><path d="${zahnrad(17, 24, 3)}" fill="${M.hell}"/><path d="M0-11A11 11 0 0 1 11 0H0ZM0 11A11 11 0 0 1-11 0H0Z" fill="${M.grund}"/></g>${rund(p + 'sa2', 0, 0, 3.4, [S.hell, S.grund, S.dunkel])}</g>` : `<circle cx="172" cy="-168" r="32" fill="${M.licht}"/><circle cx="172" cy="-168" r="7" fill="${M.tief}"/>`}
      <path d="M92-204H112L64-80H48V-100ZM122-204H128L80-80H74Z" fill="#fff" opacity=".13"/>
      ${gross ? `<path d="M34-60C26-100 24-150 34-170Q38-178 48-176L100-190" fill="none" stroke="${C.dunkel}" stroke-width="4"/><path d="M33-61C25-101 23-151 33-171Q37-179 47-177.500L99-191" fill="none" stroke="${C.hell}" stroke-width="2"/>` : ''}
      ${rund(p + 'sr', 40, -170, 9, [M.hell, M.grund, M.dunkel])}<circle cx="39.500" cy="-170.500" r="2.600" fill="${M.tief}"/>
      ${form(p + 'st', kasten(34, -156, 88, 15, 1), [M.hell, M.grund, M.tief], [2, 2.4], [3, 4])}<path d="M92-157h24v7q-12 6-24 0z" fill="${E.dunkel}"/>
      <path d="M190-66L206-140C214-150 212-90 204-66Z" fill="#000" opacity=".18"/>${rund(p + 'sf', ...TROMMEL, 46, [M.hell, M.grund, M.dunkel])}
      <path d="${kreis(TROMMEL[0], TROMMEL[1], 38)}${kreis(TROMMEL[0], TROMMEL[1], 36.500)}" fill-rule="evenodd" fill="${M.dunkel}"/><path d="M${TROMMEL[0]} ${TROMMEL[1]}L${TROMMEL[0] - 34} ${TROMMEL[1] - 13}A36.500 36.500 0 0 1 ${TROMMEL[0] - 10} ${TROMMEL[1] - 35}Z" fill="${M.licht}"/>
      ${magnet(p)}`;
  }
  function magnet(p) {
    return `${form(p + 'mf', 'M268-68H318L310-196Q309-204 300-204H284V-192H292Q298-190 298-184V-162H284V-150H298L296-72H268Z', [M.hell, M.grund, M.tief], [2, 2.4], [3.5, 2])}
      ${raendel(p + 'm1', 283, -218, 13, 9)}<path d="M281-209h4v24h-4z" fill="${M.tief}"/>${raendel(p + 'm2', 283, -146, 13, 8)}<path d="M281-168h4v24h-4z" fill="${M.tief}"/>
      ${form(p + 'mu', kasten(228, -84, 46, 11, 3), ['#e79a74', '#c86f49', '#8f4526'], [2, 2], [4, 3])}${form(p + 'ms', kasten(231, -146, 40, 63), [E.licht, E.grund, E.dunkel], [3, 0], [9, 0], `<path d="M236-146h5v63h-5z" fill="${E.hell}" opacity=".7"/>${Array.from({ length: 9 }, (_, i) => `<path d="M231 ${-139 + i * 7}h40v.8h-40z" fill="${E.dunkel}"/>`).join('')}`)}${form(p + 'mo', kasten(228, -155, 46, 11, 3), ['#e79a74', '#c86f49', '#8f4526'], [2, 2], [4, 3])}
      <path d="M240-170H262V-155H240Z" fill="${E.dunkel}"/>
      <path d="M206-224h7v8h-7z" fill="${M.tief}"/>${raendel(p + 'm3', 209, -231, 24, 8)}<path d="M231-222h10v36h-10z" fill="${M.grund}"/><path d="M231-222h3v36h-3z" fill="${M.hell}"/><path d="M237.500-222h3.500v36h-3.500z" fill="${M.dunkel}"/>${raendel(p + 'm4', 236, -232, 26, 8)}${rund(p + 'm5', 236, -193, 8, [M.hell, M.grund, M.dunkel])}`;
  }
  /* Vorn: Schreibhebel mit Farbrädchen, Andruckrolle, Griff der Federtrommel. */
  function schreiberVorn(p) {
    return `<g class="anker"><path d="M108-170L150-168C164-168 170-182 186-181L222-179V-173L188-174C174-174 168-161 152-161L108-163Z" fill="${S.dunkel}"/><path d="M108-170L150-168C164-168 170-182 186-181L222-179V-176L186-178C172-178 166-164 151-164.500L108-166.500Z" fill="${S.hell}"/>
        ${form(p + 'ah', kasten(218, -182, 74, 9, 1), [M.hell, M.grund, M.dunkel], [1.4, 1.8], [2, 2.4])}${rund(p + 'ar', 251, -177, 11, [E.hell, E.grund, E.dunkel])}<circle cx="251" cy="-177" r="5.500" fill="${S.tief}"/>
        ${rund(p + 'aw', PEN[0], -168, 12.500, [E.hell, E.grund, E.dunkel])}<circle cx="${PEN[0]}" cy="-168" r="4.400" fill="${S.grund}"/><g class="rad"><path d="M${PEN[0] - 0.8}-179v5h1.600v-5z" fill="${E.hell}"/></g></g>
      ${rund(p + 'aa', 222, -177, 6, [M.hell, M.grund, M.dunkel])}
      <path d="M100-207L122-224L127-219L107-198Z" fill="${M.dunkel}"/><path d="M100-207L122-224L124-222L103-203Z" fill="${M.hell}"/>${rund(p + 'ro', PEN[0], -202, 13, [E.hell, E.grund, E.dunkel])}${schraube(PEN[0], -202, 5, 50)}
      <g transform="translate(${TROMMEL})"><g class="dreh"><path d="M-44-3L46 7L44 17L-42 7Z" fill="#000" opacity=".22"/>${form(p + 'gg', 'M-43-11Q-45-11-45-9V8Q-45 11-42 11H42Q45 11 45 8V-9Q45-11 43-11Z', [E.hell, E.grund, E.dunkel], [2, 2.6], [4, 5])}${schraube(-27, 0, 5, 20)}${schraube(27, 0, 5, 80)}</g></g><g class="griff" transform="translate(${TROMMEL})"></g>`;
  }

  /* Taste von der Seite, Ursprung unten links am Grundbrett, 230 breit. Der Hebel kippt um die Stahlachse. */
  const ACHSE = [126, -66];
  function tasteSvg(p, gross) {
    const schiene = (n, x, b, y = -46) => form(p + 'ts' + n, kasten(x, y, b, -33 - y, 1.5), [M.hell, M.grund, M.dunkel], [1.8, 2.2], [3.5, 2.6]);
    return `<path d="M10-35H220L230-23H0Z" fill="${H.hell}"/><path d="M12-34H219L228-23H2Z" fill="${H.licht}"/>${form(p + 'tb', kasten(0, -24, 230, 24, 3), [H.hell, H.grund, H.tief], [2, 2.6], [6, 5], `<path d="M0-15c70 5 150-5 230 1v2c-90-6-160 4-230 0z" fill="${H.licht}" opacity=".5"/>`)}
      <path d="M66-33h34l-6 6H62zM112-33h42l-6 6h-40zM178-33h34l-6 6h-32z" fill="${H.tief}" opacity=".5"/>
      ${schiene(1, 61, 28)}${schiene(2, 106, 40)}${schiene(3, 173, 28)}<path d="M71-52h6v7h-6zM184-52h6v7h-6z" fill="${S.dunkel}"/><path d="M71-52h2.500v7H71zM184-52h2.500v7H184z" fill="${S.hell}"/>
      ${raendel(p + 'tk1', 96, -47, 10, 13)}${raendel(p + 'tk2', 208, -47, 10, 13)}
      ${gross ? `<path d="M158-58l-5 4 10 3.500-10 4 10 4-10 4 5 3" fill="none" stroke="${S.tief}" stroke-width="2.600" stroke-linejoin="round"/><path d="M157-59l-5 4 10 3.500-10 4 10 4-10 4" fill="none" stroke="${S.hell}" stroke-width="1.100" stroke-linejoin="round"/>` : `<path d="M154-58h8v24h-8z" fill="${S.grund}"/>`}
      <g class="hebel"><path d="M184.500-60h5v7h-5zM71.500-60h5v8h-5z" fill="${S.grund}"/><path d="M71.500-82h5v12h-5zM155.500-80h5v10h-5z" fill="${M.dunkel}"/>
        ${form(p + 'th', 'M54-74H210Q218-74 218-67T210-60H54Z', [M.hell, M.grund, M.dunkel], [2, 2.6], [3, 4])}
        ${raendel(p + 'th1', 74, -91, 20, 10)}${raendel(p + 'th2', 74, -78, 14, 5)}${raendel(p + 'th3', 158, -87, 16, 8)}
        <path d="M27-92h16l3 20H24z" fill="${E.dunkel}"/><path d="M27-92h6l-1 20h-8z" fill="${E.licht}"/>${form(p + 'tu', 'M10-77H62Q65-77 65-74V-60Q65-57 62-57H10Q3-57 3-67T10-77Z', [E.hell, E.grund, E.dunkel], [2, 2.4], [4, 5])}
        ${form(p + 'tn', 'M-3-103C-3-114 14-119 35-119S73-114 73-103C73-95 57-89 35-89S-3-95-3-103Z', [E.hell, E.grund, E.dunkel], [2, 2.6], [5, 6], `<path d="M4-107C6-113 20-116 35-116S62-113 66-107C60-104 48-102 35-102S10-104 4-107Z" fill="${E.licht}"/><path d="M12-109C16-113 26-114 34-114L33-111C26-111 20-110 14-107Z" fill="${E.hell}"/>`)}</g>
      ${form(p + 'tg', 'M112-34V-66Q112-80 126-80T140-66V-34Z', [M.hell, M.licht, M.dunkel], [2, 2.4], [5, 0])}${schraube(...ACHSE, 7, 35)}`;
  }

  /* Empfänger: Holzkasten mit Ebonitplatte, links die Abstimmung, rechts der Umschalter. */
  function skalaSvg(p) {
    return `<path d="M${P(40, -160)}A40 40 0 0 1 ${P(40, -20)}L${P(31, -20)}A31 31 0 0 0 ${P(31, -160)}Z" fill="#6f6652"/><path class="lichtband" d="M${P(39, -159)}A39 39 0 0 1 ${P(39, -21)}L${P(32, -21)}A32 32 0 0 0 ${P(32, -159)}Z" fill="#ffc861" opacity="0"/>
      <path d="${[-150, -90, -30].map(w => `M${P(40.500, w - 2)}L${P(40.500, w + 2)}L${P(30.500, w + 2)}L${P(30.500, w - 2)}Z`).join('')}" fill="${C.hell}"/>
      <g font-size="13" font-weight="650" fill="#f3e6c6" text-anchor="middle"><text x="-48" y="-25">1907</text><text x="0" y="-45">1913</text><text x="48" y="-25">1995</text></g>
      <g class="knauf" role="slider" tabindex="0" aria-label="Abstimmung des Empfängers" aria-valuemin="-100" aria-valuemax="100"><circle r="27" fill="transparent"/><g class="kdreh"><circle cx="2" cy="3" r="24" fill="#000" opacity=".35"/><path d="${zahnrad(25, 28, 1.8)}" fill="${E.grund}"/><circle r="19" fill="${E.licht}"/><circle cx="1.200" cy="1.600" r="18" fill="${E.grund}"/><path d="M-1.600-24h3.200v15h-3.200z" fill="${C.hell}"/></g><path d="M${P(17, 170)}A17 17 0 0 1 ${P(17, 280)}L${P(14.500, 280)}A14.500 14.500 0 0 0 ${P(14.500, 170)}Z" fill="${E.hell}"/><circle class="fokus" r="29" fill="none" stroke="#ffc400" stroke-width="3"/></g>`;
  }
  function schalterSvg(p) {
    return `<g font-size="13" font-weight="650" fill="#f3e6c6" text-anchor="middle"><text y="-29">Funk</text><text y="39">Draht</text></g>
      <path d="M-9-24h18v9H-9zM-9 15h18v9H-9z" fill="${M.dunkel}"/><path d="M-9-24h5v9h-5zM4-24h5v9H4zM-9 15h5v9h-5zM4 15h5v9H4z" fill="${M.licht}"/><path d="M-8-5H8V5H-8Z" fill="${M.grund}"/><g class="klinge"><path d="M-3.500 0h7v17h-7z" fill="${M.hell}"/><path d="M.5 0h3v17h-3z" fill="${M.mittel}"/>${rund(p + 'ku', 0, 21, 7.500, [E.hell, '#8d2f22', '#571911'])}</g>${schraube(0, 0, 3.200, 0)}<g class="schalter" role="switch" tabindex="0" aria-label="Funk statt Draht" aria-checked="false"><path d="M-24-44H24V44H-24Z" fill="transparent"/><path class="fokus" d="M-25-46H25V45H-25Z" fill="none" stroke="#ffc400" stroke-width="3"/></g>`;
  }
  const HOERER = p => `<path d="M-32-20C-34-62 34-62 32-20" fill="none" stroke="${S.tief}" stroke-width="5"/><path d="M-32-20C-34-62 34-62 32-20" fill="none" stroke="${S.hell}" stroke-width="2" transform="translate(-.8 -.8)"/>${[-32, 32].map((x, i) => form(p + 'hm' + i, kasten(x - 9, -30, 18, 30, 5), [E.hell, E.grund, E.dunkel], [2, 2.4], [4, 4]) + `<path d="M${x - 4}-34h8v5h-8z" fill="${M.grund}"/>`).join('')}`;

  /* Zelle der Morsetafel: Buchstabe und Zeichen */
  function strichcode(code, x, y, h, e) { let d = '', b = -e; for (const c of code) b += (c === '-' ? 3 : 1) * e + e; let p = x - b / 2; for (const c of code) { const w = (c === '-' ? 3 : 1) * e; d += kasten(p, y, w, h); p += w + e; } return d; }

  const mini = () => {
    const p = X + '-m-';
    return `<svg viewBox="0 0 240 200" aria-hidden="true"><path d="M26 195H226L240 200H30Z" fill="rgba(0,0,0,.22)"/>
      ${rund(p + 'ro', 190, 116, 43, [C.hell, C.grund, C.tief])}<path d="${kreis(190, 116, 30)}${kreis(190, 116, 28)}${kreis(190, 116, 20)}${kreis(190, 116, 18)}" fill-rule="evenodd" fill="${C.tief}"/>${rund(p + 'rk', 190, 116, 9, [H.hell, H.grund, H.tief])}
      <path d="M190 73H54Q22 73 22 48V34H44V44Q44 51 56 51H190Z" fill="${C.dunkel}"/><path d="M190 73H54Q22 73 22 48V34H26V46Q27 69 56 69H190Z" fill="${C.tief}"/><path d="M190 51H56Q44 51 44 44V34H22V37H41V46Q42 54 58 54H190Z" fill="${C.hell}"/>
      <path d="${kasten(62, 58, 6, 8)}${kasten(74, 58, 6, 8)}${kasten(86, 58, 6, 8)}${kasten(100, 58, 17, 8)}${kasten(123, 58, 17, 8)}${kasten(146, 58, 17, 8)}" fill="${TINTE}"/>
      <g transform="translate(14 199) scale(.92)">${tasteSvg(p, false)}</g></svg>`;
  };

  /* ---------- Aufbau ---------- */
  const TEMPO = 65;                                                          // Papier in Zeichnungseinheiten je Sekunde, 159 cm je Minute bei vergrößertem Streifen
  const TAFEL = Object.keys(ABC), ORT = ['Cuxhaven', 'Norddeich'], LEITFADEN = 'Kurz tippen ist ein Punkt, länger halten ein Strich. Machst du eine Pause, antwortet die Gegenstelle.';

  function aufbau(buehne, k) {
    const ruhig = matchMedia('(prefers-reduced-motion:reduce)'), p = X + '-', uhrzeit = () => performance.now() / 1000;
    buehne.innerHTML = `<div class="szene"><svg viewBox="0 0 740 548" role="group" aria-label="Telegrafentisch mit Morsetaste, Morseschreiber und Empfänger">
      <g class="tisch"></g><g class="tafel" role="group" aria-label="Morsealphabet zum Anhören"></g><path class="schatten" fill="rgba(0,0,0,.22)"/>
      <g class="spule"></g><g class="hinten">${schreiberHinten(p, true)}</g>
      <g class="streifen"><path class="papier" fill="${C.grund}"/><path class="kante" fill="${C.dunkel}"/><path class="glanz" fill="${C.hell}"/><g clip-path="url(#${p}band)"><path class="marken" fill="${TINTE}" stroke="${TINTE}" stroke-width="1.200" stroke-linejoin="round"/><g class="schrift" font-size="15.500" font-weight="600" text-anchor="middle" fill="#6d675c"></g></g></g><g class="wickel"></g>
      <g class="vorn">${schreiberVorn(p)}</g><g class="empfaenger"></g>
      <g class="tastenbild">${tasteSvg(p, true)}</g><g class="taste" role="button" tabindex="0" aria-label="Morsetaste, zum Morsen drücken"><path d="M-6-136H236V6H-6Z" fill="transparent"/><path class="fokus" d="M-7-134H237V5H-7Z" fill="none" stroke="#1b1712" stroke-width="3.500"/></g>
      <defs><clipPath id="${p}band"><path/></clipPath></defs></svg>
      <div class="mitschrift"><p class="linie"><b></b><span></span></p><div class="zeilen"></div><p class="notiz"></p></div>
      <form class="formular"><label for="${p}text">Oder lass die Taste morsen</label><input id="${p}text" type="text" maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="send" placeholder="Dein Text"><button type="submit" class="knopf">Morsen</button></form>
      <p class="ansage" role="status"></p></div>`;
    const $ = s => buehne.querySelector(s), szene = $('.szene'), svg = $('svg'), taste = $('.taste'), hebel = $('.hebel'), anker = $('.anker'), griff = $('.griff'), dreh = $('.dreh'), blatt = $('.blatt'), marken = $('.marken'), schrift = $('.schrift'), eingabe = $('.formular input'), ansage = $('.ansage');
    griff.innerHTML += `<circle r="50" fill="transparent"/><circle class="fokus" r="51" fill="none" stroke="#1b1712" stroke-width="3.500"/>`;
    for (const [n, v] of Object.entries({ role: 'slider', tabindex: 0, 'aria-label': 'Uhrwerk aufziehen', 'aria-valuemin': 0, 'aria-valuemax': 100 })) griff.setAttribute(n, v);

    /* Zustand */
    let mass = {}, funkt = false, skala = 0.8, funk = null, funkBis = 0, wunsch = null, vorher = null;
    let druckt = false, hebelIst = 0, hebelSoll = 0, ankerIst = 0, ankerSoll = 0;
    let papier = 0, v = 0, energie = 0.6, motor = null, motorBis = 0, griffW = -12, griffZiel = null, zahnrest = 0, warnung = false;
    let satz = null, saetze = [], verlauf = [], hinweis = LEITFADEN, name = '', frage = null, lern = { strich: 0.21, luecke: 0.33 }, punkt = 0.075, offen = false, geendet = null;
    let reif = true, sendung = null, ereignisse = [], antwortUhr = null, schlussUhr = null, laeuft = false, letztes = 0, letzterDruck = 0;
    const woerter = [], zellen = new Map(); let empf = {};

    /* ----- Anordnung: breit liegt die Tafel zweizeilig vor dem Tisch, auf dem Telefon vierzeilig ----- */
    function layout() {
      const w = buehne.clientWidth || 665, schmal = w < 560, voll = schmal ? Math.max(320, innerWidth) : 740; if (mass.voll === voll && mass.schmal === schmal) return;
      const H = schmal ? 480 : 548, oben = schmal ? 232 : 412, kante = schmal ? 293 : 431, st = schmal ? Math.min(0.84, (voll - 168) / 230) : 0.96, sw = schmal ? 0.6 : 1;
      mass = { schmal, voll, sx: schmal ? voll - 200 : 404, sy: schmal ? 246 : 425, sw, bs: schmal ? 0.92 : 1 }; szene.classList.toggle('schmal', schmal); svg.setAttribute('viewBox', `0 0 ${voll} ${H}`);
      const { sx, sy, bs } = mass, px = sx + PEN[0] * sw, py = sy + PEN[1] * sw, links = schmal ? -16 : 28; mass.L = (px - links) / bs;
      $('.tisch').innerHTML = schmal
        ? `<path d="M0 ${oben}H${voll}V${kante}H0Z" fill="${T.licht}"/><path d="M0 ${oben}H${voll}V${oben + 2.5}H0Z" fill="${T.hell}"/><path d="M0 ${oben + 20}q90 6 ${voll} 0v1.600q-${voll - 90} 6-${voll} 0zM0 ${oben + 43}q200-6 ${voll} 2v1.600q-160-8-${voll} 0z" fill="${T.grund}" opacity=".6"/><path d="M0 ${kante}H${voll}V${H}H0Z" fill="${T.mittel}"/><path d="M0 ${kante}H${voll}v2H0Z" fill="${T.hell}"/>`
        : `<path d="M30 ${H - 10}H732L746 ${H}H44Z" fill="rgba(0,0,0,.22)"/>${form(p + 'ti', kasten(6, kante + 8, 724, H - kante - 11), [T.licht, T.mittel, T.dunkel], [2, 0], [5, 4])}<path d="M6 ${kante + 9}H730v5H6Z" fill="${T.dunkel}"/><path d="M18 ${oben}H722L736 ${kante}H0Z" fill="${T.licht}"/><path d="M18 ${oben}H722l1 1.500H17Z" fill="${T.hell}"/><path d="M12 ${oben + 7}q300 5 716 0v1.500q-400 5-716 0z" fill="${T.grund}" opacity=".6"/>${form(p + 'tk', kasten(0, kante, 736, 10, 2), [T.hell, T.grund, T.dunkel], [2, 2], [4, 2.6])}`;
      tafel(schmal ? 8 : 15, schmal ? (voll - Math.floor(voll / 8) * 8) / 2 : 8, schmal ? 302 : 445, schmal ? Math.floor(voll / 8) : 48, schmal ? 44 : 46);
      $('.hinten').setAttribute('transform', `translate(${sx} ${sy}) scale(${sw})`); $('.vorn').setAttribute('transform', `translate(${sx} ${sy}) scale(${sw})`);
      const tx = schmal ? 5 : 188, ty = schmal ? 291 : 429; for (const g of [taste, $('.tastenbild')]) g.setAttribute('transform', `translate(${tx} ${ty}) scale(${st})`);
      empfaenger(schmal);
      const ex = mass.ex, ey = mass.ey; $('.schatten').setAttribute('d', schmal
        ? `M${sx + 6} ${sy - 3}H${voll}V${sy + 7}H${sx + 14}ZM${tx + 6} ${ty - 3}H${tx + 230 * st}l12 7H${tx + 14}ZM${ex + 6} ${ey - 3}H${voll}V${ey + 4}H${ex + 14}Z`
        : `M${sx + 6} ${sy - 4}H${sx + 328}L${sx + 332} ${sy + 5}H${sx + 14}ZM${tx + 6} ${ty - 4}H${tx + 222}l16 6H${tx + 14}ZM${ex + 6} ${ey - 4}H${ex + mass.eb}l14 8H${ex + 14}Z`);
      const L = mass.L, ende = -L - (schmal ? 4 : 0); $('.streifen').setAttribute('transform', `translate(${px} ${py}) scale(${bs})`);
      const form1 = (o, u) => `M0 ${-4 + o}C-18 ${-4 + o}-26 ${-15 + o}-46 ${-15 + o}H${ende}V${19 - u}H-46C-26 ${19 - u}-18 ${4 - u} 0 ${4 - u}Z`;
      $('.papier').setAttribute('d', form1(0, 0)); $('#' + p + 'band path').setAttribute('d', form1(0, 0)); $('.kante').setAttribute('d', `M0 4C-18 4-26 19-46 19H${ende}V16.500H-46C-26 16.500-18 1 0 1Z`); $('.glanz').setAttribute('d', `M0-4C-18-4-26-15-46-15H${ende}V-13.200H-46C-26-13.200-18-2.600 0-2.600Z`);
      const wy = py;                                                         // Aufwickelspule links außen
      $('.spule').innerHTML = schmal ? '' : `<path d="M22 ${wy + 20}h8V${oben + 7}h-8z" fill="${M.dunkel}"/><path d="M22 ${wy + 20}h3V${oben + 7}h-3z" fill="${M.licht}"/>${form(p + 'wf', kasten(11, oben + 1, 30, 7, 3), [M.hell, M.grund, M.tief])}`;
      $('.wickel').innerHTML = schmal ? '' : `${form(p + 'wp', kasten(7, wy - 15, 38, 34), [C.hell, C.grund, C.tief], [3, 0], [9, 0], `<path d="M16 ${wy - 15}h1v34h-1zM25 ${wy - 15}h1v34h-1z" fill="${C.dunkel}"/>`)}${form(p + 'wo', kasten(3, wy - 21, 46, 7, 3), [M.hell, M.grund, M.dunkel])}${form(p + 'wu', kasten(3, wy + 18, 46, 7, 3), [M.hell, M.grund, M.dunkel])}<path d="M22 ${wy - 27}h8v6h-8z" fill="${M.mittel}"/>`;
      zeichne(); blattZeigen();
    }
    function tafel(spalten, x0, y0, b, h) {
      const g = $('.tafel'), zeilen = Math.ceil(TAFEL.length / spalten), war = document.activeElement?.closest?.('.zelle')?.dataset.z; zellen.clear();
      g.innerHTML = `${form(p + 'ta', kasten(x0 - 1, y0 - 1, spalten * b + 2, zeilen * h + 2, 2), [C.hell, C.grund, C.dunkel], [2, 2], [3, 3])}${TAFEL.map((z, i) => { const rest = TAFEL.length % spalten, letzte = Math.floor(i / spalten) === zeilen - 1 && rest, x = x0 + (i % spalten + (letzte ? (spalten - rest) / 2 : 0)) * b, y = y0 + Math.floor(i / spalten) * h; return `<g class="zelle" data-z="${z}" role="button" tabindex="${i ? -1 : 0}" aria-label="${z} vormorsen: ${[...ABC[z]].map(c => c === '-' ? 'lang' : 'kurz').join(' ')}"><path d="${kasten(x, y, b, h)}" fill="transparent"/><path class="feld" d="${kasten(x + 1, y + 1, b - 2, h - 2, 3)}"/><text x="${x + b / 2}" y="${y + h * 0.5}" font-size="17.500" font-weight="700" text-anchor="middle">${z}</text><path d="${strichcode(ABC[z], x + b / 2, y + h * 0.66, 4, 2.9)}"/><path class="fokus" d="${kasten(x + 2, y + 2, b - 4, h - 4, 3)}" fill="none" stroke="#1b1712" stroke-width="3"/></g>`; }).join('')}`;
      for (const z of g.querySelectorAll('.zelle')) zellen.set(z.dataset.z, z); if (war) fokus(war);
    }
    function empfaenger(schmal) {
      const b = schmal ? 157 : 180, h = schmal ? 77 : 108, x = schmal ? mass.voll - b - 2 : 2, y = schmal ? 291 : 427, g = $('.empfaenger'), s = schmal ? 0.92 : 1; Object.assign(mass, { ex: x, ey: y, eb: b }); g.setAttribute('transform', `translate(${x} ${y})`);
      g.innerHTML = `${schmal ? '' : `<g transform="translate(66 ${-h})">${HOERER(p)}</g>`}<path d="M5 ${-h - 5}H${b - 5}L${b} ${-h + 3}H0Z" fill="${H.hell}"/>${form(p + 'eb', kasten(0, -h, b, h, 3), [H.hell, H.grund, H.tief], [2, 2.4], [5, 5])}${form(p + 'ep', kasten(schmal ? 4 : 7, -h + (schmal ? 4 : 7), b - (schmal ? 8 : 14), h - (schmal ? 8 : 14), 2), [E.licht, E.grund, E.dunkel], [1.6, 1.8], [3, 3])}
        <g class="skala" transform="translate(${schmal ? 58 : 73} ${schmal ? -27 : -41}) scale(${s})">${skalaSvg(p)}</g><g transform="translate(${schmal ? 131 : 153} ${schmal ? -h / 2 - 2.500 : -h / 2 - 2}) scale(${schmal ? 0.84 : 1})">${schalterSvg(p)}</g>${schmal ? '' : schraube(15, -h + 15, 3, 20) + schraube(15, -15, 3, 100)}`;
      empf = { knauf: g.querySelector('.knauf'), kdreh: g.querySelector('.kdreh'), schalter: g.querySelector('.schalter'), klinge: g.querySelector('.klinge'), licht: g.querySelector('.lichtband') }; empfaengerZeigen(); empfaengerHoeren();
    }
    function empfaengerZeigen() {
      empf.kdreh.setAttribute('transform', `rotate(${(skala * 75).toFixed(1)})`); empf.klinge.setAttribute('transform', funkt ? 'scale(1 -1)' : ''); empf.licht.setAttribute('opacity', funkt ? 1 : 0); empf.schalter.setAttribute('aria-checked', funkt);
      const i = SENDER.findIndex((_, i) => naehe(skala, i) > 0.35); empf.knauf.setAttribute('aria-valuenow', Math.round(skala * 100)); empf.knauf.setAttribute('aria-valuetext', i < 0 ? 'zwischen den Sendern' : `${SENDER[i].jahr}, ${SENDER[i].art}`); return i;
    }

    /* ----- Blatt mit der Mitschrift ----- */
    const sender = () => SENDER.findIndex((_, i) => naehe(skala, i) > 0.35), ort = () => ORT[+funkt];
    const lesbar = c => [...c].map(x => x === '-' ? '−' : '·').join('');
    function satzText(s) {
      const g = s.gruppen; if (!s.offen || !g.length) return textVon(g);
      const l = g.at(-1), vorn = textVon(g.slice(0, -1)); return (vorn + (l.abstand && vorn ? ' ' : ' ') + lesbar(l.code)).trim();
    }
    function blattZeigen() {
      const i = sender(); $('.linie b').textContent = !funkt ? 'Am Draht mit Cuxhaven' : i < 0 ? 'Im Funk: nur Rauschen' : `Im Funk mit Norddeich, ${SENDER[i].jahr}`;
      $('.linie span').textContent = geendet ? `${Math.round(1.2 / punkt)} Wörter/min` : '';
      const zeilen = $('.zeilen'), l = verlauf.slice(mass.schmal ? -2 : hinweis ? -3 : -4);
      while (zeilen.children.length > l.length) zeilen.lastChild.remove(); while (zeilen.children.length < l.length) { const z = document.createElement('p'); z.append(document.createElement('i'), document.createElement('span')); zeilen.append(z); }
      l.forEach((e, n) => { const t = e.s ? satzText(e.s) : e.text, max = mass.schmal ? 22 : 24; zeilen.children[n].className = e.wer === 'Du' ? 'du' : ''; zeilen.children[n].firstChild.textContent = e.wer; zeilen.children[n].lastChild.textContent = t.length > max ? '…' + t.slice(-max) : t || ' '; });
      $('.notiz').textContent = hinweis; $('.mitschrift').classList.toggle('leer', !verlauf.length); $('.mitschrift').classList.toggle('mitnotiz', !!hinweis && reif && !druckt && !sendung);
    }
    function markiere(z, dauer) { zellen.forEach((el, n) => el.classList.toggle('an', n === z)); if (z && dauer) k.nach(dauer, () => zellen.get(z)?.classList.remove('an')); }
    const zelleFuer = code => TAFEL.find(z => ABC[z] === code);

    /* ----- Sätze: was auf dem Streifen steht ----- */
    function neuerSatz(wer) { const s = { wer, marken: [], gruppen: [], offen: false }; saetze.push(s); verlauf.push({ wer: wer === 'du' ? 'Du' : ort(), s }); if (verlauf.length > 6) verlauf.shift(); if (saetze.length > 8) saetze.shift(); hinweis = ''; reif = false; return s; }
    function lies(s) { const r = lesen(s.marken.filter(m => m.e != null), lern); s.gruppen = r.gruppen; for (const g of s.gruppen) if (s.marken[g.von].z?.weg) g.text = '–'; return r.stand; }
    function abschliessen() { if (!satz || !satz.offen) return; satz.offen = false; const g = satz.gruppen.at(-1); markiere(g && zelleFuer(g.code), 0.7); blattZeigen(); los(); if (g && (g.text === '+' || g.code === '...-.-')) { uhr(0.5, antworten); } }
    function uhr(s, fn) { antwortUhr?.(); antwortUhr = fn ? k.nach(s, fn) : null; }

    /* ----- Taste ----- */
    function druck(an, zeit = uhrzeit()) {
      if (an === druckt) return; const t = k.jetzt + 0.006;
      if (an) {
        if (sendung) halt(true); druckt = true; hebelSoll = ankerSoll = 1; uhr(); schlussUhr?.(); const eile = klemme((zeit - letzterDruck) * 2.2, 0.72, 1);      // schnelle Folgen werden leichter angeschlagen
        letzterDruck = zeit; if (!satz) satz = neuerSatz('du'); satz.offen = true; laufen(); satz.marken.push({ a: zeit, e: null, p: ort2(), q: null }); drueck(k, t, eile * nah());
        if (funkt) { funkAn(); tor(funk.eigen, true, Math.max(t, funk.eigenBis || 0)); }
      } else {
        druckt = false; hebelSoll = ankerSoll = 0; const m = satz?.marken.at(-1); loese(k, t, klemme(0.8 + (zeit - letzterDruck) * 0.5, 0.8, 1) * nah());
        if (funkt && funk) { funk.eigenBis = t + 0.006; tor(funk.eigen, false, t); }
        if (m && m.e == null) { m.e = Math.max(zeit, m.a + 0.02); m.q = ort2(); }
        if (satz) { const st = lies(satz); if (st) { if (satz.marken.length > 3) { lern = { strich: klemme(Math.sqrt(lern.strich * st.strich), 0.07, 0.7), luecke: klemme(Math.sqrt(lern.luecke * st.luecke), 0.14, 1) }; } punkt = klemme(st.u, 0.03, 0.6); geendet = true; schlussUhr = k.nach(klemme(st.luecke * 1.12, 0.12, 1.6), abschliessen); } markiere(zelleFuer(satz.gruppen.at(-1)?.code)); }
        uhr(3.1, antworten); laufen(4.2);
      }
      blattZeigen(); los();
    }
    const nah = () => funkt ? 0.42 : 1;                                       // mit Kopfhörern klingt die Taste ferner

    /* ----- Selbsttätiges Geben: eigener Text, Tafel, Gegenstelle ----- */
    function sende(text, { wer = 'du', u = 0.065 } = {}) {
      return new Promise(fertig => {
        const el = zerlege(text); if (!el.length) return fertig(false);
        const s = wer === 'du' ? (satz ||= neuerSatz('du')) : neuerSatz('fern'); sendung = { s, wer, u, el, i: 0, t0: k.jetzt + 0.09, fertig }; laufen(); if (funkt) funkAn(); pumpe(); los();
      });
    }
    function pumpe() {
      const g = sendung; if (!g) return; const jetzt = k.jetzt;
      while (g.i < g.el.length && g.t0 + g.el[g.i].a * g.u < jetzt + 0.14) {
        const e = g.el[g.i++], w = g.wer === 'fern' ? 0.07 : 0.035, t = Math.max(g.t0 + e.a * g.u + zufall(-w, w) * g.u, jetzt + 0.006), d = e.d * g.u * zufall(1 - w, 1 + w), du = g.wer === 'du';
        drueck(k, t, nah() * (du ? 1 : 0.9), du); loese(k, t + d, nah() * (du ? 1 : 0.9), du);
        if (funkt && funk) { const pn = du ? funk.eigen : funk.fern; tor(pn, true, t); tor(pn, false, t + d); }
        ereignisse.push({ t, an: true, e, g }, { t: t + d, an: false, e, g });
      }
      k.nach(0.045, pumpe);
    }
    function ereignis({ an, e, g }) {
      const s = g.s, du = g.wer === 'du'; ankerSoll = +an; if (du) hebelSoll = +an;
      if (an) { s.marken.push({ a: uhrzeit(), e: null, p: ort2(), q: null, z: e.z }); s.offen = true; markiere(zelleFuer(e.z.code)); return; }
      const m = s.marken.at(-1); if (m) { m.e = uhrzeit(); m.q = ort2(); }
      if (e.z.letzte === e) { if (!du && funkt && sender() < 0) e.z.weg = true; lies(s); s.offen = false; markiere(zelleFuer(e.z.code), 0.4); blattZeigen(); }
      if (g.i >= g.el.length && e === g.el.at(-1)) { sendung = null; ereignisse = []; laufen(du ? 3.6 : 2.2); if (du) uhr(g.getippt ? 2.6 : 0.8, antworten); else { ansage.textContent = `${ORT[+funkt]}: ${textVon(s.gruppen)}`; k.nach(3, () => { if (!satz && !sendung) { reif = true; blattZeigen(); } }); } g.fertig(true); }
    }
    /* Greift jemand in die laufende Sendung ein, hört sie sofort auf. War es die Antwort, geht der eigene Satz weiter. */
    function halt(weiter) {
      const g = sendung; sendung = null; ereignisse = []; ankerSoll = 0; if (!druckt) hebelSoll = 0; const m = g?.s.marken.at(-1); if (m && m.e == null) { m.e = uhrzeit(); m.q = ort2(); }
      if (funk) for (const x of [funk.eigen, funk.fern]) { x.cancelScheduledValues(k.jetzt); x.setTargetAtTime(0, k.jetzt, 0.002); }
      if (funk) funk.eigenBis = k.jetzt + 0.02; if (!g) return; lies(g.s); g.s.offen = false; if (!g.s.gruppen.length) verlauf = verlauf.filter(e => e.s !== g.s);
      if (weiter && g.wer === 'fern') { if (g.s.gruppen.length < 5 && g.vorher) { satz = g.vorher; verlauf = verlauf.filter(e => e.s !== g.s); } }
    }
    function lage(s) { const m = s.marken, t = zerlege(textVon(s.gruppen)), dauer = m.length > 1 ? m.at(-1).e - m[0].a : 1, l = t.at(-1); return { funk: funkt, ort: ort(), name, frage, tempo: Math.round(1.2 / (dauer / (l ? l.a + l.d : 10))) }; }
    function antworten() {
      const s = satz; if (!s || druckt || sendung) return; satz = null; s.offen = false; const text = textVon(s.gruppen).trim(); verlauf = verlauf.filter(e => e.s !== s || text); if (!text) return blattZeigen();
      if (s.getippt && text.length < 3 && s.gruppen.length === 1) return blattZeigen();                                    // ein einzelner Buchstabe von der Tafel ist nur eine Hörprobe
      if (funkt && sender() < 0) { reif = true; hinweis = 'Hier hört dich niemand. Dreh den Knopf am Empfänger auf eine der drei Marken.'; return blattZeigen(); }
      const a = erwidere(text, lage(s)); if (a.name) name = a.name; frage = a.frage || null;
      sende(a.text, { wer: 'fern', u: klemme(punkt, 0.055, 0.078) }); if (sendung) sendung.vorher = s; hinweis = a.notiz; if (funkt && !hinweis) hinweis = SENDER[sender()].satz; blattZeigen();
    }

    /* ----- Laufwerk ----- */
    const ort2 = () => papier + v * TEMPO * klemme(uhrzeit() - letztes, 0, 0.05);                                            // Papierstand genau jetzt, auch zwischen zwei Bildern
    function laufen(s = 6) { motorBis = Math.max(motorBis, uhrzeit() + s); if (funkt) funkBis = Math.max(funkBis, uhrzeit() + 22); los(); }
    const kraft = () => energie > 0.16 ? 1 : energie > 0 ? 0.3 + 0.7 * energie / 0.16 : 0;
    function motorton() {
      if (v > 0.02 && !motor) motor = spiele(k, laufwerk(k.ctx), k.jetzt + 0.005, 0.001, { rund: true, tempo: 0.3 });
      if (!motor) return; const t = k.jetzt;
      if (v <= 0.02) { motor.g.gain.setTargetAtTime(0, t, 0.02); motor.q.stop(t + 0.2); motor = null; klopf(k, 'bremse', t + 0.01, 0.3 * nah()); return; }
      motor.q.playbackRate.setTargetAtTime(Math.max(0.2, v), t, 0.02); motor.g.gain.setTargetAtTime(0.62 * Math.pow(v, 1.3) * (funkt ? 0.35 : 1), t, 0.03);
    }
    function aufziehen(grad) {                                               // nur rechtsherum greift die Sperrklinke
      griffW += grad; zahnrest += grad; const voll = energie >= 1;
      while (zahnrest >= 24) { zahnrest -= 24; klopf(k, 'zahn', k.jetzt + 0.005 + Math.random() * 0.006, voll ? 0.35 : 0.6 + 0.3 * energie); } zahnrest = Math.max(zahnrest, -12);
      if (grad > 0) energie = Math.min(1, energie + grad / 800); if (warnung && energie > 0.2) { warnung = false; reif = true; hinweis = 'Das Uhrwerk läuft wieder. Voll aufgezogen lief das echte etwa 23 Minuten.'; blattZeigen(); }
      griff.setAttribute('aria-valuenow', Math.round(energie * 100));
    }

    /* ----- Funk ----- */
    function funkAn() { funkBis = uhrzeit() + 22; if (!funk) funk = funkAuf(k, k.jetzt + 0.01, skala); }
    function funkAus() { if (!funk) return; const t = k.jetzt; funk.aus.cancelScheduledValues(t); funk.aus.setTargetAtTime(0, t, funkt ? 0.5 : 0.03); funk = null; }
    function ruft() { const i = sender(); if (!funkt || i < 0 || druckt || sendung || satz) return; sende(SENDER[i].ruf, { wer: 'fern', u: 0.07 }); hinweis = `${SENDER[i].ruf} ist das Rufzeichen von Norddeich. ${SENDER[i].satz}`; blattZeigen(); }
    function umlegen(an) { if (an === funkt) return; if (sendung) halt(); if (druckt) druck(false); satz = null; uhr(); funkt = an; klopf(k, 'messer', k.jetzt + 0.006, 0.9); reif = true; if (an) { funkAn(); hinweis = SENDER[sender()]?.satz || ''; if (wunsch === null) uhr(0.9, ruft); } else { funkAus(); hinweis = verlauf.length ? '' : LEITFADEN; } empfaengerZeigen(); blattZeigen(); los(); }
    function stimmen(s, ton = true) { const vor = sender(), alt = skala; skala = klemme(s, -1, 1); if (Math.floor(alt * 14) !== Math.floor(skala * 14) && ton) klopf(k, 'zahn', k.jetzt + 0.004, 0.12); const jetzt = empfaengerZeigen(); if (funkt) { funkAn(); funk.stimm(skala); } if (vor !== jetzt) { if (funkt) { satz = null; reif = true; if (jetzt < 0) uhr(); else uhr(0.8, ruft); hinweis = jetzt < 0 ? 'Zwischen den Marken ist nur Rauschen.' : SENDER[jetzt].satz; } blattZeigen(); } los(); }

    /* ----- Bild ----- */
    const sanft = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
    function zeichne() {
      hebel.setAttribute('transform', `rotate(${((1 - hebelIst) * 4.2).toFixed(2)} ${ACHSE.join(' ')})`); anker.setAttribute('transform', `rotate(${(ankerIst * 1.7).toFixed(2)} 222 -177)`);
      const w = papier * 0.9; $('.r1').setAttribute('transform', `rotate(${(-w * 0.5 % 360).toFixed(1)})`); $('.r2').setAttribute('transform', `rotate(${(w % 360).toFixed(1)})`); $('.rad').setAttribute('transform', `rotate(${(w * 1.6 % 360).toFixed(1)} ${PEN[0]} -168)`);
      const fl = v > 0.05 && !ruhig.matches ? Math.cos(uhrzeit() * 47 * v) : 0.9; blatt.setAttribute('transform', `scale(${fl.toFixed(2)} 1)`); blatt.setAttribute('opacity', v > 0.4 ? 0.75 : 1);
      dreh.setAttribute('transform', `rotate(${griffW.toFixed(1)})`);
      let d = '', n = 0; const L = mass.L || 480, jetzt = papier;
      for (const s of saetze) {
        for (const m of s.marken) { const x1 = m.p - jetzt, x2 = Math.min(0, Math.max((m.q ?? jetzt) - jetzt, x1 + 3)); if (x2 < -L) continue; const e1 = sanft(-x1 / 46), e2 = sanft(-x2 / 46), y1 = -6.8 * e1, y2 = -6.8 * e2, h1 = 1.6 + 2.2 * e1, h2 = 1.6 + 2.2 * e2; d += `M${x1.toFixed(1)} ${(y1 - h1).toFixed(1)}L${x2.toFixed(1)} ${(y2 - h2).toFixed(1)}V${(y2 + h2).toFixed(1)}L${x1.toFixed(1)} ${(y1 + h1).toFixed(1)}Z`; }
        s.gruppen.forEach((g, i) => { if (s.offen && i === s.gruppen.length - 1) return; const a = s.marken[g.von], b = s.marken[g.bis]; if (!a || !b || b.q == null) return; const x = (a.p + b.q) / 2 - jetzt; if (x < -L - 12) return;
          let t = woerter[n]; if (!t) { t = woerter[n] = document.createElementNS('http://www.w3.org/2000/svg', 'text'); schrift.append(t); } n++; const e = sanft(-x / 52); if (t.textContent !== g.text) t.textContent = g.text; t.setAttribute('transform', `translate(${x.toFixed(1)} ${(3 + 11.4 * e).toFixed(1)}) scale(${(0.35 + 0.65 * e).toFixed(2)})`); });
      }
      for (; n < woerter.length; n++) if (woerter[n].textContent) woerter[n].textContent = '';
      marken.setAttribute('d', d);
    }
    function los() { if (laeuft) return; laeuft = true; letztes = uhrzeit(); k.bild(() => { const j = uhrzeit(), dt = klemme(j - letztes, 0, 0.05), weiter = schritt(j, dt); letztes = j; zeichne(); return (laeuft = weiter); }); }
    function schritt(j, dt) {
      while (ereignisse.length && ereignisse[0].t <= k.hoerzeit) ereignis(ereignisse.shift());
      const an = druckt || sendung || j < motorBis, soll = an ? kraft() : 0; v += (soll - v) * (1 - Math.exp(-dt / (soll > v ? 0.06 : 0.14))); if (!an && v && v < 0.03) { v = 0; griff.setAttribute('aria-valuenow', Math.round(energie * 100)); }
      papier += v * TEMPO * dt; energie = Math.max(0, energie - v * dt / 150); if (v) griffW -= v * dt * 2.5; if (energie <= 0.1 && !warnung && v) { warnung = true; reif = true; hinweis = 'Das Uhrwerk wird müde. Dreh am schwarzen Griff nach rechts.'; blattZeigen(); }
      motorton(); if (funk && j > funkBis) funkAus();
      hebelIst += (hebelSoll - hebelIst) * (1 - Math.exp(-dt / 0.009)); ankerIst += (ankerSoll - ankerIst) * (1 - Math.exp(-dt / 0.007));
      if (griffZiel != null) { const g = Math.min(griffZiel, 430 * dt); griffZiel -= g; aufziehen(g); if (griffZiel <= 0) griffZiel = null; }
      return an || v > 0 || !!funk || griffZiel != null || ereignisse.length > 0 || Math.abs(hebelIst - hebelSoll) + Math.abs(ankerIst - ankerSoll) > 0.01;
    }

    /* ----- Zeiger und Tastatur ----- */
    const knopf = e => e.key === ' ' || e.key === 'Enter';
    let finger = null;
    taste.addEventListener('pointerdown', e => { if (e.button || finger != null) return; finger = e.pointerId; try { taste.setPointerCapture(finger); } catch {} druck(true, e.timeStamp / 1000); });
    for (const art of ['pointerup', 'pointercancel', 'lostpointercapture']) taste.addEventListener(art, e => { if (e.pointerId !== finger) return; finger = null; druck(false, art === 'pointerup' ? e.timeStamp / 1000 : undefined); });
    taste.addEventListener('keydown', e => { if (!knopf(e) || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); if (!e.repeat) druck(true, e.timeStamp / 1000); });
    taste.addEventListener('keyup', e => { if (knopf(e)) { e.preventDefault(); if (finger == null) druck(false, e.timeStamp / 1000); } });
    taste.addEventListener('blur', () => { if (finger == null) druck(false); }); taste.addEventListener('contextmenu', e => e.preventDefault());

    const winkelVon = (e, el) => { const m = el.getScreenCTM().inverse(), o = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return Math.atan2(o.y, o.x) * 180 / Math.PI; };
    /* Drehen mit dem Finger im Kreis; ein Antippen ohne Drehen ruft tipp auf. */
    function drehbar(el, mitteVon, zug, tipp) {
      let g = null; el.addEventListener('pointerdown', e => { if (e.button || g) return; el.setPointerCapture(e.pointerId); g = { id: e.pointerId, w: winkelVon(e, mitteVon()), weg: 0 }; });
      el.addEventListener('pointermove', e => { if (!g || e.pointerId !== g.id) return; const w = winkelVon(e, mitteVon()); let d = w - g.w; d -= 360 * Math.round(d / 360); g.w = w; g.weg += Math.abs(d); if (g.weg > 5) zug(d); });
      const ende = e => { if (!g || e.pointerId !== g.id) return; const { weg } = g; g = null; if (weg <= 5 && e.type === 'pointerup') tipp(); }; el.addEventListener('pointerup', ende); el.addEventListener('pointercancel', ende);
    }
    drehbar(griff, () => griff, d => { griffZiel = null; aufziehen(d); if (energie >= 1 && d > 0) griffW -= d * 0.7; zeichne(); }, () => { griffZiel = (griffZiel || 0) + 120; los(); });
    griff.addEventListener('keydown', e => { if (knopf(e) || e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); griffZiel = Math.min(120, (griffZiel || 0) + 60); los(); } });
    function empfaengerHoeren() {
      const { knauf, schalter } = empf; drehbar(knauf, () => knauf, d => stimmen(skala + d / 75), () => springen(1));
      const springen = r => { const i = SENDER.reduce((b, s, n) => Math.abs(s.ort - skala) < Math.abs(SENDER[b].ort - skala) ? n : b, 0), ziel = SENDER[(i + r + 3) % 3].ort, von = skala; if (ruhig.matches) return stimmen(ziel); k.bild(s => { const u = Math.min(1, s / 0.45); stimmen(misch(von, ziel, sanft(u))); return u < 1; }); };
      knauf.addEventListener('keydown', e => { const r = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (r) { e.preventDefault(); stimmen(skala + r * 0.04); } else if (knopf(e)) { e.preventDefault(); if (!e.repeat) springen(1); } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); stimmen(e.key === 'Home' ? -0.8 : 0.8); } });
      schalter.addEventListener('click', () => umlegen(!funkt)); schalter.addEventListener('keydown', e => { if (knopf(e)) { e.preventDefault(); if (!e.repeat) umlegen(!funkt); } });
    }
    function fokus(z) { zellen.forEach((el, n) => el.setAttribute('tabindex', n === z ? 0 : -1)); zellen.get(z).focus(); }
    function tippe(z) {
      if (druckt) return; if (sendung?.wer === 'fern') halt(true); uhr(); schlussUhr?.(); if (satz) { satz.offen = false; }
      if (sendung) { const g = sendung; if (g.el.length > 60) return; const l = g.el.at(-1), a = l.a + l.d + 3; g.el.push(...zerlege(z).map(e => ({ ...e, a: e.a + a }))); const n = g.el.slice(-ABC[z].length); n.at(-1).z.letzte = n.at(-1); return; }
      sende(z, { u: 0.085 }); if (satz) satz.getippt = true; sendung.getippt = true;
    }
    const T0 = $('.tafel');
    T0.addEventListener('click', e => { const z = e.target.closest('.zelle'); if (z) { zellen.forEach(el => el.setAttribute('tabindex', el === z ? 0 : -1)); tippe(z.dataset.z); } });
    T0.addEventListener('keydown', e => { const z = e.target.closest('.zelle')?.dataset.z, i = TAFEL.indexOf(z); if (i < 0) return; const sp = mass.schmal ? 8 : 15, d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: sp, ArrowUp: -sp }[e.key]; if (d) { e.preventDefault(); if (TAFEL[i + d]) fokus(TAFEL[i + d]); } else if (knopf(e)) { e.preventDefault(); if (!e.repeat) tippe(z); } });
    $('.formular').addEventListener('submit', e => {
      e.preventDefault(); k.wecken(); const t = nurMorsbar(eingabe.value); if (!t) { eingabe.focus(); return; } if (sendung) halt(); if (druckt) druck(false); uhr(); satz = null; sende(t);
    });

    { const s = { wer: 'fern', marken: [], gruppen: [], offen: false }; for (const e of zerlege('HIER CUXHAVEN')) s.marken.push({ a: 0, e: 0, z: e.z, p: e.a * 4.4 - 580, q: (e.a + e.d) * 4.4 - 580 }); s.gruppen = lesen(s.marken, lern).gruppen; saetze.push(s); }      // Rest eines früheren Telegramms
    new ResizeObserver(layout).observe(buehne); layout(); griff.setAttribute('aria-valuenow', Math.round(energie * 100));

    return {
      async vorfuehren() {
        satz = null; wunsch = funkt; vorher = verlauf.slice(); if (funkt) { funkt = false; empfaengerZeigen(); } if (sender() < 0) { skala = 0.8; empfaengerZeigen(); } energie = Math.min(energie, 0.6); blattZeigen(); const fern = t => { uhr(); satz = null; return sende(t, { wer: 'fern', u: 0.066 }); };
        await k.warte(0.12); griffZiel = 288; los(); await k.warte(0.8); await sende('MOIN', { u: 0.07 }); uhr(); await k.warte(0.35); await fern('MOIN'); hinweis = 'Am Draht hörst du nur Taste, Schreibhebel und Uhrwerk.'; blattZeigen(); await k.warte(0.35);
        umlegen(true); await k.warte(0.6); await sende('SOS', { u: 0.066 }); uhr(); await k.warte(0.4); await fern('WO?'); await k.warte(0.4); umlegen(false); await k.warte(0.4);
      },
      ruhe({ eingriff } = {}) {
        if (sendung) halt(); if (druckt) { druckt = false; const m = satz?.marken.at(-1); if (m && m.e == null) { m.e = uhrzeit(); m.q = ort2(); lies(satz); } } finger = null; if (satz) satz.offen = false; satz = null;
        hebelIst = hebelSoll = ankerIst = ankerSoll = 0; ereignisse = []; antwortUhr = schlussUhr = null; motor = null; motorBis = 0; v = 0; funk = null; griffZiel = null; laeuft = false; if (wunsch !== null && !eingriff) funkt = wunsch; wunsch = null; if (vorher) { verlauf = vorher; vorher = null; hinweis = funkt ? SENDER[sender()]?.satz || '' : verlauf.length ? '' : LEITFADEN; } verlauf = verlauf.filter(e => !e.s || e.s.gruppen.length);
        empfaengerZeigen(); markiere(null); reif = true; blattZeigen(); zeichne();
      }
    };
  }

  Museum.exponat({
    id: X, name: 'Morsetaste', zeit: 'In Deutschland seit 1847/48 am Draht, im Seefunk bis 1996',
    bedienung: 'Morse mit Maus, Finger oder Leertaste: kurz tippen für einen Punkt, länger halten für einen Strich. Mach eine Pause, und die Gegenstelle antwortet. Der rote Schalter wechselt vom Draht zum Funk.',
    schild: {
      was: 'Wer hier drückte, zeichnete im nächsten Amt einen Punkt oder Strich auf einen Papierstreifen. So liefen Telegramme der Post und Zugmeldungen der Bahn über den Draht, später auch der Funk zwischen Schiff und Küste. Um 1900 mussten angehende Postbeamte in der Prüfung 100 Wörter in 15 Minuten geben.',
      ende: 'Bis 1894 hielt die Post jedes ankommende Telegramm mit dem Morseschreiber fest, damit man es später nachprüfen konnte. Bei der Reichsbahn der DDR tickerte er nach dem Bericht eines Eisenbahners in einem Forum teils noch 1967. Norddeich Radio, die größte deutsche Küstenfunkstelle, stellte das Morsen auf Mittelwelle Ende 1995 ein und auf Kurzwelle am 30. September 1996. Seit dem 1. Februar 1999 gilt auf See ein automatisches Notrufsystem, das auch Satelliten nutzt.',
      klang: 'Am Draht gibt es keinen Ton, nur Schläge: Ein Elektromagnet zieht den Schreibhebel hart an, beim Loslassen fällt er etwas leiser zurück. Geübte lasen das nach Gehör, ganz ohne Papier. Das Schnurren ist der Windfang, ein Messingflügel mit rund 3000 Umdrehungen in der Minute, der das Papier auf gleichmäßige 1,6 Meter in der Minute bremst. Im Funk knarrten erst rund 30 Funken in der Sekunde, ab 1908 sangen rund 1000, und den reinen Pfeifton der späteren Sender mischt erst der Empfänger dazu.'
    },
    quellen: [
      { titel: 'Lueger, Lexikon der gesamten Technik, 1904: Telegraph, mit Laufwerk und Taste', url: 'https://technik.de-academic.com/21740/Telegraph' },
      { titel: 'RWTH Aachen, Nachrichtentechnische Sammlung: Morse-Schreibtelegraf von 1897', url: 'https://sammlung.ient.rwth-aachen.de/katalog/elektrische-telegrafie/morse-schreibtelegraf-siemens-halske.html' },
      { titel: 'DK5KE: Mechanischer Aufbau von Morsetasten, nach der Telegraphenschule von 1888/1907', url: 'https://www.qsl.net/dk5ke/tasten.html' },
      { titel: 'DK5KE: Die Morseprüfung der Post um 1900', url: 'https://www.qsl.net/dk5ke/telegraphie.html' },
      { titel: 'DK5KE: Die Morsetelegrafie im Seefunk, mit dem Ende bei Norddeich Radio', url: 'https://www.qsl.net/dk5ke/seefunk.html' },
      { titel: 'Museum für Kommunikation Berlin: Die Erfindung des Morsecodes und die deutsche Telegrafie', url: 'https://artsandculture.google.com/story/the-invention-of-morse-code-and-the-advent-of-german-telegraphy-museum-for-communication-berlin/qQWBl-0PURQMIw?hl=en' },
      { titel: 'Wikipedia: Morsetelegrafie, mit Zeitschema, Klopfer und Tonhöhe', url: 'https://de.wikipedia.org/wiki/Morsetelegrafie' },
      { titel: 'Wikipedia: Löschfunkensender', url: 'https://de.wikipedia.org/wiki/L%C3%B6schfunkensender' },
      { titel: 'Wikipedia: Norddeich Radio, mit den Rufzeichen KND, KAV und DAN', url: 'https://de.wikipedia.org/wiki/Norddeich_Radio' },
      { titel: 'Wikipedia: SOS als Notsignal', url: 'https://de.wikipedia.org/wiki/SOS_(Notsignal)' },
      { titel: 'Wikipedia: 500 kHz, zum Schweigegebot bei Seenot (englisch)', url: 'https://en.wikipedia.org/wiki/500_kHz' },
      { titel: 'Bimmelbahn-Forum: Der Morsefernschreiber im Dienst der Deutschen Reichsbahn', url: 'https://bimmelbahn-forum.de/forum/index.php?thread%2F24578-der-morsefernschreiber-im-dienst-der-deutschen-reichsbahn%2F=' }
    ],
    mini: mini(),
    probe(k, t) {                                                            // SOS, erst nur am Draht, dann kommt der Funk dazu
      const u = 0.066, m = spiele(k, laufwerk(k.ctx), t, 0, { rund: true, tempo: 0.4 }), el = zerlege('S OS').map((e, i) => ({ ...e, a: i < 3 ? e.a : e.a - 2.5 })), t0 = t + 0.18, ende = t0 + (el.at(-1).a + 1) * u;
      m.q.playbackRate.setTargetAtTime(1, t, 0.06); m.g.gain.setTargetAtTime(0.62, t, 0.05); m.g.gain.setTargetAtTime(0.25, t0 + 8 * u, 0.05); m.g.gain.setTargetAtTime(0, ende + 0.12, 0.05); m.q.stop(ende + 0.45);
      const tf = t0 + 5 * u, f = funkAuf(k, tf, 0.8); f.aus.setTargetAtTime(0, ende + 0.14, 0.05);
      for (const e of el) { const a = t0 + e.a * u, d = e.d * u, laut = a > tf ? 0.6 : 1; drueck(k, a, laut); loese(k, a + d, laut); if (a > tf) { tor(f.eigen, true, a); tor(f.eigen, false, a + d); } }
      return ende - t + 0.35;
    },
    aufbau
  });
})();
