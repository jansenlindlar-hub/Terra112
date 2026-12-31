// Gesetze: Was GENESIS aus dem Vergeblichen lernt.
//
// Mehr als die Hälfte aller Vorschläge einer Suche ergibt etwas, das schon da ist. Das fällt sonst weg wie Späne. Hier wird es zur Erfahrung:
//
//   BEOBACHTEN   Welche Zusammensetzung war bisher immer vergeblich? („summe von umkehr“: 2273 Mal versucht, 2273 Mal nichts Neues)
//   VERMUTEN     Vielleicht ist das immer so: Dann gibt es etwas Einfacheres, das dasselbe tut. Vor dem Versuch wird festgehalten, wie
//                sicher sich GENESIS ist.
//   VERSUCHEN    Die Suche wird auf die eigene Sprache angesetzt: Sie sucht das Einfachere selbst („summe“) und prüft es an frischen Reihen,
//                auch an leeren, gleichen, negativen. Ein einziges Gegenbeispiel genügt, und die Vermutung ist widerlegt.
//   ANWENDEN     Ein Gesetz verbietet. Was es verbietet, wird nicht mehr ausgerechnet. Es schlägt nie etwas vor; darum kann in einem Gesetz
//                keine Lösung versteckt sein, und darum lässt es sich in eine leere Kopie übertragen, ohne Erfahrung mitzuschmuggeln.

import { OPS, Raum, Zaehler, artVon, feld, groesse, rechne, schluessel, werte } from './sprache.js';
import { Suche } from './suche.js';

/** Muster eines Vorschlags, zwei Ebenen tief; gleiche Teile bekommen denselben Platzhalter */
export function muster(o, args) {
  const M = new Map(), typ = [], loch = (e) => { let i = M.get(e.nr); if (i === undefined) { i = M.size; M.set(e.nr, i); typ[i] = e.typ; } return `p${i}`; };
  return { t: [o.name, ...args.map((a) => (a.op ? [a.op, ...a.a.map((q) => (typeof q.t === 'number' ? q.t : loch(q)))] : typeof a.t === 'number' ? a.t : loch(a)))], typ };
}

/** Sammelt, während gesucht wird, wie oft ein Muster vergeblich war. Kostet Zeit und läuft darum nur in Forschungspausen mit */
export class Beobachtung {
  constructor() { this.M = new Map(); this.n = 0; this.vergeblich = 0; this.nr = 0; }
  haenge(S) {
    this.nr++; const nr = this.nr, B = this, alt = S._versuche; S._versuche = function (o, args, typ, c) { const vor = this.E.length; alt.call(this, o, args, typ, c); if (o.art === 'T' || args.some((a) => a.op?.startsWith('t:'))) return; const leer = this.E.length === vor; B.n++; if (leer) B.vergeblich++; const m = muster(o, args), key = schluessel(m.t); let s = B.M.get(key); if (!s) B.M.set(key, (s = { m, n: 0, leer: 0, A: new Set() })); s.n++; if (leer) s.leer++; if (s.A.size < 12) s.A.add(nr); }; return S;
  }
  /** Muster, die nie etwas Neues brachten; was am meisten gekostet hat, zuerst */
  verdacht({ mind = 12, aufgaben = 3 } = {}) { return [...this.M.values()].filter((s) => s.n >= mind && s.A.size >= aufgaben && s.leer === s.n).sort((a, b) => b.n - a.n); }
}

const eineZahl = (r, bruch) => { const u = r(); if (u < 0.22) return [0, 1, 2, -1][Math.floor(r() * 4)]; const v = Math.floor(r() * 28) - 8; return bruch && u > 0.6 ? v + [0.5, 0.25, 0.2, 1 / 3][Math.floor(r() * 4)] : v; };
const wuerfleLoch = (r, typ, n, bruch) => (typ === 'z' ? eineZahl(r, bruch) : typ === 'b' ? Math.floor(r() * 2) : Array.from({ length: n }, () => (typ === 'm' ? Math.floor(r() * 2) : eineZahl(r, bruch))));
/** Frische Eingaben, an denen sich eine Vermutung bewähren muss: auch leere, einzelne, gleiche, negative und gebrochene Glieder. Ohne die Brüche hielt GENESIS „ganz(a) = a“ für ein Gesetz */
export function proben(typ, zahl, r, gleichLang = true) { return Array.from({ length: zahl }, (_, i) => { const n = i % 7 === 0 ? i % 3 : 2 + Math.floor(r() * 7), P = typ.map((t) => wuerfleLoch(r, t, gleichLang ? n : Math.floor(r() * 7), i % 2 === 1)); if (i % 9 === 4) for (const p of P) if (Array.isArray(p)) p.fill(p[0] ?? 0); return P; }); }
const EIN = new Raum(1), einzeln = (t, typ, P, W, Q) => { const v = rechne(t, null, EIN, { par: typ.map((y, i) => feld(EIN, y, [P[i]])), W, Q }); return v ? werte(EIN, v)[0] : null; };
export const gleichWert = (a, b) => { if (a === null || b === null) return a === b; if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-6 * Math.max(1, Math.abs(v))); return !Array.isArray(b) && Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(a)); };

