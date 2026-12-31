// Der kürzeste Versuch, der zwei Erklärungen trennt, und der kürzeste Weg zu etwas, das die beste Erklärung noch nicht weiß. Gesucht wird im Kopf, Schritt für Schritt nach außen (Breitensuche über die inneren
// Zustände beider Erklärungen zugleich); draußen wird erst das Ergebnis ausgeführt.

import { IMMER, NIE, ZS, ZM, LT, VA, VO, VOR } from '../drei/merker.js';
import { MW } from './merkwerk.js';

const bit = (x) => 1 << x;
/** Zustand einer Erklärung als kleine Liste: ihre Unterscheidungen und, wenn nötig, die letzten Taten und Zeichen */
export function beginn(l, e, frisch) { const K = l._kette(e), nk = K.K.length, d0 = nk + (K.lag ? 2 * VOR : 0), z = new Uint8Array(d0 + (K.mw?.length || 0)); for (let i = 0; i < nk; i++) z[i] = frisch ? l.anf[K.K[i]] : l.reg[K.K[i]]; if (K.lag && !frisch) for (let i = 0; i < VOR; i++) { z[nk + i] = l.la[i]; z[nk + VOR + i] = l.lo[i]; } if (K.mw) for (let j = 0; j < K.mw.length; j++) z[d0 + j] = frisch ? K.mw[j].s0 : l.mz[K.mw[j].i]; return z; }
/** Ein Schritt: ändert z, gibt das vorhergesagte Zeichen (−1 unbekannt). o ≥ 0: dieses Zeichen kam wirklich */
export function gehe(l, e, z, a, o0 = -1) {
  const K = e.kette, nk = K.K.length, { art, c, m1, m2, k, q } = l; let f = a; for (let j = 0; j < K.ort.length; j++) f = f * e.w[j] + z[K.ort[j]]; const aus = e.best[f], o = o0 >= 0 ? o0 : aus < 0 ? 0 : aus; let m = bit(30) | bit(a) | bit(k + o); for (const v of K.ev) if ((v.t < 0 || v.t === a) && z[v.p] === v.w) m |= v.b;
  if (K.lag) { for (let i = VOR - 1; i > 0; i--) { z[nk + i] = z[nk + i - 1]; z[nk + VOR + i] = z[nk + VOR + i - 1]; } z[nk] = a + 1; z[nk + VOR] = o + 1; }
  for (let i = 0; i < nk; i++) { const d = K.K[i]; switch (art[d]) { case ZS: if (m & m2[d]) z[i] = 0; else if (m & m1[d] && z[i] < c[d]) z[i]++; break; case ZM: if (m & m2[d]) z[i] = 0; else if (m & m1[d]) z[i] = z[i] + 1 === c[d] ? 0 : z[i] + 1; break; case LT: if (m & m1[d]) z[i] = 1; else if (m & m2[d]) z[i] = 2; break; case VA: z[i] = z[nk + c[d] - 1]; break; case VO: z[i] = z[nk + VOR + c[d] - 1]; break; case MW: break; default: if (m & m1[d]) z[i] = o + 1; } }
  if (K.mw) { const d0 = nk + (K.lag ? 2 * VOR : 0); for (let j = 0; j < K.mw.length; j++) { const x = K.mw[j], y = (z[d0 + j] = x.tab[(a * q + o) * x.n + z[d0 + j]]); z[x.j] = x.aus ? x.aus[y] : y; } } return aus;
}
/** Kürzester Plan, an dessen Ende die zwei Erklärungen verschiedene Zeichen erwarten. @returns [Taten] oder null */
export function trennweg(l, e, g, { frisch = false, grenze = 220, tief = 14 } = {}) {
  l._kette(e); l._kette(g); const Q = [{ x: beginn(l, e, frisch), y: beginn(l, g, frisch), p: null, a: -1, t: 0 }], da = new Set([`${Q[0].x}|${Q[0].y}`]); let n = 0;
  for (let i = 0; i < Q.length && Q.length < grenze; i++) { const s = Q[i]; if (s.t >= tief) break; for (let a = 0; a < l.k; a++) { const x = s.x.slice(), y = s.y.slice(), ox = gehe(l, e, x, a), oy = gehe(l, g, y, a); n++; const zurueck = () => { const P = [a]; for (let u = s; u.p; u = u.p) P.push(u.a); P.reverse(); return P; }; if (ox >= 0 && oy >= 0 && ox !== oy) { l.uhr.n += n * 24; return zurueck(); } const z = `${x}|${y}`; if (!da.has(z)) { da.add(z); Q.push({ x, y, p: s, a, t: s.t + 1 }); } } } l.uhr.n += n * 24; return null;
}
/** Kürzeste Pläne zu Feldern, über die die Erklärung noch nichts weiß. wert(Feld): wie sehr es gebraucht wird; 0 zählt nicht. @returns [{ p, w }] */
export function wegeInsUnbekannte(l, e, wert, { frisch = false, grenze = 160, tief = 14, viele = 3 } = {}) {
  l._kette(e); const Q = [{ x: beginn(l, e, frisch), p: null, a: -1, t: 0 }], da = new Set([String(Q[0].x)]), L = [], gesehen = new Set(); let n = 0;
  for (let i = 0; i < Q.length && Q.length < grenze && L.length < viele; i++) { const s = Q[i]; if (s.t >= tief) break; for (let a = 0; a < l.k; a++) { const x = s.x.slice(); let f = a; const K = e.kette; for (let j = 0; j < K.ort.length; j++) f = f * e.w[j] + x[K.ort[j]]; const o = gehe(l, e, x, a); n++; if (o < 0) { const w = wert(f); if (w > 0 && !gesehen.has(f)) { gesehen.add(f); const P = [a]; for (let u = s; u.p; u = u.p) P.push(u.a); L.push({ p: P.reverse(), w }); } continue; } const z = String(x); if (!da.has(z)) { da.add(z); Q.push({ x, p: s, a, t: s.t + 1 }); } } } l.uhr.n += n * 14; return L;
}
export { IMMER, NIE };
