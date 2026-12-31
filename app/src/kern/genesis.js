// Der lernende Kern.
//
// DAS BAND   Alles, was GENESIS weiß, hat dieselbe Gestalt: von —weg→ nach. Drei Stellen, mehr nicht.
//              alles gefüllt    eine Erinnerung: Das kam herein, das geschah, das kam heraus
//              nach ist leer    eine Vorhersage: ausrechnen
//              von ist leer     eine Handlung: Was muss ich tun, damit das geschieht?
//              weg ist leer     eine Erfindung: suchen
//            Und weil der Weg selbst ein Ausdruck ist, kann er von oder nach eines anderen Bands sein. Zwei Bänder mit einem gemeinsamen
//            Stück Weg ergeben ein Werkzeug, zwei Wege mit demselben Ergebnis ein Gesetz, zwei Arten zu suchen eine bessere Methode.
//
// EIN VORGANG, DREI GEGENSTÄNDE   Dieselbe Suche (suche.js) füllt leere Wege in Aufgaben, in der eigenen Sprache (Gesetze, einfachere
//            Werkzeuge) und in der eigenen Art zu suchen (methode.js).
//
// INHALT UND METHODE sind getrennt. Inhalt: Werkzeuge, Lösungen, offene Fragen. Methode: wie gesucht und gelernt wird, ohne einen einzigen
//            Hinweis darauf, was gefunden wurde. Nur so lässt sich prüfen, ob GENESIS besser lernt oder nur mehr weiß.

import { OPS, Raum, Zaehler, aufgefaltet, benutzt, feld, groesse, gueltig, rechne, schluessel, summe53, teile, werte, zufall } from './sprache.js';
import { Suche } from './suche.js';
import { Gesetze, frage, gleichWert } from './gesetze.js';
import { baueWerkzeug, schlafe, schreibeUm } from './werkzeuge.js';

/** Womit alles beginnt: von Hand geschrieben, ohne Werkzeuge, ohne Gesetze, ohne Vorlieben */
export const URMETHODE = {
  v: 1, suche: [['erinnern', 60], ['vor', 3], ['rueck', 1, 3], ['vor', 4], ['teilen', 24], ['vor', 60]], ordnung: null, gewicht: null, gesetze: [],
  schlaf: { nach: 25, mind: 2, loecher: 2, hoechst: 4, ab: 2.5, andere: 0, lese: 100 }, pflege: ['verdichten', 'nachholen', 'auslesen'], aktiv: 40,
};
export const ZUEGE = { erinnern: 1, vor: 1, rueck: 2, teilen: 1, neu: 1 }, PFLEGE = ['verdichten', 'vereinfachen', 'vergessen', 'nachholen', 'auslesen'];

/** Ein Band. Leere Stellen sind null */
export const band = (von, weg, nach, mehr = {}) => ({ von, weg, nach, ...mehr });
/** Welche Frage stellt ein Band? */
export const artDesBands = (b) => (b.weg === null ? 'erfinden' : b.nach === null ? 'vorhersagen' : b.von === null ? 'handeln' : 'erinnern');

/** Wie viele Eingaben braucht ein Schritt mindestens? Je mehr, desto mehr Vorschläge entstehen daraus */
export const breite = (o) => Math.min(...OPS[o].sigs.map((s) => s.e.length));
const regel = (t, S) => { if (!t) return null; const R = new Raum(1), v = rechne(t, S.map((x) => feld(R, 'l', [x])), R); return v && v.s ? werte(R, v)[0] : null; };

export class Genesis {
  /** @param {object} o { methode, saat, budget: Schritte je Aufgabe } */
  constructor({ methode = URMETHODE, saat = 1, budget = 4e6 } = {}) {
    this.methode = methode; this.gesetze = methode.gesetze.length ? new Gesetze(methode.gesetze) : null; this.saat = saat; this.r = zufall(saat); this.budget = budget;
    this.W = new Map(); this.L = []; this.offen = []; this.zaehler = { aufgaben: 0, geloest: 0, lernen: 0, pflege: 0, seit: 0 }; this.erfolg = {}; this.uhr = 0; this.zugkonto = {}; this.tagebuch = []; this.letzte = []; this.horcht = null; this.nur = null;
  }

