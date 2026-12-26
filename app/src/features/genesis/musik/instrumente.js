// Das Orchester: wer dazugehört, wie tief und hoch er spielt, wo er sitzt und wie lange ein Ton nachklingt.
//
// Gespielt wird auf Aufnahmen (aufnahmen.js). Was hier noch gerechnet wird, ist der Ersatz: Solange eine Aufnahme fehlt – beim ersten
// Start ohne Netz –, entsteht derselbe Ton aus den Teiltönen, die an ihr gemessen wurden (farben.js). Das klingt schlichter, aber in
// derselben Farbe und auf derselben Lautheit, und niemand muss auf Musik warten. Auch der Komponist hört seine Stücke so, wenn er sie
// prüft (rechne.js); er sitzt in einem Werkzeugfaden, in dem kein Browser Aufnahmen auspackt.
//
// Gehaltene Töne haben eine Schleife, die auf den Abtastwert genau aufgeht: Alle Schwingungen, auch Zittern und Rauschen, sind Vielfache
// ihrer Länge. Darum hört man nie eine Naht.

import { TAU, biquad, db, enden, gauss, glatt, hz, klemm, lautest, mal, misch, rauschen, rng, same, siebe, spitze, ton } from './dsp.js';
import { FARBEN, SCHLAEGE } from './farben.js';

const N = 2048, SOLL = -23;                                                                  // Länge der Wellentafel; so laut ist jeder Ton bei voller Stärke (LUFS, 400 ms)

// ──────────────────────────────────────────────────────────────────────────────────── Wer spielt mit ──
/**
 * Name: [Familie, tiefster, höchster Ton, Sitz −1 links … 1 rechts, Tiefe im Raum (Hallanteil), Löschen (s), klingt aus in (s) am tiefsten und höchsten Ton]
 * Familien: streich, solo, holz, blech, chor, orgel, reib halten ihren Ton; taste, zupf, stab, kurz klingen aus.
 */
