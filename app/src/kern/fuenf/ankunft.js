// Ankunft: Ist sie wirklich dort, wo sie zu sein glaubt?
//
// Jede Erklärung behauptet bei jedem Schritt einen Satz: „Von dieser Lage mit dieser Taste kommt man in jene Lage.“ Dass zwei Ankünfte dieselbe Lage sind, ist aber nie zu sehen, nur zu vermuten: Bisher verhielten sie sich
// gleich, soweit man nachgesehen hat. Hat man nach einer Ankunft erst eine Taste probiert, kann eine zweite Lage dahinter stecken, die sich nur an einer anderen Taste verrät. Genau so überlebt eine zu einfache Erklärung ein
// ganzes Leben: Niemand hat die Frage gestellt, an der sie scheitern würde.
//
// Darum führt GENESIS Buch über ihre offenen Fragen: Welche Fortsetzung hat sie nach welcher Ankunft noch nie probiert? Ein Versuch ist umso mehr wert, je mehr solcher Fragen er unterwegs stellt.
// (Verwandt mit dem Prüfen endlicher Automaten nach Chow, 1978. Dort wird eine fertige Maschine geprüft; hier ist es ein Grund unter mehreren, warum ein Versuch lohnt, und sein Gewicht wird gelernt.)
import { MW } from '../vier/merkwerk.js';
const AUS = new Int8Array(64), FE = new Int32Array(64), GROSS = 512;
export class Ankunft {
  constructor(l) { this.l = l; this.e = null; this.T = 0; this.uhrzeit = 0; }
  /** Trägt nach, was seit dem letzten Mal geschah. Denkt sie anders als zuvor, beginnt das Buch mit dem ganzen Leben von vorn */
  lies() {
    const { l } = this, e = l.E[0], name = `${e.m.join()}|${e.m.map((i) => (l.art[i] === MW ? l.formen[i].nr_ ||= ++Ankunft.nr : 0)).join()}`; let W = 1; for (const w of e.w) W *= w; const k = l.k; if (W > GROSS) { this.e = null; return false; }
    if (this.name !== name || l.T < this.T) { this.name = name; this.T = 0; this.W = W; this.drei = new Uint8Array(W * k * k); this.vier = W <= 32 ? new Uint8Array(W * k * k * k) : null; } this.e = e; const { V, M, A, F, T } = l, m = e.m, c = (t) => { let z = 0; for (let j = 0; j < m.length; j++) z = z * e.w[j] + V[t * M + m[j]]; return z; };
    for (let t = Math.max(1, this.T); t < T; t++) { if (F[t]) continue; const z = c(t - 1), i = (z * k + A[t - 1]) * k + A[t]; if (this.drei[i] < 255) this.drei[i]++; if (this.vier && t > 1 && !F[t - 1]) { const j = ((c(t - 2) * k + A[t - 2]) * k + A[t - 1]) * k + A[t]; if (this.vier[j] < 255) this.vier[j]++; } } l.uhr.n += (T - this.T) * 3; this.T = T;
    // Fragen kann man nur mit Tasten, die Verschiedenes zeigen; alle anderen bewegen höchstens etwas
    this.liest = Uint8Array.from({ length: k }, (_, a) => { let n = 0; for (let o = 0; o < l.q; o++) if (l.tz[a * l.q + o]) n++; return n > 1 ? 1 : 0; }); if (l.L.ankunft?.[3] || !this.liest.some(Boolean)) this.liest.fill(1);
    // Wo steht sie gerade, und wie kam sie her?
    this.jetzt = l.neu || !T ? null : [T > 1 && !F[T - 1] ? [c(T - 2), A[T - 2]] : null, [c(T - 1), A[T - 1]]]; return true;
  }
  /** Wie viele offene Fragen stellt dieser Plan? @returns [nach einer Ankunft, nach zweien] */
  neues(p) {
    const { l, e, W, drei, vier } = this, k = l.k; if (!e) return [0, 0]; l.spiele(e, p, p.length, false, AUS, FE); let v1 = this.jetzt?.[1] || null, v2 = this.jetzt?.[0] || null, n3 = 0, n4 = 0; const da = []; for (let j = 0; j < p.length; j++) { const a = p[j]; if (a === k) { v1 = v2 = null; continue; } if (FE[j] < 0) break; const c = FE[j] % W; if (v1 && this.liest[a]) { const i = (v1[0] * k + v1[1]) * k + a; if (!drei[i] && !da.includes(i)) { da.push(i); n3++; } if (v2 && vier) { const y = ((v2[0] * k + v2[1]) * k + v1[1]) * k + a; if (!vier[y] && !da.includes(-1 - y)) { da.push(-1 - y); n4++; } } } v2 = v1; v1 = [c, a]; } l.uhr.n += p.length * 2; return [n3, n4];
  }
  /** Entwirft einen Versuch, der unterwegs möglichst viele offene Fragen stellt. frisch: von vorn · lang: so viele Tasten */
  entwirf(lang, frisch, r) {
    const { l, e } = this; if (!e || e.m.length !== 1 || l.art[e.m[0]] !== MW) return null; const f = l.formen[e.m[0]]; if (f.zeichen || f.aus) return null; const { k, q } = l, { drei, vier } = this, p = frisch ? [k] : []; let s = frisch ? f.s0 : l.mz[e.m[0]], v1 = frisch ? null : this.jetzt?.[1] || null, v2 = frisch ? null : this.jetzt?.[0] || null; const da = new Set();
    for (let j = 0; j < lang; j++) { let b = -1, bw = -1; for (let a = 0; a < k; a++) { let w = r() * 0.3; if (this.liest[a]) { if (v1 && !drei[(v1[0] * k + v1[1]) * k + a] && !da.has((v1[0] * k + v1[1]) * k + a)) w += 1; if (v2 && vier && !vier[((v2[0] * k + v2[1]) * k + v1[1]) * k + a]) w += 0.5; } if (e.best[a * f.c + s] < 0) w += 0.6; // und wie viel bliebe danach noch zu fragen?
        let c = 0; for (let b2 = 0; b2 < k; b2++) if (this.liest[b2] && !drei[(s * k + a) * k + b2]) c++; w += 0.3 * Math.min(2, c); if (w > bw) { bw = w; b = a; } } if (v1) da.add((v1[0] * k + v1[1]) * k + b); p.push(b); v2 = v1; v1 = [s, b]; s = f.tab[b * q * f.n + s]; } l.uhr.n += lang * k * 5; return p;
  }
}
Ankunft.nr = 0;
