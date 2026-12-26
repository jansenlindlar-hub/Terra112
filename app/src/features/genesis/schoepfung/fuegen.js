// Fügen: Aus Dingen werden neue Dinge.
//
// Jedes Ding entsteht zuerst für sich, in einem eigenen Baukasten und in seinem eigenen Maß. Dann wird es vermessen – wo ist
// oben, wie breit ist der Rücken, wo sitzt der Kopf, wo ist vorn –, und an diesen Stellen wird das nächste befestigt, passend
// verkleinert oder vergrößert. Weil das für jedes Ding gleich geht, passt alles an alles: eine Burg auf eine Schildkröte, ein
// Hut auf einen Drachen, Flügel an ein Haus, und auch, was es vor einer Minute noch nicht gab.
//
//   fuege       ein Gedanke (gedanke.js) → fertiger Baukasten samt Maßen
//   ausLauter   „ein Drache aus Büchern“: die Haut des einen, aufgebaut aus vielen kleinen anderen
//   misch       setzt einen Baukasten in einen anderen, mit Gliedern, Lichtern und Kanten

import { Baukasten, FL, GLIEDER, ZWEISEITIG } from '../bauhuette/werkzeug.js';
import { EINS, STOFFE, auf, dreh3, farbe, nach } from './formen.js';
import { Stift, json } from './plan.js';
import { REZEPTE } from './wissen.js';
import { STOFFE as BAUSTOFFE } from './masse.js';
import { anbauen, hebung } from './anbau.js';
import { halb, loese } from './gedanke.js';
import { siedle } from './siedeln.js';
import { zufall } from '../bauhuette/werkzeug.js';

const PI = Math.PI, klemm = (x, a, b) => (x < a ? a : x > b ? b : x);
const HOECHST = 260000;                                    // Ecken eines einzelnen Dings, dann kommt nichts mehr dazu. Eine Burg allein hat aus der Nähe schon gut 200 000
const FARBE_BAU = ['rot', 'blau', 'gruen', 'gelb', 'orange', 'lila', 'rosa', 'weiss', 'schwarz', 'tuerkis', 'braun', 'silber'];