export const ORCHESTER = {
  geigen: ['streich', 55, 95, -0.4, 1, 0.3], bratschen: ['streich', 48, 80, 0.12, 1.05, 0.32], celli: ['streich', 34, 75, 0.36, 1, 0.34], baesse: ['streich', 24, 52, 0.44, 0.8, 0.36], tremolo: ['streich', 37, 90, 0.05, 1.1, 0.25],
  geige: ['solo', 55, 95, -0.16, 0.85, 0.2], cello: ['solo', 34, 76, 0.18, 0.8, 0.24], floete: ['holz', 58, 97, -0.12, 1.1, 0.14], oboe: ['holz', 56, 90, 0.1, 1.1, 0.12], klarinette: ['holz', 48, 90, -0.2, 1.1, 0.13], fagott: ['holz', 40, 76, 0.2, 1.1, 0.14], blockfloete: ['holz', 53, 87, -0.08, 1, 0.12],
  horn: ['blech', 42, 80, -0.28, 1.45, 0.2], blech: ['blech', 26, 69, 0.3, 1.35, 0.2], trompete: ['blech', 54, 84, 0.16, 1.4, 0.16], orgel: ['orgel', 45, 87, 0, 1.2, 0.22], chor: ['chor', 38, 82, 0, 1.3, 0.4], choru: ['chor', 44, 82, 0, 1.35, 0.45], psalter: ['reib', 68, 88, -0.24, 1, 0.3], glas: ['reib', 54, 90, 0.22, 1.2, 0.7], wirbel: ['streich', 38, 58, 0.24, 1.2, 0.25],
  klavier: ['taste', 32, 96, -0.06, 0.8, 0.17, 6.5, 1.6], harfe: ['zupf', 35, 97, -0.3, 0.9, 0.7, 4.6, 1.2], laute: ['zupf', 47, 83, 0.14, 0.8, 0.22, 2.2, 1.1], celesta: ['stab', 50, 99, 0.26, 1, 0.5, 3, 1.2], glockenspiel: ['stab', 75, 107, 0.3, 1.1, 9, 3, 1.4], vibraphon: ['stab', 52, 88, 0.2, 1, 0.5, 4, 2.2], handglocken: ['stab', 56, 96, -0.14, 1.1, 9, 4.4, 1.6], roehren: ['stab', 56, 81, 0.34, 1.3, 9, 6, 6], marimba: ['stab', 37, 93, 0.16, 0.9, 9, 2, 0.6],
  spiccato: ['kurz', 32, 88, 0.05, 0.95, 9, 0.78, 0.55], pizzicato: ['kurz', 25, 88, 0.08, 0.95, 9, 1.7, 0.9], pauken: ['kurz', 37, 58, 0.24, 1.2, 9, 3, 3],
  // Nicht für das Orchester: Tropfen klingen an Bauwerken (sound.js: spielton), Zither und Zungen gehören Völkern der Küste (volk.js)
  tropfen: ['stab', 57, 95, 0, 1.2, 9, 0.8, 0.5], zither: ['zupf', 45, 88, -0.18, 0.9, 0.5, 3, 1.2], zunge: ['stab', 54, 86, 0.16, 0.9, 9, 2, 1],
};
/** So hießen Instrumente früher; Stücke und Werkzeuge von damals bekommen das nächste aus dem Orchester */
export const FRUEHER = { altklavier: 'klavier', spieluhr: 'celesta', glocke: 'roehren', schale: 'glas', gong: 'roehren', xylophon: 'marimba', epiano: 'vibraphon', fmglocke: 'handglocken', zither: 'laute', pizz: 'pizzicato', kontrabass: 'pizzicato', synthzupf: 'spiccato', synthbass: 'celli', tiefe: 'baesse', daempfer: 'streicher', nyckel: 'geige', atemfloete: 'floete', duduk: 'oboe', akkordeon: 'klarinette', drehorgel: 'orgel', solostimme: 'choru', summen: 'choru', flageolett: 'glas', flaeche: 'streicher', sterne: 'choru', reibung: 'tremolo', praepariert: 'pizzicato' };
export const INSTRUMENTE = [...Object.keys(ORCHESTER), 'streicher', 'trommel'];
/** Bänke ohne Tonhöhe: Statt eines Tons nennt eine Note die Nummer eines Namens. stich: Schläge und Anläufe aus vielen Streichern; schauer: gestrichenes Metall, Reiben, Stöhnen */
export const STICHE = ['schrei', 'riss', 'rau', 'hieb', 'blech', 'sog', 'sogkurz', 'soghoch', 'hinab', 'hinauf', 'gewimmel'], SCHAUER = ['metall1', 'metall2', 'metall3', 'metall4', 'metall5', 'metall6', 'reibe1', 'reibe2', 'reibe3', 'reibe4', 'gongkratz', 'gonglang', 'stoehn1', 'stoehn2', 'stoehn3', 'stoehn4', 'wimmern1', 'wimmern2', 'kratz1', 'kratz2', 'kratz3', 'oberton1', 'oberton2'];
/** Und was an der Küste zu hören ist, soweit es in einem Zeichen mitspielt (gesten.js); alles Übrige daraus spielt ortsklang.js */
export const WASSER = ['rinne1', 'rinne2', 'gurgel1', 'gurgel3', 'platsch1', 'platsch2', 'platsch4', 'tropf5', 'tropf6', 'tropf7'], WERK = ['achse1', 'achse2', 'achse3', 'schutt1', 'schutt2', 'poller1', 'winde1'];
/** Trommeln und Rasseln der Völker (volk.js) */
export const VOLKSSCHLAG = ['dumm1', 'dumm2', 'takk1', 'takk2', 'hand', 'stamm1', 'stamm2', 'stamm3', 'stamm4', 'reib1', 'reib2'];
export const namen = (i) => ({ trommel: TROMMELN, stich: STICHE, schauer: SCHAUER, ortwasser: WASSER, ortwerk: WERK, volksschlag: VOLKSSCHLAG })[i] || null;
/** Die Streicher teilen sich die Lage: Wer spielt diesen Ton? */
export const pult = (m) => (m < 43 ? 'baesse' : m < 55 ? 'celli' : m < 65 ? 'bratschen' : 'geigen');
/** Der Name, unter dem ein Ton gespielt wird (früher gebräuchliche Namen und die Streicher aufgelöst) */
export function wer(i, m = 60) { if (namen(i)) return i; if (!Object.hasOwn(ORCHESTER, i) && i !== 'streicher') i = FRUEHER[i] || 'klavier'; return i === 'streicher' ? pult(m) : i; }
const HALTEND = new Set(['streich', 'solo', 'holz', 'blech', 'chor', 'orgel', 'reib']), von = (i) => ORCHESTER[wer(i)];
export const familie = (i) => (namen(i) ? 'schlag' : von(i)[0]);
/** Hält es seinen Ton, oder klingt es von selbst aus? */
export const haelt = (i) => !namen(i) && HALTEND.has(von(i)[0]);
export const umfang = (i) => (namen(i) ? [0, namen(i).length - 1] : i === 'streicher' ? [28, 95] : von(i).slice(1, 3));
export const sitz = (i) => (namen(i) ? 0.1 : von(i)[3]);
export const tiefe = (i) => (namen(i) ? 1.15 : von(i)[4]);
export const loeschen = (i) => (namen(i) ? 9 : von(i)[5]);
/** Leise gespielt klingt ein Orchester dunkler. Wie weit der Dämpfer offen steht (Hz). h: Helligkeit 0…1, f: Kraft als Faktor */
export const offen = (h, f) => klemm(700 * 2 ** (4.2 * h + 3.2 * Math.log10(Math.max(0.05, f))), 300, 16000);
/** Wie lange ein angeschlagener Ton hörbar bleibt (s) */
export function klingt(i, m) { const L = namen(i); if (L) return SCHLAEGE[L[m]]?.[0] || 0.5; const [, a, b, , , , x = 2, y = x] = von(i); return x + (y - x) * klemm((m - a) / (b - a), 0, 1); }
/** Und wie lange er nach dem Loslassen noch braucht: nur was gedämpft wird */
export const daempft = (i) => !namen(i) && !haelt(i) && von(i)[5] < 9;

