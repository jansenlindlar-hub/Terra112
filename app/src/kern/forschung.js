// Offene Fragen, die warten können.
//
// Eine Frage, die GENESIS nicht beantworten konnte, bleibt als Lücke stehen: nicht als Satz, sondern als Prüfstück. Darin liegen Fälle, in denen etwas gilt, und Fälle, in
// denen es nicht gilt; gesucht ist der Ausdruck, der sie trennt. Kommt später ein neues Wort dazu, gleich aus welchem Gebiet, legt sie es an alle Prüfstücke an. Passt es,
// ist die Frage von selbst wieder offen. Ohne neues Wort fragt sie nicht noch einmal.
//
// GENESIS I hob von solchen Fragen nur den lesbaren Satz auf. rekonstruiere() liest daraus die Ausdrücke zurück und prüft sie dreifach: Ergibt sich beim Aufschreiben wieder
// derselbe Satz? Verletzt der gespeicherte Gegenfall die Gleichung wirklich? Stimmt der Anteil? Jede solche Rekonstruktion ist im Eintrag gekennzeichnet.
//
// Vier Stufen, die nicht verwechselt werden dürfen
//   gilt manchmal                    ein Teil der Fälle, die Bedingung ist unbekannt
//   reicht aus                       wo die Bedingung zutrifft, galt es immer; es gilt aber auch anderswo
//   erklärt alle bisherigen Fälle    trifft genau dort zu, wo es galt. Ein Gegenfall kann noch kommen
//   im endlichen Raum bewiesen       alle Fälle dieses Raums sind durchgerechnet, und der Raum steht dabei

import { OPS, Raum, Zaehler, artVon, aufgefaltet, feld, groesse, lesbar, rechne, schluessel, summe53, teile, werte, zufall } from './sprache.js';
import { gleichWert, proben } from './gesetze.js';
import { Suche } from './suche.js';
import { funktion } from './merkwerk.js';

export const STUFEN = ['gilt manchmal', 'reicht aus', 'erklärt alle bisherigen Fälle', 'im endlichen Raum bewiesen'];
const R1 = new Raum(1), wertVon = (t, typ, x, W, Q) => { const v = rechne(t, typ.map((y, i) => feld(R1, y, [x[i]])), R1, { W, Q }); return v ? werte(R1, v)[0] : null; };

// ─────────────────────────────────────────────────────── Vom Satz zurück zum Ausdruck ──
/** Liest, was lesbar() geschrieben hat. @returns Ausdruck oder null */
export function lieszurueck(s, W) {
  const N = new Map([...W.values()].map((w) => [w.name, `t:${w.id}`])), Zn = new Map(Object.getOwnPropertyNames(OPS).filter((o) => OPS[o].zeichen).map((o) => [OPS[o].zeichen, o])); let p = 0; const leer = () => { while (s[p] === ' ') p++; };
  const eins = () => { leer(); if (s[p] === '(') { p++; const a = eins(); leer(); const m = /^[^\s()]+/.exec(s.slice(p)); if (!m || !Zn.has(m[0])) return null; p += m[0].length; const b = eins(); leer(); if (s[p] !== ')') return null; p++; return a === null || b === null ? null : [Zn.get(m[0]), a, b]; }
    const z = /^-?\d+(,\d+)?/.exec(s.slice(p)); if (z) { p += z[0].length; return Number(z[0].replace(',', '.')); } const w = /^[\p{L}_][\p{L}_0-9:]*/u.exec(s.slice(p)); if (!w) return null; p += w[0].length; if (s[p] !== '(') { const i = 'abcdef'.indexOf(w[0]); return i >= 0 && w[0].length === 1 ? `x${i}` : null; } p++; const A = []; for (;;) { const a = eins(); if (a === null) return null; A.push(a); leer(); if (s[p] === ';') { p++; continue; } if (s[p] === ')') { p++; break; } return null; } const o = N.get(w[0]) || (Object.hasOwn(OPS, w[0]) ? w[0] : null); return o ? [o, ...A] : null; };
  const t = eins(); leer(); return t !== null && p === s.length ? t : null;
}
/** Aus einem Eintrag, der nur den Satz enthält, wird wieder eine prüfbare Frage */
export function rekonstruiere(G, e, typ = ['l']) {
  if (e.zusatz?.pruefstueck) return { ...e.zusatz.pruefstueck, rekonstruiert: !!e.zusatz.rekonstruiert }; const satz = e.von?.frage; if (!satz) return null; let schnitt = -1, tief = 0; for (let i = 0; i < satz.length; i++) { if (satz[i] === '(') tief++; else if (satz[i] === ')') tief--; else if (!tief && satz.startsWith(' = ', i)) { schnitt = i; break; } } if (schnitt < 0) return null; const p = lieszurueck(satz.slice(0, schnitt), G.W), q = lieszurueck(satz.slice(schnitt + 3), G.W); if (p === null || q === null) return null;
  const selbst = `${lesbar(p, G.W)} = ${lesbar(q, G.W)}` === satz, gegen = !e.gegen?.length || e.gegen.every((x) => !gleichWert(wertVon(p, typ, x, G.W), wertVon(q, typ, x, G.W))), P = faelle(G, { p, q, typ }, zufall(77), 210), anteil = P.ja.length / Math.max(1, P.ja.length + P.nein.length); return { p, q, typ, rekonstruiert: true, probe: { selberSatz: selbst, gegenfallBestaetigt: gegen, anteilDamals: e.von.stimmt ?? null, anteilHeute: Number(anteil.toFixed(3)) }, gut: selbst && gegen && Math.abs(anteil - (e.von.stimmt ?? anteil)) < 0.15 };
}

