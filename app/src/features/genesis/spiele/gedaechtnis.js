// Was die Gegner sich merken: wer gewonnen hat, wer wen gerammt hat, wie oft, und wie es zuletzt ausging. Daraus werden der Groll im
// nächsten Rennen, die Bemerkung auf der Startkarte und die kleine Geschichte danach. Dazu Bestzeiten, Siege und wie stark die Gegner
// gerade fahren oder spielen: Wer gewinnt, bekommt es mit besseren zu tun, wer verliert, mit geduldigeren.
//
// Reine Zahlen, kein three.js, kein DOM. Gespeichert wird über zustand(), geladen über lies(j) – beides darf fremd oder kaputt sein.

import { klemm } from './bahn.js';

const zahl = (x, a, b, d = 0) => { x = Number(x); return Number.isFinite(x) ? klemm(x, a, b) : d; }, schluessel = /^[\w:,.-]{1,40}$/, MAX_LEUTE = 160, MAX_PLAETZE = 240;
const tab = (o, f, max) => { const R = {}; let n = 0; if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (n >= max) break; if (!schluessel.test(k) || !v || typeof v !== 'object') continue; const x = f(v); if (x) { R[k] = x; n++; } } return R; };

export class Gedaechtnis {
  constructor() { this.neu(); }
  neu() { this.platz = {}; this.leute = {}; this.koennen = 0.3; this.geschick = 0.34; this.folge = 0; this.art = 'schnecke'; this.fahrten = 0; this.gesehen = {}; this.funde = {}; this.brett = {}; }

  zustand() { return { v: 1, platz: this.platz, leute: this.leute, koennen: Number(this.koennen.toFixed(3)), geschick: Number(this.geschick.toFixed(3)), folge: this.folge, art: this.art, fahrten: this.fahrten, gesehen: this.gesehen, funde: this.funde, brett: this.brett }; }
  lies(j) {
    this.neu(); if (!j || j.v !== 1) return this; this.platz = tab(j.platz, (v) => ({ best: zahl(v.best, 0, 1e5), runde: zahl(v.runde, 0, 1e4), siege: zahl(v.siege, 0, 1e6) | 0, mal: zahl(v.mal, 0, 1e6) | 0, saat: zahl(v.saat, 0, 4294967295) >>> 0, lohn: zahl(v.lohn, 0, 9) | 0, fassung: zahl(v.fassung, 0, 99) | 0, ...(v.t ? { t: zahl(v.t, 0, 1e15) } : {}), ...(v.pz ? { pz: zahl(v.pz, -1e6, 1e6) } : {}), geist: Array.isArray(v.geist) ? v.geist.slice(0, 2400).map((x) => zahl(x, -1e6, 1e6)) : undefined, spiel: v.spiel && typeof v.spiel === 'object' ? v.spiel : undefined }), MAX_PLAETZE);
    this.leute = tab(j.leute, (v) => ({ m: zahl(v.m, 0, 1e6) | 0, s: zahl(v.s, 0, 1e6) | 0, d: zahl(v.d, 0, 1e6) | 0, x: zahl(v.x, 0, 1e6) | 0, y: zahl(v.y, 0, 1e6) | 0, g: zahl(v.g, -1, 1), l: typeof v.l === 'string' ? v.l.slice(0, 12) : '', t: zahl(v.t, 0, 1e15) }), MAX_LEUTE); this.koennen = zahl(j.koennen, 0, 1.15, 0.3); this.geschick = zahl(j.geschick, 0, 1, 0.34); this.folge = zahl(j.folge, 0, 1e6) | 0; this.art = ['schnecke', 'same', 'muschel', 'pilz', 'qualle'].includes(j.art) ? j.art : 'schnecke'; this.fahrten = zahl(j.fahrten, 0, 1e6) | 0; this.gesehen = Object.fromEntries(Object.entries(j.gesehen && typeof j.gesehen === 'object' ? j.gesehen : {}).slice(0, 60).filter(([k]) => schluessel.test(k)).map(([k, v]) => [k, v ? 1 : 0])); this.funde = Object.fromEntries(Object.entries(j.funde && typeof j.funde === 'object' ? j.funde : {}).slice(0, 80).filter(([k]) => schluessel.test(k)).map(([k, v]) => [k, zahl(v, 0, 999) | 0])); this.brett = tab(j.brett, (v) => ({ n: zahl(v.n, 0, 1e6) | 0, s: zahl(v.s, 0, 1e6) | 0, v: zahl(v.v, 0, 1e6) | 0, l: zahl(v.l, -1, 1), g: zahl(v.g, 0, 1e4) | 0, t: zahl(v.t, 0, 1e15), lohn: zahl(v.lohn, 0, 9) | 0, d: v.d && typeof v.d === 'object' ? v.d : null }), 4); return this;
  }

