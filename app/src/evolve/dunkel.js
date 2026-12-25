// Die Familie der Tiefe: Was oben erschafft, hat unten ein Gegenstück – mit denselben Rechten.
//
// Der Erste war GENESIS' erster Versuch und wurde verworfen. Er hat nie aufgehört zu bauen. Um ihn sammeln sich die, die oben
// abtreten mussten: Ein Geist, der den Familienrat verlässt, fällt hierher und bringt seinen Willen mit – dasselbe kleine
// Programm, mit dem er oben abgestimmt hat (rat.js). Unten halten sie ihren eigenen Rat. Sie beschließen Häuser, Jäger, Szenen,
// Melodien und was in der Nacht oben geschieht.
//
// WAS GUT IST, heißt hier etwas anderes. Oben zählt Schönheit, unten das Unheimliche: vertraut, aber falsch. Womit sie
// beginnen, ist eine Ahnung (HAUS_AHNUNG, SZENE_AHNUNG). Danach lernen sie von dem, der hinuntersteigt: Was ihn herumfahren,
// stehen bleiben, rennen oder das Licht löschen lässt, wird in jedem Entwurf ein wenig stärker. Das ist eine gewöhnliche
// lineare Rechnung mit Unsicherheit (Lerner) – sie bleibt auf dem Gerät und weiß nichts als diese paar Zahlen.
//
// VORGEGEBEN sind nur die Grenzen: die Maße der Häuser (haus.js), der Baukasten der Wesen (bauplan.js), die drei Gesetze der
// Szenen (szenen.js), kein Blut, und dass oben niemand für immer verloren geht.

import { Rat, WILLE, willeSeed } from './rat.js';
import { canon, parse, toText } from './lang.js';
import { makeName } from './library.js';
import { ERBE, HAUS_0, plane, pruefeHaus } from '../features/genesis/unten/haus.js';
import { SZENEN_0, SZENE_AHNUNG, aendereSzene, mischeSzene, pruefeSzene, szeneMerkmale, wuerfleSzene } from '../features/genesis/unten/szenen.js';
import { MASSE, aendere, mische, pruefe } from '../avatar/bauplan.js';
import { VERWORFENE } from '../avatar/verworfene.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), num = (x, a, b, d) => { x = Number(x); return Number.isFinite(x) ? klemm(x, a, b) : d; }, wort = (s, n = 24) => String(s ?? '').replace(/[<>&"`]/g, '').slice(0, n), cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const runde = (x, n = 3) => Number(x.toFixed(n));
/** Höchstens so viele sitzen im Rat der Tiefe; so viele Entwürfe bleiben je Ebene, je Jäger, so viele Szenen */
export const SITZE = 7, HAEUSER = 9, PLAENE = 4, SZENEN = 18, WEISEN = 10;
/** Was jemandem von unten am meisten am Herzen liegt: Gewichte auf die Merkmale eines Hauses */
export const GEMUET = ['leere', 'enge', 'falsches', 'blicke', 'verfall', 'dunkel'];

// ───────────────────────────────────────────────────────────────────────────── Lernen ──

/** Lineares Lernen mit Unsicherheit (Bayes, gewöhnliche Ridge-Rechnung). Beginnt mit einer Ahnung, lernt aus wenigen Beispielen */
export class Lerner {
  constructor(ahnung, { steif = 6, rausch = 0.5 } = {}) { const n = (this.n = ahnung.length); this.ahnung = ahnung; this.steif = steif; this.rausch = rausch; this.A = new Float64Array(n * n); this.b = new Float64Array(n); this.zahl = 0; for (let i = 0; i < n; i++) { this.A[i * n + i] = steif; this.b[i] = steif * ahnung[i]; } this.neu = true; }
  lerne(f, y, w = 1) { const { n, A, b } = this, g = w / this.rausch; for (let i = 0; i < n; i++) { if (!Number.isFinite(f[i])) return; } for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i * n + j] += g * f[i] * f[j]; b[i] += g * f[i] * y; } this.zahl += w; this.neu = true; }
  _loese() { if (!this.neu) return; const { n } = this, L = Float64Array.from(this.A); for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = L[i * n + j]; for (let k = 0; k < j; k++) s -= L[i * n + k] * L[j * n + k]; L[i * n + j] = i === j ? Math.sqrt(Math.max(1e-9, s)) : s / L[j * n + j]; } this.L = L; this.w = this._zurueck(this._vor(this.b)); this.neu = false; }
  _vor(b) { const { n, L } = this, x = Float64Array.from(b); for (let i = 0; i < n; i++) { for (let k = 0; k < i; k++) x[i] -= L[i * n + k] * x[k]; x[i] /= L[i * n + i]; } return x; }
  _zurueck(x) { const { n, L } = this; for (let i = n - 1; i >= 0; i--) { for (let k = i + 1; k < n; k++) x[i] -= L[k * n + i] * x[k]; x[i] /= L[i * n + i]; } return x; }
  /** @returns {[number, number]} erwartete Wirkung und wie unsicher sie ist */
  sieh(f) { this._loese(); let m = 0, v = 0; for (let i = 0; i < this.n; i++) m += this.w[i] * f[i]; const y = this._vor(f); for (let i = 0; i < this.n; i++) v += y[i] * y[i]; return [m, Math.sqrt(v)]; }
  toJSON() { return { n: this.n, z: runde(this.zahl, 1), A: Array.from(this.A, (x) => runde(x, 3)), b: Array.from(this.b, (x) => runde(x, 3)) }; }
  load(j) { const n = this.n; if (!j || j.n !== n || !Array.isArray(j.A) || j.A.length !== n * n || !Array.isArray(j.b) || j.b.length !== n) return; const A = j.A.map(Number), b = j.b.map(Number); if ([...A, ...b].some((x) => !Number.isFinite(x) || Math.abs(x) > 1e7)) return; for (let i = 0; i < n; i++) if (A[i * n + i] < this.steif * 0.5) return; this.A.set(A); this.b.set(b); this.zahl = num(j.z, 0, 1e6, 0); this.neu = true; }
}

