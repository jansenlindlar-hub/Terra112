// L5: die Lernerin aus GENESIS IV (../vier/lerner.js, unverändert) mit zwei neuen Quellen für Erklärungen und einer Entscheidung darüber, wie viel Rechenarbeit sie wofür ausgibt.
//
//   Werkstatt    Zustandstafeln aus dem Erlebten (./werkstatt.js). Sie bleibt das ganze Leben offen; alte Tafeln werden zum Entwurf der neuen
//   Mitlauf      Bausteine der Wissensbibliothek (./mitlauf.js). Jeder tritt mit jeder Besetzung an und fällt beim ersten Widerspruch weg
//   Zuteiler     entscheidet, wer die nächste Portion bekommt, wie groß sie ist und wann Schluss ist (./zuteiler.js)
//
//   L.alt3      so viele Rechenschritte darf die alte Suche nach angeborenen Begriffen (III+) je Anlass kosten; 0: gar nicht
//   L.bib       so viele Behauptungen aus der Bibliothek kommen in die engere Wahl; 0: keine Bibliothek
//   L.bibdazu   Aufpreis in Bit für jeden Baustein gegenüber den angeborenen Begriffen: Wie sehr misstraut sie einer fertigen Idee?
//   L.breite    [[ab Augenblick, so viele Behauptungen dürfen dann antreten], …] fester Plan für die Breite, wenn kein Zuteiler darüber entscheidet
//   L.stimmen   so viele noch lebende Behauptungen stimmen über den nächsten Versuch ab (./stimmen.js); 0: wie bisher höchstens zwölf Erklärungen
//   L.planen    [[0 würfeln | 1 umbauen, Portionen], …] weitere Entwürfe für den nächsten Versuch
//   L.ankunft   [Gewicht offener Fragen nach einer Ankunft, nach zweien, eigene Entwürfe je Anlass] (./ankunft.js); null: gar nicht
//   L.gegen     so viele Gegenentwürfe zur besten Tafel (eine Lage mehr) stehen mit zur Wahl, damit Versuche sie auseinanderhalten; 0: keine
//   L.satz      ab diesem Verlass füllen eigene Sätze Lücken beim Antworten (./satzkunde.js); 0: gar nicht
//   L.feldpreis Was ein neues Feld kostet, richtet sich danach, was dieselbe Taste in anderen Lagen zeigte (Zahl: wie vorsichtig, 0: jedes neue Feld kostet gleich viel). Grund: In den eigenen Leben sind Sätze über
//               Zeichen zu 99 Prozent verlässlich; eine Lage mehr darf darum nicht für jede stumme Taste neu bezahlen müssen
//   L.weglassen Vor jeder Wahl fällt dieser Anteil der Entwürfe weg, gewürfelt; 0: keiner. Wer unter vielen das Beste sucht, erwischt leicht den am stärksten überschätzten
//   L.ruhig     auch ohne Widerspruch nach so vielen Augenblicken wieder in die Werkstatt sehen; 0: nie
import { zufall } from '../sprache.js';
import { L4, Lerner4 } from '../vier/lerner.js';
import { alsWerkzeug, kinder, laengeR } from '../vier/zustandstafel.js';
import { antworteWeiter } from './weiterdenken.js';
import { Mitlauf, werkform5 } from './mitlauf.js';
import { Lerner } from '../drei/lerner.js';
import { Methode } from './methode.js';
import { Werkstatt } from './werkstatt.js';
import { Zuteiler } from './zuteiler.js';

