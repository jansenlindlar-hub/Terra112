// Eigenes Verfahren 1 · „Echo der eigenen Hand“.
//
// Der letzte eigene Strich über die Muschel zieht noch einmal vorüber, diesmal von unten gehört und gesehen: eine Fingerkuppe, vierzehn Meter breit, im selben Takt, in dem du gestrichen hast.
// Wo du oben eine Rille gestreift hast, streift sie jetzt über dich hinweg. So wird aus zwei Orten einer, ohne dass etwas eingeblendet wird.
//
// Sie wird nie schneller oder lauter als eingestellt, verdunkelt langsam statt zu blitzen, und sie berührt den Grund der Schlucht nie. Im ruhigen Profil bleibt sie aus.
import * as THREE from '../../../vendor/three.min.js';
import { RILLEN, rillenton } from './stoffe.js';
import { Mitschrift } from './strich.js';
import { Krakenarm } from './hand.js';
const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), glatt = (a, b, x) => { const q = klemm((x - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); };
/** Um so viel langsamer als die eigene Bewegung: Was groß ist, braucht länger */
export const DEHNUNG = 2.2;

/** Papillarleisten einer Fingerkuppe als Bild: ein Wirbel aus Linien mit Störungen. Erfunden, von niemandem abgenommen */
function leisten(n = 1024) { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), I = x.createImageData(n, n), s = (a, b) => Math.sin(a * 1.7 + 1.3 * Math.sin(b * 1.1)) * Math.sin(b * 2.3 + 0.9 * Math.sin(a * 1.9)); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = (i / n) * 2 - 1, v = (j / n) * 2 - 1, a = Math.atan2(v * 0.82, u), r = Math.hypot(u, v * 0.82), st = 0.05 * s(u * 5, v * 5), ph = (r + st) * 96 + a * 1.0 + 2.2 * Math.sin(a * 2 + 0.6), w = 0.5 + 0.5 * Math.sin(ph), pore = Math.sin(ph * 0.5 + a * 40) > 0.985 && w > 0.75 ? 0.5 : 1, h = Math.pow(w, 0.7) * pore, k = (j * n + i) * 4, g = Math.round(255 * h); I.data[k] = I.data[k + 1] = I.data[k + 2] = g; I.data[k + 3] = 255; } x.putImageData(I, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }

export class Riese {
  constructor(g) { this.g = g; this.A = null; this.netz = null; }
  _baue() {
    if (this.netz || this.arm) return; const h = this.g.koerperhaut(); /* Wer selbst Arme mit Saugnäpfen hat, sieht den eigenen Arm */ if (h) { this.arm = new Krakenarm(this.g.kerbe.szene, { haut: h.haut, naepfe: h.naepfe, lang: 1.5, dick: 0.03, masstab: 1000 }); this.arm.zeige(false); return; } const G = new THREE.SphereGeometry(1, 64, 48), P = G.attributes.position; for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i); /* Unterseite flacher, hinten geht sie in den Finger über */ y = y < 0 ? y * 0.78 : y; if (z > 0) z *= 1 + 1.9 * z; x *= 1 + 0.05 * Math.max(0, z); P.setXYZ(i, x, y, z); } G.computeVertexNormals(); const U = G.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, 0.5 + P.getX(i) * 0.46, 0.5 + P.getZ(i) * 0.46 * (P.getZ(i) > 0 ? 0.5 : 1)); const T = leisten(this.g.app.engine.level === 'low' ? 512 : 1024), haut = this._haut(); this.netz = new THREE.Mesh(G, new THREE.MeshStandardMaterial({ color: haut, roughness: 0.62, bumpMap: T, bumpScale: 9, map: null })); this.netz.castShadow = true; this.netz.receiveShadow = true; this.netz.scale.set(7.4, 6.2, 9.5); this.netz.visible = false; this.netz.name = 'riesenkuppe'; this.g.kerbe.szene.add(this.netz);
  }
  _haut() { const s = this.g.app.avatars.look?.skin; const c = new THREE.Color(0xc98f6d); try { if (s) c.set(s); } catch { /* bleibt */ } return c; }
  /** Welche Stelle des letzten Strichs lag über der Muschel? Nur das zieht vorüber */
  ziehe(letzte, stark = 0.5, { dann = null } = {}) {
    this._baue(); const F = this.g.ort?.F; if (!F?.muschel || !letzte?.P?.length) return false; let M; try { M = new Mitschrift(letzte.feld, letzte.haptik, letzte.P); } catch { return false; } const S = M.spur(F), z0 = F.muschel.at[2], x0 = F.muschel.at[0], drauf = S.L.filter((q) => q.an && Math.abs(q.z - z0) < 24 && Math.abs(q.x - x0) < 30); if (drauf.length < 4) return false; const t0 = drauf[0].t, t1 = drauf.at(-1).t; this.A = { L: drauf.map((q) => [(q.t - t0) * DEHNUNG, q.x - x0, q.z - z0, q.v / DEHNUNG]), E: S.E.filter((e) => e.t >= t0 && e.t <= t1).map((e) => ({ ...e, t: (e.t - t0) * DEHNUNG })), t: -1.6, dauer: (t1 - t0) * DEHNUNG, stark: klemm(stark, 0, 1), i: 0, e: 0, dann }; this._sieh(true); return true;
  }
  get laeuft() { return !!this.A; }
  _sieh(an) { if (this.netz) this.netz.visible = an; this.arm?.zeige(an); }
  ruhe() { this.A = null; this._sieh(false); this.g.KU?.halt(); }
  /** Stelle der Kuppe zur Zeit t: davor senkt sie sich, danach hebt sie sich fort */
  _wo(t) { const A = this.A, L = A.L; if (t <= 0) return { x: L[0][1], z: L[0][2], heb: glatt(0, 1.6, -t) * 26, v: 0 }; if (t >= A.dauer) return { x: L.at(-1)[1], z: L.at(-1)[2], heb: glatt(0, 2.4, t - A.dauer) * 34, v: 0 }; while (A.i < L.length - 2 && L[A.i + 1][0] <= t) A.i++; while (A.i > 0 && L[A.i][0] > t) A.i--; const p = L[A.i], q = L[A.i + 1], u = q[0] > p[0] ? klemm((t - p[0]) / (q[0] - p[0]), 0, 1) : 0; return { x: p[1] + (q[1] - p[1]) * u, z: p[2] + (q[2] - p[2]) * u, heb: 0, v: q[3] }; }
  frame(dt) {
    const A = this.A; if (!A) return; const g = this.g, K = g.kerbe, U = g.KU; A.t += dt; const w = this._wo(A.t), M = K.F, oben = Math.max(M.boden(M.mitte(w.z) - 6.5, w.z), M.boden(M.mitte(w.z) + 6.5, w.z), 0); const mx = M.mitte(w.z) * 0.6 + w.x * 0.2; if (this.netz) { this.netz.position.set(mx, oben + 4.9 + w.heb, w.z + 1.5); this.netz.rotation.set(0.24, 0, 0); } else this.arm.lege((this._b ||= new THREE.Vector3()).set(mx + 190, oben + 150 + w.heb, w.z + 560), (this._p ||= new THREE.Vector3()).set(mx, oben + 0.6 + w.heb, w.z), (this._n ||= new THREE.Vector3(0, 1, 0)), dt, 0.6);
    if (U) { const m = K._weltort([mx, oben + 0.2, w.z], g.zeit); U.setzeOrt(...m); const an = A.t > 0 && A.t < A.dauer && w.v > 4; if (an) { const E = []; while (A.e < A.E.length && A.E[A.e].t < A.t + dt) { const e = A.E[A.e++]; if (e.t >= A.t - 1e-6) E.push({ ...e, u: (e.t - A.t) / Math.max(dt, 1e-3), kraft: e.kraft * 0.9 * A.stark * (e.rille >= 0 ? 1 : 0.45) }); } U.strich({ dauer: dt, v: w.v * 0.8, stoff: 'perlmutt', ereignisse: E, druck: 0.7 * A.stark }); } else U.halt(); }
    if (A.t > A.dauer + 2.4) { const f = A.dann; this.ruhe(); f?.(); }
  }
}
/** Dieselbe Folge der drei Rillen als Töne ohne Bild: Abstand und Höhe bleiben, wie sie sind */
export const folge = (tempo = 60, von = 0) => { const L = RILLEN.map((r, i) => ({ i, z: r[0], ton: rillenton(r) })).sort((a, b) => a.z - b.z), z0 = L[0].z; return L.map((q) => ({ ...q, t: von + (q.z - z0) / tempo })); };
