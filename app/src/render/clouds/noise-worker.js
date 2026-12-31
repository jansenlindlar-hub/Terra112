// Worker-Einstieg: rechnet die Rauschfelder der Wolken (siehe noise.js), damit der Start nicht stockt.
import { buildCloudNoise } from './noise.js';
self.onmessage = (ev) => {
  const r = buildCloudNoise(ev.data?.size || 64, ev.data?.mapSize || 256);
  self.postMessage(r, [r.shape.buffer, r.map.buffer]);
};
