// Die Erde, wie man sie aus dem All sieht – für den Orbit-Globus und den Kosmos gemeinsam.
//
// Was echt ist (Bibliothek "space", siehe docs/space.md):
//   Tag          NASA Blue Marble Next Generation, Juli 2004 – ein wolkenfreies Mosaik aus Aufnahmen
//   Nacht        Stadtlichter nach NASA Black Marble (Suomi NPP)
//   Wolken       eine echte, zusammengesetzte Aufnahme – nicht das Wetter von heute; sie driftet langsam
//   Relief       aus dem NASA-Höhenmodell, überhöht (sonst sähe man es aus dem All nicht)
//   Winter       Schneedecke der Nordhalbkugel aus dem Januar-Mosaik, eingeblendet nach Jahreszeit
// Was gerechnet ist: Licht, Schatten der Wolken, Sonnenglanz auf dem Meer und die Lufthülle
//   (Rayleigh-Streuung mit Luftmasse – daher blauer Dunst, heller Rand und roter Saum an der
//   Tag-Nacht-Grenze). Ohne Bibliothek (Stufe "low" oder Dateien fehlen) zeichnet dieselbe
//   Beleuchtung eine schlichte Erde aus der Küstenlinien-Maske; die Aufnahmen blenden ein, sobald sie da sind.
//
// Körperfest: y = Nordpol, z = 0° Länge, x = 90° Ost. Die Kugel hat Radius 1; wer sie nutzt, setzt
// group.position/quaternion/scale und ruft update(). Sonnenrichtung: uniforms.uSun (körperfest).

import * as THREE from '../../vendor/three.min.js';
import { latLonSphere, BODY_VERT, ATMO_GLSL, spaceTexture, spaceTier } from './shared.js';
import { atmo } from '../render/atmosphere.js';

/** Sichtbare Skalenhöhe der Luft in Erdradien (echt: 0.0013; etwas gestreckt, damit der Saum auf dem Telefon lesbar bleibt). */
const HS = 0.0030;
export const EARTH_SHELL = 1 + HS * 9;
/** Rayleigh: senkrechte optische Tiefe für Rot, Grün, Blau. */
const BETA = 'vec3(0.046, 0.108, 0.265)';

const NOISE = /* glsl */ `
float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x), u.y); }
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
// dasselbe im Raum – auf der Kugel ohne Naht und ohne Stauchung an den Polen
float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise3(vec3 p) { vec3 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1.0, 0.0, 0.0)), u.x), mix(h31(i + vec3(0.0, 1.0, 0.0)), h31(i + vec3(1.0, 1.0, 0.0)), u.x), u.y),
             mix(mix(h31(i + vec3(0.0, 0.0, 1.0)), h31(i + vec3(1.0, 0.0, 1.0)), u.x), mix(h31(i + vec3(0.0, 1.0, 1.0)), h31(i + vec3(1.0, 1.0, 1.0)), u.x), u.y), u.z); }
float fbm3(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vnoise3(p); p = p * 2.07 + 3.7; a *= 0.5; } return s; }`;

