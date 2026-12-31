// Rückschau: Eine Welt lohnt sich, wenn ihre Erbauerin mehr weiß als ihre Bewohnerin.
//
// Nach einem Leben weiß GENESIS Dinge, die sie an früheren Weggabelungen nicht wusste. Sie baut aus dem späteren Wissen eine Welt, setzt ihr früheres Ich hinein – mit genau dem
// Wissensstand von damals – und lässt es an der alten Weggabelung verschiedene Versuche beginnen. Danach forscht das frühere Ich selbstständig weiter, mit demselben Verfahren wie draußen.
// Zurück kommt je Versuch eine einzige Zahl: wie gut die Bewohnerin ihre Welt am Ende kennt. Aus vielen solchen Weggabelungen wird in der Werkstatt ein neues P (werkstatt.js).
//
//   Rückkanal offen     das frühere Ich forscht nach dem Versuch weiter; gemessen wird später (dauer)
//   nur flach           gemessen wird sofort nach dem Versuch, geteilt durch seinen Preis; niemand forscht in der Welt
//
// Alles läuft durch dieselbe Verwaltung wie jede andere Welt: Die Kinder sind gewöhnliche Welten, die Antwort ist gewöhnliche Post.

import { zufall } from '../sprache.js';
import { Lage } from './lage.js';
import { Lerner } from './lerner.js';
import { VOR } from './merker.js';
import { Modell, ausgang } from './modell.js';
import { MERKMALE, ROLLEN } from './verfahren.js';
import { Welt } from './welt.js';

/** Ein zufälliges Muster aus der Sprache der Verfahren. Keine Vorliebe für irgendeine Aufgabe, nur kurze Muster sind häufiger */
export function zufallsMuster(r) {
  for (;;) { const n = 1 + Math.floor(r() ** 1.3 * 5), M = []; for (let i = 0; i < n; i++) { const u = r(); let a = u < 0.3 ? 'Z' : u < 0.55 ? 'Y' : u < 0.7 ? 'X' : u < 0.84 ? 'R' : u < 0.92 ? 'Q' : 'F'; if (i === 0 && r() < 0.45) a = 'F'; const v = r(), m = a === 'F' || a === 'Q' || v < 0.55 ? 1 : v < 0.65 ? 2 : v < 0.7 ? 3 : v < 0.73 ? 4 : v < 0.88 ? 'm' : v < 0.95 ? 'm+1' : 'm-1'; if (a === 'F' && M.at(-1)?.[0] === 'F') continue; M.push([a, m]); } while (M.at(-1)?.[0] === 'F') M.pop(); if (M.length && M.some((x) => x[0] !== 'F')) return M; }
}
export const musterName = (M) => M.map((x) => (x[1] === 1 ? x[0] : `${x[0]}${x[1]}`)).join(' ');

/** Merkt sich Weggabelungen eines Lebens. anteil: so viele Entscheidungen werden aufgehoben */
export function merkeWege(anteil, saat, hoechst = 60) { const L = [], r = zufall(saat * 7 + 3); return { L, beiEntscheidung(w, D) { if (w.mutter !== null || r() >= anteil || L.length >= hoechst) return; const l = w.lerner; L.push({ T: l.T, zeit: w.zeit, echt: w.echt, rest: w.restAnteil(), wissen: l.wissen(), plan: Uint8Array.from(D.L[0].p), eigene: D.L.slice(1, 3).map((x) => Uint8Array.from(x.p)), saat: w.saat, fragenAlt: w.fragenAlt }); } }; }

/** Das frühere Ich, wie es an der Weggabelung stand */
function frueher(w, g) { const l = Lerner.aus(g.wissen, { L: w.L, arbeit: w.netz.uhr }), b = Object.assign(Object.create(Welt.prototype), { netz: w.netz, umg: w.umg, lerner: l, P: w.P, w: zufall(g.saat * 31 + g.T + 1), saat: g.saat, zw: null, art: 'erkunde', brauchtDanach: true, brauchtOffen: true, fragenAlt: -1, F: null }); b.restAnteil = () => g.rest; return b; }

/**
 * Baut für eine Weggabelung die Welten der Rückschau.
 * @param w die Welt, die zurückblickt (mit ihrem späteren Wissen) · g: Weggabelung · o: { dauer, andere, wahrheiten, keime, flach }
 * @returns {object|null} { lage, A: [{ p, f, muster, u }] }; u wird gefüllt, sobald die Post der Kinder kommt
 */
