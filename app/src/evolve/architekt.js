// Der Architekt: entwirft ganze Orte – kleine Welten mit eigenem Genre, Gelände, Wahrzeichen, Alleen, Gärten, Schwebendem
// und Lichtern. Sein Baukasten ist die Bibliothek: alles, was die Familie je erfunden hat. Je mehr dort liegt, desto
// reicher werden seine Orte.
//
// Ein ENTWURF ist Erbgut wie jedes andere: ein Programm für den Grund (domains/grund.js) und bis zu zwölf SCHICHTEN. Jede
// Schicht nimmt ein Teil aus der Bibliothek und ein Programm, das sagt, wie es sich anordnet (dieselbe Sprache wie bei den
// Gebilden – was dort gut war, kann hier im Großen wiederkommen). Die Rolle einer Schicht gibt den Rahmen: Wahrzeichen in der
// Mitte, Wächter ringsum, Allee zum Eingang, Schwebendes, etwas Gewaltiges am Himmel, Teppiche aus kleinen Pflanzen.
//
// Der Architekt gibt sich Mühe: Er zeichnet jeden Entwurf aus zwei Blickwinkeln, sieht ihn an (Ortssinn, schoenheit.js),
// ändert ihn und behält nur das Bessere. Hunderte Fassungen gehen so durch, bevor der Familienrat einen Entwurf zu sehen bekommt.

import { canon, parse, fromJSON, toText } from './lang.js';
import { breed } from './vary.js';
import { knapp, lang } from './knapp.js';
import { GEBILDE } from './domains/gebilde.js';
import { GRUND, GELAENDE, boden, bereit } from './domains/grund.js';
import { Machine } from './lang.js';
import { oklab, oklch, len as LEN } from './color.js';
import { rng } from '../core/math.js';
import { genre } from './genres.js';

const TAU = 6.283185307, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), misch = (a, b, t) => a + (b - a) * t;
const waehle = (rnd, W) => { const E = Object.entries(W).filter((x) => x[1] > 0); let x = rnd() * E.reduce((s, q) => s + q[1], 0); for (const [k, g] of E) if ((x -= g) <= 0) return k; return E[0]?.[0]; };
const aus = (rnd, L) => L[Math.floor(rnd() * L.length)];

/**
 * Rollen: r: innerer und äußerer Radius (Anteil am Ort), gross: Höhe in Metern, y: Höhe über Grund, n: Stück je Sektor (oder
 * insgesamt), S: 1 (kein Sektor), 's' (so viele wie der Ort Sektoren hat), 'd' (doppelt), teile: woraus, frei: darf auf dem Weg stehen
 */
export const ROLLEN = {
  herz: { r: [0, 0], gross: [26, 84], n: [1, 1], S: 1, teile: { gebilde: 4, koerper: 1.2, bauwerk: 0.9, form: 0.9 }, frei: true, drin: 1 },
  hof: { r: [0.1, 0.3], gross: [5, 20], n: [1, 2], S: 's', teile: { gebilde: 3, koerper: 2, form: 1.4, bauwerk: 0.5 }, drin: 0.75 },
  wacht: { r: [0.34, 0.6], gross: [9, 27], n: [1, 1], S: 's', teile: { gebilde: 2, koerper: 2.4, bauwerk: 0.8, form: 0.8 }, drin: 0.85 },
  kranz: { r: [0.55, 0.98], gross: [4, 14], n: [1, 3], S: 's', teile: { form: 2.6, koerper: 1.4, gebilde: 1.4, bauwerk: 0.3 }, drin: 0.85 },
  allee: { r: [0.26, 1.12], gross: [2.4, 8], n: [4, 9], S: 1, teile: { form: 1.6, koerper: 1.6, gebilde: 1.4 }, frei: true, drin: 0.8 },
  tor: { r: [1, 1.04], gross: [8, 20], n: [1, 1], S: 1, teile: { gebilde: 1.4, koerper: 2, bauwerk: 1.2, form: 0.4 }, frei: true, drin: 0.7 },
  schweb: { r: [0.08, 0.85], gross: [1.4, 9], y: [7, 46], n: [1, 5], S: 'x', teile: { gebilde: 2, koerper: 2.2, form: 1, wesen: 0.7, bauwerk: 0.25 }, frei: true, luft: true, drin: 0.75 },
  himmel: { r: [0.7, 3.2], gross: [60, 190], y: [120, 300], n: [1, 3], S: 1, teile: { gebilde: 2.6, koerper: 1.6, wesen: 0.4 }, frei: true, luft: true, drin: 0.5 },
  busch: { r: [0.16, 1.08], gross: [1, 4.2], n: [40, 120], S: 1, teile: { form: 3, koerper: 0.5, gebilde: 0.5 }, drin: 0.9 },
  teppich: { r: [0.06, 1.08], gross: [0.4, 1.5], n: [220, 560], S: 1, teile: { form: 1 }, drin: 0.85 },
  licht: { r: [0.14, 0.92], gross: [0.7, 2.6], n: [1, 3], S: 'd', teile: { koerper: 1.4, form: 1, gebilde: 0.8 }, leucht: 1, drin: 0.7 },
  rand: { r: [1.06, 1.34], gross: [7, 26], n: [26, 64], S: 1, teile: { form: 2, koerper: 1.6, gebilde: 0.4 }, drin: 0.75 },
  leben: { r: [0.2, 0.9], gross: [0.9, 3.2], n: [3, 10], S: 1, teile: { wesen: 1.4, mensch: 0.7 }, lebt: true, drin: 0.8 },
};
export const ROLLENLISTE = Object.keys(ROLLEN);
/** Anordnungen, mit denen es losgeht; danach kommen die Programme der Gebilde dazu, und was daraus wurde */
const ORDNUNG = {
  ring: ['weit = 1\nwink = 0\nhoch = 0\ngross = 0.7\nneig = 0', 'weit = 0.2 + 0.8 * g\nwink = 0.5 * g\ngross = 0.75 - 0.25 * g\nneig = 0', 'weit = t\nwink = 0.5 * t\ngross = 0.8 - 0.35 * t\nneig = 0.05', 'weit = 0.35 + 0.65 * t\nwink = 0.5 * g\ngross = 0.4 + 0.4 * t\nneig = 0 - 0.12'],
  luft: ['weit = t\nwink = 2 * t\nhoch = t\ngross = 0.3 + 0.5 * t\nneig = 0.2 * r', 'weit = 1 - 0.75 * t\nwink = 1.4 * t\nhoch = t\ngross = 0.7 - 0.4 * t\nneig = 0.1', 'weit = 0.55 + 0.4 * sin(t * 12.6)\nwink = t\nhoch = 0.4 + 0.35 * sin(t * 6.3)\ngross = 0.5\nneig = 0.3 * r', 'weit = 0.3 + 0.7 * fract(t * 7.7)\nwink = 3 * r\nhoch = fract(t * 5.3)\ngross = 0.25 + 0.5 * fract(t * 3.1)\nneig = 0.6 * r'],
  streu: ['weit = sqrt(fract(t * 37.7))\nwink = 3 * r\ngross = 0.35 + 0.45 * fract(t * 91.3)\ndreh = r', 'k = fract(t * 6)\nweit = 0.15 + 0.8 * (floor(t * 6) / 6) + 0.12 * r * k\nwink = 2.4 * floor(t * 6) + 0.5 * k * r\ngross = 0.75 - 0.4 * k\ndreh = r', 'weit = 0.25 + 0.7 * smooth(0, 1, fract(t * 23.1))\nwink = 3 * fract(t * 61.7)\ngross = 0.3 + 0.5 * fract(t * 13.9)\ndreh = r'],
};
const lies = (t) => { const da = new Set(t.split('\n').map((z) => z.split(' ')[0])), rest = { weit: 1, wink: 0, hoch: 0, dreh: 0, neig: 0, gross: 0.5, welch: 0, streck: 0, ton: 0, hell: 0, halt: 0, zahl: 0.3, symm: 0.5, breit: 0.5, kern: 0.5, tempo: 0.4 }; return canon(parse(`${t}\n${Object.entries(rest).filter(([k]) => !da.has(k)).map(([k, v]) => `${k} = ${v}`).join('\n')}`, GEBILDE)); };
let SAAT = null; const NAHTOR = 15; const saat = () => (SAAT ||= Object.fromEntries(Object.entries(ORDNUNG).map(([k, L]) => [k, L.map(lies)])));
const artOrdnung = (rolle) => (ROLLEN[rolle].luft ? 'luft' : ROLLEN[rolle].n[1] > 14 || rolle === 'leben' ? 'streu' : 'ring');