  ort(k) { return (this.platz[k] ||= { best: 0, runde: 0, siege: 0, mal: 0, saat: 0, lohn: 0, fassung: 0 }); }
  kennt(k) { return this.platz[k] || null; }
  /** m: Rennen gegeneinander, s: Siege über dich, d: du warst vorn, x: von dir gerammt, y: hat dich gerammt, g: Groll (+) oder Zuneigung (−), l: was zuletzt war */
  wer(i) { return this.leute[i] || null; }

  /** Startwert für den Groll im Rennen: 0 … 1 */
  groll(i) { const p = this.leute[i]; return p ? klemm(p.g, 0, 1) : 0; }

  /** Eine Bemerkung für die Startkarte: [Textschlüssel, …Werte] */
  bemerkung(i, z = []) { const p = this.leute[i]; if (!p || !p.m) return ['mgM_neu']; if (p.l === 'ramm' && p.g > 0.25) return ['mgM_groll']; if (p.l === 'gerammt') return ['mgM_schuld']; if (p.m >= 3 && p.s === 0) return ['mgM_immer']; if (p.m >= 3 && p.d === 0) return ['mgM_nie', p.s]; if (p.m >= 4) return ['mgM_rivale', p.d, p.s]; if (p.g < -0.3 || (z[2] > 0.75 && p.m > 1)) return ['mgM_freund']; return [p.l === 'vorn' ? 'mgM_schlug' : 'mgM_besiegt']; }

  /**
   * Nach einem Rennen. E: { ort, zeit, runde, platz (1…6), leute: [{ i, platz, z, rammVonDir, rammGegenDich, tinte, blase, bruecke }] }
   * @returns {object} { best, bestRunde, ersterSieg, erste, lohn } was neu ist
   */
  rennen(E) {
    const O = this.ort(E.ort), aus = { best: !O.best || E.zeit < O.best, bestRunde: E.runde > 0 && (!O.runde || E.runde < O.runde), ersterSieg: false, erste: !O.mal, lohn: 0 }; O.mal++; this.fahrten++; if (aus.best) O.best = Number(E.zeit.toFixed(2)); if (aus.bestRunde) O.runde = Number(E.runde.toFixed(2)); if (!(O.lohn & 1)) { O.lohn |= 1; aus.lohn += 1; } if (E.platz === 1) { O.siege++; this.folge++; if (!(O.lohn & 2)) { O.lohn |= 2; aus.lohn += 2; aus.ersterSieg = true; } } else this.folge = 0;
    this.koennen = klemm(this.koennen + [0.11, 0.045, 0.015, -0.03, -0.07, -0.11][klemm(E.platz, 1, 6) - 1], 0.08, 1.12);
    for (const q of E.leute) { const p = (this.leute[q.i] ||= { m: 0, s: 0, d: 0, x: 0, y: 0, g: 0, l: '', t: 0 }), stolz = q.z?.[3] ?? 0.5, guete = q.z?.[2] ?? 0.5; p.m++; if (q.platz < E.platz) p.s++; else p.d++; p.x += q.rammVonDir || 0; p.y += q.rammGegenDich || 0; p.g = klemm(p.g * 0.6 + (q.rammVonDir || 0) * (0.16 + 0.22 * stolz) - (q.rammGegenDich || 0) * 0.08 + (q.tinte ? 0.1 : 0) + (q.blase ? 0.1 : 0) - (q.bruecke ? 0.25 : 0) - (q.rammVonDir ? 0 : 0.1 + 0.2 * guete), -1, 1); p.l = q.rammVonDir > 1 ? 'ramm' : q.rammGegenDich > 0 && q.rammGegenDich > (q.rammVonDir || 0) ? 'gerammt' : q.platz < E.platz ? 'vorn' : 'hinten'; p.t = Date.now(); }
    const L = Object.entries(this.leute); if (L.length > MAX_LEUTE) for (const [k] of L.sort((a, b) => a[1].t - b[1].t).slice(0, L.length - MAX_LEUTE)) delete this.leute[k]; return aus;
  }

