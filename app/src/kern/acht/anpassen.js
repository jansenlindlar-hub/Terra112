// Eine Regel verwenden, prüfen, möglichst klein verändern und verallgemeinern. Der funktionierende Teil bleibt stehen; gesucht wird nur, was davor, danach oder an der Schwelle anders sein muss.
// Gezählt wird jeder ausgeführte Rechenschritt, auch in verworfenen Versuchen.
import { GRIFFE, schritte } from '../sechs/lex/griffe.js';
import { art, gleich, wuerfel } from '../sechs/lex/loeser.js';
import { fuehreAus } from './maschine.js';
const js = JSON.stringify, X0 = { x: 0 };
/** Zähler für einen Vorgang. Ist die Grenze erreicht, wird jeder weitere Schritt abgelehnt */
export const konto = (grenze = 1e5) => ({ n: 0, grenze, geprueft: 0 });
/** Setzt für die erste Eingabe etwas anderes ein */
export const vor = (p, a) => ('x' in p ? (p.x === 0 ? a : p) : p.args ? { ...p, args: p.args.map((q) => vor(q, a)) } : p);
/**
 * Inhalt einer Regel: ein festes Programm { p } oder ein Schema { kern, schritt, offen }. Beim Schema wird der Schritt g-mal vor den Kern geschaltet. g ist die offene Stelle, die jeder Empfänger selbst bestimmt
 */
