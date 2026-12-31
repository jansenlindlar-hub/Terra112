// Drei weitere Fragen an die Welt: Wie hoch ist die Decke? Wie weit ist die nächste feste Fläche? Ist die Sicht frei?
//
// Boden und Anstoß beantwortet jede Welt schon (world/collision.js); wer etwas Festes hineinstellt, legt seine Antwort über die bisherige. Genauso hier.
// Welten, die noch nichts davon wissen, antworten „frei“ – dann verhält sich alles wie bisher.

/** q: { decke(x, z, min, r), abstand(x, y, z, weit), strahl(a, b) } – was fehlt, wird übergangen */
export function anschluss(C, q) {
  const a = { decke: C.decke, abstand: C.abstand, strahl: C.strahl };
  C.decke = (x, z, min, r = 0.1) => Math.min(a.decke ? a.decke(x, z, min, r) : Infinity, q.decke ? q.decke(x, z, min, r) : Infinity);
  C.abstand = (x, y, z, weit) => { const w = a.abstand ? a.abstand(x, y, z, weit) : weit; return w > 0 && q.abstand ? q.abstand(x, y, z, w) : w; };
  C.strahl = (p, e) => Math.min(a.strahl ? a.strahl(p, e) : 1, q.strahl ? q.strahl(p, e) : 1); return C;
}
