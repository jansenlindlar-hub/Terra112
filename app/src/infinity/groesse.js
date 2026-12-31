// Wie groß bin ich? Eine Stelle entscheidet, alle anderen fragen sie: Menü, Stimme, Automatik an anders gebauten Häusern, Reisen in die Kerbe.
//
//   Von sich aus       ist die Figur so groß wie ein Mensch (leib.js · grundmass). Bewohner und Tiere behalten ihre eigenen Maße, auch Riesen.
//   Frei               von zwei Zentimetern bis vierzig Metern, stufenlos. Die Sohle bleibt stehen, wo sie steht; gewachsen wird nach oben.
//   Platz              Vor jedem Stück Wachstum wird geprüft, ob der größere Leib hier hineinpasst: Decke, Wände, Möbel. Passt er nicht, bleibt die letzte sichere
//                      Größe, und es wird eine freie Stelle in der Nähe angeboten. Nichts wird dafür aus dem Weg geräumt.
//   Fremdes Maß        Wer an einem Haus steht, dessen Tür für Mäuse oder Riesen gebaut ist, wird sanft so groß, wie dort üblich – und draußen wieder normal.
//                      Hinein- und Hinausschalten liegen auseinander, damit an der Schwelle nichts flackert. In gewöhnlichen Häusern ändert sich nichts.
//   Regel für anderes  Kleidung und was die Figur trägt, wächst und schrumpft mit. Was lose liegt, und wer sie begleitet, behält seine Größe.

import { bus } from '../core/events.js';
import { neu } from './schalter.js';
import { MENSCH, leib } from './leib.js';
import { STUFE } from './formen.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), FACH = 'terra.infinity.groesse', TUER = 2.12;
export const SPANNE = [0.02, 40];
export const inWorten = (H) => (H < 0.995 ? `${(H * 100).toLocaleString('de-DE', { maximumFractionDigits: H < 0.1 ? 1 : 0 })} cm` : `${H.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: H < 10 ? 2 : 0 })} m`);

export class Groesse {
  constructor(app) {
    this.app = app; this.frei = 1; this.ort = 1; this.jetzt = 1; this.sperre = false; this.auto = true; this.sicher = null; this.wartet = 0; this._pruefT = 0; this._raus = 0; this.anlass = ''; this.zaehler = { gewechselt: 0, abgelehnt: 0 };
    try { const j = JSON.parse(localStorage.getItem(FACH) || 'null'); if (j) { this.frei = klemm(Number(j.frei) || 1, 0.002, 60); this.sperre = !!j.sperre; this.auto = j.auto !== false; } } catch { /* dann normal */ }
    this.jetzt = this.frei; app.avatars.faktor = this.jetzt; app.avatars.mass(); bus.on('world:enter', () => { this.ort = 1; this.sicher = null; this.haus = null; });
  }
  _merke() { try { localStorage.setItem(FACH, JSON.stringify({ frei: +this.frei.toFixed(5), sperre: this.sperre, auto: this.auto })); } catch { /* gilt bis zum Schließen */ } }
  /** Größe ohne jede Veränderung, und die von jetzt [m] */
  get normal() { return this.app.avatars.hoehe / this.jetzt; }
  get hoehe() { return this.app.avatars.hoehe; }
  get ziel() { return this.frei * (this.sperre ? 1 : this.ort); }

  /** Auf eine Höhe in Metern. von: 'regler' | 'stimme' | 'reise' | 'zurueck' @returns {{ ok: boolean, hoehe: number }} */
  setze(H, von = 'regler') { const h = klemm(H, ...SPANNE), n = this.normal; this.frei = klemm(h / n, SPANNE[0] / n, SPANNE[1] / n); if (Math.abs(this.frei - 1) < 0.02) this.frei = 1; this.ort = 1; this.anlass = von; this.wartet = 0; this._gesagt = 0; this._merke(); return { ok: this.passt(h).ok, hoehe: h }; }
  setzeSperre(an) { this.sperre = !!an; if (an) { this.frei = this.jetzt; this.ort = 1; } this._merke(); }
  setzeAuto(an) { this.auto = !!an; if (!an) this.ort = 1; this._merke(); }
  /** Zurück zur eigenen Größe. Ist hier kein Platz dafür, geht es an die letzte Stelle, an der sie hineinpasste */
  zurueck() { this.sperre = false; this.frei = this.ort = 1; this.anlass = 'zurueck'; this._merke(); const r = this.passt(this.normal); if (r.ok) return { ok: true, versetzt: false }; const s = this.sicher && this.passt(this.normal, this.sicher).ok ? this.sicher : this.freierOrt(this.normal); if (!s) return { ok: false, versetzt: false }; this._hin(s); return { ok: true, versetzt: true }; }
  _hin(s) { const P = this.app.player; P.spawn(s.x, s.z, s.y, P.heading, 'walk'); this.app.rig.snap?.(P); }

