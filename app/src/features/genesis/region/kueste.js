// Die Kalkküste: eine Region, die es in jedem Spielstand gibt. Ihr Land ist ein festes Programm (land.js), ihre Bauten sind Entwürfe mit
// fester Saat. Darum sieht sie auf jedem Gerät gleich aus und dient zugleich als Prüfszene (pruefung/).
//
// einrichten() setzt nur, was noch fehlt. Was der Spieler verändert oder abreißt, bleibt verändert: Jedes Stück merkt sich in b.a.art, wer es ist.

import { getLanguage } from '../../../ui/i18n.js';
import { glatt } from './aufnahme.js';

/** Ausschnitt, Gestein und was schon steht: mehr weiß der Regionsplan (plan.js) nicht, alles andere liest er aus dem Gelände */
export const REGION = { x0: -660, z0: -760, x1: 780, z1: 320, m: 14, saat: 4711, an: { x: -4, z: -28 }, boje: { x: 26, z: 26 }, gestein: (x, z) => Math.max(glatt(-95, -170, x), glatt(-560, -640, z)), fest: [{ id: 'burg', x: -20, z: -72, r: 24, tor: { x: -20, z: -44 } }, { id: 'steg', x: 26, z: 18, r: 14, tor: { x: 26, z: 6 } }, { id: 'kroete', x: 72, z: 6, r: 20 }] };
/** Nummer der Region unter den erschaffenen Welten; 0 vergibt welten.js nie */
export const KUESTE = 'w0';
export const kuestenWelt = () => ({ i: KUESTE, a: ['kueste'], s: 4711, n: { de: 'Kalkküste', en: 'Limestone Coast' }, d: [], neu: 0, b: 0, fest: 1, an: { x: 21, z: -41, be: 2.31 }, heim: [37, -31] });
/** Entwurf der Burg am Strand: Startzahl 97 wie in der Geometrieprobe des Auftrags */
export const BURG = { was: 'burg', v: 2, s: 97, gross: 0.86, hoch: 1, schlank: 1, ecken: 5, tuerme: 0, spitz: 1, dach: 1, schmuck: 0.8, fahnen: 1, garten: 0, brunnen: 1, statue: 0, licht: 0.8, eigen: 0.5, stoff: null, farbe: null, stimmung: null };
/** Was fest zur Küste gehört: Kennung, Ding, Ort, Drehung. y: null heißt auf den Boden */
export const FEST = [
  { a: 'steg', d: { r: 'steg' }, x: 26, z: 18, dreh: 0 },
  { a: 'fels1', d: { r: 'fels', gr: 1.5 }, x: 48, z: 15, dreh: 0.6 }, { a: 'fels2', d: { r: 'fels', gr: 1.05 }, x: 43, z: 21, dreh: 2.1 }, { a: 'fels3', d: { r: 'fels', gr: 2.1 }, x: -47, z: 16, dreh: 4 }, { a: 'fels4', d: { r: 'fels', gr: 1.3 }, x: -38, z: 22, dreh: 1.2 },
];
export const KROETE = { d: { r: 'schildkroete', gr: 15, siedl: { art: 'stadt', saat: 5 } }, x: 72, z: 6, yaw: -1.25 };

export function einrichten(S) {
  const B = S.bauh, da = new Set(B.s.L.filter((b) => b.w === KUESTE && b.a?.art).map((b) => b.a.art)), p = S.place; if (!da.has('burg')) { const b = B.setze({ g: { ...BURG }, x: -20, z: -72, d: 0, name: { de: 'Burg am Kalkstrand', en: 'Castle on the Limestone Beach' }, von: 'GENESIS' }); b.f = 1; b.e = 1; b.a = { art: 'burg', s: 97, l: 1 }; }
  for (const F of FEST) if (!da.has(F.a)) { const W = S.platzAn(F.d, F.x, F.z, F.dreh); if (F.a === 'steg') W.y = 0; else if (F.a.startsWith('fels')) W.y = p.h(F.x, F.z) - 0.35; B.ding({ d: F.d, W, sofort: true, a: { art: F.a, s: 1, l: 1 } }); }
  if (!S.wesen.L.some((w) => w.welt === KUESTE && w.fest === 'kroete')) { const w = S.wesen.erschaffe(KROETE.d, KROETE.x, KROETE.z, { yaw: KROETE.yaw, auftritt: false }); w.fest = 'kroete'; w.ruf = getLanguage() === 'de' ? 'Die Wandernde' : 'The Wanderer'; w.hx = KROETE.x; w.hz = KROETE.z; }
}
