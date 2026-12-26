// Prüft Musik, Geräusche und Baustellenklänge von GENESIS ohne Browser:      node --test tools/test/musik.test.mjs      (gut eine Minute)
//
//   node tools/test/musik.test.mjs --ohr [Stücke je Genre]        Was kann das eigene Ohr unterscheiden – und was nicht? Ausführliche Tafel
//   node tools/test/musik.test.mjs --sammlung [Sekunden je Genre] [Stücke je Genre] [Genre …]
//                                                                 SAMMLUNG: züchtet die mitgelieferten Stücke neu (alle oder nur diese Genres) und
//                                                                 schreibt musik/musik_start.js
//
// Gerechnet wird mit denselben Dateien wie in der App. Der Nachbau der Tonknoten (tonknoten.mjs) erzeugt keinen Klang; er zählt, was gebaut,
// gestartet und wieder weggeräumt wird, und schimpft über unerlaubte Werte. Ob etwas schön klingt, kann kein Test sagen. Alles, was mit den
// Aufnahmen zu tun hat, prüft orchester.test.mjs.
import test from 'node:test'; import assert from 'node:assert/strict'; import { statSync, writeFileSync } from 'node:fs';
import * as D from '../../app/src/features/genesis/musik/dsp.js'; import { INSTRUMENTE, haelt, probe, umfang } from '../../app/src/features/genesis/musik/instrumente.js'; import { GENRES_MUSIK, STILE } from '../../app/src/features/genesis/musik/stile.js'; import { aendere, mische, pruefe, wuerfle } from '../../app/src/features/genesis/musik/erbgut.js'; import { noten } from '../../app/src/features/genesis/musik/satz.js'; import { hoereKlang, hoereNoten, rauheit } from '../../app/src/features/genesis/musik/ohr.js'; import { Vorrat, rechne } from '../../app/src/features/genesis/musik/rechne.js';
import { Komponist, SCHWELLE, abstand } from '../../app/src/features/genesis/musik/komponist.js'; import { stueckname } from '../../app/src/features/genesis/musik/namen.js'; import { START } from '../../app/src/features/genesis/musik/musik_start.js'; import { lied, singe } from '../../app/src/features/genesis/musik/lied.js'; import { chor } from '../../app/src/features/genesis/musik/gemeinsam.js'; import { GERAEUSCHE, geraeusch } from '../../app/src/features/genesis/musik/geraeusche.js'; import { BAUKLANG, BAURAEUME, UNTERRAEUME } from '../../app/src/features/genesis/musik/raeume.js';
import { Werkbank } from '../../app/src/features/genesis/musik/werkbank.js'; import { Kapelle } from '../../app/src/features/genesis/musik/kapelle.js'; import { Bauklang } from '../../app/src/features/genesis/musik/bauklang.js'; import { OwnSound } from '../../app/src/features/genesis/sound.js'; import { Untenton } from '../../app/src/features/genesis/unten/ton.js';
import { Kontext, scape, warte } from './tonknoten.mjs';

const mod = (a, n) => ((a % n) + n) % n, mittel = (L) => L.reduce((a, b) => a + b, 0) / Math.max(1, L.length), je = (L, k) => { const M = new Map(); for (const x of L) (M.get(k(x)) || M.set(k(x), []).get(k(x))).push(x); return M; }, OHNE_TIEFE = GENRES_MUSIK.filter((g) => g !== 'unterwelt');

// ─────────────────────────────────────────────────────────────── Das Ohr auf die Probe gestellt ──

