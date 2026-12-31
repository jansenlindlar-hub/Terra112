// Merkwerke: kleine Maschinen mit eigenem Gedächtnis.
//
// GENESIS I rechnete aus einer ganzen Reihe auf einmal. Vieles in der Welt ist aber ein Ablauf: Ereignis für Ereignis kommt etwas herein, und was
// herauskommt, hängt davon ab, was vorher war. Ein Merkwerk liest Ereignis für Ereignis, hält dabei ein paar Merker und zeigt nach jedem Schritt
// etwas an:
//
//   { ke: 1, merker: [{ s: 0, g: ['plus', 'x2', 1] }], aus: ['rest', 'x2', 2] }        „war die Zahl der Ereignisse bisher ungerade?“
//
// Was ein Merker ist: die kleinste gespeicherte Unterscheidung zwischen zwei Vergangenheiten, die sich heute gleich anfühlen und morgen verschieden
// auswirken. Genau so werden sie hier gefunden. Zuerst nur mit dem, was zu sehen ist (Ereignis und letzte Anzeige). Gibt es zwei Augenblicke, die gleich
// aussehen und doch verschieden weitergehen, ist das ein WIDERSPRUCH: Keine Regel über dem Sichtbaren kann beide erklären. Erst dann wird nach einem
// Merker gesucht, und zwar nach dem kleinsten, der die beiden Augenblicke auseinanderhält.
//
// Namen in den Ausdrücken (sprache.js): x0 … x(ke−1) das Ereignis, x(ke) die letzte Anzeige, danach die Merker. In der Regel eines Merkers stehen
// frühere Merker mit ihrem alten Wert; in der Anzeige stehen erst alle neuen, dann alle alten Werte. Gerechnet wird mit einer einzigen Übersetzung in gewöhnliche Funktionen
// (funktion), im Lernkern wie im Spiel. NaN heißt „keine Antwort“ und bleibt es.

import { funktion } from './funktion.js';
import { GROSS, artVon, groesse, gueltig, lesbar, schluessel, zufall } from './sprache.js';
import { Suche, abdruck } from './suche.js';

/** Schritte, aus denen Merkregeln und Anzeigen bestehen dürfen: nur solche, die mit einzelnen Zahlen gehen */
export { funktion } from './funktion.js';
export const SCHRITTE = ['plus', 'minus', 'mal', 'durch', 'rest', 'ganz', 'klein2', 'gross2', 'kleiner', 'gleich', 'und', 'oder', 'nicht', 'wenn', 'zahl'];
export const HOECHSTENS = { merker: 4, ereignisse: 256 };
/** Prüft ein Merkwerk von außen: bekannte Schritte, begrenzte Größe, keine Namen, die es nicht gibt. @returns {string|null} Beanstandung */
export function maengel(M) {
  if (!M || !Number.isInteger(M.ke) || M.ke < 1 || M.ke > 4 || !Array.isArray(M.merker) || M.merker.length > HOECHSTENS.merker) return 'Form'; const n = M.ke + 1 + M.merker.length, nur = (t) => (Array.isArray(t) ? SCHRITTE.includes(t[0]) && t.slice(1).every(nur) : true);
  for (const m of M.merker) { if (!(m.s === 'e' || Number.isFinite(m.s))) return 'Anfang'; if (!nur(m.g) || !gueltig(m.g, null, { ein: n, max: 40 })) return 'Merkregel'; } if (!nur(M.aus) || !gueltig(M.aus, null, { ein: n + M.merker.length, max: 40 })) return 'Anzeige'; return null;
}
/** Was ein Ausdruck kostet: jeder Knoten eins; eine Zahl, die nicht 0, 1 oder 2 ist, muss man sich merken und kostet mehr */
export const preis = (t) => (Array.isArray(t) ? t.slice(1).reduce((s, q) => s + preis(q), 1) : typeof t === 'number' && !(t === 0 || t === 1 || t === 2) ? (Number.isInteger(t) && Math.abs(t) <= 12 ? 2 : 3) : 1);
/** Größe eines Merkwerks: der Preis aller Regeln, je Merker einer dazu */
export const umfang = (M) => preis(M.aus) + M.merker.reduce((s, m) => s + preis(m.g) + 1, 0);
export const werkzeichen = (M) => `${M.ke}|${M.merker.map((m) => `${m.s}:${schluessel(m.g)}`).join('|')}|${schluessel(M.aus)}`;
/** Zum Lesen: „Merker 1: beginnt bei 0, wird (Merker 1 + 1) · Anzeige: Merker 1 mod 2“ */
export function lies(M, ein = M.ke === 1 ? ['Ereignis'] : ['a', 'b', 'c', 'd'].slice(0, M.ke)) { const n = [...ein, 'letzte Anzeige', ...M.merker.map((_, i) => `Merker ${i + 1}`)], alt = M.merker.map((_, i) => `Merker ${i + 1} vorher`), nenne = (t, L) => lesbar(t, null, L); return `${M.merker.map((m, i) => `Merker ${i + 1}: beginnt ${m.s === 'e' ? 'beim ersten Ereignis' : `bei ${m.s}`}, wird ${nenne(m.g, n)}`).join(' · ')}${M.merker.length ? ' · ' : ''}Anzeige: ${nenne(M.aus, [...n, ...alt])}`; }

