// Straßenraum: Fahrbahnmarkierungen, nächtliche Lichtkegel, Schilder mit echten Namen.

import * as THREE from '../../../vendor/three.min.js';
import { atmo, ATMO_GLSL, patchMaterial } from '../atmosphere.js';

/** Fahrbahnmarkierungen: feine Bänder knapp über dem Asphalt. */
export function createMarkingMaterial() {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8 });
  patchMaterial(mat, {
    key: 'terra-mark',
    vertexPars: 'attribute vec2 aMark;\nvarying vec2 vMark;\n', vertexMain: 'vMark = aMark;\n',
    fragmentPars: 'varying vec2 vMark;\n',
    fragmentColor: /* glsl */ `
{
  float solid = step(0.5, vColor.a);
  float dash = max(solid, step(fract(vMark.x / 9.0), 0.38));
  float wear = 0.62 + 0.38 * smoothstep(0.25, 0.6, terraNoise(vTerraWPos.xz * 2.3));
  float far = 1.0 - smoothstep(350.0, 800.0, length(vTerraWPos - cameraPosition));
  diffuseColor.a = dash * wear * far * (1.0 - uSnow * 0.8);
  diffuseColor.rgb *= 0.82;
}
`,
  });
  return mat;
}

/** Schilder mit echten Namen (Textatlas je Kachel); beleuchtete Ladenschilder glimmen nachts. */
export function createSignMaterial(map) {
  const mat = new THREE.MeshLambertMaterial({ map });
  patchMaterial(mat, {
    key: 'terra-sign',
    vertexPars: 'attribute float aGlow;\nvarying float vGlow;\n', vertexMain: 'vGlow = aGlow;\n',
    fragmentPars: 'varying float vGlow;\n',
    // gedämpft: helle Tafeln sollen nachts lesbar glimmen, nicht überstrahlen
    fragmentColor: 'totalEmissiveRadiance += diffuseColor.rgb * vGlow * uNight * 0.38;\n',
  });
  return mat;
}

const POOL_VERT = /* glsl */ `
varying vec2 vUv; varying vec3 vW;
void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const POOL_FRAG = /* glsl */ `
varying vec2 vUv; varying vec3 vW;
#define TERRA_SCHNITT
${ATMO_GLSL}
void main() {
  float r = length(vUv);
  float a = 1.0 - smoothstep(0.0, 1.0, r);
  a = a * a * (0.55 + 0.45 * (1.0 - smoothstep(0.0, 0.5, r)));
  // nasser Asphalt wirft das Licht stärker zurück
  vec3 c = vec3(1.0, 0.7, 0.38) * a * uNight * (0.2 + 0.3 * uWet);
  gl_FragColor = vec4(terraAtmosphere(c, vW) - terraAtmosphere(vec3(0.0), vW), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Lichtkegel der Laternen auf dem Boden (nur nachts sichtbar). */
export function createPoolMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: POOL_VERT, fragmentShader: POOL_FRAG, uniforms: atmo,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -10,
  });
}
