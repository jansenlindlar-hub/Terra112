// Verfahren: was man mit einer Form tun kann, unabhängig davon, woher sie stammt.
//
// Ein Tor liefert ein Bogenprofil, ein Blatt die Art, wie sich Kanäle verzweigen, eine Muschel das Wachstum einer Wendeltreppe.
// Hier stehen die Handgriffe dafür: ein Profil an eine Kurve anpassen, verzweigen, verjüngen, schichten, aushöhlen, im Takt
// wiederholen, auf eine gekrümmte Fläche setzen. Und die Übergänge, ohne die alles nur aufeinandergestellt wäre: Sockel, Wulst,
// Lager, Sehne. Bausteine (bausteine.js) und Siedler (siedeln.js) bauen damit; GENESIS lernt, welche Verbindung sich bewährt
// (regelwerk.js).
//
// Läuft im Rechenfaden. S: Stift (plan.js), Meter im jeweiligen Maß.

const PI = Math.PI, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), lang = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

/** Profile aus fertigen Dingen, auf Breite 1 gebracht: [[x, y] …] */
export const PROFIL = {
  /** Der Bogen eines Burgtors: von Kämpfer zu Kämpfer; spitz: gotisch */
  torbogen: (n = 12, spitz = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = PI * (1 - i / n), c = Math.cos(a), s = Math.sin(a); return spitz ? [0.5 * Math.sign(c) * (1 - s * s), 0.75 * s] : [0.5 * c, 0.5 * s]; }),
  /** Der Hut eines Pilzes, von der Mitte zum Rand und darunter zurück */
  pilzhut: (n = 9) => [...Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * PI * 0.53; return [0.5 * Math.sin(a), 0.36 * Math.cos(a) ** 0.8 || 0]; }).map(([x, y]) => [x, Number.isFinite(y) ? y : 0]), [0.47, -0.045], [0.4, -0.01]],
  /** Gesims: springt vor und wirft das Wasser ab */
  karnies: () => [[0, 0], [0.32, 0.04], [0.36, 0.22], [0.62, 0.4], [0.94, 0.52], [1, 0.62], [1, 0.86], [0.94, 0.92], [0, 1]],
};
/** Muschel: Windungen, die mit jedem Umlauf im gleichen Verhältnis wachsen. @returns [{ a, r, y, w: Wachstum }] */
export const muschel = (n, { r0 = 1, jeUmlauf = 1.6, umlaeufe = 2, h = 2 } = {}) => Array.from({ length: n }, (_, i) => { const u = (i / (n - 1)) * umlaeufe, w = jeUmlauf ** u; return { a: u * 2 * PI, r: r0 * w, y: (h * (w - 1)) / (jeUmlauf ** umlaeufe - 1), w }; });

/** Ein Weg, gleichmäßig unterteilt. @returns [{ p, t: Richtung, s: Weg bis hier }] */
export function entlang(W, schritt) { const o = []; let rest = 0, s = 0; for (let i = 0; i < W.length - 1; i++) { const a = W[i], b = W[i + 1], l = lang(a, b); if (l < 1e-6) continue; const t = a.map((v, k) => (b[k] - v) / l); let q = rest; while (q <= l) { o.push({ p: a.map((v, k) => v + t[k] * q), t, s: s + q }); q += schritt; } rest = q - l; s += l; } return o; }

/**
 * Verzweigen wie Blattadern: Jedes Ziel schließt sich dort an, wo der Weg zur Wurzel am kürzesten wird; wo viele zusammenlaufen, wird der
 * Kanal breit. @returns Strecken [{ a, b, n: wie viele Ziele daran hängen }]
 */
