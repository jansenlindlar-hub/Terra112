// Himmel in drei Schichten:
//   1. Atmosphäre  – physikalisch gerechnete Streuung am Tag (Rayleigh + Mie nach
//                    Preetham), weich überblendet in Dämmerung und Nacht; Sonne,
//                    Mond mit echter Phase, das Band der Milchstraße
//   2. Sterne      – der echte Sternhimmel: über 9000 Sterne aus dem HYG-Katalog,
//                    für Breitengrad und Sternzeit des Ortes ausgerichtet
//   3. Wolken      – Rauschfelder mit Eigenschatten und Silberrand, dazu Schleierwolken
//   4. Polarlicht  – nur wenn es laut Daten am Ort zu sehen ist (setAurora, gespeist von features/live):
//                    Vorhänge in 100–380 km Höhe über einer Kugel-Erde, perspektivisch richtig – ein fernes Oval
//                    steht als roter Schein tief am Horizont, ein nahes als grüne Bänder hoch am Himmel
// Dieselbe Atmosphäre liefert auch das Umgebungslicht (siehe engine.js): Glas,
// Wasser und nasser Asphalt spiegeln genau diesen Himmel.

import * as THREE from '../../vendor/three.min.js';
import { atmo, ATMO_GLSL } from './atmosphere.js';

const TOTAL_RAYLEIGH = [5.804542996261093e-6, 1.3562911419845635e-5, 3.0265902468824876e-5];
const MIE_CONST = [1.8399918514433978e14, 2.7798023919660528e14, 4.0790479543861094e14];

