// Eine Welt mit ihrer Bewohnerin. Dieselbe Klasse auf jeder Ebene: für die wirkliche Welt draußen, für eine Spielsitzung, für die jüngste Enkelin.
//
// Jede Welt hat eine Nummer, eine Mutter, eine eigene Uhr, einen Zustand, den Taten verändern, eine Lernerin (W und L), ein Verfahren (P), ein Postfach und einen begrenzten Teil des
// gemeinsamen Topfs. Sie lebt in kurzen Schritten: denken, tun, warten. Zwischen zwei Schritten ist ihr ganzer Stand gewöhnliche Daten. Niemand ruft sich selbst in die Tiefe auf: Wer
// eine Kindwelt gründet, legt sie in die Reihe der Verwaltung (netz.js) und schläft, bis Post kommt.

import { funktion } from '../funktion.js';
import { bearbeite, pruefeHinweise, suche } from './briefe.js';
import { zufall } from '../sprache.js';
import { Lage, PROBEN } from './lage.js';
import { L0, Lerner } from './lerner.js';
import { Modell, ausgang } from './modell.js';
import { flach } from './verfahren.js';

/** Eine Einheit wirklicher Kosten (ein Schritt draußen) ist so viel wert wie so viele Rechenschritte. Beides kommt aus demselben Topf */
export const PREIS = 2e6;
const F = new WeakMap(), rechne = (t) => { if (typeof t !== 'object') return funktion(t); let f = F.get(t); if (!f) F.set(t, (f = funktion(t))); return f; };
const FL = new WeakMap(), flachP = (P) => { let c = FL.get(P); if (!c) { const C = flach(P), s = JSON.stringify(P.schritte); c = { C, danach: /"x5"/.test(s), offen: /"x7"/.test(s) }; FL.set(P, c); } return c; };

const l0 = (w) => w.lerner.T;

export class Welt {
  /** o: { id, mutter, tiefe, umg, lerner, P, L, saat, topf: Einheiten, art: 'erkunde' | 'probe', auftrag } */
  constructor(netz, o) {
    this.netz = netz; this.id = o.id; this.mutter = o.mutter ?? null; this.tiefe = o.tiefe || 0; this.kinder = []; this.umg = o.umg; this.art = o.art || 'erkunde'; this.auftrag = o.auftrag || null; this.saat = o.saat || 1; this.w = zufall(this.saat * 104729 + 3); this.P = o.P; this.L = o.L || L0; this.topf = o.topf;
    this.zeit = 0; this.echt = 0; this.arbeit = 0; this.unten = 0; this.z = null; this.lerner = o.lerner || null; this.zustand = 'geplant'; this.denk = null; this.lauf = null; this.zw = null; this.post = []; this.fragenAlt = -1; this.F = null; this.kindkosten = 0; this.kindzahl = 0; this.gruendungen = 0; this.entscheidungen = 0; this.punkte = o.punkte || null; this.punkt = 0; this._P(); this.grund = o.grund || null; this.ergebnis = null;
  }
  _P() { const c = flachP(this.P); this.C = c.C; this.brauchtDanach = c.danach; this.brauchtOffen = c.offen; }
  /** Verbrauchte Einheiten: wirkliche Schritte und alle Rechenarbeit, auch die der fertigen Kinder. In einer inneren Welt kosten Schritte nur Rechenzeit */
  verbraucht() { return (this.mutter === null ? this.echt * PREIS : 0) + this.arbeit + this.unten; }
  restAnteil() { return this.art !== 'erkunde' ? Math.max(0, 1 - this.echt / this.auftrag.dauer) : Math.max(0, 1 - this.verbraucht() / this.topf); }
  /** Fragen, wie diese Welt sie stellt; alle 40 Augenblicke neue */
  probefragen() { const s = Math.floor(this.lerner.T / 40); if (this.fragenAlt !== s) { this.fragenAlt = s; const r = zufall(this.saat * 7 + s * 131 + 1); this.F = Array.from({ length: PROBEN }, () => this.umg.fragen(this.umg.k, r)); } return this.F; }

