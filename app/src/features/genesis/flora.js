// Bewuchs einer Welt, deren Arten sich niemand ausgedacht hat.
//
// Jede Art kommt von GENESIS als Netz in zwei Fassungen (bis 6000 und bis 350 Dreiecke) und mit einem Programm, das sagt, wo
// sie gern steht. Damit ein Telefon ganze Wälder davon zeichnen kann, gibt es eine dritte Fassung: ein Bild der Art, einmal
// aufgenommen, als Fläche aus zwei Dreiecken. Ganz nah das volle Netz, dann das einfache, weiter weg das Bild.
//
// Wo etwas steht, wird nicht gespeichert: Es folgt aus dem Ort (fester Zufall je Feld). Man kann weggehen und wiederkommen,
// und dieselbe Pflanze steht noch da – solange GENESIS sie nicht verändert hat.

import * as THREE from '../../../vendor/three.min.js';
import { patchMaterial } from '../../render/atmosphere.js';
import { base } from '../../render/materials/common.js';

// Größenklassen: Feldgröße, Sichtweite, volles Netz bis, einfaches Netz bis (Meter)
const CLASS = [
  { min: 4.5, cell: 128, far: 1500, full: 42, lod: 230 },
  { min: 1.4, cell: 64, far: 470, full: 22, lod: 105 },
  { min: 0.35, cell: 32, far: 150, full: 9, lod: 34 },
  { min: 0, cell: 16, far: 52, full: 4.6, lod: 12.5 },
];
const COLS = 8, ROWS = 10, TILE = 128, REC = 8, MAX_FULL = 20, MAX_LOD = 200;
const hash = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };

const WIND_PARS = 'uniform float uTime;\nuniform float uWind;\nuniform float uSea;\nuniform vec4 uKind;\n';     // uKind: Höhe, Nachgiebigkeit, Leuchten, Wuchs
const MESH_BEGIN = /* glsl */ `
vec3 transformed = vec3(position) * uKind.w;
{ vec3 ip = instanceMatrix[3].xyz; float ph = dot(ip.xz, vec2(0.13, 0.17)), q = clamp(position.y / max(uKind.x, 0.01), 0.0, 1.2); q *= q;
  float wet = step(ip.y, uSea - 0.6), wv = mix(sin(uTime * 1.25 + ph) * 0.6 + sin(uTime * 2.7 + ph * 2.1 + position.y * 0.6) * 0.3, sin(uTime * 0.55 + ph * 0.6 - position.y * 0.5) + 0.4 * sin(uTime * 0.9 + ph), wet);
  transformed.xz += vec2(0.8, 0.6) * (wv * q * uKind.x * mix(0.055 * uKind.y * uWind, 0.16 * (0.3 + uKind.y), wet)); }   // unter Wasser wiegt die Dünung, nicht der Wind
`;
const GLOW = 'totalEmissiveRadiance += diffuseColor.rgb * uKind.z * (0.04 + 0.62 * uNight) * (0.72 + 0.28 * sin(uTime * 0.6 + dot(vTerraWPos.xz, vec2(0.21, 0.17))));\n';

const CARD_PARS = 'attribute vec4 aAt;\nattribute vec4 aHow;\nuniform float uTime;\nuniform float uWind;\nvarying vec2 vCard;\nvarying vec2 vTile;\nvarying float vGlow;\n';   // aAt: Ort, Größe · aHow: Kachel, Spiegelung, Zufall, Leuchten
const CARD_BEGIN = /* glsl */ `
vec3 cR = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
float cW = sin(uTime * 1.25 + dot(aAt.xz, vec2(0.13, 0.17))) * position.y * position.y * 0.03 * uWind;
vec3 transformed = aAt.xyz + cR * ((position.x * aHow.y + cW) * aAt.w) + vec3(0.0, position.y * aAt.w, 0.0);
vCard = vec2(position.x + 0.5, position.y); vTile = vec2(mod(aHow.x, ${COLS}.0), floor(aHow.x / ${COLS}.0)); vGlow = aHow.w;
`;

