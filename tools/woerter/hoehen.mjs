// Misst, wie hoch jedes Ding in Größe 1 wirklich ist, und schreibt schoepfung/hoehen.js. Davon leben „so groß wie ein Haus“ und „zehn Meter hoch“.
// Aufruf: node hoehen.mjs        (nach neuen Rezepten oder geänderten Formen; etwa eine halbe Minute)
import { writeFileSync } from 'node:fs';
import { baue } from '../../app/src/features/genesis/bauhuette/entwuerfe.js';
import { HALB } from '../../app/src/features/genesis/schoepfung/masse.js';
import { REZEPTE } from '../../app/src/features/genesis/schoepfung/wissen.js';

const E = {}, mitte = (L) => L.sort((a, b) => a - b)[Math.floor(L.length / 2)], fehlt = [];
for (const [k, d] of [...Object.keys(REZEPTE).map((r) => [r, { r }]), ...Object.keys(HALB).filter((b) => b !== 'plan').map((b) => [`b:${b}`, { b }])]) {
  if (REZEPTE[k]?.gitter) continue; const H = []; for (const s of [3, 7, 11]) try { const h = baue({ was: 'plan', d, s, gross: 1, hoch: 1, v: 2 }, { fein: 0.3 }).hoehe; if (h > 0.02) H.push(h); } catch { /* zählt nicht */ } if (H.length) E[k] = Number(mitte(H).toPrecision(3)); else fehlt.push(k);
}
writeFileSync(new URL('../../app/src/features/genesis/schoepfung/hoehen.js', import.meta.url), `// Gemessene Höhe jedes Dings in Größe 1, in Metern. Erzeugt von tools/woerter/hoehen.mjs, nicht von Hand ändern\nexport const HOEHEN = ${JSON.stringify(E).replace(/"([a-z_\d]+)":/gi, '$1:').replace(/"/g, "'")};\n`); console.log(Object.keys(E).length, 'gemessen, ohne Höhe:', fehlt.join(' ') || 'keine');
