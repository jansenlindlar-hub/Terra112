// Denken zum Zusehen: eine Kopie eines echten Gehirns (evolve/gehirn.js), in die man hineinsehen und hineingreifen darf.
//
// GENESIS hat je Bereich ein kleines Netz: Eingaben (die Skizze eines Werks, blick.js) → 128 → 64 → Messwerte. Hier wird
// dasselbe Netz mit denselben Gewichten noch einmal geladen, in einen eigenen Speicher. Was man darin stumm schaltet, bleibt in
// der Kopie; das Netz, mit dem GENESIS arbeitet, erreicht von hier aus niemand. Gerechnet wird mit gewöhnlichen Schleifen, damit
// jede Zwischenzahl zu sehen ist – die Tests prüfen, dass dabei dasselbe herauskommt.

import { Gehirn, Kern } from '../../../evolve/gehirn.js';
import { SEHBAR, zusammenhang } from '../../../evolve/blick.js';
import { areas, gattung } from '../../../evolve/studio.js';
import { BEISPIELE } from '../../../evolve/schoenheit_daten.js';
import { ruesten } from '../../../evolve/domains/gebilde.js';
import { speciesMesh } from '../../../evolve/world.js';
import HIRN from '../../../evolve/hirn_start.js';

/** Die Bereiche, für die es ein Gehirn gibt, in der Reihenfolge, in der sie im Inneren stehen */
export const BEREICHE = ['form', 'wesen', 'koerper', 'bauwerk', 'mensch', 'gebilde', 'land', 'klang'].filter((id) => SEHBAR.includes(id));

export class Kopf {
  /** @param {string} id Bereich  @param {object|null} gelernt gespeicherte Gehirne dieses Geräts { Bereich: Daten }  @param {number} amp Relief der Welt */
  constructor(id, gelernt = null, amp = 620) {
    this.id = id; this.area = areas({ amp })[id]; this.h = new Gehirn(this.area, BEISPIELE[id], new Kern({ js: true })); this.eigen = !!(gelernt?.[id] && this.h.load(gelernt[id])); if (!this.eigen) this.h.load(HIRN[id]);
    this.S = this.h.netz.S; this.namen = [...this.area.sight, 'gelingt']; this.stumm = new Set(); this.a = this.S.map((n) => new Float32Array(n)); this.werke = [];
  }
  get wissen() { return this.h.k; }
  /** Wie treu die Vorhersagen zuletzt waren, 0 geraten … 1 genau */
  get treu() { return this.h.treu; }
  /** Nach wie vielen Werken ist Knoten i der Schicht l gewachsen (evolve/wachstum.js)? 0: Er war von Anfang an da */
  jung(l, i) { return this.h.wuchs?.jung[l - 1]?.[i] || 0; }
  /** Die letzte Veränderung, die geblieben ist, oder null: { art, wie, S, besser } */
  get wuchs() { return this.h.wuchs?.taten.filter((x) => !x.zurueck).at(-1) || null; }
  /** Gewicht von Knoten i der Schicht l zu Knoten j der nächsten */
  gewicht(l, i, j) { const n = this.h.netz, q = n.L[l]; return n.k.f[n.w + q.at + j * q.s + i]; }

