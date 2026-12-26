// Prüft die Musik der Reisen: dass die Melodie dem Umriss des Landes folgt und ein Thema trotzdem wiederzuerkennen ist; dass unterwegs neu geschrieben
// wird, ohne dass ein Ton doppelt kommt oder fehlt; dass Land, Luft, Aufstieg und All ihre eigenen Stücke haben und im All der Himmelskörper den Grundton gibt;
// dass ohne Aufnahmen der gerechnete Rückfall spielt; und dass danach nichts zurückbleibt.
//
// Aufruf: node --test tools/test/reise.test.mjs. Das Land ist erdacht (reiseland.mjs), Tonknoten und Bibliothek sind nachgebaut (tonknoten.mjs); gehört wird hier nichts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Aufnahmen } from '../../app/src/features/genesis/musik/aufnahmen.js';
import { rng } from '../../app/src/features/genesis/musik/dsp.js';
import { pruefe } from '../../app/src/features/genesis/musik/erbgut.js';
import { geste } from '../../app/src/features/genesis/musik/gesten.js';
import { zeichenVon } from '../../app/src/features/genesis/musik/zeichen.js';
import { umfang } from '../../app/src/features/genesis/musik/instrumente.js';
import { START as WELT } from '../../app/src/features/genesis/musik/musik_start.js';
import { Reise } from '../../app/src/features/genesis/musik/reise.js';
import { START } from '../../app/src/features/genesis/musik/reise_start.js';
import { noten, packe } from '../../app/src/features/genesis/musik/satz.js';
import { FELD, Buehne } from '../../app/src/features/genesis/musik/spiele.js';
import { GENRES_MUSIK, STILE } from '../../app/src/features/genesis/musik/stile.js';
import { leihe } from '../../app/src/features/genesis/musik/werkbank.js';
import { bus } from '../../app/src/core/events.js';
import { OwnSound } from '../../app/src/features/genesis/sound.js';
import { JourneyMusic, loadBank, planetTone } from '../../app/src/features/journeys/music.js';
import { Reiseland, farben } from './reiseland.mjs';
import { Kontext, Stiller, bibliothek, scape, warte } from './tonknoten.mjs';

globalThis.OfflineAudioContext = Stiller; console.info = () => {};
const mod = (a, n) => ((a % n) + n) % n, mittel = (L) => L.reduce((a, b) => a + b, 0) / Math.max(1, L.length), TEMPO = { reise_land: 12, reise_luft: 45 }, LAGEN = ['land', 'luft', 'auf', 'all'], je = (l) => START.filter((s) => s.g.ge === `reise_${l}`);
const korr = (A, B) => { const a = mittel(A), b = mittel(B); let s = 0, p = 1e-9, q = 1e-9; A.forEach((x, i) => { s += (x - a) * (B[i] - b); p += (x - a) ** 2; q += (B[i] - b) ** 2; }); return s / Math.sqrt(p * q); };
const bei = (w, t) => { let i = 0; while (i < w.length - 2 && w[i + 1][0] <= t) i++; const [a, x] = w[i], [b, y] = w[i + 1]; return x + ((y - x) * Math.min(1, Math.max(0, t - a))) / (b - a); };
/** Partitur eines Reisestücks über erdachtem Land, das schon ganz zu sehen ist */
function ueber(g, saat) { const w = new Reiseland(saat).weg(200, TEMPO[g.ge] || 12), f = farben(noten(g, { w }), w); return { w, f, P: noten(g, { w, f }) }; }

