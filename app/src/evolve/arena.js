// Übungsplatz des Reglers: ein schnelles Modell davon, wie ein Gerät auf mehr oder weniger Bildlast antwortet.
//
// Das Problem ist dasselbe wie bei der Stauregelung im Netz: Man sieht nie, wie viel Reserve noch da ist – nur, dass es
// ruckelt, wenn man zu weit ging. „Rechtzeitig fertig“ heißt nur „höchstens so lang wie der Bildtakt“ (zensierte Messung).
// Dazu ändert sich die Grenze: Szenen wechseln, der Blick schweift, das Gerät wird warm und drosselt.
//
// Gerechnet wird in Schritten von einer Viertelsekunde und in logarithmischer Last: 0 heißt genau ein Bildtakt. Jede
// Übungssitzung ist ein anderes, zufälliges Gerät. Auf dem echten Gerät verschiebt der Zwilling (twin) die Auswahl zu dem
// hin, was dort gemessen wurde. Dies ist ein Modell; die Zahlen darin sind geschätzt. Die Bewährungsprobe ist der
// ausführliche Simulator in tools/evolve/sim.mjs, der ganz anders aufgebaut ist (einzelne Bilder, Warteschlange).

import { makeSig, Machine } from './lang.js';
import { rng } from '../core/math.js';

const u01 = (n) => ({ n, lo: 0, hi: 1 });
/** Der Regler: aus Messwerten wird ein Stellbefehl. Die Fassung davor und dahinter (Sense, envelope) ist im Gerät dieselbe. */
export const REGLER = makeSig({
  name: 'regler', mem: 4, init: [0, 0, 0, 0],
  in: [
    u01('spaet'),        // Anteil zu später Bilder in dieser Viertelsekunde
    u01('kurz'),         // … geglättet über etwa 2 s
    u01('lang'),         // … geglättet über etwa 40 s
    u01('zaehlt'),       // wie viele Bilder überhaupt aussagekräftig waren (Laden, Schnitte zählen nicht)
    u01('pegel'),        // jetzige Stufe auf der Qualitätsleiter
    u01('ruhe'),         // Zeit ohne Ruckeln: 0 eben erst, 1 ab einer Minute
    u01('seit'),         // Zeit seit der letzten eigenen Änderung: 1 ab einer halben Minute
    u01('gut'),          // höchste Stufe, die in dieser Szene zuletzt sauber lief
    u01('schlecht'),     // niedrigste Stufe, die in dieser Szene zuletzt ruckelte (verblasst nach oben)
    u01('arbeit'),       // Arbeit der letzten zwei Minuten – wer viel arbeitet, wird warm
    u01('neu'),          // 1 direkt nach einem Szenenwechsel, klingt ab
    u01('darf'),         // 1: ruhiger Augenblick oder Schnitt – nur dann wird nach oben gestellt
  ],
  out: [{ n: 'stell', lo: -1, hi: 1 }],
});

/**
 * Von Hand geschrieben, wie man es eben täte: bei Ruckeln kräftig zurück, dann eine gute Sekunde warten, ob es wirkt;
 * sonst vorsichtig hinauf bis knapp unter die letzte Grenze.
 */
export const REGLER_SEED = `
auf = sat((schlecht - pegel - 0.03) * 20) * step(0.2, ruhe) * step(0.25, seit) * 0.06
ab = (0.1 + 0.3 * spaet) * step(0.045, seit)
stell = kurz > 0.06 ? -ab : auf`;

export const SCENES = 7;
const TICK = 0.25;

/** Übersetzt Rohwerte in die Eingänge des Reglers. Gerät und Übungsplatz benutzen dieselbe Klasse. */
export class Sense {
  constructor() { this.I = new Float64Array(12); this.good = new Float64Array(SCENES).fill(0.3); this.bad = new Float64Array(SCENES).fill(1); this.reset(); }
  reset() { this.fast = 0; this.slow = 0; this.calm = 0; this.since = 9; this.work = 0; this.fresh = 1; this.scene = -1; this.clean = 0; }

