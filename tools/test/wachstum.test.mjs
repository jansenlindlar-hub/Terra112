// Prüfungen für das wachsende Gehirn (evolve/wachstum.js): Beim Umbau darf sich kein Ergebnis ändern, behalten wird nur, was
// nachweislich hilft, es gibt einen Weg zurück, und größer als erlaubt wird es nie.
//
//   node --test tools/test/wachstum.test.mjs            (etwa eine Viertelminute)

import test from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../../app/src/core/math.js';
import { Gehirn, HIRNE, Kern, Netz } from '../../app/src/evolve/gehirn.js';
import { GRENZE, Wachstum, breiter, formGueltig, gewichte, keime, schlanker, tiefer } from '../../app/src/evolve/wachstum.js';
import { areas } from '../../app/src/evolve/studio.js';
import { SEHBAR } from '../../app/src/evolve/blick.js';
import { LIMIT_HIRN } from '../../app/src/evolve/memory.js';
import { BEISPIELE } from '../../app/src/evolve/schoenheit_daten.js';
import HIRN from '../../app/src/evolve/hirn_start.js';
import { Kopf } from '../../app/src/features/genesis/innen/denken.js';
import { Hirnhain, LICHTUNG } from '../../app/src/features/genesis/innen/hirn.js';

const A = areas({ amp: 620 }).mensch, neu = (seed = 1, js = false) => { const h = new Gehirn(A, BEISPIELE.mensch, new Kern({ js })); h.rnd = rng(seed); return h; }, mw = (v) => v.reduce((a, b) => a + b, 0) / v.length;
/** Ein Netz, das schon etwas gelernt hat – frisch gebaute geben überall null aus, daran ließe sich nichts vergleichen */
function geuebt(S, k, seed = 3) { const r = rng(seed), n = new Netz(S, seed, k), X = Array.from({ length: 160 }, () => Float32Array.from({ length: S[0] }, () => r() * 2 - 1)); for (let i = 0; i < 240; i++) { n.vor(X[i % 160]); n.zurueck((o, d) => { for (let j = 0; j < S.at(-1); j++) k.f[d + j] = (k.f[o + j] - Math.sin(3 * X[i % 160][j]) * 2) / 8; }); if (i % 8 === 7) n.schritt(0.01); } return { n, X }; }
const aus = (n, x) => { const o = n.vor(x); return Array.from(n.k.f.subarray(o, o + n.S.at(-1))); }, weit = (a, b, X) => Math.max(...X.map((x) => { const p = aus(a, x), q = aus(b, x); return Math.max(...p.map((v, i) => Math.abs(v - q[i]))); }));

test('Umbau: breiter und tiefer rechnen im Augenblick des Einbaus genau dasselbe, mit und ohne Vektorbefehle', () => {
  for (const js of [false, true]) { const k = new Kern({ js }), r = rng(8), { n, X } = geuebt([30, 24, 16, 6], k); assert.ok(Math.max(...aus(n, X[0]).map(Math.abs)) > 0.05, 'das Netz gibt wirklich etwas aus'); const V = (z, l) => Array.from({ length: z }, () => Float32Array.from({ length: l }, () => r() - 0.5)), hub = (h) => { const m = new Float32Array(n.S[h]); for (const x of X) { n.vor(x); for (let i = 0; i < m.length; i++) m[i] = Math.max(m[i], -k.f[n.a[h] + i]); } return m.map((v) => v * 1.25 + 0.05); };
    for (const [b, S] of [[breiter(n, 1, V(8, 31)), [30, 32, 16, 6]], [breiter(n, 2, V(12, 25)), [30, 24, 28, 6]], [tiefer(n, 1, hub(1)), [30, 24, 24, 16, 6]], [tiefer(n, 2, hub(2)), [30, 24, 16, 16, 6]], [breiter(n, 2, []), [30, 24, 16, 6]]]) { assert.deepEqual(b.S, S); assert.ok(weit(n, b, X) < 2e-6, `${S}: ${weit(n, b, X)}`); assert.equal(b.t, n.t, 'das Gedächtnis des Lernens zieht mit um'); } }
});

