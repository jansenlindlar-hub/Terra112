// Der Dichter: Aus einem Anlass (anlaesse.js), den Leuten, die wirklich an einem Ort wohnen, und dem Baukasten (schritte.js) setzt er eine Geschichte zusammen – und
// spielt sie dann selbst durch, bevor sie jemand zu sehen bekommt. Drei gerechnete Wanderer gehen jeden Entwurf auf dem wirklichen Gelände ab: einer in Ruhe, einer in
// Eile, einer, der dauernd stehen bleibt. Kommt auch nur einer nicht ans Ende, ist der Entwurf hinfällig. Von den übrigen bleibt, was am besten fließt:
// nicht zu kurz, nicht zu lang, Gehen und Stillsein im Wechsel, und anders als alles, was es an anderen Orten schon gibt.
//
// Reine Rechnung. Ein Abenteuer: { v, p: Anlass, a, b: Bewohner, S: [{ k: Schrittart, s: Startzahl, f: welcher Satz, … }], w: nach so vielen Schritten kommt der Wendepunkt }.

import { klemm, streu, wuerfel } from '../spiele/bahn.js';
import { ANLAESSE } from './anlaesse.js';
import { ART, SCHRITTE, bau } from './schritte.js';

export const WANDERER = { ruhig: { eile: 0, zittern: 0.05, tempo: 1, traeumt: 0 }, eilig: { eile: 1, zittern: 0.15, tempo: 1.25, traeumt: 0 }, vertraeumt: { eile: 0.3, zittern: 0.2, tempo: 0.8, traeumt: 0.012 } };
const LAENGSTENS = 300, trapez = (x, a, b, c, d) => (x <= a || x >= d ? 0 : x < b ? (x - a) / (b - a) : x > c ? (d - x) / (d - c) : 1), nimm = (r, L) => L[Math.floor(r() * L.length)];

/** Wer kann {b} sein? Am liebsten jemand, der {a} etwas bedeutet */
function zweiter(a, leute, r) { const L = leute.filter((p) => p.i !== a.i); if (!L.length) return null; return L.find((p) => a.freunde?.includes(p.i)) || L.find((p) => a.gegner?.includes(p.i)) || nimm(r, L); }

/**
 * Ein Entwurf. X: { genre: [Namen], leute: [{ i, freunde, gegner, k }] die hier wohnen, spiel: Schlüssel des Spiels am Ort oder null, war: [Anlässe, die es schon gibt] }
 * @returns {object|null}
 */
export function entwirf(X, r) {
  const L = X.leute; if (!L.length) return null; const K = Object.entries(ANLAESSE).filter(([, A]) => X.genre.includes(A.g) && (!A.b || L.length > 1)); if (!K.length) return null; const frisch = K.filter(([p]) => !X.war?.includes(p)), alle = frisch.length ? frisch : K.filter(([p]) => p !== X.war?.at(-1)), haupt = alle.filter(([, A]) => A.g === X.genre[0]), [p, A] = nimm(r, haupt.length && r() < 0.72 ? haupt : alle.length ? alle : K);
  const a = L.length > 1 && r() < 0.5 ? L.reduce((x, y) => ((y.freunde?.length || 0) + (y.k ? 1 : 0) > (x.freunde?.length || 0) + (x.k ? 1 : 0) ? y : x)) : nimm(r, L), b = A.b ? zweiter(a, L, r) : null, andere = L.filter((q) => q.i !== a.i && q.i !== b?.i), S = []; const slots = r() < 0.72 ? ['s1', 's2', 's3'] : ['s1', 's3'];
  for (const slot of slots) {
    const M = []; A[slot].forEach(([arten], f) => { for (const k of arten) { if (k === 'stimmen' && andere.length + (b ? 1 : 0) < 2) continue; if (k === 'spiel' && !X.spiel) continue; if (S.length && (S.at(-1).k === k || ART[S.at(-1).k] === ART[k])) continue; M.push([k, f]); } }); if (!M.length) { if (slot === 's2') continue; return null; } const [k, f] = nimm(r, M), q = { k, slot, f, s: Math.floor(r() * 1e6) };
    if (k === 'folgen') { q.n = 3 + Math.floor(r() * 2); if (r() < 0.3) q.nacht = 1; } if (k === 'tragen') { q.n = 1 + Math.floor(r() * 2); if (A.heim && slot === 's3') q.heim = 1; } if (k === 'begleiten') { q.n = 2; q.wen = A.wen === 'b' && b ? 'b' : 'a'; if (A.heim) q.heim = 1; } if (k === 'echo') q.n = 3; if (k === 'flamme') q.n = 3 + (r() < 0.35 ? 1 : 0); if (k === 'spur') q.n = 4 + Math.floor(r() * 2); if (k === 'wache') { q.dauer = Math.round(24 + 10 * r()); q.stunden = Math.round(5 + 4 * r()); } if (k === 'stimmen') q.leute = [...andere].sort(() => r() - 0.5).concat(b ? [b] : []).slice(0, 3).map((x) => x.i); if (k === 'spiel') q.was = X.spiel; S.push(q);
  }
  return S.length < 2 ? null : { v: 1, p, a: a.i, b: b?.i || 0, S, w: S.length - 1 };
}

