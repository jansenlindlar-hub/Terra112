// Eine kleine Sprache für erfundene Zeitwelten. Eine Welt besteht aus Größen, Regeln für jeden Schritt und einer Anzeige; mehr kann sie nicht. Grenzen, Vorräte und Rechte stehen außerhalb und lassen sich von innen nicht ändern.
//   { name, schritt: 'Tag', stand: { licht: '0', ton: '0' }, regeln: [{ ziel: 'licht', plus: '1000' }, …], zeigt: [{ name: 'Licht', aus: 'licht', art: 'ab' }, …] }
// Regeln dürfen einen Zeitraum haben (ab, bis), nur jeden n-ten Schritt gelten (je), von einer anderen Größe abhängen (mal: 'x') oder eine Größe im Kreis führen (kreis: 7).
import { Bruch } from './bruch.js';
const NAME = /^[a-zäöü][a-zäöü0-9]{0,15}$/, ARTEN = { ab: 'abgeschnitten', nah: 'gerundet', genau: 'genau' }, GRENZE = { groessen: 12, regeln: 32, zeigt: 8 };
export const VORRAT = 400000;
/** Prüfen, bevor irgendetwas gerechnet wird. Unbekanntes wird abgelehnt, nicht übergangen */
export function pruefe(W) {
  if (!W || typeof W !== 'object' || !W.stand || !Array.isArray(W.regeln) || !Array.isArray(W.zeigt)) throw new Error('Diese Welt ist unvollständig.'); const G = Object.keys(W.stand); if (!G.length || G.length > GRENZE.groessen || W.regeln.length > GRENZE.regeln || !W.zeigt.length || W.zeigt.length > GRENZE.zeigt) throw new Error('Diese Welt ist zu groß oder leer.'); for (const g of G) { if (!NAME.test(g)) throw new Error(`Diesen Namen kenne ich nicht: ${g}`); Bruch.aus(W.stand[g]); }
  for (const r of W.regeln) { for (const k of Object.keys(r)) if (!['ziel', 'plus', 'mal', 'ab', 'bis', 'je', 'kreis'].includes(k)) throw new Error(`Diesen Befehl gibt es nicht: ${k}`); if (!G.includes(r.ziel)) throw new Error(`Unbekannte Größe: ${r.ziel}`); Bruch.aus(r.plus ?? '0'); if (r.mal !== undefined && (!G.includes(r.mal) || r.mal === r.ziel)) throw new Error('„mal“ braucht eine andere vorhandene Größe.'); for (const k of ['ab', 'bis', 'je', 'kreis']) if (r[k] !== undefined && !(Number.isSafeInteger(r[k]) && r[k] >= (k === 'ab' || k === 'bis' ? 0 : 1))) throw new Error(`„${k}“ muss eine ganze Zahl sein.`); }
  for (const z of W.zeigt) if (!G.includes(z.aus) || !ARTEN[z.art || 'ab']) throw new Error('Die Anzeige passt nicht zur Welt.'); return W;
}
/** Hängt keine Regel von einer Größe ab, wächst alles gleichmäßig: Dann lässt sich jeder Zeitraum genau überspringen */
const springt = (W) => W.regeln.every((r) => r.mal === undefined || !W.regeln.some((q) => q.ziel === r.mal && q.mal !== undefined));
export class Lauf {
  constructor(W) { this.W = pruefe(W); this.t = 0n; this.z = Object.fromEntries(Object.entries(W.stand).map(([k, v]) => [k, Bruch.aus(v)])); this.gerechnet = 0; this.uebersprungen = 0n; }
  _schritt() { this.t++; const t = this.t, alt = this.z, neu = { ...alt }; for (const r of this.W.regeln) { if ((r.ab !== undefined && t < BigInt(r.ab)) || (r.bis !== undefined && t > BigInt(r.bis)) || (r.je && t % BigInt(r.je) !== 0n)) continue; let p = Bruch.aus(r.plus ?? '0'); if (r.mal !== undefined) p = p.mal(alt[r.mal]); neu[r.ziel] = neu[r.ziel].plus(p); if (r.kreis) { const k = BigInt(r.kreis), v = neu[r.ziel], ganz = v.durch(k).ab; neu[r.ziel] = v.minus(ganz * k); } } this.z = neu; this.gerechnet++; }
  /** Genau n Schritte auf einmal, wenn die Regeln es erlauben: Wie oft greift jede Regel in diesem Zeitraum? */
  _sprung(n) {
    const t0 = this.t, t1 = t0 + n, alt = this.z, neu = { ...alt }; const wie = (r) => { let a = t0 + 1n, b = t1; if (r.ab !== undefined && BigInt(r.ab) > a) a = BigInt(r.ab); if (r.bis !== undefined && BigInt(r.bis) < b) b = BigInt(r.bis); if (b < a) return [0n, 0n]; const j = BigInt(r.je || 1), m = b / j - (a - 1n) / j; if (m <= 0n) return [0n, 0n]; const e = ((a + j - 1n) / j) * j; return [m, m * e + (j * m * (m - 1n)) / 2n]; };
    for (const r of this.W.regeln) { const [m, summeT] = wie(r); if (!m) continue; const p = Bruch.aus(r.plus ?? '0'); if (r.mal === undefined) neu[r.ziel] = neu[r.ziel].plus(p.mal(m)); else { /* die andere Größe wächst selbst gleichmäßig: Summe über ihren Verlauf */ const q = this.W.regeln.filter((x) => x.ziel === r.mal); if (q.length > 1 || (q[0] && (q[0].ab !== undefined || q[0].bis !== undefined || q[0].je || q[0].kreis))) return false; const w = q[0] ? Bruch.aus(q[0].plus ?? '0') : new Bruch(0n); neu[r.ziel] = neu[r.ziel].plus(p.mal(alt[r.mal].mal(m).plus(w.mal(summeT - m * (t0 + 1n))))); } if (r.kreis) { const k = BigInt(r.kreis); neu[r.ziel] = neu[r.ziel].minus(neu[r.ziel].durch(k).ab * k); } }
    this.z = neu; this.t = t1; this.uebersprungen += n; return true;
  }
  /** Bis zum Zeitpunkt t. Zurück geht es nie: Dafür gibt es gesicherte Stände */
  bis(t) { t = BigInt(t); if (t < this.t) throw new Error('Ein Lauf geht nur vorwärts.'); const n = t - this.t; if (n > 0n && springt(this.W) && this._sprung(n)) return this; if (n > BigInt(VORRAT)) throw Object.assign(new Error('Dafür reicht der Vorrat nicht.'), { leer: true }); while (this.t < t) this._schritt(); return this; }
  zeigt() { return this.W.zeigt.map((z) => { const v = this.z[z.aus]; return z.art === 'genau' ? v.toString() : String(z.art === 'nah' ? v.nah : v.ab); }); }
  stand() { return { t: String(this.t), z: Object.fromEntries(Object.entries(this.z).map(([k, v]) => [k, v.toString()])) }; }
  static aus(W, s) { const l = new Lauf(W); l.t = BigInt(s.t); for (const k of Object.keys(l.z)) { if (!(k in s.z)) throw new Error('Der Stand passt nicht zu dieser Welt.'); l.z[k] = Bruch.aus(s.z[k]); } return l; }
}
/**
 * Der erste Unterschied zwischen zwei Verläufen. Halbieren wäre hier falsch: Ein Unterschied darf wieder verschwinden. Deshalb wird Schritt für Schritt verglichen, solange der Vorrat reicht.
 * Reicht er nicht, folgt ein Bereich: bis hierhin sicher gleich, spätestens dort sicher verschieden. @returns { t } | { von, bis } | { gleichBis }
 */
