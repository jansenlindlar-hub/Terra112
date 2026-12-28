// Wo ruhende Welten schlafen: ein eigenes Fach im Speicher des Browsers, neben den Spielständen und von ihnen getrennt. Dazu der Forschungsstand selbst.
// Ohne Speicher (privates Fenster) gilt alles nur bis zum Schließen.
export class Weltenlager {
  constructor(name = 'terra.welten') { this.name = name; }
  _db() { return (this.db ||= new Promise((ja, nein) => { const r = indexedDB.open(this.name, 1); r.onupgradeneeded = () => r.result.createObjectStore('fach'); r.onsuccess = () => ja(r.result); r.onerror = () => nein(r.error); })); }
  async _tu(art, f) { const d = await this._db(); return new Promise((ja, nein) => { const t = d.transaction('fach', art), q = f(t.objectStore('fach')); t.oncomplete = () => ja(q?.result); t.onerror = t.onabort = () => nein(t.error); }); }
  schreibe(k, t) { return this._tu('readwrite', (s) => s.put(t, k)); }
  lies(k) { return this._tu('readonly', (s) => s.get(k)); }
  loesche(k) { return this._tu('readwrite', (s) => s.delete(k)); }
  leere() { return this._tu('readwrite', (s) => s.clear()); }
}
