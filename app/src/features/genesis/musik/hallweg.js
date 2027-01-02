// Wie ein Raum antwortet, während man von einem in den nächsten geht.

import { BAURAEUME, BAUKLANG, UNTERRAEUME } from './raeume.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), RAUM = { ...UNTERRAEUME, ...BAURAEUME };

/** Der Raum: zwei Faltungen, zwischen denen weich gewechselt wird. Nie öfter als alle anderthalb Sekunden, sonst knackt es */
export class Hallweg {
  constructor(c, ziel, bank) { this.c = c; this.bank = bank; this.ein = c.createGain(); this.jetzt = null; this.soll = null; this.t = -9; this.k = 0; this.S = [0, 1].map(() => { const f = c.createConvolver(), v = c.createGain(), g = c.createGain(); f.normalize = false; v.gain.value = 0; g.gain.value = 0; this.ein.connect(v); v.connect(f); f.connect(g); g.connect(ziel); return { f, v, g }; }); }
  setz(art, gross = 1) { const q = Math.round(klemm(gross, 0.6, 1.8) * 4) / 4; this.soll = `${art}|${q}`; this.art = art; this.gross = q; }
  schau() {
    if (this.soll === this.jetzt || this.laedt || this.c.currentTime - this.t < 1.5 || !this.soll) return; const soll = this.soll; this.laedt = true; this.bank.raum(this.art, this.gross).then((b) => { this.laedt = false; if (!b || this.zu) return; const t = this.c.currentTime, alt = this.S[this.k], neu = this.S[(this.k = 1 - this.k)], R0 = RAUM[soll.split('|')[0]] || RAUM.stollen; neu.f.buffer = b; neu.v.gain.setTargetAtTime(1, t, 0.05); neu.g.gain.setTargetAtTime(R0.nass, t, this.jetzt ? 0.32 : 0.02); alt.v.gain.setTargetAtTime(0, t, 0.12); alt.g.gain.setTargetAtTime(0, t, 0.42); this.jetzt = soll; this.t = t; this.raum = R0; }, () => { this.laedt = false; });
  }
  ende() { this.zu = true; for (const s of this.S) { for (const x of [s.f, s.v, s.g]) try { x.disconnect(); } catch { /* schon weg */ } try { s.f.buffer = null; } catch { /* gleich */ } } try { this.ein.disconnect(); } catch { /* schon weg */ } }
}

/** Leiht sich den Hall der App: Steht man in einem Bauwerk, antwortet alles – Schritte, Stimmen, Musik – so, wie dieses Haus es tut. Draußen bekommt die App ihn zurück */
export class Raumhall {
  constructor(scape, bank) { this.s = scape; this.bank = bank; this.h = null; scape.raumhall = this; }
  /** was: Bauwerk (kirche, burg, haus …) oder ein Raum aus raeume.js; null: man ist draußen. Darf jedes Bild gerufen werden. @returns {boolean} antwortet jetzt dieser Raum? */
  setz(was, gross = 1) {
    const H = this.s.reverb, art = RAUM[was] ? was : BAUKLANG[was]; if (!art) { this.gib(); return false; } if (!H?.input || !H.slots || (!this.h && !H.ok)) return false; if (!this.h) { const c = this.s.ctx; this.h = new Hallweg(c, this.s.master, this.bank); try { H.input.disconnect(); } catch { /* war nicht verbunden */ } for (const s of H.slots) { s.linked = false; s.g.gain.setTargetAtTime(0, c.currentTime, 0.25); } H.ok = false; H.input.connect(this.h.ein); } this.h.setz(art, gross); this.h.schau(); return true;
  }
  gib() { const h = this.h, H = this.s.reverb; if (!h) return; this.h = null; try { H.input.disconnect(); } catch { /* war nicht verbunden */ } H.ok = true; H.kind = null; for (const s of h.S) s.g.gain.setTargetAtTime(0, this.s.ctx.currentTime, 0.5); h.zu = true; setTimeout(() => h.ende(), 3000); }
}
