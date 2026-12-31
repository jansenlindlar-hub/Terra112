// Die getrennte Prüfung. Sie steht außerhalb dessen, was GENESIS an sich ändern darf, und kennt die Aufgaben nicht, an denen gelernt wurde.
//
//   gleich       ein Werkzeug tut dasselbe wie das, woraus es gefaltet wurde
//   geltung      ab welcher Länge es rechnet und bei welchen Grenzfällen es keine Antwort gibt
//   nutzen       dieselben fremden Aufgaben mit und ohne dieses eine Werkzeug: Was spart es, was kostet das zusätzliche Wort?
//   ohne         ein Lernstand, dem ein Werkzeug samt Kopien, Nachfahren und den daraus entstandenen Lösungen fehlt

import { Genesis } from './genesis.js';
import { OPS, Raum, Zaehler, aufgefaltet, benutzt, feld, rechne, schluessel, teile, werte, zufall } from './sprache.js';
import { gleichWert } from './gesetze.js';
import { passt } from './werkzeuge.js';

const GRENZFAELLE = { l: [['leer', []], ['ein Glied', [5]], ['lauter gleiche', [3, 3, 3, 3]], ['lauter Nullen', [0, 0, 0]], ['nur Negatives', [-4, -2, -9]], ['Summe null', [3, -1, -2]], ['Brüche', [0.5, 0.25, 0.125]], ['sehr groß', [1e6, 2e6, 5]]], z: [['null', 0], ['negativ', -3], ['Bruch', 0.5], ['sehr groß', 1e6]], m: [['nichts trifft zu', [0, 0, 0, 0]], ['alles trifft zu', [1, 1, 1, 1]]], b: [['nein', 0], ['ja', 1]] };
const wuerfel = (r, typ, n) => (typ === 'z' ? 1 + Math.floor(r() * 12) : typ === 'b' ? Math.floor(r() * 2) : Array.from({ length: n }, () => (typ === 'm' ? Math.floor(r() * 2) : Math.floor(r() * 30) - 4)));
/** Ein Aufruf mit einem einzelnen Fall. @returns {{ wert, schritte }}, wert null: keine Antwort */
export function rufe(t, typen, ein, W) { const R = new Raum(1), Q = new Zaehler(), v = rechne(t, null, R, { W, Q, par: typen.map((y, i) => feld(R, y === 'm' ? 'm' : y, [ein[i]])) }); return { wert: v ? werte(R, v)[0] : null, schritte: Q.n }; }
const wertvoll = (w) => w !== null && w !== undefined && (Array.isArray(w) ? w.every(Number.isFinite) : Number.isFinite(w));

