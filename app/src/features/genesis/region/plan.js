// Der Regionsplan: Aus der Landaufnahme (aufnahme.js) wird eine bewohnte Gegend.
//
// Reihenfolge wie in Wirklichkeit: Zuerst das Wasser – eine Quelle, an der man bleiben kann. Dann der Ort, der davon lebt. Dann die Bucht, in der
// Boote sicher liegen. Was das Land hergibt, ernährt Berufe; was einer übrig hat und dem anderen fehlt, wird getragen, und wo getragen wird,
// entsteht ein Weg. Zuletzt bleibt frei, was frei bleiben soll: stille Flächen und die Blicke zum Wahrzeichen.
//
// Alles folgt aus Gelände, Saat und Fassung des Generators (GEN). Gespeichert werden nur Kennungen und was sich ändert, nie der Plan selbst.
// Reine Rechnung ohne three.js.

import { makeName } from '../../../evolve/library.js';
import { zufall } from '../bauhuette/werkzeug.js';
import { Aufnahme, Halde, buckel, glatt, gleich, klemm } from './aufnahme.js';

/** Fassung des Generators. Wer Regeln ändert, zählt hoch; alte Regionen behalten ihre Fassung */
export const GEN = 1;
const weit = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), gross = (s) => s[0].toUpperCase() + s.slice(1), TAU = 6.283185307;

/** Was ein Ort herstellt und was er braucht. Der Hafen nimmt alles und gibt weiter */
export const WAREN = {
  hafen: { gibt: ['fisch', 'tau', 'geraet'], will: ['stein', 'salz', 'korn', 'holz', 'tang', 'kaese'] }, dorf: { gibt: ['korn', 'kaese'], will: ['fisch', 'salz', 'geraet'] }, bruch: { gibt: ['stein'], will: ['korn', 'geraet'] }, saline: { gibt: ['salz'], will: ['korn', 'holz'] }, muehle: { gibt: ['korn'], will: ['korn'] },
  meer: { gibt: ['tang', 'perlen'], will: ['tau', 'geraet'] }, weide: { gibt: ['kaese'], will: ['salz'] }, turm: { gibt: [], will: ['fisch', 'korn'] }, hoehle: { gibt: [], will: [] }, quelle: { gibt: ['wasser'], will: [] }, burg: { gibt: [], will: ['korn', 'fisch'] },
};
/** Welcher Rohstoff welchen Beruf trägt, und an welchem Ort. ab: so viel muss da sein */
export const BERUFE = [
  { b: 'fischer', st: 'fisch', ort: 'hafen', ab: 0.1, n: 2 }, { b: 'bootsbauer', st: 'holz', ort: 'hafen', ab: 0.02, n: 1, r: 420 }, { b: 'haendler', ort: 'hafen', n: 1 }, { b: 'seiler', st: 'weide', ort: 'hafen', ab: 0.02, n: 1, r: 420 }, { b: 'salzsieder', st: 'salz', ort: 'saline', ab: 0.05, n: 1 }, { b: 'steinmetz', st: 'stein', ort: 'bruch', ab: 0.05, n: 2 },
  { b: 'brunnenwart', st: 'suess', ort: 'dorf', ab: 0.02, n: 1 }, { b: 'bauer', st: 'acker', ort: 'dorf', ab: 0.05, n: 2 }, { b: 'hirte', st: 'weide', ort: 'dorf', ab: 0.1, n: 1 }, { b: 'mueller', st: 'acker', ort: 'dorf', ab: 0.05, n: 1 }, { b: 'toepfer', st: 'lehm', ort: 'dorf', ab: 0.01, n: 1, r: 420 }, { b: 'waerter', ort: 'turm', n: 1 }, { b: 'riffhueter', st: 'fisch', ort: 'meer', ab: 0.1, n: 1 }, { b: 'tangbauer', st: 'tang', ort: 'meer', ab: 0.1, n: 2 },
];

/**
 * @param {object} o { h: Höhe (x, z), x0, z0, x1, z1, saat, gestein, meer, fest: [{ id, x, z, r }] was schon steht, an: { x, z } wo man ankommt }
 * @returns {object} { v, saat, A, quelle, orte, viertel, netz, handel, leute, stille, kanal, tore, ausfluss, dauer }
 */
