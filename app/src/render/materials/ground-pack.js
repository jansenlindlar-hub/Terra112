// Bilder eines Bodenmaterials dekodieren und in die Lagen der beiden Bodentexturen packen.
// Ohne three.js: läuft im Worker (ground-pack-worker.js), notfalls im Hauptthread.
//
// Aus der Bibliothek kommen je Material drei JPEGs: color (sRGB), normal (OpenGL-Konvention)
// und arh (R Verdeckung, G Rauheit, B Höhe). Der Shader liest daraus zwei Lagen:
//   Farbe   rgb = Farbe (sRGB)        a = Höhe
//   Relief  rg  = Normale             b = Rauheit   a = Verdeckung
// So genügen zwei Abfragen je Material und Bildpunkt.

const contexts = new Map();

function pixels(bitmap, size) {
  let ctx = contexts.get(size);
  if (!ctx) {
    const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(size, size) : Object.assign(document.createElement('canvas'), { width: size, height: size });
    ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    contexts.set(size, ctx);
  }
  ctx.drawImage(bitmap, 0, 0, size, size);
  return ctx.getImageData(0, 0, size, size).data;
}

async function bitmap(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${url}`);
  const blob = await res.blob();
  try { return await createImageBitmap(blob, { colorSpaceConversion: 'none' }); } catch { return createImageBitmap(blob); }
}

const LINEAR = new Float32Array(256);
for (let i = 0; i < 256; i++) { const s = i / 255; LINEAR[i] = s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); }

/**
 * @param {{color: string, normal: string, arh: string}} urls
 * @param {number} sizeC Kantenlänge der Farblage, @param {number} sizeN der Relieflage
 * @returns {Promise<{color: Uint8Array, nr: Uint8Array, avg: number[], rough: number}>}
 *   avg = mittlere Farbe (linear), rough = mittlere Rauheit – beides für die Ferne, wo die Kachelung verblasst
 */
export async function packMaterial(urls, sizeC, sizeN) {
  const [bc, bn, ba] = await Promise.all([bitmap(urls.color), bitmap(urls.normal), bitmap(urls.arh)]);
  const nC = sizeC * sizeC, nN = sizeN * sizeN;
  const color = new Uint8Array(nC * 4), nr = new Uint8Array(nN * 4);

  let px = pixels(bc, sizeC);
  color.set(px);
  let r = 0, g = 0, b = 0;
  for (let i = 0; i < px.length; i += 16) { r += LINEAR[px[i]]; g += LINEAR[px[i + 1]]; b += LINEAR[px[i + 2]]; }   // jedes vierte Pixel genügt
  const k = 4 / nC;

  const arhC = pixels(ba, sizeC);
  for (let i = 0; i < nC; i++) color[i * 4 + 3] = arhC[i * 4 + 2];

  px = pixels(bn, sizeN);
  for (let i = 0; i < nN; i++) { nr[i * 4] = px[i * 4]; nr[i * 4 + 1] = px[i * 4 + 1]; }
  const arhN = sizeN === sizeC ? arhC : pixels(ba, sizeN);
  let rough = 0;
  for (let i = 0; i < nN; i++) { const q = arhN[i * 4 + 1]; nr[i * 4 + 2] = q; nr[i * 4 + 3] = arhN[i * 4]; rough += q; }

  bc.close?.(); bn.close?.(); ba.close?.();
  return { color, nr, avg: [r * k, g * k, b * k], rough: rough / nN / 255 };
}
