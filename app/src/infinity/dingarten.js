// Welche Dinge es zum Anfassen gibt: wie groß, woraus, wie schwer, womit gezeichnet (Rezept der Schöpfung) und womit gerechnet (starr.js).
import { ei, kasten, keil, kugel, lehne, schale, walze } from './starr.js';

/** r: Rezept, gr: Maß, gx: schlanker in der Breite, form(s): Form bei Maßstab s, stoff, fuellung: Anteil des Rauminhalts, der wirklich aus dem Stoff ist, mitte: Höhe des Schwerpunkts im Rezept [Anteil der Höhe], de/en: Name im Satz */
const A = (r, gr, stoff, fuellung, form, de, en, o = {}) => ({ r, gr, gx: 1, stoff, fuellung, form, de, en, ...o });
export const ARTEN = {
  kiste: A('kiste', 0.5, 'holz', 0.2, (s) => kasten(0.27 * s, 0.25 * s, 0.27 * s), 'Kiste', 'crate'),
  truhe: A('kiste', 0.92, 'eiche', 0.13, (s) => kasten(0.497 * s, 0.46 * s, 0.497 * s), 'schwere Kiste', 'heavy crate'),
  fass: A('fass', 0.76, 'holz', 0.16, (s) => walze(0.318 * s, 0.418 * s, 0.24), 'Fass', 'barrel', { gx: 0.72 }),
  schale: A('schale_', 0.24, 'ton', 0.42, (s) => schale(0.192 * s, 0.084 * s, 0.014 * s), 'Schale', 'bowl'),
  flasche: A('weinflasche', 0.16, 'glas', 0.42, (s) => walze(0.04 * s, 0.155 * s), 'Flasche', 'bottle'),
  krug: A('krug_', 0.34, 'ton', 0.1, (s) => walze(0.148 * s, 0.197 * s, 0.3), 'Krug', 'jug'),
  brett: A('brett_', 1, 'holz', 1, (s) => kasten(0.8 * s, 0.026 * s, 0.13 * s), 'Brett', 'plank'),
  keil: A('keil_', 0.2, 'eiche', 1, (s) => keil(0.11 * s, 0.03 * s, 0.036 * s), 'Keil', 'wedge'),
  stein: A('brocken_', 0.24, 'stein', 1, (s) => ei(0.132 * s, 0.1 * s, 0.149 * s), 'Stein', 'stone'),
  kiesel: A('brocken_', 0.07, 'stein', 1, (s) => ei(0.0385 * s, 0.029 * s, 0.0434 * s), 'Kiesel', 'pebble'),
  tuer: A('tuer_', 1, 'eiche', 0.75, (s) => kasten(0.4 * s, 1.02 * s, 0.0225 * s), 'Tür', 'door'),
  stuhl: A('stuhl_', 1, 'eiche', 0.055, (s) => lehne(0.215 * s, 0.47 * s, 0.215 * s), 'Stuhl', 'chair', { mitte: 0.42 }),
  teller: A('teller_', 1, 'ton', 0.6, (s) => walze(0.13 * s, 0.013 * s), 'Teller', 'plate'),
  kloeppel: A('kloeppel_', 1, 'metall', 0.32, (s) => walze(0.07 * s, 0.42 * s), 'Klöppel', 'clapper', { mitte: 0.42 }),
  laterne: A('handlaterne_', 1, 'metall', 0.12, (s) => walze(0.085 * s, 0.16 * s, 0.2), 'Laterne', 'lantern', { mitte: 0.42 }),
  scherben: A('scherben_', 1, 'ton', 0.4, (s) => kasten(0.12 * s, 0.012 * s, 0.12 * s), 'Scherben', 'shards'),
  ball: A('ball', 0.11, 'kork', 0.3, (s) => kugel(0.11 * s), 'Ball', 'ball'),
};
export const istArt = (a) => Object.hasOwn(ARTEN, a);