/** Dieselbe Partitur mit anderen Noten: f bekommt eine Kopie der Schläge [[Beginn, Länge, Höhe, Stärke, Spur]…] und verdirbt sie */
function verdirb(P, f) { const S = P.schlag.map((q) => q.slice()), R = (f && f(S, P)) || S, Q = { ...P, schlag: R.sort((a, b) => a[0] - b[0]) }; Q.N = Q.schlag.map(([b, l, m, v, s]) => [P.sek(b), P.sek(b + l) - P.sek(b), m, v, s]); return Q; }
const rolle = (P, q) => P.spuren[q[4]].rolle, ton = (P, q) => rolle(P, q) !== 'schlag', mel = (P, q) => rolle(P, q) === 'mel', begl = (P, q) => ton(P, q) && !mel(P, q);
/** Was man einem Stück antun kann. blind: Das sollte ein Mensch hören, das Ohr hört es kaum – steht hier, damit es niemand vergisst. Gegenprobe: ist gar kein Schaden */
const SCHADEN = {
  'Zufallstöne statt Noten': (r) => (S, P) => { for (const q of S) if (ton(P, q)) { const [a, b] = mel(P, q) ? [58, 82] : [38, 74]; q[2] = Math.round(a + (b - a) * r()); } },
  'Melodie würfelt in der Tonleiter': (r) => (S, P) => { const L = [...new Set(S.filter((q) => mel(P, q)).map((q) => q[2]))]; for (const q of S) if (mel(P, q)) q[2] = L[Math.floor(r() * L.length)]; },
  'jeder vierte Melodieton daneben': (r) => (S, P) => { for (const q of S) if (mel(P, q) && r() < 0.25) q[2] += r() < 0.5 ? 1 : -1; },
  'Begleitung einen Halbton zu hoch': () => (S, P) => { for (const q of S) if (begl(P, q)) q[2] += 1; },
  'Begleitung um anderthalb Takte verschoben': () => (S, P) => { const w = P.takt * 1.5; for (const q of S) if (begl(P, q)) q[0] = mod(q[0] + w, P.ges); },
  'Akkorde zu Klumpen': () => (S, P) => { const X = []; for (const q of S) if (begl(P, q)) X.push([q[0], q[1], q[2] + 1, q[3], q[4]], [q[0], q[1], q[2] + 2, q[3], q[4]]); return [...S, ...X]; },
  'Rhythmus der Melodie zerstört': (r) => (S, P) => { const M = S.filter((q) => mel(P, q)); for (const q of M) { q[0] = r() * (P.ges - 1); q[1] = 0.12 + 1.6 * r() * r(); } },
  'nur ein Ton als Melodie': () => (S, P) => { const m = S.find((q) => mel(P, q))?.[2] ?? 70; for (const q of S) if (mel(P, q)) q[2] = m; },
  'keine Form: der erste Teil immer wieder': () => (S, P) => { const T = P.teile.find((t) => !'VNZ'.includes(t.b)) || P.teile[0], K = S.filter((q) => q[0] >= T.t && q[0] < T.t + T.l), X = []; for (let o = 0; o + T.l <= P.ges + 0.01; o += T.l) for (const q of K) X.push([q[0] - T.t + o, q[1], q[2], q[3], q[4]]); P.teile = P.teile.map((t) => ({ ...t, kraft: 0.6 })); return X; },
  'dreimal zu viele Noten': (r) => (S, P) => { const X = []; for (const q of S) if (ton(P, q)) for (let i = 0; i < 2; i++) X.push([Math.min(P.ges - 0.3, q[0] + 0.25 * (1 + Math.floor(3 * r()))), q[1], q[2] + [0, 12, 7][Math.floor(3 * r())], q[3], q[4]]); return [...S, ...X]; },
  'Melodie rückwärts': () => (S, P) => { const M = S.filter((q) => mel(P, q)), H = M.map((q) => q[2]).reverse(); M.forEach((q, i) => { q[2] = H[i]; }); },
  'Melodie läuft nur die Leiter auf und ab': () => (S, P) => { const M = S.filter((q) => mel(P, q)), L = [...new Set(M.map((q) => q[2]))].sort((a, b) => a - b), n = Math.max(1, L.length - 1); M.forEach((q, i) => { const k = i % (2 * n); q[2] = L[k <= n ? k : 2 * n - k]; }); },
  'ab der Mitte alles in einer fremden Tonart': () => (S, P) => { const h = P.ges / 2, s = P.sek(h); for (const q of S) if (ton(P, q) && q[0] >= h) q[2] += 6; P.akkorde = P.akkorde.map((A) => (A.t >= s - 0.01 ? { ...A, grund: A.grund + 6, toene: A.toene.map((x) => mod(x + 6, 12)), S: A.S && new Set([...A.S].map((x) => mod(x + 6, 12))) } : A)); },
  'blind: alles gleich laut, ohne Betonung': () => (S) => { for (const q of S) q[3] = 0.55; },
  // Kein Schaden: Wer auch das hier schlechter findet, urteilt nur über Veränderung
  'Gegenprobe: alles zwei Halbtöne höher': () => (S, P) => { for (const q of S) if (ton(P, q)) q[2] += 2; P.akkorde = P.akkorde.map((A) => ({ ...A, grund: A.grund + 2, toene: A.toene.map((x) => mod(x + 2, 12)), S: A.S && new Set([...A.S].map((x) => mod(x + 2, 12))) })); },
};
/** Je Schaden: Wie oft bekommt das heile Stück die bessere Note, und um wie viel? */
function ohrprobe(stuecke) {
  const Z = Object.fromEntries(Object.keys(SCHADEN).map((k) => [k, { n: 0, ok: 0, d: [], G: {} }])), heil = [], kaputt = []; stuecke.forEach((g, i) => { const P = noten(g), a = hoereNoten(g, verdirb(P)).note; heil.push(a); for (const [k, f] of Object.entries(SCHADEN)) { const Q = { ...P }, b = hoereNoten(g, verdirb(Q, f(D.rng(D.same('schaden', k, i))))).note, z = Z[k]; z.n++; const ok = a > b + 1e-9 ? 1 : 0; z.ok += ok; z.d.push(a - b); const q = (z.G[g.ge] ||= [0, 0]); q[0] += ok; q[1]++; if (!/^(blind|Gegenprobe)/.test(k)) kaputt.push(b); } }); let paare = 0, besser = 0; for (const a of heil) for (const b of kaputt) { paare++; if (a > b) besser++; } return { Z, heil, trennt: besser / paare };
}

