// Versteht GENESIS, was man ihm sagt? Jeder Satz in wuensche.txt wird gelesen und mit der Erwartung verglichen.
// node tools/test/wuensche.test.mjs --zeig   zeigt jeden Satz, der nicht stimmt
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { verstehe } from '../../app/src/features/genesis/schoepfung/verstand.js';
import { lebt, name, pruefe } from '../../app/src/features/genesis/schoepfung/gedanke.js';

const L = readFileSync(new URL('./wuensche.txt', import.meta.url), 'utf8').split('\n').filter((z) => z.trim() && !z.startsWith('#')).map((z) => z.split(' | '));
const wer = (d) => d && (d.r || d.b || d.n), WERT = (t) => t.was ?? t.ziel?.art ?? t.wunsch ?? t.name ?? '';
/** @returns {string|null} was nicht stimmt */
export function pruefeSatz(satz, soll) {
  const E = verstehe(satz, { letzt: true, letztR: 'haus' }), T = E.taten; if (!T.length) return 'keine Tat'; if (soll === '*') return T[0].art === 'unklar' ? 'unklar' : null; const t = T[0], W = soll.split(' '); if (/^#\d/.test(soll)) { const n = T.filter((q) => q.art === 'erschaffe').length; return n === Number(soll.slice(1)) ? null : `${n} statt ${soll}`; }
  const frei = W.filter((w) => !/[=<>+]|^x\.|^(schwebt|brennt|leuchtet|dreht|glimmt)$/.test(w)); let d = t.d; if (frei.length) { const [art, ...rest] = frei; if (t.art !== art) return `${t.art} statt ${art}`; if (art === 'aendere') { d = t.M; if (rest[0] === 'mal' && !t.M.mal) return 'nicht größer/kleiner'; } else if (rest.length) { const v = [WERT(t), t.ziel?.wunsch, t.wunsch].filter((x) => x !== undefined).map(String); for (const r of rest) if (!v.some((x) => x === r)) return `${v.join('/')} statt ${r}`; } } else if (t.art !== 'erschaffe') return `${t.art} statt erschaffe`;
  for (const w of W) { let m; if ((m = /^(r|b|n|st|fa|sm|aus)=(.+)$/.exec(w))) { if (d?.[m[1]] !== m[2]) return `${m[1]}=${d?.[m[1]]} statt ${m[2]}`; } else if ((m = /^gr([<>])(.+)$/.exec(w))) { const g = d?.gr || 1; if (m[1] === '>' ? g <= Number(m[2]) : g >= Number(m[2])) return `gr ${g}`; } else if ((m = /^zahl([=>])(\d+)$/.exec(w))) { const z = d?.zahl || 1; if (m[1] === '=' ? z !== Number(m[2]) : z <= Number(m[2])) return `zahl ${z}`; } else if ((m = /^teil\+(.+)$/.exec(w))) { if (!d?.teil?.includes(m[1])) return `ohne Teil ${m[1]}`; } else if ((m = /^k\.(\w+)=(.+)$/.exec(w))) { const k = d?.k?.[m[1]]; if (!k || (m[2] !== '*' && k !== m[2])) return `k.${m[1]}=${k}`; } else if ((m = /^an\.(\w+)=(.+)$/.exec(w))) { if (!(d?.an || []).some((q) => q.wo === m[1] && wer(q.d) === m[2])) return `an ${(d?.an || []).map((q) => `${q.wo}:${wer(q.d)}`).join(',')} statt ${m[1]}:${m[2]}`; } else if ((m = /^x\.(\w+)$/.exec(w))) { if (!t.extra?.[m[1]]) return `ohne ${m[1]}`; } else if (/^(schwebt|brennt|leuchtet|dreht|glimmt)$/.test(w) && !d?.[w]) return `nicht ${w}`; } return null;
}
const falsch = L.map(([s, e]) => [s, e, pruefeSatz(s, e)]).filter((x) => x[2]); if (process.argv.includes('--zeig')) for (const [s, e, f] of falsch) console.log(`${s}  |  ${e}  |  ${f}`);

test('Wünsche verstehen: mindestens 97 von 100', () => { const q = 1 - falsch.length / L.length; console.log(`verstanden: ${L.length - falsch.length} von ${L.length} (${(q * 100).toFixed(1)} %)`); assert.ok(q >= 0.97, falsch.map((x) => `${x[0]} → ${x[2]}`).join('\n')); });
test('Jeder verstandene Wunsch ist ein gültiger Gedanke mit Namen', () => { for (const [s] of L) for (const t of verstehe(s, { letzt: true }).taten) if (t.d) { assert.deepEqual(pruefe(t.d), t.d, s); const n = name(t.d); assert.ok(n.de.length > 1 && n.en.length > 1 && !/undefined|\[object/.test(n.de + n.en), s); lebt(t.d); } });
test('Unsinn bringt nichts durcheinander', () => { for (const s of ['', ' ', '???', 'asdf qwer', '1234567890', '<script>alert(1)</script>', 'und und und mit mit auf auf aus aus', 'ein ein ein ein', 'mit', 'a'.repeat(400), 'der die das der die das', '{"r":"drache"}', '💥🐉', 'von von von eines eines']) assert.ok(Array.isArray(verstehe(s, {}).taten), s); });
