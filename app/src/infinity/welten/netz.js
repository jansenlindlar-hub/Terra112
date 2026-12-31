// Das Netz der Welten: Welche Welten in welchen stecken, was sie dürfen, was sie wissen, wie man wieder herauskommt.
//
//   Akte        Jede Welt ist eine Zeile: Eltern, Herkunft (gebaut · von Bewohnern zusammengesetzt · von GENESIS erfunden), Plan, Gesetze, Frage, Konto, Stand. Der Ort selbst
//               entsteht beim Betreten neu daraus und immer gleich (hofbau.js). So kostet eine schlafende Welt nur ihre Zeile
//   Hülle       Ein Vormund außerhalb der Welten begrenzt Anzahl, Tiefe, Schritte, Nachrichten und Platz. Er lässt sich von keiner Welt aus ändern
//   Rückweg     Jede Akte kennt ihre Eltern bis zum Ursprung. Der Weg steht immer da und ist immer ganz

import { ZUG } from '../../features/genesis/schoepfung/welten_wissen.js';
import { Plan } from './raetsel.js';
import { lies, schreibe } from '../fach.js';

export const HUELLE = Object.freeze({ welten: 24, tiefe: 6, schritte: 4e6, jeWelt: 400000, nachrichten: 400, zeichen: 240000 });
const FACH = 'terra.infinity.welten', klemm = (x, a, b) => (x < a ? a : x > b ? b : x), T = (x, n = 160) => (typeof x === 'string' ? x.slice(0, n) : '');
const EBENEN = ['probe', 'kammer', 'grundstein', 'probe', 'kammer', 'grundstein'], STILE = ['hof', 'kammer', 'grund', 'hof', 'kammer', 'grund'];

/** Plan ↔ kurze Zeile */
export const packe = (P) => ({ b: P.b, h: P.h, f: Array.from(P.feld).join(''), s: P.start, z: P.ziel, d: P.dauer, tore: P.tore.map((g) => [g.c, g.p, g.o, g.f]), tueren: P.tueren.map((g) => [g.c, g.art, g.q]), kisten: [...P.kisten], faehren: P.faehren.map((f) => [f.L, f.d]), strom: P.strom.map((g) => [g.c, g.a, g.k]), glocken: [...P.glocken], gesetz: { ...P.gesetz } });
export function entpacke(j) {
  try { const b = j.b | 0, h = j.h | 0, n = b * h, c = (x) => Number.isInteger(x) && x >= 0 && x < n; if (b < 3 || h < 3 || b > 24 || h > 60 || typeof j.f !== 'string' || j.f.length !== n || !/^[0-2]+$/.test(j.f) || !c(j.s) || !c(j.z)) return null; const L = (x, k) => (Array.isArray(x) ? x.slice(0, k) : []); return new Plan({ b, h, feld: Uint8Array.from(j.f, (q) => q.charCodeAt(0) - 48), start: j.s, ziel: j.z, dauer: klemm(j.d | 0, 8, 400), tore: L(j.tore, 24).filter((g) => c(g[0])).map((g) => ({ c: g[0], p: klemm(g[1] | 0, 2, 40), o: klemm(g[2] | 0, 1, 39), f: klemm(g[3] | 0, 0, 40) })), tueren: L(j.tueren, 12).filter((g) => c(g[0]) && c(g[2]) && ['platte', 'schluessel', 'schalter'].includes(g[1])).map((g) => ({ c: g[0], art: g[1], q: g[2] })), kisten: L(j.kisten, 8).filter(c), faehren: L(j.faehren, 12).filter((f) => Array.isArray(f[0]) && f[0].length && f[0].every(c)).map((f) => ({ L: f[0].slice(0, 12), d: klemm(f[1] | 0, 1, 12) })), strom: L(j.strom, 160).filter((g) => c(g[0])).map((g) => ({ c: g[0], a: klemm(g[1] | 0, 1, 4), k: klemm(g[2] | 0, 1, 9) })), glocken: L(j.glocken, 8).filter(c), gesetz: Object.fromEntries(['toreAuf', 'tuerenAuf', 'wasserTraegt', 'stromRuht'].filter((k) => j.gesetz?.[k]).map((k) => [k, true])) }); } catch { return null; }
}

