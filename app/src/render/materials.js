// Materialien der Welt – alles prozedural oder aus der Bibliothek (assets/library), ohne Build-Schritt.
// Ab Stufe "medium" physikalisch basiert (Rauheit, Metall, Spiegelung des Himmels); auf schwachen
// Geräten dieselben Shaderteile auf einfacher Lambert-Beleuchtung. Je Bereich eine Datei:
//   materials/ground.js      Boden, Wasser
//   materials/structures.js  Fassaden, Dächer, Stadtmöbel
//   materials/trees.js       Bäume
//   materials/streets.js     Markierungen, Lichtkegel
//   materials/far.js         Fernsicht
//   materials/misc.js        Figuren, Fahrzeuge, Gegenstände

export * from './materials/common.js';
export * from './materials/ground.js';
export * from './materials/structures.js';
export * from './materials/trees.js';
export * from './materials/streets.js';
export * from './materials/far.js';
export * from './materials/misc.js';
