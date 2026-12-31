// Stimmen für alle, die in der Welt etwas zu sagen haben, deutsch und englisch.
//
// Jedes Wesen klingt nach sich selbst: Sprecher, Tonlage und Tempo folgen aus seiner Person, die Färbung aus seiner Laune und
// dem Ort. Man hört, woher jemand spricht, und wie der Raum antwortet. Gerechnet wird in werk.js; was gleich gesagt werden
// könnte, wird schon vorher bereitgelegt, damit niemand auf eine Antwort warten muss.
//
// Geht das nicht (altes Gerät, zu wenig Speicher), spricht das Gerät mit seiner eigenen Stimme, und kann es auch das nicht,
// murmelt es, während der Text zu lesen ist.

import { KLEIN } from '../core/geraet.js';
import { FEST, streu } from './fest.js';
import { laute } from './laute.js';
import { leserDa, leserHolen } from './leser.js';
import { ausgeschrieben } from './ausgeschrieben.js';
import { stuecke } from './natur.js';
import { pause, saetze, stimmungen } from './stimmung.js';
import { lautstaerkeSpur } from '../figur/hoeren.js';

/** Englische Stimmen, nach gemessener Verständlichkeit ausgesucht: Frauen, Männer. Die Listen sind verschieden lang */
export const EN = { f: [12, 344, 783, 381, 236, 417, 77, 874, 691, 582, 128, 545, 710], m: [472, 490, 362, 563, 673, 58, 92, 110, 271, 289, 326, 655, 801, 838] }, EN_TIEF = 472;
/** Sprecher der natürlichen Stimme (natur.js), nach gemessener Grundhöhe: Frauen 167–202 Hz, Männer 97–151 Hz */
export const NATUR = { f: [1, 2, 0, 4, 3], m: [7, 9, 8, 6, 5] };
/** Launen der alten deutschen Männerstimme */
const LAUNE = { froh: 0, zornig: 1, ruhig: 4, traurig: 5, staunt: 6, fluestern: 7 };
const klemm = (x, a, b) => (x < a ? a : x > b ? b : x);
/** Bis NAH Meter klingt jede Stimme gleich laut (die Kamera steht ja ein Stück hinter der Figur), danach nimmt sie mit FERN ab */
const NAH = 6, FERN = 1.9;
/** Für das Murmeln (Stimme._murmeln): die drei Hohlräume von Mund und Rachen (Hz), wenn die Lippen fast zu sind und bei fünf nachlässigen Selbstlauten */
const ZU = [290, 1050, 2250], MUND = [[480, 1420, 2450], [430, 900, 2500], [600, 1200, 2550], [430, 1700, 2550], [350, 850, 2350]];

/** Auf Telefonen und Tablets (KLEIN) liegt höchstens ein Stimmenmodell bereit (140 MB; zwei zugleich belegten 285), und nur, solange gesprochen wird */
const RUHE = 25e3;

