// Ebene "Sonnenwind": die Parker-Spirale – das Magnetfeld der Sonne, vom Wind hinausgetragen und von der
// Sonnendrehung zur Spirale gewickelt.
//
// Gemessen:   Tempo und Dichte des Sonnenwinds an EINEM Ort: kurz vor der Erde (Sonden am L1-Punkt).
// Gerechnet:  die Spirale nach Parker (1958): Feldlinie φ(r) = φ0 − Ω·(r − r0)/v mit der Sonnendrehung Ω (25,38 Tage).
//             Das gemessene Tempo gilt dabei für die ganze Scheibe – eine Vereinfachung: in Wahrheit weht der
//             Wind in jede Richtung anders, und ein Sturm betrifft nur einen Ausschnitt. Echt ist die Drehung der
//             Sonne (das Muster dreht mit der Uhr des Kosmos) und, an der Erde, Tempo und Dichte.
// Darstellung: Die Teilchen ziehen stark zeitgerafft nach außen (bei "Jetzt" rund 40 000-fach), schneller bei
//             schnellerem Wind; ihre Helligkeit folgt der Dichte.

import { THREE, TONE, dirToScene, band, glow, byTier, fmt } from './common.js';
import { SUN_AXES, OMEGA_SUN, carringtonTheta } from '../../live/models.js';

const AU = 1.495978707e11, R_IN = 0.045, R_OUT = 2.3;

const COMMON = /* glsl */ `
uniform vec3 uA, uB, uN; uniform float uSpin, uTwist;
vec3 spiral(float r, float phi0, float lat) {
  float phi = phi0 + uSpin - uTwist * (r - ${R_IN.toFixed(3)});
  return ((uA * cos(phi) + uB * sin(phi)) * cos(lat) + uN * sin(lat)) * r;
}`;
const LINE_VERT = /* glsl */ `
attribute vec2 aLine;
${COMMON}
varying float vR;
void main() { vR = aLine.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(spiral(aLine.x, aLine.y, 0.0), 1.0); }`;
const LINE_FRAG = /* glsl */ `
uniform vec3 uColor; uniform float uGain; varying float vR;
void main() {
  float a = smoothstep(${R_IN.toFixed(3)}, 0.12, vR) * (1.0 - smoothstep(1.7, ${R_OUT.toFixed(2)}, vR)) / (0.55 + vR);
  gl_FragColor = vec4(uColor * a * uGain, 1.0);
  ${TONE}
}`;
const DOT_VERT = /* glsl */ `
attribute vec3 aSeed;
uniform float uFlow, uPx;
${COMMON}
varying float vA;
void main() {
  float u = fract(aSeed.x + uFlow), r = mix(${R_IN.toFixed(3)}, ${R_OUT.toFixed(2)}, u);
  vec4 mv = modelViewMatrix * vec4(spiral(r, aSeed.y, aSeed.z * 0.3), 1.0);
  vA = smoothstep(0.0, 0.05, u) * (1.0 - smoothstep(0.8, 1.0, u)) / (0.45 + r);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uPx * (1.2 + 1.1 * fract(aSeed.x * 91.7));
}`;
const DOT_FRAG = /* glsl */ `
uniform vec3 uColor; uniform float uGain; varying float vA;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  gl_FragColor = vec4(uColor * vA * uGain * exp(-r * r * 3.0), 1.0);
  ${TONE}
}`;