  /**
   * Nach einem erfundenen Spiel. E: { ort, art: Zielregel, sieg: 1 | 0.5 | 0, punkte, zeit, leben, wer: Nummer des Siegers, knapp, leute: [{ i, z, vorn, erwischt, geklaut }], namen }
   * Wer eine Vorgabe schafft, wird an der Zeit gemessen, sonst an Punkten. @returns {object} { best, erste, ersterSieg, lohn }
   */
  partie(E) {
    const O = this.ort(E.ort), min = E.art === 'zuerst' || E.art === 'quote', wert = min ? E.zeit : E.art === 'leben' ? E.zeit + E.leben * 10 : E.punkte, gilt = !min || E.sieg === 1, aus = { best: gilt && wert > 0 && (!O.best || (min ? wert < O.best : wert > O.best)), erste: !O.mal, ersterSieg: false, lohn: 0 }; O.mal++; this.fahrten++; if (aus.best) O.best = Number(wert.toFixed(2)); if (!(O.lohn & 1)) { O.lohn |= 1; aus.lohn += 1; } if (E.sieg === 1) { O.siege++; if (!(O.lohn & 2)) { O.lohn |= 2; aus.lohn += 1; aus.ersterSieg = true; } } this.geschick = klemm(this.geschick + (E.sieg === 1 ? 0.075 : E.sieg ? 0.01 : -0.055), 0.05, 1);
    for (const q of E.leute) { const p = (this.leute[q.i] ||= { m: 0, s: 0, d: 0, x: 0, y: 0, g: 0, l: '', t: 0 }), stolz = q.z?.[3] ?? 0.5, guete = q.z?.[2] ?? 0.5; p.m++; if (q.vorn) p.s++; else p.d++; p.g = klemm(p.g * 0.7 + (q.vorn ? -0.12 : 0.16 * stolz) - 0.14 * guete, -1, 1); p.l = q.erwischt + q.geklaut > 1 ? 'gerammt' : q.vorn ? 'vorn' : 'hinten'; p.t = Date.now(); } return aus;
  }
  /** Nach einer Lorenfahrt. E: { ende: 'da' | 'gefasst', weg: Meter } @returns {object} { best, erste, lohn } */
  fahrt(E) { const O = this.ort('lore'), m = Math.round(E.weg), aus = { best: !!O.mal && m > O.best, erste: !O.mal, lohn: 0 }; O.mal++; O.best = Math.max(O.best, m); if (E.ende === 'da') { O.siege++; for (const [n, b] of [[1, 1], [5, 2]]) if (O.siege >= n && !(O.lohn & b)) { O.lohn |= b; aus.lohn++; } } return aus; }
  /** Was zwischen dir und einem Gegner am Brett war. n: Partien, s: deine Siege, v: Niederlagen, l: wie die letzte ausging, g: Geheimnisse, d: was er gelernt hat (denker.js) */
  tisch(wer) { return (this.brett[wer] ||= { n: 0, s: 0, v: 0, l: 0, g: 0, t: 0, lohn: 0, d: null }); }
  /** Nach einer Partie am Brett. E: { wer, sieg } @returns {object} { ersterSieg, lohn } */
  brettpartie(E) { const B = this.tisch(E.wer), aus = { ersterSieg: false, lohn: 0 }; if (!(B.lohn & 1)) { B.lohn |= 1; aus.lohn++; } if (E.sieg && !(B.lohn & 2)) { B.lohn |= 2; aus.lohn++; aus.ersterSieg = true; } return aus; }
  /** Nach einem Ringflug. E: { ort, zeit, mitte, fehlt, geist: aufgeschriebener Flug } @returns {object} { best, erste, lohn } */
  flug(E) { const O = this.ort(E.ort), aus = { best: !O.best || E.zeit < O.best, erste: !O.mal, lohn: 0 }; O.mal++; this.fahrten++; if (aus.best) { O.best = Number(E.zeit.toFixed(2)); O.geist = E.geist.slice(0, 2400); O.siege++; } O.t = Date.now(); if (!(O.lohn & 1)) { O.lohn |= 1; aus.lohn += 1; } if (!E.fehlt && !(O.lohn & 2)) { O.lohn |= 2; aus.lohn += 1; } this._schlank(); return aus; }
  /** Flüge brauchen Platz: Aufgehoben werden die zwölf zuletzt geflogenen Bahnen */
  _schlank() { const L = Object.values(this.platz).filter((p) => p.geist?.length); if (L.length > 12) for (const p of L.sort((a, b) => (a.t || 0) - (b.t || 0)).slice(0, L.length - 12)) delete p.geist; }
  /** Nach einem Tauchgang. E: { ort, zeit, gefunden, von, funde: [Namen], alle: alles gefunden } @returns {object} { best, erste, lohn, neu: noch nie gefunden } */
  tauchgang(E) { const O = this.ort(E.ort), neu = E.funde.filter((k) => !this.funde[k]), aus = { best: E.alle && (!O.best || E.zeit < O.best), erste: !O.mal, lohn: 0, neu }; O.mal++; if (aus.best) O.best = Number(E.zeit.toFixed(2)); if (E.alle) O.siege++; for (const k of E.funde) this.funde[k] = Math.min(999, (this.funde[k] || 0) + 1); if (E.gefunden && !(O.lohn & 1)) { O.lohn |= 1; aus.lohn += 1; } if (E.alle && !(O.lohn & 2)) { O.lohn |= 2; aus.lohn += 1; } return aus; }