export class Stimme {
  /** @param {object} o { scape: Soundscape der App, wahl: welche Stimme (siehe motor), base: Ordner der Modelle } */
  constructor({ scape, wahl = 'auto', base = new URL('../../assets/library/stimme/', import.meta.url).href }) { this.s = scape; this.base = base; this.an = true; this.art = typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined' ? 'eigene' : 'geraet'; this.lager = new Map(); this.wartet = new Map(); this.nr = 0; this.spielt = new Map(); this.eigen = new Map(); this.ketten = new Map(); this.last = 0; this.fehler = 0; this.wahl = wahl || 'auto'; this.naturAus = this.frueherAus = null; }

  /** Welche Stimme spricht. wahl: 'auto', 'klein' (die deutsche Stimme mit Stimmungen, für jedes Gerät), 'natur' (sehr natürlich, braucht den Speicher eines Computers) oder 'frueher' (wie bis 0.22). Reicht das Gerät nicht oder fehlt die Datei, übernimmt die kleine von selbst */
  get motor() { return this.wahl === 'natur' && !this.naturAus && !KLEIN ? 'natur' : (this.wahl === 'frueher' && !this.frueherAus) || this.kleinAus ? 'frueher' : 'klein'; }

  /**
   * Wie jemand klingt. p: { a: Zufallszahl der Person, g: 0 Frau | 1 Mann, klein, s: Laune −1…1 }, lang: 'de' | 'en',
   * o: { k: Stimmung des Ortes (1: unheimlich), laune: 'froh' … , fluestern: Flüstern der Tiefe, tief: 0…1 die Stimme des Ersten }
   */
  profil(p, lang = 'de', { k = 0, laune = null, fluestern = false, tief = 0 } = {}) {
    const de = lang === 'de', r = (n) => ((Math.imul((p.a | 0) + 1, 2654435761 + n * 40503) >>> 7) % 1000) / 1000, L = laune || (p.s > 0.45 ? 'froh' : p.s < -0.35 ? 'traurig' : 'ruhig'), fl = fluestern || (k === 1 && r(5) < 0.55), mann = !!p.g, stimme = de ? (mann ? 'de_m' : 'de_f') : 'en', W = EN[mann ? 'm' : 'f'], sid = de ? (mann ? LAUNE[fl ? 'fluestern' : L] ?? 4 : 0) : tief > 0.25 ? EN_TIEF : W[Math.floor(r(1) * W.length)];
    const hoehe = (p.klein ? 1.3 : (mann ? 0.9 : 0.93) + 0.22 * r(2)) * (1 - 0.3 * tief), tempo = (0.95 + 0.16 * r(3)) * (L === 'traurig' ? 1.1 : L === 'froh' ? 0.95 : 1) * (fl ? 1.12 : 1), q = { stimme, sid, hoehe, tempo, laune: L, fluestern: fl && !(de && mann), grusel: !!fluestern, leise: fl ? 0.8 : 1, lang: de ? 'de' : 'en', tief, mann }; if (de && !this.kleinAus) { const neu = { stimme: 'de', sid: mann ? 1 : 0, hoehe: (p.klein ? 1.2 : 0.95 + 0.1 * r(2)) * (1 - 0.3 * tief), ton: p.klein ? 2 : Math.round(r(4) * 10 - 5) / 2, melodie: Math.round((0.95 + 0.3 * r(6)) * 20) / 20, fluestern: false, laune: fl ? 'fluestern' : L, fest: !!laune || fl }; if (this.wahl === 'frueher' && !this.frueherAus) q.alt = { ...q, ...neu }; else Object.assign(q, { alt: { ...q } }, neu); } if (this.motor !== 'natur') return q; // alt: dieselbe Person mit der Stimme bis 0.22, falls etwas fehlt
    const S = NATUR[mann ? 'm' : 'f']; return { ...q, stimme: 'natur', sid: S[Math.floor(r(1) * S.length)], hoehe: (p.klein ? 1.22 : 0.95 + 0.11 * r(2)) * (1 - 0.3 * tief), fluestern: fl, laune: L, alt: q };
  }

  _faden() { if (this.w) return this.w; try { const w = (this.w = new Worker(new URL('./werk.js', import.meta.url), { type: 'module', name: 'stimme' })); w.postMessage({ t: 'start', base: this.base, einzeln: KLEIN }); w.onmessage = ({ data: m }) => this._ton(m); w.onerror = (e) => { e.preventDefault?.(); this._kaputt(); }; } catch { this._kaputt(); } return this.w; }
  _kaputt() { if (this.motor === 'natur') { this.naturAus = 'abgestürzt'; this.w?.terminate(); this.w = null; const W = [...this.wartet.values()]; this.wartet.clear(); for (const f of W) f(null); return; } this.art = 'geraet'; this.w?.terminate(); this.w = null; for (const f of this.wartet.values()) f(null); this.wartet.clear(); }
  /** Auf kleinen Geräten: Spricht eine Weile niemand, wird der Faden mit seinem Modell beendet. Fertige Sätze bleiben liegen, der nächste neue lädt es wieder (gut zwei Sekunden) */
  _ruhe() { clearTimeout(this._zu); if (KLEIN) this._zu = setTimeout(() => { if (this.wartet.size) { this._ruhe(); return; } this.w?.terminate(); this.w = null; }, RUHE); }
  _ton(m) { this.last = performance.now(); this._ruhe(); if (m.t === 'fehler' && m.stimme === 'natur') this.naturAus = m.text || 'geht nicht'; else if (m.t === 'fehler' && /^de_[mf]$/.test(m.stimme) && this.wahl === 'frueher' && !this.kleinAus) this.frueherAus = m.text || 'fehlt'; else if (m.t === 'fehler' && m.stimme === 'de') { if (++this.fehler > 1) { this.kleinAus = m.text || 'geht nicht'; this.fehler = 0; } } else if (m.t === 'fehler' && ++this.fehler > 2) { this._kaputt(); return; } if (m.faktor) { this.faktor = m.faktor; if (m.faktor > 1.5 && m.schritte < 6 && this.wahl !== 'natur') this.naturAus = 'zu langsam'; } const f = this.wartet.get(m.id); if (!f) return; this.wartet.delete(m.id); if (m.t !== 'ton' || !this.s?.ctx) { f(null); return; } const b = this.s.ctx.createBuffer(1, m.a.length, m.sr); b.copyToChannel ? b.copyToChannel(m.a, 0) : b.getChannelData(0).set(m.a); this.fehler = 0; this.zuletzt = m.ms; b.spur = m.spur || null; f(b); }
  /** Eine andere Art der Stimme, ab dem nächsten Satz */
  waehle(wahl) { this.schlaf(); this.wahl = wahl || 'auto'; this.naturAus = this.kleinAus = this.frueherAus = null; this.fehler = 0; if (this.art !== 'eigene' && typeof Worker !== 'undefined') this.art = 'eigene'; }
  /** Das passende Modell schon einmal laden (ein paar Sekunden, nebenher) */
  waerme(lang) { if (KLEIN || !this.an || this.art !== 'eigene' || !this.s?.ctx) return; for (const s of this.motor === 'natur' ? ['natur'] : lang !== 'de' ? ['en'] : this.motor === 'klein' ? ['de'] : ['de_m', 'de_f']) this._faden()?.postMessage({ t: 'lade', stimme: s }); }
  /** Gibt den Speicher der Modelle wieder her */
  schlaf() { this.still(); this.w?.terminate(); this.w = null; for (const f of this.wartet.values()) f(null); this.wartet.clear(); this.lager.clear(); }

  /** Was der Mund dieser Person gerade tut: { spur, t } oder null. Fehlen die Lautzeiten, folgt er der Lautstärke */
  mund(wer) { const m = this.spielt.get(wer), c = this.s?.ctx; if (!m?.b || !c) return null; const t = (c.currentTime - m.an - (c.outputLatency || c.baseLatency || 0)) * m.rate; if (t > m.b.duration + 0.1) return null; if (!m.spur) m.spur = m.b.spur ||= lautstaerkeSpur(m.b); return { spur: m.spur, t }; }

  _schluessel(text, q) { return `${q.stimme}|${q.sid}${q.stimme === 'de' ? `,${q.ton},${q.melodie},${q.laune}` : ''}|${q.hoehe.toFixed(2)}|${q.fluestern ? 1 : 0}${q.grusel ? 2 : 0}${q.tief || 0}|${text}`; }
  /** Die tiefe Stimme wird schon in der Werkstatt gesenkt (dort bleibt sie deutlich), alle anderen beim Abspielen */
  _rate(q) { return q.tief > 0.25 ? 1 : q.hoehe; }
  get klein() { return KLEIN; }
  /** Ein Satz, der schon gesprochen da liegt (fest.js) */
  _fest(f) { const c = this.s.ctx; return fetch(new URL(`fest/${f}.mp3`, this.base)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('fehlt')))).then((d) => new Promise((ja, nein) => { const z = c.decodeAudioData(d, ja, nein); z?.then?.(ja, nein); })); }
  /** Legt einen Satz bereit. leicht: auf kleinen Geräten nur, wenn dafür kein Modell geladen werden muss. @returns {Promise<AudioBuffer|null>} */
  bereite(text, q, leicht = false) {
    if (this.eigen.size && this.s?.ctx) { const e = this.eigen.get(this._schluessel(text, q)); if (e) return e; }
    if (!this.an || this.art !== 'eigene' || !this.s?.ctx) return Promise.resolve(null); const k = this._schluessel(text, q); let p = this.lager.get(k); if (p) return p; const f = this.festAus ? '' : streu(k); if (FEST.has(f)) { p = this._fest(f).catch(() => { FEST.delete(f); this.lager.delete(k); return this.bereite(text, q, leicht); }); this.lager.set(k, p); return p; }
    if (q.stimme === 'natur') { const T = this._teile(text); if (T.length > 1) { p = Promise.all(T.map((t) => this.bereite(t, q, leicht))).then((B) => (B.every(Boolean) ? this._fuege(B) : null)); this._lege(k, p); return p; } }
    if (KLEIN && leicht && !this.w) return Promise.resolve(null); const w = this._faden(); if (!w) return Promise.resolve(null);
    const id = ++this.nr; p = new Promise((ja) => this.wartet.set(id, ja)); const natur = q.stimme === 'natur', los = () => w.postMessage({ t: 'sprich', id, stimme: q.stimme, sid: q.sid, lang: q.lang, ...(natur ? { text: ausgeschrieben(text, q.lang) } : q.stimme === 'de' ? { ton: q.ton, melodie: q.melodie, saetze: this._saetze(text, q) } : { laute: laute(text, q.lang) }), laenge: klemm(q.tempo * (q.tief > 0.25 ? 0.98 : q.hoehe), 0.6, 2), fluestern: q.fluestern, grusel: q.grusel, echt: (q.stimme === 'de_m' && q.sid === LAUNE.fluestern) || (q.stimme === 'de' && q.laune === 'fluestern'), tief: q.tief > 0.25 ? klemm(q.tief, 0.3, 1) : 0, hoehe: q.hoehe, leben: q.fluestern ? 0.8 : 1 }); if (q.alt) p = p.then((b) => b || ((natur ? this.naturAus : q.stimme === 'de' ? this.kleinAus : this.frueherAus) ? this.bereite(text, q.alt, leicht) : null)); if (!natur && q.lang === 'de' && !leserDa()) leserHolen(this.base).then(los); else los(); this._lege(k, p); return p;
  }
  /** Was die deutsche Stimme bekommt: je Satz die Laute, die Stimmung und die Pause danach */
  _saetze(text, q) { const S = saetze(ausgeschrieben(text, 'de')), M = stimmungen(S, q.laune, q.fest); return S.map((x, i) => ({ laute: laute(x, 'de'), stimmung: M[i], pause: pause(x) })); }
  _lege(k, p) { this.lager.set(k, p); if (this.lager.size > (KLEIN ? 28 : 64)) this.lager.delete(this.lager.keys().next().value); p.then((b) => { if (!b) this.lager.delete(k); }); }
  /** Langes in Stücken: Das erste ist kurz, damit es bald losgeht; die nächsten entstehen, während es klingt */
  _teile(text) { const t = String(text); if (t.length < 90) return [t]; const [a, ...b] = stuecke(t, 80), rest = b.join(' '); return rest ? [a, ...stuecke(rest, 150)] : [a]; }
  /** Mehrere fertige Stücke zu einem Klang, mit einer Atempause dazwischen */
  _fuege(B) { const sr = B[0].sampleRate, P = Math.round(sr * 0.16), n = B.reduce((s, b) => s + b.length + P, -P), o = this.s.ctx.createBuffer(1, n, sr), a = o.getChannelData(0); let i = 0; const S = []; for (const b of B) { a.set(b.getChannelData(0), i); S.push([b.spur, i / sr]); i += b.length + P; } o.spur = S.every(([s]) => s?.k && s.fps === S[0][0].fps) ? fuegeSpur(S, n / sr) : null; return o; }
  /**
   * Spricht einen Satz. o: { wo: () => [x, y, z] oder null (überall), v: Lautstärke, hall: 0…1, wer: Kennung (eine Person sagt nur eines zur Zeit), anfang(dauer), geist }
   * @returns {Promise<number>} Dauer in Sekunden, wenn es zu Ende ist (0: nicht gesprochen)
   */
  async sprich(text, q, o = {}) {
    const T = q.stimme === 'natur' && this.an && !this.eigen.has(this._schluessel(text, q)) ? this._teile(text) : [text]; if (T.length < 2) return this._satz(text, q, o); const wer = o.wer || 'x', K = {}, n = T.reduce((s, t) => s + t.length, 0); this.halt(wer); this.ketten.set(wer, K); for (const t of T) this.bereite(t, q); let D = 0;
    for (let i = 0; i < T.length && this.ketten.get(wer) === K; i++) { if (i) await new Promise((r) => setTimeout(r, 110)); if (this.ketten.get(wer) !== K) break; D += await this._satz(T[i], q, { ...o, wer, kette: K, anfang: i ? null : (d) => o.anfang?.((d * n) / T[0].length) }); } if (this.ketten.get(wer) === K) this.ketten.delete(wer); return D;
  }
  async _satz(text, q, { wo = null, v = 1, hall = 0.3, wer = 'x', anfang = null, geist = false, leicht = false, kette } = {}) {
    const mitte = Math.max(1.2, String(text).length * 0.062); if (!this.an) { anfang?.(mitte); return 0; } this.halt(wer, kette); const marke = {}; this.spielt.set(wer, marke); const c = this.s?.ctx; if (!c || c.state !== 'running') { anfang?.(mitte); return 0; }
    const b = await Promise.race([this.bereite(text, q, leicht), new Promise((r) => setTimeout(() => r(undefined), q.stimme === 'natur' ? 15000 : 9000))]); if (this.spielt.get(wer) !== marke) return 0; if (!b) return this.art === 'geraet' ? this._geraet(text, q, { wo, v, anfang, wer, marke }) : this._murmeln(text, q, { wo, v, hall, anfang, wer, marke });
    const h = this._rate(q), D = b.duration / h, n = this._weg(wo, v * q.leise, hall, geist, q.tief > 0.25), s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = h; s.connect(n.ein); if (geist && h !== 1) { const e = c.createBufferSource(), g = c.createGain(); e.buffer = b; e.playbackRate.value = q.hoehe * 0.94; g.gain.value = 0.5; e.connect(g); g.connect(n.ein); e.start(c.currentTime + 0.035); e.onended = () => { e.disconnect(); g.disconnect(); }; } s.onended = () => s.disconnect(); s.start(); marke.spur = b.spur || null; marke.b = b; marke.an = c.currentTime; marke.rate = h; marke.stop = () => { n.g.gain.setTargetAtTime(0, c.currentTime, 0.05); try { s.stop(c.currentTime + 0.3); } catch { /* schon zu Ende */ } }; this.s.platz?.(this._ankunft(wo?.()) * Math.min(1, v), D); anfang?.(D); await this._warte(D, n, wo, marke); n.zu(); if (this.spielt.get(wer) === marke) this.spielt.delete(wer); return D;
  }
  /** Statt der Sprachausgabe erklingt bei diesem Satz die eigene Aufnahme (aufnahme.js). Mit null wieder die Sprachausgabe */
  selbst(text, q, aufnahme) { const k = this._schluessel(text, q); if (!aufnahme) { this.eigen.delete(k); return; } this.eigen.set(k, import('./aufnahme.js').then((m) => m.klang(aufnahme, this.s.ctx, this._rate(q)))); }
  /** Spielt eine eigene Aufnahme so, als spräche diese Person sie. @returns {Promise<number>} Dauer in Sekunden */
  async spieleAuf(aufnahme, o = {}) { const q = { stimme: 'eigen', sid: 0, hoehe: 1, fluestern: false, grusel: false, tief: 0, leise: 1, lang: 'de', tempo: 1 }, t = aufnahme.id; this.selbst(t, q, aufnahme); try { return await this.sprich(t, q, o); } finally { this.selbst(t, q, null); } }
  async _warte(D, n, wo, marke) { const t0 = performance.now(); while (performance.now() - t0 < D * 1000 && !marke.aus) { if (wo) n.setz(wo()); await new Promise((r) => setTimeout(r, 90)); } }
  /** Wie viel von einer Stimme aus dieser Entfernung ankommt (dieselbe Kurve wie der Panner) */
  _ankunft(q) { const l = this.s.kopf; if (!q || !l) return 1; const d = Math.max(NAH, Math.hypot(q[0] - l[0], q[1] - l[1], q[2] - l[2])); return NAH / (NAH + FERN * (d - NAH)); }
  /** Der Weg des Tons: Richtung und Entfernung über die Kopfform, daneben ein Anteil ohne sie (deutlicher, vor allem auf dem Telefonlautsprecher), dazu der Raum */
  _weg(wo, v, hall, geist, tief = false) {
    const c = this.s.ctx, ein = c.createGain(), g = c.createGain(), hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = tief ? 42 : geist ? 180 : 90; const dk = c.createBiquadFilter(), dg = c.createGain(); dk.type = 'lowpass'; dk.frequency.value = 19000; dk.Q.value = 0.3; let zu_ = -1; /* Wer hinter einer Mauer steht, klingt dumpfer und leiser. verdeckung(q) sagt, wie viel im Weg ist (0 bis 1), oder undefined: nicht neu gemessen, dann bleibt es, wie es war */ const daempf = (q, gleich = false) => { const k = wo && q ? this.verdeckung?.(q) : undefined; if (k === undefined || Math.abs(k - zu_) < 0.02) return; zu_ = k; const f = 19000 * (850 / 19000) ** k, l = 1 - 0.5 * k; if (gleich) { dk.frequency.value = f; dg.gain.value = l; } else { dk.frequency.setTargetAtTime(f, c.currentTime, 0.12); dg.gain.setTargetAtTime(l, c.currentTime, 0.12); } }; ein.connect(hp); hp.connect(dk); dk.connect(dg); dg.connect(g); g.gain.value = v; let p = null, aus = g; if (wo && c.createPanner) { p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = NAH; p.rolloffFactor = FERN; p.maxDistance = 90; g.connect(p); aus = p; } const ziel = this.s.stimmen || this.s.master; aus.connect(ziel); let roh = null; if (p) { roh = c.createGain(); roh.gain.value = 0; g.connect(roh); roh.connect(ziel); } let w = null; if (this.s.reverb?.input) { w = c.createGain(); w.gain.value = hall * (geist ? 1.6 : 1); aus.connect(w); w.connect(this.s.stimmHall || this.s.reverb.input); }
    const setz = (q) => { if (!p || !q) return; daempf(q); const t = c.currentTime; roh.gain.setTargetAtTime(0.55 * this._ankunft(q), t, 0.05); if (p.positionX) { p.positionX.setTargetAtTime(q[0], t, 0.05); p.positionY.setTargetAtTime(q[1], t, 0.05); p.positionZ.setTargetAtTime(q[2], t, 0.05); } else p.setPosition(...q); }; if (p && wo) { const q = wo(); if (q) { daempf(q, true); roh.gain.value = 0.55 * this._ankunft(q); if (p.positionX) { p.positionX.value = q[0]; p.positionY.value = q[1]; p.positionZ.value = q[2]; } else p.setPosition(...q); } } return { ein, g, setz, zu: () => setTimeout(() => { for (const x of [ein, hp, dk, dg, g, p, roh, w]) try { x?.disconnect(); } catch { /* schon weg */ } }, 2500) };
  }
  halt(wer, kette) { if (this.ketten.get(wer) !== kette) this.ketten.delete(wer); const m = this.spielt.get(wer); if (m) { m.aus = true; m.stop?.(); this.spielt.delete(wer); if (!this.spielt.size) this.s?.frei?.(); } }
  still() { this.ketten.clear(); for (const k of [...this.spielt.keys()]) this.halt(k); try { globalThis.speechSynthesis?.cancel(); } catch { /* gibt es hier nicht */ } }
  get redet() { return this.spielt.size > 0 || this.ketten.size > 0; }

  /** Die eingebaute Stimme des Geräts */
  _geraet(text, q, { wo, v, anfang, wer, marke }) {
    const S = globalThis.speechSynthesis; if (!S || !globalThis.SpeechSynthesisUtterance) return this._murmeln(text, q, { wo, v, hall: 0.3, anfang, wer, marke }); const V = S.getVoices().filter((x) => x.lang?.toLowerCase().startsWith(q.lang)), u = new SpeechSynthesisUtterance(text); u.lang = q.lang === 'de' ? 'de-DE' : 'en-GB'; if (V.length) u.voice = V[q.sid % V.length]; u.pitch = klemm(q.hoehe * 1.05, 0.5, 1.8); u.rate = klemm(1 / q.tempo, 0.7, 1.2); const nah = Math.max(0.1, this._ankunft(wo?.())); u.volume = klemm(v * nah * 1.4 * (this.s.stimmV ?? 1), 0, 1); const D = Math.max(1.2, text.length * 0.065 * q.tempo);
    return new Promise((ja) => { let da = false; const ende = () => { if (this.spielt.get(wer) === marke) this.spielt.delete(wer); ja(D); }; marke.stop = () => S.cancel(); u.onstart = () => { da = true; this.s.platz?.(nah, D); anfang?.(D); }; u.onend = ende; u.onerror = () => { if (!da) anfang?.(D); ende(); }; S.speak(u); setTimeout(() => { if (!da) { anfang?.(D); ende(); } }, 2500); });
  }
  /**
   * Eine Stimme ohne Worte: Jemand murmelt mit halb geschlossenem Mund, in einem Atem und mit der Melodie eines Satzes; eine Frage geht am Ende hinauf. Der Text steht im Bild.
   * Ein einziger Klangerzeuger für den ganzen Satz: Der Mund bewegt sich davor, statt dass jede Silbe als eigener Ton angesetzt würde
   */
  async _murmeln(text, q, { wo, v, hall, anfang, wer, marke }) {
    const c = this.s?.ctx, W = String(text).split(/\s+/).flatMap((w) => Array(Math.max(1, Math.round(w.length / 3.2))).fill(0).concat(1)), D = Math.min(9, W.length * 0.085); anfang?.(D); if (!c || c.state !== 'running') return D; const mann = q.mann ?? (q.stimme.endsWith('_m') || (q.stimme === 'en' && EN.m.includes(q.sid))), n = this._weg(wo, v * (mann ? 0.54 : 0.3), hall, false), f = (mann ? 105 : 185) * q.hoehe, frage = /\?\s*$/.test(text), R = Math.random;
    const o = c.createOscillator(), g = c.createGain(), K = [o, g], M = [0, 1, 2].map((i) => { const b = c.createBiquadFilter(), p = c.createGain(); K.push(b, p); b.type = 'bandpass'; b.Q.value = [4, 7, 9][i]; b.frequency.value = ZU[i]; p.gain.value = [1.5, 0.9, 0.4][i]; o.connect(b); b.connect(p); p.connect(g); return b; }); o.setPeriodicWave((this.lippen ||= c.createPeriodicWave(new Float32Array(40), Float32Array.from({ length: 40 }, (_, k) => (k ? k ** -1.6 : 0))))); g.gain.value = 0; g.connect(n.ein);
    const t0 = c.currentTime + 0.03, S = W.reduce((a, p) => a + (p ? 0.4 : 1), 0), l = D / S, satz = (x) => f * (1.08 - 0.2 * x + (x > 0.8 ? (x - 0.8) * (frage ? 2.2 : -0.5) : 0)); let t = t0, atem = 0; o.frequency.setValueAtTime(satz(0), t); g.gain.setValueAtTime(0, t);
    for (const p of W) {
      if (p) { t += l * 0.4; g.gain.linearRampToValueAtTime(atem > 6 ? 0 : 0.3, t); if (atem > 6) atem = 0; continue; } const V = MUND[Math.floor(R() * MUND.length)], auf = t + l * 0.42, zu = t + l, w = 0.72 + 0.28 * R(), x = (t - t0) / D; atem++;
      M.forEach((b, i) => { b.frequency.linearRampToValueAtTime(V[i] * (mann ? 0.92 : 1.06), auf); b.frequency.linearRampToValueAtTime(ZU[i], zu); }); g.gain.linearRampToValueAtTime(w, auf); g.gain.linearRampToValueAtTime(0.42 * w, zu); o.frequency.linearRampToValueAtTime(satz(x) * (1 + (R() < 0.4 ? 0.1 : 0.02) * R()), auf); o.frequency.linearRampToValueAtTime(satz((zu - t0) / D) * (0.985 + 0.02 * R()), zu); t = zu;
    }
    g.gain.linearRampToValueAtTime(0, t + 0.12); o.start(t0); o.stop(t + 0.2); o.onended = () => { for (const k of K) k.disconnect(); }; marke.stop = () => { n.g.gain.setTargetAtTime(0, c.currentTime, 0.05); try { o.stop(c.currentTime + 0.3); } catch { /* schon zu Ende */ } }; await this._warte(D, n, wo, marke); n.zu(); if (this.spielt.get(wer) === marke) this.spielt.delete(wer); return D;
  }
}

