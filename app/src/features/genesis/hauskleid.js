// Das Kleid der Häuser (haeuser.js): Fotos auf Mauern, Balken, Dächern und Dielen, Zimmer hinter den Scheiben, Regen, Moos und Licht am Abend.
//
// Jede Fläche bringt ihren Stoff mit und die Richtung ihrer Maserung. Darum liegt das Foto immer richtig: Ziegelreihen laufen waagrecht den Hang hinauf, die Jahre eines Balkens folgen ihm auch in der Strebe.
// Hinter einer Scheibe ist nichts gebaut. Die Grafikkarte denkt sich je Fenster ein Zimmer: Sie verfolgt den Blick bis an Rückwand, Boden oder Decke und malt, was dort steht. Davor hängen Vorhänge, darauf spiegelt sich der Himmel.

import * as THREE from '../../../vendor/three.min.js';
import { base, isPBR } from '../../render/materials/common.js';
import { gewand } from './stoff.js';
import { KORN } from './boden.js';
import { LAGE, bodenFotoU } from './bodenfotos.js';
import { lagen } from './haeuser.js';

const PARS = () => /* glsl */ `
uniform vec4 uHaus; varying vec4 vSt; varying vec3 vLn, vLp; varying vec2 vDr;
${isPBR() ? KORN : ''}
vec3 gwInsHaus(vec3 v) { return vec3(vDr.x * v.x - vDr.y * v.z, v.y, vDr.y * v.x + vDr.x * v.z); }
vec3 gwInsFreie(vec3 v) { return vec3(vDr.x * v.x + vDr.y * v.z, v.y, vDr.x * v.z - vDr.y * v.x); }
// Ein Zimmer hinter der Scheibe. q: Stelle im Fenster (0 … 1), m: Breite und Höhe, d: Blick (rechts, hoch, hinein), z: Zufall des Fensters
vec3 gwZimmer(vec2 q, vec2 m, vec3 d, float z) {
  vec3 P = vec3((q.x - 0.5) * m.x, q.y * m.y, 0.0), A = vec3(-1.9 + 0.8 * z, -0.95, 0.0), B = vec3(1.3 + 0.9 * z, 1.62, 3.1 + 1.2 * fract(z * 5.3)), e = max(abs(d), vec3(1e-4)) * vec3(d.x < 0.0 ? -1.0 : 1.0, d.y < 0.0 ? -1.0 : 1.0, 1.0);
  vec3 T = (mix(A, B, step(vec3(0.0), e)) - P) / e; float t = min(T.x, min(T.y, T.z)); vec3 Q = P + d * t, w = fract(vec3(z * 7.13, z * 3.71, z * 11.9)); vec3 c = mix(vec3(0.55, 0.47, 0.36), vec3(0.4, 0.46, 0.44), step(0.55, w.x));
  if (t == T.y) c = d.y < 0.0 ? vec3(0.2, 0.12, 0.07) * (0.8 + 0.4 * step(0.5, fract(Q.x * 6.0))) : vec3(0.62, 0.6, 0.55);
  else if (t == T.z) { vec2 f = vec2(Q.x - (w.y - 0.5) * 1.6, Q.y); if (abs(f.x) < 0.55 && f.y < 0.95) c = vec3(0.16, 0.09, 0.05) * (0.7 + 0.5 * step(0.04, abs(f.x))); else if (abs(f.x + 1.15) < 0.24 && abs(f.y - 0.75) < 0.32) c = abs(f.x + 1.15) < 0.2 && abs(f.y - 0.75) < 0.28 ? mix(vec3(0.3, 0.34, 0.2), vec3(0.34, 0.42, 0.55), step(0.78 + 0.05 * sin(f.x * 20.0), f.y)) : vec3(0.25, 0.16, 0.07); }
  else { float s = (Q.z - 1.6) * (d.x < 0.0 ? 1.0 : -1.0); if (abs(s) < 0.42 && Q.y < 1.0) c = vec3(0.24, 0.13, 0.07); }
  float an = step(0.42, w.z), l = 0.05 + 0.16 * exp(-Q.z * 0.75), L = length(Q - vec3(0.2, 1.1, 1.8)); return c * (l * (1.0 - 0.85 * uNight) + vec3(1.0, 0.63, 0.32) * (uNight * an * 1.5 / (0.9 + L * L)));
}
`;
const KLEID = () => /* glsl */ `
{ int S = int(vSt.x + 0.5); float hi = vSt.w / 255.0, oD = length(vTerraWPos - cameraPosition), aussen = smoothstep(0.5, 0.58, hi); vec3 n = normalize(vLn), p = vLp, r = abs(n.y) > 0.96 ? vec3(1.0, 0.0, 0.0) : normalize(vec3(n.z, 0.0, -n.x)), t = cross(n, r), f = diffuseColor.rgb; tSkyVis = mix(hi * 0.42, hi, aussen); gwSpec = 0.45; tRough = 0.85;
  if (S == 7) { // Glas
    vec2 q = vColor.rg, m = vSt.yz * 0.01; float z = vColor.b; vec3 V = normalize(vTerraWPos - cameraPosition), v = gwInsHaus(V), d = vec3(dot(v, r), v.y, max(0.02, -dot(v, n))), R = reflect(V, normalize(vTerraN)); float F = 0.05 + 0.75 * pow(1.0 - clamp(-dot(v, n), 0.0, 1.0), 4.0);
    float auf = 0.17 + 0.13 * fract(z * 9.7), s = min(q.x, 1.0 - q.x), falte = 0.5 + 0.5 * sin(q.x * m.x * 95.0 + 2.0 * sin(q.y * 5.0 + z * 40.0)), saum = auf * (0.72 + 0.5 * q.y * q.y) , vor = smoothstep(saum + 0.02, saum, s); vor = max(vor, step(0.42, fract(z * 4.3)) * smoothstep(0.8, 0.83, q.y + 0.012 * sin(q.x * m.x * 60.0)));
    vec3 tuch = mix(vec3(0.72, 0.7, 0.64), fract(z * 6.1) < 0.5 ? vec3(0.5, 0.12, 0.09) : vec3(0.3, 0.38, 0.42), step(0.72, fract(z * 13.7))) * (0.45 + 0.6 * falte); vec3 zi = gwZimmer(q, m, d, z); diffuseColor.rgb = tuch * vor * 0.5; totalEmissiveRadiance += zi * (1.0 - vor) + tuch * vor * vec3(1.0, 0.66, 0.36) * (uNight * step(0.42, fract(z * 11.9)) * 0.16); vec3 hr = R.y > 0.0 ? terraSkyColor(normalize(vec3(R.x, max(R.y, 0.02), R.z))) : vec3(0.05, 0.06, 0.04) * (1.0 - uNight); hr = hr / (1.0 + 1.3 * dot(hr, vec3(0.3333))); totalEmissiveRadiance += hr * F * hi * 0.9; tRough = 0.14; gwSpec = 0.07; tSkyVis = 0.8; tNormalW += gwInsFreie(r * (fract(z * 17.3) - 0.5) + t * (fract(z * 23.9) - 0.5)) * 0.07; }
  else {
    float w = vSt.y * (3.14159265 / 255.0), cw = cos(w), sw = sin(w); vec3 g = cw * r + sw * t, h = cw * t - sw * r; vec2 uv = vec2(dot(p, g), -dot(p, h)); vec3 N = vec3(0.0); float hoch = 0.5;
${isPBR() ? /* glsl */ `
    int L = S == 1 ? int(uHaus.x + 0.5) : S == 2 ? int(uHaus.y + 0.5) : S == 3 ? int(uHaus.z + 0.5) : S == 5 || S == 6 || S == 9 ? ${LAGE.bretter} : S == 8 || S == 11 ? ${LAGE.putz} : S == 12 ? ${LAGE.altziegel} : -1;
    if (L >= 0 && uFo > 0.01) { vec4 B = uBd[L]; vec3 m = max(uBm[L].rgb, vec3(0.012)); float da = uFo * uBm[L].w, s = 1.0 / B.y, echt = L == ${LAGE.putz} ? 0.12 : L == ${LAGE.backstein} || L == ${LAGE.altziegel} ? 0.26 : S == 5 ? 0.3 : S == 6 ? 0.0 : S == 3 ? 0.45 : 0.55, kon = S == 6 ? 0.28 : S == 8 ? 0.5 : S == 11 ? 1.15 : 1.0, fern = smoothstep(50.0, 160.0, oD); vec2 q = uv * s, ex = dFdx(uv) * s, ey = dFdy(uv) * s; if (S > 4) q += vec2(fract(vSt.z * 0.371), fract(vSt.z * 0.617)); if (max(abs(ex.x) + abs(ex.y), abs(ey.x) + abs(ey.y)) > 0.5) { ex *= 0.0; ey *= 0.0; }
      vec4 c = textureGrad(tFa, vec3(q, B.x), ex, ey), k = textureGrad(tFo, vec3(q, B.x), ex, ey); vec3 a = bfLin(c.rgb) * mix(1.0, c.a, 0.75); a = m * pow(max(a / m, vec3(0.02)), vec3(kon)); vec2 o = k.xy * 2.0 - 1.0; float st = S == 6 ? 0.35 : S == 8 ? 0.6 : 1.0; N = (g * o.x - h * o.y) * (st * da * (1.0 - 0.5 * fern)); hoch = k.a; f = mix(f, gwEcht(f, a, m, echt), da); tRough = mix(0.85, S == 6 ? 0.42 + 0.2 * k.z : clamp(k.z + (S == 3 ? 0.0 : 0.12), 0.45, 1.0), da); gwSpec = S == 6 ? 0.6 : 0.34; }
