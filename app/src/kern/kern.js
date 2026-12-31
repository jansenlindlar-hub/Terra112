// Der Kern mit Gedächtnis: Genesis (genesis.js), Werkstatt (geraete.js) und Bibliothek (bibliothek.js) als ein Ganzes.
//
//   const K = await Kern.oeffne({ ablage });       aus der Bibliothek neu aufgebaut, nichts anderes wird gebraucht
//   K.lerne(aufgabe, quelle)                       lösen, festhalten, verdichten
//   K.loese(aufgabe, { budget })                   nur lösen
//   K.entwirf(forderung, name)                     ein Gerät bauen; vorher in der Bibliothek nach der Wirkung suchen
//   K.forsche(aufgaben)                            eigene Fragen stellen und beantworten
//
// Jeder Versuch steht in der Bibliothek, sobald er beginnt. Bricht er ab, bleibt er als unvollständig stehen.

import { Genesis, URMETHODE } from './genesis.js';
import { Bibliothek, kennungVon, verweis } from './bibliothek.js';
import { forsche } from './fragen.js';
import { TEILE, beurteile, entwirf, gruppen, pruefeGruppe, pruefstand } from './geraete.js';
import { benutzt, lesbar, schluessel, summe53, zufall } from './sprache.js';
import { schreibeUm } from './werkzeuge.js';
import { gleichwertig, pruefeWerkzeug } from './pruefung.js';
import { passeAn } from './flicken.js';

const wid = (i) => `faehigkeit:${i}`;
/** „Manchmal“, aber wann? Hat sie dafür keine Bedingung gefunden, bleibt genau das als offene Frage stehen, mit Gegenbeispiel und ihren gescheiterten Vermutungen */
export const offeneFrage = (o, von, beleg) => ({ art: 'frage', name: `Wann gilt ${o.frage}?`, von: { frage: o.frage, stimmt: o.anteil, faelle: o.faelle }, nach: null, aus: [von], gegen: o.gegen ? [o.gegen] : [], belege: [beleg], zusatz: { forschung: true, vermutet: o.folge.runden || [] } });
export class Kern {
  constructor({ bib = new Bibliothek(), methode = URMETHODE, budget = 4e6, saat = 1, gebiet = 'daten' } = {}) { this.bib = bib; this.gebiet = gebiet; this.saat = saat; this.r = zufall(saat * 31 + 5); this.G = new Genesis({ methode, budget, saat }); this._horche(); this.letzte = null; }
  static async oeffne({ ablage = null, ...o } = {}) { const bib = await new Bibliothek({ ablage, hoechst: o.hoechst || 4000 }).oeffne(); return Kern.aus(bib, o); }
  /** Baut den lernenden Kern allein aus den Einträgen der Bibliothek auf */
  static aus(bib, o = {}) {
    const K = new Kern({ bib, ...o }), G = K.G, F = bib.liste((e) => e.art === 'faehigkeit' && e.stand[K.gebiet]), z = { v: 1, saat: K.saat, uhr: 0, W: F.map((e) => ({ id: e.id.split(':')[1], name: e.name, rumpf: e.weg, ein: e.von, aus: e.nach, quellen: e.belege, stufe: e.zusatz?.stufe || 1, braucht: [...benutzt(e.weg)], v: e.v, gebraucht: e.zusatz?.gebraucht || 0, seit: e.zusatz?.seit || 0, zuletzt: e.zusatz?.zuletzt || 0, lohnt: e.zusatz?.lohnt, ruht: e.stand.suche === 'verworfen' })), L: [], offen: [], erfolg: {}, zaehler: {} };
    const V = bib.liste((e) => e.art === 'versuch' && e.fertig && e.weg && e.von?.aus).sort((a, b) => (a.zusatz?.uhr || 0) - (b.zusatz?.uhr || 0)); for (const e of V) z.L.push({ t: e.weg, ein: e.von.typen, aus: e.von.aus, quelle: e.belege[0], wie: e.nach?.wie, bei: e.zusatz?.uhr || 0 });
    // Frühere Lösungen mit den Wörtern schreiben, die nach ihnen dazugekommen sind, in derselben Reihenfolge wie damals: Daraus entstehen die nächsten
    for (const w of z.W.slice().sort((a, b) => a.seit - b.seit)) for (const l of z.L) if (l.t && w.rumpf && w.seit >= l.bei) l.t = schreibeUm(l.t, w.rumpf, `t:${w.id}`);
    for (const e of bib.liste((e) => e.art === 'frage' && e.zusatz?.aus)) z.offen.push({ a: { typen: e.zusatz.typen, aus: e.zusatz.aus, beispiele: e.von.map((v, i) => ({ ein: v, aus: e.nach[i] })) }, quelle: e.belege[0], seit: 0 });
    const m = bib.hole('versuch:stand'); if (m?.nach) { z.uhr = m.nach.uhr; z.erfolg = m.nach.erfolg; z.zaehler = m.nach.zaehler; } const N = Genesis.aus(z, { methode: G.methode, budget: G.budget, saat: K.saat }); K.G = N; K._horche(); return K;
  }
  _horche() { this.G.beimErfinden = (w) => { const g = pruefeWerkzeug(w, this.G.W), e = this.bib.lege({ id: wid(w.id), art: 'faehigkeit', name: w.name, von: w.ein, weg: w.rumpf, nach: w.aus, belege: w.quellen, aus: this._versucheZu(w.quellen), braucht: [...benutzt(w.rumpf)].map((i) => verweis(this.bib.hole(wid(i)) || { id: wid(i), v: 1 })), stand: { [this.gebiet]: g.gleich ? 'erprobt' : 'verworfen', suche: 'experimentell' }, zusatz: { stufe: w.stufe, seit: w.seit, lesbar: lesbar(w.rumpf, this.G.W), geltung: g } }); this.neu = (this.neu || []).concat(e.id); }; }
  _versucheZu(Q) { const S = new Set(Q); return this.bib.liste((e) => e.art === 'versuch' && e.belege.some((q) => S.has(q))).slice(0, 8).map(verweis); }

