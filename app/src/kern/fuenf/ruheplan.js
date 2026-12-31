// Der Ruheplan: rechnen, wenn es etwas Neues zu wissen gibt, sonst schweigen.
//
// Der Anlass, gemessen am 29.12.2026 gegen 05:09: Mit fester Verteilung gehen in einem Leben im Mittel 565 Portionen in die Tafeln, und 99 von 100 bringen nichts (94 % der Rechenarbeit dieses Zweigs). Es wird immer wieder
// dasselbe Erlebte durchsucht. Eine Obergrenze ist aber kein Verbrauchsziel.
//
// Jeder Zweig hat drei Eigenschaften und einen Zustand:
//   Geduld    So viele Beobachtungen schweigt er nach einer leeren Portion
//   Müdigkeit Um diesen Faktor wird das Schweigen mit jeder weiteren leeren Portion länger
//   Anlauf    Nach so vielen leeren Portionen in Folge nimmt er die nächstgrößere Portion
// Wird die beste Erklärung widerlegt, sind alle sofort wach und fangen wieder klein an. Bringt eine Portion etwas, macht derselbe Zweig gleich weiter. Findet niemand etwas Gültiges, geht es reihum mit wachsenden Portionen weiter,
// höchstens bis zu einem Anteil des Kontos (Notgroschen).
// Von mir: diese Form. Von GENESIS: die Zahlen (tools/kern5/ruhe5.mjs).
import { Lebensplan, NZ } from './lebensplan.js';
/** Je Zweig Geduld (Beobachtungen), Müdigkeit (Faktor), Anlauf (leere Portionen je Größe); dazu Notgroschen: Anteil des ganzen Kontos, der an einem einzigen Schreck ausgegeben werden darf, und die Reihenfolge nach einem Schreck */
export const RUHE0 = Object.freeze([12, 1.6, 2, 4, 1.5, 2, 20, 1.6, 2, 0.12]);
/** Übersetzt zehn gelernte Verschiebungen (Zweierpotenzen um den Ausgang) in die Zahlen des Plans */
export const ruheAus = (x) => RUHE0.map((v, i) => (i === 9 ? Math.min(0.6, v * 2 ** x[i]) : i % 3 === 0 ? Math.max(1, v * 2 ** x[i]) : i % 3 === 1 ? Math.max(1, 1 + (v - 1) * 2 ** x[i]) : Math.max(0.5, v * 2 ** x[i])));
export class Ruheplan extends Lebensplan {
  constructor({ ruhe = RUHE0, ...o }) { super({ art: 'W', ...o }); this.ruhe = ruhe; this.S = Array.from({ length: NZ }, () => ({ ab: 5, leer: 0, stufe: 0 })); this.schreck = 0; this.schreckGeld = 0; }
  nach(l, top) {
    this.widerlegt = top || l.E[0].fehler > 0; if (this.widerlegt) { l._nurGueltige(); for (const s of this.S) { s.ab = 0; s.leer = 0; s.stufe = 0; } this.schreck++; this.schreckGeld = l.kasse && l.kasse.budget < Infinity ? l.kasse.budget * this.ruhe[9] : 1e18; } if (l.T < 5) return;
    for (let n = 0; n < 24; n++) {
      const frei = l.kasse ? l.kasse.jetzt() : Infinity, not = l.E[0].fehler > 0; if (frei <= 0) break; let b = -1, best = Infinity; for (let z = 0; z < NZ; z++) { if (!this.geht(l, z)) continue; const s = this.S[z]; if (!not && s.ab > l.T) continue; /* Zuerst, was wenig kostet; wer schon oft leer ausging, stellt sich hinten an */ const p = this.kosten(z, s.stufe) * (1 + s.leer); if (p < best) { best = p; b = z; } } l.uhr.n += 9;
      if (b < 0) break; const s = this.S[b], k = this.kosten(b, s.stufe); if (k > frei * 1.5 || (not && k > this.schreckGeld * 1.5)) { if (s.stufe > 0) { s.stufe--; if (this.kosten(b, s.stufe) > frei * 1.5) break; } else break; } const a = this.Z[b].aus, g = this.tue(l, b, s.stufe, frei); this.schreckGeld -= this.Z[b].aus - a; const [w, m, h] = this.ruhe.slice(b * 3, b * 3 + 3);
      if (g > 0.01) { s.leer = 0; s.ab = l.T; } else { s.leer++; s.stufe = Math.min(2, Math.floor(s.leer / Math.max(1, h))); s.ab = l.T + Math.max(1, Math.round(w * m ** (s.leer - 1))); if (not && this.schreckGeld <= 0) break; }
    }
  }
}
