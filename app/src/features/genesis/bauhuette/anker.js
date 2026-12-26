// Was ein Bauwerk mit seinem Ort verbindet: Fundamentsteine, die im Boden stecken, angewehte Erde, Gras in den Ecken, Efeu im
// Schatten, eine Schwelle, die von tausend Schritten hohl ist.
//
// Niemand muss das je Bauwerk entwerfen. Der Baukasten weiß, wo Mauern den Boden berühren (K.fest), und wo Türen sind. Daraus
// folgt alles andere: Steine liegen, wo Mauern stehen, Wege sind blank, wo Türen sind, Moos wächst, wo keine Sonne hinkommt.
//
// Reine Daten, läuft im Rechenfaden. K: Baukasten (werkzeug.js).

import { FL } from './werkzeug.js';

const RUND = 0.86, BLATT = 0.6;                              // Oberfläche von allen Seiten lesen; einzelnes Blatt statt Laubkrone (oberflaeche.js)

const PI = Math.PI, klemm = (x, a, b) => (x < a ? a : x > b ? b : x);

/** Eine unregelmäßige Steinplatte mit gebrochener Kante. y: Oberseite, r: Halbmesser */
export function platte(K, x, y, z, r, n, dicke, f, l, { d = 0, zeit = 0, streck = 1, abr = 0 } = {}) { if (K.weit) return;
  K.neu(x, y, z, zeit); const R = K.rnd, P = [], c = Math.cos(d), s = Math.sin(d); for (let i = 0; i < n; i++) { const a = ((i + 0.6 * (R() - 0.5)) / n) * 2 * PI, q = r * (0.8 + 0.36 * R()), u = Math.sin(a) * q * streck, v = Math.cos(a) * q; P.push([x + u * c + v * s, z - u * s + v * c]); }
  const alt = K.abr, neig = [(R() - 0.5) * 0.05, (R() - 0.5) * 0.05], hoch = (p) => y + (p[0] - x) * neig[0] + (p[1] - z) * neig[1], ring = (q, t) => P.map((p) => { const e = [x + (p[0] - x) * q, z + (p[1] - z) * q]; return [e[0], hoch(e) - t, e[1]]; }), A = ring(0.9, 0), B = ring(1, 0.018), C = ring(1.03, dicke), e = K.p.length / 3; K.abr = abr; K.ecke(x, hoch([x, z]), z, 0, 1, 0, f, l, RUND, 1, 1); K.abr = abr * 0.7; for (const p of A) K.ecke(...p, 0, 1, 0, f, l, RUND, 1, 1); K.abr = 0;
  for (let i = 0; i < n; i++) K.i.push(e, e + 1 + i, e + 1 + ((i + 1) % n)); for (const [U, V, ny] of [[A, B, 0.75], [B, C, 0.1]]) { const g = K.p.length / 3; for (let i = 0; i <= n; i++) { const p = U[i % n], q = V[i % n], h = Math.hypot(p[0] - x, p[2] - z) || 1, nx = ((p[0] - x) / h) * Math.sqrt(1 - ny * ny), nz = ((p[2] - z) / h) * Math.sqrt(1 - ny * ny); K.ecke(...p, nx, ny, nz, f, l, RUND, 1, 1); K.ecke(...q, nx, ny, nz, f, l, RUND, 1, 1); } for (let i = 0; i < n; i++) { const a = g + i * 2; K.i.push(a, a + 1, a + 3, a, a + 3, a + 2); } } K.abr = alt;
}

