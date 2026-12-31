// Die alte Muschel der Fischerin. Eine einzige Formel, in Millimetern: Von weitem ist sie eine Schale auf dem Tisch, aus der Nähe ein Land mit Rippen, Jahresringen und einer Schlucht.
//
//   Lage       Ursprung mitten in der Kerbe an der Oberfläche, y zeigt aus der Muschel heraus, +z zum Rand
//   Gitter     Drei ineinandergesetzte Felder: innen 0,14, dann 0,5, außen 1,7. Begangen werden genau die gezeichneten Dreiecke
//
// Rein aus Zahlen (läuft auch in Node: tools/test/kerbe.test.mjs); die Netze baut kerbe.js.

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), glatt = (a, b, x) => { const q = klemm((x - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); };
const wurf = (i, j) => { let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
/** Weiches Rauschen 0…1 */
export const rausch = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), p = wurf(i, j), q = wurf(i + 1, j), r = wurf(i, j + 1), s = wurf(i + 1, j + 1); return p + (q - p) * a + (r - p) * b + (p - q - r + s) * a * b; };

/** Halbachsen des Umrisses, Dicke, Länge und Tiefe der Kerbe */
export const MASS = { a: 104, b: 95, hoch: 40, dick: 17, kerbe: { lang: 17, unten: 1.75, oben: 3.7, tief: 6.8 } };
/** Mitte der Schlucht: Sie schlängelt sich */
export const mitte = (z) => 1.1 * Math.sin(z * 0.21) + 0.35 * Math.sin(z * 0.63 + 1.3);
/** 1 mitten auf der Muschel, 0 am Rand */
export const rand = (x, z) => 1 - Math.sqrt((x / MASS.a) ** 2 + ((z + 6) / MASS.b) ** 2);

/** Wachstumslinien quer über den Grund der Schlucht: nur Farbe, unten hell und oben dunkel wie eine echte Furche. [z, Breite, Kraft] */
export const LINIEN = [[-8.75, 0.24, 0.84], [-6.15, 0.3, 0.86], [-1.15, 0.26, 0.85]];
/** Ein wirklicher Riss: für jemanden von einem halben Millimeter ein Graben, für dich eine Rille. Bei steg liegt eine schmale Brücke */
export const RISS = { z: 4.55, b: 0.3, t: 0.78, steg: 0.95, breit: 0.62 };
/** So viel heller oder dunkler malen die Linien den Grund (1: gar nicht) */
export function linie(x, z, L = LINIEN) { let f = 1; for (const [z0, w, k] of L) { const d = z - z0 - 0.05 * Math.sin(x * 3.1) - 0.02 * Math.sin(x * 11), u = d < 0 ? d / (0.16 * w) : d / w; f *= 1 - k * Math.exp(-u * u) + 0.3 * k * Math.exp(-(((d + 0.42 * w) / (0.3 * w)) ** 2)); } return f; }

