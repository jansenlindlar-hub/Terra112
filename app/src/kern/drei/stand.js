// Der ganze Verbund als Text: jede Welt mit Uhr, Zustand, Wissen, Verfahren, Postfach und der Stelle, an der sie gerade steht, dazu Topf, Reihe und Post unterwegs.
//
// Wer den Text in einem neuen Prozess lädt, bekommt dieselben nächsten Entscheidungen, dieselben Ausgaben und denselben Topf. Verfahren und Umgebungen, die mehrere Welten teilen, stehen
// nur einmal darin. Eine wirkliche Welt gehört nicht dem Kern: Er merkt sich nur ihre Beschreibung, und wer lädt, öffnet sie wieder (oeffne).

import { abgleich } from './lage.js';
import { L0, Lerner } from './lerner.js';
import { ausText } from './modell.js';
import { Netz } from './netz.js';
import { Welt } from './welt.js';

const L = (x) => (x === null || x === undefined ? null : Array.from(x)), FELDER = ['id', 'mutter', 'tiefe', 'kinder', 'art', 'saat', 'topf', 'zeit', 'echt', 'arbeit', 'unten', 'zustand', 'post', 'kindkosten', 'kindzahl', 'uebkosten', 'uebzahl', 'gruendungen', 'entscheidungen', 'punkte', 'punkt', 'grund', 'ergebnis', 'ueberraschungen', 'halb', 'haltung', 'haltungsbis', 'name', 'hinweise', 'notizen', 'gelesen', 'schulden', 'pruefen', 'antworten', 'gemeldet', 'gefragt', 'hinweisT', 'fragT'];
const plan = (x) => ({ ...x, p: L(x.p), f: L(x.f) }), planAus = (x) => ({ ...x, p: Uint8Array.from(x.p), f: x.f ? Float64Array.from(x.f) : null });

/** Eine einzelne Welt als Daten. T: gemeinsame Tabellen { P, U } */
export function weltDaten(w, T) {
  if (w.fremd) return { id: w.id, fremd: w.fremd, d: w.daten() };
  const nr = (L, x, um) => { let i = L.findIndex((y) => y.x === x); if (i < 0) i = L.push({ x, d: um(x) }) - 1; return i; }, d = {}; for (const f of FELDER) if (w[f] !== undefined) d[f] = w[f]; d.w = w.w.stand(); d.P = nr(T.P, w.P, (p) => p); d.U = nr(T.U, w.umg, (u) => (u.text ? u.text() : { art: 'draussen', ...u.beschreibung })); d.L = w.L.name; d.z = L(w.z); d.lerner = w.lerner ? w.lerner.wissen() : null;
  d.lauf = w.lauf ? { ...w.lauf, p: L(w.lauf.p) } : null; d.zw = w.zw ? { name: w.zw.name, seit: w.zw.seit, J: L(w.zw.J), g: L(w.zw.g), T: w.zw.f ? w.zw.T : 0 } : null; d.auftrag = w.auftrag ? { ...w.auftrag, plan: L(w.auftrag.plan) } : null; d.gleich = !!(w.lauf && w.auftrag?.plan && w.lauf.p === w.auftrag.plan); d.rueck = w.rueck ? w.rueck.map((c) => ({ ...c, A: c.A.map(plan) })) : null;
  if (w.denk) d.denk = { ...w.denk, L: w.denk.L.map(plan), da: [...w.denk.da], g: w.denk.g ? { ...w.denk.g, grund: { ...w.denk.g.grund, entscheidet: w.denk.g.grund.entscheidet.map(L) } } : null }; else d.denk = null; return d;
}
export function weltAus(netz, d, T) {
  if (d.fremd) return netz.arten[d.fremd].aus(netz, d.d);
  const w = new Welt(netz, { ...d, P: T.P[d.P], umg: T.U[d.U], L: T.L[d.L] || L0 }); for (const f of FELDER) if (d[f] !== undefined) w[f] = d[f]; w.w.setze(d.w); w.z = d.z ? Int32Array.from(d.z) : null; w.lerner = d.lerner ? Lerner.aus(d.lerner, { L: w.L, arbeit: netz.uhr }) : null; w.auftrag = d.auftrag; w.lauf = d.lauf ? { ...d.lauf, p: d.gleich ? d.auftrag.plan : Uint8Array.from(d.lauf.p) } : null;
  w.zw = d.zw ? { ...d.zw, J: Int16Array.from(d.zw.J), g: Float32Array.from(d.zw.g), T: 0, f: null } : null; if (w.zw && d.zw.T && w.lerner && w.zw.name === w.lerner._name(w.lerner.E[0].m) + w.lerner.erweitert * 1e10 + (w.lerner.eng ? 1e14 : 0)) { w.zw.fest = true; abgleich(w, d.zw.T); delete w.zw.fest; } w.denk = d.denk ? { ...d.denk, L: d.denk.L.map(planAus), da: new Set(d.denk.da) } : null; w.rueck = d.rueck ? d.rueck.map((c) => ({ ...c, A: c.A.map(planAus) })) : undefined; w.fragenAlt = -1; return w;
}
/** Alles in einem Text */
export function sichere(netz) { const T = { P: [], U: [] }, W = [...netz.W.values()].map((w) => weltDaten(w, T)); return JSON.stringify({ art: 'GENESIS III+ Verbund', fassung: 1, uhr: netz.uhr.n, nr: netz.nr, reihe: netz.reihe, nachrichten: netz.nachrichten, bytes: netz.bytes, gegruendet: netz.gegruendet, tiefste: netz.tiefste, grenzen: netz.grenzen, pause: netz.pause, unterwegs: netz.unterwegs, brett: netz.brett, schlaf: netz.schlaf, P: T.P.map((x) => x.d), U: T.U.map((x) => x.d), W }); }
/** Und zurück. oeffne: macht aus der Beschreibung einer wirklichen Welt wieder diese Welt · L: bekannte Lernarten nach Namen */
export function lade(text, { oeffne, haken = {}, L: LA = {}, speicher = null, arten = {} } = {}) {
  const d = JSON.parse(text); if (d.art !== 'GENESIS III+ Verbund' || d.fassung !== 1) throw new Error('kein Stand dieses Kerns'); const N = new Netz({ grenzen: d.grenzen, haken, speicher, arten }), T = { P: d.P, U: d.U.map((u) => (u.art === 'draussen' ? oeffne(u) : ausText(u))), L: { L0, ...LA } }; N.uhr.n = 0; for (const x of d.W) N.W.set(x.id, weltAus(N, x, T)); Object.assign(N, { nr: d.nr, reihe: d.reihe, nachrichten: d.nachrichten, bytes: d.bytes, gegruendet: d.gegruendet, tiefste: d.tiefste, pause: d.pause, unterwegs: d.unterwegs, brett: d.brett, schlaf: d.schlaf }); N.uhr.n = d.uhr; return N;
}
