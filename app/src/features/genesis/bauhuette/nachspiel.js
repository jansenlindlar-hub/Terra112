// Nachspielen: derselbe Weg durch dasselbe Dorf, mit einer anderen Regel.
//
// Eine kleine, genaue Nachbildung dessen, was die Bauhütte mit den feinen Stufen macht: Schwellen, Dauern und Fehlerwerte sind die des Spiels (bauhuette.js, aufwand.js). Damit rechnet das Labor
// (tools/kern2/dorfgang.mjs), und damit vergleicht das Spiel im Hintergrund an Kopien, was eine Regel auf dem Weg gebracht hätte, den der Spieler wirklich gegangen ist (wegbuch.js).
//
//   Störung   zur Hälfte Sprünge im Bild (ein Bauwerk wechselt sichtbar die Stufe), zur Hälfte fehlende Feinheit (nötig, im Bild, aber noch nicht fertig)
import { Aufwand, stufenfehler } from './aufwand.js';

/** Die Fläche, die ein Bauwerk im Bild einnimmt, wird immer für denselben Bildschirm gezählt (lange Seite 1688 Bildpunkte, wie in der Versuchswelt). Sonst hinge die Regel daran, wie fein der Regler
 * das Bild gerade zeichnet */
export const SCHIRM = (breite) => 1688 / Math.max(1, breite || 1);
const NAH = 250; export const DT = 0.1, TAKT = 0.5, FEST = 3, PLATZ = 3;
/** Zeitpunkte, an denen vorausgesehen wird (s); FERN: nichts davon trifft zu */
export const VORAUS = [1, 2, 3, 4, 6, 8, 10, 13], FERN = 20;
/** Ab wann wäre jedes Bauwerk nötig, wenn sich der Spieler mit dieser Geschwindigkeit weiterbewegt? Eine kleine Welt im Kopf: Sie kennt nur Ort, Geschwindigkeit und Bauwerke. B: [{ x, z, R }] */
export function wannNoetigGeradeaus(B, x, z, vx, vz) { const n = B.length, T = new Array(n).fill(FERN), D = new Float64Array(n); for (let k = VORAUS.length - 1; k >= 0; k--) { const t = VORAUS[k], a = x + vx * t, b = z + vz * t; let m1 = Infinity, m2 = Infinity, m3 = Infinity; for (let i = 0; i < n; i++) { const d = (D[i] = Math.hypot(B[i].x - a, B[i].z - b) - B[i].R); if (d < m1) { m3 = m2; m2 = m1; m1 = d; } else if (d < m2) { m3 = m2; m2 = d; } else if (d < m3) m3 = d; } for (let i = 0; i < n; i++) if (D[i] < NAH && (D[i] <= m3 || D[i] < 40)) T[i] = t; } return T; }
/** Alle drei Vorausblicke auf einmal: geradeaus, nach einer Umkehr, in Blickrichtung (im Stehen mit langsamem Schritt) */
export function vorschau(B, x, z, vx, vz, blick) { const v = Math.max(1.5, Math.hypot(vx, vz)); return [wannNoetigGeradeaus(B, x, z, vx, vz), wannNoetigGeradeaus(B, x, z, -vx, -vz), wannNoetigGeradeaus(B, x, z, Math.sin(blick) * v, Math.cos(blick) * v)]; }
export const STROEME = ['Rang', 'Abstand', 'Winkel', 'sichtbare Fläche'], MERKMALE = [...STROEME, 'Dauer'];
/**
 * Das Gelände eines Weges: alles, was keine Regel ändern kann. Ort, Blick, Reihenfolge nach Abstand, Flächen, Vorausblicke. Früher rechnete jedes Nachspiel das neu, jetzt nur das erste; alle weiteren lesen es ab
 * (seit GENESIS IV). Zeile für Zeile, erst wenn ein Nachspiel dort ankommt, damit im Spiel kein Bild darauf wartet. Ein Weg wird nach seiner Aufnahme nie verändert; passt doch etwas nicht mehr, wird neu gerechnet.
 */
