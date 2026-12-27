// Verborgene Mechanismen für Versuch A. Sie gehören dem Prüfer; GENESIS bekommt nur griffe, zeichen, wirkt (was ein Griff an den Schaltern sichtbar
// bewegt) und tu(). s: Stellungen, f: Griffe in der Reihenfolge, a b c: welcher Schalter welche Rolle spielt
import { zufall } from '../../app/src/kern/sprache.js';
export const REGELN = {
  und: ([a, b], s) => s[a] && s[b], oder: ([a, b], s) => s[a] || s[b], ungleich: ([a, b], s) => s[a] !== s[b], ohne: ([a, b], s) => s[a] && !s[b], mehrheit: (_, s) => s[0] + s[1] + s[2] >= 2, ungerade: (_, s) => (s[0] + s[1] + s[2]) % 2 === 1, genauzwei: (_, s) => s[0] + s[1] + s[2] === 2,
  einer: ([a], s) => s[a], letzter: ([a], s, f) => f.length > 0 && f[f.length - 1] === a, undoder: ([a, b, c], s) => (s[a] && s[b]) || s[c], drittel: (_, s, f) => f.length % 3 === 0 && f.length > 0, lange: (_, s, f) => f.length >= 3, gleicheStellung: ([a, b], s) => s[a] === s[b], undnicht: ([a, b, c], s) => s[a] && s[b] && !s[c],
};
/** Erst im Abschluss gebraucht; beim Entwickeln nie gelöst */
export const REGELN_ABSCHLUSS = {
  odernicht: ([a, b], s) => s[a] || !s[b], keiner: (_, s) => !s[0] && !s[1] && !s[2], hoechstenseiner: (_, s) => s[0] + s[1] + s[2] <= 1, zuletztundan: ([a, b], s, f) => f.length > 0 && f[f.length - 1] === a && !!s[b], geradeschritte: ([a], s, f) => f.length % 2 === 0 && !!s[a], undungleich: ([a, b, c], s) => !!s[a] && s[b] !== s[c], kurz: (_, s, f) => f.length <= 2, einsundlang: ([a], s, f) => !!s[a] && f.length >= 2,
};
/** Eine Umwelt. zeichen: Zahlen, die für die Griffe stehen; gekoppelt: zwei Schalter hängen mechanisch zusammen */
export function umwelt(regel, rollen, { zeichen = [1, 2, 3], gekoppelt = null, laenge = 4 } = {}) {
  const wirkt = gekoppelt ? [[gekoppelt[0], gekoppelt[1]], [gekoppelt[2]]] : [[0], [1], [2]], z = gekoppelt ? zeichen.slice(0, 2) : zeichen; let griffe = 0, versuche = 0; const f = REGELN[regel] || REGELN_ABSCHLUSS[regel], lampe = (F) => { const s = [0, 0, 0], g = []; for (const x of F) { for (const i of wirkt[x]) s[i] ^= 1; g.push(x); } return f(rollen, s, g) ? 1 : 0; };
  return { griffe: wirkt.map((_, i) => i), zeichen: z, wirkt, laenge, tu(F) { versuche++; griffe += F.length; return F.length ? F.map((_, i) => lampe(F.slice(0, i + 1))) : [lampe([])]; }, zaehler: () => ({ griffe, versuche }), wahrheit: lampe };
}
/** Prüft eine Erklärung an allen Folgen, auch an längeren als den geübten */
export function stimmt(ausdruck, U, rechneAus, laenge = 5) { let L = [[]], n = 0; for (let i = 0; i < laenge; i++) { L = L.flatMap((f) => U.griffe.map((g) => [...f, g])); for (const f of L) { n++; if (rechneAus(ausdruck, f, U) !== U.wahrheit(f)) return false; } } return n > 0; }
export const wuerfle = (saat) => { const r = zufall(saat), K = Object.keys(REGELN), k = K[Math.floor(r() * K.length)], p = [0, 1, 2].sort(() => r() - 0.5); return { regel: k, rollen: p }; };
