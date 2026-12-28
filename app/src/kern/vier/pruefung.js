// Prüffragen: Ein Werkzeug reist mit der Stelle, an der es schon einmal in die Irre geführt hat.
//
// Wurde ein Stück irgendwo widerlegt und dort später durch ein anderes ersetzt, dann gibt es einen kürzesten Versuch, bei dem beide Verschiedenes erwarten. In Rollen statt in Tasten aufgeschrieben (t0 ist, was im Stück
// die Rolle 0 spielt, n0 irgendeine andere Taste) passt er in jede Welt, die das Stück später benutzt. Dort ist er ein Vorschlag wie jeder andere: Die Bewertung entscheidet, ob er drankommt.
//
//   Prüffrage  { m: [['t', 0], ['n', 0], …], durch: Welt, gegen: id des Stücks, das dort recht behielt, art: 'erlebt' | 'gedacht', weiss: Zweige, die sie kennen, gefragt, traf }

import { alsLernerin } from './frage.js';
import { trennweg } from './wege.js';

/** Der kürzeste Versuch von einem frischen Anfang aus, bei dem zwei Erklärungen am selben Verlauf Verschiedenes erwarten. a, b: { x, preis, bei } */
export function unterschied(v, a, b, uhr) { const l = alsLernerin(v, uhr), i = l.nimmWerk({ x: a.x, preis: a.preis }), j = l.nimmWerk({ x: b.x, preis: b.preis }); if (i < 0 || j < 0) return null; l._nachrechnen(); const p = trennweg(l, l._tafel(Int16Array.from([...a.bei, i])), l._tafel(Int16Array.from([...b.bei, j])), { frisch: true, grenze: 500, tief: 12 }); return p && p.length <= 12 ? p : null; }
/** Aus Tasten werden Rollen. T: welche Taste in diesem Stück welche Rolle spielt */
export function inRollen(plan, T) { const N = []; return plan.map((a) => { const i = T.indexOf(a); if (i >= 0) return ['t', i]; if (!N.includes(a)) N.push(a); return ['n', N.indexOf(a)]; }); }
/** Und zurück, in einer anderen Welt: jede Möglichkeit, die übrigen Tasten einzusetzen, höchstens viele */
export function besetzeFrage(m, T, k, viele = 3) { let n = 0; for (const [art, i] of m) if (art === 'n') n = Math.max(n, i + 1); else if (i >= T.length) return []; const U = [...Array(k).keys()].filter((a) => !T.includes(a)); if (U.length < n) return []; const L = [], geh = (W) => { if (L.length >= viele) return; if (W.length === n) { L.push([k, ...m.map(([art, i]) => (art === 't' ? T[i] : W[i]))]); return; } for (const a of U) if (!W.includes(a)) geh([...W, a]); }; geh([]); return L; }
/** Wie wahrscheinlich entlarvt diese Frage das Stück? Eine neue Frage kommt aus einem wirklichen Irrtum und zählt darum schon etwas */
export const guete = (f) => (f.traf + 0.5) / (f.gefragt + 1.5);
export const frageText = (m) => m.map(([art, i]) => (art === 't' ? `T${i}` : `eine andere${i ? ` (${i + 1})` : ''}`)).join(', ');