export class Weltennetz {
  constructor(app) { this.app = app; this.M = new Map(); this.nr = 1; this.schritte = 0; this.nachrichten = 0; this.abgelehnt = []; this._lies(); }
  get S() { return this.app.genesis?.spiel?.schoepf || null; }
  /** Die Welten der Schöpfung müssen sie finden können – auch gleich nach dem Start, wenn man in einer aufgehört hat */
  verbinde() { const W = this.S?.welten; if (W && W.eigene !== this) W.eigene = this; }
  get(i) { return this.M.get(i) || (i === 'w90000' ? this.app.infinity.dunkel?.welt() || null : null); }          // w90000: die Dunkelküste (dunkel.js)
  /** Eine neue Welt anlegen. Die Hülle entscheidet zuerst. @returns {object|null} */
  neu({ eltern, plan, name, frage = '', herkunft = 'gebaut', gesetz = '', probe = '', konto = 60000, saat = 1, fest = null, geschichte = '' }) {
    const E = this.M.get(eltern), ebene = E ? E.ebene + 1 : 1, nein = (warum) => { this.abgelehnt.push({ t: Date.now(), warum, eltern }); if (this.abgelehnt.length > 40) this.abgelehnt.shift(); return null; }; if (ebene > HUELLE.tiefe) return nein('zu tief'); if (this.M.size >= HUELLE.welten) return nein('zu viele Welten'); if (this.schritte >= HUELLE.schritte) return nein('Rechenvorrat aufgebraucht');
    const i = fest || `w9${String(1000 + this.nr++).slice(-4)}`; if (this.M.has(i)) return this.M.get(i); const W = this._welt({ i, ebene, eltern, plan: packe(plan), n: name, frage: T(frage), herkunft, gesetz: T(gesetz), probe, konto: { voll: klemm(konto, 1000, HUELLE.jeWelt), rest: klemm(konto, 1000, HUELLE.jeWelt) }, saat, geschichte: T(geschichte, 400), stand: null, da: 0 }); if (JSON.stringify([...this.M.values()].map((w) => w.akte)).length + JSON.stringify(W.akte).length > HUELLE.zeichen) return nein('kein Platz'); this.M.set(i, W); this.sichere(); return W;
  }
  /** Akte → Welt, wie sie die Schöpfung betritt (schoepfung/welten.js · hinein) */
  _welt(a) {
    const P = entpacke(a.plan); if (!P) return null; const k = klemm(a.ebene, 1, 6) - 1, H = this; return { i: a.i, a: [EBENEN[k]], s: 100 + a.saat, n: { de: a.n?.de || ZUG[EBENEN[k]].n[0], en: a.n?.en || ZUG[EBENEN[k]].n[1] }, d: [], neu: 0, b: 0, eigen: 1, an: { x: 0, z: 0, be: 0 }, akte: a, P, stil: STILE[k], get ebene() { return a.ebene; }, get eltern() { return a.eltern; }, bereite: (S, p) => H.app.infinity.hof.bereite(H.M.get(a.i), p), ankunft: () => H.app.infinity.hof.angekommen(H.M.get(a.i)) };
  }
  weg(i) { for (const W of [...this.M.values()]) if (W.eltern === i) this.weg(W.i); this.M.delete(i); try { localStorage.removeItem(`terra.infinity.dinge/${i}`); } catch { /* bleibt liegen */ } this.sichere(); }
  kinder(i) { return [...this.M.values()].filter((W) => W.eltern === i); }
  /** Vom Ursprung bis hierher: [{ i, n }] */
  weg0(i) { const L = []; for (let W = this.M.get(i), k = 0; W && k < 9; k++) { L.unshift({ i: W.i, n: W.n }); if (!this.M.has(W.eltern)) { L.unshift({ i: W.eltern, n: W.eltern === 'kerbe' ? { de: 'Kerbe der Muschel', en: 'Notch of the shell' } : W.eltern === 'w90000' ? { de: 'Dunkelküste', en: 'Dark Coast' } : { de: 'Kalkküste', en: 'Limestone Coast' } }); if (W.eltern === 'kerbe' || W.eltern === 'w90000') L.unshift({ i: 'w0', n: { de: 'Kalkküste', en: 'Limestone Coast' } }); break; } W = this.M.get(W.eltern); } return L; }
  /** Eine Nachricht zwischen Welten kostet und zählt. @returns {boolean} erlaubt */
  nachricht(n = 1) { if (this.nachrichten + n > HUELLE.nachrichten) return false; this.nachrichten += n; return true; }
  verbucht(s) { this.schritte += s; return this.schritte < HUELLE.schritte; }
  zustand() { return { v: 1, nr: this.nr, schritte: Math.round(this.schritte), nachrichten: this.nachrichten, L: [...this.M.values()].map((W) => W.akte) }; }
  sichere() { this.voll = !schreibe(FACH, this.zustand()); return !this.voll; }
  _lies() { const { j, woher } = lies(FACH, (q) => (q.v === 1 && Array.isArray(q.L) ? q : null)); this.woher = woher; if (!j) return; this.nr = klemm(j.nr | 0, 1, 1e6); this.schritte = klemm(Number(j.schritte) || 0, 0, HUELLE.schritte); this.nachrichten = klemm(j.nachrichten | 0, 0, HUELLE.nachrichten); for (const a of j.L.slice(0, HUELLE.welten)) { if (!a || !/^w9\d{4}$/.test(a.i || '') || !(a.ebene >= 1 && a.ebene <= HUELLE.tiefe)) continue; const v = klemm(Number(a.konto?.voll) || 1000, 1000, HUELLE.jeWelt); const W = this._welt({ ...a, eltern: T(a.eltern, 12), frage: T(a.frage), gesetz: T(a.gesetz), geschichte: T(a.geschichte, 400), herkunft: T(a.herkunft, 20), probe: T(a.probe, 20), konto: { voll: v, rest: klemm(Number(a.konto?.rest) || 0, 0, v) }, saat: a.saat | 0 }); if (W) this.M.set(a.i, W); } }
}
