// Laub und Blüten: Netze mit Blattangaben für die Anzeige, der Umriss, den Prozessor und Schattierer gleich rechnen müssen, Kronen nah und fern, belaubte fremde Netze, Maßstab der Wildblumen.
//   node --test tools/test/laub.test.mjs
// Was die Bilder angeht (Farbe, Überdeckung, Ruhe in der Bewegung), steht mit Messwerten in docs/welt-genesis.md.

import { saat } from './saat.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { rng } from '../../app/src/core/math.js';
import { OwnWorld, FORM_GERM, SIG, speciesMesh } from '../../app/src/evolve/world.js';
import { canon, parse } from '../../app/src/evolve/lang.js';
import { LIMITS } from '../../app/src/evolve/domains/form.js';
import ahnen from '../../app/src/evolve/ancestors.js';
import { ABSCHNITTE, BLUETE, DREIECKE, SPREITE, ZWEIG, deute, handlang, huelle, packe, umriss } from '../../app/src/evolve/domains/blatt.js';
import { blaetter, laubPars, KACHELN } from '../../app/src/features/genesis/laub.js';
import { LAUBSTOFF, belaube, haine } from '../../app/src/features/genesis/haine.js';
import { FL } from '../../app/src/features/genesis/bauhuette/werkzeug.js';
import { Felder } from '../../app/src/features/genesis/flora.js';

const welt = new OwnWorld(ahnen.welt), kasten = (m) => { let h = 0, r = 0; const p = m.position; for (let i = 0; i < p.length; i += 3) { h = Math.max(h, p[i + 1]); r = Math.max(r, Math.hypot(p[i], p[i + 2])); } return [h, r]; }, dreiecke = (m) => m.index.length / 3;
/** Pflanzen, wie GENESIS sie noch nie erfunden hat: das Keimprogramm mit gewürfelten Werten */
function pflanze(r) { const w = (a, b) => (a + (b - a) * r()).toFixed(3); return canon(parse(FORM_GERM.replace(/^zweig = .*$/m, `zweig = ${w(0, 1)}`).replace(/^laub = .*$/m, `laub = ${w(0.1, 1)}`).replace(/^breit = .*$/m, `breit = ${w(0, 1)}`).replace(/^woelb = .*$/m, `woelb = ${w(-0.6, 0.9)}`).replace(/^kante = .*$/m, `kante = ${w(0, 1)}`).replace(/^bluet = .*$/m, `bluet = ${w(-0.4, 1)}`).replace(/^spitz = .*$/m, `spitz = ${w(0, 1)}`).replace(/^kelch = .*$/m, `kelch = ${w(0, 1)}`).replace(/^stamm = .*$/m, `stamm = ${w(0, 1)}`), SIG.form, null), null); }
function pruefe(m, name) {
  const n = m.position.length / 3, B = m.blatt; assert.equal(B.length, n * 4, `${name}: vier Angaben je Ecke`); for (const k of ['position', 'normal']) for (const v of m[k]) assert.ok(Number.isFinite(v), `${name}: ${k}`); let blatt = 0;
  for (let i = 0; i < m.index.length; i += 3) { const [a, b, c] = [m.index[i], m.index[i + 1], m.index[i + 2]]; assert.ok(a < n && b < n && c < n, `${name}: Ecken`); assert.equal(B[a * 4 + 2], B[b * 4 + 2], `${name}: ein Dreieck gehört zu einem Blatt`); assert.equal(B[a * 4 + 2], B[c * 4 + 2]); assert.equal(B[a * 4 + 3], B[c * 4 + 3], `${name}: ein Zufall je Blatt`); if (B[a * 4 + 2] > 63) blatt++; } return blatt;
}

test('Das Urteil von GENESIS sieht dieselben Netze wie vor dem Blattstoff', () => {
  const h = createHash('sha256'); let n = 0; for (const a of welt.arten) if (a.dom === 'form' || a.dom === 'gebilde') for (const b of [LIMITS.tris, a.dom === 'gebilde' ? 900 : LIMITS.lod]) { const m = speciesMesh(a.p, a.dom, a.seed, b, a.mass, a.rez); assert.equal(m.blatt, undefined); for (const k of ['position', 'normal', 'color', 'index']) h.update(Buffer.from(m[k].buffer, m[k].byteOffset, m[k].byteLength)); n++; }
  assert.equal(n, 68); assert.equal(h.digest('hex').slice(0, 24), '176ea818ca8451bbeae5adf7', 'Prüfsumme aus dem Stand davor (06ea0f7)');
});