/** Ein Weg aus Platten im Boden: in der Mitte dicht und blank, am Rand lückig */
export function pfad(C, z0, z1, b, { x = 0 } = {}) { const { K, P, r } = C, F = P.boden; K.abschnitt(0);
  // Entwürfe aus älteren Spielständen würfeln hier wie damals, sonst rückte alles, was danach kommt
  if (!(C.g.v >= 2)) { const n = Math.ceil((z1 - z0) / 0.72), m = Math.max(2, Math.round((2 * b) / 0.8)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const u = i / n; if (r() < u * u * 0.75) continue; const px = -b + ((j + 0.5 + (i % 2) * 0.35 + 0.3 * (r() - 0.5)) * 2 * b) / m, pz = z0 + (i + 0.5 + 0.3 * (r() - 0.5)) * 0.72; K.prisma(px, 0.005, pz, 0.36 + 0.13 * r(), 0.33 + 0.1 * r(), 0.045, 5 + Math.floor(r() * 3), K.ton(F, 0.18), P.bl, { d: r() * 6, zeit: u * 3 }); } return; }
  const n = Math.ceil((z1 - z0) / 0.7), m = Math.max(2, Math.round((2 * b) / 0.78)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const u = i / n; if (r() < u * u * 0.7) continue; const px = x - b + ((j + 0.5 + (i % 2) * 0.35 + 0.3 * (r() - 0.5)) * 2 * b) / m, pz = z0 + (i + 0.5 + 0.3 * (r() - 0.5)) * 0.7, mi = Math.exp(-(((px - x) / (b * 0.62)) ** 2)); platte(K, px, 0.018 + 0.02 * r() - 0.03 * u, pz, 0.35 + 0.11 * r(), 5 + Math.floor(r() * 3), 0.12, K.ton(F, 0.16), P.bl, { d: r() * 6, zeit: u * 3, streck: 0.85 + 0.4 * r(), abr: 0.75 * mi * (1 - 0.5 * u) }); } }

/** Eine Schwelle aus einem Stück quer durch eine Öffnung von −b/2 bis b/2: Räder und Füße haben sie ausgehöhlt */
export function schwelle(K, b, z, tief, f, l, y = 0.105) { if (K.weit) return;
  K.neu(0, y, z, 0.6); const n = 18, alt = K.abr, w = (x) => Math.exp(-(((Math.abs(x) - 0.52) / 0.26) ** 2)) * 0.8 + 0.55 * Math.exp(-((x / 0.95) ** 2)), h = (x) => y - 0.055 * Math.min(1, w(x)), Z = [z + tief / 2, z + tief / 2 - 0.05, z - tief / 2 + 0.05, z - tief / 2], e = K.p.length / 3, F = K.ton(f, 0.05); for (let i = 0; i <= n; i++) { const x = -b / 2 + (i / n) * b, nx = (h(x - 0.05) - h(x + 0.05)) / 0.1; K.abr = Math.min(1, w(x)); [[Z[0], -0.22, 0, 1], [Z[0], h(x) - 0.03, 0.3, 0.95], [Z[1], h(x), 1, 0.25], [Z[2], h(x), 1, -0.25], [Z[3], h(x) - 0.03, 0.3, -0.95], [Z[3], -0.22, 0, -1]].forEach(([q, v, ny, nz]) => { const L = Math.hypot(nx * ny, ny, nz); K.ecke(x, v, q, (nx * ny) / L, ny / L, nz / L, F, l, RUND, 1, 1); }); } K.abr = alt;
  for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) { const a = e + i * 6 + j, c = a + 6; K.i.push(a, c, c + 1, a, c + 1, a + 1); }
}

/** Ein Prellstein an der Ecke eines Tors, von Radnaben poliert */
export function prellstein(K, x, z, f, l) { if (K.weit) return; const alt = K.abr; f = f.map((v) => v * 0.62); K.abr = 0.3; K.prisma(x, 0.2, z, 0.34, 0.29, 0.26, 9, K.ton(f, 0.08), l, { deckel: false }); K.abr = 0.5; K.prisma(x, 0.56, z, 0.29, 0.17, 0.11, 9, K.ton(f, 0.08), l, { neu: false, deckel: false }); K.prisma(x, 0.7, z, 0.17, 0.03, 0.035, 9, K.ton(f, 0.08), l, { neu: false }); K.abr = alt; }

