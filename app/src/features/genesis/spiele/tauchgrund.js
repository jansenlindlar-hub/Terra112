// Wo es sich zu tauchen lohnt, und was dort liegt: sucht in der Nähe tiefes Wasser mit einem Ufer daneben, verteilt die versunkenen Dinge und prüft mit
// einem gerechneten Taucher, ob die Luft reicht. Reine Rechnung, ohne three.js.

import { klemm, streu, wuerfel } from './bahn.js';
import { Flieger, Lotse } from './flug.js';

export const LUFT = 30, WEIT = 44, ZELLE = 300, SCHWIMM = { v0: 7.8, wende: 2.1, steig: 1.15, zug: 2.4, frei: true };

/** Ein Tauchplatz in der Zelle (i, j) oder null: { x, z, tief, ufer: { x, z } }. h(x, z): Höhe, meer: Wasserspiegel */
export function suchePlatz(i, j, saat, h, meer) {
  const r = wuerfel(streu(`tauch/${saat}/${i}/${j}`)); let best = null; for (let n = 0; n < 26; n++) { const x = (i + r()) * ZELLE, z = (j + r()) * ZELLE, t = meer - h(x, z); if (t < 5 || t > 24) continue; let tief = 0, seicht = 0, ufer = null, ul = 1e9; for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.28318, dx = Math.sin(a), dz = Math.cos(a), q = meer - h(x + dx * WEIT * 0.6, z + dz * WEIT * 0.6); if (q > 3) tief++; else seicht++; for (let l = 12; l < 96; l += 6) if (h(x + dx * l, z + dz * l) > meer + 0.5) { if (l < ul) { ul = l; ufer = { x: x + dx * (l + 2), z: z + dz * (l + 2) }; } break; } } if (!ufer || tief < 6) continue; const v = klemm(t / 11, 0, 1) + tief / 12 - ul / 130 - Math.max(0, t - 14) * 0.05; if (!best || v > best.v) best = { x, z, tief: t, ufer, v }; } return best;
}

/** Legt n Dinge auf den Grund: nicht zu dicht, eins immer nah am Einstieg, eins weit draußen. → [{ x, y, z }] */
export function verteile(P, n, saat, h, meer) {
  const r = wuerfel(streu(`fund/${saat}`)), L = []; for (let k = 0; k < 500 && L.length < n; k++) { const e = L.length === 0 ? 0.35 : 1, a = r() * 6.28318, l = WEIT * e * Math.sqrt(0.06 + 0.94 * r()), x = P.x + Math.sin(a) * l, z = P.z + Math.cos(a) * l, y = h(x, z), t = meer - y; if (t < 2.6 || t > 26 || L.some((q) => Math.hypot(q.x - x, q.z - z) < (k < 300 ? 13 : 8))) continue; L.push({ x, y, z }); } return L;
}

/** Holt ein Taucher mit diesem Können alles? Er sucht nicht, er weiß, wo es liegt – darum braucht ein Mensch ein Mehrfaches. @returns {{ zeit, gefunden, atemzuege }} */
export function tauche(P, L, h, meer, koennen = 0.8, saat = 1) {
  const F = new Flieger(SCHWIMM), Q = new Lotse(koennen, saat), offen = L.map((q) => ({ ...q, y: q.y + 0.7, r: 1.4 })), dt = 1 / 20; F.setze(P.ufer.x, meer - 0.3, P.ufer.z, Math.atan2(P.x - P.ufer.x, -(P.z - P.ufer.z))); let t = 0, luft = LUFT, zuge = 0, hoch = false; while (offen.length && t < 400) { let Z = null, zl = 1e9; for (const q of offen) { const l = Math.hypot(q.x - F.x, q.y - F.y, q.z - F.z); if (l < zl) { zl = l; Z = q; } } const auf = (meer - F.y) / 5 + 2.5; if (luft < auf) hoch = true; if (hoch) { Z = { x: F.x + Math.sin(F.psi) * 9, y: meer + 4, z: F.z - Math.cos(F.psi) * 9, r: 1 }; } Q.denke(F, Z, null, dt); F.schritt(dt, Q.lenk, Q.hoch, 1); F.y = klemm(F.y, h(F.x, F.z) + 0.6, meer - 0.15); if (F.y > meer - 0.6) { if (hoch) { zuge++; hoch = false; } luft = Math.min(LUFT, luft + dt * 20); if (luft > LUFT * 0.95) hoch = false; else hoch = luft < LUFT * 0.9; } else luft -= dt; t += dt; if (luft <= 0) break; for (let i = offen.length - 1; i >= 0; i--) { const q = offen[i]; if (Math.hypot(q.x - F.x, q.y - F.y, q.z - F.z) < 1.9) { offen.splice(i, 1); luft = Math.min(LUFT, luft + 4); } } } return { zeit: t, gefunden: L.length - offen.length, atemzuege: zuge };
}
