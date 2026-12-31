// Der Forscher: untersucht ein unbekanntes Gerät mit wenigen eigenen Versuchen.
//
// Er hat gesehen, was ein paar Läufe ergaben. Er darf noch eine feste Zahl eigener Läufe bestellen. Dann muss er sagen, wie das Gerät arbeitet, oder
// dass er es nicht weiß. Was er wann tut, steht nicht im Programm, sondern in einem VERFAHREN: einer kurzen Liste von Regeln „wenn das gilt, tu das“.
// Die erste passende Regel ist dran, dann beginnt die Liste von vorn. Verfahren sind Daten. GENESIS kann sie umbauen, prüfen, vererben und
// zurücknehmen (verfahren.js); in einem Verfahren kann keine Lösung stehen, denn es sieht nur Zählerstände.
//
//   Lage       x0 Zahl der Erklärungen, die noch gelten · x1 Fragen übrig · x2 Budget übrig (0 … 1) · x3 so viele Vorhersagen in Folge bestanden
//              x4 Neues seit der letzten Suche · x5 Schritte, vor und nach denen die Anzeige bekannt ist · x6 Vorsprung der besten Erklärung (0 … 1)
//              x7 Größe der besten Erklärung je gesehenem Wert: Wer viel Erklärung für wenig Beobachtung braucht, hat vermutlich geraten
//              x8 Reichweite: So viele Schritte weit wirkt eine kleine Änderung nach (reichweite.js); −1, solange kein Paar von Läufen das zeigt
//   Züge       suche(Anteil, Experte) · frage(Bauplan) · antworte · offen. Ein Experte ist eine Art, das Budget zu verteilen; ein Teil läuft bei jedem mit
//   Bauplan    neu · lang · kurz · letzte und Handgriffe darauf: weiter (ein gewürfeltes Ereignis dazu), nochmal (das letzte noch einmal), selten (ein bisher seltenes), rand (das kleinste oder größte), anfang, ohne, tausche, aendere, fern (das erste Ereignis ändern), nah (das letzte ändern), gleich,
//              doppelt, umkehr; trenne(Bauplan) würfelt
//              mehrere davon und nimmt den Lauf, bei dem sich die Erklärungen am meisten widersprechen

import { zufall } from './sprache.js';
import { Lauf, funktion, gleichZahl, umfang } from './merkwerk.js';
import { Merksuche } from './merksuche.js';
import { rueckblick } from './reichweite.js';

