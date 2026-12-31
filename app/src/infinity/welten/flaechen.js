// Sieht uneben aus – ist es das auch? Flächen aus Muschel, Holz, Stein, Vorbeiziehendem und reiner Malerei, und acht Messungen daran.
//
//   Fläche     Höhen und Farben auf einem Gitter, z ist die Laufrichtung. Alle Längen in Körperhöhen dessen, der hinüber will
//   Bild       wird wirklich berechnet: Strahl vom Auge, Schnitt mit den Höhen, Licht und Schlagschatten, Rauschen. Eine gemalte Mulde sieht darum genau aus wie eine echte
//   Messungen  Nummern 0 … 7 mit festen Kosten. Was sie bedeuten, erfährt die Lernende nicht
//   Wahrheit   wirklich(): Fuß für Fuß über die genaue Form. Nur der Prüfer und der eigene Schritt kennen sie

import { boden as muschelboden, linie, mitte as muschelmitte } from '../muschel.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), glatt = (a, b, x) => { const q = klemm((x - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); };
export const NX = 13, NZ = 65, BREIT = 1.2, LANG = 3.2;          // Feld in Körperhöhen
export const SCHRITTHOCH = 0.32, FUSS = 0.2;
const X = (i) => (i / (NX - 1) - 0.5) * BREIT, Z = (j) => (j / (NZ - 1) - 0.5) * LANG;
const leer = () => ({ h: new Float32Array(NX * NZ), a: new Float32Array(NX * NZ).fill(0.62), schatten: null });
const rausch = (r) => { const p = [r() * 9, r() * 9, r() * 9, r() * 9]; return (x, z) => 0.5 * Math.sin(3.1 * x + 5.3 * z + p[0]) * Math.cos(4.7 * z - 2.2 * x + p[1]) + 0.3 * Math.sin(9.1 * z + 6.3 * x + p[2]) + 0.2 * Math.cos(15.7 * x - 11.9 * z + p[3]); };
/** Eine Furche oder Stufe als Höhe. art 0: Mulde, 1: Spalt mit steilen Wänden, 2: Absatz hinauf, 3: Absatz hinunter, 4: Grat */
const kante = (art, z, z0, w, t) => (art === 0 ? -t * Math.exp(-(((z - z0) / w) ** 2)) : art === 1 ? -t * (glatt(z0 - w, z0 - w * 0.72, z) - glatt(z0 + w * 0.72, z0 + w, z)) : art === 2 ? t * glatt(z0 - 0.05, z0 + 0.05, z) : art === 3 ? -t * glatt(z0 - 0.05, z0 + 0.05, z) : t * Math.exp(-(((z - z0) / w) ** 2)));
const LICHT = [0.42, 0.74, -0.52];
/** Helligkeit einer Stelle unter Licht l, mit Schlagschatten entlang z */
function helligkeit(F, l) {
  const { h, a } = F, L = new Float32Array(NX * NZ), dx = BREIT / (NX - 1), dz = LANG / (NZ - 1); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const q = j * NX + i, hx = (h[j * NX + Math.min(NX - 1, i + 1)] - h[j * NX + Math.max(0, i - 1)]) / (dx * (Math.min(NX - 1, i + 1) - Math.max(0, i - 1))), hz = (h[Math.min(NZ - 1, j + 1) * NX + i] - h[Math.max(0, j - 1) * NX + i]) / (dz * (Math.min(NZ - 1, j + 1) - Math.max(0, j - 1))), n = 1 / Math.sqrt(1 + hx * hx + hz * hz); let d = Math.max(0, (-hx * l[0] + l[1] - hz * l[2]) * n); for (let k = 1; k <= 10 && d > 0; k++) { const s = k * 0.06, J = Math.round((Z(j) + (l[2] / l[1]) * s + LANG / 2) / dz), I = Math.round((X(i) + (l[0] / l[1]) * s + BREIT / 2) / dx); if (J < 0 || J >= NZ || I < 0 || I >= NX) break; if (h[J * NX + I] > h[q] + s + 0.01) d = 0; } L[q] = a[q] * (0.32 + 0.9 * d); } return L;
}
/** Was das Auge e auf der gedachten Ebene sieht: für jeden Gitterpunkt die Stelle, die der Strahl wirklich trifft */
function bild(F, L, e, r, sigma) {
  const B = new Float32Array(NX * NZ), dz = LANG / (NZ - 1), dx = BREIT / (NX - 1), hoehe = (x, z) => { const u = klemm((x + BREIT / 2) / dx, 0, NX - 1.001), v = klemm((z + LANG / 2) / dz, 0, NZ - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = j * NX + i; return [(F.h[q] * (1 - a) + F.h[q + 1] * a) * (1 - b) + (F.h[q + NX] * (1 - a) + F.h[q + NX + 1] * a) * b, (L[q] * (1 - a) + L[q + 1] * a) * (1 - b) + (L[q + NX] * (1 - a) + L[q + NX + 1] * a) * b]; };
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const px = X(i), pz = Z(j), dxr = px - e[0], dyr = -e[1], dzr = pz - e[2]; let t = 1 - 0.75 / e[1], hell = 0; for (let k = 0; k < 64; k++) { const x = e[0] + dxr * t, y = e[1] + dyr * t, z = e[2] + dzr * t, [h, l] = hoehe(x, z); hell = l; const c = y - h; if (c < 0.004) break; t += Math.max(0.004, 0.45 * c) / e[1]; if (t > 2.2) break; } B[j * NX + i] = Math.max(0.01, hell + (r() + r() + r() - 1.5) * sigma); } return B;
}
const norm = (B) => { let m = 0; for (const v of B) m += v; m /= B.length; return Float32Array.from(B, (v) => v / m); }, rang = (A, q) => { const S = Float32Array.from(A).sort(); return S[Math.min(S.length - 1, Math.floor(q * S.length))]; };
/** Nur die mittleren Spalten zählen: dort geht man */
const spur = (f) => { const A = []; for (let j = 1; j < NZ - 1; j++) for (let i = 3; i < NX - 3; i++) A.push(f(j * NX + i)); return A; };

