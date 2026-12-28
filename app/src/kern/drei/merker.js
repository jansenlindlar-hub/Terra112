// Unterscheidungen: die kleinsten Gedächtnisse, mit denen eine Welt zwei Augenblicke auseinanderhalten kann.
//
// Eine Lernerin sieht nur einen Strom aus Taten und Zeichen. Jede Unterscheidung liest mit und hält eine kleine Zahl von 0 bis 7: „so oft X seit Y“, „X oder Y, was kam
// zuletzt“, „die Tat vor drei Schritten“. Taten und Zeichen sind bloße Nummern. Nichts hier weiß, was sie bedeuten.
//
//   ZS  zählt X, bei Y auf null, hört bei c auf        (X = immer: wie lange Y her ist)
//   ZM  zählt X, bei Y auf null, fängt nach c wieder von vorn an
//   LT  was kam zuletzt, X (1) oder Y (2)
//   VA  die Tat vor c Schritten · VO das Zeichen vor c Schritten · LO das letzte Zeichen auf die Tat X
//
// Aus diesen Grundformen setzt die Lernerin neue zusammen (Ereignisse, die selbst an einer Unterscheidung hängen, siehe lerner.js · weiter).

export const ZS = 0, ZM = 1, LT = 2, VA = 3, VO = 4, LO = 5;
export const IMMER = -1, NIE = -2;                                   // besondere Ereignisse
export const VOR = 5;                                                // so weit reichen VA und VO zurück
export const KLASSEN = 24;
const lg = Math.log2;

/** Zu welcher Art von Unterscheidung gehört sie? 24 Klassen, unabhängig davon, welche Tat gemeint ist: So weit reicht, was eine Erbin über Irrtümer wissen darf */
export function klasseVon(m, k) { const t = (e) => (e === IMMER || e === NIE ? 0 : e < k ? 1 : 2); switch (m.art) { case ZS: return t(m.x) * 3 + t(m.y); case ZM: return 9 + t(m.x) * 3 + t(m.y); case LT: return 18 + (t(m.x) - 1) + (t(m.y) - 1); case VA: return 21; case VO: return 22; default: return 23; } }
const EREIGNIS = ['immer', 'eine Tat', 'ein Zeichen'], RUECK = ['', ' seit einer Tat', ' seit einem Zeichen'];
export const klassenName = (i) => (i < 9 ? `${i < 3 ? 'Zeit' : `Zahl: ${EREIGNIS[Math.floor(i / 3)]}`}${RUECK[i % 3]}, mit Sättigung` : i < 18 ? `${i < 12 ? 'Zeit' : `Zahl: ${EREIGNIS[Math.floor((i - 9) / 3)]}`}${RUECK[(i - 9) % 3]}, im Kreis` : i < 21 ? ['Reihenfolge zweier Taten', 'Reihenfolge Tat und Zeichen', 'Reihenfolge zweier Zeichen'][i - 18] : ['eine frühere Tat', 'ein früheres Zeichen', 'das letzte Zeichen einer Tat'][i - 21]);

/** Wie viele Werte sie annehmen kann */
export const weite = (m, k, q) => (m.art === ZS ? m.c + 1 : m.art === ZM ? m.c : m.art === LT ? 3 : m.art === VA ? k + 1 : q + 1);
/** Beschreibungslänge in Bit: je einfacher, desto eher ist sie gemeint */
export function preisVon(m, k, q) { const e = lg(k + q), p = (x) => (x === NIE ? 0.5 : x === IMMER ? 1 : x >= k + q ? e + 3 : e); switch (m.art) { case ZS: return 1 + p(m.x) + p(m.y) + (m.c > 1 ? 0.6 * m.c : 0.4); case ZM: return 1.5 + p(m.x) + p(m.y) + 0.5 * m.c; case LT: return 2 + p(m.x) + p(m.y); case VA: return 2.5 + 0.6 * m.c; case VO: return 3 + 0.6 * m.c; default: return 3 + p(m.x); } }

/** Alle Grundformen für k Taten und q Zeichen, in fester Reihenfolge */
export function grundformen(k, q) {
  const L = [], n = k + q, X = [IMMER, ...Array(n).keys()], Y = [NIE, ...Array(n).keys()];
  for (const x of X) for (const y of Y) { if (x === y) continue; for (const c of [1, 2, 3, 4, 6]) if (!(x === IMMER && y === NIE && c === 1)) L.push({ art: ZS, x, y, c }); }
  for (const x of X) for (const y of Y) { if (x === y) continue; for (const c of [2, 3, 4, 5]) L.push({ art: ZM, x, y, c }); }
  for (let x = 0; x < n; x++) for (let y = x + 1; y < n; y++) L.push({ art: LT, x, y, c: 0 });
  for (let c = 1; c <= VOR; c++) L.push({ art: VA, x: IMMER, y: NIE, c }); for (let c = 1; c <= VOR; c++) L.push({ art: VO, x: IMMER, y: NIE, c }); for (let x = 0; x < k; x++) L.push({ art: LO, x, y: NIE, c: 0 }); return L;
}
/** Anfangswert in einer frischen Welt. Eine Uhr „seit Y“ steht am Anschlag, als wäre Y sehr lange her; eine Uhr ohne Y beginnt bei null */
export const anfang = (m) => (m.art === ZS && m.x === IMMER && m.y !== NIE ? m.c : 0);

/** Wie heißt sie? T, S: Namen der Taten und Zeichen, F: Namen erfundener Ereignisse */
export function merkerText(m, k, T = null, S = null, F = null) {
  const e = (x) => (x === IMMER ? 'Schritt' : x < k ? T?.[x] ?? `T${x + 1}` : F?.[x] ?? (S?.[x - k] !== undefined ? `Zeichen ${S[x - k]}` : `Z${x - k}`)), seit = m.y === NIE ? '' : ` seit ${e(m.y)}`;
  switch (m.art) { case ZS: return m.x === IMMER ? `Schritte${seit || ' seit Anfang'} bis ${m.c}` : `Zahl ${e(m.x)}${seit} bis ${m.c}`; case ZM: return m.x === IMMER ? `Schritte${seit} im ${m.c}er-Takt` : `Zahl ${e(m.x)}${seit} im ${m.c}er-Takt`; case LT: return `zuletzt ${e(m.x)} oder ${e(m.y)}`; case VA: return `Tat vor ${m.c}`; case VO: return `Zeichen vor ${m.c}`; default: return `letztes Zeichen auf ${e(m.x)}`; }
}
export const merkerSchluessel = (m) => `${m.art}.${m.x}.${m.y}.${m.c}`;
