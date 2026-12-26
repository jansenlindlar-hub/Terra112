// Die Messlatte: Was kann GENESIS, in Zahlen, die jeder nachrechnen kann.
//
//   node tools/messen/messlatte.mjs            rund vier Minuten; schreibt docs/messlatte.md
//   node tools/messen/messlatte.mjs --kurz     ein Zehntel der Proben, schreibt nichts
//
// Vier Fragen: Versteht es, was man sagt? Fällt ihm immer wieder Neues ein? Bringt das Lernen etwas, gemessen gegen dieselbe Suche ohne
// Lernen in derselben Zeit? Und ist jedes Rätsel und jede Aufgabe lösbar? Alle Startzahlen stehen hier; wer sie ändert, bekommt eine neue Probe.

import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Erfahrung } from '../../app/src/features/genesis/schoepfung/erfahrung.js';
import { START } from '../../app/src/features/genesis/schoepfung/erfahrung_start.js';
import { Netz, aufgabe } from '../../app/src/features/genesis/schoepfung/netz.js';
import { Suche, aehnlich, bauart, erfinde } from '../../app/src/features/genesis/schoepfung/erfinder.js';
import { PLAENE, entwirfOrt } from '../../app/src/features/genesis/schoepfung/vorhaben.js';
import { REZEPTE } from '../../app/src/features/genesis/schoepfung/wissen.js';
import { THEMEN } from '../../app/src/features/genesis/schoepfung/themen.js';
import { name } from '../../app/src/features/genesis/schoepfung/gedanke.js';
import { TRAG, GREIF } from '../../app/src/features/genesis/schoepfung/tragen.js';
import { RAETSEL } from '../../app/src/features/genesis/raetsel.js';
import { zufall } from '../../app/src/features/genesis/bauhuette/werkzeug.js';

const KURZ = process.argv.includes('--kurz'), N = (n) => (KURZ ? Math.ceil(n / 10) : n), W = fileURLToPath(new URL('../../', import.meta.url)), de = (v, k = 1) => v.toFixed(k).replace('.', ','), P = (v, k = 0) => `${de(v * 100, k)} %`, Z = [], sag = (...x) => { Z.push(x.join(' ')); console.log(...x); };
const lauf = (datei) => { const r = spawnSync(process.execPath, ['--test', `${W}tools/test/${datei}.test.mjs`], { encoding: 'utf8', maxBuffer: 1 << 26 }), z = (k) => Number(new RegExp(`^# ${k} (\\d+)`, 'm').exec(r.stdout)?.[1] || 0); return { gut: z('pass'), schlecht: z('fail'), text: r.stdout }; };
/** 95-%-Bereich für das Mittel der Paare, aus 4000 Ziehungen mit Zurücklegen */
const bereich = (D, saat = 5) => { const r = zufall(saat), M = Array.from({ length: 4000 }, () => { let s = 0; for (let i = 0; i < D.length; i++) s += D[Math.floor(r() * D.length)]; return s / D.length; }).sort((a, b) => a - b); return [M[100], M[3899]]; };

sag('# Messlatte\n'); sag(`Gemessen mit Node ${process.versions.node} auf ${cpus().length} Kernen. Nachrechnen: \`node tools/messen/messlatte.mjs\`.\n`);

