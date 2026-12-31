// Was sich an der eigenen Art zu lernen ändern lässt, und das Buch, in dem jede je versuchte Änderung steht.
//
// Drei Dinge bleiben getrennt: was sie weiß (Verläufe, Erklärungen), wie sie untersucht (P: Versuchsmuster und Bewertung) und wie sie erklärt (L: wann sie Tafeln baut, Stücke anprobiert, weiterbaut, wie viel Mühe das
// kosten darf). Hier wird nur an P und L gedreht, immer an einer Stelle, immer in festen Grenzen. Prüfer, Aufgaben, Konto, Antwortschwelle und Notaus sind von hier aus nicht erreichbar.
//
//   Änderung  { art: 'L', L: { Name: Wert } } · { art: 'muster', M } · { art: 'ohne muster', M } · { art: 'wert', t } · { art: 'tu', wie } · { art: 'stueck', st } · { art: 'ohne stück', nr }

import { groesse as umfang } from '../sprache.js';
import { GRENZEN, MALE, ausdruckText, musterText } from '../drei/verfahren.js';
import { stromText } from './strom.js';

/** Jede Zahl der Lernart mit den Werten, die sie annehmen darf */
export const SPIEL = Object.freeze({ bau: [8, 12, 18, 26], bautakt: [8, 14, 24], bauab: [6, 12, 20], baumenge: [3e6, 6e6, 1.2e7, 2.4e7], strafe: [3, 6, 12, 24], umbau: [0, 40, 100, 200], genau: [0, 600, 1500], paesse: [6, 10, 20], takt: [3, 4, 6, 10], tafeln: [3, 6, 10], kinder: [0, 6, 12], weiterbau: [0, 2, 4], weiterab: [30, 50, 80], not: [0.1, 0.2, 0.35], dicht: [0.15, 0.3, 0.5], fest: [0.02, 0.03, 0.05], viele: [16, 24, 36], weite: [10, 11, 13], zellen: [0, 6], dazu: [-4, 0, 4], mild: [0.7, 1, 1.4], breit2: [0, 12], tafel: [5, 8, 14], erfahrung: [0, 1, 2, 4, 8] });
/** Ab Runde 6: Die Suche nach der kürzesten Zustandstafel darf gründlicher werden. In den Runden 1 bis 5 war der Spielraum zu eng (genau höchstens 1500), das war mein Fehler, nicht ihre Wahl. SPIEL selbst bleibt, wie es war: Sonst liefen die alten Runden anders ab */
export const SPIEL6 = Object.freeze({ ...SPIEL, genau: [0, 600, 1500, 5000, 30000], paesse: [6, 10, 20, 40], flink: [false, true], klettern: [0, 8], farben: [0, 1e6, 3e6, 1e7], farbtakt: [8, 16, 30] });
/** Was in Runde 6 zum ersten Mal zur Wahl steht, jedes für sich */
export const NEU6 = Object.freeze([{ art: 'L', L: { genau: 5000 } }, { art: 'L', L: { flink: true } }, { art: 'L', L: { klettern: 8 } }, { art: 'L', L: { farben: 3e6 } }]);
export const ROLLEN4 = ['F', 'Z', 'R', 'Y', 'X', 'Q', 'S', 'U'];
const zieh = (r, L) => L[Math.floor(r() * L.length)];
/** Ein Muster ist brauchbar, wenn es begrenzt ist und S oder U höchstens nach einem frischen Anfang stehen */
export function musterGut(M) { if (!Array.isArray(M) || M.length < 1 || M.length > GRENZEN.folge) return false; const su = M.findIndex((x) => x[0] === 'S' || x[0] === 'U'); if (su >= 0) return M.length === su + 1 && (su === 0 || (su === 1 && M[0][0] === 'F')); return M.every((x) => ROLLEN4.includes(x[0]) && MALE.includes(x[1]) && !((x[0] === 'F' || x[0] === 'Q') && x[1] !== 1)) && M.some((x) => x[0] !== 'F') && M.at(-1)[0] !== 'F' && !M.some((x, i) => i && x[0] === 'F' && M[i - 1][0] === 'F'); }
function neuesMuster(r, S) { for (let v = 0; v < 60; v++) { let M; if (r() < 0.45 && S.length) { M = zieh(r, S).map((x) => x.slice()); const i = Math.floor(r() * M.length), u = r(); if (u < 0.3 && M.length > 1) M.splice(i, 1); else if (u < 0.65) M.splice(Math.floor(r() * (M.length + 1)), 0, [zieh(r, ROLLEN4), 1]); else if (u < 0.85) M[i][0] = zieh(r, ROLLEN4); else M[i][1] = zieh(r, MALE); } else M = Array.from({ length: 1 + Math.floor(r() * 5) }, (_, i) => [i === 0 && r() < 0.5 ? 'F' : zieh(r, ROLLEN4), r() < 0.75 ? 1 : zieh(r, MALE)]); for (const x of M) if ('FQSU'.includes(x[0])) x[1] = 1; if (musterGut(M) && !S.some((s) => JSON.stringify(s) === JSON.stringify(M))) return M; } return null; }
/** Eine behutsame Änderung der Bewertung: ein Gewicht größer oder kleiner, oder ein weiteres Merkmal mit kleinem Gewicht dazu. Ein ganz anderer Ausdruck macht fast immer alles kaputt und verrauscht den Versuch */
export function neigeWert(t, r) {
  if (r() < 0.35 && Array.isArray(t) && t[0] === 'durch') { const x = `x${zieh(r, [5, 8, 9, 10, 11, 12, 14])}`; return ['durch', [r() < 0.8 ? 'plus' : 'minus', t[1], ['mal', x, zieh(r, [0.1, 0.25, 0.5, 1])]], t[2]]; } const W = []; const geh = (y, w) => { if (typeof y === 'number') W.push([w, 'zahl']); else if (typeof y === 'string') W.push([w, 'merkmal']); else y.slice(1).forEach((z, i) => geh(z, [...w, i + 1])); }; geh(t, []); if (!W.length) return t; const [w, art] = zieh(r, W), m = zieh(r, [0.5, 0.7, 1.5, 2]); const setz = (y, i) => { if (i === w.length) return art === 'zahl' ? Number((y * m).toPrecision(2)) : ['mal', y, m]; const z = y.slice(); z[w[i]] = setz(y[w[i]], i + 1); return z; }; return setz(t, 0);
}
export const schluesselA = (a) => (a.art === 'L' ? `L ${JSON.stringify(a.L)}` : a.art === 'stueck' ? `stueck ${JSON.stringify(a.st.x)}` : `${a.art} ${JSON.stringify(a.M ?? a.t ?? a.wie ?? a.nr)}`);
export function textA(a) { switch (a.art) { case 'L': return Object.entries(a.L).map(([k, v]) => `${k} = ${v}`).join(', '); case 'muster': return `neuer Versuch: ${musterText4(a.M)}`; case 'ohne muster': return `ohne den Versuch: ${musterText4(a.M)}`; case 'wert': return `Bewertung: ${ausdruckText(a.t)}`; case 'tu': return `ausführen: ${a.wie}`; case 'stueck': return `Stück: ${stromText(a.st.x)}`; case 'ohne stück': return `ohne Stück ${a.nr}`; default: return a.art; } }
export const musterText4 = (M) => musterText(M).replace(/\bS\b/g, 'kürzester trennender Versuch').replace(/\bU\b/g, 'kürzester Weg ins Unbekannte');
/** Eine kleine zufällige Änderung an G, immer nur an einer Stelle */
export function einfall(G, r, spiel = SPIEL) {
  const S = G.P.schritte.filter((s) => s[0] === 'sammle').map((s) => s[1]); for (let v = 0; v < 80; v++) { const u = r(); if (u < 0.55) { const k = zieh(r, Object.keys(spiel)), W = spiel[k], i = W.indexOf(G.L[k]), w = i < 0 ? zieh(r, W) : W[i + (r() < 0.5 ? -1 : 1)]; if (w === undefined || w === G.L[k]) continue; return { art: 'L', L: { [k]: w } }; } if (u < 0.73) { const M = neuesMuster(r, S); if (M && S.length < GRENZEN.muster) return { art: 'muster', M }; continue; } if (u < 0.77 && S.length > 3) return { art: 'ohne muster', M: zieh(r, S) }; if (u < 0.97) { const b = G.P.schritte.find((s) => s[0] === 'bewerte'); if (!b) continue; const t = neigeWert(b[1], r); if (umfang(t) <= GRENZEN.ausdruck + 6 && JSON.stringify(t) !== JSON.stringify(b[1])) return { art: 'wert', t }; continue; } const w = zieh(r, ['ganz', 'überraschung', 'schritt']), tu = G.P.schritte.find((s) => s[0] === 'tu'); if (tu && tu[1] !== w) return { art: 'tu', wie: w }; } return null;
}
/** Zwei Änderungen, die dieselbe Stelle betreffen, können nicht zugleich gelten */
export function vertraegt(a, b) { if (a.art === 'L' && b.art === 'L') return !Object.keys(a.L).some((k) => k in b.L); if (a.art === b.art && (a.art === 'wert' || a.art === 'tu')) return false; return true; }

