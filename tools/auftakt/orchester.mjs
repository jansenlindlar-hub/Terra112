// Das Orchester der App für Werkzeuge ohne Browser: dieselben Aufnahmen (app/assets/library/musik), ausgepackt mit ffmpeg, in der Form, die
// rechne.js (spieleTon) erwartet. Welche Aufnahme zu einem Ton gehört, entscheidet dieselbe Klasse wie in der App (aufnahmen.js).

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { Aufnahmen } from '../../app/src/features/genesis/musik/aufnahmen.js';
import { namen, umfang, wer } from '../../app/src/features/genesis/musik/instrumente.js';

const LIB = new URL('../../app/assets/library/musik/', import.meta.url);

export class Orchester {
  constructor() { this.A = new Aufnahmen(null, null); for (const e of JSON.parse(readFileSync(new URL('manifest.json', LIB), 'utf8')).items) this.A.I.set(e.id, { id: e.id, sr: e.meta.sr, k: e.meta.k, toene: e.meta.toene, namen: e.meta.namen || null, frei: e.meta.frei || 5.5, datei: readFileSync(new URL(e.files.audio.path, LIB)) }); this.M = new Map(); }
  /** Name und Tonhöhe, wie das Orchester sie spielen kann: alte Namen übersetzt, zu tiefe und zu hohe Töne eine Oktave versetzt */
  wer(i, m) { const w = wer(i, m); if (namen(w)) return [w, m]; const [u, o] = umfang(w); while (m < u) m += 12; while (m > o) m -= 12; return [w, m]; }
  /** @returns {{ D: Float32Array[], sr: number, f: number, a: number, b: number }} D: Kanäle, f: Grundton (Hz), a, b: Schleife (s; 0: keine) */
  hol(i, m, nr = 0) {
    const q = this.A.wo(i, namen(i)?.[m] ?? m, nr); if (!q) throw new Error(`${i} hat keinen Ton bei ${m}`); let G = this.M.get(q.k); if (G) return G; const { I, j } = q, [h, o, n, , , a, b, g] = I.toene[j], r = spawnSync('ffmpeg', ['-v', 'error', '-f', 'mp3', '-i', 'pipe:0', '-f', 'f32le', '-ac', String(I.k), '-ar', String(I.sr), '-'], { input: I.datei.subarray(o, o + n), maxBuffer: 1e8 }); if (r.status !== 0) throw new Error(`ffmpeg: ${r.stderr}`);
    const x = new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + (r.stdout.byteLength & ~3))), l = Math.floor(x.length / I.k), v = 10 ** (g / 20), D = Array.from({ length: I.k }, (_, c) => { const d = new Float32Array(l); for (let k = 0; k < l; k++) d[k] = x[k * I.k + c] * v; return d; }); this.M.set(q.k, (G = { D, sr: I.sr, f: 440 * 2 ** ((h - 69) / 12), a, b })); return G;
  }
}
