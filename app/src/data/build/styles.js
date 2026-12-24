// Baustile nach Weltregion: welche Wand- und Dachmaterialien, welche Farben, wie steil die Dächer,
// wie oft Fensterläden, Balkone, Schornsteine, Wassertanks.
//
// Das ist eine SCHÄTZUNG. Die Kartendaten (OpenStreetMap im OpenMapTiles-Schema) kennen weder das
// Material noch die Dachform eines Hauses – nur Grundriss, Höhe und manchmal eine Farbe. TERRA wählt
// deshalb je Haus nach Größe und Weltgegend aus einer kleinen Tabelle plausibler Mischungen. Ein
// einzelnes Haus stimmt also meist nicht, das Straßenbild im Mittel schon eher.
//
// Reine Datenverarbeitung ohne three.js – läuft im Worker und (für die Texturauswahl) im Hauptthread.

import { COLORS as C } from '../palette.js';

/** Höchstzahl der Foto-Materialien je Region (Schichten der Textur-Arrays; hält den GPU-Speicher klein). */
export const MAX_LAYERS = 12;

// Flächenarten im vierten Wert von aWall (Bits 0–5). Wände 0–9, Dächer 10–19, Straßenraum ab 30.
// Für Wände ist es zugleich die Materialklasse der prozeduralen Darstellung (Stufe "low").
export const KIND = {
  plaster: 0, brick: 1, glass: 2, concrete: 3, plain: 4, wood: 5, sheet: 6, stone: 7, tiles: 8,
  roofFlat: 10, roofTile: 11, unit: 12, rimInner: 13, roofMetal: 14, roofSlate: 15, solar: 16, trim: 17, railing: 18, door: 19,
  pole: 30, lampHead: 31, signalBox: 32, lightRed: 33, lightAmber: 34, lightGreen: 35, sign: 36, bollard: 37, bench: 38,
  shelterGlass: 39, rail: 40, deck: 41, wire: 42, signBack: 43, zebra: 44,
};
// Fensteranordnung einer Fassade (Bits 10–12)
export const LAYOUT = { punched: 0, ribbon: 1, curtain: 2, blank: 3 };

const WALL_KIND = {
  'plaster-smooth': KIND.plaster, 'plaster-rough': KIND.plaster, 'brick-red': KIND.brick, 'brick-dark': KIND.brick,
  'glass-curtain': KIND.glass, concrete: KIND.concrete, 'concrete-board': KIND.concrete, 'wood-siding': KIND.wood,
  'wood-boards': KIND.wood, 'metal-corrugated': KIND.sheet, 'stone-ashlar': KIND.stone, 'tiles-white': KIND.tiles,
};
const ROOF_KIND = {
  'roof-pantile': KIND.roofTile, 'roof-beaver': KIND.roofTile, 'roof-slate': KIND.roofSlate,
  'roof-gravel': KIND.roofFlat, 'roof-bitumen': KIND.roofFlat, 'roof-metal': KIND.roofMetal,
};

