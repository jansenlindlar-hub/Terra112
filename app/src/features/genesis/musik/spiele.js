// Die Bühne: Hier wird aus einer Partitur (satz.js) Klang. Jede Stimme sitzt an ihrem Platz, hat ihren Abstand zum Hörer und einen
// Dämpfer, der sich mit der Kraft öffnet – leise gespielt klingt ein Orchester nicht nur leiser, sondern dunkler.
//
// Gesungen klingt eine Melodie, wenn ihre Töne nicht einzeln angesetzt werden. Gebundene Töne beginnen darum mitten im Klang der Aufnahme,
// rutschen ein kleines Stück aus dem vorigen herüber und lösen ihn in einer Zehntelsekunde ab.
//
// Ablauf spielt in Echtzeit und plant immer nur gut eine Sekunde voraus. Tempo und Lage lassen sich mittendrin ändern (treibe): Das geschieht
// beim nächsten Wechsel des Akkords, und was dann noch klingt, gleitet mit. Auf Reisen wird sogar die Partitur unterwegs neu geschrieben (schreibe),
// denn sie folgt einem Land, das man erst sieht, wenn man hinkommt. mischung() rechnet dieselbe Partitur mit denselben Knoten in einen
// Puffer: für kurze Zeichen, für das Geläut am Bau, für Hörproben. Nie klingen mehr Töne zugleich, als der Satz erlaubt (satz.js: STIMMEN).

import { KLEIN } from '../../../core/geraet.js';
import { klemm, staerke } from './dsp.js';
import { daempft, haelt, loeschen, namen, offen, tiefe } from './instrumente.js';

const VORAUS = 1.3, TAKT = 90, HOECHSTENS = 14, BINDEN = 0.1, SCHREIBEN = 0.35;              // Sekunden voraus, Millisekunden zwischen zwei Blicken, Noten je Blick, Überblenden beim Binden (s), so lange darf es dauern, neu zu schreiben (s)
/** Felder einer Note in P.F: Beginn, Dauer (s), Tonhöhe, Stärke, Spur, spätestes Ende (s), Merkmale, Schritt vom vorigen Ton (Halbtöne) */
export const FELD = 8, VON = 1, NACH = 2;                                                    // Merkmale: aus dem vorigen gebunden, in den nächsten gebunden

/** Derselbe Akkord, h Halbtöne höher */
const hoeher = (A, h) => { const f = (x) => (((x + h) % 12) + 12) % 12; return h ? { ...A, grund: f(A.grund), toene: A.toene.map(f), S: A.S.map(f) } : A; };

