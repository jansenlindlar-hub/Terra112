// Eigene Bausteine: Programmteile, die in mehreren eigenen Lösungen vorkommen, werden zu einem Schritt zusammengefasst. Zwei offene Stellen sind erlaubt, Konstanten bleiben fest.
// Ein Baustein kürzt nur den Weg der Suche. Im fertigen Programm steht er immer wieder ausgeschrieben, deshalb läuft jede Lösung auch dort, wo der Baustein fehlt.
import { RG } from './maschine.js';
import { PREISE, art, arten, zeiger } from './bauer.js';
const js = JSON.stringify, KONST = new Set(['c', 'n']);
/** Alle zusammenhängenden Teilprogramme mit 2 bis hoechst Schritten, höchstens zwei offenen Stellen und einem Ausgang */
export function teile(P, hoechst = 4) {
  const k = P.k, T = arten(k), O = []; const blatt = (i) => !zeiger(k[i]).length; for (let w = 0; w < k.length; w++) { if (blatt(w)) continue; const S0 = new Set([w]), da = new Set(), geh = (S) => { const s = [...S].sort((a, b) => a - b), key = s.join(); if (da.has(key)) return; da.add(key); if (S.size >= 2) { const frei = [], fest = new Set(); for (const i of s) for (const j of zeiger(k[i])) { const v = k[i][j]; if (S.has(v)) continue; if (KONST.has(k[v][0])) fest.add(v); else if (!frei.includes(v)) frei.push(v); } if (frei.length && frei.length <= 2) { const M = new Map(), q = []; frei.sort((a, b) => a - b).forEach((v, n) => { M.set(v, q.length); q.push(['#', n]); }); for (const v of fest) { M.set(v, q.length); q.push(k[v]); } for (const i of s) { const z = [...k[i]]; for (const j of zeiger(k[i])) z[j] = M.get(k[i][j]); if (z[0] === 'reg') { const e = RG(z[1]); if (!e.c) z[2] = 0; if (!e.s) z[3] = 0; } M.set(i, q.length); q.push(z); } O.push({ k: q, ein: frei.map((v) => T[v]), typ: T[w], S: s }); } } if (S.size >= hoechst) return; for (const i of s) for (const j of zeiger(k[i])) { const v = k[i][j]; if (!S.has(v) && !blatt(v)) geh(new Set([...S, v])); } }; geh(S0); } return O;
}
/**
 * Wählt Bausteine nach Ersparnis über verschiedene Aufgaben. loesungen: [{ P }]. Nach jeder Wahl gelten die abgedeckten Schritte als verbraucht: Was ein Baustein schon abdeckt, zählt für keinen weiteren
 */
export function verdichte(loesungen, { hoechstens = 16, preise = PREISE, mindestens = 2, aufschlag = 1 } = {}) {
  const T = loesungen.map((l) => teile(l.P)), weg = loesungen.map(() => new Set()), kost = (k) => k.reduce((s, q) => s + (q[0] === '#' ? 0 : preise[art(q)] ?? 3), 0), O = []; while (O.length < hoechstens) {
    const M = new Map(); T.forEach((L, n) => { const da = new Set(); for (const t of L) { if (t.S.some((i) => weg[n].has(i))) continue; const s = t.s ||= js([t.k, t.ein, t.typ]); if (da.has(s)) continue; da.add(s); const e = M.get(s) || M.set(s, { t, in: [] }).get(s); e.in.push([n, t.S]); } }); let best = null; for (const e of M.values()) { if (e.in.length < mindestens) continue; const w = e.in.length * (kost(e.t.k) - 2) - kost(e.t.k); if (w > 0 && (!best || w > best.w)) best = { ...e, w }; } if (!best) break; for (const [n, S] of best.in) for (const i of S) weg[n].add(i); O.push({ ...best.t, in: best.in.length, w: best.w }); }
  return O.map((t, i) => ({ id: i + 1, k: t.k, ein: t.ein, typ: t.typ, schritte: t.S.length, in: t.in, p: Math.max(2, Math.round(1 + aufschlag + 0.25 * kost(t.k) - 0.5 * Math.log2(t.in))) }));
}
