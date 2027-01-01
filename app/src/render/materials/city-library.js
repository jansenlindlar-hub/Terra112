// Foto-Materialien der Stadt: Wände und Dächer aus der Bibliothek (assets/library/city).
// Alle Materialien einer Weltregion liegen als Schichten in zwei Textur-Arrays (Farbe; Normale +
// Rauheit) – so braucht der Fassaden-Shader genau zwei Texturen, egal wie viele Materialien die
// Region kennt. Geladen wird erst, wenn die erste Stadtkachel gezeichnet wird, Schicht für Schicht
// neben dem laufenden Bild; bis alles da ist (oder wenn die Bibliothek fehlt), bleibt die
// prozedurale Darstellung stehen, danach blendet der Shader weich über.
//
// Speicher: Schichten × Kante² × 4 Byte × 1,33 (Mipmaps) × 2 Arrays –
//   "medium": 12 × 512² → rund 34 MB,  "high": 12 × 1024² → rund 134 MB.
// Gepackt (library/gepackt.js, iPhone): 12 × 1024² → 18 MB, auf jeder Stufe volle Auflösung.

import * as THREE from '../../../vendor/three.min.js';
import { loadFiles, getItem, fileUrl } from '../../library/library.js';
import { atmo } from '../atmosphere.js';
import { MAX_LAYERS } from '../../data/build/styles.js';
import { packung, packStapel, holeGepackt, legeGepackt } from '../../library/gepackt.js';

function dummyArray(srgb) {
  const t = new THREE.DataArrayTexture(new Uint8Array([128, 128, 128, 255]), 1, 1, 1);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}
const vec4s = () => Array.from({ length: MAX_LAYERS }, () => new THREE.Vector4(1, 1, 0, 2.5));

/** Von allen Strukturmaterialien geteilte Uniforms (per Referenz). */
export const cityTex = {
  tCityC: { value: dummyArray(true) },
  tCityN: { value: dummyArray(false) },
  uCityA: { value: vec4s() },     // je Schicht: 1/Breite, 1/Höhe (Meter), Metall, Verstärkung (Albedo = Bild · Farbe · Verstärkung)
  uCityB: { value: vec4s() },     // je Schicht: Stärke der Normale, Fensterzellen je Bild (u, v) oder 0, frei
  uPhotoOn: { value: 0 },         // 1, sobald alle Schichten geladen sind
  uPhotoT0: { value: 0 },         // Zeitpunkt (uTime) – ab dann blendet der Shader über
};

export const cityLibrary = { state: 'idle', style: null, layers: [], size: 0, error: null };

export async function bitmap(url, size) {
  let blob = url;                                            // schon geladen (library.js, loadFiles)
  if (!(url instanceof Blob)) { const res = await fetch(url); if (!res.ok) throw new Error('HTTP ' + res.status + ' ' + url); blob = await res.blob(); }
  if (typeof createImageBitmap === 'function') {
    try {
      const b = await createImageBitmap(blob, { resizeWidth: size, resizeHeight: size, resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      if (b.width === size && b.height === size) return b;
      b.close?.();
    } catch { /* ältere Browser kennen die Optionen nicht → über eine Zeichenfläche */ }
  }
  const img = await new Promise((resolve, reject) => {
    const el = new Image(), u = URL.createObjectURL(blob);
    el.onload = () => { URL.revokeObjectURL(u); resolve(el); };
    el.onerror = () => { URL.revokeObjectURL(u); reject(new Error('Bild nicht lesbar: ' + url)); };
    el.src = u;
  });
  const c = document.createElement('canvas'); c.width = c.height = size;
  c.getContext('2d').drawImage(img, 0, 0, size, size);
  return c;
}

export const nextFrame = () => new Promise((r) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => setTimeout(r, 0)) : setTimeout(r, 16)));

export function makeArray(renderer, size, depth, srgb, anisotropy, wrap = THREE.RepeatWrapping) {
  const t = new THREE.DataArrayTexture(null, size, size, depth);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = wrap;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;          // legt alle Mip-Stufen an; gefüllt werden sie am Ende von Hand (s. u.)
  t.anisotropy = anisotropy;
  t.source.dataReady = false;        // three legt nur den Speicher an; die Schichten kommen einzeln nach
  t.needsUpdate = true;
  renderer.initTexture(t);
  return t;
}

/** Speicher freigeben: In einer eigenen Welt steht keine Stadt der Erde. Die nächste Stadtkachel holt alles wieder */
export function releaseCityLibrary() {
  cityLibrary.token = (cityLibrary.token || 0) + 1; cityTex.uPhotoOn.value = 0;
  for (const [u, srgb] of [[cityTex.tCityC, true], [cityTex.tCityN, false]]) if (u.value.gepackt || u.value.image.depth > 1) { u.value.dispose(); u.value = dummyArray(srgb); }
  Object.assign(cityLibrary, { state: 'idle', style: null, size: 0 });
}

