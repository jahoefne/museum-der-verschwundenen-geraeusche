/* Klang-Kern: ein AudioContext für das ganze Haus, je Exponat ein eigener Klang mit eigenem Bus.
   Alles wird synthetisiert, es gibt keine Audiodateien. */
(() => {
  'use strict';

  const speicher = new WeakMap();               // je AudioContext: Rauschpuffer und Raumantworten
  const lager = ctx => speicher.get(ctx) || speicher.set(ctx, {}).get(ctx);
  const MIN = 0.0001;

  function rauschpuffer(ctx, art) {
    const l = lager(ctx);
    if (l[art]) return l[art];
    const n = Math.floor(ctx.sampleRate * 4), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, br = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (art === 'rosa') {
        b0 = 0.99765 * b0 + w * 0.0990460; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913;
        d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.22;
      } else if (art === 'braun') { br = (br + 0.02 * w) / 1.02; d[i] = br * 3.5; }
      else d[i] = w;
    }
    return (l[art] = b);
  }

  const RAEUME = { gehaeuse: [0.09, 3.2, 0], zimmer: [0.45, 3.5, 0.006], halle: [2.6, 2.4, 0.03] };
  function raumantwort(ctx, art) {
    const l = lager(ctx), key = 'hall_' + art;
    if (l[key]) return l[key];
    const [dauer, kruemmung, vor] = RAEUME[art] || RAEUME.zimmer, sr = ctx.sampleRate;
    const n = Math.floor(sr * (dauer + vor)), v = Math.floor(sr * vor), b = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let tief = 0;
      for (let i = v; i < n; i++) {
        const x = (i - v) / (n - v), a = 1 - 0.75 * x;       // Höhen klingen schneller ab
        tief += a * ((Math.random() * 2 - 1) - tief);
        d[i] = tief * Math.pow(1 - x, kruemmung);
      }
    }
    return (l[key] = b);
  }

  /* Ein Klang gehört genau einem Exponat. quelle() liefert { ctx, ziel }. */
  class Klang {
    constructor(quelle) { this._quelle = quelle; this._neu(); }
    _neu() { this._bus = null; this._quellen = new Set(); this._uhren = new Set(); this._bilder = new Set(); this._halle = {}; this.zuletzt = 0; }

    get ctx() { return this._quelle().ctx; }
    get jetzt() { return this.ctx.currentTime; }
    /* Was man in diesem Moment wirklich hört: für Bilder, die zum Ton passen sollen (Bluetooth kann 200 ms verzögern). */
    get hoerzeit() { const c = this.ctx; return c.currentTime - (c.outputLatency || c.baseLatency || 0); }

    /* Ausgang des Exponats. Immer frisch über k.aus holen: nach ruhe() ist es ein neuer Knoten. */
    get aus() {
      if (!this._bus) {
        const { ctx, ziel } = this._quelle(), g = ctx.createGain(), a = ctx.createAnalyser();
        a.fftSize = 2048; a.smoothingTimeConstant = 0.6;
        g.connect(a); a.connect(ziel);
        this._bus = g; this.messer = a;
      }
      return this._bus;
    }

    /* In jedem Klick-/Tasten-Handler zuerst aufrufen. */
    async wecken() { const c = this.ctx; if (c.state === 'suspended' && c.resume) await c.resume(); this.aus; this.zuletzt = performance.now(); return this; }

    /* Startbare Knoten anmelden, damit ruhe() sie stoppen kann. */
    merke(q) { this._quellen.add(q); q.addEventListener('ended', () => this._quellen.delete(q)); this.zuletzt = performance.now(); return q; }

    /* Alles sofort still: Bus ausblenden, Quellen stoppen, Uhren und Animationen löschen. */
    ruhe() {
      const bus = this._bus, messer = this.messer, quellen = this._quellen, c = bus && bus.context;
      this._uhren.forEach(clearTimeout); this._bilder.forEach(cancelAnimationFrame);
      if (bus) {
        const t = c.currentTime;
        bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(bus.gain.value, t); bus.gain.linearRampToValueAtTime(0, t + 0.04);
        setTimeout(() => { quellen.forEach(q => { try { q.stop(); } catch {} }); bus.disconnect(); messer.disconnect(); }, 80);
      }
      this._neu();
    }

    /* Zeit. Alle drei enden still bei ruhe(); ein offenes warte() löst dann nie auf. */
    nach(sek, fn) { const u = setTimeout(() => { this._uhren.delete(u); fn(); }, sek * 1000); this._uhren.add(u); return () => { clearTimeout(u); this._uhren.delete(u); }; }
    warte(sek) { return new Promise(r => this.nach(sek, r)); }
    bild(fn) {                                   // fn(sekundenSeitStart, delta) je Bild, bis sie false liefert
      let id, start, vor, aus = false; const bilder = this._bilder;
      const lauf = z => { bilder.delete(id); if (aus) return; start ??= z; const d = (z - (vor ?? z)) / 1000; vor = z; if (fn((z - start) / 1000, d) !== false && !aus) { id = requestAnimationFrame(lauf); bilder.add(id); } };
      id = requestAnimationFrame(lauf); bilder.add(id);
      return () => { aus = true; cancelAnimationFrame(id); bilder.delete(id); };
    }

    /* Bausteine. t ist immer absolute Audiozeit (k.jetzt + x), ziel ein AudioNode (Vorgabe k.aus). */
    rauschen(art = 'weiss') { const q = this.ctx.createBufferSource(); q.buffer = rauschpuffer(this.ctx, art); q.loop = true; return this.merke(q); }

    /* Kurzer gefilterter Rauschstoß: Klick, Anschlag, Reibung. */
    stoss({ t = this.jetzt, dauer = 0.03, freq = 2000, bis, q = 1, typ = 'bandpass', art = 'weiss', pegel = 0.5, an = 0.0008, ziel = this.aus } = {}) {
      const r = this.rauschen(art), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      f.type = typ; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
      if (bis) f.frequency.exponentialRampToValueAtTime(bis, t + an + dauer);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pegel, t + an); g.gain.exponentialRampToValueAtTime(MIN, t + an + dauer);
      r.connect(f).connect(g).connect(ziel); r.start(t, Math.random() * 3.5); r.stop(t + an + dauer + 0.02);
      return g;
    }

    /* Einfacher Ton mit Ein- und Ausschwingen. */
    ton({ t = this.jetzt, freq = 440, bis, dauer = 0.2, typ = 'sine', pegel = 0.3, an = 0.004, ab = 0.03, ziel = this.aus } = {}) {
      const o = this.merke(this.ctx.createOscillator()), g = this.ctx.createGain();
      o.type = typ; o.frequency.setValueAtTime(freq, t); if (bis) o.frequency.exponentialRampToValueAtTime(bis, t + dauer);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pegel, t + an);
      g.gain.setValueAtTime(pegel, Math.max(t + an, t + dauer - ab)); g.gain.linearRampToValueAtTime(0, Math.max(t + an, t + dauer - ab) + ab);
      o.connect(g).connect(ziel); o.start(t); o.stop(t + Math.max(dauer, an + ab) + 0.02);
      return { o, g };
    }

    /* Angeschlagener Körper (Modalsynthese): moden = [[freqHz, pegel, abklingzeitSek], ...]. */
    koerper({ t = this.jetzt, moden, pegel = 0.5, streuung = 0.012, ziel = this.aus } = {}) {
      const s = this.ctx.createGain(); s.gain.value = pegel; s.connect(ziel);
      for (const [f, p, ab] of moden) {
        const o = this.merke(this.ctx.createOscillator()), g = this.ctx.createGain();
        o.frequency.value = f * (1 + (Math.random() * 2 - 1) * streuung);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(p, t + 0.0007); g.gain.exponentialRampToValueAtTime(MIN, t + 0.0007 + ab);
        o.connect(g).connect(s); o.start(t); o.stop(t + ab + 0.02);
      }
      return s;
    }

    /* Raum als Send-Effekt: etwas nach k.hall('zimmer') verbinden, trocken zusätzlich nach k.aus. */
    hall(art = 'zimmer', anteil = 0.25) {
      const key = art + anteil; if (this._halle[key]) return this._halle[key];
      const c = this.ctx.createConvolver(), g = this.ctx.createGain(); c.buffer = raumantwort(this.ctx, art); g.gain.value = anteil;
      c.connect(g).connect(this.aus); return (this._halle[key] = c);
    }
  }

  /* Das Haus: ein gemeinsamer Kontext mit Begrenzer und Lautstärke. */
  let ctx = null, eingang = null, regler = null, laut = 0.8, stumm = false;
  const stellen = () => { if (regler) regler.gain.setTargetAtTime(stumm ? 0 : laut * laut, ctx.currentTime, 0.015); };
  function haus() {
    if (!ctx) {
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      eingang = ctx.createDynamicsCompressor();
      eingang.threshold.value = -9; eingang.knee.value = 6; eingang.ratio.value = 12; eingang.attack.value = 0.002; eingang.release.value = 0.12;
      regler = ctx.createGain(); regler.gain.value = stumm ? 0 : laut * laut;
      eingang.connect(regler).connect(ctx.destination);
    }
    return { ctx, ziel: eingang };
  }

  window.Klang = Klang;
  window.Haus = {
    haus, klang: () => new Klang(haus),
    lautstaerke(v) { if (v !== undefined) { laut = v; stellen(); } return laut; },
    stumm(v) { if (v !== undefined) { stumm = v; stellen(); } return stumm; }
  };
})();
