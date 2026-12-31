// Was von einer Zeitreise bleibt: eine Datei, die jeder nachrechnen kann, und ein Merkbuch, das einen Widerruf nie vergisst.
// Eingespielt werden nur Daten. Eine Welt aus einer Datei läuft in der kleinen Sprache aus welt13.js; fremder Programmtext wird nicht ausgeführt, er hat hier gar keinen Platz.
import { summeHex } from '../pruefsumme.js';
import { ersterUnterschied, pruefe } from './welt13.js';
import { liesDatum } from './bruch.js';
export const ART = 'gtime', FORM = 1, MITBRINGSEL = { frage: 'Eine Frage', gegenbeispiel: 'Ein Gegenbeispiel', regel: 'Eine kleine Regel', werkzeug: 'Ein ganzes Werkzeug' };
/** Immer dieselbe Reihenfolge der Felder, damit dieselbe Reise dieselbe Prüfsumme hat */
const fest = (x) => (Array.isArray(x) ? x.map(fest) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, fest(x[k])])) : typeof x === 'bigint' ? String(x) : x);
const PFLICHT = ['kennung', 'erstellt', 'ereignis', 'stichtag', 'massstab', 'annahmen', 'quellen', 'geltung', 'fassung', 'welten', 'fund', 'gegenfall', 'kosten', 'erlaubt', 'widerruf', 'mitgebracht'];
export const kern = (r) => { const { summe, ...o } = r; return JSON.stringify(fest(o)); };
/** Eine Reise festhalten. Die Kennung folgt aus dem Inhalt: Ein anderer Inhalt kann nie denselben Schlüssel tragen */
export async function schreibe(o) { const r = fest({ art: ART, form: FORM, vorgaenger: [], uebernahme: null, abhaengig: [], belege: [], widerruf: { widerrufen: false }, ...o }); delete r.kennung; r.kennung = (await summeHex(JSON.stringify(fest({ e: r.ereignis, w: r.welten, f: r.fund, m: r.mitgebracht, v: r.vorgaenger, z: r.erstellt })))).slice(0, 20); r.summe = await summeHex(kern(r)); return r; }
/** Ältere Dateien (das Beispiel aus dem Auftrag hatte noch keine Welten) werden gelesen, aber nie stillschweigend aufgewertet */
export function wandle(o) { if (o?.art === ART && o.form === FORM) return o; if (o && (o.schema_version || o.schema || o.start_date || o.capsule)) return { alt: true, o }; return null; }
/** Prüfen heißt nachrechnen: Prüfsumme, Vollständigkeit, erlaubte Befehle, und dann der Fund selbst */
export async function lies(text) {
  let o; try { o = typeof text === 'string' ? JSON.parse(text) : text; } catch { throw new Error('Das ist keine lesbare Datei.'); } const w = wandle(o); if (!w) throw new Error(o?.art === ART ? `Diese Fassung (${o.form}) kenne ich noch nicht.` : 'Das ist keine Zeitreise-Datei.'); if (w.alt) throw new Error('Diese Datei hat ein älteres Format ohne Welten. Ich kann sie anzeigen, aber nichts daraus übernehmen.');
  for (const k of PFLICHT) if (o[k] === undefined || o[k] === null) throw new Error(`In der Datei fehlt: ${k}.`); if ((await summeHex(kern(o))) !== o.summe) throw new Error('Die Datei ist beschädigt. Es wurde nichts übernommen.'); for (const W of Object.values(o.welten)) pruefe(W); if (!liesDatum(o.ereignis.datum)) throw new Error('Das Datum in der Datei gibt es nicht.'); return o;
}
/** Die eigene Gegenprobe vor dem ersten Einsatz: Stimmt der behauptete erste Unterschied? */
export function rechneNach(r) { const [a, b] = r.fund.zwischen, u = ersterUnterschied(r.welten[a], r.welten[b], BigInt(r.fund.ende)); const t = u.t === undefined ? null : String(u.t); return { stimmt: t === (r.fund.t ?? null) && (u.von === undefined || String(u.von) === String(r.fund.von)), gefunden: u }; }
/**
 * Das Merkbuch: Welches mitgebrachte Werkzeug gilt? Jede Meldung trägt eine Fassung. Doppelte Meldungen ändern nichts, ältere auch nicht, und ein Widerruf bleibt, bis eine neuere, neu geprüfte Fassung kommt
 */
