// Die Steuerung im laufenden Bild. Sie läuft in jedem Bild und darf darum fast nichts kosten.
//
//   Bildzeiten ─▶ Takt erkennen ─▶ je Viertelsekunde: Regler (Organ) ─▶ Pegel 0…1 ─▶ Leiter ─▶ Schrauben, gleitend
//                                     └▶ Kostenmodell lernt mit (Organ lerner) ─┘
//
// Der Regler kennt keine Schrauben, nur einen Pegel: wie viel vom Möglichen gezeigt wird. Die Leiter übersetzt ihn: Zu
// jedem Pegel gehört die Einstellung mit der höchsten gewichteten Qualität für die erlaubte Last – nach dem, was über die
// Kosten jeder Schraube gelernt wurde. Hat eine Schraube ein „erst“, fällt sie bis dorthin, bevor die übrigen nachgeben: Unscheinbares und Fernes
// geht vor Schärfe. Vereinbarung: größer heißt schöner und teurer; ist es umgekehrt, trägt die Schraube
// ein negatives Gewicht.
//
// Fest und nicht entwickelbar sind die Schutzregeln: nie außerhalb der Grenzen, nie zwei Änderungen zugleich, harte
// Schrauben nur an Schnitten, Deckel aus der Quarantäne, höchstens wenige Schritte je Minute nach oben (Envelope).
//
// Seit Fassung 0.24 gilt dreierlei dazu. Kam ein Bild zu spät, weil der Hauptfaden zu tun hatte, hilft ein gröberes Bild nicht; es zählt dann nicht als Ruckeln.
// Bevor das Bild weich wird, halbiert sich lieber der Takt: Unter dem Pegel „lieber30“ kommen 30 gleichmäßige, scharfe Bilder je Sekunde statt 60 weicher. Und
// zurück auf 60 geht es erst, wenn Hauptfaden und Grafikkarte nachweislich Luft haben (render/zaun.js); wer dabei zurückfällt, wartet jedes Mal doppelt so lange.

import { Machine } from './lang.js';
import { Sense, Envelope } from './arena.js';

export const SCENE_NAMES = ['city', 'country', 'forest', 'water', 'clouds', 'space', 'orbit'];
const TICK = 250, MAXK = 32, RATES = [1000 / 144, 1000 / 120, 1000 / 90, 1000 / 75, 1000 / 60, 1000 / 50, 1000 / 30];
const clamp = (x, a, b) => (x > a ? (x < b ? x : b) : a);
/** Nutzen einer Schraube: Die erste Hälfte der Spanne zählt mehr als die zweite (Annahme, Krümmung 0,35). */
export const value = (u) => 1.35 * u - 0.35 * u * u;

export class Steer {
  constructor({ knobs, regler, lerner, onRisk = null, lieber30 = 0.02 }) {
    this.lieber30 = lieber30; this.faden = 0; this.dick = 0; this.leicht = 0; this.zurueck = 0; this.warte = 15e3; this.pace = 1;
    this.knobs = knobs; this.vm = new Machine(); this.lm = new Machine(); this.sense = new Sense(); this.env = new Envelope(); this.onRisk = onRisk;
    this.RM = new Float64Array(4); this.RO = new Float64Array(1); this.LI = new Float64Array(6); this.LO = new Float64Array(1); this.LM = new Float64Array(2);
    this.setPrograms(regler, lerner);
    this.k = []; this.level = 0.5; this.every = 1; this.T = 1000 / 60; this.period = 1000 / 60; this.caps = new Map();
    this.hist = new Float64Array(120); this.acc = { ms: 0, n: 0, late: 0, seen: 0, sum: 0, busy: 0, stuck: 0, fad: 0 }; this.jam = 0; this.jamFloor = 0; this.settle = 600; this.poor = 0; this.scene = 6; this.changes = 0; this.ticks = 0; this.stats = Array.from({ length: 7 }, () => ({ n: 0, late: 0, q: 0 })); this.hold = 0; this.lastHard = -1e9; this.t = 0; this.glide = -1; this.hidden = false; this.faults = 0; this.binned = 0; this.reset();
    this.attach(knobs.list());
  }

  setPrograms(regler, lerner) { if (regler) this.vm.load(this.regler = regler); if (lerner) this.lm.load(this.lerner = lerner); this.RM.set(regler?.sig.init || [0, 0, 0, 0]); }
  reset() { this.sense = new Sense(); this.env = new Envelope(); this.RM.fill(0); }