/**
 * Eine Frage an die eigene Sprache: Gibt es etwas Einfacheres, das immer dasselbe ergibt wie dieses Muster?
 * @returns {{ gilt: boolean, statt: Ausdruck|null, gegen: Eingabe|null, schritte: number, art: 'einfacher'|'unmoeglich'|'' }}
 */
export function frage(t, typ, r, { W = null, Q = new Zaehler() } = {}) {
  const q0 = Q.n, aus = artVon(t, [], W, typ), ende = (o) => ({ gilt: false, statt: null, gegen: null, art: '', ...o, schritte: Q.n - q0 }); if (!aus) return ende({}); const P = [...proben(typ, 60, r), ...proben(typ, 24, r, false)], G = []; for (const p of P) { const w = einzeln(t, typ, p, W, Q); if (w !== null) G.push([p, w]); }
  if (!G.length) return ende({ gilt: true, art: 'unmoeglich' }); if (G.length < 6) return ende({});
  // Beispiele für die eigene Suche: möglichst verschiedene Ergebnisse
  const da = new Set(), B = []; for (const g of G.sort((a, b) => JSON.stringify(b[0]).length - JSON.stringify(a[0]).length)) { const k = JSON.stringify(g[1]); if (da.has(k) && B.length > 3) continue; da.add(k); B.push(g); if (B.length >= 8) break; } while (B.length < 6) B.push(G[B.length]);
  const S = new Suche({ k: B.length, ein: typ.map((y, i) => ({ typ: y, werte: B.map((b) => b[0][i]) })), aus: { typ: aus, werte: B.map((b) => b[1]) }, budget: 4e5 }); S.blaetter(); const hoch = groesse(t) - 1; if (!S.loesung && hoch > 1) S.vorwaerts(hoch); Q.n += S.Q.n;
  const K = S.funde.filter((f) => f.c <= hoch).sort((a, b) => a.c - b.c).slice(0, 4); let gegen = null; for (const f of K) { const s = JSON.parse(JSON.stringify(f.t), (k, v) => (typeof v === 'string' && /^x\d$/.test(v) ? `p${v[1]}` : v)); let ok = true; for (const p of [...proben(typ, 150, r), ...proben(typ, 40, r, false)]) { const a = einzeln(t, typ, p, W, Q); if (a === null) continue; const b = einzeln(s, typ, p, W, Q); if (!gleichWert(a, b)) { ok = false; gegen = { bei: p, a, b, statt: s }; break; } } if (ok) return ende({ gilt: true, statt: s, art: 'einfacher' }); }
  return ende({ gegen });
}

const loecher = (t) => { const S = new Set(); const geh = (q) => { if (typeof q === 'string') S.add(q); else if (Array.isArray(q)) q.slice(1).forEach(geh); }; geh(t); return S; };
/** Verallgemeinert ein Muster: Ein Teilausdruck wird „irgendetwas“ */
export function weiter(t, typ) { const L = []; t.slice(1).forEach((q, i) => { if (!Array.isArray(q)) return; const n = typ.length, y = artVon(q, [], null, typ); if (!y) return; const u = t.slice(); u[i + 1] = `p${n}`; const auf = [...loecher(u)], neu = (v) => (Array.isArray(v) ? [v[0], ...v.slice(1).map(neu)] : typeof v === 'string' ? `p${auf.indexOf(v)}` : v); L.push({ t: neu(u), typ: auf.map((p) => [...typ, y][Number(p.slice(1))]) }); }); return L; }

/** Nummer einer Art von Rest: welcher Schritt ihn gemacht hat, welche Zahl er ist, oder „eine Eingabe“ */
const NR = new Map(); export const artNr = (k) => { let n = NR.get(k); if (n === undefined) NR.set(k, (n = NR.size + 1)); return n; };
/**
 * Der Vorrat an Gesetzen. Fragt die Suche, ob ein Vorschlag verboten ist, genügen meist zwei Blicke in eine Tabelle: Schritt × Art des Eingangs
 */