export class Merkbuch {
  constructor(o = null) { this.L = new Map(o?.L || []); this.buch = o?.buch || []; }
  /** m: { id, fassung, tut: 'gilt'|'widerruf', geprueft?, abhaengig? } @returns was geschah */
  nimm(m, jetzt = Date.now()) {
    if (!m || typeof m.id !== 'string' || !Number.isInteger(m.fassung) || m.fassung < 1 || !['gilt', 'widerruf'].includes(m.tut)) return this._sag(m, 'abgelehnt: unvollständig', jetzt); const da = this.L.get(m.id);
    if (da && m.fassung < da.fassung) return this._sag(m, 'zu alt, ändert nichts', jetzt); if (da && m.fassung === da.fassung) { if (da.tut === m.tut) return this._sag(m, 'schon bekannt', jetzt); if (da.tut === 'widerruf') return this._sag(m, 'widerrufen, bleibt gesperrt', jetzt); }
    if (m.tut === 'gilt') { if (!m.geprueft) return this._sag(m, 'abgelehnt: ohne eigene Gegenprobe', jetzt); for (const a of m.abhaengig || []) if (this.L.get(a)?.tut !== 'gilt') return this._sag(m, `abgelehnt: ${a} gilt nicht`, jetzt); }
    this.L.set(m.id, { fassung: m.fassung, tut: m.tut, abhaengig: m.abhaengig || da?.abhaengig || [], am: jetzt }); const mit = []; if (m.tut === 'widerruf') { let neu = true; while (neu) { neu = false; for (const [k, x] of this.L) if (x.tut === 'gilt' && x.abhaengig.some((a) => this.L.get(a)?.tut === 'widerruf')) { x.tut = 'widerruf'; x.wegen = m.id; mit.push(k); neu = true; } } } return this._sag(m, m.tut === 'gilt' ? 'gilt' : `widerrufen${mit.length ? `, mit ihm ${mit.join(', ')}` : ''}`, jetzt);
  }
  _sag(m, was, am) { this.buch.push({ id: m?.id, fassung: m?.fassung, tut: m?.tut, was, am }); if (this.buch.length > 300) this.buch.shift(); return was; }
  gilt(id) { return this.L.get(id)?.tut === 'gilt'; }
  toJSON() { return { L: [...this.L], buch: this.buch }; }
}
/** Der verständliche Bericht zur Datei */
export function bericht(r) { const Z = [`Zeitreise ${r.kennung}`, '', `Ereignis: ${r.ereignis.text || r.ereignis.datum}`, `Wissensstand der Reise: ${r.stichtag.text || r.stichtag.datum}`, `Wirklich übernommen: ${r.uebernahme ? `${r.uebernahme.datum}, ${r.uebernahme.wo}` : 'noch nicht'}`, `Maßstab: ein Schritt ist ein ${r.massstab.schritt}`, '', 'Annahmen', ...r.annahmen.map((a) => `- ${a}`), '', 'Fund', r.fund.text, '', 'Gegenfall', r.gegenfall.text, '', `Mitgebracht (${MITBRINGSEL[r.mitgebracht.art]})`, r.mitgebracht.text, '', `Gilt für: ${r.geltung}`, `Gerechnet: ${r.kosten.gerechnet} Schritte, genau übersprungen: ${r.kosten.uebersprungen}, geschätzt: ${r.kosten.geschaetzt}`, `Widerrufen: ${r.widerruf.widerrufen ? `ja, ${r.widerruf.grund || ''}` : 'nein'}`, '', 'Eine Simulation sagt nicht, wie wahrscheinlich diese Zukunft ist. Sie zeigt, was aus den genannten Annahmen folgt.', `Prüfsumme: ${r.summe}`]; return Z.join('\n'); }
