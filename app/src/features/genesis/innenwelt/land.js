// Das Land in einer Innenwelt. Es kommt aus denselben Zügen wie jede Welt von GENESIS, wird hier aber für die Halle zurechtgelegt: sanfte Hügel statt Berge, zum Rand hin eben,
// unter dem Deck ganz flach, wo gewünscht mit Seen. Prozessor (Gehen, Bewuchs) und Grafikkarte (Wasser) rechnen dieselbe Formel.

import { GEFAESS } from './gefaesse.js';
import { deckplan, huelle, innen } from './plan.js';
import { ZUG } from '../schoepfung/welten_wissen.js';

const glatt = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, g = (x) => { const s = String(Math.round(x * 1e4) / 1e4); return /[.e]/.test(s) ? s : `${s}.0`; };

/** Maße dieser Innenwelt: Hülle H, Deck D (oder null), dz: Stelle des Hallentors, y: Höhe des Decks, Ankunft an */
export function masse(W) {
  if (W._innen) return W._innen; const I = W.innen, G = GEFAESS[I.art] || GEFAESS.ding, see0 = W.a.some((k) => ZUG[k]?.meer !== undefined && ZUG[k]?.meer !== null), H = I.offen ? { art: 'offen', s: W.s, form: 'kuppel', rx: see0 ? 150 : 135, rz: see0 ? 150 : 135, h: 900, unsichtbar: 1, fenster: null, licht: '#ffe2b0' } : huelle(I.art, W.s, I), D = G.raeume && !I.offen ? deckplan(I.art, W.s, I.raeume || []) : null, see = see0, y = see ? 2.4 : 7, dz = D ? H.rz - D.vorn - 5.5 : 0; W._innen = { H, D, dz, y, see, offen: I.offen ? 1 : 0, zAn: H.rz * (I.offen ? (see ? 0.62 : 0.74) : 0.8), hub: I.hub ?? (I.offen ? (see ? 8.5 : 11) : see ? 4.2 : 5.2) }; return W._innen;
}
/** Die Formel. y0: Höhe des Landes, wie die Züge es formen, m: Höhe dort in der Mitte */
export function innenland(W, mitte) {
  const M = masse(W), { H, D, dz, y } = M, A = M.hub, tief = M.see ? -1.7 : -0.3, S = M.offen ? 60 : 26, bx = D ? D.breite + 1.6 : 0, z0 = D ? dz - 1.5 : 1e6, z1 = D ? dz + D.vorn + 1.5 : 1e6; if (!H) return null;
  if (M.offen) return offenes(M, mitte, A, S);
  const js = (x, z, h) => { const e = glatt(0.02, 0.3, innen(H, x, z)); let v = y + (tief + A * Math.tanh((h - mitte) / S)) * e; if (D) { const q = Math.hypot(Math.max(Math.abs(x) - bx, 0), Math.max(z0 - z, z - z1, 0)); v = y - 0.62 + (v - y + 0.62) * glatt(1, 15, q); } return v; };
  const rand = H.form === 'tonne' ? `float t = min(1.0, abs(p.y) / ${g(H.rz)}), q = pow(max(0.0, 1.0 - t * t * t * t), 0.25), r = q <= 0.0 ? -1.0 : 1.0 - max(abs(p.x) / (${g(H.rx)} * q), abs(p.y) / ${g(H.rz)});` : `float r = 1.0 - length(vec2(p.x / ${g(H.rx)}, p.y / ${g(H.rz)}));`;
  const glsl = `float gLand(vec2 p) { ${rand} float e = smoothstep(0.02, 0.3, r), v = ${g(y)} + (${g(tief)} + ${g(A)} * tanh((gLandF(p) - ${g(mitte)}) / ${g(S)})) * e; ${D ? `float d = length(vec2(max(abs(p.x) - ${g(bx)}, 0.0), max(max(${g(z0)} - p.y, p.y - ${g(z1)}), 0.0))); v = ${g(y - 0.62)} + (v - ${g(y - 0.62)}) * smoothstep(1.0, 15.0, d);` : ''} return v; }`; return { js, glsl };
}
/** Unter freiem Himmel: eine Insel im Meer oder ein Tal, das zum Rand hin in die Berge übergeht. Am Rand steht unsichtbar die Grenze (plan.js · halteDrin) */
function offenes(M, mitte, A, S) {
  const { H, y, see } = M, R = H.rx, aus = see ? -11 : 0, tief = see ? 1.6 : 0, a0 = see ? 0.02 : -0.15, a1 = see ? 0.5 : 0.25, Au = Math.min(A, y - 1.8); // Senken bleiben über dem Wasser: Niemand soll beim Ankommen in einem Tümpel stehen, wo keiner gewünscht war
  const js = (x, z, h) => { const r = 1 - Math.hypot(x, z) / R, e = glatt(a0, a1, r), v = y + tief + (see ? A * (0.5 + 0.5 * Math.tanh((h - mitte) / S)) : (h < mitte ? Au : A) * Math.tanh((h - mitte) / S)), w = see ? aus : y + (h - mitte) * 0.55 + 7; return w + (v - w) * e; };
  return { js, glsl: `float gLand(vec2 p) { float r = 1.0 - length(p) / ${g(R)}, e = smoothstep(${g(a0)}, ${g(a1)}, r), h = gLandF(p) - ${g(mitte)}, v = ${g(y + tief)} + ${see ? `${g(A)} * (0.5 + 0.5 * tanh(h / ${g(S)}))` : `(h < 0.0 ? ${g(Au)} : ${g(A)}) * tanh(h / ${g(S)})`}, w = ${see ? g(aus) : `${g(y + 7)} + h * 0.55`}; return w + (v - w) * e; }` };
}
/** Steht hier das Deck (mit Rand)? */
export const imDeck = (M, x, z, rand = 0) => !!M.D && Math.abs(x) < M.D.breite + 0.4 + rand && z > M.dz - 2.4 - rand && z < M.dz + M.D.vorn + 0.6 + rand;
