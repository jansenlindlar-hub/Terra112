// Bezugsrahmen: Welt, Zimmer, Muschel, Kerbe, … Jeder rechnet in eigenen Einheiten nahe bei null.
//
// Drei Dinge bleiben getrennt: wie groß die Figur ist (groesse.js), wie lang eine Einheit des Rahmens ist (e: Meter je Einheit = 10^e, absolut), und wie tief eine
// eigenständige Simulation steckt (welten.js). Ein Rahmen ist nur eine Brille: Ein winziger Ort gehört zur selben Welt.
//
//   hinauf    p_Eltern = T + R · p_Kind · 10^(e_Kind − e_Eltern)          T: Ursprung des Kindes in Einheiten der Eltern
//   hinab     p_Kind = R⁻¹ · (p_Eltern − T) · 10^(e_Eltern − e_Kind)
//
// Hängt ein Rahmen an etwas Bewegtem, sind T und R eine Funktion der Zeit (lage(t)). Beide Richtungen fragen zur selben Zeit; zurück gilt also immer, wo das Ding jetzt ist.
// Gespeichert wird die Stelle im innersten Rahmen und die Zeit – nie eine Weltkoordinate, in der ein Millimeter schon nicht mehr zählt.

export const Qmal = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const Qum = (q) => [-q[0], -q[1], -q[2], q[3]];
export const Qeins = (q) => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
export const Qachse = (x, y, z, w) => { const l = Math.hypot(x, y, z) || 1, s = Math.sin(w / 2) / l; return [x * s, y * s, z * s, Math.cos(w / 2)]; };
/** Dreht einen Vektor */
export const dreh = (q, v) => { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
/** Winkel zwischen zwei Drehungen [rad] */
export const Qwinkel = (a, b) => { const q = Qmal(Qum(a), b); return 2 * Math.atan2(Math.hypot(q[0], q[1], q[2]), Math.abs(q[3])); };

export class Rahmen {
  /** @param {string} id  @param {object} o { eltern: Rahmen|null, e: Exponent (absolut), T, R, lage: (t) => ({ T, R }) wenn er sich bewegt, bindung: Kennung des Dings, an dem er hängt } */
  constructor(id, { eltern = null, e = 0, T = [0, 0, 0], R = [0, 0, 0, 1], lage = null, bindung = null } = {}) { this.id = id; this.eltern = eltern; this.e = e; this.T = [...T]; this.R = Qeins(R); this.lage = lage; this.bindung = bindung; }
  bei(t) { const l = this.lage?.(t); return l ? { T: l.T, R: Qeins(l.R) } : this; }
  /** So viele Elterneinheiten misst eine Einheit hier */
  get mass() { return 10 ** (this.e - (this.eltern?.e ?? 0)); }
  hinauf(p, t = 0) { const { T, R } = this.bei(t), s = this.mass, v = dreh(R, p); return [T[0] + v[0] * s, T[1] + v[1] * s, T[2] + v[2] * s]; }
  hinab(P, t = 0) { const { T, R } = this.bei(t), s = this.mass, v = dreh(Qum(R), [P[0] - T[0], P[1] - T[1], P[2] - T[2]]); return [v[0] / s, v[1] / s, v[2] / s]; }
  drehHinauf(q, t = 0) { return Qmal(this.bei(t).R, q); }
  drehHinab(q, t = 0) { return Qmal(Qum(this.bei(t).R), q); }
  /** Der Weg von hier bis ganz hinauf */
  get kette() { const L = []; for (let r = this; r; r = r.eltern) L.push(r); return L; }
  zustand() { return { id: this.id, eltern: this.eltern?.id || null, e: this.e, T: [...this.T], R: [...this.R], bindung: this.bindung }; }
}
/** Punkt aus einem Rahmen in einen Vorfahren (oder ganz hinauf) */
export function hoch(r, p, t = 0, bis = null) { while (r && r !== bis && r.eltern) { p = r.hinauf(p, t); r = r.eltern; } return p; }
/** Punkt aus einem Vorfahren hinab */
export function tief(r, P, t = 0, von = null) { const K = []; for (let q = r; q && q !== von && q.eltern; q = q.eltern) K.push(q); for (let i = K.length - 1; i >= 0; i--) P = K[i].hinab(P, t); return P; }
export function drehHoch(r, q, t = 0, bis = null) { while (r && r !== bis && r.eltern) { q = r.drehHinauf(q, t); r = r.eltern; } return q; }
export function drehTief(r, q, t = 0, von = null) { const K = []; for (let u = r; u && u !== von && u.eltern; u = u.eltern) K.push(u); for (let i = K.length - 1; i >= 0; i--) q = K[i].drehHinab(q, t); return q; }