/** Setzt Q in K. T: Lage { R, s, p }. kind: Q ist nur Beiwerk, seine Beine laufen nicht mit */
export function misch(K, Q, T, { kind = false } = {}) {
  const { R, s, p } = T, e = K.p.length / 3, n = Q.p.length / 3, gerade = R[4] > 0.985, d = Math.atan2(R[2], R[0]), mitte = gerade && Math.abs(d) < 1e-3 && Math.abs(p[0]) < 1e-3, G = new Array(GLIEDER + 1).fill(0); if (e && e + n > HOECHST) return false; let da = 0; for (const q of K.punkte) if (q[0] === 'glied') da = Math.max(da, q[1]);
  for (const q0 of Q.punkte) { const q = q0[0] === 'fluegel' ? ['glied', 1, q0[1], q0[2], q0[3], 0, 0, 0, 1, 0.45] : q0; if (q[0] === 'trieb') { if (G[q[1]]) K.punkte.push(['trieb', G[q[1]], ...q.slice(2)]); continue; } if (q[0] !== 'glied') { K.punkte.push([q[0], ...auf(T, q[1], q[2], q[3]), ...(q[0] === 'fuss' ? [q[4] * s] : q[0] === 'weg' || q[0] === 'lichtweg' ? auf(T, q[4], q[5], q[6]) : q.slice(4))]); continue; } const art = q[5]; if (da >= GLIEDER || (art > 2 && art !== 8 && (!mitte || (kind && art === 3)))) continue; G[q[1]] = ++da; let P = auf(T, q[2], q[3], q[4]), a = [q[6], q[7], q[8]]; if (art < 3 || art === 8) a = [0, 1, 2].map((i) => (R[i * 3] * a[0] + R[i * 3 + 1] * a[1] + R[i * 3 + 2] * a[2]) * (art === 2 ? s : 1)); if (art === 3) P = [q[2], P[1], 0]; if (art === 4) P = [q[2] * s, P[1], q[4] / s]; if (art === 5 || art === 6) P = [q[2] / s, P[1], P[2]]; if (art === 7 || art === 8) P[0] = q[2]; K.punkte.push(['glied', da, ...P, art, ...a, q[9]]); }
  const A = Q.p, N = Q.n, C = Q.c, S = Q.s, X = Q.m, groesser = Math.round(Math.log2(Math.max(1e-3, s)) / 0.07874016), code = (v, lo, hi) => klemm(v, lo, hi) / 255; for (let i = 0; i < n; i++) { const x = A[i * 3], y = A[i * 3 + 1], z = A[i * 3 + 2], a = N[i * 3], b = N[i * 3 + 1], c = N[i * 3 + 2], l = S[i * 4], g = Math.floor(l / 64); K.p.push(p[0] + s * (R[0] * x + R[1] * y + R[2] * z), p[1] + s * (R[3] * x + R[4] * y + R[5] * z), p[2] + s * (R[6] * x + R[7] * y + R[8] * z)); K.n.push(R[0] * a + R[1] * b + R[2] * c, R[3] * a + R[4] * b + R[5] * c, R[6] * a + R[7] * b + R[8] * c); K.c.push(C[i * 3], C[i * 3 + 1], C[i * 3 + 2]); K.s.push((l % 64) + 64 * G[g], S[i * 4 + 1], S[i * 4 + 2], S[i * 4 + 3]); K.m.push(X[i * 4], X[i * 4 + 1], X[i * 4 + 2], X[i * 4 + 3]); if (X[i * 4 + 3] > 0) { const j = e + i, v = Q.richtung(i); if (groesser) { if (S[i * 4 + 1] > 0.92) for (const k of [0, 1]) K.m[j * 4 + k] = code(Math.round(X[i * 4 + k] * 255) + groesser, 0, 255); else for (const k of [2, 3]) { const q = Math.round(S[i * 4 + k] * 255), o = q > 127 ? 128 : 0; K.s[j * 4 + k] = code(o + klemm(q - o + groesser, 0, 127), 0, 255); } } K.richte(j, R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]); } }
  if (Q.hefte?.length) { K.hefte ||= []; for (const [v, x, y, z] of Q.hefte) K.hefte.push([v + e, ...auf(T, x, y, z)]); }
  for (const i of Q.i) K.i.push(i + e); for (const q of Q.stuecke) { const [x, y, z] = auf(T, q.x, q.y, q.z); K.stuecke.push({ x, y, z, v: q.v + e, k: Math.floor(q.k / 1000) * 1000 + klemm(y, 0, 900) + (q.k % 1) }); }
  for (const l of Q.lichter) K.lichter.push([...auf(T, l[0], l[1], l[2]), l[3], l[4] * klemm(s, 0.35, 1.6), l[5]]); if (gerade) for (const f of Q.fest) { const h = (y) => p[1] + s * y, r = (x, z) => { const q = auf(T, x, 0, z); return [q[0], q[2]]; }, o = { ...f }; if (f.t === 'h') { [o.x, o.z] = r(f.x, f.z); o.y = h(f.y); o.d = f.d + d; o.s = f.s * s; } else if (f.t === 'w' || f.t === 't') { [o.x0, o.z0] = r(f.x0, f.z0); [o.x1, o.z1] = r(f.x1, f.z1); o.y0 = h(f.y0); o.y1 = h(f.y1); if (f.t === 'w') { o.d = f.d * s; o.L = s < 0.72 ? [] : (f.L || []).map((q) => [q[0] * s, q[1] * s, h(q[2]), h(q[3])]); } else o.b = f.b * s; } else { [o.x, o.z] = r(f.x, f.z); if (f.t === 'f') { o.hx = f.hx * s; o.hz = f.hz * s; o.y = h(f.y); o.d = f.d + d; if (f.l) { const q = r(f.l[0], f.l[1]); o.l = [q[0], q[1], f.l[2] * s]; } } else { o.y0 = h(f.y0); o.y1 = h(f.y1); if (f.t === 's') { o.r0 = f.r0 * s; o.r1 = f.r1 * s; o.steig = f.steig * s; o.a0 = f.a0 + d; } else { o.r = f.r * s; if (f.t === 'r') { o.d = f.d * s; o.L = s < 0.72 ? [] : (f.L || []).map((q) => [q[0] + d, q[1], h(q[2]), h(q[3])]); } } } } K.fest.push(o); }
  return true;
}

