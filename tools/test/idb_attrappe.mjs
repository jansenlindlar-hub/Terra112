// Eine IndexedDB für Tests, ganz im Arbeitsspeicher: so viel davon, wie TERRA benutzt. Buchungen gelten ganz oder gar nicht, Werte
// werden beim Ablegen kopiert, und der Platz lässt sich begrenzen (platz: Bytes) – dann schlägt das Ablegen fehl wie auf einem vollen Gerät.

const groesse = (v) => (v instanceof Uint8Array ? v.byteLength : typeof v === 'string' ? v.length : ArrayBuffer.isView(v) ? v.byteLength : v && typeof v === 'object' ? Object.values(v).reduce((s, x) => s + groesse(x) + 8, 8) : 8);
const fehler = (name, text = name) => Object.assign(new Error(text), { name });

export class AttrappeIDB {
  constructor({ platz = Infinity } = {}) { this.D = new Map(); this.platz = platz; this.schreibt = 0; this.stirbNach = Infinity; }
  /** Alles, was drinsteht, als ein Text – zum Vergleichen von vorher und nachher */
  abbild(ohne = []) { const z = (k, v) => (ArrayBuffer.isView(v) ? [...v] : v); return JSON.stringify([...this.D].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([n, d]) => [n, [...d.F].map(([f, M]) => [f, [...M].filter(([k]) => !ohne.includes(`${f}/${k}`)).sort((a, b) => (a[0] < b[0] ? -1 : 1))])]), z); }
  get belegt() { let s = 0; for (const d of this.D.values()) for (const f of d.F.values()) for (const v of f.values()) s += groesse(v); return s; }
  open(name, v = 1) {
    const r = {}, ich = this; queueMicrotask(() => {
      let d = ich.D.get(name); const alt = d?.v || 0; if (v < alt) { r.error = fehler('VersionError'); r.onerror?.(); return; } if (!d) ich.D.set(name, (d = { v: 0, F: new Map(), offen: new Set() })); if (v > alt) { for (const o of d.offen) o.onversionchange?.(); d.v = v; }
      const db = { name, version: v, objectStoreNames: { contains: (f) => d.F.has(f) }, createObjectStore: (f) => { d.F.set(f, new Map()); }, close: () => d.offen.delete(db), transaction: (f, art = 'readonly') => ich._buchung(d, [].concat(f), art) }; d.offen.add(db); r.result = db; if (v > alt) r.onupgradeneeded?.({ oldVersion: alt }); queueMicrotask(() => r.onsuccess?.());
    }); return r;
  }
  _buchung(d, namen, art) {
    const ich = this, t = { error: null }, neu = new Map(); let offen = 0, fertig = false, tot = false; for (const f of namen) if (!d.F.has(f)) throw fehler('NotFoundError', f);
    const ende = () => { if (offen || fertig) return; fertig = true; if (tot) { t.onabort?.(); return; } ich.schreibt += neu.size ? 1 : 0; if (ich.schreibt > ich.stirbNach) return; for (const [f, M] of neu) { const F = d.F.get(f); for (const [k, v] of M) if (v === undefined) F.delete(k); else F.set(k, v); } t.oncomplete?.(); };
    const sicht = (f) => { const M = new Map(d.F.get(f)); for (const [k, v] of neu.get(f) || []) if (v === undefined) M.delete(k); else M.set(k, v); return [...M].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)); };
    const frage = (tu) => { const r = {}; offen++; setImmediate(() => { if (tot) { offen--; r.error = fehler('AbortError'); r.onerror?.(); ende(); return; } try { r.result = tu(); r.onsuccess?.(); } catch (e) { r.error = t.error = e; tot = true; r.onerror?.(); t.onerror?.(); } offen--; queueMicrotask(() => queueMicrotask(ende)); }); return r; };
    t.objectStore = (f) => { if (!namen.includes(f)) throw fehler('NotFoundError', f); const N = () => neu.get(f) || (neu.set(f, new Map()), neu.get(f)), nur = () => { if (art !== 'readwrite') throw fehler('ReadOnlyError'); }; return {
      get: (k) => frage(() => { const x = sicht1(d, neu, f, k); return x === undefined ? undefined : structuredClone(x); }), getAll: (_, n = Infinity) => frage(() => sicht(f).slice(0, n).map((x) => structuredClone(x[1]))), getAllKeys: (_, n = Infinity) => frage(() => sicht(f).slice(0, n).map((x) => x[0])), count: () => frage(() => sicht(f).length),
      put: (v, k) => { nur(); const c = structuredClone(v); return frage(() => { let mehr = 0; for (const [g, M] of neu) for (const [q, w] of M) mehr += (w === undefined ? 0 : groesse(w)) - groesse(d.F.get(g).get(q) ?? ''); if (ich.belegt + mehr + groesse(c) > ich.platz) throw fehler('QuotaExceededError'); N().set(k, c); return k; }); }, delete: (k) => { nur(); return frage(() => { N().set(k, undefined); }); }, clear: () => { nur(); return frage(() => { for (const [k] of sicht(f)) N().set(k, undefined); }); } }; };
    setImmediate(() => queueMicrotask(ende)); return t;
  }
}
const sicht1 = (d, neu, f, k) => { const M = neu.get(f); return M?.has(k) ? M.get(k) : d.F.get(f).get(k); };
