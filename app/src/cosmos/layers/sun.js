// Ebene "Sonnenaktivität": Fleckengruppen (aktive Regionen) an ihrem echten Ort auf der Sonne, Flares als Blitz.
//
// Gemessen:   Ort (heliografische Breite, Carrington-Länge), Fläche und Nummer jeder Region (NOAA SWPC bzw. Archiv);
//             Zeit, Röntgenklasse und – wo bekannt – Ort jedes Flares.
// Gerechnet:  die Lage der Sonne im Raum (Achse, Drehung: Carrington-Elemente, live/models.js) – die Regionen wandern
//             mit der Sonnendrehung mit, auch im Zeitraffer.
// Darstellung: Die Flecken sind schematisch (dunkler Kern, hellerer Hof, Größe aus der gemessenen Fläche), nicht ihr
//             echtes Aussehen. Aus der Nähe liegt ein "Sonnenfilter" über der Scheibe – wie am Teleskop: ungefiltert
//             überstrahlt die Sonne alles, und kein Fleck wäre zu sehen. Beim Flare wird die Scheibe ringsum weiter
//             abgedunkelt, wie eine Kamera, die nachregelt. Der Verlauf nach dem Maximum folgt einer Abklingkurve
//             (im Archiv ist nur das Maximum belegt).
//
// Abstimmung: layer.filter (0…1) ist der Durchlass des Sonnenfilters. Er passt zur Sonne des Kosmos, die mit etwa
//             siebenfacher Helligkeit gezeichnet wird; ist die Sonne dort einmal weniger grell, hier erhöhen (1 = kein Filter).

import { THREE, TONE, dirToScene, sceneToEcl, glow, darken, smooth } from './common.js';
import { carringtonToEcl } from '../../live/models.js';

const MAX_REGIONS = 40, MAX_FLARES = 3;

const SPOT_VERT = /* glsl */ `
attribute float aSize; attribute float aSeed;
uniform float uSunPx, uPx;
varying vec2 vLimb; varying float vMu, vSeed, vScale;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec3 n = normalize(mat3(modelViewMatrix) * position);
  vMu = dot(n, normalize(-mv.xyz));
  vLimb = n.xy; vSeed = aSeed;
  float px = max(aSize * uSunPx, 2.2 * uPx);        // Radius der Gruppe in Bildpunkten, nie kleiner als ein Pünktchen
  vScale = 3.0;                                      // das Punktbild reicht bis zum Dreifachen (Markierungsring)
  gl_Position = projectionMatrix * mv;
  gl_PointSize = min(px * 2.0 * vScale, 480.0);
}`;
const SPOT_FRAG = /* glsl */ `
uniform float uAlpha, uRing;
varying vec2 vLimb; varying float vMu, vSeed, vScale;
void main() {
  if (vMu < 0.02) discard;
  vec2 p = (gl_PointCoord - 0.5) * 2.0 * vScale; p.y = -p.y;
  vec2 r = normalize(vLimb + vec2(1e-5, 0.0)), t = vec2(-r.y, r.x);
  vec2 q = vec2(dot(p, r) / max(vMu, 0.14), dot(p, t));       // zum Rand hin perspektivisch gestaucht
  float a1 = vSeed * 6.2832, a2 = vSeed * 17.0;
  float m = min(length(q * vec2(1.0, 1.25)), min(length(q - vec2(cos(a1), sin(a1)) * 0.62) * 1.9, length(q + vec2(cos(a2), sin(a2)) * 0.8) * 2.6));
  float umbra = smoothstep(0.5, 0.32, m), pen = smoothstep(0.98, 0.72, m);
  float k = mix(1.0, 0.5, pen); k = mix(k, 0.08, umbra);
  float ring = smoothstep(0.16, 0.0, abs(length(q) - 2.3)) * uRing;   // dünner Ring: hier ist eine Region
  k = min(k, mix(1.0, 0.5, ring));
  k = mix(1.0, k, uAlpha * smoothstep(0.02, 0.22, vMu));
  gl_FragColor = vec4(vec3(k), 1.0);
}`;

