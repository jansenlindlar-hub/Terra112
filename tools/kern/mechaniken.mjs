// Verborgene Mechanismen für Versuch A. Sie gehören dem Prüfer; GENESIS bekommt nur griffe, zeichen, wirkt (was ein Griff an den Schaltern sichtbar
// bewegt) und tu(). s: Stellungen, f: Griffe in der Reihenfolge, a b c: welcher Schalter welche Rolle spielt
import { zufall } from '../../app/src/kern/sprache.js';
export const REGELN = {
  und: ([a, b], s) => s[a] && s[b], oder: ([a, b], s) => s[a] || s[b], ungleich: ([a, b], s) => s[a] !== s[b], ohne: ([a, b], s) => s[a] && !s[b], mehrheit: (_, s) => s[0] + s[1] + s[2] >= 2, ungerade: (_, s) => (s[0] + s[1] + s[2]) % 2 === 1, genauzwei: (_, s) => s[0] + s[1] + s[2] === 2,
  einer: ([a], s) => s[a], letzter: ([a], s, f) => f.length > 0 && f[f.length - 1] === a, undoder: ([a, b, c], s) => (s[a] && s[b]) || s[c], drittel: (_, s, f) => f.length % 3 === 0 && f.length > 0, lange: (_, s, f) => f.length >= 3, gleicheStellung: ([a, b], s) => s[a] === s[b], undnicht: ([a, b, c], s) => s[a] && s[b] && !s[c],
};
/** Erst im Abschluss gebraucht; beim Entwickeln nie gelöst */
export const REGELN_ABSCHLUSS = {
  odernicht: ([a, b], s) => s[a] || !s[b], keiner: (_, s) => !s[0] && !s[1] && !s[2], hoechstenseiner: (_, s) => s[0] + s[1] + s[2] <= 1, zuletztundan: ([a, b], s, f) => f.length > 0 && f[f.length - 1] === a && !!s[b], geradeschritte: ([a], s, f) => f.length % 2 === 0 && !!s[a], undungleich: ([a, b, c], s) => !!s[a] && s[b] !== s[c], kurz: (_, s, f) => f.length <= 2, einsundlang: ([a], s, f) => !!s[a] && f.length >= 2,
};
/** Eine Umwelt. zeichen: Zahlen, die für die Griffe stehen; gekoppelt: zwei Schalter hängen mechanisch zusammen */
export function umwelt(regel, rollen, { zeichen = [1, 2, 3], gekoppelt = null, laenge = 4 } = {}) {
  const wirkt = gekoppelt ? [[gekoppelt[0], gekoppelt[1]], [gekoppelt[2]]] : [[0], [1], [2]], z = gekoppelt ? zeichen.slice(0, 2) : zeichen; let griffe = 0, versuche = 0; const f = typeof regel === 'function' ? regel : REGELN[regel] || REGELN_ABSCHLUSS[regel], lampe = (F) => { const s = [0, 0, 0], g = []; for (const x of F) { for (const i of wirkt[x]) s[i] ^= 1; g.push(x); } return f(rollen, s, g) ? 1 : 0; };
  return { griffe: wirkt.map((_, i) => i), zeichen: z, wirkt, laenge, tu(F) { versuche++; griffe += F.length; return F.length ? F.map((_, i) => lampe(F.slice(0, i + 1))) : [lampe([])]; }, zaehler: () => ({ griffe, versuche }), wahrheit: lampe };
}
/** Prüft eine Erklärung an allen Folgen, auch an längeren als den geübten */
export function stimmt(ausdruck, U, rechneAus, laenge = 5) { let L = [[]], n = 0; for (let i = 0; i < laenge; i++) { L = L.flatMap((f) => U.griffe.map((g) => [...f, g])); for (const f of L) { n++; if (rechneAus(ausdruck, f, U) !== U.wahrheit(f)) return false; } } return n > 0; }
export const wuerfle = (saat) => { const r = zufall(saat), K = Object.keys(REGELN), k = K[Math.floor(r() * K.length)], p = [0, 1, 2].sort(() => r() - 0.5); return { regel: k, rollen: p }; };

