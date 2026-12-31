// Das Land schreibt mit. Ein Reisestück (stile.js: reise_…) hat Form, Harmonie und Motive wie jedes andere; offen lässt es, wie hoch die Melodie an
// jeder Stelle greift, wer sie singt und wo etwas aufblitzt. Das sagt, was unter einem vorbeizieht: Steigt der Umriss des Landes, steigt die Melodie, und
// das Orchester hebt sich ein wenig mit; über Wasser singt ein anderer als über Dächern oder Wald.
//
// Weit voraus sieht niemand. Darum wird alle paar Sekunden neu geschrieben (reise.js). Was schon gespielt ist, steht dann fest; wo noch niemand hingesehen
// hat, geht das Stück, wie es von sich aus ginge.

import { klemm, misch } from './dsp.js';

/** So viele Halbtöne über und unter ihrer Mitte greift die Melodie, wo das Land am höchsten und am tiefsten ist; so viele Leiterstufen ist der ganze Umriss hoch; so viele dB hebt sich dabei das Orchester; um weniger Halbtöne wird ein wiederkehrendes Motiv nicht verschoben */
const SPANNE = 8.5, STUFEN = 11, HUB = 1.3, RUCK = 3;
const RASTER = 64, schluessel = (x) => Math.round(x * RASTER);

export class Land {
  /**
   * @param {object} l { w: [[Sekunde im Stück, hoch 0…1, Art, Seite −1…1]…] nach der Zeit geordnet, f: [[Schlag, Art]…]: wer von hier an singt, fest: [[Schlag, Tonhöhe]…]: schon gespielte Töne der Melodie }
   * @param {function} sek Schlag → Sekunde im Stück
   */
  constructor({ w = [], f = [], fest = [] }, sek) { this.w = w; this.f = f; this.sek = sek; this.fest = new Map(fest.map(([x, m]) => [schluessel(x), m])); }

  /** Was unter einem liegt, wenn Schlag x erklingt. @returns {{ hoch: number, art: string, seite: number }|null} null: Dorthin hat noch niemand gesehen */
  bei(x) {
    const W = this.w, n = W.length, t = this.sek(x); if (!n || t < W[0][0] - 1.5 || t > W[n - 1][0] + 0.8) return null; let a = 0, b = n - 1; while (a < b - 1) { const m = (a + b) >> 1; if (W[m][0] <= t) a = m; else b = m; }
    const p = W[a], q = W[b], u = q[0] > p[0] ? klemm((t - p[0]) / (q[0] - p[0]), 0, 1) : 0, z = u < 0.5 ? p : q; return { hoch: misch(p[1], q[1], u), art: z[2], seite: z[3] };
  }
  /** dB, um die sich das Orchester mit dem Land hebt */
  hub(x) { const q = this.bei(x); return q ? (q.hoch - 0.5) * 2 * HUB : 0; }

  /**
   * Biegt eine geplante Melodie (satz.js: weise) nach dem Umriss: wohin sie zielt, und in welchen Schritten sie geht. Über flachem Land bleibt das Motiv, wie es ist.
   * Kehrt ein Thema wieder, soll man es wiedererkennen: Dann behält jedes Motiv die Schritte, die es beim ersten Mal ging, und das Land rückt es nur als Ganzes höher oder tiefer.
   * @param {Array} E geplante Töne @param {number} t0 Schlag, bei dem der Teil beginnt @param {number} o Mitte der Melodie
   * @param {{ M: Array, t0: number }|null} vorbild dieselbe Melodie, wie sie zuerst erklang @param {function} stufen (von, nach) → Schritte in der Leiter
   */
  neige(E, t0, o, vorbild, stufen) {
    const Q = E.map((e) => this.bei(t0 + e.t)), V = vorbild?.M.length === E.length ? vorbild.M : null; E.forEach((e, i) => { const m = this.fest.get(schluessel(t0 + e.t)); if (m !== undefined) e.fest = m; });
    if (V) { for (let i = 0; i < E.length; ) { let j = i + 1; while (j < E.length && !E[j].neu) j++; let jetzt = 0, da = 0, n = 0; for (let k = i; k < j; k++) { const q = Q[k], p = this.bei(vorbild.t0 + E[k].t); if (q && p) { jetzt += q.hoch; da += p.hoch; n++; } } const roh = n ? klemm(((jetzt - da) / n) * 2 * SPANNE, -7, 7) : 0, um = Math.abs(roh) < RUCK ? 0 : roh; for (let k = i; k < j; k++) { E[k].ziel = V[k][2] + um; E[k].zug = 0.7; if (k > i) E[k].s = stufen(V[k - 1][2], V[k][2]); } i = j; } return; }
    E.forEach((e, i) => { const q = Q[i], vor = Q[i - 1]; if (!q) return; e.ziel = o + (q.hoch - 0.5) * 2 * SPANNE + (e.ziel - o) * 0.3; e.zug = 0.7; if (vor && !e.neu) { const d = (q.hoch - vor.hoch) * STUFEN; if (Math.abs(d) >= 2) e.s = klemm(Math.round(d), -4, 4); } });
  }

  /** Worüber man bei Schlag x fliegt, soweit es die Farbe der Melodie bestimmt; null: noch offen */
  farbe(x) { let a = null; for (const [b, art] of this.f) { if (b > x + 1e-3) break; a = art; } return a; }
  /** Teilt eine Melodie dort, wo ein anderer weitersingt. @returns {Array} [[Art oder null, Töne]…] */
  stimmen(M, t0) { const L = []; for (const q of M) { const a = this.farbe(t0 + q[0]); if (!L.length || L[L.length - 1][0] !== a) L.push([a, []]); L[L.length - 1][1].push(q); } return L; }
}