const QUAD_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// Sonnenfilter: gleichmäßig über die Scheibe, weicher Rand
const FILTER_FRAG = /* glsl */ `
uniform float uPass; varying vec2 vUv;
void main() { float k = mix(1.0, uPass, smoothstep(1.0, 0.94, length(vUv))); gl_FragColor = vec4(vec3(k), 1.0); }`;
// Abdunklung ringsum: Faktor fällt zur Mitte hin
const DIM_FRAG = /* glsl */ `
uniform float uLevel; varying vec2 vUv;
void main() { float r = length(vUv); float k = 1.0 - uLevel * exp(-r * r * 2.6) * smoothstep(1.0, 0.75, r); gl_FragColor = vec4(vec3(k), 1.0); }`;
// Der Blitz: gleißender Kern, Hof und das Beugungskreuz, das Sonnenteleskope bei Flares zeigen
const FLASH_FRAG = /* glsl */ `
uniform float uLevel, uPower, uKnown; uniform vec3 uColor; varying vec2 vUv;
void main() {
  float r = length(vUv);
  vec2 d = vec2(vUv.x + vUv.y, vUv.x - vUv.y) * 0.7071;
  float core = exp(-r * r * 420.0) * 4.0, halo = exp(-r * 11.0) * 0.22;
  float spikes = (exp(-abs(d.x) * 90.0) + exp(-abs(d.y) * 90.0)) * exp(-r * 4.2) * 0.8 * uKnown;
  float edge = smoothstep(1.0, 0.8, r);
  gl_FragColor = vec4(uColor * (core + halo + spikes) * uLevel * uPower * edge, 1.0);
  ${TONE}
}`;

