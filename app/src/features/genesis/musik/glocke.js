// Töne für Rätsel, Funde und Geschichten – gespielt, nicht gerechnet.
//
// Wer einen Ort entdeckt, hört keine Glockentöne nacheinander, sondern einen Akkord: Die Harfe rollt ihn auf, Streicher heben ihn an, oben
// glitzert die Celesta. Ein einzelner Ton, wie ihn ein Rätsel braucht, bekommt Körper von Harfe und Vibraphon zugleich und einen Hauch Glas,
// der ihn weiterträgt. Ganz tiefe Töne sind Kontrabässe und eine große Trommel.
//
// Läuft gerade Musik, passt sich alles ihr an. Ein Akkord behält seine Farbe und rückt um so wenige Halbtöne wie möglich in ihre Tonart
// (akkord), Melodien und Rätsel zählen Stufen einer Leiter, in der sich nichts reibt (stufe). Nur ton spielt genau die Höhe, die verlangt
// ist: für Schläge, Donner und alles, was fremd klingen soll.
//
// Was noch nicht geladen ist, wird geholt und setzt ein, sobald es da ist; dauert das länger als einen Augenblick, bleibt der Ton aus,
// statt zu spät zu kommen.

import { namen, umfang } from './instrumente.js';

/** Was für den ersten Fund bereitliegen soll */
export const VORRAT = [...[45, 50, 55, 58, 62, 65, 69, 73, 77, 81].map((m) => ['harfe', m]), ...[55, 62, 67, 72, 76].map((m) => ['streicher', m]), ...[57, 65, 72, 80].map((m) => ['vibraphon', m]), ...[72, 78, 84].map((m) => ['celesta', m])];
const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), GEDULD = 0.35;                       // s: So viel zu spät darf ein Ton kommen
const mod = (a, n) => ((a % n) + n) % n, hoehe = (f) => 69 + 12 * Math.log2(f / 440), hertz = (m) => 440 * 2 ** ((m - 69) / 12);
/** Reiben sich zwei Töne (0…11)? */
const reibt = (a, b) => { const d = mod(a - b, 12); return d === 1 || d === 11; };
/** In dieser Reihenfolge über dem Grundton kommen Töne in die Leiter: Quinte, Terzen, Sexte, Sekunde … Aus Dur und Moll wird so ihre Fünftonleiter */
const VORRANG = [0, 7, 4, 3, 9, 2, 10, 5, 8, 6, 11, 1];

export class Glocke {
  /** @param {object} scape Soundscape der App; darin .eigen (sound.js) */
  constructor(scape) { this.s = scape; }
  get c() { const c = this.s?.ctx; return c && c.state === 'running' ? c : null; }
  /** Die Werkbank der Welt. Gibt es keine, gibt es hier auch keinen Ton */
  get bank() { return this.s?.eigen?.bank || null; }

  /** In welcher Tonart klingt die Welt? { g: Grundton, S: Leiter im Augenblick, L: Leiter des ganzen Stücks, T: laufender Akkord } (0…11); null: Es spielt nichts, wonach man sich richten müsste (Musik aus, unter der Erde) */
  tonart() { const E = this.s?.eigen; if (!E?.skala || !(E.mv > 0) || this.s.unten?.an) return null; const A = E.akkord, g = mod(E.pc + (E.spielart?.hoch || 0), 12); if (A?.S?.length) return { g, S: A.S, L: E.leiter || A.S, T: A.toene }; const S = E.skala.map((x) => mod(x + g, 12)); return { g, S, L: S, T: [] }; }
  /** Die Töne (0…11), die während des ganzen Stücks passen: aus seiner Tonart so viele, wie ohne Halbtonschritt nebeneinander gehen */
  leiter() { const { g, L } = this.tonart() || { g: 0, L: [0, 2, 4, 7, 9] }, W = []; for (const h of VORRANG) { const x = mod(g + h, 12); if (L.includes(x) && !W.some((y) => reibt(x, y))) W.push(x); } return W.sort((a, b) => a - b); }
  /** Um wie viele Halbtöne (−5 … 6) rückt ein Akkord p (0…11), damit er in die Musik passt? So wenige wie möglich */
  _ruecke(p) { const K = this.tonart(); if (!K) return 0; let b = 0, w = Infinity; for (let d = -5; d <= 6; d++) { let k = Math.abs(d) * 0.05; for (const x of p) { const y = mod(x + d, 12); if (!K.S.includes(y)) k++; if (K.T.includes(y)) k -= 0.3; else if (K.T.some((q) => reibt(q, y))) k += 0.7; } if (k < w - 1e-9) { w = k; b = d; } } return b; }