export class Buehne {
  /** @param {BaseAudioContext} c @param {AudioNode} ziel @param {object} P { spuren, F } @param {object} o { bank, nass: Hallanteil, eq: [dB unten, dB oben], pg: dB gesamt, nur: Set der Rollen oder null } */
  constructor(c, ziel, P, { bank, nass = 0.25, eq = null, pg = 0, nur = null }) {
    this.c = c; this.P = P; this.F = P.F; this.n = P.F.length / FELD; this.bank = bank; this.nass = nass; this.R = nur; this.k = []; this.lebt = new Map(); this.start = 0; this.wdh = new Map(); this.ersatz = 0; const mk = (x) => { this.k.push(x); return x; };
    this.aus = mk(c.createGain()); this.aus.gain.value = 10 ** (pg / 20); this.aus.connect(ziel); this.summe = mk(c.createGain()); const lo = mk(c.createBiquadFilter()), hi = mk(c.createBiquadFilter()); lo.type = 'lowshelf'; lo.frequency.value = 210; lo.gain.value = eq?.[0] || 0; hi.type = 'highshelf'; hi.frequency.value = 2400; hi.gain.value = eq?.[1] || 0; this.summe.connect(lo); lo.connect(hi); hi.connect(this.aus);
    this.hall = mk(c.createConvolver()); this.hall.normalize = false; this.hall.connect(this.summe);
    this.S = P.spuren.map((s) => this._spur(s));
  }
  /** Der Weg einer Spur: Regler, Dämpfer, Tor, Seite, Hallanteil */
  _spur(s) {
    const c = this.c, mk = (x) => { this.k.push(x); return x; }, tor = mk(c.createGain()), a = mk(c.createGain()), f = mk(c.createBiquadFilter()), p = c.createStereoPanner ? mk(c.createStereoPanner()) : null, w = mk(c.createGain()); tor.gain.value = !this.R || this.R.has(s.rolle) ? 1 : 0; f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = offen(s.h ?? 0.6, 1); a.gain.value = 0; a.connect(f); f.connect(tor); let o = tor; if (p) { p.pan.value = klemm(s.b, -1, 1); tor.connect(p); o = p; }
    o.connect(this.summe); w.gain.value = s.n * this.nass * tiefe(s.i); o.connect(w); w.connect(this.hall); return { a, f, tor, rolle: s.rolle, h: s.h ?? 0.6, K: s.kurve?.length ? s.kurve : [[0, 1]], j: 0 };
  }
  /** Welche Rollen man hört; die anderen verklingen */
  nur(R, zeit = 1.2) { this.R = R; for (const s of this.S) s.tor.gain.setTargetAtTime(!R || R.has(s.rolle) ? 1 : 0, this.c.currentTime, zeit / 3); }
  /** Was liegt, atmet mit. x: 0 … 1 */
  atem(x) { for (const s of this.S) if (s.rolle === 'flaeche' && (!this.R || this.R.has(s.rolle))) s.tor.gain.setTargetAtTime(0.7 + 0.6 * x, this.c.currentTime, 0.35); }
  /**
   * Von hier an eine andere Fassung derselben Partitur (satz.js: packe mit ab). Spuren, die es schon gibt, laufen weiter; neue kommen dazu; was klingt, klingt aus.
   * k: die erste noch nicht geplante Note der alten Fassung; bis zur Naht gilt noch sie. hoch: Halbtöne, um die gerade alles höher gespielt wird
   */
  neu(P, k, hoch = 0) {
    const alt = this.P.spuren, jetzt = this.c.currentTime, wo = P.spuren.map((s) => {
      const i = alt.findIndex((q) => q.k === s.k); if (i >= 0) { const S = this.S[i], bis = S.K[S.j - 1]?.[0] ?? -1; S.K = [...S.K.slice(0, S.j), ...s.kurve.filter(([x]) => x > bis + 1e-3)]; return i; }
      const S = this._spur(s), x = jetzt - this.start; while (S.j < S.K.length - 1 && S.K[S.j + 1][0] <= x) S.j++; S.a.gain.setValueAtTime(S.K[S.j][1], jetzt); S.f.frequency.setValueAtTime(offen(S.h, S.K[S.j][1]), jetzt); S.j++; this.S.push(S); return alt.push(s) - 1;
    });
    const F = P.F; for (let o = 0; o < F.length; o += FELD) { F[o + 4] = wo[F[o + 4]]; if (hoch && !namen(alt[F[o + 4]].i)) F[o + 2] += hoch; } let e = k * FELD; const A = this.F; while (e < A.length && A[e] < P.naht) e += FELD; const rest = A.subarray(k * FELD, e), G = new Float32Array(rest.length + F.length); G.set(rest); G.set(F, rest.length);
    this.F = G; this.n = G.length / FELD; this.P = { ...P, spuren: alt, akkorde: P.akkorde.map((q) => hoeher(q, hoch)) };
  }
  /** Alle verschiedenen Töne zwischen zwei Zeitpunkten: [[Instrument, Tonhöhe]…] */
  toene(ab = 0, bis = 1e9) { const da = new Set(), L = []; for (let i = 0; i < this.n; i++) { const t = this.F[i * FELD]; if (t < ab || t >= bis) continue; const s = this.F[i * FELD + 4], m = this.F[i * FELD + 2], k = `${s}|${m}`; if (!da.has(k)) { da.add(k); L.push([this.P.spuren[s].i, m]); } } return L; }
  /** Stellt alle Regler auf den Stand bei ab (s) und merkt sich, wann es losgeht */
  beginne(start, ab = 0) { this.start = start - ab; const t = this.c.currentTime; for (const s of this.S) { while (s.j < s.K.length - 1 && s.K[s.j + 1][0] <= ab) s.j++; const f = s.K[s.j][1]; s.a.gain.setValueAtTime(f, t); s.f.frequency.setValueAtTime(offen(s.h, f), t); s.j++; } }
  /** Regler bis zur Zeit bis (s im Stück) vorausplanen. Der nächste Punkt muss bekannt sein, ehe der vorige erreicht ist: Sonst springt der Regler */
  kurven(bis) { const jetzt = this.c.currentTime; for (const s of this.S) while (s.j < s.K.length && (s.K[s.j - 1]?.[0] ?? -1) < bis) { const [x, f] = s.K[s.j++], t = Math.max(jetzt, this.start + x); s.a.gain.linearRampToValueAtTime(f, t); s.f.frequency.linearRampToValueAtTime(offen(s.h, f), t); } }
  /** Spielt Note k. @returns {boolean} lag der Ton bereit? */
  note(k) {
    const F = this.F, o = k * FELD, c = this.c, a = F[o], d = F[o + 1], m = F[o + 2], v = F[o + 3], si = F[o + 4], ende = F[o + 5], mk = F[o + 6], s = this.P.spuren[si], S = this.S[si], z = `${si}|${m}`, nr = this.wdh.get(z) || 0, G = this.bank.da(s.i, m, nr); if (!G) return false; this.wdh.set(z, nr + 1); if (!G.echt) this.ersatz++;
    const jetzt = c.currentTime, t0 = this.start + a; if (t0 < jetzt - 0.25) return true; const halt = haelt(s.i) && G.e > 0, bind = halt && mk & VON, t = Math.max(t0 - (bind ? BINDEN * 0.4 : 0), jetzt + 0.004), q = c.createBufferSource(), h = c.createGain(), x = h.gain, l = staerke(v, s.l) * G.v * (G.stereo ? 1 : 1.18), r = namen(s.i) ? 1 : (440 * 2 ** ((m - 69) / 12)) / G.f, los = loeschen(s.i); q.buffer = G.b; q.playbackRate.setValueAtTime(r, t);
    if (bind && F[o + 7]) { q.playbackRate.setValueAtTime(r * 2 ** (-klemm(F[o + 7], -5, 5) * 0.24 / 12), t); q.playbackRate.linearRampToValueAtTime(r, t + BINDEN * 1.1); }
    if (halt) { q.loop = true; q.loopStart = G.a; q.loopEnd = G.e; } let e = t0 + (halt || daempft(s.i) ? d : 60), nach = 60; const an = bind ? BINDEN : halt ? Math.min(s.an || 0.012, d * 0.5) : 0.003; x.setValueAtTime(0, t); if (halt && d > 0.7) { x.linearRampToValueAtTime(l * (bind ? 0.86 : 0.8), t + an); if (d > an * 2.6) x.linearRampToValueAtTime(l, t0 + d * 0.45); x.linearRampToValueAtTime(l * (mk & NACH ? 0.84 : 0.72), t0 + d); } else x.linearRampToValueAtTime(l, t + an);
    if (this.start + ende < e - 0.01) { e = Math.max(t + 0.02, this.start + ende); x.setTargetAtTime(0, e, 0.03); nach = 0.2; } else if (e < t0 + 59) { const zk = mk & NACH ? BINDEN * 0.42 : los; x.setTargetAtTime(0, e, zk); nach = zk * 6; }
    q.connect(h); h.connect(S.a); q.start(t, G.von + (bind ? Math.min(0.28, G.a * 0.4) : 0)); q.stop(Math.min(e + nach, t + (halt ? 1e4 : (G.b.duration - G.von) / r + 0.05))); const n = { h, r, a, bis: Math.min(e - this.start, a + (halt ? 1e4 : (G.b.duration - G.von) / r)), tonal: !namen(s.i) }; this.lebt.set(q, n); this._mit(q, n); q.onended = () => { this.lebt.delete(q); q.disconnect(); h.disconnect(); }; return true;
  }
  /**
   * Ab Sekunde x0 läuft alles um den Faktor q schneller und h Halbtöne höher. k: die erste noch nicht geplante Note
   * Noten, die über x0 hinaus klingen, rutschen mit; Regler laufen auf ihre nächsten Punkte in der neuen Zeit zu
   */
  treibe(k, x0, q, h) {
    const F = this.F, z = (x) => (x > x0 ? x0 + (x - x0) / q : x), P = this.P; for (; k < this.n; k++) { const o = k * FELD, a = F[o], e = a + F[o + 1]; F[o] = z(a); F[o + 1] = z(e) - F[o]; F[o + 5] = z(F[o + 5]); if (h && a > x0 - 0.05 && !namen(P.spuren[F[o + 4]].i)) F[o + 2] += h; }
    for (const s of this.S) { const alt = s.K; s.K = alt.map(([x, f], i) => (i < s.j ? [x, f] : [Math.max(z(x), (alt[s.j - 1]?.[0] ?? 0) + 0.02 * (i - s.j + 1)), f])); }
    P.dauer = z(P.dauer); P.akkorde = P.akkorde.map((A) => ({ ...hoeher(A, A.t > x0 - 0.05 ? h : 0), t: z(A.t), e: z(A.e) }));
    if (h) { this.wende = { x: x0, f: (this.wende?.x === x0 ? this.wende.f : 1) * 2 ** (h / 12) }; for (const [s, n] of this.lebt) this._mit(s, n); }
  }
  /** Klingt ein Ton über den Wechsel der Lage hinaus, gleitet er mit */
  _mit(q, { r, bis, tonal, a }) { const W = this.wende; if (!W || !tonal || a > W.x - 0.05 || bis < W.x + 0.03) return; const t = this.start + W.x; q.playbackRate.setValueAtTime(r, t); q.playbackRate.linearRampToValueAtTime(r * W.f, t + 0.09); }
  ab() { for (const [q, { h }] of this.lebt) { q.onended = null; try { q.stop(); } catch { /* lief nie */ } q.disconnect(); h.disconnect(); } this.lebt.clear(); for (const x of this.k) try { x.disconnect(); } catch { /* schon weg */ } try { this.hall.buffer = null; } catch { /* dann räumt ihn der Browser */ } }
}

