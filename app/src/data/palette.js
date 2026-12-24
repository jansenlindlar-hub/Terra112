// Farbwelt von TERRA: die Erde als leuchtendes, ruhiges Modell.
// Bodenfarben werden in Canvas-Texturen gemalt (sRGB-Hex), Gebäude- und
// Baumfarben landen als lineare Vertexfarben in der Geometrie.

import { hexToLinear } from '../core/math.js';

export const GROUND = {
  base: '#d6d0bf',
  residential: '#d3cdc0',
  commercial: '#d6cdc3',
  industrial: '#c9c7c2',
  retail: '#d8cfc4',
  railway: '#c4c1bb',
  cemetery: '#b3c59d',
  school: '#dbd2c6',
  hospital: '#ddd3cb',
  pitch: '#9cc086',
  stadium: '#a9c392',
  playground: '#bcd09c',
  grass: '#aec88d',
  park: '#a6c588',
  wood: '#789f66',
  farmland: '#d8d4a2',
  sand: '#e8dcb0',
  rock: '#b8b2a5',
  ice: '#eef4f7',
  wetland: '#9bbca2',
  water: '#4f86a0',     // nur in der Fernsicht; nah übernimmt der Wasser-Shader
  roadFar: '#f1ece0',
  aeroway: '#c9c8c6',
};

export function landcoverColor(cls, subclass) {
  switch (cls) {
    case 'wood': return GROUND.wood;
    case 'grass': return subclass === 'park' || subclass === 'garden' || subclass === 'village_green' ? GROUND.park : GROUND.grass;
    case 'farmland': return GROUND.farmland;
    case 'sand': return GROUND.sand;
    case 'rock': return GROUND.rock;
    case 'ice': return GROUND.ice;
    case 'wetland': return GROUND.wetland;
    default: return null;
  }
}

export function landuseColor(cls) {
  return GROUND[cls] || (cls === 'neighbourhood' || cls === 'suburb' || cls === 'quarter' ? GROUND.residential : null);
}

const lin = (list) => list.map(hexToLinear);

// ── Gebäudefarben. Jede Liste gehört zu einem Material der Bibliothek "city" (oder seinem
// prozeduralen Ersatz). Das Foto ist auf mittleres Grau normiert und wird mit der Gebäudefarbe
// multipliziert: Der jeweils ERSTE Wert einer "…_NATURAL"-Liste ist der Mittelwert des Fotos –
// damit erscheint das Material in seinen echten Farben (Werte aus tools/assets/scripts/city-pack.mjs).
export const WALLS = lin(['#ebe4d6', '#e0d8c8', '#dacfbb', '#e6dbca', '#d2cabb', '#eadfd2', '#dcc7aa', '#cdbda7', '#e7e7e2', '#c5bdb1', '#e3d4c4', '#d9b79c']);
export const WALLS_BRICK = lin(['#c2876b', '#b97a60', '#cc9a7c', '#a9715c']);
export const GLASS_TOWER = lin(['#9fb4c4', '#8aa3b8', '#b4c3cc', '#7f97aa']);
export const ROOFS_FLAT = lin(['#bbb8b0', '#aaa69d', '#c5c1b7', '#96938d', '#a19f99', '#b3ada2']);
export const ROOFS_PITCHED = lin(['#b4654a', '#a85a41', '#9c5c46', '#bb7355', '#80584a', '#716c6a', '#8b8681', '#a0705a']);

