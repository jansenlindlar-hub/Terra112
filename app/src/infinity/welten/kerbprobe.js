// Probe „Die Kerbe“: Jemand bleibt an einer Fläche hängen, die nur uneben aussieht. Woran erkennt man eine Kante, die wirklich da ist?
//
//   Regel      höchstens zwei Messungen mit Grenzen: [Form, i, Grenze i, j, Grenze j]
//                0  halt, wenn i zu groß      1  i klein: geh; sonst halt, wenn j zu groß      2  halt, wenn i oder j zu groß
//   Mutter     lernt nur aus wirklichen Schritten: Jeder Irrtum ist ein Sturz oder ein Umkehren
//   Tochter    lässt Kopien einfach losgehen und sieht, was geschieht
//   Enkelin    nimmt der Welt einmal die Farbe und einmal die Höhe und sieht, welche Messung sich dann rührt. Sie schickt entweder die fertige Regel oder nur die Frage: „Achte auf diese Nummern“
// Alles kostet: Messen nach KOSTEN, jede Kopie GANG, jede Nachricht 2.

import { ARTEN, KOSTEN, MESSUNGEN, flaeche, messe, ohneFarbe, ohneHoehe, wirklich } from './flaechen.js';

export const GANG = 10, STURZ = 20, HAENGT = 8, UMWEG = 1, MESSPREIS = 0.2;
/** Die Ausgangsregel, von Hand gesetzt: „Dunkle Kante? Stehen bleiben.“ */
export const ALT = Object.freeze([0, 0, 0.15, 0, 0]);
/** Entscheidet an einer Fläche. mess(i) liefert und bezahlt eine Messung. @returns {boolean} gehen? */
export function geht(R, mess) { const [f, i, a, j, b] = R; if (f === 0) return mess(i) <= a; if (f === 1) return mess(i) <= a || mess(j) <= b; return mess(i) <= a && mess(j) <= b; }
export const verlust = (los, traegt) => (los ? (traegt ? 0 : STURZ) : traegt ? HAENGT : UMWEG);

/** Ein Ort: Mischung der Flächen, Licht, Augenhöhe, Rauschen, Maßstab. Zwei Orte haben verschiedene */
export function ort(r, o = {}) { const g = ARTEN.map((a) => (a === 'kerbe' ? 0 : 0.2 + r())), w = r() * 6.28, h = 0.55 + 0.35 * r(); return { arten: g, licht: [Math.sin(w) * Math.sqrt(1 - h * h), h, Math.cos(w) * Math.sqrt(1 - h * h)], auge: 0.75 + 0.35 * r(), sigma: 0.012 + 0.03 * r(), H: 0.35 + 0.5 * r(), fern: 0.35 + 0.4 * r(), ...o }; }
export function ziehe(O, r) { let s = r() * O.arten.reduce((a, b) => a + b, 0), i = 0; while (i < ARTEN.length - 1 && (s -= O.arten[i]) > 0) i++; return flaeche(ARTEN[i], r, O.H); }

