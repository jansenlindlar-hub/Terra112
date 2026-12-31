// Die Gedankenexperiment-Kammer. Sie nimmt versuchsweise eine einfachere Welt an, rechnet dort weiter und kehrt mit einer Vorhersage zurück. Was dabei herauskommt, heißt TOY_HYPOTHESIS, bis unveränderte Fälle es bestätigt haben.
// Vereinfachungen sind kurze Rechenregeln für Ereignisse, die in jeder Lage gelten sollen. Vier Arten, wie im Auftrag:
//   A ausblenden   neutral(x)       x ändert nichts
//   B Extreme      deckel(x, c)     nach c-mal x ändert ein weiteres x nichts mehr · runde(x, m)  m-mal x ist wie keinmal
//   C Zeit         tausch(a, x)     erst a, dann x ist wie erst x, dann a
//   D Gegenwelt    loescht(a, x)    x macht ein vorheriges a ungeschehen · sperrt(a, x)  nach a bleibt x wirkungslos · wie(a, x)  tauscht man x gegen a, ändert sich nichts
// Keine dieser Regeln wird vorausgesetzt. Sie wird erst benutzt, wenn der echt bekannte Teil sie stützt und nichts ihr widerspricht; widerlegt bleibt widerlegt.
import { ECHT, OFFEN } from './erinnerer.js';
export const ARTEN = ['neutral', 'deckel', 'runde', 'tausch', 'loescht', 'sperrt', 'wie'];
/** Wie oft war eine so gut gestützte Vermutung richtig? Schlüssel: Art|echte Stützen (bis 3)|belanglose Stützen (bis 3) → [richtig, geprüft]. Aus eigenen Übungsaufgaben gelernt (tools/kern9/lernbuch.mjs) */
export const LEER_L = () => ({});
export class Kammer {
  /** lernbuch: gelernte Verlässlichkeit · schwelle: ab dieser geschätzten Trefferquote lohnt eine Vermutung · fest: ohne Lernbuch, mit fester Mindestzahl an Stützen · nur: erlaubte Arten · zufall: Gegenprobe, wählt unter den zulässigen Regeln blind */
  constructor({ lernbuch = null, schwelle = 0.6, fest = 1, nur = ARTEN, genug = 2, zufall = 0, gedacht = false, uebt = null } = {}) { Object.assign(this, { lernbuch, schwelle, fest, nur: new Set(nur), genug, zufall, gedacht, uebt }); this.tot = new Map(); this.zahl = { vermutet: 0, widerlegt: 0, arten: {} }; this.notiz = []; }
  verbinde(e) { this.e = e; }
  /** Übungsbetrieb: Sie sagt voraus und fragt trotzdem nach. So lernt sie aus eigener Erfahrung, wie verlässlich welche Art von Vermutung ist */
  gesehen(z, x, t, neu) { if (!this.uebt || !this.sagte) return; for (const o of this.sagte) { const gut = o.t === -2 ? neu : o.t === t, n = o.t === -2 ? 'tausch neu' : o.regel[0]; for (const s of [n, `${n}|${Math.min(3, o.s[0])}|${Math.min(3, o.s[1])}`]) { const q = (this.uebt[s] ||= [0, 0]); q[0] += +gut; q[1]++; } } const b = this.sagte.b; if (b) { const q = (this.uebt[b.lage] ||= [0, 0]); q[0] += +(b.t === t); q[1]++; } this.sagte = null; }
  widerlegt(grund, z, x, q) { this.zahl.widerlegt++; if (grund && grund.regel) { const a = (this.zahl.arten[grund.regel[0]] ||= [0, 0]); a[1]++; this.tot.set(grund.regel.join(), { z, x, q }); } }
  /** Wie gut stützt der echt bekannte Teil diese Regel? [wirkliche Stützen, belanglose Stützen] oder null, wenn ein Gegenfall da ist */
  stuetzen(R) {
    const key = R.join(); if (this.tot.has(key)) return null; const { Z, konto } = this.e, [art, a, x] = R; let echt = 0, leer = 0; const E = (z, s) => (Z[z].A[s] === ECHT ? Z[z].D[s] : -1);
    for (let p = 0; p < Z.length && echt < this.genug; p++) { konto.zahle(2, 'kammer'); let l = -1, r = -1, trivial = false;
      if (art === 'neutral') { l = E(p, a); r = p; } else if (art === 'wie') { l = E(p, a); r = E(p, x); trivial = l === p; } else if (art === 'tausch') { const pa = E(p, a), px = E(p, x); if (pa < 0 || px < 0) continue; konto.zahle(2, 'kammer'); l = E(pa, x); r = E(px, a); trivial = pa === p || px === p; } else if (art === 'loescht') { const pa = E(p, a); if (pa < 0) continue; konto.zahle(2, 'kammer'); l = E(pa, x); r = E(p, x); trivial = pa === p; } else if (art === 'sperrt') { const pa = E(p, a); if (pa < 0) continue; konto.zahle(1, 'kammer'); l = E(pa, x); r = pa; trivial = pa === p; }
      else { let s = p, i = 0; const m = x, L = [p]; for (; i < m + (art === 'deckel' ? 1 : 0); i++) { s = E(s, a); if (s < 0) break; L.push(s); } konto.zahle(i, 'kammer'); if (s < 0) continue; if (art === 'deckel') { l = L[m + 1]; r = L[m]; trivial = m > 0 && L[m - 1] === L[m]; } else { l = L[m]; r = p; trivial = L[1] === p; if (trivial) continue; } }
      if (l < 0 || r < 0) continue; if (l !== r) { this.tot.set(key, { p }); return null; } if (trivial) leer++; else echt++; }
    return [echt, leer];
  }
  schaetzung(art, s) { const e = Math.min(3, s[0]), l = Math.min(3, s[1]); if (!this.lernbuch) return s[0] >= this.fest || (s[0] + s[1] >= 3 && s[0] > 0) ? 1 : 0; const q = this.lernbuch[`${art}|${e}|${l}`] || [0, 0], g = this.lernbuch[art] || [1, 2]; const g0 = (g[0] + 1) / (g[1] + 2); return (q[0] + 3 * g0) / (q[1] + 3); }
  /** Alle Vorhersagen für das Ziel eines offenen Übergangs, mit der Regel, die sie begründet */
  vorhersagen(z, x) {
    const { Z, konto } = this.e, O = [], q = Z[z], dazu = (R, t) => { if (t === undefined || t === -1 || !this.nur.has(R[0])) return; const s = this.stuetzen(R); if (!s) return; const p = this.uebt && !this.lernbuch ? 1 : this.schaetzung(t === -2 ? 'tausch neu' : R[0], s); if (p > 0) O.push({ t, p, regel: R, s }); }; konto.zahle(2, 'kammer'); dazu(['neutral', x], z); for (let y = 0; y < this.e.k; y++) if (y !== x && q.A[y] !== OFFEN) dazu(['wie', y, x], q.D[y]); const v = q.von; if (!v) return O; const [p, a] = v, P = Z[p], px = P.A[x] !== OFFEN ? P.D[x] : -1;
    if (a !== x) { if (px >= 0) dazu(['loescht', a, x], px); dazu(['sperrt', a, x], z); if (px >= 0) { if (Z[px].A[a] !== OFFEN) dazu(['tausch', a, x], Z[px].D[a]); else if (this.gedacht && px !== p) dazu(['tausch', a, x], -2); /* beide Wege führen in dieselbe, noch nie gesehene Lage: ein Zustand, den es vorerst nur in Gedanken gibt */ } } else { let c = 1, s = p; const L = [z, p]; while (Z[s].von && Z[s].von[1] === x) { s = Z[s].von[0]; L.push(s); c++; } konto.zahle(c, 'kammer'); dazu(['deckel', x, c], z); for (let m = 2; m <= c + 1; m++) dazu(['runde', x, m], L[m - 1]); }
    return O;
  }
  /** Mehrere Regeln für denselben Übergang: Sagen sie dasselbe, stützen sie sich; sagen sie Verschiedenes, ist mindestens eine falsch */
  buendeln(O) { const T = new Map(); for (const o of O) { const q = T.get(o.t); if (!q) T.set(o.t, { ...o, n: 1 }); else { q.n++; if (o.p > q.p) Object.assign(q, o); } } const L = [...T.values()].sort((a, b) => b.p - a.p), b = L[0]; b.lage = `S|${Math.min(9, Math.floor(b.p * 10))}|${Math.min(3, b.n)}|${L[1] ? Math.min(9, Math.floor(L[1].p * 10)) : '-'}`; const q = this.lernbuch?.[b.lage]; if (q) b.p = (q[0] + 4 * b.p) / (q[1] + 4); return [b, L]; }
  vermute(z, x) {
    const O = this.vorhersagen(z, x); if (this.uebt) { this.sagte = O; if (this.lernbuch && O.length) this.sagte.b = this.buendeln(O)[0]; return null; } if (!O.length) return null; this.e.konto.zahle(O.length, 'kammer'); let [b, L] = this.buendeln(O); if (this.zufall) { this.zufall = (Math.imul(this.zufall, 1103515245) + 12345) & 0x7fffffff; b = { ...L[(this.zufall >> 8) % L.length], p: 1 }; }
    if (b.p < this.schwelle) return null; this.zahl.vermutet++; (this.zahl.arten[b.regel[0]] ||= [0, 0])[0]++; return { t: b.t, grund: { regel: b.regel, p: b.p, s: b.s, etikett: 'TOY_HYPOTHESIS' } };
  }
}
/** Eine Rechenregel in Worten */
export const inWorten9 = ([art, a, x], n = (i) => `Zeichen ${i}`) => ({ neutral: () => `${n(a)} ändert nichts`, deckel: () => (x === 1 ? `mehrmals ${n(a)} hintereinander wirkt wie einmal` : `nach ${x}-mal ${n(a)} ändert ein weiteres nichts mehr`), runde: () => `${x}-mal ${n(a)} wirkt wie keinmal`, tausch: () => `ob erst ${n(a)} oder erst ${n(x)} kommt, ist gleich`, loescht: () => `${n(x)} macht ein vorheriges ${n(a)} ungeschehen`, sperrt: () => `nach ${n(a)} bleibt ${n(x)} wirkungslos`, wie: () => `${n(x)} wirkt genau wie ${n(a)}`, vorwissen: () => 'so war es bei einer früheren Aufgabe' })[art]();
