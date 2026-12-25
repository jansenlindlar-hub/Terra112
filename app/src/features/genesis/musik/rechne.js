// Rechnet ein Stück ganz aus, ohne Browser und ohne Lautsprecher: für die Prüfungen, für Hörproben und für das Ohr des
// Komponisten. Gemischt wird genauso wie in Echtzeit (spiele.js) – dieselben Töne, dieselben Wege, derselbe Raum.

import { biquad, db, falte, klemm, lufs, mal, raumantwort, same, siebe, spitze } from './dsp.js';
import { lage, probe, schluessel } from './instrumente.js';
import { RAEUME } from './stile.js';
import { noten } from './satz.js';

export const ZIEL = -20;                                                                     // so laut ist jedes Stück am Ende (LUFS)
export const staerke = (v, l) => v ** 1.35 * db(l);
/** Ein Vorrat schon gerechneter Töne, damit derselbe Klang nicht zweimal entsteht */
export class Vorrat { constructor(max = 700) { this.M = new Map(); this.max = max; } hol(i, p, m) { const k = schluessel(i, p, m); let G = this.M.get(k); if (!G) { G = probe(i, p, lage(i, m)); this.M.set(k, G); if (this.M.size > this.max) this.M.delete(this.M.keys().next().value); } return G; } }
const RAUM = new Map();
export function raum(name, sr) { const k = `${name}|${sr}`; let R = RAUM.get(k); if (!R) { R = raumantwort(sr, RAEUME[name] || RAEUME.saal, same(name) % 1000); RAUM.set(k, R); } return R; }

/**
 * @param {object} g Erbgut @param {number} sr Abtastrate @param {object} o { vorrat, bis: höchstens so viele Sekunden, trocken: ohne Hall, nur: Nummern der Spuren, P: fertige Partitur, roh: nicht angleichen }
 * @returns {{ L: Float32Array, R: Float32Array, sr: number, P: object, lufs: number, ausgleich: number, vorSpitze: number }}
 */
