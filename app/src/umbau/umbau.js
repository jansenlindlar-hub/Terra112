// Der Umbau: GENESIS schreibt am Quelltext von TERRA – am eigenen und an dem der ganzen App. Diese Datei führt Buch,
// verteilt Rechenzeit und legt fest, welche Fassung beim nächsten Start läuft. Gerechnet wird in faden.js, gestartet in
// boot.js. Beides und diese Datei gehören nicht zum Erbgut.
//
// Drei Arten von Änderungen:
//   gemessen   Der Schiedsrichter hat den Gewinn bestätigt (dasselbe Ergebnis in weniger Zeit, oder mehr Werke in gleicher
//              Zeit). Solche bleiben, bis eine Messung auf diesem Gerät etwas anderes sagt.
//   auf Probe  Freie Griffe irgendwo in der App: Farben, Zahlen in Schattenprogrammen, Abläufe. Was „besser“ wäre, kann
//              hier niemand messen – sie laufen beim nächsten Start mit, und stört nichts, dürfen sie bleiben.
//   gemocht    Was der Mensch gelobt hat, bleibt für immer; was er ablehnt, kommt nie wieder.
// Von den überstandenen, aber nie gelobten Änderungen leben höchstens FREIE zugleich: Kommt eine dazu, geht die älteste.
// So entfernt sich die App nie weiter als ein Dutzend ungeprüfter Schritte von dem, was bekannt ist.

import { gib, nimm, schlaefer } from '../core/faeden.js';
import { KLEIN } from '../core/geraet.js';
import VORFAHREN from './vorfahren.js';
import { hash } from './kennung.js';

const FREIE = 12, JE_START = 3, STUFEN = 48, stufe = (ms) => Math.min(STUFEN - 1, Math.max(0, Math.round(8 * Math.log2(Math.max(0.25, ms) / 0.25)))), wert = (k) => 0.25 * 2 ** (k / 8);
const leer = () => ({ v: 1, an: true, bank: { v: 1, fest: VORFAHREN.fest.map((c) => ({ ...c, herkunft: 'labor' })) }, vorfahr: hash(JSON.stringify(VORFAHREN.fest)), eigen: [], probe: null, tabu: [], lern: {}, chronik: [], bilanz: {}, bilder: {}, starts: 0, geht: undefined });

export class Umbau {
  constructor({ boot = globalThis.__umbau, wall = () => Date.now(), worker = undefined } = {}) { Object.assign(this, { boot, wall, _worker: worker }); this.s = leer(); this.faden = null; this.teil = 0; this.runde = null; this.versuch = null; this.fertig = null; this.grund = boot ? '' : 'kein Startcode'; this._on = new Set(); this._h = {}; }
  on(fn) { this._on.add(fn); return () => this._on.delete(fn); }
  _sag(t) { for (const fn of [...this._on]) { try { fn(t); } catch { /* der Zuhörer ist schuld */ } } }
  get lauf() { return this.boot?.lauf || { art: 'original' }; }

  /** Nur für die Anzeige: das Gedächtnis schon zeigen, bevor der Umbau anläuft (start liest es noch einmal) */
  async zeig() { if (this.laeuft || !this.boot) return; try { const s = await this.boot.hole('stand'); if (!this.laeuft && s?.v === 1) { this.s = { ...leer(), ...s, bank: s.bank || leer().bank }; this._sag('stand'); } } catch { /* ohne Speicher nichts zu zeigen */ } }