/** Ein Beispiel: alle Messungen aus M und was wirklich geschah */
export function beispiel(O, r, M, zahl, eigen = null) { let F = ziehe(O, r); if (eigen) F = eigen(F); const x = new Array(MESSUNGEN).fill(NaN); for (const m of M) { x[m] = messe(F, m, r, O); zahl(KOSTEN[m]); } zahl(GANG); return { x, traegt: wirklich(F).geht }; }
/** Verlust einer Regel an Beispielen, Messkosten eingerechnet */
export function wert(R, B) { let s = 0; for (const b of B) { let k = 0; const los = geht(R, (i) => { k += KOSTEN[i]; return b.x[i]; }); s += verlust(los, b.traegt) + MESSPREIS * k; } return s / B.length; }
/** Die beste Regel über den Messungen M. Gesucht auf der einen Hälfte, entschieden auf der anderen: So gewinnt nicht, wer nur gut auswendig passt */
export function suche(B, M) {
  const h = B.length >> 1, L = B.slice(0, h), P = B.slice(h), g = {}; for (const m of M) { const S = L.map((b) => b.x[m]).sort((a, b) => a - b); g[m] = [...new Set([0.1, 0.25, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.97].map((q) => { const i = Math.min(S.length - 2, Math.floor(q * S.length)); return (S[Math.max(0, i)] + S[Math.max(0, i) + 1]) / 2; }))].filter(Number.isFinite); }
  const C = []; const nimm = (R) => { const w = wert(R, L); C.push([w, R]); }; for (const i of M) { const S = L.map((b) => b.x[i]).sort((a, b) => a - b), n = Math.min(48, S.length - 1); for (let k = 0; k < n; k++) { const q = Math.floor((k * (S.length - 1)) / n), a = (S[q] + S[q + 1]) / 2; if (Number.isFinite(a)) nimm([0, i, a, 0, 0]); } }
  for (const i of M) for (const a of g[i]) { for (const j of M) if (j !== i) for (const b of g[j]) { nimm([1, i, a, j, b]); if (j > i) nimm([2, i, a, j, b]); } } C.sort((x, y) => x[0] - y[0]); let best = null, bw = 1e9; for (const [w, R] of C.slice(0, 60)) { const v = 0.5 * w + 0.5 * wert(R, P) + (R[0] ? 0.08 : 0); if (v < bw) { bw = v; best = R; } }
  return { R: best, w: bw, geprueft: C.length };
}
/** Welche Messung rührt sich, wenn man nur die Farbe oder nur die Höhe wegnimmt? @returns {number[]} je Messung: Anteil der Regung, der an der Höhe hängt (0 … 1) */
export function regung(O, r, n, zahl) { const f = new Array(MESSUNGEN).fill(0), h = new Array(MESSUNGEN).fill(0); for (let k = 0; k < n; k++) { const F = ziehe(O, r), A = ohneFarbe(F), B = ohneHoehe(F); for (let m = 0; m < MESSUNGEN; m++) { const x = messe(F, m, r, O), a = messe(A, m, r, O), b = messe(B, m, r, O); f[m] += Math.abs(x - a); h[m] += Math.abs(x - b); zahl(3 * KOSTEN[m]); } zahl(3 * GANG); } return f.map((v, i) => h[i] / (h[i] + v + 1e-6)); }

/** Ein Ablauf. wie: 'mutter' | 'tochter' | 'regel' | 'frage'; vorrat: für alle gleich. @returns {{ R, kosten, stuerze, haengt, beispiele, frage }} */
export function lerne(O, r, wie, vorrat, OE = O) {
  let k = 0; const zahl = (n) => { k += n; }, alle = Array.from({ length: MESSUNGEN }, (_, i) => i), aus = { R: ALT, stuerze: 0, haengt: 0, frage: null }; let M = alle, B = [];
  if (wie === 'mutter') { let R = ALT; while (k < vorrat) { const b = beispiel(O, r, alle, zahl), los = r() < 0.25 ? true : geht(R, (i) => b.x[i]); if (los) { B.push(b); if (!b.traegt) aus.stuerze++; } else if (b.traegt) aus.haengt++; if (B.length >= 16 && B.length % 8 === 0) R = suche(B, alle).R || R; } aus.R = B.length >= 16 ? suche(B, alle).R : ALT; }
  else { if (wie === 'frage' || wie === 'regel') { const n = Math.max(3, Math.floor((vorrat * 0.3) / (3 * (KOSTEN.reduce((a, b) => a + b, 0) + GANG)))), g = regung(OE, r, n, zahl); aus.regung = g; M = alle.map((i) => [g[i], i]).sort((a, b) => b[0] - a[0]).slice(0, 3).map((q) => q[1]).sort((a, b) => a - b); aus.frage = M; zahl(2); }
    const Q = wie === 'regel' ? OE : O; while (k < vorrat) B.push(beispiel(Q, r, M, zahl)); aus.R = suche(B, M).R || ALT; if (wie === 'regel') zahl(2); }
  aus.kosten = k; aus.beispiele = B.length; return aus;
}
/** Der Prüfer: frische Flächen eines Orts, volle Wahrheit */
export function pruefe(R, O, r, n) { let v = 0, sturz = 0, haengt = 0, kosten = 0, hindernisse = 0, eben = 0; for (let i = 0; i < n; i++) { const F = ziehe(O, r), w = wirklich(F).geht; let k = 0; const los = geht(R, (m) => { k += KOSTEN[m]; return messe(F, m, r, O); }); v += verlust(los, w) + MESSPREIS * k; kosten += k; if (w) { eben++; if (!los) haengt++; } else { hindernisse++; if (los) sturz++; } } return { verlust: v / n, sturz, haengt, kosten: kosten / n, hindernisse, eben, n }; }