/** Dasselbe für den Klang: falsch abgemischt, zerhackt, übersteuert */
const kopie = (X, f) => { const Y = { ...X, L: Float32Array.from(X.L), R: Float32Array.from(X.R) }; for (const d of [Y.L, Y.R]) f(d, X.sr); return Y; };
const KLANGSCHADEN = {
  'nur Bass': (X) => kopie(X, (d, sr) => D.siebe(D.siebe(d, D.biquad('tief', 160, 0.7, sr)), D.biquad('tief', 160, 0.7, sr))), schrill: (X) => kopie(X, (d, sr) => D.siebe(D.siebe(d, D.biquad('hoch', 2600, 0.7, sr)), D.biquad('hoch', 2600, 0.7, sr))),
  Rauschen: (X, r) => kopie(X, (d) => { for (let i = 0; i < d.length; i++) d[i] = 0.1 * (r() * 2 - 1); }), 'halb stumm': (X) => kopie(X, (d, sr) => { for (let i = 0; i < d.length; i++) if (Math.floor(i / sr / 6) % 2) d[i] = 0; }), übersteuert: (X) => kopie(X, (d) => { for (let i = 0; i < d.length; i++) d[i] = 0.5 * Math.sign(d[i]) * Math.min(1, Math.abs(d[i]) * 60); }),
};

// ─────────────────────────────────────────────────────────────── Betriebsarten ohne Prüfung ──

const MODUS = process.argv.find((a) => a === '--ohr' || a === '--sammlung'), ZAHL = process.argv.slice(process.argv.indexOf(MODUS) + 1).map(Number).filter(Number.isFinite);
if (MODUS === '--ohr') {
  const n = ZAHL[0] || 6, frisch = OHNE_TIEFE.flatMap((ge) => { const r = D.rng(D.same('ohr', ge)); return Array.from({ length: n }, () => pruefe(wuerfle(r, { genre: ge }))); }), gut = START.filter((s) => s.g.ge !== 'unterwelt').map((s) => s.g); for (const [was, L] of [['Startsammlung', gut], ['frisch gewürfelt', frisch]]) { const t = performance.now(), { Z, heil, trennt } = ohrprobe(L); console.log(`\n${was}: ${L.length} Stücke, Note im Mittel ${mittel(heil).toFixed(3)} (${Math.min(...heil).toFixed(2)} … ${Math.max(...heil).toFixed(2)}); ein beliebiges heiles schlägt ein beliebiges verdorbenes in ${(100 * trennt).toFixed(1)} % der Fälle [${((performance.now() - t) / 1000).toFixed(1)} s]`); for (const [k, z] of Object.entries(Z)) console.log(`  ${k.padEnd(48)} erkannt ${String(Math.round((100 * z.ok) / z.n)).padStart(3)} %   Abstand ${mittel(z.d).toFixed(3)}   schwächste Genres: ${Object.entries(z.G).map(([g, [a, b]]) => [g, a / b]).sort((a, b) => a[1] - b[1]).slice(0, 3).map(([g, q]) => `${g} ${Math.round(100 * q)} %`).join(', ')}`); }
  const r = D.rng(77), V = new Vorrat(400); console.log('\nKlang (gerechnet, 16 kHz): Note heil → verdorben'); for (const ge of ['eden', 'samt', 'horror', 'rennen']) { const g = START.find((s) => s.g.ge === ge).g, X = rechne(g, 16000, { vorrat: V }), a = hoereKlang(g, X).note, W = Object.entries(KLANGSCHADEN).map(([k, f]) => `${k} ${hoereKlang(g, f(X, r)).note.toFixed(2)}`); console.log(`  ${ge.padEnd(8)} ${a.toFixed(2)} → ${W.join(', ')}`); }
  process.exit(0);
}
if (MODUS === '--sammlung') {
  const [sek = 40, wie = 5] = ZAHL, NUR = process.argv.slice(process.argv.indexOf(MODUS) + 1).filter((x) => GENRES_MUSIK.includes(x)), schon = new Set(), r = D.rng(2026 + NUR.length), AUS = NUR.length ? START.filter((s) => !NUR.includes(s.g.ge)) : []; for (const s of AUS) schon.add(s.name.de);
  for (const ge of NUR.length ? NUR : GENRES_MUSIK) { const K = new Komponist({ rnd: D.rng(D.same('start', ge)) }), t = performance.now(); let n = 0; while (performance.now() - t < sek * 1000) { await K.schritt(ge); n++; } const E = K.von(ge).sort((a, b) => b.note - a.note), W = []; for (const min of [0.5, 0.36, 0.24, 0.1]) for (const s of E) { if (W.length >= wie) break; if (!W.includes(s) && W.every((q) => abstand(q.g, s.g) >= min)) W.push(s); } for (const s of W) { if (schon.has(s.name.de)) s.name = stueckname(r, ge, schon); schon.add(s.name.de); AUS.push(s); } console.log(ge.padEnd(10), n, 'Versuche,', E.length, 'Stücke:', W.map((s) => `${s.note.toFixed(2)} ${s.name.de}`).join(' · ')); }
  AUS.sort((a, b) => GENRES_MUSIK.indexOf(a.g.ge) - GENRES_MUSIK.indexOf(b.g.ge)); const f = new URL('../../app/src/features/genesis/musik/musik_start.js', import.meta.url); writeFileSync(f, `// Automatisch erzeugt (node tools/test/musik.test.mjs --sammlung) – die Stücke, mit denen die Welt beginnt. Der Komponist hat sie selbst\n// entwickelt; jedes ist sein Erbgut, nicht sein Klang. Was seither dazukommt, liegt in der Bibliothek auf dem Gerät.\nexport const START = [\n${AUS.map((s) => JSON.stringify({ id: s.id, name: s.name, note: s.note, ort: s.ort, f: s.f, gen: s.gen, g: s.g })).join(',\n')}\n];\n`); console.log(AUS.length, 'Stücke,', (statSync(f).size / 1024).toFixed(0), 'KB'); process.exit(0);
}

