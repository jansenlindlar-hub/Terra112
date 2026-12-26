// Der Satz: macht aus dem Erbgut eines Stücks jede einzelne Note.
//
// So geht ein Mensch auch vor: Erst steht die Form, dann der Gang der Harmonie. Ein kurzes Motiv wird wiederholt, verschoben, gespiegelt,
// zerlegt; dabei sucht die Melodie immer den schönsten Weg zwischen den Akkorden. Unter ihr liegen Stimmen, die ihren Ton halten, solange
// er zum nächsten Akkord gehört, und sonst auf dem kürzesten Weg weitergehen; der Bass trägt, eine Gegenstimme antwortet, wo die Melodie
// ruht. Kein Ton steht allein: Was gezupft oder angeschlagen wird, ist immer Teil einer Welle, eines Musters oder eines gebrochenen Akkords.
//
// Jeder Teil hat seine Kraft; die Regler wachsen dem nächsten Teil entgegen, und was ihn ankündigt – ein Becken, ein Wirbel, die Harfe –,
// kommt genau auf der Eins an. Am Schluss wird alles breiter, leiser und bleibt stehen.
//
// Dasselbe Erbgut ergibt immer dieselben Noten. Darum genügt es, ein, zwei Kilobyte aufzuheben statt einer Aufnahme.

import { gauss, glatt, klemm, misch, rng, same } from './dsp.js';
import { LEITERN, STILE, TAKTE, THEMEN } from './stile.js';
import { SCHLAEGE } from './farben.js';
import { SCHAUER, STICHE, TROMMELN, daempft, familie, haelt, klingt, loeschen, namen, pult, sitz, umfang } from './instrumente.js';
import { SANG, pruefe } from './erbgut.js';
import { Land } from './landschaft.js';
import { unruhePartitur } from './unruhe.js';

const mod = (a, n) => ((a % n) + n) % n, mittel = (L) => (L.length ? L.reduce((a, b) => a + b, 0) / L.length : 0);
/** Farben der Akkorde in Leiterschritten: 0 Dreiklang · 1 Septime · 2 mit None · 3 Sekunde statt Terz · 4 Quarte statt Terz · 5 Septnone · 6 Haufen · 7 Tritonus (Halbtöne) · 8 leere Quinte · 9 Dominantseptakkord · 10 Moll · 11 Dur */
const FARBE = [[0, 2, 4], [0, 2, 4, 6], [0, 2, 4, 1], [0, 1, 4], [0, 3, 4], [0, 2, 4, 6, 1], [0, 1, 2], null, [0, 4], null, null, null], FEST = { 7: [0, 6, 1], 9: [0, 4, 7, 10], 10: [0, 3, 7], 11: [0, 4, 7] };
export function klangstufe(L, st, fa) { const n = L.length, h = (s) => L[mod(s, n)] + 12 * Math.floor(s / n), g = h(st); return { grund: mod(g, 12), toene: [...new Set((FEST[fa] ? FEST[fa].map((x) => g + x) : FARBE[fa].map((s) => h(st + s))).map((x) => mod(x, 12)))] }; }
/** Welche Töne gerade gelten: die Leiter, an die der Akkord seine fremden Töne abgibt */
function vorrat(L, A) { const S = new Set(L); for (const t of A.toene) if (!S.has(t)) { for (const d of [1, 11]) if (!A.toene.includes(mod(t + d, 12))) S.delete(mod(t + d, 12)); S.add(t); } return S; }
/** Betonung einer Stelle im Takt, 1 … 0.1 */
export function gewicht(T, x) { let p = mod(x + 1e-6, T.l) - 1e-6; for (let i = 0; i < T.g.length; i++) { if (p < 1e-3) return T.s[i]; if (p < T.g[i] - 1e-3) { const q = mod(p, 0.5); return q < 1e-3 || q > 0.499 ? (T.g[i] > 1.2 ? 0.22 : 0.26) : 0.1; } p -= T.g[i]; } return T.s[0]; }

// ───────────────────────────────────────────────────────────────────────────── Motive verarbeiten ──
/** Eine Einheit aus dem Motiv bauen. m: [[Dauer, Schritt, still?]…], @returns {Array} [[Beginn, Dauer, Schritt]…] */
export function einheit(m, op, k, l) {
  const N = []; let t = 0; for (const [d, s, r] of m) { if (!r) N.push([t, d, s]); t += d; } const kopf = N.filter((x) => x[0] < l / 2 - 1e-3), cut = (L, e) => L.map((x) => [x[0], Math.min(x[1], e - x[0]), x[2]]);
  switch (op) {
    case 'u': return N.map(([a, d, s]) => [a, d, -s]);
    case 'r': { const R = N.map(([a, d]) => [l - a - d, d]).reverse(), S = N.map((x) => x[2]); return R.map(([a, d], i) => [Math.max(0, a), d, i ? -S[S.length - i] : 0]); }
    case 'f': { const H = cut(kopf, l / 2); return [...H, ...H.map(([a, d, s], i) => [a + l / 2, d, i ? s : k || 1])]; }
    case 'e': { const H = cut(kopf, l / 2); return [...H, [l / 2, l / 2 * 0.9, -1]]; }
    case 'a': { const H = N.filter((x) => x[0] >= l / 2 - 1e-3); return H.length ? H : [[l / 2, l / 2 * 0.9, 1]]; }
    case 'd': { const H = N.map(([a, d, s]) => [a / 2, d / 2, s]); return [...H, ...H.map(([a, d, s], i) => [a + l / 2, d, i ? s : k || 0])]; }
    case 'k': { const e = l >= 5 ? l - (l > 6 ? 4 : 3) : l / 2, H = cut(N.filter((x) => x[0] < e - 1e-3), e); return [...H, [e, (l - e) * 0.86, -1]]; }
    case 'p': return []; default: return N;
  }
}

// ───────────────────────────────────────────────────────────────────────────── Melodie suchen ──
/**
 * Sucht zu einem Rhythmus mit gewünschten Schritten die beste Tonfolge. E: [{ t, d, s: Schritt, neu, ziel: Tonhöhe, zug: wie stark es sie dorthin zieht, fest: genau dieser Ton, w: Betonung, A: Akkord, S: geltende Töne, ende }]
 * @returns {number[]} Tonhöhen
 */
