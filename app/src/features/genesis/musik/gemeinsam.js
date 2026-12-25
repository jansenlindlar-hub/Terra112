// Was viele zusammen klingen lassen: das Lied bei der Arbeit, das Lied am Abend – und das Geläut, wenn etwas fertig ist.
//
// Bei der Arbeit singt einer vor, die anderen antworten, und im Takt fällt der Hammer. Am Abend singen alle zugleich, jeder in
// seiner Lage: Melodie, darunter eine zweite Stimme, darunter der Bass. Jede Kehle ist die einer bestimmten Person (lied.js:
// kehlkopf); keine zwei setzen genau im selben Augenblick ein.

import { biquad, db, enden, falte, gauss, klemm, lautest, mal, raumantwort, rng, same, siebe } from './dsp.js';
import { TROMMELN } from './instrumente.js';
import { wuerfle } from './erbgut.js';
import { RAEUME, TAKTE } from './stile.js';
import { noten } from './satz.js';
import { Vorrat, begrenze, spieleTon, staerke } from './rechne.js';
import { SILBEN, kehlkopf, singt } from './lied.js';
import { geraeusch } from './geraeusche.js';

const mod = (a, n) => ((a % n) + n) % n, STIMMEN = 4, PAUKE = TROMMELN.indexOf('pauke');
/** Die Mitte der Stimmlage: Kinder, Frauen, Männer */
const lage = (p) => (p.klein ? 73 : p.g ? 53 : 66);
/** Der nächste Akkordton unter m (mindestens eine Terz tiefer) */
const darunter = (m, toene) => { for (let x = m - 3; x > m - 12; x--) if (toene.includes(mod(x, 12))) return x; return m - 5; };

/**
 * Ein gemeinsames Lied. o: { leute: Personen { a, i, g, klein }, skala, grund: 0…11, sprache, art: 'arbeit' | 'abend', nr: das wievielte Lied dieser Gruppe }
 * @returns {{ d: Float32Array, sr: number, silben: number[], schlaege: number[] }} einkanalig und trocken; schlaege: wann der Hammer fällt (s)
 */
