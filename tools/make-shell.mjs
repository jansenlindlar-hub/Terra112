// Erzeugt app/sw-files.js: die Liste der Dateien, die der Service Worker für den
// Offline-Start speichert, plus eine Build-Kennung aus ihrem Inhalt.
//   node tools/make-shell.mjs
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';
import { stempeln } from './fassung.mjs';

const root = new URL('../app/', import.meta.url).pathname;
const skip = [/^packs\//, /^sw(-files)?\.js$/, /\.svg$/, /\.map$/];
// Die Bibliothek ist groß: Sie wird nicht mit der Hülle geladen, sondern bei Gebrauch (oder auf Wunsch komplett).
// Ausnahme: die Ausstattung des Nahbereichs (assets/library/street, unter 1 MB) gehört zur Hülle – ohne sie stünde die Straße beim Offline-Start leer.
// Ebenso die Fassadenbilder (assets/library/facade, gut 1 MB): ohne sie hätten die Häuser beim Offline-Start gezeichnete Fenster.
const late = [/^assets\/library\/(?!index\.json$|[^/]+\/manifest\.json$|street\/|facade\/)/, /^assets\/live\//];
const files = [], library = [];
const walk = (dir) => {
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full);
    else {
      const rel = relative(root, full).split('\\').join('/');
      if (skip.some((re) => re.test(rel))) continue;
      if (late.some((re) => re.test(rel))) library.push(rel); else files.push(rel);
    }
  }
};
walk(root);
console.log(`index.html: Fassung ${stempeln(root)}`);
const hash = createHash('sha1');
for (const f of files) hash.update(f).update(readFileSync(join(root, f)));
const build = hash.digest('hex').slice(0, 10);
const libHash = createHash('sha1');
for (const f of library) libHash.update(f).update(String(statSync(join(root, f)).size));
const libBuild = libHash.digest('hex').slice(0, 10);
const list = ['./', ...files];
writeFileSync(join(root, 'sw-files.js'), `// Automatisch erzeugt von tools/make-shell.mjs – nicht von Hand ändern.\nself.TERRA_BUILD = '${build}';\nself.TERRA_FILES = ${JSON.stringify(list, null, 1)};\nself.TERRA_LIBRARY = '${libBuild}';\nself.TERRA_LIBRARY_FILES = ${JSON.stringify(library, null, 1)};\n`);
const worker = join(root, 'sw.js'), code = readFileSync(worker, 'utf8'), next = code.replace(/importScripts\('sw-files\.js[^']*'\)/, `importScripts('sw-files.js?${build}')`);
if (!next.includes(`sw-files.js?${build}`)) throw new Error('sw.js: Zeile mit importScripts nicht gefunden');
if (next !== code) writeFileSync(worker, next);
console.log(`sw-files.js: ${list.length} Dateien in der Hülle (Build ${build}), ${library.length} in der Bibliothek (Stand ${libBuild})`);