export function plane({ h, x0, z0, x1, z1, saat = 1, gestein = null, meer = 0, fest = [], an = { x: 0, z: 0 }, m = 14 }) {
  const A = new Aufnahme(h, { x0, z0, x1, z1, m, meer, gestein, saat }), r = zufall(saat * 131 + GEN), { Y, s, land, see, kalk, kante, sued } = A, frei = (o, d) => fest.every((f) => weit(f, o) > f.r + d), O = {}, name = (n, de, en) => { const N = gross(makeName((saat * 7919 + n * 104729) >>> 0, 2)); return { de: de.replace('*', N), en: en.replace('*', N), kurz: N }; }, ort = (id, art, q, R, volk, nm, mehr = {}) => (O[id] = { id, art, volk, x: q.x, z: q.z, y: h(q.x, q.z), R, name: nm, ...mehr });

  // Bucht: möglichst viele Richtungen, aus denen kein Seegang kommt, tiefes Wasser davor, ebenes Land dahinter
  const bucht = A.platz((k, i, j) => { if (Y[k] < 0.4 || Y[k] > 4.5 || land[k] > 2.3 * m) return 0; const q = A.ort(k); if (!A.drin(q.x, q.z, 90) || !frei(q, 60)) return 0; let schutz = 0, tief = 0, eben = 0; for (let a = 0; a < 20; a++) { const dx = Math.cos((a / 20) * TAU), dz = Math.sin((a / 20) * TAU); let nass = false; for (let d = 2; d < 20; d++) { const o = A.k(Math.round(i + dx * d), Math.round(j + dz * d)); if (Y[o] < -0.5) nass = true; else if (nass && Y[o] > 0.5) { schutz++; break; } else if (!nass && d > 5) { schutz += 0.4; break; } } } for (let b = -5; b <= 5; b++) for (let a = -5; a <= 5; a++) { const o = A.k(i + a, j + b); if (Y[o] < -tief) tief = -Y[o]; if (Y[o] > 0.8 && s[o] < 0.2 && kalk[o] < 0.6) eben++; } return tief < 2.2 ? 0 : 1.5 * (schutz / 20) + eben / 60 + 0.25 * glatt(2, 7, tief) + 0.3 * A.menge('fisch', q.x, q.z, 90); });
  if (bucht) ort('hafen', 'hafen', bucht, 78, 'steg', name(1, 'Hafen *', 'Port *'));

  // Wasser zuerst: die ergiebigste Karstquelle, unter der ein Dorf Platz hat
  const dorfplatz = (Q) => A.platz((k) => { const y = Y[k]; if (y < 5 || y > Q.y - 0.8 || s[k] > 0.3 || kalk[k] > 0.5 || land[k] < 90) return 0; const q = A.ort(k), d = Math.hypot(q.x - Q.x, q.z - Q.z); if (d < 34 || d > 210 || !frei(q, 60) || !A.drin(q.x, q.z, 70)) return 0; const f = O.hafen ? weit(q, O.hafen) : 350; return 0.5 + 0.7 * buckel(0.02, 0.06, 0.18, 0.3, s[k]) + 0.4 * sued[k] + 0.6 * A.menge('acker', q.x, q.z, 90) + 0.3 * A.menge('weide', q.x, q.z, 140) - 0.0026 * d + 0.5 * buckel(180, 260, 520, 760, f); });
  let best = null; const Q = []; for (const q of A.quellen) { if (land[q.k] > 520 || q.y < 7 || !frei(q, 40) || Q.some((o) => weit(o, q) < 70)) continue; Q.push(q); if (Q.length > 12) break; } for (const q of Q) { const d = dorfplatz(q); if (!d) continue; const w = d.w + 0.5 * glatt(5, 60, q.w) - (land[q.k] / 520) * 0.8 - (O.hafen ? 0.0008 * weit(q, O.hafen) : 0); if (!best || w > best.w) best = { w, q, d }; }
  const quelle = best?.q || null; if (quelle) { ort('quelle', 'quelle', quelle, 12, 'kalk', name(2, '*quell', '*spring')); ort('dorf', 'dorf', best.d, 40, 'kalk', name(3, '*', '*')); }

  // Wo das Wasser heute ankommt: unter dem Meer, am Fuß der Kalkküste, der Quelle am nächsten. Gleich daneben liegt das Tor zur Höhle
  let ausfluss = null, tor = null; if (quelle) { ausfluss = A.platz((k, i, j) => { if (Y[k] > -1.6 || Y[k] < -7 || see[k] > 5 * m) return 0; let ka = 0; for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) if (kalk[A.k(i + a, j + b)] > 0.6 && Y[A.k(i + a, j + b)] > 6) ka++; const q = A.ort(k); return ka < 6 || !A.drin(q.x, q.z, 40) ? 0 : 3 - weit(q, quelle) / 400 - weit(q, an) / 1500; }); if (ausfluss) tor = A.platz((k) => { if (Y[k] < 0.3 || Y[k] > 9 || kalk[k] < 0.4 || kante[k] < 4) return 0; const q = A.ort(k); return 3 - weit(q, ausfluss) / 70 - 0.12 * Y[k]; }); }
  if (tor) { // genau an die Uferlinie: vom Meer her die erste Stelle knapp über dem Wasser
    const dx = tor.x - ausfluss.x, dz = tor.z - ausfluss.z, l = Math.hypot(dx, dz) || 1; let t = 0; while (t < l + 40 && h(ausfluss.x + (dx / l) * t, ausfluss.z + (dz / l) * t) < meer + 1.5) t += 0.5; const q = { x: ausfluss.x + (dx / l) * t, z: ausfluss.z + (dz / l) * t }, e = 6, gx = h(q.x + e, q.z) - h(q.x - e, q.z), gz = h(q.x, q.z + e) - h(q.x, q.z - e); ort('hoehle', 'hoehle', q, 9, 'steg', name(4, '*schlund', '* Deep'), { dreh: Math.atan2(-gx, -gz) }); }

  // Unterwassersiedlung: ebener Grund in sechs bis zehn Metern, nah am Riff und nicht weit vom Hafen
  const m2 = A.platz((k) => { const t = -Y[k]; if (t < 5 || t > 11.5 || s[k] > 0.2) return 0; const q = A.ort(k); if (!A.drin(q.x, q.z, 60)) return 0; return 1 + buckel(5, 6.5, 9, 11.5, t) - 3 * s[k] + 0.4 * A.menge('tang', q.x, q.z, 60) - (O.hafen ? weit(q, O.hafen) / 900 : 0) - (ausfluss ? Math.abs(weit(q, ausfluss) - 190) / 700 : 0) - weit(q, an) / 1600; }); if (m2) ort('meer', 'meer', m2, 30, 'meer', name(5, '*', '*'));

  const alle = () => Object.values(O), fern = (q, d, auss = []) => alle().every((o) => auss.includes(o.id) || weit(o, q) > d + (o.R || 0) * 0.6), nah = O.dorf || O.hafen || an;
  const bruch = A.platz((k) => { if (A.R.stein[k] < 0.2 || s[k] > 1.1 || Y[k] < 1.5) return 0; const q = A.ort(k); return !frei(q, 60) || !fern(q, 60) || !A.drin(q.x, q.z, 40) ? 0 : A.R.stein[k] + 0.6 - weit(q, nah) / 420 - (O.hafen ? weit(q, O.hafen) / 1500 : 0) - Math.abs(Y[k] - 14) / 90; }, 0.1); if (bruch) ort('bruch', 'bruch', bruch, 16, 'kalk', name(6, 'Bruch *', '* Quarry'));
  const saline = A.platz((k) => { if (A.R.salz[k] < 0.15) return 0; const q = A.ort(k); return !frei(q, 34) || !fern(q, 70) || !A.drin(q.x, q.z, 40) ? 0 : A.R.salz[k] + 0.5 - (O.hafen ? weit(q, O.hafen) / 700 : 0) - weit(q, an) / 2000; }, 0.1); if (saline) ort('saline', 'saline', saline, 17, 'steg', name(7, 'Salzgärten *', '* Salt Gardens'));
  const wz = A.platz((k) => { if (A.R.wind[k] < 0.25 || s[k] > 0.8) return 0; const q = A.ort(k); if (!frei(q, 80) || !fern(q, 90) || !A.drin(q.x, q.z, 30)) return 0; const y = h(q.x, q.z); let v = 0, n = 0; for (const o of [an, ...alle()]) { n++; if (A.sicht(o.x, o.z, q.x, q.z, 1.7, 22)) v += 1 - 0.3 * glatt(200, 900, weit(o, q)); } return 0.6 * A.R.wind[k] + 2 * (v / n) + 0.012 * Math.min(y, 40); }, 0.5); if (wz) ort('turm', 'turm', wz, 14, 'steg', name(8, 'Feuer von *', '* Light'));
  if (O.dorf) { const w = A.bester('weide', O.dorf.x, O.dorf.z, 230, (q) => frei(q, 40) && fern(q, 46)); if (w) ort('weide', 'weide', w, 24, 'kalk', name(9, 'Alm *', '* Pasture')); const a = A.bester('acker', O.dorf.x, O.dorf.z, 170, (q) => frei(q, 34) && fern(q, 30)); if (a) ort('acker', 'acker', a, 20, 'kalk', name(10, 'Felder von *', '* Fields')); }

  // Der Bach vom Dorf zum Meer: das alte Bett, das trocken liegt, solange die Quelle woanders ist. Immer bergab
  let bach = null; if (O.dorf) { const G = new Map(), H = new Halde(), von = A.bei(O.dorf.x, O.dorf.z); G.set(von, [0, -1]); H.rein(0, von); let ziel = -1; while (H.size) { const k = H.raus(), [g] = G.get(k); if (Y[k] < 0.05) { ziel = k; break; } const i = k % A.nx, j = (k - i) / A.nx; for (const [p, q] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]]) { const o = A.k(i + p, j + q), O2 = A.ort(o), auf = Math.max(0, Y[o] - Y[k]), c = g + Math.hypot(p, q) * (1 + 60 * auf + (frei(O2, 14) ? 0 : 40) + (O.saline && weit(O2, O.saline) < 26 ? 20 : 0)); if (!G.has(o) || G.get(o)[0] > c) { G.set(o, [c, k]); H.rein(c, o); } } } if (ziel >= 0) { const L = []; for (let k = ziel; k >= 0; k = G.get(k)[1]) L.push(k); bach = A.linie(L.reverse(), { an: O.dorf, schritt: 2.4, schlingel: 2.4, dazu: (x, z) => 0.05 * A.h(x, z) }); let y = 1e9; for (const p of bach) { y = Math.min(y - 0.012, p[2]); p[3] = Math.max(meer - 0.3, y); } if (O.dorf) { const i = Math.floor(bach.length * 0.42); let bi = -1, bg = 0; for (let q = Math.floor(bach.length * 0.22); q < bach.length * 0.8; q++) { const g = bach[q - 4][3] - bach[Math.min(bach.length - 1, q + 4)][3] - Math.abs(q - i) * 0.004; if (g > bg && frei({ x: bach[q][0], z: bach[q][1] }, 16) && Math.hypot(bach[q][0] - O.dorf.x, bach[q][1] - O.dorf.z) > 46) { bg = g; bi = q; } } if (bi > 0) { const p = bach[bi], v = bach[bi - 3], w = bach[bi + 3], a = Math.atan2(w[0] - v[0], w[1] - v[1]); ort('muehle', 'muehle', { x: p[0] - Math.cos(a) * 1.72, z: p[1] + Math.sin(a) * 1.72 }, 9, 'kalk', name(11, '*mühle', '* Mill'), { bach: bi, dreh: a }); if (O.muehle) richte(bach, O.muehle, A.h); } } } }

  const viertel = O.hafen ? teileStadt(A, O, h, frei, saat) : [], handel = tausche(O), netz = wege(A, O, viertel, handel, { an, fest, bach }); if (O.hoehle) haenge(A, netz, klippensteig(A, O.hoehle, O.muehle || O.dorf || an)); const leute = besetze(A, O, r), stille = ruhe(A, O, netz, fest);
  return { v: GEN, saat, A, quelle: O.quelle || null, orte: alle(), O, viertel, netz, handel, leute, stille, bach, ausfluss, tor: O.hoehle || null };
}

