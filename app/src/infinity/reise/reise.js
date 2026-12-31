// Die zweite Reise: vom Millimeter bis ins Atom, und jede Stufe wieder zurück.
//
//   Route 1   Kerbe der Muschel → Tropfen (µm) → Molekül (nm) → Atom
//   Route 2   Körpermodell (frei gewählte Stelle) → Blutgefäß (µm) → Molekül (nm) → Atom. Das Körperinnere ist ein rein virtuelles Anschauungsmodell
//   Station   eine eigene kleine Welt mit eigener Einheit: frei steuerbar, mit Ziel, Maßstab, Kennzeichnung, Speicherstand und Rückweg. Das große Bild ruht so lange
//   Kennzeichen   beobachtbar · berechnet · vereinfacht · künstlerisch. Steht immer im Bild, mit einem Satz zu Farbe, Ton, Zeit und Maß
//
// Die Reise lässt sich von überall antreten, auch aus einer Tochterwelt: Sie liegt über der Welt, aus der man kommt, und endet genau dort.

import * as THREE from '../../../vendor/three.min.js';
import { bus } from '../../core/events.js';
import { extendStrings, getLanguage, t } from '../../ui/i18n.js';
import { veil } from '../../ui/feedback.js';
import { Tropfen } from './mikro.js';
import { Koerper } from './koerper.js';
import { Molekuel } from './molekuel.js';
import { Atom } from './atom.js';

extendStrings({
  de: { irTiefer: 'Eine Stufe tiefer', irHoeher: 'Eine Stufe zurück', irHeim: 'Zurück, wo ich herkam', irTropfen: 'In den Tropfen hinein', irZiel: 'Ziel erreicht', irMass: '{n}', irBeob: 'beobachtbar', irBer: 'berechnet', irVer: 'vereinfacht', irKun: 'künstlerisch' },
  en: { irTiefer: 'One step deeper', irHoeher: 'One step back', irHeim: 'Back to where I came from', irTropfen: 'Into the drop', irZiel: 'Goal reached', irMass: '{n}', irBeob: 'observable', irBer: 'computed', irVer: 'simplified', irKun: 'artistic' },
});
export const ROUTEN = { 1: ['tropfen', 'molekuel', 'atom'], 2: ['koerper', 'gefaess', 'molekuel', 'atom'] };
const ART = { tropfen: (R) => new Tropfen(R, 'tropfen'), gefaess: (R) => new Tropfen(R, 'gefaess'), koerper: (R) => new Koerper(R), molekuel: (R) => new Molekuel(R), atom: (R) => new Atom(R) }, FACH = 'terra.infinity.reise', klemm = (x, a, b) => (x < a ? a : x > b ? b : x), warte = (ms) => new Promise((r) => setTimeout(r, ms));

export class Reise {
  constructor(app) { this.app = app; this.an = false; this.st = null; this.s = { route: 1, i: 0, stand: {}, ziel: {}, wahl: 'hand', offen: false }; const j = this._lies(); if (j) this.s = j; this.camera = new THREE.PerspectiveCamera(58, 1, 0.05, 2000); this.gier = 0; this.neig = 0; this.zoom = 1; this.t = 0; }
  get I() { return this.app.infinity; } get de() { return getLanguage() === 'de'; } get liste() { return ROUTEN[this.s.route]; } get name() { return this.liste[this.s.i]; }

