// Das Meer von GENESIS: Grund, Orte, Bauwerke, Netze, Schwärme und Zusammenstoß. Alles rechnet ohne Bildschirm; was der Schattierer zusätzlich selbst rechnet
// (Schelf und Bewuchs in der Ferne), wird aus seinem Quelltext übersetzt und an Tausenden Stellen mit dem verglichen, was der Prozessor sagt.
//   node --test tools/test/meer.test.mjs

import { saat } from './saat.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../app/vendor/three.min.js';
import { rng } from '../../app/src/core/math.js';
import { OwnWorld } from '../../app/src/evolve/world.js';
import ahnen from '../../app/src/evolve/ancestors.js';
import orteStart from '../../app/src/evolve/orte_start.js';
import { BEWUCHS_GLSL, SCHELF_GLSL, leben, schelf, seegrund, tiefe } from '../../app/src/features/genesis/meer/grund.js';
import { rauschen } from '../../app/src/features/genesis/meer/rauschen.js';
import { Meeresorte } from '../../app/src/features/genesis/meer/orte.js';
import { BAUTEN, bauwerk, stelle } from '../../app/src/features/genesis/meer/bauten.js';
import { palette } from '../../app/src/features/genesis/meer/formen.js';
import { teile } from '../../app/src/features/genesis/meer/werk.js';
import { Meer } from '../../app/src/features/genesis/meer/index.js';
import { anteil, wachsen } from '../../app/src/features/genesis/meer/lichtung.js';
import { LEID_GLSL, krank, leidU, setzeLeid } from '../../app/src/render/leid.js';
import { atmo } from '../../app/src/render/atmosphere.js';
import { STROM_GLSL, duenung, stroemung } from '../../app/src/render/stroemung.js';

const welt = new OwnWorld({ ...ahnen.welt, orte: orteStart }).snapshot(), land = (x, z) => welt.land.js(x, z), grund = (x, z) => seegrund(x, z, land(x, z)), START = { x: -134.13, z: -4058.73 }, Q = { bluete: 0.85, ton2: 0.1, gras: 0.35, ton: 0.8 }, P = palette(Q, 20261224), { hypot, abs, sin, cos, floor, max, min, PI } = Math;

test('Meeresgrund: über Wasser und an der Uferlinie bleibt das Land, darunter gibt es keine Löcher, Spitzen oder Stufen', () => {
  const r = rng(5); let nass = 0, flach = 0; for (let i = 0; i < 60000; i++) {
    const x = (r() - 0.5) * 9000, z = (r() - 0.5) * 9000, d = r() < 0.5 ? r() * 4 : r() * 120; assert.equal(seegrund(x, z, d), d, 'Land unberührt'); const T = tiefe(x, z, d), S = schelf(x, z, d); assert.ok(Number.isFinite(T) && T > 0, `${T}`); assert.ok(T >= min(S, 0.7) - 1e-9, `Grund ${T.toFixed(2)} m unter dem Spiegel, Schelf ${S.toFixed(2)}`); if (d < 0.05) assert.ok(T <= 0.06, 'die Uferlinie rückt nicht');
    // Ein Schritt von zehn Zentimetern zur Seite bei gleicher Tiefe des Lands: Was sich dabei ändert, ist Relief, keine Stufe
    assert.ok(abs(tiefe(x + 0.1, z, d) - T) < 0.35, `Stufe bei ${x}, ${z}`);
    if (d > 0.5 && d < 60) { nass++; if (S < 14) flach++; }
  } assert.ok(flach / nass > 0.35, 'vor den Küsten liegt ein flacher Schelf');
  // Vor der Ankunft: Der Weg ins Tiefe ist ein Schelf mit Abbruch, nicht mehr der glatte Hang des Lands
  let hell = 0, vorher = 0; for (let k = 0; k < 24; k++) for (let l = 4; l < 260; l += 2) { const x = START.x + sin(k / 24 * 2 * PI) * l, z = START.z - cos(k / 24 * 2 * PI) * l, y = land(x, z); if (y > -0.5) continue; if (-grund(x, z) < 12) hell++; if (-y < 12) vorher++; } assert.ok(hell > vorher * 1.25, `heller Grund an ${hell} statt ${vorher} Stellen`);
});

