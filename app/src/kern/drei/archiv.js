// Die Forschungsbibliothek: Sie darf sich selbst widersprechen, und eine offene Frage kommt von allein zurück, wenn anderswo das fehlende Werkzeug entsteht.
//
//   Eintrag     { nr, art, stand, was, wurzeln, bedingung, widerlegtDurch, vorhersage, geschehen, kosten, haengtAb, gegen }
//   Stände      vorgeschlagen → erprobt → bestätigt → freigegeben, und von überall eingeschränkt oder widerlegt. Ablegen und Freigeben sind zwei Entscheidungen
//   Werkzeug    eine Unterscheidung ohne Nummern: Rollen statt Tasten (T0, T1 Taten, Z0 Zeichen, E0 ein erfundenes Ereignis). Wer es benutzt, muss selbst herausfinden, welche Taste welche Rolle spielt
//   Frage       was eine Welt erlebt hat, ohne es erklären zu können, und wie viele Bit je Augenblick ihr fehlen
//
// Es gibt keinen Zeitplan. Kommt ein Werkzeug herein, wird es an jeder offenen Frage in Gedanken ausprobiert: Erklärt es das damals Erlebte deutlich kürzer, oder erklärt es ohne eine einzige Ausnahme, was
// bisher nur mit Ausnahmen aufging, ist die Frage wieder wach. Das kostet
// Rechenarbeit, die gezählt wird, aber keinen einzigen Schritt draußen. Ob es stimmt, entscheidet erst die Welt, aus der die Frage kam.

import { IMMER, NIE } from './merker.js';
import { L0, Lerner } from './lerner.js';

const STAENDE = ['vorgeschlagen', 'erprobt', 'bestätigt', 'freigegeben'], ENDE = ['eingeschränkt', 'widerlegt'];
export class Archiv {
  constructor({ hoechst = Infinity } = {}) { this.L = []; this.nr = 0; this.hoechst = hoechst; this.uhr = { n: 0 }; this.log = []; this.beiWiederkehr = null; }
  lege(e) { const x = { nr: ++this.nr, stand: 'vorgeschlagen', wurzeln: [], haengtAb: [], gegen: [], ...e }; this.L.push(x); this.log.push([x.nr, 'abgelegt', x.art]); if (x.art === 'werkzeug') this._oeffne(x); this._begrenze(); return x; }
  hole(nr) { return this.L.find((x) => x.nr === nr) || null; }
  /** Neue Belege heben nur, wenn sie von einer Wurzel kommen, die noch nicht zählt */
  belege(nr, stand, wurzeln = []) { const x = this.hole(nr); if (!x || (stand === 'freigegeben' && x.stand !== 'bestätigt')) return false; const neu = wurzeln.filter((w) => !x.wurzeln.includes(w)); x.wurzeln.push(...neu); if (ENDE.includes(stand)) return this.schwaeche(nr, stand, { wurzeln }); if (stand !== 'freigegeben' && !neu.length) return false; if (STAENDE.indexOf(stand) > STAENDE.indexOf(x.stand)) { x.davor = x.stand; x.stand = stand; this.log.push([nr, stand]); } return true; }
  /** Fällt eine Voraussetzung, steht alles, was darauf beruht, wieder zur Prüfung an. Das Gegenbeispiel bleibt erhalten */
  schwaeche(nr, stand, gegen = null) { const x = this.hole(nr); if (!x) return false; x.letzterGuter = STAENDE.includes(x.stand) ? x.stand : x.letzterGuter; x.stand = stand; if (gegen) x.gegen.push(gegen); this.log.push([nr, stand]); for (const y of this.L) if (y.haengtAb.includes(nr) && STAENDE.indexOf(y.stand) > 1) { y.davor = y.stand; y.stand = 'erprobt'; y.pruefen = true; this.log.push([y.nr, 'wieder zu prüfen, weil sich', nr, 'änderte']); } return true; }
  /** Eine offene Frage: Verlauf und das, was fehlt */
  frage(l, mehr = {}) { const b = l.E[0].rang / Math.max(1, l.T); return this.lege({ art: 'frage', was: { k: l.k, q: l.q, A: Array.from(l.A.subarray(0, l.T)), O: Array.from(l.O.subarray(0, l.T)), F: Array.from(l.F.subarray(0, l.T)) }, fehlt: Number(b.toFixed(3)), bit: l.E[0].rang, fehler: l.E[0].fehler || 0, ...mehr }); }
  _oeffne(w) { for (const f of this.L) { if (f.art !== 'frage' || f.stand === 'bestätigt' || (f.versucht ||= []).includes(w.nr)) continue; f.versucht.push(w.nr); const x = probiere(f.was, w.was, this.uhr); /* Wer viele Besetzungen und viele Werkzeuge probiert, findet leicht zufällig etwas: Die Zahl der Versuche wird in Bit abgezogen */ const kuerzer = x && x.rang + Math.log2(x.von) + Math.log2(1 + f.versucht.length) + 3 < f.bit, genauer = x && !x.fehler && f.fehler >= 2 && x.rang < f.bit + 12; if (kuerzer || genauer) { f.wach = { werkzeug: w.nr, form: x, bit: [f.bit, x.rang], weil: kuerzer ? 'kürzer' : 'ohne Ausnahmen' }; f.haengtAb.push(w.nr); this.log.push([f.nr, 'kommt wieder, geweckt von', w.nr]); this.beiWiederkehr?.(f, w, x); } } }
  /** Ist das Regal voll, geht, was am wenigsten belegt ist. Offene Fragen und Gegenbeispiele bleiben zuletzt */
  _begrenze() { while (this.L.length > this.hoechst) { const W = this.L.map((x, i) => [x.art === 'frage' ? 5 : STAENDE.indexOf(x.stand) + x.wurzeln.length * 0.1 + x.gegen.length * 0.2, i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]); this.L.splice(W[0][1], 1); } }
  text() { return JSON.stringify({ art: 'GENESIS III+ Archiv', nr: this.nr, L: this.L, log: this.log, uhr: this.uhr.n, hoechst: Number.isFinite(this.hoechst) ? this.hoechst : null }); }
  static aus(t) { const d = JSON.parse(t), a = new Archiv({ hoechst: d.hoechst ?? Infinity }); a.nr = d.nr; a.L = d.L; a.log = d.log; a.uhr.n = d.uhr; return a; }
}