// ───────────────────────────────────────────────────────────── Teile aus der Bibliothek ──

/** Ein Teil in drei Feinheiten, auf Größe 1 gebracht, Fuß bei null. t: { dom, p, rez }, netz: speciesMesh aus world.js, zeig: so hoch wird es [m], wenn es gezeigt wird (0: die einfache Fassung, nach der geurteilt wird) */
export function teilnetz(t, e, netz, zeig = 0) {
  const alle = zeig ? (t.schau ||= []) : (t.netze ||= []); if (alle[e]) return alle[e]; const B = { form: [2200, 420, 90], koerper: [1400, 360, 90], wesen: [2400, 400, 400], bauwerk: [1500, 500, 60], gebilde: [3600, 1000, 420], mensch: [2400, 420, 420] }[t.dom], m = netz(t.p, t.dom, t.seed || 7, B[e], 1, t.rez || null, -zeig), g = 1 / Math.max(1e-3, m.height, m.radius * 1.25), p = new Float32Array(m.position.length); for (let i = 0; i < p.length; i++) p[i] = m.position[i] * g;
  // Wie dick ist es unten, wo man geht? Danach richtet sich, ob man dagegen läuft
  let fuss = 0; for (let i = 0; i < p.length; i += 3) if (p[i + 1] < 0.12) fuss = Math.max(fuss, LEN(p[i], p[i + 2])); return (alle[e] = { p, n: m.normal, c: m.color, x: m.index, b: m.blatt || null, h: m.height * g, r: m.radius * g, fuss, glow: m.glow || 0, tris: m.index.length / 3, lampe: m.lampe || null, gang: m.gang || null, rund: m.rund, beine: m.legs || 0 });
}
/**
 * Färbt ein Netz in den Ton des Ortes: Farbtöne rücken auf die Palette des Genres zu, Buntheit und Helligkeit folgen ihm.
 * @param {object} g Genre, F: Farbe der Schicht [Nummer in der Palette, Helligkeit, Buntheit] @returns {Uint8Array} Farben je Ecke, linear
 */
export function faerbe(c, g, F, out = new Uint8Array(c.length)) {
  const L = [0, 0, 0], o = [0, 0, 0], H = g.h[F[0] % g.h.length], z = g.zieh, C0 = 0.1 * g.ch;
  for (let i = 0; i < c.length; i += 3) {
    oklab(c[i] / 255, c[i + 1] / 255, c[i + 2] / 255, L); let C = LEN(L[1], L[2]), h = C > 0.004 ? Math.atan2(L[2], L[1]) / TAU : H, d = H - h; d -= Math.round(d); h += d * z; C = misch(C * g.ch * F[2], C0 * F[2], 0.12 + z * 0.6); const l = klemm(0.55 + (L[0] - 0.55) * (1 - 0.25 * z) + g.l + F[1], 0.05, 0.97);
    oklch(l, C, h, o); out[i] = Math.round(o[0] * 255); out[i + 1] = Math.round(o[1] * 255); out[i + 2] = Math.round(o[2] * 255);
  } return out;
}

// ──────────────────────────────────────────────────────────────────────────── Aufstellen ──

const vm = new Machine(), I = new Float64Array(5), O = new Float64Array(16), M = new Float64Array(2);
/** Höhe des Grundes an einer Stelle des Ortes in Metern (vorher bereit(E.grund)). Der Weg und die Mitte sind eben. */
export function hoehe(E, x, z) {
  const l = Math.sqrt(x * x + z * z), R = E.R; let h = boden(x, z, R, E.S)[0] * E.amp; const m = klemm(l / (E.mitte || 6), 0, 1); h = misch(boden(0, 0.01, R, E.S)[0] * E.amp, h, m * m * (3 - 2 * m));
  if (E.weg && z > 0) { const b = E.wegbreite, d = Math.abs(x) - b * 0.5; if (d < b * 1.6) { const k = klemm(d / (b * 1.6), 0, 1), q = 0.5 * (h + E.amp * boden(0, z, R, E.S)[0]); h = misch(q * 0.75 + 0.25 * E.amp * boden(0, 0.01, R, E.S)[0], h, k * k * (3 - 2 * k)); } }
  return h;
}
/**
 * Stellt alle Schichten auf. @returns {Array} je Schicht { s: Schicht, d: Float32Array mit je 8 Zahlen: x, y über Grund, z, Größe, Drehung, Neigung, Richtung der Neigung, Zufall }
 */
