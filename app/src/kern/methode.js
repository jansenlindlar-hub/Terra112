// Besser lernen lernen: GENESIS untersucht die eigene Art zu suchen und baut sie um.
//
// Eine Methode ist ein kleines Programm: eine Folge von Zügen für die Suche, eine Folge von Handgriffen für die Pflege, zwei Regeln in der
// Sprache des Kerns (womit anfangen, was wie viel kosten darf) und ein Vorrat an Verboten. Ändern darf GENESIS alles davon, auch den Aufbau:
// Züge einfügen, streichen, vertauschen, Regeln erfinden. Was sie nicht erreicht: das Rechenwerk (sprache.js), den Schrittzähler, den Prüfer,
// die Grenzen unten und die Rückkehr zur letzten guten Fassung.
//
// In einer Methode kann keine Lösung stecken. Die Züge kennen keine Aufgaben, die Regeln sehen von einem Schritt nur vier Zahlen (wie oft er
// DIESER Kopie geholfen hat, ob er ein Werkzeug ist, ob er die gesuchte Art liefert, wie viele Eingaben er braucht), Verbote schlagen nichts vor.
// nurMethode() prüft das.

import { Raum, gueltig, groesse, lesbar, zufall } from './sprache.js';
import { Suche } from './suche.js';
import { PFLEGE, URMETHODE } from './genesis.js';

export const GRENZEN = { suche: 9, pflege: 6, vor: [2, 60], tiefe: [1, 2], bis: [2, 4], teilen: [6, 48], erinnern: [0, 120], neu: [1, 12], nach: [5, 60], mind: [2, 4], loecher: [1, 3], hoechst: [1, 8], ab: [0.5, 6], andere: [0, 4], lese: [25, 200], aktiv: [6, 80], regel: 9 };
const kl = (x, [a, b]) => Math.min(b, Math.max(a, x)), wahl = (r, L) => L[Math.floor(r() * L.length)], kopie = (m) => JSON.parse(JSON.stringify(m));

/** Enthält diese Methode wirklich nur Methode? @returns Liste der Beanstandungen, leer: sauber */
export function nurMethode(m) {
  const F = []; if (!Array.isArray(m.suche) || !m.suche.length || m.suche.length > GRENZEN.suche) F.push('Zugfolge'); for (const z of m.suche || []) if (!['erinnern', 'vor', 'rueck', 'teilen', 'neu'].includes(z[0]) || z.slice(1).some((v) => !Number.isFinite(v))) F.push(`Zug ${z}`); for (const p of m.pflege || []) if (!PFLEGE.includes(p)) F.push(`Pflege ${p}`);
  for (const k of ['gewicht', 'ordnung']) if (m[k] !== null && (!gueltig(m[k], null, { ein: 4 }) || groesse(m[k]) > GRENZEN.regel)) F.push(`Regel ${k}`); for (const g of m.gesetze || []) if (/t:/.test(JSON.stringify(g.t)) || !gueltig(g.t, null, { par: 6, ein: 0 }) || groesse(g.t) > 9) F.push('Gesetz mit Werkzeug'); return F;
}

/** Alle verschiedenen Regeln bis zu einer Größe, gefunden mit der eigenen Suche: Was auf den eigenen Zahlen dasselbe tut, zählt einmal. Auch ein Merkmal allein ist eine Regel */
export function regeln(M, { bis = 5, hoch = 4000 } = {}) { const S = new Suche({ k: 1, ein: M.map((x) => ({ typ: 'l', werte: [x] })), aus: null, budget: 3e6 }); S.blaetter(); S.vorwaerts(bis); const n = M[0].length; return S.E.filter((e) => e.typ === 'l' && e.s.n === n).slice(0, hoch).map((e) => S.term(e)); }

/** Was hat die letzte Zeit gekostet und was hat sie gebracht? G: ein Kern nach einem Lernlauf */
export function befund(G) {
  const Zg = Object.entries(G.zugkonto).map(([k, c]) => ({ zug: k.split(':')[1], nr: Number(k.split(':')[0]), schritte: c.schritte, geloest: c.geloest, je: c.geloest ? c.schritte / c.geloest : Infinity })), alle = Zg.reduce((s, z) => s + z.schritte, 0) || 1, W = [...G.W.values()];
  return { zuege: Zg.map((z) => ({ ...z, anteil: z.schritte / alle })), unbenutzt: W.length ? W.filter((w) => !w.gebraucht).length / W.length : 0, werkzeuge: W.length, offen: G.offen.length / Math.max(1, G.zaehler.aufgaben), nachgeholt: G.nachgeholt || 0 };
}

