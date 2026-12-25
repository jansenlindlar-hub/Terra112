// Der Grund eines besonderen Ortes (architekt.js): Ein Programm sagt für jede Stelle, wie hoch der Boden liegt, wie er gefärbt
// ist und wo das Muster verläuft. Das Muster ist ein Feld mit Vorzeichen: Wo es über null liegt, ist Muster. So bleiben
// seine Kanten in der App aus jeder Nähe scharf, auch wenn nur eine kleine Karte davon gespeichert ist.

import { makeSig, Machine } from '../lang.js';

const u01 = (n) => ({ n, lo: 0, hi: 1 }), pm = (n) => ({ n, lo: -1, hi: 1 });
export const GRUND = makeSig({
  name: 'grund',
  in: [u01('r'), pm('w'), u01('a'), pm('c'), pm('s'), pm('n'), pm('f')],                         // Abstand zur Mitte, Ort im Sektor (0 Mitte, ±1 Naht), Drehung im Sektor 0…1, Himmelsrichtung, grobes und feines Rauschen
  out: [pm('hoch'), { n: 'muster', lo: -0.5, hi: 0.5 }, pm('ton'), pm('hell'), pm('satt')],
});
/** Womit ein Gelände beginnen kann; danach entwickelt es sich */
export const GELAENDE = {
  platz: 'hoch = 0.08 * (1 - r)\nmuster = max(0.06 - abs(fract(r * 5) - 0.5), 0.05 - abs(w) * r * 0.6)\nton = 0.1 * n\nhell = 0.12 * f\nsatt = 0',
  terrassen: 'k = (1 - r) * 4\nhoch = 0.24 * (floor(k) + smooth(0.62, 0.95, fract(k)))\nmuster = max(0.045 - abs(fract(k) - 0.3), 0.03 - abs(w) * r)\nton = 0.06 * n\nhell = 0.1 * f + 0.15 * (1 - r)\nsatt = 0',
  schale: 'hoch = 0 - 0.8 * (1 - r * r) * smooth(1, 0.5, r)\nmuster = 0.32 * (0.42 + 0.3 * sin(w * 1.5708 + 1.5708) - r) * (r - 0.12) * 4\nton = 0.1 * n\nhell = 0.15 * r + 0.08 * f\nsatt = 0',
  huegel: 'hoch = exp(0 - 5 * r * r) * 0.9\nmuster = 0.09 - abs(fract(a + r * 2) - 0.5)\nton = 0.12 * n\nhell = 0.1 * f\nsatt = 0.1',
  blaetter: 'b = 0.5 + 0.38 * sin(w * 1.5708 + 1.5708)\nhoch = 0.2 * smooth(0.06, 0 - 0.06, r - b)\nmuster = max(0.022 - abs(r - b), 0.02 - abs(r - b * 0.62))\nton = 0.2 * smooth(0, 0.3, b - r)\nhell = 0.08 * f\nsatt = 0.1',
  spirale: 'q = fract(a + r * 1.6)\nhoch = 0.35 * (1 - r) + 0.07 * sin(q * 6.2832)\nmuster = 0.12 - abs(q - 0.5)\nton = 0.1 * n\nhell = 0.1 * f\nsatt = 0',
  wellen: 'hoch = 0.4 * sin(r * 15) * (1 - r) * smooth(0.05, 0.3, r)\nmuster = 0.2 * sin(r * 26 + 2 * w * w * 3)\nton = 0.25 * sin(r * 9)\nhell = 0.1 * f\nsatt = 0.15',
  krater: 'hoch = exp(0 - 36 * (r - 0.66) * (r - 0.66)) - 0.45 * exp(0 - 7 * r * r)\nmuster = 0.05 - abs(n * 0.7 + 0.35 * f)\nton = 0.08 * n\nhell = 0.2 * (r - 0.5) + 0.12 * f\nsatt = 0',
  risse: 'hoch = 0.25 * n * r\nmuster = 0.03 + 0.05 * (1 - r) - abs(n * 0.6 + 0.3 * sin(r * 11 + 3 * w))\nton = 0.05 * f\nhell = 0.15 * f\nsatt = 0',
};

const vm = new Machine(), I = new Float64Array(7), O = new Float64Array(5), TAU = 6.283185307;
/** Weiches Rauschen −1 … 1 aus drei Wellen – überall dasselbe, ohne Tabelle */
export const rauschen = (x, z) => 0.5 * Math.sin(x * 0.071 + 1.3 * Math.sin(z * 0.053 + 1.7)) + 0.32 * Math.sin(z * 0.117 - 1.1 * Math.sin(x * 0.091 + 0.6)) + 0.18 * Math.sin((x + z) * 0.193 + 2.1 * Math.sin((x - z) * 0.067));
/**
 * Rechnet den Grund an einer Stelle aus. @param {object} p Programm (muss in vm liegen: vorher bereit(p)), S: Sektoren, R: Radius in Metern
 * @returns {Float64Array} [Höhe −1…1, Muster, Ton, Helligkeit, Sättigung] – wird beim nächsten Aufruf überschrieben
 */
export function boden(x, z, R, S) {
  const l = Math.sqrt(x * x + z * z), r = l / R, w = Math.atan2(x, z) / TAU + 1, q = (w * S) % 1; I[0] = r < 1 ? r : 1; I[1] = (q < 0.5 ? q : 1 - q) * 4 - 1; I[1] = -I[1]; I[2] = q; I[3] = l > 1e-6 ? x / l : 0; I[4] = l > 1e-6 ? z / l : 1; I[5] = rauschen(x, z); I[6] = rauschen(z * 4.3 + 31, x * 4.3 - 17); vm.run(I, null, O); return O;
}
export const bereit = (p) => { vm.load(p); };
