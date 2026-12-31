// Wer da ist: die Menschen und Tiere der Bibliothek (assets/library/leute) und wo sie vorkommen.

/** Leute im Dorf, Frauen und Männer in Alltagskleidung */
export const DORF = ['frau1', 'mann1', 'frau2', 'mann2', 'frau3', 'mann3', 'frau4', 'mann4', 'frau5', 'mann5', 'frau6', 'mann6', 'frau7', 'mann7', 'frau8', 'mann8', 'gaertner', 'zimmermann', 'bote', 'koechin'];
/** Weidetiere, Hoftiere, Wild: [Kennung, wo, wie viele zusammen, Tempo in m/s]. wo: wiese, hof, wald, ufer, trocken */
export const HERDEN = [['schaf', 'wiese', 7, 0.35], ['kuh', 'wiese', 5, 0.4], ['kuhschwarz', 'wiese', 4, 0.4], ['pferd', 'wiese', 4, 0.7], ['pferdhell', 'wiese', 3, 0.7], ['ziege', 'berg', 5, 0.5], ['ziegeweiss', 'berg', 4, 0.5], ['reh', 'wald', 4, 0.6], ['ente', 'ufer', 5, 0.22], ['erpel', 'ufer', 3, 0.22], ['gans', 'ufer', 6, 0.3], ['gansweiss', 'ufer', 5, 0.3], ['huhn', 'hof', 6, 0.25], ['huhnweiss', 'hof', 4, 0.25], ['hahn', 'hof', 1, 0.3], ['schwein', 'hof', 3, 0.3], ['esel', 'hof', 2, 0.4], ['beagle', 'hof', 1, 0.8], ['schaeferhund', 'hof', 1, 0.9], ['dromedar', 'trocken', 4, 0.6], ['kamel', 'trocken', 4, 0.6], ['hirsch', 'wald', 2, 0.6], ['wildschwein', 'wald', 4, 0.5], ['fuchs', 'wald', 1, 0.8], ['dachs', 'wald', 1, 0.4], ['steinbock', 'berg', 4, 0.5], ['schwan', 'ufer', 3, 0.25], ['storch', 'ufer', 2, 0.35], ['pony', 'wiese', 3, 0.6], ['widder', 'berg', 3, 0.4], ['katze', 'hof', 1, 0.6], ['spatz', 'hof', 7, 0.22], ['taube', 'hof', 5, 0.25], ['amsel', 'wiese', 2, 0.3], ['rabe', 'wiese', 4, 0.35], ['rotkehlchen', 'wald', 1, 0.25], ['meise', 'wald', 4, 0.22], ['moewe', 'ufer', 5, 0.3]];
/** Wer hoch oben kreist: [Kennung, wo] */
export const KREISER = [['steinadler', 'berg'], ['falke', 'wiese'], ['geier', 'trocken'], ['moewe', 'ufer'], ['rabe', 'wald']];

import { ARTEN } from './arten.js';
import { wunschArt } from './wunschart.js';

