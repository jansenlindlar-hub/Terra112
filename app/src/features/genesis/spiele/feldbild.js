// Das Spielfeld eines erfundenen Spiels zum Ansehen: ein Muster aus Licht auf dem Boden, darauf Steine, Nester, Löcher, Lampen und alles, was
// sich bewegt. Zwei Zeichenbefehle: das Muster und ein Netz für alle Dinge (teile.js). Funken gehen durch die Leuchten des Spiels.
//
// Das Muster liegt genau auf dem Gelände: Es benutzt dessen Raster (32 m / 24) und dieselbe Teilung der Vierecke, darum scheint nirgends Gras
// hindurch. Der Rand ist zugleich die Uhr: Seine Lichtlinie läuft mit der Zeit ab.

import * as THREE from '../../../../vendor/three.min.js';
import { patchMaterial } from '../../../render/atmosphere.js';
import { base, isPBR } from '../../../render/materials/common.js';
import { TAU, glatt, klemm } from './bahn.js';
import { FORMEN, LOCH, NEST, PLATTE, rand } from './partie.js';
import { BILDER, lampe, lochrand, nest, pfosten, spielfarben, stein } from './bilder.js';
import { Form } from './form.js';
import { Teile } from './teile.js';

const D = 32 / 24, FUNKEN = 150, HOCH = { luftfisch: 0.5, falter: 0.55, irrlicht: 0.35, nesselqualle: 0.1, tropfen: 0.25, stern: 0.2, feder: 0.2, kristall: 0.12 }, ROLLT = ['murmel', 'knolle', 'riesenei'], FLUG = { falter: 21, luftfisch: 7, irrlicht: 4, huepfling: 6, nesselqualle: 2.6, schatten: 3, feder: 2.4 };

