// Die Werkstatt: eine Untersuchung, die in Portionen läuft und jederzeit ruhen darf.
//
// Bis GENESIS IV war eine Suche nach der kürzesten Zustandstafel ein Programm: Es lief ganz durch oder gar nicht (../vier/suchwerk.js). Hier sind dieselben geprüften Schritte einzelne Handlungen. Nach jeder Portion
// kommt die Kontrolle zurück, und wer verteilt (./zuteiler.js), entscheidet neu: noch einmal dasselbe, etwas anderes, eine größere Portion oder Schluss. Was schon gefunden wurde, bleibt liegen. Im Leben gilt das auch
// über mehrere Anlässe hinweg: Wächst das Erlebte, werden die alten Tafeln zum Entwurf der neuen, statt dass jedes Mal bei null begonnen wird.
//
// Alle Zweige arbeiten an denselben Tafeln: Was einer findet, ist für die anderen Entwurf und Schranke zugleich. getrennt: true nimmt ihnen genau das weg (Gegenprobe für die Zusammenarbeit).
//
//   Zweig      eine Art zu suchen, mit eigener Stufe (wie groß ist die nächste Portion), eigenem Konto und eigenem Gedächtnis dafür, was sie zuletzt brachte
//   Portion    ein Schritt eines Zweigs. Sie endet immer und kostet gezählte Rechenschritte
//
// Von mir programmiert: die Portionen, das Weitertragen alter Tafeln, die mitgeführte Mindestzahl an Lagen. Was davon wann läuft, steht hier nicht.
import { zufall } from '../sprache.js';
import { HOECHST } from '../vier/merkwerk.js';
import { Suche } from '../vier/suchwerk.js';
import { Tafelbau, anfangsbaum, felder, laenge } from '../vier/zustandstafel.js';
import { Beweis } from './beweis.js';
import { Erschoepft } from './konto.js';
import { kuerzer } from './kuerzer.js';

/** Die Zweige mit ihren Portionen, klein nach groß. pass, umbau, klettern, unten, glut und farbe sind Schritte der Sprache aus IV mit Zahlen, die die Linien in IV gelernt haben; kuerzer und beweis sind neu und von mir */
export const ZWEIGE = Object.freeze({
  pass: [['pass', 4, 1.5], ['pass', 14, 1.5], ['pass', 40, 1.5]],
  umbau: [['umbau', 12, 0.3], ['umbau', 50, 0.3], ['umbau', 100, 0.15]],
  klettern: [['klettern', 1], ['klettern', 2], ['klettern', 8]],
  unten: [['unten', 600, 0.2], ['unten', 1500, 0.4], ['unten', 6000, 0.6]],
  glut: [['glut', 300, 1, 6], ['glut', 1000, 1, 10], ['glut', 4000, 1, 6]],
  farbe: [['farbe', 1e5, 0.1, 1], ['farbe', 3e5, 0.2, 2], ['farbe', 1.2e6, 0.3, 3]],
  kuerzer: [['kuerzer', 300], ['kuerzer', 1500], ['kuerzer', 6000]],
  beweis: [['beweis', 1e5], ['beweis', 4e5], ['beweis', 1.6e6]],
});
export const NAMEN = Object.freeze(Object.keys(ZWEIGE)), ZAHL = NAMEN.length, STUFEN = 3;

