// Welche Darstellung gilt? Von Hand oder von GENESIS gewählt, auf diesem Gerät und nach eigener Messung.
//
//   Lage       unter Dach oder draußen, ruhig oder rasch gedreht: vier Fälle
//   Messung    in jeder Lage reihum ein Stück je Darstellung, zweimal herum. Verglichen wird, wie lange ein Bild bei gleicher Feinheit braucht
//   Wahl       etwas anderes als „Alles neu“ gilt nur, wo es wenigstens 6 % spart, und zwar in zwei getrennten Messungen hintereinander
//   Vorsicht   in kleinen Welten, unter Wasser, im Film, auf der sparsamen Stufe und nach einem Sprung der Kamera wird immer alles neu gerechnet
//
// Ohne Messung gewinnt „Alles neu“. Nichts davon verlässt das Gerät.
import { bewegtes, einbau } from './vergleich.js';

const FACH = 'terra.infinity.bild', STUECK = 45, WEG = 8, SPART = 0.06, RUHE = 90000, ARM = ['echt', 'foto', 'fern'], mittel = (L) => { const q = L.slice().sort((a, b) => a - b); return q.length ? q[q.length >> 1] : NaN; };
export const WAHL = { echt: 'Alles neu', foto: 'Aus Aufnahmen', fern: 'Vorgelegte Ferne', selbst: 'GENESIS wählt' };
export const LAGEN = { dr: 'draußen, ruhiger Blick', ds: 'draußen, rasche Drehung', ir: 'drinnen, ruhiger Blick', is: 'drinnen, rasche Drehung' };

export class Bildwahl {
  constructor(app) { this.app = app; this.art = 'echt'; this.T = {}; this.m = null; this.lage = 'dr'; this.w = null; this._beweglich = () => bewegtes(app); try { const j = JSON.parse(localStorage.getItem(FACH) || 'null'); if (j && WAHL[j.art]) { this.art = j.art; this.T = j.T && typeof j.T === 'object' ? j.T : {}; } } catch { /* Vorgabe */ } }
  sichere() { try { localStorage.setItem(FACH, JSON.stringify({ art: this.art, T: this.T })); } catch { /* gilt bis zum Schließen */ } }
  setze(art) { if (!WAHL[art]) return; this.art = art; this.m = null; if (art === 'echt') this._gilt('echt'); this.sichere(); }
  vergiss() { this.T = {}; this.m = null; this.sichere(); }
  get geht() { const e = this.app.engine, a = this.app; return e.usePost && e.tierId !== 'low' && !e.klein && !a.infinity.klein && !a.infinity.mit?.laeuft && a.state === 'world' && !e._p?.under; }
  _gilt(art) { const v = this.app.engine.vorlage; if (art === 'echt' && !v) return; const V = einbau(this.app); if (V.art !== art) V.setze(art); if (art === 'foto') V.pflege(this.app.engine.camera.position, this._beweglich); }
  /** Jedes Bild. Gemessen wird die wirkliche Zeit seit dem letzten */
  bild() {
    if (this.art === 'echt') return; const jetzt = performance.now(), ms = jetzt - (this._t ?? jetzt - 16); this._t = jetzt; if (!this.geht) { this._gilt('echt'); this.m = null; return; }
    const e = this.app.engine, c = e.camera, q = c.quaternion, p = c.position, V = e.vorlage; if (this.w) { const d = Math.abs(this.w[0] * q.x + this.w[1] * q.y + this.w[2] * q.z + this.w[3] * q.w), dreh = (2 * Math.acos(Math.min(1, d)) * 1000) / Math.max(4, ms), weg = Math.hypot(p.x - this.w[4], p.y - this.w[5], p.z - this.w[6]); if (weg > 6 || dreh > 40) V?.schnitt(); if (weg > 60) V?.leere(); this._d = (this._d ?? 0) + (dreh - (this._d ?? 0)) * 0.12; } this.w = [q.x, q.y, q.z, q.w, p.x, p.y, p.z];
    if (this.art !== 'selbst') { this._gilt(this.art); return; } if ((this._z = (this._z || 0) + 1) % 10 === 0) { const C = this.app.world?.collision, dach = C?.strahl ? C.strahl({ x: p.x, y: p.y + 0.1, z: p.z }, { x: p.x, y: p.y + 9, z: p.z }) < 1 : false; this.lage = (dach ? 'i' : 'd') + ((this._d ?? 0) > 0.7 ? 's' : 'r'); }
    const l = this.lage, t = this.T[l]; if (this.m && this.m.l !== l) this.m = null;
    if (!this.m) { if (t && Date.now() - t.zeit < (t.sicher ? 10 * RUHE : RUHE)) { this._gilt(t.wahl); return; } this.m = { l, k: 0, n: 0, A: ARM.map(() => []) }; }
    // Messen: reihum, zweimal. Die ersten Bilder nach jedem Wechsel zählen nicht, und auch keines, in dem gerade aufgenommen wird
    const m = this.m, arm = m.k % ARM.length; this._gilt(ARM[arm]); if (ARM[arm] === 'foto' && (!e.vorlage.L.length || e.vorlage.Q.length)) { m.n = Math.min(m.n, WEG); if ((m.warte = (m.warte || 0) + 1) > 600) this.m = null; return; } if (++m.n > WEG && ms < 250) { const f = e.governor?.ratio || 1; m.A[arm].push(ms / (f * f)); } if (m.n < STUECK) return; m.n = 0; if (++m.k < 2 * ARM.length) return;
    const M = m.A.map(mittel), i = M[1] <= M[2] ? 1 : 2, g = (M[0] - M[i]) / M[0], wahl = g > SPART ? ARM[i] : 'echt', alt = t?.gemessen; this.T[l] = { wahl: wahl !== 'echt' && alt !== wahl ? 'echt' : wahl, gemessen: wahl, sicher: alt === wahl, ms: M.map((x) => +x.toFixed(2)), zeit: Date.now(), n: (t?.n || 0) + 1 }; this.m = null; this.sichere();
  }
  /** Ein Satz je Lage für das Menü */
  tafel() { return Object.entries(LAGEN).map(([l, n]) => { const t = this.T[l]; return [n, t?.ms ? `${WAHL[t.wahl]}${t.sicher ? '' : ', noch nicht bestätigt'} (${ARM.map((a, i) => `${WAHL[a]} ${t.ms[i].toLocaleString('de-DE')}`).join(', ')} Millisekunden)` : 'noch nicht gemessen']; }); }
}
