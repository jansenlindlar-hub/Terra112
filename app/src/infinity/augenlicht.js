// Zwei Augen als Taschenlampen.
//
//   Woher     aus den beiden wirklichen Augen des Wesens, wo immer die Haltung sie gerade hat (ein Mensch trägt zwei kleine Lampen an den Schläfen)
//   Wohin     dorthin, wohin ich schaue. Nah liegen zwei Flecken nebeneinander, in der Ferne laufen sie zusammen
//   Schatten  jedes Auge seine eigene Tafel („zwei Kegel“) oder eine gemeinsame aus der Mitte („sparsam“). Wände halten das Licht auf, auch auf der kleinsten Stufe
//   Wann      Auto: wenn es am Ort dunkel ist – Nacht, Innenraum, Höhle, Tiefe. Gemessen wird ohne das eigene Licht, darum schaltet es sich nie selbst aus. Oder Aus, oder An
//   Bündeln   kurz enger, heller, weiter
//   Staub     macht die Strahlen sichtbar: Scheiben quer zum Blick, die im Schatten dunkel bleiben

import * as THREE from '../../vendor/three.min.js';
import { AUGE, AUGE_GLSL, OHNE } from './augen_glsl.js';
import { neu } from './schalter.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), FACH = 'terra.infinity.augen', V = Array.from({ length: 8 }, () => new THREE.Vector3()), GRAD = Math.PI / 180;
export const ART = { auto: 'Automatisch', aus: 'Aus', an: 'An' };
const KARTE = { low: 256, medium: 512, high: 768 }, SCHEIBEN = { low: 7, medium: 12, high: 16 };

