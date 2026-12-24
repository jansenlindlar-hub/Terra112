// Raumanzug für den Kosmos: der Außenbord-Anzug der Shuttle-Ära (EMU) mit Manövriereinheit (MMU) –
// das NASA-Modell aus der Bibliothek (gemeinfrei; Flagge, Abzeichen und Beschriftung entfernt,
// siehe tools/assets/scripts/avatar-suit.mjs). Das Modell ist starr: Im All bewegt sich ein
// Mensch im Druckanzug kaum – was man sieht, sind die Lage im Raum und die Kaltgas-Stöße der
// 24 Düsen. Die App belegt die Teile ("Rollen") mit eigenen Materialien:
//   Stoff (weißes Gewebe mit feiner Webstruktur), Lack, Metall, goldbedampftes Visier (spiegelt die
//   Umgebung), rote Kennstreifen, Haltegurte, Helmlampen.
// Fehlt die Bibliothek, steht ein schlichter Astronaut aus Grundkörpern da.

import * as THREE from '../../vendor/three.min.js';
import { GLTFLoader } from '../../vendor/gltf-loader.js';
import { loadBytes } from '../library/library.js';
import { patchMaterial } from '../render/atmosphere.js';
import { clamp, damp } from '../core/math.js';

const templates = new Map();   // 'full' | 'low' → Promise<{ parts: { rolle: BufferGeometry } } | null>

function loadSuit(low) {
  const key = low ? 'low' : 'full';
  if (!templates.has(key)) {
    templates.set(key, (async () => {
      const bytes = (await loadBytes('avatar', 'space-suit', low ? 'model-low' : 'model')) || (low ? await loadBytes('avatar', 'space-suit', 'model') : null);
      if (!bytes) return null;
      const gltf = await new Promise((resolve, reject) => new GLTFLoader().parse(bytes, '', resolve, reject));
      const parts = {};
      gltf.scene.traverse((o) => { if (o.isMesh) parts[o.material.name] = o.geometry; });
      if (!parts.fabric) throw new Error('Raumanzug ohne Stoffteil');
      return { parts, info: gltf.parser.json.extras?.terra || {} };
    })().catch((err) => { console.info('[terra] Raumanzug nicht geladen:', err?.message || err); return null; }));
  }
  return templates.get(key);
}

// ───────────────────────────────────────────────────────── Materialien ──

// Webstruktur und Knitter für das Gewebe: Störung der Normale aus einem Rauschen im Objektraum
// (das Modell bringt keine brauchbaren Texturkoordinaten mit).
const WEAVE = {
  vertexPars: 'varying vec3 vSuitPos;\n',
  vertexMain: 'vSuitPos = position;\n',
  fragmentPars: /* glsl */ `varying vec3 vSuitPos;
uniform float uSuitScale;
float suitHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float suitNoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(suitHash(i), suitHash(i + vec3(1, 0, 0)), f.x), mix(suitHash(i + vec3(0, 1, 0)), suitHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(suitHash(i + vec3(0, 0, 1)), suitHash(i + vec3(1, 0, 1)), f.x), mix(suitHash(i + vec3(0, 1, 1)), suitHash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float suitHeight(vec3 p) {
  // grobe Knitter, feine Fäden (zwei Richtungen), nachlassend mit der Entfernung über die Ableitung
  float w = 0.34 * suitNoise(p * 17.0) + 0.22 * suitNoise(p * 43.0);
  float thread = sin(p.x * 1500.0) * sin(p.y * 1500.0) + sin((p.y + p.z) * 1100.0) * 0.5;
  return w + thread * 0.035 * (1.0 - smoothstep(0.0004, 0.0018, length(fwidth(p))));
}`,
  fragmentNormal: /* glsl */ `{
  vec3 sp = vSuitPos;
  float h0 = suitHeight(sp);
  vec3 dpx = dFdx(sp), dpy = dFdy(sp);
  float hx = suitHeight(sp + dpx) - h0, hy = suitHeight(sp + dpy) - h0;
  // Höhenunterschiede im Bildraum → Neigung der Normale (Blinn: Störung über die Bildschirm-Ableitungen)
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
  vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1);
  vec3 grad = sign(det) * (hx * r1 + hy * r2);
  // uSuitScale: Maßstab der Figur in der Szene. Die Bildraum-Ableitungen wachsen mit ihm, die Höhe nicht –
  // ohne den Faktor würde das Gewebe einer verkleinerten Figur (Kosmos) zu grobem Rauschen.
  normal = normalize(abs(det) * normal - 0.0075 * uSuitScale * grad);
}`,
};

