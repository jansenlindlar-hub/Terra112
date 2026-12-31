// Die Suche: findet zu Beispielen einen Ausdruck, der sie erklärt.
//
// VORWÄRTS    Aus den Eingaben entstehen der Größe nach alle Ausdrücke. Was auf den Beispielen dasselbe ergibt wie etwas Einfacheres, wird
//             nicht weiterverfolgt (gleiches Verhalten zählt einmal). Das allein ist die starke einfache Vergleichslösung.
// LÜCKEN      Vom Ziel aus rückwärts: „Hätte ich g, dann wäre g + b das Ergebnis.“ Jedes solche g ist eine Lücke. Trifft ein Rest der
//             Vorwärtssuche auf eine Lücke, ist die Aufgabe gelöst, und zwar aus zwei Hälften, die einzeln niemand gesucht hat.
// TEILEN      Zwei Reste, die zusammen alles erklären, brauchen nur noch eine Bedingung, wann welcher gilt.
// NEUANFANG   Vielversprechende Reste werden zu neuen Bausteinen; von dort geht es weiter, als wären sie Eingaben.
//
// Gezählt wird jeder Wert, den ein Schritt anfasst, auch in Werkzeugen, auch beim Vergleichen und Verwerfen.

import { FELD, OPS, Raum, Z, Zaehler, artVon, aufgefaltet, feld, groesse, tu } from './sprache.js';

const TYP = { z: 1, b: 2, l: 3, m: 4 };
/** Fingerabdruck des Verhaltens: Art, Form und alle Werte. 53 Bit, nie 0 */
export function abdruck(typ, s, d, n) {
  let a = Math.imul(TYP[typ] * 7919 + (s && s !== Z ? s.id + 2 : 1), 2654435761), b = 0x41c6ce57 ^ a;
  for (let i = 0; i < n; i++) { const r = Math.round(d[i] * 65536), lo = r | 0, hi = (r / 4294967296) | 0; a = Math.imul(a ^ lo, 2654435761); a ^= a >>> 15; b = Math.imul(b ^ (lo + Math.imul(hi, 31)), 1597334677); b ^= b >>> 13; }
  a ^= b >>> 7; return (a >>> 0) * 2097152 + (b >>> 11) + 1;
}
/** Hashtabelle für Fingerabdrücke: schneller als Map, weil nichts verpackt wird */
class Tafel {
  constructor(n = 4096) { this._neu(n); }
  _neu(n) { this.K = new Float64Array(n); this.V = new Int32Array(n); this.m = n - 1; this.n = 0; }
  _ort(k) { let i = (k % 4294967291) & this.m; while (this.K[i] !== 0 && this.K[i] !== k) i = (i + 1) & this.m; return i; }
  hole(k) { const i = this._ort(k); return this.K[i] === k ? this.V[i] : -1; }
  setze(k, v) { if (this.n * 1.7 > this.m) { const { K, V } = this; this._neu(K.length * 2); for (let i = 0; i < K.length; i++) if (K[i]) { const j = this._ort(K[i]); this.K[j] = K[i]; this.V[j] = V[i]; this.n++; } } const i = this._ort(k); if (this.K[i] !== k) { this.K[i] = k; this.n++; } this.V[i] = v; }
}

/** Übersetzt ein Werkzeug in eine gerade Folge von Grundschritten. So werden seine inneren Schritte wirklich ausgeführt und gezählt */
export function uebersetze(w, W, k) {
  const F = [], K = new Map(), aus = (t) => {
    if (typeof t === 'number') { if (!K.has(t)) { K.set(t, F.length); F.push({ d: new Float64Array(k).fill(t), s: null }); } return K.get(t); } if (typeof t === 'string') return -1 - Number(t.slice(1));
    let A = t.slice(1); const o = OPS[t[0]], art = A.map((q) => artVon(q, [], W, [...w.ein])); if (o.tausch && !o.sigs.some((s) => [...s.e].every((x, i) => x === art[i]))) A = A.slice().reverse(); const q = A.map(aus); F.push({ o, q, d: null, s: null }); return F.length - 1;
  };
  const ende = aus(aufgefaltet(w.rumpf, W)); for (const f of F) if (f.o) f.d = new Float64Array(FELD); return { F, ende };
}
function laufe(P, args, R, Q) { const { F } = P; for (let i = 0; i < F.length; i++) { const f = F[i]; if (!f.o) continue; const A = f.q.length === 1 ? [f.q[0] < 0 ? args[-1 - f.q[0]] : F[f.q[0]]] : f.q.map((x) => (x < 0 ? args[-1 - x] : F[x])); const s = tu(f.o, A, f.d, R, Q); if (!s) return null; f.s = s === Z ? null : s; } return F[P.ende]; }