/** Mundspuren mehrerer Stücke hintereinander */
function fuegeSpur(S, D) { const { fps, k } = S[0][0], n = Math.ceil(D * fps) + 1, K = k.map(() => new Float32Array(n)), still = new Uint8Array(n).fill(1); for (const [s, an] of S) { const o = Math.round(an * fps); s.k.forEach((a, c) => { for (let i = 0; i < a.length && o + i < n; i++) K[c][o + i] = a[i]; }); for (let i = 0; i < s.k[0].length && o + i < n; i++) still[o + i] = s.still?.[i] || 0; } return { fps, k: K, still, art: S[0][0].art }; }

/** Zuhören: die Spracherkennung des Geräts, wo es sie gibt. Gestartet wird sie nur vom Menschen, durch Antippen. */
export class Ohr {
  get kann() { return !this.zu && !!(globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition); }
  /** @param {function} mit (Text, fertig) – laufend und am Ende  @param {function} aus () wenn es aufhört  */
  hoer(lang, mit, aus) {
    const R = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition; if (!R || this.r) return false; const r = (this.r = new R()); r.lang = lang === 'de' ? 'de-DE' : 'en-US'; r.interimResults = true; r.maxAlternatives = 1; let t = '', da = false; r.onresult = (e) => { t = [...e.results].map((x) => x[0].transcript).join(' '); da = true; mit(t, e.results[e.results.length - 1].isFinal); if (e.results[e.results.length - 1].isFinal) r.stop(); }; r.onerror = (e) => { if (['not-allowed', 'service-not-allowed', 'language-not-supported'].includes(e.error)) this.zu = e.error; }; r.onend = () => { this.r = null; clearTimeout(z); aus(da, this.zu || null); }; const z = setTimeout(() => { if (!da) { this.zu = this.zu || 'stumm'; try { r.abort(); } catch { /* egal */ } } }, 12000); try { r.start(); return true; } catch { this.r = null; clearTimeout(z); return false; }
  }
  halt() { try { this.r?.stop(); } catch { /* schon still */ } }
}
