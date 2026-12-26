/* Das Haus: nimmt Exponate an, baut Regal und Räume, lässt Bretter und Böden mitschwingen. */
(() => {
  'use strict';

  /* Wandfarben und Reihenfolge gehören dem Haus, nicht dem Exponat. [wand, boden, schrift] */
  const RAEUME = {
    schreibmaschine: ['#a8321f', '#8a2717', '#ffffff'],
    roehrenradio:    ['#0f4c55', '#0a3a42', '#ffffff'],
    waehlscheibe:    ['#f26b21', '#dd5a13', '#1b1712'],
    fallblatt:       ['#1d4fa3', '#163d80', '#ffffff'],
    diaprojektor:    ['#2b1b33', '#1d1124', '#ffffff'],
    fernseher:       ['#f0afa6', '#dd978d', '#1b1712'],
    kassette:        ['#1fb5b0', '#189a95', '#1b1712'],
    nadeldrucker:    ['#c9b8f0', '#b09cdf', '#1b1712'],
    diskette:        ['#c22a5c', '#9e1e49', '#ffffff'],
    modem:           ['#14183a', '#0c0f28', '#ffffff']
  };
  const exponate = new Map(), wellen = [], ruhig = matchMedia('(prefers-reduced-motion:reduce)');
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
  const trennbar = n => n.replace(/(Schreib|scheiben|blatt|Röhren|etten)(?=[a-z]{5})/, '$1\u00ad');
  const neu = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

  /* Die Welle: Kante von Brett oder Boden, die mit dem Klang des Geräts schwingt. */
  function welle(eltern, farbe, klaenge) {
    const c = document.createElement('canvas'); c.className = 'welle'; c.setAttribute('aria-hidden', 'true'); eltern.prepend(c);
    const w = { c, farbe, klaenge, sichtbar: false, still: false, puls: new Float32Array(2048) };
    const mass = () => { const r = Math.min(devicePixelRatio || 1, 2); c.width = Math.max(1, c.clientWidth * r); c.height = 56 * r; w.r = r; w.still = false; zeichnen(w); };
    new ResizeObserver(mass).observe(c);
    new IntersectionObserver(e => { w.sichtbar = e[0].isIntersecting; }).observe(c);
    wellen.push(w); return w;
  }
  function zeichnen(w) {
    const { c, r } = w, g = c.getContext('2d'), B = c.width, mitte = 28 * r;
    let k = null, max = 0;
    for (const x of w.klaenge) if (x._bus) {
      x.messer.getFloatTimeDomainData(w.puls); let m = 0; for (let i = 0; i < 2048; i += 4) m = Math.max(m, Math.abs(w.puls[i]));
      if (m > max) { max = m; k = x; }
    }
    if (max < 0.0008) { if (w.still) return; w.still = true; } else w.still = false;
    if (k) k.messer.getFloatTimeDomainData(w.puls);
    const stark = ruhig.matches ? 0 : 24 * r * Math.min(1, Math.pow(max, 0.55)) / (max || 1), n = Math.max(80, Math.round(c.clientWidth / 5));
    g.clearRect(0, 0, B, c.height); g.fillStyle = w.farbe; g.beginPath(); g.moveTo(0, c.height);
    for (let i = 0; i <= n; i++) { const x = i / n; g.lineTo(x * B, mitte - (w.still ? 0 : w.puls[Math.floor(x * 1400)] * stark)); }
    g.lineTo(B, c.height); g.fill();
  }
  const lauf = () => { for (const w of wellen) if (w.sichtbar) zeichnen(w); requestAnimationFrame(lauf); };

  /* Es spielt immer nur ein Gerät. */
  let aktiv = null;
  function dran(stiller) { if (aktiv && aktiv !== stiller) aktiv(); aktiv = stiller; }

  /* Fünf Geräte je Brett, auf dem Telefon zwei. */
  function regal(liste, ziel, n) {
    ziel.replaceChildren(); wellen.splice(0, Infinity, ...wellen.filter(w => !w.brett));
    for (let i = 0; i < liste.length; i += n) {
      const klaenge = [], brett = neu(`<div class="brett"><ul></ul><div class="planke"><ul></ul></div></div>`), [oben, unten] = brett.querySelectorAll('ul');
      for (const e of liste.slice(i, i + n)) {
        const k = Haus.klang(), li = neu(`<li><button type="button" aria-label="${esc(e.name)} anhören">${e.mini}</button></li>`), b = li.firstElementChild;
        let ende; const still = () => { clearTimeout(ende); b.classList.remove('klingt'); k.ruhe(); };
        b.onclick = async () => {
          if (b.classList.contains('klingt')) return still();
          dran(still); b.classList.add('klingt');
          try { await k.wecken(); const s = await e.probe(k, k.jetzt + 0.06); ende = setTimeout(still, (s || 2) * 1000 + 250); } catch (f) { console.error(e.id, f); still(); }
        };
        klaenge.push(k); oben.append(li); unten.append(neu(`<li><a href="#${e.id}">${esc(trennbar(e.name))}</a></li>`));
      }
      ziel.append(brett);
      welle(brett.querySelector('.planke'), '#e5a800', klaenge).brett = true;
    }
  }

  /* touch-action wirkt in Chrome nicht auf Teile innerhalb eines SVG: Die Seite würde beim Ziehen scrollen.
     Darum setzt das Haus die Regel der Exponate selbst durch, erst beim Bewegen, damit Tippen ein Klick bleibt. */
  function ziehbar(buehne) {
    let art, x, y, halten;
    const bremse = e => {
      if (!art || !e.cancelable) return;
      halten ??= art === 'none' || Math.abs(e.touches[0].clientX - x) > Math.abs(e.touches[0].clientY - y);
      if (halten) e.preventDefault();
    };
    buehne.addEventListener('touchstart', e => {
      art = ''; halten = null; ({ clientX: x, clientY: y } = e.touches[0]);
      for (let n = e.target; n && n !== buehne && art !== 'none'; n = n.parentElement) { const t = getComputedStyle(n).touchAction; if (t === 'none' || t === 'pan-y') art = t; }
      /* Zeichnet ein Gerät das berührte Teil neu, kommen die Ereignisse nur noch dort an, nicht mehr in der Bühne. */
      const teil = e.target; teil.addEventListener('touchmove', bremse, { passive: false });
      for (const ende of ['touchend', 'touchcancel']) teil.addEventListener(ende, () => teil.removeEventListener('touchmove', bremse), { once: true });
    }, { passive: true });
    buehne.addEventListener('touchmove', bremse, { passive: false });
  }

  function raum(e) {
    const [wand, boden, schrift] = RAEUME[e.id] || ['#555', '#444', '#fff'], k = Haus.klang(), s = e.schild;
    const sek = neu(`<section class="raum" id="${e.id}" style="--wand:${wand};--boden:${boden};--schrift:${schrift}">
      <div class="kopf"><h2>${esc(trennbar(e.name))}</h2><p class="zeit">${esc(e.zeit)}</p></div>
      <div class="buehne x-${e.id}"></div>
      <div class="text"><p class="was">${esc(s.was)}</p><div><h3>Warum es verschwand</h3><p>${esc(s.ende)}</p></div><div><h3>Warum es so klang</h3><p>${esc(s.klang)}</p></div>
        <details><summary>Quellen</summary><ul>${e.quellen.map(q => `<li><a href="${esc(q.url)}" rel="noopener">${esc(q.titel)}</a></li>`).join('')}</ul></details></div>
      <div class="boden"><div class="innen"><p>${esc(e.bedienung)}</p><button type="button" class="knopf">Vorführen</button></div></div></section>`);
    document.querySelector('main').append(sek);
    const buehne = sek.querySelector('.buehne'), knopf = sek.querySelector('.boden .knopf'); let geraet = {};
    const still = () => { knopf.textContent = 'Vorführen'; laeuft = 0; try { geraet.ruhe?.(); } catch (f) { console.error(e.id, f); } k.ruhe(); };
    let laeuft = 0;
    try { geraet = e.aufbau(buehne, k) || {}; } catch (f) { console.error(e.id, f); }
    ziehbar(buehne);
    /* Jede Bedienung am Gerät weckt den Ton und bringt die anderen zum Schweigen. */
    for (const art of ['pointerdown', 'keydown']) buehne.addEventListener(art, () => { if (laeuft) still(); dran(still); k.wecken(); }, true);
    knopf.onclick = async () => {
      if (laeuft) return still();
      dran(still); still(); const nr = laeuft = performance.now(); knopf.textContent = 'Anhalten';
      try { await k.wecken(); await geraet.vorfuehren?.(); } catch (f) { console.error(e.id, f); }
      if (laeuft === nr) { laeuft = 0; knopf.textContent = 'Vorführen'; }
    };
    new IntersectionObserver(x => { if (!x[0].isIntersecting && aktiv === still) { still(); aktiv = null; } }).observe(buehne);
    welle(sek.querySelector('.boden'), boden, [k]);
    return { knopf, k, geraet, buehne, still };
  }

  window.Museum = {
    RAEUME, raum, regal, exponate,
    exponat(e) { exponate.set(e.id, e); },
    eroeffnen() {
      const liste = Object.keys(RAEUME).map(id => exponate.get(id)).filter(Boolean);
      const breit = matchMedia('(min-width:640px)'), stellen = () => { dran(null); regal(liste, document.querySelector('.regale'), breit.matches ? 5 : 2); };
      stellen(); breit.onchange = stellen; this.raeume = liste.map(raum); this.start();
      const st = document.getElementById('stumm'), la = document.getElementById('lautstaerke');
      try { const v = parseFloat(localStorage.getItem('museum-laut')); if (v >= 0 && v <= 1) la.value = v; } catch {}
      Haus.lautstaerke(+la.value);
      la.oninput = () => { Haus.lautstaerke(+la.value); if (Haus.stumm()) st.click(); try { localStorage.setItem('museum-laut', la.value); } catch {} };
      st.onclick = () => { const m = !Haus.stumm(); Haus.stumm(m); st.setAttribute('aria-pressed', m); };
      this.bausteine();
      if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
    },
    start() {
      requestAnimationFrame(lauf);
      /* Auf Touchgeräten darf der Ton erst beim Loslassen starten. */
      for (const art of ['pointerup', 'click']) addEventListener(art, () => { const { ctx } = Haus.haus(); if (ctx.state === 'suspended') ctx.resume(); }, true);
      addEventListener('visibilitychange', () => { if (document.hidden && aktiv) { aktiv(); aktiv = null; } }); },
    bausteine() {
      const k = Haus.klang(), still = () => k.ruhe();
      const spiel = {
        rauschen(t) { const r = k.rauschen(), f = k.ctx.createBiquadFilter(), g = k.ctx.createGain(); f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(6000, t + 1.6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.35, t + .05); g.gain.setValueAtTime(.35, t + 1.5); g.gain.linearRampToValueAtTime(0, t + 1.7); r.connect(f).connect(g).connect(k.aus); r.start(t); r.stop(t + 1.8); },
        resonanz(t) { k.stoss({ t, dauer: .012, freq: 3500, pegel: .5 }); k.koerper({ t, pegel: .5, moden: [[412, .5, .9], [931, .4, .7], [1587, .35, .5], [2480, .25, .35], [3921, .15, .2]] }); },
        takt(t) { let x = 0, d = .16; while (x < 2.6) { k.stoss({ t: t + x, dauer: .006, freq: 2600, q: 1.5, pegel: .5 }); x += d; d = Math.max(.0022, d * .955); } }
      };
      document.querySelectorAll('[data-baustein]').forEach(b => b.onclick = async () => { dran(still); still(); await k.wecken(); spiel[b.dataset.baustein](k.jetzt + .05); });
    }
  };
})();
