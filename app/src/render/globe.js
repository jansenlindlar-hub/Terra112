// Der Orbit: die Erde von außen, so wie sie jetzt beleuchtet ist – aus echten Aufnahmen
// (planet/earth.js), vor dem echten Sternhimmel (planet/sky.js). Tag-Nacht-Grenze aus dem
// Sonnenstand dieses Augenblicks, Stadtlichter auf der Nachtseite, die eigenen besuchten Orte
// als warme Punkte. Von hier aus taucht man ab.

import * as THREE from '../../vendor/three.min.js';
import { subsolarPoint, localSiderealAngle } from '../geo/astro.js';
import { ATLAS } from '../geo/atlas.js';
import { clamp, damp, DEG } from '../core/math.js';
import { Earth } from '../planet/earth.js';
import { SkyDome, eqToEarthFixed } from '../planet/sky.js';

const MARK_VERT = /* glsl */ `
attribute float aSize;
attribute vec3 aColor;
attribute float aKind;
uniform vec3 uSun;
uniform float uPx;
uniform float uTime;
uniform float uCity;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec3 n = normalize(position);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec3 V = normalize(cameraPosition - w.xyz);
  float facing = smoothstep(0.0, 0.25, dot(n, V));
  float night = smoothstep(0.08, -0.14, dot(n, uSun));
  // Städte aus dem Atlas (0) nur nachts und nur, solange die echten Stadtlichter fehlen;
  // eigene Orte (1) und Laternen (2) immer, sanft pulsierend
  float pulse = 0.82 + 0.18 * sin(uTime * 1.7 + position.x * 40.0);
  vAlpha = facing * (aKind < 0.5 ? night * 0.9 * uCity : pulse);
  vColor = aColor;
  gl_Position = projectionMatrix * viewMatrix * w;
  gl_PointSize = aSize * uPx;
}`;
const MARK_FRAG = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(vColor * a * a * vAlpha * 1.8, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function dirFromLatLon(lat, lon, out = new THREE.Vector3()) {
  const p = lat * DEG, l = lon * DEG;
  return out.set(Math.cos(p) * Math.sin(l), Math.sin(p), Math.cos(p) * Math.cos(l));
}

function drawLandMask(topo) {
  const W = 2048, H = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  if (!topo) return canvas;
  const [sx, sy] = topo.transform.scale, [tx, ty] = topo.transform.translate;
  const arcs = topo.arcs.map((arc) => {
    let x = 0, y = 0;
    return arc.map(([dx, dy]) => { x += dx; y += dy; return [((x * sx + tx + 180) / 360) * W, ((90 - (y * sy + ty)) / 180) * H]; });
  });
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  const ring = (indices) => {
    let first = true;
    for (const i of indices) {
      const a = i < 0 ? arcs[~i] : arcs[i];
      const n = a.length;
      for (let k = 0; k < n; k++) {
        const p = i < 0 ? a[n - 1 - k] : a[k];
        if (first) { ctx.moveTo(p[0], p[1]); first = false; } else ctx.lineTo(p[0], p[1]);
      }
    }
    ctx.closePath();
  };
  for (const geom of Object.values(topo.objects)[0].geometries) {
    const polys = geom.type === 'Polygon' ? [geom.arcs] : geom.arcs;
    for (const poly of polys) for (const r of poly) ring(r);
  }
  ctx.fill('evenodd');
  return canvas;
}

export class Globe {
  constructor(engine) {
    this.engine = engine;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.05, 200);
    this.lat = 30; this.lon = 10;
    this.zoom = 1;                 // 1 = ganze Erde im Bild; kleiner = näher
    this.vel = { lat: 0, lon: 0 };
    this.idle = 0;
    this.selection = null;
    this.sheetInset = 0;           // Pixel, die unten von der Oberfläche verdeckt sind
    this.sideInset = 0;            // Pixel, die links verdeckt sind (breites Layout)
    this.grid = 0;                 // Gradnetz 0…1 (aus: die Erde aus Aufnahmen braucht keines)
    this._dive = null;
    this._ray = new THREE.Raycaster();
    this._v = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._eq = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    this.look = { exposure: 1.0, bloom: 0.2, threshold: 0.95, sat: 1.06, contrast: 1.04, vignette: 0.22, grain: 0.012 };

    // Die Erde steht im Ursprung, ihr körperfestes System ist das der Szene
    this.earth = new Earth({ engine });
    this.scene.add(this.earth.group);
    this.uniforms = this.earth.uniforms;         // tLand, uSun, uTime – auch von anderen gelesen

    // Der echte Himmel, mit der Erddrehung mitgeführt
    this.sky = new SkyDome({ engine, radius: 100 });
    // Neben der sonnenhellen Erde tritt der Himmel zurück – wie in jeder Aufnahme aus dem Orbit
    this.sky.gain = 1.7; this.sky.starUniforms.uGain.value = 1.8;
    this.scene.add(this.sky.group);

    // Markierungen
    this.markUniforms = { uSun: this.uniforms.uSun, uPx: { value: 1 }, uTime: this.uniforms.uTime, uCity: { value: 1 } };
    this.marks = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
      vertexShader: MARK_VERT, fragmentShader: MARK_FRAG, uniforms: this.markUniforms,
      blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
    }));
    this.marks.frustumCulled = false; this.marks.renderOrder = 3;
    this.scene.add(this.marks);
    this.setMarkers([], []);

    // Auswahlring
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.018, 0.024, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.5, 0.9), side: THREE.DoubleSide, transparent: true, depthWrite: false }));
    this.ring.visible = false; this.ring.renderOrder = 4;
    this.scene.add(this.ring);
  }

  /** Küstenlinien für die schlichte Darstellung; danach laden die Aufnahmen im Hintergrund nach. */
  async loadLand(url) {
    let topo = null;
    try { const res = await fetch(url); if (res.ok) topo = await res.json(); } catch { /* ohne Landmaske geht es auch */ }
    const tex = new THREE.CanvasTexture(drawLandMask(topo));
    tex.flipY = false;
    tex.generateMipmaps = false;
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.wrapS = THREE.RepeatWrapping;
    this.landTexture = tex;
    this.earth.setLandTexture(tex);
    this.earth.load();
    this.sky.load();
  }

  /** Sternkatalog (derselbe wie am Nachthimmel der Welt): die hellen Sterne als scharfe Punkte über dem Panorama. */
  setStars(cat) { this.sky.setStars(cat); }

  /** Stadtlichter aus dem Atlas, dazu eigene Orte und Laternen. */
  setMarkers(visits, lanterns) {
    const n = ATLAS.length + visits.length + lanterns.length;
    const pos = new Float32Array(n * 3), size = new Float32Array(n), color = new Float32Array(n * 3), kind = new Float32Array(n);
    let i = 0;
    const put = (lat, lon, s, r, g, b, k) => {
      dirFromLatLon(lat, lon, this._v).multiplyScalar(1.004);
      pos[i * 3] = this._v.x; pos[i * 3 + 1] = this._v.y; pos[i * 3 + 2] = this._v.z;
      size[i] = s; color[i * 3] = r; color[i * 3 + 1] = g; color[i * 3 + 2] = b; kind[i] = k; i++;
    };
    for (const p of ATLAS) if (p.kind === 'c') put(p.lat, p.lon, 4 + p.size * 2.5, 1.0, 0.72, 0.38, 0); else put(p.lat, p.lon, 0, 0, 0, 0, 0);
    for (const v of visits) put(v.lat, v.lon, 15, 1.0, 0.56, 0.3, 1);
    for (const l of lanterns) put(l.lat, l.lon, 10, 1.0, 0.8, 0.5, 2);
    const g = this.marks.geometry;
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    g.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
    g.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
  }

  setView(lat, lon) { this.lat = clamp(lat, -82, 82); this.lon = lon; this.vel.lat = this.vel.lon = 0; }

  select(lat, lon) {
    this.selection = lat === null ? null : { lat, lon };
    this.ring.visible = !!this.selection;
    if (this.selection) {
      dirFromLatLon(lat, lon, this._v);
      this.ring.position.copy(this._v).multiplyScalar(1.006);
      this.ring.lookAt(this._v.multiplyScalar(2));
    }
  }

  drag(dx, dy) {
    const k = (0.22 * this.zoom * 900) / Math.max(400, Math.min(this.engine.width, this.engine.height) * 1.6);
    this.lon -= dx * k; this.lat = clamp(this.lat + dy * k, -82, 82);
    this.vel.lon = -dx * k * 60; this.vel.lat = dy * k * 60;
    this.idle = 0;
    this._dive = null;
  }

  dolly(f) {
    // am äußeren Anschlag weiterziehen heißt: hinaus in den Kosmos
    if (f > 1 && this.zoom >= 1.249) { this.pull = (this.pull || 0) + (f - 1); if (this.pull > 0.25) { this.pull = 0; this.onLeave?.(); } } else this.pull = 0;
    this.zoom = clamp(this.zoom * f, 0.42, 1.25); this.idle = 0;
  }

  /** Bildschirmpunkt → Koordinate auf der Erde (oder null, wenn daneben getippt). */
  pick(clientX, clientY) {
    const r = this.engine.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this._ray.setFromCamera(ndc, this.camera);
    const o = this._ray.ray.origin, d = this._ray.ray.direction;
    const b = o.dot(d), c = o.lengthSq() - 1, disc = b * b - c;
    if (disc < 0) return null;
    const p = this._v.copy(o).addScaledVector(d, -b - Math.sqrt(disc)).normalize();
    return { lat: Math.asin(clamp(p.y, -1, 1)) / DEG, lon: Math.atan2(p.x, p.z) / DEG };
  }

  /** Koordinate → Bildschirm; visible=false auf der Rückseite. */
  project(lat, lon, out = {}) {
    const p = dirFromLatLon(lat, lon, this._v);
    const facing = p.dot(this._v2.copy(this.camera.position).normalize());
    p.project(this.camera);
    out.x = (p.x * 0.5 + 0.5) * this.engine.width;
    out.y = (-p.y * 0.5 + 0.5) * this.engine.height;
    out.visible = facing > 0.32;
    out.facing = facing;
    return out;
  }

  /** Abtauchen: Kamera fliegt auf den Ort zu. Promise löst sich, wenn man "eintaucht". */
  dive(lat, lon, seconds = 1.7) {
    return new Promise((resolve) => {
      let dl = ((lon - this.lon + 540) % 360) - 180;
      this._dive = { t: 0, seconds, lat0: this.lat, lon0: this.lon, dLat: lat - this.lat, dLon: dl, zoom0: this.zoom, resolve };
      this.vel.lat = this.vel.lon = 0;
    });
  }

  update(dt, nowMs) {
    if (this.engine.tierId !== this._tierId) { this._tierId = this.engine.tierId; this.earth.retier(); this.sky.retier(); }   // Stufe im Menü gewechselt
    const sun = subsolarPoint(nowMs);
    dirFromLatLon(sun.lat, sun.lon, this.uniforms.uSun.value);
    this.earth.uniforms.uGrid.value = this.grid;
    this.earth.update(dt, nowMs);
    this.markUniforms.uCity.value = 1 - this.earth.uniforms.uReal.value;
    // Der Himmel dreht sich gegen die erdfeste Szene: Sternzeit in Greenwich
    this.sky.setFrame(eqToEarthFixed(localSiderealAngle(nowMs, 0), this._eq));
    this.sky.update(dt);

    let diveK = 0;
    if (this._dive) {
      const d = this._dive;
      d.t = Math.min(1, d.t + dt / d.seconds);
      const e = d.t * d.t * (3 - 2 * d.t);
      this.lat = d.lat0 + d.dLat * Math.min(1, e * 1.6);
      this.lon = d.lon0 + d.dLon * Math.min(1, e * 1.6);
      diveK = e * e;
      if (d.t >= 1) { this._dive = null; d.resolve(); }
    } else {
      this.idle += dt;
      // Trägheit nach dem Loslassen, danach langsames Weiterdrehen
      this.lon += this.vel.lon * dt; this.lat = clamp(this.lat + this.vel.lat * dt, -82, 82);
      this.vel.lon = damp(this.vel.lon, 0, 3.2, dt); this.vel.lat = damp(this.vel.lat, 0, 3.2, dt);
      if (this.idle > 6 && !this.selection) this.lon += dt * 1.1;
    }

    const cam = this.camera, e = this.engine;
    const usableH = Math.max(200, e.height - this.sheetInset);
    cam.aspect = e.width / e.height;
    const vfov = cam.fov * DEG;
    const usableW = Math.max(200, e.width - this.sideInset);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * cam.aspect * (usableW / e.width));
    const fovForGlobe = Math.min(vfov * (usableH / e.height), hfov);
    const fit = 1 / Math.sin((fovForGlobe / 2) * 0.86);
    const dist = Math.max(1.16, fit * this.zoom * (1 - diveK * 0.985) + diveK * 1.02);
    dirFromLatLon(this.lat, this.lon, cam.position).multiplyScalar(dist);
    cam.near = Math.max(0.002, Math.min(0.05, (dist - 1) * 0.3));
    cam.up.set(0, 1, 0);
    cam.lookAt(0, 0, 0);
    // Globus in den sichtbaren Bereich über der Bedienfläche schieben
    const shift = (this.sheetInset / 2) * (1 - diveK), side = (this.sideInset / 2) * (1 - diveK);
    if (shift > 1 || side > 1) cam.setViewOffset(e.width, e.height, -side, shift, e.width, e.height); else cam.clearViewOffset();
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    this.markUniforms.uPx.value = e.renderer.getPixelRatio() * clamp(1.1 / (this.zoom + 0.1), 0.8, 2.2);
    if (this.ring.visible) {
      const s = 1 + Math.sin(this.uniforms.uTime.value * 3) * 0.12;
      this.ring.scale.setScalar(s * clamp(this.zoom * 1.6, 0.6, 1.8));
    }
  }

  render() { this.gezeichnet = true; this.engine.renderScene(this.scene, this.camera, { look: this.look }); }

  /** Die Aufnahmen von Erde und Milchstraße, soweit geladen */
  get bilder() { const u = this.uniforms; return [u.tLand.value, u.tDay.value, u.tAux1.value, u.tAux2.value, this.sky.uniforms.tSky.value].filter((t) => t?.image); }
  /**
   * In einer eigenen Welt (features/genesis) sieht man die Erde nicht, auch nicht aus der Höhe: Ihre Aufnahmen geben den Grafikspeicher her, 50 MB. Die Bilder selbst bleiben im Speicher des
   * Browsers; braucht sie jemand unerwartet doch, lädt three sie von selbst wieder hoch
   */
  ruhe() { for (const t of this.bilder) t.dispose(); }

  /**
   * Hinter dem Schleier, bevor man zum Globus zurückkehrt: die Aufnahmen wieder hochladen, eine je Bild. Und wurde er nach dem Auftakt noch nie gezeichnet, seine Schattierer nebenher übersetzen,
   * damit der erste Blick nicht hakt
   */
  async waerme() {
    for (const t of this.bilder) { this.engine.renderer.initTexture(t); await new Promise((ja) => setTimeout(ja, 0)); }
    if (this.gezeichnet) return; const e = this.engine, r = e.renderer, war = r.getRenderTarget();
    try { r.setRenderTarget(e.usePost ? e.post.scene : null); const f = r.compileAsync(this.scene, this.camera); r.setRenderTarget(war); await Promise.race([f, new Promise((ja) => setTimeout(ja, 2500))]); } catch { r.setRenderTarget(war); }
  }
}
