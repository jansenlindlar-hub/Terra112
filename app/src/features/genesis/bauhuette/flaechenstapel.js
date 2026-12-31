// Der Flächenstapel: die Fotos aller Oberflächen auf der Grafikkarte.
//
// Auf dem iPhone liegen sie so gepackt, wie die Grafikkarte sie liest (ASTC): eine Oberfläche mit Farbe und Form in 512 Punkten braucht dort 0,4 statt 2,8 MB, und nichts muss beim
// Laden entpackt werden. Ob das Gerät diese Packung wirklich richtig liest, wird einmal gemessen (packung): Zwei bekannte Blöcke werden gemalt und zurückgelesen. Stimmt die
// Farbe nicht, oder kennt das Gerät die Packung nicht, kommen dieselben Bilder als WebP, dann mit einer festen Zahl von Plätzen, die sich das Nächste und Nötigste teilt.
//
// Die ersten elf Lagen sind die Grundflächen der Bauhütte (stoffe.js, OBEN) und immer da. Alles andere kommt, wenn etwas daraus gebaut in der Nähe steht.

import * as THREE from '../../../../vendor/three.min.js';
import { loadFiles, fileUrl } from '../../../library/library.js';
import { makeArray } from '../../../render/materials/city-library.js';
import { FLAECHEN } from './flaechen_liste.js';
import { PLAETZE } from './flaechen.js';

export const FEST = 11;
const PACK = { 4: 0x93b0, 5: 0x93b2, 6: 0x93b4, 8: 0x93b7 }, KENN = 0x43545341;
/** [Block, erwartete Farbe]: ein einfarbiger Block und einer mit Verlauf, 6 × 6, gerechnet mit dem Werkzeug von Arm (tools/flaechen/flaechen.py probe) */
const PROBE = [[[252, 253, 255, 255, 255, 255, 255, 255, 0, 64, 0, 192, 0, 128, 255, 255], [64, 192, 128, 255]]];
let packt = null;
/** Liest dieses Gerät ASTC, auch in einem Bildstapel, und stimmen die Farben? Gemessen auf einer eigenen, winzigen Leinwand */
export function packung(renderer) {
  if (packt !== null) return packt; packt = false; try {
    if (!renderer.getContext().getExtension('WEBGL_compressed_texture_astc')) return packt; const c = document.createElement('canvas'); c.width = c.height = 4; const gl = c.getContext('webgl2', { antialias: false }); if (!gl?.getExtension('WEBGL_compressed_texture_astc')) return packt;
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, PACK[6], 12, 12, 2); const b = new Uint8Array(64); for (let i = 0; i < 4; i++) b.set(PROBE[0][0], i * 16); gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 1, 12, 12, 1, PACK[6], b); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    const s = (a, q) => { const x = gl.createShader(a); gl.shaderSource(x, q); gl.compileShader(x); return x; }, p = gl.createProgram(); gl.attachShader(p, s(gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }')); gl.attachShader(p, s(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float; precision highp sampler2DArray; uniform sampler2DArray t; out vec4 o; void main() { o = texture(t, vec3(0.5, 0.5, 1.0)); }')); gl.linkProgram(p); gl.useProgram(p); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const o = new Uint8Array(4); gl.readPixels(1, 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, o); packt = !gl.getError() && PROBE[0][1].every((v, i) => Math.abs(v - o[i]) <= 3); gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { packt = false; } return packt;
}
/** Ein Bildstapel, der gepackte Bilder aufnimmt */
export function packStapel(renderer, kante, zahl, block, an, wrap = THREE.RepeatWrapping) {
  const gl = renderer.getContext(), st = renderer.state, t = new THREE.DataArrayTexture(null, 1, 1, 1), roh = gl.createTexture(), stufen = Math.log2(kante) + 1, P = renderer.properties.get(t); st.bindTexture(gl.TEXTURE_2D_ARRAY, roh); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, stufen, PACK[block], kante, kante, zahl);
  for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap === THREE.RepeatWrapping ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, wrap === THREE.RepeatWrapping ? gl.REPEAT : gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, a, b); const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x && an > 1) gl.texParameterf(gl.TEXTURE_2D_ARRAY, x.TEXTURE_MAX_ANISOTROPY_EXT, an);
  st.unbindTexture(); P.__webglTexture = roh; P.__webglInit = true; t.version = 0; P.__version = 0; t.addEventListener('dispose', () => { gl.deleteTexture(roh); renderer.properties.remove(t); }); t.gepackt = block; t.kante = kante; return t;
}
/** Kopf einer gepackten Datei: je Bild { b: Blockbreite, kante, stufen, d: Bytes } */
export function leseGepackt(A) { const k = new Uint32Array(A, 0, 3); if (k[0] !== KENN || k[1] !== 1) throw new Error('fremde Bilddatei'); const h = new Uint32Array(A, 12, 6 * k[2]); return Array.from({ length: k[2] }, (_, i) => ({ b: h[i * 6], kante: h[i * 6 + 2], stufen: h[i * 6 + 3], d: new Uint8Array(A, h[i * 6 + 4], h[i * 6 + 5]) })); }
/** Legt ein gepacktes Bild mit allen Verkleinerungen auf eine Lage. Ist der Stapel kleiner, fallen die großen Stufen weg */
export function legeGepackt(renderer, t, lage, q) { const gl = renderer.getContext(), st = renderer.state; let ab = 0, s = q.kante, z = 0; st.bindTexture(gl.TEXTURE_2D_ARRAY, renderer.properties.get(t).__webglTexture); for (let k = 0; k < q.stufen; k++, s >>= 1) { const n = Math.ceil(s / q.b) ** 2 * 16; if (s <= t.kante) gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, z++, 0, 0, lage, s, s, 1, PACK[q.b], q.d.subarray(ab, ab + n)); ab += n; } st.unbindTexture(); }

