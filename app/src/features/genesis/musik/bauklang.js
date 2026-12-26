// Was man von einer Baustelle hört: Stein auf Stein, ein Hammer in der Ferne, ein Lied bei der Arbeit – und den Augenblick, in dem
// etwas fertig ist.
//
// Jeder Stein klingt nach dem, woraus er ist, und liegt in der Tonart des Ortes: Wächst ein Turm, steigt seine Melodie. Unten gibt es
// keine Tonart. Dort hört man hämmern; kommt man näher, hört es auf.
//
// Kostet nichts, solange niemand baut: Nach ein paar stillen Sekunden sind alle Knoten wieder fort, und auch die Uhr steht.

import { Werkbank } from './werkbank.js';
import { GERAEUSCHE } from './geraeusche.js';

const R = Math.random, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), zw = (a, b) => a + (b - a) * R(), mod = (a, n) => ((a % n) + n) % n;
const STOFF = { stein: 'bau_stein', marmor: 'bau_marmor', ziegel: 'bau_ziegel', holz: 'bau_holz', eis: 'bau_eis', glas: 'bau_glas', kristall: 'bau_kristall', gold: 'bau_gold', metall: 'bau_gold', eisen: 'bau_gold', obsidian: 'bau_obsidian' };
/** Höchstens so viele Steine je Sekunde, so viele Orte zugleich, so lange Stille bis zum Aufräumen (s) */
const JE_SEKUNDE = 14, ORTE = 5, RUHE = 9, HOERWEITE = 150;

export class Bauklang {
  /**
   * @param {object} scape Soundscape der App
   * @param {object} o { klang: OwnSound oder () => OwnSound (Tonart, Lieder, Werkbank), ton: Untenton oder () => Untenton, solange man unten ist (sonst null), sprache: () => 'de' | 'en', ohr: () => [x, y, z] des Spielers (sonst wird der Hörer des Tonwerks gefragt) }
   */
  constructor(scape, { klang = null, ton = null, sprache = () => 'de', ohr = null } = {}) { this.s = scape; this.ohrBei = ohr; this._k = klang; this._t = ton; this.sprache = sprache; this.F = []; this.frei = 0; this.n = 0; this.letzt = {}; this.L = []; this.v = 1; }
  get c() { return this.s.ctx; }
  get klang() { return typeof this._k === 'function' ? this._k() : this._k; }
  get ton() { const U = typeof this._t === 'function' ? this._t() : this._t; return U?.an ? U : null; }
  get bank() { return this.ton?.bank || this.klang?.bank || (this.eigen ||= new Werkbank(this.c)); }
  /** Wo das Ohr ist: [x, y, z] */
  get ohr() { const q = !this.ton && this.ohrBei?.(); if (q) return q; const l = this.c.listener, K = this.s.kopfOrt; return this.ton?.kopf || (l?.positionX && Number.isFinite(l.positionX.value) ? [l.positionX.value, l.positionY.value, l.positionZ.value] : K ? [K[0], 0, K[1]] : [0, 0, 0]); }
  _weit(x, y, z) { const o = this.ohr; return Math.hypot(x - o[0], (y - o[1]) * 0.6, z - o[2]); }

  // ───────────────────────────────────────────────────────────────── Kommen und Gehen ──

  /** Baut die Wege auf, wenn etwas zu hören sein soll. Oben in die Welt, unten in den Raum der Tiefe */
  _auf() {
    const c = this.c, U = this.ton, wo = U ? 'unten' : 'oben'; if (!c || c.state !== 'running' || (!U && !this.klang)) return false; if (this.K && (this.K.wo !== wo || this.K.U !== U)) this._ab();
    if (!this.K) { const g = (v) => { const x = c.createGain(); x.gain.value = v; return x; }, aus = g(this.v), nass = g(this.v), l = c.createDynamicsCompressor(), nach = g(0.5); l.threshold.value = -15; l.knee.value = 9; l.ratio.value = 8; l.attack.value = 0.002; l.release.value = 0.14; aus.connect(l); l.connect(nach); nach.connect(U ? U.welt : this.s.master); nass.connect(U ? U.hall.ein : this.s.reverb?.input || this.s.master); this.K = { wo, U, aus, nass, l, nach, P: [] }; }
    this.zuletzt = c.currentTime; this.uhr ||= setInterval(() => this._puls(), 250); return true;
  }
  _ab() { const K = this.K; if (!K) return; this.K = null; for (const q of K.P) for (const x of [q.g, q.f, q.p, q.w]) x.disconnect(); for (const x of [K.aus, K.nass, K.l, K.nach]) x.disconnect(); }
  /** Lautstärke aller Baustellen, 0…1 */
  laut(v) { this.v = klemm(Number(v) || 0, 0, 1); if (this.K) for (const x of [this.K.aus, this.K.nass]) x.gain.setTargetAtTime(this.v, this.c.currentTime, 0.1); }
  dispose() { clearInterval(this.uhr); this.uhr = null; this.L = []; this._ab(); this.eigen?.ende(); this.eigen = null; }

