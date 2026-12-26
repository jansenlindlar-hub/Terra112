// Die Wiese um die Füße: Kein Feld darf fehlen, auch wenn die feinste Sorte Halme voll ist. Sonst blitzt beim Laufen der nackte Boden auf.
//   node --test tools/test/rasen.test.mjs

import test from 'node:test';
import assert from 'node:assert/strict';
import { Rasen } from '../../app/src/features/genesis/rasen.js';

const Z = 8, SCHRITT = 12, VOLL = 560;
/** Eine Wiese ohne Grafikkarte: jedes Feld voll besät, dieselben Vorräte je Sorte wie im Spiel auf mittlerer Stufe */
function wiese(je = VOLL) {
  const R = Object.create(Rasen.prototype), sorte = (max, weit) => ({ max, n: 0, weit, arr: new Float32Array(max * SCHRITT), U: { uWeit: { value: { set() {} } } }, geo: {}, m: {}, buf: { clearUpdateRanges() {}, addUpdateRange() {} }, tris: 1 }), G = [14.5, 0.03, 112, 6], F = Float32Array.from({ length: je * SCHRITT }, (_, i) => (i % SCHRITT === 7 ? Math.floor(i / SCHRITT) / VOLL : 0));
  Object.assign(R, { S: { nah: sorte(1100, G), mittel: sorte(4200, G), fern: sorte(6600, G), blume: sorte(1900, [15, 0.05, 74, 1.9]), blumeF: sorte(3100, [15, 0.05, 74, 1.9]), farn: sorte(460, [18, 0.05, 52, 1.2]), see: sorte(260, [26, 0.1, 80, 1]), stein: sorte(620, [24, 0.05, 96, 1]) }, felder: new Map(), stats: {}, _dir: { x: 0, y: 0, z: -1 } });
  const L = []; for (let a = -15; a <= 15; a++) for (let b = -15; b <= 15; b++) { const d = Math.hypot(a, b); if (d <= 15.4) L.push([a, b, d * Z]); } L.sort((p, q) => p[2] - q[2]); R._ring = { n: 15, L };
  for (let a = -17; a <= 17; a++) for (let b = -17; b <= 17; b++) { const g = F.slice(); for (let k = 0; k < je; k++) { g[k * SCHRITT] = a; g[k * SCHRITT + 1] = b; } R.felder.set(a * 65536 + b, { x: a * Z + 4, z: b * Z + 4, y: 0, g, b: null, f: null, s: null, w: null }); } return R;
}
/** Wie viele Büschel jedes Felds stehen in den Puffern? */
const gezeichnet = (R) => { const M = new Map(); for (const k of ['nah', 'mittel', 'fern']) { const s = R.S[k]; for (let i = 0; i < s.n; i++) { const w = `${s.arr[i * SCHRITT]},${s.arr[i * SCHRITT + 1]}`; M.set(w, (M.get(w) || 0) + 1); } } return M; };

test('Wiese: Was vor dem Auge liegt, ist da, an jeder Stelle und in jeder Richtung', () => {
  const R = wiese(); let geprueft = 0, zuviel = 0; for (let s = 0; s < 240; s++) {
    const x = (s * 0.7548776662 % 1) * Z, z = (s * 0.5698402910 % 1) * Z, w = s * 2.399963, neig = -0.45 * (s * 0.618 % 1), D = { x: Math.sin(w) * Math.cos(neig), y: Math.sin(neig), z: -Math.cos(w) * Math.cos(neig) }; R._dir = D; R._sammle({ position: { x, y: 1.7, z }, fov: 60, aspect: 390 / 844 }, 1, 118); const M = gezeichnet(R); zuviel += R.stats.fehlt;
    for (const [a, b] of R._ring.L) { const f = R.felder.get(a * 65536 + b), l = Math.hypot(f.x - x, f.y - 1.7, f.z - z); if (l > 30) continue; const vorn = (f.x - x) * D.x + (f.y - 1.7) * D.y + (f.z - z) * D.z; if (vorn / l < 0.9 && !(l < 6)) continue; const soll = Math.ceil(VOLL * Math.min(1, Math.max(0.03, 1.06 * Math.exp(-Math.max(0, l - 5.8) / 14.5)))) - 1; geprueft++; assert.ok((M.get(`${a},${b}`) || 0) >= soll - 1, `Feld ${a},${b} in ${l.toFixed(1)} m: ${M.get(`${a},${b}`) || 0} statt ${soll} Büschel`); }
  }
  assert.ok(geprueft > 1500, `${geprueft} Felder geprüft`); assert.equal(zuviel, 0, 'selbst in der dichtesten Wiese ist Platz für alles');
});
