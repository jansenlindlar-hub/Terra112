// P: wie eine Welt entscheidet, was sie als Nächstes untersucht, und wie sie daraus eine neue Welt baut.
//
// P ist ein kleines Programm aus geprüften Bausteinen, reine Daten, ohne eine einzige Aussage über eine bestimmte Welt. Es läuft vor jeder Entscheidung einmal durch:
//
//   ['sammle', Muster]                Versuchspläne nach einem Muster vorschlagen
//   ['bewerte', Ausdruck]             jedem Plan einen Wert geben (Sprache des Kerns über den Merkmalen x0 …)
//   ['behalte', n]                    nur die n besten weiter ansehen
//   ['wenn', Ausdruck, [..], [..]]    nach einem Zwischenergebnis verzweigen (nur Merkmale der Lage)
//   ['wiederhole', n, [..]]           begrenzt wiederholen
//   ['gründe', Entwurf]               für die behaltenen Pläne Kindwelten erschaffen und deren Antwort als neuen Wert nehmen
//   ['übe', Entwurf, [[..],[..]]]     mehrere Haltungen: Welche passt zu dieser Welt? Eine leere Schwester probt jede in Welten, gebaut aus dem, was die Mutter schon herausfand; die beste gilt eine Weile
//   ['frage', Thema]                  ein Gesuch ins Netz geben
//   ['tu', wie]                       den besten Plan ausführen: ganz · bis zur Überraschung · nur den ersten Schritt
//   ['halt']                          aufhören
//
// Ein Muster beschreibt einen Versuch in Rollen statt in Nummern: Z die Tat, die in der gerade strittigen Unterscheidung gezählt wird, R die Tat, die sie zurücksetzt, Y eine Tat, die
// etwas ablesen kann, X irgendeine Tat, F ein frischer Anfang, Q eine ganze Frage, wie diese Welt sie stellt, als Versuch ausgeführt. Jede Rolle darf mehrmals nacheinander stehen, fest oft oder „m-mal“, so oft wie die strittige Unterscheidung verlangt.
//
// verdacht: Gewichte für 24 Arten von Unterscheidungen (merker.js). Mit welcher Art eigenen Irrtums rechne ich zuerst? Danach werden abweichende Welten gebaut.

import { groesse, gueltig, lesbar } from '../sprache.js';
import { KLASSEN, klassenName } from './merker.js';

export const ROLLEN = ['F', 'Z', 'R', 'Y', 'X', 'Q'], MALE = [1, 2, 3, 4, 'm', 'm+1', 'm-1'];
export const MERKMALE = ['Kosten', 'Streit', 'Zweifel', 'Bedarf', 'Neuland', 'Danach', 'Rest', 'Offen', 'Vielfalt', 'Ruhe', 'Länge', 'Vorsprung', 'Widerspruch', 'Würfel', 'Klärung'];
export const NUR_LAGE = new Set([6, 7, 8, 9, 11, 12, 13]);                   // was schon feststeht, bevor ein Plan gewählt ist
export const GRENZEN = Object.freeze({ schritte: 24, muster: 12, folge: 6, ausdruck: 21, tief: 3, wieder: 3, plaene: 6, welten: 8, dauer: 24, haltungen: 4, probe: 96 });
const WAHRHEIT = ['streit', 'zweifel', 'beides'], TU = ['ganz', 'überraschung', 'schritt'];