  /** Die kleine Geschichte dazu: [Textschlüssel, { a, b, n }] */
  spielgeschichte(E, neu) {
    const L = E.leute, name = (q) => E.namen[q?.i] || '', V = [], dazu = (k, g, a = null, n = 0, b = null) => V.push([g, k, { a: name(a), b: name(b), n }]), sieger = E.wer > 0 ? L[E.wer - 1] : null, wen = L[Math.floor(Math.random() * L.length)], dieb = [...L].sort((p, q) => q.geklaut - p.geklaut)[0], jaeger = [...L].sort((p, q) => q.erwischt - p.erwischt)[0];
    if (neu.ersterSieg) dazu('mgE_erst', 7); if (sieger) { dazu('mgE_verl', 4, sieger); if (E.knapp) dazu('mgE_verlknapp', 6, sieger); } if (E.sieg === 1 && wen) { dazu('mgE_sieg', 4, wen); if (E.knapp) dazu('mgE_knapp', 6, wen); const g = L.find((q) => this.leute[q.i]?.d >= 3 && !this.leute[q.i]?.s); if (g) dazu('mgE_nie', 5, g, this.leute[g.i].d); } if (dieb?.geklaut > 0) dazu('mgE_dieb', 5.5, dieb, dieb.geklaut); if (jaeger?.erwischt > 1) dazu('mgE_jaeger', 5.6, jaeger, jaeger.erwischt); if (E.sieg === 1 && L.length && E.jagd && !jaeger?.erwischt) dazu('mgE_frei', 6.2, jaeger); if (E.sieg === 0.5) dazu('mgE_gleich', 6, wen); if (L.length > 1) dazu('mgE_zwei', 3.4, L[0], 0, L[1]); if (!L.length) dazu(E.sieg === 1 ? 'mgE_alleinsieg' : 'mgE_allein', 4); dazu('mgE_neu', neu.erste ? 5 : 1); V.sort((p, q) => q[0] + (this.gesehen[`g${q[1]}`] ? -2.6 : 0) - p[0] - (this.gesehen[`g${p[1]}`] ? -2.6 : 0)); const w = V[0]; if (Object.keys(this.gesehen).filter((k) => k.startsWith('gmgE')).length > 8) for (const k in this.gesehen) if (k.startsWith('gmgE')) delete this.gesehen[k]; this.gesehen[`g${w[1]}`] = 1; return [w[1], w[2]];
  }

