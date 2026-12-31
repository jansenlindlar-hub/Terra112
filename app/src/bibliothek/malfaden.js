// Der Malfaden: rechnet Bilder für die Seite der Bibliothek, solange sie offen ist (seite.js), damit das Blättern nicht stockt.

import { malen } from './maler.js';

self.onmessage = ({ data: { id, e, w, h } }) => { const b = malen(e, w, h); self.postMessage({ id, b }, b ? [b.daten.buffer] : []); };