// ─────────────────────────────────────────────────────────────── Stücke und Partitur ──

const heil = (X, was, hoch = 0.892) => { for (const d of X) { let m = 0; for (const x of d) { if (!Number.isFinite(x)) assert.fail(`${was}: keine Zahl`); const y = x < 0 ? -x : x; if (y > m) m = y; } assert.ok(m <= hoch, `${was}: Spitze ${m.toFixed(3)}`); } };

test('Startsammlung: jedes Genre hat mindestens vier heile, verschiedene Stücke', () => {
  assert.ok(START.length >= 48); assert.equal(new Set(START.map((s) => s.id)).size, START.length); assert.equal(new Set(START.map((s) => s.name.de)).size, START.length, 'doppelte Namen'); const G = je(START, (s) => s.g.ge); for (const ge of GENRES_MUSIK) { const L = G.get(ge) || []; assert.ok(L.length >= 4, `${ge}: ${L.length}`); for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) assert.ok(abstand(L[i].g, L[j].g) > 0.09, `${ge}: „${L[i].name.de}“ und „${L[j].name.de}“ sind fast dasselbe`); }
  for (const s of START) { const g = pruefe(s.g); assert.ok(g, s.name.de); assert.equal(JSON.stringify(g), JSON.stringify(pruefe(g)), `${s.name.de}: prüfen ändert noch etwas`); assert.ok(s.note >= SCHWELLE, `${s.name.de}: ${s.note}`); assert.ok(!/undefined|\bnull\b/.test(s.name.de + s.name.en)); }
});

test('Partitur: gleiches Erbgut gibt gleiche Noten; spielbar, mit Anfang und Ende, höchstens 24 Töne zugleich', () => {
  for (const s of START) { const g = s.g, P = noten(g), Q = noten(g); assert.deepEqual(P.N, Q.N, s.name.de); assert.ok(P.dauer > 40 && P.dauer < 260, `${s.name.de}: ${P.dauer.toFixed(0)} s`); let t = -1; for (const [a, d, m, v, k] of P.N) { const sp = P.spuren[k]; assert.ok(a >= t - 1e-9 && d > 0 && v > 0 && v <= 1 && Number.isFinite(m), `${s.name.de}: Note ${a} ${d} ${m} ${v}`); t = a; if (sp.i !== 'trommel') { const [u, o] = umfang(sp.i); assert.ok(m >= u - 3 && m <= o + 3, `${s.name.de}: ${sp.i} spielt ${m}`); } } assert.ok(P.stimmen <= 24 && P.enden.length === P.N.length, `${s.name.de}: ${P.stimmen} Töne zugleich`); }
});

test('Erbgut: Würfeln, Verändern und Kreuzen gibt immer etwas Spielbares; Verdorbenes wird erkannt oder geheilt', () => {
  let n = 0; for (const ge of GENRES_MUSIK) { const r = D.rng(D.same('erbgut', ge)); let g = pruefe(wuerfle(r, { genre: ge })); for (let i = 0; i < 6; i++) { const b = pruefe(wuerfle(r, { genre: i % 2 ? ge : GENRES_MUSIK[Math.floor(r() * GENRES_MUSIK.length)] })); g = pruefe(i % 2 ? mische(g, b, r) : aendere(g, r, 0.5 + r())); assert.ok(g, ge); const P = noten(g); assert.ok(P.N.length > 5 && P.N.every((q) => q.slice(0, 4).every(Number.isFinite)), ge); n++; } }
  assert.ok(n >= 100); const r = D.rng(5), g = START[0].g; for (const x of [null, undefined, 0, '', [], {}, { v: 1 }, { v: 1, ge: 'eden' }, 'x'.repeat(9999)]) assert.doesNotThrow(() => pruefe(x)); for (let i = 0; i < 300; i++) { const j = JSON.parse(JSON.stringify(g)), K = Object.keys(j), k = K[Math.floor(r() * K.length)]; j[k] = [null, NaN, -1e9, 1e9, 'quatsch', [], {}, [[[]]], { A: 1 }, true][Math.floor(r() * 10)]; let h; assert.doesNotThrow(() => { h = pruefe(j); }, k); if (h) assert.doesNotThrow(() => noten(h), `${k} = ${JSON.stringify(j[k])}`); }
});

