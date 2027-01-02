// Das Lager: Hier liegt die Bibliothek wirklich. Sie wächst für immer, also muss alles, was mit ihrer Größe mitwächst, klein sein.
//
// EINGANG   Neues steht sofort einzeln auf dem Gerät – nichts geht verloren, wenn die App im nächsten Augenblick endet.
// BÄNDE     Sind 256 Einträge einer Art beisammen, werden sie zu einem Band gebunden: ein Text, zusammengepackt (gzip). In
//           derselben Buchung verschwinden die einzelnen. Ein Band wird danach nur noch gelesen.
// KATALOG   Im Arbeitsspeicher steht je Eintrag nur, woran man ihn erkennt: 53 Bit Schlüssel, 32 Bit Ähnlichkeit, je ein Byte
//           Güte und Unterart. Fünfzigtausend Einträge sind so ein Megabyte. Inhalte kommen erst, wenn jemand sie sehen will.
// PLATZ     Wird es eng, gehen zuerst die ältesten Dubletten (Einträge, denen ein neuerer zum Verwechseln ähnlich sieht), dann
//           das Schwächste aus der älteren Hälfte. Was ein Herz hat, bleibt immer. Unter SCHONT Einträge schrumpft sie nicht.
//
// Alles läuft der Reihe nach und im eigenen Faden (faden.js). Ohne dauerhaften Speicher arbeitet dasselbe im Arbeitsspeicher.

import { ART, GROESSTER, aehnlich, lies, naehe, pruefe, schluessel, unterart } from './arten.js';

const NAME = 'terra.bibliothek', FASSUNG = 2, FACH = ['orte', 'werke', 'sonst', 'eingang', 'baende', 'katalog', 'herzen'], BAND = 256, BANDGROSS = 1.2e6, VOLL = 0.9, SCHONT = 20000, OFFEN = 16, KLEINES = ['besucht', 'komponist', 'gesammelt'];
const wart = (r) => new Promise((ja, nein) => { r.onsuccess = () => ja(r.result); r.onerror = () => nein(r.error); }), fertig = (t) => new Promise((ja, nein) => { t.oncomplete = () => ja(true); t.onerror = t.onabort = () => nein(t.error || new Error('abgebrochen')); }), nr = (n) => `b${String(n).padStart(16, '0')}`, eng = (x) => /Quota/i.test(`${x?.name} ${x?.message}`), runde = (x) => Math.round(Math.min(255, Math.max(0, x * 25.5)));
export const kannPacken = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined' && typeof Response !== 'undefined';
/** Packt Text. @returns {Promise<Uint8Array|string>} unverändert, wenn das Gerät nicht packen kann */
export async function packe(text) { if (!kannPacken()) return text; try { return new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); } catch { return text; } }
/** hoechstens: So groß darf der ausgepackte Text werden – eine kleine Datei kann sonst zu einer riesigen aufgehen. @returns {Promise<string|null>} */
export async function entpacke(x, hoechstens = 6e7) {
  if (typeof x === 'string') return x.length <= hoechstens ? x : null; const b = x instanceof Uint8Array ? x : new Uint8Array(x); if (!(b[0] === 0x1f && b[1] === 0x8b)) return b.length <= hoechstens ? new TextDecoder().decode(b) : null;
  const L = new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(), D = new TextDecoder(); let s = '', n = 0; for (;;) { const { done, value } = await L.read(); if (done) return s + D.decode(); n += value.length; if (n > hoechstens) { L.cancel().catch(() => {}); return null; } s += D.decode(value, { stream: true }); }
}

export class Lager {
  constructor({ idb = globalThis.indexedDB, random = Math.random, melde = null, band = BAND, schont = SCHONT, uhr = () => Date.now() } = {}) { Object.assign(this, { idb, random, melde, band, schont, uhr }); this.db = null; this.offen = null; this.schlange = Promise.resolve(); this.voll = false; this.bytes = 0; this.frei = 0; this._leer(); }
  /** je: Art → Einträge im Eingang, kat: Katalogblätter von alt nach neu, merk: die zuletzt gelesenen Bände, neu_: Fundstellen seit dem letzten Ordnen */
  _leer() { this.mem = Object.fromEntries(FACH.map((f) => [f, new Map()])); this.eingang = new Map(); this.je = new Map(); this.kat = []; this.herzen = new Map(); this.merk = new Map(); this.nr = 1; this.zeig = null; this.neu_ = new Map(); this.zaehl = new WeakMap(); this.arten = {}; }

  // ─────────────────────────────────────────────────────────────────────── Öffnen ──

