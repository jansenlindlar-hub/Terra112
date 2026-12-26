// Der Vorrat der Unterwelt (features/genesis/unten/vorrat.js): Auf der Grafikkarte liegt nur, was vorkommt, und nichts verrutscht, wenn der Stapel wächst oder ein Platz den Besitzer wechselt.
//   node --test tools/test/vorrat.test.mjs
// Eine Grafikkarte aus Papier: Jede Lage merkt sich, welches Bild auf ihr liegt. Dass WebKit und Chrome beim Umtragen Bit für Bit dasselbe tun, ist im Browser geprüft (docs/messung.md).

import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// ── Papier statt Grafikkarte, Dateien statt Netz
const geholt = []; let fehlt = false;
globalThis.fetch = async (u) => { const p = fileURLToPath(u instanceof URL ? u : new URL(u)); geholt.push(p.split('/').pop()); if (fehlt) return new Response('', { status: 404 }); return new Response(await readFile(p)); };
globalThis.createImageBitmap = async (b) => ({ width: 3072, height: 3072, nr: geholt.length, close() {} });
globalThis.document = { createElement: () => { const c = { getContext: () => ({ clearRect() {}, drawImage(m, x, y) { this.was = [m.nr, x, y]; }, getImageData(_a, _b, k) { return { data: new Uint8Array(k * k * 4).fill((this.was[0] * 31 + this.was[1] + this.was[2] * 7) & 255) }; } }) }; return c; } };
class Karte {
  constructor() { this.T = new Map(); this.p = new Map(); this.lebt = new Set(); const G = this; let gebunden = null, lese = null; this.gl = new Proxy({ texSubImage3D: (_t, _l, _x, _y, z, _w, _h, _d, _f, _b, d) => { gebunden.lagen[z] = d[0] + d.length; }, copyTexSubImage3D: (_t, _l, _x, _y, z) => { gebunden.lagen[z] = lese; }, framebufferTextureLayer: (_a, _b, t, _l, z) => { lese = t.lagen[z]; }, generateMipmap: () => { gebunden.stufen = gebunden.lagen.slice(); }, createFramebuffer: () => ({}), getParameter: () => null }, { get: (o, k) => o[k] ?? (/^[A-Z_0-9]+$/.test(String(k)) ? String(k) : () => {}) });
    this.renderer = { getContext: () => G.gl, capabilities: { getMaxAnisotropy: () => 16 }, properties: { get: (t) => G.p.get(t) }, state: { bindTexture: (_z, t) => { gebunden = t; }, unbindTexture() {}, pixelStorei() {} }, initTexture(t) { const q = { lagen: [], mb: (t.image.width * t.image.height * t.image.depth * 4 * 4) / 3 / 1048576 }; G.p.set(t, { __webglTexture: q }); G.lebt.add(q); t.addEventListener('dispose', () => G.lebt.delete(q)); } }; }
  get mb() { let s = 0; for (const q of this.lebt) s += q.mb; return s; }
}
const bild = (K, u, p) => K.p.get(u.value).__webglTexture.stufen[p], warte = (ms) => new Promise((r) => setTimeout(r, ms));
const { ALLES, KALK, LAGE, NLAGEN, NMOEBEL, vorrat, vorratAn, vorratAus, vorratDa, vorratWeg } = await import('../../app/src/features/genesis/unten/vorrat.js');
after(() => vorratWeg(0));
const frisch = async (stufe, was) => { vorratWeg(0); await warte(5); const K = new Karte(), V = await vorrat(K.renderer, stufe, was); return [K, V]; };

test('In der Höhle im Kalk liegen nur Wand, Decke und Boden bereit, kein Möbel wird auch nur geholt', async () => {
  geholt.length = 0; const [K, V] = await frisch('medium', KALK); assert.equal(V.stein.plaetze, 3); assert.equal(V.moebel.plaetze, 0); assert.ok(!geholt.some((f) => f.startsWith('moebel')), geholt.join()); for (const i of KALK.lagen) assert.ok(V.stein.platz.value[i] >= 0); assert.equal(V.stein.platz.value[LAGE.tapete], -1); assert.ok(K.mb < 20, `${K.mb} MB`);
});