// ─────────────────────────────────────────────────────────────── Das Ohr ──

test('Das Ohr: Echtes schlägt Zufall und Verdorbenes – und eine bloße Verschiebung stört es nicht', (t) => {
  const r = D.rng(11), L = OHNE_TIEFE.flatMap((ge) => [START.filter((s) => s.g.ge === ge)[Math.floor(r() * 4)].g, pruefe(wuerfle(r, { genre: ge })), pruefe(wuerfle(r, { genre: ge }))]), { Z, trennt } = ohrprobe(L); let n = 0, ok = 0; for (const [k, z] of Object.entries(Z)) { const q = z.ok / z.n; t.diagnostic(`${k}: ${Math.round(100 * q)} % erkannt, Abstand ${mittel(z.d).toFixed(3)}`); if (k.startsWith('Gegenprobe')) { assert.ok(Math.abs(mittel(z.d)) < 0.05, `${k}: ${mittel(z.d)}`); continue; } if (k.startsWith('blind')) continue; n += z.n; ok += z.ok; assert.ok(q > 0.68, `${k}: nur ${Math.round(100 * q)} %`); }
  t.diagnostic(`zusammen ${((100 * ok) / n).toFixed(1)} % der Paare richtig; beliebiges Heiles gegen beliebiges Verdorbenes ${(100 * trennt).toFixed(1)} %`); assert.ok(ok / n > 0.92 && trennt > 0.85); assert.equal(Z['Zufallstöne statt Noten'].ok, Z['Zufallstöne statt Noten'].n);
  const q = (L) => rauheit(L.map((m) => [m, 1])); assert.ok(q([60, 67]) < q([60, 64]) && q([60, 64]) < q([60, 61]) && q([60, 64, 67]) < q([60, 61, 62]), 'Quinte, Terz, kleine Sekunde');
});

test('Das Ohr hört auch den Klang: dumpf, schrill, verrauscht, zerhackt', () => {
  const r = D.rng(3), V = new Vorrat(300); for (const ge of ['eden', 'horror']) { const g = START.find((s) => s.g.ge === ge).g, X = rechne(g, 16000, { vorrat: V, bis: 60 }), a = hoereKlang(g, X).note; for (const k of ['nur Bass', 'schrill', 'Rauschen', 'halb stumm']) { const b = hoereKlang(g, KLANGSCHADEN[k](X, r)).note; assert.ok(a > b + 0.1, `${ge}, ${k}: ${a.toFixed(2)} gegen ${b.toFixed(2)}`); } }
});

// ─────────────────────────────────────────────────────────────── Klang ──

test('Instrumente: gleich laut, keine Naht in der Schleife, kein Knacken am Anfang', () => {
  for (const i of INSTRUMENTE) { if (i === 'trommel') continue; const [u, o] = umfang(i), m = Math.round((u + o) / 2 / 3) * 3, G = probe(i, m); heil(G.D, i); const l = D.lautest(G.D, G.sr); assert.ok(l > -30 && l < -15, `${i}: ${l.toFixed(1)} LUFS`); assert.ok(Math.abs(G.D[0][0]) < 0.05, `${i}: beginnt mit ${G.D[0][0]}`); assert.equal(haelt(i), G.b !== undefined && G.b !== null && !!G.b, i); if (haelt(i)) { const d = G.D[0], a = Math.round(G.a * G.sr), b = Math.round(G.b * G.sr); let s = 0, sp = 0; for (let k = 1; k < 1500 && a + k < b; k++) s = Math.max(s, Math.abs(d[a + k] - d[a + k - 1])); sp = Math.abs(d[a] - d[Math.min(b - 1, d.length - 1)]); assert.ok(sp <= s * 1.6 + 1e-3, `${i}: Sprung ${sp.toFixed(4)} bei üblichem Schritt ${s.toFixed(4)}`); } }
});

test('Stücke: −20 LUFS, nie über −1 dBFS', () => {
  const V = new Vorrat(300); for (const [ge, k] of [['rennen', 0], ['glut', 1], ['stille', 0], ['fieber', 2]]) { const s = START.filter((q) => q.g.ge === ge)[k], X = rechne(s.g, 16000, { vorrat: V }); heil([X.L, X.R], s.name.de); const l = D.lufs([X.L, X.R], X.sr); assert.ok(Math.abs(l + 20) < 1.2, `${s.name.de}: ${l.toFixed(1)} LUFS`); }
});

