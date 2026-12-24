#!/usr/bin/env node
// Bündelt ein Zusatzmodul nach app/vendor/<name>.js – z. B. einen three.js-Lader oder ein npm-Paket.
// 'three' wird dabei NICHT mitgebündelt, sondern auf ./three.min.js verwiesen: Alle Module teilen
// sich dieselbe three.js-Instanz (sonst gäbe es doppelte Klassen und "instanceof" schlüge fehl).
//
//   node tools/vendor-addon.mjs <Spezifizierer> <name> [--from <Ordner mit node_modules>] [--default]
//   Beispiel: node tools/vendor-addon.mjs three/addons/loaders/GLTFLoader.js gltf-loader
//
// Danach: Lizenztext des Pakets nach app/vendor/licenses/<name>.txt legen.

import { writeFileSync, rmSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const [spec, name] = args;
if (!spec || !name) { console.error('Aufruf: node tools/vendor-addon.mjs <Spezifizierer> <name> [--from <Ordner>] [--default]'); process.exit(1); }
const fromArg = args.includes('--from') ? resolve(args[args.indexOf('--from') + 1]) : null;
const bases = [fromArg, root, process.env.TERRA_NODE_MODULES, '/home/claude/lib'].filter(Boolean);
const from = bases.find((b) => existsSync(join(b, 'node_modules')));
if (!from) throw new Error('Kein node_modules gefunden – bitte "npm install" ausführen.');
let esbuild;
for (const b of bases) { try { esbuild = createRequire(join(b, 'noop.js'))('esbuild'); break; } catch { /* nächster Ort */ } }
if (!esbuild) throw new Error('esbuild fehlt – bitte "npm install" ausführen.');

const entry = join(from, `.vendor-entry-${name}.js`);
writeFileSync(entry, `export * from '${spec}';\n${args.includes('--default') ? `export { default } from '${spec}';\n` : ''}`);
try {
  await esbuild.build({
    entryPoints: [entry], bundle: true, format: 'esm', minify: true, target: 'es2020', legalComments: 'inline',
    outfile: join(root, 'app/vendor', `${name}.js`),
    plugins: [{ name: 'three-geteilt', setup(b) { b.onResolve({ filter: /^three$/ }, () => ({ path: './three.min.js', external: true })); } }],
  });
  console.log(`app/vendor/${name}.js geschrieben`);
} finally { rmSync(entry, { force: true }); }
