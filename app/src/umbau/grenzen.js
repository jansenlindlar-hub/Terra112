// Feste Grenzen für alles, was in GENESIS von selbst wächst: seine Gehirne (evolve/wachstum.js) und seine eigenen Funktionen
// (evolve/spielwiese.js). Sie stehen in diesem Ordner, weil der Türsteher (tor.js) ihn als Ganzes sperrt: GENESIS darf seinen
// Quelltext umschreiben, diese Zahlen nicht.

/** Eigene Funktionen: Umläufe einer Schleife, Umläufe aller ineinandersteckenden zusammen, Parameter, Schritte im Körper */
export const SCHLEIFE = Object.freeze({ umlaeufe: 6, gesamt: 24, parameter: 4, koerper: 44 });
/**
 * Ein Gehirn: Knoten je Schicht, verborgene Schichten, Gewichte (96 000 sind gut 1,5 MB samt allem, was es zum Lernen braucht).
 * alle: Gewichte sämtlicher Gehirne zusammen. Gespeichert braucht jedes 1,33 Zeichen, und evolve/memory.js nimmt höchstens
 * 900 000 an – mehr würde stillschweigend nicht gesichert.
 */
export const NETZ = Object.freeze({ breit: 224, schmal: 8, tief: 3, gewichte: 96000, alle: 580000 });

/** Ist das eine erlaubte Zahl von Umläufen? */
export const umlaufErlaubt = (w) => Number.isInteger(w) && w >= 2 && w <= SCHLEIFE.umlaeufe;
/** Taugt h als Liste verborgener Schichten eines Netzes mit so vielen Ein- und Ausgängen? */
export function netzErlaubt(h, ein, aus) { if (!Array.isArray(h) || h.length < 1 || h.length > NETZ.tief || !h.every((x) => Number.isInteger(x) && x >= NETZ.schmal && x <= NETZ.breit)) return false; const S = [ein, ...h, aus]; let n = 0; for (let l = 0; l + 1 < S.length; l++) n += (S[l] + 1) * S[l + 1]; return n <= NETZ.gewichte; }