// ─────────────────────────────────────────────────────────────────────────── Fälle ──
const geordnet = (P, r) => P.map((p, i) => (i % 3 === 1 ? p.map((v) => (Array.isArray(v) ? v.slice().sort((a, b) => a - b) : v)) : i % 3 === 2 ? p.map((v) => (Array.isArray(v) ? v.map((w) => Math.abs(w) + (r() < 0.5 ? 1 : 0)) : Math.abs(v))) : p));
/** Fälle, in denen p = q gilt, und Fälle, in denen nicht. Wo beide Seiten keinen Wert haben, zählt der Fall nicht */
export function faelle(G, { p, q, typ }, r, zahl = 240, Q = new Zaehler()) { const ja = [], nein = []; for (const x of geordnet(proben(typ, zahl, r), r)) { const a = wertVon(p, typ, x, G.W, Q), b = wertVon(q, typ, x, G.W, Q); if (a === null || b === null) continue; (gleichWert(a, b) ? ja : nein).push(x); } return { ja, nein, schritte: Q.n }; }
/** Beurteilt eine Bedingung c an frischen Fällen und, wenn es geht, an allen Fällen eines kleinen Raums */
export function beurteile(G, f, c, r, { zahl = 600 } = {}) {
  const Q = new Zaehler(), F = faelle(G, f, r, zahl, Q), wahr = (x) => wertVon(c, f.typ, x, G.W, Q) === 1, treffer = F.ja.filter(wahr).length, brueche = F.nein.filter(wahr), n = F.ja.length + F.nein.length, uebersehen = F.ja.filter((x) => !wahr(x)), O = { faelle: n, zutreffend: treffer + brueche.length, brueche: brueche.length, uebersehen: uebersehen.length, deckt: Number((treffer / Math.max(1, F.ja.length)).toFixed(3)), gegenfaelle: [...brueche.slice(0, 3).map((x) => ({ x, gilt: false })), ...uebersehen.slice(0, 3).map((x) => ({ x, gilt: true }))] };
  O.stufe = brueche.length || !treffer ? 0 : uebersehen.length ? 1 : 2; O.fehlerHoechstens = brueche.length ? null : Number((3 / Math.max(1, O.zutreffend)).toFixed(4)); if (O.stufe === 2) { const b = endlich(G, f, c, Q); O.raum = b; if (b.vollstaendig && !b.brueche && !b.uebersehen) O.stufe = 3; else if (b.brueche || b.uebersehen) { O.stufe = b.brueche ? 0 : 1; O.gegenfaelle.push(...b.gegen); } } O.name = STUFEN[O.stufe]; O.schritte = Q.n; return O;
}
/** Alle Fälle eines kleinen Raums: Reihen bis zur Länge 4 aus fünf Werten, Zahlen aus denselben */
export function endlich(G, { p, q, typ }, c, Q = new Zaehler(), { laenge = 4, W = [-1, 0, 1, 2, 0.5], grenze = 60000 } = {}) {
  const R = []; for (let n = 1, L = [[]]; n <= laenge; n++) { L = L.flatMap((x) => W.map((w) => [...x, w])); R.push(...L); } const A = typ.map((t) => (t === 'l' ? R : W)), alle = A.reduce((s, a) => s * a.length, 1); if (alle > grenze) return { vollstaendig: false, grund: `${alle} Fälle sind zu viele` }; let brueche = 0, uebersehen = 0, n = 0; const gegen = []; const geh = (i, x) => { if (i === typ.length) { const a = wertVon(p, typ, x, G.W, Q), b = wertVon(q, typ, x, G.W, Q); if (a === null || b === null) return; n++; const g = gleichWert(a, b), k = wertVon(c, typ, x, G.W, Q) === 1; if (k && !g) { brueche++; if (gegen.length < 4) gegen.push({ x: x.slice(), gilt: false }); } else if (!k && g) { uebersehen++; if (gegen.length < 4) gegen.push({ x: x.slice(), gilt: true }); } return; } for (const v of A[i]) geh(i + 1, [...x, v]); }; geh(0, []);
  return { vollstaendig: true, faelle: n, laenge, werte: W, brueche, uebersehen, gegen };
}