  /** Übernimmt die Liste der Schrauben. Bekannte behalten ihr gelerntes Gewicht, neue beginnen mit der Vorannahme. */
  attach(list) {
    const old = new Map(this.k.map((k) => [k.id, k])); let sum = 0;
    this.k = (Array.isArray(list) ? list : []).filter((k) => k && typeof k.id === 'string' && Number.isFinite(k.min) && Number.isFinite(k.max) && k.max > k.min).slice(0, MAXK).map((k) => {
      const w = Math.abs(Number(k.weight)) || 0.05, span = k.max - k.min, q = old.get(k.id), step = k.type === 'bool' ? span : k.type === 'int' ? Math.max(1, k.step || 1) : k.step > 0 ? k.step : span / 48;
      const prior = (k.cost === 'mem' ? 0.05 : k.cost === 'cpu' ? 0.14 : 0.24) * w; sum += w;
      const dv = clamp(Number.isFinite(k.def) ? k.def : Number.isFinite(k.value) ? k.value : k.min, k.min, k.max), v = Number.isFinite(k.value) ? clamp(k.value, k.min, k.max) : dv, inv = k.weight < 0;
      return { id: k.id, min: k.min, max: k.max, step, int: k.type !== 'float', inv, smooth: k.smooth !== false, cost: k.cost, erst: Number.isFinite(k.erst) ? clamp(k.erst, 0, 1) : 1, w, u: 0, set: NaN, want: 0, a: q ? q.a * (span / (q.max - q.min)) : prior, a0: prior, m0: q ? q.m0 : prior * prior * 0.7 + 0.002, m1: 0, def: this._u({ min: k.min, max: k.max, inv }, dv), v, dv };
    });
    for (const k of this.k) { k.w /= sum || 1; k.set = k.v; k.u = k.want = this._u(k, k.v); k.sorted = 0; }
    this.base = this.base ?? { a: -1.1, a0: -1.1, m0: 0.3, m1: 0 };
    this.sig = this.k.map((k) => `${k.id}:${k.min}:${k.max}`).join('|');
    this.level = this.levelOf();
  }
  _u(k, v) { const u = clamp((v - k.min) / (k.max - k.min), 0, 1); return k.inv ? 1 - u : u; }
  _v(k, u) { const v = k.min + clamp(k.inv ? 1 - u : u, 0, 1) * (k.max - k.min), s = k.min + Math.round((v - k.min) / k.step) * k.step; return clamp(k.int ? Math.round(s) : Number(s.toFixed(5)), k.min, k.max); }
  cap(k) { const c = this.caps.get(k.id); return c === undefined ? 1 : c; }

  /** Vorhergesagte Last (log) der jetzigen Einstellung, ohne Grundlast */
  get load() { let s = 0; for (const k of this.k) s += k.a * k.u; return s; }
  get spanAll() { let s = 1e-6; for (const k of this.k) s += k.a * this.cap(k); return s; }
  get quality() { let q = 0; for (const k of this.k) q += k.w * value(k.u); return q; }
  levelOf() { return clamp(this.load / this.spanAll, 0, 1); }

  /**
   * Beste Einstellung für einen Pegel: Jede Schraube steigt, solange ihr nächstes Stück mehr Qualität je Last bringt als
   * der gemeinsame Preis (Lagrange). Harte Schrauben bleiben stehen, solange kein Schnitt ist. Reicht die Last für alles
   * oberhalb von „erst“, bewegen sich nur die Schrauben, die eines haben; sonst liegen sie darunter und die übrigen mit ihnen.
   */
  plan(level, hard) {
    const budget = level * this.spanAll; let lo = 0, hi = 400, fixed = 0, sockel = 0; for (const k of this.k) sockel += k.a * Math.min(this.cap(k), k.erst); const oben = budget >= sockel;
    for (const k of this.k) if (!k.smooth && !hard) { k.want = Math.min(k.u, this.cap(k)); fixed += k.a * k.want; }
    for (let it = 0; it < 26; it++) { const p = (lo + hi) / 2; let s = fixed; for (const k of this.k) { if (!k.smooth && !hard) continue; const c = this.cap(k), e = Math.min(c, k.erst); k.want = clamp((1.35 - (p * k.a) / (k.w + 1e-9)) / 0.7, oben ? e : 0, oben ? c : e); s += k.a * k.want; } if (s > budget) lo = p; else hi = p; }
  }