  /** @param {number} late 0…1, count 0…1 (Anteil zählender Bilder), level 0…1, load geschätzte Last 0…1.5 (für „arbeit“) */
  tick(late, count, level, scene, may, load) {
    if (scene !== this.scene) { this.scene = scene; this.fresh = 1; this.clean = 0; }
    const g = this.good, b = this.bad, I = this.I;
    if (count > 0.2) {
      this.fast += (late - this.fast) * 0.22; this.slow += (late - this.slow) * 0.0065;
      if (late > 0.04) { this.calm = 0; this.clean = 0; if (late > 0.12) { if (level < b[scene]) b[scene] += (level - b[scene]) * 0.6; if (g[scene] > level - 0.02) g[scene] = Math.max(0, level - 0.04); } }
      else { this.calm += TICK; this.clean += TICK; if (this.clean > 4 && level > g[scene]) g[scene] += (level - g[scene]) * 0.12; if (this.clean > 6 && b[scene] < level + 0.02) b[scene] = Math.min(1, level + 0.02); }
    }
    b[scene] += (1 - b[scene]) * 0.0011;                                               // verblasst mit rund vier Minuten: das Gerät kühlt ab
    this.fresh *= 0.9; this.since += TICK; this.work += (Math.min(1, load) - this.work) * 0.0021;
    I[0] = late; I[1] = this.fast; I[2] = Math.min(1, this.slow * 4); I[3] = count; I[4] = level; I[5] = Math.min(1, this.calm / 60); I[6] = Math.min(1, this.since / 30); I[7] = g[scene]; I[8] = b[scene]; I[9] = this.work; I[10] = this.fresh; I[11] = may ? 1 : 0;
    return I;
  }
}

/**
 * Hülle um jeden Regler – fest, nicht entwickelbar: Nach oben geht es nur in ruhigen Augenblicken, in kleinen Schritten
 * und auf Dauer höchstens sechsmal je Minute; nach unten sofort, aber nie bodenlos auf einmal. Kleinstes Zittern wird verschluckt.
 */
export class Envelope {
  constructor() { this.reset(); }
  reset() { this.tokens = 3; this.moves = 0; this.dir = 0; this.idle = 9; }
  apply(cmd, level, may, sense) {
    this.tokens = Math.min(3, this.tokens + TICK * 0.1); this.idle += TICK;
    // Hinauf in kleinen Schritten; nur zurück zu einer Stufe, die hier eben noch sauber lief, darf es ein großer sein
    const known = sense.good[sense.scene] - level;
    let d = cmd > 0 ? Math.min(known > 0.1 ? Math.min(0.35, known) : 0.1, cmd) : Math.max(-0.4, cmd);
    if (d > -0.004 && d < 0.004) return level;
    if (d > 0 && (!may || level >= 1)) return level;
    const dir = d > 0 ? 1 : -1, fresh = dir !== this.dir || this.idle > 1.5;             // eine Bewegung, die weiterläuft, zählt einmal
    if (d > 0 && fresh) { if (this.tokens < 1) return level; this.tokens -= 1; }
    const next = Math.max(0, Math.min(1, level + d));
    if (next === level) return level;
    if (fresh) this.moves++;
    this.dir = dir; this.idle = 0; sense.since = 0;
    return next;
  }
}

/** Nichts gemessen: ganz verschiedene Geräte. Mittelwerte und Streuungen sind geschätzt. */
export const ANY = { span: [1.4, 0.3], base: [-0.95, 0.5], view: [0.09, 0.04], heat: [0.34, 0.14], n: 0 };

