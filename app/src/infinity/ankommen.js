// Ankommen, wo man war – und nie unter dem, worauf man stand.
//
// Bauwerke laden nach dem Gelände. Wer auf einem Steg oder im oberen Zimmer gespeichert hat, stand nach dem Laden darum bisher auf dem Grund darunter, manchmal eingezwängt unter den Bohlen.
//   Merken     alle anderthalb Sekunden: Welt, Ort und, wenn man auf einem Bauwerk steht, die Höhe
//   Halten     nach dem Laden bleibt die Figur auf der gemerkten Höhe, bis das Bauwerk trägt, höchstens zwölf Sekunden
//   Nachsehen  Ist über dem Kopf zu wenig Platz, sobald alles steht, tritt sie auf die Fläche darüber oder an die nächste freie Stelle. Das zählt als Rettung und wird notiert
import { bus } from '../core/events.js';

const FACH = 'terra.infinity.steht';
export class Ankommen {
  constructor(app) { this.app = app; this.halte = null; this.neu = false; this.t = 0; this.zahl = { gehalten: 0, gehoben: 0, versetzt: 0 }; bus.on('dinge:betreten', ({ fach }) => { this.neu = true; this.t = 0; this.fach = fach; this.halte = null; this.fertig = false; }); }
  get C() { return this.app.world.collision; }
  _lies() { try { const j = JSON.parse(localStorage.getItem(FACH) || 'null'); return j && [j.x, j.z].every(Number.isFinite) ? j : null; } catch { return null; } }
  /** Tragen die Bauwerke im Umkreis schon? */
  steht(weit = 26) { const B = this.app.genesis?.spiel?.bauh, P = this.app.player.pos; if (!B) return true; const w = B._welt(); return B.s.L.every((b) => { if (b.w !== w || b.f < 1 || Math.hypot(b.x - P.x, b.z - P.z) - (b.R || 0) > weit) return true; const R = B.R.get(b.i); return !!(R?.fest?.neu || R?.nah?.fest?.neu || R?.kaputt > 2 || (b.was === 'plan' && R?.weit)); }); }
  frame(dt) {
    const app = this.app, P = app.player, C = this.C; if (app.state !== 'world' || !app.world.own || !P.spawned || !C) return; this.t += dt; if (this.neu) { this.neu = false; const j = this._lies(), g = app.world.ground(P.pos.x, P.pos.z); if (j && j.w === this.fach && Number.isFinite(j.y) && Math.hypot(j.x - P.pos.x, j.z - P.pos.z) < 1.6 && j.y > g + 0.25) { this.halte = j.y; P.pos.x = j.x; P.pos.z = j.z; this.zahl.gehalten++; } }
    if (this.halte !== null) { const f = C.roofAt(P.pos.x, P.pos.z, this.halte + 0.35); if (Math.abs(f - this.halte) < 0.3) { P.pos.y = f; this._ruhe(P); this.halte = null; this.fertig = true; } else if (this.t < 12 && !this.steht(12)) { P.pos.y = this.halte; this._ruhe(P); } else this.halte = null; return; }
    if (!this.fertig && this.t > 0.6 && this.t < 30 && this.steht()) { this.fertig = true; this._sieh(P, C); }
    if (P.mode === 'walk' && !app.infinity.klein && !app.guide?.active && (this._s = (this._s || 0) + dt) > 1.5) { this._s = 0; const g = app.world.ground(P.pos.x, P.pos.z), r = (x) => Math.round(x * 1000) / 1000; try { localStorage.setItem(FACH, JSON.stringify({ w: app.infinity.dinge.fach, x: r(P.pos.x), z: r(P.pos.z), y: P.pos.y > g + 0.25 ? r(P.pos.y) : null })); } catch { /* dann eben auf dem Grund */ } }
  }
  _ruhe(P) { P.vel.x = P.vel.y = P.vel.z = 0; if (P.mode !== 'walk') P._setMode?.('walk'); }
  /** Alles trägt: Passt die Figur hier hin? */
  _sieh(P, C) {
    if (!C.decke || P.mode !== 'walk' || this.app.genesis?.spiel?.place?.innen || /^w9\d/.test(String(this.app.genesis?.spiel?.place?.welt || ''))) return; /* Dunkelküste, Welten in Welten und Welten in Dingen stellen ihre Gäste selbst hin: unter die Luke, vor das Tor */ const H = P.hoehe, x = P.pos.x, z = P.pos.z, y = P.pos.y, o = C.decke(x, z, y + 0.3 * H, P.halb * 0.8); if (o - y >= H * 0.985) return; const oben = C.roofAt(x, z, y + 2.4 * H); if (oben > y + 0.3 && C.decke(x, z, oben + 0.3 * H, P.halb * 0.8) - oben > H) { P.pos.y = oben; this._ruhe(P); this.zahl.gehoben++; } else { const f = this.app.infinity.groesse.freierOrt(H, 40); if (f) { this.app.infinity.groesse._hin(f); this.zahl.versetzt++; } } bus.emit('halt:ankunft', { x, z }); this.app.rig.snap?.(P);
  }
}
