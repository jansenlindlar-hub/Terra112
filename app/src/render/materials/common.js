// Gemeinsames aller Welt-Materialien: physikalisch (PBR) oder einfach, je nach Qualitätsstufe.

import * as THREE from '../../../vendor/three.min.js';

let PBR = true;
/** Vor dem Laden der ersten Kachel: physikalische Materialien an/aus (Qualitätsstufe). */
export function setMaterialQuality(pbr) { PBR = !!pbr; }
export const isPBR = () => PBR;
/** Grundmaterial: MeshStandardMaterial bei PBR, sonst Lambert. */
export const base = ({ roughness = 0.9, metalness = 0, ...params }) => (PBR ? new THREE.MeshStandardMaterial({ roughness, metalness, ...params }) : new THREE.MeshLambertMaterial(params));
/** Schlüssel für den Shader-Cache – getrennt nach PBR und einfach. */
export const key = (name) => `${name}-${PBR ? 'pbr' : 'lite'}`;
