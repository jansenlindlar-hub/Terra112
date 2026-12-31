// Fragen an die festen Formen eines Bauwerks – Boden, Decke, Anstoß, Abstand, Sicht – für den neuen Körper (schalter.js · halt).
//
// Eine Geometrie für alles: Die Figur stößt sich daran, die Kamera und das Licht der Augen halten davor an, Fässer rollen darüber. F ist die Liste glatter
// Formen aus werkzeug.js; F.netz der Baum aller übrigen sichtbaren festen Dreiecke (festnetz.js). Alles in den Maßen des Bauwerks.
//
// Stufe: Was höchstens 0,32 Körperhöhen über den Füßen endet, trägt; alles Höhere hält auf. Dazwischen bleibt keine Lücke.

import { nah, netzDeck, netzStrahl, punktnah } from './festnetz.js';
import { imSektor } from '../features/genesis/bauhuette/sektor.js';

const PI = Math.PI, NIE = -Infinity, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), wink = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const STUFE = 0.32;
/** Dicke der Böden: So weit unter der Lauffläche beginnt für den darunter die Decke */
export const PLATTE = 0.18;

const FACH = 2.5, RAND = 1.2;
/** Umriss einer Form im Grundriss [x0, x1, z0, z1] */
function umriss(f) {
  if (f.t === 'w') return [Math.min(f.x0, f.x1) - f.d, Math.max(f.x0, f.x1) + f.d, Math.min(f.z0, f.z1) - f.d, Math.max(f.z0, f.z1) + f.d]; if (f.t === 't') return [Math.min(f.x0, f.x1) - f.b - 0.3, Math.max(f.x0, f.x1) + f.b + 0.3, Math.min(f.z0, f.z1) - f.b - 0.3, Math.max(f.z0, f.z1) + f.b + 0.3];
  let r = f.t === 's' ? f.r1 + 0.1 : f.r; if (f.t === 'f') r = f.rund ? f.hx : Math.hypot(f.hx, f.hz); else if (f.t === 'h') { const X = Math.max(Math.abs(f.x0), Math.abs(f.x0 + f.nx * f.dx)), Z = Math.max(Math.abs(f.z0), Math.abs(f.z0 + f.nz * f.dx)); r = Math.hypot(X, Z) * f.s; } return [f.x - r, f.x + r, f.z - r, f.z + r];
}
const LEER = [];
/** Die Formen im Umkreis von 1,2 m um eine Stelle. Entsteht beim ersten Fragen */
function um(F, x, z) {
  if (F.length < 9) return F; let Q = F.fach; if (!Q || Q.zahl !== F.length) { Q = { zahl: F.length, M: new Map() }; Object.defineProperty(F, 'fach', { value: Q, configurable: true, writable: true, enumerable: false }); for (const f of F) { const [a, b, c, d] = umriss(f); for (let i = Math.floor((a - RAND) / FACH); i <= Math.floor((b + RAND) / FACH); i++) for (let j = Math.floor((c - RAND) / FACH); j <= Math.floor((d + RAND) / FACH); j++) { const k = (i + 512) * 1024 + j + 512; let l = Q.M.get(k); if (!l) Q.M.set(k, (l = [])); l.push(f); } } }
  return Q.M.get((Math.floor(x / FACH) + 512) * 1024 + Math.floor(z / FACH) + 512) || LEER;
}

