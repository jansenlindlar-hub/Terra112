// Die Werkbank: Hier bestellt die App Töne, Räume und Geräusche. Gerechnet wird im Werkzeugfaden (faden.js), aufgehoben hier.
//
// Zwei Fäden, aber nur so lange, wie es etwas zu tun gibt: einer für alles, was gleich erklingen soll, einer für den
// Komponisten, der lange an einem Stück sitzt. Geht das nicht, wird im Hauptprogramm gerechnet, ein Auftrag nach dem anderen.

import { lage, schluessel } from './instrumente.js';

const GRENZE = 36e6, GRENZE_G = 24e6;                                                        // so viel Speicher dürfen gerechnete Töne und Geräusche belegen (Bytes)
export class Werkbank {
  /** @param {AudioContext} ctx */
  constructor(ctx) { this.c = ctx; this.nr = 0; this.wartet = new Map(); this.f = {}; this.T = new Map(); this.G = new Map(); this.bytes = this.bytesG = 0; this.ohne = typeof Worker === 'undefined'; this.reihe = Promise.resolve(); this.zu = false; }

  _faden(wer) { if (this.f[wer]) return this.f[wer]; const w = (this.f[wer] = new Worker(new URL('./faden.js', import.meta.url), { type: 'module', name: `musik-${wer}` })); w.offen = 0; w.onmessage = ({ data: m }) => { const q = this.wartet.get(m.id); if (!q) return; this.wartet.delete(m.id); w.offen--; if (m.fehler) q.nein(new Error(m.fehler)); else q.ja(m.w); this._raeume(wer); }; w.onerror = (e) => { e.preventDefault?.(); this.ohne = true; this.f[wer] = null; for (const [id, q] of [...this.wartet]) if (q.w === w) { this.wartet.delete(id); this._selbst(q.auftrag).then(q.ja, q.nein); } }; return w; }
  /** Ein Faden, der eine Weile nichts zu tun hatte, gibt seinen Speicher zurück */
  _raeume(wer) { const w = this.f[wer]; clearTimeout(w?.uhr); if (w && !w.offen) w.uhr = setTimeout(() => { if (this.f[wer] === w && !w.offen) { w.terminate(); this.f[wer] = null; } }, wer === 'zucht' ? 4000 : 25000); }
  tu(auftrag, wer = 'klang') { if (this.zu) return Promise.resolve(null); if (this.ohne) return this._selbst(auftrag); return new Promise((ja, nein) => { let w; try { w = this._faden(wer); } catch { this.ohne = true; this._selbst(auftrag).then(ja, nein); return; } const id = ++this.nr; w.offen++; clearTimeout(w.uhr); this.wartet.set(id, { ja, nein, w, auftrag }); w.postMessage({ ...auftrag, id }); }); }
  _selbst(q) { const p = this.reihe.then(() => new Promise((r) => setTimeout(r, 12))).then(async () => { const { TU } = await import('./faden.js'); return TU[q.tu](q)[0]; }); this.reihe = p.catch(() => {}); return p; }