export const LAGE = ['Erklärungen', 'Fragen übrig', 'Budget übrig', 'bestanden', 'Neues', 'dichte Schritte', 'Vorsprung', 'Größe je Beobachtung', 'Reichweite'];
/** Von Hand geschrieben: suchen, bei Zweifel trennen, eine Erklärung zweimal prüfen, sonst irgendetwas fragen */
export const URVERFAHREN = { v: 1, regeln: [
  [['und', ['kleiner', 'x0', 1], ['kleiner', 0, 'x4']], ['suche', 0.3]], [['und', ['kleiner', 1, 'x0'], ['kleiner', 0, 'x1']], ['frage', ['trenne', 'neu']]], [['und', ['und', ['kleiner', 'x3', 2], ['kleiner', 0, 'x0']], ['kleiner', 0, 'x1']], ['frage', 'neu']], [['kleiner', 0, 'x1'], ['frage', 'neu']], [['kleiner', 0, 'x0'], ['antworte']], [1, ['offen']],
] };
/** Experten nach dem Vorbild der Mixture of Experts in „Ultimate Genesis AI v7.4“: jeder verteilt das Budget anders, keiner lässt einen Teil ganz weg */
export const EXPERTEN = { breit: null, einfach: { ohne: 0.3, eins: 0.4, verbinden: 0.1, paare: 0.04, faelle: 0.12, weitere: 0.04, zweite: 0.03, vor: 0.02 }, tief: { ohne: 0.03, eins: 0.08, verbinden: 0.04, paare: 0.04, faelle: 0.05, weitere: 0.7, zweite: 0.04, vor: 0.02 }, zwei: { ohne: 0.03, eins: 0.08, verbinden: 0.08, paare: 0.2, faelle: 0.05, weitere: 0.1, zweite: 0.44, vor: 0.02 }, faelle: { ohne: 0.05, eins: 0.12, verbinden: 0.1, paare: 0.04, faelle: 0.45, weitere: 0.14, zweite: 0.08, vor: 0.02 }, unbefangen: 'ohne Wissen' };
export const GRIFFE = ['weiter', 'nochmal', 'selten', 'rand', 'anfang', 'ohne', 'tausche', 'aendere', 'fern', 'nah', 'gleich', 'doppelt', 'umkehr', 'trenne'], QUELLEN = ['neu', 'lang', 'kurz', 'letzte'];
const istRegel = (t) => typeof t === 'number' || typeof t === 'string' || Array.isArray(t);
/** Prüft ein Verfahren von außen. @returns {string[]} Beanstandungen, leer: in Ordnung */
export function verfahrensMaengel(P) {
  const F = []; if (!P || !Array.isArray(P.regeln) || !P.regeln.length || P.regeln.length > 14) return ['Form']; const plan = (b, t = 0) => (typeof b === 'string' ? QUELLEN.includes(b) : Array.isArray(b) && t < 4 && GRIFFE.includes(b[0]) && b.length === 2 && plan(b[1], t + 1)), bed = (t, d = 0) => (typeof t === 'number' ? Number.isFinite(t) && Math.abs(t) <= 100 : typeof t === 'string' ? /^x[0-8]$/.test(t) : Array.isArray(t) && d < 5 && ['kleiner', 'und', 'oder', 'nicht'].includes(t[0]) && t.slice(1).every((q) => bed(q, d + 1)));
  for (const [b, z] of P.regeln) { if (!istRegel(b) || !bed(b)) F.push('Bedingung'); if (!Array.isArray(z)) F.push('Zug'); else if (z[0] === 'suche') { if (!(z[1] > 0 && z[1] <= 1)) F.push('Anteil'); if (z[2] !== undefined && !(z[2] in EXPERTEN)) F.push('Experte'); } else if (z[0] === 'frage') { if (!plan(z[1])) F.push('Bauplan'); } else if (!['antworte', 'offen'].includes(z[0])) F.push('Zug'); } return F;
}
export const lesbarerPlan = (b) => (typeof b === 'string' ? b : `${b[0]}(${lesbarerPlan(b[1])})`);

const gleichesEreignis = (a, b) => (typeof a === 'number' ? a === b : a.every((v, i) => v === b[i])), beginntMit = (lang, kurz) => kurz.length <= lang.length && kurz.every((e, i) => gleichesEreignis(e, lang[i]));
/** Trägt einen Lauf ein. Ist er der Anfang eines bekannten oder umgekehrt, wird daraus ein Lauf, von dem mehr zu sehen ist */
export function trageEin(V, e, o) {
  const da = V.find((v) => beginntMit(v.e, e)); if (da) { o.forEach((y, t) => { if (y !== null) da.o[t] = y; }); return da; } const kurz = V.filter((v) => beginntMit(e, v.e)), neu = { e: e.slice(), o: o.slice() }; for (const v of kurz) v.o.forEach((y, t) => { if (y !== null) neu.o[t] = y; }); for (const v of kurz) V.splice(V.indexOf(v), 1); V.push(neu); return neu;
}
export const dichteSchritte = (V) => V.reduce((s, v) => s + v.o.filter((y, t) => y !== null && (t === 0 || v.o[t - 1] !== null)).length, 0);

