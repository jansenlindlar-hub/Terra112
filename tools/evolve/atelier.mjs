// Das Labor des Ateliers: würfeln, ansehen, benoten, lernen, züchten. Nichts davon läuft auf dem Gerät.
//
//   node tools/evolve/atelier.mjs wurf <saat> <zahl> <aus.json> [kleid]       zufällige Wesen oder Kleider zum Benoten
//   node tools/evolve/atelier.mjs bogen <plaene.json> <vorsilbe> [sp] [ze] [px]  Bilderbögen als PNG
//   node tools/evolve/atelier.mjs lernen [schreiben]                          Gegenprobe; mit „schreiben“ in atelier_sinn.js
//   node tools/evolve/atelier.mjs linien <saat> <aus.json> [kinder] [generationen]   je Urbild eine Linie, sechs verschiedene
//   node tools/evolve/atelier.mjs kleider <saat> <aus.json> [kinder] [generationen]  je Art neun Stücke
//   node tools/evolve/atelier.mjs zucht <sekunden> <saat> <aus.json>          das Atelier selbst, wie es auf dem Gerät läuft
//
// Die Beispiele (atelier_beispiele.json.gz) sind Pläne mit einer Note von 1 bis 10. Jedes Stück wurde im Bogen angesehen und
// einzeln benotet: Silhouette, Halt, Farbe, Blick, Eigenart, und ob man es aus der Ferne noch erkennt.

import fs from 'node:fs';
import zlib from 'node:zlib';
import { rng } from '../../app/src/core/math.js';
import { KLEIDER, KLEID_MASSE, WESEN, aendere, farbklang, mische, pruefe, pruefeKleid, wuerfle } from '../../app/src/avatar/bauplan.js';
import { bild } from '../../app/src/avatar/wesen_bild.js';
import { ARTEN, Atelier, eigen, sorte, tiefenklang } from '../../app/src/evolve/atelier.js';
import { KLEID_AHNUNG, KLEID_MASS, KLEID_MERKMALE, WESEN_AHNUNG, WESEN_MASS, WESEN_MERKMALE, kleidMerkmale, tsh, wesenMerkmale } from '../../app/src/evolve/atelier_sinn.js';
import { KEIME } from './atelier_keime.mjs';

const hier = (n) => new URL(n, import.meta.url), punkt = (w, f) => f.reduce((s, x, i) => s + x * w[i], 0), fach = (c) => { const [h, s, v] = tsh(c); return s < 0.24 ? 8 : v < 0.3 ? 9 : Math.floor(((h + 0.04) % 1) * 8); }, hsv = (h, s, v) => { h = ((h % 1) + 1) % 1; return [5, 3, 1].map((n) => { const k = (n + h * 6) % 6; return (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) ** 2.2; }); };
export const beispiele = () => JSON.parse(zlib.gunzipSync(fs.readFileSync(hier('atelier_beispiele.json.gz'))));

// ─────────────────────────────────────────────────────────────────────────────── Lernen ──

/** Lineare Anpassung mit Zügel (Ridge). @returns {number[]} Gewichte */
export function loese(X, y, lam) { const n = X[0].length, A = Array.from({ length: n }, () => new Float64Array(n + 1)); X.forEach((f, i) => { for (let a = 0; a < n; a++) { for (let b = 0; b < n; b++) A[a][b] += f[a] * f[b]; A[a][n] += f[a] * y[i]; } }); for (let a = 0; a < n; a++) A[a][a] += a ? lam : 1e-6; for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; for (let r = 0; r < n; r++) if (r !== c) { const q = A[r][c] / A[c][c]; if (q) for (let k = c; k <= n; k++) A[r][k] -= q * A[c][k]; } } return A.map((r, i) => r[n] / r[i]); }
export const korrelation = (a, b) => { const n = a.length, ma = a.reduce((s, x) => s + x, 0) / n, mb = b.reduce((s, x) => s + x, 0) / n; let ab = 0, aa = 0, bb = 0; for (let i = 0; i < n; i++) { ab += (a[i] - ma) * (b[i] - mb); aa += (a[i] - ma) ** 2; bb += (b[i] - mb) ** 2; } return ab / Math.sqrt(aa * bb); };
/** Achtfache Gegenprobe: Jedes Achtel wird von Gewichten beurteilt, die es nie gesehen haben. @returns {{ r, fehler, V }} */
export function gegenprobe(X, y, lam, F = 8) { const ord = y.map((_, i) => i).sort((a, b) => (Math.imul(a + 11, 2654435761) >>> 0) - (Math.imul(b + 11, 2654435761) >>> 0)), V = new Array(y.length); for (let f = 0; f < F; f++) { const te = new Set(ord.filter((_, i) => i % F === f)), tr = y.map((_, i) => i).filter((i) => !te.has(i)), w = loese(tr.map((i) => X[i]), tr.map((i) => y[i]), lam); for (const i of te) V[i] = punkt(w, X[i]); } return { r: korrelation(V, y), fehler: Math.sqrt(V.reduce((s, v, i) => s + (v - y[i]) ** 2, 0) / y.length), V }; }

