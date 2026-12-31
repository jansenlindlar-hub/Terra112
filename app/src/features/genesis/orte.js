// Die besonderen Orte in der Welt von GENESIS, so wie man sie erlebt: Gelände, leuchtende Muster im Boden, Wahrzeichen,
// Alleen, Schwebendes – und eine eigene Luft mit eigenem Licht, eigenen Farben und dem, was darin treibt.
//
// Entworfen sind sie anderswo (evolve/architekt.js). Hier werden aus einem Entwurf Dinge zum Umhergehen. Nur die nächsten
// Orte sind ganz da; von den übrigen sieht man das Wahrzeichen, wenn man nah genug ist.

import * as THREE from '../../../vendor/three.min.js';
import { Gelaende } from '../../evolve/orte.js';
import { ROLLEN, faerbe, stellen, teilnetz } from '../../evolve/architekt.js';
import { boden, bereit } from '../../evolve/domains/grund.js';
import { genre } from '../../evolve/genres.js';
import { oklch } from '../../evolve/color.js';
import { speciesMesh } from '../../evolve/world.js';
import { schacht, schachtNetz } from './unten/schacht.js';
import { Einbettung, verwittert } from './einbettung.js';
import { Karte } from './relief.js';
import { lage, mut } from './stoff.js';
import { WEG, wegMitte } from './haine.js';
import { Zeichen } from './zeichen.js';
import { grundton, stoffNr } from './kleid.js';
import { Schwarm } from './schwarm.js';