export const KOSTEN = [1, 1, 1, 3, 4, 2, 6, 1, 5], MESSUNGEN = KOSTEN.length;
/** Messung m an der Fläche. r: Zufall des Rauschens. @returns {number} */
export function messe(F, m, r, o = {}) {
  const e = [0, o.auge ?? 0.93, -LANG / 2 - (o.fern ?? 0.5)], s = o.sigma ?? 0.02, l1 = o.licht || LICHT; if (m === 7) return o.fern ?? 0.5; const L = helligkeit(F, l1); if (F.schatten) for (let j = 0; j < NZ; j++) { const d = 1 - 0.6 * Math.exp(-(((Z(j) - F.schatten.z) / F.schatten.w) ** 2)); for (let i = 0; i < NX; i++) L[j * NX + i] *= d; }
  const A = norm(bild(F, L, e, r, s)); if (m === 0) return rang(spur((q) => Math.abs(A[q + NX] - A[q])), 0.985); if (m === 1) return spur((q) => (A[q] < 0.62 ? 1 : 0)).reduce((x, y) => x + y, 0) / spur(() => 1).length; if (m === 2) return Math.sqrt(spur((q) => (A[q] - 0.5 * (A[q - 1] + A[q + 1])) ** 2).reduce((x, y) => x + y, 0) / spur(() => 1).length);
  if (m === 3) { const l2 = [-l1[0], l1[1], -l1[2]], L2 = helligkeit(F, l2), B = norm(bild(F, L2, e, r, s)); return rang(spur((q) => Math.abs(A[q] - B[q])), 0.97); }
  if (m === 4 || m === 8) { const B = norm(bild(F, L, [e[0] + 0.05, e[1] + 0.5, e[2]], r, s)); if (m === 4) return rang(spur((q) => Math.abs(A[q] - B[q])), 0.97);
    // 8: nicht ob, sondern wie weit sich etwas gegenüber seiner Umgebung verschiebt. Eine schräge, aber glatte Fläche verschiebt sich als Ganzes; das zählt nicht
    const W = 4, V = []; for (let i = 4; i < NX - 4; i += 2) for (let j = W + 7; j < NZ - W - 7; j += 2) { const an = (v) => { let u = 0; for (let k = -W; k <= W; k++) for (let c = -1; c <= 1; c++) u += Math.abs(A[(j + k) * NX + i + c] - B[(j + k + v) * NX + i + c]); return u; }; let lo = 1e9, hi = -1, wo = 0; const S = []; for (let v = -7; v <= 7; v++) { const u = an(v); S.push(u); if (u + 0.02 * Math.abs(v) < lo) { lo = u + 0.02 * Math.abs(v); wo = v; } if (u > hi) hi = u; } if (hi - lo < 1.1 || lo > 0.55 * hi) continue; const q = wo + 7; let f = 0; if (q > 0 && q < 14) { const d = S[q - 1] - 2 * S[q] + S[q + 1]; if (d > 1e-6) f = klemm((0.5 * (S[q - 1] - S[q + 1])) / d, -0.5, 0.5); } V.push([j, wo + f]); } if (V.length < 4) return 0; let sj = 0, sv = 0, jj = 0, jv = 0; for (const [j, v] of V) { sj += j; sv += v; } sj /= V.length; sv /= V.length; for (const [j, v] of V) { jj += (j - sj) ** 2; jv += (j - sj) * (v - sv); } const b = jj > 60 ? klemm(jv / jj, -0.12, 0.12) : 0, R = V.map(([j, v]) => Math.abs(v - sv - b * (j - sj))).sort((x, y) => x - y); return (R[Math.floor(0.9 * (R.length - 1))] * LANG) / (NZ - 1); }
  if (m === 5) { const L3 = helligkeit(F, l1); if (F.schatten) for (let j = 0; j < NZ; j++) { const d = 1 - 0.6 * Math.exp(-(((Z(j) - F.schatten.z - F.schatten.v) / F.schatten.w) ** 2)); for (let i = 0; i < NX; i++) L3[j * NX + i] *= d; } const B = norm(bild(F, L3, e, r, s)); return rang(spur((q) => Math.abs(A[q] - B[q])), 0.97); }
  // 6: an der dunkelsten Stelle mit dem Fuß tasten. Trifft die genaue Höhe, aber nur dort
  let b = 0, bv = 9; for (let j = 2; j < NZ - 2; j++) { const q = j * NX + (NX >> 1); if (A[q] < bv) { bv = A[q]; b = q; } } return Math.abs(F.h[b] - F.h[(NX >> 1) + NX * Math.max(0, ((b / NX) | 0) - 6)]) + (r() - 0.5) * 0.02;
}

