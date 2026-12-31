// Die gemeinsame Tafel: Was die Nachtschicht oder eine Zeitreise bestätigt hat, steht hier, und die ganze App liest davon. Spielwelt, Stimmen, Film, Bewohner, Simulation und „Zeig es mir“ holen sich ihren Eintrag selbst.
// Auf die Tafel kommt nur, was eine unabhängige Prüfung bestanden hat. Jeder Eintrag hat eine Fassung, seinen Beleg und einen Schalter. Ein Widerruf bleibt, bis eine neuere, neu geprüfte Fassung kommt; ein von dir ausgeschalteter Eintrag bleibt aus, bis du ihn wieder einschaltest.
import { lies, schreibe } from './lager.js';
import { Merkbuch } from '../../../kern/dreizehn/reise.js';
const ORT = 'tafel';
export const NAMEN = { musikplatz: ['Musik unter Sprache', 'überall, wo jemand spricht, und im Filmton'], blick: ['Blickkontakt', 'bei den Bewohnern in GENESIS’ Welt'], kuehlung: ['Kühllager', 'in der Lagersimulation von „Zeig es mir“'], schloesser: ['Neue Schlösser', 'an schlafenden Orten der Spielwelt'], formen: ['Schneller verstehen', 'beim Lernen in „Zeig es mir“, in allen fünf Bereichen'], zeitplan: ['Rest mitnehmen', 'bei Licht und Horn am Leuchtturm'] };
class Tafel {
  constructor() { this.E = {}; this.M = new Merkbuch(); this.hoerer = new Set(); this.da = null; }
  lade() { return (this.da ||= lies(ORT).then((s) => { if (s?.v === 1) { this.E = s.E || {}; this.M = new Merkbuch(s.M); } return this; }).catch(() => this)); }
  hoere(f) { this.hoerer.add(f); return () => this.hoerer.delete(f); }
  async _sichere() { await schreibe(ORT, { v: 1, E: this.E, M: this.M.toJSON() }); for (const f of this.hoerer) try { f(this); } catch (e) { console.info('[tafel]', e?.message || e); } }
  /** Einen bestätigten Fund anschreiben. e: { fassung, inhalt, beleg, von } @returns was geschah */
  async nimm(id, e) { await this.lade(); const was = this.M.nimm({ id, fassung: e.fassung, tut: 'gilt', geprueft: !!e.beleg }); if (was === 'gilt') { const alt = this.E[id]; this.E[id] = { fassung: e.fassung, inhalt: e.inhalt, beleg: e.beleg, von: e.von || '', am: Date.now(), aus: alt?.aus || false, vorher: alt ? { fassung: alt.fassung, inhalt: alt.inhalt, beleg: alt.beleg } : null }; await this._sichere(); } return was; }
  async widerrufe(id, grund = '') { await this.lade(); const e = this.E[id]; if (!e) return null; const was = this.M.nimm({ id, fassung: e.fassung, tut: 'widerruf' }); e.widerrufen = grund || 'von dir'; await this._sichere(); return was; }
  /** Aus und an nach deinem Wunsch. Überlebt neue Fassungen */
  async stelle(id, an) { await this.lade(); if (this.E[id]) { this.E[id].aus = !an; await this._sichere(); } }
  /** Der Inhalt, wenn der Eintrag gilt und eingeschaltet ist. Sonst null: dann bleibt alles, wie es ohne ihn war */
  gilt(id) { const e = this.E[id]; return e && !e.aus && this.M.gilt(id) ? e.inhalt : null; }
  get liste() { return Object.entries(this.E).map(([id, e]) => ({ id, ...e, gilt: this.M.gilt(id) })); }
  alles() { return { v: 1, E: this.E, M: this.M.toJSON() }; }
  /** Eine Tafel aus einer Sicherung: Jeder Eintrag nimmt denselben Weg wie ein neuer Fund. Älteres ändert nichts, Widerrufe bleiben */
  async spieleEin(o) { await this.lade(); if (o?.v !== 1) return 0; let n = 0; for (const [id, x] of o.M?.L || []) if (x.tut === 'widerruf') { const was = this.M.nimm({ id, fassung: x.fassung, tut: 'widerruf' }); if (/^widerrufen/.test(was)) n++; } for (const [id, e] of Object.entries(o.E || {})) if (NAMEN[id] && e?.inhalt) { const was = await this.nimm(id, e); if (was === 'gilt') n++; if (e.aus && (was === 'gilt' || (was === 'schon bekannt' && this.E[id]?.fassung === e.fassung))) this.E[id].aus = true; } await this._sichere(); return n; }
}
let T = null; export const tafel = () => (T ||= new Tafel());
