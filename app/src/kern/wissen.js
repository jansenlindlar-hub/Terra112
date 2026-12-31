// Was von gelösten Geräten bleibt: Begriffe, nicht Lösungen.
//
// Ein BEGRIFF ist ein Merker, der sich schon einmal bewährt hat: „wie lange schon“, „das Größte bisher“, „das vorige“. Zahlen darin werden zu offenen Stellen, damit er
// auch dort passt, wo die Schwelle eine andere ist. Er zählt nach verschiedenen Quellen; zehnmal dasselbe Gerät ist ein Beleg. In einer neuen Untersuchung laufen die Begriffe
// zuerst mit, danach kommt alles andere. Außerdem merkt sie sich, welche Rechenschritte überhaupt vorkommen; seltene werden teurer.
//
// Die Reihenfolge, in der gelernt wurde, darf keine Rolle spielen: Alles hier ist nach Belegen und Inhalt geordnet, nie nach dem Zeitpunkt.

import { schluessel, summe53 } from './sprache.js';
import { SCHRITTE, funktion, preis } from './merkwerk.js';
import { HELFER } from './merksuche.js';

const SILBEN = ['ba', 'da', 'fa', 'ga', 'ka', 'la', 'ma', 'na', 'ra', 'sa', 'ta', 'wa', 'be', 'de', 'fe', 'ge', 'ke', 'le', 'me', 'ne', 're', 'se', 'te', 'we', 'bi', 'di', 'fi', 'gi', 'ki', 'li', 'mi', 'ni', 'ri', 'si', 'ti', 'wi', 'bo', 'do', 'fo', 'go', 'ko', 'lo', 'mo', 'no', 'ro', 'so', 'to', 'wo', 'bu', 'du', 'fu', 'gu', 'ku', 'lu', 'mu', 'nu', 'ru', 'su', 'tu', 'wu'];
/** Der Name entsteht aus dem Inhalt: Dieselbe Erfindung heißt überall gleich */
export function taufe(text) { let h = 7; for (const c of text) h = (Math.imul(h, 131) + c.charCodeAt(0)) >>> 0; const n = SILBEN[h % 60] + SILBEN[Math.floor(h / 60) % 60] + SILBEN[Math.floor(h / 3600) % 60]; return n[0].toUpperCase() + n.slice(1); }

/** Aus der Regel eines Merkers wird ein Begriff: x0 der eigene Wert, x1 … das Ereignis, x(ke+1) eine weitere Größe, x(ke+2) eine offene Zahl. null: passt nicht in diese Form */
export function begriff(M, j) {
  const ke = M.ke, m = M.merker[j]; let andere = null, zahl = null, gut = true; const g = (t) => { if (Array.isArray(t)) return [t[0], ...t.slice(1).map(g)]; if (typeof t === 'number') { if (t === 0 || t === 1 || t === 2) return t; if (zahl !== null && zahl !== t) gut = false; zahl = t; return `x${ke + 2}`; } const i = Number(t.slice(1)); if (i < ke) return `x${i + 1}`; if (i === ke + 1 + j) return 'x0'; if (andere !== null && andere !== i) gut = false; andere = i; return `x${ke + 1}`; }; const r = g(m.g); if (!gut || typeof r === 'number') return null;
  return { ke, s: m.s, g: r, weiter: andere !== null, liest: andere === null ? null : andere === ke ? 'anzeige' : andere - ke - 1, loch: zahl !== null, eigen: JSON.stringify(r).includes('"x0"') };
}
const kennung = (b) => summe53(`${b.ke}|${b.s}|${schluessel(b.g)}`).slice(0, 8);