export function adern(wurzel, ziele, { hoehe = null, schritt = 0.6 } = {}) {
  const K = [{ p: wurzel, v: -1, n: 0, d: 0 }], Z = ziele.slice().sort((a, b) => lang(a, wurzel) - lang(b, wurzel)); for (const z of Z) { let best = 0, bk = 1e9; K.forEach((q, i) => { const l = lang(q.p, z) + 0.45 * q.d; if (l < bk) { bk = l; best = i; } }); const a = K[best], l = lang(a.p, z), n = Math.max(1, Math.ceil(l / schritt)); let v = best; for (let i = 1; i <= n; i++) { const t = i / n, b = Math.sin(t * PI) * 0.09 * l * (best % 2 ? 1 : -1), dx = (z[0] - a.p[0]) / l, dz = (z[2] - a.p[2]) / l, p = [a.p[0] + (z[0] - a.p[0]) * t - dz * b, 0, a.p[2] + (z[2] - a.p[2]) * t + dx * b]; p[1] = hoehe ? hoehe(p[0], p[2]) : a.p[1] + (z[1] - a.p[1]) * t; K.push({ p, v, n: 0, d: K[v].d + l / n }); v = K.length - 1; } for (let i = v; i >= 0; i = K[i].v) K[i].n++; }
  return K.slice(1).map((q) => ({ a: K[q.v].p, b: q.p, n: q.n }));
}
/** Größen im gemeinsamen Takt: groß, klein, klein, groß … leicht gestört, damit es gewachsen wirkt */
export const takt = (n, muster, rnd, stoerung = 0.08) => Array.from({ length: n }, (_, i) => muster[i % muster.length] * (1 + (rnd() - 0.5) * 2 * stoerung));
/** Vieleck, gleichmäßig oder leicht gestört. @returns [[x, z] …] gegen den Uhrzeigersinn von oben */
export const vieleck = (n, r, { rnd = null, streck = 1, dreh = 0 } = {}) => Array.from({ length: n }, (_, i) => { const a = dreh + (i / n) * 2 * PI, q = r * (rnd ? 0.94 + 0.12 * rnd() : 1); return [Math.sin(a) * q * streck, Math.cos(a) * q]; });
export const rechteck = (w, t) => [[-w / 2, t / 2], [w / 2, t / 2], [w / 2, -t / 2], [-w / 2, -t / 2]];

// ─────────────────────────────────────────────────────────────── Übergänge ──

/**
 * Sockel: eine Mauer aus Lagen, deren Fuß jeder Krümmung folgt. U: Umriss [[x, z] …], oben: Höhe der Krone, boden(x, z): Fläche darunter.
 * Jede Lage beginnt dort, wo die Fläche sie freigibt; darum steckt nichts in der Luft und nichts verschwindet halb im Berg.
 * @returns wie tief die Mauer an der tiefsten Stelle reicht
 */
