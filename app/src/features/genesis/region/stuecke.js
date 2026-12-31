// Was in einer Region steht: übersetzt den Plan (plan.js) in Entwürfe für die Bauhütte und in die Spurenkarte (spuren.js).
//
// Jedes Stück hat eine feste Kennung ("hafen/markt", "brunnen"). Gespeichert wird keines davon, nur was der Spieler daran ändert.
// Reine Rechnung ohne three.js.

import { klemm } from './aufnahme.js';
import { route } from './plan.js';

const weit = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), gross = (s) => String(s).toUpperCase();

/** Richtung bergab an einer Stelle; so zeigt die Vorderseite (+z) eines Baus ins Tal oder zum Wasser */
export const talwaerts = (h, x, z, e = 7) => Math.atan2(h(x - e, z) - h(x + e, z), h(x, z - e) - h(x, z + e));

/** @returns {Array<{ id, d, x, z, dreh, y?, name?, eben? }>} d: Gedanke (schoepfung/gedanke.js) · eben: [Meter nach vorn, Halbmesser, Saum] des ebenen Bodens, wenn er kleiner ist als der Bau */
export function stuecke(p, h, meer = 0) {
  const { O } = p, L = [], rein = (id, d, x, z, dreh = 0, mehr = {}) => L.push({ id, d, x, z, dreh, ...mehr }), teil = (r, volk, m = {}) => ({ r, lt: { volk, saat: p.saat % 9973, ...m } }), viertel = (id, art, q, R, n, volk, saat, frei = [], mehr = {}) => rein(id, { r: 'viertel', siedl: { art, saat, R, n, volk, ...(volk === 'meer' ? {} : { nachbar: volk === 'kalk' ? 'steg' : 'kalk' }), ...(frei.length ? { frei } : {}) } }, q.x, q.z, 0, { name: q.name, ...mehr });
  if (O.dorf) { const q = O.dorf, m = [[0, 0, 5.4]]; for (const s of p.netz.S) for (const [i, P] of s.P.entries()) if (i % 4 === 0 && Math.hypot(P[0] - q.x, P[1] - q.z) < 34) m.push([P[0] - q.x, P[1] - q.z, 1.5]); viertel('dorf', 'dorf', q, 31, 11, 'kalk', p.saat + 1, m.slice(0, 12)); rein('brunnen', teil('brunnenhaus', 'kalk'), q.x, q.z, 0.3, { y: h(q.x, q.z) + 0.12, eben: [0, 3.3, 9], name: { de: `Brunnen von ${q.name.kurz}`, en: `Well of ${q.name.kurz}` } }); }
  for (const v of p.viertel) { const m = []; for (const s of p.netz.S) for (const [i, P] of s.P.entries()) if (i % 5 === 0 && Math.hypot(P[0] - v.x, P[1] - v.z) < v.R + 2) m.push([P[0] - v.x, P[1] - v.z, 1.5]); viertel(v.id, v.art, v, v.R, v.n, v.volk, v.saat, v.art === 'pfahl' ? [] : m.slice(0, 12), { name: VIERTELNAME[v.art](O.hafen.name.kurz) }); }
  if (O.muehle) rein('muehle', teil('wassermuehle', 'kalk'), O.muehle.x, O.muehle.z, O.muehle.dreh, { name: O.muehle.name });
  if (O.turm) rein('turm', { b: 'leuchtturm', g: { s: p.saat % 997, hoch: 1.15 } }, O.turm.x, O.turm.z, talwaerts(h, O.turm.x, O.turm.z), { name: O.turm.name });
  if (O.bruch) rein('bruch', teil('steinbruch', 'kalk', { r: 10 }), O.bruch.x, O.bruch.z, talwaerts(h, O.bruch.x, O.bruch.z, 12), { name: O.bruch.name });
  if (O.saline) rein('saline', teil('salzgarten', 'steg', { r: 12 }), O.saline.x, O.saline.z, talwaerts(h, O.saline.x, O.saline.z), { name: O.saline.name });
  if (O.hoehle) rein('hoehle', teil('hoehlentor', 'steg'), O.hoehle.x, O.hoehle.z, O.hoehle.dreh, { y: Math.max(h(O.hoehle.x, O.hoehle.z), meer + 1.4), name: O.hoehle.name, eben: [-1.3, 2.1, 1.5] });
  if (O.quelle) rein('quelle', teil('quelltopf', 'kalk'), O.quelle.x, O.quelle.z, Math.atan2((O.dorf || O.quelle).x - O.quelle.x, (O.dorf || { z: O.quelle.z + 1 }).z - O.quelle.z), { name: O.quelle.name });
  if (O.weide) rein('weide', teil('hofscheune', 'kalk', { r: 8 }), O.weide.x, O.weide.z, Math.atan2(O.dorf.x - O.weide.x, O.dorf.z - O.weide.z), { name: O.weide.name });
  if (O.meer) { viertel('meer', 'meer', O.meer, 25, 9, 'meer', p.saat + 5, [], { y: h(O.meer.x, O.meer.z) }); // Bojen vom Land hinaus: dort geht es hinunter
    const a = p.boje || O.hafen || O.meer, l = weit(a, O.meer), n = Math.max(1, Math.min(4, Math.round(l / 26))); for (let i = 0; i < n; i++) { const t = (i + 1) / n, x = a.x + (O.meer.x - a.x) * t * (1 - 15 / l), z = a.z + (O.meer.z - a.z) * t * (1 - 15 / l), y = h(x, z), tief = meer - y; if (tief > 1.6 && tief < 13) rein(`boje${i}`, teil('leuchtboje', 'meer', { tief: Number(tief.toFixed(2)) }), x, z, 0, { y }); } }
  for (const s of p.netz.S) { let a = -1; for (let i = 0; i <= s.P.length; i++) { const q = s.P[i], v = s.P[i + 1] || s.P[i - 1] || q, st = q && v && v !== q ? Math.abs(v[2] - q[2]) / (Math.hypot(v[0] - q[0], v[1] - q[1]) || 1) : 0, da = q && (q[3] || st > 0.34); if (da && a < 0) a = Math.max(0, i - 1); if ((!da || i - a > 90) && a >= 0) { const Q = s.P.slice(a, Math.min(s.P.length, i + 1)); a = -1; if (Q.length < 2) continue; const x = Q.reduce((n, o) => n + o[0], 0) / Q.length, z = Q.reduce((n, o) => n + o[1], 0) / Q.length, y = Math.min(...Q.map((o) => o[2])); rein(`weg${s.i}.${i}`, { r: 'weg', weg: Q.map((o) => [Number((o[0] - x).toFixed(2)), Number((o[1] - z).toFixed(2)), Number((o[2] - y).toFixed(2)), o[3] ? 1 : 0]), lt: { volk: s.art ? 'steg' : 'kalk' } }, x, z, 0, { y }); } } }
  L.push(...tafeln(p, h)); return L;
}
const VIERTELNAME = { markt: (n) => ({ de: `Markt von ${n}`, en: `${n} Market` }), pfahl: (n) => ({ de: `Pfahlviertel von ${n}`, en: `${n} Stilts` }), werft: (n) => ({ de: `Werft von ${n}`, en: `${n} Shipyard` }), ober: (n) => ({ de: `Kalkviertel von ${n}`, en: `${n} Limestone Quarter` }) };