export function stellen(E) {
  const out = []; let innen = 0; bereit(E.grund);
  for (const s of E.schichten) {
    const Q = ROLLEN[s.rolle], rnd = rng(s.seed), S = Q.S === 's' ? E.S : Q.S === 'd' ? E.S * 2 : Q.S === 'x' ? s.S || 1 : 1, n = s.n, d = [], R = E.R, paar = s.rolle === 'allee' || s.rolle === 'tor'; vm.load(s.prog); M[0] = M[1] = 0;
    for (let j = 0; j < n; j++) {
      I[0] = n > 1 ? j / (n - 1) : 0.5; I[1] = j & 1; I[2] = Math.cos(j * 2.39996); I[3] = Math.sin(j * 2.39996); I[4] = rnd() * 2 - 1; vm.run(I, M, O); const gr = s.gross * (Q.n[1] > 1 || S > 1 ? 0.55 + 0.9 * O[5] : 1), we = O[0], wi = O[1], ho = O[2], dr = O[3], ne = O[4] * (Q.luft ? 1.2 : 0.35);
      if (paar) { const v = s.rolle === 'tor' ? 1 : n > 1 ? j / (n - 1) : 0, z = R * misch(s.r1, s.r0, v), x = E.wegbreite * 0.5 + gr * 0.32 + (s.rolle === 'tor' ? E.wegbreite * 0.25 : 0.6 + 2.5 * we * O[10]); for (const k of [-1, 1]) d.push(k * x, 0, z, gr, k > 0 ? -dr * 3.14 : dr * 3.14, ne, k > 0 ? 1.5708 : -1.5708, I[4]); continue; }
      for (let k = 0; k < S; k++) {
        const a = ((k + wi) / S) * TAU + s.phase, rr = R * misch(s.r0, s.r1, we), x = Math.sin(a) * rr, z = Math.cos(a) * rr, y = Q.luft ? misch(s.y0, s.y1, ho) : 0;
        if (!Q.frei && E.weg && z > 0 && Math.abs(x) < E.wegbreite * 0.62 + Math.min(4, gr * 0.22)) continue; if (s.rolle !== 'herz' && !Q.luft && rr < innen + gr * 0.2) continue; if (!Q.frei && z > R * 0.92 && Math.abs(x) < NAHTOR + gr * 0.4 && gr > 2) continue;      // am Eingang bleibt der Blick frei
        d.push(x, y, z, gr, a + dr * 3.14159, ne, a, I[4]);
      }
    }
    if (s.rolle === 'herz') innen = s.gross * (s.fuss ?? 0.35) * 1.05 + 1.5; out.push({ s, d: Float32Array.from(d) });
  } return out;
}

// ─────────────────────────────────────────────────────────────── Zeichnen (ohne Grafikkarte) ──

const PX = new Float32Array(30000), PY = new Float32Array(30000), PZ = new Float32Array(30000), NL = new Float32Array(30000), FARB = new Map();
/** Ein Bild: Farbe (linear), Tiefe, und von welcher Schicht jeder Punkt stammt (−1 Himmel, 0 Grund) */
export class Bild {
  constructor(w, h) { this.w = w; this.h = h; const n = w * h; this.z = new Float32Array(n); this.c = new Float32Array(n * 3); this.wer = new Int8Array(n); this.gl = new Float32Array(n); }
  leer() { this.z.fill(0); this.wer.fill(-1); this.gl.fill(0); return this; }
  /** Kamera bei (x, y, z), Blick auf (a, b, c), Bildwinkel senkrecht in Grad */
  kamera(x, y, z, a, b, c, fov) { let fx = a - x, fy = b - y, fz = c - z; const l = LEN(fx, fy, fz); fx /= l; fy /= l; fz /= l; const k = LEN(fx, fz) || 1, rx = -fz / k, rz = fx / k; this.K = { x, y, z, fx, fy, fz, rx, rz, ux: -fy * rz * 1 === 0 ? 0 : -(rz * fy), uy: rz * fx - rx * fz, uz: rx * fy, f: this.h / 2 / Math.tan((fov * Math.PI) / 360) }; const K = this.K; K.ux = 0 * fz - rz * fy; K.uy = rz * fx - rx * fz; K.uz = rx * fy - 0 * fx; return this; }
  /** Netz m mit eigenen Farben col an (x, y, z), Größe s, gedreht um yaw, geneigt um al in Richtung a */
  netz(m, col, x, y, z, s, yaw, al, a, nr, leucht, L) {
    const { w, h, K } = this, { p, n, x: ix } = m, N = p.length / 3, cy = Math.cos(yaw), sy = Math.sin(yaw), ca = Math.cos(al), sa = Math.sin(al), ax = Math.sin(a), az = Math.cos(a), hw = w / 2, hh = h / 2; let vorn = 0;
    for (let i = 0; i < N; i++) {
      const e = i * 3; let X = p[e] * s, Y = p[e + 1] * s, Z = p[e + 2] * s, q = X * cy + Z * sy; Z = Z * cy - X * sy; X = q; let U = n[e] * cy + n[e + 2] * sy, V = n[e + 1], W = n[e + 2] * cy - n[e] * sy;
      if (al) { const u = X * ax + Z * az, u2 = u * ca + Y * sa; Y = Y * ca - u * sa; X += (u2 - u) * ax; Z += (u2 - u) * az; const v = U * ax + W * az, v2 = v * ca + V * sa; V = V * ca - v * sa; U += (v2 - v) * ax; W += (v2 - v) * az; }
      X += x - K.x; Y += y - K.y; Z += z - K.z; const d = X * K.fx + Y * K.fy + Z * K.fz; PZ[i] = d > 0.4 ? 1 / d : 0; if (d > 0.4) { PX[i] = hw + ((X * K.rx + Z * K.rz) * K.f) / d; PY[i] = hh - ((X * K.ux + Y * K.uy + Z * K.uz) * K.f) / d; vorn++; } const l = U * L[0] + V * L[1] + W * L[2]; NL[i] = L[3] * (l > 0 ? l : -0.35 * l) + L[4] * (0.65 + 0.35 * V);
    } if (vorn) this._drei(ix, col, nr, leucht);
  }
  _drei(ix, col, nr, leucht) {
    const { w, h, z, c, wer, gl } = this;
    for (let t = 0; t < ix.length; t += 3) {
      const a = ix[t], b = ix[t + 1], d = ix[t + 2]; if (!PZ[a] || !PZ[b] || !PZ[d]) continue; const x0 = PX[a], y0 = PY[a], x1 = PX[b], y1 = PY[b], x2 = PX[d], y2 = PY[d], A = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0); if (A < 1e-4 && A > -1e-4) continue;
      let l = Math.ceil(Math.min(x0, x1, x2) - 0.5), r = Math.floor(Math.max(x0, x1, x2) - 0.5), o = Math.ceil(Math.min(y0, y1, y2) - 0.5), u = Math.floor(Math.max(y0, y1, y2) - 0.5); if (l < 0) l = 0; if (o < 0) o = 0; if (r >= w) r = w - 1; if (u >= h) u = h - 1; if (l > r || o > u) continue;
      const iA = 1 / A, li = (NL[a] + NL[b] + NL[d]) / 3, R = (col[a * 3] + col[b * 3] + col[d * 3]) / 765, G = (col[a * 3 + 1] + col[b * 3 + 1] + col[d * 3 + 1]) / 765, B = (col[a * 3 + 2] + col[b * 3 + 2] + col[d * 3 + 2]) / 765;
      for (let y = o; y <= u; y++) for (let x = l; x <= r; x++) { const fx = x + 0.5, fy = y + 0.5, wb = ((fx - x0) * (y2 - y0) - (fy - y0) * (x2 - x0)) * iA, wd = ((x1 - x0) * (fy - y0) - (y1 - y0) * (fx - x0)) * iA, wa = 1 - wb - wd; if (wa < 0 || wb < 0 || wd < 0) continue; const q = PZ[a] * wa + PZ[b] * wb + PZ[d] * wd, i = y * w + x; if (q <= z[i]) continue; z[i] = q; const e = i * 3, f = li + leucht; c[e] = R * f; c[e + 1] = G * f; c[e + 2] = B * f; wer[i] = nr; gl[i] = leucht * (0.3 * R + 0.6 * G + 0.1 * B); }
    }
  }
}

