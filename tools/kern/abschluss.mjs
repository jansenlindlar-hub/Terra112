// Abschlussfälle. Festgelegt, bevor der Lernlauf beginnt; beim Entwickeln des Kerns wurde keine dieser Aufgaben je gelöst oder angesehen,
// wie gut sie gelingt. GENESIS bekommt davon nur die sichtbaren Beispiele der einzelnen Aufgabe, und erst nach dem Lernen.
//
//   GEUEBT   die zehn Lernfamilien mit frischen Zahlen
//   KETTE    zwei Eingaben, erst verknüpft, dann ausgewertet: Verkettungen, die beim Lernen nie vorkamen
//   M1 … M8  acht Familien, deren Gedanke beim Lernen nie vorkam
import { AUSSEN, LERN, NEU, folge, wuerfle } from './aufgaben.mjs';
import { zufall } from '../../app/src/kern/sprache.js';

const S = (x) => x.reduce((a, b) => a + b, 0), max = (x) => Math.max(...x), min = (x) => Math.min(...x), mittel = (x) => S(x) / x.length, lauf = (x) => { let s = 0; return x.map((v) => (s += v)); }, auf = (x) => [...x].sort((a, b) => a - b), ab = (x) => [...x].sort((a, b) => b - a), mod = (a, b) => ((a % b) + b) % b, nach = (x, w) => x.map((v, i) => [v, w[i], i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((q) => q[0]), wahl = (r, L) => L[Math.floor(r() * L.length)];
const A = (name, e, aus, f) => ({ name, e, aus, f });

// ──────────────────────────────────────────────────────────────────────────── KETTE ──
const ZWEI = {
  unterschied: ['der Unterschiede a−b', ['mehr', '=mehr'], (x, y) => x.map((v, i) => v - y[i])], produkt: ['der Produkte a·b', ['klein', '=klein'], (x, y) => x.map((v, i) => v * y[i])], verhaeltnis: ['der Verhältnisse a/b', ['mehr', '=dauer'], (x, y) => x.map((v, i) => v / y[i])], ueberzug: ['der Verspätungen', ['dauer', '=mehr'], (x, y) => lauf(x).map((v, i) => Math.max(0, v - y[i]))],
  gewichtet: ['der Endzeiten mal Gewicht', ['dauer', '=dauer'], (x, y) => lauf(x).map((v, i) => v * y[i])], geordnet: ['von a, nach b geordnet', ['mehr', '=mehr'], (x, y) => nach(x, y)], bestand: ['des Bestands nach Zu- und Abgang', ['mehr', '=mehr'], (x, y) => lauf(x.map((v, i) => v - y[i]))], groesser: ['des jeweils Größeren', ['mehr', '=mehr'], (x, y) => x.map((v, i) => Math.max(v, y[i]))],
};
export const KETTE = Object.fromEntries(Object.keys(ZWEI).map((z) => [`K_${z}`, Object.keys(AUSSEN).map((a) => () => { const [na, , typ, f] = AUSSEN[a], [nz, e, g] = ZWEI[z]; return { ...A(`${na}: ${nz}`, e, typ, (x, y) => f(g(x, y))), kreuz: `${a}/${z}` }; })]));

// ─────────────────────────────────────────────────────────────────────────── M1 … M8 ──
const fenster = (x, k) => x.slice(k - 1).map((_, i) => S(x.slice(i, i + k)));
export const FREMD = {
  M1_fenster: [
    () => A('Summe je drei', ['mehr'], 'l', (x) => fenster(x, 3)), () => A('Mittel je drei', ['mehr'], 'l', (x) => fenster(x, 3).map((v) => v / 3)), () => A('stärkstes Paar', ['mehr'], 'z', (x) => max(fenster(x, 2))), () => A('schwächstes Dreierfenster', ['mehr'], 'z', (x) => min(fenster(x, 3))), () => A('übernächster Abstand', ['auchminus'], 'l', (x) => x.slice(2).map((v, i) => v - x[i])),
    () => A('Gipfel zählen', ['mehr'], 'z', (x) => x.slice(1, -1).filter((v, i) => v > x[i] && v > x[i + 2]).length), () => A('das Größere von Nachbarn', ['mehr'], 'l', (x) => x.slice(1).map((v, i) => Math.max(v, x[i]))), () => A('Produkt der Nachbarn', ['klein'], 'l', (x) => x.slice(1).map((v, i) => v * x[i])),
  ],
  M2_lager: [
    () => A('Bestand mit Anfang', ['klein', '=klein', [5, 30]], 'l', (x, y, a) => lauf(x.map((v, i) => v - y[i])).map((v) => v + a)), () => A('tiefster Bestand', ['klein', '=klein', [5, 30]], 'z', (x, y, a) => a + min(lauf(x.map((v, i) => v - y[i])))), () => A('Tage unter null', ['klein', '=klein', [0, 8]], 'z', (x, y, a) => lauf(x.map((v, i) => v - y[i])).filter((v) => v + a < 0).length), () => A('Bestand am Ende', ['klein', '=klein', [5, 30]], 'z', (x, y, a) => a + S(x) - S(y)),
    () => A('Anfang, damit es reicht', ['klein', '=klein'], 'z', (x, y) => Math.max(0, -min(lauf(x.map((v, i) => v - y[i]))))), () => A('Umsatz', ['klein', '=klein'], 'z', (x, y) => S(x) + S(y)), () => A('Tage mit Zuwachs', ['klein', '=klein'], 'z', (x, y) => x.filter((v, i) => v > y[i]).length), () => A('Lagergeld', ['klein', '=klein', [1, 5]], 'z', (x, y, p) => p * S(lauf(x.map((v, i) => v - y[i])))),
  ],
  M3_rang: [
    () => A('Rang jedes Werts', ['mehr'], 'l', (x) => x.map((v, i) => x.filter((w, j) => w < v || (w === v && j < i)).length + 1)), () => A('wie viele sind kleiner', ['mehr'], 'l', (x) => x.map((v) => x.filter((w) => w < v).length)), () => A('Stelle des Größten', ['mehr'], 'z', (x) => (new Set(x).size === x.length ? x.indexOf(max(x)) + 1 : NaN)), () => A('Stelle des Kleinsten', ['mehr'], 'z', (x) => (new Set(x).size === x.length ? x.indexOf(min(x)) + 1 : NaN)),
    () => A('Mitte der Reihe nach Größe', ['mehr'], 'z', (x) => auf(x)[Math.floor(x.length / 2)]), () => A('unteres Viertel', ['mehr'], 'l', (x) => auf(x).slice(0, Math.floor(x.length / 4) || NaN)), () => A('die drei größten zusammen', ['mehr'], 'z', (x) => S(ab(x).slice(0, 3))), () => A('Abstand zum Nächstgrößeren', ['mehr'], 'l', (x) => auf(x).slice(1).map((v, i) => v - auf(x)[i])),
  ],
  M4_anteile: [
    () => A('Anteil am Ganzen', ['mehr'], 'l', (x) => x.map((v) => v / S(x))), () => A('Prozent am Ganzen', ['mehr'], 'l', (x) => x.map((v) => (100 * v) / S(x))), () => A('größter Anteil', ['mehr'], 'z', (x) => max(x) / S(x)), () => A('Ballung', ['klein'], 'z', (x) => (S(x) ? S(x.map((v) => (v / S(x)) ** 2)) : NaN)), () => A('wie viele Große machen die Hälfte', ['mehr'], 'z', (x) => lauf(ab(x)).filter((v) => v < S(x) / 2 - 1e-9).length + 1),
    () => A('Anteil der zwei Größten', ['mehr'], 'z', (x) => (ab(x)[0] + ab(x)[1]) / S(x)), () => A('Verteilung eines Betrags', ['dauer', [50, 200]], 'l', (x, g) => x.map((v) => (v * g) / S(x))), () => A('Anteile, vom Größten an', ['mehr'], 'l', (x) => ab(x).map((v) => v / S(x))),
  ],
  M5_tarif: [
    () => A('Preis über Freimenge', ['mehr', [5, 18]], 'l', (x, f) => x.map((v) => Math.max(0, v - f) * 2)), () => A('Rechnung mit Freimenge', ['mehr', [5, 18]], 'z', (x, f) => S(x.map((v) => Math.max(0, v - f)))), () => A('wie viele zahlen', ['mehr', [5, 18]], 'z', (x, f) => x.filter((v) => v > f).length), () => A('Mindestpreis', ['mehr', [6, 15]], 'l', (x, m) => x.map((v) => Math.max(v, m))),
    () => A('Grundpreis und je Stück', ['mehr', [3, 12]], 'l', (x, g) => x.map((v) => 3 * v + g)), () => A('Rabatt auf den Größten', ['mehr'], 'z', (x) => S(x) - max(x) / 2), () => A('jeder dritte frei', ['mehr'], 'z', (x) => S(x.filter((_, i) => (i + 1) % 3 !== 0))), () => A('aufgerundet auf fünf', ['mehr'], 'l', (x) => x.map((v) => 5 * Math.floor((v + 4) / 5))),
  ],
  M6_teilgruppe: [
    () => A('a, wo b groß ist', ['mehr', '=mehr'], 'l', (x, y) => x.filter((_, i) => y[i] > mittel(y) + 1e-9)), () => A('Summe a, wo b groß ist', ['mehr', '=mehr'], 'z', (x, y) => S(x.filter((_, i) => y[i] > mittel(y) + 1e-9))), () => A('Summe a bis zur Grenze in b', ['mehr', '=mehr', [8, 22]], 'z', (x, y, g) => S(x.filter((_, i) => y[i] < g))), () => A('Mittel a über Grenze in b', ['mehr', '=mehr', [8, 18]], 'z', (x, y, g) => mittel(x.filter((_, i) => y[i] > g))),
    () => A('a des größten b', ['mehr', '=mehr'], 'z', (x, y) => (y.filter((v) => v === max(y)).length === 1 ? x[y.indexOf(max(y))] : NaN)), () => A('wo beide über der Grenze', ['mehr', '=mehr', [6, 16]], 'z', (x, y, g) => x.filter((v, i) => v > g && y[i] > g).length), () => A('b der größeren a', ['mehr', '=mehr', [8, 18]], 'l', (x, y, g) => y.filter((_, i) => x[i] > g)), () => A('größtes a unter Grenze in b', ['mehr', '=mehr', [10, 22]], 'z', (x, y, g) => max(x.filter((_, i) => y[i] < g))),
  ],
  M7_ziffern: [
    () => A('Wechselsumme', ['klein'], 'z', (x) => S(x.map((v, i) => (i % 2 ? -v : v)))), () => A('jede zweite doppelt', ['klein'], 'l', (x) => x.map((v, i) => (i % 2 ? 2 * v : v))), () => A('Summe mit jeder zweiten doppelt', ['klein'], 'z', (x) => S(x.map((v, i) => (i % 2 ? 2 * v : v)))), () => A('Prüfziffer mit Gewicht drei', ['klein'], 'z', (x) => mod(S(x.map((v, i) => (i % 2 ? 3 * v : v))), 10)),
    () => A('ungerade Stellen', ['klein'], 'z', (x) => S(x.filter((_, i) => i % 2 === 0))), () => A('Unterschied gerader und ungerader Stellen', ['klein'], 'z', (x) => S(x.filter((_, i) => i % 2 === 0)) - S(x.filter((_, i) => i % 2 === 1))), () => A('Reste laufend', ['klein', [5, 11]], 'l', (x, m) => lauf(x).map((v) => mod(v, m))), () => A('Quersumme der Verdopplung', ['klein'], 'l', (x) => x.map((v) => (2 * v > 9 ? 2 * v - 9 : 2 * v))),
  ],
  M8_folgen: [
    () => A('rückwärts laufende Summe', ['mehr'], 'l', (x) => lauf([...x].reverse()).reverse()), () => A('ohne das Erste und Letzte', ['mehr'], 'l', (x) => x.slice(1, -1)), () => A('Unterschied der Enden', ['auchminus'], 'z', (x) => x.at(-1) - x[0]), () => A('gegen den Anfang', ['auchminus'], 'l', (x) => x.map((v) => v - x[0])), () => A('Wachstum', ['mehr'], 'l', (x) => x.slice(1).map((v, i) => v / x[i])),
    () => A('kleinstes bisher', ['mehr'], 'l', (x) => { let m = Infinity; return x.map((v) => (m = Math.min(m, v))); }), () => A('Schwankung zusammen', ['auchminus'], 'z', (x) => S(x.slice(1).map((v, i) => Math.abs(v - x[i])))), () => A('erste gegen zweite Hälfte nach Größe', ['mehr'], 'z', (x) => (x.length % 2 ? NaN : S(ab(x).slice(0, x.length / 2)) - S(auf(x).slice(0, x.length / 2)))),
  ],
};
/** Gibt es dieselbe Rechnung schon unter den Lern- oder Entwicklungsaufgaben? Verglichen wird das Ergebnis auf gewürfelten Eingaben, nicht der Name */
export function doppelt(v, L = [...Object.values(LERN), ...Object.values(NEU)].flat()) { const r = zufall(5), t = v(zufall(1)), nah = (a, b) => (Array.isArray(a) ? Array.isArray(b) && a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 1e-9) : Math.abs(a - b) < 1e-9); return L.some((l) => { const q = l(zufall(1)); if (q.aus !== t.aus || q.e.length !== t.e.length || q.e.some((e, i) => Array.isArray(e) !== Array.isArray(t.e[i]))) return false; let n = 0; for (let k = 0; k < 12; k++) { const m = 4 + Math.floor(r() * 5), ein = t.e.map((e) => (Array.isArray(e) ? 1 + Math.floor(r() * 20) : Array.from({ length: m }, () => 1 + Math.floor(r() * 30)))); let a, b; try { a = t.f(...ein); b = q.f(...ein); } catch { continue; } if (Array.isArray(a) ? a.some((x) => !Number.isFinite(x)) : !Number.isFinite(a)) continue; if (!nah(a, b)) return false; n++; } return n > 4; }); }
const FREI = (F) => Object.fromEntries(Object.entries(F).map(([k, V]) => [k, V.filter((v) => !doppelt(v))]).filter(([, V]) => V.length));
let ZW = null;
/** @param {number} zahl ungefähre Zahl, saat: aus der Kennung des eingefrorenen Stands gebildet. Ein Viertel geübt, 35 % Ketten, 40 % fremde Familien */
export function abschluss(zahl, saat) { ZW ||= { K: FREI(KETTE), M: FREI(FREMD) }; const a = Math.round(zahl * 0.25), k = Math.round(zahl * 0.35); return [...folge(LERN, a, saat + 11, {}).map((q) => ({ ...q, art: 'geübt' })), ...folge(ZW.K, k, saat + 12, { reihum: true }).map((q) => ({ ...q, art: 'Kette' })), ...folge(ZW.M, zahl - a - k, saat + 13, { reihum: true }).map((q) => ({ ...q, art: 'fremd' }))]; }
export const umfang = () => { ZW ||= { K: FREI(KETTE), M: FREI(FREMD) }; const n = (F) => Object.values(F).reduce((s, V) => s + V.length, 0); return { geuebt: [Object.keys(LERN).length, n(LERN)], ketten: [Object.keys(ZW.K).length, n(ZW.K)], fremd: [Object.keys(ZW.M).length, n(ZW.M)] }; };
export { wuerfle };