export function sockel(S, U, oben, boden, stoff, { lage = 0.34, stein = 0.62, dick = 0.36, krone = null, zeit = 0 } = {}) {
  let tiefst = oben; const n = U.length; for (let e = 0; e < n; e++) { const [ax, az] = U[e], [bx, bz] = U[(e + 1) % n], l = Math.hypot(bx - ax, bz - az); if (l < 0.05) continue; const ux = (bx - ax) / l, uz = (bz - az) / l, d = (Math.atan2(-uz, ux) * 180) / PI, k = Math.max(1, Math.round(l / stein)); let fuss = 1e9; for (let i = 0; i <= 4; i++) fuss = Math.min(fuss, boden(ax + (bx - ax) * (i / 4), az + (bz - az) * (i / 4))); tiefst = Math.min(tiefst, fuss); const m = klemm(Math.ceil((oben - fuss + 0.12) / lage), 1, 14); if (S.fern) { const h = oben - fuss + 0.15; S.q((ax + bx) / 2, oben - h, (az + bz) / 2, l, h, dick, stoff, { d: [0, d, 0], frei: 1 }); continue; }
    for (let j = 0; j < m; j++) for (let i = -(j % 2) * 0.5; i < k; i++) { const s0 = klemm(i / k, 0, 1) * l, s1 = klemm((i + 1) / k, 0, 1) * l; if (s1 - s0 < 0.06) continue; const s = (s0 + s1) / 2, x = ax + ux * s, z = az + uz * s, y1 = oben - j * lage, y0 = boden(x, z) - 0.1; if (y1 < y0 + 0.05) continue; const h = Math.min(lage, y1 - y0), D = dick * (1 + 0.05 * j) + 0.05 * S.rnd(); if (i > 0 && i < k - 1 && j > 0) S.stirn(x, y1 - h, z, s1 - s0 - 0.004, h - 0.004, D / 2, stoff, d); else S.q(x, y1 - h, z, s1 - s0 - 0.008, h - 0.006, D, stoff, { d: [0, d, 0], frei: 1 }); } }
  if (krone) for (let e = 0; e < n; e++) { const [ax, az] = U[e], [bx, bz] = U[(e + 1) % n], l = Math.hypot(bx - ax, bz - az), k = Math.max(1, Math.round(l / 0.8)), d = (Math.atan2(-(bz - az), bx - ax) * 180) / PI; for (let i = 0; i < (S.fern ? 1 : k); i++) { const t = S.fern ? 0.5 : (i + 0.5) / k; S.q(ax + (bx - ax) * t, oben - 0.02, az + (bz - az) * t, S.fern ? l : l / k - 0.01, 0.1, dick + 0.12, krone, { d: [0, d, 0], frei: 1 }); } } void zeit; return tiefst;
}
/** Wulst: ein gewachsener Rand, der etwas Gesetztes umschließt, wie Rinde einen Draht. U: Umriss, r: Dicke */
export function wulst(S, U, boden, r, stoff, { offen = null } = {}) { const n = U.length, k = S.fern ? 1 : 3, W = []; for (let e = 0; e <= n; e++) for (let i = 0; i < (e === n ? 1 : k); i++) { const a = U[e % n], b = U[(e + 1) % n], t = i / k, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; if (offen && offen(x, z)) { if (W.length > 1) S.r(W.splice(0), r, r * 0.7, stoff); else W.length = 0; continue; } W.push([x, boden(x, z) + r * 0.15 + 0.12 * r * Math.sin(e * 2.1 + i), z]); } if (W.length > 1) S.r(W, r, r, stoff); }
/**
 * Lager: eine Pfanne aus Eisen, darin eine Kugel, daran Blattfedern. Hier darf sich etwas drehen, ohne dass es reißt. Zeigt nach unten.
 * r: Halbmesser der Kugel
 */
export function lager(S, x, y, z, r, { feder = true, stoff = 'eisen' } = {}) { S.w(x, y + r * 0.35, z, r * 1.5, r * 1.15, r * 0.8, stoff, { frei: 1 }); S.k(x, y, z, r, 'metall:#7a7468'); if (S.fern) return; S.o(x, y + r * 0.35, z, r * 1.42, r * 0.17, stoff); for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI; S.k(x + Math.sin(a) * r * 1.42, y + r * 0.78, z + Math.cos(a) * r * 1.42, r * 0.15, stoff); } if (feder) for (const e of [-1, 1]) for (let i = 0; i < 3; i++) S.r([[x, y + r * (1.25 + 0.16 * i), z + e * r * 0.2], [x, y + r * (1.02 + 0.16 * i), z + e * r * (1.5 - 0.3 * i)], [x, y + r * (1.2 + 0.16 * i), z + e * r * (2.5 - 0.55 * i)]], r * 0.11, r * 0.1, stoff); }
/** Sehne: ein Zugband, das zwei Teile elastisch zusammenhält; in der Mitte dicker, an den Enden aufgefächert */
export function sehne(S, a, b, r, stoff = 'leder:#7a5638', faeden = 3) { const u = b.map((v, i) => v - a[i]), l = Math.hypot(...u) || 1, q = Math.abs(u[1] / l) > 0.8 ? [1, 0, 0] : [u[2] / l, 0, -u[0] / l]; for (let i = 0; i < (S.fern ? 1 : faeden); i++) { const w = faeden > 1 ? i / (faeden - 1) - 0.5 : 0, m = a.map((v, k) => v + u[k] * 0.5 + q[k] * w * r * 0.7); S.r([a.map((v, k) => v + q[k] * w * r * 3.2), m, b.map((v, k) => v + q[k] * w * r * 3.2)], r * 0.55, r * 0.5, stoff, { bauch: r * 0.25 }); } }

