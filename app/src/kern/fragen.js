// Eigene Fragen: Aus dem, was bei der Arbeit auffällt, macht GENESIS prüfbare Vermutungen.
//
// Bei jeder Suche ergeben verschiedene Ausdrücke auf den vorliegenden Beispielen dasselbe. Zufall oder Gesetz? Daraus wird eine Frage mit einer
// Erwartung (wie oft lag sie mit solchen Vermutungen bisher richtig?), dann ein Versuch an zweihundert frischen Fällen. Stimmt es immer, hat sie
// eine Gleichung gefunden und darf den billigeren Weg nehmen. Stimmt es nur manchmal, folgt die nächste Frage von selbst: Wann stimmt es? Auch
// die ist eine Aufgabe für dieselbe Suche: Beispiele sind die Fälle, in denen es stimmte, und die, in denen nicht.

import { OPS, Raum, Zaehler, artVon, benutzt, feld, groesse, lesbar, rechne, schluessel, werte } from './sprache.js';
import { gleichWert, proben } from './gesetze.js';
import { Suche } from './suche.js';

const R1 = new Raum(1), aus = (t, typ, p, W, Q) => { const v = rechne(t, typ.map((y, i) => feld(R1, y, [p[i]])), R1, { W, Q }); return v ? werte(R1, v)[0] : null; };
const geordnet = (x) => x.slice().sort((a, b) => a - b), gleichmaessig = (P, r) => P.map((p, i) => (i % 3 === 1 ? p.map((v) => (Array.isArray(v) ? geordnet(v) : v)) : i % 3 === 2 ? p.map((v) => (Array.isArray(v) ? v.map((w) => Math.abs(w) + (r() < 0.5 ? 1 : 0)) : Math.abs(v))) : p));

/** Sammelt Paare, die auf den Beispielen einer Aufgabe gleich aussahen. a: Aufgabe, G: Kern */
export function zwillinge(G, a, r, { zahl = 60, budget = 6e5 } = {}) { const S = new Suche({ k: a.beispiele.length, ein: a.typen.map((typ, i) => ({ typ, werte: a.beispiele.map((b) => b.ein[i]) })), aus: null, W: G.W, aktiv: G.spielt(), budget, zwillinge: zahl, zufall: r, gesetze: G.gesetze /* was sie schon weiß, fragt sie nicht noch einmal */ }); S.blaetter(); S.vorwaerts(6); return S.paare.map(([p, q]) => ({ p, q, typ: a.typen })); }
/** Kürzt eine Vermutung auf das Wesentliche: Was auf beiden Seiten gleich dasteht, wird „irgendetwas“. Aus Magan(Legun(a)) = Magan(umkehr(Legun(a))) wird Magan(a) = Magan(umkehr(a)) */
export function kuerze({ p, q, typ }, W) {
  const Tq = new Set(), sammle = (t, f) => { if (Array.isArray(t)) { f(t); t.slice(1).forEach((x) => sammle(x, f)); } }; sammle(q, (t) => Tq.add(schluessel(t))); let best = null; sammle(p, (t) => { if (t !== p && Tq.has(schluessel(t)) && schluessel(t) !== schluessel(q) && (!best || groesse(t) > groesse(best))) best = t; }); if (!best) return null;
  const y = artVon(best, typ, W), key = schluessel(best), n = typ.length, tausche = (t) => (schluessel(t) === key ? `x${n}` : Array.isArray(t) ? [t[0], ...t.slice(1).map(tausche)] : t), P = tausche(p), Q = tausche(q), V = []; for (const t of [P, Q]) (function geh(u) { if (typeof u === 'string' && u[0] === 'x' && !V.includes(u)) V.push(u); else if (Array.isArray(u)) u.slice(1).forEach(geh); })(t); if (!V.length || V.length > 3) return null;
  const neu = (t) => (Array.isArray(t) ? [t[0], ...t.slice(1).map(neu)] : typeof t === 'string' ? `x${V.indexOf(t)}` : t); return { p: neu(P), q: neu(Q), typ: V.map((v) => [...typ, y][Number(v.slice(1))]) };
}
/** Wie viele innere Schritte kostet ein Ausdruck im Mittel? */
const aufwand = (t, typ, P, W) => { const Q = new Zaehler(); let n = 0; for (const p of P.slice(0, 40)) { aus(t, typ, p, W, Q); n++; } return Q.n / n; };

/**
 * Prüft eine Vermutung „p und q sind immer gleich“.
 * @returns {{ frage, erwartet, ergebnis: 'immer'|'manchmal'|'nie', anteil, gegen, folge: nächste Frage samt Versuch | null, spart }}
 */
