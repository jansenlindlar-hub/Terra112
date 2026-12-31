// Weiterdenken: Eine Frage führt an eine Stelle, an der GENESIS noch nie war. Was sagen ihre eigenen Sätze darüber?
//
// Jede Erklärung, die noch gilt, wird zu einem Blatt aus Lagen, Übergängen und Zeichen. Verlässliche Sätze (./satzkunde.js) füllen darin Lücken; erst danach wird geantwortet. An dem, was sie erlebt hat und wie sie versucht,
// ändert das nichts. Darum lässt sich der Unterschied an denselben Leben ablesen: gleiche Beobachtungen, gleiche Erklärungen, andere Antwort.
import { IMMER, LT, NIE, VA, VO, ZM, ZS } from '../drei/merker.js';
import { MW } from '../vier/merkwerk.js';
import { Blatt } from './saetze.js';
const LAGEN = 24;
/** Eine Erklärung als Blatt. null, wenn ihr Fortgang vom Zeichen oder vom Vorletzten abhängt oder sie zu viele Lagen hat. S trägt die häufigsten Zeichen der besuchten Felder */
export function alsBlatt(l, e) {
  const K = l._kette(e); if (K.zeichen || K.lag || K.ev?.length || e.fehler) return null; const { k, q, art, c, m1, m2 } = l, nk = K.K.length, mw = K.mw || [], bit = (i) => 1 << i;
  const start = { R: Array.from({ length: nk }, (_, i) => l.anf[K.K[i]]), W: mw.map((x) => x.s0) }, nr = new Map(), Q = [], lage = (z) => { const s = `${z.R.join()}|${z.W.join()}`; let i = nr.get(s); if (i === undefined) { if (Q.length >= LAGEN) return -2; i = Q.length; nr.set(s, i); Q.push(z); } return i; }; lage(start); const D = [], S = [];
  // Die Falle einer unvollständigen Tafel heißt: hier war sie nie
  const falle = mw.map((x) => { const f = l.formen[x.i], w = f.von?.w; return w?.falle ?? (w?.name === 'Zustandstafel' && w.falle === undefined && w.R.every((R) => R[w.n - 1] === w.n - 1) ? w.n - 1 : -1); });
  for (let i = 0; i < Q.length; i++) { const { R, W } = Q[i], tot = W.some((s, j) => s === falle[j]); D.push([]); S.push([]); for (let a = 0; a < k; a++) { if (tot) { D[i].push(-1); S[i].push(-1); continue; } let z = a; for (let j = 0; j < K.ort.length; j++) z = z * e.w[j] + R[K.ort[j]]; S[i].push(e.best[z]); const m = bit(30) | bit(a), R1 = R.slice(), W1 = W.slice(); for (let j = 0; j < nk; j++) { const d = K.K[j]; switch (art[d]) { case ZS: if (m & m2[d]) R1[j] = 0; else if (m & m1[d] && R[j] < c[d]) R1[j]++; break; case ZM: if (m & m2[d]) R1[j] = 0; else if (m & m1[d]) R1[j] = R[j] + 1 === c[d] ? 0 : R[j] + 1; break; case LT: if (m & m1[d]) R1[j] = 1; else if (m & m2[d]) R1[j] = 2; break; case MW: break; default: return null; } } let leer = false; mw.forEach((x, j) => { const y = (W1[j] = x.tab[a * q * x.n + W[j]]); R1[x.j] = x.aus ? x.aus[y] : y; if (y === falle[j]) leer = true; }); const t = leer ? -1 : lage({ R: R1, W: W1 }); if (t === -2) return null; D[i].push(t); } }
  l.uhr.n += Q.length * k * (nk + 2); const B = new Blatt(Q.length, k, D.flat(), S.flat(), LAGEN); return B;
}
/** Der Weg einer Folge durch ein Blatt. @returns Zeichen am Ende oder −1, wenn unterwegs oder am Ende etwas fehlt */
const zeichenIm = (B, k, folge) => { const n = folge.length; let s = 0, z = -1; for (let j = 0; j < n && s >= 0; j++) { const i = s * k + folge[j]; z = B.S[i]; s = B.D[i]; if (s < 0 && j < n - 1) z = -1; } return z; };
/**
 * Antwortet wie bisher, aber mit ergänzten Blättern. merk: Zwischenspeicher für diesen Augenblick (ein neues Map je Stand des Wissens).
 * Ergänzt wird erst, wenn eine Frage wirklich in eine Lücke führt: Sätze füllen nur Lücken und ändern nichts Bekanntes, also wäre die Antwort sonst dieselbe. Und nur, solange das Rechenkonto des Lebens reicht.
 */
export function antworteWeiter(l, folge, kunde, merk, o = {}) {
  const { hoechst = 12 } = o, q = l.q, S = new Float64Array(q + 1), E = l.E, n = folge.length; let alle = 0; if (!merk.B) merk.B = new Map();
  for (let i = 0; i < Math.min(hoechst, E.length); i++) { const w = l.gewicht(i); if (w < 1e-6) break; alle += w; let B = merk.B.get(i); if (B === undefined) merk.B.set(i, (B = alsBlatt(l, E[i]))); if (!B) { const aus = (merk.aus ||= new Int16Array(64)), fe = (merk.fe ||= new Int32Array(64)), e = E[i]; l.spiele(e, folge, n, true, aus, fe); const z = aus[n - 1]; if (z < 0) S[q] += w; else if (!e.fehler) S[z] += w; else { const y = fe[n - 1] * q; let s = 0; for (let x = 0; x < q; x++) s += e.zahl[y + x]; for (let x = 0; x < q; x++) S[x] += (w * e.zahl[y + x]) / s; } continue; }
    let z = zeichenIm(B, l.k, folge); l.uhr.n += n; if (z < 0) { if (B.voll === undefined) { const K = l.kasse, x = kunde.ergaenze(B, { ...o, darf: K ? K.budget - K.verbraucht() : Infinity }); l.uhr.n += B.arbeit; B.voll = x.benutzt.length ? x.B : null; } if (B.voll) { z = zeichenIm(B.voll, l.k, folge); l.uhr.n += n; } } S[z < 0 ? q : z] += w; }
  let b = -1, m = 0; for (let z = 0; z < q; z++) if (S[z] > m) { m = S[z]; b = z; } let r = b < 0 || m / (alle || 1) < l.L.sicher ? { o: -1, p: m / (alle || 1), b } : { o: b, p: m / alle, b }; if (l.L.sperre) { const v = l.erlebtes(folge); if (v !== -1 && v !== r.o) r = v < 0 ? { o: -1, p: r.p, b: r.b } : { o: v, p: 1, b: v }; } return r;
}
void IMMER; void NIE; void VA; void VO;
