// Die Bibliothek: was GENESIS für immer behält.
//
// Die Sammlungen in der Werkstatt, in der Tiefe, im Atelier haben feste Größen; Neues verdrängt dort Altes. Hier verdrängt nichts
// etwas: Jedes Werk, jeder Ort, jedes Wesen und Kleid, jedes Stück Musik, jedes Haus der Tiefe, jede selbst geschriebene Funktion,
// jeder Bau und jedes Spiel kommt dazu und bleibt. Und es kann wiederkommen: Architekt, Atelier, Tiefe und Rat bekommen von Zeit
// zu Zeit eine Handvoll davon als Bausteine (evolve/erinnerung.js).
//
// Dies ist die Tür dazu für den Hauptfaden. Die Arbeit macht das Lager in einem eigenen Faden (faden.js, lager.js); gibt es keinen,
// arbeitet dasselbe hier. Der Rechenfaden, in dem GENESIS erfindet, kommt nicht an sie heran: Er schickt Funde und bittet um Proben,
// mehr nicht, und jede Probe wird beim Lesen neu geprüft.

import { Ruhe } from '../core/faeden.js';
import { KLEIN } from '../core/geraet.js';
import { kennung } from './arten.js';
import { Lager, TEILE, werkEintrag } from './lager.js';

export class Bibliothek {
  /** @param {object} o { idb, random, faden: () => Worker oder null (dann rechnet das Lager hier), lager: ein fertiges (Tests) } */
  constructor({ idb = globalThis.indexedDB, random = Math.random, faden, lager = null } = {}) {
    this.idb = idb; this.random = random; this.k = null; this.zahl = { orte: 0, werke: 0 }; this.bytes = 0; this.frei = 0; this.voll = false; this.hoert = new Set(); this.wartet = new Map(); this.nr = 0; this.w = null; this.hier = lager; this.offen = null;
    this._faden = faden !== undefined ? faden : !lager && typeof Worker !== 'undefined' && idb && idb === globalThis.indexedDB ? () => new Worker(new URL('./faden.js', import.meta.url), { type: 'module', name: 'bibliothek' }) : null; if (lager) lager.melde = (k) => this._neu(k);
    /* Auf Telefonen ruht der Faden, sobald nichts mehr offen ist. Geantwortet wird immer erst, wenn die Datenbank es hat; ohne Datenbank (privates Surfen) bleibt er, denn dann lebt die Sammlung nur in ihm */
    if (KLEIN) this._schlaf = new Ruhe(() => { if (!this.w || this.wartet.size || !this.k?.db) return; this.w.terminate(); this.w = null; }, 15e3);
  }
  _neu(k) { if (!k) return; this.k = k; this.zahl = { orte: k.arten.ort || 0, werke: k.arten.werk || 0 }; this.bytes = k.bytes; this.frei = k.frei; this.voll = k.voll; for (const fn of [...this.hoert]) { try { fn(k); } catch (e) { console.error('[genesis] Bibliothek', e); } } }
  /** fn(kurz) bei jeder Veränderung. @returns {() => void} abmelden */
  on(fn) { this.hoert.add(fn); return () => this.hoert.delete(fn); }

  // ── Der Weg zum Faden
  _lokal() { return (this.hier ||= new Lager({ idb: this.idb, random: this.random, melde: (k) => this._neu(k) })); }
  _starte() {
    if (this.hier || !this._faden) return null; if (this.w) return this.w; try { this.w = this._faden(); } catch { this._faden = null; return null; } let lebt = false; const w = this.w;
    const aus = () => { if (this.w !== w) return; try { this.w.terminate(); } catch { /* schon fort */ } this.w = null; this._faden = null; const L = [...this.wartet.values()]; this.wartet.clear(); for (const q of L) this._ruf(q.tu, q.a).then(q.ja, q.nein); };
    this.w.onmessage = ({ data: m }) => { lebt = true; if (m.neu) { this._neu(m.neu); return; } const q = this.wartet.get(m.id); if (!q) return; if (m.weit !== undefined) { q.weit?.(m.weit); return; } this.wartet.delete(m.id); if (!this.wartet.size) this._schlaf?.an(); if (m.f) q.nein(new Error(m.f)); else q.ja(m.w); }; this.w.onerror = (e) => { e.preventDefault?.(); if (!lebt) aus(); else console.info('[genesis] Bibliotheksfaden:', e.message); }; setTimeout(() => { if (!lebt) aus(); }, 15000)?.unref?.(); return this.w;
  }
  /** weit: (0…1) => void, für lange Arbeiten */
  _ruf(tu, a, weit = null) { this._schlaf?.halt(); const w = this._starte(); if (!w) return import('./dienst.js').then((m) => m.dienst(this._lokal(), tu, a, weit, this.idb)); return new Promise((ja, nein) => { const id = ++this.nr; this.wartet.set(id, { ja, nein, tu, a, weit }); w.postMessage({ id, tu, a }); }); }