/** Wegtafeln an Kreuzungen: Jeder Arm nennt den Ort, zu dem man auf diesem Weg am schnellsten kommt */
function tafeln(p, h) {
  const { K, S } = p.netz, L = [], Z = p.orte.filter((o) => !['quelle', 'acker', 'meer'].includes(o.id)); for (let k = 0; k < K.length; k++) { const T = S.filter((s) => s.a === k || s.b === k); if (T.length < 3 || L.length > 6 || L.some((q) => Math.hypot(q.x - K[k].x, q.z - K[k].z) < 55)) continue; const A = []; for (const s of T) { const P = s.a === k ? s.P : [...s.P].reverse(), q = P[Math.min(4, P.length - 1)], w = Math.atan2(q[0] - K[k].x, q[1] - K[k].z); let b = null, bl = 1e9; for (const o of Z) { if (weit(o, K[k]) < 24) continue; const R = route(p.netz, K[k], o); if (!R || R.length < 4) continue; const r = R[Math.min(5, R.length - 1)], d = Math.atan2(r[0] - K[k].x, r[1] - K[k].z); if (Math.abs(Math.atan2(Math.sin(d - w), Math.cos(d - w))) > 0.6) continue; let l = 0; for (let i = 1; i < R.length; i++) l += Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1]); if (l < bl && !A.some((x) => x[0] === gross(o.name.de))) { bl = l; b = o; } } if (b) A.push([gross(b.name.de).slice(0, 18), w]); } if (A.length < 2) continue;
    // Neben dem Weg, im größten Winkel zwischen zwei Armen
    const W = A.map((x) => x[1]).sort((a, b) => a - b); let gw = 0, gm = 0; for (let i = 0; i < W.length; i++) { const d = ((W[(i + 1) % W.length] - W[i] + 12.566) % 6.2832) || 6.2832; if (d > gw) { gw = d; gm = W[i] + d / 2; } } const x = K[k].x + Math.sin(gm) * 2.6, z = K[k].z + Math.cos(gm) * 2.6; L.push({ id: `tafel${k}`, d: { r: 'wegtafel', lt: { volk: 'kalk', arme: A } }, x, z, dreh: 0, y: h(x, z) }); } return L;
}