const leer = () => ({ S: new Set(), Z: new Map() });
export class Forscher {
  /** wissen: { preise, helfer, bekannt, teil } – gelernt an anderen Geräten. verfahren: siehe oben */
  constructor({ verfahren = URVERFAHREN, wissen = {}, budget = 4e6, saat = 1, frageKostet = 0.01, neigung = 0.55 } = {}) { Object.assign(this, { verfahren, wissen, budget, saat, frageKostet, neigung }); this.bed = verfahren.regeln.map(([b, z]) => [funktion(b), z]); }
  /**
   * @param {object} G { ke, erlaubt: [[von, bis] je Zahl], V: gesehene Läufe, frage: (Ereignisse) → Anzeigen (null: nicht zu sehen), fragen: Zahl, laenge }
   * @returns {{ art, M, sicherheit, schritte, fragen, zuege, erklaerungen }}
   */
  untersuche(G) { this.beginne(G); while (this.schritt()); return this.ergebnis(); }
  /** Dieselbe Untersuchung in Schritten: Zwischen zwei Zügen kann sie angehalten, gesichert und in einem anderen Prozess fortgesetzt werden */
  beginne(G) { const r = (this.r = zufall(this.saat * 7919 + 17)); this.V = G.V.map((v) => ({ e: v.e.slice(), o: v.o.slice() })); Object.assign(this, { G, H: [], n: 0, uebrig: G.fragen, bestanden: 0, neues: this.V.length, letzte: null, zuege: [], gefragt: [], gesucht: 0, reich: -1, i: 0, art: null, widerlegt: [leer(), leer()] }); this._reich(); this.probe = Array.from({ length: 14 }, () => this._neu(r)); return this; }
  /** Ein Zug. @returns {boolean} false: fertig */
  schritt() {
    if (this.art || this.i >= 80) return false; this.i++; const x = new Float64Array(9), V = this.V; x[0] = this.H.length; x[1] = this.uebrig; x[2] = 1 - this.n / this.budget; x[3] = this.bestanden; x[4] = this.neues; x[5] = dichteSchritte(V); x[6] = this._vorsprung(); x[7] = this.H.length ? this.H[0].c / V.reduce((s, v) => s + v.o.filter((y) => y !== null).length, 0) : 0; x[8] = this.reich;
    const reg = this.bed.findIndex(([b, z]) => b(x) && this._geht(z)); if (reg < 0) { this.art = 'offen'; return false; } const z = this.bed[reg][1]; this.zuege.push(z[0] === 'frage' ? `frage ${lesbarerPlan(z[1])}` : z.join(' '));
    if (z[0] === 'suche') this._suche(z[1], z[2]); else if (z[0] === 'frage') this._frage(z[1]); else this.art = z[0] === 'antworte' ? 'antwort' : 'offen'; if (this.n >= this.budget) this.art = this.H.length ? 'antwort' : 'offen'; return !this.art;
  }
  ergebnis() { const h = this.H[0]; return { art: this.art === 'antwort' && h ? 'antwort' : 'offen', M: h?.M || null, sicherheit: h ? this._vorsprung() : 0, bestanden: this.bestanden, schritte: Math.min(this.n, this.budget), fragen: this.gefragt, zuege: this.zuege, erklaerungen: this.H, dicht: dichteSchritte(this.V) }; }
  /** Alles, was die laufende Untersuchung ausmacht, als Daten; das Gerät selbst und das Wissen kommen beim Fortsetzen von außen dazu */
  zustand() { return JSON.parse(JSON.stringify({ verfahren: this.verfahren, budget: this.budget, saat: this.saat, frageKostet: this.frageKostet, neigung: this.neigung, G: { ke: this.G.ke, erlaubt: this.G.erlaubt, fragen: this.G.fragen, laenge: this.G.laenge ?? null }, V: this.V, H: this.H.map(({ M, c, w, wie }) => ({ M, c, w, wie })), n: this.n, uebrig: this.uebrig, bestanden: this.bestanden, neues: this.neues, letzte: this.letzte, zuege: this.zuege, gefragt: this.gefragt, gesucht: this.gesucht, reich: this.reich, i: this.i, art: this.art, probe: this.probe, r: this.r.stand(), widerlegt: this.widerlegt.map((w) => ({ S: [...w.S], Z: [...w.Z] })) })); }
  static fort(z, frage, wissen = {}) { const F = new Forscher({ verfahren: z.verfahren, wissen, budget: z.budget, saat: z.saat, frageKostet: z.frageKostet, neigung: z.neigung }), k = JSON.parse(JSON.stringify(z)); Object.assign(F, { G: { ...k.G, laenge: k.G.laenge ?? undefined, frage }, V: k.V, H: k.H.map((h) => ({ ...h, L: new Lauf(h.M) })), n: k.n, uebrig: k.uebrig, bestanden: k.bestanden, neues: k.neues, letzte: k.letzte, zuege: k.zuege, gefragt: k.gefragt, gesucht: k.gesucht, reich: k.reich, i: k.i, art: k.art, probe: k.probe, widerlegt: k.widerlegt.map((w) => ({ S: new Set(w.S), Z: new Map(w.Z) })) }); F.r = zufall(1).setze(k.r); return F; }
  _geht(z) { return z[0] === 'suche' ? this.neues > 0 && this.n < this.budget * 0.98 : z[0] === 'frage' ? this.uebrig > 0 && this.n + this.budget * this.frageKostet < this.budget : z[0] === 'antworte' ? this.H.length > 0 : true; }
  _gewicht(c) { return 2 ** (-this.neigung * c); }
  _vorsprung() { if (!this.H.length) return 0; let s = 0; for (const h of this.H) s += h.w; return this.H[0].w / s; }

