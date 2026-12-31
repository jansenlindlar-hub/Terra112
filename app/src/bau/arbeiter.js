// Hintergrundfaden für eigene Bauwerke: Fläche gerade ziehen, Wand lesen, alle Bilder rechnen. Die Oberfläche bleibt dabei flüssig.
import { aufhellen, entzerre } from './entzerren.js';
import { bilder, lies } from './fassade.js';
onmessage = ({ data: q }) => { try { if (q.was === 'gerade') { const E = entzerre({ data: q.F.d, width: q.F.b, height: q.F.h }, q.ecken, q.b, q.h); E.heller = aufhellen(E); postMessage({ nr: q.nr, r: E }, [E.d.buffer]); return; } const L = lies(q.F), B = q.was === 'lesen' ? null : bilder(q.F, L, q.o), geben = new Set(); if (B) for (const t of Object.values(B)) for (const x of Object.values(t)) if (x?.d?.buffer) geben.add(x.d.buffer); postMessage({ nr: q.nr, r: { L, B } }, [...geben]); } catch (e) { postMessage({ nr: q.nr, fehler: e.message }); } };
