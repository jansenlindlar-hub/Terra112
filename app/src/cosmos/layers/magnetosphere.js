// Ebene "Magnetosphäre": der Schutzschild der Erde im Sonnenwind – Bugstoßwelle, Magnetopause, Feldlinien.
//
// Gemessen:   Sonnenwind kurz vor der Erde (Tempo, Dichte, Magnetfeld Bz) – daraus der Staudruck.
// Gerechnet:  Lage und Form der Magnetopause nach Shue et al. (1998) aus Staudruck und Bz; Abstand der
//             Bugstoßwelle nach Farris & Russell (1994) aus der Machzahl; beides in live/models.js.
//             Die Achse zeigt dem Wind entgegen – wegen der Bahnbewegung der Erde (30 km/s) rund 4° an der Sonne vorbei.
//             Die Dipolachse steht, wo sie wirklich steht (geomagnetischer Pol nach IGRF-14, mit der Erde drehend).
// Schematisch: die Feldlinien. Es sind Dipol-Feldlinien, zur Magnetopause hin begrenzt und auf der Nachtseite zum
//             Schweif gestreckt, dazu offene Linien aus den Polkappen – ein Lehrbuchbild, kein Feldmodell
//             (dafür bräuchte es z. B. Tsyganenko). Auch das Umströmen der Teilchen ist ein Bild: reibungsfreie
//             Strömung um ein Paraboloid, zeitlich stark gerafft; Aufhellung hinter der Stoßfront.
// Maßstab:    alles in Erdradien, maßstäblich zur Erde. Der gestrichelte Ring ist die geostationäre Bahn (6,6 Erdradien).

import { THREE, TONE, bodyDir, sceneToEcl, band, lgTo, glow, byTier, fmt, smooth } from './common.js';
import { GEOMAG_POLE, magnetopauseR, bowShockR } from '../../live/models.js';

const R_E = 6.371e6, GEO = 6.6107;

