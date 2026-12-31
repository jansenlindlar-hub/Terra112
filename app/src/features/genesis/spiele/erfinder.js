// Der Spielerfinder: GENESIS denkt sich Spiele aus, die es noch nicht gab.
//
// Ein Spiel ist ein kurzes Erbgut (partie.js). Der Erfinder würfelt welche, verändert und kreuzt die besseren und lässt jedes viele Male
// durchspielen, von Robotern, die verschieden gut sind (roboter.js): einer, der nur herumläuft, ein Anfänger, ein Könner. Behalten wird
// nur, was sich messen lässt:
//   Können zählt      der Könner gewinnt klar öfter als der Zufall
//   Hoffnung bleibt   der Anfänger gewinnt manchmal
//   es bleibt offen   die Führung wechselt, und am Schluss ist es knapp
//   es passt          40 bis 120 Sekunden, es passiert laufend etwas, aber nicht zu viel
//   es ist neu        kein Spiel dieser Welt ist ihm ähnlich
// Wie viele Punkte zum Sieg reichen, wird nicht geraten, sondern aus Probeläufen berechnet.
//
// Reine Rechnung, kein three.js, kein DOM: läuft im Rechenfaden (werk.js) und unter node --test. Alles kommt aus der Startzahl.

import { klemm, streu, wuerfel } from './bahn.js';
import { FORMEN, GEGNER, KINDER, LAEUFE, MUSTER, Partie, ZIELE } from './partie.js';
import { Roboter } from './roboter.js';

/** Was zu welcher Tätigkeit passt: Anzahl, Gangarten, Tempo, Wert, Nachwuchs, und welche Gestalten die Dinge haben können (bilder.js) */
export const ARTEN = {
  sammeln: { n: [4, 13], lauf: ['ruht', 'ruht', 'kreist', 'wandert', 'springt'], v: [0.6, 2.6], wert: [1, 3], neu: [0.6, 5], bild: ['tropfen', 'beere', 'stern', 'feder', 'kristall'] },
  fangen: { n: [1, 4], lauf: ['flieht', 'flieht', 'springt', 'wandert'], v: [2.6, 4.7], wert: [2, 5], neu: [0.4, 2.5], bild: ['falter', 'irrlicht', 'luftfisch', 'huepfling'] },
  tragen: { n: [2, 6], lauf: ['ruht', 'ruht', 'wandert'], v: [0.5, 1.8], wert: [2, 4], neu: [1, 5], bild: ['beere', 'kristall', 'ei', 'laterne'] },
  schieben: { n: [1, 4], lauf: ['ruht'], v: [1, 1], wert: [2, 5], neu: [0.8, 3], bild: ['murmel', 'knolle', 'riesenei'] },
  treffen: { n: [2, 4], lauf: ['ruht'], v: [1, 1], wert: [2, 4], neu: [0.6, 2.5], bild: ['nuss', 'zapfen'] },
  takt: { n: [3, 6], lauf: ['ruht'], v: [0.8, 4.4], wert: [1, 3], neu: [1, 1], bild: ['klangstein', 'klangbluete'] },
  halten: { n: [1, 2], lauf: ['ruht', 'wandert', 'kreist'], v: [0.5, 1.6], wert: [1, 2], neu: [1, 1], bild: ['lichtkreis', 'hexenring'] },
  meiden: { n: [1, 6], lauf: ['kreist', 'wandert', 'jagt', 'springt', 'ruht'], v: [0.9, 3.5], wert: [1, 1], neu: [1, 1], bild: ['dornigel', 'nesselqualle', 'distel', 'schatten'] },
};
const nimm = (r, L) => L[Math.floor(r() * L.length) % L.length], zw = (r, a, b) => a + (b - a) * r(), ganz = (r, a, b) => a + Math.floor(r() * (b - a + 1)), rund = (x, n = 2) => Number(x.toFixed(n));
const HAUPT = KINDER.filter((k) => k !== 'meiden');

function dingAus(r, k) { const A = ARTEN[k]; return { k, n: ganz(r, ...A.n), lauf: nimm(r, A.lauf), v: rund(zw(r, ...A.v)), wert: ganz(r, ...A.wert), neu: rund(zw(r, ...A.neu), 1), steigt: ['sammeln', 'tragen', 'fangen'].includes(k) && r() < 0.18, bild: nimm(r, A.bild) }; }