export class Gesetze {
  constructor(L = []) { this.L = []; this.M = new Map(); for (const g of L) this.dazu(g); }
  dazu(g) {
    const form = (name, F) => {
      const m = F.map((q) => (Array.isArray(q) ? { op: q[0], q: q.slice(1).map((v) => (typeof v === 'number' ? { zahl: v, p: -1 } : { p: Number(v.slice(1)) })) } : typeof q === 'number' ? { zahl: q, p: -1 } : { p: Number(q.slice(1)) })), key = (x) => (x.op ? artNr(x.op) : x.p < 0 ? artNr(`#${x.zahl}`) : 0), a = key(m[0]), b = m[1] ? key(m[1]) : 0; let o = this.M.get(name); if (!o) this.M.set(name, (o = { a: [], b: [], frei: null }));
      // Kommt jeder Platzhalter nur einmal vor, genügt die Art der Eingänge: Dann ist nichts weiter zu vergleichen
      const alle = m.flatMap((x) => (x.op ? x.q : [x])), einfach = m.length < 3 && alle.every((x) => x.p >= 0) && new Set(alle.map((x) => x.p)).size === alle.length; m.nur = einfach && (m.length === 1 || !b || !a); if (a) (o.a[a] ||= []).push(m); else if (b) (o.b[b] ||= []).push(m); else (o.frei ||= []).push(m);
    }; this.L.push(g); form(g.t[0], g.t.slice(1)); if (OPS[g.t[0]]?.tausch) form(g.t[0], [g.t[2], g.t[1]]); return this;
  }
  /** Die Tafel für einen Schritt; null: kein Gesetz spricht über ihn */
  fuer(name) { return this.M.get(name) || null; }
  static trifft(o, args) {
    const A = o.a[args[0].art]; if (A) for (const m of A) if (m.nur || passt(m, args)) return true; if (args.length > 1) { const B = o.b[args[1].art]; if (B) for (const m of B) if (m.nur || passt(m, args)) return true; } if (o.frei) for (const m of o.frei) if (passt(m, args)) return true; return false;
  }
  /** Ist ein Muster schon durch ein allgemeineres Gesetz abgedeckt? */
  deckt(t) { const o = this.M.get(t[0]); if (!o) return false; const nr = new Map(), e = (q) => { const k = schluessel(q); if (!nr.has(k)) nr.set(k, Array.isArray(q) ? { op: q[0], a: q.slice(1).map(e), art: artNr(q[0]) } : { op: null, t: q, art: artNr(typeof q === 'number' ? `#${q}` : 'x') }); return nr.get(k); }; return Gesetze.trifft(o, t.slice(1).map(e)); }
}
const PL = []; function passt(m, args) { PL.length = 0; for (let i = 0; i < m.length; i++) { const x = m[i], e = args[i]; if (x.op) { if (e.op !== x.op) return false; for (let j = 0; j < x.q.length; j++) if (!ein(x.q[j], e.a[j])) return false; } else if (!ein(x, e)) return false; } return true; }
function ein(x, e) { if (x.p < 0) return !e.op && e.t === x.zahl; const v = PL[x.p]; if (v === undefined) { PL[x.p] = e; return true; } return v === e; }

/**
 * Erforscht die eigene Suche: vom größten Verlust zum kleineren, jede Vermutung mit Erwartung und Ergebnis.
 * @returns {{ gesetze: Gesetze, protokoll: Array, schritte: number }}
 */
export function erforsche(B, r, { gesetze = new Gesetze(), fragen = 600, budget = 6e7, uhr = null } = {}) {
  const Q = new Zaehler(), P = [], gefragt = new Set(); let recht = 1, zahl = 2; const stelle = (t, typ, warum, n) => {
    const key = schluessel(t); if (gefragt.has(key) || gesetze.deckt(t)) return null; gefragt.add(key); const erwartet = Number((recht / zahl).toFixed(2)), a = frage(t, typ, r, { Q }); zahl++; if (a.gilt) recht++; P.push({ t, typ, warum, verlust: n, erwartet, ergebnis: a.gilt, art: a.art, statt: a.statt, gegen: a.gegen, schritte: a.schritte }); if (a.gilt) gesetze.dazu({ t, typ, statt: a.statt, art: a.art, belege: n }); return a.gilt;
  };
  for (const s of B.verdacht()) { if (P.length >= fragen || Q.n > budget || uhr?.()) break; if (gesetze.deckt(s.m.t)) continue; let allgemein = false; for (const w of weiter(s.m.t, s.m.typ)) if (w.t.length > 1 && stelle(w.t, w.typ, 'verallgemeinert', s.n)) { allgemein = true; break; } if (!allgemein) stelle(s.m.t, s.m.typ, 'beobachtet', s.n); }
  return { gesetze, protokoll: P, schritte: Q.n };
}
