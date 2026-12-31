// GENESIS II: der Kern von GENESIS I und was dazugekommen ist, als ein Ganzes mit einem gemeinsamen Gedächtnis.
//
//   Bibliothek      wie bisher; Begriffe, Verfahren, Fragen, Versuchswelten und Gegenbeispiele liegen darin als gewöhnliche Einträge mit Herkunft
//   Aufgaben        deute(): alle Erklärungen statt der ersten
//   Geräte          untersuche(): ein Forscher mit dem gerade gültigen Verfahren und den bisherigen Begriffen
//   Stand           text(): eine Datei. aus(): dieselbe GENESIS in einem anderen Prozess, samt Zufall, Zählern und angefangener Untersuchung

import { Bibliothek } from './bibliothek.js';
import { Kern } from './kern.js';
import { Genesis, URMETHODE } from './genesis.js';
import { Forscher, URVERFAHREN } from './forscher.js';
import { Buch, nenneVerfahren, nurVerfahren, wissenFuer } from './verfahren.js';
import { Wissen } from './wissen.js';
import { REGELN } from './signal.js';
import { deuteAufgabe, verhaltenskennung, wert, wissenskennung } from './mehrdeutig.js';
import { gleichWert } from './gesetze.js';
import { entpacke, packe } from './zustand.js';
import { lies as lesbaresGeraet, umfang } from './merkwerk.js';
import { Eichung } from './eichung.js';
import { OPS, benutzt, groesse, lesbar, schluessel, summe53, teile, zufall } from './sprache.js';
import { Suche } from './suche.js';
import { STUFEN, WEGE, abdruckDesWissens, beurteile, faelle, falte, faltungen, rekonstruiere, suche, verfolge } from './forschung.js';

const kopie = (x) => JSON.parse(JSON.stringify(x));
/** Die Methode, die in der Bibliothek liegt. GENESIS I verlangte, dass man sie eigens mitgibt; wer das vergaß, bekam eine schwächere GENESIS ohne Hinweis darauf */
export function methodeAus(bib) { const m = bib.hole('methode:gelernt'); return m?.weg ? { ...m.weg, gesetze: m.zusatz?.gesetze || [] } : null; }

export class Zwei {
  constructor({ bib = new Bibliothek(), kern = null, saat = 1, budget = 4e6 } = {}) {
    this.saat = saat; this.budget = budget; const M = methodeAus(bib); this.kern = kern || Kern.aus(bib, { saat, budget, ...(M ? { methode: M } : {}) }); this.r = zufall(saat * 40503 + 77); this.wissen = new Wissen(); this.verfahren = URVERFAHREN; this.vorschlag = null; this.frageregel = REGELN?.eigene || null; this.geltung = null; this.buch = new Buch(); this.archiv = []; this.uhr = 0; this.nr = 0; this.laufend = null; this.forschung = { neu: [], gefaltet: [], versucht: {}, tagebuch: [] }; this.meldungen = M ? [] : ['Keine gelernte Methode in der Bibliothek: Es gilt die von Hand geschriebene.'];
  }
  get bib() { return this.kern.bib; }
  get G() { return this.kern.G; }

  // ───────────────────────────────────────────────────────────────────── Aufgaben ──
  deute(a, o = {}) { return deuteAufgabe(this.G, a, o); }
  lerne(a, quelle) { this.uhr++; return this.kern.lerne(a, quelle); }