export class Flora {
  /** @param {object} o { scene, engine, h: (x, z) → Höhe, level: Höhe des Wasserspiegels – von dort rechnen die Arten } */
  constructor({ scene, engine, h, level = 0 }) {
    this.scene = scene; this.engine = engine; this.h = h; this.level = level; this.group = new THREE.Group(); scene.add(this.group);
    this.kinds = []; this.cells = CLASS.map(() => new Map()); this.shared = { uTime: { value: 0 }, uWind: { value: 1 }, uSea: { value: level } };
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this._d = new THREE.Vector3(); this._clock = 0; this._at = new THREE.Vector3(1e9, 0, 0); this._dir = new THREE.Vector3();
    this.stats = { full: 0, lod: 0, cards: 0, tris: 0 }; this.todo = [];
    this._atlas(); this._cards();
  }

  get scale() { const id = this.engine.level; return this.engine.floraReach ?? (id === 'low' ? 0.6 : id === 'high' ? 1.35 : 1); }

  // ───────────────────────────────────────────────────── Bilder der Arten ──

  _atlas() {
    this.rt = new THREE.WebGLRenderTarget(COLS * TILE, ROWS * TILE, { depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    this.shot = new THREE.Scene(); this.lens = new THREE.OrthographicCamera(-1, 1, 1, 0, -50, 50); this.fresh = true;
    // Aufnahme: Farbe (als Wurzel gespeichert, damit dunkle Töne nicht stufen) mit etwas eigener Verschattung
    this.film = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'attribute vec3 color; varying vec3 vC; varying vec3 vN; void main(){ vC = color; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec3 vC; varying vec3 vN; void main(){ float u = normalize(vN + 1e-5).y; gl_FragColor = vec4(sqrt(clamp(vC * (0.72 + 0.28 * abs(u)), 0.0, 1.0)), 1.0); }' });
  }

  _picture(k) {
    const r = this.engine.renderer, t = r.getRenderTarget(), auto = r.autoClear, S = k.size, x = (k.tile % COLS) * TILE, y = Math.floor(k.tile / COLS) * TILE;
    this.lens.left = -S / 2; this.lens.right = S / 2; this.lens.top = S; this.lens.bottom = 0; this.lens.near = -S * 2; this.lens.far = S * 2; this.lens.updateProjectionMatrix(); this.lens.rotation.set(0, 0.6, 0); this.lens.updateMatrixWorld();
    const m = new THREE.Mesh(k.full.geometry, this.film); m.frustumCulled = false; this.shot.add(m);
    const c = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(), pad = 3, sh = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; r.autoClear = false; r.setClearColor(0x000000, 0);
    if (this.fresh) { this.fresh = false; this.rt.viewport.set(0, 0, this.rt.width, this.rt.height); this.rt.scissorTest = false; r.setRenderTarget(this.rt); r.clear(true, true, true); }
    this.rt.scissorTest = true; this.rt.scissor.set(x, y, TILE, TILE); this.rt.viewport.set(x + pad, y + pad, TILE - pad * 2, TILE - pad * 2); r.setRenderTarget(this.rt); r.clear(true, true, true); r.render(this.shot, this.lens);
    r.setRenderTarget(t); r.autoClear = auto; r.setClearColor(c, a); r.shadowMap.needsUpdate = sh; this.shot.remove(m); this.rt.scissorTest = false; this.rt.viewport.set(0, 0, this.rt.width, this.rt.height);
  }

