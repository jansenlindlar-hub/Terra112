// Liest die Höhenbilder der Fühlplatten. Grau, verlustfrei: Jedes Gerät liest dieselben Zahlen.
import { nimmRelief, relief0 } from './stoffe.js';
const ORT = new URL('../../../assets/library/gespuer/', import.meta.url), warten = new Map();
export const NAMEN = ['glatt', 'rau', 'tuch', 'nassholz', 'pocken', 'algen', 'stein', 'schale'];
/** @returns {Promise<boolean>} */
export function lade(name) { if (relief0(name)) return Promise.resolve(true); if (!warten.has(name)) warten.set(name, (async () => { try { const r = await fetch(new URL(`${name}-h.png`, ORT)); if (!r.ok) throw new Error(String(r.status)); const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(b.width, b.height) : Object.assign(document.createElement('canvas'), { width: b.width, height: b.height }), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); const P = x.getImageData(0, 0, b.width, b.height).data, D = new Uint8Array(b.width * b.height); for (let i = 0; i < D.length; i++) D[i] = P[i * 4]; nimmRelief(name, { b: b.width, h: b.height, D }); b.close?.(); return true; } catch (e) { console.info('[gespuer] Relief', name, e?.message || e); warten.delete(name); return false; } })()); return warten.get(name); }
/** Alles, was ein Tastfeld braucht */
export const ladeFeld = (F) => Promise.all([...new Set(F.zonen.map((z) => z[2]).filter((s) => NAMEN.includes(s)))].concat(F.muschel ? ['schale'] : []).map(lade)).then((L) => L.every(Boolean));
export const url = (datei) => new URL(datei, ORT).href;
