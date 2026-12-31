// Alles, woraus das Innere besteht: Glasfasern, leuchtende Knoten, stilles dunkles Wasser als Boden, Schwebstoff, Schrift aus
// Licht. Jede dieser Sorten wird in einem einzigen Zug gezeichnet, egal wie viele es sind – deshalb darf ein Raum aus Tausenden
// Fasern bestehen, ohne dass ein Telefon warm wird. Beleuchtet wird nichts: Was leuchtet, leuchtet selbst.
//
// Gerechnet wird in Metern. Farben sind linear. Der Dunst (uDunst) nimmt allem mit der Entfernung das Licht.

import * as THREE from '../../../../vendor/three.min.js';

/** Gemeinsame Werte aller Stoffe, einmal je Bild gestellt (Licht.stelle) */
export const U = { uT: { value: 0 }, uPx: { value: 0.0015 }, uDunst: { value: 0.017 }, uP: { value: new THREE.Vector4(0, 0, 0, 1) }, uHaut: { value: new THREE.Color(0.3, 0.8, 1) }, uTief: { value: new THREE.Color(0.0035, 0.011, 0.019) }, uRinge: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) }, uAlles: { value: 1 } };
const ENDE = '\n#include <colorspace_fragment>\n}', DUNST = 'float dunst(float d) { return exp(-d * uDunst) * uAlles; }';
/** Die beiden Farben des Vorzeichens: warm verstärkt, kühl hemmt */
export const WARM = [1, 0.56, 0.2], KUEHL = [0.2, 0.5, 1];

const glut = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const inst = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
function band(teile) { const P = [], I = []; for (let i = 0; i <= teile; i++) P.push(i / teile, -1, 0, i / teile, 1, 0); for (let i = 0; i < teile; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); return g; }

// ─────────────────────────────────────────────────────────────────────────────── Fasern ──

const FASER_V = `attribute vec4 iA, iB, iC, iD; uniform float uT, uPx, uDunst, uAlles, uWelle, uRuhe, uSpiegel, uBlende; uniform vec3 uWarm, uKuehl; varying vec3 vC; varying vec2 vS; ${DUNST}
void main() {
  float t = position.x, u = 1.0 - t; vec3 a = iA.xyz, b = iB.xyz, q = vec3(iD.x, iB.w, iD.y); a.y *= uSpiegel; b.y *= uSpiegel; q.y *= uSpiegel; float w = sin(uT * 0.33 + iC.w * 40.0) * 0.14, z = cos(uT * 0.27 + iC.w * 23.0) * 0.14; if (iD.w < 0.5) q += vec3(w, z * 0.5, z);
  vec3 c = mix(a, b, 0.3) + q, d = mix(a, b, 0.7) + q, p = u * u * u * a + 3.0 * u * u * t * c + 3.0 * u * t * t * d + t * t * t * b, s = 3.0 * u * u * (c - a) + 6.0 * u * t * (d - c) + 3.0 * t * t * (b - d); if (uSpiegel < 0.0) p.x += sin(p.y * 2.1 + uT * 0.9) * 0.05;
  vec4 m = viewMatrix * vec4(p, 1.0); float l = length(m.xyz); vec3 r = normalize(cross(mat3(viewMatrix) * s, m.xyz)); float px = -m.z * uPx, dick = iA.w, x = uWelle - iC.y, puls = 0.0, spur = 0.0;
  if (iD.w < 0.5) { puls = exp(-pow((t - x) / 0.055, 2.0)); spur = t < x ? exp(-(x - t) * 0.85) : 0.0; } float sig = iC.z, breit = max(dick * (1.0 + 1.5 * puls * sig), px * 0.75), k = min(1.0, dick / max(breit, 1e-5)) * dunst(l) * smoothstep(0.25, 1.4, l) * uBlende; if (iD.w < 1.5) k *= smoothstep(0.0, 0.05, t) * 0.6 + 0.4;
  vec3 f = iC.x > 1.5 ? vec3(0.25, 0.75, 0.78) : iC.x > 0.0 ? uWarm : uKuehl; f = mix(f, f.brg, 0.12 * sin(iC.w * 31.0)); vC = (f * (iD.z * uRuhe + spur * sig * 0.85) + mix(f, vec3(1.0), 0.45) * puls * sig * 3.2) * k * (uSpiegel < 0.0 ? 0.28 : 1.0); vS = vec2(position.y, t); m.xyz += r * position.y * breit * 1.9; gl_Position = projectionMatrix * m;
}`, FASER_F = `varying vec3 vC; varying vec2 vS; void main() { float s = vS.x * vS.x; gl_FragColor = vec4(vC * (exp(-s * 9.0) + 0.22 * exp(-s * 2.6) - 0.016), 1.0);${ENDE}`;

