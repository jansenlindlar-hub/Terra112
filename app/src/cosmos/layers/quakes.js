// Ebene "Erdbeben": die Beben des letzten Tages als Pulse auf der Erde.
//
// Gemessen:   Ort, Zeit, Magnitude, Tiefe (USGS). Es sind die Beben ab Magnitude 4,5 der letzten 24 Stunden.
// Darstellung: Punktgröße nach Magnitude, Leuchtkraft nach Alter (frische Beben hell, nach einem Tag verblasst),
//             ringförmige Pulse als Zeichen – keine Ausbreitung der Erdbebenwellen.
// Im Archiv Mai 2024 gibt es keine Beben: sie sind dort nicht belegt.

import { THREE, TONE, bodyDir, sceneToEcl, band, lgTo, glow, fmt } from './common.js';

const MAX = 160;

const VERT = /* glsl */ `
attribute vec3 aQuake;      // x: Magnitude, y: Frische 0…1, z: Zufallsphase
uniform float uPx, uTime;
varying float vFresh, vPhase, vFace, vMag;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vFace = smoothstep(0.02, 0.3, dot(normalize(mat3(modelViewMatrix) * position), normalize(-mv.xyz)));
  vFresh = aQuake.y; vMag = aQuake.x; vPhase = fract(uTime * (0.22 + 0.25 * aQuake.y) + aQuake.z);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uPx * clamp(8.0 + (aQuake.x - 4.5) * 9.0, 7.0, 44.0);
}`;
const FRAG = /* glsl */ `
uniform float uGain; varying float vFresh, vPhase, vFace, vMag;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float core = exp(-r * r * 30.0);
  float ring = smoothstep(0.1, 0.0, abs(r - vPhase)) * (1.0 - vPhase) * step(r, 1.0);
  vec3 col = mix(vec3(1.0, 0.72, 0.3), vec3(1.0, 0.32, 0.18), smoothstep(5.0, 7.0, vMag));
  float a = (core * 1.6 + ring * (0.5 + 0.9 * vFresh)) * (0.3 + 0.7 * vFresh) * vFace;
  gl_FragColor = vec4(col * a * uGain, 1.0);
  ${TONE}
}`;

/** Punktwolke für die Pulse (Einheitskugel; y = Nordpol, z = 0° Länge) – im Kosmos und auf dem Orbit-Globus benutzt. */
export function makeQuakePoints() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3)); g.setAttribute('aQuake', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3)); g.setDrawRange(0, 0);
  const points = new THREE.Points(g, glow({ vertexShader: VERT, fragmentShader: FRAG, depthTest: true, uniforms: { uPx: { value: 1 }, uTime: { value: 0 }, uGain: { value: 0 } } }));
  points.frustumCulled = false; points.visible = false;
  return points;
}

/** Beben eintragen, die zum Zeitpunkt time höchstens 30 Stunden zurückliegen (und nicht in dessen Zukunft). → die gezeigten Beben */
export function fillQuakePoints(points, list, time) {
  const v = new THREE.Vector3();
  const quakes = (list || []).filter((k) => k.t <= time + 60000 && time - k.t < 30 * 3600000).slice(0, MAX);
  const pos = points.geometry.attributes.position, a = points.geometry.attributes.aQuake;
  quakes.forEach((k, i) => {
    bodyDir(k.lat, k.lon, v).multiplyScalar(1.004);
    pos.setXYZ(i, v.x, v.y, v.z);
    a.setXYZ(i, k.mag, Math.exp(-(time - k.t) / (8 * 3600000)), (i * 0.6180339) % 1);
  });
  pos.needsUpdate = a.needsUpdate = true; points.geometry.setDrawRange(0, quakes.length);
  return quakes;
}

export function createQuakeLayer({ hub, t, getLanguage }) {
  const v = new THREE.Vector3(), q = new THREE.Quaternion();
  let cosmos = null, points = null, labels = [], version = -1, quakes = [], clock = 0;

  const layer = {
    name: 'quakes', enabled: true,

    attach(c) {
      cosmos = c;
      points = makeQuakePoints(); points.renderOrder = 7;
      c.scene.add(points);
    },

    update(ctx) {
      labels.length = 0; clock += ctx.dt;
      const earth = cosmos.bodyFrame('earth'), list = hub.active.quakes?.list, time = ctx.time;
      const vis = layer.enabled ? band(lgTo(ctx, earth), 6.9, 7.2, 8.4, 8.8) : 0;
      // Beben zeigen, die zur Kosmos-Uhr höchstens 30 Stunden zurückliegen (und nicht in deren Zukunft)
      if (version !== hub.version || Math.abs(time - (layer._at || 0)) > 120000) { version = hub.version; layer._at = time; quakes = fillQuakePoints(points, list, time); }
      points.visible = vis > 0.01 && !!earth && quakes.length > 0;
      if (!points.visible) return;
      points.position.copy(earth.position); points.quaternion.copy(earth.quaternion); points.scale.setScalar(earth.radius);
      const u = points.material.uniforms; u.uPx.value = ctx.px; u.uTime.value = clock; u.uGain.value = vis * 1.5;
      if (vis > 0.5) {
        // die zwei stärksten Beben auf der sichtbaren Seite benennen
        const cam = v.copy(ctx.camera.position).sub(earth.position).normalize().applyQuaternion(q.copy(earth.quaternion).invert()), lang = getLanguage();
        const seen = quakes.filter((k) => bodyDir(k.lat, k.lon, new THREE.Vector3()).dot(cam) > 0.3).sort((a, b) => b.mag - a.mag).slice(0, 2);
        seen.forEach((k, i) => {
          const hours = Math.max(0, (time - k.t) / 3600000), ago = hours < 1 ? t('liveAgoMin', { n: Math.max(1, Math.round(hours * 60)) }) : t('liveAgoHours', { n: Math.round(hours) });
          labels.push({ name: `M ${fmt(k.mag, lang, 1)} · ${k.place.replace(/^\d+ km [A-Z]+ of /, '')} · ${ago}`, p: sceneToEcl(bodyDir(k.lat, k.lon, new THREE.Vector3()).multiplyScalar(earth.radius * 1.01).applyQuaternion(earth.quaternion).add(earth.position), ctx), prio: 2.7 + i * 0.1 });
        });
      }
    },

    labels(l) { for (const x of labels) l.push(x.name, x.p, null, x.prio); },
    dispose() { cosmos.scene.remove(points); },
  };
  return layer;
}
