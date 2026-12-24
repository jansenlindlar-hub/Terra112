#!/usr/bin/env node
// Bündelt satellite.js (SGP4, MIT) nach app/vendor/satellite.js – aber nur den reinen
// JavaScript-Teil. Das npm-Paket exportiert ab Fassung 7 zusätzlich einen WASM-Massenrechner
// (als Base64 eingebettet, mehrere hundert kB); TERRA liefert bewusst kein WASM aus
// (docs/CONTRIBUTING.md), und für eine Handvoll Raumstationen ist der JS-Rechner reichlich schnell.
//
//   npm install satellite.js            (in einem beliebigen Ordner, z. B. im Projekt)
//   node tools/live/vendor-satellite.mjs [--from <Ordner mit node_modules/satellite.js>]
//
// Danach: Lizenztext (node_modules/satellite.js/LICENSE.md) nach app/vendor/licenses/satellite.txt.

import { writeFileSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const fromArg = args.includes('--from') ? resolve(args[args.indexOf('--from') + 1]) : null;
const bases = [fromArg, root, process.env.TERRA_NODE_MODULES, '/home/claude/lib'].filter(Boolean);
const from = bases.find((b) => existsSync(join(b, 'node_modules/satellite.js/dist/io.js')));
if (!from) throw new Error('satellite.js nicht gefunden – bitte "npm install satellite.js" ausführen oder --from angeben.');
let esbuild;
for (const b of bases) { try { esbuild = createRequire(join(b, 'noop.js'))('esbuild'); break; } catch { /* nächster Ort */ } }
if (!esbuild) throw new Error('esbuild fehlt – bitte "npm install" ausführen.');

const version = JSON.parse(readFileSync(join(from, 'node_modules/satellite.js/package.json'), 'utf8')).version;
const d = './node_modules/satellite.js/dist';
const entry = join(from, '.vendor-entry-satellite.js');
writeFileSync(entry, [
  `export { twoline2satrec, json2satrec } from '${d}/io.js';`,
  `export { propagate, sgp4, gstime } from '${d}/propagation.js';`,
  `export { eciToEcf, eciToGeodetic, degreesLat, degreesLong } from '${d}/transforms.js';`,
  `export { jday } from '${d}/ext.js';`,
  `export const VERSION = '${version}';`,
].join('\n') + '\n');
try {
  await esbuild.build({
    entryPoints: [entry], bundle: true, format: 'esm', minify: true, target: 'es2020', legalComments: 'none',
    banner: { js: `/* satellite.js ${version} (nur JS-Teil: SGP4/SDP4, OMM/TLE, Koordinaten) – MIT-Lizenz, siehe licenses/satellite.txt. Gebaut mit tools/live/vendor-satellite.mjs */` },
    outfile: join(root, 'app/vendor/satellite.js'),
  });
  console.log(`app/vendor/satellite.js geschrieben (satellite.js ${version})`);
} finally { rmSync(entry, { force: true }); }