  _cards() {
    const max = this.maxCards = this.engine.level === 'high' ? 26000 : this.engine.level === 'low' ? 5000 : 14000, g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.how = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.at.setUsage(THREE.DynamicDrawUsage); this.how.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aAt', this.at); g.setAttribute('aHow', this.how); g.instanceCount = 0;
    const mat = patchMaterial(base({ alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85 }), {
      key: 'gen-card', uniforms: { ...this.shared, tKinds: { value: this.rt.texture } }, vertexPars: CARD_PARS, vertexBegin: CARD_BEGIN,
      fragmentPars: 'uniform sampler2D tKinds;\nvarying vec2 vCard;\nvarying vec2 vTile;\nvarying float vGlow;\n',
      fragmentColor: /* glsl */ `
vec2 cu = (vTile + mix(vec2(${(3 / TILE).toFixed(5)}), vec2(${(1 - 3 / TILE).toFixed(5)}), clamp(vCard, 0.0, 1.0))) / vec2(${COLS}.0, ${ROWS}.0);
vec4 cc = texture2D(tKinds, cu); diffuseColor.a = cc.a; diffuseColor.rgb *= cc.rgb * cc.rgb / max(cc.a * cc.a, 0.05); tSkyVis = 0.62 + 0.38 * vCard.y;
totalEmissiveRadiance += diffuseColor.rgb * vGlow * (0.04 + 0.62 * uNight);`,
      // beleuchtet wie eine runde Krone, nicht wie eine Tafel
      fragmentNormal: 'normal = normalize(vec3((vCard.x - 0.5) * 1.3, (vCard.y - 0.35) * 1.1 + 0.25, 0.75));\n',
    });
    this.cards = new THREE.Mesh(g, mat); this.cards.frustumCulled = false; this.cards.receiveShadow = true; this.group.add(this.cards);
  }

  // ─────────────────────────────────────────────────────────────── Arten ──

  /** Übernimmt die Arten eines Schnappschusses. Unveränderte bleiben stehen; neue wachsen heran. @param {boolean} calm true: alles ist schon ausgewachsen */
  setKinds(arten, calm = false) {
    const old = new Map(this.kinds.map((k) => [k.id, k])), used = new Set(), next = [];
    for (const a of arten.slice(0, COLS * ROWS)) { const sig = a.quelltext + a.dichte + a.name; const k = old.get(a.id); if (k && k.sig === sig) { next.push(k); used.add(k.tile); old.delete(a.id); } }
    const free = []; for (let i = 0; i < COLS * ROWS; i++) if (!used.has(i)) free.push(i);
    const keep = new Set(next.map((k) => k.id)), dirty = new Set();
    for (const k of old.values()) { dirty.add(k.cls); this._drop(k); }
    this.todo = []; for (const a of arten.slice(0, COLS * ROWS)) if (!keep.has(a.id)) this.todo.push({ a, tile: free.shift(), calm });
    this.kinds = next; for (const c of dirty) this.cells[c].clear();
    this._clock = 0;
  }

  _drop(k) { this.group.remove(k.full, k.lod); k.full.geometry.dispose(); k.lod.geometry.dispose(); k.full.material.dispose(); k.full.dispose(); k.lod.dispose(); }