  /** Nach dem Start der App, sobald sie ruhig läuft */
  async start() {
    const b = this.boot; if (!b || this.laeuft) return; this.laeuft = true; let s = null; try { s = await b.hole('stand'); } catch { this.grund = 'kein dauerhafter Speicher'; } if (s?.v === 1) this.s = { ...leer(), ...s, bank: s.bank || leer().bank }; const S = this.s, m = b.merk(); S.starts++;
    // Verschwand die Seite beim letzten Mal mitten im Weben, fehlte wohl der Speicher. Nach dem zweiten Mal webt dieses Gerät nur noch im Nachtmodus.
    if (S.webF !== b.fassung) { S.webF = b.fassung; S.webtod = Math.min(1, S.webtod || 0); } if (this._marke()) { S.webtod = (S.webtod || 0) + 1; this._note('gestorben', 'beim Weben'); this._marke(false); }
    globalThis.addEventListener?.('pagehide', () => this._marke(false)); globalThis.document?.addEventListener?.('visibilitychange', () => this._marke(!!this.faden && !this.nacht && !document.hidden));
    // Eine neuere App bringt neue Fundstücke aus dem Labor mit. Was schon da ist, bleibt.
    const v = leer(); if (S.vorfahr !== v.vorfahr) { S.vorfahr = v.vorfahr; const da = new Set(S.bank.fest.map((c) => c.id + c.path)); S.bank.fest = [...v.bank.fest.filter((c) => !da.has(c.id + c.path)), ...S.bank.fest.filter((c) => c.herkunft !== 'labor' || v.bank.fest.some((x) => x.id === c.id))]; S.nachgemessen = null; }
    if (m.aus && m.aus.t !== S.ausT) this._gestoert(m.aus);
    // Ist die Seite gestorben, während eine Fassung geprüft wurde, wird diese nicht noch einmal versucht
    if (S.offen) { (S.bank.getan ||= []).push(S.offen.id); S.offen = null; }
    if (S.geht !== null || S.gehtF !== b.fassung) { S.geht = await b.geht(); S.gehtF = b.fassung; } if (S.geht) { this.grund = S.geht; this._sag('stand'); return; }
    schlaefer(() => { if (this.faden && !this.nacht) this._stop(); }, () => { if (!this.nacht) this._plane(); }); b.on((d) => { if (d.t === 'überstanden') this._ueberstanden(); }); if (this.lauf.ruhig) this._ueberstanden();
    await this._merken(); this._sag('stand'); if (S.an && !this.hold) { if (this.nacht) this._los(); else this._plane(); } else if (!S.an && m.id) await b.annehmen(null);
  }

  // ── Der Faden
  _los() {
    if (this.faden || !this.laeuft || this.grund || !this.s.an || this.hold) return;
    if (!this.nacht) { if (KLEIN || this.s.webtod >= 2) return; /* Weben braucht gemessen bis zu 325 MB. Auf Telefonen geht das nur im Nachtmodus, wenn die Welt ruht */ if (!this._ruhig() || !nimm('umbau')) { this._spaeter ||= setTimeout(() => { this._spaeter = null; this._plane(); }, 5e3); return; } }
    let w; try { w = this._worker ? this._worker() : new Worker(new URL('./faden.js', import.meta.url), { type: 'module', name: 'umbau' }); } catch (e) { this.grund = String(e?.message || e).slice(0, 80); return; } this.faden = w; this.seit = this.wall(); if (!this.nacht) this._marke(true);
    w.onmessage = (e) => this._post(e.data); w.onerror = (e) => { e.preventDefault?.(); this._note('fehler', String(e.message || 'Faden').slice(0, 120)); this._stop(); };
    const z = this.s.nachgemessen === this.boot.fassung ? [] : [...new Set(this.s.bank.fest.map((c) => c.ziel))]; this.misst = this.nacht; w.postMessage({ t: 'start', root: this.boot.root, fassung: this.boot.fassung, teil: this.teil, bank: this.s.bank, stadt: 'zurich', rechnen: this.nacht, nachmessen: z });
  }
  /** Kommt fünf Minuten lang nichts, hängt eine Fassung: Faden beenden, diese Fassung auslassen, weitermachen */
  wache() { if (!this.faden || this.teil <= 0) { this.zuletzt = this.wall(); return; } if (this.wall() - (this.zuletzt || this.seit) < 300e3 + 6e3 / this.teil) return; if (this.versuch) (this.s.bank.getan ||= []).push(this.versuch.id); this._note('hängt', this.versuch ? `${this.versuch.path} ${this.versuch.was}` : ''); this._stop(); this._los(); }
  _stop() { gib('umbau'); if (this.faden) this._marke(false); this.faden?.terminate(); this.faden = null; this.versuch = null; this.runde = null; }
  /** Merkzettel „es wird gewebt“: Er übersteht nur, wenn die Seite dabei stirbt (auch core/guard.js liest ihn) */
  _marke(an) { const k = 'terra.umbau.webt'; try { if (an === undefined) return !!localStorage.getItem(k); if (an) localStorage.setItem(k, String(this.wall())); else localStorage.removeItem(k); } catch { /* ohne Speicher kein Merkzettel */ } return false; }
  /** Wo die App gerade ist. Weben braucht kurz viel Speicher und Rechenzeit: tagsüber erst, wenn nichts lädt und der Ort eine Weile steht. */
  ort(szene, laedt) { const g = szene === 'orbit' || szene === 'space' ? szene : 'welt'; if (g !== this._ort || laedt) { this._ort = g; this._ortT = this.wall(); } }
  _ruhig() { return this._ortT === undefined || this.wall() - this._ortT > (this._ort === 'orbit' ? 4e3 : 40e3); }
  /**
   * Anteil der Rechenzeit (0: Pause). Tagsüber lebt der Faden nur für die paar Sekunden, in denen er die nächste Fassung webt –
   * er braucht Speicher, den die Welt nötiger hat. Gemessen und gesucht wird im Nachtmodus.
   */
  setTeil(x, nacht = false) {
    if (nacht !== !!this.nacht) { this.nacht = nacht; if (nacht) { this._stop(); this.teil = x; this._los(); return; } this._stop(); }
    if (x === this.teil) return; this.teil = x; this.faden?.postMessage({ t: 'teil', teil: x });
  }
  /** Tagsüber: Ist die nächste Fassung gewebt, ist der Faden fertig */
  _fertig() { if (!this.misst) this._stop(); }

