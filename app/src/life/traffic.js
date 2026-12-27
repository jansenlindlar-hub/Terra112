// Verkehr – die Stadt bewegt sich. Fahrzeuge fahren auf den echten Straßen aus den Kartendaten
// (richtige Fahrbahnseite je nach Land), halten Abstand zum Vordermann, warten an roten Ampeln,
// bremsen für Fußgänger (mit Bremslicht), parken am Bordstein und werfen nachts Scheinwerferlicht
// auf den Asphalt. Trams rollen als Gliederzug über die Gleise, die in den Daten stehen.
// Acht geformte Fahrzeugtypen (vehicles.js), je Typ und Detailstufe eine instanzierte Geometrie:
// wenige Zeichenaufrufe, egal wie voll die Straße ist.
//
// Echt sind Straßen, Gleise und Fahrtrichtungen. Der Verkehr selbst ist erfunden – keine Zählung,
// kein Fahrplan (das System kennt nur "Fahrspuren"; echte Fahrpläne könnten sie später speisen).

import * as THREE from '../../vendor/three.min.js';
import { atmo, ATMO_GLSL } from '../render/atmosphere.js';
import { createPaintMaterial } from '../render/materials.js';
import { hash2 } from '../core/math.js';
import { bus } from '../core/events.js';
import { drivesLeft } from '../data/build/common.js';
import { regionOf } from '../data/build/styles.js';
import { VEHICLES, vehicleGeometry, VEHICLE_VERTEX_PARS, VEHICLE_VERTEX_BEGIN, VEHICLE_FRAGMENT_PARS, VEHICLE_COLOR } from './vehicles.js';

export { drivesLeft };

const SPEED = [8.5, 10.5, 12.5, 13.5, 20, 27, 9.5]; // m/s je Klasse (Wohnstraße … Autobahn, Tram)
const LANE_TRAM = 6, LANE_WALK = 7;
// Lackfarben nach Häufigkeit auf der Straße: viel Weiß, Schwarz, Grau, Silber
const PAINT = ['#e6e7e8', '#e6e7e8', '#0d0e10', '#0d0e10', '#7d8186', '#7d8186', '#b9bcc0', '#b9bcc0', '#1d2a44', '#5b1512', '#2c3a31', '#a59a86', '#3f4854', '#8a1a14', '#c7a11c', '#27527a'];
// Typen nach Index in VEHICLES: 0 Kleinwagen · 1 Limousine · 2 Kombi · 3 SUV · 4 Transporter · 5 Lkw · 6 Bus · 7 Tram
const MIX_LOCAL = [26, 22, 18, 24, 8, 2, 0], MIX_MAIN = [20, 22, 16, 22, 10, 6, 4], MIX_PARKED = [28, 24, 18, 24, 6, 0, 0];
const LIVERY = { ce: '#0d3f8a', fr: '#157a5a', uk: '#a3120f', med: '#c9651a', nordic: '#1f4e8c', ee: '#b01f1a', na: '#c9ccd0', latam: '#c2301c', mena: '#c9ccd0', ssa: '#1f7a3f', sa: '#b3271e', ea: '#2f7a4a', sea: '#2a62a8', oce: '#d8a41a' };
const NEAR = 75, NEAR_OUT = 90;           // Meter: innerhalb die genaue Geometrie (mit Hysterese)
const TRAM_MODULES = 3, TRAM_PITCH = 8.95;

function pickType(mix, r) {
  let total = 0; for (const w of mix) total += w;
  let x = r * total;
  for (let i = 0; i < mix.length; i++) { x -= mix[i]; if (x < 0) return i; }
  return 0;
}