const O = new Float64Array(FELD * 2);
export class Suche {
  /**
   * gesetze: Vorschläge, die nachweislich nichts Neues bringen, werden nicht ausgerechnet (gesetze.js)
   * @param {object} a { k: Zahl der Beispiele, ein: [{ typ, werte }], aus: { typ, werte } | null, W: Werkzeuge (Map), aktiv: Kennungen, die mitspielen,
   *   ops: erlaubte Schritte, budget: Schritte, gewichte: { Name: Kosten }, konst: Zahlen }
   */
  constructor({ k, ein, aus = null, W = new Map(), aktiv = null, ops = Object.keys(OPS), budget = 2e6, gewichte = null, konst = [0, 1, 2], zwillinge = 0, zufall = null, gesetze = null, raum = null }) {
    Object.assign(this, { k, W, budget, konst, zwillinge, zufall, gesetze }); this.gespart = 0; this.R = raum || new Raum(k); this.Q = new Zaehler(); this.kand = 0; this.doppelt = 0; this.ein = ein.map((e) => feld(this.R, e.typ, e.werte)); this.einTyp = ein.map((e) => e.typ); this.loesung = null; this.funde = []; this.paare = []; this.spur = {};
    this.ops = ops.map((n) => ({ ...OPS[n], w: gewichte?.[n] ?? OPS[n].w })); for (const i of aktiv || W.keys()) { const w = W.get(i); if (w) this.ops.push({ name: `t:${i}`, art: 'T', w: gewichte?.[`t:${i}`] ?? 1, sigs: [{ e: w.ein, a: w.aus }], P: uebersetze(w, W, k), werkzeug: true }); }
    // Werkzeuge zuerst: Bei gleicher Größe kommt dran, was sich schon bewährt hat
    for (const o of this.ops) { o.nr = artNr(o.name); o.verbot = gesetze && !o.werkzeug ? gesetze.fuer(o.name) : null; }
    this.ops.sort((a, b) => (b.werkzeug ? 1 : 0) - (a.werkzeug ? 1 : 0)); this.ziel = null; if (aus) { const z = feld(this.R, aus.typ, aus.werte), n = z.s ? z.s.n : k; this.ziel = { ...z, n, key: abdruck(aus.typ, z.s, z.d, n) }; } this._leere();
  }
  _leere() { this.E = []; this.T = new Tafel(8192); this.B = { z: [], b: [], l: [], m: [] }; this.stand = 1; }
  get fertig() { return this.Q.n >= this.budget; }
  /** Einträge einer Art und Größe, bei Reihen nach Form gebündelt */
  _gruppen(typ, c) { return this.B[typ][c] || LEER; }
  _dazu(e) { const L = (this.B[e.typ][e.c] ||= []), s = e.s; let g = null; for (let i = L.length - 1; i >= 0; i--) if (L[i].s === s) { g = L[i]; break; } if (!g) L.push((g = { s, I: [] })); g.I.push(e); }

