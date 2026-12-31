// Kompakter Decoder für Mapbox Vector Tiles (Protobuf), zugeschnitten auf das,
// was TERRA braucht: nur gewünschte Ebenen, Geometrie als flache Zahlenlisten.
// Keine Abhängigkeiten – läuft im Worker.

class Reader {
  constructor(buf) { this.buf = buf; this.pos = 0; this.view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength); }

  varint() {
    const b = this.buf;
    let v = 0, shift = 0, byte;
    // Die ersten 28 Bit schnell per Bit-Operation, darüber per Multiplikation (bis 2^53).
    do {
      byte = b[this.pos++];
      if (shift < 28) v |= (byte & 0x7f) << shift;
      else v += (byte & 0x7f) * 2 ** shift;
      shift += 7;
    } while (byte >= 0x80 && shift < 70);
    return shift <= 28 ? v >>> 0 : v;
  }

  svarint() { const n = this.varint(); return n % 2 === 1 ? -(n + 1) / 2 : n / 2; }

  skip(wireType) {
    if (wireType === 0) { while (this.buf[this.pos++] >= 0x80); }
    else if (wireType === 2) this.pos += this.varint();
    else if (wireType === 5) this.pos += 4;
    else if (wireType === 1) this.pos += 8;
    else throw new Error('MVT: unbekannter Wire-Typ ' + wireType);
  }
}

const utf8 = new TextDecoder('utf-8');

function readValue(r, end) {
  let value = null;
  while (r.pos < end) {
    const tag = r.varint(), field = tag >> 3, wt = tag & 7;
    if (field === 1) { const len = r.varint(); value = utf8.decode(r.buf.subarray(r.pos, r.pos + len)); r.pos += len; }
    else if (field === 2) { value = r.view.getFloat32(r.pos, true); r.pos += 4; }
    else if (field === 3) { value = r.view.getFloat64(r.pos, true); r.pos += 8; }
    else if (field === 4 || field === 5) value = r.varint();
    else if (field === 6) value = r.svarint();
    else if (field === 7) value = r.varint() !== 0;
    else r.skip(wt);
  }
  return value;
}

function readGeometry(r, end, type) {
  // Befehle: 1 = MoveTo, 2 = LineTo, 7 = ClosePath; Parameter zickzack-kodierte Deltas.
  const parts = [];
  let cur = null, x = 0, y = 0, cmd = 0, count = 0;
  while (r.pos < end) {
    if (count === 0) { const c = r.varint(); cmd = c & 7; count = c >> 3; }
    count--;
    if (cmd === 1 || cmd === 2) {
      x += r.svarint(); y += r.svarint();
      if (cmd === 1) {
        if (type === 1) { parts.push(x, y); continue; }
        cur = [];
        parts.push(cur);
      }
      cur.push(x, y);
    } else if (cmd === 7) {
      // Ring bleibt offen gespeichert (erster Punkt wird nicht wiederholt).
    } else {
      throw new Error('MVT: unbekannter Geometriebefehl ' + cmd);
    }
  }
  return parts;
}

function readLayer(r, end, wanted) {
  const start = r.pos;
  const layer = { name: '', extent: 4096, features: [] };
  const keys = [], values = [], featureRanges = [];
  while (r.pos < end) {
    const tag = r.varint(), field = tag >> 3, wt = tag & 7;
    if (wt === 2) {
      const len = r.varint(), stop = r.pos + len;
      if (field === 1) {
        layer.name = utf8.decode(r.buf.subarray(r.pos, stop));
        if (wanted && !wanted.has(layer.name)) { r.pos = end; return null; }
      } else if (field === 2) featureRanges.push(r.pos, stop);
      else if (field === 3) keys.push(utf8.decode(r.buf.subarray(r.pos, stop)));
      else if (field === 4) values.push(readValue(r, stop));
      r.pos = stop;
    } else if (field === 5) layer.extent = r.varint();
    else if (field === 15) r.varint();
    else r.skip(wt);
  }
  void start;

  for (let i = 0; i < featureRanges.length; i += 2) {
    r.pos = featureRanges[i];
    const stop = featureRanges[i + 1];
    const f = { type: 0, props: {}, geom: null, id: 0 };
    let geomStart = -1, geomEnd = -1;
    while (r.pos < stop) {
      const tag = r.varint(), field = tag >> 3, wt = tag & 7;
      if (field === 1 && wt === 0) f.id = r.varint();
      else if (field === 2 && wt === 2) {
        const tEnd = r.varint() + r.pos;
        while (r.pos < tEnd) { const k = keys[r.varint()], v = values[r.varint()]; f.props[k] = v; }
      } else if (field === 3 && wt === 0) f.type = r.varint();
      else if (field === 4 && wt === 2) { const len = r.varint(); geomStart = r.pos; geomEnd = r.pos + len; r.pos = geomEnd; }
      else r.skip(wt);
    }
    if (geomStart >= 0 && f.type) {
      r.pos = geomStart;
      f.geom = readGeometry(r, geomEnd, f.type);
      layer.features.push(f);
    }
  }
  r.pos = end;
  return layer;
}

/**
 * Dekodiert eine Vektor-Kachel.
 * @param {ArrayBuffer|Uint8Array} data  rohe (entpackte) Protobuf-Daten
 * @param {Set<string>} [wanted]         nur diese Ebenen lesen
 * @returns {Object<string, {name, extent, features: Array<{type, props, geom}>}>}
 *   type 1: geom = [x0, y0, x1, y1, …] (Punkte)
 *   type 2: geom = [[x, y, …], …] (Linienzüge)
 *   type 3: geom = [[x, y, …], …] (Ringe; siehe groupRings)
 */
export function decodeMVT(data, wanted) {
  const r = new Reader(data instanceof Uint8Array ? data : new Uint8Array(data));
  const layers = {};
  const total = r.buf.length;
  while (r.pos < total) {
    const tag = r.varint(), field = tag >> 3, wt = tag & 7;
    if (field === 3 && wt === 2) {
      const end = r.varint() + r.pos;
      const layer = readLayer(r, end, wanted);
      if (layer) layers[layer.name] = layer;
      r.pos = end;
    } else r.skip(wt);
  }
  return layers;
}

/** Vorzeichenbehaftete Fläche eines Rings (flache Liste x, y, …). */
export function ringArea(ring) {
  let a = 0;
  const n = ring.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) a += ring[j] * ring[i + 1] - ring[i] * ring[j + 1];
  return a / 2;
}

/**
 * Ordnet die Ringe eines Polygon-Features zu Polygonen: [[außen, loch, …], …].
 * Laut MVT-Spezifikation hat der Außenring das Vorzeichen des ersten Rings,
 * Löcher das entgegengesetzte.
 */
export function groupRings(rings) {
  const polys = [];
  let sign = 0, cur = null;
  for (const ring of rings) {
    if (ring.length < 6) continue;
    const a = ringArea(ring);
    if (a === 0) continue;
    if (sign === 0) sign = a > 0 ? 1 : -1;
    if (a > 0 === sign > 0) { cur = [ring]; polys.push(cur); }
    else if (cur) cur.push(ring);
  }
  return polys;
}

/** Entpackt gzip-komprimierte Kacheln (manche Server liefern sie ohne Content-Encoding). */
export async function maybeGunzip(buffer) {
  const u8 = new Uint8Array(buffer);
  if (u8.length < 3 || u8[0] !== 0x1f || u8[1] !== 0x8b) return buffer;
  if (typeof DecompressionStream === 'undefined') throw new Error('gzip-Kachel, aber kein DecompressionStream');
  const stream = new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'));
  return await new Response(stream).arrayBuffer();
}
