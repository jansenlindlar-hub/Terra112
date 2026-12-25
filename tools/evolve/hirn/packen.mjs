// Vorlernen, Schritt 4: Gewichte → hirn_start.js der App, je Gewicht ein Byte.
//   node tools/evolve/hirn/packen.mjs <bereich,bereich,…> <Ordner> [--schreiben]
import fs from 'node:fs'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url';
import { Gehirn } from '../../../app/src/evolve/gehirn.js';
import { areas } from '../../../app/src/evolve/studio.js';
import ALT from '../../../app/src/evolve/hirn_start.js';

const [,, doms, dir = '.', schreiben] = process.argv, A = areas({ amp: 620 }), J = { ...ALT };
for (const d of doms.split(',')) {
  const q = JSON.parse(fs.readFileSync(join(dir, `n_${d}.json`))), w = new Float32Array(new Uint8Array(fs.readFileSync(join(dir, `n_${d}.bin`))).buffer), G = new Gehirn(A[d], { m: q.m, s: q.s }), N = G.netz, f = N.k.f; if (G.n !== q.S[0]) throw new Error(`${d}: ${G.n} Eingaben, gelernt wurde mit ${q.S[0]}`);
  let p = 0; N.L.forEach((L, l) => { for (let j = 0; j < L.o; j++) for (let i = 0; i <= N.S[l]; i++) f[N.w + L.at + j * L.s + i] = w[p++]; }); G.k = Math.min(q.n, 1e6); [G.pq, G.pp, G.qq] = q.q; J[d] = JSON.parse(JSON.stringify(G)); console.log(d, 'Treue', q.r.toFixed(3), (JSON.stringify(J[d]).length / 1024).toFixed(0), 'KB');
}
if (schreiben) fs.writeFileSync(fileURLToPath(new URL('../../../app/src/evolve/hirn_start.js', import.meta.url)), `// Automatisch erzeugt von tools/evolve/hirn/packen.mjs – nicht von Hand ändern.\nexport default ${JSON.stringify(J)};\n`);
