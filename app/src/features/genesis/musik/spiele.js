// Die Bühne: Hier wird aus einer Partitur (satz.js) Klang. Jede Stimme sitzt an ihrem Platz, hat ihren Abstand zum Hörer und einen
// Dämpfer, der sich mit der Kraft öffnet – leise gespielt klingt ein Orchester nicht nur leiser, sondern dunkler.
//
// Gesungen klingt eine Melodie, wenn ihre Töne nicht einzeln angesetzt werden. Gebundene Töne beginnen darum mitten im Klang der Aufnahme,
// rutschen ein kleines Stück aus dem vorigen herüber und lösen ihn in einer Zehntelsekunde ab.
//
// Ablauf spielt in Echtzeit und plant immer nur gut eine Sekunde voraus. mischung() rechnet dieselbe Partitur mit denselben Knoten in einen
// Puffer: für kurze Zeichen, für das Geläut am Bau, für Hörproben. Nie klingen mehr Töne zugleich, als der Satz erlaubt (satz.js: STIMMEN).

import { klemm, staerke } from './dsp.js';
import { daempft, haelt, loeschen, tiefe } from './instrumente.js';

const VORAUS = 1.3, TAKT = 90, HOECHSTENS = 14, BINDEN = 0.1;                                // Sekunden voraus, Millisekunden zwischen zwei Blicken, Noten je Blick, Überblenden beim Binden (s)
/** Felder einer Note in P.F: Beginn, Dauer (s), Tonhöhe, Stärke, Spur, spätestes Ende (s), Merkmale, Schritt vom vorigen Ton (Halbtöne) */
export const FELD = 8, VON = 1, NACH = 2;                                                    // Merkmale: aus dem vorigen gebunden, in den nächsten gebunden
/** Wie weit der Dämpfer offen steht (Hz). h: Helligkeit 0…1, f: Kraft als Faktor */
const offen = (h, f) => klemm(700 * 2 ** (4.2 * h + 2 * Math.log10(Math.max(0.05, f)) * 1.6), 300, 16000);