/** Ein Büschel Gras oder Kraut bei (x, z). F: Farbe, h: Höhe, n: Halme */
export function bueschel(K, x, y, z, F, h, n = 8, breit = 0.12) { if (K.weit) return; const R = K.rnd; for (let i = 0; i < n; i++) { const a = R() * 2 * PI, q = breit * Math.sqrt(R()), bx = x + Math.sin(a) * q, bz = z + Math.cos(a) * q, H = h * (0.55 + 0.6 * R()), n2 = a + (R() - 0.5) * 1.4, wx = Math.cos(a) * 0.013 * (0.7 + h), wz = -Math.sin(a) * 0.013 * (0.7 + h), k = 0.3 + 0.5 * R(), c = F.map((v) => v * (0.75 + 0.5 * R())), mx = bx + Math.sin(n2) * H * k * 0.35, mz = bz + Math.cos(n2) * H * k * 0.35, tx = bx + Math.sin(n2) * H * k, tz = bz + Math.cos(n2) * H * k, e = K.p.length / 3, N = [Math.sin(n2) * -0.35, 0.86, Math.cos(n2) * -0.35], u = c.map((v) => v * 0.55); K.ecke(bx - wx, y - 0.04, bz - wz, ...N, u, FL.laub, BLATT); K.ecke(bx + wx, y - 0.04, bz + wz, ...N, u, FL.laub, BLATT); K.ecke(mx - wx * 0.8, y + H * 0.62, mz - wz * 0.8, ...N, c, FL.laub, BLATT); K.ecke(mx + wx * 0.8, y + H * 0.62, mz + wz * 0.8, ...N, c, FL.laub, BLATT); K.ecke(tx, y + H * (1 - 0.25 * k), tz, ...N, c.map((v) => v * 1.15), FL.laub, BLATT); K.i.push(e, e + 1, e + 3, e, e + 3, e + 2, e + 2, e + 3, e + 4); } }

/** Efeu an einer Wand: Ranken aus einer Wurzel, verzweigt, Blätter in Reihen. O: Fuß, U: Richtung entlang der Wand, N: nach außen, H: Höhe */
export function efeu(K, O, U, N, H, F = [0.05, 0.11, 0.03], dicht = 1) { if (K.weit) return;
  const R = K.rnd, setz = (u, v, d) => [O[0] + U[0] * u + N[0] * d, O[1] + v, O[2] + U[1] * u + N[1] * d], W = [[0, 0, PI / 2, H * 0.4, 0]]; K.neu(O[0], O[1] + H * 0.5, O[2], 6); let blaetter = 0;
  while (W.length && blaetter < 420 * dicht) { let [u, v, a, l, t] = W.pop(); const s = 0.16, m = Math.ceil(l / s); let p = setz(u, v, 0.02); for (let i = 0; i < m; i++) { a += (R() - 0.5) * 0.7 + 0.09 * (PI / 2 - a); u += Math.cos(a) * s; v += Math.sin(a) * s; if (v > H || v < 0.02 || Math.abs(u) > H * 0.55) break; const q = setz(u, v, 0.025); if (t < 2) K.balken(p, q, 0.013 / (t + 1), 0.011 / (t + 1), [0.16, 0.11, 0.07], FL.wurzel, { neu: false }); p = q; if (t < 3 && R() < 0.34) W.push([u, v, a + (R() < 0.5 ? 1 : -1) * (0.5 + 0.6 * R()), l * (0.45 + 0.3 * R()), t + 1]);
    for (let k = 0; k < 3; k++) { const b = 0.045 + 0.05 * R(), du = u + (R() - 0.5) * 0.17, dv = v + (R() - 0.5) * 0.17, d = 0.045 + 0.05 * R(), w = -PI / 2 + (R() - 0.5) * 1.5, ck = 0.35 * (R() - 0.5), c = F.map((x) => x * (0.7 + 0.75 * R())), M = setz(du, dv, d), S = [Math.cos(w), Math.sin(w)], Q = [-S[1], S[0]], nx = N[0] + U[0] * ck, nz = N[1] + U[1] * ck, ny = 0.38, nl = Math.hypot(nx, ny, nz), e = K.p.length / 3, pt = (i, j, h) => [M[0] + U[0] * (S[0] * i + Q[0] * j) * b + N[0] * h * b, M[1] + (S[1] * i + Q[1] * j) * b, M[2] + U[1] * (S[0] * i + Q[0] * j) * b + N[1] * h * b]; for (const [i, j, h, hell] of [[-0.75, 0, 0, 0.8], [0, 0.85, 0.12, 1], [1.05, 0, -0.18, 1.1], [0, -0.85, 0.12, 1]]) K.ecke(...pt(i, j, h), nx / nl, ny / nl, nz / nl, c.map((x) => x * hell), FL.laub, BLATT); K.i.push(e, e + 1, e + 2, e, e + 2, e + 3); blaetter++; } } }
}