function lernen(schreiben) {
  const B = beispiele(), aus = [B.wesen, B.kleider].map((L, art) => {
    // Zuerst die Streuung jedes Merkmals, dann die Gewichte auf dem Gleichgemachten
    const alt = art ? KLEID_MASS : WESEN_MASS, X = L.map((x) => (art ? kleidMerkmale(pruefeKleid(x.p)) : wesenMerkmale(pruefe(x.p))).map((v, i) => v / alt[i])), y = L.map((x) => x.n), M = Array.from(alt, (_, i) => { if (!i) return 1; const m = X.reduce((s, f) => s + f[i], 0) / X.length, v = X.reduce((s, f) => s + (f[i] - m) ** 2, 0) / X.length; return Number(Math.min(12, 1 / Math.sqrt(Math.max(1e-4, v))).toFixed(3)); }), G = X.map((f) => f.map((v, i) => v * M[i]));
    let best = null; for (const lam of [1, 4, 12, 30, 60]) { const g = gegenprobe(G, y, lam); console.log(art ? 'Kleider' : 'Wesen', `${y.length} Beispiele, Zügel ${lam}: Übereinstimmung ${g.r.toFixed(3)}, Fehler ${g.fehler.toFixed(2)} Noten`); if (!best || g.fehler < best.fehler) best = { ...g, lam }; } const w = loese(G, y, best.lam); console.log(' ', (art ? KLEID_MERKMALE : WESEN_MERKMALE).map((n, i) => [n, w[i]]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).map(([n, v]) => `${n} ${v.toFixed(2)}`).join(' · ')); return [w, M]; });
  if (schreiben) { const p = hier('../../app/src/evolve/atelier_sinn.js'); let s = fs.readFileSync(p, 'utf8'); for (const [n, L] of [['WESEN_AHNUNG', aus[0][0]], ['WESEN_MASS', aus[0][1]], ['KLEID_AHNUNG', aus[1][0]], ['KLEID_MASS', aus[1][1]]]) s = s.replace(new RegExp(`export const ${n} = .*?;\n`), `export const ${n} = Float64Array.from([${L.map((x) => Number(x.toFixed(3))).join(', ')}]);\n`); fs.writeFileSync(p, s); console.log('geschrieben'); }
}

// ────────────────────────────────────────────────────────────────────────────── Züchten ──

