// Eigene Dinge für die Hand: Was fotografiert und angelegt wurde, lässt sich aufheben, tragen, ablegen und im Film benutzen – mit demselben Griff wie Schlüssel und Laterne.
import { EIGENE } from '../features/genesis/labor/film/requisiten.js';
import * as E from './eigene.js';
import { koerper } from './koerper.js';
/** Wie liegt es in der Hand? Flaches zeigt mit der fotografierten Vorderseite nach außen, gefasst nahe der Unterkante; Dickes wird von oben gegriffen */
export const haltung = (o) => (o.t < 0.07 ? [0, -0.012 - o.t / 2, -Math.min(o.h / 2, 0.075) + 0.02, Math.PI / 2, Math.PI, 0] : [0, -0.02 - o.h, 0, 0, 0, 0]);
export const istEigen = (was) => /^bau-/.test(was || '');
export async function ladeDing(id) { if (EIGENE.has(id)) return true; const b = await E.lies(id); if (!b) return false; const { B } = await E.baue(b, { lang: 512 }); EIGENE.set(id, Object.assign(() => { const G = koerper(b.o, B); G.userData.halt = haltung(b.o); return G; }, { titel: b.name })); return true; }
E.horche((id) => { if (id) EIGENE.delete(id); else EIGENE.clear(); });
export const titel = (id) => EIGENE.get(id)?.titel || null;
