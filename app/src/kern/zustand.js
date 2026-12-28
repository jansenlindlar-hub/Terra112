// Eine einzige Datei, aus der alles wiederkommt.
//
// Aufbau   GENESIS-STAND 2 {nr, teile: [Name, Länge, Prüfsumme] …}
//          dann die Teile hintereinander: die Bibliothek im bisherigen Format und der laufende Stand als Daten
// Laden    Kopf lesen, jede Länge und jede Prüfsumme nachrechnen. Stimmt eine nicht, gilt die ganze Datei nicht
// Schreiben  Es gibt zwei Fächer. Geschrieben wird immer in das ältere; das jüngere bleibt unberührt, bis das neue vollständig und nachgelesen ist. Bricht das
//          Schreiben ab oder ist kein Platz mehr, bleibt der letzte vollständige Stand der gültige
// Eine alte Bibliotheksdatei von GENESIS I wird ebenfalls angenommen; dann fehlt der laufende Stand, und das wird gemeldet.

import { summe53 } from './sprache.js';

const KOPF = 'GENESIS-STAND 2 ';
export function packe(nr, teile) { const N = Object.keys(teile), T = N.map((k) => (typeof teile[k] === 'string' ? teile[k] : JSON.stringify(teile[k]))); return `${KOPF}${JSON.stringify({ nr, teile: N.map((k, i) => [k, T[i].length, summe53(T[i])]) })}\n${T.join('')}`; }
/** @returns {{ nr, teile: { Name: Text } }|null} null: unvollständig oder verändert */
export function entpacke(text) {
  if (typeof text !== 'string' || !text.startsWith(KOPF)) return null; const j = text.indexOf('\n'); if (j < 0) return null; let k; try { k = JSON.parse(text.slice(KOPF.length, j)); } catch { return null; } if (!Array.isArray(k?.teile) || !Number.isInteger(k.nr)) return null; let p = j + 1; const O = {}; for (const [name, laenge, summe] of k.teile) { const s = text.slice(p, p + laenge); if (s.length !== laenge || summe53(s) !== summe) return null; O[name] = s; p += laenge; } return p === text.length ? { nr: k.nr, teile: O } : null;
}
/** Zwei Fächer. A, B: { lies(): Text|null, ersetze(Text) }, dieselben Handgriffe wie in ablage.js */
export class Doppelablage {
  constructor(a, b) { this.F = [a, b]; this.nr = 0; this.jung = -1; }
  async _sicht() { const L = []; for (const f of this.F) { let t = null; try { t = await f.lies(); } catch { /* ein unlesbares Fach zählt als leer */ } L.push(t ? entpacke(t) : null); } return L; }
  /** Der jüngste vollständige Stand. @returns {{ nr, teile, fach, anderes: 'vollständig'|'unvollständig' }|null} */
  async lies() { const L = await this._sicht(), i = L[0] && (!L[1] || L[0].nr > L[1].nr) ? 0 : L[1] ? 1 : -1; this.jung = i; this.nr = i < 0 ? 0 : L[i].nr; return i < 0 ? null : { ...L[i], fach: i, anderes: L[1 - i] ? 'vollständig' : 'unvollständig oder leer' }; }
  /** @returns {{ gut, nr, fehler }} gut nur, wenn das Geschriebene nachgelesen und vollständig ist */
  async schreib(teile) { if (this.jung < 0 && !this.nr) await this.lies(); const i = this.jung < 0 ? 0 : 1 - this.jung, nr = this.nr + 1, t = packe(nr, teile); try { await this.F[i].ersetze(t); const z = entpacke(await this.F[i].lies()); if (!z || z.nr !== nr) throw new Error('nicht vollständig angekommen'); } catch (e) { return { gut: false, nr: this.nr, fehler: String(e?.code || e?.message || e) }; } this.jung = i; this.nr = nr; return { gut: true, nr, laenge: t.length }; }
}
/** Im Browser: ein Fach ist ein Eintrag. Eine Buchung gelingt ganz oder gar nicht */
export class Browserfach {
  constructor(fach, name = 'terra.kern2') { this.fach = fach; this.name = name; }
  _db() { return (this.db ||= new Promise((ja, nein) => { const r = indexedDB.open(this.name, 1); r.onupgradeneeded = () => r.result.createObjectStore('stand'); r.onsuccess = () => ja(r.result); r.onerror = () => nein(r.error); })); }
  async _tu(art, f) { const d = await this._db(); return new Promise((ja, nein) => { const t = d.transaction('stand', art), q = f(t.objectStore('stand')); t.oncomplete = () => ja(q?.result ?? null); t.onerror = t.onabort = () => nein(t.error || new Error('abgebrochen')); }); }
  lies() { return this._tu('readonly', (s) => s.get(this.fach)); }
  ersetze(t) { return this._tu('readwrite', (s) => s.put(t, this.fach)); }
}
