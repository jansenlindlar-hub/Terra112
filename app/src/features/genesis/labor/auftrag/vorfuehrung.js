// Die Vorführung rechnet wirklich: ein eigener Kopf, getrennt vom Alltagswissen, arbeitet drei Aufträge ab. Vorgegeben sind Satz, Beispiele und ein Messgerät, das den wahren Wert liefert. Was GENESIS daraus macht, steht vorher nicht fest.
import { LEER_T, Tafelkopf } from '../../../../kern/sieben/tafeln.js';
import { eins } from '../../../../kern/sieben/kopf7.js';
import { kurztext, pythonDatei, python } from '../../../../kern/sechs/lex/sprechen.js';
import { griffeIn } from '../../../../kern/sechs/lex/griffe.js';
import { simuliere } from '../../../../kern/sechs/werkstatt/simulator.js';
import { AUFTRAG8 } from '../../../../kern/sechs/werkstatt/bauplan.js';
const laeufe = (x, y) => { let n = 0, an = false; for (const v of x) { if (v > y && !an) n++; an = v > y; } return n; }, nah = (x, y) => { const m = x.map((v) => v > y), z = m.map((v, i) => v || (m[i - 1] && m[i + 1])); let n = 0; z.forEach((v, i) => { if (v && !z[i - 1]) n++; }); return n; };
const PROBE = {
  motor: { ort: 'Bildzeile', text: 'Zähle die hellen Stellen in dieser Bildzeile.', B: [[[1, 0, 1, 0, 0]], [[0, 1, 0, 0]], [[0, 0, 0]]], f: (x) => laeufe(x, 0), einheit: 'Eins ist hell, null ist dunkel' },
  ton: { ort: 'Tonspur', text: 'Wie viele laute Stellen hat die Aufnahme? Zusammenhängende Werte über der Schwelle sind eine Stelle.', B: [[[1, 7, 8, 2, 9, 1], 5], [[2, 3, 1], 5], [[6, 7, 9], 5]], f: laeufe, einheit: 'Lautstärke und Schwelle' },
  schlag: { ort: 'Tonspur', text: 'Wie viele Schläge hört man? Zwei laute Stellen mit nur einem leisen Wert dazwischen gehören zu demselben Schlag.', B: [[[9, 1, 9, 1, 1, 9], 5], [[1, 8, 1, 1], 5]], f: nah, einheit: 'Lautstärke und Schwelle' },
};
/** Zweiter Satz: echte Messwerte aus TERRA. Der Motor läuft gerade eben in der Maschinenwerkstatt (Hub von 8 kg mit einer Gewindespindel, zu hart geregelt). Die beiden Lautstärkekurven stammen aus Sätzen, die in TERRA gesprochen werden, 20 Werte je Sekunde, 0 bis 9 */
const MASCHINE = { strang: [['spindel', 0.04]], dazu: [], steuerung: { bahn: 'rampe', fahrzeit: 0.8, kp: 1000, kd: 30, ki: 0, vor: 0, bremszeit: 0 } }, TON = [...'00112210026412430000000149876765186463176672568984222554310000'].map(Number), TON2 = [...'688121754426831431000138117610385283143479227426898762000068871006668711012189610'].map(Number);
let M = null; const messwerte = () => { if (M) return M; const m = simuliere(AUFTRAG8, MASCHINE).V.moment.slice(0, 80).map((v) => Math.round(100 * Math.abs(v)) / 100), a = (x, von, bis, g) => [x.slice(von, bis), g]; return (M = {
  motor: { ort: 'Maschinenwerkstatt', text: 'Zähle die Abschnitte, in denen der Motor über der Grenze lag.', B: [a(m, 18, 34, 1.2), a(m, 18, 60, 1.2), a(m, 0, 12, 1.2)], f: laeufe, ganz: [m, 1.2], einheit: 'Drehmoment in Newtonmetern und erlaubte Grenze' },
  ton: { ort: 'Filmstudio', text: 'Wie viele laute Abschnitte hat diese Aufnahme?', B: [a(TON, 0, 14, 2), a(TON, 20, 40, 2)], f: laeufe, ganz: [TON, 2], einheit: 'Lautstärke und Schwelle' },
  schlag: { ort: 'Filmstudio', text: 'Zähle die Sprechstücke für den Schnitt. Ein einzelner leiser Wert dazwischen trennt nicht.', B: [a(TON, 8, 20, 2), a(TON, 28, 44, 2), a(TON, 38, 62, 2)], f: nah, ganz: [TON, 2], einheit: 'Lautstärke und Schwelle', test: [[TON2, 2], [m, 1.2], [[5, 0, 5], 1], [[5, 0, 0, 5], 1]] },
}); };
let S = null, FALL = null; const js = JSON.stringify;
const loese = (K, F, grenze = 60000) => { const B = F.B.map((x) => ({ x, y: F.f(...x) })), V = []; let R = K.loese(F.text, B, { grenze }), n = 0; const erst = R.p ? { inWorten: R.inWorten, p: R.p } : null; while (R.art === 'frage' && n < 3) { const x = R.frage.x, y = F.f(...x), sagt = R.frage.wahl.map((w) => ({ y: w.y, inWorten: w.inWorten })); V.push({ x, y, sagt, daneben: !eins(R.frage.wahl[0]?.y, y), weg: R.frage.weg || 'Lesarten' }); R = K.antworte(R, y, { grenze }); n++; } return { R, erst, V, B }; };
const zeige = (K, E, F) => ({ ort: F.ort, einheit: F.einheit, text: F.text, beispiele: E.B, erst: E.erst?.inWorten || null, fragen: E.V, ergebnis: E.R.p ? kurztext(E.R.p, { werkzeuge: K.wz }) : null, schritte: E.R.schritte?.map((s) => s.text) || [], versuche: E.R.versuche });
/** Ein Schritt der Vorführung; die Schritte bauen aufeinander auf */
export function vorfuehren(schritt, { lex, grund, satz = 'einfach', saat = 3 }) {
  if (schritt === 0 || !FALL) FALL = satz === 'terra' ? messwerte() : PROBE; const ganz = (K, p, F) => { if (!F.ganz) return null; let y = null; try { y = K.rechne(p, F.ganz); } catch { /* geht nicht */ } return { x: F.ganz, y: y ?? null, wahr: F.f(...F.ganz) }; };
  if (schritt === 0 || !S) S = { K: new Tafelkopf({ lex, grund, saat, zustand: LEER_T() }), lex, grund };
  if (schritt === 0) { const E = loese(S.K, FALL.motor), a = zeige(S.K, E, FALL.motor); S.E = E; return { schritt, ...a, art: E.R.p ? 'geloest' : 'offen' }; }
  if (schritt === 1) { if (!S.E.R.p) return { schritt, art: 'offen' }; const r = S.K.nimm(S.E.R, { quelle: 'Vorführung' }), w = r.werkzeug || S.K.wz[r.erfahrung.p.op]; S.w = w?.id; S.K.ruhe({ budget: 0, kerne: false }); S.text = js(S.K.zustand()); const T = (FALL.motor.ganz ? [FALL.motor.ganz, [[1.3, 0.2, 1.4, 1.5, 0.1], 1.2], [[0.5, 0.7], 1.2]] : [[[1, 1, 1, 1]], [[1, 1, 0, 1]], [[]]]).map((x) => { let y; try { y = S.K.rechne(S.E.R.p, x); } catch { y = null; } return { x, y: y ?? null, wahr: FALL.motor.f(...x) }; }); return { schritt, name: w?.name || 'Werkzeug', python: w ? pythonDatei(w, S.K.wz) : python(S.E.R.p, { probe: FALL.motor.B[0], K: (q, x) => S.K.rechne(q, x) }).code, proben: T, byte: S.text.length, tafel: S.K.uebersicht()[0]?.name }; }
  if (schritt === 2) { const K = new Tafelkopf({ lex, grund, saat, zustand: JSON.parse(S.text) }), L = new Tafelkopf({ lex, grund, saat, zustand: LEER_T() }), E = loese(K, FALL.ton), O = loese(L, FALL.ton); S.K2 = K; S.E2 = E; const mit = E.R.p ? griffeIn(E.R.p).some((q) => K.wz[q.op]) : false; return { schritt, ...zeige(K, E, FALL.ton), ganz: E.R.p ? ganz(K, E.R.p, FALL.ton) : null, werkzeugBenutzt: mit, ohne: { versuche: O.R.versuche, fragen: O.V.length, geloest: !!O.R.p } }; }
  if (schritt === 3) {
    const K = S.K2, w = K.wz[S.w], F = FALL.schlag, A = F.ganz ? [...F.B, F.ganz] : F.B, B = A.map((x) => ({ x, y: F.f(...x) })), rechne = (p, x) => { try { return K.rechne(p, x) ?? null; } catch { return null; } }, alt = w ? B.map((b) => rechne(w.p, b.x)) : [], passt = B.every((b, i) => eins(alt[i], b.y)), P = F.test || [[[9, 1, 9], 5], [[9, 1, 1, 9], 5], [[1, 9, 9, 1, 9, 1, 9], 5]], pruefe = (p) => P.map((x) => ({ x, y: p ? rechne(p, x) : null, wahr: F.f(...x) })), gut = (T) => T.every((t) => eins(t.y, t.wahr));
    let E = loese(K, F, F.ganz ? 60000 : 40000), test = pruefe(E.R.p), g = E.R.p ? ganz(K, E.R.p, F) : null, ok = !!E.R.p && gut(test) && (!g || eins(g.y, g.wahr)), vorher = null;
    // Fällt der erste Weg an der ganzen Aufnahme oder an den Gegenproben durch, bekommt sie die Messung dazu und sucht noch einmal gründlicher
    if (!ok && F.ganz) { vorher = { ergebnis: E.R.p ? kurztext(E.R.p, { werkzeuge: K.wz }) : null, ganz: g, test }; const falsch = test.filter((t) => !eins(t.y, t.wahr))[0], F2 = { ...F, B: [...F.B, F.ganz, ...(falsch && g && eins(g.y, g.wahr) ? [falsch.x] : [])] }; E = loese(K, F2, 120000); P.push([TON.slice(20, 58), 3]); test = pruefe(E.R.p); g = E.R.p ? ganz(K, E.R.p, F) : null; ok = !!E.R.p && gut(test) && (!g || eins(g.y, g.wahr)); }
    if (!ok) K.offenLassen(F.text, E.R.B.map((b) => ({ x: b.x, y: b.y })), { f: E.R.p }); const mit = E.R.p ? griffeIn(E.R.p).filter((q) => q.op === S.w).length : 0;
    return { schritt, ...zeige(K, E, F), altesWerkzeug: w?.name, altesErgebnis: B.map((b, i) => ({ x: b.x, y: alt[i] ?? null, wahr: b.y })), altesPasst: passt, vorher, ganz: g, test, gelungen: !!ok, werkzeugBenutzt: mit, offen: K.z.offen.length };
  }
  return null;
}