// Tabellenzeile: [Material, Gewicht, Farbliste]
// Klassen der Wände:  house = kleines Haus · block = Stadthaus/Block · hall = große, niedrige Halle · tower = Hochhaus
// Klassen der Dächer: pitched = Sattel/Walm/Mansarde · flat = Flachdach · hall = Hallendach
// Kennzahlen: pitched = Anteil geneigter Dächer je Klasse · rise = Steilheit (1 = Mitteleuropa) · eave = Dachüberstand in m
//   shutters, surround (Fensterfaschen), balcony, chimney, dormer, tank (Wassertank), ac (Klimageräte), solar: Anteile 0…1
//   wahlweise: mansard (Anteil Mansarddächer), french (bodentiefe Fenster), darkFrames (dunkle Fensterrahmen)
const REGIONS = {
  ce: {
    name: 'Mitteleuropa',
    walls: {
      house: [['plaster-rough', 46, C.plasterCE], ['plaster-smooth', 34, C.plasterCE], ['plaster-smooth', 8, C.plasterWhite], ['stone-ashlar', 5, C.stoneSand], ['brick-dark', 4, C.brickDark], ['concrete', 3, C.concrete]],
      block: [['plaster-smooth', 44, C.plasterCE], ['plaster-rough', 26, C.plasterCE], ['stone-ashlar', 14, C.stoneSand], ['stone-ashlar', 4, C.stoneGrey], ['brick-dark', 4, C.brickDark], ['concrete', 8, C.concrete]],
      hall: [['concrete', 40, C.concrete], ['metal-corrugated', 34, C.sheet], ['plaster-smooth', 26, C.plasterGrey]],
      tower: [['glass-curtain', 55, C.glass], ['concrete', 30, C.concrete], ['stone-ashlar', 15, C.stoneGrey]],
    },
    roofs: {
      pitched: [['roof-beaver', 50, C.tileCE], ['roof-pantile', 34, C.tileCE], ['roof-slate', 10, C.slate], ['roof-metal', 6, C.zinc]],
      flat: [['roof-gravel', 70, C.gravel], ['roof-metal', 12, C.zinc], ['roof-gravel', 18, C.concreteRoof]],
      hall: [['roof-metal', 55, C.zinc], ['roof-gravel', 45, C.gravel]],
    },
    pitched: { house: 0.97, block: 0.88 }, rise: 1, eave: 0.5,
    shutters: 0.32, surround: 0.5, balcony: 0.3, chimney: 0.75, dormer: 0.45, tank: 0, ac: 0.02, solar: 0.12,
  },
  fr: {
    name: 'Frankreich (Norden und Mitte)',
    walls: {
      house: [['plaster-smooth', 46, C.plasterWhite], ['stone-ashlar', 22, C.stoneCream], ['plaster-rough', 20, C.plasterSand], ['brick-red', 12, C.brickRed]],
      block: [['stone-ashlar', 44, C.stoneCream], ['plaster-smooth', 34, C.plasterWhite], ['brick-red', 10, C.brickRed], ['concrete', 12, C.concretePanel]],
      hall: [['concrete', 40, C.concrete], ['metal-corrugated', 40, C.sheet], ['plaster-smooth', 20, C.plasterGrey]],
      tower: [['glass-curtain', 55, C.glass], ['concrete', 30, C.concretePanel], ['stone-ashlar', 15, C.stoneCream]],
    },
    roofs: {
      pitched: [['roof-metal', 36, C.zinc], ['roof-slate', 40, C.slate], ['roof-pantile', 24, C.tileMed]],
      flat: [['roof-metal', 40, C.zinc], ['roof-gravel', 60, C.gravel]],
      hall: [['roof-metal', 60, C.zinc], ['roof-gravel', 40, C.gravel]],
    },
    pitched: { house: 0.97, block: 0.82 }, rise: 1.05, eave: 0.3, mansard: 0.55, french: 0.45,
    shutters: 0.45, surround: 0.4, balcony: 0.4, chimney: 0.9, dormer: 0.6, tank: 0, ac: 0.03, solar: 0.06,
  },
  uk: {
    name: 'Britische Inseln, Niederlande, Dänemark',
    walls: {
      house: [['brick-red', 36, C.brickRed], ['brick-dark', 30, C.brickDark], ['brick-red', 8, C.brickYellow], ['plaster-rough', 20, C.plasterWhite], ['stone-ashlar', 6, C.stoneSand]],
      block: [['brick-red', 30, C.brickRed], ['brick-dark', 28, C.brickDark], ['brick-red', 10, C.brickYellow], ['stone-ashlar', 14, C.stoneSand], ['plaster-rough', 10, C.plasterWhite], ['concrete', 8, C.concrete]],
      hall: [['metal-corrugated', 45, C.sheet], ['brick-dark', 25, C.brickDark], ['concrete', 30, C.concrete]],
      tower: [['glass-curtain', 60, C.glass], ['concrete', 25, C.concrete], ['stone-ashlar', 15, C.stoneGrey]],
    },
    roofs: {
      pitched: [['roof-slate', 52, C.slate], ['roof-pantile', 30, C.tileOrange], ['roof-pantile', 12, C.tileBrown], ['roof-metal', 6, C.zinc]],
      flat: [['roof-bitumen', 55, C.bitumen], ['roof-gravel', 35, C.gravel], ['roof-metal', 10, C.zinc]],
      hall: [['roof-metal', 70, C.metalRoof], ['roof-bitumen', 30, C.bitumen]],
    },
    pitched: { house: 0.97, block: 0.7 }, rise: 1.05, eave: 0.3,
    shutters: 0.02, surround: 0.35, balcony: 0.12, chimney: 0.9, dormer: 0.35, tank: 0, ac: 0.01, solar: 0.08,
  },
  med: {
    name: 'Mittelmeerraum',
    walls: {
      house: [['plaster-smooth', 50, C.plasterMed], ['plaster-rough', 22, C.plasterMed], ['plaster-smooth', 14, C.plasterWhite], ['stone-ashlar', 10, C.stoneSand], ['brick-red', 4, C.brickRed]],
      block: [['plaster-smooth', 54, C.plasterMed], ['plaster-rough', 16, C.plasterMed], ['stone-ashlar', 12, C.stoneCream], ['concrete', 12, C.concretePanel], ['brick-red', 6, C.brickRed]],
      hall: [['concrete', 45, C.concrete], ['metal-corrugated', 30, C.sheet], ['plaster-smooth', 25, C.plasterSand]],
      tower: [['glass-curtain', 45, C.glass], ['concrete', 40, C.concretePanel], ['plaster-smooth', 15, C.plasterWhite]],
    },
    roofs: {
      pitched: [['roof-pantile', 92, C.tileMed], ['roof-pantile', 8, C.tileBrown]],
      flat: [['roof-gravel', 30, C.concreteRoof], ['roof-bitumen', 40, C.membrane], ['roof-gravel', 30, C.gravel]],
      hall: [['roof-metal', 60, C.zinc], ['roof-bitumen', 40, C.membrane]],
    },
    pitched: { house: 0.8, block: 0.45 }, rise: 0.62, eave: 0.4, french: 0.3,
    shutters: 0.6, surround: 0.3, balcony: 0.55, chimney: 0.35, dormer: 0.05, tank: 0.12, ac: 0.3, solar: 0.2,
  },
  nordic: {
    name: 'Skandinavien',
    walls: {
      house: [['wood-siding', 62, C.paintNordic], ['wood-boards', 6, C.woodGrey], ['plaster-smooth', 20, C.plasterWhite], ['brick-red', 12, C.brickYellow]],
      block: [['plaster-smooth', 46, C.plasterMed], ['brick-red', 24, C.brickRed], ['wood-siding', 14, C.paintNordic], ['concrete', 16, C.concretePanel]],
      hall: [['metal-corrugated', 55, C.sheet], ['concrete', 30, C.concrete], ['wood-boards', 15, C.woodGrey]],
      tower: [['glass-curtain', 55, C.glass], ['concrete', 30, C.concretePanel], ['brick-red', 15, C.brickRed]],
    },
    roofs: {
      pitched: [['roof-pantile', 34, C.tileGrey], ['roof-pantile', 20, C.tileOrange], ['roof-metal', 36, C.metalRoof], ['roof-slate', 10, C.slate]],
      flat: [['roof-bitumen', 70, C.bitumen], ['roof-gravel', 30, C.gravel]],
      hall: [['roof-metal', 65, C.metalRoof], ['roof-bitumen', 35, C.bitumen]],
    },
    pitched: { house: 0.98, block: 0.6 }, rise: 1.1, eave: 0.45,
    shutters: 0.02, surround: 0.85, balcony: 0.3, chimney: 0.8, dormer: 0.25, tank: 0, ac: 0, solar: 0.06,
  },
  ee: {
    name: 'Osteuropa, Russland, Zentralasien',
    walls: {
      house: [['plaster-rough', 34, C.plasterCE], ['brick-red', 26, C.brickRed], ['wood-boards', 16, C.woodGrey], ['plaster-smooth', 14, C.plasterBright], ['concrete-board', 10, C.concretePanel]],
      block: [['concrete', 34, C.concretePanel], ['concrete-board', 16, C.concretePanel], ['plaster-smooth', 26, C.plasterMed], ['brick-red', 16, C.brickRed], ['plaster-rough', 8, C.plasterGrey]],
      hall: [['concrete', 45, C.concrete], ['metal-corrugated', 35, C.sheet], ['brick-red', 20, C.brickRed]],
      tower: [['concrete', 45, C.concretePanel], ['glass-curtain', 40, C.glass], ['plaster-smooth', 15, C.plasterGrey]],
    },
    roofs: {
      pitched: [['roof-metal', 58, C.metalRoof], ['roof-pantile', 22, C.tileCE], ['roof-bitumen', 20, C.shingle]],
      flat: [['roof-bitumen', 75, C.bitumen], ['roof-gravel', 25, C.gravel]],
      hall: [['roof-metal', 55, C.metalRusty], ['roof-bitumen', 45, C.bitumen]],
    },
    pitched: { house: 0.95, block: 0.3 }, rise: 0.95, eave: 0.4,
    shutters: 0.05, surround: 0.3, balcony: 0.6, chimney: 0.55, dormer: 0.08, tank: 0, ac: 0.12, solar: 0.01,
  },
  na: {
    name: 'Nordamerika',
    walls: {
      house: [['wood-siding', 64, C.paintNA], ['brick-red', 16, C.brickRed], ['brick-dark', 6, C.brickDark], ['plaster-smooth', 12, C.plasterSand], ['stone-ashlar', 2, C.stoneGrey]],
      block: [['brick-red', 30, C.brickRed], ['brick-dark', 20, C.brickDark], ['concrete', 22, C.concrete], ['stone-ashlar', 12, C.stoneSand], ['plaster-smooth', 10, C.plasterSand], ['wood-siding', 6, C.paintNA]],
      hall: [['metal-corrugated', 40, C.sheet], ['concrete', 36, C.concretePanel], ['brick-red', 24, C.brickRed]],
      tower: [['glass-curtain', 62, C.glass], ['concrete', 20, C.concrete], ['stone-ashlar', 10, C.stoneSand], ['brick-dark', 8, C.brickDark]],
    },
    roofs: {
      pitched: [['roof-bitumen', 86, C.shingle], ['roof-metal', 9, C.metalRoof], ['roof-pantile', 5, C.tileMed]],
      flat: [['roof-bitumen', 62, C.membrane], ['roof-gravel', 38, C.gravel]],
      hall: [['roof-bitumen', 60, C.membrane], ['roof-metal', 40, C.zinc]],
    },
    pitched: { house: 0.97, block: 0.12 }, rise: 0.85, eave: 0.45,
    shutters: 0.25, surround: 0.75, balcony: 0.1, chimney: 0.4, dormer: 0.15, tank: 0.03, ac: 0.35, solar: 0.08,
  },
  latam: {
    name: 'Lateinamerika',
    walls: {
      house: [['plaster-smooth', 40, C.plasterBright], ['plaster-rough', 22, C.plasterMed], ['brick-red', 22, C.brickRed], ['concrete-board', 16, C.concretePanel]],
      block: [['plaster-smooth', 38, C.plasterMed], ['concrete', 30, C.concretePanel], ['plaster-rough', 12, C.plasterBright], ['brick-red', 12, C.brickRed], ['concrete-board', 8, C.concretePanel]],
      hall: [['concrete', 40, C.concrete], ['metal-corrugated', 40, C.sheetRusty], ['brick-red', 20, C.brickRed]],
      tower: [['glass-curtain', 45, C.glass], ['concrete', 40, C.concretePanel], ['plaster-smooth', 15, C.plasterWhite]],
    },
    roofs: {
      pitched: [['roof-pantile', 55, C.tileMed], ['roof-metal', 45, C.metalRusty]],
      flat: [['roof-gravel', 55, C.concreteRoof], ['roof-bitumen', 45, C.bitumen]],
      hall: [['roof-metal', 75, C.metalRusty], ['roof-bitumen', 25, C.bitumen]],
    },
    pitched: { house: 0.42, block: 0.08 }, rise: 0.6, eave: 0.35,
    shutters: 0.08, surround: 0.2, balcony: 0.4, chimney: 0.03, dormer: 0, tank: 0.5, ac: 0.3, solar: 0.06,
  },
  mena: {
    name: 'Nahost und Nordafrika',
    walls: {
      house: [['plaster-smooth', 44, C.plasterSand], ['plaster-rough', 22, C.plasterSand], ['plaster-smooth', 12, C.plasterWhite], ['stone-ashlar', 14, C.stoneCream], ['concrete-board', 8, C.concretePanel]],
      block: [['plaster-smooth', 40, C.plasterSand], ['stone-ashlar', 22, C.stoneCream], ['concrete', 22, C.concretePanel], ['plaster-rough', 16, C.plasterSand]],
      hall: [['concrete', 55, C.concretePanel], ['plaster-smooth', 30, C.plasterSand], ['concrete-board', 15, C.concretePanel]],
      tower: [['glass-curtain', 50, C.glass], ['concrete', 30, C.concretePanel], ['stone-ashlar', 20, C.stoneCream]],
    },
    roofs: {
      pitched: [['roof-pantile', 85, C.tileMed], ['roof-metal', 15, C.metalRoof]],
      flat: [['roof-gravel', 60, C.concreteRoof], ['roof-bitumen', 40, C.membrane]],
      hall: [['roof-metal', 50, C.zinc], ['roof-bitumen', 50, C.membrane]],
    },
    pitched: { house: 0.06, block: 0.02 }, rise: 0.6, eave: 0.3,
    shutters: 0.3, surround: 0.2, balcony: 0.45, chimney: 0.02, dormer: 0, tank: 0.7, ac: 0.6, solar: 0.3,
  },
  ssa: {
    name: 'Afrika südlich der Sahara',
    walls: {
      house: [['plaster-rough', 40, C.plasterSand], ['concrete-board', 22, C.concretePanel], ['brick-red', 18, C.brickRed], ['plaster-rough', 12, C.plasterBright], ['metal-corrugated', 8, C.sheetRusty]],
      block: [['concrete', 40, C.concretePanel], ['plaster-rough', 36, C.plasterSand], ['brick-red', 12, C.brickRed], ['concrete-board', 12, C.concretePanel]],
      hall: [['metal-corrugated', 50, C.sheetRusty], ['concrete', 50, C.concretePanel]],
      tower: [['glass-curtain', 45, C.glass], ['concrete', 55, C.concretePanel]],
    },
    roofs: {
      pitched: [['roof-metal', 84, C.metalRusty], ['roof-pantile', 16, C.tileBrown]],
      flat: [['roof-bitumen', 55, C.bitumen], ['roof-metal', 45, C.metalRusty]],
      hall: [['roof-metal', 90, C.metalRusty], ['roof-bitumen', 10, C.bitumen]],
    },
    pitched: { house: 0.82, block: 0.2 }, rise: 0.5, eave: 0.45,
    shutters: 0.05, surround: 0.1, balcony: 0.2, chimney: 0.02, dormer: 0, tank: 0.3, ac: 0.2, solar: 0.08,
  },
  sa: {
    name: 'Südasien',
    walls: {
      house: [['plaster-smooth', 42, C.plasterBright], ['plaster-rough', 26, C.plasterSand], ['concrete-board', 14, C.concretePanel], ['brick-red', 18, C.brickRed]],
      block: [['plaster-smooth', 36, C.plasterMed], ['concrete', 30, C.concretePanel], ['plaster-rough', 16, C.plasterSand], ['brick-red', 10, C.brickRed], ['tiles-white', 8, C.tiles]],
      hall: [['concrete', 55, C.concretePanel], ['brick-red', 25, C.brickRed], ['concrete-board', 20, C.concretePanel]],
      tower: [['concrete', 45, C.concretePanel], ['glass-curtain', 40, C.glass], ['plaster-smooth', 15, C.plasterWhite]],
    },
    roofs: {
      pitched: [['roof-pantile', 55, C.tileMed], ['roof-metal', 45, C.metalRusty]],
      flat: [['roof-gravel', 60, C.concreteRoof], ['roof-bitumen', 40, C.bitumen]],
      hall: [['roof-metal', 70, C.metalRusty], ['roof-bitumen', 30, C.bitumen]],
    },
    pitched: { house: 0.12, block: 0.02 }, rise: 0.55, eave: 0.35,
    shutters: 0.1, surround: 0.15, balcony: 0.6, chimney: 0, dormer: 0, tank: 0.75, ac: 0.4, solar: 0.12,
  },
  ea: {
    name: 'Ostasien',
    walls: {
      house: [['plaster-smooth', 34, C.plasterGrey], ['tiles-white', 20, C.tiles], ['metal-corrugated', 12, C.sheet], ['wood-boards', 14, C.woodNatural], ['plaster-rough', 20, C.plasterWhite]],
      block: [['tiles-white', 34, C.tiles], ['concrete', 28, C.concretePanel], ['plaster-smooth', 22, C.plasterGrey], ['brick-dark', 8, C.brickDark], ['plaster-rough', 8, C.plasterWhite]],
      hall: [['metal-corrugated', 50, C.sheet], ['concrete', 50, C.concrete]],
      tower: [['glass-curtain', 50, C.glass], ['tiles-white', 25, C.tiles], ['concrete', 25, C.concretePanel]],
    },
    roofs: {
      pitched: [['roof-pantile', 62, C.tileGrey], ['roof-metal', 30, C.metalRoof], ['roof-pantile', 8, C.tileBrown]],
      flat: [['roof-gravel', 45, C.concreteRoof], ['roof-bitumen', 55, C.membrane]],
      hall: [['roof-metal', 80, C.metalRoof], ['roof-bitumen', 20, C.bitumen]],
    },
    pitched: { house: 0.8, block: 0.06 }, rise: 0.8, eave: 0.55,
    shutters: 0, surround: 0.15, balcony: 0.65, chimney: 0, dormer: 0, tank: 0.3, ac: 0.75, solar: 0.12,
  },
  sea: {
    name: 'Südostasien',
    walls: {
      house: [['plaster-smooth', 44, C.plasterMed], ['plaster-rough', 20, C.plasterWhite], ['wood-boards', 14, C.woodNatural], ['concrete', 12, C.concretePanel], ['tiles-white', 10, C.tiles]],
      block: [['plaster-smooth', 40, C.plasterMed], ['concrete', 30, C.concretePanel], ['tiles-white', 16, C.tiles], ['plaster-rough', 14, C.plasterGrey]],
      hall: [['metal-corrugated', 55, C.sheetRusty], ['concrete', 45, C.concretePanel]],
      tower: [['glass-curtain', 50, C.glass], ['concrete', 35, C.concretePanel], ['tiles-white', 15, C.tiles]],
    },
    roofs: {
      pitched: [['roof-pantile', 48, C.tileMed], ['roof-metal', 44, C.metalRusty], ['roof-pantile', 8, C.tileBrown]],
      flat: [['roof-gravel', 45, C.concreteRoof], ['roof-bitumen', 55, C.bitumen]],
      hall: [['roof-metal', 85, C.metalRusty], ['roof-bitumen', 15, C.bitumen]],
    },
    pitched: { house: 0.75, block: 0.12 }, rise: 0.75, eave: 0.6,
    shutters: 0.15, surround: 0.1, balcony: 0.5, chimney: 0, dormer: 0, tank: 0.4, ac: 0.6, solar: 0.05,
  },
  oce: {
    name: 'Australien und Neuseeland',
    walls: {
      house: [['brick-red', 30, C.brickRed], ['brick-dark', 14, C.brickDark], ['wood-siding', 28, C.paintNA], ['plaster-smooth', 22, C.plasterWhite], ['brick-red', 6, C.brickYellow]],
      block: [['brick-red', 28, C.brickRed], ['concrete', 26, C.concrete], ['plaster-smooth', 26, C.plasterSand], ['brick-dark', 12, C.brickDark], ['wood-siding', 8, C.paintNA]],
      hall: [['metal-corrugated', 55, C.sheet], ['concrete', 30, C.concretePanel], ['brick-red', 15, C.brickRed]],
      tower: [['glass-curtain', 62, C.glass], ['concrete', 38, C.concrete]],
    },
    roofs: {
      pitched: [['roof-metal', 50, C.metalRoof], ['roof-pantile', 34, C.tileMed], ['roof-pantile', 16, C.tileGrey]],
      flat: [['roof-metal', 40, C.zinc], ['roof-bitumen', 35, C.membrane], ['roof-gravel', 25, C.gravel]],
      hall: [['roof-metal', 85, C.metalRoof], ['roof-bitumen', 15, C.membrane]],
    },
    pitched: { house: 0.96, block: 0.2 }, rise: 0.7, eave: 0.5,
    shutters: 0.03, surround: 0.5, balcony: 0.25, chimney: 0.2, dormer: 0.03, tank: 0.08, ac: 0.3, solar: 0.3,
  },
};