/** Maße eines Baukastens: Kasten, Halbmesser, Standhöhe und die Stellen, an denen etwas sitzen kann */
export function vermiss(K, S = null, anker = null, traeger = false) {
  const P = K.p, n = P.length / 3, B = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9]; for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) { const v = P[i * 3 + a]; if (v < B[a * 2]) B[a * 2] = v; if (v > B[a * 2 + 1]) B[a * 2 + 1] = v; } if (!n) B.fill(0); const [x0, x1, y0, y1, z0, z1] = B, w = x1 - x0, h = y1 - y0, l = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; let oben = S?.oben, r = 0;
  let hoch = -1e9; const hoehen = []; for (let i = 0; i < n; i++) { const dx = P[i * 3] - cx, dz = P[i * 3 + 2] - cz; r = Math.max(r, Math.hypot(dx, dz)); if (Math.abs(dx) < 0.2 * w && Math.abs(dz) < 0.2 * l) { hoch = Math.max(hoch, P[i * 3 + 1]); hoehen.push(P[i * 3 + 1]); } } if (!(oben > 0) || oben > y1 + 0.1) oben = hoch > -1e8 ? hoch : y1; return { x0, x1, y0, y1, z0, z1, w, h, l, cx, cz, R: Math.max(0.05, Math.min(r, Math.hypot(w, l) / 2)), oben, anker: anker || {}, traeger };
}
const verschoben = (M, T) => { const A = {}; for (const [k, a] of Object.entries(M.anker)) A[k] = [...auf(T, a[0], a[1], a[2]), a[3] * T.s]; return { ...M, x0: M.x0 * T.s + T.p[0], x1: M.x1 * T.s + T.p[0], y0: M.y0 * T.s + T.p[1], y1: M.y1 * T.s + T.p[1], z0: M.z0 * T.s + T.p[2], z1: M.z1 * T.s + T.p[2], cx: M.cx * T.s + T.p[0], cz: M.cz * T.s + T.p[2], w: M.w * T.s, h: M.h * T.s, l: M.l * T.s, R: M.R * T.s, oben: M.oben * T.s + T.p[1], anker: A }; };

/** Ein anderer Stoff für alles, was nicht selbst leuchtet oder Tuch ist; Hell und Dunkel bleiben */
export function umstoffen(K, st, fa = null) { const M = STOFFE[{ obsidian: 'kohle' }[st] || st]; if (!M) return; const glut = M[0] === FL.glut, F = fa ? farbe(fa) : M[1], n = K.p.length / 3; for (let i = 0; i < n; i++) { const L = K.s[i * 4], l = L % 64; if (l === FL.glut) continue; const h = 0.2126 * K.c[i * 3] + 0.7152 * K.c[i * 3 + 1] + 0.0722 * K.c[i * 3 + 2], q = glut ? 0.35 + 0.9 * Math.sqrt(Math.min(1, h)) : 0.55 + 0.85 * Math.sqrt(Math.min(1, h)); if (!ZWEISEITIG.has(l) || ZWEISEITIG.has(M[0]) || glut) { K.s[i * 4] = L - l + M[0]; if (glut) K.s[i * 4 + 1] = 0.3; else if (K.s[i * 4 + 1] < 0.8 || M[0] > 15) { const wz = K.s[i * 4 + 1] > 0.92 && K.m[i * 4 + 3] > 0; if (!(wz && M[0] < 16)) { if (K.s[i * 4 + 1] > 0.8) { K.s[i * 4 + 1] = 0.86; if (wz) K.m[i * 4] = K.m[i * 4 + 1] = K.m[i * 4 + 3] = 0; } } } } for (let a = 0; a < 3; a++) K.c[i * 3 + a] = Math.min(1, F[a] * q); } }
/** Leuchten von innen: Farben bleiben, alles glimmt */
function leuchten(K) { const n = K.p.length / 3; for (let i = 0; i < n; i++) { const L = K.s[i * 4], l = L % 64; if (l === FL.glut || (K.c[i * 3] + K.c[i * 3 + 1] + K.c[i * 3 + 2] < 0.12)) continue; K.s[i * 4] = L - l + FL.glut; K.s[i * 4 + 1] = 0.2; } }