// ────────────────────────────────────────────────────────────────── Was ein Haus unheimlich macht ──

export const HAUS_MERKMALE = ['eins', 'flure', 'flur_lang', 'eng', 'dunkel', 'inseln', 'enden', 'schleifen', 'zu', 'falsch', 'statuen', 'verfall', 'bruch', 'flackern', 'weit', 'zimmer', 'hoch', 'kalt', 'leer', 'dunkel2', 'verfall2', 'sicher'];
/** Merkmale aus dem Grundriss, alle ungefähr zwischen 0 und 1 */
export function hausMerkmale(h) {
  const R = h.raeume, n = R.length || 1, fl = (r) => (r.x1 - r.x0) * (r.z1 - r.z0), A = R.reduce((s, r) => s + fl(r), 0) || 1, F = R.filter((r) => r.art === 'flur'), hell = new Set(h.lampen.map((l) => l.raum)), innen = h.tueren.filter((t) => !t.aussen), kant = innen.filter((t) => hell.has(t.r[0]) !== hell.has(t.r[1])).length;
  const lang = Math.max(0, ...F.map((r) => Math.max(r.x1 - r.x0, r.z1 - r.z0))), start = (h.tueren.find((t) => t.haupt) || h.tueren[0]).r[0], weit = new Map([[start, 0]]), Q = [start]; while (Q.length) { const i = Q.shift(); for (const k of R[i].tueren) { const t = h.tueren[k], j = t.r[0] === i ? t.r[1] : t.r[0]; if (j >= 0 && !weit.has(j)) { weit.set(j, weit.get(i) + 1); Q.push(j); } } }
  const dunkel = 1 - hell.size / n, v = h.g.verfall; return Float64Array.from([1, F.reduce((s, r) => s + fl(r), 0) / A * 2, Math.min(1.4, lang / 30), klemm((3.1 - h.g.g) / 1.4, 0, 1), dunkel, kant / (innen.length || 1), R.filter((r) => r.tueren.length === 1).length / n, klemm((innen.length - n + 1) / 6, 0, 1.5), innen.filter((t) => t.art === 'zu').length / (innen.length || 1), R.filter((r) => r.regel && r.regel !== 'keine').length / n, klemm(h.dinge.filter((d) => /totentanz|verhuellte|korsett|drache/.test(d.m || '')).length / 6, 0, 1.4), v, innen.filter((t) => t.art === 'bruch').length / 5, h.lampen.filter((l) => l.flackern > 0.2).length / (h.lampen.length || 1), Math.min(1.4, Math.max(...weit.values()) / 9), Math.min(1.5, n / 26), klemm((h.H - 2.9) / 1.6, 0, 1), 1 - h.g.warm, 1 - Math.min(1, h.dinge.length / (n * 13)), dunkel * dunkel, v * v, R.some((r) => r.art === 'zuflucht') ? 1 : 0]);
}
/** Dunkel ja, aber nicht überall: Angst wohnt an der Grenze zwischen Hell und Dunkel. Falsches wirkt, solange das meiste stimmt */
export const HAUS_AHNUNG = Float64Array.from([0, 0.25, 0.4, 0.3, 1.5, 0.75, 0.25, 0.25, 0.4, 0.5, 0.35, 0.9, 0.25, 0.2, 0.35, 0.15, 0.1, 0.12, 0.2, -1.15, -0.65, 0.4]);
const LIEBE = { leere: { leer: 0.9, flur_lang: 0.5, hoch: 0.4 }, enge: { eng: 0.9, flure: 0.4, enden: 0.4 }, falsches: { falsch: 1, schleifen: 0.4 }, blicke: { statuen: 1, inseln: 0.4 }, verfall: { verfall: 0.8, bruch: 0.8 }, dunkel: { dunkel: 0.7, inseln: 0.6, flackern: 0.4 } };

// ─────────────────────────────────────────────────────────────────────── Was ein Wesen unheimlich macht ──

