// Prüfungen für den lernenden Kern (app/src/kern): Sprache, Suche, Werkzeuge, Bibliothek, Neustart, Reparatur, Einsatzorte.
//
//   node --test tools/test/kern.test.mjs            (etwa eine halbe Minute)

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Raum, Zaehler, aufgefaltet, feld, gueltig, lesbar, rechne, werte, zufall } from '../../app/src/kern/sprache.js';
import { Genesis, URMETHODE, artDesBands, band } from '../../app/src/kern/genesis.js';
import { Kern, offeneFrage } from '../../app/src/kern/kern.js';
import { Bibliothek, verweis } from '../../app/src/kern/bibliothek.js';
import { flicke, passeAn } from '../../app/src/kern/flicken.js';
import { ohne, pruefeWerkzeug } from '../../app/src/kern/pruefung.js';
import { findeRang, findeRegel, gestalten, nachRang, uebertragen } from '../../app/src/kern/auswahl.js';
import { ORTE, alsFunktion, lage, regel, schalte } from '../../app/src/kern/einsatz.js';
import { FREIGABEN } from '../../app/src/kern/freigaben.js';
import { engpass, entscheide, freigaben, untersuche } from '../../app/src/kern/rundgang.js';
import { nurMethode, variante } from '../../app/src/kern/methode.js';
import { loeseImSchwarm } from '../../app/src/kern/schwarm.js';
import { ergruende } from '../../app/src/kern/versuche.js';
import { REGELN, umwelt, gewuerfelt } from '../kern/mechaniken.mjs';
import { LERN, folge } from '../kern/aufgaben.mjs';
import { umfang } from '../kern/abschluss.mjs';
import { besteht } from '../kern/pruefer.mjs';
import { aufzug, verbindung, wunschprobe } from '../kern/versuch_werkstatt.mjs';
import { vorfaelle } from '../kern/versuch_gedaechtnis.mjs';
import { rechne as beispiel } from '../kern/beispiel.mjs';
import { baustelle, bisher, faelle } from '../kern/bauwerke.mjs';
import { ausErfahrung, ausEvolution, wirktWie } from '../../app/src/kern/speicher.js';
import { nachgerechnet } from '../../app/src/features/genesis/lernkern.js';
import { Erfahrung } from '../../app/src/features/genesis/schoepfung/erfahrung.js';
import { START } from '../../app/src/features/genesis/schoepfung/erfahrung_start.js';

const eins = (t, typen, ein, W) => { const R = new Raum(1), v = rechne(t, typen.map((y, i) => feld(R, y, [ein[i]])), R, { W }); return v ? werte(R, v)[0] : null; };
const A = (typen, aus, B) => ({ typen, aus, beispiele: B.map(([ein, a]) => ({ ein, aus: a })) }), R = [[3, 7, 2, 9], [5, 5, 8, 1, 4], [10, 4, 6], [1, 2, 9, 3, 7], [6, 1, 1, 8], [2, 9, 4, 4, 12], [7, 3, 5, 0], [4, 11, 6, 13]], abst = (x) => x.slice(1).map((v, i) => v - x[i]);
let gelernt = null; const lerne = () => { if (gelernt) return gelernt; const K = new Kern({ budget: 2e6, saat: 5 }); for (const q of folge(LERN, 75, 4711, {})) K.lerne(q.aufgabe, q.id); K.merke(); return (gelernt = K); };

