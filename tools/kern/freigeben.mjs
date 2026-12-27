// Der Rundgang durch die Einsatzorte und die Freigabe danach.
//   node freigeben.mjs rundgang <bibliothek.txt> [saat]        sucht, legt ab, schreibt app/src/kern/freigaben.js (alles noch „experimentell“)
//   node freigeben.mjs entscheide <bibliothek.txt> <messung.json>   trägt die Messungen aus dem echten Programm ein und gibt frei oder verwirft
//   node freigeben.mjs schreibe <bibliothek.txt>               schreibt freigaben.js noch einmal aus der Bibliothek
import fs from 'node:fs';
import { Bibliothek } from '../../app/src/kern/bibliothek.js';
import { entscheide, freigaben, untersuche } from '../../app/src/kern/rundgang.js';
import { einsatzorte, pruefeOrt } from './orte.mjs';
import { Datei } from './datei.mjs';

export const ZIEL = new URL('../../app/src/kern/freigaben.js', import.meta.url);
export function schreibe(bib, ziel = ZIEL) { const F = freigaben(bib); fs.writeFileSync(ziel, `// Von tools/kern/freigeben.mjs aus der Bibliothek geschrieben. Nicht von Hand ändern: Jede Zeile gehört zu einem Eintrag mit seinen Belegen.\n// regel: Ausdruck (sprache.js), x0, x1 … sind die Merkmale des Orts in einsatz.js · stand: nur „erprobt“ arbeitet im Betrieb\nexport const FREIGABEN = {\n${Object.entries(F).map(([k, v]) => `  // ${v.lesbar}\n  '${k}': ${JSON.stringify({ regel: v.regel, stand: v.stand, id: v.id, ...(v.grund ? { grund: v.grund } : {}) })},`).join('\n')}\n};\n`); return F; }
if (process.argv[1]?.endsWith('freigeben.mjs')) {
  const [, , was, datei, x] = process.argv, bib = await new Bibliothek({ ablage: new Datei(datei) }).oeffne();
  if (was === 'rundgang') for (const o of einsatzorte(Number(x || 1))) { const a = untersuche(bib, o), p = a.regel ? pruefeOrt(o.ort, a.regel, Number(x || 1)) : null; console.log(`${o.ort}: ${a.lesbar || '–'}\n   ${a.urteil}, ${a.geprueft} Regeln geprüft (${a.ausBibliothek?.geprueft || 0} aus der Bibliothek${a.aus ? `, übernommen von ${a.aus}` : ''}), ${(a.ms / 1000).toFixed(1)} s\n   fremde Fälle:`, JSON.stringify(p)); }
  if (was === 'entscheide') for (const [ort, m] of Object.entries(JSON.parse(fs.readFileSync(x, 'utf8')))) { entscheide(bib, ort, m.gut, m.grund, m.werte); console.log(ort, m.gut ? 'freigegeben' : 'verworfen', '–', m.grund); }
  await bib.warte; const F = schreibe(bib); console.log(Object.entries(F).map(([k, v]) => `${k}: ${v.stand}`).join(' · '));
}