test('Die Stücke: vier Lagen, jede Leiter, alle heil; die Welt von GENESIS kennt sie nicht', () => {
  for (const [l, M] of [['land', ['lydisch', 'ionisch', 'dorisch', 'aeolisch']], ['luft', ['lydisch', 'ionisch', 'dorisch', 'aeolisch']], ['auf', ['lydisch', 'ionisch', 'dorisch']], ['all', ['lydisch']]]) for (const m of M) assert.ok(je(l).filter((s) => s.g.m === m).length >= (l === 'auf' ? 1 : 3), `${l} ${m}`);
  assert.equal(new Set(START.map((s) => s.id)).size, START.length); for (const s of START) { assert.equal(JSON.stringify(pruefe(s.g)), JSON.stringify(s.g), `${s.id}: prüfen ändert noch etwas`); assert.ok(s.note > 0.72, `${s.id}: ${s.note}`); assert.ok(STILE[s.g.ge].reise && !GENRES_MUSIK.includes(s.g.ge)); const P = noten(s.g); assert.ok(P.dauer > 55 && P.dauer < 190, `${s.id}: ${P.dauer} s`); assert.ok(P.stimmen <= 24); }
  // Vorspiel, Steigerung, Schluss: Am kräftigsten ist es in der zweiten Hälfte, am Ende wird es leise
  for (const s of START) { const F = s.g.f, E = F.map((x) => x[2]), hi = E.indexOf(Math.max(...E)); assert.equal(F[0][0], 'V', s.id); assert.equal(F.at(-1)[0], 'N', s.id); assert.ok(hi >= F.length / 2 - 1 && E[0] < E[hi] - 0.3 && E.at(-1) < E[hi] - 0.3, `${s.id}: ${E}`); }
});

test('Ohne Land ändert sich an keinem Stück der Welt eine Note', () => {
  for (const s of WELT.slice(0, 30)) assert.deepEqual(noten(s.g, { w: [[0, 1, 'peak', 0], [90, 0, 'water', 0]] }).N, noten(s.g).N, s.name.de); assert.equal(packe(noten(WELT[0].g))[0].uhr, undefined);
});

test('Die Melodie folgt dem Umriss, bleibt im Umfang ihrer Sänger, und ein Thema erkennt man wieder', (t) => {
  const R = { land: [], luft: [] }, wieder = [], fremd = []; for (const l of ['land', 'luft']) for (const s of je(l)) for (const saat of [4, 5]) {
    const { P, w } = ueber(s.g, saat), T = P.weise.map(([x]) => P.sek(x)); R[l].push(korr(P.weise.map((q) => q[1]), T.map((z) => bei(w, z)))); for (const q of P.N) { const sp = P.spuren[q[4]]; if (sp.i === 'trommel') continue; const [u, o] = umfang(sp.i); assert.ok(q[2] >= u - 3 && q[2] <= o + 3, `${s.id}: ${sp.i} spielt ${q[2]}`); }
    // Schritte des Themas beim ersten Mal und bei der Wiederkehr, verglichen mit denen eines anderen Themas
    const M = P.teile.filter((S) => 'ABC'.includes(S.b)).map((S) => ({ b: S.b, L: P.weise.filter(([x]) => x >= S.t - 1e-6 && x < S.t + S.l - 1e-6).map((q) => q[1]) })), D = (L) => L.slice(1).map((x, i) => x - L[i]); for (let i = 0; i < M.length; i++) for (let j = 0; j < i; j++) { const a = D(M[j].L), b = D(M[i].L); if (a.length > 5 && a.length === b.length && M[i].b === M[j].b) wieder.push(korr(a, b)); else if (a.length > 5 && b.length >= a.length && M[i].b !== M[j].b) fremd.push(korr(a, b.slice(0, a.length))); }
  }
  t.diagnostic(`Melodie gegen Umriss: Land r = ${mittel(R.land).toFixed(2)}, Luft r = ${mittel(R.luft).toFixed(2)}; Schritte eines Themas bei der Wiederkehr r = ${mittel(wieder).toFixed(2)}, zwischen verschiedenen Themen ${mittel(fremd).toFixed(2)}`); assert.ok(mittel(R.land) > 0.4 && mittel(R.luft) > 0.4, `${mittel(R.land)} ${mittel(R.luft)}`); assert.ok(mittel(wieder) > 0.65 && mittel(wieder) > mittel(fremd) + 0.3, `${mittel(wieder)} gegen ${mittel(fremd)}`);
});

