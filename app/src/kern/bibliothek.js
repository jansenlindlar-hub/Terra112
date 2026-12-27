// Die gemeinsame Bibliothek: ein Gedächtnis für Fragen, Versuche, Regeln, Fähigkeiten und Werke.
//
// EINTRAG    Ein Band (genesis.js) mit Ausweis: { id, v, art, name, von, weg, nach, wann, aus, braucht, belege, gegen, kosten, stand, grund, fertig }
//              frage         weg leer: Das müsste es geben, und es fehlt noch
//              versuch       was getan wurde, was erwartet war, was herauskam
//              regel         an fremden Fällen geprüft (Gesetz, Maßregel, Auswahlregel)
//              faehigkeit    ausführbares Verfahren
//              werk, gruppe  Bauplan eines Geräts oder eines Teils davon, mit gemessener Wirkung
//              methode       eine Art zu suchen
//            Die Kennung kommt aus dem Inhalt: Dasselbe, zweimal erfunden, ist ein Eintrag mit zwei Belegen. Dieselbe Quelle zählt einmal.
// FASSUNGEN  Ändern heißt: eine neue Fassung anlegen. Verweise nennen immer Kennung und Fassung. Die alte bleibt, zurück geht es jederzeit.
// STAND      je Einsatzgebiet: experimentell · erprobt · verworfen. Im Betrieb gilt nur „erprobt“ für genau dieses Gebiet.
// TAGEBUCH   Gespeichert wird jede Änderung als eine Zeile mit Prüfsumme. Bricht das Schreiben ab, fehlt höchstens die letzte Zeile; was
//            begonnen und nicht beendet war, bleibt als unvollständig erkennbar.
// SUCHE      nach Wirkung, nicht nach Namen: Fähigkeiten werden an den eigenen Beispielen ausprobiert, Baugruppen nach Messwerten gewählt.

import { summe53 } from './sprache.js';

export const ARTEN = ['frage', 'versuch', 'regel', 'faehigkeit', 'werk', 'gruppe', 'methode'], STAENDE = ['experimentell', 'erprobt', 'verworfen'];
const kopie = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x))), kern = (e) => JSON.stringify([e.art, e.von ?? null, e.weg ?? null, e.wann ?? null]);
/** Kennung aus dem Inhalt. Eine Frage wird an ihrer Forderung erkannt, ein Versuch an allem */
export const kennungVon = (e) => `${e.art}:${summe53(e.art === 'versuch' ? JSON.stringify([e.von, e.weg, e.nach, e.erwartet ?? null]) : e.art === 'frage' ? JSON.stringify([e.von, e.nach]) : kern(e)).slice(0, 10)}`;
export const verweis = (e) => `${e.id}@${e.v}`;
const teil = (s) => { const i = String(s).lastIndexOf('@'); return i < 0 ? [String(s), 0] : [s.slice(0, i), Number(s.slice(i + 1))]; };

export class Bibliothek {
  /** @param {object} o { ablage: { lies(): Promise<string>, haenge(zeile), ersetze(text) } | null, hoechst: Einträge } */
  constructor({ ablage = null, hoechst = 4000 } = {}) { this.ablage = ablage; this.hoechst = hoechst; this.E = new Map(); this.alt = new Map(); this.nr = 0; this.kaputt = 0; this.protokoll = []; this.warte = Promise.resolve(); this.offen = []; this.schreibt = true; }

