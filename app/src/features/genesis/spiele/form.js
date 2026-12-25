// Ein kleiner Formenbauer für alles, was in den Spielen steht und fährt: Rohre, Kugeln, Schalen, Blätter aus Formeln.
//
// Jeder Punkt trägt Farbe, eigenes Leuchten, die Nummer des Teils, zu dem er gehört (danach richtet sich, welche Bewegung er
// mitmacht), und wie weich er im Fahrtwind flattert. Alles landet in einem einzigen Netz: So kostet ein ganzes Fahrerfeld samt
// Bogen, Lampen und Knospen nur einen Zeichenbefehl. Reine Rechnung, ohne three.js.

const len = (x, y, z) => Math.sqrt(x * x + y * y + z * z);

export class Form {
  constructor() { this.P = []; this.C = []; this.T = []; this.I = []; this.teil = 0; this.lage = null; this.weich = 0; this.gluh = 1; }

  /** Ein Punkt. c: [r, g, b, Leuchten], w: Flattern 0…1. @returns {number} seine Nummer */
  p(x, y, z, c, w = this.weich) { if (this.lage) [x, y, z] = this.lage(x, y, z); this.P.push(x, y, z); this.C.push(c[0], c[1], c[2], (c[3] || 0) * this.gluh); this.T.push(this.teil, w); return this.P.length / 3 - 1; }
  d(a, b, c) { this.I.push(a, b, c); }
  get n() { return this.P.length / 3; }
  get dreiecke() { return this.I.length / 3; }

  /** Führt etwas an einem anderen Ort aus: verschoben, um y gedreht, vergrößert */
  bei(x, y, z, dreh, gross, tu) { const alt = this.lage, c = Math.cos(dreh) * gross, s = Math.sin(dreh) * gross; this.lage = (a, b, q) => { const X = x + a * c + q * s, Y = y + b * gross, Z = z - a * s + q * c; return alt ? alt(X, Y, Z) : [X, Y, Z]; }; tu(this); this.lage = alt; return this; }

  /** Gitter aus einer Formel f(u, v) → [x, y, z], u und v von 0 bis 1. farbe(u, v) → [r, g, b, Leuchten]; ring: v läuft im Kreis */
  flaeche(nu, nv, f, farbe, { ring = false, w = null } = {}) {
    const m = ring ? nv : nv + 1, a = this.n; for (let i = 0; i <= nu; i++) for (let j = 0; j < m; j++) { const u = i / nu, v = j / nv, q = f(u, v); this.p(q[0], q[1], q[2], farbe(u, v), w ? w(u, v) : this.weich); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const p = a + i * m + j, q = a + i * m + ((j + 1) % m), r = p + m, s = q + m; this.d(p, r, q); this.d(q, r, s); } return this;
  }

  /** Rohr durch Stützpunkte Q. R(t) → Dicke, n Ecken, farbe(t, a), quer: [breit, hoch] Verformung des Querschnitts, zu: Enden schließen */
  rohr(Q, R, n, farbe, { quer = null, zu = false, w = null } = {}) {
    const k = Q.length, a0 = this.n; let ux = 0, uy = 1, uz = 0; const r = typeof R === 'function' ? R : () => R; const T = Q.map((_, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(k - 1, i + 1)], l = len(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l]; }); if (Math.abs(T[0][1]) > 0.9) { ux = 0; uy = 0; uz = 1; }
    for (let i = 0; i < k; i++) { const [tx, ty, tz] = T[i], d = ux * tx + uy * ty + uz * tz; ux -= d * tx; uy -= d * ty; uz -= d * tz; const l = len(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l; const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux, t = i / (k - 1), g = r(t), qx = quer ? quer[0] : 1, qy = quer ? quer[1] : 1; for (let j = 0; j < n; j++) { const a = (j / n) * 6.283185, c = Math.cos(a) * g * qy, s = Math.sin(a) * g * qx; this.p(Q[i][0] + ux * c + vx * s, Q[i][1] + uy * c + vy * s, Q[i][2] + uz * c + vz * s, farbe(t, j / n), w ? w(t) : this.weich); } }
    for (let i = 0; i < k - 1; i++) for (let j = 0; j < n; j++) { const p = a0 + i * n + j, q = a0 + i * n + ((j + 1) % n); this.d(p, q, p + n); this.d(q, q + n, p + n); }
    if (zu) for (const e of [0, k - 1]) { const m = this.p(Q[e][0], Q[e][1], Q[e][2], farbe(e / (k - 1), 0), w ? w(e / (k - 1)) : this.weich), o = a0 + e * n; for (let j = 0; j < n; j++) { const p = o + j, q = o + ((j + 1) % n); if (e) this.d(m, p, q); else this.d(m, q, p); } } return this;
  }

