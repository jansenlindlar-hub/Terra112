// Vorausbauen mit Gedächtnis: Was soll schon fein dastehen, bevor man es braucht?
//
// Bisher rechnet die Bauhütte die feine Stufe der drei nächsten Bauwerke (und alles unter 40 m) erst, wenn sie nötig ist, und verwirft sie, sobald ein anderes näher liegt. Wer durch ein Dorf
// geht, sieht deshalb Häuser umspringen. Hier bleibt eine kleine feste Zahl feiner Stufen liegen, und wenn der Rechenfaden nichts zu tun hat, bereitet er die nächste vor. Welche, sagt eine
// Regel aus der Bibliothek (kern/einsatz.js · bauhuette.voraus). Sie sieht, was jetzt zu sehen ist, und was sich ihr Merker aus den letzten Augenblicken aufgehoben hat: Zwei Häuser im selben
// Abstand sind nicht dasselbe, wenn man auf das eine zugeht und sich vom anderen entfernt.
//
// Ohne freigegebene Regel geschieht hier nichts, und alles bleibt, wie es war. Die Kamera wird nur gelesen.

import { merkregel } from '../../../kern/einsatz.js';
import { FERN, SCHIRM, vorschau } from './nachspiel.js';

/** So viele feine Stufen dürfen über die nötigen hinaus liegen. Eine hat im Mittel rund 27.000 Dreiecke */
export const PLATZ = 3, TAKT = 0.5, WEIT = 250;
/** Mittlere Bildzeit in Millisekunden, ab der nichts mehr im Voraus gerechnet wird */
export const LAST = 45;