/** Alle Zahlen eines Bauplans, auf 0…1 gebracht: So lässt sich messen, wie weit einer von seiner Art abweicht */
function reihe(plan) { const L = []; const geh = (m, x) => { if (Array.isArray(m)) L.push(((x ?? m[2]) - m[0]) / (m[1] - m[0] || 1)); else if (m.aus) return; else if (m.n) for (let i = 0; i < m.n; i++) L.push(((x?.[i] ?? 0) - m.je[0]) / (m.je[1] - m.je[0] || 1)); else if (m.hoechstens) for (let i = 0; i < 2; i++) for (const k in m.je) geh(m.je[k], x?.[i]?.[k]); else for (const k in m) geh(m[k], x?.[k]); }; geh(MASSE, plan); return L; }
const STAMM = Object.fromEntries(Object.entries(VERWORFENE).map(([k, p]) => [k, reihe(p)]));
export const JAEGER_MERKMALE = ['eins', 'anders', 'anders2', 'schaedel', 'rippen', 'nass', 'augenlos', 'blick', 'hals', 'lange_glieder', 'viele', 'zuck', 'blass'];
export function jaegerMerkmale(p, art) { const a = reihe(p), b = STAMM[art], d = Math.sqrt(a.reduce((s, x, i) => s + (x - (b[i] ?? x)) ** 2, 0) / a.length) * 8, G = p.glieder, lang = G.reduce((s, g) => Math.max(s, g.lang), 0) / Math.max(0.6, p.rumpf.lang), zahl = G.reduce((s, g) => s + g.zahl, 0), H = p.haut; return Float64Array.from([1, Math.min(1.6, d), Math.min(2.6, d * d), p.kopf.schaedel, H.rippen, H.nass, p.augen.zahl ? 0 : 1, p.augen.zahl ? p.augen.gross / 0.6 : 0, Math.min(1, p.kopf.hals / 7), Math.min(1.5, lang / 3), Math.min(1.3, zahl / 10), p.art.zuck, 1 - Math.abs((H.grund[0] + H.grund[1] + H.grund[2]) / 3 - 0.42) * 2]); }
/** Vertraut, aber falsch: Ein wenig anders wirkt, zu viel wird komisch */
export const JAEGER_AHNUNG = Float64Array.from([0, 1.3, -1.25, 0.45, 0.3, 0.2, 0.25, 0.1, 0.3, 0.4, 0.15, 0.35, 0.3]);

// ─────────────────────────────────────────────────────────────────────────────── Weisen ──

/** Eine kurze Melodie für ein Klavier, an dem niemand sitzt: Halbtöne über dem Grundton, null ist eine Pause. Gut ist, was fast ein Kinderlied wäre */
function weise(rnd, alt = null) { const S = [0, 2, 3, 5, 7, 8, 11, 12], L = alt ? alt.slice() : []; if (!alt) { let i = Math.floor(rnd() * 5); for (let k = 0, n = 7 + Math.floor(rnd() * 5); k < n; k++) { i = klemm(i + Math.floor(rnd() * 3 - 1) + (rnd() < 0.15 ? 2 : 0), 0, 7); L.push(rnd() < 0.13 ? null : S[i]); } } else for (let k = 0; k < 2; k++) { const j = Math.floor(rnd() * L.length); L[j] = rnd() < 0.15 ? null : S[Math.floor(rnd() * S.length)]; } if (rnd() < 0.7) L[L.length - 1] = [0, 1, 6][Math.floor(rnd() * 3)]; return L; }
function weiseNote(L) { const T = L.filter((x) => x !== null); let glatt = 0, falsch = 0, wieder = 0; for (let i = 1; i < T.length; i++) { const d = Math.abs(T[i] - T[i - 1]); if (d > 0 && d < 4) glatt++; if (d === 6 || d === 1) falsch++; if (i > 2 && T[i] === T[i - 2]) wieder++; } const n = T.length || 1; return glatt / n + 0.5 * Math.min(2, falsch) - 0.35 * Math.max(0, falsch - 2) + 0.3 * wieder / n + (T[T.length - 1] !== 0 ? 0.3 : 0) - Math.abs(L.length - 9) * 0.05; }
/** Was in einer Nacht oben geschehen kann (unten/nacht.js) */
export const TATEN = ['licht', 'gestohlen', 'zeichen', 'fort', 'tueren', 'garten', 'figur', 'lied'];

// ──────────────────────────────────────────────────────────────────────────── Die Familie ──