  /** Die stärksten Verbindungen einer Schicht zur nächsten. Damit kein Knoten ohne Faser bleibt, bekommt jeder zuerst seine eigene stärkste. @returns {{i, j, w}[]} */
  staerkste(l, zahl) {
    const a = this.S[l], b = this.S[l + 1], L = [], da = new Set(), nimm = (i, j) => { const k = i * b + j; if (!da.has(k)) { da.add(k); L.push({ i, j, w: this.gewicht(l, i, j) }); } }; for (let j = 0; j < b; j++) { let bi = 0, bw = -1; for (let i = 0; i < a; i++) { const w = Math.abs(this.gewicht(l, i, j)); if (w > bw) { bw = w; bi = i; } } nimm(bi, j); } for (let i = 0; i < a; i++) { let bj = 0, bw = -1; for (let j = 0; j < b; j++) { const w = Math.abs(this.gewicht(l, i, j)); if (w > bw) { bw = w; bj = j; } } nimm(i, bj); }
    const R = []; for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) if (!da.has(i * b + j)) R.push([Math.abs(this.gewicht(l, i, j)), i, j]); R.sort((p, q) => q[0] - p[0]); for (const [, i, j] of R) { if (L.length >= zahl) break; nimm(i, j); } return L.sort((p, q) => Math.abs(q.w) - Math.abs(p.w)).slice(0, zahl);
  }

  /** Was die Skizze eines Programms zeigt – die Eingaben des Netzes */
  skizze(w) { if (w.x) return w.x; if (w.rez) zusammenhang((w.area ||= gattung(ruesten(w.rez, speciesMesh))).kontext); const x = new Float32Array(this.S[0] + 8); this.h.auge.sieh(w.p, x); if (w.rez) zusammenhang(null); return (w.x = x.slice(0, this.S[0])); }

  /** Rechnet vorwärts und merkt sich jede Zwischenzahl. stumm: Menge aus 'Schicht:Knoten'. @returns {Float32Array[]} Erregung je Schicht (die letzte: rohe Ausgaben) */
  rechne(x, stumm = this.stumm, a = this.a) {
    const n = this.h.netz, f = n.k.f, S = this.S; for (let i = 0; i < S[0]; i++) a[0][i] = stumm.size && stumm.has(`0:${i}`) ? 0 : x[i];
    for (let l = 0; l + 1 < S.length; l++) { const q = n.L[l], letzte = l === S.length - 2; for (let j = 0; j < S[l + 1]; j++) { const z = n.w + q.at + j * q.s; let r = f[z + S[l]]; for (let i = 0; i < S[l]; i++) r += f[z + i] * a[l][i]; if (!letzte && r < 0) r *= 0.1; a[l + 1][j] = !letzte && stumm.size && stumm.has(`${l + 1}:${j}`) ? 0 : r; } } return a;
  }
  /** Was GENESIS von einem Werk erwartet: Messwerte in ihren eigenen Einheiten, dazu die Aussicht, dass es überhaupt eines wird */
  erwarte(w, stumm = this.stumm) { const o = this.rechne(this.skizze(w), stumm)[this.S.length - 1], { m, s, nf } = this.h, e = new Float64Array(nf + 1); for (let j = 0; j < nf; j++) e[j] = m[j] + o[j] * s[j]; e[nf] = 1 / (1 + Math.exp(-o[nf])); return e; }
  /** Wie es wirklich ist: was das Auge am fertigen Werk misst */
  wirklich(w) { if (w.f) return w.f; const A = w.area || this.area, f = w.rez && !w.area ? null : A.measure(w.p); return (w.f = f ? Float64Array.from(f) : null); }
  /** Ein Messwert auf der Skala dessen, was in diesem Bereich üblich ist: 0 Mitte, ±1 eine Streuung */
  skala(j, v) { return j >= this.h.nf ? v * 2 - 1 : (v - this.h.m[j]) / this.h.s[j]; }
  /** Wie weit lag die Erwartung daneben? Mittlerer Abstand in Streuungen */
  fehler(w, stumm = this.stumm) { const e = this.erwarte(w, stumm), f = this.wirklich(w); if (!f) return NaN; let s = 0; for (let j = 0; j < this.h.nf; j++) s += Math.min(4, Math.abs(e[j] - f[j]) / this.h.s[j]); return s / this.h.nf; }

  /** Welche Werke erregen einen Knoten am stärksten? @returns {[number, object][]} */
  erregt(l, i, zahl = 3) { const leer = new Set(), a = this.S.map((n) => new Float32Array(n)), L = []; for (const w of this.werke) { this.rechne(this.skizze(w), leer, a); L.push([a[l][i], w]); } return L.sort((p, q) => q[0] - p[0]).slice(0, zahl); }
  /** Wer beliefert einen Knoten, wen beliefert er? Beiträge zum gerade gedachten Gedanken (Gewicht mal Erregung) */
  zufluss(l, j, zahl = 6) { const L = []; for (let i = 0; i < this.S[l - 1]; i++) L.push([this.gewicht(l - 1, i, j) * this.a[l - 1][i], i]); return L.sort((p, q) => Math.abs(q[0]) - Math.abs(p[0])).slice(0, zahl); }

  /**
   * Das Rätsel des irrenden Knotens: Bei manchen Werken führt ein einzelner Knoten der zweiten verborgenen Schicht die
   * Vorhersage in die Irre. Gesucht wird ein Werk, bei dem das Verstummen genau eines Knotens den Fehler deutlich verkleinert.
   * @returns {{ w, j, vorher, nachher, L: [Fehler, Knoten][] }|null}
   */
  irrtum(nimmer = new Set()) {
    const l = this.S.length - 2; let best = null; for (const w of this.werke) { if (nimmer.has(w.name)) continue; const f0 = this.fehler(w, new Set()); if (!Number.isFinite(f0) || f0 < 0.12) continue; const L = []; for (let j = 0; j < this.S[l]; j++) L.push([this.fehler(w, new Set([`${l}:${j}`])), j]); L.sort((p, q) => p[0] - q[0]); const g = (f0 - L[0][0]) / f0, klar = (L[1][0] - L[0][0]) / f0, v = g + klar * 0.6; if (g > 0.06 && (!best || v > best.v)) best = { w, j: L[0][1], vorher: f0, nachher: L[0][0], L, v }; } return best;
  }
}

