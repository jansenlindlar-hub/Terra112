// Die Aufnahmen: echte Instrumente, Ton für Ton (assets/library/musik, gebaut von tools/assets/scripts/musik-pack.py).
//
// Ein Instrument ist eine Datei von 50 bis 700 KB, in der seine Töne hintereinanderliegen. Sie wird einmal geholt und bleibt gepackt
// liegen; ausgepackt wird nur der Ton, den ein Stück wirklich braucht, und zwar in der Abtastrate, in der er in der Datei steht
// (16 bis 44 kHz). Ein Stück kommt so mit der Hälfte des Speichers aus, den es bei 48 kHz bräuchte.
//
// Dekodierer sind sich nicht einig, ob sie den Vorlauf einer MP3-Datei abschneiden (bis zu 1105 Abtastwerte). Darum wird nach dem
// Auspacken gemessen, wo der Ton einsetzt, und mit dem Manifest verglichen; um den Unterschied verschiebt sich auch die Schleife.
//
// Fehlt etwas – kein Netz beim ersten Start, eine Datei ist weg, der Dekodierer mag nicht –, kommt null zurück, und die Werkbank
// rechnet einen Ersatz (instrumente.js: probe). Nach einer Weile wird es noch einmal versucht.

import { KLEIN } from '../../../core/geraet.js';

const GEDULD = 9000, WIEDER = 30000, ZUGLEICH = 3, GEPACKT = KLEIN ? 2.5e6 : 7e6, VORLAUF = 0.07;            // ms Wartezeit, ms bis zum nächsten Versuch, Dekodierer nebeneinander, Bytes gepackter Dateien, s
const VORLAEUFE = [0, 529, 576, 1105, 1681];                                                    // so viele Abtastwerte bleiben je nach Dekodierer vorn stehen (529 vom Entpacken, 576 vom Packen)
const FREI = 5.5;                                                                            // weiter als so viele Halbtöne wird keine Aufnahme umgestimmt, es sei denn, das Verzeichnis erlaubt mehr (Wassertropfen)

/** Holt das Verzeichnis (ohne Kennung) oder die gepackten Töne eines Instruments aus der Bibliothek der App */
async function holen(id = null) {
  const B = await import('../../../library/library.js'); if (!id) return B.loadFiles('musik');
  const q = B.fileUrl('musik', id, 'audio'); return q && typeof q !== 'string' ? q.arrayBuffer() : B.loadBytes('musik', id, 'audio');
}
const frist = (p, ms) => new Promise((ja, nein) => { const u = setTimeout(() => nein(new Error('dauert zu lange')), ms); p.then((x) => { clearTimeout(u); ja(x); }, (e) => { clearTimeout(u); nein(e); }); });

export class Aufnahmen {
  /** @param {BaseAudioContext} ctx @param {Function} hole (id | null) → Promise: Manifest oder ArrayBuffer; für Prüfungen austauschbar */
  constructor(ctx, hole = holen) { this.c = ctx; this.hole = hole; this.I = new Map(); this.roh = new Map(); this.rohBytes = 0; this.da = false; this.offen = 0; this.warte = []; this.aus = new Map(); this.zahl = new Map(); }

  /** Liest das Verzeichnis, einmal. @returns {Promise<boolean>} gibt es die Bibliothek? */
  bereit() {
    if (this.da) return Promise.resolve(true); if (this.laedt) return this.laedt; if (!this._kann() || performance.now() < (this.nein || 0)) return Promise.resolve(false);
    this.laedt = frist(Promise.resolve().then(() => this.hole(null)), GEDULD).then((m) => { for (const e of m?.items || []) if (Array.isArray(e.meta?.toene) && e.files?.audio) this.I.set(e.id, { id: e.id, sr: e.meta.sr, k: e.meta.k, toene: e.meta.toene, namen: e.meta.namen || null, frei: e.meta.frei || FREI }); this.da = this.I.size > 0; if (!this.da) this.nein = performance.now() + WIEDER; return this.da; }, () => { this.nein = performance.now() + WIEDER; return false; }).finally(() => { this.laedt = null; });
    return this.laedt;
  }
  _kann() { return typeof this.c?.decodeAudioData === 'function' || typeof OfflineAudioContext !== 'undefined'; }

