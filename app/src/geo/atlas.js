// Der eingebaute Atlas: Orte, die ohne Suche und ohne Netz erreichbar sind.
// Er dient der Offline-Suche, den Stimmungs-Reisen ("Wo geht gerade die Sonne
// auf?") und den Lichtern auf dem Globus. Koordinaten zeigen auf einen guten
// Ankunftspunkt, nicht auf den geometrischen Mittelpunkt.
//
// Format: [id, Name (de), Name (en), Land (de), Breite, Länge, Art, Größe 1–3]
// Art: 'c' = Stadt, 'n' = Natur/Landschaft, 'm' = Monument/Ort

import { sunAltitudeDeg } from './astro.js';
import { haversine } from '../core/math.js';

const RAW = [
  ['zurich', 'Zürich', 'Zurich', 'Schweiz', 47.3703, 8.5446, 'c', 2],
  ['berlin', 'Berlin', 'Berlin', 'Deutschland', 52.5163, 13.3777, 'c', 3],
  ['hamburg', 'Hamburg', 'Hamburg', 'Deutschland', 53.5437, 9.9886, 'c', 2],
  ['muenchen', 'München', 'Munich', 'Deutschland', 48.1374, 11.5755, 'c', 2],
  ['koeln', 'Köln', 'Cologne', 'Deutschland', 50.9413, 6.9583, 'c', 2],
  ['dresden', 'Dresden', 'Dresden', 'Deutschland', 51.0519, 13.7416, 'c', 1],
  ['neuschwanstein', 'Neuschwanstein', 'Neuschwanstein', 'Deutschland', 47.5576, 10.7498, 'm', 1],
  ['zugspitze', 'Zugspitze', 'Zugspitze', 'Deutschland', 47.4211, 10.9853, 'n', 1],
  ['koenigssee', 'Königssee', 'Königssee', 'Deutschland', 47.5917, 12.9869, 'n', 1],
  ['wien', 'Wien', 'Vienna', 'Österreich', 48.2085, 16.3731, 'c', 2],
  ['salzburg', 'Salzburg', 'Salzburg', 'Österreich', 47.7981, 13.0465, 'c', 1],
  ['zermatt', 'Zermatt am Matterhorn', 'Zermatt, Matterhorn', 'Schweiz', 46.0207, 7.7491, 'n', 1],
  ['grindelwald', 'Grindelwald am Eiger', 'Grindelwald, Eiger', 'Schweiz', 46.6242, 8.0414, 'n', 1],
  ['chamonix', 'Chamonix am Mont Blanc', 'Chamonix, Mont Blanc', 'Frankreich', 45.9237, 6.8694, 'n', 1],
  ['dreizinnen', 'Drei Zinnen', 'Tre Cime di Lavaredo', 'Italien', 46.6187, 12.3027, 'n', 1],
  ['paris', 'Paris', 'Paris', 'Frankreich', 48.8530, 2.3499, 'c', 3],
  ['montsaintmichel', 'Mont-Saint-Michel', 'Mont-Saint-Michel', 'Frankreich', 48.6361, -1.5115, 'm', 1],
  ['london', 'London', 'London', 'Vereinigtes Königreich', 51.5007, -0.1220, 'c', 3],
  ['edinburgh', 'Edinburgh', 'Edinburgh', 'Schottland', 55.9486, -3.1999, 'c', 1],
  ['skye', 'Isle of Skye', 'Isle of Skye', 'Schottland', 57.5074, -6.1750, 'n', 1],
  ['moher', 'Cliffs of Moher', 'Cliffs of Moher', 'Irland', 52.9715, -9.4309, 'n', 1],
  ['amsterdam', 'Amsterdam', 'Amsterdam', 'Niederlande', 52.3731, 4.8922, 'c', 2],
  ['bruegge', 'Brügge', 'Bruges', 'Belgien', 51.2085, 3.2247, 'c', 1],
  ['kopenhagen', 'Kopenhagen', 'Copenhagen', 'Dänemark', 55.6797, 12.5908, 'c', 2],
  ['stockholm', 'Stockholm', 'Stockholm', 'Schweden', 59.3251, 18.0711, 'c', 2],
  ['helsinki', 'Helsinki', 'Helsinki', 'Finnland', 60.1695, 24.9522, 'c', 1],
  ['bergen', 'Bergen', 'Bergen', 'Norwegen', 60.3975, 5.3245, 'c', 1],
  ['geiranger', 'Geirangerfjord', 'Geirangerfjord', 'Norwegen', 62.1008, 7.2059, 'n', 1],
  ['lofoten', 'Reine, Lofoten', 'Reine, Lofoten', 'Norwegen', 67.9324, 13.0887, 'n', 1],
  ['nordkap', 'Nordkap', 'North Cape', 'Norwegen', 71.1695, 25.7832, 'n', 1],
  ['longyearbyen', 'Longyearbyen, Spitzbergen', 'Longyearbyen, Svalbard', 'Norwegen', 78.2232, 15.6267, 'n', 1],
  ['reykjavik', 'Reykjavík', 'Reykjavík', 'Island', 64.1417, -21.9266, 'c', 1],
  ['skogafoss', 'Skógafoss', 'Skógafoss', 'Island', 63.5321, -19.5114, 'n', 1],
  ['ilulissat', 'Ilulissat', 'Ilulissat', 'Grönland', 69.2198, -51.0986, 'n', 1],
  ['prag', 'Prag', 'Prague', 'Tschechien', 50.0865, 14.4114, 'c', 2],
  ['budapest', 'Budapest', 'Budapest', 'Ungarn', 47.5071, 19.0457, 'c', 2],
  ['venedig', 'Venedig', 'Venice', 'Italien', 45.4341, 12.3388, 'c', 1],
  ['florenz', 'Florenz', 'Florence', 'Italien', 43.7731, 11.2560, 'c', 1],
  ['rom', 'Rom', 'Rome', 'Italien', 41.8902, 12.4922, 'c', 3],
  ['neapel', 'Neapel', 'Naples', 'Italien', 40.8359, 14.2488, 'c', 2],
  ['vernazza', 'Vernazza, Cinque Terre', 'Vernazza, Cinque Terre', 'Italien', 44.1349, 9.6850, 'n', 1],
  ['positano', 'Positano', 'Positano', 'Italien', 40.6281, 14.4850, 'n', 1],
  ['barcelona', 'Barcelona', 'Barcelona', 'Spanien', 41.4036, 2.1744, 'c', 2],
  ['madrid', 'Madrid', 'Madrid', 'Spanien', 40.4155, -3.7074, 'c', 3],
  ['sevilla', 'Sevilla', 'Seville', 'Spanien', 37.3858, -5.9931, 'c', 1],
  ['lissabon', 'Lissabon', 'Lisbon', 'Portugal', 38.7075, -9.1364, 'c', 2],
  ['porto', 'Porto', 'Porto', 'Portugal', 41.1406, -8.6110, 'c', 1],
  ['athen', 'Athen', 'Athens', 'Griechenland', 37.9715, 23.7257, 'c', 2],
  ['santorin', 'Oia, Santorin', 'Oia, Santorini', 'Griechenland', 36.4618, 25.3753, 'n', 1],
  ['meteora', 'Meteora', 'Meteora', 'Griechenland', 39.7217, 21.6306, 'n', 1],
  ['dubrovnik', 'Dubrovnik', 'Dubrovnik', 'Kroatien', 42.6410, 18.1105, 'c', 1],
  ['plitvice', 'Plitvicer Seen', 'Plitvice Lakes', 'Kroatien', 44.8654, 15.5820, 'n', 1],
  ['istanbul', 'Istanbul', 'Istanbul', 'Türkei', 41.0086, 28.9802, 'c', 3],
  ['goereme', 'Göreme, Kappadokien', 'Göreme, Cappadocia', 'Türkei', 38.6431, 34.8289, 'n', 1],
  ['marrakesch', 'Marrakesch', 'Marrakesh', 'Marokko', 31.6258, -7.9892, 'c', 1],
  ['merzouga', 'Erg Chebbi, Sahara', 'Erg Chebbi, Sahara', 'Marokko', 31.0994, -4.0127, 'n', 1],
  ['gizeh', 'Pyramiden von Gizeh', 'Pyramids of Giza', 'Ägypten', 29.9792, 31.1342, 'm', 3],
  ['kapstadt', 'Kapstadt', 'Cape Town', 'Südafrika', -33.9249, 18.4241, 'c', 2],
  ['nairobi', 'Nairobi', 'Nairobi', 'Kenia', -1.2864, 36.8172, 'c', 2],
  ['sansibar', 'Stone Town, Sansibar', 'Stone Town, Zanzibar', 'Tansania', -6.1622, 39.1921, 'c', 1],
  ['kilimandscharo', 'Kilimandscharo', 'Kilimanjaro', 'Tansania', -3.0674, 37.3556, 'n', 1],
  ['victoriafaelle', 'Victoriafälle', 'Victoria Falls', 'Simbabwe / Sambia', -17.9243, 25.8572, 'n', 1],
  ['sossusvlei', 'Sossusvlei', 'Sossusvlei', 'Namibia', -24.7275, 15.3421, 'n', 1],
  ['dubai', 'Dubai', 'Dubai', 'Vereinigte Arabische Emirate', 25.1972, 55.2744, 'c', 2],
  ['petra', 'Petra', 'Petra', 'Jordanien', 30.3285, 35.4444, 'm', 1],
  ['wadirum', 'Wadi Rum', 'Wadi Rum', 'Jordanien', 29.5764, 35.4195, 'n', 1],
  ['isfahan', 'Isfahan', 'Isfahan', 'Iran', 32.6575, 51.6776, 'c', 2],
  ['samarkand', 'Samarkand', 'Samarkand', 'Usbekistan', 39.6547, 66.9758, 'c', 1],
  ['mumbai', 'Mumbai', 'Mumbai', 'Indien', 18.9220, 72.8347, 'c', 3],
  ['delhi', 'Delhi', 'Delhi', 'Indien', 28.6129, 77.2295, 'c', 3],
  ['agra', 'Taj Mahal, Agra', 'Taj Mahal, Agra', 'Indien', 27.1751, 78.0421, 'm', 1],
  ['varanasi', 'Varanasi', 'Varanasi', 'Indien', 25.3076, 83.0105, 'c', 1],
  ['kathmandu', 'Kathmandu', 'Kathmandu', 'Nepal', 27.7215, 85.3620, 'c', 1],
  ['everest', 'Mount Everest', 'Mount Everest', 'Nepal / China', 27.9881, 86.9250, 'n', 1],
  ['bangkok', 'Bangkok', 'Bangkok', 'Thailand', 13.7437, 100.4889, 'c', 3],
  ['angkor', 'Angkor Wat', 'Angkor Wat', 'Kambodscha', 13.4125, 103.8670, 'm', 1],
  ['singapur', 'Singapur', 'Singapore', 'Singapur', 1.2834, 103.8607, 'c', 2],
  ['hanoi', 'Hanoi', 'Hanoi', 'Vietnam', 21.0287, 105.8524, 'c', 2],
  ['halong', 'Halong-Bucht', 'Ha Long Bay', 'Vietnam', 20.9101, 107.1839, 'n', 1],
  ['ubud', 'Ubud, Bali', 'Ubud, Bali', 'Indonesien', -8.5069, 115.2625, 'n', 1],
  ['hongkong', 'Hongkong', 'Hong Kong', 'China', 22.2855, 114.1577, 'c', 3],
  ['shanghai', 'Shanghai', 'Shanghai', 'China', 31.2400, 121.4900, 'c', 3],
  ['peking', 'Peking', 'Beijing', 'China', 39.9163, 116.3972, 'c', 3],
  ['mutianyu', 'Große Mauer bei Mutianyu', 'Great Wall at Mutianyu', 'China', 40.4319, 116.5704, 'm', 1],
  ['seoul', 'Seoul', 'Seoul', 'Südkorea', 37.5796, 126.9770, 'c', 3],
  ['tokio', 'Tokio', 'Tokyo', 'Japan', 35.6595, 139.7005, 'c', 3],
  ['kyoto', 'Kyoto', 'Kyoto', 'Japan', 34.9949, 135.7850, 'c', 1],
  ['fuji', 'Fuji', 'Mount Fuji', 'Japan', 35.3606, 138.7274, 'n', 1],
  ['sydney', 'Sydney', 'Sydney', 'Australien', -33.8568, 151.2153, 'c', 3],
  ['melbourne', 'Melbourne', 'Melbourne', 'Australien', -37.8183, 144.9671, 'c', 2],
  ['uluru', 'Uluru', 'Uluru', 'Australien', -25.3444, 131.0369, 'n', 1],
  ['queenstown', 'Queenstown', 'Queenstown', 'Neuseeland', -45.0312, 168.6626, 'n', 1],
  ['milford', 'Milford Sound', 'Milford Sound', 'Neuseeland', -44.6414, 167.8974, 'n', 1],
  ['aoraki', 'Aoraki / Mount Cook', 'Aoraki / Mount Cook', 'Neuseeland', -43.7340, 170.0966, 'n', 1],
  ['borabora', 'Bora Bora', 'Bora Bora', 'Französisch-Polynesien', -16.5004, -151.7415, 'n', 1],
  ['honolulu', 'Honolulu', 'Honolulu', 'USA', 21.2767, -157.8270, 'c', 1],
  ['kilauea', 'Kīlauea', 'Kīlauea', 'USA', 19.4069, -155.2834, 'n', 1],
  ['denali', 'Denali', 'Denali', 'USA', 63.0692, -151.0070, 'n', 1],
  ['vancouver', 'Vancouver', 'Vancouver', 'Kanada', 49.2888, -123.1113, 'c', 2],
  ['lakelouise', 'Lake Louise', 'Lake Louise', 'Kanada', 51.4167, -116.2167, 'n', 1],
  ['seattle', 'Seattle', 'Seattle', 'USA', 47.6205, -122.3493, 'c', 2],
  ['sanfrancisco', 'San Francisco', 'San Francisco', 'USA', 37.8024, -122.4058, 'c', 2],
  ['goldengate', 'Golden Gate', 'Golden Gate', 'USA', 37.8199, -122.4783, 'm', 1],
  ['yosemite', 'Yosemite Valley', 'Yosemite Valley', 'USA', 37.7456, -119.5936, 'n', 1],
  ['losangeles', 'Los Angeles', 'Los Angeles', 'USA', 34.1184, -118.3004, 'c', 3],
  ['grandcanyon', 'Grand Canyon', 'Grand Canyon', 'USA', 36.0617, -112.1077, 'n', 1],
  ['horseshoe', 'Horseshoe Bend', 'Horseshoe Bend', 'USA', 36.8791, -111.5104, 'n', 1],
  ['monumentvalley', 'Monument Valley', 'Monument Valley', 'USA', 36.9980, -110.0985, 'n', 1],
  ['yellowstone', 'Old Faithful, Yellowstone', 'Old Faithful, Yellowstone', 'USA', 44.4605, -110.8281, 'n', 1],
  ['chicago', 'Chicago', 'Chicago', 'USA', 41.8826, -87.6226, 'c', 3],
  ['neworleans', 'New Orleans', 'New Orleans', 'USA', 29.9584, -90.0644, 'c', 1],
  ['newyork', 'New York', 'New York', 'USA', 40.7061, -73.9969, 'c', 3],
  ['washington', 'Washington', 'Washington, D.C.', 'USA', 38.8893, -77.0502, 'c', 2],
  ['niagara', 'Niagarafälle', 'Niagara Falls', 'Kanada / USA', 43.0799, -79.0747, 'n', 1],
  ['montreal', 'Montréal', 'Montreal', 'Kanada', 45.5075, -73.5540, 'c', 2],
  ['quebec', 'Québec', 'Quebec City', 'Kanada', 46.8119, -71.2050, 'c', 1],
  ['havanna', 'Havanna', 'Havana', 'Kuba', 23.1352, -82.3597, 'c', 2],
  ['mexiko', 'Mexiko-Stadt', 'Mexico City', 'Mexiko', 19.4326, -99.1332, 'c', 3],
  ['chichenitza', 'Chichén Itzá', 'Chichén Itzá', 'Mexiko', 20.6843, -88.5678, 'm', 1],
  ['cartagena', 'Cartagena', 'Cartagena', 'Kolumbien', 10.4236, -75.5513, 'c', 1],
  ['galapagos', 'Puerto Ayora, Galápagos', 'Puerto Ayora, Galápagos', 'Ecuador', -0.7433, -90.3150, 'n', 1],
  ['machupicchu', 'Machu Picchu', 'Machu Picchu', 'Peru', -13.1631, -72.5450, 'm', 1],
  ['cusco', 'Cusco', 'Cusco', 'Peru', -13.5167, -71.9787, 'c', 1],
  ['lapaz', 'La Paz', 'La Paz', 'Bolivien', -16.4955, -68.1336, 'c', 2],
  ['uyuni', 'Salar de Uyuni', 'Salar de Uyuni', 'Bolivien', -20.1338, -67.4891, 'n', 1],
  ['atacama', 'San Pedro de Atacama', 'San Pedro de Atacama', 'Chile', -22.9087, -68.1997, 'n', 1],
  ['rio', 'Rio de Janeiro', 'Rio de Janeiro', 'Brasilien', -22.9492, -43.1545, 'c', 3],
  ['iguazu', 'Iguazú-Wasserfälle', 'Iguazú Falls', 'Argentinien / Brasilien', -25.6953, -54.4367, 'n', 1],
  ['buenosaires', 'Buenos Aires', 'Buenos Aires', 'Argentinien', -34.6037, -58.3816, 'c', 3],
  ['chalten', 'El Chaltén am Fitz Roy', 'El Chaltén, Fitz Roy', 'Argentinien', -49.3315, -72.8863, 'n', 1],
  ['torresdelpaine', 'Torres del Paine', 'Torres del Paine', 'Chile', -50.9423, -73.4068, 'n', 1],
  ['ushuaia', 'Ushuaia', 'Ushuaia', 'Argentinien', -54.8019, -68.3030, 'c', 1],
  ['hangaroa', 'Hanga Roa, Osterinsel', 'Hanga Roa, Easter Island', 'Chile', -27.1500, -109.4333, 'n', 1],
];

