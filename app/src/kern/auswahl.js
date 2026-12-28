// Wo lohnt sich zusätzlicher Aufwand?
//
// Viele Stellen eines Programms stehen vor derselben Frage: Hier liegt eine Reihe von Posten, jeder kostet etwas, und nur manche ändern das
// Ergebnis. Im Bild sind es Bauwerke, die man fein oder grob zeichnen kann; in der Planung Entwürfe, die man genau prüfen oder gleich
// weglegen kann. Hier sucht GENESIS die Regel dafür: einen kleinen Ausdruck über dem, was man vorher weiß.
//
//   posten     je Merkmal eine Reihe: was vor der Entscheidung bekannt ist
//   aufwand    was es kostet, den Posten zu nehmen
//   verlust    was fehlt, wenn man ihn weglässt (nur beim Lernen bekannt, nie im Betrieb)
//   grenze     so viel Verlust ist insgesamt erlaubt
//
// Gewählt wird auf der einen Hälfte der Fälle und bestätigt auf der anderen. Unter gleich guten gewinnt der kürzere Ausdruck.

import { OPS, Zaehler, artVon, groesse, rechne, schluessel } from './sprache.js';
import { Suche } from './suche.js';

/** Nur Schritte, die jeden Posten für sich beurteilen: Im Betrieb wird ein einzelner Fall entschieden, ohne die anderen zu kennen */
export const EINZELN = ['plus', 'minus', 'mal', 'durch', 'klein2', 'gross2', 'kleiner', 'und', 'oder', 'nicht'];

/** Güte einer Auswahl: Aufwand der genommenen Posten; über der Verlustgrenze ist sie ungültig, und zwar umso mehr, je weiter */
export function guete(m, { aufwand, verlust, grenze }) { let a = 0, v = 0, alle = 0; for (let i = 0; i < m.length; i++) { alle += aufwand[i]; if (m[i]) a += aufwand[i]; else v += verlust[i]; } return { aufwand: a, anteil: a / (alle || 1), verlust: v, gut: v <= grenze + 1e-9, note: a / (alle || 1) + (v > grenze ? 1 + (v - grenze) / (grenze + 1e-6 || 1) : 0) }; }
const maske = (S, t, R, n) => { const v = rechne(t, S, R); return v && v.s && v.s.n === n ? v.d.subarray(0, n) : null; };

/**
 * Sucht die Regel. lernen, bestaetigen: { posten: [Reihen], aufwand, verlust, grenze }
 * @param {object} o { budget, konst, vorher: [Ausdrücke aus der Bibliothek, mit p0… als Merkmalen], namen }
 * @returns {{ regel, note, bestaetigt, geprueft: Zahl beurteilter Regeln, schritte, wie }}
 */
export function findeRegel(lernen, bestaetigen, { budget = 4e7, konst = [0, 1, 2], vorher = [], hoechst = 60 } = {}) {
  const n = lernen.aufwand.length, k = lernen.posten.length, S = new Suche({ k: 1, ein: lernen.posten.map((x) => ({ typ: 'l', werte: [x] })), aus: null, ops: EINZELN, konst, budget }), B = new Suche({ k: 1, ein: bestaetigen.posten.map((x) => ({ typ: 'l', werte: [x] })), aus: null, ops: EINZELN, konst, budget }), T = []; let geprueft = 0; const Q = new Zaehler(), da = new Set();
  const nimm = (t, m, wie) => { geprueft++; Q.n += n; const g = guete(m, lernen); T.push({ t: null, holt: t, g, wie, c: 0, nr: geprueft }); if (T.length > 4000) { T.sort((a, b) => a.g.note - b.g.note); T.length = 400; } };
  // Zuerst, was sich anderswo bewährt hat: dieselbe Gestalt, die Plätze mit den Merkmalen dieses Gebiets besetzt
  const BIB = []; for (const { t, id } of uebertragen(vorher, k)) { const key = schluessel(t); if (da.has(key) || artVon(t, lernen.posten.map(() => 'l')) !== 'm') continue; da.add(key); const m = maske(S.ein, t, S.R, n); if (!m) continue; geprueft++; Q.n += n * groesse(t); const g = guete(m, lernen), x = { t, g, wie: id, c: groesse(t), nr: geprueft, ausBib: true }; if (g.gut) BIB.push(x); } BIB.sort((a, b) => a.g.note + a.c * 0.002 - b.g.note - b.c * 0.002); BIB.length = Math.min(8, BIB.length); let ausBib = null;
  const nurBib = geprueft; S.beiNeu = (e) => { if (e.typ === 'm' && e.s.n === n) nimm(() => S.term(e), e.d, 'gesucht'); };
  // Gesucht ist eine Auswahl, also zuerst die Schritte, die eine liefern (dieselbe Rangfolge, die GENESIS für ihre eigene Suche gefunden hat)
  S.ops.sort((a, b) => (b.sigs.some((s) => s.a === 'm') ? 1 : 0) - (a.sigs.some((s) => s.a === 'm') ? 1 : 0)); S.blaetter(); S.vorwaerts(12);
  for (const x of T) if (!x.t) { x.t = x.holt(); x.c = groesse(x.t); } T.sort((a, b) => a.g.note + a.c * 0.002 - b.g.note - b.c * 0.002); const L = [...BIB, ...T.filter((x) => x.g.gut).slice(0, hoechst)]; let best = null; for (const x of L) { const m = maske(B.ein, x.t, B.R, bestaetigen.aufwand.length); if (!m) continue; const b = guete(m, bestaetigen); if (!b.gut) continue; const w = (x.g.note + b.note) * (x.ausBib ? 0.98 : 1) + x.c * 0.004; if (x.ausBib && (!ausBib || w < ausBib.w)) ausBib = { ...x, b, w }; if (!best || w < best.w) best = { ...x, b, w }; }
  return { regel: best?.t || null, lernen: best?.g || null, bestaetigt: best?.b || null, geprueft, ausBibliothek: ausBib ? { t: ausBib.t, g: ausBib.g, id: ausBib.wie, geprueft: nurBib, nr: ausBib.nr, bestaetigt: ausBib.b } : null, versucht: nurBib, gefundenBei: best?.nr ?? null, schritte: S.Q.n + Q.n, wie: best?.wie || null };
}

