// Nachtrag zur dritten Reihe: der Stand nach Versuch 35, nur mit der Rangfolge „Erfolg“, die GENESIS dort gefunden hat. Dieselben Anforderungen, neue Startwerte.
//   node tools/kern/nachtrag.mjs <lauf-ordner> <reihe3-ordner> <ziel>
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stand } from './lauf.mjs';

const [, , a, b, c, d, e] = process.argv, HIER = fileURLToPath(import.meta.url); process.argv.length = 2; const { ANFORDERUNG_3, PLAN_3, TEIL, werte3 } = await import('./reihe3.mjs'); Object.assign(PLAN_3, { saat: 271229, kurven: [16, 17, 18, 19, 20] });
const ort = (lauf, ziel) => { const lies = (o, n) => JSON.parse(readFileSync(path.join(o, `${n}.json`), 'utf8')); return { alt: (n) => lies(lauf, n), neu: (n) => lies(ziel, n), da: (n) => existsSync(path.join(ziel, `${n}.json`)), text: (n) => readFileSync(path.join(lauf, n), 'utf8'), B: lies(lauf, 'kopf').plan.budget, P: lies(lauf, 'kopf').plan }; };
if (a === 'teil') { const U = ort(c, e), [n, s] = b.split('-'); writeFileSync(path.join(e, `${b}.json`), JSON.stringify(await TEIL[n](U, Number(s)))); void d; } else {
  const U = ort(a, c); mkdirSync(c, { recursive: true }); writeFileSync(path.join(c, 'kopf.json'), JSON.stringify({ stand: stand(), am: new Date().toISOString(), plan: PLAN_3, anforderung: ANFORDERUNG_3 })); for (const i of PLAN_3.laeufe) copyFileSync(path.join(b, `methode-${i}.json`), path.join(c, `methode-${i}.json`));
  // Der Stand nach Versuch 35: bis dahin war im vierten Lauf nichts anderes angenommen worden
  const P = JSON.parse(readFileSync(path.join(b, 'methode-4.json'), 'utf8')).protokoll.filter((x) => x.gewinnt); if (P[0].nr !== 35 || !/^Rangfolge erfunden: Erfolg$/.test(P[0].was)) throw new Error('Das Protokoll passt nicht'); writeFileSync(path.join(c, 'wahl.json'), JSON.stringify({ gewaehlt: 'Lauf 4, Stand nach Versuch 35', methode: { ...U.alt('wahl').methode, ordnung: 'x0' }, vergleich: [], sauber: [] }));
  const start = (n) => new Promise((gut, schlecht) => { if (U.da(n)) return gut(); spawn(process.execPath, ['--max-old-space-size=3000', HIER, 'teil', n, a, b, c], { stdio: 'inherit' }).on('exit', (k) => (k === 0 ? gut() : schlecht(new Error(`${n} brach ab`)))); }), L = [...PLAN_3.kurven.map((s) => `kurve-${s}`), ...PLAN_3.saaten.map((s) => `pruefung-${s}`)], zug = async () => { while (L.length) await start(L.shift()); }; await Promise.all([zug(), zug()]);
  const O = werte3(ort(a, c)); writeFileSync(path.join(c, 'ergebnis.json'), JSON.stringify(O, null, 1)); console.log(JSON.stringify({ pruefung: O.pruefung, kurven: O.kurven })); console.log(`${O.entscheidung.gut ? '✓' : '✗'} ${O.entscheidung.grund}`); console.log('Nachtrag fertig');
}