test('Geräusche: jedes in jeder Fassung heil, eingepegelt, sauber am Rand; Kreise ohne Naht', () => {
  let n = 0; for (const [k, G] of Object.entries(GERAEUSCHE)) for (let v = 0; v < G.v; v++) { const { D: X, sr } = geraeusch(k, v); n++; heil(X, `${k} ${v}`); const l = D.lautest(X, sr); assert.ok(l <= G.l + 1 && l > G.l - 9, `${k} ${v}: ${l.toFixed(1)} statt ${G.l}`); for (const d of X) { const e = d[d.length - 1]; if (!G.kreis) assert.ok(Math.abs(d[0]) < 0.02 && Math.abs(e) < 0.01, `${k} ${v}: Rand ${d[0].toFixed(3)} ${e.toFixed(3)}`); else { let s = 0; for (let i = 1; i < 2000; i++) s = Math.max(s, Math.abs(d[i] - d[i - 1])); assert.ok(Math.abs(d[0] - e) <= s * 2 + 1e-3, `${k}: Naht ${Math.abs(d[0] - e).toFixed(4)}`); } } } assert.ok(n > 150, `${n}`);
});

test('Gesang: ein Lied je Person, immer dasselbe; zusammen singen sie im Takt des Hammers', () => {
  const p = { a: 4711, i: 9, g: 0, z: [0.2, 0.3, 0.5, 0.2, 0.4] }, q = { a: 99, i: 7, g: 1, z: [0.8, 0.3, 0.5, 0.2, 0.1] }; assert.deepEqual(lied(p), lied(p)); assert.notDeepEqual(lied(p).mo, lied(q).mo); const X = singe({ p, skala: [0, 2, 4, 7, 9], grund: 5 }); heil([X.d], 'Lied', 0.86); const s = X.d.length / X.sr; assert.ok(s > 15 && s < 60 && X.silben.length >= 5 && X.silben.every((t) => t >= 0 && t < s));
  for (const [art, L] of [['arbeit', [p, q, { a: 5, i: 3, g: 1 }]], ['abend', [p, q]]]) { const C = chor({ leute: L, art, skala: [0, 2, 3, 7, 9], grund: 2 }); heil([C.d], art, 0.86); const l = C.d.length / C.sr; assert.ok(l > 22 && l < 60, `${art}: ${l.toFixed(0)} s`); if (art === 'arbeit') { assert.ok(C.schlaege.length > 8); const A = C.schlaege.slice(1).map((t, i) => t - C.schlaege[i]), k = Math.min(...A); assert.ok(A.every((x) => Math.abs(x / k - Math.round(x / k)) < 0.08), 'der Hammer fällt aus dem Takt'); } else assert.equal(C.schlaege.length, 0); } assert.doesNotThrow(() => chor({ leute: [] }));
  assert.ok(X.P === null || X.P.N.every((q) => X.P.spuren[q[4]].rolle !== 'mel'), 'die Singstimme steckt noch in der Begleitung');
});

test('Räume: Die Kirche hallt, die Hütte ist trocken', () => {
  const T = {}; for (const [n, o] of Object.entries({ ...UNTERRAEUME, ...BAURAEUME })) { const [d, e] = D.raumantwort(32000, o, 3); assert.ok(d.every(Number.isFinite) && e.length === d.length, n); let s = 0; const E = new Float64Array(d.length); for (let i = d.length - 1; i >= 0; i--) { s += d[i] * d[i]; E[i] = s; } const z = (x) => { for (let i = 0; i < d.length; i++) if (10 * Math.log10(E[i] / E[0]) < x) return i / 32000; return d.length / 32000; }; T[n] = 3 * (z(-25) - z(-5)); assert.ok(T[n] > o.t * 0.6 && T[n] < o.t * 1.75, `${n}: ${T[n].toFixed(2)} s statt ${o.t}`); } assert.ok(T.dom > 3.5 && T.stube < 0.65 && T.turm > T.scheune, JSON.stringify(T)); for (const r of Object.values(BAUKLANG)) assert.ok(BAURAEUME[r], r);
});

// ─────────────────────────────────────────────────────────────── Der Komponist ──

test('Komponist: findet Neues, merkt sich alles, lernt aus Herzen', async () => {
  const ab = [], K = new Komponist({ rnd: D.rng(8), start: START, lager: { hol: async () => [], leg: async (s) => { ab.push(s); } } }); await K.beginne(); assert.equal(K.alle.size, START.length); let neu = 0; for (let i = 0; i < 12 && !neu; i++) if (await K.schritt('nacht')) neu++; assert.ok(neu, 'zwölf Versuche, nichts Neues'); assert.equal(ab.length, neu); assert.ok(pruefe(ab[0].g) && ab[0].note >= SCHWELLE && ab[0].name.de);
  const E = K.von('eden'), lieb = E[0]; for (let i = 0; i < 3; i++) K.herz(lieb.id, 1); K.herz(E[1].id, -1); const Z = {}; for (let i = 0; i < 300; i++) { K.gespielt = {}; const s = K.waehle('eden'); Z[s.id] = (Z[s.id] || 0) + 1; } assert.ok(!Z[E[1].id], 'Ungeliebtes wird gespielt'); assert.ok(Z[lieb.id] === Math.max(...Object.values(Z)), 'Geliebtes nicht am häufigsten'); const L = new Komponist({ start: START }); assert.ok(L.lies(JSON.parse(JSON.stringify(K.stand())))); assert.deepEqual(L.herzen, K.herzen); assert.equal(L.lies({ v: 9 }), false); assert.doesNotThrow(() => L.lies({ v: 1, herzen: { x: 'y' }, w: { w: ['a'] } }));
});