/** Höchste tragende Fläche, die nicht über max liegt */
export function deckN(F, x, z, max, fort = 9) {
  let y = NIE; for (const f of um(F, x, z)) { if (f.ab > fort) continue;
    if (f.t === 'f') { if (f.y > max || f.y <= y) continue; const dx = x - f.x, dz = z - f.z; if (f.rund) { if (dx * dx + dz * dz > f.hx * f.hx) continue; } else { const c = Math.cos(f.d), s = Math.sin(f.d); if (Math.abs(dx * c - dz * s) > f.hx || Math.abs(dx * s + dz * c) > f.hz) continue; } if (f.sek && imSektor(f.sek, dx, dz)) continue; if (f.l && Math.hypot(x - f.l[0], z - f.l[1]) < f.l[2] - 0.15) continue; y = f.y; }
    else if (f.t === 'h') { const c = Math.cos(f.d), s = Math.sin(f.d), dx = x - f.x, dz = z - f.z, a = ((dx * c - dz * s) / f.s - f.x0) / f.dx, b = ((dx * s + dz * c) / f.s - f.z0) / f.dx, i = Math.floor(a), j = Math.floor(b); if (i < 0 || j < 0 || i >= f.nx - 1 || j >= f.nz - 1) continue; const e = j * f.nx + i, A = f.Y[e], B = f.Y[e + 1], C = f.Y[e + f.nx], D = f.Y[e + f.nx + 1]; if (Math.min(A, B, C, D) < -1e8) continue; const u = a - i, v = b - j, h = f.y + f.s * ((A * (1 - u) + B * u) * (1 - v) + (C * (1 - u) + D * u) * v); if (h <= max && h > y) y = h; }
    else if (f.t === 't') { const ux = f.x1 - f.x0, uz = f.z1 - f.z0, l = Math.hypot(ux, uz) || 1, t = ((x - f.x0) * ux + (z - f.z0) * uz) / (l * l), q = Math.abs((x - f.x0) * uz - (z - f.z0) * ux) / l; if (t < -0.02 || t > 1.04 || q > f.b) continue; const h = f.y0 + (f.y1 - f.y0) * klemm(t + 0.12 / l, 0, 1); if (h <= max && h > y) y = h; }
    else if (f.t === 's') { const dx = x - f.x, dz = z - f.z, r = Math.hypot(dx, dz); if (r < f.r0 - 0.1 - (f.e || 0) * (f.y1 - f.y0) || r > f.r1 + 0.1) continue; let a = Math.atan2(dx, dz) - f.a0; a = ((a % (2 * PI)) + 2 * PI) % (2 * PI); let h = f.y0 + (a / (2 * PI)) * f.steig + 0.12; if (h > max) continue; h += Math.floor((Math.min(max + 0.06, f.y1 + 0.122) - h) / f.steig) * f.steig; if (h > f.y1) h = f.y1;          // Die letzte Stufe reicht eine halbe Stufenhöhe über das Ende der gedachten Rampe hinaus: Sie trägt bis zu ihrer Kante
      if (f.e && (r < f.r0 - f.e * (h - f.y0) - 0.1 || r > f.r1 - f.e * (h - f.y0) + 0.1)) continue; if (h >= f.y0 && h <= max && h > y) y = h; }
    else if (f.y1 <= max && f.y1 > y) { // Oberkante von Mauer, Rundmauer und Klotz: trägt immer, nicht nur, wo ein Wehrgang ist
      if (f.t === 'k') { if (Math.hypot(x - f.x, z - f.z) < f.r) y = f.y1; } else if (f.t === 'r') { const r = Math.hypot(x - f.x, z - f.z); if (r <= f.r && r >= f.r - f.d) y = f.y1; } else if (f.t === 'w') { const ux = f.x1 - f.x0, uz = f.z1 - f.z0, l = Math.hypot(ux, uz) || 1, s = ((x - f.x0) * ux + (z - f.z0) * uz) / l; if (s >= -f.d && s <= l + f.d && Math.abs((x - f.x0) * uz - (z - f.z0) * ux) / l <= f.d) y = f.y1; }
    }
  } if (F.netz?.n && max > F.netz.y0) { const n = netzDeck(F.netz, x, z, max); if (n > y + 0.12) y = n; } return y;       // Raue Steine auf einer glatten Fläche: Die glatte gilt, sonst zittert der Gang
}

