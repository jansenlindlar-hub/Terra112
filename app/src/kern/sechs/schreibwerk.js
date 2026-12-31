// Das Schreibwerk: aus dem Erlebten ein Programm schreiben, das es erklärt.
//
// Ein Programm hat bis zu drei Speicher (Zahl oder Liste) und je Taste höchstens eine Zeile je Speicher; „sonst“ gilt für alle Tasten ohne eigene Zeile. Zwei Augenblicke mit gleicher Taste und verschiedenem Zeichen müssen
// verschiedene Speicher haben. Der erste Verstoß ist ein Gegenbeispiel, und jede Reparatur muss genau dieses Gegenbeispiel auflösen: eine Zeile neu schreiben, eine ändern, einen Speicher dazunehmen oder einen Baustein aus der
// eigenen Bibliothek einsetzen. So wächst ein Programm an seinen Fehlern. Gesucht wird nach Länge (Preis in Bit nach der eigenen Erfahrung) plus einem Aufschlag für jeden noch unerklärten Augenblick.
//
// Die Halde der angefangenen Programme bleibt das ganze Leben liegen: Neue Beobachtungen machen alte Gegenbeispiele nicht ungültig, darum geht die Suche nach jeder Pause dort weiter, wo sie aufgehört hat.
// Hat ein Programm keinen Verstoß mehr, wird je Taste die kürzeste Ablesung gesucht, die alle Zeichen trennt. Sie macht aus dem Speicher eine Vorhersage auch für Lagen, die noch nie da waren.
import { FEHL } from './ausdruck.js';
import { JsMotor, LESE, NVMAX } from './motor.js';
import { WasmMotor } from './wasmmotor.js';