  // ───────────────────────────────────────────────────────────────────────── Bänder füllen ──
  /** Füllt die leere Stelle. handlungen: für „handeln“, die erlaubten Eingaben */
  fuelle(b, { budget = this.budget, handlungen = [] } = {}) {
    const Q = new Zaehler(), R1 = new Raum(1), ein = (v) => v.map((x) => feld(R1, Array.isArray(x) ? 'l' : 'z', [x])), eins = (weg, v) => { const w = rechne(weg, ein(v), R1, { W: this.W, Q }); return w ? werte(R1, w)[0] : null; }, a = artDesBands(b);
    if (a === 'vorhersagen') return { ...b, nach: b.von.map((v) => eins(b.weg, v)), schritte: Q.n }; if (a === 'handeln') { for (const h of handlungen) if (gleichWert(eins(b.weg, h), b.nach[0])) return { ...b, von: [h], schritte: Q.n }; return { ...b, schritte: Q.n }; }
    if (a === 'erinnern') return { ...b, stimmt: b.von.every((v, i) => gleichWert(eins(b.weg, v), b.nach[i])), schritte: Q.n }; const x = this.loese({ typen: b.typen, aus: b.aus, beispiele: b.von.map((v, i) => ({ ein: v, aus: b.nach[i] })) }, { budget }); return { ...b, weg: x.ausdruck, schritte: x.schritte, wie: x.wie };
  }