  /** Eingaben und Zahlen. mehr: Reste, die zu Bausteinen werden */
  blaetter(mehr = []) {
    const setze = (t, v, typ) => { const n = v.s ? v.s.n : this.k, key = abdruck(typ, v.s, v.d, n); this.Q.n += n; const da = this.T.hole(key); if (da >= 0) { this._gleichesBlatt?.(da, t); return; } this.T.setze(key, this.E.length); const e = { t, typ, d: v.d, s: v.s || null, c: 1, op: null, a: null, nr: this.E.length, key, art: artNr(typeof t === 'number' ? `#${t}` : 'x') }; this.E.push(e); this._dazu(e); if (this.ziel && key === this.ziel.key) this._gefunden(t, 1, 'blatt'); };
    this.ein.forEach((v, i) => setze(`x${i}`, v, this.einTyp[i])); for (const e of mehr) setze(this.term(e), e, e.typ); for (const c of this.konst) setze(c, { d: new Float64Array(this.k).fill(c), s: null }, 'z'); this.stand = 1;
  }
  term(e) { return e.op ? [e.op, ...e.a.map((q) => this.term(q))] : e.t; }
  _gefunden(t, c, wie) {
    this.funde.push({ t, c, wie, bei: this.Q.n }); const g = c + groesse(aufgefaltet(t, this.W)) * 0.01; if (this.loesung && this.loesung.g <= g) return; const erst = !this.loesung; this.loesung = { t, c, g, wie, bei: this.Q.n };
    // Ein wenig weitersuchen: Vielleicht gibt es eine einfachere Erklärung, und die einfachere stimmt öfter
    if (erst && !this.alle) this.budget = Math.min(this.budget, Math.round(this.Q.n * 1.12) + 3000);
  }

  // ────────────────────────────────────────────────────────────────────────── vorwärts ──
  _versuche(o, args, typ, c) {
    if (o.verbot) { this.Q.n++; if (Gesetze.trifft(o.verbot, args)) { this.gespart++; return; } }
    this.kand++; let s, d = O; if (o.art === 'T') { const f = laufe(o.P, args, this.R, this.Q); if (!f) return; s = f.s || Z; d = f.d; } else { s = tu(o, args, O, this.R, this.Q); if (!s) return; }
    const zahl = s === Z, n = zahl ? this.k : s.n, key = abdruck(typ, zahl ? null : s, d, n); this.Q.n += n; const da = this.T.hole(key);
    if (da >= 0) { this.doppelt++; if (this.zwillinge && this.zufall() < 0.02) this._zwilling(da, o, args); if (this.alle) this._gleichstark(da, o, args, c); return; }
    const e = { t: null, typ, d: d.slice(0, n), s: zahl ? null : s, c, op: o.name, a: args.slice(), nr: this.E.length, key, art: o.nr }; this.T.setze(key, e.nr); this.E.push(e); this._dazu(e); this.beiNeu?.(e);
    if (this.ziel) { if (key === this.ziel.key) this._gefunden(this.term(e), c, 'vorwaerts'); else if (this.G) this._trifft(e); }
  }
  /** Zwei Ausdrücke, die auf diesen Beispielen dasselbe ergeben: Stoff für eine Vermutung (fragen.js) */
  _zwilling(i, o, args) { if (this.paare.length < this.zwillinge) this.paare.push([this.term(this.E[i]), [o.name, ...args.map((a) => this.term(a))]]); }
  _gleichstark() { /* Versuch A (versuche.js) merkt sich hier andere Erklärungen gleicher Größe */ }

