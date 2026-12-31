// Versuche: einen unbekannten Mechanismus durch Eingreifen verstehen.
//
// Drei Schalter, eine Lampe. Zu sehen sind die Stellungen der Schalter, die eigenen Griffe und die Lampe. Welche Regel dahintersteckt, weiß nur
// der Prüfer. GENESIS geht so vor:
//
//   1  Alle Erklärungen aufschreiben, die sich mit den erlaubten Eingriffen überhaupt unterscheiden lassen (die Suche ohne Ziel)
//   2  Den Eingriff wählen, bei dem die Erklärungen am uneinigsten sind, und vorher sagen, was sie erwartet
//   3  Eingreifen, die Abweichung festhalten, widerlegte Erklärungen streichen
//   4  Der übrig gebliebenen Erklärung misstrauen: ihr die Nachbarn gegenüberstellen („Und wenn es Schalter 3 wäre statt Schalter 1?“), dort
//      nachsehen, wo noch niemand war, und nach einem Gegner suchen: Lässt sich alles Gesehene auch erklären, wenn ein Baustein der
//      Lieblingserklärung verboten ist? Jeder Gegner, der sich irgendwo anders verhält, ist der nächste Versuch
//   5  Aufhören. Sagen zwei gleich einfache Erklärungen bei jedem erlaubten Eingriff dasselbe, hilft kein weiterer Versuch. Dann ist die ehrliche
//      Antwort „nicht zu entscheiden“, zusammen mit der Lage, die es entscheiden würde. Ist die andere nur wenig verwickelter, gibt sie ihre
//      Erklärung mit einem Vorbehalt ab
//
// Dafür rechnet sie jede Erklärung auch in Lagen aus, die sie sich nur vorstellen kann: längere Folgen als erlaubt und Stellungen, die kein
// Griff herstellt. Zwei Erklärungen, die sich nur dort unterscheiden, sind verschieden, auch wenn kein Versuch es zeigt. (Die erste Fassung hielt
// sie für dieselbe und war sich im entscheidenden Lauf fünfmal zu Unrecht sicher: tools/kern/versuche_erste.js.)
//
// Erfahrung verschiebt nur, womit sie rechnet, nicht was möglich ist. Eine vertraute Regel bekommt Vorschuss, und ein einziger Widerspruch
// genügt, ihn zu verlieren.

import { groesse, lesbar, schluessel, zufall } from './sprache.js';
import { Suche } from './suche.js';

/** Schritte, die in diesem Fach gebraucht werden dürfen */
export const FACH = ['plus', 'minus', 'mal', 'rest', 'klein2', 'gross2', 'kleiner', 'gleich', 'nicht', 'und', 'oder', 'letztes', 'laenge', 'summe', 'waehle', 'hole'];
/** Alle Folgen erlaubter Griffe bis zu einer Länge */
export function folgen(griffe, laenge) { let L = [[]], A = [[]]; for (let i = 0; i < laenge; i++) { L = L.flatMap((f) => griffe.map((g) => [...f, g])); A = A.concat(L); } return A; }
/** Stellungen der drei Schalter und die Reihe der Griffe nach einer Folge; so sieht GENESIS die Lage */
export function lage(folge, zeichen, wirkt) { const s = [0, 0, 0]; for (const g of folge) for (const i of wirkt[g]) s[i] ^= 1; return [...s, folge.length ? folge.map((g) => zeichen[g]) : [0]]; }

const um = (t, p) => (Array.isArray(t) ? [t[0], ...t.slice(1).map((q) => um(q, p))] : t === 'x3' ? t : typeof t === 'string' ? `x${p[Number(t[1])]}` : t), EINS = ['nicht', 'letztes', 'laenge', 'summe'], ZWEI = FACH.filter((o) => !EINS.includes(o)), PERM = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];

const teil = (t, p) => p.reduce((q, i) => q[i], t), setze = (t, p, neu) => (p.length ? t.map((q, i) => (i === p[0] ? setze(q, p.slice(1), neu) : q)) : neu), stellen = (t, p = []) => (Array.isArray(t) ? [p, ...t.slice(1).flatMap((q, i) => stellen(q, [...p, i + 1]))] : [p]), bausteine = (t, M = new Set()) => { if (Array.isArray(t)) { M.add(t[0]); t.slice(1).forEach((q) => bausteine(q, M)); } else if (t !== 'x3') M.add(t); return M; }, tausche = (t, a, b) => (Array.isArray(t) ? [t[0], ...t.slice(1).map((q) => tausche(q, a, b))] : t === a ? b : t);
/** Lagen, die sie sich vorstellen, aber nicht herstellen kann. @returns [{ folge } | { stellung, nach }, jeweils mit lage] */
export function gedacht(U, F) {
  const r = zufall(11), L = [], folge = (n) => Array.from({ length: n }, () => U.griffe[Math.floor(r() * U.griffe.length)]), da = new Set(F.map((f) => lage(f, U.zeichen, U.wirkt).slice(0, 3).join()));
  for (let i = 0; i < 14; i++) { const f = folge(U.laenge + 1 + (i % 2)); L.push({ folge: f, lage: lage(f, U.zeichen, U.wirkt) }); }
  for (let q = 0; q < 8; q++) { const s = [q & 1, (q >> 1) & 1, (q >> 2) & 1]; if (!da.has(s.join())) for (let n = 1; n <= 3; n++) { const f = folge(n); L.push({ stellung: s, nach: f, lage: [...s, f.map((g) => U.zeichen[g])] }); } } return L;
}