/** Vier Viertel, jedes dort, wo seine Arbeit ist: Pfahlbauten über dem ruhigen Wasser, Markt auf ebenem Grund, Werft am flachen Strand, Oberstadt am Hang */
function teileStadt(A, O, h, frei, saat) {
  const C = O.hafen, { Y, s, m, land } = A, L = [], setz = (art, q, R, n, volk) => { const v = { id: `hafen/${art}`, art, x: q.x, z: q.z, y: h(q.x, q.z), R, n, volk, saat: saat + L.length * 17 + 3 }; L.push(v); return v; }, im = (r, R, f) => { const M = L[0] || C; let b = null, bw = 0.01; for (let j = -24; j <= 24; j++) for (let i = -24; i <= 24; i++) { const q = { x: M.x + i * 5, z: M.z + j * 5 }, d = weit(q, M); if (d > r || !A.drin(q.x, q.z, R) || L.some((v) => weit(v, q) < v.R + R - 3) || !frei(q, R)) continue; const w = f(A.bei(q.x, q.z), q, d); if (w > bw) { bw = w; b = q; } } return b; }; // Viertel stoßen aneinander: eine Stadt, keine vier Weiler
  const
  markt = im(64, 24, (k, q, d) => (Y[k] < 1.4 || Y[k] > 9 || s[k] > 0.24 ? 0 : 2 - 3 * s[k] - d / 90 - Math.abs(land[k] - 34) / 40)); if (markt) setz('markt', markt, 24, 12, 'steg');
  const eng = (q) => { let n = 0; for (let a = 0; a < 16; a++) for (let d = 3; d < 14; d++) if (A.Y[A.bei(q.x + Math.sin(a * 0.3927) * d * m, q.z + Math.cos(a * 0.3927) * d * m)] > 0.5) { n++; break; } return n / 16; };
  const pfahl = im(80, 21, (k, q, d) => { const t = -h(q.x, q.z); return t < 0.9 || t > 3.2 ? 0 : 1.6 + eng(q) - d / 90 - s[k]; }); if (pfahl) setz('pfahl', pfahl, 21, 11, 'steg');
  const werft = im(92, 20, (k, q, d) => { const y = h(q.x, q.z); return y < 0.7 || y > 2.6 || land[k] > 2.2 * m || s[k] > 0.2 ? 0 : 2 - 2.4 * s[k] - d / 90 + (pfahl ? weit(q, pfahl) / 200 : 0); }); if (werft) setz('werft', werft, 20, 7, 'steg');
  const ober = im(74, 23, (k, q, d) => (Y[k] < 1.8 || Y[k] > 26 || s[k] > 0.5 || land[k] < 42 ? 0 : 1 + 0.1 * Math.min(Y[k], 16) + buckel(0.03, 0.1, 0.3, 0.5, s[k]) - d / 200 + 0.3 * A.sued[k])); if (ober) setz('ober', ober, 23, 11, 'kalk');
  return L;
}