/** Licht eines Genres: Richtung zur Sonne, Stärke der Sonne, Himmelslicht */
function licht(g) { const n = g.sonne < 0 ? Math.min(1, -g.sonne / 8) : 0, a = Math.max(6, Math.abs(g.sonne)) * 0.01745, c = Math.cos(a); return { L: [-0.62 * c, Math.sin(a), 0.78 * c, misch(0.95, 0.12, n), misch(0.42, 0.13, n)], nacht: n }; }
const GP = {};
/** Der Grund als Netz: Ringe mal Strahlen */
function grundnetz(E, ringe, strahlen, g) {
  const key = `${ringe}x${strahlen}`, T = GP[key] ||= { p: new Float32Array(((ringe + 2) * strahlen + 1) * 3), n: new Float32Array(((ringe + 2) * strahlen + 1) * 3), x: null, c: new Uint8Array(((ringe + 2) * strahlen + 1) * 3), o: new Float32Array((ringe + 2) * strahlen + 1) }, R = E.R, o = [0, 0, 0], u = [0, 0, 0]; if (!T.x) { const X = []; for (let i = 0; i < strahlen; i++) { const k = (i + 1) % strahlen; X.push(0, 1 + i, 1 + k); for (let j = 0; j < ringe + 1; j++) { const a = 1 + j * strahlen + i, b = 1 + j * strahlen + k; X.push(a, a + strahlen, b, b, a + strahlen, b + strahlen); } } T.x = Uint32Array.from(X); }
  const setz = (k, x, z, l) => { const h = hoehe(E, x, z), B = boden(x, z, R, E.S), rand = klemm((l / R - 0.82) / 0.36, 0, 1), weg = E.weg && z > 0 && Math.abs(x) < E.wegbreite * 0.5 && l < R * 1.2 ? 1 : 0, mu = B[1] > 0 && l < R * 1.02 ? 1 : 0; T.p[k * 3] = x; T.p[k * 3 + 1] = h * (1 - rand); T.p[k * 3 + 2] = z; T.n[k * 3 + 1] = 1; oklch(klemm(E.grundfarbe[1] + 0.25 * B[3], 0.04, 0.96), 0.16 * E.grundfarbe[2] * (1 + 0.6 * B[4]), E.grundfarbe[0] + 0.12 * B[2], o); const q = weg ? 0.75 : mu; if (q) { oklch(E.musterfarbe[1], 0.17 * E.musterfarbe[2], E.musterfarbe[0], u); for (let j = 0; j < 3; j++) o[j] = misch(o[j], u[j], q); } T.o[k] = q * g.glut; for (let j = 0; j < 3; j++) T.c[k * 3 + j] = Math.round(o[j] * 255); };
  bereit(E.grund); setz(0, 0, 0.01, 0); for (let j = 0; j < ringe + 2; j++) { const l = j < ringe ? (R * 1.18 * (j + 1)) / ringe : j === ringe ? R * 3 : R * 14; for (let i = 0; i < strahlen; i++) { const a = (i / strahlen) * TAU; setz(1 + j * strahlen + i, Math.sin(a) * l, Math.cos(a) * l, l); } }
  // Neigung aus den Nachbarn
  for (let j = 0; j < ringe; j++) for (let i = 0; i < strahlen; i++) { const k = 1 + j * strahlen + i, q = 1 + j * strahlen + ((i + 1) % strahlen), v = k + strahlen, ax = T.p[q * 3] - T.p[k * 3], ay = T.p[q * 3 + 1] - T.p[k * 3 + 1], az = T.p[q * 3 + 2] - T.p[k * 3 + 2], bx = T.p[v * 3] - T.p[k * 3], by = T.p[v * 3 + 1] - T.p[k * 3 + 1], bz = T.p[v * 3 + 2] - T.p[k * 3 + 2]; let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = LEN(nx, ny, nz) || 1, s = ny < 0 ? -1 : 1; T.n[k * 3] = (s * nx) / l; T.n[k * 3 + 1] = (s * ny) / l; T.n[k * 3 + 2] = (s * nz) / l; } return T;
}

/**
 * Zeichnet einen Entwurf. blick: 'tor' (so kommt man an), 'oben', 'mitte'; fein: Feinheit der Teile (0 am feinsten)
 * @returns {object} { b: Bild, nacht } – noch ohne Himmel und Dunst
 */
export function zeichne(E, g, netz, b, blick = 'tor', fein = 2, grob = true) {
  const { L, nacht } = licht(g), P = E._auf ||= stellen(E), T = grundnetz(E, grob ? 22 : 90, grob ? 54 : 260, g), R = E.R, herz = E.schichten.find((s) => s.rolle === 'herz')?.gross || 20; b.leer(); bereit(E.grund);
  if (blick === 'tor') { const z = R * 1.32; b.kamera(R * 0.05, hoehe(E, 0, R * 0.99) * 0.3 + 5.5, z, 0, Math.max(6, herz * 0.42), 0, 58); } else if (blick === 'oben') b.kamera(R * 1.0, R * 1.15, R * 1.25, 0, herz * 0.12, 0, 46); else { const x = R * 0.4, z = R * 0.34; b.kamera(x, hoehe(E, x, z) + 2.6, z, -R * 0.12, herz * 0.36, -R * 0.2, 66); }
  b.netz(T, T.c, 0, 0, 0, 1, 0, 0, 0, 0, 0, L); if (nacht || g.glut > 0.3) { const { w, h } = b, k = g.glut * misch(0.25, 0.9, nacht), m = E.musterfarbe, o = [0, 0, 0]; oklch(m[1], 0.17 * m[2], m[0], o); /* leuchtendes Muster: dort, wo der Grund Muster ist */ for (let i = 0; i < w * h; i++) if (b.wer[i] === 0 && !(b.z[i] <= 0)) { const e = i * 3, s = (b.c[e] * o[0] + b.c[e + 1] * o[1] + b.c[e + 2] * o[2]) / (LEN(b.c[e], b.c[e + 1], b.c[e + 2]) * LEN(o[0], o[1], o[2]) + 1e-6), q = s > 0.93 && b.c[e] + b.c[e + 1] + b.c[e + 2] > 0.35 * (o[0] + o[1] + o[2]) * (L[4] + 0.3) ? k : 0; if (q) { for (let j = 0; j < 3; j++) b.c[e + j] += o[j] * q; b.gl[i] = q * 0.5; } } }
  P.forEach(({ s, d }, nr) => {
    const Q = ROLLEN[s.rolle], e = s.rolle === 'herz' || s.gross > 12 ? Math.max(0, fein - 1) : fein, m = teilnetz(s.teil, e, netz), key = `${s.farbe.join()}|${E.genreId}|${e}`, F = (s.teil.farben ||= new Map()); let col = F.get(key); if (!col) { if (F.size > 24) F.clear(); F.set(key, (col = faerbe(m.c, g, s.farbe))); }
    const leucht = (Q.leucht || g.leucht * (s.glueh ? 1 : 0.22)) * misch(0.25, 0.95, nacht) + m.glow * 0.5 * nacht, weit = blick === 'oben'; let step = 1; if (grob && d.length > 8 * 90) step = Math.ceil(d.length / (8 * 90));
    for (let i = 0; i < d.length; i += 8 * step) { const x = d[i], z = d[i + 2], gr = d[i + 3]; if (weit && s.rolle === 'himmel') continue; const y = Q.luft ? d[i + 1] : hoehe(E, x, z) * (1 - klemm((Math.sqrt(x * x + z * z) / R - 0.82) / 0.36, 0, 1)) - 0.02 * gr; b.netz(m, col, x, y, z, gr, d[i + 4], d[i + 5], d[i + 6], nr + 1, leucht, L); }
  });
  return { b, nacht, g };
}
/** Himmel, Dunst und Licht: aus dem Rohbild ein Bild, wie man es sähe. out: Float32 (linear) */
export function luft({ b, nacht, g }, dichte = 1) {
  const { w, h, z, c, wer, K } = b, D = g.dunst, s = [g.tint[0], g.tint[1], g.tint[2]], q = 0.0012 * g.dicht * 6 + 0.012 * g.nebel, hell = misch(1, 0.34, nacht);
  for (let i = 0; i < w * h; i++) { const e = i * 3; if (wer[i] < 0) { const y = Math.floor(i / w), o = klemm((h * 0.62 - y) / h + K.fy, 0, 1), sky = [misch(0.42, 0.16, o), misch(0.56, 0.32, o), misch(0.72, 0.66, o)]; for (let j = 0; j < 3; j++) c[e + j] = misch(sky[j] * s[j], D[j], klemm(g.dicht * 1.5 * (1 - o * 0.75), 0, 1)) * (nacht ? misch(1, j === 2 ? 0.26 : 0.12, nacht) : 1) + (nacht ? D[j] * 0.35 * nacht * (1 - o) : 0); continue; } const d = 1 / z[i], f = 1 - Math.exp(-d * q * dichte); for (let j = 0; j < 3; j++) c[e + j] = misch(c[e + j] * s[j] * misch(1, 1.15, nacht), D[j] * hell, f); }
  return b;
}

