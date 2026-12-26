// Zweiter Schritt des Wortschatzes: Was der Verstand schon kennt oder selbst zerlegen kann, fliegt heraus; der Rest wird nach Rezepten gebündelt.
// Aufruf: node filtern.mjs roh.json ../../app/assets/library/wortschatz.json
import { readFileSync, writeFileSync } from 'node:fs';
import { REZEPTE } from '../../app/src/features/genesis/schoepfung/wissen.js';
import { kennt, lauter } from '../../app/src/features/genesis/schoepfung/verstand.js';

const [, , ein, aus] = process.argv, roh = JSON.parse(readFileSync(ein, 'utf8')), E = {}, zahl = {};
for (const L of ['de', 'en']) {
  const M = new Map(); for (const [w, [k, , m]] of Object.entries(roh[L])) { const t = lauter(w); if (t.includes(' ') || t.length < 3 || !REZEPTE[k] || kennt(t)) continue; if (!M.has(t)) M.set(t, k + (m ? `/${m}` : '')); }
  // „Schäferhund“ steht schon in „Hund“: lange Wörter, deren Grundwort im Wortschatz dasselbe ergibt, sind überflüssig
  for (const [t, k] of [...M]) for (let i = 2; i <= t.length - 5; i++) if (M.get(t.slice(i)) === k) { M.delete(t); break; }
  E[L] = {}; for (const [t, k] of [...M].sort()) (E[L][k] ||= []).push(t); for (const k of Object.keys(E[L])) E[L][k] = E[L][k].join(' '); zahl[L] = M.size;
}
writeFileSync(aus, JSON.stringify({ v: 1, quelle: 'OdeNet 1.4 (CC BY-SA 4.0), WordNet 3.1; siehe LIZENZ-wortschatz.txt', ...E })); console.log(zahl, readFileSync(aus).length, 'Bytes');