  _db() { return new Promise((ja, nein) => { const r = this.idb.open(NAME, FASSUNG); r.onupgradeneeded = () => { for (const f of FACH) if (!r.result.objectStoreNames.contains(f)) r.result.createObjectStore(f); }; r.onsuccess = () => { const d = r.result; d.onversionchange = () => { d.close(); this.weg_ = true; }; d.onclose = () => { this.weg_ = true; }; ja(d); }; r.onerror = () => nein(r.error); r.onblocked = () => nein(new Error('blockiert')); setTimeout(() => nein(new Error('Zeit um')), 6000)?.unref?.(); }); }
  open() {
    return (this.offen ||= (async () => {
      if (this.idb) try {
        this.db = await this._db(); const [K, E, HK, H] = await Promise.all([wart(this._fach('katalog').getAll()), wart(this._fach('eingang').getAll()), wart(this._fach('herzen').getAllKeys()), wart(this._fach('herzen').getAll())]);
        for (const k of K) if (this._heil(k)) { this.kat.push(k); this.nr = Math.max(this.nr, k.nr + 1); } this._ordne(); HK.forEach((k, i) => { const h = Math.sign(Number(H[i]?.h) || 0); if (h) this.herzen.set(String(k), { h, t: Number(H[i].t) || 0 }); }); this._doppelt(); for (const x of E.sort((a, b) => (a?.t || 0) - (b?.t || 0))) { const e = this._lies(x); if (e && !this._wo(schluessel(e.a, e.i))) this._hinein(e); } this._zaehle();
      } catch (e) { this.db = null; this._leer(); console.info('[genesis] Bibliothek nur im Arbeitsspeicher:', e?.message || e); } return this;
    })());
  }
  _heil(k) { return !!k && Number.isSafeInteger(k.nr) && ART.test(k.a) && Number.isInteger(k.n) && k.n > 0 && k.n < 4096 && k.h instanceof Float64Array && k.h.length === k.n && k.s instanceof Uint32Array && k.s.length === k.n && k.q instanceof Uint8Array && k.q.length === k.n && k.u instanceof Uint8Array && k.u.length === k.n && Array.isArray(k.U); }
  _lies(x) { const e = pruefe(x); if (e && Number.isFinite(x.aus)) e.aus = x.aus; return e; }
  _fach(f, art = 'readonly') { return this.db.transaction(f, art).objectStore(f); }
  /** Eins nach dem anderen: Wer bindet, liest und aufräumt, soll sich nicht in die Quere kommen. Hat das Gerät die Verbindung gekappt, wird sie neu geknüpft */
  _der_reihe(tu) { const los = async () => { await this.open(); if (this.weg_ && this.idb) { try { this.db = await this._db(); this.weg_ = false; } catch { /* beim nächsten Mal */ } } return tu(); }, p = this.schlange.then(los, los); this.schlange = p.catch(() => {}); return p; }

  _hinein(e) { const k = schluessel(e.a, e.i), L = this.je.get(e.a) || (this.je.set(e.a, []), this.je.get(e.a)), da = this.eingang.get(k); if (da) L[L.indexOf(da)] = e; else L.push(e); this.eingang.set(k, e); }
  _ordne() { this.kat.sort((a, b) => a.t1 - b.t1 || a.nr - b.nr); this.zeig = null; this.neu_.clear(); }
  _zaehle() { const Z = {}; for (const k of this.kat) Z[k.a] = (Z[k.a] || 0) + this._zahl(k); for (const [a, L] of this.je) if (L.length) Z[a] = (Z[a] || 0) + L.length; this.arten = Z; }
  /** Wie viele Einträge ein Band (noch) hat, auf Wunsch nur die einer Unterart */
  _zahl(k, u = null) { if (u === null) return k.n - (k.weg?.length || 0); let M = this.zaehl.get(k); if (!M) this.zaehl.set(k, (M = new Map())); if (!M.has(u)) { const x = k.U.indexOf(u); let n = 0; if (x >= 0) for (let i = 0; i < k.n; i++) if (k.u[i] === x && !k.weg?.includes(i)) n++; M.set(u, n); } return M.get(u); }
  /** Haben zwei Fenster der App dasselbe gebunden, gilt der jüngere Band */
  _doppelt() { const { S, T } = this._verzeichnis(), W = new Map(); for (let i = 1; i < S.length; i++) if (S[i] === S[i - 1]) { const a = Math.min(T[i], T[i - 1]), k = this.kat[Math.floor(a / 4096)]; (W.get(k) || (W.set(k, []), W.get(k))).push(a % 4096); } for (const [k, I] of W) k.weg = [...new Set([...(k.weg || []), ...I])].sort((a, b) => a - b); }
  /** Alle Schlüssel aller Bände, sortiert, mit Fundstelle. Neue Bände stehen daneben, bis sich das Ordnen wieder lohnt */
  _verzeichnis() {
    if (this.zeig && this.neu_.size < 16384) return this.zeig; let n = 0; for (const k of this.kat) n += k.n; const H = new Float64Array(n), W = new Uint32Array(n), O = new Uint32Array(n); let p = 0; this.kat.forEach((k, b) => { for (let i = 0; i < k.n; i++, p++) { H[p] = k.h[i]; W[p] = b * 4096 + i; O[p] = p; } }); O.sort((a, b) => H[a] - H[b] || a - b); const S = new Float64Array(n), T = new Uint32Array(n); for (let i = 0; i < n; i++) { S[i] = H[O[i]]; T[i] = W[O[i]]; } this.neu_.clear(); return (this.zeig = { S, T });
  }
  /** @returns {[object, number]|null} Katalogblatt und Stelle */
  _wo(h) { const { S, T } = this._verzeichnis(), da = this.neu_.get(h); if (da && !da[0].weg?.includes(da[1])) return da; let a = 0, b = S.length; while (a < b) { const m = (a + b) >> 1; if (S[m] < h) a = m + 1; else b = m; } for (; S[a] === h; a++) { const k = this.kat[Math.floor(T[a] / 4096)], i = T[a] % 4096; if (!k.weg?.includes(i)) return [k, i]; } return null; }
  hat(a, i) { const h = schluessel(a, i); return this.eingang.has(h) || !!this._wo(h); }