/** Regel aus fremder Hand prüfen */
export function pruefeRegel(R) { const z = (x, a, b, d) => (Number.isFinite(Number(x)) ? Math.min(b, Math.max(a, Number(x))) : d); return Array.isArray(R) && R.length === 5 ? [Math.round(z(R[0], 0, 2, 0)), Math.round(z(R[1], 0, MESSUNGEN - 1, 0)), z(R[2], 0, 9, 0.15), Math.round(z(R[3], 0, MESSUNGEN - 1, 0)), z(R[4], 0, 9, 0)] : [...ALT]; }
export const regelname = (R) => `${R[0]}.${R[1]}.${R[2].toFixed(3)}${R[0] ? `.${R[3]}.${R[4].toFixed(3)}` : ''}`;
const WAS = { de: ['der größte Helligkeitssprung', 'der Anteil dunkler Stellen', 'die Feinheit des Musters', 'wie sehr sich das Bild ändert, wenn das Licht von der anderen Seite kommt', 'wie sehr sich das Bild ändert, wenn man den Kopf hebt', 'wie sehr es sich ändert, wenn man kurz wartet', 'was der Fuß an der dunkelsten Stelle ertastet', 'der Abstand', 'wie weit sich etwas verschiebt, wenn man den Kopf hebt'], en: ['the largest jump in brightness', 'the share of dark spots', 'the fineness of the pattern', 'how much the picture changes when the light comes from the other side', 'how much the picture changes when you raise your head', 'how much it changes when you wait a moment', 'what the foot feels at the darkest spot', 'the distance', 'how far things shift when you raise your head'] };
export const messwort = (i, l = 'de') => WAS[l][i];
export function regelInWorten(R, l = 'de') { const g = (x) => x.toFixed(2).replace('.', l === 'de' ? ',' : '.'), a = `Nr. ${R[1]} (${WAS[l][R[1]]})`, b = `Nr. ${R[3]} (${WAS[l][R[3]]})`; if (l === 'de') return R[0] === 0 ? `bleibt stehen, wenn ${a} über ${g(R[2])} liegt` : R[0] === 1 ? `geht, wenn ${a} unter ${g(R[2])} liegt; sonst nur, wenn auch ${b} unter ${g(R[4])} bleibt` : `bleibt stehen, wenn ${a} über ${g(R[2])} oder ${b} über ${g(R[4])} liegt`; return R[0] === 0 ? `stops when ${a} is above ${g(R[2])}` : R[0] === 1 ? `goes when ${a} is below ${g(R[2])}; otherwise only if ${b} stays below ${g(R[4])}` : `stops when ${a} is above ${g(R[2])} or ${b} above ${g(R[4])}`; }
/** Der Ort in der Kerbe, wie ihn die Tochterwelt nachbaut: Licht vom Fenster, halber Millimeter Körperhöhe */
export const KERBORT = Object.freeze({ arten: [0, 0, 0, 0, 0, 0, 1], licht: [0.42, 0.74, -0.52], auge: 0.93, sigma: 0.015, H: 0.5, fern: 0.5 });
