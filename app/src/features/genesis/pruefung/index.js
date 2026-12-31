// Die Prüfszene: dieselbe Küste, dieselben Bauten, dieselbe Fahrt – im echten Spiel, nicht in einer Vorschau.
//
//   ?pruefung=kueste            startet dort und fährt die Kamerafahrt in einer Schleife
//   &t=0.35                     hält die Fahrt an dieser Stelle (0…1) an, für Vergleichsbilder
//   &licht=mittag|bedeckt|seite|regen|nacht     Tageszeit und Wetter
//   &ansicht=grau|kenn|streif   Diagnose: neutralgraues Modell, flache Kennfarben je Material, nur Streiflicht
//
// Im Spiel gibt es sie auch ohne Adresse: Menü, GENESIS, „Kalkküste“. Die Fahrt lenkt nur Figur und Kamera (wie die Touren über app.guide);
// Land, Licht, Wetter und Tiere laufen wie immer.

import { KROETE, KUESTE } from '../region/kueste.js';
import { pruefAnsicht } from '../bauhuette/stoffe.js';

/** Schlüsselstellen: Zeit [s], Kamera [m], Blickpunkt [m]. Höhen über dem Meer; „kroete“ und „tor“ hängen am Tier und an der Burg */
const FAHRT = [
  { t: 0, k: [292, 66, 214], b: [20, 10, -40] }, { t: 5, k: [196, 34, 128], b: [40, 9, -20] },
  { t: 9, k: ['kroete', 25, 7, 24], b: ['kroete', 0, 9.5, 2] }, { t: 12.5, k: ['kroete', 17.5, 14.2, 3.5], b: ['kroete', 4, 14, -1.5] }, { t: 15.5, k: ['kroete', 9.5, 20.5, 10], b: ['kroete', -0.5, 16.6, -2] },
  { t: 19, k: [38, 4.6, 16], b: [10, 4.4, -30] }, { t: 23, k: ['tor', 5.2, 3.0, 15], b: ['tor', 0, 2.7, 0] }, { t: 27, k: ['tor', 1.5, 1.62, 5.4], b: ['tor', 0, 1.25, -0.6] }, { t: 29, k: ['tor', 0.95, 1.05, 2.9], b: ['tor', -0.25, 0.28, -0.4] },
];
export const DAUER = 29;
export const LICHT = { mittag: { uhr: 12.6, wetter: 'klar' }, bedeckt: { uhr: 12.6, wetter: 'nebel', schwach: 1 }, seite: { uhr: 18.1, wetter: 'klar' }, regen: { uhr: 15.4, wetter: 'regen' }, nacht: { uhr: 22.6, wetter: 'klar' } };
const spline = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

