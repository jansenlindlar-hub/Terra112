// Unbekannte Geräte für GENESIS: ein paar Tasten, ein paar Zeichen, innen ein verborgener Ablauf. Der Baukasten würfelt beliebig viele neue. Die Lernerin sieht nur, was sie drückt und was darauf erscheint.
// Mechanik wie im Prüfstand (Zählwerke mit Gewichten, gleitende Fenster, Betriebsarten, Leitungen mit Verzögerung, Vorräte, große Karten, Läufe, Zeitgeber), hier ohne Zugriff auf irgendeine Prüfung.
import { zufall } from '../sprache.js';
export const KLASSEN = { zaehlwerk: 'Zählwerk', fenster: 'Gleitendes Fenster', betriebsart: 'Betriebsarten', leitung: 'Leitung mit Verzögerung', vorrat: 'Vorrat', grosskarte: 'Große Karte', laeufe: 'Läufe', zeitgeber: 'Zeitgeber' };
const N = Object.keys(KLASSEN), g = (x, a, b) => (x < a ? a : x > b ? b : x), null_ = (z) => z.fill(0);
/** Bauplan: nur Zahlen, aus denen das Gerät folgt. r(n) würfelt 0 … n−1 */
export function bauplan(r) {
  const klasse = N[r(N.length)];
  switch (klasse) {
    case 'zaehlwerk': { const zwei = r(2), k = 3 + r(2), G = [0, 1].map(() => Array.from({ length: k - 1 }, () => [1, 1, 2, -1, -1, 3, 0, -2][r(8)])); if (G[0].every((x) => x <= 0)) G[0][0] = 1; return { klasse, zwei, k, G, unten: r(3) ? -99 : 0, oben: r(3) ? 99 : 6 + r(6), nullung: r(2), lies: r(3), m: 3 + r(4), c: 2 + r(4) }; }
    case 'fenster': return { klasse, k: 3 + r(2), w: 3 + r(4), art: r(4), x: r(2), c: 2 + r(2) };
    case 'betriebsart': return { klasse, k: 4, arten: 2 + r(2), S: [0, 1, 2].map(() => [0, 1].map(() => [1, -1, 2, 0, -2, 3][r(6)])), wechsel: r(2), lies: r(3), m: 4 + r(4), c: 3 + r(4) };
    case 'leitung': return { klasse, k: 3 + r(2), d: 2 + r(4), art: r(3), m: 2 + r(3) };
    case 'vorrat': return { klasse, k: 4, art: r(3), platz: 4 + r(5), lies: r(3), zusatz: r(3) };
    case 'grosskarte': return { klasse, k: 5, b: 5 + r(5), h: 3 + r(4), ring: r(3), weit: 1 + r(2), lies: r(3), zx: r(5), zy: r(3) };
    case 'laeufe': return { klasse, k: 3, art: r(4), m: 3 + r(3), c: 3 + r(4) };
    default: return { klasse, k: 4, d: 3 + r(4), nach: r(2), lade: r(2), n: 2 + r(2), lies: r(2) };
  }
}
export function geraet(P) {
  switch (P.klasse) {
    case 'zaehlwerk': { const y = P.k - 1; return { k: P.k, q: 4, n: 2, neu: null_, tue: (z, a) => { if (a === y) { const v = P.zwei ? z[0] - z[1] : z[0], x = z[0]; if (P.nullung) null_(z); return P.lies === 0 ? (v > 0 ? (v >= P.c ? 2 : 1) : v < 0 ? 3 : 0) : P.lies === 1 ? (((v % P.m) + P.m) % P.m === 0 ? 1 : 0) : x >= P.c ? 1 : 0; } z[0] = g(z[0] + P.G[0][a], P.unten, P.oben); if (P.zwei) z[1] = g(z[1] + P.G[1][a], P.unten, P.oben); return 0; } }; }
    case 'fenster': return { k: P.k, q: 4, n: 9, neu: (z) => z.fill(-1), tue: (z, a) => { if (a === P.k - 1) { let c = 0, e = 0; for (let i = 0; i < P.w; i++) { if (z[i] === P.x) c++; if (i && z[i] >= 0 && z[i] === z[i - 1]) e++; } return P.art === 0 ? (c >= P.c ? 1 : 0) : P.art === 1 ? Math.min(3, c) : P.art === 2 ? (z[0] >= 0 && z[0] === z[P.w - 1] ? 1 : 0) : Math.min(3, e); } for (let i = 8; i > 0; i--) z[i] = z[i - 1]; z[0] = a; return 0; } };
    case 'betriebsart': return { k: 4, q: 3, n: 2, neu: null_, tue: (z, a) => { if (a === 2) { if (P.wechsel && z[0] % 2 !== 0) return 0; z[1] = (z[1] + 1) % P.arten; return 0; } if (a < 2) { z[0] += P.S[z[1]][a]; return 0; } return P.lies === 0 ? (z[0] > 0 ? 1 : z[0] < 0 ? 2 : 0) : P.lies === 1 ? (((z[0] % P.m) + P.m) % P.m === 0 ? 1 : 0) : z[0] >= P.c ? 1 + (z[1] & 1) : 0; } };
    case 'leitung': return { k: P.k, q: 5, n: 7, neu: (z) => z.fill(-1), tue: (z, a) => { for (let i = 6; i > 0; i--) z[i] = z[i - 1]; z[0] = a; const v = z[P.d]; return P.art === 0 ? (v === a ? 1 : 0) : P.art === 1 ? v + 1 : v < 0 ? 0 : 1 + ((v + a) % P.m); } };
    case 'vorrat': return { k: 4, q: 4, n: 12, neu: null_, tue: (z, a) => { const n = z[0]; if (a < 2) { if (n < P.platz) z[++z[0]] = a + 1; else if (P.zusatz === 1) { for (let i = 1; i < n; i++) z[i] = z[i + 1]; z[n] = a + 1; } return 0; } if (a === 2) { if (!n) return 0; const o = P.art === 0 ? z[1] : P.art === 1 ? z[n] : z[(n + 1) >> 1]; let i = P.art === 0 ? 1 : P.art === 1 ? n : (n + 1) >> 1; for (; i < n; i++) z[i] = z[i + 1]; z[0]--; return P.zusatz === 2 ? 0 : o; } return P.lies === 0 ? Math.min(3, n) : P.lies === 1 ? (n ? z[1] : 0) : n && z[1] === z[n] ? 1 : 0; } };
    case 'grosskarte': return { k: 5, q: 3, n: 2, neu: null_, tue: (z, a) => { if (a === 4) return P.lies === 0 ? (z[0] === P.zx % P.b && z[1] === P.zy % P.h ? 1 : 0) : P.lies === 1 ? (z[0] === 0 || z[1] === 0 ? 1 : 0) : (z[0] * 2 < P.b ? 0 : 1) + (z[1] * 2 < P.h ? 0 : 1); const d = a & 1 ? -1 : 1; if (a < 2) z[0] = P.ring !== 1 ? (z[0] + d * P.weit + P.b * 3) % P.b : g(z[0] + d * P.weit, 0, P.b - 1); else z[1] = P.ring === 2 ? (z[1] + d + P.h) % P.h : g(z[1] + d, 0, P.h - 1); return 0; } };
    case 'laeufe': return { k: 3, q: 4, n: 5, neu: (z) => { null_(z); z[0] = -1; }, tue: (z, a) => { if (a === 2) return P.art === 0 ? Math.min(3, Math.floor(z[2] / 2)) : P.art === 1 ? (z[3] % P.m === 0 ? 1 : 0) : P.art === 2 ? (z[1] >= P.c ? 1 : 0) : z[4] & 1 ? 2 : 0; if (a === z[0]) z[1]++; else { if (z[0] >= 0) { z[3]++; if (z[1] >= 2) z[4]++; } z[0] = a; z[1] = 1; } if (z[1] > z[2]) z[2] = z[1]; return 0; } };
    default: return { k: 4, q: 3, n: 3, neu: null_, tue: (z, a) => { let o = 0; if (z[0] > 0 && a !== 0) { if (--z[0] === 0) { z[1]++; o = P.lies ? 1 : 0; } } if (a === 0) { if (P.nach || !z[0]) z[0] = P.d; return 0; } if (a === 1) { if (P.lade && z[0]) z[0] += 1; return o; } if (a === 2) return o; return z[1] % P.n === 0 ? (z[0] ? 2 : 0) : 1; } };
  }
}
const LAUF = [1, 1, 1, 1, 2, 2, 3, 4, 6, 9], weit = (k, w) => { const n = 2 + Math.floor(w() * 18), L = []; while (L.length < n) { const a = Math.floor(w() * k); for (let i = LAUF[Math.floor(w() * 10)]; i > 0 && L.length < n; i--) L.push(a); } L.push(Math.floor(w() * k)); return L; };
/** Eine Welt um das Gerät: Tasten und Zeichen neu durchnummeriert, dazu bis zu zwei Tasten ohne Wirkung */
export function welt(B, w, leer = null) {
  const r = (n) => Math.floor(w() * n), k = B.k + Math.max(0, leer ?? Math.min(8 - B.k, r(3))), q = B.q, um = [...Array(k).keys()], zu = [...Array(q).keys()]; for (let i = k - 1; i > 0; i--) { const j = r(i + 1); [um[i], um[j]] = [um[j], um[i]]; } for (let i = q - 1; i > 0; i--) { const j = r(i + 1); [zu[i], zu[j]] = [zu[j], zu[i]]; }
  return { art: 'draussen', k, q, n: B.n, kosten: Array(k).fill(1), frisch: 2, fragen: weit, neu: B.neu, tue: (z, a) => { const b = um[a]; return zu[b < B.k ? B.tue(z, b) : 0]; }, um, zu };
}
export const wahrheit = (W, F) => { const z = new Int32Array(W.n); W.neu(z); let o = 0; for (const a of F) o = W.tue(z, a); return o; };
/** Prüffragen, möglichst gleich viele je Zeichen. Die Antworten kennt nur, wer prüft */
export function fragen(W, zahl, w, versuche = 1500) {
  const da = new Set(), nach = new Map(), L = []; for (let i = 0; i < versuche; i++) { const f = W.fragen(W.k, w), s = f.join(','); if (da.has(s)) continue; da.add(s); const o = wahrheit(W, f), a = f.at(-1); if (!nach.has(a)) nach.set(a, new Map()); const M = nach.get(a); if (!M.has(o)) M.set(o, []); M.get(o).push({ f, o }); }
  const je = new Map(); for (const M of nach.values()) if (M.size > 1) for (const X of M.values()) for (const x of X) { if (!je.has(x.o)) je.set(x.o, []); je.get(x.o).push(x); } const S = [...je.values()]; for (let i = 0; L.length < zahl && S.some((X) => X.length > i); i++) for (const X of S) if (X[i] && L.length < zahl) L.push(X[i]); return L;
}
/** Ein neues unbekanntes Gerät samt Prüffragen. Dieselbe Saat ergibt immer dasselbe Gerät */
export function neuesGeraet(saat, zahl = 24) { for (let t = 0; t < 20; t++) { const w = zufall(saat * 48271 + t * 7919 + 13); for (let i = 0; i < 5; i++) w(); const P = bauplan((n) => Math.floor(w() * n)), W = welt(geraet(P), w), Q = fragen(W, zahl, w); if (Q.length === zahl) return { saat, P, W, Q, name: KLASSEN[P.klasse] }; } return null; }
