// Dritte Reihe: GENESIS sucht noch einmal nach einer besseren Art zu lernen, und diesmal liegt auch das Einfachste zur Wahl (docs/kern/versuchsdatei.md).
//   node tools/kern/reihe3.mjs <lauf-ordner> <ziel>
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Genesis, URMETHODE } from '../../app/src/kern/genesis.js';
import { nurMethode } from '../../app/src/kern/methode.js';
import { lesbar, zufall } from '../../app/src/kern/sprache.js';
import { FREMD, abschluss, doppelt } from './abschluss.mjs';
import { folge } from './aufgaben.mjs';
import { einmal, kernAus, stand } from './lauf.mjs';
import { lerneMethode } from './methode_lauf.mjs';
import { ertrag, welt } from './welten.mjs';
import { pruefe } from './pruefer.mjs';

export const PLAN_3 = { saat: 271228, laeufe: [3, 4], minuten: 14, wahlAb: 1100, wahlwelten: 8, kurven: [11, 12, 13, 14, 15], pruefung: 400, saaten: [1, 2, 3, 4, 5] };
/** Festgelegt vor dem Lauf dieser Reihe */
export const ANFORDERUNG_3 = { mehrRichtig: 0.01, untereGrenzeUeberNull: true, schritteHoechstens: 1, kurveNichtSchlechterIn: 4 };
const [, , a, b, c, d] = process.argv, HIER = fileURLToPath(import.meta.url), m = (L) => L.reduce((x, y) => x + y, 0) / (L.length || 1), S = (L) => L.reduce((x, y) => x + y, 0);
const ort = (lauf, ziel) => { const lies = (o, n) => JSON.parse(readFileSync(path.join(o, `${n}.json`), 'utf8')); return { lauf, ziel, alt: (n) => lies(lauf, n), neu: (n) => lies(ziel, n), da: (n) => existsSync(path.join(ziel, `${n}.json`)), text: (n) => readFileSync(path.join(lauf, n), 'utf8'), B: lies(lauf, 'kopf').plan.budget, P: lies(lauf, 'kopf').plan }; };
/** Ein Kern, bei dem die Reihenfolge der Schritte je Aufgabe neu gemischt wird: die Kontrolle ohne jede Einsicht */
class Gemischt extends Genesis { _suche(x, y, z) { const T = super._suche(x, y, z), L = T.ops; this.wuerfel ||= zufall(99); for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(this.wuerfel() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return T; } }

export const TEIL = {
  /** Weiter umbauen, wo die erste Reihe aufhörte */
  methode(U, i) { const p = U.P.methode; return lerneMethode({ von: U.alt('wahl').methode, saat: Number(i), minuten: PLAN_3.minuten, weltenAb: p.weltenAb + i * 50, zahl: p.welten, melde: (s) => console.log(`  Methode ${i}: ${s}`) }); },
  /** Entschieden wird auf acht Übungswelten, die beim Umbauen nicht vorkamen */
  wahl(U) { const K = [['erste Reihe', U.alt('wahl').methode], ...PLAN_3.laeufe.map((i) => [`Lauf ${i}`, U.neu(`methode-${i}`).methode])], W = Array.from({ length: PLAN_3.wahlwelten }, (_, i) => welt(PLAN_3.wahlAb + i)), T = K.map(([name, x]) => { const je = W.map((w) => Number(ertrag(x, w).toFixed(4))); return { name, je, mittel: m(je) }; }), j = T.map((t, i) => [t.mittel, i]).sort((x, y) => y[0] - x[0])[0][1]; return { gewaehlt: K[j][0], methode: K[j][1], vergleich: T, sauber: nurMethode(K[j][1]) }; },
  /** Nur die Methode in einer frischen Kopie, fremde Familien, neue Startwerte */
  kurve(U, s) {
    const F = Object.fromEntries(Object.entries(FREMD).map(([k, V]) => [k, V.filter((v) => !doppelt(v))])), z = PLAN_3.saat + s * 10000, L = folge(F, 160, z + 1, {}), T = folge(F, 80, z + 2, { reihum: true }), fremde = folge(F, 40, z + 3, {}).map((q) => ({ a: q.aufgabe, pruef: q.verborgen })), erste = U.alt('wahl').methode, O = {};
    for (const [n, M, K] of [['alte Methode', URMETHODE, Genesis], ['erste Reihe', erste, Genesis], ['dritte Reihe', U.neu('wahl').methode, Genesis], ['erste Reihe, Reihenfolge gemischt', { ...erste, ordnung: null }, Gemischt]]) { const G = new K({ methode: M, budget: U.B, saat: Number(s) }), V = []; G.fremde = fremde; const miss = (k) => { const x = pruefe(G, T, { budget: U.B / 2 }); V.push({ nach: k, richtig: x.richtig, n: x.n, gelernt: G.zaehler.lernen + G.zaehler.pflege }); }; miss(0); L.forEach((q, k) => { G.lerne(q.aufgabe, q.id); if ((k + 1) % 20 === 0) miss(k + 1); }); O[n] = V; console.log(`  Kurve ${s}, ${n}: ${V.map((v) => v.richtig).join(' ')}`); } return O;
  },
  /** Dieselben Bibliotheken, einmal mit der bisherigen, einmal mit der neuen Methode benutzt; frische Abschlussaufgaben */
  pruefung(U, s) { const A = abschluss(PLAN_3.pruefung, PLAN_3.saat + 500000 + s * 1000), T = U.text(`stand-${s}-neu-gelernt.txt`), F = { 'leer, Urmethode': new Genesis({ methode: URMETHODE, budget: U.B }), 'gelernt, erste Reihe': kernAus(T, U.alt('wahl').methode, U.B).G, 'gelernt, dritte Reihe': kernAus(T, U.neu('wahl').methode, U.B).G }; return A.map((q) => ({ id: q.id, art: q.art, familie: q.familie, e: Object.fromEntries(Object.entries(F).map(([n, K]) => { const x = einmal(K.kopie(), q, U.B); return [n, [x.gut ? 1 : x.falsch ? -1 : 0, x.s]]; })) })); },
};
/** Schwankung eines Unterschieds an denselben Aufgaben: 95 % der Nachziehungen liegen in dieser Spanne */
function spanne(D, n = 2000) { const r = zufall(12345), L = []; for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < D.length; k++) s += D[Math.floor(r() * D.length)]; L.push(s / D.length); } L.sort((x, y) => x - y); return [L[Math.floor(n * 0.025)], L[Math.floor(n * 0.975)]]; }
export function werte3(U) {
  const Z = PLAN_3.saaten.flatMap((s) => U.neu(`pruefung-${s}`)), N = Object.keys(Z[0].e), K = PLAN_3.kurven.map((s) => U.neu(`kurve-${s}`)), fl = (n) => K.map((k) => m(k[n].map((v) => v.richtig))), w = U.neu('wahl'), A = ANFORDERUNG_3, D = Z.map((z) => (z.e[N[2]][0] === 1 ? 1 : 0) - (z.e[N[1]][0] === 1 ? 1 : 0)), O = { gewaehlt: w.gewaehlt, vergleich: w.vergleich, sauber: w.sauber, methode: { ...w.methode, gesetze: w.methode.gesetze.length }, rangfolge: w.methode.ordnung ? lesbar(w.methode.ordnung, null, ['Erfolg', 'Werkzeug', 'Zielart', 'Breite']) : null, preis: w.methode.gewicht ? lesbar(w.methode.gewicht, null, ['Erfolg', 'Werkzeug', 'Zielart', 'Breite']) : null };
  O.laeufe = PLAN_3.laeufe.map((i) => { const x = U.neu(`methode-${i}`); return { start: x.start, ende: x.ende, versuche: x.versuche, angenommen: x.protokoll.filter((q) => q.gewinnt).map((q) => q.was) }; });
  O.pruefung = Object.fromEntries(N.map((n) => [n, { richtig: Z.filter((z) => z.e[n][0] === 1).length, falsch: Z.filter((z) => z.e[n][0] === -1).length, n: Z.length, mio: Number((m(Z.map((z) => z.e[n][1])) / 1e6).toFixed(3)), jeArt: Object.fromEntries([...new Set(Z.map((z) => z.art))].map((q) => { const L = Z.filter((z) => z.art === q); return [q, Number((L.filter((z) => z.e[n][0] === 1).length / L.length).toFixed(3))]; })) }])); O.unterschied = { d: m(D), spanne: spanne(D) };
  O.kurven = Object.fromEntries(Object.keys(K[0]).map((n) => [n, { flaeche: fl(n).map((x) => Number(x.toFixed(1))), mittel: Number(m(fl(n)).toFixed(2)), ende: K.map((k) => k[n].at(-1).richtig), mio: K.map((k) => Math.round(k[n].at(-1).gelernt / 1e6)) }]));
  const e = O.kurven['erste Reihe'].flaeche, d3 = O.kurven['dritte Reihe'].flaeche, nicht = d3.filter((x, i) => x >= e[i]).length; O.entscheidung = { gut: w.gewaehlt !== 'erste Reihe' && O.unterschied.d >= A.mehrRichtig && O.unterschied.spanne[0] > 0 && O.pruefung[N[2]].mio <= A.schritteHoechstens * O.pruefung[N[1]].mio && nicht >= A.kurveNichtSchlechterIn, grund: `${O.pruefung[N[1]].richtig} → ${O.pruefung[N[2]].richtig} von ${Z.length} richtig (Unterschied ${(100 * O.unterschied.d).toFixed(1)} Punkte, Spanne ${O.unterschied.spanne.map((x) => (100 * x).toFixed(1)).join(' bis ')}), Mio. Schritte ${O.pruefung[N[1]].mio} → ${O.pruefung[N[2]].mio}; Lernkurve in ${nicht} von ${K.length} Läufen nicht schlechter` }; return O;
}
if (process.argv[1] === HIER) {
  if (a === 'teil') { const U = ort(c, d), [n, s] = b.split('-'), x = await TEIL[n](U, s ? Number(s) : undefined); writeFileSync(path.join(d, `${b}.json`), JSON.stringify(x)); } else {
    const U = ort(a, b); mkdirSync(b, { recursive: true }); const t0 = performance.now(); if (!U.da('kopf')) writeFileSync(path.join(b, 'kopf.json'), JSON.stringify({ stand: stand(), am: new Date().toISOString(), plan: PLAN_3, anforderung: ANFORDERUNG_3 }));
    const start = (n) => new Promise((gut, schlecht) => { if (U.da(n)) return gut(); spawn(process.execPath, ['--max-old-space-size=3000', HIER, 'teil', n, a, b], { stdio: 'inherit' }).on('exit', (k) => (k === 0 ? gut() : schlecht(new Error(`${n} brach ab`)))); }), zug = async (L) => { while (L.length) await start(L.shift()); };
    for (const L of [PLAN_3.laeufe.map((i) => `methode-${i}`), ['wahl'], [...PLAN_3.kurven.map((s) => `kurve-${s}`), ...PLAN_3.saaten.map((s) => `pruefung-${s}`)]]) await Promise.all([zug(L), zug(L)]);
    const O = werte3(U); writeFileSync(path.join(b, 'ergebnis.json'), JSON.stringify(O, null, 1)); console.log(JSON.stringify({ ...O, methode: undefined }, null, 1)); console.log(`${O.entscheidung.gut ? '✓' : '✗'} ${O.entscheidung.grund}`); console.log(`Dritte Reihe: ${((performance.now() - t0) / 6e4).toFixed(1)} Minuten`); void S;
  }
}