  /** Ein Platz im Raum: derselbe, wenn es fast dieselbe Stelle ist, sonst der, der am längsten schweigt */
  _platz(x, y, z, t, l) {
    const c = this.c, K = this.K, unten = K.wo === 'unten'; let b = null, bl = 2.5; for (const q of K.P) { const w = Math.hypot(q.x - x, q.y - y, q.z - z); if (w < bl) { bl = w; b = q; } }
    if (!b && K.P.length < (unten ? 3 : ORTE)) { const g = c.createGain(), f = c.createBiquadFilter(), p = c.createPanner(), w = c.createGain(); f.type = 'lowpass'; f.Q.value = 0.3; p.panningModel = unten ? 'HRTF' : 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = unten ? 3 : 9; p.rolloffFactor = 1; g.connect(f); f.connect(p); p.connect(K.aus); f.connect(w); w.connect(K.nass); b = { g, f, p, w, bis: -1, x: NaN, y: 0, z: 0 }; K.P.push(b); } b ||= K.P.reduce((a, q) => (q.bis < a.bis ? q : a));
    if (b.x !== x || b.y !== y || b.z !== z) { b.x = x; b.y = y; b.z = z; if (b.p.positionX) { const P = [[b.p.positionX, x], [b.p.positionY, y], [b.p.positionZ, z]]; for (const [q, v] of P) { if (b.bis < t) q.setValueAtTime(v, t); else q.setTargetAtTime(v, t, 0.02); } } else b.p.setPosition(x, y, z); }
    b.f.frequency.setTargetAtTime(klemm(15000 * Math.exp(-l / 75), 900, 15000), t, 0.02); b.w.gain.setTargetAtTime(0.5 * Math.min(1, 9 / (9 + 0.45 * l)), t, 0.02); return b;                                  // was fern ist, klingt dumpfer, und man hört mehr vom Raum
  }
  /** Eine Fassung eines Geräuschs, nie zweimal dieselbe hintereinander. Fehlt sie noch, wird sie bestellt */
  _puffer(n) { const B = this.bank, z = GERAEUSCHE[n].v; let k = Math.floor(R() * z); if (k === this.letzt[n]) k = (k + 1) % z; for (let i = 0; i < z; i++) { const b = B.geraeuschDa(n, (k + i) % z); if (b) { this.letzt[n] = (k + i) % z; if (i) B.geraeusch(n, k).catch(() => {}); return b; } } for (let i = 0; i < z; i++) B.geraeusch(n, i).catch(() => {}); return null; }
  _spiel(b, P, t, v, tempo) { const c = this.c, s = c.createBufferSource(), g = c.createGain(), d = b.duration / tempo; s.buffer = b; s.playbackRate.value = tempo; g.gain.value = v; s.connect(g); g.connect(P.g); s.start(t); P.bis = Math.max(P.bis, t + d * 0.7); this.n++; s.onended = () => { this.n--; s.disconnect(); g.disconnect(); }; }

  // ───────────────────────────────────────────────────────────────────────── Steine ──

  /**
   * Etwas wird gesetzt. Darf beliebig oft gerufen werden; was zu viel ist, fällt still weg. Unten verstummt es, wenn man davorsteht.
   * @param {number} staerke 0…1 @param {string} stoff stein marmor ziegel holz eis glas kristall gold obsidian @param {number|null} hoch wie weit der Bau ist, 0…1 (sonst aus y geschätzt)
   * @returns {boolean} erklang etwas?
   */
  stein(x, y, z, staerke = 0.6, stoff = 'stein', hoch = null) {
    const c = this.c, t = c?.currentTime ?? 0, F = this.F; while (F.length && F[0] <= t - 1) F.shift(); if (F.length >= JE_SEKUNDE || t < this.frei) return false; const l = this._weit(x, y, z); if (l > HOERWEITE || (this.ton && l < 18) || !this._auf()) return false; const n = STOFF[stoff] || STOFF.stein, b = this._puffer(n); if (!b) return false; F.push(t); this.frei = t + 0.04;
    // Der Fuß des Baus: daran misst sich, wie hoch dieser Stein sitzt
    let S = this.fuss; if (!S || Math.hypot(S.x - x, S.z - z) > 90) S = this.fuss = { x, z, y }; if (y < S.y) S.y = y; const h = klemm(hoch ?? (y - S.y) / 26, 0, 1), q = klemm(staerke, 0, 1), unten = this.K.wo === 'unten'; let tempo;
    if (unten) tempo = zw(0.56, 0.8); else { const m0 = 69 + 12 * Math.log2(GERAEUSCHE[n].f / 440), K = this.klang, mu = K?.spielt, L = mu?.g?.p || K?.skala || [0, 2, 4, 7, 9], pc = K?.pc ?? 2, soll = m0 - 6 + 13 * klemm(0.78 * h + 0.3 * R(), 0, 1); let best = m0, bd = 99; for (let m = Math.ceil(m0 - 8); m <= m0 + 9; m++) { if (!L.includes(mod(m - pc, 12))) continue; const d = Math.abs(m - soll) + (m === this._m ? 2.5 : 0); if (d < bd) { bd = d; best = m; } } this._m = best; tempo = 2 ** ((best - m0) / 12); }
    const P = this._platz(x, y, z, t, l); this._spiel(b, P, t + 0.004 + 0.03 * R(), ((0.5 + 0.9 * q) * (unten ? 1.15 : 1)) / Math.sqrt(1 + 0.16 * this.n), tempo); return true;
  }

