// Die Kapelle: spielt immer nur ein Stück, blendet weich in das nächste und weiß, wann sie zu schweigen hat.
//
// Drei Regler liegen übereinander: wie laut Musik überhaupt sein soll (laut), wie nah man dem Ort ist, der sie spielt (nah),
// und ob gerade jemand spricht oder etwas anderes wichtiger ist (senke). Dahinter ein sanfter Dämpfer: Die Aufnahmen liegen mit 24 und 32 kHz
// im Speicher, und was beim Umspielen über 13 kHz entsteht, ist kein Klang mehr.

import { Ablauf } from './spiele.js';

export class Kapelle {
  /** @param {object} o { ctx, ziel: AudioNode, bank: Werkbank } */
  constructor({ ctx, ziel, bank }) { this.c = ctx; this.bank = bank; this.aus = ctx.createGain(); this.aus.gain.value = 0.5; this.weg = ctx.createBiquadFilter(); this.weg.type = 'lowpass'; this.weg.frequency.value = 13000; this.weg.Q.value = 0.5; this.aus.connect(this.weg); this.weg.connect(ziel); this.v = 0.5; this.n = 1; this.s = 1; this.jetzt = null; this.stueck = null; this.alt = new Set(); }
  get spielt() { return this.jetzt && !this.jetzt.zu ? this.stueck : null; }
  get rest() { return this.jetzt?.P ? Math.max(0, this.jetzt.dauer - this.jetzt.t) : 0; }
  /** Beginnt ein Stück. o: { grund: Grundton 0…11 der Welt, ein: Einblenden (s), nur: Rollen, ueber: Ausblenden des vorigen (s), trieb: { eile, hoch, fein }, land: auf Reisen, was man schon sieht } @returns {Ablauf} */
  spiele(s, { grund = null, ein = 2.5, nur = null, ueber = 4, trieb = null, land = null } = {}) { this.halt(ueber); const g = grund === null ? s.g : { ...s.g, g: ((grund % 12) + 12) % 12 }, A = (this.jetzt = new Ablauf(this.c, this.aus, g, { bank: this.bank, ein, nur, trieb, land })); this.stueck = s; A.fertig.then(() => { this.alt.delete(A); if (this.jetzt === A) { this.jetzt = null; this.stueck = null; } }); return A; }
  halt(zeit = 4) { const A = this.jetzt; if (!A) return; this.jetzt = null; this.stueck = null; if (!A.zu && !A.geht) { this.alt.add(A); A.halt(zeit); } }
  /** Alle Stimmen oder nur diese Rollen; die anderen verklingen, kommen später weich wieder dazu */
  nur(R) { if (this.jetzt) this.jetzt.nur = R; }
  /** Tempo und Lage des laufenden Stücks (spiele.js: treibe) */
  treibe(o) { this.jetzt?.treibe(o); }
  _stell(zeit) { const x = this.v * this.n * this.s; if (Math.abs(x - (this._x ?? -1)) < 0.004) return; this._x = x; this.aus.gain.setTargetAtTime(x, this.c.currentTime, zeit); }
  laut(v) { this.v = Math.min(1, Math.max(0, v)); this._stell(0.3); }
  nah(n) { this.n = Math.min(1, Math.max(0, n)); this._stell(0.9); }
  senke(s) { this.s = Math.min(1, Math.max(0, s)); this._stell(s < 1 ? 0.25 : 1.4); }
  ende() { this.halt(0.6); setTimeout(() => { for (const A of this.alt) A._ab(); try { this.aus.disconnect(); this.weg.disconnect(); } catch { /* schon weg */ } }, 1200); }
}