export class Augenlicht {
  constructor(app) {
    this.app = app; this.art = 'auto'; this.hell = 1; this.echt = null; this.k = 0; this.dunkel = 0; this.will = false; this.buendel = 0; this.buendelBis = 0; this.fest = null; this.O = [new THREE.Vector3(), new THREE.Vector3()]; this.D = [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, 1)]; this.ziel = new THREE.Vector3(); this.t = 0; this.zahl = { karten: 0 }; this.deckt = [1, 1]; this.matt = 1;          // deckt: ein Auge zuhalten; matt: von außen gedämpft (dunkelwesen.js)
    try { const j = JSON.parse(localStorage.getItem(FACH) || 'null'); if (j) { if (ART[j.art]) this.art = j.art; this.hell = klemm(Number(j.hell) || 1, 0.2, 1.8); this.echt = j.echt ?? null; } } catch { /* Vorgabe */ }
  }
  setze(w, x) { this[w] = x; try { localStorage.setItem(FACH, JSON.stringify({ art: this.art, hell: this.hell, echt: this.echt })); } catch { /* gilt bis zum Schließen */ } }
  /** Zwei getrennte Schatten? Ohne eigene Wahl: ab mittlerer Stufe */
  get zwei() { return this.echt ?? this.app.engine.level !== 'low'; }
  /** Für einige Sekunden enger, heller, weiter */
  buendle(an = true) { this.buendelBis = an ? this.t + 6 : 0; }
  get leuchtet() { return this.k > 0.02; }

  // ─────────────────────────────────────────────────────────────── Wie dunkel ist es hier? ──
  /** 0 hell … 1 finster, ohne das eigene Licht */
  _dunkelheit() {
    const { app } = this, P = app.player, w = app.world, H = P.hoehe, C = w.collision; if (P.erd) return 1; const nacht = w.own ? w.own.dunkel ?? 0 : w.env.state.night || 0; let himmel = 1;
    if (C.strahl && C.decke) { const y = P.pos.y + 0.8 * H, a = V[0].set(P.pos.x, y, P.pos.z), L = 7 * Math.max(1, H / 1.72); let frei = 0; const R = [[0, 1, 0, 3], [0.7, 0.7, 0, 1], [-0.7, 0.7, 0, 1], [0, 0.7, 0.7, 1], [0, 0.7, -0.7, 1], [0.95, 0.3, 0, 0.5], [-0.95, 0.3, 0, 0.5], [0, 0.3, 0.95, 0.5], [0, 0.3, -0.95, 0.5]]; let ges = 0; for (const [x, h, z, g] of R) { const b = V[1].set(a.x + x * L, a.y + h * L, a.z + z * L); ges += g; frei += g * C.strahl(a, b); } himmel = frei / ges; }
    let d = Math.max(nacht, klemm((0.62 - himmel) / 0.42, 0, 1) * (0.72 + 0.28 * nacht)); if (P.under && P.depth > 1) d = Math.max(d, 1 - Math.exp(-P.depth / 9));
    // Laternen und Fenster ringsum machen es heller
    let lampe = 0; for (const l of app.genesis?.spiel?.bauh?.nahL || []) lampe += (0.9 * l.s) / (1 + ((l.x - P.pos.x) ** 2 + (l.y - P.pos.y - H) ** 2 + (l.z - P.pos.z) ** 2) / 7); if (!w.own) lampe += w.tiles.lightAt?.(P.pos.x, P.pos.z)?.lamp || 0; return klemm(d - 0.55 * Math.min(1, lampe * nacht), 0, 1);
  }

  // ────────────────────────────────────────────────────────────────────── Ein Bild ──
  /** Kurz vor dem Zeichnen: Figur und Kamera stehen schon */
  bild(dt) {
    const { app } = this, P = app.player, rig = app.rig, A = app.avatars, cam = app.engine.camera; this.t += dt; const geht = neu.augen && P.spawned && app.world.active && !P.erd && !app.avatars.verborgen; if (geht && (this._dT = (this._dT || 0) - dt) < 0) { this._dT = 0.25; this.dunkel += (this._dunkelheit() - this.dunkel) * 0.6; if (this.dunkel > 0.48) this.will = true; else if (this.dunkel < 0.31) this.will = false; }
    const an = geht && (this.art === 'an' || (this.art === 'auto' && this.will)) ? 1 : 0; this.k += (an - this.k) * (1 - Math.exp(-dt * (an ? 1.9 : 3.2))); if (!an && this.k < 0.004) this.k = 0; const O = AUGE.uAugO.value, D = AUGE.uAugD.value; if (this.k <= 0.004) { O[0].w = O[1].w = 0; if (this.netz) this.netz.visible = false; if (A.krake && this._blickt) { A.krake.blick(null); this._blickt = false; } return; }
    const H = P.hoehe, m = H / 1.72, soll = this.t < this.buendelBis ? 1 : 0; this.buendel += (soll - this.buendel) * (1 - Math.exp(-dt * 5)); const b = this.buendel, aussen = (36 - 23 * b) * GRAD, innen = (12 - 8 * b) * GRAD, R = (22 + 22 * b) * m;
    // Ziel des Blicks: weit voraus auf der Linie durch die Bildmitte. Nur weich, damit nichts zittert
    const look = V[2].set(Math.sin(rig.bearing) * Math.cos(rig.pitch), -Math.sin(rig.pitch), -Math.cos(rig.bearing) * Math.cos(rig.pitch)), weit = V[3]; if (this.fest) weit.copy(this.fest); else if (app.guide?.active) weit.set(P.pos.x + Math.sin(P.heading) * 13 * m, P.pos.y + 0.55 * H, P.pos.z - Math.cos(P.heading) * 13 * m); else weit.copy(cam.position).addScaledVector(look, cam.position.distanceTo(V[4].set(P.pos.x, P.pos.y + 0.8 * H, P.pos.z)) + 13 * m);          // fest: eine Stelle, auf die der Blick gerichtet bleibt; führt die Regie die Kamera, schaut die Figur geradeaus
    if (this.ziel.distanceTo(weit) > 40 * m) this.ziel.copy(weit); else this.ziel.lerp(weit, 1 - Math.exp(-dt * 16));
    this._augen(H, m); if (A.krake) { A.krake.blick(this.ziel.x, this.ziel.y, this.ziel.z); this._blickt = true; }
    // Wie eine Pupille: Trifft der Blick etwas Nahes, geht das Licht zurück. Sonst wäre jede Wand aus zwei Metern weiß und jedes Gesicht ein Fleck
    if ((this._wT = (this._wT || 0) - dt) < 0) { this._wT = 0.12; this.weite = this._weite(m, R); } this._weich ??= this.weite; this._weich += (this.weite - this._weich) * (1 - Math.exp(-dt * (this.weite < this._weich ? 9 : 2.6))); const nah = 0.3 * (1 + (this._weich / ((3.1 + 2.4 * b) * m)) ** 2), st = this.k * this.hell * Math.min((6.5 + 7 * b) * (P.under ? 1.25 : 1), nah * (1 + 0.5 * b)); for (let i = 0; i < 2; i++) { this.D[i].copy(this.ziel).sub(this.O[i]).normalize(); O[i].set(this.O[i].x, this.O[i].y, this.O[i].z, st * this.matt * (this._dk = this._dk || [1, 1], this._dk[i] += (this.deckt[i] - this._dk[i]) * (1 - Math.exp(-dt * 14)), this._dk[i])); D[i].set(this.D[i].x, this.D[i].y, this.D[i].z, 0); }
    AUGE.uAugK.value.set(Math.cos(innen), Math.cos(aussen), R, (3.1 + 2.4 * b) * m); this._karten(H, R, aussen); this._staub(H, R, aussen, dt);
  }
  /** So weit reicht der Blick, bis er auf etwas trifft: Wand, Boden oder jemanden [m] */
  _weite(m, R) {
    const C = this.app.world.collision, o = V[5].copy(this.O[0]).add(this.O[1]).multiplyScalar(0.5), d = V[6].copy(this.ziel).sub(o).normalize(); let w = R; if (C.strahl) w = R * C.strahl(o, V[7].copy(o).addScaledVector(d, R));
    const S = this.app.genesis?.spiel?.schoepf, G = this.app.infinity?.dunkel?.glocke?.P, L = [...(S?.region?.leute?.L || []), ...(G ? Object.values(G).map((q) => q.q) : [])]; for (const q of L) { const x = q.x - o.x, z = q.z - o.z, l = Math.hypot(x, z); if (l < w && l > 0.2 * m && (x * d.x + z * d.z) / l > 0.9) w = l; } return Math.max(0.5 * m, w);
  }
  /** Wo sitzen die Augen gerade? */
  _augen(H, m) {
    const A = this.app.avatars, a = A.local, K = A.krake, P = this.app.player; if (K?.augen) { K.augen(this.O); if (Number.isFinite(this.O[0].x)) return; } const kopf = a?.figure?.bone?.('Bip01_Head'), f = V[5].set(Math.sin(P.heading), 0, -Math.cos(P.heading)), r = V[6].set(Math.cos(P.heading), 0, Math.sin(P.heading)), c = V[7]; if (kopf) { kopf.getWorldPosition(c); c.y += 0.07 * m; } else c.set(P.pos.x, P.pos.y + 0.92 * H * (1 - (P.duck || 0)), P.pos.z); if (P.firstPerson) c.set(P.pos.x, this.app.engine.camera.position.y, P.pos.z);
    for (let i = 0; i < 2; i++) this.O[i].copy(c).addScaledVector(r, (i ? -1 : 1) * 0.085 * m).addScaledVector(f, 0.13 * m);
  }

  // ─────────────────────────────────────────────────────────────────────── Schatten ──
  _lampe(S, zwei) {
    const r = this.app.engine.renderer, n = zwei ? 2 : 1; if (this.L?.S === S && this.L.n === n) return this.L; this.L?.ziel.depthTexture.dispose(); this.L?.ziel.dispose(); const ziel = new THREE.WebGLRenderTarget(S * n, S, { format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }), d = (ziel.depthTexture = new THREE.DepthTexture(S * n, S, THREE.UnsignedIntType)); d.format = THREE.DepthFormat; d.minFilter = d.magFilter = THREE.NearestFilter; d.compareFunction = null;
    const cams = Array.from({ length: n }, () => new THREE.PerspectiveCamera(60, 1, 0.1, 20)), F = cams.map(() => new THREE.Frustum()), PV = new THREE.Matrix4(), BI = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1), eins = Array.from({ length: n }, (_, i) => new THREE.Vector4(i, 0, 1, 1)), aus = new THREE.Vector2(n, 1);
    const shadow = { map: ziel, mapSize: new THREE.Vector2(S, S), camera: cams[0], autoUpdate: false, needsUpdate: true, matrix: new THREE.Matrix4(), radius: 1, isPointLightShadow: false, getFrameExtents: () => aus, getViewportCount: () => n, getViewport: (i) => eins[i], getCamera: (i) => cams[i], getFrustum: (i) => F[i], updateMatrices() {} }; this.L = { S, n, ziel, cams, licht: { name: 'augen', shadow, matrixWorld: new THREE.Matrix4(), isPointLight: false }, stell: (i, o, z, fov, nah, fern) => { const c = cams[i]; c.fov = fov; c.near = nah; c.far = fern; c.position.copy(o); c.up.set(0, Math.abs(z.y - o.y) > 0.97 * o.distanceTo(z) ? 0 : 1, Math.abs(z.y - o.y) > 0.97 * o.distanceTo(z) ? 1 : 0); c.lookAt(z); c.updateMatrixWorld(true); c.updateProjectionMatrix(); PV.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); F[i].setFromProjectionMatrix(PV); AUGE.uAugM.value[i].multiplyMatrices(BI, PV); } };
    // Der eigene Durchgang läuft vor den übrigen Schatten, im selben Bild. Die eigene Figur bleibt dabei draußen: Sie würde sich nur selbst blenden
    if (!r.shadowMap._mitAugen) { r.shadowMap._mitAugen = this; const sm = r.shadowMap, alt = sm.render; sm.render = (L, szene, kam) => { const I = sm._mitAugen; if (I.faellig && I.L && szene === I.app.engine.scene) { I.faellig = false; const u = sm.needsUpdate, e = sm.enabled, root = I.app.avatars.local?.root, v = root?.visible; sm.needsUpdate = sm.enabled = true; I.L.licht.shadow.needsUpdate = true; if (root) root.visible = false; try { alt.call(sm, [I.L.licht], szene, kam); I.zahl.karten++; } finally { if (root) root.visible = v; sm.needsUpdate = u; sm.enabled = e; } } alt.call(sm, L, szene, kam); }; } r.shadowMap._mitAugen = this; return this.L;
  }
  _karten(H, R, aussen) {
    const S = KARTE[this.app.engine.level] || 512, zwei = this.zwei, L = this._lampe(S, zwei), nah = Math.max(0.004, 0.075 * H), fov = Math.min(110, (aussen * 2) / GRAD + 10); if (zwei) for (let i = 0; i < 2; i++) L.stell(i, this.O[i], this.ziel, fov, nah, R); else L.stell(0, V[5].copy(this.O[0]).add(this.O[1]).multiplyScalar(0.5), this.ziel, fov, nah, R);
    AUGE.uAugN.value.set(nah, R, S, zwei ? 1 : 0); AUGE.tAug.value = L.ziel.depthTexture; this.faellig = true;
  }

  // ─────────────────────────────────────────────────────────────────── Strahlen im Staub ──
  _staub(H, R, aussen, dt) {
    const E = this.app.engine, n = SCHEIBEN[E.level] || 12; if (!this.netz) {
      const P = [], I = []; for (let k = 0; k < 16; k++) { const a = P.length / 3; P.push(-1, -1, k, 1, -1, k, 1, 1, k, -1, 1, k); I.push(a, a + 1, a + 2, a, a + 2, a + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
      this.U = { ...AUGE, uZahl: { value: n }, uVon: { value: 0 }, uBis: { value: 1 }, uDicht: { value: 0.05 }, uT: { value: 0 }, uGr: { value: 1 }, uMitte: { value: new THREE.Vector3() }, uWeit: { value: 1 } };
      this.netz = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide, vertexShader: /* glsl */`uniform float uZahl; uniform float uVon; uniform float uBis; uniform float uWeit; uniform vec3 uMitte; varying vec3 vW; varying float vK;
void main() { float u = (position.z + 0.5) / uZahl; if (u > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), h = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), v = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); vK = position.z; vec3 m = uMitte - v * dot(uMitte - cameraPosition, v); vW = m + v * mix(uVon, uBis, u) + (r * position.x + h * position.y) * uWeit; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
        fragmentShader: `precision highp float; ${AUGE_GLSL} uniform float uDicht; uniform float uT; uniform float uGr; varying vec3 vW; varying float vK;
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float nebel(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
void main() { float s = 0.0; for (int i = 0; i < 2; i++) { vec3 l; float a = augKegel(i, vW, l); if (a < 0.002) continue; s += a * augFrei(i, vW, 0.01 * uGr); } if (s < 0.0015) discard; vec3 q = vW / uGr; float n = 0.45 + 0.9 * nebel(q * 0.9 + vec3(0.05 * uT, 0.03 * uT, 0.0)) * nebel(q * 2.7 - vec3(0.0, 0.06 * uT, 0.04 * uT)), punkt = step(0.9962, h3(floor(q * 34.0 + vec3(0.6 * sin(uT * 0.3 + q.y), 0.35 * uT, 0.0)))) * 5.0; gl_FragColor = vec4(uAugF * s * uDicht * (n + punkt), 1.0); }` })); this.netz.frustumCulled = false; this.netz.renderOrder = 6; this.netz.castShadow = false; E.scene.add(this.netz); }
    const U = this.U, cam = E.camera, m = H / 1.72, l = Math.min(R, 11 * m), M = U.uMitte.value.copy(this.O[0]).add(this.O[1]).multiplyScalar(0.5).addScaledVector(this.D[0], l * 0.5), v = V[5].set(0, 0, -1).applyQuaternion(cam.quaternion), tief = V[6].copy(M).sub(cam.position).dot(v), halb = l * 0.5 * Math.max(0.35, Math.abs(this.D[0].dot(v))) + Math.sin(aussen) * l * 0.7; U.uVon.value = Math.max(cam.near * 1.5, tief - halb); U.uBis.value = Math.max(U.uVon.value + 0.01, tief + halb); U.uWeit.value = l * 0.62 + Math.tan(aussen) * l * 0.55; U.uZahl.value = n; U.uT.value = this.t; U.uGr.value = m; const nebel = this.app.world.own?.neblig ?? 0; U.uDicht.value = ((this.app.guide?.active ? 1.2 : 0.75) / n) * (this.app.player.under ? 0.5 : 0.12 + 0.14 * nebel) * (this.app.player.firstPerson ? 0.55 : 1); this.netz.visible = true; void dt;
  }
  weg() { this.k = 0; this.faellig = false; AUGE.uAugO.value[0].w = AUGE.uAugO.value[1].w = 0; AUGE.tAug.value = OHNE; this.L?.ziel.dispose(); this.L = null; this.netz?.removeFromParent(); }
}