const PARS = `uniform vec4 uSf; uniform vec4 uSt; uniform vec3 uSa, uSb, uSc, uSg; uniform vec4 uSn[4]; uniform vec3 uSnf[4]; uniform vec4 uSl[2]; uniform vec4 uSk[2]; uniform vec3 uSkf[2]; uniform vec4 uSp; uniform vec4 uSd[8]; uniform vec4 uSw[4];
float sfRand(float w) { float r = uSf.z; int f = int(uSf.w + 0.5); if (f == 1) return r * (1.0 + 0.24 * cos(2.0 * w)); if (f == 2) return r * (0.9 + 0.17 * cos(3.0 * w)); if (f == 3) return r * (0.92 + 0.15 * cos(5.0 * w)); if (f == 5) { float c = cos(2.0 * w); return r * (0.84 + 0.34 * c * c); } return r; }
`;
const FARBE = `{
  vec2 p = vTerraWPos.xz - uSf.xy; float l = length(p), w = atan(p.x, p.y), R = sfRand(w), px = max(fwidth(p.x), fwidth(p.y)) + 0.004, d = (l - R) * 0.94, t = uTime, auf = uSt.z;
  float n1 = terraNoise(vTerraWPos.xz * 0.6), n2 = terraNoise(vTerraWPos.xz * 3.1), n3 = terraNoise(vTerraWPos.xz * 9.0), innen = smoothstep(0.25, -0.5 - 0.6 * n2, d);
  // Getretener Boden: feiner Kies und Moos in den Farben des Ortes, darin Ringe und Strahlen wie von einem Rechen
  float ring = abs(fract(l / 2.4 + 0.02 * n1) - 0.5) * 2.4, st = abs(fract(w / 6.28318 * 12.0) - 0.5) * 6.28318 / 12.0 * l, fein = clamp(1.4 - px * 9.0, 0.0, 1.0), rechen = 0.5 + 0.5 * sin(l * 21.0 + 2.0 * n1); vec3 c = mix(uSa, uSb, clamp(0.25 + 0.75 * n1 + 0.4 * (n2 - 0.5), 0.0, 1.0)) * (0.72 + 0.4 * n2 + 0.3 * (n3 - 0.5) * fein) * (1.0 - 0.14 * rechen * fein); float a = innen * (0.86 - 0.22 * n2);
  vec3 g = vec3(0.0); float li = smoothstep(0.03 + px, 0.0, abs(ring - 1.2) - 0.012) * 0.35 + smoothstep(0.03 + px, 0.0, st - 0.012) * smoothstep(1.2, 2.4, l) * 0.3; g += uSc * li * innen * (0.16 + 0.3 * uNight);
  // Rand: eine Linie aus Licht, die abläuft; was davon weg ist, glimmt nur noch
  float uhr = fract(0.5 - w / 6.28318), da = step(uhr, uSt.x), kopf = exp(-abs(uhr - uSt.x) * 60.0) * step(0.0005, uSt.x), linie = smoothstep(0.07 + px, 0.03, abs(d + 0.22)), hof = exp(-abs(d + 0.22) * 2.6) * (d < 1.8 ? 1.0 : 0.0); vec3 rf = mix(uSc, uSg, uSt.y); g += rf * (linie * mix(0.12, 1.5 + 0.5 * sin(t * 5.0) * uSt.y, da) + hof * mix(0.02, 0.24, da) + kopf * (linie * 3.0 + hof * 0.8)); a = max(a, max(linie * 0.9, hof * 0.15)); c = mix(c, rf * 0.3, linie * 0.8);
  // Nester
  for (int i = 0; i < 4; i++) { vec4 q = uSn[i]; if (q.z <= 0.0) continue; float r = length(p - q.xy); if (r < q.z + 0.6) { float k = smoothstep(q.z, q.z - 0.3, r), s = smoothstep(0.25, 0.0, abs(fract(r * 1.6 - t * 0.35 * q.w) - 0.5)); c = mix(c, uSnf[i] * 0.16 + c * 0.35, 0.75 * k); g += uSnf[i] * k * (0.08 + 0.2 * s * (0.3 + q.w)); } }
  // Kreise, in denen man bleiben soll: wer drin ist, färbt sie; der Bogen zeigt den nächsten Punkt
  for (int i = 0; i < 2; i++) { vec4 q = uSk[i]; if (q.z <= 0.0) continue; vec2 e = p - q.xy; float r = length(e); if (r < 3.2) { float k = smoothstep(2.35, 2.2, r), b = smoothstep(0.05 + px, 0.0, abs(r - 2.35) - 0.03), wk = fract(0.5 - atan(e.x, e.y) / 6.28318), f = smoothstep(0.1 + px, 0.0, abs(r - 2.05) - 0.07) * step(wk, q.w); g += uSkf[i] * (k * (0.16 + 0.05 * sin(t * 3.0 - r * 3.0)) + b * 1.3 + f * 1.6); c = mix(c, uSkf[i] * 0.2, 0.5 * k); a = max(a, k * 0.6); } }
  // Klangplatte: Ein Ring läuft zusammen und trifft genau beim Schlag auf den Stein
  if (uSp.w > 0.0) { float r = length(p - uSp.xy), z = 1.35 + (1.0 - uSp.z) * 3.4; g += uSc * (smoothstep(0.06 + px, 0.0, abs(r - z) - 0.045) * (0.35 + 1.4 * uSp.z) + 0.35 * smoothstep(1.9, 1.35, r) * uSp.z); }
  // Unter jedem, der mitspielt, liegt ein Ring in seiner Farbe
  for (int i = 0; i < 4; i++) { vec4 q = uSw[i]; if (q.w <= 0.0) continue; float r = length(p - q.xy); g += uSnf[i] * q.w * (smoothstep(0.08 + px, 0.0, abs(r - q.z) - 0.03) + 0.14 * smoothstep(q.z, 0.0, r)); }
  // Unter dem, was wehtut, glüht es
  for (int i = 0; i < 8; i++) { vec4 q = uSd[i]; if (q.w <= 0.0) continue; float r = length(p - q.xy); g += uSg * q.w * (exp(-r * r / (q.z * q.z)) * 0.16 + 0.3 * smoothstep(0.05 + px, 0.0, abs(r - q.z) - 0.02)); }
  // Löcher
  for (int i = 0; i < 2; i++) { vec4 q = uSl[i]; if (q.z <= 0.0) continue; vec2 e = p - q.xy; float r = length(e); if (r < q.z + 0.2) { vec3 V = normalize(cameraPosition - vTerraWPos); float tiefe = length(e - V.xz / max(V.y, 0.25) * 0.55), k = smoothstep(q.z, q.z - 0.12, r); c = mix(c, mix(vec3(0.004), c * 0.35, smoothstep(q.z * 0.6, q.z * 1.25, tiefe)), k); a = max(a, k); g = mix(g, uSc * 0.35 * smoothstep(0.35, 0.0, abs(fract(tiefe * 1.1 + t * 0.4) - 0.5)) * smoothstep(q.z * 1.2, 0.2, tiefe), k); } }
  float wuchs = smoothstep(auf * (uSf.z * 1.3) , auf * (uSf.z * 1.3) - 1.5, l); a *= wuchs; if (a < 0.01) discard; diffuseColor = vec4(c, a); tRough = 0.9; totalEmissiveRadiance += g * wuchs * (0.75 + 0.55 * uNight) / max(a, 0.25) * a;
}`;