  /**
   * Welche Aufnahme passt? @param {string} name Instrument @param {number|string} m Tonhöhe (60 = c1) oder der Name eines Schlags @param {number} nr der wievielte Anschlag: Gibt es zu einem Ton mehrere Aufnahmen, wechseln sie sich ab
   * @returns {{ k: string, I: object, j: number }|null}
   */
  wo(name, m, nr = 0) {
    const I = this.I.get(name); if (!I) return null; if (I.namen) { const j = I.namen.indexOf(m); return j < 0 ? null : { k: `${name}|${j}`, I, j }; }
    let b = 99; for (const t of I.toene) b = Math.min(b, Math.abs(t[0] - m)); if (b > I.frei) return null; const L = []; I.toene.forEach((t, j) => { if (Math.abs(t[0] - m) <= b + 0.4) L.push(j); }); const j = L[Math.abs(Math.round(nr)) % L.length]; return { k: `${name}|${j}`, I, j };
  }
  /** Liegt die Datei dieses Instruments schon da? */
  liegt(name) { return this.roh.has(name); }

  /** Die gepackten Töne eines Instruments */
  _datei(id) {
    const alt = this.roh.get(id); if (alt) { this.roh.delete(id); this.roh.set(id, alt); return Promise.resolve(alt); } let q = this.aus.get(id); if (q) return q; const I = this.I.get(id); if (performance.now() < (I.nein || 0)) return Promise.resolve(null);
    q = frist(Promise.resolve().then(() => this.hole(id)), GEDULD).then((b) => { if (!b?.byteLength) throw new Error(`${id} fehlt`); this.roh.set(id, b); this.rohBytes += b.byteLength; for (const [k, x] of this.roh) { if (this.rohBytes <= GEPACKT || k === id) break; this.roh.delete(k); this.rohBytes -= x.byteLength; } return b; }).catch((e) => { I.nein = performance.now() + WIEDER; console.info('[musik]', e?.message || e); return null; }).finally(() => this.aus.delete(id)); this.aus.set(id, q); return q;
  }
  /**
   * Was der Dekodierer vorn stehen lässt (s). Ist ein Ton genau so lang wie in der Datei, wurde alles abgeschnitten. Sonst ist es immer dieselbe Zahl
   * von Abtastwerten; gemessen wird sie an Tönen, die plötzlich einsetzen, und gilt dann auch für die, die erst langsam kommen. Verhört sich die Messung
   * an einem Tropfen, zählt die Mehrheit.
   */
  _versatz(b, ein, dauer) {
    if (b.duration - dauer < 0.008) return 0; const sr = b.sampleRate; if (ein > 0.05 && this.lag !== undefined) return this.lag / sr; const v = vorlauf(b, ein) * sr, k = VORLAEUFE.reduce((x, y) => (Math.abs(y - v) < Math.abs(x - v) ? y : x)); if (Math.abs(k - v) >= 0.006 * sr) return (this.lag ?? Math.min(v, VORLAUF * sr)) / sr;
    this.zahl.set(k, (this.zahl.get(k) || 0) + 1); this.lag = [...this.zahl].sort((x, y) => y[1] - x[1])[0][0]; return this.lag / sr;
  }
  /** Nie mehr als ein paar Töne zugleich auspacken: Sonst steigt der Speicher in Spitzen */
  async _reihe(f) { if (this.offen >= ZUGLEICH) await new Promise((r) => this.warte.push(r)); this.offen++; try { return await f(); } finally { this.offen--; this.warte.shift()?.(); } }
  /** Der Dekodierer liefert in der Abtastrate des Kontexts, der ihn ruft. Darum ein stiller Kontext je Rate */
  _dekodiere(bytes, I, wie) {
    const mit = (c) => new Promise((ja, nein) => { const q = c.decodeAudioData(bytes.slice(0), ja, nein); q?.then?.(ja, nein); }); this.still ||= new Map(); let c = this.still.get(I.sr); if (c === undefined) { try { c = new OfflineAudioContext(I.k, 1, I.sr); } catch { c = null; } this.still.set(I.sr, c); }
    const P = c ? mit(c).catch(() => mit(this.c)) : mit(this.c); return KLEIN && wie !== 'breit' ? P.then((b) => this._einkanal(b, wie === 'ort' ? 0.5 : 1)) : P;
  }