test('Wer singt und was aufblitzt, richtet sich nach dem Boden, und es kommt von der richtigen Seite', () => {
  for (const s of [...je('land'), ...je('luft')]) {
    const { P, w, f } = ueber(s.g, 9), B = STILE[s.g.ge].boden, L = STILE[s.g.ge].licht; let n = 0, m = 0; for (const [a, , , , k] of P.N) { const sp = P.spuren[k]; if (sp.rolle !== 'licht') continue; const [, , art, seite] = w[Math.min(w.length - 1, Math.round(a))]; n++; if (sp.i === L[art]) m++; assert.ok(Math.abs(sp.b) <= 0.61); void seite; } assert.ok(n > 15, `${s.id}: ${n} Lichter`); assert.ok(m / n > 0.85, `${s.id}: ${m} von ${n} Lichtern in der Farbe des Bodens`);
    const hi = P.teile.reduce((q, S, i) => (S.kraft > P.teile[q].kraft ? i : q), 0), sing = P.schlag.filter((q) => P.spuren[q[4]].rolle === 'mel' && P.spuren[q[4]].a !== 'oktav'); for (const [i, S] of P.teile.entries()) { if (!'ABC'.includes(S.b) || i === hi) continue; for (const q of sing.filter((x) => x[0] >= S.t - 1e-6 && x[0] < S.t + S.l - 1e-6)) { let art = null; for (const [x, a] of f) if (x <= q[0] + 1e-3) art = a; if (art) assert.ok(B[art].includes(P.spuren[q[4]].i), `${s.id}: ${P.spuren[q[4]].i} über ${art}`); } }
  }
  // Steht alles rechts, blitzt es zuerst rechts auf
  const g = je('land')[0].g, w = Array.from({ length: 100 }, (_, t) => [t, 0.5, 'house', 0.6]), P = noten(g, { w }), Z = P.N.filter((q) => P.spuren[q[4]].rolle === 'licht'), rechts = Z.filter((q) => P.spuren[q[4]].b > 0.3); assert.ok(rechts.length > Z.length * 0.55 && rechts.length < Z.length, `${rechts.length} von ${Z.length}`);
});

// ─────────────────────────────────────────────────────────────── Unterwegs ──

/** Eine Reise auf nachgebauten Knoten. akte: [{ sek, h: [von, bis], v, sonne, land, all }…]; bild(R, t) nach jedem Schritt */
async function fahrt(t, akte, { ort = 0.4, saat = 3, bib = {}, bild = () => {}, folge } = {}) {
  const c = new Kontext(48000, { mit: true }), s = scape(c), vor = c.haengend, R = new Reise({ ctx: c, ziel: s.master, zufall: rng(5) }); R._leihe(); const bank = R.leihe.bank; bank.A = new Aufnahmen(c, bibliothek(bib)); t.after(() => R.halt(0)); assert.equal(await R.bereit(), true); R.ort(ort); R.start(3); const L = new Reiseland(saat, folge), stuecke = []; let x = 0, war = null, z = 0;
  for (const a of akte) for (let i = 0; i < a.sek * 4; i++) {
    c.weiter(0.25); z += 0.25; x += (a.v || 0) * 0.25; const h = a.h[0] * (a.h[1] / a.h[0]) ** (i / (a.sek * 4)); R.takt(0.25, { sunAlt: a.sonne ?? 20, height: h, breath: a.atem ?? null, ton: a.all ? planetTone(a.all, 78) : null, sample: a.land ? (q) => L.blick(x + q * a.v) : null }); const A = R.kapelle.jetzt; if (A && !A.laeuft && !A.zu) await A.bereit; if (R.schreibt) await R.schreibt; for (const B of [A, ...R.kapelle.alt]) if (B?.laeuft && !B.zu) { clearTimeout(B.uhr); B._blick(); } if (A && A !== war) { war = A; stuecke.push({ t: z, A, id: R.kapelle.stueck?.id, lage: A.g.ge.slice(6), m: A.g.m }); } bild(R, z, L, x); if (i % 40 === 0) await warte(0);
  }
  return { c, s, R, bank, vor, stuecke, L };
}

