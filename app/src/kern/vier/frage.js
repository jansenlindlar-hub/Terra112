// Eine offene Frage: Was eine Welt erlebt hat, ohne es kurz erklären zu können. Sie nennt keinen Namen und keine Lösung, nur Verläufe, die gleich aussahen und verschieden ausgingen.
//
//   frei    so lang ist das Erlebte mit den angeborenen Unterscheidungen · tafel: so lang mit einer rohen Zustandstafel · beide in Bit. Ein neues Stück ist so viel wert, wie es davon einspart
//   blatt   das Wenige, das ein anderer Zweig zu sehen bekommt: die Läufe mit den Widersprüchen und einige, die schon aufgehen

import { Lerner } from '../drei/lerner.js';
import { L4, Lerner4 } from './lerner.js';
import { baueTafeln } from './zustandstafel.js';
import { sucheStuecke } from './bauen.js';
import { lueckeVon, widersprueche } from './wirkung.js';
import { baupreis } from './preis.js';
import { groesse, rollen } from './strom.js';

export { baupreis };

const STILL = Object.freeze({ ...L4, name: 'still', tafel: 0, bau: 0, zellen: 0, strafe: 0 });
/** Macht aus dem Verlauf einer Lernerin eine Frage. meta: { nr, zweig, wurzel, runde } */
export function neueFrage(l, meta, uhr) {
  const v = { k: l.k, q: l.q, A: Array.from(l.A.subarray(0, l.T)), O: Array.from(l.O.subarray(0, l.T)), F: Array.from(l.F.subarray(0, l.T)) }, m = alsLernerin(v, uhr), e = m.E[0], T = baueTafeln(m, { paesse: 10, genau: 1200, umbau: 60, viele: 1 })[0], tafel = T ? T.alles : Infinity;
  const P = widersprueche(m, kurz(m)); const wirkt = T ? T.D.reduce((x, z, i) => x | z.reduce((y, t, a) => y | (t >= 0 && t !== i ? 1 << a : 0), 0), 0) : -1; return { ...meta, v, wirkt, frei: e.rang, tafel, stand: 'offen', best: null, g: Array.from(lueckeVon(m, kurz(m), P, T?.n || 16)), versucht: {}, bitten: [], kosten: 0, echt: 0 };
}
/** Die beste Erklärung mit höchstens zwei angeborenen Unterscheidungen: An ihr zeigt sich die Lücke */
const kurz = (m) => m.E.find((e) => e.m.length <= 2) || m.E[0];
/** Eine Lernerin mit genau diesem Verlauf und ihren angeborenen Mitteln. Sie sucht einmal und wird nicht weiter verändert */
export function alsLernerin(v, uhr = { n: 0 }) { const w = { k: v.k, q: v.q, saat: 5, wuerfel: 5, A: v.A, O: v.O, F: v.F, neu: 1, ev: [], nf: [], ord: null, zp: [], E: [[]], z: [-1, 0, 0, 0, 0, -99, 0, 1, 0], formen: null }, leer = new Lerner(v.k, v.q, { saat: 5 }); w.ord = Array.from(leer.ord); const l = Lerner4.aus(w, { L: STILL, arbeit: uhr }); l.suche({ grenze: 2e6 }); return l; }
const OFFEN = new Map(); export const AUFSCHLAGEN = { n: 0 };
/** Schlägt eine Frage auf. Die letzten bleiben aufgeschlagen liegen */
export function oeffne(Q, uhr) { let l = OFFEN.get(Q.v); if (!l) { l = alsLernerin(Q.v, AUFSCHLAGEN); if (OFFEN.size >= 60) OFFEN.delete(OFFEN.keys().next().value); OFFEN.set(Q.v, l); } else { OFFEN.delete(Q.v); OFFEN.set(Q.v, l); } l.uhr = uhr; return l; }
/** Legt ein Stück an. @returns {{ rang, spart, x, bei, genau }} spart: Bit gegenüber den angeborenen Unterscheidungen. null: passt nicht (zu viele Rollen, sagt hier nichts) */
export function legeAn(Q, x, uhr, { menge = 4e6, preis = null, nur = -1 } = {}) { const r = rollen(x); if (r.l || r.t > Q.v.k || r.z > Q.v.q) return null; const l = oeffne(Q, uhr), F = sucheStuecke(l, [{ nr: 0, x, preis: preis ?? baupreis(x) }], { menge, viele: 1, jeStueck: 1, spiel: 3, basis: grundlage(l), nur })[0]; if (!F) return null; return { rang: F.rang, spart: Q.frei - F.rang, x: F.x, bei: F.bei, preis: F.preis, T: F.T, Z: F.Z }; }
/** Neben dem Neuen darf stehen, was schon hilft: nichts, eine der benutzten Unterscheidungen oder die besten zwei. Je Frage einmal bestimmt */
function grundlage(l) { if (l.basis_) return l.basis_; const L = [[]], da = new Set(); for (const e of l.E.slice(0, 8)) for (const i of e.m) if (i < l.D0 && !da.has(i) && da.size < 5) { da.add(i); L.push([i]); } const m = l.E.find((e) => e.m.length === 2 && [...e.m].every((i) => i < l.D0)); if (m) L.push([...m.m]); return (l.basis_ = L); }
/** Geht das Stück ohne jede Ausnahme auf? */
export function genau(Q, f, uhr) { const l = oeffne(Q, uhr), D = l.D, W = l.werke.slice(); const l2 = Lerner4.aus(l.wissen(), { L: STILL, arbeit: uhr }), i = l2.nimmWerk({ x: f.x, preis: f.preis }); if (i < 0 || D < 0 || !W) return false; l2._nachrechnen(); return !l2._tafel(Int16Array.from([...f.bei, i])).fehler; }
/** Das Blatt, das verschickt wird: höchstens so viele Läufe, zuerst die mit Widersprüchen, dann einige, die aufgehen */
export function blatt(Q, uhr, hoechst = 12, lang = 14) { const l = oeffne(Q, uhr), P = widersprueche(l, kurz(l), 60), { A, O, F } = Q.v, lauf = (t) => { let s = t; while (!F[s]) s--; return s; }, S = []; for (const [s, t] of P) if (s - lauf(s) < lang && t - lauf(t) < lang) for (const x of [lauf(s), lauf(t)]) if (!S.includes(x) && S.length < hoechst - 3) S.push(x); for (let t = 0; t < A.length && S.length < hoechst; t += 7) { const x = lauf(t); if (!S.includes(x)) S.push(x); } S.sort((a, b) => a - b); const B = { k: Q.v.k, q: Q.v.q, A: [], O: [], F: [] }; for (const s of S) for (let t = s; t < A.length && t < s + lang && (t === s || !F[t]); t++) { B.A.push(A[t]); B.O.push(O[t]); B.F.push(t === s ? 1 : 0); } return B; }
export const istKlein = (x) => groesse(x) <= 6;