test('Schlanker: Ein Knoten, der immer dasselbe sagt, fällt ohne Folgen weg', () => { const k = new Kern(), { n, X } = geuebt([20, 24, 12, 4], k), L = n.L[0]; for (const j of [3, 17]) { for (let i = 0; i < 20; i++) k.f[n.w + L.at + j * L.s + i] = 0; k.f[n.w + L.at + j * L.s + 20] = 0.7; } const m = new Float64Array(24).fill(0.7), s = schlanker(n, 1, new Set([3, 17]), m); assert.deepEqual(s.S, [20, 22, 12, 4]); assert.ok(weit(n, s, X) < 2e-6); });

test('Neue Knoten entstehen aus dem Fehler: Gleich nach dem Einbau zeigt das Gefälle dort stärker als bei gewürfelten', () => {
  const h = neu(5), r = rng(6), X = Array.from({ length: 256 }, () => Float32Array.from({ length: h.n }, () => (r() < 0.3 ? r() : 0))), Y = X.map((x) => Float32Array.from({ length: h.nf + 1 }, (_, j) => (j === h.nf ? 1 : 2 * Math.sin(4 * x[j] + 3 * x[j + 20])))); for (let i = 0; i < 900; i++) { h._bei(X[i % 256], Y[i % 256]); if (i % 8 === 7) h.netz.schritt(0.001); } h.netz.k.f.fill(0, h.netz.g, h.netz.g + h.netz.n);
  const E = [], D = []; X.forEach((x, b) => { h._bei(x, Y[b]); const f = h.netz.k.f; E.push(...f.subarray(h.netz.a[1], h.netz.a[1] + 129)); D.push(...f.subarray(h.netz.d[3], h.netz.d[3] + h.nf + 1)); }); h.netz.k.f.fill(0, h.netz.g, h.netz.g + h.netz.n); const V = keime({ E, D, se: 129, sd: h.nf + 1, n: 256 }, 16, r), W = Array.from({ length: 16 }, () => Float32Array.from({ length: 129 }, () => (r() - 0.5) * 0.4));
  const kraft = (V) => { const n = breiter(h.netz, 2, V), f = () => n.k.f; X.forEach((x, b) => h._bei(x, Y[b], n)); let s = 0; const L = n.L[2]; for (let j = 0; j < L.o; j++) for (let i = 64; i < 80; i++) s += f()[n.g + L.at + j * L.s + i] ** 2; return Math.sqrt(s); }; assert.equal(V.length, 16); assert.ok(kraft(V) > 1.5 * kraft(W), `${kraft(V)} gegen ${kraft(W)}`);
});

/** Ein Strom aus Beispielen, deren Regel ein größeres Netz vorgibt, als das Gehirn anfangs hat; oder eine ganz einfache Regel */
function strom(h, seed, N, schwer, je = () => {}) { const r = rng(seed), k = new Kern(), L = new Netz([h.n, schwer ? 220 : 8, h.nf + 1], 77, k); for (let i = 0; i < L.n; i++) if (i >= L.L[1].at) k.f[L.w + i] = (r() - 0.5) * (schwer ? 0.9 : 1.5); const e = []; for (let i = 0; i < N; i++) { const x = Float32Array.from({ length: h.n }, () => (r() < 0.25 ? r() * 2 - 0.5 : 0)), y = aus(L, x), f = Float64Array.from({ length: h.nf }, (_, j) => h.m[j] + h.s[j] * Math.max(-3, Math.min(3, y[j]))), Y = Float32Array.from({ length: h.nf + 1 }, (_, j) => (j < h.nf ? (f[j] - h.m[j]) / h.s[j] : 1)); e.push(h._miss(x, Y)); h.lerne({ bild: x }, f, null); je(i); } return e; }

