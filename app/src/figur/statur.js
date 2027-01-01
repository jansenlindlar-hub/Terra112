// Die Statur vom Foto: Wie breit sind Taille, Hüfte und Beine im Verhältnis zur Länge des Rumpfs, verglichen mit derselben Figur ohne Zugabe?
// Das Gesicht bleibt dabei, wie es ist (form.js, leib). Ein Foto von vorn zeigt die Tiefe nicht; wie weit ein Bauch nach vorn steht, ist aus der Breite geschätzt.
import { baue } from './bauen.js';
import { punkt } from './form.js';
import { FG, FR, fachG, fachR, gruppe, lesen } from './schnitt.js';
const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), med = (L) => { const A = L.filter(Number.isFinite).sort((a, b) => a - b); return A.length ? A[A.length >> 1] : null; };
const fuell = (A) => { for (let r = 0; r < 40; r++) { const Z = A.slice(); let leer = 0; for (let i = 0; i < A.length; i++) if (!Z[i]) { A[i] = Math.max(Z[i - 1] || 0, Z[i + 1] || 0); leer++; } if (!leer) break; } const Z = A.slice(); for (let i = 1; i < A.length - 1; i++) A[i] = (Z[i - 1] + 2 * Z[i] + Z[i + 1]) / 4; return A; };
/** Halbe Breiten der bekleideten Figur, geteilt durch die Länge von den Schultern zur Hüfte */
function breiten(G, form) {
  const { v, E, ix } = baue(G, { form }, { nurKoerper: true }), { P, J, W, art } = v, gr = G.meta.namen.map(gruppe), J3 = (k) => punkt(G, E, ix[`Bip01_${k}`]), a = J3('L_UpperArm'), b = J3('R_UpperArm'), h = J3('L_Thigh'), g = J3('R_Thigh'), kn = J3('L_Calf'), cx = (a[0] + b[0]) / 2, ys = (a[1] + b[1]) / 2, ho = ys - (h[1] + g[1]) / 2, l = Math.hypot(kn[0] - h[0], kn[1] - h[1]), u = [(kn[0] - h[0]) / l, (kn[1] - h[1]) / l], R = new Float64Array(FR), O = new Float64Array(FG), I = new Float64Array(FG);
  for (let i = 0; i < P.length / 3; i++) { if (art[i] !== 2 && art[i] !== 3) continue; let r = 0, o = 0; for (let j = 0; j < 4; j++) { const q = gr[J[i * 4 + j]]; if (q === 'r') r += W[i * 4 + j]; else if (q === 'osL') o += W[i * 4 + j]; } const x = P[i * 3], y = P[i * 3 + 1]; if (r > 0.55) { const f = Math.round(fachR((ys - y) / ho)); if (f >= 0 && f < FR) R[f] = Math.max(R[f], Math.abs(x - cx) / ho); } if (o > 0.6) { const X = x - h[0], Y = y - h[1], f = Math.round(fachG((X * u[0] + Y * u[1]) / l)), q = (-X * u[1] + Y * u[0]) / ho; if (f >= 0 && f < FG) { O[f] = Math.max(O[f], q); I[f] = Math.min(I[f], q); } } }
  for (let f = 0; f < FG; f++) O[f] -= I[f]; return { R: fuell(R), O: fuell(O) };
}
/**
 * @param foto { rumpf(t): halbe Breite oder 0, bein(t): ganze Breite eines Beins oder 0 }, beide geteilt durch die Länge des Rumpfs
 * Geeicht an Figuren mit bekannter Statur: Der Umriss aus dem Foto liegt je Seite rund 0,02 zu eng, ein Bauch der Stärke 1 macht die Taille 0,093 breiter.
 * Ein Bauch zählt nur, wenn die Taille auch gegenüber der Hüfte breit ist; eine offene Jacke hängt dagegen nach unten hin weiter.
 */
export function statur(G, form, foto, { genau = false } = {}) {
  const A = breiten(G, { ...form, leib: null }), mittel = (art, T) => { const L = T.map(foto[art]).filter(Boolean); return L.length > T.length * 0.4 ? med(L) : null; }, soll = (k, T, f) => T.reduce((a, t) => a + lesen(A[k], f(t)), 0) / T.length, TT = [0.6, 0.65, 0.7, 0.75, 0.8], TH = [0.86, 0.9, 0.94], TB = [0.55, 0.6, 0.65, 0.7, 0.75, 0.8], t = mittel('rumpf', TT), h = mittel('rumpf', TH), b = mittel('bein', TB); if (t === null || h === null) return null;
  const weit = t + (genau ? 0.004 : 0.02) /* der Farbvergleich trifft die Kante, der Umriss liegt innen */ - soll('R', TT, fachR), bauch = klemm(Math.min((weit - 0.008) / 0.085, (t - h + 0.026) / 0.034), 0, 1.5), x = (weit - 0.093 * bauch) / 0.03, y = b === null ? x * 0.6 : (b + 0.066 - soll('O', TB, fachG)) / 0.03, gewicht = x > 0 && y > 0 ? Math.min(x, y, 1.4) : x < 0 && y < 0 ? Math.max(x, y, -0.8) : 0, rund = (q) => Math.round(q * 100) / 100;
  return { leib: { gewicht: Math.abs(gewicht) < 0.12 ? 0 : rund(gewicht), bauch: bauch < 0.12 ? 0 : rund(bauch) }, mass: [t, h, b].map((q) => q && Math.round(q * 1e3)) };
}
