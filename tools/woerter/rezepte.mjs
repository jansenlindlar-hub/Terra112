// Erster Schritt des Wortschatzes: schreibt auf, welche Rezepte es gibt, damit bauen.py ihre Begriffe im Wortnetz suchen kann.
// Aufruf: node rezepte.mjs rezepte.json
import { writeFileSync } from 'node:fs';
import { REZEPTE } from '../../app/src/features/genesis/schoepfung/wissen.js';

const E = Object.fromEntries(Object.entries(REZEPTE).map(([k, R]) => [k, { de: R.de, en: R.en, w: R.w, g: R.g, lebt: R.lebt ? 1 : 0, leut: R.leut ? 1 : 0, h: R.h }]));
writeFileSync(process.argv[2], JSON.stringify(E)); console.log(Object.keys(E).length, 'Rezepte');
