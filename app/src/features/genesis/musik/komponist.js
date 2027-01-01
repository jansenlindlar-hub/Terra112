// Der Komponist. Er hält zu jeder Klangsprache nicht ein bestes Stück, sondern viele verschiedene gute: helle und dunkle,
// ruhige und bewegte. Aus zweien wird ein drittes, aus einem ein leicht verändertes; was handwerklich besser ist oder etwas
// Neues bringt, bleibt. Was dir gefällt (herz), zieht alles Weitere in seine Richtung.
//
// Ein Arbeitsschritt dauert ein paar Hundertstel; er läuft im Werkzeugfaden (werkbank.js) oder in kleinen Portionen nebenher.

import { biquad, db, klemm, lufs, mal, rng, same, siebe, spitze } from './dsp.js';
import { aendere, mische, pruefe, wuerfle } from './erbgut.js';
import { familie } from './instrumente.js';
import { GENRES_MUSIK, MITTE } from './stile.js';
import { noten } from './satz.js';
import { abmischung, hoereKlang, hoereNoten, messeKlang, stimmung } from './ohr.js';
import { Vorrat, ZIEL, rechne } from './rechne.js';
import { stueckname } from './namen.js';

/** So viel lauter als der Ersatz, auf dem hier geprüft wird, klingen dieselben Noten mit den Aufnahmen (dB, gemessen über alle Klangsprachen) */
const ECHT = 1.8;
export const FELDER = 4, SCHWELLE = 0.8;                                                      // Raster je Achse der Stimmung; ab dieser Note ist ein Stück fertig
/** Noten schreiben und beurteilen. @returns {{ g, note, teile, ort: [hell, bewegt], m }} */
export function bewerte(g) { const P = noten(g), u = hoereNoten(g, P); return { g, note: u.note, teile: u.teile, ort: stimmung(g, u.m), m: u.m, P }; }
/** Das Gerechnete anhören, Tiefen und Höhen abmischen, noch einmal anhören. eq und pg (Lautstärke angleichen) kommen ins Erbgut */
export function pruefeKlang(g, P = null, vorrat = new Vorrat(), sr = 16000) { delete g.eq; const X = rechne(g, sr, { vorrat, P, roh: true }), eq = abmischung(g, messeKlang(X).band); g.eq = eq; for (const d of [X.L, X.R]) { siebe(d, biquad('tiefregal', 210, 0.7, sr, eq[0])); siebe(d, biquad('hochregal', 2400, 0.7, sr, eq[1])); } const l = lufs([X.L, X.R], sr), k = db(klemm(ZIEL - l, -30, 30)); for (const d of [X.L, X.R]) mal(d, k); X.vorSpitze = Math.max(spitze(X.L), spitze(X.R)); const u = hoereKlang(g, X); g.pg = Number(klemm(ZIEL - ECHT - l, -18, 18).toFixed(1)); return { klang: u.note, teile: u.teile, k: u.k, pg: g.pg, eq }; }
/** Zahlen, an denen sich Verwandtschaft und Geschmack festmachen */
export function merkmale(g, m) { const F = ['streich', 'solo', 'holz', 'blech', 'chor', 'taste'], I = F.map(() => 0); for (const s of g.st || []) { const f = familie(s.i), k = F.indexOf({ orgel: 'holz', reib: 'taste', zupf: 'taste', stab: 'taste', kurz: 'streich' }[f] || f); if (k >= 0) I[k] += s.r === 'mel' ? 2 : 1; } const n = I.reduce((a, b) => a + b, 0) || 1; return [g.t / 100 - 0.8, (m?.rau ?? 0.3) * 2 - 0.6, Math.log2((m?.dichte ?? 4) + 0.5) / 4 - 0.5, (g.o ?? 72) / 24 - 3, (g.st?.[0]?.h ?? 0.6) - 0.6, (g.ra?.[1] ?? 0.3) * 2 - 0.6, (g.ru || 0) - 0.3, ...I.map((x) => x / n - 0.16), ({ ionisch: 0.5, lydisch: 0.4, mixolydisch: 0.3 }[g.m] ?? -0.3)]; }
/** Wie verschieden zwei Stücke im Kern sind: Motiv, Harmonie, Besetzung. 0 gleich … 1 fremd */
export function abstand(a, b) {
  if (a.ge !== b.ge) return 1; if (a.th && b.th) { const W = (g) => new Set(g.st.map((s) => `${s.r} ${s.i}`)), p = W(a), q = W(b); let n = 0; for (const x of p) if (q.has(x)) n++; return 0.8 * (1 - n / (p.size + q.size - n)) + (a.f.map((x) => x[0]).join('') === b.f.map((x) => x[0]).join('') ? 0 : 0.2); }                  // dasselbe Thema (stile.js: THEMEN): Verschieden sind nur Besetzung und Form
   if (a.u && b.u) return Math.min(1, (a.u.gr.join() === b.u.gr.join() ? 0 : 0.3) + (a.p.join() === b.p.join() ? 0 : 0.3) + Math.abs(a.u.f[0] - b.u.f[0]) + 0.2 * Math.abs(a.u.d[0] - b.u.d[0])); const M = (g) => g.mo[0].map((x) => `${x[0]}:${x[1]}`), x = M(a), y = M(b); let g = 0; for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] === y[i]) g++; const m = 1 - g / Math.max(x.length, y.length), h = (q) => q.h.A.map((c) => c[0]).join(''), H = h(a) === h(b) ? 0 : 1, I = (q) => new Set(q.st.map((s) => s.i)), p = I(a), q = I(b), J = 1 - [...p].filter((s) => q.has(s)).length / new Set([...p, ...q]).size; return 0.5 * m + 0.2 * H + 0.3 * J; }

