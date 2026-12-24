// Kosmos – der Weg nach draußen. Eine einzige, stufenlose Bewegung führt von
// der Erde über Mond, Sonnensystem und Nachbarsterne zur Milchstraße, zur
// Lokalen Gruppe und bis an den Rand des beobachtbaren Universums.
//
// Zwei Arten, hier unterwegs zu sein:
//   Karte  – die Übersicht: man dreht um einen Blickpunkt und zieht den Maßstab auf und zu.
//   Flug   – man ist selbst da: der Raumfahrer vor der Kamera, frei steuerbar, mit einem Reisetempo
//            von Metern pro Sekunde bis weit über das Licht hinaus (cosmos/flight.js).
//
// Was echt ist:   Stand von Erde, Mond und Planeten (JPL-Bahnelemente, jetzt), Achslage und Drehung
//                 aller Körper (IAU-Rotationsmodell, cosmos/orientation.js), Aufnahmen der Erde und
//                 des Mondes, das Milchstraßen-Panorama (ein Foto des ganzen Himmels), über 9000
//                 Sterne mit echter Position, Farbe und Entfernung, Lage der Nachbargalaxien.
// Was gebaut ist: Karten der Planeten und der Sonne sind Rekonstruktionen nach Sondendaten (je
//                 Körper in der Bibliothek vermerkt), die Gestalt der Milchstraße von außen (nach
//                 ihrem bekannten Aufbau) und das kosmische Netz – als Bild der Struktur.
//
// Technik: Der Maßstab reicht über 20 Größenordnungen. Darum gibt es kein festes
// Koordinatensystem – jedes Bild wird um den Blickpunkt herum neu aufgebaut:
// (Position − Blickpunkt) / Maßstab, gerechnet in doppelter Genauigkeit. Die Kamera steht immer
// eine Einheit vom Blickpunkt entfernt (im Flug liegt der Blickpunkt eine Einheit voraus, und die
// Einheit ist der Abstand zur nächsten Oberfläche). Neue Inhalte hängen sich als "Layer" ein.

import * as THREE from '../../vendor/three.min.js';
import { AU, LY, PC, C_LIGHT, PLANETS, planetPosition, orbitPath, moonOffset, eqToEcl, galToEcl } from './ephemeris.js';
import { BODIES, R_EARTH } from './bodies.js';
import { bodyAxes } from './orientation.js';
import { moonPosition, MOON_PARENT, MOON_ORBIT, MOON_PERIOD } from './moons.js';
import { Flight } from './flight.js';
import { createAstronaut } from './astronaut.js';
import { localSiderealAngle } from '../geo/astro.js';
import { dirFromLatLon } from '../render/globe.js';
import { Earth } from '../planet/earth.js';
import { Body } from '../planet/body.js';
import { SkyDome, EQ_TO_COSMOS, starTint } from '../planet/sky.js';
import { spaceTier, spaceCredit } from '../planet/shared.js';
import { rng, clamp, damp } from '../core/math.js';

const KPC = PC * 1e3, MPC = PC * 1e6;
const R_UNIVERSE = 4.4e26;
const FAR = 6e4;
const RAD = Math.PI / 180;
const MOON_KEYS = Object.keys(MOON_PARENT);       // Io, Europa, Ganymed, Kallisto, Titan
// Wer wem die Sonne nehmen kann: die Monde ihrem Planeten (Schattenpunkte auf Jupiter), der Planet seinen Monden
// (Verfinsterung). Erde und Mond fehlen bewusst: Die schlichte Mondbahn hier ist auf ein bis zwei Grad genau –
// Finsternisse stünden zur falschen Zeit am falschen Ort.
const OCCLUDERS = { jupiter: ['io', 'europa', 'ganymede', 'callisto'], saturn: ['titan'] };
for (const key of MOON_KEYS) OCCLUDERS[key] = [MOON_PARENT[key]];
const AVATAR_DEPTH = 0.03;      // der Raumfahrer wird in diesem Abstand vor der Kamera gezeichnet (vergrößert; das Bild ist dasselbe)

// Nachbargalaxien und Haufen: Name, Rektaszension [°], Deklination [°], Entfernung [Mpc], Größe [kpc]
const GALAXIES = [
  ['Große Magellansche Wolke', 80.9, -69.8, 0.05, 4.3], ['Kleine Magellansche Wolke', 13.2, -72.8, 0.062, 2.1],
  ['Andromeda (M31)', 10.68, 41.27, 0.765, 23], ['Dreiecksnebel (M33)', 23.46, 30.66, 0.86, 9],
  ['M81', 148.9, 69.07, 3.6, 14], ['Centaurus A', 201.37, -43.02, 3.8, 15], ['Sculptor-Galaxie', 11.89, -25.29, 3.5, 14],
  ['Feuerrad (M101)', 210.8, 54.35, 6.4, 26], ['Whirlpool (M51)', 202.47, 47.2, 8.6, 12], ['Sombrero (M104)', 190.0, -11.62, 9.5, 15],
  ['Virgo-Haufen', 187.7, 12.39, 16.5, 400], ['Fornax-Haufen', 54.6, -35.45, 19, 250], ['Centaurus-Haufen', 192.2, -41.3, 52, 500],
  ['Hydra-Haufen', 159.2, -27.5, 54, 450], ['Norma-Haufen', 243.6, -60.9, 68, 500], ['Perseus-Haufen', 49.95, 41.5, 73, 600],
  ['Coma-Haufen', 195.0, 27.98, 100, 700], ['Herkules-Haufen', 241.3, 17.7, 150, 600], ['Shapley-Superhaufen', 202.0, -31.0, 200, 1500],
];

