// Echte Vorlagen: Gegenstände, die es wirklich gibt, eingescannt mit Form und Fotooberfläche (assets/library/echt, Herkunft im manifest.json).
//
// Ein Scan ist hier kein eigenes Netz, sondern ein Körper wie jeder andere: S.echt('wecker', …) legt seine Dreiecke in denselben Baukasten. Darum steht er
// auf Tischen, hängt an Drachen, wird zerlegt, trägt Schatten und Regen und lässt sich anstoßen, ohne dass irgendwo eine Ausnahme nötig ist. Jede Ecke
// kennt ihre Stelle im Foto (sechzehn Bit je Richtung) und die Nummer des Fotos; welches Foto gerade auf der Grafikkarte liegt, regelt bauhuette/fotostapel.js.
//
// Läuft im Rechenfaden wie auf der Seite. Fehlt ein Scan (ohne Netz und nie geladen), zeichnet das Rezept seine alte Form.

import { FL } from '../bauhuette/werkzeug.js';
import { auf } from './formen.js';
import { ECHT } from './echt_liste.js';

export { ECHT };
export const ECHT_NR = new Map(Object.keys(ECHT).map((k, i) => [k, i])), ECHT_NAME = Object.keys(ECHT);
const KENN = 0x31443345, WO = new URL('../../../../assets/library/echt/', import.meta.url), N = new Map(), L = new Map();
/** Adresse einer Datei: 'bin' (Form) oder 'webp' (Bild) */
export const echtUrl = (id, art) => new URL(`${id}.${art}`, WO).href;

function lies(b) {
  const h = new Int32Array(b, 0, 8), f = new Float32Array(b, 32, 8); if (h[0] !== KENN) throw new Error('kein Scan'); const n = h[1]; let o = 64; const V = new Uint16Array(b, o, n * 4); o += n * 8; const U = new Uint16Array(b, o, n * 2); o += n * 4; const C = new Uint8Array(b, o, n * 4); o += n * 4; const J = new Uint16Array(b, o, h[2] + h[3] + h[4]);
  const p = new Float32Array(n * 3), m = new Float32Array(n * 3), c = new Float32Array(n * 3); for (let i = 0; i < n; i++) {
    for (let a = 0; a < 3; a++) p[i * 3 + a] = (V[i * 4 + a] / 65535) * f[3 + a] - (a === 1 ? 0 : f[3 + a] / 2); let x = ((V[i * 4 + 3] & 255) / 255) * 2 - 1, y = ((V[i * 4 + 3] >> 8) / 255) * 2 - 1; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const q = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = q; } const l = Math.hypot(x, y, z) || 1; m[i * 3] = x / l; m[i * 3 + 1] = y / l; m[i * 3 + 2] = z / l; for (let a = 0; a < 3; a++) c[i * 3 + a] = (C[i * 4 + a] / 255) ** 2.2;
  } return { p, n: m, c, u: U, i: [J.subarray(0, h[2]), J.subarray(h[2], h[2] + h[3]), J.subarray(h[2] + h[3])], mass: [f[3], f[4], f[5]] };
}
/** Holt Scans, bevor gebaut wird. Was nicht kommt, fehlt eben */
export async function holeEcht(ids) { await Promise.all([...new Set(ids)].filter((k) => ECHT[k] && !N.has(k)).map((k) => { if (!L.has(k)) L.set(k, fetch(echtUrl(k, 'bin')).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); }).then((b) => { N.set(k, lies(b)); }).catch(() => {}).finally(() => L.delete(k))); return L.get(k); })); }
/** Für Werkzeuge ohne Netz: einen Scan aus dem Speicher eintragen */
export const setzeEcht = (k, b) => N.set(k, lies(b));
export const hatEcht = (k) => N.has(k);

/** Welche Scans kann dieser Gedanke brauchen? R: die Rezepte. Sucht in allem, was an ihm hängt */
export function echtVon(d, R, tief = 0, o = new Set()) { if (!d || typeof d !== 'object' || tief > 7) return o; if (Array.isArray(d)) { for (const x of d) echtVon(x, R, tief + 1, o); return o; } for (const [k, v] of Object.entries(d)) { if ((k === 'r' || k === 'name' || k === 'aus' || k === 'von') && typeof v === 'string') { for (const e of [].concat(R[v]?.echt || [])) o.add(e); } else if (v && typeof v === 'object') echtVon(v, R, tief + 1, o); } return o; }

/**
 * Legt einen Scan dorthin, wo der Stift gerade steht: Fuß auf y, Mitte auf x, z.
 * o: { h: Höhe · b: Breite · l: größte Ausdehnung (Meter; ohne Angabe wie in echt) · d: Drehung · fa: diese Farbe statt der eigenen · frei: nichts zum Anstoßen }
 * @returns {number} die Höhe, die er hier hat, oder 0, wenn er fehlt
 */
export function legeEcht(S, k, x, y, z, o = {}) {
  const M = N.get(k); if (!M || S.ohneEcht /* ein Scan ist aus einem Stück: Wer goldene Räder will, bekommt das gezeichnete Ding */) return 0; const [w, h, t] = M.mass, s = o.h ? o.h / h : o.b ? o.b / w : o.l ? o.l / Math.max(w, h, t) : o.s || 1, weit = S.fein < 0.25, I = M.i[weit ? 2 : S.fein < 0.5 ? 1 : 0], K = S.K, nr = ECHT_NR.get(k), G = S.g, fa = o.fa === false ? null : o.fa ? S.st(`farbe:${o.fa}`)[0] : G?.farbe && ECHT[k].farbig !== 0 ? S.st(`farbe:${G.farbe}`)[0] : null;
  S.gr(x, y, z, { d: o.d, s }, () => { S._neu(0, h / 2, 0); const e = K.p.length / 3, neu = new Map(), T = S.T, R = T.R; let v = e; for (const i of I) { if (!neu.has(i)) { neu.set(i, v++); const P = auf(T, M.p[i * 3], M.p[i * 3 + 1], M.p[i * 3 + 2]), a = M.n[i * 3], b = M.n[i * 3 + 1], c = M.n[i * 3 + 2], f = fa || [M.c[i * 3], M.c[i * 3 + 1], M.c[i * 3 + 2]], u = M.u[i * 2], q = M.u[i * 2 + 1], j = K.ecke(P[0], P[1], P[2], R[0] * a + R[1] * b + R[2] * c, R[3] * a + R[4] * b + R[5] * c, R[6] * a + R[7] * b + R[8] * c, f, weit ? FL.farbe : FL.foto, weit ? 0 : fa ? 1 : 0, (u >> 8) / 255, (q >> 8) / 255); if (!weit) { K.m[j * 4] = (u & 255) / 255; K.m[j * 4 + 1] = (q & 255) / 255; K.m[j * 4 + 2] = (nr & 255) / 255; K.m[j * 4 + 3] = (nr >> 8) / 255; } } K.i.push(neu.get(i)); } if (!weit) (K.fotos ||= new Set()).add(nr); if (!o.frei) S._stoss(w * 0.8, h, t * 0.8, 0, {}); }); return h * s;
}
