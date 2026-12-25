// Das Gerüst eines Wesens: aus einem Bauplan (bauplan.js) wird eine Handvoll Ketten.
//
// Alles, was sich bewegt, ist eine Kette aus Knoten: Rückgrat, Hals mit Kopf, Arme, Beine, Flügel, Schweif, Ohren, Fühler und die
// Säume von Kleidern. Das Netz (wesen_netz.js) hängt jede Ecke an eine Stelle einer Kette, die Bewegung (wesen_bewegung.js)
// verschiebt nur die Knoten. So kommen dreißigtausend Dreiecke mit rund hundert bewegten Punkten aus.
//
// Achsen: x zur linken Seite des Wesens, y nach oben, z nach vorn. Jeder Knoten trägt eine Richtung N (Bauch- oder Innenseite: beim
// aufrechten Rumpf vorn, beim liegenden unten, beim Fangarm die Saugnäpfe) und daraus B = T × N; T zeigt die Kette entlang.

export const TAU = Math.PI * 2, PI = Math.PI, KNOTEN_MAX = 320;
export const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), mix = (a, b, x) => a + (b - a) * x, glatt = (a, b, x) => { const q = klemm((x - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); };
/** Glatte Kurve durch gleichmäßig verteilte Stützwerte, nie unter null */
export const kurve = (P, t) => { const n = P.length - 1, q = klemm(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(q)), f = q - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n, i + 2)]; return Math.max(0, 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f)); };

/** Ort, Richtungen, Dicke und Licht an der Stelle q (in Knoten) einer Kette. out: C(0–2) T(3–5) N(6–8) B(9–11) Dicke(12) Licht(13). Dieselbe Rechnung steht im Shader (wesen_haut.js). */
export function rahmen(X, N, D, L, o, n, q, out) {
  q = klemm(q, 0, n - 1); const i = Math.min(n - 2, Math.floor(q)), f = q - i, b = (o + i) * 3, c = b + 3, f2 = f * f, f3 = f2 * f, h0 = 2 * f3 - 3 * f2 + 1, h1 = f3 - 2 * f2 + f, h2 = 3 * f2 - 2 * f3, h3 = f3 - f2, d0 = 6 * f2 - 6 * f, d1 = 3 * f2 - 4 * f + 1, d3 = 3 * f2 - 2 * f; let l = 0;
  for (let e = 0; e < 3; e++) { const p = X[b + e], r = X[c + e], a = i > 0 ? X[b - 3 + e] : 2 * p - r, d = i < n - 2 ? X[c + 3 + e] : 2 * r - p, m0 = 0.5 * (r - a), m1 = 0.5 * (d - p); out[e] = h0 * p + h1 * m0 + h2 * r + h3 * m1; const t = d0 * (p - r) + d1 * m0 + d3 * m1; out[3 + e] = t; l += t * t; }
  l = 1 / Math.sqrt(l || 1); const tx = (out[3] *= l), ty = (out[4] *= l), tz = (out[5] *= l); let nx = mix(N[b], N[c], f), ny = mix(N[b + 1], N[c + 1], f), nz = mix(N[b + 2], N[c + 2], f); const s = nx * tx + ny * ty + nz * tz; nx -= s * tx; ny -= s * ty; nz -= s * tz; l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); nx *= l; ny *= l; nz *= l;
  out[6] = nx; out[7] = ny; out[8] = nz; out[9] = ty * nz - tz * ny; out[10] = tz * nx - tx * nz; out[11] = tx * ny - ty * nx; out[12] = mix(D[o + i], D[o + i + 1], f); out[13] = L ? mix(L[o + i], L[o + i + 1], f) : 0; return out;
}

// ─────────────────────────────────────────────────────── Dicke der Ketten ──

/** Rundet die Enden: an der Stelle u (0…1) einer Kette der Länge L mit Endhalbmessern a und b */
const kappe = (u, L, a, b) => { const ca = Math.min(0.34, (a * 1.02) / L), cb = Math.min(0.34, (b * 1.02) / L); let k = 1; if (ca > 1e-4 && u < ca) { const q = 1 - u / ca; k *= Math.sqrt(Math.max(0, 1 - q * q)); } if (cb > 1e-4 && u > 1 - cb) { const q = 1 - (1 - u) / cb; k *= Math.sqrt(Math.max(0, 1 - q * q)); } return k; };