function weave(mat, world, key, scale) {
  if (world) return patchMaterial(mat, { ...WEAVE, key, uniforms: { uSuitScale: scale } });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSuitScale = scale;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n' + WEAVE.vertexPars).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + WEAVE.vertexMain);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + WEAVE.fragmentPars).replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n' + WEAVE.fragmentNormal);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

const sets = new Map();
const scaleProbe = new THREE.Vector3();
function suitMaterials(scene, quality) {
  const key = `${scene}/${quality === 'low' ? 'low' : 'pbr'}`;
  if (sets.has(key)) return sets.get(key);
  const world = scene !== 'cosmos', low = quality === 'low';
  const scale = { value: 1 };   // Maßstab der Figur für die Gewebestruktur (siehe WEAVE)
  const mk = (p, name, fabric) => {
    const m = low ? new THREE.MeshLambertMaterial({ color: p.color, emissive: p.emissive || 0x000000 }) : new THREE.MeshStandardMaterial(p);
    m.name = `suit-${name}`;
    if (fabric && !low) return weave(m, world, `terra-suit-fabric-${world ? 'w' : 'c'}`, scale);
    return world ? patchMaterial(m, { key: `terra-suit-${low ? 'lite' : 'pbr'}` }) : m;
  };
  const set = {
    low, scale,
    fabric: mk({ color: 0xdcdbd5, roughness: 0.94, metalness: 0 }, 'fabric', true),
    hard: mk({ color: 0xdfdfdb, roughness: 0.5, metalness: 0.08 }, 'hard'),
    metal: mk({ color: 0xa2a7ae, roughness: 0.4, metalness: 0.9 }, 'metal'),
    // Goldbedampfung: fast ein Spiegel. Die Umgebung kommt aus der Szene (scene.environment) – oder,
    // wenn dort keine ist, aus einem kleinen erzeugten Sternenraum mit Sonne (siehe update()).
    visor: mk({ color: low ? 0x7c5a1c : 0xe0a640, roughness: 0.07, metalness: 1, envMapIntensity: 1.5 }, 'visor'),
    stripe: mk({ color: 0xa8141c, roughness: 0.9, metalness: 0 }, 'stripe'),
    tether: mk({ color: 0xb8641f, roughness: 0.82, metalness: 0 }, 'tether'),
    lamp: mk({ color: 0x4a4c50, roughness: 0.5, metalness: 0.7 }, 'lamp'),
    lens: mk({ color: 0x2a2a2a, roughness: 0.2, metalness: 0, emissive: 0xfff2d8, emissiveIntensity: 0 }, 'lens'),
  };
  sets.set(key, set);
  return set;
}

let fallbackEnv = null;
/** Ersatz-Umgebung für das Visier: dunkler Raum, Sterne, eine Sonne, ein blasser Schein von unten. */
function spaceEnvironment() {
  if (fallbackEnv) return fallbackEnv;
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#020309'; x.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 420; i++) { const b = Math.random(); x.fillStyle = `rgba(${200 + b * 55},${205 + b * 50},255,${0.25 + b * 0.75})`; x.fillRect(Math.random() * 512, Math.random() * 256, b > 0.93 ? 2 : 1, b > 0.93 ? 2 : 1); }
  const sun = x.createRadialGradient(360, 78, 0, 360, 78, 46);
  sun.addColorStop(0, 'rgba(255,255,255,1)'); sun.addColorStop(0.12, 'rgba(255,250,236,1)'); sun.addColorStop(0.3, 'rgba(255,226,170,0.35)'); sun.addColorStop(1, 'rgba(255,200,120,0)');
  x.fillStyle = sun; x.fillRect(300, 20, 130, 130);
  const low = x.createLinearGradient(0, 190, 0, 256);
  low.addColorStop(0, 'rgba(40,70,120,0)'); low.addColorStop(1, 'rgba(60,100,170,0.5)');
  x.fillStyle = low; x.fillRect(0, 190, 512, 66);
  fallbackEnv = new THREE.CanvasTexture(c);
  fallbackEnv.mapping = THREE.EquirectangularReflectionMapping; fallbackEnv.colorSpace = THREE.SRGBColorSpace;
  return fallbackEnv;
}