/** Wer hat, was der andere braucht? Je kürzer der Weg und je größer der Mangel, desto mehr wird getragen */
function tausche(O) { const L = [], ids = Object.values(O); for (const a of ids) for (const b of ids) { if (a === b) continue; for (const w of WAREN[a.art]?.gibt || []) if (WAREN[b.art]?.will.includes(w)) L.push({ von: a.id, nach: b.id, w, n: Number((1 / (1 + weit(a, b) / 300)).toFixed(2)) }); } return L.sort((p, q) => q.n - p.n); }

/**
 * Das Wegenetz. Paare mit viel Handel bekommen ihren Weg zuerst, spätere schließen sich an vorhandene an. Heraus kommen Knoten (K) und Stücke (S)
 * ohne doppelte Strecken: { a, b: Knoten, P: [[x, z, y]…], lang, n: wie viel getragen wird, breit }
 */
export function wege(A, O, viertel, handel, { an, fest = [], bach = null } = {}) {
  const V = Object.fromEntries(viertel.map((v) => [v.art, v])), anker = (id) => (id === 'hafen' && V.markt ? V.markt : O[id]), trocken = (o) => o && A.Y[A.bei(o.x, o.z)] > 0.3, P = new Map(), rein = (a, b, n) => { if (!a || !b || a === b || !trocken(a) || !trocken(b)) return; const k = [a.id, b.id].sort().join('|'); P.set(k, { a, b, n: (P.get(k)?.n || 0) + n }); };
  for (const t of handel) rein(anker(t.von), anker(t.nach), t.n); for (const x of ['pfahl', 'werft', 'ober']) if (V[x] && V.markt) { const q = x === 'pfahl' ? landgang(A, V.pfahl) : V[x]; if (q) rein(V.markt, q === V[x] ? q : { ...q, id: 'hafen/pfahl' }, 3); } for (const f of fest) if (f.tor) rein({ id: f.id, ...f.tor }, anker('hafen') || anker('dorf'), 1.2); if (O.quelle && O.dorf) rein(O.quelle, O.dorf, 1.5); if (O.acker && O.dorf) rein(O.acker, O.dorf, 1.4); if (O.weide && O.dorf) rein(O.weide, O.dorf, 1.4);
  const netz = new Set(), kn = new Map(), E = new Map(), sperre = [...fest.filter((f) => f.r > 5), ...(O.quelle ? [{ ...O.quelle, r: 5 }] : [])], bachK = new Set((bach || []).map((p) => A.bei(p[0], p[1]))), meide = (k) => { const q = A.ort(k); let c = bachK.has(k) ? 2.5 : 0; for (const f of sperre) { const d = weit(f, q); if (d < f.r) c += 18 * (1 - d / f.r) + 6; } return c; };
  for (const { a, b, n } of [...P.values()].sort((p, q) => q.n - p.n)) { const L = A.weg(a, b, { netz, meide }); if (!L) continue; kn.set(L[0], a); kn.set(L[L.length - 1], b); for (let i = 0; i < L.length; i++) { netz.add(L[i]); if (i) { const k = L[i - 1] < L[i] ? `${L[i - 1]},${L[i]}` : `${L[i]},${L[i - 1]}`; E.set(k, (E.get(k) || 0) + n); } } }
  const N = new Map(), zu = (a, b, n) => { if (!N.has(a)) N.set(a, []); N.get(a).push([b, n]); }; for (const [k, n] of E) { const [a, b] = k.split(',').map(Number); zu(a, b, n); zu(b, a, n); }
  const fix = (k) => kn.has(k) || N.get(k).length !== 2, K = [], nr = new Map(), knoten = (k) => { if (!nr.has(k)) { const o = kn.get(k), q = A.ort(k), x = o ? o.x : q.x, z = o ? o.z : q.z; nr.set(k, K.length); K.push({ x, z, y: A.h(x, z), id: o?.id || null }); } return nr.get(k); }, S = [], weg = new Set();
  for (const k of N.keys()) { if (!fix(k)) continue; for (const [o, n0] of N.get(k)) { if (weg.has(`${k},${o}`)) continue; const L = [k, o]; let v = k, c = o, n = n0; while (!fix(c)) { const [x, nn] = N.get(c).find((q) => q[0] !== v); v = c; c = x; n = Math.max(n, nn); L.push(c); } weg.add(`${k},${o}`); weg.add(`${c},${L[L.length - 2]}`); const a = knoten(k), b = knoten(c); if (a === b && L.length < 5) continue; const Q = A.linie(L, { an: K[a], bis: K[b], dazu: (x, z) => { let c = 0; for (const f of sperre) { const d = Math.hypot(f.x - x, f.z - z) - f.r - 4; if (d < 6) c += 0.5 * (6 - d); } return c; } }); S.push({ i: S.length, a, b, P: Q, lang: Q.lang, n: Number(n.toFixed(1)), breit: Number(klemm(1.1 + 0.16 * n, 1.2, 2.4).toFixed(2)) }); } }
  return glaette(A, { K, S: entwirre(K, S) });
}
/** Wo nur noch zwei Stücke zusammenkommen, wird eines daraus; echte Kreuzungen rücken in die Mitte ihrer Arme, damit kein Weg einen Knick macht */
function glaette(A, netz) {
  let { K, S } = netz; for (let lauf = 0; lauf < 40; lauf++) { let tat = false; for (let k = 0; k < K.length; k++) { if (K[k].id) continue; const T = S.filter((s) => s.a === k || s.b === k); if (T.length !== 2 || T[0] === T[1]) continue; const [p, q] = T, vor = p.b === k ? p.P : [...p.P].reverse(), nach = q.a === k ? q.P : [...q.P].reverse(), a = p.b === k ? p.a : p.b, b = q.a === k ? q.b : q.a; if (a === b) continue; S = S.filter((s) => s !== p && s !== q); const P = [...vor, ...nach.slice(1)]; S.push({ ...p, a, b, P, lang: p.lang + q.lang, n: Math.max(p.n, q.n), breit: Math.max(p.breit, q.breit), roh: 1 }); tat = true; break; } if (!tat) break; }
  for (let k = 0; k < K.length; k++) { if (K[k].id) continue; const T = S.filter((s) => s.a === k || s.b === k); if (T.length < 3) continue; let x = 0, z = 0; for (const s of T) { const P = s.a === k ? s.P : [...s.P].reverse(), q = P[Math.min(P.length - 1, 5)]; x += q[0] / T.length; z += q[1] / T.length; } if (A.h(x, z) > A.meer + 0.6) { K[k].x = x; K[k].z = z; K[k].y = A.h(x, z); } }
  for (const s of S) { const a = K[s.a], b = K[s.b]; let P = gleich(s.P.map((p) => [p[0], p[1]]), 5); P[0] = [a.x, a.z]; P[P.length - 1] = [b.x, b.z]; const n = P.length; for (let r = 0; r < 14; r++) for (let i = 1; i < n - 1; i++) { const w = Math.min(i, n - 1 - i) < 5 || s.roh ? 0.5 : 0.12; P[i][0] += w * ((P[i - 1][0] + P[i + 1][0]) / 2 - P[i][0]); P[i][1] += w * ((P[i - 1][1] + P[i + 1][1]) / 2 - P[i][1]); } for (let r = 0; r < 2 && P.length > 2; r++) { const Q = [P[0]]; for (let i = 0; i < P.length - 1; i++) { const u = P[i], v = P[i + 1]; Q.push([u[0] * 0.75 + v[0] * 0.25, u[1] * 0.75 + v[1] * 0.25], [u[0] * 0.25 + v[0] * 0.75, u[1] * 0.25 + v[1] * 0.75]); } Q.push(P[P.length - 1]); P = Q; } const L = gleich(P, 2.3); s.lang = L.lang; for (const p of L) p.push(A.h(p[0], p[1])); s.P = L; delete s.roh; }
  // Nur Knoten behalten, die noch etwas verbinden
  const neu = new Map(), KK = []; for (const s of S) for (const e of ['a', 'b']) { if (!neu.has(s[e])) { neu.set(s[e], KK.length); KK.push(K[s[e]]); } s[e] = neu.get(s[e]); } return { K: KK, S: S.map((s, i) => ({ ...s, i })) };
}
/** Der Steig am Fuß der Klippe: folgt der Uferlinie vom Höhlentor bis zum flachen Strand. Wo der Hang zu steil ist, tragen Bohlen auf Pfählen ([x, z, y, 1]) */
function klippensteig(A, tor, hin) {
  const h = A.h, m = A.meer, soll = m + 1.15, P = [[tor.x, tor.z, Math.max(h(tor.x, tor.z), m + 1.5), 1]]; let x = tor.x, z = tor.z, rx = 0, rz = 0; for (let i = 0; i < 160; i++) { const e = 2.5, gx = (h(x + e, z) - h(x - e, z)) / (2 * e), gz = (h(x, z + e) - h(x, z - e)) / (2 * e), g = Math.hypot(gx, gz) || 1e-6; let tx = -gz / g, tz = gx / g; if (i === 0 ? tx * (hin.x - x) + tz * (hin.z - z) < 0 : tx * rx + tz * rz < 0) { tx = -tx; tz = -tz; } rx = tx; rz = tz; x += tx * 2.3; z += tz * 2.3; for (let r = 0; r < 3; r++) { const y = h(x, z) - soll, ax = (h(x + 1, z) - h(x - 1, z)) / 2, az = (h(x, z + 1) - h(x, z - 1)) / 2, q = Math.max(0.05, ax * ax + az * az); x -= klemm((y * ax) / q, -1.6, 1.6) * 0.8; z -= klemm((y * az) / q, -1.6, 1.6) * 0.8; } const steil = Math.hypot(h(x + 1.5, z) - h(x - 1.5, z), h(x, z + 1.5) - h(x, z - 1.5)) / 3; P.push([x, z, steil > 0.42 ? m + 1.5 : h(x, z), steil > 0.42 ? 1 : 0]); if (P.length > 6 && P.slice(-5).every((p) => !p[3])) break; } return P;
}
/** Kleine Schlaufen an Kreuzungen fallen weg, wenn man über die übrigen Stücke fast genauso kommt */
function entwirre(K, S) { let L = [...S].sort((a, b) => a.lang - b.lang); for (const s of [...L]) { if (s.lang > 46 || (K[s.a].id && K[s.b].id)) continue; const rest = L.filter((q) => q !== s), w = route({ K, S: rest }, K[s.a], K[s.b]); if (!w) continue; let l = 0; for (let i = 1; i < w.length; i++) l += Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]); if (l < s.lang * 1.6 + 26) L = rest; } return L.sort((a, b) => a.i - b.i).map((s, i) => ({ ...s, i })); }
/** Hängt einen fertigen Weg ans Netz: Sein Ende sucht sich den nächsten vorhandenen Weg und teilt ihn dort */
function haenge(A, netz, P) {
  const e = P[P.length - 1], { K, S } = netz; let b = null, bd = 1e9; for (const s of S) for (let i = 2; i < s.P.length - 2; i++) { const d = Math.hypot(s.P[i][0] - e[0], s.P[i][1] - e[1]); if (d < bd) { bd = d; b = { s, i }; } } if (!b) return; const { s, i } = b, q = s.P[i], W = A.weg({ x: e[0], z: e[1] }, { x: q[0], z: q[1] }); if (!W) return; const L = A.linie(W, { an: { x: e[0], z: e[1] }, bis: { x: q[0], z: q[1] } }), nk = K.length, nt = nk + 1; K.push({ x: q[0], z: q[1], y: q[2], id: null }, { x: P[0][0], z: P[0][1], y: P[0][2], id: 'hoehle' });
  const l = (P2) => P2.reduce((n, p, j) => (j ? n + Math.hypot(p[0] - P2[j - 1][0], p[1] - P2[j - 1][1]) : 0), 0), vorn = s.P.slice(0, i + 1), hinten = s.P.slice(i), alles = [...P, ...L.slice(1)]; S.splice(S.indexOf(s), 1, { ...s, b: nk, P: vorn, lang: l(vorn) }, { ...s, a: nk, P: hinten, lang: l(hinten) }, { a: nt, b: nk, P: alles, lang: l(alles), n: 0.4, breit: 1.35, art: 'klippensteig' }); S.forEach((x, j) => (x.i = j)); netz.N = null;
}
/** Wo man vom Land auf die Stege kommt: die trockene Stelle, die dem Viertel am nächsten liegt */
function landgang(A, v) { let b = null, bd = 1e9; A.jede((k) => { if (A.Y[k] < 0.7 || A.Y[k] > 4) return; const q = A.ort(k), d = weit(q, v); if (d < bd) { bd = d; b = q; } }); return b; }

