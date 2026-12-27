// Der Prüfer steht außerhalb: Er kennt die verborgenen Eingaben und die richtigen Antworten, GENESIS nicht. Er ändert nichts und verrät nichts;
// zurück kommt nur „bestanden“ oder „nicht bestanden“, und auch das nur ins Protokoll.
import { Raum, Zaehler, feld, rechne, werte } from '../../app/src/kern/sprache.js';

export const nah = (a, b) => (Array.isArray(a) ? Array.isArray(b) && a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-4 * Math.max(1, Math.abs(v))) : !Array.isArray(b) && b !== null && Math.abs(a - b) < 1e-4 * Math.max(1, Math.abs(a)));
/** Besteht ein Ausdruck alle verborgenen Fälle? */
export function besteht(t, typen, faelle, W) { const R = new Raum(1), Q = new Zaehler(); for (const b of faelle) { const v = rechne(t, typen.map((y, i) => feld(R, y, [b.ein[i]])), R, { W, Q }); if (!v || !nah(b.aus, werte(R, v)[0])) return false; } return true; }
/** Prüft einen Lernstand an Aufgaben. Jede bekommt eine frische Kopie; gescheitert zählt mit vollem Budget */
export function pruefe(G, L, { budget = G.budget, frisch = false, je = null } = {}) {
  const o = { n: 0, richtig: 0, falsch: 0, offen: 0, schritte: 0, ms: 0, familien: {} }; for (const q of L) { const K = frisch ? G.kopie() : G, t = performance.now(), x = K.loese(q.aufgabe, { budget }), ms = performance.now() - t, gut = !!x.ausdruck && besteht(x.ausdruck, q.aufgabe.typen, q.verborgen, K.W), f = (o.familien[q.familie] ||= { n: 0, richtig: 0, falsch: 0, schritte: 0, ms: 0 }), s = gut ? x.schritte : budget; o.n++; f.n++; if (gut) { o.richtig++; f.richtig++; } else if (x.ausdruck) { o.falsch++; f.falsch++; } else o.offen++; o.schritte += s; f.schritte += s; o.ms += ms; f.ms += ms; je?.(q, x, gut, ms); } return o;
}
export const kurz = (o) => `${o.richtig}/${o.n} richtig, ${o.falsch} falsch, ${(o.schritte / o.n / 1e6).toFixed(2)} M Schritte, ${(o.ms / o.n).toFixed(0)} ms`;