/** Malt Wege, Bachbett, Plätze und Felder. S: Spuren */
export function male(S, p, bett = null) {
  for (const s of p.netz.S) { const n = s.P.length; if (s.art) { const Q = s.P.filter((q) => !q[3]); if (Q.length > 1) S.weg(Q, s.breit); } else S.weg(s.P, (i) => s.breit * (1 + 0.16 * Math.sin(i * 0.7 + s.i) + 0.1 * Math.sin(i * 0.23)) * (i < 2 || i > n - 3 ? 1.15 : 1)); }
  if (p.bach) S.bett(p.bach, (i) => (bett ? (bett.L[i].e > 0.2 ? 2 * bett.L[i].b + 0.5 : 0.1) : 1.6)); const { O } = p; if (O.dorf) { S.platz(O.dorf.x, O.dorf.z, 11, 0.9); S.platz(O.dorf.x, O.dorf.z, 25, 0.42); } for (const v of p.viertel) S.platz(v.x, v.z, v.R * 0.9, { markt: 0.95, werft: 0.8, ober: 0.5, pfahl: 0 }[v.art]);
  if (O.muehle) S.platz(O.muehle.x, O.muehle.z, 6, 0.8); if (O.bruch) S.platz(O.bruch.x, O.bruch.z, 12, 1); if (O.saline) S.platz(O.saline.x, O.saline.z, 13, 1); if (O.weide) S.platz(O.weide.x, O.weide.z, 7, 0.7); if (O.quelle) S.platz(O.quelle.x, O.quelle.z, 5, 0.5); if (O.turm) S.platz(O.turm.x, O.turm.z, 7, 0.6);
  if (O.acker) { const w = 0.93; for (const [a, b, x, z] of [[8, 6, 0, 0], [7, 6, 14.5, 3], [8, 5, -3, 13.5], [6.5, 5.5, 13, 15.5]]) S.acker(O.acker.x + x * Math.cos(w) + z * Math.sin(w), O.acker.z - x * Math.sin(w) + z * Math.cos(w), a, b, w); }
  return S;
}
