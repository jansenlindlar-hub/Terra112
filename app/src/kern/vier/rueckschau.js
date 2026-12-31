// Rückschau: Was hätte mir meinen Irrtum früher gezeigt?
//
// Am Ende eines Lebens steht eine Erklärung, die alles Erlebte trägt. Wer mit ihr auf die ersten 30, 60, 110 Augenblicke zurückblickt, sieht, woran die Welt damals glaubte und was ihr fehlte. Zwischen der alten und der
// neuen Erklärung gibt es einen kürzesten Versuch, der sie getrennt hätte. In Rollen aufgeschrieben (Z treibt das Übersehene an, R nimmt es zurück, Y kann etwas ablesen, X irgendeine Tat) wird daraus ein Muster, das
// jede andere Welt ausprobieren kann, ohne etwas über diese hier zu wissen. So verändert ein Irrtum die Art zu fragen und nicht nur das Gefundene.
//
// Draußen wird dafür nichts getan; die Rechenarbeit steht im Konto.

import { alsLernerin } from './frage.js';
import { Lage4 } from './lage.js';
import { trennweg } from './wege.js';

/** Aus einem Versuch wird ein Muster. x: { Z, R, m } die Rollen des Übersehenen · Y: Taten, die etwas ablesen */
export function alsMuster(plan, x, Y) {
  const M = [['F', 1]]; for (let i = 0; i < plan.length; ) { const a = plan[i]; let n = 1; while (plan[i + n] === a) n++; const letzte = i + n >= plan.length, r = a === x.Z ? 'Z' : a === x.R ? 'R' : letzte || Y.includes(a) ? 'Y' : 'X'; let mal = n; if (n > 1 && r === 'Z') mal = n === x.m ? 'm' : n === x.m + 1 ? 'm+1' : n === x.m - 1 ? 'm-1' : n; if (typeof mal === 'number' && mal > 4) return null; if (letzte && n > 1 && r === 'Z') { /* zählen und mit derselben Taste ablesen */ } M.push([r, mal]); i += n; } return M.length <= 6 ? M : null;
}
/** l: die Lernerin am Ende ihres Lebens. @returns [{ t, M, plan, fehlte }] zu jedem Rückblick höchstens ein Muster */
export function rueckschau(l, uhr, { punkte = [30, 60, 110] } = {}) {
  const e = l.E[0], L = []; if (!e || e.fehler) return L; const name = l._name(e.m), s = Object.create(Lage4.prototype); s.l = l; s.k = l.k; let zuletzt = null;
  for (const t of punkte) { if (t > 0.8 * l.T) break; const n = t, m = alsLernerin({ k: l.k, q: l.q, A: Array.from(l.A.subarray(0, n)), O: Array.from(l.O.subarray(0, n)), F: Array.from(l.F.subarray(0, n)) }, uhr), a = m.E[0]; if (a.fehler || [...a.m].some((i) => i >= m.D0) || l._name(a.m) === name || l._name(a.m) === zuletzt) continue; // Selbst erfundene Ereignisse tragen nur in dem Kopf eine Nummer, der sie erfand
    zuletzt = l._name(a.m);
    const u = l.uhr; l.uhr = uhr; const alt = l._tafel(Int16Array.from(a.m)), plan = trennweg(l, e, alt, { frisch: true, grenze: 400, tief: 12 }), d = [...e.m].find((i) => !a.m.includes(i)); if (plan && d !== undefined) { const x = s._posten(d, 1, 'Rückschau'), M = alsMuster(plan, x, s.leser()); if (M) L.push({ t, M, plan, m: x.m }); } l.uhr = u; }
  return L;
}