  // ─────────────────────────────────────────────────────────────────────── Geräte ──
  /** @param {object} q { ke, erlaubt, V, frage, fragen, laenge } */
  beginne(q, quelle, { ohneWissen = false } = {}) { this.uhr++; const F = new Forscher({ verfahren: this.verfahren, wissen: ohneWissen ? {} : this.fuerSuche(q.ke), budget: this.budget, saat: 1 + Math.floor(this.r() * 1e6) }).beginne(q); this.laufend = { F, quelle, ohneWissen }; return F; }
  fuerSuche(ke) { return wissenFuer(this.verfahren, this.wissen, ke); }
  /** Ein Zug an der laufenden Untersuchung; danach steht das Ergebnis im Gedächtnis. @returns Ergebnis oder null, solange sie läuft */
  weiter() { const L = this.laufend; if (!L) return null; if (L.F.schritt()) return null; const x = L.F.ergebnis(); this.laufend = null; return this._merkeGeraet(x, L); }
  untersuche(q, quelle, o) { this.beginne(q, quelle, o); let x = null; while (!(x = this.weiter())); return x; }
  _merkeGeraet(x, { quelle, F }) {
    const neu = x.art === 'antwort' && x.bestanden > 0 ? this.wissen.lerne(x.M, quelle) : [], v = this.bib.lege({ art: 'versuch', id: `versuch:geraet-${summe53(`${quelle}|${JSON.stringify(F.G.erlaubt)}`).slice(0, 10)}`, name: `Gerät ${quelle}`, von: { geraet: true, ke: F.G.ke, erlaubt: F.G.erlaubt, gesehen: F.V.length }, weg: null, erwartet: 0.5, nach: { art: x.art, regel: x.M ? lesbaresGeraet(x.M) : null, merkwerk: x.M, bestanden: x.bestanden, sicherheit: Number(x.sicherheit.toFixed(3)), schritte: x.schritte }, belege: [quelle] });
    for (const b of neu) this.bib.lege({ art: 'faehigkeit', id: `faehigkeit:begriff-${b.id}`, name: b.name, von: { ke: b.ke }, weg: null, nach: { merker: { s: b.s, g: b.g, loch: b.loch } }, belege: [quelle], aus: [`${v.id}@${v.v}`], stand: { geraete: 'experimentell' } }); for (const b of neu) if (b.ke === 1 && !b.weiter && !b.loch && b.eigen) this.forschung.neu.push(b.id); const geeicht = x.M ? Number(this.eichung.sicher(x.sicherheit, umfang(x.M)).toFixed(3)) : 0; /* traut: Nach allem, was sie über sich weiß, stimmt es eher als nicht */ return { ...x, geeicht, traut: x.art === 'antwort' && geeicht >= 0.5, neueBegriffe: neu.map((b) => b.name), versuch: v.id };
  }
  /** Was sie beim Üben über ihre eigene Verlässlichkeit gelernt hat (eichung.js). Liegt nichts vor, gilt, was die Suche sagt */
  get eichung() { return new Eichung(this.bib.hole('methode:eichung')?.weg || null); }
  /** Ein neues Verfahren gilt erst, wenn es beanstandungsfrei ist; das alte bleibt als frühere Fassung liegen */
  nimmVerfahren(P, grund = '') { const F = nurVerfahren(P); if (F.length) return F; const da = this.bib.hole('methode:forschen'), e = { weg: null, nach: { verfahren: kopie(P), lesbar: nenneVerfahren(P) } }; if (da) this.bib.verbessere('methode:forschen', e, grund); else this.bib.lege({ art: 'methode', id: 'methode:forschen', name: 'Wie sie Geräte untersucht', von: null, belege: [grund || 'Anfang'], ...e }); this.archiv = [this.verfahren, ...this.archiv].slice(0, 6); this.verfahren = kopie(P); return []; }

