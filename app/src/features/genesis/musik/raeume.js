// Die Räume der Tiefe, wie sie antworten (dsp.js: raumantwort). Errechnet aus Größe, Wänden und dem, was darin steht:
// Fels wirft fast alles zurück, Fliesen alles, Teppich und Polster beinahe nichts.
//
// nass: wie viel Hall zu hören ist; dumpf: Hz, ab denen der Raum Geräusche schluckt.

export const UNTERRAEUME = {
  gang: { t: 0.85, tief: 1.5, hoch: 0.4, vor: 0.003, masse: [1.7, 2.4, 13], wand: 0.86, hell: 3600, dicht: 0.012, flatter: [0.0099, 0.34], spaet: 0.8, nass: 0.5, dumpf: 9000 },
  stollen: { t: 1.7, tief: 1.45, hoch: 0.34, vor: 0.006, masse: [3.2, 3.1, 26], wand: 0.84, hell: 3000, dicht: 0.02, flatter: [0.0186, 0.22], spaet: 1, nass: 0.55, dumpf: 9000 },
  hoehle: { t: 4.4, tief: 1.25, hoch: 0.3, vor: 0.03, masse: [22, 13, 34], wand: 0.72, hell: 2700, dicht: 0.09, echo: [0.58, 0.2], spaet: 1, nass: 0.62, dumpf: 9000 },
  halle: { t: 2.2, tief: 1.15, hoch: 0.42, vor: 0.016, masse: [9, 6.4, 12], wand: 0.76, hell: 3900, dicht: 0.035, spaet: 1, nass: 0.46, dumpf: 12000 },
  flur: { t: 0.72, tief: 1.2, hoch: 0.42, vor: 0.004, masse: [1.9, 3.1, 11], wand: 0.72, hell: 3300, dicht: 0.014, flatter: [0.0111, 0.16], spaet: 0.75, nass: 0.36, dumpf: 12000 },
  zimmer: { t: 0.38, tief: 1.25, hoch: 0.45, vor: 0.003, masse: [4.8, 3.1, 5.6], wand: 0.5, hell: 3000, dicht: 0.01, spaet: 0.6, nass: 0.26, dumpf: 14000 },
  bad: { t: 1.15, tief: 0.7, hoch: 0.85, vor: 0.002, masse: [2.6, 2.9, 3.4], wand: 0.92, hell: 7600, dicht: 0.008, flatter: [0.0076, 0.2], spaet: 1, nass: 0.56, dumpf: 16000 },
  kapelle: { t: 3.3, tief: 1.1, hoch: 0.38, vor: 0.022, masse: [8, 9, 17], wand: 0.82, hell: 3700, dicht: 0.05, spaet: 1, nass: 0.6, dumpf: 12000 },
};
/** Welche Zimmerart aus haus.js wie klingt */
export const ZIMMERKLANG = { halle: 'halle', flur: 'flur', bad: 'bad', kapelle: 'kapelle', kueche: 'bad', labor: 'bad', station: 'flur', lager: 'gang', kammer: 'zimmer', werkstatt: 'flur' };

/** Räume der Bauwerke über der Erde: Eine Kirche trägt jeden Ton hinauf, in einer Hütte ist es warm und trocken */
export const BAURAEUME = {
  dom: { t: 4.8, tief: 1.1, hoch: 0.34, vor: 0.028, masse: [16, 18, 38], wand: 0.8, hell: 3900, dicht: 0.07, spaet: 1, nass: 0.55, dumpf: 12000 },
  tempel: { t: 3.2, tief: 1.05, hoch: 0.4, vor: 0.02, masse: [14, 9, 28], wand: 0.8, hell: 4600, dicht: 0.05, spaet: 1, nass: 0.5, dumpf: 12000 },
  prunksaal: { t: 2.3, tief: 0.95, hoch: 0.5, vor: 0.016, masse: [13, 8, 21], wand: 0.76, hell: 5600, dicht: 0.04, spaet: 1, nass: 0.42, dumpf: 14000 },
  hof: { t: 1.25, tief: 0.9, hoch: 0.4, vor: 0.034, hell: 4200, dicht: 0.05, echo: [0.13, 0.3], spaet: 0.55, nass: 0.34, dumpf: 14000 },
  turm: { t: 1.6, tief: 1.15, hoch: 0.4, vor: 0.005, masse: [5.6, 24, 5.6], wand: 0.84, hell: 3800, dicht: 0.018, flatter: [0.0163, 0.22], spaet: 0.95, nass: 0.44, dumpf: 12000 },
  stube: { t: 0.34, tief: 0.85, hoch: 0.5, vor: 0.003, masse: [4.4, 2.5, 5.2], wand: 0.44, hell: 3400, dicht: 0.009, spaet: 0.6, nass: 0.2, dumpf: 14000 },
  scheune: { t: 0.7, tief: 1.1, hoch: 0.4, vor: 0.006, masse: [7, 6, 9], wand: 0.52, hell: 3000, dicht: 0.018, spaet: 0.8, nass: 0.28, dumpf: 12000 },
  grab: { t: 2.7, tief: 1.5, hoch: 0.24, vor: 0.012, masse: [4.2, 3, 12], wand: 0.88, hell: 2500, dicht: 0.022, spaet: 1, nass: 0.55, dumpf: 9000 },
  gasse: { t: 0.95, tief: 0.95, hoch: 0.42, vor: 0.008, masse: [3.4, 6, 15], wand: 0.76, hell: 4000, dicht: 0.02, flatter: [0.0198, 0.24], spaet: 0.6, nass: 0.32, dumpf: 14000 },
  brunnen: { t: 1.7, tief: 1.25, hoch: 0.4, vor: 0.003, masse: [1.5, 11.5, 1.5], wand: 0.88, hell: 3300, dicht: 0.012, flatter: [0.0088, 0.2], echo: [0.067, 0.42], spaet: 0.9, nass: 0.5, dumpf: 12000 },
  rund: { t: 1.4, tief: 0.85, hoch: 0.42, vor: 0.05, hell: 4400, dicht: 0.08, echo: [0.21, 0.34], spaet: 0.6, nass: 0.36, dumpf: 14000 },
};
/** Welches Bauwerk welchen Raum hat. Was hier fehlt (Statue, Garten, Wald, Brunnen, Treppe), steht im Freien */
export const BAUKLANG = { kirche: 'dom', tempel: 'tempel', palast: 'prunksaal', burg: 'hof', turm: 'turm', leuchtturm: 'turm', haus: 'stube', dorf: 'stube', muehle: 'scheune', pyramide: 'grab', labyrinth: 'gasse', tor: 'gasse', bruecke: 'gasse', arena: 'rund' };