export const COLORS = {
  // Putz
  plasterCE: WALLS,
  plasterWhite: lin(['#f1eee6', '#e9e6de', '#f4f1ea', '#e4e1d8', '#ece7dc']),
  plasterMed: lin(['#f2e6c9', '#e8c98f', '#e3b27f', '#dba283', '#f0d9c4', '#f5f0e6', '#e9d7a5', '#d29a7a', '#f3ead8', '#e6c9a8']),
  plasterBright: lin(['#f0d24f', '#e58f4a', '#5fa8c9', '#e7e2d3', '#d9564a', '#74b58a', '#e8b7c8', '#f2ead6', '#3f7fae', '#f1c27d']),
  plasterSand: lin(['#e6d7b8', '#dccaa3', '#efe4cc', '#d2bd96', '#f2ecdc', '#c9b48f']),
  plasterGrey: lin(['#cfcdc6', '#bdbab2', '#d9d6cd', '#aeaca6', '#c6beb0']),
  // Ziegel (brick-red: Mittel #bc936f, brick-dark: #8d6b5c)
  brickRed: lin(['#bc936f', '#b0795a', '#a8684c', '#c49d78', '#9b6149']),
  brickDark: lin(['#8d6b5c', '#7c5246', '#93604c', '#6e5249', '#84564a']),
  brickYellow: lin(['#c9ab7a', '#bfa06f', '#d2b98c', '#b39266']),
  // Naturstein (stone-ashlar: #8d8d86)
  stoneGrey: lin(['#8d8d86', '#9a9a92', '#807f78', '#a4a39a']),
  stoneSand: lin(['#b5a98d', '#c4b698', '#a89b80', '#cbbfa3', '#9d9482']),
  stoneCream: lin(['#d6cab0', '#dccfae', '#cdbf9f', '#e3d8bf']),
  // Beton (concrete: #b8b8b8, concrete-board: #948e8b)
  concrete: lin(['#b8b8b8', '#a5a39d', '#c4c2bc', '#8f8f8c', '#adaaa2']),
  concretePanel: lin(['#b3b0a8', '#c2bfb6', '#a39f97', '#cfc9bb', '#9c9a96', '#b9ad9c']),
  // Holz (wood-siding: #4c3e32 – hell gestrichen wirkt wie Deckfarbe; wood-boards: #828083)
  woodNatural: lin(['#4c3e32', '#5b4636', '#6b5544', '#3f342b', '#7a6552']),
  woodGrey: lin(['#828083', '#77736f', '#8c8780', '#6b6661']),
  paintNordic: lin(['#8b2f24', '#d9b254', '#f1efe8', '#c9ccc9', '#6f8696', '#7d2a22', '#5d7257', '#e8dfc8', '#3a302a']),
  paintNA: lin(['#f0efea', '#d8ccb3', '#9ea3a3', '#7d93a8', '#e0cf8f', '#9aa58c', '#eae6dc', '#7a6552', '#c7c2b4', '#5d6b78']),
  // Blech (metal-corrugated: #8d8e91)
  sheet: lin(['#8d8e91', '#b9bcbf', '#d8d9d6', '#5f7890', '#6a7f6e', '#7a4b3f', '#a4a7a8']),
  sheetRusty: lin(['#8d8e91', '#9a7a62', '#7d6a5b', '#a9aaa8', '#6f8191', '#8a5a44']),
  // Fliesen (tiles-white: #d1d1d1)
  tiles: lin(['#e6e6e0', '#d8cdb8', '#b59b80', '#a9aaa6', '#b9c6cc', '#cfc4ae', '#8f7f6f']),
  // Glas (glass-curtain: #485656)
  glass: lin(['#4d6470', '#3e5360', '#5c6f70', '#35424d', '#5e5648', '#485656', '#566b7c']),
  // Dächer
  tileCE: lin(['#a5533a', '#8f4a36', '#b06045', '#7d4a3a', '#99573f', '#6e4335', '#a6614a', '#874e3b']),
  tileOrange: lin(['#b5573a', '#c0653f', '#a84e36', '#3f4144', '#b96a48']),
  tileMed: lin(['#c47a52', '#cf8a5f', '#b96f4c', '#d49a6e', '#c98360', '#b4694a']),
  tileGrey: lin(['#6d7075', '#4c4f54', '#7b7e82', '#3f5a78', '#5b5e63']),
  tileBrown: lin(['#7a5545', '#8a5a44', '#6a4a3e', '#5a5d60', '#96604a']),
  slate: lin(['#363936', '#3f434a', '#2f3336', '#4a4d52', '#41403e']),
  gravel: lin(['#85847f', '#9a9890', '#74736f', '#8f8b82', '#a19f99']),
  bitumen: lin(['#727270', '#5a5a58', '#6e6c68', '#4b4b4c', '#84827c']),
  membrane: lin(['#cfcfca', '#bdbdb8', '#727270', '#5a5a58', '#dad9d2', '#8a8984']),
  shingle: lin(['#4a4743', '#5f574c', '#6b6560', '#3b3d40', '#7a6a58', '#55504a']),
  concreteRoof: lin(['#a9a6a0', '#b8b4aa', '#95928c', '#c2bcae', '#8d8a85']),
  zinc: lin(['#97999c', '#7f858a', '#a6aaad', '#6f757a', '#b5b8ba']),
  metalRoof: lin(['#97999c', '#4a5055', '#7d3b30', '#4f6a85', '#6a7f6e', '#b5b8ba', '#3b3f44']),
  metalRusty: lin(['#97999c', '#a9aaa8', '#9a7a62', '#8a5a44', '#b5b8ba', '#7d6a5b', '#6f8191']),
  copper: lin(['#6fa08b', '#7fae98', '#5d8f7c']),
};

export const TREES = {
  broadleaf: lin(['#6f9d55', '#7fab5d', '#5f8f50', '#8cb466', '#74a05a']),
  conifer: lin(['#3f6f4f', '#4a7a55', '#356348', '#44735a']),
  autumn: lin(['#c98b3a', '#b5652e', '#d1a544', '#8f9a45', '#c2733a']),
  winter: lin(['#8c8271', '#7f7768', '#958b78']),
  trunk: hexToLinear('#6b5a48'),
};

/** Jahreszeit aus Monat und Hemisphäre: 0 Winter, 1 Frühling, 2 Sommer, 3 Herbst. */
export function seasonAt(lat, date = new Date()) {
  if (Math.abs(lat) < 23.5) return 2; // Tropen: immergrün
  let m = date.getUTCMonth();
  if (lat < 0) m = (m + 6) % 12;
  return m <= 1 || m === 11 ? 0 : m <= 4 ? 1 : m <= 8 ? 2 : 3;
}

export function parseCssColor(str) {
  if (typeof str !== 'string') return null;
  const m = str.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  return hexToLinear('#' + h);
}
