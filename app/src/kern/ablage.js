// Wohin die Bibliothek schreibt. Im Arbeitsspeicher, im Browser oder (tools/kern/datei.mjs) in eine Datei: immer dieselben drei Handgriffe.

export class Speicher { constructor(t = '') { this.t = t; } async lies() { return this.t; } async haenge(z) { this.t += z; } async ersetze(t) { this.t = t; } }

/** Im Browser: ein eigenes Fach neben den Spielständen, die davon unberührt bleiben. Jede Zeile ist eine eigene Buchung */
export class Browserablage {
  constructor(name = 'terra.kern') { this.name = name; this.nr = 0; }
  _db() { return (this.db ||= new Promise((ja, nein) => { const r = indexedDB.open(this.name, 1); r.onupgradeneeded = () => r.result.createObjectStore('zeilen'); r.onsuccess = () => ja(r.result); r.onerror = () => nein(r.error); })); }
  async _tu(art, f) { const d = await this._db(); return new Promise((ja, nein) => { const t = d.transaction('zeilen', art), s = t.objectStore('zeilen'), q = f(s); t.oncomplete = () => ja(q?.result); t.onerror = t.onabort = () => nein(t.error); }); }
  async lies() { const L = await this._tu('readonly', (s) => s.getAll()), K = await this._tu('readonly', (s) => s.getAllKeys()); this.nr = K.length ? K[K.length - 1] : 0; return L.join(''); }
  async haenge(z) { await this._tu('readwrite', (s) => s.put(z, ++this.nr)); }
  async ersetze(t) { const Z = t.split('\n').filter(Boolean).map((z) => `${z}\n`); await this._tu('readwrite', (s) => { s.clear(); Z.forEach((z, i) => s.put(z, i + 1)); }); this.nr = Z.length; }
}