export function chor({ leute, skala = null, grund = 0, sprache = 'de', art = 'arbeit', nr = 0 }) {
  const sr = 24000, arbeit = art !== 'abend', L = (leute?.length ? leute : [{ a: 1, g: 0 }, { a: 2, g: 1 }]).slice(0, STIMMEN), r = rng(same('chor', art, nr, ...L.map((p) => p.a | 0))); let g = null;
  for (let i = 0; i < 24; i++) { g = wuerfle(r, { genre: arbeit ? (r() < 0.55 ? 'ruine' : 'fest') : r() < 0.5 ? 'nacht' : r() < 0.6 ? 'samt' : 'eden', skala, grund }); if (arbeit ? g.k === '4/4' : g.k !== '7/8' && g.k !== '5/4') break; }
  const T = TAKTE[g.k], vor = L.reduce((b, p) => (lage(p) > lage(b) && !p.klein ? p : b), L[0]), m0 = lage(vor) + Math.round(3 * (r() - 0.5)); g.t = Math.round(arbeit ? 78 + 14 * r() : 58 + 14 * r()); const takt = (T.l * 60) / g.t, n4 = arbeit ? 4 : klemm(Math.round(10.5 / takt), 3, 6); g.f = [['A', n4, 0.55], ['B', n4, 0.72], ['A', n4, 0.62]]; if (arbeit && takt * 12 < 30) g.f.push(['B', n4, 0.7]); g.dr = {}; g.ku = 0; g.sw = 0; g.ph = n4; g.ei = 0; g.ru = arbeit ? 0 : 0.45;
  g.st = [{ r: 'mel', i: 'solostimme', p: { h: 0.5, w: 0.4, v: 0.2, x: 0.7 }, a: 'frei', o: m0, l: 0, b: 0, n: 0.4, e: 0, vn: 0 }, { r: 'arp', i: r() < 0.6 ? 'laute' : 'harfe', p: { h: 0.35, w: 0.6, v: 0.2, x: 0.5 }, a: 'gebrochen', ra: 0.5, mu: T.l === 3 ? [0, 2, 3, 2, 4, 2] : [0, 2, 3, 2, 4, 2, 3, 2], o: 57, l: -15, b: 0, n: 0.3, e: 0, vn: 1 }];
  const P = noten(g), n = Math.ceil((P.dauer + 2.2) * sr), roh = P.N.filter((q) => P.spuren[q[4]].rolle === 'mel').map((q) => q.slice()), S = SILBEN[sprache === 'en' ? 'en' : 'de'], eigen = [0, 1, 2].map(() => S[Math.floor(r() * S.length)]), akk = (t) => P.akkorde.find((a) => t >= a.t - 0.02 && t < a.e) || P.akkorde[P.akkorde.length - 1]; for (let i = 0; i < roh.length - 1; i++) if (roh[i + 1][0] - roh[i][0] - roh[i][1] < 0.16) roh[i][1] = roh[i + 1][0] - roh[i][0];
  // Zwei Takte ruft einer, zwei Takte antworten alle; am Abend singen alle durch
  const zug = 2 * takt, antwort = (t) => !arbeit || mod(Math.floor((t + 0.03) / zug), 2) === 1, o = new Float32Array(n), silben = [];
  L.forEach((p, j) => {
    const K = { ...kehlkopf(p), summt: false }, rolle = p === vor ? 'mel' : j % 3 === 1 || (p.g && !vor.g) ? (p.g && j > 1 ? 'bass' : 'unter') : 'mel', um = 12 * Math.round((lage(p) - m0) / 12), spaet = p === vor ? 0 : 0.012 + 0.03 * r(), M = []; for (const [a, d, m, v] of roh) { if (p !== vor && !antwort(a)) continue; const A = akk(a + 0.02), x = rolle === 'mel' ? m + um : rolle === 'unter' ? darunter(m, A.toene) + um : 43 + mod(A.grund - 43, 12), e = arbeit && p !== vor ? Math.min(d, (Math.floor((a + 0.03) / zug) + 1) * zug - a - 0.06) : d; if (e > 0.07) M.push([Math.max(0, a + spaet + 0.012 * gauss(r)), e, x, klemm(v * (p === vor ? 1 : 0.92) * (arbeit && antwort(a) ? 1.12 : 1), 0.05, 1)]); }
    if (rolle === 'bass') for (let i = M.length - 1; i > 0; i--) if (M[i][2] === M[i - 1][2] && M[i][0] - M[i - 1][0] - M[i - 1][1] < 0.1) { M[i - 1][1] = M[i][0] + M[i][1] - M[i - 1][0]; M.splice(i, 1); }                       // der Bass hält, statt jeden Ton neu zu setzen
    if (M.length < 2) return; const summt = !arbeit && (rolle === 'bass' || r() < 0.3), W = M.map((q, i) => { const neu = i === 0 || q[0] - M[i - 1][0] - M[i - 1][1] > 0.1, mitte = q[0] < P.dauer * 0.3 && !arbeit; if (p === vor && (neu || r() < 0.7)) silben.push(q[0]); return { neu, s: summt || mitte ? ['m', 'm'] : arbeit && antwort(q[0]) && (neu || q[1] > 0.9) ? ['h', 'o'] : eigen[(i * 2 + (q[1] > 1.2 ? 1 : 0)) % 3], bind: !neu && r() < 0.35 }; });
    const x = singt(M, W, K, r, sr, n), k = db(p === vor ? 0 : rolle === 'bass' ? -3 : -4) / Math.sqrt(1 + 0.15 * L.length); for (let i = 0; i < n; i++) o[i] += x[i] * k;
  });
  // Der Hammer: auf eins und drei, wenn alle ziehen; sonst nur auf eins
  const schlaege = []; if (arbeit) { const B = [0, 1, 2].map((v) => geraeusch(nr % 2 ? 'meissel' : 'hammer', v)), lz = lautest([o], sr); for (let k = 0; k * (T.l / 2) * (60 / g.t) < P.dauer - 0.4; k++) { const t = k * (T.l / 2) * (60 / g.t), stark = antwort(t); if (!stark && k % 2) continue; const s = Math.max(0, t + 0.006 * gauss(r)), G = B[k % 3], q = G.sr / sr, a = db(lz + (stark ? 14 : 10)) * 0.42, i0 = Math.round(s * sr), d = G.D[0]; schlaege.push(s); for (let i = 0; i * q < d.length - 1 && i0 + i < n; i++) { const u = i * q, e = u | 0; o[i0 + i] += (d[e] + (d[e + 1] - d[e]) * (u - e)) * a; } } }
  else { const Bg = [new Float32Array(n), new Float32Array(n)], V = new Vorrat(60); P.N.forEach(([a, d, m, v, s], k) => { const sp = P.spuren[s]; if (sp.rolle !== 'mel') spieleTon(Bg, sr, V.hol(sp.i, sp.p, m), null, m, a, d, staerke(v, 0), 0, P.enden[k]); }); const l = lautest([Bg[0]], sr); if (l > -80) { const k = db(-31 - l); for (let i = 0; i < n; i++) o[i] += Bg[0][i] * k; } }
  mal(o, db(-19 - lautest([o], sr))); begrenze([o], sr, 0.85); enden(o, sr, 0.01, 0.4); return { d: o, sr, silben, schlaege };
}

/** Welches Bauwerk wie gefeiert wird */
const ART = { kirche: 'gelaeut', tempel: 'gelaeut', friedhof: 'gelaeut', kreis: 'gelaeut', burg: 'fanfare', palast: 'fanfare', arena: 'fanfare', tor: 'fanfare', mauer: 'fanfare', pyramide: 'fanfare' };
/**
 * Das Geläut zum Richtfest, im Ton des Ortes: ein letzter schwerer Ton, dann läuft es die Leiter hinauf, und alles steht im Licht.
 * Kirchen läuten, Burgen blasen, alles andere bekommt Harfe und kleine Glocken. o: { grund, skala, was } @returns {{ D: Float32Array[], sr: number }}
 */
