// Die Wunschprobe: Ein Wasserheber bricht unter Last, seine Sperre hält. Später braucht ein Lastenaufzug genau das, ohne dass jemand Wasser erwähnt.
// Danach ein zweiter Versuch, in dem zwei Erfindungen verschiedener Herkunft zusammenkommen.
import { Kern } from '../../app/src/kern/kern.js';

export const FORDERUNG = {
  wasser: { betrieb: { last: 30, moment: 45, takt: [0.8, 2], aus: -1, zeit: 40, hoehe: 4 }, hoehe: 4, endet: 1 },
  schwer: { betrieb: { last: 260, moment: 45, takt: [0.8, 2], aus: -1, zeit: 40, hoehe: 4 }, hoehe: 4, endet: 1 },
  aufzug: { betrieb: { last: 420, moment: 160, takt: 0, aus: 24, zeit: 32, hoehe: 3 }, hoehe: 3, rueck: 0.12 },
  kran: { betrieb: { last: 500, moment: 160, takt: 0, aus: -1, zeit: 40, hoehe: 3 }, hoehe: 3, endet: 1 },
  gatter: { betrieb: { last: 560, moment: 160, takt: 0, aus: 24, zeit: 32, hoehe: 2.4 }, hoehe: 2.4, rueck: 0.12 },
};
const stamm = (bib, id) => bib.abstammung(id).map((x) => `${'  '.repeat(x.tiefe)}${{ werk: 'Gerät', gruppe: 'Baugruppe', frage: 'Forderung', regel: 'Regel', versuch: 'Versuch' }[x.art] || x.art} „${x.name}“ ${x.id}@${x.v}`);
const kurz = (x) => ({ wie: x.wie, plan: x.plan, pruefungen: x.versuche, schritte: x.schritte, anpassung: x.anpassung || [], abruf: (x.abruf || []).map((a) => ({ frage: a.wozu, angesehen: a.gesehen, treffer: a.treffer })), rueck: x.messwert ? Number(x.messwert.rueck.toFixed(3)) : null, hoch: x.messwert ? Number(x.messwert.hoch.toFixed(2)) : null, werk: x.werk?.id || null });
/** K: ein Kern mit Bibliothek; alles wird darin abgelegt */
export function wunschprobe(K) {
  const t = performance.now(), A = K.entwirf(FORDERUNG.wasser, 'Wasserheber'), B = K.belaste(A.werk.id, FORDERUNG.schwer, 'Betrieb unter schwerer Last'), R = [K.messreihe('klinke'), K.messreihe('welle')]; return { heber: kurz(A), unterLast: { mangel: B.urteil.mangel, teil: B.urteil.teil, teile: B.teile.map((g) => ({ name: g.name, plan: g.weg, haeltBis: g.nach.haeltBis, id: g.id })) }, regeln: R.map((r) => r.regel && { id: r.regel.id, lesbar: r.regel.zusatz.lesbar, messung: r.messung }), ms: Math.round(performance.now() - t) };
}
export function aufzug(K, { ohne = false } = {}) { const t = performance.now(), n = K.bib.E.size, C = K.entwirf(FORDERUNG.aufzug, 'Lastenaufzug', { ohne }); return { ...kurz(C), ms: Number((performance.now() - t).toFixed(1)), angesehen: n, stamm: C.werk ? stamm(K.bib, C.werk.id) : [] }; }
/** Kran und Heber entstehen unabhängig voneinander; das Fallgatter braucht von beiden etwas */
export function verbindung() { const K = new Kern({}), a = K.entwirf(FORDERUNG.kran, 'Kran', { ohne: true }), b = K.entwirf(FORDERUNG.wasser, 'Wasserheber', { ohne: true }), c = K.entwirf(FORDERUNG.gatter, 'Fallgatter'), d = new Kern({}).entwirf(FORDERUNG.gatter, 'Fallgatter', { ohne: true }); return { kran: kurz(a), heber: kurz(b), gatter: { ...kurz(c), stamm: c.werk ? stamm(K.bib, c.werk.id) : [] }, ohne: kurz(d) }; }