  // ──────────────────────────────────────────────────────────────────────── Ablegen ──

  /**
   * Legt Einträge ab. Was es schon gibt, bleibt, wie es ist – außer man will es ersetzen (true) oder ihm einen Namen geben ('name').
   * aus: Marke, unter der sich alles wieder entfernen lässt (Sicherung). @returns {Promise<number>} wie viele neu sind
   */
  lege(L, { ersetze = false, aus = 0 } = {}) { return this._der_reihe(() => this._lege(Array.isArray(L) ? L : [L], ersetze, aus)); }
  async _lege(L, ersetze, aus) {
    const neu = new Map(); for (const x of L) {
      const e = pruefe(x); if (!e) continue; const h = schluessel(e.a, e.i), da = this.eingang.get(h) || null, alt = da ? null : this._wo(h); if (neu.has(h)) continue; if (da || alt) { if (!ersetze) continue; if (ersetze === 'name') { if (!e.n) continue; const w = da || (await this._an(...alt)); if (w?.n) continue; e.t = w?.t || e.t; } } if (JSON.stringify(e.d).length > GROESSTER) continue; if (aus) e.aus = aus; neu.set(h, [e, da, alt]); }
    if (!neu.size) return 0; if (this.voll) await this._schaffe(neu.size * 2); let W = [...neu.values()]; if (this.voll) W = W.filter((x) => x[0].a !== 'werk'); if (!W.length) return 0;           // Ist wirklich kein Platz, kommt nur noch das Seltene herein
    if (this.db) { const schreib = async () => { const t = this.db.transaction(['eingang'], 'readwrite'), s = t.objectStore('eingang'); for (const [e] of W) s.put(e, `${e.a}/${e.i}`); await fertig(t); }; try { await schreib(); } catch (x) { if (!eng(x)) return 0; this.voll = true; if (!(await this._raeume(Math.max(512, W.length * 4), true))) return 0; try { await schreib(); } catch { return 0; } } }
    let n = 0; for (const [e, da, alt] of W) { if (alt) await this._streiche(alt[0], [alt[1]]); if (!da && !alt) n++; this._hinein(e); } for (const a of new Set(W.map((x) => x[0].a))) while (this._reif(a)) if (!(await this._binde(a))) break; this._zaehle(); this._gelegt = (this._gelegt || 0) + W.length; if (this._gelegt > 240) { this._gelegt = 0; await this._platz(); } this.melde?.(this.kurz(n)); return n;
  }
  /** Genug für einen Band? Entweder viele Einträge oder viel Text */
  _reif(a) { const L = this.je.get(a) || []; if (L.length >= this.band) return true; if (L.length < 12) return false; let s = 0; for (const e of L) s += this._gross(e); return s > BANDGROSS; }
  _gross(e) { let z = this.zaehl.get(e); if (!z) this.zaehl.set(e, (z = JSON.stringify(e.d).length)); return z; }
  async _binde(a) { const L = this.je.get(a), T = []; let s = 0; for (const e of L) { if (T.length >= this.band || s > BANDGROSS) break; T.push(e); s += this._gross(e); } if (!T.length || !(await this._schreibe(a, T, true))) return false; for (const e of T) this.eingang.delete(schluessel(e.a, e.i)); this.je.set(a, L.slice(T.length)); return true; }
  /** Das Katalogblatt zu diesen Einträgen */
  _blatt(a, T, n, z) { const U = [...new Set(T.map(unterart))].slice(0, 255), k = { nr: n, a, n: T.length, t0: T.reduce((m, e) => Math.min(m, e.t), Infinity), t1: T.reduce((m, e) => Math.max(m, e.t), 0), z, h: Float64Array.from(T, (e) => schluessel(e.a, e.i)), s: Uint32Array.from(T, aehnlich), q: Uint8Array.from(T, (e) => runde(e.q || 0)), u: Uint8Array.from(T, (e) => Math.max(0, U.indexOf(unterart(e)))), U }, X = {}; T.forEach((e, i) => { if (e.aus) (X[e.aus] ||= []).push(i); }); if (Object.keys(X).length) k.aus = X; return k; }
  /** Schreibt einen Band samt Katalogblatt und entfernt in derselben Buchung, was er ersetzt: Es gilt entweder das Alte oder das Neue */
  async _schreibe(a, T, ausEingang, statt = null) {
    const inhalt = await packe(JSON.stringify(T)), n = statt ? statt.nr : Math.max(this.nr, this.uhr() * 8); this.nr = Math.max(this.nr, n + 1); const k = this._blatt(a, T, n, inhalt.length);
    if (this.db) try { const t = this.db.transaction(['baende', 'katalog', 'eingang'], 'readwrite'); t.objectStore('baende').put(inhalt, nr(n)); t.objectStore('katalog').put(k, nr(n)); if (ausEingang) for (const e of T) t.objectStore('eingang').delete(`${e.a}/${e.i}`); await fertig(t); } catch (x) { if (eng(x)) this.voll = true; return null; } else this.mem.baende.set(nr(n), inhalt);
    this.merk.delete(n); if (statt) { this.kat[this.kat.indexOf(statt)] = k; this.zeig = null; } else { this._verzeichnis(); this.kat.push(k); for (let i = 0; i < k.n; i++) this.neu_.set(k.h[i], [k, i]); } return k;
  }
  /** Nimmt Einträge aus einem Band, ohne ihn neu zu schreiben; ist er leer, geht er ganz */
  async _streiche(k, I) { k.weg = [...new Set([...(k.weg || []), ...I])].sort((a, b) => a - b); this.zaehl.delete(k); const leer = k.weg.length >= k.n; if (this.db) try { if (leer) { const t = this.db.transaction(['baende', 'katalog'], 'readwrite'); t.objectStore('baende').delete(nr(k.nr)); t.objectStore('katalog').delete(nr(k.nr)); await fertig(t); } else await wart(this._fach('katalog', 'readwrite').put(k, nr(k.nr))); } catch { /* beim nächsten Mal */ } if (leer) { this.kat.splice(this.kat.indexOf(k), 1); this.mem.baende.delete(nr(k.nr)); this.merk.delete(k.nr); this.zeig = null; } }

