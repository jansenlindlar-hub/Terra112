// Vorhaben: Woraus GENESIS einen neuen Ort zusammensetzt, wenn ihm niemand etwas sagt.
//
// Ein Ort beginnt mit einem Zweck (hier wird musiziert, gerastet, gewacht …). Der Zweck sagt, was in die Mitte gehört, was darum herum steht, wer sich dort
// wohlfühlt und welches Rätsel passt. Die Mitte ist nie einfach ein Stück aus der Bibliothek: Sie ist eine Erfindung für diesen Zweck (erfinder.js) oder ein bekanntes
// Ding, das mit einem Kniff neu wird – auf etwas gesetzt, riesig, schwebend, aus anderem Stoff. Was es schon gab, zählt gegen einen Entwurf: Von vielen
// Entwürfen bleibt der, der dem Bisherigen am wenigsten gleicht und dem Geschmack des Spielers am besten entspricht.
//
// Reine Rechnung: gleiche Zahl, gleicher Ort. Gebaut wird in bauer.js.

import { makeName } from '../../../evolve/library.js';
import { STOFFE } from './formen.js';
import { pruefe } from './gedanke.js';
import { REZEPTE } from './wissen.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), TAU = Math.PI * 2;
export const wuerfel = (s) => { let a = (s >>> 0) || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/**
 * n, en: Namen für einen Ort dieses Zwecks · mitte: Dinge ('b:…' ein Bauwerk der Bauhütte) · tut: Aufgabe für eine Erfindung · um: was dazu passt · licht: woher es leuchtet
 * tier: wer sich hier wohlfühlt · mensch: wer hier etwas zu tun hat · raetsel: welche Rätsel passen · not: was hier leicht fehlt · musik: Stimmung
 */
export const ZWECK = {
  klang: { n: ['Klanghof', 'Klanggarten', 'Liederstein'], en: ['Sound Court', 'Singing Garden', 'Song Stone'], mitte: ['orgel', 'harfe', 'glocke', 'buehne', 'klavier', 'trommel', 'gitarre'], tut: 'klang', um: ['kristall', 'parkbank', 'blume', 'pilz', 'stuhl'], licht: ['lampe', 'leuchtpilz'], tier: ['papagei', 'hirsch', 'frosch', 'flamingo', 'fuchs'], mensch: ['mann', 'frau', 'engel', 'prinzessin'], raetsel: ['lied', 'folge'], not: ['allein', 'dunkel'], musik: 'schoen' },
  licht: { n: ['Lichtgarten', 'Lichterhain', 'Funkelplatz'], en: ['Light Garden', 'Grove of Lights', 'Sparkle Court'], mitte: ['kristall', 'leuchtpilz', 'stern', 'mond', 'sonne', 'b:leuchtturm'], tut: 'leuchten', um: ['leuchtpilz', 'kristall', 'blume', 'fels'], licht: ['leuchtpilz', 'kerze'], tier: ['schmetterling', 'eule', 'fuchs', 'einhorn', 'qualle'], mensch: ['zauberer', 'frau', 'kind'], raetsel: ['lichter', 'strahl', 'blick'], not: ['dunkel', 'verloren'], musik: 'verwunschen' },
  wasser: { n: ['Wasserhof', 'Quellgrund', 'Brunnenplatz'], en: ['Water Court', 'Spring Hollow', 'Fountain Place'], mitte: ['laufbrunnen', 'wasserfall', 'brunnenhaus', 'quelltopf', 'b:brunnen'], tut: 'trinkwasser', um: ['fels', 'parkbank', 'blume', 'busch', 'palme'], licht: ['lampe', 'standlaterne'], tier: ['schwan', 'flamingo', 'frosch', 'kuh', 'hirsch', 'elefant'], mensch: ['frau', 'mann', 'koch'], raetsel: ['folge', 'strahl'], not: ['hunger', 'allein'], musik: 'still' },
  garten: { n: ['Wandelgarten', 'Blütenrund', 'Grüner Saal'], en: ['Walking Garden', 'Blossom Ring', 'Green Hall'], mitte: ['weltenbaum', 'pavillon', 'baumhaus', 'b:garten', 'b:statue'], tut: 'gruen', um: ['blume', 'busch', 'baum', 'parkbank', 'pilz'], licht: ['lampe', 'leuchtpilz'], tier: ['schmetterling', 'biene', 'hase', 'igel', 'pfau', 'hirsch'], mensch: ['prinzessin', 'frau', 'zwerg'], raetsel: ['folge', 'lichter'], not: ['durst', 'verirrt'], musik: 'schoen' },
  markt: { n: ['Kleiner Markt', 'Tauschplatz', 'Händlerhof'], en: ['Little Market', 'Barter Place', 'Traders’ Court'], mitte: ['gasthaus', 'laden', 'cafe', 'baeckerei', 'zauberladen', 'zelt'], tut: 'nahrung', um: ['fahne', 'zelt', 'kuerbis', 'brot', 'melone', 'tisch', 'kutsche'], licht: ['lampe', 'standlaterne'], tier: ['esel', 'huhn', 'hund', 'katze'], mensch: ['koch', 'mann', 'frau', 'pirat', 'zwerg'], raetsel: ['folge', 'lichter'], not: ['hunger', 'durst', 'verloren'], musik: 'froh' },
  wissen: { n: ['Sternwarte', 'Haus der Fragen', 'Denkplatz'], en: ['Star Watch', 'House of Questions', 'Thinking Place'], mitte: ['observatorium', 'teleskop', 'schule', 'museum', 'uhr', 'planet', 'b:turm'], tut: 'zeit', um: ['buch', 'regal', 'stuhl', 'planet', 'obelisk'], licht: ['lampe', 'kerze'], tier: ['eule', 'katze', 'rabe'], mensch: ['zauberer', 'astronaut', 'roboter', 'alien'], raetsel: ['strahl', 'blick', 'lied'], not: ['dunkel', 'verloren'], musik: 'verwunschen' },
  rast: { n: ['Rastplatz', 'Feuerstelle', 'Wegherberge'], en: ['Resting Place', 'Fireside', 'Wayside Inn'], mitte: ['lagerfeuer', 'zelt', 'gasthaus', 'pilzhaus', 'iglu', 'baumhaus'], tut: 'wohnen', um: ['parkbank', 'zelt', 'baum', 'fels', 'kutsche'], licht: ['lagerfeuer', 'lampe'], tier: ['pferd', 'hund', 'esel', 'fuchs'], mensch: ['cowboy', 'ritter', 'mann', 'ninja'], raetsel: ['folge', 'lichter'], not: ['kalt', 'hunger', 'still'], musik: 'still' },
  spiel: { n: ['Rummelwiese', 'Spielhügel', 'Karussellplatz'], en: ['Fairground', 'Playing Hill', 'Carousel Place'], mitte: ['riesenrad', 'karussell', 'achterbahn', 'rutsche', 'trampolin', 'schaukel'], tut: 'aussicht', um: ['schaukel', 'trampolin', 'ball', 'luftballon', 'eistuete', 'donut', 'fahne'], licht: ['lampe', 'stern'], tier: ['affe', 'panda', 'kaenguru', 'elefant', 'pinguin'], mensch: ['kind', 'clown', 'mann'], raetsel: ['lied', 'folge'], not: ['verirrt', 'still'], musik: 'froh' },
  gedenken: { n: ['Stiller Kreis', 'Ort der Namen', 'Alter Stein'], en: ['Quiet Circle', 'Place of Names', 'Old Stone'], mitte: ['obelisk', 'kapelle', 'b:statue', 'b:kreis', 'grab', 'b:tempel'], tut: 'schau', um: ['kerze', 'blume', 'fels', 'parkbank', 'baum'], licht: ['kerze', 'lampe'], tier: ['rabe', 'hirsch', 'eule'], mensch: ['frau', 'ritter', 'engel'], raetsel: ['blick', 'lichter'], not: ['dunkel', 'verloren'], musik: 'traurig' },
  werk: { n: ['Werkhof', 'Windmacherei', 'Hammerwerk'], en: ['Works Yard', 'Wind Works', 'Hammer Works'], mitte: ['windrad', 'zahnrad', 'fabrik', 'werkhalle', 'b:muehle', 'hafenkran'], tut: 'mehl', um: ['zahnrad', 'anker', 'kaefig', 'fels', 'tisch', 'fahne'], licht: ['lampe', 'standlaterne'], tier: ['esel', 'katze', 'hund'], mensch: ['zwerg', 'roboter', 'mann', 'held'], raetsel: ['strahl', 'folge'], not: ['hunger', 'dunkel', 'verloren'], musik: 'froh' },
  wacht: { n: ['Wachthöhe', 'Ausguck', 'Letzter Turm'], en: ['Watch Rise', 'Lookout', 'Last Tower'], mitte: ['b:turm', 'b:leuchtturm', 'b:burg', 'antenne', 'kanone'], tut: 'aussicht', um: ['fahne', 'schild', 'kanone', 'fels', 'zelt'], licht: ['lagerfeuer', 'lampe'], tier: ['adler', 'hund', 'wolf', 'greif'], mensch: ['ritter', 'held', 'cowboy', 'pirat'], raetsel: ['blick', 'strahl'], not: ['kalt', 'allein'], musik: 'feierlich' },
  zauber: { n: ['Hexenrund', 'Zauberküche', 'Verwunschene Lichtung'], en: ['Witches’ Ring', 'Spell Kitchen', 'Enchanted Clearing'], mitte: ['kessel', 'kristallkugel', 'hexenhaus', 'zauberladen', 'spiegel', 'auge'], tut: 'schau', um: ['pilz', 'leuchtpilz', 'kerze', 'kristall', 'kuerbis', 'flasche'], licht: ['leuchtpilz', 'kerze'], tier: ['katze', 'rabe', 'eule', 'einhorn', 'frosch'], mensch: ['zauberer', 'hexe', 'zwerg'], raetsel: ['lied', 'blick', 'lichter'], not: ['verloren', 'durst'], musik: 'verwunschen' },
  grusel: { n: ['Der stille Acker', 'Krähenhof', 'Haus ohne Licht'], en: ['The Silent Field', 'Crow Yard', 'House Without Light'], mitte: ['hexenhaus', 'grab', 'b:friedhof', 'totenkopf', 'vogelscheuche', 'hand'], tut: 'klang', um: ['grab', 'kuerbis', 'vogelscheuche', 'kerze', 'kaefig', 'fels'], licht: ['kerze'], tier: ['rabe', 'fledermaus', 'spinne', 'geist'], mensch: ['geist', 'skelett', 'hexe'], raetsel: ['lichter', 'blick'], not: ['dunkel'], musik: 'grusel', sm: 'grusel' },
};
export const ZWECKE = Object.keys(ZWECK);
/** Welche Zwecke in welcher Welt naheliegen; sonst gilt alles */
const PASST = { horror: ['grusel', 'zauber', 'gedenken'], nacht: ['licht', 'rast', 'wissen', 'zauber'], suess: ['spiel', 'markt', 'garten'], eis: ['rast', 'wacht', 'licht', 'wissen'], mond: ['wissen', 'licht', 'wacht', 'werk'], mars: ['wissen', 'werk', 'wacht'], pilz: ['zauber', 'garten', 'licht'], wueste: ['wasser', 'markt', 'rast', 'gedenken'], lava: ['werk', 'wacht', 'grusel'], neon: ['werk', 'spiel', 'licht', 'markt'] };
/** Stoffe, die ein Ding verwandeln, ohne es zu entstellen */
const VERWANDELT = { hell: ['kristall', 'marmor', 'gold', 'silber', 'glas'], grusel: ['knochen', 'kohle', 'rinde', 'nebel'], eis: ['eis', 'schnee', 'kristall'], lava: ['lava', 'kohle', 'kupfer'], suess: ['zucker', 'lebkuchen', 'schokolade'], neon: ['neon', 'licht', 'metall'], pilz: ['rinde', 'leuchten'], wueste: ['sand', 'marmor', 'gold'] };
const TRAEGER = ['pilz', 'fels', 'insel', 'baum', 'schnecke', 'schildkroete', 'elefant', 'wolke', 'berg', 'kuerbis', 'muschel'], RIESEN = ['schnecke', 'schildkroete', 'elefant', 'krabbe', 'nashorn', 'kamel', 'langhals', 'nilpferd', 'wal', 'kaefer', 'igel', 'raupe'];
const nimm = (r, L) => L[Math.floor(r() * L.length)], gibt = (n) => (n.startsWith('b:') ? true : !!REZEPTE[n]), ding = (n) => (n.startsWith('b:') ? { b: n.slice(2) } : { r: n }), hoch = (n) => (n.startsWith('b:') ? 9 : REZEPTE[n].h || 2);

/** Ein bekanntes Ding bekommt einen Kniff. @returns {{ d, kniff }} */
export function kniff(n, r, zug = null) {
  const d = ding(n), h = hoch(n), W = [['roh', h > 5 ? 2.2 : 0.7]]; if (h < 5) W.push(['gross', 2.2]); if (h < 7 && !n.startsWith('b:')) W.push(['obenauf', 2.4], ['schwebt', 0.8]); if (!n.startsWith('b:')) W.push(['stoff', 1.8]); W.push(['leuchtet', 0.7]); if (h > 2.2 && !n.startsWith('b:')) W.push(['beine', 0.35]);
  let s = r() * W.reduce((a, q) => a + q[1], 0), k = 'roh'; for (const [q, g] of W) if ((s -= g) < 0) { k = q; break; } const stoffe = [...(VERWANDELT[zug] || []), ...VERWANDELT.hell].filter((x) => STOFFE[x]);
  if (k === 'gross') d.gr = Number((klemm(7 / h, 1.8, 6) * (0.8 + 0.5 * r())).toFixed(2)); if (k === 'schwebt') { d.schwebt = 1; if (h < 3) d.gr = 2.2; } if (k === 'stoff') { d.st = nimm(r, stoffe); if (h < 3) d.gr = Number((1.6 + r()).toFixed(2)); } if (k === 'leuchtet') { d.leuchtet = 1; if (h < 2.5) d.gr = 2; } if (k === 'beine') d.teil = [nimm(r, ['beine', 'raeder', 'ballons'])];
  if (k === 'obenauf') { const T = TRAEGER.filter((x) => REZEPTE[x] && x !== n), t = nimm(r, T), th = REZEPTE[t].h || 2, tier = !!REZEPTE[t].lebt; return { d: { r: t, gr: Number(klemm((tier ? 5.5 : 3.6) / th, 0.8, 8).toFixed(2)), an: [{ wo: tier ? 'ruecken' : 'oben', d: { ...d, ...(h < 2.4 ? { gr: 1.6 } : {}) } }] }, kniff: k }; }
  return { d, kniff: k };
}
/** Ein riesiges Tier, das eine Siedlung trägt: selten, und jedes Mal ein anderes */
export function wunder(saat) { const r = wuerfel(saat), t = nimm(r, RIESEN.filter((x) => REZEPTE[x])), h = REZEPTE[t].h; return pruefe({ r: t, gr: Number(klemm((8 + 7 * r()) / h, 1.6, 22).toFixed(2)), siedl: { art: nimm(r, ['dorf', 'stadt', 'garten', 'burg', 'dorf']), saat: Math.floor(r() * 1e5) } }); }

/** Ordnungen, in denen Dinge um eine Mitte stehen: (i, n, R, r) → [x, z], +z zeigt zum Eingang */
export const ORDNUNG = {
  kranz: (i, n, R) => { const a = 0.45 + ((TAU - 0.9) * (i + 0.5)) / n; return [Math.sin(a) * R, Math.cos(a) * R]; },
  bogen: (i, n, R) => { const a = Math.PI + (i - (n - 1) / 2) * (2.3 / Math.max(1, n - 1)); return [Math.sin(a) * R, Math.cos(a) * R]; },
  allee: (i, n, R) => { const s = i % 2 ? 1 : -1, k = Math.floor(i / 2); return [s * R * 0.42, R * (0.55 + (0.62 * k) / Math.max(1, Math.ceil(n / 2) - 0.999))]; },
  spirale: (i, n, R) => { const a = 0.9 + i * 0.95, q = R * (0.62 + (0.55 * i) / n); return [Math.sin(a) * q, Math.cos(a) * q]; },
  streu: (i, n, R, r) => { const a = i * 2.399963 + 0.8, q = R * (0.7 + 0.42 * r()); return [Math.sin(a) * q, Math.cos(a) * q]; },
};
/**
 * Ein Entwurf für einen Ort. X: { war: [Schlüssel früherer Orte], mag(k): Geschmack, zug: Art der Welt, sm: gewünschte Stimmung, zweck: vorgegeben }
 * @returns {{ saat, zweck, n: { de, en }, mitte: { d?, tut?, kniff }, um: [{ d, x, z, dreh }], R, ordnung, tier: [], mensch: string|null, raetsel, musik, k: string[] }}
 */
export function entwirfOrt(saat, X = {}) {
  let best = null, bn = -1e9; for (let v = 0; v < 9; v++) { const e = _entwurf((saat + v * 7919) >>> 0, X), n = neuheit(e.k, X.war || []) * 2 + (X.mag ? 0.35 * Math.tanh(e.k.reduce((s, k) => s + (X.mag(k) || 0), 0) * 0.3) : 0); if (n > bn) { bn = n; best = e; } } return best;
}
/** 1: nichts davon gab es zuletzt, 0: alles schon einmal so */
export const neuheit = (k, war) => { if (!war.length) return 1; let s = 0; for (const [i, w] of war.slice(-14).reverse().entries()) { const W = new Set(w); s = Math.max(s, (k.filter((x) => W.has(x)).length / k.length) * 0.94 ** i); } return 1 - s; };
function _entwurf(saat, X) {
  const r = wuerfel(saat), P = X.zug && PASST[X.zug], alle = X.sm === 'grusel' ? ['grusel', 'zauber'] : ZWECKE.filter((z) => z !== 'grusel' || X.zug === 'horror'), zweck = X.zweck || (P && r() < 0.65 ? nimm(r, P) : nimm(r, alle)), Z = ZWECK[zweck], M = Z.mitte.filter(gibt), um = Z.um.filter(gibt), licht = Z.licht.filter(gibt), k = [`z:${zweck}`];
  let mitte; const wurf = r(); if (Z.tut && wurf < 0.4) { mitte = { tut: Z.tut, kniff: 'erfindung' }; k.push('m:erfindung', `t:${Z.tut}`); } else { const n = nimm(r, M), q = kniff(n, r, X.zug); mitte = { d: pruefe(q.d), kniff: q.kniff }; k.push(`m:${n}`, `k:${q.kniff}`); if (q.d.an) k.push(`auf:${q.d.r}`); if (q.d.st) k.push(`st:${q.d.st}`); }
  const O = nimm(r, Object.keys(ORDNUNG)), n = 4 + Math.floor(r() * 5), haupt = nimm(r, um), neben = nimm(r, um.filter((x) => x !== haupt)) || haupt, L = nimm(r, licht), R = 8.5 + 4.5 * r(), U = []; k.push(`o:${O}`, `u:${haupt}`, `u:${neben}`);
  for (let i = 0; i < n; i++) { const [x, z] = ORDNUNG[O](i, n, R, r), was = i % 3 === 2 ? L : i % 2 ? neben : haupt, h = hoch(was), d = pruefe({ ...ding(was), gr: Number(klemm((h < 0.9 ? 2.2 : 1) * (0.85 + 0.45 * r()), 0.5, 3).toFixed(2)) }); if (d) U.push({ d, x: Number(x.toFixed(2)), z: Number(z.toFixed(2)), dreh: Math.atan2(-x, -z) }); }
  const name = makeName((saat ^ 0x51ed27) >>> 0, 2), gross = name[0].toUpperCase() + name.slice(1), i = Math.floor(r() * Z.n.length), tier = Z.tier.filter((t) => REZEPTE[t]?.lebt), mensch = Z.mensch.filter((t) => REZEPTE[t]?.lebt); const T = tier.length ? [nimm(r, tier)] : []; if (r() < 0.35 && tier.length > 1) { const q = nimm(r, tier); if (q !== T[0]) T.push(q); } if (T[0]) k.push(`w:${T[0]}`);
  return { saat, zweck, n: { de: `${Z.n[i]} ${gross}`, en: `${Z.en[i]} ${gross}` }, mitte, um: U, R, ordnung: O, tier: T, mensch: mensch.length && r() < 0.8 ? nimm(r, mensch) : null, raetsel: r() < 0.75 ? nimm(r, Z.raetsel) : null, not: Z.not[Math.floor(r() * Z.not.length)], musik: Z.musik, sm: Z.sm || null, k };
}