/** Eine Übungssitzung (rund fünf Minuten) als fertige Zeitreihen – für alle Regler dieselbe. twin: was über das echte Gerät bekannt ist. */
export function session(seed, twin = null) {
  const r = rng(seed), g = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185 * r()), T = twin && r() < 0.7 ? twin : ANY, pick = ([m, s]) => m + s * g();
  const N = 1100 + Math.floor(r() * 300), s = {
    N, span: Math.max(0.6, pick(T.span)), load: new Float32Array(N), scene: new Uint8Array(N), count: new Float32Array(N), may: new Uint8Array(N), spike: new Uint8Array(N),
    curve: 0.2 + 0.5 * r(), bend: (r() - 0.5) * 0.3, soft: r() < 0.7, fast: 0.012 + 0.03 * r(), tau: 100 + 260 * r(), hot: 0.5 + 0.55 * r(), drop: Math.max(0.05, Math.min(0.6, pick(T.heat))), start: r() < 0.5 ? 0 : 0.35 * r(), level: 0.35 + 0.3 * r(), seed: Math.floor(r() * 2 ** 31),
  };
  const base = pick(T.base), off = Array.from({ length: SCENES }, () => g() * 0.24), view = Math.max(0.015, pick(T.view)), w = Array.from({ length: 5 }, (_, k) => [view * [0.7, 0.8, 0.6, 0.45, 0.35][k], 6.283 / [47, 21, 11, 6.3, 3.1][k] * (0.8 + 0.4 * r()), r() * 6.28]);
  const tour = r() < 0.6; let sc = Math.floor(r() * SCENES), left = 80 + r() * 300, loading = 0, calm = 1, calmLeft = 40, cut = 0, from = off[sc], to = off[sc], mix = 1;
  for (let i = 0; i < N; i++) {
    if (--left < 0) { left = 90 + r() * 420; sc = Math.floor(r() * SCENES); from = from + (to - from) * mix; to = off[sc]; if (r() < 0.5) { mix = 1; cut = 8; loading = 12 + r() * 30; } else { mix = 0; loading = r() * 12; } }
    if (mix < 1) mix = Math.min(1, mix + 0.08);
    if (--calmLeft < 0) { calm = tour ? (r() < 0.92 ? 1 : 0) : 1 - calm; calmLeft = calm ? 60 + r() * 160 : 12 + r() * 60; }
    if (r() < 0.004) loading = Math.max(loading, 4 + r() * 16); if (r() < 0.0012) cut = 16 + r() * 24;
    let v = 0; for (const q of w) v += q[0] * Math.sin(i * TICK * q[1] + q[2]);
    s.load[i] = base + from + (to - from) * mix + v; s.scene[i] = sc; s.count[i] = cut > 0 || loading > 0 ? 0 : 1; s.may[i] = calm || cut > 0 ? 1 : 0; s.spike[i] = r() < 0.012 ? 1 : 0;
    loading--; cut--;
  }
  return s;
}

const vm = new Machine(), O = new Float64Array(1), M = new Float64Array(4);
export const stat = { q: 0, late: 0, moves: 0, floor: 0, heat: 0, up: 0 };

/**
 * Lässt einen Regler eine Sitzung lang arbeiten. @returns {number} Punkte: mittlere Bildqualität in Prozent, abzüglich zu
 * später Bilder (über 3 % sehr teuer) und unruhiger Verstellerei. Genaue Teile in `stat`.
 */
