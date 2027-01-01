// Rechnet ein Stück ganz aus, ohne Browser und ohne Lautsprecher: für das Ohr des Komponisten und für die Prüfungen. Gespielt wird auf dem
// Ersatz (instrumente.js: probe); er hat dieselbe Farbe und dieselbe Lautheit wie die Aufnahmen. Gemischt wird wie auf der Bühne (spiele.js):
// dieselben Regler, derselbe Dämpfer, dieselben Bindungen, derselbe Raum. Was hier zu laut, zu dumpf oder zu rau ist, ist es auch dort.

import { TAU, biquad, db, falte, klemm, lufs, mal, raumantwort, same, siebe, spitze, staerke } from './dsp.js';
import { daempft, haelt, loeschen, namen, offen, probe, schluessel, tiefe } from './instrumente.js';
import { RAEUME } from './stile.js';
import { noten } from './satz.js';

export { staerke };
export const ZIEL = -20;                                                                     // so laut ist jedes Stück am Ende (LUFS)
/** Ein Vorrat schon gerechneter Töne, damit derselbe Klang nicht zweimal entsteht */
export class Vorrat { constructor(max = 300) { this.M = new Map(); this.max = max; } hol(i, m) { const k = schluessel(i, m); let G = this.M.get(k); if (!G) { G = probe(i, m); this.M.set(k, G); if (this.M.size > this.max) this.M.delete(this.M.keys().next().value); } return G; } }
const RAUM = new Map();
export function raum(name, sr) { const k = `${name}|${sr}`; let R = RAUM.get(k); if (!R) { R = raumantwort(sr, RAEUME[name] || RAEUME.saal, same(name) % 1000); RAUM.set(k, R); } return R; }

/**
 * @param {object} g Erbgut @param {number} sr Abtastrate @param {object} o { vorrat, bis: höchstens so viele Sekunden, trocken: ohne Hall, nur: Nummern der Spuren, P: fertige Partitur, roh: nicht angleichen }
 * @returns {{ L: Float32Array, R: Float32Array, sr: number, P: object, lufs: number, ausgleich: number, vorSpitze: number }}
 */
