// Der Himmel hinter allem: das echte Milchstraßen-Panorama (ESO/S. Brunier – ein Foto-Mosaik des
// ganzen Himmels) und, für den Orbit-Globus, die Katalogsterne als Lichtpunkte in ihrer Richtung.
//
// Die Lage des Panoramas ist nicht angenommen, sondern am Sternkatalog geprüft und angepasst
// (tools/assets/scripts/space-skycheck.mjs): meta.frame im Bibliothekseintrag "milkyway" dreht
// äquatoriale Richtungen (J2000) ins Bildsystem. Wer den Himmel nutzt, sagt nur noch, wie
// äquatoriale Richtungen in seine Szene kommen (setFrame).

import * as THREE from '../../vendor/three.min.js';
import { latLonSphere, spaceTexture, spaceTier, loadSpaceArea, spaceItem } from './shared.js';

const OBL = 23.4392911 * Math.PI / 180;
/** Äquatorial (J2000) → Kosmos-Szene (Ekliptik, dann Achsen x, z, −y). Zeilen einer 3×3-Matrix. */
export const EQ_TO_COSMOS = [[1, 0, 0], [0, -Math.sin(OBL), Math.cos(OBL)], [0, -Math.cos(OBL), -Math.sin(OBL)]];
/** Äquatorial → erdfest (y = Nordpol, z = 0° Länge, x = 90° Ost) bei Sternzeit theta [rad] in Greenwich. */
export function eqToEarthFixed(theta, out = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]) {
  const c = Math.cos(theta), s = Math.sin(theta);
  out[0][0] = -s; out[0][1] = c; out[0][2] = 0; out[1][0] = 0; out[1][1] = 0; out[1][2] = 1; out[2][0] = c; out[2][1] = s; out[2][2] = 0;
  return out;
}

const SKY_VERT = /* glsl */ `
uniform vec3 uWarp;            // Flugrichtung × Stärke: zieht den Himmel nach vorn zusammen (Aberration)
uniform float uRadius;
varying vec3 vOrt;
void main() {
  vOrt = position;
  vec3 d = normalize((modelMatrix * vec4(position, 0.0)).xyz);
  float b = length(uWarp);
  if (b > 0.001) { vec3 h = uWarp / b; d = normalize(d + h * b * (1.0 + dot(d, h))); }
  gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + d * uRadius, 1.0);
}`;
const SKY_FRAG = /* glsl */ `
uniform sampler2D tSky; uniform float uGain;
varying vec3 vOrt;
// Die Bildkoordinate wird je Bildpunkt aus der Blickrichtung gerechnet, nicht zwischen den Ecken des Netzes gemittelt; das verzöge das Panorama um seine Pole.
// Zu den Polen hin sind die Sterne in der Plattkarte zu schmal aufgenommen. Beim Zurückrechnen auf die Kugel wurden sie darum zu Strichen, um so deutlicher, je näher man hinsieht. Hier
// bekommt das Bild zwei Teile: das Leuchten der Milchstraße, in alle Richtungen gleich weich (in der Breite so viel öfter abgelesen, wie die Karte dort gestreckt ist), und darauf jeden
// Stern des Fotos an seinem Ort, in der Breite zu einem runden Punkt ergänzt. Die Stufe folgt allein der Höhe, darum gibt es auch keine Naht.
void main() {
  vec3 o = normalize(vOrt); vec2 g = vec2(textureSize(tSky, 0)); float u = atan(o.x, o.z) * 0.15915494 + 0.5, v = acos(clamp(o.y, -1.0, 1.0)) * 0.31830989, m = length(vec2(dFdx(v), dFdy(v))) * g.y;
  float nah = smoothstep(1.0, 0.45, m), k = log2(max(m, 1.0)) + 2.0 * nah, zug = min(1.0 / sqrt(max(1.0 - o.y * o.y, 1e-4)), 9.0), n = clamp(floor(zug + 0.6), 1.0, 9.0), w = exp2(k) / g.x; vec3 c = vec3(0.0);
  for (float i = 0.0; i < 9.0; i += 1.0) { if (i >= n) break; c += textureLod(tSky, vec2(u + (i - 0.5 * n + 0.5) * w, v), k).rgb; } c /= n;
  if (nah > 0.0) {
    vec3 s = vec3(0.0); float h = 0.5 * zug + 0.5;
    for (float i = -5.0; i <= 5.0; i += 1.0) { float q = i / h; if (abs(q) < 1.0) s = max(s, textureLod(tSky, vec2(u + i / g.x, v), 0.0).rgb * (1.0 - q * q)); }
    c += max(s - c * 1.4, 0.0) * nah;
  }
  c = max(c - 0.0016, 0.0);                    // das Rauschen des dunklen Himmels nicht mit aufhellen
  gl_FragColor = vec4(c * uGain, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const STAR_VERT = /* glsl */ `
