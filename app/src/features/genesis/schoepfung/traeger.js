// Träger: Worauf lässt sich bauen? Schaut sich ein beliebiges fertiges Ding von oben an und findet, was daran Boden sein könnte.
//
// Ein Panzer, ein Pilzhut, ein Walrücken, ein Schiffsdeck, ein Dach: Für den Siedler (siedeln.js) sind sie alle dasselbe, nämlich
// eine Fläche mit Höhen, mit Stellen, die eben genug sind, mit Rändern, und mit Teilen, die sich bewegen und darum frei bleiben
// müssen. Woher das Ding stammt, spielt keine Rolle. Kennt ein Rezept seine eigenen Platten (S.platten), sind sie genauer.
//
// Läuft im Rechenfaden, arbeitet auf dem Baukasten (werkzeug.js).

import { FL } from '../bauhuette/werkzeug.js';

const PI = Math.PI, NIE = -1e9;

/** Das Ding von oben, als Höhenbild. @returns {{ h(x, z), bew(x, z), neigung(x, z), x0, x1, z0, z1, dx, nx, nz, Y }} */
export function oberseite(K, { n = 88 } = {}) {
  const P = K.p, I = K.i, N = P.length / 3; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < N; i++) { x0 = Math.min(x0, P[i * 3]); x1 = Math.max(x1, P[i * 3]); z0 = Math.min(z0, P[i * 3 + 2]); z1 = Math.max(z1, P[i * 3 + 2]); } const dx = Math.max(x1 - x0, z1 - z0, 1e-3) / n; x0 -= dx; z0 -= dx; const nx = Math.ceil((x1 - x0) / dx) + 2, nz = Math.ceil((z1 - z0) / dx) + 2, Y = new Float32Array(nx * nz).fill(NIE), B = new Uint8Array(nx * nz);
  // Bewegt sich diese Stelle wirklich? Ein Leib, der sich hinten schlängelt, ist vorn still
  const G = K.punkte.filter((q) => q[0] === 'glied'), gr = Math.max(x1 - x0, z1 - z0), wild = (e) => { const k = Math.floor(K.s[e * 4] / 64); if (!k) return 0; const q = G.find((v) => v[1] === k); if (!q) return 1; const ge = K.s[e * 4 + 1] > 0.81 && K.s[e * 4 + 1] < 0.88 ? K.s[e * 4 + 2] : 1, am = Math.hypot(q[6], q[7], q[8]); if (q[5] === 5 || q[5] === 6) { const l = Math.max(0, ((P[e * 3 + 1] - q[3]) * q[7] + (P[e * 3 + 2] - q[4]) * q[8]) / (am || 1)); return am * l * ge > 0.012 * gr ? 1 : 0; } return ge > 0.08 ? 1 : 0; };
  const setz = (i, j, y, b) => { if (i < 0 || j < 0 || i >= nx || j >= nz) return; const e = j * nx + i; if (y > Y[e]) { Y[e] = y; B[e] = b; } };
  for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ax = P[a], az = P[a + 2], bx = P[b], bz = P[b + 2], cx = P[c], cz = P[c + 2], q = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), l = K.s[I[t] * 4] % 64, laub = l === FL.laub, bew = wild(I[t]) | (laub ? 2 : 0); if (q <= 1e-12 || (laub && Math.abs(K.s[I[t] * 4 + 1] - 0.6) < 0.03)) continue; const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - x0) / dx)), i1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx, cx) - x0) / dx)), j0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) - z0) / dx)), j1 = Math.min(nz - 1, Math.floor((Math.max(az, bz, cz) - z0) / dx)); if (i1 < i0 || j1 < j0) { setz(Math.round((ax - x0) / dx), Math.round((az - z0) / dx), P[a + 1], bew); continue; }
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = x0 + i * dx, z = z0 + j * dx, u = ((bz - z) * (cx - x) - (bx - x) * (cz - z)) / q, v = ((cz - z) * (ax - x) - (cx - x) * (az - z)) / q, w = 1 - u - v; if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue; setz(i, j, u * P[a + 1] + v * P[b + 1] + w * P[c + 1], bew); } }
  // Einzelne Löcher zwischen Punkten schließen
  for (let r = 0; r < 2; r++) { const Q = Y.slice(); for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const e = j * nx + i; if (Q[e] > NIE / 2) continue; let s = 0, m = 0; for (const d of [-1, 1, -nx, nx, -nx - 1, -nx + 1, nx - 1, nx + 1]) if (Q[e + d] > NIE / 2) { s += Q[e + d]; m++; } if (m >= 5) Y[e] = s / m; } }
  const roh = (i, j) => (i < 0 || j < 0 || i >= nx || j >= nz ? NIE : Y[j * nx + i]), h = (x, z) => { const a = (x - x0) / dx, b = (z - z0) / dx, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, q = [roh(i, j), roh(i + 1, j), roh(i, j + 1), roh(i + 1, j + 1)]; if (q.some((y) => y < NIE / 2)) return Math.max(...q); return (q[0] * (1 - u) + q[1] * u) * (1 - v) + (q[2] * (1 - u) + q[3] * u) * v; };
  const feld = (x, z) => { const i = Math.round((x - x0) / dx), j = Math.round((z - z0) / dx); return i < 0 || j < 0 || i >= nx || j >= nz ? 1 : B[j * nx + i]; }; let laubig = 0, flaeche = 0; for (let e = 0; e < Y.length; e++) if (Y[e] > NIE / 2) { flaeche++; if (B[e] & 2) laubig++; }
  return { h, laubig: laubig / Math.max(1, flaeche), laub: (x, z) => (feld(x, z) & 2) > 0, bew: (x, z) => feld(x, z) & 1, neigung: (x, z, r = dx * 1.5) => { const a = h(x + r, z), b = h(x - r, z), c = h(x, z + r), d = h(x, z - r); return a < NIE / 2 || b < NIE / 2 || c < NIE / 2 || d < NIE / 2 ? 9 : Math.hypot(a - b, c - d) / (2 * r); }, x0, x1, z0, z1, dx, nx, nz, Y };
}