  /** Lebt ein Stück weiter. @returns 'weiter' | 'wartet' | 'fertig' */
  schritt(menge) {
    const uhr = this.netz.uhr, a0 = uhr.n; if (this.zustand === 'geplant') this._beginne(); let r = 'weiter'; const bis = a0 + menge;
    while (r === 'weiter' && uhr.n < bis) { if (this.zustand === 'pause' || this.netz.pause) break; this.arbeit0 = uhr.n; if (this._erschoepft()) { this._ende(); r = 'fertig'; break; } r = this.lauf ? this._tu() : this._denke(); this.arbeit += uhr.n - this.arbeit0; }
    if (r === 'wartet') this.zustand = 'wartet'; else if (r === 'fertig') this.zustand = 'fertig'; return r;
  }
  _beginne() { const u = this.umg; this.z = new Int32Array(u.n); this.zustand = 'lebt'; const a = this.auftrag; if (!this.lerner) { if (a?.von) { const m = this.netz.W.get(a.von).lerner; this.arbeit0 = this.netz.uhr.n; this.lerner = m.tochter(a.auswahl, { saat: this.saat, dazu: a.dazu ?? 40, arbeit: this.netz.uhr }); u.jetzt(this.z, m); this.arbeit += this.netz.uhr.n - this.arbeit0; } else { this.lerner = new Lerner(u.k, u.q, { L: this.L, saat: this.saat, arbeit: this.netz.uhr }); u.neu(this.z); } } else if (a?.z) this.z.set(a.z); else u.neu(this.z); if (a?.plan) this.lauf = { p: a.plan, i: 0, wie: 'ganz' }; if (a?.haltung) this.haltung = a.haltung; }
  _erschoepft() { if (this.art === 'übung') { if (this.halb === undefined && this.echt >= this.auftrag.dauer / 2) this.halb = this.guete(24); return this.echt >= this.auftrag.dauer || this.arbeit + this.unten >= this.topf; } if (this.art === 'probe') return this.echt >= this.auftrag.dauer && !(this.lauf && this.lauf.i < this.lauf.p.length && this.auftrag.plan === this.lauf.p) || this.arbeit + this.unten >= this.topf; if (this.punkte) while (this.punkt < this.punkte.length && this.verbraucht() >= this.punkte[this.punkt]) { const n = this.netz.uhr.n; this.netz.beiPunkt?.(this, this.punkt++); this.netz.uhr.n = n; } return this.verbraucht() >= this.topf; }

  // ────────────────────────────────────────────────────────────────── Tun ──
  _tu() {
    const p = this.lauf, a = p.p[p.i++], u = this.umg, l = this.lerner; this.zeit++; if (a === u.k) { this.echt += u.frisch; u.neu(this.z); l.frisch(); this.netz.uhr.n += 4; if (p.i >= p.p.length) this.lauf = null; return 'weiter'; } this.echt += u.kosten[a]; const o = u.tue(this.z, a); this.netz.beiSchritt?.(this, a, o); const t = l.erlebe(a, o); if (t) { this.ueberraschungen = (this.ueberraschungen || 0) + 1; this.netz.beiUeberraschung?.(this, p, a, o); }
    // Vorauseilen: Der Plan läuft, solange jedes Zeichen so kommt, wie die beste Erklärung es vor dem Schritt gesagt hat
    if (p.i >= p.p.length || (t && p.wie === 'überraschung') || p.wie === 'schritt') { this.lauf = null; this.netz.nachPlan?.(this, p); } return 'weiter';
  }