export function run(prog, s, given = null) {
  const sense = new Sense(), env = new Envelope(), own = given !== null; let level = s.level, heat = s.start, throttle = 0, q = 0, late = 0, n = 0, pace = 0, poor = 0, r = s.seed, floor = 0, hot = 0, pre = 0;
  if (!own) { vm.load(prog); M.fill(0); }
  for (let i = 0; i < s.N; i++) {
    // Wahre Last: Die Leiter ist nicht ganz gerade, das Gerät drosselt, der Blick schweift
    const lv = own ? given : level, eff = lv + s.bend * lv * (1 - lv), L = s.load[i] + s.span * eff + throttle - pace, c = Math.exp(L);
    let p = s.soft ? (c > 1 ? Math.min(1, c - 1) : 0) + 0.5 * Math.exp(-Math.max(0, -L) / s.fast * 0.9) * (L < 0 ? 1 : 0) * 0.06 : L > 2 * s.fast ? 1 : L < -2 * s.fast ? 0 : 0.5 + L / (4 * s.fast);
    r = (Math.imul(r, 1103515245) + 12345) & 0x7fffffff;                                // 15 Bilder je Schritt: auf ganze Bilder würfeln
    let k = Math.floor(p * 15 + (r >>> 8) / 8388608); if (s.spike[i] && k === 0) k = 1; p = k > 15 ? 1 : k / 15;
    if (s.count[i] > 0) { const x = lv; q += (1 + s.curve) * x - s.curve * x * x; late += p; n++; }
    const busy = Math.min(1, c); heat += ((busy * (1 - throttle * 0.9) * 1.05 - heat) * TICK) / s.tau;                                              // wärmer durch Arbeit, kühler durch Drosselung
    if (heat > s.hot) throttle = Math.min(s.drop, throttle + 0.0035); else if (heat < s.hot - 0.1) throttle = Math.max(0, throttle - 0.0022);
    if (throttle > 0.1) hot++;
    // Reicht selbst die unterste Stufe nicht, zeichnet die App nur jedes zweite Bild (feste Regel, für alle gleich)
    if (lv <= 0.02 && p > 0.15 && s.count[i]) { if (++poor > 12) { pace = 0.6931; poor = 0; } } else if (poor > 0) poor--;
    if (own) continue;
    const I = sense.tick(s.count[i] ? p : 0, s.count[i], level, s.scene[i], s.may[i], c);
    vm.run(I, M, O);
    pre = level; level = env.apply(O[0], level, s.may[i], sense); if (level > pre) stat.up++;
    if (level < 0.03) floor++;
  }
  n = Math.max(1, n); stat.q = q / n; stat.late = late / n; stat.moves = env.moves / ((s.N * TICK) / 60); stat.floor = floor / s.N; stat.heat = hot / s.N;
  return Math.max(-120, 100 * stat.q - 300 * stat.late - 1500 * Math.max(0, stat.late - 0.03) - 1.2 * Math.max(0, stat.moves - 4));
}

/** Beste feste Stufe im Nachhinein (Hellseher) – obere Messlatte für jede Einstellung, die sich nicht bewegt. */
export function bestFixed(s) { let b = -1e9, at = 0; for (let k = 0; k <= 20; k++) { const v = run(null, s, k / 20); if (v > b) { b = v; at = k / 20; } } return [b, at]; }

// ─────────────────────────────────────────────────────────────────────────────── Lerner ──

/** Die Lernregel des Kostenmodells: Wie ändert ein Messwert das Gewicht einer Schraube? Läuft je Schraube einmal je Messung. */
export const LERNER = makeSig({
  name: 'lerner', mem: 2, init: [1, 0],
  in: [
    { n: 'fehler', lo: -2, hi: 2 },     // gemessen minus vorhergesagt (logarithmische Last); bei „rechtzeitig“ nur, wenn zu hoch geschätzt war
    { n: 'x', lo: -1, hi: 1 },          // Stellung der Schraube (0…1; Grundlast: 1)
    { n: 'ab', lo: -3, hi: 3 },         // jetziges Gewicht minus Vorannahme
    { n: 'summe', lo: 0, hi: 30 },      // Summe m0·x² über alle Schrauben: wie viel Unsicherheit steckt in der Vorhersage
    u01('genau'),                       // 1: echte Messung (es ruckelte), 0: nur eine Obergrenze (rechtzeitig)
    u01('alter'),                       // wie viele Messungen schon (1 ab 200)
  ],
  out: [{ n: 'dw', lo: -1, hi: 1 }],
});
/** Von Hand: ein diagonales Kalman-Filter. m0 ist die Unsicherheit der Schraube. */
export const LERNER_SEED = `
k = m0 * x / (summe + 0.6)
dw = k * fehler * (0.35 + 0.65 * genau)
m0 = m0 * (1 - 0.5 * k * x * (0.3 + 0.7 * genau)) + 0.0004`;