// ─────────────────────────────────────────────────────────────── Gewürfelte Mechanismen ──
// Für die zweite Reihe: Nicht ich suche die Regeln aus, sondern ein Startwert. Ein bis drei Merkmale, verknüpft mit „und“, „oder“, „entweder oder“
const d3 = (r, n = 3) => Math.floor(r() * n), MERKMALE = [
  [3, (r) => { const i = d3(r); return [`Schalter ${i + 1} an`, (s) => !!s[i]]; }], [1.5, (r) => { const i = d3(r); return [`Schalter ${i + 1} aus`, (s) => !s[i]]; }], [1.5, (r, n) => { const i = d3(r, n); return [`zuletzt Griff ${i + 1}`, (s, g) => g.length > 0 && g[g.length - 1] === i]; }], [1, () => ['gerade Zahl von Griffen', (s, g) => g.length % 2 === 0]],
  [1, (r) => { const k = 2 + d3(r, 2); return [`mindestens ${k} Griffe`, (s, g) => g.length >= k]; }], [1.5, (r) => { const i = d3(r), j = (i + 1 + d3(r, 2)) % 3; return [`Schalter ${i + 1} und ${j + 1} gleich`, (s) => s[i] === s[j]]; }], [1, () => ['mindestens zwei Schalter an', (s) => s[0] + s[1] + s[2] >= 2]], [0.7, (r, n) => { const i = d3(r, n); return [`Griff ${i + 1} mindestens zweimal`, (s, g) => g.filter((x) => x === i).length >= 2]; }],
], VERKNUEPFT = [['und', (a, b) => a && b], ['oder', (a, b) => a || b], ['oder nur', (a, b) => a !== b]];
const alleBis = (n, l) => { let L = [[]], A = [[]]; for (let i = 0; i < l; i++) { L = L.flatMap((f) => Array.from({ length: n }, (_, g) => [...f, g])); A = A.concat(L); } return A; };
/** @returns {{ name, f: (_, s, g) => boolean }} */
function wurf(r, griffe) { const eins = () => { const w = MERKMALE.reduce((s, m) => s + m[0], 0); let u = r() * w; for (const m of MERKMALE) { u -= m[0]; if (u <= 0) return m[1](r, griffe); } return MERKMALE[0][1](r, griffe); }, u = r(), n = u < 0.15 ? 1 : u < 0.75 ? 2 : 3; let x = eins(); for (let i = 1; i < n; i++) { const y = eins(), [w, v] = VERKNUEPFT[d3(r)], a = x; x = [`(${a[0]} ${w} ${y[0]})`, (s, g) => v(a[1](s, g), y[1](s, g))]; } return { name: x[0], f: (_, s, g) => x[1](s, g) }; }
const bild = (f, opt) => { const U = umwelt(f, [0, 1, 2], opt); return alleBis(U.griffe.length, U.laenge).map((q) => U.wahrheit(q)).join(''); };
/** n verschiedene Mechanismen, keiner verhält sich wie eine der bekannten Regeln. gekoppelt: Griff 1 bewegt Schalter 1 und 2 zugleich */
export function gewuerfelt(saat, n, { gekoppelt = false, da = new Set() } = {}) {
  const r = zufall(saat), opt = gekoppelt ? { gekoppelt: [0, 1, 2] } : {}, P = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]], L = []; if (!da.size) for (const [k] of [...Object.entries(REGELN), ...Object.entries(REGELN_ABSCHLUSS)]) for (const p of P) { const U = umwelt(k, p, opt); da.add(alleBis(U.griffe.length, U.laenge).map((q) => U.wahrheit(q)).join('')); }
  for (let v = 0; v < 20000 && L.length < n; v++) { const m = wurf(r, gekoppelt ? 2 : 3), b = bild(m.f, opt); if (!/0/.test(b) || !/1/.test(b) || da.has(b)) continue; da.add(b); L.push(m); } return L;
}
/** Derselbe Mechanismus mit vertauschten Rollen: Schalter und Griffe wandern gemeinsam */
export const gedreht = (f, p) => (_, s, g) => f(null, p.map((i) => s[i]), g.map((x) => p.indexOf(x)));