/** Ein Bündel Glasfasern. Jede: von, bis, Dicke, Bogen (hebt die Mitte), Ausschlag zur Seite, Farbe nach Vorzeichen, Schicht, Signal */
export class Fasern {
  /** @param {object} o { max, teile: Abschnitte je Faser, spiegel: im Boden spiegeln } */
  constructor({ max, teile = 18, spiegel = true }) {
    const g = (this.g = band(teile)); this.max = max; for (const n of ['iA', 'iB', 'iC', 'iD']) g.setAttribute(n, inst(max, 4)); g.instanceCount = 0; this.n = 0; this.netz = new THREE.Group(); this.w = { uWelle: { value: -9 }, uRuhe: { value: 1 }, uBlende: { value: 1 }, uWarm: { value: new THREE.Color(...WARM) }, uKuehl: { value: new THREE.Color(...KUEHL) } };
    const stoff = (s) => new THREE.ShaderMaterial({ ...glut, side: THREE.DoubleSide, uniforms: { ...U, ...this.w, uSpiegel: { value: s } }, vertexShader: FASER_V, fragmentShader: FASER_F }); this.oben = new THREE.Mesh(g, stoff(1)); this.oben.frustumCulled = false; this.oben.renderOrder = 5; this.netz.add(this.oben); if (spiegel) { this.unten = new THREE.Mesh(g, stoff(-1)); this.unten.frustumCulled = false; this.unten.renderOrder = -4; this.netz.add(this.unten); }
  }
  leer() { this.n = 0; return this; }
  /** art: 0 Verbindung (mit Gedankenwelle), 1 Stängel, 2 Faden am Boden oder in der Luft. vz: > 0 warm, < 0 kühl, 2 neutral. @returns {number} Nummer der Faser */
  dazu(ax, ay, az, bx, by, bz, { dick = 0.02, bogen = 0, seite = 0, tief = 0, vz = 1, schicht = 0, signal = 0, ruhe = 0.1, art = 0, saat = Math.random() } = {}) { const i = this.n; if (i >= this.max) return -1; this.n++; const A = this.g.attributes, k = i * 4; A.iA.array.set([ax, ay, az, dick], k); A.iB.array.set([bx, by, bz, bogen], k); A.iC.array.set([vz, schicht, signal, saat], k); A.iD.array.set([seite, tief, ruhe, art], k); return i; }
  signal(i, s) { this.g.attributes.iC.array[i * 4 + 2] = s; }
  /** Nach Änderungen hinüberreichen. was: nur bestimmte Reihen (iA, iB, iC, iD) */
  fertig(was = ['iA', 'iB', 'iC', 'iD']) { this.g.instanceCount = this.n; for (const n of was) { const a = this.g.attributes[n]; a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; } return this; }
  dispose() { this.g.dispose(); for (const m of this.netz.children) m.material.dispose(); this.netz.removeFromParent(); }
}

// ─────────────────────────────────────────────────────────────────────────────── Knoten ──

