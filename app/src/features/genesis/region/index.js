// Die Region: hält Plan, Spuren im Boden, Bauten und alles, was sich in einer Gegend verändert, zusammen.
//
// Beim Betreten entsteht der Plan neu und immer gleich (plan.js). Die Spurenkarte steht, bevor die erste Kachel Boden gebaut wird; die Bauten kommen
// als Entwürfe in die Bauhütte und bekommen dort dieselben Fernstufen wie alles andere. Gespeichert wird nur, was abweicht: Stücke, die der Spieler
// abgerissen oder verändert hat, und der Zustand der Gegend (zustand.js).

import { atmo } from '../../../render/atmosphere.js';
import { spurU, Spuren } from '../spuren.js';
import { REGION } from './kueste.js';
import { GEN, plane } from './plan.js';
import { male, stuecke } from './stuecke.js';

const REGIONEN = { w0: REGION }, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), TAU = Math.PI * 2;

export class Region {
  constructor(S) { this.S = S; this.p = null; this.i = null; this.B = new Map(); this.Q = new Map(); this.W = {}; this.fertig = new Map(); this.t = 0; this.pruefT = 0; }
  zustand() { const W = {}; for (const [i, q] of Object.entries(this.W)) W[i] = { v: q.v, weg: q.weg.slice(0, 200) }; return { v: 1, W }; }
  lies(j) { this.W = {}; if (!j || typeof j !== 'object') return; for (const [i, q] of Object.entries(j.W || {})) if (REGIONEN[i] && q && typeof q === 'object') this.W[i] = { v: Number(q.v) || GEN, weg: (Array.isArray(q.weg) ? q.weg : []).filter((x) => typeof x === 'string' && x.length < 40).slice(0, 200) }; }
  get hier() { return this.i ? (this.W[this.i] ||= { v: GEN, weg: [] }) : null; }

  /** Vor dem ersten Bild einer Welt: Plan und Spurenkarte. place darf noch keine Bauplätze haben, sonst sähe der Plan ein anderes Land */
  bereite(W, place) {
    this.raus(); const R = REGIONEN[W?.i]; if (!R || !place) return false; this.i = W.i; this.place = place; this.h = place.h; this.sea = place.snap.land.sea || 0; let p = this.fertig.get(W.i); if (!p) { p = plane({ ...R, h: (x, z) => place.h(x, z), meer: this.sea }); this.fertig.set(W.i, p); } this.p = p; if (R.boje) p.boje = R.boje;
    this.L = stuecke(p, (x, z) => place.h(x, z), this.sea); this.spuren = male(new Spuren({ x0: R.x0, z0: R.z0, x1: R.x1, z1: R.z1 }), p).setze(); this.wasser(0); return true;
  }
  /** Bauten setzen, nachdem die Bauhütte die Welt betreten hat und bevor der Boden steht */
  baue() { if (!this.p) return; const weg = new Set(this.hier.weg); for (const q of this.L) if (!weg.has(q.id)) this.setz(q); }
  setz(q) { const S = this.S, W = S.platzAn(q.d, q.x, q.z, q.dreh); if (q.y !== undefined) W.y = q.y; const b = S.bauh.ding({ d: q.d, W, sofort: true, name: q.name || null, r: q.id }); if (!b) return null; this.B.set(q.id, b); this.Q.set(q.id, b.g.d); return b; }
  nimm(id) { const b = this.B.get(id); if (!b) return; this.B.delete(id); this.Q.delete(id); this.S.bauh.streiche(b); }
  raus() { if (this.i) for (const id of [...this.B.keys()]) this.nimm(id); this.spuren?.dispose(); this.spuren = null; this.p = null; this.i = null; this.place = null; this.B.clear(); this.Q.clear(); }

  /** Wie viel Wasser im Bach läuft, 0…1: Boden, Äcker, Mühlrad */
  wasser(v) { this.bach = v; spurU.uSpurN.value.x = v; spurU.uSpurN.value.y = 0.15 + 0.85 * v; }
  /** Gewässer dieser Region für place.gewaesser: der Brunnenschacht */
  seen() { const O = this.p?.O; if (!O?.dorf || this.hier.weg.includes('brunnen')) return []; const y = this.B.get('brunnen')?.y ?? this.h(O.dorf.x, O.dorf.z), voll = this.brunnen ?? 0, sp = y - 6.7 + 5.45 * voll; return [{ id: 'brunnen', x: O.dorf.x, z: O.dorf.z, r: 1.95, art: 'brunnen', spiegel: sp, tief: Math.max(0.35, sp - (y - 7.1)) }]; }

  frame(dt, L, nah) {
    if (!this.p) return; this.t += dt; void L; void nah; if ((this.pruefT -= dt) < 0) { this.pruefT = 1.5; this._abgleich(); } this._treibe(dt);
  }
  /** Hat der Spieler etwas abgerissen oder umgebaut? Dann gehört es ihm, und der Plan setzt es nie wieder */
  _abgleich() { const da = this.S.bauh.s.L; for (const [id, b] of this.B) { if (da.includes(b) && !b.ab && b.g.d === this.Q.get(id)) continue; this.hier.weg.push(id); this.B.delete(id); this.Q.delete(id); if (da.includes(b)) b.r = undefined; } }
  /** Räder drehen sich so schnell wie das, was sie treibt */
  _treibe(dt) {
    const H = this.S.bauh, wind = klemm((atmo.uWind.value - 0.2) / 1.5, 0.08, 1.2), V = { bach: this.bach, wind, treten: Math.max(0, Math.sin(this.t * 0.13)) * 0.6 }; for (const b of this.B.values()) { const R = H.R.get(b.i); if (!R?.punkte) continue; const G = (R.nah || R.fern)?.W.U.uGl?.value; if (!G) continue; for (const q of R.punkte) if (q[0] === 'trieb') { const g = G[q[1] * 2 - 1]; if (!g) continue; b.dw = (b.dw || 0) + dt * (V[q[3]] ?? 0) * 0.9 * q[2]; g.w = (b.dw % TAU) / Math.max(0.5, H.uhr); } }
  }
}