test('Kommt etwas Neues vor, wächst der Stapel; was schon darin lag, bleibt an seinem Platz und unverändert', async () => {
  const [K, V] = await frisch('medium', KALK), S = V.stein, vorher = S.wer.map((i, p) => [i, p, bild(K, S.farbe, p), bild(K, S.form, p)]); const alt = S.farbe.value; await Promise.all([V.brauche([LAGE.rost, LAGE.holz, 28, 99, -3]), V.brauche(new Set([LAGE.rost, LAGE.bretter]))]);
  assert.equal(S.belegt, 6); assert.notEqual(S.farbe.value, alt); assert.equal(K.lebt.size, 2, 'die alten Stapel sind frei'); for (const [i, p, a, b] of vorher) { assert.equal(S.platz.value[i], p); assert.equal(bild(K, S.farbe, p), a); assert.equal(bild(K, S.form, p), b); }
  const P = [...S.platz.value].filter((p) => p >= 0); assert.equal(new Set(P).size, 6); const n = geholt.length; await V.brauche([LAGE.rost, LAGE.fels]); assert.equal(geholt.length, n, 'nichts wird zweimal geholt');
});

test('Möbel: nur die Bilder der gemieteten; ein frei gewordener Platz wird wieder vergeben, ein vermieteter nie', async () => {
  const [K, V] = await frisch('medium', ALLES), S = V.moebel, nr = (n) => V.modelle[n].bilder[0]; assert.equal(V.stein.plaetze, NLAGEN); assert.equal(S.plaetze, 0); assert.deepEqual(V.modelle.verhuellte.bilder, [], 'Statuen sind gerechnet'); await V.miete(['stuhl', 'regal', 'verhuellte']); assert.equal(S.plaetze, 2); const regal = S.platz.value[nr('regal')], bildR = bild(K, S.farbe, regal);
  await V.miete(['stuhl']); V.gib(['stuhl', 'regal', 'verhuellte']); V.miete(['regal']); await V.miete(['sofa']); assert.equal(S.plaetze, 3, 'der Stuhl steht noch in einem zweiten Haus'); V.gib(['stuhl']); await V.miete(['tisch']); assert.equal(S.plaetze, 3); assert.equal(S.platz.value[nr('stuhl')], -1); assert.equal(S.platz.value[nr('regal')], regal); assert.equal(bild(K, S.farbe, regal), bildR);
  await V.miete(Object.keys(V.modelle)); assert.equal(S.plaetze, NMOEBEL); assert.equal(new Set(S.platz.value).size, NMOEBEL);
});

test('Selbst wenn alles auf einmal vorkommt, bleibt der Vorrat auf dem Telefon unter 125 MB', async () => {
  const [K, V] = await frisch('medium', ALLES); await V.miete(Object.keys(V.modelle)); assert.ok(K.mb < 125, `${K.mb.toFixed(1)} MB`); assert.ok(K.mb > 100);
});

test('Hört der Letzte auf zu bauen, ist der Speicher gleich darauf frei – vorher nicht', async () => {
  const [K] = await frisch('medium', KALK); vorratAn(); vorratWeg(0); await warte(20); assert.ok(vorratDa()); vorratAn(); vorratAus(); await warte(700); assert.ok(vorratDa(), 'beim Wechsel der Schicht bleibt er'); vorratAus(); await warte(700); assert.equal(vorratDa(), null); assert.equal(K.lebt.size, 0);
});

test('Fehlt eine Datei, fehlt nur diese Oberfläche; fehlt alles, gibt es einfarbige Stapel statt eines Fehlers', async () => {
  const [, V] = await frisch('medium', KALK); fehlt = true; await V.brauche([LAGE.eisen]); assert.equal(V.stein.platz.value[LAGE.eisen], -1); assert.ok(V.stein.platz.value[LAGE.fels] >= 0); const n = geholt.length; await V.brauche([LAGE.eisen]); assert.equal(geholt.length, n, 'es wird nicht endlos gesucht');
  const [K, W] = await frisch('medium', KALK); fehlt = false; assert.equal(K.lebt.size, 0); assert.ok([...W.stein.platz.value].every((p) => p <= 0)); vorratWeg(0); await warte(5);
});