  // ───────────────────────────────────────────────────────────────────────── Fertig ──

  /** Ein Bauwerk steht. Oben läutet, bläst oder klingt es im Ton des Ortes (was: Art des Bauwerks); unten fällt tief im Fels etwas zu, und dann ist es zu still */
  fertig(x, y, z, dunkel = false, was = 'haus') {
    const c = this.c; if (!c || c.state !== 'running') return; const U = this.ton; for (const h of this.L) h.pause = Math.max(h.pause || 0, c.currentTime + (dunkel ? 45 : 14));
    if (dunkel || U) { if (!U) return; const p = [x, y - 4, z]; const b = U._an('schacht', ...p, { l: 6, hall: 1, nah: 22, hinter: 0, v: 1 }); if (b) U.vorbereiten(6.5, false); return; }
    const K = this.klang, l = this._weit(x, y, z); if (l > 600) return; this.bank.geste({ art: 'fest', grund: K?.pc ?? 2, skala: K?.skala || [0, 2, 4, 7, 9], was }).then((b) => { if (!b || this.ton || !this._auf()) return; const t = c.currentTime + 0.02, s = c.createBufferSource(), g = c.createGain(), p = c.createPanner(), w = c.createGain(); s.buffer = b; g.gain.value = 0.9; p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 45; p.rolloffFactor = 0.9; if (p.positionX) { p.positionX.value = x; p.positionY.value = y + 6; p.positionZ.value = z; } else p.setPosition(x, y + 6, z); w.gain.value = 0.22; s.connect(g); g.connect(p); p.connect(this.s.master); g.connect(w); w.connect(this.s.reverb?.input || this.s.master); s.start(t); this.festBis = t + b.duration; K?.kapelle?.senke?.(0.2); s.onended = () => { for (const q of [s, g, p, w]) q.disconnect(); }; }).catch(() => {});
  }
  /** Das Geläut schon vorher rechnen lassen (kurz bevor etwas fertig wird), damit es im richtigen Augenblick da ist */
  bereite(was = 'haus') { if (this.ton) this.bank.geraeusch('schacht', 0).catch(() => {}); else this.bank.geste({ art: 'fest', grund: this.klang?.pc ?? 2, skala: this.klang?.skala || [0, 2, 4, 7, 9], was }).catch(() => {}); }

  // ───────────────────────────────────────────────────────────────────────── Helfer ──