test('Unterwegs neu geschrieben: kein Ton doppelt, keiner fehlt, und was erklang, steht am Ende auch in der Partitur', async (t) => {
  const alt = Buehne.prototype.note, log = []; Buehne.prototype.note = function (k) { const F = this.F, o = k * FELD, da = alt.call(this, k); log.push([this, F[o], F[o + 2], this.P.spuren[F[o + 4]].i, this.P.spuren[F[o + 4]].rolle, da]); return da; }; try {
    const { stuecke, R } = await fahrt(t, [{ sek: 78, h: [12, 14], v: 12, sonne: 8, land: 1 }]), { A } = stuecke[0], P = A.P, G = log.filter((q) => q[0] === A.B); assert.ok(P.uhr && R.w.length > 60, 'Das Land ist nicht angekommen'); assert.ok(G.length > 300);
    const S = [...G].sort((a, b) => (a[3] < b[3] ? -1 : a[3] > b[3] ? 1 : a[2] - b[2] || a[1] - b[1])); let doppelt = 0; for (let i = 1; i < S.length; i++) if (S[i][3] === S[i - 1][3] && S[i][2] === S[i - 1][2] && S[i][1] - S[i - 1][1] < 0.03 && S[i][4] === S[i - 1][4]) doppelt++; const Q = noten(A.g, { w: R.w, f: R.f, fest: P.weise }), soll = Q.N.filter((q) => q[0] < G.at(-1)[1] - 0.1); let selbst = 0; { const Z = soll.map((q) => [Q.spuren[q[4]].i, q[2], q[0], Q.spuren[q[4]].rolle]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2])); for (let i = 1; i < Z.length; i++) if (Z[i][0] === Z[i - 1][0] && Z[i][1] === Z[i - 1][1] && Z[i][2] - Z[i - 1][2] < 0.03 && Z[i][3] === Z[i - 1][3]) selbst++; } assert.ok(doppelt <= selbst + 1, `${doppelt} doppelte Töne, in der Partitur stehen ${selbst}`);
    let fehlt = 0; const je = new Map(); for (const [, a, m, i] of G) (je.get(`${i}|${m}`) || je.set(`${i}|${m}`, []).get(`${i}|${m}`)).push(a); for (const q of soll) { const L = je.get(`${Q.spuren[q[4]].i}|${q[2]}`) || []; if (!L.some((a) => Math.abs(a - q[0]) < 0.05)) fehlt++; } t.diagnostic(`${G.length} Töne gespielt, ${soll.length} in der Partitur; ${fehlt} anders als zuletzt geschrieben, ${doppelt} doppelt`); assert.ok(fehlt < soll.length * 0.03 && Math.abs(G.length - soll.length) < soll.length * 0.03, `${fehlt} von ${soll.length} fehlen`);
    // Die Harfe läuft durch: An keiner Naht klafft eine Lücke
    const harfe = G.filter((q) => q[4] === 'arp').map((q) => q[1]).sort((a, b) => a - b), luecken = harfe.slice(1).map((a, i) => a - harfe[i]); assert.ok(Math.max(...luecken) < 3.2 * [...luecken].sort((a, b) => a - b)[luecken.length >> 1] + 0.1, `Lücke von ${Math.max(...luecken).toFixed(2)} s`); assert.ok(G.filter((q) => !q[5]).length < G.length * 0.02, `${G.filter((q) => !q[5]).length} Töne lagen nicht bereit`);
  } finally { Buehne.prototype.note = alt; }
});

