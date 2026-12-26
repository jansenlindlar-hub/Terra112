// Gesten: ein paar Sekunden Orchester für einen Augenblick im Spiel. Etwas ist gefunden, etwas ist geschafft, etwas Neues ist da, ein Tor
// geht auf, Gefahr. Dazu das Geläut zum Richtfest, wenn ein Bauwerk fertig ist.
//
// Jede Geste ist eine kleine Partitur in der Tonart der Welt und wird wie jedes Stück gespielt (spiele.js: mischung), nur eben im Voraus:
// Wenn der Augenblick da ist, liegt sie fertig bereit. Alle sind gleich gebaut wie eine Phrase – etwas hebt an, kommt an und klingt nach –,
// und unter jeder liegt ein Akkord, damit kein Ton allein steht.

import { SCHLAEGE } from './farben.js';
import { klemm, rng, same } from './dsp.js';
import { namen, sitz, umfang } from './instrumente.js';
import { begrenzeStimmen, trommelt } from './satz.js';

const mod = (a, n) => ((a % n) + n) % n;
/** Sammelt Spuren und Noten. spur(Instrument, dB, { h, an, b, kurve }) → (Beginn, Dauer, Tonhöhe oder Name, Stärke). Was ein Instrument nicht hat, spielt es eine Oktave daneben */
function blatt(saat) {
  const spuren = [], N = [], r = rng(saat); return {
    spur(i, l, { h = 0.6, an = 0, b = sitz(i), kurve = null, n = 1, rolle = 'mel' } = {}) { const s = spuren.push({ i, rolle, a: 'geste', l, b, n, h, an, kurve }) - 1, L = namen(i), [u, o] = umfang(i); return (t, d, m, v = 0.6, mk = 0, gl = 0) => { if (i === 'trommel') { trommelt((x, y, k, w) => N.push([Math.max(0, x), y, k, klemm(w, 0.03, 1), s, 0, 0]), t, d, m, v); return; } let k = m; if (L) { k = L.indexOf(m); if (k < 0) return; } else { while (k > o) k -= 12; while (k < u) k += 12; } N.push([Math.max(0, t + (L ? 0 : 0.008 * (r() - 0.5))), d, k, klemm(v, 0.03, 1), s, mk, gl]); }; },
    fertig(dauer, raum, nass, pg = 0) { N.sort((a, b) => a[0] - b[0]); return { ...begrenzeStimmen({ dauer, spuren, N }), raum, nass, pg }; },
  };
}
/** Die Töne der Welt: Terz, Sexte, None – was es in ihrer Leiter gibt */
function farben(skala) { const S = new Set((skala || []).map((x) => mod(x, 12))), hat = (...L) => L.find((x) => S.has(x)); return { S, terz: hat(4, 3) ?? 4, dur: S.has(4) || !S.has(3), none: hat(2) ?? 2, sexte: hat(9, 8, 7) ?? 9 }; }
/** Alle Töne der Leiter von a bis b (Halbtöne über dem Grundton): der Weg eines Harfenlaufs */
const lauf = (F, a, b) => { const L = []; for (let x = a; x <= b; x++) if (F.S.has(mod(x, 12)) || mod(x, 12) === 0) L.push(x); return L; };
/** Wann ein anschwellender Schlag beginnen muss, damit er bei t am lautesten ist */
const vor = (n, t) => t - SCHLAEGE[n][1];