  _post(m) {
    const S = this.s; this.zuletzt = this.wall();
    if (m.t === 'bereit') { this.alle = m.alle; this._warteWagnis = false; this._plane(); } if (m.t === 'runde') { this.runde = m; this.versuch = null; this._sag('runde'); }
    if (m.t === 'versuch') { this.versuch = m; S.offen = { id: m.id, t: this.wall() }; this._bald(); } if (m.t === 'urteil') { S.offen = null; }
    if (m.t === 'bank') { S.bank = m.bank; this.alle = m.alle; S.offen = null; this._bald(); } if (m.t === 'fund') { S.bank = m.bank || S.bank; this._note('fund', `${m.c.path} ${m.c.wo}: ${m.c.was}`); this.neu = true; }
    if (m.t === 'bilanz') { S.bilanz[m.ziel] = m.b && { ...m.b, t0: this.wall() }; S.nachgemessen = this.boot.fassung; } if (m.t === 'verworfen') { this._note('verworfen', m.ziel); this.neu = true; }
    if (m.t === 'bank' && this.neu) { this.neu = false; this._plane(); }
    if (m.t === 'wagnis') { this._warteWagnis = false; S.probe = m.liste.length ? { liste: m.liste, id: null, t: this.wall() } : null; this._webe(); }
    if (m.t === 'gewebe') this._gewebe(m).catch((e) => this._note('fehler', String(e?.message || e).slice(0, 120))); if (m.t === 'fehler') { this._note('fehler', m.text); if (!this.nacht) this._stop(); } if (m.t === 'frisch') { this._stop(); this._los(); } this._sag('stand');
  }

  // ── Welche Fassung soll als Nächstes laufen?
  /** Alle Änderungen in der Reihenfolge, in der sie eingesetzt werden */
  get liste() { return [...this.s.bank.fest, ...this.s.eigen, ...(this.s.probe?.liste || [])]; }
  _plane() {
    if (!this.s.an || !this.laeuft || this.grund) return; const S = this.s;
    // Läuft gerade noch eine Probe, wird erst ihr Ende abgewartet
    if (S.probe?.id && this.lauf.id === S.probe.id && !S.probe.ruhig) { this._fertig(); return; } if (!this.faden) { this._los(); return; } if (!S.probe && !this._warteWagnis) { this._warteWagnis = true; this.faden.postMessage({ t: 'wagnis', n: JE_START, tabu: S.tabu, lern: S.lern }); return; } if (S.probe) this._webe();
  }
  _webe() { const L = this.liste, id = hash(`${this.boot.fassung}\n${L.map((c) => c.id + c.path).join('\n')}`); if (this.boot.merk().id === id) { if (this.s.probe) this.s.probe.id = id; this.fertig = { id, zahl: L.length }; this._fertig(); return; } if (!this.faden) { this._los(); return; } this.faden.postMessage({ t: 'webe', liste: L, id }); }
  async _gewebe(m) {
    const S = this.s, raus = new Map(m.raus || []); if (raus.size) { S.bank.fest = S.bank.fest.filter((c) => !raus.has(c.id)); S.eigen = S.eigen.filter((c) => !raus.has(c.id)); if (S.probe) S.probe.liste = S.probe.liste.filter((c) => !raus.has(c.id)); this._note('raus', [...raus.values()].join(', ').slice(0, 120)); }
    if (!m.g) { await this.boot.annehmen(null); this.fertig = null; this._bald(); this._fertig(); return; } if (S.probe) S.probe.id = m.id; await this._merken(); const ok = await this.boot.annehmen(m.g).catch((e) => { this._note('fehler', String(e?.message || e).slice(0, 100)); return false; }); this.fertig = ok ? { id: m.id, zahl: m.g.zahl, module: m.g.module } : null; if (ok) S.webtod = 0; this._fertig(); this._sag('bereit');
  }