export class Dunkel {
  /** @param {object} o { rnd, oben: Familie der Oberwelt (oder null), leer: ohne Anfangsbestand } */
  constructor({ rnd, oben = null }) {
    this.rnd = rnd; this.oben = oben; this.nr = 1; this.list = []; this.gegangen = []; this.kennt = new Set(); this.rat = new Rat({ fam: this, rnd }); this.haus = [[], [], []]; this.wesen = Object.fromEntries(Object.keys(VERWORFENE).map((k) => [k, []])); this.szenen = SZENEN_0.map((s) => ({ s, n: 0, r: 0 })); this.weisen = []; this.taten = Object.fromEntries(TATEN.map((k) => [k, 1])); this.schritte = 0; this.sicht = null; this.frueher = { haus: [], szene: [], jaeger: {} };
    this.L = { haus: new Lerner(HAUS_AHNUNG), szene: new Lerner(SZENE_AHNUNG), jaeger: new Lerner(JAEGER_AHNUNG) }; this._sitz({ name: 'Der Erste', gemuet: 'dunkel', wille: willeSeed(3), erster: true, recht: 6 }); for (let e = 0; e < 3; e++) this.haus[e].push({ g: pruefeHaus({ ...HAUS_0, s: 4711 + e * 977 }), n: 0, r: 0, von: 'Der Erste', name: '' });
  }
  /** Von früher, aus der Bibliothek (erinnerung.js): Häuser, Szenen und Jäger, die hier schon einmal galten. Jedes fünfte Mal ist eines davon ein Elternteil. @returns {number} */
  erinnere(E) { const L = (k) => (Array.isArray(E?.[k]) ? E[k].slice(0, 12) : []), F = (this.frueher = { haus: L('haus').filter((x) => x?.g && typeof x.g === 'object').map((x) => pruefeHaus(x.g)), szene: L('szene').map((x) => pruefeSzene(x)).filter(Boolean), jaeger: {} }); for (const x of L('jaeger')) if (typeof x?.als === 'string' && Object.hasOwn(VERWORFENE, x.als) && x.p && typeof x.p === 'object') (F.jaeger[x.als] ||= []).push(pruefe(x.p)); return F.haus.length + F.szene.length + Object.values(F.jaeger).flat().length; }
  geist(id) { return this.list.find((x) => x.id === id) || null; }
  get kopf() { return this.list[0]; }
  _sitz(o) { const g = { id: this.nr++, name: '', gemuet: GEMUET[Math.floor(this.rnd() * GEMUET.length)], wille: willeSeed(this.nr), recht: 1, unrecht: 1, seit: 0, gen: 0, werke: 0, neigung: 1, ...o }; this.list.push(g); return g; }

  /** Wer oben abtreten musste, kommt hier an und bringt seinen Willen mit */
  fall(a, e) {
    if (this.kennt.has(a.name)) return null; this.kennt.add(a.name); let h = 7; for (const c of a.name) h = (h * 31 + c.charCodeAt(0)) >>> 0; let w = null; try { w = a.wille ? canon(parse(String(a.wille), WILLE)) : null; } catch { w = null; }
    const g = this._sitz({ name: a.name, gen: a.gen || 0, seit: e, wille: w || willeSeed(1 + (h % 9999)), gemuet: GEMUET[h % GEMUET.length] }), aus = [{ art: 'gefallen', name: g.name, gemuet: g.gemuet }];
    if (this.list.length > SITZE) { const x = this.list.slice(1, -1).sort((p, q) => (p.recht + 1 + p.werke * 0.3) / (p.recht + p.unrecht + 2) - (q.recht + 1 + q.werke * 0.3) / (q.recht + q.unrecht + 2))[0]; this.list.splice(this.list.indexOf(x), 1); this.gegangen.push(x.name); if (this.gegangen.length > 40) this.gegangen.shift(); aus.push({ art: 'still', name: x.name }); } return aus;
  }

  /** Ein Antrag im Rat der Tiefe. x: { was, von, gut, neu, fehlt, last, weicht, mein } */
  antrag(art, x, e) { const b = this.rat.frage({ art, ...x }, e, { still: true }); this.rat.eintrag(b, b.ja && x.ref ? x.ref : null); return b.ja; }
  _wer() { const L = this.list; return L[Math.floor(this.rnd() ** 1.4 * L.length)]; }
  _name() { return cap(makeName(Math.floor(this.rnd() * 1e9) >>> 0, 2)); }

  /**
   * Eine Epoche der Tiefe, in Scheiben. ms: Rechenzeit. Reihum: ein Haus, eine Szene, ein Jäger, eine Weise.
   * @returns {Array} was geschah (für Tagebuch und Chronik)
   */
  *schritt(e, ms = 200, uhr = () => performance.now()) {
    const log = []; for (const a of this.oben?.ahnen || []) { const x = this.fall(a, e); if (x) log.push(...x); } this.rat.pruefe(e, (art, ref) => this._bewaehrt(art, ref)); const k = this.schritte++ % 6, ende = uhr() + ms; let r = null;
    if (k === 0 || k === 3) r = yield* this._haus(e, ende, uhr); else if (k === 1 || k === 4) r = yield* this._szene(e, ende, uhr); else if (k === 2) r = yield* this._jaeger(e, ende, uhr); else r = this.schritte % 12 ? this._weise(e) : this._tat(e); if (r) log.push(r); return log;
  }
  _bewaehrt(art, ref) { const [w, k] = String(ref).split(':'), x = w === 's' ? this.szenen.find((q) => q.s.id === k) : w === 'h' ? this.haus.flat().find((q) => String(q.g.s) === k) : w === 'j' ? Object.values(this.wesen).flat().find((q) => q.id === k) : null; if (!x) return -1; return x.n < 1 ? 0 : x.r / x.n > 0.75 ? 1 : x.r / x.n < 0.4 ? -1 : 0; }