export function suche(E, { P, lo, hi, r, frei = 0.22, weit = 0.3 }) {
  const top = [], alle = []; for (let m = lo; m <= hi; m++) alle.push(m); const pal = (m) => P.has(mod(m, 12)); let idx = 0; const I = new Map(); for (let m = lo - 12; m <= hi + 12; m++) { if (pal(m)) { idx++; I.set(m, idx); } else I.set(m, idx + 0.5); }
  let B = [{ c: 0, L: [] }]; for (const e of E) {
    const K = []; for (const m of alle) { const pc = mod(m, 12), ak = e.A.toene.indexOf(pc); if (e.fest !== undefined) { if (m === e.fest) K.push([m, 0, ak]); continue; } const in_ = e.S.has(pc) || pal(m); if (!in_ && ak < 0) continue; const stark = e.w >= 0.6 || e.d >= 1.4; let c = r() * frei; if (ak >= 0) c += ak < 3 ? 0 : 0.2; else c += stark ? (e.d >= 0.9 ? 2.4 : 1.3) : 0.22; if (!pal(m)) c += ak >= 0 ? 0.4 : 1.3; if (!e.S.has(pc)) c += 1.6; if (ak < 0 && e.d >= 0.7 && e.A.toene.includes(mod(pc - 1, 12))) c += 1.7; c += ((m - e.ziel) / 4.6) ** 2 * (e.zug || 0.5); if (e.ende === 'zu') c += pc === e.G ? 0 : ak === 0 || ak === 1 ? 0.8 : ak > 1 ? 1.4 : 4; else if (e.ende === 'offen') c += ak < 0 ? 3 : pc === e.G ? 1.4 : 0; K.push([m, c, ak]); }
    top.length = 0; for (const b of B) { const n = b.L.length, p = n ? b.L[n - 1] : null, q = n > 1 ? b.L[n - 2] : null; for (const [m, c0] of K) { let c = b.c + c0; if (p !== null) { const iv = m - p, a = Math.abs(iv), h = I.get(m) - I.get(p); if (e.neu) c += Math.max(0, a - 5) * 0.12; else c += 0.55 * Math.min(4, Math.abs(h - e.s)) ** 1.15; if (a > 12) c += 4; else if (a > 7) c += (a - 7) * (0.34 - 0.3 * weit); if (a === 6) c += 0.9; if (a === 10 || a === 11) c += 1.5; if (!iv && e.s) c += 0.8; if (q !== null) { const v = p - q; if (Math.abs(v) >= 6) { if (v * iv > 0 && a > 2) c += 1.5; else if (v * iv >= 0) c += 0.35; } if (!iv && !v) c += 0.8; } if (b.dis && a > 2) c += 1.4; } top.push([c, b, m]); } }
    top.sort((x, y) => x[0] - y[0]); const N = [], da = new Set(); for (const [c, b, m] of top) { const k = `${m}|${b.L[b.L.length - 1]}|${b.L[b.L.length - 2]}`; if (da.has(k)) continue; da.add(k); N.push({ c, L: [...b.L, m], dis: !e.A.toene.includes(mod(m, 12)) && (e.w >= 0.6 || e.d >= 0.9) }); if (N.length >= 14) break; } B = N; if (!B.length) return [];
  } return B[0].L;
}
/** Akkord in Stimmen legen, so nah wie möglich am vorigen. n Töne um die Mitte */
export function lege(A, n, mitte, vor, eng = false) {
  const K = [], lo = Math.round(mitte - (eng ? 7 : 11)), hi = Math.round(mitte + (eng ? 8 : 11)); for (let m = lo; m <= hi; m++) if (A.toene.includes(mod(m, 12))) K.push(m); n = Math.min(n, K.length); let best = null, bc = 1e9; const w = [], terz = A.toene[1];
  const geh = (i) => { if (w.length === n) { let c = Math.abs(w.reduce((a, b) => a + b, 0) / n - mitte) * 0.22; const Z = new Map(); for (const m of w) { const p = mod(m, 12); Z.set(p, (Z.get(p) || 0) + 1); } if (n > 2 && terz !== undefined && !Z.has(terz)) c += 2.5; if (n > 3 && !Z.has(A.grund)) c += 0.8; c += (n - Z.size) * (A.toene.length >= n ? 1.6 : 0.3); if ((Z.get(terz) || 0) > 1) c += 1; for (let j = 1; j < n; j++) { const d = w[j] - w[j - 1]; if (d > 9) c += (d - 9) * 0.5; if (d < 3 && w[j] < 60) c += 2.5; if (d < 5 && w[j - 1] < 51) c += 2; if (d === 1) c += 1; } if (vor?.length) { for (let j = 0; j < n; j++) { let d = 99; for (const v of vor) d = Math.min(d, Math.abs(v - w[j])); c += Math.min(7, d) * 0.55; } if (vor.length === n) { let g = 0; for (let j = 0; j < n; j++) g += Math.sign(w[j] - vor[j]); if (Math.abs(g) === n) c += 0.8; for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { const x = mod(vor[b] - vor[a], 12), y = mod(w[b] - w[a], 12); if (x === y && (x === 7 || x === 0) && w[a] !== vor[a]) c += 0.9; } } } if (c < bc) { bc = c; best = w.slice(); } return; } for (let j = i; j <= K.length - (n - w.length); j++) { w.push(K[j]); geh(j + 1); w.pop(); } };
  if (K.length > 15) K.splice(0, K.length - 15); geh(0); return best || K.slice(0, n);
}

// ─────────────────────────────────────────────────────────────────────────────── Das ganze Stück ──
/** Merkmale einer Note: aus dem vorigen Ton gebunden, in den nächsten gebunden (spiele.js: VON, NACH) */
const VON = 1, NACH = 2;
/** Wie weit ein Ton aus dem vorigen herüberrutscht, je Familie: Saiten und Kehlen gleiten, Bläser kaum */
const RUTSCH = { streich: 0.8, solo: 1, chor: 1, holz: 0.3, blech: 0.35 };
/** Spielt diese Stimme in diesem Teil? */
export const dabei = (st, S) => ((st.wo >> S.nr) & 1) === 1;

/**
 * @param {object} g Erbgut (erbgut.js) @param {object|null} land bei Reisestücken: was unter einem vorbeizieht (landschaft.js)
 * @returns {{ dauer: number, spuren: object[], N: number[][], teile: Array, akkorde: Array, schlag: Array, takt: number, sek: function, ges: number, enden: Float64Array, stimmen: number }}
 *   N: [Beginn (s), Dauer (s), Tonhöhe, Stärke 0…1, Spur, Merkmale, Schritt vom vorigen Ton], nach Zeit geordnet;
 *   spuren: { i: Instrument, rolle, l: dB, b: Seite, n: Hall, h: Helligkeit, an: Einschwingen (s), kurve: [[s, Faktor]…] }; schlag: dieselben Noten in Schlägen; ges: Länge in Schlägen
 */
