// Prüfwerkzeuge, die GENESIS selbst schreibt. Ein Werkzeug ist ein kleines Python-Programm: ein Versuch unter bestimmten Bedingungen, eine Größe aus dem Messverlauf und eine Grenze. Es sagt eine bestimmte Art des Scheiterns voraus.
//
// Von mir sind die Messkanäle, die Umformungen und die Auswertungen. Welche Größe unter welcher Bedingung etwas verrät und wo die Grenze liegt, findet sie an ihren eigenen bezahlten Prüfungen. Behalten wird ein Werkzeug nur,
// wenn es die Fehlschläge kürzer beschreibt, als sie einzeln aufzuzählen, und wenn es danach auf Fällen recht behält, die es nicht kannte.
import { G, kennwerte } from './bauplan.js';
import { simuliere } from './simulator.js';
const l2 = Math.log2;
/** Versuchsbedingungen: Name, Einstellung, Kosten in Einheiten (1 = ein schneller Lauf wie bestellt) */
export const BEDINGUNG = Object.freeze([['wie bestellt', {}], ['5 % mehr Last', { lastfaktor: 1.05 }], ['5 % weniger Last', { lastfaktor: 0.95 }], ['halber Zeitschritt', { dt: 0.025 }], ['zurück und zweiter Hub', { zyklen: 2 }], ['zweiter Hub mit 5 % mehr Last', { zyklen: 2, lastfaktor: [1, 1.05] }]]);
export const kostenBed = (A, i) => { const o = BEDINGUNG[i][1], hub = A.hubzeit + A.haltezeit; return ((o.zyklen > 1 ? 2 * hub + 2 * A.hubzeit : hub) / (o.dt || 0.05)) / 140; };
export const SIGNAL = Object.freeze({ hoehe: "v['hoehe']", tempo: "v['tempo']", moment: "v['moment']", drehzahl: "v['drehzahl']", zug: "v['zug']", arbeit: "v['arbeit']", abweichung: "[h - s for h, s in zip(v['hoehe'], v['soll'])]", leistung: "[m * w for m, w in zip(v['moment'], v['drehzahl'])]", 'zug je gegengewicht': "[z / a['gegenlast'] for z in v['zug']]", 'zug je last': "[z / a['lastkraft'] for z in v['zug']]", 'abweichung je weg': "[(h - s) / a['weg'] for h, s in zip(v['hoehe'], v['soll'])]", 'abweichung je toleranz': "[(h - s) / a['toleranz'] for h, s in zip(v['hoehe'], v['soll'])]" });
export const FORM = Object.freeze({ roh: null, betrag: '[abs(y) for y in x]', änderung: '[p - q for p, q in zip(x[1:], x)]' });
export const FENSTER = Object.freeze({ alles: null, halten: "a['hubzeit'] <= t <= a['hubzeit'] + a['haltezeit']", danach: "t > a['hubzeit'] + a['haltezeit']", anfang: 't < 0.4' });
export const WERT = Object.freeze({ max: 'max(x)', min: 'min(x)', letzter: 'x[-1]', spanne: 'max(x) - min(x)', mittel: 'sum(x) / len(x)' });
const SI = Object.keys(SIGNAL), FO = Object.keys(FORM), FE = Object.keys(FENSTER), WE = Object.keys(WERT);
export const MERKMALE = []; for (let s = 0; s < SI.length; s++) for (let f = 0; f < FO.length; f++) for (let w = 0; w < FE.length; w++) for (let r = 0; r < WE.length; r++) MERKMALE.push([s, f, w, r]);
/** Was das Werkzeug außer dem Verlauf wissen darf: der Auftrag und zwei Kräfte aus dem eigenen Bauplan */
export const umstand = (A, P) => { const K = kennwerte(P); return { weg: A.hoehe, toleranz: A.toleranz.hoehe, hubzeit: A.hubzeit, haltezeit: A.haltezeit, gegenlast: K.gg ? K.gg * G : null, lastkraft: (A.masse + K.haken) * G * ((A.neigung ?? 1) + (A.roll ?? 0)) }; };
export const messung = (A, P, i) => simuliere(A, P, BEDINGUNG[i][1]).V;
/** Alle Größen einer Messung. NaN: gibt es hier nicht */
export function groessen(V, a) {
  const n = V.zeit.length, Q = new Float64Array(MERKMALE.length), S = [V.hoehe, V.tempo, V.moment, V.drehzahl, V.zug, V.arbeit, V.hoehe.map((h, i) => h - V.soll[i]), V.moment.map((m, i) => m * V.drehzahl[i]), a.gegenlast ? V.zug.map((z) => z / a.gegenlast) : null, V.zug.map((z) => z / a.lastkraft), V.hoehe.map((h, i) => (h - V.soll[i]) / a.weg), V.hoehe.map((h, i) => (h - V.soll[i]) / a.toleranz)]; let k = 0;
  for (const s of S) for (let f = 0; f < 3; f++) { const x = !s ? null : f === 0 ? s : f === 1 ? s.map(Math.abs) : s.slice(1).map((y, i) => y - s[i]), nx = x ? x.length : 0; for (let w = 0; w < 4; w++) { let mx = -Infinity, mn = Infinity, su = 0, c = 0, l = NaN; for (let i = 0; i < nx; i++) { const t = V.zeit[i]; if (w === 1 ? t < a.hubzeit || t > a.hubzeit + a.haltezeit : w === 2 ? t <= a.hubzeit + a.haltezeit : w === 3 ? t >= 0.4 : false) continue; const y = x[i]; if (y > mx) mx = y; if (y < mn) mn = y; su += y; c++; l = y; } if (!c) { Q[k++] = NaN; Q[k++] = NaN; Q[k++] = NaN; Q[k++] = NaN; Q[k++] = NaN; } else { Q[k++] = mx; Q[k++] = mn; Q[k++] = l; Q[k++] = mx - mn; Q[k++] = su / c; } } } void n; return Q;
}
/** Das Werkzeug als Python */
export function werkzeugText(W, name = 'pruefwerkzeug') { const [s, f, w, r] = MERKMALE[W.m], Z = [`def ${name}(v, a):  # v: Messkanäle des Versuchs „${BEDINGUNG[W.b][0]}“, a: Auftrag und Kräfte`]; if (SI[s] === 'zug je gegengewicht') Z.push("    if not a['gegenlast']: return False"); Z.push(`    x = ${SIGNAL[SI[s]]}`); if (FORM[FO[f]]) Z.push(`    x = ${FORM[FO[f]]}`); if (FENSTER[FE[w]]) Z.push(`    x = [y for y, t in zip(x, v['zeit']) if ${FENSTER[FE[w]]}]`); Z.push(`    return bool(x) and ${WERT[WE[r]]} ${W.r > 0 ? '>' : '<'} ${Number(W.g.toPrecision(6))}`); return Z.join('\n'); }
export const werkzeugWort = (W) => { const [s, f, w, r] = MERKMALE[W.m]; return `${WE[r]} von ${FO[f] === 'roh' ? '' : `${FO[f]} von `}${SI[s]}${FE[w] === 'alles' ? '' : ` (${FE[w]})`} ${W.r > 0 ? '>' : '<'} ${Number(W.g.toPrecision(4))} im Versuch „${BEDINGUNG[W.b][0]}“`; };
export const schlaegtAn = (W, Q) => { const x = Q[W.m]; return x === x && (W.r > 0 ? x > W.g : x < W.g); };
/** Kosten in Bit, ein Werkzeug hinzuschreiben */
export const LAENGE = l2(BEDINGUNG.length) + l2(MERKMALE.length) + 1 + 5;
const code = (n, k) => { if (!n) return 0; let s = l2(n + 1); for (let i = 1; i <= k; i++) s += l2((n - k + i) / i); return s; };
/**
 * Sucht das Werkzeug, das die Fälle einer Fehlerart am kürzesten beschreibt.
 *   F  Fälle: { Q: [Größen je Bedingung], ja: scheiterte auf diese Art } · preis: Aufschlag in Bit für Bedingungen, die bei jeder Anwendung Geld kosten
 * @returns {{ b, m, r, g, gewinn: gesparte Bit, treffer, fehlalarm }} | null
 */
