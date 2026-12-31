// Kontaktklang: Was die Kuppe berührt, klingt an der Stelle, an der sie es berührt, und nur solange sie sich bewegt.
//
//   Schaben      ein Rauschen, dessen Tempo der Hand folgt: doppelt so schnell gestrichen, doppelt so hell
//   Kanten       jede Faser, jeder Ring, jede Rille ein kurzer Anschlag, auf den Bruchteil eines Bildes genau gesetzt (stoffe.js · ereignisse)
//   Ort          Richtung und Entfernung wandern mit der Kontaktstelle, der Raum antwortet mit seinem eigenen Nachhall
//   Körperschall eigenes Verfahren: Was ich selbst berühre, höre ich zusätzlich dumpf und mittig „im Arm“. Fremde Geräusche bekommen das nie. So klingt Eigenes anders als alles andere
//
// Beim Loslassen endet das Schaben sofort, geplante Kanten entfallen, nur der Nachhall klingt aus. Ein Begrenzer hält jede Spitze unter der eingestellten Grenze.
import { RILLEN, STOFFE, rillenton } from './stoffe.js';
const klemm = (x, a, b) => (x < a ? a : x > b ? b : x);

/** Rauschen, das beim Abspielen in verschiedenem Tempo nie nach Schleife klingt */
export function rauschpuffer(c, s = 2.6, saat = 5) { const n = Math.floor(c.sampleRate * s), b = c.createBuffer(1, n, c.sampleRate), D = b.getChannelData(0); let a = saat, p = 0; const r = () => ((a = Math.imul(a ^ (a >>> 15), 2246822519) + 0x9e3779b9) >>> 0) / 2147483648 - 1; for (let i = 0; i < n; i++) { p = 0.55 * p + 0.45 * r(); D[i] = p; } const m = Math.floor(0.05 * c.sampleRate); for (let i = 0; i < m; i++) { const u = i / m; D[i] = D[i] * u + D[n - m + i] * (1 - u); } return b; }
/** Ein Anschlag: Eigentöne, die verschieden rasch vergehen, dazu ein kurzer Riss am Anfang */
export function anschlagpuffer(c, { eigen, daempf, ton = null, hart = 0.5, hell = 2500 }) {
  const sr = c.sampleRate, n = Math.floor(sr * Math.min(0.6, daempf * 7 + 0.03 + (ton ? 0.08 : 0))), b = c.createBuffer(1, n, sr), D = b.getChannelData(0), T = ton ? [[ton, 1, daempf * 1.6 + 0.018], [ton * 1.53, 0.3, daempf * 0.9], [ton * 2.76, 0.4, daempf * 0.8], [ton * 5.4, 0.18, daempf * 0.42]] : eigen.map((f, k) => [f, [1, 0.6, 0.36][k] ?? 0.2, daempf / (1 + 0.55 * k)]); let a = 77, m = 0, tief = 0; const k = Math.exp((-6.283 * hell) / sr); for (let i = 0; i < n; i++) { const t = i / sr; let y = 0; for (const [f, g, d] of T) if (f < sr * 0.45) y += g * Math.exp(-t / d) * Math.sin(6.28318 * f * t); a = (Math.imul(a, 1664525) + 1013904223) >>> 0; tief = k * tief + (1 - k) * (a / 2147483648 - 1); y = y * (0.55 + 0.45 * (1 - hart)) + 2.4 * hart * Math.exp(-t / 0.0018) * tief; y *= Math.min(1, t / 0.0004); D[i] = y; m = Math.max(m, Math.abs(y)); } for (let i = 0; i < n; i++) D[i] *= Math.min(1, (n - i) / (0.012 * sr)) / (m || 1); return b;
}

