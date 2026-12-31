// Jetpack – das Fluggerät der Figur. Alles erzeugt, ohne Bibliothek:
//   Rückenplatte aus Carbon mit Lendenpolster, schlanker Tank in Akzentfarbe, zwei Triebwerke mit
//   Einlauflippe, Verdichterkonus und hitzegefärbter Düse, Rahmenrohre, Schellen, Leitungen,
//   Positionslichter (links rot, rechts grün), Elektronikbox.
//   Effekte: Abgasstrahl (zwei Flammenkegel je Düse, Rauschen im Shader), glühende Düsen,
//   Lichthof, Staub am Boden, nachts Lichtschein unter den Flammen.
// Maße in Metern, Körperachsen der Figur in Bind-Pose (+X links, +Y oben, +Z vorn). Die Passform
// (wo der Rücken ist, wie lang der Rumpf) kommt aus fit.js; für die Ersatzfigur gibt es Standardmaße.

import * as THREE from '../../vendor/three.min.js';
import { mergeGeometries } from '../../vendor/geometry-utils.js';
import { patchMaterial } from '../render/atmosphere.js';

export const DEFAULT_FIT = { zPlate: -0.125, yTop: 1.42, yBot: 1.03, half: 0.135, scale: 1, lumbar: 0.012, shoulderY: 1.4, hipY: 0.92 };

// ───────────────────────────────────────────────────────── Geometrie ──

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();

/** Geometrie versetzen/drehen, einfärben (Punktfarben) und für das Zusammenfassen vorbereiten. */
function part(g, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  g = g.index ? g.toNonIndexed() : g;
  g.applyMatrix4(_m.compose(_p.set(...pos), _q.setFromEuler(_e.set(...rot)), _s.set(...scale)));
  const n = g.attributes.position.count, c = new Float32Array(n * 3), col = new THREE.Color(color);
  for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}

function roundedPlate(w, h, r, depth) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r * 1.6);
  s.quadraticCurveTo(x + w, y + h, x + w - r * 1.6, y + h); s.lineTo(x + r * 1.6, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r * 1.6); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 6 });
}

const tube = (pts, r, seg = 12, rad = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, rad, false);

/** Farbverlauf entlang y auf einer Geometrie (Hitzefärbung der Düse). */
function gradeY(g, stops) {
  const pos = g.attributes.position, col = g.attributes.color, c = new THREE.Color(), a = new THREE.Color(), b = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    let k = 0;
    while (k < stops.length - 2 && y > stops[k + 1][0]) k++;
    const f = THREE.MathUtils.clamp((y - stops[k][0]) / (stops[k + 1][0] - stops[k][0]), 0, 1);
    c.copy(a.set(stops[k][1])).lerp(b.set(stops[k + 1][1]), f);
    col.setXYZ(i, c.r, c.g, c.b);
  }
  return g;
}

/**
 * Baut das Gerät passend zur Figur. Ergebnis: je Material eine zusammengefasste Geometrie.
 * @returns {{ solid, emissive, nozzles: [{ position, quaternion }], center, lamp }}
 */
