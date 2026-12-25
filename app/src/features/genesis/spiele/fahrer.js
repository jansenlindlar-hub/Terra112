// Wer da fährt: Aus dem Wesen eines Bewohners (Mut, Neugier, Güte, Stolz, Träumerei – siehe leben.js) wird ein Fahrstil.
//
// Mutige bremsen spät und überholen in der Kurve, Vorsichtige halten Abstand, Rachsüchtige vergessen keinen Rempler und suchen
// den, der es war, Freundliche weichen aus und winken durch, Träumer fahren schöne Bögen und verpassen manchmal eine Kurve.
// Reine Rechnung; gesteuert wird genau wie ein Mensch steuert: lenken, halten, einsetzen. Geschummelt wird nur um wenige Hundertstel (kraft).

import { klemm, misch, winkel, wuerfel, streu } from './bahn.js';

/** Vier Grundzüge, unter denen man jemanden kennt. Der stärkste gibt den Namen */
export const STILE = ['mutig', 'vorsichtig', 'rachsuechtig', 'freundlich'];
export function stilVon(z = [0.5, 0.5, 0.5, 0.5, 0.5]) { const [mut, , guete, stolz] = z, P = [mut * 1.05, (1 - mut) * 0.95, (stolz * 1.1 + (1 - guete) * 0.9) / 2, guete]; return STILE[P.indexOf(Math.max(...P))]; }
/** Welches Gefährt passt zu wem? */
export function gefaehrtFuer(z, art = 0) { const [mut, neugier, guete, stolz, traum] = z, P = { schnecke: (1 - mut) * 0.8 + stolz * 0.35, same: neugier * 0.7 + mut * 0.35, muschel: mut * 0.6 + stolz * 0.45, pilz: guete * 0.65 + (1 - stolz) * 0.35, qualle: traum * 0.95 }, w = wuerfel(art + 11); let b = 'pilz', bv = -1; for (const k in P) { const v = P[k] + 0.45 * w(); if (v > bv) { bv = v; b = k; } } return b; }

export class Fahrer {
  /**
   * @param {object} o { z: Wesen [Mut, Neugier, Güte, Stolz, Träumerei], koennen: 0…1, seed, groll: { Nummer des Wagens: 0…1 } von früher, gummi: 0…1 wie geduldig es auf den Menschen wartet }
   */
  constructor({ z = [0.5, 0.5, 0.5, 0.5, 0.5], koennen = 0.7, seed = 1, groll = null, gummi = 1 } = {}) {
    const r = (this.rnd = wuerfel(streu(`f${seed}`))); this.z = z; [this.mut, this.neugier, this.guete, this.stolz, this.traum] = z; this.stil = stilVon(z); this.koennen = koennen; this.gummi = gummi; this.groll = { ...(groll || {}) }; this.linie = 0; this.neben = (r() - 0.5) * 1.6; this.ph = r() * 6.28; this.wartT = 1 + 2 * r(); this.patzer = 0; this.ziel = null; this.driftT = 0; this.start = 0.06 + 0.32 * r() * (1.2 - koennen); this.gewohnt = 0.5 + 0.5 * r();
  }
  /** Jemand hat mich gerammt oder mir etwas getan */
  aerger(nr, k) { this.groll[nr] = klemm((this.groll[nr] || 0) + k * (0.35 + 0.9 * this.stolz) * (1.25 - 0.8 * this.guete), 0, 1.5); }