  // ──────────────────────────────────────────────────────────────────────── Aufgaben ──
  /** Woran man eine Aufgabe erkennt, ohne sie ganz aufzuheben */
  _blick(a) { return { typen: a.typen, aus: a.aus, beispiele: a.beispiele.length, abdruck: summe53(JSON.stringify(a.beispiele)).slice(0, 10) }; }
  /** Wie sicher ist sie sich vorher? Der Anteil gelungener Aufgaben dieser Art bisher */
  erwartung(a) { const k = `${a.typen}>${a.aus}`, c = (this.konto ||= {})[k] || [1, 2]; return Number((c[0] / c[1]).toFixed(2)); }
  loese(a, o = {}) { return this.G.loese(a, o); }
  lerne(a, quelle) {
    const { G, bib } = this, von = this._blick(a), erwartet = this.erwartung(a), e = bib.beginne({ art: 'versuch', id: `versuch:${summe53(`${quelle}|${von.abdruck}`).slice(0, 10)}`, von, erwartet, belege: [quelle] }), vor = G.nachgeholt || 0, alt = new Map([...G.W].map(([i, w]) => [i, schluessel(w.rumpf)])), x = G.lerne(a, quelle), k = `${a.typen}>${a.aus}`, c = ((this.konto ||= {})[k] ||= [1, 2]); c[1]++; if (x.ausdruck) c[0]++;
    bib.beende(e.id, { weg: x.ausdruck, nach: { geloest: !!x.ausdruck, wie: x.wie, schritte: x.schritte, geirrt: (erwartet >= 0.5) !== !!x.ausdruck }, braucht: x.ausdruck ? [...benutzt(x.ausdruck)].map((i) => verweis(bib.hole(wid(i)) || { id: wid(i), v: 1 })) : [], zusatz: { uhr: G.uhr } });
    if (!x.ausdruck) bib.lege({ art: 'frage', von: a.beispiele.map((b) => b.ein), weg: null, nach: a.beispiele.map((b) => b.aus), belege: [quelle], aus: [verweis(e)], zusatz: { typen: a.typen, aus: a.aus } });
    // Was die Pflege geändert hat: vereinfachte Werkzeuge werden neue Fassungen, nachgeholte Fragen sind beantwortet
    for (const [i, w] of G.W) if (alt.has(i) && alt.get(i) !== schluessel(w.rumpf)) this._fassung(w, 'vereinfacht'); else if (!alt.has(i) && w.v > 1) this._fassung(w, 'vereinfacht'); if ((G.nachgeholt || 0) > vor) this._beantwortet(); if (G.gelesen === G.uhr) this._ausgelesen(G.tagebuch.filter((t) => t.was === 'auslese').at(-1)); return x;
  }
  /**
   * Zwei Einsatzgebiete, zwei Fragen: „daten“ – rechnet das Werkzeug richtig? „suche“ – lohnt es sich, es bei jeder neuen Aufgabe mit auszuprobieren?
   * Wer dort mehr kostet, als er an fremden Aufgaben spart, ist für die Suche verworfen, rechnet aber in alten Lösungen und anderen Werkzeugen weiter
   */
  _ausgelesen(a) { if (!a?.wach) return; const da = new Set(a.wach); for (const w of this.G.W.values()) { const e = this.bib.hole(wid(w.id)), st = da.has(w.id) ? 'erprobt' : 'verworfen'; if (!e) continue; const grund = da.has(w.id) ? `spart ${w.lohnt} Mio. Schritte an ${a.faelle} fremden Aufgaben` : `kostet in der Suche mehr, als es spart (Auslese nach Aufgabe ${a.bei})`; if (e.stand.suche !== st || e.zusatz?.lohnt !== w.lohnt) { this.bib.setzeStand(e.id, 'suche', st, grund); this.bib._schreibe({ tu: 'aendere', id: e.id, p: { zusatz: { ...e.zusatz, lohnt: w.lohnt ?? 0 } } }); } } }
  /**
   * Eine Bedingung hat sich geändert. GENESIS nimmt ein früheres Verfahren und tauscht die kleinste Stelle aus, die genügt. Das alte bleibt für sein
   * Gebiet gültig; das neue ist ein eigener Eintrag mit Herkunft. @param {string} ref Versuch oder Fähigkeit, die bisher galt
   */
  passeAn(ref, a, quelle, { budget = this.G.budget } = {}) {
    const alt = this.bib.hole(ref); if (!alt?.weg) return null; const v = this.bib.beginne({ art: 'versuch', id: `versuch:anpassung-${summe53(`${ref}|${quelle}`).slice(0, 8)}`, name: `Neue Bedingung: ${quelle}`, von: { ...this._blick(a), statt: verweis(alt) }, erwartet: 0.5, belege: [quelle] }), x = passeAn(this.G, alt.weg, a, { budget }); this.bib.beende(v.id, { weg: x.ausdruck, nach: { geloest: !!x.ausdruck, wie: x.art, schritte: x.schritte, behalten: x.behalten ?? null, ersetzt: x.vorher !== undefined ? [lesbar(x.vorher, this.G.W), lesbar(x.nachher, this.G.W)] : null }, braucht: x.ausdruck ? [...benutzt(x.ausdruck)].map((i) => verweis(this.bib.hole(wid(i)) || { id: wid(i), v: 1 })) : [], zusatz: { uhr: this.G.uhr } }); if (x.art !== 'gilt noch') this.bib.widerspricht(alt.id, { bedingung: quelle, gilt: 'dort nicht' }); return { ...x, versuch: v, alt };
  }
  /** Eine neue Fassung gilt nur, wenn sie dasselbe tut wie die alte. Danach werden alle geprüft, die darauf aufbauen */
  _fassung(w, grund) {
    const e = this.bib.hole(wid(w.id)); if (!e || schluessel(e.weg) === schluessel(w.rumpf)) return; const x = gleichwertig(e.weg, w.rumpf, w.ein, this.G.W); if (!x.gleich) { this.bib.lege({ art: 'versuch', name: `Neue Fassung von ${e.name} abgelehnt`, von: { faehigkeit: verweis(e) }, weg: w.rumpf, nach: { geloest: false, grund: 'tut nicht dasselbe' }, aus: [verweis(e)], gegen: [x.gegen], belege: ['pflege'] }); w.rumpf = e.weg; w.v = e.v; return; }
    this.bib.verbessere(e.id, { weg: w.rumpf, braucht: [...benutzt(w.rumpf)].map((i) => verweis(this.bib.hole(wid(i)))), zusatz: { ...e.zusatz, lesbar: lesbar(w.rumpf, this.G.W), geltung: pruefeWerkzeug(w, this.G.W) } }, grund); this.bib.setzeStand(e.id, this.gebiet, 'erprobt', 'tut dasselbe wie die vorige Fassung'); if (w.ruht) this.bib.setzeStand(e.id, 'suche', 'verworfen'); this.pruefeNachfolger(e.id);
  }
  /** Was auf einer älteren Fassung aufbaut, wird neu gerechnet und verweist danach auf die neue */
  pruefeNachfolger(id) { const L = []; for (const n of this.bib.betroffene(id)) { const f = this.bib.hole(n); if (f.art !== 'faehigkeit') continue; const w = this.G.W.get(n.split(':')[1]) || { rumpf: f.weg, ein: f.von }, g = pruefeWerkzeug(w, this.G.W); this.bib._schreibe({ tu: 'aendere', id: n, p: { braucht: [...benutzt(f.weg)].map((i) => verweis(this.bib.hole(wid(i)))), zusatz: { ...f.zusatz, geltung: g } } }); this.bib.setzeStand(n, this.gebiet, g.gleich ? 'erprobt' : 'verworfen', `nach neuer Fassung von ${id} geprüft`); L.push(n); } return L; }
  _beantwortet() { const da = new Map(this.G.L.map((l) => [l.quelle, l])); for (const f of this.bib.liste((e) => e.art === 'frage' && e.zusatz?.aus)) { const l = da.get(f.belege[0]); if (!l) continue; const v = this.bib.liste((e) => e.art === 'versuch' && e.belege[0] === f.belege[0])[0]; if (v && !v.weg) this.bib.beende(v.id, { weg: l.t, zusatz: { ...v.zusatz, uhr: l.bei }, nach: { ...v.nach, geloest: true, wie: 'nachgeholt' }, braucht: [...benutzt(l.t)].map((i) => verweis(this.bib.hole(wid(i)) || { id: wid(i), v: 1 })) }); if (!this.bib.nachfolger(f.id).length) this.bib.loesche(f.id); } }
  /** Zählerstände mitschreiben, damit nach einem Neustart auch die eigenen Vorlieben wieder da sind */
  merke() { const G = this.G; for (const w of G.W.values()) { const e = this.bib.hole(wid(w.id)); if (e && e.zusatz?.gebraucht !== w.gebraucht) this.bib._schreibe({ tu: 'aendere', id: e.id, p: { zusatz: { ...e.zusatz, gebraucht: w.gebraucht || 0, zuletzt: w.zuletzt || 0, seit: w.seit || 0 } } }); if (e && !!w.ruht !== (e.stand.suche === 'verworfen')) this.bib.setzeStand(e.id, 'suche', w.ruht ? 'verworfen' : 'experimentell'); } const st = { uhr: G.uhr, erfolg: G.erfolg, zaehler: G.zaehler }; if (this.bib.hole('versuch:stand')) this.bib.beende('versuch:stand', { nach: st }); else this.bib.lege({ id: 'versuch:stand', art: 'versuch', name: 'Stand', von: null, nach: st, zusatz: { uhr: 0 } }).wichtig = true; }

