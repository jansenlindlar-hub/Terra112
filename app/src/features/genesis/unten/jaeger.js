// Was dort unten wohnt. Vier Arten, jede jagt anders:
//
//   lauscher  sieht nichts und hört alles. Wer still ist, den gibt es für ihn nicht.
//   langbein  sieht weit und hört schlecht. Er kommt ohne Geräusch. Licht verrät einen.
//   kriecher  geht an der Decke. Er wartet lieber, als dass er sucht.
//   spiegel   sieht aus wie man selbst und bewegt sich nur, wenn man nicht hinsieht.
//
// Hier steht nur, was sie wahrnehmen und wohin sie wollen. Sie kennen das Netz (netz.js) so gut wie ihr eigenes Bett, aber
// sie wissen nicht, wo man ist: Sie hören ein Geräusch und gehen ihm nach, sehen ein Licht, verlieren einen wieder, suchen
// die nächsten Gänge ab und geben irgendwann auf. Wann sie überhaupt kommen, entscheidet die Regie (regie.js).

import { klemm } from './netz.js';

export const ARTEN = {
  lauscher: { ohr: 1.9, auge: 0, geht: 1.5, rennt: 5.1, hoch: 2.5, geduld: 11 },
  langbein: { ohr: 0.45, auge: 34, geht: 2.1, rennt: 4.7, hoch: 4.1, geduld: 8 },
  kriecher: { ohr: 1, auge: 13, geht: 2.4, rennt: 5.4, hoch: 1.3, geduld: 7, decke: true },
  spiegel: { ohr: 0.8, auge: 26, geht: 1.9, rennt: 4.9, hoch: 2.2, geduld: 16, scheu: true },
};

export class Jaeger {
  constructor({ netz, art = 'lauscher', x, z, bau = null }) { this.N = netz; this.bau = bau; this.art = art; this.A = ARTEN[art] || ARTEN.lauscher; this.p = { x, z }; this.y = netz.boden(x, z); this.dir = 0; this.tut = 'wandert'; this.verdacht = 0; this.weg = null; this.i = 0; this.t = 0; this.tempo = 0; this.ziel = null; this.letzt = null; this.seit = 0; this.warte = 0; this.o = {}; }

  _zu(x, z) { this.weg = this.N.route(this.p.x, this.p.z, x, z); this.i = 0; this.wegT = this.t; return !!this.weg; }
  /** Ein Geräusch von dieser Stelle. laut: Reichweite in Metern */
  hoere(x, z, laut) { const d = Math.hypot(x - this.p.x, z - this.p.z); if (d > laut * this.A.ohr) return false; this.letzt = { x, z, t: this.t }; if (this.tut === 'wandert' || this.tut === 'sucht' || this.tut === 'horcht') { this.setz('horcht'); { const w = Math.atan2(this.p.x - x, this.p.z - z) + (Math.random() - 0.5) * 1.6; this._zu(x + Math.sin(w) * 2.4, z + Math.cos(w) * 2.4); } } this.verdacht = Math.min(1, this.verdacht + 0.25 * (1 - d / (laut * this.A.ohr))); return true; }
  setz(tut) { if (this.tut !== tut) { this.vorher = this.tut; this.tut = tut; this.seit = this.t; this.wechsel?.(tut, this.vorher); } }

