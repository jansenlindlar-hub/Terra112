// Versuch A: Kann GENESIS eine verborgene Regel entdecken? Drei Schalter, eine Lampe; sie darf nur drücken und hinsehen.
import { ergruende, lage } from '../../app/src/kern/versuche.js';
import { Raum, feld, lesbar, rechne, werte, zufall } from '../../app/src/kern/sprache.js';
import { REGELN, REGELN_ABSCHLUSS, stimmt, umwelt } from './mechaniken.mjs';

const N = ['Schalter 1', 'Schalter 2', 'Schalter 3', 'Griffe'];
const aus = (t, f, U) => { const R = new Raum(1), l = lage(f, U.zeichen, U.wirkt), v = rechne(t, l.map((x, i) => feld(R, i === 3 ? 'l' : 'z', [x])), R); return v ? (werte(R, v)[0] ? 1 : 0) : -1; };
const kurz = (x, U) => ({ art: x.art, wie: x.wie, versuche: x.versuche.length, griffe: x.griffe, ueberrascht: x.versuche.filter((v) => v.ueberrascht).length, ausdruck: x.ausdruck ? lesbar(x.ausdruck, null, N) : null, richtig: x.ausdruck ? stimmt(x.ausdruck, U, aus) : null });
/** abschluss: die zurückgehaltenen Regeln statt der bekannten */
export function verborgen(saat, { abschluss = false } = {}) {
  const r = zufall(saat * 19 + 3), R = Object.keys(abschluss ? REGELN_ABSCHLUSS : REGELN), O = { regeln: [], uebertragung: [], unentscheidbar: null, protokoll: null }; for (const k of R) { const rollen = [0, 1, 2].sort(() => r() - 0.5), o = { regel: k }; for (const w of ['klug', 'zufall']) { const U = umwelt(k, rollen), t = performance.now(), x = ergruende(U, { wahl: w, r: zufall(saat * 7 + 1) }); o[w] = { ...kurz(x, U), ms: Math.round(performance.now() - t) }; if (w === 'klug' && (!O.protokoll || x.versuche.length > O.protokoll.versuche.length)) O.protokoll = { regel: k, versuche: x.versuche.map((v) => ({ folge: v.folge, wozu: v.wozu, glaubte: v.glaubte, sagte: v.erwartet, sah: v.sah, ueberrascht: !!v.ueberrascht, erklaerungen: v.erklaerungen })), ergebnis: o[w] }; } O.regeln.push(o); }
  // Dieselbe Struktur hinter anderen Zeichen; vertraute Zeichen, hinter denen plötzlich eine andere Regel steckt
  const P = abschluss ? [['undungleich', 'odernicht'], ['einsundlang', 'geradeschritte'], ['zuletztundan', 'undungleich']] : [['undoder', 'undnicht'], ['und', 'oder']]; for (const [k, anders] of P) { const U0 = umwelt(k, [0, 1, 2]), A = ergruende(U0); if (!A.ausdruck) continue; const G = [{ t: A.ausdruck, zeichen: [1, 2, 3] }]; for (const [n, U] of [['gleiche Struktur, andere Zeichen', umwelt(k, [2, 0, 1], { zeichen: [7, 8, 9] })], ['vertraute Zeichen, gleiche Regel', umwelt(k, [0, 1, 2])], ['vertraute Zeichen, andere Regel', umwelt(anders, [0, 1, 2])]]) O.uebertragung.push({ gelernt: k, lage: n, ohne: kurz(ergruende(U), U), mit: kurz(ergruende(U, { gedaechtnis: G }), U) }); }
  { const U = umwelt(abschluss ? 'keiner' : 'und', [0, 1, 2], { gekoppelt: [0, 1, 2] }), x = ergruende(U); O.unentscheidbar = { art: x.art, grund: x.grund, moeglich: (x.moeglich || []).slice(0, 4).map((t) => lesbar(t, null, N)), trennt: x.trennt || null, versuche: x.versuche.length }; } return O;
}
