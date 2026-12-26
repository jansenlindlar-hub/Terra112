// Was aus einem Satz wird, in Worten: „Drache mit Hut“ statt eines Bündels Kennungen. Für Prüfungen und zum Nachsehen.
//   node tools/woerter/lesbar.mjs "Bau einen Zoo mit Drachen" …      oder      node tools/woerter/lesbar.mjs --datei saetze.txt
import { readFileSync } from 'node:fs';
import { name, pruefe } from '../../app/src/features/genesis/schoepfung/gedanke.js';
import { verstehe } from '../../app/src/features/genesis/schoepfung/verstand.js';
import { lade } from '../../app/src/features/genesis/schoepfung/wortschatz.js';

lade(JSON.parse(readFileSync(new URL('../../app/assets/library/wortschatz.json', import.meta.url), 'utf8')));
const N = (d) => name(pruefe(d) || d).de;
function tat(a) {
  const { art, d, extra, ...r } = a, x = { ...r, ...(extra || {}) }; delete x.art; delete x.text; let s = art; if (d) s = art === 'erschaffe' ? `«${N(d)}»` : `${art} «${N(d)}»`;
  for (const k of ['mit', 'dinge', 'bei', 'gibt', 'd2']) if (x[k]) x[k] = (Array.isArray(x[k]) ? x[k] : [x[k]]).map((q) => (typeof q === 'string' ? q : N(q))).join('+');
  const q = Object.entries(x).filter(([, v]) => v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)).map(([k, v]) => `${k}=${typeof v === 'object' ? JSON.stringify(v).replace(/"/g, '') : v}`).join(' '); return s + (q ? ` [${q}]` : '');
}
/** o wie bei verstehe(). da: was es in der Welt schon gibt */
export const lesbar = (satz, da = ['haus', 'turm', 'drache', 'dorf', 'baum']) => verstehe(satz, { letzt: true, letztR: 'haus', frisch: false, gibt: (k) => da.includes(k) }).taten.map(tat).join(' ; ');

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) { const [, , a, ...r] = process.argv; for (const s of a === '--datei' ? readFileSync(r[0], 'utf8').split('\n').filter(Boolean) : [a, ...r].filter(Boolean)) console.log(`${s} → ${lesbar(s)}`); }