const KNOTEN_V = `attribute vec4 iP, iE, iF; uniform float uT, uPx, uDunst, uAlles, uWelle, uSpiegel, uBlende; varying vec2 vQ; varying vec4 vE; varying vec3 vF; varying float vK; ${DUNST}
void main() { vec3 p = iP.xyz; p.y += sin(uT * 0.5 + iE.z * 50.0) * 0.04; p.y *= uSpiegel; vec4 m = viewMatrix * vec4(p, 1.0); float l = length(m.xyz), da = smoothstep(-0.12, 0.05, uWelle - iE.y), nach = exp(-max(0.0, uWelle - iE.y) * 0.5), blitz = exp(-pow((uWelle - iE.y) / 0.1, 2.0)); float a = abs(iE.x) * da * (0.35 + 0.65 * nach) + abs(iE.x) * blitz * 0.9; float r = max(iP.w * (1.0 + 0.35 * a), -m.z * uPx * 1.1); vK = min(1.0, iP.w / r) * dunst(l) * smoothstep(0.5, 1.6, l) * uBlende * (uSpiegel < 0.0 ? 0.3 : 1.0); vQ = position.xy * 3.4; vE = vec4(a, iE.w, iE.x, iE.z); vF = iF.rgb; m.xy += position.xy * r * 3.4; gl_Position = projectionMatrix * m; }`, KNOTEN_F = `uniform float uT; varying vec2 vQ; varying vec4 vE; varying vec3 vF; varying float vK;
void main() { float r = length(vQ); if (r > 3.35) discard; float a = vE.x, w = vE.y; vec3 c = vec3(0.0); float dicht = 0.0; if (r < 1.0) { float z = sqrt(1.0 - r * r), rand = pow(1.0 - z, 2.2); vec3 n = vec3(vQ, z); float glanz = pow(max(0.0, dot(n, normalize(vec3(-0.45, 0.65, 0.6)))), 42.0), gegen = pow(max(0.0, dot(n, normalize(vec3(0.4, -0.55, 0.5)))), 9.0); c = vF * (0.05 + 0.6 * rand + 0.22 * gegen) + vec3(0.75, 0.9, 1.0) * glanz * 0.55 + mix(vF, vec3(1.0), 0.35 + 0.3 * a) * exp(-r * r * 4.5) * (0.12 + 2.4 * a); dicht = 0.72 * smoothstep(1.0, 0.93, r); }
  c += vF * a * 0.55 * exp(-r * 1.55) * smoothstep(3.35, 1.6, r); if (w > 0.5 && w < 1.5) { float k = abs(r - 1.55 - 0.08 * sin(uT * 2.2)); c += vec3(0.9, 0.97, 1.0) * exp(-k * k * 160.0) * 0.8; } if (w > 1.5 && w < 2.5) { c *= 0.3; float k = abs(r - 1.3); c += vec3(0.75, 0.32, 0.4) * exp(-k * k * 260.0) * 0.9; } if (w > 2.5) { float k = abs(r - 1.7 - 0.25 * sin(uT * 1.6)); c += vec3(1.0, 0.8, 0.45) * (exp(-k * k * 60.0) * 0.7 + exp(-r * 1.1) * 0.35); } gl_FragColor = vec4(c * vK, dicht * vK);${ENDE}`;
/** Viele gläserne Perlen. Jede: Ort, Halbmesser, Erregung, Schicht (wann die Welle ankommt), Marke (1 greifbar, 2 stumm, 3 gesucht), Farbe */
export class Knoten {
  constructor({ max, spiegel = true }) {
    const g = (this.g = new THREE.InstancedBufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const n of ['iP', 'iE', 'iF']) g.setAttribute(n, inst(max, 4)); g.instanceCount = 0; this.n = 0; this.max = max; this.netz = new THREE.Group(); this.w = { uWelle: { value: 99 }, uBlende: { value: 1 } };
    const stoff = (s) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...U, ...this.w, uSpiegel: { value: s } }, vertexShader: KNOTEN_V, fragmentShader: KNOTEN_F }); this.oben = new THREE.Mesh(g, stoff(1)); this.oben.frustumCulled = false; this.oben.renderOrder = 6; this.netz.add(this.oben); if (spiegel) { this.unten = new THREE.Mesh(g, stoff(-1)); this.unten.frustumCulled = false; this.unten.renderOrder = -3; this.netz.add(this.unten); }
  }
  leer() { this.n = 0; return this; }
  dazu(x, y, z, r, f, { erregt = 0, schicht = 0, marke = 0, saat = Math.random() } = {}) { const i = this.n; if (i >= this.max) return -1; this.n++; const A = this.g.attributes, k = i * 4; A.iP.array.set([x, y, z, r], k); A.iE.array.set([erregt, schicht, saat, marke], k); A.iF.array.set([f[0], f[1], f[2], 0], k); return i; }
  setz(i, x, y, z) { const P = this.g.attributes.iP.array, k = i * 4; P[k] = x; P[k + 1] = y; P[k + 2] = z; }
  erregt(i, e) { this.g.attributes.iE.array[i * 4] = e; }
  marke(i, m) { this.g.attributes.iE.array[i * 4 + 3] = m; }
  fertig(was = ['iP', 'iE', 'iF']) { this.g.instanceCount = this.n; for (const n of was) { const a = this.g.attributes[n]; a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; } return this; }
  dispose() { this.g.dispose(); for (const m of this.netz.children) m.material.dispose(); this.netz.removeFromParent(); }
}