  // ─────────────────────────────────────────────────────────────────────────────── Lösen ──
  /** Werkzeuge, die mitspielen: was oft gebraucht wurde und was neu ist. nur: Versuche sperren damit einzelne aus */
  spielt() { const L = [...this.W.values()].filter((w) => !w.ruht && (!this.nur || this.nur(w))); if (L.length <= this.methode.aktiv) return L.map((w) => w.id); return L.sort((a, b) => (b.gebraucht || 0) + 3 / (1 + (this.uhr - (b.seit || 0)) / 25) - (a.gebraucht || 0) - 3 / (1 + (this.uhr - (a.seit || 0)) / 25)).slice(0, this.methode.aktiv).map((w) => w.id); }
  /** Eine Suche mit den eigenen Werkzeugen und Vorlieben. mehr: { gewichte, raum } für den Schwarm */
  _suche(a, budget, mehr = {}) {
    const k = a.beispiele.length, aktiv = this.spielt(), M = this.methode; let gewichte = null; const n = Math.max(1, this.zaehler.geloest), namen = [...Object.keys(OPS), ...aktiv.map((i) => `t:${i}`)], E = namen.map((o) => (this.erfolg[o] || 0) / n), T = namen.map((o) => (o.startsWith('t:') ? 1 : 0)), Zi = namen.map((o) => (o.startsWith('t:') ? (this.W.get(o.slice(2)).aus === a.aus ? 1 : 0) : OPS[o].sigs.some((s) => s.a === a.aus) ? 1 : 0)), Br = namen.map((o) => (o.startsWith('t:') ? this.W.get(o.slice(2)).ein.length : breite(o)));
    if (M.gewicht) { const g = regel(M.gewicht, [E, T, Zi, Br]); if (g && g.length === namen.length) gewichte = Object.fromEntries(namen.map((o, i) => [o, Math.min(3, Math.max(1, Math.round(g[i])))])); }
    const S = new Suche({ k, ein: a.typen.map((typ, i) => ({ typ, werte: a.beispiele.map((b) => b.ein[i]) })), aus: { typ: a.aus, werte: a.beispiele.map((b) => b.aus) }, W: this.W, aktiv, budget, gewichte: mehr.gewichte ?? gewichte, gesetze: this.gesetze, raum: mehr.raum || null });
    if (M.ordnung) { const g = regel(M.ordnung, [E, T, Zi, Br]); if (g && g.length === namen.length) { const rang = new Map(namen.map((o, i) => [o, g[i] - i * 1e-6])); S.ops.sort((x, y) => rang.get(y.name) - rang.get(x.name)); } } return S;
  }
  /**
   * Eine Aufgabe: { typen, aus, beispiele: [{ ein, aus }] }. @returns {{ art: 'loesung'|'unsicher', ausdruck, wie, schritte, zug }}
   * wie: wiedergefunden · vorwaerts · luecke · teilen
   */
  loese(a, { budget = this.budget } = {}) {
    if (a.beispiele.length && a.beispiele.every((b) => JSON.stringify(b.aus) === JSON.stringify(a.beispiele[0].aus)) && a.beispiele.length < 3) return { art: 'unsicher', grund: 'zu wenige Beispiele', ausdruck: null, schritte: 0 };
    const S = this._suche(a, budget); this.horcht?.(S); let zug = -1; S.blaetter(); for (const [i, z] of this.methode.suche.entries()) {
      if (S.loesung || S.fertig) break; const vor = S.Q.n; zug = i; if (z[0] === 'erinnern') this._erinnere(a, S, z[1]); else if (z[0] === 'vor') S.vorwaerts(z[1]); else if (z[0] === 'rueck') S.rueckwaerts({ tiefe: z[1], bis: z[2] }); else if (z[0] === 'teilen') S.teile({ k: z[1] }); else if (z[0] === 'neu') this._neuanfang(S, z[1]);
      const c = (this.zugkonto[`${i}:${z.join(' ')}`] ||= { n: 0, schritte: 0, geloest: 0 }); c.n++; c.schritte += S.Q.n - vor; if (S.loesung) c.geloest++;
    } const l = S.loesung; return { art: l ? 'loesung' : 'unsicher', grund: l ? null : S.fertig ? 'Budget verbraucht' : 'Raum erschöpft', ausdruck: l ? l.t : null, wie: l?.wie || null, kosten: l?.c || null, schritte: Math.min(S.Q.n, budget), zug, vorschlaege: S.kand, verboten: S.gespart, doppelt: S.doppelt, funde: S.funde, groesse: S.stand, S };
  }
  /** Erst nachsehen, ob es das schon gab: frühere Lösungen, in jeder Zuordnung der Eingaben. Zeichen und Namen spielen keine Rolle */
  _erinnere(a, S, hoch) {
    const da = new Set(); let n = 0; for (let i = this.L.length - 1; i >= 0 && n < hoch; i--) { const l = this.L[i]; if (l.aus !== a.aus || l.ein.length !== a.typen.length || (this.nurL && !this.nurL(l))) continue; const key = schluessel(l.t); if (da.has(key)) continue; da.add(key); n++;
      for (const p of l.ein.length === 1 ? [[0]] : l.ein.length === 2 ? [[0, 1], [1, 0]] : [[0, 1, 2], [0, 2, 1], [1, 0, 2], [2, 1, 0]]) { if (!p.every((j, q) => l.ein[q] === a.typen[j])) continue; const um = (t) => (Array.isArray(t) ? [t[0], ...t.slice(1).map(um)] : typeof t === 'string' ? `x${p[Number(t.slice(1))]}` : t), t = um(l.t); if (S.pruefe(t)) { S._gefunden(t, 1, 'wiedergefunden'); return; } if (S.fertig) return; } }
  }
  /** Reste mit der Form des Ziels werden neue Ausgangspunkte */
  _neuanfang(S, n) { if (!S.ziel) return; const Z = S.ziel, L = S.E.filter((e) => e.op && e.typ === 'l' && e.c >= 3).map((e) => ({ e, w: (Z.s && e.s === Z.s ? 2 : 0) + (Z.typ === 'z' ? 1 : 0) - e.c * 0.2 })).sort((a, b) => b.w - a.w).slice(0, n).map((x) => x.e); S.neuanfang(L); S.vorwaerts(4); }