  // ───────────────────────────────────────────────────────────────────────── Lesen ──

  /** Ein Band, ausgepackt und geprüft. Die zuletzt gelesenen bleiben im Arbeitsspeicher */
  async _band(k) { const da = this.merk.get(k.nr); if (da) { this.merk.delete(k.nr); this.merk.set(k.nr, da); return da; } let L = []; try { const x = this.db ? await wart(this._fach('baende').get(nr(k.nr))) : this.mem.baende.get(nr(k.nr)), t = x === undefined ? null : await entpacke(x), j = t && lies(t); if (Array.isArray(j)) L = j.slice(0, 4096).map((e) => this._lies(e)); } catch { /* beschädigt: fehlt eben */ } this.merk.set(k.nr, L); if (this.merk.size > OFFEN) this.merk.delete(this.merk.keys().next().value); return L; }
  async _an(k, i) { return (await this._band(k))[i] || null; }
  async _finde(a, i) { const h = schluessel(a, i), e = this.eingang.get(h); if (e) return e; const w = this._wo(h); return w && this._an(...w); }
  _mit(e) { if (!e) return null; const { aus, ...x } = e, h = this.herzen.get(`${e.a}/${e.i}`)?.h; return h ? { ...x, herz: h } : x; }
  hole(a, i) { return this._der_reihe(async () => this._mit(await this._finde(a, i))); }

