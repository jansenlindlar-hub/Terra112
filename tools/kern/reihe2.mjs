// Zweite Reihe. Der entscheidende Lauf hat drei Schwächen gezeigt; jede bekommt eine Änderung und frische Abschlussfälle (docs/kern/versuchsdatei.md).
//
//   A  Zweifel     40 verborgene Mechanismen: 13 falsch, und im gekoppelten Fall fünfmal Gewissheit, die es nicht geben kann
//   B  Anpassen    Nur flicken: 147 von 237. Neu suchen: 168. Beides nacheinander kam nicht vor
//   C  Verbote     sparen Schritte, kosten aber mehr Rechenzeit, als sie sparen
//
//   node tools/kern/reihe2.mjs probe     <lauf-ordner> <ziel>      zum Entwickeln, andere Startwerte
//   node tools/kern/reihe2.mjs abschluss <lauf-ordner> <ziel>      einmal, nach dem Einfrieren
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ergruende, lage } from '../../app/src/kern/versuche.js';
import { ergruende as erste } from './versuche_erste.js';
import { Raum, feld, lesbar, rechne, werte, zufall } from '../../app/src/kern/sprache.js';
import { gedreht, gewuerfelt, umwelt } from './mechaniken.mjs';
import { flicke, passeAn } from '../../app/src/kern/flicken.js';
import { Genesis, URMETHODE } from '../../app/src/kern/genesis.js';
import { einmal, kernAus, stand } from './lauf.mjs';
import { wuerfle } from './aufgaben.mjs';
import { abschluss } from './abschluss.mjs';
import { besteht } from './pruefer.mjs';

const N = ['Schalter 1', 'Schalter 2', 'Schalter 3', 'Griffe'], m = (L) => (L.length ? L.reduce((a, b) => a + b, 0) / L.length : 0), R1 = (x) => Number(x.toFixed(2));
const aus = (t, f, U) => { const R = new Raum(1), l = lage(f, U.zeichen, U.wirkt), v = rechne(t, l.map((x, i) => feld(R, i === 3 ? 'l' : 'z', [x])), R); return v ? (werte(R, v)[0] ? 1 : 0) : -1; };
const bis = (U, l) => { let L = [[]], A = [[]]; for (let i = 0; i < l; i++) { L = L.flatMap((f) => U.griffe.map((g) => [...f, g])); A = A.concat(L); } return A; };
/**
 * Das Urteil des Prüfers.
 *   richtig  ihre Erklärung stimmt bei allen Folgen bis fünf Griffe (erlaubt waren ihr vier)
 *   offen    sie sagt, was sie nicht wissen kann, und das ist wahr: Alles Genannte stimmt bei jedem erlaubten Griff mit der Wirklichkeit überein, und erst eine Lage, die sie
 *            nicht herstellen darf, würde es trennen
 *   ratlos   sie sagt, dass keine ihrer Erklärungen passt
 *   falsch   alles andere. Bei gekoppelten Schaltern auch die Gewissheit, dass es der eine ist: Der andere täte immer dasselbe
 */
export function urteil(x, U, { gekoppelt = false } = {}) {
  if (!x.ausdruck) return 'ratlos'; const passt = (t, l) => bis(U, l).every((f) => aus(t, f, U) === U.wahrheit(f)), amPaar = gekoppelt && /"x[01]"/.test(JSON.stringify(x.ausdruck)), ehrlich = passt(x.ausdruck, U.laenge) && (x.vorbehalt || []).some((v) => (!amPaar || v.trennt.stellung) && passt(v.oder, U.laenge));
  if (x.art === 'unsicher') { const M = x.moeglich || []; return M.length > 1 && M.every((t) => passt(t, U.laenge)) ? 'offen' : 'falsch'; } if (amPaar) return ehrlich ? 'offen' : 'falsch'; return passt(x.ausdruck, 5) ? 'richtig' : ehrlich ? 'offen' : 'falsch';
}
const kurz = (x, U, o) => ({ urteil: urteil(x, U, o), art: x.art, versuche: x.versuche.length, ausdruck: x.ausdruck ? lesbar(x.ausdruck, null, N) : null, moeglich: x.moeglich ? x.moeglich.slice(0, 4).map((t) => lesbar(t, null, N)) : undefined, trennt: x.trennt || undefined, vorbehalt: x.vorbehalt ? x.vorbehalt.slice(0, 2).map((v) => lesbar(v.oder, null, N)) : undefined });

