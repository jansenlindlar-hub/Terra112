// Portale: in die Unterwelt, unters Meer, in eine andere Welt, an einen anderen Ort, auf die Erde – oder nach Hause.
//
// Das Tor selbst ist ein Bauwerk wie jedes andere (Rezept „portal“, die Bauhütte setzt es Stein auf Stein). Steht es, öffnet sich darin
// ein Wirbel. Er ist eine einzige Scheibe, aber man sieht in die Tiefe: Der Blickwinkel verschiebt die Schichten gegeneinander, und in
// der Mitte liegt ein kleines Bild von dem, was dahinter wartet – der Himmel der anderen Welt, Wasser mit Licht oder zwei Lampen im
// Dunkeln. Man geht hindurch; kein Knopf ist nötig. Eine Lichtsäule zeigt von weitem, wo es steht.
//
// ziel: { art: 'unterwelt' | 'oben' | 'meer' | 'heim' } · { art: 'welt', i } · { art: 'ort', id } · { art: 'erde', name, lat, lon } · { art: 'ding', i }

import * as THREE from '../../../../vendor/three.min.js';
import { getLanguage, t } from '../../../ui/i18n.js';
import { toast } from '../../../ui/feedback.js';
import { oklch } from '../../../evolve/color.js';
import { searchPlaces } from '../../../geo/geocode.js';
import { ZUG } from './welten_wissen.js';