/** Dasselbe Bild vom Gelände: h(x, z) in Metern um die Mitte, R: Halbmesser, meer: Wasserspiegel. Was nass ist, gehört nicht dazu */
export function gelaende(hoehe, R, { n = 72, meer = -1e9, lage = 'land' } = {}) {
  // lage: 'land' trocken · 'pfahl' flaches Wasser, gebaut wird auf einer Ebene darüber · 'meer' ebener Grund in der Tiefe
  const gut = lage === 'meer' ? (y) => y < meer - 3 && y > meer - 14 : lage === 'pfahl' ? (y) => y < meer + 0.55 && y > meer - 4.4 : (y) => y > meer + 0.55, oben = lage === 'pfahl' ? meer + 1.35 : null, dx = (2 * R) / n, x0 = -R, z0 = -R, nx = n + 1, nz = n + 1, Y = new Float32Array(nx * nz).fill(NIE); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * dx, z = z0 + j * dx; if (Math.hypot(x, z) > R) continue; const y = hoehe(x, z); if (gut(y)) Y[j * nx + i] = oben ?? y; } const h = (x, z) => (Math.hypot(x, z) > R * 1.02 ? NIE : oben ?? hoehe(x, z)), trocken = (x, z) => { const i = Math.round((x - x0) / dx), j = Math.round((z - z0) / dx); return i >= 0 && j >= 0 && i < nx && j < nz && Y[j * nx + i] > NIE / 2; };
  return { h, grund: hoehe, lage, gelaende: 1, laubig: 0, laub: () => false, bew: (x, z) => (trocken(x, z) ? 0 : 1), neigung: (x, z, r = 1.6) => (oben !== null ? 0 : Math.hypot(hoehe(x + r, z) - hoehe(x - r, z), hoehe(x, z + r) - hoehe(x, z - r)) / (2 * r)), x0, x1: R, z0, z1: R, dx, nx, nz, Y, meer };
}

/**
 * Stellen, an denen etwas stehen kann, wenn das Ding seine Platten nicht selbst nennt: eben genug, groß genug, nicht am bewegten Teil.
 * r: Halbmesser, wie groß sie höchstens sein dürfen; steil: größte Neigung. @returns [{ x, z, r, ring }]
 */