// ───────────────────────────────────────────────────────────── Wasser, Ferne, Schwebstoff ──

/** Der Boden: stilles schwarzes Wasser. Schritte ziehen Ringe, um einen selbst liegt ein Schein, feine Lichtnetze wandern */
export function wasser() {
  const g = new THREE.CircleGeometry(1, 72); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ depthWrite: false, uniforms: { ...U, uRaum: { value: new THREE.Vector4(0, 0, 0, 0) } }, vertexShader: 'varying vec3 vW; varying float vL; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 m = viewMatrix * w; vL = length(m.xyz); gl_Position = projectionMatrix * m; }',
    fragmentShader: `uniform float uT, uDunst, uAlles; uniform vec4 uP, uRinge[6]; uniform vec3 uHaut, uTief; varying vec3 vW; varying float vL; ${DUNST}
    float netz(vec2 p) { vec2 q = p; float s = 1.0; for (int i = 0; i < 4; i++) { float f = float(i); q = p + vec2(cos(uT * 0.21 - q.x + f) + sin(uT * 0.17 + q.y), sin(uT * 0.19 - q.y) + cos(uT * 0.23 + q.x + f * 1.7)); s += 1.0 / length(vec2(p.x / (sin(q.x) * 170.0 + 1e-3), p.y / (cos(q.y) * 170.0 + 1e-3))); } return pow(clamp(1.15 - pow(max(s / 4.0, 0.0), 1.25) * 0.0082, 0.0, 1.0), 7.0); }
    void main() { vec2 p = vW.xz; float d = distance(p, uP.xz), schein = exp(-d * d * 0.3) * 0.036 + exp(-d * 0.7) * 0.022; vec3 c = uTief * 0.75; float nah = exp(-vL * 0.055); c += vec3(0.05, 0.14, 0.2) * netz(p * 0.62) * 0.2 * nah; c += uHaut * schein * uP.w; for (int i = 0; i < 6; i++) { vec4 r = uRinge[i]; float a = uT - r.z; if (a < 0.0 || a > 3.2) continue; float e = distance(p, r.xy) - a * 1.9 - 0.15; c += (uHaut * 0.6 + 0.2) * (exp(-e * e * 38.0) + 0.45 * exp(-(e + 0.55) * (e + 0.55) * 60.0)) * exp(-a * 1.5) * 0.34 * r.w; } gl_FragColor = vec4(mix(uTief * 1.95 * uAlles, c, dunst(vL * 0.62)), 1.0);${ENDE}` })); m.renderOrder = -8; m.frustumCulled = false; m.scale.setScalar(260); return m;
}
/** Die Ferne: tiefes Blau, das nach oben heller wird, mit langsamen Lichtbahnen wie unter Wasser */
export function ferne() { const m = new THREE.Mesh(new THREE.SphereGeometry(300, 40, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { ...U }, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }', fragmentShader: `uniform float uT, uAlles; uniform vec3 uTief; varying vec3 vD; void main() { vec3 d = normalize(vD); float h = d.y, a = atan(d.x, d.z), o = smoothstep(-0.05, 1.0, h); float s = pow(0.5 + 0.5 * sin(a * 7.0 + 1.3 * sin(a * 3.0 + uT * 0.05) + uT * 0.04), 3.0) * pow(0.5 + 0.5 * sin(a * 17.0 - uT * 0.06), 2.0); vec3 c = uTief * (0.75 + 1.3 * exp(-abs(h) * 9.0)) + vec3(0.012, 0.05, 0.072) * pow(o, 1.5) + vec3(0.02, 0.07, 0.09) * s * smoothstep(0.12, 0.75, h) * 0.6; gl_FragColor = vec4(c * uAlles, 1.0);${ENDE}` })); m.frustumCulled = false; m.renderOrder = -9; return m; }
/** Schwebstoff: feiner Schnee, der um den Betrachter treibt, wohin er auch geht */
export function schwebstoff(n = 620) { const g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), S = new Float32Array(n); for (let i = 0; i < n; i++) { P[i * 3] = Math.random() * 40; P[i * 3 + 1] = Math.random() * 16; P[i * 3 + 2] = Math.random() * 40; S[i] = Math.random(); } g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 1)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ ...glut, uniforms: { ...U }, vertexShader: `attribute float aS; uniform float uT, uPx, uDunst, uAlles; varying float vA; ${DUNST} void main() { vec3 b = vec3(40.0, 16.0, 40.0), p = position + vec3(sin(uT * 0.11 + aS * 60.0), uT * (0.05 + 0.09 * aS), cos(uT * 0.13 + aS * 40.0)); p = mod(p - cameraPosition + b * 0.5, b) - b * 0.5 + cameraPosition; vec4 m = viewMatrix * vec4(p, 1.0); float l = length(m.xyz), r = 0.006 + 0.016 * aS * aS; vA = dunst(l) * smoothstep(0.4, 1.6, l) * smoothstep(20.0, 12.0, l) * smoothstep(0.02, 0.5, p.y) * (0.35 + 0.65 * sin(uT * 0.7 + aS * 90.0) * sin(uT * 0.7 + aS * 90.0)); gl_Position = projectionMatrix * m; gl_PointSize = clamp(r * 3.0 / (uPx * l), 1.6, 26.0); }`, fragmentShader: `varying float vA; void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float d = dot(q, q); gl_FragColor = vec4(vec3(0.42, 0.72, 0.8) * max(0.0, exp(-d * 4.0) - 0.02) * vA * 0.5, 1.0);${ENDE}` })); m.frustumCulled = false; m.renderOrder = 7; return m; }