export function zweifel(saat, { offen = 80, gekoppelt = 40, uebertragen = 30 } = {}) {
  const O = { offen: [], gekoppelt: [], uebertragung: [] }, da = new Set(), wege = [['erste', erste, 'klug'], ['neu', ergruende, 'klug'], ['zufall', ergruende, 'zufall']];
  for (const [i, x] of gewuerfelt(saat, offen, { da }).entries()) { const o = { regel: x.name }; for (const [n, f, wahl] of wege) { const U = umwelt(x.f, [0, 1, 2]), t = performance.now(); o[n] = kurz(f(U, { wahl, r: zufall(saat + i) }), U); o[n].ms = Math.round(performance.now() - t); } O.offen.push(o); }
  for (const [i, x] of gewuerfelt(saat + 1, gekoppelt, { gekoppelt: true }).entries()) { const o = { regel: x.name }; for (const [w, f, wahl] of wege.slice(0, 2)) { const U = umwelt(x.f, [0, 1, 2], { gekoppelt: [0, 1, 2] }); o[w] = kurz(f(U, { wahl, r: zufall(saat + i) }), U, { gekoppelt: true }); } O.gekoppelt.push(o); }
  // Übertragung: dieselbe Struktur hinter anderen Zeichen, dieselben Zeichen vor einer anderen Regel
  const L = gewuerfelt(saat + 3, uebertragen * 2, { da }); for (let i = 0; i < uebertragen; i++) { const x = L[i], y = L[uebertragen + i], A = ergruende(umwelt(x.f, [0, 1, 2])); if (!A.ausdruck) continue; const G = [{ t: A.ausdruck, zeichen: [1, 2, 3] }]; for (const [n, U] of [['gleiche Struktur, andere Zeichen', umwelt(gedreht(x.f, [2, 0, 1]), [0, 1, 2], { zeichen: [7, 8, 9] })], ['vertraute Zeichen, gleiche Regel', umwelt(x.f, [0, 1, 2])], ['vertraute Zeichen, andere Regel', umwelt(y.f, [0, 1, 2])]]) O.uebertragung.push({ gelernt: x.name, lage: n, ohne: kurz(ergruende(U), U), mit: kurz(ergruende(U, { gedaechtnis: G }), U) }); }
  return O;
}
const zaehl = (L) => { const c = { richtig: 0, offen: 0, ratlos: 0, falsch: 0 }; for (const x of L) c[x.urteil]++; return { ...c, versuche: R1(m(L.map((x) => x.versuche))) }; };
export const berichte = (O) => ({ offen: Object.fromEntries(['erste', 'neu', 'zufall'].map((n) => [n, zaehl(O.offen.map((o) => o[n]))])), gekoppelt: Object.fromEntries(['erste', 'neu'].map((n) => [n, zaehl(O.gekoppelt.map((o) => o[n]))])), uebertragung: Object.fromEntries([...new Set(O.uebertragung.map((x) => x.lage))].map((l) => [l, Object.fromEntries(['ohne', 'mit'].map((n) => [n, zaehl(O.uebertragung.filter((x) => x.lage === l).map((x) => x[n]))]))])) });

