// Die Werkstatt: Aus vielen Weggabelungen, an denen verschiedene Versuche durchgespielt wurden, entsteht ein neues P.
//
// Jede Weggabelung ist eine kleine Tabelle: Versuche, ihre Merkmale zum damaligen Zeitpunkt und was sie am Ende wert waren. Gesucht wird ein Verfahren, das an diesen Stellen anders – und
// besser – gewählt hätte: ein neuer Ausdruck zum Bewerten (gesucht mit derselben Suche, mit der der Kern seit GENESIS I Regeln findet), andere Muster für Versuche, eine Verzweigung, andere Zweifel.
// Gelernt wird auf der einen Hälfte der Leben und bestätigt auf der anderen. Heraus kommen Vorschläge. Ob einer etwas taugt, zeigt sich nur in fremden Welten.
//
// Woher die Werte der Versuche stammen, ist der Werkstatt gleich: aus Rückschau-Welten, aus flachem Nachrechnen oder aus dem, was im eigenen Leben zu sehen war.

import { findeRang } from '../auswahl.js';
import { funktion } from '../funktion.js';
import { groesse, schluessel } from '../sprache.js';
import { KLASSEN } from './merker.js';
import { musterName } from './rueckschau.js';
import { GRENZEN, MERKMALE, NUR_LAGE, pruefeP, umfangP } from './verfahren.js';

const NF = MERKMALE.length;
/** Bringt Weggabelungen in Feldform. Jeder Versuch bekommt seinen Vorteil gegenüber dem Mittel seiner Weggabelung */
export function tafel(faelle) {
  const M = new Map(), muster = [], von = [0], F = [], U = [], T = [], H = []; faelle.forEach((c, i) => { const A = c.A.filter((a) => a.n > 0); if (A.length < 3) return; const u = A.map((a) => a.u / a.n), m = u.reduce((x, y) => x + y, 0) / u.length; A.forEach((a, j) => { F.push(a.f); U.push(u[j] - m); let t = -1; if (a.muster) { const k = musterName(a.muster); if (!M.has(k)) { M.set(k, muster.length); muster.push(a.muster); } t = M.get(k); } T.push(t); }); von.push(F.length); H.push(c.leben ?? i); });
  return { n: von.length - 1, von: Int32Array.from(von), F, U: Float64Array.from(U), T: Int16Array.from(T), muster, H: Int32Array.from(H) };
}
/** Was hätte ein Verfahren an diesen Weggabelungen im Mittel gebracht? W: Wert je Versuch · erlaubt: Muster, die es kennt (null: alle Versuche) */
function ertrag(t, W, erlaubt, halb = -1, nur = null) { let s = 0, n = 0; for (let c = 0; c < t.n; c++) { if (halb >= 0 && (t.H[c] & 1) !== halb) continue; if (nur && !nur[c]) continue; n++; let b = -1, m = -Infinity; for (let i = t.von[c]; i < t.von[c + 1]; i++) { if (erlaubt && (t.T[i] < 0 || !erlaubt[t.T[i]])) continue; if (W[i] > m) { m = W[i]; b = i; } } if (b >= 0) s += t.U[b]; } return n ? s / n : 0; }
const wertAlle = (t, a) => { const f = funktion(a), W = new Float64Array(t.F.length); for (let i = 0; i < W.length; i++) { const v = f(t.F[i]); W[i] = v === v ? v : -1e9; } return W; };