  // ─────────────────────────────────────────────────────────────────────────────── Lernen ──
  /** Eine Aufgabe, aus der gelernt werden darf. quelle: Woher sie stammt; dieselbe Quelle zählt nur einmal */
  lerne(a, quelle) {
    this.uhr++; this.zaehler.aufgaben++; const x = this.loese(a); this.zaehler.lernen += x.schritte; if (x.art === 'loesung') this._geloest(a, x, quelle); else { this.offen.push({ a, quelle, seit: this.uhr }); if (this.offen.length > 120) this.offen.shift(); } this.letzte.push({ a, quelle }); if (this.letzte.length > 60) this.letzte.shift(); this.zaehler.seit++; if (this.zaehler.seit >= this.methode.schlaf.nach) { this.zaehler.seit = 0; this.pflege(); } return x;
  }
  _geloest(a, x, quelle, bei = this.uhr) {
    this.zaehler.geloest++; const l = { t: x.ausdruck, ein: a.typen.slice(), aus: a.aus, quelle, wie: x.wie, bei }; if (!this.L.some((q) => q.quelle === quelle)) this.L.push(l); if (this.L.length > 400) this.L.shift(); for (const o of new Set(teile(x.ausdruck).map((t) => t[0]))) { this.erfolg[o] = (this.erfolg[o] || 0) + 1; if (o.startsWith('t:')) { const w = this.W.get(o.slice(2)); if (w) { w.gebraucht = (w.gebraucht || 0) + 1; w.zuletzt = this.uhr; } } }
    // Andere Erklärungen gleicher Größe: Was in der einen Schreibweise verschieden aussieht, ist in der anderen vielleicht dasselbe
    if (this.methode.schlaf.andere) { const da = new Set([schluessel(x.ausdruck)]); l.andere = []; for (const f of (x.funde || []).slice().sort((p, q) => p.c - q.c)) { const k = schluessel(f.t); if (da.has(k) || f.c > x.kosten + 1) continue; da.add(k); l.andere.push(f.t); if (l.andere.length >= this.methode.schlaf.andere) break; } }
  }
  /** Zwischen den Aufgaben: ordnen, was da ist */
  pflege() { for (const p of this.methode.pflege) { if (p === 'verdichten') this._verdichte(); else if (p === 'vereinfachen') this._vereinfache(); else if (p === 'vergessen') this._vergiss(); else if (p === 'nachholen') this._hole(); else if (p === 'auslesen' && this.uhr - (this.gelesen || 0) >= (this.methode.schlaf.lese || 100)) { this.gelesen = this.uhr; this.auslese(this.fremde || this.traeume(60)); } } }
  _verdichte() {
    const { mind, loecher, hoechst, ab } = this.methode.schlaf, V = []; for (const l of this.L) { V.push({ t: l.t, ein: l.ein, quelle: l.quelle, l }); for (const t of l.andere || []) V.push({ t, ein: l.ein, quelle: l.quelle }); }
    const neu = schlafe(V, this.W, { mind, loecher, hoechst, nutzenAb: ab, schon: (this.schon ||= new Set()), verboten: this.sperre || null }); for (const v of V) if (v.l) v.l.t = v.t; for (const w of neu) { w.seit = this.uhr; w.v = 1; w.neu = true; this.tagebuch.push({ bei: this.uhr, was: 'werkzeug', id: w.id, name: w.name, rumpf: w.rumpf, quellen: w.quellen.slice(0, 12), stufe: w.stufe }); this.beimErfinden?.(w); } this.frisch = neu; return neu;
  }
  /** Fragt bei neuen Werkzeugen nach: Gibt es etwas Einfacheres, das immer dasselbe tut? */
  _vereinfache() {
    for (const w of [...this.W.values()]) { if (!w.neu) continue; w.neu = false; const voll = aufgefaltet(w.rumpf, this.W); if (groesse(voll) > 14) continue; const Q = new Zaehler(), a = frage(voll, w.ein, this.r, { Q }); this.zaehler.pflege += Q.n; if (!a.gilt || a.art !== 'einfacher' || groesse(a.statt) >= groesse(voll)) continue;
      if (!Array.isArray(a.statt)) { w.ruht = true; this.tagebuch.push({ bei: this.uhr, was: 'verworfen', id: w.id, name: w.name, grund: 'tut nichts' }); continue; } const alt = w.rumpf; w.vorher = [...(w.vorher || []), alt]; w.rumpf = a.statt; w.v = (w.v || 1) + 1; w.braucht = [...benutzt(w.rumpf)]; w.stufe = 1; this.tagebuch.push({ bei: this.uhr, was: 'vereinfacht', id: w.id, name: w.name, vorher: alt, rumpf: w.rumpf }); for (const l of this.L) l.t = schreibeUm(l.t, w.rumpf, `t:${w.id}`); }
  }
  /**
   * Träume: Sie hängt zwei Verfahren aneinander, die noch nie zusammen vorkamen, und macht daraus eine Aufgabe mit bekannter Antwort. So übt sie nicht
   * das, was war, sondern das, was kommen könnte. @returns [{ a: Aufgabe, pruef: weitere Beispiele, rumpf }]
   */
  traeume(zahl, { hoechst = 14 } = {}) {
    const L = this.L.map((l) => ({ ...l, t: aufgefaltet(l.t, this.W) })).filter((l) => groesse(l.t) <= 10), innen = L.filter((l) => l.aus === 'l' && l.ein[0] === 'l' && groesse(l.t) > 1), aussen = L.filter((l) => l.ein[0] === 'l' && groesse(l.t) > 1), O = [], da = new Set(), r = this.r; if (innen.length < 3 || aussen.length < 3) return O; const B = { l: [], z: [] }; for (const q of this.letzte) for (const b of q.a.beispiele) b.ein.forEach((v, i) => B[q.a.typen[i]]?.push(v));
    for (let n = 0; n < zahl * 40 && O.length < zahl; n++) {
      const a = innen[Math.floor(r() * innen.length)], b = aussen[Math.floor(r() * aussen.length)], typen = [...a.ein, ...b.ein.slice(1)]; if (a === b || typen.length > 3) continue; const um = (t) => (Array.isArray(t) ? [t[0], ...t.slice(1).map(um)] : t === 'x0' ? a.t : typeof t === 'string' ? `x${Number(t.slice(1)) + a.ein.length - 1}` : t), t = um(b.t), key = schluessel(t); if (groesse(t) > hoechst || da.has(key)) continue; da.add(key);
      const F = []; for (let v = 0; v < 60 && F.length < 12; v++) { const x0 = B.l[Math.floor(r() * B.l.length)], ein = typen.map((y, i) => { if (i === 0) return x0; const P = B[y]; if (y === 'l') { const g = P.filter((q) => q.length === x0.length); return g[Math.floor(r() * g.length)]; } return P[Math.floor(r() * P.length)]; }); if (ein.some((e) => e === undefined)) continue; const R = new Raum(1), w = rechne(t, ein.map((e, i) => feld(R, typen[i], [e])), R); if (!w) continue; const aus = werte(R, w)[0]; if (Array.isArray(aus) ? !aus.length || aus.some((q) => !Number.isFinite(q)) : !Number.isFinite(aus)) continue; F.push({ ein, aus }); }
      if (F.length < 12 || F.every((f) => gleichWert(f.aus, F[0].aus)) || F.every((f) => gleichWert(f.aus, f.ein[0]))) continue; O.push({ a: { typen, aus: b.aus, beispiele: F.slice(0, b.aus === 'l' ? 6 : 8) }, pruef: F.slice(8), rumpf: t });
    } return O;
  }
  /**
   * Jedes Wort kostet: Es wird in jeder Suche mitprobiert. An Aufgaben, die nicht zum Gelernten gehören (fremde Entwicklungsfälle oder eigene Träume),
   * fragt sie bei jedem Werkzeug: Was wäre ohne dich gewesen? Wer mehr kostet, als er spart, ruht. Vergessen wird nichts: Ruhende Werkzeuge bleiben in
   * der Bibliothek und in den Werkzeugen, die auf ihnen aufbauen, und kommen beim nächsten Mal wieder zur Prüfung. F: [{ a, pruef }]
   */
  auslese(F, { budget = this.budget / 2 } = {}) {
    const alle = [...this.W.values()].filter((w) => !w.verworfen), alt = this.nur, vorL = this.nurL; if (alle.length < 4 || F.length < 12) return null; const wach = new Set(alle.map((w) => w.id)); this.nurL = () => false; let runden = 0;
    const lauf = (q) => { runden++; const x = this.loese(q.a, { budget }), gut = !!x.ausdruck && q.pruef.every((b) => { const R = new Raum(1), v = rechne(x.ausdruck, q.a.typen.map((y, i) => feld(R, y, [b.ein[i]])), R, { W: this.W }); return v && gleichWert(werte(R, v)[0], b.aus); }); this.zaehler.pflege += x.schritte; return { s: gut ? x.schritte : 1.5 * budget, gut, mit: gut ? benutzt(x.ausdruck) : new Set() }; }, summe = (M) => M.reduce((s, x) => s + x.s, 0), aktiv = this.methode.aktiv, ruhte = new Map(alle.map((w) => [w.id, w.ruht])); for (const w of alle) w.ruht = false; this.methode = { ...this.methode, aktiv: 1e9 }; this.nur = (w) => wach.has(w.id) && (!alt || alt(w));
    try {
      const M0 = F.map(lauf), nie = alle.filter((w) => !M0.some((m) => m.mit.has(w.id))); for (const w of nie) wach.delete(w.id); const M1 = nie.length ? F.map(lauf) : M0, je = nie.length ? Math.max(0.004, (summe(M0) - summe(M1)) / summe(M0) / nie.length) : 0.02;
      for (const w of alle) { if (!wach.has(w.id)) { w.lohnt = 0; continue; } const I = M1.map((m, i) => i).filter((i) => M1[i].mit.has(w.id)); wach.delete(w.id); let nutzen = 0; for (const i of I) nutzen += lauf(F[i]).s - M1[i].s; const kosten = je * M1.reduce((s, m, i) => s + (I.includes(i) ? 0 : m.s), 0); w.lohnt = Number(((nutzen - kosten) / 1e6).toFixed(2)); if (nutzen > kosten) wach.add(w.id); }
      const M2 = F.map(lauf), gut = summe(M2) <= summe(M0) * 1.001; for (const w of alle) w.ruht = gut ? !wach.has(w.id) : !!ruhte.get(w.id); const e = { bei: this.uhr, was: 'auslese', faelle: F.length, wach: gut ? [...wach] : null, geloest: [M0.filter((m) => m.gut).length, M2.filter((m) => m.gut).length], vorher: Math.round(summe(M0)), nachher: Math.round(summe(M2)), runden, jeWort: Number(je.toFixed(4)) }; this.tagebuch.push(e); return e;
    } finally { this.nur = alt; this.nurL = vorL; this.methode = { ...this.methode, aktiv }; }
  }
  /** Was lange niemand brauchte, ruht. Es bleibt gespeichert, macht aber die Suche nicht mehr breiter */
  _vergiss() { for (const w of this.W.values()) if (!w.ruht && this.uhr - Math.max(w.seit || 0, w.zuletzt || 0) > 75 && (w.gebraucht || 0) < 3) { w.ruht = true; this.tagebuch.push({ bei: this.uhr, was: 'ruht', id: w.id, name: w.name }); } }
  /** Offene Fragen noch einmal, sobald es neue Wörter gibt */
  _hole() { if (!this.frisch?.length) return; const L = this.offen; this.offen = []; for (const q of L) { const x = this.loese(q.a); this.zaehler.lernen += x.schritte; if (x.art === 'loesung') { this._geloest(q.a, x, q.quelle, this.uhr + 0.5); this.nachgeholt = (this.nachgeholt || 0) + 1; } else this.offen.push(q); } this.frisch = null; }