  // ─────────────────────────────────────────────────────────────── Denken ──
  _denke() {
    if (!this.denk && this.netz.offen) { if (this.post.length) bearbeite(this); if (this.lerner.T - (this.hinweisT || 0) >= 12) { this.hinweisT = this.lerner.T; pruefeHinweise(this); } }
    const D = (this.denk ||= { pc: 0, L: [], da: new Set(), v: 0, g: null }), C = this.C, lage = new Lage(this); lage.vorsprung = D.v;
    while (D.pc < C.length) {
      const s = C[D.pc]; switch (s[0]) {
        case 'sammle': for (const x of lage.plaene(s[1])) { const k = x.p.join(','); if (D.da.has(k)) continue; D.da.add(k); D.L.push({ p: x.p, d: x.s ? x.s.d : -1, v: 0, f: null, r: this.w() }); } break;
        case 'bewerte': { const f = rechne(s[1]); for (const x of D.L) { x.f ||= lage.merkmale(x.p); const v = f(x.f); x.v = v === v ? v : -1e9; } this._reihe(D); break; }
        case 'behalte': if (D.L.length > s[1]) D.L.length = s[1]; break;
        case 'sprung0': { const v = rechne(s[1])(lage.allgemein(lage.x)); if (!(v > 0)) { D.pc = s[2]; continue; } break; }
        case 'sprung': D.pc = s[1]; continue;
        case 'gründe': if (!D.g) { if (this._gruende(s[1], D, lage)) return 'wartet'; } else { if (D.g.offen > 0) return 'wartet'; this._werteAus(D); } break;
        case 'übe': { const h = this.haltung?.[D.pc]; if (D.ue) { if (D.ue.offen > 0) return 'wartet'; this._waehleHaltung(D); D.pc = s[2][this.haltung[D.pc].i]; continue; } if (h && l0(this) < h.bis) { D.pc = s[2][h.i]; continue; } if (this._uebe(s, D)) return 'wartet'; D.pc = s[2][h ? h.i : 0]; continue; }
        case 'frage': if (this.netz.offen && this.lerner.T - (this.fragT ?? -99) >= 20) { this.fragT = this.lerner.T; suche(this, this.netz.erlaubt ? (id) => this.netz.erlaubt(this.id, id) : null); } break;
        case 'tu': if (D.L.length) { this._handle(D, s[1], lage); return 'weiter'; } break;
        case 'halt': this.topf = Math.min(this.topf, this.verbraucht()); this.denk = null; return 'weiter';
      } D.pc++;
    }
    // Kein Vorschlag? Dann etwas Beliebiges, damit das Leben weitergeht
    this.denk = null; this.lauf = { p: [Math.floor(this.w() * this.umg.k)], i: 0, wie: 'ganz' }; return 'weiter';
  }
  _reihe(D) { D.L.sort((a, b) => b.v - a.v || a.r - b.r); D.v = D.L.length > 1 ? Math.max(0, Math.min(1e6, D.L[0].v - D.L[1].v)) / (Math.abs(D.L[0].v) + 1e-9) : 1; }
  _handle(D, wie, lage) { this.netz.vorTat?.(this, D, lage); const x = D.L[0]; this.entscheidungen++; this.netz.beiEntscheidung?.(this, D, lage); this.lauf = { p: x.p, i: 0, wie }; this.denk = null; }