/** Dünnt gleichgültige Posten aus: Jeder, dessen Weglassen etwas kostet, bleibt; von den übrigen jeder j-te, dafür mit j-fachem Gewicht */
export function ausduennen(F, j) { const I = F.aufwand.map((_, i) => i).filter((i) => F.verlust[i] > 0 || i % j === 0), g = (i) => (F.verlust[i] > 0 ? 1 : j); return { posten: F.posten.map((p) => I.map((i) => p[i])), aufwand: I.map((i) => F.aufwand[i] * g(i)), verlust: I.map((i) => F.verlust[i]), grenze: F.grenze }; }

/** Macht aus der Regel eine gewöhnliche Funktion für einen einzelnen Fall, ohne Felder und ohne eval */
export { alsFunktion } from './einsatz.js';
export { OPS };

// ────────────────────────────────────────────────────────── In welcher Reihenfolge? ──
/** Nur Schritte Glied für Glied: Der Rang eines Postens hängt an ihm selbst */
export const RANGSCHRITTE = ['plus', 'minus', 'mal', 'durch', 'klein2', 'gross2'];
/**
 * Sucht einen Rang: ein Ausdruck über den Merkmalen; unter dem, was gerade möglich ist, kommt der größte Wert zuerst dran.
 * @param {Array} faelle [{ posten: [Reihen je Merkmal], … }], jeder Fall eine eigene Liste
 * @param {function} schaden (fall, w: Rang je Posten) → Zahl, kleiner ist besser. Hier wird durchgespielt, was der Rang anrichtet
 */