export class Voraus {
  constructor() { this.Z = new Map(); this.letzter = -1e9; this.entbehrlich = []; this.log = []; this.zahl = { voraus: 0, behalten: 0, verworfen: 0 }; this.immer = false; this.haelt = false; this.offen = new Set(); this.T = new Map(); this.letzteSicht = -1e9; }
  /** Einmal je Bild, bevor die Bauwerke dran sind. da: [[Abstand bis zum Rand, Bauwerk]], das nächste zuerst. @returns {boolean} arbeitet eine Regel? */
  beginne(uhr, da, engine, lohn) {
    const r = (this.r = merkregel('bauhuette.voraus')); this.entbehrlich.length = 0; this.haelt = !!r?.haelt; if (!r) { if (this.Z.size) this.Z.clear(); return false; } this.ruht = !this.immer && (lohn.bild > LAST || engine.level === 'low'); this.uhr = uhr; const c = engine.camera, e = c.matrixWorld.elements, bx = -e[8], bz = -e[10], t = Math.tan(((c.fov || 60) * Math.PI) / 360), breit = c.aspect || 1, H = SCHIRM(breit), weite = Math.atan(t * breit), mit = uhr - this.letzter >= TAKT; if (mit) this.letzter = uhr;
    // Winkel und Fläche wie in der Versuchswelt (tools/kern2/dorfgang.mjs)
    // Blickt die Regel voraus, wird fünfmal je Sekunde nachgesehen, wann jedes Bauwerk nötig wäre, wenn es so weitergeht (nachspiel.js · vorschau)
    if (r.sieht && uhr - this.letzteSicht > 0.2) { this.letzteSicht = uhr; const L = da.filter(([d]) => d <= WEIT * 1.3).map((x) => x[1]), S = vorschau(L, this.px, this.pz, this.vx || 0, this.vz || 0, Math.atan2(bx, bz)); this.T.clear(); L.forEach((b, i) => this.T.set(b.i, [S[0][i], S[1][i], S[2][i]])); }
    this.offen.clear(); this.X = new Map(); da.forEach(([d, b], n) => { if (d > WEIT * 1.3) return; const dx = b.x - this.px, dz = b.z - this.pz, w = Math.max(1, d + b.R), a = Math.atan2(dx, dz) - Math.atan2(bx, bz), q = H / (2 * t * w), p = 2 * b.R * q, x = [n + 1, d, Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) / weite, Math.min(p * p, H * H * Math.max(1, breit)) / 1000, lohn.dauer(b, 'nah')]; if (x[2] * weite < weite + Math.atan(b.R / w)) this.offen.add(b.i); if (r.sieht) x.push(...(this.T.get(b.i) || [FERN, FERN, FERN])); this.X.set(b.i, x); if (!this.Z.has(b.i)) this.Z.set(b.i, r.neu()); if (mit) r.nimm(this.Z.get(b.i), x); }); if (mit && this.Z.size > 80) for (const i of this.Z.keys()) if (!this.X.has(i)) this.Z.delete(i); return true;
  }
  /** Wo der Spieler ist und wie schnell er sich gerade bewegt, gemittelt über die letzte halbe Sekunde */
  wo(P, uhr) { this.px = P.x; this.pz = P.z; const W = (this.W ||= []); W.push([uhr, P.x, P.z]); while (W.length > 2 && uhr - W[1][0] >= TAKT) W.shift(); const [t0, x0, z0] = W[0], dt = uhr - t0; const v = dt > 0.05 ? Math.hypot(P.x - x0, P.z - z0) / dt : this.tempo || 0; if (dt > 0.05) { this.vx = v < 200 ? (P.x - x0) / dt : 0; this.vz = v < 200 ? (P.z - z0) / dt : 0; } this.tempo = v < 200 ? v : 0; /* ein Sprung an einen anderen Ort ist kein Tempo */ }
  /** Ist dieses Bauwerk gerade im Bild? */
  imBild(b) { return this.offen.has(b.i); }
  /** Nicht mehr nötig, aber noch da: darf vorerst liegen bleiben */
  behaelt(b, d) { if (!this.r || d >= WEIT * 1.3) return false; this.entbehrlich.push([d, b]); return true; }
  /** Zu viele? Dann geht, was der Regel am wenigsten wert ist, bei Gleichstand das Fernste. unterwegs: im Voraus vergebene Aufträge, die noch rechnen · weg(b) verwirft die feine Stufe */
  raeume(unterwegs, weg) { let n = Math.min(this.entbehrlich.length, this.entbehrlich.length + unterwegs - PLATZ); this.zahl.behalten = Math.max(this.zahl.behalten, this.entbehrlich.length - Math.max(0, n)); if (n > 0) { const w = new Map(this.entbehrlich.map(([, b]) => [b.i, this.X.has(b.i) ? this.r.wert(this.X.get(b.i), this.Z.get(b.i), this.tempo || 0) : -1])); this.entbehrlich.sort((a, b) => w.get(a[1].i) - w.get(b[1].i) || b[0] - a[0]); for (; n > 0; n--) { weg(this.entbehrlich.shift()[1]); this.zahl.verworfen++; } } }
  /**
   * Der Rechenfaden hat nichts zu tun: Was lohnt sich?
   * @param {Array} L Bauwerke, die eine ferne Stufe haben, aber keine feine @returns {object|null} Bauwerk
   */
  naechstes(L, weg) {
    if (!this.r || this.ruht) return null; let best = null; for (const b of L) { const x = this.X.get(b.i); if (!x || x[1] > WEIT) continue; const w = this.r.wert(x, this.Z.get(b.i), this.tempo); if (w > 0 && (!best || w > best.w)) best = { b, w, x }; } if (!best) return null;
    if (this.entbehrlich.length >= PLATZ) { let arm = null; for (const [, b] of this.entbehrlich) { const w = this.r.wert(this.X.get(b.i), this.Z.get(b.i), this.tempo); if (!arm || w < arm.w) arm = { b, w }; } if (!arm || arm.w >= best.w * 0.8) return null; weg(arm.b); this.zahl.verworfen++; }
    this.zahl.voraus++; this.log.push({ uhr: Number(this.uhr.toFixed(1)), was: best.b.was, i: best.b.i, x: best.x.map((v) => Number(v.toFixed(2))), z: JSON.parse(JSON.stringify(this.Z.get(best.b.i))), tempo: Number(this.tempo.toFixed(1)), wert: Number(best.w.toFixed(3)), regel: this.r.id }); if (this.log.length > 60) this.log.shift(); return best.b;
  }
  /** Nichts mehr davon wissen: Lerngedächtnis zurückgesetzt oder Stelle abgeschaltet */
  vergiss() { this.Z.clear(); this.log.length = 0; this.entbehrlich.length = 0; }
}
