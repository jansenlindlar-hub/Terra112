// Umschau: Worauf steht das Wesen, und wie sieht es dort aus? Danach färbt es sich, wenn es stillsitzt (wesen.js, natürliche Tarnung).
//
// Es gibt drei Arten von Boden, und jede bringt ihr eigenes Stück Hautstoff mit:
//   unten   Die Unterwelt nennt Bildschicht, Kachelgröße und Tönung des Bodens (world.own.grund). Sie werden von drei Seiten in Weltkoordinaten
//           aufgelegt, darum läuft das Muster ohne Naht vom Boden auf den Körper. Auch das Licht ist dort ein eigenes; die Haut rechnet mit demselben
//           (licht()), und das gilt genauso für die Verfolger.
//   oben    Der Boden von GENESIS ist ein Programm. Dasselbe Programm rechnet hier auf der Haut, an der Stelle unter dem Körper (weiter oben ein Stück
//           weiter außen). Die feine Körnung liegt an den Flanken von der Seite auf, sonst zöge sie Streifen.
//   erde    Dort gibt es nur das fertige Bild. Vier Farben rund um die Füße werden daraus gelesen und zu Flecken gemischt.
//
// Oben und auf der Erde werden Haut und Boden verschieden beleuchtet, und das verriete den Umriss. Deshalb liest die Umschau ein paar Bildpunkte vom Boden ringsum und von
// der Haut aus dem letzten Bild (ein Streifen von 48 Punkten, ohne zu warten) und gleicht den Unterschied aus. Was sie je Boden gelernt hat, merkt sie sich.

import * as THREE from '../../vendor/three.min.js';
import { isPBR } from '../render/materials/common.js';
import { GROUND_LIB_GLSL } from '../render/materials/ground.js';
import { LAYER, groundLib } from '../render/materials/ground-library.js';
import { GRUND } from './wesen_haut.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), N = 48, hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };

const UNTEN = /* glsl */ `
uniform vec4 uGu; uniform vec3 uGt;
void wGrund(vec3 P, vec3 N, float h, out vec3 c, out float rauh, out vec3 ab, out float hoch) {
  vec3 q = P / uGu.y, bl = pow(abs(N), vec3(5.0)); bl /= bl.x + bl.y + bl.z; vec2 ux = q.zy + vec2(0.17, 0.0), uy = q.xz, uz = q.xy + vec2(0.61, 0.33); vec3 sg = vec3(N.x < 0.0 ? -1.0 : 1.0, 1.0, N.z > 0.0 ? 1.0 : -1.0); ux.x *= -sg.x; uz.x *= sg.z; ux.y = -ux.y; uz.y = -uz.y; vec2 ax = dFdx(q.zy), bx = dFdy(q.zy), ay = dFdx(uy), by = dFdy(uy), az = dFdx(q.xy), bz = dFdy(q.xy);
  vec4 a = vec4(0.5), b = a, d = a, A = vec4(0.0), B = A, D = A; if (bl.x > 0.03) { a = textureGrad(tFo, vec3(ux, uGu.x), ax, bx); A = textureGrad(tFa, vec3(ux, uGu.x), ax, bx); } if (bl.y > 0.03) { b = textureGrad(tFo, vec3(uy, uGu.x), ay, by); B = textureGrad(tFa, vec3(uy, uGu.x), ay, by); } if (bl.z > 0.03) { d = textureGrad(tFo, vec3(uz, uGu.x), az, bz); D = textureGrad(tFa, vec3(uz, uGu.x), az, bz); }
  vec3 hh = bl * (0.3 + vec3(a.a, b.a, d.a)); float mx = max(hh.x, max(hh.y, hh.z)) - 0.12; hh = max(hh - mx, 0.0); hh /= hh.x + hh.y + hh.z; vec4 fa = A * hh.x + B * hh.y + D * hh.z; c = fa.rgb * fa.rgb * uGt * 2.0 * mix(0.4, 1.0, fa.a); rauh = a.b * hh.x + b.b * hh.y + d.b * hh.z; hoch = a.a * hh.x + b.a * hh.y + d.a * hh.z; vec2 na = a.xy * 2.0 - 1.0, nb = b.xy * 2.0 - 1.0, nc = d.xy * 2.0 - 1.0; ab = vec3(0.0, -na.y, -sg.x * na.x) * hh.x + vec3(nb.x, 0.0, nb.y) * hh.y + vec3(sg.z * nc.x, -nc.y, 0.0) * hh.z;
}
`;