  // ────────────────────────────────────────────────────────────────────────── Tagebuch ──
  static zeile(x) { const s = JSON.stringify(x); return `${summe53(s)} ${s}\n`; }
  /** Liest das Tagebuch Zeile für Zeile; an der ersten beschädigten Zeile am Ende ist Schluss, davor gilt alles */
  async oeffne() { const t = this.ablage ? await this.ablage.lies() : ''; this.spiele(t || ''); return this; }
  spiele(text) { this.schreibt = false; const L = text.split('\n'); for (let i = 0; i < L.length; i++) { const z = L[i]; if (!z) continue; const j = z.indexOf(' '), s = z.slice(j + 1); if (j < 0 || summe53(s) !== z.slice(0, j)) { this.kaputt++; continue; } let x; try { x = JSON.parse(s); } catch { this.kaputt++; continue; } this.nr = Math.max(this.nr, x.nr); this._tu(x); } this.schreibt = true; }
  _schreibe(x) { x.nr = ++this.nr; this._tu(x); if (this.ablage && this.schreibt) { this.offen.push(Bibliothek.zeile(x)); if (this.offen.length === 1) this.warte = this.warte.then(() => { const z = this.offen.join(''); this.offen = []; return this.ablage.haenge(z); }).catch(() => { this.kaputt++; }); } return x; } // Was während einer Buchung dazukommt, geht mit der nächsten zusammen: Safari braucht je Buchung ein ganzes Bild lang
  _tu(x) {
    if (x.tu === 'lege') { const e = x.e, da = this.E.get(e.id); if (da && da.v !== e.v) this._merkeAlt(da); this.E.set(e.id, e); } else if (x.tu === 'aendere') { const e = this.E.get(x.id); if (e) Object.assign(e, x.p); } else if (x.tu === 'stand') { const e = this.E.get(x.id); if (e) { e.stand[x.gebiet] = x.stand; if (x.grund) e.grund[x.gebiet] = x.grund; else delete e.grund[x.gebiet]; } } else if (x.tu === 'zurueck') { const e = this._altHole(x.id, x.v); if (e) { this._merkeAlt(this.E.get(x.id)); this.E.set(x.id, { ...kopie(e), zurueckVon: x.von }); } } else if (x.tu === 'weg') { const e = this.E.get(x.id); if (e) { this._merkeAlt(e); this.E.delete(x.id); } } else if (x.tu === 'wieder') { const e = this._altHole(x.id, x.v); if (e) this.E.set(x.id, kopie(e)); }
  }
  _merkeAlt(e) { if (!e) return; if (!this.alt.has(e.id)) this.alt.set(e.id, new Map()); this.alt.get(e.id).set(e.v, kopie(e)); }
  _altHole(id, v) { return this.alt.get(id)?.get(v) || null; }

  // ───────────────────────────────────────────────────────────────────────────── Ablegen ──
  /**
   * Legt ein Band ab. Gibt es denselben Inhalt schon, kommt nur der Beleg dazu. fertig: false für Begonnenes (beende())
   * @returns {object} der Eintrag
   */
  lege(x, { fertig = true } = {}) {
    if (!ARTEN.includes(x.art)) throw new Error(`unbekannte Art ${x.art}`); const id = x.id || kennungVon(x), da = this.E.get(id); if (da && kern(da) === kern({ ...x, art: da.art })) { const neu = (x.belege || []).filter((q) => !da.belege.includes(q)); if (neu.length || (!da.fertig && fertig)) this._schreibe({ tu: 'aendere', id, p: { belege: [...da.belege, ...neu], fertig: da.fertig || fertig, ...(da.nach === null && x.nach !== undefined ? { nach: x.nach } : {}) } }); return this.E.get(id); }
    const v = da ? Math.max(da.v, ...(this.alt.get(id)?.keys() || [])) + 1 : 1; const e = { id, v, art: x.art, name: x.name || id.split(':')[1], von: kopie(x.von) ?? null, weg: kopie(x.weg) ?? null, nach: kopie(x.nach) ?? null, wann: kopie(x.wann) ?? null, aus: [...new Set(x.aus || [])], braucht: [...new Set(x.braucht || [])], belege: [...new Set(x.belege || [])], gegen: kopie(x.gegen) || [], kosten: kopie(x.kosten) || {}, stand: { ...(x.stand || {}) }, grund: { ...(x.grund || {}) }, fertig, ...(x.erwartet !== undefined ? { erwartet: x.erwartet } : {}), ...(x.zusatz ? { zusatz: kopie(x.zusatz) } : {}), ...(da ? { vorher: verweis(da) } : {}) };
    this._schreibe({ tu: 'lege', e }); if (this.E.size > this.hoechst) this.raeume(); return this.E.get(id);
  }
  /** Beginnt eine Arbeit und hält sie sofort fest. Stürzt das Gerät ab, steht sie als unvollständig da */
  beginne(x) { return this.lege({ ...x, nach: null }, { fertig: false }); }
  beende(id, p) { const e = this.E.get(id); if (!e) return null; this._schreibe({ tu: 'aendere', id, p: { ...kopie(p), fertig: true } }); return this.E.get(id); }
  /** Neue Fassung desselben Eintrags; der Grund steht dabei. Nachfolger müssen danach neu geprüft werden (betroffene) */
  verbessere(id, p, grund = '') { const da = this.E.get(id); if (!da) return null; const v = Math.max(da.v, ...(this.alt.get(id)?.keys() || [])) + 1; this._schreibe({ tu: 'lege', e: { ...kopie(da), ...kopie(p), id, v, vorher: verweis(da), grundDerFassung: grund, stand: p.stand ? { ...p.stand } : Object.fromEntries(Object.keys(da.stand).map((g) => [g, 'experimentell'])), grund: {} } }); return this.E.get(id); }
  setzeStand(id, gebiet, stand, grund = '') { if (!STAENDE.includes(stand) || !this.E.has(id)) return false; this._schreibe({ tu: 'stand', id, gebiet, stand, grund }); return true; }
  /** Ein Gegenbeispiel bleibt für immer, auch wenn sonst verdichtet wird */
  widerspricht(id, fall) { const e = this.E.get(id); if (e) this._schreibe({ tu: 'aendere', id, p: { gegen: [...e.gegen, kopie(fall)].slice(-24) } }); }

