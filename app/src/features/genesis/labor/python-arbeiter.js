// Die Python-Kammer: ein eigener Arbeiter, in dem Python läuft. Er sieht weder die Seite noch Spielstände. Nach dem Start werden ihm Netz und Speicher des Browsers genommen;
// Bibliotheken bekommt er danach nur noch von der Seite gereicht (python-kammer.js), jede mit geprüfter Kennung.
import { loadPyodide } from '../../../../packs/python/kern/pyodide.mjs';

let P = null, puls = 0;
const WEG = ['fetch', 'XMLHttpRequest', 'WebSocket', 'WebTransport', 'EventSource', 'importScripts', 'indexedDB', 'caches', 'BroadcastChannel', 'Worker', 'SharedWorker', 'open'];
const lebt = (was) => { const t = performance.now(); if (t - puls > 400) { puls = t; postMessage({ puls: String(was) }); } };

onmessage = async ({ data: d }) => {
  try {
    if (d.art === 'start') {
      const t0 = performance.now();
      P = await loadPyodide({ indexURL: d.ort, stdout: () => {}, stderr: () => {}, jsglobals: Object.assign(Object.create(null), { lebt }) }); // ohne Vorfahren: Python findet hier nur das Lebenszeichen, keinen Weg zu anderem JavaScript
      for (const n of WEG) try { Object.defineProperty(self, n, { value: undefined, writable: false, configurable: false }); } catch { /* gibt es hier nicht */ }
      P.runPython("import sys, json, os, warnings\nwarnings.filterwarnings('ignore')\nos.makedirs('/genesis', exist_ok=True)\nsys.path.insert(0, '/genesis')");
      return postMessage({ nr: d.nr, aus: { ms: Math.round(performance.now() - t0), version: P.version } });
    }
    if (d.art === 'rad') { P.unpackArchive(new Uint8Array(d.bytes), 'whl'); return postMessage({ nr: d.nr, aus: true }); }
    if (d.art === 'datei') { P.FS.writeFile(d.pfad, d.text); return postMessage({ nr: d.nr, aus: true }); }
    if (d.art === 'speicher') return postMessage({ nr: d.nr, aus: P._module.HEAP8.length });
    // d.python rechnet mit „ein“ (aus JSON) und legt sein Ergebnis in „aus“ ab
    if (d.art === 'rechne') {
      puls = performance.now(); P.globals.set('_ein', d.ein ?? 'null');
      const s = P.runPython(`ein = json.loads(_ein)\naus = None\n${d.python}\njson.dumps(aus)`);
      return postMessage({ nr: d.nr, aus: s });
    }
  } catch (e) { postMessage({ nr: d.nr, fehler: String(e?.message || e).split('\n').filter(Boolean).slice(-2).join(' ').slice(0, 400) }); }
};
