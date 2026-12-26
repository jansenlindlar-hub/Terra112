// Gesten: ein paar Sekunden Orchester für einen Augenblick im Spiel. Etwas ist gefunden, etwas ist geschafft, etwas Neues ist da, ein Tor
// geht auf, Gefahr. Dazu das Geläut zum Richtfest, wenn ein Bauwerk fertig ist, und die Zeichen der Küste: Das Wasser kommt zurück, das
// Mühlrad dreht sich wieder, ein Stein fällt, etwas ist entdeckt.
//
// Jede Geste ist eine kleine Partitur in der Tonart der Welt und wird wie jedes Stück gespielt (spiele.js: mischung), nur eben im Voraus:
// Wenn der Augenblick da ist, liegt sie fertig bereit. Alle sind gleich gebaut wie eine Phrase – etwas hebt an, kommt an und klingt nach –,
// und unter jeder liegt ein Akkord, damit kein Ton allein steht.

import { SCHLAEGE } from './farben.js';
import { klemm, rng, same } from './dsp.js';
import { namen, sitz, umfang } from './instrumente.js';
import { begrenzeStimmen, trommelt } from './satz.js';
import { LEITERN, THEMEN } from './stile.js';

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

/** Der Anfang des Themas der Küste (stile.js: THEMEN), das ihre Stücke spielen: [Halbtöne über dem Grundton, Schläge], mit Auftakt und Schlusston */
const THEMA = [[-5, 1], ...THEMEN.kueste.A.m.slice(0, 6).map(([, d, h]) => [h, d]), [0, 4]];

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

  /**
   * Das Wasser kommt zurück. Erst nur Tropfen auf trockenem Stein, die Harfe sucht sich ihren Weg wie ein Rinnsal, dann ist es da: Das ganze
   * Orchester spielt das Thema der Küste, und unter ihm rauscht der Kanal, aufgenommen, nicht gespielt
   */
  wasser_kommt(B, g, F) {
    const T = 60 + (g > 5 ? g - 12 : g), Q = 0.5, X = 3.4, ende = 11.4, wk = [[0, 0.02], [0.9, 0.08], [2.7, 0.3], [X + 0.3, 1.15], [X + 3, 0.85], [ende, 0.4]], wa = B.spur('ortwasser', -7, { h: 0.9, kurve: wk }), tr = B.spur('ortwasser', -9, { h: 0.8 }), st = B.spur('streicher', -7, { h: 0.58, an: 0.3, rolle: 'flaeche', kurve: [[0, 0.1], [1.2, 0.2], [X, 1.15], [X + 4, 1], [ende, 0.4]] }), ge = B.spur('geigen', -5.5, { h: 0.68, an: 0.06, kurve: [[X - 0.6, 0.6], [X + 1.4, 1.2], [X + 4.6, 0.9], [ende, 0.5]] }), ho = B.spur('horn', -3.5, { h: 0.64, an: 0.05, kurve: [[X - 0.6, 0.6], [X + 1.4, 1.25], [X + 4.6, 0.9], [ende, 0.5]] }), ce = B.spur('celli', -6, { h: 0.6, an: 0.06 }), ch = B.spur('chor', -9, { h: 0.58, an: 0.5, rolle: 'flaeche', kurve: [[X - 0.4, 0.2], [X + 1.4, 1.15], [ende, 0.3]] }), b = B.spur('baesse', -5, { h: 0.45, an: 0.2, rolle: 'bass', kurve: [[0, 0.3], [2, 0.5], [X, 1.2], [ende, 0.5]] }), h = B.spur('harfe', -5.5, { h: 0.7 }), c = B.spur('celesta', -10, { h: 0.82 }), gl = B.spur('glockenspiel', -14, { h: 0.9 }), kl = B.spur('klarinette', -7, { h: 0.6, an: 0.08 }), pa = B.spur('pauken', -5, { h: 0.6 }), sl = B.spur('trommel', -7, { h: 0.8 });
    // Tropfen, immer dichter, dann läuft es; die Rinne füllt sich, zwei Aufnahmen lösen einander ab
    [['tropf5', 0.05], ['tropf7', 0.82], ['tropf6', 1.4], ['tropf5', 1.78], ['tropf7', 2.05], ['tropf6', 2.24], ['tropf5', 2.38], ['tropf7', 2.5], ['gurgel1', 2.62], ['gurgel3', 2.95], ['platsch4', X - 0.06]].forEach(([n, t], i) => tr(t, 1, n, 0.42 + 0.03 * i)); wa(0.9, 8, 'rinne2', 0.7); wa(2.5, 8, 'rinne1', 0.8); wa(7.2, 5, 'rinne2', 0.7);
    // Die Harfe tastet sich vor: drei Töne, vier, sechs, dann ein Lauf
    const L = lauf(F, -12, 24), S = [[0.62, 0, 3], [1.34, 1, 4], [1.96, 2, 6]]; for (const [t, a, n] of S) for (let i = 0; i < n; i++) h(t + i * (0.17 - 0.02 * n), 2.4, T + L[a + i], 0.3 + 0.03 * i); L.slice(-13).forEach((x, i, A) => h(X - 0.72 + (0.72 * i) / A.length, 2.6, T + x, 0.34 + 0.025 * i));
    // Vier Takte: zu Hause, die vierte Stufe, die Quinte, wieder zu Hause
    const AK = [[0, 3, [-12, -5, 0, 4], 0], [3, 3, [-7, -3, 0, 9], 5], [6, 2, [-5, 0, 4, 7], 7], [8, 1, [-5, -1, 2, 7], 7], [9, 7, [-12, -5, 0, 4, 7, 12], 0]]; b(0, X, T - 24, 0.45); for (const [t, d, A, u] of AK) { const t0 = X + t * Q; for (const x of A) st(t0, d * Q, T + x, 0.62, t < 9 ? 2 : 1); b(t0, d * Q + (t === 9 ? 0.6 : 0), T - 24 + u, 0.68); if (t !== 8) for (const x of A.slice(1, 4)) ch(t0, Math.max(d, 3) * Q, T + x + (x < -3 ? 12 : 0), 0.55); }
    [-5, 0].forEach((x) => st(1.1, X - 1.1, T + x, 0.45, 2));
    // Das Thema in Hörnern, Geigen und Celli; oben glitzert, was im Wasser glitzert
    let t = X - Q, v = null; THEMA.forEach(([x, d], i) => { const mk = (i ? 1 : 0) | (i < THEMA.length - 1 ? 2 : 0), l = i === THEMA.length - 1 ? 3.1 : d * Q, s = v === null ? 0 : x - v; ho(t, l, T + x, 0.68, mk, s); ge(t, l, T + 12 + x, 0.62, mk, s); ce(t, l, T - 12 + x, 0.58, mk, s); if (d > 1 && i > 0) { c(t + 0.02, 2, T + 24 + x, 0.4); gl(t + Q, 2, T + 24 + x + ({ 0: 4, 9: 3, 4: 3 }[x] ?? 0), 0.34); } v = x; t += d * Q; });
    // Wellen unter dem Thema: gebrochene Akkorde hinauf und herab
    for (const [t0, d, A] of AK) { const W = [...A, ...A.slice(1, 3).map((x) => x + 12)], n = Math.round(d * 3); for (let i = 0; i < Math.min(n, 15); i++) h(X + t0 * Q + (i * Q) / 3, 1.6, T + W[i % (2 * W.length - 2) < W.length ? i % (2 * W.length - 2) : 2 * W.length - 2 - (i % (2 * W.length - 2))], 0.4 - 0.012 * i); }
    // Und noch einmal der Anfang, fern: Es läuft weiter, wenn die Musik schon geht
    [[-5, 0.4], [0, 0.8], [2, 0.4], [4, 1.5]].reduce(([t0, w], [y, d], i, A) => { kl(t0, d, T + 12 + y, 0.46, (i ? 1 : 0) | (i < A.length - 1 ? 2 : 0), w === null ? 0 : y - w); return [t0 + d, y]; }, [X + 9 * Q + 1.1, null]); const pk = 36 + mod(g, 12) + (mod(g, 12) < 2 ? 12 : 0); pa(X, 3, pk, 0.8); pa(X + 9 * Q, 3, pk, 0.6); sl(Math.max(0, vor('schwell', X)), 4, 'schwell', 0.42); sl(X, 4, 'gran', 0.6); sl(X, 4, 'offen', 0.4); sl(X + 9 * Q, 4, 'granleise', 0.5); return B.fertig(ende, 'weite', 0.34, 4);
  },
  /** Das Mühlrad dreht sich wieder: Die Welle ächzt, Schaufel um Schaufel kommt es in Schwung, dann läuft es rund */
  rad_dreht(B, g, F) {
    const T = 60 + (g > 5 ? g - 12 : g), w = B.spur('ortwerk', -8, { h: 0.8 }), p = B.spur('ortwasser', -11, { h: 0.8 }), pz = B.spur('pizzicato', -5, { h: 0.6 }), m = B.spur('marimba', -5, { h: 0.65 }), h = B.spur('harfe', -8, { h: 0.68 }), fa = B.spur('fagott', -7, { h: 0.55, an: 0.05 }), st = B.spur('streicher', -8, { h: 0.56, an: 0.3, rolle: 'flaeche', kurve: [[0, 0.4], [2.6, 1.1], [4.6, 0.4]] }), b = B.spur('baesse', -8, { h: 0.42, an: 0.15, rolle: 'bass' }), A = [0, 7, 12, F.terz + 12, 12, 7]; w(0, 2, 'achse1', 0.6); w(1.05, 2, 'achse2', 0.4);
    let t = 0.55, d = 0.5; for (let i = 0; i < 12; i++) { const x = A[i % 6]; pz(t, 0.6, T - 12 + (i % 6 ? x : 0), 0.5 + 0.02 * i); m(t, 1, T + x, 0.45 + 0.02 * i); if (i % 3 === 0) { p(t, 1, i % 2 ? 'platsch2' : 'platsch1', 0.4); h(t, 1.6, T + x + 12, 0.36); } t += d; d = Math.max(0.17, d * 0.86); }
    [-12, -5, 0, F.terz].forEach((x) => st(1.2, 3.2, T + x, 0.55)); b(1.2, 3.2, T - 24, 0.55); [[0, 0.34], [2, 0.17], [4, 0.34], [7, 1.3]].reduce(([z, v], [x, l], i) => { fa(z, l, T - 12 + x, 0.55, i ? 1 : 2, v === null ? 0 : x - v); return [z + l, x]; }, [2.35, null]); lauf(F, 0, 24).slice(-7).forEach((x, i) => h(t - 0.1 + i * 0.05, 2, T + x, 0.34 + 0.02 * i)); return B.fertig(4.7, 'garten', 0.32, 3.3);
  },
  /** Ein Stein fällt: Es poltert, der Boden antwortet, und danach ist etwas offen */
  stein_faellt(B, g, F) {
    const T = 48 + (g > 6 ? g - 12 : g), w = B.spur('ortwerk', -5, { h: 0.85 }), tr = B.spur('trommel', -5, { h: 0.6 }), pz = B.spur('pizzicato', -7, { h: 0.5 }), k = B.spur('klavier', -8, { h: 0.45 }), ba = B.spur('baesse', -5, { h: 0.42, an: 0.05, rolle: 'bass', kurve: [[0, 1.2], [1, 0.8], [3, 0.3]] }), st = B.spur('streicher', -11, { h: 0.5, an: 0.5, rolle: 'flaeche', kurve: [[0.6, 0.2], [1.6, 1], [3, 0.3]] }), h = B.spur('harfe', -9, { h: 0.6 }); w(0.02, 2, 'schutt1', 0.8); w(0.5, 2, 'schutt2', 0.45); w(0.03, 1, 'poller1', 0.8); w(0.34, 1, 'poller1', 0.45);
    tr(0.02, 3, 'gran', 0.75); tr(0.34, 2, 'bass', 0.4); [[0, 0.02], [-5, 0.18], [-12, 0.36]].forEach(([x, t]) => { pz(t, 1, T + x, 0.6); k(t, 2.4, T + x, 0.45); }); ba(0.02, 2.6, T - 12, 0.7); [0, 7, 12, 12 + F.none].forEach((x) => st(0.7, 2, T + 12 + x, 0.5)); [0, 7, 12].forEach((x, i) => h(1.15 + i * 0.11, 2, T + 12 + x, 0.36)); return B.fertig(3, 'stein', 0.36, 2.8);
  },
  /** Etwas ist entdeckt, das niemand gezeigt hat: Der Anfang des Themas, als hielte man den Atem an, dann geht der Raum auf */
  entdeckt(B, g, F) {
    const T = 60 + (g > 5 ? g - 12 : g), h = B.spur('harfe', -6, { h: 0.66 }), kl = B.spur('klarinette', -5.5, { h: 0.6, an: 0.06 }), ho = B.spur('horn', -7, { h: 0.55, an: 0.3, kurve: [[1.2, 0.4], [2.2, 1.1], [4.2, 0.3]] }), st = B.spur('streicher', -8, { h: 0.55, an: 0.5, rolle: 'flaeche', kurve: [[0, 0.3], [1.5, 0.9], [2.4, 1.1], [4.4, 0.3]] }), ch = B.spur('choru', -9, { h: 0.56, an: 0.6, rolle: 'flaeche', kurve: [[1, 0.2], [2.4, 1.1], [4.4, 0.3]] }), b = B.spur('baesse', -9, { h: 0.4, an: 0.3, rolle: 'bass' }), c = B.spur('celesta', -8, { h: 0.82 }), vi = B.spur('vibraphon', -9, { h: 0.7 }), O = [-15, -12, -8, 0];
    [-12, -5, 0].forEach((x) => st(0, 1.5, T + x, 0.5, 2)); [-24, -12, -5, 0, F.none, 7].forEach((x, i) => h(0.02 + i * 0.05, 2.4, T + x, 0.34 + 0.02 * i)); [[-5, 0.34], [0, 0.5], [2, 0.34], [9, 1.9]].reduce(([t, v], [x, d], i) => { kl(t, d, T + 12 + x, 0.52 + 0.03 * i, (i ? 1 : 0) | (i < 3 ? 2 : 0), v === null ? 0 : x - v); vi(t, 2, T + 12 + x, 0.4); return [t + d, x]; }, [0.3, null]);
    O.forEach((x) => st(1.48, 2.7, T + x, 0.58, 1)); b(0, 1.45, T - 24, 0.5); b(1.48, 2.7, T + O[0] - 12, 0.55); O.slice(1).forEach((x) => ch(1.5, 2.6, T + 12 + x, 0.5)); ho(1.5, 2.5, T + O[1] + 12, 0.5); [9, 7, 4, 2, 0].forEach((x, i) => c(1.62 + i * 0.13, 2, T + 24 + x, 0.46 - 0.05 * i)); return B.fertig(4.3, 'weite', 0.36, 5.5);
  },
  /** Auf Reisen beginnt etwas Neues, während ein Stück spielt: nur Quinten und Oktaven, keine Terz, damit es über jedem Akkord stimmt. Ein ferner Gong, tiefe Harfe, Glas */
  schwelle(B, g) {
    const T = 48 + (g > 6 ? g - 12 : g), tr = B.spur('trommel', -7, { h: 0.6 }), h = B.spur('harfe', -4, { h: 0.6 }), hg = B.spur('handglocken', -9, { h: 0.7 }), b = B.spur('baesse', -8, { h: 0.4, an: 0.4, rolle: 'bass', kurve: [[0, 0.5], [1.2, 1.1], [5, 0.2]] }), st = B.spur('streicher', -10, { h: 0.5, an: 0.8, rolle: 'flaeche', kurve: [[0, 0.3], [1.6, 1.1], [5, 0.2]] }), gs = B.spur('glas', -12, { h: 0.75, an: 0.7 });
    tr(0.02, 5, 'tamtam', 0.42); [[-12, 0], [-5, 0.09], [0, 0.18], [7, 0.3], [12, 0.44], [19, 0.6]].forEach(([x, t], i) => h(t, 4, T + x, 0.5 - 0.03 * i)); hg(0.06, 4, T + 24, 0.4); hg(0.74, 4, T + 31, 0.3); b(0.05, 4.6, T - 12, 0.6); for (const x of [0, 7, 12]) st(0.1, 4.6, T + x, 0.52); gs(0.5, 4.2, T + 31, 0.42); return B.fertig(5.2, 'weite', 0.5, 2);
  },
  /** Angekommen: der Schlussakkord einer Reise. Er schwillt einmal, die Harfe legt sich darunter, oben bleibt ein Licht stehen */
  ankunft(B, g, F) {
    const T = 48 + (g > 6 ? g - 12 : g), st = B.spur('streicher', -6, { h: 0.55, an: 0.5, rolle: 'flaeche', kurve: [[0, 0.4], [1.8, 1.2], [4.4, 0.8], [7, 0.15]] }), ch = B.spur('choru', -9, { h: 0.55, an: 0.8, rolle: 'flaeche', kurve: [[0, 0.2], [2.2, 1.1], [7, 0.15]] }), b = B.spur('baesse', -6, { h: 0.42, an: 0.3, rolle: 'bass', kurve: [[0, 0.5], [1.8, 1.1], [7, 0.2]] }), h = B.spur('harfe', -5, { h: 0.62 }), ho = B.spur('horn', -9, { h: 0.5, an: 0.4, kurve: [[0, 0.3], [2, 1.1], [6, 0.2]] }), c = B.spur('celesta', -9, { h: 0.8 }), tr = B.spur('trommel', -9, { h: 0.6 });
    tr(0.02, 4, 'granleise', 0.5); b(0, 6.4, T - 12, 0.62); for (const x of [0, 7, 12, 12 + F.terz, 19]) st(0.04, 6.4, T + x, 0.6); for (const x of [12, 19, 24 + F.none]) ch(0.3, 5.8, T + x, 0.52); ho(0.2, 5, T + 7, 0.5); [-12, -5, 0, 7, 12, 12 + F.terz, 19, 24, 24 + F.none, 24 + F.terz, 31].forEach((x, i) => h(0.12 + i * 0.14, 4, T + x, 0.46 - 0.012 * i)); [[1.9, 31], [2.5, 24 + F.none], [3.3, 36]].forEach(([t, x], i) => c(t, 3, T + 12 + x, 0.44 - 0.06 * i)); return B.fertig(7, 'weite', 0.46, 2);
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
/** Was überall vorkommt, liegt immer bereit; die Zeichen der Küste erst, wenn die Welt eine hat, die der Reisen nur auf einer (reise.js). Sie stehen wie deren Stücke in Dur, damit das Thema dasselbe bleibt */
export const KUESTENZEICHEN = ['wasser_kommt', 'rad_dreht', 'stein_faellt', 'entdeckt'], REISEZEICHEN = ['schwelle', 'ankunft'], ZEICHEN = Object.keys(GESTEN).filter((a) => !KUESTENZEICHEN.includes(a) && !REISEZEICHEN.includes(a));
/** @param {object} o { art: eines der Zeichen oder fest, grund: 0…11, skala: Halbtöne der Welt, was: Bauwerk (bei fest) } @returns {object} Partitur, dazu raum und nass (Hall), pg: dB, damit alle Gesten gleich laut sind */
export function geste({ art, grund = 0, skala = null, was = 'haus' }) { const S = KUESTENZEICHEN.includes(art) ? LEITERN.ionisch : skala?.length ? skala : [0, 2, 4, 7, 9], g = mod(Math.round(grund), 12), B = blatt(same('geste', art, g, was)), F = farben(S); return art === 'fest' ? richtfest(B, g, F, was) : (GESTEN[art] || GESTEN.fund)(B, g, F); }