  /** Stellt eine Schraube, liest zurück, was die App daraus gemacht hat, und rechnet damit weiter. */
  _set(k, u) {
    const v = this._v(k, Math.min(u, this.cap(k)));
    if (v === k.set) { k.u = this._u(k, v); return false; }
    try { this.knobs.set(k.id, v); const r = this.knobs.get ? Number(this.knobs.get(k.id)) : v; k.set = Number.isFinite(r) ? clamp(r, k.min, k.max) : v; k.u = this._u(k, k.set); this.changes++; return true; } catch { k.smooth = false; k.dead = true; return false; }
  }

  /** Sofort alles stellen – nur beim Start hinter dem Schleier. */
  jump(level) { this.level = clamp(level, 0, 1); this.plan(this.level, true); for (const k of this.k) this._set(k, k.want); }
  /** Zurück zur Vorgabe der App (Ausschalten): Weiches jetzt, Hartes auch – der Mensch ist im Menü. */
  toDefault() { for (const k of this.k) { try { this.knobs.set(k.id, k.dv); } catch { k.dead = true; } k.set = k.dv; k.u = k.want = k.def; } this.glide = -1; this.level = this.levelOf(); }

  /** Je Bild ein kleines Stück: immer nur eine Schraube zugleich. Abwärts zügig, aufwärts langsam. */
  _glide(dt, cut, calm) {
    if (this.glide >= 0) {
      const k = this.k[this.glide], d = k ? k.want - k.u : 0;
      if (!k || Math.abs(d) < 1e-4) { this.glide = -1; return; }
      const rate = (d < 0 ? 3.2 : 0.5) * dt, next = Math.abs(d) <= rate || k.int ? k.want : k.u + Math.sign(d) * rate, before = k.set;
      if (k.int && Math.abs(d) * (k.max - k.min) > k.step * 1.01) { this.wait = (this.wait || 0) + dt; if (this.wait > (d < 0 ? 0.03 : 0.16)) { this.wait = 0; this._set(k, k.u + (Math.sign(d) * k.step) / (k.max - k.min)); } return; }
      const u0 = k.u; this._set(k, next);
      if (k.set === before && Math.abs(next - k.want) < 1e-9) { k.want = k.u; this.glide = -1; } else if (k.set === before) k.u = u0 + (next - u0);
      return;
    }
    let b = -1, bv = 1e-3;
    for (let i = 0; i < this.k.length; i++) { const k = this.k[i], d = k.want - k.u; if (k.dead || (!k.smooth && !cut) || (d > 0 && !calm && !cut)) continue; const v = Math.abs(d) * (d < 0 ? k.a * 4 + k.w : k.w); if (v > bv && this._v(k, k.want) !== k.set) { bv = v; b = i; } }
    if (b < 0) return;
    const k = this.k[b];
    if (!k.smooth) { if (this.t - this.lastHard < 300) return; this.lastHard = this.t; if (k.cost === 'mem' && k.want > k.u) this.onRisk?.(k.id, k.u, k.want); this._set(k, k.want); k.want = k.u; } else this.glide = b;
  }