export function ersterUnterschied(A, B, ende, { vorrat = VORRAT, vergleich = (a, b) => a.zeigt().join('|') === b.zeigt().join('|') } = {}) {
  const a = new Lauf(A), b = new Lauf(B); ende = BigInt(ende); if (vorrat <= 0) return { leer: true, arbeit: 0 }; let n = 0; if (!vergleich(a, b)) return { t: 0n, arbeit: 1, a: a.zeigt(), b: b.zeigt() };
  while (a.t < ende && n < vorrat) { a._schritt(); b._schritt(); n += 2; if (!vergleich(a, b)) return { t: a.t, arbeit: n, a: a.zeigt(), b: b.zeigt() }; }
  if (a.t >= ende) return { gleichBis: ende, arbeit: n }; const von = a.t; /* Von hier an nur noch Stichproben, jedes Mal doppelt so weit */ for (let s = 1n; ; s *= 2n) { const t = von + s < ende ? von + s : ende; try { a.bis(t); b.bis(t); } catch (e) { if (!e.leer) throw e; return { gleichBis: von, unklarBis: ende, arbeit: n }; } n += 2; if (!vergleich(a, b)) return { von: von + 1n, bis: t, arbeit: n, a: a.zeigt(), b: b.zeigt() }; if (t === ende) return { gleichBis: von, stichprobenBis: ende, arbeit: n }; }
}
/** Was hätte heute gereicht? Die kürzeste Messung, die beide Welten trennt: mit der vorhandenen Anzeige oder mit einer feineren */
export function gereicht(A, B, { feiner = [1, 2, 4, 10, 100, 1000], hoechstens = 5000 } = {}) { const L = []; for (const f of feiner) { const v = (l) => l.W.zeigt.map((z) => String(l.z[z.aus].mal(f).ab)).join('|'), u = ersterUnterschied(A, B, hoechstens, { vorrat: 2 * hoechstens, vergleich: (a, b) => v(a) === v(b) }); if (u.t !== undefined && (!L.length || u.t < L.at(-1).t)) L.push({ feiner: f, t: u.t }); if (u.t === 1n) break; } return L; }
export { ARTEN };