/** Tiefste Unterkante über min im Umkreis r: So hoch reicht der freie Raum. Liegt eine Platte schon in dieser Höhe, ist es min selbst: Hier passt niemand hin */
export function deckeN(F, x, z, min, r = 0.1, fort = 9) {
  let y = Infinity; for (const f of um(F, x, z)) { if (f.ab > fort) continue;
    if (f.t === 'f') { const u = Math.max(min, f.y - PLATTE); if (f.y <= min || u >= y) continue; const dx = x - f.x, dz = z - f.z; if (f.rund) { if (dx * dx + dz * dz > f.hx * f.hx) continue; } else { const c = Math.cos(f.d), s = Math.sin(f.d); if (Math.abs(dx * c - dz * s) > f.hx || Math.abs(dx * s + dz * c) > f.hz) continue; } if (f.sek && imSektor(f.sek, dx, dz)) continue; if (f.l && Math.hypot(x - f.l[0], z - f.l[1]) < f.l[2]) continue; y = u; }
    else if (f.t === 't') { const ux = f.x1 - f.x0, uz = f.z1 - f.z0, l = Math.hypot(ux, uz) || 1, t = ((x - f.x0) * ux + (z - f.z0) * uz) / (l * l), q = Math.abs((x - f.x0) * uz - (z - f.z0) * ux) / l; if (t < 0 || t > 1 || q > f.b) continue; const h = f.y0 + (f.y1 - f.y0) * t; if (h > min) y = Math.min(y, Math.max(min, h - PLATTE - 0.1)); }
    else if (f.t === 's') { const dx = x - f.x, dz = z - f.z, q = Math.hypot(dx, dz); if (q < f.r0 - (f.e || 0) * (f.y1 - f.y0) || q > f.r1) continue; let a = Math.atan2(dx, dz) - f.a0; a = ((a % (2 * PI)) + 2 * PI) % (2 * PI); const h = f.y0 + (a / (2 * PI)) * f.steig, k = Math.max(0, Math.ceil((min - h) / f.steig)), u = h + k * f.steig; if (u <= f.y1 + 0.02 && !(f.e && (q < f.r0 - f.e * (u - f.y0) || q > f.r1 - f.e * (u - f.y0)))) y = Math.min(y, Math.max(min, u - PLATTE - 0.05)); }
    else if (f.t === 'w' && f.L?.length) { const ux = f.x1 - f.x0, uz = f.z1 - f.z0, l = Math.hypot(ux, uz) || 1, s = ((x - f.x0) * ux + (z - f.z0) * uz) / l, q = Math.abs((x - f.x0) * uz - (z - f.z0) * ux) / l; if (q > f.d + r) continue; for (const o of f.L) if (Math.abs(s - o[0]) < o[1] && o[3] >= min && o[3] < y && o[3] < f.y1 - 0.02) y = o[3]; }
    else if (f.t === 'r' && f.L?.length) { const q = Math.hypot(x - f.x, z - f.z); if (q > f.r + r || q < f.r - f.d - r) continue; const a = Math.atan2(x - f.x, z - f.z); for (const o of f.L) if (Math.abs(wink(a - o[0])) < o[1] && o[3] >= min && o[3] < y && o[3] < f.y1 - 0.02) y = o[3]; }
  } if (F.netz?.n && F.netz.y1 > min) y = Math.min(y, netzDecke2(F.netz, x, z, min, r)); return y;
}

/** Kreis gegen ein Rechteck in den Maßen der Mauer. s: längs, q: quer. @returns [ds, dq] oder null */
function ausKasten(s, q, a, b, d, r) { const cs = klemm(s, a, b), cq = klemm(q, -d, d); let ds = s - cs, dq = q - cq; const l = Math.hypot(ds, dq); if (l >= r) return null; if (l > 1e-6) { const k = (r - l) / l; return [ds * k, dq * k]; } const L = [s - a + r, b - s + r, q + d + r, d - q + r], m = Math.min(...L); return m === L[2] ? [0, -m] : m === L[3] ? [0, m] : m === L[0] ? [-m, 0] : [m, 0]; }

