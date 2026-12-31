// Ausstattung des Nahbereichs, sichtbarer Teil. Der Worker liefert je Kachel nur Standorte (data/build/props.js);
// hier werden daraus Instanzen der 15 Vorlagen, die Plakate, weiche Kontaktschatten und einfache Kollisionskörper.
//
// Gezeichnet wird um die Kamera herum, nicht je Kachel: Für jede Vorlage gibt es EIN InstancedMesh für die ganze Welt.
// Bewegt sich die Kamera ein paar Meter, wird es aus den Standorten der umliegenden Kacheln neu gefüllt – mit dem,
// was in Sichtweite liegt. So bleibt die Zahl der Zeichenaufrufe fest (höchstens 15 + Schatten + Plakate je Kachel)
// und die Dreieckszahl klein, gleich wie dicht ein Viertel möbliert ist.
//
// Sichtweiten (bei mittlerer Stufe): Kleinteile bis 14 m, Gruppen bis 48 m, große Formen bis 150 m. Der Übergang ist
// weich – jede Instanz schrumpft am Rand ihrer Sichtweite im Vertex-Shader auf nichts, ohne Umschalten.
// Geteilt: Geometrien der Vorlagen, drei Materialien (eines je Sichtweite), ein Plakatbild je Sprache.

import * as THREE from '../../vendor/three.min.js';
import { GLTFLoader } from '../../vendor/gltf-loader.js';
import { loadArea, loadBytes } from '../library/library.js';
import { patchMaterial } from '../render/atmosphere.js';
import { PROP, PROP_NAMES, PROP_STRIDE, POSTER_STRIDE, SOLID_STRIDE, SPOT_STRIDE } from '../data/build/props.js';
import { posterCanvas, uvRect } from '../render/posters.js';
import { getLanguage } from '../ui/i18n.js';

const SMALL = 0, GROUP = 1, LARGE = 2;
const RANGE = [14, 48, 150];
const CLASS = { kaffee: SMALL, zeitung: SMALL, gully: SMALL, markise: LARGE, bank: LARGE, plakatrahmen: LARGE };
/** Höchstzahl gleichzeitig gezeichneter Instanzen je Vorlage (die nächsten gewinnen). */
const CAP = { bistro: 40, kaffee: 16, zeitung: 16, stuhl: 80, menu: 32, plakatrahmen: 48, markise: 56, topf: 72, bank: 32, festmacher: 32, gully: 12, stadtrad: 10, steingruppe: 60, schilf: 110, holzstapel: 20 };
const SHADOW_CAP = 200, CELL = 32, REFILL = 3, MARGIN = 5;
/** Farbvarianten je Vorlage (multipliziert mit den Vertexfarben); Index 0 ist immer das Original. */
const TINTS = {
  markise: [[1, 1, 1], [1.05, 0.8, 0.55], [0.8, 0.32, 0.27], [0.5, 0.66, 0.52], [0.45, 0.54, 0.74], [1, 0.97, 0.88]],
  stuhl: [[1, 1, 1], [0.78, 0.8, 0.74], [0.6, 0.45, 0.33]],
  stadtrad: [[1, 1, 1], [0.85, 0.33, 0.27], [0.34, 0.5, 0.66], [0.9, 0.78, 0.42], [0.55, 0.64, 0.55]],
  topf: [[1, 1, 1], [0.86, 0.9, 0.84], [1.06, 0.92, 0.8], [0.82, 0.76, 0.72]],
  plakatrahmen: [[1, 1, 1], [0.7, 0.72, 0.74], [0.5, 0.42, 0.34]],
  bank: [[1, 1, 1], [0.84, 0.9, 0.8], [0.72, 0.62, 0.5]],
  steingruppe: [[1, 1, 1], [0.9, 0.88, 0.82], [0.8, 0.84, 0.86]],
  holzstapel: [[1, 1, 1], [0.9, 0.84, 0.74], [0.78, 0.74, 0.7]],
};
/** Radius des Kontaktschattens je Vorlage in Metern (0 = keiner). */
const SHADOW = { bistro: 0.42, stuhl: 0.3, menu: 0.36, topf: 0.34, bank: 0.95, festmacher: 0.26, stadtrad: 0.8, steingruppe: 0.55, holzstapel: 0.6 };

