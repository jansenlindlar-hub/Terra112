// Die Werkbank: Hier bestellt die App Töne, Räume, Geräusche und Partituren.
//
// Töne kommen aus Aufnahmen (aufnahmen.js); fehlt eine, wird ein Ersatz gerechnet, damit nie eine Stimme schweigt. Alles Gerechnete
// entsteht im Werkzeugfaden (faden.js): zwei Fäden, aber nur so lange, wie es etwas zu tun gibt – einer für alles, was gleich erklingen
// soll, einer für den Komponisten, der lange an einem Stück sitzt. Geht das nicht, wird im Hauptprogramm gerechnet, ein Auftrag nach dem
// anderen. Aufgehoben wird, was zuletzt gebraucht wurde, bis die Grenze erreicht ist.

import { Aufnahmen } from './aufnahmen.js';
import { ECHT, GERAEUSCHE } from './geraeusche.js';
import { namen, schluessel, wer } from './instrumente.js';
import { mischung } from './spiele.js';
import { gib, reihe } from '../../../core/faeden.js';
import { KLEIN } from '../../../core/geraet.js';

export const GRENZE = KLEIN ? 23e6 : 46e6, GRENZE_G = KLEIN ? 9e6 : 24e6, GRENZE_ALLE = KLEIN ? 28e6 : 60e6;      // so viel Speicher dürfen ausgepackte Töne, Geräusche und beide zusammen belegen (Bytes). Auf Telefonen sind die Töne einkanalig: gleich viele in der Hälfte
const RUHT = 22;                                                                             // s: So lange bleibt auf Telefonen ein Ton liegen, den niemand mehr spielt
export class Werkbank {
  /** @param {AudioContext} ctx @param {object} o { aufnahmen: eigene Quelle (Prüfungen) } */
  constructor(ctx, { aufnahmen = null } = {}) { this.c = ctx; this.A = aufnahmen || new Aufnahmen(ctx); this.nr = 0; this.wartet = new Map(); this.f = {}; this.T = new Map(); this.G = new Map(); this.bytes = this.bytesG = 0; this.ohne = typeof Worker === 'undefined'; this.reihe = Promise.resolve(); this.zu = false; }

  _faden(art) { if (this.f[art]) return this.f[art]; const w = (this.f[art] = new Worker(new URL('./faden.js', import.meta.url), { type: 'module', name: `musik-${art}` })); w.offen = 0; w.onmessage = ({ data: m }) => { const q = this.wartet.get(m.id); if (!q) return; this.wartet.delete(m.id); w.offen--; if (m.fehler) q.nein(new Error(m.fehler)); else q.ja(m.w); this._raeume(art); }; w.onerror = (e) => { e.preventDefault?.(); this.ohne = true; this.f[art] = null; for (const [id, q] of [...this.wartet]) if (q.w === w) { this.wartet.delete(id); this._selbst(q.auftrag).then(q.ja, q.nein); } }; return w; }
  /** Ein Faden, der eine Weile nichts zu tun hatte, gibt seinen Speicher zurück */
  _raeume(art) { const w = this.f[art]; clearTimeout(w?.uhr); if (w && !w.offen) w.uhr = setTimeout(() => { if (this.f[art] === w && !w.offen) { w.terminate(); this.f[art] = null; } }, art === 'zucht' ? 4000 : 25000); }
  tu(auftrag, art = 'klang') { if (this.zu) return Promise.resolve(null); if (this.ohne) return this._selbst(auftrag); return new Promise((ja, nein) => { let w; try { w = this._faden(art); } catch { this.ohne = true; this._selbst(auftrag).then(ja, nein); return; } const id = ++this.nr; w.offen++; clearTimeout(w.uhr); this.wartet.set(id, { ja, nein, w, auftrag }); w.postMessage({ ...auftrag, id }); }); }
  _selbst(q) { const p = this.reihe.then(() => new Promise((r) => setTimeout(r, 12))).then(async () => { const { TU } = await import('./faden.js'); return TU[q.tu](q)[0]; }); this.reihe = p.catch(() => {}); return p; }

  _puffer(D, sr) { const b = this.c.createBuffer(D.length, D[0].length, sr); D.forEach((d, i) => (b.copyToChannel ? b.copyToChannel(d, i) : b.getChannelData(i).set(d))); return b; }