/** Schiebt einen stehenden Leib (Halbmesser r, Füße fuss, Scheitel kopf) aus allem, was höher als eine Stufe ist. @returns {boolean} */
export function schiebN(F, p, r, fuss, kopf, fort = 9, stufe = STUFE * (kopf - fuss)) {
  let hit = false; const lo = fuss + stufe, hi = kopf - 0.01; for (const f of um(F, p.x, p.z)) { if (f.ab > fort || f.t === 'f' || f.t === 't' || f.t === 's' || f.t === 'h') continue; if (f.y1 <= lo || f.y0 >= hi) continue;
    if (f.t === 'k') { const dx = p.x - f.x, dz = p.z - f.z, d = Math.hypot(dx, dz), R = f.r + r; if (d < R) { if (d > 1e-5) { p.x = f.x + (dx / d) * R; p.z = f.z + (dz / d) * R; } else p.x = f.x + R; hit = true; } continue; }
    const frei = (o) => fuss >= o[2] - stufe && kopf <= o[3] + 0.02;
    if (f.t === 'r') {
      const dx = p.x - f.x, dz = p.z - f.z, d = Math.hypot(dx, dz) || 1e-5, ri = f.r - f.d; if (d >= f.r + r || d <= ri - r) continue; const a = Math.atan2(dx, dz), o = f.L?.find((q) => frei(q) && Math.abs(wink(a - q[0])) < q[1]);
      if (o) { const w = wink(a - o[0]), v = w >= 0 ? 1 : -1, e = o[0] + v * o[1], sx = Math.sin(e), sz = Math.cos(e), t = klemm(dx * sx + dz * sz, ri, f.r), cx = sx * t, cz = sz * t, ux = dx - cx, uz = dz - cz, l = Math.hypot(ux, uz); if (l < r) { if (l > 1e-6) { p.x += (ux / l) * (r - l); p.z += (uz / l) * (r - l); } else { p.x -= v * Math.cos(e) * r; p.z += v * Math.sin(e) * r; } hit = true; } continue; }
      const R = d > f.r - f.d / 2 ? f.r + r : Math.max(0, ri - r); p.x = f.x + (dx / d) * R; p.z = f.z + (dz / d) * R; hit = true; continue;
    }
    const ux = f.x1 - f.x0, uz = f.z1 - f.z0, l = Math.hypot(ux, uz) || 1, ex = ux / l, ez = uz / l, s = (p.x - f.x0) * ex + (p.z - f.z0) * ez, q = (p.x - f.x0) * ez - (p.z - f.z0) * ex; if (s <= -r || s >= l + r || Math.abs(q) >= f.d + r) continue;
    let T = [[0, l]]; if (f.L?.length) for (const o of f.L) if (frei(o)) { const a = o[0] - o[1], b = o[0] + o[1], U = []; for (const [c, e] of T) { if (b <= c || a >= e) { U.push([c, e]); continue; } if (a > c) U.push([c, a]); if (b < e) U.push([b, e]); } T = U; }
    let S = s, Q = q; for (const [a, b] of T) { const k = ausKasten(S, Q, a, b, f.d, r); if (k) { S += k[0]; Q += k[1]; } } if (S !== s || Q !== q) { p.x = f.x0 + ex * S + ez * Q; p.z = f.z0 + ez * S - ex * Q; hit = true; }
  } if (F.netz?.n && F.netz.y1 > lo && F.netz.y0 < hi) hit = netzSchieb2(F.netz, p, r, lo, hi) || hit; return hit;
}

