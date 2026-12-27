// Eine Nachfrage an das eigene Ergebnis. Im entscheidenden Lauf kam der ganze Vorsprung der neuen Lernmethode aus einer Rangfolge, die GENESIS erfunden hat:
// (laufsumme(laufmax(Erfolg)) mod 1). Hat sie damit etwas Bestimmtes gefunden, oder täte es jedes Durchmischen auch?
//
// Kein Teil des entscheidenden Laufs: am Kern ändert sich nichts, die Startwerte sind neu. Derselbe Ablauf wie „transfer“, nur die Rangfolge wechselt.
//   node tools/kern/rangkontrolle.mjs <lauf-ordner> <ziel.json> [von] [bis]
import { readFileSync, writeFileSync } from 'node:fs';
import { Genesis, URMETHODE } from '../../app/src/kern/genesis.js';
import { zufall } from '../../app/src/kern/sprache.js';
import { FREMD, doppelt } from './abschluss.mjs';
import { folge } from './aufgaben.mjs';
import { pruefe } from './pruefer.mjs';

const [, , lauf, ziel, von = 6, bis = 10] = process.argv, neu = JSON.parse(readFileSync(`${lauf}/wahl.json`, 'utf8')).methode, ohne = { ...neu, ordnung: null }, B = 4e6, F = Object.fromEntries(Object.entries(FREMD).map(([k, V]) => [k, V.filter((v) => !doppelt(v))]));
/** Ein Kern, bei dem die Reihenfolge der Schritte von außen kommt */
class Kontrolle extends Genesis { _suche(a, b, m) { const S = super._suche(a, b, m); this.ordne?.(S.ops, this); return S; } }
const misch = (L, r) => { for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } };
const ARTEN = {
  'alte Methode': [URMETHODE], 'neu, ohne Rangfolge': [ohne], 'neu, Rangfolge von GENESIS': [neu],
  'neu, je Aufgabe gemischt': [ohne, (s) => { const r = zufall(s * 17 + 5); return (L) => misch(L, r); }],
  'neu, einmal gemischt': [ohne, (s) => { const r = zufall(s * 31 + 7), W = new Map(); return (L) => { const w = (o) => { if (!W.has(o.name)) W.set(o.name, r()); return W.get(o.name); }; L.sort((a, b) => w(a) - w(b)); }; }],
  'neu, Werkzeuge gleichmäßig eingestreut': [ohne, () => (L) => { const w = L.filter((o) => o.werkzeug), g = L.filter((o) => !o.werkzeug), O = new Map(); w.forEach((o, i) => O.set(o, (i + 0.5) / w.length)); g.forEach((o, i) => O.set(o, (i + 0.5) / g.length)); L.sort((a, b) => O.get(a) - O.get(b)); }],
  'neu, Erfolgreiches zuerst': [ohne, () => (L, G) => L.sort((a, b) => (G.erfolg[b.name] || 0) - (G.erfolg[a.name] || 0))],
};
const O = []; for (let s = Number(von); s <= Number(bis); s++) {
  const basis = 2712270 + s * 10000, L = folge(F, 160, basis + 1, {}), T = folge(F, 80, basis + 2, { reihum: true }), fremde = folge(F, 40, basis + 3, {}).map((q) => ({ a: q.aufgabe, pruef: q.verborgen })), o = { saat: s, kurven: {}, ordnung: {} };
  for (const [n, [M, ordne]] of Object.entries(ARTEN)) { const G = new Kontrolle({ methode: M, budget: B, saat: s }), V = []; G.ordne = ordne?.(s) || null; G.fremde = fremde; const miss = (k) => { const x = pruefe(G, T, { budget: B / 2 }); V.push({ nach: k, richtig: x.richtig, gelernt: G.zaehler.lernen + G.zaehler.pflege }); }; miss(0); L.forEach((q, k) => { G.lerne(q.aufgabe, q.id); if ((k + 1) % 20 === 0) miss(k + 1); }); o.kurven[n] = V; o.ordnung[n] = G._suche(T[0].aufgabe, 1).ops.map((x) => (x.werkzeug ? 'W' : x.name)); console.log(s, n, V.map((v) => v.richtig).join(' '), '|', Math.round(V.at(-1).gelernt / 1e6), 'Mio.'); }
  O.push(o); writeFileSync(ziel, JSON.stringify(O));
}