/**
 * Laub aus Blättern: um dunkle Kerne K [[x, y, z, r] …] stehen kleine Zweige mit je fünf Blättern. Was in einem anderen Kern steckt,
 * bleibt weg. Aus der Ferne genügen die Kerne. dicht: Zweige je Fläche, blatt: Länge eines Blatts in Metern
 */
export function laubwerk(S, K, stoff, { dicht = 1, blatt = 0.3, zwei = null } = {}) {
  const [f0, l] = S.st(stoff), f2 = zwei ? S.st(zwei)[0] : f0; for (const [n, [x, y, z, r]] of K.entries()) { const f = n % 4 === 3 ? f2 : f0, t = klemm((r - 0.9) / 3, 0, 1); S.k(x, y, z, S.fern ? [r, r * 0.84, r] : [r * 0.76, r * 0.62, r * 0.76], [f.map((v) => v * (S.fern ? 1 : 0.34 + 0.3 * t)), l, 0], { wild: 0.1, frei: 1, g: 0.3 }); if (S.fern || S.zuViel) continue; const B = blatt * Math.max(1, 1 + (r - 0.9) * 0.55), m = Math.round(klemm((dicht * 11 * r * r) / (B * B), 14, 210)); for (let i = 0; i < m; i++) { const yy = 1 - (2 * (i + 0.5)) / m, w = i * 2.39996 + n, q = Math.sqrt(1 - yy * yy), d = [Math.sin(w) * q + (S.rnd() - 0.5) * 0.3, yy + (S.rnd() - 0.5) * 0.3, Math.cos(w) * q + (S.rnd() - 0.5) * 0.3], L = Math.hypot(...d) || 1; for (let a = 0; a < 3; a++) d[a] /= L; const s = r * (0.74 + 0.32 * Math.sqrt(S.rnd())), p = [x + d[0] * s, y + d[1] * s * 0.84, z + d[2] * s]; if (K.some((o, j) => j !== n && Math.hypot(p[0] - o[0], (p[1] - o[1]) / 0.84, p[2] - o[2]) < o[3] * 0.8)) continue;
    let a = [d[0] + (S.rnd() - 0.5) * 1.1, d[1] * 0.7 - 0.25 + (S.rnd() - 0.5) * 0.7, d[2] + (S.rnd() - 0.5) * 1.1], g = Math.hypot(...a) || 1; a = a.map((v) => v / g); let c = [a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0]]; g = Math.hypot(...c); if (g < 0.05) c = [a[2], 0, -a[0]]; g = Math.hypot(...c) || 1; c = c.map((v) => v / g); S._neu(...p); const h = 0.8 + 0.55 * S.rnd(), ge = S.rnd() < 0.16 ? 1.3 : 1; for (let j = 0; j < 5; j++) { const e = j === 4 ? 0 : j % 2 ? 1 : -1, b = p.map((v, u) => v + a[u] * B * (0.42 * j - 0.6)), v = [0, 1, 2].map((u) => a[u] * (e ? 0.62 : 1) + c[u] * e * 0.8 + (u === 1 ? -0.12 : 0)), k = B * (0.8 + 0.4 * S.rnd()), o = [0, 1, 2].map((u) => c[u] * (e ? 0.55 : 1) - a[u] * e * 0.45), N = [0, 1, 2].map((u) => d[u] * 0.85 + (S.rnd() - 0.5) * 0.35 + (u === 1 ? 0.12 : 0)), F = [f[0] * h * ge, f[1] * h * (0.94 + 0.12 * S.rnd()), f[2] * h], P = [b, b.map((q2, u) => q2 + v[u] * k * 0.45 + o[u] * k * 0.24), b.map((q2, u) => q2 + v[u] * k), b.map((q2, u) => q2 + v[u] * k * 0.45 - o[u] * k * 0.24)], E = P.map((q2) => S._e(...q2, ...N, F, l, 0.6)); S.K.i.push(E[0], E[1], E[2], E[0], E[2], E[3]); } } }
}
/** Palmwedel: eine Rippe mit schmalen Fiedern zu beiden Seiten, die zur Spitze kürzer werden und vom eigenen Gewicht hängen. Von Weitem genügt eine gewölbte Fläche */
function wedel(S, l, n, s) {
  const m = l / 3, R = (v) => [0, m * (1.15 * n * Math.sin(v * 2.3) - 1.75 * v * v * (1.1 - 0.35 * n)), l * v * (1 - 0.1 * v)]; if (S.fern) { S.h((u, v) => { const q = R(v); return [m * (u - 0.5) * 0.95 * Math.sin(Math.min(1, v * 1.3 + 0.1) * PI * 0.8), q[1] - 0.3 * m * Math.abs(u - 0.5), q[2]]; }, s, { n: 2, m: 4 }); return; }
  S.r([0, 0.25, 0.5, 0.75, 1].map(R), 0.045 * m, 0.012 * m, 'gras:#6a8a3a'); const F = l < 2.2 ? 13 : 17; for (let k = 0; k < F; k++) for (const e of [-1, 1]) { const v = 0.1 + 0.9 * ((k + (e > 0 ? 0.5 : 0.2)) / F), q = R(v), g = m * (0.86 * Math.sin(Math.min(1, v * 1.15 + 0.16) * PI * 0.86) * (0.92 + 0.16 * S.rnd()) + 0.07), vor = 0.34 + 0.3 * v, sink = 0.22 + 0.4 * S.rnd() + 0.25 * v; S.h((u, w) => [q[0] + e * g * w, q[1] - sink * g * w * w + 0.05 * m * w, q[2] + vor * g * w + (u - 0.5) * 0.115 * m * (17 / F) * Math.sin(Math.min(1, w * 0.86 + 0.14) * PI)], s, { n: 1, m: 3 }); }
}
/** Krone einer Palme an der Stelle x, y, z: l ist die Länge der Wedel; ein paar alte sind schon gelb */
export function palmkrone(S, x, y, z, l = 3, zahl = 15) { for (let i = 0; i < zahl; i++) { const a = (i / zahl) * 4 * PI + 0.2 * (i % 3), n = 0.2 + 0.4 * (i % 3); S.gr(x, y, z, { d: [0, (a * 180) / PI, 0] }, () => wedel(S, l * (0.85 + 0.27 * S.rnd()), n, i === 4 || i === 11 ? 'laub:#8a7a3a' : i % 2 ? '*laub:#3f7f22' : '*laub:#2f6a1c')); } }
/** Tau: hängt zwischen zwei Punkten durch. sack: wie weit; schwer: Knoten und Wickel an den Enden */
export function tau(S, a, b, r = 0.03, { sack = 0.12, stoff = 'stoff:#8a7450', n = 8 } = {}) { const l = lang(a, b), W = []; for (let i = 0; i <= n; i++) { const t = i / n; W.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sack * l * t * (1 - t), a[2] + (b[2] - a[2]) * t]); } S.r(W, r, r, stoff, { weich: false }); }
/** Etwas, das an einem Punkt hängt und jeder Bewegung des Ganzen verzögert folgt (Glied „haengt“) */
export function haengend(S, x, y, z, f, { weite = 0.07, tempo = 1.5 } = {}) { if (S.fern) { f(); return; } if (S._haengt) { S.imGlied(S._haengt, () => S.an(x, y, z, f)); return; } if (S.nr >= 8) { f(); return; } S.gr(0, 0, 0, { glied: { art: 'haengt', achse: [1, 0, 0.35], weite, tempo } }, () => { S._haengt = S.glied; S.an(x, y, z, f); }); }
