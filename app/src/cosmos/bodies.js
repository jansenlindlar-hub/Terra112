// Die Körper des Sonnensystems: Maße, Art, Farben und woher ihr Bild kommt.
// r = Radius in Metern (bei den Riesen der Äquatorradius), flat = Abplattung, kind = Art des Lichts
// (planet/body.js), a/b = Farben der erzeugten Darstellung und des Lichtpunkts, gain = Helligkeit der Karte
// (die Mosaike sind einzeln aufgehellt – Ganymed ist in Wahrheit dunkler als Europa), tex = Eintrag der
// Bibliothek "space". Achslage und Rotation: cosmos/orientation.js.

export const R_EARTH = 6.371e6;

export const BODIES = {
  sun: { r: 6.957e8, kind: 'star', a: '#fff4d6', b: '#ffb347', tex: 'sun', de: 'Sonne', en: 'Sun', minAlt: 0.6, stand: 7 },
  mercury: { r: 2.4397e6, kind: 'rock', a: '#8c8680', b: '#5e5a56', tex: 'mercury', texSlots: ['color4k', 'color'], normal: ['normal4k', 'normal2k'], relief: 1.0, de: 'Merkur', en: 'Mercury', soft: 0.012 },
  venus: { r: 6.0518e6, kind: 'cloud', a: '#e8d9b0', b: '#c9a86a', tex: 'venus', atmo: '#f3dfae', haze: 0.34, soft: 0.16, de: 'Venus', en: 'Venus' },
  earth: { r: R_EARTH, kind: 'earth', a: '#3f7fd0', b: '#ffffff', tex: 'earth', de: 'Erde', en: 'Earth', minAlt: 0.031 },
  moon: { r: 1.7374e6, kind: 'rock', a: '#a9a7a3', b: '#6a6966', tex: 'moon', texSlots: ['color4k', 'color2k'], normal: ['normal4k', 'normal2k'], relief: 1.0, soft: 0.006, de: 'Mond', en: 'Moon', parent: 'earth' },
  mars: { r: 3.3895e6, kind: 'rock', a: '#c8683c', b: '#7a3b22', tex: 'mars', texSlots: ['color4k', 'color'], normal: ['normal4k', 'normal2k'], relief: 1.0, atmo: '#d9a273', haze: 0.16, soft: 0.05, seed: 44, de: 'Mars', en: 'Mars' },
  jupiter: { r: 7.1492e7, flat: 0.06487, kind: 'gas', a: '#e3cba4', b: '#a4683f', tex: 'jupiter', atmo: '#d8c3a0', haze: 0.05, soft: 0.07, seed: 7, de: 'Jupiter', en: 'Jupiter' },
  saturn: { r: 6.0268e7, flat: 0.09796, kind: 'gas', a: '#ecd9a8', b: '#bf9d62', tex: 'saturn', ring: true, atmo: '#e3d2a4', haze: 0.05, soft: 0.07, de: 'Saturn', en: 'Saturn', stand: 5.2 },
  uranus: { r: 2.5559e7, flat: 0.0229, kind: 'ice', a: '#a9e3e6', b: '#7fc4cf', tex: 'uranus', atmo: '#bfeef0', haze: 0.08, soft: 0.08, de: 'Uranus', en: 'Uranus' },
  neptune: { r: 2.4764e7, flat: 0.0171, kind: 'ice', a: '#5b84f0', b: '#3355c8', tex: 'neptune', atmo: '#7fa4ff', haze: 0.09, soft: 0.08, de: 'Neptun', en: 'Neptune' },
  // Große Monde (Bahnen: cosmos/moons.js). near = Abstand der Kamera [m], ab dem sie eigene Lichtpunkte und Namen bekommen
  io: { r: 1.8216e6, kind: 'rock', a: '#d9c26a', b: '#a9783a', tex: 'io', soft: 0.01, de: 'Io', en: 'Io', parent: 'jupiter', near: 1.5e11 },
  europa: { r: 1.5608e6, kind: 'rock', a: '#cfc6b4', b: '#9a8f7c', tex: 'europa', soft: 0.01, de: 'Europa', en: 'Europa', parent: 'jupiter', near: 1.5e11 },
  ganymede: { r: 2.6341e6, kind: 'rock', a: '#a39a8d', b: '#6e675d', tex: 'ganymede', gain: 0.7, soft: 0.01, de: 'Ganymed', en: 'Ganymede', parent: 'jupiter', near: 1.5e11 },
  callisto: { r: 2.4103e6, kind: 'rock', a: '#77716a', b: '#4a4641', tex: 'callisto', soft: 0.01, de: 'Kallisto', en: 'Callisto', parent: 'jupiter', near: 1.5e11 },
  titan: { r: 2.5747e6, kind: 'cloud', a: '#dfa353', b: '#b9792f', tex: 'titan', atmo: '#e9ab5c', haze: 0.42, soft: 0.2, de: 'Titan', en: 'Titan', parent: 'saturn', near: 1.5e11 },
};
