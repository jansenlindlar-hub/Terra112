// Wasser: überall hinein und überall wieder heraus. Der Probeschwimmer (wasserweg.mjs) geht an Hunderten zufälliger Stellen ins Wasser, taucht, taucht
// auf und steigt an einem anderen Ufer aus – in der Welt von GENESIS mit ihren Bäumen und Häusern, an Kaimauern und Klippen, in Teichen auf Hügeln.
// Verlangt sind 100 %, und kein Bild darf die Figur um mehr versetzen, als sie sich in dieser Zeit bewegen könnte.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../app/vendor/three.min.js';
import { Player, TIEFE } from '../../app/src/gameplay/player.js';
import { Gewaesser, fasse, forme, lage } from '../../app/src/features/genesis/meer/gewaesser.js';
import { OwnWorld } from '../../app/src/evolve/world.js';
import ahnen from '../../app/src/evolve/ancestors.js';
import orteStart from '../../app/src/evolve/orte_start.js';
import { rng } from '../../app/src/core/math.js';
import { bus } from '../../app/src/core/events.js';
import { gang } from './wasserweg.mjs';
import { WESEN } from '../../app/src/avatar/bauplan.js';
import { geruest } from '../../app/src/avatar/wesen_geruest.js';
import { Bewegung } from '../../app/src/avatar/wesen_bewegung.js';

const SPRUNG = (dt) => 0.2 * Math.sqrt(dt * 60);        // m je Bild, über die eigene Geschwindigkeit hinaus: mehr versetzt niemand die Figur
const TAKT = [1 / 60, 1 / 30, 1 / 20];                  // flüssig, sparsam, am Anschlag
const still = { getRenderTarget: () => null, autoClear: true, getClearColor: (c) => c, getClearAlpha: () => 1, shadowMap: {}, setClearColor() {}, setRenderTarget() {}, clear() {}, render() {}, domElement: { height: 800 } };

/** Eine Welt aus einer Höhenfunktion und einem Wasserspiegel: Mehr als das kennt die Figur nicht */
function formel(h, spiegel = () => 0) { return { ground: (x, z) => Math.max(h(x, z), spiegel(x, z)), bed: h, collision: { isWater: (x, z) => h(x, z) < spiegel(x, z), resolve() {}, roofAt: () => -Infinity } }; }
/** Zufällige Uferstelle: auf der Linie zwischen einem nassen und einem trockenen Punkt */
function uferstelle(W, r, x0, z0, weit) { for (let n = 0; n < 4000; n++) { const x = x0 + (r() - 0.5) * weit, z = z0 + (r() - 0.5) * weit, a = r() * 6.2832, l = 8 + 60 * r(); let p = { x, z }, q = { x: x + Math.sin(a) * l, z: z - Math.cos(a) * l }; const nass = (s) => W.collision.isWater(s.x, s.z); if (nass(p) === nass(q)) continue; if (nass(p)) [p, q] = [q, p]; for (let i = 0; i < 14; i++) { const m = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }; if (nass(m)) q = m; else p = m; } return p; } return null; }
/** Wohin geht es von hier ins Tiefe? Die tiefste Stelle im Umkreis */
function tiefste(W, s, weit = 14) { let b = null, bt = 0; for (let r = 1; r <= weit; r += 1) for (let k = 0; k < 24; k++) { const x = s.x + Math.sin(k / 24 * 6.2832) * r, z = s.z - Math.cos(k / 24 * 6.2832) * r, t = W.collision.isWater(x, z) ? W.ground(x, z) - W.bed(x, z) : 0; if (t > bt + 0.05) { bt = t; b = { x, z, t, r }; } } return b; }