  /**
   * @param {object} S { x, z: der Spieler, tempo, licht 0…2, tarnt, sicher: steht im Licht, das sie meiden, blick: sieht er mich gerade an?, still: Sekunden ohne Bewegung }
   * @returns {boolean} hat ihn erwischt
   */
  update(dt, S) {
    this.t += dt; const { A, p, N } = this, dx = S.x - p.x, dz = S.z - p.z, d = Math.hypot(dx, dz); this.d = d; if ((this._l = (this._l || 0) - dt) < 0) { this._l = 0.22 + 0.1 * Math.random(); this.sicht = d < 40 && N.sicht(p.x, p.z, S.x, S.z) && (this.bau?.sicht?.(p.x, p.z, S.x, S.z) ?? true); }
    const laut = (S.tarnt ? 0 : S.tempo > 3.6 ? 25 : S.tempo > 1.3 ? 8.5 : S.tempo > 0.3 ? 3.2 : 0) * (S.hoerweite ?? 1); if (laut && (this._h = (this._h || 0) - dt) < 0) { this._h = 0.5; this.hoere(S.x, S.z, laut); }
    // Sehen: je heller und näher, desto schneller ist man entdeckt. Getarnt nur, wenn es einen fast berührt
    let sieht = 0; if (this.sicht && !S.sicher) { const R = A.auge * klemm(0.35 + 0.65 * S.licht, 0.2, 1.5); if (S.tarnt) sieht = d < 1 ? 0.25 : 0; else if (d < R) sieht = 0.35 + 1.5 * (1 - d / R); if (d < 3.2 && !S.tarnt) sieht = Math.max(sieht, 1.4); }
    this.verdacht = klemm(this.verdacht + (sieht ? sieht * dt : -0.12 * dt), 0, 1); let will = A.geht, zu = null;
    if (this.verdacht >= 1 && !S.sicher && this.tut !== 'jagt' && this.tut !== 'flieht') { this.setz('jagt'); this.letzt = { x: S.x, z: S.z, t: this.t }; }
    switch (this.tut) {
      case 'wandert': if (!this.weg) { if (this.warte > 0) { this.warte -= dt; will = 0; this.dir += dt * 0.6 * Math.sin(this.t * 0.7); } else { const Z = this.ziel || this._zufall(); this.ziel = null; if (!Z || !this._zu(Z.x, Z.z)) this.warte = 1; } } break;
      case 'horcht': if (!this.weg) { if (this.warte <= 0 && this.t - this.seit > 1) this.warte = 2.5 + 2 * Math.random(); this.warte -= dt; will = 0; if (this.warte <= 0) { this.setz('sucht'); this.suche = 3; } } else will = A.geht * 1.5; break;
      case 'sucht': if (!this.weg) { if (this.warte > 0) { this.warte -= dt; will = 0; } else if (this.suche-- > 0) { const L = this.letzt || p, k = N.nah(L.x, L.z), W = N.nachbarn(k), w = W[Math.floor(Math.random() * W.length)]; this.warte = 1.2; if (w) this._zu(w[1].x, w[1].z); } else { this.setz('wandert'); this.verdacht = 0; } } else will = A.geht * 1.3; break;
      case 'jagt': will = A.rennt; if (this.sicht && !S.tarnt) this.letzt = { x: S.x, z: S.z, t: this.t }; if (S.sicher) { this.setz('flieht'); this.verdacht = 0; break; } if (this.t - (this.letzt?.t ?? 0) > A.geduld * 0.45) { this.setz('sucht'); this.suche = 4; this.verdacht = 0.4; this.weg = null; break; } if (this.sicht && d < 16) { zu = [S.x, S.z]; this.weg = null; } else if (!this.weg || this.t - (this.wegT || 0) > 1.1) this._zu(this.letzt.x, this.letzt.z); if (S.tarnt && d < 5 && this.t - (this.letzt?.t ?? 0) > 0.7) { this.setz('schnueffelt'); this.weg = null; } break;
      case 'schnueffelt': will = 0.7; if (d > 2.3) zu = [S.x, S.z]; else will = 0; if (!S.tarnt) { this.verdacht = 1; this.setz('jagt'); this.letzt = { x: S.x, z: S.z, t: this.t }; } else if (this.t - this.seit > 4.2) { this.setz('sucht'); this.suche = 2; this.verdacht = 0; this.weg = null; const k = this._zufall(); if (k) this._zu(k.x, k.z); } break;
      case 'flieht': will = A.rennt * 0.9; if (!this.weg) { const k = this._zufall(70); if (!k || !this._zu(k.x, k.z)) this.setz('wandert'); else if (this.t - this.seit > 9) this.setz('wandert'); } break;
      default:
    }
    if (A.scheu && S.blick && this.tut !== 'flieht') { will = 0; zu = null; }                 // das Spiegelbild steht still, solange man es ansieht
    if (this.starr) will = 0;
    // Gehen
    let vx = 0, vz = 0; const P = zu || (this.weg && this.weg[this.i]); if (P && will > 0) { const ex = P[0] - p.x, ez = P[1] - p.z, l = Math.hypot(ex, ez); if (!zu && l < 1.1) { if (++this.i >= this.weg.length) { this.weg = null; this.warte = 1.5 + 3 * Math.random(); } } else if (l > 0.05) { vx = ex / l; vz = ez / l; } } else if (!P) will = 0;
    this.tempo += ((vx || vz ? will : 0) - this.tempo) * (1 - Math.exp(-dt * (will > this.tempo ? 2.6 : 5))); if (vx || vz) { const z = Math.atan2(vx, vz); this.dir += Math.atan2(Math.sin(z - this.dir), Math.cos(z - this.dir)) * (1 - Math.exp(-dt * 6)); }
    const x0 = p.x, z0 = p.z; p.x += Math.sin(this.dir) * this.tempo * dt; p.z += Math.cos(this.dir) * this.tempo * dt; N.schieb(p, 0.7); if (this.tempo > 0.3) this.bau?.druecke?.(p.x, p.z, Math.sin(this.dir) * this.tempo, Math.cos(this.dir) * this.tempo, dt, this.tut === 'jagt' ? 3 : 1.2); this.bau?.stoss(p, 0.4); const echt = Math.hypot(p.x - x0, p.z - z0); if (this.tempo > 1 && echt < this.tempo * dt * 0.2) { this.fest = (this.fest || 0) + dt; if (this.fest > 0.9) { this.fest = 0; this.weg = null; this.dir += 1.2; } } else this.fest = 0;
    N.schnitt(p.x, p.z, this.o); const y = A.decke && this.tut !== 'jagt' ? this.o.oben - 0.1 : this.o.unten; this.y += (y - this.y) * (1 - Math.exp(-dt * (A.decke ? 4 : 12))); this.oben = A.decke && this.y > (this.o.unten + this.o.oben) / 2; this.schritt = (this.schritt || 0) + echt;
    return this.tut === 'jagt' && d < 1.75 && Math.abs(this.y - S.y) < 2.6 && !S.sicher;
  }
  _zufall(weit = 0) { const N = this.N, k = N.nah(this.p.x, this.p.z), L = []; const geh = (q, n, von) => { for (const [g, m] of N.nachbarn(q)) { if (m.id === von) continue; if (n <= 0) L.push(m); else geh(m, n - 1, q.id); } }; geh(k, weit ? 2 : 1, ''); return L[Math.floor(Math.random() * L.length)] || null; }
}