/** Abstand eines Punkts zur nächsten festen Fläche, höchstens weit (innen: 0). Nie zu groß, darum darf eine Kugel ihm trauen. aus: { x, y, z, l } */
export function abstandN(F, x, y, z, weit, fort = 9) {
  let b = weit; const kasten = (a, c, e) => Math.hypot(Math.max(0, a), Math.max(0, c), Math.max(0, e));
  for (const f of weit <= RAND ? um(F, x, z) : F) { if (f.ab > fort) continue; let d = Infinity; const u = f.um || (f.um = umriss(f)); if (x < u[0] - b || x > u[1] + b || z < u[2] - b || z > u[3] + b) continue;
    if (f.t === 'w') { const ux = f.x1 - f.x0, uz = f.z1 - f.z0, l = Math.hypot(ux, uz) || 1, s = ((x - f.x0) * ux + (z - f.z0) * uz) / l, q = Math.abs((x - f.x0) * uz - (z - f.z0) * ux) / l, v = f.vor || 0; d = kasten(Math.max(-s, s - l) - v, Math.max(f.y0 - y, y - f.y1) - v, q - f.d - v); if (d < b && f.L) for (const o of f.L) { const a = o[1] - Math.abs(s - o[0]), c = Math.min(y - o[2], o[3] - y); if (a > 0 && c > 0) d = Math.max(d, Math.hypot(Math.max(0, q - f.d - v), Math.min(a, o[2] <= f.y0 + 0.03 ? o[3] - y : c) - v)); } }
    else if (f.t === 'r') { const v = f.vor || 0, q = Math.hypot(x - f.x, z - f.z), e = Math.max(q - f.r, f.r - f.d - q) - v; d = kasten(e, Math.max(f.y0 - y, y - f.y1) - v, 0); if (d < b && f.L) { const a = Math.atan2(x - f.x, z - f.z); for (const o of f.L) { const w = (o[1] - Math.abs(wink(a - o[0]))) * Math.min(q, f.r), c = Math.min(y - o[2], o[3] - y); if (w > 0 && c > 0) d = Math.max(d, Math.hypot(Math.max(0, e), Math.min(w, o[2] <= f.y0 + 0.03 ? o[3] - y : c) - v)); } } }
    else if (f.t === 'k') d = kasten(Math.hypot(x - f.x, z - f.z) - f.r - (f.vor || 0), Math.max(f.y0 - y, y - f.y1) - (f.vor || 0), 0);
    else if (f.t === 'f') { const e = Math.max(y - f.y, f.y - PLATTE - y); if (e >= b) continue; const dx = x - f.x, dz = z - f.z; if (f.rund) d = kasten(Math.hypot(dx, dz) - f.hx, e, 0); else { const c = Math.cos(f.d), s = Math.sin(f.d); d = kasten(Math.abs(dx * c - dz * s) - f.hx, e, Math.abs(dx * s + dz * c) - f.hz); } if (f.sek && imSektor(f.sek, dx, dz)) continue; if (f.l) { const w = f.l[2] - 0.05 - Math.hypot(x - f.l[0], z - f.l[1]); if (w > 0) d = Math.max(d, Math.hypot(Math.max(0, e), w)); } }
    else if (f.t === 't') { const ux = f.x1 - f.x0, uz = f.z1 - f.z0, l = Math.hypot(ux, uz) || 1, s = ((x - f.x0) * ux + (z - f.z0) * uz) / l, q = Math.abs((x - f.x0) * uz - (z - f.z0) * ux) / l, m = (f.y1 - f.y0) / l, h = f.y0 + m * klemm(s, 0, l), k = Math.sqrt(1 + m * m), e = Math.max(y - h - 0.1, h - PLATTE - 0.12 - y) / k; d = kasten(e, q - f.b, Math.max(-s, s - l)); }
    else if (f.t === 's') { const dx = x - f.x, dz = z - f.z, q = Math.hypot(dx, dz), a = Math.atan2(dx, dz) - f.a0, h0 = f.y0 + (((a % (2 * PI)) + 2 * PI) % (2 * PI) / (2 * PI)) * f.steig, m = f.steig / (2 * PI * Math.max(0.4, f.r0)), k = Math.sqrt(1 + m * m), n = Math.round((y - h0) / f.steig); let e = Infinity; for (let j = n - 1; j <= n + 1; j++) { const h = h0 + j * f.steig; if (h < f.y0 - 0.1 || h > f.y1 + 0.15) continue; e = Math.min(e, Math.max(0, Math.max(y - h - 0.14, h - PLATTE - y)) / k); } if (e < Infinity) { const s = (f.e || 0) * klemm(y - f.y0, 0, f.y1 - f.y0); d = kasten(e, Math.max(f.r0 - s - q, q - f.r1 + s), 0); } }
    else if (f.t === 'h') { const h = deckN([f], x, z, 1e9); if (h > NIE) d = y < h ? Math.min(0.0, 0) : (y - h) * 0.6; }
    if (d < b) b = d; if (b <= 0) return 0;
  } if (F.netz?.n) b = punktnah(F.netz, x, y, z, b); return b;
}

/** Wie weit kommt eine Strecke, bis sie auf etwas Festes trifft? @returns {number} Anteil 0…1, 1: frei. Schreitet immer nur so weit, wie sicher Luft ist */
export function strahlN(F, ax, ay, az, bx, by, bz, fort = 9) {
  const L = Math.hypot(bx - ax, by - ay, bz - az); if (L < 1e-6) return 1; const n = F.netz?.n ? netzStrahl(F.netz, ax, ay, az, bx, by, bz) : 1, G = F.glatt || (F.glatt = Object.assign(F.filter(() => true), { netz: null })); let s = 0; for (let k = 0; k < 90 && s < L * n; k++) { const u = s / L, d = abstandN(G, ax + (bx - ax) * u, ay + (by - ay) * u, az + (bz - az) * u, 6, fort); if (d < 0.004) return u; s += Math.max(d, 0.004); } return n;
}

// ─────────────────────────────────────────────────────────── Dreiecke gegen eine stehende Walze ──