// ─────────────────────────────────────────────────────────────── Ersatz: was gestrichen, geblasen, gesungen wird ──
/** Eine Schwingung aus Teiltönen, mit zufälligen Phasen (sonst entstehen Spitzen) */
function tafel(A, r) { const d = new Float32Array(N + 1); for (let k = 1; k < A.length; k++) { const a = A[k]; if (Math.abs(a) < 1e-5) continue; const w = (TAU * k) / N, c = 2 * Math.cos(w), p = r() * TAU; let y1 = a * Math.sin(p - w), y2 = a * Math.sin(p - 2 * w); for (let i = 0; i < N; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; d[i] += y; } } d[N] = d[0]; return d; }

/**
 * Ein gehaltener Ton. K: { n Spieler, ver Verstimmung (Cent), vf Vibrato (Hz), vc (Cent), va (Anteil Lautstärke), harm: (k, f) → Stärke, form: [[Hz, Güte, dB]…],
 * tief: Hz, an: Einschwingen (s), streu: Einsätze verteilt über (s), hauch: Rauschen (dB), luft: [art, Hz, Güte], 
 * drift (Cent), breit 0…1, l: Länge der Schleife (s), sr, los: Nachklang beim Loslassen (s), laeufe: Zusatz je Spieler }
 */
function halten(m, K, r) {
  const sr = K.sr || 32000, L = K.l || 3, B = 32, nL = Math.round((L * sr) / B) * B, l = nL / sr, f0 = Math.max(1, Math.round(hz(m) * l)) / l, nn = K.n || 1, an = K.an || 0.1, vor = Math.round(((an * 1.2 + (K.streu || 0) + (K.schleif?.[1] || 0) + 0.25) * sr) / B) * B, n = vor + nL, Z = [new Float32Array(n), new Float32Array(n)], grid = (f) => Math.round(f * l) / l, P = K.breit ? 2 : 1;
  const kmax = Math.min(90, Math.floor((sr * 0.45) / (f0 * 1.03))), nT = K.tafeln || Math.min(nn, 3), T = Array.from({ length: nT }, () => { const A = [0]; for (let k = 1; k <= kmax; k++) A.push(K.harm(k, k * f0, r)); return tafel(A, r); });
  for (let s = 0; s < nn; s++) {
    const t = T[s % nT], c = nn > 1 ? (K.ver || 0) * (nn > 2 ? gauss(r) * 0.6 : s ? 0.5 : -0.5) : 0, f = Math.max(1 / l, grid(f0 * 2 ** (c / 1200))), vf = grid((K.vf || 5) * (nn > 1 ? 0.88 + 0.24 * r() : 1)) || 1 / l, vc = ((K.vc || 0) * (nn > 1 ? 0.7 + 0.6 * r() : 1)) / 1731.2, va = K.va || 0, vp = r() * TAU, dr = [1, 2, 3].map((j) => [(TAU * j) / l, r() * TAU, ((K.drift || 0) * (0.4 + 0.6 * r())) / (j * 1731.2)]), ar = [1, 2].map((j) => [(TAU * (j + (s % 2))) / l, r() * TAU, (K.wog || 0.06) / j]), e0 = (K.streu || 0) * (s ? r() : 0), z0 = Math.round((e0 * sr) / B) * B, pan = P > 1 && nn > 1 ? klemm(((s + 0.5) / nn) * 2 - 1 + 0.15 * (r() - 0.5), -1, 1) * K.breit : 0, gl = Math.cos(((pan + 1) * Math.PI) / 4), gr = Math.sin(((pan + 1) * Math.PI) / 4), sc = K.schleif;
    let ph = r() * N, inc0 = null, g0 = 0;
    for (let i = z0; i < n + B; i += B) {
      const q = (i - z0) / sr, w = i / sr, vz = glatt(an * 0.8, (vor - z0) / sr - 0.03, q); let v = 1 + vc * Math.sin(TAU * vf * w + vp) * vz; for (const [a, b, x] of dr) v += x * Math.sin(a * w + b); if (sc && q < sc[1]) v *= 2 ** ((sc[0] / 1200) * (1 - glatt(0, sc[1], q))); let g = q < an ? Math.sin((Math.PI / 2) * (q / an)) ** 1.6 : 1; g *= 1 + va * Math.sin(TAU * vf * w + vp + 1.1) * vz; for (const [a, b, x] of ar) g *= 1 + x * Math.sin(a * w + b); const inc = (f / sr) * N * v;
      if (inc0 !== null) { const di = (inc - inc0) / B, dg = (g - g0) / B, o = i - B; let u = inc0, h = g0; for (let j = 0; j < B; j++) { const k = o + j; if (k >= n) break; ph += u; if (ph >= N) ph -= N; const e = ph | 0, y = (t[e] + (t[e + 1] - t[e]) * (ph - e)) * h; Z[0][k] += y * gl; if (P > 1) Z[1][k] += y * gr; u += di; h += dg; } } inc0 = inc; g0 = g;
    }
  }
  for (let c = 0; c < P; c++) {
    const d = Z[c], e = 1 / Math.sqrt(nn); mal(d, e); if (K.hauch) { const R0 = rauschen(nL, r), x = new Float32Array(n), g = db(K.hauch); for (let i = 0; i < n; i++) x[i] = R0[i % nL]; const [a, f, q] = K.luft || ['hoch', 2200, 0.7]; siebe(x, biquad(a, f, q, sr)); for (let i = 0; i < n; i++) { const t = i / sr; d[i] += x[i] * g * (t < an * 0.6 ? t / (an * 0.6) : 1) * (1 + (K.stoss || 0) * Math.exp(-t / (an * 0.5))); } }
    for (const [f, q, a] of K.form || []) siebe(d, biquad('glocke', f, q, sr, a)); if (K.regal) siebe(d, biquad('hochregal', K.regal[0], 0.7, sr, K.regal[1])); if (K.hoch) siebe(d, biquad('hoch', K.hoch, 0.7, sr)); if (K.tief) { siebe(d, biquad('tief', K.tief, 0.62, sr)); if (K.steil) siebe(d, biquad('tief', K.tief * 1.15, 0.8, sr)); }
  }
  if (K.chiff) { const [g, f, s] = K.chiff, x = rauschen(Math.min(n, Math.round(s * 4 * sr)), r); siebe(x, biquad('band', f, 1.6, sr)); for (let i = 0; i < x.length; i++) { const t = i / sr, y = x[i] * db(g) * Math.min(1, t / 0.006) * Math.exp(-t / s); Z[0][i] += y; if (P > 1) Z[1][i] += y; } }
  const D = P > 1 ? Z : [Z[0]]; for (const d of D) enden(d, sr, 0.003, 0); return { D, sr, f: f0, a: vor / sr, b: n / sr, los: K.los || 0.25 };
}
// ───────────────────────────────────────────────────────────────────────────────── Kehlen (Lieder, Stimmen) ──
/** Kehlen: Quelle mit fallenden Teiltönen, dahinter die Hohlräume von Mund und Rachen. v: 0 u … 0.5 o … 1 a */
export const VOKAL = { u: [[320, 7, 0], [720, 9, -8], [2400, 12, -26], [3400, 14, -30]], o: [[430, 6, 0], [820, 8, -5], [2550, 12, -24], [3450, 14, -28]], a: [[760, 6, 0], [1180, 8, -4], [2700, 11, -18], [3600, 13, -22]], e: [[430, 7, 0], [2050, 10, -9], [2750, 12, -13], [3700, 14, -20]], i: [[290, 8, 0], [2250, 12, -14], [3000, 13, -15], [3700, 14, -19]], m: [[260, 5, 0], [1050, 7, -20], [2250, 9, -28], [3300, 10, -34]] };
export function kehle(d, F, sr, lang = 1) { const o = new Float32Array(d.length); for (const [f, q, a] of F) { const x = siebe(Float32Array.from(d), biquad('band', Math.min(f * lang, sr * 0.45), q, sr)), g = db(a) * Math.sqrt(q); for (let i = 0; i < o.length; i++) o[i] += x[i] * g; } const s = siebe(Float32Array.from(d), biquad('tief', 260 * lang, 0.7, sr)); for (let i = 0; i < o.length; i++) o[i] = o[i] + 0.12 * s[i]; return o; }

