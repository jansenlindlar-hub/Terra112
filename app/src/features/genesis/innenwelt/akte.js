// Die Akte einer Innenwelt: was gespeichert wird. Alles, was von Platte kommt, ist erst einmal nur Text – hier wird geprüft, was davon gelten darf.
//
//   { v, art, name, raeume, kleid, gross, hub, offen, von: { w, x, z, be }, dinge: [Gedanken], idee, spiel: { rolle, … }, st: Spielstand }

import { GEFAESS } from './gefaesse.js';
import { RAEUME } from './plan.js';
import { pruefe } from '../schoepfung/gedanke.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), T = (x, n = 40) => (typeof x === 'string' ? x.replace(/[<>&"]/g, '').slice(0, n) : ''), Z = (x, a, b, s = a) => (Number.isFinite(Number(x)) ? klemm(Number(x), a, b) : s);
/** Beliebige kleine Daten: Zahlen, kurze Texte, Listen und Tafeln, nicht tief und nicht groß */
export function schlicht(x, tief = 0) { if (typeof x === 'number') return Number.isFinite(x) ? klemm(x, -1e7, 1e7) : 0; if (typeof x === 'string') return T(x, 200); if (typeof x === 'boolean') return x; if (tief > 6 || !x || typeof x !== 'object') return null; if (Array.isArray(x)) return x.slice(0, 60).map((q) => schlicht(q, tief + 1)); return Object.fromEntries(Object.entries(x).slice(0, 60).filter(([k]) => /^[\wäöüß:.-]{1,24}$/.test(k)).map(([k, v]) => [k, schlicht(v, tief + 1)])); }
export function liesAkte(j) {
  if (!j || typeof j !== 'object') return { v: 1, art: 'ding', von: { w: 'o', x: 0, z: 0, be: 0 }, st: null }; const o = { v: 1, art: GEFAESS[j.art] ? j.art : 'ding', name: T(j.name, 24), von: { w: /^(o|w\d{1,5})$/.test(j.von?.w || '') ? j.von.w : 'o', x: Z(j.von?.x, -1e6, 1e6, 0), z: Z(j.von?.z, -1e6, 1e6, 0), be: Z(j.von?.be, -7, 7, 0) }, st: schlicht(j.st) || null };
  if (Array.isArray(j.raeume)) o.raeume = j.raeume.filter((k) => RAEUME[k]).slice(0, 6); if (j.kleid && typeof j.kleid === 'object') o.kleid = { ...(j.kleid.wand ? { wand: T(j.kleid.wand, 30) } : {}), ...(j.kleid.rippe ? { rippe: T(j.kleid.rippe, 30) } : {}) }; if (j.gross) o.gross = Z(j.gross, 0.6, 1.4, 1); if (j.hub) o.hub = Z(j.hub, 0.5, 14, 5); if (j.offen) o.offen = 1; if (j.an) o.an = { x: Z(j.an.x, -1e5, 1e5, 0), z: Z(j.an.z, -1e5, 1e5, 0), be: Z(j.an.be, -7, 7, 0) }; if (Array.isArray(j.dinge)) o.dinge = j.dinge.map((d) => pruefe(d)).filter(Boolean).slice(0, 8); if (j.idee) o.idee = T(j.idee, 24); if (j.spiel && typeof j.spiel === 'object') o.spiel = schlicht(j.spiel); return o;
}
