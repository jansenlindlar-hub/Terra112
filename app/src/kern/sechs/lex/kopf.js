// Der ganze Weg: Auftrag lesen, Programm suchen, bei Mehrdeutigkeit mit einem selbst erfundenen Gegentest fragen, prüfen, als Werkzeug ablegen, später wiederverwenden.
// Alles Gelernte steht im Zustand (reines JSON). Aus Zustand und Fibel entsteht nach einem Neustart genau derselbe Kopf.
import { GRIFFE, griffeIn, kopie, schritte } from './griffe.js';
import { FUELL, Lernstand, folge } from './lex.js';
import { Gedaechtnis } from './gedaechtnis.js';
import { art, erfinde, gemeinsam, gleich, laufeMit, wuerfel } from './loeser.js';
import { benenne, erklaere, kurztext, python } from './sprechen.js';
import { fibelpaare, fuelle, lernpaare, traum } from './ueben.js';
import { Versteher, bau, kurz } from './versteher.js';
import { zaehleFolgen } from '../../sieben/folgen.js';
export const LEER = () => ({ v: 1, werkzeuge: [], erfahrungen: [], fragen: 0, auftraege: 0, zaehler: 0 });
/** Ersetzt genannte Zahlen durch veränderliche Eingaben. @returns { p, dazu: [Zahlen] } */
function verallgemeinere(p, zahlen, n0) { const dazu = [], Z = new Set(zahlen); const geh = (q) => { if ('c' in q && typeof q.c === 'number' && Z.has(q.c)) { let i = dazu.indexOf(q.c); if (i < 0) i = dazu.push(q.c) - 1; return { x: n0 + i }; } return q.args ? { ...q, args: q.args.map(geh) } : { ...q }; }; return { p: geh(p), dazu }; }
export class Kopf {
  constructor({ lex, zustand = LEER(), saat = 1, art: a = 'lex', werkzeuge = true, grund = null }) { this.lex = lex; this.saat = saat; this.art = a; this.mitWerkzeug = werkzeuge; this.z = zustand; this.grund = grund || Kopf.lehre(lex, saat); this._auf(); }
  /** Was alle Köpfe gemeinsam haben: Fibelsätze und Übung ohne Worte. Einmal rechnen, mehrfach nutzen */
  static lehre(lex, saat = 1) { const F = fibelpaare(lex, { saat: 2 + saat }), folgen = {}; for (const o of F) if (o.l === 'de') zaehleFolgen(o.p, 0.05, folgen); return { folgen, P: lernpaare(F), M: lernpaare(traum({ saat: 4 + saat })) }; }
  _auf() { const E = this.z.erfahrungen, W = this.mitWerkzeug ? this.z.werkzeuge : [], id = new Set(W.filter((w) => !w.ruht).map((w) => w.id)), echt = E.filter((e) => griffeIn(e.p).every((q) => GRIFFE[q.op] || id.has(q.op))); const P = [...this.grund.P]; for (const e of echt) { const T = this.lex.zerlege(e.text, e.l); for (let i = 0; i < 3; i++) P.push(lernpaare([{ T, l: e.l, F: folge(e.p) }])[0]); } this.stand = new Lernstand({ sprache: 'de' }).lerne(P).merke(this.grund.M); this.ged = fuelle(new Gedaechtnis(this.lex), this.lex); for (const e of echt) this.ged.merke(this.lex.zerlege(e.text, e.l), e.l, e.p, e.id); this.V = new Versteher({ lex: this.lex, stand: this.stand, gedaechtnis: this.ged, werkzeuge: W.map((w) => ({ ruht: !!w.ruht, genutzt: w.genutzt || 0, id: w.id, art: [[w.ein, w.aus]], p: w.p, pruefe: w.nullEins ? (a) => a[0].every((v) => v === 0 || v === 1 || v === true || v === false) : null })), art: this.art, saat: this.saat }); this.wz = Object.fromEntries(W.map((w) => [w.id, w])); }
  neu(praefix) { return `${praefix}${++this.z.zaehler}`; }
  /** Löst einen Auftrag. B: [{ x: [Eingaben], y }] · @returns { art: 'programm' | 'frage' | 'nichts', … } */
  loese(text, B, { grenze = 60000, fragen = true, zuletzt = 0 } = {}) {
    const E = this.V.loese(text, B, { grenze }), a = E.wahl, R = { text, B, versuche: E.versuche + zuletzt, ms: E.ms, sprache: E.sprache, E }; if (!a) return { ...R, art: 'nichts' }; Object.assign(R, this._schau(a, E)); if (fragen && R.B.filter((b) => b.gefragt).length < 3) { const f = this.V.frage(E, B, this.offen(E).length, B.filter((b) => b.gefragt).length); if (f && (f.H > (f.neu ? 0.35 : 0.6) || f.zweifel > 0.06)) return { ...R, art: 'frage', frage: { x: f.x, H: f.H, wahl: f.G.filter((q) => q.y !== undefined).slice(0, 3).map((q) => ({ y: q.y, anteil: q.w, ...this._schau(q.v, E) })) } }; } return { ...R, art: 'programm' };
  }
  _schau(v, E) { const p = v.p; return { p, kurz: kurz(p), schritte: erklaere(p, { werkzeuge: this.wz }), inWorten: kurztext(p, { werkzeuge: this.wz }), benutzt: [...new Set(griffeIn(p).map((q) => q.op))].filter((o) => this.wz[o]), gesamt: v.gesamt }; }
  /** Sinntragende Wörter des Auftrags, die das gewählte Programm nicht erklärt */
  offen(E, v = E.wahl) { const zu = this.V.deuter ? this.V.deuter.passung(E.T, E.sprache, v.p, E.stuecke).zu : []; return E.T.filter((t, i) => !zu[i] && t.zahl === undefined && t.text === undefined && !FUELL.has(t.g) && !FUELL.has(t.w)).map((t) => t.w); }
  /** Antwort auf die Rückfrage: der richtige Wert wird ein weiteres Beispiel */
  antworte(R, y, o = {}) { this.z.fragen++; return this.loese(R.text, [...R.B, { x: R.frage.x, y, gefragt: 1 }], { ...o, zuletzt: R.versuche }); }
  /** Führt eine Lösung oder ein Werkzeug mit neuen Eingaben aus */
  rechne(p, x) { return laufeMit(p, x, this.V.K); }
  /** Nimmt ein Ergebnis an: Erfahrung merken und, wenn es sich lohnt, ein Werkzeug bauen */
  nimm(R, { zeit = null, quelle = 'Beispiele' } = {}) {
    this.z.auftraege++; for (const o of R.benutzt || []) { const w = this.z.werkzeuge.find((q) => q.id === o); if (w) w.genutzt = (w.genutzt || 0) + 1; } const e = { id: this.neu('E'), text: R.text, l: R.sprache, p: R.p, B: R.B.map((b) => ({ x: b.x, y: b.y })), versuche: R.versuche, quelle, zeit }; let w = null; if (this.mitWerkzeug && schritte(R.p) >= 2) w = this._werkzeug(R, e); this.z.erfahrungen.push(e); this._auf(); return { erfahrung: e, werkzeug: w };
  }
  _werkzeug(R, e) {
    const zahlen = R.E.T.filter((t) => t.zahl !== undefined && Math.abs(t.zahl) > 1).map((t) => t.zahl), n0 = R.B[0].x.length, { p, dazu } = verallgemeinere(R.p, zahlen, n0), probe = [...R.B[0].x, ...dazu], K = this.V.K, ein = [...R.B[0].x.map((_, j) => { const a = gemeinsam(R.B.map((b) => b.x[j])); return a === 'n' && j > 0 ? 'z' : a; }), ...dazu.map(() => 'n')]; let aus = gemeinsam(R.B.map((b) => b.y)); if (aus === 'n') aus = 'z';
    const zf = R.B.flatMap((b) => b.x[0]).flat(3), nullEins = zf.length > 3 && zf.every((v) => v === 0 || v === 1 || v === true || v === false), r = wuerfel(this.saat * 7 + this.z.zaehler), I = erfinde(R.B, r, [], 10), werte = I.map((x) => { try { return laufeMit(p, [...x, ...dazu], K); } catch { return undefined; } });
    // Verhält sich schon ein vorhandenes Werkzeug oder ein einzelner Griff genauso? Dann nichts Neues bauen
    for (const w of this.z.werkzeuge) if (JSON.stringify(w.ein) === JSON.stringify(ein) && I.every((x, i) => { try { return gleich(laufeMit(w.p, [...x, ...dazu], K), werte[i]); } catch { return werte[i] === undefined; } })) { e.werkzeug = w.id; w.genutzt = (w.genutzt || 0) + 1; return null; }
    const { name, pyname } = benenne(R.text, this.z.werkzeuge.map((w) => w.pyname)), id = this.neu('W'), leer = (() => { try { return { ok: true, y: laufeMit(p, [Array.isArray(probe[0]) ? [] : '', ...probe.slice(1)], K) }; } catch { return { ok: false }; } })(), frage = R.B.find((b) => b.gefragt), gegen = this._gegenfall(p, R, dazu);
    const w = { id, name, pyname, text: R.text, p, ein, aus, nullEins, erklaert: erklaere(p, { werkzeuge: this.wz, eingaben: ['die Werte', ...(n0 > 1 ? ['die Grenze'] : []), ...dazu.map((c) => `die Zahl (hier ${c})`)] }).map((s) => s.text), python: python(p, { name: pyname, text: R.text, probe, werkzeuge: this.wz, K: (q, x) => laufeMit(q, x, K) }), beispiel: dazu, test: frage ? { x: frage.x, y: frage.y, art: 'Rückfrage' } : { x: R.B[0].x, y: R.B[0].y, art: 'Beispiel' }, gegenfall: gegen, leer, kosten: { gesucht: R.versuche, schritte: schritte(p) }, aus_teilen: [...new Set(griffeIn(p).map((q) => q.op))].filter((o) => this.wz[o]), genutzt: 0, geprueft: { erfunden: I.length, lief: werte.filter((v) => v !== undefined).length }, von: e.id };
    e.werkzeug = id; if (!dazu.length) e.p_roh = R.p; this.z.werkzeuge.push(w); e.p = { op: id, args: [...R.B[0].x.map((_, j) => ({ x: j })), ...dazu.map((c) => ({ c }))] }; return w;
  }
  /** Ein Fall, an dem man sieht, was das Werkzeug nicht ist: die nächste andere Lesart und eine kleine Eingabe, bei der sie abweicht */
  _gegenfall(p, R) { const E = R.E; if (!E || E.L.length < 2) return null; const g = this.V.gegenprobe({ ...E, L: [E.L[0], E.L[1]] }); return g ? { x: g.x, y: g.a, stattdessen: g.b, andere: kurztext(E.L[1].p, { werkzeuge: this.wz }) } : null; }
  /** Welche Teile einer Lösung stammen aus früheren Aufträgen, welche sind neu? */
  herkunft(p) { return griffeIn(p).map((q) => (this.wz[q.op] ? { art: 'übernommen', was: this.wz[q.op].name, aus: this.wz[q.op].text, spart: schritte(this.wz[q.op].p) - 1 } : { art: 'neu', was: erklaere({ ...q, args: q.args.map((a) => ('c' in a || 'x' in a ? a : { x: 0 })) })[0].text })); }
  zustand() { return JSON.parse(JSON.stringify(this.z)); }
}
export { art, kopie, kurz };
