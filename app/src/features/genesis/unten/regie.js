// Die Regie der Angst. Sie entscheidet, wann nichts geschieht – denn das ist meistens das Schlimmste.
//
// Angst wächst in Wellen: Stille, dann ein Geräusch, das man sich auch eingebildet haben könnte, dann eines, das man sich
// nicht eingebildet hat. Danach kommt etwas, oder es kommt nicht. Auf jede Spitze folgt Ruhe, sonst stumpft man ab.
//
// Und sie lernt. Nach jedem Vorfall sieht sie nach, was der Mensch tut: reißt er den Blick herum, bleibt er stehen, rennt er,
// macht er das Licht aus? Was wirkt, kommt öfter wieder, aber nie zweimal hintereinander. Gelernt wird nur auf diesem Gerät.

/** Diese hier sind Schreckmomente: selten, nur in den richtigen Augenblick hinein, und danach ist lange Ruhe */
const SCHRECK = new Set(['szene', 'steht', 'scheibe', 'krach', 'bildfall', 'decke', 'spiegel']), ABSTAND = 150;
const R = Math.random, klemm = (x, a, b) => (x < a ? a : x > b ? b : x);
/** Vorfälle: ab welcher Spannung, wie lange Pause danach (s), Wirkung auf die Spannung */
export const VORFAELLE = {
  klopfen: [0, 60, 0.12], steine: [0, 45, 0.1], tropfstille: [0.1, 80, 0.08], holz: [0.1, 60, 0.16], echo: [0.15, 90, 0.18], atem: [0.35, 80, 0.26], fluestern: [0.3, 70, 0.24], lampen: [0.25, 110, 0.3], schatten: [0.3, 75, 0.3], statue: [0.1, 40, 0.24], ruf: [0.3, 150, 0.22], schritteOben: [0.05, 55, 0.16], tuerZu: [0.25, 70, 0.3], tuerAuf: [0.15, 60, 0.22], pendel: [0.1, 80, 0.12], klavier: [0.12, 150, 0.2], stuhl: [0.1, 50, 0.14], spur: [0.1, 90, 0.16], hand: [0.12, 80, 0.18], zugluft: [0, 70, 0.1], lichtAus: [0.4, 130, 0.36], vorbei: [0.3, 90, 0.26], geher: [0.02, 60, 0.18], fenster: [0.02, 80, 0.24], nest: [0, 60, 0.12], rand: [0.18, 70, 0.26], spiegel: [0.05, 40, 0.34], uhrzeit: [0.35, 400, 0.3], gong: [0.1, 600, 0.2], steht: [0.35, 420, 0.5], scheibe: [0.25, 260, 0.36], krach: [0.25, 240, 0.4], bildfall: [0.15, 150, 0.26], decke: [0.4, 300, 0.45], szene: [0.12, 170, 0.4], blitz: [0.1, 130, 0.24], jagd: [0.55, 100, 0.4],
};

export class Regie {
  /** @param {object} o { stand: gelernte Gewichte, tu: { name: () => boolean } was die Welt davon ausführen kann, ruhig: weniger Schreck } */
  constructor({ stand = null, tu, ruhig = false, wirkung = null }) { this.wirkung = wirkung; this.tu = tu; this.ruhig = ruhig; this.w = {}; for (const k of Object.keys(VORFAELLE)) this.w[k] = klemm(Number(stand?.[k]) || 1, 0.25, 4); this.t = 0; this.spannung = 0.05; this.phase = 'ruhe'; this.bis = 26 + 14 * R(); this.war = {}; this.letzt = ''; this.mess = null; this.uebung = 0; }
  get stand() { return Object.fromEntries(Object.entries(this.w).map(([k, v]) => [k, Number(v.toFixed(2))])); }