export class Pruefung {
  constructor(app, gen, Q) { this.app = app; this.gen = gen; this.halt = Q.has('t') ? Math.min(1, Math.max(0, Number(Q.get('t')) || 0)) : null; this.licht = Q.get('licht') || 'mittag'; this.ansicht = Q.get('ansicht'); this.t = (this.halt ?? 0) * DAUER; this.an = false; }
  get S() { return this.gen.spiel.schoepf; }
  async los() { const { app, gen } = this; if (this.ansicht) pruefAnsicht(this.ansicht); while (!['orbit', 'world'].includes(app.state)) await new Promise((r) => setTimeout(r, 200)); if (!gen.inside) await gen.enter(); while (app.state !== 'world' || !gen.place) await new Promise((r) => setTimeout(r, 200)); await gen.spiel.geladen; await this.hin(); }
  async hin() { const S = this.S; if (S.place?.welt !== KUESTE) await S.welten.hinein(S.welten.finde(KUESTE), { still: true }); this.beleuchte(this.licht); this.fuehre(); this.bereit = true; }
  beleuchte(n) { const L = LICHT[n] || LICHT.mittag, W = this.S.wetter; W.uhr(L.uhr); W.setze(L.wetter, 0, 1e9); if (L.schwach) { W.w.nebel = 0.04; W.w.decke = 0.97; } W.zu = 1; W.ist.regen = W.w.regen || 0; }
  /** Kamera und Figur übernehmen; ein zweiter Aufruf gibt sie zurück */
  fuehre() { const { app } = this; if (this.an) { this.ende(); return; } this.an = true; this.alt = app.guide; const P = app.player; this.sicht = P.hidden; app.guide = { active: true, tick: (dt) => { if (this.halt === null) this.t = (this.t + dt) % (DAUER + 2.5); }, arrived() {}, shifted() {}, climbRate: 0, ascentSeconds: 0, loadAt: null, drive: () => { const K = this.stand(); P._setMode('glide'); P.vel.x = P.vel.y = P.vel.z = 0; P.pos.x = K.p[0]; P.pos.y = K.p[1] - 1.2; P.pos.z = K.p[2]; P.speed = 0; P.firstPerson = true; if (this.halt !== null) this._still(); return true; }, shoot: (dt) => { const K = this.stand(), d = [K.b[0] - K.p[0], K.b[1] - K.p[1], K.b[2] - K.p[2]], l = Math.hypot(d[0], d[2]); app.rig.film(dt, { x: K.p[0], y: K.p[1], z: K.p[2], yaw: Math.atan2(d[0], -d[2]), pitch: -Math.atan2(d[1], l), roll: 0 }, 1, Math.hypot(...d)); } }; }
  ende() { this.an = false; const { app } = this, w = this.S.wesen.L.find((x) => x.fest === 'kroete'); if (this.halt !== null && w?.modus === 'bleibt') w.modus = 'streift'; if (app.guide !== this.alt) app.guide = this.alt || null; app.rig.endFilm(); app.player.firstPerson = false; }
  /** Für Vergleichsbilder steht das Tier immer an derselben Stelle, mitten im Schritt */
  _still() { const w = this.S.wesen.L.find((x) => x.fest === 'kroete'); if (!w) return; w.x = KROETE.x; w.z = KROETE.z; w.yaw = KROETE.yaw; w.modus = 'bleibt'; w.t = 9; w.v = 0; w.uhr = 2.1; w.phase = 0.8; }
  /** Löst „kroete“ und „tor“ in Weltkoordinaten auf */
  _ort(q) {
    if (typeof q[0] === 'number') return q; const S = this.S; if (q[0] === 'kroete') { const w = S.wesen.L.find((x) => x.fest === 'kroete'), a = w ? w.yaw : 0, x = w?.x ?? 72, z = w?.z ?? 6, y = w?.y ?? 0; return [x + Math.cos(a) * q[1] + Math.sin(a) * q[3], y + q[2], z - Math.sin(a) * q[1] + Math.cos(a) * q[3]]; }
    const b = S.bauh.s.L.find((x) => x.a?.art === 'burg'), R = S.bauh.R.get(b?.i), tz = R?.tor ?? 13.2; return [(b?.x ?? -20) + q[1], (b?.y ?? 4.5) + q[2], (b?.z ?? -72) + tz + q[3]];
  }
  stand(t = Math.min(DAUER, this.t)) { let i = 0; while (i < FAHRT.length - 2 && FAHRT[i + 1].t <= t) i++; const A = FAHRT[Math.max(0, i - 1)], B = FAHRT[i], C = FAHRT[i + 1], D = FAHRT[Math.min(FAHRT.length - 1, i + 2)], u = Math.min(1, (t - B.t) / (C.t - B.t)), o = {}; for (const [n, k] of [['p', 'k'], ['b', 'b']]) { const [a, b, c, d] = [A, B, C, D].map((q) => this._ort(q[k])); o[n] = [0, 1, 2].map((j) => spline(a[j], b[j], c[j], d[j], u)); } const g = this.S.place?.h(o.p[0], o.p[2]) ?? 0; o.p[1] = Math.max(o.p[1], g + 0.5, 0.6); return o; }
}
/** Aus der Adresse gestartet? */
export function pruefung(app, gen) { const Q = new URLSearchParams(location.search); if (Q.get('pruefung') !== 'kueste') return null; const P = (gen.pruefung = new Pruefung(app, gen, Q)); P.los().catch((e) => console.error('[genesis] Prüfszene', e)); return P; }
