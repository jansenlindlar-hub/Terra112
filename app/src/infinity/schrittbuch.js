// „Hier stimmt der Boden nicht“: Die letzten Sekunden der Figur, Schritt für Schritt, als kleiner Ablauf, der sich nachrechnen lässt.
//
// Mitgeschrieben wird immer, aber nur im Speicher und nur die letzten fünfzehn Sekunden: Eingaben, Zeitabstände, Ort und Haltung nach jedem Rechenschritt, dazu
// einmal je Sekunde der ganze innere Stand der Figur. Ein Tipp hält das fest, zusammen mit dem Stück Welt ringsum: Boden, Wasser, feste Formen und die Dreiecke,
// die wirklich zu sehen waren. Es kommen keine Fotos, kein Ton und kein Spielstand mit; Bilder auf Flächen bleiben weg, übrig sind nur Ecken und Kanten.
//
// befund() sucht den ersten falschen Schritt, und zwar vor jeder Rettung. Gemessen wird an den sichtbaren Dreiecken, nicht an den Formen, mit denen gerechnet wurde.
// nachspielen() rechnet denselben Gang mit der heutigen Fassung noch einmal. So zeigt sich, ob ein Fehler behoben ist.

import { Player } from '../gameplay/player.js';
import { bus } from '../core/events.js';
import { neu } from './schalter.js';
import { gitter, netzDeck, netzStrahl } from './festnetz.js';
import { abstandN, deckN, deckeN, schiebN, strahlN } from './formen.js';
import { sichtboden } from './boden.js';

const N = 900, F = 18, MODI = ['walk', 'air', 'glide', 'swim'], NIE = -Infinity;
const FELDER = ['heading', 'mode', 'speed', 'agl', 'ground', 'overWater', 'under', 'depth', 'wasser', 'tauchbar', 'steigt', 'neigung', 'hoehe', 'halb', 'vorn', 'hinten', 'biegsam', 'duck', 'huepf', 'landing', 'thrust', 'boost', 'erd', 'flink', 'sprung', 'schwer', 'dive', 'tempo', '_contact', '_step', '_t', '_sent', '_hinab', '_sperre', '_haelt', '_suche', '_kopfueber', '_blick', '_gutT', '_landet'];
/** Zulässig nach dem Messplan (docs/kern16/PLAN-16A.md), in Körperhöhen */
export const GRENZE = { tief: 0.03, tiefSofort: 0.06, dauer: 0.1, hoch: 0.02 };
export const ARTEN = { gesunken: 'Unter dem sichtbaren Boden', durch: 'Durch etwas Festes hindurch', rettung: 'Vom Programm zurückgesetzt', sprung: 'Plötzlich versetzt', schwebt: 'Über dem Boden geschwebt' };

const stand = (P) => { const z = { pos: { ...P.pos }, vel: { ...P.vel }, gut: P.gut ? { ...P.gut } : null, ziel: P._ziel ? { ...P._ziel } : null }; for (const f of FELDER) z[f] = P[f]; return z; };
const b64 = (A) => { const U = new Uint8Array(A.buffer, A.byteOffset, A.byteLength); let s = ''; for (let i = 0; i < U.length; i += 8192) s += String.fromCharCode.apply(null, U.subarray(i, i + 8192)); return btoa(s); };
const aus64 = (s, Art) => { const b = atob(s), U = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) U[i] = b.charCodeAt(i); return new Art(U.buffer); };

export class Schrittbuch {
  constructor(app) { this.app = app; this.D = new Float64Array(N * F); this.n = 0; this.anker = []; this.rettung = []; app.player.protokoll = (h, i, b) => this._schritt(h, i, b); bus.on('halt:rettung', (e) => this.rettung.push({ n: this.n, ...e })); }