const ERDE = /* glsl */ `
uniform vec3 uGf[4];
void wGrund(vec3 P, vec3 N, float h, out vec3 c, out float rauh, out vec3 ab, out float hoch) { vec2 p = P.xz + N.xz * h; float a = terraNoise(p * 2.3), b = terraNoise(p * 6.7 + 9.0), d = terraNoise(p * 19.0 + 4.0), e = terraNoise(p * 47.0); c = mix(mix(uGf[0], uGf[1], smoothstep(0.35, 0.65, a * 0.6 + d * 0.4)), mix(uGf[2], uGf[3], smoothstep(0.4, 0.62, d * 0.6 + e * 0.4)), smoothstep(0.42, 0.58, b)) * (0.8 + 0.4 * e); rauh = 0.92; ab = vec3(0.0); hoch = 0.5 * d + 0.5 * e; }
`;

/** Kennt niemand das Licht dort unten, bringt der Stoff seine Bilder selbst mit */
const BILDER = 'uniform highp sampler2DArray tFa, tFo;', KERN = (k) => `#define SCHATTEN 5\n#define STRAHLEN 5\n#define NEBEL 1.0\n${k}`;

/** Der Boden von GENESIS als Hautstoff: Wiese, Blüten, Fels und Sand in den Farben der Welt (features/genesis/boden.js), einfacher gerechnet; am Grund des Meeres dessen eigene Farben. O: Teile der besonderen Orte, M: features/genesis/meer/grund.js */
const oben = (sea, lib, O, M) => /* glsl */ `
uniform vec3 uGn; uniform vec3 uWk[10]; ${O ? O.ORT_PARS : ''}${M ? M.BEWUCHS_GLSL + M.GRUNDFARBE_GLSL.replace(/uKl/g, 'uWk') : ''}
${lib ? `${GROUND_LIB_GLSL}
void wKorn(int L, float w, vec2 p, vec2 dx, vec2 dy, inout float lum, inout vec2 nrm, inout float rgh, inout float ho) { if (w < 0.01) return; vec4 sc = uLayerScale[L]; float fl = float(L); const vec3 K = vec3(0.2126, 0.7152, 0.0722); vec4 c = textureGrad(tGroundColor, vec3(p * sc.xy, fl), dx * sc.xy, dy * sc.xy); vec3 d = textureGrad(tGroundColor, vec3(vec2(0.8 * p.x - 0.6 * p.y, 0.6 * p.x + 0.8 * p.y) * sc.xy * 0.19 + 0.3, fl), dx * sc.xy * 0.19, dy * sc.xy * 0.19).rgb; vec4 n = textureGrad(tGroundNR, vec3(p * sc.xy, fl), dx * sc.xy, dy * sc.xy); float a = max(dot(uLayerAvg[L].rgb, K), 0.012); lum += w * mix(1.0, dot(c.rgb, K) / a, 0.85) * mix(1.0, dot(d, K) / a, 0.5); nrm += w * (n.xy * 2.0 - 1.0); rgh += w * n.z; ho += w * c.a; }` : ''}
void wGrund(vec3 P, vec3 N, float h, out vec3 c, out float rauh, out vec3 ab, out float hoch) {
  vec3 vTerraWPos = vec3(P.xz + N.xz * h * 0.45, P.y - h).xzy, tNormalW = vec3(0.0), totalEmissiveRadiance = vec3(0.0); float tRough = 0.92; hoch = 0.5;
  vec3 gwN = normalize(uGn); float gwS = length(gwN.xz) / max(gwN.y, 0.08), gwH = vTerraWPos.y - ${sea.toFixed(2)}, gwF = clamp(0.78 - gwH / 620.0 - gwS * 0.35, 0.0, 1.0); vec2 gp = vTerraWPos.xz; float gw1 = terraNoise(gp * 0.13), gw2 = terraNoise(gp * 0.9 + 7.0), gw3 = terraNoise(gp * 0.031 + 3.0), riff = 0.0;
  vec3 gwC = mix(mix(uWk[0], uWk[1], clamp(0.25 + 0.7 * gw1, 0.0, 1.0)), uWk[2], 0.5 * smoothstep(0.45, 0.8, gw2)); { vec2 q = gp * 1.9, i = floor(q), f = q - i - 0.5; float z = terraHash(i); vec2 o = (vec2(terraHash(i + 7.3), z) - 0.5) * 0.56; float d = 0.2 + 0.16 * fract(z * 7.0); gwC = mix(gwC, mix(uWk[3], uWk[4], step(0.5, fract(z * 13.0))), 0.85 * smoothstep(d, d * 0.6, length(f - o)) * smoothstep(0.42, 0.58, gw3)); }
  { float fels = smoothstep(0.55, 0.95, gwS), sand = (1.0 - fels) * (1.0 - smoothstep(1.5, 7.0, gwH)); gwC = mix(gwC, mix(uWk[6], uWk[5], terraNoise(vec2(vTerraWPos.y * 1.7, gw1 * 5.0))), fels); gwC = mix(gwC, uWk[7], sand); }
  ${M ? 'if (gwH < -0.9) { float wi; gwC = gwMeergrund(gp, -gwH, vec3(gwBewuchs(gp, -gwH), 0.0), riff, wi); }' : ''}
  ${lib ? `if (uGroundLib > 0.01) { float wuerfel = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uDither.x * 0.61803399) - 0.5; bool flach = abs(N.y) + 0.22 * wuerfel > 0.55, vorn = abs(N.x) + 0.2 * wuerfel > abs(N.z); vec2 d1 = dFdx(P.xz), d2 = dFdy(P.xz), p = P.xz, dx = d1, dy = d2; if (!flach) { vec2 e1 = dFdx(P.zy), e2 = dFdy(P.zy), f1 = dFdx(P.xy), f2 = dFdy(P.xy); p = vorn ? P.zy + 3.7 : P.xy + 9.1; dx = vorn ? e1 : f1; dy = vorn ? e2 : f2; } float jit = terraNoise(p * 0.35) - 0.5, wR = max(riff, smoothstep(0.55, 0.95, gwS + jit * 0.4)), wS2 = (1.0 - wR) * (1.0 - smoothstep(1.5, 7.0, gwH + jit * 5.0)), wM = (1.0 - wR - wS2) * smoothstep(0.42, 0.66, gwF + jit * 0.35), wE = max(0.0, 1.0 - wR - wS2 - wM), lum = 0.0, rgh = 0.0, ho = 0.0; vec2 nrm = vec2(0.0); wKorn(${LAYER.rock}, wR, p, dx, dy, lum, nrm, rgh, ho); wKorn(${LAYER.sand}, wS2, p, dx, dy, lum, nrm, rgh, ho); wKorn(${LAYER.meadow}, wM, p, dx, dy, lum, nrm, rgh, ho); wKorn(${LAYER.soil}, wE, p, dx, dy, lum, nrm, rgh, ho); gwC *= mix(1.0, clamp(lum, 0.25, 2.2), uGroundLib * 0.9); tNormalW = (flach ? vec3(nrm.x, 0.0, -nrm.y) : vorn ? vec3(0.0, nrm.y, nrm.x) : vec3(nrm.x, nrm.y, 0.0)) * uGroundLib * 0.9; tRough = mix(tRough, clamp(rgh, 0.3, 1.0), uGroundLib); hoch = mix(0.5, ho, uGroundLib); }` : ''}
  ${O ? `for (int i = 0; i < 4; i++) { vec4 O = uOrt[i]; vec2 d = gp - O.xy; float l = length(d) * O.z; if (O.w < 0.002 || l > 1.34) continue; vec4 D = uOrtD[i], M = uOrtM[i]; vec2 q = vec2(d.x * D.x - d.y * D.y, d.x * D.y + d.y * D.x); vec4 t = textureLod(tOrt, (vec2(float(i - (i / 2) * 2), float(i / 2)) + clamp(q * O.z * 0.34483 + 0.5, 0.003, 0.997)) * 0.5, 0.0); gwC = mix(gwC, mix(t.rgb * t.rgb, M.rgb, 0.8 * smoothstep(-0.03, 0.03, t.a - 0.5) * (1.0 - smoothstep(0.98, 1.03, l))) * (0.84 + 0.32 * gw2), O.w * (1.0 - smoothstep(0.9, 1.34, l))); }` : ''}
  gwC = mix(gwC, gwC * vec3(0.55, 0.6, 0.62), (1.0 - smoothstep(0.0, 1.2, gwH)) * step(-0.9, gwH)); c = gwC; rauh = tRough; ab = tNormalW;
}
`;

