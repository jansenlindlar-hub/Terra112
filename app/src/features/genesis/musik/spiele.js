// Spielt ein Stück in Echtzeit. Geplant wird immer nur gut eine Sekunde voraus, ein paar Noten auf einmal; die Töne selbst
// sind schon gerechnet (werkbank.js). Je Note entstehen zwei Knoten, je Stimme drei, dazu ein Raum. Mehr als 24 Töne klingen
// nie zugleich (satz.js: begrenzeStimmen).

import { klemm } from './dsp.js';
import { haelt } from './instrumente.js';
import { staerke } from './rechne.js';

const VORAUS = 1.3, TAKT = 90, HOECHSTENS = 14;                                              // Sekunden voraus, Millisekunden zwischen zwei Blicken, Noten je Blick
export class Ablauf {
  constructor(ctx, ziel, g, { bank, ab = 0, leise = 1, ein = 1.6, wann = 0, nur = null }) {
    this.c = ctx; this.g = g; this.bank = bank; this.v = leise; this.k = []; this.j = 0; this.zu = false; this.lebt = new Map(); this.start = null; this.ab = ab; this.nur = nur; const mk = (x) => { this.k.push(x); return x; }, c = ctx;
    this.aus = mk(c.createGain()); this.aus.gain.value = 0; this.aus.connect(ziel); this.pg = mk(c.createGain()); this.pg.gain.value = 10 ** ((g.pg ?? 6) / 20); const lo = mk(c.createBiquadFilter()), hi = mk(c.createBiquadFilter()); lo.type = 'lowshelf'; lo.frequency.value = 210; lo.gain.value = g.eq?.[0] || 0; hi.type = 'highshelf'; hi.frequency.value = 2400; hi.gain.value = g.eq?.[1] || 0; this.summe = mk(c.createGain()); this.summe.connect(lo); lo.connect(hi); hi.connect(this.pg); this.pg.connect(this.aus);
    this.hall = mk(c.createConvolver()); this.hall.normalize = false; this.hall.connect(this.summe); this.fertig = new Promise((r) => { this._fertig = r; }); this.bereit = this._bereite(ein, wann).catch((e) => { console.info('[musik]', e?.message || e); this.halt(0.1); });
  }
  async _bereite(ein, wann) {
    const c = this.c, g = this.g, [P, ir] = await Promise.all([this.bank.noten(g), this.bank.raum(g.ra?.[0] || 'saal')]); if (this.zu || !P) return; this.P = P; this.n = P.F.length / 6; if (ir) this.hall.buffer = ir; this.S = P.spuren.map((s) => { const a = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null, w = c.createGain(); a.gain.value = 0; let o = a; if (p) { p.pan.value = klemm(s.b, -1, 1); a.connect(p); o = p; } o.connect(this.summe); w.gain.value = s.n * (g.ra?.[1] ?? 0.25); o.connect(w); w.connect(this.hall); this.k.push(a, w); if (p) this.k.push(p); return { a, K: s.kurve || [[0, 1]], j: 0 }; });
    const F = P.F, nah = [], spaeter = [], da = new Set(); for (let i = 0; i < this.n; i++) { const t = F[i * 6], s = P.spuren[F[i * 6 + 4]], m = F[i * 6 + 2], k = `${F[i * 6 + 4]}|${m}`; if (da.has(k) || t < this.ab - 8) continue; da.add(k); (t < this.ab + 14 ? nah : spaeter).push([s.i, s.p, m]); } await Promise.all(nah.map((q) => this.bank.ton(...q))); if (this.zu) return; this.spaeter = spaeter;
    this.start = Math.max(c.currentTime + 0.12, wann) - this.ab; while (this.j < this.n && F[this.j * 6] < this.ab) this.j++; for (const s of this.S) { while (s.j < s.K.length - 1 && s.K[s.j + 1][0] <= this.ab) s.j++; s.a.gain.setValueAtTime(s.K[s.j][1], c.currentTime); s.j++; } const t = c.currentTime; this.aus.gain.setValueAtTime(0, t); this.aus.gain.linearRampToValueAtTime(this.v, this.start + this.ab + ein); this.laeuft = true; this._blick();
  }
  /** Wo im Stück sind wir (s)? */
  get t() { return this.start === null ? 0 : this.c.currentTime - this.start; }
  get dauer() { return this.P?.dauer || 0; }
  _blick() {
    if (this.zu) return; const c = this.c, F = this.P.F, bis = this.t + VORAUS, jetzt = c.currentTime; if (this.spaeter.length && !(this._b = ((this._b || 0) + 1) % 2)) this.bank.ton(...this.spaeter.shift());
    for (const s of this.S) while (s.j < s.K.length && (s.K[s.j - 1]?.[0] ?? -1) < bis) { const [x, f] = s.K[s.j++]; /* den nächsten Punkt immer schon wissen, ehe der vorige erreicht ist: sonst springt der Regler */ s.a.gain.linearRampToValueAtTime(f, Math.max(jetzt, this.start + x)); } let n = 0; while (this.j < this.n && F[this.j * 6] < bis && n < HOECHSTENS) { this._note(this.j++); n++; }
    if (this.j >= this.n && this.t > this.dauer + 3.5) { this._ab(); return; } this.uhr = setTimeout(() => this._blick(), n >= HOECHSTENS ? 24 : TAKT);
  }
  _note(k) {
    const F = this.P.F, c = this.c, a = F[k * 6], d = F[k * 6 + 1], m = F[k * 6 + 2], v = F[k * 6 + 3], si = F[k * 6 + 4], ende = F[k * 6 + 5], s = this.P.spuren[si]; if (this.nur && !this.nur.has(s.rolle)) return; const G = this.bank.da(s.i, s.p, m), t0 = this.start + a; if (!G) { this.bank.ton(s.i, s.p, m); return; } const jetzt = c.currentTime; if (t0 < jetzt - 0.25) return; const t = Math.max(t0, jetzt + 0.004), q = c.createBufferSource(), h = c.createGain(), l = staerke(v, s.l) * (G.stereo ? 1 : 1.18), halt = haelt(s.i); q.buffer = G.b; q.playbackRate.value = s.i === 'trommel' ? 1 : (440 * 2 ** ((m - 69) / 12)) / G.f; let e = t0 + (halt || G.los < 3 ? d : 60);
    if (halt) { q.loop = true; q.loopStart = G.a; q.loopEnd = G.e; } const x = h.gain; x.setValueAtTime(0, t); if (halt && d > 0.7) { x.linearRampToValueAtTime(l * 0.78, t + 0.004); x.linearRampToValueAtTime(l, t0 + d * 0.4); x.linearRampToValueAtTime(l * 0.76, t0 + d); } else x.linearRampToValueAtTime(l, t + 0.003); const zk = Math.max(0.004, G.los / 3.2); let still = 60; if (this.start + ende < e) { e = Math.max(t + 0.02, this.start + ende); x.setTargetAtTime(0, e, 0.012); still = 0.09; } else if (halt || G.los < 3) { x.setTargetAtTime(0, e, zk); still = zk * 6; }
    q.connect(h); h.connect(this.S[si].a); q.start(t); q.stop(Math.min(e + still, t + (halt ? 1e4 : G.b.duration / q.playbackRate.value + 0.05))); this.lebt.set(q, h); q.onended = () => { this.lebt.delete(q); q.disconnect(); h.disconnect(); };
  }
  /** Lautstärke weich ändern */
  laut(v, zeit = 1.2) { this.v = v; if (this.zu || !this.laeuft) return; const x = this.aus.gain, t = this.c.currentTime; x.cancelScheduledValues(t); x.setValueAtTime(x.value, t); x.linearRampToValueAtTime(v, t + zeit); }
  /** Ausblenden und aufräumen */
  halt(zeit = 2.5) { if (this.zu) return this.fertig; const x = this.aus.gain, t = this.c.currentTime; x.cancelScheduledValues(t); x.setValueAtTime(x.value, t); x.linearRampToValueAtTime(0, t + zeit); this.geht = true; clearTimeout(this.haltUhr); this.haltUhr = setTimeout(() => this._ab(), zeit * 1000 + 60); return this.fertig; }
  _ab() { if (this.zu) return; this.zu = true; clearTimeout(this.uhr); clearTimeout(this.haltUhr); for (const [q, h] of this.lebt) { q.onended = null; try { q.stop(); } catch { /* lief nie */ } q.disconnect(); h.disconnect(); } this.lebt.clear(); for (const x of this.k) try { x.disconnect(); } catch { /* schon weg */ } this._fertig(true); }
}
/** Spielt ein Stück. @param {object} o { bank: Werkbank, ab: Sekunde, leise: Lautstärke 0…1, ein: Einblenden (s), nur: Set der Rollen, die mitspielen, oder null } @returns {Ablauf} halt(), laut(), t, fertig */
export const spiele = (ctx, ziel, g, o) => new Ablauf(ctx, ziel, g, o);