  // ─────────────────────────────────────────────────────────────────────── Antreten ──
  /** route 1 oder 2; i: Station; her: { zurueck } was am Ende geschieht */
  async los({ route = 1, i = 0, her = null, neu = true } = {}) {
    if (this.an || this.geht) return false; this.geht = true; this.her = her; this.app.genesis?.spiel?._redeZu?.(); this.s.route = route; this.s.i = klemm(i, 0, ROUTEN[route].length - 1); if (neu) this.s.stand = {}; await this._schleier(); this.an = true; const A = this.app.avatars; this._alt = { fig: A.local?.root?.visible }; if (A.local?.root) A.local.root.visible = false; document.body.dataset.klein = 'reise'; this.app.engine.klein = this; this._stelle(); this.s.offen = true; this.sichere(); await warte(350); veil.hide(); this.geht = false; bus.emit('reise:an', { route }); return true;
  }
  fortsetzen(her = null) { return this.s.offen ? this.los({ route: this.s.route, i: this.s.i, her, neu: false }) : Promise.resolve(false); }
  async _schleier() { await veil.show({ kicker: '', name: '', meta: '' }); }
  _stelle(von = 0) { this.st?.weg(); this.st = ART[this.name](this); this.st.baue(); { const b = this.st.blick || [0, 0, 0], p = this.st.p, d = [b[0] - p.x, b[1] - p.y, b[2] - p.z], l = Math.hypot(...d) || 1; this.gier = Math.atan2(d[0], -d[2]); this.neig = Math.asin(d[1] / l); this.zoom = 1; } const z = this.s.stand[this.name]; if (z) try { this.st.lies(z); } catch { /* dann von vorn */ } if (von) this.st.kommt?.(von); this.ganz = this.st.grund; this._tafel(); }
  async tiefer() { return this._schritt(1); } async hoeher() { return this.s.i === 0 ? this.heim() : this._schritt(-1); }
  async _schritt(d) { if (this.geht || !this.an) return false; const n = this.s.i + d; if (n < 0 || n >= this.liste.length) return false; this.geht = true; this.merke(); await this._schleier(); this.s.i = n; this._stelle(d); this.sichere(); await warte(250); veil.hide(); this.geht = false; bus.emit('reise:station', { name: this.name, d }); return true; }
  /** Heim: genau dorthin, wo die Reise begann. Das große Bild lag so lange still */
  async heim() { if (!this.an || this.geht) return false; this.geht = true; this.merke(); await this._schleier(); this.st?.weg(); this.st = null; this.an = false; this.ganz = null; const A = this.app.avatars; if (A.local?.root && this._alt?.fig !== false) A.local.root.visible = true; delete document.body.dataset.klein; if (this.app.engine.klein === this) this.app.engine.klein = null; this.el?.remove(); this.el = null; this.s.offen = false; this.sichere(); const h = this.her; this.her = null; await h?.zurueck?.(); await warte(200); veil.hide(); this.geht = false; bus.emit('reise:aus', {}); return true; }
  merke() { if (this.st) this.s.stand[this.name] = this.st.zustand(); this.sichere(); }
  erreicht(was) { const k = this.name; if (this.s.ziel[k]) return; this.s.ziel[k] = Date.now(); this.sichere(); this.app.genesis?.spiel?.sage?.(was || t('irZiel'), 6500); this._tafel(); bus.emit('reise:ziel', { name: k }); }

  // ─────────────────────────────────────────────────── Dieselben Eingaben, eigener Rahmen ──
  steuere(dt, inp) { this.t += dt; const e = this.st; if (!e || this.geht) return; this.gier += inp.lookX || 0; this.neig = klemm(this.neig - (inp.lookY || 0), -1.35, 1.35); if (inp.zoom !== 1) this.zoom = klemm(this.zoom * inp.zoom, 0.45, 2.6); e.steuere(Math.min(dt, 0.1), inp); if ((this._sT = (this._sT || 0) + dt) > 4) { this._sT = 0; this.merke(); } }
  figur() { /* Hier ist man, was die Station aus einem macht */ }
  kamera(dt) { const c = this.camera, G = this.app.engine.camera; c.aspect = G.aspect; c.fov = this.app.rig._fovBase || G.fov; c.updateProjectionMatrix(); this.st?.kamera(c, dt); c.updateMatrixWorld(); return 0.05; }
  vorher() { if (this.st) this.st.szene.environment = this.app.engine.scene.environment; }
  zeichne(r, gross) { if (!this.st) return; const k = this.camera; k.projectionMatrix.elements[8] = gross.projectionMatrix.elements[8]; k.projectionMatrix.elements[9] = gross.projectionMatrix.elements[9]; k.projectionMatrixInverse.copy(k.projectionMatrix).invert(); r.render(this.st.szene, k); }
  /** Blickrichtung und rechts aus Gier und Neigung */
  richtung() { const c = Math.cos(this.neig); return [Math.sin(this.gier) * c, Math.sin(this.neig), -Math.cos(this.gier) * c]; }
  rechts() { return [Math.cos(this.gier), 0, Math.sin(this.gier)]; }