/** Ein Spiel, frei gewürfelt */
export function wuerfle(r) {
  const k1 = nimm(r, HAUPT), dinge = [dingAus(r, k1)]; if (r() < 0.3) { const k2 = nimm(r, HAUPT.filter((k) => k !== k1)); dinge.push(dingAus(r, k2)); } if (r() < 0.55) dinge.push(dingAus(r, 'meiden'));
  return pruefeSpiel({ feld: { form: nimm(r, FORMEN), r: rund(zw(r, 9, 16.5), 1), h: ganz(r, 0, 6), hr: rund(zw(r, 0.75, 1.7)), muster: nimm(r, MUSTER), saat: ganz(r, 1, 9999) }, dinge, gegner: { n: ganz(r, 0, 3), art: nimm(r, GEGNER), v: rund(zw(r, 0.86, 1)) }, ziel: { art: nimm(r, ZIELE), n: 10 }, wertung: { folge: r() < 0.25, eile: r() < 0.25, verlust: nimm(r, [0, 0.25, 0.5]) }, dauer: ganz(r, 50, 105) });
}

const zahl = (x, a, b, d) => { x = Number(x); return Number.isFinite(x) ? klemm(x, a, b) : d; }, aus = (x, L, d = L[0]) => (L.includes(x) ? x : d);
/** Bringt jedes Erbgut, auch ein fremdes oder kaputtes, in eine Form, die sich spielen lässt. @returns {object} */
export function pruefeSpiel(g) {
  const f = g?.feld || {}, L = []; for (const d of (Array.isArray(g?.dinge) ? g.dinge : []).slice(0, 4)) { const k = aus(d?.k, KINDER, null); if (!k || L.length >= 3 || L.some((x) => x.k === k)) continue; const A = ARTEN[k]; L.push({ k, n: Math.round(zahl(d.n, ...A.n, A.n[0])), lauf: aus(d.lauf, A.lauf), v: rund(zahl(d.v, ...A.v, A.v[0])), wert: Math.round(zahl(d.wert, 1, A.wert[1], A.wert[0])), neu: rund(zahl(d.neu, ...A.neu, A.neu[0]), 1), steigt: !!d.steigt && ['sammeln', 'tragen', 'fangen'].includes(k), bild: aus(d.bild, A.bild) }); } if (!L.some((d) => d.k !== 'meiden')) { const A = ARTEN.sammeln; L.unshift({ k: 'sammeln', n: 7, lauf: 'ruht', v: A.v[0], wert: 1, neu: 2, steigt: false, bild: 'tropfen' }); } L.sort((a, b) => (a.k === 'meiden') - (b.k === 'meiden'));
  const G = { feld: { form: aus(f.form, FORMEN), r: rund(zahl(f.r, 8.5, 17, 12), 1), h: Math.round(zahl(f.h, 0, 7, 3)), hr: rund(zahl(f.hr, 0.7, 1.8, 1.1)), muster: aus(f.muster, MUSTER), saat: Math.round(zahl(f.saat, 1, 9999, 7)) }, dinge: L, gegner: { n: Math.round(zahl(g?.gegner?.n, 0, 3, 2)), art: aus(g?.gegner?.art, GEGNER), v: rund(zahl(g?.gegner?.v, 0.8, 1.02, 0.95)) }, ziel: { art: aus(g?.ziel?.art, ZIELE), n: Math.round(zahl(g?.ziel?.n, 1, 400, 10)) }, wertung: { folge: !!g?.wertung?.folge, eile: !!g?.wertung?.eile, verlust: aus(g?.wertung?.verlust, [0, 0.25, 0.5]) }, dauer: Math.round(zahl(g?.dauer, 40, 115, 75)) };
  // Was zusammengehört: ohne Mitspieler kein Wettstreit, ohne Gefahr kein Verlust, und wer nur jagt, sammelt nicht mit
  const gefahr = L.some((d) => d.k === 'meiden') || (G.gegner.n > 0 && G.gegner.art !== 'gleich'), allein = G.gegner.n === 0 || G.gegner.art === 'jaeger'; if (G.gegner.n === 0) G.gegner.art = 'gleich'; if (G.gegner.art === 'jaeger') G.gegner.n = Math.min(2, G.gegner.n); if (G.ziel.art === 'leben' && !gefahr) G.ziel.art = 'zuerst'; if (allein && (G.ziel.art === 'punkte' || G.ziel.art === 'zuerst')) G.ziel.art = 'quote'; if (!allein && G.gegner.art === 'gleich' && G.ziel.art === 'quote') G.ziel.art = 'zuerst'; if (!gefahr || G.ziel.art === 'leben') G.wertung.verlust = 0; if (G.ziel.art === 'leben') { G.wertung.eile = G.wertung.folge = false; if (L.length > 1 && L.at(-1).k === 'meiden') L.splice(1, L.length - 2); G.ziel.n = Math.round(klemm(G.ziel.n, 4, 30)); }
  { const W = L.filter((d) => d.k !== 'meiden'), t = W.reduce((a, d) => { let b = d.wert; while (b) [a, b] = [b, a % b]; return a; }, 0); if (t > 1 && !W.some((d) => d.steigt)) for (const d of W) d.wert /= t; } return G;
}