  /** Sucht unter vielen Entwürfen den, der am meisten verspricht – oder von dem man am wenigsten weiß */
  *_suche(mach, merk, L, hat, ende, uhr, g, mindest = 12) { let best = null; for (let i = 0; i < mindest || uhr() < ende; i++) { const x = mach(); if (!x) continue; const f = merk(x); if (!f || f.some((v) => !Number.isFinite(v))) continue; const [m, u] = L.sieh(f); let neu = 2; for (const q of hat) neu = Math.min(neu, abstand(f, q)); const v = m + 0.7 * u + 0.35 * Math.min(1, neu) + (g ? g(f) : 0); if (!best || v > best.v) best = { x, f, m, u, neu, v }; if (i % 6 === 5) yield 0; if (i > 400) break; } return best; }

  *_haus(e, ende, uhr) {
    const { rnd } = this, tief = [0, 0, 0, 1, 2][Math.floor(rnd() * 5)], P = this.haus[tief], wer = this._wer(), lieb = LIEBE[wer.gemuet] || {}, mein = (f) => HAUS_MERKMALE.reduce((s, k, i) => s + (lieb[k] || 0) * f[i], 0) * 0.45, ganz = (g) => { const h = plane(g); return hausMerkmale(h); }, hat = P.map((x) => x.f ||= ganz(x.g));
    const alt = this.frueher.haus, mach = () => { if (alt.length && rnd() < 0.05) return { ...alt[Math.floor(rnd() * alt.length)] }; const a = (alt.length && rnd() < 0.2 ? alt[Math.floor(rnd() * alt.length)] : P[Math.floor(rnd() * P.length)]?.g) || HAUS_0, b = P[Math.floor(rnd() * P.length)]?.g || HAUS_0, o = { s: Math.floor(rnd() * 2 ** 31) }; const ganzneu = rnd() < 0.14; for (const [k, [x, y]] of Object.entries(ERBE)) { const v = ganzneu ? x + (y - x) * rnd() : rnd() < 0.5 ? a[k] : b[k]; o[k] = rnd() < 0.3 ? v + (rnd() + rnd() - 1) * (y - x) * 0.45 : v; } if (rnd() < 0.45) o.stil = Math.floor(rnd() * 6); if (rnd() < 0.35) o.verfall = 0.25 + 0.6 * rnd(); if (tief < 2 && rnd() < 0.5) o.warm = Math.max(o.warm, 0.4); return pruefeHaus(o); }, art = {}; for (const x of P) art[x.g.stil] = (art[x.g.stil] || 0) + 1; let seh = null;
    const b = yield* this._suche(() => (seh = mach()), ganz, this.L.haus, hat, ende, uhr, (f) => mein(f) - 0.42 * (art[seh.stil] || 0)); if (!b) return null; const schw = P.length >= HAEUSER ? P.slice().sort((x, y) => this._wert(x) - this._wert(y))[0] : null, name = this._name(), ok = this.antrag('haus', { was: name, von: wer, gut: b.m * 1.2 - 1.6, neu: Math.min(2, b.neu * 1.6), fehlt: 1 - P.length / HAEUSER, last: 0.3, weicht: schw ? klemm(this._wert(schw) - 1.4, -3, 3) : -1, mein: (g) => klemm((HAUS_MERKMALE.reduce((s, k, i) => s + (LIEBE[g.gemuet]?.[k] || 0) * b.f[i], 0) - 0.55) * 2, -1, 1), ref: `h:${b.x.s}` }, e);
    if (!ok) return { art: 'abgelehnt', was: 'haus', name, von: wer.name }; if (schw) P.splice(P.indexOf(schw), 1); P.push({ g: b.x, f: b.f, n: 0, r: 0, von: wer.name, name }); wer.werke++; this.sicht = null; return { art: 'haus', name, von: wer.name, ebene: tief, stil: b.x.stil };
  }
  /** Was ist ein Entwurf wert? Erwartung und Erfahrung, je mehr Erfahrung, desto mehr zählt sie */
  _wert(x) { const m = x.f ? this.L.haus.sieh(x.f)[0] : 1.5; return x.n ? (m * 2 + (x.r / x.n) * 1.6 * x.n) / (2 + x.n) : m; }