/** Prüft ein Verfahren von außen. Nur bekannte Bausteine, begrenzte Größe, begrenzte Wiederholung, Zahlen in engen Grenzen. @returns {string|null} Grund der Ablehnung */
export function pruefeP(P) {
  if (!P || typeof P !== 'object' || !Array.isArray(P.schritte) || !Array.isArray(P.verdacht) || P.verdacht.length !== KLASSEN) return 'Form'; if (!P.verdacht.every((v) => Number.isFinite(v) && v >= 0 && v <= 64)) return 'Verdacht';
  let n = 0, m = 0, tu = 0; const A = (t, lage) => gueltig(t, null, { ein: MERKMALE.length, max: GRENZEN.ausdruck }) && (!lage || [...JSON.stringify(t).matchAll(/"x(\d+)"/g)].every((x) => NUR_LAGE.has(Number(x[1])))), ganz = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
  const geh = (L, tief) => { if (!Array.isArray(L) || tief > GRENZEN.tief) return 'Tiefe'; for (const s of L) { if (++n > GRENZEN.schritte || !Array.isArray(s)) return 'Länge'; let f = null; switch (s[0]) {
    case 'sammle': if (++m > GRENZEN.muster * (tief ? 2 : 1)) return 'Muster'; f = pruefeMuster(s[1]); break; case 'bewerte': if (!A(s[1])) f = 'Ausdruck'; break; case 'behalte': if (!ganz(s[1], 1, 64)) f = 'Zahl'; break; case 'wenn': f = !A(s[1], true) ? 'Bedingung' : geh(s[2], tief + 1) || geh(s[3], tief + 1); break;
    case 'wiederhole': f = !ganz(s[1], 1, GRENZEN.wieder) ? 'Wiederholung' : geh(s[2], tief + 1); break; case 'gründe': { const e = s[1]; if (!e || !ganz(e.plaene, 1, GRENZEN.plaene) || !ganz(e.welten, 1, GRENZEN.welten) || !ganz(e.dauer, 2, GRENZEN.dauer) || !WAHRHEIT.includes(e.wahrheit) || !(e.anteil === undefined || e.anteil === 'reich')) f = 'Entwurf'; break; }
    case 'übe': { const e = s[1]; f = !e || !ganz(e.welten, 1, GRENZEN.welten) || !ganz(e.dauer, 8, GRENZEN.probe) || !ganz(e.gilt, 10, 400) || !ganz(e.ab, 0, 400) || !Array.isArray(s[2]) || s[2].length < 2 || s[2].length > GRENZEN.haltungen ? 'Übung' : s[2].map((z) => geh(z, tief + 1)).find(Boolean) || null; break; }
    case 'frage': if (typeof s[1] !== 'string' || s[1].length > 24) f = 'Thema'; break; case 'tu': tu++; if (!TU.includes(s[1])) f = 'Tat'; break; case 'halt': break; default: f = 'Baustein'; } if (f) return f; } return null; };
  return geh(P.schritte, 0) || (tu ? null : 'keine Tat');
}
export function pruefeMuster(M) { return Array.isArray(M) && M.length >= 1 && M.length <= GRENZEN.folge && M.every((x) => Array.isArray(x) && ROLLEN.includes(x[0]) && MALE.includes(x[1]) && !((x[0] === 'F' || x[0] === 'Q') && x[1] !== 1)) && M.some((x) => x[0] !== 'F') && !M.some((x, i) => i && x[0] === 'F' && M[i - 1][0] === 'F') ? null : 'Muster'; }

/** Aus dem Baum wird eine flache Liste mit Sprüngen: So kann eine Welt mitten im Verfahren schlafen gehen und genau dort weitermachen */
export function flach(P) { const C = []; const geh = (L) => { for (const s of L) { if (s[0] === 'wenn') { const i = C.length; C.push(['sprung0', s[1], 0]); geh(s[2]); const j = C.length; C.push(['sprung', 0]); C[i][2] = C.length; geh(s[3]); C[j][1] = C.length; } else if (s[0] === 'übe') { const i = C.length; C.push(['übe', s[1], [], 0]); const E = []; for (const z of s[2]) { C[i][2].push(C.length); geh(z); E.push(C.length); C.push(['sprung', 0]); } C[i][3] = C.length; for (const j of E) C[j][1] = C.length; } else if (s[0] === 'wiederhole') for (let i = 0; i < s[1]; i++) geh(s[2]); else C.push(s); } }; geh(P.schritte); return C; }

const gleich = (v = 1) => Array(KLASSEN).fill(v);
/** P0: die Art von GENESIS II+. Unter einzelnen Taten und Paaren die Frage, bei der sich die Erklärungen am stärksten widersprechen, geteilt durch ihren Preis; bei Einigkeit etwas Unbekanntes */
export const P0 = Object.freeze({ name: 'P0', mutter: null, verdacht: gleich(), schritte: [['sammle', [['X', 1]]], ['sammle', [['X', 1], ['X', 1]]], ['bewerte', ['durch', ['plus', 'x1', ['mal', 'x4', 0.02]], 'x0']], ['tu', 'überraschung']] });

