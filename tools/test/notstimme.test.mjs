// Prüft die Notstimme (src/stimme/stimme.js: _murmeln). Sie kommt nur, wenn weder die eigenen Stimmen noch die des Geräts zu haben sind:
// ein einziger Klangerzeuger je Satz, der von selbst endet, sich abbrechen lässt und nichts zurücklässt.
//
// Aufruf: node --test tools/test/notstimme.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Stimme } from '../../app/src/stimme/stimme.js';
import { Kontext, scape, warte } from './tonknoten.mjs';

const WO = { wo: () => [2, 1.6, 3], v: 1, hall: 0.3 };
/** Ein Gerät ohne eigene Stimmen und ohne Sprachausgabe; die Uhr des Kontexts läuft mit der echten */
function stumm(t) { const c = new Kontext(48000, { mit: true }), s = { ...scape(c), kopf: [0, 1.6, 0] }, S = new Stimme({ scape: s }); S.art = 'geraet'; let war = performance.now(); const uhr = setInterval(() => { const z = performance.now(); c.weiter((z - war) / 1000); war = z; }, 20); t.after(() => clearInterval(uhr)); return { c, s, S }; }

test('Ein Satz ist ein Klang, dauert so lange wie angesagt, und danach ist alles weg', async (t) => {
  const { c, S } = stumm(t), vor = c.haengend; for (const [satz, lang] of [['Wo ist das Wasser geblieben?', 'de'], ['The well has been dry for two days.', 'en'], ['Oh', 'de'], ['', 'de']]) { const n = c.schrieb.length; let an = 0; const t0 = performance.now(), D = await S.sprich(satz, S.profil({ a: 7, g: 1, s: 0 }, lang), { ...WO, anfang: (d) => { an = d; } }), sek = (performance.now() - t0) / 1000; assert.equal(an, D); assert.ok(D > 0 && D <= 9 && Math.abs(sek - D) < 0.4, `${satz}: ${D} s angesagt, ${sek} s gebraucht`); assert.equal(c.schrieb.length - n, 1, 'mehr als ein Klangerzeuger'); assert.equal(S.redet, false); }
  await warte(2900); assert.equal(c.Q.size, 0); assert.ok(c.haengend <= vor, `${c.haengend} Knoten bleiben, vorher ${vor}`);
});

test('Eine Frage geht am Ende hinauf, eine Aussage hinab, und ein Mann murmelt tiefer', async (t) => {
  const { c, S } = stumm(t), hz = async (satz, g, lang = 'de') => { await S.sprich(satz, S.profil({ a: 7, g, s: 0 }, lang), WO); const P = c.schrieb.at(-1).frequency.plan.map((q) => q[1]); return { anfang: P[1], ende: P.at(-1), mitte: P[P.length >> 1] }; }, f = await hz('Hast du das Tor gesehen?', 1), a = await hz('Ich habe das Tor gesehen.', 1), w = await hz('Ich habe das Tor gesehen.', 0), e = await hz('I have seen the old gate.', 1, 'en'); assert.ok(f.ende > f.mitte * 1.05, `${f.mitte} → ${f.ende}`); assert.ok(a.ende < a.mitte, `${a.mitte} → ${a.ende}`); assert.ok(w.mitte > a.mitte * 1.5 && e.mitte < 150, `${w.mitte}, ${a.mitte}, ${e.mitte}`); assert.ok([f, a, w].every((q) => q.anfang > 60 && q.anfang < 330));
});

test('Mittendrin abgebrochen, verstummt sie gleich', async (t) => { const { c, S } = stumm(t), p = S.sprich('Das ist ein sehr langer Satz, der eigentlich noch eine ganze Weile weitergehen würde, wenn man ihn nur ließe.', S.profil({ a: 3, g: 0, s: 0 }, 'de'), { ...WO, wer: 'x' }); await warte(250); assert.equal(c.Q.size, 1); S.halt('x'); await p; await warte(500); assert.equal(c.Q.size, 0, 'murmelt weiter'); assert.equal(S.redet, false); });