// ──────────────────────────────────────────────────────────────────────────── Entwerfen ──

/**
 * Der Baukasten: alles Gute aus der Bibliothek, je Bereich. sinn: Schönheitssinn. Mitgeführt wird, was die Auswahl braucht:
 * Noten in allen drei Stimmungen, Farbe, Schlankheit.
 */
export function vorrat(studio, welt, sinn, je = 90, mehr = []) {
  const V = { ordnung: [] };
  for (const id of ['form', 'koerper', 'wesen', 'bauwerk', 'gebilde', 'mensch']) {
    const L = [], schon = new Set(), dazu = (p, f, rez, name) => { if (!p || schon.has(p.hash)) return; schon.add(p.hash); L.push({ dom: id, p, f, rez, seed: 7, name, note: [0, 1, 2].map((k) => sinn.note(id, f, k)), schlank: f[4], hell: f[9], satt: f[8] }); }, d = studio.dom[id];
    for (const a of welt?.arten || []) if (a.dom === id && a.f && !a.geist) dazu(a.p, a.f, a.rez, a.name);
    if (d) for (const k of [0, 1, 2]) { const E = d.schools.flatMap((s) => s.pop.list.map((e) => ({ e, s, v: sinn.werk(id, e, k) }))).sort((x, y) => y.v - x.v).slice(0, je / 2); for (const { e, s } of E) dazu(canon(e.p, studio.g.lib), e.f, s.pop.area.rezept, ''); }
    for (const t of mehr) if (t.dom === id && !schon.has(t.p.hash)) { schon.add(t.p.hash); L.push(t.note ? t : { ...t, seed: 7, name: t.name || '', note: [0, 1, 2].map((k) => sinn.note(id, t.f, k)), schlank: t.f[4], hell: t.f[9], satt: t.f[8] }); }
    V[id] = L; if (id === 'gebilde') V.ordnung = L.slice(0, 400).map((x) => x.p);
  } return V;
}
/** Welches Teil passt? Güte in der Stimmung des Ortes, Eignung für die Rolle, etwas Zufall */
function teil(rnd, g, V, rolle) {
  const Q = ROLLEN[rolle], W = Object.fromEntries(Object.entries(Q.teile).map(([d, q]) => [d, V[d]?.length ? q * (d === 'mensch' ? 1 : g.teile[d] ?? 1) : 0])), dom = waehle(rnd, W); if (!dom) return null; const L = V[dom]; let b = null, bv = -1e9;
  for (let i = 0; i < 14; i++) { const t = aus(rnd, L), eig = rolle === 'herz' ? 0.5 * Math.min(1.5, Math.max(-1, t.schlank)) + 0.2 * (t.f[11] - 2) : rolle === 'teppich' ? -0.5 * Math.max(0, t.schlank) - 0.3 * t.f[11] * 0.3 : rolle === 'himmel' ? -0.5 * Math.abs(t.schlank - 0.1) + 0.3 * t.f[11] * 0.4 : rolle === 'wacht' || rolle === 'tor' ? 0.5 * t.schlank : 0, v = t.note[g.k] * 0.55 + eig + rnd() * 1.6; if (v > bv) { bv = v; b = t; } } return b;
}
/** Eine neue Schicht */
function schicht(rnd, g, V, rolle, E) {
  const Q = ROLLEN[rolle], t = teil(rnd, g, V, rolle); if (!t) return null; const u = (a) => misch(a[0], a[1], rnd()), art = artOrdnung(rolle), P = saat()[art], prog = art !== 'streu' && V.ordnung.length && rnd() < 0.3 ? aus(rnd, V.ordnung) : aus(rnd, P); let r0 = u(Q.r), r1 = u(Q.r); if (r0 > r1) [r0, r1] = [r1, r0]; if (Q.n[1] > 14) { r0 = Q.r[0]; r1 = Q.r[1]; } if (rolle === 'allee') { r0 = Q.r[0]; r1 = Q.r[1]; }
  const y = Q.y ? [u(Q.y), u(Q.y)].sort((a, b) => a - b) : [0, 0]; return { rolle, teil: t, prog, seed: 1 + Math.floor(rnd() * 1e6), n: Math.round(u(Q.n)), S: Q.S === 'x' ? aus(rnd, [1, 1, 2, 3, E.S]) : 1, r0, r1, y0: y[0], y1: y[1], gross: Q.gross[0] * (Q.gross[1] / Q.gross[0]) ** rnd() * (rolle === 'herz' ? klemm(E.R / 95, 0.75, 1.35) : 1), phase: rnd() < 0.5 ? 0 : rnd() * TAU, farbe: [Math.floor(rnd() * g.h.length), (rnd() - 0.5) * 0.16, 0.75 + rnd() * 0.6], glueh: rnd() < g.leucht * 0.7, gang: Q.luft ? aus(rnd, ['schwebt', 'schwebt', 'dreht', 'kreist']) : rnd() < 0.12 ? 'dreht' : 'steht', fuss: undefined };
}
/** Würfelt einen ganzen Ort. gj: Genre (siehe genres.js · genre) */
export function wuerfeln(rnd, gj, V, g = genre(gj)) {
  const S = aus(rnd, [3, 4, 5, 6, 6, 7, 8, 9, 12]), R = 62 + 66 * rnd(), art = aus(rnd, g.gelaende), E = { genre: gj, genreId: g.id, R, S, amp: { platz: 5, terrassen: 5 + 7 * rnd(), schale: 6 + 8 * rnd(), huegel: 6 + 10 * rnd(), krater: 6 + 8 * rnd() }[art] || 4 + 5 * rnd(), grund: canon(parse(GELAENDE[art], GRUND)), gelaende: art, mitte: 7 + 7 * rnd(), weg: rnd() < 0.86 ? 1 : 0, wegbreite: 3.4 + 3 * rnd(), grundfarbe: [g.grund[0] + (rnd() - 0.5) * 0.08, klemm(g.grund[1] + (rnd() - 0.5) * 0.14, 0.06, 0.94), g.grund[2] * (0.7 + 0.6 * rnd())], musterfarbe: [g.muster[0] + (rnd() - 0.5) * 0.08, klemm(g.muster[1] + (rnd() - 0.5) * 0.1, 0.1, 0.95), g.muster[2] * (0.8 + 0.4 * rnd())], schichten: [] };
  for (const rolle of ROLLENLISTE) { if (rnd() > ROLLEN[rolle].drin) continue; const s = schicht(rnd, g, V, rolle, E); if (s) E.schichten.push(s); if (['schweb', 'busch', 'teppich', 'kranz'].includes(rolle) && rnd() < 0.5) { const q = schicht(rnd, g, V, rolle, E); if (q) E.schichten.push(q); } }
  E.schichten = E.schichten.slice(0, MAX_SCHICHTEN); return fussmass(E);
}
export const MAX_SCHICHTEN = 14;
const fussmass = (E) => { const h = E.schichten.find((s) => s.rolle === 'herz'); if (h) h.fuss = Math.min(0.6, h.teil.f ? 0.5 * 2 ** -Math.max(-0.5, h.teil.schlank) : 0.35); E._auf = null; return E; };

