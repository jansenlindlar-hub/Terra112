// Die Verbindung zum Auftragsarbeiter: starten, fragen, beaufsichtigen, sichern. Der Wissensstand wird nach jedem Schritt gespeichert; davor bleibt immer die letzte gültige Fassung liegen.
import { lies, schreibe } from '../lager.js';
import { summeHex } from '../../../../kern/pruefsumme.js';
const ORT = new URL('../../../../../packs/lex/', import.meta.url), TEILE = ['begriffe', 'lex-de', 'lex-en', 'lex-zh'], KURZ = { begriffe: 'begriffe', 'lex-de': 'de', 'lex-en': 'en', 'lex-zh': 'zh' };
let paket = null; const beiGelegenheit = new Map(), falls = async (n) => { if (!beiGelegenheit.has(n)) try { const r = await fetch(new URL(n, ORT)); beiGelegenheit.set(n, r.ok ? await r.json() : null); } catch { beiGelegenheit.set(n, null); } return beiGelegenheit.get(n); }; /* schule.json: mitgelieferter Wissensstand · tafel8.json: geprüfte Regeln, Bauerfahrung und gelernte Wahl. Fehlen sie, geht es ohne */
export const quellen = async () => (await fetch(new URL('quellen.json', ORT))).json();
export const kennung = summeHex;
/** Liest den gespeicherten Wissensstand; ist die jüngste Fassung beschädigt, gilt die davor */
export async function wissen() { for (const k of ['kopf', 'kopf-davor']) { const s = await lies(k).catch(() => null); if (s?.text && (await kennung(s.text)) === s.kennung) return { zustand: JSON.parse(s.text), zeit: s.zeit, notfall: k !== 'kopf' }; } return { zustand: null, zeit: null, notfall: false }; }
export async function sichere(zustand) { const text = JSON.stringify(zustand), alt = await lies('kopf').catch(() => null); if (alt?.text === text) return; if (alt?.text && (await kennung(alt.text)) === alt.kennung) await schreibe('kopf-davor', alt); await schreibe('kopf', { text, kennung: await kennung(text), zeit: Date.now() }); }
export class Stelle {
  constructor({ geduld = 40000 } = {}) { this.geduld = geduld; this.nr = 0; this.offen = new Map(); this.arbeiter = null; this.info = null; }
  /** Startet genau einmal; wer währenddessen fragt, wartet auf denselben Start */
  start() { return (this.anlauf ||= this._starte().catch((e) => { this.anlauf = null; throw e; })); }
  async _starte() {
    paket ||= Object.fromEntries(await Promise.all(TEILE.map(async (t) => { const r = await fetch(new URL(`${t}.json`, ORT)); if (!r.ok) throw new Error(`Das Wörterbuch ${t} fehlt auf dem Gerät`); return [KURZ[t], await r.json()]; })));
    const a = this.arbeiter = new Worker(new URL('./arbeiter.js', import.meta.url), { type: 'module', name: 'terra-auftrag' }); await new Promise((ja, nein) => { a.onmessage = ({ data: d }) => d.bereit && ja(); a.onerror = (e) => nein(new Error(e.message || 'Der Arbeiter startet nicht')); });
    a.onmessage = ({ data: d }) => { const o = this.offen.get(d.nr); if (!o) return; this.offen.delete(d.nr); clearTimeout(o.uhr); d.fehler ? o.nein(new Error(d.fehler)) : o.ja(d.aus); }; a.onerror = (e) => { this.schliesse(e.message || 'Der Arbeiter ist ausgefallen'); };
    const w = await wissen(); this.info = { ...(await this._frage({ art: 'start', paket, zustand: w.zustand, basis: w.zustand?.v === 8 ? null : await falls('schule.json'), tafel: await falls('tafel8.json') })), gesichert: w.zeit, notfall: w.notfall }; if (this.info.umgestellt && w.zustand) { await schreibe('kopf-fassung6', { text: JSON.stringify(w.zustand), zeit: Date.now() }); await sichere(this.info.zustand); } return this.info;
  }
  schliesse(grund = 'Abgebrochen') { this.arbeiter?.terminate(); this.arbeiter = null; this.anlauf = null; for (const o of this.offen.values()) { clearTimeout(o.uhr); o.nein(new Error(grund)); } this.offen.clear(); }
  _frage(d) { const nr = ++this.nr; return new Promise((ja, nein) => { const uhr = setTimeout(() => { this.offen.delete(nr); this.schliesse(); nein(new Error('Das dauert zu lange. Der Arbeiter wurde beendet, der letzte gesicherte Stand bleibt.')); }, this.geduld); this.offen.set(nr, { ja, nein, uhr }); this.arbeiter.postMessage({ ...d, nr }); }); }
  /** Ein Schritt im Arbeiter. Liefert er einen neuen Wissensstand, ist der gespeichert, bevor es weitergeht */
  async tu(art, d = {}) { await this.start(); const a = await this._frage({ ...d, art }); if (a?.zustand) { await sichere(a.zustand); this.info = { ...this.info, zustand: a.zustand, gesichert: Date.now() }; } return a; }
}
