// Wer entscheidet, wofür der Rechenvorrat ausgegeben wird? A bis E sind feste Fahrpläne, F wählt selbst.
// F hält vor jeder Handlung fest, was sie davon erwartet: den Gewinn (Chance, dass dabei eine richtige Lösung neu auftaucht), das Risiko (wie oft das, was gerade vorn liegt, falsch wäre) und die Kosten. Gelernt sind diese Erwartungen aus eigenen Übungsläufen; hinein gehen nur Merkmale, die vor der Handlung sichtbar sind.
import { KOSTEN, Tisch } from './tisch.js';
import { form } from './anpassen.js';
import { naechste } from './naehe.js';
const klasse = (v, G) => { let i = 0; while (i < G.length && v >= G[i]) i++; return i; };
/** Größen der einzelnen Häppchen: Suchversuche der Sprache (jede Stufe fängt vorn an) und Bauarbeit (setzt fort) */
export const SATZ = [3750, 15000, 60000], BAU = [12500, 25000, 50000, 1e5, 2e5, 4e5, 8e5, 1.6e6];
/** Was sieht sie, bevor sie anfängt? Wie viele Wörter des Satzes ihr fremd sind, die Art von Ein- und Ausgabe und wie nah die nächste bekannte Regel an den Beispielen liegt. Keine Kennung, kein Name, keine Lösung */
export function sicht(T) {
  const x = T.B0[0].x, y = T.B0[0].y, K = T.K, D = K?.V?.deuter; let satz = 0; if (D && T.text) { const l = K.lex.sprache(T.text), W = K.lex.zerlege(T.text, l).filter((t) => t.zahl === undefined && t.text === undefined && t.g.length > 3), fremd = W.length ? W.filter((t) => !D.nachbarn(t, l).length).length / W.length : 1; satz = !W.length ? 0 : fremd > 0.6 ? 1 : fremd > 0.25 ? 2 : 3; }
  const R = T.tafel.filter((q) => form(q.inhalt, T.B0)), k = { n: 0, grenze: 1e7 }, N = naechste(R.filter((q) => q.P), T.B0, { n: 1, k }); T.arbeit += k.n * KOSTEN.schritt + T.tafel.length * KOSTEN.blick;
  return (T.sicht = { satz, aus: Array.isArray(y) ? (T.B0.every((b) => Array.isArray(b.x[0]) && b.y.length === b.x[0].length) ? 'gleich lang' : 'andere Länge') : 'zahl', ein: x.length > 1 ? (Array.isArray(x[1]) ? 'zwei Reihen' : 'mit Zahl') : 'eine Reihe', regeln: R.length, nah: N.length ? klasse(N[0].wert, [0.4, 0.7, 0.999]) : 0 });
}
/** Merkmale für die Schätzung je Handlung, vom Groben zum Genauen; geglättet wird in dieser Reihenfolge */
const zelle = (S, w, i) => (w === 'satz' ? [`s${i}`, `s${i}|${S.satz}`, `s${i}|${S.satz}|${S.aus === 'zahl' ? 'z' : 'r'}`] : w.startsWith('bauen') ? [`${w}${i}`, `${w}${i}|${S.aus}`, `${w}${i}|${S.aus}|${S.ein}`] : w === 'knuepfen' ? [`k${i}`, `k${i}|${S.nah}`] : [w, `${w}|${S.nah}`]);
export const LEER_W = () => ({ n: 0, z: {} });
/** Eine Übungsbeobachtung: Handlung w im i-ten Häppchen, bis dahin keine richtige Lösung da. neu: jetzt schon? */
export function merke(W, S, w, i, neu) { W.n++; for (const k of zelle(S, w, i)) { const q = (W.z[k] ||= [0, 0]); q[0]++; q[1] += +neu; } return W; }
/** Chance, dass dieses Häppchen eine richtige Lösung neu ans Licht bringt */
export function chance(W, S, w, i) { let p = 0.03; for (const [j, k] of zelle(S, w, i).entries()) { const q = W.z[k]; if (q) p = (q[1] + (j ? 5 : 2) * p) / (q[0] + (j ? 5 : 2)); } return p; }
const kosten = (T, w, i) => (w === 'satz' ? KOSTEN.satz + SATZ[i] : w.startsWith('bauen') || w === 'knuepfen' ? 1.5 * (BAU[i] - (i ? BAU[i - 1] : 0)) * KOSTEN.bau : w === 'lesen' ? 100 + 2 * T.sicht.regeln : 500);
const tue = (T, w, i, rest) => { const n = Math.min(BAU[i] - (i ? BAU[i - 1] : 0), Math.floor(rest / KOSTEN.bau)); if (w === 'satz') T.satz(Math.min(SATZ[i], Math.floor(rest))); else if (w.startsWith('bauen')) T.bauen(n, w.split(' ')[1] || null); else if (w === 'knuepfen') T.knuepfen(n); else if (w === 'lesen') T.lesen(); else T.anpassen(Math.min(rest, 2000)); };
/** Fragen stellen, bis der erlaubte Vorrat aufgebraucht ist; fällt dabei alles durch, wird mit dem Rest weitergesucht */
const fragen = (T, rest, bis = 99) => { let n = 0; while (T.M.fragen < T.erlaubt && n < bis && T.frage()) { n++; if (!T.wortlos && !T.vermutungen && rest() > 1000) T.bauen(Math.min(5e4, Math.floor(rest() / KOSTEN.bau))); } return n; };
/** Ein fester Ablauf: [Handlung, Anteil am Vorrat, höchstens Fragen danach]. halt: hört auf, sobald sie so sicher ist */
export function fest(T, vorrat, plan, { halt = 2 } = {}) { const rest = () => vorrat - T.arbeit; for (const [w, teil, f = 0] of plan) { if (rest() <= 0) break; const a = Math.min(rest(), vorrat * teil); if (w === 'satz') T.satz(Math.floor(a)); else if (w.startsWith('bauen')) T.bauen(Math.floor(a / KOSTEN.bau), w.split(' ')[1] || null); else if (w === 'knuepfen') T.knuepfen(Math.floor(a / KOSTEN.bau)); else if (w === 'lesen') T.lesen(); else if (w === 'anpassen') T.anpassen(a); if (f) fragen(T, rest, f); if (halt <= 1 && (T.urteil()?.treu || 0) >= halt) break; } fragen(T, rest); T.urteil(); return T; }
/** Die Fahrpläne A bis E. E: an offenen Aufgaben je Vorrat ausgesuchte Anteile, davor eine einfache Handregel: Passt eine Tafelregel zu allen Beispielen und übersteht die Fragen, wird sie genommen */
export const PLAENE = {
  A: (T, v) => fest(T, v, [['satz', 0.5], ['bauen', 1]]),
  B: (T, v) => fest(T, v, [['lesen', 1], ['anpassen', 0.25], ['knuepfen', 1]]),
  C: (T, v) => { T.lesen(); T.anpassen(v * 0.1); T.knuepfen(Math.max(0, Math.floor((v * 0.25 - T.arbeit) / KOSTEN.bau))); fragen(T, () => 0); if (T.vermutungen) { T.urteil(); return T; } return fest(T, v, [['satz', 0.375], ['bauen', 1]]); },
  D: (T, v) => fest(T, v, [['satz', 0.5], ['bauen', 1]]),
  E: (T, v, e) => { T.lesen(); if (T.G.length) { fragen(T, () => 0); if (T.G.length) { T.urteil(); return T; } } return fest(T, v, e.plan, e); },
};
/** F: Sie wählt selbst. o.erfahrung: gelernte Chancen · genug: so sicher muss sie sein, um aufzuhören · lohn: mindestens so viel Gewinn je 10.000 AE, sonst ist weiteres Suchen aussichtslos · probe: so viele Fragen stellt sie sofort, wenn etwas auf dem Tisch liegt */
export function selbst(T, vorrat, { erfahrung: W = LEER_W(), genug = 0.93, lohn = 0, probe = 1, anpassen = true, zufall = 0 } = {}) {
  const S = sicht(T), stufe = {}, rest = () => vorrat - T.arbeit, buch = [], st = (w) => stufe[w] || 0; let u = null;
  for (let schritt = 0; schritt < 60; schritt++) {
    u = T.urteil(); const treu = u?.treu || 0; if (treu >= genug && (T.M.fragen >= Math.min(probe, T.erlaubt) || !T.fragbar)) { buch.push({ tut: 'aufhören', treu, warum: 'sicher genug' }); break; }
    /* Liegt etwas auf dem Tisch, das noch nie auf die Probe gestellt wurde, fragt sie zuerst: Das kostet kaum Rechenarbeit und sagt, ob weiteres Suchen nötig ist */
    if (T.fragbar && (T.M.fragen < probe || treu >= 0.75)) { buch.push({ tut: 'fragen', treu }); T.frage(); if (T.offen) break; continue; }
    const L = [], dazu = (w, max) => { const i = st(w); if (i >= max) return; const c = kosten(T, w, i); if (c > rest() * 1.6 && w === 'satz') return; const k = Math.min(c, rest()), g = (1 - treu) * chance(W, S, w, i) * Math.min(1, k / c); L.push({ w, i, gewinn: g, kosten: k, index: (1e4 * g) / Math.max(100, k) }); };
    if (rest() > 200) { if (!T.gelesen && S.regeln) dazu('lesen', 1); if (T.K) dazu('satz', SATZ.length); if (!T.wortlos) { for (const q of T.P.offeneSichten()) dazu(T.P.sichten.length > 1 ? `bauen ${q}` : 'bauen reihe', BAU.length); if (S.regeln) { if (T.gelesen && anpassen) dazu('anpassen', 1); dazu('knuepfen', 4); } } }
    L.sort((a, b) => b.index - a.index); if (zufall && L.length) { /* Gegenprobe: dieselben Handlungen in zufälliger Reihenfolge */ zufall = (Math.imul(zufall, 1103515245) + 12345) & 0x7fffffff; const i = (zufall >> 8) % L.length; [L[0], L[i]] = [L[i], L[0]]; } const b = L[0]; if (!b || b.index < lohn) { const warum = b ? 'Weitersuchen lohnt nicht' : 'Vorrat verbraucht'; if (T.fragbar) { buch.push({ tut: 'fragen', treu, warum }); if (T.frage()) continue; if (T.offen) break; } buch.push({ tut: 'aufhören', treu, warum }); break; }
    buch.push({ tut: b.w, stufe: b.i, gewinn: +b.gewinn.toFixed(4), risiko: +(1 - treu).toFixed(3), kosten: Math.round(b.kosten), statt: L[1] ? L[1].w : null }); tue(T, b.w, b.i, rest()); stufe[b.w] = b.i + 1;
  }
  while (!T.offen && T.frage()); T.urteil(); T.buch = buch; return T;
}
/** Ein Lauf mit Vorrat v (AE) nach Fahrplan a. o: Einstellungen des Tisches; e: Anteile für E; f: Erfahrung und Grenzen für F */
export function laufe(K, aufgabe, a, v, { e = null, f = null, tafel = [], rang = null, ...o } = {}) { const T = new Tisch(K, aufgabe, { ...o, tafel: a === 'A' || a === 'D' ? [] : tafel, rang: a === 'A' || a === 'B' ? null : rang, speicher: Math.max(4000, Math.min(400000, Math.round(v / KOSTEN.bau / 2.2))) }); T.vorrat = v; if (a === 'F') selbst(T, v, f); else PLAENE[a](T, v, e); return { ...T.ergebnis(), buch: T.buch || null }; }
