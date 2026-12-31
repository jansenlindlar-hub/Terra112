// Wer einem am Brett gegenübersitzt. Unten der Erste: die älteste Fassung der Krake, die man selbst ist – dieselbe Gestalt, sehr alt, sehr hager, die Haut wie
// Asche, um den Hals eine Krause. „Sie haben dir eine schöne Haut gegeben. Mir auch. Damals.“ Oben ein Geist der Familie, so wie er in der Welt umhergeht (flora.js), nur sitzt er jetzt.
//
// Beide können dasselbe: da(dt, …) zeichnet sie, blick(punkt) richtet die Augen, greif(punkt) setzt ein Licht, sprich(satz).

import * as THREE from '../../../../vendor/three.min.js';
import { KRAKE, pruefe, pruefeKleid } from '../../../avatar/bauplan.js';
import { getLanguage } from '../../../ui/i18n.js';

/** Der Erste: ein schmaler, eingefallener Mantel, schwere Lider über waagrechten Pupillen, zwischen den Armen eine Haut wie ein altes Gewand */
export const DER_ERSTE = pruefe({
  ...KRAKE, name: 'Der Erste', rumpf: { ...KRAKE.rumpf, lang: 2.6, dick: 0.22, profil: [0.7, 0.86, 0.94, 1, 0.96, 0.74, 0.3], flach: 0.95, bogen: 0.8, hoch: 0.58, weich: 0.25 },
  augen: { ...KRAKE.augen, gross: 0.46, weit: 0.5, hoch: 0.04, vorn: 0.9, heraus: 0.12, iris: 0.9, schlitz: 1, lid: 1, sterne: 0.2, schein: 0.8, pup: 0.7, farbe: [0.5, 0.56, 0.5], grund: [0.01, 0.01, 0.012] }, ohren: { ...KRAKE.ohren, lang: 1.7, breit: 0.42, spitz: 0.5, haeng: 0.95, hoch: 0.55 },
  glieder: [{ ...KRAKE.glieder[0], zahl: 8, lang: 4.2, dick: 0.13, spitz: 0.12, sohle: 0.4, haut: 0.62, saum: 1, roll: 0.2, ton: 0.45 }],
  haut: { ...KRAKE.haut, grund: [0.33, 0.315, 0.32], zweit: [0.1, 0.09, 0.115], bauch: [0.47, 0.44, 0.41], licht: [0.24, 0.62, 0.78], zellen: 0.2, punkte: 0.05, linien: 0.3, durch: 0.85, schiller: 0, leucht: 0.16, rau: 0.8, mass: 0.7, warzig: 0.62, alt: 1, rippen: 1, nass: 0.35 }, art: { feder: 0.2, tempo: 0.6, zuck: 0.12 },
});
/** Eine Halskrause aus vergilbtem Leinen. Irgendwann muss es einmal ein Fest gegeben haben */
export const KRAUSE = [pruefeKleid({ art: 'kragen', lang: 0.7, weit: 0.6, saum: 0.8, zahl: 8, farbe: [0.3, 0.26, 0.2], zweit: [0.12, 0.09, 0.065], licht: [0.3, 0.6, 0.8], rau: 0.95, durch: 0.1 })];