test('Land, Luft, Aufstieg, All und zurück: Jede Lage spielt ihre eigenen Stücke in der Tonart des Ortes, und das Licht wählt die Leiter', async (t) => {
  const { stuecke } = await fahrt(t, [{ sek: 40, h: [12, 14], v: 12, sonne: 20, land: 1 }, { sek: 40, h: [330, 335], v: 45, sonne: 1, land: 1 }, { sek: 40, h: [335, 40000], v: 70, sonne: 1 }, { sek: 40, h: [1800, 1800], all: 'earth' }, { sek: 30, h: [60000, 300], v: 40, sonne: -12 }, { sek: 40, h: [120, 60], v: 16, sonne: -12, land: 1 }]); assert.deepEqual(stuecke.map((q) => q.lage).filter((l, i, L) => l !== L[i - 1]), ['land', 'luft', 'auf', 'all', 'luft', 'land']); const L = stuecke.map((q) => `${q.lage} ${q.m}`); assert.equal(L[0], 'land lydisch'); assert.ok(L.includes('luft dorisch') && L.includes('land aeolisch'), L.join(', ')); const g = mod(4 + Math.floor(0.4 * 12), 12); for (const q of stuecke) if (q.lage !== 'all') assert.equal(q.A.g.g, g, `${q.lage} in ${q.A.g.g}`); for (let i = 1; i < stuecke.length; i++) assert.ok(stuecke[i].t - stuecke[i - 1].t > 8, 'zwei Stücke kurz nacheinander begonnen');
});

test('Auf der Grenze zwischen Land und Luft wechselt es nicht hin und her', async (t) => { const { stuecke } = await fahrt(t, Array.from({ length: 16 }, (_, i) => ({ sek: 6, h: i % 2 ? [205, 222] : [222, 178], v: 30, sonne: 8, land: 1 }))); assert.ok(stuecke.length <= 2, stuecke.map((q) => `${q.t} ${q.lage}`).join(', ')); });

test('Im All gibt der Himmelskörper den Grundton, auf den Hundertstel genau, und beim nächsten gleitet alles mit', async (t) => {
  const { R, stuecke, c } = await fahrt(t, [{ sek: 50, h: [1800, 1800], all: 'earth' }, { sek: 45, h: [1800, 1800], all: 'saturn' }]); assert.equal(stuecke.length, 1, 'neuer Körper, neues Stück?'); const A = R.kapelle.jetzt, soll = (k) => 69 + 12 * Math.log2(planetTone(k, 78) / 440), ab = (x) => { const d = mod(x, 12); return Math.min(d, 12 - d); }; assert.ok(ab(A.g.g + A.hoch_ - soll('saturn')) < 0.005, `${A.g.g + A.hoch_} statt ${soll('saturn')}`); const T = A.trieb; assert.ok(Number.isInteger(T.hoch) && Math.abs(T.fein) <= 0.5);
  // Was die Knoten wirklich spielen: jeder tonale Klang liegt um denselben Bruchteil neben dem gestimmten Klavier
  const F = c.schrieb.filter((q) => q.t0 > c.t - 12 && q.playbackRate); assert.ok(F.length > 6); const fein = mod(soll('saturn'), 1), B = A.B, k = B.F; for (let o = 0; o < k.length; o += FELD) if (k[o] > A.t && B.P.spuren[k[o + 4]].i !== 'trommel') assert.ok(Math.abs(mod(k[o + 2] - fein + 0.5, 1) - 0.5) < 0.002, `${k[o + 2]}`);
});

test('Anhalten, wieder anfangen, zu Ende: Nichts klingt weiter, die Werkbank geht zurück', async (t) => {
  const { c, R, bank, vor } = await fahrt(t, [{ sek: 30, h: [12, 14], v: 12, sonne: 8, land: 1 }]); R.schwelle(0.32); await warte(60); R.halt(5); assert.equal(R.an, false); R.takt(0.25, { sunAlt: 8, height: 12, sample: null }); await warte(5400); for (let i = 0; i < 80; i++) c.weiter(0.25); assert.ok(!R.kapelle.jetzt); assert.equal(c.Q.size, 0, `${c.Q.size} Klänge laufen weiter`); R.start(2); assert.equal(R.an, true); R.takt(0.3, { sunAlt: 8, height: 12, sample: null }); const A = R.kapelle.jetzt; assert.ok(A, 'fängt nicht wieder an'); await A.bereit; assert.ok(A.laeuft); R.halt(0.1); clearTimeout(R.uhr); R._ab(); await warte(1700); for (let i = 0; i < 80; i++) c.weiter(0.25); assert.equal(bank.zu, true, 'Die Werkbank bleibt offen'); assert.ok(c.haengend <= vor, `${c.haengend} Knoten bleiben, vorher ${vor}`); assert.equal(R.leihe, null);
});