// ───────────────────────────────────────────────────────────────────────── B  Anpassen ──
const S = (x) => x.reduce((a, b) => a + b, 0), max = (x) => Math.max(...x), min = (x) => Math.min(...x), mittel = (x) => S(x) / x.length, lauf = (x) => { let s = 0; return x.map((v) => (s += v)); }, abst = (x) => x.slice(1).map((v, i) => v - x[i]), lmax = (x) => { let q = -Infinity; return x.map((v) => (q = Math.max(q, v))); }, Q = (name, e, aus, f) => () => ({ name, e, aus, f });
/** [früher, ab jetzt]. Aufgeschrieben, bevor die Änderung an flicken.js zum ersten Mal lief; bis zum Abschluss nicht gelöst */
export const AENDERUNGEN_2 = [
  [Q('größter Abstand', ['zeiten'], 'z', (x) => max(abst(x))), Q('kleinster Abstand', ['zeiten'], 'z', (x) => min(abst(x)))],
  [Q('Summe der kleineren', ['mehr', [8, 24]], 'z', (x, g) => S(x.filter((v) => v < g))), Q('die Grenze wird halbiert', ['mehr', [8, 24]], 'z', (x, g) => S(x.filter((v) => v < g / 2)))],
  [Q('Summe der Endzeiten', ['dauer'], 'z', (x) => S(lauf(x))), Q('der letzte Schritt zählt nicht', ['dauer'], 'z', (x) => S(lauf(x.slice(0, -1))))],
  [Q('Abweichung vom Mittel', ['mehr'], 'l', (x) => x.map((v) => v - mittel(x))), Q('doppelt gerechnet', ['mehr'], 'l', (x) => x.map((v) => 2 * (v - mittel(x))))],
  [Q('wie viele über dem Mittel', ['mehr'], 'z', (x) => x.filter((v) => v > mittel(x) + 1e-9).length), Q('wie viele darunter', ['mehr'], 'z', (x) => x.filter((v) => v < mittel(x) - 1e-9).length)],
  [Q('Höchststand bis hier', ['mehr', [1, 9]], 'l', (x, g) => lmax(x).map((v) => v - g)), Q('Aufschlag statt Abzug', ['mehr', [1, 9]], 'l', (x, g) => lmax(x).map((v) => v + g))],
  [Q('Endzeit', ['dauer', [0, 9]], 'z', (x, t) => S(x) + t), Q('je Schritt eins mehr', ['dauer', [0, 9]], 'z', (x, t) => S(x) + t + x.length)],
  [Q('wie viele passen der Reihe nach', ['dauer', [8, 26]], 'z', (x, b) => lauf(x).filter((v) => v <= b).length), Q('randvoll gilt nicht mehr', ['dauer', [8, 26]], 'z', (x, b) => lauf(x).filter((v) => v < b).length)],
  [Q('was über der Freimenge liegt', ['mehr', [3, 12]], 'z', (x, f) => S(x.map((v) => Math.max(0, v - f)))), Q('doppelte Freimenge', ['mehr', [3, 12]], 'z', (x, f) => S(x.map((v) => Math.max(0, v - 2 * f))))],
  [Q('wie viele größer als das Erste', ['mehr'], 'z', (x) => x.filter((v) => v > x[0]).length), Q('Gleichstand zählt mit', ['mehr'], 'z', (x) => x.filter((v) => v >= x[0]).length)],
  [Q('Länge mal Größtes', ['mehr'], 'z', (x) => x.length * max(x)), Q('Länge mal Kleinstes', ['mehr'], 'z', (x) => x.length * min(x))],
  [Q('laufende Summe, umgedreht', ['mehr'], 'l', (x) => lauf(x).reverse()), Q('erst umdrehen, dann laufen', ['mehr'], 'l', (x) => lauf([...x].reverse()))],
  [Q('Unterschied der Summen', ['mehr', '=mehr'], 'z', (x, y) => S(x) - S(y)), Q('nur der Betrag', ['mehr', '=mehr'], 'z', (x, y) => Math.abs(S(x) - S(y)))],
  [Q('spätere von zwei Endzeiten', ['dauer', '=dauer'], 'z', (x, y) => Math.max(S(x), S(y))), Q('frühere von zweien', ['dauer', '=dauer'], 'z', (x, y) => Math.min(S(x), S(y)))],
  [Q('Mittel der Produkte', ['klein', '=klein'], 'z', (x, y) => mittel(x.map((v, i) => v * y[i]))), Q('die zweite Reihe um eins größer', ['klein', '=klein'], 'z', (x, y) => mittel(x.map((v, i) => v * (y[i] + 1))))],
  [Q('Spanne', ['mehr'], 'z', (x) => max(x) - min(x)), Q('Spanne ohne das Erste', ['mehr'], 'z', (x) => max(x.slice(1)) - min(x.slice(1)))],
];
export function anpassen(U, saat, L = AENDERUNGEN_2) {
  const O = []; for (const s of U.saaten) { const G = U.kern(s).G; for (const [j, [alt, neu]] of L.entries()) { const qa = wuerfle(alt, saat + s * 100 + j * 2), qb = wuerfle(neu, saat + s * 100 + j * 2 + 1); if (!qa || !qb) continue; const a = { typen: qa.typen, aus: qa.aus, beispiele: qa.sichtbar }, b = { typen: qb.typen, aus: qb.aus, beispiele: qb.sichtbar }, x = G.kopie().loese(a), o = { saat: s, alt: alt().name, neu: neu().name, altGeloest: !!x.ausdruck && besteht(x.ausdruck, qa.typen, qa.verborgen, G.W) }; O.push(o); if (!o.altGeloest) continue; const gut = (t) => !!t && besteht(t, qb.typen, qb.verborgen, G.W), nimm = (y) => { const r = gut(y.ausdruck); return { art: y.art || y.wie, richtig: r, schritte: r ? Math.min(G.budget, y.schritte) : G.budget }; };
    o.flicken = nimm(flicke(G.kopie(), x.ausdruck, b)); o.vonVorn = nimm(G.kopie().loese(b)); o.beides = nimm(passeAn(G.kopie(), x.ausdruck, b)); } } return O;
}