export class Werkstatt extends Suche {
  /** l: { k, q, T, A, O, F, G, tz, uhr } wie bei Suche */
  constructor(l, o = {}) { super(l, o); this.zweige = NAMEN.map(() => ({ stufe: 0, mal: 0, traf: 0, kosten: 0, gewinn: 0, zuletzt: 0, bei: -9, leer: 0 })); this.schritte = 0; this.fund = 0; this.wieder = 0; this.kostenSeit = 0; this.anlass = 0; this.mind = 1; this.letzter = 0; this.entwurf = []; this.widerlegt = false; this.pn = 0; this.kn = 0; this.bn = 0; this.bew = 0; this.sicher = false; this._gleich = 0; this.getrennt = o.getrennt ? NAMEN.map(() => ({ M: new Map(), best: null, mind: 1, bew: 0, sicher: false, C: null })) : null; }
  /** Bits der besten Erklärung; ohne Erklärung gilt das Erlebte selbst */
  get bit() { return this.best ? this.best.alles : 40 + this.l.T * Math.log2(this.b.q); }
  /** Ist diese Portion gerade möglich? Was eine Tafel braucht, wartet, bis es eine gibt. Was sicher kürzest ist, braucht nichts mehr */
  moeglich(z) { if (this.sicher) return false; const n = NAMEN[z], b = this.best; switch (n) { case 'umbau': case 'glut': return !!b; case 'klettern': return !!b && !b.geklettert; case 'unten': return !b || b.n > this.mind; case 'beweis': return !!b && b.n <= 15; default: return true; } }
  /** Bis zu so vielen Lagen ist bewiesen, dass es nichts Kürzeres gibt */
  _bewiesen(n) { if (n > this.bew) this.bew = n; if (this.best && this.bew >= this.best.n) this.sicher = true; }
  schritt(s) {
    const { T, r, hoechst } = this;
    switch (s[0]) {
      // Schnelle Durchgänge. Der allererste folgt nur den Belegen, alle weiteren würfeln; gezählt wird über Portionen hinweg weiter
      case 'pass': { this.zuletzt = false; let g = this.best ? Math.min(hoechst, this.best.n + 1) : hoechst; for (let j = 0; j < s[1]; j++) { const i = this.pn++, m = T.durchgang(r, { mut: i ? s[2] * (0.6 + 0.35 * (i % 5)) : 0, hoechst: g }); this.nimm(m); if (m) g = Math.min(g, m.n + 1); } return true; }
      // Von der sicheren Mindestzahl aufwärts: Geht es mit so wenigen Lagen? Endet eine Suche, bevor ihre Proben verbraucht sind, ist die Zahl sicher zu klein
      case 'unten': { this.zuletzt = false; const oben = this.best ? this.best.n - 1 : hoechst; for (let n = Math.max(1, this.mind); n <= oben; n++) { const m = T.flink(r, n, s[1], s[2]); if (m) { this.nimm(m); break; } if (T.rest > 0) { this.mind = Math.max(this.mind, n + 1); if (n > this.bew) this.bew = n; } } if (this.best && this.bew >= this.best.n) this.sicher = true; return true; }
      case 'kuerzer': { this.zuletzt = false; const n = Math.min(hoechst, this.best ? this.best.n : 14), x = kuerzer(T, r, { hoechst: n, proben: s[1], mut: 0.3 + 0.3 * (this.kn++ % 4), grenze: () => this.best?.alles ?? Infinity, nimm: (m) => this.nimm(m), mindest: Math.min(this.mind, n) }); if (x.fertig && this.best) this._bewiesen(n); return true; }
      case 'beweis': { this.zuletzt = false; const C = this.farben(); if (C.clique.length > this.mind) this.mind = C.clique.length; let rest = s[1]; for (let n = Math.max(this.mind, this.bew + 1); this.best && n <= Math.min(15, this.best.n); n++) { const n0 = this.l.uhr.n, x = C.kuerzeste(n, rest, r, { mut: 0.1 + 0.2 * (this.bn % 4), grenze: () => this.best.alles, nimm: (m) => this.nimm(m) }); rest -= this.l.uhr.n - n0; if (!x.fertig) break; this._bewiesen(n); } this.bn++; if (this.best && this.bew >= this.best.n) this.sicher = true; return true; }
      case 'farbe': { this.zuletzt = false; const C = this.farben(); if (C.clique.length > this.mind) this.mind = C.clique.length; let da = 0; for (let n = Math.max(2, this.mind); n <= hoechst && da < s[3]; n++) { if (this.best && n > this.best.n + 2) break; const m = C.suche(n, s[1], r, s[2]); if (m) { this.nimm(m); da++; } else if (C.bewiesen) this.mind = Math.max(this.mind, n + 1); } return true; }
      default: return super.schritt(s); }
  }
  farben() { return (this.C ||= new Beweis(this.b, this.l.uhr)); }
  /** Rechnet eine Portion. stufe: ausdrücklich gewählt oder die nächste dieses Zweigs · rest: so viele Schritte höchstens; der Wächter bricht ab. @returns {{ z, stufe, kosten, gewinn, ab }} */
  portion(z, stufe = null, rest = Infinity) {
    const Z = this.zweige[z], S = ZWEIGE[NAMEN[z]], i = Math.max(0, Math.min(S.length - 1, stufe ?? Z.stufe)), vor = this.bit, uhr = this.l.uhr, n0 = uhr.n, zahl0 = this.M.size; let ab = false; this._gleich = 0; const g0 = uhr.grenze; if (g0 !== undefined) uhr.grenze = Math.min(g0, n0 + rest);
    const e0 = this.getrennt && this._hinein(z); try { this.schritt(S[i]); } catch (e) { if (!(e instanceof Erschoepft)) throw e; ab = true; } finally { if (g0 !== undefined) uhr.grenze = g0; if (e0) this._hinaus(z, e0); }
    const kosten = uhr.n - n0, gewinn = Math.max(0, vor - this.bit); this.schritte++; Z.mal++; Z.kosten += kosten; Z.bei = this.schritte; Z.zuletzt = gewinn;
    if (gewinn > 1e-6) { Z.traf++; Z.gewinn += gewinn; Z.leer = 0; this.fund = this.schritte; this.kostenSeit = 0; this.wieder = 0; Z.stufe = 0; } else { Z.leer++; this.kostenSeit += kosten; this.wieder += this._gleich; if (stufe === null && Z.stufe < S.length - 1) Z.stufe++; } this.letzter = gewinn; this.neue = this.M.size - zahl0; return { z, stufe: i, kosten, gewinn, ab };
  }
  /** Ohne Übergabe: Jeder Zweig kennt nur, was er selbst gefunden und bewiesen hat. Ausgewählt wird am Ende die kürzeste */
  _hinein(z) { const e = this.getrennt[z], alt = { M: this.M, best: this.best }; for (const k of ['M', 'best', 'mind', 'bew', 'sicher', 'C']) this[k] = e[k]; this._bs = null; return alt; }
  _hinaus(z, alt) { const e = this.getrennt[z]; for (const k of ['M', 'best', 'mind', 'bew', 'sicher', 'C']) e[k] = this[k]; this.M = alt.M; this.best = alt.best; for (const [s, m] of e.M) if (!this.M.has(s)) this.M.set(s, m); if (e.best && (!this.best || e.best.alles < this.best.alles - 1e-9)) this.best = e.best; this.mind = 1; this.bew = 0; this.C = null; this.sicher = this.getrennt.some((x) => x.sicher); this._bs = null; }
  /** Dieselbe Tafel noch einmal zu finden ist auch eine Nachricht: Die Suche kreist */
  nimm(m) { if (m && this.best && m.n === this.best.n && JSON.stringify(m.D) === (this._bs ||= JSON.stringify(this.best.D))) this._gleich++; const alt = this.best, x = super.nimm(m); if (this.best !== alt) this._bs = null; return x; }

