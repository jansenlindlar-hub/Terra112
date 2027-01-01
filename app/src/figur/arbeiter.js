// Rechnet Figuren im Hintergrund, damit das Bild nicht stockt. Bekommt Gesichtspunkte und Bildausschnitte, gibt Zahlen und Bilder zurück. Kein Netz außer dem Baustein „Grundfigur“, wenn er noch nicht auf dem Gerät liegt.
import { passe } from './anpassen.js';
import { baue } from './bauen.js';
import { lade } from './grund.js';
import { haut } from './haut.js';
import { Bild, jpeg } from './malen.js';
import { augenrauheit, kopfrelief, stoffwerk } from './relief.js';
import { packeBild } from './astc.js';
import { alsGlb } from './schreiben.js';
import { druck as alsDruck } from './druck.js';
import { stoff as stoffVomFoto } from './stoff.js';
const bildVon = async (blob, n) => { const im = await createImageBitmap(blob), b = n || im.width, c = new OffscreenCanvas(b, b), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, b, b); im.close?.(); const B = Object.assign(Object.create(Bild.prototype), { b, h: b, d: g.getImageData(0, 0, b, b).data, voll: new Uint8Array(b * b).fill(1) }); c.width = c.height = 0; return B; };
const png = async (B) => { const c = new OffscreenCanvas(B.b, B.h); c.getContext('2d').putImageData(new ImageData(B.d, B.b, B.h), 0, 0); return new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()); };
/** Haar: Farbe und Deckkraft als zwei JPEG, so braucht es ein Zehntel des Platzes */
const getrennt = async (B, guete) => { const F = new Bild(B.b, B.h), A = new Bild(B.b, B.h); for (let i = 0; i < B.d.length; i += 4) { F.d[i] = B.d[i]; F.d[i + 1] = B.d[i + 1]; F.d[i + 2] = B.d[i + 2]; F.d[i + 3] = 255; A.d[i] = A.d[i + 1] = A.d[i + 2] = B.d[i + 3]; A.d[i + 3] = 255; } return [await jpeg(F, guete), await jpeg(A, 0.9)]; };
/** Stoff vom Foto braucht ein großes Bild, sein Relief nicht */
const halb = (B) => { if (B.b <= 1024) return B; const n = B.b >> 1, H = new Bild(n); if (B.art) H.art = new Uint8Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, j = y * 2 * B.b + x * 2; for (let c = 0; c < 4; c++) H.d[i * 4 + c] = (B.d[j * 4 + c] + B.d[(j + 1) * 4 + c] + B.d[(j + B.b) * 4 + c] + B.d[(j + B.b + 1) * 4 + c]) / 4; if (H.art) H.art[i] = B.art[j]; } return H; };
const gewebe = async (s, b) => (s && (b.kleid?.foto?.oben || b.kleid?.foto?.hose) ? bildVon(new Blob([s], { type: 'image/jpeg' }), 2048) : null);
const TUN = {
  /** Irgendein Bild als Stoff */
  async druck({ form, foto, n, nur, alt }) { const G = await lade(), r = alsDruck(G, form, foto, { n, nur, alt: alt ? { foto: alt.foto, bild: await bildVon(new Blob([alt.stoff], { type: 'image/jpeg' }), n) } : null }); return { stoff: await jpeg(r.bild, 0.9), foto: r.foto, farben: r.farben, hinweise: r.hinweise, mess: r.mess, schnitt: r.schnitt }; },
  async stoff({ form, foto, p, haut: h, n, nur, stueck, pruefe, messen, aermel, bein, alt, seite, hinten }) { const G = await lade(), r = stoffVomFoto(G, form, foto, p, { haut: h, n, nur, stueck, pruefe, messen, aermel, bein, seite, hinten, alt: alt ? { foto: alt.foto, bild: await bildVon(new Blob([alt.stoff], { type: 'image/jpeg' }), n || 2048) } : null }); return { stoff: r.bild ? await jpeg(r.bild, 0.88) : null, foto: r.foto, farben: r.farben, hinweise: r.hinweise, mess: r.mess, schnitt: r.schnitt, leib: r.leib, dazu: { arm: r.arm, hand: r.hand, kragen: r.kragen, stiefel: r.stiefel, muster: r.muster, schuh: r.schuh } }; },
  async passe({ bilder, brennweite, fest = null }) { const G = await lade(), t = performance.now(), e = passe(G, bilder, { brennweite, fest }); return { ...e, ms: performance.now() - t }; },
  async haut({ form, fotos, o }) { const G = await lade(), t = performance.now(), H = haut(G, form, fotos, o), blob = await jpeg(H.bild, 0.92); return { gesicht: blob, haut: H.haut, lippen: H.lippen, augen: H.augen, haar: H.haar, ansatz: H.ansatz, anteil: H.anteil, gespiegelt: H.gespiegelt, ms: performance.now() - t }; },
  /** Für TERRA: Netz ohne Bilder, dazu die Bilder einzeln */
  async baue({ b, gesicht, stoff = null, groesse = 1024, packen = false }) {
    const G = await lade(), t = performance.now(), F = baue(G, b, { gesicht: gesicht ? await bildVon(new Blob([gesicht], { type: 'image/jpeg' }), groesse) : null, groesse, stoff: await gewebe(stoff, b) }), glb = alsGlb({ ...F, bilder: {}, meta: G.meta, terra: F.terra }), bilder = {}, lege = async (name, B, q) => { bilder[name] = packen ? packeBild(B, name.endsWith('-color')) : await jpeg(B, q); };
    const W = stoffwerk(F.bilder.body, halb(F.bilder.body), b.kleid || {}); await lege('body-normal', W.normal, 0.88); await lege('body-rough', W.rau, 0.9);
    for (const k in F.bilder) { if (k === 'hair') { const [f, a] = await getrennt(F.bilder[k], 0.9); if (packen) { const n = F.bilder[k].b; await lege('hair-color', await bildVon(new Blob([f], { type: 'image/jpeg' }), n)); await lege('hair-alpha', await bildVon(new Blob([a], { type: 'image/jpeg' }), n)); } else [bilder['hair-color'], bilder['hair-alpha']] = [f, a]; } else await lege(`${k}-color`, F.bilder[k], 0.9); if (k !== 'head') F.bilder[k] = null; }
    const K = kopfrelief(G, F.bilder.head, b.haar?.ansatz); await lege('head-normal', K.normal, 0.9); await lege('head-rough', K.rau, 0.8); await lege('gear-rough', augenrauheit(), 0.95); return { glb, bilder, hoehe: F.hoehe, dreiecke: F.teile.reduce((a, x) => a + x.T.length / 3, 0), ms: performance.now() - t };
  },
  /** Für andere Programme: eine Datei mit allem */
  async datei({ b, gesicht, stoff = null, groesse = 1024, name = 'Figur', clips = [] }) { const G = await lade(), F = baue(G, b, { gesicht: gesicht ? await bildVon(new Blob([gesicht], { type: 'image/jpeg' }), groesse) : null, groesse, stoff: await gewebe(stoff, b) }), bilder = {}, W = stoffwerk(F.bilder.body, halb(F.bilder.body), b.kleid || {}); for (const k in F.bilder) bilder[k] = k === 'hair' ? await png(F.bilder[k]) : await jpeg(F.bilder[k], 0.92); const K = kopfrelief(G, F.bilder.head, b.haar?.ansatz); bilder['head-normal'] = await jpeg(K.normal, 0.9); bilder['head-rau'] = await jpeg(K.rau, 0.8); bilder['body-normal'] = await jpeg(W.normal, 0.88); bilder['gear-rau'] = await jpeg(augenrauheit(), 0.95); for (const t of F.teile) { if (bilder[`${t.name}-normal`]) t.relief = `${t.name}-normal`; if (bilder[`${t.name}-rau`]) t.rauheit = `${t.name}-rau`; } return { glb: alsGlb({ ...F, bilder, meta: G.meta, terra: F.terra, name, clips }), hoehe: F.hoehe }; },
};
self.onmessage = async ({ data: { nr, was, ...o } }) => { try { const r = await TUN[was](o), T = []; const samm = (x) => { if (x instanceof Uint8Array) T.push(x.buffer); else if (x && typeof x === 'object' && !ArrayBuffer.isView(x)) Object.values(x).forEach(samm); }; samm(r); self.postMessage({ nr, r }, [...new Set(T)]); } catch (e) { self.postMessage({ nr, fehler: String(e?.message || e) }); } };
