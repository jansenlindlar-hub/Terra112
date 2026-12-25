// Lokaler Speicher (IndexedDB) für alles Persönliche: Einstellungen, Tagebuch,
// Spuren, Lichter. Die Schnittstelle ist bewusst winzig (get/set/del/keys),
// damit später ein Sync-Adapter (Cloud, Peer-to-Peer) dieselbe Form haben kann.
// Fällt IndexedDB aus (privater Modus, eingebettete Vorschau), läuft alles im
// Arbeitsspeicher weiter – die App bleibt benutzbar, nur ohne Erinnerung.

const DB_NAME = 'terra';
const STORE = 'kv';

export class Store {
  constructor() {
    this._db = null;
    this._mem = new Map();
    this.persistent = false;
  }

  static async open() {
    const s = new Store();
    try {
      s._db = await new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
        req.onblocked = () => reject(new Error('blocked'));
        setTimeout(() => reject(new Error('timeout')), 2500);
      });
      s.persistent = true;
    } catch (err) {
      console.info('[terra] Kein dauerhafter Speicher verfügbar – arbeite im Arbeitsspeicher.', err?.message || err);
    }
    return s;
  }

  _tx(mode) { return this._db.transaction(STORE, mode).objectStore(STORE); }

  async get(key, fallback = null) {
    if (!this._db) return this._mem.has(key) ? structuredClone(this._mem.get(key)) : fallback;
    try {
      const v = await new Promise((resolve, reject) => {
        const r = this._tx('readonly').get(key);
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      return v === undefined ? fallback : v;
    } catch { return fallback; }
  }

  async set(key, value) {
    if (this.zu) return;                                          // eine Sicherung wird eingespielt (bibliothek/sicherung.js): Bis zum Neuladen schreibt niemand darüber
    value = globalThis.__umbau?.huete(key, value) ?? value;   // läuft ein Umbau, prüft der Startcode, dass nichts Persönliches verschwindet (boot.js)
    if (!this._db) { this._mem.set(key, structuredClone(value)); return; }
    try {
      await new Promise((resolve, reject) => {
        const r = this._tx('readwrite').put(value, key);
        r.onsuccess = () => resolve();
        r.onerror = () => reject(r.error);
      });
    } catch (err) { console.warn('[terra] Speichern fehlgeschlagen', key, err); }
  }

  async del(key) {
    if (this.zu) return;
    if (!this._db) { this._mem.delete(key); return; }
    try {
      await new Promise((resolve, reject) => {
        const r = this._tx('readwrite').delete(key);
        r.onsuccess = () => resolve();
        r.onerror = () => reject(r.error);
      });
    } catch { /* nichts zu löschen */ }
  }

  async keys(prefix = '') {
    if (!this._db) return [...this._mem.keys()].filter((k) => k.startsWith(prefix));
    try {
      const all = await new Promise((resolve, reject) => {
        const r = this._tx('readonly').getAllKeys();
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      return all.filter((k) => typeof k === 'string' && k.startsWith(prefix));
    } catch { return []; }
  }
}