  // ─────────────────────────────────────────────────────────── Über mehrere Anlässe ──
  /** Das Erlebte ist gewachsen. Alte Tafeln werden geprüft: Was noch aufgeht, bleibt; was widerlegt ist oder an einer Stelle nichts sagt, wird zum Entwurf. Mehr Erlebtes kann nie mit weniger Lagen auskommen: Die Mindestzahl bleibt gültig, solange dieselben Augenblicke zählen
   * @returns {number} wie viele alte Tafeln unverändert gelten */
  weiter(l, { behalte = 6, eng = false } = {}) {
    const alt = this.viele(behalte), best = this.best, s0 = this._bs || (best && JSON.stringify(best.D)); this.l = l; this.b = anfangsbaum(l); this.T = new Tafelbau(this.b, l.uhr); this.C = null; this.M = new Map(); this.best = null; this._bs = null; this._gleich = 0; this.anfang = l.uhr.n; this.anlass++; this.entwurf = []; if (eng !== !!this.eng) { this.mind = 1; this.bew = 0; this.eng = eng; } let gilt = 0;
    for (const m of alt) { const lose = this.geht(m.D); if (lose === 0) { gilt++; this.nimm({ n: m.n, D: m.D }); } else this.entwurf.push({ n: m.n, D: m.D, lose }); } this.widerlegt = !!best && !(this.best && JSON.stringify(this.best.D) === s0); for (const Z of this.zweige) { Z.stufe = 0; Z.leer = 0; Z.zuletzt = 0; } this.fund = this.schritte; this.kostenSeit = 0; this.wieder = 0; this.letzter = 0; this.pn = Math.min(this.pn, 1); this.bew = Math.max(0, this.mind - 1); this.sicher = false; return gilt;
  }
  /** Aus den Entwürfen neue Tafeln: Das meiste bleibt stehen, neu entschieden wird, was nicht mehr aufgeht */
  erbe(mal = 2) { const n0 = this.l.uhr.n, vor = this.bit; for (const e of this.entwurf.slice(0, mal)) this.nimm(this.T.durchgang(this.r, { mut: 0, hoechst: Math.min(this.hoechst, e.n + 4), alt: e, frei: 0 })); this.entwurf = []; return { kosten: this.l.uhr.n - n0, gewinn: Math.max(0, vor - this.bit) }; }

