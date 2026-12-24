// Kleinkram: einfache und lackierte Materialien für Figuren, Fahrzeuge, Gegenstände.

import * as THREE from '../../../vendor/three.min.js';
import { patchMaterial } from '../atmosphere.js';
import { key, isPBR } from './common.js';

/** Einfaches, dunstfähiges Material für Avatare, Laternen und Kleinkram. */
export function createSimpleMaterial(params = {}) {
  const mat = new THREE.MeshLambertMaterial({ flatShading: true, ...params });
  patchMaterial(mat, { key: 'terra-simple' });
  return mat;
}

/** Lackiertes Material für Fahrzeuge (spiegelt den Himmel, wenn PBR aktiv ist). */
export function createPaintMaterial(extra = {}) {
  const mat = isPBR() ? new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.55 }) : new THREE.MeshLambertMaterial();
  patchMaterial(mat, { ...extra, key: key('terra-paint') + (extra.key || '') });
  if (extra.skyOcc && isPBR()) {
    // Der Farbteil setzt tSkyOcc (0…1): wie viel Himmel eine Scheibe spiegelt – sonst leuchten Fenster in engen Straßen
    const inner = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader, renderer) => {
      inner(shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectSpecular *= tSkyOcc;');
    };
  }
  return mat;
}