  /**
   * Die kleine Geschichte zum Rennen. E wie oben, dazu vorsprung (s, wenn du gewonnen hast) oder rueckstand (s), namen: i → Name, streit / freunde: [i, j] oder null
   * @returns {[string, object]} Textschlüssel und Werte { a, b, n }
   */
  geschichte(E, neu, vorher) {
    const n = E.namen, nach = (p) => E.leute.find((q) => q.platz === p), a = nach(E.platz === 1 ? 2 : 1), b = nach(E.platz <= 2 ? 3 : 2) || a, opfer = [...E.leute].sort((p, q) => (q.rammVonDir || 0) - (p.rammVonDir || 0))[0], taeter = [...E.leute].sort((p, q) => (q.rammGegenDich || 0) - (p.rammGegenDich || 0))[0], V = [], dazu = (k, g, A, B = null, z = 0) => V.push([g, k, { a: n[A?.i] || '', b: n[B?.i] || n[b?.i] || '', n: z }]); if (E.platz === 1) { if (neu.ersterSieg) dazu('mgG_sieg_erst', 6, a); if (this.folge >= 3) dazu('mgG_folge', 7, a, null, this.folge); if (E.vorsprung < 0.7) dazu('mgG_sieg_knapp', 8, a, b); if (E.vorsprung > 4) dazu('mgG_sieg_klar', 5, a); if (vorher?.[a.i] > 0.3) dazu('mgG_sieg_rache', 6.5, a); } else { if (E.rueckstand < 0.8) dazu('mgG_verl_knapp', 7, a); else dazu('mgG_verl_klar', 3, a); if (E.platz === 6) dazu('mgG_letzter', 6.5, a, b); }
    if (opfer?.rammVonDir > 2) dazu('mgG_ramm', 7.5, opfer, null, opfer.rammVonDir); else if (opfer?.rammVonDir > 0) dazu('mgG_ramm1', 4.5, opfer); if (taeter?.rammGegenDich > 1) dazu('mgG_gerammt', 5.5, taeter); for (const q of E.leute) { if (q.bruecke) dazu('mgG_bruecke', 6.2, q); if (q.tinte) dazu('mgG_tinte', 5.2, q); if (q.blase) dazu('mgG_blase', 5.4, q); if ((vorher?.[q.i] || 0) > 0.35 && !q.rammGegenDich) dazu('mgG_versoehnt', 5.8, q); } if (E.streit) dazu('mgG_streit', 5, { i: E.streit[0] }, { i: E.streit[1] }); if (E.freunde) dazu('mgG_freunde', 4.6, { i: E.freunde[0] }, { i: E.freunde[1] }); dazu('mgG_ruhe', 1, b); V.sort((p, q) => q[0] + (this.gesehen[`g${q[1]}`] ? -2.4 : 0) - p[0] - (this.gesehen[`g${p[1]}`] ? -2.4 : 0)); const w = V[0]; for (const k in this.gesehen) if (k.startsWith('gmgG') && Object.keys(this.gesehen).length > 40) delete this.gesehen[k]; this.gesehen[`g${w[1]}`] = 1; return [w[1], w[2]];
  }
}
