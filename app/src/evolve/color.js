// Farbe: gerechnet wird in OKLCH (Björn Ottosson, 2020) – gleiche Schritte sehen dort gleich groß aus. Ausgabe ist linear,
// wie three.js Punktfarben erwartet. Was ein Bildschirm nicht zeigen kann, verliert Buntheit, nicht Farbton.

const f = new Float64Array(3);
/** Länge eines Vektors – Math.hypot ist in den Browsern um ein Mehrfaches langsamer */
export const len = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z);

function toLin(L, a, b) {
  let l = L + 0.3963377774 * a + 0.2158037573 * b, m = L - 0.1055613458 * a - 0.0638541728 * b, s = L - 0.0894841775 * a - 1.2914855480 * b; l = l * l * l; m = m * m * m; s = s * s * s;
  f[0] = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s; f[1] = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s; f[2] = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
  return f[0] > -0.002 && f[1] > -0.002 && f[2] > -0.002 && f[0] < 1.002 && f[1] < 1.002 && f[2] < 1.002;
}

/** Helligkeit 0…1, Buntheit 0…~0.3, Farbton in Umdrehungen → lineares Rot, Grün, Blau (in out ab Stelle i). */
export function oklch(L, C, h, out, i = 0) {
  const c = Math.cos(h * 6.283185307), s = Math.sin(h * 6.283185307);
  let k = C;
  for (let n = 0; n < 7 && !toLin(L, k * c, k * s); n++) k *= 0.8;
  for (let j = 0; j < 3; j++) out[i + j] = f[j] < 0 ? 0 : f[j] > 1 ? 1 : f[j];
}

/** Lineare Farbe → [L, a, b] in OKLab. */
export function oklab(r, g, b, out) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  out[0] = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s; out[1] = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s; out[2] = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
}
