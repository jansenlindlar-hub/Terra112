// Versuch B: Kann GENESIS die eigene Entwicklungsarbeit beschleunigen?
//
//   kette        Aus Erfahrung A wurde Werkzeug B, aus B wurde Werkzeug C, C löst Neues. Zwei Kopien starten unmittelbar vor C; einer fehlt B samt
//                Kopien, Nachfahren und den Lösungen, in denen es steckt. Beide lernen an denselben Aufgaben mit demselben Budget weiter
//   anpassung    Eine Bedingung ändert sich, das alte Verfahren schadet. Flicken gegen Neu suchen gegen stur weitermachen
//   abfolge      Arbeitsschritte mit Vorgängern: GENESIS sucht die Regel, nach der eine Werkstatt den nächsten Schritt wählt
import { Genesis } from '../../app/src/kern/genesis.js';
import { ahnen, ohne, rufe } from '../../app/src/kern/pruefung.js';
import { flicke } from '../../app/src/kern/flicken.js';
import { findeRang } from '../../app/src/kern/auswahl.js';
import { gleichWert } from '../../app/src/kern/gesetze.js';
import { aufgefaltet, benutzt, lesbar, zufall } from '../../app/src/kern/sprache.js';
import { wuerfle } from './aufgaben.mjs';
import { besteht } from './pruefer.mjs';

// ───────────────────────────────────────────────────────────────────────────── Kette ──
/** Tut ein Werkzeug dasselbe wie dieser ausgeschriebene Ausdruck? Verglichen wird auf gewürfelten Eingaben */
export function dasselbe(t, ein, w, W) { if (w.ein.join() !== ein.join()) return false; const r = zufall(99); for (let i = 0; i < 14; i++) { const n = 3 + (i % 5), x = ein.map((y) => (y === 'z' ? 1 + Math.floor(r() * 12) : y === 'b' ? i % 2 : Array.from({ length: n }, () => (y === 'm' ? Math.floor(r() * 2) : Math.floor(r() * 30))))); if (!gleichWert(rufe(t, ein, x, null).wert, rufe(w.rumpf, ein, x, W).wert)) return false; } return true; }
/** Paare aus einem Lernlauf: C baut auf B auf, B ist mindestens einen Schlaf älter, und C wurde danach gebraucht. Vom Kern gebildet, hier nur abgelesen */
export function paare(G, { hoechst = 8 } = {}) { const O = []; for (const c of G.W.values()) for (const b of ahnen(c.id, G.W)) { const B = G.W.get(b); if (B && B.seit < c.seit && (c.gebraucht || 0) >= 1) O.push({ b, c: c.id, vor: c.seit, n: c.gebraucht || 0 }); } O.sort((x, y) => y.n - x.n || x.vor - y.vor); const da = new Set(); return O.filter((p) => !da.has(p.c) && da.add(p.c)).slice(0, hoechst); }
/**
 * @param {object} p Paar, Z: Lernstände (Uhr → Zustand), strom: die Lernaufgaben in ihrer Reihenfolge, ziel: fremde Aufgaben zum Messen
 */