export class Feldbild {
  /** @param {object} o { engine, h(x, z), mitte: {x, z}, P: Partie, farbton, farben: [[r,g,b] je Mitspieler], erde } */
  constructor({ engine, h, mitte, P, farbton = 0.5, farben }) {
    this.S = engine.scene; this.h = h; this.m = mitte; this.P = P; this.t = 0; this.f = spielfarben(farbton); this.wer = farben; const v3 = (c) => new THREE.Vector3(c[0], c[1], c[2]), v4 = (n) => Array.from({ length: n }, () => new THREE.Vector4()), F = P.G.feld; this.R = Math.max(...Array.from({ length: 72 }, (_, i) => rand(F, (i / 72) * TAU)));
    this.U = { uSf: { value: new THREE.Vector4(mitte.x, mitte.z, F.r, FORMEN.indexOf(F.form)) }, uSt: { value: new THREE.Vector4(1, 0, 0, 0) }, uSa: { value: v3(this.f.stein).multiplyScalar(0.72) }, uSb: { value: v3(this.f.moos).multiplyScalar(0.6) }, uSc: { value: v3(this.f.ort) }, uSg: { value: v3(this.f.glut) }, uSn: { value: v4(4) }, uSnf: { value: farben.concat(farben, farben, farben).slice(0, 4).map(v3) }, uSl: { value: v4(2) }, uSk: { value: v4(2) }, uSkf: { value: [v3(this.f.ort), v3(this.f.ort)] }, uSp: { value: new THREE.Vector4() }, uSd: { value: v4(8) }, uSw: { value: v4(4) } }; P.A.forEach((a, i) => { if (a.jagd) this.U.uSnf.value[i].set(...this.f.glut.slice(0, 3)); });
    this._boden(); this._dinge(); this.fk = Array.from({ length: FUNKEN }, () => ({ l: 0 })); this.fn = 0; this.roll = P.D.map(() => new THREE.Quaternion()); this._ax = new THREE.Vector3(); this._dq = new THREE.Quaternion(); this.warX = P.D.map((d) => [d.x, d.z]); this.pop = P.D.map(() => 0);
  }
  y(x, z) { return this.h(this.m.x + x, this.m.z + z); }

