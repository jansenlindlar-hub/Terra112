// Was in den Welten gerechnet wird, während man darin herumgeht. Jede Welt führt eine eigene Reihe (forschung.js) mit eigenem Konto; nichts davon ist vorgespielt.
//
//   Ebene 0  Küste      Ein Bewohner scheitert an einer wirklichen Aufgabe. Seine Fassung (Unterscheidungen, Handgriffe) und sein Vorrat stehen fest
//   Ebene 1  Werkhof    dieselbe Aufgabe und Abwandlungen davon. Kontrollzweig mit der alten Fassung, daneben veränderte Fassungen
//   Ebene 2  Messkammer ein Ausschnitt der Aufgabe, an der es gerade klemmt
//   Ebene 3  Grundregeln der kleinste Fall, der noch scheitert
//   Zurück   Eine Tochter schickt ihren Fund – oder nur eine Frage: „Worauf könnte es ankommen?“ Die Mutter prüft selbst. Übernommen wird an der Küste erst nach eigener Gegenprobe (funde.js)

import { getLanguage } from '../../ui/i18n.js';
import { bus } from '../../core/events.js';
import { loesbar, Plan } from './raetsel.js';
import { GRUND, MERKMALE, Regal } from './suche.js';
import { Reihe, STELLEN, ausschnitt, kleinster, name, versuch } from './forschung.js';
import { HUELLE, packe, entpacke } from './netz.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), wahr = (x) => Number.isFinite(x);
/** Derselbe Zufall wie in raetsel.js, aber sein Stand lässt sich notieren: So geht eine unterbrochene Forschung genau dort weiter */
export const merkwuerfel = (s0) => { const f = () => { let s = f.s; s = (s + 0x6d2b79f5) | 0; f.s = s; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.s = s0 | 0; return f; };
/** Prüft eine Fassung aus fremder Hand (Speicher, Einfuhr): nur bekannte Zahlen in bekannten Grenzen */
export function pruefeFassung(j) { const z = (x, a, b, d) => (wahr(Number(x)) ? klemm(Number(x), a, b) : d), L = (x, n) => Array.from({ length: n }, (_, i) => (Array.isArray(x) ? x[i] : 0)); if (!j || typeof j !== 'object') return GRUND; const U = { teil: L(j.teil, MERKMALE).map((v) => Math.round(z(v, 0, 8, 0))), zieh: L(j.zieh, MERKMALE).map((v) => z(v, -8, 8, 0)), weit: Math.round(z(j.weit, 4, 96, 24)), neugier: z(j.neugier, 1, 90, 14), zug: (Array.isArray(j.zug) ? j.zug : []).slice(0, 5).filter((q) => Array.isArray(q)).map((q) => [Math.round(z(q[0], 0, MERKMALE - 1, 0)), Math.round(z(q[1], 5, 900, 40)), q[2] ? 1 : 0]) }; if (!U.teil.some(Boolean)) U.teil[0] = 2; return U; }
export const zahlen = (U) => ({ teil: [...U.teil], zieh: [...U.zieh], weit: U.weit, neugier: U.neugier, zug: U.zug.map((z) => [...z]) });

/** Die Reihe, bei der man zusehen kann und die sich mitten in der Arbeit notieren lässt */
export class SichtReihe extends Reihe {
  constructor(A, saat, voll, o) { super(A, saat, voll, o); this.r = merkwuerfel(saat); this.sicht = []; this.alt = o.start || GRUND; }
  _zeig(i, X, v) { if (this.sicht.length > 40) return; this.sicht.push({ i, L: v.L || v.weg || null, gut: v.geloest, neu: name(X) !== name(this.alt), n: name(X) }); }
  los(i, X, q) { const v = super.los(i, X, q); this._zeig(i, X, v); return v; }
  kopie(i, X, q, s) { const v = super.kopie(i, X, q, s); this._zeig(i, X, v); return v; }
  probe(Q, X, s) { const v = super.probe(Q, X, s); this.letzterAusschnitt = Q; return v; }
  zustand() { const K = this.K; return { v: 1, s: this.r.s, K: { rest: K.rest, voll: K.voll, schritte: K.schritte, kopien: K.kopien, post: K.post, welten: K.welten }, U: zahlen(this.U), V: this.V, T: [...this.T.values()].sort((a, b) => b.n - a.n).slice(0, 60).map((e) => ({ U: zahlen(e.U), n: e.n, p: e.p, kl: e.kl, kn: e.kn, s: e.s })), L: this.L.map((l) => (l ? { L: Array.isArray(l.L) ? l.L.join('') : '', bei: Math.round(l.bei) } : 0)), i: this.i, j: this.j, R: this.R, zorn: this.zorn, frist: this.frist, erste: this.erste, zahl: this.zahl, log: this.log.slice(-30) }; }
  lies(j) { if (!j || j.v !== 1 || !wahr(j.K?.rest)) return false; Object.assign(this.K, { rest: j.K.rest, voll: j.K.voll, schritte: j.K.schritte | 0, kopien: j.K.kopien | 0, post: Number(j.K.post) || 0, welten: j.K.welten | 0 }); this.r.s = j.s | 0; this.U = pruefeFassung(j.U); this.V = Array.isArray(j.V) && j.V.length === STELLEN && j.V.every(wahr) ? j.V : null; this.T.clear(); for (const e of (j.T || []).slice(0, 80)) { const U = pruefeFassung(e.U); this.T.set(name(U), { U, n: e.n | 0, p: Number(e.p) || 0, kl: e.kl | 0, kn: e.kn | 0, s: Number(e.s) || 0 }); } this.buch(this.U); this.buch(this.alt); (j.L || []).forEach((l, i) => { if (l && i < this.L.length) this.L[i] = { L: String(l.L || '').split('').map(Number), bei: l.bei, U: '' }; }); for (const k of ['i', 'j', 'zorn', 'frist', 'erste']) if (wahr(j[k])) this[k] = j[k]; if (Array.isArray(j.R)) this.R = j.R.filter((i) => i >= 0 && i < this.A.length); if (j.zahl) Object.assign(this.zahl, j.zahl); this.log = Array.isArray(j.log) ? j.log.slice(-30) : []; return true; }
}

/** Dieselbe Aufgabe mit kleinen Änderungen: andere Takte, Kisten und Fähren ein Feld weiter. Nur lösbare (das stellt der Prüfer fest, nicht die Lernende) */
export function abwandeln(P, r) { for (let v = 0; v < 24; v++) { const nah = (c) => { const d = [0, 1, -1, P.b, -P.b][Math.floor(r() * 5)], n = c + d; return n > 0 && n < P.feld.length && P.feld[n] === 0 && !P.tore.some((g) => g.c === n) && !P.tueren.some((g) => g.c === n || g.q === n) && n !== P.start && n !== P.ziel && !P.kisten.includes(n) ? n : c; }, Q = P.mit({ tore: P.tore.map((g) => { const p = klemm(g.p + Math.floor(r() * 3) - 1, 3, 12); return { c: g.c, p, o: Math.min(g.o, p - 1), f: Math.floor(r() * p) }; }), kisten: P.kisten.map(nah), faehren: P.faehren.map((f) => ({ ...f, d: klemm(f.d + Math.floor(r() * 2), 1, 4) })), start: nah(P.start) }); if (new Set(Q.kisten).size !== Q.kisten.length || Q.kisten.includes(Q.start)) continue; Q.familie = P.familie; if (loesbar(Q, 60000)) return Q; } return P; }

/** Eine Zeile oder Spalte weniger, wenn dort nichts Nötiges steht. @returns {Plan|null} */
export function ohneStreifen(P, zeile, n) {
  const { b, h } = P, B = zeile ? b : b - 1, Hh = zeile ? h - 1 : h, weg = (c) => (zeile ? ((c / b) | 0) === n : c % b === n), um = (c) => { const x = c % b, z = (c / b) | 0; return zeile ? (z - (z > n ? 1 : 0)) * b + x : z * B + x - (x > n ? 1 : 0); }; if (B < 4 || Hh < 5) return null; for (const c of [P.start, P.ziel, ...P.kisten, ...P.tueren.flatMap((g) => [g.c, g.q]), ...P.tore.map((g) => g.c), ...P.glocken, ...P.faehren.flatMap((f) => f.L)]) if (weg(c)) return null;
  const feld = new Uint8Array(B * Hh); for (let c = 0; c < P.feld.length; c++) if (!weg(c)) feld[um(c)] = P.feld[c]; const Q = new Plan({ b: B, h: Hh, feld, start: um(P.start), ziel: um(P.ziel), dauer: Math.max(16, P.dauer - 2), tore: P.tore.map((g) => ({ ...g, c: um(g.c) })), tueren: P.tueren.map((g) => ({ ...g, c: um(g.c), q: um(g.q) })), kisten: P.kisten.map(um), faehren: P.faehren.map((f) => ({ ...f, L: f.L.map(um) })), strom: P.strom.filter((g) => !weg(g.c)).map((g) => ({ ...g, c: um(g.c) })), glocken: P.glocken.map(um), gesetz: P.gesetz }); Q.familie = P.familie; return Q;
}
/** Zieht das Ziel bis hinter das letzte Hindernis heran und nimmt Zeilen und Spalten weg, solange die alte Fassung daran scheitert. soll: so viele Streifen höchstens */
export function schrumpfe(P, U, r, K, g, soll) {
  let Q = P, n = 0; const letzte = Math.max(...P.tueren.map((d) => d.c), ...P.tore.map((d) => d.c), 0), z = P.mit({ ziel: letzte + P.b }); if (letzte && P.feld[letzte + P.b] === 0 && z.ziel !== P.start && loesbar(z, 60000)) { z.familie = P.familie; Q = z; }
  for (let v = 0; v < 60 && n < soll && K.rest > 0; v++) { const zeile = r() < 0.6, i = 1 + Math.floor(r() * ((zeile ? Q.h : Q.b) - 2)), X = ohneStreifen(Q, zeile, i); if (!X || !loesbar(X, 60000)) continue; K.nimm(64, 'kopien'); let faellt = true; for (let k = 0; k < 2 && faellt; k++) if (versuch(X, U, 1 + Math.floor(r() * 1e9), K, g).geloest) faellt = false; if (faellt) { Q = X; n++; } } return Q;
}

const WORT = { de: ['dem Weg zum Ziel', 'der Strecke zwischen Kisten und freien Platten', 'dem Abstand zur nächsten Kiste', 'dem Weg zum nächsten Schlüssel oder Schalter', 'dem Takt des nächsten Tors', 'der Spalte', 'der Zeile', 'der Uhrzeit', 'der Zahl verschobener Kisten', 'der Zahl offener Tore'], en: ['the way to the goal', 'the distance between crates and free plates', 'the distance to the nearest crate', 'the way to the next key or switch', 'the beat of the nearest gate', 'the column', 'the row', 'the time', 'the number of moved crates', 'the number of open gates'] };
/** Eine Fassung in Worten. GENESIS kennt nur die Nummern; übersetzt wird für den Menschen */
export function inWorten(U, l = 'de') { const L = []; for (const [i, n, z] of U.zug) L.push(l === 'de' ? `sucht gezielt nach kleinerem Wert von Nr. ${i} (${WORT.de[i]}), bis ${n} Lagen${z ? ', und achtet dabei auf die Zeit' : ''}` : `searches for a smaller value of no. ${i} (${WORT.en[i]}), up to ${n} positions${z ? ', minding the time' : ''}`); const a = U.teil.map((v, i) => (v && !(i === 0 && v === 2) ? i : -1)).filter((i) => i >= 0), b = U.zieh.map((v, i) => (v ? i : -1)).filter((i) => i >= 0); if (a.length) L.push(l === 'de' ? `unterscheidet Lagen auch nach ${a.map((i) => `Nr. ${i}`).join(', ')}` : `also tells positions apart by ${a.map((i) => `no. ${i}`).join(', ')}`); if (b.length) L.push(l === 'de' ? `wertet nach ${b.map((i) => `Nr. ${i}`).join(', ')}` : `values ${b.map((i) => `no. ${i}`).join(', ')}`); return L.length ? L : [l === 'de' ? 'Ausgangsfassung' : 'starting version']; }

export class Versuche {
  constructor(app) { this.app = app; this.M = new Map(); this.W = null; this.ms = 0; }
  get netz() { return this.app.infinity.netz; }
  /** Die Reihe einer Welt: gemerkt oder neu */
  reihe(W) {
    let v = this.M.get(W.i); if (v) return v; const a = W.akte; if (a.probe !== 'raetsel') return null; const P = W.P, r = merkwuerfel(a.saat * 7 + 3), start = pruefeFassung(a.alt || GRUND), A = [P]; const n = W.ebene === 1 ? 6 : 5; if (Array.isArray(a.geschwister)) for (const q of a.geschwister) { const Q = entpacke(q); if (Q) { Q.familie = 'g'; A.push(Q); } } while (A.length < n) A.push(abwandeln(P, r)); a.geschwister = A.slice(1).map(packe);
    const R = new SichtReihe(A, a.saat, a.konto.voll, { art: 'tief', tiefe: [5, 4, 2][W.ebene - 1] || 1, k: 8, sieb: 2, prf: 3, neu: 0.7, teil: 0.92, g: a.g || 900, wachs: 1.6, start }); if (a.lauf && !R.lies(a.lauf)) a.lauf = null; for (const q of a.gaben || []) this._gabe(R, q); v = { W, R, fertig: false, gemeldet: a.gemeldet || '' }; this.M.set(W.i, v); return v;
  }
  /** Was eine Tochter schickt: ein fertiger Fund kommt als Kandidat auf die Tafel, eine Frage verschiebt nur, wo gesucht wird */
  _gabe(R, q) { if (q.art === 'fund') { const U = pruefeFassung(q.U), e = R.buch(U); if (!e.n) { e.kl += 2; e.kn += 2; } } else if (q.art === 'frage' && Array.isArray(q.V) && q.V.length === STELLEN) { const V = q.V.map((x) => klemm(Number(x) || 0, 0.05, 8)); R.V = R.V ? R.V.map((x, i) => Math.sqrt(x * V[i])) : V; } }
  betritt(W) { this.W = W; this._t = 0; const v = this.reihe(W); if (v) v.R.sicht.length = 0; }
  verlasse(W) { const v = this.M.get(W.i); if (v) this._notiere(v); if (this.W === W) this.W = null; }
  _notiere(v) { const a = v.W.akte; a.lauf = v.R.zustand(); a.konto.rest = Math.max(0, Math.round(v.R.K.rest)); a.gemeldet = v.gemeldet; this.netz.sichere(); }

  /** Rechnet in kleinen Portionen, nur für die Welt, in der man steht; ihre Töchter schlafen, bis man sie betritt oder sie gebraucht werden */
  frame(dt) {
    const W = this.W; if (!W) return; const v = this.reihe(W); if (!v) return; const H = this.app.infinity.hof; if ((this._t = (this._t || 0) - dt) > 0) return; this._t = 0.22;
    // Erst zeigen, dann weiterrechnen: Was gerechnet ist, läuft auch wirklich durch den Hof
    if (!v.fertig && !this.halt && v.R.sicht.filter((q) => q.i === 0).length < 5) { const t0 = performance.now(), k0 = v.R.K.rest; let n = 0; while (performance.now() - t0 < 2.5 && n++ < 2 && !v.fertig) v.fertig = v.R.weiter(); this.ms = performance.now() - t0; if (!this.netz.verbucht(k0 - v.R.K.rest)) v.fertig = true; if (v.fertig) this._notiere(v); this._melde(v); }
    let s = v.R.sicht.shift(); while (s && s.i !== 0) s = v.R.sicht.shift(); if (s) H.zeige(W.P, s.L, s.neu ? 'neu' : 'kontrolle', s.gut);
    if ((this._nT = (this._nT || 0) + 1) > 40) { this._nT = 0; this._notiere(v); }
  }
  /** Hat diese Welt etwas gefunden, das besser ist als die Fassung, mit der sie anfing? Dann geht eine Nachricht an die Mutter */
  _melde(v) {
    const R = v.R, n = name(R.U); if (n === name(R.alt) || n === v.gemeldet) return; v.gemeldet = n; if (!this.netz.nachricht()) return; const W = v.W, E = this.netz.get(W.eltern), nr = R.log.filter((x) => x.was === 'Frage').slice(-1)[0], gabe = { art: W.akte.schickt || 'fund', U: zahlen(R.U), V: R.V, von: W.i, kosten: Math.round(R.K.voll - R.K.rest), kontrolle: nr?.kontrolle ?? null, sieger: nr?.sieger ?? null, t: Date.now() };
    if (E) { (E.akte.gaben ||= []).push(gabe); if (E.akte.gaben.length > 8) E.akte.gaben.shift(); const m = this.M.get(E.i); if (m) this._gabe(m.R, gabe); this.netz.sichere(); } else this.app.infinity.funde?.vorschlag(W, gabe); bus.emit('welten:fund', { W, gabe });
  }

  /** Eine Ebene tiefer: Was gerade nicht gelingt, wird ausgeschnitten und bekommt eine eigene Welt. @returns {Promise<object|null>} */
  async kind(W) {
    const da = this.netz.kinder(W.i)[0]; if (da) return da; if (W.akte.probe === 'hof') return null; if (W.akte.probe === 'faehre') { if (W.ebene > 1) return null; const de = getLanguage() === 'de'; return this.netz.neu({ eltern: W.i, plan: this.app.infinity.taktplan(2), name: null, herkunft: 'GENESIS', frage: de ? 'Gibt es einen Abstand, nach dem es sich wiederholt?' : 'Is there a distance after which it repeats?', gesetz: de ? 'Keine Tore, keine Namen, nur Reihen. Eine kommt aus dem Licht, eine aus dem Ton.' : 'No gates, no names, only rows. One comes from light, one from sound.', probe: 'faehre', konto: 60000, saat: W.akte.saat * 3 + 1 }); }
    if (W.akte.probe === 'kerbe') { if (W.ebene > 1) return null; const { bahnplan } = await import('./kerbwelt.js'), de = getLanguage() === 'de', N = this.netz.neu({ eltern: W.i, plan: bahnplan(2), name: null, herkunft: 'GENESIS', frage: de ? 'Was ändert sich, wenn nur die Farbe fehlt – und was, wenn nur die Höhe fehlt?' : 'What changes when only the colour is missing – and what when only the height is?', gesetz: de ? 'Zwei eigene Gesetze: links gibt es keine Farbe, rechts keine Höhe.' : 'Two laws of its own: no colour on the left, no height on the right.', probe: 'kerbe', konto: 5000, saat: W.akte.saat * 3 + 1 }); return N; } const v = this.reihe(W); if (!v) return this.netz.neu({ eltern: W.i, plan: W.P, name: null, frage: '', probe: W.akte.probe }); const R = v.R, r = merkwuerfel(W.akte.saat * 13 + 5), offen = R.offen(), Q0 = R.A[offen.length ? offen[0] : 0], K = { rest: 40000, nimm(n) { this.rest -= n; }, welten: 0 }; let Q = null, g = '', D = [];
    if (Q0.kisten.length || Q0.tueren.length + Q0.tore.length < 3) { Q = schrumpfe(Q0, R.alt, r, K, (W.akte.g || 900) * 0.8, W.ebene === 1 ? 5 : 12); g = W.ebene === 1 ? 'Das Ziel liegt gleich hinter der Tür, leere Reihen fehlen. Farben und Namen auch.' : 'Alles weggenommen, was den Fehler nicht trägt.'; } else if (W.ebene === 1) { for (let i = 0; i < 12; i++) { const q = ausschnitt(Q0, r, K); if (q !== Q0 && loesbar(q, 60000)) { Q = q; break; } } g = 'Nur ein Raum und eine Wand der Aufgabe. Farben und Namen fehlen.'; } if (!Q) { Q = kleinster(Q0, R.alt, r, K, (W.akte.g || 900) * 0.5, D); g = 'Alles weggenommen, was den Fehler nicht trägt.'; } this.netz.verbucht(40000 - K.rest);
    const N = this.netz.neu({ eltern: W.i, plan: Q, name: null, herkunft: 'GENESIS', frage: W.ebene === 1 ? 'Reicht dieser Ausschnitt, um den Unterschied zu sehen?' : 'Was bleibt übrig, wenn alles andere fehlt?', gesetz: g, probe: 'raetsel', konto: klemm(W.akte.konto.voll * 0.6, 4000, HUELLE.jeWelt), saat: W.akte.saat * 3 + 1 }); if (!N) return null; N.akte.alt = W.akte.alt || null; N.akte.g = Math.round((W.akte.g || 900) * 0.6); N.akte.schickt = W.ebene === 1 ? 'frage' : 'fund'; N.akte.weg = D; this.netz.sichere(); return N;
  }

  /** Die Tafel im Hof */
  tafel(W) {
    const l = getLanguage() === 'de' ? 'de' : 'en', v = this.reihe(W), a = W.akte, w = this.netz.weg0(W.i).map((q) => q.n[l]).join(' › '), Z = [{ t: `${l === 'de' ? 'Ebene' : 'Level'} ${W.ebene} · ${W.n[l]}`, g: 44, b: 1, f: '#ffd79a' }, { t: a.frage, g: 38 }]; if (a.gesetz) Z.push({ t: a.gesetz, g: 28, f: '#a9c6c4' }); if (!v) { const B = this.app.infinity.hof.bahnen; if (B) { Z.push(...B.tafel(), { t: l === 'de' ? `Vorrat ${Math.round((100 * a.konto.rest) / a.konto.voll)} %` : `Budget ${Math.round((100 * a.konto.rest) / a.konto.voll)} %`, g: 25 }); } Z.push({ t: `${l === 'de' ? 'Rückweg: ' : 'Way back: '}${w}`, g: 25, f: '#8fa9a6' }); return Z; } const R = v.R, al = R.buch(R.alt), ne = [...R.T.values()].filter((e) => e !== al).reduce((s, e) => [s[0] + e.p, s[1] + e.n], [0, 0]); Z.push({ t: l === 'de' ? `Blau, alte Fassung: ${al.p} von ${al.n} gelöst` : `Blue, old version: ${al.p} of ${al.n} solved`, g: 32, f: '#9cc4ff' }, { t: l === 'de' ? `Gold, veränderte: ${ne[0]} von ${ne[1]} gelöst` : `Gold, changed: ${ne[0]} of ${ne[1]} solved`, g: 32, f: '#ffd27a' }, { t: l === 'de' ? `Vorrat ${Math.round((100 * R.K.rest) / R.K.voll)} % · ${R.K.welten} Kopien` : `Budget ${Math.round((100 * R.K.rest) / R.K.voll)} % · ${R.K.welten} copies`, g: 28 }); if (name(R.U) !== name(R.alt)) Z.push({ t: `${l === 'de' ? 'Gefunden: ' : 'Found: '}${inWorten(R.U, l)[0]}`, g: 29, f: '#c9f0b4' }); else if (v.fertig) Z.push({ t: l === 'de' ? 'Vorrat verbraucht, nichts Besseres gefunden.' : 'Budget spent, nothing better found.', g: 29, f: '#e8b0a0' }); Z.push({ t: `${l === 'de' ? 'Rückweg: ' : 'Way back: '}${w}`, g: 25, f: '#8fa9a6' }); return Z;
  }
  /** Alles zum Nachlesen, auch was verworfen wurde */
  buch(W) { const v = this.reihe(W); if (!v) return null; const R = v.R; return { W, U: R.U, alt: R.alt, konto: { voll: R.K.voll, rest: Math.max(0, R.K.rest), welten: R.K.welten, post: R.K.post }, zahl: R.zahl, log: R.log, gaben: W.akte.gaben || [], fassungen: [...R.T.values()].filter((e) => e.n > 0).sort((a, b) => R.guete(b) - R.guete(a)).slice(0, 8), geloest: R.L.filter(Boolean).length, von: R.A.length }; }
  lies(W) { bus.emit('welten:buch', { W, buch: this.buch(W), zeilen: this.tafel(W).slice(1) }); }
}
void Regal; void Plan;