// ─────────────────────────────────────────────────────────────────── Dinge aus der Welt ──

/** Der Stoff für echte Werke: weiches Licht von oben, ein heller Saum, und sie wachsen (uWuchs 0…1) von unten nach oben aus dem Licht heraus */
export function dingStoff({ saum = [0.35, 0.75, 1] } = {}) {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { ...U, uWuchs: { value: 1 }, uHoch: { value: 1 }, uSaum: { value: new THREE.Color(...saum) }, uGlas: { value: 0 }, uHell: { value: 1 } }, vertexShader: 'attribute vec3 color; uniform float uHoch; varying vec3 vN, vV, vF; varying float vH, vL; void main() { vec4 w = modelMatrix * vec4(position, 1.0), m = viewMatrix * w; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); vF = color; vH = position.y / max(uHoch, 1e-4); vL = length(m.xyz); gl_Position = projectionMatrix * m; }',
    fragmentShader: `uniform float uT, uWuchs, uDunst, uAlles, uGlas, uHell; uniform vec3 uSaum, uTief; varying vec3 vN, vV, vF; varying float vH, vL; ${DUNST} void main() { float g = uWuchs * 1.12 - 0.06 - vH; if (g < 0.0) discard; vec3 n = normalize(vN), v = normalize(vV); if (dot(n, v) < 0.0) n = -n; float o = 0.5 + 0.5 * n.y, l = max(0.0, dot(n, normalize(vec3(0.35, 0.8, 0.45)))), r = pow(1.0 - max(0.0, dot(n, v)), 2.6); vec3 c = (vF * 1.15 + 0.012) * (vec3(0.26, 0.38, 0.5) * (0.5 + 0.8 * o) + vec3(1.0, 0.95, 0.86) * l * 1.15) * uHell + uSaum * r * (0.5 + 0.5 * uGlas) * (0.6 + 0.4 * uHell); float s = exp(-g * 26.0) * step(uWuchs, 0.995); c = mix(c, vec3(0.0), uGlas * 0.55) + uSaum * uGlas * (0.05 + 0.05 * sin(vH * 90.0 - uT * 2.0)) + (uSaum + 0.35) * s * 1.7; float f = dunst(vL); gl_FragColor = vec4(mix(uTief * uAlles, c, f), 1.0 - uGlas * 0.35);${ENDE}` });
}
/** Ein Netz aus der Schöpfung (position, normal, color 0…255 linear, index) als Geometrie */
export function dingForm(m) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(m.position), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(m.normal), 3)); const c = new Float32Array(m.color.length); for (let i = 0; i < c.length; i++) c[i] = m.color[i] / 255; g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(new THREE.BufferAttribute(m.index.length && Math.max(...[m.position.length / 3]) > 65535 ? Uint32Array.from(m.index) : Uint16Array.from(m.index), 1)); return g; }