  /** Passt ein Leib dieser Höhe hierher? Er darf dafür höchstens ein kleines Stück zur Seite rücken. @returns {{ ok, x, z, grund }} */
  passt(H, wo = null) {
    const P = this.app.player, C = this.app.world.collision, a = this.app.avatars.local, L = leib(a), k = H / Math.max(1e-6, L.hoehe), r = L.halb * k, x0 = wo ? wo.x : P.pos.x, z0 = wo ? wo.z : P.pos.z, y = wo ? wo.y : P.pos.y; if (!this.app.world.active || !P.spawned || P.under || P.mode === 'glide') return { ok: true, x: x0, z: z0 }; const p = { x: x0, z: z0 };
    for (let n = 0; n < 4; n++) { const x = p.x, z = p.z; C.resolve(p, r, y, y + H); if (Math.hypot(p.x - x, p.z - z) < 0.002 * H) break; if (n === 3) return { ok: false, grund: 'eng', x: x0, z: z0 }; } if (Math.hypot(p.x - x0, p.z - z0) > 0.9 * r + 0.004) return { ok: false, grund: 'eng', x: x0, z: z0 };
    if (C.decke && C.decke(p.x, p.z, y + STUFE * H, r * 0.8) - y < H * 1.01) return { ok: false, grund: 'niedrig', x: x0, z: z0 }; if (C.strahl && C.strahl({ x: x0, y: y + 0.5 * H, z: z0 }, { x: p.x, y: y + 0.5 * H, z: p.z }) < 1) return { ok: false, grund: 'eng', x: x0, z: z0 }; return { ok: true, x: p.x, z: p.z };
  }
  /** Die nächste Stelle unter freiem Himmel oder in einem Raum, die hoch und weit genug ist */
  freierOrt(H, weit = 90) {
    const P = this.app.player.pos, w = this.app.world, C = w.collision; for (let r = 1.5; r < weit + 3 * H; r *= 1.22) for (let k = 0, n = Math.min(28, 8 + Math.round(r)); k < n; k++) { const a = (k / n) * 6.2832 + r, x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r, y = w.ground(x, z); if (!Number.isFinite(y) || C.isWater(x, z) || C.insideBuilding(x, z, y + 0.3)) continue; if (Math.abs(w.ground(x + 0.3 * H, z) - y) > 0.35 * H || Math.abs(w.ground(x, z + 0.3 * H) - y) > 0.35 * H) continue; const q = this.passt(H, { x, y, z }); if (q.ok) return { x: q.x, y, z: q.z, weit: Math.hypot(q.x - P.x, q.z - P.z) }; } return null;
  }

