// Laub: ein einziges Bild mit vier Zweigen, aus dem alle Kronen der Oberwelt bestehen.
//
// Ein Blatt aus zwei Dreiecken bleibt ein Stück Pappe, so viele man davon auch nimmt. Eine Krone wirkt erst, wenn man einzelne Blätter ahnt, die einander
// Licht nehmen, und Himmel zwischen ihnen. Darum trägt jede Fläche einen ganzen Zweig: Die Grafikkarte malt ihn beim Betreten der Welt einmal aus Formeln
// (keine Datei, ein paar Millisekunden), danach kostet er je Bildpunkt einen Abruf. Farbe bringt der Baum selbst mit; hier stehen nur Helligkeit, ein
// Farbhauch je Blatt, wie dünn es ist und wo Luft ist.
//
// Kacheln: 0 ovale Blätter, 1 viele kleine runde, 2 lange schmale, 3 Blüten zwischen Blättern. Kanal: r Helligkeit, g Farbhauch, b Durchlicht, a Deckung

import * as THREE from '../../../vendor/three.min.js';

const SEITE = 512;
const MALEN = /* glsl */ `
varying vec2 vUv;
float z(float n) { return fract(sin(n * 12.9898 + 4.1) * 43758.5453); }
void main() {
  vec2 T = vUv * 2.0, K = floor(T), p = T - K; float art = K.x + 2.0 * K.y, hell = 0.62, ton = 0.5, duenn = 0.6, a = 0.0;
  // Der Zweig selbst
  { float x = 0.5 + 0.035 * sin(p.y * 5.0 + art), s = smoothstep(0.012, 0.004, abs(p.x - x) - 0.006 * (1.0 - p.y)) * step(p.y, 0.86); a = s; hell = mix(hell, 0.34, s); duenn = mix(duenn, 0.0, s); }
  for (int i = 0; i < 26; i++) {
    float k = float(i), r1 = z(k + art * 31.0), r2 = z(k * 1.7 + art * 17.0 + 3.0), r3 = z(k * 2.3 + art * 5.0 + 7.0), seite = mod(k, 2.0) * 2.0 - 1.0, t, w, l, b; vec2 o; bool bl = false;
    if (art < 0.5) { if (i > 16) break; t = k / 16.0; o = vec2(0.5 + 0.035 * sin(t * 4.3), 0.05 + 0.76 * t); w = seite * (1.12 - 0.75 * t) + (r1 - 0.5) * 0.6; l = 0.31 * (1.08 - 0.35 * t) * (0.8 + 0.35 * r2); b = 0.40; }
    else if (art < 1.5) { t = k / 25.0; o = vec2(0.5 + seite * (0.03 + 0.26 * r1) * (1.0 - 0.5 * t), 0.07 + 0.78 * t + 0.05 * (r3 - 0.5)); w = seite * (1.2 - 0.7 * t) + (r2 - 0.5) * 1.3; l = 0.165 * (0.8 + 0.4 * r3); b = 0.62; }
    else if (art < 2.5) { if (i > 18) break; t = k / 18.0; o = vec2(0.5 + 0.03 * sin(t * 4.0), 0.03 + 0.66 * t); w = seite * (0.78 - 0.5 * t) + (r1 - 0.5) * 0.32; l = 0.40 * (0.8 + 0.35 * r2) * (1.05 - 0.3 * t); b = 0.15; }
    else { bl = i > 8; if (bl) { float q = floor((k - 9.0) / 6.0), g = mod(k - 9.0, 6.0); if (i > 26) break; o = vec2(0.5 + (q - 1.0) * 0.25 + 0.05 * (z(q + 3.0) - 0.5), 0.42 + 0.30 * z(q + 9.0) + 0.12 * (1.0 - abs(q - 1.0))); w = g * 1.0472 + q * 0.4; l = 0.165; b = 0.78; t = 1.0; } else { t = k / 8.0; o = vec2(0.5, 0.05 + 0.6 * t); w = seite * (1.1 - 0.6 * t) + (r1 - 0.5) * 0.5; l = 0.27 * (0.85 + 0.3 * r2); b = 0.42; } }
    vec2 d = vec2(sin(w), cos(w)), v = p - o, q = vec2(dot(v, d), dot(v, vec2(d.y, -d.x))) / l; q.y += 0.10 * (r3 - 0.5) * sin(q.x * 3.1416);
    float x = clamp(q.x, 0.0, 1.0), br = 0.5 * b * (bl ? pow(sin(3.1416 * pow(x, 0.62)), 0.8) : pow(sin(3.1416 * pow(x, 0.8)), 0.85) * (1.0 - 0.25 * x)), e = 0.0045 / l, ab = abs(q.y) - br, in_ = smoothstep(e, -e, ab) * step(0.0, q.x) * step(q.x, 1.0);
    // Schatten auf dem, was darunter liegt
    hell *= 1.0 - 0.42 * smoothstep(0.16, 0.0, ab) * step(-0.05, q.x) * step(q.x, 1.08) * (1.0 - in_);
    if (in_ < 0.003) continue;
    float li = 0.70 + 0.34 * r2 - 0.12 * (1.0 - x); li *= q.y * seite > 0.0 ? 1.08 : 0.88; li += 0.10 * smoothstep(0.045, 0.0, abs(q.y)) * (1.0 - x) - 0.05 * smoothstep(0.35, 0.0, abs(fract(x * 6.0 - abs(q.y) * 3.0) - 0.5)); li *= 1.0 - 0.22 * smoothstep(-0.10, 0.0, ab);
    if (bl) li = 0.92 + 0.14 * x - 0.30 * smoothstep(0.30, 0.05, x);
    hell = mix(hell, li, in_); ton = mix(ton, bl ? 1.0 : 0.15 + 0.55 * r3, in_); duenn = mix(duenn, bl ? 0.9 : 0.55 + 0.35 * r1, in_); a = max(a, in_);
  }
  gl_FragColor = vec4(clamp(hell, 0.0, 1.0), ton, duenn, a);
}`;