/** Eine kleine Veränderung (oder zwei) */
export function aendere(r, G) {
  const g = structuredClone(G), n = r() < 0.4 ? 2 : 1; for (let i = 0; i < n; i++) { const d = nimm(r, g.dinge), A = ARTEN[d.k]; switch (ganz(r, 0, 13)) {
    case 0: g.feld.form = nimm(r, FORMEN); break; case 1: g.feld.r += zw(r, -3, 3); break; case 2: g.feld.h = ganz(r, 0, 7); g.feld.muster = nimm(r, MUSTER); break; case 3: g.feld.saat = ganz(r, 1, 9999); break; case 4: d.n += ganz(r, -2, 2); break; case 5: d.lauf = nimm(r, A.lauf); break; case 6: d.v += zw(r, -1, 1); break; case 7: d.wert = ganz(r, ...A.wert); d.steigt = r() < 0.3; break; case 8: g.gegner.n = ganz(r, 0, 3); break; case 9: g.gegner.art = nimm(r, GEGNER); break; case 10: g.ziel.art = nimm(r, ZIELE); break; case 11: g.wertung[nimm(r, ['folge', 'eile'])] = r() < 0.5; g.wertung.verlust = nimm(r, [0, 0.25, 0.5]); break; case 12: g.dauer += ganz(r, -18, 18); break;
    default: if (g.dinge.length > 1 && r() < 0.5) g.dinge.splice(ganz(r, 0, g.dinge.length - 1), 1); else { const frei = KINDER.filter((k) => !g.dinge.some((x) => x.k === k)); g.dinge.push(dingAus(r, nimm(r, frei))); } } } return pruefeSpiel(g);
}
/** Zwei Spiele kreuzen: Feld und Regeln vom einen, Dinge gemischt */
export function mische(r, A, B) { const D = [...A.dinge, ...B.dinge].filter(() => r() < 0.62); return pruefeSpiel({ feld: r() < 0.5 ? A.feld : B.feld, dinge: structuredClone(D.length ? D : A.dinge), gegner: r() < 0.5 ? A.gegner : B.gegner, ziel: r() < 0.5 ? A.ziel : B.ziel, wertung: r() < 0.5 ? A.wertung : B.wertung, dauer: Math.round((A.dauer + B.dauer) / 2) }); }

// ─────────────────────────────────────────────────────────────── Wie anders ist es? ──