const fern = (a, b) => Math.sqrt(a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0));
/** Je Urbild einige Generationen. Verglichen wird nur innerhalb der Linie, sonst gewönnen am Ende überall dieselben Kraken */
function linien(saat, kinder, gen) {
  const rnd = rng(saat), voll = new Array(10).fill(0), aus = [], mk = (p) => { const f = wesenMerkmale(p); return { p, f, g: eigen(p), n: punkt(WESEN_AHNUNG, f), c: fach(p.haut.grund) }; }, wert = (x) => x.n - 0.5 * voll[x.c];
  for (const U of [...KEIME, ...Object.values(WESEN)]) { const s0 = sorte(U); let P = [mk(U)]; for (let g = 0; g < gen; g++) { const K = []; for (let i = 0; i < kinder; i++) { let p = aendere(rnd, P[Math.floor(rnd() ** 1.3 * P.length)].p, 0.04 + 0.14 * rnd()); if (rnd() < 0.15 && P.length > 1) p = mische(rnd, p, P[Math.floor(rnd() * P.length)].p); if (rnd() < 0.5) p = { ...p, haut: { ...p.haut, ...(rnd() < 0.7 ? tiefenklang(rnd) : farbklang(rnd)) } }; if (rnd() < 0.3) p = { ...p, augen: { ...p.augen, farbe: tiefenklang(rnd).licht.map((x) => x * 0.75), sterne: rnd() } }; p = pruefe(p); if (sorte(p) === s0) { const x = mk(p); if (x.f.every(Number.isFinite)) K.push(x); } }
    const neu = []; for (const x of [...P, ...K].sort((a, b) => wert(b) - wert(a))) if (neu.every((y) => fern(x.g, y.g) > 0.55) && neu.filter((y) => y.c === x.c).length < 2) { neu.push(x); if (neu.length > 6) break; } P = neu; } P = P.filter((x) => x.p !== U).slice(0, 6); for (const x of P) { voll[x.c] += 0.25; aus.push({ plan: x.p, note: x.n }); } console.log(s0, P.map((x) => x.n.toFixed(1)).join(' ')); }
  return aus;
}
/** Je Kleiderart neun Stücke, verschieden in Farbe, Muster und Schnitt */
function kleider(saat, kinder, gen) {
  const rnd = rng(saat), M = KLEID_MASSE.muster.aus, voll = new Array(10).fill(0), aus = [], gut = beispiele().kleider.filter((x) => x.n >= 6.5).map((x) => pruefeKleid(x.p)), mk = (p) => ({ p, n: punkt(KLEID_AHNUNG, kleidMerkmale(p)), c: fach(p.farbe) }), wert = (x) => x.n - 0.5 * voll[x.c], anders = (a, b) => a.c !== b.c || (a.p.muster !== b.p.muster && Math.abs(a.p.lang - b.p.lang) + Math.abs(a.p.weit - b.p.weit) + Math.abs(a.p.saum - b.p.saum) > 0.35);
  for (const A of ARTEN) { let P = [...gut, ...Object.values(KLEIDER)].filter((k) => k.art === A).map(mk); for (let g = 0; g < gen; g++) { const K = []; for (let i = 0; i < kinder; i++) { const k = { ...(rnd() < 0.82 && P.length ? aendere(rnd, P[Math.floor(rnd() * P.length)].p, 0.05 + 0.22 * rnd(), true) : wuerfle(rnd, true)), art: A }; if (rnd() < 0.6) { const f = rnd() < 0.75 ? tiefenklang(rnd) : farbklang(rnd); k.farbe = rnd() < 0.55 ? f.grund : f.zweit; k.zweit = rnd() < 0.35 ? hsv(0.1 + 0.03 * rnd(), 0.6, 0.95) : rnd() < 0.5 ? f.bauch : f.licht; k.licht = f.licht; } if (rnd() < 0.5) k.muster = M[Math.floor(rnd() * M.length)]; const x = mk(pruefeKleid(k)); if (Number.isFinite(x.n)) K.push(x); }
    const neu = []; for (const x of [...P, ...K].sort((a, b) => wert(b) - wert(a))) if (neu.every((y) => anders(x, y)) && neu.filter((y) => y.c === x.c).length < 2 && neu.filter((y) => y.p.muster === x.p.muster).length < 3) { neu.push(x); if (neu.length > 10) break; } P = neu; } P = P.slice(0, 9); for (const x of P) { voll[x.c] += 0.12; aus.push({ kleid: x.p, note: x.n }); } console.log(A, P.map((x) => x.n.toFixed(1)).join(' ')); }
  return aus;
}
function zucht(sek, saat) { const A = new Atelier({ rnd: rng(saat) }), t0 = performance.now(); let e = 0, auf = 0; while (performance.now() - t0 < sek * 1000) { const g = A.schritt(e++, 420); let r = g.next(); while (!r.done) r = g.next(); if (r.value.length && r.value[0].art !== 'abgelehnt') auf++; } console.log(`${e} Epochen, ${A.gesehen} Entwürfe, ${auf} aufgenommen`); return [...A.alle('gestalt').map((x) => ({ plan: x.p, note: A.wert('gestalt', x), name: x.n })), ...A.alle('kleid').map((x) => ({ kleid: x.p, note: A.wert('kleid', x), name: x.n }))]; }

