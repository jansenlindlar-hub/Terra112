// Eigener PNG-Decoder (8 Bit, nicht interlaced) – bewusst ohne Canvas.
// Grund: Höhenkacheln sind Zahlen, keine Bilder. Manche Browser verrauschen
// beim Auslesen eines Canvas absichtlich einzelne Pixel (Schutz vor
// Fingerprinting); bei Terrarium-Höhen wären das Sprünge von 256 Metern.
// Hier werden die Bytes exakt so gelesen, wie sie in der Datei stehen.

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

/**
 * @param {ArrayBuffer} buffer
 * @returns {Promise<{width, height, channels, colorType, palette, data: Uint8Array}>}
 */
export async function decodePNG(buffer) {
  const u8 = new Uint8Array(buffer);
  for (let i = 0; i < 8; i++) if (u8[i] !== SIGNATURE[i]) throw new Error('kein PNG');
  const view = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let pos = 8, width = 0, height = 0, depth = 0, colorType = 0, interlace = 0, palette = null;
  const idat = [];
  while (pos + 8 <= u8.length) {
    const len = view.getUint32(pos);
    const type = String.fromCharCode(u8[pos + 4], u8[pos + 5], u8[pos + 6], u8[pos + 7]);
    const start = pos + 8;
    if (type === 'IHDR') {
      width = view.getUint32(start); height = view.getUint32(start + 4);
      depth = u8[start + 8]; colorType = u8[start + 9]; interlace = u8[start + 12];
    } else if (type === 'PLTE') palette = u8.subarray(start, start + len);
    else if (type === 'IDAT') idat.push(u8.subarray(start, start + len));
    else if (type === 'IEND') break;
    pos = start + len + 4;
  }
  const channels = colorType === 2 ? 3 : colorType === 6 ? 4 : colorType === 4 ? 2 : 1;
  if (depth !== 8 || interlace !== 0 || ![0, 2, 3, 4, 6].includes(colorType)) throw new Error('PNG-Variante nicht unterstützt');
  if (typeof DecompressionStream === 'undefined') throw new Error('kein DecompressionStream');

  const stream = new Blob(idat).stream().pipeThrough(new DecompressionStream('deflate'));
  const raw = new Uint8Array(await new Response(stream).arrayBuffer());
  const stride = width * channels;
  if (raw.length < (stride + 1) * height) throw new Error('PNG unvollständig');
  const data = new Uint8Array(stride * height);
  let rp = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[rp++];
    const o = y * stride, prev = o - stride;
    if (filter === 0) { data.set(raw.subarray(rp, rp + stride), o); rp += stride; continue; }
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? data[o + x - channels] : 0;
      const b = y > 0 ? data[prev + x] : 0;
      let v = raw[rp++];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) {
        const c = x >= channels && y > 0 ? data[prev + x - channels] : 0;
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      data[o + x] = v;
    }
  }
  return { width, height, channels, colorType, palette, data };
}

/** Beliebige Bytes, die als PNG verpackt wurden (4 Byte Länge + Inhalt in den RGB-Kanälen). */
export async function unwrapPNG(buffer) {
  const png = await decodePNG(buffer);
  if (png.colorType !== 2) throw new Error('verpackte Daten erwarten RGB');
  const d = png.data;
  const len = d[0] | (d[1] << 8) | (d[2] << 16) | (d[3] * 16777216);
  if (len > d.length - 4) throw new Error('verpackte Daten beschädigt');
  return d.slice(4, 4 + len).buffer;
}