/** Höhe der Außenseite über dem Ursprung [mm] */
export const hoehe = (x, z) => hoeheMit(x, z, RISS, null);
/** Dieselbe Muschel mit anderem Riss (null: keiner) und mit wirklichen Rillen quer über den Grund: [z, Breite, Tiefe] je Rille */
export function hoeheMit(x, z, riss, rillen) {
  const K = MASS.kerbe, dom = -MASS.hoch * (((x / MASS.a) ** 2 + ((z + 6) / MASS.b) ** 2) ** 1.15 - 0.0014), fx = x, fz = z + 128, w = Math.atan2(fx, fz), l = Math.hypot(fx, fz), rippe = 1.15 * (Math.abs(Math.sin(w * 38)) ** 1.4 - 0.55) * glatt(24, 90, l), ring = (l + 1.6 * rausch(x * 0.09, z * 0.09)) / 2.6, stufe = 0.24 * (1 - (ring - Math.floor(ring)) ** 3) + 0.12 * Math.sin((l / 11) * 6.283);
  let y = dom + rippe + stufe + 0.3 * (rausch(x * 0.42 + 7, z * 0.42) - 0.5) + 0.11 * (rausch(x * 1.5, z * 1.5 + 3) - 0.5) + 0.05 * (rausch(x * 5, z * 5) - 0.5);
  // Die Kerbe: Wände mit Absätzen, an beiden Enden ein Weg hinaus
  const ende = Math.abs(z) / K.lang, da = ende < 1.35 ? 1 : 0; if (da) {
    const q = Math.abs(x - mitte(z)) + 0.55 * (rausch(x * 0.7 + 20, z * 0.7) - 0.5), t = 1 - glatt(0.62, 1.32, ende), u = klemm((K.oben - q) / (K.oben - K.unten), 0, 1), lagen = 5, s = u * lagen, f = Math.floor(s), wand = (f + glatt(0.25, 0.8, s - f)) / lagen; if (u > 0) { const grund = K.tief * t * (0.94 + 0.12 * rausch(z * 0.3 + 40, 2)), boden = dom + stufe * 0.2 - grund + (0.16 * (rausch(x * 1.1 + 4, z * 1.1) - 0.5) + 0.05 * (rausch(x * 4.1, z * 4.1) - 0.5)) * (0.3 + 0.7 * glatt(0.7, 1.6, q)); y = y + (boden - y) * (t > 0.02 ? Math.max(wand * wand * (3 - 2 * wand), 0) : 0);
      if (rillen && q < 2.3) for (const [z0, w, tiefe] of rillen) { const d = Math.abs(z - z0 - 0.05 * Math.sin(x * 3.1)); if (d < w * 0.62) y -= tiefe * (1 - glatt(0.2 * w, 0.62 * w, d)) * (1 - glatt(1.7, 2.3, q)); }
      const R = riss || { z: 1e9, b: 0 }, rz = Math.abs(z - R.z - 0.07 * Math.sin(x * 2.7)); if (rz < R.b && q < 1.7) { const tief = R.t * (1 - glatt(R.b * 0.68, R.b, rz)) * (1 - glatt(1.45, 1.7, q)), br = Math.abs(x - mitte(z) - R.steg); y -= tief * (glatt(R.breit * 0.62, R.breit, br) * 0.94 + 0.06); } }
  }
  // Am Rand steht eine Lippe: Dort endet das Land, niemand fällt hinab
  const r = rand(x, z); y += 4.2 * glatt(0.06, 0.035, r) - 22 * glatt(0.02, -0.05, r); return y;
}
/** Unterseite: glatt und hohl [mm] */
export const unter = (x, z) => { const q = (x / MASS.a) ** 2 + ((z + 6) / MASS.b) ** 2; return -MASS.hoch * q ** 1.15 - MASS.dick * Math.sqrt(Math.max(0, 1 - Math.min(1, q))) - 0.4; };

/** Ein Feld des Gitters: [x0, z0, Schritt, Spalten, Zeilen] */
export const FELDER = [[-9.1, -21, 0.14, 131, 301], [-26, -30, 0.5, 105, 121], [-113, -110, 2.5, 91, 83]];
let F = null;
/* Vom groben zum feinen: Am Rand geht jedes feine Feld stufenlos in das gröbere über. Ohne das stand an der Naht eine Kante, in der Schlucht bis zu 40 cm hoch */
const baueFelder = (H) => { const L = []; for (let k = FELDER.length - 1; k >= 0; k--) { const [x0, z0, s, n, m] = FELDER[k], h = new Float32Array(n * m), x1 = x0 + (n - 1) * s, z1 = z0 + (m - 1) * s, saum = k < FELDER.length - 1 ? 1.2 * FELDER[k + 1][2] : 0; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const x = x0 + i * s, z = z0 + j * s, r = Math.min(i, j, n - 1 - i, m - 1 - j) * s; let y = H(x, z); if (r < saum) { const g = auf(L, x, z), t = glatt(0, saum, r); y = g + (y - g) * t; } h[j * n + i] = y; } L.unshift({ x0, z0, s, n, m, h, x1, z1 }); } return L; };
export function felder() { return (F ||= baueFelder(hoehe)); }
/** Höhe auf den gezeichneten Dreiecken. Diagonale jedes Felds von (i, j) nach (i+1, j+1) */
export const boden = (x, z) => auf(felder(), x, z);
function auf(L, x, z) { for (const f of L) { if (x < f.x0 || z < f.z0 || x >= f.x1 || z >= f.z1) continue; const a = (x - f.x0) / f.s, b = (z - f.z0) / f.s, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, k = j * f.n + i, p = f.h[k], q = f.h[k + 1], r = f.h[k + f.n], t = f.h[k + f.n + 1]; return u > v ? p + (q - p) * u + (t - q) * v : p + (t - r) * u + (r - p) * v; } return -60; }

