// Werkzeuge: Was in mehreren Lösungen gleich ist, wird ein Baustein; was sich unterscheidet, wird sein Eingang.
//
//   vorher   A: summe(kleiner(durch(summe(a), laenge(a)), a))      9 Zeichen
//            B: minus(a, durch(summe(a), laenge(a)))               7 Zeichen
//   gefaltet W(◻) = durch(summe(◻), laenge(◻))
//   nachher  A: summe(kleiner(W(a), a)) · B: minus(a, W(a))        6 und 4 Zeichen
//
// Eine Suche, die neun Zeichen tief gehen müsste, muss danach nur noch sechs tief gehen. Weil jede weitere Stufe etwa das Zehnfache kostet,
// ist das der ganze Gewinn. Der Preis: Jedes Werkzeug ist ein Wort mehr, das in jeder Stufe mit ausprobiert wird. Darum muss es sich lohnen.
//
// Ein Werkzeug zählt nur, wenn es aus mindestens zwei verschiedenen Aufgaben stammt. Zehn Lösungen derselben Aufgabe sind ein Beleg.

import { OPS, artVon, benutzt, groesse, schluessel, setzeEin, summe53, teile } from './sprache.js';

const blatt = (t) => !Array.isArray(t), fest = (t) => (blatt(t) ? (typeof t === 'number' ? 1 : 0) : 1 + t.slice(1).reduce((s, q) => s + fest(q), 0));
/** Schritte, die in einem Muster fest stehen (ohne Eingänge) */
export const kern = fest;

/** Übereinander legen: gleich bleibt, verschieden wird Loch. Dasselbe Paar bekommt dasselbe Loch. ein: Arten der Eingaben von a und b */
export function falte(a, b, ea, eb, W, L = []) {
  if (!blatt(a) && !blatt(b) && a[0] === b[0] && a.length === b.length) {
    const A = a.slice(1), B = b.slice(1); if (A.length === 2 && OPS[a[0]]?.tausch && schluessel(A[0]) !== schluessel(B[0]) && (schluessel(A[0]) === schluessel(B[1]) || schluessel(A[1]) === schluessel(B[0]))) B.reverse();
    return [a[0], ...A.map((q, i) => falte(q, B[i], ea, eb, W, L))];
  }
  if (typeof a === 'number' && a === b) return a; const key = `${schluessel(a)}|${schluessel(b)}`; let i = L.findIndex((l) => l.key === key); if (i < 0) { const ta = artVon(a, ea, W), tb = artVon(b, eb, W); L.push({ key, typ: ta === tb ? ta : null, a, b }); i = L.length - 1; } return `p${i}`;
}
/** Passt das Muster auf den Ausdruck? @returns Belegung der Löcher oder null */
export function passt(m, t, P = []) {
  if (typeof m === 'string' && m[0] === 'p') { const i = Number(m.slice(1)); if (P[i] === undefined) { P[i] = t; return P; } return schluessel(P[i]) === schluessel(t) ? P : null; } if (blatt(m) || blatt(t)) return m === t ? P : null; if (m[0] !== t[0] || m.length !== t.length) return null;
  const geh = (B) => { let Q = P.slice(); for (let i = 1; i < m.length; i++) { Q = passt(m[i], B[i - 1], Q); if (!Q) return null; } return Q; }; return geh(t.slice(1)) || (OPS[m[0]]?.tausch && m.length === 3 ? geh([t[2], t[1]]) : null);
}
/** Ersetzt jedes Vorkommen des Musters durch den Aufruf */
export function schreibeUm(t, m, name) { if (blatt(t)) return t; const P = passt(m, t); if (P) return [name, ...P.map((q) => schreibeUm(q, m, name))]; return [t[0], ...t.slice(1).map((q) => schreibeUm(q, m, name))]; }
const zaehle = (t, m) => { let n = 0; const geh = (q) => { if (blatt(q)) return; const P = passt(m, q); if (P) { n++; P.forEach(geh); } else q.slice(1).forEach(geh); }; geh(t); return n; };

/**
 * Sucht den lohnendsten gemeinsamen Baustein. L: [{ t: Ausdruck, ein: Arten, quelle: Aufgabe }]. Je Quelle zählt ein Muster einmal.
 * @returns {{ rumpf, ein, aus, quellen, nutzen, treffer } | null}
 */
