// Der Fundus: Hier geht nichts verloren. Jede eigenständige Fähigkeit behält ihre Bauanleitung, ihre Herkunft, eine kleine Probe, die sich jederzeit wieder ausführen lässt, was sie kann, woran sie scheiterte und was
// ihr noch fehlt. Ob sie gerade benutzt wird, steht auf einem anderen Blatt: Die laufende Auswahl darf klein sein, der Fundus nicht.
//
//   Fähigkeit  { id, x: Ausdruck, aus: [A, Stelle, B, Verbindung] | null, zweig, runde, wurzel, stand, kann, versagt, fehlt, belege, kosten, probe }
//   Stände     Grund · Vorschlag · bewährt · ruhend. „ruhend“ heißt: hat noch niemandem geholfen. Alter, seltene Nutzung oder ein schwacher Durchschnitt löschen nichts
//   Versuche   Jede Frage behält, welche Stücke und Paare an ihr schon probiert wurden und was es brachte, auch wenn es nichts war (frage.js · versucht)
//
// Gleiche Teile werden nur einmal gespeichert: Eine Zusammensetzung nennt ihre Teile, statt sie abzuschreiben. Beim Wiederherstellen wird sie aus ihnen neu gebaut und mit ihrer Probe verglichen.

import { STELLEN, belege, besetze, Fluss, groesse, ordne, pruefeStrom, rollen, schiebe, typ } from './strom.js';

// ───────────────────────────────────────────────────── Dieselben kleinen Proben für alle Zweige ──
const wurf = (s) => () => ((s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) >>> 8) / 0x7fffff;
/** Vier kurze Verläufe aus vier Tasten und drei Zeichen, für immer dieselben. An ihnen zeigt jede Fähigkeit, was sie tut */
export const PROBEN = Object.freeze([11, 23, 37, 53].map((saat) => { const r = wurf(saat), T = 48, A = new Uint8Array(T), O = new Uint8Array(T), F = new Uint8Array(T); for (let t = 0; t < T; t++) { A[t] = t && r() < 0.35 ? A[t - 1] : Math.floor(r() * 4); O[t] = Math.floor(r() * 3); F[t] = !t || r() < 0.12 ? 1 : 0; } return { k: 4, q: 3, T, A, O, F }; }));
const FEST = { n: 3, n2: 2, a: 'w', a2: 'w', s: 0, c: 1 };
/** Eine Fähigkeit in fester Besetzung: Rolle i spielt Taste i */
export function musterfassung(x) { const { t, z } = rollen(x); let y = x; const B = belege(x); y = B.find((b) => true && JSON.stringify(b).length) || x; y = B.length > 1 ? mitFesten(x) : B[0]; return besetze(y, [...Array(Math.max(t, 1)).keys()].map((i) => i % 4), [...Array(Math.max(z, 1)).keys()].map((i) => i % 3)); }
const mitFesten = (x) => { const g = (v) => { if (!Array.isArray(v)) return v; const y = v.map((u, i) => (i ? g(u) : u)); if (y[0] === 'zähl' || y[0] === 'pendel') { if (y[3] in FEST) y[3] = FEST[y[3]]; if (y[4] in FEST) y[4] = FEST[y[4]]; if (y[5] === 's') y[5] = 0; if (y[5] === 'voll') y[5] = y[3] - 1; if (y[5] === 'mitte') y[5] = y[3] >> 1; } if (y[0] === 'ist' && y[2] === 'c') y[2] = 1; return y; }; return g(x); };
/** Führt die Probe aus. @returns {string} Ströme aller vier Verläufe als Ziffern, dahinter eine Prüfzahl. Unfertige Stücke haben keine */
export function probe(x) { if (rollen(x).l) return 'unfertig'; const y = musterfassung(x); let s = '', h = 7; for (const p of PROBEN) { const Y = new Fluss(p).gib(y); for (let t = 0; t < p.T; t++) { h = (Math.imul(h, 31) + Y[t] + 1) | 0; if (p === PROBEN[0] && t < 24) s += Y[t]; } } return `${s}·${(h >>> 0).toString(36)}`; }

