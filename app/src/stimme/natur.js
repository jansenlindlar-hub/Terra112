// Die natürliche Stimme: Supertonic 3 von Supertone (Open RAIL-M, siehe assets/library/stimme/LIZENZEN.md), für TERRA verkleinert mit tools/stimme/natur.py.
//
// Vier Netze nacheinander: wie lange der Satz dauert, was darin steht, wie der Klang fließt (aus Rauschen wird in wenigen Schritten Sprache) und daraus die Schwingung.
// Sie liest Buchstaben, keine Lautschrift; Zahlen und Abkürzungen schreibt vorher ausgeschrieben.js aus. Gerechnet wird auf dem Gerät.

export const RATE = 44100, STUECK = 512 * 6, TIEFE = 144, SPRECHER = 10;
const NETZE = ['dauer', 'text', 'fluss', 'klang'];
/** Text so, wie das Netz ihn gelernt hat: zerlegte Umlaute, einfache Zeichen, am Ende ein Satzzeichen, eingefasst von der Sprache */
export function vorbereitet(t, l = 'de') {
  let s = String(t).normalize('NFKD').replace(/[–—‑−]/g, '-').replace(/[„“”»«]/g, '"').replace(/[’‘´`‚‹›]/g, "'").replace(/[[\]|/#_→←]/g, ' ').replace(/[♥☆♡©\\]/g, '').replace(/\p{Extended_Pictographic}/gu, '').replace(/ +([,.!?;:])/g, '$1').replace(/\s+/g, ' ').trim();
  if (!/[.!?;:,'")\]}…]$/.test(s)) s += '.'; return `<${l}>${s}</${l}>`;
}
/** Lange Sätze in Stücke von höchstens n Zeichen, geteilt wird an Satzzeichen, sonst an einer Lücke */
export function stuecke(t, n = 220) {
  const S = String(t).match(/[^.!?…]+[.!?…]*["“”»)]*\s*/g) || [String(t)], A = []; let a = ''; const zu = () => { if (a.trim()) A.push(a.trim()); a = ''; };
  for (let s of S) { while (s.length > n) { let k = Math.max(s.lastIndexOf(', ', n), s.lastIndexOf('; ', n), s.lastIndexOf(' – ', n)); if (k < n * 0.35) k = s.lastIndexOf(' ', n); if (k < 1) k = n; zu(); A.push(s.slice(0, k + 1).trim()); s = s.slice(k + 1); } if ((a + s).length > n) zu(); a += s; } zu(); return A;
}
/** @param {object} ort ONNX-Laufzeit  @param {(name:string)=>Promise<Uint8Array>} holen */
export async function oeffneNatur(ort, holen, wie = {}) {
  const I = (await holen('zeichen.bin')).slice(), V = await holen('sprecher.bin'), nummer = new Int16Array(I.buffer, I.byteOffset, I.byteLength >> 1), kopf = new Float32Array(V.slice(0, 8).buffer), q = new Int16Array(V.slice(8).buffer), nT = 50 * 256, nD = 8 * 16, S = {};
  for (const n of NETZE) S[n] = await ort.InferenceSession.create(await holen(`${n}.onnx`), { executionProviders: ['wasm'], graphOptimizationLevel: 'disabled', enableCpuMemArena: false, ...wie });
  const art = (v) => ({ ttl: Float32Array.from(q.subarray(v * nT, (v + 1) * nT), (x) => x * kopf[0]), dp: Float32Array.from(q.subarray(SPRECHER * nT + v * nD, SPRECHER * nT + (v + 1) * nD), (x) => x * kopf[1]) });
  return { ort, S, nummer, art, release: async () => { for (const s of Object.values(S)) await s.release?.(); } };
}
const gauss = (r) => { let u = 0; while (u < 1e-7) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
const streue = (t) => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193); return h >>> 0; };
/** Zufall mit festem Anfang: Derselbe Satz klingt jedes Mal gleich */
export function wuerfel(a) { let s = a >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Ein Stück sprechen. o: { v: Sprecher 0–9, l: Sprache, tempo, schritte, saat, halt: () => abbrechen? } @returns {Float32Array|null} */
export async function sprichNatur(N, text, { v = 0, l = 'de', tempo = 1.05, schritte = 6, saat = streue(text), halt = null } = {}) {
  const T = N.ort.Tensor, ids = []; for (const c of vorbereitet(text, l)) { const n = N.nummer[c.codePointAt(0)]; if (n !== undefined && n >= 0) ids.push(n); }
  const n = ids.length, id = new T('int64', BigInt64Array.from(ids, BigInt), [1, n]), tm = new T('float32', new Float32Array(n).fill(1), [1, 1, n]), a = N.art(v % SPRECHER), ttl = new T('float32', a.ttl, [1, 50, 256]);
  const d = (await N.S.dauer.run({ text_ids: id, style_dp: new T('float32', a.dp, [1, 8, 16]), text_mask: tm })).duration.data[0] / tempo, em = (await N.S.text.run({ text_ids: id, style_ttl: ttl, text_mask: tm })).text_emb;
  const L = Math.max(1, Math.ceil((d * RATE) / STUECK)), r = wuerfel(saat), lm = new T('float32', new Float32Array(L).fill(1), [1, 1, L]), ges = new T('float32', Float32Array.of(schritte), [1]); let x = new T('float32', Float32Array.from({ length: TIEFE * L }, () => gauss(r)), [1, TIEFE, L]);
  for (let i = 0; i < schritte; i++) { if (halt?.()) return null; x = (await N.S.fluss.run({ noisy_latent: x, text_emb: em, style_ttl: ttl, latent_mask: lm, text_mask: tm, current_step: new T('float32', Float32Array.of(i), [1]), total_step: ges })).denoised_latent; }
  const w = (await N.S.klang.run({ latent: x })).wav_tts.data; return w.slice(0, Math.min(w.length, Math.round(d * RATE)));
}