/** Was in der Schlucht liegt. Tropfen: Kugeln, in denen sich das Zimmer spiegelt; Körner: Sand; Salz: klare Würfel; Fäden: Algen quer über die Schlucht */
export const TROPFEN = [{ x: 0.75, z: -3.4, r: 1.42, w: 0.4 }, { x: -0.8, z: 9.6, r: 0.62, w: 0.5 }, { x: 5.4, z: -11, r: 0.9, w: 0.5 }];
/** Die beiden markierten Stellen: hier beginnt und endet der Weg durch die Schlucht */
export const MARKEN = [{ x: -0.35, z: -11.2 }, { x: 0.9, z: 7.4 }];
export const FAEDEN = [{ z: 2.2, r: 0.13, h: -0.25, l: 4.4 }, { z: -7.6, r: 0.09, h: 0.1, l: 4.6 }];
export const KOERNER = (() => { const L = []; for (let i = 0; i < 90; i++) { const z = -19 + 38 * wurf(i, 5), s = wurf(i, 6) < 0.6 ? 1 : 0, x = s ? mitte(z) + (wurf(i, 7) - 0.5) * 3 : (wurf(i, 7) - 0.5) * 17, r = 0.05 + 0.42 * wurf(i, 8) ** 3; if (r > 0.12 && Math.abs(z) < 16 && Math.abs(x - mitte(z)) < 0.62 + r) continue; if (MARKEN.some((m) => Math.hypot(m.x - x, m.z - z) < 0.9 + r) || TROPFEN.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + r)) continue; L.push({ x, z, r, a: 6.28 * wurf(i, 9), t: wurf(i, 10) }); } return L; })();

/**
 * Eine Muschel mit eigenen Merkmalen: Alles, was die Kerbe (kerbe.js) über ihre Form wissen will. Ohne Angaben ist es die Muschel der Fischerin.
 * @param {object} o { name, riss, rillen: [[z, Breite, Tiefe]…] in Millimetern, linien, marken, tropfen, faeden }
 */
export function form({ stoff = null, name = '', riss = RISS, rillen = null, linien = LINIEN, marken = MARKEN, tropfen = TROPFEN, faeden = FAEDEN } = {}) {
  if (!name) return { name: '', RILLEN: [], LINIEN, MARKEN, TROPFEN, FAEDEN, KOERNER, hoehe, felder, boden, mitte, rand, unter }; let L = null; const H = (x, z) => hoeheMit(x, z, riss, rillen), alle = () => (L ||= baueFelder(H)); return { name, stoff, RILLEN: rillen || [], LINIEN: linien, MARKEN: marken, TROPFEN: tropfen, FAEDEN: faeden, KOERNER: KOERNER.filter((k) => !(rillen || []).some(([z0, w]) => Math.abs(k.z - z0) < w + k.r) || k.r < 0.12), hoehe: H, felder: alle, boden: (x, z) => auf(alle(), x, z), mitte, rand, unter };
}