const DOME_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position * 50.0 + cameraPosition, 1.0);
  gl_Position.z = gl_Position.w * 0.9999;
}`;

const PREETHAM = /* glsl */ `
uniform vec3 uTrueSunDir;
uniform vec3 uBetaR; uniform vec3 uBetaM; uniform float uSunE; uniform float uDay; uniform float uSkyScale;
uniform vec3 uGrey; uniform float uOvercast;
vec3 preetham(vec3 dir) {
  float zenith = acos(max(0.0, dir.y));
  float inv = 1.0 / (cos(zenith) + 0.15 * pow(93.885 - degrees(zenith), -1.253));
  vec3 Fex = exp(-(uBetaR * 8400.0 * inv + uBetaM * 1250.0 * inv));
  float cosT = dot(dir, uTrueSunDir);
  float rP = 0.05968310365946075 * (1.0 + pow(cosT * 0.5 + 0.5, 2.0));
  float g = 0.78;
  float mP = 0.07957747154594767 * ((1.0 - g * g) / pow(1.0 - 2.0 * g * cosT + g * g, 1.5));
  vec3 ratio = (uBetaR * rP + uBetaM * mP) / (uBetaR + uBetaM);
  vec3 Lin = pow(uSunE * ratio * (1.0 - Fex), vec3(1.5));
  Lin *= mix(vec3(1.0), pow(uSunE * ratio * Fex, vec3(0.5)), clamp(pow(1.0 - uTrueSunDir.y, 5.0), 0.0, 1.0));
  vec3 c = (Lin + 0.1 * Fex) * 0.04 + vec3(0.0, 0.0003, 0.00075);
  return pow(c, vec3(0.92)) * uSkyScale;
}
// Himmel ohne Sonne, Mond und Wolken: Tagesmodell, zur Dämmerung hin die gemalte Palette.
vec3 terraSky(vec3 d) {
  if (uSkyP.y > 0.5) return terraSkyColor(d);
  vec3 flat_ = normalize(vec3(d.x, 0.0, d.z));
  vec3 night = mix(terraFogColor(flat_), uZenithColor, pow(clamp(d.y, 0.0, 1.0), 0.45));
  vec3 c = night;
  if (uDay > 0.001) c = mix(night, preetham(normalize(vec3(d.x, max(d.y, 0.0), d.z))), uDay);
  return mix(c, uGrey * (0.75 + 0.25 * (1.0 - clamp(d.y, 0.0, 1.0))), uOvercast);
}`;

// Polarlicht. Echte Farben: Grün ist die Sauerstofflinie bei 557,7 nm (um 110 km Höhe), Rot die bei 630 nm
// (über 200 km), der violette Saum an der Unterkante stammt vom Stickstoff. Wo das Band liegt (Entfernung
// polwärts, Breite), wie stark es ist und wie rot, kommt aus den Daten; die Falten und Strahlen sind erzeugt.
const AURORA = /* glsl */ `
uniform vec4 uAurora;      // x: Stärke 0…1, y: Entfernung des Bandes in km (polwärts +), z: halbe Breite in km, w: Rotanteil 0…1
uniform vec2 uAuroraDir;   // Richtung zum magnetischen Pol am Boden (x Ost, z Süd), Länge 1
vec3 terraAurora(vec3 d) {
  if (uAurora.x < 0.004 || d.y < 0.012) return vec3(0.0);
  const float R = 6371.0;
  vec2 hd = normalize(d.xz + vec2(1e-6));
  float a = dot(hd, uAuroraDir), b = dot(hd, vec2(-uAuroraDir.y, uAuroraDir.x));
  float sinE = d.y, cosE = sqrt(max(1.0 - sinE * sinE, 0.0)), q = R * R * sinE * sinE;
  // Wo trifft der Sehstrahl die Leuchtschicht (100 … 380 km)? Liegt das Band ganz woanders, ist hier nichts zu rechnen.
  float c1 = a * (-R * sinE + sqrt(q + 2.0 * R * 100.0 + 1.0e4)) * cosE - uAurora.y;
  float c2 = a * (-R * sinE + sqrt(q + 2.0 * R * 380.0 + 1.444e5)) * cosE - uAurora.y;
  if (c1 * c2 > 0.0 && min(abs(c1), abs(c2)) > uAurora.z * 2.3 + 130.0) return vec3(0.0);
  // Abtastpunkte je Bildpunkt versetzt (feine Körnung statt Streifen); Muster: "interleaved gradient noise" (Jimenez 2014)
  float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 sum = vec3(0.0);
  for (int i = 0; i < AURORA_STEPS; i++) {
    float f = (float(i) + jit) / float(AURORA_STEPS);
    float h = mix(94.0, 380.0, f * f);                                           // unten dichter abtasten
    float g = (-R * sinE + sqrt(q + 2.0 * R * h + h * h)) * cosE;                 // Bodenabstand des Leuchtpunkts [km]
    float across = a * g - uAurora.y, t = b * g;
    // das Band als Ganzes (diffuses Leuchten) und darin drei schmale, geschlängelte Bögen mit dunklen Lücken
    float env = exp(-pow(across / uAurora.z, 2.0));
    float w0 = (terraNoise(vec2(t * 0.0042, uTime * 0.014)) - 0.5) * 200.0;
    float o = 0.6 * uAurora.z;
    float arcs = exp(-pow((across + 0.85 * o - w0) / 72.0, 2.0)) + exp(-pow((across - 0.15 * o + w0 * 0.7) / 72.0, 2.0)) + exp(-pow((across - 1.15 * o - w0 * 1.3) / 72.0, 2.0));
    float rays = terraNoise(vec2(t * 0.06 + uTime * 0.1, across * 0.006 - uTime * 0.025));
    rays = 0.25 + 1.6 * rays * rays;
    float band = env * (0.16 + 0.9 * arcs * rays);
    float green = exp(-pow((h - 112.0) / 26.0, 2.0)), red = smoothstep(140.0, 250.0, h) * exp(-max(h - 250.0, 0.0) / 150.0);
    float violet = exp(-pow((h - 97.0) / 5.0, 2.0));
    vec3 em = vec3(0.2, 1.0, 0.4) * green * (1.0 - 0.45 * uAurora.w)
            + vec3(1.0, 0.15, 0.2) * red * (0.2 + 1.2 * uAurora.w)
            + vec3(0.55, 0.3, 1.0) * violet * 0.5;
    // Weglänge durch die Schicht: länger, je flacher der Blick (an der Schicht gemessen) – begrenzt, sonst gleißt der Horizont
    float cosAt = R * cosE / (R + h), path = min((h / 380.0 + 0.25) / sqrt(max(1.0 - cosAt * cosAt, 0.02)), 2.6);
    sum += em * band * path;
  }
  float horizon = smoothstep(0.012, 0.11, d.y);                                   // Dunst frisst das Licht am Horizont
  return sum * (uAurora.x * horizon * 0.3 / float(AURORA_STEPS));
}`;

const DOME_FRAG = /* glsl */ `
varying vec3 vDir;
${ATMO_GLSL}
${PREETHAM}
${AURORA}
uniform vec3 uMoonDir;
uniform vec3 uSunDiscColor;
uniform float uSunVis, uMoonVis, uStars, uEnv, uAir, uDip;
uniform mat3 uStarRot;   // äquatorial → lokal