// ── Fenster- und Türbilder (Bibliothek "facade", Fassung 7). Schicht = meta.layer im Manifest.
// Welche Bauart wo üblich ist, ist wie alles hier eine SCHÄTZUNG nach Weltregion – kein Ort hat eine eigene Regel.
export const FACADE_LAYERS = 20;
export const FACADE_LAYER = {
  casement: 0, georgian: 1, sash: 2, fixed: 3, slide: 4, tilt: 5, french: 6, shop: 7,
  net: 8, drapes: 9, roller: 10, venetian: 11,
  doorPanel: 12, doorGlazed: 13, doorModern: 14, doorPhoto: 15, garage: 16, rollerDoor: 17, shopDoor: 18, doorDouble: 19,
};
// je Region vier Fensterarten und vier Türarten (jede gleich oft gezogen, Doppelte gewichten) und der Anteil der Fenster mit Vorhang
const FACADE = {
  ce: { win: ['casement', 'casement', 'tilt', 'fixed'], door: ['doorPanel', 'doorGlazed', 'doorPhoto', 'doorModern'], curtains: 0.62 },
  fr: { win: ['georgian', 'casement', 'georgian', 'casement'], door: ['doorDouble', 'doorPanel', 'doorGlazed', 'doorPhoto'], curtains: 0.5 },
  uk: { win: ['sash', 'sash', 'georgian', 'casement'], door: ['doorPanel', 'doorPanel', 'doorGlazed', 'doorPhoto'], curtains: 0.6 },
  med: { win: ['casement', 'georgian', 'casement', 'slide'], door: ['doorDouble', 'doorPanel', 'doorPhoto', 'doorGlazed'], curtains: 0.4 },
  nordic: { win: ['casement', 'tilt', 'georgian', 'fixed'], door: ['doorPanel', 'doorGlazed', 'doorModern', 'doorGlazed'], curtains: 0.35 },
  ee: { win: ['casement', 'tilt', 'tilt', 'fixed'], door: ['doorPanel', 'doorModern', 'doorGlazed', 'rollerDoor'], curtains: 0.7 },
  na: { win: ['sash', 'sash', 'slide', 'fixed'], door: ['doorPanel', 'doorGlazed', 'doorPanel', 'doorModern'], curtains: 0.5 },
  latam: { win: ['slide', 'casement', 'slide', 'fixed'], door: ['doorPanel', 'rollerDoor', 'doorModern', 'doorGlazed'], curtains: 0.4 },
  mena: { win: ['slide', 'slide', 'casement', 'fixed'], door: ['doorModern', 'rollerDoor', 'doorPanel', 'doorDouble'], curtains: 0.45 },
  ssa: { win: ['slide', 'casement', 'fixed', 'slide'], door: ['doorPanel', 'rollerDoor', 'doorModern', 'doorPanel'], curtains: 0.35 },
  sa: { win: ['slide', 'casement', 'slide', 'fixed'], door: ['doorPanel', 'rollerDoor', 'doorDouble', 'doorModern'], curtains: 0.45 },
  ea: { win: ['slide', 'slide', 'fixed', 'tilt'], door: ['doorModern', 'rollerDoor', 'doorGlazed', 'doorModern'], curtains: 0.5 },
  sea: { win: ['slide', 'casement', 'slide', 'fixed'], door: ['rollerDoor', 'doorPanel', 'doorModern', 'doorGlazed'], curtains: 0.4 },
  oce: { win: ['sash', 'slide', 'fixed', 'casement'], door: ['doorPanel', 'doorGlazed', 'doorModern', 'doorPanel'], curtains: 0.45 },
};