test('Bewuchs: Anteile zwischen 0 und 1, nichts an der Luft, Seegras nur im Hellen, Riffe nicht in den Rinnen', () => {
  const r = rng(9), L = {}, n = { riff: 0, gras: 0, tang: 0 }; for (let i = 0; i < 60000; i++) { const x = (r() - 0.5) * 9000, z = (r() - 0.5) * 9000, T = r() * 50; leben(x, z, T, r() * 1.2, L); for (const k of ['riff', 'gras', 'tang', 'tief', 'rinne']) assert.ok(L[k] >= 0 && L[k] <= 1, `${k} ${L[k]}`); if (T < 0.8) assert.equal(L.riff + L.gras + L.tang, 0); if (T > 12) assert.equal(L.gras, 0); if (L.rinne > 0.999) assert.ok(L.riff < 0.002); for (const k in n) if (T > 3 && T < 12 && L[k] > 0.5) n[k]++; }
  for (const k in n) assert.ok(n[k] / 60000 * (50 / 9) > 0.08 && n[k] / 60000 * (50 / 9) < 0.6, `${k}: Anteil ${(n[k] / 60000 * 50 / 9).toFixed(2)}`);
});

test('Zwillinge: Schelf und Bewuchs rechnet die Grafikkarte wie der Prozessor', () => {
  // Die beiden Funktionen benutzen nur vec2 q aus p, terraNoise(q * k + vec2(a, b)) und Skalare: Das lässt sich wörtlich übersetzen
  const js = (g) => g.replace(/\/\/.*$/gm, '').replace(/vec2 q = vec2\(([\s\S]*?), (0\.8 \* p\.y[\s\S]*?)\);/, 'const qx = $1, qy = $2;').replace(/p\.x/g, 'px').replace(/p\.y/g, 'py').replace(/terraNoise\(q \* ([\d.]+) \+ vec2\(([\d.]+), ([\d.]+)\)\)/g, 'N(qx * $1 + $2, qy * $1 + $3)').replace(/return vec2\(0\.0\)/, 'return [0, 0]').replace(/return vec2\(r, g\);/, 'return [r, g];').replace(/\bfloat (?=\w+ =)/g, 'let ').replace(/float gwSchelf\(vec2 p, float d\)|vec2 gwBewuchs\(vec2 p, float T\)/, (m) => (m.includes('Schelf') ? 'function f(px, py, d)' : 'function f(px, py, T)'));
  const mach = (g) => new Function('N', 'sin', 'exp', 'abs', 'max', 'mix', 'smoothstep', `${js(g)}\nreturn f;`)(rauschen, Math.sin, Math.exp, abs, max, (a, b, t) => a + (b - a) * t, (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }), S = mach(SCHELF_GLSL), B = mach(BEWUCHS_GLSL), r = rng(3), L = {}; let rinne = 0, tang = 0;
  for (let i = 0; i < 20000; i++) { const x = (r() - 0.5) * 8000, z = (r() - 0.5) * 8000, d = r() * 90, T = 0.5 + r() * 23.4; assert.ok(abs(S(x, z, d) - schelf(x, z, d)) < 1e-9, `Schelf bei ${x}, ${z}, ${d}`); leben(x, z, T, 0, L); const w = max(L.gras, L.tang), [a, b] = B(x, z, T); if (L.rinne > 0) rinne++; if (L.tang > L.gras) tang++; assert.ok(abs(a - L.riff) < 1e-9 && abs(b - w) < 1e-9, `Bewuchs bei ${x}, ${z}, ${T}: ${a}, ${b} statt ${L.riff}, ${w}`); } assert.ok(rinne > 1000 && tang > 1000);
});