test('Fällt eine Schwelle in die Ruhe zwischen zwei Stücken, beginnt fünf Sekunden lang keins; am Anfang einer Tour hält sie nichts auf', async (t) => {
  const { c, R } = await fahrt(t, [{ sek: 12, h: [12, 14], v: 12, sonne: 8, land: 1 }]), takt = () => { c.weiter(0.25); R.takt(0.25, { sunAlt: 8, height: 12, sample: null }); return !!R.kapelle.jetzt; }, takte = (sek) => { for (let i = 0; i < sek * 4; i++) if (takt()) return (i + 1) / 4; return null; }, ruhe = () => { takt(); R.kapelle.halt(0); assert.ok(!takt(), 'gleich das nächste Stück'); };
  ruhe(); const ohne = takte(9); assert.ok(ohne !== null && ohne <= 3.75, `ohne Schwelle nach ${ohne} s`); ruhe(); R.schwelle(0.32); const mit = takte(9); assert.ok(mit >= 5 && mit < 6, `mit Schwelle nach ${mit} s`); R.halt(0); R.start(2); R.schwelle(0.3); assert.ok(takte(2) <= 0.5, 'Am Anfang der Tour wartet die Musik');
});

test('Eine Werkbank für alle: Der Zweite bekommt dieselbe, der Letzte räumt auf', () => { const c = new Kontext(), a = leihe(c), b = leihe(c), d = leihe(new Kontext()); assert.equal(a.bank, b.bank); assert.notEqual(a.bank, d.bank); a.zurueck(); a.zurueck(); assert.equal(b.bank.zu, false); b.zurueck(); assert.equal(b.bank.zu, true); assert.notEqual(leihe(c).bank, a.bank); d.zurueck(); });

// ─────────────────────────────────────────────────────────────── Die Tourmusik von außen ──

const S0 = { sunAlt: 10, height: 12, breath: null, space: null, sample: () => ({ rel: 0.5, kind: 'meadow', pan: 0 }) };
/** Tourmusik, wie features/journeys/index.js sie baut; bib: Zustand der Bibliothek */
async function tour(t, bib) { const c = new Kontext(48000, { mit: true }), s = scape(c), L = leihe(c); L.bank.A = new Aufnahmen(c, bibliothek(bib)); const M = new JourneyMusic(c, s.master, rng(3), await loadBank(48000)); t.after(() => { M.stop(0.1); L.zurueck(); }); return { c, s, M, L }; }

test('Mit Aufnahmen spielt das Orchester, ohne der gerechnete Rückfall, und beim nächsten Mal wird wieder gefragt', async (t) => {
  { const { c, M } = await tour(t, {}); M.setPlace(0.2); M.start(7); M.start(7); await M.waits; assert.ok(M.reise.an && !M.synth, 'kein Orchester'); for (let i = 0; i < 40; i++) { c.weiter(0.25); M.update(0.25, S0); } await M.reise.kapelle.jetzt.bereit; M.gong(0.22); assert.ok(c.schrieb.every((q) => q.art === 'puffer'), 'ein Schwinger im Orchester'); M.stop(5); assert.equal(M.on, false); M.update(0.25, S0); }
  { const { c, M, L } = await tour(t, { ohne: true }); M.setPlace(0.2); M.start(7); await M.waits; assert.ok(M.synth?.on && !M.reise.an, 'kein Rückfall'); assert.ok(!M.reise.leihe, 'Der Rückfall spielt, und die Werkbank bleibt trotzdem geliehen'); const n = c.schrieb.length; for (let i = 0; i < 80; i++) { c.weiter(0.25); M.update(0.25, S0); } assert.ok(c.schrieb.length > n, 'Der Rückfall bleibt stumm'); M.gong(0.3); M.stop(2.5); assert.equal(M.synth.on, false); L.bank.A = new Aufnahmen(c, bibliothek()); M.start(7); await M.waits; assert.ok(M.reise.an && !M.synth.on, 'fragt nicht noch einmal'); }
});