export function findeRang(faelle, schaden, { budget = 2e7, konst = [0, 1, 2], vorher = [], bestaetigen = faelle, hoechst = 40, nurBibliothek = false, liste = 0 } = {}) {
  const K = faelle[0].posten.length, baue = (F) => new Suche({ k: F.length, ein: Array.from({ length: K }, (_, j) => ({ typ: 'l', werte: F.map((f) => f.posten[j]) })), aus: null, ops: RANGSCHRITTE, konst, budget }), S = baue(faelle), B = baue(bestaetigen), form = S.ein[0].s, Q = new Zaehler(), note = (d, s, F) => { let v = 0; for (let i = 0; i < F.length; i++) v += schaden(F[i], d.subarray(s.off[i], s.off[i] + s.len[i])); return v / F.length; }, an = (t) => { const v = rechne(t, B.ein, B.R); return v?.s ? note(v.d, B.ein[0].s, bestaetigen) : null; };
  let geprueft = 0, bib = null; const T = [], BIB = []; for (const { t, id } of uebertragen(vorher, K)) { const v = rechne(t, S.ein, S.R, { Q }); if (!v || v.s !== form) continue; geprueft++; Q.n += form.n * 4; BIB.push({ t, note: note(v.d, form, faelle), id, c: groesse(t), nr: geprueft, ausBib: true }); } const nurBib = geprueft; BIB.sort((a, b) => a.note - b.note || a.c - b.c); BIB.length = Math.min(8, BIB.length);
  if (!nurBibliothek) { S.beiNeu = (e) => { if (e.typ !== 'l' || e.s !== form) return; geprueft++; Q.n += e.s.n * 4; T.push({ e, note: note(e.d, form, faelle), c: e.c, nr: geprueft }); if (T.length > 6000) { T.sort((a, b) => a.note - b.note); T.length = 600; } }; S.ein.forEach((v, i) => { geprueft++; T.push({ t: `x${i}`, note: note(v.d, form, faelle), c: 1, nr: geprueft }); }); S.blaetter(); S.vorwaerts(9); }
  T.sort((a, b) => a.note - b.note || a.c - b.c); const best0 = T[0]?.note ?? BIB[0]?.note ?? 1e9, L = [...BIB, ...T.filter((x) => x.note <= best0 * 1.02 + 1e-12).sort((a, b) => a.c - b.c || a.note - b.note).slice(0, hoechst)]; let best = null, eigen = null; for (const x of L) { x.t ||= S.term(x.e); x.bestaetigt ??= an(x.t); if (x.bestaetigt === null) continue; const w = (x.note + x.bestaetigt) * (x.ausBib ? 0.98 : 1) + x.c * 0.002 * (best0 + 1e-9); // Was sich anderswo bewährt hat, darf ein Fünfzigstel schlechter sein:
    //    Es hat schon einmal fremde Fälle bestanden
    if (!best || w < best.w) best = { ...x, w }; if (x.ausBib) { if (!bib || w < bib.w) bib = { ...x, w, geprueft: nurBib }; } else if (!eigen || w < eigen.w) eigen = { ...x, w }; }
  // Auf Wunsch die ganze Vorschlagsliste: Der Schaden an einzelnen Augenblicken ist nur ein Hinweis, das Urteil fällt der ganze Ablauf
  const viele = liste ? T.slice().sort((a, b) => a.note + 0.004 * a.c * best0 - b.note - 0.004 * b.c * best0).slice(0, liste).map((x) => ({ t: (x.t ||= S.term(x.e)), note: x.note })) : null; return { viele, rang: best?.t || null, note: best?.note, bestaetigt: best?.bestaetigt, wie: best?.ausBib ? best.id : best ? 'gesucht' : null, geprueft, versucht: nurBib, gefundenBei: best?.nr ?? null, eigen: eigen && { t: eigen.t, note: eigen.note, bestaetigt: eigen.bestaetigt }, ausBibliothek: bib, einzeln: S.ein.map((v) => note(v.d, form, faelle)), schritte: S.Q.n + Q.n };
}
/** Posten nach Rang, der größte zuerst; bei Gleichstand bleibt die Reihenfolge */
export const nachRang = (w) => Array.from(w, (_, i) => i).sort((a, b) => w[b] - w[a] || a - b);

// ────────────────────────────────────────────────────────────── Von einem Gebiet ins andere ──
/** Was von einer Regel bleibt, wenn man Teile offen lässt: erst sie selbst, dann immer weniger. Aus (Fläche · Fehler) / Dauer wird auch □ / □ */
export function gestalten(t, hoechst = 16) {
  const frag = (t) => (Array.isArray(t) ? ['□', ...t.slice(1).map(frag).reduce((L, F) => L.flatMap((l) => F.map((f) => [...l, f])), [[t[0]]])] : [t]), L = [], da = new Set(); for (const f of frag(t)) { if (!Array.isArray(f) || groesse(f) < 3) continue; const M = new Map(); let n = 0; const um = (q) => (Array.isArray(q) ? [q[0], ...q.slice(1).map(um)] : q === '□' ? `p${n++}` : typeof q === 'string' ? (M.has(q) ? M.get(q) : (M.set(q, `p${n++}`), M.get(q))) : q), g = um(f), k = schluessel(g); if (n && !da.has(k)) { da.add(k); L.push(g); } } return L.sort((a, b) => groesse(b) - groesse(a)).slice(0, hoechst);
}
/** Jede Gestalt früherer Regeln, die Plätze mit den Merkmalen des neuen Gebiets besetzt. regeln: [{ t, id }] */
export function uebertragen(regeln, k) { const O = []; for (const r of regeln) for (const g of gestalten(r.t)) { const n = 1 + Math.max(-1, ...JSON.stringify(g).match(/"p(\d+)"/g).map((q) => Number(q.slice(2, -1)))); if (n > k) continue; const belege = (P) => { if (P.length === n) { const um = (q) => (typeof q === 'string' ? `x${P[Number(q.slice(1))]}` : Array.isArray(q) ? [q[0], ...q.slice(1).map(um)] : q); O.push({ t: um(g), id: r.id, gestalt: g }); return; } for (let i = 0; i < k; i++) if (!P.includes(i)) belege([...P, i]); }; belege([]); } return O; }