  /**
   * Blättern. ordnung: 'neu' (Jüngstes zuerst) oder 'schoen' (Bestes zuerst); nur: 'herz' zeigt Gemochtes; u: nur diese Unterart
   * @returns {Promise<{ L: object[], n: number }>} die Seite und wie viele es insgesamt sind
   */
  seite(a, { ab = 0, n = 24, ordnung = 'neu', nur = null, u = null } = {}) {
    return this._der_reihe(async () => {
      n = Math.min(200, Math.max(1, n | 0)); ab = Math.max(0, ab | 0); const L = [], E = (this.je.get(a) || []).filter((e) => u === null || unterart(e) === u), B = this.kat.filter((k) => k.a === a);
      if (nur === 'herz') { const K = [...this.herzen].filter(([k, h]) => h.h > 0 && (!a || k.startsWith(`${a}/`))).sort((x, y) => y[1].t - x[1].t); let m = 0; for (const [k] of K) { const j = k.indexOf('/'), e = await this._finde(k.slice(0, j), k.slice(j + 1)); if (!e || (u !== null && unterart(e) !== u)) continue; if (m >= ab && L.length < n) L.push(this._mit(e)); m++; } return { L, n: m }; }
      let alle = E.length; for (const k of B) alle += this._zahl(k, u); const passt = (k) => { const x = u === null ? -1 : k.U.indexOf(u), W = k.weg ? new Set(k.weg) : null; return (i) => (x < 0 || k.u[i] === x) && !W?.has(i); };
      if (ordnung === 'schoen') { const Z = new Uint32Array(256); for (const e of E) Z[runde(e.q || 0)]++; const P = B.filter((k) => this._zahl(k, u)); for (const k of P) { const ok = passt(k); for (let i = 0; i < k.n; i++) if (ok(i)) Z[k.q[i]]++; } let s = 0, min = 0; for (let q = 255; q >= 0; q--) { s += Z[q]; if (s >= ab + n) { min = q; break; } } const G = E.filter((e) => runde(e.q || 0) >= min).map((e) => [runde(e.q || 0), e]).reverse(); for (let b = P.length - 1; b >= 0; b--) { const k = P[b], ok = passt(k); for (let i = k.n - 1; i >= 0; i--) if (k.q[i] >= min && ok(i)) G.push([k.q[i], k, i]); } G.sort((x, y) => y[0] - x[0]); for (const x of G.slice(ab, ab + n)) { const e = x.length === 2 ? x[1] : await this._an(x[1], x[2]); if (e) L.push(this._mit(e)); } return { L, n: alle }; }
      let s = ab; for (let i = E.length - 1; i >= 0 && L.length < n; i--) if (s) s--; else L.push(this._mit(E[i])); for (let b = B.length - 1; b >= 0 && L.length < n; b--) { const k = B[b], z = this._zahl(k, u); if (s >= z) { s -= z; continue; } const ok = passt(k); for (let i = k.n - 1; i >= 0 && L.length < n; i--) if (ok(i)) { if (s) s--; else { const e = await this._an(k, i); if (e) L.push(this._mit(e)); } } } return { L, n: alle };
    });
  }
  /** Der k-te Eintrag überhaupt, in fester Reihenfolge (für die Regale im begehbaren Archiv) */
  nummer(k) { return this._der_reihe(async () => { for (const b of this.kat) { if (k < b.n) return b.weg?.includes(k) ? null : this._mit(await this._an(b, k)); k -= b.n; } for (const e of this.eingang.values()) if (k-- === 0) return this._mit(e); return null; }); }
  /** Die ähnlichsten derselben Art, gesucht in den nächstgelegenen Bänden; Eltern und Kinder zuerst */
  verwandte(a, i, n = 3) {
    return this._der_reihe(async () => { const w = this._wo(schluessel(a, i)), e = await this._finde(a, i); if (!e) return []; const u = unterart(e), P = (this.je.get(a) || []).filter((x) => x.i !== e.i && unterart(x) === u), B = this.kat.filter((k) => k.a === a && k.U.includes(u)), m = w ? B.indexOf(w[0]) : B.length; for (const [, k] of B.map((k, j) => [Math.abs(j - m), k]).sort((x, y) => x[0] - y[0]).slice(0, 5)) (await this._band(k)).forEach((x, j) => { if (x && x.i !== e.i && !k.weg?.includes(j) && unterart(x) === u) P.push(x); });
      const L = (x) => (Array.isArray(x.d.eltern) ? x.d.eltern : []), el = new Set(L(e)); return P.map((x) => [el.has(x.i) || L(x).includes(e.i) ? 1 : naehe(e, x), x]).sort((x, y) => y[0] - x[0]).slice(0, n).filter((x) => x[0] > 0.02).map(([g, x]) => ({ ...this._mit(x), nah: Number(g.toFixed(3)) })); });
  }
  /** n Einträge quer durch alle Zeiten, das Schönere und Gemochte öfter, Abgelehntes nie. teile: [[Unterart, Anteil], …] */
  zufall(a, n, teile = null) {
    return this._der_reihe(async () => {
      const R = this.random, B = this.kat.filter((k) => k.a === a && this._zahl(k)), wahl = new Set(); for (let i = 0; i < Math.min(5, B.length); i++) wahl.add(B[Math.floor(R() * B.length)]); const P = (this.je.get(a) || []).slice(); for (const k of wahl) { const W = k.weg ? new Set(k.weg) : null; (await this._band(k)).forEach((e, i) => { if (e && !W?.has(i)) P.push(e); }); } const h = (e) => this.herzen.get(`${e.a}/${e.i}`)?.h || 0, nimm = (L, m) => L.filter((e) => h(e) >= 0).map((e) => [(e.q || 0) * 0.25 + R() + h(e) * 0.5, e]).sort((x, y) => y[0] - x[0]).slice(0, m).map((x) => this._mit(x[1]));
      if (!teile) return nimm(P, n); const aus = []; for (const [u, q] of teile) aus.push(...nimm(P.filter((e) => unterart(e) === u), Math.ceil(n * q))); if (aus.length < n) { const da = new Set(aus.map((e) => e.i)); aus.push(...nimm(P.filter((e) => !da.has(e.i)), n - aus.length)); } return aus.slice(0, n);
    });
  }
  /** Alle einer Art, höchstens so viele: Gemochtes, dann das Jüngste, dann eine Auswahl von früher */
  auswahl(a, n = 400) { return this._der_reihe(async () => { const da = new Set(), aus = [], zu = (e) => { if (e && e.a === a && !da.has(e.i) && aus.length < n) { da.add(e.i); aus.push(this._mit(e)); } }, B = this.kat.filter((k) => k.a === a), alle = async (k) => { const W = k.weg ? new Set(k.weg) : null; return (await this._band(k)).filter((e, i) => e && !W?.has(i)); }; for (const [k, h] of this.herzen) if (h.h > 0 && k.startsWith(`${a}/`) && aus.length < n) zu(await this._finde(a, k.slice(a.length + 1))); for (const e of (this.je.get(a) || []).slice().reverse()) zu(e); if (B.length) for (const e of (await alle(B[B.length - 1])).reverse()) zu(e); const rest = B.slice(0, -1), je = Math.max(1, Math.ceil((n - aus.length) / Math.min(8, rest.length || 1))); while (rest.length && aus.length < n) { const [k] = rest.splice(Math.floor(this.random() * rest.length), 1), L = await alle(k); L.sort((x, y) => (y.q || 0) - (x.q || 0)); for (const e of L.slice(0, je)) zu(e); } return aus; }); }

  // ───────────────────────────────────────────────────────────────────────── Herzen ──

