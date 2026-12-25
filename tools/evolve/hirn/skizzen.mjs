// Vorlernen, Schritt 2: aus Programmen werden Skizzen, die Eingaben des Netzes (blick.js).
//   node tools/evolve/hirn/skizzen.mjs <bereich> <werke.txt> <Ordner>     → x_<bereich>.bin, f_<bereich>.bin, m_<bereich>.bin
import fs from 'node:fs'; import readline from 'node:readline'; import { join } from 'node:path';
import { canon, fromJSON } from '../../../app/src/evolve/lang.js';
import { lang } from '../../../app/src/evolve/knapp.js';
import { areas } from '../../../app/src/evolve/studio.js';
import { blick } from '../../../app/src/evolve/blick.js';

const [,, dom, ein, dir = '.'] = process.argv, a = areas({ amp: 620 })[dom], b = blick(dom, a.sig), buf = new Float32Array(1024), nf = a.sight.length, fx = fs.openSync(join(dir, `x_${dom}.bin`), 'w'), ff = fs.openSync(join(dir, `f_${dom}.bin`), 'w'), ma = []; let n = 0, i = 0;
for await (const z of readline.createInterface({ input: fs.createReadStream(ein) })) { const [src, f, m] = JSON.parse(z), c = canon(fromJSON(lang(src, a.sig.B), a.sig, null, 400)); n = b.sieh(c, buf); fs.writeSync(fx, new Uint8Array(buf.slice(0, n).buffer)); fs.writeSync(ff, new Uint8Array(Float32Array.from(f || new Array(nf).fill(NaN)).buffer)); ma.push(m); i++; }
fs.writeFileSync(join(dir, `m_${dom}.bin`), Int32Array.from(ma)); console.log(dom, i, 'Skizzen mit', n, 'Eingaben');