test('Aus und an im Laden, Wechsel des Ortes, angehaltener Ton: nichts wirft, nichts spielt ungefragt', async (t) => {
  const { c, M } = await tour(t, { ms: 30 }), wind = []; t.after(bus.on('tour:musik', (q) => wind.push([q.an, q.zeit]))); M.gong(0.3); M.update(0.1, S0); M.start(7); M.stop(2.5); assert.deepEqual(wind, [[true, 7], [false, 2.5]], 'Der Fahrtwind erfährt nicht, ob Musik spielt'); await M.waits; assert.ok(!M.reise.an, 'spielt, obwohl abgeschaltet'); M.start(7); await M.waits; assert.ok(M.reise.an); M.setPlace(0.9); M.setVolume(0.5); c.state = 'suspended'; for (let i = 0; i < 20; i++) M.update(0.25, { ...S0, sample: i % 2 ? () => null : null, height: NaN, sunAlt: undefined }); c.state = 'running'; for (let i = 0; i < 20; i++) { c.weiter(0.25); M.update(0.25, { ...S0, breath: (i % 10) / 10 }); } assert.ok(M.air, 'keine Atemhilfe'); M.update(0.25, S0); assert.equal(M.air, null, 'Der Hauch bleibt');
});

test('In der Welt von GENESIS schweigt deren Musik, solange eine Tour ihre eigene mitbringt', async (t) => {
  const c = new Kontext(), s = scape(c), S = new OwnSound(s, { seed: 5, land: { amp: 300 }, klang: { skala: [0, 2, 4, 7, 9], puls: 60, patches: [] } }, { sprache: () => 'de' }); t.after(() => S.stop()); S.bank.A = new Aufnahmen(c, bibliothek()); S.darfDichten = () => false; while (!S.da) await warte(5); const app = { player: { pos: { x: 0, y: 1, z: 4 }, heading: 0, agl: 0 }, world: { ground: () => 0, own: { dunkel: 0, orte: { wo: () => null } } }, genesis: { spiel: { s: { wach: {} }, R: new Map(), stimme: {} } } }; S.pause = 0; const lauf = (n) => { for (let i = 0; i < n; i++) { c.weiter(0.25); S.update(0.25, app); } }; lauf(4); assert.ok(S.spielt, 'spielt nicht'); app.guide = { active: true, musicOn: true }; lauf(400); assert.equal(S.spielt, null, 'zwei Musiken zugleich'); app.guide.musicOn = false; lauf(120); assert.ok(S.spielt, 'Ohne Tourmusik darf die Welt spielen');
});

test('Schwelle und Ankunft: eigene Gesten, die das Spiel nicht mit den Zeichen der Welt verwechselt', () => {
  assert.deepEqual(zeichenVon('reise'), ['schwelle', 'ankunft']); for (const a of zeichenVon('reise')) { assert.ok(!zeichenVon().includes(a)); for (let g = 0; g < 12; g++) { const P = geste({ art: a, grund: g, farbe: 'dunkel' }); assert.ok(P.N.length > 12 && P.dauer > 4); const pcs = new Set(P.N.filter((q) => P.spuren[q[4]].i !== 'trommel').map((q) => mod(q[2] - g, 12))); if (a === 'schwelle') assert.deepEqual([...pcs].sort((x, y) => x - y), [0, 7], 'Die Schwelle hat eine Terz'); else assert.ok(pcs.has(3) && !pcs.has(4), 'Die Ankunft steht im falschen Geschlecht'); } }
});
