// Was viele zusammen klingen lassen: das Lied bei der Arbeit und das Lied am Abend. (Das Geläut, wenn etwas fertig ist, steht in gesten.js.)
//
// Bei der Arbeit singt einer vor, die anderen antworten, und im Takt fällt der Hammer. Am Abend singen alle zugleich, jeder in
// seiner Lage: Melodie, darunter eine zweite Stimme, darunter der Bass. Jede Kehle ist die einer bestimmten Person (lied.js:
// kehlkopf); keine zwei setzen genau im selben Augenblick ein.

import { db, enden, gauss, klemm, lautest, mal, rng, same } from './dsp.js';
import { wuerfle } from './erbgut.js';
import { TAKTE } from './stile.js';
import { noten } from './satz.js';
import { begrenze } from './rechne.js';
import { SILBEN, begleitung, kehlkopf, singstimme, singt, trenne } from './lied.js';
import { geraeusch } from './geraeusche.js';

const mod = (a, n) => ((a % n) + n) % n, STIMMEN = 4;
/** Die Mitte der Stimmlage: Kinder, Frauen, Männer */
const lage = (p) => (p.klein ? 73 : p.g ? 53 : 66);
/** Der nächste Akkordton unter m (mindestens eine Terz tiefer) */
const darunter = (m, toene) => { for (let x = m - 3; x > m - 12; x--) if (toene.includes(mod(x, 12))) return x; return m - 5; };

/**
 * Ein gemeinsames Lied. o: { leute: Personen { a, i, g, klein }, skala, grund: 0…11, sprache, art: 'arbeit' | 'abend', nr: das wievielte Lied dieser Gruppe }
 * @returns {{ d: Float32Array, sr: number, silben: number[], schlaege: number[], P: object|null, pg: number }} einkanalig und trocken; schlaege: wann der Hammer fällt (s); P: die Laute am Abend als Partitur, um pg dB gedämpft
 */
export function chor({ leute, skala = null, grund = 0, sprache = 'de', art = 'arbeit', nr = 0 }) {
  const sr = 24000, arbeit = art !== 'abend', L = (leute?.length ? leute : [{ a: 1, g: 0 }, { a: 2, g: 1 }]).slice(0, STIMMEN), r = rng(same('chor', art, nr, ...L.map((p) => p.a | 0))); let g = null;
  for (let i = 0; i < 24; i++) { g = wuerfle(r, { genre: arbeit ? (r() < 0.55 ? 'ruine' : 'fest') : r() < 0.5 ? 'nacht' : r() < 0.6 ? 'samt' : 'eden', skala, grund }); if (arbeit ? g.k === '4/4' : g.k !== '7/8' && g.k !== '5/4') break; }
  const T = TAKTE[g.k], vor = L.reduce((b, p) => (lage(p) > lage(b) && !p.klein ? p : b), L[0]), m0 = lage(vor) + Math.round(3 * (r() - 0.5)); g.t = Math.round(arbeit ? 78 + 14 * r() : 58 + 14 * r()); const takt = (T.l * 60) / g.t, n4 = arbeit ? 4 : klemm(Math.round(10.5 / takt), 3, 6); g.f = [['A', n4, 0.55], ['B', n4, 0.72], ['A', n4, 0.62]]; if (arbeit && takt * 12 < 30) g.f.push(['B', n4, 0.7]); g.dr = {}; g.ku = 0; g.sw = 0; g.ph = n4; g.o = m0; g.ru = arbeit ? 0 : 0.45;
  g.st = [singstimme(m0), begleitung(r() < 0.6 ? 'laute' : 'harfe', 'gebrochen', T)];
  const P = noten(g), { M: roh, P: B } = trenne(P), n = Math.ceil((P.dauer + 2.2) * sr), S = SILBEN[sprache === 'en' ? 'en' : 'de'], eigen = [0, 1, 2].map(() => S[Math.floor(r() * S.length)]), akk = (t) => P.akkorde.find((a) => t >= a.t - 0.02 && t < a.e) || P.akkorde[P.akkorde.length - 1]; for (let i = 0; i < roh.length - 1; i++) if (roh[i + 1][0] - roh[i][0] - roh[i][1] < 0.16) roh[i][1] = roh[i + 1][0] - roh[i][0];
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
  mal(o, db(-19 - lautest([o], sr))); begrenze([o], sr, 0.85); enden(o, sr, 0.01, 0.4); return { d: o, sr, silben, schlaege, P: arbeit ? null : B, pg: -8 };
}
