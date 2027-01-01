// Speicherbuch: wie viel Grafikspeicher TERRA gerade belegt, mitgezählt an den Stellen, an denen er geholt und zurückgegeben wird.
//
// Der Browser verrät das nicht, und Safari beendet eine Seite ohne Vorwarnung, wenn es zu viel wird. Darum zählt TERRA selbst: jede Textur mit ihren
// Verkleinerungen, jeder Puffer, jedes Zwischenbild, dazu die Leinwand. Was der Treiber zusätzlich hält (Schattierer, Kopien während des Hochladens), fehlt; die
// Zahl ist also eine Untergrenze. Sie steht im Gerätebericht (Einstellungen), und nach einem Absturz zeigt sie, ob der Speicher schuld war.
//
// Gezählt wird nur, wenn etwas angelegt oder gelöscht wird, nicht beim Zeichnen. Im laufenden Bild kostet das nichts.

const B = { 0x8229: 1, 0x822b: 2, 0x8051: 3, 0x8058: 4, 0x8c43: 4, 0x8c41: 3, 0x822d: 2, 0x822f: 4, 0x881a: 8, 0x881b: 6, 0x822e: 4, 0x8230: 8, 0x8814: 16, 0x8c3a: 4, 0x8c3d: 4, 0x8059: 4, 0x81a5: 2, 0x81a6: 4, 0x8cac: 4, 0x88f0: 4, 0x8cad: 8, 0x8d62: 2, 0x8d70: 16, 0x8d76: 8, 0x8d7c: 4, 0x8231: 1, 0x8232: 1, 0x8233: 2, 0x8234: 2, 0x8235: 4, 0x8236: 4, 0x1908: 4, 0x1907: 3, 0x1903: 1, 0x8227: 2, 0x1902: 4 };
const ASTC = [[4, 4], [5, 4], [5, 5], [6, 5], [6, 6], [8, 5], [8, 6], [8, 8], [10, 5], [10, 6], [10, 8], [10, 10], [12, 10], [12, 12]];
const je = (f) => { if (B[f]) return B[f]; const a = ASTC[f - 0x93b0] || ASTC[f - 0x93d0]; return a ? 16 / (a[0] * a[1]) : f >= 0x9274 && f <= 0x9277 ? 0.5 : f >= 0x9278 && f <= 0x9279 ? 1 : 4; };

export class Speicherbuch {
  /** @param {WebGL2RenderingContext} gl */
  constructor(gl) {
    this.gl = gl; this.texturen = this.puffer = this.bilder = 0; this.spitze = 0;
    const T = new WeakMap(), P = new WeakMap(), R = new WeakMap(), an = new Map(); let einheit = 0, rb = null; const puf = new Map(), ich = this;
    const um = (k, vor, nach) => { const alt = gl[k]; if (!alt) return; gl[k] = function (...a) { vor?.(...a); const r = alt.apply(gl, a); nach?.(...a); return r; }; };
    const setz = (M, x, b, feld) => { if (!x) return; ich[feld] += b - (M.get(x) || 0); if (b) M.set(x, b); else M.delete(x); const s = ich.texturen + ich.puffer + ich.bilder; if (s > ich.spitze) ich.spitze = s; };
    const akt = (t) => an.get(einheit * 65536 + (t >= 0x8515 && t <= 0x851a ? 0x8513 : t)), stufen = (w, h, l, d, drei) => { let s = 0; for (let i = 0; i < l; i++) s += Math.max(1, w >> i) * Math.max(1, h >> i) * (drei ? Math.max(1, d >> i) : d); return s; };
    um('activeTexture', (u) => { einheit = u - gl.TEXTURE0; }); um('bindTexture', (t, x) => { an.set(einheit * 65536 + t, x); });
    const verkleinert = new WeakSet(), voll = (t, l) => { const x = akt(t); if (x && l > 1) verkleinert.add(x); return x; };      // hier ist der Platz für alle Verkleinerungen schon mitgezählt
    um('texStorage2D', (t, l, f, w, h) => setz(T, voll(t, l), stufen(w, h, l, 1) * je(f) * (t === gl.TEXTURE_CUBE_MAP ? 6 : 1), 'texturen'));
    um('texStorage3D', (t, l, f, w, h, d) => setz(T, voll(t, l), stufen(w, h, l, d, t === gl.TEXTURE_3D) * je(f), 'texturen'));
    um('texImage2D', (t, l, f, ...r) => { if (l) return; const q = r[2], w = r.length >= 6 ? r[0] : q?.width || q?.videoWidth || 0, h = r.length >= 6 ? r[1] : q?.height || q?.videoHeight || 0; setz(T, akt(t), w * h * je(f) * (t >= 0x8515 && t <= 0x851a ? 6 : 1), 'texturen'); });
    um('texImage3D', (t, l, f, w, h, d) => { if (!l) setz(T, akt(t), w * h * d * je(f), 'texturen'); });
    um('compressedTexImage2D', (t, l, f, w, h) => { if (!l) setz(T, akt(t), w * h * je(f) * 4 / 3, 'texturen'); });
    um('generateMipmap', (t) => { const x = akt(t); if (x && !verkleinert.has(x) && T.get(x)) { verkleinert.add(x); setz(T, x, T.get(x) * 4 / 3, 'texturen'); } });
    um('deleteTexture', (x) => { setz(T, x, 0, 'texturen'); for (const [k, v] of an) if (v === x) an.delete(k); });
    um('bindBuffer', (t, x) => { puf.set(t, x); }); um('bufferData', (t, d) => setz(P, puf.get(t), typeof d === 'number' ? d : d?.byteLength || 0, 'puffer')); um('deleteBuffer', (x) => setz(P, x, 0, 'puffer'));
    um('bindRenderbuffer', (t, x) => { rb = x; }); um('renderbufferStorage', (t, f, w, h) => setz(R, rb, w * h * je(f), 'bilder')); um('renderbufferStorageMultisample', (t, s, f, w, h) => setz(R, rb, w * h * je(f) * Math.max(1, s), 'bilder')); um('deleteRenderbuffer', (x) => setz(R, x, 0, 'bilder'));
  }
  /** Die Leinwand: drei Bilder im Wechsel, dazu Kantenglättung und Tiefe, wenn sie welche hat */
  get leinwand() { const gl = this.gl, a = gl.getContextAttributes?.() || {}, n = gl.drawingBufferWidth * gl.drawingBufferHeight; return n * 12 + (a.antialias ? n * 16 : 0) + (a.depth || a.stencil ? n * (a.antialias ? 16 : 4) : 0); }
  /** @returns {number} Megabyte */
  get mb() { return (this.texturen + this.puffer + this.bilder + this.leinwand) / 1048576; }
  stand() { const m = (b) => Math.round(b / 1048576); return { ges: Math.round(this.mb), texturen: m(this.texturen), netze: m(this.puffer), zwischen: m(this.bilder), leinwand: m(this.leinwand), spitze: m(this.spitze + this.leinwand) }; }
}
