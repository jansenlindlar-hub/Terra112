// Der kurze Start: rund eine halbe Minute, jedes Mal mit demselben Ergebnis.   node tools/kern/kurz.mjs [bibliothek.txt]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Kern } from '../../app/src/kern/kern.js';
import { Genesis, URMETHODE } from '../../app/src/kern/genesis.js';
import { Bibliothek } from '../../app/src/kern/bibliothek.js';
import { ohne } from '../../app/src/kern/pruefung.js';
import { benutzt, lesbar } from '../../app/src/kern/sprache.js';
import { rechne as beispiel } from './beispiel.mjs';
import { KREUZ_ENTWICKLUNG, LERN, NEU_ENTWICKLUNG, folge } from './aufgaben.mjs';
import { besteht, pruefe } from './pruefer.mjs';
import { aufzug, wunschprobe } from './versuch_werkstatt.mjs';
import { neustart } from './versuch_gedaechtnis.mjs';

const strich = (t) => console.log(`\n── ${t} ${'─'.repeat(Math.max(0, 76 - t.length))}\n`), z = (x) => Math.round(x).toLocaleString('de-DE'), t0 = performance.now(), B = 4e6;
strich('1  Ein Lernschritt zum Nachrechnen'); beispiel();

strich('2  Ein kleiner Lernlauf von vorn'); const K = new Kern({ budget: B, saat: 1 }), fremd = [...folge(LERN, 28, 7010, {}), ...folge(KREUZ_ENTWICKLUNG, 28, 7011, {}), ...folge(NEU_ENTWICKLUNG, 14, 7012, {})].map((q) => ({ a: q.aufgabe, pruef: q.verborgen })), T = [...folge(LERN, 24, 8010, {}), ...folge(KREUZ_ENTWICKLUNG, 24, 8011, {}), ...folge(NEU_ENTWICKLUNG, 12, 8012, {})]; K.G.fremde = fremd; const v = pruefe(K.G, T); for (const q of folge(LERN, 200, 1001, {})) K.lerne(q.aufgabe, q.id); K.merke(); const n = pruefe(K.G, T);
console.log(`200 Aufgaben gelernt. An ${T.length} anderen: vorher ${v.richtig} richtig, ${z(v.ms)} ms · nachher ${n.richtig} richtig, ${z(n.ms)} ms`); const wach = [...K.G.W.values()].filter((w) => !w.ruht).sort((a, b) => (b.lohnt || 0) - (a.lohnt || 0)); console.log(`${K.G.W.size} Werkzeuge gebaut, ${wach.length} haben sich an fremden Aufgaben gelohnt:`); for (const w of wach.slice(0, 6)) console.log(`   ${w.name.padEnd(10)} ${lesbar(w.rumpf, K.G.W)}`);

strich('3  Neustart: ein neuer Prozess bekommt nur die Datei'); const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'genesis-kurz-')), x = neustart(K, T, { budget: B, ordner }); console.log(`Prozess ${x.pid} (vorher ${x.eigenePid}), bereit nach ${z(x.startMs)} ms, ${x.richtig} von ${x.n} richtig, Zustand ${x.gleicheKennung ? 'Zeichen für Zeichen gleich' : 'VERSCHIEDEN'}.`); const a = x.antworten.find((q) => q.richtig && q.gewaehlt.length); if (a) console.log(`Ein Abruf:  Anfrage ${a.anfrage}\n            gewählt ${a.gewaehlt.map((g) => `${g.name} ${g.id}`).join(', ')}\n            Lösung  ${a.lesbar}   nach ${z(a.schritte)} Schritten\n            Folge   ${a.folge}`); fs.rmSync(ordner, { recursive: true, force: true });

strich('4  Dasselbe Gedächtnis, ein Werkzeug fehlt'); { const w = wach[0], O = ohne(K.G, w.id), L = T.map((q) => { const k = K.G.kopie().loese(q.aufgabe, { budget: B }); return { q, k, gut: !!k.ausdruck && besteht(k.ausdruck, q.aufgabe.typen, q.verborgen, K.G.W) }; }).filter((y) => y.gut && benutzt(y.k.ausdruck).has(w.id)); let s1 = 0, s2 = 0, g = 0; for (const { q, k } of L) { const o = O.kopie().loese(q.aufgabe, { budget: B }), gut = !!o.ausdruck && besteht(o.ausdruck, q.aufgabe.typen, q.verborgen, O.W); s1 += k.schritte; s2 += gut ? o.schritte : B; g += gut ? 1 : 0; } console.log(`${w.name} = ${lesbar(w.rumpf, K.G.W)}\nGebraucht in ${L.length} fremden Aufgaben. Mit: ${L.length} gelöst, ${z(s1)} Schritte. Ohne: ${g} gelöst, ${z(s2)} Schritte.`); }

strich('5  Wasserheber und Lastenaufzug'); { const W = new Kern({}), p = wunschprobe(W), m = aufzug(W), o = aufzug(new Kern({}), { ohne: true }); console.log(`Der Heber bricht unter Last (${p.unterLast.teil}). Einzeln geprüft hält noch: ${p.unterLast.teile.filter((q) => q.haeltBis > 0).at(-1).plan.map((q) => q.join(' ')).join(' + ')}.\nRegel aus der Messreihe: Halt = ${p.regeln[0].lesbar}\nAufzug mit Bibliothek: ${m.pruefungen} Prüfungen. Ohne: ${z(o.pruefungen)}.\n\n${m.stamm.join('\n')}`); }

const datei = process.argv[2] || fileURLToPath(new URL('../../bibliothek/genesis-bibliothek.txt', import.meta.url)); if (fs.existsSync(datei)) { strich('6  Die mitgelieferte Bibliothek'); const b = new Bibliothek(); b.spiele(fs.readFileSync(datei, 'utf8')); const Zb = b.zahlen(), me = b.hole('methode:gelernt'), N = Kern.aus(b, { budget: B, ...(me ? { methode: { ...me.weg, gesetze: me.zusatz.gesetze } } : {}) }), y = pruefe(N.G, T); console.log(`${Zb.eintraege} Einträge, ${Zb.kaputt} beschädigt. An denselben ${T.length} Aufgaben ${y.richtig} richtig, ${z(y.ms)} ms.`); }
console.log(`\nFertig nach ${z((performance.now() - t0) / 1000)} Sekunden.`); void Genesis; void URMETHODE;