test('Startwelt: Anzeige behält Höhe und Wuchs, kostet im Mittel nicht mehr Dreiecke, und jedes Blatt trägt gültige Angaben', () => {
  const S = {}; for (const a of welt.arten) { if (a.dom !== 'form' && a.dom !== 'gebilde') continue; const s = (S[a.dom] ||= [0, 0, 0, 0, 0]); s[4]++; [false, true].forEach((fern, i) => { const u = welt._meshes(a, fern), z = welt._meshes(a, fern, true), [hu, ru] = kasten(u), [hz, rz] = kasten(z); pruefe(z, `${a.name} ${fern ? 'fern' : 'nah'}`); s[i * 2] += dreiecke(u); s[i * 2 + 1] += dreiecke(z); assert.ok(dreiecke(z) <= (fern ? (a.dom === 'gebilde' ? 1200 : LIMITS.lod) : LIMITS.tris * 1.05), `${a.name}: ${dreiecke(z)}`); if (!fern) { assert.ok(Math.abs(hz / hu - 1) < 0.1, `${a.name}: Höhe ${hu} → ${hz}`); assert.ok(Math.abs(rz / ru - 1) < 0.25, `${a.name}: Breite ${ru} → ${rz}`); } }); }
  for (const d of ['form', 'gebilde']) { const [nu, nz, fu, fz, n] = S[d]; assert.ok(nz <= nu && fz <= fu, `${d}: nah ${nu / n} → ${nz / n}, fern ${fu / n} → ${fz / n}`); }
});

test('Sechzig unbekannte Pflanzen: Netze gültig, Höhe bleibt, nichts sprengt das Budget', () => {
  saat(11); const r = rng(99); let mit = 0; for (let i = 0; i < 60; i++) { const p = pflanze(r), s = 1 + i, u = speciesMesh(p, 'form', s, 6000), masse = Math.exp(-3 + 5 * r()), z = speciesMesh(p, 'form', s, 6000, 1, null, masse), f = speciesMesh(p, 'form', s, 350, 1, null, masse); if (pruefe(z, `Pflanze ${i}`)) mit++; pruefe(f, `Pflanze ${i} fern`); assert.ok(dreiecke(z) <= 6300 && dreiecke(f) <= 380, `${i}: ${dreiecke(z)} ${dreiecke(f)}`); const [hu] = kasten(u), [hz] = kasten(z); assert.ok(Math.abs(hz / hu - 1) < 0.2, `${i}: ${hu} → ${hz}`); }
  assert.ok(mit > 45, `${mit} von 60 tragen Laub`);
});

