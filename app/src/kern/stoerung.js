// Stimmt mein Bild nicht, oder stimmte eine Beobachtung nicht?
//
// Eine Erklärung, die alles trifft, kann trotzdem falsch sein: Sie hat dann die Störung mitgelernt. Man sieht es ihr an der Größe an. Darum gilt hier
//
//   1  VERDACHT             Keine Erklärung, oder eine große für wenige Beobachtungen. Eine kleine wird ohne Weiteres geglaubt
//   2  NOCH EINMAL MESSEN   Denselben Lauf wiederholen, so oft, dass bloßer Zufall sich zeigen müsste. Kommt etwas anderes heraus, ist Zufall im Spiel; jeder neue Begriff wäre
//                           dann Überanpassung
//   3  OHNE EINEN TEIL      Sie sucht mehrmals an wechselnden Teilen ihrer Beobachtungen. Eine deutlich kleinere Regel, die fast alles erklärt, nennt damit selbst die verdächtigen Läufe
//   4  NACHMESSEN           Nur diese Läufe misst sie noch einmal. Sagt die Messung jetzt, was die Regel sagt, war die alte Beobachtung gestört und wird ersetzt. Bleibt sie dabei,
//                           ist es eine echte Ausnahme: Die Regel gilt dann nur manchmal, und das Urteil bleibt offen
//
// Jede Wiederholung ist eine Frage und kostet wie jede andere.

import { zufall } from './sprache.js';
import { Lauf, gleichZahl, umfang } from './merkwerk.js';
import { Merksuche } from './merksuche.js';

export const KLEIN = 6, WENIGER = 2; // so groß darf eine Erklärung sein, ohne Verdacht zu wecken; um so viel kleiner muss die andere sein, um eine Beobachtung in Frage zu stellen
const daneben = (M, V) => { const L = new Lauf(M), R = []; for (const [i, v] of V.entries()) { L.neu(); let gut = true; for (let t = 0; t < v.e.length; t++) { const y = L.tu(v.e[t]), o = v.o[t]; if (o !== null && o !== undefined && !gleichZahl(y, o)) { gut = false; break; } } if (!gut) R.push(i); } return R; }, mischen = (L, r) => { for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; };
/**
 * @param {object} G { ke, frage } @param {Array} V alle Beobachtungen [{ e, o }] @param {object|null} o.M die Erklärung, die bisher alles trifft
 * @returns {{ art: 'passt'|'gestört'|'Ausnahme'|'Zufall'|'ratlos', M, gestoert, ausnahmen: [{ e, sah, regel, jetzt }], fragen, schritte }}
 */
export function stoerprobe(G, V, { M: alt = null, budget = 2e6, wissen = {}, saat = 1, fragen = 4, runden = 5, hoechst = 0.25, frageKostet = 4e4 } = {}) {
  const r = zufall(saat * 131 + 7), A = alt ? umfang(alt) : Infinity; let n = 0, uebrig = fragen; const fertig = (art, M = null, gestoert = [], ausnahmen = []) => ({ art, M, gestoert, ausnahmen, fragen: fragen - uebrig, schritte: n }); if (A <= KLEIN) return fertig('passt', alt);
  const frage = (e) => { uebrig--; n += frageKostet; return G.frage(e); }, sicht = V.map((v) => ({ e: v.e, o: v.o.slice() })), lang = sicht.map((_, i) => i).filter((i) => sicht[i].e.length > 2), werte = new Set(sicht.flatMap((v) => v.o.filter((y) => y !== null && y !== undefined))).size;
  let anders = 0; for (const i of mischen(lang.slice(), r).slice(0, Math.min(fragen - 1, werte <= 3 ? 3 : 2))) { const o = frage(sicht[i].e); if (sicht[i].o.some((y, t) => y !== null && o[t] !== null && o[t] !== undefined && !gleichZahl(y, o[t]))) anders++; } if (anders > 1) return fertig('Zufall');
  let best = null; const je = Math.max(1e5, (budget - n) / runden); for (let k = 0; k < runden && n < budget; k++) {
    const T = mischen(sicht.map((_, i) => i), r).slice(0, Math.max(4, Math.round(sicht.length * 0.62))), x = new Merksuche(T.map((i) => sicht[i]), G.ke, { budget: Math.min(je, budget - n), ...wissen }).los(); n += x.schritte;
    for (const f of x.funde.slice(0, 6)) { const D = daneben(f.M, sicht); n += sicht.length * 5 * umfang(f.M); if (!D.length && f.c < A) return fertig('passt', f.M); if (!D.length || f.c > A - WENIGER || D.length > Math.max(1, Math.floor(sicht.length * hoechst))) continue; if (!best || D.length < best.D.length || (D.length === best.D.length && f.c < best.c)) best = { M: f.M, c: f.c, D }; } if (best && best.D.length === 1 && k >= 1) break;
  } if (!best) return anders ? fertig('Zufall') : alt ? fertig('passt', alt) : fertig('ratlos');
  // Gemessen wird genau bis zu der Stelle, an der Regel und Beobachtung auseinandergehen
  const gestoert = [], ausnahmen = []; for (const i of best.D) { const v = sicht[i], l = new Lauf(best.M), y = v.e.map((e) => l.tu(e)), t = v.o.findIndex((q, j) => q !== null && q !== undefined && !gleichZahl(q, y[j])), e = v.e.slice(0, t + 1), x = { e, sah: v.o[t], regel: y[t] }; if (uebrig <= 0) { ausnahmen.push({ ...x, ungeprueft: true }); continue; } x.jetzt = frage(e)[t]; (gleichZahl(x.jetzt, y[t]) ? gestoert : ausnahmen).push(x); }
  return ausnahmen.length ? (alt && !anders && !gestoert.length ? fertig('passt', alt) : fertig('Ausnahme', best.M, gestoert, ausnahmen)) : fertig('gestört', best.M, gestoert);
}