  /**
   * Auf Telefonen genügt ein Kanal je Ton: Seinen Platz im Raum bekommt er ohnehin erst auf der Bühne (spiele.js). Genommen wird der lautere, auf die Stärke beider gebracht (teil 1: für den
   * Panoramaregler, 0.5: für Quellen mit einem Ort im Raum); addierte man beide, löschten sich bei Flügel und Harfe einzelne Obertöne aus
   */
  _einkanal(b, teil) {
    if (!b || b.numberOfChannels < 2) return b; const n = b.length, X = [b.getChannelData(0), b.getChannelData(1)], E = X.map((d) => { let s = 0; for (let i = 0; i < n; i += 3) s += d[i] * d[i]; return s; }), i = E[1] > E[0] ? 1 : 0, k = Math.sqrt((teil * (E[0] + E[1])) / (E[i] || 1)), neu = this.c.createBuffer(1, n, b.sampleRate), z = neu.getChannelData(0), x = X[i]; for (let j = 0; j < n; j++) z[j] = x[j] * k; return neu;
  }

  /**
   * Packt einen Ton aus. @param {{ I, j }} w von wo()
   * @returns {Promise<{ b: AudioBuffer, f: number, m: number, v: number, von: number, a: number, e: number, ein: number, n: number, stereo: boolean, echt: true }|null>}
   *   f: Grundton (Hz), v: Faktor auf −23 LUFS, von: so weit hinten beginnt der Ton im Puffer, a, e: Schleife (s; 0: keine), ein: bis zum Einsatz (s), n: Bytes
   */
  async ton({ I, j }, wie = 'ton') {
    const [m, o, n, dauer, ein, a, e, g] = I.toene[j], D = await this._datei(I.id); if (!D) return null;
    try { const b = await this._reihe(() => frist(this._dekodiere(D.slice(o, o + n), I, wie), GEDULD)); if (!b?.length) return null; const v = this._versatz(b, ein, dauer); return { b, f: 440 * 2 ** ((m - 69) / 12), m, v: 10 ** (g / 20), von: v, a: e ? a + v : 0, e: e ? Math.min(e + v, b.duration) : 0, ein, n: b.length * b.numberOfChannels * 4, stereo: b.numberOfChannels > 1, echt: true }; } catch (x) { console.info('[musik]', I.id, x?.message || x); return null; }
  }
}
/** Um wie viel später als in der Datei setzt der Ton ein (s)? Gemessen wie beim Packen: Stärke in Schritten von 2 ms, −26 dB unter der größten */
export function vorlauf(b, ein) {
  const w = Math.max(1, Math.floor(b.sampleRate * 0.002)), n = Math.floor(b.length / w), E = new Float32Array(n); for (let k = 0; k < b.numberOfChannels; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) { let s = 0; for (let q = i * w; q < i * w + w; q++) s += d[q] * d[q]; E[i] += s; } }
  let x = 0; for (const y of E) if (y > x) x = y; if (!(x > 0)) return 0; x *= 10 ** -2.6; let i = 0; while (E[i] <= x) i++; return Math.max(0, (i * w) / b.sampleRate - ein);
}