/** Erst die Größe ziehen, dann eine Regel dieser Größe: Sonst kommt das Einfache unter Tausenden verwickelter Regeln nie an die Reihe */
const einfachesZuerst = (r, L) => { const G = new Map(); for (const t of L) { const g = groesse(t); if (!G.has(g)) G.set(g, []); G.get(g).push(t); } return wahl(r, G.get(wahl(r, [...G.keys()]))); }, MERKMAL = ['Erfolg', 'Werkzeug', 'Zielart', 'Breite'];
/** Eine Abwandlung. Wo der Befund am meisten Verlust zeigt, wird am ehesten eingegriffen. @returns {{ m, was }} */
export function variante(m, B, r, vorrat = {}) {
  const n = kopie(m), S = n.suche, sch = n.schlaf, teuer = B?.zuege?.length ? B.zuege.slice().sort((a, b) => b.anteil * (b.geloest ? 1 : 2) - a.anteil * (a.geloest ? 1 : 2))[0] : null, i = teuer && r() < 0.5 && S[teuer.nr] ? teuer.nr : Math.floor(r() * S.length);
  const Z = { erinnern: () => ['erinnern', 60], vor: () => ['vor', 3 + Math.floor(r() * 4)], rueck: () => ['rueck', 1 + Math.floor(r() * 2), 2 + Math.floor(r() * 3)], teilen: () => ['teilen', 12 + Math.floor(r() * 30)], neu: () => ['neu', 1 + Math.floor(r() * 6)] };
  const T = [
    [2, 'Zug eingefügt', () => { if (S.length >= GRENZEN.suche) return null; const z = Z[wahl(r, Object.keys(Z))](), j = Math.floor(r() * S.length); S.splice(j, 0, z); return `${z.join(' ')} an Stelle ${j + 1}`; }], [1.5, 'Zug gestrichen', () => { if (S.length < 3 || i === S.length - 1) return null; const z = S.splice(i, 1)[0]; return z.join(' '); }],
    [1.5, 'Züge vertauscht', () => { const j = Math.floor(r() * (S.length - 1)); if (S.length < 3 || j === S.length - 2) return null; [S[j], S[j + 1]] = [S[j + 1], S[j]]; return `${S[j + 1].join(' ')} hinter ${S[j].join(' ')}`; }], [2, 'Zug verstellt', () => { const z = S[i], j = 1 + Math.floor(r() * (z.length - 1)), g = z[0] === 'vor' ? 'vor' : z[0] === 'rueck' ? (j === 1 ? 'tiefe' : 'bis') : z[0], a = z[j]; if (i === S.length - 1) return null; z[j] = kl(z[j] + (r() < 0.5 ? -1 : 1) * (g === 'teilen' || g === 'erinnern' ? 12 : 1), GRENZEN[g]); return z[j] === a ? null : `${z[0]}: ${a} → ${z[j]}`; }],
    [1.5, 'Pflege umgebaut', () => { const P = n.pflege, u = r(); if (u < 0.5 && P.length < GRENZEN.pflege) { const p = wahl(r, PFLEGE), j = Math.floor(r() * (P.length + 1)); if (P.includes(p)) return null; P.splice(j, 0, p); return `${p} dazu`; } if (u < 0.75 && P.length > 1) { const p = P.splice(Math.floor(r() * P.length), 1)[0]; return P.includes('verdichten') ? `ohne ${p}` : null; } if (P.length > 1) { const j = Math.floor(r() * (P.length - 1)); [P[j], P[j + 1]] = [P[j + 1], P[j]]; return P.join(', '); } return null; }],
    [2.5, 'Lernen verstellt', () => { const k = wahl(r, ['nach', 'mind', 'loecher', 'hoechst', 'ab', 'andere', 'lese']), a = sch[k], d = { nach: [-10, -5, 5, 10], mind: [-1, 1], loecher: [-1, 1], hoechst: [-2, -1, 1, 2], ab: [-1, -0.5, 0.5, 1], andere: [-1, 1, 2], lese: [-50, -25, 25, 50] }[k]; sch[k] = kl(a + wahl(r, d), GRENZEN[k]); return sch[k] === a ? null : `${k}: ${a} → ${sch[k]}`; }], [1.2, 'mehr oder weniger Werkzeuge im Spiel', () => { const a = n.aktiv; n.aktiv = kl(Math.round(a * wahl(r, [0.6, 0.75, 1.35, 1.7])), GRENZEN.aktiv); return n.aktiv === a ? null : `${a} → ${n.aktiv}`; }],
    [vorrat.regeln?.length ? 3 : 0, 'Preisregel erfunden', () => { if (n.gewicht && r() < 0.2) { n.gewicht = null; return 'ohne Regel'; } const t = einfachesZuerst(r, vorrat.regeln); n.gewicht = t; return lesbar(t, null, MERKMAL); }], [vorrat.regeln?.length ? 2 : 0, 'Rangfolge erfunden', () => { if (n.ordnung && r() < 0.2) { n.ordnung = null; return 'ohne Regel'; } const t = einfachesZuerst(r, vorrat.regeln); n.ordnung = t; return lesbar(t, null, MERKMAL); }],
    [vorrat.gesetze?.length ? 1 : 0, 'Verbote', () => { if (n.gesetze.length) { n.gesetze = []; return 'aufgehoben'; } n.gesetze = vorrat.gesetze; return `${n.gesetze.length} übernommen`; }],
  ];
  for (let v = 0; v < 20; v++) { const sum = T.reduce((s, t) => s + t[0], 0); let u = r() * sum, t = T[0]; for (const q of T) { u -= q[0]; if (u <= 0) { t = q; break; } } const w = t[2](); if (w && !nurMethode(n).length) return { m: n, was: `${t[1]}: ${w}` }; Object.assign(n, kopie(m)); if (n.suche !== S) { return variante(m, null, r, vorrat); } } return { m: n, was: 'nichts' };
}

/**
 * Der Zweikampf: neu gegen alt auf denselben Übungswelten. messe(methode, welt) → Ertrag. Übernommen wird nur ein klarer Vorsprung, erst auf
 * wenigen Welten, dann auf weiteren. @returns {{ gewinnt, d: Unterschiede }}
 */
export function zweikampf(neu, altErtrag, messe, welten, { erst = 2, schwelle = 0.004 } = {}) { const d = []; for (let i = 0; i < welten.length; i++) { d.push(messe(neu, welten[i]) - altErtrag(welten[i])); if (i + 1 === erst && d.reduce((a, b) => a + b, 0) / erst <= 0) return { gewinnt: false, d }; } const m = d.reduce((a, b) => a + b, 0) / d.length, s = Math.sqrt(d.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, d.length - 1) / d.length); return { gewinnt: m > schwelle && m > 0.8 * s, d, m, s }; }
export { URMETHODE, Raum, zufall };
