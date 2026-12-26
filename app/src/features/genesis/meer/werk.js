// Das Riffwerk: baut die Netze des Meeres in einem eigenen Faden, eines nach dem anderen. Jedes fertige Netz geht sofort hinaus, damit im Hauptfaden nie
// mehr als eines auf einmal ankommt. Ohne Worker (alte Browser) nimmt der Hauptfaden dieselbe Liste und baut je Bild eines (index.js).

import { brocken, palette, riffFern, riffstock, seegras, tang } from './formen.js';
import { fisch, qualle, riesen } from './tierformen.js';
import { bauwerk } from './bauten.js';

export const STOECKE = 4, GAERTEN = 2;
/**
 * Alles, was ein Meer braucht: [Name, Netz bauen]. A: { seed, q: Töne der Welt, arten: eigene Gewächse von GENESIS, reich 0…1 }
 */
export function teile(A) {
  const P = palette(A.q, A.seed), L = [['fern', () => riffFern(A.seed, P)], ['gras', () => seegras(P)], ['tang', () => tang(A.seed, P, true)], ['tangF', () => tang(A.seed, P, false)], ['brocken', () => brocken(A.seed, 0, P, true)], ['fisch', () => fisch()]];
  for (let k = 0; k < STOECKE; k++) L.push([`stock${k}F`, () => riffstock(A.seed, k, P, A.arten, false, A.reich)], [`stock${k}`, () => riffstock(A.seed, k, P, A.arten, true, A.reich)]);
  for (let k = 0; k < GAERTEN; k++) L.push([`garten${k}F`, () => riffstock(A.seed, 20 + k, P, A.arten, false, A.reich, { art: 'garten' })], [`garten${k}`, () => riffstock(A.seed, 20 + k, P, A.arten, true, A.reich, { art: 'garten' })]);
  L.push(['glutF', () => riffstock(A.seed, 40, P, [], false, A.reich, { art: 'glut' })], ['glut', () => riffstock(A.seed, 40, P, [], true, A.reich, { art: 'glut' })], ['qualle', () => qualle(P)]); for (const n of ['rochen', 'schildkroete', 'wal']) L.push([n, () => riesen(n, P, A.seed)]);
  return L;
}
/** Ein Bauwerk am Grund (bauten.js) mit den Farben der Welt */
export const baue = (A) => bauwerk(A.bau, palette(A.q, A.seed));

if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) {
  const raus = (nr, name, f) => { let netz = null; try { netz = f(); } catch (e) { console.info('[genesis] Meer', name, String(e?.stack || e)); } globalThis.postMessage({ nr, name, netz }, netz ? [netz.p.buffer, netz.n.buffer, netz.c.buffer, netz.w.buffer, netz.i.buffer] : []); };
  globalThis.onmessage = ({ data: A }) => { if (A.bau) raus(A.nr, A.bau.id, () => baue(A)); else for (const [name, f] of teile(A)) raus(A.nr, name, f); };
}
