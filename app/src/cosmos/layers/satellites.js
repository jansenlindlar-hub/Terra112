// Ebene "Raumstationen": ISS und Tiangong an ihrem Ort, mit Bahnspur.
//
// Gemessen:   die Bahnelemente (US Space Force, verteilt über CelesTrak) – sie beschreiben die Bahn zum Zeitpunkt
//             ihrer Epoche.
// Gerechnet:  der Ort jetzt, mit dem Standardverfahren SGP4 (satellite.js). Am Tag der Elemente auf rund einen
//             Kilometer genau; mit jedem Tag wächst der Fehler, und die ISS hebt ihre Bahn immer wieder an. Sind die
//             Elemente älter als 14 Tage (oder liegt die Kosmos-Uhr so weit von ihnen weg), zeigt TERRA nichts –
//             darum gibt es im Archiv Mai 2024 keine ISS.
// Maßstab:    Flughöhe maßstäblich (rund 420 km = 6,6 % des Erdradius). Die Station selbst wäre viel kleiner als
//             ein Bildpunkt – der Lichtpunkt ist ein Zeichen, kein Abbild.

import { THREE, TONE, sceneToEcl, band, lgTo, glow, fmt } from './common.js';
import { makeSatrec, positionAt, siderealAt, periodOf, MAX_AGE } from '../../live/orbit.js';

const TRACK = 120, MAX = 4;

const DOT_VERT = /* glsl */ `
uniform float uPx;
void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = 9.0 * uPx; }`;
const DOT_FRAG = /* glsl */ `
uniform float uGain;
void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float a = exp(-r * r * 9.0) * 2.2 + exp(-r * 3.0) * 0.25;
  gl_FragColor = vec4(vec3(1.0, 0.95, 0.85) * a * uGain * smoothstep(1.0, 0.8, r), 1.0); ${TONE} }`;