const SURFACE_FRAG = /* glsl */ `
uniform sampler2D tLand, tDay, tAux1, tAux2;
uniform vec3 uSun, uCam;
uniform float uTime, uReal, uGrid, uSeason, uCloudShift, uRelief, uLights, uTexW;
uniform vec4 uWorldHaze;
// Unter der Welt (Fassung 10): dieselbe Himmelstafel wie der Himmel darüber (render/atmos) – dann gibt es am Horizont keine Kante.
uniform sampler2D tSkyView; uniform vec4 uSkyP; uniform vec2 uSkyH; uniform vec3 uSkyGain; uniform vec3 uNightH; uniform vec4 uSkyGrey;
uniform sampler2D tCloud, tCloudD; uniform vec4 uCloudView;
uniform float uWorldAir;
varying vec3 vP; varying vec2 vUv;
const vec3 BETA = ${BETA};
const float SUN_E = 1.42;            // Sonnenlicht im HDR-Maß der Nachbearbeitung
${ATMO_GLSL}
${NOISE}
// Lichtpunkte in einem Raster über die Karte: je Feld höchstens einer, versetzt und verschieden groß – ohne
// erkennbare Reihen. Die Felder sind je Breitenkreis so breit wie hoch (sonst würden sie polwärts zu Strichen).
float sparkle(vec2 uv, float w, float lights) {
  float gy = uv.y * w * 0.5, row = floor(gy);
  float cl = max(cos((0.5 - (row + 0.5) / (w * 0.5)) * 3.14159), 0.12);
  float gx = uv.x * w * cl;
  vec2 id = vec2(floor(gx), row), q = vec2(fract(gx), fract(gy)) - 0.5;
  float r1 = h21(id), r2 = h21(id + 17.3), r3 = h21(id + 41.7), r4 = h21(id + 7.7);
  float size = mix(0.09, 0.24, r1 * r1);
  float on = step(1.0 - clamp(0.10 + lights * 1.5, 0.0, 0.7), r4);
  return on * smoothstep(size, size * 0.3, length(q - (vec2(r2, r3) - 0.5) * 0.55)) * (0.5 + r1);
}
void main() {
  vec3 N = normalize(vP), S = normalize(uSun);
  vec3 V = normalize(uCam - N);
  float mus = dot(N, S), muv = max(dot(N, V), 0.0);
  float cosLat = sqrt(max(1.0 - N.y * N.y, 1e-4));
  vec3 Te = vec3(N.z, 0.0, -N.x) / cosLat, Tn = cross(N, Te);          // Ost, Nord

  // ── Eingangsgrößen: aus Aufnahmen (uReal) oder schlicht erzeugt
  vec3 albedo = vec3(0.0); vec2 nxy = vec2(0.0);
  float water = 0.0, cloud = 0.0, cloudS = 0.0, lights = 0.0;
  if (uReal < 0.999) {
    float land = smoothstep(0.3, 0.7, texture2D(tLand, vUv).r), absLat = asin(clamp(abs(N.y), 0.0, 1.0));
    float nz = fbm(vUv * vec2(46.0, 23.0));
    vec3 landCol = mix(vec3(0.10, 0.17, 0.06), vec3(0.42, 0.33, 0.19), smoothstep(0.35, 0.75, nz + (0.52 - abs(absLat - 0.42)) * 0.5));
    landCol = mix(landCol, vec3(0.82, 0.86, 0.9), smoothstep(1.12, 1.24, absLat + nz * 0.12));
    vec3 seaCol = mix(vec3(0.006, 0.02, 0.06), vec3(0.01, 0.04, 0.09), fbm(vUv * vec2(18.0, 9.0) + 3.0));
    seaCol = mix(seaCol, vec3(0.7, 0.78, 0.84), smoothstep(1.28, 1.40, absLat + nz * 0.1) * 0.8);
    float c = fbm(vUv * vec2(22.0, 11.0) + vec2(uTime * 0.004, 0.0));
    float pc = smoothstep(0.52, 0.78, c) * 0.8 * (1.0 - smoothstep(1.25, 1.45, absLat) * 0.5);
    albedo = mix(seaCol, landCol, land); water = 1.0 - land; cloud = pc; cloudS = pc;
  }
  if (uReal > 0.001) {
    vec3 day = texture2D(tDay, vUv).rgb;
    vec3 a1 = texture2D(tAux1, vUv).rgb;                          // Normale Ost, Normale Nord, Wasser
    vec3 a2 = texture2D(tAux2, vUv).rgb;                          // Stadtlichter, (Wolken), Winterschnee
    vec2 cuv = vec2(vUv.x + uCloudShift, vUv.y);
    // Schatten der Wolken: ein Stück in Richtung Sonne nachsehen – je flacher sie steht, desto weiter
    vec2 toSun = vec2(dot(S, Te) / max(cosLat, 0.2) / 6.2832, -dot(S, Tn) / 3.1416) * 0.0042 * clamp(1.0 / max(mus, 0.14), 1.0, 5.0);
    float gc = texture2D(tAux2, cuv).g, gs = texture2D(tAux2, cuv + toSun).g;
    // Aus der Nähe ist ein Bildpunkt der Aufnahmen 10 bis 20 km groß – alles wird weich wie Watte. Dann gibt ein
    // erzeugtes Feinmuster den Wolkenrändern und dem Land wieder Körnung. Erfunden, nicht gemessen (docs/space.md).
    float zoomIn = smoothstep(1.2, 5.0, 1.0 / max(fwidth(vUv.x) * uTexW, 1e-4));
    float lo = 0.16, hi = 0.92;
    if (zoomIn > 0.0) {
      float ca = uCloudShift * 6.2832, cc = cos(ca), sn = sin(ca);
      vec3 Nc = vec3(N.x * cc - N.z * sn, N.y, N.x * sn + N.z * cc);          // das Muster zieht mit den Wolken
      float d = (fbm3(Nc * 520.0) - 0.5) * zoomIn;
      float edge = smoothstep(0.03, 0.3, gc);
      gc = clamp(gc + d * 0.85 * edge, 0.0, 1.0); gs = clamp(gs + d * 0.85 * smoothstep(0.03, 0.3, gs), 0.0, 1.0);
      lo = mix(0.16, 0.30, zoomIn); hi = mix(0.92, 0.70, zoomIn);
      day *= 1.0 + (fbm3(N * 2300.0) - 0.5) * 0.26 * zoomIn * (1.0 - a1.b);
    }
    float rc = smoothstep(lo, hi, gc), rs = smoothstep(lo, hi, gs);
    day = mix(day, vec3(0.80, 0.84, 0.89), a2.b * uSeason * 0.92);
    albedo = mix(albedo, day, uReal); water = mix(water, a1.b, uReal);
    cloud = mix(cloud, rc, uReal); cloudS = mix(cloudS, rs, uReal);
    nxy = (a1.rg * 2.0 - 1.0) * uRelief * uReal;
    lights = a2.r * a2.r * uReal;
    // Aus der Nähe wird jeder Bildpunkt des Lichterbilds zum großen Fleck. Dann zerlegen erzeugte Lichtpunkte
    // ihn in viele kleine Lichter – Städte funkeln, statt zu glimmen. Wo es heller ist, brennen mehr davon.
    if (zoomIn > 0.0 && lights > 0.0005) {
      float mag = 1.0 / max(fwidth(vUv.x) * uTexW, 1e-4);
      float fine = smoothstep(7.0, 22.0, mag);                       // sehr nah: eine zweite, feinere Lage
      float sp = mix(sparkle(vUv, uTexW * 3.0, lights), sparkle(vUv + 0.37, uTexW * 11.0, lights), fine);
      lights *= mix(1.0, sp * 10.0 + 0.05, zoomIn);
    }
  }
  if (uGrid > 0.0) {                                               // Gradnetz alle 15°, auf Wunsch
    vec2 g = vec2(vUv.x * 24.0, vUv.y * 12.0), gl = abs(fract(g - 0.5) - 0.5) / fwidth(g);
    albedo = mix(albedo, vec3(1.0), (1.0 - min(min(gl.x, gl.y), 1.0)) * uGrid * (1.0 - smoothstep(0.92, 0.98, abs(N.y))));
  }

  // ── Licht am Boden: Sonne durch die Luft (gerötet, wo sie flach steht) und blaues Himmelslicht
  vec3 Nb = normalize(N + Te * nxy.x + Tn * nxy.y);
  float mub = dot(Nb, S), am = airmass(mus);
  vec3 sunGround = exp(-BETA * am) * smoothstep(-0.06, 0.03, mus) * SUN_E;
  vec3 skyFill = vec3(0.040, 0.068, 0.13) * smoothstep(-0.14, 0.25, mus);
  float shadow = 1.0 - 0.62 * cloudS * (1.0 - cloud);
  vec3 ground = albedo * (sunGround * max(mub, 0.0) * shadow + skyFill);
  // Sonnenglanz auf dem Wasser: Wellen streuen das Spiegelbild der Sonne zu einem weiten, matten Fleck (aus großer
  // Höhe kein weißes Loch, sondern ein heller Schimmer); bei flachem Blick wird das Meer silbern (Fresnel)
  vec3 Hh = normalize(S + V);
  float nh = max(dot(N, Hh), 0.0), fres = 0.02 + 0.98 * pow(1.0 - max(dot(V, Hh), 0.0), 5.0);
  ground += sunGround * (pow(nh, 150.0) * 0.62 + pow(nh, 26.0) * 0.17) * (0.5 + 7.0 * fres) * water * shadow * step(0.0, mus);

  // ── Wolken liegen über der dichtesten Luft: länger hell, weniger gerötet; zur Sonne hin dichter → dunkler
  vec3 sunCloud = exp(-BETA * am * 0.45) * smoothstep(-0.10, 0.02, mus) * SUN_E;
  float selfShade = 1.0 - 0.42 * clamp(cloudS - cloud * 0.55, 0.0, 1.0);
  vec3 cloudCol = vec3(0.95) * (sunCloud * (0.28 + 0.72 * max(mus, 0.0)) * selfShade + skyFill * 1.5);
  vec3 col = mix(ground, cloudCol, cloud);

  // ── Nacht: Stadtlichter gehen in der Dämmerung an; Wolken decken sie zu
  float night = smoothstep(0.07, -0.13, mus);
  col += vec3(1.0, 0.72, 0.40) * lights * uLights * night * (1.0 - 0.82 * cloud);
  col += albedo * 0.0012 * night;

  vec3 bare = col;
  // ── Luft zwischen Boden und Auge: schluckt (Blau zuerst) und streut Sonnenlicht herein
  vec3 Tv = exp(-BETA * airmass(muv) * 0.9);
  float cs = dot(S, -V);
  // die Luft liegt in Schichten: unten kommt das Sonnenlicht an der Tag-Nacht-Grenze gerötet an, oben noch fast weiß –
  // darum ist die Dämmerung nicht nur rot, sondern hat ihr graublaues Zwielicht
  vec3 sunAir = (0.6 * exp(-BETA * am * 0.6) + 0.4 * exp(-BETA * am * 0.07)) * smoothstep(-0.20, 0.06, mus) * SUN_E;
  vec3 inscatter = sunAir * (phaseRayleigh(cs) * 0.36 * (1.0 - Tv) + phaseMie(cs) * 0.005 * (1.0 - Tv.r));
  col = col * mix(Tv, vec3(1.0), cloud * 0.45) + inscatter * (1.0 - cloud * 0.3);
  // Unter der Welt (world/planet-below.js): Zum Horizont hin geht die Kugel im selben Dunst auf wie der Himmel darüber.
  col = mix(col, uWorldHaze.rgb, uWorldHaze.a * pow(1.0 - clamp(muv, 0.0, 1.0), 4.0));
  if (uWorldAir > 0.001) {
    float rc = length(uCam), km = length(N - uCam) * 6371.0, h0 = max((rc - 1.0) * 6371.0, 0.0);
    vec3 U = uCam / rc, D = -V;
    float mu = clamp(dot(D, U), -1.0, 1.0), za = acos(mu);
    vec3 dh = D - U * mu, sh = S - U * dot(S, U);
    float ca = dot(dh, sh) / max(length(dh) * length(sh), 1e-5);
    float y = 0.5 + 0.5 * sqrt(clamp((za - uSkyH.x) / uSkyH.y, 0.0, 1.0));
    vec3 L = texture2D(tSkyView, (vec2(sqrt(clamp(0.5 - 0.5 * ca, 0.0, 1.0)), y) * vec2(191.0, 107.0) + 0.5) / vec2(192.0, 108.0)).rgb * uSkyGain;
    vec2 k = mu / vec2(8.0, 1.2), a = exp(-h0 / vec2(8.0, 1.2)) * (1.0 - exp(-clamp(k * km, -40.0, 40.0))) / min(k, vec2(-1e-4));
    vec3 T = exp(-(vec3(6.1e-3, 13.2e-3, 31.6e-3) * a.x + 6.0e-3 * a.y));
    vec3 air = mix(uNightH * (1.0 - T) * uSkyP.w, L, uSkyP.z);
    vec3 world = bare * T + mix(air, uSkyGrey.rgb * (1.0 - T), uSkyGrey.w);
    if (uCloudView.w > 0.5) { vec4 c = texture2D(tCloud, gl_FragCoord.xy * uCloudView.xy); world = world * c.a + c.rgb; }
    col = mix(col, world, uWorldAir);
  }

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Der Saum außerhalb der Erdscheibe: Blickstrahlen, die den Boden verfehlen und nur Luft streifen.
const SHELL_FRAG = /* glsl */ `
uniform vec3 uSun, uCam;
uniform float uShellGain, uShellCut;
varying vec3 vP;
const vec3 BETA = ${BETA};
const float SUN_E = 1.42;
const float HS = ${HS.toFixed(5)};
${ATMO_GLSL}
void main() {
  vec3 S = normalize(uSun), D = normalize(vP - uCam);
  float rc = length(uCam), tc = -dot(uCam, D);
  // Luftdichte auf Höhe der Kamera (aus dem All: null) und Kosinus des Blicks zum Zenit dort
  float ecam = exp(-max(rc - 1.0, 0.0) / HS), muUp = dot(uCam, D) / rc;
  vec3 tau; float mus, dens;
  if (tc <= 0.0) {
    // Blick nach oben, aus der Lufthülle heraus: nur was über der Kamera liegt
    dens = ecam; mus = dot(uCam, S) / rc;
    tau = BETA * airmass(muUp) * ecam;
  } else {
    // Blick am Boden vorbei: der Strahl streift die Luft in der Höhe h über dem Boden.
    // Wo er die Kugel nur rechnerisch schneidet (hinter der Kante des Kugelnetzes), zählt er als streifend.
    vec3 Pc = uCam + D * tc;
    float d = length(Pc), h = max(d - 1.0, 0.0);
    // Unter der Welt wird ohne Tiefe gezeichnet: Die Rückwand der Hülle läge sonst als heller Streifen auf dem Land vor dem Horizont.
    if (uShellCut > 0.5 && d < 1.0) discard;
    dens = exp(-h / HS); mus = dot(Pc / d, S);
    tau = BETA * max(76.0 * dens - airmass(-muUp) * ecam, 0.0);     // ganzer Streifweg, abzüglich des Stücks hinter der Kamera
  }
  // Das Sonnenlicht hat auf dieser Höhe um so mehr Luft hinter sich, je dichter sie hier ist:
  // unten glüht der Saum an der Tag-Nacht-Grenze rot, darüber bleibt er blau
  vec3 sunAir = exp(-BETA * airmass(mus) * (0.06 + 0.94 * dens)) * smoothstep(-0.22, 0.04, mus) * SUN_E;
  float cs = dot(S, D);
  vec3 col = sunAir * (phaseRayleigh(cs) * 0.36 * (1.0 - exp(-tau)) + phaseMie(cs) * 0.008 * (1.0 - exp(-tau.r)));
  gl_FragColor = vec4(col * uShellGain, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

let shared = null;   // Aufnahmen werden von allen Erd-Instanzen geteilt (eine GPU-Kopie)

export class Earth {
  /**
   * @param {object} o { engine, landTexture?, segments? }  landTexture: Küstenlinien-Maske für die schlichte Darstellung;
   *   segments: Feinheit des Kugelnetzes entlang des Äquators (aus geringer Höhe sieht man sonst Ecken am Horizont)
   */
  constructor({ engine, landTexture = null, segments = 0 }) {
    this.engine = engine;
    this.tier = spaceTier(engine);
    this.ready = this.tier === 'low' ? true : false;     // false, solange Aufnahmen noch laden (für Prüfungen)
    this.real = false;
    this.uniforms = {
      tLand: { value: landTexture }, tDay: { value: null }, tAux1: { value: null }, tAux2: { value: null },
      uSun: { value: new THREE.Vector3(1, 0, 0) }, uCam: { value: new THREE.Vector3(0, 0, 3) },
      uTime: { value: 0 }, uReal: { value: 0 }, uGrid: { value: 0 }, uSeason: { value: 0 }, uCloudShift: { value: 0 },
      uRelief: { value: 1.0 }, uLights: { value: 2.8 }, uTexW: { value: 2048 }, uWorldHaze: { value: new THREE.Vector4(0, 0, 0, 0) }, uShellGain: { value: 1 }, uShellCut: { value: 0 },
      uWorldAir: { value: 0 }, tSkyView: atmo.tSkyView, uSkyP: atmo.uSkyP, uSkyH: atmo.uSkyH, uSkyGain: atmo.uSkyGain, uNightH: atmo.uNightH, uSkyGrey: atmo.uSkyGrey,
      tCloud: atmo.tCloud, tCloudD: atmo.tCloudD, uCloudView: atmo.uCloudView,
    };
    const hi = this.tier === 'high';
    // Das Netz ist ein Vieleck: Zwischen seinen Ecken läge es unter der wahren Kugel, und aus geringer Höhe bliebe am
    // Horizont ein dunkler Spalt zur Lufthülle. Darum ist es eine Spur größer – so viel, dass seine Flächen die Kugel berühren.
    const seg = segments || (hi ? 256 : 192);
    this.surface = new THREE.Mesh(latLonSphere(seg, seg / 2, 1 / Math.cos((Math.SQRT2 * Math.PI) / seg)), new THREE.ShaderMaterial({ vertexShader: BODY_VERT, fragmentShader: SURFACE_FRAG, uniforms: this.uniforms }));
    this.shell = new THREE.Mesh(latLonSphere(96, 48, EARTH_SHELL), new THREE.ShaderMaterial({
      vertexShader: BODY_VERT, fragmentShader: SHELL_FRAG, uniforms: this.uniforms,
      side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
    }));
    this.surface.frustumCulled = this.shell.frustumCulled = false;
    this.shell.renderOrder = 2;
    this.group = new THREE.Group();
    this.group.add(this.surface, this.shell);
    // Kamera ins körperfeste System holen – direkt vor dem Zeichnen, dann stimmt es für jede Szene
    const inv = new THREE.Matrix4();
    this.surface.onBeforeRender = (renderer, scene, camera) => {
      inv.copy(this.group.matrixWorld).invert();
      this.uniforms.uCam.value.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inv);
    };
  }

  /**
   * Aus der Ferne ein grobes Netz: Sind die Dreiecke kleiner als ein Bildpunkt, rät die Grafikeinheit die Verkleinerung der
   * Aufnahmen falsch, und die Erde flimmert wie Schnee. @param {number} px Halbmesser im Bild
   */
  setSize(px) {
    const far = px < 170; if (far === !!this._far) return; this._far = far;
    if (!this._geo) { const s = 40; this._geo = [this.surface.geometry, latLonSphere(s, s / 2, 1 / Math.cos((Math.SQRT2 * Math.PI) / s) ** 0.5)]; }
    this.surface.geometry = this._geo[far ? 1 : 0];
  }

  setLandTexture(tex) { this.uniforms.tLand.value = tex; }

  /** Aufnahmen laden (einmal für alle Instanzen) – blockiert nichts; bis dahin gilt die schlichte Darstellung. */
  load() {
    if (this.tier === 'low') return Promise.resolve(false);
    if (!shared) {
      const s = this.tier === 'high' ? ['4k', '2k'] : ['2k', '4k'];
      const an = Math.min(this.engine.anisotropy || 4, 8);
      shared = Promise.all([
        spaceTexture('earth', s.map((x) => 'day' + x), { srgb: true, anisotropy: an }),
        spaceTexture('earth-relief', s.map((x) => 'aux' + x), { srgb: false, anisotropy: an }),
        spaceTexture('earth-layers', s.map((x) => 'aux' + x), { srgb: false, anisotropy: an }),
      ]);
    }
    return shared.then(([day, a1, a2]) => {
      this.ready = true;
      if (!day || !a1 || !a2) return false;
      this.uniforms.tDay.value = day; this.uniforms.tAux1.value = a1; this.uniforms.tAux2.value = a2;
      this.uniforms.uTexW.value = a2.image?.width || 2048;
      this.real = true;
      return true;
    });
  }

  /**
   * Die Stufe wurde im Menü gewechselt: Von "low" kommend werden die Aufnahmen jetzt nachgeladen.
   * Bildgröße und Netzfeinheit wechseln erst beim nächsten Start; was schon geladen ist, bleibt.
   */
  retier() {
    const t = spaceTier(this.engine);
    if (t === this.tier) return;
    this.tier = t;
    if (t !== 'low' && !this.real) this.load();
  }

  /** @param {number} dt Sekunden  @param {number} timeMs Zeitpunkt, der gezeigt wird (für Wolkendrift und Jahreszeit) */
  update(dt, timeMs) {
    const u = this.uniforms;
    u.uTime.value += dt;
    if (this.real && u.uReal.value < 1) u.uReal.value = Math.min(1, u.uReal.value + dt / 0.9);
    // Wolken ziehen in rund 24 Tagen einmal um die Erde – langsam genug, dass es nie auffällt, schnell genug für den Zeitraffer
    u.uCloudShift.value = ((timeMs / 86400000 / 24) % 1 + 1) % 1;
    // Winter auf der Nordhalbkugel: am stärksten Ende Januar, weg im Hochsommer
    const day = (timeMs / 86400000 - 20) / 365.2422;
    u.uSeason.value = Math.max(0, Math.min(1, 0.5 + 0.62 * Math.cos(2 * Math.PI * day)));
  }

  dispose() { this.surface.geometry.dispose(); this.surface.material.dispose(); this.shell.geometry.dispose(); this.shell.material.dispose(); }
}