export function buildPackGeometry(fit = DEFAULT_FIT) {
  const k = fit.scale, z0 = fit.zPlate, yT = fit.yTop, yB = fit.yBot, yM = (yT + yB) / 2, h = yT - yB;
  const metal = [], paint = [], dark = [], carbon = [], lights = [], glow = [];
  const ALU = '#c9cdd3', STEEL = '#8d9299', GUN = '#4b4f57', RUBBER = '#111214', FOAM = '#1b1c20';

  // Rückenplatte (Carbon) – Vorderseite 3 mm hinter dem Rücken – und Polster, das die Lende füllt
  const plateD = 0.02;
  carbon.push(part(roundedPlate(fit.half * 2, h, 0.045, plateD), '#1d1f24', [0, yM, z0 - 0.009 - plateD]));
  dark.push(part(new THREE.BoxGeometry(fit.half * 1.45, 0.115, fit.lumbar + 0.012, 1, 1, 1), FOAM, [0, yB + 0.075, z0 - 0.004 + fit.lumbar / 2]));
  dark.push(part(new THREE.BoxGeometry(fit.half * 1.5, 0.09, 0.012), FOAM, [0, yT - 0.1, z0 - 0.002]));

  // Triebwerke: schlanke Turbinen. Von oben nach unten: polierte Einlauflippe, dunkles
  // Verdichtergehäuse, Lackband, Brennkammer aus Stahl, hitzegefärbte Düse.
  const L = 0.4 * k, R = 0.05 * k, ex = 0.099 * k;
  const zBack = z0 - 0.009 - plateD - 0.01;          // Hinterkante der Platte samt Luft
  const ez = zBack - R - 0.014, ey = fit.shoulderY + 0.06 - L / 2;
  const nozzles = [];
  const GRAPH = '#3b3f47', TITAN = '#86868a', LIP = '#9ba0a8';
  for (const s of [1, -1]) {
    const rot = [0.12, 0, s * 0.085];
    const at = [s * ex, ey, ez];
    const xf = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(1, 1, 1));
    const local = (geo, color, y = 0, r2 = [0, 0, 0], x = 0, z = 0) => { const q = part(geo, color, [x, y, z], r2); q.applyMatrix4(xf); return q; };
    const P = (r, y) => new THREE.Vector2(r * k, y * L);
    // Profil (r, y): Düse innen → Düsenlippe → Mantel außen hoch → Einlauflippe → Einlauf innen
    const shell = part(new THREE.LatheGeometry([
      P(0.029, -0.24), P(0.0335, -0.5), P(0.037, -0.5), P(0.0405, -0.44), P(0.0475, -0.355), P(0.0495, -0.34), P(0.05, -0.1), P(0.05, 0.33),
      P(0.0525, 0.39), P(0.0565, 0.45), P(0.057, 0.478), P(0.0545, 0.497), P(0.0505, 0.5), P(0.0465, 0.485), P(0.0435, 0.4), P(0.0425, 0.3),
    ], 24), ALU);
    // Abschnitte einfärben – hart getrennt wie gefügte Bauteile, nur die Düse läuft an
    gradeY(shell, [[-0.5 * L, '#4a3f3d'], [-0.46 * L, '#584c76'], [-0.415 * L, '#496285'], [-0.375 * L, '#8f7d5a'], [-0.345 * L, TITAN], [-0.105 * L, TITAN], [-0.1 * L, GRAPH], [0.335 * L, GRAPH], [0.34 * L, LIP], [0.5 * L, LIP]]);
    shell.applyMatrix4(xf);
    metal.push(shell);
    // Rippen und Schellen
    for (const [yy, rr, col, hh] of [[-0.345, 1.035, STEEL, 0.012], [-0.225, 1.02, '#7a756c', 0.006], [-0.1, 1.035, STEEL, 0.012], [0.07, 1.02, '#2b2e34', 0.006], [0.2, 1.02, '#2b2e34', 0.006], [0.335, 1.04, STEEL, 0.012]]) metal.push(local(new THREE.CylinderGeometry(R * rr, R * rr, hh, 24, 1, true), col, yy * L));
    // Lackband in Akzentfarbe
    paint.push(local(new THREE.CylinderGeometry(R * 1.014, R * 1.014, 0.105 * L, 24, 1, true), '#ffffff', -0.04 * L));
    // Verdichter: dunkle Scheibe, Konus, Schaufelkranz
    dark.push(local(new THREE.CircleGeometry(0.0425 * k, 20), '#08090b', 0.3 * L, [-Math.PI / 2, 0, 0]));
    metal.push(local(new THREE.ConeGeometry(0.0165 * k, 0.05 * k, 14), LIP, 0.3 * L + 0.025 * k));
    for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2; metal.push(local(new THREE.BoxGeometry(0.026 * k, 0.0025, 0.0085 * k), '#5a5f68', 0.305 * L, [0.55, -a, 0], Math.cos(a) * 0.029 * k, Math.sin(a) * 0.029 * k)); }
    // Leitung und Zündkasten außen am Gehäuse
    const side = s * R * 0.72, back = -R * 0.72;
    dark.push(local(tube([[side, 0.26 * L, back], [side * 1.08, 0.1 * L, back * 1.08], [side * 1.08, -0.2 * L, back * 1.08], [side * 0.98, -0.3 * L, back * 0.98]], 0.0042, 10, 5), RUBBER));
    dark.push(local(new THREE.BoxGeometry(0.03, 0.05, 0.016), '#24272d', 0.15 * L, [0, s * 0.785, 0], side * 1.12, back * 1.12));
    // glühendes Innere der Düse
    glow.push(local(new THREE.CircleGeometry(0.0285 * k, 16), '#ffffff', -0.25 * L, [Math.PI / 2, 0, 0]));
    glow.push(local(new THREE.CylinderGeometry(0.0292 * k, 0.0332 * k, 0.25 * L, 16, 1, true), '#ffffff', -0.372 * L));
    // Positionslicht außen oben (links rot, rechts grün – wie am Flugzeug)
    lights.push(local(new THREE.SphereGeometry(0.0072, 8, 6), s > 0 ? '#ff2a1a' : '#19ff5a', 0.27 * L, [0, 0, 0], s * (R + 0.006), 0));
    metal.push(local(new THREE.CylinderGeometry(0.0085, 0.0085, 0.006, 10), GUN, 0.27 * L, [0, 0, Math.PI / 2], s * (R + 0.002), 0));
    // Düsenmündung (für Flammen): Ort und Richtung
    const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot));
    nozzles.push({ position: new THREE.Vector3(0, -0.5 * L, 0).applyQuaternion(quat).add(new THREE.Vector3(...at)), quaternion: quat });
    // Halter: je zwei Rohre von der Platte zur Schelle, außen ein Schutzbügel
    for (const yy of [0.335, -0.1]) metal.push(part(tube([[s * ex * 0.5, ey + yy * L, zBack + 0.012], [s * ex * 0.82, ey + yy * L, zBack - 0.01], [s * (ex + 0.006), ey + yy * L + 0.003, ez + R * 0.8]], 0.0065, 6, 6), GUN));
    metal.push(part(tube([[s * (fit.half - 0.012), ey + 0.2 * L, zBack + 0.006], [s * (ex + R + 0.03), ey + 0.19 * L, zBack - 0.02], [s * (ex + R + 0.034), ey + 0.17 * L, ez], [s * (ex + R + 0.012), ey + 0.14 * L, ez - R * 0.9], [s * (ex + 0.01), ey + 0.12 * L, ez - R - 0.016]], 0.0055, 16, 6), GUN));
  }

  // Tank: Kapsel in Akzentfarbe zwischen den Triebwerken, mit Spannbändern, Deckel und Füllstandsrohr
  const tr = 0.041 * k, tl = 0.2 * k, ty = ey - 0.02, tz = ez - 0.004;
  paint.push(part(new THREE.CapsuleGeometry(tr, tl, 6, 20), '#ffffff', [0, ty, tz]));
  for (const yy of [0.07, -0.07]) metal.push(part(new THREE.CylinderGeometry(tr * 1.03, tr * 1.03, 0.012, 20, 1, true), STEEL, [0, ty + yy * k, tz]));
  metal.push(part(new THREE.CylinderGeometry(0.015, 0.017, 0.016, 12), ALU, [0, ty + tl / 2 + tr + 0.005, tz]));
  metal.push(part(new THREE.TorusGeometry(0.011, 0.0028, 5, 12), STEEL, [0, ty + tl / 2 + tr + 0.022, tz], [0, Math.PI / 2, 0]));
  dark.push(part(new THREE.CylinderGeometry(0.0035, 0.0035, tl * 0.8, 6), '#0c0d0f', [0, ty, tz - tr - 0.003]));
  // Kraftstoffleitungen vom Tankboden zu den Triebwerken
  for (const s of [1, -1]) dark.push(part(tube([[0, ty - tl / 2 - tr + 0.004, tz], [s * 0.016, ty - tl / 2 - tr - 0.022, tz + 0.006], [s * 0.04, ty - tl / 2 - tr - 0.02, tz + 0.02], [s * (ex - R * 0.62), ey - 0.2 * L, ez + R * 0.78]], 0.005, 12, 6), RUBBER));
  // Elektronikbox mit Kühlrippen und Statuslicht unter dem Tank
  const by = Math.max(yB + 0.05, ty - tl / 2 - tr - 0.075);
  dark.push(part(new THREE.BoxGeometry(0.12 * k, 0.062, 0.04), '#23262c', [0, by, zBack - 0.02]));
  for (let i = -3; i <= 3; i++) dark.push(part(new THREE.BoxGeometry(0.004, 0.05, 0.012), '#2c3037', [i * 0.015 * k, by, zBack - 0.046]));
  lights.push(part(new THREE.BoxGeometry(0.024, 0.0045, 0.003), '#ffffff', [0.034 * k, by + 0.036, zBack - 0.004]));
  // Tragegriff über dem Tank
  metal.push(part(tube([[-0.045, yT - 0.035, zBack + 0.004], [-0.04, yT + 0.012, zBack - 0.008], [0, yT + 0.03, zBack - 0.012], [0.04, yT + 0.012, zBack - 0.008], [0.045, yT - 0.035, zBack + 0.004]], 0.0058, 14, 6), GUN));
  // Querträger hinter der Platte
  for (const yy of [0.335, -0.1]) metal.push(part(new THREE.BoxGeometry(ex * 1.2, 0.018, 0.01), GUN, [0, ey + yy * L, zBack + 0.004]));
  // Gurtanker oben an der Platte (dort beginnen die Schultergurte)
  for (const s of [1, -1]) metal.push(part(new THREE.BoxGeometry(0.046, 0.014, 0.016), STEEL, [s * (fit.strapX || 0.095), yT - 0.03, z0 - 0.012]));

  // Brustlampe am Schultergurt (leuchtet nachts den Weg)
  if (fit.lamp) {
    dark.push(part(new THREE.BoxGeometry(0.03, 0.04, 0.016), '#17181b', [fit.lamp.x, fit.lamp.y, fit.lamp.z - 0.004]));
    lights.push(part(new THREE.CircleGeometry(0.0095, 12), '#fff4dc', [fit.lamp.x, fit.lamp.y + 0.004, fit.lamp.z + 0.0045]));
  }

  // Alles Feste wird EIN Stück mit EINEM Material (ein Zeichenaufruf): Die Oberfläche steht je Punkt
  // in aSurf = (Rauheit, Metall, Lack ja/nein, Carbon-Gewebe ja/nein). Ebenso alles Leuchtende.
  const tag = (list, value, name, size) => { for (const g of list) { const n = g.attributes.position.count, a = new Float32Array(n * size); for (let i = 0; i < n; i++) a.set(value, i * size); g.setAttribute(name, new THREE.BufferAttribute(a, size)); } return list; };
  const merge = (list) => { const g = mergeGeometries(list, false); for (const x of list) x.dispose(); g.computeBoundingSphere(); return g; };
  const solid = merge([...tag(metal, [0.4, 0.92, 0, 0], 'aSurf', 4), ...tag(paint, [0.26, 0.35, 1, 0], 'aSurf', 4), ...tag(dark, [0.74, 0.08, 0, 0], 'aSurf', 4), ...tag(carbon, [0.36, 0.3, 0, 1], 'aSurf', 4)]);
  const emissive = merge([...tag(lights, [0], 'aGlow', 1), ...tag(glow, [1], 'aGlow', 1)]);
  return { solid, emissive, nozzles, center: new THREE.Vector3(0, ey, ez), lamp: fit.lamp ? new THREE.Vector3(fit.lamp.x, fit.lamp.y + 0.004, fit.lamp.z + 0.02) : null };
}

