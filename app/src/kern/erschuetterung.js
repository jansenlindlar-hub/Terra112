// Ein Gegenbeispiel trifft ein Werkzeug. Was folgt daraus für alles, was darauf gebaut wurde?
//
//   1  NACHSTELLEN   Jeder gemeldete Fall wird selbst nachgerechnet. Was sich nicht bestätigt, zählt nicht
//   2  URSACHEN      Welche kleinste Änderung am Werkzeug erklärt die Fälle? Fälle, die derselbe Flicken erklärt, haben dieselbe Ursache und sind zusammen ein Beleg, nicht viele
//   3  FASSUNG       Das alte Werkzeug bleibt gültig, wo es sich bewährt hat. Die geflickte Fassung ist ein eigener Eintrag für die neue Bedingung
//   4  FOLGEN        Was das Werkzeug benutzt, wird mit alter und neuer Fassung gerechnet. Unterscheidet sich nichts, behält es seine Freigabe auch unter der neuen Bedingung. Sonst wird
//                    es dort zurückgestellt, mit dem Fall, an dem man es sieht. Dasselbe gilt für frühere Lösungen: Sie sind Entscheidungen, die sich auf das Werkzeug stützten
//
// Aus null Unterschieden in n Proben folgt nur: höchstens etwa 3/n. Diese Zahl steht dabei.

import { flicke } from './flicken.js';
import { gleichWert, proben } from './gesetze.js';
import { rufe } from './pruefung.js';
import { Raum, benutzt, feld, lesbar, rechne, schluessel, summe53, werte, zufall } from './sprache.js';

const R1 = new Raum(1), um = (t, a, b) => (Array.isArray(t) ? [t[0], ...t.slice(1).map((q) => um(q, a, b))] : typeof t === 'string' && t[0] === a ? b + t.slice(1) : t), wert = (t, typ, x, W) => { const v = rechne(t, typ.map((y, i) => feld(R1, y, [x[i]])), R1, { W }); return v ? werte(R1, v)[0] : null; };
/**
 * @param {Kern} K @param {string} id Kennung des Werkzeugs ohne „faehigkeit:“ @param {Array} faelle [{ ein, soll, quelle }] gemeldete Gegenbeispiele und Fälle, in denen es weiter stimmt
 * @param {string} gebiet Name der neuen Bedingung
 */