export function erfinde(F, { bedingungen = BEDINGUNG.map((_, i) => i), genug = 0, verworfen = new Set(), preis = null } = {}) {
  const N = F.length, J = F.filter((f) => f.ja).length; if (J < 3 || N - J < 3) return null; const alt = code(N, J); let best = null; const I = new Int32Array(N);
  for (const b of bedingungen) for (let m = 0; m < MERKMALE.length; m++) { let n = 0; for (let i = 0; i < N; i++) { const x = F[i].Q[b][m]; if (x === x) I[n++] = i; } if (n < N * 0.3) continue; const R = I.subarray(0, n), w = (i) => F[i].Q[b][m]; const S = Array.from(R).sort((x, y) => w(x) - w(y)); let ju = 0; const jr = S.reduce((s, i) => s + (F[i].ja ? 1 : 0), 0); if (w(S[0]) === w(S[n - 1])) continue;
    for (let i = 0; i < n - 1; i++) { if (F[S[i]].ja) ju++; if (w(S[i]) === w(S[i + 1])) continue; const g = (w(S[i]) + w(S[i + 1])) / 2; for (const r of [1, -1]) { if (verworfen.has(`${b}.${m}.${r}`)) continue; const an = r > 0 ? n - i - 1 : i + 1, tr = r > 0 ? jr - ju : ju; if (tr < 4 || tr * N < J * an * 1.02) continue; const neu = code(an, tr) + code(N - an, J - tr) + LAENGE + (preis?.[b] ?? 0),  d = alt - neu; if (d > genug && (!best || d > best.gewinn + 1e-9)) best = { b, m, r, g, gewinn: d, treffer: tr, fehlalarm: an - tr, von: J, n: N }; } } }
  return best;
}
export { SI, FO, FE, WE };