export class Komponist {
  /** @param {object} o { rnd, lager: { hol(): Promise<Array>, leg(stueck): Promise<void> }, start: mitgelieferte Stücke, bank: Werkbank (rechnet nebenher), neu: (stueck) => void } */
  constructor({ rnd = Math.random, lager = null, start = [], bank = null, neu = null } = {}) { this.r = rnd; this.lager = lager; this.bank = bank; this.neu = neu; this.alle = new Map(); this.feld = new Map(); this.namen = new Set(); this.gen = 0; this.versuche = 0; this.w = null; this.herzen = {}; this.gespielt = {}; this.nr = 1; for (const s of start) this._auf(s, false); }
  /** Lädt, was früher schon entstanden ist */
  async beginne() { if (!this.lager) return this; try { for (const s of (await this.lager.hol()) || []) this._auf(s, false); } catch { /* dann eben nur die mitgelieferten */ } return this; }

  /** Das Feld eines Stücks: wie hell und wie bewegt es für sein Genre ist */
  _platz(s) { const M = MITTE[s.genre] || [0.5, 0.2, 0.5, 0.2], k = (x, m, b) => Math.floor(klemm(0.5 + (x - m) / (2.6 * b), 0, 0.999) * FELDER); return `${s.genre}|${k(s.ort[0], M[0], M[1])}|${k(s.ort[1], M[2], M[3])}`; }
  /** Nimmt ein Stück auf, wenn es heil ist. @returns {object|null} */
  _auf(s, frisch) { const g = pruefe(s?.g); if (!g || !s.id) return null; const q = { id: String(s.id).slice(0, 24), genre: g.ge, name: { de: String(s.name?.de || 'Ohne Namen').slice(0, 80), en: String(s.name?.en || 'Untitled').slice(0, 80) }, g, note: klemm(Number(s.note) || 0, 0, 1), ort: [0, 1].map((i) => klemm(Number(s.ort?.[i]) || 0.5, 0, 1)), f: Array.isArray(s.f) ? s.f.map((x) => Number(x) || 0) : null, eltern: (s.eltern || []).slice(0, 2).map(String), gen: Number(s.gen) || 0, wann: Number(s.wann) || 0 }; if (this.alle.has(q.id)) return null; this.alle.set(q.id, q); this.namen.add(q.name.de); const k = this._platz(q), alt = this.feld.get(k); if (!alt || this._wert(q) > this._wert(alt)) this.feld.set(k, q); void frisch; return q; }
  /** Note, verschoben durch das, was der Mensch mag */
  _wert(s) { const h = this.herzen[s.id] || 0; return s.note + 0.12 * h + (this.w && s.f ? 0.12 * Math.tanh(s.f.reduce((a, x, i) => a + x * (this.w[i] || 0), this.w.b || 0)) : 0); }
  von(genre) { return [...this.alle.values()].filter((s) => s.genre === genre); }
  elite(genre) { return [...this.feld.values()].filter((s) => s.genre === genre); }