const l2 = Math.log2;
/** Was über eine Liste ausgerechnet wurde, gilt für alle Programme, die auf dieselbe Liste stoßen */
class Merk { constructor(M) { this.M = M; this.m = new Map(); } wert(name, i, f) { let L = this.m.get(name); if (!L) this.m.set(name, (L = new Map())); let v = L.get(i); if (v === undefined) { v = f(this.M.inhalt(i)); if (v === undefined || v === null || v !== v) v = FEHL; L.set(i, v); } return v; } }
const FREI = { js: [], wasm: [] };
/** Gründliches Ablesen für die wenigen besten Programme: teurere Ablesungen sind erlaubt, sie verallgemeinern oft besser als eine lange Tafel */
export const TIEF = Object.freeze({ ein: 14, liste: 11, zwei: 11, paar: 8 });
export class Schreibwerk {
  /** k Tasten, q Zeichen · X Erfahrung · motor: 'wasm' (schnell) oder 'js' (Referenz, rechnet dasselbe) */
  constructor(k, q, X, { kappa = 0.4, viele = 6, breite = 60000, motor = 'wasm', listen, dabits, lese = LESE, tief = TIEF, rand = 8, wandern = 0.8 } = {}) {
    this.wandern = wandern;
    this.rand = rand; this.flach = lese; this.tief = tief;
    this.k = k; this.q = q; this.X = X; this.kappa = kappa; this.viele = viele; this.lq = l2(Math.max(2, q)); this.M = (FREI[motor].pop() || (motor === 'js' ? new JsMotor() : new WasmMotor())).neu(k, q, X, { kappa, breite, listen, dabits, lese }); this.B = new Merk(this.M); this.gut = []; this.gefunden = 0;
  }
  /** Gibt den Motor zurück, damit ihn das nächste Leben benutzen kann */
  fertig() { if (this.M) FREI[this.M.art].push(this.M); this.M = null; }
  get T() { return this.M.T; } get A() { return this.M.A; } get O() { return this.M.O; } get zahl() { return { ...this.M.zahl, gefunden: this.gefunden }; }
  /** Gezählte Schritte insgesamt */
  get uhr() { return this.M.uhr; }
  erlebe(a, o, frisch) { this.M.erlebe(a, o, frisch); }
  lauf(P) { return this.M.lauf(P); }
  /** Rechnet weiter, bis das Guthaben verbraucht ist oder nichts Kürzeres mehr kommen kann. @returns hat sich an den besten Programmen etwas geändert? */
  /** Wie verhält sich jede Taste bisher? Vier Fragen mit je drei Antworten: Folgt immer dasselbe Zeichen? Bleibt das Zeichen stehen? Ändert der zweite Druck noch etwas? Geht es immer um denselben Schritt weiter? */
  lagen() { const { A, O, k, q, T, M } = this, N = new Int32Array(k), G = Array.from({ length: k }, () => [0, 0, 0, 0]), Z = Array.from({ length: k }, () => new Map()), D = Array.from({ length: k }, () => new Int32Array(q)); for (let t = 0; t < T; t++) { const a = A[t], o = O[t], g = G[a]; N[a]++; Z[a].set(o, (Z[a].get(o) || 0) + 1); if (M.von(t) === t) continue; g[0]++; if (o === O[t - 1]) g[1]++; else D[a][(o - O[t - 1] + q) % q]++; if (A[t - 1] === a) { g[2]++; if (o === O[t - 1]) g[3]++; } } return G.map((g, a) => { let H = 0, d = 0; for (const v of Z[a].values()) H -= (v / N[a]) * l2(v / N[a]); for (const v of D[a]) if (v > d) d = v; const e = H / this.lq, s = g[0] ? g[1] / g[0] : 0, r = g[2] ? g[3] / g[2] : 0, m = g[0] ? d / g[0] : 0; return `${e < 0.02 ? 0 : e < 0.55 ? 1 : 2}${s > 0.9 ? 2 : s > 0.45 ? 1 : 0}${r > 0.97 ? 2 : r > 0.6 ? 1 : 0}${m > 0.8 ? 2 : m > 0.45 ? 1 : 0}`; }); }
  arbeite(guthaben) {
    if (!this.T) return false; // ohne eine einzige Beobachtung gibt es nichts zu erklären, und die Uhr bliebe stehen
    if (this.X.LK) { const { I } = this.X.LK; this.M.setzeLagen(this.lagen().map((s) => I.get(s) ?? -1)); }
    const schluss = this.uhr + guthaben, ende = this.uhr + guthaben * (this.tief ? 0.8 : 1), G = () => (this.gut.length >= this.viele ? this.gut[this.viele - 1].laenge : this.gut.length ? this.gut[0].laenge + this.rand : Infinity); let neu = this._pruefeGute(); const nimm = (P) => { if (guthaben < 3e5 && schluss - this.uhr < 1e5) return; /* für eine Ablesung reicht es nicht mehr */ if (!this._liesAb(P, G())) return; P.laengeAlt = P.laenge; this.gefunden++; P.nr = this.gefunden; this._ordne(P); neu = true; };
    // Zwei Wege zum Programm: ganze Programme überarbeiten (wandern) und vom Kürzesten her aufzählen (Halde). Jeder bekommt seinen Teil
    if (this.wandern) { this.M._wanderNeu(); const halb = this.uhr + (ende - this.uhr) * this.wandern; while (this.M.uhr < halb) { const P = this.M.wandere(halb); if (!P) break; P.weg = 'gewandert'; nimm(P); } }
    while (this.wandern < 1 && this.M.uhr < ende) { const P = this.M.suche(ende, G()); if (!P) break; nimm(P); }
    if (this.tief && guthaben >= 3e5) { this.M.grenzen(this.tief); let erst = true; for (const P of this.gut.slice(0, this.viele)) if (P.tiefT !== this.T && (erst || this.uhr < schluss)) { erst = false; this.M.lauf(P); this._liesAb(P, Infinity); P.tiefT = this.T; P.laengeAlt = P.laenge; } this.M.grenzen(this.flach); const G = this.gut; this.gut = []; for (const P of G) this._ordne(P); }
    return neu;
  }
  /** Frühere Lösungen, die inzwischen widerlegt sind, gehen mit ihrem Gegenbeispiel zurück auf die Halde: von dort werden sie repariert */
  _pruefeGute() { let neu = false; const G = this.gut; this.gut = []; for (const P of G) { const e = this.M.lauf(P); if (!e.kon && !e.ungueltig) { this._liesAb(P, Infinity); this._ordne(P); if (P.laenge !== P.laengeAlt) neu = true; P.laengeAlt = P.laenge; } else { neu = true; if (!e.ungueltig) this.M.zurueck(P, e); } } return neu; }
  /** Nach einem Lauf ohne Verstoß: Ablesungen suchen. @returns false, wenn das Programm damit zu lang würde */
  _liesAb(P, grenze) { const l = this.M.ablesen(P, grenze); if (!l) return false; P.lese = l.lese; P.laenge = l.laenge; return true; }
  /** Wie hätte P die Beobachtungen ab T0 vorausgesagt? sag: Vorhersager mit dem Wissen von damals */
  nachgesehen(P, sag, T0) { let r = 0, f = 0, o = 0, F = null; for (let t = T0; t < this.T; t++) { const v = this.M.von(t); F = this.A.slice(v, t + 1); const z = sag(F); if (z < 0) o++; else if (z === this.O[t]) r++; else f++; } return { r, f, o, T: T0 }; }
  _ordne(P) { const G = this.gut; if (G.some((x) => x !== P && Math.abs(x.laenge - P.laenge) < 1e-9 && x.L.length === P.L.length && x.L.every((y, i) => y === P.L[i]) && x.m === P.m && x.s.every((y, i) => y === P.s[i]))) return; let i = G.length; G.push(P); while (i > 0 && G[i - 1].laenge > P.laenge) { G[i] = G[i - 1]; i--; } G[i] = P; if (G.length > this.viele * 3) G.length = this.viele * 3; }
  /** Klasse, die eine Ablesung einem Speicher zuordnet. FEHL: gibt es hier nicht */
  klasse(l, v0, v1, v2, a = -1) {
    const { B } = this, hol = (i, F) => { const v = i === 0 ? v0 : i === 1 ? v1 : v2; return F ? (F.taste ? (a < 0 ? FEHL : B.wert(`${F.name}|${a}`, v, (L) => F.f(L, a))) : B.wert(`${F.name}${F.c}`, v, (L) => F.f(L, F.c))) : v; };
    switch (l.art) { case 'fest': return 0; case 'roh': return ((v0 + 512) * 1048583 + (v1 + 512) * 4099 + v2 + 512) % 2147483647; case 'ein': { const w = hol(l.i, l.F); return w === FEHL ? FEHL : l.x ? l.x.f(w, 0, 0, l.x.c, l.x.d, B) : w; } case 'zwei': { const w = hol(l.i, l.F), u = hol(l.j, l.G); return w === FEHL || u === FEHL ? FEHL : l.x.f(w, u, 0, l.x.c, l.x.d, B); } case 'paar': { const w = hol(l.i, l.F), u = hol(l.j, l.G); if (w === FEHL || u === FEHL) return FEHL; const p = l.x ? l.x.f(w, 0, 0, l.x.c, l.x.d, B) : w, r = l.y ? l.y.f(u, 0, 0, l.y.c, l.y.d, B) : u; return p * 4096 + r; } default: return FEHL; }
  }
}
/** Macht aus einem fertigen Programm einen Vorhersager: Klassen und ihre Zeichen aus dem Erlebten. Unbekannte Klasse: −1, bei direkter Ablesung der Zahlenwert selbst */
export function vorhersager(W, P) {
  const M = P.lese.map(() => new Map()), g = (a) => (P.m ? 0 : a), { S } = (W.M.lauf(P), W.M); for (let t = 0; t < W.T; t++) { const a = g(W.A[t]), l = P.lese[a]; if (l.art !== 'fest' && l.art !== 'nie') M[a].set(W.klasse(l, S[0][t], S[1][t], S[2][t], P.m ? -1 : a), W.O[t]); }
  return (F) => { const n = F.length - 1, a = g(F[n]), l = P.lese[a]; if (l.art === 'nie') return -1; if (l.art === 'fest') return l.o; const v = W.M.stand(P, F, n + P.m); if (!v) return -1; const c = W.klasse(l, v[0], v[1], v[2], P.m ? -1 : a); if (c === FEHL) return -1; const o = M[a].get(c); return o !== undefined ? o : l.direkt && c >= 0 && c < W.q ? c : -1; };
}
export { NVMAX };
