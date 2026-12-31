// Vom zweckfreien Fund zum rettenden Einfall: Phase A ohne Ziel, Lernstand sichern, erst dann das Ziel nennen (GENESIS X). Live gerechnet, ohne Oberfläche, deshalb auch in Node prüfbar.
// Der Raum gehört zum Prüfer. GENESIS sieht nur nummerierte Knöpfe und Anzeigen.
import { NEU10, OFFEN10, RundeA, RundeB, aufzeichnung, raum, wuerfel } from '../../../../kern/zehn/raum.js';
import { Neugier, einordnen } from '../../../../kern/zehn/neugier.js';
import { Planer } from '../../../../kern/zehn/planer.js';
const klon = (o) => JSON.parse(JSON.stringify(o));
/** Kurze Prüfsumme des gesicherten Stands (FNV, 32 Bit): zeigt, dass Phase B ihn nicht verändert hat */
export const stempel = (o) => { let a = 0x811c9dc5; for (const c of JSON.stringify(o)) { a ^= c.codePointAt(0); a = Math.imul(a, 0x01000193); } return (a >>> 0).toString(16).padStart(8, '0'); };
export class Vorauslauf {
  constructor(saat) { this.saat = saat; const r = wuerfel(saat), F = [...OFFEN10, ...NEU10], a = Math.floor(r() * F.length), b = (a + 1 + Math.floor(r() * (F.length - 1))) % F.length; this.R = raum(saat * 31 + 7, [F[a], F[b]]); this.nr = +(r() < 0.5); this.vorher = Array.from({ length: Math.floor(r() * 4) }, () => Math.floor(r() * 7)); this.stoert = r() < 0.5; }
  /** Phase A: Temperatur halten. Alles andere ist ihre eigene Neugier */
  erkunde() { const z = wuerfel(this.saat * 7 + 1), n = (this.n = new Neugier({ k: 7, band: this.R.band, speicher: 64, vorratE: 1e6, wie: 'eigen', zufall: wuerfel(this.saat * 3 + 2) })); n.lerne(() => new RundeA(this.R, z), 20); this.arten = [1, 2, 3, 4, 5].map((j) => ({ j, ...einordnen(n.log, j) })); this.G = n.gedaechtnis(); this.roh = Math.ceil(n.log.reduce((a, L) => a + L.tat.length * 3 + L.sicht.length * 12, 0) / 8); this.stand = stempel(this.G); return { imBand: n.imBand / n.schritte, schritte: n.schritte, irrtuemer: n.falsch || 0 }; }
  _lauf(G, fall, opt = {}) { const W = new RundeB(this.R, fall, this.nr, wuerfel(this.saat * 11 + 3), { stoert: this.stoert, vorher: this.vorher }), P = new Planer(G, { k: 7, schritte: 18, zufall: wuerfel(this.saat * 5 + 9), ...opt }); return P.loese(W, aufzeichnung(this.R, fall, this.nr, wuerfel(this.saat * 17 + 4))); }
  /** Welche Anzeige gehört zum zweiten Tor? Weiß nur der Prüfer; gebraucht wird es allein, um genau diesen Eintrag zu löschen */
  get _anzeige() { return this.R.platz[this.nr] + 1; }
  normal() { return this._lauf(this.G, 'normal'); }
  ausfall() { return this._lauf(this.G, 'ausfall'); }
  ohneEintrag() { const g = klon(this.G), n = g.eintraege.length; g.eintraege = g.eintraege.filter((e) => e.j !== this._anzeige); return { ...this._lauf(g, 'ausfall'), geloescht: n - g.eintraege.length }; }
  ohneAnderen() { const g = klon(this.G), n = g.eintraege.length; g.eintraege = g.eintraege.filter((e) => e.j === this._anzeige); return { ...this._lauf(g, 'ausfall'), geloescht: n - g.eintraege.length }; }
  aehnlich() { return this._lauf(this.G, 'aehnlich'); }
  get unveraendert() { return stempel(this.G) === this.stand; }
}
/* ── Zwei Welten, die gleich aussehen, solange man nur zusieht ── */
const VERMUTUNG = [{ id: 'lampe', text: 'Die Lampe öffnet das Tor' }, { id: 'uhr', text: 'Eine verborgene Uhr bewegt beide' }, { id: 'tor', text: 'Das Tor schaltet die Lampe' }], PROBE = [{ id: 'warten', text: 'nur zusehen' }, { id: 'zu', text: 'die Lampe abschalten, wenn sie angehen will' }, { id: 'an', text: 'die Lampe außer der Reihe einschalten' }, { id: 'fest', text: 'das Tor festhalten' }];
/** Was sagt jede Vermutung für jede Probe voraus? [Lampe war an, Tor ging auf] */
const SAGT = { lampe: { warten: '1,1', zu: '0,0', an: '1,1', fest: '1,0' }, uhr: { warten: '1,1', zu: '0,1', an: '1,0', fest: '1,0' }, tor: { warten: '1,1', zu: '0,1', an: '1,0', fest: '0,0' } };
export class ZweiWelten {
  constructor(saat) { const r = wuerfel(saat); this.P = []; let t = 0; while (t < 26) { t += 2 + Math.floor(r() * 4); this.P.push(t); } this.wahl = +(r() < 0.5); }
  /** Reines Zusehen: in beiden Welten derselbe Film */
  film(welt) { void welt; return Array.from({ length: 26 }, (_, t) => [+this.P.includes(t), +this.P.includes(t - 1)]); }
  /** Sie wählt die Probe, die ihre Vermutungen am besten trennt: gerechnet aus dem, was jede vorhersagt */
  waehle(offen = VERMUTUNG.map((v) => v.id)) { return PROBE.map((p) => { const T = new Map(); for (const v of offen) T.set(SAGT[v][p.id], (T.get(SAGT[v][p.id]) || 0) + 1); let e = 0; for (const n of T.values()) e -= (n / offen.length) * Math.log2(n / offen.length); return { ...p, bit: Math.max(0, e), gruppen: T.size }; }).sort((a, b) => b.bit - a.bit); }
  /** Die Welt antwortet. welt 'A': Lampe wirkt, 'B': Uhr */
  antwort(welt, probe) { return SAGT[welt === 'A' ? 'lampe' : 'uhr'][probe]; }
  klaere(welt) { let offen = VERMUTUNG.map((v) => v.id); const S = []; for (let n = 0; n < 3 && offen.length > 1; n++) { const p = this.waehle(offen)[0]; if (!(p.bit > 0)) break; const y = this.antwort(welt, p.id), vor = offen; offen = offen.filter((v) => SAGT[v][p.id] === y); S.push({ probe: p.text, bit: p.bit, lampe: y[0] === '1', tor: y[2] === '1', weg: vor.filter((v) => !offen.includes(v)).map((v) => VERMUTUNG.find((q) => q.id === v).text) }); } return { schritte: S, ergebnis: VERMUTUNG.find((v) => v.id === offen[0]).text, sicher: offen.length === 1 }; }
}