  // ───────────────────────────────────────────────────────────────────────── suchen ──
  _suche(anteil, experte = 'breit') {
    const b = Math.min(this.budget * anteil, this.budget - this.n), E = EXPERTEN[experte], x = new Merksuche(this.V, this.G.ke, { budget: b, widerlegt: this.widerlegt[E === 'ohne Wissen' ? 1 : 0], ...(E === 'ohne Wissen' ? {} : this.wissen), ...(E && typeof E === 'object' ? { teil: E } : {}) }).los(), kosten = E === 'ohne Wissen' ? null : this.wissen.kosten; this.n += x.schritte; this.gesucht++; this.neues = 0; this.bestanden = 0; const da = new Map(); this.H = []; for (const f of x.funde) { const s = this._zeichen(f.M); if (da.has(s)) continue; const c = kosten ? kosten(f.M) : f.c, h = { M: f.M, c, w: this._gewicht(c), L: new Lauf(f.M), wie: f.wie }; da.set(s, h); this.H.push(h); } this.H.sort((p, q) => q.w - p.w); if (this.H.length > 12) this.H.length = 12;
  }
  /** Zwei Erklärungen, die auf allen Probeläufen dasselbe sagen, sind für ihn dieselbe */
  _zeichen(M) { const L = new Lauf(M); let s = ''; for (const e of this.probe) { L.neu(); for (const q of e) s += `${Math.round(L.tu(q) * 1e4)},`; } this.n += this.probe.length * 6 * umfang(M); return s; }

