// Übersetzt den Rechenkern des Gehirns (kern.wat) und zeigt ihn als Text für gehirn.js. Braucht einmal: npm i --no-save wabt
//   node tools/evolve/kern.mjs
import wabt from 'wabt';
import { readFileSync } from 'node:fs';
const w = await wabt(), m = w.parseWat('kern.wat', readFileSync(new URL('./kern.wat', import.meta.url), 'utf8'), { simd: true }); m.validate({ simd: true });
const { buffer } = m.toBinary({ write_debug_names: false }); console.log(`${buffer.length} Byte, gültig: ${WebAssembly.validate(buffer)}\n${Buffer.from(buffer).toString('base64')}`);
