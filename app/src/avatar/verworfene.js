// Die Verworfenen: Wesen, die GENESIS entworfen und wieder verworfen hat. Sie leben unter der Erde.
//
// Beklemmend sollen sie sein, nicht blutig: Glieder, die zu lang sind. Gesichter, denen etwas fehlt. Bewegungen, die aussetzen.
// Alles kommt aus demselben Baukasten wie die Krake (bauplan.js); art.zuck macht den Gang falsch, haut.alt die Haut: blass bis
// bräunlich, matt, voller Falten und Flecken, wie nach sehr langer Zeit ohne Licht.

import { KRAKE, pruefe } from './bauplan.js';

/** Der Lauscher: blind, ganz Ohr. Gebückt tastet er sich mit überlangen Fingern voran und neigt den Kopf, wenn etwas knirscht. */
export const LAUSCHER = pruefe({
  name: 'Lauscher', rumpf: { lang: 1.15, dick: 0.17, profil: [0.6, 0.62, 0.46, 0.66, 0.95, 1, 0.62], flach: 1.2, auf: 0.7, bogen: -0.85, hoch: 0.72, weich: 0.3 },
  kopf: { frei: 1, hals: 1.5, halsdick: 0.42, gross: 0.2, lang: 1.42, spitz: 0.4, vor: 0.62, heb: 0.1, schaedel: 1 }, augen: { zahl: 0 }, mund: { art: 'maul', gross: 1.7, laune: -0.12 },
  ohren: { zahl: 2, lang: 3, breit: 1.6, spitz: 0.35, weit: 1.35, hoch: 0.55, haeng: -0.15 },
  glieder: [{ rolle: 'bein', ordnung: 'paare', zahl: 2, ansatz: 0.04, seite: 0.5, lang: 1.25, dick: 0.075, spitz: 0.5, muskel: 0.35, knick: 0.9, steif: 1, sohle: 0.16, spreiz: 0.22, ende: 'finger', zehen: 1.6, ton: 0.5 }, { rolle: 'arm', ordnung: 'paare', zahl: 2, ansatz: 0.86, seite: 0.45, lang: 1.75, dick: 0.055, spitz: 0.62, muskel: 0.3, knick: 0.75, steif: 0.8, spreiz: 0.12, ende: 'finger', zehen: 4.6, ton: 0.4 }],
  haut: { grund: [0.5, 0.43, 0.36], zweit: [0.25, 0.19, 0.155], bauch: [0.58, 0.5, 0.42], licht: [0.5, 0.12, 0.06], verlauf: 0.6, zellen: 0.12, punkte: 0, linien: 0, durch: 0.95, schiller: 0, leucht: 0, rau: 0.7, mass: 0.6, warzig: 0.55, alt: 1, rippen: 1, nass: 0.55 }, art: { feder: 0.25, tempo: 0.75, zuck: 0.4 },
});
/** Das Langbein: über vier Meter hoch, dürr wie ein kahler Baum. Es setzt jeden Fuß lautlos und lässt den Kopf hängen, bis es einen sieht. */
export const LANGBEIN = pruefe({
  name: 'Langbein', rumpf: { lang: 0.95, dick: 0.13, profil: [0.8, 0.9, 0.62, 0.55, 0.8, 1, 0.7], flach: 1.1, auf: 0.55, bogen: -0.6, hoch: 0.95, weich: 0.3 },
  kopf: { frei: 1, hals: 6.2, halsdick: 0.3, gross: 0.15, lang: 1.75, spitz: 0.25, vor: 0.55, heb: 0, schaedel: 1 }, augen: { zahl: 2, gross: 0.2, weit: 0.42, hoch: 0.05, vorn: 1, heraus: 0.1, iris: 0.42, schlitz: 0, lid: 0, schein: 1, farbe: [0.85, 0.9, 0.95], grund: [0.004, 0.004, 0.005] }, mund: { art: 'keiner' },
  glieder: [{ rolle: 'bein', ordnung: 'paare', zahl: 4, ansatz: 0.02, spanne: 0.3, seite: 0.5, lang: 4.15, dick: 0.055, spitz: 0.42, muskel: 0.12, knick: 0.35, steif: 1, sohle: 0.02, spreiz: 0.32, ende: 'finger', zehen: 2.2, ton: 0.8 }, { rolle: 'arm', ordnung: 'paare', zahl: 2, ansatz: 0.9, seite: 0.45, lang: 2.7, dick: 0.036, spitz: 0.6, muskel: 0.15, knick: 0.9, steif: 0.8, spreiz: 0.05, ende: 'finger', zehen: 3.4, ton: 0.8 }],
  haut: { grund: [0.25, 0.215, 0.18], zweit: [0.11, 0.088, 0.072], bauch: [0.31, 0.27, 0.225], licht: [0.7, 0.75, 0.8], verlauf: 0.9, zellen: 0.1, punkte: 0, linien: 0, durch: 0.35, schiller: 0, leucht: 0, rau: 0.8, mass: 1.2, warzig: 0.8, alt: 1, rippen: 0.9, nass: 0.15 }, art: { feder: 0.35, tempo: 0.7, zuck: 0.18 },
});
/** Der Kriecher: zu viele dünne Glieder an einem flachen Leib, das Gesicht verkehrt herum. Wände und Decken sind ihm gleich. */
export const KRIECHER = pruefe({
  name: 'Kriecher', rumpf: { lang: 1.25, dick: 0.14, profil: [0.35, 0.72, 0.6, 0.86, 0.66, 1, 0.55], flach: 1.6, auf: 0, bogen: -0.12, hoch: 0.4, weich: 0.45 },
  kopf: { frei: 1, hals: 1.1, halsdick: 0.4, gross: 0.17, lang: 1.2, spitz: 0.1, vor: 0.75, heb: 0, schaedel: 0.5 }, augen: { zahl: 6, gross: 0.24, weit: 0.42, hoch: -0.35, vorn: 0.8, heraus: 0.5, iris: 0.4, schlitz: 0, lid: 0, schein: 0.9, farbe: [0.7, 0.62, 0.5], grund: [0.01, 0.006, 0.006] }, mund: { art: 'maul', gross: 1.9, laune: -0.8 },
  glieder: [{ rolle: 'bein', ordnung: 'paare', zahl: 10, ansatz: 0.1, spanne: 0.92, seite: 0.56, lang: 1.55, dick: 0.036, spitz: 0.35, muskel: 0.25, knick: 0.2, steif: 1, sohle: 0.03, spreiz: 1, ende: 'finger', zehen: 2.8, ton: 0.6 }],
  haut: { grund: [0.45, 0.37, 0.31], zweit: [0.19, 0.14, 0.12], bauch: [0.52, 0.43, 0.36], licht: [0.6, 0.5, 0.4], verlauf: 0.8, zellen: 0.12, streifen: 0.12, punkte: 0, linien: 0, durch: 0.6, schiller: 0, leucht: 0, rau: 0.6, mass: 0.5, warzig: 0.5, alt: 1, rippen: 0.75, nass: 0.85 }, art: { feder: 0.3, tempo: 1.35, zuck: 0.6 },
});
/** Das Spiegelbild: Es will die Krake sein, die man selbst ist. Sieben Arme, die Augen zu weit offen, das Lächeln am falschen Ort. */
export const SPIEGELBILD = pruefe({
  ...KRAKE, name: 'Spiegelbild', rumpf: { ...KRAKE.rumpf, lang: 2.5, dick: 0.262, profil: [0.8, 0.9, 1, 0.86, 0.92, 0.7, 0.3], flach: 0.92, bogen: -0.35, hoch: 0.56 }, augen: { ...KRAKE.augen, gross: 0.5, weit: 0.62, hoch: 0.1, vorn: 1, heraus: 0.42, iris: 0.4, schlitz: 0, lid: 0, sterne: 0, schein: 0.08, pup: 0.34, farbe: [0.4, 0.37, 0.31], grund: [0.5, 0.45, 0.38] },
  mund: { art: 'maul', gross: 2.2, laune: 0.9 }, ohren: { ...KRAKE.ohren, lang: 0.8, breit: 0.7, haeng: 0.75 }, glieder: [{ ...KRAKE.glieder[0], zahl: 7, lang: 3.9, dick: 0.17, sohle: 0.34, haut: 0.2, saum: 1, roll: 0.35, ton: 0.4 }],
  haut: { ...KRAKE.haut, grund: [0.5, 0.44, 0.39], zweit: [0.21, 0.17, 0.16], bauch: [0.58, 0.5, 0.44], licht: [0.55, 0.05, 0.04], zellen: 0.4, punkte: 0.12, linien: 0.4, durch: 0.75, schiller: 0, leucht: 0.35, rau: 0.6, warzig: 0.7, alt: 0.85, nass: 0.7 }, art: { feder: 0.5, tempo: 0.8, zuck: 0.5 },
});
export const VERWORFENE = { lauscher: LAUSCHER, langbein: LANGBEIN, kriecher: KRIECHER, spiegelbild: SPIEGELBILD };
