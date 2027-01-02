// Die Schar: Dutzende echter Menschen und Tiere zugleich.
//
// Je Gestalt zwei gezeichnete Netze (nah, fern), so viele Exemplare wie nötig in einem Befehl. Jedes Exemplar sagt nur, wo es steht und welche zwei Zeilen seines Haltungsbilds gerade gelten (gestalt.js); gebeugt wird auf der
// Grafikkarte. Wie schnell jemand geht, entscheidet über Schritt und Lauf, und der Weg zählt die Schritte: Die Füße rutschen nicht. Wer steht, tut etwas: Menschen schauen, denken nach, trinken, telefonieren; Tiere fressen.

import * as THREE from '../../../../vendor/three.min.js';
import { base } from '../../../render/materials/common.js';
import { gewand } from '../stoff.js';
import { gewebe } from '../bauhuette/gewebe.js';
import { FELL_FARBE, FELL_MAIN, FELL_PARS, FELL_VERTEX } from './fell.js';
import { gestaltenAlt, holeGestalt } from './gestalt.js';
import { nurKarte } from '../../../render/schlank.js';

const GRENZE = [28, 90], glatt = (a, b, x) => { const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); return t * t * (3 - 2 * t); }, bruch = (x) => x - Math.floor(x);
let G3 = null; const glatt3 = () => { if (!G3) { G3 = new THREE.DataArrayTexture(new Uint8Array([128, 128, 128, 0]), 1, 1, 1); G3.needsUpdate = true; } return G3; };
const HALTUNG = /* glsl */ `
attribute vec4 aKn, aGw, aBew; uniform highp sampler2D tKn; uniform vec2 uKnM; varying vec2 vU; varying float vTon; vec3 gwPos, gwNo;
void gwHaltung(vec3 p, vec3 n) { vec4 A = vec4(0.0), B = A, C = A; vec4 q = vec4(p, 1.0); for (int i = 0; i < 4; i++) { float w = aGw[i]; if (w < 0.004) continue; float x = (aKn[i] * 3.0 + 0.5) * uKnM.x; float a = w * (1.0 - aBew.z); if (a > 0.002) { A += a * textureLod(tKn, vec2(x, aBew.x), 0.0); B += a * textureLod(tKn, vec2(x + uKnM.x, aBew.x), 0.0); C += a * textureLod(tKn, vec2(x + 2.0 * uKnM.x, aBew.x), 0.0); } a = w * aBew.z; if (a > 0.002) { A += a * textureLod(tKn, vec2(x, aBew.y), 0.0); B += a * textureLod(tKn, vec2(x + uKnM.x, aBew.y), 0.0); C += a * textureLod(tKn, vec2(x + 2.0 * uKnM.x, aBew.y), 0.0); } }
  gwPos = vec3(dot(A, q), dot(B, q), dot(C, q)); gwNo = normalize(vec3(dot(A.xyz, n), dot(B.xyz, n), dot(C.xyz, n))); }
`;
const HAUT = (tier, misch) => /* glsl */ `
{ vec4 hc = texture2D(tHaut, vU), hf = texture2D(tForm, vU);${misch ? ' { float w2 = step(2.5, vFa); hc = mix(hc, texture2D(tHaut2, vU), w2); hf = mix(hf, texture2D(tForm2, vU), w2); }' : ''} vec3 c = hc.rgb; c = c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
  ${tier ? FELL_FARBE : ''}
  diffuseColor.rgb *= c * mix(1.0, hf.a, 0.7) * vTon; diffuseColor.a = hc.a;
  vec3 px = dFdx(vTerraWPos), py = dFdy(vTerraWPos); vec2 tx = dFdx(vU), ty = dFdy(vU); float det = tx.x * ty.y - tx.y * ty.x; if (abs(det) > 1e-12) { vec3 T = normalize((px * ty.y - py * tx.y) / det), B = normalize((py * tx.x - px * ty.x) / det); tNormalW = (T * (hf.x * 2.0 - 1.0) + B * (hf.y * 2.0 - 1.0)) * 0.8; }
  ${tier ? 'float d2 = hu.x * hu.w - hu.y * hu.z; if (gwNah > 0.01 && abs(d2) > 1e-12) { vec3 T = normalize((px * hu.w - py * hu.y) / d2), B = normalize((py * hu.x - px * hu.z) / d2); tNormalW += T * nq.x + B * nq.y; }' : ''}
  tRough = hf.z; gwSpec = 0.55; tSkyVis = 0.94; }
`;