/** Eine Welt nur zum Rechnen: Boden und Hindernisse sind echt, alles andere wird mitgeschrieben */
function probewelt(W0, saat) { const r = wuerfel(saat), Z = { nacht: r() < 0.5 ? 1 : 0, last: 0, n: 0, zeit: 0, wo: new Map() }, nix = () => {}; return { Z, R: W0.R, mitte: W0.mitte, herz: W0.herz, h: W0.h, frei: W0.frei, welt: W0.welt, schiebe: W0.schiebe, farbe: () => [1, 1, 1], ton: nix, erinnere: nix, aussage: nix, hinweis: nix, figur: nix, nacht: () => Z.nacht, nachtwarten: () => { Z.nacht = 1; Z.zeit += 7; }, uhr: nix, schwer: (g) => { Z.last = g; }, wo: (i) => { let p = Z.wo.get(i); if (!p) { const a = (streu(`${i}/${saat}`) % 628) / 100, l = (0.25 + 0.5 * r()) * W0.R; Z.wo.set(i, (p = W0.frei(Math.sin(a) * l, Math.cos(a) * l))); } return p; }, stand: () => Z.n, spielOrt: () => (Z.so ||= W0.frei(0, W0.R * 1.15)) }; }

/** Ein Wanderer geht die Geschichte ab. Generator, ein Häppchen je Schritt. @returns {{ ok, t, weg, warte, S: [{ k, t, fehl }] }} */
export function* wandere(g, W0, wer = 'ruhig', saat = 1) {
  const T = WANDERER[wer], r = wuerfel(streu(`${wer}/${saat}`)), W = probewelt(W0, streu(`w/${saat}`)), P = { ...W0.frei(0, W0.R * 0.5), tempo: 0, tarnung: 0 }, S = [], dt = 0.1; let t0 = 0, weg = 0, warte = 0, still = 0; for (const q of g.S) {
    let s; try { s = bau(W, q); } catch { return { ok: false, S, grund: `${q.k} lässt sich nicht bauen` }; } let t = 0, traum = 0, zit = 0, tipp = 0, takt = 0; while (!s.fertig && t < LAENGSTENS) {
      if (++takt % 60 === 0) yield;
      const nah = []; s.update(dt, P, null, nah); if (s.fertig) break; t += dt; if (tipp > 0) tipp -= dt; if (r() < 0.05) zit = (r() - 0.5) * 2 * T.zittern; if (traum <= 0 && r() < T.traeumt) traum = 2 + 3 * r(); traum -= dt; const Q = s.rat(P, zit, T.eile); let v = 0; if (Q.spielt) { t += 70; W.Z.n++; } else if (Q.tu) { if (tipp <= 0) { const n = nah.find((x) => Math.hypot(x.x - P.x, x.z - P.z) < x.r); if (n) { n.tu(); tipp = 0.12; } } } else if (Q.x !== undefined && traum <= 0) { const dx = Q.x - P.x, dz = Q.z - P.z, l = Math.hypot(dx, dz) || 1; v = Math.min(l / dt, Q.tempo * T.tempo) * (1 - 0.6 * W.Z.last); const n = W.schiebe(P.x + (dx / l) * v * dt, P.z + (dz / l) * v * dt); weg += Math.hypot(n.x - P.x, n.z - P.z); P.x = n.x; P.z = n.z; P.y = W.h(P.x, P.z); } P.tempo = v; still = v < 0.4 ? still + dt : 0; P.tarnung = still > 1.6 ? Math.min(1, P.tarnung + dt) : 0; if (v < 0.4) warte += dt;
    } s.ende(); W.Z.last = 0; S.push({ k: q.k, t, fehl: s.fehl }); t0 += t; if (!s.fertig) return { ok: false, t: t0, weg, warte, S, grund: `${wer}: ${q.k} dauert zu lang` }; yield;
  } return { ok: true, t: t0 + W.Z.zeit, weg, warte, S };
}