/** Tun zwei Fassungen dasselbe? Auf gewürfelten Fällen und auf allen Grenzfällen, auch dort, wo keine von beiden eine Antwort hat */
export function gleichwertig(a, b, ein, W, { saat = 1, proben = 60 } = {}) { const r = zufall(saat * 57 + 11), F = Array.from({ length: proben }, (_, i) => ein.map((y) => wuerfel(r, y, 1 + (i % 8)))); ein.forEach((y, i) => { for (const [, x] of GRENZFAELLE[y] || []) F.push(ein.map((q, j) => (j === i ? x : wuerfel(r, q, Array.isArray(x) ? Math.max(1, x.length) : 5)))); }); for (const f of F) { const p = rufe(a, ein, f, W).wert, q = rufe(b, ein, f, W).wert; if (wertvoll(p) !== wertvoll(q) || (wertvoll(p) && !gleichWert(p, q))) return { gleich: false, gegen: f }; } return { gleich: true, gegen: null }; }
/** Rechnet ein Werkzeug auf gewöhnlichen und auf Grenzfällen durch */
export function pruefeWerkzeug(w, W, { saat = 1, proben = 60 } = {}) {
  const r = zufall(saat * 101 + 7), offen = aufgefaltet(w.rumpf, W); let gleich = 0, ohne = 0, schritte = 0; const abLaenge = {}; for (let i = 0; i < proben; i++) { const n = 1 + (i % 8), ein = w.ein.map((y) => wuerfel(r, y, n)), a = rufe(w.rumpf, w.ein, ein, W), b = rufe(offen, w.ein, ein, W); schritte += a.schritte; if (gleichWert(a.wert, b.wert)) gleich++; const ok = wertvoll(a.wert); if (!ok) ohne++; (abLaenge[n] ||= []).push(ok); }
  let ab = 1; for (let n = 1; n <= 8; n++) if (abLaenge[n].some((x) => !x)) ab = n + 1; const grenzen = []; w.ein.forEach((y, i) => { for (const [name, x] of GRENZFAELLE[y] || []) { const n = Array.isArray(x) ? x.length : 5, ein = w.ein.map((q, j) => (j === i ? x : wuerfel(r, q, Math.max(1, n)))), a = rufe(w.rumpf, w.ein, ein, W); if (!wertvoll(a.wert)) grenzen.push(`${w.ein.length > 1 ? `Eingang ${i + 1}: ` : ''}${name}`); } });
  return { gleich: gleich === proben, ab: ab > 8 ? null : ab, grenzen, schritte: Math.round(schritte / proben), antwort: Number((1 - ohne / proben).toFixed(3)) };
}
/** Fremde Aufgaben mit und ohne ein Werkzeug. pruefe: (ausdruck, aufgabe, W) → bestanden? Gescheitert zählt mit vollem Budget */
export function nutzen(G, id, aufgaben, bestanden, { budget = 2e6, mit = null } = {}) { const lauf = (nur) => { const K = G.kopie(); K.nur = nur; let n = 0, s = 0, falsch = 0; for (const q of aufgaben) { const x = K.loese(q.aufgabe, { budget }), gut = !!x.ausdruck && bestanden(x.ausdruck, q, K.W); if (gut) n++; else if (x.ausdruck) falsch++; s += gut ? x.schritte : budget; } return { geloest: n, falsch, schritte: s }; }, A = mit || lauf(null), B = lauf((w) => w.id !== id && !ahnen(w.id, G.W).has(id)); return { mit: A, ohne: B, mehr: A.geloest - B.geloest, spart: Number(((B.schritte - A.schritte) / B.schritte).toFixed(4)) }; }
/** Alles, was in einem Werkzeug steckt */
export function ahnen(id, W, S = new Set()) { for (const i of benutzt(W.get(id)?.rumpf || 0)) if (!S.has(i)) { S.add(i); ahnen(i, W, S); } return S; }
export const nachkommen = (id, W) => [...W.keys()].filter((i) => i !== id && ahnen(i, W).has(id));
/** Kommt dieser Gedanke in einem Ausdruck vor, gleich in welcher Schreibweise? */
const steckt = (t, muster, W) => teile(aufgefaltet(t, W)).some((q) => passt(muster, q));
/**
 * Derselbe Lernstand, als hätte es dieses Werkzeug nie gegeben: ohne das Werkzeug, ohne gleichlautende Kopien, ohne alles, was darauf aufbaut, und ohne
 * die Lösungen, in denen es steckt. Neu erfinden bleibt erlaubt und kostet, was es kostet
 */
export function ohne(G, id) { const z = G.zustand(), w = G.W.get(id); if (!w) return Genesis.aus(z, { methode: G.methode, budget: G.budget }); const m = aufgefaltet(w.rumpf, G.W), weg = new Set([id, ...nachkommen(id, G.W), ...[...G.W.values()].filter((v) => steckt(v.rumpf, m, G.W)).map((v) => v.id)]); z.W = z.W.filter((v) => !weg.has(v.id)); const L = z.L.length; z.L = z.L.filter((l) => !steckt(l.t, m, G.W)).map((l) => ({ ...l, t: ersetze(l.t, weg, G.W), andere: [] })); for (const i of weg) delete z.erfolg[`t:${i}`]; const K = Genesis.aus(z, { methode: G.methode, budget: G.budget }); K.entfernt = { werkzeuge: [...weg], loesungen: L - z.L.length }; return K; }
/** Aufrufe entfernter Werkzeuge ausschreiben */
const ersetze = (t, weg, W) => (!Array.isArray(t) ? t : [...benutzt(t)].some((i) => weg.has(i)) ? aufgefaltet(t, W) : t);
export { OPS, schluessel };