  /** +1 gefällt, −1 gefällt nicht, 0 vergisst es wieder */
  herz(a, i, h) { return this._der_reihe(() => this._herz(`${a}/${i}`, h, this.hat(a, i))); }
  async _herz(k, h, da = true, t = this.uhr()) { if (!da) return false; h = Math.sign(h) || 0; if (h) this.herzen.set(k, { h, t }); else this.herzen.delete(k); if (this.db) try { const s = this._fach('herzen', 'readwrite'); await wart(h ? s.put({ h, t }, k) : s.delete(k)); } catch { return false; } return true; }

  // ───────────────────────────────────────────────────────────────────────── Platz ──

  async _platz() { try { const e = await globalThis.navigator?.storage?.estimate?.(); if (e?.quota) { this.bytes = e.usage; this.frei = e.quota - e.usage; this.voll = e.usage > e.quota * VOLL; } } catch { /* weiß niemand */ } }
  /** Es ist eng: höchstens alle halbe Stunde wird aufgeräumt – belegt anderes den Platz, soll die Bibliothek nicht dafür büßen */
  async _schaffe(n) { const t = this.uhr(); if (t - (this._geraeumt || 0) < 18e5) return; this._geraeumt = t; if (await this._raeume(Math.max(512, n))) await this._platz(); }
  raeume(soll, not = false) { return this._der_reihe(() => this._raeume(soll, not)); }
  /** Macht Platz für soll Einträge. not: Das Gerät nimmt nichts mehr an, also auch unter SCHONT. @returns {Promise<number>} wie viele gegangen sind */
  async _raeume(soll, not = false) {
    let da = 0; for (const k of this.kat) da += this._zahl(k); soll = Math.min(soll, da - (not ? 1000 : this.schont)); if (soll <= 0) return 0; const lieb = new Set(); for (const [k, h] of this.herzen) if (h.h > 0) { const j = k.indexOf('/'); lieb.add(schluessel(k.slice(0, j), k.slice(j + 1))); }
    const neuer = new Set(), geht = new Map(), D = []; let n = 0; const nimm = (k, i) => { let G = geht.get(k); if (!G) geht.set(k, (G = new Set())); if (!G.has(i)) { G.add(i); n++; } };
    // Von neu nach alt: Wem ein Neuerer zum Verwechseln ähnlich sieht, der darf gehen – die Ältesten zuerst
    for (const e of this.eingang.values()) neuer.add(aehnlich(e)); for (let b = this.kat.length - 1; b >= 0; b--) { const k = this.kat[b], W = k.weg ? new Set(k.weg) : null; for (let i = k.n - 1; i >= 0; i--) { if (W?.has(i)) continue; if (!neuer.has(k.s[i])) neuer.add(k.s[i]); else if (!lieb.has(k.h[i])) D.push(b * 4096 + i); } } for (let j = D.length - 1; j >= 0 && n < soll; j--) nimm(this.kat[Math.floor(D[j] / 4096)], D[j] % 4096);
    // Reicht das nicht: das Schwächste aus der älteren Hälfte, Seltenes zuletzt
    if (n < soll) { const S = []; this.kat.slice(0, Math.ceil(this.kat.length / 2)).forEach((k) => { const W = k.weg ? new Set(k.weg) : null; for (let i = 0; i < k.n; i++) if (!W?.has(i) && !lieb.has(k.h[i]) && !geht.get(k)?.has(i)) S.push([k.q[i] + (k.a === 'werk' ? 0 : 1000), k, i]); }); S.sort((x, y) => x[0] - y[0]); for (const [q, k, i] of S) { if (n >= soll || (q >= 1000 && !not)) break; nimm(k, i); } }
    // Erst ein neu geschriebener Band ist kleiner: altes und neues Blatt wechseln in einer Buchung
    for (const [k, G] of geht) { const W = new Set(k.weg || []), rest = (await this._band(k)).filter((e, i) => e && !G.has(i) && !W.has(i)); if (rest.length && (await this._schreibe(k.a, rest, false, k))) continue; await this._streiche(k, rest.length && (!not || rest.some((e) => lieb.has(schluessel(e.a, e.i)))) ? [...G] : Array.from({ length: k.n }, (_, i) => i)); } this.voll = false; this._zaehle(); this.melde?.(this.kurz()); return n;
  }

  // ──────────────────────────────────────────────────────────────────────── Verwaltung ──

  /** Kleinigkeiten unter eigenem Namen (was der Mensch besucht hat, das Gedächtnis des Komponisten …). Ohne v: lesen; null: vergessen */
  sonst(k, v) { return this._der_reihe(() => this._sonst(k, v)); }
  async _sonst(k, v) { try { if (v === undefined) { const x = this.db ? await wart(this._fach('sonst').get(k)) : this.mem.sonst.get(k); return x === undefined ? null : x; } if (!this.db) { if (v === null) this.mem.sonst.delete(k); else this.mem.sonst.set(k, structuredClone(v)); } else { const s = this._fach('sonst', 'readwrite'); await wart(v === null ? s.delete(k) : s.put(v, k)); } return true; } catch { return v === undefined ? null : false; } }
  kurz(neu = 0) { let t = 0, herzen = 0; const J = {}; for (const k of this.kat) { J[k.a] = Math.max(J[k.a] || 0, k.t1); t += k.z; } for (const [a, L] of this.je) for (const e of L) J[a] = Math.max(J[a] || 0, e.t); for (const h of this.herzen.values()) if (h.h > 0) herzen++; return { db: !!this.db, arten: { ...this.arten }, zuletzt: J, herzen, gepackt: t, baende: this.kat.length, einzeln: this.eingang.size, bytes: this.bytes, frei: this.frei, voll: this.voll, fest: !!this.db, neu }; }
  stand() { return this._der_reihe(async () => { await this._platz(); this._zaehle(); return this.kurz(); }); }
  leer() { return this._der_reihe(async () => { if (this.db) try { const t = this.db.transaction(FACH, 'readwrite'); for (const f of FACH) t.objectStore(f).clear(); await fertig(t); } catch { return false; } this._leer(); this.voll = false; this.melde?.(this.kurz()); return true; }); }

