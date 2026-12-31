// Der Farbklang einer Welt.
//
// Die Farbe seines Bodens schreibt GENESIS selbst, als Programm – und sie darf alles sein. Auf einem Blatt ist ein kräftiger
// Ton schön; über eine ganze Landschaft gezogen wird daraus eine Fläche, an der sich das Auge müde sieht. In der Natur trägt
// ein Land selten einen einzigen Ton: Wiesen sind ruhig, der Stein ist leise, und was leuchtet, sind Blüten – hier ein Teppich,
// dort nur ein Hauch.
//
// Also wird sein Programm befragt, was es sagen will: Welcher Ton herrscht vor, wohin schwankt er, wie bunt ist er? Daraus
// entsteht ein Klang aus zehn Farben. Sein Ton wird zur Blüte, sein zweiter Ton zum zweiten Teppich; die Wiesen rücken ein
// Stück auf ihn zu oder suchen sich einen Ton, der zu ihm passt; Fels, Sand und Erde nehmen einen Hauch davon an. Sein Muster
// bleibt: Es entscheidet weiter, wo welcher Teppich liegt und wo es heller und dunkler wird (boden.js).
//
// Jede Welt klingt dadurch anders, und keine schreit.

import { oklab, oklch } from '../../evolve/color.js';

const TAU = 6.283185307, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), misch = (a, b, t) => a + (b - a) * t, ganz = (x) => ((x % 1) + 1) % 1;
/** Kürzester Weg von Ton a zu Ton b (in Umdrehungen, −0,5…0,5) */
export const weg = (a, b) => { const d = b - a; return d - Math.round(d); };
export const tonMisch = (a, b, t) => ganz(a + weg(a, b) * t);
/** Plätze im Klang */
export const K = { tief: 0, wiese: 1, duerr: 2, bluete: 3, bluete2: 4, fels: 5, kluft: 6, sand: 7, erde: 8, hoehe: 9 };
export const NATUR = 0.352;                                                                  // Ton gewöhnlichen Grases (OKLCH, in Umdrehungen)

const merk = new WeakMap(), lab = [0, 0, 0], rgb = [0, 0, 0];
/** Der mittlere Ton einer Auswahl von Proben, gewichtet nach Buntheit; null, wenn sie grau sind */
function ton(L) { let a = 0, b = 0, c = 0; for (const p of L) { a += p.a; b += p.b; c += Math.hypot(p.a, p.b); } if (!L.length || c / L.length < 0.012) return null; if (Math.hypot(a, b) > 0.4 * c) return ganz(Math.atan2(b, a) / TAU); const H = new Float64Array(24); for (const p of L) { const k = ganz(Math.atan2(p.b, p.a) / TAU) * 24, w = Math.hypot(p.a, p.b); for (let i = -2; i <= 2; i++) H[(Math.floor(k) + i + 24) % 24] += w * (3 - Math.abs(i)); } return (H.indexOf(Math.max(...H)) + 0.5) / 24; }