  /** Ein Bild. Kostet im Mittel unter einer Mikrosekunde; das Viertelsekunden-Stück darin rund zehn. */
  frame(f) {
    const ms = f.ms; if (!(ms > 0)) return;
    this.t += ms;
    // Ein paar Riesen sind Ausreißer (Speicherbereinigung, ein neuer Schattierer). Drei Sekunden lang nur Riesen sind Überlast: Sonst bliebe ein Gerät, das acht Bilder schafft, für immer dabei
    this.riesen = ms > this.period * 5.2 && ms < 1500 && f.visible !== false ? (this.riesen || 0) + ms : 0; const last = this.riesen > 3000;
    if ((ms > 250 && !last) || f.visible === false) { this.settle = 800; this.hidden = f.visible === false; if (ms > 5000) this.sense.work *= Math.exp(-ms / 120000); return; }   // Hintergrund oder Pause: lehrt nichts, kühlt aber
    this.hidden = false;
    // Takt: der kürzeste häufige Abstand
    if (ms > 4 && ms < 60) { this.hist[ms * 2 | 0]++; if (++this.binned === 90) this._pulse(); }
    const cut = !!f.cut, a = this.acc, calm = f.calm === undefined ? !f.moving : !!f.calm, P0 = this.period;
    // War der Hauptfaden schuld? Dann brauchte er selbst den größten Teil des Takts, und die Grafikkarte, soweit gemessen, nicht
    const faden = !cut && !f.loading && ms > P0 + this.T * 0.5 && f.faden > P0 * 0.75 && !(f.grafik > P0 * 0.75), quiet = !cut && !f.loading && !faden;
    if (faden) { this.faden++; a.fad++; this.settle = Math.max(this.settle, P0 * 1.5); } else if (!quiet) this.settle = cut ? 450 : 260; else if (this.settle > 0) this.settle -= ms;
    a.ms += ms; a.n++;
    if (quiet && this.settle <= 0) { const P = this.period; if (ms > P * 5.2 && !last) this.settle = 90; else { a.seen++; a.sum += Math.min(ms, P * 5.2); if (ms > P + this.T * 0.5) a.late++; } }
    if (f.loading && !cut) { a.busy++; if (ms > this.period + this.T * 0.5) a.stuck++; }
    this._glide(Math.min(ms, 250) * 0.001, cut, calm);
    if (a.ms >= TICK) this._tick(f, cut, calm);
  }

  _pulse() {
    const h = this.hist; let all = 0; for (let i = 0; i < 120; i++) all += h[i];
    for (let i = 8; i < 118; i++) { const c = h[i - 1] + h[i] + h[i + 1]; if (c < all * 0.12 || h[i] < h[i + 1]) continue; let t = ((i - 0.5) * h[i - 1] + (i + 0.5) * h[i] + (i + 1.5) * h[i + 1]) / c / 2; for (const r of RATES) if (Math.abs(t / r - 1) < 0.05) t = r;
      if (this.every > 1 && t > this.T * 1.5) t /= this.every;                             // die App hält sich an „jedes zweite Bild“
      if (Math.abs(t / this.T - 1) > 0.08) { if (t < this.T && this.every > 1) this.setEvery(1); this.T = t; this.setEvery(this.every); } break; }
    for (let i = 0; i < 120; i++) h[i] *= 0.4; this.binned = 0;
  }
  /** Halber Takt. Die gewonnene Zeit fließt gleich in Schärfe (rund die Hälfte davon, den Rest holt sich der Regler selbst) */
  _halb() {
    const last = this.load; if (this.probe && this.t - this.probe < 12e4) this.warte = Math.min(6e5, this.warte * 2); else this.warte = 15e3;
    this.setEvery(this.every * 2); this.zurueck = this.t + this.warte; this.leicht = 0; this.probe = 0; if (this.pace !== 2 || this.lieber30 <= 0.02) return;
    this.RM.set(this.regler?.sig.init || [0, 0, 0, 0]); this.sense.good.fill(0.3); this.sense.bad.fill(1); this.sense.fast = 0; this.level = clamp((last + 0.35) / this.spanAll, 0, 1); this.plan(this.level, true); this.glide = -1;
  }
  /** Ziel: 60 Bilder je Sekunde oder das Nächste, was der Takt sauber teilt; pace verdoppelt den Abstand noch einmal. */
  setEvery(n) { const vor = this.every, base = Math.max(1, Math.round(1000 / 62 / this.T)); this.pace = n > base ? 2 : 1; this.every = base * this.pace; if (this.T * this.every > 40) this.every = Math.max(1, Math.floor(40 / this.T)); this.period = this.T * this.every; if (this.every !== vor) { this.hist.fill(0); this.binned = 0; } }

