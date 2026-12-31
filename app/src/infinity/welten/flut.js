// Ebbe und Flut an der Kalkküste.
//
// Zweimal am Tag läuft das Wasser ab: Niedrigwasser um 7 und um 19 Uhr, Hochwasser um 1 und um 13 Uhr. Nur der Spiegel bewegt sich, der Grund bleibt, wo er ist. Was davon abhängt:
// der Weg unter dem Steg, die Fähre, wer abends drüben sitzt, wo man schwimmt und wo man geht.
export const HUB = 1.15;
/** Wasserstand gegen die alte feste Linie [m], immer ≤ 0 */
export const stand = (uhr) => -0.5 * HUB * (1 - Math.cos(((uhr - 1) / 12) * 2 * Math.PI));
/** Stunden bis zum nächsten Niedrigwasser */
export const bisEbbe = (uhr) => ((7 - uhr) % 12 + 12) % 12;
export class Flut {
  constructor(app) { this.app = app; this.an = true; this.y = 0; this.fest = null; }
  get place() { return this.app.genesis?.spiel?.place || null; }
  get uhr() { return this.app.genesis?.spiel?.schoepf?.region?.uhr ?? this.place?.uhr ?? 12; }
  /** So tief, dass man unter dem Steg gehen kann */
  get ebbe() { return this.place?.welt === 'w0' && this.y < -0.8; }
  /** steigt es gerade? */
  get steigt() { const u = this.uhr; return stand(u + 0.05) > stand(u); }
  frame(dt) {
    const p = this.place; if (!p || p.welt !== 'w0' || !p.terrain?.meer) { this.p = null; return; } const soll = this.fest ?? (this.an ? stand(this.uhr) : 0); if (this.p !== p) { this.p = p; this.y = soll; } else { const v = Math.abs(soll - this.y) > 0.4 ? 0.5 : 0.06; this.y += Math.max(-v * dt, Math.min(v * dt, soll - this.y)); }
    p.flut = this.y; const M = p.terrain.meer; M.sea = (p.snap.land.sea || 0) + this.y; const T = p.meer?.tiere; if (T) T.sea = M.sea;
  }
  /** Bis zur nächsten Ebbe vorrücken (Gezeitenpfahl am Anleger) */
  async warte() { const S = this.app.genesis?.spiel?.schoepf; if (!S || this.place?.welt !== 'w0') return false; S.wetter.uhr(this.uhr < 7 || this.uhr >= 19.2 ? 6.6 : 18.6); this.p = null; return true; }
}