/** @param {object} snap Schnappschuss der Welt @returns {{ ton, ton2, gras, satt, F: Float32Array(30), mitte: number[3], achse: number[3] }} Farben linear */
export function farbklang(snap) {
  let q = merk.get(snap); if (q) return q; const land = snap.land, js = snap.boden.js, P = [], sea = land.sea || 0;
  for (let i = 0; js && i < 900 && P.length < 420; i++) { const w = i * 2.399963, r = 60 + 3400 * Math.sqrt(i / 900), x = Math.cos(w) * r, z = Math.sin(w) * r, y = land.js(x, z) - sea; if (y < 2) continue; const s = Math.hypot(land.js(x + 6, z) - sea - y, land.js(x, z + 6) - sea - y) / 6; js(x, z, y, s, land.feucht(y, s), rgb); oklab(rgb[0], rgb[1], rgb[2], lab); P.push({ r: Math.sqrt(rgb[0]), g: Math.sqrt(rgb[1]), bl: Math.sqrt(rgb[2]), L: lab[0], a: lab[1], b: lab[2] }); }
  // Hauptachse: Entlang welcher Farbe schwankt sein Boden? (in Wurzelfarben, wie im Shader)
  const n = P.length || 1, m = [0, 0, 0], C = [0, 0, 0, 0, 0, 0]; for (const p of P) { m[0] += p.r / n; m[1] += p.g / n; m[2] += p.bl / n; } for (const p of P) { const a = p.r - m[0], b = p.g - m[1], c = p.bl - m[2]; C[0] += a * a / n; C[1] += a * b / n; C[2] += a * c / n; C[3] += b * b / n; C[4] += b * c / n; C[5] += c * c / n; }
  let v = [0.6, 0.55, 0.58], e = 0; for (let i = 0; i < 24; i++) { const w = [C[0] * v[0] + C[1] * v[1] + C[2] * v[2], C[1] * v[0] + C[3] * v[1] + C[4] * v[2], C[2] * v[0] + C[4] * v[1] + C[5] * v[2]]; e = Math.hypot(...w); if (e < 1e-9) break; v = w.map((x) => x / e); }
  const streu = Math.sqrt(e), t = (p) => ((p.r - m[0]) * v[0] + (p.g - m[1]) * v[1] + (p.bl - m[2]) * v[2]) / (1.7 * streu + 0.02), bunt = P.reduce((s, p) => s + Math.hypot(p.a, p.b), 0) / n, eigen = ganz((snap.seed || 7) * 0.61803 + 0.13);
  const h = ton(P) ?? misch(0.82, 1.16, eigen), d = weg(NATUR, h), satt = klemm(bunt / 0.11, 0, 1.25);
  // Die Wiese folgt seinem Ton, wo er nah am Grün liegt, und weicht ihm sonst zur Seite aus: Violettes Land bekommt goldenes Gras, blaues türkisfarbenes
  const gras = ganz(NATUR + d * Math.exp(-((d / 0.2) ** 2)) * 0.9 + (0.004 + 0.02 * eigen) * Math.sign(d) * klemm(Math.abs(d) / 0.12, 0, 1));
  let b1 = ton(P.filter((p) => t(p) > 0.35)) ?? h, b2 = ton(P.filter((p) => t(p) < -0.35)) ?? ganz(h + 0.07); if (Math.abs(weg(gras, b1)) < 0.1) b1 = ganz(gras + 0.5 + 0.1 * (eigen - 0.5)); if (Math.abs(weg(gras, b2)) < 0.15) b2 = ganz(gras - 0.115 - 0.05 * eigen); if (Math.abs(weg(b1, b2)) < 0.045) b2 = ganz(b1 + (weg(b1, 0.1) > 0 ? 0.075 : -0.075));
  const F = new Float32Array(30), setz = (i, L, c, x) => oklch(L, c, ganz(x), F, i * 3), stein = tonMisch(0.16, h, 0.35);
  setz(K.tief, 0.44, 0.088, gras + 0.03); setz(K.wiese, 0.645, 0.122 + 0.012 * satt, gras - 0.004); setz(K.duerr, 0.755, 0.1, tonMisch(gras, 0.255, 0.5)); setz(K.bluete, 0.64, 0.105 + 0.045 * satt, b1); setz(K.bluete2, 0.755, 0.085 + 0.035 * satt, b2);
  setz(K.fels, 0.635, 0.022, stein); setz(K.kluft, 0.35, 0.026, stein + 0.02); setz(K.sand, 0.86, 0.054, tonMisch(0.215, h, 0.14)); setz(K.erde, 0.37, 0.046, tonMisch(0.15, h, 0.16)); setz(K.hoehe, 0.61, 0.055, tonMisch(gras, h, 0.42));
  // Eine erschaffene Welt bringt ihre zehn Farben selbst mit (schoepfung/welten.js): [Helligkeit, Buntheit, Ton] in der Reihenfolge von K
  const E = snap.farben; if (E) E.forEach((c, i) => setz(i, c[0], c[1], c[2]));
  q = { ton: E ? E[K.wiese][2] : h, ton2: E ? E[K.bluete2][2] : b2, bluete: E ? E[K.bluete][2] : b1, gras: E ? E[K.wiese][2] : gras, satt, F, mitte: m, achse: v.map((x) => x / (1.7 * streu + 0.02)), P }; merk.set(snap, q); return q;
}

/** Eine der zehn Farben: [r, g, b] linear */
export const klangfarbe = (q, i) => [q.F[i * 3], q.F[i * 3 + 1], q.F[i * 3 + 2]];

/**
 * Stimmt die Farben eines Netzes auf die Welt ein: Farbtöne rücken auf den nächsten Ton des Klangs zu, Grelles wird leiser, und
 * was fast schwarz ist, bekommt so viel Licht, dass man die Form sieht. Wer leuchtet, darf bunter bleiben.
 * @param {Uint8Array} c Farben je Ecke (linear), zieh 0…1, stimmung 0…2 der Art, haus: Mauern sind nie dunkler als mittleres Holz, himmel: Riesen
 * am Himmel sind hell wie Segel
 */
export function einstimmen(c, q, { zieh = 0.5, stimmung = 0, glut = 0, haus = false, himmel = false } = {}) {
  const out = new Uint8Array(c.length), T = [q.gras, q.bluete, q.ton2, 0.17], o = [0, 0, 0], grau = stimmung === 1 ? 0.8 : 0.17; let Lm = 0; for (let i = 0; i < c.length; i += 3) { oklab(c[i] / 255, c[i + 1] / 255, c[i + 2] / 255, lab); Lm += lab[0] / (c.length / 3); }
  // Das ganze Ding rückt in eine Helligkeit, in der man Form und Farbe sieht; was daran heller und dunkler ist, bleibt. Unheimliches ist dunkel, aber nie schwarz
  const u = klemm((Lm - 0.22) / 0.63, 0, 1), ziel = (himmel ? 0.7 : haus ? 0.56 : stimmung === 1 ? 0.5 : 0.54) + (himmel ? 0.14 : haus ? 0.22 : 0.27) * u * u * (3 - 2 * u);
  for (let i = 0; i < c.length; i += 3) {
    oklab(c[i] / 255, c[i + 1] / 255, c[i + 2] / 255, lab); let L = lab[0], C = Math.hypot(lab[1], lab[2]), h = C > 0.006 ? ganz(Math.atan2(lab[2], lab[1]) / TAU) : L < 0.5 ? grau : q.ton2, b = 0, bd = 9; for (const x of T) { const d = weg(h, x); if (Math.abs(d) < bd) { bd = Math.abs(d); b = d; } }
    h = ganz(h + b * zieh); L = ziel + (L - Lm) * (himmel ? 0.5 : haus ? 0.62 : 0.85); const Cm = (0.125 + 0.05 * glut) * (stimmung === 1 ? 0.8 : 1); C = Cm * (1 - Math.exp(-(C + 0.018) / Cm)); oklch(klemm(L, himmel ? 0.5 : 0.31, 0.94), C, h, o); out[i] = Math.round(o[0] * 255); out[i + 1] = Math.round(o[1] * 255); out[i + 2] = Math.round(o[2] * 255);
  } return out;
}