  /** Alle Ausdrücke der Größe c. @returns {boolean} false: Budget verbraucht */
  stufe(c) {
    for (const o of this.ops) for (const sg of o.sigs) {
      const r = c - o.w; if (r < sg.e.length) continue; if (this.fertig) return false; const e = sg.e;
      if (e.length === 1) { for (const g of this._gruppen(e[0], r)) for (const a of g.I) { this._versuche(o, [a], sg.a, c); if (this.fertig) return false; } continue; }
      if (e.length === 2) {
        const gleicheForm = o.art === 'E2' || o.gleich, zwei = (e[0] === 'l' || e[0] === 'm') && (e[1] === 'l' || e[1] === 'm'), tausch = o.tausch && e[0] === e[1];
        for (let ca = 1; ca < r; ca++) { const cb = r - ca; if (tausch && ca > cb) break; for (const g of this._gruppen(e[0], ca)) for (const h of this._gruppen(e[1], cb)) { if (zwei && gleicheForm && g.s !== h.s) continue; const gleich = tausch && ca === cb && g === h; for (let i = 0; i < g.I.length; i++) for (let j = gleich ? i : 0; j < h.I.length; j++) { this._versuche(o, [g.I[i], h.I[j]], sg.a, c); if (this.fertig) return false; } } } continue;
      }
      for (let ca = 1; ca < r - 1; ca++) for (let cb = 1; cb < r - ca; cb++) { const cc = r - ca - cb; for (const g of this._gruppen(e[0], ca)) for (const h of this._gruppen(e[1], cb)) { if (o.gleichListen && g.s && h.s && g.s !== h.s) continue; for (const q of this._gruppen(e[2], cc)) { if (o.gleichListen && g.s && q.s && g.s !== q.s) continue; for (const a of g.I) for (const b of h.I) { if (a === b) continue; for (const x of q.I) { if (x === b) continue; this._versuche(o, [a, b, x], sg.a, c); if (this.fertig) return false; } } } } }
    } this.stand = c; return true;
  }
  /** Der Größe nach, bis alles geprüft, gelöst oder verbraucht ist */
  vorwaerts(bis = 40) { for (let c = this.stand + 1; c <= bis; c++) { if (!this.stufe(c)) return false; if (this.loesung) return true; } return true; }