` : ''}
    if (S == 10) { tRough = 0.42; gwSpec = 0.9; f *= 0.85 + 0.3 * terraNoise(uv * 7.0); }
    if (S == 13) { gwDurch = 0.6; f *= 0.8 + 0.4 * terraNoise(p.xz * 31.0); }
    if (S == 14) { vec2 k = abs(fract(uv * vec2(4.6, 4.6)) - 0.5); float fu = smoothstep(0.47, 0.49, max(k.x, k.y)); f = mix(f * (0.85 + 0.3 * terraNoise(floor(uv * 4.6) * 3.7)), vec3(0.3, 0.28, 0.25), 0.7 * fu); tRough = mix(0.16, 0.8, fu); gwSpec = 0.9; }
    // Wetter: der Sockel ist dunkel vom Spritzwasser, unter Bänken und Traufen laufen Fahnen, die Sonnenseite bleicht aus, in den Fugen sitzt Moos
    if (aussen > 0.01 && S != 4 && S != 13) { float y = p.y - 1.0, x = dot(p, r), spr = smoothstep(0.75, 0.0, y + 0.35 * terraNoise(vec2(x * 1.7, uHaus.w))) * step(S == 3 ? 9.0 : 0.0, 1.0), fahne = smoothstep(0.5, 0.86, terraNoise(vec2(x * 3.1 + uHaus.w, y * 0.32))) * (abs(n.y) < 0.4 ? 1.0 : 0.0), fleck = smoothstep(0.42, 0.78, terraNoise(vec2(x, y) * 0.8 + uHaus.w * 1.7)); f *= 1.0 - aussen * (0.34 * spr + 0.2 * fahne); f = mix(f, vec3(dot(f, vec3(0.2126, 0.7152, 0.0722))) * vec3(1.04, 1.0, 0.92), 0.16 * fleck * aussen);
      float mo = aussen * smoothstep(0.52, 0.8, terraNoise(p.xz * 1.3 + p.y * 0.7) * 0.6 + 0.3 * (S == 3 ? 0.85 : max(n.y, 0.0)) + 0.35 * smoothstep(0.8, 0.0, y) * step(float(S), 2.5)) * smoothstep(0.62, 0.36, hoch) * (S == 6 || S == 10 ? 0.0 : 1.0); f = mix(f, vec3(0.07, 0.09, 0.02), 0.62 * mo); }
    diffuseColor.rgb = f; tNormalW += gwInsFreie(N) * 0.95;
    if (S == 4) { diffuseColor.rgb = f * 0.6; totalEmissiveRadiance += f * (0.12 + 2.4 * uNight); }
    if (aussen < 0.99) totalEmissiveRadiance += f * (1.0 - aussen) * (vec3(0.035, 0.036, 0.034) * (1.0 - uNight) + vec3(1.0, 0.6, 0.3) * (0.42 * uNight));
  } }
`;
const VPARS = 'attribute vec4 aStein; varying vec4 vSt; varying vec3 vLn, vLp; varying vec2 vDr;\n';
/** Stoff eines Hauses. plan: von haeuser.js, oder null für Dinge auf dem Dorfplatz */
export function hausstoff(shared, plan) {
  const L = plan ? lagen(plan).map((n) => LAGE[n]) : [LAGE.bretter, LAGE.bruchstein, LAGE.dachstein];
  return gewand(base({ vertexColors: true, side: THREE.FrontSide, roughness: 0.85 }), { key: 'gw-haus-echt', uniforms: { ...shared, uHaus: { value: new THREE.Vector4(...L, plan ? (plan.saat >>> 5) % 17 : 3) }, ...(isPBR() ? bodenFotoU : {}) }, vertexPars: VPARS, vertexBegin: 'vec3 transformed = position; vLp = position;\n', vertexMain: 'vSt = aStein; vLn = objectNormal; vDr = normalize(vec2(instanceMatrix[0].x, instanceMatrix[0].z) + 1e-5);\n', fragmentPars: PARS(), fragmentColor: KLEID() });
}
/** Netz aus dem Baukasten */
export function hausnetz(m) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.normal, 3)); g.setAttribute('color', new THREE.BufferAttribute(m.color, 3, true)); g.setAttribute('aStein', new THREE.BufferAttribute(m.steine, 4)); g.setIndex(new THREE.BufferAttribute(m.index, 1)); return g; }
/** Dasselbe Netz für das kleine Bild aus der Ferne: Scheiben sind dunkel, Lampen hell */
export function bildnetz(m) { const c = m.color.slice(); for (let i = 0; i < m.steine.length / 4; i++) if (m.steine[i * 4] === 7) { c[i * 3] = 14; c[i * 3 + 1] = 20; c[i * 3 + 2] = 26; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.normal, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3, true)); g.setIndex(new THREE.BufferAttribute(m.index, 1)); return g; }
