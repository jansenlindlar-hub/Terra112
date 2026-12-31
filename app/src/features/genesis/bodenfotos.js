// Bodenfotos der Oberwelt: Rasen, Wiese, Laubstreu, Erde, Geröll, Kies, Sand, Bergwiese, je Welt zwei Gesteine, vier Rinden für die Stämme und die Mauern und Dächer der Dörfer.
//
// Sie liegen im selben Stapel wie die Oberflächen der Häuser und Dinge (bauhuette/flaechenstapel.js): Gepackt braucht jede 0,4 MB. Früher holte GENESIS dafür die ganze Bodenbibliothek der Erde,
// 64 MB, von denen vier Lagen gebraucht wurden. Welche Gesteine eine Welt hat, folgt aus dem Ton ihres Felsens (farbklang.js): warmer Fels ist Sandstein, kühler ist Schiefer mit Flechten.
//
// Nur die Wellen des Wassers kommen noch aus der Bodenbibliothek: ein einzelnes kleines Bild.

import * as THREE from '../../../vendor/three.min.js';
import { loadTexture } from '../../library/library.js';
import { isPBR } from '../../render/materials/common.js';
import { releaseGroundLibrary } from '../../render/materials/ground-library.js';
import { FLAECHE_NR } from './bauhuette/flaechen.js';
import { flaechenstapel } from './bauhuette/flaechenstapel.js';

/** Nummern der Lagen im Shader */
export const LAGE = { rasen: 0, wiese: 1, laub: 2, erde: 3, geroell: 4, kies: 5, sand: 6, fels: 7, fels2: 8, berg: 9, eiche: 10, birke: 11, kiefer: 12, weide: 13, putz: 14, backstein: 15, quader: 16, bretter: 17, dachstein: 18, schiefer: 19, reet: 20, sandstein: 21, pflaster: 22, weg: 23, bruchstein: 24, altziegel: 25, schuppen: 26, haut: 27, fell: 28, feder: 29 };
const NAMEN = ['rasen', 'wiesenboden', 'laubboden', 'nadelboden', 'splitt', 'kiesel', 'sand', 'risse', 'fels2', 'bergwiese', 'eichenrinde', 'birkenrinde', 'kiefernrinde', 'weidenrinde', 'putz', 'backstein', 'quader', 'bretter', 'dachstein', 'schiefer', 'reet', 'sandstein', 'pflaster', 'schotterweg', 'bruchstein', 'altziegel', 'schuppenhaut', 'tierhaut', 'tierfell', 'gefieder'], N = NAMEN.length;
const eins = (f) => { const t = new THREE.DataArrayTexture(new Uint8Array(f), 1, 1, 1); t.format = THREE.RGBAFormat; t.needsUpdate = true; return t; }, eben = () => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1, THREE.RGBAFormat); t.needsUpdate = true; return t; };
const LEER = [eins([128, 128, 128, 255]), eins([128, 128, 220, 128])], v4 = (...a) => Array.from({ length: N }, () => new THREE.Vector4(...a));

/** Werte für jeden Stoff, der den Boden zeigt */
export const bodenFotoU = { tFa: { value: LEER[0] }, tFo: { value: LEER[1] }, uFo: { value: 0 }, uBd: { value: v4(0, 2, 0, 0) }, uBm: { value: v4(0.2, 0.2, 0.2, 0) } };
/** Wellen des Wassers; die Namen sind die der Bodenbibliothek (wasser.js) */
export const wellenU = { tWaterN: { value: eben() }, uGroundLib: { value: 0 } };
/** uBd: Platz im Stapel, Meter je Kachel · uBm: mittlere Farbe (Licht), wie weit eingeblendet. Farbe: rgb und Verdeckung · Form: Neigung xy, Rauheit, Höhe */
export const BODEN_FOTO_GLSL = /* glsl */ `
uniform highp sampler2DArray tFa; uniform highp sampler2DArray tFo; uniform float uFo; uniform vec4 uBd[${N}]; uniform vec4 uBm[${N}];
vec3 bfLin(vec3 c) { return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878); }
`;

