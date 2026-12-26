// Prüft den Auftakt: dass Bild (features/genesis/auftakt.js) und Musik (assets/library/auftakt/zeiten.json) dieselben Augenblicke meinen, dass das Bild
// der Uhr der Musik folgt, auch wenn Bilder fehlen, und dass die Dateien da sind, die das Verzeichnis nennt. Wann die Töne wirklich einsetzen, misst
// tools/auftakt/pruefe.py an den MP3.
//
// Aufruf: node --test tools/test/auftakt.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { Auftakt } from '../../app/src/features/genesis/auftakt.js';
import { ZEITEN } from '../auftakt/auftakt.mjs';

const ORT = new URL('../../app/assets/library/auftakt/', import.meta.url), Z = JSON.parse(readFileSync(new URL('zeiten.json', ORT), 'utf8'));

test('Die Zeiten in der App sind die, nach denen die Musik geschrieben ist', () => {
  for (const k of ['a', 'b', 'kurz']) assert.deepEqual(Z[k], ZEITEN[k], k); assert.ok(Z.b.steine.every((s, i, L) => !i || s[0] > L[i - 1][0]) && Z.b.steine[0][0] === Z.b.bau && Z.b.steine.at(-1)[0] === Z.b.schlussstein && Z.b.schlussstein < Z.b.durch && Z.b.durch < Z.b.landung);
  for (const e of JSON.parse(readFileSync(new URL('manifest.json', ORT), 'utf8')).items) for (const f of Object.values(e.files)) assert.equal(statSync(new URL(f.path, ORT)).size, f.bytes, f.path); for (const [k, ende] of [['a', Z.a.schleife[1]], ['b', Z.b.schleife[1]], ['kurz', Z.kurz.ende]]) assert.ok(JSON.parse(readFileSync(new URL('manifest.json', ORT), 'utf8')).items.find((e) => e.id === `auftakt-${k}`).meta.dauer >= ende, `${k} ist kürzer als seine Schleife`);
});

test('Jeder Stein rückt genau auf seinem Schlag an seinen Platz, und bis zum Durchflug steht das Tor', () => {
  const A = Object.create(Auftakt.prototype); A.X = { A: { zeiten: Z } }; A.Z = { bau: Z.b.bau, durch: Z.b.durch, landung: Z.b.landung }; const S = Z.b.steine, n = S.length, fl = 0.13; let war = 0;
  S.forEach(([t], i) => { const u = A._bau(t) * (1 + fl); assert.ok(Math.abs(u - fl - i / n) < 1e-6, `Stein ${i}: ${u}`); assert.ok(u > war); war = u; }); for (let t = 0, v = -1; t < Z.b.landung; t += 1 / 60) { const u = A._bau(t); assert.ok(u >= v - 1e-9, `Bei ${t.toFixed(2)} s verschwindet ein Stein`); v = u; } assert.equal(A._bau(Z.b.schlussstein + 0.2), 1); assert.ok(Z.b.schlussstein + 0.2 < Z.b.durch);
});

test('Das Bild folgt der Uhr der Musik auf ein paar Millisekunden, auch bei 20 Bildern je Sekunde und nach einem Ruckler', (t) => {
  // Nur die Zeile, mit der drive() seine Zeit nachstellt: Alles andere in drive() braucht die ganze App
  const zeile = /if \(this\.phase === 'fliegt'\) \{ this\.t \+= dt; if \(A\?\.b0 !== undefined.*?\} \}/.exec(Auftakt.prototype.drive.toString())?.[0]; assert.ok(zeile, 'Die Zeile, die dem Ton folgt, sieht anders aus: Diese Prüfung anpassen'); const folge = new Function('dt', 'A', zeile); let schlimm = 0;
  for (const fps of [60, 30, 20]) { const c = { currentTime: 100, state: 'running' }, A = { ctx: c, b0: 100.02 }, S = { phase: 'fliegt', t: 0 }; let r = 1; for (let z = 0; z < 32; ) { r = (r * 16807) % 2147483647; const dt = (1 / fps) * (0.7 + (0.6 * r) / 2147483647) + (Math.abs(z - 12) < 0.5 / fps ? 0.4 : 0); z += dt; c.currentTime += dt; folge.call(S, Math.min(dt, 0.1), A); const d = Math.abs(S.t - (c.currentTime - A.b0)); if (z > 6 && (z < 12 || z > 16)) schlimm = Math.max(schlimm, d); } }
  assert.ok(schlimm < 0.012, `${(schlimm * 1000).toFixed(1)} ms`); t.diagnostic(`Bild höchstens ${(schlimm * 1000).toFixed(1)} ms neben der Uhr der Musik`);
});
