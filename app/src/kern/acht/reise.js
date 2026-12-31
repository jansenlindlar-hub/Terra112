// „Ein Impuls durch TERRA“: Eine Regel entsteht bei der Mutter, wird einmal gespeichert und erreicht mit einem Impuls Tafeln verschiedener Generationen. Alles wird auf dem Gerät gerechnet, wo es angezeigt wird; vorgegeben sind Fächer, Aufträge, Beispiele und Messgeräte.
// Die Miniaturen sind eingefrorene Stände aus GENESIS VII. Seit ihrer Erzeugung haben sie nichts dazugelernt.
import { Miniatur } from './miniatur.js';
import { Pruefer } from './pruefer.js';
import { Regelwerk, kanon, streu } from './regelwerk.js';
import { Empfaenger, Verteiler } from './verteiler.js';
import { konto, rechne } from './anpassen.js';
import { kurztext } from '../sechs/lex/sprechen.js';
const js = JSON.stringify, inWorten = (p) => kurztext(p).replace(/, dann sonst(?=,|$)/g, ' (bleibt davon nichts übrig, gilt die Reihe selbst)');
/** Ereignisse über einer Grenze. luecke: so viele Werte darunter unterbrechen noch nicht. Diese Messgeräte kennt nur der Prüfer */
export const ereignisse = (luecke) => (x, y) => { let n = 0, still = Infinity; for (const v of x) { if (v > y) { if (still > luecke) n++; still = 0; } else still++; } return n; };
const I = (r, a, b) => a + Math.floor(r() * (b - a + 1)), reihe = (n0, n1, lo, hi, g, wechsel = 0.55) => (r) => { const O = []; let an = r() < 0.5; const n = I(r, n0, n1); while (O.length < n) { O.push(an ? I(r, g + 1, hi) : I(r, lo, g)); if (r() < wechsel) an = !an; } return [O, g]; }, rand = (lo, g, hi) => () => [[[], g], [[hi], g], [[lo], g], [[g], g], [[hi, hi], g], [[hi, lo, hi], g], [[hi, lo, lo, hi], g], [[hi, lo, lo, lo, hi], g], [[lo, hi, lo], g], [[hi, g, hi], g]];
export const FAECHER = { Maschinenwerkstatt: { mess: ereignisse(0), reihe: reihe(6, 14, 90, 110, 100), rand: rand(97, 100, 103) }, Filmstudio: { mess: ereignisse(1), reihe: reihe(6, 14, 0, 9, 2), rand: rand(0, 2, 7) }, Wetter: { mess: ereignisse(2), reihe: reihe(8, 16, 0, 9, 1, 0.45), rand: rand(0, 1, 5) }, Bildanalyse: { mess: ereignisse(0), reihe: reihe(5, 12, 0, 1, 0), rand: rand(0, 0, 1) }, Kasse: { mess: (x, y) => x.filter((v) => v > y).length, reihe: reihe(6, 12, 0, 60, 20), rand: rand(5, 20, 40) } };
export const TEXT = { Maschinenwerkstatt: 'Zähle die Abschnitte, in denen der Motor über der Grenze lag.', Filmstudio: 'Zähle die Sprechstücke für den Schnitt. Ein einzelner leiser Wert dazwischen trennt nicht.', Wetter: 'Wie viele Regenschauer gab es? Pausen bis zu zwei Stunden unterbrechen einen Schauer nicht.', Bildanalyse: 'Zähle die hellen Stellen in dieser Bildzeile.', Kasse: 'Wie viele Einkäufe waren teurer als die Grenze?' };
/** [Kennung, Name, Fach, Generation, wach, Zahl der Beispiele, Saat, Runde, in der ohnehin nachgefragt würde] */
export const TAFELN = [['motor', 'Motorüberwachung', 'Maschinenwerkstatt', 'klein100', true, 3, 2, 5], ['film', 'Filmstudio', 'Filmstudio', 'klein50', true, 2, 4, 3], ['kasse', 'Kasse', 'Kasse', 'klein25', true, 2, 3, 4], ['wetter', 'Wetter', 'Wetter', 'klein10', false, 2, 2, 6]];
const WERTE = [99, 101, 103, 100, 104, 97, 100, 102];
export class Reise {
  /** generationen: { voll, klein100, … } als JSON-Text ihres eingefrorenen Stands */
  constructor({ lex, grund, generationen, zustand = null, art = 'I4', ohneMutter = false, fund = null }) {
    this.o = { lex, grund, generationen }; this.pruefer = new Pruefer(FAECHER, { saat: 7 }); const mini = (id, fach, gen) => new Miniatur({ id, name: id, fach, privat: generationen[gen], lex, grund, saat: 1, wahl: { tafeln: 'frei' } }), werk = new Regelwerk(zustand?.werk), E = [['mutter', 'Mutter', 'Werkbank', 'voll', true], ...TAFELN].filter(([id]) => !((ohneMutter || zustand?.getrennt) && id === 'mutter')).map(([id, name, fach, gen, wach, n, s]) => { const t = new Empfaenger({ id, name, fach, mini: mini(id, fach, gen), generation: gen, wach: zustand ? zustand.tafeln[id].wach : wach, rolle: id === 'mutter' ? 'mutter' : 'tafel', ...(zustand ? { d: zustand.tafeln[id].d } : {}) }); if (!zustand && n) t.d.offen.push({ id: `${id}-frage`, text: TEXT[fach], B: this.pruefer.beispiele(fach, n, s) }); return t; });
    this.V = new Verteiler({ werk, pruefer: this.pruefer, empf: E, art, saat: 3, buch: zustand?.buch || [] }); this.fund = zustand?.fund || fund; this.getrennt = !!zustand?.getrennt || ohneMutter; this.gelesen = this.V.buch.length;
  }
  _neues() { const n = this.V.buch.slice(this.gelesen); this.gelesen = this.V.buch.length; return n.map((b) => ({ ...b, p: undefined, inWorten: b.p ? inWorten(b.p) : null })); }
  /** Was die Ansicht zeigt */
  bild() { const w = this.V.werk; return { zaehler: w.zaehler, getrennt: this.getrennt, regeln: Object.values(w.d.fassung).map((f) => { const v = w.fassung(f.id); return { id: f.id, regel: f.regel, version: f.version, name: f.name, bereich: f.bereich, gilt: f.gilt, bytes: w.bytes(f.id), gesperrt: w.d.gesperrt[f.id]?.grund || null, aktuell: w.d.aktuell[f.regel] === f.id, offen: v.inhalt.offen?.name || null, werte: f.werte, wie: f.herkunft.wie, wer: f.herkunft.wer, inWorten: v.inhalt.kern ? `${v.inhalt.offen.name}-mal: ${inWorten(v.inhalt.schritt)}. Danach: ${inWorten(v.inhalt.kern)}` : inWorten(v.inhalt.p) }; }), tafeln: this.V.empf.map((t) => ({ id: t.id, name: t.name, fach: t.fach, generation: t.generation, bytes: t.mini.bytes, wach: t.wach, stand: t.d.stand, rolle: t.rolle, frage: t.d.offen.map((o) => ({ text: o.text, B: o.B })), werkzeuge: Object.values(t.d.werkzeuge).map((q) => ({ id: q.id, fassung: q.fassung, g: q.g, gesperrt: !!q.gesperrt, darf: this.V.darf(q) })), unveraendert: t.mini.unveraendert(), pruefzahl: t.mini.pruefzahl })), groesse: w.groesse(), schritte: this.V.schritte, meldungen: this.V.meldungen }; }
  /** 1. Die Mutter sucht. Kein Fund ist auch ein Ergebnis */
  suche() { const m = this.V.tafel('mutter'), fach = 'Maschinenwerkstatt', B = this.pruefer.beispiele(fach, 3, 2), r = m.mini.sucht(TEXT[fach], B, { grenze: 60000, mess: (x) => this.pruefer.frage(fach, x, 'mutter') }), I0 = r.p && { p: r.p, ein: ['f', 'z'], aus: 'z' }, u = I0 ? this.pruefer.pruefe(I0, null, fach) : null; this.fund = u?.gut ? { I: I0, u, B } : null; return { text: TEXT[fach], B, gefunden: !!u?.gut, inWorten: r.inWorten, versuche: r.versuche, fragen: r.fragen, geprueft: u?.n || 0, gegen: u?.gegen?.[0] || null, probe: this.fund ? { x: [WERTE, 100], y: rechne(r.p, [WERTE, 100], konto()) } : null }; }
  _regel() { const f = this.fund; return { regel: 'ereignisse', inhalt: f.I, name: 'Ereignisse über einer Grenze zählen', text: TEXT.Maschinenwerkstatt, bereich: ['Maschinenwerkstatt'], gilt: 'jeder Wert, der nicht über der Grenze liegt, trennt', faelle: f.B, herkunft: { wer: 'GENESIS', wo: 'Werkbank', wie: 'eigene Suche der Mutter' }, beleg: f.u }; }
  /** 2. Freigabe und ein Impuls */
  gib() { if (!this.fund) throw new Error('Erst muss die Mutter eine bestätigte Regel haben'); this.V.gib(this._regel()); this.V.abgeglichen(); return this._neues(); }
  trenne() { this.V.empf = this.V.empf.filter((t) => t.rolle !== 'mutter'); this.getrennt = true; return this._neues(); }
  wecke(id) { this.V.wecke(id); return this._neues(); }
  /** Nimmt die jüngste gültige Fassung zurück */
  zurueck(id = this.V.werk.d.aktuell.ereignisse) { this.V.widerrufe(id, 'von Hand zurückgenommen', 'Mensch'); this.V.abgeglichen(); return this._neues(); }
  /** Dieselbe alte Meldung kommt noch einmal, an alle wachen Tafeln */
  nochmal() { const e = [...this.V.werk.d.protokoll].reverse().find((q) => q.art !== 'widerruf'); if (!e) return []; for (const t of this.V.empf) if (t.wach) this.V.verarbeite(t, e, 0); return this._neues(); }
  zustand() { return { ...this.V.zustand(), fund: this.fund, getrennt: this.getrennt }; }
  /** Alles beenden und nur aus dem gespeicherten Text neu aufbauen */
  neustart() { const text = js(this.zustand()); return new Reise({ ...this.o, zustand: JSON.parse(text) }); }
  /** Ein Auftrag von außen: Darf die Tafel antworten? */
  nutze(id, x) { const t = this.V.tafel(id), w = Object.values(t.d.werkzeuge).at(-1); if (!w) return { offen: true, grund: 'noch kein Werkzeug' }; const r = this.V.nutze(id, w.id, x); return { ...r, wahr: FAECHER[t.fach].mess(...x) }; }
  sichern() { return js({ art: 'terra-impuls', v: 1, sha: streu(kanon(this.zustand())), d: this.zustand() }); }
  static lies(text, o) { let q; try { q = JSON.parse(text); } catch { throw new Error('Die Datei ist beschädigt'); } if (q?.art !== 'terra-impuls' || q.sha !== streu(kanon(q.d))) throw new Error('Die Datei passt nicht oder wurde verändert'); Regelwerk.ausText(js({ art: 'terra-regelwerk', v: 1, d: q.d.werk })); return new Reise({ ...o, zustand: q.d }); }
  /**
   * Dieselben Fragen auf vier Wegen: ohne Tafel mit eigener Suche, mit stiller Tafel (Regel wird gelesen, wenn ohnehin nachgefragt wird), mit Blick auf den Zähler in jeder Runde und mit Impuls.
   * Die Regel wird in Runde 2 frei. Gezählt wird, in welcher Runde eine geprüfte Lösung da ist und was sie gekostet hat
   */
  vergleiche({ eigen = true, grenze = 30000 } = {}) {
    const frei = 2, O = { wege: [], eigen: [] }; if (eigen) for (const [id, name, fach, gen, , n, s] of TAFELN) { const m = new Miniatur({ id, name, fach, privat: this.o.generationen[gen], lex: this.o.lex, grund: this.o.grund, saat: 1, wahl: { tafeln: 'frei' } }), B = this.pruefer.beispiele(fach, n, s), r = m.sucht(TEXT[fach], B, { grenze, mess: (x) => this.pruefer.frage(fach, x, 'eigen') }), u = r.p ? this.pruefer.pruefe({ p: r.p }, null, fach) : null; O.eigen.push({ id, name, geloest: !!u?.gut, versuche: r.versuche, fragen: r.fragen }); }
    for (const [weg, art, takt] of [['Stille Tafel', 'I1', 0], ['Blick auf den Zähler', 'I1', 1], ['Impuls', 'I4', 0]]) { const R = new Reise({ ...this.o, art, fund: this.fund, ohneMutter: false }), V = R.V, wann = {}, da = () => { for (const t of V.empf) if (!wann[t.id] && Object.values(t.d.werkzeuge).some((w) => V.darf(w))) wann[t.id] = runde; }; let runde = 1, blicke = 0; for (; runde <= 7; runde++) { if (runde === frei) { V.gib(R._regel()); if (art !== 'I1') V.abgeglichen(); da(); } if (takt) for (const t of V.empf) if (t.wach) { blicke++; if (V.wecke(t.id).neues) da(); } for (const [id, , , , , , , r0] of TAFELN) if (r0 === runde) { V.wecke(id); da(); } } O.wege.push({ weg, wann, schritte: V.schritte, meldungen: V.meldungen, blicke, bytes: V.buch.reduce((s, b) => s + (b.kosten?.bytes || 0), 0), umsonst: V.buch.filter((b) => b.was === 'reaktion' && b.kosten.schritte > 0 && !b.hilft).length, fragen: V.buch.reduce((s, b) => s + (b.kosten?.fragen || 0), 0), regeln: Object.keys(V.werk.d.aktuell).length, gemeinsam: !!V.werk.aktuell('ereignisse')?.inhalt.kern }); }
    return { ...O, frei, bedarf: Object.fromEntries(TAFELN.map((t) => [t[0], t[7]])) };
  }
}