/** Wo Mauern den Boden berühren: Strecken { x, z, nx, nz } im Abstand schritt, nur außen, Türen ausgespart */
function saum(K, schritt) {
  const L = [], F = K.fest.filter((f) => (f.t === 'w' || f.t === 'r') && f.y0 <= 0.06 && f.y1 > 0.7 && !f.leer); if (!F.length) return L; let mx = 0, mz = 0; for (const f of F) { mx += f.t === 'w' ? (f.x0 + f.x1) / 2 : f.x; mz += f.t === 'w' ? (f.z0 + f.z1) / 2 : f.z; } mx /= F.length; mz /= F.length;
  const drin = (x, z, ich) => F.some((f) => { if (f === ich) return false; if (f.t === 'r') return Math.hypot(x - f.x, z - f.z) < f.r + 0.02; const ux = f.x1 - f.x0, uz = f.z1 - f.z0, l = Math.hypot(ux, uz) || 1, t = ((x - f.x0) * ux + (z - f.z0) * uz) / l; return t > -0.1 && t < l + 0.1 && Math.abs(((x - f.x0) * uz - (z - f.z0) * ux) / l) < f.d + 0.02; });
  for (const f of F) { const tuer = (s) => (f.L || []).some((o) => o[2] < 0.35 && Math.abs(s - o[0]) < o[1] + 0.35); if (f.t === 'w') { const ux = f.x1 - f.x0, uz = f.z1 - f.z0, l = Math.hypot(ux, uz); if (l < 0.5) continue; const a = ux / l, b = uz / l, cx = (f.x0 + f.x1) / 2 - mx, cz = (f.z0 + f.z1) / 2 - mz, s = b * cx - a * cz >= 0 ? 1 : -1, nx = b * s, nz = -a * s, n = Math.max(1, Math.round(l / schritt)); for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n) * l; if (tuer(t)) continue; const x = f.x0 + a * t + nx * f.d, z = f.z0 + b * t + nz * f.d; if (!drin(x + nx * 0.25, z + nz * 0.25, f)) L.push({ x, z, nx, nz, l: l / n, f }); } }
    else { const n = Math.max(6, Math.round((2 * PI * f.r) / schritt)); for (let i = 0; i < n; i++) { const w = (i / n) * 2 * PI; if ((f.L || []).some((o) => o[2] < 0.35 && Math.abs(Math.atan2(Math.sin(w - o[0]), Math.cos(w - o[0]))) < o[1] + 0.35 / f.r)) continue; const nx = Math.sin(w), nz = Math.cos(w), x = f.x + nx * f.r, z = f.z + nz * f.r; if (!drin(x + nx * 0.25, z + nz * 0.25, f)) L.push({ x, z, nx, nz, l: (2 * PI * f.r) / n, f }); } } } return L;
}

/**
 * Verzahnt ein fertiges Bauwerk mit seinem Boden. o: { stein: Farbe, l: Oberfläche, gras: { f, art } | null, frei: [[x, z, r] …] bleibt frei, efeu: 0 … 1 }
 * Kommt nach allem anderen; der Schatten in den Ecken wird danach für alles gemeinsam gerechnet.
 */