export class Schar {
  /** @param {object} o { engine, gruppe: Szene oder Gruppe } */
  constructor({ engine, gruppe }) { this.engine = engine; this.gruppe = gruppe; this.F = new Map(); this.S = new Map(); this.uhr = 0; this.nr = 0; this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); }
  /** Eine Gestalt; null, solange sie lädt. Wer sie braucht, fragt jedes Mal wieder */
  figur(id) { let f = this.F.get(id); if (!f) { f = { id, G: null, netze: null, zuletzt: 0 }; this.F.set(id, f); holeGestalt(this.engine.renderer, id, this.engine.level !== 'low').then((G) => { f.G = G; f.fehlt = !G; }); } f.zuletzt = this.uhr; if (!f.G) return null; if (!f.netze) this._netze(f); return f; }
  _netze(f) {
    const { G } = f, U = { tKn: { value: G.knochen }, uKnM: { value: new THREE.Vector2(1 / G.breit, 1 / G.hoch) }, tHaut: { value: G.haut }, tForm: { value: G.form } }, mensch = G.art === 'mensch', Z = G.fell, misch = !!G.haut2, tier = !mensch || misch, beid = mensch || !!Z;
    if (tier) { const [la, k, rel, fa] = G.haar; Object.assign(U, { uFh: { value: 1 / G.hoehe }, tGw: { value: glatt3() }, uFd: { value: new THREE.Vector4(la, k, 0, 0) } }); gewebe(this.engine.renderer, this.engine.level).then((V) => { U.tGw.value = V.gw; U.uFd.value.set(la, k, rel, fa); }).catch(() => {}); }
    if (Z) Object.assign(U, { uFz: { value: Z.z.map((v) => new THREE.Vector4(...v)) }, uFt: { value: Z.teil.map((v) => new THREE.Vector3(...v)) }, uFi: { value: new THREE.Vector3(...Z.iris) }, uGl: { value: new THREE.Vector3(...Z.glatt) }, uFa: { value: new THREE.Vector4(...Z.auge) }, uFb: { value: new THREE.Vector4(...Z.blick) }, uFn: { value: new THREE.Vector4(...Z.nase) }, uFs: { value: new THREE.Vector4(...Z.schweif) } }); if (misch) Object.assign(U, { tHaut2: { value: G.haut2 }, tForm2: { value: G.form2 } });
    const kenn = `${mensch ? 'mensch' : 'tier'}${Z ? '-zucht' : ''}${misch ? '-misch' : ''}`, vorn = `${Z ? '#define GW_ZUCHT\n' : ''}${misch ? '#define GW_MISCH\nuniform sampler2D tHaut2, tForm2;\n' : ''}`;
    const mat = gewand(base({ side: beid ? THREE.DoubleSide : THREE.FrontSide, roughness: 0.8, ...(mensch ? { alphaTest: 0.38 } : {}) }), { key: `gw-${kenn}`, uniforms: U, vertexPars: HALTUNG + (tier ? FELL_VERTEX : ''), vertexNormal: `gwHaltung(position, normal); vec3 objectNormal = gwNo; vU = uv; vTon = 0.9 + 0.2 * aBew.w;\n${tier ? FELL_MAIN : ''}`, vertexBegin: 'vec3 transformed = gwPos;\n', fragmentPars: `${vorn}uniform sampler2D tHaut, tForm; varying vec2 vU; varying float vTon;\n${tier ? FELL_PARS : ''}`, fragmentColor: HAUT(tier, misch) });
    const tief = new THREE.MeshDepthMaterial({ side: beid ? THREE.DoubleSide : THREE.FrontSide }); tief.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${HALTUNG}`).replace('#include <begin_vertex>', 'gwHaltung(position, vec3(0.0, 1.0, 0.0)); vU = uv; vAn = step(63.5, aKn.w); vec3 transformed = gwPos;').replace('void main() {', 'varying float vAn;\nvoid main() {'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tHaut; varying vec2 vU; varying float vAn;').replace('#include <map_fragment>', '#include <map_fragment>\nif (vAn < 0.5 && texture2D(tHaut, vU).a < 0.38) discard;'); }; tief.customProgramCacheKey = () => `gw-schar-tiefe-${mensch}`;
    f.netze = [G.nah, G.fern].map((g0, i) => { const g = nurKarte(g0.clone()), a = new THREE.InstancedBufferAttribute(new Float32Array(GRENZE[i] * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aBew', a); const m = new THREE.InstancedMesh(g, mat, GRENZE[i]); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.customDepthMaterial = tief; m.bew = a; this.gruppe.add(m); return m; }); f.mat = mat; f.tief = tief; G.nutzer++;
  }
  _fort(f) { if (!f.netze) return; for (const m of f.netze) { this.gruppe.remove(m); m.geometry.dispose(); m.dispose(); } f.mat.dispose(); f.tief.dispose(); f.netze = null; f.G.nutzer--; f.G.frei = performance.now(); }
  /**
   * Wen man seit anderthalb Minuten nicht gesehen hat, der gibt Netze, Bilder und Haltungen her. Sonst wüchse der Speicher mit jedem Menschen und jedem Tier, das einem begegnet (rund 1,5 MB
   * für jede Art), bis das Telefon die Seite beendet. Kommt er wieder, holt ihn figur() neu
   */
  _vergiss() { for (const [id, f] of this.F) if (f.G && this.uhr - f.zuletzt > 90) { this._fort(f); this.F.delete(id); } gestaltenAlt(); }
  beginn(dt) { this.uhr += dt; this.nr++; for (const f of this.F.values()) if (f.netze) f.netze[0].n = f.netze[1].n = 0; }
  /** Zeile im Haltungsbild. ph: Umläufe */
  zeile(f, name, ph) { const c = f.G.clips.get(name) || f.G.clips.get('steh'); return c.v0 + c.dv * bruch(ph); }
  /**
   * Stellt jemanden hin. wer: bleibt über die Bilder derselbe (Schlüssel für Schritte und Übergänge), v: Tempo in m/s, tut: Name einer Bewegung, wenn er steht (sonst fällt ihm selbst etwas ein)
   * @returns {boolean} false: Platz ist aus
   */
  stelle(f, wer, dt, { x, y, z, yaw, nick = 0, roll = 0, steigt = 0, s = 1, v = 0, tut = null, saat = 0.5, weit = 0 }) {
    s *= f.G.gross; const G = f.G, mensch = G.art === 'mensch', fern = weit > (mensch ? 17 : 13) * Math.max(0.6, G.hoehe * s * 0.6), N = f.netze[fern ? 1 : 0]; if (N.n >= GRENZE[fern ? 1 : 0]) return false; let S = this.S.get(wer); if (!S) { S = { ph: saat * 7, v: 0, t: saat * 90, a: null, ak: 0 }; this.S.set(wer, S); } S.nr = this.nr; dt = Math.min(dt, 0.1); S.v += (v - S.v) * (1 - Math.exp(-dt * 7)); S.t += dt; const m = Math.max(0.05, s), w = S.v / m;
    const L = mensch ? [['schlendern', 0.85], ['gehen', 1.45], ['traben', 2.3], ['laufen', 3.2]] : [['gehen', G.clips.get('gehen').weg / G.clips.get('gehen').dauer], ['laufen', G.clips.get('laufen').weg / G.clips.get('laufen').dauer]]; let i = 0; while (i < L.length - 2 && w > L[i + 1][1]) i++; const [a, va] = L[i], [b, vb] = L[Math.min(i + 1, L.length - 1)], k = glatt(va, vb, w), ca = G.clips.get(a), cb = G.clips.get(b); S.ph += (S.v * dt) / (m * (ca.weg + (cb.weg - ca.weg) * k)); const geht = tut === 'fliegen' || tut === 'gleiten' ? 0 : glatt(0.04, mensch ? 0.4 : va * 0.4, w); let v1, v2;
    if (G.flug) { const g = G.clips.get('gleiten'), a = G.clips.get('fliegen'); S.fl = (S.fl || saat) + dt / a.dauer; const w1 = 0.5 + 0.5 * Math.sin(S.t * 0.55 + saat * 17) + 0.35 * Math.sin(S.t * 0.23 + saat * 5), segelt = steigt > 0.4 ? 0 : glatt(0.62, 0.9, w1) * G.segelt; v1 = this.zeile(f, 'gleiten', S.t / g.dauer); v2 = this.zeile(f, 'fliegen', S.fl); return this._setz(f, N, x, y, z, yaw, nick, roll, s, v1, v2, 1 - segelt, saat); }
    // Was tut, wer steht? Alle paar Sekunden etwas anderes, mit weichem Übergang
    if (!S.a || S.t > S.bis || (tut && S.a !== tut)) { const c = tut || (mensch ? ['steh', 'schau', 'steh', 'denken', 'schau', 'hoeren', 'trinken', 'telefon', 'steh', 'lachen'][Math.floor(bruch(Math.sin(S.t * 12.9898 + saat * 78.233) * 43758.5453) * 10)] : bruch(Math.sin(S.t * 4.1 + saat * 51.7) * 917.3) < (G.raub ? 0.12 : 0.6) ? 'fressen' : 'steh'); if (c !== S.a) { S.alt = S.a; S.ak = 0; } S.a = c; const d = G.clips.get(c)?.dauer || 4; S.bis = S.t + d * Math.max(1, Math.round((5 + 9 * bruch(saat * 13.7 + S.t)) / d)); }
    S.ak = Math.min(1, S.ak + dt * 1.6); let misch; if (geht > 0.995) { v1 = this.zeile(f, a, S.ph); v2 = this.zeile(f, b, S.ph); misch = k; } else if (geht < 0.005) { const c = G.clips.get(S.a) || G.clips.get('steh'), d = S.alt && G.clips.get(S.alt); v1 = d ? this.zeile(f, S.alt, S.t / d.dauer) : this.zeile(f, S.a, S.t / c.dauer); v2 = this.zeile(f, S.a, S.t / c.dauer); misch = d ? glatt(0, 1, S.ak) : 1; } else { const c = G.clips.get(S.a) || G.clips.get('steh'); v1 = this.zeile(f, S.a, S.t / c.dauer); v2 = this.zeile(f, k > 0.5 ? b : a, S.ph); misch = geht; }
    return this._setz(f, N, x, y, z, yaw, nick, roll, s, v1, v2, misch, saat);
  }
  _setz(f, N, x, y, z, yaw, nick, roll, s, v1, v2, misch, saat) { this._e.set(nick, yaw, roll, 'YXZ'); this._m.compose(this._p.set(x, y, z), this._q.setFromEuler(this._e), this._s.setScalar(s)); this._m.toArray(N.instanceMatrix.array, N.n * 16); N.bew.setXYZW(N.n, v1, v2, misch, saat); N.n++; return true; }
  ende() { for (const f of this.F.values()) { if (!f.netze) continue; for (const m of f.netze) { m.count = m.n; m.visible = m.n > 0; if (m.n) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, m.n * 16); m.instanceMatrix.needsUpdate = true; m.bew.clearUpdateRanges(); m.bew.addUpdateRange(0, m.n * 4); m.bew.needsUpdate = true; } } } if (this.nr % 600 === 300) this._vergiss(); if (this.nr % 400 === 0) for (const [k, S] of this.S) if (S.nr < this.nr - 600) this.S.delete(k); }
  get zahl() { let n = 0; for (const f of this.F.values()) if (f.netze) n += f.netze[0].n + f.netze[1].n; return n; }
  dispose() { for (const f of this.F.values()) this._fort(f); this.F.clear(); this.S.clear(); }
}
/** Wer geht, hält auch an: Zeit, die in Wegen vergeht (τ), und wie schnell sie gerade läuft (0 … 1). Rund zwei Drittel der Zeit ist er unterwegs */
export function rast(t, saat, laenge = 38, anteil = 0.62) { const P = laenge * (0.7 + 0.8 * bruch(saat * 7.31)), u = (t + saat * 911) / P, n = Math.floor(u), f = (u - n) * P, a = P * anteil, k = 1.2, i = (x) => (x <= 0 ? 0 : x >= k ? x - k / 2 : (x * x) / (2 * k)), w = i(f) - i(f - a + k); return [n * (a - k) + w, f < a ? glatt(0, k, f) * (1 - glatt(a - k, a, f)) : 0]; }