export function rechne(g, sr = 44100, { vorrat = new Vorrat(), bis = 600, trocken = false, nur = null, P = null, roh = false, ziel = ZIEL } = {}) {
  P ||= noten(g); const sek = Math.min(bis, P.dauer + 6), n = Math.ceil(sek * sr), T = [new Float32Array(n), new Float32Array(n)], H = [new Float32Array(n), new Float32Array(n)], S = P.spuren.map(() => null);
  P.N.forEach(([a, d, m, v, s], k) => { if (nur && !nur.includes(s)) return; if (a > sek - 0.1) return; const sp = P.spuren[s], B = (S[s] ||= [new Float32Array(n), new Float32Array(n)]); spieleTon(B, sr, vorrat.hol(sp.i, sp.p, m), sp.i === 'trommel' ? 1 : null, m, a, d, staerke(v, sp.l), sp.b, P.enden?.[k] ?? 1e9); });
  S.forEach((B, s) => { if (!B) return; const K = P.spuren[s].kurve || [[0, 1]], w = P.spuren[s].n * (g.ra?.[1] ?? 0.25); let j = 0; for (let i = 0; i < n; i++) { const t = i / sr; while (j < K.length - 1 && t >= K[j + 1][0]) j++; const [a, x] = K[j], q = K[j + 1], f = q && t > a ? x + (q[1] - x) * klemm((t - a) / (q[0] - a), 0, 1) : x, l = B[0][i] * f, r = B[1][i] * f; T[0][i] += l; T[1][i] += r; H[0][i] += l * w; H[1][i] += r * w; } S[s] = null; });
  if (!trocken) { const [hl, hr] = raum(g.ra?.[0], sr); falte(H[0], H[1], hl, hr, T[0], T[1], 1); } for (const d of T) { siebe(d, biquad('hoch', 26, 0.7, sr)); if (g.eq) { siebe(d, biquad('tiefregal', 210, 0.7, sr, g.eq[0])); siebe(d, biquad('hochregal', 2400, 0.7, sr, g.eq[1])); } } const laut = lufs(T, sr), k = roh ? 1 : db(klemm(ziel - laut, -30, 30)); for (const d of T) mal(d, k); const vor = Math.max(spitze(T[0]), spitze(T[1])); if (!roh) begrenze(T, sr); return { L: T[0], R: T[1], sr, P, lufs: laut, ausgleich: ziel - laut, vorSpitze: vor };
}
/** Lange Töne schwellen an und geben wieder nach. u: Anteil der Dauer */
export const schwelle = (u) => (u < 0.4 ? 0.78 + 0.55 * u : u < 1 ? 1 - 0.4 * (u - 0.4) : 0.76);
/** Ein Ton in den Mischer: umgespielt, ein- und ausgeblendet, auf seine Seite gestellt */
export function spieleTon(B, sr, G, fest, m, a, d, v, pan, ende = 1e9) {
  const rate = (fest ? 1 : (440 * 2 ** ((m - 69) / 12)) / G.f) * (G.sr / sr), i0 = Math.round(a * sr), n = B[0].length, [x, y] = G.D.length > 1 ? G.D : [G.D[0], G.D[0]], len = x.length, la = G.b ? Math.round(G.a * G.sr) : 0, lb = G.b ? Math.round(G.b * G.sr) : 0, ll = lb - la, e = G.b || G.los < 3 ? d : 1e9, z = Math.max(0.004, G.los / 3.2), an = Math.round(0.002 * sr), schw = G.b && d > 0.7 ? d * sr : 0, th = ((klemm(pan, -1, 1) + 1) * Math.PI) / 4, st = G.D.length > 1, gl = v * (st ? Math.min(1, 1 - pan) : Math.cos(th) * 1.18), gr = v * (st ? Math.min(1, 1 + pan) : Math.sin(th) * 1.18), nx = Math.round((ende - a) * sr); let ne = Math.round(e * sr), p = 0, h = 1, zf = Math.exp(-1 / (z * sr)); const [bl, br] = B;
  for (let i = 0; ; i++) { const o = i0 + i; if (o >= n) break; if (i === nx) { ne = 0; zf = Math.exp(-1 / (0.012 * sr)); } if (i > ne) { h *= zf; if (h < 0.0006) break; } let q = p | 0; if (ll) { if (q >= lb) { p -= ll; q = p | 0; } } else if (q >= len - 1) break; const f = p - q, q1 = ll && q + 1 >= lb ? la : q + 1, w = (i < an ? (h * i) / an : h) * (schw ? schwelle(i / schw) : 1); bl[o] += (x[q] + (x[q1] - x[q]) * f) * w * gl; br[o] += (y[q] + (y[q1] - y[q]) * f) * w * gr; p += rate; }
}
/** Begrenzer mit Vorausschau: keine Spitze über −1 dBFS, ohne zu pumpen */
export function begrenze(Z, sr, decke = 0.891) { const n = Z[0].length, v = Math.round(0.004 * sr), G = new Float32Array(n + v + 1).fill(1); let da = false; for (let i = 0; i < n; i++) { let m = 0; for (const d of Z) { const a = Math.abs(d[i]); if (a > m) m = a; } if (m > decke) { G[i] = decke / m; da = true; } } if (!da) return Z; const M = new Float32Array(n); { const q = []; for (let i = n + v - 1; i >= 0; i--) { while (q.length && G[q[q.length - 1]] >= G[i]) q.pop(); q.push(i); while (q[0] > i + v) q.shift(); if (i < n) M[i] = G[q[0]]; } } let g = 1; const an = Math.exp(-1 / (0.0012 * sr)), los = Math.exp(-1 / (0.16 * sr)); for (let i = 0; i < n; i++) { const z = M[i]; g = z < g ? z + (g - z) * an : z + (g - z) * los; for (const d of Z) d[i] = klemm(d[i] * g, -decke, decke); } return Z; }
/** Als WAV-Datei (16 Bit, zwei Kanäle) */
export function wav(L, R, sr) { const n = L.length, b = new ArrayBuffer(44 + n * 4), v = new DataView(b), s = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); }; s(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 4, true); for (let i = 0; i < n; i++) { v.setInt16(44 + i * 4, klemm(Math.round(L[i] * 32767), -32768, 32767), true); v.setInt16(46 + i * 4, klemm(Math.round(R[i] * 32767), -32768, 32767), true); } return new Uint8Array(b); }
