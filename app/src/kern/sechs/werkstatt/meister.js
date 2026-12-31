// Ein Auftrag von Anfang bis Ende: entwerfen, mit eigenen Werkzeugen prüfen, die unabhängige Prüfung bezahlen, am Fehlschlag weiterbauen. Dazu die Frage „Was, wenn …?“ an einer fertigen Maschine.
// Kennzeichnung: Alle Rechnungen sind eindimensional (ein Weg der Last, ein Motor). Eine 3D-Ansicht zeigt nur, was hier gerechnet wurde.
import { Baumeisterin } from './baumeisterin.js';
import { bauplantext, kennung, pruefeBauplan } from './bauplan.js';
import { pruefe } from './pruefer.js';
import { beurteile, simuliere } from './simulator.js';
import { PRUEFUNG } from './werkstattkopf.js';
import { groessen, kostenBed, messung, schlaegtAn, umstand, werkzeugWort } from './werkzeug.js';
/** Wie weit liegt ein Entwurf nach ihren eigenen Werkzeugen von der Grenze weg? 0: nichts zu beanstanden */
export function eigenerTest(A, P, W) { const a = umstand(A, P), L = []; let s = 0; for (const w of W) { const Q = groessen(messung(A, P, w.b), a); if (schlaegtAn(w, Q)) { L.push(w); s += 0.05 + Math.abs(Q[w.m] - w.g) / (Math.abs(w.g) + 1e-9); } } return { fern: s, beanstandet: L, kosten: W.reduce((k, w) => k + (w.b ? kostenBed(A, w.b) : 0), 0) }; }
/**
 * Baut für einen Auftrag. @param o { W: eigene Prüfwerkzeuge, guthaben, saat, start: Ausgangsentwurf, erfahrung, melde(Zwischenstand) }
 * @returns { geschafft, P, spur: [{ P, text, gut, grund, kosten, was }], kosten, pruefungen, laeufe }
 */
export function baue(A, { W = [], guthaben = 400, saat = 1, start = null, erfahrung = {}, melde = null } = {}) {
  const B = new Baumeisterin({ saat, erfahrung }), meiden = new Set(), spur = []; let kosten = 0, n = 0, laeufe = 0, S = start, leer = 0; const test = W.length ? (x) => { const e = eigenerTest(A, x.P, W); B.kosten.sonde += e.kosten; return e.fern; } : null;
  while (kosten < guthaben && leer < 12) { const buch = B.buch.length, x = B.entwirf(A, { laeufe: 150, start: S, meiden, test }); laeufe += x.laeufe; kosten = B.kosten.schnell + B.kosten.sonde + n * PRUEFUNG; if (x.offen) { S = null; leer++; continue; } if (kosten + PRUEFUNG > guthaben) break; const p = pruefe(A, x.P); n++; kosten += PRUEFUNG; const e = { P: x.P, text: bauplantext(x.P), gut: p.gut, grund: p.gruende[0] || null, kosten: Math.round(kosten), laeufe, aenderungen: B.buch.slice(buch).map((b) => [b.was, b.grund]) }; spur.push(e); melde?.({ geprueft: n, laeufe, kosten: Math.round(kosten), gut: p.gut, grund: e.grund, text: e.text }); if (p.gut) return { geschafft: true, P: x.P, spur, kosten: Math.round(kosten), pruefungen: n, laeufe, erfahrung: B.erf }; meiden.add(kennung(x.P)); S = x.P; }
  return { geschafft: false, P: spur.at(-1)?.P || null, spur, kosten: Math.round(kosten), pruefungen: n, laeufe, erfahrung: B.erf };
}
/** „Was, wenn …?“: erst ihre Vorhersage mit dem schnellen Rechner und ihren Werkzeugen, dann die unabhängige Prüfung mit Verlauf */
export function wasWenn(A, P, W = []) { const f = pruefeBauplan(P, A); if (f) return { baubar: false, grund: f }; const r = simuliere(A, P, { zyklen: 1 }), u = beurteile(A, r.V), t = eigenerTest(A, P, W), p = pruefe(A, P, { mitVerlauf: true }); return { baubar: true, vorhersage: { haelt: u.gut && !t.beanstandet.length, grund: u.gruende[0] || (t.beanstandet[0] ? [0, `ihr Werkzeug warnt: ${t.beanstandet[0].art || werkzeugWort(t.beanstandet[0])}`, 0] : null) }, urteil: { gut: p.gut, gruende: p.gruende }, verlauf: p.verlauf, arbeit: p.arbeit }; }
/** Bis zu welcher Last hält die Maschine? Einmal nach ihrer Vorhersage, einmal wirklich */
export function grenzlast(A, P, W = [], { bis = 3, schritte = 11 } = {}) { const such = (ok) => { let u = 0.2 * A.masse, o = bis * A.masse; if (!ok(A.masse)) o = A.masse; else u = A.masse; if (ok(o)) return o; for (let i = 0; i < schritte; i++) { const m = (u + o) / 2; if (ok(m)) u = m; else o = m; } return u; }; return { erwartet: such((m) => { const Q = { ...A, masse: m }, r = simuliere(Q, P); return beurteile(Q, r.V).gut && !eigenerTest(Q, P, W).beanstandet.length; }), wirklich: such((m) => pruefe({ ...A, masse: m }, P).gut) }; }
export { bauplantext, kennung };
