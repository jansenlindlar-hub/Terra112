// Ein Netz aus einem Rezept, frei im Raum bewegt: Fähren, Tore, Läufer, alles, was sich rührt und kein loses Ding ist. Oberflächen wie bei allem, was GENESIS baut.
import * as THREE from '../../vendor/three.min.js';
import { legePalette } from '../features/genesis/bauhuette/flaechenstapel.js';
import { fotostapelDa } from '../features/genesis/bauhuette/fotostapel.js';

const N0 = new Map();
/** Die Geometrie eines Rezepts, einmal für alle. gd: Gedanke wie { r: 'faehre_' }; fein: 0,2 … 1 */
export function form(spiel, gd, fein = 0.9) {
  const n = JSON.stringify(gd) + fein; let N = N0.get(n); if (!N) { N = { a: null, b: null }; N0.set(n, N); spiel.bauh.leib(gd, fein, (r) => {
    if (!r) { N.fehlt = true; return; } N.pal = r.pal; N.fotos = r.fotos; const A = { position: new THREE.BufferAttribute(r.p, 3), normal: new THREE.BufferAttribute(r.n, 4, true), aC: new THREE.BufferAttribute(r.c, 4, true), aS: new THREE.BufferAttribute(r.s, 4), aM: new THREE.BufferAttribute(r.m, 4, true), aB: new THREE.BufferAttribute(r.b, 4) }, G = (idx) => { if (!idx.length) return null; const g = new THREE.BufferGeometry(); for (const q of Object.keys(A)) g.setAttribute(q, A[q]); g.setIndex(new THREE.BufferAttribute(r.p.length / 3 > 65535 ? Uint32Array.from(idx) : Uint16Array.from(idx), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, r.hoehe / 2, 0), r.radius + r.hoehe); return g; }; N.a = G(r.i); N.b = G(r.j); N.hoehe = r.hoehe; N.radius = r.radius; }); } return N.a || N.b ? N : null;
}
const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3();
export class Gestalt {
  /** n: so viele gleiche in einem Zug (InstancedMesh), 1: einzeln */
  constructor(spiel, szene, gd, { fein = 0.9, schatten = true } = {}) { this.spiel = spiel; this.szene = szene; this.gd = gd; this.fein = fein; this.schatten = schatten; this.netze = null; this.stoff = null; this.an = true; }
  bereit() {
    if (this.netze) return true; const st = this.spiel.bauh.stoffOben(), N = st && form(this.spiel, this.gd, this.fein); if (!N) return false; const stoff = (this.stoff = st.bau({ d: 0, y: 0, g: { was: 'plan', d: this.gd, gross: 1 } })); stoff.U.uBau.value = 9; stoff.U.uUhrB = { value: 0 }; for (const m of [stoff.stein, stoff.tuch]) { const f = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { f(s, r); s.uniforms.uUhrB = stoff.U.uUhrB; s.uniforms.uInv = stoff.U.uInv; }; }
    this.netze = []; for (const [g, m] of [[N.a, stoff.stein], [N.b, stoff.tuch]]) if (g) { const o = new THREE.Mesh(g, m); o.castShadow = this.schatten; o.receiveShadow = true; o.matrixAutoUpdate = false; this.szene.add(o); this.netze.push(o); } legePalette(stoff.U, N.pal, [this.netze[0]]); fotostapelDa()?.haelt(this.netze[0], N.fotos); return true;
  }
  /** Lage: q als [x, y, z, w] oder Drehung um die Hochachse; s: Maßstab oder [x, y, z] */
  setze(x, y, z, q = 0, s = 1) {
    if (!this.bereit()) return; if (Array.isArray(q)) Q.set(q[0], q[1], q[2], q[3]); else Q.set(0, Math.sin(q / 2), 0, Math.cos(q / 2)); M.compose(P.set(x, y, z), Q, Array.isArray(s) ? S.set(s[0], s[1], s[2]) : S.setScalar(s)); for (const o of this.netze) { o.matrix.copy(M); o.matrixWorld.copy(M); o.visible = this.an; }
    M.compose(P.set(0, 0, 0), Q, S.setScalar(1)); const e = M.elements; this.stoff.U.uInv.value.set(e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]); if (this.stoff.U.uFuss) this.stoff.U.uFuss.value = y;
  }
  uhr(t) { if (this.stoff) this.stoff.U.uUhrB.value = t; }
  zeige(an) { this.an = an; for (const o of this.netze || []) o.visible = an; }
  weg() { for (const o of this.netze || []) o.removeFromParent(); if (this.stoff) { this.stoff.stein.dispose(); this.stoff.tuch.dispose(); } this.netze = null; this.stoff = null; }
}