/**
 * @param {object} U Umwelt: { griffe: [0, 1, 2], zeichen: [Zahl je Griff], wirkt: [[Schalter], …], laenge, tu(folge) → Lampe nach jedem Griff (Reihe aus 0 und 1) }
 * @param {object} o { gedaechtnis: [{ t, zeichen }], budget: Schritte für das Aufschreiben, hoechst: Versuche, wahl: 'klug' | 'zufall', r }
 * @returns {{ art: 'loesung'|'unsicher', ausdruck, versuche: [...], griffe, schritte, erklaerungen, grund?, moeglich?, trennt?, vorbehalt? }}
 */
export function ergruende(U, { gedaechtnis = [], budget = 6e7, hoechst = 40, wahl = 'klug', r = Math.random, sicher = 0.97, proben = 3 } = {}) {
  let tiefer = 0, griffe = 0; const F = folgen(U.griffe, U.laenge), K = F.length, G = gedacht(U, F), A = F.map((f) => lage(f, U.zeichen, U.wirkt)).concat(G.map((g) => g.lage)), nr = new Map(F.map((f, i) => [f.join(), i])), P = [];
  const eingabe = (X) => [0, 1, 2].map((i) => ({ typ: 'z', werte: X.map((x) => x[i]) })).concat({ typ: 'l', werte: X.map((x) => x[3]) }), S = new Suche({ k: A.length, ein: eingabe(A), aus: null, ops: FACH, budget, konst: [...new Set([0, 1, 2, ...U.zeichen])] }); S.blaetter(); S.vorwaerts(9);
  // Eine Erklärung sagt für jede Lage „an“ oder „aus“. d: alle Lagen, die gedachten hinten; v: was sie bei den erlaubten Griffen sagt; c: Größe
  const H = [], nach = new Map(), dazu = (d, c, t, e = null) => { const key = Array.prototype.join.call(d, ''); if (/[^01]/.test(key)) return null; let h = nach.get(key); if (!h) { h = { e, d, c, t, v: key.slice(0, K), w: 2 ** (-1.3 * c), bekannt: null }; nach.set(key, h); H.push(h); } return h; }, term = (h) => h.t || S.term(h.e), rechne = (t) => { const v = S.rechne(t); return v && !v.s ? v.d.slice(0, A.length) : null; };
  for (const e of S.E) if (e.typ === 'z' || e.typ === 'b') dazu(e.d, e.c, null, e); // Stellungen allein sind auch Erklärungen: „Die Lampe hängt an Schalter 1“
  // Erfahrung gibt Vorschuss, mehr nicht
  let merk = 0; for (const g of gedaechtnis) for (const p of PERM) { const t = um(g.t, p), d = rechne(t), h = d && dazu(d, groesse(t), t); if (!h) continue; const vertraut = g.zeichen && p.every((x, i) => x === i) && g.zeichen.join() === U.zeichen.join(), nk = vertraut ? 1 : 2.2; if (h.bekannt === null || nk < h.bekannt) { h.bekannt = nk; h.vertraut = vertraut; h.w = 2 ** (-1.3 * nk); merk++; } }
  const summe = (X) => X.reduce((s, h) => s + h.w, 0), beste = (X) => X.reduce((a, b) => (b.w > a.w ? b : a)), stelle = (f, i) => nr.get(f.slice(0, i).join()), start = U.tu([])[0], beob = new Map([['', start]]); let L = H.filter((h) => h.d[0] === start);
  /** Sagen (fast) alle übrigen Erklärungen bei jedem erlaubten Griff dasselbe? */
  const einig = () => { const g = new Map(); for (const h of L) g.set(h.v, (g.get(h.v) || 0) + h.w); return g.size === 1 || Math.max(...g.values()) / summe(L) > sicher; };
  // Greift ein und vergleicht: Was habe ich gesagt, was geschah? @returns true, wenn sie sich geirrt hat
  const greifeEin = (f, wozu) => { const W = summe(L), sag = [], top = beste(L); for (let i = 1; i <= f.length; i++) { const j = stelle(f, i); sag.push(Number((L.reduce((s, h) => s + (h.d[j] ? h.w : 0), 0) / W).toFixed(2))); } const sah = U.tu(f); griffe += f.length; f.forEach((_, i) => beob.set(f.slice(0, i + 1).join(), sah[i])); const vor = L.length; L = L.filter((h) => sah.every((y, i) => h.d[stelle(f, i + 1)] === y)); const irrte = sah.some((y, i) => Math.abs(y - sag[i]) > 0.5); P.push({ folge: f, wozu, erwartet: sag, sah, ueberrascht: irrte, erklaerungen: [vor, L.length], glaubte: lesbar(term(top), null, ['s1', 's2', 's3', 'griffe']) }); return irrte; };
  // Die Nachbarn einer Erklärung: ein anderes Blatt oder ein anderer Schritt an einer Stelle; dazu dieselbe Erklärung mit einem Schalter durchgehend gegen einen anderen getauscht. Wer schon widerlegt ist, bleibt weg
  const passt = (d) => { for (const [k, y] of beob) if (d[nr.get(k)] !== y) return false; return true; }, umgeben = new Set(), umgib = (h) => { if (umgeben.has(h)) return; umgeben.add(h); const t = term(h), V = []; for (const p of stellen(t)) { const q = teil(t, p); if (Array.isArray(q)) { for (const o of q.length === 2 ? EINS : ZWEI) if (o !== q[0]) V.push(setze(t, p, [o, ...q.slice(1)])); } else if (q !== 'x3') for (const b of typeof q === 'string' ? ['x0', 'x1', 'x2'] : S.konst) if (b !== q) V.push(setze(t, p, b)); } for (const [a, b] of [['x0', 'x1'], ['x0', 'x2'], ['x1', 'x0'], ['x1', 'x2'], ['x2', 'x0'], ['x2', 'x1']]) V.push(tausche(t, a, b)); for (const v of V) { const d = rechne(v); if (!d || !passt(d)) continue; const n = H.length, x = dazu(d, groesse(v), v); if (x && H.length > n) L.push(x); } };
  // Wie neu wäre das, was dieser Eingriff zeigt? Eine Stellung, die noch nie vorkam, zählt am meisten; dann dieselbe Stellung nach einem anderen Griff und eine neue Verteilung der Griffe (wie oft welcher)
  const kennt = () => { const M = new Set(); for (const k of beob.keys()) for (const x of zuege(k === '' ? [] : k.split(',').map(Number))) M.add(x[0]); return M; }, zuege = (g) => { const s = A[nr.get(g.join())].slice(0, 3).join(''); return [[s, 4], [`${s}/${g.at(-1)}`, 1], [`#${U.griffe.map((q) => g.filter((x) => x === q).length)}`, 0.8]]; };
  /** Sucht gezielt nach Erklärungen für alles bisher Gesehene. ohne: ein Baustein, der dabei verboten ist (ein Schritt, eine Zahl, ein Schalter) */
  const erklaere = (b, ohne = null) => { const B = [...beob].map(([k, y]) => [k === '' ? [] : k.split(',').map(Number), y]), X = B.map(([f]) => { const x = lage(f, U.zeichen, U.wirkt); if (/^x[012]$/.test(ohne)) x[Number(ohne[1])] = 0; return x; }); for (const typ of ['z', 'b']) { const T = new Suche({ k: B.length, ein: eingabe(X), aus: { typ, werte: B.map((q) => q[1]) }, ops: FACH.filter((o) => o !== ohne), budget: b, konst: S.konst.filter((k) => k !== ohne) }); T.blaetter(); T.vorwaerts(3); T.rueckwaerts({ tiefe: 2, bis: 3 }); if (!T.loesung) T.vorwaerts(12); S.Q.n += T.Q.n; for (const q of T.funde) { const d = rechne(q.t); if (d) dazu(d, q.c, q.t); } } };
  /** Der Gegner: Geht es auch ohne diesen Baustein? @returns true, wenn eine Erklärung dazukam, die sich bei einem erlaubten Griff anders verhält */
  let streit = 0; const gegner = () => { streit++; const top = beste(L), n = H.length; for (const b of bausteine(term(top))) if (!gefragt.has(`${top.v}|${b}|${beob.size}`)) { gefragt.add(`${top.v}|${b}|${beob.size}`); erklaere(budget * 0.12, b); } for (const h of H.slice(n)) if (passt(h.d)) L.push(h); return !einig(); }, gefragt = new Set();
  /** Eine übrig gebliebene Erklärung muss Vorhersagen bestehen, bei denen sie scheitern könnte. Fertig, wenn genug bestanden und jede erreichbare Stellung gesehen ist */
  const bewaehre = () => { let gut = 0; for (let v = 0; v < 12 && L.length; v++) { const M = kennt(), top = beste(L); if (!einig()) return null; let best = null, bn = 0, offen = false; for (const f of F) { if (!f.length) continue; let x = 0, w = [0, 0]; const da = new Set(); for (let i = 1; i <= f.length; i++) { const g = f.slice(0, i); if (beob.has(g.join())) continue; w[top.d[stelle(f, i)]]++; for (const [k, p] of zuege(g)) if (!M.has(k) && !da.has(k)) { da.add(k); x += p; if (p === 4) offen = true; } } x += 0.6 * Math.min(...w); if (x > bn + 1e-9) { bn = x; best = f; } } if (!best || (gut >= proben + Math.max(0, Math.ceil(top.c) - 5) && !offen)) return true; if (greifeEin(best, 'bewähren')) gut = 0; else gut++; } return L.length > 0; };
  for (let runde = 0; runde < 4; runde++) {
    while (P.length < hoechst && L.length) {
      umgib(beste(L)); if (einig()) break;
      // Der Eingriff mit der größten erwarteten Einsicht: Wie verschieden sind die Vorhersagen, gewichtet mit dem Glauben an sie?
      let best = null; if (wahl === 'zufall') { for (let v = 0; v < 60 && !best; v++) { const f = F[1 + Math.floor(r() * (K - 1))]; if (!P.some((p) => p.folge.join() === f.join())) best = { f }; } if (!best) break; } else { const X = L.length > 400 ? L.slice().sort((a, b) => b.w - a.w).slice(0, 400) : L, w = summe(X); for (const f of F) { if (!f.length) continue; const T = new Map(); for (const h of X) { let k = 0; for (let i = 1; i <= f.length; i++) k = k * 2 + h.d[stelle(f, i)]; T.set(k, (T.get(k) || 0) + h.w); } let en = 0; for (const v of T.values()) en -= (v / w) * Math.log2(v / w); const nutzen = en / (1 + 0.12 * f.length); if (!best || nutzen > best.nutzen + 1e-12) best = { f, nutzen, en }; } S.Q.n += X.length * F.length; if (best.en < 1e-9) break; }
      greifeEin(best.f, 'unterscheiden');
    }
    if (L.length) { const b = bewaehre(), voll = P.length >= hoechst; if (L.length && (voll || (b && !(streit < 6 && gegner())))) break; if (L.length) { runde--; continue; } }
    // Alles widerlegt: Jetzt mit allem, was sie gesehen hat, gezielt weitersuchen. Tiefer, weil es ein Ziel gibt
    tiefer++; erklaere(budget * 0.7); L = H.filter((h) => passt(h.d)); if (!L.length) break;
  }
  const O = { versuche: P, griffe, schritte: S.Q.n, erklaerungen: H.length, erinnert: merk, tiefer }; if (!L.length) return { ...O, art: 'unsicher', grund: 'keine Erklärung passt', ausdruck: null };
  const top = beste(L), a = { ...O, ausdruck: term(top), wie: top.bekannt === null ? 'entdeckt' : top.vertraut ? 'vertraut' : 'übertragen', sicherheit: Number((summe(L.filter((h) => h.v === top.v)) / summe(L)).toFixed(3)), offen: L.length };
  // Der Zweifel: Gibt es eine andere Erklärung, die bei jedem erlaubten Griff dasselbe sagt? Ebenso einfach: nicht zu entscheiden. Einen Schritt verwickelter: Vorbehalt. Die Erfahrung hat hier keine Stimme
  umgib(top); const X = L.filter((h) => h !== top && h.v === top.v && h.c <= top.c + 1).sort((p, q) => p.c - q.c), wo = (h) => { const i = top.d.findIndex((y, j) => y !== h.d[j]), g = G[i - K]; return { ...(g.folge ? { folge: g.folge } : { stellung: g.stellung, nach: g.nach }), a: top.d[i], b: h.d[i] }; }, gleich = X.filter((h) => h.c < top.c + 1);
  if (gleich.length) return { ...a, art: 'unsicher', grund: 'mit diesen Eingriffen nicht zu entscheiden', moeglich: [top, ...gleich].slice(0, 8).map(term), trennt: wo(gleich[0]) };
  if (X.length) a.vorbehalt = X.slice(0, 4).map((h) => ({ oder: term(h), trennt: wo(h) }));
  return new Set(L.map((h) => h.v)).size === 1 || a.sicherheit > 1 - 2 * (1 - sicher) ? { ...a, art: 'loesung' } : { ...a, art: 'unsicher', grund: 'zu wenige Versuche' };
}
export { schluessel };