// ──────────────────────────────────────────────────────────────────── Ersatz: was angeschlagen wird ──
/** Schwingende Körper: Liste von Teiltönen [Verhältnis, Stärke, t60 (s), Schwebung (Hz)] */
function moden(m, L, { sr = 32000, T = 3, schlag = 0, sf = 2500, st = 0.006, an = 0.001, ver = 0, tief = 0 }, r) { const f0 = hz(m), n = Math.round(T * sr), d = new Float32Array(n); for (const [v, a, t, s] of L) { const f = f0 * v * 2 ** ((ver * (r() - 0.5)) / 1200); if (f > sr * 0.45) continue; if (s) { ton(d, sr, f - s / 2, a * 0.55, t, r() * TAU); ton(d, sr, f + s / 2, a * 0.45, t * 0.93, r() * TAU); } else ton(d, sr, f, a, t, r() * 0.6); } if (schlag) { const x = rauschen(Math.round(st * 9 * sr), r); siebe(x, biquad('band', sf, 0.8, sr)); for (let i = 0; i < x.length && i < n; i++) d[i] += x[i] * schlag * Math.exp(-i / (st * sr)); } const e = Math.max(1, Math.round(an * sr)); for (let i = 0; i < e * 5 && i < n; i++) d[i] *= 1 - Math.exp(-i / e); if (tief) siebe(d, biquad('tief', tief, 0.7, sr)); enden(d, sr, 0.0005, Math.min(0.3, T * 0.2)); return { D: [d], sr, f: f0, los: 9 }; }

