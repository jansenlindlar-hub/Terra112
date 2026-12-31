// Unbekannte deutsche Wörter lesen: ein kleines Netz, das an einer halben Million Wörtern gelernt hat, welcher Buchstabe welchen Laut macht und wo die Betonung sitzt
// (tools/stimme/leser). Es rechnet hier in reinem JavaScript, wenige Millisekunden je Wort, und merkt sich, was es schon gelesen hat. Ohne die Datei gelten die Regeln in laute.js.

let N = null, geht = null; const MERK = new Map();
/** Holt das gelernte Lesen einmal. basis: Ordner der Stimmen */
import { teileHolen } from './fugen.js';
export function leserHolen(basis) { return (geht ||= fetch(new URL('lesen.bin', basis)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('fehlt')))).then(async (b) => { await teileHolen(basis); N = oeffne(b); return true; }).catch(() => { geht = null; return false; })); }
export const leserDa = () => !!N;
/** Datei → Netz. Jede Zeile hat ihren eigenen Maßstab */
export function oeffne(b) {
  const D = new DataView(b), n = D.getUint32(4, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))), ab = 8 + n, F = {}; if (J.v !== 1) throw new Error('fremde Fassung');
  for (const [k, [o, z, s]] of Object.entries(J.felder)) { const M = new Float32Array(z * s), m = new Float32Array(b, ab + o, z), q = new Int8Array(b, ab + o + z * 4, z * s); for (let i = 0; i < z; i++) for (let j = 0; j < s; j++) M[i * s + j] = q[i * s + j] * m[i]; F[k] = { M, z, s }; }
  return { F, abc: new Map([...J.abc].map((c, i) => [c, i])), K: J.klassen.map((g) => g.split('_').filter(Boolean)) };
}
const setze = (N0) => { N = N0; MERK.clear(); };
export { setze as leserSetzen };

/** aus = W · x + b; W zeilenweise je Ausgang */
function mal(W, x, b, aus, ab = 0, bis = W.z) { const { M, s } = W; for (let i = ab; i < bis; i++) { let q = b ? b.M[i] : 0; const o = i * s; for (let j = 0; j < s; j++) q += M[o + j] * x[j]; aus[i] = q; } return aus; }
const sig = (x) => 1 / (1 + Math.exp(-x));
function lauf(F, A, n, C, H, rueck) { const W = F[rueck ? 'wr' : 'wv'], b = F[rueck ? 'gr' : 'gv'], h = new Float32Array(H), x = new Float32Array(C + H), o = new Float32Array(3 * H), aus = []; for (let k = 0; k < n; k++) { const i = rueck ? n - 1 - k : k; x.set(A[i], 0); x.set(h, C); mal(W, x, b, o, 0, 2 * H); for (let j = 0; j < H; j++) x[C + j] = sig(o[H + j]) * h[j]; mal(W, x, b, o, 2 * H, 3 * H); for (let j = 0; j < H; j++) { const u = sig(o[j]); h[j] = u * h[j] + (1 - u) * Math.tanh(o[2 * H + j]); } aus[i] = h.slice(); } return aus; }

/** Ein Wort in Lautschrift, oder null, wenn das Netz fehlt oder das Wort fremde Zeichen hat */
export function lies(wort) {
  if (!N) return null; const w = wort.toLowerCase(); let p = MERK.get(w); if (p !== undefined) return p; const { F, abc, K } = N, n = w.length; if (!n || n > 40) return null; const X = []; for (const c of w) { const i = abc.get(c); if (!i) return null; X.push(i); }
  const E = F.e.s, C = F.c1.z, H = F.gv.s / 3, e = X.map((i) => F.e.M.subarray(i * E, i * E + E)), falte = (q, W, b, br) => q.map((_, i) => { const x = new Float32Array(5 * br); for (let k = 0; k < 5; k++) { const j = i + k - 2; if (j >= 0 && j < n) x.set(q[j], k * br); } const o = mal(W, x, b, new Float32Array(C)); for (let k = 0; k < C; k++) if (o[k] < 0) o[k] = 0; return o; });
  let A = falte(e, F.c1, F.b1, E); const B = falte(A, F.c2, F.b2, C); A = A.map((a, i) => a.map((v, k) => v + B[i][k])); const V = lauf(F, A, n, C, H, false), R = lauf(F, A, n, C, H, true), g = [], d = []; let bester = -1, druck = -1e9;
  for (let i = 0; i < n; i++) { const x = new Float32Array(2 * H + C); x.set(V[i], 0); x.set(R[i], H); x.set(A[i], 2 * H); const h = mal(F.h, x, F.bh, new Float32Array(F.h.z)); for (let k = 0; k < h.length; k++) if (h[k] < 0) h[k] = 0; const a = mal(F.k, h, F.bk, new Float32Array(F.k.z)), b = mal(F.d, h, F.bd, new Float32Array(F.d.z)); let m = 0; for (let k = 1; k < a.length; k++) if (a[k] > a[m]) m = k; g.push(K[m]); let q = 0; for (let k = 1; k < b.length; k++) if (b[k] > b[q]) q = k; d.push(q); const haupt = Math.max(b[1], b[3] ?? -1e9) - b[0]; if (haupt > druck && K[m].some((l) => /[aeiouyøœɐɑɔəɛɜɪʊʏ]/.test(l))) { druck = haupt; bester = i; } }
  // Genau eine Hauptbetonung: Hat das Netz keine gesetzt, bekommt sie der wahrscheinlichste Selbstlaut
  if (!d.some((q) => q === 1 || q === 3) && bester >= 0) d[bester] = 1; let o = '', haupt = 0; for (let i = 0; i < n; i++) { const L = g[i], q = d[i], wo = q > 2 ? 1 : 0; L.forEach((l, k) => { if (q && k === Math.min(wo, L.length - 1)) { const zwei = q === 2 || q === 4 || haupt; o += zwei ? 'ˌ' : 'ˈ'; if (!zwei) haupt = 1; } o += l; }); } p = o || null; if (MERK.size > 4000) MERK.clear(); MERK.set(w, p); return p;
}