const suche = (o = {}, ms = 5) => { const M = new Meeresorte({ h: grund, seed: welt.seed, x: START.x, z: START.z, reich: 0.6, ...o }); let n = 0; while (!M.fertig && n++ < 1e5) M.suche(ms); return M; };
test('Orte im Meer: feste Kennungen, Namen in zwei Sprachen, jeder an einer Stelle, die zu ihm passt; mit dem Reichtum werden es mehr', () => {
  const A = suche(), B = suche({}, 0.05), wenig = suche({ reich: 0.3 }), viel = suche({ reich: 1 }), k = (M) => M.alle.map((o) => `${o.id} ${o.art} ${o.x.toFixed(3)} ${o.z.toFixed(3)} ${o.namen.de}`); assert.deepEqual(k(A), k(B), 'gleich, in wie kleinen Portionen man auch sucht'); assert.ok(A.alle.length > 60, `${A.alle.length} Orte`); assert.ok(viel.alle.length > wenig.alle.length * 1.15, `${wenig.alle.length} → ${viel.alle.length}`);
  assert.equal(new Set(A.alle.map((o) => o.id)).size, A.alle.length, 'jede Kennung einmal'); const arten = new Set(A.alle.map((o) => o.art)); for (const a of ['riff', 'tang', 'bogen', 'grotte', 'wrack', 'ruine', 'glut', 'wal']) assert.ok(arten.has(a), `kein Ort der Art ${a}`); assert.ok(A.alle.filter((o) => hypot(o.x - START.x, o.z - START.z) < 520).length >= 5, 'rings um die Ankunft gibt es etwas zu finden');
  const T = { riff: [2.6, 10], tang: [6, 17], bogen: [9.2, 30], grotte: [11.5, 36], wrack: [7.5, 34], ruine: [7.4, 28], glut: [24, 80], wal: [34, 1e4] }; for (const o of A.alle) { assert.match(o.id, /^meer_-?\d+_-?\d+(_\d)?$/); assert.ok(o.namen.de.length > 4 && o.namen.en.length > 4 && !/[{}]/.test(o.namen.de + o.namen.en), JSON.stringify(o.namen)); assert.ok(o.tiefe >= T[o.art][0] && o.tiefe <= T[o.art][1], `${o.art} in ${o.tiefe} m`); assert.ok(abs(-grund(o.x, o.z) - o.tiefe) < 1e-6); }
  // Unter Bauwerken wird der Grund eben, daneben bleibt er
  for (const o of A.alle.filter((q) => Meeresorte.sockel(q.art)).slice(0, 25)) { const e = (x, z) => A.ebne(x, z, grund(x, z)), R = Meeresorte.sockel(o.art); let v = 0, n = 0; for (let i = 0; i < 40; i++) { const a = i * 2.4, l = R * 0.7 * ((i + 1) / 40) ** 0.5, x = o.x + sin(a) * l, z = o.z + cos(a) * l; v = max(v, abs(e(x, z) - o.y)); n = max(n, abs(grund(x, z) - o.y)); } assert.ok(v <= max(0.35, n * 0.1), `${o.art}: ${v.toFixed(2)} m uneben, vorher ${n.toFixed(2)}`); const x = o.x + R * 1.72, z = o.z; if (A.netz.get(floor(x / 64) * 65536 + floor(z / 64))?.length === 1) assert.ok(abs(e(x, z) - grund(x, z)) < 1e-9); }
});