const SCHLAG = {
  /** große Trommel, fern und rund */ pauke: (d, sr, r, p) => { const f = misch(46, 62, p.h); for (let i = 0, w = 0; i < d.length; i++) { const t = i / sr; w += (TAU * f * (1 + 1.1 * Math.exp(-t / 0.018) + 0.12 * Math.exp(-t / 0.16))) / sr; d[i] += Math.sin(w) * Math.exp(-t / misch(0.42, 0.75, p.w)); } for (const [v, a, t] of [[1.59, 0.35, 0.55], [2.14, 0.24, 0.42], [2.65, 0.16, 0.34], [3.16, 0.1, 0.26], [4.2, 0.06, 0.2]]) ton(d, sr, f * v, a, t, r() * TAU); stoss(d, sr, r, 0.3, 480, 0.6, 0.02); },
  /** Rahmentrommel */ rahmen: (d, sr, r, p) => { const f = misch(82, 118, p.h); for (const [v, a, t] of [[1, 0.9, 0.62], [1.59, 0.5, 0.36], [2.3, 0.3, 0.26], [2.92, 0.2, 0.2], [3.6, 0.13, 0.16]]) ton(d, sr, f * v, a, t, r()); stoss(d, sr, r, 0.35, 900, 0.8, 0.012); },
  /** Rand der Rahmentrommel */ rand: (d, sr, r, p) => { for (const [f, a, t] of [[410, 0.5, 0.09], [702, 0.45, 0.07], [1130, 0.3, 0.06], [1900, 0.18, 0.04]]) ton(d, sr, f * misch(0.9, 1.15, p.h), a, t, r()); stoss(d, sr, r, 0.5, 2100, 0.9, 0.006); },
  bass: (d, sr, r, p) => { for (let i = 0, w = 0; i < d.length; i++) { const t = i / sr; w += (TAU * misch(44, 54, p.h) * (1 + 3.4 * Math.exp(-t / 0.013) + 0.5 * Math.exp(-t / 0.06))) / sr; d[i] += Math.sin(w) * Math.exp(-t / 0.17) * 1.1; } stoss(d, sr, r, 0.28, 2400, 0.7, 0.004); },
  schnarre: (d, sr, r, p) => { for (const [f, a, t] of [[186, 0.6, 0.16], [331, 0.35, 0.11]]) ton(d, sr, f, a, t, r()); const x = rauschen(d.length, r); siebe(x, biquad('band', misch(2300, 4200, p.h), 0.5, sr)); for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] += x[i] * 0.95 * Math.exp(-t / misch(0.05, 0.11, p.w)); } },
  besen: (d, sr, r, p) => { const x = rauschen(d.length, r); siebe(x, biquad('band', 3300, 0.45, sr)); for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] += x[i] * 0.6 * (1 - Math.exp(-t / 0.02)) * Math.exp(-t / misch(0.07, 0.16, p.w)); } },
  becken: (d, sr, r, p) => { const x = rauschen(d.length, r); siebe(x, biquad('hoch', 6200, 0.7, sr)); for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] += x[i] * 0.6 * Math.exp(-t / misch(0.018, 0.05, p.w)); } for (let k = 0; k < 9; k++) ton(d, sr, 5200 + 6200 * r(), 0.05, 0.12, r() * TAU); },
  offen: (d, sr, r) => { const x = rauschen(d.length, r); siebe(x, biquad('hoch', 5400, 0.7, sr)); for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] += x[i] * 0.5 * Math.exp(-t / 0.13); } for (let k = 0; k < 14; k++) ton(d, sr, 3900 + 7200 * r(), 0.05, 0.5, r() * TAU); },
  rassel: (d, sr, r, p) => { const x = rauschen(d.length, r); siebe(x, biquad('band', misch(4800, 7200, p.h), 0.9, sr)); for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] += x[i] * 0.7 * (t < 0.02 ? (t / 0.02) ** 2 : Math.exp(-(t - 0.02) / 0.028)); } },
  klatsch: (d, sr, r) => { const x = rauschen(d.length, r); siebe(x, biquad('band', 1350, 0.9, sr)); for (let i = 0; i < d.length; i++) { const t = i / sr; let g = 0; for (const a of [0, 0.011, 0.021, 0.029]) if (t >= a) g += Math.exp(-(t - a) / (a === 0.029 ? 0.055 : 0.0045)); d[i] += x[i] * 0.8 * g; } },
  holz: (d, sr, r, p) => { const f = misch(620, 1150, p.h); for (const [v, a, t] of [[1, 0.8, 0.09], [2.42, 0.35, 0.05], [3.9, 0.15, 0.03]]) ton(d, sr, f * v, a, t, r()); stoss(d, sr, r, 0.25, 3000, 0.8, 0.002); },
  dreieck: (d, sr, r) => { for (const [f, a, t] of [[1510, 0.12, 2.2], [3390, 0.3, 2.6], [4745, 0.34, 2.1], [6120, 0.22, 1.7], [8010, 0.16, 1.2], [9870, 0.1, 0.9]]) { ton(d, sr, f, a, t, r() * TAU); ton(d, sr, f * 1.0013, a * 0.5, t, r() * TAU); } },
  amboss: (d, sr, r, p) => { for (const [v, a, t] of [[1, 0.5, 0.7], [1.51, 0.45, 0.55], [2.26, 0.4, 0.5], [2.97, 0.35, 0.42], [3.88, 0.3, 0.34], [5.1, 0.22, 0.26], [6.7, 0.16, 0.2], [8.4, 0.1, 0.15]]) ton(d, sr, misch(520, 820, p.h) * v * (0.985 + 0.03 * r()), a, t, r() * TAU); stoss(d, sr, r, 0.8, 3600, 0.6, 0.004); },
  tick: (d, sr, r, p) => { for (const [f, a, t] of [[misch(1700, 2600, p.h), 0.5, 0.018], [4300, 0.35, 0.012], [760, 0.22, 0.03], [310, 0.12, 0.05]]) ton(d, sr, f, a, t, r()); stoss(d, sr, r, 0.55, 3400, 1.2, 0.0016); },
  zahnrad: (d, sr, r, p) => { for (let k = 0; k < 7; k++) { const v = Math.round((k * 0.017 + 0.003 * r()) * sr); ton(d, sr, 1900 + 900 * p.h + 500 * r(), 0.32 * (0.6 + 0.4 * r()), 0.014, r(), v); ton(d, sr, 640, 0.14, 0.03, r(), v); } },
  schellen: (d, sr, r) => { for (let k = 0; k < 22; k++) ton(d, sr, 3600 + 6800 * r(), 0.1 * (0.4 + r()), 0.1 + 0.22 * r(), r() * TAU, Math.round(r() * r() * 0.05 * sr)); },
  herz: (d, sr, r) => { for (const [v, g] of [[0, 1], [0.27, 0.62]]) { const o = Math.round(v * sr); for (let i = 0, w = 0; i < 0.3 * sr && o + i < d.length; i++) { const t = i / sr; w += (TAU * (42 + 26 * Math.exp(-t / 0.03))) / sr; d[o + i] += g * Math.sin(w) * (1 - Math.exp(-t / 0.004)) * Math.exp(-t / 0.055); } } siebe(d, biquad('tief', 190, 0.7, sr)); void r; },
};
function stoss(d, sr, r, a, f, q, t) { const x = rauschen(Math.min(d.length, Math.round(t * 9 * sr)), r); siebe(x, biquad('band', f, q, sr)); for (let i = 0; i < x.length; i++) d[i] += x[i] * a * 2 * Math.exp(-i / (t * sr)); }
/** Neue Schläge aus denselben Bausteinen: [Vorbild, Ausschlag, Anwachsen bis (s)] – ein Wirbel ist derselbe Schlag viele Male */
const ABGELEITET = { gran: ['pauke', 0.1], granleise: ['pauke', 0], dum: ['rahmen', 0.6], tek: ['rand', 0.7], tamburin: ['schellen', 0.5], wirbel: ['pauke', 0.1, 14], paukenwirbel: ['pauke', 0.4, 13], schwell: ['rauschen', 1], schwelllang: ['rauschen', 1], crash: ['rauschen', 0], tamtam: ['metall', 0.03], tamtamlaut: ['metall', 0.004], windspiel: ['dreieck', 0, 9] };
export const TROMMELN = [...Object.keys(SCHLAG), ...Object.keys(ABGELEITET)];
/** Ein Schlag als Zahlenfeld, so lang wie die Aufnahme, der lauteste Augenblick an derselben Stelle */
function schlage(n, sr, r, q) {
  const [T, g] = SCHLAEGE[n] || [0.45, 0], d = new Float32Array(Math.round(T * sr)); if (SCHLAG[n]) { SCHLAG[n](d, sr, r, q); return d; } const [vor, h, rate] = ABGELEITET[n], hell = { ...q, h };
  if (rate) { const e = new Float32Array(Math.round(1.6 * sr)); SCHLAG[vor](e, sr, r, hell); for (let t = 0; t < T - 0.4; t += (0.85 + 0.3 * r()) / rate) { const v = (0.8 + 0.4 * r()) * (t < g ? 0.08 + 0.92 * (t / g) ** 1.7 : Math.exp(-(t - g) / (0.3 * (T - g)))), o = Math.round(t * sr); for (let i = 0; i < e.length && o + i < d.length; i++) d[o + i] += e[i] * v; } return d; }
  if (vor === 'rauschen') { const x = rauschen(d.length, r); siebe(x, biquad('hoch', 3000, 0.6, sr)); siebe(x, biquad('tief', 9000, 0.6, sr)); for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = x[i] * (t < g ? (t / g) ** 2.2 : Math.exp((-(t - g) * 4.5) / (T - g))); } return d; }
  if (vor === 'metall') { for (let k = 0; k < 34; k++) ton(d, sr, 62 * (0.9 + k * 0.47 + 0.3 * r()), (0.5 / (1 + k * 0.09)) * (0.5 + r()), (0.95 * T) / (1 + k * 0.1), r() * TAU); const e = Math.max(1, h * sr * 4); for (let i = 0; i < e * 5 && i < d.length; i++) d[i] *= 1 - Math.exp(-i / e); return d; }
  SCHLAG[vor](d, sr, r, hell); return d;
}