/** n Stellen auf der Oberfläche, gleichmäßig verteilt. @returns {Array<{ p, n }>} */
export function stellen(K, n, rnd, gut = () => true) {
  const I = K.i, P = K.p, T = I.length / 3, A = new Float64Array(T + 1); for (let t = 0; t < T; t++) { const [a, b, c] = [I[t * 3] * 3, I[t * 3 + 1] * 3, I[t * 3 + 2] * 3], u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]]; A[t + 1] = A[t] + Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; } const F = A[T], ab = 0.62 * Math.sqrt(F / Math.max(1, n)), L = []; if (!(F > 0)) return L;
  for (let v = 0; v < n * 14 && L.length < n; v++) { const x = rnd() * F; let a = 0, b = T; while (a < b - 1) { const m = (a + b) >> 1; if (A[m] <= x) a = m; else b = m; } let u = rnd(), w = rnd(); if (u + w > 1) { u = 1 - u; w = 1 - w; } const [i, j, k] = [I[a * 3] * 3, I[a * 3 + 1] * 3, I[a * 3 + 2] * 3], q = [0, 1, 2].map((d) => P[i + d] + u * (P[j + d] - P[i + d]) + w * (P[k + d] - P[i + d])), nn = [0, 1, 2].map((d) => K.n[i + d]); if (!gut(q, nn)) continue; const eng = v > n * 9 ? 0.6 : 1; if (L.some((o) => Math.hypot(o.p[0] - q[0], o.p[1] - q[1], o.p[2] - q[2]) < ab * eng)) continue; L.push({ p: q, n: nn }); } L.flaeche = F; return L;
}

/** Aus lauter kleinen Dingen: Die Gestalt kommt vom einen, der Stoff ist das andere */
function ausLauter(Q, was, C) {
  const K = new Baukasten(C.r, { fein: 0.4 }); K.glatt = true; const E = new Baukasten(C.r, { fein: 0.2 }); E.glatt = true; const S = new Stift({ ...C, K: E, g: { stoff: null, farbe: null, stimmung: null }, lebt: true }); S.fern = true; S.grenze = 0.11 * REZEPTE[was].h; S.frei = true; REZEPTE[was].f(S, { m: {} }); const M = vermiss(E, S), je = E.i.length / 3, n = Math.round(klemm(44000 / Math.max(70, je), 40, 420)), L = stellen(Q, n, C.r), g = Math.sqrt((L.flaeche || 1) / Math.max(1, L.length)), s = (g * 1.5) / Math.max(M.w, M.l, M.h * 0.8), klein = []; E.punkte = klein; E.lichter = []; E.fest = [];
  { const m = E.p.length; for (let i = 0; i < m; i += 3) { E.p[i] -= M.cx; E.p[i + 1] -= (M.y0 + M.y1) / 2; E.p[i + 2] -= M.cz; } for (const q of E.stuecke) { q.x -= M.cx; q.y -= (M.y0 + M.y1) / 2; q.z -= M.cz; } for (let i = 0; i < E.s.length; i += 4) E.s[i] %= 64; E.stuecke = E.stuecke.slice(0, 1); }
  for (const q of L) { const v = [q.n[0], q.n[1] * 0.6 + 0.55, q.n[2]], N = nach(v), a = C.r() * 360, D = dreh3(0, a, 0), R = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) R[i * 3 + j] = N[i * 3] * D[j] + N[i * 3 + 1] * D[3 + j] + N[i * 3 + 2] * D[6 + j]; misch(K, E, { R, s: s * (0.82 + 0.36 * C.r()), p: q.p }, { kind: true }); }
  K.lichter = Q.lichter; K.fest = Q.fest; return K;
}