export const ATLAS = RAW.map(([id, de, en, land, lat, lon, kind, size]) => ({ id, de, en, land, lat, lon, kind, size }));

export const placeName = (p, lang = 'de') => (lang === 'de' ? p.de : p.en) || p.de;

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');

/** Offline-Suche im Atlas. */
export function searchAtlas(query, limit = 6) {
  const q = norm(query.trim());
  if (!q) return [];
  const scored = [];
  for (const p of ATLAS) {
    const hay = [norm(p.de), norm(p.en), norm(p.land)];
    let score = 0;
    if (hay[0].startsWith(q) || hay[1].startsWith(q)) score = 3;
    else if (hay[0].includes(q) || hay[1].includes(q)) score = 2;
    else if (hay[2].includes(q)) score = 1;
    if (score) scored.push([score + p.size * 0.1, p]);
  }
  return scored.sort((a, b) => b[0] - a[0]).slice(0, limit).map((s) => s[1]);
}

/** Nächster Atlas-Ort zu einer Koordinate (für Benennung und Tagebuch). */
export function nearestAtlasPlace(lat, lon, maxMeters = 40000) {
  let best = null, bestD = maxMeters;
  for (const p of ATLAS) {
    const d = haversine(lat, lon, p.lat, p.lon);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best ? { place: best, distance: bestD } : null;
}

// Stimmungen: Orte nach dem aktuellen Stand der Sonne dort.
export const MOODS = {
  sunrise: { test: (alt, rising) => rising && alt > -5 && alt < 7, ideal: 1 },
  golden: { test: (alt) => alt > 0.5 && alt < 9, ideal: 4 },
  blue: { test: (alt) => alt > -8 && alt < -1.5, ideal: -4.5 },
  night: { test: (alt) => alt < -14, ideal: -40 },
  noon: { test: (alt) => alt > 45, ideal: 70 },
};

/** Wählt einen Ort, an dem gerade die gewünschte Stimmung herrscht. */
export function pickByMood(mood, ms = Date.now(), exclude = null, random = Math.random) {
  if (mood === 'random') {
    const pool = ATLAS.filter((p) => p.id !== exclude);
    return pool[Math.floor(random() * pool.length)];
  }
  const m = MOODS[mood];
  const hits = [], all = [];
  for (const p of ATLAS) {
    if (p.id === exclude) continue;
    const alt = sunAltitudeDeg(ms, p.lat, p.lon);
    const rising = sunAltitudeDeg(ms + 600000, p.lat, p.lon) > alt;
    all.push([Math.abs(alt - m.ideal) + (mood === 'sunrise' && !rising ? 30 : 0), p]);
    if (m.test(alt, rising)) hits.push(p);
  }
  if (hits.length) return hits[Math.floor(random() * hits.length)];
  all.sort((a, b) => a[0] - b[0]);
  return all[0][1]; // niemand trifft exakt – der Ort, der am nächsten dran ist
}