/**
 * Sorgt dafür, dass die Materialien des Baustils geladen sind (einmal je Stil und Stufe).
 * Kehrt sofort zurück; der Shader merkt über uPhotoOn, wann es so weit ist.
 * @param {THREE.WebGLRenderer} renderer  @param {object} style aus styleFor()  @param {object} o { size, anisotropy }
 */
export function ensureCityLibrary(renderer, style, o = {}) {
  const size = o.size || 512;
  if (cityLibrary.style === style.id && cityLibrary.size === size && cityLibrary.state !== 'failed') return;
  const token = (cityLibrary.token = (cityLibrary.token || 0) + 1);
  cityLibrary.style = style.id; cityLibrary.size = size; cityLibrary.state = 'loading'; cityLibrary.layers = style.layers.slice();
  cityTex.uPhotoOn.value = 0;
  (async () => {
    const manifest = await loadFiles('city');
    if (!manifest) { cityLibrary.state = 'missing'; return; }
    const ids = style.layers;
    for (let i = 0; i < ids.length; i++) if (!getItem('city', ids[i])) throw new Error('Material fehlt in der Bibliothek: ' + ids[i]);
    const gl = renderer.getContext(), state = renderer.state;
    if (typeof WebGL2RenderingContext === 'undefined' || !(gl instanceof WebGL2RenderingContext)) { cityLibrary.state = 'missing'; return; }
    // mindestens zwei Schichten, damit es sicher ein Array bleibt
    const depth = Math.max(2, ids.length), pack = packung(renderer) && ids.every((id) => fileUrl('city', id, 'a'));
    const colorTex = pack ? packStapel(renderer, 1024, depth, 6, o.anisotropy || 4, THREE.RepeatWrapping, true) : makeArray(renderer, size, depth, true, o.anisotropy || 4);
    const nrTex = pack ? packStapel(renderer, 1024, depth, 5, Math.min(2, o.anisotropy || 2)) : makeArray(renderer, size, depth, false, Math.min(2, o.anisotropy || 2));
    const upload = (tex, layer, image) => {
      state.bindTexture(gl.TEXTURE_2D_ARRAY, renderer.properties.get(tex).__webglTexture);
      const set = state.pixelStorei ? (k, v) => state.pixelStorei(k, v) : (k, v) => gl.pixelStorei(k, v);
      set(gl.UNPACK_FLIP_Y_WEBGL, false); set(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); set(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); set(gl.UNPACK_ALIGNMENT, 4);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, image);
      state.unbindTexture();
    };
    for (let i = 0; i < ids.length; i++) {
      // Stufe "medium" lädt die Bilder in halber Kantenlänge (ein Viertel der Datenmenge), sofern die Bibliothek sie hat
      const small = size <= 512;
      const [c, n] = pack ? await holeGepackt(fileUrl('city', ids[i], 'a')) : await Promise.all([bitmap((small && fileUrl('city', ids[i], 'color512')) || fileUrl('city', ids[i], 'color'), size),
        bitmap((small && fileUrl('city', ids[i], 'nr512')) || fileUrl('city', ids[i], 'nr'), size)]);
      if (token !== cityLibrary.token) { c.close?.(); n.close?.(); colorTex.dispose(); nrTex.dispose(); return; }
      if (pack) { legeGepackt(renderer, colorTex, i, c); legeGepackt(renderer, nrTex, i, n); } else { upload(colorTex, i, c); upload(nrTex, i, n); }
      c.close?.(); n.close?.();
      const m = getItem('city', ids[i]).meta || {}, sz = m.size || [2, 2];
      cityTex.uCityA.value[i].set(1 / sz[0], 1 / sz[1], m.metal || 0, m.gain || 2.5);
      cityTex.uCityB.value[i].set(m.bump ?? 1, m.cells ? m.cells[0] : 0, m.cells ? m.cells[1] : 0, 0);
      await nextFrame();
    }
    if (!pack) for (const tex of [colorTex, nrTex]) {
      state.bindTexture(gl.TEXTURE_2D_ARRAY, renderer.properties.get(tex).__webglTexture);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      state.unbindTexture();
      await nextFrame();
    }
    if (token !== cityLibrary.token) { colorTex.dispose(); nrTex.dispose(); return; }
    const oldC = cityTex.tCityC.value, oldN = cityTex.tCityN.value;
    cityTex.tCityC.value = colorTex; cityTex.tCityN.value = nrTex;
    if (oldC.image.depth > 1 || oldC.gepackt) oldC.dispose();
    if (oldN.image.depth > 1 || oldN.gepackt) oldN.dispose();
    cityTex.uPhotoT0.value = atmo.uTime.value;
    cityTex.uPhotoOn.value = 1;
    cityLibrary.state = 'ready';
  })().catch((err) => {
    if (token !== cityLibrary.token) return;
    cityLibrary.state = 'failed'; cityLibrary.error = String(err?.message || err);
    console.info('[terra] Stadt-Materialien nicht geladen – es bleibt bei der prozeduralen Darstellung.', cityLibrary.error);
  });
}