  frame(dt) {
    if (!neu.mass) { if (this.jetzt !== 1) { this.jetzt = 1; this._gib(); } return; } const P = this.app.player; if (!P.spawned || !this.app.world.active) return;
    if ((this._pruefT -= dt) < 0) { this._pruefT = 0.2; this._ortsmass(); if (Math.abs(this.jetzt - 1) < 0.03 && P.mode === 'walk' && P.wasser === undefined && !(P.duck > 0.02)) this.sicher = { x: P.pos.x, y: P.pos.y, z: P.pos.z }; }
    const z = this.ziel, war = this.jetzt; if (Math.abs(z / war - 1) < 0.0015) { if (z !== war) { this.jetzt = z; this._gib(); } this.wartet = 0; return; } if (P.sitz) return;
    // Rund eine Sekunde für das Doppelte, große Sprünge etwas zügiger, am Ende weich
    const l = Math.log(z / war), v = klemm(Math.abs(l) * 2.2, 0.12, 2.6) * dt, n = war * Math.exp(Math.sign(l) * Math.min(Math.abs(l), v));
    if (n > war) { const r = this.passt(this.normal * n); if (!r.ok) { this.wartet += dt; if (this.wartet > 0.35 && !this._gesagt) this._keinPlatz(r.grund); return; } P.pos.x = r.x; P.pos.z = r.z; }
    this.wartet = 0; this.jetzt = n; this._gib();
  }
  _gib() { const A = this.app.avatars; A.faktor = this.jetzt; A.mass(); }
  _keinPlatz(grund) {
    this._gesagt = 1; this.zaehler.abgelehnt++; const H = this.normal * this.ziel, ort = this.freierOrt(H); bus.emit('groesse:eng', { grund, H }); this.frei = this.jetzt / (this.sperre ? 1 : this.ort); this._merke(); const text = `${grund === 'niedrig' ? 'Die Decke ist hier zu niedrig' : 'Hier ist es zu eng'} für ${inWorten(H)}. Du bleibst bei ${inWorten(this.hoehe)}.`;
    import('../ui/feedback.js').then((m) => m.toast(text, 9000, ort ? { label: `Freie Stelle, ${Math.max(1, Math.round(ort.weit))} m`, run: () => { this._hin(ort); this.setze(H, 'regler'); } } : null)).catch(() => {});
  }

  // ───────────────────────────────────────────────────── Häuser in fremdem Maß ──
  /** Für wen ist dieses Haus gebaut? Gemessen an seinen Türen. 1: für Menschen */
  static hausmass(fest) {
    if (fest.mass !== undefined) return fest.mass; let best = null; for (const f of fest) { if ((f.t !== 'w' && f.t !== 'r') || !f.L) continue; for (const o of f.L) { const breit = f.t === 'w' ? 2 * o[1] : 2 * o[1] * f.r, hoch = o[3] - o[2]; if (Math.abs(o[2]) > 0.15 * hoch || hoch < 0.03 || breit < 0.22 * hoch || breit > 1.6 * hoch) continue; if (!best || hoch < best) best = hoch; } } const m = best ? best / TUER : 1; Object.defineProperty(fest, 'mass', { value: m > 0.66 && m < 1.6 ? 1 : m, configurable: true, enumerable: false }); return fest.mass;
  }
  _ortsmass() {
    const S = this.app.genesis?.spiel, B = S?.bauh; if (!B || !this.auto || this.sperre || this.frei !== 1 || !this.app.world.own || S.unten) { this.ort = 1; this.haus = null; return; } const P = this.app.player.pos, w = B._welt(); let best = null, bd = 1e9;
    for (const [i, R] of B.R) { if (!R.fest) continue; const b = R._b?.i === i ? R._b : B.s.L.find((q) => q.i === i); if (!b || b.w !== w || b.f < 1) continue; const m = Groesse.hausmass(R.fest); if (m === 1) continue; const da = Math.hypot(b.x - P.x, b.z - P.z) - (R.radius || b.R), hier = this.haus === i, naeher = hier ? 3.6 * Math.max(0.5, m) : 1.3 * Math.max(0.5, m); if (Math.abs(P.y - b.y) > (R.radius || b.R) * 1.5 + 4) continue; if (da < naeher && da < bd) { bd = da; best = [i, m]; } }
    if (best) { this._raus = 0; if (this.haus !== best[0]) { this.haus = best[0]; this.ort = klemm(best[1], 0.03, 20); this._gesagt = 0; this.zaehler.gewechselt++; bus.emit('groesse:ort', { mass: this.ort }); } } else if (this.haus !== null && this.haus !== undefined && (this._raus += 0.2) > 0.6) { this.haus = null; this.ort = 1; this._gesagt = 0; this.zaehler.gewechselt++; bus.emit('groesse:ort', { mass: 1 }); }
  }