/** Eine Einstellung ohne jede Wirkung: gleich laut, gleich nah, ohne Ort und Raum */
export const NEUTRAL = { raum: 0, koerper: 0, vorklang: 0, laut: 1 };
export class Kontaktklang {
  /** @param {BaseAudioContext} c  @param {AudioNode} ziel  @param {object} o { hall: Knoten für den Nachhall, ausgabe: 'lautsprecher' | 'kopfhoerer' } */
  constructor(c, ziel, { hall = null, ausgabe = 'lautsprecher' } = {}) {
    this.c = c; this.ausgabe = ausgabe; this.W = { ...NEUTRAL }; this.R = rauschpuffer(c); this.B = new Map(); this.offen = []; this.an = false; this.stoff = null; this.vH = 0; this.zahl = { toene: 0, abgesagt: 0 };
    const g = (v) => { const q = c.createGain(); q.gain.value = v; return q; }, f = (t, hz, q = 0.7) => { const x = c.createBiquadFilter(); x.type = t; x.frequency.value = hz; x.Q.value = q; return x; };
    this.ein = g(1); this.fern = f('lowpass', 16000); this.ort = c.createPanner ? c.createPanner() : g(1); if (c.createPanner) { this.ort.panningModel = ausgabe === 'kopfhoerer' ? 'HRTF' : 'equalpower'; this.ort.distanceModel = 'inverse'; this.ort.refDistance = 0.45; this.ort.rolloffFactor = 0.8; } this.mitte = g(1); this.seit = g(0); this.koerperF = f('lowpass', 420, 0.5); this.koerper = g(0); this.hallS = g(0); this.hell = f('peaking', 2200, 0.7); this.hell.gain.value = ausgabe === 'lautsprecher' ? 3.5 : 0;
    this.grenze = c.createDynamicsCompressor(); this.grenze.threshold.value = -20; this.grenze.knee.value = 8; this.grenze.ratio.value = 14; this.grenze.attack.value = 0.002; this.grenze.release.value = 0.09; this.laut = g(0.5);
    // mitte: ohne Ort, seit: mit Ort. Beide sind nie zugleich voll auf
    this.ein.connect(this.fern); this.fern.connect(this.mitte); this.fern.connect(this.ort); this.ort.connect(this.seit); this.mitte.connect(this.hell); this.seit.connect(this.hell); this.hell.connect(this.grenze); this.ein.connect(this.koerperF); this.koerperF.connect(this.koerper); this.koerper.connect(this.grenze); this.grenze.connect(this.laut); this.laut.connect(ziel); if (hall) { this.ein.connect(this.hallS); this.hallS.connect(hall); }
    this.s = null;
  }
  /** Wirkungen einstellen: raum, koerper, vorklang, laut (Ausgleich der Lautheit), je 0 … 1 */
  stelle(W = {}) { Object.assign(this.W, W); const t = this.c.currentTime, r = klemm(this.W.raum, 0, 1), eng = this.ausgabe === 'lautsprecher' ? 0.8 : 1; this.mitte.gain.setTargetAtTime(1 - r * eng, t, 0.02); this.seit.gain.setTargetAtTime(r * eng * 1.25, t, 0.02); this.hallS.gain.setTargetAtTime(0.5 * r, t, 0.02); this.koerper.gain.setTargetAtTime(this.ausgabe === 'lautsprecher' ? 0.5 * this.W.koerper : 1.1 * this.W.koerper, t, 0.02); this.laut.gain.setTargetAtTime(0.5 * klemm(this.W.laut ?? 1, 0, 3) * (this.pegel ?? 1), t, 0.02); }
  /** Keine zwei Fasern klingen gleich: vier Abwandlungen je Stoff und Kantenart. Eine Rille behält ihren Ton, daran erkennt man sie */
  _puffer(stoff, art, rille, nr = 0) { const v = rille >= 0 ? 0 : nr % 4, k = `${stoff}/${rille >= 0 ? `r${rille}` : `${art}${v}`}`; let b = this.B.get(k); if (!b) { const S = STOFFE[stoff] || STOFFE.glatt, hart = { faser: 0.62, fuge: 0.5, ring: 0.8, rippe: 0.55, rand: 0.6, pocke: 0.85, rille: 0.55 }[art] ?? 0.5; b = anschlagpuffer(this.c, { eigen: S.eigen.map((f, i) => f * (art === 'fuge' ? 0.62 : 1) * [1, 0.83, 1.21, 0.94][v] * (1 + 0.06 * Math.sin(v * 5 + i * 2.1))), daempf: S.daempf * (art === 'fuge' ? 1.6 : art === 'rille' ? 1.05 : [1, 0.7, 0.85, 1.25][v]), ton: rille >= 0 ? this.toene?.[rille] ?? rillenton(RILLEN[rille] || RILLEN[0]) : null, hart, hell: S.hell }); this.B.set(k, b); } return b; }
  _schaben(stoff, t = this.c.currentTime) {
    const c = this.c, S = STOFFE[stoff] || STOFFE.glatt; if (!this.s) { const s = c.createBufferSource(), a = c.createBiquadFilter(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.R; s.loop = true; a.type = 'bandpass'; b.type = 'highpass'; b.frequency.value = 180; g.gain.value = 0; s.connect(a); a.connect(b); b.connect(g); g.connect(this.ein); s.start(c.currentTime, (this.zahl.toene * 0.37) % 2); this.s = { s, a, b, g }; } if (this.stoff !== stoff) { this.s.a.frequency.setTargetAtTime(S.hell, t, 0.012); this.s.a.Q.setTargetAtTime(S.breite, t, 0.012); this.stoff = stoff; } return S;
  }
  /** Wo der Klang entsteht (Weltkoordinaten; der Zuhörer ist die Kamera), und wie viel dazwischen liegt (0 frei … 1 verdeckt) */
  setzeOrt(x, y, z, verdeckt = 0, t = this.c.currentTime) { const o = this.ort; if (o.positionX) { o.positionX.setTargetAtTime(x, t, 0.012); o.positionY.setTargetAtTime(y, t, 0.012); o.positionZ.setTargetAtTime(z, t, 0.012); } else o.setPosition?.(x, y, z); this.fern.frequency.setTargetAtTime(16000 * (1 - verdeckt) ** 2 + 500, t, 0.03); }
  /**
   * Ein Stück Strich, das gerade geschah. dauer [s]: so lange war die Hand dafür unterwegs, v [mm/s], druck 0 … 1
   * @returns {number} Zeitpunkt des ersten geplanten Tons (Uhr des Klangs)
   */
  strich({ dauer, v, stoff, ereignisse = [], druck = 0.6, ab = null }) {
    const c = this.c, t = ab ?? c.currentTime, S = this._schaben(stoff, t), q = klemm(v / 90, 0, 3.2), g = this.s; this.an = true; g.g.gain.setTargetAtTime(0.34 * S.rauh * Math.min(1, q) ** 0.8 * (0.5 + 0.8 * druck), t, 0.014); g.s.playbackRate.setTargetAtTime(klemm(0.45 + 0.6 * q, 0.4, 2.3), t, 0.014); this.vH = v; let n = 0; for (const e of ereignisse) { if (n++ > 24) break; this.anschlag(stoff, e, t + e.u * dauer, druck * klemm(0.35 + 0.5 * q, 0.2, 1)); } return t;
  }
  anschlag(stoff, e, t, k = 0.6, ziel = this.ein, rate = 1) { const c = this.c, s = c.createBufferSource(), g = c.createGain(); const nr = this.zahl.toene; s.buffer = this._puffer(stoff, e.art, e.rille ?? -1, Math.floor(((nr * 0.7549) % 1) * 4)); s.playbackRate.value = rate * (e.rille >= 0 ? 1 : 0.9 + 0.22 * ((nr * 0.618) % 1)); g.gain.value = klemm(0.7 * e.kraft * k * (e.rille >= 0 ? 1.15 : 0.7), 0, 0.9); s.connect(g); g.connect(ziel); s.start(Math.max(t, c.currentTime)); this.zahl.toene++; const o = { s, g, t }; this.offen.push(o); s.onended = () => { const i = this.offen.indexOf(o); if (i >= 0) this.offen.splice(i, 1); g.disconnect(); }; return o; }
  /** Die Hand steht oder ist weg: Schaben aus, was noch geplant war entfällt. Schon klingende Anschläge und der Nachhall laufen aus */
  halt(ab = null) { const t = ab ?? this.c.currentTime; if (this.s) this.s.g.gain.setTargetAtTime(0, t, 0.012); if (ab === null) for (const o of this.offen) if (o.t > t + 0.002) { try { o.s.stop(); } catch { /* lief nicht */ } this.zahl.abgesagt++; } this.an = false; }
  /** Vorklang: leise hören, was gleich kommt. Die nächste Kante klingt gedämpft voraus, je näher, desto deutlicher */
  vorklang(stoff, e, nah) { if (this.W.vorklang <= 0) return; this.anschlag(stoff, { ...e, kraft: e.kraft * 0.2 * this.W.vorklang * nah }, this.c.currentTime, 0.6, this.koerperF, 0.5); }
  /** Lautstärke aller Kontaktklänge, 0 … 1 */
  setzePegel(p) { this.pegel = klemm(p, 0, 1); this.stelle(); }
  weg() { this.halt(); try { this.s?.s.stop(); } catch { /* war aus */ } this.s = null; for (const n of [this.laut, this.hallS]) try { n.disconnect(); } catch { /* war los */ } }
}
/** Geschätzte Zeit, zu der ein Ton den Lautsprecher verlässt [ms, Uhr der Seite]. Geplant, nicht gemessen */
export function lautsprecherzeit(c, t) { const o = c.getOutputTimestamp?.(), lat = (c.outputLatency || 0) + (c.baseLatency || 0); if (o?.performanceTime) return o.performanceTime + (t - o.contextTime) * 1000 ; return performance.now() + (t - c.currentTime + lat) * 1000; }

/** Mittlere Lautheit einer Aufnahme [dB], tiefe Töne zählen weniger (grob nach dem K-Filter) */
export function lautheit(D, sr) { let h = 0, s = 0, n = 0; const k = Math.exp((-6.283 * 90) / sr); let lp = 0; for (let i = 0; i < D.length; i++) { lp = k * lp + (1 - k) * D[i]; h = D[i] - lp; s += h * h; n++; } return 10 * Math.log10(s / Math.max(1, n) + 1e-12); }
/**
 * Eine ganze Geste als Ton, ohne Lautsprecher gerechnet: für den Film und für den Abgleich der Lautheit. Jede Kante liegt genau dort, wo die Mitschrift sie hat.
 * spur: Mitschrift.spur(F)  ort: (x, y, z) → Stelle in der Welt  @returns {Promise<Float32Array[]>} Kanäle
 */
export async function alsTon(spur, W, { sr = 24000, kanaele = 1, ausgabe = 'lautsprecher', plump = false, ort = null, toene = null, nachhall = 0.6, von = 0, bis = spur.dauer, C = globalThis.OfflineAudioContext } = {}) {
  const c = new C(kanaele, Math.ceil(sr * (bis - von + nachhall)), sr), K = new Kontaktklang(c, c.destination, { ausgabe }); K.toene = toene; K.stelle(W); let v = null; const E = spur.E, L = spur.L; for (const q of L) { const t = q.t - von; if (t < 0 || q.t > bis) { v = q; continue; } if (!q.an) { K.halt(t); v = q; continue; } if (ort) K.setzeOrt(...ort(q.x, q.y, q.z), 0, t); if (v && v.an && q.v > 4) { const dt = Math.max(0.001, q.t - v.t); K.strich({ dauer: dt, v: q.v, stoff: q.stoff, ereignisse: [], ab: Math.max(0, t - dt) }); } else if (v?.an) K.halt(t); v = q; } if (!plump) for (const k of E) { if (k.t < von || k.t > bis) continue; const q = L[Math.min(L.length - 1, suche(L, k.t))]; K.anschlag(k.stoff, k, k.t - von, 0.6 * klemm(0.35 + 0.5 * klemm(q.v / 90, 0, 3.2), 0.2, 1)); } K.halt(bis - von); const b = await c.startRendering(); return Array.from({ length: kanaele }, (_, i) => b.getChannelData(i));
}
function suche(L, t) { let a = 0, b = L.length - 1; while (a < b) { const m = (a + b) >> 1; if (L[m].t < t) a = m + 1; else b = m; } return a; }
