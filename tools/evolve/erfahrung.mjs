// Übt den Erfinder an vielen Aufgaben und legt die Erfahrung bei, mit der jedes Spiel beginnt (schoepfung/erfahrung_start.js).
//   node tools/evolve/erfahrung.mjs [Aufgaben] [Versuche je Aufgabe]
import { writeFileSync } from 'node:fs';
import { aufgabe } from '../../app/src/features/genesis/schoepfung/netz.js';
import { Suche, bauart } from '../../app/src/features/genesis/schoepfung/erfinder.js';
import { Erfahrung } from '../../app/src/features/genesis/schoepfung/erfahrung.js';
import { zufall } from '../../app/src/features/genesis/bauhuette/werkzeug.js';

const n = Number(process.argv[2]) || 4000, v = Number(process.argv[3]) || 320, E = new Erfahrung(), W = []; let gut = 0;
for (let i = 0; i < n; i++) { const s = new Suche(aufgabe(zufall(4000000 + i)), {}, zufall(29 * i + 11), { versuche: v, gedaechtnis: W.slice(-24), erfahrung: E, lernt: false }); while (!s.fertig) s.schritt(); if (s.best) { gut++; E.merke(s.ziele, s.best.p, s.best.w, s.best.N); W.push(bauart(s.best.p)); } }
const T = JSON.stringify(E.zustand()); writeFileSync(new URL('../../app/src/features/genesis/schoepfung/erfahrung_start.js', import.meta.url), `// Erfahrung, mit der jedes Spiel beginnt: ${n} Übungsaufgaben zu je ${v} Versuchen. Erzeugt von tools/evolve/erfahrung.mjs\nexport const START = ${T};\n`);
console.log(`${gut} von ${n} Aufgaben gelöst, ${E.M.size} Wirkungen, ${(T.length / 1024).toFixed(0)} KB`);