export function erschuettere(K, id, faelle, { gebiet = 'neu', saat = 1, zahl = 200, budget = 4e6 } = {}) {
  const { bib, G } = K, W = G.W, w = W.get(id), ref = `faehigkeit:${id}`, e = bib.hole(ref); if (!w || !e) return null; const O = { werkzeug: w.name, id, bestaetigt: [], unbestaetigt: 0, stimmtWeiter: 0, ursachen: [], fassung: null, unberuehrt: [], betroffen: [], loesungen: { unberuehrt: 0, betroffen: [] }, schritte: 0 };
  // 1
  const gut = []; for (const f of faelle) { const da = rufe(w.rumpf, w.ein, f.ein, W).wert; if (gleichWert(da, f.soll)) { gut.push(f); O.stimmtWeiter++; } else O.bestaetigt.push({ ...f, da }); } if (!O.bestaetigt.length) return O; for (const f of O.bestaetigt.slice(0, 6)) bib.widerspricht(ref, { ein: f.ein, soll: f.soll, da: f.da, quelle: f.quelle, bedingung: gebiet });
  // 2 Erst alle zusammen; gelingt das nicht, Quelle für Quelle
  const alt = um(w.rumpf, 'p', 'x'), suche = (L) => { const B = [...L, ...gut].map((f) => ({ ein: f.ein, aus: f.soll })), x = flicke(G, alt, { typen: w.ein, aus: w.aus, beispiele: B }, { budget }); O.schritte += x.schritte; return x.art === 'geflickt' || x.art === 'neu' || x.art === 'wiedergefunden' ? x : null; }, erklaert = (t, f) => gleichWert(wert(t, w.ein, f.ein, W), f.soll); let rest = O.bestaetigt.slice(); while (rest.length && O.ursachen.length < 4) { let x = suche(rest), L = rest; if (!x) { const q = rest[0].quelle; L = rest.filter((f) => f.quelle === q); x = L.length < rest.length ? suche(L) : null; } if (!x) { O.ursachen.push({ flicken: null, faelle: rest.length, quellen: new Set(rest.map((f) => f.quelle)).size }); break; } const erkl = rest.filter((f) => erklaert(x.ausdruck, f)); O.ursachen.push({ flicken: x.nachher !== undefined ? [lesbar(x.vorher, W), lesbar(x.nachher, W)] : ['alles', lesbar(x.ausdruck, W)], t: x.ausdruck, behalten: x.behalten ?? 0, faelle: erkl.length, quellen: new Set(erkl.map((f) => f.quelle)).size }); rest = rest.filter((f) => !erkl.includes(f)); }
  const u = O.ursachen.find((q) => q.t); if (!u) return O; const rumpf = um(u.t, 'x', 'p');
  // 3
  const nid = summe53(`${id}|${gebiet}|${schluessel(rumpf)}`).slice(0, 8), n = bib.lege({ id: `faehigkeit:${nid}`, art: 'faehigkeit', name: `${w.name} (${gebiet})`, von: w.ein, weg: rumpf, nach: w.aus, wann: { bedingung: gebiet }, belege: [...new Set(O.bestaetigt.map((f) => f.quelle))], aus: [`${ref}@${e.v}`], braucht: [...benutzt(rumpf)].map((i) => `faehigkeit:${i}@${bib.hole(`faehigkeit:${i}`)?.v || 1}`), stand: { [gebiet]: 'experimentell' }, zusatz: { lesbar: lesbar(rumpf, W), behalten: u.behalten, ursache: u.flicken } }); O.fassung = { id: n.id, lesbar: lesbar(rumpf, W), rumpf };
  // 4 Dieselben Eingaben, einmal mit der alten und einmal mit der neuen Fassung
  const Wn = new Map(W); Wn.set(id, { ...w, rumpf }); const r = zufall(saat * 71 + 9), verschieden = (rechneMit, typ) => { let m = 0; for (const x of proben(typ.map((y) => (y === 'm' ? 'l' : y)), zahl, r)) { const a = rechneMit(x, W), b = rechneMit(x, Wn); if (a === null && b === null) continue; m++; if (!gleichWert(a, b)) return { x, vorher: a, nachher: b }; } return { n: m }; };
  for (const i of bib.nachfolger(ref)) { const f = bib.hole(i); if (f.id === n.id) continue; if (f.art === 'faehigkeit' && W.has(i.split(':')[1])) { const v = W.get(i.split(':')[1]), d = verschieden((x, M) => rufe(v.rumpf, v.ein, x, M).wert, v.ein); if (d.x) { O.betroffen.push({ id: i, name: f.name, ...d }); bib.setzeStand(i, gebiet, 'experimentell', `stützt sich auf ${w.name}; unter „${gebiet}“ anders, zum Beispiel bei ${JSON.stringify(d.x)}`); } else { O.unberuehrt.push({ id: i, name: f.name, proben: d.n, hoechstens: Number((3 / Math.max(1, d.n)).toFixed(3)) }); bib.setzeStand(i, gebiet, 'erprobt', `unabhängig von der Änderung an ${w.name} (${d.n} Proben ohne Unterschied)`); } } else if (f.art === 'versuch' && f.weg && f.von?.typen) { const d = verschieden((x, M) => wert(f.weg, f.von.typen, x, M), f.von.typen); if (d.x) O.loesungen.betroffen.push({ id: i, belege: f.belege, x: d.x }); else O.loesungen.unberuehrt++; } }
  return O;
}