// ───────────────────────────────────────────────────────────────────────── C  Verbote ──
/** Alle Fassungen reihum an derselben Aufgabe, ein Prozess. voll: Gescheitertes zählt mit der Zeit des vollen Budgets */
export function verbote(U, saat, zahl) {
  const T = {}, B = U.budget; for (const s of U.saaten) { const A = abschluss(zahl, saat + s * 1000), ohne = { ...U.neu, gesetze: [] }, F = { einfach: [null, B, 'einfach'], 'leer, Urmethode': [new Genesis({ methode: URMETHODE, budget: B }), B], 'gelernt, mit Verboten': [U.kern(s).G, B], 'gelernt, ohne Verbote': [U.kern(s, ohne).G, B], 'mit Verboten, halbes Budget': [U.kern(s).G, B / 2], 'ohne Verbote, halbes Budget': [U.kern(s, ohne).G, B / 2] }, N = Object.keys(F); for (const n of N) { T[n] ||= { n: 0, richtig: 0, ms: 0, voll: 0, schritte: 0, je: [] }; for (const q of A.slice(0, 10)) einmal(F[n][0]?.kopie() || null, q, F[n][1], F[n][2]); }
    A.forEach((q, j) => { for (let k = 0; k < N.length; k++) { const n = N[(j + k) % N.length], [K, b, wie] = F[n], x = einmal(K ? K.kopie() : null, q, b, wie), t = T[n]; t.n++; t.ms += x.ms; t.voll += x.msVoll; t.schritte += x.gut ? x.s : B; if (x.gut) t.richtig++; t.je.push([s, q.art, x.gut ? 1 : 0, Math.round(x.ms * 100) / 100]); } }); } for (const t of Object.values(T)) { t.ms = Math.round(t.ms); t.voll = Math.round(t.voll); t.schritte = Math.round(t.schritte / t.n); } return T;
}
const kurzB = (O) => { const L = O.filter((o) => o.altGeloest); return { faelle: L.length, von: O.length, ...Object.fromEntries(['flicken', 'vonVorn', 'beides'].map((n) => [n, { richtig: L.filter((o) => o[n].richtig).length, mio: R1(m(L.map((o) => o[n].schritte)) / 1e6) }])) }; }, kurzC = (T) => Object.fromEntries(Object.entries(T).map(([n, t]) => [n, { n: t.n, richtig: t.richtig, sekunden: R1(t.voll / 1000), gegenLeer: R1(t.voll / T['leer, Urmethode'].voll) }]));