/** Was hätte dieses Verfahren an allen Weggabelungen im Mittel gebracht? Nur aus der Tabelle, ohne dass jemand lebt */
export function ertragVon(t, P) { const an = new Uint8Array(t.muster.length), N = new Map(t.muster.map((m, i) => [musterName(m), i])); let b = null; const f = (a) => { const g = funktion(a); return g; }; const geh = (S) => { for (const s of S) { if (s[0] === 'sammle') { const i = N.get(musterName(s[1])); if (i !== undefined) an[i] = 1; } else if (s[0] === 'bewerte') b = { f: f(s[1]) }; else if (s[0] === 'wenn') { const x = s[2].find((y) => y[0] === 'bewerte'), y = s[3].find((z) => z[0] === 'bewerte'); if (x && y) b = { c: f(s[1]), f: f(x[1]), g: f(y[1]) }; } } }; geh(P.schritte); if (!b) return -1; let s = [0, 0], n = [0, 0]; for (let c = 0; c < t.n; c++) { const w = b.c ? (b.c(t.F[t.von[c]]) > 0 ? b.f : b.g) : b.f; let best = -1, m = -Infinity; for (let i = t.von[c]; i < t.von[c + 1]; i++) { if (t.T[i] < 0 || !an[t.T[i]]) continue; const v = w(t.F[i]); if (v > m) { m = v; best = i; } } const h = t.H[c] & 1; n[h]++; if (best >= 0) s[h] += t.U[best]; } const x = s[0] / (n[0] || 1), y = s[1] / (n[1] || 1); return (x + y) / 2 * 0.5 + Math.min(x, y) * 0.5; }

/** Mittlerer Vorteil jedes Musters, mit seiner Unsicherheit. @returns [{ M, n, m, se }] die besten zuerst */
export function musterVorteil(t) { const n = t.muster.length, N = new Int32Array(n), S = new Float64Array(n), Q = new Float64Array(n); t.T.forEach((x, i) => { if (x < 0) return; N[x]++; S[x] += t.U[i]; Q[x] += t.U[i] ** 2; }); return t.muster.map((M, i) => { const m = S[i] / (N[i] || 1); return { M, n: N[i], m, se: Math.sqrt(Math.max(1e-9, Q[i] / (N[i] || 1) - m * m) / Math.max(1, N[i])) }; }).sort((a, b) => b.m - b.se * 0.5 - a.m + a.se * 0.5); }

