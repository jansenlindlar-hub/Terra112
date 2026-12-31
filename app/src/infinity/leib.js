// Der tragende Leib einer Figur: wie hoch, wie dick, wie lang, wie klein sie sich machen kann. Gemessen am Bauplan in Ruhe, von der Sohle bis zum Scheitel –
// Frisur, Hut, Arme und Schwung ändern daran nichts. Danach richten sich Anstoß (gang.js), Kamera (blick.js) und Größe (groesse.js).
//
//   Mensch       aufrechte Walze, 0,24 m Halbmesser bei 1,72 m
//   Krake, Qualle  der Mantel trägt; Arme sind weich, geben nach und zählen nicht. Er kann sich auf gut ein Drittel zusammenziehen
//   Vierbeiner   lang: vorn und hinten ein eigener Halt
//   Schlange     nur das Vorderteil stößt an, der Rest folgt dem Weg, den es schon gegangen ist

import { Bewegung } from '../avatar/wesen_bewegung.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), merk = new WeakMap(), RUHE = { mode: 'idle', speed: 0, vertical: 0, thrust: 0, turn: 0, night: 0, agl: 0, wasser: 0, boden: () => 0, raum: 0 };
export const MENSCH = 1.72;

/** Umfang von Rumpf und Kopf in Ruhe, in den Maßen des Bauplans */
function umfang(G) {
  let e = merk.get(G); if (e) return e; const B = new Bewegung(G, [], 7); for (let i = 0; i < 40; i++) B.update(1 / 30, 0, 0, 0, 0, RUHE); e = { breit: 0, vorn: 0, hinten: 0 };
  for (const k of G.frei ? [G.rumpf, G.kopf] : [G.rumpf]) for (let i = 0; i < k.n; i++) { const o = (k.o + i) * 3, d = k.dicke(i / (k.n - 1)), m = Math.max(d[0], d[1]); e.breit = Math.max(e.breit, k === G.rumpf ? Math.abs(B.X[o]) + d[0] : 0); e.vorn = Math.max(e.vorn, B.X[o + 2] + m); e.hinten = Math.max(e.hinten, -B.X[o + 2] + m); } merk.set(G, e); return e;
}

/** Die Maße der Figur a (avatar/index.js oder wesen.js) in Metern */
export function leib(a) {
  if (a?.echt) { const H = a.height * a.masstab, m = a.leibmass, g = a.masstab, halb = klemm(m.halb * g, 0.1 * H, 0.3 * H), lang = (l) => { const q = Math.min(l * g - halb, 0.55 * H); return q > 0.12 * H ? q : 0; }; return { hoehe: H, halb, vorn: lang(m.vorn), hinten: lang(m.hinten), biegsam: 0.72, weich: 0 }; }
  if (!a?.wesen || !a.geruest) { const H = 1.75 * (a?.masstab || 1); return { hoehe: H, halb: 0.24 * (H / MENSCH), vorn: 0, hinten: 0, biegsam: 0.6, weich: 0 }; }
  const G = a.geruest, g = a.masstab, H = a.height, u = umfang(G), weich = (G.beine.length >= 5 || !G.beine.length) && G.beine.every((k) => k.g.steif < 0.4) ? 1 : 0, halb = klemm(u.breit * g * (weich ? 0.7 : 0.9), 0.1 * H, 0.24 * H), lang = (z, m) => { const l = Math.min(z * g - halb, m * H); return l > 0.12 * H && !weich ? l : 0; };
  return { hoehe: H, halb, vorn: lang(u.vorn, 0.5), hinten: lang(u.hinten, 0.4), biegsam: weich ? 0.36 : G.kriecht ? 0.55 : 0.72, weich };
}

/** So groß ist eine Gestalt von sich aus, wenn ein Mensch in ihr steckt: Breite Leiber mit vielen Armen wirken viel größer, als sie hoch sind; schlanke dürfen etwas höher sein */
export function grundmass(G) { const H = G?.hoehe || MENSCH, ziel = G?.spannweite > 1.6 * H ? MENSCH : 1.9; return Math.min(1, ziel / H); }