const GESTEN = {
  /** Etwas gefunden: Die Harfe läuft hinauf, oben klingt es nach */
  fund(B, g, F) {
    const st = B.spur('streicher', -9, { h: 0.5, an: 0.5, rolle: 'flaeche', kurve: [[0, 0.5], [0.7, 1.1], [2.6, 0.5]] }), h = B.spur('harfe', -4, { h: 0.72 }), c = B.spur('celesta', -7, { h: 0.8 }), gl = B.spur('glockenspiel', -14, { h: 0.9 }), b = B.spur('baesse', -10, { h: 0.4, an: 0.3, rolle: 'bass' }), T = 60 + (g > 5 ? g - 12 : g); b(0, 2.6, T - 24 + 0, 0.6); for (const x of [-5, 0, F.terz, F.none]) st(0, 2.5, T + x, 0.6); [0, 7, 12, 12 + F.terz, 19, 24, 24 + F.none, 24 + F.terz].forEach((x, i) => h(0.05 + i * 0.062, 2.4, T - 12 + x, 0.4 + 0.035 * i)); [[0.56, 7], [0.7, 12], [0.88, 12 + F.none], [1.12, 12 + F.terz]].forEach(([t, x], i) => { c(t, 2, T + 12 + x, 0.5 - 0.05 * i); if (i > 1) gl(t, 2, T + 24 + x, 0.4); }); return B.fertig(2.9, 'saal', 0.36, 3.5);
  },
  /** Geschafft: ein kurzer Weg nach Hause, die Hörner steigen auf den Schlusston */
  geschafft(B, g, F) {
    const st = B.spur('streicher', -7, { h: 0.6, an: 0.12, rolle: 'flaeche', kurve: [[0, 0.7], [1.3, 1.25], [3.6, 0.5]] }), ho = B.spur('horn', -2.5, { h: 0.68, kurve: [[0, 0.8], [1.35, 1.3], [3.6, 0.6]] }), ge = B.spur('geigen', -5, { h: 0.7, an: 0.05, kurve: [[0, 0.7], [1.35, 1.2], [3.6, 0.5]] }), b = B.spur('baesse', -5, { h: 0.45, an: 0.08, rolle: 'bass' }), h = B.spur('harfe', -9, { h: 0.7 }), pa = B.spur('pauken', -5, { h: 0.6 }), tr = B.spur('trommel', -8, { h: 0.8 }), T = 60 + (g > 5 ? g - 12 : g), Q = 0.62, dom = F.dur ? [-5, -1, 2, 7] : [-2, 2, 5, 10];
    [-7, -3 - (F.dur ? 0 : 1), 0, 5].forEach((x) => st(0, Q, T + x, 0.6, 2)); dom.forEach((x) => st(Q, Q, T + x, 0.64, 3)); [-5, 0, F.terz, 7, 12].forEach((x) => st(2 * Q, 2.3, T + x, 0.72, 1)); ho(0, Q, T - 5, 0.62, 2); ho(Q, Q, T + F.none, 0.66, 3, 1.5); ho(2 * Q, 2.2, T + F.terz, 0.76, 1, 0.6); ge(0, Q, T + 12, 0.55, 2); ge(Q, Q, T + 12 + F.none, 0.6, 3, 2); ge(2 * Q, 2.2, T + 12 + F.terz, 0.7, 1, F.terz - F.none);
    b(0, Q, T - 24 + 5, 0.6, 2); b(Q, Q, T - 24 + (F.dur ? 7 : 10), 0.62, 3, 2); b(2 * Q, 2.4, T - 24, 0.7, 1, F.dur ? 5 : 2); lauf(F, -5, 24).slice(-12).forEach((x, i, L) => h(2 * Q - 0.5 + (0.5 * i) / L.length, 2, T + x, 0.3 + 0.02 * i)); pa(2 * Q, 2, 36 + mod(g, 12) + (mod(g, 12) < 2 ? 12 : 0), 0.7); tr(Math.max(0, vor('schwell', 2 * Q)), 2, 'schwell', 0.3); tr(2 * Q, 2, 'gran', 0.55); tr(2 * Q, 2, 'dreieck', 0.4); return B.fertig(3.9, 'saal', 0.34);
  },
  /** Etwas Neues ist in der Welt: Kehlen und Glas öffnen sich, es glitzert herab */
  neu(B, g, F) {
    const ch = B.spur('choru', -5, { h: 0.62, an: 0.6, rolle: 'flaeche', kurve: [[0, 0.35], [1.3, 1.2], [3.4, 0.4]] }), st = B.spur('streicher', -10, { h: 0.55, an: 0.7, rolle: 'flaeche', kurve: [[0, 0.3], [1.4, 1.1], [3.5, 0.4]] }), gs = B.spur('glas', -11, { h: 0.8, an: 0.5 }), h = B.spur('harfe', -8, { h: 0.7 }), c = B.spur('celesta', -8, { h: 0.85 }), tr = B.spur('trommel', -10, { h: 0.8 }), T = 60 + (g > 6 ? g - 12 : g); [0, 7, 12, 12 + F.none].forEach((x) => ch(0, 3.2, T + x, 0.6)); [-12, -5, F.terz, 12].forEach((x) => st(0.1, 3.2, T + x, 0.55)); gs(0.5, 2.8, T + 24, 0.5); gs(0.9, 2.4, T + 19, 0.42);
    lauf(F, -5, 24).slice(0, 14).forEach((x, i, A) => h(0.3 + 0.95 * (i / A.length) ** 0.85, 2.4, T + x, 0.26 + 0.018 * i)); [24 + F.terz, 24 + F.none, 24, 19, 12 + F.terz].forEach((x, i) => c(1.35 + i * 0.17, 2, T + x, 0.5 - 0.045 * i)); tr(0, 3, 'windspiel', 0.3); return B.fertig(3.7, 'kristall', 0.4, 4.5);
  },
  /** Ein Tor in die Tiefe oder in eine andere Welt: Es zieht, dann steht der Raum offen */
  portal(B, g) {
    const bl = B.spur('blech', -6, { h: 0.5, an: 0.4, kurve: [[0, 0.3], [1.7, 1.2], [4.6, 0.3]] }), ba = B.spur('baesse', -4, { h: 0.42, an: 0.4, rolle: 'bass', kurve: [[0, 0.4], [1.8, 1.2], [4.8, 0.4]] }), ch = B.spur('choru', -6, { h: 0.55, an: 0.9, rolle: 'flaeche', kurve: [[0, 0.1], [1.5, 0.4], [2.4, 1.2], [4.8, 0.2]] }), so = B.spur('stich', -8, { h: 0.7 }), sc = B.spur('schauer', -9, { h: 0.7 }), tr = B.spur('trommel', -4, { h: 0.7 }), gs = B.spur('glas', -12, { h: 0.7, an: 0.8 }), T = 48 + (g > 6 ? g - 12 : g), X = 1.74; so(Math.max(0, vor('sogkurz', X)), 2, 'sogkurz', 0.6); sc(0, 5, 'metall3', 0.42); [-12, -5, 0].forEach((x) => bl(0, 3.4, T + x, 0.55)); ba(0, 4.6, T - 12, 0.66); [[0, X], [1, X + 0.3], [7, X + 0.1], [13, X + 0.5]].forEach(([x, t]) => ch(t - 0.4, 4.4 - t + 0.4, T + 12 + x, 0.55)); tr(X, 4, 'granleise', 0.75); tr(X, 4, 'tamtam', 0.4); gs(X + 0.4, 2.4, T + 31, 0.4); return B.fertig(5, 'weite', 0.42, 5);
  },
  /** Gefahr: tiefe Saiten beben und reiben sich, zwei Schläge */
  gefahr(B, g) {
    const tm = B.spur('tremolo', -4, { h: 0.6, an: 0.1, rolle: 'flaeche', kurve: [[0, 0.35], [0.85, 1.25], [1.1, 0.9], [2.4, 0.3]] }), ba = B.spur('baesse', -4, { h: 0.5, an: 0.08, rolle: 'bass', kurve: [[0, 0.5], [0.85, 1.2], [2.4, 0.4]] }), ho = B.spur('horn', -7, { h: 0.55, an: 0.2, kurve: [[0, 0.2], [0.85, 1.2], [1.8, 0.3]] }), pa = B.spur('pauken', -3, { h: 0.6 }), so = B.spur('stich', -10, { h: 0.6 }), tr = B.spur('trommel', -5, { h: 0.7 }), T = 48 + (g > 6 ? g - 12 : g); [0, 1, 6].forEach((x) => tm(0, 2.3, T + x, 0.6)); ba(0, 2.4, T - 12, 0.7); [7, 8].forEach((x) => ho(0, 1.9, T + x, 0.55)); so(0, 2, 'sogkurz', 0.35); pa(0.86, 2, 36 + mod(g, 12) + (mod(g, 12) < 2 ? 12 : 0), 0.8); pa(1.16, 2, 36 + mod(g, 12) + (mod(g, 12) < 2 ? 12 : 0), 0.5); tr(0.86, 2, 'gran', 0.7); return B.fertig(2.7, 'gruft', 0.34, 2);
  },
};
/** Welches Bauwerk wie gefeiert wird: Kirchen läuten, Burgen blasen, alles andere bekommt Harfe und kleine Glocken */
const FEST = { kirche: 'gelaeut', tempel: 'gelaeut', friedhof: 'gelaeut', kreis: 'gelaeut', burg: 'fanfare', palast: 'fanfare', arena: 'fanfare', tor: 'fanfare', mauer: 'fanfare', pyramide: 'fanfare' };
/** Das Geläut zum Richtfest: ein letzter schwerer Ton, dann läuft es die Leiter hinauf, und alles steht im Licht */
function richtfest(B, g, F, was) {
  const art = FEST[was] || 'harfe', T = g > 6 ? 36 + g : 48 + g, st = B.spur('streicher', -9, { h: 0.55, an: 0.6, rolle: 'flaeche', kurve: [[0, 0.4], [2.4, 1.2], [5.5, 0.9], [8, 0.4]] }), ch = B.spur('chor', -9, { h: 0.55, an: 0.6, rolle: 'flaeche', kurve: [[0, 0.3], [2.6, 1.15], [6, 0.5]] }), b = B.spur('baesse', -5, { h: 0.45, an: 0.2, rolle: 'bass' }), ro = B.spur('roehren', -8, { h: 0.7 }), gl = B.spur('glockenspiel', -12, { h: 0.9 }), h = B.spur('harfe', -5, { h: 0.7 }), tr = B.spur('trommel', -7, { h: 0.8 });
  b(0, 4, T - 12, 0.66); b(4, 3.8, T - 12, 0.6); tr(0.02, 4, 'granleise', 0.8); if (art !== 'gelaeut') { lauf(F, 0, 24).forEach((x, i, L) => h(0.1 + (0.86 * i) / L.length, 2.4, T + 12 + x, 0.36 + (0.32 * i) / L.length)); } for (const x of [0, 7, 12, 12 + F.terz, 12 + F.none + (F.none < 3 ? 12 : 0)]) { st(1, 3.2, T + x, 0.6, 2); st(4.2, 3.6, T + x, 0.56, 1); } for (const x of [7, 12, 12 + F.terz]) ch(1.1, 5, T + x, 0.55);
  if (art === 'gelaeut') [[0, 0, 1.31], [7, 0.23, 1.12], [12, 0.47, 0.97], [12 + F.terz, 0.71, 0.86]].forEach(([x, t0, takt], j) => { for (let t = t0; t < 6; t += takt) ro(t, 5, T + 12 + x, 0.62 - 0.06 * t - 0.04 * j); });
  else if (art === 'fanfare') { const ho = B.spur('horn', -3, { h: 0.7 }), tp = B.spur('trompete', -8, { h: 0.65 }), pa = B.spur('pauken', -4, { h: 0.6 }); for (const [t, L, d] of [[0.96, [0, 7, 12], 0.24], [1.24, [0, 7, 12], 0.24], [1.52, [0, F.terz, 7, 12], 0.7], [2.3, [0, 7, 12, 12 + F.terz], 0.3], [2.64, [0, 7, 12, 19], 3.4]]) L.forEach((x, j) => { ho(t, d, T + x, 0.66); if (j > 1) tp(t, d, T + (x > 14 ? x : 12 + x), 0.56); }); for (const [t, v] of [[0.96, 0.6], [1.24, 0.45], [1.52, 0.7], [2.3, 0.5], [2.64, 0.85]]) pa(t, 2, 36 + mod(g, 12) + (mod(g, 12) < 2 ? 12 : 0), v); tr(Math.max(0, vor('schwell', 2.64)), 4, 'schwell', 0.45); tr(2.64, 4, 'crash', 0.4); } else [[0, 0], [7, 0.16], [12, 0.32], [12 + F.terz, 0.5], [19, 0.7]].forEach(([x, t], j) => { ro(1 + t, 5, T + (x > 16 ? x : 12 + x), 0.5 - 0.03 * j); gl(1.02 + t * 1.1, 3, T + 36 + x, 0.46); });
  ro(5.4, 4, T + 12, 0.34); gl(5.62, 3, T + 48, 0.3); return B.fertig(8.2, 'weite', 0.36, 4);
}
export const ZEICHEN = Object.keys(GESTEN);
/** @param {object} o { art: fund | geschafft | neu | portal | gefahr | fest, grund: 0…11, skala: Halbtöne der Welt, was: Bauwerk (bei fest) } @returns {object} Partitur, dazu raum und nass (Hall), pg: dB, damit alle Gesten gleich laut sind */
export function geste({ art, grund = 0, skala = null, was = 'haus' }) { const S = skala?.length ? skala : [0, 2, 4, 7, 9], g = mod(Math.round(grund), 12), B = blatt(same('geste', art, g, was)), F = farben(S); return art === 'fest' ? richtfest(B, g, F, was) : (GESTEN[art] || GESTEN.fund)(B, g, F); }