  // ──────────────────────────────────────────────────────────────── Offene Fragen ──
  /** Alles, was offen ist und eine Antwort haben könnte: ungelöste Aufgaben und Forschungsfragen ohne Bedingung */
  offene() { return { aufgaben: this.G.offen.map((q) => q.quelle), fragen: this.bib.liste((e) => e.art === 'frage' && e.zusatz?.forschung && !e.zusatz.beantwortet).map((e) => e.id) }; }
  /**
   * Ein Schritt eigener Forschung. Gibt es neue Begriffe, legt sie diese an alles Offene an. Sonst wählt sie eine Forschungsfrage, die sie mit dem heutigen Wissen noch nicht versucht
   * hat. Gibt es weder das eine noch das andere, tut sie nichts: Ohne neue Hinweise wird nichts wiederholt
   * @returns Bericht oder null
   */
  forscheWeiter({ budget = 4e7 } = {}) { this.uhr++; if (this.forschung.neu.length) return this._wecke(this.forschung.neu.splice(0), budget); return this._waehleUndVerfolge(budget); }
  /** Neue Wörter aus einem anderen Gebiet: Passt eines zu etwas, das liegen geblieben ist? */
  _wecke(ids, budget) {
    const B = ids.map((i) => this.wissen.B.get(i)).filter(Boolean), worte = B.flatMap(falte), O = { art: 'geweckt', begriffe: B.map((b) => b.name), geprueft: 0, geloest: [], schritte: 0 }; this.forschung.gefaltet.push(...ids.filter((i) => !this.forschung.gefaltet.includes(i))); if (!worte.length) return O; const G = this.G, je = Math.max(2e5, budget / Math.max(1, G.offen.length + 8)), bleibt = [], quelleVon = (t) => [...new Set(teile(t).map((q) => OPS[q[0]]?.begriff).filter(Boolean))].map((i) => `faehigkeit:begriff-${i}@1`);
    for (const q of G.offen) { const x = this._mitWorten(q.a, worte, je); O.geprueft++; O.schritte += x.schritte; if (!x.t || !quelleVon(x.t).length) { bleibt.push(q); continue; }
      // Passen auch andere Erklärungen, ist es noch keine Antwort: Dann bleibt die Aufgabe offen, zusammen mit der Vermutung und dem Fall, der entscheiden würde
      const D = deuteAufgabe(G, q.a, { budget: je * 2, worte, kennt: [x.t] }); O.schritte += D.schritte; const eigen = D.B.find((b) => D.F.every((ein) => gleichWert(wert(b.t, q.a.typen, ein, G.W), wert(x.t, q.a.typen, ein, G.W)))); if (!eigen || eigen.anteil < 0.5) { q.vermutung = { t: x.t, lesbar: lesbar(x.t), anteil: Number((eigen?.anteil || 0).toFixed(3)), daneben: D.ernst.length - 1, trenner: D.trenner?.ein || null }; (O.vermutet ||= []).push({ quelle: q.quelle, ...q.vermutung }); bleibt.push(q); continue; } G._geloest(q.a, { ausdruck: x.t, wie: 'geweckt', funde: [], kosten: x.c }, q.quelle); const frage = this.bib.liste((e) => e.art === 'frage' && e.zusatz?.aus && e.belege[0] === q.quelle)[0], v = this.bib.lege({ art: 'versuch', id: `versuch:geweckt-${summe53(q.quelle + schluessel(x.t)).slice(0, 8)}`, name: `Geweckt: ${q.quelle}`, von: this.kern._blick(q.a), weg: x.t, nach: { geloest: true, wie: 'geweckt', lesbar: lesbar(x.t) }, belege: [q.quelle], aus: frage ? [`${frage.id}@${frage.v}`] : [], braucht: quelleVon(x.t), zusatz: { uhr: G.uhr } }); if (frage) this.bib._schreibe({ tu: 'aendere', id: frage.id, p: { zusatz: { ...frage.zusatz, beantwortet: v.id } } }); O.geloest.push({ quelle: q.quelle, lesbar: lesbar(x.t), t: x.t, schritte: x.schritte, versuch: v.id }); } G.offen = bleibt;
    for (const id of this.offene().fragen) { const e = this.bib.hole(id), f = rekonstruiere(G, e), m = e.zusatz.pruefstueck?.misch; if (!f || !m) continue; const s = suche(G, f, m, 'Begriffe aus Geräten', { budget: je }); O.geprueft++; O.schritte += s.schritte; if (!s.c) continue; const u = beurteile(G, f, s.c, this.r); O.schritte += u.schritte; if (u.stufe >= 1) O.geloest.push(this._beantworte(e, f, { bedingung: s.c, lesbar: lesbar(s.c, G.W), urteil: u, weg: 'Begriffe aus Geräten', runden: [] })); } this.forschung.tagebuch.push({ bei: this.uhr, art: 'geweckt', begriffe: O.begriffe, geloest: O.geloest.map((g) => g.quelle || g.frage) }); return O;
  }
  _mitWorten(a, worte, budget) { const S = new Suche({ k: a.beispiele.length, ein: a.typen.map((typ, i) => ({ typ, werte: a.beispiele.map((b) => b.ein[i]) })), aus: { typ: a.aus, werte: a.beispiele.map((b) => b.aus) }, W: this.G.W, aktiv: [], budget }); for (const n of worte) S.ops.unshift({ ...OPS[n], nr: 9000 + S.ops.length, verbot: null }); S.blaetter(); S.vorwaerts(3); if (!S.loesung) S.rueckwaerts({ tiefe: 1, bis: 2 }); if (!S.loesung) S.vorwaerts(12); return { t: S.loesung?.t ?? null, c: S.loesung?.c, schritte: Math.min(S.Q.n, budget) }; }
  /** Welche Frage zuerst? Ein kurzer Blick auf jede, dann die, bei der sie am weitesten kommt. Bei Gleichstand die billigere */
  _waehleUndVerfolge(budget) {
    const G = this.G, stand = abdruckDesWissens(G), L = []; for (const id of this.offene().fragen) { if (this.forschung.versucht[id]?.wissen === stand) continue; const e = this.bib.hole(id), f = rekonstruiere(G, e); if (!f || f.gut === false) continue; const F = faelle(G, f, zufall(41), 120), k = (X) => X.filter((x) => x.every((v) => !Array.isArray(v) || v.length > 1)).slice(0, 9), m = [...k(F.ja).map((x) => ({ x, gilt: true })), ...k(F.nein).map((x) => ({ x, gilt: false }))]; let best = { getrennt: 0, schritte: 0 }; for (const w of WEGE) { const s = suche(G, f, m, w, { budget: 4e5 }); if (s.getrennt > best.getrennt || (s.getrennt === best.getrennt && s.schritte < best.schritte)) best = { getrennt: s.getrennt, schritte: s.schritte, weg: w, c: s.c }; } L.push({ id, e, f, ...best }); } if (!L.length) return null;
    L.sort((a, b) => (b.c ? 1 : 0) - (a.c ? 1 : 0) || b.getrennt - a.getrennt || a.schritte - b.schritte || (a.id < b.id ? -1 : 1)); const { e, f } = L[0], v = verfolge(G, f, this.r, { budget }), O = { art: 'verfolgt', frage: e.von.frage, id: e.id, rekonstruiert: !!f.rekonstruiert, rekonstruktion: f.probe || null, wahl: L.map((x) => ({ frage: x.e.von.frage, getrennt: x.getrennt, weg: x.weg })), anfang: v.anfang, runden: v.runden, schritte: v.schritte, antwort: null }; this.forschung.versucht[e.id] = { wissen: stand, bei: this.uhr, getrennt: Math.max(0, ...(v.anfang || []).map((a) => a.getrennt)) };
    if (v.urteil?.stufe >= 1) O.antwort = this._beantworte(e, f, v); else this.bib._schreibe({ tu: 'aendere', id: e.id, p: { zusatz: { ...e.zusatz, ...(f.rekonstruiert ? { rekonstruiert: true, probe: f.probe } : {}), pruefstueck: { p: f.p, q: f.q, typ: f.typ, misch: v.misch }, vermutet: [...(e.zusatz.vermutet || []), ...v.runden.filter((r) => r.vermutet).slice(-3)] } } }); this.forschung.tagebuch.push({ bei: this.uhr, art: 'verfolgt', frage: O.frage, stufe: O.antwort?.stufe || STUFEN[0] }); return O;
  }
  /** Eine Antwort wird zur Regel mit Geltungsbereich. Reicht die Bedingung nur aus, bleibt die Frage daneben offen */
  _beantworte(e, f, v) { const u = v.urteil, r = this.bib.lege({ art: 'regel', name: `${e.von.frage}, wenn ${v.lesbar}`, von: f.typ, weg: ['gleich', f.p, f.q], wann: v.bedingung, nach: u.name, braucht: [...new Set([...benutzt(f.p), ...benutzt(f.q), ...benutzt(v.bedingung)])].map((i) => `faehigkeit:${i}@${this.bib.hole(`faehigkeit:${i}`)?.v || 1}`), aus: [`${e.id}@${e.v}`], belege: [`forschung:${this.saat}:${this.uhr}`], gegen: u.gegenfaelle?.slice(0, 2).map((g) => g.x) || [], stand: { [this.kern.gebiet]: u.stufe >= 2 ? 'erprobt' : 'experimentell' }, zusatz: { stufe: u.stufe, deckt: u.deckt, faelle: u.faelle, fehlerHoechstens: u.fehlerHoechstens, raum: u.raum ? { faelle: u.raum.faelle, laenge: u.raum.laenge, werte: u.raum.werte } : null, weg: v.weg, rekonstruiert: !!f.rekonstruiert } }); this.bib._schreibe({ tu: 'aendere', id: e.id, p: { zusatz: { ...e.zusatz, ...(f.rekonstruiert ? { rekonstruiert: true, probe: f.probe } : {}), pruefstueck: { p: f.p, q: f.q, typ: f.typ, misch: v.misch || e.zusatz.pruefstueck?.misch }, ...(u.stufe >= 2 ? { beantwortet: r.id } : { teilantwort: r.id }) } } }); return { frage: e.von.frage, wenn: v.lesbar, stufe: u.name, deckt: u.deckt, faelle: u.faelle, raum: u.raum?.vollstaendig ? u.raum.faelle : null, regel: r.id, weg: v.weg }; }