// ───────────────────────────────────────────────────────────────────── Schrift aus Licht ──

const ZEICHEN = ' ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789ÄÖÜäöüßéèàâêîôûç.,:;!?+-−–*/=<>()[]{}\'"’„“%&#_|~^·…→←↑↓×≈½°';
let atlas = null;
/** Alle Zeichen einmal gemalt, in zwei Schnitten: 0 fließend, 1 gleich breit (für Quelltext) */
function malAtlas() {
  if (atlas) return atlas; const N = 1024, Z = 64, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: false }), wo = [new Map(), new Map()]; c.width = c.height = N; x.fillStyle = '#000'; x.fillRect(0, 0, N, N); x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; let px = 2, py = 2; const nur = [...new Set(ZEICHEN)];
  for (const [art, schrift] of [[0, '500 46px "Hanken Grotesk", system-ui, sans-serif'], [1, '500 38px ui-monospace, Menlo, Consolas, monospace']]) { x.font = schrift; const fest = art ? x.measureText('0').width : 0; for (const z of nur) { const b = Math.max(1, x.measureText(z).width), w = Math.ceil(b) + 8; if (px + w > N - 2) { px = 2; py += Z; } x.fillText(z, px + 4, py + 46); wo[art].set(z, [px / N, 1 - (py + Z - 4) / N, (px + w) / N, 1 - (py - 0) / N, w / 46, (fest || b) / 46]); px += w + 2; } px = 2; py += Z; }
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 2; t.colorSpace = THREE.NoColorSpace; return (atlas = { t, wo });
}
/** Schrift, die in der Luft steht und einem zugewandt bleibt. Alle Tafeln zusammen sind ein Zug. */
export class Schrift {
  constructor({ max = 5000 } = {}) {
    const A = malAtlas(), g = (this.g = new THREE.InstancedBufferGeometry()); this.A = A; this.max = max; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const n of ['iO', 'iR', 'iV', 'iG']) g.setAttribute(n, inst(max, 4)); g.instanceCount = 0; this.tafeln = new Map(); this.neu = true;
    this.netz = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...glut, uniforms: { ...U, uB: { value: A.t } }, vertexShader: `attribute vec4 iO, iR, iV, iG; uniform float uT, uDunst, uAlles; varying vec2 vU; varying vec3 vC; ${DUNST} void main() { vec3 o = iO.xyz; vec4 m = viewMatrix * vec4(o, 1.0); float l = length(m.xyz), an = clamp((uT - iO.w) * 3.2, 0.0, 1.0), k = an * an * (3.0 - 2.0 * an); vec3 hoch = vec3(0.0, 1.0, 0.0), rechts = normalize(cross(vec3(0.0, 1.0, 0.0), normalize(vec3(cameraPosition.x - o.x, 0.0, cameraPosition.z - o.z) + vec3(1e-4)))); float steil = smoothstep(0.3, 0.5, abs(viewMatrix[1][2])); rechts = normalize(mix(rechts, vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), steil)); hoch = normalize(mix(hoch, vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), steil)); vec2 q = iR.xy + position.xy * iR.zw; vec3 p = o + rechts * q.x + hoch * (q.y - (1.0 - k) * 0.12); vU = mix(iV.xy, iV.zw, position.xy); vC = iG.rgb * abs(iG.a) * k * (1.0 + 1.6 * (1.0 - an)) * dunst(l * 0.8) * smoothstep(0.3, 1.2, l); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); if (iG.a < 0.0) gl_Position.z = -gl_Position.w * 0.98; }`, fragmentShader: `uniform sampler2D uB; varying vec2 vU; varying vec3 vC; void main() { float a = texture2D(uB, vU).r; a = smoothstep(0.1, 0.75, a) + 0.18 * smoothstep(0.0, 0.3, a); if (a < 0.01) discard; gl_FragColor = vec4(vC * a, 1.0);${ENDE}` })); this.netz.frustumCulled = false; this.netz.renderOrder = 9;
  }
  /** Eine Tafel stellen oder ersetzen. o: { x, y, z, gross: Zeilenhöhe in Metern, farbe, a, fest: gleich breit, mitte, dx: Versatz nach rechts, vorn: nie verdeckt, zeit: ab wann sie erscheint, takt: Sekunden je Zeichen, farben: (Zeile, Spalte, Zeichen) → Farbe } */
  setz(id, text, o) { const alt = this.tafeln.get(id); if (alt && alt.text === text && alt.o.a === (o.a ?? 1) && alt.o.farbe === o.farbe) { if (alt.o.x !== o.x || alt.o.y !== o.y || alt.o.z !== o.z) { Object.assign(alt.o, { x: o.x, y: o.y, z: o.z }); this.neu = true; } return; } this.tafeln.set(id, { text, o: { gross: 0.2, farbe: [0.8, 0.92, 1], mitte: true, takt: 0, zeit: alt && !o.frisch ? alt.o.zeit : U.uT.value, ...o, a: o.a ?? 1 } }); this.neu = true; }
  weg(id) { if (this.tafeln.delete(id)) this.neu = true; }
  wegMit(anfang) { for (const k of [...this.tafeln.keys()]) if (k.startsWith(anfang)) { this.tafeln.delete(k); this.neu = true; } }
  /** Schreibt um, wenn sich etwas geändert hat */
  frame() {
    if (!this.neu) return; this.neu = false; const { iO, iR, iV, iG } = this.g.attributes; let n = 0; for (const { text, o } of this.tafeln.values()) { const W = this.A.wo[o.fest ? 1 : 0], Z = text.split('\n'), s = o.gross; let k = 0; Z.forEach((zeile, r) => { let x = 0; if (o.mitte) { for (const c of zeile) x += (W.get(c) || W.get('?'))[5]; x = -x * s * 0.5; } let sp = 0; for (const c of zeile) { const w = W.get(c) || W.get('?'); if (c !== ' ' && n < this.max) { const f = o.farben?.(r, sp, c) || o.farbe, i = n * 4; iO.array.set([o.x, o.y, o.z, o.zeit + k * o.takt], i); iR.array.set([x + (o.dx || 0) - (4 / 46) * s, -r * s * 1.3 - 0.3 * s, w[4] * s, (60 / 46) * s], i); iV.array.set([w[0], w[1], w[2], w[3]], i); iG.array.set([f[0], f[1], f[2], o.vorn ? -o.a : o.a], i); n++; } x += w[5] * s; sp++; k++; } }); }
    this.g.instanceCount = n; this.netz.visible = n > 0; for (const a of [iO, iR, iV, iG]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }
  dispose() { this.g.dispose(); this.netz.material.dispose(); this.netz.removeFromParent(); }
}
/** Ein Text, umbrochen auf höchstens so viele Zeichen je Zeile */
export function umbruch(text, breit, zeilen = 99) { const aus = []; for (const q of String(text).split('\n')) { let z = ''; for (const w of q.split(' ')) { if ((z + ' ' + w).trim().length > breit && z) { aus.push(z); z = w; } else z = (z ? z + ' ' : '') + w; while (z.length > breit) { aus.push(z.slice(0, breit)); z = z.slice(breit); } } aus.push(z); } return aus.length > zeilen ? [...aus.slice(0, zeilen - 1), '…'] : aus; }