// Vertex-Teil: weiches Ausblenden am Rand der Sichtweite, Wind in Stoff und Halmen, Kleinteile verschwinden bei Regen.
const VERT_PARS = `
uniform float uTime; uniform float uWind; uniform float uWet; uniform float uPropRange;
attribute vec4 aProp;   // x: 1 Pflanze wiegt sich, 2 Stoff · y: Kleinteil auf dem Tisch · z: Phase · w: Faktor auf die Sichtweite
`;
const VERT_BEGIN = `
#include <begin_vertex>
#ifdef USE_INSTANCING
{
  vec3 pOrigin = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float pReach = uPropRange * aProp.w;
  float pShow = 1.0 - smoothstep(pReach * 0.8, pReach, distance(pOrigin, cameraPosition));
  pShow *= 1.0 - aProp.y * smoothstep(0.3, 0.55, uWet);
  float ph = uTime * (1.1 + aProp.z * 0.7) + pOrigin.x * 0.61 + pOrigin.z * 0.83;
  if (aProp.x > 1.5) transformed.y += sin(ph * 1.7 + position.x * 2.0) * 0.012 * position.z * uWind;       // Markise: die Vorderkante hebt und senkt sich
  else if (aProp.x > 0.5) transformed.xz += vec2(sin(ph), cos(ph * 0.83)) * 0.03 * uWind * position.y * position.y;   // Pflanzen und Schilf wiegen sich
  transformed *= pShow;
}
#endif
`;
// Papier: leicht ausgeblichen und fleckig; Zettel ohne Rahmen tragen Klebestreifen an den oberen Ecken.
const PAPER = {
  key: 'terra-poster',
  vertexPars: 'attribute vec4 aPaper;\nvarying vec4 vPaper;\n',
  vertexMain: 'vPaper = aPaper;\n',
  fragmentPars: 'varying vec4 vPaper;\n',
  fragmentColor: `{
    float pw = vPaper.z;
    float blot = sin(vPaper.x * 23.0 + pw * 40.0) * sin(vPaper.y * 31.0 + pw * 17.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.333))) * vec3(1.05, 1.0, 0.88), pw * 0.3);
    diffuseColor.rgb *= 1.0 - pw * 0.14 * smoothstep(0.15, 1.0, blot);
    vec2 pc = vec2(min(vPaper.x, 1.0 - vPaper.x), 1.0 - vPaper.y);
    float tape = vPaper.w * step(0.07, pc.x + pc.y) * step(pc.x + pc.y, 0.2) * step(max(pc.x, pc.y), 0.2);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.82, 0.64), tape * 0.8);
  }`,
};

export class Props {
  constructor({ engine, scene, collision }) {
    this.engine = engine; this.scene = scene; this.collision = collision;
    this.tiles = new Map();          // Kachelschlüssel → { ox, oz, size, data, cells, spots, posterMeshes }
    this.pools = null;               // je Vorlage ein InstancedMesh (nach dem Laden)
    this.poster = null;              // { lang, texture, paper, lit }
    this.range = 1;                  // Faktor der Qualitätsstufe
    this.active = 0; this.triangles = 0;
    this._dirty = true; this._at = new THREE.Vector3(1e9, 0, 1e9);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(); this._p = new THREE.Vector3(); this._c = new THREE.Color();
    this._up = new THREE.Vector3(0, 1, 0);
    this._cand = PROP_NAMES.map(() => []);
    this.ready = Promise.resolve();
    this.setQuality();
  }

  /** Sichtweiten und Schatten folgen der Qualitätsstufe (core/quality.js: tier.props = Faktor, 0 = aus). */
  setQuality() {
    const tier = this.engine.tier;
    this.range = tier.props ?? 1;
    this._dirty = true;
    // die Vorlagen erst laden, wenn die Stufe überhaupt Ausstattung zeigt (einfache Stufe: nie)
    if (this.range > 0 && !this.pools && !this._loading && !this.failed) { this._loading = true; this.ready = this._load(); }
    if (!this.pools) return;
    this.materials.forEach((m, i) => { m.userData.range.value = RANGE[i] * this.range; });
    this.shadowMaterial.userData.range.value = RANGE[GROUP] * this.range;
    for (const pool of this.pools) if (pool) { pool.mesh.castShadow = pool.cls === LARGE && tier.shadows > 0; pool.mesh.receiveShadow = tier.shadows > 0; }
  }