function lauf(W, P, r, n, { x0, z0, weit, name, nurUfer = false, fernUfer = 90 }) {
  const fehler = []; let gut = 0, max = 0, tief = 0, steil = 0, geschw = 0, zahl = 0;
  for (let i = 0; zahl < n && i < n * 4; i++) {
    const s = uferstelle(W, r, x0, z0, weit); if (!s) break; const T = tiefste(W, s); if (!T) continue; const b = Math.atan2(T.x - s.x, -(T.z - s.z)), auf = !nurUfer && i % 3 === 0;
    const ziel = []; for (let k = 0; k < 60 && ziel.length < 3; k++) { const q = uferstelle(W, r, s.x, s.z, fernUfer); if (q && Math.hypot(q.x - s.x, q.z - s.z) > Math.min(12, fernUfer * 0.2)) { const a = Math.atan2(q.x - T.x, -(q.z - T.z)); ziel.push({ x: q.x + Math.sin(a) * 9, z: q.z - Math.cos(a) * 9 }); steil = Math.max(steil, W.ground(q.x + Math.sin(a) * 1.5, q.z - Math.cos(a) * 1.5) - W.ground(q.x, q.z)); } } if (!ziel.length) continue; zahl++;
    const dt = TAKT[zahl % 3], e = gang(P, W, auf ? { dt, x: T.x, z: T.z, luft: 2.5 + 20 * r(), blick: b, tiefste: T, ziel } : { dt, x: s.x - Math.sin(b) * 2.5, z: s.z + Math.cos(b) * 2.5, blick: b, wasser: T, tiefste: T, ziel });
    max = Math.max(max, e.sprung); tief = Math.max(tief, e.taucht); if (e.geschwommen) geschw++; if (e.ok && e.sprung <= SPRUNG(dt)) gut++; else fehler.push({ i, auf, dt: +dt.toFixed(3), s: [Math.round(s.x), Math.round(s.z)], T: +T.t.toFixed(2), ...e });
  }
  console.log(`    ${name}: ${gut} von ${zahl} Wegen (${((100 * gut) / Math.max(1, zahl)).toFixed(1)} %), geschwommen ${geschw}, tiefster Tauchgang ${tief.toFixed(1)} m, größter Versatz ${max.toFixed(3)} m je Bild, steilstes Ufer +${steil.toFixed(1)} m auf 1,5 m`);
  return { gut, zahl, fehler };
}

test('Teiche und Seen: Mulde, Damm am Hang, Rand ohne Stufe', () => {
  const hang = (x, z) => 40 + x * 0.35 + 2 * Math.sin(z * 0.1); for (const o of [{ x: 5, z: 3, r: 9 }, { x: -60, z: 20, r: 34, tief: 11 }, { x: 0, z: 200, r: 3, tief: 1 }]) {
    const G = fasse(o, hang), h = (x, z) => forme(G, x, z, hang(x, z)); assert.ok(h(o.x, o.z) < G.spiegel - 0.9 * G.tief, 'in der Mitte tief'); let innen = 0;
    for (let k = 0; k < 720; k++) { const a = k / 720 * 6.2832; let vor = null; for (let l = 0; l < o.r * 4; l += 0.1) { const x = o.x + Math.sin(a) * l, z = o.z + Math.cos(a) * l, y = h(x, z), q = lage(G, x, z); if (q < 0.999) { innen++; assert.ok(y < G.spiegel, 'innen nass'); } else if (q > 1.02 && q < 1.2) assert.ok(y > G.spiegel, `das Ufer hält das Wasser (${q})`); if (vor !== null) assert.ok(Math.abs(y - vor) < 0.35, `keine Stufe (${(y - vor).toFixed(2)})`); vor = y; } } assert.ok(innen > 1000);
  }
  const B = fasse({ x: 0, z: 0, r: 2, art: 'brunnen', spiegel: 41, tief: 0.9 }, hang); assert.equal(forme(B, 0.5, 0.5, 40), 40.1); assert.equal(forme(B, 2.1, 0, 40), 40);
  // Unsinn wird begrenzt, nicht geglaubt
  const U = fasse({ x: 1, z: 1, r: 1e9, tief: NaN, spiegel: -50 }, hang, 0); assert.ok(U.r <= 160 && U.tief <= 40 && U.spiegel === 0);
});