const K = new Float64Array(24), E = new Float64Array(24);
/** Beschneidet ein Dreieck auf lo ≤ y ≤ hi. @returns {number} Ecken in K (x, y, z) */
function schnitt(T, o, lo, hi) { let n = 3; for (let i = 0; i < 9; i++) K[i] = T[o + i]; for (let s = 0; s < 2; s++) { let m = 0; for (let i = 0; i < n; i++) { const a = i * 3, b = ((i + 1) % n) * 3, ya = s ? hi - K[a + 1] : K[a + 1] - lo, yb = s ? hi - K[b + 1] : K[b + 1] - lo; if (ya >= 0) { E[m * 3] = K[a]; E[m * 3 + 1] = K[a + 1]; E[m * 3 + 2] = K[a + 2]; m++; } if (ya >= 0 !== yb >= 0) { const t = ya / (ya - yb); E[m * 3] = K[a] + (K[b] - K[a]) * t; E[m * 3 + 1] = K[a + 1] + (K[b + 1] - K[a + 1]) * t; E[m * 3 + 2] = K[a + 2] + (K[b + 2] - K[a + 2]) * t; m++; } } n = m; if (!n) return 0; for (let i = 0; i < n * 3; i++) K[i] = E[i]; } return n; }
const W = { x: 0, y: 0, z: 0, d: 0, drin: false };
/** Waagerecht nächster Punkt des beschnittenen Dreiecks zu (x, z) */
function flach(n, x, z) { let b = Infinity, plus = 0, minus = 0; for (let i = 0; i < n; i++) { const a = i * 3, c = ((i + 1) % n) * 3, dx = K[c] - K[a], dz = K[c + 2] - K[a + 2], l = dx * dx + dz * dz, wx = x - K[a], wz = z - K[a + 2], t = l > 1e-14 ? klemm((wx * dx + wz * dz) / l, 0, 1) : 0, qx = K[a] + dx * t, qz = K[a + 2] + dz * t, d = Math.hypot(x - qx, z - qz), kr = dx * wz - dz * wx; if (kr > 1e-9) plus++; else if (kr < -1e-9) minus++; if (d < b) { b = d; W.x = qx; W.z = qz; W.y = K[a + 1] + (K[c + 1] - K[a + 1]) * t; } } W.drin = n > 2 && (plus === 0 || minus === 0) && plus + minus === n; W.d = b; return b; }

/** Schiebt den Kreis aus allem, was zwischen lo und hi zu sehen ist: Tischplatten so gut wie Säulen */
export function netzSchieb2(G, p, r, lo, hi) {
  const { T, N } = G; let hit = false; for (let n = 0; n < 5; n++) { const x = p.x, z = p.z; let bx = 0, bz = 0, tief = 2e-4;
    nah(G, x - r, x + r, lo, hi, z - r, z + r, (t) => { const o = t * 9, m = schnitt(T, o, lo, hi); if (m < 2) return false; const d = flach(m, x, z); if (W.drin) { const e = d + r; if (e <= tief || d > r * 1.5) return false; tief = e; if (d > 1e-6) { bx = ((W.x - x) / d) * e; bz = ((W.z - z) / d) * e; } else { const q = Math.hypot(N[t * 3], N[t * 3 + 2]) || 1; bx = (N[t * 3] / q) * e; bz = (N[t * 3 + 2] / q) * e; } } else if (d < r && r - d > tief) { tief = r - d; if (d > 1e-6) { bx = ((x - W.x) / d) * tief; bz = ((z - W.z) / d) * tief; } else { const q = Math.hypot(N[t * 3], N[t * 3 + 2]) || 1; bx = (N[t * 3] / q) * tief; bz = (N[t * 3 + 2] / q) * tief; } } return false; });
    if (!bx && !bz) break; p.x += bx; p.z += bz; hit = true; } return hit;
}
/** Tiefste sichtbare Fläche über min im Umkreis r */
export function netzDecke2(G, x, z, min, r) { const { T, N } = G; let y = Infinity; nah(G, x - r, x + r, min, 1e9, z - r, z + r, (t) => { const o = t * 9; if (T[o + 1] >= y && T[o + 4] >= y && T[o + 7] >= y) return false; const m = schnitt(T, o, min, 1e9); if (m < 2) return false; const d = flach(m, x, z); let h; if (W.drin) { const ny = N[t * 3 + 1]; if (Math.abs(ny) < 1e-3) return false; h = T[o + 1] - ((x - T[o]) * N[t * 3] + (z - T[o + 2]) * N[t * 3 + 2]) / ny; } else { if (d > r) return false; h = W.y; } if (h >= min && h < y) y = h; return y <= min; }); return y; }