  async _load() {
    try {
      await loadArea('street');
      const bytes = await loadBytes('street', 'umgebung', 'model');
      const gltf = await new Promise((resolve, reject) => new GLTFLoader().parse(bytes, '', resolve, reject));
      const make = (i) => {
        const range = { value: RANGE[i] * this.range };
        // Rauheit und Metall wie im Material der Vorlagen; die Farben stehen in den Eckpunkten
        const m = patchMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.66, metalness: 0.04 }),
          { key: 'terra-props', uniforms: { uPropRange: range }, vertexPars: VERT_PARS, vertexBegin: VERT_BEGIN });
        m.userData.range = range;
        return m;
      };
      this.materials = [make(SMALL), make(GROUP), make(LARGE)];
      const tier = this.engine.tier, group = new THREE.Group();
      const pool = (geometry, material, cap) => {
        const mesh = new THREE.InstancedMesh(geometry, material, cap);
        const extra = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
        extra.setUsage(THREE.DynamicDrawUsage); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        geometry.setAttribute('aProp', extra);
        mesh.count = 0; mesh.frustumCulled = false; mesh.visible = false;   // liegt rund um die Kamera
        group.add(mesh);
        return { mesh, extra };
      };
      this.pools = PROP_NAMES.map((name) => {
        const node = gltf.scene.getObjectByName(name);
        const src = node?.isMesh ? node : node?.getObjectByProperty('isMesh', true);
        if (!src) return null;
        const g = src.geometry;
        if (!g.getAttribute('normal')) g.computeVertexNormals();
        const cls = CLASS[name] ?? GROUP, p = pool(g, this.materials[cls], CAP[name]);
        p.mesh.setColorAt(0, this._c.setRGB(1, 1, 1)); p.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
        p.mesh.castShadow = cls === LARGE && tier.shadows > 0; p.mesh.receiveShadow = tier.shadows > 0;
        return { ...p, cls, name, tris: (g.index ? g.index.count : g.getAttribute('position').count) / 3, tints: TINTS[name], shadow: SHADOW[name] || 0 };
      });
      // Kontaktschatten: weicher dunkler Fleck unter Stuhl, Reifen und Kübel – auch dort, wo die Schattenkarte zu grob ist
      const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), ctx = c.getContext('2d');
      const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
      grad.addColorStop(0, 'rgba(0,0,0,0.85)'); grad.addColorStop(0.55, 'rgba(0,0,0,0.42)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, 64, 64);
      const range = { value: RANGE[GROUP] * this.range };
      this.shadowMaterial = patchMaterial(new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(c), color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
        { key: 'terra-props-shadow', uniforms: { uPropRange: range }, vertexPars: VERT_PARS, vertexBegin: VERT_BEGIN });
      this.shadowMaterial.userData.range = range;
      this.shadows = pool(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), this.shadowMaterial, SHADOW_CAP);
      this.shadows.mesh.renderOrder = 2;
      this.group = group;
      this.scene.add(group);
      this._dirty = true;
    } catch (err) {
      console.info('[terra] Ausstattung: Vorlagen nicht geladen –', err?.message || err);
      this.failed = true;
    }
  }

  /** Plakatbild der aktiven Sprache (eines für alle Kacheln); beim Sprachwechsel neu gemalt. */
  _posters() {
    const lang = getLanguage() === 'de' ? 'de' : 'en';
    if (this.poster?.lang === lang) return this.poster;
    const texture = new THREE.CanvasTexture(posterCanvas(lang));
    texture.flipY = false; texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = this.engine.anisotropy || 4;
    if (this.poster) { this.poster.texture.dispose(); this.poster.paper.map = texture; this.poster.lit.map = texture; this.poster.lit.emissiveMap = texture; this.poster.lang = lang; this.poster.texture = texture; return this.poster; }
    // Papier bleibt nachts matt; der Leuchtkasten an der Haltestelle leuchtet schwach (update() regelt die Stärke)
    const paper = patchMaterial(new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9, metalness: 0 }), PAPER);
    const lit = patchMaterial(new THREE.MeshStandardMaterial({ map: texture, roughness: 0.45, metalness: 0, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0 }), PAPER);
    return (this.poster = { lang, texture, paper, lit });
  }

  /** @param {object} data Ergebnis von buildProps: { inst, posters, solids, spots } (kachellokale Meter) */
  addTile(key, ox, oz, size, data) {
    this.removeTile(key);
    if (this.failed || !this.range) return;
    // Standorte in ein 32-m-Raster legen: das Füllen um die Kamera fasst dann nur die nahen Zellen an
    const cells = new Map(), inst = data.inst, w = Math.ceil(size / CELL) + 1;
    for (let i = 0; i < inst.length; i += PROP_STRIDE) {
      const k = Math.floor(inst[i + 3] / CELL) * w + Math.floor(inst[i + 1] / CELL);
      let list = cells.get(k);
      if (!list) cells.set(k, (list = []));
      list.push(i);
    }
    const t = { ox, oz, size, data, cells, w, spots: data.spots, posterMeshes: [], count: inst.length / PROP_STRIDE, posters: data.posters.length / POSTER_STRIDE };
    // Plakate: bedruckte Flächen als ein Netz je Art (Papier, Leuchtkasten)
    if (data.posters.length) {
      const poster = this._posters();
      for (const lit of [0, 1]) {
        const mesh = this._posterMesh(data.posters, lit, lit ? poster.lit : poster.paper);
        if (!mesh) continue;
        mesh.position.set(ox, 0, oz); mesh.matrixAutoUpdate = false; mesh.updateMatrix();
        this.scene.add(mesh); t.posterMeshes.push(mesh);
      }
    }
    this.collision.setSolids(key, data.solids, SOLID_STRIDE);
    this.tiles.set(key, t);
    this._dirty = true;
  }

  /** Bedruckte Flächen 70 × 105 cm, 2 mm vor dem Rahmenpapier; Zettel kleiner und direkt an der Wand. Hier und da löst sich eine Ecke. */
  _posterMesh(P, lit, material) {
    const pos = [], uv = [], paper = [], idx = [];
    for (let i = 0; i < P.length; i += POSTER_STRIDE) {
      if ((P[i + 5] ? 1 : 0) !== lit) continue;
      const [u0, v0, u1, v1] = uvRect(P[i + 4]), size = P[i + 6] || 1, note = size < 0.99;
      this._q.setFromAxisAngle(this._up, P[i + 3]);
      this._m.compose(this._p.set(P[i], P[i + 1], P[i + 2]), this._q, this._s.set(1, 1, 1));
      const k = pos.length / 3, wear = ((P[i] * 7.31 + P[i + 2] * 3.17) % 1 + 1) % 1;
      // von vorn: links oben, links unten, rechts unten, rechts oben
      const corners = note ? [[-0.35 * size, 1.05 * size], [-0.35 * size, 0], [0.35 * size, 0], [0.35 * size, 1.05 * size]] : [[-0.35, 1.097], [-0.35, 0.047], [0.35, 0.047], [0.35, 1.097]];
      const quad = [[0, 1], [0, 0], [1, 0], [1, 1]];
      corners.forEach(([x, y], c) => {
        // eine untere Ecke darf sich lösen (nur Papier, nie hinter Glas)
        const peel = !lit && wear < (note ? 0.5 : 0.22) && c === (wear < 0.11 ? 1 : 2);
        this._p.set(peel ? x * 0.9 : x, peel ? y + 0.035 * size : y, (note ? 0.002 : 0.058) + (peel ? 0.024 : 0)).applyMatrix4(this._m);
        pos.push(this._p.x, this._p.y, this._p.z);
        paper.push(quad[c][0], quad[c][1], lit ? wear * 0.15 : 0.25 + wear * 0.75, note ? 1 : 0);
      });
      uv.push(u0, v0, u0, v1, u1, v1, u1, v0);
      idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    if (!pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aPaper', new THREE.Float32BufferAttribute(paper, 4));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, material);
    mesh.receiveShadow = this.engine.tier.shadows > 0;
    return mesh;
  }

  removeTile(key) {
    const t = this.tiles.get(key);
    if (!t) return;
    this.tiles.delete(key);
    this.collision.setSolids(key, null);
    // Geteiltes (Vorlagen, Materialien, Plakatbild) bleibt; nur das Plakatnetz der Kachel geht
    for (const m of t.posterMeshes) { this.scene.remove(m); m.geometry.dispose(); }
    this._dirty = true;
  }

  clear() { for (const key of [...this.tiles.keys()]) this.removeTile(key); }

  /** Je Bild: nachfüllen, wenn sich die Kamera bewegt hat; Leuchtkästen und Kontaktschatten dem Licht anpassen. */
  update(focus, state) {
    if (!this.pools) return;
    const cam = this.engine.camera.position;
    if (this._dirty || Math.abs(cam.x - this._at.x) > REFILL || Math.abs(cam.z - this._at.z) > REFILL || Math.abs(cam.y - this._at.y) > REFILL) this._fill(cam);
    const night = state?.night ?? 0, far = RANGE[LARGE] * this.range + 20;
    for (const t of this.tiles.values()) {
      if (!t.posterMeshes.length) continue;
      const d = Math.hypot(Math.max(t.ox - cam.x, 0, cam.x - t.ox - t.size), Math.max(t.oz - cam.z, 0, cam.z - t.oz - t.size));
      for (const m of t.posterMeshes) m.visible = d < far;
    }
    if (this.poster) { this.poster.lit.emissiveIntensity = 0.1 + night * 0.5; if (this.poster.lang !== (getLanguage() === 'de' ? 'de' : 'en')) this._posters(); }
    // Kontaktschatten: am Tag kräftiger, nachts und bei bedecktem Himmel weich
    this.shadowMaterial.opacity = 0.2 + 0.22 * (1 - night) * (state?.shadowStrength ?? 1);
  }

  /** Füllt die Instanzen aller Vorlagen mit dem, was um die Kamera in Sichtweite steht. */
  _fill(cam) {
    this._dirty = false; this._at.copy(cam);
    const cand = this._cand, reach = RANGE.map((r) => r * this.range + MARGIN), maxReach = reach[LARGE] * 3;
    for (const list of cand) list.length = 0;
    for (const t of this.tiles.values()) {
      const lx = cam.x - t.ox, lz = cam.z - t.oz;
      if (lx < -maxReach || lz < -maxReach || lx > t.size + maxReach || lz > t.size + maxReach) continue;
      const d = t.data.inst, r = maxReach;
      const x0 = Math.max(0, Math.floor((lx - r) / CELL)), x1 = Math.min(t.w - 1, Math.floor((lx + r) / CELL)), z0 = Math.max(0, Math.floor((lz - r) / CELL)), z1 = Math.min(t.w - 1, Math.floor((lz + r) / CELL));
      for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
        const list = t.cells.get(cz * t.w + cx);
        if (!list) continue;
        for (const i of list) {
          const type = d[i], pool = this.pools[type];
          if (!pool) continue;
          // große Steine sieht man weiter als kleine
          const grow = type === PROP.steingruppe ? Math.min(3, Math.max(1, d[i + 5])) : 1;
          const dist = Math.hypot(d[i + 1] - lx, d[i + 3] - lz, d[i + 2] - cam.y);
          if (dist >= reach[pool.cls] * grow) continue;
          // letzte Sicherung an Kachelgrenzen: steht doch ein Haus der Nachbarkachel hier, bleibt die Stelle leer
          if (type !== PROP.markise && type !== PROP.plakatrahmen && this.collision.insideBuilding(t.ox + d[i + 1], t.oz + d[i + 3], d[i + 2] + 0.5)) continue;
          cand[type].push(dist, t, i, grow);
        }
      }
    }
    let active = 0, tris = 0, sh = 0;
    const S = this.shadows, shadowReach = reach[GROUP];
    for (let type = 0; type < cand.length; type++) {
      const pool = this.pools[type], list = cand[type];
      if (!pool) continue;
      let n = list.length / 4, order = null;
      if (n > pool.mesh.instanceMatrix.count) {
        // zu viele: die nächsten gewinnen
        order = Array.from({ length: n }, (_, k) => k).sort((a, b) => list[a * 4] - list[b * 4]);
        n = pool.mesh.instanceMatrix.count;
      }
      for (let k = 0; k < n; k++) {
        const j = (order ? order[k] : k) * 4, t = list[j + 1], i = list[j + 2], d = t.data.inst, sc = d[i + 5], flags = d[i + 7];
        this._q.setFromAxisAngle(this._up, d[i + 4]);
        this._m.compose(this._p.set(t.ox + d[i + 1], d[i + 2], t.oz + d[i + 3]), this._q, this._s.set(sc, sc * (d[i + 8] || 1), sc));
        pool.mesh.setMatrixAt(k, this._m);
        const tint = pool.tints ? pool.tints[d[i + 6] % pool.tints.length] : null;
        pool.mesh.setColorAt(k, tint ? this._c.setRGB(tint[0], tint[1], tint[2]) : this._c.setRGB(1, 1, 1));
        const e = pool.extra.array, o = k * 4;
        e[o] = flags & 2 ? (type === PROP.markise ? 2 : 1) : 0; e[o + 1] = flags & 1 ? 1 : 0; e[o + 2] = (i * 0.618) % 1; e[o + 3] = list[j + 3];
        if (pool.shadow && sh < SHADOW_CAP && list[j] < shadowReach) {
          const r = pool.shadow * sc;
          this._m.compose(this._p.set(t.ox + d[i + 1], d[i + 2] + 0.025, t.oz + d[i + 3]), this._q.identity(), this._s.set(r, 1, r));
          S.mesh.setMatrixAt(sh, this._m);
          S.extra.array[sh * 4 + 3] = 1; sh++;
        }
      }
      pool.mesh.count = n; pool.mesh.visible = n > 0;
      if (n) { pool.mesh.instanceMatrix.needsUpdate = true; pool.mesh.instanceColor.needsUpdate = true; pool.extra.needsUpdate = true; }
      active += n; tris += n * pool.tris;
    }
    S.mesh.count = sh; S.mesh.visible = sh > 0;
    if (sh) { S.mesh.instanceMatrix.needsUpdate = true; S.extra.needsUpdate = true; }
    this.active = active; this.triangles = tris + sh * 2;
  }

  /** Orte einer Art (data/build/props.js: SPOT) im Umkreis, in Weltkoordinaten: [{ x, y, z, yaw, d }], nächste zuerst. */
  spotsNear(kind, x, z, r, out = []) {
    out.length = 0;
    for (const t of this.tiles.values()) {
      const s = t.spots;
      if (!s || !s.length || x < t.ox - r || z < t.oz - r || x > t.ox + t.size + r || z > t.oz + t.size + r) continue;
      for (let i = 0; i < s.length; i += SPOT_STRIDE) {
        if (s[i] !== kind) continue;
        const sx = t.ox + s[i + 1], sz = t.oz + s[i + 3], d = Math.hypot(sx - x, sz - z);
        if (d < r) out.push({ x: sx, y: s[i + 2], z: sz, yaw: s[i + 4], d });
      }
    }
    return out.sort((a, b) => a.d - b.d);
  }

  /** Für den Prüfbericht: was geladen ist und was gerade gezeichnet wird. */
  stats() {
    let placed = 0, posters = 0, draws = 0;
    for (const t of this.tiles.values()) { placed += t.count; posters += t.posters; draws += t.posterMeshes.filter((m) => m.visible).length; }
    if (this.pools) { for (const p of this.pools) if (p?.mesh.visible) draws++; if (this.shadows.mesh.visible) draws++; }
    return { tiles: this.tiles.size, placed, posters, active: this.active, draws, triangles: this.triangles };
  }
}
