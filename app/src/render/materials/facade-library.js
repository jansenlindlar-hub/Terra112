// Fassadenbilder: Fenster, Vorhänge und Türen aus der Bibliothek (assets/library/facade, Fassung 7).
// Zwanzig Kacheln liegen als Schichten in zwei Textur-Arrays (Farbe; Normale + Deckung). Der Fassaden-Shader
// (structures.js) legt sie in die Fensteröffnungen und auf die Türblätter, die er bisher selbst gezeichnet hat –
// Rahmen mit Maserung, Sprossen mit Relief, Stoff mit Falten. Welche Bauart wo sitzt, bestimmt der Baustil der
// Weltregion (data/build/styles.js, FACADE). Bis alles geladen ist, auf der einfachen Stufe und wenn die Bibliothek
// fehlt, bleibt es bei der gezeichneten Darstellung; danach blendet der Shader weich über.
//
// Speicher: 20 Schichten × Kante² × 4 Byte × 1,33 (Mipmaps) × 2 Arrays – 256 Punkte: 14 MB, 512 Punkte: 56 MB.
// Gepackt (library/gepackt.js, iPhone): 512 Punkte, 9 MB.

import * as THREE from '../../../vendor/three.min.js';
import { loadFiles, fileUrl } from '../../library/library.js';
import { atmo } from '../atmosphere.js';
import { FACADE_LAYERS } from '../../data/build/styles.js';
import { bitmap, makeArray, nextFrame } from './city-library.js';
import { packung, packStapel, holeGepackt, legeGepackt } from '../../library/gepackt.js';

function dummyArray(srgb) {
  const t = new THREE.DataArrayTexture(new Uint8Array([200, 200, 200, 255]), 1, 1, 1);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Von allen Strukturmaterialien geteilte Uniforms (per Referenz). */
export const facadeTex = {
  tFacC: { value: dummyArray(true) },
  tFacN: { value: dummyArray(false) },
  uFacTint: { value: new Array(FACADE_LAYERS).fill(1) },   // je Schicht: 1 = neutral gebacken, der Shader färbt
  uFacOn: { value: 0 },      // 1, sobald alle Schichten geladen sind
  uFacT0: { value: 0 },      // Zeitpunkt (uTime) – ab dann blendet der Shader über
};

export const facadeLibrary = { state: 'idle', size: 0, error: null };

/** Speicher freigeben, wie releaseCityLibrary */
export function releaseFacadeLibrary() {
  facadeLibrary.token = (facadeLibrary.token || 0) + 1; facadeTex.uFacOn.value = 0;
  for (const [u, srgb] of [[facadeTex.tFacC, true], [facadeTex.tFacN, false]]) if (u.value.gepackt || u.value.image.depth > 1) { u.value.dispose(); u.value = dummyArray(srgb); }
  Object.assign(facadeLibrary, { state: 'idle', size: 0 });
}

/**
 * Sorgt dafür, dass die Fassadenbilder geladen sind (einmal je Größe). Kehrt sofort zurück.
 * @param {THREE.WebGLRenderer} renderer  @param {object} o { size: 256 | 512, anisotropy }
 */
export function ensureFacadeLibrary(renderer, o = {}) {
  const size = o.size || 256;
  if (facadeLibrary.size === size && facadeLibrary.state !== 'failed' && facadeLibrary.state !== 'idle') return;
  const token = (facadeLibrary.token = (facadeLibrary.token || 0) + 1);
  facadeLibrary.size = size; facadeLibrary.state = 'loading';
  facadeTex.uFacOn.value = 0;
  (async () => {
    const manifest = await loadFiles('facade');
    if (!manifest) { facadeLibrary.state = 'missing'; return; }
    const items = manifest.items.slice().sort((a, b) => a.meta.layer - b.meta.layer);
    if (items.length !== FACADE_LAYERS) throw new Error(`Fassadenbilder: ${items.length} Einträge, erwartet ${FACADE_LAYERS}`);
    const gl = renderer.getContext(), state = renderer.state;
    if (typeof WebGL2RenderingContext === 'undefined' || !(gl instanceof WebGL2RenderingContext)) { facadeLibrary.state = 'missing'; return; }
    const pack = packung(renderer) && items.every((it) => fileUrl('facade', it.id, 'a')), K = THREE.ClampToEdgeWrapping;
    const colorTex = pack ? packStapel(renderer, 512, FACADE_LAYERS, 5, o.anisotropy || 4, K, true) : makeArray(renderer, size, FACADE_LAYERS, true, o.anisotropy || 4, K);
    const nmTex = pack ? packStapel(renderer, 512, FACADE_LAYERS, 5, 2, K) : makeArray(renderer, size, FACADE_LAYERS, false, 2, K);
    const upload = (tex, layer, image) => {
      state.bindTexture(gl.TEXTURE_2D_ARRAY, renderer.properties.get(tex).__webglTexture);
      const set = state.pixelStorei ? (k, v) => state.pixelStorei(k, v) : (k, v) => gl.pixelStorei(k, v);
      set(gl.UNPACK_FLIP_Y_WEBGL, false); set(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); set(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); set(gl.UNPACK_ALIGNMENT, 4);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, image);
      state.unbindTexture();
    };
    const small = size <= 256;
    for (let i = 0; i < items.length; i++) {
      const id = items[i].id;
      const [c, n] = pack ? await holeGepackt(fileUrl('facade', id, 'a')) : await Promise.all([bitmap((small && fileUrl('facade', id, 'color256')) || fileUrl('facade', id, 'color'), size),
        bitmap((small && fileUrl('facade', id, 'nm256')) || fileUrl('facade', id, 'nm'), size)]);
      if (token !== facadeLibrary.token) { c.close?.(); n.close?.(); colorTex.dispose(); nmTex.dispose(); return; }
      if (pack) { legeGepackt(renderer, colorTex, i, c); legeGepackt(renderer, nmTex, i, n); } else { upload(colorTex, i, c); upload(nmTex, i, n); }
      c.close?.(); n.close?.();
      facadeTex.uFacTint.value[i] = items[i].meta.tint ? 1 : 0;
      if (i % 4 === 3) await nextFrame();
    }
    if (!pack) for (const tex of [colorTex, nmTex]) {
      state.bindTexture(gl.TEXTURE_2D_ARRAY, renderer.properties.get(tex).__webglTexture);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      state.unbindTexture();
      await nextFrame();
    }
    if (token !== facadeLibrary.token) { colorTex.dispose(); nmTex.dispose(); return; }
    const oldC = facadeTex.tFacC.value, oldN = facadeTex.tFacN.value;
    facadeTex.tFacC.value = colorTex; facadeTex.tFacN.value = nmTex;
    if (oldC.image.depth > 1 || oldC.gepackt) oldC.dispose();
    if (oldN.image.depth > 1 || oldN.gepackt) oldN.dispose();
    facadeTex.uFacT0.value = atmo.uTime.value;
    facadeTex.uFacOn.value = 1;
    facadeLibrary.state = 'ready';
  })().catch((err) => {
    if (token !== facadeLibrary.token) return;
    facadeLibrary.state = 'failed'; facadeLibrary.error = String(err?.message || err);
    console.info('[terra] Fassadenbilder nicht geladen – Fenster und Türen bleiben gezeichnet.', facadeLibrary.error);
  });
}