  _tick(f, cut, calm) {
    const a = this.acc; let count = a.seen / a.n, late = a.seen ? a.late / a.seen : 0; const name = SCENE_NAMES.indexOf(f.scene), sc = name < 0 ? 1 : name, may = calm || cut, st = this.stats[sc]; this.ticks++;
    const y = a.seen > 3 ? Math.log(a.sum / a.seen / this.period) : 0;                      // mittlere Bildzeit gegen den Takt: nur bei Ruckeln eine echte Messung
    if (a.seen > 3) { st.n += a.seen; st.late += a.late; st.q += this.quality * a.seen; this._learn(late, y); }
    // Notbremse: Beim Laden ruckelt es ab und zu – sind es über Sekunden fast alle Bilder, ist es doch Überlast. Gebremst
    // wird dann, gelernt nicht, und höchstens auf die halbe Stufe: Vielleicht liegt es ja wirklich an den Kacheln.
    // Bei wenigen Bildern je Sekunde kommen in einer Viertelsekunde keine fünf zusammen; dann genügt, dass alle zu lange dauerten
    if (a.seen <= 3 && (a.busy > 4 || (a.busy > 0 && a.ms / a.n > 60)) && a.stuck / a.busy > 0.6) { if (++this.jam === 8) { this.jamFloor = this.level * 0.5; this.davor ||= { l: this.level, RM: this.RM.slice(), good: Array.from(this.sense.good), bad: Array.from(this.sense.bad), gut: 0 }; } if (this.jam > 8 && this.level > this.jamFloor + 0.01) { late = a.stuck / a.busy; count = 0.5; } } else if (a.busy || a.seen > 3) this.jam = 0;
    // Ist fertig geladen und läuft es wieder, lag es an den Kacheln: Dann gilt gleich wieder, was vorher galt. Läuft es auch danach nicht, war es doch das Gerät
    if (this.davor && !f.loading && a.seen > 3 && !a.busy) { const D = this.davor; if (late > 0.25) this.davor = null; else if (late < 0.1 && ++D.gut >= 4) { this.davor = null; this.RM.set(D.RM); D.good.forEach((v, i) => { this.sense.good[i] = v; }); D.bad.forEach((v, i) => { this.sense.bad[i] = v; }); this.level = Math.max(this.level, D.l); this.plan(this.level, cut); } }
    const I = this.sense.tick(late, count, this.level, sc, may, Math.exp(Math.min(0.4, this.base.a + this.load)));
    // Welche Stufe hielt das Gerät, solange es noch kühl war? Damit beginnt die nächste Sitzung.
    if (this.t > 5e4 && this.t < 24e4 && count > 0.5 && late < 0.05) { this.coolSum = (this.coolSum || 0) + this.level; this.coolN = (this.coolN || 0) + 1; }
    this.scene = sc; this.vm.run(I, this.RM, this.RO);
    const next = this.env.apply(this.RO[0], this.level, may, this.sense);
    if (next !== this.level) { this.level = next; this.plan(next, cut); if (this.RO[0] < 0) this.glide = -1; }
    else if (cut && this.ticks % 2 === 0) this.plan(this.level, true);
    // Reicht es nur noch für ein weiches Bild, oder kommt der Hauptfaden nicht nach: jedes zweite zeichnen (gleichmäßig ist ruhiger als mal so, mal so)
    const halb = this.pace === 2, boden = halb ? 0.02 : Math.max(0.02, this.lieber30);
    if (this.level <= boden && (late > 0.15 || (!halb && this.level < boden - 0.03 && this.sense.bad[sc] < boden)) && a.seen > 3) { if (++this.poor > 12) { this.poor = 0; if (!halb) this._halb(); else this.strained = true; } } else if (this.poor > 0) this.poor--;
    if (!halb && a.n > 5 && a.fad > a.n * 0.25) { if (++this.dick > 20) { this.dick = 0; this._halb(); } } else if (this.dick > 0) this.dick--;
    if (halb && this.level > 0.9) {
      const T = this.T, frei = f.grafik > 0 ? f.grafik < T * 0.6 && !(f.faden > T * 0.6) : cut; this.leicht = frei ? this.leicht + 1 : 0;
      if (this.leicht > (f.grafik > 0 ? 24 : 0) && this.t > this.zurueck) { this.leicht = 0; this.probe = this.t; this.setEvery(1); }
    }
    a.ms = a.n = a.late = a.seen = a.sum = a.busy = a.stuck = a.fad = 0;
    this.onTick?.(late, count, cut, calm);
  }

  /** Kostenmodell: eine Messung (Ruckeln) oder eine Obergrenze (rechtzeitig) – die Lernregel ist ein Organ. */
  _learn(late, y) {
    const b = this.base, exact = late > 0.1; let P = b.a, S = b.m0; for (const k of this.k) { P += k.a * k.u; S += k.m0 * k.u * k.u; }
    const e = exact ? y - P : Math.min(0, -0.04 - P); if (!exact && (e === 0 || this.ticks % 4)) return;
    const I = this.LI, M = this.LM, O = this.LO; I[0] = clamp(e, -2, 2); I[3] = Math.min(30, S); I[4] = exact ? 1 : 0; I[5] = Math.min(1, this.ticks / 800);
    for (let i = -1; i < this.k.length; i++) { const k = i < 0 ? b : this.k[i], x = i < 0 ? 1 : k.u; if (!x) continue; I[1] = x; I[2] = clamp(k.a - k.a0, -3, 3); M[0] = k.m0; M[1] = k.m1; this.lm.run(I, M, O); k.m0 = clamp(M[0], 0, 4); k.m1 = M[1]; k.a = i < 0 ? clamp(k.a + O[0], -4, 1.5) : clamp(k.a + O[0], 0.003, 2.5); }
  }