  _schritt(dt, inp, bear) {
    const P = this.app.player, o = (this.n % N) * F, D = this.D, vo = ((this.n + N - 1) % N) * F, own = this.app.world.own; if (own !== (this.war?.deref() || null) || (this.n && Math.hypot(P.pos.x - D[vo + 6], P.pos.z - D[vo + 8]) > 12 + 300 * dt)) { this.war = own ? new WeakRef(own) : null; /* nur gemerkt, nicht festgehalten: Sonst bliebe eine verlassene Welt ganz im Speicher */ this.anker.length = this.rettung.length = 0; this.ab = this.n; }          // andere Welt oder versetzt: Hier beginnt ein neuer Ablauf
    if (this.n % 60 === 0 || this.n === this.ab) { this.anker.push({ n: this.n + 1, z: stand(P) }); if (this.anker.length > N / 60 + 1) this.anker.shift(); if (this.rettung.length > 40) this.rettung.shift(); }
    D[o] = dt; D[o + 1] = inp.moveX || 0; D[o + 2] = inp.moveY || 0; D[o + 3] = inp.lift || 0; D[o + 4] = (inp.jump ? 1 : 0) + (inp.run ? 2 : 0) + (P.under ? 4 : 0) + (P.sitz || this.app.guide?.active ? 128 : 0) + MODI.indexOf(P.mode) * 8 + (P.erd ? 32 : 0) + (P.beruehrt ? 256 : 0); P.beruehrt = false; D[o + 5] = bear; D[o + 6] = P.pos.x; D[o + 7] = P.pos.y; D[o + 8] = P.pos.z; D[o + 9] = P.vel.x; D[o + 10] = P.vel.y; D[o + 11] = P.vel.z; D[o + 12] = P.heading; D[o + 13] = P.duck || 0; D[o + 14] = P.huepf || 0; D[o + 15] = P.speed; D[o + 16] = P.neigung; D[o + 17] = P.hoehe; this.n++;
  }
  /** Die letzten sek Sekunden festhalten. @returns {object|null} Fall: reines JSON, sofort speicherbar */
  sichere(sek = 10, notiz = '') {
    const n = Math.min(this.n, N, Math.round(sek * 60)); if (n < 5) return null; const A = this.anker.filter((a) => a.n > this.n - Math.min(this.n, N) && a.n <= this.n - 2).reverse(), start = A.find((a) => this.n - a.n >= n) || A.at(-1); if (!start) return null; const m = this.n - start.n, S = new Float64Array(m * F); for (let k = 0; k < m; k++) { const q = ((start.n + k) % N) * F; S.set(this.D.subarray(q, q + F), k * F); }
    const app = this.app, P = app.player, w = app.world, spiel = app.genesis?.spiel, W = spiel?.schoepf, rk = this.rettung.filter((r) => r.n > start.n).map((r) => ({ k: r.n - start.n, tief: +(r.tief || 0).toFixed(3), mode: r.mode }));
    const fall = { art: 'terra-schritte', v: 1, zeit: new Date().toISOString(), fassung: app.version || '', welt: w.own ? W?.welt || 'o' : 'erde', unten: !!P.erd, figur: { wesen: !!app.avatars?.krake, name: app.avatars?.krake?.plan?.name || (app.avatars?.krake ? 'Wesen' : 'Mensch'), hoehe: P.hoehe, halb: P.halb, vorn: P.vorn, hinten: P.hinten, biegsam: P.biegsam }, schalter: { ...neu }, stufe: app.engine?.level || '', notiz, start: start.z, schritte: m, S: b64(S), rettungen: rk };
    const kiste = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity }; for (const [x, z] of [[start.z.pos.x, start.z.pos.z], ...Array.from({ length: m }, (_, k) => [S[k * F + 6], S[k * F + 8]])]) { kiste.x0 = Math.min(kiste.x0, x); kiste.x1 = Math.max(kiste.x1, x); kiste.z0 = Math.min(kiste.z0, z); kiste.z1 = Math.max(kiste.z1, z); } const cx = (kiste.x0 + kiste.x1) / 2, cz = (kiste.z0 + kiste.z1) / 2, halb = Math.min(60, Math.max(kiste.x1 - kiste.x0, kiste.z1 - kiste.z0) / 2 + 5);
    const spur = new Set(), Q = 1.5; for (let k = 0; k < m; k += 2) { const a = Math.floor(S[k * F + 6] / Q), b = Math.floor(S[k * F + 8] / Q); for (let i = -2; i <= 2; i++) for (let e = -2; e <= 2; e++) spur.add((a + i) * 1e6 + b + e); } const nahe = (xa, xb, za, zb) => { for (let i = Math.floor(xa / Q); i <= Math.floor(xb / Q); i++) for (let e = Math.floor(za / Q); e <= Math.floor(zb / Q); e++) if (spur.has(i * 1e6 + e)) return true; return false; };          // rund um den Weg, drei Meter breit: Mehr berührt die Figur nicht
    if (w.own && !P.erd) fall.umgebung = umgebung(app, cx - halb, cz - halb, cx + halb, cz + halb, nahe); fall.befund = befund(fall); return fall;
  }
}