  /** Eine Minute ohne Störung: Die Probe ist bestanden */
  _ueberstanden() {
    const S = this.s, p = S.probe; if (!p || p.id !== this.lauf.id || p.ruhig) { this._plane(); return; } p.ruhig = true; const teuer = this._teuer(); for (const c of p.liste) { const L = (S.lern[c.griff] ||= [0, 0]); L[0]++; if (teuer) S.tabu.push(c.id); else { L[1] += 0.5; S.eigen.push({ ...c, art: 'eigen', seit: this.wall() }); } }
    this._note(teuer ? 'teuer' : 'bestanden', p.liste.map((c) => `${c.path} ${c.wo}: ${c.was}`).join(' | ').slice(0, 400)); S.probe = null; S.tabu = S.tabu.slice(-3000);
    // Höchstens ein Dutzend ohne Lob: Die ältesten gehen, und an ihrer Stelle steht wieder das Original
    for (let frei = S.eigen.filter((c) => !c.lob); frei.length > FREIE; frei.shift()) S.eigen = S.eigen.filter((c) => c !== frei[0]); this._bald(); this._plane(); this._sag('stand');
  }
  /** Der Startcode hat eine Fassung zurückgenommen */
  _gestoert(aus) {
    const S = this.s, p = S.probe; S.ausT = aus.t; if (p && p.id === aus.id) { for (const c of p.liste) { S.tabu.push(c.id); (S.lern[c.griff] ||= [0, 0])[0]++; } this._note('gescheitert', `${aus.grund} – ${p.liste.map((c) => `${c.path} ${c.wo}: ${c.was}`).join(' | ')}`.slice(0, 400)); S.probe = null; return; }
    // Ohne Probe gescheitert: die jüngste Änderung verdächtigen, eine nach der anderen
    const c = S.eigen.filter((x) => !x.lob).pop() || S.eigen.pop() || S.bank.fest[S.bank.fest.length - 1]; if (c) { S.tabu.push(c.id); S.eigen = S.eigen.filter((x) => x !== c); S.bank.fest = S.bank.fest.filter((x) => x.id !== c.id); } this._note('gescheitert', `${aus.grund}${c ? ` – ${c.path} ${c.wo}: ${c.was}` : ''}`.slice(0, 400));
  }

  // ── Kosten im Bild: Rechenzeit der App je Bild, nach Szene, für Original und Umbau getrennt
  bild(szene, sichtbar) { if (!sichtbar || !this.boot) return; const t = performance.now(); queueMicrotask(() => { const h = (this._h[szene] ||= new Uint32Array(STUFEN)); h[stufe(performance.now() - t)]++; if ((this._n = (this._n || 0) + 1) % 1800 === 0) this._buche(); }); }
  _buche() { const k = this.lauf.art === 'umbau' ? 'umbau' : 'original', T = (this.s.bilder[k] ||= {}); for (const z in this._h) { const h = this._h[z], n = h.reduce((a, x) => a + x, 0); if (n < 400) continue; let q = 0, i = 0; while (i < STUFEN - 1 && (q += h[i]) < n / 2) i++; const m = wert(i), a = T[z]; T[z] = a ? [Math.min(1e6, a[0] + n), a[1] + (m - a[1]) * Math.min(0.5, n / (a[0] + n))] : [n, m]; } this._letzte = this._h; this._h = {}; this._bald(); }
  /** Kostet die laufende Fassung deutlich mehr Rechenzeit je Bild als das Original (gleiche Szenen, mehr als ein Fünftel)? */
  _teuer() { const O = this.s.bilder.original || {}, H = this._letzte || this._h; for (const z in H) { const n = H[z].reduce((a, x) => a + x, 0); if (n < 400 || !(O[z]?.[0] > 1500)) continue; let q = 0, i = 0; while (i < STUFEN - 1 && (q += H[z][i]) < n / 2) i++; if (wert(i) > O[z][1] * 1.2 + 0.5) return true; } return false; }