/** Welche zwei Gesteine zu diesem Felston passen. a, b: helle und dunkle Schicht, linear */
export function gesteine(a, b, saat = 0) {
  const r = (a[0] + b[0]) / 2, g = (a[1] + b[1]) / 2, l = (a[2] + b[2]) / 2, hell = 0.2126 * r + 0.7152 * g + 0.0722 * l, warm = (r - l) / Math.max(r, g, l, 1e-3), W = warm > 0.3 ? [['risse', 'sandstein'], ['sandstein', 'risse'], ['risse', 'flechten']] : hell < 0.07 ? [['fels', 'fels2'], ['fels2', 'flechten']] : [['fels2', 'flechten'], ['fels', 'flechten'], ['fels2', 'fels'], ['fels', 'risse']];
  return W[(((saat | 0) % W.length) + W.length) % W.length];
}

/** Welche Fotos eine gewünschte Welt statt Rasen und Wiese zeigt: rasen, wiese, berg, laub, erde, geroell, kies, sand, dann beide Gesteine. Die Farbe kommt weiter aus dem Farbklang der Welt */
const BODENBILD = Object.fromEntries(Object.entries({ eis: 'schnee schnee schnee schnee eisrisse splitt eisrisse schnee fels2 eisrisse', wueste: 'sand sand risse sand risse geroell kiesel sand sandstein risse', lava: 'geroell erde splitt splitt erde geroell splitt asphalt fels risse', himmel: 'schnee schnee schnee schnee schnee schnee schnee schnee marmor quader', mond: 'sand sand geroell sand erde geroell splitt sand fels2 fels', mars: 'sand sand risse sand risse geroell splitt sand sandstein risse', pilz: 'flechten nadelboden wurzel laubboden erde splitt kiesel sand fels flechten', suess: 'schnee schnee waffel waffel waffel kiesel kiesel schnee waffel putz', horror: 'nadelboden laubboden geroell wurzel erde geroell splitt sand fels2 flechten', neon: 'asphalt asphalt beton verbund beton splitt splitt waschbeton beton technik', herbst: 'wiesenboden laubboden bergwiese laubboden nadelboden splitt kiesel sand fels flechten' }).map(([k, w]) => [k, w.split(' ')])), PLAETZE8 = ['rasen', 'wiese', 'berg', 'laub', 'erde', 'geroell', 'kies', 'sand', 'fels', 'fels2'];
let F = null, liste = '', wellen = false, an = false;
/** Beim Betreten einer Welt. paar: Namen der beiden Gesteine, zug: Zug einer gewünschten Welt (schoepfung/welten_wissen.js) */
export function bodenfotosAn(engine, paar, zug = null) {
  if (!isPBR()) { bodenfotosAus(); return; } releaseGroundLibrary(); const L = NAMEN.slice(); if (paar) [L[LAGE.fels], L[LAGE.fels2]] = paar; BODENBILD[zug]?.forEach((n, i) => { L[LAGE[PLAETZE8[i]]] = n; }); const nr = L.map((n) => FLAECHE_NR[n]), S = flaechenstapel(engine.renderer, engine.level), k = nr.join(); an = true;
  if (!wellen) { wellen = true; loadTexture('ground', 'water-normal', 'normal', { anisotropy: Math.min(4, engine.anisotropy || 1) }).then((t) => { if (t) { wellenU.tWaterN.value = t; wellenU.uGroundLib.value = Math.max(0.001, wellenU.uGroundLib.value); } }, () => {}); }
  if (S === F && k === liste) return; F = S; liste = k; const U = bodenFotoU; U.tFa.value = F.farbe; U.tFo.value = F.form; U.uBd.value = nr.map((i) => F.a[i]); U.uBm.value = nr.map((i) => F.b[i]); U.uFo.value = 0; F.halte('boden', nr);
}
/** Unter der Erde oder auf der wirklichen Erde braucht sie niemand */
export function bodenfotosAus() { an = false; if (F) { F.halte('boden', []); F = null; liste = ''; } const U = bodenFotoU; U.uFo.value = 0; U.tFa.value = LEER[0]; U.tFo.value = LEER[1]; }
/** Blendet die Fotos ein, sobald alle da sind */
export function bodenfotosTakt(dt) { const U = bodenFotoU; if (wellenU.uGroundLib.value > 0 && wellenU.uGroundLib.value < 1) wellenU.uGroundLib.value = Math.min(1, wellenU.uGroundLib.value + dt / 1.2); if (!an || !F) return; F.blende(dt); if (U.uFo.value < 1 && U.uBm.value.every((m) => m.w > 0)) U.uFo.value = Math.min(1, U.uFo.value + dt / 1.2); }
export const bodenfotosDa = () => !an || bodenFotoU.uFo.value > 0;
