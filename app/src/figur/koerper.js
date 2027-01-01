// Wo steht der Mensch auf dem Foto? 33 Körperpunkte und sein Umriss, nur auf dem Gerät (MediaPipe Pose, Apache-2.0). Danach rechnet der Hintergrundfaden die Kleidung in das Bild der Figur um.
// Aus dem Foto bleibt nur dieses Stoffbild. Nackte Haut an Brust, Bauch, Hüfte und Oberschenkeln wird nie übernommen; dort steht immer Stoff (stoff.js).
import { kleiner } from './foto.js';
import { hex } from './malen.js';
import { Erkenner } from './marken.js';
import { rechne } from './rechnen.js';
export class Koerper extends Erkenner {
  constructor() { super({ paket: 'koerper', skript: 'pose.js', klasse: 'Pose', optionen: { staticImageMode: true, modelComplexity: 1, smoothLandmarks: false, enableSegmentation: true, smoothSegmentation: false, minDetectionConfidence: 0.35 } }); }
  /** @returns {{ b, h, p: [[x, y, sicher]], m: Uint8Array Umriss 0…255 } | null} */
  async finde(bild) {
    const D = this.rahmen.contentDocument, c = D.createElement('canvas'), b = bild.width, h = bild.height; c.width = b; c.height = h; c.getContext('2d').drawImage(bild, 0, 0);
    const e = await this._frist(new Promise((ja, nein) => { this._ja = (r) => { try { const L = r.poseLandmarks; if (!L?.length) { ja(null); return; } let m = null; if (r.segmentationMask) { const q = D.createElement('canvas'); q.width = b; q.height = h; const g = q.getContext('2d', { willReadFrequently: true }); g.drawImage(r.segmentationMask, 0, 0, b, h); const d = g.getImageData(0, 0, b, h).data; m = new Uint8Array(b * h); for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] < 255 ? d[i * 4 + 3] : d[i * 4]; q.width = q.height = 0; } ja({ b, h, m, p: Array.from(L, (x) => [x.x * b, x.y * h, x.visibility ?? 1]) }); } catch (x) { nein(x); } }; Promise.resolve(this.F.send({ image: c })).catch(nein); }), 45000, 'Die Erkennung hat zu lange gebraucht'); c.width = c.height = 0; return e;
  }
}
const schneide = (c, x, y, b, h) => { const z = document.createElement('canvas'); z.width = b; z.height = h; z.getContext('2d').drawImage(c, x, y, b, h, 0, 0, b, h); return z; };
/**
 * @param foto { bild: canvas }  b: Beschreibung der Figur (Form, Hautton)  gesicht: Gesichtspunkte desselben Fotos oder null
 * @returns {{ stoff: JPEG|null, foto: { oben, hose }, farben: { oben?, hose?, schuhe? }, hinweise: [Text] } | null} null: kein Mensch gefunden
 */
export async function kleidVomFoto(foto, b, { gesicht = null } = {}) {
  let c = foto.bild; if (gesicht) { /* stehen mehrere Menschen im Bild, zählt der mit dem gewählten Gesicht */ let x0 = 1e9, x1 = -1e9, y0 = 1e9; for (const [x, y] of gesicht) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); } const br = x1 - x0, m = (x0 + x1) / 2, X0 = Math.max(0, Math.floor(m - br * 4)), X1 = Math.min(c.width, Math.ceil(m + br * 4)), Y0 = Math.max(0, Math.floor(y0 - br * 1.2)); c = schneide(c, X0, Y0, X1 - X0, c.height - Y0); } c = kleiner(c, 2000);
  const k = kleiner(c, 1280), e = new Koerper(); let r; try { await e.oeffne(); r = await e.finde(k); } finally { e.schliesse(); } if (!r || !r.m) return null;
  const s = c.width / r.b; let x0 = r.b, x1 = 0, y0 = r.h, y1 = 0; for (let y = 0; y < r.h; y++) for (let x = 0; x < r.b; x++) if (r.m[y * r.b + x] > 128) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 - x0 < 30 || y1 - y0 < 60) return null;
  const X = Math.floor(x0 * s), Y = Math.floor(y0 * s), B = Math.min(c.width - X, Math.ceil((x1 - x0 + 1) * s)), H = Math.min(c.height - Y, Math.ceil((y1 - y0 + 1) * s)), d = c.getContext('2d', { willReadFrequently: true }).getImageData(X, Y, B, H).data;
  return rechne('stoff', { form: b.form, foto: { b: B, h: H, d, m: r.m, mb: r.b, mh: r.h, X, Y, s }, p: r.p.map(([x, y, q]) => [x * s - X, y * s - Y, q]), haut: hex(b.haut || '#c99b80') }, [d.buffer, r.m.buffer]);
}