export function sperrversuch(p, G, Z, strom, ziel, { methode, budget, weiter = 100, fremde = null } = {}) {
  const vorher = [...Z.keys()].filter((u) => u < p.vor).at(-1) ?? 0, frei0 = Genesis.aus(Z.get(vorher), { methode, budget }), B = G.W.get(p.b), C = G.W.get(p.c), bt = aufgefaltet(B.rumpf, G.W), ct = aufgefaltet(C.rumpf, G.W); if (!frei0.W.has(p.b)) return null; const zu0 = ohne(frei0, p.b), A = strom.slice(vorher, vorher + weiter), o = { b: B.name, c: C.name, bLesbar: lesbar(B.rumpf, G.W), cLesbar: lesbar(C.rumpf, G.W), cOffen: lesbar(ct), ab: vorher, entfernt: zu0.entfernt, quellenB: B.quellen.slice(0, 6), quellenC: C.quellen.slice(0, 6) };
  // Sofort, bevor eine der beiden weiterlernt: neue Aufgaben, bei denen die freie Kopie B benutzt. Was kosten sie die andere?
  { const m = (K, q) => { const y = K.loese(q.aufgabe, { budget }), gut = !!y.ausdruck && besteht(y.ausdruck, q.aufgabe.typen, q.verborgen, K.W); return { gut, c: gut ? y.schritte : budget, t: gut ? y.ausdruck : null }; }, M = []; for (const q of ziel) { const a = m(frei0, q); if (a.gut && [...benutzt(a.t)].some((i) => i === p.b || ahnen(i, frei0.W).has(p.b))) { const b = m(zu0, q); M.push({ name: q.name, frei: a.c, gesperrt: b.c, gut: b.gut, t: lesbar(a.t, frei0.W), u: b.t && lesbar(b.t, zu0.W) }); } } o.sofort = { n: M.length, frei: [M.length, S(M.map((x) => x.frei))], gesperrt: [M.filter((x) => x.gut).length, S(M.map((x) => x.gesperrt))], beispiel: M.sort((x, y) => y.gesperrt / y.frei - x.gesperrt / x.frei).slice(0, 3) }; }
  for (const [n, K] of [['frei', frei0], ['gesperrt', zu0]]) { K.fremde = fremde; const s0 = K.zaehler.lernen + K.zaehler.pflege, g0 = K.zaehler.geloest; let cBei = null, bBei = n === 'frei' ? 0 : null, cSchritte = null; A.forEach((q, i) => { K.lerne(q.aufgabe, q.id); if (cBei === null && [...K.W.values()].some((w) => dasselbe(ct, C.ein, w, K.W))) { cBei = i + 1; cSchritte = K.zaehler.lernen + K.zaehler.pflege - s0; } if (bBei === null && [...K.W.values()].some((w) => dasselbe(bt, B.ein, w, K.W))) bBei = i + 1; }); const x = { cBei, cSchritte, bWiederBei: bBei, geloest: K.zaehler.geloest - g0, schritte: K.zaehler.lernen + K.zaehler.pflege - s0, werkzeuge: K.W.size }; let r = 0, s = 0; const je = ziel.map((q) => { const y = K.loese(q.aufgabe, { budget }), gut = !!y.ausdruck && besteht(y.ausdruck, q.aufgabe.typen, q.verborgen, K.W), c = gut ? y.schritte : budget; if (gut) r++; s += c; return { gut, c, mitC: gut && [...K.W.values()].some((w) => dasselbe(ct, C.ein, w, K.W) && (benutzt(y.ausdruck).has(w.id) || [...benutzt(y.ausdruck)].some((i) => ahnen(i, K.W).has(w.id)))), t: gut ? lesbar(y.ausdruck, K.W) : null }; }); o[n] = { ...x, ziel: [r, ziel.length], zielSchritte: s, je }; }
  // Die Aufgaben, bei denen C in der freien Kopie wirklich gebraucht wurde: Was kosten genau diese ohne B?
  const I = o.frei.je.map((x, i) => i).filter((i) => o.frei.je[i].mitC); o.mitC = { n: I.length, frei: [I.filter((i) => o.frei.je[i].gut).length, S(I.map((i) => o.frei.je[i].c))], gesperrt: [I.filter((i) => o.gesperrt.je[i].gut).length, S(I.map((i) => o.gesperrt.je[i].c))], beispiel: I.slice(0, 3).map((i) => ({ aufgabe: ziel[i].name, frei: [o.frei.je[i].c, o.frei.je[i].t], gesperrt: [o.gesperrt.je[i].gut, o.gesperrt.je[i].c, o.gesperrt.je[i].t] })) }; delete o.frei.je; delete o.gesperrt.je; return o;
}