export function noten(g, land = null) {
  if (g.v !== 2) g = pruefe(g) || g; if (g.ge === 'unterwelt') return begrenzeStimmen(unruhePartitur(g)); const C = geruest(g), { T, ges } = C, sek = (C.sek = zeit(C)), roh = [], spuren = [], wo = new Map(); if (land && C.sty.boden) C.land = new Land(land, sek);
  // Jede Stimme schreibt ihre Noten; die Streicher teilen sich auf ihre Pulte auf
  g.st.forEach((st, si) => {
    const spur = (i, l, b) => { const k = `${si}|${i}|${l}|${b ?? ''}`; if (!wo.has(k)) { wo.set(k, spuren.length); spuren.push({ k, i, rolle: st.r, a: st.a, l: st.l + l, b: b ?? (i === st.i ? st.b : sitz(i)), n: st.n, h: st.h, an: st.r === 'flaeche' ? (st.a === 'choral' ? 0.16 : 0.42) : st.r === 'bass' ? 0.07 : st.r === 'mel' && C.sty.fremd ? 0.34 : 0, st: si, kurve: null }); } return wo.get(k); };
    const ton = (t, d, m, v, { sek = 0, mk = 0, gl = 0, i = st.i, l = 0, b } = {}) => { if (!namen(i)) { const [lo, hi] = umfang(i); while (m < lo) m += 12; while (m > hi) m -= 12; } if (i === 'streicher' || i === 'tremolo' && m < 38) i = pult(m); const q = [t, d, m, v, spur(i, l, b), sek, mk, gl]; roh.push(q); return q; };
    (ROLLE[st.r] || ROLLE.mel)(C, st, ton, rng(same(g.s, st.r, st.a, si)), si);
  });
  const N = [], r = rng(same(g.s, 'hand')), jit = (g.zu ?? 0.5) * 0.013, sw = g.sw || 0; for (const q of roh) { let b = q[0]; if (sw) { const m = mod(b + 1e-6, 0.5); if (Math.abs(m - 0.25) < 0.02) b += sw * 0.25; } const s = spuren[q[4]], a = sek(b), e = sek(q[0] + q[1]), j = q[6] & VON ? 0 : ({ schlag: 0.3, geste: 0, mel: 0.6 }[s.rolle] ?? 0.8) * jit, hand = klemm(gauss(r), -2, 2) * j, beg = Math.max(0, a + hand + q[5]); N.push([beg, Math.max(0.05, e - a - (q[6] & NACH ? hand : 0)), q[2], klemm(q[3] * (1 + 0.05 * klemm(gauss(r), -2, 2)), 0.03, 1), q[4], q[6], q[7]]); } const O = N.map((_, i) => i).sort((x, y) => N[x][0] - N[y][0]);
  spuren.forEach((s) => { s.kurve = regler(C, g.st[s.st], s, C.kurven.get(s.st)).map(([x, f]) => [sek(x), f]); }); const ende = sek(ges);
  return begrenzeStimmen({ dauer: ende, spuren, N: O.map((i) => N[i]), teile: C.teile.map((S) => ({ b: S.b, v: S.v, a: sek(S.t), e: sek(S.t + S.l), kraft: S.e, t: S.t, l: S.l })), akkorde: C.AK.map((A) => ({ t: sek(A.t0), e: sek(A.t1), grund: A.grund, toene: A.toene, S: A.S })), schlag: roh.map((q) => q.slice(0, 5)).sort((a, b) => a[0] - b[0]), takt: T.l, sek, ges, ...(C.land && spaeter(C)) });
}
/** Was man braucht, um mitten im Spiel neu zu schreiben (spiele.js: schreibe): wann jeder Schlag kommt, die Töne der Melodie, wo eine Phrase beginnt, in der ein anderer singen darf */
const spaeter = (C) => ({ uhr: Array.from({ length: Math.floor(C.ges) + 1 }, (_, b) => C.sek(b)), weise: [...C.weisen].flatMap(([nr, M]) => M.map(([a, , m]) => [C.teile[nr].t + a, m])), phrasen: C.teile.filter((S) => 'ABC'.includes(S.b) && S.nr !== C.hi).flatMap((S) => Array.from({ length: Math.ceil(S.l / C.ph - 0.01) }, (_, i) => [S.t + i * C.ph, C.sek(S.t + i * C.ph)])) });
/** Form und Harmonie: Teile mit ihren Akkorden, und was sich alle Stimmen teilen */
function geruest(g) {
  const T = TAKTE[g.k], sty = STILE[g.ge] || STILE.eden, L0 = LEITERN[g.m] || LEITERN.ionisch, P0 = new Set((g.p || L0).map((x) => mod(x + g.g, 12))), teile = [], AK = [], zahl = {}; let t = 0;
  g.f.forEach(([b, n, e], nr) => { const dr = g.dr?.[b] || 0, v = (zahl[b] = (zahl[b] ?? -1) + 1), hs = g.h[b] || g.h.A, S = { b, v, nr, t, l: n * T.l, n, e, dr, ak: [] }; let x = 0, i = 0; while (x < S.l - 1e-3) { const [st, fa, d, ba] = hs[i++ % hs.length], q = klangstufe(L0, st, fa), l = Math.min(d * T.l, S.l - x), A = { t0: t + x, t1: t + x + l, grund: mod(q.grund + g.g + dr, 12), toene: q.toene.map((y) => mod(y + g.g + dr, 12)), st, fa }; A.bass = ba === undefined || ba === null ? A.grund : mod(L0[mod(ba, L0.length)] + g.g + dr, 12); A.S = vorrat(L0.map((y) => mod(y + g.g + dr, 12)), A); S.ak.push(A); AK.push(A); x += l; } S.P = dr ? new Set([...P0].map((y) => mod(y + dr, 12))) : P0; S.G = mod(g.g + dr, 12); teile.push(S); t += S.l; });
  const hi = teile.reduce((q, S) => (S.e > teile[q].e ? S.nr : q), 0), C = { g, T, sty, L0, teile, AK, hi, ges: t, land: null, ph: Math.max(2, g.ph || 4) * T.l, weisen: new Map(), gesang: new Map(), kurven: new Map() };
  C.akBei = (x) => { let a = 0, b = AK.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (AK[m].t0 <= x + 1e-4) a = m; else b = m - 1; } return AK[a]; }; return C;
}
/** Aus Schlägen werden Sekunden: Phrasen atmen, vor einem neuen Teil zögert es, der Schluss wird breit */
function zeit(C) {
  const { g, T, teile, ges, ph } = C, Q = 0.25, nq = Math.ceil(ges / Q) + 1, Z = new Float64Array(nq + 1), ru = g.ru || 0; for (let i = 0; i < nq; i++) { const b = i * Q; let f = 1 + ru * 0.1 * (Math.sin(Math.PI * (mod(b, ph) / ph)) ** 0.8 - 0.62); const rest = ges - b, rl = T.l * (ru > 0.1 ? 2 : 0.7); if (rest < rl) f *= misch(ru > 0.1 ? 0.6 : 0.82, 1, rest / rl); for (const S of teile) if (S.nr && b >= S.t - 1.5 && b < S.t && ru > 0.12) f *= 1 - 0.2 * ru * (1 - (S.t - b) / 1.5); Z[i + 1] = Z[i] + (Q * 60) / (g.t * f); }
  return (b) => { const x = klemm(b / Q, 0, nq - 1e-6), i = Math.floor(x); return Z[i] + (Z[i + 1] - Z[i]) * (x - i) + (b > nq * Q ? ((b - nq * Q) * 60) / g.t : 0); };
}
/** Die Kraft an einer Stelle (dB): der Teil, sein Weg zum nächsten, die Phrase */
function kraft(C, x) { const S = C.teile.find((q) => x < q.t + q.l - 1e-6) || C.teile[C.teile.length - 1], nx = C.teile[S.nr + 1], u = klemm((x - S.t) / S.l, 0, 1); let e = S.e + 0.05 * Math.sin(Math.PI * Math.min(1, u * 1.15)); if (nx) e += (nx.e - S.e) * 0.55 * glatt(0.7, 1, u); if (S.b === 'N') e -= 0.3 * u * u; return (e - 0.62) * 10.5 + 2.4 * (Math.sin(Math.PI * (mod(x, C.ph) / C.ph)) ** 1.2 - 0.5); }
/** Wo es unheimlich ist, kommt die Stimme aus dem Boden, auf dem sie steht: Was liegt, ist näher, die Melodie weiter weg. [Anteil der Kraft, dB] */
const UNHEIMLICH = { mel: [0.7, -1.5], flaeche: [0.62, 3], bass: [0.62, 2] };
/** Der Regler einer Spur: Kraft des Augenblicks, bei Schlagwerk gedämpft, dazu was die Rolle selbst atmet (KU: [[Schlag, dB]…]) */
function regler(C, st, s, KU) {
  const { T, ges } = C, [fak, heb] = (C.sty.fremd && UNHEIMLICH[s.rolle]) || [{ schlag: 0.5, geste: 0.35, mel: 0.75 }[s.rolle] ?? 1, 0], K = []; const bei = KU && ((x) => { let i = 0; while (i < KU.length - 2 && KU[i + 1][0] <= x) i++; const [a, u] = KU[i], [b, v] = KU[Math.min(KU.length - 1, i + 1)]; return b > a ? misch(u, v, klemm((x - a) / (b - a), 0, 1)) : u; }), X = new Set([ges + 2]); for (let x = 0; x <= ges; x += T.l / 2) X.add(x); if (KU) for (const [x] of KU) X.add(klemm(x, 0, ges)); for (const S of C.teile) { X.add(S.t); if (S.nr) X.add(S.t - 0.05); }
  for (const x of [...X].sort((a, b) => a - b)) K.push([x, x > ges ? 0.12 : 10 ** ((kraft(C, Math.min(x, ges - 0.01)) * fak + heb + (bei ? bei(x) : 0) + (C.land ? C.land.hub(x) : 0)) / 20)]); return K;
}

/** So viele Töne klingen höchstens zugleich. Ist es voll, muss der gehen, den man am wenigsten vermisst */
export const STIMMEN = 24;
export function begrenzeStimmen(P, max = STIMMEN) {
  const N = P.N, E = new Float64Array(N.length), A = []; let mx = 0; for (let i = 0; i < N.length; i++) { const [a, d, m, , s] = N[i], sp = P.spuren[s]; E[i] = a + (haelt(sp.i) ? d + 0.35 : daempft(sp.i) ? Math.min(d + loeschen(sp.i) * 1.6, klingt(sp.i, m)) : klingt(sp.i, m)); }
  for (let i = 0; i < N.length; i++) { const t = N[i][0]; for (let j = A.length - 1; j >= 0; j--) if (E[A[j]] <= t) A.splice(j, 1); if (A.length >= max) { let b = -1, bw = 1e9; A.forEach((k, j) => { const [a, d, , v, s] = N[k], sp = P.spuren[s], w = v * 10 ** (sp.l / 20) * (haelt(sp.i) ? 1.6 : Math.exp(-(t - a) * 1.6)) * (sp.rolle === 'mel' ? 6 : sp.rolle === 'bass' ? 3 : 1) * (a + d > t ? 1.5 : 1); if (w < bw) { bw = w; b = j; } }); E[A[b]] = t + 0.02; A.splice(b, 1); } A.push(i); if (A.length > mx) mx = A.length; } P.enden = E; P.stimmen = mx; return P;
}
/**
 * Eine Partitur zum Verschicken: Noten als Zahlenfeld (spiele.js: FELD). ab: nur, was von diesem Schlag an erklingt. Geschnitten wird knapp davor, denn niemand spielt auf die
 * Tausendstel genau; naht sagt, wo (s). @returns {[object, ArrayBuffer[]]}
 */