/** Was allein schon ein Ding ist: Rezept, Bauwerk oder Plan, in seinem eigenen Maß */
function kern(d, C, tiefe) {
  const K = new Baukasten(C.r, { fein: d.b && (tiefe || (d.teil && d.teil.length) || d.aus || d.zahl > 1) ? 0.3 : C.K.fein }), g = { stoff: null, farbe: d.fa || null, stimmung: d.sm || null, gross: 1, hoch: 1, dachst: d.dach || null }, D = { ...C, K, g }, S = new Stift(D), bauStoff = d.b && BAUSTOFFE.includes(d.st); K.glatt = !d.b; S.ab(1);
  if (d.b) { C.bau(K, d.b, { ...(d.g || {}), stoff: bauStoff ? d.st : null, farbe: FARBE_BAU.includes(d.fa) ? d.fa : null, stimmung: d.sm || null, gross: 1, dachst: d.dach || null }, D); S.oben = 0; } else if (d.p) { json(S, d.p.teile, 0); S.oben = 0; } else { const o = { ...g, m: d.k || {}, erf: d.erf, weg: d.weg, lt: d.lt }, voll = K.p.length; REZEPTE[d.r].f(S, o); if (S.fern && K.p.length === voll) { S.grenze = 0.06; REZEPTE[d.r].f(S, o); } }          // was nur aus kleinen Teilen besteht, soll in der Ferne nicht verschwinden
   if (d.st && !bauStoff) umstoffen(K, d.st, d.fa); if (d.leuchtet || (d.sm === 'leuchtend' && !d.b)) leuchten(K); const M = vermiss(K, S, S.anker, !!REZEPTE[d.r]?.traeger); if (S.platten) M.platten = S.platten; if (S.naehte) M.naehte = S.naehte; if (S.freihalten) M.freihalten = S.freihalten; if (d.p?.halb && M.R < 0.3) M.R = d.p.halb; return { K, M };
}

/** Wohin mit B an A? @returns {object} Lage */
function stelle(wo, A, B, kind, rnd, i = 0) {
  const tier = !!A.anker.ruecken, k = kind.s || 1, um = (a) => ({ R: dreh3(0, a, 0) }), S = (soll, ist, min = 0.25) => klemm(Math.min(1, soll / Math.max(0.01, ist)), min * Math.min(1, soll / Math.max(0.01, ist) + 1), 1) * 0 + (ist > soll ? soll / ist : Math.max(1, (soll * min) / Math.max(0.01, ist))); let s, p, R = EINS.R;
  if (wo === 'kopf' || (wo === 'oben' && tier && kind.klein)) { const a = A.anker.kopf || [A.cx, A.oben, A.cz + 0.1 * A.l, 0.3 * Math.min(A.w, A.l)]; s = Math.min((a[3] * 2.5) / Math.max(0.01, B.w), (a[3] * 5) / Math.max(0.01, B.h)) * k; p = [a[0], a[1] - 0.18 * a[3] - B.y0 * s, a[2]]; }
  else if (wo === 'ruecken' || wo === 'oben') { const a = (tier && A.anker.ruecken) || [A.cx, A.oben, A.cz, (A.traeger ? 0.72 : 0.42) * A.R], soll = a[3] * (tier ? 1.55 : 1); s = S(soll, B.R, 0.4) * k; p = [a[0] - B.cx * s, a[1] - Math.max(B.y0, -0.3) * s - (tier ? 0.12 * a[3] : 0.02), a[2] - B.cz * s]; }
  else if (wo === 'hand' || wo === 'linke') { const a = A.anker[wo] || A.anker.hand || [(wo === 'linke' ? A.x0 : A.x1) * 0.96, A.y0 + 0.52 * A.h, A.cz, 0.1 * A.w]; s = S(0.42 * A.h, B.h, 0.3) * k; p = [a[0], a[1] - B.y0 * s - 0.12 * B.h * s, a[2] + 0.04 * A.h]; }
  else if (wo === 'maul') { const a = A.anker.maul || [A.cx, A.y0 + 0.5 * A.h, A.z1, 0.12 * A.w]; s = S(a[3] * 5, Math.max(B.w, B.h), 0.5) * k; p = [a[0], a[1] - (B.y0 + 0.5 * B.h) * s, a[2] + 0.5 * B.l * s * 0.6]; }
  else if (wo === 'um') { const n = kind.n || 7, a = (i / n) * 360 + 12; s = S(0.34 * A.R, B.R, 0.6) * k; const q = A.R * 1.12 + B.R * s; p = [A.cx + Math.sin((a * PI) / 180) * q, A.y0 - Math.max(B.y0, -0.3) * s, A.cz + Math.cos((a * PI) / 180) * q]; R = um(a).R; }
  else if (wo === 'innen') { s = S(0.5 * A.R, B.R, 0.5) * k; p = [A.cx, A.y0 + 0.25, A.cz]; }
  else { const a = { vorn: 12, hinten: 180, seite: 96 }[wo] ?? 60; s = S(1.15 * A.R, B.R, 0.28) * k; const q = A.R * 0.95 + B.R * s * 1.05; p = [A.cx + Math.sin((a * PI) / 180) * q, A.y0 - Math.max(B.y0, -0.3) * s, A.cz + Math.cos((a * PI) / 180) * q]; } void rnd; return { R, s, p };
}