  /** Drehkörper: Profil [[Radius, Höhe]…] um die senkrechte Achse */
  dreh(prof, n, farbe, { sx = 1, sz = 1, x = 0, y = 0, z = 0, w = null } = {}) { const m = prof.length - 1; return this.flaeche(m, n, (u, v) => { const [r, h] = prof[Math.round(u * m)], a = v * 6.283185; return [x + Math.cos(a) * r * sx, y + h, z + Math.sin(a) * r * sz]; }, farbe, { ring: true, w }); }
  kugel(x, y, z, rx, ry, rz, nu, nv, farbe) { return this.flaeche(nu, nv, (u, v) => { const b = (0.5 - u) * Math.PI, a = v * 6.283185, c = Math.cos(b); return [x + Math.cos(a) * c * rx, y + Math.sin(b) * ry, z + Math.sin(a) * c * rz]; }, farbe, { ring: true }); }

  /** Normalen aus den Flächen; Punkte am selben Ort bekommen dieselbe, wenn sie zum selben Teil gehören (weiche Nähte) */
  fertig() {
    const { P, I } = this, n = this.n, N = new Float32Array(n * 3), naht = new Map(), wo = new Int32Array(n); for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 900)},${Math.round(P[i * 3 + 1] * 900)},${Math.round(P[i * 3 + 2] * 900)},${this.T[i * 2]}`; let j = naht.get(k); if (j === undefined) naht.set(k, (j = i)); wo[i] = j; }
    for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ex = P[b] - P[a], ey = P[b + 1] - P[a + 1], ez = P[b + 2] - P[a + 2], fx = P[c] - P[a], fy = P[c + 1] - P[a + 1], fz = P[c + 2] - P[a + 2], x = ey * fz - ez * fy, y = ez * fx - ex * fz, z = ex * fy - ey * fx; for (const q of [a, b, c]) { const m = wo[q / 3] * 3; N[m] += x; N[m + 1] += y; N[m + 2] += z; } }
    for (let i = 0; i < n; i++) { const m = wo[i] * 3, l = len(N[m], N[m + 1], N[m + 2]) || 1; if (wo[i] === i) { N[m] /= l; N[m + 1] /= l; N[m + 2] /= l; } else { N[i * 3] = N[m]; N[i * 3 + 1] = N[m + 1]; N[i * 3 + 2] = N[m + 2]; } }
    return { position: new Float32Array(P), normal: N, farbe: new Float32Array(this.C), teil: new Float32Array(this.T), index: n < 65536 ? new Uint16Array(I) : new Uint32Array(I) };
  }

  /** Ein fertiges Netz (Bewohner) hineinnehmen. f(x, y, z) → [x, y, z, Flattern] verformt es, farbe(r, g, b) → [r, g, b, Leuchten] */
  nimm({ position: P, color: C, index: X }, f, farbe, teiler = 255) { const a = this.n; for (let i = 0; i < P.length; i += 3) { const q = f(P[i], P[i + 1], P[i + 2]); this.p(q[0], q[1], q[2], farbe(C[i] / teiler, C[i + 1] / teiler, C[i + 2] / teiler), q[3] || 0); } for (let i = 0; i < X.length; i++) this.I.push(a + X[i]); return this; }
}