test('Es wächst, wo Platz fehlt, trifft danach besser als eines, das nicht wachsen darf, und bleibt in seinen Grenzen', () => {
  const lauf = (an) => { const h = neu(2); h.netz = new Netz([h.n, 24, 16, h.nf + 1], 9, h.netz.k); h.wuchs = new Wachstum(h); h.wuchs.an = an; let groesste = 0; const e = strom(h, 12, 12000, true, () => { const S = h.netz.S; groesste = Math.max(groesste, gewichte(S)); assert.ok(formGueltig(S.slice(1, -1), S[0], S.at(-1)), String(S)); assert.equal(h.wuchs.jung.map((L) => L.length).join(), S.slice(1, -1).join()); }); return { h, e: mw(e.slice(-2500)), groesste }; }, fest = lauf(false), w = lauf(true);
  assert.deepEqual(fest.h.netz.S.slice(1, -1), [24, 16]); assert.ok(gewichte(w.h.netz.S) > gewichte(fest.h.netz.S), String(w.h.netz.S)); assert.ok(w.e < 0.95 * fest.e, `Fehler ${fest.e.toFixed(4)} → ${w.e.toFixed(4)}`); assert.ok(w.groesste <= GRENZE.gewichte); const T = w.h.wuchs.taten; assert.ok(T.length >= 1); for (const t of T) assert.ok(t.besser > 0 && t.n >= 1000, 'jede Veränderung hat ihren Beleg'); assert.ok(w.h.wuchs.jung.flat().some((k) => k > 0), 'junge Knoten sind vermerkt');
});

test('Wo nichts fehlt, bleibt es klein', () => { const h = neu(3), g0 = gewichte(h.netz.S); strom(h, 21, 9000, false); assert.ok(gewichte(h.netz.S) <= g0 * 1.6, `${h.netz.S} nach ${JSON.stringify(h.wuchs.stand)}`); });

test('Rückweg: Verdirbt ein Umbau im Nachhinein, kommt das alte Netz zurück', () => {
  const h = neu(4); strom(h, 31, 1500, false); h.wuchs.an = false; const alt = h.netz, S = String(alt.S), schlecht = breiter(alt, 2, Array.from({ length: 16 }, () => new Float32Array(alt.S[1] + 1))), r = rng(5); alt.gibLernzeugFrei(); for (let i = 0; i < schlecht.n; i++) schlecht.k.f[schlecht.w + i] += (r() - 0.5) * 0.7; h.wuchs.an = true; h.wuchs.ab = 1e9; const tat = { k: h.k, art: 'breit2', S: [] }; h.wuchs.stand.breit2 = [1, 1]; h.wuchs.vorher = { netz: alt, jung: h.wuchs.jung.map((L) => L.slice()), n: 499, s: 0, q: 0, tat }; h.wuchs.jung[1].push(...new Array(16).fill(1)); h.netz = schlecht; h.version++; strom(h, 32, 620, false); assert.equal(String(h.netz.S), S); assert.ok(tat.zurueck > 0); assert.equal(h.wuchs.stand.breit2[1], 0, 'und es zählt nicht mehr als Erfolg');
});

test('Speicher: Verworfene Umbauten geben ihren Platz zurück', () => { const h = neu(6); strom(h, 41, 400, false); const k = h.netz.k, V = Array.from({ length: 32 }, () => new Float32Array(h.n + 1)); breiter(h.netz, 1, V).gibFrei(); const n0 = k.n; for (let i = 0; i < 40; i++) { const b = breiter(h.netz, 1, V); b.lernzeug(); b.gibFrei(); } assert.ok(k.n <= n0 + 8, `${k.n - n0} Zahlen mehr`); const L = k.leer.slice().sort((a, b) => a[0] - b[0]); for (let i = 1; i < L.length; i++) assert.ok(L[i - 1][0] + L[i - 1][1] < L[i][0], 'freie Plätze überschneiden sich nicht'); });