  /** Ist es wieder Zeit für einen Schreck? Nie in der sanften Stufe, nie kurz hintereinander, nie, wenn man ohnehin schon rennt */
  reif() { return !this.ruhig && this.t - (this.schreckT ?? -60) > ABSTAND && this.phase !== 'abklang'; }
  /** Nach einem Schreck fällt die Spannung, und eine Weile geschieht nichts */
  geschreckt() { this.schreckT = this.t; this.pause = this.t + 16 + 14 * R(); this.spannung = Math.max(this.spannung, 0.85); this._phase('abklang', 34 + 20 * R()); }
  /**
   * @param {number} dt @param {object} S { nah: Abstand zum nächsten Verfolger, jagt: wird gejagt, dreh: wie schnell sich der Blick dreht (rad/s), tempo, tarnt, sicher, tief 0…2 }
   */
  update(dt, S) {
    this.t += dt; const druck = S.jagt ? 1 : klemm(1 - (S.nah - 5) / 24, 0, 0.75), soll = Math.max({ ruhe: 0.06, aufbau: 0.5 + 0.12 * S.tief, spitze: 0.95, abklang: 0.18 }[this.phase] * (S.sicher ? 0.3 : 1), druck); this.spannung += (soll - this.spannung) * (1 - Math.exp(-dt * (soll > this.spannung ? (S.jagt ? 1.6 : 0.045 + 0.02 * S.tief) : 0.09)));
    if (S.jagt && this.phase !== 'spitze') this._phase('spitze', 40); if (this.t > this.bis) this._phase({ ruhe: 'aufbau', aufbau: 'spitze', spitze: 'abklang', abklang: 'ruhe' }[this.phase]);
    // Wie stark hat er auf den letzten Vorfall reagiert?
    this.uebung = this.uebung * Math.exp(-dt * 0.05) + dt * Math.min(3, S.dreh); if (this.mess) { const m = this.mess; m.dreh = Math.max(m.dreh, S.dreh); m.halt ||= m.tempo > 0.8 && S.tempo < 0.3; m.lauf ||= m.tempo < 3 && S.tempo > 4; m.licht ||= !m.tarn && S.tarnt; if (this.t > m.t + 3.4) { const r = Math.min(1.5, m.dreh / 2.6) + (m.halt ? 0.6 : 0) + (m.lauf ? 0.7 : 0) + (m.licht ? 0.8 : 0); if (this.w[m.k] !== undefined) this.w[m.k] = klemm(this.w[m.k] * 0.78 + 0.22 * (0.35 + 1.5 * r), 0.25, 4); this.wirkung?.(m.k, Math.min(1.5, r), m.id); this.mess = null; } }
    if (S.sicher) this.war_ = true; else if (this.war_) { this.war_ = false; this.frei = this.t; } if (S.jagt || S.sicher || this.t < (this.pause || 8)) return null; const T = this.phase === 'ruhe' ? 0.012 : this.phase === 'abklang' ? 0.006 : this.phase === 'aufbau' ? 0.055 + 0.04 * this.spannung : 0.12; if (R() > T * dt * 1.0 + (this.t - (this.vor || 0) > 34 && this.phase === 'aufbau' ? 0.02 : 0)) return null; return this.wirf(S);
  }
  /** Ab jetzt zusehen, was der Mensch tut: beim Höhepunkt einer Szene, beim ersten Anblick eines Jägers. id: was da wirkt */
  miss(k, id, S = {}) { this.mess = { k, id, t: this.t, dreh: 0, tempo: S.tempo ?? 0, tarn: !!S.tarnt }; }
  _phase(p, lang = null) { this.phase = p; this.bis = this.t + (lang ?? { ruhe: 22 + 26 * R(), aufbau: 45 + 50 * R(), spitze: 16 + 14 * R(), abklang: 20 + 14 * R() }[p] * (this.ruhig ? 1.5 : 1)); }
  /** Sucht einen Vorfall aus und lässt ihn geschehen */
  wirf(S) {
    const L = Object.entries(VORFAELLE).filter(([k, [ab, pause]]) => this.tu[k] && k !== this.letzt && this.spannung >= ab - 0.12 * S.tief && this.t - (this.war[k] ?? -999) > pause && (k !== 'jagd' || (this.phase === 'spitze' && !this.ruhig)) && (!SCHRECK.has(k) || this.reif())); const gut = S.still > 2.5 || (this.frei && this.t - this.frei > 12 && this.t - this.frei < 50) ? 3 : 1, G = (k) => this.w[k] * (k === 'jagd' ? 3 : k === 'szene' ? 2.4 * gut : SCHRECK.has(k) ? 0.7 * gut : 1); let s = L.reduce((q, [k]) => q + G(k), 0) * R(); for (const [k, v] of L) { s -= G(k); if (s > 0) continue; this.war[k] = this.t; if (!this.tu[k]()) { this.war[k] = this.t - v[1] * 0.7; return null; } this.letzt = k; this.vor = this.t; this.pause = this.t + 5 + 7 * R(); this.spannung = klemm(this.spannung + v[2], 0, 1); this.mess = { k, t: this.t, dreh: 0, tempo: S.tempo, tarn: S.tarnt }; if (SCHRECK.has(k)) this.geschreckt(); return k; } return null;
  }
}