test('Gewässer kommen, ändern sich und gehen', () => {
  const G = new Gewaesser(), h = () => 10; assert.equal(G.setze([{ x: 0, z: 0, r: 5 }, { x: 'x' }, null, { x: 500, z: 0, r: 40 }], h).length, 2); assert.equal(G.liste.length, 2); assert.ok(G.bei(0, 0)); assert.equal(G.bei(20, 0), null); assert.equal(G.hoehe(1000, 0, 10), 10); assert.equal(G.setze([{ x: 0, z: 0, r: 5 }, { x: 500, z: 0, r: 40 }], h).length, 0, 'nichts Neues');
  assert.equal(G.setze([{ x: 0, z: 0, r: 7 }], h).length, 3, 'geändert (alt und neu) und entfallen'); assert.equal(G.liste.length, 1); assert.equal(G.frei(0, 9, 0), true); assert.equal(G.frei(0, 9, 8), false); assert.equal(G.setze([], h).length, 1); assert.equal(G.bei(0, 0), null);
});

test('Figur: waten, schwimmen, tauchen, heraus – jeder Wechsel ohne Sprung', () => {
  const W = formel((x) => -x * 0.3), P = new Player(W), inp = { moveX: 0, moveY: 1, lift: 0, jump: false, run: false }, folge = [], E = []; const ab = ['player:dive', 'player:platsch', 'player:mode'].map((k) => bus.on(k, (v) => E.push(`${k.slice(7)}:${v}`)));
  const s = (n, b = Math.PI / 2) => { for (let i = 0; i < n; i++) { const y = P.pos.y; P.update(1 / 60, inp, b); inp.jump = false; assert.ok(Math.abs(P.pos.y - y) < 0.2, `Sprung ${(P.pos.y - y).toFixed(2)} in ${P.mode}`); const z = P.under ? 'under' : P.mode; if (folge.at(-1) !== z) folge.push(z); } };
  P.spawn(-7, 0, 2.1, 0, 'walk'); s(50); assert.equal(P.wasser, undefined); s(50); assert.ok(P.wasser > 0 && P.mode === 'walk', 'watet'); assert.ok(P.tauchbar, 'der Knopf bietet Tauchen an'); s(400); assert.equal(P.mode, 'swim'); assert.ok(Math.abs(P.wasser - TIEFE.liegt * P.hoehe) < 0.2, 'treibt an der Oberfläche');
  inp.moveY = 0; inp.jump = true; s(150); assert.equal(P.under, true); assert.ok(P.depth > 2.5 && P.pos.y > W.bed(P.pos.x, 0)); assert.equal(P.tauchbar, false);
  inp.moveY = 1; P.neigung = 1; const y = P.pos.y; s(60); assert.ok(P.pos.y < y - 0.5, 'schwimmt dorthin, wohin er schaut'); P.neigung = -0.6; s(60); inp.moveY = 0; P.neigung = 0.24;
  inp.jump = true; s(400); assert.equal(P.under, false); assert.equal(P.mode, 'swim'); inp.moveY = 1; s(2500, -Math.PI / 2); assert.equal(P.mode, 'walk'); assert.equal(P.wasser, undefined); assert.deepEqual(folge, ['walk', 'swim', 'under', 'swim', 'walk']); assert.ok(E.includes('dive:true') && E.includes('dive:false')); assert.equal(E.filter((x) => x === 'mode:glide').length, 0, 'kein Triebwerk unter Wasser'); ab.forEach((f) => f());
});

test('tauche() und auftauchen() auf Zuruf, auch vom Ufer und aus der Luft', () => {
  const W = formel((x) => (x < 0 ? 2 : -6)), inp = { moveX: 0, moveY: 0, lift: 0, jump: false, run: false }, los = (x, y, m, ...a) => { const P = new Player(W); P.spawn(x, 0, y, 0, m); P.update(1 / 60, inp, Math.PI / 2); const ja = P.tauche(...a); let n = 0; for (; n < 1500 && !P.under; n++) P.update(1 / 60, inp, Math.PI / 2); return [ja, P.under, n / 60, P]; };
  { const [ja, u, t] = los(-3, 2, 'walk'); assert.ok(ja && u && t < 2, 'Kopfsprung vom Ufer'); } { const [ja, u, t] = los(10, 30, 'glide'); assert.ok(ja && u && t < 4, `Sturz aus der Luft (${t} s)`); } { const [ja, u] = los(-80, 2, 'walk', 150); assert.ok(ja && u, 'fliegt zum nächsten Wasser'); } { const [ja, u] = los(-80, 2, 'walk'); assert.ok(!ja && !u, 'hier ist keins'); }
  const [, , , P] = los(10, 3, 'glide'); assert.equal(P.auftauchen(), true); for (let i = 0; i < 600; i++) P.update(1 / 60, inp, 0); assert.equal(P.mode, 'swim'); assert.equal(P.auftauchen(), false); { const Q = new Player(W); assert.equal(Q.tauche(), false, 'noch nicht in der Welt'); Q.spawn(10, 0, 3); Q.erd = true; assert.equal(Q.tauche(9), false, 'unter der Erde nicht'); }
});

