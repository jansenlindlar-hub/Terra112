// Das Steinmetzwerk: formt in einem eigenen Faden aus der Dichte (masse.js) Netze, Stück für Stück. Verfahren: „Surface
// Nets“ – in jeder Zelle, durch die eine Oberfläche geht, sitzt genau ein Punkt, und Nachbarn werden verbunden. Das gibt
// ruhige, runde Formen mit wenig Dreiecken. Die Normalen kommen aus der Dichte selbst, darum bleibt auch Grobes weich.

import { STUFE } from './netz.js';
import { netzAus } from './karst.js';
import { baueHaus } from './hausbau.js';
import { dichte, lot, nische, schraenke, steine } from './masse.js';
import { relief } from './relief.js';

/** Ein Stück Höhle. fein: so oft wird jedes Dreieck geteilt (relief.js) @returns {object|null} siehe relief() */
export const stueck = (N, cx, cz, C, h, fein = 0) => { const r = form(N, cx, cz, C, h); return r && relief(r, N.karst ? 'karst' : N.e, fein); };
/** Die grobe Form. @returns {{ p: Float32Array, n: Float32Array, a: Float32Array [Schatten, nass, roh (unter 0: hier steht etwas an der Wand), Höhe über dem Boden], i: Uint32Array }|null} */
export function form(N, cx, cz, C, h) {
  const n = Math.round(C / h) + 1, x0 = cx * C - h, z0 = cz * C - h, m = n + 2, M = N.sammle(x0 - 8, z0 - 8, x0 + C + 10, z0 + C + 10), S = steine(N, M).filter((t) => t[1] > x0 - 3 && t[1] < x0 + C + 5 && t[3] > z0 - 3 && t[3] < z0 + C + 5), L = new Array(m * m); let lo = 1e9, hi = -1e9, frei = 0;
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const o = lot(N, M, x0 + i * h, z0 + j * h, {}); L[j * m + i] = o; if (o.d > -1.4) { lo = Math.min(lo, o.unten - 0.9); hi = Math.max(hi, o.y + o.H + 1.9); if (o.d > 0) frei++; } } if (!frei) return null;
  const y0 = Math.floor(lo / h) * h, ny = Math.ceil((hi - y0) / h) + 2, F = new Float32Array(m * m * ny).fill(-1), at = (i, k, j) => (j * m + i) * ny + k, nah = S.map((t) => [t[1], t[3], t[5] * 2.6 + 1.4, t]); const Q0 = M.K.flatMap((k) => schraenke(N, k));
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const o = L[j * m + i]; if (o.d < -2.1) continue; const x = x0 + i * h, z = z0 + j * h, T = []; for (const [a, b, r, t] of nah) if ((a - x) ** 2 + (b - z) ** 2 < r * r) T.push(t); const ka = Math.max(0, Math.floor((o.unten - 0.8 - y0) / h)), kb = Math.min(ny - 1, Math.ceil((o.y + o.H + 1.7 - y0) / h)), b = at(i, 0, j); for (let k = ka; k <= kb; k++) F[b + k] = dichte(o, x, y0 + k * h, z, T, N.e); o.T = T; for (const q of Q0) { if (Math.abs(x - q.x) > 3 || Math.abs(z - q.z) > 3) continue; o.ruhe = Math.max(o.ruhe || 0, nische(q, x, q.unten + 1, z) > -0.8 ? 1 : 0); for (let k = ka; k <= kb; k++) { const y = y0 + k * h; F[b + k] = Math.max(F[b + k], Math.min(nische(q, x, y, z), y - o.unten)); } } }
  const V = new Int32Array(m * m * ny).fill(-1), P = [], Q = [], A = [], I = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], f = new Float64Array(8);
  for (let j = 0; j < m - 1; j++) for (let i = 0; i < m - 1; i++) { const b = [at(i, 0, j), at(i + 1, 0, j), at(i, 0, j + 1), at(i + 1, 0, j + 1)]; if (L[j * m + i].d < -2.1 && L[j * m + i + 1].d < -2.1 && L[(j + 1) * m + i].d < -2.1) continue; for (let k = 0; k < ny - 1; k++) {
    let s = 0; for (let c = 0; c < 4; c++) { f[c * 2] = F[b[c] + k]; f[c * 2 + 1] = F[b[c] + k + 1]; if (f[c * 2] > 0) s++; if (f[c * 2 + 1] > 0) s++; } if (!s || s === 8) continue; let x = 0, y = 0, z = 0, q = 0; for (const [u, v] of E) { const a = f[u], d = f[v]; if (a > 0 === d > 0) continue; const t = a / (a - d), ux = (u >> 1) & 1, uy = u & 1, uz = u >> 2, vx = (v >> 1) & 1, vy = v & 1, vz = v >> 2; x += ux + (vx - ux) * t; y += uy + (vy - uy) * t; z += uz + (vz - uz) * t; q++; } x = x / q + i; y = y / q + k; z = z / q + j; V[at(i, k, j)] = P.length / 3; const X = x0 + x * h, Y = y0 + y * h, Z = z0 + z * h; P.push(X, Y, Z);
    // Normale: Gefälle der Dichte aus den acht Ecken; Schatten in Ritzen: wie viel Luft ist ein Stück weiter draußen?
    let gx = f[2] + f[3] + f[6] + f[7] - f[0] - f[1] - f[4] - f[5], gy = f[1] + f[3] + f[5] + f[7] - f[0] - f[2] - f[4] - f[6], gz = f[4] + f[5] + f[6] + f[7] - f[0] - f[1] - f[2] - f[3]; const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; Q.push(gx, gy, gz); let ao = 0; for (const [w, g] of [[1.4, 0.5], [3, 0.3], [5.5, 0.2]]) { const a = Math.max(0, Math.min(m - 1, Math.round(x + gx * w))), c = Math.max(0, Math.min(ny - 1, Math.round(y + gy * w))), d = Math.max(0, Math.min(m - 1, Math.round(z + gz * w))); ao += g * Math.max(0, Math.min(1, F[at(a, c, d)] / (w * h * 0.8))); } const o = L[j * m + i]; A.push(0.25 + 0.75 * ao, o.nass || 0, o.ruhe ? -2 : o.roh ?? 1, Y - (o.unten ?? Y)); } }
  // Verbinden: Jede Kante zwischen Luft und Stein wird zu einem Viereck
  const viereck = (a, b, c, d, um) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (um) I.push(a, c, b, c, d, b); else I.push(a, b, c, c, b, d); };
  for (let j = 1; j < m - 1; j++) for (let i = 1; i < m - 1; i++) for (let k = 1; k < ny - 1; k++) { const w = F[at(i, k, j)] > 0; if (i < m - 1 && w !== F[at(i + 1, k, j)] > 0 && i < n && j < n + 0) viereck(V[at(i, k - 1, j - 1)], V[at(i, k, j - 1)], V[at(i, k - 1, j)], V[at(i, k, j)], w); if (w !== F[at(i, k + 1, j)] > 0 && i < n && j < n) viereck(V[at(i - 1, k, j - 1)], V[at(i - 1, k, j)], V[at(i, k, j - 1)], V[at(i, k, j)], w); if (w !== F[at(i, k, j + 1)] > 0 && i < n && j < n) viereck(V[at(i - 1, k - 1, j)], V[at(i, k - 1, j)], V[at(i - 1, k, j)], V[at(i, k, j)], w); }
  return { p: Float32Array.from(P), n: Float32Array.from(Q), a: Float32Array.from(A), i: Uint32Array.from(I) };
}