export function richtfest({ grund = 0, skala = [0, 2, 4, 7, 9], was = 'haus' } = {}) {
  const sr = 32000, r = rng(same('richtfest', was, grund, ...skala)), s = 9.5, n = Math.round(s * sr), T = [new Float32Array(n), new Float32Array(n)], V = new Vorrat(80), S = new Set(skala), terz = S.has(4) ? 4 : S.has(3) ? 3 : S.has(5) ? 5 : 2, farbe = S.has(9) ? 9 : S.has(11) ? 11 : S.has(2) ? 14 : 7, B = 48 + mod(grund, 12), art = ART[was] || 'harfe';
  const p = { h: 0.55, w: 0.45, v: 0.15, x: 0.5 }, spiel = (i, m, t, d, v, l = 0, pan = 0, q = p) => spieleTon(T, sr, V.hol(i, q, m), null, m, Math.max(0, t + 0.006 * gauss(r)), d, staerke(v, l), pan, s - 0.3), stufen = [0, 1, 2].flatMap((o) => skala.map((x) => x + 12 * o));
  spiel('glocke', B - 12, 0.02, 7, 0.75, 1); spiel('kontrabass', B - 12, 0.02, 3, 0.7, -2); const lauf = stufen.filter((x) => x <= 24), dl = 0.86 / lauf.length; if (art !== 'gelaeut') lauf.forEach((x, i) => spiel('harfe', B + 12 + x, 0.1 + i * dl, 2.4, 0.34 + (0.34 * i) / lauf.length, -3, -0.4 + (0.8 * i) / lauf.length));
  if (art === 'gelaeut') { [[0, 0, 1.31], [7, 0.23, 1.12], [12, 0.47, 0.97], [12 + terz, 0.71, 0.86]].forEach(([x, t0, takt], j) => { for (let t = t0; t < 6.4; t += takt) spiel('glocke', B + x, t, 6, 0.66 - 0.05 * t, -1 - 1.4 * j, [-0.35, 0.3, -0.1, 0.45][j]); }); } else if (art === 'fanfare') { for (const [t, L, d] of [[0.96, [0, 7, 12], 0.26], [1.24, [0, 7, 12], 0.26], [1.52, [0, terz, 7, 12], 0.7], [2.3, [0, 7, 12, 12 + terz], 0.3], [2.64, [0, 7, 12, 19], 3.6]]) L.forEach((x, j) => { spiel('klarinette', B + x, t, d, 0.62, -5, -0.3 + 0.2 * j, { h: 0.9, w: 0.1, v: 0.2, x: 0.5 }); spiel('orgel', B + x, t, d, 0.6, -6, 0.3 - 0.2 * j, { h: 0.7, w: 0.1, v: 0.2, x: 0.5 }); }); for (const [t, v] of [[0.96, 0.7], [1.24, 0.5], [1.52, 0.8], [2.3, 0.55], [2.64, 0.95]]) spieleTon(T, sr, V.hol('trommel', p, PAUKE), 1, PAUKE, t, 2, staerke(v, 0), 0); spiel('roehren', B + 12, 2.64, 6, 0.6, -3); }
  else [[0, 0], [7, 0.16], [12, 0.32], [12 + terz, 0.5], [19, 0.7]].forEach(([x, t], j) => { spiel('roehren', B + x, 1 + t, 6, 0.56 - 0.03 * j, -2, -0.3 + 0.15 * j); spiel('glockenspiel', B + 24 + x, 1.02 + t * 1.1, 3, 0.4, -8, 0.4 - 0.2 * j); });
  for (const [x, l] of [[0, -4], [7, -5], [12, -5], [12 + terz, -6], [12 + farbe, -9]]) spiel('chor', B + x, art === 'gelaeut' ? 1.6 : 1, 4.4, 0.62, l - 1, 0, { h: 0.45, w: 0.7, v: 0.2, x: 0.6 }); spiel('roehren', B + 12, 5.4, 4, 0.34, -5, 0.2); spiel('glockenspiel', B + 36, 5.62, 3, 0.26, -9, -0.3);
  const H = T.map((d) => Float32Array.from(d, (x) => x * 0.32)), [hl, hr] = raumantwort(sr, RAEUME.weite, 7); falte(H[0], H[1], hl, hr, T[0], T[1], 1); for (const d of T) siebe(d, biquad('hoch', 30, 0.7, sr)); const k = db(-17 - lautest(T, sr)); for (const d of T) mal(d, k); begrenze(T, sr, 0.85); for (const d of T) enden(d, sr, 0.001, 1.6); return { D: T, sr };
}