// ───────────────────────────────────────────────────────────────────────────── Ansehen ──

/** Was das Auge an einem Ort misst (t: Blick vom Tor, m: Blick aus der Mitte, o: von oben). Reihenfolge gehört zum gespeicherten Wissen – nur hinten anfügen. */
export const ORT_SIGHT = ['tVoll', 'tSaum', 'tTiefe', 'tSymm', 'tKontrast', 'tHell', 'tBunt', 'tToene', 'tFein', 'tGrob', 'tSorten', 'tWahr', 'tHoch', 'tGlut', 'mVoll', 'mTiefe', 'mKontrast', 'mFein', 'mSorten', 'mBunt', 'oVoll', 'oSymm', 'oFein', 'grund'];
let TB = null, OB = null; const F = new Float64Array(ORT_SIGHT.length), LAB = [0, 0, 0];
function messen(b, at, voll) {
  const { w, h, c, wer, z, gl } = b, n = w * h, L = b.L ||= new Float32Array(n), seen = new Uint16Array(20); let ob = 0, l1 = 0, l2 = 0, C = 0, ca = 0, cb = 0, d1 = 0, d2 = 0, fein = 0, sy = 0, sn = 0, g = 0, wahr = 0, top = h, saum = 0, alt = -1;
  for (let i = 0; i < n; i++) { const e = i * 3, t = (x) => { x *= 1.9; return Math.max(0, Math.min(1, (x * (x + 0.0245786)) / (x * (0.983729 * x + 0.432951) + 0.238081))); }; oklab(t(c[e]), t(c[e + 1]), t(c[e + 2]), LAB); L[i] = LAB[0]; l1 += LAB[0]; l2 += LAB[0] * LAB[0]; const q = LEN(LAB[1], LAB[2]); C += q; ca += LAB[1]; cb += LAB[2]; const k = wer[i]; if (k > 0) { ob++; const d = -Math.log(z[i]); d1 += d; d2 += d * d; seen[k < 20 ? k : 19]++; if (gl[i] > 0.12) g++; if (k === b.herz) { wahr++; const y = Math.floor(i / w); if (y < top) top = y; } } }
  for (let y = 0; y < h; y++) for (let x = 0; x < w - 1; x++) { const i = y * w + x; fein += Math.abs(L[i] - L[i + 1]); if (y < h - 1) fein += Math.abs(L[i] - L[i + w]); if (x < w / 2) { sy += Math.abs(L[i] - L[y * w + w - 1 - x]); sn++; } }
  for (let x = 0; x < w; x++) { let y = 0; while (y < h && wer[y * w + x] < 1) y++; if (alt >= 0) saum += Math.min(20, Math.abs(y - alt)); alt = y; }
  let grob = 0; const B = 8, gw = Math.floor(w / B), gh = Math.floor(h / B), M = []; for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { let s = 0; for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) s += L[(j * B + y) * w + i * B + x]; M.push(s / 64); } const mm = M.reduce((p, q) => p + q, 0) / M.length; grob = Math.sqrt(M.reduce((p, q) => p + (q - mm) ** 2, 0) / M.length);
  let so = 0; for (const x of seen) if (x > n * 0.0022) so++; const m = l1 / n, tiefe = ob > 20 ? Math.sqrt(Math.max(0, d2 / ob - (d1 / ob) ** 2)) : 0, sd = Math.sqrt(Math.max(0, l2 / n - m * m)); C /= n;
  const R = { voll: ob / n, saum: saum / w / h * 12, tiefe, symm: 1 - (sy / sn) / (sd + 0.03), kontrast: sd, hell: m, bunt: C, toene: C > 1e-4 ? 1 - LEN(ca, cb) / n / C : 0, fein: fein / n, grob, sorten: so, wahr: Math.sqrt(wahr / n), hoch: wahr ? 1 - top / h : 0, glut: Math.sqrt(g / n) }; voll.forEach((k, i) => { F[at + i] = R[k]; });
}
/** Sieht einen Entwurf an. @returns {Float64Array|null} Messwerte; null, wenn sich dort nicht gehen lässt oder nichts zu sehen ist */
export function ansehen(E, netz, g = genre(E.genre)) {
  TB ||= new Bild(136, 85); OB ||= new Bild(88, 88); const herz = E.schichten.findIndex((s) => s.rolle === 'herz') + 1; TB.herz = OB.herz = herz; E._auf = null;
  bereit(E.grund); let steil = 0; for (let i = 0; i < 60; i++) { const a = i * 2.39996, r = E.R * Math.sqrt((i + 0.5) / 60), x = Math.sin(a) * r, z = Math.cos(a) * r, y = hoehe(E, x, z); if (Math.abs(hoehe(E, x + 1, z) - y) + Math.abs(hoehe(E, x, z + 1) - y) > 1.15) steil++; } if (steil > 14) return null;
  luft(zeichne(E, g, netz, TB, 'tor', 2)); messen(TB, 0, ['voll', 'saum', 'tiefe', 'symm', 'kontrast', 'hell', 'bunt', 'toene', 'fein', 'grob', 'sorten', 'wahr', 'hoch', 'glut']); if (F[0] < 0.015) return null;
  luft(zeichne(E, g, netz, TB, 'mitte', 2)); messen(TB, 14, ['voll', 'tiefe', 'kontrast', 'fein', 'sorten', 'bunt']); luft(zeichne(E, g, netz, OB, 'oben', 2), 0.3); messen(OB, 20, ['voll', 'symm', 'fein']); F[23] = steil / 60; return F;
}