test('Sprache: rechnet wie gewöhnliches JavaScript, auch an Grenzfällen, und zählt jeden Schritt', () => {
  assert.deepEqual(eins(['minus', ['ohne_erstes', 'x0'], ['ohne_letztes', 'x0']], ['l'], [[3, 7, 2]]), [4, -5]); assert.equal(eins(['summe', ['kleiner', 'x1', 'x0']], ['l', 'z'], [[3, 7, 2], 2]), 2); assert.deepEqual(eins(['laufsumme', ['sortiere', 'x0']], ['l'], [[3, 1, 2]]), [1, 3, 6]); assert.equal(eins(['durch', ['summe', 'x0'], ['laenge', 'x0']], ['l'], [[2, 4]]), 3);
  for (const x of [[], [5], [0, 0]]) { const v = eins(['groesstes', 'x0'], ['l'], [x]); assert.ok(v === null || Number.isFinite(v)); } const r = new Raum(1), Q = new Zaehler(); rechne(['summe', 'x0'], [feld(r, 'l', [[1, 2, 3, 4]])], r, { Q }); assert.ok(Q.n >= 4); assert.equal(gueltig(['gibtsnicht', 'x0'], null, { ein: 1 }), false);
});
test('Ein Band beantwortet vier Fragen: erinnern, vorhersagen, handeln, erfinden', () => {
  const G = new Genesis({ budget: 3e6 }), weg = ['mal', 'x0', ['plus', 'x1', 1]]; assert.equal(artDesBands(band([[2, 3]], weg, null)), 'vorhersagen'); assert.equal(G.fuelle(band([[2, 3]], weg, null)).nach[0], 8); assert.equal(G.fuelle(band([[2, 3]], weg, [8])).stimmt, true); assert.deepEqual(G.fuelle(band(null, weg, [8]), { handlungen: [[1, 1], [2, 3], [5, 5]] }).von, [[2, 3]]);
  const x = G.fuelle(band([[1, 2], [2, 3], [4, 1], [3, 3], [5, 2]], null, [3, 8, 8, 12, 15], { typen: ['z', 'z'], aus: 'z' })); assert.ok(x.weg); assert.equal(G.fuelle(band([[6, 6]], x.weg, null)).nach[0], 42);
});
test('Aus Lösungen wird ein Werkzeug, und das nächste Verfahren kostet weniger', () => { const o = beispiel(() => {}); assert.deepEqual(o.geloest, [true, true]); assert.ok(o.nachher < o.vorher / 2, `${o.vorher} → ${o.nachher}`); assert.equal(o.werkzeug.quellen.length, 3); });
test('Zehn Lösungen derselben Aufgabe sind ein Beleg und ergeben kein Werkzeug', () => { const G = new Genesis({ methode: { ...URMETHODE, pflege: ['verdichten'], schlaf: { ...URMETHODE.schlaf, nach: 5 } }, budget: 5e6 }), a = A(['l'], 'z', R.map((x) => [[x], Math.max(...abst(x))])); for (let i = 0; i < 10; i++) G.lerne(a, 'immer dieselbe'); assert.equal(G.W.size, 0); assert.equal(G.L.length, 1); });
test('Neustart: Aus der Bibliothek allein entsteht derselbe Kern, mit denselben Antworten', () => { const K = lerne(), b = new Bibliothek(); b.spiele(K.bib.text()); const N = Kern.aus(b, { budget: 2e6, saat: 5 }); assert.equal(N.G.kennung(), K.G.kennung()); assert.ok(N.G.W.size > 2); for (const q of folge(LERN, 8, 815, {})) assert.deepEqual(N.G.kopie().loese(q.aufgabe).ausdruck, K.G.kopie().loese(q.aufgabe).ausdruck); });
test('Jeder Versuch hat Erwartung, Ergebnis und Beleg; jedes Werkzeug Herkunft, Geltung und Aufwand', () => { const K = lerne(); for (const e of K.bib.liste((e) => e.art === 'versuch' && e.von?.typen)) { assert.ok(e.fertig); assert.ok(e.erwartet >= 0 && e.erwartet <= 1); assert.equal(e.belege.length, 1); } for (const e of K.bib.liste((e) => e.art === 'faehigkeit')) { assert.ok(e.aus.length || e.belege.length >= 2); assert.equal(e.stand.daten, 'erprobt'); assert.ok(e.zusatz.geltung.gleich && e.zusatz.geltung.schritte > 0); } });
test('Speichern: elf Vorfälle, vom abgeschnittenen Schreiben bis zum hart beendeten Prozess', async () => { for (const v of await vorfaelle(lerne())) assert.ok(v.gut, `${v.fall}: ${v.was}`); });
test('Eine neue Fassung gilt nur, wenn sie dasselbe tut; danach werden die Nachfolger geprüft', () => {
  const b = new Bibliothek(); b.spiele(lerne().bib.text()); const K = Kern.aus(b, { budget: 2e6, saat: 5 }), w = [...K.G.W.values()].find((q) => b.nachfolger(`faehigkeit:${q.id}`).some((i) => i.startsWith('faehigkeit:'))) || [...K.G.W.values()][0], id = `faehigkeit:${w.id}`, alt = w.rumpf; w.rumpf = ['plus', alt, w.aus === 'z' ? 1 : 0]; if (w.aus === 'z') { K._fassung(w, 'Probe'); assert.deepEqual(w.rumpf, alt); assert.equal(b.hole(id).v, 1); assert.ok(b.liste((e) => /abgelehnt/.test(e.name)).length); }
  w.rumpf = w.aus === 'z' ? ['plus', alt, 0] : alt; if (w.aus === 'z') { K._fassung(w, 'umständlicher, aber gleich'); assert.equal(b.hole(id).v, 2); assert.equal(b.hole(`${id}@1`).v, 1); assert.equal(b.betroffene(id).filter((i) => i.startsWith('faehigkeit:')).length, 0); assert.ok(b.zurueck(id)); assert.deepEqual(b.hole(id).weg, alt); }
});
test('Gesperrt heißt gesperrt: ohne das Werkzeug, seine Nachfahren und die Lösungen, in denen es steckt', () => { const G = lerne().G, w = [...G.W.values()].sort((a, b) => b.quellen.length - a.quellen.length)[0], O = ohne(G, w.id); assert.ok(!O.W.has(w.id)); for (const v of O.W.values()) assert.ok(!v.braucht.includes(w.id)); assert.ok(O.entfernt.loesungen >= w.quellen.length); assert.ok(G.W.has(w.id), 'das Original bleibt, wie es war'); assert.ok(pruefeWerkzeug(w, G.W).gleich); });
test('Eine geänderte Bedingung: Nur die betroffene Stelle wird ersetzt, das Alte gilt für das Alte weiter', () => {
  const G = new Genesis({ budget: 2e7 }), r = zufall(3), B = (f) => Array.from({ length: 8 }, () => { const x = Array.from({ length: 5 }, () => 1 + Math.floor(r() * 20)), g = x[Math.floor(r() * 5)]; return [[x, g], f(x, g)]; }), alt = ['summe', ['waehle', ['kleiner', 'x1', 'x0'], 'x0']], neu = A(['l', 'z'], 'z', B((x, g) => x.filter((v) => v >= g).reduce((a, b) => a + b, 0))), x = flicke(G, alt, neu); assert.equal(x.art, 'geflickt'); assert.ok(x.behalten >= 3); assert.equal(eins(x.ausdruck, ['l', 'z'], [[1, 5, 9], 5]), 14); assert.equal(eins(alt, ['l', 'z'], [[1, 5, 9], 5]), 9);
});
test('Verborgene Regel: Mit gewählten Eingriffen gefunden; gekoppelte Schalter als unentscheidbar benannt', () => { const x = ergruende(umwelt('ungleich', [0, 1, 2])); assert.equal(x.art, 'loesung'); assert.ok(x.versuche.length <= 9); const y = ergruende(umwelt('und', [0, 1, 2], { gekoppelt: [0, 1, 2] })); assert.equal(y.art, 'unsicher'); assert.ok(y.trennt); assert.ok(Object.keys(REGELN).length >= 14); });
test('Zweifel: Was sich nur jenseits der erlaubten Griffe unterscheidet, wird nicht als Gewissheit ausgegeben', () => {
  const x = ergruende(umwelt('keiner', [0, 1, 2], { gekoppelt: [0, 1, 2] })); assert.equal(x.art, 'unsicher'); assert.ok(x.moeglich.length >= 2); assert.ok(x.trennt.stellung && x.trennt.a !== x.trennt.b, 'die Lage, die es entscheiden würde, kann kein Griff herstellen');
  const y = ergruende(umwelt('geradeschritte', [0, 1, 2])); assert.ok(y.art === 'unsicher' || y.vorbehalt?.length, 'bei längeren Folgen gibt es eine andere Möglichkeit'); const z = ergruende(umwelt('hoechstenseiner', [0, 1, 2])); assert.ok(z.versuche.some((v) => v.wozu === 'bewähren' && v.ueberrascht), 'eine übrig gebliebene Erklärung kann noch scheitern');
  const A = gewuerfelt(5, 6), B = gewuerfelt(5, 6); assert.deepEqual(A.map((m) => m.name), B.map((m) => m.name)); assert.equal(new Set(A.map((m) => m.name)).size, 6);
});
test('Anpassen: Hilft Flicken nicht, sucht sie mit dem Rest des Budgets neu', () => {
  const G = new Genesis({ budget: 4e6 }), r = zufall(4), B = (f) => Array.from({ length: 8 }, (_, i) => { const x = Array.from({ length: 3 + (i % 5) }, () => 1 + Math.floor(r() * 20)); return [[x], f(x)]; }), alt = ['minus', ['groesstes', 'x0'], ['kleinstes', 'x0']], neu = A(['l'], 'z', B((x) => x.length * 3)), x = passeAn(G, alt, neu); assert.equal(eins(x.ausdruck, ['l'], [[1, 2]]), 6); assert.ok(x.schritte <= 4e6);
});
test('Schreiben in Bündeln: Was während einer Buchung dazukommt, geht mit der nächsten zusammen, vollständig und in der Reihenfolge', async () => {
  let t = '', n = 0; const b = new Bibliothek({ ablage: { lies: async () => t, haenge: async (z) => { n++; await new Promise((r) => setTimeout(r, 2)); t += z; }, ersetze: async (x) => { t = x; } } }); for (let i = 0; i < 60; i++) b.lege({ art: 'versuch', name: `v${i}`, von: i, weg: null, nach: i, belege: [`q${i}`] }); await b.warte; assert.ok(n <= 3, `${n} Buchungen für 60 Einträge`); b.lege({ art: 'versuch', name: 'danach', von: 'x', weg: null, nach: 1, belege: ['q'] }); await b.warte;
  const c = await new Bibliothek({ ablage: { lies: async () => t, haenge: async () => {}, ersetze: async () => {} } }).oeffne(); assert.equal(c.kaputt, 0); assert.deepEqual([...c.E.keys()], [...b.E.keys()]); assert.equal(c.E.size, 61);
});
test('Eigene Fragen: Was sie nicht klären kann, bleibt als offene Frage mit Gegenbeispiel stehen, nach dem Neustart auch', () => {
  const K = new Kern({ budget: 2e6, saat: 1 }); for (const q of folge(LERN, 60, 1001, {})) K.lerne(q.aufgabe, q.id); const P = K.forsche(folge(LERN, 12, 77, {}).map((q) => q.aufgabe), { fragen: 24 }); assert.ok(P.length > 3); const offen = P.filter((o) => o.folge && !o.folge.gilt), L = K.bib.liste((e) => e.art === 'frage' && e.zusatz?.forschung); assert.equal(L.length, new Set(offen.map((o) => o.frage)).size);
  const o = { frage: 'p = q', anteil: 0.75, faelle: 200, gegen: [[18, 5]], folge: { gilt: false, runden: [] } }, v = K.bib.lege({ art: 'versuch', name: 'p = q', von: { frage: 'p = q' }, weg: null, nach: { ergebnis: 'manchmal' }, belege: ['forschung:9'] }), e = K.bib.lege(offeneFrage(o, verweis(v), 'forschung:9')); const B = new Bibliothek(); B.spiele(K.bib.text()); assert.deepEqual(B.hole(e.id).gegen, [[[18, 5]]]); assert.equal(B.hole(e.id).nach, null); assert.equal(B.hole(e.id).name, 'Wann gilt p = q?');
});
test('Wunschprobe: Der Heber bricht, seine Sperre hält, und der Aufzug findet sie ohne das Wort Wasser', () => { const K = new Kern({}), W = wunschprobe(K); assert.equal(W.unterLast.mangel, 'bruch'); assert.ok(W.unterLast.teile.some((t) => t.haeltBis > 0)); const m = aufzug(K), o = aufzug(new Kern({}), { ohne: true }); assert.ok(m.rueck <= 0.12); assert.ok(m.pruefungen < o.pruefungen / 20, `${m.pruefungen} gegen ${o.pruefungen}`); assert.ok(m.stamm.some((s) => /Wasserheber/.test(s))); });
test('Zwei Erfindungen verschiedener Herkunft kommen in einer dritten zusammen', () => { const V = verbindung(); assert.ok(V.gatter.plan && V.gatter.pruefungen < V.ohne.pruefungen); assert.ok(V.gatter.stamm.some((s) => /Kran/.test(s)) && V.gatter.stamm.some((s) => /Wasserheber/.test(s))); });
test('Auswahl und Rang: findet die Regel, bestätigt sie an anderen Fällen, überträgt ihre Gestalt', () => {
  const r = zufall(8), F = (n) => { const P = [[], []], A = [], V = []; for (let i = 0; i < n; i++) { const a = r() * 10, b = r() * 10; P[0].push(a); P[1].push(b); A.push(1); V.push(a > 2 * b ? 1 : 0); } return { posten: P, aufwand: A, verlust: V, grenze: 0 }; }, x = findeRegel(F(200), F(200), { budget: 2e7 }); assert.ok(x.regel); const f = alsFunktion(x.regel); assert.ok(f([9, 1]) > 0); assert.ok(!(f([1, 9]) > 0));
  const L = (n) => Array.from({ length: n }, () => { const w = Array.from({ length: 6 }, () => 1 + r() * 9), d = Array.from({ length: 6 }, () => 1 + r() * 9); return { posten: [w, d], w, d }; }), s = (q, W) => { let t = 0, o = 0; for (const i of nachRang(W)) { t += q.d[i]; o += q.w[i] * t; } return o; }, y = findeRang(L(12), s, { bestaetigen: L(12), budget: 6e6 }); assert.equal(lesbar(y.rang), '(a / b)'); assert.equal(gestalten(['durch', ['mal', 'x0', 'x1'], 'x2']).length, 2); assert.ok(uebertragen([{ t: y.rang, id: 'a' }], 3).length >= 6);
});
test('Rundgang: legt Fund und Fehlschlag ab; frei wird eine Regel erst nach der Messung', () => { const bib = new Bibliothek(), L = faelle(6, 1), B = faelle(6, 2), O = { ort: 'bauhuette.reihenfolge', ...ORTE['bauhuette.reihenfolge'], lernen: L, bestaetigen: B, schaden: baustelle, bisher: B.reduce((s, f) => s + baustelle(f, bisher(f)), 0) / B.length }, a = untersuche(bib, O, { budget: 2e7 }); assert.ok(a.lohnt); assert.equal(freigaben(bib)[O.ort].stand, 'experimentell'); entscheide(bib, O.ort, false, 'Probe'); assert.equal(freigaben(bib)[O.ort].stand, 'verworfen'); assert.equal(bib.hole(`regel:${O.ort}`).gegen.length, 1); assert.ok(bib.nachfolger(a.versuch.id).length === 0 && bib.hole(verweis(a.eintrag))); });
test('Engpass: der größte Posten, der sich sicher zeigt; Rauschen gilt nicht als Posten', async () => { const r = zufall(5), kosten = { a: 40, b: 5, c: 0 }, e = await engpass(['a', 'b', 'c'], async (t) => 100 + r() * 4 - (t ? kosten[t] : 0), { orte: { b: 'x' } }); assert.equal(e.groesster.teil, 'a'); assert.equal(e.machbar.teil, 'b'); assert.equal(e.liste.find((x) => x.teil === 'c').posten, false); });
test('Einsatz: Nur Erprobtes arbeitet; abgeschaltet gilt das bisherige Verfahren', () => { for (const [o, e] of Object.entries(FREIGABEN)) { assert.ok(ORTE[o], o); assert.equal(!!regel(o), e.stand === 'erprobt', `${o}: ${e.stand}`); const f = alsFunktion(e.regel); assert.ok(Number.isFinite(f(ORTE[o].merkmale.map((_, i) => i + 1)))); } schalte('alles', false); assert.ok(Object.values(lage()).every((x) => !x.an)); schalte('alles', true); });
test('Methode: Abwandlungen bleiben in den Grenzen und enthalten weder Werkzeug noch Lösung', () => { const r = zufall(2); let m = URMETHODE; for (let i = 0; i < 200; i++) { m = variante(m, null, r, { regeln: [['mal', 'x0', 'x2']], gesetze: [] }).m; assert.deepEqual(nurMethode(m), []); } assert.ok(nurMethode({ ...URMETHODE, ordnung: ['t:abc', 'x0'] }).length); });
test('Schwarm: verbraucht zusammen nie mehr als eine einzelne Suche', () => { const G = new Genesis({}); for (const q of folge(LERN, 6, 99, {})) for (const art of ['einzeln', 'getrennt', 'zusammen']) assert.ok(loeseImSchwarm(G, q.aufgabe, { budget: 1e6, art }).schritte <= 1e6); });
test('Abschlussfälle: keine Aufgabe tut dasselbe wie eine Lernaufgabe', () => { const u = umfang(); assert.ok(u.ketten[1] >= 90 && u.fremd[1] >= 50 && u.ketten[0] + u.fremd[0] + u.geuebt[0] >= 24); });
test('Der Kern braucht nichts von außen: kein Netz, kein eval, keine fremden Module', () => { const d = new URL('../../app/src/kern/', import.meta.url); for (const f of fs.readdirSync(d)) { const t = fs.readFileSync(new URL(f, d), 'utf8'); assert.doesNotMatch(t, /\bfetch\(|XMLHttpRequest|WebSocket|\beval\(|new Function|https?:\/\//, f); for (const [, q] of t.matchAll(/from '([^']+)'/g)) assert.match(q, /^\.\/[a-z]+\.js$/, `${f}: ${q}`); } });
test('Eine Suche über getrennte Speicher: Erfinder, Evolution und Kern antworten auf dieselbe Frage nach der Wirkung', () => {
  const K = new Kern({}); wunschprobe(K); const E = Erfahrung.aus(START), L = K.bib.suche({ wozu: 'Licht', wirkung: wirktWie(['leuchten', 'licht']), quellen: [ausErfahrung(E)], hoechst: 4 }); assert.ok(ausErfahrung(E)().length > 10); assert.ok(L.length && L.every((e) => e.speicher === 'genesis.spiel')); const H = K.bib.suche({ wozu: 'Halt', wirkung: wirktWie(['haelt']), quellen: [ausErfahrung(E)] }); assert.ok(H.length && H.every((e) => e.art === 'gruppe')); assert.equal(ausEvolution(new Map([[64, { id: 64, name: 'Bala', nodes: [[1, 0], [65, 0]], t: [0], rt: 0, uses: 3 }]]))()[0].braucht[0], 'evolution:65@1');
});
test('Einfuhr aus fremder Hand gilt als experimentell, die mitgelieferte behält ihren Stand', () => { const K = lerne(), x = K.bib.exportiere(), a = new Bibliothek(), b = new Bibliothek(); assert.ok(a.importiere(x, nachgerechnet).ok); assert.ok(b.importiere(x, nachgerechnet, { vertraut: true }).ok); const w = (B) => B.liste((e) => e.art === 'faehigkeit'); assert.ok(w(a).length > 2 && w(a).every((e) => e.stand.daten === 'experimentell')); assert.ok(w(b).every((e) => e.stand.daten === 'erprobt')); assert.equal(Kern.aus(b, { budget: 2e6, saat: 5 }).G.kennung(), K.G.kennung()); });
test('Prüfer: Gescheitertes und Falsches zählt nie als gelöst', () => { assert.equal(besteht(['summe', 'x0'], ['l'], [{ ein: [[1, 2]], aus: 4 }], null), false); assert.equal(besteht(['summe', 'x0'], ['l'], [{ ein: [[1, 2]], aus: 3 }], null), true); assert.equal(aufgefaltet(['summe', 'x0'], new Map())[0], 'summe'); });
