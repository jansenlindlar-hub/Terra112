// Der Fotostapel: Bilder echter Gegenstände auf der Grafikkarte, so viele Plätze wie das Gerät verträgt, egal wie groß die Bibliothek ist.
//
// Jede Ecke eines Scans kennt nur die Nummer ihres Fotos. Eine winzige Tafel (256 Punkte je Reihe) sagt dem Zeichenprogramm, auf welchem Platz es liegt, wie weit es
// schon eingeblendet ist und wie rau und metallisch sein Gegenstand ist. Was weit weg ist, behält die mittleren Farben seiner Ecken und braucht keinen Platz.
//
// Liest das Gerät die Packung der Grafikkarte (flaechenstapel.js, packung), liegen die Fotos gepackt da: 48 Plätze in 7,5 statt 32 in 43 MB (tools/scans/packen.py).

import * as THREE from '../../../../vendor/three.min.js';
import { makeArray } from '../../../render/materials/city-library.js';
import { ECHT, ECHT_NAME, echtUrl } from '../schoepfung/echt.js';
import { packung, packStapel, leseGepackt, legeGepackt } from './flaechenstapel.js';

const PLAETZE = { high: [512, 32], medium: [512, 20], low: [256, 12] }, GEPACKT = [512, 48], REIHEN = 4;
let da = null;
class Fotostapel {
  constructor(renderer, stufe) {
    this.gepackt = packung(renderer); const [S, n] = this.gepackt ? GEPACKT : PLAETZE[stufe] || PLAETZE.medium, an = Math.min(stufe === 'low' ? 4 : 8, renderer.capabilities.getMaxAnisotropy()); this.r = renderer; this.S = S; this.n = n; this.bild = this.gepackt ? packStapel(renderer, S, n, 6, an, THREE.ClampToEdgeWrapping) : makeArray(renderer, S, n, false, Math.min(4, an), THREE.ClampToEdgeWrapping); this.zeug = new Uint8Array(256 * REIHEN * 4); this.tafel = new THREE.DataTexture(this.zeug, 256, REIHEN, THREE.RGBAFormat, THREE.UnsignedByteType); this.tafel.minFilter = this.tafel.magFilter = THREE.NearestFilter; this.tafel.generateMipmaps = false;
    this.platz = new Array(n).fill(-1); this.wo = new Map(); this.nah = new Map(); this.H = []; this.laedt = new Set(); this.uhr = 0; this.t = 0; this.stufen = Math.log2(S) + 1; ECHT_NAME.forEach((k, i) => { if (i < 256 * REIHEN) { this.zeug[i * 4 + 2] = Math.round((ECHT[k].rau ?? 0.6) * 255); this.zeug[i * 4 + 3] = Math.round((ECHT[k].metall ?? 0) * 255); } }); this.tafel.needsUpdate = true; this.u = { tFoto: { value: this.bild }, tFotoP: { value: this.tafel } };
  }
  /** Dieses Netz trägt diese Fotos (Nummern). Ist es nah genug, bekommen sie einen Platz; ist es aus der Welt genommen, vergisst der Stapel es */
  haelt(netz, nrn) { if (netz && nrn?.length) this.H.push([netz, nrn, this.uhr]); }
  frame(dt, kamera) {
    this.uhr += dt; let neu = false; for (const [i, p] of this.wo) { const a = i * 4 + 1; void p; if (this.zeug[a] < 255 && this.zeug[a] > 0) { this.zeug[a] = Math.min(255, this.zeug[a] + Math.max(1, dt * 640)); neu = true; } } if (neu) this.tafel.needsUpdate = true; if ((this.t -= dt) > 0) return; this.t = 0.25;
    const k = kamera?.matrixWorld.elements; if (k) for (let i = this.H.length - 1; i >= 0; i--) { const h = this.H[i], q = h[0]; let w = q; while (w.parent) w = w.parent; if (!w.isScene) { if (this.uhr - h[2] > 40) this.H.splice(i, 1); continue; } h[2] = this.uhr; if (!q.visible) continue; const e = q.matrixWorld.elements, d = Math.hypot(e[12] - k[12], e[13] - k[13], e[14] - k[14]); for (const n of h[1]) { const a = this.nah.get(n); if (!a || a[1] < this.uhr || d < a[0]) this.nah.set(n, [d, this.uhr]); } }
    const L = []; for (const [i, [d, u]] of this.nah) { if (u < this.uhr - 6) { this.nah.delete(i); continue; } if (d < 60) L.push([d, i]); } L.sort((a, b) => a[0] - b[0]); const soll = new Set(L.slice(0, this.n).map((x) => x[1])); if (this.laedt.size >= 2) return;
    for (const i of soll) if (!this.wo.has(i) && !this.laedt.has(i)) { let p = this.platz.indexOf(-1); if (p < 0) p = this.platz.findIndex((q) => q >= 0 && !soll.has(q) && !this.laedt.has(q)); if (p < 0) break; const alt = this.platz[p]; if (alt >= 0) { this.wo.delete(alt); this.zeug[alt * 4 + 1] = 0; this.tafel.needsUpdate = true; } this.platz[p] = i; this.lade(i, p); break; }
  }
  async lade(i, p) {
    this.laedt.add(i); try {
      if (this.gepackt) { const r = await fetch(echtUrl(ECHT_NAME[i], 'astc')); if (!r.ok) throw new Error(`HTTP ${r.status}`); const q = leseGepackt(await r.arrayBuffer())[0]; if (this.weg) return; legeGepackt(this.r, this.bild, p, q); this._da(i, p); return; }
      const b = await fetch(echtUrl(ECHT_NAME[i], 'webp')).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.blob(); }), m = await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); if (this.weg) return; const c = (this.c ||= document.createElement('canvas')), gl = this.r.getContext(), st = this.r.state, g = (c.width = c.height = this.S, c.getContext('2d', { willReadFrequently: true })); g.imageSmoothingQuality = 'high'; g.drawImage(m, 0, 0, this.S, this.S); m.close?.();
      const tex = this.r.properties.get(this.bild).__webglTexture; for (let k = 0, s = this.S; k < this.stufen; k++, s >>= 1) { const d = g.getImageData(0, 0, s, s).data; st.bindTexture(gl.TEXTURE_2D_ARRAY, tex); for (const [a, w] of [[gl.UNPACK_FLIP_Y_WEBGL, false], [gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false], [gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE], [gl.UNPACK_ALIGNMENT, 4]]) st.pixelStorei ? st.pixelStorei(a, w) : gl.pixelStorei(a, w); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, k, 0, 0, p, s, s, 1, gl.RGBA, gl.UNSIGNED_BYTE, d); st.unbindTexture(); if (s > 1) { g.globalCompositeOperation = 'copy'; g.drawImage(c, 0, 0, s, s, 0, 0, s >> 1, s >> 1); g.globalCompositeOperation = 'source-over'; } }
      this._da(i, p);
    } catch { if (this.platz[p] === i) this.platz[p] = -1; this.nah.delete(i); } finally { this.laedt.delete(i); }
  }
  _da(i, p) { this.wo.set(i, p); this.zeug[i * 4] = p; this.zeug[i * 4 + 1] = 1; this.tafel.needsUpdate = true; }
  dispose() { this.weg = true; this.bild.dispose(); this.tafel.dispose(); }
}
/** Der eine Stapel, den alle teilen: oben, unten, Dinge und Wesen */
export const fotostapel = (renderer, stufe) => (da ||= new Fotostapel(renderer, stufe));
export const fotostapelDa = () => da;
export function fotostapelWeg() { da?.dispose(); da = null; }