/** Sucht Ausdrücke, die an den Weggabelungen das Bessere nach oben gebracht hätten. @returns [{ t, lernen, bestaetigt }] die besten zuerst */
export function sucheBewertung(t, { budget = 1.5e8, zahl = 40 } = {}) {
  const teil = (h) => { const L = []; for (let c = 0; c < t.n; c++) if ((t.H[c] & 1) === h) { const a = t.von[c], b = t.von[c + 1]; L.push({ posten: Array.from({ length: NF }, (_, j) => Array.from({ length: b - a }, (_, i) => t.F[a + i][j])), u: t.U.subarray(a, b) }); } return L; }, schaden = (c, w) => { let b = 0, m = -Infinity; for (let i = 0; i < w.length; i++) if (w[i] > m) { m = w[i]; b = i; } return 0.2 - c.u[b]; };
  const O = new Map(); for (const h of [0, 1]) { const A = teil(h).slice(0, 700), B = teil(1 - h).slice(0, 700); if (A.length < 10 || B.length < 10) continue; const r = findeRang(A, schaden, { budget: budget / 2, konst: [0.1, 0.5, 1, 3], bestaetigen: B, hoechst: 20, liste: zahl * 2 }); for (const x of r.viele || []) if (groesse(x.t) <= GRENZEN.ausdruck) O.set(schluessel(x.t), x.t); if (r.rang) O.set(schluessel(r.rang), r.rang); }
  const L = [...O.values()].map((x) => { const W = wertAlle(t, x), a = ertrag(t, W, null, 0), b = ertrag(t, W, null, 1); return { t: x, W, a, b, note: Math.min(a, b) + (a + b) / 2 - 0.0004 * groesse(x) }; }); return L.sort((x, y) => y.note - x.note).slice(0, zahl);
}
/** Wählt Muster: Jedes kommt dazu, solange es auf beiden Hälften hilft */
export function waehleMuster(t, W, { hoechst = 8, stamm = [] } = {}) {
  const n = t.muster.length, an = new Uint8Array(n), zahl = new Int32Array(n); for (const x of t.T) if (x >= 0) zahl[x]++; const L = []; let jetzt = -1; for (const m of stamm) { const i = t.muster.findIndex((q) => musterName(q) === musterName(m)); if (i >= 0) { an[i] = 1; L.push(i); } }
  for (; L.length < hoechst;) { let b = -1, bw = jetzt + 0.0006; for (let i = 0; i < n; i++) { if (an[i] || zahl[i] < 6) continue; an[i] = 1; const a0 = ertrag(t, W, an, 0), a1 = ertrag(t, W, an, 1), w = (a0 + a1) / 2 + 0.5 * Math.min(a0, a1); an[i] = 0; if (w > bw) { bw = w; b = i; } } if (b < 0) break; an[b] = 1; L.push(b); jetzt = bw; } return { an, L, muster: L.map((i) => t.muster[i]), ertrag: ertrag(t, W, an) };
}
/** Lohnt sich eine Verzweigung? Probiert Schwellen über Merkmale der Lage und je Seite einen eigenen Ausdruck */
export function sucheZweig(t, B, an) {
  let best = null; const basis = Math.max(...B.slice(0, 12).map((x) => ertrag(t, x.W, an))); for (const g of NUR_LAGE) { const V = Float64Array.from({ length: t.n }, (_, c) => t.F[t.von[c]][g]), S = Array.from(V).sort((a, b) => a - b); for (const q of [0.25, 0.5, 0.75]) { const s = S[Math.floor(q * S.length)]; const L = Uint8Array.from(V, (v) => (v > s ? 1 : 0)), R = L.map((v) => 1 - v), nL = L.reduce((a, b) => a + b, 0); if (nL < 40 || t.n - nL < 40) continue; const bw = (N) => { let m = null; for (const x of B.slice(0, 20)) { const a = ertrag(t, x.W, an, 0, N), b = ertrag(t, x.W, an, 1, N), w = Math.min(a, b) + (a + b) / 2; if (!m || w > m.w) m = { x, w, e: ertrag(t, x.W, an, -1, N) }; } return m; }, l = bw(L), r = bw(R); if (l.x === r.x) continue; const e = (l.e * nL + r.e * (t.n - nL)) / t.n; if (e > basis + 0.0015 && (!best || e > best.e)) best = { e, g, s: Number(s.toPrecision(2)), ja: l.x.t, nein: r.x.t }; } } return best;
}

const sammle = (M) => M.map((m) => ['sammle', m]), P = (o) => ({ rueckschau: null, ...o }), teile = (V) => ({ muster: V.schritte.filter((s) => s[0] === 'sammle').map((s) => s[1]), bewerte: V.schritte.find((s) => s[0] === 'bewerte')?.[1], rest: V.schritte.filter((s) => s[0] !== 'sammle' && s[0] !== 'bewerte') });
/**
 * Macht Vorschläge für eine Nachfolgerin von V.
 * @returns [{ P, wie, erwartet }] geprüfte Fassungen, die kleinste Änderung zuerst
 */