export function rechne(g, sr = 32000, { vorrat = new Vorrat(), bis = 600, trocken = false, nur = null, P = null, roh = false, ziel = ZIEL } = {}) {
  P ||= noten(g); const sek = Math.min(bis, P.dauer + 6), n = Math.ceil(sek * sr), T = [new Float32Array(n), new Float32Array(n)], H = [new Float32Array(n), new Float32Array(n)], nass = g.ra?.[1] ?? 0.25;
  // Spur für Spur durch denselben Puffer: Alle zugleich zu halten kostete bei zwei Minuten Musik über 150 MB, auf einem Telefon zu viel. Das Ergebnis ist bis auf das letzte Bit dasselbe
  const E = P.spuren.map(() => []); P.N.forEach(([a, , , , s], k) => { if (!((nur && !nur.includes(s)) || a > sek - 0.1)) E[s].push(k); }); let B = null;
  E.forEach((L, s) => { if (!L.length) return; if (B) { B[0].fill(0); B[1].fill(0); } else B = [new Float32Array(n), new Float32Array(n)]; const sp = P.spuren[s]; for (const k of L) { const [a, d, m, v, , mk, gl] = P.N[k]; spieleTon(B, sr, vorrat.hol(sp.i, m), sp.i, m, a, d, staerke(v, sp.l), { pan: sp.b, ende: P.enden?.[k], mk, gl, an: sp.an }); }
    const K = sp.kurve || [[0, 1]], w = sp.n * nass * tiefe(sp.i); let j = 0, f = K[0][1], q = 1; const z = [0, 0, 0, 0]; for (let i = 0; i < n; i++) { if ((i & 31) === 0) { const t = i / sr; while (j < K.length - 1 && t >= K[j + 1][0]) j++; const [a, x] = K[j], y = K[j + 1]; f = y && t > a ? x + (y[1] - x) * klemm((t - a) / (y[0] - a), 0, 1) : x; q = 1 - Math.exp((-TAU * 1.55 * offen(sp.h ?? 0.6, f)) / sr); } z[0] += q * (B[0][i] * f - z[0]); z[1] += q * (z[0] - z[1]); z[2] += q * (B[1][i] * f - z[2]); z[3] += q * (z[2] - z[3]); T[0][i] += z[1]; T[1][i] += z[3]; H[0][i] += z[1] * w; H[1][i] += z[3] * w; } }); B = null;
  if (!trocken) { const [hl, hr] = raum(g.ra?.[0], sr); falte(H[0], H[1], hl, hr, T[0], T[1], 1); } for (const d of T) { siebe(d, biquad('hoch', 26, 0.7, sr)); if (g.eq) { siebe(d, biquad('tiefregal', 210, 0.7, sr, g.eq[0])); siebe(d, biquad('hochregal', 2400, 0.7, sr, g.eq[1])); } } const laut = lufs(T, sr), k = roh ? 1 : db(klemm(ziel - laut, -30, 30)); for (const d of T) mal(d, k); const vor = Math.max(spitze(T[0]), spitze(T[1])); if (!roh) begrenze(T, sr); return { L: T[0], R: T[1], sr, P, lufs: laut, ausgleich: ziel - laut, vorSpitze: vor };
}
/** Ein Ton in den Mischer: umgespielt, ein- und ausgeblendet, gebunden, auf seine Seite gestellt */
export function spieleTon(B, sr, G, i, m, a, d, v, { pan = 0, ende = 1e9, mk = 0, gl = 0, an = 0 } = {}) {
  const halt = haelt(i) && G.b > 0, bind = halt && mk & 1, rate = (namen(i) ? 1 : (440 * 2 ** ((m - 69) / 12)) / G.f) * (G.sr / sr), i0 = Math.round((a - (bind ? 0.04 : 0)) * sr), n = B[0].length, [x, y] = G.D.length > 1 ? G.D : [G.D[0], G.D[0]], len = x.length, la = halt ? Math.round(G.a * G.sr) : 0, lb = halt ? Math.round(G.b * G.sr) : 0, ll = lb - la, e = halt || daempft(i) ? d : 1e9, zl = mk & 2 ? 0.042 : loeschen(i), ein = Math.max(1, Math.round((bind ? 0.1 : halt ? Math.min(an || 0.012, d * 0.5) : 0.003) * sr)), th = ((klemm(pan, -1, 1) + 1) * Math.PI) / 4, st = G.D.length > 1, g1 = v * (st ? Math.min(1, 1 - pan) : Math.cos(th) * 1.18), g2 = v * (st ? Math.min(1, 1 + pan) : Math.sin(th) * 1.18), nx = Math.round((ende - a) * sr), rutsch = bind && gl ? klemm(gl, -5, 5) * 0.02 : 0, nr = 0.11 * sr;
  let ne = Math.round(e * sr), p = bind ? Math.min(0.28, G.a * 0.4) * G.sr : 0, h = 1, zf = Math.exp(-1 / (zl * sr)); const [bl, br] = B, dn = d * sr; for (let k = 0; ; k++) { const o = i0 + k; if (o >= n) break; if (o < 0) { p += rate; continue; } if (k === nx) { ne = Math.min(ne, k); zf = Math.exp(-1 / (0.03 * sr)); } if (k > ne) { h *= zf; if (h < 0.0006) break; } let q = p | 0; if (ll) { if (q >= lb) { p -= ll; q = p | 0; } } else if (q >= len - 1) break; const f = p - q, q1 = ll && q + 1 >= lb ? la : q + 1, u = k / dn, w = (k < ein ? (h * k) / ein : h) * (halt && d > 0.7 ? (u < 0.45 ? 0.8 + 0.44 * u : u < 1 ? 1 - 0.4 * (u - 0.45) : 0.78) : 1); bl[o] += (x[q] + (x[q1] - x[q]) * f) * w * g1; br[o] += (y[q] + (y[q1] - y[q]) * f) * w * g2; p += rutsch && k < nr ? rate * 2 ** (-rutsch * (1 - k / nr)) : rate; }
}
/** Begrenzer mit Vorausschau: keine Spitze über −1 dBFS, ohne zu pumpen */
export function begrenze(Z, sr, decke = 0.891) { const n = Z[0].length, v = Math.round(0.004 * sr), G = new Float32Array(n + v + 1).fill(1); let da = false; for (let i = 0; i < n; i++) { let m = 0; for (const d of Z) { const a = Math.abs(d[i]); if (a > m) m = a; } if (m > decke) { G[i] = decke / m; da = true; } } if (!da) return Z; const M = new Float32Array(n); { const q = []; for (let i = n + v - 1; i >= 0; i--) { while (q.length && G[q[q.length - 1]] >= G[i]) q.pop(); q.push(i); while (q[0] > i + v) q.shift(); if (i < n) M[i] = G[q[0]]; } } let g = 1; const an = Math.exp(-1 / (0.0012 * sr)), los = Math.exp(-1 / (0.16 * sr)); for (let i = 0; i < n; i++) { const z = M[i]; g = z < g ? z + (g - z) * an : z + (g - z) * los; for (const d of Z) d[i] = klemm(d[i] * g, -decke, decke); } return Z; }
