// Rechnet die Instrumente der Touren abseits des Bildes.
import { makeBank } from './music-synth.js';
onmessage = (e) => { const b = makeBank(e.data); postMessage(b, [...Object.values(b.inst).map((i) => i.data.buffer), ...b.hall.map((h) => h.buffer)]); };