// ──────────────────────────────────────────────────────────── Nach der Bedingung suchen ──
export const WEGE = ['von unten', 'Teile der Frage', 'Begriffe aus Geräten'];
/** Sucht den Ausdruck, der die Fälle trennt. weg: womit sie anfängt. @returns {{ c, schritte, getrennt }} */
export function suche(G, f, misch, weg, { budget = 6e6 } = {}) {
  const S = new Suche({ k: misch.length, ein: f.typ.map((y, i) => ({ typ: y, werte: misch.map((b) => b.x[i]) })), aus: { typ: 'b', werte: misch.map((b) => (b.gilt ? 1 : 0)) }, W: G.W, aktiv: weg === 'Teile der Frage' ? [] : G.spielt(), budget }), mehr = []; let best = 0; const ziel = misch.map((b) => (b.gilt ? 1 : 0));
  if (weg === 'Teile der Frage') { const da = new Set(); for (const t of [...teile(aufgefaltet(f.p, G.W)), ...teile(aufgefaltet(f.q, G.W))]) { const k = schluessel(t); if (da.has(k)) continue; da.add(k); const typ = artVon(t, f.typ, G.W), v = typ && rechne(t, S.ein, S.R, { W: G.W, Q: S.Q }); if (v) mehr.push({ t, typ, d: v.d.slice(0, v.s ? v.s.n : S.k), s: v.s || null, op: null }); } }
  if (weg === 'Begriffe aus Geräten') { if (!faltungen().length) return { c: null, schritte: 0, getrennt: 0 }; for (const name of faltungen()) S.ops.unshift({ ...OPS[name], nr: 9000 + S.ops.length, verbot: null }); }
  // Eine Bedingung, in der beide Seiten der Frage ganz vorkommen, wiederholt nur die Frage. Solche Funde zählen nicht; gesucht wird weiter, auch unter gleich guten
  const P = schluessel(aufgefaltet(f.p, G.W)), Qk = schluessel(aufgefaltet(f.q, G.W)), kreis = (t) => { const s = schluessel(aufgefaltet(t, G.W)); return s.includes(P) && s.includes(Qk); }, fund = S._gefunden.bind(S); S._gefunden = (t, c, wie) => { if (!kreis(t)) fund(t, c, wie); }; S.alle = true; S._gleichstark = (da, o, args, c) => { if (S.loesung || S.E[da].key !== S.ziel.key) return; const t = [o.name, ...args.map((a) => S.term(a))]; if (!kreis(t)) fund(t, c, 'vorwaerts'); };
  S.beiNeu = (e) => { if (e.typ !== 'b') return; let n = 0; for (let i = 0; i < ziel.length; i++) if (e.d[i] === ziel[i]) n++; best = Math.max(best, n / ziel.length, 1 - n / ziel.length); }; S.blaetter(mehr); S.vorwaerts(3); if (!S.loesung) S.rueckwaerts({ tiefe: 1, bis: 2 }); if (!S.loesung) S.vorwaerts(12); return { c: S.loesung?.t ?? null, schritte: Math.min(S.Q.n, budget), getrennt: S.loesung ? 1 : Number(best.toFixed(3)) };
}
/**
 * Verfolgt eine Frage: vermuten, an frischen Fällen prüfen, Gegenfälle in beide Richtungen dazunehmen, neu vermuten
 * @returns {{ bedingung, lesbar, urteil, runden, schritte, weg }}
 */