export function schlageVor(V, faelle, { budget = 6e8, zweifel = null, nummer = 1, enge = null } = {}) {
  const tb = tafel(faelle), t = enge ? tafel(enge) : tb, B = sucheBewertung(tb, { budget }).map((x) => (enge ? { ...x, W: wertAlle(t, x.t) } : x)), a = teile(V), O = [], da = new Set(), nimm = (o, wie, erwartet) => { const p = P({ verdacht: V.verdacht, ...o, mutter: V.name, name: `P${nummer}` }); const e = pruefeP(p), k = JSON.stringify([p.schritte, p.verdacht]); if (e || da.has(k) || k === JSON.stringify([V.schritte, V.verdacht])) return; da.add(k); O.push({ P: p, wie, erwartet, umfang: umfangP(p) }); }; if (!B.length) return { vorschlaege: O, t };
  const tu = a.rest.length ? a.rest : [['tu', 'überraschung']], bestA = B[0], alt = a.bewerte !== undefined ? wertAlle(t, a.bewerte) : null, gewaehlt = (() => { let s = 0; for (let c = 0; c < t.n; c++) s += t.U[t.von[c]]; return s / t.n; })();
  // Eine einzige Änderung: nur die Bewertung · nur ein Muster dazu · nur die Zweifel
  nimm({ schritte: [...sammle(a.muster), ['bewerte', bestA.t], ...tu] }, 'neue Bewertung', bestA.a);
  if (alt) { const m = waehleMuster(t, alt, { hoechst: Math.min(GRENZEN.muster - a.muster.length, 4) }); if (m.muster[0]) nimm({ schritte: [...sammle([...a.muster, m.muster[0]]), ['bewerte', a.bewerte], ...tu] }, 'ein neues Muster', m.ertrag); if (m.muster.length > 1) nimm({ schritte: [...sammle([...a.muster, ...m.muster]), ['bewerte', a.bewerte], ...tu] }, 'neue Muster', m.ertrag); }
  if (zweifel) nimm({ schritte: V.schritte, verdacht: zweifel }, 'neue Zweifel', null);
  // Mehrere zusammen: Muster passend zur neuen Bewertung, mit und ohne die alten, mit Verzweigung
  for (const b of [B[0], B[1], B[2], B.find((x) => groesse(x.t) <= 5)].filter(Boolean)) { const m = waehleMuster(t, b.W); if (!m.muster.length) continue; nimm({ schritte: [...sammle(m.muster), ['bewerte', b.t], ...tu] }, 'neue Muster und Bewertung', m.ertrag); if (b === B[0]) { const n = [...a.muster, ...m.muster].slice(0, GRENZEN.muster), einmal = n.filter((x, i) => n.findIndex((y) => musterName(y) === musterName(x)) === i); nimm({ schritte: [...sammle(einmal), ['bewerte', b.t], ...tu] }, 'alte und neue Muster, neue Bewertung', m.ertrag); const z = sucheZweig(t, B, m.an); if (z) nimm({ schritte: [...sammle(einmal), ['wenn', ['minus', `x${z.g}`, z.s], [['bewerte', z.ja]], [['bewerte', z.nein]]], ...tu] }, 'Verzweigung', z.e); if (zweifel) nimm({ schritte: [...sammle(einmal), ['bewerte', b.t], ...tu], verdacht: zweifel }, 'Muster, Bewertung und Zweifel', m.ertrag); } }
  // Wie wird ein Plan ausgeführt? Auch das ist eine Wahl
  if (O.length > 2) { const x = O.find((o) => o.wie.startsWith('alte und neue')) || O[1], w = tu.at(-1)?.[1]; for (const n of ['ganz', 'schritt', 'überraschung']) if (n !== w) nimm({ schritte: [...x.P.schritte.slice(0, -1), ['tu', n]] }, `${x.wie}, ausgeführt: ${n}`, x.erwartet); }
  return { vorschlaege: O, t, bewertungen: B.slice(0, 5).map((x) => ({ t: x.t, a: x.a, b: x.b })), gewaehlt };
}

/** Welche Irrtümer kamen vor? L: [[Klassen der späteren Erklärung, die der früheren fehlten]], erwartet: wie oft diese Klassen in einer blinden Stichprobe vorkämen. @returns 24 Gewichte */
export function lerneZweifel(alt, L, erwartet, staerke = 6) { const h = new Float64Array(KLASSEN); let n = 0; for (const K of L) for (const k of K) { h[k]++; n++; } if (!n) return alt.slice(); return alt.map((v, i) => { const w = (h[i] + staerke * erwartet[i]) / (n * erwartet[i] + staerke * erwartet[i] + 1e-9); return Number(Math.max(0.1, Math.min(16, v * w ** 0.7)).toFixed(2)); }); }
