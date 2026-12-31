// Worin eine Welt stecken kann. Ein Wal ist innen kein Raumschiff und ein Buch keine Höhle: Jedes Ding gehört zu einer Art Gefäß, und die sagt, wie seine Hülle von innen
// aussieht, was man durch die Fenster sieht, ob es Räume gibt, wie Herz, Schlüssel und Lebensquell dort heißen und wer dort arbeitet.
//
// Reine Angaben, ohne three.js: Der Entwurf (plan.js), der Bau (bau.js) und die Geschichten (auftrag.js) lesen dieselbe Zeile.

import { REZEPTE } from '../schoepfung/wissen.js';

const M = (s) => new Set(s.split(' '));
const NACH = [
  ['schiff', M('raumschiff ufo rakete raumstation raumfaehre raumkapsel rover')],
  ['wasser', M('schiff boot uboot piratenschiff segelschiff segelboot kreuzfahrtschiff floss schlauchboot ruderboot kanu gondel arche')],
  ['luft', M('ballon zeppelin luftschiff flugzeug hubschrauber drachen teppich doppeldecker')],
  ['wagen', M('zug bus auto lkw kutsche wohnwagen dampflok traktor feuerwehr polizeiauto krankenwagen taxi strassenbahn rennauto lore')],
  ['schnecke', M('muschel schneckenhaus schnecke')],
  ['baum', M('baum weltenbaum tanne pilz leuchtpilz blume kaktus palme kuerbis busch rose sonnenblume apfelbaum orangenbaum bonsai baumstumpf eichel nuss')],
  ['glas', M('glaskugel schneekugel kristallkugel flasche vase aquarium gluehbirne lampe spiegel laterne murmel seifenblase brille fenster diamant kristall glas')],
  ['buch', M('buch buch2 brief bild gemaelde karte zeitung foto poster notizbuch tagebuch schriftrolle comic heft')],
  ['werk', M('uhr uhr2 standuhr taschenuhr kuckucksuhr maschine roboter radio fernseher computer spieluhr klavier orgel plattenspieler kamera telefon handy laptop zahnrad glocke')],
  ['stein', M('fels berg vulkan hoehle insel mond stern planet erde sonne asteroid komet meteor eisberg wolke')],
  ['speise', M('torte kuchen kaese apfel donut eistuete lebkuchenhaus pizza burger melone brot ei schokolade keks muffin')],
  ['haus', M('haus zelt iglu hexenhaus baumhaus schule museum theater hotel gasthaus scheune hochhaus observatorium gewaechshaus zirkuszelt fabrik bahnhof schloss maerchenschloss leuchtturm telefonzelle hundehuette truhe kiste schrank koffer hut tuer')],
];
/** Zu welcher Art Gefäß ein Gedanke gehört */
export function gefaessVon(d) { if (!d) return 'ding'; if (/^(?:glas|kristall|bleiglas|milchglas)$/.test(d.st || '') && !REZEPTE[d.r]?.lebt && !d.b) return 'glas'; for (const [k, S] of NACH) if (S.has(d.r)) return k; const R = REZEPTE[d.r]; if (R?.lebt || d.p?.lebt) return 'leib'; if (d.b || R?.bau) return ['pyramide', 'brunnen'].includes(d.b) ? 'stein' : 'haus'; return 'ding'; }

/**
 * form: tonne (lang) oder kuppel (rund) · m: halbe Breite, halbe Länge, Höhe [m] · wand, rippe: Stoffe · fenster: was man draußen sieht (ausblick.js) · raeume: hat ein Deck
 * herz, zelle, quelle, hebel, tafel: wie die Dinge der Geschichten hier heißen [de im vierten Fall, en, de im ersten Fall, Geschlecht]
 */