/** Ein laufendes Merkwerk: tu(Ereignis) → Anzeige. Das ist alles, was im Betrieb gebraucht wird */
export class Lauf {
  constructor(M) { this.M = M; this.G = M.merker.map((m) => funktion(m.g)); this.aus = funktion(M.aus); this.x = new Float64Array(M.ke + 1 + 2 * M.merker.length); this.neu(); }
  neu() { this.x.fill(0); this.erst = true; return this; }
  tu(e) {
    const { x, M, G } = this, k = M.ke, m = G.length; for (let i = 0; i < k; i++) x[i] = typeof e === 'number' ? e : e[i]; if (this.erst) { this.erst = false; for (let i = 0; i < m; i++) x[k + 1 + i] = M.merker[i].s === 'e' ? x[0] : M.merker[i].s; }
    const alt = k + 1 + m; for (let i = 0; i < m; i++) x[alt + i] = x[k + 1 + i]; // Erst alle neuen Werte aus den alten, dann eintragen
    for (let i = 0; i < m; i++) NEU[i] = G[i](x); for (let i = 0; i < m; i++) x[k + 1 + i] = NEU[i]; const y = this.aus(x); x[k] = y; return y;
  }
  stand() { return { x: [...this.x], erst: this.erst }; }
  setze(s) { s.x.forEach((v, i) => { this.x[i] = v ?? NaN; }); this.erst = s.erst; return this; }
}
const NEU = new Float64Array(8);
/** Alle Anzeigen zu einer Folge von Ereignissen */
export function anzeigen(M, E, L = new Lauf(M)) { L.neu(); return E.map((e) => L.tu(e)); }
export const gleichZahl = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
/** Erklärt das Merkwerk alles Gesehene? laeufe: [{ e, o }], o[t] null: nicht gesehen */
export function erklaert(M, V, L = new Lauf(M)) { for (const v of V) { L.neu(); for (let t = 0; t < v.e.length; t++) { const y = L.tu(v.e[t]); if (v.o[t] !== null && v.o[t] !== undefined && !gleichZahl(y, v.o[t])) return false; } } return true; }

// ──────────────────────────────────────────────────────────────── Vorrat an Merkregeln ──
/** Werte, an denen sich zwei Merkregeln unterscheiden müssen, um verschieden zu sein. Ein Teil der Punkte setzt Größen gleich, damit „gleich“ und „kleiner“ etwas zu tun haben */
const probepunkte = (n, k = 40, saat = 5) => { const r = zufall(saat), z = () => { const u = r(); return u < 0.5 ? Math.floor(r() * 4) : u < 0.9 ? Math.floor(r() * 14) - 2 : Math.floor(r() * 40) / 2; }; return Array.from({ length: n }, (_, j) => Array.from({ length: k }, (_, i) => (j && i % (n + 1) === j ? null : z()))).map((L, j, A) => L.map((v, i) => v ?? A[i % j][i])); };
const LAGER = new Map(), zaehle = (t, n) => (Array.isArray(t) ? t.slice(1).reduce((s, q) => s + zaehle(q, n), 0) : t === n ? 1 : 0);
/**
 * Alle verschiedenen Merkregeln bis zu einem Preis, das Einfachste zuerst. Namen: x0 der eigene alte Wert, x1 … das Ereignis, dann eine weitere Größe (die letzte
 * Anzeige oder ein anderer Merker), zuletzt eine Zahl aus der Beobachtung (loch: höchstens einmal, kostet eins mehr).
 * preise: { Schritt: Preis }, gelernt oder leer. Hängt an keiner Aufgabe und wird nur einmal aufgeschrieben
 */