/** Die nächste Stelle auf den Wegen: Stück s, Abschnitt i, Ort, Abstand d und die Länge bis zu beiden Enden (va, vb) */
export function anschluss(S, q) {
  let b = null; for (const s of S) { if (s.zu) continue; const P = s.P; for (let i = 0; i < P.length - 1; i++) { const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], u = klemm(((q.x - P[i][0]) * dx + (q.z - P[i][1]) * dz) / (dx * dx + dz * dz || 1e-9), 0, 1), x = P[i][0] + dx * u, z = P[i][1] + dz * u, d = Math.hypot(x - q.x, z - q.z); if (!b || d < b.d - 1e-9) b = { s, i, x, z, y: P[i][2] + (P[i + 1][2] - P[i][2]) * u, d }; } }
  if (!b) return null; let va = 0, l = 0; const P = b.s.P; for (let i = 0; i < P.length - 1; i++) { const w = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); if (i === b.i) va = l + Math.hypot(b.x - P[i][0], b.z - P[i][1]); l += w; } b.va = va; b.vb = l - va; return b;
}
/** Der Weg durchs Netz von Stelle zu Stelle: [[x, z, y]…] oder null, wenn beide nicht am Netz hängen. Man betritt und verlässt die Wege dort, wo sie am nächsten liegen, nicht erst an der nächsten Kreuzung */
export function route(netz, a, b) {
  const { K, S } = netz; if (!K.length || !S.length) return null; const an = (q) => { const k = K.indexOf(q); return k >= 0 ? { k } : anschluss(S, q); }, A = an(a), B = an(b); if (!A || !B) return null; const hier = (q, k) => (q.k !== undefined ? (q.k === k ? 0 : 1e18) : Math.min(q.s.a === k ? q.va : 1e18, q.s.b === k ? q.vb : 1e18)), ende = (q) => (q.k !== undefined ? [q.k] : [q.s.a, q.s.b]);
  const N = (netz.N ||= (() => { const L = K.map(() => []); for (const s of S) { L[s.a].push([s, s.b]); L[s.b].push([s, s.a]); } return L; })()), G = new Float64Array(K.length).fill(1e18), V = [], H = new Halde(); for (const k of ende(A)) { const c = hier(A, k); if (c < G[k]) { G[k] = c; H.rein(c, k); } }
  while (H.size) { const k = H.raus(); for (const [s, o] of N[k]) { if (s.zu) continue; const c = G[k] + s.lang; if (c < G[o]) { G[o] = c; V[o] = [s, k]; H.rein(c, o); } } }
  const pa = [a.x, a.z, a.y ?? A.y ?? K[A.k]?.y], pb = [b.x, b.z, b.y ?? B.y ?? K[B.k]?.y], auf = (q) => [q.x, q.z, q.y]; let zu = -1, bc = 1e18; for (const k of ende(B)) { const c = G[k] + hier(B, k); if (c < bc) { bc = c; zu = k; } }
  if (A.s && A.s === B.s && Math.abs(A.va - B.va) <= bc) { const P = A.s.P, vor = A.va <= B.va, L = vor ? P.slice(A.i + 1, B.i + 1) : P.slice(B.i + 1, A.i + 1).reverse(); return [pa, auf(A), ...L.map((p) => [p[0], p[1], p[2]]), auf(B), pb]; }
  if (bc >= 1e18) return null; const T = []; let k = zu; while (V[k]) { T.push(V[k]); k = V[k][1]; } const R = [pa]; if (A.s) { R.push(auf(A)); const P = A.s.P; for (const p of k === A.s.a && A.va <= (A.s.b === k ? A.vb : 1e18) ? P.slice(0, A.i + 1).reverse() : P.slice(A.i + 1)) R.push([p[0], p[1], p[2]]); }
  for (const [s, v] of T.reverse()) for (const p of s.a === v ? s.P : [...s.P].reverse()) R.push([p[0], p[1], p[2]]); if (B.s) { const P = B.s.P; for (const p of zu === B.s.a && B.va <= (B.s.b === zu ? B.vb : 1e18) ? P.slice(0, B.i + 1) : P.slice(B.i + 1).reverse()) R.push([p[0], p[1], p[2]]); R.push(auf(B)); } R.push(pb); return R;
}