test('Der Umriss: Schattierer und Prozessor rechnen dasselbe, und der Streifen umschließt ihn überall', () => {
  // Aus dem Quelltext des Schattierers: die Zeile mit dem Umriss, ohne Zähne (c = 0). Skalare Ausdrücke liest JavaScript genauso
  const zeile = /float s = (max\(sin[^;]+); s = ([^;]+);/.exec(laubPars(false)); assert.ok(zeile); const gl = new Function('a', 't', 'sp', 'c', 'z', `const { sin, pow, sqrt, max } = Math, fract = (x) => x - Math.floor(x), smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }; let s = ${zeile[1]}; s = ${zeile[2]}; return s;`);
  for (const art of [BLUETE, SPREITE]) for (let sp = 0; sp < 16; sp++) { for (let i = 0; i <= 200; i++) { const t = i / 200; if (art === SPREITE && t < 0.16) continue; /* dort steht im Bild der Stiel */ assert.ok(Math.abs(gl(art, t, sp, 0, 0.3) - umriss(t, art, sp)) < 1e-4, `Art ${art}, Spitze ${sp}, Stelle ${t}`); }
    for (const n of ABSCHNITTE.slice(1)) { const H = huelle(art, sp, n); for (let i = 0; i <= 240; i++) { const t = (i / 240) * n, k = Math.min(n - 1, Math.floor(t)), f = t - k, breit = H[k] * (1 - f) + H[k + 1] * f; assert.ok(breit >= umriss(i / 240, art, sp) - 0.002, `Art ${art}, Spitze ${sp}, ${n} Abschnitte, Stelle ${i / 240}: ${breit} < ${umriss(i / 240, art, sp)}`); } } }
  assert.deepEqual(ABSCHNITTE.map((n) => (n < 3 ? n * 2 : n * 4)), DREIECKE);
});

test('Was ein Blatt ist und was ein Zweig: Größe und Zahl entscheiden, für jede Art gleich', () => {
  const B = (o) => deute({ bluete: 0, hoehe: 8, lang: 0.8, schmal: 0.5, kante: 0.1, spitz: 9, zufall: 0.4, viele: 300, ...o }); assert.equal(B({ bluete: 1 }).art, BLUETE); assert.equal(B({ lang: handlang(8) * 0.99 }).art, SPREITE, 'handlang'); assert.equal(B({ viele: 5 }).art, SPREITE, 'fünf große Blätter sind Blätter'); assert.equal(B({ hoehe: 1.5, viele: 45 }).art, SPREITE, 'ein Schopf aus Schwertern'); assert.equal(B({}).art, ZWEIG);
  for (const schmal of [0.05, 0.17, 0.4, 1]) for (const kante of [0, 0.5, 0.8]) for (const spitz of [2, 12]) for (const fern of [false, true]) for (const zufall of [0, 0.3, 0.99]) { const { rest } = B({ schmal, kante, spitz, fern, zufall }); assert.ok(rest >= 0 && rest < KACHELN[0] * KACHELN[1] * 8); assert.equal((rest % 8) >> 1, fern ? 1 : 0, 'fern: ganze Äste'); }
  const P = new Uint8Array(4); for (const [t, u, art, rest, spitz, z] of [[0, -1.2, 1, 63, 15, 0.99], [1, 1.2, 3, 0, 0, 0], [0.5, 0, 2, 31, 7, 0.5]]) { packe(P, 0, t, u, art, rest, spitz, z); assert.ok(Math.abs(P[0] / 255 - t) < 0.003 && Math.abs((P[1] / 255 - 0.5) * 2.5 - u) < 0.006); assert.equal(P[2] >> 6, art); assert.equal(P[2] & 63, rest); assert.equal(P[3] >> 4, spitz); }
});

test('Das Bild der Zweige: acht Zweige, acht Äste, nichts ragt aus seiner Kachel, jedes Mal dasselbe', () => {
  const D = blaetter(), n = D.length / 9, Z = new Array(16).fill(0); assert.ok(n < 12000, `${n} Rechtecke`); assert.deepEqual(Buffer.from(D.buffer).equals(Buffer.from(blaetter().buffer)), true);
  for (let i = 0; i < n; i++) { const [x, y, w, l, b, art, hell, zufall, k] = D.subarray(i * 9, i * 9 + 9); for (const v of [x, y, w, l, b, art, hell, zufall]) assert.ok(Number.isFinite(v)); Z[k]++; assert.ok(x > -0.02 && x < 1.02 && y > -0.02 && y < 1.02 && l > 0 && l < 0.6 && hell > 0, `Kachel ${k}`); if (art !== 4 && k !== 5 && k !== 13) { const X = x + Math.sin(w) * l, Y = y + Math.cos(w) * l; assert.ok(X > -0.01 && X < 1.01 && Y > -0.01 && Y < 1.03, `Kachel ${k}: Blattspitze bei ${X}, ${Y}`); } }
  Z.forEach((z, k) => assert.ok(z > 40, `Kachel ${k}: ${z}`));
});

test('Haine: nah und fern gleich viel Laub, gleiche Größe, unter dem alten Budget', () => {
  // Fläche der Zweige mal Deckung ihres Bilds (gemessen, docs/welt-genesis.md); für fern die Äste
  const DECK = [0.31, 0.32, 0.28, 0.24, 0.18, 0.51, 0.45, 0.4], AST = [0.34, 0.37, 0.26, 0.29, 0.2, 0.56, 0.47, 0.32];
  for (const seed of [20261224, 7, 4711]) for (const a of haine(seed, { gras: 0.33, bluete: 0.95, ton2: 0.12, laub: 0.3 })) { const [nah, fern] = [a.mesh, a.lod].map((m) => { let F = 0; const p = m.position, I = m.index; pruefe(m, a.name); for (let i = 0; i < I.length; i += 3) { const c = m.blatt[I[i] * 4 + 2] - 192; if (c < 0) continue; const [A, B, C] = [I[i], I[i + 1], I[i + 2]].map((v) => p.subarray(v * 3, v * 3 + 3)), u = [0, 1, 2].map((k) => B[k] - A[k]), v = [0, 1, 2].map((k) => C[k] - A[k]); F += (Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2) * ((c & 7) > 1 ? AST : DECK)[c >> 3]; } return { F, K: kasten(m), t: dreiecke(m) }; });
    assert.ok(nah.t <= 4300 && fern.t <= 500, `${a.name}: ${nah.t} ${fern.t}`); assert.ok(fern.F / nah.F > 0.6 && fern.F / nah.F < 1.5, `${a.name}: Laub fern zu nah ${fern.F / nah.F}`); assert.ok(Math.abs(fern.K[0] / nah.K[0] - 1) < 0.18, `${a.name}: Höhe ${nah.K[0]} ${fern.K[0]}`); }
});

test('Belaube: Aus den Laubflächen eines fremden Netzes wachsen Zweige, Holz bleibt Holz, ohne Laub geschieht nichts', () => {
  assert.equal(LAUBSTOFF, FL.laub); const p = [], n = [], c = [], s = [], I = []; const kugel = (y, r, stoff, f, N = 12, M = 8) => { const e = p.length / 3; for (let j = 0; j <= M; j++) for (let i = 0; i < N; i++) { const a = (i / N) * 6.28319, b = (j / M) * Math.PI, d = [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)]; p.push(d[0] * r, y + d[1] * r, d[2] * r); n.push(...d); c.push(...f); s.push(stoff, 0, 0, 0); } for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const k = (i + 1) % N, A = e + j * N; I.push(A + i, A + k, A + N + i, A + k, A + N + k, A + N + i); } };
  kugel(1, 0.4, FL.holz, [90, 60, 30]); const holz = I.length / 3; kugel(5, 2, FL.laub + 64, [200, 20, 10]); const m = { position: Float32Array.from(p), normal: Float32Array.from(n), color: Uint8Array.from(c), index: Uint32Array.from(I), stoff: Uint8Array.from(s) };
  for (const fein of [true, false]) { const b = belaube(m, fein); pruefe(b, 'Baum'); let H = 0, rot = 0, anz = 0; for (let i = 0; i < b.index.length; i += 3) { const v = b.index[i]; if (b.blatt[v * 4 + 2] < 64) H++; else { anz++; if (b.color[v * 3] > b.color[v * 3 + 1] * 2) rot++; } } assert.equal(H, holz, 'Holz'); assert.ok(anz > (fein ? 900 : 200), `${anz}`); assert.ok(rot / anz > 0.98, 'die Farbe bleibt'); assert.ok(b.radius < 2 * 1.6 && b.radius > 1.7, `Halbmesser ${b.radius}`); }
  assert.equal(belaube({ ...m, stoff: undefined }, true), null); assert.equal(belaube({ ...m, stoff: Uint8Array.from(s, () => FL.holz) }, true), null);
});