// ───────────────────────────────────────────────────────────────────────── Anpassung ──
const S = (x) => x.reduce((a, b) => a + b, 0), max = (x) => Math.max(...x), min = (x) => Math.min(...x), mittel = (x) => S(x) / x.length, lauf = (x) => { let s = 0; return x.map((v) => (s += v)); }, auf = (x) => [...x].sort((a, b) => a - b), abst = (x) => x.slice(1).map((v, i) => v - x[i]), A = (name, e, aus, f) => () => ({ name, e, aus, f });
/** [früher, ab jetzt, was von der früheren Bedingung noch gelten muss]. Die ersten acht wurden beim Entwickeln benutzt, die übrigen erst im Abschluss */
export const AENDERUNGEN = [
  [A('Summe der größeren', ['mehr', [6, 20]], 'z', (x, g) => S(x.filter((v) => v > g))), A('die Grenze zählt jetzt mit', ['mehr', [6, 20]], 'z', (x, g) => S(x.filter((v) => v >= g)))],
  [A('Kontostand mit Anfang', ['auchminus', [1, 20]], 'l', (x, a) => lauf(x).map((v) => v + a)), A('je Buchung eins Gebühr', ['auchminus', [1, 20]], 'l', (x, a) => lauf(x.map((v) => v - 1)).map((v) => v + a))],
  [A('Verspätung', ['dauer', '=mehr'], 'l', (x, f) => lauf(x).map((v, i) => Math.max(0, v - f[i]))), A('zwei Tage Nachsicht', ['dauer', '=mehr'], 'l', (x, f) => lauf(x).map((v, i) => Math.max(0, v - f[i] - 2)))],
  [A('gewichtetes Mittel', ['mehr', '=dauer'], 'z', (x, y) => S(x.map((v, i) => v * y[i])) / S(y)), A('jedes Gewicht eins mehr', ['mehr', '=dauer'], 'z', (x, y) => S(x.map((v, i) => v * (y[i] + 1))) / S(y))],
  [A('Summe der Endzeiten, Kurzes zuerst', ['dauer'], 'z', (x) => S(lauf(auf(x)))), A('jetzt Langes zuerst', ['dauer'], 'z', (x) => S(lauf(auf(x).reverse())))],
  [A('Abstand zum Kleinsten', ['mehr'], 'l', (x) => x.map((v) => v - min(x))), A('jetzt zum Größten, umgekehrt', ['mehr'], 'l', (x) => x.map((v) => max(x) - v))],
  [A('wie viele kleinste passen', ['dauer', [8, 26]], 'z', (x, b) => lauf(auf(x)).filter((v) => v <= b).length), A('je Stück eins Pause', ['dauer', [8, 26]], 'z', (x, b) => lauf(auf(x).map((v) => v + 1)).filter((v) => v <= b).length)],
  [A('Größtes über Mittel', ['mehr'], 'z', (x) => max(x) - mittel(x)), A('jetzt über der Mitte der Enden', ['mehr'], 'z', (x) => max(x) - (max(x) + min(x)) / 2)],
  // Abschluss
  [A('wie viele größer', ['mehr', [6, 20]], 'z', (x, g) => x.filter((v) => v > g).length), A('nur gerade zählen', ['mehr', [6, 20]], 'z', (x, g) => x.filter((v) => v > g && v % 2 === 0).length)],
  [A('Summe der Produkte', ['klein', '=klein'], 'z', (x, y) => S(x.map((v, i) => v * y[i]))), A('ein Stück jeder Sorte ist frei', ['klein', '=klein'], 'z', (x, y) => S(x.map((v, i) => Math.max(0, v - 1) * y[i])))],
  [A('mittlerer Abstand', ['zeiten'], 'z', (x) => mittel(abst(x))), A('ohne den ersten Abstand', ['zeiten'], 'z', (x) => mittel(abst(x.slice(1))))],
  [A('Endzeiten', ['dauer', [0, 9]], 'l', (x, t) => lauf(x).map((v) => v + t)), A('eine Pause zwischen den Schritten', ['dauer', [0, 9]], 'l', (x, t) => lauf(x).map((v, i) => v + t + i))],
  [A('größter Rückfall', ['mehr'], 'z', (x) => { let m = -Infinity; return max(x.map((v) => (m = Math.max(m, v)) - v)); }), A('kleine Rückfälle bis zwei zählen nicht', ['mehr'], 'z', (x) => { let m = -Infinity; return Math.max(0, max(x.map((v) => (m = Math.max(m, v)) - v)) - 2); })],
  [A('Anteil der größeren', ['mehr', [6, 20]], 'z', (x, g) => x.filter((v) => v > g).length / x.length), A('das Erste zählt nicht', ['mehr', [6, 20]], 'z', (x, g) => x.slice(1).filter((v) => v > g).length / (x.length - 1))],
  [A('Rest nach jedem Schritt', ['dauer', [20, 50]], 'l', (x, b) => lauf(x).map((v) => b - v)), A('nie unter null', ['dauer', [20, 50]], 'l', (x, b) => lauf(x).map((v) => Math.max(0, b - v)))],
  [A('alles außer dem Größten', ['mehr'], 'l', (x) => x.filter((v) => v !== max(x))), A('alles außer dem Kleinsten', ['mehr'], 'l', (x) => x.filter((v) => v !== min(x)))],
  [A('Stelle mal Wert', ['klein'], 'l', (x) => x.map((v, i) => v * (i + 1))), A('von hinten gezählt', ['klein'], 'l', (x) => x.map((v, i) => v * (x.length - i)))],
  [A('Mittel zweier Reihen', ['mehr', '=mehr'], 'z', (x, y) => mittel(x) + mittel(y)), A('die zweite zählt halb', ['mehr', '=mehr'], 'z', (x, y) => mittel(x) + mittel(y) / 2)],
  [A('Sprünge über Grenze', ['zeiten', [2, 6]], 'z', (x, g) => abst(x).filter((v) => v > g).length), A('die Grenze gilt doppelt', ['zeiten', [2, 6]], 'z', (x, g) => abst(x).filter((v) => v > 2 * g).length)],
  [A('Verhältnis zum Mittel', ['mehr'], 'l', (x) => x.map((v) => v / mittel(x))), A('in Hundertsteln', ['mehr'], 'l', (x) => x.map((v) => (100 * v) / mittel(x)))],
  [A('gewichtete Endzeiten', ['dauer', '=dauer'], 'z', (x, g) => S(lauf(x).map((v, i) => v * g[i]))), A('nur die Wartezeit davor zählt', ['dauer', '=dauer'], 'z', (x, g) => S(lauf(x).map((v, i) => (v - x[i]) * g[i])))],
  [A('zweitgrößtes', ['mehr'], 'z', (x) => auf(x).at(-2)), A('drittgrößtes', ['mehr'], 'z', (x) => auf(x).at(-3))],
  [A('Größtes über Mittel', ['mehr'], 'z', (x) => max(x) - mittel(x)), A('Kleinstes unter Mittel', ['mehr'], 'z', (x) => mittel(x) - min(x))],
  [A('gerundete Hälfte', ['mehr'], 'l', (x) => x.map((v) => Math.floor(v / 2))), A('aufgerundete Hälfte', ['mehr'], 'l', (x) => x.map((v) => Math.floor((v + 1) / 2)))],
];
/** Eine Änderung: altes Verfahren vom gelernten Kern, dann drei Wege. Das Alte muss auf den alten Fällen danach immer noch gelten */
export function anpassung(G, [alt, neu], saat, { budget = G.budget } = {}) {
  const qa = wuerfle(alt, saat), qb = wuerfle(neu, saat + 1); if (!qa || !qb) return null; const a = { typen: qa.typen, aus: qa.aus, beispiele: qa.sichtbar }, b = { typen: qb.typen, aus: qb.aus, beispiele: qb.sichtbar }, K = G.kopie(), x = K.loese(a, { budget }), o = { alt: alt().name, neu: neu().name }; if (!x.ausdruck || !besteht(x.ausdruck, qa.typen, qa.verborgen, K.W)) return { ...o, altGeloest: false };
  const f = flicke(K, x.ausdruck, b, { budget }), n = G.kopie().loese(b, { budget }), gut = (t) => !!t && besteht(t, qb.typen, qb.verborgen, K.W); return { ...o, altGeloest: true, verfahren: lesbar(x.ausdruck, K.W), stur: gut(x.ausdruck), flicken: { art: f.art, richtig: gut(f.ausdruck), schritte: gut(f.ausdruck) ? f.schritte : budget, ersetzt: f.vorher !== undefined ? [lesbar(f.vorher, K.W), lesbar(f.nachher, K.W)] : null, behalten: f.behalten ?? null }, vonVorn: { richtig: gut(n.ausdruck), schritte: gut(n.ausdruck) ? n.schritte : budget, wie: n.wie }, altGiltNoch: besteht(x.ausdruck, qa.typen, qa.verborgen, K.W) };
}

