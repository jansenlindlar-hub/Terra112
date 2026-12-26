// Die Strömung unter Wasser, für alles dieselbe: Tang, Seegras, weiche Korallen, die Fetzen am Mast eines Wracks, Schwebeteilchen, Quallen.
//
// Zwei Bewegungen überlagern sich. Die Dünung schiebt das Wasser hin und her, oben kräftig, in der Tiefe kaum noch; was festgewachsen ist, neigt sich mit
// ihr, was lose schwebt, wird mitgenommen. Und ein langsamer Zug trägt alles Lose in eine Richtung, die sich über Minuten dreht. Weil jeder dieselbe
// Funktion fragt, wiegt sich eine ganze Wiese in Bögen, und das Plankton darüber geht mit.
//
// STROM_GLSL gehört in den Schattierer, die Uniforms kommen mit denen der Atmosphäre (atmo). duenung() ist der Zwilling für den Prozessor.

import { atmo } from './atmosphere.js';

/** terraDuenung: Versatz des Wassers an einer Stelle [m, waagrecht] · uStrom: Weg des Zugs bis jetzt x, z [m], Stärke der Dünung, Wasserspiegel [m] */
export const STROM_GLSL = /* glsl */ `
#ifndef TERRA_STROM
#define TERRA_STROM
uniform vec4 uStrom; uniform float uStromT;
vec2 terraDuenung(vec3 p) {
  float k = uStrom.z * (0.3 + 0.7 * exp(-max(uStrom.w - p.y, 0.0) * 0.07)), a = dot(p.xz, vec2(0.11, 0.07));
  return k * (vec2(0.85, 0.5) * sin(uStromT * 0.9 - a) + vec2(-0.16, 0.27) * sin(uStromT * 1.63 - dot(p.xz, vec2(-0.21, 0.33)) + p.y * 0.5) + vec2(0.22, 0.1));
}
#endif
`;
/** Zug der Strömung gerade jetzt [m/s] */
export const zug = { x: 0, z: 0 };
export function duenung(x, y, z, out) { const S = atmo.uStrom.value, t = atmo.uStromT.value, k = S.z * (0.3 + 0.7 * Math.exp(-Math.max(S.w - y, 0) * 0.07)), a = Math.sin(t * 0.9 - x * 0.11 - z * 0.07), b = Math.sin(t * 1.63 + x * 0.21 - z * 0.33 + y * 0.5); out[0] = k * (0.85 * a - 0.16 * b + 0.22); out[1] = k * (0.5 * a + 0.27 * b + 0.1); return out; }

/** Einmal je Bild (world/dive.js). wind: Stärke über dem Wasser, spiegel: Höhe der Oberfläche oder NaN */
export function stroeme(dt, wind, spiegel) {
  const S = atmo.uStrom.value, t = (atmo.uStromT.value += dt), w = 0.7 + 0.9 * Math.sin(t * 0.011) + 0.35 * Math.sin(t * 0.037), v = 0.06 + 0.05 * Math.sin(t * 0.023 + 1); zug.x = Math.sin(w) * v; zug.z = Math.cos(w) * v;
  S.x += zug.x * dt; S.y += zug.z * dt; S.z += (0.75 + 0.3 * Math.min(2, wind) - S.z) * (1 - Math.exp(-dt * 0.3)); if (Number.isFinite(spiegel)) S.w = spiegel;
}
