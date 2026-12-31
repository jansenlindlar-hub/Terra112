// Mond, Planeten und Sonne aus Aufnahmen und Karten (Bibliothek "space") – mit dem Licht, das zu
// ihrer Art gehört:
//   Fels ohne Luft (Mond, Merkur)   hell bis zum Rand (Lommel-Seeliger), harte Tag-Nacht-Grenze,
//                                   beim Mond mit Relief aus Laser-Höhen: Krater werfen Schatten
//   dünne Luft (Mars)               dazu ein zarter Dunstsaum
//   Wolkendecke (Venus)             weiche Grenze, heller Dunstrand
//   Gasriesen                       Randverdunkelung, abgeplattet; Saturn mit Ring, Ring- und Planetenschatten
//   Sonne                           leuchtet selbst: strömende Körnung, Randverdunkelung, Korona
// Ohne Bibliothek (Stufe "low") zeichnet dieselbe Beleuchtung erzeugte Muster in den richtigen Farben.
// Was Aufnahme und was Rekonstruktion ist, steht je Körper in der Bibliothek (meta.origin) und in docs/space.md.
//
// Körperfest: y = Nordpol, z = 0° Länge, x = 90° Ost; Radius 1 = Äquatorradius.

import * as THREE from '../../vendor/three.min.js';
import { latLonSphere, BODY_VERT, spaceTexture } from './shared.js';

/** Saturns Ring: innerer und äußerer Rand des Ringbildes in Äquatorradien (am Bild vermessen: Cassini-Teilung, Encke-Lücke). */
export const RING_INNER = 1.1516, RING_OUTER = 2.3422;

const NOISE3 = /* glsl */ `
float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float fbm3(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * n3(p); p = p * 2.03 + 11.3; a *= 0.5; } return s; }`;

