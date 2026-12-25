// Baupläne für Wesen und ihre Kleidung.
//
// Ein Bauplan ist reine Daten: ein paar Dutzend Zahlen, die sagen, wie ein Wesen gebaut ist – Rumpf, Kopf, Augen, Glieder, Haut.
// Aus demselben Plan entstehen das Netz (wesen_netz.js), die Bewegung (wesen_bewegung.js) und das Aussehen (wesen.js). Deshalb
// kann jeder, der Zahlen würfeln kann, ein Wesen erfinden: von Hand, im Menü oder GENESIS im Rechenfaden.
//
// MASSE beschreibt jedes Feld. Es gibt fünf Sorten:
//   [von, bis, Vorgabe]            eine Zahl;  [von, bis, Vorgabe, 1] eine ganze Zahl
//   { aus: [...], vor }            eine Wahl aus Wörtern
//   { n, je, vor? }                eine Reihe fester Länge (Profil, Farbe)
//   { hoechstens, je }             eine Reihe mit freier Länge (Gliedergruppen)
//   { ... }                        ein Bündel weiterer Felder
// pruefe(plan) macht aus beliebigen Daten einen gültigen Plan: Fehlendes wird ergänzt, zu Großes gekappt, Unmögliches geradegerückt.
// Längen stehen in Metern bei Größe 1, Farben linear von 0 bis 1.

const FARBE = (r, g, b) => ({ n: 3, je: [0, 1, 0.5], vor: [r, g, b] });

export const MASSE = {
  rumpf: {
    lang: [0.35, 8, 1.6],                                             // Länge des Rückgrats
    dick: [0.035, 0.6, 0.24],                                         // größter Halbmesser als Teil der Länge
    profil: { n: 7, je: [0, 1, 0.7], vor: [0.5, 0.8, 1, 1, 0.9, 0.7, 0.4] },   // Halbmesser vom hinteren/unteren Ende zum vorderen/oberen
    flach: [0.6, 1.7, 1],                                             // Breite zu Tiefe
    auf: [0, 1, 1],                                                   // 0 liegt waagrecht … 1 steht aufrecht
    bogen: [-1, 1, 0],                                                // Krümmung: + biegt das obere Ende nach hinten, − nach vorn
    hoch: [0.1, 1, 0.8],                                              // Höhe über dem Boden als Teil der Beinlänge; ohne Beine: Schwebehöhe in Metern mal 2
    weich: [0, 1, 0.4],                                               // wie sehr er nachfedert
    glocke: [0, 1, 0],                                                // ab 0,5: unten offen wie eine Qualle
  },
  kopf: {
    frei: [0, 1, 1],                                                  // unter 0,5: mit dem Rumpf verschmolzen
    hals: [0, 8, 0.6], halsdick: [0.2, 1, 0.5],                       // Länge und Dicke des Halses in Kopf-Halbmessern
    gross: [0.05, 1.4, 0.32],                                         // Halbmesser
    lang: [0.75, 2.6, 1.05], spitz: [0, 1, 0.2],                      // gestreckt, vorn zugespitzt
    vor: [0, 1, 0.1],                                                 // 0 der Kopf steht wie ein Ei … 1 er streckt sich nach vorn wie eine Schnauze
    heb: [0, 1, 0],                                                   // 0 der Hals setzt den Rumpf fort … 1 er steigt senkrecht auf
    schaedel: [0, 1, 0],                                              // wie sehr der Schädel durchscheint: Augenhöhlen, Jochbeine, hohle Wangen
  },
  augen: {
    zahl: [0, 6, 2, 1], gross: [0.08, 0.6, 0.3],                      // Halbmesser als Teil des Kopfhalbmessers; 0 Augen: blind
    weit: [0, 1.5, 0.6], hoch: [-0.7, 1.2, 0.08],                     // Winkel zur Seite und nach oben
    stelle: [0.05, 0.95, 0.3],                                        // nur verschmolzen: wo am Rückgrat das Gesicht sitzt
    vorn: [0, 1, 0.5], heraus: [0, 1, 0.5],                           // schauen nach vorn statt zur Seite, treten hervor
    iris: [0.4, 0.95, 0.72], schlitz: [0, 1, 0.2], lid: [0, 1, 0.25], // Anteil der Iris, Pupille rund … quer, wie schwer die Lider sind
    sterne: [0, 1, 0], schein: [0, 1, 0], pup: [0.3, 1.6, 1],         // feine Lichtpunkte tief in der Iris; werfen Licht zurück wie Tieraugen im Dunkeln; Weite der Pupille
    farbe: FARBE(0.95, 0.62, 0.16), grund: FARBE(0.02, 0.012, 0.03),
  },
  mund: { art: { aus: ['keiner', 'trichter', 'schnabel', 'maul'], vor: 'maul' }, gross: [0.3, 2.2, 1], laune: [-1, 1, 0.4] },       // laune: Mundwinkel hängen … lächeln
  ohren: { zahl: [0, 2, 0, 1], lang: [0.1, 3, 0.8], breit: [0.1, 1.6, 0.5], spitz: [0, 1, 0.4], weit: [0.2, 1.6, 1.1], hoch: [-0.4, 1.5, 0.7], haeng: [-1, 1, 0] },   // zahl: Paare; Längen in Kopf-Halbmessern
  hoerner: { zahl: [0, 6, 0, 1], lang: [0.2, 3.5, 1], dick: [0.04, 0.4, 0.16], bogen: [-1.6, 1.6, 0.6], weit: [0, 1.5, 0.5], hoch: [0.2, 1.5, 1], rillen: [0, 1, 0.5] },
  fuehler: { zahl: [0, 6, 0, 1], lang: [0.4, 6, 2], weit: [0, 1.4, 0.35], hoch: [0.1, 1.5, 1], knopf: [0, 1, 0.6] },
  kamm: { hoch: [0, 1.5, 0], zacken: [0, 1, 0.5], von: [0, 1, 0.1], bis: [0, 1, 0.95] },                                     // auf dem Rücken, Höhe in Rumpf-Halbmessern
  glieder: {
    hoechstens: 4, je: {
      rolle: { aus: ['bein', 'arm', 'fluegel', 'flosse', 'schweif', 'band'], vor: 'bein' },
      ordnung: { aus: ['kranz', 'paare', 'mitte'], vor: 'paare' },    // rundherum, spiegelbildlich, in der Mittellinie
      zahl: [1, 12, 2, 1],
      ansatz: [0, 1, 0.1], spanne: [0, 1, 0],                         // Stelle am Rückgrat; über welchen Teil sich mehrere Paare verteilen
      seite: [0, 1, 0.45],                                            // 0 am Bauch … 0,5 an der Flanke … 1 am Rücken
      lang: [0.08, 7, 1.2], dick: [0.008, 0.5, 0.12],                 // Länge, Halbmesser am Ansatz
      spitz: [0.03, 1.3, 0.45], muskel: [0, 1, 0.3], flach: [0.15, 1, 1],   // Dicke am Ende, Wölbung oben, 1 rund … 0,15 wie ein Band
      knick: [-1, 1, 0.4], steif: [0, 1, 0.6],                        // Knie nach vorn (+) oder hinten (−); 0 Fangarm … 1 Knochen
      sohle: [0, 0.65, 0.05], spreiz: [0, 1, 0.2], roll: [-1, 2, 0],  // wie viel am Boden liegt, wie weit außen der Fuß steht, Einrollen der Spitze
      haut: [0, 1, 0], saum: [0, 1, 0.3],                             // Haut zum Nachbarn (Kranz) oder Tiefe der Fläche (Flügel, Flosse); Bögen am Rand
      ende: { aus: ['spitz', 'pfote', 'huf', 'faecher', 'quaste', 'knopf', 'finger'], vor: 'spitz' },
      naepfe: [0, 1, 0], ton: [0, 1, 0.5],                            // Saugnäpfe, Farbe zwischen Grundton und zweitem Ton
      zehen: [0.4, 5, 1],                                             // Länge der Finger und Krallen (bei ende: finger, pfote)
    },
  },
  haut: {
    grund: FARBE(0.5, 0.3, 0.25), zweit: FARBE(0.2, 0.12, 0.3), bauch: FARBE(0.8, 0.65, 0.55), licht: FARBE(0.3, 0.9, 0.85),
    verlauf: [0, 1, 0.5], zellen: [0, 1, 0.3], streifen: [0, 1, 0], punkte: [0, 1, 0.2], schuppen: [0, 1, 0], fell: [0, 1, 0],
    mass: [0.3, 3, 1], durch: [0, 1, 0.3], schiller: [0, 1, 0.2], leucht: [0, 1, 0.3], rau: [0.08, 0.95, 0.5],
    linien: [0, 1, 0], warzig: [0, 1, 0.15],                          // Leuchtlinien auf dem Rücken; wie uneben die Haut ist (feine Papillen … Fels)
    alt: [0, 1, 0], rippen: [0, 1, 0], nass: [0, 1, 0],               // wie lange unter der Erde (Poren, Falten, Flecken, Schmutz); eingefallen zwischen den Rippen; feuchte Stellen
  },
  art: { feder: [0, 1, 0.5], tempo: [0.6, 1.6, 1], zuck: [0, 1, 0] },  // wie sehr alles nachschwingt, wie lebhaft es sich bewegt, wie falsch: ruckhaft, mit eingefrorenen Augenblicken
};