  // ─────────────────────────────────────────────────────────── Was man sieht, bevor man wählt ──
  /** Merkmale der Lage, für alle Zweige gleich. Nur, was schon bekannt ist */
  lage(X = new Float64Array(LAGE.length)) {
    const { b, best } = this, T = this.l.T, roh = 20 + T * Math.log2(b.q); X[0] = Math.log2(T + 1); X[1] = b.k; X[2] = Math.log2(b.n + 1); X[3] = best ? best.alles / roh : 1.2; X[4] = best ? best.n : 0; X[5] = Math.log2(1 + this.M.size); X[6] = Math.log2(1 + this.wieder); X[7] = Math.min(12, this.schritte - this.fund); X[8] = Math.log2(1 + this.kostenSeit / 1000); X[9] = Math.log2(1 + (this.l.uhr.n - this.anfang) / 1000); X[10] = best ? best.n - this.mind : 9; X[11] = Math.min(20, this.letzter); this.l.uhr.n += 12; return X;
  }
  /** Der ganze Stand als gewöhnliche Daten. Die Uhr gehört dem Fall und wird hier nicht mitgeschrieben */
  stand() { return { M: [...this.M.values()].map((m) => [m.n, m.D, m.bit, m.alles, m.geklettert ? 1 : 0]), best: this.best ? [...this.M.values()].indexOf(this.best) : -1, r: this.r.stand(), zweige: this.zweige.map((z) => ({ ...z })), z: [this.schritte, this.fund, this.wieder, this.kostenSeit, this.anlass, this.mind, this.letzter, this.widerlegt ? 1 : 0, this.eng ? 1 : 0, this.zuletzt ? 1 : 0, this.pn, this.kn, this.bn, this.bew, this.sicher ? 1 : 0, this.neue || 0], anfang: this.anfang, C: this.C ? 1 : 0, entwurf: this.entwurf, hoechst: this.hoechst, deckel: this.deckel === Infinity ? null : this.deckel }; }
  /** Stellt einen Stand wieder her. l.uhr muss schon den alten Zählerstand tragen; das Wiederherstellen selbst wird getrennt gezählt und zurückgegeben (wieder.kosten) */
  static aus(l, d, baum = null) {
    const n0 = l.uhr.n, W = new Werkstatt(l, { baum, hoechst: d.hoechst, deckel: d.deckel ?? Infinity }); for (const [n, D, bit, alles, g] of d.M) { const m = { n, D, bit, alles }; if (g) m.geklettert = true; W.M.set(JSON.stringify(D), m); } W.best = d.best < 0 ? null : [...W.M.values()][d.best]; W.r.setze(d.r); W.zweige = d.zweige.map((z) => ({ ...z })); let z7, z8, z9, z14; [W.schritte, W.fund, W.wieder, W.kostenSeit, W.anlass, W.mind, W.letzter, z7, z8, z9, W.pn, W.kn, W.bn, W.bew, z14, W.neue] = d.z; W.widerlegt = !!z7; W.eng = !!z8; W.zuletzt = !!z9; W.sicher = !!z14; W.entwurf = d.entwurf; if (d.C) W.farben(); W.anfang = d.anfang; W.wiederKosten = l.uhr.n - n0; l.uhr.n = n0; return W;
  }
}
export const LAGE = Object.freeze(['Länge des Erlebten', 'Tasten', 'verschiedene Anfänge', 'Verdichtung', 'Lagen', 'verschiedene Tafeln', 'dieselbe wiedergefunden', 'Portionen seit Fund', 'Arbeit seit Fund', 'Arbeit bisher', 'Abstand zur Mindestzahl', 'letzter Gewinn']);
export { felder, laenge, zufall };