// ── 1. Verstehen
{ const t = lauf('wuensche').text, m = /verstanden: (\d+) von (\d+)/.exec(t), F = readFileSync(`${W}tools/test/saetze.txt`, 'utf8').split('\n').filter((z) => z.includes(' → ')), u = F.filter((z) => / → unklar/.test(z)).length;
  sag('## Versteht es, was man sagt?\n\n| Probe | Ergebnis |\n|---|---|'); sag(`| Wünsche mit festgelegter Erwartung (\`tools/test/wuensche.txt\`) | ${m[1]} von ${m[2]} |`); sag(`| Durchgesehene freie Sätze (\`tools/test/saetze.txt\`), aus denen etwas wird | ${F.length - u} von ${F.length} |`);
  for (const z of readFileSync(`${W}tools/test/frisch.txt`, 'utf8').split('\n')) { const q = /^# Probe (\d+): (\d+) von (\d+)/.exec(z); if (q) sag(`| Probe ${q[1]}: ${q[3]} Sätze, die vorher niemand benutzt hat, beim ersten Lesen (\`tools/test/frisch.txt\`) | ${q[2]} richtig, ${P(q[2] / q[3])} |`); } sag('\nDie Proben sind von Hand beurteilt, beim ersten Lesen und bevor irgendetwas verbessert wurde. Sie sagen am meisten.\n'); }

// ── 2. Neues
{ const n = N(400), L = [], K = new Set(), S = [], EF0 = Erfahrung.aus(START); let da = 0; for (let i = 0; i < n; i++) { const e = erfinde(aufgabe(zufall(9000 + i)), {}, zufall(31 * i + 7), { versuche: 260, gedaechtnis: L.slice(-200), erfahrung: EF0 }); if (!e) continue; da++; const A = bauart(e.plan); if (L.length) S.push(Math.max(...L.map((b) => aehnlich(A, b)))); L.push(A); K.add(A.join('|')); }
  const o = N(400), KO = new Set(), PL = new Set(), TM = new Set(), war = []; for (let i = 0; i < o; i++) { const e = entwirfOrt(50000 + i * 131, { war: war.slice(-16), ufer: i % 2 === 0 }); war.push(e.k); KO.add(e.teile.map((q) => (q.d ? name(q.d).de : `(${q.tut})`)).sort().join('|')); PL.add(e.plan); if (e.thema) TM.add(e.thema); }
  sag('## Fällt ihm immer wieder Neues ein?\n\n| Was | Ergebnis |\n|---|---|'); sag(`| Bauteile, aus denen es kombiniert: Dinge, Wesen und Gebäude | ${Object.keys(REZEPTE).length} |`); sag(`| Kleidung, Haare und Dinge für die Hand | ${Object.keys(TRAG).length + Object.keys(GREIF).length} |`); sag(`| Arten von Orten, Themen, in denen sie erscheinen | ${Object.keys(PLAENE).length}, ${Object.keys(THEMEN).length} |`);
  sag(`| Erfindungen aus ${n} zufälligen Aufgaben | ${da} gelungen, ${K.size} davon verschieden aufgebaut (${P(K.size / da)}) |`); sag(`| Wie ähnlich ist jede ihrer ähnlichsten Vorgängerin? (0 fremd, 1 gleich) | im Mittel ${de(S.reduce((a, b) => a + b, 0) / S.length, 2)} |`); sag(`| Orte aus ${o} Startzahlen | ${KO.size} verschieden bestückt (${P(KO.size / o)}), ${PL.size} Arten und ${TM.size} Themen kamen vor |`); sag('\nBei Erfindungen zählt der Aufbau: welche Teile, wie verbunden, worauf stehend; eine andere Farbe ist nichts Neues. Bei Orten zählt, was dort steht, nicht wo.\n'); }

// ── 3. Lernen an oder aus
{ const T = N(500), ms = 5, EF = Erfahrung.aus(START), W = [], netz = new Netz(3); for (let i = 0; i < N(500); i++) { const s = new Suche(aufgabe(zufall(200000 + i)), {}, zufall(17 * i + 3), { versuche: 40, lernt: false, wandel: false }); while (!s.fertig) s.schritt(); for (const x of s.alle) netz.lerne(x.p, x.w); if (s.best) W.push(bauart(s.best.p)); }
  const A = { 'nur würfeln': { wandel: false }, 'würfeln, das Netz wählt vor': { wandel: false, netz }, 'gute Entwürfe abwandeln': {}, 'abwandeln und mit Erfahrung anfangen': { erfahrung: EF } }, K = Object.keys(A), R = Object.fromEntries(K.map((k) => [k, []])), V = Object.fromEntries(K.map((k) => [k, 0])), G = W.slice(-24);
  for (let i = 0; i < T; i++) { const a = aufgabe(zufall(900000 + i)), L = K.map((_, q) => K[(q + i) % K.length]); for (const k of L) { const s = new Suche(a, {}, zufall(900000 + i * 13), { versuche: 1e9, lernt: false, gedaechtnis: G, ...A[k] }), t = performance.now(); while (performance.now() - t < ms) s.schritt(); R[k].push(s.best?.w || 0); V[k] += s.i; } }
  const mi = (L) => L.reduce((a, b) => a + b, 0) / L.length, B = K[0]; sag(`## Bringt das Lernen etwas?\n\n${T} Aufgaben, die beim Üben nicht vorkamen, je Verfahren dieselben und je Aufgabe ${ms} Millisekunden. Die mitgelieferte Erfahrung stammt aus ${EF.n} gelösten Übungsaufgaben (\`tools/evolve/erfahrung.mjs\`).\n\n| Verfahren | Mittlere Note des besten Entwurfs | Unterschied zum Würfeln (95-%-Bereich) | Gewonnen gegen Würfeln | Versuche je Aufgabe |\n|---|---|---|---|---|`);
  for (const k of K) { const D = R[k].map((v, i) => v - R[B][i]), [u, o] = bereich(D), g = D.filter((v) => v > 1e-9).length; sag(`| ${k} | ${de(mi(R[k]), 3)} | ${k === B ? '–' : `${mi(D) >= 0 ? '+' : ''}${de(mi(D), 3)} (${de(u, 3)} bis ${de(o, 3)}), ${mi(D) >= 0 ? '+' : ''}${P(mi(D) / mi(R[B]), 1)}`} | ${k === B ? '–' : `${g} von ${T}`} | ${Math.round(V[k] / T)} |`); }
  { const D = R[K[3]].map((v, i) => v - R[K[2]][i]), [u, o] = bereich(D); sag(`\nErfahrung gegen dieselbe Suche ohne Erfahrung: ${mi(D) >= 0 ? '+' : ''}${de(mi(D), 3)} (${de(u, 3)} bis ${de(o, 3)}). ${u > 0 ? 'Der ganze Bereich liegt über null: Das Lernen hilft.' : 'Der Bereich schließt die Null ein: nicht entschieden.'} Das kleine Netz wählt im Spiel nur dann vor, wenn es dort eine solche Probe bestanden hat.\n`); } }

// ── 4. Lösbar
{ const n = N(3000); let gut = 0; for (let s = 0; s < n; s++) { const r = new RAETSEL.strahl({ o: { id: `mess${s}`, x: 0, z: 0, R: 30, d: 0 }, O: { hoehe: () => 0, schiebe: () => false }, K: { ton() {}, akkord() {} }, stufe: s % 10, H: { x: 0, y: 0, z: 0, lx: 0, lz: 0 }, farbe: () => [1, 1, 1], toene: [220, 247, 262, 294, 330, 349, 392, 440] }), k = r.N.length, voll = () => { const Q = r._weg(); return Q.length === k && r.N[Q.at(-1)].herz; }; if (voll()) continue; for (const q of r.N) if (!q.herz && !q.quelle) q.k = q.Z.indexOf(q.nach); if (voll()) gut++; }
  sag('## Ist alles lösbar?\n\nEin unsichtbarer Testspieler spielt, bevor ein Mensch es tut.\n\n| Was | Ergebnis |\n|---|---|'); sag(`| Lichtstrahl-Rätsel mit ${n} Startzahlen: ungelöst zu Beginn und lösbar | ${gut} von ${n} |`); if (!KURZ) for (const [d, was] of [['auftrag', 'Karstquelle, Bedürfnisse, Wege, Burgen von innen, Höhle'], ['abenteuer', 'Geschichten vom ersten Zeichen bis zum veränderten Ort'], ['spiele', 'erfundene Spiele, Rennen, Ringflug, Tauchen, Lore, Brett']]) { const r = lauf(d); sag(`| ${was} (\`tools/test/${d}.test.mjs\`) | ${r.gut} von ${r.gut + r.schlecht} Prüfungen bestanden |`); } sag(''); }
if (!KURZ) { writeFileSync(`${W}docs/messlatte.md`, `${Z.join('\n').trimEnd()}\n`); console.log('→ docs/messlatte.md'); }