// ─────────────────────────────────────────────────────────────── In der App: nichts übersteuert, nichts bleibt hängen, nichts rechnet weiter ──

test('Baustelle: höchstens 14 Steine je Sekunde, danach Stille ohne Reste; unten verstummt sie, wenn man kommt', async () => {
  const c = new Kontext(), s = scape(c), vor = c.haengend, bank = new Werkbank(c), wer = [{ i: 1, a: 3, g: 0 }, { i: 2, a: 9, g: 1 }]; let gerufen = 0; const klang = { pc: 2, skala: [0, 2, 4, 7, 9], bank, spielt: null, singt: false, chor: async () => { gerufen++; return 30; }, raum() {} }, ort = [0, 1.6, 0], B = new Bauklang(s, { klang, ohr: () => ort }); for (const n of ['bau_stein', 'hammer', 'meissel']) for (let v = 0; v < GERAEUSCHE[n].v; v++) await bank.geraeusch(n, v);
  let ja = 0, mx = 0; for (let i = 0; i < 300; i++) { mx = Math.max(mx, c.weiter(1 / 60)); if (B.stein(4, i / 15, 6, 0.8, 'stein', i / 300)) ja++; } assert.ok(ja >= 60 && ja <= 71, `${ja} Steine in 5 s`); assert.ok(mx <= 16, `${mx} zugleich`); assert.equal(B.stein(900, 0, 0, 1), false, 'zu weit weg'); for (let i = 0; i < 160; i++) { c.weiter(0.25); B.helfer(30, 0, 10, { leute: wer }); B._puls(); } assert.ok(gerufen >= 1, 'niemand singt'); for (let i = 0; i < 80; i++) { c.weiter(0.25); B._puls(); } assert.equal(c.Q.size, 0); assert.equal(c.haengend, vor); assert.equal(B.uhr, null, 'die Uhr läuft weiter');
  const L = [], U = { an: true, bank, kopf: [0, 1, 0], welt: c.createGain(), hall: { ein: c.createGain() }, _an: (n, x, y, z) => { L.push([c.t, n, Math.hypot(x - U.kopf[0], z - U.kopf[2])]); return {}; }, vorbereiten: (x) => L.push([c.t, 'still', x]) }, T = new Bauklang(s, { klang, ton: U }), lauf = (sek) => { const n = L.length; for (let i = 0; i < sek * 4; i++) { c.weiter(0.25); T.helfer(40, 0, 0); T._puls(); } return L.slice(n).filter((q) => q[1] === 'meissel'); }; assert.ok(lauf(12).length > 5, 'aus der Ferne ist nichts zu hören'); U.kopf = [27, 1, 0]; const nah = lauf(25); assert.equal(nah.length, 1, 'ein einziger Schlag noch'); assert.ok(nah[0][2] < 10); assert.equal(T.stein(30, 0, 0, 1, 'stein'), false); T.fertig(40, 0, 0, true); assert.ok(L.some((q) => q[1] === 'schacht') && L.some((q) => q[1] === 'still')); T.dispose(); B.dispose(); bank.ende();
});

test('Musik im Spiel: begrenzte Zahl von Klängen, sauberes Ende', async () => {
  const c = new Kontext(), s = scape(c), vor = c.haengend, bank = new Werkbank(c), K = new Kapelle({ ctx: c, ziel: s.master, bank }), g = START.find((q) => q.g.ge === 'ruhe'), A = K.spiele(g, { ein: 0.5 }); while (!A.laeuft && !A.zu) await warte(20); let mx = 0, kn = 0; for (let i = 0; i < 260; i++) { await warte(4); A._blick?.(); mx = Math.max(mx, c.weiter(0.05)); kn = Math.max(kn, c.haengend); } assert.ok(c.gestartet > 5 && mx <= 26, `${c.gestartet} gestartet, ${mx} zugleich`); assert.ok(kn < 160, `${kn} Knoten`); K.ende(); await warte(1500); for (let i = 0; i < 40; i++) c.weiter(0.5); assert.equal(c.Q.size, 0); assert.ok(c.haengend <= vor, `${c.haengend} Knoten bleiben, vorher ${vor}`); bank.ende();
});