class Gelaende {
  constructor(o) { const n = o.B.length, m = o.P.length, F = () => new Float64Array(m * n), A = new Aufwand(); Object.assign(this, { P: o.P, B: o.B, H: o.H, fov: o.fov, breite: o.breite, langsam: o.langsam, n, m }); this.weite = Math.atan(Math.tan((o.fov * Math.PI) / 360) * o.breite); this.da = new Uint8Array(m); this.v = new Float64Array(m); this.d = F(); this.winkel = F(); this.flaeche = F(); this.fehl = F(); this.sprung = F(); this.bild = new Uint8Array(m * n); this.ord = new Uint16Array(m * n); this.rang = new Uint16Array(m * n); this.ms = Float64Array.from(o.B, (b) => A.dauer(b, 'nah') * o.langsam); this.V = null; this.daV = null; }
  gilt(o) { return this.P === o.P && this.B === o.B && this.m === o.P.length && this.n === o.B.length && this.H === o.H && this.fov === o.fov && this.breite === o.breite && this.langsam === o.langsam; }
  zeile(i) {
    if (this.da[i]) return; this.da[i] = 1; const { B, n, H, breite, weite, d, winkel, flaeche, fehl, sprung, bild, ord, rang } = this, P = this.P[i], c = 2 * Math.tan((this.fov * Math.PI) / 360), z = i * n; if (i >= 5) { const V = this.P[i - 5]; this.v[i] = Math.hypot(P[0] - V[0], P[1] - V[1]) / (5 * DT); }
    for (let j = 0; j < n; j++) { const b = B[j], dx = b.x - P[0], dz = b.z - P[1], w = Math.max(1, Math.hypot(dx, dz)), a = Math.atan2(dx, dz) - P[2], q = H / (c * w), p = 2 * b.R * q, u = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))), f = Math.min(p * p, H * H * Math.max(1, breite)) / 1000, s = z + j; d[s] = w - b.R; winkel[s] = u / weite; flaeche[s] = f; bild[s] = u < weite + Math.atan(b.R / w) ? 1 : 0; fehl[s] = f * stufenfehler('fern', q) * DT; sprung[s] = Math.sqrt(f * 1000) / H; let k = j; while (k > 0 && d[z + ord[z + k - 1]] > d[s]) { ord[z + k] = ord[z + k - 1]; k--; } ord[z + k] = j; } for (let k = 0; k < n; k++) rang[z + ord[z + k]] = k + 1;
  }
  /** Die drei Vorausblicke dieses Augenblicks */
  voraus(i) { if (!this.V) { this.V = new Float64Array(this.m * this.n * 3); this.daV = new Uint8Array(this.m); } if (this.daV[i]) return; this.daV[i] = 1; const P = this.P[i], V0 = this.P[Math.max(0, i - 5)], k = Math.min(5, i) || 1, L = vorschau(this.B, P[0], P[1], (P[0] - V0[0]) / (k * DT), (P[1] - V0[1]) / (k * DT), P[2]), z = i * this.n * 3; for (let j = 0; j < this.n; j++) for (let x = 0; x < 3; x++) this.V[z + j * 3 + x] = L[x][j]; }
}
const GELAENDE = new WeakMap(); export const gelaende = (o) => { let g = GELAENDE.get(o); if (!g || !g.gilt(o)) GELAENDE.set(o, (g = new Gelaende(o))); return g; };
export class Gang {
  /**
   * platz: so viele feine Stufen dürfen über die nötigen hinaus liegen · wert(merkmale, Verlauf) → Zahl: Wer am wenigsten wert ist, geht · platz 0: wie bisher
   * voraus(merkmale, Verlauf) → Zahl: Hat der Rechenfaden nichts zu tun, wird das Bauwerk mit dem größten Wert über null im Voraus fein gerechnet, wenn dafür Platz ist
   * merker: läuft je Bauwerk im festen Takt über STROEME mit
   * o.warm: Der Weg beginnt mitten im Spiel, das Nötige steht schon fein da. Ohne das misst man vor allem die Ankunft (seit GENESIS IV; gegen das echte Spiel geprüft)
   */
  constructor(o, { platz = 0, wert = null, merker = null, horch = null, voraus = null, halten = null } = {}) { Object.assign(this, { o, platz, wert, merker, horch, voraus, halten }); this.g = gelaende(o); this.R = o.B.map(() => ({ nah: false, wnah: false, zeigt: false })); this.Z = o.B.map(() => (merker ? merker.neu() : null)); this.frei = 0; this.jobs = []; this.i = 0; this.t = 0; this.weite = this.g.weite; this.N = new Uint8Array(o.B.length); this.X = new Float64Array(8); this.Y = new Float64Array(4); this.zahl = { rechnungen: 0, rechenzeit: 0, spruenge: 0, gewicht: 0, fehler: 0, zeit: 0, liegen: 0, hoechst: 0, noetig: 0 }; if (o.warm && o.P.length) { this.g.zeile(0); this._noetig(0); for (let i = 0; i < this.N.length; i++) if (this.N[i]) this.R[i].nah = this.R[i].zeigt = true; } }
  sicht(b, P) { const dx = b.x - P[0], dz = b.z - P[1], w = Math.max(1, Math.hypot(dx, dz)), a = Math.atan2(dx, dz) - P[2], q = this.o.H / (2 * Math.tan((this.o.fov * Math.PI) / 360) * w), p = 2 * b.R * q; return { d: w - b.R, winkel: Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) / this.weite, q, flaeche: Math.min(p * p, this.o.H * this.o.H * Math.max(1, this.o.breite)) / 1000, imBild: Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < this.weite + Math.atan(b.R / w) }; }
  noetig(da) { const N = new Set(); da.forEach(([s, b], n) => { if (s.d < (this.R[b.i].nah ? NAH * 1.3 : NAH) && (n < FEST || s.d < 40)) N.add(b.i); }); return N; }
  /** Dasselbe am Gelände, Zeile ab z. @returns Zahl der nötigen */
  _noetig(z) { const { g, N, R } = this, { n, d, ord } = g; let zahl = 0; for (let k = 0; k < n; k++) { const i = ord[z + k], w = d[z + i]; zahl += N[i] = w < (R[i].nah ? NAH * 1.3 : NAH) && (k < FEST || w < 40) ? 1 : 0; } return zahl; }
  /** Was die Regel von Bauwerk i zu sehen bekommt: Rang, Abstand, Winkel, sichtbare Fläche, Dauer, dazu die Vorausblicke, wenn sie danach fragt */
  _sehen(z, i, X) { const { g } = this, s = z + i; X[0] = g.rang[s]; X[1] = g.d[s]; X[2] = g.winkel[s]; X[3] = g.flaeche[s]; X[4] = g.ms[i]; if (this.merker?.sieht) { g.voraus(this.i); X[5] = g.V[s * 3]; X[6] = g.V[s * 3 + 1]; X[7] = g.V[s * 3 + 2]; } return X; }
  schritt() {
    const { o, R, Z, zahl, g, N, X } = this; if (!o.P[this.i]) return false; g.zeile(this.i); const { n, d, ord, bild, fehl } = g, z = this.i * n; this.z = z; this.v = g.v[this.i]; for (let j = 0; j < this.jobs.length; j++) if (this.jobs[j].bis <= this.t) { const { b } = this.jobs[j]; R[b].nah = true; R[b].wnah = false; this.jobs.splice(j--, 1); if (!this.halten) { R[b].zeigt = true; this._sprung(b); } }
    const nN = this._noetig(z), Y = this.Y; if (this.merker && this.i % Math.round(TAKT / DT) === 0) for (let i = 0; i < n; i++) { const s = z + i; Y[0] = g.rang[s]; Y[1] = d[s]; Y[2] = g.winkel[s]; Y[3] = g.flaeche[s]; this.merker.nimm(Z[i], Y); }
    // Fertig heißt nicht gezeigt: Was im Voraus entstand, wartet, bis es nötig ist, bis niemand hinsieht oder bis der Wechsel kaum auffällt
    if (this.halten) for (let k = 0; k < n; k++) { const i = ord[z + k], q = R[i]; if (q.nah && !q.zeigt && (N[i] || !bild[z + i] || this.halten(this.halten === NIE ? null : this.sicht(o.B[i], o.P[this.i]), i))) { q.zeigt = true; this._sprung(i); } }
    // Was nicht mehr nötig ist: bisher sofort weg, jetzt erst, wenn der Platz nicht reicht
    if (!this.platz) { for (let i = 0; i < n; i++) if (R[i].nah && !N[i]) this._weg(i); } else { const rest = []; let unterwegs = 0; for (let i = 0; i < n; i++) { if (N[i]) continue; if (R[i].wnah) unterwegs++; if (!R[i].nah) continue; if (d[z + i] > NAH * 1.3) this._weg(i); else rest.push(i); } const zuviel = rest.length + unterwegs - this.platz; if (zuviel > 0) { const M = rest.map((i) => this._sehen(z, i, new Array(this.merker?.sieht ? 8 : 5))), W = rest.map((i, k) => this.wert(M[k], Z[i], i, this.v)); this.horch?.(this, rest, M); const I = rest.map((_, k) => k).sort((a, b) => W[a] - W[b] || M[b][1] - M[a][1] || a - b); for (const k of I.slice(0, zuviel)) this._weg(rest[k]); } }
    if (this.jobs.length < 2) for (let k = 0; k < n && this.jobs.length < 2; k++) { const i = ord[z + k]; if (N[i] && !R[i].nah && !R[i].wnah) this._rechne(i); }
    if (this.voraus && !this.jobs.length) { let bw = 0, b = -1; for (let k = 0; k < n; k++) { const i = ord[z + k]; if (N[i] || R[i].nah || d[z + i] > NAH) continue; const w = this.voraus(this._sehen(z, i, X), Z[i], i, this.v); if (w > 0 && (b < 0 || w > bw)) { bw = w; b = i; } } if (b >= 0) { let da = 0; for (let i = 0; i < n; i++) if (R[i].nah && !N[i]) da++; let frei = da < this.platz; if (!frei && da) { let v = 0, j = -1; for (let i = 0; i < n; i++) { if (!R[i].nah || N[i]) continue; const w = this.voraus(this._sehen(z, i, X), Z[i], i, this.v); if (j < 0 || w < v) { v = w; j = i; } } if (v < bw * 0.8) { this._weg(j); frei = true; } } if (frei) { this._rechne(b); zahl.voraus = (zahl.voraus || 0) + 1; } } }
    let nah = 0; for (let k = 0; k < n; k++) { const i = ord[z + k], s = z + i, q = R[i]; if (q.nah) nah++; if (!bild[s]) continue; if (!q.zeigt && (N[i] || d[s] < 40)) zahl.fehlt = (zahl.fehlt || 0) + fehl[s]; if (!q.nah && d[s] < NAH) zahl.fehler += fehl[s]; }
    zahl.liegen += nah * DT; zahl.hoechst = Math.max(zahl.hoechst, nah); zahl.noetig = Math.max(zahl.noetig, nN); zahl.zeit += DT; this.t += DT; this.i++; return true;
  }
  _rechne(i) { this.R[i].wnah = true; const ms = this.g.ms[i] / 1000; this.frei = Math.max(this.t, this.frei) + ms; this.jobs.push({ b: i, bis: this.frei }); this.zahl.rechnungen++; this.zahl.rechenzeit += ms; }
  _weg(i) { const q = this.R[i], w = q.zeigt; q.nah = q.zeigt = false; if (w) this._sprung(i); }
  /** Ein Bauwerk im Bild wechselt die Stufe: Das sieht man, und zwar umso mehr, je größer es dasteht */
  _sprung(i) { const s = this.z + i; if (this.g.bild[s] && this.t > 3) { this.zahl.spruenge++; this.zahl.gewicht += this.g.sprung[s]; } }
  bis(e = Infinity) { while (this.i < e && this.schritt()); return this.zahl; }
}
/** Das Fernste geht zuerst */
export const FERNSTES = (x) => -x[1];
/** Aus einer Regel (kern/einsatz.js · baueMerkregel) wird, was der Gang braucht. Ein Wert entscheidet beides: was im Voraus entsteht und was zuerst geht. null: wie bis Fassung 0.14 */
export const mitRegel = (r) => { if (!r) return {}; const w = (m, z, i, v) => r.wert(m, z, v); return { platz: PLATZ, wert: w, merker: r, voraus: w, halten: r.haelt ? NIE : null }; };
const NIE = () => false;
/** Spielt einen Weg mit einer Regel nach. @returns {{ gewicht: Sprünge, fehlt: fehlende Feinheit, rechenzeit, … }} */
export const spieleNach = (o, r) => new Gang(o, mitRegel(r)).bis();