  *_szene(e, ende, uhr) {
    const { rnd } = this, wer = this._wer(), P = this.szenen, hat = P.map((x) => x.f ||= szeneMerkmale(x.s)), alt = this.frueher.szene, pick = () => (alt.length && rnd() < 0.2 ? alt[Math.floor(rnd() * alt.length)] : P[Math.floor(rnd() ** 1.5 * P.length)].s); P.sort((x, y) => this._swert(y) - this._swert(x)); const mach = () => { const q = rnd(); return q < 0.5 ? aendereSzene(rnd, pick(), 0.25 + 0.4 * rnd()) : q < 0.82 ? mischeSzene(rnd, pick(), pick()) : wuerfleSzene(rnd); };
    // Von jeder Sorte höchstens zwei: Wer immer denselben Trick spielt, erschreckt bald niemanden mehr
    const sorte = {}; for (const x of P) sorte[nische(x.s)] = (sorte[nische(x.s)] || 0) + 1; let seh = null; const b = yield* this._suche(() => (seh = mach()), szeneMerkmale, this.L.szene, hat, Math.min(ende, uhr() + 60), uhr, () => -0.55 * (sorte[nische(seh)] || 0), 90); if (!b || P.some((x) => x.s.id === b.x.id)) return null; const gleich = P.filter((x) => nische(x.s) === nische(b.x)), L2 = gleich.length >= 2 ? gleich : P.length >= SZENEN ? P.slice() : null, schw = L2 ? L2.sort((x, y) => this._swert(x) - this._swert(y))[0] : null, name = this._name(), ok = this.antrag('szene', { was: name, von: wer, gut: b.m - 1.2, neu: Math.min(2, b.neu * 1.4), fehlt: 1 - P.length / SZENEN, last: 0.15, weicht: schw ? klemm(this._swert(schw) - 1.2, -3, 3) : -1, mein: (g) => (((g.id * 13 + b.x.s.length * 5) % 7) - 3) * 0.2, ref: `s:${b.x.id}` }, e);
    if (!ok) return null; if (schw) P.splice(P.indexOf(schw), 1); b.x.n = name; b.x.von = wer.name; P.push({ s: b.x, f: b.f, n: 0, r: 0 }); wer.werke++; this.sicht = null; return { art: 'szene', name, von: wer.name };
  }
  _swert(x) { const m = this.L.szene.sieh((x.f ||= szeneMerkmale(x.s)))[0]; return x.n ? (m * 1.5 + (x.r / x.n) * 1.5 * x.n) / (1.5 + x.n) : m; }

  *_jaeger(e, ende, uhr) {
    const { rnd } = this, K = Object.keys(VERWORFENE), art = K[Math.floor(rnd() * K.length)], P = this.wesen[art], wer = this._wer(), urbild = VERWORFENE[art], alt = this.frueher.jaeger[art] || [], pick = () => (alt.length && rnd() < 0.2 ? alt[Math.floor(rnd() * alt.length)] : P.length && rnd() < 0.75 ? P[Math.floor(rnd() * P.length)].p : urbild), hat = [jaegerMerkmale(urbild, art), ...P.map((x) => (x.f ||= jaegerMerkmale(x.p, art)))];
    // Größe und Gangart bleiben, wie sie sind: Das Wesen muss noch durch die Türen passen, und man soll es am Gang erkennen
    const mach = () => { let p = rnd() < 0.3 && P.length ? mische(rnd, pick(), pick()) : pick(); p = aendere(rnd, p, 0.08 + 0.3 * rnd()); const o = { ...p, name: urbild.name, rumpf: { ...p.rumpf, lang: klemm(p.rumpf.lang, urbild.rumpf.lang * 0.88, urbild.rumpf.lang * 1.1), auf: urbild.rumpf.auf, hoch: klemm(p.rumpf.hoch, urbild.rumpf.hoch * 0.9, urbild.rumpf.hoch * 1.08) }, glieder: urbild.glieder.map((g, i) => { const q = p.glieder[i]?.rolle === g.rolle ? p.glieder[i] : g; return { ...q, rolle: g.rolle, ordnung: g.ordnung, zahl: g.rolle === 'bein' ? g.zahl : q.zahl, lang: klemm(q.lang, g.lang * 0.85, g.lang * 1.15) }; }) }; o.haut = { ...o.haut, licht: urbild.haut.licht, leucht: Math.min(o.haut.leucht, urbild.haut.leucht + 0.1), alt: Math.max(0.6, o.haut.alt), schiller: 0, fell: Math.min(0.2, o.haut.fell) }; for (const c of ['grund', 'zweit', 'bauch']) { const m = (o.haut[c][0] + o.haut[c][1] + o.haut[c][2]) / 3; o.haut[c] = o.haut[c].map((v) => klemm(m + (v - m) * 0.7, 0.03, 0.62)); } return pruefe(o); };
    const b = yield* this._suche(mach, (p) => jaegerMerkmale(p, art), this.L.jaeger, hat, Math.min(ende, uhr() + 80), uhr, null, 40); if (!b) return null; const schw = P.length >= PLAENE ? P.slice().sort((x, y) => this._jwert(x) - this._jwert(y))[0] : null, name = this._name(), id = Math.floor(rnd() * 2 ** 31).toString(36), ok = this.antrag('jaeger', { was: name, von: wer, gut: b.m * 1.3 - 1, neu: Math.min(2, b.neu * 1.5), fehlt: 1 - P.length / PLAENE, last: 0.25, weicht: schw ? klemm(this._jwert(schw) - 1, -3, 3) : -1, mein: (g) => (g === wer ? 0.8 : (((g.id * 11 + e) % 7) - 3) * 0.2), ref: `j:${id}` }, e);
    if (!ok) return null; if (schw) P.splice(P.indexOf(schw), 1); P.push({ id, p: { ...b.x, name }, f: b.f, n: 0, r: 0, von: wer.name, name }); wer.werke++; this.sicht = null; return { art: 'jaeger', name, als: art, von: wer.name };
  }
  _jwert(x) { const m = this.L.jaeger.sieh(x.f)[0]; return x.n ? (m * 1.5 + (x.r / x.n) * x.n) / (1.5 + x.n) : m; }