  /** Die Orte, die gerade in der Welt stehen, ganz und einzeln – beim Start wird nur das gelesen. In der Bibliothek stehen sie außerdem, und dort bleiben sie */
  welt() { return this._der_reihe(() => this._orte()); }
  async _orte() { try { return (this.db ? await wart(this._fach('orte').getAll()) : [...this.mem.orte.values()]).filter((o) => ortEintrag(o)).sort((a, b) => (a.e || 0) - (b.e || 0)); } catch { return []; } }
  /** Die Welt besteht ab jetzt aus genau diesen Orten */
  async _weltIst(L) { L = L.filter((o) => ortEintrag(o)).slice(0, 2000); if (!this.db) { this.mem.orte = new Map(L.map((o) => [o.id, structuredClone(o)])); return true; } try { const t = this.db.transaction(['orte'], 'readwrite'), s = t.objectStore('orte'); s.clear(); for (const o of L) s.put(o, o.id); await fertig(t); return true; } catch { return false; } }
  /** Ein neuer Ort in der Welt. weg: welcher dafür weicht */
  ort(o, weg = null) { return this._der_reihe(async () => { const e = ortEintrag(o, this.uhr()); if (!e) return false; if (!this.db) { this.mem.orte.set(o.id, structuredClone(o)); if (weg) this.mem.orte.delete(weg); } else try { const t = this.db.transaction(['orte'], 'readwrite'), s = t.objectStore('orte'); s.put(o, o.id); if (weg) s.delete(String(weg)); await fertig(t); } catch (x) { if (eng(x)) this.voll = true; } await this._lege([e], false, 0); return true; }); }
  /** Was in der Welt steht, aber noch nicht in der Bibliothek (aus früheren Fassungen) */
  async nachtrag() { const L = (await this.welt()).filter((o) => !this.hat('ort', o.id)); return L.length ? this.lege(L.map((o) => ortEintrag(o))) : 0; }

  /**
   * Übernimmt, was frühere Fassungen einzeln abgelegt haben. Stück für Stück: Erst steht es neu da, dann verschwindet das Alte. Bricht es
   * ab, geht es beim nächsten Mal weiter. @returns {Promise<number>} wie viele Werke herüberkamen
   */
  async uebernimm(je = 400) {
    await this.open(); let n = 0; while (this.db) { let K, V; try { [K, V] = await Promise.all([wart(this._fach('werke').getAllKeys(null, je)), wart(this._fach('werke').getAll(null, je))]); } catch { break; } if (!K.length) break; const E = V.map((x) => werkEintrag(x)).filter(Boolean); n += await this.lege(E); if (E.some((e) => !this.hat(e.a, e.i) && JSON.stringify(e.d).length < GROESSTER)) break; try { const t = this.db.transaction(['werke'], 'readwrite'), s = t.objectStore('werke'); for (const k of K) s.delete(k); await fertig(t); } catch { break; } } return n;
  }

  // ─────────────────────────────────────────────────────────── Für die Sicherung (sicherung.js) ──