  // ───────────────────────────────────────────────────────────────────────── fragen ──
  _ereignis(r) { const E = this.G.erlaubt.map(([a, b]) => a + Math.floor(r() * (b - a + 1))); return E.length === 1 ? E[0] : E; }
  _neu(r) { const n = 3 + Math.floor(r() * 6); return Array.from({ length: n }, () => this._ereignis(r)); }
  _anderes(e, r) { for (let i = 0; i < 9; i++) { const f = this._ereignis(r); if (JSON.stringify(f) !== JSON.stringify(e)) return f; } return this._ereignis(r); }
  /** Unter acht gewürfelten Ereignissen das, was in den bisherigen Läufen am seltensten vorkam */
  _selten(r) { const N = new Map(), key = (e) => (typeof e === 'number' ? e : e.join()); for (const v of this.V) for (const e of v.e) N.set(key(e), (N.get(key(e)) || 0) + 1); let best = null, bn = Infinity; for (let i = 0; i < 8; i++) { const e = this._ereignis(r), n = N.get(key(e)) || 0; if (n < bn) { bn = n; best = e; } } return best; }
  _reich() { const R = rueckblick(this.V); this.reich = R.geprueft ? R.l : -1; this.n += this.V.length * this.V.length; }
  /** Baut einen Lauf nach Plan */
  _baue(b, r) {
    if (typeof b === 'string') { if (b === 'neu') return this._neu(r); const L = [...this.V.map((v) => v.e), ...(this.letzte ? [this.letzte] : [])]; return b === 'letzte' && this.letzte ? this.letzte.slice() : L.reduce((p, q) => ((b === 'kurz' ? q.length < p.length : q.length > p.length) ? q : p)).slice(); }
    const e = this._baue(b[1], r), n = e.length, i = Math.floor(r() * n), j = Math.floor(r() * n); if (!n && !['weiter', 'selten', 'rand'].includes(b[0])) return e; switch (b[0]) { case 'weiter': return [...e, this._ereignis(r)]; case 'nochmal': return [...e, e[n - 1]]; case 'selten': return [...e, this._selten(r)]; case 'rand': { const E = this.G.erlaubt.map(([a, b]) => (r() < 0.5 ? a : b)); return [...e, E.length === 1 ? E[0] : E]; } case 'anfang': return e.slice(0, 1 + Math.floor(r() * n)); case 'ohne': return e.slice(0, -1); case 'tausche': { const f = e.slice(); f[i] = e[j]; f[j] = e[i]; return f; } case 'aendere': { const f = e.slice(); f[i] = this._ereignis(r); return f; } case 'fern': { const f = e.slice(); f[0] = this._anderes(e[0], r); return f; } case 'nah': { const f = e.slice(); f[n - 1] = this._anderes(e[n - 1], r); return f; } case 'gleich': return e.map(() => e[i]); case 'doppelt': return [...e, ...e]; case 'umkehr': return e.slice().reverse(); case 'trenne': return this._trenne(b[1], r); default: return e; }
  }
  /** Von mehreren Läufen der mit dem meisten Widerspruch: Wie viel Gewicht der Erklärungen hätte danach ausgeschieden? */
  _trenne(b, r, zahl = 24) {
    let best = null, bn = -1; for (let i = 0; i < zahl; i++) { const e = this._gueltig(this._baue(b, r)); if (!e || this._kennt(e)) continue; const G = new Map(); let s = 0; for (const h of this.H) { h.L.neu(); let y = 0; for (const q of e) y = h.L.tu(q); const k = Math.round(y * 1e4); G.set(k, (G.get(k) || 0) + h.w); s += h.w; this.n += e.length * h.c; } let n = 1; for (const v of G.values()) n -= (v / s) ** 2; if (n > bn + 1e-9) { bn = n; best = e; } } return best || this._neu(r);
  }
  _gueltig(e) { const f = e.slice(0, this.G.laenge || 12); return f.length ? f : null; }
  /** Steht die Antwort schon da? */
  _kennt(e) { const v = this.V.find((q) => beginntMit(q.e, e)); return !!v && v.o[e.length - 1] !== null && v.o[e.length - 1] !== undefined; }
  _frage(b) {
    let e = null; for (let i = 0; i < 12; i++) { const f = this._gueltig(this._baue(b, this.r)); if (f && !this._kennt(f)) { e = f; break; } } if (!e) for (let i = 0; i < 20; i++) { const f = this._gueltig(this._neu(this.r)); if (!this._kennt(f)) { e = f; break; } } if (!e) { this.uebrig = 0; return; }
    const o = this.G.frage(e); this.uebrig--; this.n += this.budget * this.frageKostet; this.neues++; this.letzte = e; const T = e.length - 1, sagt = this.H.map((h) => { h.L.neu(); return e.map((q) => h.L.tu(q)); }), vor = this.H[0] ? sagt[0][T] : null; for (const [i, h] of this.H.entries()) { h.gut = o.every((y, t) => y === null || gleichZahl(y, sagt[i][t])); this.n += e.length * h.c; } const L = this.H.filter((h) => h.gut); this.bestanden = this.H.length && this.H[0].gut ? this.bestanden + 1 : 0; this.gefragt.push({ e, sah: o[T], sagte: vor, blieben: [this.H.length, L.length] }); this.H = L; trageEin(this.V, e, o); this._reich();
  }
}