test('Maßstab der Wildblumen: Kein Blütenblatt der Wiese ist viel länger als ein Unterarm, alles andere bleibt, wie GENESIS es gemessen hat', () => {
  const S = welt.snapshot().arten; let klein = 0; welt.arten.forEach((a, i) => { const m = welt._meshes(a, false), b = S[i], k = b.height / m.height; assert.ok(Math.abs(b.radius / m.radius - k) < 1e-9, 'Höhe und Breite im selben Maß'); assert.ok(Math.abs(b.masse / a.mass - k) < 1e-9); if (a.dom !== 'form' || a.reich === 'meer' || !(m.bluete > 0.38)) { assert.equal(k, 1, a.name); return; } klein++; assert.ok(k < 1 && k >= 0.25); assert.ok(m.bluete * k < 0.62, `${a.name}: ${m.bluete * k}`); const [h] = kasten(b.mesh); assert.ok(Math.abs(h / (kasten(m)[0] * k) - 1) < 1e-4, 'das Netz folgt'); });
  assert.ok(klein >= 1, 'in der Startwelt gibt es solche Blumen');
});

test('Felder: Geleerter Bewuchs bleibt stehen, bis er neu gesät ist, zählt aber nicht mehr als gesät', () => {
  const F = new Felder(); for (let i = 0; i < 10; i++) F.set(`${i},0`, { nr: i }); assert.equal(F.size, 10); F.delete('3,0'); F.delete('3,0'); F.delete('99,0'); assert.equal(F.size, 9); assert.equal([...F.values()].length, 10, 'alle werden noch gezeichnet'); F.clear(); assert.equal(F.size, 0); assert.equal([...F.values()].length, 10); assert.ok(F.get('5,0').alt);
  F.set('5,0', { nr: 55 }); assert.equal(F.size, 1); assert.ok(!F.get('5,0').alt); F.weg('5,0'); assert.equal(F.size, 0); assert.equal(F.alle, 9); F.weg('4,0'); assert.equal(F.size, 0); assert.equal(F.alle, 8); F.set('new', {}); assert.equal(F.size, 1); F.leeren(); assert.equal(F.size, 0); assert.equal(F.alle, 0); F.set('a', {}); assert.equal(F.size, 1);
});