const BEAM_VERT = /* glsl */ `
varying vec2 vUv; varying vec3 vW;
void main() { vUv = uv; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const BEAM_FRAG = /* glsl */ `
varying vec2 vUv; varying vec3 vW;
#define TERRA_SCHNITT
${ATMO_GLSL}
void main() {
  // (Basis begrenzt: an Kanten kann vUv.y knapp über 1 liegen – pow einer negativen Zahl gäbe NaN und damit grelle Flecken)
  float a = pow(clamp(1.0 - vUv.y, 0.0, 1.0), 1.6) * (1.0 - smoothstep(0.15, 1.0, abs(vUv.x))) * smoothstep(0.0, 0.08, vUv.y);
  vec3 c = vec3(1.0, 0.93, 0.8) * a * uNight * (0.32 + 0.4 * uWet);
  gl_FragColor = vec4(terraAtmosphere(c, vW) - terraAtmosphere(vec3(0.0), vW), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
// Weicher Schatten unter jedem Fahrzeug: setzt es auf die Straße, auch ohne Schattenkarte
const BLOB_FRAG = /* glsl */ `
varying vec2 vUv; varying vec3 vW;
#define TERRA_SCHNITT
${ATMO_GLSL}
void main() {
  vec2 q = abs(vUv);
  float a = (1.0 - smoothstep(0.55, 1.0, q.x)) * (1.0 - smoothstep(0.7, 1.0, q.y));
  float far = 1.0 - smoothstep(120.0, 260.0, length(vW - cameraPosition));
  gl_FragColor = vec4(vec3(0.0), a * 0.46 * far * (1.0 - uNight * 0.5));
}`;

export class Traffic {
  constructor({ scene, world, engine }) {
    this.scene = scene; this.world = world; this.engine = engine;
    this.lanes = [];           // { pts, cum, len, cls, oneway, width, bridge, stops }
    this.cars = [];            // fahrende Fahrzeuge (Tram: ein Eintrag je Wagenteil)
    this.parkedList = [];      // geparkte: { x, y, z, yaw, type, color }
    this.count = 0;
    this._version = -1;
    this._parkAt = { x: 1e9, z: 1e9 };
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(0, 0, 0, 'YXZ');
    this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this._c = new THREE.Color();
    this._pt = { x: 0, z: 0, ux: 0, uz: 1 };
    this.types = null; this.beams = null; this.blobs = null;
    this.paint = PAINT.map((h) => new THREE.Color(h));
    bus.on('world:enter', () => this.reset());
    bus.on('world:reanchor', () => this.reset());
    this.setCount(engine.tier.cars || 0);
  }

  _dispose() {
    for (const t of this.types || []) for (const m of [t.near, t.far]) { this.scene.remove(m); m.geometry.dispose(); m.material.dispose(); m.dispose?.(); }
    for (const m of [this.beams, this.blobs]) if (m) { this.scene.remove(m); m.geometry.dispose(); m.material.dispose(); m.dispose?.(); }
    this.types = null; this.beams = this.blobs = null;
  }

  setCount(n) {
    this._dispose();
    this.count = n; this.cars.length = 0; this.parkedList.length = 0;
    if (!n) return;
    const shadows = this.engine.tier.shadows > 0;
    this.trams = n >= 80 ? 4 : n >= 30 ? 2 : 0;
    const cap = n * 3 + this.trams * TRAM_MODULES + 8;
    const material = () => createPaintMaterial({
      key: 'vehicle', skyOcc: true, vertexPars: VEHICLE_VERTEX_PARS, vertexBegin: VEHICLE_VERTEX_BEGIN, fragmentPars: VEHICLE_FRAGMENT_PARS, fragmentColor: VEHICLE_COLOR,
    });
    const mesh = (geometry, castShadow) => {
      // jede Instanz-Gruppe braucht ihr eigenes aDrive; Positionen usw. werden geteilt
      const g = new THREE.BufferGeometry();
      for (const name of ['position', 'normal', 'aPart', 'aWheel']) g.setAttribute(name, geometry.getAttribute(name));
      g.boundingSphere = geometry.boundingSphere;
      const drive = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2);
      drive.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('aDrive', drive);
      const m = new THREE.InstancedMesh(g, material(), cap);
      m.frustumCulled = false; m.count = 0; m.visible = false;
      m.castShadow = castShadow; m.receiveShadow = shadows;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.setColorAt(0, this._c.set('#fff'));
      m.userData.drive = drive;
      this.scene.add(m);
      return m;
    };
    this.types = VEHICLES.map((spec) => ({ spec, near: mesh(vehicleGeometry(spec, true), shadows), far: mesh(vehicleGeometry(spec, false), false), nNear: 0, nFar: 0 }));

    const plane = new THREE.BufferGeometry();
    plane.setAttribute('position', new THREE.Float32BufferAttribute([-3.4, 0.13, 2.1, 3.4, 0.13, 2.1, 5.2, 0.13, 19, -5.2, 0.13, 19], 3));
    plane.setAttribute('uv', new THREE.Float32BufferAttribute([-1, 0, 1, 0, 1, 1, -1, 1], 2));
    plane.setIndex([0, 2, 1, 0, 3, 2]);
    this.beams = new THREE.InstancedMesh(plane, new THREE.ShaderMaterial({
      vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, uniforms: atmo, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -10,
    }), n + 4);
    this.beams.frustumCulled = false; this.beams.count = 0; this.beams.renderOrder = 4;
    this.scene.add(this.beams);

    const blob = new THREE.BufferGeometry();
    blob.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0.04, -1, 1, 0.04, -1, 1, 0.04, 1, -1, 0.04, 1], 3));
    blob.setAttribute('uv', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2));
    blob.setIndex([0, 2, 1, 0, 3, 2]);
    this.blobs = new THREE.InstancedMesh(blob, new THREE.ShaderMaterial({
      vertexShader: BEAM_VERT, fragmentShader: BLOB_FRAG, uniforms: atmo, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8,
    }), cap);
    this.blobs.frustumCulled = false; this.blobs.count = 0; this.blobs.renderOrder = 3;
    this.scene.add(this.blobs);

    for (let i = 0; i < n; i++) this.cars.push(this._blank());
    // Trams: ein führender Wagenteil und seine Anhänger
    for (let t = 0; t < this.trams; t++) {
      const lead = this._blank(); lead.tram = true; lead.type = 7;
      this.cars.push(lead);
      for (let k = 1; k < TRAM_MODULES; k++) { const f = this._blank(); f.tram = true; f.type = 7; f.lead = lead; f.back = k * TRAM_PITCH; this.cars.push(f); }
    }
  }

  _blank() { return { lane: -1, s: 0, dir: 1, speed: 0, v: 0, seg: 0, grow: 0, type: 0, color: 0, x: 0, y: 0, z: 0, hx: 0, hz: 1, roll: 0, brake: 0, near: false, tram: false, lead: null, back: 0, on: false }; }

  reset() {
    this.lanes.length = 0; this._version = -1; this._parkAt.x = 1e9; this.parkedList.length = 0;
    for (const c of this.cars) { c.lane = -1; c.on = false; }
    for (const t of this.types || []) { t.near.count = t.far.count = 0; t.near.visible = t.far.visible = false; }
    if (this.beams) { this.beams.count = 0; this.blobs.count = 0; }
  }

  _collect() {
    const tiles = this.world.tiles;
    this._version = tiles.roadsVersion;
    this.lanes.length = 0;
    const sig = [];
    for (const rec of tiles.near.values()) {
      const r = rec.roads;
      if (!r) continue;
      for (let i = 0; i < r.idx.length; i += 5) {
        const start = r.idx[i], count = r.idx[i + 1];
        const pts = new Float32Array(count * 2), cum = new Float32Array(count);
        for (let k = 0; k < count; k++) {
          pts[k * 2] = r.pts[(start + k) * 2] + r.ox; pts[k * 2 + 1] = r.pts[(start + k) * 2 + 1] + r.oz;
          if (k) cum[k] = cum[k - 1] + Math.hypot(pts[k * 2] - pts[k * 2 - 2], pts[k * 2 + 1] - pts[k * 2 - 1]);
        }
        this.lanes.push({ pts, cum, len: cum[count - 1], cls: r.idx[i + 2], oneway: r.idx[i + 3] & 1, bridge: (r.idx[i + 3] & 2) !== 0, width: r.idx[i + 4] / 10, stops: [] });
      }
      if (r.sig) for (let i = 0; i < r.sig.length; i += 5) sig.push(r.sig[i] + r.ox, r.sig[i + 1] + r.oz, r.sig[i + 2], r.sig[i + 3], r.sig[i + 4]);
    }
    // Ampel-Haltepunkte den Fahrspuren zuordnen: nah an der Spur und in deren Richtung
    for (let q = 0; q < sig.length; q += 5) {
      const sx = sig[q], sz = sig[q + 1], dx = sig[q + 2], dz = sig[q + 3];
      for (const lane of this.lanes) {
        if (lane.cls === LANE_TRAM || lane.cls === LANE_WALK) continue;
        const p = lane.pts, reach = lane.width / 2 + 1.5;
        for (let k = 0; k + 3 < p.length; k += 2) {
          const ex = p[k + 2] - p[k], ez = p[k + 3] - p[k + 1], l2 = ex * ex + ez * ez;
          if (l2 < 0.01) continue;
          const t = ((sx - p[k]) * ex + (sz - p[k + 1]) * ez) / l2;
          if (t < 0 || t > 1) continue;
          if (Math.hypot(sx - p[k] - ex * t, sz - p[k + 1] - ez * t) > reach) continue;
          const l = Math.sqrt(l2), along = (ex * dx + ez * dz) / l;
          if (Math.abs(along) < 0.75) continue;
          lane.stops.push({ s: lane.cum[k / 2] + l * t, dir: along > 0 ? 1 : -1, phase: sig[q + 4] });
          break;
        }
      }
    }
    for (const c of this.cars) { c.lane = -1; c.on = false; }
    this._parkAt.x = 1e9;
  }

  /** Punkt und Richtung auf einer Fahrspur bei Bogenlänge s; hint = letzter Abschnitt des Fahrzeugs. */
  _lanePoint(lane, s, c) {
    const cum = lane.cum, last = cum.length - 2;
    let i = Math.min(last, Math.max(0, c.seg));
    while (i < last && s > cum[i + 1]) i++;
    while (i > 0 && s < cum[i]) i--;
    c.seg = i;
    const l = cum[i + 1] - cum[i] || 1, t = (s - cum[i]) / l, p = lane.pts, o = this._pt;
    o.ux = (p[i * 2 + 2] - p[i * 2]) / l; o.uz = (p[i * 2 + 3] - p[i * 2 + 1]) / l;
    o.x = p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * t; o.z = p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * t;
    return o;
  }

  _ground(lane, x, z) {
    const g = this.world.ground(x, z);
    if (!lane.bridge) return g;
    const d = this.world.collision.deckAt(x, z, g + 16);
    return d > g ? d : g;
  }

  _spawn(c, px, pz, anywhere) {
    const L = this.lanes;
    if (!L.length) return;
    for (let tries = 0; tries < 14; tries++) {
      const li = (Math.random() * L.length) | 0, lane = L[li];
      if (lane.cls === LANE_WALK || (lane.cls === LANE_TRAM) !== c.tram || lane.len < (c.tram ? 60 : 30)) continue;
      const s = Math.random() * lane.len;
      c.seg = 0;
      const pt = this._lanePoint(lane, s, c), d = Math.hypot(pt.x - px, pt.z - pz);
      // nicht direkt vor der Nase auftauchen, aber in Sichtweite bleiben
      if (d > 420 || (!anywhere && d < 70)) continue;
      c.lane = li; c.s = s;
      c.dir = lane.oneway ? 1 : Math.random() < 0.5 ? 1 : -1;
      // nicht in ein anderes Fahrzeug hinein
      let clash = false;
      for (const o of this.cars) if (o !== c && o.lane === li && o.dir === c.dir && Math.abs(o.s - s) < 14) { clash = true; break; }
      if (clash) { c.lane = -1; continue; }
      if (!c.tram) c.type = pickType(lane.cls >= 1 ? MIX_MAIN : MIX_LOCAL, Math.random());
      const slow = c.type === 5 || c.type === 6 ? 0.82 : 1;
      c.speed = SPEED[lane.cls] * (0.78 + Math.random() * 0.34) * slow;
      // nicht im Bremsweg vor einer Ampel auftauchen (der Wagen käme bei Rot nicht mehr zum Stehen)
      let tooClose = false;
      for (const st of lane.stops) { if (st.dir !== c.dir) continue; const ahead = (st.s - s) * c.dir; if (ahead > -4 && ahead < 16 + c.speed * c.speed * 0.22) { tooClose = true; break; } }
      if (tooClose) { c.lane = -1; continue; }
      c.v = c.speed; c.grow = 0; c.color = (Math.random() * PAINT.length) | 0; c.roll = Math.random() * 6;
      c.hx = pt.ux * c.dir; c.hz = pt.uz * c.dir; c.x = pt.x; c.z = pt.z; c.on = true; c.brake = 0;
      return;
    }
    c.lane = -1;
  }

  _park(px, pz) {
    this._parkAt.x = px; this._parkAt.z = pz;
    const left = this.left ? -1 : 1, max = this.count * 2, list = this.parkedList;
    list.length = 0;
    for (let li = 0; li < this.lanes.length && list.length < max; li++) {
      const lane = this.lanes[li];
      if (lane.cls !== 0 || lane.len < 60 || lane.bridge) continue;
      const pts = lane.pts;
      if (Math.hypot(pts[0] - px, pts[1] - pz) > 380 && Math.hypot(pts[pts.length - 2] - px, pts[pts.length - 1] - pz) > 380) continue;
      for (let k = 2; k < pts.length - 2 && list.length < max; k += 2) {
        const h = hash2(Math.round(pts[k] * 3), Math.round(pts[k + 1] * 3));
        if (h > 0.34) continue;
        const dx = pts[k + 2] - pts[k], dz = pts[k + 3] - pts[k + 1], l = Math.hypot(dx, dz) || 1;
        // am Bordstein: in Fahrtrichtung der jeweiligen Straßenseite, eine halbe Wagenbreite vom Rand
        const side = h < 0.17 ? 1 : -1, type = pickType(MIX_PARKED, (h * 97) % 1);
        const off = (lane.width / 2 - VEHICLES[type].W / 2 - 0.12) * side * left;
        const x = pts[k] - (dz / l) * off, z = pts[k + 1] + (dx / l) * off;
        // nicht in die Kreuzung und nicht ineinander: Abstand zu den Enden der Spur und zu den schon geparkten Wagen
        const along = lane.cum[k / 2];
        if (along < 9 || along > lane.len - 9 || list.some((q) => Math.abs(q.x - x) < 6.4 && Math.abs(q.z - z) < 6.4 && Math.hypot(q.x - x, q.z - z) < 6.4)) continue;
        list.push({ x, y: this.world.ground(x, z), z, yaw: Math.atan2(dx * side, dz * side), type, color: Math.floor(h * 977) % PAINT.length, near: false });
      }
    }
  }

  _put(c, x, y, z, yaw, pitch, scale, color, roll, brake) {
    const t = this.types[c.type], near = c.near, m = near ? t.near : t.far, i = near ? t.nNear++ : t.nFar++;
    this._e.set(pitch, yaw, 0);
    this._q.setFromEuler(this._e);
    this._m.compose(this._p.set(x, y, z), this._q, this._s.set(scale, scale, scale));
    m.setMatrixAt(i, this._m);
    m.setColorAt(i, color);
    const d = m.userData.drive.array;
    d[i * 2] = roll; d[i * 2 + 1] = brake;
    // Schatten darunter
    const spec = t.spec, b = this._nBlob++;
    this._e.set(0, yaw, 0); this._q.setFromEuler(this._e);
    this._m.compose(this._p.set(x, y, z), this._q, this._s.set((spec.W / 2 + 0.35) * scale, 1, (spec.L / 2 + 0.3) * scale));
    this.blobs.setMatrixAt(b, this._m);
  }

  update(dt, player) {
    if (!this.count || !this.types) return;
    const tiles = this.world.tiles;
    if ((tiles.roadsVersion || 0) !== this._version) this._collect();
    const px = player.pos.x, pz = player.pos.z;
    // aus großer Höhe sieht man keine Autos: dann ruht das System
    const visible = player.agl < 900 && this.lanes.length > 0;
    if (!visible) {
      for (const t of this.types) t.near.visible = t.far.visible = false;
      this.beams.visible = this.blobs.visible = false;
      return;
    }
    const frame = this.world.frame;
    this.left = drivesLeft(frame.lat0, frame.lon0);
    if (this._liveryAt !== frame.lat0 * 1000 + frame.lon0) { this._liveryAt = frame.lat0 * 1000 + frame.lon0; this.livery = new THREE.Color(LIVERY[regionOf(frame.lat0, frame.lon0)] || '#0d3f8a'); }
    if (Math.hypot(px - this._parkAt.x, pz - this._parkAt.z) > 110) this._park(px, pz);

    const cam = this.engine.camera.position, side = this.left ? -1 : 1, walking = player.mode === 'walk';
    const time = atmo.uTime.value;
    for (const t of this.types) t.nNear = t.nFar = 0;
    this._nBlob = 0;
    let nBeam = 0;

    for (const c of this.cars) {
      // Anhänger der Tram folgen ihrem Triebkopf
      if (c.lead) {
        const L = c.lead;
        c.on = false;
        if (L.lane < 0) continue;
        const lane = this.lanes[L.lane], s = L.s - c.back * L.dir;
        if (s < 0 || s > lane.len) continue;
        const pt = this._lanePoint(lane, s, c);
        c.x = pt.x; c.z = pt.z; c.hx = pt.ux * L.dir; c.hz = pt.uz * L.dir; c.dir = L.dir; c.lane = L.lane; c.s = s; c.v = L.v; c.grow = L.grow; c.brake = L.brake; c.on = true;
      } else {
        if (c.lane < 0) { this._spawn(c, px, pz, this._version !== this._spawnedFor); if (c.lane < 0) { c.on = false; continue; } }
        const lane = this.lanes[c.lane], spec = VEHICLES[c.type];
        let target = c.speed;
        // Vordermann: Abstand halten
        for (const o of this.cars) {
          if (o === c || o.lane !== c.lane || o.dir !== c.dir || !o.on) continue;
          const gap = (o.s - c.s) * c.dir - (VEHICLES[o.type].L + spec.L) / 2;
          if (gap > -2 && gap < 3 + c.v * 1.5) target = Math.min(target, gap < 1.5 ? 0 : o.v * 0.95 + (gap - 3) * 0.5);
        }
        // einer Tram, die vor dem Wagen die Fahrbahn teilt oder kreuzt, den Vortritt lassen
        if (!c.tram && this.trams) {
          for (const o of this.cars) {
            if (!o.tram || !o.on) continue;
            const fx = o.x - c.x, fz = o.z - c.z, ahead = fx * c.hx + fz * c.hz;
            if (ahead > 0 && ahead < 9 + c.v && Math.abs(fx * c.hz - fz * c.hx) < 2.4) target = Math.min(target, ahead < 7 ? 0 : o.v * 0.8);
          }
        }
        // rote Ampel: vor der Haltelinie ausrollen
        for (const st of lane.stops) {
          if (st.dir !== c.dir) continue;
          const dist = (st.s - c.s) * c.dir - spec.L / 2;
          if (dist < -1.5 || dist > 8 + c.v * c.v * 0.22) continue;
          const ph = (time / 44 + st.phase) % 1;
          if (ph >= 0.44 && ph < 0.96) target = Math.min(target, dist < 0.6 ? 0 : Math.sqrt(2 * 2.6 * dist));
        }
        // bremsen, wenn jemand vor dem Wagen auf der Fahrbahn steht
        if (walking) {
          const fx = px - c.x, fz = pz - c.z, ahead = fx * c.hx + fz * c.hz, lateral = Math.abs(fx * c.hz - fz * c.hx);
          if (ahead > 0 && ahead < spec.L / 2 + 3 + c.v * 1.4 && lateral < spec.W / 2 + 1.3) target = 0;
        }
        const dv = Math.max(-9 * dt, Math.min((c.tram ? 1.2 : 3.2) * dt, target - c.v));
        c.brake = target < c.v - 0.4 || (c.v < 0.5 && target < 0.5) ? 1 : 0;
        c.v = Math.max(0, c.v + dv);
        c.s += c.v * dt * c.dir;
        // die Tram verschwindet erst, wenn auch ihr letzter Wagen die Spur verlassen hat
        const tail = c.tram ? (TRAM_MODULES - 1) * TRAM_PITCH : 0;
        if (c.s < -tail || c.s > lane.len + tail || Math.hypot(c.x - px, c.z - pz) > 520) { c.lane = -1; c.on = false; c.x = px + 9999; continue; }
        if (c.s < 0 || c.s > lane.len) { c.on = false; continue; }
        c.on = true;
        const pt = this._lanePoint(lane, c.s, c);
        const ux = pt.ux * c.dir, uz = pt.uz * c.dir;
        // Richtung weich nachführen, damit Kurven nicht eckig wirken
        const k = Math.min(1, dt * 5);
        c.hx += (ux - c.hx) * k; c.hz += (uz - c.hz) * k;
        const hl = Math.hypot(c.hx, c.hz) || 1; c.hx /= hl; c.hz /= hl;
        const off = lane.oneway || c.tram ? 0 : Math.min(2.6, lane.width / 4) * side;
        c.x = pt.x - uz * off; c.z = pt.z + ux * off;
        c.grow = Math.min(1, c.grow + dt * 1.6);
      }
      if (!c.on) continue;
      const lane = this.lanes[c.lane], spec = VEHICLES[c.type];
      c.roll += c.v * dt;
      const half = Math.min(2.2, spec.L * 0.3);
      const y = this._ground(lane, c.x, c.z), yf = this._ground(lane, c.x + c.hx * half, c.z + c.hz * half);
      c.y = y;
      const dCam = Math.hypot(c.x - cam.x, y - cam.y, c.z - cam.z);
      c.near = dCam < (c.near ? NEAR_OUT : NEAR);
      const yaw = Math.atan2(c.hx, c.hz);
      const color = c.type >= 6 ? this.livery : c.type === 5 ? this._c.set('#c8ccd0') : this.paint[c.color];
      this._put(c, c.x, y, c.z, yaw, -Math.atan2(yf - y, half), c.grow, color, c.roll, c.brake);
      if (!c.lead && nBeam < this.beams.instanceMatrix.count) {
        this._e.set(0, yaw, 0); this._q.setFromEuler(this._e);
        this._m.compose(this._p.set(c.x + c.hx * (spec.L / 2 - 2.1), y, c.z + c.hz * (spec.L / 2 - 2.1)), this._q, this._s.set(c.grow, 1, c.grow));
        this.beams.setMatrixAt(nBeam++, this._m);
      }
    }
    this._spawnedFor = this._version;

    // geparkte Fahrzeuge: fest, nur die Detailstufe wechselt
    for (const p of this.parkedList) {
      const dCam = Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z);
      if (dCam > 650) continue;
      p.near = dCam < (p.near ? NEAR_OUT : NEAR);
      this._put(p, p.x, p.y, p.z, p.yaw, 0, 1, this.paint[p.color], 0, 2);
    }

    for (const t of this.types) {
      for (const [m, n] of [[t.near, t.nNear], [t.far, t.nFar]]) {
        m.count = n; m.visible = n > 0;
        if (!n) continue;
        m.instanceMatrix.needsUpdate = true; m.userData.drive.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    }
    this.beams.count = nBeam; this.beams.visible = nBeam > 0 && atmo.uNight.value > 0.05;
    this.beams.instanceMatrix.needsUpdate = true;
    this.blobs.count = this._nBlob; this.blobs.visible = this._nBlob > 0;
    this.blobs.instanceMatrix.needsUpdate = true;
  }
}