/** Halbachsen eines Glieds an der Stelle u: [quer zur Innenseite, entlang der Fläche] */
function gliedDicke(g, L) {
  const e = g.dick * g.spitz, breit = 2 - g.flach, ende = g.ende, kugel = g.rolle === 'bein' || g.rolle === 'arm' ? glatt(0.5, 0.75, g.steif) * g.dick * 1.05 : 0; return (u) => {      // knöcherne Glieder beginnen rund wie ein Gelenkkopf
    const v = 1 - u, m = 1 + g.muskel * (0.55 * Math.sin(PI * klemm(u * 1.75, 0, 1)) - 0.12); let r = (e + (g.dick - e) * v ** 1.12) * m, x = r * g.flach, y = r * breit;
    if (ende === 'pfote' || ende === 'finger') { const q = glatt(0.84, 0.95, u); r *= 1 + 0.55 * q; x = r * mix(g.flach, 0.8, q); y = r * mix(breit, 1.15, q); } else if (ende === 'huf') { const q = glatt(0.88, 0.91, u); x *= 1 + 0.3 * q; y *= 1 + 0.3 * q; } else if (ende === 'faecher') { const q = glatt(0.62, 0.93, u); x *= 1 - 0.55 * q; y = y * (1 - q) + (g.dick * 1.1 + L * 0.075) * q; } else if (ende === 'quaste') { const q = glatt(0.7, 0.86, u) * (1 - 0.75 * glatt(0.88, 1, u)); x += g.dick * 0.75 * q; y += g.dick * 0.75 * q; } else if (ende === 'knopf') { const q = Math.sqrt(Math.max(0, 1 - ((u - 0.955) / 0.045) ** 2)); x = Math.max(x * (1 - glatt(0.9, 1, u) * 0.5), g.dick * 0.5 * q); y = Math.max(y * (1 - glatt(0.9, 1, u) * 0.5), g.dick * 0.5 * q); }
    if (g.flach < 0.45) y *= Math.sqrt(Math.max(0, 1 - u ** 7)) * (1 + 0.18 * g.saum * Math.sin(u * 26));       // Bänder laufen rund aus und wellen sich am Rand
    const k = ende === 'huf' ? (u > 0.995 ? 0 : 1) * kappe(u, L, kugel, 0) : kappe(u, L, kugel, Math.max(e, ende === 'pfote' || ende === 'finger' ? e * 1.4 : ende === 'faecher' ? L * 0.05 : 0.004)); return [x * k, y * k];
  };
}

// ───────────────────────────────────────────────────────────────── Aufbau ──

/** Zwischenrechnungen in Ruhelage: Achse einer Kette in der Ebene aus oben (y) und vorn (z) */
const ruheAchse = (k, t) => { const q = klemm(t, 0, 1) * (k.n - 1), i = Math.min(k.n - 2, Math.floor(q)), f = q - i; return [mix(k.ry[i], k.ry[i + 1], f), mix(k.rz[i], k.rz[i + 1], f), mix(k.ra[i], k.ra[i + 1], f)]; };

/**
 * Wo trifft ein Strahl aus der Kopfmitte die Haut? Für Augen, Ohren, Hörner: Der Plan nennt nur Winkel.
 * @returns {{t, w, o: [N, B, T], n: [N, B, T], r}} Stelle an der Kette, Winkel um sie herum, Ort und Außenrichtung in Kettenachsen
 */
