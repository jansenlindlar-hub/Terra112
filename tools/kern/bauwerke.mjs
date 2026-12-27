// Erster Praxistest: die Bauwerke im Bild. Zwei Entscheidungen, beide aus gemessenen Werten durchgespielt.
//
// Die Messwerte (werte/stufen.json, von stufen.py im echten Renderer aufgenommen): zehn Bauwerke, elf Abstände; je Stufe der mittlere
// Helligkeitsunterschied zur feinsten Stufe auf Kästchen von zwei mal zwei Bildpunkten, Rechenzeit und Dreiecke.
import fs from 'node:fs';
import { zufall } from '../../app/src/kern/sprache.js';
import { Aufwand, FEHLER, stufenfehler } from '../../app/src/features/genesis/bauhuette/aufwand.js';

const D = JSON.parse(fs.readFileSync(new URL('./werte/stufen.json', import.meta.url)));
export const BAUTEN = D.bauten, HOEHE = 912, GRAD = 60;
const TAN = Math.tan((GRAD * Math.PI) / 360), px = (R, d) => (R / Math.max(1, d) / TAN) * HOEHE, dichte = (d) => HOEHE / (2 * TAN * Math.max(1, d));

// ─────────────────────────────────────────────────────────────── Welches Bauwerk zuerst? ──
/**
 * Ein Fall: sechs bis fünfzehn Bauwerke rund um den Ankommenden, nichts davon steht. Posten: jeder Auftrag in jedem Zustand, in dem er möglich
 * wäre. Merkmale wie in einsatz.js. Dauer und Fehler schwanken um die gemessenen Werte, damit nicht die Tabelle gelernt wird. Auch das Gerät
 * wechselt: ein Bild dauert zwischen 8 und 330 Millisekunden
 */
export function falle(r, { mitVorstufe = true, bauten = BAUTEN, bild = null } = {}) {
  const n = 6 + Math.floor(r() * 10), P = [[], [], [], [], []], J = [], B = [], takt = bild ?? 8 * 41 ** (r() ** 1.5); for (let i = 0; i < n; i++) {
    const b = bauten[Math.floor(r() * bauten.length)], d = 12 + r() ** 1.4 * 420, g = 0.75 + 0.5 * r(), p = px(b.R, d + b.R), f = (p * p) / 1000, q = dichte(d + b.R), klein = p < 80, s = 0.8 + 0.4 * r(), E = { nichts: stufenfehler('nichts', q) * s, weit: stufenfehler('weit', q) * s, fern: stufenfehler('fern', q) * s, nah: 0 }, ms = { weit: b.ms.weit * g, fern: b.ms.fern * g, nah: b.ms.nah * g }; B.push({ d, f, E, klein, ms, nah: d < 250 && !klein, i });
    const post = (art, von, auf) => { P[0].push(f); P[1].push(E[von]); P[2].push(E[auf]); P[3].push(Math.max(ms[art], takt / 2)); P[4].push(d); J.push({ b: i, art, von }); };
    if (klein) post('weit', 'nichts', 'weit'); else { post('fern', 'nichts', 'fern'); if (mitVorstufe) { post('weit', 'nichts', 'weit'); post('fern', 'weit', 'fern'); } if (d < 250) { if (mitVorstufe) post('nah', 'weit', 'nah'); post('nah', 'fern', 'nah'); } }
  }
  // Höchstens drei feine Bauwerke, außer man steht davor – so ist es im Spiel
  const nah = B.filter((b) => b.nah).sort((a, b) => a.d - b.d); nah.forEach((b, i) => { if (i >= 3 && b.d >= 40) b.nah = false; }); return { posten: P, J, B, takt };
}
/**
 * Spielt die Aufträge durch wie im Programm: Vergeben wird am Beginn eines Bilds, höchstens zwei liegen zugleich beim Rechenfaden, der einen nach
 * dem anderen abarbeitet; zu sehen ist das Ergebnis im nächsten Bild. Unter den gerade möglichen kommt der mit dem höchsten Rang dran. Zurück
 * kommt der sichtbare Fehler über die Zeit, als Anteil dessen, was stünde, wenn die ganze Zeit nichts zu sehen wäre
 */
export function baustelle(f, w, { zeit = null, spur = null } = {}) {
  const Z = f.B.map(() => 'nichts'), unterwegs = f.B.map(() => null), takt = f.takt, T = zeit ?? (f._T ??= Math.max(1200, f.B.reduce((s, b) => s + (b.klein ? Math.max(b.ms.weit, takt / 2) : Math.max(b.ms.fern, takt / 2) + (b.nah ? Math.max(b.ms.nah, takt / 2) : 0)), 0) * 1.1)), voll = f.B.reduce((s, b) => s + b.f * b.E.nichts, 0); let e = voll, S = 0, frei = 0, Q = [];
  for (let t = 0; t < T; t += takt) {
    for (const a of Q) if (a.fertig <= t) { const b = f.B[a.b]; if (!(a.art === 'weit' && Z[a.b] !== 'nichts')) { e += b.f * (b.E[a.art] - b.E[Z[a.b]]); Z[a.b] = a.art; } unterwegs[a.b] = null; spur?.push([Math.round(t), a.b, a.art]); } Q = Q.filter((a) => a.fertig > t);
    while (Q.length < 2) { let best = -1, bw = -Infinity; for (let j = 0; j < f.J.length; j++) { const q = f.J[j]; if (Z[q.b] !== q.von || unterwegs[q.b] || (q.art === 'nah' && !f.B[q.b].nah)) continue; if (w[j] > bw) { bw = w[j]; best = j; } } if (best < 0) break; const q = f.J[best]; frei = Math.max(frei, t) + f.B[q.b].ms[q.art]; Q.push({ b: q.b, art: q.art, fertig: frei }); unterwegs[q.b] = q.art; }
    S += e * Math.min(takt, T - t); if (!Q.length) { S += e * Math.max(0, T - t - takt); break; }
  } return S / (voll * T);
}
/** Wie es bisher geht: das Nächste zuerst, die Vorstufe nur für Kleines, fein vor allem anderen */
export const bisher = (f) => f.J.map((q) => (q.art === 'weit' && !f.B[q.b].klein ? -1e9 : -f.B[q.b].d + (q.art === 'nah' ? 0.01 : 0)));
export const faelle = (n, saat, o = {}) => { const r = zufall(saat); return Array.from({ length: n }, () => falle(r, o)); };

// ──────────────────────────────────────────────────────────────── Wer braucht die Nahstufe? ──
/** So viel mehr sichtbarer Unterschied ist erlaubt als der, der heute bei 250 m hingenommen wird (Helligkeitsstufen von 255) */
export const ERLAUBT = 1.5;
export function nahfaelle(I) { const bei = new Map(D.daten.filter((x) => x.d === 250).map((x) => [x.bau, x.fern.grob])), P = [[], [], [], []], A = [], V = []; for (const x of D.daten) { if (!I.includes(x.bau) || x.d > 250) continue; const b = BAUTEN[x.bau]; P[0].push(x.pxm); P[1].push(b.R); P[2].push(b.drei.fern / 1000); P[3].push(b.hoehe); A.push(b.ms.nah / 100); V.push(Math.max(0, x.fern.grob - bei.get(x.bau) - ERLAUBT)); } return { posten: P, aufwand: A, verlust: V, grenze: 0.25 }; }
export { Aufwand, FEHLER, stufenfehler };