const roh = { high: [512, 64], medium: [512, 48], low: [256, 22] };
/** Ein Telefon ohne die Packung bekommt kleinere Bilder: 28 statt 128 MB. Sonst wird ihm der Speicher knapp */
const rohTelefon = { high: [512, 32], medium: [256, 40], low: [256, 22] }, telefon = () => { try { return matchMedia('(pointer: coarse)').matches; } catch { return false; } };
let da = null;
class Flaechenstapel {
  constructor(renderer, stufe) {
    this.r = renderer; this.gepackt = packung(renderer); const an = renderer.capabilities.getMaxAnisotropy(), N = FLAECHEN.length, S = stufe === 'low' ? 256 : 512, R = (telefon() ? rohTelefon : roh)[stufe]; [this.S, this.n] = this.gepackt ? [S, N] : [R?.[0] || 512, Math.min(N, R?.[1] || 28)];
    this.farbe = this.gepackt ? packStapel(renderer, S, N, 6, Math.min(4, an)) : makeArray(renderer, this.S, this.n, false, Math.min(4, an)); this.form = this.gepackt ? packStapel(renderer, S, N, 5, Math.min(2, an)) : makeArray(renderer, this.S, this.n, false, Math.min(2, an));
    // Je Oberfläche zwei Zahlenreihen, die alle Netze teilen: a [Platz, Meter je Kachel, Metall, Art], b [mittlere Farbe, eingeblendet]
    this.a = FLAECHEN.map((f) => new THREE.Vector4(0, f[1], f[3], f[2])); this.b = FLAECHEN.map((f) => new THREE.Vector4(...f[5], 0)); this.leer = [new THREE.Vector4(0, 1, 0, 0), new THREE.Vector4(0.4, 0.4, 0.4, 0)];
    this.platz = new Array(this.n).fill(-1); this.wo = new Map(); this.nah = new Map(); this.H = []; this.laedt = new Set(); this.uhr = 0; this.t = 0; this.fest = new Map();
  }
  /** Die elf Grundflächen. @returns {Promise} */
  async grund() { if (!(await loadFiles('flaechen'))) throw new Error('Flächen fehlen'); for (let i = 0; i < FEST; i++) { if (this.wo.has(i)) continue; this.platz[i] = i; await this.lade(i, i); if (!this.wo.has(i)) throw new Error('Grundfläche fehlt'); this.b[i].w = 1; } }
  /** Diese Oberflächen bleiben, solange wer sie braucht (der Boden einer Welt), und kommen sofort. Leere Liste: gibt sie frei */
  async halte(wer, nrn) { if (nrn.length) this.fest.set(wer, new Set(nrn)); else { this.fest.delete(wer); return; } const F = this.fest.get(wer); for (const i of F) { if (this.weg || this.fest.get(wer) !== F) return; if (this.wo.has(i) || this.laedt.has(i)) continue; let p = i < FEST ? i : this.platz.findIndex((q, k) => k >= FEST && q === -1); if (p < 0) p = this.platz.findIndex((q, k) => k >= FEST && q >= 0 && !this.gehalten(q) && !this.laedt.has(q)); if (p < 0) return; const alt = this.platz[p]; if (alt >= 0 && alt !== i) { this.wo.delete(alt); this.b[alt].w = 0; } this.platz[p] = i; await this.lade(i, p); } }
  gehalten(i) { for (const s of this.fest.values()) if (s.has(i)) return true; return false; }
  blende(dt) { for (const i of this.wo.keys()) if (this.b[i].w < 1) this.b[i].w = Math.min(1, this.b[i].w + dt * 2.5); }
  haelt(netz, nrn) { if (netz && nrn?.length) this.H.push([netz, nrn, this.uhr]); }
  frame(dt, kamera) {
    this.uhr += dt; this.blende(dt); if ((this.t -= dt) > 0) return; this.t = 0.25;
    const k = kamera?.matrixWorld.elements; if (k) for (let i = this.H.length - 1; i >= 0; i--) { const h = this.H[i], q = h[0]; let w = q; while (w.parent) w = w.parent; if (!w.isScene) { if (this.uhr - h[2] > 40) this.H.splice(i, 1); continue; } h[2] = this.uhr; if (!q.visible) continue; const e = q.matrixWorld.elements, d = Math.hypot(e[12] - k[12], e[13] - k[13], e[14] - k[14]); for (const n of h[1]) { const a = this.nah.get(n); if (!a || a[1] < this.uhr || d < a[0]) this.nah.set(n, [d, this.uhr]); } }
    const L = []; for (const [i, [d, u]] of this.nah) { if (u < this.uhr - 8) { this.nah.delete(i); continue; } if (d < 160) L.push([d, i]); } if (this.laedt.size >= 2) return; L.sort((a, b) => a[0] - b[0]); const soll = new Set(L.slice(0, this.n - FEST).map((x) => x[1])); for (const s of this.fest.values()) for (const i of s) soll.add(i);
    for (const i of soll) if (!this.wo.has(i) && !this.laedt.has(i)) { let p = i < FEST ? i : this.platz.findIndex((q, k) => k >= FEST && q === -1); if (p < 0) p = this.platz.findIndex((q, k) => k >= FEST && q >= 0 && !soll.has(q) && !this.laedt.has(q)); if (p < 0) break; const alt = this.platz[p]; if (alt >= 0) { this.wo.delete(alt); this.b[alt].w = 0; } this.platz[p] = i; this.lade(i, p); break; }
  }
  async lade(i, p) {
    this.laedt.add(i); const id = FLAECHEN[i][0]; try {
      await loadFiles('flaechen'); if (this.gepackt) { const A = await fetch(fileUrl('flaechen', id, 'a')).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); }); if (this.weg) return; const [c, f] = leseGepackt(A); legeGepackt(this.r, this.farbe, p, c); legeGepackt(this.r, this.form, p, f); }
      else {
        const S = this.S, B = await Promise.all(['c', 'f', 'h'].map((k) => fetch(fileUrl('flaechen', id, k)).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.blob(); }).then((b) => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })))); if (this.weg) return; const c = (this.c ||= document.createElement('canvas')); if (c.width !== S) c.width = c.height = S; const g = (this.g ||= c.getContext('2d', { willReadFrequently: true })), lies = (m) => { g.clearRect(0, 0, S, S); g.drawImage(m, 0, 0, S, S); m.close?.(); return g.getImageData(0, 0, S, S).data; }, x = lies(B[0]), y = lies(B[1]), z = lies(B[2]), a = new Uint8Array(S * S * 4), b = new Uint8Array(S * S * 4);
        for (let k = 0; k < a.length; k += 4) { a[k] = x[k]; a[k + 1] = x[k + 1]; a[k + 2] = x[k + 2]; a[k + 3] = z[k + 1]; b[k] = y[k]; b[k + 1] = y[k + 1]; b[k + 2] = y[k + 2]; b[k + 3] = z[k]; } this._roh(this.farbe, p, a); this._roh(this.form, p, b);
      } this.wo.set(i, p); this.a[i].x = p; this.b[i].w = 0.001;
    } catch (e) { console.info('[genesis] Oberfläche', id, String(e?.message || e)); if (this.platz[p] === i && i >= FEST) this.platz[p] = -1; this.nah.delete(i); } finally { this.laedt.delete(i); }
  }
  /** Ungepackt: das Bild und seine Verkleinerungen, von Hand gemittelt – so bleiben die anderen Lagen unberührt */
  _roh(t, p, d) { const gl = this.r.getContext(), st = this.r.state, w = (a, b) => (st.pixelStorei ? st.pixelStorei(a, b) : gl.pixelStorei(a, b)); st.bindTexture(gl.TEXTURE_2D_ARRAY, this.r.properties.get(t).__webglTexture); w(gl.UNPACK_FLIP_Y_WEBGL, false); w(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); w(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); w(gl.UNPACK_ALIGNMENT, 4); for (let k = 0, s = this.S; ; k++) { gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, k, 0, 0, p, s, s, 1, gl.RGBA, gl.UNSIGNED_BYTE, d); if (s === 1) break; const h = s >> 1, e = new Uint8Array(h * h * 4); for (let j = 0; j < h; j++) for (let i = 0; i < h; i++) { const o = (j * 2 * s + i * 2) * 4, q = (j * h + i) * 4; for (let c = 0; c < 4; c++) e[q + c] = (d[o + c] + d[o + 4 + c] + d[o + s * 4 + c] + d[o + s * 4 + 4 + c] + 2) >> 2; } d = e; s = h; } st.unbindTexture(); }
  dispose() { this.weg = true; this.farbe.dispose(); this.form.dispose(); }
}
export const flaechenstapel = (renderer, stufe) => (da ||= new Flaechenstapel(renderer, stufe));
export const flaechenstapelDa = () => da;
export function flaechenstapelWeg() { da?.dispose(); da = null; }
/** Werte für ein Netz ohne eigene Fotos */
export const leerePalette = () => ({ uFlp: { value: Array.from({ length: PLAETZE }, () => new THREE.Vector4(0, 1, 0, 0)) }, uFlm: { value: Array.from({ length: PLAETZE }, () => new THREE.Vector4(0.4, 0.4, 0.4, 0)) }, uFlz: { value: 0 } });
/** Ein fertiges Netz bringt seine Palette mit: Der Stoff bekommt die gemeinsamen Zahlenreihen, und der Stapel weiß, was gebraucht wird. pal: Nummern in der Reihenfolge ihrer Plätze */
export function legePalette(U, pal, netze = []) { if (!pal?.length || !da || !U?.uFlp) return; const nr = pal.map((p) => p & 255); U.uFlp.value = Array.from({ length: PLAETZE }, (_, i) => da.a[nr[i]] || da.leer[0]); U.uFlm.value = Array.from({ length: PLAETZE }, (_, i) => da.b[nr[i]] || da.leer[1]); U.uFlz.value = pal.reduce((z, p, i) => (p >= 256 ? z | (1 << i) : z), 0); for (const n of netze) if (n) da.haelt(n, nr); }