test('Eine Strömung für alles: Geschwindigkeit ist die Ableitung des Versatzes plus Zug; Prozessor und Grafikkarte rechnen gleich', () => {
  const S = atmo.uStrom.value, r = rng(4), alt = [S.x, S.y, S.z, S.w, atmo.uStromT.value]; S.set(0, 0, 1.1, 0); const js = (n) => { const m = new RegExp(`vec2 ${n}\\(vec3 p\\) \\{\\n([\\s\\S]*?)\\n\\}`).exec(STROM_GLSL)[1]; return m; };
  // vec2 wird zu einem kleinen Rechner, damit der Text des Schattierers wörtlich gilt
  const V = (x, y) => ({ x, y }), mal = (a, k) => V(a.x * k, a.y * k), plus = (...L) => L.reduce((a, b) => V(a.x + b.x, a.y + b.y)); assert.match(js('terraDuenung'), /vec2\(0\.85, 0\.5\) \* sin\(uStromT \* 0\.9 - a\) \+ vec2\(-0\.16, 0\.27\) \* sin\(uStromT \* 1\.63/); assert.match(js('terraStroemung'), /vec2\(0\.765, 0\.45\) \* cos\(uStromT \* 0\.9 - a\) \+ vec2\(-0\.2608, 0\.4401\) \* cos\(uStromT \* 1\.63/);
  const glsl = (x, y, z, t) => { const k = S.z * (0.3 + 0.7 * Math.exp(-max(S.w - y, 0) * 0.07)), a = x * 0.11 + z * 0.07, w = 0.7 + 0.9 * sin(t * 0.011) + 0.35 * sin(t * 0.037), v = 0.06 + 0.05 * sin(t * 0.023 + 1); return plus(mal(V(sin(w), cos(w)), v), mal(plus(mal(V(0.765, 0.45), cos(t * 0.9 - a)), mal(V(-0.2608, 0.4401), cos(t * 1.63 - (x * -0.21 + z * 0.33) + y * 0.5))), k)); };
  let schnell = 0; for (let i = 0; i < 3000; i++) { const x = (r() - 0.5) * 900, z = (r() - 0.5) * 900, y = -r() * 30, t = r() * 5000, e = 1e-3, A = [0, 0], B = [0, 0]; atmo.uStromT.value = t; const [vx, vz] = stroemung(x, z, t, y), g = glsl(x, y, z, t); assert.ok(abs(g.x - vx) < 1e-9 && abs(g.y - vz) < 1e-9); atmo.uStromT.value = t + e; duenung(x, y, z, B); atmo.uStromT.value = t - e; duenung(x, y, z, A); const w = 0.7 + 0.9 * sin(t * 0.011) + 0.35 * sin(t * 0.037), v = 0.06 + 0.05 * sin(t * 0.023 + 1); assert.ok(abs((B[0] - A[0]) / (2 * e) + sin(w) * v - vx) < 1e-3 && abs((B[1] - A[1]) / (2 * e) + cos(w) * v - vz) < 1e-3); schnell = max(schnell, hypot(vx, vz)); } assert.ok(schnell > 0.5 && schnell < 1.8, `bis ${schnell.toFixed(2)} m/s`);
  [S.x, S.y, S.z, S.w, atmo.uStromT.value] = alt; const [a, b] = stroemung(10, 20); assert.ok(Number.isFinite(a + b));
});

/** Findet, wer mit Halbmesser r schwimmt, von außen zu dieser Stelle? Breitensuche auf einem Raster von 40 cm */
function erreichbar(p, ziel, r) {
  const e = 0.4, R = p.rad + 3, n = Math.ceil((2 * R) / e), H = Math.ceil((p.hoch + 4) / e), da = new Uint8Array(n * n * H), frei = (i, j, k) => p.dichte(i * e - R, 0.25 + j * e, k * e - R) > r, at = (i, j, k) => (k * H + j) * n + i, Z = [Math.round((ziel[0] + R) / e), max(0, Math.round((ziel[1] + 0.4 - 0.25) / e)), Math.round((ziel[2] + R) / e)], S = [[0, H - 1, 0]]; da[at(0, H - 1, 0)] = 1;
  while (S.length) { const [i, j, k] = S.pop(); if (abs(i - Z[0]) + abs(j - Z[1]) + abs(k - Z[2]) <= 2) return true; for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const x = i + a, y = j + b, z = k + c; if (x < 0 || y < 0 || z < 0 || x >= n || y >= H || z >= n || da[at(x, y, z)] || !frei(x, y, z)) continue; da[at(x, y, z)] = 1; S.push([x, y, z]); } } return false;
}
test('Bauwerke: Was man sieht, ist auch das, woran man sich stößt, und was darin liegt, lässt sich erreichen', () => {
  const E = {}; for (const art of BAUTEN) for (let seed = 1; seed <= 12; seed++) {
    const b = { id: art + seed, art, seed: seed * 911 }, m = bauwerk(b, P), p = stelle(b); assert.ok(m.p.every(Number.isFinite) && m.i.length > 300 && m.i.length / 3 < 26000, `${art}: ${m.i.length / 3} Dreiecke`); let I = 0; for (const i of m.i) I = max(I, i); assert.ok(I < m.p.length / 3);
    // Fels: Jede Ecke des Netzes liegt an der Wand der Dichte
    if (p.h) { let q = 0, n = 0; for (let i = 0; i < m.p.length; i += 3) { if (m.p[i + 1] < -1) continue; n++; if (abs(p.dichte(m.p[i], m.p[i + 1], m.p[i + 2])) > 0.4) q++; } assert.ok(q / n < 0.02, `${art} ${seed}: ${q} von ${n} Ecken neben der Wand`); }
    const k = (E[art] ||= [0, 0]); k[1]++; if (erreichbar(p, p.ziel, 0.5)) k[0]++;
  } for (const art in E) assert.equal(E[art][0], E[art][1], `${art}: Ziel in ${E[art][0]} von ${E[art][1]} Fällen erreichbar`);
});

test('Netze des Meeres: vollständig, endlich, in ihren Grenzen; dieselbe Startzahl gibt dasselbe Netz', () => {
  let tris = 0, byte = 0; for (const [name, f] of teile({ seed: 20261224, q: Q, arten: [], reich: 0.6 })) {
    const m = f(), n = m.p.length / 3; assert.ok(n > 3 && m.i.length % 3 === 0, name); assert.ok(m.p.every(Number.isFinite), `${name}: keine Zahl`); for (const i of m.i) assert.ok(i < n, `${name}: Ecke ${i} von ${n}`); assert.equal(m.c.length, n * 4); assert.equal(m.w.length, n * 4); assert.equal(m.n.length, n * 4);
    // Die Normalen zeigen aus dem Leib heraus: Mit dem Umlauf der Dreiecke stimmen sie überein, sonst läge das Licht auf der falschen Seite
    let gut = 0, all = 0; if (/^(stock|brocken|fern)/.test(name)) { for (let t = 0; t < m.i.length; t += 3) { const [a, b, c] = [m.i[t] * 3, m.i[t + 1] * 3, m.i[t + 2] * 3], u = [0, 1, 2].map((k) => m.p[b + k] - m.p[a + k]), v = [0, 1, 2].map((k) => m.p[c + k] - m.p[a + k]), N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (hypot(...N) < 1e-5) continue; const s = [0, 1, 2].reduce((q, k) => q + N[k] * (m.n[m.i[t] * 4 + k] + m.n[m.i[t + 1] * 4 + k] + m.n[m.i[t + 2] * 4 + k]), 0); all++; if (s > 0) gut++; } assert.ok(gut / all > 0.9, `${name}: Umlauf und Normale stimmen nur bei ${(100 * gut / all).toFixed(0)} % überein`); }
    tris += m.i.length / 3; byte += m.p.byteLength + m.n.byteLength + m.c.byteLength + m.w.byteLength + m.i.byteLength; const z = f(); assert.deepEqual(Buffer.from(z.p.buffer), Buffer.from(m.p.buffer), `${name}: nicht wiederholbar`);
  } console.log(`    alle Netze zusammen ${tris} Dreiecke, ${(byte / 1024).toFixed(0)} KB`); assert.ok(byte < 3e6);
});

/** Ein Meer ohne Bildschirm und ohne eigenen Faden: Die Netze baut es selbst, je Bild eines */
function becken(h) { const engine = { level: 'medium', weitblick: 1, scene: new THREE.Scene() }, M = new Meer({ engine, scene: engine.scene, h, sea: 0, start: START }); let o = null; const hoehe = (x, z) => o ? o.ebne(x, z, h(x, z)) : h(x, z); M.h = hoehe; M.setze({ ...welt, arten: welt.arten }); o = M; const cam = new THREE.PerspectiveCamera(60, 0.5, 0.3, 4000); return { M, h: hoehe, cam, engine }; }
test('Taucher zwischen Riff, Fels und Wrack: nichts versetzt ihn in einem Bild weiter als 25 cm, und in keinem Fels bleibt er stecken', () => {
  const { M, h, cam } = becken(grund); cam.position.set(START.x + 60, -3, START.z + 60); const bis = (f, n = 4000) => { for (let i = 0; i < n && !f(); i++) M.update(1 / 60, cam, true); }; bis(() => M.orteFertig && !M.liste?.length); assert.ok(M.orteFertig); const r = rng(12); let max_ = 0, stoss = 0, drin = 0, zahl = 0;
  for (const art of ['bogen', 'grotte', 'wrack', 'ruine', 'riff']) for (const o of M.orte.filter((q) => q.art === art).slice(0, 3)) {
    cam.position.set(o.x, o.y + 5, o.z); cam.updateMatrixWorld(); bis(() => art === 'riff' ? M.felder.size > 60 : M.werke.get(o.id)?.m, 900); const p = stelle(o);
    for (let k = 0; k < 24; k++) { const a = r() * 6.2832, q = { x: o.x + sin(a) * 17, y: o.y + 1 + 4 * r(), z: o.z + cos(a) * 17 }, z = { x: o.x + (r() - 0.5) * 8, y: o.y + 0.5 + 3 * r(), z: o.z + (r() - 0.5) * 8 }, dt = [1 / 60, 1 / 30, 1 / 20][k % 3]; zahl++; for (let t = 0; t < 12; t += dt) { const d = [z.x - q.x, z.y - q.y, z.z - q.z], l = hypot(...d) || 1, v = 2.2 * dt; if (l < 0.3) break; q.x += d[0] / l * v; q.y = max(h(q.x, q.z) + 0.1, q.y + d[1] / l * v); q.z += d[2] / l * v; const x = q.x, y = q.y, zz = q.z; if (M.schiebe(q, 0.35, 1.7, dt)) stoss++; const e = hypot(q.x - x, q.y - y, q.z - zz); max_ = max(max_, e / Math.sqrt(dt * 60)); } if (p?.h) { const c = cos(o.dreh), s = sin(o.dreh), dx = q.x - o.x, dz = q.z - o.z; if (p.dichte(dx * c - dz * s, q.y + 0.75 - M.werke.get(o.id).m.position.y, dx * s + dz * c) < -0.3) drin++; } }
  } console.log(`    ${zahl} Wege, ${stoss} Bilder mit Berührung, größter Versatz ${max_.toFixed(3)} m je Bild bei 60 Bildern`); assert.ok(stoss > 200); assert.ok(max_ < 0.25, `${max_}`); assert.equal(drin, 0, 'steckt im Fels'); M.dispose();
});
test('Fische weichen aus und schließen sich wieder; Tiere bleiben unter dem Spiegel und über dem Grund', () => {
  saat(7); const STILL = { x: 0, y: 0, z: 0 }, { M, cam } = becken(() => -12); cam.position.set(0, -5, 0); cam.updateMatrixWorld(); for (let i = 0; i < 400; i++) M.update(1 / 60, cam, true); const T = M.tiere; assert.ok(T?.fische && T.qualle && T.gross.rochen, 'alle Netze da'); T.sea = 0; const fern = { x: 0, y: -400, z: 0 }, lauf = (P, V, n) => { for (let i = 0; i < n; i++) T.update(1 / 60, { P, H: 1.7, V, cam, blick: 0, unten: true, dunkel: 0 }); }; lauf(fern, STILL, 900);
  const S = T.S.filter((s) => s.da && s.k > 0.9 && s.a.T[1] > 12); assert.ok(S.length >= 2, `${S.length} Schwärme`); const s = S[0], um = (P, r) => { let n = 0; for (let i = s.n0; i < s.n1; i++) if (hypot(T.p[i * 3] - P.x, T.p[i * 3 + 1] - P.y - 0.68, T.p[i * 3 + 2] - P.z) < r) n++; return n; }, mitte = () => ({ x: s.x, y: s.y - 0.68, z: s.z }), mittel = (f, n) => { let q = 0; for (let i = 0; i < n; i++) { q += f(); } return q / n; };
  // Ein Taucher schwimmt mitten hinein und bleibt darin: Um ihn herum wird es leer. Zieht er fort, füllt sich die Lücke
  const ruhig = mittel(() => { lauf(fern, STILL, 4); return um(mitte(), 1.7); }, 40), P = { x: s.x - 6, y: s.y - 0.68, z: s.z }; for (let i = 0; i < 130; i++) { const d = hypot(s.x - P.x, s.z - P.z) || 1; P.x += (s.x - P.x) / d * 0.05; P.z += (s.z - P.z) / d * 0.05; P.y = s.y - 0.68; lauf(P, { x: 3, y: 0, z: 0 }, 1); }
  for (let i = 0; i < 45; i++) { Object.assign(P, mitte()); lauf(P, { x: 1, y: 0, z: 0 }, 1); }
  const darin = mittel(() => { Object.assign(P, mitte()); lauf(P, { x: 1, y: 0, z: 0 }, 1); return um(P, 1.2); }, 60), rand = mittel(() => { lauf(P, STILL, 1); Object.assign(P, mitte()); return um(P, 1.7); }, 30); lauf(fern, STILL, 420); const danach = mittel(() => { lauf(fern, STILL, 4); return um(mitte(), 1.7); }, 40);
  console.log(`    Fische im Umkreis von 1,7 m um die Mitte: ungestört ${ruhig.toFixed(1)}, mit Taucher ${rand.toFixed(1)} (${darin.toFixed(1)} näher als 1,2 m), danach ${danach.toFixed(1)}`); assert.ok(ruhig > 4); assert.ok(rand < ruhig * 0.4 && darin < 3, 'der Schwarm reißt auf'); assert.ok(danach > ruhig * 0.55, 'und schließt sich');
  for (let i = 0; i < T.n; i++) { const o = T.fische.F.aO.array, a = i * 4; if (o[a + 3] > 0.01) assert.ok(o[a + 1] < -0.2 && o[a + 1] > -12, `Fisch in ${o[a + 1]} m`); } for (const n in T.gross) for (const q of T.gross[n].D) if (q.da) assert.ok(q.y < -0.2 && q.y > -12, `${n} in ${q.y} m`); M.dispose();
});
test('Lichtungen am Grund: Darin wächst nichts und steht kein Ort; nimmt man sie weg, ist alles wieder wie vorher', () => {
  const { M, cam } = becken(grund), bis = (f, n = 3000) => { for (let i = 0; i < n && !f(); i++) M.update(1 / 60, cam, true); }, warte = () => { const t = M.t + 1.2; bis(() => M.t > t); }, stuecke = () => [...M.felder.values()].flatMap((e) => { const L = []; for (let i = 0; i < e.d.length; i += 13) L.push([e.d[i], e.d[i + 2]]); return L; }), halme = () => [...M.wiesen.values()].flatMap((e) => { const L = []; for (let i = 0; i < e.d.length; i += 6) L.push([e.d[i], e.d[i + 2]]); return L; });
  const riff = { x: -26, z: -3925 }; cam.position.set(riff.x, -3, riff.z); cam.updateMatrixWorld(); bis(() => M.orteFertig && !M.liste?.length); warte(); const vorher = stuecke().length, orte = M.orte.length, gras = halme().length, da = (L, k) => L.filter(([x, z]) => hypot(x - k.x, z - k.z) < k.r).length, k = { x: riff.x, z: riff.z, r: 12 }, w = M.orte.find((o) => o.art === 'ruine'); assert.ok(da(stuecke(), k) > 3 && vorher > 50);
  M.frei.push(k); warte(); assert.equal(da(stuecke(), k), 0, 'angehängt: keine Korallen'); assert.equal(da(halme(), k), 0); assert.ok(stuecke().length > vorher * 0.8, 'ringsum wächst es weiter'); assert.equal(anteil(k.x, k.z), 0); assert.equal(anteil(k.x + 20, k.z), 1); assert.equal(wachsen(k.x + 12.5, k.z, 1), false);
  let gemeldet = []; M.nachOrt = (L) => { gemeldet = L; }; assert.ok(abs(M.o.ebne(w.x, w.z, grund(w.x, w.z)) - w.y) < 0.3); M.frei = [k, { x: w.x + 5, z: w.z, r: 14 }]; warte(); assert.ok(!M.orte.includes(w) && M.orte.length < orte, 'die Ruine steht nicht mehr auf dem Bauplatz'); assert.ok(gemeldet.includes(w), 'das Gelände erfährt es'); assert.equal(M.o.ebne(w.x, w.z, -9.5), M.o.netz.size ? M.o.ebne(w.x, w.z, -9.5) : -9.5);
  // Unsinn schadet nicht; ohne Lichtungen kommt derselbe Bewuchs zurück
  M.frei = [null, { x: 'a' }, { x: 1, z: 2 }, { x: 0, z: 0, r: -4 }]; warte(); assert.equal(stuecke().length, vorher); assert.equal(halme().length, gras); M.dispose(); assert.equal(wachsen(k.x, k.z, 1), true, 'die nächste Welt fängt leer an');
  // Wer Lichtungen schon beim Betreten kennt, bekommt dort gar nicht erst einen Ort
  const N = new Meeresorte({ h: grund, seed: welt.seed, x: START.x, z: START.z, reich: 0.6 }); while (!N.fertig) N.suche(5, [{ x: w.x, z: w.z, r: 3 }]); assert.ok(!N.alle.some((o) => hypot(o.x - w.x, o.z - w.z) < 3)); assert.ok(N.alle.length > 50);
});
test('Krankes Riff: Grenzen, Rand zuerst, bei null ändert sich nichts; Prozessor und Grafikkarte rechnen gleich', () => {
  setzeLeid([{ x: 0, z: 0, r: 40, krank: 0, truebe: 0 }, null, { x: 'a', z: 1, r: 5, krank: 1 }]); assert.equal(leidU.uLeidN.value, 0, 'nichts gilt'); assert.equal(krank(0, 0), 0); setzeLeid(Array.from({ length: 9 }, (_, i) => ({ x: i * 1000, z: 0, r: 1e9, krank: 7, truebe: -3 }))); assert.equal(leidU.uLeidN.value, 4); assert.deepEqual([leidU.uLeid.value[2], leidU.uLeid.value[3], leidU.uLeidT.value[0]], [400, 1, 0]); setzeLeid(undefined); assert.equal(leidU.uLeidN.value, 0);
  setzeLeid([{ x: 10, z: -20, r: 40, krank: 0.5, truebe: 0.4 }]); assert.ok(krank(10 + 36, -20) > 0.8 && krank(10, -20) < 0.2, 'am Rand zuerst'); assert.equal(krank(10 + 51, -20), 0); setzeLeid([{ x: 10, z: -20, r: 40, krank: 1 }]); for (const h of [0, 0.5, 1]) assert.ok(krank(10, -20, h) > 0.999, 'am Ende alle');
  for (const h of [0, 0.3, 0.9]) { let v = 0; for (let k = 0; k <= 1; k += 0.05) { setzeLeid([{ x: 0, z: 0, r: 30, krank: k }]); const w = krank(12, 4, h); assert.ok(w >= v - 1e-9, 'wird stetig schlimmer'); v = w; } }
  const m = /float terraLeid\(vec2 p, float h\) \{\n([\s\S]*?)\n\}/.exec(LEID_GLSL)[1].replace(/float k = 0\.0;/, 'let k = 0;').replace('vec4 L = uLeid[i];', 'const L = A.slice(i * 4, i * 4 + 4);').replace('L.w <= 0.0', 'L[3] <= 0').replace('float q = length(p - L.xy) / L.z, s', 'const q = Math.hypot(x - L[0], z - L[1]) / L[2], s').replace('L.w * 1.25', 'L[3] * 1.25').replace(/for \(int i/, 'for (let i'), glsl = new Function('A', 'x', 'z', 'h', 'min', 'max', 'smoothstep', m), st = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, r = rng(8); setzeLeid([{ x: 5, z: 5, r: 30, krank: 0.7 }, { x: -60, z: 10, r: 55, krank: 0.35, truebe: 1 }]); for (let i = 0; i < 4000; i++) { const x = (r() - 0.5) * 240, z = (r() - 0.5) * 240, h = r(); assert.ok(abs(glsl(leidU.uLeid.value, x, z, h, min, max, st) - krank(x, z, h)) < 1e-9); } setzeLeid([]);
});
test('Über einem kranken Riff bleiben die Schwärme klein und kommen wieder, wenn es heilt', () => {
  saat(11); const { M, cam } = becken(() => -12); cam.position.set(0, -5, 0); cam.updateMatrixWorld(); const lauf = (n) => { for (let i = 0; i < n; i++) { M.update(1 / 60, cam, true); } }; lauf(400); atmo.uDive.value.x = 1; lauf(900); const T = M.tiere, fische = () => { let n = 0; const o = T.fische.F.aO.array; for (let i = 0; i < T.n; i++) if (o[i * 4 + 3] > 0.02) n++; return n; }, gesund = fische(); assert.ok(gesund > 100, `${gesund} Fische`); M.leid = [{ x: 0, z: 0, r: 200, krank: 1 }]; lauf(900); const krankes = fische(); assert.ok(krankes < gesund * 0.35, `${gesund} → ${krankes}`); M.leid[0].krank = 0; lauf(1200); assert.ok(fische() > gesund * 0.7, `geheilt: ${fische()} von ${gesund}`); assert.equal(leidU.uLeidN.value, 0); atmo.uDive.value.x = 0; M.dispose();
});
test('Fehlt Leistung, zeichnet das Meer in der Ferne weniger, vor dem Taucher gleich viel', () => {
  const { M, cam, engine } = becken((x, z) => -6 - 0.3 * sin(x * 0.05) * cos(z * 0.04)); const o = [0, 60, 130, 240, 400].flatMap((x) => [0, 90, 200].map((z) => [x, z])).find(([x, z]) => leben(x, z, 6, 0, {}).riff > 0.7) || [0, 0]; cam.position.set(o[0], -4, o[1]); cam.rotation.set(-0.15, 0, 0); cam.updateMatrixWorld(); for (let i = 0; i < 260; i++) M.update(1 / 60, cam, true); const zahl = () => ({ alle: M.stats.stoecke, gras: M.stats.gras, nah: M.S.reduce((a, q) => a + q.n, 0) }), voll = zahl(); engine.weitblick = 0.65; M.schmutzig = true; M.update(1 / 60, cam, true); const spar = zahl(); assert.ok(voll.alle > 10, JSON.stringify(voll)); assert.ok(spar.alle < voll.alle * 0.92 && spar.gras <= voll.gras, `${JSON.stringify(voll)} → ${JSON.stringify(spar)}`); assert.ok(spar.nah >= voll.nah * 0.9); M.dispose();
});
