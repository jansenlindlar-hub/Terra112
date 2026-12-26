// Kommt man dort hin? Sucht auf dem wirklichen Gelände den Weg, den jemand gehen würde: lieber flach als steil, um das Wasser herum, wenn es geht.
//
// Damit prüft GENESIS jede Aufgabe, bevor sie jemand zu sehen bekommt, und so findet ein neuer Weg zwischen zwei Orten seinen Lauf. Reine Rechnung.

import { Halde } from '../region/aufnahme.js';

const NACHBARN = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
/**
 * @param {object} G { h(x, z): Boden, tief(x, z): Wassertiefe [m], frei?(x, z): steht nichts im Weg? }
 * @param {object} o { g: Masche [m], nahe: so nah genügt [m], steil: größte Steigung, tief: tiefer als das wird nicht gewatet, schwimmt: darf schwimmen, hoechst: Stellen }
 * @returns {{ weg: number[][], lang: number, nass: number } | null} Punkte [x, z] von a nach b
 */
export function gehweg(G, a, b, { g = 5, nahe = 7, steil = 0.85, tief = 0.7, schwimmt = false, hoechst = 3200 } = {}) {
  const K = (i, j) => (i + 512) * 1024 + j + 512, H = new Halde(), kost = new Map([[K(0, 0), 0]]), von = new Map(), Y = new Map(), T = new Map(), hoch = (i, j) => { const k = K(i, j); let y = Y.get(k); if (y === undefined) Y.set(k, (y = G.h(a.x + i * g, a.z + j * g))); return y; }, nass = (i, j) => { const k = K(i, j); let y = T.get(k); if (y === undefined) T.set(k, (y = G.tief(a.x + i * g, a.z + j * g))); return y; }, rest = (i, j) => Math.hypot(a.x + i * g - b.x, a.z + j * g - b.z);
  H.rein(rest(0, 0), K(0, 0)); const zu = new Set(); let ziel = null, n = 0; while (H.size && n < hoechst) {
    const k = H.raus(); if (zu.has(k)) continue; zu.add(k); n++; const i = Math.floor(k / 1024) - 512, j = (k % 1024) - 512; if (rest(i, j) < Math.max(nahe, g * 0.75)) { ziel = k; break; } const c0 = kost.get(k), y0 = hoch(i, j); for (const [p, q] of NACHBARN) {
      const I = i + p, J = j + q; if (Math.abs(I) > 510 || Math.abs(J) > 510) continue; const o = K(I, J); if (zu.has(o)) continue; const w = nass(I, J); if (w > tief && !schwimmt) continue; const l = Math.hypot(p, q) * g, s = Math.abs(hoch(I, J) - y0) / l; if (s > steil && w < 0.3) continue; if (G.frei && rest(I, J) > nahe && i + j && !G.frei(a.x + I * g, a.z + J * g)) continue;
      const c = c0 + l * (1 + 2.6 * s * s + (w > tief ? 2.2 : w > 0.15 ? 1.2 : 0)); if (c < (kost.get(o) ?? 1e18)) { kost.set(o, c); von.set(o, k); H.rein(c + rest(I, J), o); }
    }
  }
  if (ziel === null) return null; const P = []; let tn = 0; for (let k = ziel; k !== undefined; k = von.get(k)) { const i = Math.floor(k / 1024) - 512, j = (k % 1024) - 512; P.push([a.x + i * g, a.z + j * g]); if (nass(i, j) > 0.15) tn++; } P.reverse(); P.push([b.x, b.z]); let lang = 0; for (let i = 1; i < P.length; i++) lang += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return { weg: P, lang, nass: tn * g };
}
/** Rundet einen Weg aus Maschen zu einem, der getreten aussieht. n: Durchgänge */
export function gerundet(P, n = 3) { for (let r = 0; r < n; r++) { const Q = [P[0]]; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; if (i) Q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]); if (i < P.length - 2) Q.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } Q.push(P[P.length - 1]); P = Q; } return P.filter((p, i) => i === 0 || i === P.length - 1 || i % 2 === 0); }