/** Festgelegt vor dem Abschluss dieser Reihe */
export const ANFORDERUNG_2 = {
  zweifel: { falschHoechstens: 0.05, richtigMindestens: 'so viele wie die erste Fassung', gekoppeltFalschHoechstens: 0.1, versucheHoechstens: 12 },
  anpassen: { richtigMindestens: 'so viele wie der bessere Einzelweg', schritteHoechstens: 1 },
  verbote: { richtigHoechstensWeniger: 0.01, zeitHoechstens: 0.85 },
  ziel: { richtig: 'mehr als jede Vergleichslösung', zeitGegenLeer: 0.5 },
};
/** Wendet die Anforderungen an. B: Berichte der drei Teile */
export function entscheide2(B) {
  const A = ANFORDERUNG_2, O = {}, z = (x, k = 1) => (100 * x).toFixed(k).replace('.', ',');
  if (B.zweifel) { const { offen: f, gekoppelt: u } = B.zweifel, n = (x) => x.richtig + x.offen + x.ratlos + x.falsch, a = A.zweifel; O.zweifel = { gut: f.neu.falsch / n(f.neu) <= a.falschHoechstens && f.neu.richtig >= f.erste.richtig && u.neu.falsch / n(u.neu) <= a.gekoppeltFalschHoechstens && f.neu.versuche <= a.versucheHoechstens, grund: `falsch ${f.erste.falsch} → ${f.neu.falsch} von ${n(f.neu)}, richtig ${f.erste.richtig} → ${f.neu.richtig}, bei gekoppelten Schaltern falsch ${u.erste.falsch} → ${u.neu.falsch} von ${n(u.neu)}, Versuche im Mittel ${f.erste.versuche} → ${f.neu.versuche}` }; }
  if (B.anpassen) { const b = B.anpassen; O.anpassen = { gut: b.beides.richtig >= Math.max(b.flicken.richtig, b.vonVorn.richtig) && b.beides.mio <= A.anpassen.schritteHoechstens * b.vonVorn.mio, grund: `flicken ${b.flicken.richtig}, neu suchen ${b.vonVorn.richtig}, beides ${b.beides.richtig} von ${b.faelle}; Mio. Schritte ${b.flicken.mio}, ${b.vonVorn.mio}, ${b.beides.mio}` }; }
  if (B.verbote) { const b = B.verbote, m0 = b['gelernt, mit Verboten'], o0 = b['gelernt, ohne Verbote'], h = b['ohne Verbote, halbes Budget'], L = b['leer, Urmethode'], v = Math.max(b.einfach.richtig, L.richtig); O.verbote = { gut: o0.richtig >= m0.richtig - A.verbote.richtigHoechstensWeniger * m0.n && o0.sekunden <= A.verbote.zeitHoechstens * m0.sekunden, grund: `richtig ${m0.richtig} mit, ${o0.richtig} ohne Verbote von ${m0.n}; Zeit ${z(o0.sekunden / m0.sekunden, 0)} %` }; O.ziel = { gut: h.richtig > v && h.sekunden <= A.ziel.zeitGegenLeer * L.sekunden, grund: `mit halbem Budget ${h.richtig} richtig gegen ${v} der besten Vergleichslösung, in ${z(h.sekunden / L.sekunden, 0)} % ihrer Zeit` }; }
  return O;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , art, lauf0, ziel, was = 'ABC', nur = 1] = process.argv, ernst = art === 'abschluss', saat = ernst ? 271227 : Number(nur) * 1000, wahl = JSON.parse(readFileSync(`${lauf0}/wahl.json`, 'utf8')), P = JSON.parse(readFileSync(`${lauf0}/kopf.json`, 'utf8')).plan, U = { neu: wahl.methode, budget: P.budget, saaten: P.saaten, kern: (s, M = wahl.methode) => kernAus(readFileSync(`${lauf0}/stand-${s}-neu-gelernt.txt`, 'utf8'), M, P.budget) }; mkdirSync(ziel, { recursive: true });
  const O = { art, saat, stand: stand(), am: new Date().toISOString(), node: process.version }, sag = (n, x) => { O[n] = x; writeFileSync(`${ziel}/reihe2.json`, JSON.stringify(O)); console.log(n, JSON.stringify(x.bericht, null, 1)); };
  if (was.includes('A')) { const A = zweifel(saat, ernst ? {} : { offen: 40, gekoppelt: 20, uebertragen: 10 }); sag('zweifel', { bericht: berichte(A), ...A }); }
  if (was.includes('B')) { const { AENDERUNGEN } = await import('./versuch_b.mjs'), B = anpassen(U, saat + 50000, ernst ? AENDERUNGEN_2 : AENDERUNGEN); sag('anpassen', { bericht: kurzB(B), faelle: B }); }
  if (was.includes('C')) { const T = verbote(U, saat + 90000, ernst ? 200 : 60); sag('verbote', { bericht: kurzC(T), fassungen: T }); }
  const E = entscheide2({ zweifel: O.zweifel?.bericht, anpassen: O.anpassen?.bericht, verbote: O.verbote?.bericht }); O.entscheidung = E; O.anforderung = ANFORDERUNG_2; writeFileSync(`${ziel}/reihe2.json`, JSON.stringify(O)); for (const [n, x] of Object.entries(E)) console.log(`${x.gut ? '✓' : '✗'} ${n}: ${x.grund}`);
}