  // ─────────────────────────────────────────────────────────────────────── Stand ──
  /** Zwei Kennungen: Weiß sie dasselbe? Wird sie dasselbe tun? */
  wissenskennung() { return summe53(`${wissenskennung(this.G)}|${this.wissen.kennung()}`); }
  verhaltenskennung() { return summe53(JSON.stringify([verhaltenskennung(this.G), this.kern.r.stand(), this.kern.konto || null, this.G.fragekonto || null, this.r.stand(), this.wissen.kennung(), this.verfahren, this.vorschlag, this.frageregel, this.geltung, this.buch.zustand(), this.archiv, this.uhr, this.laufend ? [this.laufend.quelle, this.laufend.F.zustand()] : null, this.forschung])); }
  zustand() {
    const K = this.kern, G = K.G; return kopie({ v: 2, saat: this.saat, budget: this.budget, uhr: this.uhr, r: this.r.stand(), kern: { G: G.zustand(), r: G.r.stand(), schon: [...(G.schon || [])], frisch: G.frisch ?? null, nachgeholt: G.nachgeholt || 0, zugkonto: G.zugkonto, fragekonto: G.fragekonto || null, konto: K.konto || null, kr: K.r.stand(), methode: G.methode }, wissen: this.wissen.zustand(), verfahren: this.verfahren, vorschlag: this.vorschlag, frageregel: this.frageregel, geltung: this.geltung, buch: this.buch.zustand(), archiv: this.archiv, laufend: this.laufend ? { quelle: this.laufend.quelle, ohneWissen: this.laufend.ohneWissen, F: this.laufend.F.zustand() } : null, forschung: this.forschung, kennung: this.verhaltenskennung() });
  }
  teile() { return { bibliothek: this.bib.text(), stand: JSON.stringify(this.zustand()) }; }
  /** Alles in einer Datei */
  text() { return packe(++this.nr, this.teile()); }
  /**
   * Stellt sie wieder her. geraete: (quelle) → frage-Funktion für eine angefangene Untersuchung; ohne sie bleibt die Untersuchung liegen und wird gemeldet
   * @returns {Zwei|null} null: Datei unvollständig oder verändert
   */
  static aus(text, { geraete = null, saat = 1, budget = 4e6 } = {}) {
    let T = typeof text === 'string' ? entpacke(text) : text; const bib = new Bibliothek(); if (!T) { if (typeof text !== 'string' || text.startsWith('GENESIS-STAND')) return null; bib.spiele(text.startsWith('GENESIS-BIBLIOTHEK') ? text.slice(text.indexOf('\n') + 1) : text); if (!bib.E.size) return null; const Z = new Zwei({ bib, saat, budget }); Z.meldungen.push('Nur eine Bibliothek, kein laufender Stand: Zähler und Zufall beginnen neu.'); return Z; }
    bib.spiele(T.teile.bibliothek); if (bib.kaputt) return null; const z = JSON.parse(T.teile.stand), wissen = new Wissen(z.wissen); for (const i of z.forschung.gefaltet || []) { const b = wissen.B.get(i); if (b) falte(b); } const Z = new Zwei({ bib, saat: z.saat, budget: z.budget }), K = Z.kern, G = Genesis.aus(z.kern.G, { methode: z.kern.methode || URMETHODE, budget: z.budget, saat: z.kern.G.saat }); G.r.setze(z.kern.r); G.schon = new Set(z.kern.schon); G.frisch = z.kern.frisch; G.nachgeholt = z.kern.nachgeholt; G.zugkonto = z.kern.zugkonto; if (z.kern.fragekonto) G.fragekonto = z.kern.fragekonto; K.G = G; K._horche(); K.konto = z.kern.konto || undefined; K.r.setze(z.kern.kr);
    Object.assign(Z, { uhr: z.uhr, wissen, verfahren: z.verfahren, vorschlag: z.vorschlag, frageregel: z.frageregel, geltung: z.geltung, buch: new Buch(z.buch), archiv: z.archiv, forschung: z.forschung, nr: T.nr }); Z.r.setze(z.r); if (z.laufend) { const f = geraete?.(z.laufend.quelle); if (f) Z.laufend = { quelle: z.laufend.quelle, ohneWissen: z.laufend.ohneWissen, F: Forscher.fort(z.laufend.F, f, z.laufend.ohneWissen ? {} : Z.fuerSuche(z.laufend.F.G.ke)) }; else { Z.angehalten = z.laufend; Z.meldungen.push(`Angefangene Untersuchung „${z.laufend.quelle}“ wartet auf ihr Gerät.`); } }
    Z.stimmt = Z.verhaltenskennung() === z.kennung || (!!z.laufend && !Z.laufend); if (!Z.stimmt) Z.meldungen.push('Der geladene Stand verhält sich nicht wie der gesicherte.'); return Z;
  }
}