const N = 4, S = 256, WEIT = 2.9, NAH = 620, FERN = 3000;                                                // Orte zugleich im Boden, Kantenlänge je Karte, Kartenbreite in Radien, ab hier (m) wird aufgebaut, bis hier steht wenigstens das Wahrzeichen
const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), misch = (a, b, t) => a + (b - a) * t, glatt = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Shader-Bausteine für den Boden (terrain.js): Farbe, Muster und Weg der Orte, scharf aus jeder Nähe, dazu Wellen aus Licht */
export const ORT_PARS = /* glsl */ `
uniform sampler2D tOrt; uniform vec4 uOrt[${N}]; uniform vec4 uOrtD[${N}]; uniform vec4 uOrtM[${N}]; uniform vec4 uOrtW; uniform vec3 uOrtWF;
`;
export const ORT_FARBE = /* glsl */ `
float ortIn = 0.0; { float oW = clamp(gwD * 0.00022, 0.012, 0.3), oJ = terraNoise(gp * 0.21) - 0.5;
for (int i = 0; i < ${N}; i++) {
  vec4 O = uOrt[i]; vec2 d = gp - O.xy; float l = length(d) * O.z; if (O.w < 0.002 || l > 4.0) continue; vec4 D = uOrtD[i], M = uOrtM[i];
  vec2 q = vec2(d.x * D.x - d.y * D.y, d.x * D.y + d.y * D.x);
  // Der Weg geht draußen weiter, als ausgetretener Pfad durch das Land
  if (D.z > 0.0 && q.y > D.w && q.y < D.w * 1.1 + ${WEG}.0) { float v = q.y - D.w * 1.1, a = abs(q.x - sin(v * 0.024) * 9.0 * smoothstep(0.0, 70.0, v)) - D.z * mix(1.0, 0.62, smoothstep(0.0, 60.0, v)) - oJ * 0.9 - (gwC3 - 0.5) * 0.8, pf = O.w * smoothstep(0.5 + oW * 6.0, -0.5 - oW * 6.0, a) * (1.0 - smoothstep(${WEG - 45}.0, ${WEG}.0, v)) * smoothstep(0.9, 2.4, gwH) * smoothstep(1.06, 1.3, l); if (pf > 0.002) { vec2 kq = gp * 1.35; vec2 ki = floor(kq); float kz = terraHash(ki), ks = smoothstep(0.34, 0.24, length(kq - ki - 0.5 - (vec2(kz, terraHash(ki + 5.0)) - 0.5) * 0.4)) * step(0.45, kz) * (1.0 - smoothstep(0.1, 0.5, gwPx)); vec3 pc = mix(uKl[8], uKl[7], 0.5 + 0.25 * gwB) * gwKorn * (0.86 + 0.3 * oJ); pc = mix(pc, uKl[5] * (0.8 + 0.4 * kz), ks * 0.8); gwC = mix(gwC, pc, pf * 0.92); gwDurch *= 1.0 - pf; if (uNight > 0.01) totalEmissiveRadiance += (M.rgb * 0.75 + 0.12) * (pf * uNight * mix(0.07, ks * (0.25 + 0.75 * kz), 1.0 - smoothstep(0.1, 0.5, gwPx)) * (0.65 + 0.35 * sin(uTime * 0.8 - v * 0.11))); } }
  if (l > 1.44) continue; vec2 uv = clamp(q * O.z * ${(1 / WEIT).toFixed(5)} + 0.5, 0.003, 0.997);
  vec4 t = textureLod(tOrt, (vec2(float(i - (i / 2) * 2), float(i / 2)) + uv) * 0.5, 0.0);
  // Der Rand franst aus: Zungen des Orts greifen ins Land und umgekehrt
  float k = O.w * (1.0 - smoothstep(0.9, 1.34, l + oJ * 0.34 + (gwB - 0.5) * 0.3)), m = smoothstep(-oW, oW, t.a - 0.5) * (1.0 - smoothstep(0.98, 1.03, l));
  float wq = abs(q.x) - D.z - oJ * 0.45, wg = D.z > 0.0 ? smoothstep(oW * 8.0, -oW * 8.0, wq) * smoothstep(-1.0, 1.0, q.y) * (1.0 - smoothstep(1.12, 1.36, l + oJ * 0.2)) : 0.0;
  float fl = 0.84 + 0.32 * terraNoise(gp * 0.7); vec3 c = t.rgb * t.rgb * gwKorn * fl;
  // Der Weg ist aus Platten, die Moos und Erde des Orts umschließen; das Muster ist eingelegt und hat eine feine dunkle Fuge
  if (wg > 0.01) { vec2 pq = q * 0.95 + (vec2(terraNoise(q * 1.7), terraNoise(q * 1.7 + 9.0)) - 0.5) * 0.35; pq.x += 0.5 * mod(floor(pq.y), 2.0); vec2 pf = abs(fract(pq) - 0.5); float fuge = smoothstep(0.40, 0.47, max(pf.x, pf.y)) * (1.0 - smoothstep(0.08, 0.5, gwPx)), pl = terraHash(floor(pq)); vec3 st = mix(uKl[5], M.rgb, 0.34) * (0.8 + 0.34 * pl) * mix(1.0, gwKorn, 0.7); c = mix(c, mix(st, c * 0.62, fuge), wg * (0.86 - 0.2 * smoothstep(-0.7, 0.0, wq))); tNormalW *= 1.0 - 0.5 * wg; }
  c = mix(c, M.rgb * fl * mix(1.0, gwKorn, 0.45), m); c *= 1.0 - 0.34 * smoothstep(0.035, 0.0, abs(t.a - 0.5) - oW) * (1.0 - smoothstep(0.98, 1.03, l)) * (1.0 - smoothstep(30.0, 120.0, gwD));
  gwC = mix(gwC, c, k); ortIn = max(ortIn, k); float mm = max(m, wg * 0.3);
  totalEmissiveRadiance += M.rgb * (max(m, wg * 0.16 * smoothstep(0.35, 0.0, abs(wq))) * k * M.w * (0.1 + 0.95 * uNight) * (0.82 + 0.18 * sin(uTime * 0.9 - l * 14.0)));
  tRough = mix(tRough, 0.7 - 0.3 * mm, k * 0.7); tNormalW *= 1.0 - 0.6 * k * m; gwDurch *= 1.0 - 0.8 * k; gwSpec = mix(gwSpec, 0.7, k);
}
if (uOrtW.w > 0.002) { float r = length(gp - uOrtW.xy) - uOrtW.z; totalEmissiveRadiance += uOrtWF * uOrtW.w * (exp(-r * r * 0.05) + 0.25 * exp(-r * r * 0.004) * step(r, 0.0)); } }
`;