/** In gewöhnlichem Deutsch */
const MAL = (n) => (n === 1 ? '' : n === 'm' ? ' m-mal' : n === 'm+1' ? ' (m+1)-mal' : n === 'm-1' ? ' (m−1)-mal' : ` ${n}-mal`);
export const musterText = (M) => M.map(([r, n]) => `${r}${MAL(n)}`).join(', ');
export const ausdruckText = (t) => lesbar(t, null, MERKMALE);
export function verfahrenText(P) {
  const L = [], geh = (S, e) => { for (const s of S) { const z = '  '.repeat(e); switch (s[0]) { case 'sammle': L.push(`${z}schlage Versuche vor: ${musterText(s[1])}`); break; case 'bewerte': L.push(`${z}bewerte sie mit ${ausdruckText(s[1])}`); break; case 'behalte': L.push(`${z}behalte die ${s[1]} besten`); break; case 'wenn': L.push(`${z}wenn ${ausdruckText(s[1])} > 0:`); geh(s[2], e + 1); if (s[3].length) { L.push(`${z}sonst:`); geh(s[3], e + 1); } break; case 'wiederhole': L.push(`${z}${s[1]}-mal:`); geh(s[2], e + 1); break;
    case 'gründe': L.push(`${z}gründe je ${s[1].welten} Kindwelten für die ${s[1].plaene} besten Versuche, jede ${s[1].dauer} Schritte lang, gebaut aus ${{ streit: 'den strittigen Erklärungen', zweifel: 'der besten Erklärung mit einem Irrtum darin', beides: 'strittigen Erklärungen und eingebauten Irrtümern' }[s[1].wahrheit]}${s[1].anteil ? ', mit einem großen Anteil am Topf, damit sie selbst gründen können' : ''}`); break; case 'übe': L.push(`${z}übe in je ${s[1].welten} Welten aus dem bisher Gefundenen, ${s[1].dauer} Schritte lang mit leerem Gedächtnis, welche Haltung passt (ab Augenblick ${s[1].ab}, gilt ${s[1].gilt}):`); s[2].forEach((q, i) => { L.push(`${z}  Haltung ${i + 1}:`); geh(q, e + 2); }); break; case 'frage': L.push(`${z}frage im Netz nach: ${s[1]}`); break; case 'tu': L.push(`${z}tu den besten${{ ganz: ' und führe ihn ganz aus', überraschung: ', solange die Vorhersage stimmt', schritt: ', aber nur den ersten Schritt' }[s[1]]}`); break; default: L.push(`${z}höre auf`); } } }; geh(P.schritte, 0);
  const V = P.verdacht.map((v, i) => [v, i]).filter(([v]) => v !== 1).sort((a, b) => b[0] - a[0]); if (V.length) L.push(`rechne zuerst mit diesen eigenen Irrtümern: ${V.filter(([v]) => v > 1).slice(0, 6).map(([v, i]) => `${klassenName(i)} (×${String(Number(v.toFixed(1))).replace('.', ',')})`).join('; ') || 'keine besonders'}`); return L.join('\n');
}
/** Knoten im Programm: das Maß für Größe und für „kleinste Änderung“ */
export const umfangP = (P) => { let n = 0; const geh = (S) => { for (const s of S) { n++; if (s[0] === 'sammle') n += s[1].length; else if (s[0] === 'bewerte') n += groesse(s[1]); else if (s[0] === 'wenn') { n += groesse(s[1]); geh(s[2]); geh(s[3]); } else if (s[0] === 'wiederhole') geh(s[2]); else if (s[0] === 'gründe') n += 4; else if (s[0] === 'übe') { n += 4; s[2].forEach(geh); } } }; geh(P.schritte); return n; };
/** Was hat sich geändert? Zeilen, die nur in einer der beiden Fassungen stehen */
export function unterschied(A, B) { const a = verfahrenText(A).split('\n'), b = verfahrenText(B).split('\n'); return { weg: a.filter((x) => !b.includes(x)).map((x) => x.trim()), neu: b.filter((x) => !a.includes(x)).map((x) => x.trim()) }; }