  // ─────────────────────────────────────────────────────────────── Gründen ──
  /** Vor jeder Gründung stehen zwei Prognosen: Wie viel hängt an der Antwort, und was wird sie kosten? Dazu, was hier nicht zu klären ist. Reicht der Topf nicht für Antwort und Nachprüfung, wird nicht gegründet */
  _gruende(e, D, lage) {
    const l = this.lerner, L = D.L.slice(0, e.plaene); if (L.length < 1) return false; const n = L.length * e.welten, rest = this.topf - this.verbraucht(), je = this.kindzahl ? this.kindkosten / this.kindzahl : 5e4 + l.T * 120 + e.dauer * 6e4, kosten = je * n; if (kosten > rest * 0.25 || !this.netz.darf(n)) { this.netz.beiVerzicht?.(this, kosten, rest); return false; }
    const grund = { offen: lage.offen(), streit: lage.streit().slice(0, 3).map((s) => ({ d: s.d, quelle: s.quelle })), kosten, je, entscheidet: L.map((x) => x.p), uhr: this.zeit }; const z = this.zw, auswahl = new Set(); for (const x of l.E) for (const d of x.m) auswahl.add(d); const W = [];
    for (let j = 0; j < e.welten; j++) { const zweifel = e.wahrheit === 'zweifel' || (e.wahrheit === 'beides' && j % 2 === 1); let i = 0, abw = -1; if (!zweifel) { let s = 0; const g = l.E.slice(0, 12).map((_, i) => Math.sqrt(l.gewicht(i))); for (const v of g) s += v; let r = this.w() * s; while (i < g.length - 1 && (r -= g[i]) > 0) i++; } else { const g = Array.from(z.J, (_, i) => z.g[i] * 0.7 ** (z.proben?.[i] || 0)); let s = 0; for (const v of g) s += v; let r = this.w() * s, x = 0; while (x < g.length - 1 && (r -= g[x]) > 0) x++; abw = z.J[x]; auswahl.add(abw); } W.push({ i, abw, saat: Math.floor(this.w() * 1e6) }); }
    const A = [...auswahl].filter((d) => d < l.D0), je1 = e.anteil === 'reich' ? rest * 0.3 / n : Math.min(rest * 0.3 / n, je * 6); D.g = { offen: 0, W, n: L.length, e, grund, a: this.netz.uhr.n }; this.gruendungen++;
    for (let j = 0; j < W.length; j++) { const u = Modell.aus(l, l.E[W[j].i], { abw: W[j].abw, saat: W[j].saat, kosten: this.umg.kosten, frisch: this.umg.frisch, frageart: this.umg.frageart }); for (let i = 0; i < L.length; i++) { this.netz.neueWelt({ mutter: this.id, tiefe: this.tiefe + 1, umg: u, P: this.P, L: this.L, saat: W[j].saat, art: 'probe', topf: je1, auftrag: { von: this.id, plan: L[i].p, dauer: Math.max(e.dauer, lage.kostenVon(L[i].p)), auswahl: A, nr: i, welt: j }, grund: { ...W[j], frage: i } }); D.g.offen++; } }
    D.L.length = L.length; for (const x of D.L) { x.s = 0; x.m = 0; } this.netz.beiGruendung?.(this, D); return true;
  }
  // ──────────────────────────────────────────────────────────────── Üben ──
  /** Welche Haltung passt zu dieser Welt? Eine leere Schwester probt jede in Welten, die aus dem gebaut sind, was hier schon herausgefunden wurde. Die Erbauerin weiß mehr als die Bewohnerin: Nur darum verrät die Probe etwas */
  _uebe(s, D) {
    const e = s[1], l = this.lerner; if (l.T < e.ab || this.art === 'probe' || (this.haltungsbis || 0) > l.T) return false; const n = s[2].length * e.welten, rest = this.topf - this.verbraucht(), je = this.uebzahl ? this.uebkosten / this.uebzahl : 1e5 + e.dauer * 5e4; if (je * n > rest * 0.25 || !this.netz.darf(n)) { this.haltungsbis = l.T + 20; this.netz.beiVerzicht?.(this, je * n, rest); return false; }
    const auswahl = new Set(); for (const x of l.E.slice(0, 12)) for (const d of x.m) if (d < l.D0) auswahl.add(d); D.ue = { offen: 0, s: s[2].map(() => 0), m: s[2].map(() => 0) }; this.gruendungen++;
    for (let j = 0; j < e.welten; j++) { let i = 0, su = 0; const g = l.E.slice(0, 8).map((_, i) => l.gewicht(i)); for (const v of g) su += v; let r = this.w() * su; while (i < g.length - 1 && (r -= g[i]) > 0) i++; const saat = Math.floor(this.w() * 1e6), u = Modell.aus(l, l.E[i], { saat, kosten: this.umg.kosten, frisch: this.umg.frisch, frageart: this.umg.frageart }), nur = new Set(auswahl); const r2 = zufall(saat + 9); while (nur.size < Math.min(l.D0, auswahl.size + 110)) nur.add(l.ord[Math.floor(r2() ** 1.5 * l.ord.length)]); const formen = [...nur].filter((d) => d < l.D0).map((d) => l.formen[d]);
      for (let b = 0; b < s[2].length; b++) { this.netz.neueWelt({ mutter: this.id, tiefe: this.tiefe + 1, umg: u, P: this.P, L: this.L, saat, art: 'übung', topf: Math.min(rest * 0.3 / n, je * 5), lerner: new Lerner(l.k, l.q, { L: this.L, saat, formen, platz: 160, arbeit: this.netz.uhr }), auftrag: { von: this.id, dauer: e.dauer, haltung: { [D.pc]: { i: b, bis: Infinity } }, b }, grund: { i, saat, frage: `Haltung ${b + 1}` } }); D.ue.offen++; } } return true;
  }
  _waehleHaltung(D) { const u = D.ue; let b = 0; const W = u.s.map((s, i) => (u.m[i] ? s / u.m[i] : -1)); for (let i = 1; i < W.length; i++) if (W[i] > W[b]) b = i; (this.haltung ||= {})[D.pc] = { i: b, bis: this.lerner.T + this.C[D.pc][1].gilt }; this.netz.beiHaltung?.(this, W, b); D.ue = null; }
  /** Post von einem Kind. Eine Kindwelt schreibt nichts in den Lernstand ihrer Mutter; sie schickt nur einen Versuch mit seinem Ausgang */
  empfange(n) { if (n.fall !== undefined) { const c = this.rueck[n.fall], a = c.A[n.a]; a.u += n.wert; a.n++; c.offen--; this.unten += n.kosten; } else if (n.art === 'übung') { const u = this.denk?.ue; this.unten += n.kosten; this.uebkosten = (this.uebkosten || 0) + n.kosten; this.uebzahl = (this.uebzahl || 0) + 1; if (u) { u.s[n.b] += n.wert; u.m[n.b]++; u.offen--; } } else if (n.art === 'befund') { const D = this.denk; this.unten += n.kosten; this.kindkosten += n.kosten; this.kindzahl++; if (D?.g) { const x = D.L.find((y) => y.p === n.plan || y.p.join() === n.plan.join()); if (x) { x.s += n.wert; x.m++; } D.g.offen--; } } else this.post.push(n); }
  _werteAus(D) { for (const x of D.L) { x.v0 = x.v; x.v = x.m ? x.s / x.m : -1e9; } this._reihe(D); this.netz.beiAntwort?.(this, D); D.g = null; }