export class Buehne {
  /** @param {BaseAudioContext} c @param {AudioNode} ziel @param {object} P { spuren, F } @param {object} o { bank, nass: Hallanteil, eq: [dB unten, dB oben], pg: dB gesamt, nur: Set der Rollen oder null } */
  constructor(c, ziel, P, { bank, nass = 0.25, eq = null, pg = 0, nur = null }) {
    this.c = c; this.P = P; this.F = P.F; this.n = P.F.length / FELD; this.bank = bank; this.k = []; this.lebt = new Map(); this.start = 0; this.wdh = new Map(); const mk = (x) => { this.k.push(x); return x; };
    this.aus = mk(c.createGain()); this.aus.gain.value = 10 ** (pg / 20); this.aus.connect(ziel); this.summe = mk(c.createGain()); const lo = mk(c.createBiquadFilter()), hi = mk(c.createBiquadFilter()); lo.type = 'lowshelf'; lo.frequency.value = 210; lo.gain.value = eq?.[0] || 0; hi.type = 'highshelf'; hi.frequency.value = 2400; hi.gain.value = eq?.[1] || 0; this.summe.connect(lo); lo.connect(hi); hi.connect(this.aus);
    this.hall = mk(c.createConvolver()); this.hall.normalize = false; this.hall.connect(this.summe);
    this.S = P.spuren.map((s) => { const tor = mk(c.createGain()), a = mk(c.createGain()), f = mk(c.createBiquadFilter()), p = c.createStereoPanner ? mk(c.createStereoPanner()) : null, w = mk(c.createGain()); tor.gain.value = !nur || nur.has(s.rolle) ? 1 : 0; f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = offen(s.h ?? 0.6, 1); a.gain.value = 0; a.connect(f); f.connect(tor); let o = tor; if (p) { p.pan.value = klemm(s.b, -1, 1); tor.connect(p); o = p; } o.connect(this.summe); w.gain.value = s.n * nass * tiefe(s.i); o.connect(w); w.connect(this.hall); return { a, f, tor, rolle: s.rolle, h: s.h ?? 0.6, K: s.kurve?.length ? s.kurve : [[0, 1]], j: 0 }; });
  }
  /** Welche Rollen man hört; die anderen verklingen */
  nur(R, zeit = 1.2) { for (const s of this.S) s.tor.gain.setTargetAtTime(!R || R.has(s.rolle) ? 1 : 0, this.c.currentTime, zeit / 3); }
  /** Alle verschiedenen Töne zwischen zwei Zeitpunkten: [[Instrument, Tonhöhe]…] */
  toene(ab = 0, bis = 1e9) { const da = new Set(), L = []; for (let i = 0; i < this.n; i++) { const t = this.F[i * FELD]; if (t < ab || t >= bis) continue; const s = this.F[i * FELD + 4], m = this.F[i * FELD + 2], k = `${s}|${m}`; if (!da.has(k)) { da.add(k); L.push([this.P.spuren[s].i, m]); } } return L; }
  /** Stellt alle Regler auf den Stand bei ab (s) und merkt sich, wann es losgeht */
  beginne(start, ab = 0) { this.start = start - ab; const t = this.c.currentTime; for (const s of this.S) { while (s.j < s.K.length - 1 && s.K[s.j + 1][0] <= ab) s.j++; const f = s.K[s.j][1]; s.a.gain.setValueAtTime(f, t); s.f.frequency.setValueAtTime(offen(s.h, f), t); s.j++; } }
  /** Regler bis zur Zeit bis (s im Stück) vorausplanen. Der nächste Punkt muss bekannt sein, ehe der vorige erreicht ist: Sonst springt der Regler */
  kurven(bis) { const jetzt = this.c.currentTime; for (const s of this.S) while (s.j < s.K.length && (s.K[s.j - 1]?.[0] ?? -1) < bis) { const [x, f] = s.K[s.j++], t = Math.max(jetzt, this.start + x); s.a.gain.linearRampToValueAtTime(f, t); s.f.frequency.linearRampToValueAtTime(offen(s.h, f), t); } }
  /** Spielt Note k. @returns {boolean} lag der Ton bereit? */
  note(k) {
    const F = this.F, o = k * FELD, c = this.c, a = F[o], d = F[o + 1], m = F[o + 2], v = F[o + 3], si = F[o + 4], ende = F[o + 5], mk = F[o + 6], s = this.P.spuren[si], S = this.S[si], z = `${si}|${m}`, nr = this.wdh.get(z) || 0, G = this.bank.da(s.i, m, nr); if (!G) return false; this.wdh.set(z, nr + 1);
    const jetzt = c.currentTime, t0 = this.start + a; if (t0 < jetzt - 0.25) return true; const halt = haelt(s.i) && G.e > 0, bind = halt && mk & VON, t = Math.max(t0 - (bind ? BINDEN * 0.4 : 0), jetzt + 0.004), q = c.createBufferSource(), h = c.createGain(), x = h.gain, l = staerke(v, s.l) * G.v * (G.stereo ? 1 : 1.18), r = s.i === 'trommel' ? 1 : (440 * 2 ** ((m - 69) / 12)) / G.f, los = loeschen(s.i); q.buffer = G.b; q.playbackRate.setValueAtTime(r, t);
    if (bind && F[o + 7]) { q.playbackRate.setValueAtTime(r * 2 ** (-klemm(F[o + 7], -5, 5) * 0.24 / 12), t); q.playbackRate.linearRampToValueAtTime(r, t + BINDEN * 1.1); }
    if (halt) { q.loop = true; q.loopStart = G.a; q.loopEnd = G.e; } let e = t0 + (halt || daempft(s.i) ? d : 60), nach = 60; const an = bind ? BINDEN : halt ? s.an || 0.012 : 0.003; x.setValueAtTime(0, t); if (halt && d > 0.7) { x.linearRampToValueAtTime(l * (bind ? 0.86 : 0.8), t + an); if (d > an * 2.6) x.linearRampToValueAtTime(l, t0 + d * 0.45); x.linearRampToValueAtTime(l * (mk & NACH ? 0.84 : 0.72), t0 + d); } else x.linearRampToValueAtTime(l, t + an);
    if (this.start + ende < e - 0.01) { e = Math.max(t + 0.02, this.start + ende); x.setTargetAtTime(0, e, 0.03); nach = 0.2; } else if (e < t0 + 59) { const zk = mk & NACH ? BINDEN * 0.42 : los; x.setTargetAtTime(0, e, zk); nach = zk * 6; }
    q.connect(h); h.connect(S.a); q.start(t, G.von + (bind ? Math.min(0.28, G.a * 0.4) : 0)); q.stop(Math.min(e + nach, t + (halt ? 1e4 : (G.b.duration - G.von) / r + 0.05))); this.lebt.set(q, h); q.onended = () => { this.lebt.delete(q); q.disconnect(); h.disconnect(); }; return true;
  }
  ab() { for (const [q, h] of this.lebt) { q.onended = null; try { q.stop(); } catch { /* lief nie */ } q.disconnect(); h.disconnect(); } this.lebt.clear(); for (const x of this.k) try { x.disconnect(); } catch { /* schon weg */ } }
}