/** Ein Gedanke wird zum Baukasten. @returns {{ K, M }} */
export function fuege(d0, C, tiefe = 0) {
  const d = loese(d0); let { K, M } = kern(d, C, tiefe); if (d.aus) { const F = K.fest; K = ausLauter(K, d.aus, C); K.fest = F; const a = M.anker, t = M.traeger; M = vermiss(K, null, a, t); }
  // Bewohnt: Der Siedler richtet das Ding ein, bevor etwas anderes daran kommt (siedeln.js)
  if (d.siedl && !tiefe && C.meter) { const S = new Stift({ ...C, K, g: { stoff: null, farbe: null, stimmung: d.sm || null }, lebt: true }), Q = M; S.platten = M.platten; S.naehte = M.naehte; S.freihalten = M.freihalten || ['kopf', 'maul'].filter((k) => M.anker[k]).map((k) => ({ x: M.anker[k][0], z: M.anker[k][2], r: M.anker[k][3] * (k === 'kopf' ? 2.6 : 3) })); S.nr = Math.max(0, ...K.punkte.filter((q) => q[0] === 'glied').map((q) => q[1])); S.ab(2); if (REZEPTE[d.r]?.gitter && !C.W.hoehe) C.W.hoehe = () => 0; const land = REZEPTE[d.r]?.gitter ? d.siedl.R || 20 : 0; siedle(S, land ? { ...d.siedl, land } : d.siedl, land ? 1 : C.meter * (d.gr || 1), (S2, was, g, k) => { const B = new Baukasten(zufall((d.siedl.saat | 0) * 7 + 3), { fein: C.K.fein < 0.5 ? 0.3 : 0.8 }); C.bau(B, was, g, { ...C, K: B, g: {} }); misch(K, B, { R: S2.T.R, s: S2.T.s, p: S2.T.p }, { kind: true }); void k; }); M = { ...vermiss(K, null, Q.anker, Q.traeger), platten: Q.platten }; }
  const unten = (d.an || []).find((q) => q.wo === 'unten'); if (d.teil?.length) { const hoch = hebung(d.teil, M), Q = K; K = new Baukasten(C.r, { fein: C.K.fein }); K.glatt = true; const T = { R: EINS.R, s: 1, p: [-M.cx * 0, hoch, 0] }; misch(K, Q, T); M = verschoben(M, T); anbauen(new Stift({ ...C, K, g: { stoff: null, farbe: d.fa || null, stimmung: d.sm || null } }), M, d.teil, { d, C, hoch, stellen: (n, gut) => stellen(K, n, C.r, gut) }); const a = M.anker, o = M.oben; M = { ...vermiss(K, null, a, M.traeger), oben: o }; }
  if (d.zahl > 1) { const Q = K, n = d.zahl, F = d.form || (n > 7 ? 'haufen' : 'kreis'); K = new Baukasten(C.r, { fein: C.K.fein }); K.glatt = true; for (let i = 0; i < n; i++) { const a = F === 'kreis' ? (i / n) * 360 : i * 137.5, q = F === 'kreis' ? M.R * 1.1 * Math.max(1.05, n / 3) : F === 'haufen' ? M.R * 1.25 * Math.sqrt(i) : 0, y = F === 'turm' ? i * M.h * 0.9 : 0, x = F === 'reihe' ? (i - (n - 1) / 2) * M.R * 2.15 : Math.sin((a * PI) / 180) * q, z = F === 'reihe' ? 0 : Math.cos((a * PI) / 180) * q; if (!misch(K, Q, { R: dreh3(0, F === 'kreis' ? a : F === 'reihe' ? 0 : C.r() * 360, 0), s: F === 'haufen' ? 0.82 + 0.34 * C.r() : 1, p: [x, y, z] })) break; } M = vermiss(K); }
  if (tiefe < 4) for (const q of d.an || []) { if (q === unten) continue; const B = fuege(q.d, { ...C, lebt: true }, tiefe + 1), g = (q.d.gr || 1) * (q.s || 1), klein = B.M.R < 0.4 * M.R; if (q.wo === 'um') { const n = q.d.zahl > 1 ? 1 : klemm(Math.round((M.R * 6.3) / Math.max(1, Math.min(B.M.R, 0.34 * M.R) * 3.2)), 4, 9); for (let i = 0; i < n; i++) misch(K, B.K, stelle('um', M, B.M, { s: g, n }, C.r, i), { kind: true }); } else misch(K, B.K, stelle(q.wo, M, B.M, { s: g, klein }, C.r), { kind: true }); if (q.wo !== 'innen') { const o = M.oben, a = M.anker, t = M.traeger; M = { ...vermiss(K, null, a, t), oben: q.wo === 'oben' ? undefined : o }; if (M.oben === undefined) M.oben = M.y1; } }
  if (unten) { const B = fuege(unten.d, C, tiefe + 1), T = stelle('oben', B.M, M, { s: 1 }, C.r); misch(B.K, K, T, { kind: false }); K = B.K; M = vermiss(K, null, B.M.anker); } merkmale(d, K, M, C); return { K, M };
}
/** Schweben, Drehen, Brennen, Glimmen: gilt für das ganze Ding */
function merkmale(d, K, M, C) {
  const ganz = (art, a, t) => { let da = 0; for (const q of K.punkte) if (q[0] === 'glied') da = Math.max(da, q[1]); if (da >= GLIEDER) return; K.punkte.push(['glied', da + 1, M.cx, 0, M.cz, art, ...a, t]); for (let i = 0; i < K.s.length; i += 4) if (K.s[i] < 64) K.s[i] += 64 * (da + 1); }; if (d.schwebt) { const h = 1.6 + 0.7 * M.R; for (let i = 1; i < K.p.length; i += 3) K.p[i] += h; for (const q of K.stuecke) q.y += h; for (const q of K.lichter) q[1] += h; for (const q of K.punkte) q[q[0] === 'glied' ? 3 : 2] += h; for (const f of K.fest) { if (f.y !== undefined) f.y += h; if (f.y0 !== undefined) { f.y0 += h; f.y1 += h; } for (const o of f.L || []) { o[2] += h; o[3] += h; } } ganz(2, [0, 0.12 * Math.sqrt(M.R) + 0.05, 0], 0.7); M.oben += h; M.y1 += h; } else if (d.dreht) ganz(0, [0, 1, 0], 0.4);
  if (C.K.fein < 0.5) return; if (d.brennt) for (const q of stellen(K, 9, C.r, (p, n) => n[1] > -0.2)) K.lichter.push([...q.p, [1, 0.5, 0.16], 14, 1.6]); if (d.raucht || d.brennt) K.punkte.push(['rauch', M.cx, M.y1, M.cz]); if (d.glimmt) for (let i = 0; i < 3; i++) K.punkte.push(['glimmen', M.cx + (C.r() - 0.5) * M.R * 1.4, M.y0 + 1.2, M.cz + (C.r() - 0.5) * M.R * 1.4]);
}