// ──────────────────────────────────────────────────────── Kaltgas-Düsen ──

// Die Manövriereinheit trägt an jeder ihrer acht Ecken drei Düsen (links/rechts, oben/unten, vorn/hinten).
const CORNERS = [];
for (const sx of [1, -1]) for (const sy of [1, -1]) for (const sz of [1, -1]) CORNERS.push([sx, sy, sz]);
const TOWER = { x: 0.455, yTop: 0.83, yBot: -0.53, zFront: 0.11, zBack: -0.44 };
const NOZZLES = [];   // { p: [x,y,z], d: [x,y,z] Strahlrichtung }
for (const [sx, sy, sz] of CORNERS) {
  const p = [sx * TOWER.x, sy > 0 ? TOWER.yTop : TOWER.yBot, sz > 0 ? TOWER.zFront : TOWER.zBack];
  NOZZLES.push({ p: [p[0] + sx * 0.1, p[1], p[2]], d: [sx, 0, 0] }, { p: [p[0], p[1] + sy * 0.05, p[2]], d: [0, sy, 0] }, { p: [p[0], p[1], p[2] + sz * 0.05], d: [0, 0, sz] });
}

const PUFF_VERT = /* glsl */ `
attribute float aNozzle;
uniform float uGain[24];
uniform float uTime;
varying float vT, vGain, vFace;
void main() {
  float g = uGain[int(aNozzle + 0.5)];
  float t = uv.y;
  // Kaltgas dehnt sich im Vakuum sofort aus: kurzer, weit öffnender Kegel
  float len = 0.12 + 0.34 * g, r = 0.005 + t * (0.05 + 0.1 * g);
  vec3 axis = normal;                                  // Strahlrichtung steht in der Normale
  vec3 side = normalize(abs(axis.y) > 0.9 ? cross(axis, vec3(1.0, 0.0, 0.0)) : cross(axis, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(axis, side);
  float a = uv.x * 6.2831853;
  vec3 radial = side * cos(a) + up * sin(a);
  vec3 p = position + axis * (t * len) + radial * r;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vFace = abs(dot(normalize(normalMatrix * radial), normalize(-mv.xyz)));
  vT = t; vGain = g;
  gl_Position = projectionMatrix * mv;
}`;
const PUFF_FRAG = /* glsl */ `
uniform float uTime;
varying float vT, vGain, vFace;
void main() {
  float t = clamp(vT, 0.0, 1.0);
  float a = pow(1.0 - t, 2.4) * smoothstep(0.0, 0.04, t) * pow(clamp(vFace, 0.0, 1.0), 1.4) * clamp(vGain, 0.0, 1.0);
  gl_FragColor = vec4(vec3(0.78, 0.88, 1.0) * a * 0.55, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

let puffGeo = null;
function puffGeometry() {
  if (puffGeo) return puffGeo;
  const SEG = 8, RINGS = 4, P = [], N = [], UV = [], A = [], I = [];
  NOZZLES.forEach((nz, k) => {
    const base = P.length / 3;
    for (let r = 0; r <= RINGS; r++) for (let s = 0; s <= SEG; s++) { P.push(...nz.p); N.push(...nz.d); UV.push(s / SEG, r / RINGS); A.push(k); }
    for (let r = 0; r < RINGS; r++) for (let s = 0; s < SEG; s++) { const a = base + r * (SEG + 1) + s, b = a + SEG + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  });
  puffGeo = new THREE.BufferGeometry();
  puffGeo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  puffGeo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  puffGeo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  puffGeo.setAttribute('aNozzle', new THREE.Float32BufferAttribute(A, 1));
  puffGeo.setIndex(I);
  puffGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
  return puffGeo;
}

// ─────────────────────────────────────────────────────────── Ersatzfigur ──

function simpleAstronaut(mats) {
  const g = new THREE.Group();
  const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); g.add(m); return m; };
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 12);
  add(cap(0.21, 0.3), mats.fabric, 0, 0.18, 0, 1.15, 1, 0.9);
  add(new THREE.SphereGeometry(0.2, 20, 14), mats.hard, 0, 0.72, 0.02);
  add(new THREE.SphereGeometry(0.165, 18, 12, 0, Math.PI * 2, 0.2 * Math.PI, 0.45 * Math.PI), mats.visor, 0, 0.72, 0.07).rotation.x = Math.PI / 2 - 0.1;
  add(new THREE.BoxGeometry(0.5, 0.72, 0.24), mats.hard, 0, 0.26, -0.28);
  add(new THREE.BoxGeometry(0.26, 0.2, 0.1), mats.metal, 0, 0.2, 0.22);
  for (const s of [1, -1]) {
    add(cap(0.085, 0.28), mats.fabric, s * 0.33, 0.28, 0.06).rotation.set(-0.5, 0, s * 0.25);
    add(cap(0.075, 0.26), mats.fabric, s * 0.36, 0.06, 0.3).rotation.set(-1.25, 0, 0);
    add(cap(0.11, 0.3), mats.fabric, s * 0.13, -0.34, 0.06).rotation.x = -0.35;
    add(cap(0.095, 0.3), mats.fabric, s * 0.13, -0.74, 0.02).rotation.x = 0.4;
    add(new THREE.BoxGeometry(0.14, 1.3, 0.5), mats.hard, s * 0.46, 0.14, -0.16);
  }
  return g;
}

// ───────────────────────────────────────────────────────────── Aufbau ──

/**
 * @param {object} o { scene: 'world' | 'cosmos', quality }
 * @returns {{ object, ready, height, update(dt, state), setEnvironment(texture|null), dispose() }}
 */
export function createSpaceSuit({ scene = 'cosmos', quality = 'medium', accent = null } = {}) {
  const object = new THREE.Group();
  object.name = 'space-suit';
  const body = new THREE.Group();
  object.add(body);
  const mats = suitMaterials(scene, quality);
  const visor = mats.visor.clone();
  if (mats.low) { visor.reflectivity = 0.85; visor.combine = THREE.MixOperation; }
  if (mats.visor.onBeforeCompile) { visor.onBeforeCompile = mats.visor.onBeforeCompile; visor.customProgramCacheKey = mats.visor.customProgramCacheKey; }
  const lens = mats.lens.clone();
  if (mats.lens.onBeforeCompile) { lens.onBeforeCompile = mats.lens.onBeforeCompile; lens.customProgramCacheKey = mats.lens.customProgramCacheKey; }
  // Kennstreifen an Beinen und Halsring: in der Akzentfarbe der Figur (im Original rot)
  const stripe = mats.stripe.clone();
  if (mats.stripe.onBeforeCompile) { stripe.onBeforeCompile = mats.stripe.onBeforeCompile; stripe.customProgramCacheKey = mats.stripe.customProgramCacheKey; }
  if (accent) stripe.color.set(accent);
  let model = simpleAstronaut({ ...mats, visor });
  body.add(model);

  const gains = new Float32Array(24), want = new Float32Array(24);
  const uniforms = { uGain: { value: gains }, uTime: { value: 0 } };
  const puffs = new THREE.Mesh(puffGeometry(), new THREE.ShaderMaterial({ vertexShader: PUFF_VERT, fragmentShader: PUFF_FRAG, uniforms, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  puffs.frustumCulled = false; puffs.renderOrder = 6; puffs.visible = false;
  body.add(puffs);

  const self = {
    object, height: 2.0, loaded: false, envOverride: null,
    ready: loadSuit(quality === 'low').then((tpl) => {
      if (tpl && !self.disposed) {
        body.remove(model);
        model = new THREE.Group();
        for (const [role, geo] of Object.entries(tpl.parts)) {
          const m = new THREE.Mesh(geo, role === 'visor' ? visor : role === 'lens' ? lens : role === 'stripe' ? stripe : mats[role] || mats.hard);
          m.castShadow = false; model.add(m);
        }
        body.add(model);
      }
      self.loaded = true;
      return self;
    }),
    /** Eigene Umgebung fürs Visier (z. B. eine Würfelkarte mit Erde und Sonne); null = wieder die der Szene. */
    setEnvironment(texture) { self.envOverride = texture; visor.envMap = texture; visor.needsUpdate = true; },
    setAccent(hex) { stripe.color.set(hex); },
    update,
    dispose() { self.disposed = true; visor.dispose(); lens.dispose(); stripe.dispose(); puffs.material.dispose(); object.parent?.remove(object); },
  };

  let t = Math.random() * 20, speed = 0, accel = 0, pitch = 0, roll = 0, yaw = 0, pulse = 0, envChecked = 0;
  const seed = Math.random() * 10;
  /** @param {object} s { thrust: 0…1 | {x,y,z}, turn, speed, night } */
  function update(dt, s = {}) {
    dt = Math.min(dt, 0.1); t += dt;
    mats.scale.value = object.getWorldScale(scaleProbe).x;
    // Visier: Spiegelt die Umgebung der Szene. Hat die Szene keine, tritt der erzeugte Sternenraum ein.
    envChecked -= dt;
    if (envChecked <= 0 && !self.envOverride) {
      envChecked = 1.5;
      let top = object; while (top.parent) top = top.parent;
      // (einfache Materialien der Stufe "low" kennen scene.environment nicht – dort immer der erzeugte Raum)
      const need = mats.low || !(top.isScene && top.environment) ? spaceEnvironment() : null;
      if (visor.envMap !== need) { visor.envMap = need; visor.needsUpdate = true; }
    }
    // Schub in Körperachsen: Zahl = geradeaus
    let ax = 0, ay = 0, az = 0;
    const th = s.thrust;
    if (typeof th === 'number') az = th;
    else if (th) { ax = th.x || 0; ay = th.y || 0; az = th.z || 0; }
    const turn = s.turn || 0;
    // Düsen wählen: Der Strahl zeigt gegen die Beschleunigung. Kaltgas kommt in kurzen Stößen.
    pulse += dt * 9;
    const stutter = 0.72 + 0.28 * Math.sin(pulse * 2.1) * Math.sin(pulse * 0.63 + seed);
    for (let k = 0; k < 24; k++) {
      const nz = NOZZLES[k], d = nz.d;
      let g = Math.max(0, -(d[0] * ax + d[1] * ay + d[2] * az));
      // Drehen (turn > 0 = nach rechts): links schiebt es nach vorn, rechts nach hinten
      if (d[2] !== 0) g += Math.max(0, -d[2] * turn * Math.sign(nz.p[0])) * 0.35;
      want[k] = clamp(g, 0, 1) * stutter;
    }
    let any = 0;
    for (let k = 0; k < 24; k++) { gains[k] += (want[k] - gains[k]) * Math.min(1, dt * (want[k] > gains[k] ? 28 : 9)); if (gains[k] < 0.004) gains[k] = 0; any += gains[k]; }
    puffs.visible = any > 0;
    uniforms.uTime.value = t;
    // Lage: Der Körper gibt der Beschleunigung träge nach und pendelt ganz leicht – schwerelos, ruhig
    const sp = s.speed || 0;
    accel = damp(accel, dt > 0 ? clamp((sp - speed) / dt, -30, 30) : 0, 3, dt); speed = sp;
    pitch = damp(pitch, clamp(az * 0.16 - ay * 0.08, -0.3, 0.3), 1.4, dt);
    roll = damp(roll, clamp(turn * 0.12 - ax * 0.12, -0.3, 0.3), 1.4, dt);
    yaw = damp(yaw, clamp(-turn * 0.08, -0.2, 0.2), 1.4, dt);
    body.rotation.set(pitch + 0.02 * Math.sin(t * 0.23 + seed), yaw + 0.025 * Math.sin(t * 0.17 + seed * 2), roll + 0.02 * Math.sin(t * 0.19 + 1.3));
    body.position.y = 0.012 * Math.sin(t * 0.31 + seed);
    // Helmlampen: im Schatten an
    lens.emissiveIntensity = (s.night || 0) * 6;
    return self;
  }
  return self;
}
