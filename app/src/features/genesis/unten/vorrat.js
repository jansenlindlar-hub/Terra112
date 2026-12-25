// Vorrat der Unterwelt: eingescannte Oberflächen (Fels, Mauerwerk, Dielen, Rost …), Möbel und Museumsstatuen aus
// assets/library/unten. Alles liegt in vier Bildstapeln und einer Punktdatei; geladen wird es beim ersten Abstieg,
// Schicht für Schicht neben dem laufenden Bild, und einige Zeit nach dem Aufstieg wieder freigegeben.
//
// Je Oberfläche zwei Schichten: Farbe (Farbe · Verdeckung) und Form (Neigung x, y · Rauheit · Höhe).

import * as THREE from '../../../../vendor/three.min.js';
import { loadFiles, getItem, fileUrl } from '../../../library/library.js';
import { makeArray, nextFrame } from '../../../render/materials/city-library.js';
import { LAGE, WEITE, NLAGEN } from './lagen.js';

export { LAGE, WEITE, NLAGEN };

const leer = (w) => { const t = new THREE.DataArrayTexture(new Uint8Array([...w, ...w]), 1, 1, 2); t.needsUpdate = true; return t; };
let P = null, da = null, frist = 0;
async function flaeche(quelle) { const b = quelle instanceof Blob ? quelle : await fetch(quelle).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); }); if (typeof createImageBitmap === 'function') { try { return await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { /* ältere Browser: über ein Bild */ } } return new Promise((ja, nein) => { const m = new Image(), u = URL.createObjectURL(b); m.onload = () => { URL.revokeObjectURL(u); ja(m); }; m.onerror = () => { URL.revokeObjectURL(u); nein(new Error('Bild')); }; m.src = u; }); }

