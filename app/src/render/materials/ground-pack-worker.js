// Worker-Einstieg für das Packen der Bodenmaterialien (siehe ground-pack.js).
//   → { id, urls: {color, normal, arh}, sizeC, sizeN }
//   ← { id, color, nr, avg, rough }  |  { id, error }

import { packMaterial } from './ground-pack.js';

self.onmessage = async (ev) => {
  const { id, urls, sizeC, sizeN } = ev.data;
  if (id === undefined) { self.postMessage({ ready: true, offscreen: typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap === 'function' }); return; }
  try {
    const r = await packMaterial(urls, sizeC, sizeN);
    self.postMessage({ id, ...r }, [r.color.buffer, r.nr.buffer]);
  } catch (err) {
    self.postMessage({ id, error: String(err?.message || err) });
  }
};