// ───────────────────────────────────────────────────────────────────────────────── Bögen ──

function png(W, H, D) { const T = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = (b) => { let c = 0xffffffff; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }, teil = (n, d) => { const k = Buffer.concat([Buffer.from(n), d]), a = Buffer.alloc(4), z = Buffer.alloc(4); a.writeUInt32BE(d.length); z.writeUInt32BE(crc(k)); return Buffer.concat([a, k, z]); }, kopf = Buffer.alloc(13); kopf.writeUInt32BE(W); kopf.writeUInt32BE(H, 4); kopf.set([8, 2], 8); const roh = Buffer.alloc((W * 3 + 1) * H); for (let y = 0; y < H; y++) D.copy(roh, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3); return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), teil('IHDR', kopf), teil('IDAT', zlib.deflateSync(roh)), teil('IEND', Buffer.alloc(0))]); }
/** Kleider werden an einem Kraken und an einem Wanderer gezeigt, Umhänge und Schuppen von hinten */
function bogen(L, vor, S, Z, G) {
  for (let b = 0, n = S * Z; b * n < L.length; b++) { const W = S * G, H = Z * G, D = Buffer.alloc(W * H * 3, 24); L.slice(b * n, b * n + n).forEach((x, i) => { const cx = (i % S) * G, cy = Math.floor(i / S) * G, grund = [0.05, 0.075, 0.1].map((q) => q * ((i % S + Math.floor(i / S)) % 2 ? 1 : 0.8)), setz = (B, ox) => { for (let y = 0; y < B.hoehe; y++) for (let q = 0; q < B.breite; q++) for (let k = 0; k < 3; k++) D[((cy + y) * W + cx + ox + q) * 3 + k] = B.daten[(y * B.breite + q) * 4 + k]; };
    if (x.kleid) ['krake', 'wanderer'].forEach((t, j) => setz(bild(WESEN[t], [x.kleid], { breite: G / 2, hoehe: G, winkel: j ? (x.kleid.art === 'umhang' || x.kleid.art === 'platten' ? -152 : 28) : 24, nah: 0, fein: 5200, grund }), (j * G) / 2)); else setz(bild(x.plan, x.kleider || [], { breite: G, hoehe: G, winkel: 32, neigung: 8, nah: 0, fein: 6500, grund }), 0); }); fs.writeFileSync(`${vor}_${b}.png`, png(W, H, D)); console.log(`${vor}_${b}.png`); }
}

// ──────────────────────────────────────────────────────────────────────────────── Aufruf ──

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const [, , was, ...a] = process.argv, z = (i, d) => Number(a[i] ?? d), schreib = (p, L) => { fs.writeFileSync(p, JSON.stringify(L)); console.log(`${L.length} Stücke in ${p}`); };
  if (was === 'lernen') lernen(a[0] === 'schreiben'); else if (was === 'wurf') { const rnd = rng(z(0, 1)); schreib(a[2], Array.from({ length: z(1, 24) }, () => (a[3] ? { kleid: wuerfle(rnd, true) } : { plan: wuerfle(rnd) }))); } else if (was === 'bogen') bogen(JSON.parse(fs.readFileSync(a[0])), a[1], z(2, 6), z(3, 4), z(4, 250));
  else if (was === 'linien') schreib(a[1], linien(z(0, 1), z(2, 26), z(3, 5))); else if (was === 'kleider') schreib(a[1], kleider(z(0, 1), z(2, 160), z(3, 5))); else if (was === 'zucht') schreib(a[2], zucht(z(0, 30), z(1, 1))); else console.log('wurf | bogen | lernen | linien | kleider | zucht – siehe Kopf der Datei');
}