// ──────────────────────────────────────────────────────────────────────────── Verändern ──

/** Ein Kind eines Entwurfs: ein bis vier Eingriffe. mut: Mutator (vary.js), pa: zweiter Entwurf, aus dem Schichten kommen können */
export function aendern(rnd, E, V, mut, pa = null) {
  const g = genre(E.genre), K = { ...E, schichten: E.schichten.map((s) => ({ ...s, farbe: s.farbe.slice() })), _auf: null }, gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(TAU * rnd()), zahl = (x, [a, b], s = 0.25) => klemm(x + gauss() * s * (b - a), a, b), n = 1 + Math.floor(rnd() * rnd() * 5);
  for (let k = 0; k < n; k++) {
    const x = rnd(), i = Math.floor(rnd() * K.schichten.length), s = K.schichten[i], Q = s && ROLLEN[s.rolle];
    if (x < 0.2 && s) { const t = teil(rnd, g, V, s.rolle); if (t) s.teil = t; }                                                                    // ein anderes Teil
    else if (x < 0.36 && s) { const art = artOrdnung(s.rolle); s.prog = rnd() < 0.6 ? canon(breed(rnd, s.prog, mut, { mate: V.ordnung.length ? aus(rnd, V.ordnung) : s.prog, max: 90, stau: 0.4 })) || s.prog : art !== 'streu' && V.ordnung.length && rnd() < 0.5 ? aus(rnd, V.ordnung) : aus(rnd, saat()[art]); }      // anders angeordnet
    else if (x < 0.56 && s) { const f = Math.floor(rnd() * 5); if (f === 0) s.gross = klemm(s.gross * Math.exp(gauss() * 0.35), Q.gross[0] * 0.8, Q.gross[1] * 1.25); if (f === 1) { s.r0 = zahl(s.r0, Q.r); s.r1 = Math.max(s.r0, zahl(s.r1, Q.r)); } if (f === 2) s.n = Math.round(klemm(s.n * Math.exp(gauss() * 0.4) + gauss() * 0.6, Q.n[0], Q.n[1] * 1.2)); if (f === 3 && Q.y) { s.y0 = zahl(s.y0, Q.y); s.y1 = Math.max(s.y0, zahl(s.y1, Q.y)); } if (f === 4) s.phase = rnd() < 0.5 ? 0 : rnd() * TAU; }
    else if (x < 0.7 && s) { if (rnd() < 0.4) s.farbe[0] = Math.floor(rnd() * 4); s.farbe[1] = klemm(s.farbe[1] + gauss() * 0.08, -0.25, 0.25); s.farbe[2] = klemm(s.farbe[2] * Math.exp(gauss() * 0.25), 0.4, 1.7); if (rnd() < 0.2) s.glueh = !s.glueh; }
    else if (x < 0.78) { const rolle = aus(rnd, ROLLENLISTE.filter((r) => r !== 'herz')), q = K.schichten.length < MAX_SCHICHTEN && schicht(rnd, g, V, rolle, K); if (q) K.schichten.push(q); }
    else if (x < 0.83) { if (K.schichten.length > 5 && s.rolle !== 'herz') K.schichten.splice(i, 1); }
    else if (x < 0.9) { if (pa) { const q = aus(rnd, pa.schichten), j = K.schichten.findIndex((y) => y.rolle === q.rolle), c = { ...q, farbe: q.farbe.slice() }; if (j >= 0 && rnd() < 0.7) K.schichten[j] = c; else if (K.schichten.length < MAX_SCHICHTEN) K.schichten.push(c); } }
    else if (x < 0.96) { const f = Math.floor(rnd() * 5); if (f === 0) K.grund = canon(breed(rnd, K.grund, mut, { mate: pa?.grund || K.grund, max: 70, stau: 0.4 })) || K.grund; if (f === 1) { K.gelaende = aus(rnd, g.gelaende); K.grund = canon(parse(GELAENDE[K.gelaende], GRUND)); } if (f === 2) K.S = aus(rnd, [3, 4, 5, 6, 7, 8, 9, 12]); if (f === 3) K.amp = klemm(K.amp * Math.exp(gauss() * 0.3), 1, 17); if (f === 4) K.R = klemm(K.R * Math.exp(gauss() * 0.12), 58, 135); }
    else { const m = rnd() < 0.5 ? 'grundfarbe' : 'musterfarbe', c = K[m].slice(); c[0] = klemm(c[0] + gauss() * 0.04, g[m === 'grundfarbe' ? 'grund' : 'muster'][0] - 0.06, g[m === 'grundfarbe' ? 'grund' : 'muster'][0] + 0.06); c[1] = klemm(c[1] + gauss() * 0.08, 0.05, 0.95); c[2] = klemm(c[2] * Math.exp(gauss() * 0.2), 0, 1.2); K[m] = c; if (rnd() < 0.3) K.wegbreite = klemm(K.wegbreite + gauss(), 3, 8); if (rnd() < 0.1) K.weg = 1 - K.weg; }
  } return fussmass(K);
}

// ──────────────────────────────────────────────────────────────────────────── Bauplatz ──

/**
 * Ein Vorhaben: Aus vielen Entwürfen für ein Genre wird durch Verändern, Kreuzen und Auslesen ein guter. Lässt sich in Scheiben
 * führen und ist nach jedem Schritt vorzeigbar (best).
 */
