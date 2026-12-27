// GENESIS baut die eigene Methode um. Jede Änderung muss einen Zweikampf auf denselben Übungswelten gewinnen; sonst bleibt alles, wie es war.
//   node methode_lauf.mjs <saat> <minuten> <ausgabe.json> [weltenAb]
import fs from 'node:fs';
import { folge, LERN } from './aufgaben.mjs';
import { ertrag, welt } from './welten.mjs';
import { Genesis, URMETHODE, breite } from '../../app/src/kern/genesis.js';
import { Beobachtung, erforsche } from '../../app/src/kern/gesetze.js';
import { befund, nurMethode, regeln, variante, zweikampf } from '../../app/src/kern/methode.js';
import { OPS, zufall } from '../../app/src/kern/sprache.js';

export function lerneMethode({ von = URMETHODE, saat = 1, minuten = 8, weltenAb = 100, zahl = 6, melde = () => {}, hoechstens = 1e9 } = {}) {
  const r = zufall(saat * 101 + 7), t0 = performance.now(), W = Array.from({ length: zahl }, (_, i) => welt(weltenAb + i)), P = []; let M = von, E = new Map(); const messe = (m, w, voll) => ertrag(m, w, { zurueck: voll });
  // Erst zusehen: Was kostet die eigene Suche, was ist vergeblich? Daraus entstehen die Gesetze und der Vorrat an Regeln
  const e0 = messe(M, W[0], true), B = new Beobachtung(), G0 = new Genesis({ methode: M, budget: 2e6 }); G0.horcht = (S) => B.haenge(S); for (const q of folge(LERN, 40, saat * 17 + 3, { reihum: true })) G0.loese(q.aufgabe); const F = erforsche(B, r, { fragen: 1200, budget: 5e7 }); G0.horcht = null;
  let D = befund(e0.G); const namen = Object.keys(OPS), n = Math.max(1, e0.G.zaehler.geloest), erf = namen.map((o) => (e0.G.erfolg[o] || 0) / n), wz = [...e0.G.W.values()], EE = [...erf, ...wz.map((w) => (w.gebraucht || 0) / n)], T = [...namen.map(() => 0), ...wz.map(() => 1)], Zi = [...namen.map((o) => (OPS[o].sigs.some((s) => s.a === 'z') ? 1 : 0)), ...wz.map((w) => (w.aus === 'z' ? 1 : 0))], Br = [...namen.map(breite), ...wz.map((w) => w.ein.length)], vorrat = { regeln: regeln([EE, T, Zi, Br], { bis: 5 }), gesetze: F.gesetze.L.map((g) => ({ t: g.t, typ: g.typ, statt: g.statt, art: g.art })) };
  for (const w of W) E.set(w.saat, w === W[0] ? e0.y : messe(M, w)); const mittel = () => [...E.values()].reduce((a, b) => a + b, 0) / E.size; const start = mittel(); melde(`Am Anfang ${start.toFixed(3)} · vergeblich ${(100 * B.vergeblich / B.n).toFixed(0)} % · Fragen ${F.protokoll.length}, Gesetze ${F.gesetze.L.length} · Regeln zur Wahl ${vorrat.regeln.length}`);
  let versuche = 0; while ((performance.now() - t0) / 6e4 < minuten && versuche < hoechstens) { const v = variante(M, D, r, vorrat); if (v.was === 'nichts') continue; versuche++; const neu = new Map(), k = zweikampf(v.m, (w) => E.get(w.saat), (m, w) => { const y = messe(m, w); neu.set(w.saat, y); return y; }, W); P.push({ nr: versuche, was: v.was, gewinnt: k.gewinnt, d: k.d.map((x) => Number(x.toFixed(4))) }); if (k.gewinnt) { M = v.m; E = neu; const e = messe(M, W[versuche % W.length], true); D = befund(e.G); melde(`${versuche}: ${v.was} → ${mittel().toFixed(3)}`); } }
  return { methode: M, start, ende: mittel(), versuche, protokoll: P, gesetze: F.protokoll, vergeblich: B.vergeblich / B.n, sauber: nurMethode(M), minuten: (performance.now() - t0) / 6e4 };
}
if (process.argv[1]?.endsWith('methode_lauf.mjs')) { const [, , saat, min, aus, ab] = process.argv, x = lerneMethode({ saat: Number(saat), minuten: Number(min), weltenAb: Number(ab || 100), melde: (s) => console.log(s) }); fs.writeFileSync(aus, JSON.stringify(x)); console.log('Ende', x.start.toFixed(3), '→', x.ende.toFixed(3), 'in', x.versuche, 'Versuchen', JSON.stringify({ ...x.methode, gesetze: x.methode.gesetze.length })); }