export class Ablauf {
  /** @param {object} g Erbgut (erbgut.js) @param {object} o { bank, ab: Sekunde, leise: Lautstärke 0…1, ein: Einblenden (s), wann: frühestens (Uhr des Kontexts), nur: Set der Rollen, die mitspielen, oder null } */
  constructor(ctx, ziel, g, { bank, ab = 0, leise = 1, ein = 1.6, wann = 0, nur = null }) {
    this.c = ctx; this.g = g; this.bank = bank; this.v = leise; this.zu = false; this.start = null; this.ab = ab; this._nur = nur; this.aus = ctx.createGain(); this.aus.gain.value = 0; this.aus.connect(ziel); this.fertig = new Promise((r) => { this._fertig = r; }); this.bereit = this._bereite(ein, wann).catch((e) => { console.info('[musik]', e?.message || e); this.halt(0.1); });
  }
  async _bereite(ein, wann) {
    const c = this.c, g = this.g, [P, ir] = await Promise.all([this.bank.noten(g), this.bank.raum(g.ra?.[0] || 'saal')]); if (this.zu || !P) return; this.P = P; this.j = 0; const B = (this.B = new Buehne(c, this.aus, P, { bank: this.bank, nass: g.ra?.[1] ?? 0.25, eq: g.eq, pg: g.pg ?? 0, nur: this._nur })); if (ir) B.hall.buffer = ir;
    const nah = B.toene(this.ab - 8, this.ab + 14), da = new Set(nah.map(String)); this.spaeter = B.toene(this.ab + 14).filter((q) => !da.has(String(q))); await this.bank.toene(nah); if (this.zu) { B.ab(); return; }
    while (this.j < B.n && P.F[this.j * FELD] < this.ab) this.j++; const t = c.currentTime, los = Math.max(t + 0.12, wann); B.beginne(los, this.ab); this.start = B.start; this.aus.gain.setValueAtTime(0, t); this.aus.gain.setValueAtTime(0, los); this.aus.gain.linearRampToValueAtTime(this.v, los + ein); this.laeuft = true; this._blick();
  }
  /** Wo im Stück sind wir (s)? */
  get t() { return this.start === null ? 0 : this.c.currentTime - this.start; }
  get dauer() { return this.P?.dauer || 0; }
  get nur() { return this._nur; } set nur(R) { if (R === this._nur) return; this._nur = R; this.B?.nur(R); }
  /** Was gerade gilt: Grundton und Töne des Akkords (0…11), für Zeichen, die dazu passen sollen */
  get akkord() { const t = this.t; return this.P?.akkorde.find((A) => t >= A.t && t < A.e) || null; }
  _blick() {
    if (this.zu) return; const B = this.B, bis = this.t + VORAUS; if (this.spaeter.length && !(this._b = ((this._b || 0) + 1) % 2)) this.bank.ton(...this.spaeter.shift()); B.kurven(bis); let n = 0; while (this.j < B.n && B.F[this.j * FELD] < bis && n < HOECHSTENS) { if (!B.note(this.j)) this.bank.ton(this.P.spuren[B.F[this.j * FELD + 4]].i, B.F[this.j * FELD + 2]); this.j++; n++; }
    if (this.j >= B.n && this.t > this.dauer + 5) { this._ab(); return; } this.uhr = setTimeout(() => this._blick(), n >= HOECHSTENS ? 24 : TAKT);
  }
  /** Lautstärke weich ändern */
  laut(v, zeit = 1.2) { this.v = v; if (this.zu || !this.laeuft || this.geht) return; const x = this.aus.gain, t = this.c.currentTime; x.cancelScheduledValues(t); x.setValueAtTime(x.value, t); x.linearRampToValueAtTime(v, t + zeit); }
  /** Ausblenden und aufräumen */
  halt(zeit = 2.5) { if (this.zu) return this.fertig; const x = this.aus.gain, t = this.c.currentTime; x.cancelScheduledValues(t); x.setValueAtTime(x.value, t); x.linearRampToValueAtTime(0, t + zeit); this.geht = true; clearTimeout(this.haltUhr); this.haltUhr = setTimeout(() => this._ab(), zeit * 1000 + 60); return this.fertig; }
  _ab() { if (this.zu) return; this.zu = true; clearTimeout(this.uhr); clearTimeout(this.haltUhr); this.B?.ab(); try { this.aus.disconnect(); } catch { /* schon weg */ } this._fertig(true); }
}
/** Spielt ein Stück. @returns {Ablauf} halt(), laut(), t, fertig */
export const spiele = (ctx, ziel, g, o) => new Ablauf(ctx, ziel, g, o);

/**
 * Rechnet eine Partitur in einen Puffer, so schnell das Gerät kann (nicht im Hauptfaden). @param {Werkbank} bank @param {object} P { dauer, spuren, F }
 * @param {object} o { raum, nass, sr, pg: dB, nach: Ausklang (s) } @returns {Promise<AudioBuffer|null>} null, wo es keinen stillen Kontext gibt
 */
export async function mischung(bank, P, { raum = 'saal', nass = 0.3, sr = 32000, pg = 0, nach = 3 } = {}) {
  if (typeof OfflineAudioContext === 'undefined') return null; const c = new OfflineAudioContext(2, Math.ceil((P.dauer + nach) * sr), sr), aus = c.createGain(); aus.connect(c.destination); const B = new Buehne(c, aus, P, { bank, nass, pg }), [ir] = await Promise.all([bank.raum(raum, 1, sr), bank.toene(B.toene())]); if (ir) B.hall.buffer = ir;
  B.beginne(0); B.kurven(P.dauer + nach); for (let k = 0; k < B.n; k++) B.note(k); const e = P.dauer + nach; aus.gain.setValueAtTime(1, Math.max(0, e - 0.6)); aus.gain.linearRampToValueAtTime(0, e); return c.startRendering();
}