  // ──────────────────────────────────────────────────────────────────────────────── Töne ──
  /** Einmal besorgen, dann aufheben; das zuletzt Gebrauchte steht hinten */
  _hol(k, f) { if (KLEIN) this._ruhe(); let q = this.T.get(k); if (q) { q.wann = this.c.currentTime; this.T.delete(k); this.T.set(k, q); return q; } q = f().then((G) => { q.wann = this.c.currentTime; if (!G) { this.T.delete(k); return null; } q.fertig = G; this.bytes += G.n; this._schlank(); return G; }); this.T.set(k, q); q.catch(() => this.T.delete(k)); return q; }
  _wo(w, m, nr) { return this.A.da ? this.A.wo(w, namen(w)?.[m] ?? m, nr) : null; }
  _ersatz(w, m) { return this._hol(`e|${schluessel(w, m)}`, () => this.tu({ tu: 'ton', i: w, m }).then((G) => G && { b: this._puffer(G.D, G.sr), f: G.f, v: 1, von: 0, a: G.a || 0, e: G.b || 0, n: G.D.length * G.D[0].length * 4, stereo: G.D.length > 1, echt: false })); }
  /**
   * Ein Ton eines Instruments. @param {string} i Name (instrumente.js), auch 'streicher' oder eine Bank ('trommel', 'stich', 'schauer') @param {number} m Tonhöhe (60 = c1), bei einer Bank die Nummer des Namens @param {number} nr der wievielte Anschlag
   * @returns {Promise<{ b: AudioBuffer, f, v, von, a, e, n, stereo, echt }|null>} f: Grundton (Hz), v: Faktor auf die gemeinsame Lautheit, von: Beginn im Puffer, a, e: Schleife (s; 0: keine)
   */
  async ton(i, m, nr = 0) { const w = wer(i, m); if (await this.A.bereit()) { const q = this._wo(w, m, nr), G = q && (await this._hol(`a|${q.k}`, () => this.A.ton(q))); if (G) return G; } return this.zu ? null : this._ersatz(w, m); }
  /** Eine Aufnahme mit Namen aus einer Bank. @returns {Promise<object|null>} null: gibt es gerade nicht */
  async klang(bank, name) { if (!(await this.A.bereit())) return null; const q = this.A.wo(bank, name); return q ? this._hol(`a|${q.k}`, () => this.A.ton(q, 'ort')) : null; }
  klangDa(bank, name) { const q = this.A.da ? this.A.wo(bank, name) : null; return (q && this._liegt(`a|${q.k}`)) || null; }
  _liegt(k) { const q = this.T.get(k); if (!q?.fertig) return null; q.wann = this.c.currentTime; this.T.delete(k); this.T.set(k, q); return q.fertig; }
  /** Schon da? Dann sofort: die Aufnahme, eine andere Aufnahme desselben Tons oder der Ersatz; sonst null */
  da(i, m, nr = 0) { const w = wer(i, m); for (let j = 0; j < 3 && this.A.da; j++) { const q = this._wo(w, m, nr + j), G = q && this._liegt(`a|${q.k}`); if (G) { if (j) this.ton(i, m, nr).catch(() => {}); return G; } if (!q) break; } return this._liegt(`e|${schluessel(w, m)}`); }
  /** Wie da, nimmt zur Not auch einen Nachbarton (bis weit Halbtöne daneben), der schon bereitliegt. Der richtige wird für das nächste Mal geholt */
  nah(i, m, nr = 0, weit = 7) { const G = this.da(i, m, nr); if (G) return G; this.ton(i, m, nr).catch(() => {}); if (namen(i)) return null; for (let d = 1; d <= weit; d++) for (const x of [m - d, m + d]) { const N = this.da(i, x, nr); if (N) return N; } return null; }
  /** Besorgt mehrere Töne [[Instrument, Tonhöhe]…]. Was nach geduld ms noch fehlt, wird vorläufig gerechnet: Musik beginnt dann schlicht statt gar nicht */
  async toene(L, geduld = 6500) { let u; const alle = Promise.all(L.map(([i, m]) => this.ton(i, m).catch(() => null))), spaet = new Promise((r) => { u = setTimeout(r, geduld, 'spaet'); }), wie = await Promise.race([alle, spaet]); clearTimeout(u); if (wie === 'spaet') await Promise.all(L.filter(([i, m]) => !this.da(i, m)).map(([i, m]) => this._ersatz(wer(i, m), m).catch(() => null))); }
  _schlank() { const g = Math.min(GRENZE, GRENZE_ALLE - this.bytesG); if (this.bytes < g) return; for (const [k, q] of this.T) { if (!q.fertig || q.fertig.fest) continue; this.bytes -= q.fertig.n; this.T.delete(k); if (this.bytes < g * 0.8) break; } }
  /** Alle paar Sekunden: Was seit RUHT niemand gespielt hat, geht. Wird es wieder gebraucht, packt es der Dekodierer in wenigen Millisekunden neu aus */
  _ruhe() { if (this._ruht) return; this._ruht = setInterval(() => { const t = this.c.currentTime; for (const [k, q] of this.T) { if (!q.fertig || q.fertig.fest || t - (q.wann ?? t) < RUHT) continue; this.bytes -= q.fertig.n; this.T.delete(k); } if (!this.T.size) { clearInterval(this._ruht); this._ruht = 0; } }, 5000); this._ruht?.unref?.(); }
  /** Gibt den Speicher aller Töne frei (sie kommen wieder, wenn sie gebraucht werden) */
  leere() { for (const [k, q] of this.T) if (q.fertig && !q.fertig.fest) { this.bytes -= q.fertig.n; this.T.delete(k); } }

