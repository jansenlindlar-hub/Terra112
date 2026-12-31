// Das Licht der Augen in jedem Stoff: zwei Kegel, eine Schattentafel. Es wird in render/atmosphere.js in alle Materialien gelegt und kostet nichts, solange es aus ist.
// Eine einzige Textur trägt beide Schatten nebeneinander: Auf dem iPhone sind je Stoff nur sechzehn Texturen erlaubt, die schwersten Böden brauchen schon vierzehn.
import * as THREE from '../../vendor/three.min.js';
const leer = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); leer.needsUpdate = true;
export const AUGE = {
  uAugO: { value: [new THREE.Vector4(), new THREE.Vector4()] },           // Ort der Lampe, w: Stärke (0: aus)
  uAugD: { value: [new THREE.Vector4(0, 0, 1, 0), new THREE.Vector4(0, 0, 1, 0)] },       // Richtung
  uAugK: { value: new THREE.Vector4(0.95, 0.85, 16, 3) },                 // Kosinus innen, außen, Reichweite, Nahmaß [m]: bis dahin wird es nicht heller
  uAugN: { value: new THREE.Vector4(0.1, 16, 0, 0) },                     // nahe und ferne Ebene der Schattentafel, Kantenlänge (0: keine), 1: je Auge eine, 0: eine für beide
  uAugF: { value: new THREE.Vector3(1, 0.93, 0.8) }, uAugM: { value: [new THREE.Matrix4(), new THREE.Matrix4()] }, tAug: { value: leer },
};
export const OHNE = leer;
export const AUGE_GLSL = /* glsl */`
uniform vec4 uAugO[2]; uniform vec4 uAugD[2]; uniform vec4 uAugK; uniform vec4 uAugN; uniform vec3 uAugF; uniform mat4 uAugM[2]; uniform highp sampler2D tAug;
float augFrei(int i, vec3 p, float luft) {
  if (uAugN.z < 1.0) return 1.0; int m = uAugN.w > 0.5 ? i : 0; vec4 q = (m == 0 ? uAugM[0] : uAugM[1]) * vec4(p, 1.0); if (q.w < uAugN.x) return 1.0; vec2 u = q.xy / q.w; if (u.x < 0.004 || u.x > 0.995 || u.y < 0.004 || u.y > 0.995) return 1.0;
  vec2 t = u * uAugN.z - 0.5, f = fract(t); ivec2 k = ivec2(floor(t)) + ivec2(m * int(uAugN.z), 0); vec4 d = vec4(texelFetch(tAug, k, 0).r, texelFetch(tAug, k + ivec2(1, 0), 0).r, texelFetch(tAug, k + ivec2(0, 1), 0).r, texelFetch(tAug, k + ivec2(1, 1), 0).r);
  vec4 s = step(vec4(q.w - luft), uAugN.x * uAugN.y / (uAugN.y - d * (uAugN.y - uAugN.x))); return mix(mix(s.x, s.y, f.x), mix(s.z, s.w, f.x), f.y);
}
/** Helligkeit eines Auges an der Stelle p, ohne Schatten. l: Richtung zum Auge */
float augKegel(int i, vec3 p, out vec3 l) { vec3 v = uAugO[i].xyz - p; float d = max(length(v), 1e-4); l = v / d; float c = dot(-l, uAugD[i].xyz); if (c < uAugK.y || d > uAugK.z) return 0.0; float k = smoothstep(uAugK.y, uAugK.x, c), n = d / uAugK.w; return uAugO[i].w * k * (0.35 + 0.65 * k) / (1.0 + n * n) * smoothstep(1.0, 0.72, d / uAugK.z); }
vec3 terraAugen(vec3 p, vec3 n, vec3 blick, out vec3 glanz) {
  float e = 0.0, g = 0.0; for (int i = 0; i < 2; i++) { vec3 l; float a = augKegel(i, p, l); if (a < 0.0005) continue; float nl = dot(n, l); a *= augFrei(i, p + n * uAugK.w * 0.006, uAugK.w * (0.006 + 0.012 * (1.0 - clamp(nl, 0.0, 1.0)))); e += a * clamp(nl * 0.94 + 0.06, 0.0, 1.0); g += a * pow(max(dot(reflect(-l, n), blick), 0.0), 36.0); } glanz = uAugF * g; return uAugF * e;
}
`;
/** Nach den übrigen Lichtern eines Stoffs */
export const AUGE_LICHT = '\nif (uAugO[0].w + uAugO[1].w > 0.0005) { vec3 ag, an = inverseTransformDirection(normal, viewMatrix), ae = terraAugen(vTerraWPos, an, normalize(cameraPosition - vTerraWPos), ag); reflectedLight.directDiffuse += ae * BRDF_Lambert(material.diffuseColor) * 3.14159; reflectedLight.directSpecular += ag * 0.09; }';