  // ─────────────────────────────────────────────────────────────────────── Holen und Suchen ──
  /** Ein Eintrag; mit „kennung@3“ genau diese Fassung */
  hole(ref) { const [id, v] = teil(ref), e = this.E.get(id); if (!v) return e || null; return e?.v === v ? e : this._altHole(id, v); }
  /** Was im Betrieb gelten darf */
  gilt(id, gebiet) { return this.E.get(id)?.stand[gebiet] === 'erprobt'; }
  liste(f = () => true) { return [...this.E.values()].filter(f); }
  /**
   * Eine Suche über alles, auch über fremde Speicher (quellen: () → Einträge in derselben Form, z. B. Baupläne des Erfinders).
   * frage: { art, wirkung: (eintrag) → Zahl (größer ist besser, 0: passt nicht), hoechst, gebiet, auchVerworfen }
   */
  suche({ art = null, wirkung, hoechst = 5, quellen = [], auchVerworfen = false, gebiet = null, wozu = '' } = {}) {
    let gesehen = 0; const T = []; for (const L of [this.E.values(), ...quellen.map((q) => q())]) for (const e of L) { if (art && ![].concat(art).includes(e.art)) continue; if (!e.fertig && e.fertig !== undefined && e.art !== 'frage') continue; if (!auchVerworfen && gebiet && e.stand?.[gebiet] === 'verworfen') continue; gesehen++; const w = wirkung ? wirkung(e) : 1; if (w > 0) T.push({ e, w }); } T.sort((a, b) => b.w - a.w || (b.e.belege?.length || 0) - (a.e.belege?.length || 0)); const L = T.slice(0, hoechst); this.protokoll.push({ wozu, art, gesehen, treffer: L.map((x) => `${x.e.id}@${x.e.v || 1}`) }); if (this.protokoll.length > 400) this.protokoll.shift(); return L.map((x) => x.e);
  }
  /** Wer baut darauf auf, unmittelbar oder über andere? */
  nachfolger(id) { const S = new Set(), geh = (i) => { for (const e of this.E.values()) if (!S.has(e.id) && [...e.braucht, ...(e.art === 'werk' ? e.aus : [])].some((r) => teil(r)[0] === i)) { S.add(e.id); geh(e.id); } }; geh(id); return [...S]; }
  /** Nach einer Änderung neu zu prüfen: die Nachfolger, die eine ältere Fassung nennen */
  betroffene(id) { const e = this.E.get(id); return this.nachfolger(id).filter((i) => this.E.get(i).braucht.some((r) => teil(r)[0] === id && teil(r)[1] !== e?.v)); }
  /** Der Weg vom ersten Versuch bis hierher */
  abstammung(ref, tief = 0, da = new Set()) { const e = this.hole(ref); if (!e || tief > 12 || da.has(e.id)) return []; da.add(e.id); return [{ tiefe: tief, id: e.id, v: e.v, art: e.art, name: e.name }, ...[...e.aus, ...e.braucht].flatMap((r) => this.abstammung(r, tief + 1, da))]; }

  // ──────────────────────────────────────────────────────────────── Zurück, Löschen, Aufräumen ──
  /** Nimmt die letzte Fassung zurück. @returns der Eintrag in der früheren Fassung oder null, wenn es keine gibt */
  zurueck(id, v = null) { const e = this.E.get(id), z = v ?? (e?.vorher ? teil(e.vorher)[1] : null); if (!e || !z || !this._altHole(id, z)) return null; this._schreibe({ tu: 'zurueck', id, v: z, von: e.v }); return this.E.get(id); }
  /** Löscht nur, was niemand braucht. @returns {string[]} leer: gelöscht; sonst, wer es noch braucht */
  loesche(id) { if (!this.E.has(id)) return []; const N = this.nachfolger(id); if (N.length) return N; this._schreibe({ tu: 'weg', id }); return []; }
  holeZurueck(id, v) { if (this.E.has(id) || !this._altHole(id, v)) return null; this._schreibe({ tu: 'wieder', id, v }); return this.E.get(id); }
  /** Platz schaffen: zuerst alte Versuche ohne Gegenbeispiel und ohne Nachfolger. Bausteine, Gegenbeispiele und Offenes bleiben */
  raeume(auf = Math.floor(this.hoechst * 0.9)) { const L = this.liste((e) => e.art === 'versuch' && e.fertig && !e.gegen.length && !e.wichtig), braucht = new Set(this.liste().flatMap((e) => [...e.aus, ...e.braucht].map((r) => teil(r)[0]))); let n = 0; for (const e of L) { if (this.E.size <= auf) break; if (braucht.has(e.id)) continue; this._schreibe({ tu: 'weg', id: e.id }); this.alt.delete(e.id); n++; } return n; }
  /** Schreibt das Tagebuch neu: alle gültigen Einträge und ihre früheren Fassungen, ohne Umwege */
  text() { const Z = []; let nr = 0; for (const e of this.E.values()) { for (const a of [...(this.alt.get(e.id)?.values() || [])].filter((a) => a.v < e.v).sort((p, q) => p.v - q.v)) Z.push(Bibliothek.zeile({ tu: 'lege', e: a, nr: ++nr })); Z.push(Bibliothek.zeile({ tu: 'lege', e, nr: ++nr })); } return Z.join(''); }
  async verdichte() { await this.warte; if (this.ablage) await this.ablage.ersetze(this.text()); }