  /** Der Stand in diesem Augenblick: alles Einzelne gepackt, dazu die Nummern der Bände */
  schnitt() { return this._der_reihe(async () => { const S = {}; for (const k of KLEINES) { const v = await this._sonst(k); if (v !== null) S[k] = v; } return { baende: this.kat.map((k) => [k.nr, k.a, this._zahl(k)]), arten: { ...this.arten }, eingang: await packe(JSON.stringify([...this.eingang.values()].map(({ aus, ...e }) => e))), herzen: await packe(JSON.stringify([...this.herzen].map(([k, h]) => [k, h.h, h.t]))), sonst: await packe(JSON.stringify(S)), orte: await packe(JSON.stringify(await this._orte())) }; }); }
  /** Ein Band, wie er daliegt. null: gibt es nicht mehr */
  roh(n) { return this._der_reihe(async () => { const k = this.kat.find((x) => x.nr === n); if (!k) return null; if (k.weg?.length) { const W = new Set(k.weg); return packe(JSON.stringify((await this._band(k)).filter((e, i) => e && !W.has(i)))); } try { return this.db ? (await wart(this._fach('baende').get(nr(n)))) ?? null : this.mem.baende.get(nr(n)) ?? null; } catch { return null; } }); }
  /** Nimmt einen Teil einer Sicherung auf. Vorhandenes bleibt; jeder Eintrag wird geprüft. @returns {Promise<number>} −1: unlesbar */
  async hinein(art, x, aus = 0) {
    const t = await entpacke(x), j = t && lies(t); if (j === undefined || j === null || j === '') return -1;
    if (art === 'band' || art === 'eingang') { if (!Array.isArray(j)) return -1; let n = 0; for (let i = 0; i < j.length; i += this.band) { const T = j.slice(i, i + this.band), a = T[0]?.a; n += await this._der_reihe(async () => { const E = []; for (const q of T) { const e = pruefe(q); if (e && e.a === a && !this.hat(a, e.i) && !E.some((p) => p.i === e.i) && JSON.stringify(e.d).length <= GROESSTER) E.push(aus ? { ...e, aus } : e); } if (E.length < 64 || E.length < T.length * 0.8) return -1; return (await this._schreibe(a, E, false)) ? E.length : -1; }).then((m) => (m < 0 ? this.lege(T, { aus }) : m)); } return n; }
    if (art === 'herzen') return this._der_reihe(async () => { let n = 0; for (const z of Array.isArray(j) ? j.slice(0, 1e6) : []) if (Array.isArray(z) && typeof z[0] === 'string' && z[0].length < 80 && z[0].indexOf('/') > 0 && !this.herzen.has(z[0]) && (await this._herz(z[0], Number(z[1]) || 0, true, Number(z[2]) || 0))) n++; return n; });
    if (art === 'orte') return this._der_reihe(async () => (Array.isArray(j) && (await this._weltIst(j)) ? j.length : -1));
    if (art === 'sonst') return this._der_reihe(async () => { let n = 0; for (const k of KLEINES) { const v = j[k]; if (!v || typeof v !== 'object') continue; const da = await this._sonst(k); await this._sonst(k, Array.isArray(v) ? [...new Set([...(Array.isArray(da) ? da : []), ...v])] : { ...(da && !Array.isArray(da) ? da : {}), ...v }); n++; } return n; }); return -1;
  }
  /** Nach dem Einspielen: alles an seinen Platz in der Zeit */
  ordne() { return this._der_reihe(async () => { this._ordne(); this._doppelt(); this._zaehle(); this.melde?.(this.kurz()); return true; }); }
  /** Entfernt alles, was mit dieser Marke hereinkam */
  wieder(aus) { return this._der_reihe(async () => { let n = 0; for (const k of this.kat.slice()) if (k.aus?.[aus]) { n += k.aus[aus].length; await this._streiche(k, k.aus[aus]); } for (const e of [...this.eingang.values()]) if (e.aus === aus) { this.eingang.delete(schluessel(e.a, e.i)); const L = this.je.get(e.a); L.splice(L.indexOf(e), 1); if (this.db) try { await wart(this._fach('eingang', 'readwrite').delete(`${e.a}/${e.i}`)); } catch { /* beim nächsten Mal */ } n++; } this._zaehle(); this.melde?.(this.kurz()); return n; }); }
  /** Herzen, Kleinigkeiten und Welt genau wie in diesem Schnitt */
  setze(S) { return this._der_reihe(async () => { const H = lies((await entpacke(S.herzen)) || '[]') || [], K = lies((await entpacke(S.sonst)) || '{}') || {}; this.herzen.clear(); if (this.db) try { const t = this.db.transaction(['herzen'], 'readwrite'), s = t.objectStore('herzen'); s.clear(); for (const [k, h, z] of H) { this.herzen.set(k, { h, t: z }); s.put({ h, t: z }, k); } await fertig(t); } catch { return false; } else for (const [k, h, z] of H) this.herzen.set(k, { h, t: z }); for (const k of KLEINES) await this._sonst(k, K[k] ?? null); const O = S.orte && lies((await entpacke(S.orte)) || ''); return Array.isArray(O) ? this._weltIst(O) : true; }); }
}

/** Ein Ort trägt keine Uhrzeit; seine Epoche ordnet ihn ein */
export const ortEintrag = (o, t = 0) => (o && typeof o === 'object' && typeof o.id === 'string' && /^[a-z0-9]{1,16}$/i.test(o.id) && o.E && Array.isArray(o.E.schichten) ? { a: 'ort', i: o.id, t: t || Number(o.t) || 0, n: o.name, v: o.von, e: Number(o.e) || 0, q: Number(o.note) || 0, d: o } : null);
/** Ein Werk, wie der Rechenfaden es schickt ({ h: Bereich/Fingerabdruck, p, f, k, n, r }), als Eintrag */
export const werkEintrag = (x, t = 0) => (typeof x?.h === 'string' && /^[a-z]{3,9}\/[a-z0-9]{3,20}$/.test(x.h) && Array.isArray(x.f) ? { a: 'werk', i: x.h, t, q: Number(x.n) || 0, ...(x.name ? { n: x.name } : {}), ...(x.von ? { v: x.von } : {}), ...(x.e ? { e: x.e } : {}), d: { h: x.h, p: x.p, f: x.f, k: x.k, n: x.n, ...(x.r ? { r: x.r } : {}) } } : null);
/** Wie viel von jedem Bereich in eine Probe für den Architekten kommt */
export const TEILE = [['form', 0.3], ['koerper', 0.24], ['gebilde', 0.2], ['bauwerk', 0.12], ['wesen', 0.1], ['mensch', 0.04]];
