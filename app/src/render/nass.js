// Nässe: was Regen und Brandung mit einer Oberfläche machen, für alle Stoffe dieselbe Rechnung.
//
// Zwei Dinge geschehen, und sie sehen verschieden aus. Poriges saugt sich voll und wird dunkler, bleibt aber matt; poliertes Gestein und Metall ändern ihre Farbe
// kaum. Und es bildet sich ein Wasserfilm: Er füllt die feinen Unebenheiten, darum spiegelt eine nasse Kante den Himmel eng, während trockener Stein ihn
// breit streut. In Fugen und Mulden steht das Wasser und wird fast zum Spiegel, von Wänden läuft es ab.
//
// Am Meer kommt der Saum dazu: Bis zur Wellenhöhe ist alles nass und der Film kommt und geht mit den Wellen, darüber liegt die Spritzzone, in der
// zuerst die Kanten trocknen und zuletzt die Fugen. Unter dem Spiegel glänzt nichts: Dort gibt es keinen Rand zwischen Luft und Wasser. Und wo keine
// Welle mehr hinreicht, ist der Stein auch nicht mehr dunkel vor Nässe, sondern hat die Farbe, die ihm das Wasser lässt (atmosphere.js).
//
// Benutzung (nur in Stoffen, die durch patchMaterial gehen, denn uWet, uTime und uNass kommen von dort): NASS_GLSL in fragmentPars aufnehmen, dann
//   vec3 w = nass(vTerraWPos.y - uNass.x, N.y, hohl, korn, rauheit); farbe *= w.x; rauheit = w.y;          // w.z: Wasserfilm 0…1, etwa um Relief zu glätten
// Kosten: kein Texturabruf, rund 45 Rechenschritte.

export const NASS_GLSL = /* glsl */ `
#ifndef TERRA_NASS
#define TERRA_NASS
uniform vec4 uNass;          // das Meer: Spiegel [m], so hoch schlagen die Wellen [m], 1 = es gibt eines
// So hoch reicht die Welle an dieser Stelle gerade [m]: Sie läuft auf und zieht sich zurück
float nassWelle(float korn) { return uNass.y * (0.66 + 0.34 * sin(uTime * 0.55 + korn * 5.0)); }
// hoehe: über dem Wasserspiegel [m] · oben: Normale nach oben, 1 waagrecht … 0 Wand · hohl: 0 Kante … 1 Fuge oder Mulde · korn: Rauschen 0…1 an dieser Stelle, damit
// der Saum nicht wie mit dem Lineal gezogen ist · rauheit: die des trockenen Stoffs; je rauer, desto poriger
// → x: Faktor auf die Farbe, y: Rauheit, z: Wasserfilm 0…1
vec3 nass(float hoehe, float oben, float hohl, float korn, float rauheit) {
  float o = clamp(oben, 0.0, 1.0), satt = uWet * mix(0.55, 1.0, o), film = uWet * clamp(o * (0.3 + 0.85 * hohl) + 0.3 * hohl + 0.25 * (korn - 0.5), 0.0, 1.0);
  if (uNass.z > 0.5 && hoehe < uNass.y * 3.0) {
    float s = hoehe + (korn - 0.5) * 0.7 * uNass.y - 0.35 * hohl * uNass.y, lauf = nassWelle(korn), saum = 1.0 - smoothstep(lauf * 0.6, lauf, s), spritz = 1.0 - smoothstep(uNass.y * 0.9, uNass.y * 2.1, s);
    satt = max(satt, max(saum, 0.9 * spritz)); film = max(film, max(saum * mix(0.75, 1.0, max(o, hohl)), spritz * (0.2 + 0.6 * hohl)));
  }
  float luft = uNass.z > 0.5 ? smoothstep(-0.12, 0.03, hoehe) : 1.0; film *= luft; if (uNass.z > 0.5) satt *= 1.0 - 0.75 * smoothstep(0.9, 2.4, -hoehe);
  float poren = smoothstep(0.25, 0.85, rauheit);
  return vec3(mix(1.0, 0.5, satt * poren), mix(mix(rauheit, rauheit * 0.7, satt * luft), mix(0.17, 0.07, hohl), film), film);
}
#endif
`;

/** Schaum: große Fetzen, darin ein Netz aus Blasen, darin (bis zwölf Meter) die Blasen selbst. f: wie viel davon hier liegt, l: Abstand [m] → Deckkraft */
export const SCHAUM_GLSL = /* glsl */ `
float gwSchaum(vec2 p, float f, float l) {
  vec2 q = p * 2.1; float n = 1.0 - abs(terraNoise(q) + terraNoise(q * 2.3 + 7.3) - 1.0) * 1.9, w = 0.10; q = vec2(0.8 * p.x - 0.6 * p.y, 0.6 * p.x + 0.8 * p.y) * 8.3; float b = 1.0 - abs(terraNoise(q) + terraNoise(q * 1.9 + 3.7) - 1.0) * 1.9; n = n * 0.62 + b * 0.42;
  if (l < 12.0) { float k = 1.0 - smoothstep(5.0, 12.0, l), c = 1.0 - abs(terraNoise(q * 4.1 + 1.3) + terraNoise(q * 6.7 - 5.1) - 1.0) * 2.0; n += (c - 0.55) * 0.22 * k; w = mix(w, 0.06, k); }
  return f * mix(smoothstep(0.80 - 0.56 * f - w, 0.94 - 0.42 * f + w, n), 1.0, smoothstep(35.0, 90.0, l));
}
`;