// Prüfhilfe: Baustil erzwingen (?style=na …), um jede Region an jedem Ort ansehen zu können – auch ohne Netz.
// Gilt im Hauptthread und, über den Kachel-Auftrag, im Worker (siehe data/tile-builder.js).
let FORCED = null;
export function forceStyle(id) { FORCED = id && REGIONS[id] ? id : null; cache.clear(); }
export const forcedStyle = () => FORCED;

/** Grobe Weltregion aus Breite und Länge (Kästen, keine Staatsgrenzen). */
export function regionOf(lat, lon) {
  if (FORCED) return FORCED;
  // ── Europa bis zum Ural
  if (lat > 34.5 && lat < 72 && lon > -25 && lon < 45) {
    if (lon > 36 && lat < 42.5) return 'mena';                                   // Osttürkei, Levante, Kaukasusrand
    if (lon > -11 && lon < 2.2 && lat > 49.8 && lat < 61) return 'uk';           // Britische Inseln
    if (lat > 50.7 && lat < 53.8 && lon >= 2.2 && lon < 7.3) return 'uk';        // Niederlande, Flandern
    if (lat > 54.6 && lat < 57.9 && lon > 7.9 && lon < 12.9) return 'uk';        // Dänemark (Backstein)
    if (lat > 55.2 && lon > 4 && lon < 32) {
      if (lat < 59.8 && lon > 20.8) return 'ee';                                 // Baltikum
      return 'nordic';
    }
    if (lat > 62 && lon < -12) return 'nordic';                                  // Island
    if (lon > 26 && lat > 44) return 'ee';
    if (lon > 22 && lat > 53.5) return 'ee';                                     // Litauen, Belarus
    if (lat < 44.2) return 'med';
    if (lat < 45.9 && lon > 6.7 && lon < 14) return 'med';                       // Norditalien
    if (lon > -5.2 && lon < (lat > 49 ? 6.2 : lat > 47.4 ? 7.5 : 6)) return 'fr'; // Frankreich ohne Elsass
    return 'ce';
  }
  // ── Amerika
  if (lon < -30) {
    if (lat > 17 && lat < 24 && lon < -150) return 'na';                         // Hawaii
    if (lat > 14) {
      // Grenze USA/Mexiko: grob entlang des Rio Grande, westlich davon bei 31,5°
      const border = lon > -97.5 ? 25.6 : lon > -106.5 ? 25.9 + (lon + 97.5) * -0.651 : 31.5;
      if (lat > border && lon < -50) return 'na';
    }
    return 'latam';
  }
  // ── Afrika, Arabien, Iran
  if (lon > -19 && lon < 63 && lat < 40) {
    if (lat > 15.5 || (lon > 33 && lat > 11.5)) return 'mena';
    return 'ssa';
  }
  // ── Asien und Ozeanien
  if (lat < -9 && lon > 110) return 'oce';
  if (lon > 142 && lat < 0) return 'oce';
  if (lat > 5 && lat < 37.5 && lon >= 60 && lon < 93) return 'sa';
  if (lat >= 21.5 && lat < 54 && lon >= 93 && lon < 150) return 'ea';
  if (lat > -11 && lat < 21.5 && lon >= 92 && lon < 142) return 'sea';
  if (lat >= 35 && lon >= 45) return 'ee';                                       // Zentralasien, Sibirien
  return 'ce';
}

