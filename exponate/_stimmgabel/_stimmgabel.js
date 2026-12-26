/* Beispiel für den Vertrag, kein Teil der Ausstellung. */
(() => {
  'use strict';
  const anschlag = (k, t) => { k.stoss({ t, dauer: 0.008, freq: 4200, pegel: 0.3 }); k.koerper({ t, pegel: 0.6, streuung: 0, moden: [[440, 0.7, 2.6], [2756, 0.15, 0.5]] }); };
  const GABEL = `<rect x="182" y="0" width="16" height="190" rx="8" fill="#c9ced2"/><rect x="242" y="0" width="16" height="190" rx="8" fill="#a9b0b6"/><path d="M182 180h76v16a38 38 0 0 1-76 0z" fill="#b8bec3"/><rect x="212" y="225" width="16" height="135" fill="#a9b0b6"/>`;
  Museum.exponat({
    id: '_stimmgabel', name: 'Stimmgabel', zeit: 'Beispiel',
    bedienung: 'Tippe die Gabel an.',
    schild: { was: 'Ein Beispiel für den Vertrag.', ende: 'Sie ist nicht verschwunden.', klang: 'Zwei Zinken schwingen gegeneinander.' },
    quellen: [{ titel: 'Beispiel', url: 'https://example.org' }],
    mini: `<svg viewBox="0 0 240 200" aria-hidden="true"><g transform="translate(0 -10) scale(.55)">${GABEL}</g></svg>`,
    probe(k, t) { anschlag(k, t); return 1.8; },
    aufbau(buehne, k) {
      buehne.innerHTML = `<svg viewBox="0 0 440 360" role="img" aria-label="Stimmgabel"><g class="gabel" tabindex="0" role="button" aria-label="Anschlagen">${GABEL}</g></svg>`;
      const g = buehne.querySelector('.gabel');
      const los = () => { anschlag(k, k.jetzt + 0.01); k.bild(s => { g.setAttribute('transform', `translate(${Math.sin(s * 90) * 2 * Math.exp(-s * 2)} 0)`); return s < 2; }); };
      g.onclick = los; g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); los(); } };
      return { async vorfuehren() { los(); await k.warte(1.2); los(); await k.warte(1.5); }, ruhe() { g.removeAttribute('transform'); } };
    }
  });
})();