export function vorrat(ke, { preise = null, bis = 7, bisLoch = 6, hoechst = 9000, budget = 5e6, konst = [0, 1, 2], tore = true } = {}) {
  const key = JSON.stringify([ke, preise, bis, bisLoch, hoechst, budget, konst, tore]); if (LAGER.has(key)) return LAGER.get(key); const n = ke + 2, L = [], torL = []; let schritte = 0;
  for (const mitLoch of [false, true]) { const P = probepunkte(n + (mitLoch ? 1 : 0)), S = new Suche({ k: P[0].length, ein: P.map((w) => ({ typ: 'z', werte: w })), aus: null, ops: SCHRITTE, konst: mitLoch ? konst.slice(0, 2) : konst, budget, gewichte: preise }); S.blaetter(); S.vorwaerts(mitLoch ? bisLoch : bis); schritte += S.Q.n; for (const e of S.E) { if (e.typ !== 'z' && e.typ !== 'b') continue; const t = S.term(e); if (typeof t === 'number' || (mitLoch && zaehle(t, `x${n}`) !== 1)) continue; L.push({ t, c: e.c + (mitLoch ? 1 : 0), f: funktion(t), eigen: zaehle(t, 'x0') > 0, weiter: zaehle(t, `x${n - 1}`) > 0, loch: mitLoch }); } }
  if (tore) { // Merker mit Tor: Das Ereignis entscheidet, ob behalten, ersetzt oder fortgeschrieben wird. Der Gedanke stammt aus einer Vorlage des Auftraggebers, wo der Eingang die Schrittweite des Gedächtnisses bestimmt
    const P = probepunkte(n + 1), k = P[0].length, x = new Float64Array(n + 1), bild = (f) => { let s = ''; for (let i = 0; i < k; i++) { for (let j = 0; j <= n; j++) x[j] = P[j][i]; s += `${Math.round(f(x) * 1e4)},`; } return s; }, da = new Set(L.map((g) => bild(g.f))), q = `x${n - 1}`, loch = `x${n}`, E = Array.from({ length: ke }, (_, i) => `x${1 + i}`), C = [...E.flatMap((e) => [['gleich', e, 0], ['kleiner', e, loch], ['kleiner', loch, e], ['gleich', e, loch], ['kleiner', 'x0', e], ['kleiner', e, 'x0'], ['gleich', e, q], ['kleiner', q, e], ['kleiner', e, q]]), ...(ke === 2 ? [['kleiner', 'x1', 'x2'], ['kleiner', 'x2', 'x1']] : []), ['kleiner', 'x0', loch], ['kleiner', loch, ['plus', 'x0', 'x1']]], U = ['x0', ['plus', 'x0', 1], 0, 1, ['minus', 1, 'x0'], ['minus', 'x0', 1], ...E.flatMap((e) => [e, ['plus', 'x0', e], ['minus', 'x0', e]])]; schritte += C.length * U.length * U.length * k;
    for (const c of C) for (const u of U) for (const v of U) { if (u === v) continue; const t = ['wenn', c, u, v], f = funktion(t), b = bild(f); if (da.has(b)) continue; da.add(b); torL.push({ t, c: preis(t), f, eigen: zaehle(t, 'x0') > 0, weiter: zaehle(t, q) > 0, loch: zaehle(t, loch) > 0, tor: true }); }
    torL.sort((a, b) => a.c - b.c);
  }
  L.sort((a, b) => a.c - b.c); const vorn = L.filter((g) => g.c <= 4), o = { L: [...vorn, ...torL, ...L.slice(vorn.length)].slice(0, hoechst), schritte, ort: n }; o.L.forEach((g, i) => { g.nr = i; }); LAGER.set(key, o); if (LAGER.size > 7) LAGER.delete(LAGER.keys().next().value); return o;
}
export { GROSS, Suche, abdruck, artVon };