function prepare(id) {
  const R = REGIONS[id];
  const layers = [];
  const layerOf = (mat) => { let i = layers.indexOf(mat); if (i < 0) { layers.push(mat); i = layers.length - 1; } return i + 1; };
  const table = (rows, kinds) => {
    let total = 0;
    for (const r of rows) total += r[1];
    let acc = 0;
    return rows.map(([mat, w, colors]) => ({ mat, layer: layerOf(mat), kind: kinds[mat], colors, upTo: (acc += w / total) }));
  };
  const walls = {}, roofs = {};
  for (const k of Object.keys(R.walls)) walls[k] = table(R.walls[k], WALL_KIND);
  for (const k of Object.keys(R.roofs)) roofs[k] = table(R.roofs[k], ROOF_KIND);
  if (layers.length > MAX_LAYERS) throw new Error(`Baustil ${id}: ${layers.length} Materialien, höchstens ${MAX_LAYERS}`);
  const F = FACADE[id] || FACADE.ce;
  const facade = { win: F.win.map((k) => FACADE_LAYER[k]), door: F.door.map((k) => FACADE_LAYER[k]), curtains: F.curtains };
  return { ...R, id, layers, walls, roofs, facade, layerOf: (mat) => { const i = layers.indexOf(mat); return i < 0 ? 0 : i + 1; } };
}

const cache = new Map();
/**
 * Baustil am Ort. @returns { id, name, layers: [Material-IDs der Bibliothek in Schicht-Reihenfolge],
 *   walls: {house, block, hall, tower}, roofs: {pitched, flat, hall}, layerOf(mat), … Kennzahlen }
 */
export function styleFor(lat, lon) {
  const id = regionOf(lat, lon);
  if (!cache.has(id)) cache.set(id, prepare(id));
  return cache.get(id);
}

/** Gewichtete Wahl aus einer vorbereiteten Tabelle; r in [0, 1). */
export function pick(table, r) {
  for (const e of table) if (r < e.upTo) return e;
  return table[table.length - 1];
}

/** Farbe aus der Liste eines Tabelleneintrags; r in [0, 1). */
export const pickColor = (entry, r) => entry.colors[Math.min(entry.colors.length - 1, Math.floor(r * entry.colors.length))];

export const REGION_IDS = Object.keys(REGIONS);