async function lade(renderer, stufe) {
  const M = await loadFiles('unten'); if (!M) throw new Error('Vorrat fehlt'); const S = stufe === 'high' ? 1024 : stufe === 'medium' ? 768 : 384, B = stufe === 'low' ? 256 : 512, gl = renderer.getContext(), st = renderer.state, an = Math.min(6, renderer.capabilities.getMaxAnisotropy());
  const malbrett = (s) => { const c = document.createElement('canvas'); c.width = c.height = s; return c.getContext('2d', { willReadFrequently: true }); }, Z = malbrett(S), Y = malbrett(B), lies = (g, s, m, x = null, w = 0) => { g.clearRect(0, 0, s, s); if (x === null) g.drawImage(m, 0, 0, s, s); else g.drawImage(m, x[0], x[1], w, w, 0, 0, s, s); return g.getImageData(0, 0, s, s).data; };
  const setz = (t, i, s, d) => { st.bindTexture(gl.TEXTURE_2D_ARRAY, renderer.properties.get(t).__webglTexture); const q = st.pixelStorei ? (a, b) => st.pixelStorei(a, b) : (a, b) => gl.pixelStorei(a, b); q(gl.UNPACK_FLIP_Y_WEBGL, false); q(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); q(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); q(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, s, s, 1, gl.RGBA, gl.UNSIGNED_BYTE, d); st.unbindTexture(); };
  const dazu = (T, F, i, s, c, f, h, kh, kf) => { const a = new Uint8Array(s * s * 4), b = new Uint8Array(s * s * 4); for (let k = 0; k < a.length; k += 4) { a[k] = c[k]; a[k + 1] = c[k + 1]; a[k + 2] = c[k + 2]; a[k + 3] = h[k + 1]; b[k] = f[k]; b[k + 1] = f[k + 1]; b[k + 2] = f[k + 2]; b[k + 3] = h[k]; } setz(T, i, s, a); setz(F, i, s, b); void kh; void kf; };
  const V = { farbe: makeArray(renderer, S, NLAGEN, false, an), form: makeArray(renderer, S, NLAGEN, false, Math.min(4, an)), mFarbe: null, mForm: null, modelle: {}, groesse: S };
  for (const id of Object.keys(LAGE)) { const [c, f, h] = await Promise.all(['c', 'f', 'h'].map((s) => flaeche(fileUrl('unten', id, s)))); const x = lies(Z, S, c), y = lies(Z, S, f), z = lies(Z, S, h); dazu(V.farbe, V.form, LAGE[id], S, x, y, z); c.close?.(); f.close?.(); h.close?.(); await nextFrame(); }
  const meta = getItem('unten', 'moebel').meta, [liste, netz, c, f, h] = await Promise.all([fetch(fileUrl('unten', 'moebel', 'liste')).then((r) => r.json()), fetch(fileUrl('unten', 'moebel', 'netz')).then((r) => r.arrayBuffer()), ...['c', 'f', 'h'].map((s) => flaeche(fileUrl('unten', 'moebel', s)))]), n = meta.lagen, sp = meta.spalten; V.mFarbe = makeArray(renderer, B, n, false, 2); V.mForm = makeArray(renderer, B, n, false, 2);
  for (let k = 0; k < n; k++) { const w = c.width / sp, wh = h.width / sp, q = [(k % sp) * w, Math.floor(k / sp) * w], qh = [(k % sp) * wh, Math.floor(k / sp) * wh], x = lies(Y, B, c, q, w), y = lies(Y, B, f, q, w), z = lies(Y, B, h, qh, wh); dazu(V.mFarbe, V.mForm, k, B, x, y, z); if (k % 4 === 3) await nextFrame(); } c.close?.(); f.close?.(); h.close?.();
  for (const t of [V.farbe, V.form, V.mFarbe, V.mForm]) { st.bindTexture(gl.TEXTURE_2D_ARRAY, renderer.properties.get(t).__webglTexture); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); st.unbindTexture(); await nextFrame(); }
  const D = new DataView(netz), PB = liste.punkt, i0 = liste.punkte * PB, I = new Uint16Array(netz, i0, liste.zahlen); for (const [name, m] of Object.entries(liste.modelle)) { const p = new Float32Array(m.nv * 3), no = new Float32Array(m.nv * 3), u = new Float32Array(m.nv * 2), l = new Float32Array(m.nv); for (let k = 0; k < m.nv; k++) { const o = (m.v + k) * PB; for (let a = 0; a < 3; a++) { p[k * 3 + a] = m.lo[a] + (D.getUint16(o + a * 2, true) / 65535) * m.s[a]; no[k * 3 + a] = D.getInt8(o + 6 + a) / 127; } l[k] = D.getUint8(o + 9); u[k * 2] = m.ul[0] + (D.getUint16(o + 10, true) / 65535) * m.us[0]; u[k * 2 + 1] = m.ul[1] + (D.getUint16(o + 12, true) / 65535) * m.us[1]; } V.modelle[name] = { p, n: no, u, l, i: I.slice(m.i, m.i + m.ni), masse: m.s, geo: null }; }
  return V;
}
/** Holt den Vorrat (einmal). @returns {Promise<object>} { farbe, form, mFarbe, mForm, modelle }; fehlt er, einfarbige Ersatzstapel */
export function vorrat(renderer, stufe = 'medium') { clearTimeout(frist); return (P ||= lade(renderer, stufe).catch((e) => { console.info('[genesis] Vorrat der Tiefe:', String(e?.message || e)); return { farbe: leer([120, 112, 104, 220]), form: leer([128, 128, 190, 128]), mFarbe: leer([90, 70, 60, 230]), mForm: leer([128, 128, 170, 0]), modelle: {}, groesse: 1 }; }).then((V) => (da = V))); }
export const vorratDa = () => da;
/** Gibt den Speicher frei, wenn eine Weile niemand mehr unten war */
export function vorratWeg(ms = 45000) { clearTimeout(frist); frist = setTimeout(() => { if (!da) return; for (const t of [da.farbe, da.form, da.mFarbe, da.mForm]) t?.dispose(); for (const m of Object.values(da.modelle)) m.geo?.dispose(); da = null; P = null; }, ms); }
/** Netz eines Möbels (einmal gebaut, von allen Zimmern geteilt) */
export function moebel(name) { const m = da?.modelle[name]; if (!m) return null; if (!m.geo) { const g = (m.geo = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(m.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.n, 3)); g.setAttribute('aU', new THREE.BufferAttribute(m.u, 2)); g.setAttribute('aL', new THREE.BufferAttribute(m.l, 1)); g.setIndex(new THREE.BufferAttribute(m.i, 1)); g.computeBoundingSphere(); } return m.geo; }