test('Ein Ort mit Musik, Abendlied und Raumklang; alles gibt seine Knoten zurück', async () => {
  const c = new Kontext(), s = scape(c), vor = c.haengend, S = new OwnSound(s, { seed: 5, land: { amp: 300 }, klang: { skala: [0, 2, 4, 7, 9], puls: 60, patches: [] } }, { sprache: () => 'en' }); let lieder = 0; S.darfDichten = () => false; S.bank.chor = async (o) => { lieder++; assert.equal(o.sprache, 'en'); assert.equal(o.leute.length, 4); return { b: c.createBuffer(1, 24000 * 20, 24000), dauer: 20, silben: [], schlaege: [] }; }; const leute = [1, 2, 3, 4, 5].map((i) => ({ i, a: i, g: i % 2, _p: { x: i, z: 2 }, _y: 0 })), app = { player: { pos: { x: 0, y: 1, z: 4 }, heading: 0, agl: 0 }, world: { ground: () => 0, own: { dunkel: 0.9, orte: { wo: () => ({ o: { id: 'o', R: 60, genre: { a: 'nacht' } }, l: 0.1 }) } } }, genesis: { spiel: { s: { wach: { o: 1 } }, R: new Map(), stimme: {}, leben: { an: () => leute } } } };
  while (!S.da) await warte(10); S.abendT = 1; S.pause = 999; for (let i = 0; i < 40 && !lieder; i++) { c.weiter(0.25); S.update(0.25, app); await warte(1); } assert.equal(lieder, 1); await warte(5); assert.ok(S.singt); for (let i = 0; i < 100; i++) c.weiter(0.25); await warte(5); assert.equal(S.singt, false); assert.equal(S.raum('kirche', 1.2), true); assert.equal(s.reverb.ok, false); S.raum(null); assert.equal(s.reverb.ok, true); S.stop(); await warte(5400); for (let i = 0; i < 40; i++) c.weiter(0.5); assert.equal(c.Q.size, 0); assert.ok(c.haengend <= vor, `${c.haengend} Knoten bleiben, vorher ${vor}`);
});

test('Unter der Erde: jeder Laut lässt sich rufen, die Zahl der Knoten bleibt begrenzt, beim Verlassen bleibt nichts', async (t) => {
  const c = new Kontext(), s = scape(c), vor = c.haengend, T = new Untenton(s), S = { angst: 0.1, jagt: 0, weite: 0.2, x: 0, y: 1, z: 0, frei: () => [4, 1, 6], ruhe: false, haus: true }; for (let i = 0; i < 1200 && !T.musik.da; i++) { await warte(25); c.weiter(0.05); T.update(0.05, S); } assert.ok(T.musik.da, 'die Klänge kommen nicht'); const A = { tropfen: [1, 1, 2], klopfen: [3, 1, 2, 3], steine: [1, 2, 3], holz: [1, 2, 3], atem: [1, 1, 1, 1], kratzen: [1, 1, 1], klicken: [1, 1, 1], tritt: [1, 0, 1, 0.8], tuer: [6, 0, 1], schleifen: [1, 0, 1], klavier: [3, 0, 3, [0, 3, null, 7]], knall: [1, 0, 1], scheibe: [1, 1, 1], rahmen: [1, 0, 1], gong: [2, 0, 2, 2], krabbeln: [1, 0, 1, 0.5], vorbei: [{ x: 0, y: 1, z: 0 }, 0.4], tick: [2, 1, 2, true], schritteOben: [1, 3, 1, 5], lampe: [0, 1, 0], schrei: [3, 1, 3], schlag: [1], schluss: [], rohr: [2, 1, 2], moebel: [2, 1, 2], aechzen: [2, 1, 2], beben: [], nacken: [0], fluester: [1, 1, 1], weinen: [4, 1, 4], summen: [4, 1, 4], eigen: [0.5], vorbereiten: [3], funke: [1, 1, 1] }; for (const [k, a] of Object.entries(A)) assert.doesNotThrow(() => T[k](...a), k); for (const a of ['langbein', 'lauscher', 'kriecher', 'spiegel']) T.schrittVon(a, 2, 0, 2, 1);
  let ms = 0, n = 0, frueh = 0, spaet = 0, mx = 0; for (let i = 0; i < 1500; i++) { S.angst = 0.3 + 0.3 * Math.sin(i / 200); if (i % 400 === 0) T.raum(['stollen', 'halle', 'bad', 'zimmer'][(i / 400) % 4], 1); const a = performance.now(); T.update(1 / 30, S); ms += performance.now() - a; n++; mx = Math.max(mx, c.weiter(1 / 30)); if (i % 12 === 0) await warte(1); if (i === 500) frueh = c.haengend; if (i === 1490) spaet = c.haengend; } t.diagnostic(`update im Mittel ${(ms / n).toFixed(4)} ms, höchstens ${mx} Quellen, Knoten ${frueh} → ${spaet}`); assert.ok(ms / n < 0.5 && mx < 60 && spaet < 420); T.dispose(); for (let i = 0; i < 90; i++) { c.weiter(0.2); await warte(90); } assert.equal(c.Q.size, 0); assert.ok(c.haengend <= vor, `${c.haengend} Knoten bleiben, vorher ${vor}`); assert.equal(s.reverb.ok, true);
});