/** Trägt die Fläche? Der Fuß überbrückt, was schmaler ist als er selbst; ein Schritt darf höchstens SCHRITTHOCH hinauf oder hinunter */
export function wirklich(F) {
  const n = Math.max(2, Math.round((FUSS / LANG) * (NZ - 1))), auf = (j, i) => { let m = -1e9; for (let k = 0; k <= n; k++) m = Math.max(m, F.h[Math.min(NZ - 1, j + k) * NX + i]); return m; }; let groesst = 0; for (let i = 4; i < NX - 4; i++) for (let j = 0; j + n + 4 < NZ; j++) { const a = auf(j, i); let best = 1e9; for (let s = 2; s <= 6; s++) best = Math.min(best, Math.abs(auf(Math.min(NZ - n - 1, j + s), i) - a)); groesst = Math.max(groesst, best); } return { groesst, geht: groesst <= SCHRITTHOCH };
}

/**
 * Eine Fläche. art: muschel, holz, stein, gemalt, schatten, blass. H: Körperhöhe in den Einheiten des Orts (nur für die Muschel nötig)
 * Der Zufall bestimmt, ob ein Hindernis da ist und wie hoch; ob man hinüberkommt, weiß erst wirklich()
 */
export function flaeche(art, r, H = 0.55) {
  const F = leer(), N = rausch(r), k = r(), z0 = (r() - 0.5) * 0.8; F.art = art; const jeder = (f) => { for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) f(j * NX + i, X(i), Z(j)); };
  if (art === 'muschel') { const u = (r() - 0.5) * 30, v = (r() - 0.5) * 9, w = r() * 6.28, C = Math.cos(w), S = Math.sin(w); let m = 0; jeder((q, x, z) => { const px = muschelmitte(u) + v + (x * C + z * S) * H, pz = u + (-x * S + z * C) * H; F.h[q] = muschelboden(px, pz) / H; m += F.h[q]; F.a[q] = 0.6 + 0.2 * Math.sin(Math.hypot(px, pz + 128) * 2.4) + 0.06 * N(x * 2, z * 2); }); m /= NX * NZ; jeder((q) => { F.h[q] -= m; }); }
  if (art === 'holz') { const br = 0.16 + 0.1 * r(), fehlt = k < 0.45 ? Math.floor((z0 + LANG / 2) / br) : -9, bo = r() * 9; jeder((q, x, z) => { const p = (z + LANG / 2) / br, n = Math.floor(p), f = p - n; F.h[q] = (f < 0.09 || f > 0.91 ? -0.12 : 0.01 * Math.sin(n * 7 + bo)) + (n === fehlt || (k < 0.22 && n === fehlt + 1) ? -0.55 : 0); F.a[q] = (0.42 + 0.12 * Math.sin(n * 3.7 + bo) + 0.08 * Math.sin(x * 30 + 6 * N(x, n))) * (Math.hypot(x - 0.1, z - z0 - 0.6) < 0.14 ? 0.35 : 1); }); }
  if (art === 'stein') { const s = 0.62 + 0.3 * r(), hub = k < 0.5 ? (0.16 + 0.5 * r()) * (r() < 0.5 ? 1 : -1) : 0, bo = r() * 9; jeder((q, x, z) => { const p = (z + LANG / 2 + 0.2) / s, n = Math.floor(p), f = p - n; F.h[q] = (f < 0.05 ? -0.06 : 0) + (hub && n >= 2 ? hub : 0) + 0.012 * N(x * 3, z * 3); F.a[q] = 0.55 + 0.1 * Math.sin(n * 5.1 + bo) + 0.09 * N(x * 4, z * 4); }); }
  // Gemalt: Die Farbe ahmt genau nach, wie eine Mulde oder ein Spalt unter diesem Licht aussähe. Darunter ist alles eben
  if (art === 'gemalt') { const G = leer(), a = r() < 0.5 ? 1 : 0, w = 0.12 + 0.22 * r(), t = 0.35 + 0.5 * r(); jeder((q, x, z) => { G.h[q] = kante(a, z + 0.05 * N(x * 2, 1), z0, w, t); }); const L = helligkeit(G, LICHT), L0 = 0.62 * (0.32 + 0.9 * LICHT[1]); jeder((q, x, z) => { F.a[q] = klemm((0.62 * L[q]) / L0 + 0.03 * N(x * 3, z * 3), 0.05, 1); F.h[q] = 0.008 * N(x * 3, z * 3); }); }
  if (art === 'schatten') { const da = k < 0.3, t = 0.4 + 0.3 * r(); jeder((q, x, z) => { F.h[q] = (da ? kante(1, z, z0, 0.2, t) : 0) + 0.01 * N(x * 3, z * 3); F.a[q] = 0.6 + 0.05 * N(x * 4, z * 4); }); F.schatten = { z: (r() - 0.5) * 1.6, w: 0.16 + 0.2 * r(), v: 0.3 + 0.4 * r() }; }
  // Die Kerbe selbst, nachgebaut: ein Stück ihres wirklichen Grunds, darüber von Fall zu Fall eine gemalte Linie oder ein echter Riss an zufälliger Stelle
  if (art === 'kerbe') { const z1 = -10.4 + 18.4 * r(), dir = r() < 0.7 ? 1 : -1, K = kerbstueck(muschelmitte(z1) + (r() - 0.5) * 1.6, z1, dir, H * (0.85 + 0.35 * r()), false); F.h = K.h; F.a = K.a; const w = 0.3 + 0.35 * r(), kr = 0.45 + 0.45 * r(), d = r() * 6.28, seite = r() < 0.5 ? 1 : -1; if (k < 0.45) jeder((q, x, z) => { const e = (z - z0 - 0.1 * Math.sin(x * 3 + d)) * seite, u = e < 0 ? e / (0.16 * w) : e / w; F.a[q] = klemm(F.a[q] * (1 - kr * Math.exp(-u * u) + 0.3 * kr * Math.exp(-(((e + 0.42 * w) / (0.3 * w)) ** 2))), 0.04, 1); }); else if (k < 0.8) { const t = 0.12 + 1.15 * r(), b = 0.3 + 0.35 * r(); jeder((q, x, z) => { F.h[q] += kante(1, z - 0.1 * Math.sin(x * 3 + d), z0, b, t); }); } }
  // Blass: gleiche Farbe, Kante vom Licht abgewandt gefärbt – sieht fast eben aus und ist es oft nicht
  if (art === 'blass') { const a = [2, 3, 4][Math.floor(r() * 3)], t = k < 0.6 ? 0.36 + 0.5 * r() : 0.05 + 0.18 * r(), w = 0.14 + 0.16 * r(); jeder((q, x, z) => { F.h[q] = kante(a, z, z0, w, t); }); const L = helligkeit(F, LICHT); jeder((q, x, z) => { F.a[q] = klemm((0.62 * 0.5 + 0.02 * N(x * 3, z * 3)) / Math.max(0.35, L[q] / 0.62), 0.1, 1); }); }
  return F;
}
export const ARTEN = ['muschel', 'holz', 'stein', 'gemalt', 'schatten', 'blass', 'kerbe'];
/** Eigene Gesetze der Enkelin: eine Welt ohne Farbe (überall gleich hell bemalt) und eine ohne Höhe (dieselbe Farbe auf ebenem Grund) */
export const ohneFarbe = (F) => ({ ...F, a: new Float32Array(NX * NZ).fill(0.62) }), ohneHoehe = (F) => ({ ...F, h: new Float32Array(NX * NZ) });

/** Ein Stück der wirklichen Kerbe, wie es jemand von der Größe H vor sich hat: Mitte (x0, z0) [mm], s: Laufrichtung ±1 entlang der Schlucht */
export function kerbstueck(x0, z0, s, H, mitLinien = true) { const F = leer(); let m = 0; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const q = j * NX + i, x = x0 + X(i) * H, z = z0 + s * Z(j) * H; F.h[q] = muschelboden(x, z) / H; m += F.h[q]; F.a[q] = klemm(0.5 * (mitLinien ? linie(x, z) : 1) * (1 + 0.05 * Math.sin(x * 9 + z * 13)), 0.04, 1); } m /= NX * NZ; for (let q = 0; q < F.h.length; q++) F.h[q] -= m; F.art = 'kerbe'; return F; }