const LINE_VERT = /* glsl */ `
attribute float aAlpha; varying float vA;
void main() { vA = aAlpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const LINE_FRAG = /* glsl */ `
uniform float uGain; varying float vA;
void main() { gl_FragColor = vec4(vec3(0.75, 0.88, 1.0) * vA * uGain, 1.0); ${TONE} }`;

export function createSatelliteLayer({ hub, t, getLanguage }) {
  const p = [0, 0, 0], v = new THREE.Vector3(), q = new THREE.Quaternion(), yAxis = new THREE.Vector3(0, 1, 0);
  let cosmos = null, dots = null, track = null, labels = [], sats = [], version = -1, trackAt = -1e18, status = null;

  const layer = {
    name: 'satellites', enabled: true,
    /** Für die Anzeige: { shown: [{ name, lat, lon, alt }], stale: bool, epoch } */
    get status() { return status; },

    attach(c) {
      cosmos = c;
      const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3)); dg.setDrawRange(0, 0);
      dots = new THREE.Points(dg, glow({ vertexShader: DOT_VERT, fragmentShader: DOT_FRAG, depthTest: true, uniforms: { uPx: { value: 1 }, uGain: { value: 0 } } }));
      const tg = new THREE.BufferGeometry();
      tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * TRACK * 2 * 3), 3)); tg.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(MAX * TRACK * 2), 1)); tg.setDrawRange(0, 0);
      track = new THREE.LineSegments(tg, glow({ vertexShader: LINE_VERT, fragmentShader: LINE_FRAG, depthTest: true, uniforms: { uGain: { value: 0 } } }));
      for (const o of [dots, track]) { o.frustumCulled = false; o.visible = false; o.renderOrder = 8; c.scene.add(o); }
    },

    update(ctx) {
      labels.length = 0;
      const earth = cosmos.bodyFrame('earth'), list = hub.active.sats?.list;
      const vis = layer.enabled ? band(lgTo(ctx, earth), 6.9, 7.2, 8.3, 8.7) : 0;
      if (version !== hub.version) { // Bahnelemente rechenfertig machen
        version = hub.version; trackAt = -1e18;
        sats = (list || []).slice(0, MAX).map((s) => ({ s, rec: makeSatrec(s) })).filter((x) => x.rec);
      }
      const time = ctx.time, usable = sats.filter((x) => Math.abs(time - x.s.epoch) < MAX_AGE);
      status = list ? { shown: [], stale: sats.length > 0 && !usable.length, epoch: sats[0]?.s.epoch ?? null, source: hub.active.sats.meta.source, live: !!hub.active.sats.meta.live } : null;
      dots.visible = track.visible = vis > 0.01 && !!earth && usable.length > 0;
      if (!usable.length || !earth) return;
      const gmst = siderealAt(time), lang = getLanguage();
      const pos = dots.geometry.attributes.position;
      // Ort jetzt: erdfest (x 0° Länge, y 90° Ost, z Nord) → Körpersystem des Kosmos (y Nord, z 0° Länge, x 90° Ost)
      usable.forEach((x, i) => {
        const g = positionAt(x.rec, time, p);
        if (!g) { pos.setXYZ(i, 0, 0, 0); return; }
        pos.setXYZ(i, p[1], p[2], p[0]);
        status.shown.push({ name: x.s.label[lang] || x.s.name, lat: g.lat, lon: g.lon, alt: g.alt });
        if (vis > 0.5) labels.push({ name: `${x.s.label[lang] || x.s.name} · ${fmt(Math.round(g.alt), lang)} km`, p: sceneToEcl(v.set(p[1], p[2], p[0]).multiplyScalar(earth.radius).applyQuaternion(earth.quaternion).add(earth.position), ctx), prio: 1.8 + i * 0.1 });
      });
      pos.needsUpdate = true; dots.geometry.setDrawRange(0, usable.length);
      if (!dots.visible) return;
      dots.position.copy(earth.position); dots.quaternion.copy(earth.quaternion); dots.scale.setScalar(earth.radius);
      dots.material.uniforms.uPx.value = ctx.px; dots.material.uniforms.uGain.value = vis * 1.6;

      // Bahnspur: ein Umlauf, im Raum feststehend (die Erde dreht sich darunter weg). Neu rechnen, wenn die Uhr weitergelaufen ist.
      if (Math.abs(time - trackAt) > 60000) {
        trackAt = time;
        const tp = track.geometry.attributes.position, ta = track.geometry.attributes.aAlpha;
        let k = 0;
        for (const x of usable) {
          const period = periodOf(x.rec);
          let prev = null;
          for (let i = 0; i <= TRACK; i++) {
            // von einem halben Umlauf zurück bis einen halben voraus; "eingefroren" bei Sternzeit 0 = Raumrichtungen
            const ok = positionAt(x.rec, time + (i / TRACK - 0.5) * period, p, 0);
            const cur = ok ? [p[1], p[2], p[0]] : null;
            if (prev && cur) {
              const a0 = 1 - Math.abs((i - 1) / TRACK - 0.5) * 1.7, a1 = 1 - Math.abs(i / TRACK - 0.5) * 1.7;
              tp.setXYZ(k, prev[0], prev[1], prev[2]); ta.setX(k++, Math.max(0.08, a0)); tp.setXYZ(k, cur[0], cur[1], cur[2]); ta.setX(k++, Math.max(0.08, a1));
            }
            prev = cur;
          }
        }
        tp.needsUpdate = ta.needsUpdate = true; track.geometry.setDrawRange(0, k);
      }
      // Raumfest → erdfest: Drehung um die Polachse um die Sternzeit, dann die Lage der Erde
      track.position.copy(earth.position); track.quaternion.copy(earth.quaternion).multiply(q.setFromAxisAngle(yAxis, -gmst)); track.scale.setScalar(earth.radius);
      track.material.uniforms.uGain.value = vis * 0.5;
      void t;
    },

    labels(l) { for (const x of labels) l.push(x.name, x.p, null, x.prio); },
    dispose() { cosmos.scene.remove(dots, track); },
  };
  return layer;
}