  /** Ein Herz (1) oder „lieber nicht“ (−1) für ein Stück: Das merkt er sich, und daraus lernt er */
  herz(id, v) { const s = this.alle.get(id); if (!s) return false; v = Math.sign(v); this.herzen[id] = v; if (!s.f) s.f = merkmale(s.g, null); const w = (this.w ||= Object.assign(new Array(s.f.length).fill(0), { b: 0 })); for (let k = 0; k < 6; k++) { const y = Math.tanh(s.f.reduce((a, x, i) => a + x * w[i], w.b)), d = (v - y) * (1 - y * y) * 0.5; for (let i = 0; i < w.length; i++) w[i] = klemm(w[i] + d * s.f[i], -3, 3); w.b = klemm(w.b + d * 0.1, -1, 1); } return true; }

  /** Was soll als Nächstes erklingen? Gute, Gemochte, lange nicht Gehörte bevorzugt */
  waehle(genre, { ort = null, ausser = null, skala = null } = {}) { let L = this.von(genre).filter((s) => s.id !== ausser && (this.herzen[s.id] || 0) >= 0); if (!L.length) L = this.von(genre); if (!L.length) return null; const G = L.map((s) => Math.exp(6 * this._wert(s) + (this.herzen[s.id] || 0) * 0.9 - 0.8 * Math.min(4, this.gespielt[s.id] || 0) - (ort ? 1.6 * Math.hypot(s.ort[0] - ort[0], s.ort[1] - ort[1]) : 0) + (skala ? 0.6 * (skala.filter((x) => (s.g.p || []).includes(x)).length / skala.length) : 0))); let z = G.reduce((a, b) => a + b, 0) * this.r(); for (let i = 0; i < L.length; i++) if ((z -= G[i]) <= 0) { this.gespielt[L[i].id] = (this.gespielt[L[i].id] || 0) + 1; return L[i]; } return L[L.length - 1]; }

