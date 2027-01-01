// Kleidung vom Foto: Erst findet ein eigener Hintergrundfaden den Körper (haltung.js), dann rechnet die Figurenwerkstatt Stoff und Muster in das Bild der Figur um (stoff.js). Jeder Schritt gibt seinen Speicher zurück, bevor der nächste beginnt.
// Aus dem Foto bleibt nur dieses Stoffbild. Nackte Haut an Brust, Bauch, Hüfte und Oberschenkeln wird nie übernommen; dort steht immer Stoff.
import { datei } from '../pakete/pakete.js';
import { kleiner } from './foto.js';
import { hex } from './malen.js';
import { frei, rechne } from './rechnen.js';
const schneide = (c, x, y, b, h) => { const z = document.createElement('canvas'); z.width = b; z.height = h; z.getContext('2d').drawImage(c, x, y, b, h, 0, 0, b, h); return z; }, leer = (c) => { c.width = c.height = 0; };
async function haltung(bild, start) { const modell = await datei('koerper', 'koerper.onnx'), w = new Worker(new URL('./haltung.js', import.meta.url), { type: 'module', name: 'haltung' }); let u = 0; try { return await new Promise((ja, nein) => { u = setTimeout(() => nein(new Error('Die Erkennung hat zu lange gebraucht')), 60000); w.onmessage = ({ data }) => (data.fehler ? nein(new Error(data.fehler)) : ja(data.r)); w.onerror = (e) => { e.preventDefault?.(); nein(new Error(e.message || 'Der Körpererkenner ließ sich nicht starten')); }; w.postMessage({ bild, start, modell, basis: new URL('../../assets/library/stimme/', import.meta.url).href }, [bild.d.buffer, modell]); }); } finally { clearTimeout(u); w.terminate(); } }
/**
 * @param foto { bild: canvas }  b: Beschreibung der Figur (Form, Hautton)  gesicht: Gesichtspunkte desselben Fotos oder null  schonend: halbe Auflösung, wenn es dem Gerät schon einmal zu viel war
 * @returns {{ stoff: JPEG|null, foto: { oben, hose }, farben: { oben?, hose?, schuhe? }, hinweise: [Text] } | null} null: kein Mensch gefunden
 */
export async function kleidVomFoto(foto, b, { gesicht = null, schonend = false } = {}) {
  let c = foto.bild, kopf = null; if (gesicht) { /* stehen mehrere Menschen im Bild, zählt der mit dem gewählten Gesicht */ let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of gesicht) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const br = x1 - x0, m = (x0 + x1) / 2, X0 = Math.max(0, Math.floor(m - br * 4)), X1 = Math.min(c.width, Math.ceil(m + br * 4)), Y0 = Math.max(0, Math.floor(y0 - br * 1.2)); c = schneide(c, X0, Y0, X1 - X0, c.height - Y0); kopf = [(m - X0) / c.width, ((y0 + y1) / 2 - Y0) / c.width, (y1 - y0) / c.width]; }
  const eigen = c !== foto.bild, g = kleiner(c, schonend ? 1100 : 1800); if (g !== c && eigen) leer(c); c = g; const k = kleiner(c, 720), kb = k.width, kh = k.height, d0 = k.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, kb, kh).data; if (k !== c) leer(k);
  const r = await haltung({ b: kb, h: kh, d: d0 }, [...(kopf ? [[kopf[0] * kb, (kopf[1] + kopf[2] * 3.9) * kb, kopf[2] * 12]] : []), [kb / 2, kh / 2, Math.max(kb, kh)], [kb / 2, kh / 2, Math.min(kb, kh) * 1.15]]); const weg = () => { if (c !== foto.bild) leer(c); }; if (!r) { weg(); return null; } await new Promise((ja) => setTimeout(ja, 400));
  const s = c.width / r.b; let x0 = r.b, x1 = 0, y0 = r.h, y1 = 0; for (let y = 0; y < r.h; y++) for (let x = 0; x < r.b; x++) if (r.m[y * r.b + x] > 128) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 - x0 < 20 || y1 - y0 < 40) { weg(); return null; }
  const X = Math.floor(x0 * s), Y = Math.floor(y0 * s), B = Math.min(c.width - X, Math.ceil((x1 - x0 + 1) * s)), H = Math.min(c.height - Y, Math.ceil((y1 - y0 + 1) * s)), d = c.getContext('2d', { willReadFrequently: true }).getImageData(X, Y, B, H).data; weg();
  try { return await rechne('stoff', { form: b.form, foto: { b: B, h: H, d, m: r.m, mb: r.b, mh: r.h, X, Y, s }, p: r.p.map(([x, y, q]) => [x * s - X, y * s - Y, q]), haut: hex(b.haut || '#c99b80'), n: schonend ? 1024 : 2048 }, [d.buffer, r.m.buffer]); } finally { frei(); }
}