  _weise(e) { const { rnd } = this, wer = this._wer(); let b = null, bn = -9; for (let i = 0; i < 60; i++) { const q = this.weisen.length && rnd() < 0.6 ? weise(rnd, this.weisen[Math.floor(rnd() * this.weisen.length)].L) : weise(rnd), n = weiseNote(q); if (n > bn && !this.weisen.some((x) => x.L.join() === q.join())) { bn = n; b = q; } } if (!b) return null; const name = this._name(), schw = this.weisen.length >= WEISEN ? this.weisen[0] : null; if (!this.antrag('weise', { was: name, von: wer, gut: bn - 0.9, neu: 0.9, fehlt: 1 - this.weisen.length / WEISEN, last: 0.05, weicht: schw ? weiseNote(schw.L) - 0.9 : -1, mein: (g) => (g === wer ? 0.7 : 0.1) }, e)) return null; if (schw) this.weisen.shift(); this.weisen.push({ L: b, name, von: wer.name }); wer.werke++; this.sicht = null; return { art: 'weise', name, von: wer.name }; }
  /** Was soll nachts oben geschehen? Jeder zieht in seine Richtung */
  _tat(e) { const { rnd } = this, wer = this._wer(), k = TATEN[Math.floor(rnd() * TATEN.length)], mehr = rnd() < 0.5; if (!this.antrag('tat', { was: k, von: wer, gut: 0.2, neu: 0.6, fehlt: mehr ? 1 / (1 + this.taten[k]) : this.taten[k] / 3, last: 0.1, weicht: 0, mein: (g) => ((g.id * 5 + TATEN.indexOf(k) * 3) % 5 > 1 ? 1 : -1) * (mehr ? 0.6 : -0.6) }, e)) return null; this.taten[k] = klemm(this.taten[k] * (mehr ? 1.35 : 0.74), 0.15, 3); this.sicht = null; return { art: 'tat', was: k, mehr, von: wer.name }; }

  /** Was der Mensch gezeigt hat. L: [{ k: 'szene' | 'haus' | 'jaeger', id, r: 0 (nichts) … 1,5 (sehr) }] */
  reaktion(L) {
    let n = 0; for (const x of Array.isArray(L) ? L.slice(0, 60) : []) { const r = num(x?.r, 0, 1.5, NaN); if (!Number.isFinite(r)) continue; const id = String(x.id); let q = null, l = null; if (x.k === 'szene') { q = this.szenen.find((s) => s.s.id === id); if (q) { q.f ||= szeneMerkmale(q.s); l = this.L.szene; } } else if (x.k === 'haus') { q = this.haus.flat().find((s) => String(s.g.s) === id); if (q) { q.f ||= hausMerkmale(plane(q.g)); l = this.L.haus; } } else if (x.k === 'jaeger') { q = Object.values(this.wesen).flat().find((s) => s.id === id); if (q) l = this.L.jaeger; } if (!q || !l) continue; q.n++; q.r += r; l.lerne(q.f, r * 2, x.k === 'haus' ? 0.5 : 1); n++; } return n;
  }

  /** Alles, was die Unterwelt davon braucht (unten/index.js) */
  fuerUnten() { return (this.sicht ||= { haus: this.haus.map((P) => P.map((x) => ({ ...x.g, name: x.name, von: x.von }))), wesen: Object.fromEntries(Object.entries(this.wesen).map(([k, P]) => [k, P.map((x) => ({ id: x.id, name: x.name, von: x.von, p: kurz(x.p) }))])), szenen: this.szenen.slice().sort((a, b) => this._swert(b) - this._swert(a)).map((x) => x.s), weisen: this.weisen.map((x) => x.L), taten: { ...this.taten }, familie: this.list.map((g) => ({ name: g.name, gemuet: g.gemuet, werke: g.werke, erster: !!g.erster })), gegangen: this.gegangen.slice(-12), chronik: this.rat.chronik.slice(-14).map((b) => ({ e: b.e, art: b.art, was: b.was, von: b.von, ja: b.ja, dafuer: b.dafuer.length, dagegen: b.dagegen.length })), gelernt: [this.L.szene.zahl, this.L.haus.zahl, this.L.jaeger.zahl].map((x) => Math.round(x)) }); }

  // ───────────────────────────────────────────────────────────────────────── Aufheben ──

