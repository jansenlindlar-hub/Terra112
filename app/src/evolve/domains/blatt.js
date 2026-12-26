// Blätter und Blüten, wie man sie sieht: Netz und Angaben, aus denen die Grafikkarte einen runden Umriss, Adern und Zeichnung rechnet.
//
// Das Wuchsprogramm (form.js) legt fest, wo ein Blatt sitzt, wohin es zeigt, wie lang, breit, spitz und gezähnt es ist und welche Farbe es hat. Daran ändert sich hier
// nichts, und das Urteil von GENESIS sieht weiter die einfachen Vielecke aus form.js. Nur die Anzeige bekommt dieses Netz: Ein Blatt ist darin ein Streifen, der seinen
// Umriss knapp umschließt – einlagig, weil der Stoff beide Seiten zeichnet. Das spart gegenüber dem Vieleck mit Vorder- und Rückseite rund die Hälfte der Dreiecke und
// der doppelt gemalten Bildpunkte.
//
// Jede Ecke trägt vier Zahlen (0…255): Stelle längs · Stelle quer · Art und Kante · Spitze und Zufall. Entziffert werden sie in features/genesis/laub.js. Art: 0 Holz,
// 1 Blütenblatt, 2 Spreite (ein einzelnes Blatt), 3 Zweig (ein Bild mit vielen kleinen Blättern, für alles, was zu groß für ein Blatt ist).
//
// Reine Rechnung ohne three.js; läuft auch in Tests.

export const BLUETE = 1, SPREITE = 2, ZWEIG = 3;
const { sin, sqrt, max, min, PI, floor, round, exp } = Math, klemm = (x, a, b) => (x < a ? a : x > b ? b : x);

/** Halbe Breite eines Blatts, größte Breite 1, an der Stelle t von 0 (Ansatz) bis 1 (Spitze). spitz: 0…15. Zwilling von gwBlatt (features/genesis/laub.js), ohne die Zähne */
export function umriss(t, art, spitz) { if (art === SPREITE) return max(0, sin(PI * t ** (0.6 + 0.06 * spitz))) ** 0.8; const g = min(1, t / 0.55); return sqrt(max(0, sin(PI * t ** (0.9 + 0.05 * spitz)))) * (0.5 + 0.5 * g * g * (3 - 2 * g)); }          // Blütenblätter sind am Grund schmal, oben breit und rund

const HUELLE = new Map();
/** Halbe Breiten eines Streifens mit r Abschnitten, der den Umriss überall umschließt. Wo er schneidet, rückt vor allem das schmalere Ende hinaus: So bleibt er knapp, und es werden wenige leere Bildpunkte gemalt */
export function huelle(art, spitz, r) {
  const key = (art === SPREITE ? 1000 : 0) + spitz * 10 + r; let H = HUELLE.get(key); if (H) return H; H = new Float64Array(r + 1); for (let i = 0; i <= r; i++) H[i] = umriss(i / r, art, spitz);
  const fehlt = (i) => { let d = 0; for (let j = 0; j <= 24; j++) { const f = j / 24; d = max(d, umriss((i + f) / r, art, spitz) - (H[i] * (1 - f) + H[i + 1] * f)); } return d; };
  for (let n = 0; n < 40; n++) for (let i = 0; i < r; i++) { const d = fehlt(i); if (d > 0) { const k = H[i] < H[i + 1] ? i : i + 1, g = 2 * i + 1 - k; H[k] += d * 0.9; H[g] = min(1.12, H[g] + d * 0.25); } } for (let i = 0; i < r; i++) { const d = fehlt(i); H[i] += d; H[i + 1] += d; }
  for (let i = 0; i <= r; i++) H[i] = min(1.2, H[i] + 0.02); HUELLE.set(key, H); return H;
}

/** Angabe eines Zweigs. k: Kachel des Bilds (features/genesis/laub.js), fern: ein ganzer Ast statt des Zweigs, für große Tafeln */
export const zweig = (k, zufall, fern) => k * 8 + (fern ? 2 : 0) + (zufall * 7 % 1 > 0.5 ? 1 : 0);
/** So lang wird ein einzelnes Blatt an einer Pflanze dieser Höhe [m]: an Kräutern eine Spanne und mehr, an Bäumen eine Hand */
export const handlang = (hoehe) => 0.17 + 0.26 * exp(-hoehe / 2.2);
/**
 * Was ist dieses Blatt? Es zählt nur, was das Erbgut hergibt: Größe, Verhältnis der Seiten, Spitze, Zahnung – und wie viele es davon gibt. Wer hundert halbmeterlange Blätter trägt, trägt Zweige; wer vier
 * trägt, hat eben große Blätter, wie eine Banane, und ein Schopf aus Schwertern ist eine Lilie.
 * hoehe: der Pflanze [m], lang: des Blatts [m], schmal: Breite durch Länge, viele: Zahl der Laubblätter, die länger sind als eine Hand
 * fern: grobes Netz mit vergrößerten Blättern
 * @returns {object} { art, rest: 0…63 } – bei Zweigen Kachel · 8 und die Angaben aus zweig(), sonst die Kante
 */
export function deute({ bluete, hoehe, lang, schmal, kante, spitz, zufall, viele = 999, fern = false }) {
  const rand = round(63 * klemm(kante, 0, 1)); if (bluete) return { art: BLUETE, rest: rand }; if (lang <= handlang(hoehe) || viele < (hoehe < 4 ? 60 : 28)) return { art: SPREITE, rest: rand };
  const k = schmal < 0.13 ? 5 : schmal < 0.22 ? (spitz > 7 ? 2 : 4) : kante > 0.62 ? 7 : kante > 0.4 ? 6 : spitz < 6 ? 1 : 0; return { art: ZWEIG, rest: zweig(k, zufall, fern) };
}
/** Verpackt die Angaben einer Ecke. t längs, u quer (−1.2 … 1.2) */
export function packe(B, i, t, u, art, rest, spitz, zufall) { const o = i * 4; B[o] = round(255 * klemm(t, 0, 1)); B[o + 1] = round(255 * (0.5 + u * 0.4)); B[o + 2] = art * 64 + rest; B[o + 3] = spitz * 16 + floor(15.99 * zufall); }
/** Feinheit eines Blatts, 0 … 5: Abschnitte des Streifens (ab vier mit Falte in der Mitte) und seine Dreiecke. Große Blätter kosten so viel wie das Vieleck in form.js, kleine die Hälfte */
export const ABSCHNITTE = [0, 1, 2, 4, 6, 8], DREIECKE = [0, 2, 4, 16, 24, 32];