export const L5 = Object.freeze({ ...L4, name: 'L5', sperre: true, tafeln: 6, alt3: 3e6, ruhig: 0, bib: 0, bibab: 6, breite: [[0, 4000]], bibdazu: 0, verwandt: 0, stimmen: 0, planen: null, ankunft: null, gegen: 0, satz: 0, feldpreis: 0, weglassen: 0 });
const L_MISCH = (x) => (x === true ? 1 : x);
export class Lerner5 extends Lerner4 {
  /** o: wie Lerner4, dazu zuteiler, kasse, bibliothek: { M: Maschinen, reihe } */
  constructor(k, q, o = {}) { super(k, q, { L: L5, ...o }); this.zuteiler = o.zuteiler || null; this.plan = o.plan || null; if (this.plan) this.zuteiler = null; this.kasse = o.kasse || null; this.werkstatt = null; this.anlaesse = 0; this.stufeBreite = 0; this.satzkunde = o.satzkunde || null; this.merk_ = null; const b = o.bibliothek; if (b && this.L.bib && !this.klein) { this.bib = new Mitlauf(k, q, b.M, { reihe: b.reihe, KO: this.KO, uhr: this.uhr, dazu: this.L.bibdazu }); } }
  /** Führt eine Frage dorthin, wo sie noch nie war, dürfen eigene verlässliche Sätze die Lücke füllen */
  antworte(folge, hoechst = 12) { const { L, satzkunde: K } = this; if (!L.satz || !K) return super.antworte(folge, hoechst); const s = `${this.T}.${this.stand}.${this.E.length}`; if (this.merk_?.s !== s) this.merk_ = { s }; return antworteWeiter(this, folge, K, this.merk_, { ab: L.satz, hoechst }); }
  nimmWerk(x, B, preis) { if (B !== undefined) x = { w: x, B }; if (!x.w?.aus) return super.nimmWerk(x, undefined, preis); const m = werkform5(x.w, x.B, this.k, this.q, preis ?? x.preis); this.formen.push(m); return this._dazu(m); }
  suche(o = {}) {
    const g = this.L.alt3; if (this.tief_ || o.grenze !== undefined) return super.suche({ grenze: o.grenze ?? g }); if (g > 0) return super.suche({ grenze: g });
    // Ohne die alte Suche bleiben von den bisherigen Erklärungen die, die noch aufgehen; dazu kommt, was Werkstatt und Bibliothek wissen
    this.gesucht = this.T; this.suchen++; const E = this.E.filter((e) => !e.fehler); this.mehr = false; this.beinahe = !E.length; this.E = E.length ? E : [this._tafel(new Int16Array(0))]; this._reihe(); this._tafeln(); return this.E;
  }
  /** Ohne die alte Suche ist eine kurze Liste kein Anlass, nur ein Widerspruch */
  _zuWenig(top) { if (this.plan) return false; if (this.L.alt3 > 0) return super._zuWenig(top); return !!this.E[0].fehler || top; }
  erlebe(a, o) {
    const { L, bib } = this; if (bib) { bib.erlebe(a, o, !!this.neu); } const top = super.erlebe(a, o); if (this.plan) { this.plan.nach(this, top); if (bib && this.T >= L.bibab && this.letzteBib !== this.T && bib.best < this.E[0].rang - 0.5) this._einbauen(); return top; } if (bib) this._breite();
    // Weiß die Bibliothek etwas Kürzeres als alles, was gerade in der engeren Wahl steht, kommt es sofort dazu
    if (bib && this.T >= L.bibab && this.letzteBib !== this.T && bib.best < this.E[0].rang - 0.5) this._einbauen(); if (this.zuteiler && L.ruhig && this.T >= L.tafel && this.T - this.letzteTafel >= L.ruhig) this._tafeln(); return top;
  }
  /** Breite nach festem Plan. Mit freiem Zuteiler entscheidet er selbst (zuteiler.breite) */
  _breite() { const Z = this.zuteiler, { L, bib } = this; if (Z?.breite) return Z.breite(this, bib); while (this.stufeBreite < L.breite.length && this.T >= L.breite[this.stufeBreite][0]) bib.antreten(this, L.breite[this.stufeBreite++][1]); }
  _tafeln() {
    if (this.plan) return; const { L, T } = this; if (!this.zuteiler) return super._tafeln(); if (T < L.tafel || T - this.letzteTafel < L.takt) { if (this.bib && T >= L.bibab && this.letzteBib !== T) this._einbauen(); return; } const Z = this.zuteiler; this.anlaesse++;
    if (!this.werkstatt) this.werkstatt = new Werkstatt(this, { saat: this.saat }); else this.werkstatt.weiter(this, { eng: this.eng }); const W = this.werkstatt; if (W.entwurf.length) W.erbe(); Z.neuerFall(); const frei = this.kasse ? this.kasse.jetzt(this, W) : Infinity; if (frei > 0) Z.untersuche(W, frei, this.haken || null); this.letzteTafel = T; this._einbauen();
  }
  _zaehle(e, z, o) {
    const w = this.L.feldpreis; if (!w || e.best[z] >= 0) return super._zaehle(e, z, o); const { k, q } = this, a = Math.floor(z / (e.n / k)), F = (e.ft ||= new Float32Array(k * (q + 1))), i = a * (q + 1), c = -Math.log2((F[i + o] + w) / (F[i + q] + q * w)); F[i + o]++; F[i + q]++; e.bit += Math.round(c * 1024) - this.KO[0]; super._zaehle(e, z, o);
  }
  // ── Handlungen für den Lebensplan (./lebensplan.js). Jede ist eine begrenzte Portion
  /** Was widerlegt ist, geht. Übrig bleibt, was noch aufgeht; gibt es nichts, dann das, was Bibliothek und Werkstatt noch wissen */
  /**
   * Dieselbe Reihenfolge wie in ../drei/lerner.js, nur später und schneller berechnet. Gebraucht wird sie allein von der alten Suche, neu gewürfelt aber bei jeder neuen Erklärung. Darum merkt sie sich hier nur den Stand des
   * Würfels und die Preise und springt über die Lose hinweg (der Würfel zählt je Zug um dieselbe Zahl weiter). Erst wer die Reihenfolge liest, lässt sie ausrechnen: dieselben Lose, dieselbe Ordnung, dieselben gezählten Schritte
   */
  _ordne() { const D = this.D, r = this.wuerfel, x = r.stand(); this.ord_ = null; this.ordAus = { D, x, P: this.preis.slice(0, D) }; r.setze((x + Math.imul(D, 0x6d2b79f5)) | 0); this.uhr.n += D; }
  get ord() { const o = this.ordAus; if (!o) return this.ord_; this.ordAus = null; const { D, P } = o, r = zufall(1).setze(o.x), U = new Map(); for (let i = 0; i < D; i++) if (!U.has(P[i])) U.set(P[i], 0); if (D > 2048 || U.size > 1000) { const z = Float64Array.from({ length: D }, () => r()); return (this.ord_ = Int16Array.from({ length: D }, (_, i) => i).sort((a, b) => P[a] - P[b] || z[a] - z[b])); }
    let n = 0; for (const p of [...U.keys()].sort((a, b) => a - b)) U.set(p, n++); /* Rang des Preises, Los und Platz passen zusammen in eine einzige ganze Zahl */ const K = new Float64Array(D), ord = new Int16Array(D); for (let i = 0; i < D; i++) K[i] = U.get(P[i]) * 8796093022208 + r() * 8796093022208 + i; K.sort(); for (let i = 0; i < D; i++) ord[i] = K[i] - Math.floor(K[i] / 2048) * 2048; return (this.ord_ = ord); }
  set ord(v) { this.ord_ = v; this.ordAus = null; }
  _nurGueltige() { const E = this.E.filter((e) => !e.fehler); if (E.length === this.E.length) return; this.E = E.length ? E : [this._tafel(new Int16Array(0))]; this._reihe(); if (!E.length || E.length < 3) this._einbauen(); }
  /** So lang wäre das Erlebte ganz ohne Erklärung */
  _notfalls() { return 30 + this.T * Math.log2(this.q); }
  _alteBegriffe(grenze) { this.tief_ = 1; try { Lerner.prototype.suche.call(this, { grenze }); } finally { this.tief_ = 0; } if (this.E[0].fehler || this.letzteBib !== this.T) this._einbauen(); }
  _werke(M, frei) { const T = this.T; if (!this.werkstatt) this.werkstatt = new Werkstatt(this, { saat: this.saat }); else if (this.werkstatt.T_ !== T) this.werkstatt.weiter(this, { eng: this.eng }); const W = this.werkstatt; W.T_ = T; if (W.entwurf.length) W.erbe(); const Z = (this.zeiger ||= new Zuteiler({ art: 'P', saat: this.saat, anfang: [] })); Z.methode = new Methode(M); Z.neuerFall(); Z.untersuche(W, frei); this._einbauen(); }
  _mehrBreite(zahl, frei) { this.bib.antreten(this, zahl, frei); if (this.bib.best < this.E[0].rang + 4 || this.E[0].fehler) this._einbauen(); }
  /** Stellt die besten Tafeln und die besten Behauptungen der Bibliothek neben die übrigen Erklärungen */
  _einbauen() {
    const { L, T, bib } = this, W = this.werkstatt, B = (this.alleTaten ||= [...Array(this.k).keys()]), tafeln = []; this.letzteBib = T; if (W) for (const m of W.viele(L.tafeln)) { if (W.T_ !== T && this._gehtNicht(m)) continue; const w = alsWerkzeug(m, this.k); if (w) w.falle = w.n > m.n ? m.n : -1; if (w) tafeln.push({ w, B, preis: (L.verwandt ? this._verwandt(m) : m.bit) + L.dazu, quelle: 'tafel' }); }
    if (L.gegen && W?.best && !this._gehtNicht(W.best)) { const da = new Set(W.viele(L.tafeln).map((m) => JSON.stringify(m.D))); for (const x of kinder(this, W.best, { viele: L.gegen })) if (!da.has(JSON.stringify(x.D))) { const w = alsWerkzeug(x, this.k); if (w) { w.falle = w.n > x.n ? x.n : -1; tafeln.push({ w, B, preis: x.bit + L.dazu, quelle: 'kind' }); } } }
    this.geliehen = [...tafeln, ...(bib ? bib.beste(L.bib) : [])]; const alt = this.letzteTafel; this.L = { ...L, tafeln: 0, tafel: 1, takt: 0 }; try { super._tafeln(); } finally { this.L = L; this.letzteTafel = alt; } 
  }
  /** Länge einer Tafel, wenn Zusammenhänge zwischen den Tasten zählen (macht nichts, macht rückgängig, wie eine andere, …); aus IV, dort nie zur Wahl gestellt */
  _verwandt(m) { if (m.vw === undefined) { m.vw = laengeR(m, this.k); this.uhr.n += m.n * this.k * this.k * 3; } return m.bit + L_MISCH(this.L.verwandt) * (m.vw - m.bit); }
  /** Eine Tafel aus der Werkstatt gilt nur, solange sie zu allem passt, was seitdem dazukam */
  _gehtNicht(m) { const { T, A, O, F, k } = this, aus = new Int8Array(m.n * k).fill(-1); let s = 0; this.uhr.n += T; for (let t = 0; t < T; t++) { if (F[t]) s = 0; if (s < 0) continue; const i = s * k + A[t]; if (aus[i] < 0) aus[i] = O[t]; else if (aus[i] !== O[t]) return true; s = m.D[s][A[t]]; } return false; }
}