  toJSON() { return { nr: this.nr, s: this.schritte, list: this.list.map((g) => ({ id: g.id, name: g.name, gemuet: g.gemuet, recht: runde(g.recht), unrecht: runde(g.unrecht), seit: g.seit, gen: g.gen, werke: g.werke, erster: g.erster ? 1 : undefined, wille: toText(g.wille) })), kennt: [...this.kennt].slice(-80), gegangen: this.gegangen, rat: this.rat.toJSON(), haus: this.haus.map((P) => P.map((x) => ({ g: x.g, n: x.n, r: runde(x.r), von: x.von, name: x.name }))), wesen: Object.fromEntries(Object.entries(this.wesen).map(([k, P]) => [k, P.map((x) => ({ id: x.id, p: kurz(x.p), n: x.n, r: runde(x.r), von: x.von, name: x.name }))])), szenen: this.szenen.map((x) => ({ s: x.s, n: x.n, r: runde(x.r) })), weisen: this.weisen, taten: this.taten, L: { haus: this.L.haus.toJSON(), szene: this.L.szene.toJSON(), jaeger: this.L.jaeger.toJSON() } }; }
  /** Liest einen Stand; Ungültiges entfällt einzeln */
  load(j) {
    if (!j || typeof j !== 'object' || !Array.isArray(j.list)) return false; const L = []; for (const q of j.list.slice(0, SITZE)) { if (!q || typeof q !== 'object') continue; let w = null; try { w = canon(parse(String(q.wille), WILLE)); } catch { continue; } L.push({ id: num(q.id, 1, 1e9, L.length + 1) | 0, name: wort(q.name) || this._name(), gemuet: GEMUET.includes(q.gemuet) ? q.gemuet : 'dunkel', recht: num(q.recht, 0, 1e4, 1), unrecht: num(q.unrecht, 0, 1e4, 1), seit: num(q.seit, 0, 1e6, 0) | 0, gen: num(q.gen, 0, 1e6, 0) | 0, werke: num(q.werke, 0, 1e6, 0) | 0, erster: !!q.erster, wille: w, neigung: 1 }); } if (!L.some((g) => g.erster)) return false; L.sort((a, b) => (b.erster ? 1 : 0) - (a.erster ? 1 : 0)); this.list = L; this.nr = Math.max(num(j.nr, 1, 1e9, 1) | 0, ...L.map((x) => x.id + 1)); this.schritte = num(j.s, 0, 1e9, 0) | 0; this.kennt = new Set([...(Array.isArray(j.kennt) ? j.kennt.slice(-80).map((x) => wort(x)) : []), ...L.map((x) => x.name)]); this.gegangen = (Array.isArray(j.gegangen) ? j.gegangen.slice(-40) : []).map((x) => wort(x)); this.rat.load(j.rat);
    if (Array.isArray(j.haus)) this.haus = [0, 1, 2].map((e) => { const P = (Array.isArray(j.haus[e]) ? j.haus[e].slice(0, HAEUSER) : []).filter((x) => x?.g).map((x) => ({ g: pruefeHaus(x.g), n: num(x.n, 0, 1e6, 0), r: num(x.r, 0, 1e6, 0), von: wort(x.von), name: wort(x.name) })); return P.length ? P : this.haus[e]; });
    if (j.wesen && typeof j.wesen === 'object') for (const k of Object.keys(this.wesen)) this.wesen[k] = (Array.isArray(j.wesen[k]) ? j.wesen[k].slice(0, PLAENE) : []).filter((x) => x?.p && typeof x.p === 'object').map((x) => { const p = pruefe(x.p); return { id: wort(x.id, 12), p, f: jaegerMerkmale(p, k), n: num(x.n, 0, 1e6, 0), r: num(x.r, 0, 1e6, 0), von: wort(x.von), name: wort(x.name) }; });
    if (Array.isArray(j.szenen)) { const S = j.szenen.slice(0, SZENEN).map((x) => { const s = pruefeSzene(x?.s); return s && { s, n: num(x.n, 0, 1e6, 0), r: num(x.r, 0, 1e6, 0) }; }).filter(Boolean); if (S.length >= 4) this.szenen = S; }
    if (Array.isArray(j.weisen)) this.weisen = j.weisen.slice(-WEISEN).filter((x) => Array.isArray(x?.L)).map((x) => ({ L: x.L.slice(0, 16).map((v) => (v === null ? null : num(v, -12, 24, 0) | 0)), name: wort(x.name), von: wort(x.von) })); if (j.taten && typeof j.taten === 'object') for (const k of TATEN) this.taten[k] = num(j.taten[k], 0.15, 3, 1); for (const k of ['haus', 'szene', 'jaeger']) this.L[k].load(j.L?.[k]); this.sicht = null; return true;
  }
}
/** Zu welcher Sorte gehört eine Szene? Woran sie endet, ob es dabei dunkel ist, ob jemand spricht */
const nische = (S) => { const h = S.s.find((x) => x.k === 'gestalt' || x.k === 'schlag' || (x.k === 'tuer' && x.art === 'krach')); return `${h ? h.k + (h.k === 'gestalt' ? h.art + h.tut : '') : 'nichts'}${S.s.some((x) => x.k === 'licht' && x.art === 'aus') ? 'D' : ''}${S.s.some((x) => x.k === 'stimme') ? 'S' : ''}`; };
const abstand = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2; return Math.sqrt(s); };
/** Kürzt die Zahlen eines Bauplans: drei Stellen genügen, um ihn wiederzuerkennen */
const kurz = (p) => JSON.parse(JSON.stringify(p, (k, v) => (typeof v === 'number' ? runde(v) : v)));
