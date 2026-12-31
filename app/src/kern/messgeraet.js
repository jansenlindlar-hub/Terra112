// Messgeräte, die sie selbst zusammensetzt.
//
// Manches zeigt sich beim Zusehen nie: Zwei Vergangenheiten sehen bis zuletzt gleich aus und gehen später verschieden weiter. Dann hilft nur, etwas zu tun und dabei auf die Anzeige zu achten.
// Ein MESSGERÄT besteht aus drei Teilen, die alle aus dem Erlaubten zusammengesetzt sind:
//
//   Signal      eine Folge von Ereignissen, die man hinterherschickt
//   Verlauf     was die Anzeige währenddessen Schritt für Schritt tut
//   Auswertung  ein Ausdruck über diesem Verlauf, der daraus eine Zahl macht
//
// Brauchbar ist es, wenn dieselbe Vergangenheit immer dieselbe Zahl gibt und verschiedene Vergangenheiten verschiedene. Einblick in das Gerät gibt es nicht; jeder Schritt wird gezählt.
// Von mir sind die Bauarten der Signale (wiederholen, davor, ansteigen) und die Sprache der Auswertung. Welche Folge, welche Auswertung und der Name kommen aus der Suche.

import { Raum, feld, groesse, lesbar, rechne, schluessel, werte, zufall } from './sprache.js';
import { Suche } from './suche.js';
import { taufe } from './wissen.js';

const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** Bauarten: ein Ereignis mehrmals · eines davor, dann ein anderes mehrmals · ansteigend durch einen Bereich. E: alle erlaubten Ereignisse */
export function* signale(E) { for (const k of [1, 3, 8, 16]) for (const e of E) yield Array.from({ length: k }, () => e); for (const [a, b] of [[0, E.length], [0, Math.ceil(E.length / 2)], [Math.floor(E.length / 2), E.length]]) { const T = E.slice(a, b); if (T.length > 2) { yield T; yield T.slice().reverse(); } } for (const e of E) for (const f of E) if (!gleich(e, f)) for (const k of [2, 6]) yield [e, ...Array.from({ length: k }, () => f)]; }
const auswerten = (t, y) => { const R = new Raum(1), v = rechne(t, [feld(R, 'l', [y])], R); return v ? werte(R, v)[0] : null; };
export const lies = (G, y) => auswerten(G.auswertung, y);
/**
 * Erfindet ein Messgerät.
 * @param {object} o { versuch(Ereignisse) → Anzeigen (jedes Mal von vorn), vergangenheiten: Läufe, die beim Zusehen gleich aussehen, E: erlaubte Ereignisse, die beim Zusehen nie vorkamen (die anderen zeigen ja nichts), schritte: höchstens so viele Ereignisse }
 * @returns {{ geraet: { signal, auswertung, name, kosten, werte }|null, schritte, geprueft, beste }}
 */
export function erfinde({ versuch, vergangenheiten: P, E, schritte: hoch = 24000, hoechstLaenge = 16 }) {
  let n = 0, geprueft = 0; const L = [], lauf = (p, s) => { n += p.length + s.length; return versuch([...p, ...s]).slice(p.length); }; // Erst an wenigen Vergangenheiten: Bewegt sich die Anzeige überhaupt verschieden?
  for (const s of signale(E)) { if (n > hoch * 0.8) break; if (s.length > hoechstLaenge) continue; geprueft++; const Y = P.slice(0, 3).map((p) => lauf(p, s)); if (new Set(Y.map((y) => JSON.stringify(y))).size < 2) continue; for (const p of P.slice(3)) Y.push(lauf(p, s)); L.push({ s, Y, arten: new Set(Y.map((y) => JSON.stringify(y))).size }); }
  // Aus dem Verlauf eine Zahl machen: die kleinste Auswertung, die möglichst viele Vergangenheiten auseinanderhält; bei gleich vielen das kürzere Signal
  let best = null; const K = []; for (const { s, Y, arten } of L.sort((a, b) => b.arten - a.arten || a.s.length - b.s.length).slice(0, 14)) { const S = new Suche({ k: Y.length, ein: [{ typ: 'l', werte: Y }], aus: null, budget: 4e5, konst: [0, 1], ops: ['summe', 'letztes', 'erstes', 'groesstes', 'kleinstes', 'laenge', 'laufsumme', 'laufmax', 'umkehr', 'waehle', 'kleiner', 'gleich', 'nicht', 'plus', 'minus', 'ohne_erstes', 'ohne_letztes'] }); S.beiNeu = (e) => { if (e.typ !== 'z' || e.d.slice(0, Y.length).some((v) => !Number.isFinite(v))) return; const w = new Set(Array.from(e.d.slice(0, Y.length), (v) => Math.round(v * 1e4))).size - 0.12 * e.c - 0.012 * s.length; if (w <= 1) return; const x = { w, s, t: S.term(e), arten, werte: Array.from(e.d.slice(0, Y.length)) }; if (!best || w > best.w) best = x; K.push(x); }; S.blaetter(); S.vorwaerts(5); }
  if (!best) return { geraet: null, schritte: n, geprueft, beste: L.length }; // Wiederholbar? Dieselbe Vergangenheit noch einmal
  const wieder = P.slice(0, 3).every((p, i) => Math.abs((auswerten(best.t, lauf(p, best.s)) ?? NaN) - best.werte[i]) < 1e-9); if (!wieder) return { geraet: null, schritte: n, geprueft, grund: 'nicht wiederholbar' }; return { geraet: { signal: best.s, auswertung: best.t, name: taufe(`${JSON.stringify(best.s)}|${schluessel(best.t)}`), kosten: best.s.length, werte: best.werte, lesbar: lesbar(best.t, null, ['Verlauf']), groesse: groesse(best.t), andere: lesarten(K, best) }, schritte: n, geprueft };
}
/** Andere Auswertungen desselben Signals, die gleich viel unterscheiden: Welche die richtige Skala ist, zeigt sich erst, wenn sie daraus ein Gesetz machen will */
function lesarten(K, best) { const da = new Set([JSON.stringify(best.werte)]), O = [], n = new Set(best.werte).size; for (const x of K.filter((q) => q.s === best.s && new Set(q.werte).size >= n).sort((a, b) => b.w - a.w)) { const k = JSON.stringify(x.werte); if (da.has(k)) continue; da.add(k); O.push({ auswertung: x.t, lesbar: lesbar(x.t, null, ['Verlauf']) }); if (O.length >= 7) break; } return O; }
export { zufall };