  // ────────────────────────────────────────────────────────────────────────── Fragen ──
  forsche(aufgaben, { fragen = 16 } = {}) {
    const P = forsche(this.G, aufgaben, this.r, { fragen }); for (const o of P) { const braucht = [...new Set([...benutzt(o.p), ...benutzt(o.q)])].map((i) => verweis(this.bib.hole(wid(i)) || { id: wid(i), v: 1 })), v = this.bib.lege({ art: 'versuch', name: o.frage, von: { frage: o.frage, typ: o.typ }, weg: null, erwartet: o.erwartet, nach: { ergebnis: o.ergebnis, anteil: o.anteil, faelle: o.faelle, geirrt: o.geirrt }, braucht, belege: [`forschung:${this.saat}`], gegen: o.gegen ? [o.gegen] : [] });
      if (o.ergebnis === 'immer') this.bib.lege({ art: 'regel', name: o.frage, von: o.typ, weg: ['gleich', o.p, o.q], nach: 'immer', braucht, aus: [verweis(v)], belege: [`forschung:${this.saat}`], stand: { [this.gebiet]: 'erprobt' }, kosten: { spart: o.spart } }); else if (o.folge?.gilt) this.bib.lege({ art: 'regel', name: `${o.frage}, wenn ${o.folge.lesbar}`, von: o.typ, weg: ['gleich', o.p, o.q], wann: o.folge.bedingung, nach: `deckt ${o.folge.deckt}`, braucht: [...new Set([...braucht, ...[...benutzt(o.folge.bedingung)].map((i) => verweis(this.bib.hole(wid(i)) || { id: wid(i), v: 1 }))])], aus: [verweis(v)], belege: [`forschung:${this.saat}`], gegen: o.gegen ? [o.gegen] : [], stand: { [this.gebiet]: 'erprobt' } }); else if (o.folge) this.bib.lege(offeneFrage(o, verweis(v), `forschung:${this.saat}`)); } return P;
  }