// ──────────────────────────────────────────────────────────────────────────────── Ersatz: aus den Teiltönen ──
/** Stärke der Teiltöne eines Instruments bei dieser Tonhöhe, zwischen den gemessenen Lagen gemischt; darüber fällt sie weiter wie zuletzt */
function teile(i, m) { const L = FARBEN[i], j = Math.max(0, L.findIndex(([a], k) => k === L.length - 1 || m < L[k + 1][0])), [a, x] = L[j], [b, y] = L[Math.min(L.length - 1, j + 1)], t = b > a ? klemm((m - a) / (b - a), 0, 1) : 0, A = x.map((v, k) => misch(v, y[k], t)), z = Math.max(-46, (A[9] + A[10] + A[11]) / 3); return (k) => db(k <= 12 ? A[k - 1] : z - 26 * Math.log2(k / 11)); }
/** Stäbe und Röhren schwingen nicht in ganzen Vielfachen: [Verhältnis, Stärke, Anteil der Klangdauer, Schwebung] */
const STAB = { glockenspiel: [[1, 0.7, 1, 0.4], [2.76, 0.26, 0.5], [5.4, 0.12, 0.25]], celesta: [[1, 0.9, 1, 0.3], [3.98, 0.08, 0.3]], vibraphon: [[1, 0.9, 1, 0.5], [3.98, 0.12, 0.3], [9.2, 0.03, 0.08]], handglocken: [[1, 0.9, 1, 0.3], [3, 0.12, 0.4], [6.1, 0.03, 0.2]], marimba: [[1, 0.9, 1], [3.93, 0.14, 0.2], [9.4, 0.04, 0.08]], roehren: [[0.5, 0.12, 0.8], [1, 0.5, 1, 0.35], [1.5, 0.3, 0.8, 0.4], [2, 0.35, 0.7, 0.5], [2.52, 0.22, 0.5, 0.6], [3.01, 0.16, 0.4]] };
/** Gehaltenes: [Spieler, Verstimmung (Cent), Vibrato (Hz, Cent), Einschwingen (s), Hauch (dB), breit] */
const HALTE = { streich: [5, 11, 5.4, 9, 0.16, -46, 0.8], solo: [1, 0, 5.4, 16, 0.1, -46, 0], holz: [1, 0, 4.9, 7, 0.06, -42, 0], blech: [2, 6, 4.6, 3, 0.08, -48, 0.3], chor: [6, 15, 5.2, 18, 0.3, -42, 0.9], orgel: [2, 2, 4, 0, 0.06, -48, 0.4], reib: [1, 0, 4.4, 3, 0.4, -46, 0] };
function rechneTon(i, m, r) {
  const [fam] = ORCHESTER[i], A = teile(i, m); if (HALTEND.has(fam)) { const [n, ver, vf, vc, an, hauch, breit] = HALTE[fam]; return halten(m, { sr: 24000, l: 3, n, ver, vf, vc, va: vc / 240, drift: n > 1 ? 4 : 2, harm: A, an, streu: n > 2 ? 0.08 : 0, hauch, luft: ['band', klemm(hz(m) * 2.5, 900, 5000), 0.7], breit, tief: 9500, los: ORCHESTER[i][5], wog: n > 2 ? 0.08 : 0.04 }, r); }
  const T = klingt(i, m), M = STAB[i] ? STAB[i].map(([v, a, t, s]) => [v, a, t * T, s]) : Array.from({ length: Math.min(24, Math.floor(10000 / hz(m))) }, (_, k) => [(k + 1) * Math.sqrt(1 + (fam === 'taste' ? 4e-4 : 6e-5) * k * k), A(k + 1), (T * 1.1) / (1 + 0.22 * k), fam === 'taste' ? 0.3 + 0.2 * r() : 0]), G = moden(m, M, { sr: 24000, T: Math.max(0.3, T), an: fam === 'taste' ? 0.0024 : 0.0012, schlag: fam === 'stab' ? 0.02 : 0.03, sf: 1400, st: 0.004 }, r); G.los = ORCHESTER[i][5]; return G;
}