  _boden() {
    const { x: mx, z: mz } = this.m, R = this.R + 1.8, i0 = Math.floor((mx - R) / D), i1 = Math.ceil((mx + R) / D), j0 = Math.floor((mz - R) / D), j1 = Math.ceil((mz + R) / D), n = i1 - i0 + 1, m = j1 - j0 + 1, P = new Float32Array(n * m * 3), I = []; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const x = (i0 + i) * D, z = (j0 + j) * D, o = (j * n + i) * 3; P[o] = x - mx; P[o + 1] = this.h(x, z); P[o + 2] = z - mz; }
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < n - 1; i++) { if (Math.hypot((i0 + i + 0.5) * D - mx, (j0 + j + 0.5) * D - mz) > R + D) continue; const a = j * n + i, b = a + 1, c = a + n, d = c + 1; if ((i0 + i + j0 + j) & 1) I.push(a, c, b, b, c, d); else I.push(a, c, d, a, d, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const M = patchMaterial(base({ roughness: 0.9 }), { key: `mg-feld-${isPBR() ? 'pbr' : 'lite'}`, uniforms: this.U, fragmentPars: PARS, fragmentColor: FARBE }); M.transparent = true; M.depthWrite = false; M.polygonOffset = true; M.polygonOffsetFactor = -3; M.polygonOffsetUnits = -6; this.feld = new THREE.Mesh(g, M); this.feld.position.set(mx, 0, mz); this.feld.receiveShadow = true; this.feld.renderOrder = 1; this.S.add(this.feld); this.dreiecke = I.length / 3;
  }

  _dinge() {
    const { P, f } = this, F = new Form(), G = P.G, haupt = G.dinge.filter((d) => d.k !== 'meiden'); F.teil = 0; P.S.forEach(([x, z, r], i) => stein(F, f, this.m.x + x, this.y(x, z), this.m.z + z, r, i + G.feld.saat)); { const n = 26; for (let i = 0; i < n; i++) { const w = (i / n) * TAU, r = rand(G.feld, w) + 0.35, x = Math.sin(w) * r, z = Math.cos(w) * r; pfosten(F, f, this.m.x + x, this.y(x, z), this.m.z + z, w); } }
    if (G.dinge.some((d) => d.k === 'tragen')) P.A.forEach((a, i) => { if (a.jagd) return; nest(F, f, this.m.x + a.nest[0], this.y(...a.nest), this.m.z + a.nest[1], NEST * 0.86, this.wer[i]); this.U.uSn.value[i].set(a.nest[0], a.nest[1], NEST, 0); }); P.loecher.forEach((q, i) => { lochrand(F, f, this.m.x + q.x, this.y(q.x, q.z), this.m.z + q.z, LOCH * 0.72); this.U.uSl.value[i].set(q.x, q.z, LOCH * 0.74, 0); });
    this.eD = 1; P.D.forEach((d, i) => { F.teil = this.eD + i; const zweit = haupt.indexOf(d.g) === 1; BILDER[d.g.bild](F, f, zweit ? f.gut2 : f.gut, zweit ? f.haut2 : f.haut); }); this.eL = this.eD + P.D.length; P.L.forEach((l, i) => lampe(F, f, this.m.x + l.x, this.y(l.x, l.z), this.m.z + l.z, 0, this.eL + i)); this.teile = new Teile({ scene: this.S, form: F, n: this.eL + P.L.length }); this.dreiecke += this.teile.dreiecke;
  }

  /** Ein Funke. art: 0 fällt, 1 schwebt */
  funke(x, y, z, vx, vy, vz, l, g, c, a = 1, art = 0) { const f = this.fk[(this.fn = (this.fn + 1) % FUNKEN)]; f.x = x; f.y = y; f.z = z; f.vx = vx; f.vy = vy; f.vz = vz; f.l = f.l0 = l; f.g = g; f.c = c; f.a = a; f.art = art; }
  /** n Funken nach allen Seiten; x, z auf dem Feld, hoch über dem Boden */
  stiebe(x, hoch, z, n, c, v = 3, g = 0.2) { const y = this.y(x, z) + hoch; for (let i = 0; i < n; i++) { const w = i * 2.39996 + this.t, k = 0.4 + 0.6 * Math.random(); this.funke(this.m.x + x, y, this.m.z + z, Math.sin(w) * v * k, v * (0.5 + 0.8 * Math.random()), Math.cos(w) * v * k, 0.45 + 0.5 * Math.random(), g * (0.6 + 0.8 * Math.random()), c); } }

  /** Ein Bild. L: Leuchten, k: { auf: 0…1 wie weit das Feld gewachsen ist, eil: 0…1 Schlussphase, wach: Dinge sind da } */
  frame(dt, L, { auf = 1, eil = 0, wach = true } = {}) {
    const t = (this.t += dt), { P, U, f, teile: T } = this, mx = this.m.x, mz = this.m.z, G = P.G; U.uSt.value.set(klemm(P.rest / P.T, 0, 1), eil, glatt(0, 1, auf) * 1.05, 0); let nd = 0; P.D.forEach((d, i) => {
      const k = this.eD + i, b = d.g.bild, da = wach && (d.da || d.bei); this.pop[i] += ((da ? 1 : 0) - this.pop[i]) * (1 - Math.exp(-dt * (da ? 9 : 22))); const g = this.pop[i]; if (g < 0.02) { T.weg(k); this.warX[i] = [d.x, d.z]; return; } const [wx, wz] = this.warX[i], vx = dt > 0 ? (d.x - wx) / dt : 0, vz = dt > 0 ? (d.z - wz) / dt : 0, v = Math.hypot(vx, vz), sprung = v > 40; this.warX[i] = [d.x, d.z]; const Y = this.y(d.x, d.z); let hoch = (HOCH[b] || 0) + (HOCH[b] ? 0.07 * Math.sin(t * 2.1 + i * 1.9) : 0), dreh = d._w ?? 0, s = g * (1 + 0.25 * Math.sin(Math.PI * g)); if (v > 0.35 && !sprung) { const z = Math.atan2(vx, vz); dreh += Math.atan2(Math.sin(z - dreh), Math.cos(z - dreh)) * Math.min(1, dt * 9); } else if (['sammeln', 'tragen', 'treffen'].includes(d.g.k) && d.g.lauf === 'ruht') dreh = t * 0.8 + i; d._w = dreh;
      if (ROLLT.includes(b)) { if (v > 0.02 && !sprung) this.roll[i].premultiply(this._dq.setFromAxisAngle(this._ax.set(vz / v, 0, -vx / v), (v * dt) / 0.82)).normalize(); T.stell(k, mx + d.x, Y + 0.8 * s, mz + d.z, { q: this.roll[i], gross: s }); return; }
      if (d.g.k === 'takt') { const an = P.platte === d, p = P.schlag ? P.taktT / P.schlag : 0, l = an ? 0.7 + 1.5 * p : 0.12; if (an) U.uSp.value.set(d.x, d.z, p, 1); T.stell(k, mx + d.x, Y - 0.02 - 0.05 * (1 - g), mz + d.z, { gross: g, dreh: i }, [l, l, l]); return; }
      if (d.g.k === 'halten') { const n = P.D.slice(0, i).filter((q) => q.g.k === 'halten').length, q = U.uSk.value[n], c = d.wer >= 0 ? this.wer[d.wer] : f.ort, e = U.uSkf.value[n], m = 1 - Math.exp(-dt * 6); e.x += (c[0] - e.x) * m; e.y += (c[1] - e.y) * m; e.z += (c[2] - e.z) * m; q.set(d.x, d.z, g, d.wer >= 0 ? P.A[d.wer].halt : 0); T.stell(k, mx + d.x, Y, mz + d.z, { gross: g, dreh: t * 0.1 }, [0.7 + 0.5 * (d.wer >= 0), 0.9, 0.9]); return; }
      if (d.bei) { const a = d.bei, h = a.kopf || 1.7; T.stell(k, mx + a.x, this.y(a.x, a.z) + (a.y0 || 0) + h + 0.08 * Math.sin(t * 5), mz + a.z, { dreh: t * 1.4, gross: s * 0.95 }, [1.5, 1.5, 1.5], FLUG[b] || 3); return; } if (d.flug > 0) hoch = 0.8 + 1.5 * Math.sin(Math.PI * klemm(d.flug / 0.85, 0, 1)); if (d.g.lauf === 'springt') hoch += 0.9 * Math.sin(Math.PI * klemm((d.sprung || 0) / 0.5, 0, 1)); if (b === 'huepfling' && v > 0.4) hoch += 0.22 * Math.abs(Math.sin(t * 9 + i)); if (d.g.k === 'meiden') { const jagt = d.g.lauf === 'jagt'; if (nd < 8) U.uSd.value[nd++].set(d.x, d.z, jagt ? 1.25 : 0.98, g); if (b === 'dornigel') { dreh = t * (0.6 + v) + i; } T.stell(k, mx + d.x, Y + hoch, mz + d.z, { dreh, gross: s * 1.12, nick: b === 'distel' ? 0.06 * Math.sin(t * 2 + i) : 0 }, [1 + 0.35 * Math.sin(t * 5 + i), 1, 1], FLUG[b] || 3); return; }
      const reif = d.g.steigt ? 0.55 + 0.7 * klemm(d.alt / 9, 0, 1) : 1, l = 0.8 * reif + 0.2 * Math.sin(t * 3 + i); T.stell(k, mx + d.x, Y + hoch, mz + d.z, { dreh, gross: s * (d.g.k === 'fangen' ? 1.35 : 1.15) * (0.85 + 0.15 * reif), nick: d.flug > 0 ? t * 14 : 0 }, [l, l, l], (FLUG[b] || 3) * (v > 1 ? 1.4 : 1)); if (L && g > 0.6 && d.g.k !== 'treffen') L.punkt(mx + d.x, Y + hoch + 0.35, mz + d.z, 1.1 * reif, G.dinge.indexOf(d.g) === 1 ? f.gut2 : f.gut, 0.16 * g);
    }); for (let i = nd; i < 8; i++) U.uSd.value[i].w = 0; if (!wach) U.uSp.value.w = 0; P.L.forEach((l, i) => { const z = l.an ? 1 + 0.12 * Math.sin(t * 4 + i) : 0.06, p = (l._k = (l._k ?? 0) + ((l.an ? 1 : 0.7) - (l._k ?? 0)) * Math.min(1, dt * 7)); T.stell(this.eL + i, mx + l.x, this.y(l.x, l.z) + 1.66, mz + l.z, { gross: p * auf }, [z, z, z]); if (L && l.an) L.punkt(mx + l.x, this.y(l.x, l.z) + 1.66, mz + l.z, 2.4, f.gold, 0.3); });
    P.A.forEach((a, i) => { U.uSw.value[i].set(a.x, a.z, i ? 0.8 : 1.3, a.raus ? 0 : i ? 0.95 : 0.4); const q = U.uSn.value[i]; if (q.z > 0) q.w += ((a.traegt ? 1 : 0) - q.w) * Math.min(1, dt * 5); }); for (const q of this.fk) { if (q.l <= 0) continue; q.l -= dt; if (q.art === 0) q.vy -= 9 * dt; else { q.vx *= 1 - dt; q.vz *= 1 - dt; } q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const k = klemm(q.l / q.l0, 0, 1); L?.punkt(q.x, q.y, q.z, q.g * (0.5 + 0.5 * k), q.c, q.a * k); } T.frame(t);
  }
  dispose() { this.S.remove(this.feld); this.feld.geometry.dispose(); this.feld.material.dispose(); this.teile.dispose(); }
}
void PLATTE;