  /**
   * Hier wird gearbeitet. In jedem Bild oder wenigstens alle zwei Sekunden rufen, solange es stimmt; bleibt der Ruf aus, wird es still.
   * o: { leute: wer mithilft (für das Lied), stoff, weit: Umkreis der Baustelle (m) }
   */
  helfer(x, y, z, { leute = null, stoff = 'stein', weit = 7 } = {}) {
    const c = this.c; if (!c || c.state !== 'running') return; const t = c.currentTime; let h = this.L.find((q) => Math.hypot(q.x - x, q.z - z) < 14); if (!h) { if (this._weit(x, y, z) > HOERWEITE || this.L.length > 3) return; h = { x, y, z, unten: !!this.ton, liedT: t + zw(9, 18), A: [0, 1, 2].map((i) => ({ i, a: zw(0, 6.28), t: t + zw(0.4, 3) + i * 1.7, n: 0, takt: zw(0.42, 0.62) })) }; this.L.push(h); } h.bis = t + 4; h.leute = leute; h.stoff = stoff; h.weit = weit; h.x = x; h.y = y; h.z = z; this.uhr ||= setInterval(() => this._puls(), 250);
  }
  /** Viermal je Sekunde, und nur, solange es etwas zu tun gibt */
  _puls() {
    const c = this.c, t = c.currentTime; if (c.state !== 'running') return; this.L = this.L.filter((h) => h.bis > t && h.unten === !!this.ton); for (const h of this.L) { const l = this._weit(h.x, h.y, h.z); if (l > HOERWEITE) continue; if (h.unten) this._tiefe(h, l, t); else this._oben(h, l, t); }
    if (this.L.length || this.n > 0) { if (this.K) this.zuletzt = t; return; } if (this.K && t - this.zuletzt > RUHE) this._ab(); if (!this.K) { clearInterval(this.uhr); this.uhr = null; }
  }
  /** Oben: zwei, drei arbeiten, jeder in seinem Takt; dann und wann singen sie, und der Hammer gehört zum Lied */
  _oben(h, l, t) {
    if (h.singt || t < (h.pause || 0)) return; const holz = h.stoff === 'holz', K = this.klang; for (const A of h.A.slice(0, h.leute?.length > 3 ? 3 : 2)) {
      if (t < A.t - 0.3) continue; const n = holz && A.i === 1 ? 'saege' : A.i === 1 || (!holz && A.i === 2) ? 'meissel' : 'hammer', b = this._puffer(n); if (!b || !this._auf()) { A.t = t + 0.6; continue; } if (A.n <= 0) { A.n = 3 + Math.floor(5 * R()); if (R() < 0.4) A.a += zw(-0.8, 0.8); } const w = Math.min(h.weit + 1, 16), P = this._platz(h.x + Math.sin(A.a) * w, h.y + 1, h.z + Math.cos(A.a) * w, t, l), s = Math.max(t + 0.01, A.t); this._spiel(b, P, s, zw(0.42, 0.7) / Math.sqrt(1 + 0.16 * this.n), (n === 'saege' ? (A.n % 2 ? 1.06 : 0.92) : 0.94 + 0.05 * A.i) * zw(0.98, 1.02)); A.n--; A.t = s + (A.n > 0 ? (n === 'saege' ? 0.58 : A.takt) * zw(0.95, 1.06) : zw(1.4, 5.5));
    }
    if (t > h.liedT) { if (l < 8 || l > 130 || !h.leute?.length || !K?.chor || K.singt || K.spielt || t < (this.festBis || 0)) { h.liedT = t + 8; return; } h.liedT = t + 1e6; h.singt = true; K.chor(h.leute, () => [h.x, h.y + 1.6, h.z], this.sprache(), { art: 'arbeit' }).catch(() => 0).then((d) => { h.singt = false; h.liedT = this.c.currentTime + (d ? zw(55, 120) : 20); }); }
  }
  /** Unten: Schläge auf Eisen, langsam und ganz gleichmäßig. Kommt man näher, hören sie auf – mitten im Takt. Bleibt man stehen, kommt noch einer, von der anderen Seite */
  _tiefe(h, l, t) {
    const U = this.ton; if (!U || t < (h.pause || 0)) return; if (l < 17 && !h.still) { h.still = true; h.seit = t; h.noch = t + zw(9, 16); } if (h.still) { if (h.noch && t > h.noch && l < 24) { h.noch = 0; const o = this.ohr, dx = o[0] - h.x, dz = o[2] - h.z, k = 7 / (Math.hypot(dx, dz) || 1); U._an('meissel', o[0] + dx * k, o[1], o[2] + dz * k, { l: 2, hall: 1, nah: 2.4, v: 1, tempo: 0.6 }); } if (l > 30 && t - h.seit > 7) { h.still = false; h.A[0].t = t + zw(1.5, 4); } return; }
    const A = h.A[0]; if (t < A.t - 0.12) return; U._an('meissel', h.x, h.y + 1, h.z, { t: Math.max(0, A.t - t), l: 2, hall: 1, nah: 4, v: 1.1, tempo: 0.58 + 0.02 * R() }); U._an('klopf', h.x, h.y + 0.5, h.z, { t: Math.max(0, A.t - t), l: 2, hall: 1, nah: 3.6, v: 0.6, tempo: 0.8 }); A.t += (h.takt ||= zw(1.05, 1.4)); if (A.t < t) A.t = t + h.takt; if (++A.n % 9 === 0) A.t += h.takt * 2;
  }

  // ──────────────────────────────────────────────────────────────────── Im Bauwerk ──

  /** In welchem Bauwerk steht man? was: kirche, haus, burg …, null: im Freien. gross: 0.6 klein … 1.8 riesig. Darf jedes Bild gerufen werden */
  innen(was, gross = 1) { if (this.ton) return; const t = this.c?.currentTime ?? 0; if (was === this._was && t - (this._wt ?? -9) < 0.4) return; this._was = was; this._wt = t; this.klang?.raum?.(was, gross); }
}
