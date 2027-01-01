// Echte Menschen und Tiere: Pakete laden, Knochen in Bilder übersetzen.
//
// Eine Gestalt ist ein Netz mit 23 bis 42 Knochen und ihrem Foto (tools/leute). Damit die Grafikkarte Dutzende zugleich bewegen kann, wird jede Haltung jeder Bewegung vorher ausgerechnet: ein Bild, dessen Zeilen die Augenblicke sind
// und dessen Spalten die Knochen (drei Bildpunkte je Knochen, eine 3 × 4-Matrix). Zwischen zwei Zeilen mischt die Grafikkarte von selbst. Menschen teilen sich die Bewegungen ihres Geschlechts (bewegung-f, bewegung-m), Tiere bekommen
// ihre Gangarten gerechnet (gangart.js).

import * as THREE from '../../../../vendor/three.min.js';
import { fileUrl, getItem, loadFiles } from '../../../library/library.js';
import { packung } from '../bauhuette/flaechenstapel.js';
import { ARTEN } from './arten.js';
import { HELL, fellzahlen, gegend, haarFuer } from './fell.js';
import { dreheV, fluegelstellung, gangarten, mulQ, ruheWelt, umhaengen } from './gangart.js';
import { zuechte } from './zucht.js';

const FELD = { Float32: Float32Array, Int16: Int16Array, Uint16: Uint16Array, Int8: Int8Array, Uint8: Uint8Array }, texte = new TextDecoder();
/** Zerlegt ein Paket (tools/leute/leute.mjs · schreib) */
export function lies(A) { const k = new Uint8Array(A, 0, 4); if (texte.decode(k) !== 'TLEB') throw new Error('fremdes Paket'); const n = new DataView(A).getUint32(4, true), J = JSON.parse(texte.decode(new Uint8Array(A, 8, n))), ab = 8 + n, F = {}; for (const [name, [art, o, z]] of Object.entries(J.felder)) F[name] = new FELD[art](A, ab + o, z); return { ...J, ...F }; }
const hole = async (id, k) => { const r = await fetch(fileUrl('leute', id, k)); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r; };

/**
 * Alle Haltungen als Matrizen: Welt des Knochens mal Umkehrung seiner Ruhe. B: { knochen, clips, zeilen, q, ort } – Drehungen je Zeile und Knochen; ortMal: Maßstab des Wurzelorts (Hüfthöhe bei Menschen)
 * @returns {{ d: Float32Array, breit, hoch, clips: Map(Name → { v0, dv, dauer, weg }) }} je Clip eine Zeile mehr: die erste noch einmal, dann schließt sich der Kreis
 */
export function haltungen(G, B, ortMal = 1) {
  const n = G.knochen.length, W = ruheWelt(G.ruhe, G.eltern), I = W.map(({ p, q }) => { const u = [-q[0], -q[1], -q[2], q[3]], v = dreheV(u, p); return { q: u, p: [-v[0], -v[1], -v[2]] }; }), zu = G.knochen.map((k) => B.knochen.indexOf(k)), m = B.knochen.length, hoch = B.clips.reduce((s, c) => s + c.bilder + 1, 0), breit = n * 3, d = new Float32Array(breit * hoch * 4), clips = new Map(); let z = 0; const teil = B.q instanceof Int16Array ? 1 / 32767 : 1, schwinge = G.knochen.map((k, i) => (zu[i] < 0 && /^W[12]_[LR]$/.test(k) ? [k[1] - 1, k.endsWith('L') ? 1 : -1] : null)), um = (q) => [-q[0], -q[1], -q[2], q[3]];
  /** Knochen, die in der Aufnahme fehlen, bleiben in Ruhe; Flügel an Menschen falten und schlagen sich selbst */
  const ruheQ = (i, c, b) => { let q = [G.ruhe[i * 7 + 3], G.ruhe[i * 7 + 4], G.ruhe[i * 7 + 5], G.ruhe[i * 7 + 6]]; const s = schwinge[i]; if (!s) return q; const u = (((b % c.bilder) / c.bilder) * (c.takt || 1)) % 1, eq = W[G.eltern[i]].q, L = fluegelstellung(c.name, u, s[1])[s[0]]; for (const [x, y, z, w] of L) { const h = Math.sin(w / 2); q = mulQ(mulQ(mulQ(um(eq), [x * h, y * h, z * h, Math.cos(w / 2)]), eq), q); } return q; };
  for (const c of B.clips) {
    clips.set(c.name, { v0: (z + 0.5) / hoch, dv: c.bilder / hoch, dauer: c.dauer, weg: c.weg * ortMal }); for (let b = 0; b <= c.bilder; b++, z++) {
      const Z = c.ab + (b % c.bilder), P = []; for (let i = 0; i < n; i++) {
        const j = zu[i], o = (Z * m + j) * 4, q = j >= 0 ? [B.q[o] * teil, B.q[o + 1] * teil, B.q[o + 2] * teil, B.q[o + 3] * teil] : ruheQ(i, c, b), e = P[G.eltern[i]], p = e ? [G.ruhe[i * 7], G.ruhe[i * 7 + 1], G.ruhe[i * 7 + 2]] : [B.ort[Z * 3] * ortMal, B.ort[Z * 3 + 1] * ortMal, B.ort[Z * 3 + 2] * ortMal], w = e ? { q: mulQ(e.q, q), p: ((v) => [e.p[0] + v[0], e.p[1] + v[1], e.p[2] + v[2]])(dreheV(e.q, p)) } : { q, p }; P.push(w);
        const r = mulQ(w.q, I[i].q), v = dreheV(w.q, I[i].p), l = 2 / (r[0] * r[0] + r[1] * r[1] + r[2] * r[2] + r[3] * r[3] || 1), [x, y, t, s] = r, a = (z * breit + i * 3) * 4; d.set([1 - l * (y * y + t * t), l * (x * y - t * s), l * (x * t + y * s), w.p[0] + v[0], l * (x * y + t * s), 1 - l * (x * x + t * t), l * (y * t - x * s), w.p[1] + v[1], l * (x * t - y * s), l * (y * t + x * s), 1 - l * (x * x + y * y), w.p[2] + v[2]], a);
      }
    }
  } return { d, breit, hoch, clips };
}

