// Vom Fund der einen zum Werkzeug der anderen. Weitergegeben wird eine Erinnerung (welche Vorgeschichten man auseinanderhalten muss), nicht die Antwort. Wofür sie gut ist, bestimmt der Empfänger an seinen eigenen Beispielen und Proben.
//   Beleg        zwei Vorgeschichten, die verwechselt wurden, und die Fortsetzung, nach der sie verschieden enden
//   Vorschrift   die kleinste Maschine, die beide auseinanderhält (zerfall.js), ohne Antworten
//   Rezept       die ganze Maschine des Senders mit Antworten
// Fremde Namen: rollenverteilung() probiert, welches eigene Zeichen welche Rolle spielt. Zeichen, die in der Vorlage überall dasselbe bewirken, sind eine Rolle; „tut nichts“ ist immer erlaubt.
import { alsZahl } from './konto.js';
import { rollen } from './zerfall.js';
/** Lässt sich mit diesem Speicher jedes eigene Beispiel erklären, wenn sie die Antworten selbst festlegt? Zählt Widersprüche; bricht nach hoechstens ab */
export function eigeneEntscheidung(zg, D, hoechstens = 0) { const Y = new Array(D.length).fill(null); let streit = 0; for (const b of zg.B) { zg.konto.zahle(b.w.length + 1, 'fremde Vorschrift'); let z = 0; for (const c of b.w) z = D[z][alsZahl(c)]; if (Y[z] === null) Y[z] = b.y; else if (Y[z] !== b.y && ++streit > hoechstens) return { Y, streit, passt: false }; } return { Y, streit, passt: streit === 0 }; }
/** Zustände, zu denen kein Beispiel führt, fragt sie in der eigenen Welt nach */
export function fuelle(zg, D, Y) { const U = new Array(D.length).fill(null), Q = [0]; U[0] = ''; for (const s of Q) for (let x = 0; x < zg.k; x++) { const t = D[s][x]; if (U[t] === null) { U[t] = U[s] + x.toString(36); Q.push(t); } } return Y.map((y, s) => (y !== null || U[s] === null ? y ?? 0 : zg.f(U[s], 'fremde Vorschrift'))); }
/**
 * Welche Rolle spielt welches Zeichen? Beispiele mit wenigen verschiedenen Zeichen kommen zuerst; beim ersten Widerspruch wird umgekehrt. Alles kostet, höchstens grenze.
 * Y: Antworten der Vorlage gelten mit (Rezept), sonst legt sie die Entscheidung selbst fest. → { D, Y, wahl } in den eigenen Zeichen oder null
 */
export function rollenverteilung(zg, D, { grenze = 3000, Y = null } = {}) {
  const k = zg.k, n = D.length, R = rollen(D).filter((r) => !r.neutral).map((r) => r.f); R.push(Array.from({ length: n }, (_, s) => s)); const B = zg.B.map((b) => ({ ...b, z: [...b.w].map(alsZahl), m: new Set(b.w).size })).sort((a, b) => a.m - b.m || a.w.length - b.w.length), W = new Array(k).fill(-1), L = Y ? [...Y] : new Array(n).fill(null), K = zg.konto.teil(Math.min(grenze, zg.konto.rest)); let versuche = 0; K.zahle(B.length * 2, 'rollen');
  const geh = (i) => { if (i === B.length) return true; const b = B[i], offen = [...new Set(b.z)].filter((x) => W[x] < 0), setze = (j) => { if (j === offen.length) { K.zahle(b.z.length + 1, 'rollen'); let z = 0; for (const x of b.z) z = R[W[x]][z]; const alt = L[z]; if (alt !== null && alt !== b.y) return false; L[z] = b.y; if (geh(i + 1)) return true; if (!Y) L[z] = alt; return false; } for (let q = 0; q < R.length; q++) { W[offen[j]] = q; versuche++; if (setze(j + 1)) return true; } W[offen[j]] = -1; return false; }; return setze(0); };
  let gut = false, leer = false; try { gut = geh(0); } catch (x) { if (!x.leer) throw x; leer = true; } if (!gut) return { passt: false, versuche, leer }; for (let x = 0; x < k; x++) if (W[x] < 0) W[x] = R.length - 1; if (R.length > 1 && W.every((q) => q === R.length - 1)) return { passt: false, versuche, leer: false }; return { passt: true, D: Array.from({ length: n }, (_, s) => W.map((q) => R[q][s])), Y: L, wahl: [...W], versuche };
}