// ──────────────────────────────────────────────────────── Materialien ──

let webTex = null;
function weave(dark, light, step) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = dark; x.fillRect(0, 0, 64, 64);
  x.fillStyle = light;
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) if ((i + j * step) % 4 < 2) x.fillRect(i * 8, j * 8, 8, 7);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

// Shaderteile für das eine Material des Geräts: Oberfläche je Punkt, Lack in Akzentfarbe, Carbon-Köper
const SURF = {
  vertexPars: 'attribute vec4 aSurf;\nvarying vec4 vSurf;\nvarying vec3 vPackPos;\n',
  vertexMain: 'vSurf = aSurf;\nvPackPos = position;\n',
  fragmentPars: 'uniform vec3 uAccent;\nvarying vec4 vSurf;\nvarying vec3 vPackPos;\n',
  fragmentColor: /* glsl */ `
  diffuseColor.rgb = mix(diffuseColor.rgb, uAccent, step(0.5, vSurf.z));
  if (vSurf.w > 0.5) {
    // Köperbindung: 2/2 versetzt, verschwindet mit der Entfernung (sonst flimmert sie)
    vec2 cell = floor(vPackPos.xy * 300.0);
    float tw = step(2.0, mod(cell.x + cell.y, 4.0));
    float near = 1.0 - smoothstep(0.0012, 0.004, length(fwidth(vPackPos.xy)));
    diffuseColor.rgb *= mix(1.0, mix(0.72, 1.3, tw), near);
  }`,
};

