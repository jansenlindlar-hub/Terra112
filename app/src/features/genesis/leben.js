// Die lebende Welt: An den besonderen Orten wohnen Leute, und sie haben ein eigenes Leben. Sie freunden sich an, streiten,
// verlieben sich, reisen, verlaufen sich, bauen, träumen. Niemand schreibt vor, was geschieht: Es folgt aus dem, was sie sind
// (Mut, Neugier, Güte, Stolz, Träumerei), wen sie kennen und wo sie gerade sind. Auch wenn man weg ist, geht es weiter – beim
// nächsten Besuch ist die Zeit wirklich vergangen.
//
// Aus dem, was dabei schiefgeht, werden FÄDEN: Jemand ist nicht heimgekommen, ein Brief wurde nie überbracht, zwei reden
// nicht mehr. Wer will, kann sie aufnehmen. Was man dann tut, verändert die Simulation – und damit, was danach geschieht.
// Darum gehen die Geschichten nicht aus, und keine ist wie die andere.
//
// Reine Rechnung ohne Bild und Ton; gespeichert werden nur Zahlen und Namen. Die Worte stehen in geschichten.js.

import { makeName } from '../../evolve/library.js';
import { rng } from '../../core/math.js';
import { ANDENKEN, TUN, HATS } from './geschichten.js';