/** Merkmale eines Spiels als Zahlen, um Spiele miteinander zu vergleichen */
export function merkmale(G) {
  const V = []; for (const k of KINDER) { const d = G.dinge.find((x) => x.k === k); V.push(d ? 1 : 0); } const D = G.dinge.filter((d) => d.k !== 'meiden')[0]; for (const l of LAEUFE) V.push(D.lauf === l ? 0.55 : 0); const M = G.dinge.find((d) => d.k === 'meiden'); for (const l of LAEUFE) V.push(M?.lauf === l ? 0.35 : 0); for (const f of FORMEN) V.push(G.feld.form === f ? 0.22 : 0); for (const z of ZIELE) V.push(G.ziel.art === z ? 0.6 : 0); for (const a of GEGNER) V.push(G.gegner.n && G.gegner.art === a ? 0.5 : 0); V.push(G.gegner.n * 0.16, G.wertung.folge ? 0.3 : 0, G.wertung.eile ? 0.25 : 0, G.wertung.verlust * 0.5, (G.feld.r - 12) / 12, Math.log2(D.n) * 0.12, G.feld.h * 0.05); return V.map((x) => rund(x));
}
/** 0: dasselbe Spiel … 1: ganz anders */
export function abstand(A, B) { let s = 0; for (let i = 0; i < A.length; i++) s += (A[i] - (B[i] ?? 0)) ** 2; return Math.min(1, Math.sqrt(s) / 2.1); }

// ────────────────────────────────────────────────────────────────────── Probespielen ──