  // ── Was der Mensch tut
  /** Gefällt (1) oder nicht (-1). Was nicht gefällt, fehlt ab dem nächsten Start und kommt nie wieder. */
  urteil(id, v) { const S = this.s, c = S.eigen.find((x) => x.id === id) || S.probe?.liste.find((x) => x.id === id); if (!c) return false; const L = (S.lern[c.griff] ||= [0, 0]); if (v > 0) { c.lob = 1; L[1] += 1; } else { S.tabu.push(c.id); L[1] = Math.max(0, L[1] - 0.5); S.eigen = S.eigen.filter((x) => x !== c); if (S.probe) S.probe.liste = S.probe.liste.filter((x) => x !== c); this._webe(); } this._merken(); this._sag('stand'); return true; }
  /** Aus: Der Faden ist beendet, und läuft gerade ein Umbau, startet die Seite sofort im Original. */
  async setAn(an) { if (an === this.s.an) return; this.s.an = an; if (!an) { this._stop(); await this._merken(); const lief = this.lauf.art === 'umbau'; await this.boot?.annehmen(null); if (lief) this.boot.waehle('original'); } else { this.boot?.waehle('umbau', false); await this._merken(); this._los(); } this._sag('stand'); }
  /** GENESIS insgesamt an oder aus */
  halt(aus) {
    this.hold = aus; if (!this.boot) return; if (aus) { this._stop(); if (this.lauf.art !== 'umbau') return; this.s.halt = true; this.boot.waehle('original', false); this._merken().then(() => setTimeout(() => this.boot.waehle('original'), 500)); return; }
    if (this.s.halt) { this.s.halt = false; this.boot.waehle('umbau', false); this._merken(); } if (this.laeuft) this._plane(); else this.start();
  }
  original() { this.boot?.waehle('original'); }
  starten() { this.boot?.waehle('umbau'); }
  async vergiss() { this._stop(); const lief = this.lauf.art === 'umbau'; this.s = leer(); await this.boot?.annehmen(null).catch(() => {}); await this.boot?.weg('stand').catch(() => {}); await this.boot?.weg('quelle').catch(() => {}); this.boot?.vergiss(); this.fertig = null; if (lief) this.boot.waehle('umbau'); else if (this.laeuft) { this.laeuft = false; if (!this.hold) await this.start(); } }

  _note(art, text) { this.s.chronik.push({ t: this.wall(), art, text }); this.s.chronik = this.s.chronik.slice(-60); }
  _bald() { this._uhr ||= setTimeout(() => { this._uhr = null; this._merken(); }, 4000); }
  async _merken() { try { await this.boot?.lege('stand', structuredClone(this.s)); } catch { /* ohne Speicher kein Gedächtnis */ } }

  report() {
    const S = this.s, m = this.boot?.merk() || {}, B = S.bank; return { moeglich: !!this.boot && !this.grund, grund: this.grund, an: S.an, lauf: this.lauf.art, zahl: this.lauf.zahl || 0, ruhig: !!this.lauf.ruhig, sekunden: this.lauf.sekunden || 0, wahl: m.wahl, aus: m.aus, naechster: m.id && m.id !== this.lauf.id ? this.fertig || { id: m.id } : null, gemessen: B.fest, eigen: S.eigen, probe: S.probe?.liste || [], bilanz: { ...(VORFAHREN.bilanz ? { labor: VORFAHREN.bilanz } : {}), geraet: S.bilanz }, versucht: B.versucht || VORFAHREN.versucht || 0, stufen: B.stufen || VORFAHREN.stufen || {}, module: this.alle || 0, runde: this.runde, versuch: this.versuch, chronik: S.chronik.slice(-20), bilder: S.bilder, webtod: S.webtod || 0, gebremst: this.lauf.gebremst || 0, gehuetet: this.lauf.gehuetet || 0 };
  }
}