/** Liest ausgewählte Bildpunkte des letzten Bildes, ohne die Grafikkarte anzuhalten */
class Spiegel {
  constructor() { this.rt = new THREE.WebGLRenderTarget(N, 1, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); this.P = Array.from({ length: N }, () => new THREE.Vector2(-1, -1)); this.U = { tBild: { value: null }, uP: { value: this.P }, uK: { value: new THREE.Vector4(1, 1, 0, 0) } }; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.tri = new THREE.Mesh(g, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: this.U, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `uniform sampler2D tBild; uniform vec2 uP[${N}]; uniform vec4 uK; void main() { vec2 u = uP[int(gl_FragCoord.x)]; if (u.x < 0.0) { gl_FragColor = vec4(0.0); return; } vec3 c = vec3(0.0); for (int i = 0; i < 5; i++) { vec2 d = i == 0 ? vec2(0.0) : i == 1 ? vec2(3.0, 1.0) : i == 2 ? vec2(-1.0, 3.0) : i == 3 ? vec2(-3.0, -1.0) : vec2(1.0, -3.0); c += min(texture2D(tBild, clamp(u + d * uK.zw, 0.0, 1.0) * uK.xy).rgb, vec3(24.0)); } c /= 5.0; gl_FragColor = vec4(sqrt(c / (1.0 + c)), 1.0); }` })); this.tri.frustumCulled = false; this.buf = new Uint8Array(N * 4); this.offen = false; }
  /** @returns {Promise<Uint8Array>|null} */
  lies(engine) {
    const r = engine.renderer, post = engine.post; if (this.offen || !engine.usePost || !post?.scene) return null; const rt = post.scene;       // das rohe Bild, nicht das gemittelte: Darin wirkt eine Änderung sofort
    this.U.tBild.value = rt.texture; this.U.uK.value.set((post.iw || rt.width) / rt.width, (post.ih || rt.height) / rt.height, 1 / rt.width, 1 / rt.height); const war = r.getRenderTarget(), au = r.shadowMap.autoUpdate, ac = r.autoClear; r.shadowMap.autoUpdate = false; r.autoClear = false; r.setRenderTarget(this.rt); r.render(this.tri, this.cam); r.setRenderTarget(war); r.shadowMap.autoUpdate = au; r.autoClear = ac; this.offen = true;
    return r.readRenderTargetPixelsAsync(this.rt, 0, 0, N, 1, this.buf).then(() => { this.offen = false; return this.buf; }, () => { this.offen = false; return null; });
  }
  weg() { this.rt.dispose(); this.tri.geometry.dispose(); this.tri.material.dispose(); }
}