export class Bauplatz {
  /** @param {object} o { rnd, V: Baukasten, genre: siehe genres.js, sinn: Schönheitssinn, netz, mut, start: frühere Entwürfe, zahl: so viele leben zugleich } */
  constructor({ rnd, V, genre: gj, sinn, netz, mut, start = [], zahl = 14 }) { Object.assign(this, { rnd, V, gj, sinn, netz, mut, zahl }); this.g = genre(gj); this.L = []; this.n = 0; this.offen = start.slice(); this.stau = 0; }
  get best() { return this.L[0] || null; }
  _pruef(E) { this.n++; const f = ansehen(E, this.netz, this.g); E._auf = null; if (!f) return null; const x = { E, f: Float64Array.from(f), herz: E.schichten.find((s) => s.rolle === 'herz')?.teil.p.hash }; x.note = this.sinn.note('ort', x.f, 0); return x; }
  /** Ein Entwurf mehr */
  schritt() {
    const { rnd, L, V, mut } = this; let E; if (this.offen.length) E = this.offen.pop(); else if (this.n < this.zahl * 2 || rnd() < 0.02) E = wuerfeln(rnd, this.gj, V, this.g); else { const wahl = () => L[Math.min(L.length - 1, Math.floor(rnd() * rnd() * L.length))]; if (!L.length) E = wuerfeln(rnd, this.gj, V, this.g); else { const ma = wahl(), pa = wahl(); E = aendern(rnd, ma.E, V, mut, pa === ma ? null : pa.E); } }
    const x = this._pruef(E); if (!x) return 0; const zw = L.filter((y) => y.herz === x.herz), schwach = zw.length >= 3 ? zw[zw.length - 1] : L.length >= this.zahl ? L[L.length - 1] : null;      // höchstens drei Entwürfe mit demselben Wahrzeichen
    if (schwach) { if (x.note <= schwach.note + 1e-6) { this.stau++; return 0; } L.splice(L.indexOf(schwach), 1); } const alt = L[0]?.note ?? -1; let i = 0; while (i < L.length && L[i].note >= x.note) i++; L.splice(i, 0, x); this.stau = i ? this.stau + 1 : 0; return x.note > alt ? 2 : 1;
  }
}

// ─────────────────────────────────────────────────────────────────────────── Aufheben ──

const z3 = (x) => Number(x.toFixed(3)), sig3 = { grund: GRUND };
/** Ein Entwurf als Daten. teilText(t) → { d: Bereich, p: Programm knapp, r: Rezept } */
export function ortText(E) { const T = new Map(), teile = [], nr = (t) => { const k = t.p.hash + (t.rez ? t.rez.ort : ''); if (!T.has(k)) { T.set(k, teile.length); teile.push({ d: t.dom, p: knapp(t.p), n: t.name || undefined, r: t.rez ? { ort: t.rez.ort, gang: t.rez.gang, teile: t.rez.teile.map((q) => [q.dom, knapp(q.p)]) } : undefined }); } return T.get(k); };
  return { genre: E.genre, R: z3(E.R), S: E.S, amp: z3(E.amp), grund: knapp(E.grund), gelaende: E.gelaende, mitte: z3(E.mitte), weg: E.weg, wegbreite: z3(E.wegbreite), grundfarbe: E.grundfarbe.map(z3), musterfarbe: E.musterfarbe.map(z3), schichten: E.schichten.map((s) => ({ rolle: s.rolle, t: nr(s.teil), prog: knapp(s.prog), seed: s.seed, n: s.n, S: s.S, r0: z3(s.r0), r1: z3(s.r1), y0: z3(s.y0), y1: z3(s.y1), gross: z3(s.gross), phase: z3(s.phase), farbe: s.farbe.map(z3), glueh: s.glueh ? 1 : 0, gang: s.gang })), teile }; }
const num = (x, a, b, d) => { x = Number(x); return Number.isFinite(x) ? klemm(x, a, b) : d; };
/** Liest einen Entwurf; jedes Programm und jede Zahl wird geprüft. SIG: Signaturen der Bereiche (world.js). null: unbrauchbar */
export function ortLies(j, SIG) {
  if (!j || typeof j !== 'object' || !Array.isArray(j.schichten) || !Array.isArray(j.teile)) return null; const zu = (t, sig) => { const q = lang(t, sig.B), p = q && fromJSON(q, sig, null, 1200); return p ? canon(p) : null; }, wort = (s, n = 40) => String(s ?? '').replace(/[<>&"`]/g, '').slice(0, n);
  const T = j.teile.slice(0, 20).map((t) => { if (!t || !Object.hasOwn(SIG, t.d)) return null; const p = zu(t.p, SIG[t.d]); if (!p) return null; let rez = null; if (t.d === 'gebilde') { const L = (Array.isArray(t.r?.teile) ? t.r.teile.slice(0, 3) : []).map((q) => (Array.isArray(q) && Object.hasOwn(SIG, q[0]) && q[0] !== 'gebilde' ? { dom: q[0], p: zu(q[1], SIG[q[0]]), seed: 7 } : null)); if (!L.length || L.some((q) => !q?.p)) return null; rez = { teile: L, ort: wort(t.r.ort, 8) || 'boden', gang: wort(t.r.gang, 8) || 'steht' }; } return { dom: t.d, p, rez, seed: 7, name: wort(t.n) }; });
  const grund = zu(j.grund, GRUND); if (!grund) return null; const farb = (c, d) => [0, 1, 2].map((i) => num(c?.[i], -2, 3, d[i])), S = [];
  for (const s of j.schichten.slice(0, MAX_SCHICHTEN)) { if (!s || !Object.hasOwn(ROLLEN, s.rolle) || !T[s.t]) continue; const prog = zu(s.prog, GEBILDE); if (!prog) continue; const Q = ROLLEN[s.rolle]; S.push({ rolle: s.rolle, teil: T[s.t], prog, seed: num(s.seed, 1, 2e9, 1) | 0, n: Math.round(num(s.n, 1, Q.n[1] * 1.3, Q.n[0])), S: num(s.S, 1, 12, 1) | 0, r0: num(s.r0, 0, 5, 0.3), r1: num(s.r1, 0, 5, 0.8), y0: num(s.y0, 0, 500, 0), y1: num(s.y1, 0, 500, 0), gross: num(s.gross, 0.1, 260, Q.gross[0]), phase: num(s.phase, -7, 7, 0), farbe: [num(s.farbe?.[0], 0, 9, 0) | 0, num(s.farbe?.[1], -0.4, 0.4, 0), num(s.farbe?.[2], 0, 2, 1)], glueh: !!s.glueh, gang: ['steht', 'schwebt', 'dreht', 'kreist'].includes(s.gang) ? s.gang : 'steht' }); }
  if (S.length < 3) return null; const gj = { a: wort(j.genre?.a, 12), b: j.genre?.b ? wort(j.genre.b, 12) : null, t: num(j.genre?.t, 0.2, 0.7, 0.4), name: wort(j.genre?.name, 24) }, g = genre(gj);
  return fussmass({ genre: gj, genreId: g.id, R: num(j.R, 40, 160, 90), S: num(j.S, 1, 16, 6) | 0, amp: num(j.amp, 0, 20, 5), grund, gelaende: wort(j.gelaende, 12), mitte: num(j.mitte, 2, 20, 8), weg: j.weg ? 1 : 0, wegbreite: num(j.wegbreite, 2, 9, 4), grundfarbe: farb(j.grundfarbe, g.grund), musterfarbe: farb(j.musterfarbe, g.muster), schichten: S });
}
void sig3;
export { licht as genrelicht, TAU, GEBILDE as ORDNUNGSSPRACHE, saat, artOrdnung, waehle, aus, klemm, misch };
void toText; void FARB;
