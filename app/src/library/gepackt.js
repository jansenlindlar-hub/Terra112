// Gepackte Bilder: so, wie die Grafikkarte sie liest (ASTC).
//
// Ein Bild braucht ungepackt vier Byte je Punkt, mit allen Verkleinerungen ein Drittel mehr. Auf einem Telefon reicht der Grafikspeicher dann nur für halbe Auflösungen, und in einer
// Stadt war er ganz voll. Gepackt ist es ein halbes bis ein Byte je Punkt, und die Grafikkarte entpackt beim Zeichnen selbst. Die Dateien entstehen vorher am Rechner
// (tools/packen/erde.py, tools/unten/astc.py, tools/flaechen/flaechen.py); im Spiel wird nichts gepackt. Liest ein Gerät diese Packung nicht, bleibt alles bei den Bildern in JPEG und WebP.
//
// Aufbau einer Datei, lauter Zahlen zu 32 Bit: Kennung, Fassung, Zahl der Bilder; je Bild
//   Fassung 1  Blockbreite, Blockhöhe, Kante, Stufen, Beginn, Länge
//   Fassung 2  Block, Breite, Höhe, Stufen, Beginn, Länge, Farbraum (1: sRGB)

import * as THREE from '../../vendor/three.min.js';

const KENN = 0x43545341, PACK = { 4: 0x93b0, 5: 0x93b2, 6: 0x93b4, 8: 0x93b7 };
const FORM = { 4: THREE.RGBA_ASTC_4x4_Format, 5: THREE.RGBA_ASTC_5x5_Format, 6: THREE.RGBA_ASTC_6x6_Format, 8: THREE.RGBA_ASTC_8x8_Format };
/** [Block, erwartete Farbe]: ein einfarbiger Block, 6 × 6, gerechnet mit dem Werkzeug von Arm */
const PROBE = [[252, 253, 255, 255, 255, 255, 255, 255, 0, 64, 0, 192, 0, 128, 255, 255], [64, 192, 128, 255]];

let packt = null;
/**
 * Liest dieses Gerät ASTC, auch in einem Bildstapel, und stimmen die Farben? Einmal gemessen auf einer eigenen, winzigen Leinwand. Wer danach selbst gepackte Bilder anlegt, gibt seinen
 * renderer mit: Jede Leinwand muss die Erweiterung einmal selbst anfordern, sonst lehnt sie die Formate ab
 */
export function packung(renderer = null) {
  const an = !renderer || !!renderer.getContext().getExtension('WEBGL_compressed_texture_astc'); if (packt !== null) return packt && an; packt = false; try {
    if (!an) return packt; const c = document.createElement('canvas'); c.width = c.height = 4; const gl = c.getContext('webgl2', { antialias: false }); if (!gl?.getExtension('WEBGL_compressed_texture_astc')) return packt;
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, PACK[6], 12, 12, 2); const b = new Uint8Array(64); for (let i = 0; i < 4; i++) b.set(PROBE[0], i * 16); gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 1, 12, 12, 1, PACK[6], b); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    const s = (a, q) => { const x = gl.createShader(a); gl.shaderSource(x, q); gl.compileShader(x); return x; }, p = gl.createProgram(); gl.attachShader(p, s(gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }')); gl.attachShader(p, s(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float; precision highp sampler2DArray; uniform sampler2DArray t; out vec4 o; void main() { o = texture(t, vec3(0.5, 0.5, 1.0)); }')); gl.linkProgram(p); gl.useProgram(p); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const o = new Uint8Array(4); gl.readPixels(1, 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, o); packt = !gl.getError() && PROBE[1].every((v, i) => Math.abs(v - o[i]) <= 3); gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { packt = false; } return packt;
}

/** Kopf einer gepackten Datei: je Bild { b: Blockbreite, kante: Breite, hoch: Höhe, stufen, srgb, d: Bytes } */
export function leseGepackt(A) {
  const k = new Uint32Array(A, 0, 3), v = k[1]; if (k[0] !== KENN || (v !== 1 && v !== 2)) throw new Error('fremde Bilddatei'); const n = v === 1 ? 6 : 7, h = new Uint32Array(A, 12, n * k[2]);
  return Array.from({ length: k[2] }, (_, i) => { const q = h.subarray(i * n, i * n + n), z = { b: q[0], kante: v === 1 ? q[2] : q[1], hoch: q[2], stufen: q[3], srgb: v === 2 && q[6] === 1, d: new Uint8Array(A, q[4], q[5]) }; let s = 0; for (let m = 0; m < z.stufen; m++) s += bytes(z, m); if (s !== q[5]) throw new Error('Bilddatei unvollständig'); return z; });
}
const bytes = (q, m) => Math.ceil(Math.max(1, q.kante >> m) / q.b) * Math.ceil(Math.max(1, q.hoch >> m) / q.b) * 16;

