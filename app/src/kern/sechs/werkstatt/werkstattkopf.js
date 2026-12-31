// Der Kopf der Werkstatt: Aus bezahlten Prüfungen werden Fälle, aus Fällen eigene Prüfwerkzeuge, und mit ihnen entscheidet GENESIS bei knappen Prüfungen, was sie misst, was sie prüfen lässt und was sie auslässt.
//
//   Sie kennt ihre eigenen Zahlen: Wie oft bestand bisher etwas, das kein Werkzeug beanstandet hat? Was hat ein Erfolg im Schnitt gekostet? Damit rechnet sie aus, ob eine Prüfung (10 Einheiten) lohnt, ob vorher eine Messung
//   die Wahl ändern könnte, oder ob sie die Gruppe auslässt.
import { BEDINGUNG, erfinde, groessen, kostenBed, messung, schlaegtAn, umstand } from './werkzeug.js';
export const PRUEFUNG = 10, WERKZEUGPREIS = 0.1;
const wort = (g) => g.replace(' (zweiter Hub)', '');
export { wort };
const NORM = { hubzeit: 5, haltezeit: 2 }; import { MERKMALE } from './werkzeug.js'; const LEER = new Float64Array(MERKMALE.length).fill(NaN);
export class Werkstattkopf {
  constructor({ werkzeuge = [], faelle = [], zahlen = null, blick = true } = {}) { this.mitBlick = blick; this.W = werkzeuge.map((w) => ({ ...w })); this.faelle = faelle; this.z = zahlen || { frei: [1, 12], beanstandet: [0.3, 12], erfolge: 0.5, kosten: 100 }; this.kosten = { messen: 0, pruefen: 0, erfinden: 0 }; this.nr = Math.max(0, ...this.W.map((w) => w.nr || 0)); this.tagebuch = []; }
  aktive() { return this.W.filter((w) => w.aktiv); }
  /** Eine bezahlte Prüfung wird zum Fall. Wer lernen will, misst den Entwurf unter allen Bedingungen durch */
  merke(A, P, urteil, Q = null) { if (!Q) { const a = umstand(A, P); Q = BEDINGUNG.map((_, i) => { if (i) this.kosten.messen += kostenBed(A, i); return groessen(messung(A, P, i), a); }); } this.faelle.push({ Q, gut: urteil.gut, grund: urteil.gut ? null : wort(urteil.grund[1]), alle: new Set((urteil.alle || []).map(wort)), auftrag: A.nr }); }
  /**
   * Erfindet Werkzeuge der Reihe nach: Jedes neue bekommt nur die Entwürfe zu sehen, die alle früheren durchgelassen haben, und soll dort die späteren Fehlschläge von den Erfolgen trennen. Gelernt wird an den älteren Fällen,
   * geprüft an den jüngeren. Nur was dort die Vorhersage verbessert, wird aktiv; alles andere ruht mit Begründung
   */
  lerne({ bedingungen, anteil = 0.65, hoechst = 6 } = {}) {
    const F = this.faelle, n = Math.floor(F.length * anteil), neu = [], versucht = new Set(); for (const w of this.W) if (w.aktiv) { /* bewährt es sich noch? */ const N = F.slice(w.seit), an = N.filter((f) => schlaegtAn(w, f.Q[w.b])), g = an.filter((f) => f.gut).length; if (an.length >= 8 && g / an.length > 0.6 * (N.filter((f) => f.gut).length / N.length)) { w.aktiv = false; w.grund = `hat später ${g} von ${an.length} Gute verworfen`; } }
    for (let runde = 0; runde < 2 && this.aktive().length < hoechst; runde++) {
      const durch = (f) => !this.aktive().some((w) => schlaegtAn(w, f.Q[w.b])), U = F.slice(0, n).filter(durch), T = F.slice(n).filter(durch); const w = erfinde(U.map((f) => ({ Q: f.Q, ja: !f.gut })), { bedingungen, verworfen: versucht, preis: BEDINGUNG.map((_, i) => (i ? 2 * kostenBed(NORM, i) : 0)) }); this.kosten.erfinden += 1; if (!w) break; versucht.add(`${w.b}.${w.m}.${w.r}`); const zahl = (L) => { let a = 0, b = 0, c = 0, d = 0; for (const f of L) if (schlaegtAn(w, f.Q[w.b])) { if (f.gut) b++; else a++; } else if (f.gut) d++; else c++; return [a, b, c, d]; }, [ua, ub, uc, ud] = zahl(U), [a, b, c, d] = zahl(T), P = (x, y) => (x + 0.5) / (y + 1), g1 = P(ub, ua + ub), g0 = P(ud, uc + ud), g = P(ub + ud, U.length), l = (p, gut, schlecht) => -gut * Math.log2(p) - schlecht * Math.log2(1 - p), spart = l(g, b + d, a + c) - l(g1, b, a) - l(g0, d, c);
      const G = {}; for (const f of F) if (!f.gut && schlaegtAn(w, f.Q[w.b])) G[f.grund] = (G[f.grund] || 0) + 1; const gut = spart > 1.5 && a >= 4, x = { ...w, nr: ++this.nr, aktiv: gut, art: Object.entries(G).sort((p, q) => q[1] - p[1])[0]?.[0] || '', probe: { zurecht: a, zuunrecht: b, durchgelassen: c, gute: d, spart: Math.round(spart * 10) / 10 }, seit: F.length, raten: [Math.round(g1 * 1000) / 1000, Math.round(g0 * 1000) / 1000], grund: gut ? 'hat auf neuen Fällen die Vorhersage verbessert' : 'half auf neuen Fällen nicht' }; this.W.push(x); neu.push(x); if (!gut) continue; if (!this.leit) this.leit = { b: w.b, m: w.m, r: w.r }; }
    return neu;
  }
  /** Rate, mit der etwas besteht, das kein Werkzeug beanstandet */
  rate(k) { return this.z[k][0] / this.z[k][1]; }
  jeErfolg() { return this.z.kosten / this.z.erfolge; }
  /** Wie wahrscheinlich besteht ein Entwurf, bei dem ihre eigene Messgröße m unter Bedingung b diesen Wert hat? Aus allen bezahlten Fällen, in fünf gleich großen Stufen */
  _stufen(b, m) { const s = `${b}.${m}.${this.faelle.length}`, M = (this.st ||= new Map()); let S = M.get(s); if (!S) { const L = this.faelle.map((f) => [f.Q[b][m], f.gut]).filter((x) => x[0] === x[0]).sort((x, y) => x[0] - y[0]), n = L.length, k = Math.max(1, Math.min(5, Math.floor(n / 15))), alle = (L.filter((x) => x[1]).length + 0.5) / (n + 1); S = { mitte: [], p: [] }; for (let i = 0; i < k; i++) { const T = L.slice(Math.floor((i * n) / k), Math.floor(((i + 1) * n) / k)); S.p.push((T.filter((x) => x[1]).length + 2 * alle) / (T.length + 2)); S.mitte.push(T[T.length >> 1][0]); } S.weite = n ? L[Math.floor(n * 0.9)][0] - L[Math.floor(n * 0.1)][0] + 1e-9 : 1; S.alle = alle; M.set(s, S); } return S; }
  chance(b, m, x) { const S = this._stufen(b, m); if (x !== x) return S.alle; const { mitte: C, p } = S, k = C.length; if (k < 2) return p[0] ?? S.alle; let i = 1; while (i < k - 1 && x > C[i]) i++; const u = (x - C[i - 1]) / (C[i] - C[i - 1] + 1e-12); /* zwischen den Stufen geradlinig, außerhalb ein kleines Stück weiter */ return Math.max(0.01, Math.min(0.95, p[i - 1] + Math.max(-0.5, Math.min(1.2, u)) * (p[i] - p[i - 1]))); }
  /**
   * Der geschulte Blick: Welche der kostenlosen Größen im Verlauf wie bestellt sagen ein Bestehen voraus? Sie wählt sie selbst aus ihren bezahlten Fällen, eine nach der anderen; die nächste nur, wenn sie an den jüngeren Fällen
   * zusätzlich hilft. Beurteilt wird immer an Fällen, aus denen die Stufen nicht gezählt wurden
   */
  _blicke(hoechst = 4) {
    const F = this.faelle.filter((f) => f.Q[0] && f.Q[0][0] === f.Q[0][0] || f.Q[0]?.some?.((x) => x === x)), n = F.length; if (!this.mitBlick || n < 45) return []; if (this._bl && this._bl.n >= n - 9) return this._bl.B; const logit = (p) => Math.log(p / (1 - p)), T = [0, 1, 2], teil = (i) => (i * 7919) % 3, je = MERKMALE.map((_, m) => { const Z = new Float64Array(n); let brauchbar = false; for (const t of T) { const L = F.map((f, i) => [f.Q[0][m], f.gut, i]).filter((x, i) => teil(i) !== t && x[0] === x[0]).sort((x, y) => x[0] - y[0]); if (L.length < 30) return null; const alle = (L.filter((x) => x[1]).length + 0.5) / (L.length + 1), k = 5, C = [], P = []; for (let i = 0; i < k; i++) { const S = L.slice(Math.floor((i * L.length) / k), Math.floor(((i + 1) * L.length) / k)); C.push(S[S.length >> 1][0]); P.push((S.filter((x) => x[1]).length + 2 * alle) / (S.length + 2)); } if (C[4] - C[0] < 1e-12) return null; brauchbar = true; for (let i = 0; i < n; i++) if (teil(i) === t) { const x = F[i].Q[0][m]; if (x !== x) { Z[i] = 0; continue; } let j = 1; while (j < k - 1 && x > C[j]) j++; const u = (x - C[j - 1]) / (C[j] - C[j - 1] + 1e-12); Z[i] = logit(Math.max(0.01, Math.min(0.95, P[j - 1] + Math.max(-0.5, Math.min(1.2, u)) * (P[j] - P[j - 1])))) - logit(alle); } } return brauchbar ? Z : null; });
    const g = (F.filter((f) => f.gut).length + 0.5) / (n + 1), verlust = (W) => { let l = 0; const q = Math.sqrt(W.length || 1); for (let i = 0; i < n; i++) { let s = logit(g); for (const m of W) s += je[m][i] / q; const p = 1 / (1 + Math.exp(-s)); l -= Math.log2(F[i].gut ? p : 1 - p); } return l; }; const B = []; let jetzt = verlust([]); while (B.length < hoechst) { let best = null; for (let m = 0; m < je.length; m++) { if (!je[m] || B.includes(m)) continue; const l = verlust([...B, m]); if (!best || l < best.l) best = { m, l }; } if (!best || jetzt - best.l < 2) break; B.push(best.m); jetzt = best.l; } this._bl = { n, B }; return B;
  }
  /**
   * Entscheidet über eine Gruppe von Entwürfen. guthaben: was noch ausgegeben werden darf
   * @returns {{ wahl: Nummer | −1, spur: [Schritte in Worten], aus: Kosten }}
   */
  entscheide(A, G, guthaben) {
    const spur = [], n = G.length, a = G.map((P) => umstand(A, P)), W = this.aktive(), M = G.map((P, i) => [groessen(messung(A, P, 0), a[i])]); let aus = 0; const Bl = this._blicke(); if (!W.length && !Bl.length) return { wahl: 0, spur: [['noch kein eigenes Werkzeug, der erste']], aus, M };
    // Erst der kostenlose Blick: dieselben Größen, die ihre Werkzeuge benutzen, im Verlauf wie bestellt
    const logit = (p) => Math.log(p / (1 - p)), basis = logit(this._stufen(0, W[0]?.m ?? Bl[0]).alle), p = M.map((x) => { let s = basis; for (const w of W) { const q = this.chance(0, w.m, x[0][w.m]); s += (logit(q) - basis) / Math.sqrt(W.length); if (w.b === 0 && schlaegtAn(w, x[0])) s -= 1; } if (Bl.length) { let z = 0; for (const m of Bl) { const q = this.chance(0, m, x[0][m]); z += logit(q) - logit(this._stufen(0, m).alle); } s = basis + (s - basis) * (globalThis.__wz ?? 0.5) + z / Math.sqrt(Bl.length); } return 1 / (1 + Math.exp(-s)); }), fertig = G.map(() => new Set([0])); this.kosten.messen += WERKZEUGPREIS * W.length; aus += WERKZEUGPREIS * W.length;
    const B = [...new Set(W.map((w) => w.b))].filter((b) => b).sort((x, y) => kostenBed(A, x) - kostenBed(A, y)); for (let schritt = 0; schritt < 12; schritt++) {
      let i = 0; for (let j = 1; j < n; j++) if (p[j] > p[i]) i = j; let zweit = 0; for (let j = 0; j < n; j++) if (j !== i && p[j] > zweit) zweit = p[j]; const wert = this.jeErfolg(); if (guthaben - aus < PRUEFUNG) { spur.push(['kein Guthaben mehr']); return { wahl: -1, spur, aus, M }; }
      // Könnte eine Messung an ihrem Favoriten die Wahl ändern? Schlägt das Werkzeug an, nähme sie den Zweiten oder ließe es ganz
      let best = null; for (const b of B) { if (fertig[i].has(b)) continue; const k = kostenBed(A, b) + WERKZEUGPREIS, f = this.schlagrate(b), pf = p[i] * 0.15, pn = Math.min(0.98, (p[i] - f * pf) / (1 - f)), jetzt = Math.max(0, p[i] * wert - PRUEFUNG), danach = f * Math.max(0, zweit * wert - PRUEFUNG, pf * wert - PRUEFUNG) + (1 - f) * Math.max(0, pn * wert - PRUEFUNG), g = danach - jetzt - k; if (guthaben - aus < k + PRUEFUNG) continue; if (g > 0 && (!best || g > best.g)) best = { b, k, g, pf, pn }; }
      if (best) { aus += best.k; this.kosten.messen += best.k; M[i][best.b] = groessen(messung(A, G[i], best.b), a[i]); fertig[i].add(best.b); const x = W.filter((w) => w.b === best.b && schlaegtAn(w, M[i][best.b])); this.zaehl(best.b, x.length > 0); spur.push([x.length ? 'gemessen, beanstandet' : 'gemessen, in Ordnung', i, best.b, Math.round(p[i] * 100), Math.round(best.g * 10) / 10]); p[i] = x.length ? best.pf : best.pn; continue; }
      if (p[i] * wert < PRUEFUNG * 0.7 && this.faelle.length > 40 && !((this.gelassen || 0) >= 1 && this.neugierig)) { this.gelassen = (this.gelassen || 0) + 1; spur.push(['Prüfung lohnt hier nicht, Gruppe ausgelassen', i, Math.round(p[i] * 100)]); return { wahl: -1, spur, aus, M }; } this.gelassen = 0; spur.push(['geprüft', i, Math.round(p[i] * 100)]); return { wahl: i, spur, aus, M, p: p[i] };
    } return { wahl: -1, spur, aus, M };
  }
  schlagrate(b) { const s = (this.sr ||= {})[b] ||= [1.5, 5]; return s[0] / s[1]; }
  zaehl(b, an) { const s = (this.sr ||= {})[b] ||= [1.5, 5]; s[1]++; if (an) s[0]++; }
  /** In einer neuen Umgebung: Was sie hier selbst erlebt, zählt dreifach gegenüber geerbten Fällen. M: gemessene Größen je Bedingung */
  erlebt(M, gut) { this.hier = (this.hier || 0) + 1; const Q = BEDINGUNG.map((_, i) => M[i] || LEER); for (let i = 0; i < 3; i++) this.faelle.push({ Q, gut, grund: null, alle: new Set() }); }
  /** Rückmeldung einer Prüfung */
  erfuhr(gut, kosten) { this.kosten.pruefen += PRUEFUNG; this.z.frei[1]++; if (gut) { this.z.frei[0]++; this.z.erfolge++; } this.z.kosten += kosten; }
  wissen() { return { werkzeuge: this.W, zahlen: this.z, sr: this.sr }; }
}