export function verfolge(G, f, r, { budget = 4e7, runden = 6, wege = WEGE, je = 9 } = {}) {
  const F = faelle(G, f, r), nimm = (L) => { const K = L.filter((x) => x.every((v) => !Array.isArray(v) || v.length > 1)); return (K.length >= je ? K : L).slice(0, je); }, misch = [...nimm(F.ja).map((x) => ({ x, gilt: true })), ...nimm(F.nein).map((x) => ({ x, gilt: false }))], O = { bedingung: null, urteil: null, runden: [], schritte: F.schritte, weg: null, misch }; if (F.ja.length < 4 || F.nein.length < 4) return { ...O, grund: 'zu einseitig' };
  // Erst kurz in jede Richtung, dann mit dem Rest dort weiter, wo am meisten getrennt wurde
  const erst = wege.map((w) => ({ w, ...suche(G, f, misch, w, { budget: budget * 0.05 }) })); for (const e of erst) O.schritte += e.schritte; erst.sort((a, b) => (b.c ? 1 : 0) - (a.c ? 1 : 0) || b.getrennt - a.getrennt || a.schritte - b.schritte); O.anfang = erst.map((e) => ({ weg: e.w, getrennt: e.getrennt, schritte: e.schritte, vermutung: e.c ? lesbar(e.c, G.W) : null }));
  for (const { w } of erst) { let gemischt = misch.slice(); for (let i = 0; i < runden && O.schritte < budget; i++) { const s = suche(G, f, gemischt, w, { budget: Math.min(budget * 0.25, budget - O.schritte) }); O.schritte += s.schritte; if (!s.c) { O.runden.push({ weg: w, vermutet: null, getrennt: s.getrennt }); break; } const u = beurteile(G, f, s.c, r); O.schritte += u.schritte; O.runden.push({ weg: w, vermutet: lesbar(s.c, G.W), stufe: u.name, brueche: u.brueche, uebersehen: u.uebersehen, deckt: u.deckt }); if (!O.urteil || u.stufe > O.urteil.stufe || (u.stufe === O.urteil.stufe && u.deckt > O.urteil.deckt)) { O.bedingung = s.c; O.lesbar = lesbar(s.c, G.W); O.urteil = u; O.weg = w; } if (u.stufe >= 2) return O; if (!u.gegenfaelle.length) break; gemischt = [...gemischt, ...u.gegenfaelle.slice(0, 6)]; } } return O;
}

// ─────────────────────────────────────────── Ein Merker, über eine ganze Reihe geführt ──
// Begriffe entstehen an Geräten, Ereignis für Ereignis. Führt man einen über eine Reihe von Zahlen, entsteht ein neuer Schritt der Sprache: „falte:Name“ gibt den letzten Stand,
// „spur:Name“ alle Stände. Damit kann eine Erfindung aus dem einen Gebiet eine Frage aus dem anderen beantworten. Beide stehen nicht in der Liste, die GENESIS I durchprobiert
const FALTUNGEN = new Map();
export const faltungen = () => [...FALTUNGEN.keys()];
export function vergissFaltungen() { for (const n of FALTUNGEN.keys()) delete OPS[n]; FALTUNGEN.clear(); }
/** b: Begriff aus wissen.js über Ereignissen aus einer Zahl, ohne offene Stelle. @returns Namen der neuen Schritte */
export function falte(b) {
  if (b.ke !== 1 || b.weiter || b.loch || !b.eigen) return []; const f = funktion(b.g), x = new Float64Array(8), n1 = `falte:${b.name}`, n2 = `spur:${b.name}`; if (Object.hasOwn(OPS, n1)) { FALTUNGEN.set(n1, b); FALTUNGEN.set(n2, b); return [n1, n2]; }
  const lauf = (O, d, von, bis, alle) => { let z = b.s === 'e' ? 0 : b.s; for (let j = von; j < bis; j++) { if (b.s === 'e' && j === von) z = d[j]; else { x[0] = z; x[1] = d[j]; z = f(x); } if (!Number.isFinite(z) || Math.abs(z) > 1e9) return null; if (alle) O[j] = z; } return z; }, eintrag = (name, aus) => Object.defineProperty(OPS, name, { enumerable: false, configurable: true, value: { name, art: 'X', sigs: [{ e: 'l', a: aus }], w: 1, begriff: b.id, tu: (R, O, a) => { const s = a.s; for (let i = 0; i < R.k; i++) { if (aus === 'z' && !s.len[i]) return null; const z = lauf(O, a.d, s.off[i], s.off[i + 1], aus === 'l'); if (z === null) return null; if (aus === 'z') Y[i] = z; } if (aus === 'z') { for (let i = 0; i < R.k; i++) O[i] = Y[i]; return ZAHL; } return s; } } });
  eintrag(n1, 'z'); eintrag(n2, 'l'); FALTUNGEN.set(n1, b); FALTUNGEN.set(n2, b); return [n1, n2];
}
const Y = new Float64Array(4096); import { Z as ZAHL } from './sprache.js';

// ────────────────────────────────────────────────────────────────────── Prüfstücke ──
/** Legt neue Wörter an ein Prüfstück an, ohne die Frage ganz aufzurollen: ein kurzer Blick mit wenig Budget. @returns Anteil, den sie trennen, und die Vermutung */
export const anlegen = (G, f, misch, budget = 4e5) => { const s = suche(G, f, misch, 'Begriffe aus Geräten', { budget }); return { getrennt: s.getrennt, vermutung: s.c ? lesbar(s.c, G.W) : null, schritte: s.schritte, c: s.c }; };
export const abdruckDesWissens = (G) => summe53(JSON.stringify([[...G.W.keys()].sort(), faltungen().sort()]));
export { groesse };