export class Orte {
  /** @param {object} o { engine, land: (x, z) → nackte Höhe } */
  constructor({ engine, land }) {
    this.engine = engine; this.roh = land; this.land = (x, z) => verwittert(x, z, this.roh(x, z), this.roh); this.G = new Einbettung(this.land); this.karte = new Karte((x, z) => this.hoehe(x, z)); this.zeichen = new Zeichen(engine); this.schwarm = new Schwarm(engine, (x, z) => this.hoehe(x, z)); this._L = new THREE.Vector3(0.3, 0.8, 0.5); this.auchInnen = false; lage.orte = this; this.nah = []; this.slot = new Array(N).fill(null); this.bau = []; this.t = 0; this.wach = new Set(); this.welle = null;
    this.data = new Uint8Array(S * 2 * S * 2 * 4); this.tex = new THREE.DataTexture(this.data, S * 2, S * 2, THREE.RGBAFormat); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.generateMipmaps = false; this.tex.needsUpdate = true; const v4 = () => Array.from({ length: N }, () => new THREE.Vector4(0, 0, 0, 0));
    this.uniforms = { tOrt: { value: this.tex }, uOrt: { value: v4() }, uOrtD: { value: v4() }, uOrtM: { value: v4() }, uOrtW: { value: new THREE.Vector4() }, uOrtWF: { value: new THREE.Color(1, 1, 1) } };
    this._q = new THREE.Quaternion(); this._q2 = new THREE.Quaternion(); this._m = new THREE.Matrix4(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this._ax = new THREE.Vector3(); this._up = new THREE.Vector3(0, 1, 0);
  }

  /** Neue Liste der Orte. Hat sich inzwischen das Land geändert, sucht jeder Ort seine Höhe neu (einbettung.js) @returns {boolean} andere Orte als vorher? */
  setze(orte) { const f = [[13, 71], [-911, 420], [1730, -260], [-350, -2900], [640, 1510]].map(([x, z]) => this.roh(x, z).toFixed(3)).join(); if (f !== this._land) { this._land = f; this.G.neuesLand(); this.karte.neu(); } const neu = orte.length !== this.G.orte.length || orte.some((o, i) => o !== this.G.orte[i]); if (neu) this.G.setze(orte); return neu; }
  get alle() { return this.G.orte; }
  hoehe(x, z) { return this.G.hoehe(x, z, this.land(x, z)); }
  /** Der nächste Ort, wenn man ihn schon spürt: { o, l: Abstand zur Mitte in Radien, k: 0 draußen … 1 mittendrin }. Seine Luft reicht weiter als sein Boden. */
  wo(x, z) { let b = null, bl = 2.1; for (const o of this.alle) { const l = Math.hypot(x - o.x, z - o.z) / o.R; if (l < bl) { bl = l; b = o; } } return b ? { o: b, l: bl, k: 1 - glatt(1.02, 2.05, bl) } : null; }
  /** Darf hier etwas aus der übrigen Welt stehen? auchInnen: Gras und Blumen fragen auch in den Orten selbst – dann zählt nur, was andere sperren (Bauplätze, Rennstrecken) */
  frei(x, z, r = 1, rand = 0) { if (this.auchInnen) return true; if (rand) { for (const o of this.alle) if (Math.hypot(x - o.x, z - o.z) < o.R * 1.2 + rand) return false; return true; } const o = this.G.bei(x, z); if (!o) return true; const l = Math.hypot(x - o.x, z - o.z) / o.R; return l > 1.06 + 0.3 * r; }

  /**
   * Der Grund eines Orts an einer Stelle, aus seiner Karte. out: a Genre, s Platz im Shader (uOrtM), b drei Blütenfarben, k wie sehr er
   * gilt (0…1), c Farbe (linear), m Muster oder Weg (0…1). @returns {boolean} false: hier ist kein fertiger Ort
   */
  imOrt(x, z, out) {
    const o = this.G.bei(x, z); if (!o || o.slot === undefined || !o.karte) return false; const dx = x - o.x, dz = z - o.z, l = Math.sqrt(dx * dx + dz * dz) / o.R, u = dx * o.c - dz * o.s, v = dx * o.s + dz * o.c, W = o.R * WEIT, D = this.data, i = Math.floor(klemm(u / W + 0.5, 0, 0.999) * S) + (o.slot % 2) * S, j = Math.floor(klemm(v / W + 0.5, 0, 0.999) * S) + (o.slot >> 1) * S, e = (j * S * 2 + i) * 4, c = (out.c ||= [0, 0, 0]);
    out.a = o.genre.a; out.s = o.slot; out.b = o.blueten ||= [0, 1, 2].map((q) => { const f = [0, 0, 0], g = (o.g ||= genre(o.genre)); oklch(klemm(0.76 + 0.4 * g.l, 0.5, 0.92), 0.13 * Math.min(1.35, g.ch), g.h[q % g.h.length] + 0.02 * q, f); return f; }); out.k = 1 - glatt(0.9, 1.34, l); for (let q = 0; q < 3; q++) c[q] = (D[e + q] / 255) ** 2; const E = o.E; out.m = l < 1.02 ? glatt(0.45, 0.5, D[e + 3] / 255) : 0; if (E?.weg && v > -1 && l < 1.28 && Math.abs(u) < E.wegbreite * 0.5 + 0.45) out.m = 1; return true;
  }

  /** Orte, deren Weg an dieser Stelle vorbeiführt (Umkreis r) */
  wege(x, z, r) { return this.alle.filter((o) => { const dx = x - o.x, dz = z - o.z; if (Math.abs(dx) > o.R + WEG + 30 || Math.abs(dz) > o.R + WEG + 30) return false; const v = dx * o.s + dz * o.c; return v > o.R - r && v < o.R * 1.1 + WEG + r && Math.abs(dx * o.c - dz * o.s - wegMitte(v, o.R)) < 3 + r && o.E?.weg; }); }
  /** Liegt diese Stelle auf dem Weg eines der Orte L (siehe wege)? */
  aufWeg(L, x, z) { for (const o of L) { const dx = x - o.x, dz = z - o.z, v = dx * o.s + dz * o.c, d = v - o.R * 1.1; if (v < o.R || d > WEG - 12) continue; if (Math.abs(dx * o.c - dz * o.s - wegMitte(v, o.R)) < o.E.wegbreite * 0.5 * misch(1, 0.62, glatt(0, 60, d)) + 0.25) return true; } return false; }

  // ───────────────────────────────────────────────────────────────────── Aufbauen ──

  /** Karte des Bodens: Farbe (als Wurzel) und das Muster als Abstand zur nächsten Kante in Metern (0,5 = Kante, ±4 m) */
  *_karte(o, i) {
    const E = o.E, W = E.R * WEIT, d = W / S, F = new Float32Array((S + 2) * (S + 2)), c = [0, 0, 0], ox = (i % 2) * S, oy = Math.floor(i / 2) * S, D = this.data; let t = performance.now();
    for (let y = 0; y < S + 2; y++) { bereit(E.grund); for (let x = 0; x < S + 2; x++) { const X = (x - 0.5) * d - W / 2, Z = (y - 0.5) * d - W / 2, b = boden(X, Z, E.R, E.S); F[y * (S + 2) + x] = b[1]; if (x && y && x <= S && y <= S) { oklch(klemm(E.grundfarbe[1] + 0.25 * b[3], 0.04, 0.96), 0.16 * E.grundfarbe[2] * (1 + 0.6 * b[4]), E.grundfarbe[0] + 0.12 * b[2], c); const e = ((oy + y - 1) * S * 2 + ox + x - 1) * 4; for (let j = 0; j < 3; j++) D[e + j] = Math.round(Math.sqrt(c[j]) * 255); } } if (performance.now() - t > 2.5) { yield; t = performance.now(); } }
    for (let y = 1; y <= S; y++) for (let x = 1; x <= S; x++) { const k = y * (S + 2) + x, gx = (F[k + 1] - F[k - 1]) / (2 * d), gz = (F[k + S + 2] - F[k - S - 2]) / (2 * d), m = F[k] / (Math.hypot(gx, gz) + 0.004); D[((oy + y - 1) * S * 2 + ox + x - 1) * 4 + 3] = Math.round(255 * klemm(0.5 + m / 8, 0, 1)); }
    this.tex.needsUpdate = true;
  }
  /** Baut einen Ort auf, Stück für Stück: erst Boden, dann Schicht um Schicht */
  *_baue(o, flora) {
    const E = o.E, g = (o.g ||= genre(o.genre)), i = this.slot.indexOf(null), U = this.uniforms; if (i < 0) return; if (!E) { o.tot = true; return; }      // unlesbar: Dann bleibt dort das bloße Land
    this.slot[i] = o; o.slot = i; U.uOrt.value[i].set(o.x, o.z, 1 / o.R, 0); U.uOrtD.value[i].set(o.c, o.s, E.weg ? E.wegbreite * 0.5 : 0, o.R); yield* this._karte(o, i); o.karte = true; flora.rasen?.neuIm(o.x, o.z, o.R * 1.42);
    const c = [0, 0, 0]; oklch(E.musterfarbe[1], 0.17 * E.musterfarbe[2], E.musterfarbe[0], c); U.uOrtM.value[i].set(c[0], c[1], c[2], g.glut); o.dinge = []; o.hart = []; const L = stellen(E); yield;
    for (const { s, d } of L) { const Q = ROLLEN[s.rolle]; if (Q.lebt || !d.length) continue; const voll = teilnetz(s.teil, 0, speciesMesh, s.gross); yield; const fern = teilnetz(s.teil, 1, speciesMesh, s.gross); yield; const D = this._schicht(o, s, d, voll, fern, flora, o.dinge.length, o.hart); if (D) o.dinge.push(D); yield; }
    { const S = schacht(o); if (S) { const y = this.hoehe(S.x, S.z), m = schachtNetz(), M = new Float32Array(16), P = Float32Array.of(S.x, y, S.z, 1); this._matrix(M, 0, S.x, y - 0.06, S.z, 1, S.a, 0, 0); const D = flora.stelle({ ort_: true, id: `${o.id}_sch`, art: 'ort', dom: 'bauwerk', name: '', quelltext: '', dichte: 0, height: 3.3, radius: 2.2, wind: 0, glow: 0, schatten: true, mesh: m, lod: m }, M, P); if (D) { D.ort = o; D.rolle = 'schacht'; D.seit = this.t; o.dinge.push(D); } yield; } }
    o.da = true; o.mix = 0; this._fernWeg(o, flora);
  }
  /** Stellt eine Schicht auf: Netze in den Farben des Orts, jedes Ding an seinen Platz. hart: Liste der Hindernisse (null: nur zum Ansehen) */
  _schicht(o, s, d, voll, fern, flora, nr, hart) {
    const g = o.g, Q = ROLLEN[s.rolle], n = d.length / 8, dreh = hart && s.gang !== 'steht' && (Q.luft || s.rolle === 'herz'), M = new Float32Array(n * 16), P = new Float32Array(n * 4), mix = o.genre.b && nr % 3 === 2 ? o.genre.b : o.genre.a, stoff = stoffNr(mix), farb = (m) => grundton(faerbe(m.c, g, s.farbe), stoff), leuchtet = Q.leucht ? 1 : s.glueh ? 0.35 + 0.65 * g.leucht : g.leucht * 0.12, roh = new Float32Array(n * 8);
    const a = { ort_: true, id: `${o.id}_${hart ? nr : `f${nr}`}`, art: s.teil.dom === 'form' ? 'pflanze' : 'ort', dom: s.teil.dom, name: s.teil.name || '', quelltext: '', dichte: 0, height: voll.h, radius: voll.r, wind: s.teil.dom === 'form' ? klemm(1.6 / Math.sqrt(s.gross), 0.08, 0.8) : 0, glow: klemm(leuchtet + voll.glow * 0.4, 0, 1), schatten: !!hart && s.gross > 1.2, himmel: s.rolle === 'himmel', mass: s.gross, stoff, klA: this._ton(o, 0, (nr * 0.618 + 0.13) % 1), klB: this._ton(o, 1, s.glueh ? 1.5 : 1), mesh: { position: voll.p, normal: voll.n, color: farb(voll), index: voll.x, lampe: voll.lampe, blatt: voll.b }, lod: { position: fern.p, normal: fern.n, color: farb(fern), index: fern.x, lampe: fern.lampe, blatt: fern.b } };
    for (let k = 0; k < n; k++) { const e = k * 8, [x, z] = Gelaende.hinaus(o, d[e], d[e + 2]), hoch = s.rolle === 'himmel'; if (hoch) d[e + 3] = Math.min(d[e + 3], 105); let y = this.hoehe(x, z) + (Q.luft ? d[e + 1] : -0.02 * d[e + 3]); if (hoch) y = Math.max(y, Math.max(0, this.hoehe(x, z)) + 80 - d[e + 3] * (Math.min(0, voll.h * Math.cos(d[e + 5])) - voll.r * Math.abs(Math.sin(d[e + 5]))));      // ein Riese ist um seinen Fuß geneigt; auch seine tiefste Stelle bleibt weit über den Köpfen
      roh.set([x, y, z, d[e + 3], this._wink(o, d[e + 4]), d[e + 5], this._wink(o, d[e + 6]), d[e + 7]], e); this._matrix(M, k, x, y, z, d[e + 3], roh[e + 4], d[e + 5], roh[e + 6]); P.set([x, y, z, d[e + 3]], k * 4); if (hart && !Q.luft) { const f = voll.fuss * d[e + 3]; if (d[e + 3] > 1.6 && f > 0.12 && s.rolle !== 'busch') hart.push(x, z, f * (s.teil.dom === 'form' ? 0.55 : 0.92), y + voll.h * d[e + 3]); } }
    const D = flora.stelle(a, M, P); if (!D) return null; D.ort = o; D.rolle = s.rolle; D.seit = this.t; if (dreh) { D.bewegt = true; D.gang = s.gang; D.roh = roh; } return D;
  }

  /** Die beiden Farben, mit denen der Stoff eines Orts malt (kleid.js): 0 die seines Musters, 1 der zweite Ton des Genres; w wird mitgegeben */
  _ton(o, i, w) { const c = [0, 0, 0], E = o.E, h = o.g.h; if (i) oklch(klemm(0.68 + 0.4 * o.g.l, 0.4, 0.9), 0.15 * Math.min(1.3, o.g.ch), h[1] ?? h[0], c); else oklch(Math.max(0.6, E.musterfarbe[1]), 0.17 * E.musterfarbe[2], E.musterfarbe[0], c); return new THREE.Vector4(c[0], c[1], c[2], w); }

  /**
   * Orte am Horizont: das Wahrzeichen und die drei größten Schichten, grob und meist nur als Bild gezeichnet (flora.js · Karten). So
   * trägt jede Insel von weitem ihr Zeichen, lange bevor man ankommt.
   */
  *_fernbau(o, flora) {
    const E = o.E; o.g ||= genre(o.genre); if (!E) { o.tot = true; return; } o.fern = []; const wert = ({ s, d }) => (s.rolle === 'herz' ? 1e6 : ROLLEN[s.rolle].luft ? 0 : s.gross * Math.sqrt(d.length / 8)), L = stellen(E); yield;
    for (const { s, d } of L.filter((q) => q.d.length && !ROLLEN[q.s.rolle].lebt && q.s.gross > 4.5).sort((p, q) => wert(q) - wert(p)).slice(0, 4)) { let netz = teilnetz(s.teil, 2, speciesMesh, s.gross); if (!netz.x.length) netz = teilnetz(s.teil, 1, speciesMesh, s.gross); yield; if (!netz.x.length) continue; if (!o.fern) return; const D = this._schicht(o, s, d, netz, netz, flora, o.fern.length, null); if (!D) break; o.fern.push(D); yield; }
  }
  _fernWeg(o, flora) { if (!o.fern) return; for (const D of o.fern) flora.raeume(D); o.fern = null; }
  /** Drehung im Ort → Drehung in der Welt (der Ort ist um dreh gedreht) */
  _wink(o, a) { const s = Math.sin(a), c = Math.cos(a), x = s * o.c + c * o.s, z = -s * o.s + c * o.c; return Math.atan2(x, z); }
  _matrix(M, k, x, y, z, s, yaw, al, a) { this._q.setFromAxisAngle(this._up, yaw); if (al) { this._ax.set(Math.cos(a), 0, -Math.sin(a)); this._q2.setFromAxisAngle(this._ax, al); this._q.premultiply(this._q2); } this._m.compose(this._p.set(x, y, z), this._q, this._s.setScalar(s)); this._m.toArray(M, k * 16); }
  _raeume(o, flora) { for (const D of o.dinge || []) flora.raeume(D); o.dinge = null; o.hart = null; o.da = false; o.karte = false; o.ruhe?.(); if (o.slot !== undefined) { flora.rasen?.neuIm(o.x, o.z, o.R * 1.42); this.slot[o.slot] = null; this.uniforms.uOrt.value[o.slot].w = 0; o.slot = undefined; } }

  // ──────────────────────────────────────────────────────────────────── Jedes Bild ──

  update(dt, cam, flora, ms = 2) {
    { const l = this.engine.sunLight, L = l ? this._L.subVectors(l.position, l.target.position) : this._L.set(0, 0, 0), n = L.length(); this.karte.update(cam.position, n > 1 ? L.multiplyScalar(1 / n) : null, ms > 5 ? 9 : 0.7); }          // Vor dem ersten Bild steht die Sonne noch nirgends; die Höhen lassen sich schon rechnen
    this.t += dt; const px = cam.position.x, pz = cam.position.z; if ((this._z = (this._z || 0) - dt) < 0) { this._z = 0.5; this._lage(px, pz); const A = this.alle.map((o) => [Math.hypot(o.x - px, o.z - pz) - o.R, o]).sort((p, q) => p[0] - q[0]); this.nah = A; const soll = A.filter((x) => !x[1].tot).filter((x, i) => i < N && x[0] < NAH * (flora.scale || 1) + 160).map((x) => x[1]); for (const o of this.slot) if (o && !soll.includes(o) && (Math.hypot(o.x - px, o.z - pz) - o.R > NAH * (flora.scale || 1) + 260 || soll.length >= N) && this._am !== o) this._raeume(o, flora); if (!this._bau) { const o = soll.find((q) => q.slot === undefined); if (o && this.slot.includes(null) && !flora.todo.length) { this._am = o; this._bau = this._baue(o, flora); } }
      const weit = A.filter(([d, o]) => !o.tot && !o.da && d < FERN * (flora.scale || 1)).slice(0, this.engine.level === 'low' ? 5 : 12).map((x) => x[1]); this._weit = weit; for (const o of this.alle) if (o.fern && !weit.includes(o) && Math.hypot(o.x - px, o.z - pz) > FERN * 1.15 * (flora.scale || 1)) this._fernWeg(o, flora); if (!this._bau && !flora.todo.length) { const o = weit.find((q) => !q.fern); if (o) this._bau = this._fernbau(o, flora); } }
    if (this._bau) { const end = performance.now() + ms; do { if (this._bau.next().done) { this._bau = null; this._am = null; this._z = 0; break; } } while (performance.now() < end); }
    for (const o of this.slot) if (o) { const e = this.uniforms.uOrt.value[o.slot]; if (o.da || e.w > 0) e.w = Math.min(1, e.w + dt * 0.7); }
    for (const o of this.slot) if (o?.da) for (const D of o.dinge) if (D.bewegt) this._bewege(D, cam, flora);
    this.zeichen.update(dt, cam, this.nah, (x, z) => this.hoehe(x, z)); this.schwarm.update(dt, cam);
    const W = this.uniforms.uOrtW.value; if (this.welle) { this.welle.r += dt * this.welle.v; W.set(this.welle.x, this.welle.z, this.welle.r, this.welle.k * Math.max(0, 1 - this.welle.r / this.welle.R)); if (this.welle.r > this.welle.R) this.welle = null; } else W.w = 0;
  }
  /** Was ist das hier für eine Gegend? (stoff.js · lage) */
  _lage(x, z) { const y = this.hoehe(x, z), s = Math.hypot(this.hoehe(x + 9, z) - y, this.hoehe(x, z + 9) - y) / 9; lage.y = y; lage.ort[0] = x; lage.ort[1] = z; mut(y, s, klemm(0.78 - y / 620 - s * 0.35, 0, 1), lage.amp, lage.S, lage.mut); lage.sohle = this.karte.sohle(x, z); }
  /** Fertig aufgebaut, was von hier aus zu sehen sein soll? */
  get fertig() { return !(this._bau && this._am) && !(this.nah || []).some(([d, o], i) => i < 1 && d < 420 && !o.da && !o.tot) && !(this._weit || []).slice(0, 6).some((o) => !o.da && !o.fern && !o.tot); }

  /** Schwebendes, Kreisendes, Drehendes: jedes Bild an seinen Platz. Ein Wahrzeichen dreht sich nur langsam. */
  _bewege(D, cam, flora) {
    const { k, roh, gang, ort: o } = D, t = this.t, px = cam.position.x, py = cam.position.y, pz = cam.position.z, q = flora.scale, L = k.lod.instanceMatrix.array, F = k.full.instanceMatrix.array; let nf = 0, nl = 0; const h = o.auf || 0;
    for (let i = 0; i < D.n; i++) {
      const e = i * 8, gr = roh[e + 3], r = roh[e + 7]; let x = roh[e], y = roh[e + 1], z = roh[e + 2], yaw = roh[e + 4], al = roh[e + 5]; const luft = ROLLEN[D.rolle].luft;
      if (luft) { y += Math.sin(t * (0.35 + 0.2 * r) + i * 1.7) * Math.min(2.4, 0.35 + gr * 0.12) + h * 3; if (gang === 'dreht') yaw += t * (0.22 + 0.15 * r); if (gang === 'kreist') { const w = t * (0.05 + 0.03 * Math.abs(r)) * (D.rolle === 'himmel' ? 0.12 : 1), dx = x - o.x, dz = z - o.z, c = Math.cos(w), s = Math.sin(w); x = o.x + dx * c + dz * s; z = o.z - dx * s + dz * c; yaw += w; } al += 0.05 * Math.sin(t * 0.6 + i); } else yaw += t * 0.05;
      const dx = x - px, dy = y - py, dz = z - pz, l = Math.sqrt(dx * dx + dy * dy + dz * dz); if (l > 220 + gr * 95 * q) continue; const near = l < (10 + gr * 5.2) * q * flora.fein; if (near && nf < 20) this._matrix(F, nf++, x, y, z, gr, yaw, al, roh[e + 6]); else if (nl < 200) this._matrix(L, nl++, x, y, z, gr, yaw, al, roh[e + 6]); D.P[i * 4] = x; D.P[i * 4 + 1] = y; D.P[i * 4 + 2] = z;
    }
    for (const [m, c] of [[k.full, nf], [k.lod, nl]]) { m.count = c; m.visible = c > 0; if (c) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, c * 16); m.instanceMatrix.needsUpdate = true; } }
  }

  /** Schiebt einen Kreis aus allem, was in den Orten fest steht. @returns {boolean} stand etwas im Weg? */
  schiebe(p, r, feet) { let hit = false; for (const o of this.slot) { const H = o?.hart; if (!H || Math.abs(p.x - o.x) > o.R * 1.5 || Math.abs(p.z - o.z) > o.R * 1.5) continue; for (let i = 0; i < H.length; i += 4) { if (feet > H[i + 3]) continue; const R = H[i + 2] + r, dx = p.x - H[i], dz = p.z - H[i + 1], l = Math.hypot(dx, dz); if (l < R && l > 1e-4) { p.x += (dx / l) * (R - l); p.z += (dz / l) * (R - l); hit = true; } } } return hit; }

  /** Hindernisse der Orte in einem Rechteck als [x, z, Halbmesser, unten, oben] */
  walzen(x0, z0, x1, z1, aus) { for (const o of this.slot) { const H = o?.hart; if (H) for (let i = 0; i < H.length; i += 4) if (H[i] > x0 && H[i] < x1 && H[i + 1] > z0 && H[i + 1] < z1) aus.push([H[i], H[i + 1], H[i + 2], -1e4, H[i + 3]]); } }
  /** Abstand zu allem, was in den Orten fest steht, höchstens weit */
  abstand(x, y, z, weit) { for (const o of this.slot) { const H = o?.hart; if (!H || Math.abs(x - o.x) > o.R * 1.5 + weit || Math.abs(z - o.z) > o.R * 1.5 + weit) continue; for (let i = 0; i < H.length; i += 4) { const w = Math.max(0, Math.hypot(x - H[i], z - H[i + 1]) - H[i + 2]); if (w < weit) weit = Math.min(weit, Math.hypot(w, Math.max(0, y - H[i + 3]))); } } return weit; }

  /** Eine Welle aus Licht läuft über den Boden */
  licht(x, z, R, farbe, k = 1.4, v = 42) { this.welle = { x, z, r: 0, R, k, v }; this.uniforms.uOrtWF.value.setRGB(farbe[0], farbe[1], farbe[2]); }
  dispose() { if (lage.orte === this) { lage.orte = null; lage.klang = null; } this.karte.dispose(); this.zeichen.dispose(); this.schwarm.dispose(); this.tex.dispose(); this._bau = null; for (const o of this.alle) { o.fern = null; o.dinge = null; o.hart = null; o.da = false; o.karte = false; o.ruhe?.(); o.slot = undefined; } }
}