export function packe(P, ab = null) { const naht = ab === null ? null : P.sek(ab) - 0.04, K = P.N.map((_, k) => k).filter((k) => naht === null || P.N[k][0] >= naht), F = new Float32Array(K.length * 8); K.forEach((k, j) => { const q = P.N[k]; F.set(q.slice(0, 5), j * 8); F[j * 8 + 5] = P.enden[k]; F[j * 8 + 6] = q[5] || 0; F[j * 8 + 7] = q[6] || 0; }); return [{ dauer: P.dauer, spuren: P.spuren, F, teile: (P.teile || []).map(({ b, v, a, e, kraft: k }) => ({ b, v, a, e, kraft: k })), akkorde: (P.akkorde || []).map(({ t, e, grund, toene, S }) => ({ t, e, grund, toene, S: S ? [...S] : [] })), raum: P.raum, nass: P.nass, pg: P.pg || 0, ...(P.uhr && { naht, uhr: P.uhr, weise: P.weise, phrasen: P.phrasen }) }, [F.buffer]]; }

// ─────────────────────────────────────────────────────────────────────────────────────── Die Melodie ──
/** Die Melodie eines Teils in Schlägen; jeder Buchstabe hat seine eigene, die beim Wiederkommen dieselbe ist (auf Reisen dasselbe Motiv, vom Land gebogen). @returns {Array} [[Beginn, Dauer, Tonhöhe, Betonung, Atem danach?]…] */
function weise(C, S) {
  const { g, T, sty, land } = C, k = land ? S.nr : `${S.b}|${S.n}|${S.dr}`; let M = C.weisen.get(k); if (M) return M; const o = g.o, r = rng(same(g.s, 'weise', S.b));
  const fest = g.th && THEMEN[sty.thema]?.[S.b]?.m; if (fest) { const base = 12 * Math.round((o - 7 - g.g) / 12) + g.g + S.dr; M = fest.filter((x) => x[0] < S.l).map(([a, d, h], i, L) => [a, d, base + h, gewicht(T, a), !L[i + 1] || L[i + 1][0] - a - d > 0.3]); C.weisen.set(k, M); return M; }
  const mo = g.mo[S.b === 'A' || g.mo.length < 2 ? 0 : S.b === 'B' ? 1 : g.mo.length > 2 ? 2 : 1], l = mo.reduce((a, x) => a + x[0], 0), pl = g.pl[S.b] || g.pl.A, E = [], n = Math.max(1, Math.round(S.l / l)), arc = g.bo?.[S.b] || [0, 2, 4, 0];
  for (let j = 0; j < n; j++) { const last = j === n - 1, half = n >= 4 && j === n / 2 - 1, [op, kk] = last ? ['k', 0] : pl[j % pl.length] || ['g', 0], U = einheit(mo, op, kk, l), z0 = o + (arc[Math.floor((j / n) * arc.length)] || 0) * 1.75 + (op === 's' ? kk * 1.7 : 0); let h = 0; U.forEach(([a, d, s], i) => { if (i) h += s; const x = j * l + a; if (x >= S.l - 0.05) return; const A = C.akBei(S.t + x), e = last && i === U.length - 1; E.push({ t: x, d: Math.min(d, S.l - x), s, neu: !i, ziel: z0 + klemm(h, -5, 5) * 1.5, w: gewicht(T, x), A, S: A.S, G: S.G, atem: i === U.length - 1 && (j % 2 === 1 || last || d >= T.l * 0.5), ende: e ? (sty.offen || g.h[S.b]?.[g.h[S.b].length - 1]?.[0] ? 'offen' : 'zu') : half && i === U.length - 1 ? 'offen' : null }); }); }
  if (land) { const erst = C.teile.find((q) => q.b === S.b && q.n === S.n && q.dr === S.dr), P = [...Array(128).keys()].filter((m) => S.P.has(mod(m, 12))), wo_ = (m) => P.findIndex((x) => x >= m); land.neige(E, S.t, o, erst === S ? null : { M: weise(C, erst), t0: erst.t }, (a, b) => wo_(b) - wo_(a)); } const L = suche(E, { P: S.P, lo: o - 9, hi: o + 12, r, weit: sty.weit }); M = E.map((e, i) => [e.t, e.d, L[i], e.w, e.atem]).filter((x) => x[2] !== undefined); C.weisen.set(k, M); return M;
}
const ueber = (S, m) => { for (let q = m + 1; q < m + 4; q++) if (S.has(mod(q, 12))) return q; return m + 2; }, unter = (S, m) => { for (let q = m - 1; q > m - 4; q--) if (S.has(mod(q, 12))) return q; return m - 2; };
/**
 * Wie sie in diesem Teil gesungen wird – für alle, die sie mitspielen, gleich. Lange Töne auf der Eins kommen gern als Vorhalt von oben, beim
 * Wiederkommen füllen Durchgänge die Sprünge, und wo eine Phrase zu Ende ist, wird geatmet
 */
function gesang(C, S) {
  let o = C.gesang.get(S.nr); if (o) return o; const { g, sty } = C, r = rng(same(g.s, 'gesang', S.b, S.v)), z = g.th ? 0 : sty.zier * 0.5 + S.v * 0.14, M = weise(C, S); o = [];
  M.forEach(([a, d, m, w, atem], i) => {
    const A = C.akBei(S.t + a), nx = M[i + 1], pv = M[i - 1], fest = A.toene.includes(mod(m, 12)); if (!g.th && fest && d >= 1.9 && w >= 0.6 && (!pv || Math.abs(pv[2] - m) > 0) && r() < sty.seufz) { const u = ueber(A.S, m), h = d >= 3 ? 1 : d * 0.5; if (u - m <= 2 && u - m > 0) { o.push([a, h, u, w, false], [a + h, d - h, m, 0.3, atem]); return; } }
    if (d >= 1 && nx && !atem && Math.abs(nx[2] - m) >= 3 && Math.abs(nx[2] - m) <= 5 && Math.abs(nx[0] - a - d) < 0.1 && r() < z) { const q = nx[2] > m ? ueber(A.S, m) : unter(A.S, m), h = d >= 1.5 ? 0.5 : d / 2; o.push([a, d - h, m, w, false], [a + d - h, h, q, 0.2, false]); return; }
    if (d >= 1.45 && r() < z * 0.7) { const u = ueber(A.S, m), h = 0.25; o.push([a, h * 2, m, w, false], [a + h * 2, h, u, 0.2, false], [a + h * 3, d - h * 3, m, 0.3, atem]); return; }
    if (sty.zier > 0.1 && d >= 0.75 && r() < sty.zier * 0.45) { const u = r() < 0.6 ? ueber(A.S, m) : unter(A.S, m), h = Math.min(0.14, d * 0.2); o.push([a, h, u, w * 0.8, false], [a + h, d - h, m, w, atem]); return; } o.push([a, d, m, w, atem]);
  });
  // Lücken schließen, wo keine Pause gemeint ist; atmen, wo die Phrase endet
  o.forEach((q, i) => { const nx = o[i + 1]; if (nx && nx[0] - q[0] - q[1] > 0.01 && nx[0] - q[0] - q[1] < 0.3) q[1] = nx[0] - q[0]; if (q[4]) { const bis = nx ? nx[0] : S.l; q[1] = Math.max(q[1] * 0.6, Math.min(q[1], bis - q[0] - Math.min(0.45, q[1] * 0.25))); } }); C.gesang.set(S.nr, o); return o;
}
/** Um wie viele Oktaven diese Stimme die Melodie versetzt spielt */
const oktave = (C, st, M) => 12 * Math.round((st.o - (C.land ? C.g.o : mittel(M.map((x) => x[2])))) / 12);
const singt = (C, S) => C.g.st.find((q) => q.r === 'mel' && q.a !== 'oktav' && dabei(q, S) && !(S.b === 'N' && !C.g.th));
/** In welcher Höhe die Melodie in diesem Teil liegt: Danach richten sich alle anderen */
function hoehe(C, S) { const st = singt(C, S); if (!st) return C.g.o; if (C.land) return C.g.o + oktave(C, st); const M = gesang(C, S); return M.length ? mittel(M.map((x) => x[2])) + oktave(C, st, M) : C.g.o; }
/** Schreibt eine Linie: Was ohne Lücke aufeinanderfolgt, wird gebunden; derselbe Ton zweimal bekommt einen neuen Bogen. L: [[Schlag, Dauer, Tonhöhe, Stärke]…] */
function linie(ton, i, L, { kurz = 0, ...o } = {}) { const halt = haelt(i), f = RUTSCH[familie(i)] || 0; let p = null, pq = null; for (const [t, d0, m, v] of L) { const d = kurz && d0 <= 1 ? d0 * misch(1, 0.55, kurz) : d0, bind = halt && p && Math.abs(p[0] + p[1] - t) < 0.02 && p[2] !== m; if (p && Math.abs(p[0] + p[1] - t) < 0.02 && !bind) pq[1] = Math.max(0.1, p[1] - 0.09); if (bind) pq[6] |= NACH; pq = ton(t, d, m, v, { ...o, i, mk: bind ? VON : 0, gl: bind ? klemm(m - p[2], -5, 5) * f : 0 }); p = [t, d, m]; } }