const BEW = new Map(), GEST = new Map();
/** Fertige Gestalten; wie viele Scharen sie gerade zeigen (nutzer) und seit wann keine mehr (frei) */
const DA = new Map();
/** Wer kein Gras frisst, steht lieber und schaut */
const RAUB = new Set('schaeferhund beagle wolf polarwolf fuchs polarfuchs schakal hyaene hoellenhund husky labrador dobermann dalmatiner dackel bulldogge windhund katze loewe loewin tiger weisser_tiger leopard schneeleopard gepard panther luchs saebelzahn baer schwarzbaer eisbaer'.split(' '));
const bewegung = (sex) => { if (!BEW.has(sex)) BEW.set(sex, hole(`bewegung-${sex}`, 'b').then((r) => r.arrayBuffer()).then(lies)); return BEW.get(sex); };
const fertig = (t, an = 4) => { t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = an; t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t; };
/** Farbe (rgb, Deckung) und Form (Neigung xy, Rauheit, Verdeckung) als Bilder der Grafikkarte */
async function bilder(renderer, id, fein) {
  if (packung(renderer)) { const A = await (await hole(id, 'a')).arrayBuffer(), k = new Uint32Array(A, 0, 3 + 7 * 2); if (k[0] !== 0x43545341 || k[1] !== 2) throw new Error('fremde Bilddatei'); return [0, 1].map((i) => { const [b, , W, H, z, ab] = k.subarray(3 + i * 7, 10 + i * 7), M = []; let o = ab; for (let s = 0; s < z; s++) { const w = max1(W >> s), h = max1(H >> s), g = Math.ceil(w / b) * Math.ceil(h / b) * 16; if (fein || s) M.push({ data: new Uint8Array(A, o, g), width: w, height: h }); o += g; } const t = new THREE.CompressedTexture(M, M[0].width, M[0].height, THREE.RGBA_ASTC_6x6_Format, THREE.UnsignedByteType); t.generateMipmaps = false; return fertig(t); }); }
  const lade = async (k) => createImageBitmap(await (await hole(id, k)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), mensch = !!getItem('leute', id)?.files?.h, [c, f, h] = await Promise.all([lade('c'), lade('f'), mensch ? lade('h') : null]), bau = (m, a) => { const q = document.createElement('canvas'); q.width = m.width; q.height = m.height; const g = q.getContext('2d', { willReadFrequently: true }); g.drawImage(m, 0, 0); const d = g.getImageData(0, 0, m.width, m.height).data; if (a) { g.drawImage(a, 0, 0, m.width, m.height); const e = g.getImageData(0, 0, m.width, m.height).data; for (let i = 0; i < d.length; i += 4) d[i + 3] = e[i]; } const t = new THREE.DataTexture(new Uint8Array(d.buffer), m.width, m.height, THREE.RGBAFormat); t.generateMipmaps = true; return fertig(t); }; return [bau(c, h), bau(f, null)];
}
const max1 = (x) => (x < 1 ? 1 : x);

/** Vögel haben zwei Gestalten: Sitzend liegen die Flügel an, im Flug sind es richtige Schwingen aus Federn und der Leib liegt waagrecht */
const flugart = (id) => { const A = ARTEN[id] || { aus: id, mass: {} }; const sp = A.aus === 'spatz'; const m = A.fell?.muster; return { ...A, ...(m?.[0] === 10 ? { fell: { ...A.fell, muster: [16, m[1], 0.12, m[3]] } } : {}), ...(A.flugmass ? { mass: { ...A.mass, ...A.flugmass } } : {}), ohneFluegel: sp ? 1 : 0, kipp: A.kipp ?? (sp ? 0.62 : 0), teile: [...(A.teile || []), ['fluegel', A.flug || {}]] }; };
/** Netz und Knochen, so wie die Bibliothek sie hat */
const paket = async (id) => { const roh = lies(await (await hole(id, 'b')).arrayBuffer()); return roh.art === 'mensch' ? roh : umhaengen(roh); };
/** Holt eine Gestalt, einmal: ein eingescanntes Wesen oder eine daraus gezüchtete Art (arten.js). @returns {Promise<object>} { id, art, hoehe, radius, nah, fern: Geometrien, haut, form, knochen: Bild der Haltungen, clips, breit, hoch } */
export function holeGestalt(renderer, id, fein = true) {
  if (!GEST.has(id)) GEST.set(id, (async () => {
    await loadFiles('leute'); const flug = id.endsWith('+flug'), A = flug ? flugart(id.slice(0, -5)) : ARTEN[id], von = A?.aus || id, G = A ? zuechte(await paket(von), A, A.b ? zuechte(await paket(A.b.aus), A.b) : null) : await paket(id), mensch = G.art === 'mensch', B = mensch ? ((M) => { if (!G.knochen.includes('W1_L')) return M; const h = M.clips.find((c) => c.name === 'steh'); return { ...M, clips: [...M.clips, { ...h, name: 'fliegen', weg: 0, takt: Math.max(1, Math.round(h.dauer / 1.1)) }, { ...h, name: 'gleiten', weg: 0 }] }; })(await bewegung(G.sex)) : { knochen: G.knochen, ...gangarten(G, G.hoehe) }, H = haltungen(G, B, mensch ? G.ruhe[1] : 1), h = new Uint16Array(H.d.length); for (let i = 0; i < h.length; i++) h[i] = THREE.DataUtils.toHalfFloat(H.d[i]);
    const kn = new THREE.DataTexture(h, H.breit, H.hoch, THREE.RGBAFormat, THREE.HalfFloatType); kn.minFilter = kn.magFilter = THREE.LinearFilter; kn.generateMipmaps = false; kn.needsUpdate = true; const [haut, form] = await bilder(renderer, von, fein), [haut2, form2] = A?.b ? await bilder(renderer, A.b.aus, fein) : [], fr = gegend(G), geo = (idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(G.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(G.n, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(G.t, 2, true)); g.setAttribute('aKn', new THREE.BufferAttribute(G.j, 4)); g.setAttribute('aGw', new THREE.BufferAttribute(G.g, 4, true)); g.setAttribute('aFr', new THREE.BufferAttribute(fr, 4, true)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g; };
    const g = { id, nutzer: 0, frei: performance.now(), art: G.art, sex: G.sex, hoehe: G.hoehe, radius: G.radius, nah: geo(G.nah), fern: geo(G.fern), haut, form, haut2, form2, fell: A ? fellzahlen(A, G, HELL[A.b?.aus || von]) : null, haar: haarFuer(A?.b?.aus || von, A?.haar_), gross: A?.gross || 1, flug, segelt: A?.segelt ?? 1, raub: RAUB.has(id), knochen: kn, breit: H.breit, hoch: H.hoch, clips: H.clips, tris: [G.nah.length / 3, G.fern.length / 3] }; DA.set(id, g); return g;
  })().catch((e) => { console.info('[genesis] Gestalt', id, String(e?.message || e)); return null; })); return GEST.get(id);
}
/** Gibt her, was seit so vielen Millisekunden keine Schar mehr zeigt (nutzer, frei: schar.js). Wird es wieder gebraucht, kommt es neu aus der Bibliothek */
export function gestaltenAlt(ms = 60000) { const t = performance.now(); for (const [id, G] of DA) { if (G.nutzer > 0 || t - G.frei < ms) continue; for (const x of [G.haut, G.form, G.haut2, G.form2, G.knochen, G.nah, G.fern]) x?.dispose(); DA.delete(id); GEST.delete(id); } }