  // ────────────────────────────────────────────────────────────────────────────── Zustand ──
  /** Alles, was gelernt wurde, als Daten. Die Methode steht daneben, nicht darin */
  zustand() { return JSON.parse(JSON.stringify({ v: 1, saat: this.saat, uhr: this.uhr, zaehler: this.zaehler, erfolg: this.erfolg, W: [...this.W.values()], L: this.L, offen: this.offen, tagebuch: this.tagebuch, letzte: this.letzte, gelesen: this.gelesen || 0 })); }
  static aus(z, { methode = URMETHODE, budget = 4e6, saat = null } = {}) {
    const G = new Genesis({ methode, budget, saat: saat ?? z?.saat ?? 1 }); if (!z) return G; for (const w of z.W || []) if (typeof w?.id === 'string') G.W.set(w.id, { ...w }); for (const [i, w] of G.W) if (!gueltig(w.rumpf, G.W, { par: w.ein.length, ein: 0 }) || kreis(i, G.W)) G.W.delete(i); G.uhr = z.uhr || 0; Object.assign(G.zaehler, z.zaehler || {}); G.erfolg = { ...(z.erfolg || {}) }; G.L = (z.L || []).filter((l) => gueltig(l.t, G.W)).map((l) => ({ ...l })); G.offen = (z.offen || []).slice(); G.tagebuch = (z.tagebuch || []).slice(); G.letzte = (z.letzte || []).slice(); G.gelesen = z.gelesen || 0; return G;
  }
  /** Eine frische Kopie desselben Zustands: für jede Abschlussaufgabe eine eigene */
  kopie() { return Genesis.aus(this.zustand(), { methode: this.methode, budget: this.budget }); }
  kennung() { return summe53(JSON.stringify([[...this.W.values()].map((w) => JSON.stringify([w.id, w.rumpf, !!w.ruht])).sort(), this.L.map((l) => `${l.quelle} ${schluessel(l.t)}`).sort()])); }
}
/** Benutzt sich ein Werkzeug am Ende selbst? */
function kreis(i, W, weg = new Set()) { if (weg.has(i)) return true; const w = W.get(i); if (!w) return false; const N = new Set(weg).add(i); return [...benutzt(w.rumpf)].some((j) => kreis(j, W, N)); }
export { baueWerkzeug };
