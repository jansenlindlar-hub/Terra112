#!/usr/bin/env node
// Labor für den Umbau: dieselbe Werkbank wie in der App (src/umbau), nur mit Dateien statt blob:-Adressen. Alle Vergleiche
// laufen in kurzen Scheiben abwechselnd, darum trifft fremde Last beide Fassungen gleich. Ein Arbeitsfaden rechnet, der
// Hauptfaden wacht: Hängt eine Fassung, wird der Faden beendet und dort weitergemacht, wo er stand.
//
//   nice -n 15 node tools/evolve/umbau.mjs --minuten 12 [--ziel app|selbst|beide] [--saat 7]   suchen
//   node tools/evolve/umbau.mjs --bilanz                                                        alles zusammen gegen das Original messen
//   node tools/evolve/umbau.mjs --vorfahren                                                     Gefundenes in die App legen (src/umbau/vorfahren.js)
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HIER = fileURLToPath(new URL('.', import.meta.url)), APP = fileURLToPath(new URL('../../app/', import.meta.url)), STAND = join(HIER, 'stand', 'umbau.json');

/** Zeichenfläche ohne Bild: Die Prüfung vergleicht Netze und Karten, keine gemalten Bilder */
function malerei() {
  class Ctx { constructor(c) { this.canvas = c; return new Proxy(this, { get: (t, k) => (k in t ? t[k] : typeof k !== 'string' ? undefined : k === 'createImageData' || k === 'getImageData' ? (a, b, w, h) => { const W = k === 'getImageData' ? w : a, H = k === 'getImageData' ? h : b; return { data: new Uint8ClampedArray(W * H * 4), width: W, height: H }; } : k === 'measureText' ? () => ({ width: 10 }) : /^create/.test(k) ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } }); } }
  globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return (this.c ||= new Ctx(this)); } transferToImageBitmap() { return { width: this.width, height: this.height }; } };
}
/** Kacheln aus dem mitgelieferten Paket Zürich, so bestellt wie auf einem Telefon */
function stadt() {
  const w = 256, data = new Float32Array(w * w); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) data[y * w + x] = 420 + 40 * Math.sin(x / 31) * Math.cos(y / 23) + 12 * Math.sin((x + y) / 9);
  const io = { stats: {}, vector: async (z, x, y) => { const f = `${APP}packs/zurich/v/${z}/${x}/${y}.pbf`; if (!existsSync(f)) return { source: 'none' }; const b = readFileSync(f); return { buffer: b.buffer.slice(b.byteOffset, b.byteOffset + b.length), source: 'pack' }; }, elevation: async () => ({ grid: { w, data }, source: 'pack' }) };
  const near = (x, y, o) => ({ kind: 'near', z: 14, x, y, ez: 12, T: 1656, lat: 47.37, lon: 8.54, lang: 'de', season: 0.5, style: null, streets: true, maxLamps: 200, detail: true, shipDetail: false, signAtlas: 'medium', props: true, lite: false, gridN: 64, maskSize: 1024, colorSize: 512, maxTrees: 5200, classSize: 512, imagery: null, lightmap: 0, grass: false, ...o });
  // Vorn drei kleine zum Stoppen, dahinter große und besondere, die nur dasselbe ergeben müssen
  return { io, jobs: [near(8581, 5740), near(8583, 5737), near(8583, 5739), { kind: 'far', z: 10, x: 536, y: 358, T: 26500, lang: 'de', gridN: 96, colorSize: 512, classSize: 512, imagery: null }, near(8577, 5740, { lang: 'en', season: 0 }), near(8581, 5739, { lite: true }), near(8580, 5737, { shipDetail: true, grass: true })], takt: [0, 1, 2] };
}