const PLANET_VERT = /* glsl */ `
varying vec3 vN; varying vec3 vP;
void main() { vN = normalize(position); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const NOISE3 = /* glsl */ `
float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float fbm3(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * n3(p); p = p * 2.03 + 11.3; a *= 0.5; } return s; }`;

// Punkte, die immer sichtbar bleiben: ferne Objekte werden auf eine Kugelschale geholt (der Winkel bleibt).
// uWarp (Blickraum): Flugrichtung × Stärke – bei hohem Tempo rückt der Himmel nach vorn zusammen
// (Aberration), voraus wird das Licht bläulich, achtern rötlich (Doppler). aEnd = 1 zieht den Punkt
// zum Strich (Sternstreifen); bei gewöhnlichen Punkten fehlt das Attribut und ist 0.
const POINT_VERT = /* glsl */ `
attribute vec3 aColor; attribute float aMag; attribute float aEnd;
uniform float uUnit, uPx, uGain, uMode, uStreak;
uniform vec3 uWarp;
varying vec3 vColor;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float d = length(mv.xyz);
  float size, flux;
  if (uMode < 0.5) {
    // Sterne: scheinbare Helligkeit aus absoluter Helligkeit und Abstand zur Kamera
    float m = aMag + 5.0 * log(max(d / uUnit, 1e-3) / 10.0) / 2.302585;
    flux = pow(2.512, -m * 0.8) * 5.0 * uGain * smoothstep(8.5, 6.5, m);
    size = clamp(3.4 - m * 0.42, 1.2, 6.0);
  } else {
    flux = uGain * (0.4 + aMag * 0.6) * step(0.001, aMag);
    size = 1.0 + aMag * 1.6;
  }
  vec3 dir = mv.xyz / max(d, 1e-9);
  vColor = aColor * flux;
  float b = length(uWarp);
  if (b > 0.001) {
    vec3 h = uWarp / b;
    float c = dot(dir, h);
    dir = normalize(dir + h * b * (1.0 + c));
    vColor *= mix(vec3(1.0), mix(vec3(1.25, 0.72, 0.5), vec3(0.72, 0.9, 1.45), 0.5 + 0.5 * c), min(b * 1.2, 1.0));
    vec3 e = dir - h * dot(dir, h);
    dir = normalize(dir + e * aEnd * uStreak);
    vColor *= 1.0 - 0.75 * aEnd;
  }
  mv.xyz = dir * min(d, ${FAR.toFixed(1)} * 0.8);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = size * uPx;
}`;
const POINT_FRAG = /* glsl */ `
varying vec3 vColor;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  gl_FragColor = vec4(vColor * exp(-r * r * 3.2), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const LINE_FRAG = /* glsl */ `
varying vec3 vColor;
void main() {
  gl_FragColor = vec4(vColor, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const SPRITE_VERT = /* glsl */ `
attribute vec3 aColor; attribute float aSize;
uniform float uUnit, uPxPerRad, uGain;
varying vec3 vColor; varying float vSoft;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float d = length(mv.xyz);
  float px = aSize * uUnit / d * uPxPerRad;
  vSoft = clamp(px / 6.0, 0.0, 1.0);
  mv.xyz *= min(1.0, ${FAR.toFixed(1)} * 0.8 / d);
  vColor = aColor * uGain * min(1.0, 14.0 / max(px, 1.0) + 0.25);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(px * 2.4, 3.0, 220.0);
}`;
const SPRITE_FRAG = /* glsl */ `
varying vec3 vColor; varying float vSoft;
void main() {
  vec2 p = (gl_PointCoord - 0.5) * 2.0;
  float r = length(p);
  // heller Kern, weicher Hof – genug, um eine ferne Galaxie zu lesen
  float a = exp(-r * r * 9.0) * 1.6 + exp(-r * 3.2) * 0.35 * vSoft;
  gl_FragColor = vec4(vColor * a * smoothstep(1.0, 0.7, r), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const SHELL_FRAG = /* glsl */ `
uniform float uGain; varying vec3 vN;
${NOISE3}
void main() {
  vec3 n = normalize(vN);
  float t = fbm3(n * 14.0) - 0.5;
  vec3 c = mix(vec3(0.1, 0.22, 0.6), vec3(0.95, 0.42, 0.12), smoothstep(-0.14, 0.14, t));
  gl_FragColor = vec4(c * (0.012 + abs(t) * 0.1) * uGain, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Grobes 3D-Rauschen für das kosmische Netz. */
function noise3(x, y, z) {
  const h = (i, j, k) => { let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), fx = x - i, fy = y - j, fz = z - k;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h(i, j, k), h(i + 1, j, k), u), l(h(i, j + 1, k), h(i + 1, j + 1, k), u), v), l(l(h(i, j, k + 1), h(i + 1, j, k + 1), u), l(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u), v), w);
}

export class Cosmos {
  constructor({ engine, globe, lang = 'de' }) {
    this.engine = engine; this.globe = globe; this.lang = lang;
    this.tier = spaceTier(engine);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(46, 1, 0.004, FAR);
    this.time = Date.now(); this.timeScale = 1;
    this.mode = 'map';             // 'map' | 'flight'
    this.focus = 'earth';
    this.logD = Math.log(3e7); this.logTarget = this.logD;
    this.yaw = 0.6; this.pitch = 0.25;
    this.offset = [0, 0, 0];       // gleitender Übergang beim Wechsel des Blickpunkts
    this.pos = {};                 // Positionen aller Körper [m, Ekliptik, heliozentrisch]
    for (const k of Object.keys(BODIES)) this.pos[k] = [0, 0, 0];
    this.pos.galaxy = galToEcl(8.2 * KPC, 0, 0);
    this.labels = [];
    this.layers = [];              // zusätzliche Ebenen (siehe addLayer)
    this.flight = new Flight(this);
    this.fade = 0; this.fadeColor = new THREE.Color(0xdfe9f5);   // Blende für Übergänge (Aufstieg, Abtauchen)
    this.hideAvatar = false;
    this.avatarLook = null;        // Aussehen der Figur (von der App gesetzt)
    this.onArrive = null;          // (key) => …, wenn "Flieg zu" sein Ziel erreicht
    this._origin = new THREE.Vector3();
    this._ctx = { cosmos: this };
    const V = () => new THREE.Vector3();
    this._v = V(); this._v2 = V(); this._v3 = V(); this._q = new THREE.Quaternion(); this._m = new THREE.Matrix4();
    this._bx = V(); this._by = V(); this._bz = V(); this._at = V(); this._sunDir = V(); this._fw = V(); this._up = V(); this._side = V(); this._tmp = V();
    this._white = new THREE.Color(1, 1, 1);
    this._f = [0, 0, 0]; this._cam = [0, 0, 0]; this._axes = { pole: [0, 0, 1], pm: [1, 0, 0], east: [0, 1, 0] };
    this._sorted = []; this._warp = V(); this._lg = 7.5; this._fov = 46; this._envAge = 99; this._envKey = ''; this._shade = 1; this._expo = 1; this._daySky = 0;
    this.baseLook = { exposure: 1, bloom: 0.2, threshold: 0.85, sat: 1.08, contrast: 1.05, vignette: 0.3, grain: 0.02 };
    this.look = { ...this.baseLook };
    this._build();
  }

  _build() {
    this.meshes = {}; this.bodies = {};
    const keys = this.bodyKeys = Object.keys(BODIES);
    for (const key of keys) {
      const b = BODIES[key];
      if (key === 'earth') {
        // dieselbe Erde wie im Orbit (planet/earth.js) – hier mit eigener Lage im Raum
        this.earth = new Earth({ engine: this.engine, landTexture: this.globe.landTexture });
        this.earth.load();
        this.earth.surface.material.depthFunc = THREE.AlwaysDepth;
        this.scene.add(this.earth.group);
        this.meshes[key] = this.earth.group;
        continue;
      }
      const body = this.bodies[key] = new Body(key, b, { engine: this.engine, tier: this.tier });
      // Körper werden von fern nach nah gezeichnet (siehe update) und überschreiben einander – der
      // Tiefenpuffer trägt über diese Entfernungen nicht; geschrieben wird die Tiefe trotzdem, für alles, was folgt
      body.surface.material.depthFunc = THREE.AlwaysDepth;
      this.scene.add(body.group);
      this.meshes[key] = body.group;
    }
    this.ring = this.bodies.saturn.ringFront;

    // Körper als Lichtpunkte, solange sie kleiner als ein Bildpunkt sind
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(keys.length * 3), 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(keys.flatMap((k) => new THREE.Color(k === 'sun' ? '#fff1d0' : BODIES[k].a).toArray())), 3));
    g.setAttribute('aMag', new THREE.BufferAttribute(new Float32Array(keys.length), 1));
    this.bodyUniforms = { uUnit: { value: 1 }, uPx: { value: 1 }, uGain: { value: 1 }, uMode: { value: 1 }, uWarp: { value: new THREE.Vector3() }, uStreak: { value: 0 } };
    this.bodyPoints = this._points(g, this.bodyUniforms);     // Körper bleiben, wo sie sind – nur der Sternhimmel rückt bei hohem Tempo zusammen
    this.warpUniform = { value: new THREE.Vector3() };

    // Planetenbahnen
    this.orbits = new THREE.Group();
    this.orbitLines = {};
    for (const name of PLANETS) {
      const line = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: BODIES[name].a, transparent: true, opacity: 0.4, depthWrite: false }));
      line.frustumCulled = false;
      this.orbits.add(line); this.orbitLines[name] = line;
    }
    this.moonOrbit = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#9aa3b5', transparent: true, opacity: 0.35, depthWrite: false }));
    this.moonOrbit.frustumCulled = false;
    this.scene.add(this.orbits, this.moonOrbit);
    // Bahnen der großen Monde um Jupiter und Saturn: einmal über einen Umlauf abgetastet (sie ändern ihre Lage kaum)
    this.moonOrbits = {};
    for (const key of MOON_KEYS) {
      const pts = new Float32Array(120 * 3), o = [0, 0, 0];
      for (let i = 0; i < 120; i++) { moonPosition(key, this.time + (i / 120) * MOON_PERIOD[key] * 86400000, o); pts[i * 3] = o[0] / 1e8; pts[i * 3 + 1] = o[2] / 1e8; pts[i * 3 + 2] = -o[1] / 1e8; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pts, 3));
      const line = this.moonOrbits[key] = new THREE.LineLoop(g, new THREE.LineBasicMaterial({ color: BODIES[key].a, transparent: true, opacity: 0.3, depthWrite: false }));
      line.frustumCulled = false; line.visible = false;
      this.scene.add(line);
    }
    this._orbitsAt = -1e18;

    // Der Himmel von innen: das echte Milchstraßen-Panorama
    this.sky = new SkyDome({ engine: this.engine, radius: FAR * 0.5 });
    this.sky.setFrame(EQ_TO_COSMOS);
    this.sky.load();
    this.scene.add(this.sky.group);

    // Licht für alles, was nicht selbst leuchtet oder eigene Shader hat (Raumfahrer, Modelle der Ebenen):
    // die Sonne als Richtungslicht, der nächste Körper als Aufheller, ein Hauch Sternenlicht
    this.sunLight = new THREE.DirectionalLight(0xfff6ea, 3);
    this.fillLight = new THREE.DirectionalLight(0x9fc0ff, 0);
    this.ambient = new THREE.AmbientLight(0x8c9cc0, 0.04);
    // Ein naher Körper ist keine Lampe, sondern eine leuchtende Fläche über den halben Himmel: Sein Licht trifft
    // auch Flächen, die seitlich zu ihm stehen (der Rücken des Raumfahrers über der Erde)
    this.bounce = new THREE.HemisphereLight(0xffffff, 0x000000, 0);
    this.scene.add(this.sunLight, this.sunLight.target, this.fillLight, this.fillLight.target, this.ambient, this.bounce);

    // Der Raumfahrer: erst im Flug gebraucht, dann geladen
    this.avatarHolder = new THREE.Group();
    this.avatarHolder.visible = false;
    this.scene.add(this.avatarHolder);
    this.avatar = null; this._avatarSuit = null;

    this._buildGalaxy();
    this._buildDeep();
  }

  _points(geometry, uniforms, vert = POINT_VERT, frag = POINT_FRAG) {
    // mit Tiefentest: was hinter einem Körper steht, scheint nicht durch
    const p = new THREE.Points(geometry, new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    p.frustumCulled = false;
    this.scene.add(p);
    return p;
  }

  /** Echte Sterne aus dem Katalog des Himmels (siehe render/sky.js) als Punkte im Raum. */
  setStars(cat) {
    if (!cat || this.stars) return;
    const n = cat.n, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), mag = new Float32Array(n), e = [0, 0, 0];
    this.named = [];
    for (let i = 0; i < n; i++) {
      const ra = (cat.ra[i] / 1000) * RAD, dec = (cat.dec[i] / 1000) * RAD, dist = cat.dist[i] > 0 ? cat.dist[i] : 300;
      eqToEcl(Math.cos(dec) * Math.cos(ra) * dist, Math.cos(dec) * Math.sin(ra) * dist, Math.sin(dec) * dist, e);
      pos[i * 3] = e[0]; pos[i * 3 + 1] = e[2]; pos[i * 3 + 2] = -e[1];
      const c = starTint(cat.ci[i] / 100);
      col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
      mag[i] = cat.mag[i] / 100 - 5 * Math.log10(dist / 10);
      if (cat.names[i] && (cat.mag[i] < 160 || dist < 4)) this.named.push({ name: cat.names[i], p: [e[0] * PC, e[1] * PC, e[2] * PC], dist });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
    this.starUniforms = { uUnit: { value: 1 }, uPx: { value: 1 }, uGain: { value: 1 }, uMode: { value: 0 }, uWarp: this.warpUniform, uStreak: { value: 0 } };
    this.stars = this._points(g, this.starUniforms);
    // Sternstreifen für die Reise: jeder Stern als kurzer Strich (zwei Ecken), nur bei hohem Tempo gezeichnet
    const dup = (a, k) => { const o = new Float32Array(a.length * 2); for (let i = 0; i < a.length / k; i++) for (let j = 0; j < k; j++) o[i * 2 * k + j] = o[i * 2 * k + k + j] = a[i * k + j]; return o; };
    const end = new Float32Array(n * 2); for (let i = 0; i < n; i++) end[i * 2 + 1] = 1;
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(dup(pos, 3), 3));
    sg.setAttribute('aColor', new THREE.BufferAttribute(dup(col, 3), 3));
    sg.setAttribute('aMag', new THREE.BufferAttribute(dup(mag, 1), 1));
    sg.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    this.streaks = new THREE.LineSegments(sg, new THREE.ShaderMaterial({ vertexShader: POINT_VERT, fragmentShader: LINE_FRAG, uniforms: this.starUniforms, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.streaks.frustumCulled = false; this.streaks.visible = false;
    this.scene.add(this.streaks);
  }

  /** Die Milchstraße nach ihrem bekannten Aufbau: Balken, Bulge, Scheibe, vier Spiralarme. */
  _buildGalaxy() {
    const N = this.engine.tierId === 'high' ? 90000 : 45000, rand = rng(1977);
    const gauss = () => (rand() + rand() + rand() + rand() - 2) * 0.87;
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), mag = new Float32Array(N), e = [0, 0, 0];
    for (let i = 0; i < N; i++) {
      const u = rand();
      let x, y, z, c, m;
      if (u < 0.16) { // Balken und Bulge
        const bx = gauss() * 1.7, by = gauss() * 0.62, a = 27 * RAD;
        x = bx * Math.cos(a) - by * Math.sin(a); y = bx * Math.sin(a) + by * Math.cos(a); z = gauss() * 0.45;
        c = [1.0, 0.78, 0.48]; m = 0.5 + rand() * 0.5;
      } else {
        const R = 1.5 + -Math.log(1 - rand() * 0.985) * 3.4;
        let phi;
        if (u < 0.74) { // Spiralarme (logarithmisch, Steigung etwa 12,5°)
          const arm = Math.floor(rand() * 4);
          phi = arm * (Math.PI / 2) + Math.log(R / 3.2) / Math.tan(12.5 * RAD) + gauss() * (0.2 + 0.25 * rand()) * (arm % 2 ? 1.3 : 1);
          const hii = rand() < 0.045;
          c = hii ? [1.0, 0.42, 0.55] : [0.66 + rand() * 0.2, 0.78 + rand() * 0.12, 1.0];
          m = hii ? 0.9 : 0.25 + rand() * 0.6;
        } else { phi = rand() * 6.283; c = [1.0, 0.9, 0.72]; m = 0.15 + rand() * 0.35; }
        x = R * Math.cos(phi); y = -R * Math.sin(phi); z = gauss() * (0.1 + 0.06 * rand());
      }
      // galaktozentrisch → sonnenzentriert (Sonne 8,2 kpc vom Zentrum, X zeigt zum Zentrum)
      galToEcl(8.2 - x, -y, z, e);
      pos[i * 3] = e[0]; pos[i * 3 + 1] = e[2]; pos[i * 3 + 2] = -e[1];
      col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
      mag[i] = m;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
    this.galaxyUniforms = { uUnit: { value: 1 }, uPx: { value: 1 }, uGain: { value: 0.1 }, uMode: { value: 1 }, uWarp: { value: new THREE.Vector3() }, uStreak: { value: 0 } };
    this.galaxy = this._points(g, this.galaxyUniforms);
  }

  /** Nachbargalaxien (echte Lage), kosmisches Netz und der Rand des Sichtbaren. */
  _buildDeep() {
    const n = GALAXIES.length + 1, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), e = [0, 0, 0];
    this.galaxyLabels = [];
    const add = (i, name, ex, ey, ez, kpc, c) => {
      pos[i * 3] = ex / MPC; pos[i * 3 + 1] = ez / MPC; pos[i * 3 + 2] = -ey / MPC;
      col.set(c, i * 3); size[i] = kpc / 1000;
      this.galaxyLabels.push({ name, p: [ex, ey, ez], kpc });
    };
    GALAXIES.forEach(([name, ra, dec, d, kpc], i) => {
      const a = ra * RAD, b = dec * RAD;
      eqToEcl(Math.cos(b) * Math.cos(a) * d * MPC, Math.cos(b) * Math.sin(a) * d * MPC, Math.sin(b) * d * MPC, e);
      add(i, name, e[0], e[1], e[2], kpc, kpc > 100 ? [1.0, 0.86, 0.66] : [0.8, 0.88, 1.0]);
    });
    add(n - 1, 'Milchstraße', this.pos.galaxy[0], this.pos.galaxy[1], this.pos.galaxy[2], 16, [0.86, 0.9, 1.0]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    this.deepUniforms = { uUnit: { value: 1 }, uPxPerRad: { value: 800 }, uGain: { value: 0 } };
    this.deep = this._points(g, this.deepUniforms, SPRITE_VERT, SPRITE_FRAG);

    // Kosmisches Netz: Punkte auf den Wänden eines Schaums – Fäden, Knoten, Leerräume
    const N = this.engine.tierId === 'high' ? 110000 : 60000, rand = rng(13800);
    const wp = new Float32Array(N * 3), wc = new Float32Array(N * 3), wm = new Float32Array(N);
    let k = 0, guard = 0;
    while (k < N && guard++ < N * 60) {
      const x = rand() * 2 - 1, y = rand() * 2 - 1, z = rand() * 2 - 1, r2 = x * x + y * y + z * z;
      if (r2 > 1) continue;
      const a = noise3(x * 7 + 3, y * 7 + 5, z * 7 + 9), b = noise3(x * 15 + 20, y * 15 + 1, z * 15 + 7);
      const ridge = 1 - Math.abs(a * 0.7 + b * 0.3 - 0.5) * 2;
      if (ridge * ridge * ridge * ridge * ridge * ridge < rand() * 0.9) continue;
      wp[k * 3] = x; wp[k * 3 + 1] = y; wp[k * 3 + 2] = z;
      const warm = rand();
      wc[k * 3] = 0.75 + warm * 0.25; wc[k * 3 + 1] = 0.72 + rand() * 0.2; wc[k * 3 + 2] = 1.0 - warm * 0.4;
      wm[k] = Math.pow(ridge, 8) * (0.4 + rand() * 0.6);
      k++;
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.BufferAttribute(wp.subarray(0, k * 3), 3));
    wg.setAttribute('aColor', new THREE.BufferAttribute(wc.subarray(0, k * 3), 3));
    wg.setAttribute('aMag', new THREE.BufferAttribute(wm.subarray(0, k), 1));
    this.webUniforms = { uUnit: { value: 1 }, uPx: { value: 1 }, uGain: { value: 0 }, uMode: { value: 1 }, uWarp: { value: new THREE.Vector3() }, uStreak: { value: 0 } };
    this.web = this._points(wg, this.webUniforms);

    this.shellUniforms = { uGain: { value: 0 } };
    this.shell = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ vertexShader: PLANET_VERT, fragmentShader: SHELL_FRAG, uniforms: this.shellUniforms, side: THREE.BackSide, depthWrite: false, depthTest: false }));
    this.shell.frustumCulled = false; this.shell.renderOrder = -900;
    this.scene.add(this.shell);
  }

  /**
   * Eine Ebene einhängen – so wächst der Kosmos (Weltraumwetter, Satelliten, Monde, Sonden …).
   * layer: { name, attach?(cosmos), update?(ctx), labels?(l), dispose?() }
   * ctx in update(): {
   *   cosmos, scene, camera, dt, time (ms, Zeitraffer eingerechnet), timeScale,
   *   D (Kameraabstand zum Blickpunkt in m), lg (log10 D), focus [x,y,z] (m, Ekliptik, heliozentrisch),
   *   px (Pixelverhältnis), pxPerRad, width, height,
   *   origin (THREE.Vector3: Ort der Sonne in Szenen-Einheiten; Maßstab: 1 Szenen-Einheit = D Meter),
   *   toScene(p, out) – Punkt [m, Ekliptik] → Szene (THREE.Vector3),
   *   place(obj, p, radius) – Objekt an p setzen und auf Radius skalieren; holt zu Fernes auf die Kugelschale, liefert die Winkelgröße,
   *   fade(lo, hi) – 0…1 über log10(D), zum Ein- und Ausblenden nach Maßstab,
   *   pos – Positionen der Körper [m] (sun, mercury … neptune, moon, galaxy)
   * }
   * l in labels(): { lg, D, lang, push(name, p, key|null, prio) }
   *
   * Seit dem Flug gilt zusätzlich: ctx.mode ('map' | 'flight') und ctx.cameraPos (Ort der Kamera
   * [m, Ekliptik]). Im Flug liegt der Blickpunkt eine Einheit vor der Kamera, und D ist der Abstand
   * zur nächsten Oberfläche (die Szene bleibt also rund um die Kamera genau); lg und fade beziehen
   * sich dann auf den Abstand zum Mittelpunkt des nächsten Körpers – Ebenen blenden im Flug so ein
   * und aus wie auf der Karte. Die Szene hat Licht (Sonne als Richtungslicht, Aufheller, Umgebung):
   * Modelle mit gewöhnlichen three-Materialien sind richtig beleuchtet. Körper schreiben ihre Tiefe;
   * was eine Ebene mit Tiefentest zeichnet, wird von ihnen verdeckt.
   */
  addLayer(layer) { this.layers.push(layer); const n = this.scene.children.length; layer.attach?.(this); layer._objects = this.scene.children.slice(n); return layer; }

  /**
   * Lage eines Körpers in der Szene (nach update()): { position, quaternion, radius, visible }.
   * quaternion dreht vom körperfesten System in die Szene. Körperfest gilt für alle Körper:
   * y = Nordpol, z = 0° Länge am Äquator, x = 90° Ost (wie dirFromLatLon in render/globe.js).
   * radius = Körperradius (bei den Riesen am Äquator) in Szenen-Einheiten. Stabil – Ebenen dürfen sich darauf verlassen.
   */
  bodyFrame(key) {
    const m = this.meshes[key];
    return m ? { position: m.position, quaternion: m.quaternion, radius: m.scale.x, visible: m.visible } : null;
  }
  removeLayer(layer) { const i = this.layers.indexOf(layer); if (i >= 0) { this.layers.splice(i, 1); layer.dispose?.(); } }

  // ───────────────────────────────────────────────────────── Steuerung ──

  get distance() { return Math.exp(this.logD); }

  /** Vom Orbit-Globus übernehmen: gleicher Blick auf die Erde, gleicher Abstand. */
  enterFromGlobe(nowMs) {
    this.time = nowMs; this.timeScale = 1; this.focus = 'earth'; this.offset = [0, 0, 0];
    this.mode = 'map'; this.flight.auto = null; this.flight.script = null; this.fade = 0; this._camValid = false;
    this._ephemeris();
    dirFromLatLon(this.globe.lat, this.globe.lon, this._v).applyQuaternion(this.meshes.earth.quaternion);
    this.pitch = Math.asin(clamp(this._v.y, -1, 1)); this.yaw = Math.atan2(this._v.x, this._v.z);
    this.logD = Math.log(R_EARTH * 3.4); this.logTarget = Math.log(R_EARTH * 6.5);
  }

  /** Blickrichtung auf die Erde als Breite/Länge – für die Rückkehr zum Globus. */
  earthView() { const p = this.earthPointBelow(this.cameraPos([0, 0, 0])); return { lat: p.lat, lon: p.lon }; }

  /** Punkt der Erde senkrecht unter einem Ort [m, Ekliptik]: { lat, lon, alt }. */
  earthPointBelow(p) {
    const e = this.pos.earth;
    this._v.set(p[0] - e[0], p[2] - e[2], -(p[1] - e[1]));
    const alt = this._v.length() - R_EARTH;
    this._v.normalize().applyQuaternion(this._q.copy(this.meshes.earth.quaternion).invert());
    return { lat: Math.asin(clamp(this._v.y, -1, 1)) / RAD, lon: Math.atan2(this._v.x, this._v.z) / RAD, alt };
  }

  /** Ort über einem Punkt der Erde [m, Ekliptik]. */
  aboveEarth(lat, lon, alt, out = [0, 0, 0]) {
    dirFromLatLon(lat, lon, this._v).applyQuaternion(this.meshes.earth.quaternion).multiplyScalar(R_EARTH + alt);
    const e = this.pos.earth;
    out[0] = e[0] + this._v.x; out[1] = e[1] - this._v.z; out[2] = e[2] + this._v.y;
    return out;
  }

  _dir(out) { const c = Math.cos(this.pitch); return out.set(c * Math.sin(this.yaw), Math.sin(this.pitch), c * Math.cos(this.yaw)); }

  drag(dx, dy) {
    if (this.mode !== 'map') return;
    this._turn = null;
    const k = 0.0052;
    this.yaw -= dx * k; this.pitch = clamp(this.pitch + dy * k, -1.5, 1.5);
  }

  dolly(f) { if (this.mode === 'map') this.logTarget = clamp(this.logTarget + Math.log(f) * 2.2, Math.log(this.minDistance() * 0.9), Math.log(R_UNIVERSE * 3.2)); }

  minDistance() { const b = BODIES[this.focus]; return b ? b.r * 2.6 : 2e19; }

  /**
   * Blickpunkt wechseln (gleitet hinüber) und optional den Abstand setzen.
   * Im Flug heißt das: hinfliegen (distance = Abstand vom Mittelpunkt, in dem man ankommt).
   */
  goTo(focus, distance, rung) {
    if (this.mode === 'flight') {
      if (BODIES[focus] && !rung) this.flight.flyTo(focus, distance ? distance / BODIES[focus].r : undefined);
      return;
    }
    // Milchstraße und Lokale Gruppe: schräg von oben auf die Scheibe schauen
    if (rung === 'rungGalaxy' || rung === 'rungGroup') {
      const e = galToEcl(0.35, 0.3, 1), l = Math.hypot(e[0], e[1], e[2]);
      this._turn = { yaw: Math.atan2(e[0] / l, -e[1] / l), pitch: Math.asin(e[2] / l) };
    } else if (rung) this._turn = { yaw: this.yaw, pitch: clamp(this.pitch, 0.3, 0.75) };
    if (focus !== this.focus) {
      const a = this._focusPos(this._f), old = [a[0], a[1], a[2]];
      this.focus = focus;
      const b = this.pos[focus] || [0, 0, 0];
      this.offset = [old[0] - b[0], old[1] - b[1], old[2] - b[2]];
    }
    if (distance) this.logTarget = Math.log(distance);
  }

  /** "Flieg zu …": wechselt bei Bedarf in den Flug und fliegt den Körper an. */
  flyTo(key) {
    if (!BODIES[key]) return false;
    if (this.mode !== 'flight') this.setMode('flight');
    return this.flight.flyTo(key);
  }

  /** Karte ↔ Flug. Der Wechsel geschieht an Ort und Stelle: Die Kamera bleibt, wo sie ist. */
  setMode(mode) {
    if (mode === this.mode || (mode !== 'map' && mode !== 'flight')) return;
    const fl = this.flight, C = this.cameraPos([0, 0, 0]);
    if (mode === 'flight') {
      const target = this._focusPos([0, 0, 0]);
      this.mode = 'flight'; this._camValid = false;
      fl.anchor = 'sun'; fl.setPos(C); fl.vel = [0, 0, 0]; fl.auto = null; fl.script = null; fl.locked = false;
      fl.survey(); fl.survey();
      fl.lookAt(target);
      fl.target = BODIES[this.focus] ? this.focus : fl.home.key;
      fl.speedLog = clamp(Math.log10(Math.max(fl.near.alt, 100) * 0.4), 2, 22);
      this._needAvatar('space');
    } else {
      // Blickpunkt: der Körper, bei dem man ist – sonst die Sonne, draußen die Galaxis
      const far = Math.hypot(C[0], C[1], C[2]);
      const key = fl.home.alt < BODIES[fl.home.key].r * 400 ? fl.home.key : far < 3e19 ? 'sun' : 'galaxy';
      const p = this.pos[key], d = [C[0] - p[0], C[1] - p[1], C[2] - p[2]], l = Math.hypot(d[0], d[1], d[2]) || 1;
      this.mode = 'map'; this._camValid = false; this.focus = key; this.offset = [0, 0, 0]; this._turn = null;
      this.yaw = Math.atan2(d[0], -d[1]); this.pitch = Math.asin(clamp(d[2] / l, -1, 1));
      this.logD = Math.log(l); this.logTarget = Math.max(this.logD, Math.log(this.minDistance()));
      fl.auto = null; fl.script = null;
      this.avatarHolder.visible = false;
    }
  }

  /** Raumfahrer bereitstellen (lädt beim ersten Mal; bis dahin fliegt man kurz ohne Figur). */
  _needAvatar(suit) {
    if (this._avatarSuit === suit) return;
    this._avatarSuit = suit;
    const token = (this._avatarToken = (this._avatarToken || 0) + 1);
    createAstronaut({ suit, look: this.avatarLook, quality: this.engine.tierId, pbr: !!this.engine.tier.pbr }).then((a) => {
      if (token !== this._avatarToken) { a.dispose?.(); return; }
      if (this.avatar) { this.avatarHolder.remove(this.avatar.root); this.avatar.dispose?.(); }
      this.avatar = a;
      this.avatarHolder.add(a.root);
    });
  }
  /** Anzug wechseln (Aufstieg: 'earth' → 'space'). */
  setSuit(suit) { this._needAvatar(suit); }

  _focusPos(out) {
    const p = this.pos[this.focus] || this.pos.sun;
    out[0] = p[0] + this.offset[0]; out[1] = p[1] + this.offset[1]; out[2] = p[2] + this.offset[2];
    return out;
  }

  /** Ort der Kamera [m, Ekliptik, heliozentrisch] – in beiden Betriebsarten. */
  cameraPos(out = [0, 0, 0]) {
    if (this.mode === 'flight' && this._camValid) { out[0] = this._cam[0]; out[1] = this._cam[1]; out[2] = this._cam[2]; return out; }
    const f = this._focusPos(this._f), D = this.distance, d = this._dir(this._v);
    out[0] = f[0] + d.x * D; out[1] = f[1] - d.z * D; out[2] = f[2] + d.y * D;
    return out;
  }

  _ephemeris() {
    const t = this.time, p = this.pos, e = this._f;
    for (const name of PLANETS) planetPosition(name, t, p[name]);
    const m = moonOffset(t, e);
    p.moon[0] = p.earth[0] + m[0]; p.moon[1] = p.earth[1] + m[1]; p.moon[2] = p.earth[2] + m[2];
    for (const key of MOON_KEYS) { const q = p[MOON_PARENT[key]], o = moonPosition(key, t, e), k = p[key]; k[0] = q[0] + o[0]; k[1] = q[1] + o[1]; k[2] = q[2] + o[2]; }
    const ax = (out, x, y, z) => { eqToEcl(x, y, z, e); return out.set(e[0], e[2], -e[1]); };
    // Lage der Erde: Achse zum Himmelspol, Nullmeridian nach Sternzeit
    const th = localSiderealAngle(t, 0);
    this._m.makeBasis(ax(this._bx, -Math.sin(th), Math.cos(th), 0), ax(this._by, 0, 0, 1), ax(this._bz, Math.cos(th), Math.sin(th), 0));
    this.meshes.earth.quaternion.setFromRotationMatrix(this._m);
    // Alle anderen: Pol und Nullmeridian nach dem Rotationsmodell der IAU
    const a = this._axes;
    for (const key of this.bodyKeys) {
      if (key === 'earth' || !bodyAxes(key, t, a)) continue;
      this._m.makeBasis(ax(this._bx, a.east[0], a.east[1], a.east[2]), ax(this._by, a.pole[0], a.pole[1], a.pole[2]), ax(this._bz, a.pm[0], a.pm[1], a.pm[2]));
      this.meshes[key].quaternion.setFromRotationMatrix(this._m);
    }
  }

  /** Körper platzieren: (Position − Blickpunkt) / Maßstab; zu Fernes rückt auf eine Kugelschale (der Winkel bleibt, die Reihenfolge auch). */
  _place(obj, p, radius, f, D) {
    const v = this._v.set((p[0] - f[0]) / D, (p[2] - f[2]) / D, -(p[1] - f[1]) / D);
    let r = radius / D;
    const d = v.distanceTo(this.camera.position), limit = FAR * 0.6;
    if (d > limit) { const k = limit * (1.3 - 0.3 * limit / d) / d; v.sub(this.camera.position).multiplyScalar(k).add(this.camera.position); r *= k; }
    obj.position.copy(v); obj.scale.setScalar(r);
    return radius / D / Math.max(d, 1e-9); // Winkelgröße
  }

  /**
   * @param {object|null} input im Flug: Eingabe wie input.consume() (moveX, moveY, lift, lookX, lookY, zoom, run)
   */
  update(dt, width, height, input = null) {
    this.time += dt * 1000 * this.timeScale;
    this._ephemeris();
    if (this.engine.tierId !== this._tierId) {           // Stufe im Menü gewechselt: Aufnahmen nachladen bzw. Umgebungslicht lösen
      this._tierId = this.engine.tierId; this.tier = spaceTier(this.engine);
      this.earth.retier(); this.sky.retier();
      for (const key in this.bodies) this.bodies[key].retier(this.tier);
      if (!this.engine.tier.ibl && this.scene.environment) { this.scene.environment = null; this._envTarget?.dispose(); this._envTarget = null; this._envKey = ''; }
    }
    const cam = this.camera, fl = this.flight, flying = this.mode === 'flight';
    cam.aspect = width / height;
    let D, fov = width >= height ? 46 : 60;
    const f = this._f;

    if (flying) {
      fl.update(dt, input);
      // Kamera hinter und über dem Raumfahrer (er steht im unteren Bilddrittel, der Blick geht über ihn hinweg);
      // der Blickpunkt liegt eine Einheit voraus. Oben: nahe an einem Körper von ihm weg, sonst Ekliptik-Nord.
      const P = fl.pos(), d = fl.dir, u = fl.up;
      const look = this._fw.set(d[0], d[2], -d[1]);
      const side = this._side.set(u[0], u[2], -u[1]).cross(look).negate();          // Blick × Oben = rechts
      if (side.lengthSq() < 1e-6) side.set(1, 0, 0).cross(look);
      side.normalize();
      const up = this._up.crossVectors(side, look).normalize();
      const back = fl.camDist, lift = fl.camDist * 0.18, cc = this._cam;
      cc[0] = P[0] - look.x * back + up.x * lift; cc[1] = P[1] + look.z * back - up.z * lift; cc[2] = P[2] - look.y * back + up.y * lift;
      this._camValid = true;
      D = Math.max(fl.near.alt, 400);
      f[0] = cc[0] + look.x * D; f[1] = cc[1] - look.z * D; f[2] = cc[2] + look.y * D;
      cam.position.copy(look).multiplyScalar(-1); cam.up.copy(up);
      // Blickwinkel weitet sich mit dem Tempo – langsam, damit es nicht pumpt
      // (lens: eine Kamerafahrt der Touren gibt die Brennweite vor – Ferne wirkt erst mit einem Teleobjektiv)
      this._fov = damp(this._fov, fl.lens || (width >= height ? 58 : 70) + 14 * fl.warp, fl.lens ? 1.4 : 2.5, dt);
      fov = this._fov;
      this._lg = Math.log10(Math.max(fl.near.dist, 1));
    } else {
      this._camValid = false;
      this.logD += (this.logTarget - this.logD) * Math.min(1, dt * 3.2);
      const decay = Math.exp(-dt * 2.6);
      this.offset[0] *= decay; this.offset[1] *= decay; this.offset[2] *= decay;
      if (this._turn) {
        let dy = this._turn.yaw - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        const k = Math.min(1, dt * 2.2);
        this.yaw += dy * k; this.pitch += (this._turn.pitch - this.pitch) * k;
        if (Math.abs(dy) < 0.002 && Math.abs(this._turn.pitch - this.pitch) < 0.002) this._turn = null;
      }
      D = this.distance; this._focusPos(f);
      this._dir(cam.position); cam.up.set(0, 1, 0);
      this._fov = fov;
      this._lg = Math.log10(D);
    }
    cam.fov = fov; cam.updateProjectionMatrix();
    cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    const C = flying ? this._cam : this.cameraPos(this._cam);
    const pxPerRad = this.engine.renderer.domElement.height / (2 * Math.tan((cam.fov * RAD) / 2));
    const px = this.engine.renderer.getPixelRatio();
    const lg = this._lg;
    const fade = (lo, hi) => clamp((lg - lo) / (hi - lo), 0, 1);
    this.earth.update(dt, this.time);

    // Körper: als Kugel, sobald sie größer als ein paar Bildpunkte sind – sonst als Lichtpunkt
    const bp = this.bodyPoints.geometry.attributes.position, bm = this.bodyPoints.geometry.attributes.aMag;
    const sunScene = this._v2, sorted = this._sorted; sorted.length = 0;
    this.bodyKeys.forEach((key, i) => {
      const mesh = this.meshes[key], b = BODIES[key], body = this.bodies[key];
      const ang = this._place(mesh, this.pos[key], b.r, f, D) * pxPerRad;
      mesh.visible = ang > 0.8;
      (key === 'earth' ? this.earth : body)?.setSize?.(ang);
      if (b.flat) mesh.scale.y *= 1 - b.flat;
      bp.setXYZ(i, mesh.position.x, mesh.position.y, mesh.position.z);
      const p = this.pos[key], dCam = Math.hypot(p[0] - C[0], p[1] - C[1], p[2] - C[2]);
      // Lichtpunkt blendet aus, wenn die Kugel übernimmt; Monde verschwinden aus großer Ferne (sie gingen im Planeten auf)
      const far = key === 'sun' ? 1 - fade(19.2, 20.2) : key === 'moon' ? 1 - fade(10.2, 11) : b.near ? 1 - clamp((dCam - b.near * 0.5) / (b.near * 0.5), 0, 1) : 1 - fade(14.3, 15.3);
      bm.setX(i, clamp(1.6 - ang, 0, 1) * far * (key === 'sun' ? 3.2 : b.near ? 0.55 : 1.1));
      if (key === 'sun') sunScene.copy(mesh.position);
      sorted.push({ key, d: dCam });
      if (body) {
        body.update(dt);
        // Aufnahmen erst holen, wenn der Körper als Scheibe zu sehen ist; lange Ungesehenes gibt den Grafikspeicher frei
        if (ang > 3) { body.lastSeen = 0; body.freed = false; if (!body.loading) body.load(); }
        else if (body.real && !body.freed && (body.lastSeen += dt) > 45) { body.uniforms.tColor.value?.dispose(); body.uniforms.tNormal.value?.dispose(); body.freed = true; }
      }
    });
    bp.needsUpdate = true; bm.needsUpdate = true;
    this.bodyUniforms.uPx.value = px * 1.5; this.bodyUniforms.uGain.value = 1.6;
    // Zeichenreihenfolge von fern nach nah
    sorted.sort((a, b) => b.d - a.d);
    sorted.forEach((s, i) => {
      const order = -200 + i * 2;
      if (s.key === 'earth') { this.earth.surface.renderOrder = order; this.earth.shell.renderOrder = order + 0.5; } else this.bodies[s.key].setOrder(order);
    });
    // Sonnenrichtung und Kamera für jede Kugel (in ihrem eigenen System)
    for (const key of this.bodyKeys) {
      const mesh = this.meshes[key];
      if (!mesh.visible) continue;
      const inv = this._q.copy(mesh.quaternion).invert();
      const sunL = this._v.copy(sunScene).sub(mesh.position).normalize().applyQuaternion(inv);
      if (key === 'earth') this.earth.uniforms.uSun.value.copy(sunL);
      else { if (key !== 'sun') this.bodies[key].uniforms.uSun.value.copy(sunL); this.bodies[key].setCamera(cam); }
      const occ = OCCLUDERS[key];
      if (occ) {
        // Schattenwerfer ins System des Körpers holen – aus den echten Orten, nicht aus der (in der Ferne gestauchten) Szene
        const u = this.bodies[key].uniforms, p = this.pos[key], r = BODIES[key].r, s = this.pos.sun;
        u.uSunAng.value = BODIES.sun.r / Math.hypot(s[0] - p[0], s[1] - p[1], s[2] - p[2]);
        occ.forEach((o, i) => {
          const q = this.pos[o];
          this._v.set((q[0] - p[0]) / r, (q[2] - p[2]) / r, -(q[1] - p[1]) / r).applyQuaternion(inv);
          u.uOcc.value[i].set(this._v.x, this._v.y, this._v.z, BODIES[o].r / r);
        });
      }
    }

    // Bahnen
    if (Math.abs(this.time - this._orbitsAt) > 40 * 86400000) {
      this._orbitsAt = this.time;
      for (const name of PLANETS) {
        const pts = orbitPath(name, this.time), a = new Float32Array(pts.length);
        for (let i = 0; i < pts.length; i += 3) { a[i] = pts[i] / AU; a[i + 1] = pts[i + 2] / AU; a[i + 2] = -pts[i + 1] / AU; }
        this.orbitLines[name].geometry.setAttribute('position', new THREE.BufferAttribute(a, 3));
      }
      const mo = new Float32Array(96 * 3), m = [0, 0, 0];
      for (let i = 0; i < 96; i++) { moonOffset(this.time + (i / 96) * 27.32 * 86400000, m); mo[i * 3] = m[0] / 1e8; mo[i * 3 + 1] = m[2] / 1e8; mo[i * 3 + 2] = -m[1] / 1e8; }
      this.moonOrbit.geometry.setAttribute('position', new THREE.BufferAttribute(mo, 3));
    }
    const oa = fade(9.6, 10.6) * (1 - fade(13.6, 14.6)) * (flying ? 0.6 : 1);
    this.orbits.visible = oa > 0.01;
    this.orbits.position.set(-f[0] / D, -f[2] / D, f[1] / D); this.orbits.scale.setScalar(AU / D);
    for (const name of PLANETS) this.orbitLines[name].material.opacity = oa * (name === this.focus ? 0.75 : 0.42);
    const ma = fade(8.3, 8.9) * (1 - fade(10, 10.8)) * (flying ? 0.6 : 1);
    this.moonOrbit.visible = ma > 0.01; this.moonOrbit.material.opacity = ma * 0.4;
    const e = this.pos.earth;
    this.moonOrbit.position.set((e[0] - f[0]) / D, (e[2] - f[2]) / D, -(e[1] - f[1]) / D); this.moonOrbit.scale.setScalar(1e8 / D);
    for (const key of MOON_KEYS) {
      // nur in der Nähe des Planeten und nur, solange die Bahn im Bild eine Größe hat
      const q = this.pos[MOON_PARENT[key]], line = this.moonOrbits[key], lo = Math.log10(MOON_ORBIT[key]);
      const near = Math.hypot(q[0] - C[0], q[1] - C[1], q[2] - C[2]) < MOON_ORBIT[key] * 80;
      const a = near ? fade(lo - 0.75, lo - 0.25) * (1 - fade(lo + 1.2, lo + 1.9)) * (flying ? 0.6 : 1) : 0;
      line.visible = a > 0.01;
      if (!line.visible) continue;
      line.material.opacity = a * (key === this.focus ? 0.6 : 0.34);
      line.position.set((q[0] - f[0]) / D, (q[2] - f[2]) / D, -(q[1] - f[1]) / D); line.scale.setScalar(1e8 / D);
    }

    // Reise-Optik: Stärke und Richtung der Aberration, Sternstreifen
    const warp = flying ? fl.warp : 0;
    const wv = this._warp.set(0, 0, 0);
    if (warp > 0.001) {
      const v = fl.vel, s = Math.hypot(v[0], v[1], v[2]) || 1;
      // Tempo unter dem Licht folgt dem echten Verlauf; darüber sättigt die Wirkung – mehr als "alles vorn" gibt es nicht zu sehen
      const b = Math.min(0.9, 1 - Math.exp(-fl.beta * 1.1)) * 0.75;
      wv.set(v[0] / s, v[2] / s, -v[1] / s).multiplyScalar(b);
    }
    this.sky.uniforms.uWarp.value.copy(wv);
    const wl = wv.length();
    this.warpUniform.value.copy(wv);
    if (wl > 0) this.warpUniform.value.transformDirection(cam.matrixWorldInverse).multiplyScalar(wl);

    // Himmel, Sterne, Milchstraße, Galaxien, kosmisches Netz – alle um die Sonne herum aufgebaut
    const origin = this._v.set(-f[0] / D, -f[2] / D, f[1] / D);
    // von innen das echte Panorama; beim Hinausfliegen übernimmt die Teilchen-Galaxie
    const inside = 1 - fade(18.9, 20.3);
    // Blendung: Füllt ein sonnenbeschienener Körper das Bild, treten die Sterne zurück – wie für Auge und Kamera.
    // Über der Nachtseite (oder im Schatten) kommen sie wieder.
    let glare = 0, daySky = 0;
    const gk = flying ? fl.home.key : this.focus, gb = BODIES[gk], gp = this.pos[gk];
    if (gb && gp) {
      const dx = C[0] - gp[0], dy = C[1] - gp[1], dz = C[2] - gp[2], d = Math.hypot(dx, dy, dz) || 1;
      let lit = 1.2;
      if (gk !== 'sun') { const sp = this.pos.sun, sx = sp[0] - gp[0], sy = sp[1] - gp[1], sz = sp[2] - gp[2]; lit = 0.5 + 0.5 * (dx * sx + dy * sy + dz * sz) / (d * (Math.hypot(sx, sy, sz) || 1)); }
      glare = clamp((gb.r / d - 0.07) / 0.45, 0, 1) * lit;
      // am Tag in der Lufthülle der Erde: der Himmel selbst ist hell, Sterne kommen erst mit der Höhe heraus
      if (gk === 'earth') daySky = clamp((2 * lit - 0.9) / 0.3, 0, 1) * clamp((110e3 - (d - gb.r)) / 85e3, 0, 1);
    }
    this._expo += ((1 - 0.6 * Math.min(1, glare)) - this._expo) * Math.min(1, dt * 2.2);
    this._daySky += (daySky - this._daySky) * Math.min(1, dt * 3);
    const veil = 1 - 0.95 * this._daySky, expo = this._expo * veil;
    this.sky.gain = 3.0 * inside * (1 + warp * 0.5) * expo;
    this.sky.update(dt);
    const panorama = this.sky.panorama.visible ? this.sky._fade : 0;
    if (this.stars) {
      this.stars.position.copy(origin); this.stars.scale.setScalar(PC / D);
      this.starUniforms.uUnit.value = PC / D; this.starUniforms.uPx.value = px;
      this.starUniforms.uGain.value = (1 - fade(20.3, 21.2)) * (1 + warp * 0.8) * (0.35 + 0.65 * this._expo) * veil;
      this.stars.visible = this.starUniforms.uGain.value > 0.01;
      this.starUniforms.uStreak.value = warp * warp * 0.16;
      this.streaks.position.copy(origin); this.streaks.scale.setScalar(PC / D);
      this.streaks.visible = this.stars.visible && warp > 0.15;
    }
    this.galaxy.position.copy(origin); this.galaxy.scale.setScalar(KPC / D);
    this.galaxyUniforms.uPx.value = px;
    // von innen (ohne Panorama) ein zartes Band am Himmel, von außen eine leuchtende Spirale, aus der Ferne ein Punkt
    this.galaxyUniforms.uGain.value = (0.05 * (1 - panorama * inside) + 0.022 * fade(18.6, 20.4)) * (1 - fade(21.9, 22.9)) * (px > 1.3 ? 1.5 : 1) * veil;
    this.galaxy.visible = this.galaxyUniforms.uGain.value > 0.002;
    this.deep.position.copy(origin); this.deep.scale.setScalar(MPC / D);
    this.deepUniforms.uUnit.value = MPC / D; this.deepUniforms.uPxPerRad.value = pxPerRad;
    this.deepUniforms.uGain.value = fade(20.6, 21.6) * (1 - fade(25.2, 26.2) * 0.8);
    this.deep.visible = this.deepUniforms.uGain.value > 0.01;
    this.web.position.copy(origin); this.web.scale.setScalar(R_UNIVERSE / D);
    this.webUniforms.uPx.value = px; this.webUniforms.uGain.value = fade(23.6, 25.4) * 0.34;
    this.web.visible = this.webUniforms.uGain.value > 0.005;
    this.shell.position.copy(origin); this.shell.scale.setScalar(R_UNIVERSE / D);
    this.shellUniforms.uGain.value = fade(25.2, 26.6);
    this.shell.visible = this.shellUniforms.uGain.value > 0.01 && R_UNIVERSE / D < FAR * 0.6;

    this._updateLights(dt, flying, f);

    // Bild-Look: bei hohem Tempo mehr Leuchten, etwas engerer Rand
    const L = this.look, B = this.baseLook;
    L.bloom = B.bloom + 0.22 * warp; L.vignette = B.vignette + 0.16 * warp; L.exposure = B.exposure * (1 + 0.12 * warp) * (fl.expose || 1);

    if (this.layers.length) {
      const c = this._ctx;
      c.scene = this.scene; c.camera = cam; c.dt = dt; c.time = this.time; c.timeScale = this.timeScale;
      c.D = D; c.lg = lg; c.focus = f; c.px = px; c.pxPerRad = pxPerRad; c.width = width; c.height = height;
      c.mode = this.mode; c.cameraPos = C;
      c.origin = this._origin.set(-f[0] / D, -f[2] / D, f[1] / D); c.pos = this.pos; c.fade = fade;
      c.toScene = (p, out) => out.set((p[0] - f[0]) / D, (p[2] - f[2]) / D, -(p[1] - f[1]) / D);
      c.place = (obj, p, radius) => this._place(obj, p, radius, f, D);
      for (const layer of this.layers) layer.update?.(c);
    }
    // Reiner Blick (Touren): keine Hilfslinien und Messwerte im Bild, nur was man wirklich sähe
    if (this.pure) {
      for (const layer of this.layers) if (layer.name !== 'aurora' && layer.name !== 'sun') for (const o of layer._objects || []) o.visible = false;
      if (flying) { this.orbits.visible = false; this.moonOrbit.visible = false; for (const key of MOON_KEYS) this.moonOrbits[key].visible = false; }
    }

    this._collectLabels(f, D, width, height, pxPerRad);
  }

  /** Sonnenlicht, Aufheller vom nächsten Körper und Umgebungslicht – dort, wo der Raumfahrer ist. */
  _updateLights(dt, flying, f) {
    const cam = this.camera, fl = this.flight, holder = this.avatarHolder;
    // Ort der Figur in der Szene: im Flug vor der Kamera, auf der Karte der Blickpunkt
    const at = this._at.set(0, 0, 0);
    if (flying) {
      const P = fl.pos(), C = this._cam, dx = P[0] - C[0], dy = P[1] - C[1], dz = P[2] - C[2], dist = Math.hypot(dx, dy, dz) || 1;
      const k = AVATAR_DEPTH / dist;
      at.set(dx, dz, -dy).multiplyScalar(k).add(cam.position);
      holder.visible = !!this.avatar && !this.hideAvatar;
      holder.position.copy(at); holder.scale.setScalar(k);
      // Figur: +Z nach vorn in Blickrichtung, +Y nach oben; neigt sich in die Kurve
      const fw = this._fw, up = this._up, side = this._side.crossVectors(up, fw);
      this._m.makeBasis(side, up, fw);
      holder.quaternion.setFromRotationMatrix(this._m);
      const turn = clamp(fl.turn, -3, 3);
      fl._bank = damp(fl._bank || 0, clamp(turn * 0.3, -0.5, 0.5), 4, dt);
      holder.rotateZ(fl._bank);
      // die Figur steht mit den Füßen auf ihrer Null: so versetzen, dass die Körpermitte am Flugort liegt
      // (der Raumanzug aus avatar/ hat seinen Ursprung bereits in der Körpermitte)
      if (!this.avatar || this.avatar.builtIn || this._avatarSuit !== 'space') holder.position.addScaledVector(up, -0.95 * k);
      this.avatar?.update?.(dt, { scene: 'cosmos', suit: this._avatarSuit, mode: 'space', speed: fl.speed, thrust: fl.thrust, warp: fl.warp, forward: fl.thrust, strafe: 0, turn, agl: fl.near.alt, night: this._shade < 0.3 ? 1 : 0 });
    } else holder.visible = false;

    // Sonne: Richtung vom Ort der Figur; im Schatten eines Körpers erlischt sie (Kernschatten mit weichem Rand)
    const P = flying ? fl.pos() : f, sun = this.pos.sun;
    const sx = sun[0] - P[0], sy = sun[1] - P[1], sz = sun[2] - P[2], sd = Math.hypot(sx, sy, sz) || 1;
    let shade = 1;
    for (const key of this.bodyKeys) {
      if (key === 'sun') continue;
      const p = this.pos[key], wx = P[0] - p[0], wy = P[1] - p[1], wz = P[2] - p[2];
      const along = (wx * sx + wy * sy + wz * sz) / sd;
      if (along >= 0) continue;                                   // der Körper liegt nicht zwischen uns und der Sonne
      const rho = Math.sqrt(Math.max(wx * wx + wy * wy + wz * wz - along * along, 0)), R = BODIES[key].r, pen = -along * (BODIES.sun.r / sd) + R * 0.01;
      shade = Math.min(shade, clamp((rho - (R - pen)) / (2 * pen), 0, 1));
    }
    this._shade = shade;
    const dir = this._sunDir.set(sx, sz, -sy).divideScalar(sd);
    this.sunLight.position.copy(at).add(dir); this.sunLight.target.position.copy(at);
    this.sunLight.intensity = 3.1 * shade * clamp(Math.sqrt(AU / sd), 0.4, 2.2);
    // Aufheller: der nächste Körper als große, farbige Lichtfläche – so stark, wie er Himmel füllt und beleuchtet ist
    const nk = fl.home.key, nb = BODIES[nk];
    let fill = 0;
    if (flying && nk !== 'sun') {
      const p = this.pos[nk], wx = P[0] - p[0], wy = P[1] - p[1], wz = P[2] - p[2], d = Math.hypot(wx, wy, wz) || 1;
      const solid = 1 - Math.sqrt(Math.max(0, 1 - Math.min(1, (nb.r / d) ** 2)));
      const bsx = sun[0] - p[0], bsy = sun[1] - p[1], bsz = sun[2] - p[2], bsd = Math.hypot(bsx, bsy, bsz) || 1;
      const lit = 0.5 + 0.5 * (wx * bsx + wy * bsy + wz * bsz) / (d * bsd);
      fill = Math.min(1.3, 2.6 * solid * Math.pow(lit, 1.5));
      this.fillLight.color.set(nb.a).lerp(this._white, 0.5);
      this._tmp.set(-wx, -wz, wy).divideScalar(d);
      this.fillLight.position.copy(at).add(this._tmp); this.fillLight.target.position.copy(at);
      this.bounce.color.copy(this.fillLight.color); this.bounce.position.copy(this._tmp);
    }
    this.fillLight.intensity = fill * 0.35; this.bounce.intensity = fill;
    this.sunLight.target.updateMatrixWorld(); this.fillLight.target.updateMatrixWorld();
    if (flying) this._updateEnvironment(dt, dir, shade, fill);
  }

  /**
   * Umgebungslicht für spiegelnde Flächen (Visier): ein kleines Rundumbild aus Sonne, nächstem Körper
   * und Sternenlicht, vorgefiltert. Neu aufgenommen nur, wenn sich das Bild merklich geändert hat.
   */
  _updateEnvironment(dt, sunDir, shade, fill) {
    if (!this.engine.tier.ibl) return;
    this._envAge += dt;
    const fl = this.flight, toBody = this._tmp.copy(this.fillLight.position).sub(this._at);
    const q = (x, n) => Math.round(x * n);
    const key = `${fl.home.key}|${q(sunDir.x, 6)}|${q(sunDir.y, 6)}|${q(sunDir.z, 6)}|${q(shade, 3)}|${q(fill, 4)}|${q(toBody.x, 5)}|${q(toBody.y, 5)}|${q(toBody.z, 5)}`;
    if ((key === this._envKey && this._envTarget) || this._envAge < 1.5) return;
    this._envKey = key; this._envAge = 0;
    if (!this._env) {
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0.012, 0.014, 0.022);
      const sun = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(60, 56, 50) }));
      const planet = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshLambertMaterial({ color: 0xffffff }));
      const light = new THREE.DirectionalLight(0xffffff, 3.2);
      scene.add(sun, planet, light, light.target, new THREE.AmbientLight(0xffffff, 0.02));
      this._env = { scene, sun, planet, light };
    }
    const en = this._env;
    en.sun.position.copy(sunDir).multiplyScalar(50); en.sun.scale.setScalar(2.4); en.sun.visible = shade > 0.05;
    en.light.position.copy(sunDir).multiplyScalar(100);
    const nb = BODIES[fl.home.key];
    en.planet.visible = fl.home.key !== 'sun' && fill > 0 && toBody.lengthSq() > 0.25;
    if (en.planet.visible) {
      // gleiche Geometrie wie draußen: Mittelpunkt in Richtung des Körpers, Radius im selben Verhältnis zum Abstand
      const ratio = Math.min(0.985, nb.r / Math.max(fl.home.dist, nb.r * 1.001));
      en.planet.position.copy(toBody).normalize().multiplyScalar(-30); en.planet.scale.setScalar(30 * ratio);
      en.planet.material.color.set(nb.a);
    }
    const r = this.engine.renderer, tm = r.toneMapping, rt = r.getRenderTarget();
    r.toneMapping = THREE.NoToneMapping;
    const next = this.engine.pmrem.fromScene(en.scene, 0, 0.1, 600);
    r.toneMapping = tm; r.setRenderTarget(rt);
    this._envTarget?.dispose();
    this._envTarget = next;
    this.scene.environment = next.texture;
  }

  _collectLabels(f, D, width, height, pxPerRad) {
    const out = this.labels; out.length = 0;
    const lg = this._lg, cam = this.camera, v = this._v, flying = this.mode === 'flight', C = this._cam;
    const push = (name, p, key, prio) => {
      v.set((p[0] - f[0]) / D, (p[2] - f[2]) / D, -(p[1] - f[1]) / D).applyMatrix4(cam.matrixWorldInverse);
      if (v.z > -1e-6) return;
      v.applyMatrix4(cam.projectionMatrix);
      if (Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) return;
      out.push({ name, key, prio, x: (v.x * 0.5 + 0.5) * width, y: (0.5 - v.y * 0.5) * height });
    };
    const L = (b) => (this.lang === 'en' ? b.en : b.de);
    if (flying) {
      // im Flug: jeder Körper, der nicht ohnehin das Bild füllt, trägt seinen Namen – Tippen fliegt hin
      const far = Math.hypot(C[0], C[1], C[2]);
      if (far < 3e15) {
        for (const key of this.bodyKeys) {
          const p = this.pos[key], d = Math.hypot(p[0] - C[0], p[1] - C[1], p[2] - C[2]), ang = BODIES[key].r / d;
          if (ang > 0.16 || (key === 'moon' && d > 3e10) || (BODIES[key].near && d > BODIES[key].near * 0.4)) continue;
          // steht ein näherer Körper davor, bleibt der Name weg
          let hidden = false;
          for (const o of this.bodyKeys) {
            if (o === key) continue;
            const q = this.pos[o], dq = Math.hypot(q[0] - C[0], q[1] - C[1], q[2] - C[2]);
            if (dq >= d) continue;
            const cosSep = ((p[0] - C[0]) * (q[0] - C[0]) + (p[1] - C[1]) * (q[1] - C[1]) + (p[2] - C[2]) * (q[2] - C[2])) / (d * dq);
            if (cosSep > Math.cos(Math.min(1.5, Math.asin(Math.min(1, BODIES[o].r / dq))))) { hidden = true; break; }
          }
          if (hidden) continue;
          const n = out.length;
          push(L(BODIES[key]), p, key, key === this.flight.target ? 0 : key === 'sun' ? 1 : 2);
          if (out.length > n) out[n].y -= Math.min(ang * pxPerRad, 160);       // der Name sitzt über dem Körper, nicht mitten darauf
        }
      } else {
        push(L(BODIES.sun), this.pos.sun, 'sun', 0);
        if (this.named && far < 6e19) for (const s of this.named) { const d = Math.hypot(s.p[0] - C[0], s.p[1] - C[1], s.p[2] - C[2]); if (d < far * 1.5 + 4e17) push(s.name, s.p, null, 3); }
        if (far > 2e19) push(this.lang === 'en' ? 'Galactic centre' : 'Galaktisches Zentrum', this.pos.galaxy, null, 2);
        if (far > 8e20) for (const g of this.galaxyLabels) push(g.name, g.p, null, g.kpc > 100 ? 2 : 3);
      }
    } else {
      if (lg < 15.3) {
        for (const key of this.bodyKeys) {
          if (key === 'moon' && (lg > 10.4 || lg < 8.2)) continue;
          const b = BODIES[key];
          if (b.near) {
            // Monde der Riesen: nur, wenn man bei ihrem Planeten ist und der Maßstab zu ihrer Bahn passt
            const lo = Math.log10(MOON_ORBIT[key]), fp = BODIES[this.focus]?.parent || this.focus;
            if (fp !== b.parent || lg < lo - 1.0 || lg > lo + 1.6) continue;
          }
          if (key === this.focus && lg < Math.log10(b.r) + 1.1) continue;
          push(L(b), this.pos[key], key, key === 'sun' ? 0 : key === 'earth' ? 1 : b.near ? 3 : 2);
        }
      } else if (lg < 20.4) {
        push(L(BODIES.sun), this.pos.sun, 'sun', 0);
        if (this.named) for (const s of this.named) if (lg < 18.6 ? s.dist < D / PC * 0.9 : s.dist > 20) push(s.name, s.p, null, s.dist < 5 ? 1 : 3);
      }
      if (lg > 19.3 && lg < 22.2) push(this.lang === 'en' ? 'Galactic centre' : 'Galaktisches Zentrum', this.pos.galaxy, null, 2);
      if (lg > 20.2 && lg < 22.2) push(this.lang === 'en' ? 'Sun' : 'Sonne', this.pos.sun, 'sun', 1);
      if (lg > 20.9) for (const g of this.galaxyLabels) { if (g.kpc / 1000 * MPC / D > 0.004 && g.kpc / 1000 * MPC / D < 0.5) push(g.name, g.p, null, g.kpc > 100 ? 2 : 3); }
      if (lg > 25.6) push(this.lang === 'en' ? 'You are here' : 'Hier sind wir', this.pos.sun, null, 0);
    }
    for (const layer of this.layers) layer.labels?.({ lg, D, lang: this.lang, push });
    out.sort((a, b) => a.prio - b.prio);
  }

  /** Abstand der Kamera zur Erde – die Zahl, die man unterwegs im Blick behält. */
  distanceFromEarth() {
    const c = this.cameraPos([0, 0, 0]), e = this.pos.earth;
    return Math.hypot(c[0] - e[0], c[1] - e[1], c[2] - e[2]);
  }

  /** Woher das Bild eines Körpers stammt (für die Anzeige): { origin, text, author, license } oder null. */
  credit(key) { return spaceCredit(BODIES[key]?.tex || key, this.lang); }

  render(p = {}) { this.engine.renderScene(this.scene, this.camera, { look: this.look, fade: this.fade, fadeColor: this.fadeColor, ...p }); }
}

export { AU, LY, PC, C_LIGHT, KPC, MPC, R_UNIVERSE, R_EARTH, BODIES };