const MAX_LEUTE = 420, CHRONIK = 90, FAEDEN = 14, cap = (s) => s[0].toUpperCase() + s.slice(1), klemm = (x, a, b) => (x < a ? a : x > b ? b : x), num = (x, a, b, d) => { x = Number(x); return Number.isFinite(x) ? klemm(x, a, b) : d; }, wort = (s, n = 60) => String(s ?? '').replace(/[<>&"`]/g, '').slice(0, n);
/** Eine Stunde dort dauert so viele Sekunden hier; war man weg, vergeht die Zeit langsamer, höchstens sechzig Tage auf einmal */
export const STUNDE = 45, FERN = 420, HOECHSTENS = 24 * 60;

export class Leben {
  /** @param {object} o { seed, stand, welt: { orte: [{ id, name: {de, en}, genre, von, e }], arten: [ids der Menschen], werke: [Namen], geister: [Namen] } } */
  constructor({ seed = 1, stand = null, welt }) { this.rnd = rng(((stand?.r || seed * 7919) >>> 0) || 1); this.seed = seed; this.t = 0; this.leute = []; this.chronik = []; this.faeden = []; this.nr = 1; this.neu = []; this.getan = 0; this.wach = new Set(); this.setzeWelt(welt); if (stand) this.load(stand); this._siedle(); }

  setzeWelt(w) { this.welt = w; this.ort = new Map(w.orte.map((o) => [o.id, o])); if (this.leute.length) this._siedle(); }
  person(i) { return this.leute.find((p) => p.i === i) || null; }
  an(ort) { return this.leute.filter((p) => p.o === ort && !p.weg); }

  /** Jeder Ort bekommt seine ersten Bewohner; wessen Ort verschwunden ist, der zieht um */
  _siedle() {
    const O = this.welt.orte; if (!O.length) return; for (const p of this.leute) { if (!this.ort.has(p.h)) p.h = O[Math.floor(this.rnd() * O.length)].id; if (!this.ort.has(p.o)) p.o = p.h; }
    for (const o of O) if (!this.leute.some((p) => p.h === o.id) && this.leute.length < MAX_LEUTE) { const n = 3 + Math.floor(this.rnd() * 4); for (let i = 0; i < n; i++) this._person(o.id); const L = this.an(o.id); for (let i = 1; i < L.length; i++) if (this.rnd() < 0.7) this._mag(L[i], L[Math.floor(this.rnd() * i)], 0.25 + 0.5 * this.rnd()); if (this.t > 1) this._sag('c_neu', { x: o.name, d: o.von || 'GENESIS' }, o.id); }
  }
  _person(ort, eltern = null) { const r = this.rnd, i = this.nr++; let n; for (let k = 0; k < 30; k++) { n = cap(makeName((this.seed * 131 + i * 7907 + k * 104729) >>> 0, 2)); if (!this.leute.some((p) => p.n === n) && !this.welt.geister.includes(n)) break; } const z = [0, 1, 2, 3, 4].map((k) => (eltern ? klemm((eltern[0].z[k] + eltern[1].z[k]) / 2 + (r() - 0.5) * 0.4, 0, 1) : r())), p = { i, n, g: r() < 0.5 ? 0 : 1, h: ort, o: ort, a: Math.floor(r() * 1e6), z, s: 0.2, r: {}, k: 0, b: this.t, w: '', seit: this.t }; this.leute.push(p); return p; }
  zu(a, b) { return a.r[b.i] || 0; }
  _mag(a, b, d) { a.r[b.i] = klemm(this.zu(a, b) + d, -1, 1); b.r[a.i] = klemm(this.zu(b, a) + d * (0.7 + 0.3 * this.rnd()), -1, 1); }
  /** @returns {Array} Personen, die p am liebsten sind */
  freunde(p) { return Object.entries(p.r).filter((x) => x[1] > 0.3).sort((a, b) => b[1] - a[1]).map((x) => this.person(Number(x[0]))).filter(Boolean); }
  gegner(p) { return Object.entries(p.r).filter((x) => x[1] < -0.3).sort((a, b) => a[1] - b[1]).map((x) => this.person(Number(x[0]))).filter(Boolean); }
  _w(p) { return p ? { n: p.n, g: p.g } : null; }
  _sag(k, V, ort = null, wichtig = 0) { const e = { t: Math.round(this.t), k, V, v: Math.floor(this.rnd() * 6), o: ort, w: wichtig }; this.chronik.push(e); if (this.chronik.length > CHRONIK) { const i = this.chronik.findIndex((x) => !x.w); this.chronik.splice(i < 0 ? 0 : i, 1); } this.neu.push(e); return e; }

  // ─────────────────────────────────────────────────────────────────── Die Zeit vergeht ──

  /** @param {number} h Stunden der Welt */
  weiter(h) { let left = Math.min(HOECHSTENS, h); while (left > 0) { const d = Math.min(1, left); left -= d; this.t += d; this._stunde(d); } const N = this.neu; this.neu = []; return N; }
  _stunde(d) {
    const r = this.rnd, L = this.leute, n = L.length; if (!n) return; const oft = (f) => r() < f * d * n; for (const p of L) { p.s += (0.12 - p.s) * 0.01 * d; if (p.heim && this.t > p.heim) this._heimkehr(p); }
    const wer = () => L[Math.floor(r() * L.length)], neben = (p) => { const A = this.an(p.o).filter((q) => q !== p); return A.length ? A[Math.floor(r() * A.length)] : null; };
    // Alltag: Wer beieinander ist, lernt sich kennen – oder gerät aneinander
    for (let i = 0; i < n * 0.06 * d + r(); i++) { const a = wer(), b = neben(a); if (!b || a.weg) continue; const passt = 0.55 - Math.abs(a.z[2] - b.z[2]) * 0.4 - Math.max(0, a.z[3] + b.z[3] - 1.15) * 0.9 + (r() - 0.45) * 0.7, x0 = this.zu(a, b); this._mag(a, b, 0.16 * passt); const x = this.zu(a, b); if (x0 < 0.45 && x >= 0.45) { a.s += 0.2; b.s += 0.2; if (r() < 0.4) this._sag('c_bekannt', { a: this._w(a), b: this._w(b) }, a.o); } }
    if (oft(0.0011)) { const a = wer(), b = neben(a); if (b && r() < 0.35 + 0.5 * a.z[3]) { this._mag(a, b, -0.9 - 0.4 * r()); a.s -= 0.4; b.s -= 0.4; this._sag('c_streit', { a: this._w(a), b: this._w(b) }, a.o); } }
    if (oft(0.0006)) { const a = wer(), b = this.gegner(a)[0]; if (b && a.z[2] > 0.4 && b.o === a.o && !this._faden(a, b)) { this._mag(a, b, 0.9); a.s += 0.3; b.s += 0.3; this._sag('c_versoehnt', { a: this._w(a), b: this._w(b) }, a.o); } }
    if (oft(0.0007)) { const a = wer(), b = this.freunde(a).find((q) => !q.p && this.zu(q, a) > 0.6); if (b && !a.p && !a.weg && !a.klein && !b.klein && this.zu(a, b) > 0.6 && a.eltern !== b.i && b.eltern !== a.i && !(a.fam && a.fam === b.fam)) { a.p = b.i; b.p = a.i; a.s += 0.5; b.s += 0.5; this._sag('c_paar', { a: this._w(a), b: this._w(b) }, a.o); this._bald('fest', { a: a.i, b: b.i }, 20 + 60 * r()); } }
    if (oft(0.00035) && n < MAX_LEUTE) { const a = wer(), b = a.p && this.person(a.p); if (b && !a.weg && !b.weg && a.h === b.h && (a.kinder || 0) < 3) { const c = this._person(a.h, [a, b]); c.klein = this.t + 24 * 40; c.fam = b.fam = a.fam = a.fam || a.i; a.kinder = b.kinder = (a.kinder || 0) + 1; c.r[a.i] = c.r[b.i] = 0.9; a.r[c.i] = b.r[c.i] = 0.95; a.s = b.s = 0.9; this._sag('c_kind', { a: this._w(a), b: this._w(b), c: this._w(c) }, a.h, 1); } }
    if (oft(0.0016)) { const a = wer(); if (!a.weg && a.o === a.h && !a.klein && r() < 0.25 + 0.8 * a.z[1] && !this._betrifft(a)) { const Z = this.welt.orte.filter((o) => o.id !== a.o), z = Z[Math.floor(r() * Z.length)]; if (z) { a.o = z.id; a.heim = this.t + 8 + 50 * r(); if (r() < 0.5) this._sag('c_reise', { a: this._w(a), x: z.name }, a.h); } } }
    if (oft(0.0009)) { const a = wer(), W = this.welt.werke; if (!a.weg && W.length && a.z[4] > 0.35) { const b = this.freunde(a)[0], o = this.ort.get(a.o); a.s += 0.3; this._sag('c_werk', { a: this._w(a), b: this._w(b) || { n: o.name.de, g: 0 }, d: W[Math.floor(r() * W.length)], x: o.name }, a.o); } }
    if (oft(0.0005)) { const a = wer(), o = this.ort.get(a.o); if (!a.weg && a.z[4] > 0.3) { if (r() < 0.6) this._sag('c_lied', { a: this._w(a), x: o.name }, a.o); for (const q of this.an(a.o)) q.s += 0.1; } }
    if (oft(0.0004)) { const o = this.welt.orte[Math.floor(r() * this.welt.orte.length)]; this._sag(r() < 0.6 ? 'c_geruecht' : 'c_stern', { x: o.name }, o.id); }
    if (oft(0.00025)) { const O = this.welt.orte, x = O[Math.floor(r() * O.length)], y = O[Math.floor(r() * O.length)]; if (x !== y) { this._sag('c_tausch', { x: x.name, y: y.name }, x.id); for (const p of this.an(x.id)) { const q = this.an(y.id)[0]; if (q) this._mag(p, q, 0.2); } } }
    { const W = this.woerter && Object.values(this.woerter); if (W?.length && r() < 0.5 * d) { const w = W[Math.floor(r() * W.length)], a = this.person(w.kennt[Math.floor(r() * w.kennt.length)]), b = a && neben(a); if (b && !w.kennt.includes(b.i) && this.zu(a, b) > -0.2) w.kennt.push(b.i); } } for (const p of L) if (p.stummT && this.t > p.stummT) { p.stummT = p.stumm = 0; }
    for (const p of L) if (p.klein && this.t > p.klein) p.klein = 0; if (this.bald?.length) { const F = this.bald.filter((b) => b.t <= this.t); this.bald = this.bald.filter((b) => b.t > this.t); for (const b of F) this._eintritt(b); }
    if (this.faeden.length < FAEDEN && oft(0.0035)) this._spinne();
  }
  _bald(k, V, h) { (this.bald ||= []).push({ k, V, t: this.t + h }); }
  _eintritt({ k, V }) { if (k === 'fest') { const a = this.person(V.a), b = this.person(V.b), o = a && this.ort.get(a.o); if (a && b && o) { for (const p of this.an(a.o)) p.s = klemm(p.s + 0.4, -1, 1); this.fest = { o: a.o, bis: this.t + 6, a: a.i, b: b.i }; this._sag('c_fest', { a: this._w(a), b: this._w(b), x: o.name }, a.o, 1); } } }
  _heimkehr(p) { const o = this.ort.get(p.o); p.heim = 0; if (this._betrifft(p)) return; const x = this.rnd(); if (x < 0.12 + 0.12 * p.z[4]) { const F = this.freunde(p).find((q) => q.h === p.h); if (F && this.faeden.length < FAEDEN + 3) { this._faden_neu('suche', { a: F.i, b: p.i, x: p.o }); this._sag('c_verirrt', { a: this._w(p), x: o?.name }, p.h); return; } } if (x < 0.3) { p.h = p.o; this._sag('c_bleibt', { a: this._w(p), x: o?.name }, p.o); return; } if (this.rnd() < 0.4) this._sag('c_heim', { a: this._w(p), x: o?.name }, p.h); p.o = p.h; }

  // ───────────────────────────────────────────────────────────────────────────── Fäden ──

  _betrifft(p) { return this.faeden.some((f) => Object.values(f.d).includes(p.i) && (f.d.a === p.i || f.d.b === p.i)); }
  _faden(a, b) { return this.faeden.some((f) => [f.d.a, f.d.b].includes(a.i) && [f.d.a, f.d.b].includes(b.i)); }
  _faden_neu(art, d) { const f = { nr: this.nr++, art, d, s: 0, t: Math.round(this.t), v: Math.floor(this.rnd() * 6), an: false }; this.faeden.push(f); return f; }
  /** Sieht sich um, wo gerade etwas im Argen liegt, und macht einen Faden daraus */
  _spinne() {
    const r = this.rnd, L = this.leute.filter((p) => !p.weg && !p.klein && p.o === p.h && !this._betrifft(p)); if (L.length < 3) return null; const a = L[Math.floor(r() * L.length)], O = this.welt.orte, fern = O.filter((o) => o.id !== a.o), x = fern[Math.floor(r() * fern.length)]; if (!x) return null; const schlaeft = fern.filter((o) => !this.wach.has(o.id)), nah = (id) => (id ? O.find((o) => o.id === id) : null);
    const W = []; { const b = this.gegner(a).find((q) => !this._betrifft(q) && !q.weg); if (b) W.push(['frieden', { a: a.i, b: b.i }, 3]); } { const b = this.leute.find((q) => q.h !== a.h && !this._betrifft(q) && !q.weg && !q.klein && Math.abs(this.zu(a, q)) < 0.9 && r() < 0.2); if (b && !a.p) W.push(['bote', { a: a.i, b: b.i, x: b.o, ja: !b.p && r() < 0.5 + 0.3 * b.z[2] ? 1 : 0 }, 2]); }
    if (schlaeft.length) W.push(['traum', { a: a.i, x: schlaeft[Math.floor(r() * schlaeft.length)].id }, 2.2]); { const b = this.freunde(a)[0]; if (b) W.push(['finde', { a: a.i, b: b.i, x: x.id, n: Math.floor(r() * ANDENKEN.length) }, 2]); if (b && a.z[4] > 0.4) W.push(['stille', { a: a.i, b: b.i, x: x.id }, 0.8]); } if (a.z[4] > 0.45) W.push(['lied', { a: a.i, x: x.id, zahl: 0 }, 1.6]);
    { const o = O[Math.floor(r() * O.length)], G = [...new Set(O.map((q) => q.von).filter(Boolean))]; if (o.von && G.length > 2) W.push(['raetsel', { a: a.i, f: 'wer', x: o.id, ja: o.von, L: [o.von, ...G.filter((g) => g !== o.von).sort(() => r() - 0.5).slice(0, 2)].sort(() => r() - 0.5) }, 1.2]); const P = this.leute.filter((p) => p.p && p.h === a.h && p !== a), b = P[Math.floor(r() * P.length)], q = b && this.person(b.p); if (q) { const M = this.leute.filter((p) => p !== b && p !== q && p.h === a.h).sort(() => r() - 0.5).slice(0, 2); if (M.length === 2) W.push(['raetsel', { a: a.i, f: 'paar', b: b.i, ja: q.n, L: [q.n, ...M.map((p) => p.n)].sort(() => r() - 0.5) }, 1.2]); } }
    if (!W.length) return null; let s = r() * W.reduce((q, w) => q + w[2], 0); for (const w of W) if ((s -= w[2]) <= 0) { const f = this._faden_neu(w[0], w[1]); if (w[0] === 'finde') this._sag('c_verlust', { a: this._w(a), d: this._ding(w[1].n), D: this._ding(w[1].n, 1) }, a.o); if (w[0] === 'traum') this._sag('c_traum', { a: this._w(a), x: nah(w[1].x).name }, a.o); if (w[0] === 'stille') this._sag('c_stille', { a: this._w(a) }, a.o); return f; } return null;
  }
  _ding(n, nom = 0) { const A = ANDENKEN[n % ANDENKEN.length]; return { de: A[nom], en: nom ? cap(A[2]) : A[2] }; }
  /** Alles, was in den Sätzen eines Fadens eingesetzt wird */
  worte(f) { const d = f.d, a = this.person(d.a), b = d.b ? this.person(d.b) : null, x = this.ort.get(d.x); return { a: this._w(a), b: this._w(b), x: x?.name || { de: '…', en: '…' }, ...(d.n !== undefined ? { d: this._ding(d.n), D: this._ding(d.n, 1) } : {}) }; }
  /** Wo geht es weiter? { ort, wer, ding } */
  ziel(f) { const d = f.d; switch (`${f.art}${f.s}`) { case 'suche1': return { ort: d.x, wer: d.b }; case 'finde1': case 'lied1': case 'stille1': return { ort: d.x, ding: true }; case 'bote1': case 'frieden1': return { ort: this.person(d.b)?.o, wer: d.b }; case 'traum1': return { ort: d.x, wecken: true }; default: return { ort: this.person(d.a)?.o, wer: d.a }; } }

  // ─────────────────────────────────────────────────────────────────────────── Gespräche ──

  /**
   * Man spricht jemanden an. @returns {object} { wer, k: Satz, V: Worte, v: Fassung, wahl: [[id, Satz]…], f: Faden } – die
   * Sätze stehen in geschichten.js. Danach waehle(…) mit einer der Antworten.
   */
  sprich(i) {
    const p = this.person(i), r = this.rnd; if (!p) return null; const f = this.faeden.find((q) => this._dran(q, p)), out = (k, V, wahl, faden = null) => ({ wer: p, k, V: { a: this._w(p), ...V }, v: Math.floor(r() * 6), wahl, f: faden });
    if (f) { const V = this.worte(f), g = (k, w) => out(k, V, w, f); if (f.s === 0) { if (f.art === 'raetsel') return g(`raetsel_${f.d.f}`, f.d.L.map((n) => [`r:${n}`, n])); p.k++; return g(`${f.art}_1`, [['ja', 'w_ja'], ['nein', 'w_nein']]); }
      if (f.art === 'suche' && f.s === 1) return g('suche_2', [['heim', 'suche_w1'], ['bleib', 'suche_w2']]); if (f.art === 'frieden' && f.s === 1) return g('frieden_2', [['heim', 'frieden_w1'], ['bleib', 'frieden_w2']]); if (f.art === 'bote' && f.s === 1) { f.s = 2; return g(f.d.ja ? 'bote_2l' : 'bote_2n', [['ende', 'w_tschuess']]); }
      const k = f.art === 'suche' ? (f.d.heim ? 'suche_3' : 'suche_4') : f.art === 'frieden' ? (f.d.heim ? 'frieden_3' : 'frieden_4') : f.art === 'bote' ? (f.d.ja ? 'bote_3l' : 'bote_3n') : `${f.art}_3`; const L = this._fertig(f); return { ...g(k, [['ende', 'w_tschuess']]), lohn: L }; }
    const neu = !p.k, b = this.freunde(p)[0], c = this.gegner(p)[0]; p.k++; p.s = klemm(p.s + 0.05, -1, 1); if (neu) return out('hallo_neu', {}, [['beruf', 'w_mehr'], ['wo', 'w_wo'], ['ende', 'w_tschuess']]); const x = r(); if (p.o !== p.h) return out('reisender', { x: this.ort.get(p.h)?.name }, [['mehr', 'w_mehr'], ['ende', 'w_tschuess']]);
    return x < 0.3 ? out('hallo_kennt', {}, [['mehr', 'w_mehr'], ['wo', 'w_wo'], ['ende', 'w_tschuess']]) : x < 0.55 && b && p.s > 0.1 ? out('froh', { b: this._w(b) }, [['mehr', 'w_mehr'], ['ende', 'w_tschuess']]) : x < 0.75 && c ? out('traurig', { b: this._w(c) }, [['mehr', 'w_mehr'], ['ende', 'w_tschuess']]) : out('ruhig', {}, [['mehr', 'w_mehr'], ['wo', 'w_wo'], ['ende', 'w_tschuess']]);
  }
  /** Ist diese Person in diesem Faden gerade gefragt? */
  _dran(f, p) { if (f.s === 0) return f.d.a === p.i; const z = this.ziel(f); return z.wer === p.i && f.an; }
  /** Hat jemand hier etwas auf dem Herzen? (für das kleine Zeichen über dem Kopf) */
  anliegen(p) { return this.faeden.some((f) => this._dran(f, p)); }
  /** Eine Antwort. @returns {object|null} was darauf gesagt wird, wie bei sprich(); null: Gespräch zu Ende */
  waehle(g, id) {
    const p = g.wer, f = g.f, r = this.rnd, out = (k, V, wahl) => ({ wer: p, k, V: { a: this._w(p), ...V }, v: Math.floor(r() * 6), wahl, f: null });
    if (id === 'ja' && f) { f.an = true; f.s = 1; this.getan++; return out('dank', {}, [['ende', 'w_tschuess']]); } if (id === 'nein') return out('nein_gut', {}, [['ende', 'w_tschuess']]);
    if (id.startsWith('r:') && f) { const ja = id.slice(2) === f.d.ja; if (ja) { const L = this._fertig(f); return { ...out('raetsel_ja', {}, [['ende', 'w_tschuess']]), lohn: L }; } f.d.L = f.d.L.slice().reverse(); return out('raetsel_nein', {}, [['ende', 'w_tschuess']]); }
    if ((id === 'heim' || id === 'bleib') && f) { f.d.heim = id === 'heim' ? 1 : 0; f.s = 2; if (f.art === 'suche') { const b = this.person(f.d.b); if (id === 'heim') { b.o = b.h; } else { b.h = b.o; } } return { ...out(`${f.art}_r${id === 'heim' ? 1 : 2}`, this.worte(f), [['ende', 'w_tschuess']]) }; }
    if (id === 'beruf') { const T = TUN[this.ort.get(p.h)?.genre] || TUN.stille, t = T[p.a % T.length]; return out('beruf', { d: { de: t[0], en: t[1] } }, [['mehr', 'w_mehr'], ['wo', 'w_wo'], ['ende', 'w_tschuess']]); }
    if (id === 'mehr') { const N = this.chronik.filter((e) => this.t - e.t < 24 * 30 && !g.gehoert?.includes(e)), e = N[Math.max(0, N.length - 1 - Math.floor(r() * r() * N.length))]; if (e) return { ...out('neuigkeit', { d: { e } }, [['mehr', 'w_mehr'], ['ende', 'w_tschuess']]), gehoert: [...(g.gehoert || []), e] }; return out('ruhig', {}, [['ende', 'w_tschuess']]); }
    if (id === 'wo') { const S = this.welt.orte.filter((o) => !this.wach.has(o.id) && o.id !== p.o), o = S[Math.floor(r() * S.length)]; return o ? { ...out('hinweis_ort', { x: o.name }, [['ende', 'w_tschuess']]), zeig: o.id } : out('ruhig', {}, [['ende', 'w_tschuess']]); }
    return null;
  }
  /** Etwas wurde gefunden (Andenken, Ton, Stimme). @returns {object|null} Satz dazu */
  gefunden(nr) { const f = this.faeden.find((q) => q.nr === nr && q.s === 1); if (!f) return null; const V = this.worte(f); if (f.art === 'lied') { f.d.zahl++; if (f.d.zahl >= 3) f.s = 2; return { k: 'lied_fund', V: { ...V, d: String(f.d.zahl) } }; } f.s = 2; return { k: `${f.art}_fund`, V }; }
  /** Ein Ort wurde geweckt */
  geweckt(id) { this.wach.add(id); const o = this.ort.get(id); if (o) this._sag('c_wach', { x: o.name }, id, 1); for (const p of this.an(id)) p.s = klemm(p.s + 0.5, -1, 1); for (const f of this.faeden) if (f.art === 'traum' && f.d.x === id && f.s <= 1) { f.an = true; f.s = 2; } }
  /** Ein Faden ist zu Ende: Was sich dadurch ändert. @returns {object} Belohnung */
  _fertig(f) {
    this.faeden = this.faeden.filter((q) => q !== f); const V = this.worte(f), a = this.person(f.d.a), b = f.d.b ? this.person(f.d.b) : null, o = a?.o; if (a) { a.s = klemm(a.s + 0.6, -1, 1); a.dank = 1; }
    if (f.art === 'suche') { this._sag(f.d.heim ? 'c_du_suche' : 'c_du_bleib', V, o, 1); if (a && b) this._mag(a, b, 0.4); } if (f.art === 'finde') this._sag('c_du_ding', V, o, 1); if (f.art === 'bote') { this._sag('c_du_brief', V, o, 1); if (a && b) { this._mag(a, b, f.d.ja ? 0.9 : -0.1); if (f.d.ja && !a.p && !b.p) { a.p = b.i; b.p = a.i; b.h = b.o = a.h; this._sag('c_paar', V, a.h, 1); this._bald('fest', { a: a.i, b: b.i }, 6); } else a.s -= 0.3; } }
    if (f.art === 'frieden' && f.d.heim) { this._sag('c_du_frieden', V, o, 1); if (a && b) this._mag(a, b, 1.4); } if (f.art === 'lied') this._sag('c_du_lied', { ...V, x: this.ort.get(o)?.name }, o, 1); if (f.art === 'stille') this._sag('c_du_wort', V, o, 1); if (f.art === 'raetsel') this._sag('c_du_raetsel', V, o); return { funke: f.art === 'raetsel' ? 0 : 1, art: f.art, a: a?.i };
  }

  toJSON() { const n = (x) => Number(x.toFixed(2)); return { v: 1, r: Math.floor(this.rnd() * 2 ** 31) + 1, t: n(this.t), nr: this.nr, getan: this.getan, wach: [...this.wach], leute: this.leute.map((p) => ({ i: p.i, n: p.n, g: p.g, h: p.h, o: p.o, a: p.a, z: p.z.map(n), s: n(p.s), r: Object.fromEntries(Object.entries(p.r).filter((x) => Math.abs(x[1]) > 0.12).slice(-14).map(([k, v]) => [k, n(v)])), k: p.k, p: p.p || undefined, fam: p.fam, kinder: p.kinder, klein: p.klein || undefined, heim: p.heim ? n(p.heim) : undefined, weg: p.weg || undefined, unten: p.unten || undefined, uz: p.uz ? n(p.uz) : undefined, stummT: p.stummT ? n(p.stummT) : undefined, stumm: p.stumm ? n(p.stumm) : undefined, du: p.du ? n(p.du) : undefined, dank: p.dank || undefined, weiss: p.weiss?.length ? p.weiss : undefined })), du: this.du, woerter: this.woerter, chronik: this.chronik, faeden: this.faeden, bald: this.bald, fest: this.fest }; }
  load(j) {
    if (!j || typeof j !== 'object' || j.v !== 1) return; this.t = num(j.t, 0, 1e9, 0); this.nr = num(j.nr, 1, 1e9, 1) | 0; this.getan = num(j.getan, 0, 1e9, 0) | 0; this.wach = new Set((Array.isArray(j.wach) ? j.wach.slice(0, 2000) : []).map((x) => wort(x, 16)));
    const wv = (v) => (v && typeof v === 'object' ? (v.n !== undefined ? { n: wort(v.n), g: v.g ? 1 : 0 } : { de: wort(v.de, 90), en: wort(v.en, 90) }) : wort(v, 60)); this.leute = (Array.isArray(j.leute) ? j.leute.slice(0, MAX_LEUTE) : []).filter((p) => p && Number.isInteger(p.i) && p.n).map((p) => ({ i: p.i, n: wort(p.n, 24), g: p.g ? 1 : 0, h: wort(p.h, 16), o: wort(p.o, 16), a: num(p.a, 0, 1e6, 0) | 0, z: [0, 1, 2, 3, 4].map((k) => num(p.z?.[k], 0, 1, 0.5)), s: num(p.s, -1, 1, 0), r: Object.fromEntries(Object.entries(p.r && typeof p.r === 'object' ? p.r : {}).slice(0, 20).filter(([k]) => /^\d+$/.test(k)).map(([k, v]) => [k, num(v, -1, 1, 0)])), k: num(p.k, 0, 1e6, 0) | 0, p: Number.isInteger(p.p) ? p.p : undefined, fam: Number.isInteger(p.fam) ? p.fam : undefined, kinder: num(p.kinder, 0, 9, 0) | 0, klein: num(p.klein, 0, 1e9, 0), heim: num(p.heim, 0, 1e9, 0), weg: p.weg ? 1 : 0, unten: num(p.unten, 0, 2, 0) | 0, uz: num(p.uz, 0, 1e9, 0), stummT: num(p.stummT, 0, 1e9, 0), stumm: num(p.stumm, 0, 1e9, 0), du: num(p.du, -1, 1, 0), dank: p.dank ? 1 : 0, weiss: (Array.isArray(p.weiss) ? p.weiss.slice(-4) : []).map((x) => wort(x, 28)), b: 0 }));
    this.du = { n: wort(j.du?.n, 20), her: wort(j.du?.her, 28), beruf: wort(j.du?.beruf, 28), alter: num(j.du?.alter, 0, 130, 0) }; this.woerter = {}; for (const [k, v] of Object.entries(j.woerter && typeof j.woerter === 'object' ? j.woerter : {}).slice(-240)) if (v && typeof v === 'object') this.woerter[wort(k, 28)] = { y: wort(v.y, 60), von: num(v.von, 0, 1e9, 0) | 0, kennt: (Array.isArray(v.kennt) ? v.kennt.slice(0, 420) : []).filter(Number.isInteger), t: num(v.t, 0, 1e9, 0) };
    this.chronik = (Array.isArray(j.chronik) ? j.chronik.slice(-CHRONIK) : []).filter((e) => e && HATS(e.k)).map((e) => ({ t: num(e.t, 0, 1e9, 0), k: e.k, V: Object.fromEntries(Object.entries(e.V && typeof e.V === 'object' ? e.V : {}).slice(0, 8).map(([k, v]) => [k, wv(v)])), v: num(e.v, 0, 9, 0) | 0, o: wort(e.o, 16), w: e.w ? 1 : 0 }));
    const A = ['suche', 'finde', 'bote', 'frieden', 'traum', 'lied', 'stille', 'raetsel']; this.faeden = (Array.isArray(j.faeden) ? j.faeden.slice(0, 24) : []).filter((f) => f && A.includes(f.art) && f.d && typeof f.d === 'object' && this.person(f.d.a) && (f.d.b === undefined || this.person(f.d.b))).map((f) => ({ nr: num(f.nr, 0, 1e9, 0) | 0, art: f.art, d: Object.fromEntries(Object.entries(f.d).slice(0, 8).map(([k, v]) => [k, typeof v === 'number' ? num(v, 0, 1e9, 0) : Array.isArray(v) ? v.slice(0, 4).map((s) => wort(s, 24)) : wort(v, 24)])), s: num(f.s, 0, 3, 0) | 0, t: num(f.t, 0, 1e9, 0), v: num(f.v, 0, 9, 0) | 0, an: !!f.an }));
    this.bald = (Array.isArray(j.bald) ? j.bald.slice(0, 40) : []).filter((b) => b?.k === 'fest').map((b) => ({ k: 'fest', V: { a: num(b.V?.a, 0, 1e9, 0), b: num(b.V?.b, 0, 1e9, 0) }, t: num(b.t, 0, 1e9, 0) }));
  }
}