const GROSS = 0.5;
export class Erster {
  constructor({ app, unten, tisch, name }) {
    this.app = app; this.unten = unten; this.T = tisch; this.name = name; this.farbe = 'rgb(150 205 232)'; this.wer = 'erster'; const F = (this.F = app.avatars.wesen?.(DER_ERSTE, { gross: GROSS, kleider: KRAUSE })); if (F) { app.engine.scene.add(F.root); this._stell(); } this.vor = 0; this.vorZ = 0;
  }
  _stell() { const F = this.F, [x, , z] = this.T.ort(0, 0, -1.06 + 0.16 * (this.vor || 0)); F.root.position.set(x, this.unten.h(x, z), z); F.root.rotation.y = this.T.yaw; }
  /** beugt sich vor, wenn er etwas sagt, das nur für einen bestimmt ist */
  naeher(k) { this.vorZ = k; }
  da(dt) { const F = this.F; if (!F) return; this.vor += (this.vorZ - this.vor) * (1 - Math.exp(-dt * 1.6)); this._stell(); F.update(dt, { mode: 'idle', speed: 0, turn: 0, vertical: 0, night: 1, boden: this.unten.h, raum: 1 }); }
  /** Schatten an der Wand */
  get koerper() { const [x, y, z] = this.T.ort(0, 0, -1.06); return [x, y + 0.5, z, 0.24, x, y + 1.15, z]; }
  blick(p) { if (p) this.F?.blick(p[0], p[1], p[2]); else this.F?.blick(null); }
  greif(p) { return !!this.F?.greif(p[0], p[1], p[2]); }
  freut(k) { this.F?.gefuehl(k ? 'staunt' : 'traurig', 3); }
  sprich(text) { this.unten._tief?.(text, { leise: false, v: 1.15, wo: () => (this.weg_ ? null : this.T.ort(0, 1.2, -1)) }); }
  zeig(an) { if (this.F) this.F.root.visible = an; }
  weg() { this.weg_ = true; if (this.F) { this.app.engine.scene.remove(this.F.root); this.F.dispose(); this.F = null; } }
}

export class Geist {
  /** kind: seine Gestalt aus flora.kinds */
  constructor({ app, spiel, tisch, kind }) { this.app = app; this.spiel = spiel; this.T = tisch; this.k = kind; this.name = kind.a.name; this.farbe = 'rgb(190 214 255)'; this.wer = 'geist'; this.t = 0; this.hopp = 0; this.s = Math.min(1.15, 1.42 / kind.height); this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(0, 0, 0, 'YXZ'); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this.nick = 0; this.nickZ = 0; this.dreh = 0; this.drehZ = 0; }
  naeher(k) { this.nickZ = 0.16 * k; }
  da(dt) { this.t += dt; this.hopp = Math.max(0, this.hopp - dt * 1.8); this.nick += (this.nickZ + (this.unten_ || 0) - this.nick) * (1 - Math.exp(-dt * 5)); this.dreh += (this.drehZ - this.dreh) * (1 - Math.exp(-dt * 5)); }
  /** Nach der Welt gerufen: Die Flora hat ihn gerade irgendwo hingestellt, hier bekommt er seinen Platz am Tisch */
  setz() { const k = this.k, [x, y, z] = this.T.ort(0, 0.2 + 0.02 * Math.sin(this.t * 1.7) + 0.12 * Math.sin(Math.PI * this.hopp), -1.12); this._m.compose(this._p.set(x, y, z), this._q.setFromEuler(this._e.set(this.nick, this.T.yaw + this.dreh, 0.02 * Math.sin(this.t * 1.1))), this._s.setScalar(this.s)); k.lod.count = 0; k.lod.visible = false; const M = k.full; this._m.toArray(M.instanceMatrix.array, 0); M.count = 1; M.visible = true; M.instanceMatrix.clearUpdateRanges(); M.instanceMatrix.addUpdateRange(0, 16); M.instanceMatrix.needsUpdate = true; k.at = { x, y, z }; }
  blick(p) { if (!p) { this.drehZ = 0; this.unten_ = 0; return; } const dx = p[0] - this.T.x, dz = p[2] - this.T.z, a = dx * this.T.c - dz * this.T.s, h = p[1] - this.T.y; this.drehZ = Math.max(-0.5, Math.min(0.5, a * 0.9)); this.unten_ = h < 1 ? 0.2 : 0; }
  greif() { this.hopp = 1; return false; }
  freut(k) { if (k) this.hopp = 1; }
  sprich(text) { const S = this.spiel.stimme; if (S?.an) S.sprich(text, S.profil({ a: this.k.geist * 97, g: this.k.geist % 2, s: 0.4 }, getLanguage(), { laune: 'froh' }), { wo: () => (this.weg_ ? null : this.T.ort(0, 1.2, -1)), v: 1.3, hall: 0.12, wer: 'brett' }); }
  zeig() {}
  weg() { this.weg_ = true; }
}