  // ───────────────────────────────────────────────────────────────────── Stimme ──
  /** a: { m: Meter } | { mal: Faktor } | { sperre: true | false } | { zurueck: true } @returns {string} Antwort */
  stimme(a) {
    if (a.sperre !== undefined) { this.setzeSperre(a.sperre); return a.sperre ? `Gut, du bleibst bei ${inWorten(this.hoehe)}, egal wo du hineingehst.` : 'Gut, deine Größe darf sich wieder an Häuser anpassen.'; } if (a.zurueck) { const r = this.zurueck(); return !r.ok ? 'Hier ist kein Platz für deine eigene Größe, und in der Nähe finde ich keinen.' : r.versetzt ? 'Du hast wieder deine eigene Größe. Hier war es zu eng, darum stehst du jetzt an der letzten freien Stelle.' : `Du hast wieder deine eigene Größe, ${inWorten(this.normal)}.`; }
    const H = a.m ?? this.hoehe * (a.mal || 1), r = this.setze(H, 'stimme'); return r.ok || r.hoehe < this.hoehe ? `Du wirst ${inWorten(r.hoehe)} groß.` : `Für ${inWorten(r.hoehe)} ist es hier zu eng. Du wächst, so weit es geht.`;
  }
}

const WIE = { ameise: 0.02, kaefer: 0.03, maus: 0.07, finger: 0.08, daumen: 0.06, hand: 0.18, katze: 0.3, hase: 0.35, puppe: 0.4, kniehoch: 0.5, hund: 0.6, zwerg: 0.9, kind: 1.15, mensch: MENSCH, pferd: 2.3, baer: 2.6, elefant: 3.4, giraffe: 5.3, haus: 9, baum: 12, riese: 8, leuchtturm: 30, turm: 28 }, ZAHL = { ein: 1, eins: 1, einen: 1, zwei: 2, drei: 3, vier: 4, fuenf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, zwanzig: 20, dreissig: 30, vierzig: 40, fuenfzig: 50, hundert: 100, halben: 0.5 };
/** Liest einen Größenwunsch aus einem Satz (klein, ohne Umlaute). @returns {object|null} für stimme() */
export function groessenwunsch(s) {
  if (/\b(groesse|grosse) (sperren|festhalten|behalten|fest)\b|\bsperr\w* (meine |die )?groesse\b|\bbleib\w* (immer )?so (gross|klein)\b|\block (my |the )?size\b/.test(s)) return { sperre: true }; if (/\b(groesse) (freigeben|entsperren|loesen)\b|\b(entsperr\w*|gib) (meine |die )?groesse( frei)?\b|\bunlock (my |the )?size\b/.test(s)) return { sperre: false };
  if (/\b(normale?|eigene|richtige) groesse\b|\bwieder (normal|menschengross|so gross wie (immer|vorher|frueher))\b|\b(normal|my own) size\b/.test(s)) return { zurueck: true }; if (!/\b(ich|mich|mir|me|i|my)\b/.test(s)) return null;
  const m = /\b(\d+(?:[.,]\d+)?|[a-z]+) ?(millimeter|mm|zentimeter|cm|meter|m|centimet\w+|met\w+)\b(?: (gross|hoch|klein|lang|tall|high))?/.exec(s); if (m && (m[3] || /\b(mach|werd\w*|schrumpf\w*|wachs\w*|make|shrink|grow|groesse)\b/.test(s))) { const z = Number(m[1].replace(',', '.')) || ZAHL[m[1]]; if (z) return { m: z * (/^(mm|milli)/.test(m[2]) ? 0.001 : /^(cm|z|cent)/.test(m[2]) ? 0.01 : 1) }; }
  if (/\bdoppelt so gross\b|\btwice\b/.test(s)) return { mal: 2 }; if (/\bhalb so gross\b|\bhalf (the|my) size\b/.test(s)) return { mal: 0.5 }; const f = /\b(\d+|[a-z]+) ?mal so (gross|klein)\b/.exec(s); if (f) { const z = Number(f[1]) || ZAHL[f[1]]; if (z) return { mal: f[2] === 'gross' ? z : 1 / z }; }
  const w = /\bso (?:gross|klein|winzig|riesig|hoch) (?:sein )?wie (?:ein(?:e|en|er)? |der |die |das )?([a-z]+)/.exec(s); if (w) for (const k of [w[1], w[1].replace(/(en|e|n|s)$/, '')]) if (WIE[k]) return { m: WIE[k] }; return null;
}