export function aufHaut(k, tm, weit, hoch, von = 0) {
  const d = [Math.sin(weit) * Math.cos(hoch), Math.sin(hoch), Math.cos(weit) * Math.cos(hoch)], [my, mz] = ruheAchse(k, tm); let b = null, bw = -2;
  for (let i = 0; i <= 60; i++) { const t = von + (1 - von) * (i / 60), [y, z, a] = ruheAchse(k, t), S = Math.sin(a), C = Math.cos(a), dn = -C * d[1] + S * d[2], db = d[0], dt = S * d[1] + C * d[2], l = Math.hypot(dn, db) || 1e-6, w = Math.atan2(db, dn), [rn, rb] = k.dicke(t), r = 1 / Math.sqrt((dn / l / Math.max(rn, 1e-5)) ** 2 + (db / l / Math.max(rb, 1e-5)) ** 2), en = (dn / l) * r, eb = (db / l) * r, py = y - C * en - my, pz = z + S * en - mz, px = eb, q = (px * d[0] + py * d[1] + pz * d[2]) / (Math.hypot(px, py, pz) || 1); if (q > bw) { bw = q; b = { t, w, o: [en, eb, 0], a, dt }; } }
  // Außenrichtung: Speiche, gekippt um den Verlauf der Dicke
  const e = 0.02, r0 = k.dicke(Math.max(0, b.t - e))[0], r1 = k.dicke(Math.min(1, b.t + e))[0], steil = klemm((r0 - r1) / (2 * e * k.lang), -3, 3), n = [Math.cos(b.w), Math.sin(b.w), steil], l = Math.hypot(...n); b.n = n.map((x) => x / l); b.r = Math.hypot(b.o[0], b.o[1]); return b;
}
/** Richtung aus Kopfachsen (links, oben, vorn) in die Achsen (N, B, T) einer Kette an der Stelle t */
export const inKette = (k, t, d) => { const a = ruheAchse(k, t)[2], S = Math.sin(a), C = Math.cos(a); return [-C * d[1] + S * d[2], d[0], S * d[1] + C * d[2]]; };

/**
 * @param {object} plan geprüfter Bauplan
 * @returns {object} { ketten, rumpf, kopf, glieder, beine, augen, hoehe, stand (Höhe des Rumpfs über dem Boden), stil, … }
 */