export function verankere(K, { stein, l = FL.bruch, gras = null, frei = [], ranken = 0.5 } = {}) {
  if (K.fein < 0.75) return; const alt = [K.V, K.verfall]; K.V = []; K.verfall = 0; const R = K.rnd, S = saum(K, 0.62).filter((q) => !frei.some((f) => Math.hypot(q.x - f[0], q.z - f[1]) < f[2])); if (S.length > 900) { K.V = alt[0]; K.verfall = alt[1]; return; }
  // Erde: an der Mauer angeweht und dunkel, nach außen in den Boden laufend
  K.abschnitt(0); const E = gras?.art === 'sand' ? gras.f.map((v) => v * 0.8) : gras && gras.art === 'gras' ? [0.105, 0.078, 0.05].map((v, i) => v * 0.55 + gras.f[i] * 0.4) : [0.105, 0.078, 0.05]; for (const q of S) { K.neu(q.x, 0, q.z, 0.4); const tx = -q.nz, tz = q.nx, h = q.l / 2 + 0.05, e = K.p.length / 3; for (const s of [-1, 0, 1]) { const X = q.x + tx * h * s, Z = q.z + tz * h * s, v = Math.sin(X * 1.9 + Z * 2.7) * 0.5 + 0.5, w = Math.sin(X * 3.3 - Z * 1.4) * 0.5 + 0.5; for (const [d, y, g] of [[-0.06, 0.1 + 0.09 * v, 0.62], [0.14 + 0.08 * w, 0.045 + 0.035 * v, 0.85], [0.34 + 0.24 * v, -0.06, 1]]) K.ecke(X + q.nx * d, y, Z + q.nz * d, q.nx * 0.28, 0.96, q.nz * 0.28, E.map((c, i) => (gras && gras.art !== 'sand' ? c * (1 - 0.55 * (g > 0.9 ? 1 : 0)) + gras.f[i] * 0.55 * (g > 0.9 ? 1 : 0) : c) * (g > 0.9 ? 1 : g)), FL.erde); } for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const a = e + i * 3 + j, b = a + 3; K.i.push(a, b, b + 1, a, b + 1, a + 1); } }
  // Fundamentsteine: große sitzen an den Ecken, kleine sind herausgebrochen und halb versunken
  for (const q of S) { if (R() < 0.36) continue; const gr = 0.13 + 0.17 * R() ** 1.6, tx = -q.nz, tz = q.nx, s = (R() - 0.5) * q.l, d = gr * (0.15 + 0.7 * R()); K.stein(q.x + tx * s + q.nx * d, gr * (0.16 + 0.3 * R()) - 0.03, q.z + tz * s + q.nz * d, gr * (0.9 + 0.7 * R()), gr * (0.5 + 0.35 * R()), gr * (0.7 + 0.4 * R()), K.ton(stein.map((v) => v * 0.8), 0.2), l, { d: Math.atan2(q.nx, q.nz) + (R() - 0.5) * 0.9, neig: (R() - 0.5) * 0.4, kipp: (R() - 0.5) * 0.4, oben: 0.82, zeit: 0.3 }); }
  if (gras && gras.art !== 'sand' && gras.art !== 'kahl') { // Gras und Kraut in den Winkeln, wo niemand geht
    const g = gras.f, n = Math.min(420, Math.round(S.length * 1.7)); for (let i = 0; i < n; i++) { const q = S[Math.floor(R() * S.length)], d = 0.08 + 0.55 * R() ** 1.3, s = (R() - 0.5) * q.l, x = q.x - q.nz * s + q.nx * d, z = q.z + q.nx * s + q.nz * d; if (i % 4 === 0) K.neu(x, 0, z, 6); bueschel(K, x, 0, z, g, 0.14 + 0.3 * R() * (1 - 0.6 * d), 5 + Math.floor(4 * R())); }
    // Efeu dort, wo die Mauer hoch genug und der Sonne abgewandt ist
    const W = S.filter((q) => q.f.y1 > 2.6 && q.nz < 0.55 && !(q.f.L || []).some((o) => o[2] < 2.2)); for (let i = 0; i < Math.round(3 * ranken) && W.length; i++) { const q = W[Math.floor(R() * W.length)]; efeu(K, [q.x, 0, q.z], [-q.nz, q.nx], [q.nx, q.nz], Math.min(q.f.y1 * 0.85, 2.2 + 2.6 * R()), [0.045, 0.1, 0.028], 0.75); }
  }
  K.V = alt[0]; K.verfall = alt[1];
}
