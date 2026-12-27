// Aufgaben für den Kern: kleine Entwicklungsarbeiten. Gegeben sind Beispiele (Eingabe → gewünschtes Ergebnis), gesucht ist das Verfahren.
//
// Die richtigen Antworten rechnet gewöhnliches JavaScript aus, nicht die Sprache des Kerns. GENESIS bekommt nur die sichtbaren Beispiele;
// die verborgenen Eingaben bleiben beim Prüfer (pruefer.mjs). Namen und Familien stehen nie in der Aufgabe, die GENESIS sieht.
//
//   LERNEN      zehn Familien L1 … L10; daran darf gelernt werden
//   ENTWICKLUNG dieselben Familien mit anderen Zahlen und Zusammensetzungen; daran wird ausgewählt
//   ABSCHLUSS   a) dieselben Familien, frische Aufgaben · b) KREUZ: Verkettungen, die in keiner Lernaufgabe vorkommen · c) N1 … N5: Familien,
//               deren Gedanke beim Lernen nie vorkam

import { zufall } from '../../app/src/kern/sprache.js';

const S = (x) => x.reduce((a, b) => a + b, 0), max = (x) => Math.max(...x), min = (x) => Math.min(...x), mittel = (x) => S(x) / x.length, abst = (x) => x.slice(1).map((v, i) => v - x[i]), lauf = (x) => { let s = 0; return x.map((v) => (s += v)); }, lmax = (x) => { let m = -Infinity; return x.map((v) => (m = Math.max(m, v))); }, ab = (x) => [...x].sort((a, b) => b - a), auf = (x) => [...x].sort((a, b) => a - b), nach = (x, k) => x.map((v, i) => [v, k[i], i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((q) => q[0]), spanne = (x) => max(x) - min(x), mod = (a, b) => a - b * Math.floor(a / b), st = (x) => x.map((_, i) => i + 1);

/** Woraus die Eingaben gewürfelt werden */
const REIHE = { klein: (r) => Math.floor(r() * 10), mehr: (r) => 1 + Math.floor(r() * 30), auchminus: (r) => Math.floor(r() * 25) - 9, dauer: (r) => 1 + Math.floor(r() * 9), zeiten: null };
const reihe = (r, art, n) => { if (art === 'zeiten') { let t = Math.floor(r() * 6); return Array.from({ length: n }, () => (t += 1 + Math.floor(r() * 9))); } return Array.from({ length: n }, () => REIHE[art](r)); };
const wahl = (r, L) => L[Math.floor(r() * L.length)], ganz = (r, a, b) => a + Math.floor(r() * (b - a + 1));
/** e: Eingaben: Name einer Reihe, oder [von, bis] für eine Zahl; '=0' gleiche Länge wie Reihe 0 */
const A = (name, e, aus, f) => ({ name, e, aus, f });
const c = (r) => wahl(r, [1, 2, 3, 5]);

// ───────────────────────────────────────────────────────────────────────────── Lernfamilien ──
export const LERN = {
  L1_abstaende: [
    () => A('Abstände', ['auchminus'], 'l', (x) => abst(x)), (r, k = c(r)) => A(`Abstände plus ${k}`, ['mehr'], 'l', (x) => abst(x).map((v) => v + k)), () => A('größter Sprung', ['auchminus'], 'z', (x) => max(abst(x))), () => A('kleinster Sprung', ['mehr'], 'z', (x) => min(abst(x))),
    () => A('Anstiege zählen', ['mehr'], 'z', (x) => abst(x).filter((v) => v > 0).length), () => A('Sprünge über Grenze', ['zeiten', [2, 6]], 'z', (x, g) => abst(x).filter((v) => v > g).length), () => A('mittlerer Abstand', ['zeiten'], 'z', (x) => mittel(abst(x))), () => A('Sprünge der Größe nach', ['auchminus'], 'l', (x) => auf(abst(x))), (r, k = c(r)) => A(`Abstände mal ${k}`, ['auchminus'], 'l', (x) => abst(x).map((v) => v * k)), () => A('doppelter größter Sprung', ['mehr'], 'z', (x) => 2 * max(abst(x))),
  ],
  L2_mittel: [
    () => A('Mittelwert', ['mehr'], 'z', (x) => mittel(x)), () => A('Abweichung vom Mittel', ['mehr'], 'l', (x) => x.map((v) => v - mittel(x))), () => A('über dem Mittel', ['mehr'], 'l', (x) => x.filter((v) => v > mittel(x))), () => A('wie viele über dem Mittel', ['mehr'], 'z', (x) => x.filter((v) => v > mittel(x)).length), (r, k = c(r)) => A(`Mittel plus ${k}`, ['auchminus'], 'z', (x) => mittel(x) + k),
    () => A('Mittel minus Vorgabe', ['mehr', [1, 9]], 'z', (x, g) => mittel(x) - g), () => A('erstes gegen Mittel', ['mehr'], 'z', (x) => x[0] - mittel(x)), () => A('Verhältnis zum Mittel', ['mehr'], 'l', (x) => x.map((v) => v / mittel(x))), () => A('Mittel zweier Reihen', ['mehr', '=mehr'], 'z', (x, y) => mittel(x) + mittel(y)), () => A('Größtes über Mittel', ['mehr'], 'z', (x) => max(x) - mittel(x)),
  ],
  L3_spanne: [
    () => A('Spannweite', ['auchminus'], 'z', (x) => spanne(x)), () => A('Abstand zum Kleinsten', ['mehr'], 'l', (x) => x.map((v) => v - min(x))), () => A('Abstand zum Größten', ['mehr'], 'l', (x) => x.map((v) => max(x) - v)), () => A('auf 0 bis 1', ['mehr'], 'l', (x) => x.map((v) => (v - min(x)) / spanne(x))), () => A('halbe Spannweite', ['mehr'], 'z', (x) => spanne(x) / 2), () => A('Mitte zwischen den Enden', ['mehr'], 'z', (x) => (max(x) + min(x)) / 2),
    (r, k = c(r)) => A(`Spannweite plus ${k}`, ['mehr'], 'z', (x) => spanne(x) + k), () => A('Spannweite mal Länge', ['klein'], 'z', (x) => spanne(x) * x.length), () => A('ist die Spanne größer', ['mehr', [8, 24]], 'b', (x, g) => (spanne(x) > g ? 1 : 0)), () => A('obere Hälfte', ['mehr'], 'l', (x) => x.filter((v) => v > (max(x) + min(x)) / 2)),
  ],
  L4_laufend: [
    () => A('Kontostand', ['auchminus'], 'l', (x) => lauf(x)), () => A('Kontostand mit Anfang', ['auchminus', [1, 20]], 'l', (x, a) => lauf(x).map((v) => v + a)), () => A('Rückstand zum Höchststand', ['mehr'], 'l', (x) => lmax(x).map((v, i) => v - x[i])), () => A('größter Rückfall', ['mehr'], 'z', (x) => max(lmax(x).map((v, i) => v - x[i]))), () => A('höchster Kontostand', ['auchminus'], 'z', (x) => max(lauf(x))), () => A('tiefster Kontostand', ['auchminus'], 'z', (x) => min(lauf(x))),
    () => A('laufendes Mittel', ['mehr'], 'l', (x) => lauf(x).map((v, i) => v / (i + 1))), () => A('Anteil bis hier', ['mehr'], 'l', (x) => lauf(x).map((v) => v / S(x))), () => A('was noch kommt', ['mehr'], 'l', (x) => lauf(x).map((v) => S(x) - v)), () => A('neue Höchststände', ['mehr'], 'z', (x) => abst(lmax(x)).filter((v) => v > 0).length),
  ],
  L5_auswahl: [
    () => A('größer als Vorgabe', ['mehr', [6, 20]], 'l', (x, g) => x.filter((v) => v > g)), () => A('kleiner als Vorgabe', ['mehr', [8, 24]], 'l', (x, g) => x.filter((v) => v < g)), () => A('wie viele größer', ['mehr', [6, 20]], 'z', (x, g) => x.filter((v) => v > g).length), () => A('Summe der größeren', ['mehr', [6, 20]], 'z', (x, g) => S(x.filter((v) => v > g))), () => A('gerade Zahlen', ['mehr'], 'l', (x) => x.filter((v) => mod(v, 2) === 0)), () => A('wie viele gerade', ['mehr'], 'z', (x) => x.filter((v) => mod(v, 2) === 0).length),
    () => A('alles außer dem Größten', ['mehr'], 'l', (x) => x.filter((v) => v !== max(x))), () => A('ohne Nullen', ['klein'], 'l', (x) => x.filter((v) => v !== 0)), () => A('Anteil der größeren', ['mehr', [6, 20]], 'z', (x, g) => x.filter((v) => v > g).length / x.length), () => A('Überschuss über Vorgabe', ['mehr', [6, 18]], 'z', (x, g) => S(x.map((v) => Math.max(0, v - g)))),
  ],
  L6_ordnung: [
    () => A('absteigend', ['auchminus'], 'l', (x) => ab(x)), () => A('zweitgrößtes', ['mehr'], 'z', (x) => ab(x)[1]), () => A('zweitkleinstes', ['mehr'], 'z', (x) => auf(x)[1]), () => A('k-größtes', ['mehr', [1, 4]], 'z', (x, k) => ab(x)[k - 1]), () => A('Reihenfolge der Stellen', ['mehr'], 'l', (x) => nach(st(x), x)), () => A('a nach b geordnet', ['mehr', '=mehr'], 'l', (x, y) => nach(x, y)), () => A('a nach b absteigend', ['klein', '=mehr'], 'l', (x, y) => nach(x, y.map((v) => -v))),
    () => A('Abstand der zwei größten', ['mehr'], 'z', (x) => ab(x)[0] - ab(x)[1]), () => A('wer hat das kleinste b', ['mehr', '=mehr'], 'z', (x, y) => nach(x, y)[0]), () => A('Summe ohne beide Enden', ['mehr'], 'z', (x) => S(x) - max(x) - min(x)),
  ],
  L7_zweireihen: [
    () => A('Summe der Produkte', ['klein', '=klein'], 'z', (x, y) => S(x.map((v, i) => v * y[i]))), () => A('gewichtetes Mittel', ['mehr', '=dauer'], 'z', (x, y) => S(x.map((v, i) => v * y[i])) / S(y)), () => A('Verhältnis', ['mehr', '=dauer'], 'l', (x, y) => x.map((v, i) => v / y[i])), () => A('bestes Verhältnis', ['mehr', '=dauer'], 'z', (x, y) => max(x.map((v, i) => v / y[i]))), () => A('wo ist a größer', ['mehr', '=mehr'], 'l', (x, y) => x.filter((v, i) => v > y[i])), () => A('wie oft ist a größer', ['mehr', '=mehr'], 'z', (x, y) => x.filter((v, i) => v > y[i]).length),
    () => A('Unterschied der Summen', ['mehr', '=mehr'], 'z', (x, y) => S(x) - S(y)), () => A('nach Verhältnis geordnet', ['mehr', '=dauer'], 'l', (x, y) => nach(x, x.map((v, i) => v / y[i]))), () => A('das jeweils Größere', ['mehr', '=mehr'], 'l', (x, y) => x.map((v, i) => Math.max(v, y[i]))), () => A('Gesamtkosten mit Aufschlag', ['klein', '=klein', [1, 9]], 'z', (x, y, g) => S(x.map((v, i) => v * y[i])) + g),
  ],
  L8_budget: [
    () => A('wie viele passen', ['dauer', [8, 26]], 'z', (x, b) => lauf(x).filter((v) => v <= b).length), () => A('welche passen', ['dauer', [8, 26]], 'l', (x, b) => x.filter((v, i) => lauf(x)[i] <= b)), () => A('wie viele kleinste passen', ['dauer', [8, 26]], 'z', (x, b) => lauf(auf(x)).filter((v) => v <= b).length), () => A('die kleinsten, die passen', ['dauer', [8, 26]], 'l', (x, b) => auf(x).filter((v, i) => lauf(auf(x))[i] <= b)), () => A('was übrig bleibt', ['dauer', [30, 60]], 'z', (x, b) => b - S(x)),
    () => A('verbraucht', ['dauer', [8, 26]], 'z', (x, b) => S(x.filter((v, i) => lauf(x)[i] <= b))), () => A('Rest nach jedem Schritt', ['dauer', [20, 50]], 'l', (x, b) => lauf(x).map((v) => b - v)), () => A('passt alles', ['dauer', [10, 40]], 'b', (x, b) => (S(x) <= b ? 1 : 0)),
  ],
  L9_ablauf: [
    () => A('Endzeiten', ['dauer', [0, 9]], 'l', (x, t) => lauf(x).map((v) => v + t)), () => A('Anfangszeiten', ['dauer'], 'l', (x) => [0, ...lauf(x).slice(0, -1)]), () => A('Verspätung', ['dauer', '=mehr'], 'l', (x, f) => lauf(x).map((v, i) => Math.max(0, v - f[i]))), () => A('wie viele zu spät', ['dauer', '=mehr'], 'z', (x, f) => lauf(x).filter((v, i) => v > f[i]).length), () => A('größte Verspätung', ['dauer', '=mehr'], 'z', (x, f) => max(lauf(x).map((v, i) => v - f[i]))), () => A('Summe der Endzeiten', ['dauer'], 'z', (x) => S(lauf(x))),
    () => A('Endzeiten, Kurzes zuerst', ['dauer'], 'l', (x) => lauf(auf(x))), () => A('Summe der Endzeiten, Kurzes zuerst', ['dauer'], 'z', (x) => S(lauf(auf(x)))), () => A('gewichtete Endzeiten', ['dauer', '=dauer'], 'z', (x, g) => S(lauf(x).map((v, i) => v * g[i]))),
  ],
  L10_muster: [
    (r, k = wahl(r, [2, 3])) => A(`jedes ${k}. Glied`, ['mehr'], 'l', (x) => x.filter((v, i) => (i + 1) % k === 0)), () => A('jedes n-te Glied', ['mehr', [2, 3]], 'l', (x, k) => x.filter((v, i) => (i + 1) % k === 0)), () => A('Stelle mal Wert', ['klein'], 'l', (x) => x.map((v, i) => v * (i + 1))), () => A('gewichtete Stellen', ['klein'], 'z', (x) => S(x.map((v, i) => v * (i + 1)))), (r, k = wahl(r, [2, 3, 5])) => A(`Rest durch ${k}`, ['mehr'], 'l', (x) => x.map((v) => mod(v, k))), () => A('Rest durch Vorgabe', ['mehr', [3, 9]], 'l', (x, k) => x.map((v) => mod(v, k))),
    () => A('Spiegelsumme', ['mehr'], 'l', (x) => x.map((v, i) => v + x[x.length - 1 - i])), () => A('ist es spiegelgleich', ['klein'], 'z', (x) => x.filter((v, i) => v === x[x.length - 1 - i]).length), () => A('Teilbare zählen', ['mehr', [2, 5]], 'z', (x, k) => x.filter((v) => mod(v, k) === 0).length), () => A('gerundete Hälfte', ['mehr'], 'l', (x) => x.map((v) => Math.floor(v / 2))),
  ],
};

// ──────────────────────────────────────────────────────────────── Kreuz: neue Verkettungen ──
export const INNEN = {
  abst: ['Abstände', 'L1', (x) => abst(x)], abw: ['Abweichungen vom Mittel', 'L2', (x) => x.map((v) => v - mittel(x))], vonmin: ['Abstände zum Kleinsten', 'L3', (x) => x.map((v) => v - min(x))], norm: ['auf 0 bis 1 gebracht', 'L3', (x) => x.map((v) => (v - min(x)) / spanne(x))], rueck: ['Rückstände', 'L4', (x) => lmax(x).map((v, i) => v - x[i])], lmit: ['laufende Mittel', 'L4', (x) => lauf(x).map((v, i) => v / (i + 1))], konto: ['Kontostände', 'L4', (x) => lauf(x)], ab: ['absteigend geordnet', 'L6', (x) => ab(x)], gew: ['Stelle mal Wert', 'L10', (x) => x.map((v, i) => v * (i + 1))], spiegel: ['Spiegelsummen', 'L10', (x) => x.map((v, i) => v + x[x.length - 1 - i])],
};
export const AUSSEN = {
  mittel: ['Mittel von', 'L2', 'z', (x) => mittel(x)], spanne: ['Spannweite von', 'L3', 'z', (x) => spanne(x)], rueck: ['größter Rückfall von', 'L4', 'z', (x) => max(lmax(x).map((v, i) => v - x[i]))], ueber: ['wie viele über dem Mittel bei', 'L2', 'z', (x) => x.filter((v) => v > mittel(x) + 1e-9).length], zwei: ['zweitgrößtes von', 'L6', 'z', (x) => ab(x)[1]], anst: ['Anstiege zählen in', 'L1', 'z', (x) => abst(x).filter((v) => v > 1e-9).length], sprung: ['größter Sprung in', 'L1', 'z', (x) => max(abst(x))],
  abst: ['Abstände von', 'L1', 'l', (x) => abst(x)], abw: ['Abweichung vom Mittel bei', 'L2', 'l', (x) => x.map((v) => v - mittel(x))], auswahl: ['über dem Mittel liegende bei', 'L2', 'l', (x) => x.filter((v) => v > mittel(x) + 1e-9)], stellen: ['Reihenfolge der Stellen bei', 'L6', 'l', (x) => nach(st(x), x)], konto: ['Kontostand über', 'L4', 'l', (x) => lauf(x)], rueckst: ['Rückstände bei', 'L4', 'l', (x) => lmax(x).map((v, i) => v - x[i])],
};
/** Paare, die in keiner Lernaufgabe vorkommen (auch nicht in anderer Schreibweise) */
const VERTRAUT = new Set(['mittel/abst', 'sprung/ab', 'zwei/ab', 'abst/konto', 'konto/abst', 'mittel/abw', 'spanne/vonmin', 'spanne/ab', 'mittel/ab', 'zwei/abw', 'rueck/ab', 'ueber/ab', 'rueckst/ab', 'sprung/konto', 'anst/ab', 'spanne/abw', 'abst/vonmin', 'abst/abw', 'anst/abw', 'anst/vonmin', 'sprung/abw', 'sprung/vonmin', 'ueber/abw', 'ueber/vonmin', 'stellen/abw', 'stellen/vonmin', 'rueckst/abw', 'rueckst/vonmin', 'rueck/abw', 'rueck/vonmin', 'spanne/norm', 'anst/norm', 'ueber/norm', 'stellen/norm', 'abw/abw', 'abw/vonmin', 'anst/konto', 'stellen/ab', 'sprung/lmit']);
export const KREUZ = Object.keys(AUSSEN).flatMap((a) => Object.keys(INNEN).filter((i) => !VERTRAUT.has(`${a}/${i}`)).map((i) => (r) => { const [na, , typ, f] = AUSSEN[a], [ni, , g] = INNEN[i]; const o = A(`${na}: ${ni}`, [i === 'konto' ? 'auchminus' : wahl(r, ['mehr', 'auchminus'])], typ, (x) => f(g(x))); o.kreuz = `${a}/${i}`; return o; }));

// ─────────────────────────────────────────────────────────────────── Neue Familien, nie geübt ──
export const NEU = {
  N1_glaetten: [
    () => A('Mitte zwischen Nachbarn', ['mehr'], 'l', (x) => x.slice(1).map((v, i) => (v + x[i]) / 2)), () => A('Summe der Nachbarn', ['mehr'], 'l', (x) => x.slice(1).map((v, i) => v + x[i])), () => A('zweite Abstände', ['auchminus'], 'l', (x) => abst(abst(x))), () => A('größte Nachbarsumme', ['auchminus'], 'z', (x) => max(x.slice(1).map((v, i) => v + x[i]))), () => A('Krümmung zählen', ['mehr'], 'z', (x) => abst(abst(x)).filter((v) => v > 0).length), () => A('das Größere der Nachbarn', ['mehr'], 'l', (x) => x.slice(1).map((v, i) => Math.max(v, x[i]))),
  ],
  N2_pruefziffer: [
    (r, m = wahl(r, [7, 9, 10, 11])) => A(`Prüfziffer mod ${m}`, ['klein', [m, m]], 'z', (x, k) => mod(S(x.map((v, i) => v * (i + 1))), k)), () => A('Quersumme mod Vorgabe', ['klein', [5, 11]], 'z', (x, k) => mod(S(x), k)), () => A('Ergänzung zur Vorgabe', ['klein', [7, 11]], 'z', (x, k) => k - mod(S(x), k)), () => A('Prüfsumme rückwärts', ['klein'], 'z', (x) => S(x.map((v, i) => v * (x.length - i)))), () => A('stimmt die Ziffer', ['klein', [2, 4]], 'b', (x, k) => (mod(S(x), k) === 0 ? 1 : 0)),
  ],
  N3_staffel: [
    () => A('Rabatt ab Menge', ['mehr', [8, 18]], 'l', (x, g) => x.map((v) => (v > g ? v / 2 : v))), () => A('Deckel', ['mehr', [8, 22]], 'l', (x, g) => x.map((v) => Math.min(v, g))), () => A('Zuschlag unter Grenze', ['mehr', [8, 18]], 'l', (x, g) => x.map((v) => (v < g ? v + 5 : v))), () => A('Deckel und Boden', ['auchminus', [6, 12]], 'l', (x, g) => x.map((v) => Math.max(0, Math.min(v, g)))), () => A('gekürzte Summe', ['mehr', [8, 22]], 'z', (x, g) => S(x.map((v) => Math.min(v, g)))),
  ],
  N4_vergleich: [
    () => A('größter Unterschied zweier Reihen', ['mehr', '=mehr'], 'z', (x, y) => max(x.map((v, i) => v - y[i]))), () => A('Summe der Beträge', ['mehr', '=mehr'], 'z', (x, y) => S(x.map((v, i) => Math.abs(v - y[i])))), () => A('Abstand je Stelle', ['mehr', '=mehr'], 'l', (x, y) => x.map((v, i) => Math.abs(v - y[i]))), () => A('gleiche Stellen', ['klein', '=klein'], 'z', (x, y) => x.filter((v, i) => v === y[i]).length), () => A('mittlerer Unterschied', ['mehr', '=mehr'], 'z', (x, y) => mittel(x.map((v, i) => v - y[i]))),
  ],
  N5_streuung: [
    () => A('Summe der Quadrate', ['klein'], 'z', (x) => S(x.map((v) => v * v))), () => A('Quadrate der Abweichung', ['klein'], 'l', (x) => x.map((v) => (v - mittel(x)) ** 2)), () => A('Streuung', ['klein'], 'z', (x) => mittel(x.map((v) => (v - mittel(x)) ** 2))), () => A('mittlerer Betrag der Abweichung', ['klein'], 'z', (x) => mittel(x.map((v) => Math.abs(v - mittel(x))))), () => A('Produkt mit dem Größten', ['klein'], 'l', (x) => x.map((v) => v * max(x))),
  ],
};

// ────────────────────────────────────────────────────────────────────── Aufgaben würfeln ──
/** Wird die Vorgabe genau getroffen? Dann entscheidet sich, ob „größer“ oder „größer oder gleich“ gemeint war; ein guter Auftrag zeigt solche Fälle */
const getroffen = (ein) => { const g = ein.at(-1); if (Array.isArray(g)) return ein.length === 2 && lauf(ein[0]).some((v, i) => v === g[i]); const x = ein[0]; return x.includes(g) || lauf(x).includes(g) || lauf(auf(x)).includes(g) || abst(x).includes(g); };
const gleich = (a, b) => (Array.isArray(a) ? a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-9) : Math.abs(a - b) < 1e-9);
/** Aus einer Vorlage wird eine Aufgabe mit sichtbaren und verborgenen Beispielen. null: ergibt hier keine brauchbare Aufgabe */
export function wuerfle(v, saat, { sichtbar = null, verborgen = 12 } = {}) {
  const r = zufall(saat), t = v(r), typen = t.e.map((q) => (Array.isArray(q) ? 'z' : 'l')), k = sichtbar ?? (t.aus === 'l' ? 6 : 8), B = [], da = new Set(); let versuche = 0;
  while (B.length < k + verborgen && versuche++ < 400) {
    if (B.length === k && t.e.length > 1 && versuche < 120 && B.some((b) => getroffen(b.ein)) === false) B.length = k - 1; const n = ganz(r, 4, 9) + (B.length >= k && r() < 0.25 ? 4 : 0), ein = t.e.map((q) => (Array.isArray(q) ? ganz(r, q[0], q[1]) : reihe(r, q.replace('=', ''), n))); let aus; try { aus = t.f(...ein); } catch { continue; } const w = Array.isArray(aus) ? aus : [aus]; if (!w.length || w.some((x) => !Number.isFinite(x) || Math.abs(x) > 1e6)) continue; const s = JSON.stringify(ein); if (da.has(s)) continue; da.add(s); B.push({ ein, aus });
  }
  if (B.length < k + verborgen) return null; const vis = B.slice(0, k), hid = B.slice(k); if (vis.every((b) => gleich(b.aus, vis[0].aus))) return null; if (t.aus === 'b' && new Set(vis.map((b) => b.aus)).size < 2) return null;
  return { name: t.name, kreuz: t.kreuz || null, typen, aus: t.aus, sichtbar: vis, verborgen: hid };
}
/** Eine Folge von Aufgaben. familien: Name → Vorlagen. @returns [{ id, familie, name, aufgabe (für GENESIS), verborgen (für den Prüfer) }] */
export function folge(familien, zahl, saat, o = {}) {
  const r = zufall(saat), F = Object.keys(familien), L = [], je = Object.fromEntries(F.map((f) => [f, 0])); let i = 0;
  while (L.length < zahl && i < zahl * 20) { const f = F[i % F.length], V = familien[f], v = o.reihum ? V[je[f] % V.length] : wahl(r, V); i++; je[f]++; const a = wuerfle(v, Math.floor(r() * 2 ** 30) + i, o); if (!a) continue; L.push({ id: `${saat}-${L.length}`, familie: f, name: a.name, kreuz: a.kreuz, aufgabe: { typen: a.typen, aus: a.aus, beispiele: a.sichtbar }, verborgen: a.verborgen }); }
  return L;
}
/** Ein Teil der Verkettungen dient der Entwicklung, der andere bleibt bis zum Schluss liegen. Die Teilung hängt nur am Namen */
const los = (s) => { let h = 7; for (const c of s) h = (Math.imul(h, 131) + c.charCodeAt(0)) >>> 0; return h % 5; };
export const KREUZ_ENTWICKLUNG = { KREUZ: KREUZ.filter((f) => los(f(zufall(1)).kreuz) < 2) }, KREUZ_ABSCHLUSS = { KREUZ: KREUZ.filter((f) => los(f(zufall(1)).kreuz) >= 2) };
export const KREUZFAMILIE = { KREUZ }, NEU_ENTWICKLUNG = { N1_glaetten: NEU.N1_glaetten, N2_pruefziffer: NEU.N2_pruefziffer };