  denke(R, w, dt) {
    const B = R.bahn, o = w.o, L = B.lang, r = this.rnd; if (R.t < this.start) { w.gas = 0; return; } const v = Math.max(4, w.v), voraus = 5.5 + 0.4 * v, i1 = B.i(o.s + voraus), b = B.b[i1] - 1.05; if (w.fertig) { this._gemuetlich(R, w, B, o, v); return; }
    // Kraft: wer vor dem Menschen liegt, lässt nach (je geduldiger, desto mehr), wer dahinter liegt, holt etwas auf – nie mehr als ein paar Hundertstel
    const m = R.mensch; let g = 1; if (m && !m.fertig) { const d = (m.weg - w.weg) / 90; g = d < 0 ? 1 + Math.max(d * 1.6, -1) * (0.03 + 0.11 * this.gummi) : 1 + Math.min(d, 1) * 0.045; } else if (!m) { const d = (R.reihe[0].weg - w.weg) / 90; g = 1 + klemm(d, 0, 1) * 0.02; } w.kraft = (0.9 + 0.12 * this.koennen) * g;
    // Grundlinie: Ideallinie, je nach Können genau getroffen, dazu die eigene Gewohnheit und bei Träumern ein Schlingern
    const treu = 0.45 + 0.55 * this.koennen; let q = B.ideal[i1] * treu + this.neben * (1.1 - this.koennen) + (0.35 + 1.5 * this.traum) * 0.55 * Math.sin(R.t * (0.5 + 0.3 * this.gewohnt) + this.ph);
    // Knospen und Strömungen mitnehmen, wenn es kaum etwas kostet
    if (!w.hat && R.extrasAn) { let bk = null, bd = 34; for (const k of R.knospen) { if (k.zu > 0) continue; const d = (k.s - o.s + L) % L; if (d > 6 && d < bd && Math.abs(k.q - o.q) < 3.4 + 2 * this.neugier) { bd = d; bk = k; } } if (bk) q = misch(q, bk.q, 0.55 + 0.35 * this.neugier); }
    for (const [s, sq, l] of B.stroeme) { const d = (s - o.s + L) % L; if (d < 30 && Math.abs(sq - o.q) < 4) q = misch(q, sq, 0.5 + 0.3 * this.neugier); void l; }
    // Die anderen: überholen, Abstand halten, Windschatten suchen – oder jemanden suchen, der etwas gutzumachen hat
    let feind = null, fg = 0.45; for (const u of R.W) { const G = this.groll[u.nr] || 0; if (u !== w && G > fg && !u.fertig && Math.abs(u.weg - w.weg) < 26) { fg = G; feind = u; } } this.ziel = feind;
    let druck = 0; for (const u of R.W) {
      if (u === w || u.bruecke) continue; const vor = u.weg - w.weg; if (vor < -4 || vor > 6 + v * 0.65) continue; const dq = u.o.q - o.q; if (u === feind && vor < 14) { q = u.o.q + klemm(u.vq, -1, 1); continue; }
      if (vor > 0.5 && u.v > v - 1.2 && vor > 4 && this.mut + this.neugier > 0.7) { q = misch(q, u.o.q, 0.35 * this.koennen); continue; }        // dranbleiben, das zieht
      const nah = 1 - klemm(vor / (6 + v * 0.65), 0, 1), platz = 2.35 + 0.9 * (1 - this.mut) + 0.4 * this.guete; if (Math.abs(u.o.q - q) < platz) { const seite = Math.abs(u.o.q) > 2.2 ? -Math.sign(u.o.q) : dq > 0 ? -1 : 1; q = misch(q, u.o.q + seite * platz, (0.5 + 0.5 * nah)); } if (Math.abs(dq) < 1.7 && vor > 0 && vor < 4.5 && u.v < v) druck = Math.max(druck, (1 - this.mut) * 0.55 + 0.15 * this.guete);
    }
    for (const d of R.dinge) { if (d.von === w || (d.art !== 'tinte' && d.art !== 'blase' && d.art !== 'echo')) continue; const l = (d.s - o.s + L) % L; if (l < 24 && Math.abs(d.q - q) < d.r && r() < 0.03 + 0.2 * this.koennen) this.meide = { q: d.q + (d.q > 0 ? -1 : 1) * (d.r + 1), bis: R.t + 0.9 }; } if (this.meide) { if (R.t > this.meide.bis) this.meide = null; else q = this.meide.q; }
    if (w.blind > 0) q += 3.2 * Math.sin(R.t * 5 + this.ph); if (this.patzer > 0) { this.patzer -= dt; q += this.patzerQ; } else if (r() < dt * 0.035 * (1.25 - this.koennen) * (0.6 + this.traum)) { this.patzer = 0.5 + 0.9 * r(); this.patzerQ = (r() < 0.5 ? -1 : 1) * (2 + 2 * r()); }
    q = klemm(q, -b, b); this.linie += (q - this.linie) * Math.min(1, dt * (2.6 + 2.2 * this.koennen));
    // Zielpunkt voraus anpeilen
    const f = o.s + voraus, x = B.w(B.x, f) - B.w(B.tz, f) * this.linie, z = B.w(B.z, f) + B.w(B.tx, f) * this.linie, e = winkel(Math.atan2(x - w.x, -(z - w.z)) - w.psi); let lenk = klemm(e * (2.5 + this.koennen) - w.dreh * 0.1, -1, 1);
    // Tempo für die Kurve, die gleich kommt: Mutige trauen sich mehr zu
    const i2 = B.i(o.s + 3 + v * 0.55), i3 = B.i(o.s + 3 + v * 0.95), erlaubt = Math.min(B.tempo[i2], B.tempo[i3] * 1.12) * (0.93 + 0.15 * this.mut + 0.06 * this.koennen), k = B.kr[B.i(o.s + v * 0.32)], scharf = Math.abs(k) > 0.034;
    if (!w.drift) { this.driftT -= dt; if (scharf !== this.warScharf) { this.warScharf = scharf; if (scharf) this.traut = r() < 0.12 + 0.95 * this.koennen + 0.12 * this.mut; } if (scharf && this.traut && v > 12.5 && this.driftT <= 0 && w.amBoden && Math.sign(lenk) === Math.sign(k) && Math.abs(lenk) > 0.28 && r() < dt * (3 + 9 * this.koennen)) w.halten = true; } else { const aus = Math.abs(B.kr[B.i(o.s + v * 0.22)]) < 0.016 || lenk * w.drift < -0.55; if (aus || w.laden > 2.6 + this.mut) { w.halten = false; this.driftT = 0.8; } lenk = klemm(e * 2.2 * w.drift - 0.25, -1, 1) * w.drift; } if (!w.amBoden && !w.drift) w.halten = false;
    w.lenk = lenk; w.gas = v > erlaubt * (w.drift ? 1.18 : 1) ? 0.45 : 1 - druck * 0.35;
    // Extras: jeder auf seine Art
    if (w.hat && R.t > 2) { if ((this.wartT -= dt) < 0) { this.wartT = 0.25 + 0.4 * r(); if (this._jetzt(R, w, feind)) { w.extra = true; this.wartT = 1.2 + 3 * r() * (1.2 - this.koennen); } } } else this.wartT = 0.5 + 2.2 * r() * (1.3 - this.koennen);
  }
  _jetzt(R, w, feind) {
    const r = this.rnd, B = R.bahn, k = w.hat, hinter = R.reihe[w.platz] || null, dh = hinter ? w.weg - hinter.weg : 99, vor = R.reihe[w.platz - 2] || null, dv = vor ? vor.weg - w.weg : 99; if (k === 'tinte' || k === 'echo') { if (hinter && dh < 16 && dh > 2) return feind === hinter || r() > this.guete * 0.55; return r() < 0.05; }
    if (k === 'blase') { if (!vor) return r() < 0.06; return dv < 80 && (feind === vor || r() > this.guete * 0.6); } if (k === 'luft') return Math.abs(B.kr[B.i(w.o.s + 18)]) < 0.02 && Math.abs(B.kr[B.i(w.o.s + 40)]) < 0.03; if (k === 'wurzel') return Math.abs(w.o.q) < 3 && w.amBoden && (B.w(B.kr, w.o.s + 30) !== 0) && r() < 0.6; return true;
  }
  /** Im Ziel: ausrollen, ohne im Weg zu stehen */
  _gemuetlich(R, w, B, o, v) { const f = o.s + 8 + v * 0.4, q = (w.nr % 2 ? 1 : -1) * 2.4, x = B.w(B.x, f) - B.w(B.tz, f) * q, z = B.w(B.z, f) + B.w(B.tx, f) * q; w.lenk = klemm(winkel(Math.atan2(x - w.x, -(z - w.z)) - w.psi) * 2.4, -1, 1); w.halten = false; w.gas = 0.5; w.kraft = 1; }
}
