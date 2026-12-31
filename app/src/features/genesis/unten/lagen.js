// Die eingescannten Oberflächen der Unterwelt: Nummer im Bildstapel und Kantenlänge einer Kachel in Metern.
// 16 bis 19 kommen nur im gewachsenen Fels vor (stoffe.js, F_FELS); die Bauteile (koerbe.js, STOFF) zählen ab 20 weiter.
export const LAGE = { fels: 0, fels2: 1, wurzel: 2, erde: 3, quader: 4, ziegel: 5, putz: 6, dielen: 7, bretter: 8, holz: 9, fliesen: 10, marmor: 11, stoff: 12, eisen: 13, rost: 14, tapete: 15, fels3: 16, kalk: 17, moosfels: 18, kies: 19 };
export const WEITE = [2.6, 2.2, 2, 2.2, 2.6, 1.7, 2.4, 2.5, 1.8, 1.4, 1.5, 1.8, 0.5, 1.6, 1.5, 0.78, 2.4, 2.8, 2.6, 1.6];
export const NLAGEN = 20;
/** Woraus der Fels einer Schicht besteht: [Hauptgestein, zweites Gestein, Boden, Geröll am Boden], dazu die Weite der Kachel. Stollen, Archiv, Darunter; karst: die Höhlen im Kalk */
export const GESTEIN = { 0: [['fels2', 'fels3', 'erde', 'kies'], [2.3, 2.6, 2.2, 1.5]], 1: [['fels', 'quader', 'kies', 'fels3'], [2.7, 2.8, 1.7, 2.6]], 2: [['wurzel', 'fels', 'wurzel', 'fels3'], [2.3, 3.0, 1.9, 2.4]], karst: [['kalk', 'fels2', 'erde', 'kies'], [2.8, 2.4, 2.2, 1.5]] };