/** Wie gut ist sie? E: Ergebnisse der drei Wanderer, andere: Schrittfolgen, die es schon gibt. @returns {number} 0 verworfen … 10 */
export function bewerte(g, E, andere = []) {
  const { ruhig, eilig, vertraeumt } = E; if (![ruhig, eilig, vertraeumt].every((e) => e?.ok)) return 0; const t = ruhig.t, arten = new Set(g.S.map((s) => ART[s.k])), dauer = trapez(t, 45, 110, 330, 560), weg = trapez(ruhig.weg, 50, 120, 480, 900), ruhe = trapez(ruhig.warte / t, 0.02, 0.14, 0.62, 0.9), lang = Math.max(...ruhig.S.map((s) => s.t)), neu = Math.min(1, ...andere.map((x) => { const A = new Set(x.split('/')), gleich = g.S.filter((s) => A.has(s.k)).length / g.S.length; return 1 - gleich * 0.8; })), fordert = klemm((eilig.S.reduce((a, s) => a + s.fehl, 0) - ruhig.S.reduce((a, s) => a + s.fehl, 0)) / 3 + 0.3, 0, 1);
  if (!dauer || !weg || lang > 210 || vertraeumt.t > 900) return 0; return Number((10 * (0.24 * dauer + 0.12 * weg + 0.14 * ruhe + 0.2 * (arten.size / g.S.length) + 0.16 * neu + 0.06 * fordert + 0.08 * (g.S.length > 2 ? 1 : 0.4))).toFixed(2));
}
export const folge = (g) => g.S.map((s) => s.k).join('/');

/** Sucht das beste Abenteuer für einen Ort. Generator: ein Häppchen je Schritt, damit es neben dem Bild laufen kann. X wie bei entwirf, dazu andere: [Schrittfolgen anderer Orte] */
export function* erfinde(X, W0, { saat = 1, versuche = 14 } = {}) {
  const r = wuerfel(streu(`abenteuer/${saat}`)), gruende = {}; let best = null, n = 0; for (let i = 0; i < versuche * 3 && n < versuche; i++) { const g = entwirf(X, r); if (!g) continue; n++; const E = {}; let tot = false; for (const wer of ['ruhig', 'eilig', 'vertraeumt']) { const it = wandere(g, W0, wer, saat * 31 + i); let q; do { q = it.next(); yield; } while (!q.done); E[wer] = q.value; if (!q.value.ok) { gruende[q.value.grund] = (gruende[q.value.grund] || 0) + 1; tot = true; break; } } if (tot) continue; const note = bewerte(g, E, X.andere); if (note && (!best || note > best.note)) best = { g, note, mass: { t: Math.round(E.ruhig.t), eilig: Math.round(E.eilig.t), weg: Math.round(E.ruhig.weg) } }; if (best && n >= 7 && best.note > 8.4) break; } return best ? { ...best, probiert: n, gruende } : { g: null, probiert: n, gruende };
}

/** Aus gespeicherten Daten wieder ein Abenteuer machen, oder null */
export function pruefe(j) {
  const ganz = (x, a, b, d) => { x = Math.round(Number(x)); return Number.isFinite(x) ? klemm(x, a, b) : d; }; if (!j || j.v !== 1 || !Object.hasOwn(ANLAESSE, j.p) || !Array.isArray(j.S)) return null; const A = ANLAESSE[j.p], S = []; for (const q of j.S.slice(0, 5)) { if (!q || !Object.hasOwn(SCHRITTE, q.k) || !['s1', 's2', 's3'].includes(q.slot) || !A[q.slot][q.f]?.[0].includes(q.k)) return null; const o = { k: q.k, slot: q.slot, f: q.f, s: ganz(q.s, 0, 1e6, 1) }; if (q.n !== undefined) o.n = ganz(q.n, 1, 6, 3); if (q.nacht) o.nacht = 1; if (q.heim) o.heim = 1; if (q.k === 'begleiten') o.wen = q.wen === 'b' && j.b ? 'b' : 'a'; if (q.k === 'wache') { o.dauer = ganz(q.dauer, 10, 60, 28); o.stunden = ganz(q.stunden, 1, 14, 6); } if (q.k === 'stimmen') { o.leute = (Array.isArray(q.leute) ? q.leute : []).filter(Number.isInteger).slice(0, 4); if (!o.leute.length) return null; } if (q.k === 'spiel') { o.was = String(q.was || '').replace(/[^\w,-]/g, '').slice(0, 40); if (!o.was) return null; } S.push(o); } if (S.length < 2 || !Number.isInteger(j.a) || (A.b && !Number.isInteger(j.b))) return null; return { v: 1, p: j.p, a: j.a, b: Number.isInteger(j.b) ? j.b : 0, S, w: ganz(j.w, 1, S.length, S.length - 1) };
}