  /** Neue Schrauben, andere Grenzen? Alle paar Sekunden nachsehen. */
  recheck() { const l = this.knobs.list(), s = (Array.isArray(l) ? l : []).filter((k) => k && typeof k.id === 'string').map((k) => `${k.id}:${k.min}:${k.max}`).join('|'); if (s !== this.sig) this.attach(l); }

  toJSON() { const n = (x) => Number(x.toFixed(4)), cool = this.coolN > 60 ? this.coolSum / this.coolN : this.cool; return { cool: cool === undefined ? undefined : n(cool), T: n(this.T), base: [n(this.base.a), n(this.base.m0)], k: Object.fromEntries(this.k.map((k) => [k.id, [n(k.a), n(k.m0), k.min, k.max, k.set]])), good: Array.from(this.sense.good, n), bad: Array.from(this.sense.bad, n), level: n(this.level), work: n(this.sense.work), stats: this.stats.map((s) => [Math.round(s.n), Math.round(s.late), n(s.n ? s.q / s.n : 0)]) }; }
  /** Übernimmt Gelerntes; alles wird begrenzt, Unbekanntes ignoriert. age: Sekunden seit dem Speichern (inzwischen abgekühlt) */
  load_(j, age = 1e9) {
    if (!j || typeof j !== 'object') return false;
    // Andere Grenzen der Schärfe als beim Speichern (neue Fassung, andere Stufe): Die Kosten je Schraube gelten weiter, der alte Pegel und die alten Grenzen nicht
    { const k = this.k.find((x) => x.id === 'inner'), q = k && j.k?.inner; if (k && (!Array.isArray(q) || Math.abs(q[2] - k.min) > 1e-3 || Math.abs(q[3] - k.max) > 1e-3)) j = { k: j.k, base: j.base, T: j.T, stats: j.stats }; }
    const f = (x, a, b, d) => (typeof x === 'number' && Number.isFinite(x) ? clamp(x, a, b) : d);
    for (const k of this.k) { const q = j.k && Object.hasOwn(j.k, k.id) ? j.k[k.id] : null; if (!Array.isArray(q)) continue; const r = (k.max - k.min) / Math.max(1e-6, Math.abs(f(q[3], -1e9, 1e9, k.max) - f(q[2], -1e9, 1e9, k.min))); k.a = clamp(f(q[0], 0.003, 2.5, k.a) * clamp(r, 0.1, 10), 0.003, 2.5); k.m0 = f(q[1], 0, 4, k.m0); }
    if (Array.isArray(j.base)) { this.base.a = f(j.base[0], -4, 1.5, -1.1); this.base.m0 = f(j.base[1], 0, 4, 0.3); }
    for (let i = 0; i < 7; i++) { this.sense.good[i] = f(j.good?.[i], 0, 1, 0.3); const bad = f(j.bad?.[i], 0, 1, 1); this.sense.bad[i] = bad + (1 - bad) * (1 - Math.exp(-Math.max(0, age) / 240)); /* alte Grenzen stammen meist vom warmen Gerät */ const s = j.stats?.[i]; if (Array.isArray(s)) { const n = f(s[0], 0, 1e9, 0); this.stats[i] = { n, late: f(s[1], 0, n, 0), q: f(s[2], 0, 1, 0) * n }; } }
    this.sense.work = f(j.work, 0, 1, 0) * Math.exp(-Math.max(0, age) / 300);
    // Beginn: die Stufe von eben, nach einer Pause die, die das kühle Gerät zuletzt hielt
    const now = f(j.level, 0, 1, this.level); this.cool = f(j.cool, 0, 1, undefined); this.start = this.cool === undefined ? now : now + (this.cool - now) * (1 - Math.exp(-Math.max(0, age) / 240));
    return true;
  }
}