/** An der Mühle läuft der Bach gerade durch ihren gemauerten Kanal, 1,72 m neben dem Haus; davor und danach findet er in seinen Lauf zurück. p[4]: hier fassen ihn Mauern */
export function richte(bach, M, h) {
  const s = Math.sin(M.dreh), c = Math.cos(M.dreh); for (const p of bach) { const dx = p[0] - M.x, dz = p[1] - M.z, lx = dx * c - dz * s, lz = dx * s + dz * c, u = Math.abs(lz + 0.6), e = (1.72 - lx) * (1 - glatt(4.8, 12, u)); if (Math.abs(lx) > 10 || !e) continue; p[0] += c * e; p[1] -= s * e; p[2] = h(p[0], p[1]); if (u < 4.7) p[4] = 1; }
}

/** Berufe aus Rohstoffen: Wo etwas zu holen ist, arbeitet jemand. Wohin: die reichste Stelle in Reichweite */
function besetze(A, O, r) {
  const L = [], sehe = (o) => (o.art === 'meer' ? 'krake' : r() < 0.5 ? 'f' : 'm'); for (const B of BERUFE) { const o = O[B.ort]; if (!o) continue; const a = B.st ? A.bester(B.st, o.x, o.z, B.r || 210) : null; if (B.st && (!a || a.w < B.ab)) continue; for (let i = 0; i < B.n; i++) L.push({ i: L.length + 1, id: `${B.ort}/${B.b}${i || ''}`, b: B.b, ort: o.id, volk: o.volk, art: sehe(o), s: Math.floor(r() * 1e6), arbeit: a ? { x: a.x + (r() - 0.5) * 9, z: a.z + (r() - 0.5) * 9 } : { x: o.x + (r() - 0.5) * 12, z: o.z + (r() - 0.5) * 12 } }); } return L;
}

/** Stille Flächen: weit weg von allem, was man baut, mit freiem Blick auf Meer oder Wahrzeichen. Dort baut niemand, auch GENESIS nicht */
function ruhe(A, O, netz, fest) {
  const L = [], P = netz.S.flatMap((s) => s.P.filter((_, i) => i % 6 === 0).map((p) => ({ x: p[0], z: p[1] }))), T = O.turm; for (let n = 0; n < 3; n++) { const q = A.platz((k) => { if (A.Y[k] < 2 || A.s[k] > 0.35) return 0; const o = A.ort(k); if (!A.drin(o.x, o.z, 70)) return 0; let d = 1e9; for (const p of P) d = Math.min(d, weit(p, o)); for (const p of [...Object.values(O), ...fest]) d = Math.min(d, weit(p, o) - (p.R || p.r || 0)); for (const p of L) d = Math.min(d, (weit(p, o) - 90) * 0.7); if (d < 60) return 0; return Math.min(d, 130) / 130 + (T && A.sicht(o.x, o.z, T.x, T.z, 1.7, 20) ? 0.6 : 0) + 0.3 * (1 - glatt(120, 420, A.land[k])); }, 0.5); if (q) L.push({ x: q.x, z: q.z, r: 62 }); } return L;
}