export const KLEID_MASSE = {
  art: { aus: ['umhang', 'rock', 'schal', 'baender', 'kragen', 'krone', 'hut', 'maske', 'platten', 'reifen'], vor: 'umhang' },
  lang: [0.1, 1.6, 0.8], weit: [0, 1, 0.4],                            // Länge (Teil der Körperhöhe), Weite
  saum: [0, 1, 0.3], zahl: [1, 8, 3, 1],                               // Bögen oder Zacken am Rand; wie viele Teile (Bänder, Platten, Reifen, Zacken)
  farbe: FARBE(0.35, 0.05, 0.09), zweit: FARBE(0.85, 0.6, 0.2), licht: FARBE(1, 0.7, 0.3),
  muster: { aus: ['keines', 'streifen', 'punkte', 'ranken', 'sterne', 'schuppen', 'verlauf'], vor: 'keines' }, mass: [0.3, 3, 1],
  metall: [0, 1, 0], rau: [0.05, 1, 0.6], durch: [0, 1, 0.2], schiller: [0, 1, 0], leucht: [0, 1, 0],
};
export const HOECHSTENS_KLEIDER = 5, HOECHSTENS_GLIEDER = 12;

// ─────────────────────────────────────────────────────────────── Prüfen ──

const zahl = (m, x) => { const z = typeof x === 'number' ? x : NaN, y = Number.isFinite(z) ? Math.min(m[1], Math.max(m[0], z)) : m[2]; return m[3] ? Math.round(y) : y; };
/** Ein Feld nach seiner Beschreibung in Ordnung bringen */
export function richte(m, x) {
  if (Array.isArray(m)) return zahl(m, x);
  if (m.aus) return m.aus.includes(x) ? x : m.vor;
  if (m.n) return Array.from({ length: m.n }, (_, i) => zahl([m.je[0], m.je[1], m.vor ? m.vor[i] : m.je[2], m.je[3]], x?.[i]));
  if (m.hoechstens) return (Array.isArray(x) ? x : []).slice(0, m.hoechstens).filter((y) => y && typeof y === 'object').map((y) => richte(m.je, y));
  const o = {}; for (const k in m) o[k] = richte(m[k], x && typeof x === 'object' ? x[k] : undefined); return o;
}
const nameVon = (x, sonst) => { const s = typeof x === 'string' ? x.replace(/[^\p{L}\p{N} '’-]/gu, '').trim().slice(0, 28) : ''; return s || sonst; };

/** Aus beliebigen Daten einen gültigen Bauplan machen. Verändert das Übergebene nicht. */
export function pruefe(plan) {
  const p = richte(MASSE, plan); p.v = 1; p.name = nameVon(plan?.name, 'Wesen'); const R = p.rumpf; R.dick = Math.min(R.dick, 0.95 / R.lang); const r = R.lang * R.dick, K = p.kopf, frei = K.frei >= 0.5; let rest = HOECHSTENS_GLIEDER;
  // Ein Profil ganz ohne Umfang ist kein Rumpf; die dickste Stelle ist immer 1, damit „dick“ meint, was es sagt
  const gr = Math.max(...R.profil); R.profil = gr < 0.05 ? [...MASSE.rumpf.profil.vor] : R.profil.map((x) => x / gr); if (R.profil[2] + R.profil[3] < 0.3) R.profil[3] = 0.5; for (let d = 0; d < 2; d++) for (let i = 1; i < 6; i++) R.profil[i] = Math.max(R.profil[i], 0.58 * Math.min(R.profil[i - 1], R.profil[i + 1]), 0.34 * Math.max(R.profil[i - 1], R.profil[i + 1]));       // Taillen ja, Kreisel nein
  if (frei) K.gross = Math.min(Math.max(K.gross, r * 0.28), Math.max(r * 2.6, R.lang * 0.45)); if (p.augen.zahl > 2) p.augen.gross = Math.min(p.augen.gross, 0.36); if (p.kamm.bis < p.kamm.von + 0.15) p.kamm.bis = Math.min(1, p.kamm.von + 0.15);
  p.glieder = p.glieder.filter((g) => {
    if (g.rolle === 'schweif') g.ordnung = 'mitte'; if (g.ordnung === 'mitte') g.zahl = g.rolle === 'schweif' ? Math.min(g.zahl, 3) : Math.min(g.zahl, 2); if (g.ordnung === 'paare') g.zahl = Math.max(2, g.zahl - (g.zahl % 2)); if (g.ordnung === 'kranz') g.zahl = Math.max(3, g.zahl); if ((g.rolle === 'fluegel' || g.rolle === 'flosse') && g.ordnung !== 'paare') { g.ordnung = 'paare'; g.zahl = 2; } if (g.rolle === 'fluegel') { g.zahl = Math.min(4, g.zahl); g.haut = Math.max(0.3, g.haut); } if (g.rolle === 'band') { g.steif = Math.min(g.steif, 0.1); g.flach = Math.min(g.flach, 0.5); }
    if (g.ordnung === 'paare' && g.zahl > rest) g.zahl = rest - (rest % 2); if (g.zahl > rest) g.zahl = rest; if (g.zahl < (g.ordnung === 'kranz' ? 3 : g.ordnung === 'paare' ? 2 : 1)) return false; rest -= g.zahl; g.dick = Math.min(g.dick, Math.max(0.02, r * (g.ordnung === 'kranz' ? 0.62 : g.rolle === 'bein' && R.auf > 0.6 ? 0.58 : 0.72)), g.lang * 0.3); if (g.rolle === 'bein') g.lang = Math.max(g.lang, R.auf < 0.4 ? r * 0.7 : 0.25); return true;
  });
  // Wer nur auf einem Beinpaar steht, trägt es unter dem Schwerpunkt; je flacher der Körper liegt, desto weiter vorn
  const beine = p.glieder.filter((g) => g.rolle === 'bein'); if (beine.length === 1 && beine[0].zahl === 2 && R.auf < 0.55) beine[0].ansatz = Math.min(0.66, Math.max(beine[0].ansatz, 0.28 + 0.24 * (1 - R.auf / 0.55)));
  // Beine, die zusammen tragen, müssen alle zum Boden reichen: Wer mehr als ein Zehntel danebenliegt, rückt auf das gemeinsame Maß
  if (beine.length > 1) {
    const hoch = (t) => { let y = 0; for (let i = 0; i < 12; i++) y += (Math.sin((R.auf * Math.PI) / 2 + R.bogen * 1.25 * (((i + 0.5) / 12) * t - 0.4)) * R.lang * t) / 12; return y; }, huefte = beine.map((g) => { const t = Math.min(1, g.ansatz + (g.ordnung === 'paare' ? g.spanne * (1 - g.ansatz) * 0.5 : 0)), i = Math.min(5, Math.floor(t * 6)), rt = (R.profil[i] + (R.profil[i + 1] - R.profil[i]) * (t * 6 - i)) * r; return hoch(t) - (g.ordnung === 'paare' ? Math.cos(g.seite * Math.PI) * 0.9 * Math.max(0, rt - g.dick * 0.95) : 0); }), soll = beine.reduce((a, g, i) => a + g.lang * (1 - g.sohle) * R.hoch - huefte[i], 0) / beine.length;
    beine.forEach((g, i) => { const l = Math.min(7, Math.max(0.08, (soll + huefte[i]) / (R.hoch * (1 - g.sohle)))); if (Math.abs(l / g.lang - 1) > 0.1) g.lang = l; });
  }
  return p;
}
export function pruefeKleid(k) { const o = richte(KLEID_MASSE, k); o.v = 1; o.name = nameVon(k?.name, 'Kleid'); return o; }

// ─────────────────────────────────────────────── Würfeln, Mischen, Ändern ──
// Kleine Helfer für alle, die Pläne erfinden. rnd: () → 0…1. Das Ergebnis geht immer durch pruefe.
//
// Jede Zahl für sich zu würfeln ergäbe Unfälle, keine Wesen: Was lebt, stammt von etwas ab. Deshalb beginnt wuerfle bei einem
// Grundtyp, streckt und staucht ihn, setzt ihm manchmal Teile eines zweiten an und gibt ihm eigene Farben. Beim Mischen gehen
// Körper und Glieder zusammen auf das Kind über (sie passen nur zueinander), Kopf, Augen, Ohren, Haut dürfen von beiden kommen.

const wurf = (rnd, m) => { if (Array.isArray(m)) return m[0] + (m[1] - m[0]) * rnd(); if (m.aus) return m.aus[Math.floor(rnd() * m.aus.length)]; if (m.n) return Array.from({ length: m.n }, () => wurf(rnd, m.je)); if (m.hoechstens) return Array.from({ length: 1 + Math.floor(rnd() * m.hoechstens) }, () => wurf(rnd, m.je)); const o = {}; for (const k in m) o[k] = wurf(rnd, m[k]); return o; };
const glocke = (rnd) => (rnd() + rnd() + rnd() - 1.5) * 1.15;
/** Zahlen ändern sich im Verhältnis zu dem, was sie sind: ein kurzes Bein um Zentimeter, ein langes um Dezimeter */
const ruck = (rnd, m, x, s) => { if (Array.isArray(m)) { if (rnd() > 0.5) return x; const b = m[1] - m[0]; return m[3] ? (rnd() < s ? x + (rnd() < 0.5 ? -1 : 1) : x) : x + glocke(rnd) * s * Math.min(b, Math.abs(x) * 1.6 + 0.08 * b); } if (m.aus) return rnd() < s * 0.3 ? m.aus[Math.floor(rnd() * m.aus.length)] : x; if (m.n) return x.map((y) => ruck(rnd, m.je, y, s * 0.6)); if (m.hoechstens) return x.map((y) => ({ ...ruck(rnd, m.je, y, s), rolle: y.rolle, ordnung: y.ordnung })); const o = { ...x }; for (const k in m) o[k] = ruck(rnd, m[k], x[k], s); return o; };
const misch = (rnd, m, a, b) => { if (Array.isArray(m)) { const q = rnd(); return q < 0.35 ? a : q < 0.7 ? b : a + (b - a) * rnd(); } if (m.aus) return rnd() < 0.5 ? a : b; if (m.n) { const q = rnd(); return q < 0.4 ? a : q < 0.8 ? b : a.map((x, i) => x + (b[i] - x) * 0.5); } const o = {}; for (const k in m) o[k] = misch(rnd, m[k], a[k], b[k]); return o; };

/** Vier Farben, die zusammengehören: Grund, zweiter Ton daneben oder gegenüber und tiefer, blasser Bauch, Licht in der Gegenfarbe */
export function farbklang(rnd) {
  const hsv = (h, s, v) => { h = ((h % 1) + 1) % 1; return [5, 3, 1].map((n) => { const k = (n + h * 6) % 6; return (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) ** 2.2; }); }, h = rnd(), dh = (rnd() < 0.7 ? 0.08 + 0.17 * rnd() : 0.42 + 0.14 * rnd()) * (rnd() < 0.5 ? -1 : 1), blass = rnd() < 0.3 ? 0.35 + 0.2 * rnd() : 0.62 + 0.3 * rnd(), hell = 0.55 + 0.4 * rnd();
  return { grund: hsv(h, blass, hell), zweit: hsv(h + dh, Math.min(1, blass + 0.15), hell * (0.4 + 0.3 * rnd())), bauch: hsv(h + dh * 0.25 + 0.03, blass * 0.42, Math.min(1, hell * 0.6 + 0.45)), licht: hsv(h + 0.42 + 0.2 * rnd(), 0.35 + 0.5 * rnd(), 1) };
}

/** Einen Plan (oder ein Kleid) etwas verändern. kraft: 0,05 kaum zu sehen … 0,4 fast ein anderes Wesen */
export const aendere = (rnd, plan, kraft = 0.12, kleid = false) => { const o = ruck(rnd, kleid ? KLEID_MASSE : MASSE, plan, kraft); o.name = plan.name; if (!kleid && rnd() < kraft * 0.6) { const i = Math.floor(rnd() * o.glieder.length); if (o.glieder[i] && o.glieder[i].rolle !== 'bein') o.glieder.splice(i, 1); } return kleid ? pruefeKleid(o) : pruefe(o); };

/** Ein Kind zweier Pläne (oder Kleider) */
export function mische(rnd, a, b, kleid = false) {
  if (kleid) { const o = misch(rnd, KLEID_MASSE, a, b); o.name = a.name; return pruefeKleid(o); } const [x, y] = rnd() < 0.5 ? [a, b] : [b, a], o = { name: a.name, rumpf: { ...x.rumpf }, glieder: x.glieder.map((g) => ({ ...g })) }, r = x.rumpf.lang * x.rumpf.dick, r2 = y.rumpf.lang * y.rumpf.dick;
  for (const k of ['weich', 'bogen', 'flach']) o.rumpf[k] = misch(rnd, MASSE.rumpf[k], x.rumpf[k], y.rumpf[k]); for (const k of ['augen', 'mund', 'ohren', 'hoerner', 'fuehler', 'kamm', 'haut', 'art']) { const q = rnd(); o[k] = q < 0.36 ? { ...a[k] } : q < 0.72 ? { ...b[k] } : misch(rnd, MASSE[k], a[k], b[k]); }
  // Ein Kopf wächst nur auf dem Körper, zu dem er gehört: frei auf einem Hals oder verschmolzen. Seine Größe passt sich an.
  const passt = (x.kopf.frei >= 0.5) === (y.kopf.frei >= 0.5); o.kopf = passt && rnd() < 0.5 ? { ...y.kopf, gross: (y.kopf.gross / r2) * r, heb: x.kopf.heb } : { ...x.kopf }; if (o.kopf.frei < 0.5) { o.augen.stelle = x.augen.stelle; o.mund = { ...x.mund }; o.augen.hoch = x.augen.hoch; }
  // Flügel, Schweif oder Bänder des anderen dürfen dazukommen, im Verhältnis zum neuen Körper
  for (const g of y.glieder) if (g.rolle !== 'bein' && g.rolle !== 'arm' && !o.glieder.some((z) => z.rolle === g.rolle) && rnd() < 0.5) { const f = Math.min(2.2, Math.max(0.4, (r + 0.3 * x.rumpf.lang) / (r2 + 0.3 * y.rumpf.lang))); o.glieder.push({ ...g, lang: g.lang * f, dick: g.dick * f }); }
  return pruefe(o);
}

/** Ein neues Wesen (oder Kleid) aus dem Nichts */
export function wuerfle(rnd, kleid = false) {
  if (kleid) { const k = wurf(rnd, KLEID_MASSE), f = farbklang(rnd); k.lang = 0.35 + 0.75 * rnd(); k.farbe = rnd() < 0.5 ? f.zweit : f.grund; k.zweit = rnd() < 0.4 ? [0.9, 0.62, 0.24] : f.bauch; k.licht = f.licht; k.metall = rnd() < 0.4 ? 0.6 + 0.4 * rnd() : 0; k.durch = rnd() < 0.5 ? k.durch * 0.4 : k.durch; k.leucht *= rnd(); return pruefeKleid(k); }
  const E = Object.values(WESEN), wahl = () => E[Math.floor(rnd() * E.length)]; let p = wahl(); if (rnd() < 0.55) p = mische(rnd, p, wahl()); p = { ...aendere(rnd, p, 0.12 + 0.3 * rnd()) }; const R = (p.rumpf = { ...p.rumpf }), st = 0.62 + 0.85 * rnd(), br = 0.8 + 0.5 * rnd(), be = 0.7 + 0.7 * rnd();       // strecken, füllen, hochbeinig oder kurz
  R.lang *= st; R.dick *= br / Math.sqrt(st); p.glieder = p.glieder.map((g) => { const f = g.rolle === 'bein' ? be : 0.8 + 0.5 * rnd(); return { ...g, lang: g.lang * f * Math.sqrt(st), dick: g.dick * Math.sqrt(br * st) * (g.ordnung === 'kranz' ? 1 : 0.85 + 0.3 * rnd()) }; });
  const beine = p.glieder.find((g) => g.rolle === 'bein'); if (beine?.ordnung === 'paare' && R.auf > 0.6) beine.lang = Math.max(beine.lang, R.lang * 1.05); if (beine?.ordnung === 'kranz' && rnd() < 0.5) beine.zahl = 5 + Math.floor(rnd() * 4); else if (beine?.ordnung === 'paare' && R.auf < 0.4 && rnd() < 0.22) { beine.zahl = 4; beine.spanne = 0.3; }
  p.haut = { ...p.haut, ...farbklang(rnd) }; const t = rnd(); if (t < 0.25) p.haut.streifen = 0.4 + 0.5 * rnd(); else if (t < 0.45) p.haut.fell = 0.5 + 0.5 * rnd(); else if (t < 0.62) p.haut.schuppen = 0.5 + 0.5 * rnd(); p.haut.leucht = 0.3 + 0.7 * rnd(); const iris = farbklang(rnd).licht; if (rnd() < 0.7) p.augen = { ...p.augen, farbe: iris.map((c) => c * 0.8) }; p.name = 'Wesen'; return pruefe(p);
}

// ──────────────────────────────────────────────────────── Von Hand gestaltet ──

/** Die Krake: das erste Wesen aus diesem Baukasten und die Gestalt, in der man GENESIS betritt. Gut drei Meter hoch, sieben Meter Spannweite. */
export const KRAKE = pruefe({
  name: 'Krake',
  rumpf: { lang: 2.35, dick: 0.3, profil: [0.84, 0.97, 1, 0.94, 0.8, 0.56, 0.22], flach: 1.08, auf: 1, bogen: 0.6, hoch: 0.4, weich: 0.8 },
  kopf: { frei: 0 }, augen: { zahl: 2, gross: 0.52, weit: 0.72, hoch: 0.02, stelle: 0.3, vorn: 0.6, heraus: 0.5, iris: 0.95, schlitz: 0.6, lid: 0.24, sterne: 1, farbe: [0.02, 0.34, 0.4], grund: [0.003, 0.01, 0.018] },
  mund: { art: 'trichter', gross: 0.9 }, ohren: { zahl: 1, lang: 1.15, breit: 1.05, spitz: 0.35, weit: 1.75, hoch: 0.72, haeng: 0.12 },
  glieder: [{ rolle: 'bein', ordnung: 'kranz', zahl: 8, ansatz: 0.06, lang: 3.7, dick: 0.235, spitz: 0.05, muskel: 0.05, flach: 0.94, knick: 0.4, steif: 0, sohle: 0.45, spreiz: 1, roll: 0.95, haut: 0.47, saum: 0.5, ende: 'spitz', naepfe: 1, ton: 0.55 }],
  haut: { grund: [0.6, 0.12, 0.075], zweit: [0.07, 0.034, 0.24], bauch: [0.9, 0.6, 0.42], licht: [0.1, 0.92, 0.82], verlauf: 0.9, zellen: 0.7, punkte: 0.8, durch: 0.8, schiller: 0.7, leucht: 0.75, rau: 0.46, mass: 0.62, linien: 0.9, warzig: 0.36 },
  art: { feder: 0.7, tempo: 1 },
});

// Fünf ganz andere Wesen aus denselben Feldern – Prüfsteine für den Baukasten und Eltern für alles, was GENESIS daraus macht
/** Zweibeiner: ein schmaler Wanderer aus Porzellan und Licht, mit langen Armen und Fühlern */
export const WANDERER = pruefe({
  name: 'Wanderer', rumpf: { lang: 0.74, dick: 0.27, profil: [0.7, 0.86, 0.8, 0.82, 0.95, 1, 0.8], flach: 1.25, auf: 1, bogen: -0.2, hoch: 0.93, weich: 0.35 },
  kopf: { frei: 1, hals: 0.55, halsdick: 0.5, gross: 0.25, lang: 1.15, spitz: 0.35, vor: 0.3 }, augen: { zahl: 2, gross: 0.42, weit: 0.55, hoch: -0.02, vorn: 0.7, heraus: 0.3, iris: 0.9, schlitz: 0.1, lid: 0.2, sterne: 0.6, farbe: [0.95, 0.62, 0.2], grund: [0.02, 0.012, 0.02] }, mund: { art: 'maul', gross: 0.6 },
  ohren: { zahl: 1, lang: 1.9, breit: 0.55, spitz: 0.8, weit: 1.45, hoch: 0.35, haeng: -0.25 }, fuehler: { zahl: 2, lang: 2.6, weit: 0.35, hoch: 1.05, knopf: 0.7 },
  glieder: [{ rolle: 'bein', ordnung: 'paare', zahl: 2, ansatz: 0.03, seite: 0.5, lang: 1.05, dick: 0.115, spitz: 0.42, muskel: 0.55, knick: 0.55, steif: 1, sohle: 0.13, spreiz: 0.1, ende: 'pfote', ton: 0.35 }, { rolle: 'arm', ordnung: 'paare', zahl: 2, ansatz: 0.84, seite: 0.5, lang: 0.98, dick: 0.075, spitz: 0.5, muskel: 0.35, knick: 0.5, steif: 0.75, spreiz: 0.2, ende: 'finger', ton: 0.35 }],
  haut: { grund: [0.2, 0.36, 0.42], zweit: [0.035, 0.06, 0.16], bauch: [0.62, 0.7, 0.62], licht: [1, 0.66, 0.26], verlauf: 0.85, zellen: 0.45, streifen: 0.2, punkte: 0.5, linien: 0.8, durch: 0.5, schiller: 0.5, leucht: 0.6, rau: 0.5, mass: 0.7, warzig: 0.2, fell: 0.25 }, art: { feder: 0.4, tempo: 1 },
});
/** Vierbeiner: ein Mooshirsch mit gläsernem Geweih und langem Schweif */
export const MOOSHIRSCH = pruefe({
  name: 'Mooshirsch', rumpf: { lang: 1.5, dick: 0.2, profil: [0.66, 0.9, 0.86, 0.84, 0.98, 1, 0.72], flach: 0.86, auf: 0.06, bogen: 0.18, hoch: 0.93, weich: 0.35 },
  kopf: { frei: 1, hals: 2.9, halsdick: 0.72, gross: 0.2, lang: 1.7, spitz: 0.62, vor: 0.92, heb: 0.72 }, augen: { zahl: 2, gross: 0.3, weit: 1.08, hoch: 0.34, vorn: 0.35, heraus: 0.45, iris: 0.95, schlitz: 0.6, lid: 0.3, sterne: 0.8, farbe: [0.55, 0.9, 0.3], grund: [0.01, 0.02, 0.012] }, mund: { art: 'maul', gross: 0.7 },
  ohren: { zahl: 1, lang: 1.4, breit: 0.6, spitz: 0.6, weit: 1.3, hoch: 0.72, haeng: 0.05 }, hoerner: { zahl: 4, lang: 2.7, dick: 0.13, bogen: 0.9, weit: 0.62, hoch: 1.05, rillen: 0.6 }, kamm: { hoch: 0.38, zacken: 0.8, von: 0.12, bis: 0.98 },
  glieder: [{ rolle: 'bein', ordnung: 'paare', zahl: 2, ansatz: 0.86, seite: 0.32, lang: 1.32, dick: 0.13, spitz: 0.3, muskel: 0.8, knick: 0.35, steif: 1, sohle: 0.05, spreiz: 0.06, ende: 'huf', ton: 0.7 }, { rolle: 'bein', ordnung: 'paare', zahl: 2, ansatz: 0.12, seite: 0.34, lang: 1.36, dick: 0.16, spitz: 0.26, muskel: 1, knick: -0.7, steif: 1, sohle: 0.05, spreiz: 0.08, ende: 'huf', ton: 0.7 }, { rolle: 'schweif', zahl: 1, ansatz: 0, lang: 1.35, dick: 0.07, spitz: 0.4, steif: 0.1, roll: 0.35, spreiz: 0.7, ende: 'quaste', ton: 0.8 }],
  haut: { grund: [0.24, 0.3, 0.1], zweit: [0.12, 0.07, 0.035], bauch: [0.66, 0.58, 0.36], licht: [0.62, 1, 0.42], verlauf: 0.8, zellen: 0.45, streifen: 0.12, punkte: 0.7, fell: 0.75, linien: 0.35, durch: 0.25, schiller: 0.1, leucht: 0.5, rau: 0.85, mass: 0.8, warzig: 0.3 }, art: { feder: 0.45, tempo: 1.05 },
});
/** Vogelwesen: große Schwingen in Glutfarben, ein ruhiger Schnabel, lange Schwanzbänder */
export const GLUTVOGEL = pruefe({
  name: 'Glutvogel', rumpf: { lang: 1.0, dick: 0.24, profil: [0.3, 0.66, 0.95, 1, 0.92, 0.74, 0.5], flach: 1.02, auf: 0.42, bogen: 0.28, hoch: 0.86, weich: 0.35 },
  kopf: { frei: 1, hals: 1.7, halsdick: 0.72, gross: 0.19, lang: 1.15, spitz: 0.35, vor: 0.72, heb: 0.35 }, augen: { zahl: 2, gross: 0.4, weit: 0.95, hoch: 0.2, vorn: 0.45, heraus: 0.35, iris: 0.9, schlitz: 0, lid: 0.25, sterne: 0.4, farbe: [1, 0.72, 0.18], grund: [0.02, 0.008, 0.004] }, mund: { art: 'schnabel', gross: 1.1 },
  kamm: { hoch: 0 }, fuehler: { zahl: 3, lang: 2.4, weit: 0.4, hoch: 1.35, knopf: 0.35 },
  glieder: [{ rolle: 'bein', ordnung: 'paare', zahl: 2, ansatz: 0.34, seite: 0.3, lang: 0.78, dick: 0.075, spitz: 0.42, muskel: 0.9, knick: -0.75, steif: 1, sohle: 0.14, spreiz: 0.12, ende: 'pfote', ton: 0.2 }, { rolle: 'fluegel', ordnung: 'paare', zahl: 2, ansatz: 0.72, seite: 0.62, lang: 2.1, dick: 0.075, spitz: 0.25, muskel: 0.5, steif: 0.7, haut: 0.8, saum: 0.85, ton: 0.9 }, { rolle: 'schweif', zahl: 3, ansatz: 0, lang: 1.7, dick: 0.05, spitz: 0.6, flach: 0.25, steif: 0.1, roll: -0.25, spreiz: 0.3, ende: 'faecher', ton: 0.9 }],
  haut: { grund: [0.9, 0.3, 0.05], zweit: [0.42, 0.03, 0.09], bauch: [1, 0.76, 0.42], licht: [1, 0.55, 0.14], verlauf: 0.85, zellen: 0.3, schuppen: 0.12, punkte: 0.3, fell: 0.55, linien: 0.2, durch: 0.7, schiller: 0.5, leucht: 0.6, rau: 0.6, mass: 0.7, warzig: 0.1 }, art: { feder: 0.45, tempo: 1.15 },
});
/** Qualle: eine Glocke aus Mondlicht, die auch an Land schwebt */
export const MONDQUALLE = pruefe({
  name: 'Mondqualle', rumpf: { lang: 0.9, dick: 0.6, profil: [1, 1, 0.98, 0.9, 0.76, 0.52, 0.2], flach: 1, auf: 1, bogen: 0, hoch: 0.95, weich: 0.5, glocke: 1 },
  kopf: { frei: 0 }, augen: { zahl: 4, gross: 0.16, weit: 0.5, hoch: -0.1, stelle: 0.34, vorn: 0.4, heraus: 0.25, iris: 0.95, lid: 0, sterne: 1, farbe: [0.5, 0.75, 1], grund: [0.01, 0.015, 0.05] }, mund: { art: 'keiner' },
  glieder: [{ rolle: 'arm', ordnung: 'kranz', zahl: 7, ansatz: 0.02, lang: 2.3, dick: 0.05, spitz: 0.2, steif: 0, spreiz: 0.12, roll: 0.25, haut: 0, ende: 'knopf', ton: 0.8 }, { rolle: 'band', ordnung: 'kranz', zahl: 5, ansatz: 0.1, lang: 1.9, dick: 0.17, spitz: 0.35, flach: 0.16, steif: 0, roll: 0.3, saum: 0.8, ton: 0.4 }],
  haut: { grund: [0.2, 0.32, 0.72], zweit: [0.2, 0.08, 0.5], bauch: [0.55, 0.62, 0.85], licht: [0.45, 0.8, 1], verlauf: 0.7, zellen: 0.35, punkte: 0.9, linien: 0.9, durch: 1, schiller: 0.8, leucht: 1, rau: 0.22, mass: 0.7, warzig: 0 }, art: { feder: 0.9, tempo: 0.8 },
});
/** Schlangendrache: acht Meter lang, Mähne aus Bändern, vier kurze Beine */
export const SCHLANGENDRACHE = pruefe({
  name: 'Schlangendrache', rumpf: { lang: 6.6, dick: 0.05, profil: [0.12, 0.42, 0.74, 0.95, 1, 0.94, 0.78], flach: 0.94, auf: 0.02, bogen: 0.16, hoch: 0.86, weich: 0.9 },
  kopf: { frei: 1, hals: 1.9, halsdick: 0.72, gross: 0.36, lang: 1.55, spitz: 0.5, vor: 0.95, heb: 0.6 }, augen: { zahl: 2, gross: 0.3, weit: 0.85, hoch: 0.42, vorn: 0.5, heraus: 0.45, iris: 0.9, schlitz: 0.9, lid: 0.4, sterne: 0.7, farbe: [1, 0.78, 0.25], grund: [0.02, 0.01, 0.01] }, mund: { art: 'maul', gross: 1.3 },
  ohren: { zahl: 1, lang: 1.3, breit: 0.6, spitz: 0.8, weit: 1.5, hoch: 0.5, haeng: 0 }, hoerner: { zahl: 2, lang: 2.1, dick: 0.15, bogen: 0.5, weit: 0.55, hoch: 1, rillen: 0.8 }, fuehler: { zahl: 2, lang: 4.2, weit: 0.7, hoch: 0.15, knopf: 0.4 }, kamm: { hoch: 0.85, zacken: 0.75, von: 0.02, bis: 0.99 },
  glieder: [{ rolle: 'bein', ordnung: 'paare', zahl: 2, ansatz: 0.74, seite: 0.38, lang: 0.92, dick: 0.13, spitz: 0.45, muskel: 0.8, knick: 0.6, steif: 1, sohle: 0.12, spreiz: 0.4, ende: 'pfote', ton: 0.4 }, { rolle: 'bein', ordnung: 'paare', zahl: 2, ansatz: 0.34, seite: 0.38, lang: 0.88, dick: 0.14, spitz: 0.42, muskel: 0.8, knick: -0.7, steif: 1, sohle: 0.12, spreiz: 0.4, ende: 'pfote', ton: 0.4 }, { rolle: 'schweif', zahl: 1, ansatz: 0, lang: 1.2, dick: 0.05, spitz: 0.5, flach: 0.4, steif: 0.1, roll: 0.1, ende: 'faecher', ton: 0.9 }],
  haut: { grund: [0.06, 0.42, 0.4], zweit: [0.03, 0.09, 0.3], bauch: [0.94, 0.78, 0.46], licht: [1, 0.72, 0.26], verlauf: 0.75, zellen: 0.2, schuppen: 1, punkte: 0.3, linien: 0.55, durch: 0.35, schiller: 0.8, leucht: 0.6, rau: 0.36, mass: 0.55, warzig: 0.1 }, art: { feder: 0.6, tempo: 1 },
});
/** Alle Wesen von Hand, nach Namen */
export const WESEN = { krake: KRAKE, wanderer: WANDERER, mooshirsch: MOOSHIRSCH, glutvogel: GLUTVOGEL, mondqualle: MONDQUALLE, schlangendrache: SCHLANGENDRACHE };

/** Vier Stücke von Hand: ein Umhang aus Nachthimmel, eine Krone aus Koralle und Licht, ein Schleier wie Nebel, Reifen aus altem Gold */
export const KLEIDER = {
  sternenumhang: pruefeKleid({ name: 'Sternenumhang', art: 'umhang', lang: 0.95, weit: 0.55, saum: 0.45, farbe: [0.012, 0.016, 0.075], zweit: [0.95, 0.74, 0.36], licht: [0.55, 0.75, 1], muster: 'sterne', mass: 0.55, rau: 0.55, durch: 0.25, schiller: 0.4, leucht: 0.7 }),
  korallenkrone: pruefeKleid({ name: 'Korallenkrone', art: 'krone', lang: 0.62, weit: 0.5, saum: 0.75, zahl: 5, farbe: [0.9, 0.62, 0.24], zweit: [1, 0.36, 0.22], licht: [0.3, 1, 0.86], muster: 'verlauf', metall: 0.85, rau: 0.24, leucht: 0.35 }),
  nebelschleier: pruefeKleid({ name: 'Nebelschleier', art: 'rock', lang: 0.9, weit: 0.8, saum: 0.6, farbe: [0.42, 0.62, 0.78], zweit: [0.95, 0.72, 0.95], licht: [0.6, 0.9, 1], muster: 'verlauf', durch: 0.95, schiller: 0.9, rau: 0.4, leucht: 0.45 }),
  goldreifen: pruefeKleid({ name: 'Goldreifen', art: 'reifen', lang: 0.4, weit: 0.35, zahl: 3, farbe: [0.95, 0.62, 0.2], zweit: [0.45, 0.2, 0.06], licht: [0.2, 0.95, 0.85], muster: 'ranken', mass: 0.7, metall: 1, rau: 0.25, leucht: 0.2 }),
};