/** Die Werke der Welt, geordnet nach Bereichen: { name, p, f, rez, art } – nur gelesen, nie verändert */
export function werkeDerWelt(welt) {
  const L = {}; for (const id of BEREICHE) L[id] = []; for (const a of welt.arten) if (L[a.dom]) L[a.dom].push({ name: a.name, p: a.p, f: a.f ? Float64Array.from(a.f) : null, rez: a.rez || null, art: a, dom: a.dom }); if (L.land && welt.land?.p) L.land.push({ name: welt.name, p: welt.land.p, f: null, art: null, dom: 'land' }); if (L.klang) for (const k of welt.klang?.patches || []) L.klang.push({ name: k.name, p: k.p, f: k.f ? Float64Array.from(k.f) : null, art: k, dom: 'klang' }); return L;
}

// ─────────────────────────────────────────────────────────────────── Der Wille als Baum ──

/** Zerlegt das Willensprogramm eines Geistes in einen Baum. @param {object} p kanonisches Programm  @param {object[]} OPS Befehle der Sprache @returns {{ knoten: {op, k?, ein?, kinder: number[], tiefe, von}[], wurzel }} */
export function willensbaum(p, OPS) {
  const B = p.sig.B, K = []; const geh = (r, tiefe, von) => { const i = K.length, q = { op: '', kinder: [], tiefe, von, ref: r }; K.push(q); if (r < B) { q.op = 'ein'; q.ein = r < p.sig.in.length ? p.sig.in[r].n : 'm'; return i; } const n = p.nodes[r - B], o = OPS[n[0]]; q.op = o ? o.name : 'baustein'; if (q.op === 'k') { q.k = n[1]; return i; } if (K.length > 90) return i; for (let e = 1; e < n.length; e++) q.kinder.push(geh(n[e], tiefe + 1, i)); return i; }; const wurzel = geh(p.outs[0], 0, -1); return { knoten: K, wurzel };
}
/** Rechnet den Baum mit bestimmten Eingaben aus: der Wert jedes Knotens. num: die Bedeutung der Befehle (lang.js) */
export function baumWerte(T, ein, OP, num) { const W = new Float64Array(T.knoten.length); for (let i = T.knoten.length - 1; i >= 0; i--) { const q = T.knoten[i]; W[i] = q.op === 'ein' ? ein[q.ein] ?? 0 : q.op === 'k' ? q.k : q.op === 'baustein' ? 0 : num(OP[q.op], ...q.kinder.map((c) => W[c])); } return W; }