/**
 * Das eine Material des Geräts (je Figur eines, wegen der Akzentfarbe; das Shader-Programm ist geteilt).
 * In der Welt hängt es am gemeinsamen Dunst (patchMaterial); Rauheit und Metall kommen je Punkt.
 */
export function packMaterial(scene, quality, accent) {
  const world = scene !== 'cosmos', low = quality === 'low';
  const m = low ? new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true }) : new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.5, metalness: 0.5, envMapIntensity: 1.1 });
  m.name = 'jetpack';
  const uniforms = { uAccent: { value: new THREE.Color(accent) } };
  m.userData.accent = uniforms.uAccent.value;
  if (world) return patchMaterial(m, { ...SURF, uniforms, fragmentColor: SURF.fragmentColor + '\n  tRough = vSurf.x; tMetal = vSurf.y;', key: `terra-jetpack-${low ? 'lite' : 'pbr'}` });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n' + SURF.vertexPars).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + SURF.vertexMain);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + SURF.fragmentPars)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + SURF.fragmentColor)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;');
  };
  m.customProgramCacheKey = () => `terra-jetpack-plain-${low ? 'lite' : 'pbr'}`;
  return m;
}

const strapMats = new Map();
/** Material der Gurte (geteilt). */
export function strapMaterial(scene, quality) {
  const key = `${scene}/${quality === 'low' ? 'low' : 'pbr'}`;
  if (strapMats.has(key)) return strapMats.get(key);
  const world = scene !== 'cosmos', low = quality === 'low';
  webTex ||= weave('#191a1e', '#24262b', 2); webTex.repeat.set(3, 6);
  const m = low ? new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, map: webTex }) : new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, map: webTex, metalness: 0.05, roughness: 0.88 });
  m.name = 'pack-strap';
  if (world) patchMaterial(m, { key: `terra-pack-${low ? 'lite' : 'pbr'}` });
  strapMats.set(key, m);
  return m;
}