export class Umschau {
  /** @param {object} o { world: Welt der App (engine, own, ground) } */
  constructor({ world }) {
    this.world = world; this.G = null; this.t = 0; this.gelernt = new Map(); this.spiegel = null; const v3 = () => new THREE.Vector3(); this.U = { tFa: { value: null }, tFo: { value: null }, uGu: { value: new THREE.Vector4(0, 2, 0, 0) }, uGt: { value: v3().set(0.5, 0.5, 0.5) }, uGn: { value: v3().set(0, 1, 0) }, uGf: { value: [[0.11, 0.1, 0.07], [0.07, 0.08, 0.04], [0.16, 0.14, 0.1], [0.05, 0.05, 0.035]].map((c) => v3().set(...c)) } }; this._v = v3(); this._w = v3();
  }

  /**
   * Der Boden unter (x, z). Wechselt der Hautstoff (andere Welt, neues Bodenprogramm), kommt ein neues Objekt zurück, sonst dasselbe mit frischen Werten
   * @returns {object} { key, pars: GLSL mit wGrund, uniforms, y, grau, relief, art, lern: { w: Faktor auf die Farbe, t: [r, g, b] Farbstich }, eigen: eigenes Leuchten (nur für diesen Stillstand), rampe: wohin es heller wird, baue(netz, stoff) → Promise }
   */
  grund(x, z, y) {
    const own = this.world.own, U = this.U; if (own) this.licht(); let G = this.G; if (own?.grund) {
      let q = null; try { q = own.grund(x, z); } catch { /* Unterwelt noch im Bau */ } if (q?.tFa) { U.tFa.value = q.tFa; U.tFo.value = q.tFo; U.uGu.value.set(q.lage, q.weite, 0, 0); U.uGt.value.set(q.ton[0], q.ton[1], q.ton[2]); const B = this.licht(), k = B ? B.key : 'unten'; if (G?.key !== k) G = B ? this._neu(k, 'unten', UNTEN, { ...B.uniforms, uGu: U.uGu, uGt: U.uGt }, B) : this._neu(k, 'unten', BILDER + UNTEN, { tFa: U.tFa, tFo: U.tFo, uGu: U.uGu, uGt: U.uGt }); G.y = q.y; G.grau = q.grau || 0; G.relief = 0.85; G.wo = `u${q.lage}-${q.ton.map((c) => Math.round(c * 20)).join()}`; }
    } else if (own?.snap?.boden?.glsl) {
      const g = own.snap.boden.glsl, lib = isPBR(); if (this._glsl !== g || this._lib !== lib) { this._glsl = g; this._lib = lib; this._gid = `oben-${hash(g)}-${lib ? 1 : 0}`; } if (!this.orte && !this._hol) this._hol = Promise.all([import('../features/genesis/orte.js'), import('../features/genesis/boden.js'), import('../features/genesis/meer/grund.js')]).then(([m, b, g]) => { this.boden = b.bodenU; this.meer = g; this.orte = m; }, () => { this.orte = false; }); if (this.orte !== undefined && G?.key !== this._gid) { const O = this.orte && own.orte?.uniforms ? this.orte : null; G = this._neu(this._gid, 'oben', oben(own.snap.land.sea || 0, lib, O, this.boden ? this.meer : null), { uGn: U.uGn, uWk: this.boden?.uKl || { value: Array.from({ length: 10 }, () => new THREE.Vector3(0.12, 0.13, 0.08)) }, ...(O ? own.orte.uniforms : {}), ...(lib ? groundLib.uniforms : {}) }); }
      if (G?.art === 'oben') { const h = own.h, d = 0.7; U.uGn.value.set((h(x - d, z) - h(x + d, z)) / (2 * d), 1, (h(x, z - d) - h(x, z + d)) / (2 * d)).normalize(); if (own.baugrund && !own.baugrund.frei(x, z, -1.6)) U.uGn.value.set(0.9, 0.42, 0.1); /* auf Pflaster: Stein statt Wiese */ G.y = h(x, z); G.grau = 0; G.relief = 1; G.wo = `o${Math.round(x / 14)},${Math.round(z / 14)}`; }
    } else { if (G?.key !== 'erde') G = this._neu('erde', 'erde', ERDE, { uGf: U.uGf }); G.y = y; G.grau = 0; G.relief = 0.8; G.wo = 'erde'; } if (G) { G.lern = this.gelernt.get(G.wo) || this.gelernt.get(G.art) || { w: 1, t: [1, 1, 1] }; if (!Number.isFinite(G.y)) G.y = y; } return (this.G = G);
  }
  /** Das Licht der Unterwelt für die Haut: { key, kern: GLSL mit beleuchte(), uniforms } – oder null, wenn man nicht unten ist */
  licht() { const own = this.world.own, u = own?.bau?.U; if (own && !this._hl) this._hl = import('../features/genesis/unten/licht.js').then((m) => { this.kern = KERN(m.LICHT_KERN); }, () => {}); if (!u?.uPF || !this.kern) return null; if (this._lu !== u) { this._lu = u; this._ln = (this._ln || 0) + 1; } return { key: `unten-licht-${this._ln}`, prog: 'unten-licht', kern: this.kern, uniforms: u }; }
  /** B: das Licht der Unterwelt; damit stimmt die Helligkeit von selbst (genau), und nichts muss gemessen werden */
  _neu(key, art, pars, uniforms, B = null) { return { key, prog: B?.prog || key, kern: B?.kern || null, genau: !!B, art, pars, uniforms, y: 0, grau: 0, relief: 1, lern: { w: 1, t: [1, 1, 1] }, eigen: 0, rampe: [0, 0], wo: art, baue: (netz, stoff) => this._baue(netz, stoff) }; }
  /** Übersetzt einen Stoff im Voraus, mit denselben Lichtern und demselben Ziel wie später im Bild */
  async _baue(netz, stoff) { const e = this.world.engine, r = e?.renderer; if (!r?.compileAsync || !e.camera || !e.scene) return; const p = new THREE.Mesh(netz, stoff); p.receiveShadow = true; p.frustumCulled = false; const war = r.getRenderTarget(); try { if (e.usePost && e.post?.scene) r.setRenderTarget(e.post.scene); const f = r.compileAsync(p, e.camera, e.scene); r.setRenderTarget(war); await f; } catch (err) { r.setRenderTarget(war); console.info('[terra] Hautstoff im Voraus:', err?.message || err); } }