/** Macht aus der besten Erklärung einer Lernerin ein Werkzeug ohne Nummern. null: nichts, was sich weitergeben ließe */
export function werkzeugAus(l) { const e = l.E[0]; if (!e || e.fehler || !e.m.length) return null; const T = new Map(), Z = new Map(), EV = [], ev = new Map(), n = l.k + l.q, r = (x) => { if (x === IMMER) return 'I'; if (x === NIE) return 'N'; if (x < l.k) { if (!T.has(x)) T.set(x, `T${T.size}`); return T.get(x); } if (x < n) { const z = x - l.k; if (!Z.has(z)) Z.set(z, `Z${Z.size}`); return Z.get(z); } if (!ev.has(x)) { ev.set(x, `E${ev.size}`); const v = l.ereignis[x - n]; EV.push({ t: v.t < 0 ? 'I' : r(v.t), m: f(l.formen[v.m]), w: v.w }); } return ev.get(x); }, f = (m) => ({ art: m.art, x: r(m.x), y: r(m.y), c: m.c }); return { K: [...e.m].map((i) => f(l.formen[i])), ev: EV, taten: T.size, zeichen: Z.size }; }
const auswahl = (n, k) => { const O = []; const geh = (L) => { if (L.length === k) { O.push(L); return; } for (let i = 0; i < n; i++) if (!L.includes(i)) geh([...L, i]); }; geh([]); return O; };
/** Alle Besetzungen der Rollen, höchstens so viele */
export function besetzungen(w, k, q, hoechst = 400) { const O = []; if (w.taten > k || w.zeichen > q) return O; for (const T of auswahl(k, w.taten)) for (const Z of auswahl(q, w.zeichen)) { if (O.length >= hoechst) return O; const n = k + q, r = (x) => (x === 'I' ? IMMER : x === 'N' ? NIE : x[0] === 'T' ? T[Number(x.slice(1))] : x[0] === 'Z' ? k + Z[Number(x.slice(1))] : n + Number(x.slice(1))), f = (m) => ({ art: m.art, x: r(m.x), y: r(m.y), c: m.c }); O.push({ K: w.K.map(f), ev: w.ev.map((v) => ({ t: v.t === 'I' ? -1 : r(v.t), m: f(v.m), w: v.w })) }); } return O; }
/** Eine Lernerin mit genau diesem Verlauf und genau dieser Form als Erklärung */
function mitForm(v, b, uhr) { const formen = b.ev.map((e) => e.m), nf = b.K, w = { k: v.k, q: v.q, saat: 1, wuerfel: 1, A: v.A, O: v.O, F: v.F, neu: 0, ev: b.ev.map((e, i) => [e.t, i, e.w]), nf: nf.map((m) => [m.art, m.x, m.y, m.c]), ord: [...formen.keys()], zp: [], E: [nf.map((_, i) => formen.length + i)], z: [-1, 0, 0, 0, 0, -99, 0, 1, 0], formen: formen.map((m) => [m.art, m.x, m.y, m.c]) }; return Lerner.aus(w, { L: L0, arbeit: uhr }); }
/** Probiert ein Werkzeug an einem alten Verlauf: Welche Besetzung der Rollen erklärt ihn am kürzesten? */
export function probiere(v, w, uhr = { n: 0 }) { let best = null; const L = besetzungen(w, v.k, v.q); for (const b of L) { let l; try { l = mitForm(v, b, uhr); } catch { continue; } uhr.n += v.A.length * (b.K.length + b.ev.length + 2); const e = l.E[0]; if (!best || e.rang < best.rang) best = { rang: e.rang, fehler: e.fehler || 0, von: L.length, ...b }; } return best; }
/** Setzt die gefundene Form in eine Lernerin ein, die weiterlebt. Sie ist ein Vorschlag unter anderen; gewogen wird wie immer */
export function setzeEin(l, x) { const w = l.wissen(), n = l.D0, basis = l.formen.slice(0, n), idx = (m) => { let i = basis.findIndex((y) => y.art === m.art && y.x === m.x && y.y === m.y && y.c === m.c); return i; }; const ev = [], nf = []; for (const e of x.ev) { const i = idx(e.m); if (i < 0) return null; ev.push([e.t, i, e.w]); } const E = x.K.map((m) => { const i = idx(m); if (i >= 0) return i; nf.push([m.art, m.x, m.y, m.c]); return n + nf.length - 1; }); if (x.ev.length) { w.ev = ev; w.nf = nf; w.E = [E, ...w.E.filter((m) => m.every((i) => i < n))].slice(0, 24); w.ord = w.ord.filter((i) => i < n); } else { w.E = [E, ...w.E.filter((m) => String(m) !== String(E))].slice(0, 24); } const neu = Lerner.aus(w, { L: l.L, arbeit: l.uhr }); neu._reihe(); return neu; }