// ────────────────────────────────────────────────────────────────────────── Abfolge ──
export const ABLAUF = ['Dauer', 'Gewicht', 'Gewicht der Nachfolger', 'Dauer der Nachfolger'];
/** Eine Werkstatt: fünf bis acht Schritte, manche brauchen andere vorher. Gesucht: wenig gewichtete Wartezeit */
export function werkstatt(r) { const n = 5 + Math.floor(r() * 4), d = Array.from({ length: n }, () => 1 + Math.floor(r() * 9)), g = Array.from({ length: n }, () => Math.floor(r() * 9)), vor = Array.from({ length: n }, (_, i) => Array.from({ length: i }, (_, j) => j).filter(() => r() < 0.28)), nach = d.map((_, i) => { const N = new Set(), geh = (k) => vor.forEach((V, q) => { if (V.includes(k) && !N.has(q)) { N.add(q); geh(q); } }); geh(i); return [...N]; }); return { posten: [d, g, nach.map((N) => S(N.map((i) => g[i])) || 0), nach.map((N) => S(N.map((i) => d[i])) || 0)], d, g, vor, n }; }
export function reihenfolge(f, w) { const da = new Set(), F = []; while (F.length < f.n) { let b = -1; for (let i = 0; i < f.n; i++) if (!da.has(i) && f.vor[i].every((v) => da.has(v)) && (b < 0 || w[i] > w[b])) b = i; da.add(b); F.push(b); } return F; }
export const wartezeit = (f, w) => { let t = 0, s = 0; for (const i of reihenfolge(f, w)) { t += f.d[i]; s += t * f.g[i]; } return s / (S(f.g) || 1); };
export function bestmoeglich(f) { let best = Infinity; const da = new Array(f.n).fill(false), geh = (k, t, s) => { if (s >= best) return; if (k === f.n) { best = s; return; } for (let i = 0; i < f.n; i++) if (!da[i] && f.vor[i].every((v) => da[v])) { da[i] = true; geh(k + 1, t + f.d[i], s + (t + f.d[i]) * f.g[i]); da[i] = false; } }; geh(0, 0, 0); return best / (S(f.g) || 1); }
export function abfolge(saat, { budget = 3e7 } = {}) {
  const r = zufall(saat * 71 + 9), F = (n) => Array.from({ length: n }, () => werkstatt(r)), L = F(24), B = F(24), T = F(200), x = findeRang(L, wartezeit, { bestaetigen: B, budget }), m = (g) => S(T.map((f) => wartezeit(f, f.d.map((_, i) => g(f.posten.map((p) => p[i])))))) / T.length, h = new Function('x', `return ${js(x.rang)}`); return { regel: lesbar(x.rang, null, ABLAUF), geprueft: x.geprueft, schritte: x.schritte, wartezeit: { 'wie sie kommen': m(() => 0), 'Kurzes zuerst': m((q) => -q[0]), 'Gewicht durch Dauer (bekannte Regel ohne Vorgänger)': m((q) => q[1] / q[0]), 'Regel von GENESIS': m(h), bestmöglich: S(T.map(bestmoeglich)) / T.length }, gueltig: T.every((f) => { const R = reihenfolge(f, f.d.map((_, i) => h(f.posten.map((p) => p[i])))); return R.every((i, k) => f.vor[i].every((v) => R.indexOf(v) < k)); }) };
}
const js = (t) => (typeof t === 'number' ? String(t) : typeof t === 'string' ? `x[${t.slice(1)}]` : { plus: `(${js(t[1])}+${js(t[2])})`, minus: `(${js(t[1])}-${js(t[2])})`, mal: `(${js(t[1])}*${js(t[2])})`, durch: `(${js(t[1])}/(${js(t[2])}||1e18))`, klein2: `Math.min(${js(t[1])},${js(t[2])})`, gross2: `Math.max(${js(t[1])},${js(t[2])})` }[t[0]]);
export { benutzt };