const lm = new Machine(), LI = new Float64Array(6), LO = new Float64Array(1), LM = new Float64Array(2);
/**
 * Ein Lernerleben: ein verborgenes Gerät mit zwölf Schrauben, dazu Blickschwankung und Wärme. Der Lerner sieht nur, was ein
 * Browser sieht, und wird daran gemessen, wie gut er die Last der NÄCHSTEN Einstellung vorhersagt.
 * @returns {number} Punkte (höher ist besser): 100 minus 100 · mittlerer Vorhersagefehler
 */
export function learnLife(prog, seed) {
  const r = rng(seed), g = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185 * r()), D = 13, w0 = new Float64Array(D), w = new Float64Array(D), t = new Float64Array(D), x = new Float64Array(D), mem = new Float64Array(D * 2);
  for (let i = 1; i < D; i++) { w0[i] = 0.02 + 0.22 * r(); t[i] = Math.max(0, w0[i] * Math.exp(g() * 0.8)); x[i] = r(); } w0[0] = -1.1; t[0] = -1.1 + g() * 0.5; x[0] = 1;
  for (let i = 0; i < D; i++) { w[i] = w0[i]; mem[i * 2] = i ? w0[i] * w0[i] * 0.7 + 0.002 : 0.3; }
  lm.load(prog); let err = 0, n = 0, v = 0, heat = 0; const vs = 0.03 + 0.1 * r(), soft = r() < 0.7;
  for (let k = 0; k < 260; k++) {
    // Der Regler bewegt sich um die Grenze: meist ein oder zwei Schrauben, manchmal ein Sprung (Szene, Schnitt)
    const m = r() < 0.05 ? D : r() < 0.35 ? 2 : 0; for (let j = 0; j < m; j++) { const i = 1 + Math.floor(r() * (D - 1)); x[i] = Math.min(1, Math.max(0, m === D ? r() : x[i] + (r() - 0.5) * 0.7)); }
    let L = 0, P = 0, S = 0; for (let i = 0; i < D; i++) { L += t[i] * x[i]; P += w[i] * x[i]; S += mem[i * 2] * x[i] * x[i]; }
    if (m === 0) { if (L + heat > 0.25) { const i = 1 + Math.floor(r() * (D - 1)); x[i] *= 0.4; } else if (L + heat < -0.3) { const i = 1 + Math.floor(r() * (D - 1)); x[i] = Math.min(1, x[i] + 0.4); } }
    if (k > 30) { err += Math.min(1, Math.abs(P - L)) * (L > -0.6 ? 1 : 0.3); n += L > -0.6 ? 1 : 0.3; }
    v = v * 0.85 + g() * vs * 0.53; heat = Math.min(0.3, heat + 0.0006);
    const c = L + v + heat * 0.5, late = c > 0, y = soft ? c : Math.log(Math.ceil(Math.exp(c))) - 0.25, e = late ? y - P : Math.min(0, -0.04 - P);
    if (!late && e === 0 && k % 4) continue;
    LI[0] = e > 2 ? 2 : e < -2 ? -2 : e; LI[3] = S > 30 ? 30 : S; LI[4] = late ? 1 : 0; LI[5] = Math.min(1, k / 200);
    for (let i = 0; i < D; i++) { if (!x[i]) continue; LI[1] = x[i]; const a = w[i] - w0[i]; LI[2] = a > 3 ? 3 : a < -3 ? -3 : a; LM[0] = mem[i * 2]; LM[1] = mem[i * 2 + 1]; lm.run(LI, LM, LO); mem[i * 2] = LM[0] > 0 ? LM[0] : 0; mem[i * 2 + 1] = LM[1]; w[i] += LO[0]; if (i && w[i] < 0) w[i] = 0; }
  }
  return 100 - (100 * err) / n;
}