  // ──────────────────────────────────────────────────────────────── Räume und Geräusche ──
  _holG(k, f) { let q = this.G.get(k); if (q) return q; q = f().then((b) => { q.fertig = b; if (b && k[0] === 'g') { q.n = b.length * b.numberOfChannels * 4; q.wann = this.c.currentTime; this.bytesG += q.n; if (this.bytesG > GRENZE_G) this._schlankG(); this._schlank(); } return b; }); this.G.set(k, q); q.catch(() => this.G.delete(k)); return q; }
  /** Wie ein Raum antwortet (stile.js: RAEUME, raeume.js). gross: Größe, sr: Abtastrate, wenn es nicht die der App ist */
  raum(name, gross = 1, sr = this.c.sampleRate) { return this._holG(`r|${name}|${gross}|${sr}`, () => this.tu({ tu: 'raum', name, sr, gross }).then((R) => R && this._puffer(R.D, R.sr))); }
  _fassung(name, v) { return `g|${name}|${ECHT[name] ? v % ECHT[name].length : v}`; }
  /** Ein Geräusch der Tiefe, v: Fassung. @returns {Promise<AudioBuffer>} */
  geraeusch(name, v = 0) { return this._holG(this._fassung(name, v), async () => (ECHT[name] && (await this._echt(ECHT[name][v % ECHT[name].length], name).catch(() => null))) || this.tu({ tu: 'geraeusch', name, v }).then((R) => R && this._puffer(R.D, R.sr))); }
  geraeuschDa(name, v = 0) { const q = this.G.get(this._fassung(name, v)); if (q) q.wann = this.c.currentTime; return q?.fertig || null; }
  /** Eine Aufnahme als Geräusch: vorn zugeschnitten, so laut wie das gerechnete, wahlweise langsamer */
  async _echt([bank, n, tempo = 1], name) { if (!(await this.A.bereit())) return null; const q = this.A.wo(bank, n), G = q && (await this.A.ton(q, 'breit')); if (!G) return null; const a = Math.round(G.von * G.b.sampleRate), k = G.v * 10 ** ((GERAEUSCHE[name].l + 23) / 20); return this._puffer(Array.from({ length: G.b.numberOfChannels }, (_, i) => G.b.getChannelData(i).subarray(a).map((x) => x * k)), Math.round(G.b.sampleRate * tempo)); }
  /** Was am längsten niemand gehört hat, wird vergessen; es lässt sich jederzeit wiederholen */
  _schlankG() { const L = [...this.G].filter(([k, q]) => k[0] === 'g' && q.fertig && q.fertig.duration < 12).sort((a, b) => a[1].wann - b[1].wann); for (const [k, q] of L) { if (this.bytesG < GRENZE_G * 0.8) break; this.bytesG -= q.n; this.G.delete(k); } }