/** Ersatz für die Bänke des Schauerns: Haufen aus Streichertönen mit derselben Hüllkurve, Metall aus schiefen Teiltönen. Was nur eine Aufnahme kann, bleibt still */
const HAUFEN = { schrei: [83, 84.5, 86, 87.6, 89], riss: [79, 81.4, 83, 85.7, 88], rau: [62, 63.2, 65, 66.6, 68], hieb: [36, 37.3, 42, 43.1], blech: [38, 39.1, 44, 45.2], sog: [55, 56.4, 58, 61.2], sogkurz: [67, 68.5, 70, 73.2], soghoch: [79, 80.3, 82, 85.1], hinab: [57, 58.4, 60, 61.7], hinauf: [70, 71.2, 72.6, 74], gewimmel: [77, 79.6, 83, 86.3] };
function rechneBank(i, n, sr, r) {
  const [T, g] = SCHLAEGE[n], d = new Float32Array(Math.round(T * sr)), M = HAUFEN[n]; if (M) for (const m of M) { const G = rechneTon(m < 55 ? 'celli' : 'tremolo', Math.round(m), r), x = G.D[0], a = Math.round(G.a * G.sr), l = Math.round(G.b * G.sr) - a, v = (440 * 2 ** ((m - 69) / 12)) / G.f; let p = 0; for (let k = 0; k < d.length; k++) { let q = p | 0; if (q >= a + l) { p -= l; q = p | 0; } d[k] += x[q]; p += v; } } else if (/^(metall|gong)/.test(n)) return schlage('tamtam', sr, r, {}).subarray(0, d.length);
  for (let k = 0; k < d.length; k++) { const t = k / sr; d[k] *= t < g ? (t / Math.max(0.004, g)) ** 1.8 : Math.exp((-(t - g) * 3.5) / Math.max(0.05, T - g)); } return d;
}