/** Malt das Bild. @returns {THREE.WebGLRenderTarget} texture: 512 × 512 mit Verkleinerungen (rund 1,4 MB) */
export function laubbild(r) {
  const T = new THREE.WebGLRenderTarget(SEITE, SEITE, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }), g = new THREE.PlaneGeometry(2, 2), m = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: MALEN, depthTest: false, depthWrite: false, toneMapped: false }), S = new THREE.Scene(), c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), q = new THREE.Mesh(g, m); q.frustumCulled = false; S.add(q);
  const war = r.getRenderTarget(), auto = r.autoClear, sh = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; r.autoClear = false; r.setRenderTarget(T); r.render(S, c); r.setRenderTarget(war); r.autoClear = auto; r.shadowMap.needsUpdate = sh; g.dispose(); m.dispose(); T.texture.anisotropy = 4; return T;
}

/** Im Vertex-Shader: aUv (< 0: Holz, ohne Bild) */
export const LAUB_VERTEX = 'attribute vec2 aUv;\nvarying vec2 vLaub;\n';
/** Im Fragment-Shader, nach der Farbe des Baums. In der Ferne schrumpft ein Blatt unter einen Bildpunkt; damit die Krone dann nicht durchsichtig wird, wächst die Deckung mit */
export const LAUB_FARBE = /* glsl */ `
{ vec2 pu = fwidth(vLaub) * ${SEITE}.0; if (vLaub.x > -0.5) { vec4 la = texture2D(tLaub, vLaub); diffuseColor.a = min(1.0, la.a * (1.0 + 0.32 * max(0.0, log2(max(pu.x, pu.y))))); diffuseColor.rgb *= la.r * 1.5 * mix(vec3(1.06, 1.0, 0.86), vec3(0.96, 1.0, 1.10), la.g); gwDuenn = 0.62 * la.b; tSkyVis *= 0.55 + 0.45 * la.r; } }
`;
/** Schatten mit Löchern: Tiefenstoff für Kronen */
export function laubTiefe(tex) {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); m.onBeforeCompile = (sh) => { sh.uniforms.tLaub = { value: tex }; sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${LAUB_VERTEX}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvLaub = aUv;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tLaub; varying vec2 vLaub;').replace('#include <map_fragment>', '#include <map_fragment>\nif (vLaub.x > -0.5 && texture2D(tLaub, vLaub).a < 0.4) discard;'); }; m.customProgramCacheKey = () => 'gw-laub-tiefe'; return m;
}
