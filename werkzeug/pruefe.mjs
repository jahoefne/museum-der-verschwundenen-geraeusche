/* Prüfstand: node werkzeug/pruefe.mjs <id> [--skript datei.mjs] [--nur fotos|probe|demo|skript] [--aus ordner] [--ruhig]
   Öffnet das Exponat in einem eigenen kopflosen Chrome, fotografiert es in drei Breiten, rendert die Regalprobe,
   nimmt die Vorführung auf und schreibt Fotos und Spektrogramme als PNG. */
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir, cpus } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const arg = process.argv.slice(2), id = arg[0], opt = n => { const i = arg.indexOf('--' + n); return i < 0 ? null : arg[i + 1]; };
if (!id) { console.error('Exponat-ID fehlt'); process.exit(1); }
const wurzel = resolve(dirname(fileURLToPath(import.meta.url)), '..'), nur = opt('nur'), aus = resolve(opt('aus') || join(tmpdir(), 'museum-pruefung', id));
mkdirSync(aus, { recursive: true });
const pause = ms => new Promise(r => setTimeout(r, ms));
/* Höchstens ein Drittel der Kerne gleichzeitig: Sonst stockt der Ton, und die Messung stimmt nicht mehr. */
const plaetze = Math.max(2, Math.floor(cpus().length / 3)), warteraum = join(tmpdir(), 'museum-plaetze'); mkdirSync(warteraum, { recursive: true });
let platz = null; const lebt = p => { try { process.kill(p, 0); return true; } catch { return false; } };
for (let v = 0; !platz; v++) {
  for (let i = 0; i < plaetze && !platz; i++) { const p = join(warteraum, 'platz-' + i); try { writeFileSync(p, String(process.pid), { flag: 'wx' }); platz = p; } catch { try { if (!lebt(+readFileSync(p, 'utf8') || process.pid)) rmSync(p, { force: true }); } catch {} } }
  if (!platz) { if (v === 0) console.log('Warte auf einen freien Prüfplatz'); await pause(400 + Math.random() * 300); }
}
process.on('exit', () => rmSync(platz, { force: true })); for (const z of ['SIGINT', 'SIGTERM']) process.on(z, () => process.exit(3));
const profil = mkdtempSync(join(tmpdir(), 'museum-chrome-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profil, '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
const fehler = [];
let ws;
const ende = async c => { try { ws?.close(); } catch {} chrome.kill(); await pause(400); try { rmSync(profil, { recursive: true, force: true, maxRetries: 5 }); } catch {} process.exit(c); };
setTimeout(() => { console.error('Zeitüberschreitung'); ende(2); }, 150000).unref();
try {
  const hafen = join(profil, 'DevToolsActivePort'); for (let i = 0; i < 100 && !existsSync(hafen); i++) await pause(100);
  await pause(150); const port = readFileSync(hafen, 'utf8').split('\n')[0];
  const ziel = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
  ws = new WebSocket(ziel.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let nr = 0; const offen = new Map(), warten = new Map();
  ws.onmessage = m => { const d = JSON.parse(m.data);
    if (d.id) { const [ja, nein] = offen.get(d.id); offen.delete(d.id); return d.error ? nein(new Error(d.error.message)) : ja(d.result); }
    if (d.method === 'Runtime.exceptionThrown') fehler.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') fehler.push(d.params.args.map(a => a.description || a.value).join(' '));
    warten.get(d.method)?.(); };
  const ruf = (method, params = {}) => new Promise((ja, nein) => { offen.set(++nr, [ja, nein]); ws.send(JSON.stringify({ id: nr, method, params })); });
  const js = async a => { const r = await ruf('Runtime.evaluate', { expression: a, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  await ruf('Page.enable'); await ruf('Runtime.enable');
  if (arg.includes('--ruhig')) await ruf('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const laden = async (b, datei = 'werkbank.html?x=' + id) => { const [pfad, frage] = datei.split('?'); await ruf('Emulation.setDeviceMetricsOverride', { width: b, height: b < 500 ? 780 : 900, deviceScaleFactor: 1, mobile: b < 500 }); await ruf('Emulation.setTouchEmulationEnabled', { enabled: b < 500, maxTouchPoints: 1 }); const p = new Promise(r => warten.set('Page.loadEventFired', r)); await ruf('Page.navigate', { url: pathToFileURL(join(wurzel, pfad)).href + (frage ? '?' + frage : '') }); await p; await js('document.fonts.ready.then(()=>1)'); await pause(350); };
  const bild = (n, d) => { const p = join(aus, n + '.png'); writeFileSync(p, Buffer.from(d, 'base64')); return p; };
  const foto = async (n, was = '.raum') => { const k = await js(`(()=>{const r=document.querySelector(${JSON.stringify(was)}).getBoundingClientRect();return{x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height}})()`); console.log('Foto', bild(n, (await ruf('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { ...k, scale: 1 } })).data)); };
  const ton = (n, r) => { const { bild: b, ...z } = r; console.log(n, JSON.stringify(z)); console.log('Spektrogramm', bild(n, b.split(',')[1])); };
  const maus = (type, x, y, x2 = {}) => ruf('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, ...x2 });
  const mitte = s => js(`(()=>{const e=document.querySelector(${JSON.stringify(s)});e.scrollIntoView({block:'center',behavior:'instant'});const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  /* Für eigene Skripte: export default async seite => { await seite.klick('.taste'); await seite.foto('nach-klick') } */
  const beruehren = async (type, punkte) => ruf('Input.dispatchTouchEvent', { type, touchPoints: punkte });
  const seite = { js, pause, laden, ruf,
    wischen: async (von, punkte, ms = 16) => { const p = typeof von === 'string' ? await mitte(von) : von; await beruehren('touchStart', [p]); for (const q of punkte) { await beruehren('touchMove', [q]); await pause(ms); } await beruehren('touchEnd', []); }, foto: (n, was) => foto(n, was || '.raum'), mitte,
    klick: async s => { const p = typeof s === 'string' ? await mitte(s) : s; await maus('mousePressed', p.x, p.y); await pause(30); await maus('mouseReleased', p.x, p.y); },
    ziehen: async (von, punkte, ms = 16) => { const p = typeof von === 'string' ? await mitte(von) : von; await maus('mousePressed', p.x, p.y); for (const q of punkte) { await maus('mouseMoved', q.x, q.y); await pause(ms); } const l = punkte.at(-1) || p; await maus('mouseReleased', l.x, l.y); },
    taste: async (key, text) => { await ruf('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key.length === 1 ? 'Key' + key.toUpperCase() : key, text: text ?? (key.length === 1 ? key : key === 'Enter' ? '\r' : undefined), windowsVirtualKeyCode: { Enter: 13, Backspace: 8, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, ' ': 32 }[key] || key.toUpperCase().charCodeAt(0) }); await ruf('Input.dispatchKeyEvent', { type: 'keyUp', key }); },
    aufnehmen: async (n, fn) => { await js('window._halt=aufnahme();1'); await fn(); ton(n, await js('_halt()')); } };

  if (!nur || nur === 'fotos') for (const b of [1280, 720, 360]) {
    await laden(b); await foto('ruhe-' + b); if (b === 1280) await foto('regal', '.regale li');
    const p = await js(`(()=>{const k=[...document.querySelectorAll('.buehne button,.buehne input,.buehne select,.buehne [role=button],.buehne [tabindex="0"]')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.width<40||r.height<40)});const b=document.querySelector('.buehne').getBoundingClientRect();return{seite_zu_breit:document.documentElement.scrollWidth>${b},buehne:Math.round(b.width)+'x'+Math.round(b.height),kleine_ziele:k.length}})()`);
    console.log('Breite', b, JSON.stringify(p));
  }
  if (!nur || nur === 'probe') { await laden(1280); ton('probe', await js('probeRendern()')); }
  if (!nur || nur === 'demo') {
    await laden(1280); await js('window._halt=aufnahme();1'); await seite.klick('.boden .knopf'); const t0 = Date.now(); let i = 0;
    for (const s of [1, 2.5, 5, 9, 14, 20]) { let l = true; while (Date.now() - t0 < s * 1000 && (l = await js(`document.querySelector('.boden .knopf').textContent!=='Vorführen'`))) await pause(50); await foto('demo-' + ++i, '.buehne'); if (!l) break; }
    for (let j = 0; j < 100 && await js(`document.querySelector('.boden .knopf').textContent!=='Vorführen'`); j++) await pause(100);
    console.log('Vorführung dauerte etwa', ((Date.now() - t0) / 1000).toFixed(1), 's'); await pause(400); ton('demo', await js('_halt()'));
    await js('R.still()'); await pause(200); console.log('Nach ruhe() still:', await js(`(()=>{const a=aufnahme();return new Promise(r=>setTimeout(()=>r(a().spitze_dB<-70),700))})()`));
  }
  if (opt('skript') && (!nur || nur === 'skript')) { await laden(1280); await (await import(pathToFileURL(resolve(opt('skript'))).href)).default(seite); }
  console.log(fehler.length ? 'FEHLER IN DER KONSOLE:\n' + [...new Set(fehler)].join('\n') : 'Keine Konsolenfehler'); await ende(fehler.length ? 1 : 0);
} catch (f) { console.error('Prüfstand:', f.message, fehler.join('\n')); await ende(1); }
