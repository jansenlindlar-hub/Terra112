// Ebene "CME-Fronten": koronale Massenauswürfe als Schalen, die sich von der Sonne ausbreiten.
//
// Gemessen:   Startzeit, Richtung (Breite/Länge in HEEQ), halber Öffnungswinkel und Tempo bei 21,5 Sonnenradien –
//             von Analysten aus Koronografenbildern bestimmt (NASA DONKI). Im Archiv zusätzlich die Ankunft der
//             Stoßfront am L1-Punkt (Sonden ACE/DSCOVR).
// Gerechnet:  der Weg dazwischen. Bis 21,5 Sonnenradien gleichmäßig, danach nach dem "Drag-Based Model"
//             (Vršnak et al. 2013): die Wolke gleicht sich dem Sonnenwind an. Ist die Ankunft gemessen (Archiv),
//             wird der Bremsparameter so gewählt, dass die Front genau dann an der Erde ist; sonst ist die
//             Ankunftszeit eine Schätzung (± etwa 10 Stunden) – so steht es auch an der Front.
// Darstellung: Kugelschale im gemessenen Kegel, Flanken zurückhängend (Annahme, models.cmeShape). Die wahre Gestalt
//             einer CME-Front ist unregelmäßig; Helligkeit und Faserung sind erfunden.

import { THREE, TONE, NOISE, dirToScene, band, glow, utcShort, fmt } from './common.js';
import { cmeShape, R_SUN } from '../../live/models.js';

const SLOTS = 8, AU = 1.495978707e11;

const VERT = /* glsl */ `
attribute vec2 aCap; attribute float aShell;
uniform float uHalf;
varying float vRho, vShell; varying vec3 vDir, vN, vV;
void main() {
  float th = aCap.x * uHalf, ph = aCap.y;
  vec3 d = vec3(sin(th) * cos(ph), sin(th) * sin(ph), cos(th));
  float r = aShell * (1.0 - ${(1 - cmeShape(1)).toFixed(3)} * aCap.x * aCap.x);   // dieselbe Form wie models.cmeShape
  vec4 mv = modelViewMatrix * vec4(d * r, 1.0);
  vRho = aCap.x; vShell = aShell; vDir = d;
  vN = normalize(mat3(modelViewMatrix) * d); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `
uniform vec3 uColor; uniform float uGain, uSeed, uTime;
varying float vRho, vShell; varying vec3 vDir, vN, vV;
${NOISE}
void main() {
  float graze = 1.0 - abs(dot(normalize(vN), normalize(vV)));        // streifender Blick: die Schale leuchtet am Rand auf
  float fil = fbm3(vDir * 6.0 + vec3(uSeed, uSeed * 1.7, uTime * 0.05));
  float streak = n3(vec3(vDir.xy * 22.0, uSeed + uTime * 0.08));
  float body = (0.012 + 0.95 * pow(graze, 6.0)) * (0.25 + 1.3 * fil) * (0.65 + 0.7 * streak);
  float side = smoothstep(1.0, 0.72, vRho);                              // zum Kegelrand weich auslaufen
  float outer = step(0.97, vShell);
  float a = body * side * mix(0.28, 1.0, outer);
  gl_FragColor = vec4(uColor * a * uGain, 1.0);
  ${TONE}
}`;

function capGeometry(rings, segs) {
  const cap = [], shell = [], idx = [];
  for (const s of [1, 0.9]) { // äußere Front und, etwas dahinter, eine zweite Lage: gibt der Schale Dicke
    const base = cap.length / 2;
    for (let i = 0; i <= rings; i++) for (let j = 0; j <= segs; j++) { cap.push(i / rings, (j / segs) * Math.PI * 2); shell.push(s); }
    for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) { const a = base + i * (segs + 1) + j, b = a + segs + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(shell.length * 3), 3));  // wird im Shader gerechnet
  g.setAttribute('aCap', new THREE.BufferAttribute(new Float32Array(cap), 2));
  g.setAttribute('aShell', new THREE.BufferAttribute(new Float32Array(shell), 1));
  g.setIndex(idx);
  return g;
}

export function createCmeLayer({ hub, engine, t, getLanguage }) {
  const v = new THREE.Vector3(), z = new THREE.Vector3(0, 0, 1), list = [];
  let cosmos = null, slots = [], labels = [], clock = 0;

  const layer = {
    name: 'cme', enabled: true,

    attach(c) {
      cosmos = c;
      const geo = capGeometry(engine.tierId === 'low' ? 10 : 14, engine.tierId === 'low' ? 28 : 40);
      for (let i = 0; i < SLOTS; i++) {
        const m = new THREE.Mesh(geo, glow({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, depthTest: false,
          uniforms: { uHalf: { value: 0.6 }, uColor: { value: new THREE.Color(1, 0.86, 0.7) }, uGain: { value: 0 }, uSeed: { value: i * 3.7 }, uTime: { value: 0 } } }));
        m.frustumCulled = false; m.visible = false; m.renderOrder = 3;
        c.scene.add(m); slots.push(m);
      }
    },

    update(ctx) {
      labels.length = 0; clock += ctx.dt;
      const vis = layer.enabled ? band(ctx.lg, 8.0, 9.9, 12.5, 13.0) : 0;
      const sun = cosmos.bodyFrame('sun');
      hub.cmesAt(ctx.time, list);
      // die erdgerichteten zuerst, dann die jüngsten
      list.sort((a, b) => (b.cme.hit ? 1 : 0) - (a.cme.hit ? 1 : 0) || b.cme.kin.t21 - a.cme.kin.t21);
      const lang = getLanguage();
      let labelled = 0;
      slots.forEach((m, i) => {
        const x = list[i];
        m.visible = vis > 0.01 && !!x && !!sun;
        if (!m.visible) return;
        const c = x.cme, rAU = x.r / AU;
        m.position.copy(sun.position);
        m.quaternion.setFromUnitVectors(z, dirToScene(c.dir, v).normalize());
        m.scale.setScalar(x.r / ctx.D);
        const u = m.material.uniforms;
        u.uHalf.value = (c.half * Math.PI) / 180;
        // dünner werdend mit dem Abstand (die Wolke verteilt sich), am Anfang ein-, jenseits von 2 AE ausblenden
        const thin = Math.min(1.6, Math.max(0.22, (0.35 / Math.max(rAU, 0.02)) ** 0.7));
        const born = Math.min(1, (x.r - R_SUN * 1.5) / (R_SUN * 6)), gone = 1 - Math.min(1, Math.max(0, (rAU - 1.7) / 0.8));
        const fast = Math.min(1, Math.max(0, (c.front.speed - 400) / 1100));
        u.uGain.value = vis * thin * born * gone * (0.16 + 0.2 * fast) * (c.hit ? 1 : 0.6);
        u.uColor.value.setRGB(1.0, 0.8 + 0.14 * fast, 0.58 + 0.34 * fast);  // langsam: bernstein; schnell: weißglühend
        u.uSeed.value = (c.kin.t21 / 3.6e6) % 97; u.uTime.value = clock;
        // Beschriftung an der Frontmitte
        if (labelled < 2 && vis > 0.5 && ctx.lg > 10.2 && rAU > 0.06 && rAU < 2.2) {
          const p = [ctx.pos.sun[0] + c.dir[0] * x.r, ctx.pos.sun[1] + c.dir[1] * x.r, ctx.pos.sun[2] + c.dir[2] * x.r];
          // kurz halten (Telefon): das Tempo steht in der Anzeige; an der Front nur, wohin und wann
          let name = `CME ${fmt(Math.round(x.v / 10) * 10, lang)} km/s`;
          if (c.hit && c.arrival && c.arrival > ctx.time) name = `CME → ${t(c.arrivalKind === 'measured' ? 'liveArrivesMeasured' : 'liveArrivesModel', { when: utcShort(c.arrival, lang) })}`;
          labels.push({ name, p, prio: c.hit ? 1.5 + labelled * 0.2 : 3.5 });
          labelled++;
        }
      });
    },

    labels(l) { for (const x of labels) l.push(x.name, x.p, null, x.prio); },

    dispose() { for (const m of slots) cosmos.scene.remove(m); },
  };
  return layer;
}
