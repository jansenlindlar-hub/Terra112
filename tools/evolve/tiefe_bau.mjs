// Lässt die Familie der Tiefe eine Weile arbeiten und schreibt, womit sie auf einem neuen Gerät beginnt.
//   node tools/evolve/tiefe_bau.mjs [Schritte] [Startzahl]
// Es fließen keine Reaktionen ein: Wie Menschen erschrecken, lernt sie erst bei ihnen.
import { writeFileSync } from 'node:fs';
import { Dunkel } from '../../app/src/evolve/dunkel.js';
import { rng } from '../../app/src/core/math.js';
import ANCESTORS from '../../app/src/evolve/ancestors.js';
const N = Number(process.argv[2]) || 260, D = new Dunkel({ rnd: rng(Number(process.argv[3]) || 11), oben: { ahnen: [] } }), A = (ANCESTORS.welt.familie?.ahnen || []).slice(-9), z = {};
for (let e = 1; e <= N; e++) { if (A.length && e % 22 === 5) D.oben.ahnen.push(A.shift()); const g = D.schritt(e, 90); let r; do r = g.next(); while (!r.done); for (const x of r.value) z[x.art] = (z[x.art] || 0) + 1; }
const aus = JSON.stringify({ stand: D.toJSON(), unten: D.fuerUnten() }); writeFileSync(new URL('../../app/src/evolve/dunkel_start.js', import.meta.url), `// Wird vom Labor geschrieben (tools/evolve/tiefe_bau.mjs): womit die Familie der Tiefe auf einem neuen Gerät beginnt.\nexport default ${aus};\n`);
console.log(z, `${(aus.length / 1024).toFixed(0)} KB`, D.list.map((g) => `${g.name} (${g.gemuet}, ${g.werke})`).join(', ')); for (const [e, P] of D.haus.entries()) console.log('Ebene', e, P.map((x) => `${x.name || '–'}:${x.g.stil}/${x.g.verfall.toFixed(1)}/${x.g.licht.toFixed(1)}`).join(' ')); console.log('Szenen', D.fuerUnten().szenen.slice(0, 6).map((s) => `${s.n} von ${s.von}: ${s.s.map((x) => x.k + (x.art ? ':' + x.art : '')).join(' ')}`).join('\n  '));
