// Hier entwickelt sich GENESIS weiter, in einem eigenen Faden und in kleinen Schritten. Kein Netz, kein Speicher: Der Stand geht als reines JSON an die Seite, die ihn sichert.
import { alsPython } from '../../../../kern/sechs/ausdruck.js';
import { Erfahrung } from '../../../../kern/sechs/erfahrung.js';
import { Generation, merke, neueLinie } from '../../../../kern/sechs/entwicklung.js';
import { KLASSEN, neuesGeraet } from '../../../../kern/sechs/geraete6.js';
import { fassung, lebe, note } from '../../../../kern/sechs/leben6.js';
import { vollText } from '../../../../kern/sechs/programm.js';
for (const n of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts', 'indexedDB', 'caches', 'WebTransport', 'BroadcastChannel', 'Worker', 'SharedWorker']) try { Object.defineProperty(self, n, { value: undefined, configurable: false }); } catch { /* gibt es hier nicht */ }
let P = null, S = null, gen = null, latte = null, X = null, xd = null, R = null; const MESSEN = 24, JEDE = 25, MIND = 40;
const erfahrung = (d) => { if (xd !== d) { X = new Erfahrung({ modus: 'D', daten: d }); xd = d; } return X; }, meine = () => fassung(P.fassung, S.d, { X: erfahrung(S.d) });
/** Ein neues Gerät aus eigener Neugier: ein ganzes Leben, danach wandert das Erlebte ins Gedächtnis */
function erkunde() { const G = neuesGeraet(S.saat * 100003 + S.gesehen + 1), x = lebe(meine(), G.W, G.Q, { saat: S.gesehen + 1 }), n = note(x.P); merke(S, x.log, G.name); (S.zuletzt ||= []).push(Math.round(n.r)); if (S.zuletzt.length > 40) S.zuletzt.shift(); x.lerner.ende?.(); return { art: 'erkundet', was: G.name, r: Math.round(n.r) }; }
/** Die Messlatte: 24 feste Geräte. Sie dient nur der Anzeige und geht in keine Entscheidung ein */
function miss() { latte ||= { i: 0, r: 0, f: 0, e: 0, g: S.g }; const G = neuesGeraet(900001 + latte.i), x = lebe(meine(), G.W, G.Q, { saat: 7 }), n = note(x.P); latte.r += n.r; latte.f += n.f; latte.e += n.ende; latte.i++; x.lerner.ende?.(); if (latte.i < MESSEN) return { art: 'misst', i: latte.i, von: MESSEN }; const z = (v) => Math.round((10 * v) / MESSEN) / 10; S.kurve.push({ g: latte.g, r: z(latte.r), f: z(latte.f), e: z(latte.e), t: Date.now() }); S.gemessen = latte.g; latte = null; return { art: 'gemessen', ...S.kurve.at(-1) }; }
function schritt() {
  if (S.gemessen === undefined || latte || (S.g - S.gemessen >= JEDE && !gen)) return miss(); if (S.erinnerungen.length < MIND) return erkunde(); if (!gen) { if ((S.gesehenBei ?? -1) < S.g) { S.gesehenBei = S.g; return erkunde(); } gen = new Generation(S); }
  const f = gen.schritt().fertig; if (!f) return { art: gen.phase, i: gen.i, von: S.probe?.L.length || 0 }; gen = null; return { ...f, fertig: true };
}
const lage = () => { const d = S.d; return { g: S.g, ab: S.ab, gesehen: S.gesehen, gedaechtnis: S.erinnerungen.length, kurve: S.kurve.map((k) => ({ g: +k.g || 0, r: +k.r || 0, f: +k.f || 0, e: +k.e || 0 })), buch: S.buch.slice(-12), zahl: S.zahl, verworfen: S.abgelehnt.length, bausteine: d.bausteine.length, wach: d.bausteine.filter((b) => !b.ruht).length, eigene: d.eigene.length, arbeit: Math.round(S.kosten.forschung + S.kosten.gegenprobe), zuletzt: S.zuletzt || [] }; };
const zeileText = (e, v, c, d) => { try { return alsPython(JSON.parse(e), { v, s: v, w: 'y', t: 't', a: 'taste', c, d, '[]': '[]' }); } catch { return '?'; } };
const tun = {
  start: ({ paket, stand, saat }) => { P = paket; S = stand || neueLinie(P.erbe.d, { saat, ab: P.erbe.g, name: 'TERRA' }); gen = null; latte = null; xd = null; return lage(); },
  tick: ({ ms = 200 }) => { const t0 = performance.now(), L = []; let a; do { a = schritt(); if (a.fertig || a.art === 'erkundet' || a.art === 'gemessen') L.push(a); } while (performance.now() - t0 < ms); return { jetzt: a, neu: L, ms: performance.now() - t0, g: S.g, lage: L.length ? lage() : null }; },
  lage, stand: () => S,
  koennen: () => ({ bausteine: S.d.bausteine.slice().sort((a, b) => b.n[0] + b.n[1] - a.n[0] - a.n[1]).slice(0, 24).map((b) => ({ id: b.id, ruht: !!b.ruht, geholfen: Math.round(10 * (b.n[0] + b.n[1])) / 10, seit: b.woher?.g || 0, was: String(b.woher?.was || '').replace(/\.\d+$/, ''), art: b.typ.map((t) => (t === 'l' ? 'Liste' : 'Zahl')), rollen: b.zeilen.map(([s, r, e, c, d]) => ({ rolle: r, text: `${b.typ[s] === 'l' ? 'liste' : 'zahl'}${b.typ.length > 1 ? s + 1 : ''} = ${zeileText(e, `${b.typ[s] === 'l' ? 'liste' : 'zahl'}${b.typ.length > 1 ? s + 1 : ''}`, c, d)}` })) })), eigene: S.d.eigene.length }),
  // ── Rätselgerät: Sie lebt damit, danach drückt der Mensch die Tasten, und sie sagt jedes Zeichen voraus
  geraet: ({ saat }) => { R?.x.lerner.ende?.(); const G = neuesGeraet(saat), x = lebe(meine(), G.W, G.Q, { saat: 1 + (saat % 997) }), z = new Int32Array(G.W.n); G.W.neu(z); R = { G, x, z, F: [] }; const l = x.lerner, b = l.PS?.[0]; let python = ''; if (b) try { python = vollText(b.P, l.sw, 'geraet'); } catch { python = ''; } const st = x.P.map((p) => Math.round((100 * [...p[0]].filter((c) => c === 'r').length) / p[0].length)); return { k: G.W.k, q: G.W.q, stand: st, ms: Math.round(x.ms), python, name: KLASSEN[G.P.klasse], plan: G.P, laenge: x.log.A.length, neustarts: x.log.F.reduce((a, c) => a + c, 0) }; },
  druck: ({ a }) => { const { x, G } = R; R.F.push(a); const y = x.lerner.antworte(R.F), o = G.W.tue(R.z, a); return { sagt: y.o >= 0 ? y.o : y.b ?? -1, sicher: y.p || 0, offen: y.o < 0, zeigt: o, n: R.F.length }; },
  neu: () => { R.F = []; R.G.W.neu(R.z); return true; },
};
onmessage = ({ data: d }) => { try { postMessage({ nr: d.nr, aus: JSON.parse(JSON.stringify(tun[d.art](d) ?? null)) }); } catch (e) { postMessage({ nr: d.nr, fehler: String(e?.message || e) }); } };
postMessage({ bereit: true });