test('Speichern und Laden: gewachsen bleibt gewachsen; frühere Stände ohne Form und kaputte Formen gehen gut aus', () => {
  const h = neu(7); h.netz = breiter(h.netz, 2, Array.from({ length: 32 }, () => new Float32Array(129))); h.wuchs.jung[1].push(...new Array(32).fill(5000)); h.wuchs.taten.push({ k: 5000, art: 'breit2', wo: 2, wie: 32, S: [128, 96], besser: 0.031, n: 1250 }); strom(h, 51, 500, true); h.wuchs.probe = null; const j = JSON.parse(JSON.stringify(h.toJSON())), g = neu(8); assert.ok(g.load(j)); assert.deepEqual(g.netz.S, h.netz.S); assert.deepEqual(g.wuchs.jung, h.wuchs.jung); assert.equal(g.wuchs.taten.length, h.wuchs.taten.length); const r = rng(1), X = Array.from({ length: 30 }, () => Float32Array.from({ length: h.n }, () => (r() < 0.25 ? r() : 0))); assert.ok(weit(h.netz, g.netz, X) < 0.25, 'auf ein Byte je Gewicht genau');
  const alt = JSON.parse(JSON.stringify(HIRN.mensch)); assert.equal(alt.h, undefined); const a = neu(9); assert.ok(a.load(alt)); assert.deepEqual(a.netz.S.slice(1, -1), [128, 64]); for (const h2 of [[9999], [2, 2], [128, 64, 64, 64], 'x', [128, '64'], [224, 224, 224], [], null]) { const b = neu(9), S = String(b.netz.S); assert.equal(b.load({ ...j, h: h2 }), false, String(h2)); assert.equal(String(b.netz.S), S); } const b = neu(9); assert.ok(b.load({ ...j, wuchs: { s: 'x', j: [[['a', 1]]], t: [{ art: 'boese' }, null], p: NaN } })); assert.equal(b.wuchs.taten.length, 0); assert.equal(b.wuchs.jung[1].length, 96);
});

test('Die App wird mitten in einer Probe geschlossen: Beim nächsten Mal geht sie weiter, statt von vorn zu beginnen', () => {
  const bau = () => { const h = neu(2); h.netz = new Netz([h.n, 24, 16, h.nf + 1], 9, h.netz.k); h.wuchs = new Wachstum(h); h.wuchs.nur = ['breit2']; return h; }, h = bau(); strom(h, 12, 1900, true); assert.ok(h.wuchs.probe?.n > 300, `Probe bei ${h.wuchs.probe?.n}`); const j = JSON.parse(JSON.stringify(h.toJSON())), g = neu(8); assert.ok(g.load(j)); g.wuchs.nur = ['breit2']; const P = h.wuchs.probe, Q = g.wuchs.probe; assert.ok(Q); assert.deepEqual(Q.netz.S, P.netz.S); assert.equal(Q.n, P.n); assert.equal(Q.art, 'breit2'); assert.ok(Math.abs(Q.netz.schub - P.netz.schub) < 1e-3); assert.ok(weit(P.netz, Q.netz, [Float32Array.from({ length: h.n }, (_, i) => (i % 5 ? 0 : 1))]) < 0.3); const n0 = Q.n; strom(g, 13, 2600, true); assert.ok(g.wuchs.stand.breit2[0] >= 1 || g.wuchs.probe.n > n0, 'die Probe kam zu einem Ende');
  const mit = JSON.parse(JSON.stringify(j)); for (const x of [{ w: 'xx' }, { S: [9999] }, { B: 'x' }, { B: [[1, 2]] }, { n: 77.5 }, { art: 'boese' }, { j: [[[1, 0]]] }]) { const b = neu(9); assert.ok(b.load({ ...mit, wuchs: { ...mit.wuchs, probe: { ...mit.wuchs.probe, ...x } } }), 'das Gehirn selbst ist heil'); assert.equal(b.wuchs.probe, null, JSON.stringify(x).slice(0, 40)); }
  const V = bau(); strom(V, 12, 9000, true, () => {}); const w = V.wuchs; if (w.vorher) { const b = neu(9); assert.ok(b.load(JSON.parse(JSON.stringify(V.toJSON())))); assert.deepEqual(b.wuchs.vorher?.netz.S, w.vorher.netz.S); assert.equal(b.wuchs.vorher.tat, b.wuchs.taten.at(-1)); }
});