  /**
   * Ein Instrument spielt einen Ton. m: Tonhöhe (60 = c1) oder, bei einer Bank, der Name; v: Stärke; in_: später (s); l: Dauer; ein: Anschwellen (s); hall: Anteil;
   * pan: −1 links … 1 rechts; gleit: [Halbtöne, s] rutscht von dort in den Ton; ziel: Knoten statt des Ausgangs. Fehlt der Ton, wird er geholt
   */
  async spiel(i, m, v, { in_ = 0, l = 2, ein = 0.004, hall = 0.6, pan = 0, gleit = null, ziel = null } = {}) {
    const c = this.c, bank = this.bank; if (!c || !bank || v < 0.004) return; const B = namen(i), t = c.currentTime + in_ + 0.005; if (B) m = B.indexOf(m); else { const [u, o] = umfang(i); while (m < u) m += 12; while (m > o) m -= 12; } let G = bank.nah(i, Math.round(m), (this.nr = (this.nr || 0) + 1)); if (!G) { G = await bank.ton(i, Math.round(m)).catch(() => null); if (!G || !this.c || c.currentTime > t + GEDULD) return; }
    const s = c.createBufferSource(), g = c.createGain(), w = c.createGain(), p = pan && c.createStereoPanner ? c.createStereoPanner() : null, t0 = Math.max(t, c.currentTime + 0.003), r = B ? 1 : (440 * 2 ** ((m - 69) / 12)) / G.f; s.buffer = G.b; s.playbackRate.value = r; if (gleit) { s.playbackRate.setValueAtTime(r * 2 ** (gleit[0] / 12), t0); s.playbackRate.setTargetAtTime(r, t0 + gleit[1] * 0.2, gleit[1] / 4); } if (G.e > 0) { s.loop = true; s.loopStart = G.a; s.loopEnd = G.e; }
    v *= G.v * (G.stereo ? 1 : 1.18); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + ein); w.gain.value = hall; s.connect(g); let a = g; if (p) { p.pan.value = klemm(pan, -1, 1); g.connect(p); a = p; } a.connect(ziel || this.s.master); if (this.s.reverb?.input) { a.connect(w); w.connect(this.s.reverb.input); } s.onended = () => { for (const x of [s, g, p, w]) x?.disconnect(); }; s.start(t0, G.von); if (!B) { g.gain.setTargetAtTime(0, t0 + Math.max(ein, l * 0.35), l * 0.22); s.stop(t0 + l * 1.7 + 0.3); }
  }
  /** Stufe i (auch negativ) der Leiter, die zur Musik passt, gezählt ab der Höhe ab (Hertz). Höhere Stufen klingen höher, und solange ein Stück spielt, bleibt jede Stufe derselbe Ton. Sonst wie ton */
  stufe(ab, i, v, l, hell, in_) { const L = this.leiter(), n = L.length, a = Math.round(hoehe(ab)) - 1, o = 12 * Math.floor(a / 12), k = L.filter((x) => x + o < a).length + Math.round(i); this.ton(hertz(L[mod(k, n)] + o + 12 * Math.floor(k / n)), v, l, hell, in_); }
  /** Ein Ton, genau in dieser Höhe. f: Frequenz, v: Lautstärke, l: Länge in Sekunden, hell 0…1, in_: später (s) */
  ton(f, v = 0.2, l = 2.2, hell = 0.5, in_ = 0) {
    if (!this.c) return; const m = hoehe(f), k = klemm(v * 6, 0, 1.4); if (f < 70) { this.spiel('baesse', m, 0.95 * k, { in_, l: l * 1.1, ein: 0.12 }); this.spiel('trommel', 'granleise', 0.7 * k, { in_ }); return; }
    if (hell > 0.7) { this.spiel('celesta', m, 1.3 * k, { in_, l }); this.spiel('glockenspiel', m + 12, 0.4 * k, { in_, l }); } else { this.spiel('harfe', m, 0.62 * k, { in_, l }); if (m >= 49) this.spiel('vibraphon', m, 0.7 * k, { in_: in_ + 0.006, l }); else this.spiel('marimba', m, 0.5 * k, { in_, l }); }
    if (l > 1.5) { const g = klemm(m, 57, 90); this.spiel(m < 57 ? 'celli' : 'glas', m < 57 ? m : g, 0.42 * k, { in_: in_ + 0.03, l: l * 0.9, ein: 0.35, hall: 0.9 }); }
  }
  /** Ein Akkord: L sind Halbtöne über grund (Hertz), von unten nach oben. Er rückt in die Tonart der Musik, rollt auf, schwillt an und klingt l Sekunden */
  akkord(grund, L, v = 0.14, l = 4.5) {
    if (!this.c || !L?.length) return; const g0 = Math.round(hoehe(grund)), g = g0 + this._ruecke([...new Set(L.map((h) => mod(g0 + h, 12)))]), k = klemm(v * 7.5, 0, 1.2), n = L.length, takt = klemm(0.5 / n, 0.055, 0.11); let t = 0;
    L.forEach((h, i) => { this.spiel('harfe', g + h, k * (0.6 + (0.2 * i) / n), { in_: t, l: Math.max(1.6, l * 0.7) }); if (i >= n - 2) this.spiel('celesta', g + h + (g + h < 66 ? 12 : 0), k * 0.4, { in_: t + 0.015, l: l * 0.6 }); t += takt * (1 - (0.3 * i) / n); });
    // Darunter liegen die Töne selbst, in der Lage, in der ein Streichorchester sie spielt; ganz unten der Grundton
    const S = [...new Set(L.map((h) => { let m = Math.round(g + h); while (m > 79) m -= 12; while (m < 48) m += 12; return m; }))].sort((a, b) => a - b).slice(0, 5); S.forEach((m, i) => this.spiel('streicher', m, k * 0.42, { in_: 0.02 * i, l: l * 0.95, ein: Math.min(0.9, l * 0.16), hall: 0.9 })); if (n > 3) { let b = Math.round(g + L[0]); while (b > 47) b -= 12; while (b < 28) b += 12; this.spiel(b < 38 ? 'baesse' : 'celli', b, k * 0.45, { l: l * 0.9, ein: 0.25 }); }
  }
  /** Ein tiefes Summen aus Saiten und Kehlen nahe f (Hertz), das man lauter und leiser machen kann. Es liegt auf Grundton oder Quinte der Musik. @returns {function} (Stärke 0…1; null: zu Ende) */
  summ(f) {
    const bank = this.bank; if (!bank) return () => {}; const c = this.s.ctx, g = c.createGain(), K = []; g.gain.value = 0; g.connect(this.s.master); let an = true, m = Math.round(hoehe(f)); const K0 = this.tonart(); if (K0) { const r = (z) => mod(z - m + 6, 12) - 6, a = r(K0.g), b = r(K0.g + 7); m += Math.abs(b) < Math.abs(a) ? b : a; } while (m < 36) m += 12; const ein = async (i, h, v) => { const G = await bank.ton(i, h).catch(() => null); if (!G || !an) return; const s = c.createBufferSource(), a = c.createGain(); s.buffer = G.b; s.playbackRate.value = (440 * 2 ** ((h - 69) / 12)) / G.f; s.loop = true; if (G.e > 0) { s.loopStart = G.a; s.loopEnd = G.e; } a.gain.value = v * G.v; s.connect(a); a.connect(g); s.start(0, G.von); K.push(s, a); }; ein('celli', m, 0.8); ein('choru', m + 7 < 44 ? m + 19 : m + 7, 0.6);
    return (v) => { if (!an) return; if (v === null) { an = false; g.gain.setTargetAtTime(0, c.currentTime, 0.4); setTimeout(() => { for (const x of K) { try { x.stop?.(); } catch { /* schon still */ } x.disconnect(); } g.disconnect(); }, 3000); return; } g.gain.setTargetAtTime(klemm(v, 0, 1) * 0.9, c.currentTime, 0.15); };
  }
}