  open() { return (this.offen ||= this._ruf('open', []).then((k) => { this._neu(k); return this; })); }
  /** Bittet das Gerät, diesen Speicher nicht aufzuräumen, wenn der Platz knapp wird */
  async dauerhaft() { try { const s = globalThis.navigator?.storage; return !!(s?.persist && ((await s.persisted?.()) || (await s.persist()))); } catch { return false; } }

  // ── Sammeln
  /**
   * Legt etwas dazu. x: { i: Kennung (fehlt sie, kommt sie aus dem Inhalt), n: Name oder { de, en }, v: von wem, e: Epoche, q: Güte 0…10, d: Inhalt }
   * oder eine Liste davon. Was es schon gibt, bleibt, wie es ist. @returns {Promise<number>} wie viele neu sind
   */
  dazu(art, x, o = {}) { const t = Date.now(), L = (Array.isArray(x) ? x : [x]).filter((e) => e?.d && typeof e.d === 'object').map((e) => ({ ...e, a: art, t: e.t ?? t, i: e.i ? String(e.i) : kennung(e.d) })); return L.length ? this._ruf('lege', [L, o]) : Promise.resolve(0); }
  async werke(L) { const t = Date.now(); L = (Array.isArray(L) ? L : []).slice(0, 64); const E = L.map((x) => werkEintrag(x, t)).filter(Boolean); if (!E.length) return 0; const n = await this._ruf('lege', [E, { ersetze: E.some((e) => e.n) ? 'name' : false }]); for (const x of L) if (x?.l && typeof x.h === 'string') await this.herz('werk', x.h, x.l); return n; }
  /** Ein neuer Ort in der Welt; weicht dafür einer (weg), bleibt er doch in der Bibliothek */
  ort(j) { if (!j || typeof j !== 'object') return Promise.resolve(false); const { weg, ...o } = j; return this._ruf('ort', [o, weg || null]); }
  /** Die Orte, die gerade in der Welt stehen */
  orte() { return this._ruf('welt', []).catch(() => []); }
  /** Eine Handvoll Werke für den Architekten, quer durch alle Bereiche und Zeiten, das Schönere öfter */
  async probe(n = 160) { return (await this._ruf('zufall', ['werk', n, TEILE])).map((e) => e.d); }

  // ── Lesen, für Menü und Archiv
  seite(art, o = {}) { return this._ruf('seite', [art, o]); }
  eintrag(art, i) { return this._ruf('hole', [art, i]); }
  nummer(k) { return this._ruf('nummer', [k]); }
  verwandte(art, i, n = 3) { return this._ruf('verwandte', [art, i, n]); }
  zufall(art, n, teile = null) { return this._ruf('zufall', [art, n, teile]); }
  auswahl(art, n = 400) { return this._ruf('auswahl', [art, n]); }
  herz(art, i, h) { return this._ruf('herz', [art, i, h]); }
  async stand() { const k = await this._ruf('stand', []); this._neu(k); return k; }

  // ── Kleinigkeiten unter eigenem Namen: was besucht wurde, das Gedächtnis des Komponisten …
  async hole(f, k, sonst = null) { try { return (await this._ruf('sonst', [k])) ?? sonst; } catch { return sonst; } }
  async lege(f, k, v) { try { return await this._ruf('sonst', [k, v]); } catch { return false; } }

  /** Nach dem Start, wenn Ruhe ist: Bestand früherer Fassungen übernehmen */
  async pflege() { await this.open(); return { orte: await this._ruf('nachtrag', []), werke: await this._ruf('uebernimm', []) }; }
  leer() { return this._ruf('leer', []); }

  // ── Sicherung (sicherung.js). weit(0…1) meldet, wie weit es ist
  sichere(kopf, weit) { return this._ruf('sichere', [kopf], weit); }
  pruefeDatei(datei, weit) { return this._ruf('pruefeDatei', [datei], weit); }
  stelleWieder(datei, weit) { return this._ruf('stelleWieder', [datei], weit); }
  zurueck() { return this._ruf('zurueck', []); }
  /** Gibt es einen Stand vor der letzten Wiederherstellung? { t } oder null */
  davor() { return this._ruf('davor', []).catch(() => null); }
}