export class Wissen {
  constructor(z = null) { this.B = new Map(); this.S = {}; this.K = {}; this.quellen = 0; if (z) { for (const b of z.B) this.B.set(b.id, JSON.parse(JSON.stringify(b))); this.S = { ...z.S }; this.K = JSON.parse(JSON.stringify(z.K || {})); this.quellen = z.quellen; } }
  /** Ein gelöstes Gerät. quelle: woher; dieselbe zählt nur einmal. @returns neu entstandene Begriffe */
  lerne(M, quelle) {
    const neu = []; this.quellen++; const zaehle = (t) => { if (Array.isArray(t)) { this.S[t[0]] = (this.S[t[0]] || 0) + 1; t.slice(1).forEach(zaehle); } }; zaehle(M.aus); M.merker.forEach((m) => zaehle(m.g));
    M.merker.forEach((m, j) => { const b = begriff(M, j); if (!b) return; folgen(b.g, b.ke, (wo, was) => { const k = (this.K[wo] ||= {}); k[was] = (k[was] || 0) + 1; }); const id = kennung(b); let e = this.B.get(id); if (!e) { e = { ...b, id, name: taufe(id), Q: [], gelesen: 0 }; delete e.liest; this.B.set(id, e); neu.push(e); } if (!e.Q.includes(quelle)) { e.Q.push(quelle); e.Q.sort(); } if (b.weiter && b.liest !== 'anzeige' && b.liest !== null) { const h = begriff(M, b.liest); if (h) { const k = this.B.get(kennung(h)); if (k) k.gelesen++; else m._helfer = kennung(h); } } }); return neu;
  }
  /** Was die Suche davon bekommt. Geordnet nach Belegen, dann nach Größe, dann nach Inhalt */
  fuerSuche(ke, { hoechst = 40, begriffe = 1, preise = 1, vorliebe = 1, glatt = 0.5 } = {}) {
    const L = [...this.B.values()].filter((b) => b.ke === ke || (b.ke === 1 && ke === 2)).flatMap((b) => (b.ke === ke ? [b] : [0, 1].map((c) => aufZwei(b, c)))).sort((a, b) => b.Q.length - a.Q.length || preis(a.g) - preis(b.g) || (schluessel(a.g) < schluessel(b.g) ? -1 : 1)).slice(0, hoechst).map((b, i) => ({ s: b.s, g: b.g, f: funktion(b.g), c: Math.max(1, preis(b.g)), rang: i, weiter: b.weiter, eigen: b.eigen, loch: b.loch, gelesen: b.gelesen, name: b.name }));
    const n = Math.max(1, ...Object.values(this.S)), P = preise && this.quellen >= 12 ? Object.fromEntries(SCHRITTE.map((o) => [o, (this.S[o] || 0) < 0.02 * n ? 2 : 1])) : null, H = L.filter((b) => b.gelesen && !b.weiter && !b.loch).sort((a, b) => b.gelesen - a.gelesen).slice(0, 4); return { kosten: (M) => this.kosten(M), bekannt: begriffe ? L : [], preise: P, vorliebe: vorliebe && this.quellen >= 12 ? this.vorliebe(ke, glatt) : null, helfer: H.length >= 2 ? [...H, ...HELFER.filter((h) => !H.some((q) => schluessel(q.g) === schluessel(h.g)))].slice(0, 5) : HELFER };
  }
  /**
   * Wie sehr sieht eine Merkregel nach denen aus, die sich bisher bewährt haben? Gezählt wurde, was auf was folgt: welcher Schritt in welchem steckt und an welcher Stelle. Der
   * Rang ist die Summe der logarithmierten Anteile; was nie vorkam, bleibt möglich, kommt aber später dran. Damit ordnet sie den ganzen Vorrat um
   */
  vorliebe(ke, glatt = 0.5) { const K = this.K, N = Object.fromEntries(Object.entries(K).map(([w, k]) => [w, Object.values(k).reduce((a, b) => a + b, 0)])), key = this.kennung(), f = (t) => { let s = 0; folgen(t, ke, (wo, was) => { s += Math.log(((K[wo]?.[was] || 0) + glatt) / ((N[wo] || 0) + glatt * ARTEN)); }); return s; }; f.key = `${key}|${ke}|${glatt}`; return f; }
  /** Was ein Merkwerk kostet, wenn man diese Begriffe schon hat: Ein bekannter Merker ist ein einziges Wort, dazu seine offene Zahl. So wird das Vertraute geglaubt, solange nichts dagegen spricht */
  kosten(M) { let c = preis(M.aus); for (let j = 0; j < M.merker.length; j++) { const b = begriff(M, j), e = b && this.B.get(kennung(b)), voll = preis(M.merker[j].g) + 1; c += e && e.Q.length > 1 ? Math.min(voll, 2.5 + (b.loch ? 1.5 : 0) - Math.min(0.5, 0.05 * e.Q.length)) : voll; } return c; }
  /** Kennung des Bestands: unabhängig davon, in welcher Reihenfolge er entstand */
  kennung() { return summe53(JSON.stringify([[...this.B.values()].map((b) => [b.id, b.Q]).sort((a, b) => (a[0] < b[0] ? -1 : 1)), Object.entries(this.S).sort((a, b) => (a[0] < b[0] ? -1 : 1)), Object.entries(this.K).map(([w, k]) => [w, Object.entries(k).sort((a, b) => (a[0] < b[0] ? -1 : 1))]).sort((a, b) => (a[0] < b[0] ? -1 : 1))])); }
  zustand() { return { B: [...this.B.values()].sort((a, b) => (a.id < b.id ? -1 : 1)).map((b) => ({ ...b })), S: { ...this.S }, K: JSON.parse(JSON.stringify(this.K)), quellen: this.quellen }; }
}
/** Welcher Schritt steckt in welchem, an welcher Stelle? Ereignisse heißen alle gleich, die offene Zahl ebenso */
const ARTEN = 22, folgen = (t, ke, f, wo = 'oben') => { const was = Array.isArray(t) ? t[0] : typeof t === 'number' ? String(t) : ((i) => (i === 0 ? 'selbst' : i <= ke ? 'Ereignis' : i === ke + 1 ? 'andere' : 'Zahl'))(Number(t.slice(1))); f(wo, was); if (Array.isArray(t)) for (let i = 1; i < t.length; i++) folgen(t[i], ke, f, `${t[0]}${i}`); };
/** Ein Begriff über einem Ereignis aus einer Zahl, angewandt auf die erste oder zweite Zahl eines Paars */
const aufZwei = (b, c) => { const um = (t) => (Array.isArray(t) ? [t[0], ...t.slice(1).map(um)] : t === 'x1' ? `x${1 + c}` : t === 'x2' ? 'x3' : t === 'x3' ? 'x4' : t); return { ...b, ke: 2, g: um(b.g) }; };