export const einsetzen = (I, g = I.offen?.vorgabe ?? 0) => { if (!I.kern) return I.p; let a = X0; for (let i = 0; i < g; i++) a = vor(I.schritt, a); return vor(I.kern, a); };
/** Ausführen mit Zähler. Neben den vorhandenen Griffen gibt es hier „sonst“: das Erste, und wenn davon nichts übrig bleibt, das Zweite (in Python: a or b). „bau“ ist ein selbst gebauter Rechenschritt der Elementarmaschine */
function laufe(p, ein, k) { if ('x' in p) return ein[p.x]; if ('c' in p) return p.c; if ((k.n += 1) > k.grenze) throw new Error('Grenze erreicht'); if (p.op === 'sonst') { let a; try { a = laufe(p.args[0], ein, k); } catch { a = []; } return a?.length ? a : laufe(p.args[1], ein, k); } const a = p.args.map((q) => laufe(q, ein, k)); if (p.op === 'bau') return fuehreAus(p.P, a, k); const f = GRIFFE[p.op].f; return p.je ? a[0].map((z) => { k.n++; return f(z, ...a.slice(1)); }) : f(...a); }
/** Ein selbst gebautes Programm als Rechenschritt der gemeinsamen Sprache; n: Zahl der Eingaben */
export const alsSchritt = (P, n = 1) => ({ op: 'bau', P, args: Array.from({ length: n }, (_, i) => ({ x: i })) });
/** Schritt mit Schutz: Er wird nur gemacht, solange etwas übrig bleibt */
export const geschuetzt = (S) => ({ op: 'sonst', args: [S, X0] });
export function rechne(p, x, k) { if (k.n >= k.grenze) return undefined; try { const y = laufe(p, x, k); return y === undefined || y === null || (typeof y === 'number' && !Number.isFinite(y)) ? undefined : typeof y === 'boolean' ? +y : y; } catch { return undefined; } }
const eins = (a, b) => a !== undefined && b !== undefined && gleich(typeof a === 'boolean' ? +a : a, typeof b === 'boolean' ? +b : b);
/** Stimmt das Programm an allen Beispielen? Bricht beim ersten Widerspruch ab */
export const stimmt = (p, B, k) => { k.geprueft++; for (const b of B) if (!eins(rechne(p, b.x, k), b.y)) return false; return true; };
/** Welche Werte der offenen Stelle passen zu den Beispielen? */
export function bestimme(I, B, k) { if (!I.kern) return stimmt(I.p, B, k) ? [null] : []; const L = []; for (let g = I.offen.von; g <= I.offen.bis; g++) if (stimmt(einsetzen(I, g), B, k)) L.push(g); return L; }
/* ── Die kleinste Korrektur ─────────────────────────────────── */
const o1 = (op, je) => ({ op, ...(je ? { je: true } : {}), args: [X0] }), paar = (op) => ({ op, je: true, args: [{ op: 'paare', args: [X0] }] });
/** Umwandlungen einer Reihe in eine Reihe: ein Blickwechsel vor der eigentlichen Rechnung */
export const BLICKE = [paar('groesstes'), paar('kleinstes'), paar('summe'), paar('mittel'), o1('differenzen'), o1('betrag'), o1('laufsumme'), o1('umkehren'), o1('sortieren'), o1('verschiedene'), { op: 'ab', args: [X0, { c: 1 }] }, { op: 'bisauf', args: [X0, { c: 1 }] }, { op: 'plus', args: [X0, { c: 1 }] }, { op: 'minus', args: [X0, { c: 1 }] }, { op: 'mal', args: [X0, { c: 2 }] }];
const NACH = { z: [{ op: 'plus', args: [X0, { c: 1 }] }, { op: 'minus', args: [X0, { c: 1 }] }, { op: 'mal', args: [X0, { c: 2 }] }, { op: 'geteilt', args: [X0, { c: 2 }] }, o1('betrag'), o1('quadrat')], f: BLICKE.filter((b) => !['mal', 'plus', 'minus'].includes(b.op)).concat([o1('laufsumme')]) };
const TAUSCH = { groesser: ['groessergleich'], groessergleich: ['groesser'], kleiner: ['kleinergleich'], kleinergleich: ['kleiner'], groesstes: ['kleinstes'], kleinstes: ['groesstes'], summe: ['mittel'], erste: ['letzte'], letzte: ['erste'] };
/** Alle Fassungen, in denen genau eine Stelle ausgetauscht ist */
export function* getauscht(p) { if (p.op === 'bau') { for (let i = 0; i < p.P.k.length; i++) { const q = p.P.k[i], neu = q[0] === '>' ? ['>=', ...q.slice(1)] : q[0] === '>=' ? ['>', ...q.slice(1)] : q[0] === 'max' ? ['min', ...q.slice(1)] : q[0] === 'min' ? ['max', ...q.slice(1)] : null; const L = neu ? [neu] : q[0] === 'c' ? [['c', q[1] + 1], ['c', q[1] - 1]] : []; for (const n of L) yield { ...p, P: { ...p.P, k: p.P.k.map((w, j) => (j === i ? n : w)) } }; } } if (!p.args) { if ('c' in p && typeof p.c === 'number') { yield { c: p.c + 1 }; yield { c: p.c - 1 }; } return; } for (const o of TAUSCH[p.op] || []) if (GRIFFE[o]) yield { ...p, op: o }; for (let i = 0; i < p.args.length; i++) for (const q of getauscht(p.args[i])) yield { ...p, args: p.args.map((a, j) => (j === i ? q : a)) }; }
/** Kandidaten in fester Reihenfolge vom kleinsten Eingriff zum größeren */
function* eingriffe(p, aus) { for (const S of BLICKE) yield { art: 'davor', S, p: vor(p, S) }; for (const S of BLICKE) if (S.op !== 'sortieren' && S.op !== 'umkehren') yield { art: 'davor, mit Schutz', S: geschuetzt(S), p: vor(p, geschuetzt(S)) }; for (const q of getauscht(p)) yield { art: 'Schwelle', p: q }; for (const T of NACH[aus] || []) yield { art: 'danach', T, p: vor(T, p) }; for (const S of BLICKE) for (const S2 of BLICKE) yield { art: 'davor', S: vor(S2, S), p: vor(p, vor(S2, S)) }; for (const S of BLICKE) for (const T of NACH[aus] || []) yield { art: 'beides', S, T, p: vor(T, vor(p, S)) }; }
/** Ein paar feste Eingaben, an denen Gleiches erkannt wird: Zwei Eingriffe mit denselben Antworten zählen als einer */
const proben = (B) => { const O = []; for (const x of einfache(B)) { O.push(x); if (O.length >= 24) break; } return O; };
/** Sucht die kleinsten Eingriffe, mit denen die Regel zu allen Beispielen passt. @returns {{ L: Eingriffe, k }} */
export function korrigiere(p, B, k = konto(2e5), { hoechstens = 12 } = {}) { const y = B[0]?.y, aus = Array.isArray(y) ? 'f' : 'z', L = []; if (!Array.isArray(B[0]?.x?.[0])) return { L, k }; for (const e of eingriffe(p, aus)) { if (k.n >= k.grenze || L.length >= hoechstens) break; if (stimmt(e.p, B, k)) { const s = js(B.map((b) => 0) && proben(B).map((x) => rechne(e.p, x, k) ?? null)); const da = L.find((l) => l.s === s); if (da) continue; L.push({ ...e, s, schritte: schritte(e.p) }); } } return { L, k }; }
/* ── Verallgemeinern ────────────────────────────────────────── */
/** Gilt eine Regel einmal unverändert und einmal mit demselben vorgeschalteten Schritt, liegt nahe: Wie oft er vorgeschaltet wird, ist die offene Stelle. Für jede Zahl über eins bleibt das eine Vermutung, bis ein Fall sie bestätigt */
export const verallgemeinere = (I, S, { bis = 4, name = 'wie oft' } = {}) => ({ kern: I.kern || I.p, schritt: S, offen: { name, von: 0, bis, vorgabe: 0 }, ein: I.ein, aus: I.aus });
/** Was bedeutet die offene Stelle? Sie probiert es an den einfachsten Reihen aus: zwei Einsen mit immer mehr Nullen dazwischen */
export function deute(I, k) { const L = []; for (let g = I.offen.von; g <= I.offen.bis; g++) { let l = 0; const p = einsetzen(I, g), eine = rechne(p, [[1], 0], k); while (l < 9 && eins(rechne(p, [[1, ...Array(l + 1).fill(0), 1], 0], k), eine)) l++; L.push(l); } const treu = L.every((l, i) => l === i + I.offen.von); return { L, treu, text: treu ? 'so viele leise Werte dürfen zwischen zwei Stellen liegen, ohne sie zu trennen' : null }; }
/* ── Die unterscheidende Frage ──────────────────────────────── */
/** Kleine, erlaubte Eingaben, vom kürzesten zum längeren: Reihen aus zwei Werten unter und über der Grenze, danach Ausschnitte der Beispiele */
export function* einfache(B, saat = 1) { const rest = B[0].x.slice(1), g = typeof rest[0] === 'number' ? rest[0] : 0, W = B.flatMap((b) => b.x[0]).filter((v) => typeof v === 'number'), tief = W.filter((v) => v <= g).sort((a, b) => b - a)[0] ?? g, hoch = W.filter((v) => v > g).sort((a, b) => a - b)[0] ?? g + 1; for (let n = 1; n <= 5; n++) for (let m = 0; m < 1 << n; m++) yield [Array.from({ length: n }, (_, i) => ((m >> (n - 1 - i)) & 1 ? hoch : tief)), ...rest]; const r = wuerfel(saat); for (let i = 0; i < 60; i++) { const b = B[Math.floor(r() * B.length)].x[0], a = Math.floor(r() * b.length); yield [b.slice(a, a + 2 + Math.floor(r() * 7)), ...rest]; } }
/** Kürzeste Eingabe, an der sich zwei Erklärungen widersprechen. @returns {{ x, sagt: [Antworten] } | null} */
export function unterscheide(P, B, k, schon = new Set(B.map((b) => js(b.x)))) { if (P.length < 2) return null; for (const x of einfache(B)) { if (schon.has(js(x))) continue; const Y = P.map((p) => rechne(p, x, k)); if (Y[0] === undefined) continue; if (Y.some((y) => y !== undefined && !eins(y, Y[0]))) return { x, sagt: Y }; } return null; }
/** Passt die Regel schon von ihrer Form her? Gleiche Zahl von Eingaben, gleiche Arten */
export function form(I, B) { const e = I.ein || [], x = B[0]?.x || []; if (e.length !== x.length) return false; const A = x.map(art), Y = art(B[0].y); return e.every((w, i) => w === A[i] || ((w === 'z' || w === 'n') && (A[i] === 'n' || A[i] === 'z')) || (w === 'f' && (A[i] === 'f' || A[i] === 'leer'))) && (I.aus === Y || ((I.aus === 'z' || I.aus === 'n') && (Y === 'n' || Y === 'z'))); }
export { eins, schritte };