export function geruest(plan) {
  const R = plan.rumpf, ketten = []; let o = 0;
  const neu = (k) => { k.o = o; k.i = ketten.length; o += k.n; const L = k.lang, n = k.n - 1, e = k.enger || 1, G = []; let s = 0; for (let i = 0; i < n; i++) { G.push(e ** i); s += e ** i; } k.gl = G.map((x) => (x * L) / s); k.s = [0]; for (let i = 0; i < n; i++) k.s.push(k.s[i] + k.gl[i] / L); k.q = (u) => { let i = 0; while (i < n - 1 && k.s[i + 1] < u) i++; return i + klemm((u - k.s[i]) / (k.s[i + 1] - k.s[i]), 0, 1); }; ketten.push(k); return k; };

  // Rumpf: das Rückgrat in Ruhe – Winkel über der Waagrechten, aufsummiert
  const r = R.lang * R.dick, glocke = R.glocke >= 0.5, fw = Math.sqrt(R.flach), aw = (t) => (R.auf * PI) / 2 + R.bogen * 1.25 * (t - 0.4), pr = R.profil, rk = (t) => kurve(pr, t) * r * kappe(t, R.lang, glocke ? 0 : pr[0] * r, pr[6] * r), rumpf = neu({ art: 'rumpf', n: klemm(Math.round(8.5 + 0.3 / R.dick), 9, 16), lang: R.lang, dicke: (t) => { const x = rk(t); return [x / fw, x * fw]; } });
  const legen = (k, y0, z0, w) => { k.ra = []; k.ry = [y0]; k.rz = [z0]; for (let i = 0; i < k.n; i++) k.ra.push(w(k.s[i])); for (let i = 1; i < k.n; i++) { const a = (k.ra[i - 1] + k.ra[i]) / 2; k.ry.push(k.ry[i - 1] + Math.sin(a) * k.gl[i - 1]); k.rz.push(k.rz[i - 1] + Math.cos(a) * k.gl[i - 1]); } }; legen(rumpf, 0, 0, aw);
  const beinG = plan.glieder.filter((g) => g.rolle === 'bein'), mitteT = beinG.length ? beinG.reduce((s, g) => s + g.ansatz + (g.ordnung === 'paare' ? g.spanne * (1 - g.ansatz) * 0.5 : 0), 0) / beinG.length : R.auf > 0.6 ? 0.2 : 0.5; { const [y, z] = ruheAchse(rumpf, mitteT); for (let i = 0; i < rumpf.n; i++) { rumpf.ry[i] -= y; rumpf.rz[i] -= z; } } rumpf.tk = mitteT;

  // Kopf: verschmolzen (dann ist das Gesicht ein Stück Rumpf) oder eigene Kette aus Hals und Kopf
  const frei = plan.kopf.frei >= 0.5; let kopf = rumpf, km = plan.augen.stelle, kr = Math.max(0.03, rumpf.dicke(plan.augen.stelle)[0] * 0.5 + rumpf.dicke(plan.augen.stelle)[1] * 0.5), kv = 0;
  if (frei) {
    const K = plan.kopf, hals = K.hals * K.gross, kl = 2 * K.gross * K.lang, L = hals + kl, dh = K.halsdick * K.gross, ansatz = Math.min(rumpf.dicke(0.94)[0], K.gross), kopfende = (PI / 2) * (1 - K.vor), a0 = mix(aw(1), Math.max(aw(1), PI / 2), K.heb); kr = K.gross;
    kopf = neu({ art: 'kopf', n: klemm(Math.round(5 + hals / K.gross * 0.9), 5, 10), lang: L, an: 0, ta: 0.96, hals: hals / L, dicke: (u) => { const l = u * L, q = klemm((l - hals) / kl, 0, 1), c = 2 * q - 1, ei = l < hals ? 0 : K.gross * Math.sqrt(Math.max(0, 1 - c * c)) * (1 - K.spitz * 0.62 * glatt(0.42, 1, q)) * (1 + 0.1 * K.spitz * (1 - q)), h = l < hals + kl * 0.35 ? mix(Math.max(dh, ansatz * 0.75), dh, glatt(0, Math.max(hals * 0.55, 0.02), l)) * (1 - glatt(hals + kl * 0.12, hals + kl * 0.35, l)) : 0, x = Math.max(ei, h, 0); return [x, x * 1.02]; } });
    const [y, z] = ruheAchse(rumpf, 0.96); legen(kopf, y, z, (s) => mix(a0, kopfende, glatt(0, Math.max(0.12, (hals / L) * 0.95), s))); km = (hals + kl * 0.46) / L; kv = K.vor;
  }
  const G = { plan, ketten, rumpf, kopf, frei, km, kr, kv, glieder: [], beine: [], augen: [], ohren: [], fuehler: [], hoerner: [], r, glocke };

  // Augen: Paare zuerst, ein einzelnes sitzt in der Mitte
  { const A = plan.augen, re = A.gross * kr, von = frei ? kopf.hals * 0.7 : 0, L = A.zahl === 0 ? [] : A.zahl === 1 ? [[0, 0, 1]] : [[A.weit, 0, 1], [-A.weit, 0, 1]]; if (A.zahl === 3 || A.zahl === 5) L.push([0, 0.62, 0.72]); if (A.zahl >= 4) L.push([A.weit + 0.5, 0.28, 0.62], [-A.weit - 0.5, 0.28, 0.62]); if (A.zahl === 6) L.push([A.weit * 0.55, 0.66, 0.5], [-A.weit * 0.55, 0.66, 0.5]);
    for (const [w, h, g] of L) { const P = aufHaut(kopf, km, w, A.hoch + h, von), R2 = re * g, vorn = inKette(kopf, P.t, [Math.sin(w * 0.3), Math.sin(A.hoch * 0.5 + h * 0.6 + 0.32) * 0.9, Math.cos(w * 0.3)]), z = P.n.map((x, i) => mix(x, vorn[i], A.vorn * 0.85)), lz = Math.hypot(...z); for (let i = 0; i < 3; i++) z[i] /= lz; const oben = inKette(kopf, P.t, [0, 1, 0]), d = oben[0] * z[0] + oben[1] * z[1] + oben[2] * z[2], y = oben.map((x, i) => x - d * z[i]), ly = Math.hypot(...y) || 1; for (let i = 0; i < 3; i++) y[i] /= ly; const x = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]], tief = R2 * mix(0.72, 0.12, A.heraus); G.augen.push({ t: P.t, ort: P.o.map((v, i) => v - z[i] * tief), x, y, z, r: R2, seite: Math.sign(w) }); } }

  // Glieder
  const HB = []; plan.glieder.forEach((g, gi) => {
    const kranz = g.ordnung === 'kranz', paare = g.ordnung === 'paare', reihen = paare ? g.zahl / 2 : 1; for (let j = 0; j < g.zahl; j++) {
      const p = paare ? j >> 1 : 0, s = paare ? (j % 2 ? -1 : 1) : 0, ende = g.rolle === 'schweif' && R.auf < 0.6, t = kranz ? g.ansatz : ende ? 0.02 : klemm(g.ansatz + (reihen > 1 ? (g.spanne * (1 - g.ansatz) * p) / (reihen - 1) : 0), 0, 1), w = kranz ? ((j + 0.5) * TAU) / g.zahl : paare ? s * g.seite * PI : g.rolle === 'schweif' ? PI : g.seite > 0.5 ? PI : 0;
      const weich = 1 - g.steif, wing = g.rolle === 'fluegel' || g.rolle === 'flosse', n = g.rolle === 'band' ? 10 : wing ? (g.rolle === 'fluegel' ? 9 : 6) : g.lang < 0.35 ? 6 : g.steif > 0.45 ? 8 : 12, k = neu({ art: 'glied', rolle: g.rolle, g, gi, j, p, reihen, seite: s, kranz, an: 0, ta: t, w, n: plan.glieder.reduce((a, x) => a + x.zahl, 0) > 9 ? Math.min(n, 10) : n, lang: g.lang, enger: wing ? 0.96 : mix(1, 0.855, weich * (0.4 + 0.6 * klemm(g.roll, 0, 1))), dicke: gliedDicke(g, g.lang) });
      const [rn, rb] = rumpf.dicke(klemm(t, 0.03, 0.97)), rr = 1 / Math.sqrt((Math.cos(w) / Math.max(rn, 1e-4)) ** 2 + (Math.sin(w) / Math.max(rb, 1e-4)) ** 2); k.r0 = ende ? 0 : Math.max(0, rr - g.dick * (wing ? 0.4 : 0.95)) * (kranz ? 0.92 : 0.9); k.eigen = [Math.sin(j * 2.4 + gi) * 0.5, Math.sin(j * 4.1 + 1.3) * 0.5, (j * 2.39996 + gi) % TAU, 1 + 0.18 * Math.sin(j * 5.3 + 0.4)];
      if (g.rolle === 'bein') { let f = 0; while (f < k.n - 1 && k.s[f + 1] <= 1 - g.sohle + 0.02) f++; k.fest = Math.max(2, f); k.Lc = k.s[k.fest] * g.lang; k.elast = mix(1.55, 1.02, g.steif); G.beine.push(k); const [y, , a] = ruheAchse(rumpf, t); HB.push(k.Lc * R.hoch - y + Math.cos(a) * Math.cos(w) * k.r0); }
      G.glieder.push(k);
    }
  });

  // Ohren, Fühler, Hörner: Winkel am Kopf
  const O = plan.ohren, F = plan.fuehler, H = plan.hoerner, von = frei ? kopf.hals * 0.8 : 0;
  for (let j = 0; j < O.zahl * 2; j++) { const s = j % 2 ? -1 : 1, P = aufHaut(kopf, km, s * O.weit, O.hoch - 0.55 * (j >> 1), von), L = O.lang * kr * (j > 1 ? 0.65 : 1), b = O.breit * kr * 0.5 * (j > 1 ? 0.65 : 1); G.ohren.push(neu({ art: 'ohr', n: 5, lang: L, an: kopf.i, tan: P, seite: s, j, haeng: O.haeng, dicke: (u) => { const form = (0.8 + 0.2 * Math.sin(PI * klemm(0.1 + u * 1.3, 0, 1))) * (1 - 0.3 * O.spitz * u) * Math.sqrt(Math.max(0, 1 - u ** mix(3.4, 1.5, O.spitz))) * (1 + 0.05 * Math.sin(u * 19)); return [Math.max(0.006 * kr + 0.05 * kr * (1 - u) ** 2, 0.001) * Math.min(1, (1 - u) * 9), b * form]; } })); }
  for (let j = 0; j < F.zahl; j++) { const q = F.zahl === 1 ? 0 : (j / (F.zahl - 1)) * 2 - 1, P = aufHaut(kopf, km, q * F.weit, F.hoch, von), d = 0.045 * kr; G.fuehler.push(neu({ art: 'fuehler', n: 6, lang: F.lang * kr, an: kopf.i, tan: P, seite: q, j, dicke: (u) => { const x = Math.max(d * (1 - 0.55 * u), F.knopf * d * 3.2 * Math.sqrt(Math.max(0, 1 - ((u - 0.945) / 0.055) ** 2))) * (u > 0.999 ? 0 : 1); return [x, x]; } })); }
  for (let j = 0; j < H.zahl; j++) { const q = H.zahl === 1 ? 0 : H.zahl % 2 === 0 ? (j % 2 ? -1 : 1) : ((j / (H.zahl - 1)) * 2 - 1), reihe = H.zahl > 3 && H.zahl % 2 === 0 ? j >> 1 : 0; G.hoerner.push({ P: aufHaut(kopf, km, q * H.weit, H.hoch - reihe * 0.42, von), seite: q, lang: H.lang * kr * (1 - 0.28 * reihe), dick: H.dick * kr * (1 - 0.2 * reihe) }); }

  // Höhe des Rumpfs über dem Boden und das ganze Maß
  let tief = 0, top = -9, vorn = -9, hinten = 9; for (const k of frei ? [rumpf, kopf] : [rumpf]) for (let i = 0; i <= 24; i++) { const [y, z, a] = ruheAchse(k, i / 24), d = k.dicke(i / 24)[0]; tief = Math.min(tief, y - Math.abs(Math.cos(a)) * d); top = Math.max(top, y + Math.abs(Math.cos(a)) * d); vorn = Math.max(vorn, z + d); hinten = Math.min(hinten, z - d); }
  const kriecht = !G.beine.length && R.auf < 0.35 && R.dick < 0.14 && R.hoch < 0.6; G.stand = HB.length ? Math.max(-tief * 0.35 + 0.02, HB.reduce((a, b) => a + b, 0) / HB.length) : kriecht ? -tief + 0.01 : -tief + 0.25 + R.hoch * 1.1; G.hoehe = Math.max(0.3, G.stand + top); G.laenge = vorn - hinten; G.knoten = o; G.kriecht = kriecht; G.Lc = G.beine.length ? G.beine.reduce((a, k) => a + k.Lc, 0) / G.beine.length : G.hoehe * 0.6;
  // Wie es fliegt und schwimmt: mit Schirm, mit Schwingen oder schwebend
  const schirm = glocke || G.glieder.some((k) => k.kranz && (k.g.haut > 0.12 || k.g.steif < 0.3) && (k.rolle === 'bein' || k.rolle === 'arm')); G.stil = { schirm, schwingen: G.glieder.some((k) => k.rolle === 'fluegel'), flossen: G.glieder.some((k) => k.rolle === 'flosse'), welle: R.dick < 0.13 || G.glieder.some((k) => k.rolle === 'schweif' && k.g.lang > R.lang * 0.6), schwebt: !G.beine.length && !kriecht };
  G.spannweite = G.glieder.reduce((m, k) => Math.max(m, k.kranz || k.seite ? 2 * (k.r0 + k.lang * (k.kranz ? 0.92 : k.rolle === 'fluegel' ? 1 : 0.4)) : m), 2 * r); return G;
}