  /** Der nächste Auftrag: welches Genre, welche Eltern */
  auftrag(genre = null) { const ge = genre || GENRES_MUSIK[this.versuche % GENRES_MUSIK.length]; this.versuche++; const E = this.elite(ge), zieh = () => E[Math.floor(this.r() ** 1.3 * E.length)]; E.sort((a, b) => this._wert(b) - this._wert(a)); if (E.length < 3 || this.r() < 0.14) return { ge, a: null, b: null, s: Math.floor(this.r() * 2 ** 31) }; const a = zieh(), b = this.r() < 0.45 ? (this.r() < 0.16 ? [...this.feld.values()][Math.floor(this.r() * this.feld.size)] : zieh()) : null; return { ge, a, b: b && b.id !== a.id ? b : null, s: Math.floor(this.r() * 2 ** 31) }; }
  /** Ein Arbeitsschritt: ein Kind zeugen, beurteilen, behalten oder verwerfen. @returns {Promise<object|null>} neues Stück */
  async schritt(genre = null) { const A = this.auftrag(genre), K = this.bank ? await this.bank.zuechte({ ge: A.ge, a: A.a?.g || null, b: A.b?.g || null, s: A.s, w: this.w ? { w: [...this.w], b: this.w.b } : null }) : zuechte({ ge: A.ge, a: A.a?.g || null, b: A.b?.g || null, s: A.s }); return K ? this.nimm(K, A) : null; }
  /** Ein Stück auf Bestellung: neu gewürfelt, das beste aus ein paar Versuchen, in der gewünschten Länge. Es kommt nur dann in die Sammlung, wenn es gut ist und neu; gespielt werden kann es immer. @returns {Promise<object|null>} */
  async frisch(genre, { dauer = null, skala = null } = {}) { const o = { ge: genre, a: null, b: null, s: Math.floor(this.r() * 2 ** 31), n: 4, dauer, skala }, K = this.bank ? await this.bank.zuechte(o) : zuechte(o); if (!K) return null; return this.nimm(K) || { id: `f${(same(JSON.stringify(K.g)) >>> 0).toString(36)}`, genre: K.g.ge, name: stueckname(this.r, K.g.ge, this.namen), g: K.g, note: K.note, ort: K.ort }; }
  /** Prüft ein Kind gegen das, was es schon gibt */
  nimm(K, A = {}) { this.gen++; if (!K || K.note < SCHWELLE) return null; const s = { id: `m${(same(JSON.stringify(K.g)) >>> 0).toString(36)}`, genre: K.g.ge, name: null, g: K.g, note: Number(K.note.toFixed(3)), ort: K.ort.map((x) => Number(x.toFixed(3))), f: K.f.map((x) => Number(x.toFixed(3))), eltern: [A.a?.id, A.b?.id].filter(Boolean), gen: 1 + Math.max(0, A.a?.gen || 0, A.b?.gen || 0), wann: Date.now() }; if (this.alle.has(s.id)) return null; const alt = this.feld.get(this._platz(s)), neuheit = Math.min(1, ...this.von(s.genre).map((q) => abstand(q.g, s.g))); if (neuheit < 0.24 || (alt && this._wert(s) < this._wert(alt) - 0.02 && neuheit < 0.62)) return null; s.name = stueckname(this.r, s.genre, this.namen); const q = this._auf(s, true); if (!q) return null; this.lager?.leg?.(q)?.catch?.(() => {}); this.neu?.(q); return q; }

  /** Alles, was er sich merken muss (die Stücke selbst liegen im Lager) */
  stand() { return { v: 1, gen: this.gen, versuche: this.versuche, herzen: this.herzen, gespielt: this.gespielt, w: this.w ? { w: this.w.map((x) => Number(x.toFixed(3))), b: this.w.b } : null }; }
  lies(j) { if (!j || j.v !== 1) return false; this.gen = Number(j.gen) || 0; this.versuche = Number(j.versuche) || 0; for (const [k, v] of Object.entries(j.herzen || {}).slice(0, 5000)) this.herzen[k] = Math.sign(Number(v)) || 0; for (const [k, v] of Object.entries(j.gespielt || {}).slice(0, 5000)) this.gespielt[k] = klemm(Number(v) || 0, 0, 1e6); if (Array.isArray(j.w?.w)) this.w = Object.assign(j.w.w.map((x) => klemm(Number(x) || 0, -3, 3)), { b: Number(j.w.b) || 0 }); return true; }
}
/** Gerechnet wird Spur für Spur, da genügen wenige Töne zugleich (je 0,8 MB) */
const RUHEBANK = new Vorrat(28);
/** Ein Kind (oder ein Neues) entwerfen: das beste aus ein paar Versuchen, danach einmal ganz angehört. Rechnet nur, hält nichts fest */
export function zuechte({ ge, a = null, b = null, s, n = 3, klang = true, dauer = null, skala = null }) { const r = rng(s >>> 0); let best = null; for (let i = 0; i < n; i++) { let g = !a ? wuerfle(r, { genre: ge, dauer, skala }) : b && r() < 0.8 ? mische(a, b, r) : aendere(a, r); if (a && b && r() < 0.4) g = aendere(g, r, 0.6); g = pruefe(g); if (!g) continue; const u = bewerte(g); if (!best || u.note > best.note) best = u; } if (!best) return null; const f = merkmale(best.g, best.m); let note = best.note; if (klang && (note > SCHWELLE - 0.06 || dauer || skala)) { const k = pruefeKlang(best.g, best.P, RUHEBANK); note = 0.68 * note + 0.32 * k.klang; best.klang = k.klang; } return { g: best.g, note, ort: best.ort, f, teile: best.teile, klang: best.klang }; }