  // ────────────────────────────────────────────────────────────────────────── Lücken ──
  _trifft(e) { const i = this.T2.hole(e.key); if (i >= 0) this._schliesse(this.G[i], e); }
  /** Setzt die Hälften zusammen: der Rest e, eingesetzt in die Kette der Lücke */
  _schliesse(g, e) { let t = this.term(e), c = e.c; for (let q = g; q.von; q = q.von) { t = q.baue(t, q.mit ? this.term(q.mit) : null); c += 1 + (q.mit?.c || 0); } const p = this.pruefe(t); if (p) this._gefunden(t, c, 'luecke'); }
  /** Ergibt der Ausdruck auf allen Beispielen das Ziel? */
  pruefe(t) { const v = this.rechne(t); if (!v || (v.s || null) !== (this.ziel.s || null)) return false; const n = this.ziel.n; for (let i = 0; i < n; i++) if (Math.abs(v.d[i] - this.ziel.d[i]) > 1e-5 * Math.max(1, Math.abs(this.ziel.d[i]))) return false; return true; }
  rechne(t) { return rechneIn(t, this); }
  _luecke(typ, s, n, von, mit, baue) { const key = abdruck(typ, s, O, n); this.Q.n += n; if (key === this.ziel.key || this.T2.hole(key) >= 0) return; const g = { typ, s, d: O.slice(0, n), key, von, mit, baue, tiefe: von.tiefe + 1, n }; this.T2.setze(key, this.G.length); this.G.push(g); const da = this.T.hole(key); if (da >= 0) this._schliesse(g, this.E[da]); }
  /** Reihe, die je Beispiel überall denselben Wert hat: Dann genügt eine Zahl */
  _alsZahl(s, von, mit, baue) { for (let i = 0; i < this.k; i++) { if (!s.len[i]) return; const a = s.off[i], v = O[a]; for (let j = a + 1; j < s.off[i + 1]; j++) if (Math.abs(O[j] - v) > 1e-7) return; Y[i] = v; } for (let i = 0; i < this.k; i++) O[i] = Y[i]; this._luecke('z', null, this.k, von, mit, baue); }
  /**
   * Fragt rückwärts: Was müsste ich haben, damit ein einziger Schritt genügt? bis: nur mit Resten bis zu dieser Größe; breite: höchstens so viele Lücken je Tiefe
   */
  rueckwaerts({ tiefe = 1, bis = 3, breite = 400 } = {}) {
    if (!this.ziel) return true; if (!this.G) { this.G = [{ ...this.ziel, tiefe: 0, von: null }]; this.T2 = new Tafel(4096); this.T2.setze(this.ziel.key, 0); }
    for (let t = 0; t < tiefe; t++) { const L = this.G.filter((g) => g.tiefe === t && !g.auf).slice(0, t ? breite : 1), P = this.E.filter((e) => e.c <= (t ? Math.min(bis, 2) : bis)); for (const g of L) { g.auf = true; for (const b of P) { this._kehre(g, b); if (this.fertig) return false; } this._kehreAllein(g); } if (this.loesung) return true; } return true;
  }
  _kehreAllein(g) {
    const { typ, s, d } = g, k = this.k; if (typ === 'l') { for (let i = 0; i < k; i++) for (let j = s.off[i]; j < s.off[i + 1]; j++) O[j] = d[s.off[i] + s.off[i + 1] - 1 - j]; this._luecke('l', s, s.n, g, null, (t) => ['umkehr', t]); for (let i = 0; i < k; i++) for (let j = s.off[i]; j < s.off[i + 1]; j++) O[j] = j > s.off[i] ? d[j] - d[j - 1] : d[j]; this._luecke('l', s, s.n, g, null, (t) => ['laufsumme', t]); }
    if (typ === 'm' || typ === 'b') { const n = s ? s.n : k; for (let i = 0; i < n; i++) O[i] = d[i] ? 0 : 1; this._luecke(typ, s, n, g, null, (t) => ['nicht', t]); }
  }
  _kehre(g, b) {
    const { typ, s, d } = g, k = this.k, bd = b.d;
    if (typ === 'z' && b.typ === 'z') {
      const n = k; for (let i = 0; i < n; i++) O[i] = d[i] - bd[i]; this._luecke('z', null, n, g, b, (t, m) => ['plus', t, m]); for (let i = 0; i < n; i++) O[i] = d[i] + bd[i]; this._luecke('z', null, n, g, b, (t, m) => ['minus', t, m]); for (let i = 0; i < n; i++) O[i] = bd[i] - d[i]; this._luecke('z', null, n, g, b, (t, m) => ['minus', m, t]);
      let ok = true; for (let i = 0; i < n; i++) { if (Math.abs(bd[i]) < 1e-9) { ok = false; break; } O[i] = d[i] / bd[i]; } if (ok) this._luecke('z', null, n, g, b, (t, m) => ['mal', t, m]); for (let i = 0; i < n; i++) O[i] = d[i] * bd[i]; this._luecke('z', null, n, g, b, (t, m) => ['durch', t, m]); ok = true; for (let i = 0; i < n; i++) { if (Math.abs(d[i]) < 1e-9 || Math.abs(bd[i]) < 1e-9) { ok = false; break; } O[i] = bd[i] / d[i]; } if (ok) this._luecke('z', null, n, g, b, (t, m) => ['durch', m, t]); return;
    }
    if (typ !== 'l' || (b.typ !== 'l' && b.typ !== 'z')) return; const n = s.n, ex = s.ex, B = b.typ === 'z' ? (i) => bd[ex[i]] : (i) => bd[i];
    if (b.typ === 'z' || b.s === s) {
      const z = b.typ === 'l'; for (let i = 0; i < n; i++) O[i] = d[i] - B(i); this._luecke('l', s, n, g, b, (t, m) => ['plus', t, m]); if (z) { for (let i = 0; i < n; i++) O[i] = d[i] - B(i); this._alsZahl(s, g, b, (t, m) => ['plus', m, t]); }
      for (let i = 0; i < n; i++) O[i] = d[i] + B(i); this._luecke('l', s, n, g, b, (t, m) => ['minus', t, m]); for (let i = 0; i < n; i++) O[i] = B(i) - d[i]; this._luecke('l', s, n, g, b, (t, m) => ['minus', m, t]); if (z) { for (let i = 0; i < n; i++) O[i] = B(i) - d[i]; this._alsZahl(s, g, b, (t, m) => ['minus', m, t]); }
      let ok = true; for (let i = 0; i < n; i++) { const v = B(i); if (Math.abs(v) < 1e-9) { ok = false; break; } O[i] = d[i] / v; } if (ok) { this._luecke('l', s, n, g, b, (t, m) => ['mal', t, m]); if (z) { for (let i = 0; i < n; i++) O[i] = d[i] / B(i); this._alsZahl(s, g, b, (t, m) => ['mal', m, t]); } }
      for (let i = 0; i < n; i++) O[i] = d[i] * B(i); this._luecke('l', s, n, g, b, (t, m) => ['durch', t, m]); if (z) { ok = true; for (let i = 0; i < n; i++) { if (Math.abs(d[i]) < 1e-9) { ok = false; break; } O[i] = B(i) / d[i]; } if (ok) this._alsZahl(s, g, b, (t, m) => ['durch', m, t]); }
    }
    // Anfang oder Ende bekannt: Was fehlt davor oder danach?
    { let vorn = true, hinten = true; for (let i = 0; i < k && (vorn || hinten); i++) { const l = b.s ? b.s.len[i] : 1, a = b.s ? b.s.off[i] : i, p = s.off[i], q = s.off[i + 1]; if (q - p < l || (b.s && !l)) { vorn = hinten = false; break; } for (let j = 0; j < l; j++) { if (vorn && Math.abs(d[p + j] - bd[a + j]) > 1e-7) vorn = false; if (hinten && Math.abs(d[q - l + j] - bd[a + j]) > 1e-7) hinten = false; } } this.Q.n += k; for (const seite of [vorn && 0, hinten && 1]) { if (seite === false) continue; let m = 0; const len = LEN; for (let i = 0; i < k; i++) { const l = b.s ? b.s.len[i] : 1, p = s.off[i] + (seite ? 0 : l), q = s.off[i + 1] - (seite ? l : 0); for (let j = p; j < q; j++) O[m++] = d[j]; len[i] = q - p; } if (m) { const s2 = this.R.sig(len); if (s2 !== s) { this._luecke('l', s2, m, g, b, seite ? (t, x) => ['haenge', t, x] : (t, x) => ['haenge', x, t]); this._einzeln(s2, m, g, b, seite); } } } }
    // Auswahl: Das Ziel ist ein Teil der Reihe b. Welche Glieder bleiben?
    if (b.typ === 'l' && b.s !== s) { let gut = true; for (let i = 0; i < k && gut; i++) { let j = s.off[i]; const e = s.off[i + 1]; for (let q = b.s.off[i]; q < b.s.off[i + 1]; q++) { if (j < e && Math.abs(bd[q] - d[j]) < 1e-7) { O[q] = 1; j++; } else O[q] = 0; } if (j < e) gut = false; } this.Q.n += b.s.n; if (gut) this._luecke('m', b.s, b.s.n, g, b, (t, m) => ['waehle', t, m]); }
  }
  _einzeln(s, n, g, b, seite) { for (let i = 0; i < this.k; i++) if (s.len[i] !== 1) return; for (let i = 0; i < this.k; i++) Y[i] = O[s.off[i]]; for (let i = 0; i < this.k; i++) O[i] = Y[i]; this._luecke('z', null, this.k, g, b, seite ? (t, x) => ['haenge', t, x] : (t, x) => ['haenge', x, t]); }