export function verdichte(L, W, { mind = 2, loecher = 2, nutzenAb = 2.5, verboten = null, schon = new Set() } = {}) {
  const T = []; for (const x of L) for (const t of teile(x.t)) if (groesse(t) >= 3) T.push({ t, ein: x.ein, q: x.quelle }); const M = new Map(), nach = new Map(); for (const x of T) { const k = x.t[0]; if (!nach.has(k)) nach.set(k, []); nach.get(k).push(x); }
  for (const G of nach.values()) for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length && j < i + 160; j++) {
    const a = G[i], b = G[j]; if (a.q === b.q) continue; const H = [], m = falte(a.t, b.t, a.ein, b.ein, W, H); if (H.length < 1 || H.length > loecher || H.some((h) => !h.typ) || fest(m) < 2) continue; const key = schluessel(m); if (!M.has(key)) M.set(key, { m, ein: H.map((h) => h.typ) });
  }
  let best = null; for (const [key, { m, ein }] of M) {
    if (schon.has(key)) continue; const aus = artVon(m, [], W, ein); if (!aus || (verboten && verboten(m))) continue; const Q = new Set(); let treffer = 0; for (const x of L) { const n = zaehle(x.t, m); if (n) { Q.add(x.quelle); treffer += n; } } if (Q.size < mind) continue;
    const nutzen = (Q.size - 1) * (fest(m) - 1) - 0.6 * ein.length - 0.15 * fest(m); if (nutzen < nutzenAb) continue; if (!best || nutzen > best.nutzen + 1e-9 || (Math.abs(nutzen - best.nutzen) < 1e-9 && fest(m) > fest(best.rumpf))) best = { rumpf: m, ein, aus, quellen: [...Q], nutzen, treffer };
  } return best;
}

const SILBEN = ['ba', 'da', 'fa', 'ga', 'ka', 'la', 'ma', 'na', 'ra', 'sa', 'ta', 'wa', 'be', 'de', 'fe', 'ge', 'ke', 'le', 'me', 'ne', 're', 'se', 'te', 'we', 'bi', 'di', 'fi', 'gi', 'ki', 'li', 'mi', 'ni', 'ri', 'si', 'ti', 'wi', 'bo', 'do', 'fo', 'go', 'ko', 'lo', 'mo', 'no', 'ro', 'so', 'to', 'wo', 'bu', 'du', 'fu', 'gu', 'ku', 'lu', 'mu', 'nu', 'ru', 'su', 'tu', 'wu'];
/** Der Name entsteht aus dem Inhalt: Dieselbe Erfindung heißt überall gleich */
export function benenne(rumpf) { let h = 0; for (const c of schluessel(rumpf)) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; const s = SILBEN[h % 60] + SILBEN[Math.floor(h / 60) % 60] + (h % 7 < 3 ? SILBEN[Math.floor(h / 3600) % 60] : 'n'); return s[0].toUpperCase() + s.slice(1); }
export const werkzeugKennung = (rumpf) => summe53(schluessel(rumpf)).slice(0, 8);
/** Baut den Eintrag eines Werkzeugs. aus Werkzeugen, die es benutzt, werden Vorgänger */
export const baueWerkzeug = (f, W) => ({ id: werkzeugKennung(f.rumpf), name: benenne(f.rumpf), rumpf: f.rumpf, ein: f.ein, aus: f.aus, quellen: f.quellen, nutzen: Number(f.nutzen.toFixed(2)), stufe: 1 + Math.max(0, ...[...benutzt(f.rumpf)].map((i) => W.get(i)?.stufe || 0)), braucht: [...benutzt(f.rumpf)] });

/** Schlaf: verdichtet einen Vorrat von Lösungen, bis nichts mehr lohnt. Ändert L (Lösungen werden mit den neuen Wörtern geschrieben). @returns neue Werkzeuge */
export function schlafe(L, W, { hoechst = 4, ...o } = {}) { const neu = []; for (let i = 0; i < hoechst; i++) { const f = verdichte(L, W, o); if (!f) break; const w = baueWerkzeug(f, W); if (W.has(w.id)) { (o.schon ||= new Set()).add(schluessel(f.rumpf)); continue; } W.set(w.id, w); neu.push(w); for (const x of L) x.t = schreibeUm(x.t, w.rumpf, `t:${w.id}`); } return neu; }
export { setzeEin };