export function pruefeVermutung(G, { p, q, typ }, r, erwartet) {
  const Q = new Zaehler(), P = gleichmaessig(proben(typ, 210, r), r), ja = [], nein = []; let leer = 0; for (const x of P) { const a = aus(p, typ, x, G.W, Q), b = aus(q, typ, x, G.W, Q); if (a === null && b === null) { leer++; continue; } (gleichWert(a, b) ? ja : nein).push(x); }
  const n = ja.length + nein.length, anteil = n ? ja.length / n : 0, o = { p, q, typ, frage: `${lesbar(p, G.W)} = ${lesbar(q, G.W)}`, erwartet, anteil: Number(anteil.toFixed(3)), faelle: n, ergebnis: !n ? 'nie' : !nein.length ? 'immer' : ja.length < 3 ? 'nie' : 'manchmal', gegen: nein[0] || null, folge: null, schritte: 0 };
  if (o.ergebnis === 'immer') { const a = aufwand(p, typ, P, G.W), b = aufwand(q, typ, P, G.W); o.spart = Number((Math.max(a, b) / Math.max(1, Math.min(a, b))).toFixed(2)); o.billiger = a <= b ? p : q; }
  // „Manchmal“ ist die ergiebigste Antwort: Wovon hängt es ab?
  if (o.ergebnis === 'manchmal' && ja.length >= 8 && nein.length >= 8) {
    const misch = [], m = Math.min(9, ja.length, nein.length), nimm = (L) => { const K = L.filter((x) => x.every((v) => !Array.isArray(v) || v.length > 1)); return (K.length >= m ? K : L).slice(0, m); }; nimm(ja).forEach((x) => misch.push({ ein: x, aus: 1 })); nimm(nein).forEach((x) => misch.push({ ein: x, aus: 0 }));
    // Vermuten, an frischen Fällen prüfen, die Gegenbeispiele dazunehmen, neu vermuten: höchstens dreimal
    const f = { frage: `Wann gilt ${o.frage}?`, erwartet: Number((0.5 * (G.fragekonto?.folge ?? 0.5)).toFixed(2)), bedingung: null, gilt: false, deckt: 0, faelle: 0, runden: [] };
    for (let runde = 0; runde < 3 && !f.gilt; runde++) {
      const S = new Suche({ k: misch.length, ein: typ.map((y, i) => ({ typ: y, werte: misch.map((b) => b.ein[i]) })), aus: { typ: 'b', werte: misch.map((b) => b.aus) }, W: G.W, aktiv: G.spielt(), budget: 2.5e7 }); S.blaetter(); S.vorwaerts(3); S.rueckwaerts({ tiefe: 1, bis: 3 }); if (!S.loesung) S.vorwaerts(12); Q.n += S.Q.n; if (!S.loesung) break;
      const c = S.loesung.t, N = gleichmaessig(proben(typ, 240, r), r); let wahr = 0, jaZahl = 0, erkannt = 0; const bruch = []; for (const x of N) { const a = aus(p, typ, x, G.W, Q), b = aus(q, typ, x, G.W, Q); if (a === null && b === null) continue; const g = gleichWert(a, b), k = aus(c, typ, x, G.W, Q); if (g) jaZahl++; if (k === 1) { wahr++; if (!g) bruch.push(x); else erkannt++; } }
      f.bedingung = c; f.lesbar = lesbar(c, G.W); f.faelle = wahr; f.brueche = bruch.length; f.gilt = wahr >= 10 && !bruch.length; f.deckt = jaZahl ? Number((erkannt / jaZahl).toFixed(2)) : 0; f.runden.push({ vermutet: f.lesbar, faelle: wahr, brueche: bruch.length }); for (const x of bruch.slice(0, 4)) misch.push({ ein: x, aus: 0 });
    } o.folge = f;
  }
  o.schritte = Q.n; return o;
}

/**
 * Eine Forschungsrunde. Aufgaben liefern nur den Anlass; gefragt wird nach den eigenen Werkzeugen, zuerst nach dem, was am meisten verspricht.
 * @returns Protokoll
 */
export function forsche(G, aufgaben, r, { fragen = 24 } = {}) {
  const Kd = new Map(); for (const a of aufgaben) for (let z of zwillinge(G, a, r)) { for (let i = 0; i < 4; i++) { const k = kuerze(z, G.W); if (!k || schluessel(k.p) === schluessel(k.q)) break; z = k; } const w = benutzt(z.p).size + benutzt(z.q).size; if (!w) continue; const key = [schluessel(z.p), schluessel(z.q)].sort().join(' = ') + z.typ; if (!Kd.has(key)) Kd.set(key, { ...z, n: 0, w }); Kd.get(key).n++; }
  const K = (G.fragekonto ||= { gestellt: 0, richtig: 0, folge: 0.5 }), L = [...Kd.values()].map((z) => ({ ...z, wert: Math.min(6, z.n) * 1.5 + z.w * 1.2 + Math.abs(groesse(z.p) - groesse(z.q)) * 0.4 - (groesse(z.p) + groesse(z.q)) * 0.7 })).sort((a, b) => b.wert - a.wert), P = [], da = new Set(); for (const z of L) { if (P.length >= fragen) break; const kurz = [...benutzt(z.p), ...benutzt(z.q)].sort().join() + z.p[0] + z.q[0]; if (da.has(kurz)) continue; da.add(kurz); if (artVon(z.p, z.typ, G.W) !== artVon(z.q, z.typ, G.W)) continue; const e = Number(((K.richtig + 1) / (K.gestellt + 2)).toFixed(2)), o = pruefeVermutung(G, z, r, e); K.gestellt++; if (o.ergebnis === 'immer') K.richtig++; if (o.folge) K.folge = K.folge * 0.8 + (o.folge.gilt ? 0.2 : 0); o.geirrt = (e >= 0.5) !== (o.ergebnis === 'immer'); P.push(o); } return P;
}
export { OPS };