// uKind: 0 Fels ohne Luft · 1 Wolkendecke · 2 Gasriese · 3 Eisriese  (für die erzeugte Darstellung und die Art des Lichts)
const BODY_FRAG = /* glsl */ `
uniform sampler2D tColor, tNormal, tRing;
uniform vec3 uSun, uCam, uA, uB, uAtmo;
uniform float uKind, uSeed, uReal, uHasNormal, uFlat, uRing, uRelief, uSunE, uHaze, uSoft, uFill, uSunAng;
uniform vec4 uOcc[4];            // Schattenwerfer (Monde vor dem Planeten, der Planet vor dem Mond): Ort und Radius in Äquatorradien
varying vec3 vP; varying vec2 vUv;
${NOISE3}
// Wie viel Sonne an einem Punkt ankommt, wenn ein anderer Körper davor steht: Kernschatten mit Halbschatten-Saum,
// der mit dem Abstand hinter dem Schattenwerfer wächst (uSunAng = Winkelradius der Sonne).
float sunlit(vec3 P, vec3 S) {
  float l = 1.0;
  for (int i = 0; i < 4; i++) {
    vec4 o = uOcc[i];
    if (o.w <= 0.0) continue;
    vec3 d = o.xyz - P; float along = dot(d, S);
    if (along <= 0.0) continue;
    float pen = along * uSunAng + 1e-4;
    l = min(l, smoothstep(o.w - pen, o.w + pen, length(d - S * along)));
  }
  return l;
}
// Krater unterhalb der Auflösung der Aufnahmen: Wer dicht über den Mond fliegt, soll keinen verschwommenen Boden sehen.
// Fünf Größen, von zwölf Kilometern bis zu einigen hundert Metern; jede erscheint erst, wenn ein Bildpunkt sie trennt.
// Erzeugt, nicht vermessen – die großen Krater und Meere darunter sind die echten.
vec4 craters(vec3 p, float px) {
  vec3 g = vec3(0.0); float tone = 0.0, s = 150.0;
  for (int i = 0; i < 5; i++) {
    float w = 1.0 - smoothstep(0.10, 0.42, px * s);
    if (w > 0.0) for (int k = 0; k < 2; k++) {
      vec3 q = p * s + float(k) * vec3(17.31, 5.77, 9.13) + uSeed, c = floor(q); float a = h31(c + 0.5), r = 0.14 + 0.30 * a * a;
      vec3 o = c + r + (1.0 - 2.0 * r) * vec3(h31(c + 3.1), h31(c + 7.7), h31(c + 13.3)), d = q - o; d -= p * dot(d, p); float l = length(d) / r;
      if (l < 1.5) { float sl = l < 0.86 ? 1.25 * l * smoothstep(0.0, 0.25, l) : -1.5 * (1.0 - smoothstep(0.92, 1.5, l)) * smoothstep(0.86, 1.0, l); g += (d / max(l * r, 1e-4)) * sl * w * (0.35 + 0.65 * h31(c + 21.0)); tone += w * (1.0 - smoothstep(1.0, 1.5, l)) * smoothstep(0.86, 1.0, l) * 0.05; }
    }
    s *= 2.35;
  }
  return vec4(g, tone);
}
vec3 generated(vec3 n) {
  float lat = n.y; vec3 col;
  if (uKind < 0.5) {
    float f = fbm3(n * 3.0 + uSeed), c = fbm3(n * 11.0 + uSeed * 2.0);
    col = mix(uB, uA, smoothstep(0.3, 0.72, f * 0.7 + c * 0.3));
    col *= 0.82 + 0.3 * smoothstep(0.52, 0.56, n3(n * 22.0 + uSeed)) - 0.25 * smoothstep(0.62, 0.68, n3(n * 16.0 - uSeed));
  } else if (uKind < 1.5) {
    col = mix(uB, uA, smoothstep(0.3, 0.75, fbm3(vec3(n.x * 2.0, lat * 5.0 + fbm3(n * 2.0 + uSeed) * 1.4, n.z * 2.0) + uSeed)));
  } else if (uKind < 2.5) {
    float band = fbm3(vec3(uSeed, (lat + fbm3(n * vec3(5.0, 14.0, 5.0) + uSeed) * 0.07) * 9.0, 0.3));
    col = mix(uB, uA, smoothstep(0.34, 0.68, band)) * (0.88 + 0.2 * fbm3(n * vec3(10.0, 40.0, 10.0) + uSeed));
  } else col = mix(uB, uA, 0.5 + 0.5 * sin(lat * 9.0 + fbm3(n * 3.0 + uSeed) * 2.0) * 0.35);
  return col;
}
void main() {
  // Ort auf dem (abgeplatteten) Körper und seine Flächennormale
  vec3 P = vec3(vP.x, vP.y * uFlat, vP.z);
  vec3 N = normalize(vec3(vP.x, vP.y / uFlat, vP.z));
  vec3 S = normalize(uSun), V = normalize(uCam - P);
  vec3 albedo = uReal < 0.999 ? generated(normalize(vP)) : vec3(0.0);
  vec3 Nb = N;
  if (uReal > 0.001) {
    albedo = mix(albedo, texture2D(tColor, vUv).rgb, uReal);
    if (uHasNormal > 0.5) {
      float cl = sqrt(max(1.0 - N.y * N.y, 1e-4));
      vec3 Te = vec3(N.z, 0.0, -N.x) / cl, Tn = cross(N, Te);
      vec3 t = texture2D(tNormal, vUv).rgb * 2.0 - 1.0;
      Nb = normalize(N * max(t.z, 0.05) + (Te * t.x + Tn * t.y) * uRelief * uReal);
    }
  }
  if (uKind < 0.5) {
    float px = length(fwidth(vP));
    if (px < 0.0028) { vec4 cr = craters(normalize(vP), px); Nb = normalize(Nb - cr.xyz * 0.55 * (uHaze > 0.05 ? 0.45 : 1.0)); albedo *= 1.0 + cr.w + 0.16 * (n3(vP * 900.0) - 0.5) * (1.0 - smoothstep(0.0002, 0.0009, px)); }
  }
  float mu0 = dot(Nb, S), mug = dot(N, S), mu = max(dot(N, V), 0.0);
  // Tag-Nacht-Grenze: ohne Luft hart (uSoft klein), unter Wolken und Dunst weich
  float lit = smoothstep(-uSoft, uSoft * 1.6 + 0.01, mug);
  float m0 = max(mu0, 0.0);
  float shade;
  if (uKind < 0.5) shade = mix(2.0 * m0 / (m0 + mu + 0.02), m0, 0.35);        // Staubflächen: kaum Randverdunkelung
  else shade = m0 * pow(max(mu, 0.02), uKind > 1.5 ? 0.22 : 0.08);             // Wolken, Gas: Rand dunkelt ab
  float open = sunlit(P, S);
  vec3 col = albedo * shade * lit * uSunE * open;
  // Schatten des Rings auf dem Planeten: vom Punkt zur Sonne, wo trifft der Strahl die Ringebene?
  if (uRing > 0.5 && abs(S.y) > 1e-4) {
    float t = -P.y / S.y;
    if (t > 0.0) {
      float r = length(P.xz + S.xz * t), u = (r - ${RING_INNER.toFixed(4)}) / ${(RING_OUTER - RING_INNER).toFixed(4)};
      if (u > 0.0 && u < 1.0) col *= 1.0 - texture2D(tRing, vec2(u, 0.5)).a * 0.9;
    }
  }
  // Lufthülle, wo es eine gibt: Dunst zum Rand hin, im Licht der Sonne
  float rim = pow(1.0 - mu, 3.2);
  col += uAtmo * rim * uHaze * smoothstep(-0.25, 0.35, mug) * uSunE * open;
  col += albedo * uFill;                                                         // Streulicht der Umgebung, sehr schwach
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const RING_VERT = /* glsl */ `
attribute float aU;
varying vec3 vP; varying float vU;
void main() { vP = position; vU = aU; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const RING_FRAG = /* glsl */ `
uniform sampler2D tRing;
uniform vec3 uSun, uCam;
uniform float uReal, uFlat, uSunE, uHalf;
varying vec3 vP; varying float vU;
${NOISE3}
void main() {
  // vordere und hintere Hälfte werden getrennt gezeichnet (vor bzw. hinter dem Planeten) – das spart den Tiefentest
  if (dot(vP.xz, uCam.xz) * uHalf < 0.0) discard;
  vec4 ring = texture2D(tRing, vec2(vU, 0.5));
  if (uReal < 0.5) {
    float bands = 0.35 + 0.65 * n3(vec3(vU * 38.0, 0.0, 3.0)) * (0.6 + 0.4 * n3(vec3(vU * 140.0, 1.0, 0.0)));
    float gap = smoothstep(0.0, 0.02, abs(vU - 0.69)) * smoothstep(0.04, 0.09, vU) * smoothstep(0.95, 0.92, vU);
    ring = vec4(vec3(0.62, 0.55, 0.42) * bands, bands * gap * 0.9);
  }
  vec3 S = normalize(uSun);
  // Schatten des (abgeplatteten) Planeten: Strahl zur Sonne gegen die Einheitskugel im gestauchten Raum
  vec3 Ps = vec3(vP.x, 0.0, vP.z), Ss = normalize(vec3(S.x, S.y / uFlat, S.z));
  float b = dot(Ps, Ss), d = sqrt(max(dot(Ps, Ps) - b * b, 0.0));
  float shadow = b < 0.0 ? smoothstep(0.985, 1.015, d) : 1.0;
  // beleuchtete Seite: Streuung an Eisbrocken; von der Schattenseite sieht man durchscheinendes Licht (dichte Ringe dunkel)
  float sideSun = sign(S.y), sideCam = sign(uCam.y);
  float litSide = sideSun * sideCam > 0.0 ? 1.0 : 0.0;
  float through = 4.0 * ring.a * (1.0 - ring.a) * 0.35 + 0.04;
  float bright = mix(through, 0.55 + 0.45 * abs(S.y), litSide);
  gl_FragColor = vec4(ring.rgb * bright * shadow * uSunE * 1.25, ring.a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const SUN_FRAG = /* glsl */ `
uniform sampler2D tColor;
uniform vec3 uCam, uA, uB;
uniform float uReal, uTime;
varying vec3 vP; varying vec2 vUv;
${NOISE3}
void main() {
  vec3 n = normalize(vP), V = normalize(uCam - n);
  float mu = max(dot(n, V), 0.0);
  // strömende Körnung: zwei gegeneinander wandernde Muster verzerren die Karte und modulieren die Helligkeit
  float g1 = fbm3(n * 7.0 + vec3(0.0, uTime * 0.016, uTime * 0.011)), g2 = fbm3(n * 23.0 - vec3(uTime * 0.03, 0.0, uTime * 0.021));
  vec3 base = mix(uB, uA, smoothstep(0.3, 0.7, g1 * 0.6 + g2 * 0.4));
  if (uReal > 0.001) {
    vec2 uv = vUv + (vec2(g1, g2) - 0.5) * vec2(0.006, 0.008);
    vec3 t = texture2D(tColor, uv).rgb;
    base = mix(base, t * (0.75 + 0.5 * g2) + vec3(0.25, 0.09, 0.01) * smoothstep(0.55, 0.8, g1), uReal);
  }
  // Randverdunkelung: am Rand sieht man in kühlere, rötere Schichten
  vec3 limb = vec3(1.0) - vec3(0.42, 0.56, 0.72) * (1.0 - pow(mu, 0.55));
  gl_FragColor = vec4(base * limb * 2.6, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Korona: eine der Kamera zugewandte Scheibe um die Sonne – Schein, der nach außen abfällt, mit Strahlen
const CORONA_VERT = /* glsl */ `
varying vec2 vQ;
void main() {
  vQ = position.xy;
  vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float s = length(modelMatrix[0].xyz);
  gl_Position = projectionMatrix * (c + vec4(position.xy * s, 0.0, 0.0));
}`;
const CORONA_FRAG = /* glsl */ `
uniform float uTime, uGain;
varying vec2 vQ;
${NOISE3}
void main() {
  float r = length(vQ);                       // 1 = Sonnenrand
  if (r < 0.985) discard;
  float a = atan(vQ.y, vQ.x);
  float rays = 0.55 + 0.45 * fbm3(vec3(cos(a) * 2.6, sin(a) * 2.6, uTime * 0.02 + r * 0.35)) + 0.25 * n3(vec3(cos(a) * 9.0, sin(a) * 9.0, uTime * 0.05));
  float fall = pow(1.0 / r, 5.0) * rays * 0.55 + pow(1.0 / r, 12.0) * 0.9;
  fall *= smoothstep(8.0, 4.5, r);
  gl_FragColor = vec4(vec3(1.0, 0.78, 0.5) * fall * uGain, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

let sphereLo = null, sphereHi = null, sphereFar = null;
const sphere = (hi) => (hi ? (sphereHi ||= latLonSphere(128, 64)) : (sphereLo ||= latLonSphere(72, 36)));

export class Body {
  /**
   * @param {string} key  @param {object} cfg aus BODIES (cosmos/bodies.js): kind, a, b, flat?, tex?, normal?, ring?, haze?, soft?, atmo?
   */
  constructor(key, cfg, { engine, tier }) {
    this.key = key; this.cfg = cfg; this.engine = engine; this.tier = tier;
    this.isSun = cfg.kind === 'star';
    this.real = false; this.wanted = false; this.loading = null; this.lastSeen = 0;
    const flat = 1 - (cfg.flat || 0);
    this.flat = flat;
    this.uniforms = {
      tColor: { value: null }, tNormal: { value: null }, tRing: { value: null },
      uSun: { value: new THREE.Vector3(1, 0, 0) }, uCam: { value: new THREE.Vector3(0, 0, 3) },
      uA: { value: new THREE.Color(cfg.a) }, uB: { value: new THREE.Color(cfg.b) }, uAtmo: { value: new THREE.Color(cfg.atmo || '#000000') },
      uKind: { value: { rock: 0, cloud: 1, gas: 2, ice: 3, star: 0 }[cfg.kind] ?? 0 }, uSeed: { value: cfg.seed ?? key.length * 9.7 + 13 },
      uReal: { value: 0 }, uHasNormal: { value: 0 }, uFlat: { value: flat }, uRing: { value: 0 }, uRelief: { value: cfg.relief ?? 1 },
      uSunE: { value: 1.42 * (cfg.gain ?? 1) }, uSunAng: { value: 0.001 }, uOcc: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) }, uHaze: { value: cfg.haze || 0 }, uSoft: { value: cfg.soft ?? 0.02 }, uFill: { value: 0.0015 }, uTime: { value: 0 }, uHalf: { value: 1 }, uGain: { value: 1 },
    };
    const hi = tier === 'high';
    this.group = new THREE.Group();
    this.surface = new THREE.Mesh(sphere(hi), new THREE.ShaderMaterial({ vertexShader: BODY_VERT, fragmentShader: this.isSun ? SUN_FRAG : BODY_FRAG, uniforms: this.uniforms }));
    this.surface.frustumCulled = false;
    this.group.add(this.surface);
    this._inv = new THREE.Matrix4(); this._s = new THREE.Vector3();
    if (cfg.ring) this._buildRing();
    if (this.isSun) {
      this.corona = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.ShaderMaterial({ vertexShader: CORONA_VERT, fragmentShader: CORONA_FRAG, uniforms: this.uniforms, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      this.corona.frustumCulled = false;
      this.group.add(this.corona);
    }
  }

  _buildRing() {
    // Ringscheibe in der Äquatorebene; aU läuft von innen (0) nach außen (1) – so liegt das Ringbild richtig
    const seg = 160, pos = new Float32Array((seg + 1) * 2 * 3), au = new Float32Array((seg + 1) * 2), idx = new Uint16Array(seg * 6);
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.set([c * RING_INNER, 0, s * RING_INNER, c * RING_OUTER, 0, s * RING_OUTER], i * 6);
      au[i * 2] = 0; au[i * 2 + 1] = 1;
      if (i < seg) idx.set([i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2], i * 6);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aU', new THREE.BufferAttribute(au, 1));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    // Nicht als "transparent" angemeldet: so bleiben beide Hälften in der Reihenfolge der Körper
    // (hintere Hälfte – Planet – vordere Hälfte); gemischt wird über die Durchsicht des Ringbildes trotzdem.
    const mat = (half) => new THREE.ShaderMaterial({
      vertexShader: RING_VERT, fragmentShader: RING_FRAG, uniforms: { ...this.uniforms, uHalf: { value: half } },
      transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      side: THREE.DoubleSide, depthWrite: false, depthTest: false,
    });
    this.ringBack = new THREE.Mesh(g, mat(-1)); this.ringFront = new THREE.Mesh(g, mat(1));
    this.ringBack.frustumCulled = this.ringFront.frustumCulled = false;
    this.group.add(this.ringBack, this.ringFront);
    this.uniforms.uRing.value = 1;
  }

  /** Zeichenreihenfolge: Körper von fern nach nah (siehe cosmos.js); der Ring umschließt seinen Planeten. */
  setOrder(order) {
    this.surface.renderOrder = order;
    if (this.ringBack) { this.ringBack.renderOrder = order - 0.5; this.ringFront.renderOrder = order + 0.4; }
    if (this.corona) this.corona.renderOrder = order + 0.2;
  }

  /** Stufe im Menü gewechselt: load() greift dann wieder, sobald der Körper groß genug im Bild ist. */
  retier(tier) { this.tier = tier; }
  /** Kleine Scheiben mit grobem Netz (siehe planet/earth.js). @param {number} px Halbmesser im Bild */
  setSize(px) { const far = px < 60; if (far === !!this._far) return; this._far = far; this._geo ||= this.surface.geometry; this.surface.geometry = far ? (sphereFar ||= latLonSphere(28, 14)) : this._geo; }

  /** Aufnahmen holen, sobald der Körper groß genug im Bild ist. */
  load() {
    if (this.tier === 'low' || this.loading || !this.cfg.tex) return this.loading || Promise.resolve(false);
    const hi = this.tier === 'high', c = this.cfg, an = Math.min(this.engine.anisotropy || 4, 8);
    const pick = (names) => (hi ? names : [...names].reverse());
    this.loading = Promise.all([
      spaceTexture(c.tex, c.texSlots ? pick(c.texSlots) : ['color'], { anisotropy: an }),
      c.normal ? spaceTexture(c.tex, pick(c.normal), { srgb: false, anisotropy: an }) : null,
      c.ring ? spaceTexture(c.tex, ['ring'], { anisotropy: an, wrapS: false }) : null,
    ]).then(([color, normal, ring]) => {
      if (!color) return false;
      const u = this.uniforms;
      u.tColor.value = color;
      if (normal) { u.tNormal.value = normal; u.uHasNormal.value = 1; }
      if (ring) u.tRing.value = ring;
      this.real = true;
      return true;
    });
    return this.loading;
  }

  /** Kamera ins körperfeste System holen (in Äquatorradien; die Abplattung steckt nur im Kugelnetz). Nach dem Platzieren aufrufen. */
  setCamera(camera) {
    const g = this.group;
    this._inv.compose(g.position, g.quaternion, this._s.setScalar(g.scale.x)).invert();
    this.uniforms.uCam.value.copy(camera.position).applyMatrix4(this._inv);
  }

  update(dt) {
    const u = this.uniforms;
    u.uTime.value += dt;
    if (this.real && u.uReal.value < 1) u.uReal.value = Math.min(1, u.uReal.value + dt / 0.8);
  }
}