  _puffer(D, sr) { const b = this.c.createBuffer(D.length, D[0].length, sr); D.forEach((d, i) => (b.copyToChannel ? b.copyToChannel(d, i) : b.getChannelData(i).set(d))); return b; }
  /** Ein Ton eines Instruments. @returns {Promise<{ b: AudioBuffer, f, a, e, los }>} Schleife von a bis e (s), wenn es ein gehaltener Ton ist */
  ton(i, p, m) { const k = schluessel(i, p, m); let q = this.T.get(k); if (q) { this.T.delete(k); this.T.set(k, q); return q; } q = this.tu({ tu: 'ton', i, p, m: lage(i, m) }).then((G) => { if (!G) return null; const n = G.D.length * G.D[0].length * 4, o = { b: this._puffer(G.D, G.sr), f: G.f, a: G.a, e: G.b, los: G.los, n, stereo: G.D.length > 1 }; q.fertig = o; this.bytes += n; this._schlank(); return o; }); this.T.set(k, q); q.catch(() => this.T.delete(k)); return q; }
  /** Schon da? Dann sofort, sonst null */
  da(i, p, m) { return this.T.get(schluessel(i, p, m))?.fertig || null; }
  _schlank() { if (this.bytes < GRENZE) return; for (const [k, q] of this.T) { if (!q.fertig || q.fertig.fest) continue; this.bytes -= q.fertig.n; this.T.delete(k); if (this.bytes < GRENZE * 0.8) break; } }
  raum(name, gross = 1) { const k = `r|${name}|${gross}`; let q = this.G.get(k); if (!q) { q = this.tu({ tu: 'raum', name, sr: this.c.sampleRate, gross }).then((R) => { q.fertig = R && this._puffer(R.D, R.sr); return q.fertig; }); this.G.set(k, q); q.catch(() => this.G.delete(k)); } return q; }
  /** Ein Geräusch der Tiefe, v: Fassung. @returns {Promise<AudioBuffer>} */
  geraeusch(name, v = 0) { const k = `g|${name}|${v}`; let q = this.G.get(k); if (!q) { q = this.tu({ tu: 'geraeusch', name, v }).then((R) => { q.fertig = R && this._puffer(R.D, R.sr); if (R) { q.n = R.D.length * R.D[0].length * 4; q.wann = this.c.currentTime; this.bytesG += q.n; if (this.bytesG > GRENZE_G) this._schlankG(); } return q.fertig; }); this.G.set(k, q); q.catch(() => this.G.delete(k)); } return q; }
  geraeuschDa(name, v = 0) { const q = this.G.get(`g|${name}|${v}`); if (q) q.wann = this.c.currentTime; return q?.fertig || null; }
  /** Was am längsten niemand gehört hat, wird vergessen; es lässt sich jederzeit neu rechnen */
  _schlankG() { const L = [...this.G].filter(([k, q]) => k[0] === 'g' && q.fertig && q.fertig.duration < 12).sort((a, b) => a[1].wann - b[1].wann); for (const [k, q] of L) { if (this.bytesG < GRENZE_G * 0.8) break; this.bytesG -= q.n; this.G.delete(k); } }
  /** Gibt den Speicher aller Töne frei (sie kommen wieder, wenn sie gebraucht werden) */
  leere() { for (const [k, q] of this.T) if (q.fertig && !q.fertig.fest) { this.bytes -= q.fertig.n; this.T.delete(k); } }
  noten(g) { return this.tu({ tu: 'noten', g }); }
  zuechte(o) { return this.tu({ tu: 'zuechte', ...o }, 'zucht'); }
  /** Ein gemeinsames Lied (gemeinsam.js: chor). Dauert länger, darum nur mit eigenem Faden. @returns {Promise<{ b, dauer, silben, schlaege }|null>} */
  async chor(o) { if (this.ohne) return null; const L = await this.tu({ tu: 'chor', ...o }, 'zucht'); return L && { b: this._puffer([L.d], L.sr), dauer: L.d.length / L.sr, silben: L.silben, schlaege: L.schlaege }; }
  /** Das Geläut, wenn etwas fertig ist; bleibt liegen, bis der Platz gebraucht wird */
  richtfest(o) { const k = `g|fest ${o.was} ${o.grund} ${o.skala}|0`; let q = this.G.get(k); if (!q) { q = this.tu({ tu: 'richtfest', ...o }, this.ohne ? 'klang' : 'zucht').then((R) => { q.fertig = R && this._puffer(R.D, R.sr); if (R) { q.n = R.D.length * R.D[0].length * 4; q.wann = this.c.currentTime; this.bytesG += q.n; if (this.bytesG > GRENZE_G) this._schlankG(); } return q.fertig; }); this.G.set(k, q); q.catch(() => this.G.delete(k)); } return q; }
  async lied(o) { const L = await this.tu({ tu: 'lied', ...o }); return L && { b: this._puffer([L.d], L.sr), dauer: L.d.length / L.sr, silben: L.silben }; }
  ende() { this.zu = true; for (const k in this.f) { clearTimeout(this.f[k]?.uhr); this.f[k]?.terminate(); this.f[k] = null; } for (const q of this.wartet.values()) q.ja(null); this.wartet.clear(); this.T.clear(); this.G.clear(); this.bytes = 0; }
}