  nah(nah) { const P = this.app.player.pos, F = this.I.fischerin; if (this.an) { nah.length = 0; for (const [was, tu] of this.st?.nah() || []) nah.push({ x: P.x, y: P.y + 1, z: P.z, r: 1, was, tu }); return true; } if (F.an && F.phase === 'kerbe' && F.amTropfen?.()) nah.push({ x: P.x, y: P.y + 1, z: P.z, r: 1, was: 'irTropfen', tu: () => F.inDenTropfen() }); return false; }

  // ───────────────────────────────────────────────────────────────────────── Tafel ──
  _tafel() {
    this.el?.remove(); const e = this.st, i = e.info(), de = this.de, el = (this.el = document.createElement('div')); el.className = 'if-reise'; const E = (n, k, x) => { const q = document.createElement(n); if (k) q.className = k; if (x !== undefined) q.textContent = x; return q; }, N = { beob: t('irBeob'), ber: t('irBer'), ver: t('irVer'), kun: t('irKun') }; const kopf = E('div', 'if-reise-kopf'); kopf.append(E('b', '', i.name), E('span', 'if-reise-mass', i.mass)); const balken = E('div', 'if-reise-balken'); balken.append(E('i', ''), E('span', '', '')); this.balken = balken; const chips = E('div', 'if-reise-art'); for (const [k, x] of i.art) { const c = E('span', `if-art-${k}`, `${N[k]}: ${x}`); chips.append(c); }
    const mehr = E('details', ''); mehr.append(E('summary', '', de ? 'Was ist hier echt?' : 'What is real here?'), chips, E('p', '', i.satz)); const ziel = E('p', 'if-reise-ziel', this.s.ziel[this.name] ? `✓ ${i.ziel}` : i.ziel); this.zielEl = ziel; const T = E('div', 'if-reise-tasten'), taste = (x, tu, an = true) => { const b = E('button', 'ghost', x); b.type = 'button'; b.disabled = !an; b.addEventListener('click', tu); T.append(b); return b; }; for (const [x, tu] of i.tasten || []) taste(x, tu); taste(this.s.i === 0 ? (de ? 'Zurück' : 'Back') : de ? 'Stufe zurück' : 'Step back', () => this.hoeher()); if (this.s.i < this.liste.length - 1) taste(de ? 'Stufe tiefer' : 'Step deeper', () => this.tiefer()); if (this.s.i > 0) taste(de ? 'Ganz zurück' : 'All the way back', () => this.heim()); el.append(kopf, balken, ziel, T, mehr); document.body.append(el);
  }
  /** Maßstabsbalken: so viele Einheiten sind so breit im Bild */
  balkenZeige(proPixel, einheit) { const b = this.balken; if (!b || (this._bT = (this._bT || 0) + 1) % 12) return; const ziel = 90 * proPixel, p = 10 ** Math.floor(Math.log10(ziel)), n = [1, 2, 5, 10].map((k) => k * p).filter((x) => x <= ziel * 1.4).at(-1) || p; b.firstChild.style.width = `${(n / proPixel).toFixed(0)}px`; b.lastChild.textContent = `${n.toLocaleString(this.de ? 'de-DE' : 'en-US', { maximumFractionDigits: 3 })} ${einheit}`; }

  sichere() { try { localStorage.setItem(FACH, JSON.stringify({ v: 1, ...this.s })); } catch { /* der letzte Stand bleibt */ } }
  _lies() { try { const j = JSON.parse(localStorage.getItem(FACH) || 'null'); if (j?.v !== 1 || !ROUTEN[j.route]) return null; return { route: j.route, i: klemm(j.i | 0, 0, ROUTEN[j.route].length - 1), stand: j.stand && typeof j.stand === 'object' ? j.stand : {}, ziel: j.ziel && typeof j.ziel === 'object' ? j.ziel : {}, wahl: ['hand', 'auge', 'ohr'].includes(j.wahl) ? j.wahl : 'hand', offen: !!j.offen }; } catch { return null; } }
}
