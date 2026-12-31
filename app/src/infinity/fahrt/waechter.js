// Der Wächter einer Probefahrt: misst jedes Bild mit eigenen Fragen an die feste Geometrie, nicht mit den Antworten der Figur über sich selbst.
//
//   Boden       wie tief stecken die Sohlen unter der höchsten Fläche, auf der man hier stehen kann; wie lange am Stück; worin
//   Durchtritt  Strecke von Bild zu Bild auf Knie- und Schulterhöhe: Liegt etwas Festes dazwischen, war es ein Durchtritt
//   Kamera      steckt sie in etwas Festem, oder liegt zwischen Kopf und Kamera eine Wand
//   Dinge       verschwunden, unter dem Boden, doppelt
//   Ruck        weiter versetzt, als das Tempo der Figur in diesem Bild hergibt (mehr als 5 cm darüber): zur Seite geschoben, nicht gegangen
//   Bildzeit    echte Zeit zwischen zwei Bildern, nicht die gerechnete
//
// Zulässig, vor der Messung festgelegt: 2 cm je 1,72 m Körpergröße unter der Fläche, höchstens 0,1 s lang.
import { neu } from '../schalter.js';

export const TOL = { tief: 0.02, dauer: 0.1, kamera: 0.004 };
const HOEHEN = [0.32, 0.78];
export class Waechter {
  constructor(app) { this.app = app; this.an = false; this.null(); }
  null() { this.B = { bilder: 0, sek: 0, tief: 0, tiefDauer: 0, tiefSek: 0, wo: null, worin: null, durch: 0, durchL: [], kopf: 0, kopfSek: 0, kopfWo: null, kamera: 0, kameraSek: 0, kameraWo: null, rettungen: 0, verloren: [], doppelt: 0, schwebt: 0, ms: [], pause: 0, ruck: 0, ruckN: 0, ruckWo: null }; this.z = null; this.sT = 0; this.dT = 0; this.R0 = this.app.player.rettungen || 0; this.D0 = null; this.t0 = null; this.skip = 0; }
  los(misstZeit = true) { this.null(); this.an = true; this.zeit = misstZeit; this.D0 = new Map((this.app.infinity.dinge.L || []).filter((k) => !k.angel).map((k) => [k.id, k.art])); this.fach = this.app.infinity.dinge.fach; }
  /** Nach jedem gewollten Versetzen: nicht als Durchtritt zählen */
  versetzt() { this.z = null; this.skip = 3; }
  _boden(x, y, z, H) { const w = this.app.world, C = w.collision, p = this.app.genesis?.spiel?.place, b = p?.h ? p.h(x, z) : w.ground(x, z), d = C.deckAt?.(x, z, y + 0.42 * H * (1 - (this.app.player.duck || 0)));          /* Geduckt unter einem Steg ist man nicht in ihm */ return Number.isFinite(d) && d > b ? [d, 'feste Fläche'] : [b, 'Gelände']; }
  nimm(dt) {
    if (!this.an) return; const app = this.app, B = this.B, P = app.player, I = app.infinity, w = app.world, C = w.collision, jetzt = performance.now(); if (this.zeit) { if (this.t0 !== null) { const ms = jetzt - this.t0; if (ms < 5000 && B.ms.length < 40000) B.ms.push(ms); if (ms > B.pause) B.pause = ms; } this.t0 = jetzt; } B.bilder++; B.sek += dt; B.rettungen = (P.rettungen || 0) - this.R0;
    if (I.dinge.fach !== this.fach_) { this.fach_ = I.dinge.fach; this.z = null; this.skip = 6; } const kl = I.klein || I.mit?.laeuft; if (kl || app.state !== 'world' || !P.spawned) { this.z = null; return; } const H = P.hoehe, r = P.halb || 0.24, x = P.pos.x, y = P.pos.y, z = P.pos.z; if (this.skip > 0) { this.skip--; this.z = { x, y, z }; return; }
    if (P.mode === 'walk' && !(P.wasser > 0.35 * H)) { // kleinste Tiefe unter fünf Punkten der Sohle: eine Stufenkante zählt nicht als Einsinken
      let t = Infinity, was = null; for (const [a, b] of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) { const [h, n] = this._boden(x + a * r, y, z + b * r, H); if (h - y < t) { t = h - y; was = n; } } if (t > B.tief) { B.tief = t; B.wo = [x, y, z]; B.worin = was; } const tol = TOL.tief * H / 1.72; if (t > tol) { this.sT += dt; B.tiefSek += dt; if (this.sT > B.tiefDauer) B.tiefDauer = this.sT; } else this.sT = 0; if (t < -0.06 * H / 1.72 && !P.fliegt) B.schwebt += dt; }
    // Der Scheitel gegen das, was darüber ist: Balken, Decke, Bohlen von unten
    if (C.decke && P.mode === 'walk') { const Hd = H * (1 - (P.duck || 0)), o = C.decke(x, z, y + 0.55 * Hd, 0.04), k = y + Hd - o; if (Number.isFinite(k) && k > B.kopf) { B.kopf = k; B.kopfWo = [x, y, z]; } if (k > 0.03 * H) B.kopfSek += dt; }
    const v = this.z; if (v && C.strahl && P.mode !== 'glide') { const l = Math.hypot(x - v.x, z - v.z); { const zuviel = l - Math.max(P.speed || 0, Math.hypot(P.vel.x || 0, P.vel.z || 0), this.v0 || 0) * dt * 1.2; if (zuviel > 0.05 * H / 1.72) { B.ruckN++; if (zuviel > B.ruck) { B.ruck = zuviel; B.ruckWo = [v.x, v.y, v.z, x, y, z].map((q) => +q.toFixed(2)); } } this.v0 = P.speed || 0; } if (l > 0.002 && l < 3 * H + 3) for (const h of HOEHEN) { const k = h * (1 - (P.duck || 0)) * H, f = C.strahl({ x: v.x, y: v.y + k, z: v.z }, { x, y: y + k, z }); if (f < 1) { B.durch++; if (B.durchL.length < 6) B.durchL.push([v.x, v.y, v.z, x, y, z, h, f, P.vel.y || 0, P.duck || 0].map((q) => +q.toFixed(3))); break; } } } this.z = { x, y, z };
    const c = app.engine.camera.position; if (C.abstand && !app.guide?.active) { const K = { x, y: y + 0.86 * H * (1 - (P.duck || 0)), z }, d = C.abstand(c.x, c.y, c.z, 0.3), f = C.strahl(K, { x: c.x, y: c.y, z: c.z }); if (d < TOL.kamera || (f < 0.999 && !P.firstPerson)) { B.kamera++; B.kameraSek += dt; if (!B.kameraWo) B.kameraWo = [c.x, c.y, c.z, +f.toFixed(3), +d.toFixed(4)]; } }
    if ((this.dT -= dt) < 0) { this.dT = 0.5; const D = I.dinge; if (D.raum && D.fach === this.fach && (app.genesis?.spiel?.place?.welt || D.fach) === D.fach) { /* Beim Wechsel der Welt liegen für einen Augenblick noch die Dinge der alten auf dem Boden der neuen: Das zählt nicht */ const S = new Set(); for (const k of D.L) { if (k.angel) continue; if (S.has(k.id)) B.doppelt++; S.add(k.id); const pl = app.genesis?.spiel?.place, g = pl?.h ? pl.h(k.x, k.z) : w.ground(k.x, k.z); if (k !== D.hand?.k && k.y + k.form.R < g - 0.05 && !B.verloren.includes(k.id)) B.verloren.push(k.id); } } }
  }
  halt() { this.an = false; const B = this.B, D = this.app.infinity.dinge; if (this.D0 && D.fach === this.fach) { const S = new Set(D.L.map((k) => k.id)); const h = D.hand?.k?.id; for (const id of this.D0.keys()) if (!S.has(id) && id !== h && !B.verloren.includes(id) && !this.erlaubt?.has(id)) B.verloren.push(id); } return this.bericht(); }
  bericht() { const B = this.B, m = B.ms.slice().sort((a, b) => a - b), s = m.reduce((a, b) => a + b, 0), q = (p) => (m.length ? m[Math.min(m.length - 1, Math.floor(p * m.length))] : null), r = (x, n = 3) => (x === null ? null : +x.toFixed(n)); return { sek: r(B.sek, 1), bilder: B.bilder, tief_mm: r(1000 * Math.max(0, B.tief), 1), tief_dauer_s: r(B.tiefDauer, 2), worin: B.tief > TOL.tief ? B.worin : null, wo: B.tief > TOL.tief ? B.wo?.map((x) => r(x, 2)) : null, kopf_mm: r(1000 * Math.max(0, B.kopf), 1), kopf_dauer_s: r(B.kopfSek, 2), kopf_wo: B.kopf > 0.02 ? B.kopfWo.map((x) => r(x, 2)) : null, durchtritte: B.durch, durch_wo: B.durchL, kamera_bilder: B.kamera, kamera_wo: B.kameraWo, rettungen: B.rettungen, ruck_mm: r(1000 * B.ruck, 0), ruck_bilder: B.ruckN, ruck_wo: B.ruckWo, verloren: B.verloren, doppelt: B.doppelt, zeit: this.zeit && m.length > 5 ? { bilder_je_s: r((1000 * m.length) / s, 1), p50_ms: r(q(0.5), 1), p95_ms: r(q(0.95), 1), laengste_ms: r(B.pause, 0) } : null }; }
  /** Bestanden? Jede Bedingung einzeln */
  static urteil(b, H = 1.72) { const L = []; if (b.tief_mm > 1000 * TOL.tief * H / 1.72 && b.tief_dauer_s > TOL.dauer) L.push('eingesunken'); if (b.durchtritte) L.push('durch Festes'); if (b.kopf_dauer_s > 0.25) L.push('Kopf in der Decke'); if (b.kamera_bilder) L.push('Kamera'); if (b.rettungen) L.push('Rettung'); if (b.verloren.length) L.push('verlorenes Ding'); if (b.doppelt) L.push('doppeltes Ding'); return L; }
}
void neu;
