// Platz und Wege der Dörfer als Werte für die Grafikkarte. dorfkram.js füllt sie, boden.js zeichnet damit. Für sich, damit die beiden einander nicht im Kreis brauchen:
// GENESIS webt geänderte Dateien nur neu ein, wenn keine auf sich selbst zurückführt (umbau/gang.js).
import * as THREE from '../../../vendor/three.min.js';

/** Werte für den Boden: Platz und Wege der beiden nächsten Dörfer (boden.js) */
export const wegeU = { uPlatz: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uWege: { value: Array.from({ length: 32 }, () => new THREE.Vector4()) }, uWegB: { value: Array.from({ length: 32 }, () => new THREE.Vector2()) } };
export const WEGE_GLSL = /* glsl */ `
uniform vec4 uPlatz[2]; uniform vec4 uWege[32]; uniform vec2 uWegB[32];
// Wie viel Pflaster (x), wie viel Schotterweg (y) hier liegt. rau: ausgefranste Kante
vec2 gwWege(vec2 p, float rau) { vec2 o = vec2(0.0); for (int d = 0; d < 2; d++) { vec4 P = uPlatz[d]; if (P.w < 1.0) continue; float l = length(p - P.xy); if (l > P.w) continue; o.x = max(o.x, smoothstep(0.28, -0.22, l - P.z + rau)); for (int i = d * 16; i < d * 16 + 16; i++) { vec2 w = uWegB[i]; if (w.x < 0.05) break; vec4 s = uWege[i]; vec2 a = p - s.xy, b = s.zw - s.xy; float t = clamp(dot(a, b) / dot(b, b), 0.0, 1.0); o.y = max(o.y, smoothstep(0.32, -0.3, length(a - b * t) - mix(w.x, w.y, t) + rau * 1.4)); } } return o; }
`;
