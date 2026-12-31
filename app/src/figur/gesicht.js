// Das lebende Gesicht einer eigenen Figur: Lidschlag, Blick, Mundbewegung und kleine Regungen über Formziele. Kiefer und Lippen werden nur hier bewegt, nie zugleich über einen Kieferknochen.
import * as THREE from '../../vendor/three.min.js';
import { mundlage } from './sprechen.js';
const klemm = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export function lebendesGesicht(object, seed = Math.random() * 10) {
  const N = []; object.traverse((o) => { if (o.isSkinnedMesh && o.morphTargetDictionary) N.push(o); }); const setz = (n, v) => { for (const m of N) { const i = m.morphTargetDictionary[n]; if (i !== undefined) m.morphTargetInfluences[i] = v; } };
  const augen = ['Bip01_LEye', 'Bip01_REye'].map((n) => object.getObjectByName(n)).filter(Boolean), ruhe = augen.map((b) => b.quaternion.clone()), kopf = object.getObjectByName('Bip01_Head'), hals = object.getObjectByName('Bip01_Neck'), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1); let s = Math.floor(seed * 9973) % 2147483646 || 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const W = {}, ziel = {}, g = { blink: 0, next: 1 + r() * 3, since: 9, gazeT: 0, gx: 0, gy: 0, tx: 0, ty: 0, t: r() * 50, stimmung: { laecheln: 0.06 }, mund: null, nick: 0, probe: null, spricht: false,
    /** quelle: () => ({ spur, t, laut }) oder null, solange gesprochen wird */
    sprich(quelle) { g.mund = quelle; },
    /** Wie stark der Mund gerade geformt ist (für Prüfungen) */
    mundstand: () => Object.keys(W).reduce((s, n) => (/^(brauen|nase|laecheln|weit|blinzeln)/.test(n) ? s : s + W[n]), 0),
    update(dt) {
      g.t += dt; g.next -= dt; g.since += dt; const q = g.mund?.() || null, sp = q ? mundlage(q.spur, q.t) : null; g.spricht = !!sp;
      // Lidschlag: oft dort, wo ein Satzteil endet, sonst in unregelmäßigen Abständen; manchmal doppelt
      if (g.next < 0 || (sp?.pause > 0.12 && g.since > 1.6 && r() < dt * 7)) { g.next = r() < 0.14 ? 0.32 : 1.8 + r() * r() * 7; g.since = 0; g.tief = 0.86 + 0.14 * r(); } const z = g.since, b = z < 0.065 ? z / 0.065 : z < 0.1 ? 1 : z < 0.26 ? 1 - (z - 0.1) / 0.16 : 0; g.blink = b * b * (3 - 2 * b) * (g.tief || 1);
      g.gazeT -= dt; if (g.gazeT < 0) { const weg = r() < (g.spricht ? 0.3 : 0.45); g.gazeT = weg ? 0.4 + r() * 0.9 : 1 + r() * 2.6; g.tx = weg ? (r() - 0.5) * 0.34 : (r() - 0.5) * 0.05; g.ty = weg ? (r() - 0.5) * 0.14 : (r() - 0.5) * 0.03; if (Math.abs(g.tx - g.gx) > 0.12 && r() < 0.4) { g.since = 0; g.tief = 0.7; } } const k = Math.min(1, dt * 22); g.gx += (g.tx - g.gx) * k; g.gy += (g.ty - g.gy) * k; qa.setFromAxisAngle(X, g.gx); qb.setFromAxisAngle(Z, g.gy); augen.forEach((a, i) => a.quaternion.copy(ruhe[i]).premultiply(qb).premultiply(qa));
      for (const n in ziel) ziel[n] = 0; const auf = (n, v) => { ziel[n] = (ziel[n] || 0) + v; }; for (const n in g.stimmung) auf(n, g.stimmung[n]); const atem = Math.sin(g.t * 1.35 + seed); auf('nase', 0.05 * Math.max(0, atem)); auf('brauen_innen', 0.05 + 0.05 * Math.sin(g.t * 0.31 + seed * 2));
      if (sp) { for (const n in sp.w) auf(n, sp.w[n]); auf('brauen_hoch', 0.32 * sp.betont); auf('weit', 0.12 * sp.betont); g.nick += ((sp.betont * 0.05 + 0.012 * Math.sin(g.t * 2.1)) - g.nick) * Math.min(1, dt * 7); } else g.nick += (0.008 * Math.sin(g.t * 0.5) - g.nick) * Math.min(1, dt * 2); if (g.probe) for (const n in g.probe) auf(n, g.probe[n]);
      const schnell = Math.min(1, dt * (sp ? 26 : 9)); for (const n in ziel) { const v = (W[n] || 0) + (klemm(ziel[n], 0, 1.15) - (W[n] || 0)) * schnell; W[n] = v; setz(n, v); } const lid = klemm(g.blink + 0.05 + Math.max(0, -g.gy) * 1.4); setz('blinzeln_l', lid); setz('blinzeln_r', klemm(lid * 0.98));
      if (kopf) { kopf.quaternion.multiply(qa.setFromAxisAngle(Z, -g.nick * 0.7)).multiply(qb.setFromAxisAngle(Y, (sp ? 0.022 : 0.01) * Math.sin(g.t * 0.83 + seed))); hals?.quaternion.multiply(qa.setFromAxisAngle(Z, -g.nick * 0.3)); }
    } };
  return g;
}
