#!/usr/bin/env node
// Verzeichnis der Bibliothek: schreibt app/assets/library/index.json (welche Bereiche es gibt)
// und docs/CREDITS.md (alle Quellen mit Urheber und Lizenz) aus den Manifesten der Bereiche.
//   node tools/assets/index.mjs
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const lib = join(root, 'app/assets/library');
const areas = [];
let md = '# Quellen der Bibliothek\n\nAlle mitgelieferten Fotos, Materialien und Modelle mit Urheber und Lizenz.\nErzeugt von `tools/assets/index.mjs` aus den Manifesten unter `app/assets/library/` – nicht von Hand ändern.\n';
let count = 0, bytes = 0;
for (const name of existsSync(lib) ? readdirSync(lib).sort() : []) {
  const file = join(lib, name, 'manifest.json');
  if (!existsSync(file)) continue;
  const m = JSON.parse(readFileSync(file, 'utf8'));
  let size = 0;
  for (const it of m.items) for (const f of Object.values(it.files)) size += f.bytes || 0;
  areas.push({ area: name, items: m.items.length, bytes: size });
  md += `\n## ${name} (${m.items.length} Einträge, ${(size / 1048576).toFixed(1)} MB)\n\n| Eintrag | Urheber | Lizenz | Quelle |\n|---|---|---|---|\n`;
  for (const it of m.items) md += `| ${it.title}${it.note ? ` – ${it.note}` : ''} | ${it.author} | ${it.license} | ${it.source} |\n`;
  count += m.items.length; bytes += size;
}
md += '\n## Wortschatz\n\n`app/assets/library/wortschatz.json` ist aus OdeNet 1.4 (Hochschule Darmstadt, CC BY-SA 4.0), WordNet 3.1 (© Princeton University), CILI (CC BY 4.0) und wordfreq (Robyn Speer, CC BY-SA 4.0) abgeleitet und steht selbst unter CC BY-SA 4.0. Der Wortlaut der Lizenzen liegt daneben: `LIZENZ-wortschatz.txt`.\n';
writeFileSync(join(lib, 'index.json'), JSON.stringify(areas.map((a) => a.area)));
writeFileSync(join(root, 'docs/CREDITS.md'), md);
console.log(`Bibliothek: ${areas.length} Bereiche, ${count} Einträge, ${(bytes / 1048576).toFixed(1)} MB`);