/** Ein Haus als feste Felder, fertig für die Grafikkarte */
export function hausRoh(h, y, fein) { const B = baueHaus(h, y, { fein }); return { fest: B.fest.roh(), schleier: B.schleier.roh(), aussen: B.aussen.roh(), stuecke: [...B.stuecke], flecken: B.flecken, kisten: B.kisten, uhren: B.uhren, scheiben: B.scheiben, tanks: B.tanks, blaetter: B.blaetter.map((b) => ({ ...b, t: b.t.id })), leuchten: B.leuchten.map((l) => ({ ...l, l: h.lampen.indexOf(l.l) })) }; }

if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) {
  let N = null, key = ''; globalThis.onmessage = ({ data: m }) => { const k = `${m.seed}/${m.e}/${JSON.stringify(m.saele || [])}/${(m.erbe || []).length}/${m.karst ? 1 : 0}`; if (k !== key) { key = k; N = netzAus(m); } let r = null; const mit = []; try { if (m.haus) { const q = N.knoten(m.i, m.j); r = hausRoh(q.haus, q.y + STUFE, m.fein); for (const f of [r.fest, r.schleier, r.aussen]) mit.push(f.p.buffer, f.n.buffer, f.m.buffer, f.c.buffer, f.u.buffer, f.i.buffer, f.g.buffer); } else { r = stueck(N, m.i, m.j, m.C, m.h, m.s || 0); if (r) mit.push(r.p.buffer, r.n.buffer, r.b.buffer, r.a.buffer, r.i.buffer); } } catch (e) { console.info('[genesis] Stein', String(e?.stack || e)); } globalThis.postMessage({ i: m.i, j: m.j, e: m.e, nr: m.nr, haus: !!m.haus, r }, mit); };
}