/** Tempo höchstens ein Drittel, Lage höchstens eine halbe Oktave verschoben: Weiter weg klänge jede Aufnahme fremd */
const antrieb = (o) => ({ eile: klemm(Number(o?.eile) || 1, 0.7, 1.3), hoch: klemm(Math.round(o?.hoch) || 0, -6, 6), fein: klemm(Number(o?.fein) || 0, -0.5, 0.5) }), hoehe = (T) => T.hoch + T.fein;
export class Ablauf {
  /** @param {object} g Erbgut (erbgut.js) @param {object} o { bank, ab: Sekunde, leise: Lautstärke 0…1, ein: Einblenden (s), wann: frühestens (Uhr des Kontexts), nur: Set der Rollen, die mitspielen, oder null, trieb: { eile, hoch, fein } wie bei treibe, land: auf Reisen, was man schon sieht (landschaft.js) } */
  constructor(ctx, ziel, g, { bank, ab = 0, leise = 1, ein = 1.6, wann = 0, nur = null, trieb = null, land = null }) {
    this.land = land; this.trieb = antrieb(trieb); this.eile_ = 1; this.hoch_ = 0; this.c = ctx; this.g = g; this.bank = bank; this.v = leise; this.zu = false; this.start = null; this.ab = ab; this._nur = nur; this.aus = ctx.createGain(); this.aus.gain.value = 0; this.aus.connect(ziel); this.fertig = new Promise((r) => { this._fertig = r; }); this.bereit = this._bereite(ein, wann).catch((e) => { console.info('[musik]', e?.message || e); this.halt(0.1); });
  }
  async _bereite(ein, wann) {
    const c = this.c, g = this.g, [P, ir] = await Promise.all([this.bank.noten(g, this.land), this.bank.raum(g.ra?.[0] || 'saal')]); if (this.zu || !P) return; this.P = P; this.j = 0; const B = (this.B = new Buehne(c, this.aus, P, { bank: this.bank, nass: g.ra?.[1] ?? 0.25, eq: g.eq, pg: g.pg ?? 0, nur: this._nur })); if (ir) B.hall.buffer = ir; { const { eile } = this.trieb, h = hoehe(this.trieb); if (eile !== 1 || h) B.treibe(0, this.ab, (this.eile_ = eile), (this.hoch_ = h)); }
    const nah = B.toene(this.ab - 8, this.ab + 14), da = new Set(nah.map(String)); this.spaeter = B.toene(this.ab + 14).filter((q) => !da.has(String(q))); await this.bank.toene(nah); if (this.zu) { B.ab(); return; }
    while (this.j < B.n && P.F[this.j * FELD] < this.ab) this.j++; const t = c.currentTime, los = Math.max(t + 0.12, wann); B.beginne(los, this.ab); this.start = B.start; this.aus.gain.setValueAtTime(0, t); this.aus.gain.setValueAtTime(0, los); this.aus.gain.linearRampToValueAtTime(this.v, los + ein); this.laeuft = true; this._blick(); this.treibe(this.trieb);
  }
  /** Wo im Stück sind wir (s)? */
  get t() { return this.start === null ? 0 : this.c.currentTime - this.start; }
  get dauer() { return this.P?.dauer || 0; }
  get nur() { return this._nur; } set nur(R) { if (R === this._nur) return; this._nur = R; this.B?.nur(R); }
  /** Was gerade gilt: Grundton und Töne des Akkords (0…11), für Zeichen, die dazu passen sollen */
  get akkord() { const t = this.t; return this.P?.akkorde.find((A) => t >= A.t && t < A.e) || null; }
  /** Die Töne (0…11), die fast das ganze Stück über zur Leiter gehören, auch wenn es sich unterwegs einmal färbt: für Melodien, die daneben erklingen */
  get leiter() {
    const A = this.P?.akkorde; if (!A?.length) return null; if (this._fuer === A) return this._leiter; const Z = new Array(12).fill(0), ab = (this.B?.wende?.x ?? 0) - 0.05; let g = 0; for (const q of A) if (q.t >= ab) { g += q.e - q.t; for (const x of q.S) Z[x] += q.e - q.t; }
    const L = [...Z.keys()].sort((a, b) => Z[b] - Z[a]); this._fuer = A; return (this._leiter = L.filter((x, i) => i < 5 || Z[x] > 0.8 * g).sort((a, b) => a - b));
  }
  _blick() {
    if (this.zu) return; const B = this.B, bis = this.t + VORAUS, holt = !this.geht; if (holt && this.spaeter.length && !(this._b = ((this._b || 0) + 1) % 2)) this.bank.ton(...this.spaeter.shift()); B.kurven(bis); let n = 0; while (this.j < B.n && B.F[this.j * FELD] < bis && n < HOECHSTENS) { if (!B.note(this.j) && holt) this.bank.ton(this.P.spuren[B.F[this.j * FELD + 4]].i, B.F[this.j * FELD + 2]); this.j++; n++; }
    if (this.j >= B.n && this.t > this.dauer + 5) { this._ab(); return; } this.uhr = setTimeout(() => this._blick(), n >= HOECHSTENS ? 24 : TAKT);
  }
  /** Lautstärke weich ändern */
  laut(v, zeit = 1.2) { this.v = v; if (this.zu || !this.laeuft || this.geht) return; const x = this.aus.gain, t = this.c.currentTime; x.cancelScheduledValues(t); x.setValueAtTime(x.value, t); x.linearRampToValueAtTime(v, t + zeit); }
  /** Schneller oder langsamer, höher oder tiefer, immer gegen das Stück gerechnet, wie es geschrieben ist. eile: Faktor aufs Tempo, hoch: Halbtöne, fein: dazu ein Bruchteil eines Halbtons (−0,5 … 0,5). Gilt ab dem nächsten Akkord */
  async treibe(o) {
    const T = (this.trieb = antrieb(o)), q = T.eile / this.eile_, h = hoehe(T) - this.hoch_; if (this.zu || !this.laeuft || (Math.abs(q - 1) < 0.005 && !h)) return; const B = this.B; if (h) await this.bank.toene(B.toene(this.t, this.t + 12).map(([i, m]) => [i, namen(i) ? m : m + h]), 2500); if (this.zu || this.trieb !== T) return;
    const x = this.t + VORAUS + 0.15, x0 = this.P.akkorde.find((A) => A.t >= x)?.t ?? null; if (x0 === null) return; this.eile_ = T.eile; this.hoch_ = hoehe(T); B.treibe(this.j, x0, q, h); if (h) this.spaeter = B.toene(this.t + 10);
  }
  /**
   * Auf Reisen: schreibt neu, was noch nicht geplant ist, nach dem Land, das inzwischen zu sehen ist (landschaft.js). Kommt die Antwort zu spät, bleibt alles, wie es war.
   * @param {object} land { w, f } @returns {Promise<boolean>} gilt die neue Fassung?
   */
  async schreibe(land) {
    const U = this.P?.uhr; if (this.zu || this.geht || !this.laeuft || !U || this.eile_ !== 1) return false; const bald = this.t + VORAUS, ab = U.findIndex((t) => t >= bald + SCHREIBEN); if (ab < 0) return false; const P = await this.bank.noten(this.g, { ...land, ab, fest: this.P.weise.filter(([x]) => x < ab - 1e-3) }).catch(() => null); if (!P?.uhr || this.zu || this.geht || this.t + VORAUS > P.naht) return false;
    this.B.neu(P, this.j, this.hoch_); this.P = this.B.P; this.j = 0; const neu = this.B.toene(this.t, this.t + 16).filter(([i, m]) => !this.bank.da(i, m)), gleich = new Set(this.B.toene(this.t, this.t + 7).map(String)); this.spaeter = neu.filter((q) => !gleich.has(String(q))); for (const q of neu) if (gleich.has(String(q))) this.bank.ton(...q).catch(() => {}); return true;
  }
  /** Ausblenden und aufräumen */
  halt(zeit = 2.5) { if (this.zu) return this.fertig; const x = this.aus.gain, t = this.c.currentTime; x.cancelScheduledValues(t); x.setValueAtTime(x.value, t); x.linearRampToValueAtTime(0, t + zeit); this.geht = true; clearTimeout(this.haltUhr); this.haltUhr = setTimeout(() => this._ab(), zeit * 1000 + 60); return this.fertig; }
  _ab() { if (this.zu) return; this.zu = true; clearTimeout(this.uhr); clearTimeout(this.haltUhr); this.B?.ab(); try { this.aus.disconnect(); } catch { /* schon weg */ } this._fertig(true); }
}

