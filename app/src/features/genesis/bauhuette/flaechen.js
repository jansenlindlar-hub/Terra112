// Fotografierte Oberflächen: Leder, Lack, Leinen, Backstein, Riffelblech, Brokat … (assets/library/flaechen, Liste in flaechen_liste.js).
//
// In einem Netz steht als Kennzahl einer Oberfläche nur eine kleine Zahl (FL in werkzeug.js, unter 64). Die Fotos sind viel mehr. Darum führt jeder Baukasten seine
// eigene Palette: Was ein Rezept als 1000 + Nummer nennt, bekommt beim Bauen einen von neunzehn Plätzen (45 … 63), und das fertige Netz bringt die Palette mit.
// Der Schattierer liest zu jedem Platz, wo das Bild liegt, wie groß eine Kachel ist und wie sich die Oberfläche verhält (flaechenstapel.js, oberflaeche.js).
//
// Läuft auch im Rechenfaden: hier steht nichts, was eine Grafikkarte braucht.

import { FLAECHEN } from './flaechen_liste.js';

export const PLATZ_AB = 45, PLAETZE = 19, ZWEI = 256;
export const FLAECHE_NR = Object.fromEntries(FLAECHEN.map((f, i) => [f[0], i]));
/** Kennzahl für Rezepte. zwei: dünn, von beiden Seiten zu sehen, bewegt sich im Wind. Fehlt das Foto, bleibt es bei Farbe (25) */
export const flaeche = (name, zwei = false) => (FLAECHE_NR[name] === undefined ? (zwei ? 33 : 25) : 1000 + FLAECHE_NR[name] + (zwei ? ZWEI : 0));
const L = (l) => FLAECHEN[(l - 1000) & 255];
/** 0 Stein · 1 Holz · 2 Metall · 3 Stoff · 4 glatt · 5 Boden · 6 lackiert · 7 Papier */
export const artVon = (l) => (l > 999 ? (L(l)?.[2] ?? 0) : -1);
/** Mittlere Farbe des Fotos: So sieht es aus, wenn niemand eine andere Farbe wünscht */
export const mittelVon = (name) => FLAECHEN[FLAECHE_NR[name]]?.[5] || [0.4, 0.4, 0.4];
/** Eine Kennzahl aus einem Rezept wird zum Platz in der Palette dieses Baukastens. grob: aus der Ferne genügt die Farbe */
export function platzFuer(K, l) { const nr = l - 1000; if (K.fein < 0.25) return nr >= ZWEI ? 33 : artVon(l) === 2 ? 22 : 25; const P = (K.pal ||= []); let k = P.indexOf(nr); if (k < 0) { if (P.length >= PLAETZE) return nr >= ZWEI ? 33 : 25; k = P.push(nr) - 1; } return PLATZ_AB + k; }
/** Ist dieser Platz dünn und von beiden Seiten zu sehen? */
export const zweiseitig = (K, l) => l >= PLATZ_AB && (K.pal?.[l - PLATZ_AB] ?? 0) >= ZWEI;