attribute vec3 aColor; attribute float aMag;
uniform float uPx, uGain;
varying vec3 vColor;
void main() {
  vec3 d = normalize((modelMatrix * vec4(position, 0.0)).xyz);
  gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + d * 50.0, 1.0);
  vColor = aColor * pow(2.512, -aMag * 0.8) * 5.0 * uGain * smoothstep(6.6, 5.2, aMag);
  gl_PointSize = clamp(3.4 - aMag * 0.42, 1.2, 6.0) * uPx;
}`;
const STAR_FRAG = /* glsl */ `
varying vec3 vColor;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  gl_FragColor = vec4(vColor * exp(-r * r * 3.2), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function starTint(bv) {
  const t = Math.max(-0.4, Math.min(2.0, bv));
  return [t < 0.4 ? 0.62 + 0.38 * ((t + 0.4) / 0.8) : 1, t < 0.4 ? 0.72 + 0.28 * ((t + 0.4) / 0.8) : 1 - 0.38 * ((t - 0.4) / 1.6), t < 0.4 ? 1 : Math.max(0.3, 1 - 0.72 * ((t - 0.4) / 1.6))];
}

export class SkyDome {
  /** @param {object} o { engine, radius } – radius: Abstand der Himmelskugel in Szenen-Einheiten (innerhalb der Sichtweite) */
  constructor({ engine, radius = 100 }) {
    this.engine = engine;
    this.tier = spaceTier(engine);
    this.group = new THREE.Group();
    this.uniforms = { tSky: { value: null }, uGain: { value: 0 }, uWarp: { value: new THREE.Vector3() }, uRadius: { value: radius } };
    this.gain = 1;                 // vom Nutzer gewünschte Helligkeit; blendet nach dem Laden ein
    this.frame = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];   // äquatorial → Bildsystem (aus der Bibliothek)
    this.panorama = new THREE.Mesh(latLonSphere(64, 32), new THREE.ShaderMaterial({
      vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, uniforms: this.uniforms, side: THREE.DoubleSide, depthTest: false, depthWrite: false,
    }));
    this.panorama.frustumCulled = false; this.panorama.renderOrder = -1000; this.panorama.visible = false;
    this.panorama.matrixAutoUpdate = false;
    this.group.add(this.panorama);
    this.stars = null;
    this.starUniforms = { uPx: { value: 1 }, uGain: { value: 1 } };
    this._eq = EQ_TO_COSMOS;
    this._fade = 0;
  }

  load() {
    if (this.tier === 'low') return Promise.resolve(false);
    return Promise.all([loadSpaceArea('space'), spaceTexture('milkyway', this.tier === 'high' ? ['color4k', 'color2k'] : ['color2k', 'color4k'], { anisotropy: 1 })]).then(([, tex]) => {
      const frame = spaceItem('space', 'milkyway')?.meta?.frame;
      if (!tex || !Array.isArray(frame)) return false;
      this.frame = frame; this.uniforms.tSky.value = tex; this.panorama.visible = true;
      this.setFrame(this._eq);
      return true;
    });
  }

  /** Stufe im Menü gewechselt: von "low" kommend das Panorama nachladen (siehe Earth.retier). */
  retier() {
    const t = spaceTier(this.engine);
    if (t === this.tier) return;
    this.tier = t;
    if (t !== 'low' && !this.uniforms.tSky.value) this.load();
  }

  /** Katalogsterne als Punkte in ihrer Richtung (für Ansichten ohne Parallaxe, z. B. den Orbit-Globus). */
  setStars(cat) {
    if (!cat || this.stars) return;
    const n = cat.n, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), mag = new Float32Array(n), R = Math.PI / 180;
    for (let i = 0; i < n; i++) {
      const ra = (cat.ra[i] / 1000) * R, dec = (cat.dec[i] / 1000) * R;
      pos[i * 3] = Math.cos(dec) * Math.cos(ra); pos[i * 3 + 1] = Math.cos(dec) * Math.sin(ra); pos[i * 3 + 2] = Math.sin(dec);
      col.set(starTint(cat.ci[i] / 100), i * 3); mag[i] = cat.mag[i] / 100;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
    this.stars = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: STAR_VERT, fragmentShader: STAR_FRAG, uniforms: this.starUniforms, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));   // mit Tiefentest: hinter der Erde stehen keine Sterne
    this.stars.frustumCulled = false; this.stars.renderOrder = -999; this.stars.matrixAutoUpdate = false;
    this.group.add(this.stars);
    this.setFrame(this._eq);
  }

  /** eq: 3×3 (Zeilen), dreht äquatoriale Richtungen (J2000) in die Szene. */
  setFrame(eq) {
    this._eq = eq;
    if (this.stars) { this.stars.matrix.set(eq[0][0], eq[0][1], eq[0][2], 0, eq[1][0], eq[1][1], eq[1][2], 0, eq[2][0], eq[2][1], eq[2][2], 0, 0, 0, 0, 1); this.stars.matrixWorldNeedsUpdate = true; }
    // Kugelnetz → Bildsystem: (g.z, −g.x, g.y) – der Himmel ist von innen gesehen (gespiegelt, daher beide Seiten zeichnen);
    // Bildsystem → äquatorial: frameᵀ; äquatorial → Szene: eq
    const F = this.frame, m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m[i][j] = eq[i][0] * F[j][0] + eq[i][1] * F[j][1] + eq[i][2] * F[j][2];   // eq · Fᵀ
    // Spalten für g.x, g.y, g.z:  −(Spalte 1), Spalte 2, Spalte 0
    this.panorama.matrix.set(-m[0][1], m[0][2], m[0][0], 0, -m[1][1], m[1][2], m[1][0], 0, -m[2][1], m[2][2], m[2][0], 0, 0, 0, 0, 1);
    this.panorama.matrixWorldNeedsUpdate = true;
  }

  update(dt) {
    if (this.panorama.visible && this._fade < 1) this._fade = Math.min(1, this._fade + dt / 1.2);
    this.uniforms.uGain.value = this.gain * this._fade;
    this.starUniforms.uPx.value = this.engine.renderer.getPixelRatio();
  }
}