export function plaetze(T, { r, n = 14, steil = 1.1, frei = [], abstand = 1.02 } = {}) {
  const L = [], C = [], mx = (T.x0 + T.x1) / 2, mz = (T.z0 + T.z1) / 2; let hi = NIE, lo = 1e9; const alle = []; for (const y of T.Y) if (y > NIE / 2) { hi = Math.max(hi, y); lo = Math.min(lo, y); alle.push(y); } alle.sort((a, b) => a - b); const hub = Math.max(1e-6, hi - lo), unter = T.gelaende ? -1e8 : Math.min(alle[alle.length >> 1] - 0.24 * hub, lo + 0.62 * hub);
  for (let j = 1; j < T.nz - 1; j++) for (let i = 1; i < T.nx - 1; i++) { const x = T.x0 + i * T.dx, z = T.z0 + j * T.dx, y = T.Y[j * T.nx + i]; if (y < NIE / 2 || y < unter || T.bew(x, z) || frei.some((f) => Math.hypot(x - f.x, z - f.z) < f.r)) continue; const s = T.neigung(x, z); if (s > steil) continue; C.push([x, z, y, s]); }
  // Wie groß darf es hier werden? So weit, bis die Fläche mehr als eine halbe Breite abfällt, endet oder sich bewegt
  const weit = (x, z, y) => { let g = 0; for (let k = 1; k <= 5; k++) { const q = (r * k) / 5; for (let a = 0; a < 8; a++) { const u = x + Math.sin(a * PI / 4) * q, v = z + Math.cos(a * PI / 4) * q, h = T.h(u, v); if (h < NIE / 2 || T.bew(u, v) || Math.abs(h - y) > 0.75 * q + 0.02 * r) return g; } g = q; } return g; };
  const W = C.filter((_, i) => i % Math.max(1, Math.floor(C.length / 1400)) === 0).map(([x, z, y, s]) => { const g = weit(x, z, y); return { x, z, y, r: g, w: g / r - 0.55 * s + (T.gelaende ? 0 : 0.25) * ((y - lo) / hub) - (T.laubig < 0.5 && T.laub(x, z) ? 0.8 : 0) - 0.12 * (Math.hypot(x - mx, z - mz) / Math.max(1e-6, T.x1 - T.x0)) }; }).filter((q) => q.r > 0.34 * r).sort((a, b) => b.w - a.w);
  for (const q of W) { if (L.length >= n) break; if (L.some((p) => Math.hypot(p.x - q.x, p.z - q.z) < (p.r + q.r) * abstand)) continue; L.push({ ...q, ring: 'mitte' }); } return L;
}

/** Bühnen für steile Träger: der Scheitel zuerst, dann weitere Höhen in gutem Abstand. Wie es darunter aussieht, ist gleich, sie stehen auf Stelzen */
export function scheitel(T, r, n, frei = []) { const C = []; for (let j = 1; j < T.nz - 1; j++) for (let i = 1; i < T.nx - 1; i++) { const x = T.x0 + i * T.dx, z = T.z0 + j * T.dx, y = T.Y[j * T.nx + i]; if (y < NIE / 2 || T.bew(x, z) || frei.some((f) => Math.hypot(x - f.x, z - f.z) < f.r + r * 0.6)) continue; let da = 0, m = 0; for (let k = 0; k < 8; k++) { const h = T.h(x + Math.sin(k * PI / 4) * r * 0.7, z + Math.cos(k * PI / 4) * r * 0.7); if (h > NIE / 2) { da++; m += Math.abs(h - y); } } if (da < 5) continue; C.push({ x, z, y, w: y - 0.35 * (m / da) }); } C.sort((a, b) => b.w - a.w); const L = []; for (const q of C) { if (L.length >= n) break; if (L.some((p) => Math.hypot(p.x - q.x, p.z - q.z) < r * 2.1)) continue; L.push({ x: q.x, z: q.z, y: q.y, r, ring: 'mitte', buehne: 1 }); } return L; }

/** Stellen am Rand, gleichmäßig rundum: { x, z, a: Winkel von vorn, r } */
export function raender(T, n = 24) { const mx = (T.x0 + T.x1) / 2, mz = (T.z0 + T.z1) / 2, L = [], R = Math.hypot(T.x1 - T.x0, T.z1 - T.z0) / 2; for (let k = 0; k < n; k++) { const a = (k / n) * 2 * PI, s = Math.sin(a), c = Math.cos(a); let q = R; while (q > 0 && (T.h(mx + s * q, mz + c * q) < NIE / 2 || T.bew(mx + s * q, mz + c * q))) q -= T.dx * 0.7; if (q > 0) L.push({ x: mx + s * (q - T.dx), z: mz + c * (q - T.dx), a: Math.atan2(s, c), r: q }); } return L; }
/** Höhenbild als begehbarer Boden für K.fest: Auf allem, was besiedelt ist, kann man gehen */
export const alsBoden = (T, hoch = NIE) => ({ k: 0, t: 'h', x: 0, z: 0, y: 0, d: 0, s: 1, x0: T.x0, z0: T.z0, dx: T.dx, nx: T.nx, nz: T.nz, Y: Float32Array.from(T.Y, (y) => (y > hoch ? y : NIE)) });