const DT = 1 / 14;
/** Eine Partie ohne Bild. k: wie gut der Erste ist, kg: wie gut die anderen sind. @returns was daran zu messen war */
export function probe(G, saat, k, kg = 0.5) {
  const P = new Partie(G, saat, [new Roboter(k, saat * 3 + 1), ...Array.from({ length: G.gegner.n }, (_, i) => new Roboter(kg + (i - 1) * 0.07, saat * 5 + i + 2))], true); let warS = 0, spaet = 0, stand = 0, tz = G.dauer * 0.72; while (P.ende === null) { const w = P.wechsel; P.schritt(DT); if (P.t > G.dauer * 0.65 && P.wechsel > w) spaet++; if (!warS && P.t >= tz) { warS = 1; stand = P.vorn; } if (P.t > 200) break; }
  const A = P.A, ich = A[0], mit = A.filter((a) => !a.jagd), best = Math.max(0, ...mit.slice(1).map((a) => a.p)), hoch = Math.max(ich.p, best, 1); let knapp = 0; switch (G.ziel.art) { case 'punkte': knapp = Math.abs(ich.p - best) <= Math.max(1.01, hoch * 0.17) || (warS && P.ende >= 0 && P.ende !== stand) ? 1 : 0; break; case 'zuerst': { const s = mit.map((a) => a.p).sort((a, b) => b - a); knapp = (s[1] ?? 0) >= G.ziel.n * 0.72 ? 1 : 0; break; } case 'quote': knapp = P.ende === 0 ? (P.t > G.dauer * 0.62 ? 1 : 0) : ich.p >= G.ziel.n * 0.7 ? 1 : 0; break; default: knapp = mit.length > 1 ? (mit.filter((a) => a.leben >= 1).length >= 1 && P.t > 30 ? 1 : 0) : ich.leben <= 1 ? 1 : 0; }
  return { sieg: P.ende === 0 ? 1 : P.ende === -2 ? 0.5 : 0, t: P.t, p: ich.p, best, wechsel: P.wechsel, spaet, knapp, ereig: P.ereig + P.treffer * 0.5, treffer: P.treffer, weg: ich.weg };
}
const mitte = (L) => { const s = [...L].sort((a, b) => a - b), n = s.length; return n ? (n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; }, schnitt = (L, f) => L.reduce((s, x) => s + f(x), 0) / Math.max(1, L.length);

/** Wie viele Punkte sollen reichen? Ein paar Partien ohne Ende zeigen, was in der Zeit zu holen ist. Gibt false zurück, wenn dabei nichts herauskommt */
function* eiche(G, saat) {
  if (G.ziel.art === 'punkte') return true; if (G.ziel.art === 'leben') { const L = []; for (let i = 0; i < 4; i++) { const e = probe({ ...G, ziel: { art: 'leben', n: 1e9 } }, saat + i * 17, 0.6); L.push(e.p / Math.max(20, e.t)); yield; } G.ziel.n = Math.round(klemm(mitte(L) * 26, 4, 30)); return true; } const g = { ...G, ziel: { art: G.ziel.art, n: 1e9 } }, P = (k, i) => { const e = probe(g, saat + i * 17, k); return e; }; const schoen = (n) => (n > 24 ? Math.round(n / 5) * 5 : Math.max(2, Math.round(n)));
  if (G.ziel.art === 'zuerst') { const L = []; for (let i = 0; i < 5; i++) { const e = P(0.5, i); L.push(Math.max(e.p, e.best)); yield; } const m = mitte(L); if (m < 3) return false; G.ziel.n = schoen(m * 0.74); } else { const A = [], K = []; for (let i = 0; i < 5; i++) { A.push(P(0.25, i).p); yield; K.push(P(0.95, i + 9).p); yield; } const a = mitte(A), k = mitte(K); if (k < 3 || k < a * 1.12) return false; G.ziel.n = schoen(a + (k - a) * 0.42); } return true;
}

/** Punkte zwischen 0 und 1: ganz gut zwischen b und c, nichts mehr unter a oder über d */
const trapez = (x, a, b, c, d) => (x <= a || x >= d ? 0 : x < b ? (x - a) / (b - a) : x > c ? (d - x) / (d - c) : 1);

/**
 * Spielt ein Spiel oft durch und benotet es. gegen: Merkmale aller bisherigen Spiele dieser Welt
 * @returns {{ gut: boolean, note: number, mass: object }} note 0 … 10
 */
export function* bewerte(G, { saat = 1, gegen = [], n = 26 } = {}) {
  const m = merkmale(G), neu = gegen.length ? Math.min(...gegen.map((v) => abstand(m, v))) : 1; if (neu < 0.16) return { gut: false, note: 0, warum: 'gab es schon', mass: { neu: rund(neu) } }; if (!(yield* eiche(G, saat))) return { gut: false, note: 0, warum: 'nichts zu holen', mass: { neu: rund(neu) } };
  const K = [], A = [], Z = [], reihe = function* (L, k, a, b) { for (let i = a; i < b; i++) { L.push(probe(G, saat * 7 + i * 13 + (k < 0 ? 400 : k > 0.6 ? 0 : 200), k)); yield; } }, sieg = (L) => schnitt(L, (e) => e.sieg);
  // Zuerst wenige Partien: Was da schon durchfällt, kostet keine Zeit mehr
  const v = Math.min(8, n); yield* reihe(K, 0.95, 0, v); yield* reihe(Z, -1, 0, 5); const nein = (warum) => ({ gut: false, note: 0, warum, mass: { K: rund(sieg(K)), Z: rund(sieg(Z)), neu: rund(neu) } }); if (sieg(K) < 0.45) return nein('zu schwer'); if (sieg(Z) > 0.5) return nein('reines Glück'); const d0 = schnitt(K, (e) => e.t); if (d0 < 24) return nein('zu kurz'); yield* reihe(A, 0.28, 0, v); if (sieg(A) > 0.9) return nein('zu leicht'); if (sieg(A) < 0.02 && v >= 8 && G.ziel.art === 'quote') return nein('hoffnungslos'); yield* reihe(K, 0.95, v, n); yield* reihe(A, 0.28, v, n); yield* reihe(Z, -1, 5, Math.max(6, Math.round(n * 0.5))); const E = []; yield* reihe(E, 0.55, 40, 40 + Math.round(n * 0.7));
  const alle = [...K, ...A, ...E], allein = G.gegner.n === 0 || G.gegner.art === 'jaeger', M = { K: sieg(K), A: sieg(A), Z: sieg(Z), dauer: schnitt([...A, ...E], (e) => e.t), wechsel: schnitt(E, (e) => e.wechsel), knapp: schnitt([...A, ...E], (e) => e.knapp), dichte: schnitt(alle, (e) => (e.ereig / e.t) * 10), neu, klar: 1 - 0.16 * Math.max(0, G.dinge.length - 1) - 0.07 * ((G.wertung.folge ? 1 : 0) + (G.wertung.eile ? 1 : 0) + (G.wertung.verlust ? 1 : 0) + (G.dinge.some((d) => d.steigt) ? 1 : 0)) };
  const T = { gesellig: G.gegner.n ? 1 : 0.72, koennen: trapez(M.K, 0.5, 0.74, 0.97, 1.2) * trapez(M.K - M.Z, 0.3, 0.62, 2, 3), hoffnung: trapez(M.A, 0.05, 0.2, 0.52, 0.78), dauer: trapez(M.dauer, 34, 50, 95, 122), offen: 0.55 * M.knapp + 0.45 * (allein ? M.knapp : trapez(M.wechsel, 0.2, 1.8, 9, 26)), dichte: trapez(M.dichte, 0.8, 2.2, 9, 20), neu: trapez(M.neu, 0.12, 0.42, 2, 3), klar: klemm(M.klar, 0, 1) };
  const note = 10 * T.koennen ** 0.24 * T.hoffnung ** 0.2 * T.dauer ** 0.12 * T.offen ** 0.2 * T.dichte ** 0.08 * T.neu ** 0.1 * T.klar ** 0.06 * T.gesellig ** 0.2, gut = M.K >= 0.62 && M.K - M.Z >= 0.42 && M.A >= 0.1 && M.A <= 0.66 && M.dauer >= 40 && M.dauer <= 120 && (allein ? M.knapp >= 0.34 : M.wechsel >= 0.9 && M.knapp >= 0.25) && M.neu >= 0.22;
  return { gut, note: rund(note), mass: Object.fromEntries(Object.entries(M).map(([k, x]) => [k, rund(x)])) };
}

/**
 * Erfindet ein Spiel für einen Ort. m: { seed, gegen: [Merkmale früherer Spiele], ahnen: [Erbgut guter Spiele dieser Welt], versuche, mind: so viele Entwürfe sieht er sich auf jeden Fall an, soll: gewünschte Tätigkeit (sonst frei),
 *   nah: eine neue Fassung von ahnen[0] statt etwas ganz anderem }
 * @returns {{ spiel, mass, note, probiert, gruende }|null}
 */
export function* erfinde({ seed = 1, gegen = [], ahnen = [], versuche = 110, mind = 40, soll = null, nah = false, n = 26 } = {}) {
  const r = wuerfel(streu(`spiel/${seed}`)), pool = [], gruende = {}, alle = ahnen.map(pruefeSpiel); let probiert = 0, best = null; const passt = (g) => !soll || g.dinge.some((d) => d.k === soll);
  while (probiert < versuche) {
    let g; const q = r(); if (nah && alle.length) g = aendere(r, pool.length > 2 && q < 0.6 ? nimm(r, pool).g : q < 0.8 ? alle[0] : aendere(r, alle[0])); else if (pool.length > 3 && q < 0.52) g = aendere(r, pool[Math.floor(r() ** 1.7 * pool.length)].g); else if (pool.length > 3 && q < 0.68) g = mische(r, nimm(r, pool).g, nimm(r, pool).g); else if (alle.length && q > 0.93) g = aendere(r, aendere(r, nimm(r, alle))); else g = wuerfle(r); if (soll && !passt(g)) { g.dinge = [dingAus(r, soll), ...g.dinge.filter((d) => d.k === 'meiden')]; g = pruefeSpiel(g); } probiert++; const e = yield* bewerte(g, { saat: ganz(r, 1, 1e6), gegen, n }); if (e.warum) gruende[e.warum] = (gruende[e.warum] || 0) + 1; else if (!e.gut) gruende['nicht gut genug'] = (gruende['nicht gut genug'] || 0) + 1;
    if (e.note > 0) { pool.push({ g, ...e }); pool.sort((a, b) => b.note + (b.gut ? 2 : 0) - a.note - (a.gut ? 2 : 0)); if (pool.length > 14) pool.length = 14; best = pool[0]; } if (best?.gut && probiert >= mind && best.note >= 9.5 - (2.2 * probiert) / versuche) break; yield;
  }
  if (!best?.gut) return null; return { spiel: best.g, mass: best.mass, note: best.note, probiert, gruende };
}

/** Aufträge für den Rechenfaden (werk.js) */
export const arbeiten = {
  *erfinde(m) { return yield* erfinde(m); },
  /** Ein gespeichertes Spiel noch einmal nachmessen */
  *nachbau(m) { const g = pruefeSpiel(m.spiel), e = yield* bewerte(g, { saat: m.seed || 1, gegen: [], n: m.n || 12 }); return { spiel: g, ...e }; },
};