  // ────────────────────────────────────────────────────────────────────────── Teilen ──
  /** Zwei Reste, die sich ergänzen, und eine Bedingung, die zwischen ihnen entscheidet */
  teile({ k: anz = 24 } = {}) {
    if (!this.ziel || this.loesung) return true; const Zl = this.ziel, reihe = Zl.typ === 'l', wahr = Zl.typ === 'b' || Zl.typ === 'm'; if (wahr) return true;
    const probe = (n, gleich, cond, baue) => {
      const w = Math.ceil(n / 31), voll = new Int32Array(w); for (let i = 0; i < n; i++) voll[(i / 31) | 0] |= 1 << (i % 31); let K = []; const da = new Set();
      for (const e of this.E) { if (e.typ !== Zl.typ) continue; const m = gleich(e); if (!m) continue; this.Q.n += n; let z = 0; for (let i = 0; i < n; i++) if (m[(i / 31) | 0] & (1 << (i % 31))) z++; if (!z) continue; const key = m.join(); if (da.has(key)) continue; da.add(key); K.push({ e, m, z }); if (this.fertig) return false; }
      K.sort((a, b) => b.z - a.z || a.e.c - b.e.c); K = K.slice(0, anz); const C = []; for (const e of this.E) { const m = cond(e); if (m) C.push([e, m]); }
      for (let i = 0; i < K.length; i++) for (let j = i + 1; j < K.length; j++) { const a = K[i], b = K[j]; let ganz = true; for (let q = 0; q < w; q++) if ((a.m[q] | b.m[q]) !== voll[q]) { ganz = false; break; } if (!ganz) continue; for (const [e, m] of C) { let r = true, u = true; this.Q.n += w; for (let q = 0; q < w; q++) { const nurA = a.m[q] & ~b.m[q], nurB = b.m[q] & ~a.m[q]; if ((m[q] & nurA) !== nurA || (m[q] & nurB) !== 0) r = false; if ((m[q] & nurB) !== nurB || (m[q] & nurA) !== 0) u = false; if (!r && !u) break; } if (r || u) { const t = baue(this.term(e), this.term(r ? a.e : b.e), this.term(r ? b.e : a.e)); if (this.pruefe(t)) this._gefunden(t, 1 + e.c + a.e.c + b.e.c, 'teilen'); if (this.loesung) return true; } if (this.fertig) return false; } }
      return true;
    }, bits = (n, f) => { const m = new Int32Array(Math.ceil(n / 31)); for (let i = 0; i < n; i++) if (f(i)) m[(i / 31) | 0] |= 1 << (i % 31); return m; };
    if (reihe && !probe(Zl.n, (e) => (e.s === Zl.s ? bits(Zl.n, (i) => Math.abs(e.d[i] - Zl.d[i]) < 1e-6) : null), (e) => (e.typ === 'm' && e.s === Zl.s ? bits(Zl.n, (i) => e.d[i]) : null), (c, a, b) => ['wenn', c, a, b])) return false; if (this.loesung) return true;
    const jeBsp = (e) => (reihe ? bits(this.k, (i) => { if (e.s.len[i] !== Zl.s.len[i]) return false; for (let j = 0; j < e.s.len[i]; j++) if (Math.abs(e.d[e.s.off[i] + j] - Zl.d[Zl.s.off[i] + j]) > 1e-6) return false; return true; }) : bits(this.k, (i) => Math.abs(e.d[i] - Zl.d[i]) < 1e-6));
    return probe(this.k, jeBsp, (e) => (e.typ === 'b' ? bits(this.k, (i) => e.d[i]) : null), (c, a, b) => ['wenn', c, a, b]);
  }

  // ─────────────────────────────────────────────────────────────────────── Neuanfang ──
  /** Beginnt neu, mit den Resten L als zusätzlichen Eingaben. Die Lücken bleiben */
  neuanfang(L) { const mehr = L.map((e) => ({ ...e })); this._leere(); this.blaetter(mehr.map((e) => ({ ...e, t: e.t ?? null }))); if (this.G) for (const e of this.E) this._trifft(e); }
}
const LEER = [], Y = new Float64Array(4096), LEN = new Int32Array(4096);
import { rechne } from './sprache.js';
import { Gesetze, artNr } from './gesetze.js';
const rechneIn = (t, S) => rechne(t, S.ein, S.R, { W: S.W, Q: S.Q });

/** Die einfache, starke Vergleichslösung: alle Ausdrücke der Größe nach, gleiches Verhalten einmal, kein Lernen, keine Lücken */
export function einfach(a) { const S = new Suche({ ...a, W: new Map() }); S.blaetter(); S.vorwaerts(); return S; }