/** Gewünschte Wesen, die es eingescannt gibt: Rezept (schoepfung/wissen.js) → Gestalten. Wer einen Reiter trägt, bekommt den Sattel */
const reihe = (n) => Array.from({ length: 8 }, (_, i) => `${n}${i + 1}`);
export const GESTALT = {
  ...Object.fromEntries('wolf polarwolf fuchs polarfuchs schakal hyaene hoellenhund husky labrador dobermann dalmatiner dackel bulldogge windhund katze loewe loewin tiger weisser_tiger leopard schneeleopard gepard panther luchs saebelzahn baer schwarzbaer eisbaer panda waschbaer dachs wildschwein nilpferd nashorn elefant indischer_elefant mammut zebra einhorn rappe schimmel pony giraffe hirsch rentier elch gazelle bison yak bueffel gnu hochlandrind steinbock widder schwarzes_schaf lama alpaka schwan schwarzer_schwan flamingo strauss storch pfau truthahn welpe kaetzchen loewenjunges tigerjunges baerenjunges elefantenkalb kalb lamm zicklein ferkel fohlen rehkitz kueken entenkueken hahn mops collie puma jaguar otter marder stinktier maultier emu kranich reiher pelikan kraehe elster schwalbe kanarienvogel kakadu ara uhu fasan rebhuhn werwolf minotaurus rabe amsel rotkehlchen meise falke geier specht kolibri tukan phoenix pinguin wellensittich schneeeule steinadler gruener_papagei weisse_taube pegasus drache eisdrache greif krokodil'.split(' ').map((k) => [k, [k]])), grizzly: ['baer'], schaeferhund_: ['schaeferhund'], beagle_: ['beagle'], dromedar: ['dromedar'], spatz_: ['spatz'], adler: ['adler', 'steinadler'], eule: ['eule', 'schneeeule'], papagei: ['papagei', 'gruener_papagei'], taube: ['taube', 'weisse_taube'], moewe: ['moewe'],
  pferd: ['pferd', 'pferdhell'], kuh: ['kuh', 'kuhschwarz'], stier: ['stier'], schaf: ['schaf'], ziege: ['ziege', 'ziegeweiss'], reh: ['reh'], hund: ['schaeferhund', 'beagle', 'labrador', 'husky', 'dobermann', 'dalmatiner'], huhn: ['huhn', 'huhnweiss', 'hahn'], ente: ['ente', 'erpel'], gans: ['gans', 'gansweiss'], schwein: ['schwein'], esel: ['esel'], kamel: ['kamel'],
  mann: reihe('mann'), frau: reihe('frau'), arzt: ['aerztin', 'arzt', 'pflegerin', 'chirurg'], koch: ['koch', 'koechin'], polizist: ['polizist', 'wachmann'], feuerwehrmann: ['feuerwehrmann', 'feuerwehrfrau'], bauer_: ['gaertner', 'baeuerin'], bauarbeiter: ['bauarbeiter', 'bauarbeiterin', 'zimmermann'], pilot: ['pilot', 'pilotin'], fussballer: ['fussballer', 'sportlerin'], lehrer: ['geschaeftsfrau', 'geschaeftsmann'], kellner: ['kellner', 'kellnerin'],
  // Echte Menschen in Trachten (tools/leute/schneider.mjs)
  ...Object.fromEntries('pirat zauberer moench koenig wikinger samurai ninja cowboy vampir weihnachtsmann teufel opa oma clown held zombie mumie gladiator pharao fee engel hexe prinzessin braut taenzerin zwerg riese sensenmann'.split(' ').map((k) => [k, [k]])), ritter: ['ritter', 'ritterin'], astronaut: ['astronaut', 'astronautin'], musiker: ['musiker', 'musikerin'], detektiv: ['detektiv', 'detektivin'], elf: ['elf', 'elfe'],
};
/** Ist diese Gestalt eine Frau? Danach richten sich Name und Stimme */
export const weiblich = (id) => /^(?:frau\d|\w+frau|\w+in|elfe|fee|engel|hexe|braut|oma)$/.test(id || '');
/** Ein Gedanke für jemanden mit diesem Beruf, dessen echter Körper zu Mann (‚m‘) oder Frau (‚f‘) passt */
export function rolleFuer(r, w, nr) { const L = GESTALT[r]; if (!L || (w !== 'm' && w !== 'f')) return { r, v: 1 + (nr % 8) }; const P = L.map((id, i) => [i, id]).filter(([, id]) => weiblich(id) === (w === 'f')); return P.length ? { r, v: P[nr % P.length][0] + 1 } : { r: w === 'f' ? 'frau' : 'mann', v: 1 + (nr % 8) }; }
const SCHLICHT = new Set(['r', 'gr', 'v', 'n', 'zahl', 'anz']);
/** Was sich an einem echten Körper züchten lässt (wunschart.js) */
const ZUCHT = new Set(['fa', 'st', 'k', 'tr']), erste = (r) => GESTALT[r]?.[0] || null;
/** Welche Gestalt gehört zu diesem Gedanken? Ein blaues Pferd mit Flügeln wird aus dem echten Pferd gezüchtet; was so nicht geht, zeichnet GENESIS weiter selbst. @returns {string|null} */
export function gestaltFuer(d, nr = 0, geritten = false) { const L = d && GESTALT[d.r]; if (!L) return null; let anders = false; for (const k in d) if (!SCHLICHT.has(k) && d[k] !== undefined && d[k] !== null) { if (!ZUCHT.has(k)) return null; anders = true; } const id = L[(d.v ? d.v - 1 : nr) % L.length]; if (anders) return wunschArt(d, L[0], erste); return geritten && id.startsWith('pferd') ? `reit${id}` : id; }

const KASTEN = 'terra-wunschfiguren', merk = () => { try { return JSON.parse(localStorage.getItem(KASTEN)) || {}; } catch { return {}; } };
/** Aus einem Gedanken wird die eigene Figur (avatar/echt.js): Kennung fürs Aussehen, ‚echt-tiger‘ oder ‚echt-w1x2y3‘ für einen selbst gewünschten Mischling, der sich auch nach dem Neuladen wieder züchten lässt */
export function alsFigur(d) {
  const id = gestaltFuer(d); if (!id) return null; if (/^[a-z0-9_]{1,24}$/.test(id)) return `echt-${id}`; let h = 5381; const j = JSON.stringify(d); for (let i = 0; i < j.length; i++) h = (Math.imul(h, 33) ^ j.charCodeAt(i)) >>> 0; const k = `w${h.toString(36)}`; ARTEN[k] = ARTEN[id]; try { const M = merk(); delete M[k]; M[k] = d; const L = Object.entries(M).slice(-12); localStorage.setItem(KASTEN, JSON.stringify(Object.fromEntries(L))); } catch { /* Speicher voll oder gesperrt: gilt dann nur bis zum Neuladen */ } return `echt-${k}`;
}
/** Einen gemerkten Mischling nach dem Neuladen wieder züchten */
export function wunschfigur(k) { if (ARTEN[k] || !/^w[0-9a-z]+$/.test(k)) return; const d = merk()[k], id = d && gestaltFuer(d); if (id) ARTEN[k] = ARTEN[id]; }
