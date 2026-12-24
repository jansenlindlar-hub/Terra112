// Abruf der Live-Daten – eine einzige Stelle für alles, was Netz heißt:
// Zeitlimit, Zwischenspeicher (Arbeitsspeicher und, wo sinnvoll, dauerhaft im Gerätespeicher),
// Mindestabstand zwischen zwei Abrufen, Zurückhaltung nach Fehlern, optionaler Proxy-Vorsatz.
//
// Warum so streng: Die Server gehören anderen. CelesTrak sperrt Adressen, die denselben Datensatz
// öfter holen, als er sich ändert (alle 2 Stunden) oder nach Fehlern weiterfragen; NASAs DEMO_KEY
// erlaubt 30 Abrufe pro Stunde. Darum merkt sich TERRA den letzten Abruf über das Neuladen hinweg
// und fragt nach einem Fehler erst nach einer Wartezeit wieder.
//
// Jeder Datensatz trägt seine Herkunft: { source, url, fetchedAt, live, cached, error }.
// "live" heißt: aus dem Netz geholt und noch nicht älter als seine Gültigkeit – nie geschätzt.

const DEFAULTS = { timeout: 9000, fresh: 60000, stale: 15 * 60000, retry: 60000, persist: false, as: 'json' };

export class LiveNet {
  /**
   * @param {object} o { store?, proxy?, proxyFor?, online?, fetchImpl?, now? }
   *   proxy: Vorsatz, an den die Zieladresse URL-kodiert angehängt wird (z. B. "https://proxy.example/?url=")
   *   proxyFor: Liste von Dienst-Namen, die über den Proxy gehen; leer = alle (wenn proxy gesetzt ist)
   */
  constructor({ store = null, proxy = '', proxyFor = [], online = true, fetchImpl = null, now = () => Date.now() } = {}) {
    this.store = store; this.proxy = proxy || ''; this.proxyFor = proxyFor || []; this.online = online;
    this.fetch = fetchImpl || ((...a) => globalThis.fetch(...a));
    this.now = now;
    this.entries = new Map();   // key → { data, meta, retryAt, fails, pending, loaded }
    this.stats = { requests: 0, ok: 0, failed: 0 };
  }

  /** Zieladresse, bei Bedarf hinter den Proxy gelegt. */
  address(service, url) {
    if (!this.proxy || (this.proxyFor.length && !this.proxyFor.includes(service))) return url;
    return this.proxy + encodeURIComponent(url);
  }

  _entry(key) {
    let e = this.entries.get(key);
    if (!e) this.entries.set(key, (e = { data: null, meta: null, retryAt: 0, fails: 0, pending: null, loaded: false }));
    return e;
  }

  /** Letzter bekannter Stand, ohne Netz: { data, meta } – beides null, solange nichts bekannt ist. */
  peek(key) { const e = this.entries.get(key); return { data: e ? e.data : null, meta: e ? this._meta(e) : null }; }

  _meta(e) {
    const m = e.meta;
    return m ? { ...m, live: !!m.fetchedAt && this.now() - m.fetchedAt < m.staleAfter } : null;
  }

  /**
   * Datensatz holen. Liefert immer { data, meta } (data = null, wenn nichts zu bekommen war) – nie eine Ausnahme.
   * spec: { service, source, url, parse?(roh, antwort) → Daten, as: 'json'|'text',
   *         fresh: ms ohne neuen Abruf, stale: ms bis "nicht mehr live", retry: ms Wartezeit nach Fehler,
   *         persist: dauerhaft merken, timeout: ms, force: Mindestabstand ignorieren (nie die Fehler-Wartezeit) }
   */
  async get(key, spec) {
    const s = { ...DEFAULTS, ...spec }, e = this._entry(key), now = this.now();
    if (!e.loaded) {
      e.loaded = true;
      if (s.persist && this.store) {
        try {
          const saved = await this.store.get('live:' + key, null);
          if (saved && saved.data !== undefined && e.data === null) {
            e.data = s.revive ? s.revive(saved.data) : saved.data;
            e.meta = { key, source: s.source, url: saved.url, fetchedAt: saved.fetchedAt, staleAfter: s.stale, cached: true, error: null };
            if (saved.retryAt) e.retryAt = saved.retryAt;
          }
        } catch { /* ohne Gedächtnis weiter */ }
      }
    }
    const age = e.meta ? now - e.meta.fetchedAt : Infinity;
    if (!this.online || now < e.retryAt || (age < s.fresh && !s.force)) return this.peek(key);
    if (e.pending) return e.pending;
    e.pending = this._load(key, s, e).finally(() => { e.pending = null; });
    return e.pending;
  }

  async _load(key, s, e) {
    const url = this.address(s.service, s.url);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), s.timeout);
    this.stats.requests++;
    try {
      // bewusst ohne eigene Kopfzeilen: so bleibt es ein "einfacher" Abruf ohne CORS-Voranfrage
      const res = await this.fetch(url, { signal: ctrl.signal, cache: 'no-store', credentials: 'omit' });
      if (!res.ok) throw Object.assign(new Error('HTTP ' + res.status), { status: res.status });
      const raw = s.as === 'text' ? await res.text() : await res.json();
      const data = s.parse ? s.parse(raw, res) : raw;
      if (data === null || data === undefined) throw new Error('leer');
      e.data = data; e.fails = 0; e.retryAt = 0;
      e.meta = { key, source: s.source, url: s.url, fetchedAt: this.now(), staleAfter: s.stale, cached: false, error: null };
      this.stats.ok++;
      if (s.persist && this.store) this.store.set('live:' + key, { fetchedAt: e.meta.fetchedAt, url: s.url, data: s.dehydrate ? s.dehydrate(data) : data });
    } catch (err) {
      // Fehler: letzten Stand behalten, Wartezeit verdoppeln (höchstens 1 Stunde, außer der Dienst verlangt mehr)
      e.fails++;
      this.stats.failed++;
      const wait = Math.max(s.retry, Math.min(3600000, s.retry * 2 ** (e.fails - 1)));
      e.retryAt = this.now() + wait;
      const error = err?.name === 'AbortError' ? 'timeout' : String(err?.message || err);
      if (e.meta) e.meta = { ...e.meta, error };
      else e.meta = { key, source: s.source, url: s.url, fetchedAt: 0, staleAfter: s.stale, cached: false, error };
      // auch die Wartezeit überlebt ein Neuladen – sonst fragt jede neue Sitzung sofort wieder
      if (s.persist && this.store && s.retry >= 600000) this.store.set('live:' + key, { fetchedAt: e.meta.fetchedAt, url: s.url, data: e.data === null ? undefined : (s.dehydrate ? s.dehydrate(e.data) : e.data), retryAt: e.retryAt });
    } finally { clearTimeout(timer); }
    return { data: e.data, meta: this._meta(e) };
  }
}