test('Kaimauer, Klippe, Kanal, Teich: an jedem Ufer heraus, in jeder Größe', () => {
  const r = rng(11), Z = (x, b) => { const q = ((x % b) + b) % b; return Math.min(q, b - q); }, F = {
    'Kaimauer (senkrecht, 3 m)': [formel((x, z) => (Math.hypot(x, z) < 60 ? -4 : 3))], 'Klippe (12 m)': [formel((x, z) => (Math.hypot(x, z) < 50 ? -9 : 12 + 0.05 * x))], 'Kanal (6 m breit)': [formel((x) => (Z(x, 40) < 3 ? -2.2 : 1.1))], 'knietief': [formel((x, z) => (Math.hypot(x, z) < 30 ? -0.5 : 0.3))], 'sanfter Strand': [formel((x, z) => (Math.hypot(x, z) - 70) * 0.06)],
  }; for (const [name, [W]] of Object.entries(F)) for (const H of [0.7, 1.75, 3.6]) { const P = new Player(W); P.hoehe = H; const e = lauf(W, P, r, 24, { x0: 0, z0: 0, weit: 160, name: `${name}, Figur ${H} m`, fernUfer: 70 }); assert.deepEqual(e.fehler, []); assert.ok(e.zahl >= 20); }
});

test('Gewässer der Erde: Tiefe aus dem Abstand zum Ufer, mindestens 200 Stellen an Fluss, Kanal, See und Küste', async () => {
  const { Seabed, uferTiefe } = await import('../../app/src/world/seabed.js'), r = rng(404), T = 1656, Z = T / 256;
  // Wie auf den Kacheln: Wasser als Raster mit 6,5 m Kantenlänge. Ein Fluss (45 m) mit Kaimauern, ein Kanal (13 m), ein See, im Süden das Meer mit vermessenem Grund
  const roh = (x, z) => Math.abs(z - 40 * Math.sin(x * 0.006)) < 22 || (Math.abs(x + 260) < 7 && z < 300) || Math.hypot(x - 420, z + 330) < 150 || z > 520, wasser = (x, z) => roh((Math.floor(x / Z) + 0.5) * Z, (Math.floor(z / Z) + 0.5) * Z);
  const boden = (x, z) => (wasser(x, z) ? (z > 500 ? 0 : 406) : z > 440 ? 1.2 + (520 - z) * 0.05 : 406 + (Math.abs(z) < 60 ? 2.6 : 0.5 + 0.02 * Math.abs(x)));
  const W = { ground: boden, collision: { isWater: wasser, ground: boden, resolve() {}, roofAt: () => -Infinity, seaDepth: (x, z) => (z > 520 ? -(z - 520) * 0.04 : NaN) } }, S = new Seabed({ engine: null, world: W, scene: null }); W.bed = (x, z) => S.bed(x, z);
  assert.ok(uferTiefe(0) < 0.4 && uferTiefe(6) > 1.7 && uferTiefe(12) > 3); assert.ok(Number.isNaN(W.bed(0, 200)), 'an Land kein Grund'); let kanal = 0; for (let z = -400; z < -100; z += 5) kanal = Math.max(kanal, S.tiefe(-260, z)); assert.ok(kanal > 1.4, `Kanal ${kanal}`); let vor = null; for (let x = -140; x < 700; x += 0.5) { const t = wasser(420 + x, -330) ? S.tiefe(420 + x, -330) : null; if (t !== null && vor !== null) assert.ok(Math.abs(t - vor) < 0.5, 'der Grund hat keine Stufen'); vor = t; } assert.ok(S.tiefe(420, -330) > 15, 'mitten im See ist es tief');
  let gut = 0, zahl = 0; const fehler = []; for (const H of [1.75, 2.98]) { const P = new Player(W); P.hoehe = H; for (const [x0, z0, weit, name] of [[0, 0, 300, 'Fluss mit Kaimauern'], [-260, -200, 120, 'Kanal'], [420, -330, 360, 'See'], [0, 560, 240, 'Küste']]) { const e = lauf(W, P, r, 28, { x0, z0, weit, name: `${name}, Figur ${H} m` }); gut += e.gut; zahl += e.zahl; fehler.push(...e.fehler); } } console.log(`    Erde zusammen ${gut} von ${zahl}`); assert.deepEqual(fehler, []); assert.ok(zahl >= 200);
});

