// Erinnerung: der Weg zwischen den lebenden Sammlungen und der Bibliothek (src/bibliothek).
//
// HINEIN   Alles, was in der Welt lebt und einen Namen trägt, das Schönste aus den Schulen, das Land selbst und die Klänge gehen als
//          Werke dorthin. Liegt auf dem Gerät noch der Stand einer früheren Fassung der App, wird er einmal durchgesehen (ausStand):
//          Was dort gewachsen war, bleibt erhalten, auch wenn die Welt selbst inzwischen eine andere ist.
// HERAUS   Alle paar Epochen bittet der Rat um eine Handvoll von früher: Häuser, Szenen und Jäger der Tiefe, Gestalten und Kleider,
//          selbst geschriebene Funktionen. Sie stehen den Entwerfenden als Eltern bereit – und ab und zu tritt etwas Vergessenes
//          selbst wieder an. Ob es bleibt, entscheiden dieselben Prüfungen und Abstimmungen wie bei allem Neuen.

import { canon } from './lang.js';
import { knapp } from './knapp.js';
import { OwnWorld } from './world.js';
import { areas, programm } from './studio.js';

/** Alle so vielen Epochen kommt etwas von früher zurück, und so viel davon */
export const WIEDERKEHR = 4, HANDVOLL = { haus: 4, szene: 5, jaeger: 4, wesen: 4, kleid: 5, funktion: 4 };
const VORRAT = new Set(['form', 'koerper', 'wesen', 'bauwerk', 'gebilde', 'mensch']), z = (x, n = 3) => Number(Number(x).toFixed(n)), rezept = (r) => (r ? { ort: r.ort, gang: r.gang, teile: r.teile.map((q) => [q.dom, knapp(q.p)]) } : undefined);

/** Was von einer lebenden Art, einem Klang oder dem Land zu behalten ist. a: { p: Programm (aufgefaltet), f, name, … }, note: 0…10 */
export function lebend(dom, a, note) { return { h: `${dom}/${a.p.hash}`, p: knapp(a.p), f: a.f ? Array.from(a.f, (x) => z(x)) : [], k: a.sinn ?? 0, n: z(Math.min(10, Math.max(0, note)), 2), name: a.name, von: a.von || a.school || '', e: a.born || 0, r: rezept(a.rez), ...(a.like ? { l: Math.sign(a.like) } : {}) }; }
/** Alles, was in dieser Welt lebt. note(dom, art): was der Schönheitssinn davon hält */
export function* lebende(w, note) { for (const a of w.arten) if (a.p?.hash) yield lebend(a.dom, a, note(a.dom, a)); for (const a of w.klang.patches) if (a.p?.hash) yield lebend('klang', a, 5 + a.like); const l = w.land?.p; if (l?.hash) yield lebend('land', { p: l, f: null, name: w.name, born: w.epoch }, 5); }

/** Der Stand einer früheren Fassung: erst alles mit Namen, dann von jeder Schule die besten. je: so viele je Schule */
export function* ausStand(big, note, je = 14) {
  let w; try { w = new OwnWorld(big.welt || {}); } catch { return; } yield* lebende(w, note); const A = areas({ amp: w.amp });
  for (const [dom, d] of Object.entries(big.stand?.studio?.dom || {})) if (VORRAT.has(dom) && A[dom]) for (const s of Array.isArray(d?.schools) ? d.schools : []) { const rez = dom === 'gebilde' ? w.gattungen.find((g) => g.id === s.gattung)?.rez : null; if (dom === 'gebilde' && !rez) continue; for (const x of (Array.isArray(s.list) ? s.list : []).slice(0, je)) { try { const g = programm(x, A[dom].sig, w.lib), p = g && canon(g, w.lib), f = String(x).split("'")[1]?.split(' ').map(Number); if (!p?.hash || !f?.length || f.some((v) => !Number.isFinite(v))) continue; yield lebend(dom, { p, f, sinn: 0, rez, von: s.name, born: d.born }, note(dom, { p, f, sinn: 0 })); } catch { /* dieses Werk entfällt */ } } }
}