/** Womit jeder Zweig anfängt. Manche Stücke sind für sich allein nutzlos: Ihnen fehlt ein anderes */
export const GRUNDSTUECKE = Object.freeze([['T', 0], ['Z', 0], ['immer'], ['oder', ['T', 0], ['T', 1]], ['und', ['T', 0], ['loch', 'E']], ['nicht', ['loch', 'E']], ['ist', ['loch', 'W'], 'c'], ['gleich', ['Tat'], ['loch', 'W']], ['halte', ['Tat'], ['T', 0]], ['halte', ['loch', 'W'], ['T', 0]], ['halte', ['Zeichen'], ['T', 0]], ['zähl', ['T', 0], null, 'n', 'a', 0], ['zähl', ['immer'], ['T', 0], 'n', 'w', 'voll'], ['pendel', ['T', 0], ['T', 1], 'n', 'a', 's']]);

// ────────────────────────────────────────────────────────────────────── Zusammenstecken ──
/** Alle Stellen, an denen etwas anderes stehen könnte: { weg, art: 'E' | 'X' }. Rollen und leere Stellen sind offen für Ereignisse, Werte für andere Werte */
export function stellen(x) { const L = []; const geh = (y, weg, soll) => { if (y === null) { L.push({ weg, art: 'E' }); return; } if (!Array.isArray(y)) return; if (y[0] === 'loch') { L.push({ weg, art: y[1] === 'E' ? 'E' : 'X' }); return; } if ((y[0] === 'T' || y[0] === 'Z' || y[0] === 'immer') && weg.length) L.push({ weg, art: 'E' }); if ((y[0] === 'Tat' || y[0] === 'Zeichen') && soll === 'X') L.push({ weg, art: 'X' }); (STELLEN[y[0]] || []).forEach((s, i) => geh(y[i + 1], [...weg, i + 1], s[0])); }; geh(x, [], typ(x)); return L; }
const setzAn = (x, weg, y) => { if (!weg.length) return y; const z = x.slice(); z[weg[0]] = setzAn(x[weg[0]], weg.slice(1), y); return z; };
/** Offene Zahlen von B umbenennen, wenn A dieselben Namen schon benutzt */
const trenneZahlen = (B, A) => { const s = JSON.stringify(A); if (!/"n"|"a"/.test(s)) return B; const g = (v) => { if (!Array.isArray(v)) return v; const y = v.map((u, i) => (i ? g(u) : u)); if (y[0] === 'zähl' || y[0] === 'pendel') { if (y[3] === 'n') y[3] = 'n2'; if (y[4] === 'a') y[4] = 'a2'; if (y[5] === 's') y[5] = 0; } return y; }; return g(B); };
/**
 * Steckt B an einer Stelle in A. verbinde: null = alle Rollen verschieden · 'gleich' = B benutzt die Rollen von A der Reihe nach mit · j = die erste Rolle von B ist die j-te von A
 * @returns {Ausdruck|null}
 */
export function stecke(A, weg, B, verbinde = null) {
  const ra = rollen(A), rb = rollen(B); let b = trenneZahlen(B, A); if (verbinde === null) b = schiebe(b, ra.t, ra.z); else if (verbinde === 'gleich') { if (!ra.t || !rb.t) return null; } else { if (verbinde >= ra.t || !rb.t) return null; const g = (v) => { if (!Array.isArray(v)) return v; if (v[0] === 'T') return ['T', v[1] === 0 ? verbinde : ra.t + v[1] - 1]; if (v[0] === 'Z') return ['Z', v[1] + ra.z]; return v.map((u, i) => (i ? g(u) : u)); }; b = g(b); }
  const x = ordne(setzAn(A, weg, b)), r = rollen(x); return r.t > 4 || r.z > 2 || groesse(x) > 16 || pruefeStrom(x) ? null : x;
}
/** Alles, was entsteht, wenn man B in A steckt */
export function* paarungen(A, B) { const tb = typ(B); for (const s of stellen(A)) { if ((s.art === 'E') !== (tb === 'E')) continue; const da = new Set(); for (const v of [null, 'gleich', 0, 1, 2]) { const x = stecke(A, s.weg, B, v); if (!x) continue; const j = JSON.stringify(x); if (da.has(j)) continue; da.add(j); yield { x, weg: s.weg, v }; } } }

