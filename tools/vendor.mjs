// Erneuert die mitgelieferten Bibliotheken in app/vendor/ aus npm.
//   npm install --no-save three earcut esbuild && node tools/vendor.mjs
// three.js wird zu einer einzigen ES-Modul-Datei gebündelt (alle Exporte bleiben erhalten),
// earcut wird unverändert kopiert.
import { copyFileSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const out = new URL('../app/vendor/', import.meta.url).pathname;
const entry = new URL('./.three-entry.js', import.meta.url).pathname;
writeFileSync(entry, "export * from 'three';\n");
execFileSync('npx', ['esbuild', entry, '--bundle', '--minify', '--format=esm', '--target=es2020', '--legal-comments=inline', `--outfile=${out}three.min.js`], { stdio: 'inherit' });
rmSync(entry);
copyFileSync(new URL('../node_modules/earcut/src/earcut.js', import.meta.url).pathname, `${out}earcut.js`);
console.log('vendor/ aktualisiert');