  // ─────────────────────────────────────────────────────────────────── Für die nächste Version ──
  exportiere(kopf = {}) { const t = this.text(); return `GENESIS-BIBLIOTHEK 1 ${JSON.stringify({ ...kopf, eintraege: this.E.size, summe: summe53(t) })}\n${t}`; }
  /**
   * Nimmt eine Ausfuhr an, nachdem sie geprüft ist: Kopf, Prüfsumme, jede Zeile, und je Eintrag pruefe(e) → true oder ein Grund. Was es schon
   * gibt, bleibt; was anders ist, kommt als eigene Fassung dazu. Aus fremder Hand gilt alles als experimentell, bis es hier geprüft ist; vertraut ist nur,
   * was mit dem Programm ausgeliefert wird
   * @returns {{ ok, grund?, neu, bekannt, abgelehnt: [[id, Grund]] }}
   */
  importiere(text, pruefe = () => true, { vertraut = false } = {}) {
    const i = text.indexOf('\n'), m = /^GENESIS-BIBLIOTHEK (\d+) (\{.*\})$/.exec(text.slice(0, i)); if (!m) return { ok: false, grund: 'fremd', neu: 0, bekannt: 0, abgelehnt: [] }; if (Number(m[1]) > 1) return { ok: false, grund: 'neuer', neu: 0, bekannt: 0, abgelehnt: [] }; let k; try { k = JSON.parse(m[2]); } catch { return { ok: false, grund: 'kaputt', neu: 0, bekannt: 0, abgelehnt: [] }; } const t = text.slice(i + 1); if (summe53(t) !== k.summe) return { ok: false, grund: 'kaputt', neu: 0, bekannt: 0, abgelehnt: [] };
    const B = new Bibliothek(); B.spiele(t); if (B.kaputt) return { ok: false, grund: 'kaputt', neu: 0, bekannt: 0, abgelehnt: [] }; const o = { ok: true, neu: 0, bekannt: 0, abgelehnt: [] }, offen = [...B.E.values()], fertig = new Set(); let weiter = true;
    while (weiter) { weiter = false; for (const e of offen) { if (fertig.has(e.id) || e.braucht.some((r) => B.E.has(teil(r)[0]) && !fertig.has(teil(r)[0]))) continue; fertig.add(e.id); weiter = true; const da = this.E.get(e.id); if (da && kern(da) === kern(e)) { o.bekannt++; const neu = e.belege.filter((q) => !da.belege.includes(q)); if (neu.length) this._schreibe({ tu: 'aendere', id: e.id, p: { belege: [...da.belege, ...neu] } }); continue; } const g = pruefe(e, this); if (g !== true) { o.abgelehnt.push([e.id, String(g)]); continue; } for (const a of B.alt.get(e.id)?.values() || []) if (a.v < e.v) this._merkeAlt(a); this._schreibe({ tu: 'lege', e: { ...kopie(e), v: da ? Math.max(da.v, e.v) + 1 : e.v, ...(vertraut ? {} : { stand: Object.fromEntries(Object.entries(e.stand).map(([g, s]) => [g, s === 'verworfen' ? s : 'experimentell'])) }) } }); o.neu++; } } return o;
  }
  zahlen() { const Z = {}; for (const e of this.E.values()) Z[e.art] = (Z[e.art] || 0) + 1; return { eintraege: this.E.size, arten: Z, unvollstaendig: this.liste((e) => !e.fertig).length, fassungen: [...this.alt.values()].reduce((s, m) => s + m.size, 0), kaputt: this.kaputt }; }
}
