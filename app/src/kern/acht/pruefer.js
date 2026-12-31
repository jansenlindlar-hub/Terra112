// Der unabhängige Prüfer. Er allein kennt die Messgeräte der Fächer. Lerner und Tafeln dürfen ihm einzelne Eingaben vorlegen (gezählt und begrenzt) oder eine fertige Regel zur Prüfung geben, mehr nicht.
import { wuerfel } from '../sechs/lex/loeser.js';
import { einsetzen, eins, konto, rechne } from './anpassen.js';
const js = JSON.stringify;
/** fach → { mess: (…Eingaben) => wahrer Wert, reihe: (r) => Eingaben } */
export class Pruefer {
  #F; constructor(faecher, { saat = 1 } = {}) { this.#F = faecher; this.saat = saat; this.fragen = {}; this.geprueft = 0; this.schritte = 0; }
  kennt(fach) { return !!this.#F[fach]; }
  /** Eine einzelne Messung für einen Lerner */
  frage(fach, x, wer = '?') { const f = this.#F[fach]; if (!f) return undefined; (this.fragen[wer] ||= 0); this.fragen[wer]++; try { return f.mess(...x); } catch { return undefined; } }
  /** Beispiele, wie sie ein Auftrag mitbringt */
  beispiele(fach, n = 2, saat = 1) { const f = this.#F[fach], r = wuerfel(saat * 7919 + 5), O = [], da = new Set(); while (O.length < n) { const x = f.reihe(r), k = js(x); if (da.has(k)) continue; da.add(k); O.push({ x, y: f.mess(...x) }); } return O; }
  /** Prüft eine Regel an frischen Fällen dieses Fachs: Randfälle, kleinste Reihen und zufällige. Kein Lerner hat diese Eingaben gesehen, und der Lerner erfährt nur Urteil und höchstens zwei Gegenfälle */
  pruefe(I, g, fach, { n = 60, saat = this.saat + ++this.geprueft } = {}) {
    const f = this.#F[fach]; if (!f) return { gut: false, grund: 'kein Messgerät für dieses Fach', n: 0, gegen: [] }; const p = einsetzen(I, g ?? undefined), r = wuerfel(saat * 104729 + 11), k = konto(5e5), gegen = []; let m = 0; const X = [...f.rand(), ...Array.from({ length: n }, () => f.reihe(r))]; for (const x of X) { let y; try { y = f.mess(...x); } catch { continue; } if (y === undefined) continue; m++; const ist = rechne(p, x, k); if (!eins(ist, y)) { gegen.push({ x, soll: y, ist: ist ?? null }); if (gegen.length >= 2) break; } } this.schritte += k.n; return { gut: m >= 20 && !gegen.length, n: m, gegen, wer: 'unabhängiger Prüfer', saat, schritte: k.n };
  }
}