  // ──────────────────────────────────────────────────────────────── Partituren und Lieder ──
  /** Die Partitur eines Erbguts, Noten als Zahlenfeld (spiele.js: FELD). land: auf Reisen, was unter einem vorbeizieht (landschaft.js), und ab: von welchem Schlag an man die Noten braucht */
  noten(g, land = null) { return this.tu({ tu: 'noten', g, land }); }
  /** Ein neues Stück darf warten: Auf Telefonen sucht der Komponist (bis 120 MB) nicht, während gebaut oder geforscht wird */
  async zuechte(o) { await reihe('zucht'); try { return await this.tu({ tu: 'zuechte', ...o }, 'zucht'); } finally { gib('zucht'); } }
  /** Eine kurze Geste (gesten.js), fertig gemischt; aufheben muss sie, wer sie bestellt (zeichen.js). o: { art, grund, farbe, nr, was } @returns {Promise<{ b: AudioBuffer, echt: boolean }|null>} echt: ganz aus Aufnahmen */
  async zeichen(o) { const P = await this.tu({ tu: 'geste', ...o }); return P && mischung(this, P, { raum: P.raum, nass: P.nass, pg: P.pg, sr: 24000, nach: 2.2 }); }
  /** Das Geläut zum Richtfest; es bleibt liegen, bis der Platz gebraucht wird. o: { grund, farbe, was: Bauwerk } @returns {Promise<AudioBuffer|null>} */
  gelaeut(o) { return this._holG(`g|gelaeut ${o.was} ${o.grund} ${o.farbe}|0`, async () => (await this.zeichen({ ...o, art: 'fest' }))?.b || null); }
  /** Ein gemeinsames Lied (gemeinsam.js: chor). Dauert länger, darum nur mit eigenem Faden. @returns {Promise<{ b, dauer, silben, schlaege }|null>} */
  async chor(o) { return this.ohne ? null : this._begleitet(await this.tu({ tu: 'chor', ...o }, 'zucht')); }
  /** Das Lied einer Person (lied.js) */
  async lied(o) { return this._begleitet(await this.tu({ tu: 'lied', ...o })); }
  /** Stimme und Begleitung in einem Puffer: Die Kehlen sind gerechnet, die Harfe daneben ist eine Aufnahme */
  async _begleitet(L) { if (!L || this.zu) return null; const b = L.P ? (await mischung(this, L.P, { sr: L.sr, nass: 0, pg: L.pg, nach: 1.5 }).catch(() => null))?.b : null; if (b) { const x = b.getChannelData(0), y = b.getChannelData(1), d = L.d, n = Math.min(d.length, x.length); for (let i = 0; i < n; i++) d[i] += (x[i] + y[i]) * 0.5; } return { b: this._puffer([L.d], L.sr), dauer: L.d.length / L.sr, silben: L.silben, schlaege: L.schlaege || [] }; }
  ende() { this.zu = true; clearInterval(this._ruht); for (const k in this.f) { clearTimeout(this.f[k]?.uhr); this.f[k]?.terminate(); this.f[k] = null; } for (const q of this.wartet.values()) q.ja(null); this.wartet.clear(); this.T.clear(); this.G.clear(); this.bytes = this.bytesG = 0; }
}

const GETEILT = new WeakMap();
/**
 * Eine Werkbank für alle, die im selben Kontext spielen: die Musik der Orte, die der Reisen, die von GENESIS. Was zwei brauchen, liegt so nur einmal im Speicher, und die Grenze
 * gilt für alle zusammen. Wer fertig ist, gibt sie zurück, der Letzte räumt auf. @returns {{ bank: Werkbank, zurueck: function(): void }}
 */
export function leihe(ctx) { let q = GETEILT.get(ctx); if (!q) GETEILT.set(ctx, (q = { bank: new Werkbank(ctx), n: 0 })); q.n++; let mein = true; return { bank: q.bank, zurueck() { if (!mein) return; mein = false; if (--q.n) return; GETEILT.delete(ctx); q.bank.ende(); } }; }