  // ─────────────────────────────────────────────────────────────── Ende ──
  _ende() {
    if (this.punkte) while (this.punkt < this.punkte.length) { const n = this.netz.uhr.n; this.netz.beiPunkt?.(this, this.punkt++); this.netz.uhr.n = n; } if (this.art === 'erkunde') return;
    this.ergebnis = this.guete(32) * (this.art === 'übung' ? 0.5 : 1) + (this.halb || 0) * 0.5; this.arbeit += this.netz.uhr.n - this.arbeit0; const n = { von: this.id, an: this.mutter, art: this.art === 'übung' ? 'übung' : 'befund', b: this.auftrag.b, plan: this.auftrag.plan, wert: this.ergebnis, kosten: this.arbeit + this.unten, ueberraschungen: this.ueberraschungen || 0, wurzel: this.auftrag.von }; if (this.auftrag.fall !== undefined) { n.fall = this.auftrag.fall; n.a = this.auftrag.a; } this.netz.sende(n); this.netz.vergiss?.(this);
  }
  /** Wie gut kennt sie ihre Welt? Gewicht, das sie im Mittel auf den wirklichen Ausgang legt. Nur in einer inneren Welt messbar, denn nur dort kennt die Umgebung ihre eigene Antwort und verrät sie nach dem Ende */
  guete(n) { const l = this.lerner, r = zufall(this.saat * 17 + 5); let s = 0; for (let i = 0; i < n; i++) { const f = this.umg.fragen(this.umg.k, r); s += l.gewichtAuf(f, ausgang(this.umg, f)); } return s / n; }
}