/**
 * Rechnet eine Partitur in einen Puffer, so schnell das Gerät kann (nicht im Hauptfaden). @param {Werkbank} bank @param {object} P { dauer, spuren, F }
 * @param {object} o { raum, nass, sr, pg: dB, nach: Ausklang (s) } @returns {Promise<{ b: AudioBuffer, echt: boolean }|null>} echt: ganz aus Aufnahmen; null, wo es keinen stillen Kontext gibt
 */
export function mischung(bank, P, o) { if (!KLEIN) return mische(bank, P, o); const p = reihe.then(() => mische(bank, P, o)); reihe = p.catch(() => {}); return p; }      // Telefone mischen eins nach dem anderen: Jeder Saal faltet mit gut 11 MB
let reihe = Promise.resolve();
async function mische(bank, P, { raum = 'saal', nass = 0.3, sr = 32000, pg = 0, nach = 3 } = {}) {
  if (typeof OfflineAudioContext === 'undefined') return null; const c = new OfflineAudioContext(2, Math.ceil((P.dauer + nach) * sr), sr), aus = c.createGain(); aus.connect(c.destination); const B = new Buehne(c, aus, P, { bank, nass, pg }), [ir] = await Promise.all([bank.raum(raum, 1, sr), bank.toene(B.toene())]); if (ir) B.hall.buffer = ir;
  B.beginne(0); B.kurven(P.dauer + nach); for (let k = 0; k < B.n; k++) B.note(k); const e = P.dauer + nach; aus.gain.setValueAtTime(1, Math.max(0, e - 0.6)); aus.gain.linearRampToValueAtTime(0, e); const b = await c.startRendering(); try { B.hall.buffer = null; } catch { /* dann räumt ihn der Browser */ } return { b, echt: !B.ersatz };
}