const ort = async () => {
  const { OwnPlace } = await import('../../app/src/features/genesis/place.js'), snap = new OwnWorld({ ...ahnen.welt, orte: orteStart }).snapshot(), engine = { scene: new THREE.Scene(), level: 'medium', tierId: 'medium', anisotropy: 4, sunLight: new THREE.DirectionalLight(), renderer: still };
  const p = new OwnPlace({ engine, snap }); p.terrain.setWorld(snap, p.h); p.flora.setKinds(snap.arten, true); const cam = new THREE.PerspectiveCamera(60, 0.5, 0.5, 9000); p.sae = (x, z) => { cam.position.set(x, p.h(x, z) + 5, z); cam.updateMatrixWorld(); for (let i = 0; i < 30; i++) p.flora.update(0.05, cam, null, 1, 30); }; while (p.flora.todo.length) p.flora.update(0.05, cam, null, 1, 30);
  p.welt = { own: p, collision: p.collision, ground: (x, z) => p.collision.ground(x, z), bed: (x, z) => p.h(x, z) }; return p;
};

test('Welt von GENESIS: mindestens 200 zufällige Stellen, mit Bäumen und Häusern', async () => {
  const p = await ort(), W = p.welt, P = new Player(W), r = rng(2612); P.hoehe = 1.6; let gut = 0, zahl = 0; const fehler = [];
  for (const [x0, z0] of [[-60, -4080], [264, -3828], [-1026, -1856], [-409, -3600], [100, -3300], [-900, -2600]]) { p.sae(x0, z0); const e = lauf(W, P, r, 40, { x0, z0, weit: 460, name: `um ${x0}, ${z0}` }); gut += e.gut; zahl += e.zahl; fehler.push(...e.fehler); }
  console.log(`    zusammen ${gut} von ${zahl}`); assert.ok(zahl >= 200, `nur ${zahl} Stellen`); assert.deepEqual(fehler, []);
  // Weit draußen, wo kein Ufer nah ist: hinein, hinab, herauf, in die Luft
  let n = 0; for (let i = 0; i < 4000 && n < 60; i++) { const x = (r() - 0.5) * 7000 - 400, z = (r() - 0.5) * 7000 - 2700; if (!p.wasser(x, z)) continue; n++; const e = gang(P, W, { x, z, luft: 1 + 60 * r() * r(), blick: r() * 6 }); assert.ok(e.ok && e.sprung < SPRUNG(1 / 60), JSON.stringify({ x, z, ...e })); } assert.equal(n, 60);
});

