// Reparieren statt neu erfinden. Eine Bedingung hat sich geändert, und ein bewährtes Verfahren stimmt nicht mehr. GENESIS sucht die kleinste
// Stelle, deren Austausch genügt; alles andere bleibt, wie es war.
//
//   alt      summe(waehle(a, a > g))            „größer als die Vorgabe“
//   neu      ab heute zählt auch die Vorgabe selbst mit
//   Flicken  (a > g) → nicht(g > a);  summe und waehle bleiben
//
// Der Reihe nach: gilt das Alte noch? Weiß ich die neue Lösung schon? Genügt ein anderer Schritt an einer Stelle? Genügt ein anderes Stück der Größe 1, 2, 3 …? Bei jeder
// Größe wird nebenbei auch ganz neu gesucht; kommt das zuerst ans Ziel, war das Alte keine Hilfe. Alle Schritte zählen.

import { OPS, artVon, aufgefaltet, groesse, rechne, schluessel } from './sprache.js';

const LOCH = 'x9', teil = (t, p) => p.reduce((q, i) => q[i], t), setze = (t, p, neu) => (p.length ? t.map((q, i) => (i === p[0] ? setze(q, p.slice(1), neu) : q)) : neu);
/** Alle Stellen, von innen nach außen */
const stellen = (t, p = []) => (Array.isArray(t) ? [...t.slice(1).flatMap((q, i) => stellen(q, [...p, i + 1])), p] : [p]);
/**
 * @param {Genesis} G @param {Array} alt das frühere Verfahren @param {object} a die Aufgabe unter der neuen Bedingung
 * @returns {{ art: 'gilt noch'|'wiedergefunden'|'geflickt'|'neu'|'unsicher', ausdruck, vorher?, nachher?, behalten?, schritte }}
 */
export function flicke(G, alt, a, { budget = G.budget, bis = 5 } = {}) {
  const S = G._suche(a, budget), ziel = S.ziel, n = a.typen.length, W = G.W, passt = (v) => { if (!v || (v.s || null) !== (ziel.s || null)) return false; for (let i = 0; i < ziel.n; i++) if (Math.abs(v.d[i] - ziel.d[i]) > 1e-5 * Math.max(1, Math.abs(ziel.d[i]))) return false; return true; }, rechneT = (t, mehr = null) => rechne(t, mehr ? [...S.ein, ...Array(9 - n).fill(null), mehr] : S.ein, S.R, { W, Q: S.Q });
  S.blaetter(); if (passt(rechneT(alt))) return { art: 'gilt noch', ausdruck: alt, schritte: S.Q.n }; G._erinnere(a, S, 60); if (S.loesung) return { art: 'wiedergefunden', ausdruck: S.loesung.t, schritte: S.Q.n }; const offen = aufgefaltet(alt, W), ALT = schluessel(offen) === schluessel(alt) ? [alt] : [alt, offen]; let n0 = 0; const fertig = (t, von, p, nachher) => ({ art: 'geflickt', ausdruck: t, vorher: teil(von, p), nachher, stelle: p, behalten: groesse(von) - groesse(teil(von, p)), von, schritte: S.Q.n, proben: n0 });
  for (const t of ALT) for (const p of stellen(t)) { const q = teil(t, p); if (!Array.isArray(q) || q[0].startsWith('t:')) continue; const ta = q.slice(1).map((x) => artVon(x, a.typen, W)), aus = artVon(q, a.typen, W); for (const o of Object.values(OPS)) { if (o.name === q[0]) continue; for (const B of q.length === 3 ? [ta, [ta[1], ta[0]]] : [ta]) { if (!o.sigs.some((s) => s.a === aus && s.e.length === B.length && [...s.e].every((x, i) => x === B[i] || (x === 'l' && B[i] === 'm')))) continue; const neu = [o.name, ...(B === ta ? q.slice(1) : [q[2], q[1]])], v = setze(t, p, neu); n0++; if (passt(rechneT(v))) return fertig(v, t, p, neu); if (S.fertig) return { art: 'unsicher', ausdruck: null, schritte: budget, proben: n0 }; } } }
  // Ein anderes Stück an einer Stelle: das Stück kommt aus der gewöhnlichen Suche, Größe für Größe
  const P = ALT.map((t) => stellen(t).filter((p) => p.length).map((p) => ({ p, typ: artVon(teil(t, p), a.typen, W), um: setze(t, p, LOCH) }))); for (let c = 1; c <= bis; c++) { if (c > 1) { S.stufe(c); if (S.loesung) return { art: 'neu', ausdruck: S.loesung.t, schritte: S.Q.n, proben: n0 }; } for (let k = 0; k < ALT.length; k++) for (const { p, typ, um } of P[k]) for (const e of S.E) { if (e.c !== c || (e.typ !== typ && !(typ === 'l' && e.typ === 'm'))) continue; n0++; if (passt(rechneT(um, e))) { const neu = S.term(e); return fertig(setze(ALT[k], p, neu), ALT[k], p, neu); } if (S.fertig) return { art: 'unsicher', ausdruck: null, schritte: budget, proben: n0 }; } } return { art: 'unsicher', ausdruck: null, schritte: Math.min(S.Q.n, budget), proben: n0 };
}

/** Erst flicken, aber nur mit einem Achtel des Budgets; hilft das nicht, mit dem Rest neu suchen, mit allem Gelernten. (Im entscheidenden Lauf traten beide nur einzeln an.) */
export function passeAn(G, alt, a, { budget = G.budget, anteil = 0.125 } = {}) {
  const f = flicke(G, alt, a, { budget: Math.round(budget * anteil) }); if (f.ausdruck) return f; const x = G.loese(a, { budget: budget - f.schritte }); return { art: x.ausdruck ? 'neu' : 'unsicher', ausdruck: x.ausdruck, schritte: f.schritte + x.schritte, proben: f.proben };
}