export function blickeZurueck(w, g, { dauer = 24, andere = 8, wahrheiten = 2, vorrat = null, wert = null, flach = false, r, versatz = 0 }) {
  const spaet = w.lerner, b = frueher(w, g), l = b.lerner, lage = new Lage(b), A = [], da = new Set(), nimm = (p, muster, quelle) => { if (!p?.length) return; const k = p.join(); if (da.has(k)) return; da.add(k); A.push({ p: Uint8Array.from(p), muster, quelle, f: null, u: 0, n: 0 }); };
  nimm(g.plan, null, 'damals gewählt'); for (const p of g.eigene) nimm(p, null, 'damals erwogen');
  // Was später den Durchbruch brachte: der Weg vom letzten frischen Anfang bis zur nächsten Überraschung
  { const t1 = nächsteUeberraschung(spaet, l.T); if (t1 >= 0) { let t0 = t1; while (t0 > 0 && !spaet.F[t0] && t1 - t0 < 11) t0--; const p = spaet.F[t0] ? [l.k] : []; for (let t = t0; t <= t1; t++) p.push(spaet.A[t]); nimm(p, null, 'später erfolgreich'); } }
  const V = vorrat ? vorrat.slice() : null; for (let i = 0; i < andere * 3 && A.length < andere + 3 && (!V || V.length); i++) { const M = V ? V.splice(Math.floor(r() * V.length), 1)[0] : zufallsMuster(r), p = belegung(lage, M, r, wert); if (p) nimm(p, M, 'neu erdacht'); }
  if (A.length < 4) return null; for (const a of A) a.f = lage.merkmale(a.p);
  // Dieselben Welten für jeden Versuch: gleiche Wahrheit, gleiche Füllung, gleicher Zufall. Nur der erste Versuch ist verschieden
  const auswahl = new Set(); for (const e of l.E) for (const d of e.m) if (d < l.D0) auswahl.add(d); for (const e of spaet.E.slice(0, 3)) for (const d of e.m) if (d < l.D0) auswahl.add(d); for (const e of spaet.E.slice(0, 3)) for (const d of spaet._kette(e).K) if (d < l.D0) auswahl.add(d);
  const fall = { T: l.T, A, offen: 0 }, nr = (w.rueck ||= []).push(fall) - 1; let von = l.T; while (von > 0 && !g.wissen.F[von - 1]) von--; const anfangFrisch = g.wissen.neu; von = anfangFrisch ? l.T : Math.max(0, von - 1);
  for (let j = 0; j < wahrheiten; j++) {
    const e = spaet.E[Math.min(j, spaet.E.length - 1)], saat = Math.floor(r() * 1e6) + 1 + versatz, u = Modell.aus(spaet, e, { saat, kosten: w.umg.kosten, frisch: w.umg.frisch, frageart: w.umg.frageart }), z = new Int32Array(u.n); u.neu(z); for (let t = von; t < l.T; t++) u.tue(z, g.wissen.A[t]);
    for (let i = 0; i < A.length; i++) { const a = A[i], t = l.tochter([...auswahl], { saat, dazu: 40, arbeit: w.netz.uhr }); if (flach) { a.u += flacheProbe(t, u, z, a, saat, w); a.n++; continue; } w.netz.neueWelt({ mutter: w.id, tiefe: w.tiefe + 1, umg: u, P: w.P, L: w.L, saat, art: 'probe', topf: 4e7, lerner: t, auftrag: { von: null, z: Array.from(z), plan: Array.from(a.p), dauer: Math.max(dauer, a.f[0]), fall: nr, a: i }, grund: { rueckschau: true, T: l.T, j } }); fall.offen++; }
  } return fall;
}
/** Setzt ein Muster in einen einzigen Plan um: zufällig belegt, oder jede zweite Mal die Belegung, die eine Bewertung vorzieht */
export function belegung(lage, M, r, wert) { const P = lage.plaene(M, 60); if (!P.length) return null; if (!wert || r() < 0.5) return P[Math.floor(r() * P.length)].p; let b = null, m = -Infinity; for (let i = 0; i < Math.min(10, P.length); i++) { const p = P[Math.floor(r() * P.length)].p, v = wert(lage.merkmale(p)); if (v > m) { m = v; b = p; } } return b || P[0].p; }
export function nächsteUeberraschung(l, ab) { const e = l.E[0]; if (!l._erst) l._erst = new Map(); const s = `${l.T}.${l._name(e.m)}`; let F = l._erst.get(s); if (!F) { F = new Uint8Array(l.T); const da = new Uint8Array(e.n); for (let t = 0; t < l.T; t++) { let z = l.A[t]; for (let j = 0; j < e.m.length; j++) z = z * e.w[j] + l.V[t * l.M + e.m[j]]; if (!da[z]) { da[z] = 1; F[t] = 1; } } l._erst.set(s, F); } for (let t = ab; t < l.T; t++) if (F[t]) return t; return -1; }
/** Nur ausrechnen, nicht forschen: Was weiß sie unmittelbar nach dem Versuch mehr, je Einheit Kosten? */
function flacheProbe(t, u, z0, a, saat, w) { const z = z0.slice(), r = zufall(saat * 17 + 5), F = Array.from({ length: 16 }, () => { const f = u.fragen(u.k, r); return [f, ausgang(u, f)]; }), gut = () => { let s = 0; for (const [f, o] of F) s += t.gewichtAuf(f, o); return s / F.length; }, vor = gut(); for (const x of a.p) if (x === u.k) { u.neu(z); t.frisch(); } else t.erlebe(x, u.tue(z, x)); return (gut() - vor) / a.f[0]; }
export const FELDER = MERKMALE.length, ALLE_ROLLEN = ROLLEN, RUECK = VOR;