// Alles Leuchtende in einem Stück: Positionslichter (gleichbleibend) und das Düseninnere (glüht mit dem Schub)
const EMIT_VERT = 'attribute float aGlow;\nvarying vec3 vCol;\nvarying float vGlow;\nvoid main() { vCol = color; vGlow = aGlow; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const EMIT_FRAG = `uniform float uLight;\nuniform vec3 uHeat;\nvarying vec3 vCol;\nvarying float vGlow;
void main() { gl_FragColor = vec4(mix(vCol * uLight, uHeat, step(0.5, vGlow)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// ──────────────────────────────────────────────────────────── Effekte ──

const FLAME_VERT = /* glsl */ `
attribute float aLayer;
uniform float uTime, uThrust, uSeed;
varying float vT, vAng, vFace, vLayer;
float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
void main() {
  float t = uv.y;                                   // 0 an der Düse, 1 an der Spitze
  float core = step(0.5, aLayer);
  float flick = 1.0 + 0.07 * sin(uTime * 41.0 + uSeed * 9.0) + 0.05 * sin(uTime * 27.3 + uSeed * 4.0);
  float len = mix(0.12, 1.0, pow(max(uThrust, 0.0), 0.85)) * mix(1.0, 0.5, core) * flick;
  float r0 = mix(0.0335, 0.019, core);
  float prof = mix(1.0, 1.22, smoothstep(0.0, 0.16, t)) * pow(max(1.0 - t, 0.0), 0.62);
  vec3 p = vec3(position.x * r0 * prof, -t * len, position.z * r0 * prof);
  // der Strahl schlängelt leicht, zur Spitze hin stärker
  float wob = 0.022 * t * t * (0.4 + uThrust);
  p.x += (n1(uTime * 13.0 + t * 5.0 + uSeed * 3.0) - 0.5) * wob;
  p.z += (n1(uTime * 11.0 + t * 4.0 + uSeed * 7.0 + 20.0) - 0.5) * wob;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vec3 n = normalize(normalMatrix * vec3(position.x, 0.25, position.z));
  vFace = abs(dot(n, normalize(-mv.xyz)));
  vT = t; vAng = atan(position.z, position.x); vLayer = core;
  gl_Position = projectionMatrix * mv;
}`;
const FLAME_FRAG = /* glsl */ `
uniform float uTime, uThrust, uSeed, uGain;
varying float vT, vAng, vFace, vLayer;
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  // Schlieren, die mit dem Strahl nach unten laufen (um den Kegel herum nahtlos)
  vec2 q = vec2(cos(vAng), sin(vAng)) * 1.6;
  float n = n2(q * 2.0 + vec2(uSeed, vT * 7.0 - uTime * 13.0)) * 0.65 + n2(q * 5.0 + vec2(uSeed + 9.0, vT * 15.0 - uTime * 22.0)) * 0.35;
  // Achtung MSAA: Varyings werden am Dreiecksrand extrapoliert und können knapp negativ werden –
  // pow() liefert dann NaN, und der Bloom verteilt es als schwarze Flecken. Darum überall max().
  float t = clamp(vT, 0.0, 1.0);
  float body = pow(1.0 - t, 1.5) * smoothstep(0.0, 0.03, t);
  float vol = pow(clamp(vFace, 0.0, 1.0), 1.25);     // Mitte dicht, Rand dünn: wirkt wie ein Volumen
  vec3 outer = mix(vec3(0.5, 0.85, 2.0), vec3(1.6, 0.62, 0.14), smoothstep(0.03, 0.4, t));
  outer = mix(outer, vec3(0.7, 0.13, 0.03), smoothstep(0.45, 1.0, t));
  // Kern: weißblau mit Stoßrauten (bei viel Schub)
  float diamonds = 0.72 + 0.28 * sin(t * 30.0 - 1.2) * uThrust;
  vec3 core = mix(vec3(1.5, 2.0, 3.4), vec3(2.3, 1.25, 0.45), smoothstep(0.1, 0.9, t)) * diamonds;
  vec3 col = mix(outer, core, clamp(vLayer, 0.0, 1.0));
  float a = body * vol * (0.3 + 1.1 * n) * (0.3 + 0.8 * uThrust);
  gl_FragColor = vec4(max(col * a * uGain, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

let flameGeo = null, sprite = null, poolTex = null;
function flameGeometry() {
  if (flameGeo) return flameGeo;
  // zwei offene Röhren (Einheitsradius, t = uv.y): außen und Kern
  const make = (layer) => {
    const g = new THREE.CylinderGeometry(1, 1, 1, 14, 10, true).toNonIndexed();
    const uv = g.attributes.uv, n = uv.count, a = new Float32Array(n);
    for (let i = 0; i < n; i++) { uv.setY(i, 1 - uv.getY(i)); a[i] = layer; }
    g.setAttribute('aLayer', new THREE.BufferAttribute(a, 1));
    return g;
  };
  flameGeo = mergeGeometries([make(0), make(1)], false);
  flameGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -0.6, 0), 1.4);
  return flameGeo;
}
function glowTexture() {
  if (sprite) return sprite;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,214,160,0.62)'); g.addColorStop(0.5, 'rgba(255,150,70,0.16)'); g.addColorStop(1, 'rgba(255,120,40,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  sprite = new THREE.CanvasTexture(c); sprite.colorSpace = THREE.SRGBColorSpace;
  return sprite;
}
let softTex = null;
/** Neutraler weicher Lichtfleck (Brustlampe, Leuchtpunkt) – die Farbe gibt das Material. */
function softTexture() {
  if (softTex) return softTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,255,255,0.55)'); g.addColorStop(0.55, 'rgba(255,255,255,0.14)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  softTex = new THREE.CanvasTexture(c); softTex.colorSpace = THREE.SRGBColorSpace;
  return softTex;
}
function poolTexture() {
  if (poolTex) return poolTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,196,128,1)'); g.addColorStop(0.3, 'rgba(255,150,80,0.5)'); g.addColorStop(0.7, 'rgba(255,110,50,0.1)'); g.addColorStop(1, 'rgba(255,90,40,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  poolTex = new THREE.CanvasTexture(c); poolTex.colorSpace = THREE.SRGBColorSpace;
  return poolTex;
}

const DUST_VERT = /* glsl */ `
attribute float aSize; attribute float aAlpha;
uniform float uScale;
varying float vAlpha;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vAlpha = aAlpha;
  gl_PointSize = min(aSize * uScale / max(-mv.z, 0.1), 420.0);
  gl_Position = projectionMatrix * mv;
}`;
const DUST_FRAG = /* glsl */ `
uniform vec3 uColor;
varying float vAlpha;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = dot(d, d) * 4.0;
  float a = max(vAlpha, 0.0) * (1.0 - smoothstep(0.0, 1.0, r)) * (1.0 - smoothstep(0.25, 1.0, r));
  if (a < 0.004) discard;
  gl_FragColor = vec4(uColor, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * Das Gerät als Objekt samt Effekten.
 * @param {object} o { geometry: aus buildPackGeometry, scene: 'world'|'cosmos', quality, accent: '#rrggbb' }
 * @returns {{ object, setAccent(hex), update(dt, { thrust, night, agl, speed, root }), dispose() }}
 */
export function createJetpack({ geometry, scene = 'world', quality = 'medium', accent = '#d9694a', effects = true }) {
  const object = new THREE.Group();
  object.name = 'jetpack';
  const material = packMaterial(scene, quality, accent);
  const solid = new THREE.Mesh(geometry.solid, material);
  solid.castShadow = quality !== 'low';
  object.add(solid);
  const emit = { uLight: { value: 1.6 }, uHeat: { value: new THREE.Color(0, 0, 0) } };
  const emissive = new THREE.Mesh(geometry.emissive, new THREE.ShaderMaterial({ vertexShader: EMIT_VERT, fragmentShader: EMIT_FRAG, uniforms: emit, vertexColors: true, side: THREE.DoubleSide }));
  object.add(emissive);

  const flames = [], halos = [];
  const uniforms = [];
  if (effects) {
    geometry.nozzles.forEach((nz, i) => {
      const u = { uTime: { value: 0 }, uThrust: { value: 0 }, uSeed: { value: i * 3.7 + 1.3 }, uGain: { value: 1 } };
      const m = new THREE.Mesh(flameGeometry(), new THREE.ShaderMaterial({ vertexShader: FLAME_VERT, fragmentShader: FLAME_FRAG, uniforms: u, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      m.position.copy(nz.position); m.quaternion.copy(nz.quaternion);
      m.renderOrder = 6; m.visible = false;
      object.add(m); flames.push(m); uniforms.push(u);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
      s.position.copy(nz.position).add(new THREE.Vector3(0, -0.035, 0).applyQuaternion(nz.quaternion));
      s.renderOrder = 7; s.visible = false;
      object.add(s); halos.push(s);
    });
  }

  // Schein der Brustlampe (nur nachts) und ein Leuchtpunkt, der die Figur aus der Ferne sichtbar hält:
  // Steht die Kamera weit weg, bleibt vom Menschen ein Funke am Himmel. Am Tag erst, wenn die Figur
  // kaum noch zu erkennen ist (ab 45 m); nachts früher (ab 22 m) – dann ist sie dunkel, und zu sehen
  // sind ohnehin nur Flammen und Lichter.
  let lampGlow = null;
  if (effects && geometry.lamp) {
    lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTexture(), color: 0xfff3dc, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
    lampGlow.position.copy(geometry.lamp); lampGlow.scale.setScalar(0.16); lampGlow.renderOrder = 7; lampGlow.visible = false;
    object.add(lampGlow);
  }
  let beacon = null;
  if (effects) {
    beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTexture(), color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, transparent: true, opacity: 0, sizeAttenuation: false }));
    beacon.position.copy(geometry.center); beacon.scale.setScalar(0.02); beacon.renderOrder = 8;
    const wp = new THREE.Vector3();
    beacon.onBeforeRender = (_r, _s, camera) => {
      const d = wp.setFromMatrixPosition(beacon.matrixWorld).distanceTo(camera.position);
      const far = THREE.MathUtils.smoothstep(d, 45 - 23 * dark, 220 - 130 * dark);
      beacon.material.opacity = far * (0.35 + 0.65 * Math.min(1, self.thrust * 1.6));
    };
    object.add(beacon);
  }
  let time = Math.random() * 10, shown = 0, dark = 0;
  const self = {
    object, nozzles: geometry.nozzles, thrust: 0,
    setAccent(hex) { material.userData.accent.set(hex); },
    /** @param {number} thrust 0…1, night 0…1 */
    update(dt, thrust, night = 0) {
      time += dt; dark = Math.min(1, Math.max(0, night));
      // Triebwerke fahren hoch und laufen aus – träger als die Eingabe
      shown += (thrust - shown) * Math.min(1, dt * (thrust > shown ? 7 : 3.2));
      self.thrust = shown;
      const on = shown > 0.012;
      const day = 1 - night * 0.45;
      for (let i = 0; i < flames.length; i++) {
        flames[i].visible = on; halos[i].visible = on;
        if (!on) continue;
        const u = uniforms[i];
        u.uTime.value = time; u.uThrust.value = shown; u.uGain.value = 1 + night * 0.6;
        const h = halos[i], f = 0.85 + 0.15 * Math.sin(time * 37 + i * 2);
        h.scale.setScalar((0.13 + 0.24 * shown) * f);
        h.material.opacity = Math.min(1, shown * 1.4) * 0.42 * f;
        h.material.color.setRGB(1.5 * day, 0.9 * day, 0.5 * day);
      }
      // Düseninneres glüht nach
      const heat = Math.min(1, shown * 1.6);
      emit.uHeat.value.setRGB(4.2 * heat * heat + 0.02, 1.5 * heat * heat * heat, 0.32 * heat * heat * heat);
      // Positionslichter; nachts kräftiger
      emit.uLight.value = 1.6 + night * 2.2;
      if (lampGlow) { lampGlow.visible = night > 0.03; lampGlow.material.opacity = night * 0.8; }
      if (beacon) beacon.material.color.setRGB(1.6 + 1.4 * heat, 1.3 + 0.5 * heat, 1.0);
      return shown;
    },
    dispose() {
      material.dispose(); emissive.material.dispose();
      for (const f of flames) f.material.dispose();
      for (const h of halos) h.material.dispose();
      lampGlow?.material.dispose(); beacon?.material.dispose();
      object.parent?.remove(object);
    },
  };
  return self;
}

/**
 * Was der Schub am Boden anrichtet: Staub, der unter den Düsen wegrollt, und nachts ein Lichtschein.
 * Lebt neben der Figur in der Szene (Staub bleibt liegen, wenn die Figur weiterfliegt).
 * @param {object} o { quality, scene }
 */
export function createGroundFx({ quality = 'medium', blob = false } = {}) {
  const N = quality === 'low' ? 0 : quality === 'high' ? 200 : 110;
  const group = new THREE.Group();
  group.name = 'jet-ground-fx';
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ map: poolTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  pool.rotation.x = -Math.PI / 2; pool.renderOrder = 5; pool.visible = false;
  group.add(pool);
  // Lichtkreis der Brustlampe: nachts fällt vor der Figur ein Schein auf den Boden
  const lampPool = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ map: softTexture(), color: 0xfff0d8, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  lampPool.rotation.x = -Math.PI / 2; lampPool.renderOrder = 5; lampPool.visible = false;
  group.add(lampPool);
  // Ohne echte Schatten (Stufe "low") hält ein weicher dunkler Fleck die Figur am Boden
  let shade = null;
  if (blob) {
    shade = new THREE.Mesh(new THREE.CircleGeometry(1, 16), new THREE.MeshBasicMaterial({ map: softTexture(), color: 0x000000, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    shade.rotation.x = -Math.PI / 2; shade.renderOrder = 3;
    group.add(shade);
  }
  let points = null;
  const pos = new Float32Array(N * 3), size = new Float32Array(N), alpha = new Float32Array(N);
  const vel = new Float32Array(N * 3), life = new Float32Array(N), max = new Float32Array(N), grow = new Float32Array(N);
  const uni = { uScale: { value: 600 }, uColor: { value: new THREE.Color(0.62, 0.58, 0.52) } };
  if (N) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
    points = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: DUST_VERT, fragmentShader: DUST_FRAG, uniforms: uni, transparent: true, depthWrite: false }));
    points.frustumCulled = false; points.renderOrder = 4; points.visible = false;
    points.onBeforeRender = (renderer, _scene, camera) => { uni.uScale.value = 0.5 * renderer.getDrawingBufferSize(_v2).y * camera.projectionMatrix.elements[5]; };
    group.add(points);
  }
  let next = 0, spawn = 0, alive = 0;
  return {
    object: group,
    /**
     * @param {object} s { x, y, z: Füße der Figur in Szenenkoordinaten; agl; thrust 0…1; night; heading-Vektor egal }
     */
    update(dt, s) {
      const agl = s.agl ?? 1e9, thrust = s.thrust || 0, night = s.night || 0;
      const gy = s.y - agl;
      // Lichtschein: nur nachts und in Bodennähe
      const reach = Math.max(0, 1 - agl / 16);
      const glow = thrust * night * reach;
      pool.visible = glow > 0.01;
      if (pool.visible) { pool.position.set(s.x, gy + 0.06, s.z); pool.scale.setScalar(1.6 + agl * 0.55); pool.material.opacity = Math.min(0.9, glow * 0.85) * (0.9 + 0.1 * Math.sin(performance.now() * 0.03)); }
      if (shade) { const k = Math.max(0, 1 - agl / 14); shade.visible = k > 0.02; shade.position.set(s.x, gy + 0.03, s.z); shade.scale.setScalar(0.62 + agl * 0.09); shade.material.opacity = 0.5 * k * k * (1 - night * 0.7); }
      const lit = night * Math.max(0, 1 - agl / 7);
      lampPool.visible = lit > 0.01 && s.fx !== undefined;
      if (lampPool.visible) { const d = 1.5 + agl * 0.4; lampPool.position.set(s.x + s.fx * d, gy + 0.05, s.z + s.fz * d); lampPool.scale.setScalar(2.7 + agl * 0.5); lampPool.material.opacity = lit * 0.3; }
      if (!points) return;
      // Staub: je näher am Boden und je mehr Schub, desto dichter
      const blast = thrust * Math.max(0, 1 - agl / 6.5);
      spawn += blast > 0.06 ? blast * N * 1.3 * dt : 0;
      while (spawn >= 1) {
        spawn -= 1;
        const i = next; next = (next + 1) % N;
        const a = Math.random() * Math.PI * 2, r = 0.12 + Math.random() * 0.3, v = (0.9 + Math.random() * 1.9) * (0.5 + blast);
        pos[i * 3] = s.x + Math.cos(a) * r; pos[i * 3 + 1] = gy + 0.08 + Math.random() * 0.1; pos[i * 3 + 2] = s.z + Math.sin(a) * r;
        vel[i * 3] = Math.cos(a) * v; vel[i * 3 + 1] = 0.15 + Math.random() * 0.45; vel[i * 3 + 2] = Math.sin(a) * v;
        max[i] = life[i] = 0.7 + Math.random() * 1.0; size[i] = 0.16 + Math.random() * 0.16; grow[i] = 0.35 + Math.random() * 0.4;
      }
      alive = 0;
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) { alpha[i] = 0; continue; }
        life[i] -= dt; alive++;
        const k = Math.exp(-3.0 * dt);
        vel[i * 3] *= k; vel[i * 3 + 2] *= k; vel[i * 3 + 1] += (0.12 - vel[i * 3 + 1]) * Math.min(1, dt * 1.5);
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        size[i] += grow[i] * dt;
        const f = Math.max(0, life[i] / max[i]);
        alpha[i] = 0.34 * Math.min(1, (1 - f) * 8) * f;
      }
      points.visible = alive > 0;
      if (points.visible) {
        const g = points.geometry;
        g.attributes.position.needsUpdate = true; g.attributes.aSize.needsUpdate = true; g.attributes.aAlpha.needsUpdate = true;
        // Tag: heller Staub; Nacht: dunkel, von den Flammen angeleuchtet
        const d = 1 - night * 0.9;
        uni.uColor.value.setRGB(0.4 * d + 0.5 * night * thrust, 0.37 * d + 0.24 * night * thrust, 0.33 * d + 0.08 * night * thrust);
      }
    },
    dispose() { pool.material.dispose(); pool.geometry.dispose(); lampPool.material.dispose(); lampPool.geometry.dispose(); shade?.material.dispose(); shade?.geometry.dispose(); points?.geometry.dispose(); points?.material.dispose(); group.parent?.remove(group); },
  };
}
const _v2 = new THREE.Vector2();
