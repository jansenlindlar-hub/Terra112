// Das Sparkonto: Was eine Aufgabe weniger kostet als vorgesehen, wird genau einmal gutgeschrieben und dort eingesetzt, wo es voraussichtlich am meisten bringt (Wunsch aus dem Auftrag vom 30. Dezember 2026).
// Jede Buchung hat eine Nummer, eine Herkunft und einen Zweck. Mehr als eingezahlt wurde, lässt sich nicht ausgeben, und dieselbe Ersparnis lässt sich nicht zweimal einzahlen.
export class Sparkonto {
  constructor(d = { stand: 0, buch: [], quellen: {} }) { this.d = d; }
  get stand() { return this.d.stand; }
  einzahlen(betrag, quelle, warum = '') { if (!(betrag > 0)) return 0; if (this.d.quellen[quelle]) throw new Error(`Diese Ersparnis ist schon gutgeschrieben: ${quelle}`); this.d.quellen[quelle] = betrag; this.d.stand += betrag; this.d.buch.push({ nr: this.d.buch.length + 1, ein: betrag, quelle, warum, stand: this.d.stand }); return betrag; }
  auszahlen(betrag, ziel, erwartet = null) { const b = Math.min(betrag, this.d.stand); if (!(b > 0)) return 0; this.d.stand -= b; this.d.buch.push({ nr: this.d.buch.length + 1, aus: b, ziel, erwartet, stand: this.d.stand }); return b; }
  /** Prüft das ganze Buch: Summe der Einzahlungen minus Auszahlungen ergibt den Stand, nie unter null */
  stimmt() { let s = 0; const Q = new Set(); for (const b of this.d.buch) { if (b.ein) { if (Q.has(b.quelle)) return false; Q.add(b.quelle); s += b.ein; } else s -= b.aus; if (s < 0 || s !== b.stand) return false; } return s === this.d.stand; }
}
/** Was GENESIS vor einer Entscheidung über den Stand einer Aufgabe sehen kann: Größe des Modells, Zahl der Zeichen, richtige Kontrollfragen in Folge, bisher gefundene Fehler. Kein Name, keine Lösung */
export const merkmale9 = ({ n, k, m, f }) => { const a = Math.log2(Math.max(1, n)), b = Math.log2(1 + m), c = Math.log2(1 + f); return [1, a, k, b, c, a * b, a * a, b * b]; };
const s = (z) => 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z)))), punkt = (w, x) => { let a = 0; for (let i = 0; i < w.length; i++) a += w[i] * x[i]; return a; };
/** Gelernt aus eigenen Übungsaufgaben (tools/kern9/sparkonto.mjs). jetzt: Wie wahrscheinlich ist das Modell schon für jede Eingabe richtig? wird: Falls nicht, wie wahrscheinlich machen die nächsten Häppchen es richtig? offen: Wie wahrscheinlich führen sie eine noch unvollständige Aufgabe zu einem richtigen Modell? */
export const jetzt = (G, x) => s(punkt(G.jetzt, merkmale9(x)));
/** Erwarteter Gewinn je Häppchen, über die nächsten G.voraus Häppchen gemittelt: Eine Aufgabe, die noch drei Häppchen bis zum ersten vollständigen Modell braucht, soll nicht schon am ersten scheitern */
export const gewinn = (G, x) => (x.voll ? (1 - jetzt(G, x)) * s(punkt(G.wird, merkmale9(x))) : s(punkt(G.offen, merkmale9({ ...x, m: x.h || 0, f: 0 })))) / (G.voraus || 1);
/**
 * Verteilt einen Vorrat auf mehrere angefangene Aufgaben. L: Aufgaben mit lage und gib(E) · wie: 'gezielt' (größter erwarteter Gewinn zuerst), 'gleich' (reihum), 'zufall'
 * Vor jedem Häppchen steht im Buch, welchen Gewinn sie dort erwartet
 */
export function verteile(L, konto, G, { wie = 'gezielt', happen = G.happen, r = Math.random, kosten = 2 } = {}) { let i = 0, n = 0; const W = L.map((a) => (wie === 'gezielt' ? gewinn(G, a.lage) : 0)); while (konto.stand >= happen && n++ < 1e5) { let j; if (wie === 'gezielt') { j = 0; for (let q = 1; q < W.length; q++) if (W[q] > W[j]) j = q; if (!(W[j] > 0)) break; } else if (wie === 'zufall') j = Math.floor(r() * L.length); else j = i++ % L.length; const b = konto.auszahlen(happen, L[j].id ?? j, wie === 'gezielt' ? +W[j].toFixed(4) : null); L[j].gib(b - (wie === 'gezielt' ? kosten : 0)); if (wie === 'gezielt') W[j] = gewinn(G, L[j].lage); } return n; }
/** Kleine Anpassung einer logistischen Schätzung durch Gradientenabstieg. X: Merkmalsreihen, Y: 0 oder 1 */
export function passeAn(X, Y, { runden = 400, rate = 0.5, zaehmung = 1e-4 } = {}) { const d = X[0].length, mu = new Array(d).fill(0), sd = new Array(d).fill(0); for (const x of X) for (let i = 0; i < d; i++) mu[i] += x[i] / X.length; for (const x of X) for (let i = 0; i < d; i++) sd[i] += (x[i] - mu[i]) ** 2 / X.length; for (let i = 0; i < d; i++) sd[i] = Math.sqrt(sd[i]) || 1; mu[0] = 0; sd[0] = 1; const w = new Array(d).fill(0), Z = X.map((x) => x.map((v, i) => (v - mu[i]) / sd[i])); for (let r = 0; r < runden; r++) { const g = new Array(d).fill(0); for (let j = 0; j < Z.length; j++) { const e = s(punkt(w, Z[j])) - Y[j]; for (let i = 0; i < d; i++) g[i] += e * Z[j][i]; } for (let i = 0; i < d; i++) w[i] -= rate * (g[i] / Z.length + zaehmung * w[i]); } const v = w.map((q, i) => q / sd[i]); let c = v[0]; for (let i = 1; i < d; i++) c -= v[i] * mu[i]; v[0] = c; return v.map((q) => +q.toFixed(5)); }