test('Alle Gehirne zusammen passen immer in den Speicher des Geräts, auch wenn jedes wachsen will', () => {
  const alt = new Map(HIRNE), AA = areas({ amp: 620 }), k = new Kern(), alle = [...SEHBAR].filter((id) => AA[id]).map((id) => { const h = new Gehirn(AA[id], BEISPIELE[id], k); h.load(HIRN[id]); h.rnd = rng(3); HIRNE.set(id, h); return h; }); assert.ok(alle.length >= 7, `${alle.length} Gehirne`); const r = rng(9); for (const h of alle) { for (let i = 0; i < 260; i++) { h.X.push(Float32Array.from({ length: h.n }, () => (r() < 0.2 ? r() : 0))); h.Y.push(Float32Array.from({ length: h.nf + 1 }, (_, j) => (j === h.nf ? 1 : r() - 0.5))); } }
  // Jeder Umbau gilt sofort als gelungen: So groß könnte es im schlimmsten Fall werden
  for (let runde = 0; runde < 30; runde++) for (const h of alle) { h.wuchs.nur = [['breit2', 'breit1', 'tief'][runde % 3]]; h.wuchs.ab = 0; h.wuchs._versuch(); const P = h.wuchs.probe; if (!P) continue; h.wuchs.probe = null; h.netz.gibFrei(); h.netz = P.netz; h.wuchs.jung = P.jung; h.wuchs.taten.push({ k: 1e6, art: P.art, wo: P.wo, wie: P.wie, S: P.netz.S.slice(1, -1), besser: 0.0123, n: 3000 }); if (h.wuchs.taten.length > 24) h.wuchs.taten.shift(); }
  for (const h of alle) { h.wuchs.nur = null; h.wuchs.ab = 0; h.wuchs._versuch(); } const proben = alle.filter((h) => h.wuchs.probe).length; assert.ok(proben > 2, 'auch Proben laufen'); const summe = alle.reduce((s, h) => s + gewichte(h.netz.S), 0), zeichen = JSON.stringify(Object.fromEntries(alle.map((h) => [h.id, h.toJSON()]))).length; HIRNE.clear(); for (const [id, h] of alt) HIRNE.set(id, h); assert.ok(summe > 400000, `sie sind wirklich gewachsen (${summe})`); assert.ok(summe <= GRENZE.alle, `${summe}`); assert.ok(zeichen < LIMIT_HIRN, `${zeichen} Zeichen`);
});

test('Das begehbare Gehirn wächst mit: neue Schichten und Knoten finden ihren Platz, der Weg bleibt frei', () => {
  const h = neu(10); let hub = new Float32Array(64).fill(5); h.netz = tiefer(h.netz, 2, hub); h.wuchs.jung.push(new Array(64).fill(900)); h.netz = breiter(h.netz, 3, Array.from({ length: 24 }, () => new Float32Array(65))); h.wuchs.jung[2].push(...new Array(24).fill(1500)); h.wuchs.taten.push({ k: 900, art: 'tief', wo: 3, wie: 88, S: [128, 64, 88], besser: 0.02, n: 1000 }); const j = JSON.parse(JSON.stringify(h.toJSON())), k = new Kopf('mensch', { mensch: j }); assert.ok(k.eigen); assert.deepEqual(k.S.slice(1, -1), [128, 64, 88]); assert.equal(k.jung(3, 70), 1500); assert.equal(k.jung(1, 5), 0); assert.equal(k.wuchs.art, 'tief'); hub = null;
  for (let l = 0; l < k.S.length - 1; l++) for (let i = 0; i < k.S[l]; i++) { const [x, y, z] = Hirnhain.prototype.ort.call({ k }, l, i, k.S[l]); assert.ok(Math.abs(x) > 1.9 || y > 2.6, `Knoten ${l}/${i} im Weg`); assert.ok(y > 0.5 && y < 16 && z < -6 && z > LICHTUNG.z + 11); } assert.equal(new Kopf('mensch', { mensch: { ...j, h: [7] } }).eigen, false, 'Unbrauchbares fällt auf das mitgelieferte zurück');
});