/** Das Buch der Änderungen. Nichts wird gestrichen: Was heute nichts bringt, behält seine Messung und einen Grund, unter dem es wieder drankommt */
export class Aenderungsbuch {
  constructor() { this.B = {}; }
  /** Neue Messung aus einem Kreuzversuch. b: Wirkung · se: Streuung · stand: Fassung des Erbguts, an dem gemessen wurde */
  trage(a, b, se, runde, stand) { const k = schluesselA(a), x = (this.B[k] ||= { a, M: [], angenommen: null }); x.M.push([runde, Math.round(b * 100) / 100, Math.round(se * 100) / 100, stand]); return x; }
  /** Schätzung mit Vorsicht: Die meisten Änderungen bringen fast nichts, also zieht die Schätzung zur Null, bis genug gemessen ist. Ältere Messungen an anderen Fassungen zählen halb */
  schaetzung(k, stand, breite = 0.7) { const x = this.B[k]; if (!x) return { m: 0, s: breite }; let p = 1 / breite ** 2, s = 0; for (const [, b, se, st] of x.M) { const g = (st === stand ? 1 : 0.5) / se ** 2; p += g; s += g * b; } return { m: s / p, s: Math.sqrt(1 / p) }; }
  /** Was noch offen ist und sich lohnen könnte: nicht angenommen, Schätzung über null, noch unsicher. grund: warum gerade jetzt */
  zurueckgestellt(stand, viele) { return Object.entries(this.B).filter(([, x]) => !x.angenommen).map(([k, x]) => ({ k, a: x.a, ...this.schaetzung(k, stand) })).filter((x) => x.m + x.s > 0.35).sort((a, b) => b.m + 0.7 * b.s - a.m - 0.7 * a.s).slice(0, viele); }
}