export const GEFAESS = {
  schiff: { form: 'tonne', m: [42, 96, 33], wand: null, rippe: 'stahl:#6f757b', fenster: 'all', raeume: 1, chef: ['pilot', 'Kapitän', 'Captain'], herz: ['den Antrieb', 'the engine', 'der Antrieb'], zelle: ['Energiezelle', 'Energiezellen', 'energy cells', '#7fe6ff'], quelle: ['die Wasserpumpe', 'the water pump'], hebel: ['Ventil', 'Ventile', 'valves'], hier: ['an Bord', 'on board'], ding: ['Schiff', 'ship'] },
  wasser: { form: 'tonne', m: [32, 78, 25], wand: 'nieten:#5a6a70', rippe: 'eisen', fenster: 'meer', raeume: 1, chef: ['pirat', 'Käpt’n', 'Skipper'], herz: ['die Maschine', 'the engine', 'die Maschine'], zelle: ['Leuchtperle', 'Leuchtperlen', 'glowing pearls', '#9dffe0'], quelle: ['die Lenzpumpe', 'the bilge pump'], hebel: ['Ventil', 'Ventile', 'valves'], hier: ['an Bord', 'on board'], ding: ['Schiff', 'ship'] },
  luft: { form: 'tonne', m: [30, 72, 27], wand: 'putz:#cdbb94', rippe: 'holz:#7a5a38', fenster: 'wolken', raeume: 1, chef: ['pilot', 'Kapitän', 'Captain'], herz: ['den Brenner', 'the burner', 'der Brenner'], zelle: ['Funkenglas', 'Funkengläser', 'jars of sparks', '#ffb45a'], quelle: ['den Regenfänger', 'the rain catcher'], hebel: ['Hebel', 'Hebel', 'levers'], hier: ['an Bord', 'on board'], ding: ['Luftschiff', 'airship'] },
  wagen: { form: 'tonne', m: [26, 70, 21], wand: 'gebuerstet:#8f979d', rippe: 'nieten:#6d7379', fenster: 'land', raeume: 1, chef: ['bauarbeiter', 'Fahrer', 'Driver'], herz: ['den Motor', 'the motor', 'der Motor'], zelle: ['Zündfunke', 'Zündfunken', 'ignition sparks', '#ffb45a'], quelle: ['die Pumpe', 'the pump'], hebel: ['Hebel', 'Hebel', 'levers'], hier: ['im Wagen', 'in here'], ding: ['Wagen', 'vehicle'] },
  leib: { form: 'tonne', m: [36, 80, 29], wand: 'haut:#8a4a42', rippe: 'knochen', fenster: 'glimmen', raeume: 0, chef: ['moench', 'Lotse', 'Guide'], herz: ['das große Herz', 'the great heart', 'das große Herz'], zelle: ['Lichtperle', 'Lichtperlen', 'pearls of light', '#ffb0a0'], quelle: ['den Quell', 'the spring'], hebel: ['Nervenknoten', 'Nervenknoten', 'nerve knots'], hier: ['hier drinnen', 'in here'], ding: ['Tier', 'creature'] },
  schnecke: { form: 'kuppel', m: [46, 46, 36], wand: 'marmor:#ecd3c0', rippe: 'marmor:#f6e8dc', windung: 1, fenster: 'glimmen', raeume: 0, chef: ['elf', 'Hüterin', 'Keeper'], herz: ['die Perle in der Mitte', 'the pearl in the middle', 'die Perle'], zelle: ['Perlmuttsplitter', 'Perlmuttsplitter', 'mother-of-pearl shards', '#ffd8f0'], quelle: ['den Quell', 'the spring'], hebel: ['Klangmuschel', 'Klangmuscheln', 'sounding shells'], hier: ['in der Windung', 'in the whorl'], ding: ['Schneckenhaus', 'shell'] },
  baum: { form: 'kuppel', m: [44, 44, 56], wand: 'holz:#8a6038', rippe: 'eichenrinde', maser: 1, fenster: 'laub', raeume: 0, chef: ['elf', 'Baumhüterin', 'Tree keeper'], herz: ['das Kernholz', 'the heartwood', 'das Kernholz'], zelle: ['Harztropfen', 'Harztropfen', 'drops of resin', '#ffc24a'], quelle: ['die Wurzelquelle', 'the root spring'], hebel: ['Astloch', 'Astlöcher', 'knotholes'], hier: ['im Stamm', 'in the trunk'], ding: ['Baum', 'tree'] },
  glas: { form: 'kuppel', m: [58, 58, 48], glas: 1, wand: null, rippe: null, fenster: 'riesen', raeume: 0, chef: ['oma', 'Älteste', 'Elder'], herz: ['das Licht im Sockel', 'the light in the base', 'das Licht'], zelle: ['Lichtsplitter', 'Lichtsplitter', 'splinters of light', '#e8f4ff'], quelle: ['den Dorfbrunnen', 'the village well'], hebel: ['Glöckchen', 'Glöckchen', 'little bells'], hier: ['unter dem Glas', 'under the glass'], ding: ['Glas', 'glass'] },
  buch: { form: 'kuppel', m: [54, 60, 36], wand: 'papier:#e9dcbc', rippe: null, zeilen: 1, fenster: 'licht', raeume: 0, chef: ['lehrer', 'Erzähler', 'Narrator'], herz: ['den letzten Satz', 'the last sentence', 'der letzte Satz'], zelle: ['verlorener Buchstabe', 'verlorene Buchstaben', 'lost letters', '#3a5aa8'], quelle: ['das Tintenfass', 'the inkwell'], hebel: ['Siegel', 'Siegel', 'seals'], hier: ['zwischen den Seiten', 'between the pages'], ding: ['Buch', 'book'] },
  werk: { form: 'kuppel', m: [46, 46, 38], wand: 'messing:#a8803c', rippe: 'eisen', raeder: 1, fenster: 'licht', raeume: 0, chef: ['opa', 'Uhrmacher', 'Clockmaker'], herz: ['das Hauptwerk', 'the mainspring', 'das Hauptwerk'], zelle: ['Zahnrad', 'Zahnräder', 'cogwheels', '#ffd070'], quelle: ['die Ölpumpe', 'the oil pump'], hebel: ['Hebel', 'Hebel', 'levers'], hier: ['im Räderwerk', 'among the gears'], ding: ['Werk', 'clockwork'] },
  stein: { form: 'kuppel', m: [52, 60, 32], wand: 'fels:#8a7a68', rippe: null, zapfen: 1, fenster: 'licht', raeume: 0, chef: ['zwerg', 'Steiger', 'Foreman'], herz: ['das Glutherz', 'the ember heart', 'das Glutherz'], zelle: ['Glutkristall', 'Glutkristalle', 'ember crystals', '#ff8a4a'], quelle: ['die Tropfquelle', 'the dripping spring'], hebel: ['Rune', 'Runen', 'runes'], hier: ['im Berg', 'in the mountain'], ding: ['Berg', 'mountain'] },
  speise: { form: 'kuppel', m: [46, 46, 32], wand: 'lebkuchen', rippe: 'zucker:#f6e6ee', fenster: 'licht', raeume: 0, chef: ['koch', 'Zuckerbäcker', 'Confectioner'], herz: ['den Ofen', 'the oven', 'der Ofen'], zelle: ['Zuckerperle', 'Zuckerperlen', 'sugar pearls', '#ff9ad0'], quelle: ['den Sirupbrunnen', 'the syrup fountain'], hebel: ['Kurbel', 'Kurbeln', 'cranks'], hier: ['hier drinnen', 'in here'], ding: ['Backwerk', 'pastry'] },
  haus: { form: 'tonne', m: [36, 62, 28], wand: 'putz:#d9cba8', rippe: 'holz:#5c4228', balken: 1, fenster: 'land', raeume: 1, chef: ['kellner', 'Hausmeister', 'Caretaker'], herz: ['den Kamin', 'the hearth', 'der Kamin'], zelle: ['Glutstein', 'Glutsteine', 'glowing stones', '#ffb45a'], quelle: ['den Hausbrunnen', 'the house well'], hebel: ['Schalter', 'Schalter', 'switches'], hier: ['im Haus', 'in the house'], ding: ['Haus', 'house'] },
  ding: { form: 'kuppel', m: [48, 48, 35], wand: null, rippe: 'metall', fenster: 'licht', raeume: 0, chef: ['zauberer', 'Hüter', 'Keeper'], herz: ['den Kern', 'the core', 'der Kern'], zelle: ['Lichtkern', 'Lichtkerne', 'cores of light', '#9dc8ff'], quelle: ['die Quelle', 'the spring'], hebel: ['Siegel', 'Siegel', 'seals'], hier: ['hier drinnen', 'in here'], ding: ['Ding', 'thing'] },
};