const ARTEN = new Map();
/** Kann B überhaupt irgendwo in A stehen? Schnell beantwortet, ohne etwas zu bauen */
export function passt(A, B) { let a = ARTEN.get(A); if (!a) { const S = stellen(A); ARTEN.set(A, (a = { E: S.some((s) => s.art === 'E'), X: S.some((s) => s.art === 'X') })); } return typ(B) === 'E' ? a.E : a.X; }

export class Fundus {
  constructor() { this.L = []; this.nach = new Map(); this.versuche = 0; for (const x of GRUNDSTUECKE) this.lege({ x, stand: 'Grund' }); }
  /** Legt eine Fähigkeit ab. Gibt es denselben Ausdruck schon, bleibt es bei einer; ähnliches Verhalten auf den Proben reicht nicht zum Zusammenlegen */
  lege({ x, aus = null, zweig = null, runde = 0, wurzel = null, stand = 'ruhend', kosten = 0, fehlt = null }) { const s = JSON.stringify(x), da = this.nach.get(s); if (da !== undefined) return this.L[da]; const f = { id: this.L.length, x, aus, zweig, runde, wurzel, stand, kosten, kann: [], versagt: [], fehlt, belege: {}, fragen: [], probe: probe(x) }; this.L.push(f); this.nach.set(s, f.id); return f; }
  hole(id) { return this.L[id] || null; }
  finde(x) { const i = this.nach.get(JSON.stringify(x)); return i === undefined ? null : this.L[i]; }
  /** Wo hat sie geholfen? Zehn Berichte aus derselben Welt sind ein Beleg */
  belege(id, wurzel, bit) { const f = this.L[id]; if (!f) return false; const neu = !(wurzel in f.belege); f.belege[wurzel] = Math.max(f.belege[wurzel] || 0, Math.round(bit * 10) / 10); return neu; }
  /** Von welchen anderen hängt sie ab? Mit allen Teilen der Teile, tiefste zuerst */
  abhaengig(id, L = []) { const f = this.L[id]; if (f?.aus) for (const i of [f.aus[0], f.aus[2]]) { this.abhaengig(i, L); if (!L.includes(i)) L.push(i); } return L; }
  /** Baut eine Fähigkeit allein aus ihrer Bauanleitung neu und vergleicht Ausdruck und Probe */
  baueNach(id, merk = new Map()) { if (merk.has(id)) return merk.get(id); const f = this.L[id]; let x = f.x; if (f.aus) { const [a, weg, b, v] = f.aus; x = stecke(this.baueNach(a, merk).x, weg, this.baueNach(b, merk).x, v); } const r = { x, gleich: JSON.stringify(x) === JSON.stringify(f.x) && probe(x) === f.probe }; merk.set(id, r); return r; }
  text() { return JSON.stringify({ art: 'GENESIS IV Fundus', L: this.L.map((f) => (f.aus ? { ...f, x: undefined } : f)), versuche: this.versuche }); }
  /** Stellt den Fundus aus Bauanleitungen wieder her. Weicht eine Probe ab, wird das gemeldet und nicht stillschweigend übernommen */
  static aus(t) { const d = JSON.parse(t), f = new Fundus(); f.L = []; f.nach = new Map(); f.fehler = []; for (const y of d.L) { let x = y.x; if (y.aus) x = stecke(f.L[y.aus[0]].x, y.aus[1], f.L[y.aus[2]].x, y.aus[3]); if (!x || probe(x) !== y.probe) f.fehler.push(y.id); const g = { ...y, x }; f.L.push(g); f.nach.set(JSON.stringify(x), g.id); } f.versuche = d.versuche; return f; }
}