/** Ein Stück Welt als reine Zahlen: Boden, Wasser, feste Formen, sichtbare Dreiecke */
function umgebung(app, x0, z0, x1, z1, nahe) {
  const p = app.world.own, C = p.collision, i0 = Math.floor(x0), j0 = Math.floor(z0), n = Math.ceil(x1) - i0 + 1, m = Math.ceil(z1) - j0 + 1, H = new Float32Array(n * m), S = new Float32Array(n * m); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const x = i0 + i, z = j0 + j; H[j * n + i] = p.h(x, z); S[j * n + i] = C.isWater(x, z) ? C.ground(x, z) : NaN; }
  const U = { i0, j0, n, m, H: b64(H), W: b64(S), bauten: [], walzen: [], sicht: '', stufen: [] }, drin = (x, z, r) => x + r > x0 && x - r < x1 && z + r > z0 && z - r < z1, sicht = [], S0 = app.genesis?.spiel?.schoepf, B = app.genesis?.spiel?.bauh;
  for (const [i, R] of B?.R || []) { const b = B.s.L.find((q) => q.i === i); if (!b || b.w !== B._welt() || !drin(b.x, b.z, (R.radius || b.R) + 2)) continue; const stufe = R.nah && !R.wartet ? 'nah' : R.fern ? 'fern' : R.weit ? 'weit' : 'keine'; U.stufen.push([b.was === 'plan' ? b.g?.d?.r || 'Ding' : b.was, stufe, !!R.fest]); if (R.fest) U.bauten.push(form({ x: b.x, y: b.y, z: b.z, d: b.d, f: b.f, was: b.was }, R.fest.neu || R.fest, nahe)); const M = stufe === 'nah' ? R.nah : R.fern || R.weit; for (const x of M?.netze || []) sammle(sicht, x, nahe); }
  for (const w of S0?.wesen?.anbord?.L || []) { const M = w.obj?.M.fest ? w.obj.M : w.leib?.nah; if (!M?.fest || !drin(w.x, w.z, (M.radius || w.h) + 2)) continue; U.stufen.push([w.name?.[0] || 'Träger', 'bewegt', true]); U.bauten.push(form({ x: w.x, y: w.y, z: w.z, d: w.yaw, f: 9, was: 'träger' }, M.fest.neu || M.fest, nahe)); }
  p.flora.walzen?.(x0, z0, x1, z1, U.walzen); p.orte.walzen?.(x0, z0, x1, z1, U.walzen); p.flora.dorf.walzen?.(x0, z0, x1, z1, U.walzen); U.mitte = [x0, Math.min(0, ...H), z0]; const Q = new Int32Array(sicht.length); let klein = true; for (let k = 0; k < sicht.length; k++) { Q[k] = Math.round((sicht[k] - U.mitte[k % 3]) * 400); if (Q[k] < -32768 || Q[k] > 32767 + 32768) klein = false; } U.fein = klein ? 1 : 0; U.sicht = klein ? b64(Uint16Array.from(Q, (v) => Math.max(0, v))) : b64(Q); return U;          // auf 2,5 mm genau
}
/** Formen eines Bauwerks, ohne alles, was für den Ablauf zu weit weg ist */
function form(lage, F0, nahe) {
  const c = Math.cos(lage.d), s = Math.sin(lage.d), aus = { ...lage, F: F0.map((f) => { const g = {}; for (const [k, v] of Object.entries(f)) if (k !== 'um') g[k] = ArrayBuffer.isView(v) ? Array.from(v) : v; return g; }) }, G = F0.netz; if (!G?.n) return aus; const T = [], L = [];
  for (let t = 0; t < G.n; t++) { const o = t * 9; let a = Infinity, b = -Infinity, e = Infinity, f = -Infinity; for (let q = 0; q < 9; q += 3) { const x = lage.x + G.T[o + q] * c + G.T[o + q + 2] * s, z = lage.z - G.T[o + q] * s + G.T[o + q + 2] * c; if (x < a) a = x; if (x > b) b = x; if (z < e) e = z; if (z > f) f = z; } if (!nahe(a, b, e, f)) continue; for (let q = 0; q < 9; q++) T.push(G.T[o + q]); L.push(G.L[t]); }
  aus.T = b64(Float32Array.from(T)); aus.L = b64(Uint8Array.from(L)); return aus;
}
/** Die Dreiecke eines gezeichneten Netzes in Weltmaßen (nur was steht; drehende Teile führt die Grafikkarte) */
function sammle(aus, x, nahe) {
  const g = x.geometry, P = g?.attributes?.position, I = g?.index, B = g?.attributes?.aB, S = g?.attributes?.aS; if (!P || !I || !x.visible) return; const e = x.matrixWorld.elements, V = new Float64Array(9), p = P.array, i = I.array;
  for (let k = 0; k + 2 < i.length && aus.length < 540000; k += 3) { const v0 = i[k]; if ((S && S.array[v0 * 4] >= 64) || (B && Math.abs(B.array[v0 * 4 + 3]) >= 8)) continue; let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity; for (let q = 0; q < 3; q++) { const o = i[k + q] * 3, X = p[o], Y = p[o + 1], Z = p[o + 2], wx = e[0] * X + e[4] * Y + e[8] * Z + e[12], wz = e[2] * X + e[6] * Y + e[10] * Z + e[14]; V[q * 3] = wx; V[q * 3 + 1] = e[1] * X + e[5] * Y + e[9] * Z + e[13]; V[q * 3 + 2] = wz; if (wx < a) a = wx; if (wx > b) b = wx; if (wz < c) c = wz; if (wz > d) d = wz; } if (!nahe(a, b, c, d)) continue; for (let q = 0; q < 9; q++) aus.push(V[q]); }
}
const mitGitter = (T, L = null) => { const n = T.length / 9, Nn = new Float32Array(n * 3); for (let t = 0; t < n; t++) { const o = t * 9, ux = T[o + 3] - T[o], uy = T[o + 4] - T[o + 1], uz = T[o + 5] - T[o + 2], vx = T[o + 6] - T[o], vy = T[o + 7] - T[o + 1], vz = T[o + 8] - T[o + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1; Nn[t * 3] = nx / l; Nn[t * 3 + 1] = ny / l; Nn[t * 3 + 2] = nz / l; } return gitter(T, Nn, L || new Uint8Array(n)); };

/** Das festgehaltene Stück Welt, wieder begehbar: dieselben Fragen, die player.js an jede Welt stellt */
export class Weltstueck {
  constructor(U) {
    const H = aus64(U.H, Float32Array), W = aus64(U.W, Float32Array), k = (i, j) => Math.max(0, Math.min(U.m - 1, j - U.j0)) * U.n + Math.max(0, Math.min(U.n - 1, i - U.i0)); this.U = U; const ecke = (i, j) => H[k(i, j)]; this.boden = sichtboden(ecke, () => 0); const nass = (x, z) => { const w = W[k(Math.round(x), Math.round(z))]; return Number.isFinite(w) ? w : NIE; };
    this.B = U.bauten.map((b) => { const L = b.F.map((f) => ({ ...f })); L.netz = b.T ? mitGitter(aus64(b.T, Float32Array), aus64(b.L, Uint8Array)) : null; return { ...b, L, c: Math.cos(b.d), s: Math.sin(b.d) }; }); const je = (x, z, f) => { for (const b of this.B) { const dx = x - b.x, dz = z - b.z; f(b, dx * b.c - dz * b.s, dx * b.s + dz * b.c); } }, V = U.walzen;
    { const Q = aus64(U.sicht, U.fein ? Uint16Array : Int32Array), T = new Float32Array(Q.length); for (let k = 0; k < Q.length; k++) T[k] = Q[k] / 400 + U.mitte[k % 3]; this.sicht = mitGitter(T); }
    this.collision = {
      isWater: (x, z) => this.boden(x, z) < nass(x, z), insideBuilding: () => false, roofAt: (x, z, max) => { let y = NIE; je(x, z, (b, lx, lz) => { const h = deckN(b.L, lx, lz, max - b.y, b.f); if (h > NIE) y = Math.max(y, b.y + h); }); return y; },
      resolve: (p, r, fuss, kopf) => { let hit = false; for (const [x, z, R, a, e] of V) { if (e <= fuss + 0.32 * (kopf - fuss) || a >= kopf) continue; const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d < R + r) { const q = d || 1e-6; p.x = x + (dx / q) * (R + r); p.z = z + (dz / q) * (R + r); hit = true; } } je(p.x, p.z, (b, lx, lz) => { const q = { x: lx, z: lz }; if (!schiebN(b.L, q, r, fuss - b.y, kopf - b.y, b.f)) return; p.x = b.x + q.x * b.c + q.z * b.s; p.z = b.z - q.x * b.s + q.z * b.c; hit = true; }); return hit; },
      decke: (x, z, min, r) => { let y = Infinity; je(x, z, (b, lx, lz) => { y = Math.min(y, b.y + deckeN(b.L, lx, lz, min - b.y, r, b.f)); }); return y; }, abstand: (x, y, z, w) => { je(x, z, (b, lx, lz) => { if (w > 0) w = abstandN(b.L, lx, y - b.y, lz, w, b.f); }); return w; }, strahl: (a, e) => { let t = 1; for (const b of this.B) { const d = (p) => { const dx = p.x - b.x, dz = p.z - b.z; return [dx * b.c - dz * b.s, p.y - b.y, dx * b.s + dz * b.c]; }; t = Math.min(t, strahlN(b.L, ...d(a), ...d(e), b.f)); } return t; },
    };
    this.ground = (x, z) => Math.max(this.boden(x, z), nass(x, z)); this.bed = (x, z) => this.boden(x, z); this.own = null;
  }
  /** Höchste sichtbare Fläche unter max */
  sichtbar(x, z, max) { return Math.max(this.boden(x, z), this.sicht.n ? netzDeck(this.sicht, x, z, max) : NIE); }
}