  /** Eine Art fertig machen: Netze, Bild, Material. Rund zehn Millisekunden – deshalb höchstens eine je Bild. */
  _grow({ a, tile, calm }) {
    const height = a.height, radius = a.radius, cls = CLASS.findIndex((c) => height >= c.min), size = Math.max(radius * 2, height) * 1.05, kind = { value: new THREE.Vector4(height, a.art === 'pflanze' ? a.wind ?? 0.4 : 0, Math.min(1, a.glow || 0), calm ? 1 : 0.02) };
    const geo = (m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.normal, 3)); g.setAttribute('color', new THREE.BufferAttribute(m.color, m.color.length / (m.position.length / 3), true)); g.setIndex(new THREE.BufferAttribute(m.index, 1)); return g; };
    const mat = patchMaterial(base({ vertexColors: true, side: THREE.DoubleSide, roughness: a.art === 'pflanze' ? 0.72 : 0.85 }), { key: 'gen-kind', uniforms: { ...this.shared, uKind: kind }, vertexPars: WIND_PARS, vertexBegin: MESH_BEGIN, fragmentPars: 'uniform vec4 uKind;\n', fragmentColor: GLOW });
    const inst = (g, n) => { const m = new THREE.InstancedMesh(g, mat, n); m.count = 0; m.visible = false; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.receiveShadow = true; m.castShadow = height > 0.3; this.group.add(m); return m; };
    const k = { id: a.id, sig: a.quelltext + a.dichte + a.name, a, tile, cls, height, radius, size, kind, glow: Math.min(1, a.glow || 0), full: inst(geo(a.mesh), MAX_FULL), lod: inst(geo(a.lod), MAX_LOD), dichte: a.dichte, gang: a.gang || null, solid: a.art !== 'pflanze' ? radius * 0.85 : height > 3 ? Math.min(0.5, radius * 0.12 + 0.08) : 0, tris: [a.mesh.index.length / 3, a.lod.index.length / 3], seed: hash(a.id.length, a.id.charCodeAt(0), a.id.charCodeAt(a.id.length - 1)) };
    this._picture(k); this.kinds.push(k); this.cells[cls].clear();
    return k;
  }

  // ──────────────────────────────────────────────────────────── Verteilen ──

  /** Ein Feld besiedeln: Kandidaten nach Dichte, dann fragt jede Art ihr eigenes Heimatprogramm. */
  _sow(cls, cx, cz) {
    const C = CLASS[cls], out = [], h = this.h, ha = (C.cell * C.cell) / 1e4;
    for (let i = 0; i < this.kinds.length; i++) {
      const k = this.kinds[i]; if (k.cls !== cls) continue;
      let s = hash(cx, cz, k.seed + k.tile * 7919); const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return (s >>> 0) / 4294967296; };
      const want = Math.min(k.dichte * ha, 260), n = Math.floor(want + rnd());
      for (let j = 0; j < n; j++) {
        const x = (cx + rnd()) * C.cell, z = (cz + rnd()) * C.cell, r1 = rnd(), r2 = rnd(), r3 = rnd(), Y = h(x, z), y = Y - this.level;
        if (!(y >= 0.25 || y <= -1.2)) continue;              // in der Brandung wächst nichts
        const sl = Math.hypot(h(x + 1.5, z) - Y, h(x, z + 1.5) - Y) / 1.5, wet = Math.min(1, Math.max(0, 0.78 - y / 620 - sl * 0.35));
        if (r2 > k.a.habitat(y, sl, wet, r1)) continue;
        out.push(x, Y - Math.min(0.3, k.radius * 0.12) * Math.min(1, sl) - 0.02, z, 0.72 + 0.56 * r3, r1 * 6.2832, i, r2 * 1.7 % 1, 0);
      }
    }
    return Float32Array.from(out);
  }

  /** Höchster Wipfel nahe einer Stelle – für den Piloten der Touren. */
  treeTop(x, z, r = 3) {
    let top = -Infinity; const C = CLASS[0], cx = Math.floor(x / C.cell), cz = Math.floor(z / C.cell);
    for (let a = cx - 1; a <= cx + 1; a++) for (let b = cz - 1; b <= cz + 1; b++) { const d = this.cells[0].get(`${a},${b}`)?.d; if (d) for (let i = 0; i < d.length; i += REC) { const k = this.kinds[d[i + 5]]; if (k && Math.hypot(d[i] - x, d[i + 2] - z) < k.radius * d[i + 3] + r) top = Math.max(top, d[i + 1] + k.height * d[i + 3]); } }
    return top;
  }

  /** Schiebt einen Kreis aus Stämmen und Steinen. @returns {boolean} ob etwas im Weg stand */
  pushOut(pos, r, feetY = -1e9) {
    let hit = false;
    for (let c = 0; c < 3; c++) {
      const C = CLASS[c], cx = Math.floor(pos.x / C.cell), cz = Math.floor(pos.z / C.cell);
      for (let a = cx - 1; a <= cx + 1; a++) for (let b = cz - 1; b <= cz + 1; b++) {
        const d = this.cells[c].get(`${a},${b}`)?.d; if (!d) continue;
        for (let i = 0; i < d.length; i += REC) { const k = this.kinds[d[i + 5]]; if (!k?.solid || feetY > d[i + 1] + k.height * d[i + 3]) continue; const R = k.solid * d[i + 3] + r, dx = pos.x - d[i], dz = pos.z - d[i + 2], l = Math.hypot(dx, dz); if (l < R && l > 1e-4) { pos.x += (dx / l) * (R - l); pos.z += (dz / l) * (R - l); hit = true; } }
      }
    }
    return hit;
  }

  /** Auffällige Arten in der Nähe, für die Namensschilder. */
  /** Alles, was gerade an Land steht: fn(x, z, Höhe in Metern). */
  each(fn) { for (let c = 0; c < 3; c++) for (const cell of this.cells[c].values()) { const d = cell.d; if (d) for (let i = 0; i < d.length; i += REC) if (d[i + 1] > 0) fn(d[i], d[i + 2], this.kinds[d[i + 5]]?.height || 1); } }

  nearby(x, z, range = 60, max = 3) {
    const best = new Map();
    for (let c = 0; c < 3; c++) for (const cell of this.cells[c].values()) { const d = cell.d; if (!d) continue; for (let i = 0; i < d.length; i += REC) { const l = Math.hypot(d[i] - x, d[i + 2] - z); if (l > range) continue; const k = this.kinds[d[i + 5]]; if (!k) continue; const b = best.get(k.id); if (!b || l < b.d) best.set(k.id, { k, d: l, x: d[i], y: d[i + 1] + k.height * d[i + 3], z: d[i + 2] }); } }
    return [...best.values()].sort((a, b) => a.d / (1 + a.k.height) - b.d / (1 + b.k.height)).slice(0, max);
  }

  // ──────────────────────────────────────────────────────────── Ein Bild ──

  update(dt, cam, player, wind = 1, ms = 2) {
    this.shared.uTime.value += dt; this.shared.uWind.value = wind;
    if (this.todo.length) this._grow(this.todo.shift());
    for (const k of this.kinds) if (k.kind.value.w < 1) k.kind.value.w = Math.min(1, k.kind.value.w + dt / 5);
    // fehlende Felder besiedeln, nächste zuerst
    const px = cam.position.x, pz = cam.position.z, q = this.scale; let made = false;
    if (!this.todo.length) for (let c = 0; c < 4; c++) {
      const stop = performance.now() + ms / 4;
      const C = CLASS[c], R = C.far * q, n = Math.ceil(R / C.cell), cx = Math.floor(px / C.cell), cz = Math.floor(pz / C.cell), M = this.cells[c]; if (cam.position.y - this.h(px, pz) > R * 1.4) continue;
      if (this[`_ring${c}`]?.n !== n) { const L = []; for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { const d = Math.hypot(a, b); if (d <= n + 0.3) L.push([a, b, d]); } L.sort((u, v) => u[2] - v[2]); this[`_ring${c}`] = { n, L }; }
      for (const [a, b] of this[`_ring${c}`].L) { const key = `${cx + a},${cz + b}`; let e = M.get(key); if (!e) { M.set(key, (e = { d: this._sow(c, cx + a, cz + b), x: (cx + a + 0.5) * C.cell, z: (cz + b + 0.5) * C.cell })); made = true; if (performance.now() > stop) break; } }
      if (M.size > (n * 2 + 1) ** 2 * 1.6) for (const [key, e] of M) if (Math.hypot(e.x - px, e.z - pz) > R + C.cell * 2) M.delete(key);
    }
    if (this.kinds.some((k) => k.gang)) this._roam(cam);
    this._clock -= dt; cam.getWorldDirection(this._dir);
    if (this._clock > 0 && this._at.distanceTo(cam.position) < 1.2 && (this._last?.dot(this._dir) ?? 0) > 0.985) return;
    this._clock = made ? 0.12 : 0.4; this._at.copy(cam.position); (this._last || (this._last = new THREE.Vector3())).copy(this._dir);
    this._gather(cam, q);
  }

  /**
   * Wesen: bewegen sich jedes Bild. Ihr Weg ist eine Funktion der Zeit um ihren Heimatort – nichts muss gespeichert werden,
   * und zwei Besucher sähen dasselbe. Im Wasser schwimmen sie zwischen Grund und Oberfläche.
   */
  _roam(cam) {
    const t = (this.shared.uTime.value + 1000), px = cam.position.x, py = cam.position.y, pz = cam.position.z, m = this._m, e = this._e, p = this._p, s = this._s;
    for (const k of this.kinds) {
      if (!k.gang) continue; const C = CLASS[k.cls], R = Math.min(C.lod * this.scale * 1.6, 160), G = k.gang, A = 2 + G.speed * 9, w = Math.max(0.03, G.speed / A); let nf = 0, nl = 0;
      for (const cell of this.cells[k.cls].values()) {
        if (Math.hypot(cell.x - px, cell.z - pz) > R + C.cell) continue; const d = cell.d;
        for (let i = 0; i < d.length; i += REC) {
          if (this.kinds[d[i + 5]] !== k) continue; const a = d[i + 4], q = 0.6 + d[i + 6], b = (0.35 + G.turn) * w * 2.3;
          const x = d[i] + A * (Math.sin(t * w * q + a) + 0.45 * Math.sin(t * b + a * 3.1)), z = d[i + 2] + A * (Math.cos(t * w * q * 0.93 + a * 1.7) + 0.45 * Math.cos(t * b * 0.9 + a)), vx = A * (w * q * Math.cos(t * w * q + a) + 0.45 * b * Math.cos(t * b + a * 3.1)), vz = -A * (w * q * 0.93 * Math.sin(t * w * q * 0.93 + a * 1.7) + 0.45 * b * 0.9 * Math.sin(t * b * 0.9 + a));
          const l = Math.hypot(x - px, z - pz); if (l > R) continue; const L0 = this.level, g = this.h(x, z) - L0, home = d[i + 1] - L0; let y;
          if (home < -1.2) { if (g > -1.4) continue; const F = k.a.schwebt || [0.4, -g * 0.8]; y = Math.min(-0.9, g + F[0] + (F[1] - F[0]) * d[i + 6] + (F[1] > 0.6 ? Math.sin(t * 0.5 + a) * 0.45 : 0)); } else { if (g < 0.2) continue; y = g + G.hop * k.height * 0.6 * Math.abs(Math.sin(t * (2.2 + G.speed) + a * 5)); }
          y += L0; if (Math.abs(y - py) > R) continue;
          e.set(0, Math.atan2(vx, vz), Math.sin(t * 2.1 + a) * 0.07); m.compose(p.set(x, y, z), this._q.setFromEuler(e), s.setScalar(d[i + 3]));
          if (l < C.full * 1.5 && nf < MAX_FULL) m.toArray(k.full.instanceMatrix.array, 16 * nf++); else if (nl < MAX_LOD) m.toArray(k.lod.instanceMatrix.array, 16 * nl++);
        }
      }
      for (const [msh, c] of [[k.full, nf], [k.lod, nl]]) { msh.count = c; msh.visible = c > 0; if (c) { msh.instanceMatrix.clearUpdateRanges(); msh.instanceMatrix.addUpdateRange(0, c * 16); msh.instanceMatrix.needsUpdate = true; } }
    }
  }

  /** Verteilt alle Pflanzen in Sicht auf die drei Fassungen. */
  _gather(cam, q) {
    const K = this.kinds, px = cam.position.x, py = cam.position.y, pz = cam.position.z, D = this._dir, A = this.at.array, H = this.how.array, half = Math.min(1.45, Math.atan(Math.tan((cam.fov * Math.PI) / 360) * Math.max(1, cam.aspect) * 1.05) + 0.34), cos = Math.cos(half); let n = 0;
    for (const k of K) k.nf = k.nl = 0;
    const m = this._m, qu = this._q, e = this._e, p = this._p, s = this._s;
    for (let c = 0; c < 4; c++) {
      const C = CLASS[c], R = C.far * q, rad = C.cell * 0.75, full2 = (C.full * q) ** 2, lod2 = (C.lod * q) ** 2, R2 = R * R;
      for (const cell of this.cells[c].values()) {
        const d = cell.d; if (!d.length) continue; const cx = cell.x - px, cz = cell.z - pz, cd = Math.hypot(cx, cz); if (cd > R + rad) continue;
        if (cd > rad * 1.6) { const y = d[1] - py, l = Math.hypot(cd, y), a = (cx * D.x + y * D.y + cz * D.z) / l; if (a < Math.cos(Math.min(3.1, half + Math.asin(Math.min(1, (rad * 1.3) / l))))) continue; }
        for (let i = 0; i < d.length; i += REC) {
          const k = K[d[i + 5]]; if (!k || k.gang) continue; const x = d[i] - px, y = d[i + 1] - py, z = d[i + 2] - pz, d2 = x * x + y * y + z * z; if (d2 > R2) continue;
          const l = Math.sqrt(d2); if (l > 6 + k.size && (x * D.x + y * D.y + z * D.z) / l < cos - k.size / l) continue;
          if (l > R * 0.36 && d[i + 6] > 1.25 - (l / R) * 0.95) continue;                       // in der Ferne ausdünnen
          const grow = d[i + 3];
          if ((d2 < full2 && k.nf < MAX_FULL) || (d2 < lod2 && k.nl < MAX_LOD)) {
            e.set(Math.sin(d[i + 4] * 3) * 0.06, d[i + 4], Math.cos(d[i + 4] * 5) * 0.06); m.compose(p.set(d[i], d[i + 1], d[i + 2]), qu.setFromEuler(e), s.setScalar(grow));
            if (d2 < full2 && k.nf < MAX_FULL) m.toArray(k.full.instanceMatrix.array, 16 * k.nf++); else m.toArray(k.lod.instanceMatrix.array, 16 * k.nl++);
          } else if (n < this.maxCards) { const o = n++ * 4, w = k.kind.value.w; A[o] = d[i]; A[o + 1] = d[i + 1]; A[o + 2] = d[i + 2]; A[o + 3] = k.size * grow * w; H[o] = k.tile; H[o + 1] = d[i + 4] > 3.14 ? 1 : -1; H[o + 2] = d[i + 6]; H[o + 3] = k.glow; }
        }
      }
    }
    const S = this.stats; S.full = S.lod = S.tris = 0; S.cards = n;
    for (const k of K) if (!k.gang) for (const [msh, c, t] of [[k.full, k.nf, k.tris[0]], [k.lod, k.nl, k.tris[1]]]) { msh.count = c; msh.visible = c > 0; if (c) { msh.instanceMatrix.clearUpdateRanges(); msh.instanceMatrix.addUpdateRange(0, c * 16); msh.instanceMatrix.needsUpdate = true; S.tris += c * t; } }
    for (const k of K) { S.full += k.nf; S.lod += k.nl; }
    const g = this.cards.geometry; g.instanceCount = n; for (const a of [this.at, this.how]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } this.cards.visible = n > 0; S.tris += n * 2;
  }

  dispose() { for (const k of this.kinds) this._drop(k); this.kinds = []; for (const c of this.cells) c.clear(); this.cards.geometry.dispose(); this.cards.material.dispose(); this.rt.dispose(); this.film.dispose(); this.scene.remove(this.group); }
}
