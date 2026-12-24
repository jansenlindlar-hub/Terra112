// Kennung der Quelltexte (app/src und app/vendor). Ein Umbau von GENESIS gilt nur für die Fassung, aus der er gewebt wurde:
// Der Startcode (app/boot.js) vergleicht sie mit data-fassung in index.html und startet sonst das Original.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function fassung(root) {
  const h = createHash('sha1'), gehe = (d) => { for (const n of readdirSync(d).sort()) { const f = join(d, n); if (statSync(f).isDirectory()) gehe(f); else if (/\.m?js$/.test(n)) h.update(f.slice(root.length)).update(readFileSync(f)); } }; gehe(join(root, 'src')); gehe(join(root, 'vendor')); return h.digest('hex').slice(0, 12);
}
/** Schreibt die Kennung in index.html */
export function stempeln(root) { const f = join(root, 'index.html'), s = readFileSync(f, 'utf8'), k = fassung(root), t = s.replace(/data-fassung="[^"]*"/, `data-fassung="${k}"`); if (t !== s) writeFileSync(f, t); return k; }