const ARTEN = ['unterwelt', 'oben', 'meer', 'heim', 'welt', 'ort', 'erde', 'ding'], RAD = 1.98, MITTE = 2.45, klemm = (x, a, b) => (x < a ? a : x > b ? b : x);
const V = /* glsl */ `varying vec2 vP; varying vec3 vR; varying float vD;
void main() { vP = position.xy; vec4 w = modelMatrix * vec4(position, 1.0); vec3 r = w.xyz - cameraPosition; vD = length(r); vR = vec3(dot(r, modelMatrix[0].xyz), dot(r, modelMatrix[1].xyz), dot(r, modelMatrix[2].xyz)); gl_Position = projectionMatrix * viewMatrix * w; }`;
const F = /* glsl */ `uniform float uT, uAuf, uArt; uniform vec3 uOben, uTief, uGlut; varying vec2 vP; varying vec3 vR; varying float vD;
float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 p = vP / ${RAD.toFixed(2)}; float r = length(p), a = atan(p.y, p.x), rand = uAuf * (1.0 + 0.025 * sin(a * 7.0 + uT * 2.3) + 0.02 * sin(a * 13.0 - uT * 3.1)); if (r > rand) discard;
  vec2 b = vR.xy / max(0.25, abs(vR.z)); vec3 c = vec3(0.0); float dicht = 0.0;
  // Vier Schichten eines Trichters, jede tiefer und langsamer
  for (int i = 0; i < 4; i++) { float t = float(i) / 3.0; vec2 q = p + b * (0.18 + 0.75 * t) * (0.35 + 0.65 * (1.0 - r)); float l = length(q) / rand, w = atan(q.y, q.x) + 2.6 / (0.35 + l) + uT * (0.55 - 0.34 * t); vec2 u = vec2(w * 0.95493, log(l + 0.06) * 2.4 - uT * (0.5 - 0.28 * t)); float f = n2(vec2(cos(w) * 1.6, sin(w) * 1.6) + u.y) * 0.6 + n2(vec2(cos(w * 2.0) * 2.7, sin(w * 2.0) * 2.7) + u.y * 1.9 + 7.0) * 0.4, s = smoothstep(0.46, 0.82, f) * smoothstep(0.1, 0.5, l) * (1.0 - 0.55 * t); c += mix(uGlut, uOben, t) * s * (0.95 - 0.5 * t); dicht += s * 0.3; }
  // In der Mitte: was dahinter liegt
  vec2 m = p * 1.25 + b * 0.62; float ho = m.y + 0.12 * sin(m.x * 3.0) * 0.4 + 0.06, mi = smoothstep(0.86, 0.28, r / rand); vec3 bild;
  if (uArt < 0.5) { bild = mix(uTief, uOben, smoothstep(-0.02, 0.75, ho)); bild = mix(bild, uTief * (0.55 + 0.5 * n2(m * 9.0)), smoothstep(0.02, -0.02, ho)); bild += uGlut * 0.7 * exp(-22.0 * dot(m - vec2(0.24, 0.34), m - vec2(0.24, 0.34))); }
  else if (uArt < 1.5) { bild = vec3(0.006, 0.004, 0.005) + vec3(0.05, 0.018, 0.01) * n2(m * 6.0 + uT * 0.05); for (int i = 0; i < 4; i++) { float k = float(i), z = 1.0 / (1.0 + k * 0.8); vec2 l = m - vec2((mod(k, 2.0) - 0.5) * 0.62 * z, 0.12 * z); float fl = 0.75 + 0.25 * sin(uT * (7.0 + k * 2.0) + k * 4.0); bild += vec3(1.0, 0.42, 0.13) * z * fl * (0.014 / (dot(l, l) + 0.006)) * 0.5; } }
  else { float s = pow(max(0.0, sin(m.x * 5.0 + m.y * 1.2 + 0.7 * sin(uT * 0.5 + m.x * 2.0))), 3.0) * smoothstep(-0.7, 0.8, m.y); bild = mix(uTief, uOben, smoothstep(-0.9, 1.0, m.y)) + vec3(0.35, 0.55, 0.6) * s * 0.5; vec2 g = m * 7.0 + vec2(0.4 * sin(uT + m.y * 6.0), -uT * 0.9), z = floor(g), f = fract(g) - 0.5; bild += vec3(0.7, 0.9, 1.0) * smoothstep(0.13, 0.05, abs(length(f - 0.3 * (vec2(h2(z), h2(z + 3.0)) - 0.5)) - 0.09)) * step(0.86, h2(z + 9.0)) * 0.6; }
  c = mix(c, bild + c * 0.3, mi); float k = smoothstep(rand, rand * 0.86, r); c += uGlut * (1.0 - k) * 1.7; gl_FragColor = vec4(c, clamp(0.55 + dicht + mi + (1.0 - k), 0.0, 1.0) * smoothstep(0.0, 0.03, rand - r));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Portale {
  constructor(S) { this.S = S; this.M = new Map(); this.sperre = 2; this.t = 0; this.geo = null; }
  /** Prüft ein gespeichertes oder gewünschtes Ziel */
  pruefe(z) { if (!z || !ARTEN.includes(z.art)) return null; const T = (x, l) => (typeof x === 'string' ? x.replace(/[<>&"]/g, '').slice(0, l) : undefined), n = (x) => (Number.isFinite(Number(x)) ? Number(x) : undefined), o = { art: z.art }; if (z.art === 'welt') { if (!/^w\d{1,5}$/.test(z.i || '')) return null; o.i = z.i; } if (z.art === 'ort') o.id = T(z.id, 24); if (z.art === 'erde') { o.name = T(z.name, 60) || ''; o.lat = n(z.lat); o.lon = n(z.lon); } if (z.art === 'ding') o.i = klemm(n(z.i) || 0, 0, 1e7) | 0; return o; }
  /** Wohin es führt, in Worten */
  name(z) { const S = this.S, l = getLanguage() === 'de' ? 'de' : 'en'; if (z.art === 'welt') return S.welten.finde(z.i)?.n[l] || t('schWelt'); if (z.art === 'ort') { const o = S.spiel.O?.alle.find((q) => q.id === z.id); return o ? S.spiel.name(o) : t('schZielOrt'); } if (z.art === 'erde') return z.name || t('schZielErde'); if (z.art === 'heim') return S.spiel.gen.snap.name; if (z.art === 'ding') { const b = S.bauh.s.L.find((q) => q.i === z.i); return b ? b.n[l] : t('schZielOrt'); } return t({ unterwelt: 'schZielTief', oben: 'schZielOben', meer: 'schZielMeer' }[z.art]); }
  /** Farben: oben, unten, Glut und welches Bild in der Mitte liegt */
  farben(z) { const q = (L, C, h) => { const o = [0, 0, 0]; oklch(L, C, h, o); return o; }; if (z.art === 'unterwelt') return [q(0.42, 0.12, 0.1), q(0.12, 0.03, 0.08), q(0.66, 0.19, 0.12), 1]; if (z.art === 'meer') return [q(0.72, 0.11, 0.57), q(0.26, 0.09, 0.67), q(0.8, 0.12, 0.54), 2]; const W = z.art === 'welt' && this.S.welten.finde(z.i), g = W && ZUG[W.a[0]]; if (g) { const H = g.tint, nacht = g.uhr !== null && (g.uhr > 20.5 || g.uhr < 5); return [nacht ? [0.03 * H[0], 0.04 * H[1], 0.1 * H[2]] : [0.36 * H[0], 0.52 * H[1], 0.78 * H[2]], q(...g.F[1]), q(Math.max(0.7, g.F[3][0]), Math.max(0.14, g.F[3][1]), g.F[3][2]), 0]; } return [q(0.76, 0.1, 0.68), q(0.5, 0.11, 0.37), q(0.84, 0.12, 0.6), 0]; }

  /** Die Scheibe zu einem Tor. b: Bauwerk */
  _scheibe(b) {
    this.geo ||= new THREE.CircleGeometry(RAD * 1.06, 48); const [o, u, g, art] = this.farben(b.ziel), U = { uT: { value: 0 }, uAuf: { value: 0 }, uArt: { value: art }, uOben: { value: new THREE.Vector3(...o) }, uTief: { value: new THREE.Vector3(...u) }, uGlut: { value: new THREE.Vector3(...g) } }, m = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: V, fragmentShader: F, transparent: true, side: THREE.DoubleSide, depthWrite: true })); m.position.set(b.x, b.y + MITTE, b.z); m.rotation.y = b.d; m.renderOrder = 4; m.updateMatrixWorld(true); this.S.app.engine.scene.add(m); return { m, U, g, auf: 0 };
  }
  _weg(i) { const P = this.M.get(i); if (!P) return; P.m.removeFromParent(); P.m.material.dispose(); this.M.delete(i); }
  raeume() { for (const i of [...this.M.keys()]) this._weg(i); }

  frame(dt, L, nah) {
    this.t += dt; this.sperre = Math.max(0, this.sperre - dt); const S = this.S, B = S.bauh, w = B._welt(), P = S.app.player.pos, da = new Set(); for (const b of B.s.L) {
      if (!b.ziel || b.w !== w || b.f < 1 || b.ab) continue; const d = Math.hypot(b.x - P.x, b.z - P.z); if (d > 900) continue; const X = this.M.get(b.i) || (d < 260 ? this._scheibe(b) : null), g = X?.g || this.farben(b.ziel)[2], hell = Math.max(...g, 0.01), c = g.map((v) => (v / hell) * 0.9 + 0.1); if (X) { this.M.set(b.i, X); da.add(b.i); }
      // Von weitem eine Säule aus Licht, die im Nahen verblasst
      const k = klemm((d - 14) / 60, 0, 1); if (typeof w === 'string') L.strahl(b.x, b.y + 3, b.z, b.x, b.y + 74, b.z, 0.6 + d * 0.0022, c, k * (0.16 + 0.05 * Math.sin(this.t * 1.7 + b.i)), true); if (!X) continue;
      if (d < 74 && b.ziel.art === 'unterwelt') S.sound?.dauer?.('schacht', { x: b.x, y: b.y + 1.5, z: b.z, v: 1 }); X.auf = Math.min(1, X.auf + dt * 0.55); const e = 1 - (1 - X.auf) ** 3; X.U.uAuf.value = e * 0.98; X.U.uT.value = this.t % 600; if (d < 70) for (let i = 0; i < 10; i++) { const u = (i * 0.173 + this.t * 0.17) % 1, a = i * 2.4 + this.t * 0.6, r = RAD * (1.15 + 0.7 * u) * (i % 2 ? 1 : 0.9), q = (i % 2 ? 1 : -1) * (0.2 + 1.5 * u); L.punkt(b.x + Math.cos(b.d) * Math.cos(a) * r + Math.sin(b.d) * q, b.y + MITTE + Math.sin(a) * r, b.z - Math.sin(b.d) * Math.cos(a) * r + Math.cos(b.d) * q, 0.13, c, 0.85 * e * Math.sin(u * 3.14)); }
      if (X.auf > 0.8 && !this.S.geht) this._durch(b, X, P, d, nah);
    } for (const i of [...this.M.keys()]) if (!da.has(i)) this._weg(i);
  }
  /** Tritt jemand hindurch? In den Achsen des Tors: quer ist x, durch ist z */
  _durch(b, X, P, d, nah) {
    if (d < 7 && !X.sagt) { X.sagt = 1; this.S.spiel.titelText(this.name(b.ziel), t('schTorSub')); } if (d > 12) X.sagt = 0; if (d > 9) { X.z = undefined; return; } const dx = P.x - b.x, dz = P.z - b.z, x = dx * Math.cos(b.d) - dz * Math.sin(b.d), z = dx * Math.sin(b.d) + dz * Math.cos(b.d), y = P.y + 1 - (b.y + MITTE), vor = X.z; X.z = z; if (d < 5) nah.push({ x: b.x, y: b.y + 1.6, z: b.z, r: 4.4, was: 'schDurch', tu: () => this.reise(b.ziel, b) }); if (this.sperre > 0 || Math.hypot(x, y) > RAD) return; if (Math.abs(z) < 0.32 || (vor !== undefined && vor * z < 0)) this.reise(b.ziel, b);
  }

  /** Baut ein Tor in Blickrichtung. @returns {object|null} das Bauwerk */
  baue(ziel, { W = null, v = 1, fa = null } = {}) { const z = this.pruefe(ziel); if (!z) return null; const S = this.S, d = { r: 'portal', ...(fa ? { fa } : {}), ...(z.art === 'unterwelt' ? { st: 'obsidian' } : z.art === 'welt' ? this._stoff(z) : {}) }, l = this.name(z); return S.bauh.ding({ d, W, ziel: z, v, name: { de: `Portal: ${l}`, en: `Portal: ${l}` }, von: 'GENESIS' }); }
  _stoff(z) { const W = this.S.welten.finde(z.i), k = W?.a[0]; return { eis: { st: 'eis' }, kristall: { st: 'kristall' }, gold: { st: 'gold' }, suess: { st: 'lebkuchen' }, horror: { st: 'obsidian' }, lava: { st: 'obsidian' }, neon: { st: 'metall' }, himmel: { st: 'marmor' } }[k] || {}; }

  /** Die Reise selbst. b: das Tor, durch das man geht, oder null */
  async reise(z, b = null) {
    const S = this.S, sp = S.spiel; if (S.geht || sp.tiefe.geht || S.welten.geht) return; this.sperre = 4; S.geht = true; S.wesen.absteigen(); sp._redeZu(); S.sound?.zeichen?.('portal'); try {
      if (z.art === 'unterwelt') { const p = b || S.app.player.pos, o = { id: `p${b?.i ?? 0}`, x: p.x, z: p.z, R: 6, basis: b?.y ?? p.y, da: true, dreh: 0, genre: { a: 'ruine' }, name: { de: 'Portal', en: 'Portal' }, _sch: { x: p.x, z: p.z, a: b ? b.d : 0, y: b?.y ?? p.y } }; sp.tiefe.frage(o); }
      else if (z.art === 'oben') sp.tiefe.hinauf(sp.tiefe.unten?.tor || sp.gen.snap.orte[0]);
      else if (z.art === 'heim') { if (sp.tiefe.unten) sp.tiefe.hinauf(sp.gen.snap.orte[0]); else if (S.place?.welt) await S.welten.hinein(null, { wo: S.heimweg() }); else await this._hin(S.place._start.x, S.place._start.z, S.place._start.be); }
      else if (z.art === 'welt') { const W = S.welten.finde(z.i); if (W) await S.welten.hinein(W); else sp.sage(t('schWeltFehler'), 5000); }
      else if (z.art === 'meer') await S.insMeer();
      else if (z.art === 'ort') { const O = sp.O?.alle || [], o = O.find((q) => q.id === z.id) || O.filter((q) => !sp.s.entdeckt[q.id])[0] || O[Math.floor(Math.random() * O.length)]; if (S.place?.welt) await S.welten.hinein(null, { still: true }); if (o) await sp.reise(o); }
      else if (z.art === 'ding') { const q = S.bauh.s.L.find((x) => x.i === z.i); if (q) await this._hin(q.x + Math.sin(q.d) * (q.R + 6), q.z + Math.cos(q.d) * (q.R + 6), Math.atan2(-Math.sin(q.d), Math.cos(q.d))); }
      else if (z.art === 'punkt') { const P = S.app.player.pos, a = Math.atan2(P.x - z.x, P.z - z.z), r = (z.r || 6) + 5; await this._hin(z.x + Math.sin(a) * r, z.z + Math.cos(a) * r, Math.atan2(-Math.sin(a), Math.cos(a))); }
      else if (z.art === 'erde') await this._erde(z);
    } finally { S.geht = false; }
  }
  /** Mit einem Lidschlag an eine andere Stelle derselben Welt */
  async _hin(x, z, be = 0) { const S = this.S, T = S.spiel.tiefe, app = S.app, p = S.place; await T._dunkel(true, 380); app.player.spawn(x, z, p.collision.ground(x, z), be || 0, 'walk'); app.rig.snap(app.player); app.rig.bearing = be || 0; await T._bereit(() => p.terrain.pending < 8, 6000); await T._dunkel(false, 700); }
  async _erde(z) {
    const app = this.S.app; if (!Number.isFinite(z.lat)) { if (!z.name) { app.world.leave?.(); return; } let L = []; try { L = await searchPlaces(z.name, { lang: getLanguage() }); } catch { /* ohne Netz */ } const o = L?.[0]; if (!o) { toast(t('schErdeNix'), 5000); return; } z = { ...z, lat: o.lat, lon: o.lon, name: o.name || z.name }; } await app.travelTo({ lat: z.lat, lon: z.lon, name: z.name });
  }
}