export function createSunLayer({ hub, engine }) {
  const v = new THREE.Vector3(), v2 = new THREE.Vector3(), e = [0, 0, 0];
  let cosmos = null, group = null, spots = null, filter = null, flares = [], labels = [], lastVersion = -1, regions = [];

  const layer = {
    name: 'sun-activity', enabled: true,
    filter: 0.17,

    attach(c) {
      cosmos = c;
      group = new THREE.Group(); group.visible = false;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_REGIONS * 3), 3));
      g.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(MAX_REGIONS), 1));
      g.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(MAX_REGIONS), 1));
      g.setDrawRange(0, 0);
      spots = new THREE.Points(g, darken({ vertexShader: SPOT_VERT, fragmentShader: SPOT_FRAG, uniforms: { uSunPx: { value: 100 }, uPx: { value: 1 }, uAlpha: { value: 1 }, uRing: { value: 1 } }, depthTest: true }));
      spots.frustumCulled = false; spots.renderOrder = 5;
      group.add(spots);
      const quad = new THREE.PlaneGeometry(2, 2);
      filter = new THREE.Mesh(quad, darken({ vertexShader: QUAD_VERT, fragmentShader: FILTER_FRAG, uniforms: { uPass: { value: 1 } }, depthTest: false }));
      filter.frustumCulled = false; filter.renderOrder = 4; filter.visible = false;
      c.scene.add(filter);
      for (let i = 0; i < MAX_FLARES; i++) {
        const dim = new THREE.Mesh(quad, darken({ vertexShader: QUAD_VERT, fragmentShader: DIM_FRAG, uniforms: { uLevel: { value: 0 } }, depthTest: false }));
        const flash = new THREE.Mesh(quad, glow({ vertexShader: QUAD_VERT, fragmentShader: FLASH_FRAG, uniforms: { uLevel: { value: 0 }, uPower: { value: 1 }, uKnown: { value: 1 }, uColor: { value: new THREE.Color(1.0, 0.93, 0.85) } }, depthTest: false }));
        dim.frustumCulled = flash.frustumCulled = false; dim.renderOrder = 6; flash.renderOrder = 7; dim.visible = flash.visible = false;
        c.scene.add(dim, flash);
        flares.push({ dim, flash });
      }
      c.scene.add(group);
    },

    update(ctx) {
      labels.length = 0;
      const sun = cosmos.bodyFrame('sun');
      const on = layer.enabled && !!sun;
      if (!on) { group.visible = filter.visible = false; for (const f of flares) f.dim.visible = f.flash.visible = false; return; }
      const dist = Math.max(1e-9, sun.position.distanceTo(ctx.camera.position));
      const sunPx = (sun.radius / dist) * ctx.pxPerRad;        // Sonnenradius in Bildpunkten
      const b = hub.active, time = ctx.time;
      const post = !!engine.usePost;                            // auf "low" wird ohne Nachbearbeitung gezeichnet: dort blendet nichts über

      // ── Sonnenfilter: nur aus der Nähe, nur wenn es etwas zu sehen gibt
      const near = smooth(22, 70, sunPx) * (b.regions?.list?.length || b.flares?.list?.length ? 1 : 0);
      filter.visible = post && near > 0.01 && layer.filter < 0.999;
      if (filter.visible) {
        filter.position.copy(sun.position); filter.quaternion.copy(ctx.camera.quaternion); filter.scale.setScalar(sun.radius * 1.012);
        filter.material.uniforms.uPass.value = 1 + (layer.filter - 1) * near;
      }

      // ── Regionen
      const showSpots = sunPx > 14 && b.regions?.list?.length;
      group.visible = !!showSpots;
      if (showSpots) {
        if (lastVersion !== hub.version) { lastVersion = hub.version; regions = b.regions.list.filter((r) => r.lonCarr !== null && r.lonCarr !== undefined).slice(0, MAX_REGIONS); }
        const pos = spots.geometry.attributes.position, size = spots.geometry.attributes.aSize, seed = spots.geometry.attributes.aSeed;
        const camDir = v2.copy(ctx.camera.position).sub(sun.position).normalize();
        regions.forEach((r, i) => {
          dirToScene(carringtonToEcl(r.lat, r.lonCarr, time, e), v);
          pos.setXYZ(i, v.x * 1.002, v.y * 1.002, v.z * 1.002);
          // Fläche in Millionsteln der Sonnenhalbkugel → Radius eines gleich großen Kreises in Sonnenradien: sqrt(2 · A · 1e-6)
          size.setX(i, Math.sqrt(2 * Math.max(r.area || 0, 8) * 1e-6));
          seed.setX(i, ((r.num * 0.6180339) % 1 + 1) % 1);
          const mu = v.dot(camDir);
          if (mu > 0.25 && sunPx > 60 && i < 6) {
            const extra = r.prob?.x >= 5 ? ` · X ${r.prob.x} %` : r.magClass ? ` · ${String(r.magClass).replace('BGD', 'βγδ').replace('BG', 'βγ').replace('B', 'β').replace('A', 'α')}` : '';
            labels.push({ name: `AR ${r.num}${extra}`, p: sceneToEcl(v.multiplyScalar(sun.radius * 1.03).add(sun.position), ctx), prio: 2 + i * 0.1 });
          }
        });
        pos.needsUpdate = size.needsUpdate = seed.needsUpdate = true;
        spots.geometry.setDrawRange(0, regions.length);
        group.position.copy(sun.position); group.scale.setScalar(sun.radius);
        const u = spots.material.uniforms;
        u.uSunPx.value = sunPx; u.uPx.value = ctx.px; u.uAlpha.value = smooth(14, 40, sunPx); u.uRing.value = smooth(60, 140, sunPx);
      }

      // ── Flares: alle, die gerade laufen (stärkste zuerst)
      const list = b.flares?.list || [], active = [];
      for (const f of list) {
        if (time < f.begin || time > f.peak + f.decay * 5) continue;
        const level = time <= f.peak ? ((time - f.begin) / Math.max(1, f.peak - f.begin)) ** 2 : Math.exp(-(time - f.peak) / f.decay);
        if (level > 0.01) active.push({ f, level });
      }
      active.sort((x, y) => (y.f.flux || 0) * y.level - (x.f.flux || 0) * x.level);
      flares.forEach((slot, i) => {
        const a = active[i];
        slot.dim.visible = slot.flash.visible = !!a;
        if (!a) return;
        const known = a.f.lonCarr !== null && a.f.lonCarr !== undefined;
        if (known) dirToScene(carringtonToEcl(a.f.lat, a.f.lonCarr, time, e), v); else v.copy(ctx.camera.position).sub(sun.position).normalize();
        const facing = v.dot(v2.copy(ctx.camera.position).sub(sun.position).normalize());
        // Stärke: C1 → 0,25 … X1 → 0,75 … X10 → 1
        const strength = Math.max(0.12, Math.min(1, 0.25 + Math.log10(Math.max(a.f.flux || 1e-6, 1e-6) / 1e-6) * 0.25));
        const seen = known ? smooth(-0.15, 0.1, facing) : 0.6;       // Flares hinter dem Rand sieht man nicht
        v.multiplyScalar(sun.radius * 1.004).add(sun.position);
        const half = Math.max(sun.radius * (0.45 + 0.75 * strength), (26 * ctx.px / ctx.pxPerRad) * dist);  // nie kleiner als ein paar Bildpunkte
        for (const m of [slot.dim, slot.flash]) { m.position.copy(v); m.quaternion.copy(ctx.camera.quaternion); m.scale.setScalar(half); }
        slot.dim.scale.setScalar(Math.max(half * 1.6, sun.radius * 1.5));
        slot.dim.material.uniforms.uLevel.value = Math.min(0.9, a.level * strength * (post ? 0.85 : 0.5)) * seen * smooth(10, 40, sunPx);
        const fu = slot.flash.material.uniforms;
        fu.uLevel.value = a.level * seen; fu.uPower.value = 2 + 16 * strength * strength; fu.uKnown.value = known ? 1 : 0.25;
        if (i === 0 && seen > 0.3 && a.level > 0.08) labels.push({ name: `Flare ${a.f.cls}`, p: sceneToEcl(v, ctx), prio: 0.5 });
      });
    },

    labels(l) { for (const x of labels) l.push(x.name, x.p, null, x.prio); },

    dispose() { cosmos.scene.remove(group, filter); for (const f of flares) cosmos.scene.remove(f.dim, f.flash); },
  };
  return layer;
}
