// Zweiter Praxistest: der Erfinder. Er stellt für jeden Wunsch Hunderte Entwürfe hin und misst sie; das Hinstellen ist fast der ganze Aufwand.
// Hier wird aufgezeichnet, wann es sich gelohnt hätte, und verglichen, was die Regel des Kerns daran ändert.
import { Suche } from '../../app/src/features/genesis/schoepfung/erfinder.js';
import { aufgabe } from '../../app/src/features/genesis/schoepfung/netz.js';
import { Erfahrung } from '../../app/src/features/genesis/schoepfung/erfahrung.js';
import { START } from '../../app/src/features/genesis/schoepfung/erfahrung_start.js';
import { zufall } from '../../app/src/features/genesis/bauhuette/werkzeug.js';
export const MERKMALE = ['steht fest', 'Bestes bisher', 'größter Zuschlag der Form', 'Zahl der Teile'];
const erf = Erfahrung.aus(START);
export const wunsch = (i) => aufgabe(zufall(9000 + i));
export const suche = (i, o = {}) => new Suche(wunsch(i), {}, zufall(i * 13 + 5), { versuche: 260, lernt: false, erfahrung: erf, regel: null, rang: null, ...o });
/** Zeichnet Suchen auf: Merkmale vor dem Hinstellen, Dauer des Hinstellens, und um wie viel es das Ergebnis verbessert hat */
export function aufzeichnen(von, bis, { grenze = 0.002 } = {}) { const X = MERKMALE.map(() => []), A = [], V = []; for (let i = von; i < bis; i++) { let best = -1; const S = suche(i, { horch: (x, w, p) => { x.forEach((v, j) => X[j].push(v)); A.push(p.form === 'turm' ? 0.07 : 0.24); V.push(w > best + 1e-9 && w > -0.4 ? w - Math.max(best, -0.4) : 0); if (w > -0.4) best = Math.max(best, w); } }); while (!S.fertig) S.schritt(); } return { posten: X, aufwand: A, verlust: V, grenze: grenze * (bis - von) }; }
/** Läuft bis zu einer Zahl von Entwürfen oder bis die Zeit um ist. @returns {{ w: Wert des Besten, ms, gespart }} */
export function laufe(i, { regel = null, rang = null, versuche = 260, ms = Infinity } = {}) { const S = suche(i, { regel, rang, versuche: Number.isFinite(ms) ? 1e9 : versuche }), t = performance.now(); if (Number.isFinite(ms)) { while (performance.now() - t < ms) S.schritt(); } else while (!S.fertig) S.schritt(); return { w: S.best?.w ?? -1, ms: performance.now() - t, gespart: S.gespart, versuche: S.i }; }

// ── Welcher Entwurf zuerst? Aus einem Dutzend billiger Vorschläge kommt einer nach dem anderen dran ──
import { setze, benote, vornote, wert, speist, muessig } from '../../app/src/features/genesis/schoepfung/erfinder.js';
export const RANGMERKMALE = ['Aussicht', 'Dauer', 'steht fest', 'Zahl der Teile'];
export const DAUER = { turm: 0.07, stamm: 0.26, stiege: 0.24 };
/** Fälle zum Lernen: zwölf Vorschläge an einem zufälligen Punkt einer Suche, jeder zur Probe hingestellt */
export function vorschlaege(von, bis, zahl = 12) { const F = []; for (let i = von; i < bis; i++) { const S = suche(i, { horch: () => {} }), stop = 8 + (i * 37) % 120; while (S.i < stop) S.schritt(); const f = { posten: [[], [], [], []], w: [], dauer: [], best: S.best?.w ?? 0 }; let v = 0; while (f.w.length < zahl && v++ < 80) { const p = S.elite.length && S.rnd() < 0.62 ? S._wandle(S.elite[Math.floor(S.rnd() ** 1.6 * S.elite.length)].p, v) : S._wuerfle(v); /* wie im Betrieb: aus dem Stand der Suche heraus */ if (!p) continue; const fest = vornote(p, S.gedaechtnis, S.wunsch, S.ziele), O = setze(p, p.form, zufall(p.saat), p.gr); let w = -0.5; if (O && !O.mangel.length) w = wert(benote(p, O, S.gedaechtnis)) - 1.3 * (S.wunsch.von || []).filter((h) => !speist(p, h, S.ziele)).length - 0.3 * muessig(p, S.ziele); const zu = Math.max(0, S.zuschlag[p.form] ?? 1); f.posten[0].push(Math.max(0, fest + zu - f.best)); f.posten[1].push(DAUER[p.form]); f.posten[2].push(fest); f.posten[3].push(p.n.length); f.w.push(w); f.dauer.push(DAUER[p.form]); } if (f.w.length === zahl) F.push(f); } return F; }
/** Wie lange steht man schlechter da, als man könnte? Fläche zwischen dem Besten im Vorrat und dem Besten bisher, über die Zeit */
export function rueckstand(f, F) { const ziel = Math.max(f.best, ...f.w); let b = f.best, s = 0, T = 0; for (const i of F) { s += f.dauer[i] * (ziel - b); T += f.dauer[i]; b = Math.max(b, f.w[i]); } return s / T; }