test('Teiche auf Wunsch in der Welt von GENESIS: dieselbe Abfrage, derselbe Weg', async () => {
  const p = await ort(), W = p.welt, P = new Player(W), r = rng(77); P.hoehe = 1.6; assert.equal(p.wasser(p.start.x, p.start.z), null); const vorher = p.h(p.start.x, p.start.z), L = []; for (let i = 0; i < 400 && L.length < 24; i++) { const x = p.start.x + (r() - 0.5) * 700, z = p.start.z + (r() - 0.5) * 700, R = 3 + 14 * r(); if (p.h(x, z) > 9 && !L.some((q) => Math.hypot(q.x - x, q.z - z) < 90)) L.push({ x, z, r: R, tief: 1.6 + 4 * r(), id: `t${L.length}` }); } assert.ok(L.length >= 8, `${L.length} Teiche`); p.gewaesser = L; let gut = 0, zahl = 0; const fehler = [];
  for (const q of L) { const w = p.wasser(q.x, q.z); assert.ok(w && w.art === 'teich' && w.id === q.id && w.spiegel - w.grund > 0.85 * q.tief, JSON.stringify(w)); assert.ok(p.collision.isWater(q.x, q.z) && p.collision.ground(q.x, q.z) === w.spiegel); p.sae(q.x, q.z); const e = lauf(W, P, r, 6, { x0: q.x, z0: q.z, weit: q.r * 3, name: `${q.id}, r ${q.r.toFixed(0)} m`, fernUfer: q.r * 3 }); gut += e.gut; zahl += e.zahl; fehler.push(...e.fehler); } console.log(`    Teiche zusammen ${gut} von ${zahl}`); assert.deepEqual(fehler, []); assert.ok(zahl >= 40);
  assert.equal(p.terrain.meer.seen.children.length, L.length, 'jede Fläche liegt da'); p.gewaesser.push({ x: p.start.x, z: p.start.z, r: 6, art: 'see' }); p._seeT = 0; const cam = new THREE.PerspectiveCamera(); cam.position.set(p.start.x, 60, p.start.z); try { p.update(0.02, cam, 1); } catch { /* ohne Bildschirm endet das Bild früher; das Wasser ist da schon gefüllt */ } assert.equal(p.wasser(p.start.x, p.start.z)?.art, 'see', 'auch angehängte'); p.gewaesser = []; assert.equal(p.wasser(p.start.x, p.start.z), null); assert.ok(Math.abs(p.h(p.start.x, p.start.z) - vorher) < 1e-9, 'das Land ist wieder wie vorher'); assert.equal(p.terrain.meer.seen.children.length, 0);
});

test('Haltung beim Tauchen: In flachem Wasser liegt jedes Wesen ganz unter dem Spiegel, im tiefen schwebt es aufrecht, beim Auftauchen stößt der Kopf hindurch', () => {
  /** Schwebt vier Sekunden in t Metern Tiefe, mit vy steigend. Höchster Punkt von Rumpf und Gliedern über den Füßen [m], dazu wie aufrecht es ist */
  const schwebe = (plan, t, vy = 0) => { const G = geruest(plan), H = G.hoehe, B = new Bewegung(G, [], 7), max = (k) => { let m = -9; for (let i = 0; i < k.n; i++) m = Math.max(m, B.X[(k.o + i) * 3 + 1]); return m; }, n = 480, r = { rumpf: -9, glied: -9, auf: 1, H }; for (let i = 0; i < n; i++) { const d = t + (n - 1 - i) / 60 * vy; B.update(1 / 60, 0, -d, 0, 0.4, { mode: 'glide', speed: 0, vertical: vy, turn: 0, agl: 0.3 * H, wasser: Math.max(d, 1.3 * H), tauch: d, night: 0, thrust: 0.4, boden: () => -d - 0.3 * H }); if (vy ? i < n - 1 : i < n / 2) continue; r.rumpf = Math.max(r.rumpf, max(G.rumpf)); for (const g of G.glieder) r.glied = Math.max(r.glied, max(g)); r.auf = B.R[4]; } return r; };
  for (const [name, plan] of Object.entries(WESEN)) { const H = geruest(plan).hoehe; for (const f of [0.66, 0.75, 0.85, 1, 1.15, 1.3, 1.45, 1.7, 2.4]) { const e = schwebe(plan, f * H); assert.ok(Math.max(e.rumpf, e.glied) < f * H * 1.08, `${name} in ${f} Körperhöhen Tiefe: Rumpf ${(e.rumpf / H).toFixed(2)}, Glieder ${(e.glied / H).toFixed(2)}`); if (f >= 1.7) assert.ok(e.auf > 0.97, `${name} schwebt schief: ${e.auf.toFixed(2)}`); } }
  const K = geruest(WESEN.krake).hoehe, e = schwebe(WESEN.krake, 0.75 * K, 2.2); assert.ok(e.rumpf > 0.75 * K, `Kopf ${(e.rumpf / K).toFixed(2)} in 0,75`);
});