const mat3 EQ_TO_GAL = mat3(-0.0548755604, 0.4941094279, -0.8676661490, -0.8734370902, -0.4448296300, -0.1980763734, -0.4838350155, 0.7469822445, 0.4559837762);

float fbmSky(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * terraNoise(p); p = p * 2.07 + 13.1; a *= 0.5; } return s; }

void main() {
  vec3 d = normalize(vDir);
  // Aus der Höhe liegt der Horizont unter Augenhöhe (Kimmtiefe): Der Himmel rückt mit hinunter.
  // (Die Tafel der Lufthülle kennt die Kimmtiefe schon.)
  float phys = step(0.5, uSkyP.y);
  vec3 ds = normalize(vec3(d.x, d.y + uDip * (1.0 - phys), d.z));
  vec3 col = terraSky(ds);
  if (ds.y < 0.0 && (phys < 0.5 || uEnv > 0.5)) {
    // unter dem Horizont: Dunst – fürs Umgebungslicht dunkler, wie Boden
    vec3 haze = terraSky(normalize(vec3(d.x, 0.0, d.z)));
    // (Fassung 7: der besonnte Boden strahlt warm zurück – das hellt Schatten und Wandfüße auf, statt sie blau zu färben)
    col = mix(haze, uBounce, uEnv * smoothstep(0.0, -0.22, ds.y));
  }
  // Mit der Höhe bleibt die Luft zurück, die den Himmel leuchten lässt: Er wird schwarz –
  // zuerst im Zenit, zuletzt in dem schmalen Band über dem Horizont.
  if (phys < 0.5) col *= mix(uAir, pow(uAir, 0.4), exp(-max(ds.y, 0.0) * 16.0));

  // Milchstraße
  if (uStars > 0.01 && d.y > -0.02) {
    vec3 g = EQ_TO_GAL * (d * uStarRot);
    float b = asin(clamp(g.z, -1.0, 1.0)), l = atan(g.y, g.x);
    float n = fbmSky(vec2(l * 3.0, b * 9.0) + 4.0);
    float band = exp(-pow(b / (0.13 + 0.08 * exp(-l * l / 0.5)), 2.0)) * (0.3 + 0.7 * exp(-l * l / 1.1));
    float dust = smoothstep(0.35, 0.75, fbmSky(vec2(l * 5.0 + 7.0, b * 22.0))) * exp(-pow(b / 0.05, 2.0));
    col += vec3(0.62, 0.66, 0.80) * band * (0.35 + 0.9 * n) * (1.0 - dust * 0.75) * uStars * 0.15 * smoothstep(-0.02, 0.2, d.y);
  }

  // Polarlicht: nur am dunklen, klaren Himmel (uStars trägt Dämmerung und Bedeckung schon in sich)
  if (uEnv < 0.5) col += terraAurora(d) * smoothstep(0.02, 0.55, uStars);

  // Sonne mit Randverdunkelung
  float sdot = dot(d, uTrueSunDir);
  if (uEnv < 0.5) {
    float limb = smoothstep(0.99990, 0.99997, sdot);
    col += uSunDiscColor * limb * (22.0 + 26.0 * smoothstep(0.99994, 1.0, sdot)) * uSunVis;
  }
  col += uSunDiscColor * (pow(max(sdot, 0.0), 1200.0) * 1.4 + pow(max(sdot, 0.0), 90.0) * 0.12 * (1.0 - phys)) * uSunVis * (1.0 - uEnv * 0.7);

  // Mond: beleuchtete Kugel – die Phase ergibt sich aus dem echten Sonnenstand
  float mdot = dot(d, uMoonDir);
  if (uMoonVis > 0.01 && mdot > 0.9995) {
    vec3 mr = normalize(cross(vec3(0.0, 1.0, 0.0), uMoonDir));
    vec3 mu = cross(uMoonDir, mr);
    vec3 rel = d - uMoonDir * mdot;
    vec2 q = vec2(dot(rel, mr), dot(rel, mu)) / 0.0135;
    float r2 = dot(q, q);
    if (r2 < 1.0) {
      vec3 n = normalize(mr * q.x + mu * q.y - uMoonDir * sqrt(1.0 - r2));
      float lit = smoothstep(-0.04, 0.18, dot(n, uTrueSunDir));
      float mare = 0.62 + 0.38 * smoothstep(0.35, 0.7, fbmSky(q * 2.3 + 9.0));
      float crater = 0.9 + 0.1 * terraNoise(q * 14.0);
      vec3 moon = vec3(0.92, 0.90, 0.84) * (0.012 + lit * 2.6) * mare * crater;
      col = mix(col, moon, smoothstep(1.0, 0.93, r2) * uMoonVis);
    }
  }
  col += vec3(0.6, 0.7, 1.0) * pow(max(mdot, 0.0), 420.0) * 0.05 * uMoonVis;

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const STAR_VERT = /* glsl */ `
attribute float aMag; attribute vec3 aColor;
uniform mat3 uStarRot; uniform float uStars, uPx, uTime;
varying vec3 vColor;
void main() {
  vec3 d = uStarRot * position;
  // Lichtverlust in Horizontnähe, Funkeln je nach Höhe
  float alt = clamp(d.y, 0.0, 1.0);
  float ext = smoothstep(-0.01, 0.16, d.y);
  float flux = pow(2.512, -aMag * 0.8) * 5.0;
  float tw = 1.0 + (0.32 - 0.22 * alt) * sin(uTime * (3.0 + fract(aMag * 7.3) * 4.0) + position.x * 90.0 + position.y * 40.0);
  vColor = aColor * flux * tw * ext * uStars;
  gl_Position = projectionMatrix * viewMatrix * vec4(d * 50.0 + cameraPosition, 1.0);
  gl_Position.z = gl_Position.w * 0.9999;
  gl_PointSize = uPx * clamp(2.6 - aMag * 0.33, 1.1, 3.6);
}`;
const STAR_FRAG = /* glsl */ `
varying vec3 vColor;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float a = exp(-r * r * 3.5);
  gl_FragColor = vec4(vColor * a, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const CLOUD_FRAG = /* glsl */ `
varying vec3 vDir;
${ATMO_GLSL}
${PREETHAM}
uniform float uCloudCover; uniform vec2 uCloudOffset; uniform vec3 uCloudLit; uniform vec3 uCloudShade;
uniform float uStorm; uniform vec4 uFlash;
float fbmC(vec2 p) {
  float a = 0.5, s = 0.0;
  mat2 m = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < CLOUD_OCT; i++) { s += a * terraNoise(p); p = m * p * 2.03 + 11.7; a *= 0.5; }
  return s / (1.0 - a * 2.0 + 1e-4) * 1.0;
}
float density(vec2 p) {
  // Die Verformung wandert mit der Zeit: Wolken ziehen nicht nur, sie quellen und zerfallen.
  vec2 q = p + 0.55 * vec2(terraNoise(p * 0.6 + 3.1 + uTime * 0.011), terraNoise(p * 0.6 + 8.4 - uTime * 0.009));
  float thr = mix(0.74, 0.27, uCloudCover) - uStorm * 0.07;
  return smoothstep(thr, thr + 0.24, fbmC(q));
}
void main() {
  vec3 d = normalize(vDir);
  if (d.y < -0.01 || uCloudCover < 0.02) discard;
  float y = max(d.y, 0.0);
  vec2 uv = d.xz / (y + 0.13) * 0.85 + uCloudOffset;
  float dens = density(uv);
  // Schleierwolken hoch oben
  float cirrus = smoothstep(0.52, 0.85, terraNoise(uv * vec2(0.35, 1.4) + 21.0) * 0.6 + terraNoise(uv * vec2(1.1, 4.0) + 5.0) * 0.4) * 0.22 * smoothstep(0.1, 0.5, uCloudCover + 0.25);
  float alpha = max(dens * 0.96, cirrus);
  if (alpha < 0.004) discard;
  // Eigenschatten: wie viel Wolke liegt zwischen diesem Punkt und der Sonne?
  vec2 toSun = normalize(uSunDir.xz + 1e-4) * (1.0 - abs(uSunDir.y) * 0.6);
  float shade = density(uv + toSun * 0.09) * 0.7 + density(uv + toSun * 0.24) * 0.5;
  float trans = exp(-shade * 1.5) * (0.55 + 0.45 * (1.0 - dens));
  vec3 col = mix(uCloudShade, uCloudLit, trans);
  // Silberrand zur Sonne hin
  float sdot = max(dot(d, uSunDir), 0.0);
  col += uFogSunColor * (pow(sdot, 14.0) * 0.9 + pow(sdot, 3.0) * 0.12) * (1.0 - dens * 0.75) * trans;
  // Gewitter: schwere, dunkle Unterseiten. Ein Blitz leuchtet die Wolken um seine Richtung von innen aus.
  col = mix(col, col * vec3(0.30, 0.33, 0.42), uStorm * (0.45 + 0.55 * dens));
  float fl = uFlash.w * (0.05 + 0.95 * pow(max(dot(d, normalize(uFlash.xyz)), 0.0), 5.0));
  // in der Ferne im Dunst aufgehen
  vec3 hor = terraSky(normalize(vec3(d.x, 0.0, d.z)));
  col = mix(hor, col, smoothstep(0.0, 0.26, d.y));
  col += vec3(0.72, 0.8, 1.0) * fl * (0.35 + 0.65 * dens) * 1.5;
  alpha *= smoothstep(-0.01, 0.07, d.y);
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** B−V-Farbindex → ungefähre Sternfarbe (linear). */
function starColor(bv) {
  const t = Math.max(-0.4, Math.min(2.0, bv));
  const r = t < 0.4 ? 0.62 + 0.38 * ((t + 0.4) / 0.8) : 1.0;
  const g = t < 0.4 ? 0.72 + 0.28 * ((t + 0.4) / 0.8) : 1.0 - 0.38 * ((t - 0.4) / 1.6);
  const b = t < 0.4 ? 1.0 : Math.max(0.3, 1.0 - 0.72 * ((t - 0.4) / 1.6));
  return [r, g, b];
}

export class Sky {
  constructor({ cloudOctaves = 5 } = {}) {
    this.uniforms = {
      ...atmo,
      uTrueSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uMoonDir: { value: new THREE.Vector3(0, -1, 0) },
      uSunDiscColor: { value: new THREE.Color(1, 0.95, 0.85) },
      uSunVis: { value: 1 }, uMoonVis: { value: 0 }, uStars: { value: 0 }, uEnv: { value: 0 }, uAir: { value: 1 }, uDip: { value: 0 },
      uStarRot: { value: new THREE.Matrix3() },
      uBetaR: { value: new THREE.Vector3() }, uBetaM: { value: new THREE.Vector3() }, uSunE: { value: 1000 }, uDay: { value: 1 }, uSkyScale: { value: 1 },
      uGrey: { value: new THREE.Color(0.5, 0.52, 0.55) }, uOvercast: { value: 0 },
      uCloudCover: { value: 0.3 }, uCloudOffset: { value: new THREE.Vector2() },
      uStorm: { value: 0 }, uFlash: { value: new THREE.Vector4(0, 1, 0, 0) },
      uCloudLit: { value: new THREE.Color(1, 1, 1) }, uCloudShade: { value: new THREE.Color(0.5, 0.55, 0.62) },
      uPx: { value: 1 },
      uAurora: { value: new THREE.Vector4(0, 400, 180, 0) }, uAuroraDir: { value: new THREE.Vector2(0, -1) },
    };
    const geo = new THREE.IcosahedronGeometry(1, 4);
    const dome = (uniforms) => new THREE.ShaderMaterial({ vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, uniforms, defines: { AURORA_STEPS: 10 }, side: THREE.BackSide, depthTest: false, depthWrite: false });
    const clouds = (uniforms) => new THREE.ShaderMaterial({
      vertexShader: DOME_VERT, fragmentShader: CLOUD_FRAG, uniforms, defines: { CLOUD_OCT: cloudOctaves },
      side: THREE.BackSide, depthTest: false, depthWrite: false,
      // bewusst nicht 'transparent': so bleibt die Wolkenschicht in der Reihenfolge vor der Fernsicht
      blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    const mk = (mat, order) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; return m; };

    this.dome = mk(dome(this.uniforms), -1000);
    this.clouds = mk(clouds(this.uniforms), -998);
    this.stars = null;
    this.group = new THREE.Group();
    this.group.add(this.dome, this.clouds);

    // Eigene kleine Szene fürs Umgebungslicht: derselbe Himmel, ohne Sonnenscheibe, Boden dunkel
    const envUniforms = { ...this.uniforms, uEnv: { value: 1 } };
    this.envScene = new THREE.Scene();
    this.envScene.add(mk(dome(envUniforms), 0), mk(clouds(envUniforms), 1));

    this._m = new THREE.Matrix3();
  }

  /** Echten Sternkatalog laden (assets/data/stars.json). Ohne Katalog bleibt der Himmel sternlos. */
  async loadStars(url) {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const cat = await res.json();
      const n = cat.n, pos = new Float32Array(n * 3), mag = new Float32Array(n), col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const ra = (cat.ra[i] / 1000) * (Math.PI / 180), dec = (cat.dec[i] / 1000) * (Math.PI / 180);
        pos[i * 3] = Math.cos(dec) * Math.cos(ra); pos[i * 3 + 1] = Math.cos(dec) * Math.sin(ra); pos[i * 3 + 2] = Math.sin(dec);
        mag[i] = cat.mag[i] / 100;
        const c = starColor(cat.ci[i] / 100);
        col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
      g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
      this.stars = new THREE.Points(g, new THREE.ShaderMaterial({
        vertexShader: STAR_VERT, fragmentShader: STAR_FRAG, uniforms: this.uniforms,
        blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false,
      }));
      this.stars.frustumCulled = false;
      this.stars.renderOrder = -999;
      this.stars.layers.mask = this.dome.layers.mask;
      this.group.add(this.stars);
      this.catalog = cat;
      return cat;
    } catch { return null; }
  }

  setLayer(layer) { for (const o of this.group.children) o.layers.set(layer); }

  /** Wolken mit Volumen (render/clouds) statt der gemalten Schicht. Das Umgebungslicht nimmt weiter die gemalten. */
  setVolumeClouds(mesh, on) {
    if (mesh && mesh.parent !== this.group) { mesh.renderOrder = -998; mesh.layers.mask = this.dome.layers.mask; this.group.add(mesh); }
    this.clouds.visible = !on;
  }

  /**
   * Polarlicht am Himmel – oder keines (null / strength 0). Die Werte kommen aus den Daten (features/live):
   *   strength  0…1 Helligkeit        bearing  Kompassrichtung polwärts in Grad (zum magnetischen Pol)
   *   distance  km bis zur Bandmitte in dieser Richtung (0 = über einem, negativ = das Band liegt äquatorwärts)
   *   width     halbe Breite des Bandes in km       red  0…1 Anteil des roten Leuchtens (starke Stürme)
   * Zu sehen ist es nur bei dunklem, klarem Himmel – das regelt der Himmel selbst.
   */
  setAurora(a) {
    const u = this.uniforms.uAurora.value;
    if (!a || !(a.strength > 0)) { u.x = 0; return; }
    const b = ((a.bearing ?? 0) * Math.PI) / 180;
    u.set(Math.min(1, a.strength), a.distance ?? 400, Math.max(40, a.width ?? 180), Math.max(0, Math.min(1, a.red ?? 0)));
    this.uniforms.uAuroraDir.value.set(Math.sin(b), -Math.cos(b));
  }

  /** Abtastschritte des Polarlichts (Rechenaufwand je Himmelspunkt): 6 sparsam … 16 fein. */
  setAuroraQuality(steps) {
    const m = this.dome.material;
    if (m.defines.AURORA_STEPS === steps) return;
    m.defines.AURORA_STEPS = steps; m.needsUpdate = true;
  }

  /** Sternhimmel ausrichten: äquatoriale Koordinaten → lokales System (x Ost, y oben, z Süd). */
  setStarRotation(latDeg, sidereal) {
    const p = (latDeg * Math.PI) / 180, st = Math.sin(sidereal), ct = Math.cos(sidereal), sp = Math.sin(p), cp = Math.cos(p);
    // Zeilen: Ost, oben, Süd
    this.uniforms.uStarRot.value.set(-st, ct, 0, cp * ct, cp * st, sp, sp * ct, sp * st, -cp);
  }

  /** Parameter des Tageshimmels aus dem Sonnenstand. */
  setSun(dir, turbidity = 4.5, rayleigh = 2.2) {
    const y = Math.max(-1, Math.min(1, dir[1]));
    const sunE = 1000 * Math.max(0, 1 - Math.exp(-((1.6110731556870734 - Math.acos(y)) / 1.5)));
    const fade = 1 - Math.max(0, Math.min(1, 1 - Math.exp(y)));
    const rc = rayleigh - (1 - fade);
    const mie = 0.434 * (0.2 * turbidity * 1e-17) * 0.005;
    this.uniforms.uSunE.value = sunE;
    this.uniforms.uBetaR.value.set(TOTAL_RAYLEIGH[0] * rc, TOTAL_RAYLEIGH[1] * rc, TOTAL_RAYLEIGH[2] * rc);
    this.uniforms.uBetaM.value.set(MIE_CONST[0] * mie, MIE_CONST[1] * mie, MIE_CONST[2] * mie);
    this.uniforms.uTrueSunDir.value.fromArray(dir);
  }

  /**
   * Dieselbe Rechnung wie im Shader, in JavaScript: Farbe des Tageshimmels in einer
   * Richtung. Damit bekommt der Dunst am Boden exakt die Farbe des Horizonts.
   */
  daySkyAt(dx, dy, dz, out) {
    const u = this.uniforms, bR = u.uBetaR.value, bM = u.uBetaM.value, sun = u.uTrueSunDir.value, E = u.uSunE.value;
    const y = Math.max(0, dy), len = Math.hypot(dx, y, dz) || 1;
    const x = dx / len, yy = y / len, z = dz / len;
    const zen = Math.acos(yy);
    const inv = 1 / (Math.cos(zen) + 0.15 * Math.pow(93.885 - (zen * 180) / Math.PI, -1.253));
    const cosT = x * sun.x + yy * sun.y + z * sun.z;
    const rP = 0.05968310365946075 * (1 + (cosT * 0.5 + 0.5) ** 2);
    const g = 0.78, mP = 0.07957747154594767 * ((1 - g * g) / Math.pow(1 - 2 * g * cosT + g * g, 1.5));
    const mixK = Math.max(0, Math.min(1, Math.pow(1 - sun.y, 5)));
    const b = [[bR.x, bM.x], [bR.y, bM.y], [bR.z, bM.z]];
    const add = [0, 0.0003, 0.00075];
    for (let i = 0; i < 3; i++) {
      const fex = Math.exp(-(b[i][0] * 8400 * inv + b[i][1] * 1250 * inv));
      const ratio = (b[i][0] * rP + b[i][1] * mP) / (b[i][0] + b[i][1]);
      let lin = Math.pow(Math.max(0, E * ratio * (1 - fex)), 1.5);
      lin *= 1 + (Math.pow(Math.max(0, E * ratio * fex), 0.5) - 1) * mixK;
      out[i] = Math.pow((lin + 0.1 * fex) * 0.04 + add[i], 0.92) * u.uSkyScale.value;
    }
    return out;
  }

  /**
   * Belichtung des Tageshimmels: Das Streumodell liefert echte Helligkeitsverhältnisse
   * (mittags vielfach heller als abends). Für die Anzeige wird es so skaliert, dass der
   * Horizont quer zur Sonne die gewünschte Helligkeit hat – wie eine Kamera, die nachregelt.
   */
  calibrate(targetLum) {
    const u = this.uniforms, sun = u.uTrueSunDir.value, hl = Math.hypot(sun.x, sun.z) || 1;
    u.uSkyScale.value = 1;
    const o = this.daySkyAt(-sun.z / hl, 0.035, sun.x / hl, this._cal || (this._cal = [0, 0, 0]));
    const l = 0.2126 * o[0] + 0.7152 * o[1] + 0.0722 * o[2];
    u.uSkyScale.value = Math.min(4, targetLum / Math.max(l, 1e-4));
  }
}