  // ───────────────────────────────────────────────────────────────────────── Werkstatt ──
  /**
   * Baut ein Gerät. Erst die Bibliothek, dann das Probieren; jeder Entwurf und jede brauchbare Baugruppe wird abgelegt.
   * @param {object} F Forderung { betrieb, hoehe, rueck?, endet? }, ohne: Bibliothek nicht benutzen (für Vergleiche)
   */
  entwirf(F, name, { ohne = false, versuche = 60000 } = {}) {
    const { bib } = this, frage = bib.lege({ art: 'frage', name, von: F, weg: null, nach: 'erfüllt', belege: [name] }); let hilfe = null; const abruf = [];
    if (!ohne) {
      const Ml = F.betrieb.last * 9.81 * 0.1, haelt = bib.suche({ art: 'gruppe', wozu: `${name}: Was bleibt stehen, wenn niemand antreibt?`, wirkung: (e) => (e.nach?.spiel >= 0 ? 1 + 1 / (1 + e.nach.spiel) + (e.nach.haeltBis >= Ml ? 1 : 0) : 0), hoechst: 4 }), kraft = bib.suche({ art: 'gruppe', wozu: `${name}: Was macht aus wenig Kraft mehr?`, wirkung: (e) => { const b = Ml / Math.max(1, F.betrieb.moment); return b > 0.8 && e.nach?.faktor > 1 && e.nach.spiel < 0 ? 1 + 1 / (1 + Math.abs(Math.log(e.nach.faktor / (1.3 * b)))) : 0; }, hoechst: 4 }), ganze = bib.suche({ art: 'werk', gebiet: 'mechanik', wozu: `${name}: Kann das schon etwas als Ganzes?`, wirkung: (e) => (beurteile(pruefstand(e.weg, F.betrieb), F).gut ? 2 : 0), hoechst: 2 }); abruf.push(...bib.protokoll.slice(-3)); const dicke = (teil) => { const g = bib.liste((e) => e.art === 'regel' && e.von?.teil === teil)[0]; if (!g) return null; return (x, _, brauchte, da) => { const v = this.G.fuelle({ von: [[(x * da) / g.von.mass, g.von.halt]], weg: g.weg, nach: null, typen: ['z', 'z'], aus: 'z' }).nach[0]; return v !== null && v >= brauchte * 1.15; }; };
      hilfe = { gruppen: haelt.map((e) => ({ id: e.id, v: e.v, plan: e.weg, wirkung: e.nach })), kraft: kraft.map((e) => ({ id: e.id, v: e.v, plan: e.weg, wirkung: e.nach })), ganze: ganze.map((e) => ({ id: e.id, v: e.v, plan: e.weg })), dicke };
    }
    const x = entwirf(F, { hilfe, versuche }), messwert = x.plan ? pruefstand(x.plan, F.betrieb, { verlauf: true }) : null; if (!x.plan) return { ...x, frage, abruf, werk: null };
    const w = bib.lege({ art: 'werk', name, von: F, weg: x.plan, nach: { hoch: messwert.hoch, ende: messwert.ende, rueck: messwert.rueck, spitze: messwert.spitze, masse: messwert.masse }, aus: [verweis(frage), ...(x.aus || []).map((g) => `${g.id}@${g.v}`)], braucht: [], belege: [name], kosten: { versuche: x.versuche, schritte: x.schritte }, stand: { mechanik: 'erprobt' }, zusatz: { wie: x.wie, verlauf: messwert.verlauf, anpassung: x.anpassung || [] } }); this.zerlege(w); return { ...x, frage, abruf, werk: w, messwert };
  }
  /** Nimmt ein Werk auseinander und prüft jede Baugruppe für sich. Was etwas kann, bekommt einen eigenen Eintrag, auch wenn das Ganze scheiterte */
  zerlege(w) { const L = []; for (const g of gruppen(w.weg)) { const e = pruefeGruppe(g); if (e.spiel < 0 && e.faktor <= 1) continue; if (g.length > 1 && g.some((q, i) => { const o = pruefeGruppe(g.filter((_, j) => j !== i)); return o.spiel === e.spiel && o.faktor === e.faktor && (o.spiel < 0 || o.haeltBis >= e.haeltBis); })) continue; const da = this.bib.hole(kennungVon({ art: 'gruppe', weg: g, von: null })); const k = this.bib.lege({ art: 'gruppe', name: e.spiel >= 0 ? 'hält ohne Antrieb' : `verstärkt ×${e.faktor}`, von: null, weg: g, nach: e, aus: da ? [] : [verweis(w)], belege: [w.id], stand: { mechanik: 'erprobt' } }); L.push(k); } return L; }
  /** Dasselbe Gerät unter anderer Last. Scheitert es, bleibt der Grund stehen, und seine Teile werden einzeln geprüft */
  belaste(id, F2, warum) { const w = this.bib.hole(id), e = pruefstand(w.weg, F2.betrieb, { verlauf: true }), u = beurteile(e, F2), v = this.bib.lege({ art: 'versuch', name: `${w.name}: ${warum}`, von: { werk: verweis(w), betrieb: F2.betrieb }, erwartet: 0.5, nach: { gut: u.gut, mangel: u.mangel, teil: u.teil || null, brauchte: u.brauchte || null, spitze: e.spitze }, aus: [verweis(w)], belege: [w.name] }); if (!u.gut) { this.bib.widerspricht(w.id, { betrieb: F2.betrieb, mangel: u.mangel, teil: u.teil || null }); this.bib.setzeStand(w.id, warum, 'verworfen', `${u.mangel}${u.teil ? `: ${u.teil}` : ''}`); } return { urteil: u, ergebnis: e, versuch: v, teile: this.zerlege(w) }; }
  /**
   * Eine Messreihe: Dasselbe Teil in verschiedenen Maßen, und die Suche findet die Regel dahinter. Danach muss niemand mehr probieren
   * @returns {{ regel, messung, ausdruck }}
   */
  messreihe(teil) {
    const L = TEILE[teil], m0 = L[1], strang = (d) => (teil === 'klinke' ? [['welle', 12], ['zahnkranz', 16], ['klinke', d], ['trommel', 10], ['seil', 16]] : [['welle', d], ['zahnkranz', 16], ['klinke', 6], ['trommel', 10], ['seil', 16]]), bricht = (d, nm) => pruefstand(strang(d), { last: nm / 0.981, moment: 0, takt: 0, aus: 0, zeit: 0.6, start: 20.05 }).bruch;
    // Immer schwerer, bis etwas nachgibt. Gibt zuerst ein anderes Teil nach, sagt die Messung nichts über dieses und zählt nicht
    const halt = (d) => { let lo = 1, hi = 1; while (!bricht(d, hi) && hi < 5000) { lo = hi; hi *= 2; } for (let i = 0; i < 46; i++) { const m = (lo + hi) / 2; if (bricht(d, m)) hi = m; else lo = m; } return bricht(d, hi * 1.0001) === teil ? (lo + hi) / 2 : null; }, h0 = halt(m0), M = L.map((d) => [d / m0, halt(d)]).filter((x) => x[1] !== null), a = { typen: ['z', 'z'], aus: 'z', beispiele: M.map(([x, y]) => ({ ein: [x, h0], aus: y })) }, x = this.G.loese(a, { budget: 3e7 }); if (!x.ausdruck) return { regel: null, messung: M, ausdruck: null }; const r = this.bib.lege({ art: 'regel', name: `Halt von ${teil} nach Maß`, von: { teil, mass: m0, halt: h0 }, weg: x.ausdruck, nach: 'Nm', belege: [`messreihe:${teil}`], stand: { mechanik: 'erprobt' }, zusatz: { lesbar: lesbar(x.ausdruck, this.G.W, ['Maßfaktor', 'Halt']), messung: M } }); return { regel: r, messung: M, ausdruck: x.ausdruck };
  }
}