  /**
   * Vergleicht Haut und Boden im letzten Bild und führt den Ausgleich nach. Gemessen wird paarweise: ein Arm und der Boden gleich daneben, damit Dunst und
   * Lampen beide gleich treffen. a: Figur (wesen.js), W: Weltpunkte auf der Haut [x, y, z, …], die ersten aussen davon sind die äußeren Enden der Glieder, R: Kugeln um den Rumpf [x, y, z, r, …], die verdecken, was dahinter liegt
   * @returns {boolean} es wurde gemessen
   */
  miss(a, W, aussen = 8, gross = 1, R0 = []) {
    const G = this.G, e = this.world.engine, cam = e?.camera; if (!G || G.genau || !cam || !e.usePost) return false; const S = (this.spiegel ||= new Spiegel()); if (S.offen) return false; const v = this._v, P = S.P, p = a.root.position, n = W.length / 3, hin = (x, y, z) => { v.set(x, y, z).project(cam); return v.z < 1 && Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.98 ? [v.x * 0.5 + 0.5, v.y * 0.5 + 0.5] : null; }, as = cam.aspect, K = [], hoch = 1 / (2 * Math.tan((cam.fov * Math.PI) / 360)), cp = cam.position, M = []; for (let i = 0; i < R0.length; i += 4) { const q = hin(R0[i], R0[i + 1], R0[i + 2]), l = Math.hypot(R0[i] - cp.x, R0[i + 1] - cp.y, R0[i + 2] - cp.z); if (q) M.push([q[0], q[1], (R0[i + 3] / Math.max(l, 0.1)) * hoch * 1.12, l]); } const dahinter = (q, x, y, z) => { const l = Math.hypot(x - cp.x, y - cp.y, z - cp.z); return M.some((m) => l > m[3] - 0.02 && Math.hypot((m[0] - q[0]) * as, m[1] - q[1]) < m[2]); }; for (let i = 0; i < n; i++) { const q = hin(W[i * 3], W[i * 3 + 1], W[i * 3 + 2]); if (q) K.push(q); }
    const frei = (q) => !K.some((k) => Math.hypot((k[0] - q[0]) * as, k[1] - q[1]) < 0.018), A = Array.from({ length: Math.min(aussen, n) }, (_, i) => ({ i, w: Math.atan2(W[i * 3] - p.x, W[i * 3 + 2] - p.z) })).sort((u, w) => u.w - w.w), Q = []; let R = 0.4 * gross; for (let i = 0; i < n; i++) R = Math.max(R, Math.hypot(W[i * 3] - p.x, W[i * 3 + 2] - p.z));
    const paar = (i, x, z) => { const y = this.world.ground(x, z); if (Math.abs(y - p.y) > 0.6 * gross + 0.15) return; const b = hin(x, y + 0.01, z), h = hin(W[i * 3], W[i * 3 + 1], W[i * 3 + 2]); if (b && h && frei(b) && !dahinter(b, x, y, z) && !dahinter(h, W[i * 3], W[i * 3 + 1], W[i * 3 + 2])) Q.push([b, h, x - p.x, z - p.z]); }; A.forEach((q, j) => { const r = A[(j + 1) % A.length], g = Math.atan2(Math.sin(r.w - q.w), Math.cos(r.w - q.w)); if (A.length > 2 && g > 0.15 && g < 1.6) for (const [i, s] of [[q.i, 1], [r.i, 1.18]]) paar(i, p.x + ((W[q.i * 3] + W[r.i * 3]) / 2 - p.x) * s, p.z + ((W[q.i * 3 + 2] + W[r.i * 3 + 2]) / 2 - p.z) * s); }); for (let j = 0; j < A.length; j++) { const u = A[j].i + A.length, w = A[(j + 1) % A.length].i + A.length; if (w < n && u < n) paar(u, (W[u * 3] + W[w * 3]) / 2, (W[u * 3 + 2] + W[w * 3 + 2]) / 2); } for (let i = 0; i < 32 && Q.length < 20; i++) { const w = i * 2.399963, k = i % Math.max(1, A.length * 2); paar(k, p.x + Math.sin(w) * (R + 0.15), p.z + Math.cos(w) * (R + 0.15)); }
    if (Q.length < 3) return false; for (let i = 0; i < N / 2; i++) { const q = Q[i]; if (q) { P[i * 2].set(q[0][0], q[0][1]); P[i * 2 + 1].set(q[1][0], q[1][1]); } else { P[i * 2].set(-1, -1); P[i * 2 + 1].set(-1, -1); } } const wo = G.wo, art = G.art, O = Q.map((q) => [q[2], q[3]]), f = S.lies(e); if (!f) return false; f.then((D) => { if (D) this._lerne(D, G, wo, art, O); }); return true;
  }
  _lerne(D, G, wo, art, O) {
    const zu = (i) => [0, 1, 2].map((c) => { const x = D[i * 4 + c] / 255, q = Math.min(0.985, x * x); return q / (1 - q); }), hell = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], Q = [], mitte = (L) => { L.sort((a, b) => a - b); const n = L.length, a = Math.floor(n * 0.3), b = Math.max(a + 1, Math.ceil(n * 0.7)); let s = 0; for (let i = a; i < b; i++) s += L[i]; return s / (b - a); }; for (let i = 0; i < N / 2; i++) if (D[i * 8 + 3] > 8 && D[i * 8 + 7] > 8) Q.push([zu(i * 2), zu(i * 2 + 1)]); if (Q.length < 3) return;
    // Zuerst stimmt die Helligkeit, die Farbe folgt vorsichtig nach. Reicht der Faktor nicht – der Boden bekommt Licht, das die Haut nicht trifft, etwa vom
    // Fenster –, leuchtet das Muster selbst ein wenig. Wie viel das bringt, lernt sie aus zwei Messungen; dieses Leuchten gilt nur, wo es gelernt wurde
    const L = G.lern, t = L.t.slice(), E = mitte(Q.map((q) => hell(q[0]))), H = mitte(Q.map((q) => hell(q[1]))), f = klemm(mitte(Q.map(([b, h]) => (hell(b) + 0.0015) / (hell(h) + 0.0015))), 0.3, 2.6), vor = this.vor, m0 = G.eigen; let w = L.w, m = m0; const steil = vor?.G === G && Math.abs(m0 - vor.m) > 0.02 ? klemm((H - vor.H) / (m0 - vor.m), 0.01, 0.4) : 0.06; if (m > 0.02 && f < 1) m = Math.max(0, m + (0.9 * (E - H)) / steil); else { const z = w * f ** 0.85; w = klemm(z, 0.15, 2.2); if (z > 2.2) m = klemm(m + (0.85 * Math.max(0, E - (H * w) / L.w)) / steil, 0, 14); }
    if (E > 0.012) for (let c = 0; c < 3; c++) t[c] = klemm(t[c] * klemm(mitte(Q.map(([b, h]) => (b[c] + 0.12 * hell(b) + 0.002) / (h[c] + 0.12 * hell(h) + 0.002))) / f, 0.8, 1.25) ** 0.5, 0.6, 1.6);
    { // Licht von einer Seite: Wird der Boden nach links heller, wird es der Körper auch (kleinste Quadrate, gedämpft)
      let xx = 0.08, zz = 0.08, xz = 0, xe = 0, ze = 0; for (let i = 0, k = 0; i < N / 2; i++) { if (!(D[i * 8 + 3] > 8 && D[i * 8 + 7] > 8) || !O[i]) continue; const [x, z] = O[i], v = klemm(hell(Q[k++][0]) / (E + 0.002) - 1, -0.9, 1.6); xx += x * x; zz += z * z; xz += x * z; xe += x * v; ze += z * v; } const d = xx * zz - xz * xz || 1, a = (xe * zz - ze * xz) / d, b = (ze * xx - xe * xz) / d; G.rampe = [G.rampe[0] * 0.4 + klemm(a, -1.4, 1.4) * 0.6, G.rampe[1] * 0.4 + klemm(b, -1.4, 1.4) * 0.6]; }
    this.vor = { G, m: m0, H }; const neu = { w, t }; this.gelernt.set(wo, neu); this.gelernt.set(art, neu); if (this.gelernt.size > 60) this.gelernt.delete(this.gelernt.keys().next().value); G.lern = neu; G.eigen = m; this.zuletzt = { f: +f.toFixed(3), E: +E.toFixed(4), H: +H.toFixed(4), w: +w.toFixed(2), m: +m.toFixed(2), t: t.map((x) => +x.toFixed(2)), n: Q.length };
    // Auf der Erde sind die gelesenen Farben zugleich das Muster: vier Töne von dunkel nach hell
    if (art === 'erde' && !G.fest) { G.fest = true; const B = Q.map((q) => q[0]).sort((a, b) => hell(a) - hell(b)), m = mitte(B.map(hell)) || 0.1, F = this.U.uGf.value; [3, 0, 1, 2].forEach((z, i) => { const L = B.slice(Math.floor((B.length * i) / 4), Math.max(Math.floor((B.length * i) / 4) + 1, Math.floor((B.length * (i + 1)) / 4))); F[z].set(...[0, 1, 2].map((c) => (L.reduce((s, q) => s + q[c], 0) / L.length / m) * 0.12)); }); }
  }
  /** Neuer Stillstand: Auf der Erde wird das Muster einmal frisch gelesen, und eigenes Leuchten muss sich hier erst als nötig erweisen */
  frisch() { this.vor = null; if (this.G) { this.G.fest = false; this.G.eigen = 0; this.G.rampe = [0, 0]; } }
}
export { GRUND };
