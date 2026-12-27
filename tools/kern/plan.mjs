// Was vor dem entscheidenden Lauf festgelegt wurde. Die Erklärung dazu steht in docs/kern/versuchsdatei.md; hier stehen die Zahlen, mit denen lauf.mjs
// wirklich rechnet. Alle Startwerte der Abschlussfälle hängen an der Kennung des eingefrorenen Stands: Vor dem Einfrieren kennt sie niemand.
export const PLAN = {
  budget: 4e6,                                    // Schritte je Aufgabe (angefasste Werte, auch in Werkzeugen, beim Vergleichen und beim Austausch)
  saaten: [1, 2, 3, 4, 5],                        // unabhängige Lernläufe
  lernen: 400, mitte: 200, schnappschuss: 25,     // Lernaufgaben je Lauf; Zwischenstand; alle wie viele Aufgaben ein Stand gesichert wird
  fremde: 28,                                     // je Sorte so viele Entwicklungsfälle für die Auslese (geübte Art, Verkettungen; halb so viele aus N1, N2)
  methode: { laeufe: 2, minuten: 14, welten: 6, weltenAb: 100, wahlwelten: 8, wahlAb: 900 },
  abschluss: { erste: 1000, weitere: 400 },       // verschiedene Abschlussaufgaben im ersten und in jedem weiteren Lauf
  zeit: 240,                                      // Aufgaben für den Zeitvergleich, ein Prozess, alle Fassungen reihum
  transfer: { lernen: 160, alle: 20, test: 80 },
  sperre: { paare: 4, weiter: 100, ziel: 240 },
  anpassung: { ab: 8, je: 3 },
  schwarm: 240,
  ziele: { qualitaet: 'mehr richtig gelöste Abschlussaufgaben als jede Vergleichslösung', zeit: 0.5 },
};
/** Kleine Zahlen für die Generalprobe und den kurzen Start */
export const KLEIN = { ...PLAN, saaten: [1, 2], lernen: 100, mitte: 50, fremde: 12, methode: { laeufe: 1, minuten: 0.4, welten: 2, weltenAb: 500, wahlwelten: 2, wahlAb: 990 }, abschluss: { erste: 60, weitere: 40 }, zeit: 24, transfer: { lernen: 40, alle: 20, test: 20 }, sperre: { paare: 1, weiter: 25, ziel: 30 }, anpassung: { ab: 0, je: 1 }, schwarm: 20 };
/** Was eine Regel im echten Programm leisten muss, damit sie dort arbeiten darf. Festgelegt vor der Messung; entscheiden.mjs wendet es an */
export const ANFORDERUNG = {
  'bauhuette.reihenfolge': { fehlerSinktUm: 0.2, langsamHoechstens: 0.05, speicherHoechstens: 0.02, fertigGleich: true },
  'bauhuette.nahstufe': { bildzeitSinktUm: 0.03, nirgendsLangsamerAls: 0.02, unterschiedUeber250m: 1.5, luecken: 0.01 },
  'erfinder.hinstellen': { zeitSinktUm: 0.2, wertHoechstensSchlechter: 0.002, merklichSchlechter: 0.02 },
  'erfinder.reihenfolge': { zeitSinktUm: 0.05, oderWertSteigtUm: 0.002 },
  'rat.bauen': { zeitSinktUm: 0.1, gleicherSieger: true },
  'gespraech.tippfehler': { wenigerVerdreht: 0.1, wenigerErkanntHoechstens: 0.01 },
};