/** Was gleich wieder verklingt, muss als Melodie lauter sein, damit es trägt (dB) */
const LAUTER = { klavier: 2, vibraphon: 2, harfe: 3, celesta: 3, marimba: 3, laute: 3 };

const ROLLE = {
  /** Singt die Melodie; a 'oktav': eine Oktave tiefer mit */
  mel(C, st, ton, r) {
    const { g, sty } = C, halt = haelt(st.i); C.teile.forEach((S) => {
      if (!dabei(st, S)) return; if (S.b === 'N' && !g.th) { if (st.a !== 'oktav' && !sty.fremd) schluss(C, S, st, ton); return; } const M = gesang(C, S); if (!M.length) return; const haupt = singt(C, S); let um = oktave(C, st, M); if (st.a === 'oktav' && haupt) { um = oktave(C, haupt, M) - 12; const [lo, hi] = umfang(st.i), a = Math.min(...M.map((x) => x[2])) + um, b = Math.max(...M.map((x) => x[2])) + um; if (a < lo) um += 12; else if (b > hi) um -= 12; }
      const top = Math.max(...M.map((x) => x[2])), V = M.map((x) => klemm(0.6 + 0.2 * x[3] + 0.16 * klemm((x[2] - g.o) / 9, -1, 1) + (x[2] === top ? 0.05 : 0) + 0.03 * r(), 0.2, 1)), singe = (i, L, u, o) => { const h = haelt(i); linie(ton, i, L.map((x) => [S.t + x[0], h ? x[1] : Math.max(x[1], 0.9), x[2] + u, V[M.indexOf(x)]]), o); }; if (!C.land || S.nr === C.hi || st.a === 'oktav') { singe(st.i, M, um, { kurz: halt ? g.ku || 0 : 0 }); return; }
      const gegen = g.st.find((q) => q.r === 'gegen' && dabei(q, S))?.i; for (const [art, L] of C.land.stimmen(M, S.t)) { const W0 = sty.boden[art], W1 = W0?.filter((x) => x !== gegen), W = W1?.length ? W1 : W0, i = W ? W[same(g.s, 'boden', S.nr, art) % W.length] : st.i; singe(i, L, i === st.i ? um : 12 * Math.round(((SANG[i] ?? 72) - g.o) / 12), { l: LAUTER[i] || 0 }); }
    });
  },
  /** Die zweite Stimme: eine Linie aus langen Tönen, frei dagegen, in Terzen darunter oder versetzt hinterher */
  gegen(C, st, ton, r) {
    const { T, g } = C; C.teile.forEach((S) => {
      if (!dabei(st, S)) return; const M = gesang(C, S), lage = hoehe(C, S), haupt = singt(C, S); if (!haupt || !M.length) return; const um = oktave(C, haupt, M), mel = (x, eps = 0.05) => { let q = M[0]; for (const y of M) if (y[0] <= x + eps) q = y; else break; return q; };
      if (st.a === 'terzen') { linie(ton, st.i, M.map(([a, d, m, w]) => { const A = C.akBei(S.t + a); let q = null; for (const s of [3, 4, 8, 9, 5, 7]) { const x = m + um - s; if (A.S.has(mod(x, 12)) && (w < 0.6 || A.toene.includes(mod(x, 12)))) { q = x; break; } } return q === null ? null : [S.t + a, d, q, 0.5 + 0.16 * w]; }).filter(Boolean), { kurz: g.ku || 0 }); return; }
      if (st.a === 'kanon') { const v = T.l, d8 = lage > 70 ? -12 : 12; linie(ton, st.i, M.filter((x) => x[0] + v < S.l - 0.1).map(([a, d, m, w]) => { const A = C.akBei(S.t + a + v); let q = m + um + d8; if (!A.S.has(mod(q, 12))) q = unter(A.S, q); if (w > 0.6 && d > 0.9 && !A.toene.includes(mod(q, 12))) for (let e = 1; e < 5; e++) { if (A.toene.includes(mod(q - e, 12))) { q -= e; break; } if (A.toene.includes(mod(q + e, 12))) { q += e; break; } } return [S.t + a + v, Math.min(d, S.l - a - v), q, 0.42 + 0.14 * w]; })); return; }
      // Raster: ein Ton je Akkord, in langen Akkorden zwei; frei bewegt sich dort, wo die Melodie liegen bleibt
      const E = [], o = lage < 66 ? Math.max(st.o, lage + 9) : Math.min(st.o, lage - 9); for (const A of S.ak) { const l = A.t1 - A.t0, k = st.a === 'frei' || S.e > 0.75 ? (l >= 3.4 ? 2 : 1) : l >= 7 ? 2 : 1; for (let j = 0; j < k; j++) { const a = A.t0 - S.t + (j * l) / k, d = l / k; if (st.a === 'frei' && mel(a)[1] > 1.4 && d >= 1.9 && r() < 0.6) E.push([a, d / 2, A], [a + d / 2, d / 2, A]); else E.push([a, d, A]); } }
      const L = []; let p = null, p2 = null; for (const [a, d, A] of E) { const q = mel(a), mm = q[2] + um, vor = mel(a - 0.1), dm = Math.sign(q[2] - vor[2]); let b = null, bc = 1e9; for (let m = Math.round(o) - 9; m <= Math.round(o) + 9; m++) { const pc = mod(m, 12); if (!A.S.has(pc)) continue; const iv = mod(mm - m, 12), a2 = p === null ? 0 : Math.abs(m - p); let c = r() * 0.35 + (A.toene.includes(pc) ? (pc === A.toene[1] ? -0.3 : pc === A.grund ? 0.25 : 0) : 1.9) + (iv === 1 || iv === 11 ? 2.6 : iv === 6 ? 1 : iv === 2 || iv === 10 ? 0.8 : iv === 0 ? 0.9 : iv === 7 || iv === 5 ? 0.35 : 0) + (a2 > 7 ? 1.6 : a2 > 2 ? 0.3 * (a2 - 2) : a2 === 0 && p !== null ? 0.5 : 0) + ((m - o) / 7) ** 2 * 0.5 + (Math.abs(m - mm) < 3 ? 2.5 : 0); if (dm && p !== null && Math.sign(m - p) === dm) c += 0.35; if (p2 !== null && m === p2) c += 0.25; if (c < bc) { bc = c; b = m; } } if (b === null) continue; const z = L[L.length - 1]; if (z && z[2] === b && z[1] < 8 && Math.abs(z[0] + z[1] - S.t - a) < 0.02) z[1] += d; else L.push([S.t + a, d, b, 0.52 + 0.1 * gewicht(T, a)]); p2 = p; p = b; } if (L.length) { const z = L[L.length - 1]; z[1] = Math.max(0.5, z[1] - 0.2); } linie(ton, st.i, L);
    });
  },
  /** Was liegt: vier, fünf Stimmen, jede auf dem kürzesten Weg; choral hält gemeinsame Töne, atmend schwillt mit jedem Akkord */
  flaeche(C, st, ton, r, si) {
    const { T, g } = C, KU = []; if (st.a === 'schatten') { schatten(C, st, ton, r, KU); C.kurven.set(si, KU); return; } let vor = null, liegt = []; const setz = (q, nach) => { if (q) ton(q.t, q.d, q.m, q.v, { mk: (q.von ? VON : 0) | (nach ? NACH : 0) }); }, los = () => { liegt.forEach((q) => setz(q, false)); liegt = []; };
    C.teile.forEach((S) => {
      if (!dabei(st, S)) { los(); vor = null; return; } if (st.a === 'bordun') { los(); const l = T.l * (g.t < 80 ? 2 : 4), b = st.o + mod(S.G - st.o, 12) - (mod(S.G - st.o, 12) > 6 ? 12 : 0); for (let x = 0; x < S.l - 0.1; x += l) { const d = Math.min(l, S.l - x); ton(S.t + x, d * 1.03, b, 0.62); ton(S.t + x, d * 1.03, b + 7, 0.52); if (S.e > 0.55) ton(S.t + x, d, b + 12, 0.42); KU.push([S.t + x, -2.5], [S.t + x + d * 0.5, 1.5]); } return; }
      const lage = hoehe(C, S), n = klemm((st.z || 4) + (S.e > 0.78 ? 1 : 0) - (S.e < 0.4 ? 1 : 0), 2, 5), o = lage < 65 ? klemm(lage + 10, 66, 74) : Math.min(st.o, lage - 7);
      for (const A of S.ak) { const L = lege(A, n, o, vor), l = A.t1 - A.t0, alt = liegt; vor = L; liegt = L.map((m, j) => { const p = alt[j]; if (st.a === 'choral' && p && p.m === m && p.d < 14 && Math.abs(p.t + p.d - A.t0) < 0.02) { p.d += l; return p; } const bind = !!p && Math.abs(p.t + p.d - A.t0) < 0.02 && st.a === 'choral' && p.m !== m; setz(p, bind); return { t: A.t0, d: l, m, v: 0.56 + 0.08 * r(), von: bind }; }); alt.slice(L.length).forEach((q) => setz(q, false)); if (st.a === 'atmend') KU.push([A.t0, -4.5], [A.t0 + l * 0.5, 1.6], [A.t1 - 0.05, -4]); }
    }); los(); if (KU.length) C.kurven.set(si, KU);
  },
  /** Figuren aus gebrochenen Akkorden: Wellen, Muster, ein Ostinato, langsam gerollte Akkorde, ein Puls */
  arp(C, st, ton, r) {
    const { T } = C, ra = st.ra || 0.5, mu = st.mu?.length ? st.mu : [0, 1, 2, 3], kurz = st.i === 'spiccato' || st.i === 'pizzicato' || st.i === 'marimba'; let vor = null; C.teile.forEach((S) => {
      if (!dabei(st, S)) return; const tief = hoehe(C, S) < 64 ? 5 : 0; if (st.a === 'riff') { const L = C.L0, b = st.o + mod(S.G - st.o, 12) - (mod(S.G - st.o, 12) > 6 ? 12 : 0), n = Math.round(T.l / ra); for (let x = 0, k = 0; x < S.l - 0.01; x += ra, k++) { const s = mu[k % Math.max(n, mu.length)]; if (s === undefined || s < -20) continue; const A = C.akBei(S.t + x); let m = b + L[mod(s, L.length)] + 12 * Math.floor(s / L.length); if (!A.S.has(mod(m, 12))) m = unter(A.S, m); ton(S.t + x, ra, m, 0.5 + 0.36 * gewicht(T, x)); if (S.e > 0.78) ton(S.t + x, ra, m + 12, 0.34 + 0.3 * gewicht(T, x)); } return; }
      for (const A of S.ak) {
        const l = A.t1 - A.t0, lo = Math.round(st.o + tief - (st.a === 'welle' || st.a === 'gebrochen' || st.a === 'harfe' ? 12 : st.a === 'rollen' ? 10 : 7)), quint = mod(A.grund + 7, 12), K = []; for (let m = lo; m < lo + 42 && K.length < 11; m++) if (A.toene.includes(mod(m, 12)) && (m > 51 || mod(m, 12) === A.grund || mod(m, 12) === quint || mod(m, 12) === A.bass)) K.push(m); while (K.length > 4 && mod(K[0], 12) !== A.bass && mod(K[0], 12) !== A.grund) K.shift(); if (!K.length) continue;
        if (st.a === 'rollen') { for (let x = 0; x < l - 0.4; x += Math.max(2, T.l)) { const n = Math.min(K.length, x ? 4 : 6), ab = x ? Math.min(2, K.length - n) : 0; for (let j = 0; j < n; j++) ton(A.t0 + x, Math.min(l - x, 6), K[ab + j], (x ? 0.36 : 0.48) + 0.03 * j, { sek: j * (0.055 + 0.02 * r()) }); } continue; }
        if (st.a === 'puls') { const L = lege(A, 3, st.o + 4 + tief, vor, true); vor = L; const n = Math.round(l / 0.5); for (let j = 0; j < n; j++) { const x = A.t0 + j * 0.5, w = gewicht(T, x - S.t); L.forEach((m, k) => ton(x, kurz ? 0.45 : 0.6, m, 0.34 + 0.24 * w - (k === 1 ? 0.05 : 0), { sek: k * 0.004 })); } continue; }
        const n = Math.max(1, Math.round(l / ra)); if (st.a === 'welle') { const q = Math.max(1, Math.ceil(n / Math.min(16, Math.max(4, Math.round(T.l / ra))))), je = Math.ceil(n / q), h0 = Math.min(K.length, (je >> 1) + 1); let h = h0; for (let j = 0; j < n; j++) { if (C.land && j % je === 0) { const u = C.land.bei(A.t0 + (j + je / 2) * ra); h = u ? klemm(h0 + Math.round((u.hoch - 0.5) * 6), 3, K.length) : h0; } const um = Math.max(1, 2 * h - 2), z = (j % je) % um, k = z < h ? z : um - z, u = (j % je) / je; ton(A.t0 + j * ra, Math.min(4, l - j * ra + 0.3), K[k], 0.36 + 0.16 * Math.sin(Math.PI * u) + (j ? 0 : 0.12) + 0.04 * r()); } continue; }
        for (let j = 0; j < n; j++) { const x = A.t0 + j * ra, s = mu[Math.round((x - S.t) / ra) % mu.length]; if (s < 0) continue; const u = s > 1 && C.land?.bei(x), w = gewicht(T, x - S.t), m = K[klemm(s + (u ? Math.round((u.hoch - 0.5) * 4) : 0), 0, K.length - 1)]; ton(x, kurz ? ra : Math.min(4, l - j * ra + 0.3), m, kurz ? 0.42 + 0.34 * w + 0.04 * r() : 0.38 + 0.14 * w + 0.05 * r()); if (S.e > 0.8 && m + 12 < 86 && (st.i === 'spiccato' || w >= 0.35)) ton(x, kurz ? ra : 2, m + 12, 0.3 + 0.26 * w * (kurz ? 1 : 0.4)); }
      }
    });
  },
  /** Angeschlagene Akkorde im Takt eines Tanzes, nah beieinander gelegt */
  akk(C, st, ton, r) {
    const { T } = C, M = { walzer: () => { const F = []; let p = 0; T.g.forEach((q, j) => { if (j) F.push([p, 0.7, 0.46]); p += q; }); return F; }, nachschlag: () => { const F = []; let p = 0; for (const q of T.g) { if (q > 1.2) F.push([p + 0.5, 0.4, 0.38], [p + 1, 0.45, 0.52]); else F.push([p + 0.5, 0.45, 0.48]); p += q; } return F; }, habanera: () => [[0.75, 0.4, 0.38], [1.5, 0.5, 0.46], [2.5, 0.4, 0.36], [3, 0.8, 0.46]].filter((x) => x[0] < T.l), weich: () => [[0, 1.6, 0.46], [1.75, 0.6, 0.34], [2.5, 1.4, 0.42]].filter((x) => x[0] < T.l) }[st.a]?.() || [[0, T.l * 0.9, 0.48]]; let vor = null; const L = new Map(); C.teile.forEach((S) => { if (!dabei(st, S)) return; for (let x0 = 0; x0 < S.l - 0.05; x0 += T.l) for (const [x, d, v] of M) { if (x0 + x >= S.l - 0.05) continue; const A = C.akBei(S.t + x0 + x); if (!L.has(A)) L.set(A, (vor = lege(A, st.z || 3, st.o, vor, true))); L.get(A).forEach((m, k) => ton(S.t + x0 + x, d, m, v * (0.94 + 0.12 * r()), { sek: k * (st.i === 'laute' ? 0.014 : 0.006) })); } });
  },
  /** Der Grund: lange Bögen auf dem Akkordbass, oder gezupft im Muster eines Tanzes */
  bass(C, st, ton, r, si) {
    const { T, g } = C, KU = []; let p = st.o; const nah = (pc, um = p) => { let b = st.o, bd = 99; for (let m = st.o - 8; m <= st.o + 8; m++) if (mod(m, 12) === pc) { const d = Math.abs(m - um) + 0.35 * Math.abs(m - st.o); if (d < bd) { bd = d; b = m; } } return b; }, L = [], voll = [];
    C.teile.forEach((S) => { if (!dabei(st, S)) return; if (st.a === 'bordun') { const l = T.l * (g.t < 80 ? 2 : 4), b = nah(S.G, st.o); for (let x = 0; x < S.l - 0.1; x += l) { const d = Math.min(l, S.l - x); ton(S.t + x, d * 1.02, b, 0.6); if (C.sty.fremd) { if (r() < 0.4 * S.e) ton(S.t + x + d * 0.35, d * 0.6, b + (r() < 0.6 ? 1 : 6), 0.44); KU.push([S.t + x, -10 + 5 * r()], [S.t + x + d * (0.4 + 0.25 * r()), 1 + 2 * r()], [S.t + x + d - 0.05, -9]); } } return; }
      S.ak.forEach((A, ai) => { const l = A.t1 - A.t0, b = nah(A.bass), q = A.toene.includes(mod(A.grund + 7, 12)) ? 7 : A.toene.includes(mod(A.grund + 6, 12)) ? 6 : 12, f = A.bass === A.grund ? (b + q > st.o + 11 ? b + q - 12 : b + q) : b; p = b; const ps = (x, d, m, v) => { if (x < l - 0.02) ton(A.t0 + x, Math.min(d, l - x), m, v); };
        if (st.a === 'liegend') { const z = L[L.length - 1]; if (z && z[2] === b && Math.abs(z[0] + z[1] - A.t0) < 0.02 && z[1] < 10) z[1] += l; else L.push([A.t0, l, b, 0.6]); if (S.e > 0.72) voll.push([A.t0, l, b + 12, 0.5]); return; }
        for (let x0 = 0; x0 < l - 0.05; x0 += T.l) { if (st.a === 'grundquint') { const h = T.l === 3 && T.g.length === 2 ? 1.5 : T.l >= 4 ? 2 : T.l; ps(x0, h * 0.95, b, 0.66); if (h < T.l) ps(x0 + h, h * 0.9, f, 0.52); } else if (st.a === 'walzer') ps(x0, 0.95, (Math.round(x0 / T.l) + ai) % 2 && f !== b ? f : b, 0.66); else if (st.a === 'puls') { for (let x = 0, w = 0; w < T.g.length; x += T.g[w++]) ps(x0 + x, T.g[w] * 0.92, b, 0.44 + 0.24 * T.s[w]); } else if (st.a === 'achtel') { for (let x = 0; x < T.l; x += 0.5) ps(x0 + x, 0.42, x % 1 === 0.5 && r() < 0.18 ? b + 12 : b, x % 1 ? 0.48 : 0.62); } else if (st.a === 'synkope' || st.a === 'habanera') { for (const [x, d, w] of st.a === 'habanera' ? [[0, 0.7, 0], [0.75, 0.25, 1], [1, 0.5, 2], [1.5, 0.5, 1], [2, 0.7, 0], [2.75, 0.25, 1], [3, 1, 2]] : [[0, 1.3, 0], [1.5, 0.5, 0], [2.5, 1, 1], [3.5, 0.4, 0]]) if (x < T.l) ps(x0 + x, d, w === 0 ? b : w === 1 ? f : b + (b + 12 <= st.o + 10 ? 12 : 0), x ? 0.48 : 0.66); } else if (st.a === 'gang') { const nx = S.ak[(ai + 1) % S.ak.length], z = nah(nx.bass, b), n = Math.min(Math.round(l - x0), Math.round(T.l)), G = []; for (let m = b - 7; m <= b + 9; m++) if (A.toene.includes(mod(m, 12))) G.push(m); let m = x0 ? G[Math.floor(r() * G.length)] : b; for (let x = 0; x < n; x++) { ps(x0 + x, 0.9, m, x ? 0.46 : 0.6); if (x === n - 2) m = z + (r() < 0.5 ? 1 : -1) * (A.S.has(mod(z + 1, 12)) ? 1 : 2); else { const c = G.filter((y) => y !== m).sort((u, v) => Math.abs(u - m) - Math.abs(v - m)); m = c[Math.floor(r() * Math.min(3, c.length))] ?? b; } } } else ps(x0, T.l, b, 0.6); } }); });
    if (KU.length) C.kurven.set(si, KU); if (L.length) linie(ton, st.i, L); if (voll.length && st.i === 'baesse') linie(ton, 'celli', voll.reduce((o, q) => { const z = o[o.length - 1]; if (z && z[2] === q[2] && Math.abs(z[0] + z[1] - q[0]) < 0.02 && z[1] < 10) z[1] += q[1]; else o.push(q); return o; }, []), { l: -5 });
  },
  /** Licht obenauf: verdoppelt die Spitzen der Melodie oder antwortet mit einem gebrochenen Akkord, wenn sie liegen bleibt */
  glanz(C, st, ton, r) {
    if (st.a === 'metall') { metall(C, st, ton, r); return; }
    C.teile.forEach((S) => { if (!dabei(st, S)) return; const haupt = singt(C, S), M = haupt ? gesang(C, S) : [], um = haupt ? oktave(C, haupt, M) : 0; if (st.a === 'doppel' && M.length) { const eins = /roehren|handglocken/.test(st.i) ? 0.95 : 0.6; for (const [a, d, m, w] of M) if (w >= eins || (eins < 0.9 && m - C.g.o > 5)) ton(S.t + a, Math.max(1, d), m + um + (m + um < 74 ? 24 : 12), 0.42 + 0.16 * w); return; }
      const antwort = (x, l) => { const A = C.akBei(S.t + x), K = []; for (let m = st.o - 12; m <= st.o + 14; m++) if (A.toene.includes(mod(m, 12))) K.push(m); const n = Math.min(K.length, klemm(Math.floor(l / 0.25), 3, 6)), auf = r() < 0.7, b = Math.floor(r() * Math.max(1, K.length - n)); for (let k = 0; k < n; k++) ton(S.t + x + k * 0.25, 3, K[auf ? b + k : b + n - 1 - k], 0.36 + 0.03 * k + 0.05 * r()); }; let frei = 0; if (M.length) { for (const [a, d] of M) if (d >= 1.7 && a >= frei) { antwort(a + (d >= 2.4 ? 1 : 0.5), Math.min(1.5, d - 0.5)); frei = a + d + C.T.l; } } else for (const A of S.ak) if (A.t1 - A.t0 >= 1.9 && r() < 0.6) antwort(A.t0 - S.t + 1, 1.25); });
  },
  /**
   * Auf Reisen: Was unten vorbeizieht, blitzt auf – in der Farbe des Bodens, so hoch wie die Kante, auf seiner Seite, und die andere Seite antwortet leise. Ob eine Stelle
   * leuchtet, hängt nur an ihr selbst und nicht an dem, was davor kam: Sonst änderte jeder Blick nach vorn, was längst geplant ist
   */
  licht(C, st, ton) {
    const { land, sty, g, T } = C; if (!land) return; C.teile.forEach((S) => {
      if (!dabei(st, S)) return; for (let x = 0; x < S.l - 0.1; x += 0.5) {
        const q = land.bei(S.t + x), z = rng(same(g.s, 'licht', S.nr, x)); if (!q || z() > (st.d || 0.3) * (0.5 + 0.7 * S.e) * (gewicht(T, x) > 0.3 ? 1.25 : 0.7)) continue; const i = sty.licht[q.art]; if (!i) continue; const A = C.akBei(S.t + x), ziel = 63 + 27 * q.hoch, K = []; for (let m = 58; m <= 98; m++) if (A.toene.includes(mod(m, 12))) K.push(m);
        const k = K.reduce((b, m, j) => (Math.abs(m - ziel) < Math.abs(K[b] - ziel) ? j : b), 0), v = 0.4 + 0.14 * z(), b = Math.round(q.seite * 10) / 10; ton(S.t + x, 2, K[k], v, { i, b }); if (z() < 0.6) ton(S.t + x + 0.5, 2, K[klemm(k + (z() < 0.5 ? 1 : -1), 0, K.length - 1)], v * 0.62, { i, b: -b });
      }
    });
  },
  schlag(C, st, ton, r) {
    const { T } = C, n = Math.round(T.l * 4); C.teile.forEach((S) => { if (!dabei(st, S)) return; const Tk = Math.round(S.l / T.l); for (const [name, mu, ab] of st.mu || []) { if (!TROMMELN.includes(name) || S.e < (ab || 0)) continue; for (let b = 0; b < Tk; b++) { const letzt = b === Tk - 1 && C.g.t > 90 && Tk >= 4; for (let j = 0; j < n; j++) { const v = Number(mu[j % mu.length]) || 0, fuell = letzt && j >= n - 4 && ['schnarre', 'rahmen', 'pauke', 'dum', 'tek'].includes(name) && r() < 0.55; if (!v && !fuell) continue; if (v && v < 4 && r() < 0.2) continue; trommelt(ton, S.t + b * T.l + j * 0.25, 0.3, name, klemm(((v || 4 + (j - n + 4)) / 9) * (0.92 + 0.16 * r()), 0.05, 1)); } } } });
  },
  /** Übergänge: Was anschwillt, ist auf der Eins am lautesten (farben.js: SCHLAEGE nennt den Gipfel) */
  geste(C, st, ton, r) {
    const { T, teile, hi, g } = C, bps = g.t / 60, hat = (n) => st.mu?.includes(n), schlag = (n, x, v, auf = false) => { const s = auf ? SCHLAEGE[n]?.[1] || 0 : 0; if (x / bps >= s) trommelt(ton, x, 1, n, v, { sek: -s }); };
    teile.forEach((S) => {
      const vor = teile[S.nr - 1], auf = vor ? S.e - vor.e : 0, gipfel = S.nr === hi && S.nr > 0, steigt = vor && (auf >= 0.09 || gipfel); if (st.a === 'sog') { if (!steigt) return; const n = gipfel ? 'sog' : 'soghoch', g2 = SCHLAEGE[n][1]; if (S.t / bps > g2) ton(S.t, 1, STICHE.indexOf(n), gipfel ? 0.66 : 0.4, { sek: -g2 }); if (gipfel) ton(S.t, 1, STICHE.indexOf('hieb'), 0.6); return; } if (st.a === 'gliss') { if (!steigt || (r() > 0.75 && !gipfel)) return; const A = S.ak[0], L = [...A.S], n = 15, l = Math.min(1.6 * bps, T.l * 0.6, 2), K = []; for (let m = 52; m < 97 && K.length < n; m++) if (L.includes(mod(m, 12))) K.push(m); K.forEach((m, j) => ton(S.t - l * (1 - (j / K.length) ** 0.9), 1.2, m, 0.24 + 0.3 * (j / K.length))); return; }
      const G = S.G, tm = (pc) => { let b = 45; for (let m = 40; m <= 56; m++) if (mod(m, 12) === pc && Math.abs(m - 46) < Math.abs(b - 46) + (mod(b, 12) === pc ? 0 : 99)) b = m; return b; }; if (st.a === 'wirbel') { if (!steigt) return; const l = Math.min(T.l * (gipfel ? 1.5 : 1), vor.l), A = C.akBei(S.t - 0.1); for (let j = 0; j < 4; j++) ton(S.t - l + (j * l) / 4, l / 4 + 0.05, tm(A.bass), 0.16 + 0.2 * j, { mk: (j ? VON : 0) | (j < 3 ? NACH : 0) }); ton(S.t, 2, tm(G), gipfel ? 0.85 : 0.6, { i: 'pauken' }); return; }
      if (steigt) { const lang = hat('schwelllang') && (!hat('schwell') || gipfel); if (lang) schlag('schwelllang', S.t, gipfel ? 0.7 : 0.5, true); else if (hat('schwell')) schlag('schwell', S.t, gipfel ? 0.72 : 0.5, true); if (gipfel) { if (hat('crash')) schlag('crash', S.t, 0.62); if (hat('gran')) schlag('gran', S.t, 0.85); else if (hat('granleise')) schlag('granleise', S.t, 0.7); } else if (hat('dreieck')) schlag('dreieck', S.t, 0.4); if (hat('windspiel') && r() < 0.6) schlag('windspiel', S.t, 0.34, true); if (hat('schellen')) schlag('schellen', S.t, 0.5); } else if (vor && auf <= -0.2) { if (hat('tamtam')) schlag('tamtam', S.t, 0.42); else if (hat('granleise')) schlag('granleise', S.t, 0.46); }
    });
    if (st.a === 'schlag' && hat('granleise') && !hat('tamtam')) schlag('granleise', C.ges - (teile[teile.length - 1].ak.slice(-1)[0].t1 - teile[teile.length - 1].ak.slice(-1)[0].t0), 0.4);
  },
};
/** Ein Schlag. Die große Trommel sind zwei: Das Fell (60 bis 200 Hz) trägt auch aus dem Telefon, den Boden (45 Hz) spürt man nur mit Kopfhörern */
export function trommelt(ton, x, d, name, v, o) { const k = TROMMELN.indexOf(name); if (k < 0) return; if (name === 'gran' || name === 'granleise') { ton(x, d, TROMMELN.indexOf('bass'), v * 0.9, o); v *= 0.4; } ton(x, d, k, v, o); }
/** Zum Schluss noch einmal der Anfang der Melodie, langsamer, und dann nach Hause */
function schluss(C, S, st, ton) {
  const A = C.teile.find((q) => q.b === 'A'), M0 = A ? weise(C, A) : [], um = M0.length ? oktave(C, st, M0) : 0, z = Math.min(C.T.l, S.l / 3), K = M0.slice(0, S.l > C.T.l * 1.9 ? 4 : 0), L = []; let p = K.length ? K[0][2] + um : st.o, x = 0.5 * z; for (const [, d, m] of K) { if (x > S.l - z * 1.4) break; const a = C.akBei(S.t + x), q = a.S.has(mod(m, 12)) ? m + um : unter(a.S, m + um), l = klemm(d * 1.35, 0.75, 2.5); L.push([S.t + x, l, q, 0.52 - 0.02 * L.length]); x += l; p = q; } let b = p, bd = 99; for (let q = p - 7; q <= p + 7; q++) { const e = Math.abs(q - p) + (q > p ? 1 : 0); if (mod(q, 12) === S.G && e < bd) { bd = e; b = q; } }
  if (S.l - x > 0.8) L.push([S.t + x, S.l - x + 1, b, 0.46]); linie(ton, st.i, L);
}
/** Gestrichenes Metall, irgendwo im Raum: Es kommt, schwillt und geht, und je dunkler es wird, desto öfter */
function metall(C, st, ton, r) { const bps = C.g.t / 60, L = ['metall1', 'metall2', 'metall3', 'metall4', 'metall5', 'metall6', 'gongkratz', 'reibe3', 'oberton2', 'wimmern1']; let zuletzt = ''; C.teile.forEach((S) => { if (!dabei(st, S)) return; let x = (2 + 5 * r()) * bps; while (x < S.l - 1.5 * bps) { const n = L.filter((k) => k !== zuletzt)[Math.floor(r() * (L.length - 1))]; zuletzt = n; ton(S.t + x, 1, SCHAUER.indexOf(n), 0.34 + 0.36 * S.e + 0.1 * r()); x += (9 + 9 * r()) * (1.45 - S.e) * bps; } }); }
/** Die Fläche des Unheimlichen: tiefe Halbtöne, die einander ablösen, jeder schwillt für sich; darüber manchmal etwas Hohes, das zittert */
function schatten(C, st, ton, r, KU) {
  C.teile.forEach((S) => {
    if (!dabei(st, S)) return; const b0 = 45 + mod(S.G - 45, 12) - (mod(S.G - 45, 12) > 6 ? 12 : 0), O = st.i === 'tremolo' ? [12, 13, 18, 24, 25] : [0, 1, 6, 7, 13, 18], n = 2 + Math.round(2.5 * S.e); let x = 0; while (x < S.l - 0.5) { const l = Math.min((6 + 5 * r()) * (1.25 - 0.4 * S.e), S.l - x), A = C.akBei(S.t + x), W = O.slice().sort(() => r() - 0.5).slice(0, n).sort((a, b) => a - b); if (!W.includes(O[0]) && r() < 0.6) W[0] = O[0]; const ver = mod(A.grund - S.G, 12), sch = ver === 1 || ver === 6 ? ver : 0; W.forEach((w, j) => { const v = Math.min(l * 0.3, j * (0.4 + 0.8 * r())); ton(S.t + x + v, l - v + Math.min(1.2, S.l - x - l + 0.6), b0 + w + sch * (r() < 0.5 ? 1 : 0), 0.44 + 0.2 * S.e + 0.08 * r()); }); KU.push([S.t + x, -7], [S.t + x + l * (0.55 + 0.2 * r()), 1 + 2 * S.e], [S.t + x + l - 0.05, -6]); x += l; }
  });
}