export const schritte = (fall) => aus64(fall.S, Float64Array);
export const FELDZAHL = F;
/** Sucht den ersten falschen Schritt. S: Ablauf (sonst der aufgezeichnete). @returns {{ erst: object|null, alle: object, max: number }} */
export function befund(fall, S = schritte(fall), W = fall.umgebung ? new Weltstueck(fall.umgebung) : null) {
  const H = fall.figur.hoehe, alle = {}, n = S.length / F, merke = (art, k, wert) => { const a = (alle[art] ||= { art, k, wert, mal: 0 }); a.mal++; if (Math.abs(wert) > Math.abs(a.max || 0)) a.max = wert; }; let tief = 0, max = 0, hoch = 0;
  for (const r of fall.rettungen || []) merke('rettung', r.k, r.tief || 0);
  for (let k = 0; k < n; k++) { const o = k * F, dt = S[o], fl = S[o + 4], x = S[o + 6], y = S[o + 7], z = S[o + 8], modus = MODI[(fl >> 3) & 3], a = k ? S.subarray(o - F, o) : null; if (fl & 128) continue;
    if (a) { const weg = Math.hypot(x - a[6], y - a[7], z - a[8]), darf = 1.6 * Math.max(Math.hypot(S[o + 9], S[o + 10], S[o + 11]), Math.hypot(a[9], a[10], a[11]), 8) * dt + 0.12; if (weg > darf) merke('sprung', k, weg); }
    if (!W || fl & 4 || modus === 'swim') { tief = 0; continue; } const b = W.boden(x, z), t = b - y, nass = W.collision.isWater(x, z); if (!nass || modus === 'walk') { if (t > max) max = t; if (t > GRENZE.tief * H) { tief += dt; if (t > GRENZE.tiefSofort * H || tief > GRENZE.dauer) merke('gesunken', k, t); } else tief = 0; }
    if (modus === 'walk') { const s = Math.max(W.sichtbar(x, z, y + 0.1 * H), W.collision.roofAt(x, z, y + 0.1 * H)); if (y - s > Math.max(GRENZE.hoch * H, 0.14) && !nass) { hoch += dt; if (hoch > 0.35) merke('schwebt', k, y - s); } else hoch = 0; }
    if (a && W.sicht.n) for (const u of [0.45, 0.75]) { const q = u * H * (1 - S[o + 13]); if (netzStrahl(W.sicht, a[6], a[7] + q, a[8], x, y + q, z) < 1) { merke('durch', k, u); break; } }
  } const L = Object.values(alle).sort((a, b) => a.k - b.k); return { erst: L[0] || null, alle: L, max: +max.toFixed(4), dauer: +S.reduce((s, v, i) => (i % F ? s : s + v), 0).toFixed(2) };
}
/** Denselben Gang noch einmal rechnen, mit der heutigen Fassung und denselben Eingaben. @returns {{ S, weit, befund }} weit: größter Abstand zum aufgezeichneten Weg */
export function nachspielen(fall) {
  if (!fall.umgebung) return null; const W = new Weltstueck(fall.umgebung), P = Object.create(Player.prototype), A = schritte(fall), n = A.length / F, S = new Float64Array(A.length), z = fall.start; Object.assign(P, { world: W, spawned: true, takt: 0, distance: { walk: 0, glide: 0 }, _tmp: { x: 0, z: 0 }, _hier: { spiegel: 0, grund: 0, tief: 0 }, _dort: { spiegel: 0, grund: 0, tief: 0 }, rettungen: 0 }); for (const f of FELDER) P[f] = z[f]; P.pos = { ...z.pos }; P.vel = { ...z.vel }; P.gut = z.gut && { ...z.gut }; P._ziel = z.ziel && { ...z.ziel }; let weit = 0; const war = bus.stumm, retten = [];
  bus.stumm = true; try { for (let k = 0; k < n; k++) { const o = k * F, r = P.rettungen; P.neigung = A[o + 16]; if (!(A[o + 4] & 128)) P.update(A[o], { moveX: A[o + 1], moveY: A[o + 2], lift: A[o + 3], jump: !!(A[o + 4] & 1), run: !!(A[o + 4] & 2) }, A[o + 5]); if (A[o + 4] & (128 + 256)) { P.pos.x = A[o + 6]; P.pos.y = A[o + 7]; P.pos.z = A[o + 8]; } if (P.rettungen > r) retten.push({ k, tief: 0, mode: P.mode }); S.set(A.subarray(o, o + 6), o); S[o + 4] = (A[o + 4] & (3 + 128 + 256)) + (P.under ? 4 : 0) + MODI.indexOf(P.mode) * 8; S[o + 6] = P.pos.x; S[o + 7] = P.pos.y; S[o + 8] = P.pos.z; S[o + 9] = P.vel.x; S[o + 10] = P.vel.y; S[o + 11] = P.vel.z; S[o + 12] = P.heading; S[o + 13] = P.duck || 0; S[o + 14] = P.huepf || 0; S[o + 15] = P.speed; S[o + 16] = A[o + 16]; S[o + 17] = P.hoehe; weit = Math.max(weit, Math.hypot(P.pos.x - A[o + 6], P.pos.y - A[o + 7], P.pos.z - A[o + 8])); } } finally { bus.stumm = war; }
  return { S, weit, befund: befund({ ...fall, rettungen: retten }, S, W) };
}