/** Platz auf der Grafikkarte für zahl gepackte Bilder */
function anlegen(renderer, kante, zahl, block, an, wrap, srgb) {
  const gl = renderer.getContext(), st = renderer.state, roh = gl.createTexture(), stufen = Math.log2(kante) + 1; st.bindTexture(gl.TEXTURE_2D_ARRAY, roh); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, stufen, PACK[block] + (srgb ? 0x20 : 0), kante, kante, zahl);
  for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap === THREE.RepeatWrapping ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, wrap === THREE.RepeatWrapping ? gl.REPEAT : gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, a, b); const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x && an > 1) gl.texParameterf(gl.TEXTURE_2D_ARRAY, x.TEXTURE_MAX_ANISOTROPY_EXT, an);
  st.unbindTexture(); return roh;
}
/** Ein Bildstapel, der gepackte Bilder aufnimmt */
export function packStapel(renderer, kante, zahl, block, an, wrap = THREE.RepeatWrapping, srgb = false) {
  const t = new THREE.DataArrayTexture(null, 1, 1, 1), P = renderer.properties.get(t); P.__webglTexture = anlegen(renderer, kante, zahl, block, an, wrap, srgb); P.__webglInit = true; t.version = 0; P.__version = 0;
  t.addEventListener('dispose', () => { const q = renderer.properties.get(t); if (q.__webglTexture) renderer.getContext().deleteTexture(q.__webglTexture); renderer.properties.remove(t); }); t.gepackt = block; t.kante = kante; t.srgb = srgb; t.plaetze = zahl; t.art = [an, wrap]; return t;
}
/** Derselbe Stapel mit mehr oder weniger Plätzen, danach leer. Die Textur bleibt dasselbe Objekt, nur ihr Speicher wird getauscht: Jeder Stoff, der sie trägt, gilt weiter */
export function stapelWeite(renderer, t, zahl) { const P = renderer.properties.get(t), alt = P.__webglTexture; P.__webglTexture = anlegen(renderer, t.kante, zahl, t.gepackt, ...t.art, t.srgb); t.plaetze = zahl; if (alt) renderer.getContext().deleteTexture(alt); }
/** Legt ein gepacktes Bild mit allen Verkleinerungen auf eine Lage. Ist der Stapel kleiner, fallen die großen Stufen weg */
export function legeGepackt(renderer, t, lage, q) { const gl = renderer.getContext(), st = renderer.state; let ab = 0, s = q.kante, z = 0; st.bindTexture(gl.TEXTURE_2D_ARRAY, renderer.properties.get(t).__webglTexture); for (let k = 0; k < q.stufen; k++, s >>= 1) { const n = Math.ceil(s / q.b) ** 2 * 16; if (s <= t.kante) gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, z++, 0, 0, lage, s, s, 1, PACK[q.b] + (t.srgb ? 0x20 : 0), q.d.subarray(ab, ab + n)); ab += n; } st.unbindTexture(); }

/** Eine gepackte Datei holen. @param {string|Blob} quelle @returns {Promise<object[]>} ihre Bilder (leseGepackt) */
export async function holeGepackt(quelle) { if (quelle instanceof Blob) return leseGepackt(await quelle.arrayBuffer()); const r = await fetch(quelle); if (!r.ok) throw new Error(`HTTP ${r.status}`); return leseGepackt(await r.arrayBuffer()); }

/** Ein einzelnes gepacktes Bild als Textur von three. Ohne Höchstmaß: auch mit vollen 2.048 Punkten braucht es weniger als vorher mit 1.024 */
export function gepackteTextur(q, { srgb = q.srgb, repeat = true, anisotropy = 4 } = {}) {
  const M = []; let ab = 0; for (let m = 0; m < q.stufen; m++) { const n = bytes(q, m); M.push({ data: q.d.subarray(ab, ab + n), width: Math.max(1, q.kante >> m), height: Math.max(1, q.hoch >> m) }); ab += n; }
  const t = new THREE.CompressedTexture(M, q.kante, q.hoch, FORM[q.b], THREE.UnsignedByteType), w = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = w; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = anisotropy; t.needsUpdate = true; return t;
}