if (!isMainThread) {
  malerei(); const { stand, saat, plan, tmp } = workerData, { Werkbank } = await import(pathToFileURL(`${APP}src/umbau/werkbank.js`)), { rng } = await import(pathToFileURL(`${APP}src/core/math.js`)); let nr = 0, geladen = 0;
  const env = { root: pathToFileURL(APP).href, load: async (u) => readFileSync(APP + u, 'utf8'), make: (t) => { const f = join(tmp, `${process.pid}-${nr++}.mjs`); writeFileSync(f, t); geladen++; return pathToFileURL(f).href; }, get: (u) => import(u), drop: (L) => { for (const u of L) try { unlinkSync(fileURLToPath(u)); } catch { /* schon weg */ } }, clock: () => performance.now(), rast: () => new Promise((r) => setImmediate(r)), rnd: rng(saat), sagt: (m) => parentPort.postMessage(m), stadt: async () => stadt() };
  const W = new Werkbank(env, stand);
  if (plan.bilanz) { for (const z of plan.ziele) { const b = await W.bilanz(z, z === 'app' ? 280 : 16); parentPort.postMessage({ t: 'bilanz', ziel: z, b }); } process.exit(0); }
  const Z = plan.ziele; for (let i = W.s.runden.selbst + W.s.runden.app; ; i++) { const z = Z[i % Z.length]; parentPort.postMessage({ t: 'runde', ziel: z }); await W.runde(z, plan.runde, () => geladen > 9000); parentPort.postMessage({ t: 'stand', stand: W.s }); if (geladen > 9000) break; }
  parentPort.postMessage({ t: 'neustart' });
} else {
  const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true; };
  mkdirSync(join(HIER, 'stand'), { recursive: true }); let stand = existsSync(STAND) && !arg('neu') ? JSON.parse(readFileSync(STAND, 'utf8')) : null;
  if (arg('vorfahren')) {
    // In die App kommt nur, was auch im Gesamtvergleich (--bilanz) bestätigt ist
    const gilt = (z) => stand.bilanz?.[z]?.gewinn > 0.005 && stand.bilanz[z].t > 2, raus = [...new Set(stand.fest.map((c) => c.ziel))].filter((z) => !gilt(z)); for (const z of raus) console.log(`${z}: im Gesamtvergleich nicht bestätigt, wird verworfen`, JSON.stringify(stand.bilanz?.[z] || 'noch nicht gemessen'));
    const weg = new Set(stand.fest.filter((c) => !gilt(c.ziel)).map((c) => c.id)).size; if (weg) { stand.stufen.gewonnen -= weg; stand.stufen['nicht bestätigt'] = (stand.stufen['nicht bestätigt'] || 0) + weg; }
    stand.verworfen = [...(stand.verworfen || []), ...stand.fest.filter((c) => !gilt(c.ziel)).map((c) => ({ id: c.id, path: c.path, was: c.was, gewinn: c.gewinn, t: c.t, bilanz: stand.bilanz?.[c.ziel] }))]; stand.fest = stand.fest.filter((c) => gilt(c.ziel)); writeFileSync(STAND, JSON.stringify(stand));
    const F = stand.fest.map(({ zeit, ...c }) => (void zeit, c)); writeFileSync(`${APP}src/umbau/vorfahren.js`, `// Was GENESIS im Labor am Quelltext dieser App gefunden hat (tools/evolve/umbau.mjs). Nicht von Hand geschrieben.\n// Jede Änderung trägt ihren Beleg: gemessener Gewinn, Sicherheit (t) und Zahl der Vergleiche.\nexport default ${JSON.stringify({ v: 1, bilanz: Object.fromEntries(Object.entries(stand.bilanz || {}).filter(([z]) => gilt(z))), versucht: stand.versucht, stufen: stand.stufen, fest: F }, null, 1)};\n`); console.log(`${F.length} Änderungen in src/umbau/vorfahren.js`); process.exit(0);
  }
  const ziel = arg('ziel', 'beide'), plan = { ziele: ziel === 'beide' ? ['selbst', 'app'] : [ziel], runde: Number(arg('runde', 60)) * 1000, bilanz: !!arg('bilanz') }, ende = Date.now() + Number(arg('minuten', 10)) * 60e3, tmp = join(tmpdir(), `umbau-${process.pid}`); mkdirSync(tmp, { recursive: true });
  let faden, letzte = null, uhr, saat = Number(arg('saat', 1)); const t0 = Date.now(), min = () => ((Date.now() - t0) / 60e3).toFixed(1), sichern = () => { if (stand) writeFileSync(STAND, JSON.stringify(stand)); };
  const schluss = async () => { clearInterval(uhr); await faden.terminate(); sichern(); rmSync(tmp, { recursive: true, force: true }); console.log(`${min()} min · versucht ${stand?.versucht} · ${JSON.stringify(stand?.stufen)} · Änderungen ${stand?.fest.length}`); process.exit(0); };
  let zuletzt = Date.now(); const starte = () => {
    faden = new Worker(fileURLToPath(import.meta.url), { workerData: { stand, saat: saat++, plan, tmp }, resourceLimits: { maxOldGenerationSizeMb: 2600 } }); zuletzt = Date.now();
    faden.on('message', (m) => {
      zuletzt = Date.now(); if (m.t === 'stand') { const b = stand?.bilanz; stand = m.stand; if (b) stand.bilanz = b; sichern(); } if (m.t === 'versuch') letzte = m; if (m.t === 'neustart') faden.terminate();
      if (m.t === 'urteil' && letzte && (m.ok || arg('laut'))) console.log(`${min()} ${m.ok ? '✓' : '·'} ${letzte.ziel} ${letzte.path.replace(/^src\//, '')} ${letzte.wo}: ${letzte.was} – ${m.grund}${m.gewinn !== undefined ? ` ${(100 * m.gewinn).toFixed(1)} % (t ${m.tt?.toFixed(1)}, n ${m.n})` : ''} heiß ${(100 * (m.heiss || 0)).toFixed(1)} %`);
      if (m.t === 'bilanz') { console.log('Bilanz', m.ziel, JSON.stringify(m.b)); stand.bilanz = { ...(stand.bilanz || {}), [m.ziel]: m.b }; sichern(); }
    });
    faden.on('error', (e) => { console.log(`${min()} ! ${String(e?.message || e).slice(0, 300)}`); }); faden.on('exit', () => { if (plan.bilanz) schluss(); else if (Date.now() < ende) starte(); });
  };
  starte(); uhr = setInterval(() => { if (Date.now() > ende && !plan.bilanz) schluss(); else if (!plan.bilanz && Date.now() - zuletzt > 240e3) { console.log(`${min()} hängt: ${letzte?.path} ${letzte?.was}`); if (stand && letzte) stand.getan.push(letzte.id); faden.terminate(); } }, 2000);
}
void readdirSync; void statSync;
