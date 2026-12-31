// Satzkunde: Welche Sätze bekommen einen Namen, und wie weit darf man ihnen trauen?
//
// GENESIS liest dazu ihre eigenen früheren Leben noch einmal. An mehreren Stellen eines Lebens hält sie an, baut die Tafel, die sie damals gehabt hätte, und fragt jeden Satz der Grundform mit jeder Verteilung der Tasten: Gilt er bisher
// überall, wo man es nachsehen kann? Wie oft? Und was würde er über Stellen sagen, an denen sie noch nie war? Ob das stimmt, zeigt ihre eigene spätere Tafel desselben Lebens. Eine richtige Lösung sieht sie nie.
//
//   verlass(Satz, Bestätigungen)   Anteil der Vorhersagen, die sich später als richtig erwiesen, mit vorsichtigem Anfang
//   wortschatz                     die Sätze, die bei gemeinsamer Anwendung wirklich Lücken richtig füllen; alle anderen bleiben ohne Namen
//
// Jeder Satz mit Namen trägt Kennung, Fassung, Erklärung, Herkunft, Gültigkeit, Kosten, eine Probe und seinen Grenzfall (den ersten Fall, in dem er trotz Bestätigung falsch war).
import { Blatt, ZEICHENSAETZE, alleSaetze, satzDeutsch, satzText, verteilungen } from './saetze.js';
export const EIMER = 7;
const eimer = (c) => Math.min(EIMER - 1, c);
/** Alle Sätze, die bisher überall gelten und etwas zu sagen hätten. nur: Nummern des Wortschatzes · @returns [{ i, T, c, l }] */
export function gilt(B, saetze, nur = null) { const L = [], k = B.k; const eins = (x, i) => { if (x.s > k) return; for (const T of verteilungen(k, x.s)) { if (x.u && x.s === 2 && x.sym && T[0] > T[1]) continue; const c = x.z ? B.pruefeZ(x, T) : B.pruefe(x, T); if (c >= 1 && B.luecken > 0) L.push({ i, T, c, l: B.luecken }); } }; if (nur) for (const i of nur) eins(saetze[i], i); else saetze.forEach(eins); return L; }
export const SAETZE = () => { const A = alleSaetze(); return [...A, ...ZEICHENSAETZE.map((z, j) => ({ ...z, nr: A.length + j }))]; };
export class Satzkunde {
  constructor() { this.S = SAETZE(); const n = this.S.length; this.gut = new Float64Array(n * EIMER); this.schlecht = new Float64Array(n * EIMER); this.gesehen = new Float64Array(n); this.widerlegt = new Float64Array(n); this.wortschatz = null; this.grenzfall = new Map(); this.leben = 0; }
  /** Erfahrung aller Sätze gleicher Art mit so vielen Bestätigungen: das Vorurteil für einen Satz, über den sie noch wenig weiß */
  _vorurteil() { const g = new Float64Array(2 * EIMER), s = new Float64Array(2 * EIMER); this.S.forEach((x, i) => { for (let c = 0; c < EIMER; c++) { const z = (x.z ? EIMER : 0) + c; g[z] += this.gut[i * EIMER + c]; s[z] += this.schlecht[i * EIMER + c]; } }); this.vor = Float64Array.from({ length: 2 * EIMER }, (_, z) => (g[z] + 1) / (g[z] + s[z] + 3)); }
  verlass(i, c) { if (!this.vor) this._vorurteil(); const z = i * EIMER + eimer(c), v = this.vor[(this.S[i].z ? EIMER : 0) + eimer(c)]; return (this.gut[z] + 6 * v) / (this.gut[z] + this.schlecht[z] + 6); }
  /** Welche Sätze können diesen Verlass überhaupt erreichen, egal wie oft sie sich hier bestätigen? Die anderen zu prüfen wäre umsonst: Ihr Ergebnis würde ohnehin weggeworfen */
  taugliche(ab, nur = null) { const s = `${ab}|${nur ? nur.length : 'alle'}`; if (this.taugt?.s === s && this.taugt.nur === nur) return this.taugt.L; const L = (nur || this.S.map((_, i) => i)).filter((i) => { for (let c = 1; c < EIMER; c++) if (this.verlass(i, c) >= ab) return true; return false; }); this.taugt = { s, nur, L }; return L; }
  /** Eine Stelle eines früheren Lebens: B die Tafel von damals, E die eigene Tafel vom Ende */
  lies(B, E) {
    const W = B.wege(), ziel = W.map((w) => (w ? E.geh(w) : -1)); this.vor = null; this.taugt = null; for (let i = 0; i < this.S.length; i++) { const x = this.S[i]; if (x.s > B.k) continue; for (const T of verteilungen(B.k, x.s)) { const c = x.z ? B.pruefeZ(x, T) : B.pruefe(x, T); if (c < 0) { this.widerlegt[i]++; continue; } if (!c) continue; this.gesehen[i]++; if (!B.luecken) continue; const L = x.z ? B.fuelleZ(x, T, false) : B.fuelle(x, T, false); let g = 0, s = 0; for (const [u, a, v] of L) { if (ziel[u] < 0) continue; const wahr = x.z ? E.S[ziel[u] * E.k + a] : E.D[ziel[u] * E.k + a]; if (wahr < 0) continue; const soll = x.z ? v : ziel[v]; if (soll < 0) continue; if (wahr === soll) g++; else s++; } const z = i * EIMER + eimer(c), n = g + s; if (n) { this.gut[z] += g / n; this.schlecht[z] += s / n; if (s && !g && !this.grenzfall.has(i)) this.grenzfall.set(i, { n: B.n, k: B.k, D: Array.from(B.D.subarray(0, B.n * B.k)), T, c }); } } }
  }
  /** So viele Schritte kostet eine Runde höchstens */
  kosten(I, B) { let c = 0; for (const i of I) { const x = this.S[i]; if (x.s <= B.k) c += verteilungen(B.k, x.s).length * (x.z ? 2 : x.u.length + x.v.length); } return c * B.n; }
  /** Ergänzt eine Tafel um alles, was aus verlässlichen Sätzen folgt, die verlässlichsten zuerst. @returns { B, benutzt: [{ i, T, c, p, L }] } */
  ergaenze(B0, { ab = 0.8, runden = 3, nur = this.wortschatz, hoechst = 40, darf = Infinity } = {}) {
    const B = B0.kopie(), benutzt = [], gut = this.taugliche(ab, nur), hoch = darf === Infinity ? 0 : this.kosten(gut, B); for (let r = 0; r < runden; r++) { if (B.arbeit + hoch > darf) break; const K = gilt(B, this.S, gut).map((x) => ({ ...x, p: this.verlass(x.i, x.c) })).filter((x) => x.p >= ab).sort((a, b) => b.p - a.p || b.c - a.c || a.i - b.i).slice(0, hoechst); if (!K.length) break; let neu = 0; for (const x of K) { const s = this.S[x.i], c = s.z ? B.pruefeZ(s, x.T) : B.pruefe(s, x.T); if (c < 1 || !B.luecken) continue; const L = s.z ? B.fuelleZ(s, x.T) : B.fuelle(s, x.T); if (L.length) { neu += L.length; benutzt.push({ ...x, L }); } } if (!neu) break; }
    B0.arbeit += B.arbeit; return { B, benutzt };
  }
  text() { const L = []; this.S.forEach((x, i) => { if (this.gesehen[i] || this.widerlegt[i]) L.push([i, this.gesehen[i], this.widerlegt[i], Array.from(this.gut.subarray(i * EIMER, (i + 1) * EIMER), (v) => Math.round(v * 100) / 100), Array.from(this.schlecht.subarray(i * EIMER, (i + 1) * EIMER), (v) => Math.round(v * 100) / 100)]); }); return { fassung: 1, saetze: this.S.length, leben: this.leben, L, wortschatz: this.wortschatz, grenzfall: [...this.grenzfall] }; }
  static aus(t) { const K = new Satzkunde(); if (t.saetze !== K.S.length) throw new Error('andere Grundform'); for (const [i, g, w, a, b] of t.L) { K.gesehen[i] = g; K.widerlegt[i] = w; K.gut.set(a, i * EIMER); K.schlecht.set(b, i * EIMER); } K.wortschatz = t.wortschatz; K.grenzfall = new Map(t.grenzfall); K.leben = t.leben; return K; }
  /** Der Wortschatz auf Deutsch */
  woerterbuch() { return (this.wortschatz || []).map((i) => { const x = this.S[i], g = this.gut.subarray(i * EIMER, (i + 1) * EIMER).reduce((a, b) => a + b, 0), s = this.schlecht.subarray(i * EIMER, (i + 1) * EIMER).reduce((a, b) => a + b, 0); return { nr: i, kurz: satzText(x), deutsch: satzDeutsch(x), gesehen: this.gesehen[i], widerlegt: this.widerlegt[i], richtig: Math.round(g), falsch: Math.round(s) }; }); }
}
export { Blatt };