/** So viele Halbtöne liegen gerechnete Töne auseinander; dazwischen wird umgespielt */
const RASTER = 3;
export const lage = (i, m) => { const L = namen(i); if (L) return klemm(Math.round(m), 0, L.length - 1); const [a, b] = umfang(wer(i, m)); return klemm(Math.round(m / RASTER) * RASTER, a, b); };
export const schluessel = (i, m) => `${wer(i, m)}|${lage(i, m)}`;
/**
 * Rechnet einen Ersatzton. @param {string} i Instrument @param {number} m Tonhöhe (60 = c1), bei einer Bank die Nummer des Namens
 * @returns {{ D: Float32Array[], sr: number, f: number, a?: number, b?: number, los: number }} D: ein oder zwei Kanäle; a, b: Schleife in Sekunden
 */
export function probe(i, m) {
  const w = wer(i, m), z = lage(w, m), r = rng(same(w, z)); let G; if (namen(w)) { const sr = 24000, d = w === 'trommel' ? schlage(TROMMELN[z], sr, r, { h: 0.5, w: 0.5, v: 0.15, x: 0.5 }) : rechneBank(w, namen(w)[z], sr, r); enden(d, sr, 0.0004, Math.min(0.4, d.length / sr / 4)); G = { D: [d], sr, f: 0, los: 9 }; } else G = rechneTon(w, z, r);
  // Gleiche Lautheit für alles; tiefe Töne nicht über Gebühr, denn das Maß unterschätzt sie (dieselbe Regel wie beim Packen der Aufnahmen)
  const l = lautest(G.D, G.sr), s = Math.max(...G.D.map(spitze)), k = Math.min(db(SOLL - l - (namen(w) ? 0 : 0.32 * Math.max(0, 48 - z))), 0.8 / Math.max(s, 1e-6)); for (const d of G.D) mal(d, k); return G;
}