export function createWindLayer({ hub, engine, t, getLanguage }) {
  const ARMS = byTier(engine, 6, 10, 14), PTS = 110, DOTS = byTier(engine, 700, 1600, 2800);
  let cosmos = null, group = null, lines = null, earthLine = null, dots = null, uniforms = null, flow = 0, labels = [];

  function armGeometry(count) {
    const a = new Float32Array(count * (PTS - 1) * 2 * 2);
    let k = 0;
    for (let arm = 0; arm < count; arm++) {
      const phi = (arm / count) * Math.PI * 2;
      for (let i = 0; i < PTS - 1; i++) for (const j of [i, i + 1]) { const f = j / (PTS - 1); a[k++] = R_IN + (R_OUT - R_IN) * f * f * (0.35 + 0.65 * f) / 1.0; a[k++] = phi; }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((a.length / 2) * 3), 3));
    g.setAttribute('aLine', new THREE.BufferAttribute(a, 2));
    return g;
  }

  const layer = {
    name: 'solar-wind', enabled: true,

    attach(c) {
      cosmos = c;
      const A = dirToScene(SUN_AXES.a, new THREE.Vector3()), B = dirToScene(SUN_AXES.b, new THREE.Vector3()), N = dirToScene(SUN_AXES.n, new THREE.Vector3());
      uniforms = { uA: { value: A }, uB: { value: B }, uN: { value: N }, uSpin: { value: 0 }, uTwist: { value: 1 }, uFlow: { value: 0 }, uPx: { value: 1 } };
      const mat = (vs, fs, color, extra = {}) => glow({ vertexShader: vs, fragmentShader: fs, depthTest: false, uniforms: { ...uniforms, uColor: { value: new THREE.Color(...color) }, uGain: { value: 0 }, ...extra } });
      group = new THREE.Group(); group.visible = false;
      lines = new THREE.LineSegments(armGeometry(ARMS), mat(LINE_VERT, LINE_FRAG, [0.5, 0.68, 1.0]));
      // die eine Feldlinie, die gerade durch die Erde geht: eigener Drehwinkel statt des gemeinsamen
      earthLine = new THREE.LineSegments(armGeometry(1), mat(LINE_VERT, LINE_FRAG, [1.0, 0.78, 0.45], { uSpin: { value: 0 } }));
      const seed = new Float32Array(DOTS * 3);
      let s = 1234567;
      const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
      // drei Viertel der Teilchen ziehen an den gezeichneten Feldlinien entlang (so liest man die Spirale an der Bewegung),
      // der Rest füllt die Scheibe: der Wind weht überall
      for (let i = 0; i < DOTS; i++) {
        const onArm = i % 4 !== 0, arm = Math.floor(rnd() * ARMS), near = (rnd() + rnd() + rnd() - 1.5) * 0.07;
        seed[i * 3] = rnd(); seed[i * 3 + 1] = onArm ? (arm / ARMS) * Math.PI * 2 + near : rnd() * Math.PI * 2; seed[i * 3 + 2] = ((rnd() + rnd() + rnd()) / 1.5 - 1) * (onArm ? 0.35 : 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DOTS * 3), 3));
      g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
      dots = new THREE.Points(g, mat(DOT_VERT, DOT_FRAG, [0.8, 0.88, 1.0]));
      for (const o of [lines, earthLine, dots]) { o.frustumCulled = false; o.renderOrder = 2; group.add(o); }
      c.scene.add(group);
    },

    update(ctx) {
      labels.length = 0;
      const vis = layer.enabled ? band(ctx.lg, 10.1, 10.9, 12.3, 12.8) : 0;
      const w = vis > 0.01 ? hub.windAt(ctx.time) : null, sun = cosmos.bodyFrame('sun');
      group.visible = !!w && !!sun;
      if (!group.visible) return;
      group.position.copy(sun.position); group.scale.setScalar(AU / ctx.D);
      const twist = (OMEGA_SUN * AU) / (w.v * 1000);            // Bogenmaß je AE
      uniforms.uTwist.value = twist; uniforms.uSpin.value = carringtonTheta(ctx.time); uniforms.uPx.value = ctx.px;
      // Teilchen: zeitgerafft, mindestens 40 000-fach, höchstens 150 000-fach – proportional zum gemessenen Tempo
      const rate = Math.min(150000, Math.max(40000, Math.abs(ctx.timeScale)));
      flow = (flow + (ctx.dt * rate * w.v * 1000) / AU / (R_OUT - R_IN)) % 1;
      uniforms.uFlow.value = flow;
      const dense = Math.min(2.4, Math.max(0.55, Math.sqrt((w.n ?? 5) / 5))), fast = Math.min(1, Math.max(0, (w.v - 350) / 500));
      lines.material.uniforms.uGain.value = vis * 0.14;
      dots.material.uniforms.uGain.value = vis * 0.42 * dense;
      dots.material.uniforms.uColor.value.setRGB(0.72 + 0.28 * fast, 0.84 + 0.1 * fast, 1.0 - 0.25 * fast);
      // Feldlinie durch die Erde
      const e = ctx.pos.earth, s = ctx.pos.sun, ex = e[0] - s[0], ey = e[1] - s[1], ez = e[2] - s[2];
      const a = SUN_AXES.a, b = SUN_AXES.b, rE = Math.hypot(ex, ey, ez) / AU;
      const phiE = Math.atan2(ex * b[0] + ey * b[1] + ez * b[2], ex * a[0] + ey * a[1] + ez * a[2]);
      const spinE = phiE + twist * (rE - R_IN);
      earthLine.material.uniforms.uSpin.value = spinE; earthLine.material.uniforms.uGain.value = vis * 0.55;
      if (vis > 0.6) {
        // Beschriftung auf dieser Feldlinie, auf halbem Weg zur Erde
        const r = rE * 0.55, phi = spinE - twist * (r - R_IN);
        const p = [s[0] + (a[0] * Math.cos(phi) + b[0] * Math.sin(phi)) * r * AU, s[1] + (a[1] * Math.cos(phi) + b[1] * Math.sin(phi)) * r * AU, s[2] + (a[2] * Math.cos(phi) + b[2] * Math.sin(phi)) * r * AU];
        const lang = getLanguage();
        labels.push({ name: `${t('liveWind')} ${fmt(Math.round(w.v), lang)} km/s${w.n !== null ? ` · ${fmt(w.n, lang, w.n < 10 ? 1 : 0)}/cm³` : ''}`, p, prio: 2.6 });
      }
    },

    labels(l) { for (const x of labels) l.push(x.name, x.p, null, x.prio); },
    dispose() { cosmos.scene.remove(group); },
  };
  return layer;
}