/** Schild mit Aufschrift davor */
function tafel(S, text, z) { const T = String(text).slice(0, 26), h = klemm(5.5 / Math.max(5, T.length), 0.22, 0.5), b = T.length * h * 0.86 + 0.5; S.ab(5); S.gr(0, 0, z, {}, () => { for (const e of [-1, 1]) S.w(e * (b / 2 - 0.15), 0, 0, 0.06, 0.05, 1.35, 'holz', { frei: 1 }); S.q(0, 0.75, 0, b, h + 0.3, 0.09, 'bretter:#4a3222', { frei: 1 }); S.t(0, 0.9, 0.08, T, h, 'farbe:#f4e8cc', { tief: 0.12 }); }); }

/** Führt den Gedanken eines Bauplans aus (g.d) und legt ihn in C.K ab. nurLeib: für Wesen, ohne Kanten zum Anstoßen */
export function zeichne(C) {
  const g = C.g, s = (g.gross || 1) * (g.d.gr || 1); C.lebt = !!C.nurLeib; C.meter = s; const { K, M } = fuege({ ...g.d, gr: 1 }, C); misch(C.K, K, { R: EINS.R, s, p: [0, 0, 0] }); if (C.nurLeib && !g.d.siedl) { C.K.fest.length = 0; } if (g.d.text) tafel(new Stift({ ...C, g: { stoff: null, farbe: null, stimmung: null } }), g.d.text, Math.min(halb(g.d) * (g.gross || 1), M.R * s + 1.4)); return M;
}