const SURF_VERT = /* glsl */ `
attribute vec2 aSurf;                 // x: Winkel zur Sonnenrichtung θ, y: Umlaufwinkel
uniform float uR0, uShape, uKind;     // uKind 0: Magnetopause (uShape = α), 1: Bugstoßwelle (uShape = ε)
varying vec3 vN, vV; varying float vTheta;
void main() {
  float th = aSurf.x, ph = aSurf.y, ct = cos(th), st = sin(th), r, dr;
  if (uKind < 0.5) { r = uR0 * pow(2.0 / (1.0 + ct), uShape); dr = r * uShape * st / (1.0 + ct); }
  else { r = uR0 * (1.0 + uShape) / (1.0 + uShape * ct); dr = r * uShape * st / (1.0 + uShape * ct); }
  vec3 er = vec3(ct, st * cos(ph), st * sin(ph)), et = vec3(-st, ct * cos(ph), ct * sin(ph));
  vec4 mv = modelViewMatrix * vec4(er * r, 1.0);
  vN = normalize(mat3(modelViewMatrix) * (er * r - et * dr));   // Flächennormale: Gradient von r − r(θ)
  vV = normalize(-mv.xyz); vTheta = th;
  gl_Position = projectionMatrix * mv;
}`;
const SURF_FRAG = /* glsl */ `
uniform vec3 uColor; uniform float uGain, uEnd;
varying vec3 vN, vV; varying float vTheta;
void main() {
  float graze = 1.0 - abs(dot(normalize(vN), normalize(vV)));
  float a = (0.004 + 0.17 * pow(graze, 5.0)) * (1.0 - smoothstep(uEnd * 0.62, uEnd, vTheta));
  gl_FragColor = vec4(uColor * a * uGain, 1.0);
  ${TONE}
}`;
const LINE_VERT = /* glsl */ `
attribute float aAlpha; varying float vA;
void main() { vA = aAlpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const LINE_FRAG = /* glsl */ `
uniform vec3 uColor; uniform float uGain; varying float vA;
void main() { gl_FragColor = vec4(uColor * vA * uGain, 1.0); ${TONE} }`;
const FLOW_VERT = /* glsl */ `
attribute vec3 aSeed;                  // x: Abstand von der Achse (Flächenmaß), y: Umlaufwinkel, z: Phase
uniform float uFlow, uPx, uR0, uRbs, uEps, uXa, uXb, uRhoMax;
varying float vSheath, vA;
void main() {
  float u = fract(aSeed.z + uFlow), x = mix(uXa, uXb, u);
  float rho0 = uRhoMax * sqrt(aSeed.x);
  // reibungsfreie Strömung um ein Paraboloid (Scheitel bei r0): Stromlinien ξ²(η² − η0²) = ρ∞²
  float eta2 = 1.25 * uR0, xr = x - (uR0 - 0.5 * eta2), b = 2.0 * xr - eta2;
  float xi2 = 0.5 * (-b + sqrt(b * b + 4.0 * rho0 * rho0));
  float rho = sqrt(xi2 * eta2 + rho0 * rho0);
  // vor der Stoßfront weiß der Wind noch nichts vom Hindernis
  float rr = length(vec2(x, rho0)), ct = x / max(rr, 1e-3);
  float rbs = uRbs * (1.0 + uEps) / (1.0 + uEps * ct);
  float inside = smoothstep(rbs * 1.12, rbs * 0.92, rr);
  rho = mix(rho0, rho, inside);
  float ang = aSeed.y * 6.2832;
  vec4 mv = modelViewMatrix * vec4(x, rho * cos(ang), rho * sin(ang), 1.0);
  vSheath = inside;
  vA = smoothstep(0.0, 0.06, u) * (1.0 - smoothstep(0.9, 1.0, u));
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uPx * (1.1 + 0.9 * inside + 0.7 * fract(aSeed.x * 57.3));
}`;
const FLOW_FRAG = /* glsl */ `
uniform float uGain; varying float vSheath, vA;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  vec3 col = mix(vec3(0.55, 0.7, 1.0) * 0.55, vec3(1.0, 0.82, 0.6) * 1.5, vSheath);   // hinter der Stoßfront: dichter, heißer
  gl_FragColor = vec4(col * vA * uGain * exp(-r * r * 3.0), 1.0);
  ${TONE}
}`;

function surface(thetaMax, rings, segs) {
  const a = [], idx = [];
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= segs; j++) a.push((i / rings) ** 0.85 * thetaMax, (j / segs) * Math.PI * 2);
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) { const p = i * (segs + 1) + j, q = p + segs + 1; idx.push(p, q, p + 1, q, q + 1, p + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((a.length / 2) * 3), 3));
  g.setAttribute('aSurf', new THREE.BufferAttribute(new Float32Array(a), 2));
  g.setIndex(idx);
  return g;
}

/**
 * Feldlinien als Linienstücke in GSM-Koordinaten [Erdradien]: x zur Sonne, z nahe der Dipolachse.
 * r0, alpha: Magnetopause; tilt: Neigung der Dipolachse zur Sonne hin [rad]; open: Anteil offener Linien 0…1 (wächst bei südlichem Bz).
 */
function fieldLines(r0, alpha, tilt, open, detail) {
  const pos = [], al = [];
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  const put = (x, y, z, a) => { pos.push(x * ct + z * st, y, -x * st + z * ct); al.push(a); };   // SM → GSM
  const seg = (p, q, a, b) => { put(p[0], p[1], p[2], a); put(q[0], q[1], q[2], b); };
  // geschlossene Linien: Dipol r = L·cos²λ, im Schweif gestreckt
  const meridians = detail === 0 ? [0, 90, 180, 270] : detail === 1 ? [0, 45, 90, 135, 180, 225, 270, 315] : [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
  for (const deg of meridians) {
    const phi = (deg * Math.PI) / 180, cp = Math.cos(phi), sp = Math.sin(phi);
    // äußerste geschlossene Schale in dieser Richtung: knapp innerhalb der Magnetopause (Tagseite), höchstens 10 Erdradien (Nachtseite)
    const day = Math.max(0, cp), mp = magnetopauseR(Math.acos(Math.max(-0.2, cp)), r0, alpha);
    const lMax = Math.min(mp * 0.93, 7.5 + 3.5 * day);
    const shells = detail === 0 ? [0.45, 0.72, 1] : [0.3, 0.5, 0.72, 0.9, 1];
    for (const f of shells) {
      const L = Math.max(1.6, lMax * f), lam0 = Math.acos(Math.sqrt(1 / L)), n = 36;
      // Streckung zum Schweif: nur die äußeren Schalen der Nachtseite
      const stretch = 1 + 2.2 * Math.max(0, -cp) ** 1.5 * smooth(4, 10, L);
      let prev = null;
      for (let i = 0; i <= n; i++) {
        const lam = -lam0 + (2 * lam0 * i) / n, r = L * Math.cos(lam) ** 2;
        let x = r * Math.cos(lam) * cp, y = r * Math.cos(lam) * sp; const z = r * Math.sin(lam);
        if (x < 0) x *= 1 + (stretch - 1) * smooth(1.5, L * 0.8, r);
        const p = [x, y, z * (1 - 0.12 * (stretch - 1) * smooth(2, L, r))];
        if (prev) seg(prev, p, 0.5 + 0.5 * f, 0.5 + 0.5 * f);
        prev = p;
      }
    }
  }
  // offene Linien aus den Polkappen in die Schweiflappen (Bézier-Kurven)
  const cap = ((13 + 9 * open) * Math.PI) / 180;      // Rand der Polkappe: Poldistanz
  const feet = detail === 0 ? [180, 120, 240] : [180, 135, 225, 90, 270, 45, 315];
  for (const hemi of [1, -1]) for (const deg of feet) {
    const phi = (deg * Math.PI) / 180, cp = Math.cos(phi), sp = Math.sin(phi);
    const foot = [Math.sin(cap) * cp, Math.sin(cap) * sp, hemi * Math.cos(cap)];
    const up = [foot[0] * 4.5, foot[1] * 4.5, foot[2] * 4.5];
    const side = sp * (6 + 5 * Math.abs(sp)), high = hemi * (7 + 5 * Math.abs(cp) + 3 * open);
    const mid = [-9 + 4 * cp, side, high], end = [-62, side * 1.5, high * 1.2];
    let prev = null; const n = 28;
    for (let i = 0; i <= n; i++) {
      const u = i / n, a = (1 - u) ** 3, b = 3 * (1 - u) ** 2 * u, c = 3 * (1 - u) * u * u, d = u ** 3;
      const p = [a * foot[0] + b * up[0] + c * mid[0] + d * end[0], a * foot[1] + b * up[1] + c * mid[1] + d * end[1], a * foot[2] + b * up[2] + c * mid[2] + d * end[2]];
      if (prev) seg(prev, p, 0.42 * (1 - ((i - 1) / n) ** 2), 0.42 * (1 - u * u));
      prev = p;
    }
  }
  return { pos: new Float32Array(pos), alpha: new Float32Array(al) };
}

export function createMagnetosphereLayer({ hub, engine, t, getLanguage }) {
  const detail = byTier(engine, 0, 1, 2), DOTS = byTier(engine, 900, 2200, 3600);
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Vector3(), v = new THREE.Vector3(), basis = new THREE.Matrix4();
  let cosmos = null, group = null, mp = null, bs = null, lines = null, flow = null, geo = null, labels = [], built = { r0: 0, alpha: 0, tilt: 9, open: -1 }, phase = 0, state = null;

  const layer = {
    name: 'magnetosphere', enabled: true,
    /** Zuletzt gezeichneter Zustand (für die Anzeige): { r0, rbs, pdyn, tilt } */
    get state() { return state; },

    attach(c) {
      cosmos = c;
      group = new THREE.Group(); group.visible = false; group.matrixAutoUpdate = false;
      const surf = (kind, end, color) => {
        const m = new THREE.Mesh(surface(end, byTier(engine, 16, 26, 34), byTier(engine, 28, 44, 56)), glow({ vertexShader: SURF_VERT, fragmentShader: SURF_FRAG, side: THREE.DoubleSide, depthTest: true,
          uniforms: { uR0: { value: 10 }, uShape: { value: 0.58 }, uKind: { value: kind }, uEnd: { value: end }, uColor: { value: new THREE.Color(...color) }, uGain: { value: 0 } } }));
        m.frustumCulled = false; m.renderOrder = 4; return m;
      };
      mp = surf(0, 2.55, [0.35, 0.8, 1.0]);     // Magnetopause: bis θ ≈ 146° (Schweif)
      bs = surf(1, 2.15, [1.0, 0.72, 0.5]);     // Bugstoßwelle: bis θ ≈ 123°
      const lg = new THREE.BufferGeometry();
      lines = new THREE.LineSegments(lg, glow({ vertexShader: LINE_VERT, fragmentShader: LINE_FRAG, depthTest: true, uniforms: { uColor: { value: new THREE.Color(0.55, 0.85, 1.0) }, uGain: { value: 0 } } }));
      lines.frustumCulled = false; lines.renderOrder = 4;
      // geostationäre Bahn: gestrichelter Ring in der Äquatorebene der Erde (eigene Lage, dreht nicht mit dem Wind)
      const ring = [], ra = [];
      for (let i = 0; i < 120; i += 2) for (const j of [i, i + 1]) { const a = (j / 120) * Math.PI * 2; ring.push(Math.sin(a) * GEO, 0, Math.cos(a) * GEO); ra.push(1); }
      const gg = new THREE.BufferGeometry();
      gg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ring), 3)); gg.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(ra), 1));
      geo = new THREE.LineSegments(gg, glow({ vertexShader: LINE_VERT, fragmentShader: LINE_FRAG, depthTest: true, uniforms: { uColor: { value: new THREE.Color(1.0, 0.85, 0.55) }, uGain: { value: 0 } } }));
      geo.frustumCulled = false; geo.visible = false; geo.renderOrder = 4;
      const seed = new Float32Array(DOTS * 3); let s = 99;
      const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
      for (let i = 0; i < DOTS * 3; i++) seed[i] = rnd();
      const fg = new THREE.BufferGeometry();
      fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DOTS * 3), 3)); fg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
      flow = new THREE.Points(fg, glow({ vertexShader: FLOW_VERT, fragmentShader: FLOW_FRAG, depthTest: true,
        uniforms: { uFlow: { value: 0 }, uPx: { value: 1 }, uR0: { value: 10 }, uRbs: { value: 13 }, uEps: { value: 0.81 }, uXa: { value: 30 }, uXb: { value: -48 }, uRhoMax: { value: 34 }, uGain: { value: 0 } } }));
      flow.frustumCulled = false; flow.renderOrder = 4;
      group.add(mp, bs, lines, flow);
      c.scene.add(group, geo);
    },

    update(ctx) {
      labels.length = 0;
      const earth = cosmos.bodyFrame('earth'), sun = cosmos.bodyFrame('sun');
      const vis = layer.enabled ? band(lgTo(ctx, earth), 7.75, 8.15, 9.45, 9.85) : 0;
      const w = vis > 0.01 && earth && sun ? hub.windAt(ctx.time) : null;
      const ok = !!w && w.r0 !== null;
      group.visible = ok; geo.visible = vis > 0.01 && !!earth;
      if (geo.visible) { geo.position.copy(earth.position); geo.quaternion.copy(earth.quaternion); geo.scale.setScalar(earth.radius); geo.material.uniforms.uGain.value = vis * 0.4; }
      if (!ok) { state = null; return; }
      const scale = earth.radius;      // Szenen-Einheiten je Erdradius

      // Achsen: X dem Wind entgegen (Sonnenrichtung, um die Bahnbewegung der Erde verdreht), Z zur Dipolachse hin
      const e = ctx.pos.earth, s = ctx.pos.sun;
      const sx = s[0] - e[0], sy = s[1] - e[1], sz = s[2] - e[2], sl = Math.hypot(sx, sy, sz);
      // Bahnbewegung: senkrecht zur Sonnenrichtung in der Ekliptik, gegen den Uhrzeigersinn von Norden gesehen (≈ 29,8 km/s)
      const ax = sx / sl * w.v + (sy / sl) * 29.8, ay = sy / sl * w.v - (sx / sl) * 29.8, az = sz / sl * w.v;
      X.set(ax, az, -ay).normalize();
      bodyDir(GEOMAG_POLE.lat, GEOMAG_POLE.lon, M).applyQuaternion(earth.quaternion).normalize();
      Y.crossVectors(M, X).normalize(); Z.crossVectors(X, Y).normalize();
      const tilt = Math.asin(Math.max(-1, Math.min(1, M.dot(X))));
      basis.makeBasis(X, Y, Z).scale(v.set(scale, scale, scale)).setPosition(earth.position);
      group.matrix.copy(basis); group.matrixWorldNeedsUpdate = true;

      // Feldlinien nur neu bauen, wenn sich die Lage merklich geändert hat
      const open = Math.max(0, Math.min(1, -(w.bz ?? 0) / 20));
      if (Math.abs(built.r0 - w.r0) > 0.12 || Math.abs(built.tilt - tilt) > 0.02 || Math.abs(built.open - open) > 0.1 || Math.abs(built.alpha - w.alpha) > 0.03) {
        built = { r0: w.r0, alpha: w.alpha, tilt, open };
        const f = fieldLines(w.r0, w.alpha, tilt, open, detail);
        lines.geometry.setAttribute('position', new THREE.BufferAttribute(f.pos, 3)); lines.geometry.setAttribute('aAlpha', new THREE.BufferAttribute(f.alpha, 1));
      }
      const eps = 0.81;
      let u = mp.material.uniforms; u.uR0.value = w.r0; u.uShape.value = w.alpha; u.uGain.value = vis * 0.5;
      u = bs.material.uniforms; u.uR0.value = w.rbs; u.uShape.value = eps; u.uGain.value = vis * 0.36;
      lines.material.uniforms.uGain.value = vis * 0.34;
      // Teilchen: zeitgerafft (120- bis 360-fach), Tempo nach dem gemessenen Wind, Helligkeit nach der Dichte
      const rate = Math.min(360, Math.max(120, Math.abs(ctx.timeScale)));
      const fu = flow.material.uniforms;
      phase = (phase + (ctx.dt * rate * w.v * 1000) / R_E / (fu.uXa.value - fu.uXb.value)) % 1;
      fu.uFlow.value = phase; fu.uPx.value = ctx.px; fu.uR0.value = w.r0; fu.uRbs.value = w.rbs; fu.uEps.value = eps;
      fu.uGain.value = vis * 0.36 * Math.min(2.4, Math.max(0.6, Math.sqrt((w.n ?? 5) / 5)));
      state = { r0: w.r0, rbs: w.rbs, pdyn: w.pdyn, tilt: (tilt * 180) / Math.PI, insideGeo: w.r0 < GEO };

      if (vis > 0.6) {
        // Beschriftungen an der Flanke über dem Sonnenpunkt (dort ist auf dem Telefon Platz)
        const lang = getLanguage();
        const at = (r, theta) => sceneToEcl(v.copy(X).multiplyScalar(r * Math.cos(theta) * scale).addScaledVector(Z, r * Math.sin(theta) * scale).add(earth.position), ctx);
        labels.push({ name: `${t('liveBowShock')} · ${fmt(w.rbs, lang, 1)} ${t('liveRe')}`, p: at(bowShockR(1.15, w.rbs, eps), 1.15), prio: 2.2 });
        labels.push({ name: `${t('liveMagnetopause')} · ${fmt(w.r0, lang, 1)} ${t('liveRe')}`, p: at(magnetopauseR(-1.25, w.r0, w.alpha), -1.25), prio: 2.1 });
        if (ctx.lg < 8.9) labels.push({ name: t('liveGeoOrbit'), p: sceneToEcl(v.set(0, 0, -GEO).applyQuaternion(earth.quaternion).multiplyScalar(scale).add(earth.position), ctx), prio: 3.4 });
      }
    },

    labels(l) { for (const x of labels) l.push(x.name, x.p, null, x.prio); },
    dispose() { cosmos.scene.remove(group, geo); },
  };
  return layer;
}
