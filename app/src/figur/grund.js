// Die Grundfigur: ein vorbereiteter Mensch mit Skelett, Fingern, Augenlidern, Zähnen und Zunge, dazu Regler für Form und Mimik (packs/figur, gebaut mit tools/figur/packen.py).
// Aus ihr entsteht jede Figur. Form gehört zur Person, Mimik zur Bewegung; beides bleibt getrennt.
import { datei } from '../pakete/pakete.js';
const ART = { f32: Float32Array, u16: Uint16Array, i16: Int16Array, u8: Uint8Array, i8: Int8Array, u32: Uint32Array };
/** @returns {{ meta, f(name): TypedArray }} */
export function oeffne(meta, puffer) { const M = new Map(), G = { meta, f(n) { let a = M.get(n); if (!a) { const v = meta.felder[n]; if (!v) throw new Error(`In der Grundfigur fehlt ${n}`); M.set(n, (a = new ART[v.typ](puffer, v.ab, v.n))); } return a; } }; spreize(G, M); return G; }
/** Das Gesicht bekommt den größten Teil des Kopfbilds, der Hinterkopf den kleinsten: gleiche Dateigröße, anderthalbfache Schärfe dort, wo man hinsieht */
function spreize(G, M) { const { f } = G, U = Float32Array.from(f('kopf.uv')), I = f('kopf.i'), W = f('kopf.w'), E = f('punkte'), m = U.length / 2; let zx = -Infinity, uc = 0.5, lo = 1, hi = 0; for (let i = 0; i < m; i++) { if (U[i * 2 + 1] > 0.9) continue; let z = 0; for (let j = 0; j < 4; j++) z += E[I[i * 4 + j] * 3 + 2] * W[i * 4 + j]; if (z > zx) { zx = z; uc = U[i * 2]; } lo = Math.min(lo, U[i * 2]); hi = Math.max(hi, U[i * 2]); } for (let i = 0; i < m; i++) { if (U[i * 2 + 1] > 0.9) continue; const d = U[i * 2] - uc, s = Math.abs(d) / (d < 0 ? uc - lo : hi - uc); U[i * 2] = 0.5 + Math.sign(d) * 0.488 * s * (1.72 - 0.72 * s); } M.set('kopf.uv', U); }
let geladen = null;
export const lade = () => (geladen ||= (async () => { const [a, b] = await Promise.all(['grund.json', 'grund.bin'].map((n) => datei('figur', n))); return oeffne(JSON.parse(new TextDecoder().decode(a)), b); })().catch((e) => { geladen = null; throw e; }));