/** Woraus die Räume gemacht sind. Jeder Stoff ist ein fotografierter (flaechen_liste.js) */
export const STILE = {
  klinik: { wand: 'kunststoff:#d9dddd', sockel: 'technik:#a2aab0', decke: 'gebuerstet:#c4c9cc', boden: 'schiffsboden:#9aa1a7', rahmen: 'farbe:#2f6fae', metall: 'gebuerstet:#b4bac0', polster: 'leder:#28486a', licht: '#e6f4ff', zier: '#6fd8ff' },
  werft: { wand: 'nieten:#8a8f93', sockel: 'rostlack', decke: 'stahl:#6a6f74', boden: 'bodenplatte:#7d8287', rahmen: 'farbe:#d99a1e', metall: 'stahl:#80868b', polster: 'leder:#4a3a28', licht: '#ffe0b0', zier: '#ffab4a' },
  nautilus: { wand: 'nussholz', sockel: 'bretter:#6a4426', decke: 'nieten:#a87c40', boden: 'teppich', rahmen: 'messing', metall: 'messing', polster: 'samt:#6a1824', licht: '#ffdca4', zier: '#ffb45a' },
  nacht: { wand: 'technik:#4a525b', sockel: 'kohlefaser', decke: 'technik:#3b424a', boden: 'schiffsboden:#565d64', rahmen: 'farbe:#1c2126', metall: 'gebuerstet:#7c848b', polster: 'leder:#1c1c22', licht: '#c4dcff', zier: '#ff5fc8' },
  palast: { wand: 'damast:#7c3a4c', sockel: 'marmor', decke: 'putz:#efe6d2', boden: 'marmor:#d8cdb8', rahmen: 'gold', metall: 'gold', polster: 'samt:#5e1234', licht: '#fff0cc', zier: '#ffd870' },
  gewachsen: { wand: 'eichenrinde:#8a7458', sockel: 'wurzel', decke: 'birkenrinde', boden: 'laubboden', rahmen: 'holz:#8a6238', metall: 'horn', polster: 'jute:#6f8a4a', licht: '#dcffd8', zier: '#8dff9c' },
  wohnlich: { wand: 'putz:#dccfb2', sockel: 'bretter:#9a7850', decke: 'bretter:#c0a47a', boden: 'dielen', rahmen: 'holz:#6a4a2c', metall: 'messing', polster: 'blaublume', licht: '#ffe8c4', zier: '#ffc870' },
  frost: { wand: 'kacheln:#cfe2ea', sockel: 'gebuerstet:#9fb4c0', decke: 'kunststoff:#dfe9ee', boden: 'eisrisse', rahmen: 'silber', metall: 'silber', polster: 'fell:#e8e8ea', licht: '#dcf0ff', zier: '#9fd8ff' },
  rot: { wand: 'technikrot', sockel: 'nieten:#4a4e52', decke: 'technik:#7d8287', boden: 'bodenplatte', rahmen: 'farbe:#a02c1c', metall: 'stahl:#8a9095', polster: 'leder:#5c1c16', licht: '#ffe8d8', zier: '#ff7a4a' },
};
export const STIL_ZU = { schiff: ['klinik', 'werft', 'nautilus', 'nacht', 'palast', 'gewachsen', 'frost', 'rot', 'klinik', 'nacht'], wasser: ['nautilus', 'werft', 'rot', 'wohnlich'], luft: ['nautilus', 'wohnlich', 'palast'], wagen: ['werft', 'nautilus', 'klinik', 'wohnlich'], haus: ['wohnlich', 'palast', 'nautilus', 'gewachsen'] };
