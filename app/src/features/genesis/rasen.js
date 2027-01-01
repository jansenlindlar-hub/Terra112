// Was um die Füße wächst: Gras, Blumen, Farne, Steine, Schilf und Seerosen.
//
// Die Arten von GENESIS (flora.js) sind Persönlichkeiten; sie stehen einzeln. Damit sie irgendwo stehen und nicht auf einem
// Tuch, braucht es das Gewöhnliche: Halme zu Tausenden, durch die der Wind geht, Blütenteppiche, Farn in den Senken, Schilf am
// Ufer. Farbe und Ort kommen aus demselben Klang und denselben Masken wie der Boden darunter (boden.js), darum hat die Wiese
// keinen Rand: Wo die Halme aufhören, geht ihre Farbe im Boden weiter.
//
// Gesät wird in Feldern von acht Metern, aus fester Zufallsfolge – dieselbe Stelle trägt immer dasselbe Gras. Die Folge ist so
// geordnet, dass jeder Anfang davon gleichmäßig verteilt ist: In der Ferne genügt ein Bruchteil der Büschel, breiter gezeichnet.
// Wer an die Grenze kommt, wächst langsam heraus, statt zu erscheinen.
//
// Gezeichnet wird je Sorte mit einem einzigen Befehl. Bei jeder Drehung werden nur die Felder im Bild zusammenkopiert.

import * as THREE from '../../../vendor/three.min.js';
import { base, isPBR } from '../../render/materials/common.js';
import { KORN, bodenU, maske, wiesenfarbe } from './boden.js';
import { LAGE, bodenFotoU } from './bodenfotos.js';
import { BOE_GLSL, RAUSCH_GLSL, gewand, lage } from './stoff.js';
import { wald } from './haine.js';
import { LAUB_ORT_GLSL, laubU } from './laub.js';

const Z = 8, SCHRITT = 12, VOLL = 560, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), glatt = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, bruch = (x) => x - Math.floor(x);
const streu = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/**
 * Was in den besonderen Orten den Boden deckt: [wie dicht, wie hoch, wie sehr die Spitzen die Farbe des Musters tragen]. Mit denselben
 * Halmen wird daraus in der Zukunft ein Teppich aus Lichtfasern, in der Glut stehen Funken auf verkohlten Stoppeln, versunkene Orte
 * haben Tang, das Eis trägt Reif. Leuchtet das Muster eines Orts, leuchten seine Spitzen mit
 */
const GRAS_IM = { eden: [1, 1, 0.3], fantasie: [0.85, 1.1, 0.6], samt: [0.9, 0.9, 0.7], spielzeug: [0.9, 0.7, 0.55], stille: [0.35, 0.5, 0.3], ruine: [1, 1.2, 0.08], horror: [0.5, 1.7, 0.14], versunken: [0.8, 1.6, 0.4], fieber: [0.8, 1.2, 0.8], uhrwerk: [0.3, 0.35, 0.5], zukunft: [0.6, 0.55, 0.97], kosmos: [0.45, 0.5, 0.9], eis: [0.4, 0.4, 0.6], glut: [0.28, 0.35, 0.85] }, GRAS_SONST = [0.4, 0.8, 0.3];

// ──────────────────────────────────────────────────────────────────── Formen ──

/** Ein Netz aus Streifen: P Mittellinie (Höhe 1), S: Seite x, z, Lage im Halm 0…1, Wurf. In der Normalen, die der Zeichner ohnehin selbst rechnet, reist mit: linke oder rechte Kante (−1, 1), Art der Form (2: aus der Nähe), ab wo der Halm wächst (0 immer, 1 ab 14 m, 2 ab 7 m) */
class Form { constructor() { this.p = []; this.s = []; this.i = []; this.e = []; } get n() { return this.p.length / 3; } punkt(x, y, z, sx, sz, t, w, e = 0, art = 1, ab = 0) { this.p.push(x, y, z); this.s.push(sx, sz, t, w); this.e.push(e, art, ab); return this.n - 1; } geo() { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.e, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(this.s, 4)); g.setIndex(this.i); g.instanceCount = 0; return g; } }
/**
 * Büschel aus Halmen. n: Halme, m: Glieder je Halm, b: halbe Breite, r: Radius des Büschels. Ein Halm kommt schmal aus der Scheide, ist nach einem Drittel am breitesten und läuft lang aus;
 * die meisten stehen, einer von fünf hängt über. Die ersten zwölf Halme sind in jeder Form dieselben, die nächsten acht in den beiden nahen: Wer auf ein Büschel zugeht, sieht neue Halme
 * dazwischen herauswachsen, und keiner springt
 */
const GRUPPE = [[0, 12, 0], [12, 20, 1], [20, 999, 2]];
function bueschel(n, m, b, r, wurf = 1, art = 1) {
  const F = new Form(); for (let k = 0; k < n; k++) {
    const [von, bis, ab] = GRUPPE.find((g) => k < g[1]), zahl = Math.min(bis, n < 12 ? 12 : n) - von, a = k * 2.399963 + wurf, q = r * Math.sqrt((k - von + 0.4) / zahl), x0 = Math.cos(a) * q, z0 = Math.sin(a) * q, w = bruch(k * 0.618 + wurf * 0.31), kurz = ab && k % 2, h = (0.62 + 0.38 * w) * (kurz ? 0.6 : 1), hang = bruch(k * 0.754 + 0.2), neig = 0.12 + 0.3 * hang + (hang > 0.8 ? 0.3 : 0), c = a + (w - 0.5) * 1.6, sx = -Math.sin(c) * b, sz = Math.cos(c) * b; let v = null;
    for (let i = 0; i <= m; i++) { const t = m > 2 ? (i / m) ** 0.9 : i / m, y = h * t * (1 - 0.13 * t * t * neig * 2 - (hang > 0.8 ? 0.16 * t * t * t : 0)), l = neig * h * t * t, x = x0 + Math.cos(c) * l, z = z0 + Math.sin(c) * l, br = i === m ? 0 : m > 1 ? (0.5 + 0.5 * Math.min(1, t / 0.28)) * (1 - 0.62 * t ** 2.2) : 1; if (i === m) { const e = F.punkt(x, y, z, 0, 0, t, w, 0, art, ab); F.i.push(v[0], v[1], e); } else { const e = [F.punkt(x, y, z, -sx * br, -sz * br, t, w, -1, art, ab), F.punkt(x, y, z, sx * br, sz * br, t, w, 1, art, ab)]; if (v) F.i.push(v[0], v[1], e[0], v[1], e[1], e[0]); v = e; } }
  } return F.geo();
}
/** Unterwuchs: kurze, gebogene Halme dicht an dicht. Er wächst aus denselben Büscheln wie das hohe Gras und schließt rund um die Füße den Boden; weiter weg übernimmt die Farbe der Wiese */
function unterwuchs(n, b, r) {
  const F = new Form(); for (let k = 0; k < n; k++) {
    const a = k * 2.399963 + 0.7, q = r * Math.sqrt((k + 0.5) / n), x0 = Math.cos(a) * q, z0 = Math.sin(a) * q, w = bruch(k * 0.618 + 0.13), h = 0.24 + 0.3 * bruch(k * 0.754 + 0.4), c = a * 1.7 + w * 6.28, l = h * (0.3 + 0.7 * w), sx = -Math.sin(c) * b, sz = Math.cos(c) * b; let v = null;
    for (const [t, br] of [[0, 0.7], [0.5, 1], [1, 0]]) { const x = x0 + Math.cos(c) * l * t * t, z = z0 + Math.sin(c) * l * t * t, y = h * (t - 0.2 * w * t * t); if (!br) { const e = F.punkt(x, y, z, 0, 0, 0.78 * t, w, 0, 2, 2); F.i.push(v[0], v[1], e); } else { const e = [F.punkt(x, y, z, -sx * br, -sz * br, 0.78 * t, w, -1, 2, 2), F.punkt(x, y, z, sx * br, sz * br, 0.78 * t, w, 1, 2, 2)]; if (v) F.i.push(v[0], v[1], e[0], v[1], e[1], e[0]); v = e; } }
  } return F.geo();
}
/**
 * Blume: Stiel mit zwei Blättern, Blütenblätter, Mitte. aS: Seite x, z, Teil (0 Stiel, 1 Blütenblatt, 2 Mitte, 3 Laubblatt) + Lage, bei Blättern der Abstand von der Mittellinie. Ein Blatt ist ein Streifen aus wenigen
 * Trapezen, der sich mit der Schale der Blüte biegt; rund schneidet es erst der Bildpunkt (BLUETE), und dort bekommt es auch die Zeichnung eines echten Blütenblatts.
 * art: 0 fünf breite Blütenblätter (Storchschnabel, Sauerklee), 1 Margerite (viele schmale, hohe gelbe Mitte), 2 Mohn (vier große, die sich überlappen)
 */
function blume(art) {
  const F = new Form(), b = 0.011, [blaetter, breit, ringe, G] = [[5, 1.12, 1, 0.8], [15, 0.36, 1, 0.74], [4, 1.5, 1, 1]][art]; const u = F.punkt(0, 0, 0, -b, 0, 0, 0), v = F.punkt(0, 0, 0, b, 0, 0, 0), o = F.punkt(0, 1, 0, 0, 0, 0.99, 0); F.i.push(u, v, o);
  for (let k = 0; k < blaetter * ringe; k++) { const a = ((k + 0.5 * Math.floor(k / blaetter)) / blaetter) * 6.28319, c = Math.cos(a), s = Math.sin(a), M = art === 1 ? 2 : 3; let vor = null; for (let i = 0; i <= M; i++) { const t = i / M, r = 0.06 + 1.0 * t, q = breit * (0.14 + 0.36 * Math.min(1, t * 1.6)), hoch = (k & 1) * 0.03, e = [-1, 1].map((d) => F.punkt((c * r - s * q * d) * G, hoch, (s * r + c * q * d) * G, 0, 0, 1 + t * 0.99, d * (0.14 + 0.36 * Math.min(1, t * 1.6)))); if (vor) F.i.push(vor[0], vor[1], e[1], vor[0], e[1], e[0]); vor = e; } }
  { const R0 = [0.12, 0.23, 0.13][art], H = [0.1, 0.13, 0.2][art], m = F.punkt(0, H, 0, 0, 0, 2.5, 0), R = []; for (let k = 0; k < 8; k++) R.push(F.punkt(Math.cos(k * 0.7854) * R0, 0.03, Math.sin(k * 0.7854) * R0, 0, 0, 2.1, 0)); for (let k = 0; k < 8; k++) F.i.push(m, R[(k + 1) % 8], R[k]); }
  for (const [h, w, l] of [[0.16, 0.4, 0.34], [0.34, 2.9, 0.27], [0.5, 5.0, 0.2]]) { const c = Math.cos(w), s = Math.sin(w); let vor = null; for (let i = 0; i <= 2; i++) { const t = i / 2, q = 0.085, y = h + l * (0.75 * t - 0.42 * t * t), r = l * t, e = [-1, 1].map((d) => F.punkt(c * r - s * q * d, y, s * r + c * q * d, 0, 0, 3 + t * 0.99, d * 0.5)); if (vor) F.i.push(vor[0], vor[1], e[1], vor[0], e[1], e[0]); vor = e; } }
  return F.geo();
}
/** Farn: gebogene Wedel. Jeder ist ein Streifen mit Falte in der Mitte und trägt das Bild eines Wedels (laub.js, Kachel 7). aS.x: Stelle quer */
function farn(wedel, glieder) {
  const F = new Form(); for (let k = 0; k < wedel; k++) {
    const a = k * 2.399963, w = bruch(k * 0.618), l = 0.75 + 0.35 * w, hoch = 0.95 - 0.4 * bruch(k * 0.37), c = Math.cos(a), s = Math.sin(a), at = (t) => [c * l * (0.05 + 0.95 * t) * (0.55 + 0.45 * t), hoch * (1.75 * t - 1.28 * t * t), s * l * (0.05 + 0.95 * t) * (0.55 + 0.45 * t)]; let v = null;
    for (let i = 0; i <= glieder; i++) { const t = i / glieder, p = at(t), b = 0.3, R = [-1, 0, 1].map((e) => F.punkt(p[0] - s * e * b, p[1] - Math.abs(e) * b * 0.3, p[2] + c * e * b, e, 0, t, w)); if (v) for (const e of [0, 1]) F.i.push(v[e], R[e], v[e + 1], v[e + 1], R[e], R[e + 1]); v = R; }
  } return F.geo();
}
/** Seerosen: drei Blätter auf dem Wasser, eine Blüte darüber. aS.xy: Stelle im Blatt (Halbmesser 1) oder im Blütenblatt (längs, quer), z: 0 Blatt, 1 Blüte + Lage. Rund wird beides im Bildpunkt */
function seerose() {
  const F = new Form(); for (const [x, z, g, w] of [[0, 0, 1, 0.3], [1.35, 0.5, 0.78, 0.7], [-0.5, 1.3, 0.62, 0.5]]) { const m = F.punkt(x, 0, z, 0, 0, 0, w), R = []; for (let k = 0; k <= 9; k++) { const a = 0.24 + (k / 9) * 5.8 + w * 9, r = 1.06; R.push(F.punkt(x + Math.cos(a) * g * r, 0.027, z + Math.sin(a) * g * r, Math.cos(a) * r, Math.sin(a) * r, 0.8, w)); } for (let k = 0; k < 9; k++) F.i.push(m, R[k + 1], R[k]); }
  for (let e = 0; e < 2; e++) for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.28319 + e * 0.45, r = 0.52 - e * 0.17, h = 0.21 + e * 0.17, C = Math.cos(a), S = Math.sin(a), P = [[0.04, -0.1], [0.04, 0.1], [1.06, 0.5], [1.06, -0.5]].map(([l, q]) => F.punkt(0.45 + (C * l - S * q) * r, 0.03 + h * l * l, 0.5 + (S * l + C * q) * r, l, q, 1 + Math.min(0.95, l * 0.9), a)); F.i.push(P[0], P[2], P[1], P[0], P[3], P[2]); } return F.geo();
}
/** Stein: wie gebrochen, nicht wie gerollt. Aus einer Kugel schneiden zufällige Ebenen Flächen heraus, die Kanten sind gestoßen, dazu grobe Beulen. aS.xyz: seine Normale */
function stein(saat = 3) {
  const k = new THREE.IcosahedronGeometry(1, 3), P = k.attributes.position, F = new Form(), nr = new Map(), E = []; for (let i = 0; i < 15; i++) { const y = 1 - (2 * (i + 0.5)) / 15, r = Math.sqrt(1 - y * y), a = i * 2.399963 + saat; E.push([Math.cos(a) * r + 0.24 * (streu(i, saat, 1) - 0.5), y, Math.sin(a) * r + 0.24 * (streu(i, saat, 2) - 0.5), 0.7 + 0.26 * streu(i, saat, 3)]); } for (const e of E) { const l = Math.hypot(e[0], e[1], e[2]); e[0] /= l; e[1] /= l; e[2] /= l; }
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`; let j = nr.get(key); if (j === undefined) { let su = 0; for (const e of E) { const c = x * e[0] + y * e[1] + z * e[2]; if (c > 0.05) su += (c / e[3]) ** 22; } const d = su ** (-1 / 22) * (1 + 0.035 * Math.sin(x * 9 + z * 5) * Math.sin(y * 8 + x * 3) + 0.05 * Math.sin(x * 3.1 + 1) * Math.sin(z * 3.7 + y * 2)); j = F.punkt(x * d, Math.max(-0.35, y * d * 0.78), z * d, 0, 0, 0, 0); nr.set(key, j); } F.i.push(j); }
  const N = new Float32Array(F.p.length); for (let i = 0; i < F.i.length; i += 3) { const [a, b, c] = [F.i[i] * 3, F.i[i + 1] * 3, F.i[i + 2] * 3], p = F.p, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (const q of [a, b, c]) for (let e = 0; e < 3; e++) N[q + e] += n[e]; }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; for (let e = 0; e < 3; e++) F.s[(i / 3) * 4 + e] = N[i + e] / l; } return F.geo();
}

// ─────────────────────────────────────────────────────────────────── Shader ──

/** Stein: dasselbe Gestein wie der Fels dieser Welt, je Stein eines von beiden; oben Moos, unten Erde */
const STEIN_F = /* glsl */ `
vec3 stF = vF.rgb * (0.7 + 0.42 * vT); tRough = 0.86; gwSpec = 0.5; tSkyVis = 0.45 + 0.55 * vT;
#ifdef GW_FOTO
if (uFo > 0.01) { float s = 2.6 / clamp(vB.y * 2.0, 0.5, 2.0); vec3 sN = normalize(vTerraN), sP = vTerraWPos * s + vB.x * 7.0, d1 = dFdx(vTerraWPos) * s, d2 = dFdy(vTerraWPos) * s; gwWand(fract(vB.x * 3.7) < 0.5 ? ${LAGE.fels} : ${LAGE.fels2}, 1.0, stF, 0.6, sP, sN, d1, d2, 0.0, 1.0 - smoothstep(3.0, 9.0, length(vTerraWPos - cameraPosition))); vec3 c = gwFar / max(gwSum, 1e-4); stF = mix(stF, c, uFo); tNormalW = gwNrm / max(gwSum, 1e-4) * uFo * 0.8; tRough = mix(tRough, clamp(gwRgh / max(gwSum, 1e-4), 0.4, 1.0), uFo); }
#else
tNormalW = 0.35 * (vec3(terraNoise(vTerraWPos.xz * 9.0), 0.5, terraNoise(vTerraWPos.zy * 9.0 + 3.0)) - 0.5);
#endif
{ float m = vF.a * smoothstep(0.35, 0.65, terraNoise(vTerraWPos.xz * 11.0) * 0.6 + terraNoise(vTerraWPos.zx * 27.0) * 0.4 + 0.25 * vF.a); stF = mix(stF, vec3(0.075, 0.105, 0.018) * (0.7 + 0.7 * terraNoise(vTerraWPos.xz * 60.0)), 0.85 * m); tRough = mix(tRough, 0.95, m); }
diffuseColor.rgb *= stF;
`;

const KOPF = /* glsl */ `
attribute vec4 aO, aP, aC, aS;            // Ort, Größe · Drehung, Hang x, z, Rang · Farbe, Sorte · siehe Form
uniform vec4 uWeit, uOrtM[4]; uniform float uTime, uWind, uNight; uniform vec3 uKl[10];
varying vec4 vF; varying float vT; varying vec3 vB; vec3 gwPos;
${RAUSCH_GLSL}${BOE_GLSL}
float gwDa(float d, float rang) { float n = clamp(1.06 * exp(-d / uWeit.x), uWeit.y, 1.0); return smoothstep(n, n * 0.68, rang) * (1.0 - smoothstep(uWeit.z * 0.78, uWeit.z, d)); }
vec2 gwDreh(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(p.x * c + p.y * s, p.y * c - p.x * s); }
`;
const HALM_N = /* glsl */ `
float gwD = length(aO.xyz - cameraPosition), da = gwDa(gwD, aP.w) * (normal.z < 0.5 ? 1.0 : normal.z < 1.5 ? smoothstep(14.5, 11.5, gwD) : smoothstep(7.3, 5.0, gwD));
float h = aO.w * da, t = aS.z, breit = da * mix(1.0, uWeit.w, smoothstep(9.0, 62.0, gwD)) * (0.75 + 0.5 * aS.w) * (normal.y > 1.5 ? mix(1.0, 1.45, smoothstep(5.0, 13.0, gwD)) : 1.0);
vec3 hang = vec3(aP.y, sqrt(max(0.05, 1.0 - aP.y * aP.y - aP.z * aP.z)), aP.z);
vec2 xz = gwDreh(position.xz, aP.x) * (0.45 + 0.55 * min(h, 1.2)); float fuss = -(xz.x * hang.x + xz.y * hang.z) / hang.y; xz += gwDreh(aS.xy, aP.x) * breit;
float boe = gBoe(aO.xz, uTime), zit = sin(uTime * (2.3 + 1.7 * aS.w) + dot(aO.xz, vec2(0.9, 1.3)) + aS.w * 7.0) * (0.05 + 0.10 * boe) + 0.03; vec2 wd = vec2(0.8, 0.6) * (0.10 + 0.55 * boe) * min(uWind, 1.8) + vec2(-0.6, 0.8) * zit; float k = t * t * h;
xz += wd * k; gwPos = vec3(aO.x + xz.x, aO.y + position.y * h + fuss - dot(wd, wd) * k * 0.42, aO.z + xz.y);
vec2 quer = gwDreh(aS.xy, aP.x); float ql = length(quer); vec3 objectNormal = normalize(hang + 0.34 * vec3(gwDreh(position.xz, aP.x), 0.0).xzy * t + (ql > 1e-4 ? 0.5 / ql * vec3(quer.x, 0.0, quer.y) : vec3(0.0)));          // quer gewölbt: Jeder Halm hat eine helle und eine dunkle Seite
float so = floor(aC.w), bl = fract(aC.w); vec4 om = so > 1.5 ? uOrtM[int(so - 1.5)] : vec4(so > 0.5 ? uKl[4] : uKl[3], 0.0); vec3 fb = om.rgb;          // Spitzen: erster oder zweiter Blütenton, in den Orten die Farbe des Musters
// Unten steht jeder Halm im Schatten der anderen, an der Spitze ist er hell; hier und da ist einer trocken
 float ton = fract(aS.w * 5.1 + aP.w * 17.3); vec3 fg = aC.rgb * mix(vec3(0.40, 0.43, 0.38), mix(vec3(1.36, 1.30, 1.0), vec3(0.96, 1.0, 0.92), 0.8 * smoothstep(0.3, 0.72, (cameraPosition.y - aO.y) / max(gwD, 0.01)) * smoothstep(7.0, 20.0, gwD)), t * (0.55 + 0.45 * t)) * (0.74 + 0.46 * aS.w) * mix(vec3(0.84, 1.0, 0.94), vec3(1.2, 1.03, 0.78), ton); fg *= mix(0.42, 1.0, smoothstep(0.0, 0.2, t)); fg = mix(fg, vec3(dot(fg, vec3(0.45, 0.45, 0.1))) * vec3(1.5, 1.22, 0.66), step(0.86, fract(aS.w * 7.3 + aP.w * 3.1)) * 0.75); float sp = smoothstep(0.42, 0.86, t) * smoothstep(0.08, 0.6, bl) * step(aS.w * 0.72, bl); fg = mix(fg, fb * (0.85 + 0.3 * aS.w), sp);
float we = uNight * boe * boe * t * t; fg = mix(fg, fg * 0.6 + uKl[4] * 0.5, 0.7 * we); vF = vec4(fg, max(sp * om.w, 0.42 * we + 0.03 * uNight * t)); vT = t; vB = vec3(normal.x, t, 1.0 - smoothstep(5.0, 13.0, gwD));          // nachts läuft mit jeder Bö eine Welle aus Licht durch die Wiese
`;
const BLUME_N = /* glsl */ `
float gwD = length(aO.xyz - cameraPosition), da = gwDa(gwD, aP.w), h = aO.w * (0.35 + 0.65 * da), teil = floor(aS.z), t = fract(aS.z), form = fract(aC.w), gr = da * (0.055 + 0.05 * fract(aP.w * 91.7)) * mix(1.0, uWeit.w, smoothstep(12.0, 50.0, gwD));
float boe = gBoe(aO.xz, uTime); vec2 wd = vec2(0.8, 0.6) * (0.08 + 0.42 * boe) * min(uWind, 1.8) + vec2(-0.6, 0.8) * 0.06 * sin(uTime * 2.6 + aP.x * 9.0); vec3 kopf = vec3(wd * h, 0.0).xzy; kopf.y = h * (1.0 - 0.4 * dot(wd, wd));
vec3 hang = vec3(aP.y, sqrt(max(0.05, 1.0 - aP.y * aP.y - aP.z * aP.z)), aP.z), n = normalize(vec3(wd.x * 1.4 + 0.25 * sin(aP.x * 5.0), 1.0, wd.y * 1.4 + 0.25 * cos(aP.x * 7.0)));
if (teil > 2.5) { vec2 p = gwDreh(position.xz, aP.x) * h; float y = position.y; gwPos = aO.xyz + kopf * vec3(y * y, y, y * y) + vec3(p.x, 0.0, p.y); vF = vec4(mix(uKl[0], uKl[1], 0.55) * mix(0.7, 1.15, t), 0.0); }
else if (teil < 0.5) { vec2 s = gwDreh(aS.xy, aP.x) * da; gwPos = aO.xyz + kopf * vec3(position.y * position.y, position.y, position.y * position.y) + vec3(s.x, 0.0, s.y); vF = vec4(uKl[1] * mix(0.5, 1.0, t), 0.0); }
else { vec2 p = gwDreh(position.xz, aP.x) * gr; float r = length(position.xz), auf = teil < 1.5 ? mix(0.12, 1.25, form) * r * r : 0.0; vec3 q = vec3(p.x, 0.0, p.y) * (1.0 - 0.42 * form * r); q.y = (auf + position.y) * gr; vec3 tx = normalize(vec3(n.y, -n.x, 0.0)), tz = cross(tx, n); gwPos = aO.xyz + kopf + tx * q.x + n * q.y + tz * q.z; n = normalize(n - 0.55 * form * (tx * p.x + tz * p.y) / max(gr, 1e-3)); vF = vec4(teil < 1.5 ? aC.rgb * mix(0.62, 1.1, t) : mix(vec3(0.85, 0.62, 0.16), aC.rgb, 0.18), 1.0); }
vec3 objectNormal = normalize(mix(hang, n, 0.6)); vT = teil < 0.5 ? t * 0.6 : 1.0; vB = teil > 2.5 ? vec3(t * 1.0101, aS.w, 3.0) : teil > 0.5 && teil < 1.5 ? vec3(t * 1.0101, aS.w, 1.0 + 0.9 * fract(form * 7.0 + aP.w * 3.0)) : vec3(0.0);          // Blütenblatt: längs, quer, 1 + Gestalt
`;
const FARN_N = /* glsl */ `
float gwD = length(aO.xyz - cameraPosition), da = gwDa(gwD, aP.w), h = aO.w * da, t = aS.z; vec3 hang = vec3(aP.y, sqrt(max(0.05, 1.0 - aP.y * aP.y - aP.z * aP.z)), aP.z);
vec2 xz = gwDreh(position.xz, aP.x) * h; float boe = gBoe(aO.xz, uTime); gwPos = vec3(aO.x + xz.x, aO.y + position.y * h - (xz.x * hang.x + xz.y * hang.z) / hang.y * 0.7, aO.z + xz.y); gwPos.xz += vec2(0.8, 0.6) * (0.04 + 0.16 * boe) * t * t * h * min(uWind, 1.8); gwPos.y += 0.02 * h * sin(uTime * 1.9 + aP.x + t * 3.0) * t;
vec3 objectNormal = normalize(hang + 0.5 * vec3(xz.x, 0.0, xz.y) / max(h, 0.05)); vF = vec4(aC.rgb * mix(0.6, 1.3, t), 0.25); vT = 0.35 + 0.65 * t; vB = vec3(aS.x, t, 0.0);
`;
const STEIN_N = /* glsl */ `
float gwD = length(aO.xyz - cameraPosition), da = gwDa(gwD, aP.w); vec3 hang = vec3(aP.y, sqrt(max(0.05, 1.0 - aP.y * aP.y - aP.z * aP.z)), aP.z), p = position; p.y *= 0.7 + 0.5 * aC.w; p.xz = gwDreh(p.xz * vec2(1.0, 0.72 + 0.5 * fract(aC.w * 7.0)), aP.x); p *= aO.w * da; gwPos = aO.xyz + p; gwPos.y -= (p.x * hang.x + p.z * hang.z) / hang.y;
vec3 nq = vec3(aS.x, aS.y / (0.7 + 0.5 * aC.w), aS.z / (0.72 + 0.5 * fract(aC.w * 7.0))); nq.xz = gwDreh(nq.xz, aP.x); vec3 objectNormal = normalize(nq); float moos = smoothstep(0.5, 0.95, objectNormal.y + 0.3 * sin(gwPos.x * 3.0 + gwPos.z * 2.3)) * aC.r; vF = vec4(mix(uKl[6], uKl[5], 0.45 + 0.5 * aC.g), moos); vT = smoothstep(-0.3, 0.5, position.y); vB = vec3(aC.w, aO.w, 0.0);
`;
const SEE_N = /* glsl */ `
float gwD = length(aO.xyz - cameraPosition), da = gwDa(gwD, aP.w), t = fract(aS.z), wi = sin(uTime * 0.8 + dot(aO.xz, vec2(0.7, 0.5))); vec2 xz = gwDreh(position.xz, aP.x) * aO.w * da; gwPos = aO.xyz + vec3(xz.x, position.y * aO.w * da * (0.4 + 0.6 * da) + 0.018 * wi + 0.012 * sin(uTime * 1.3 + position.x * 3.0), xz.y);
vec3 objectNormal = normalize(vec3(0.06 * wi, 1.0, 0.05 * cos(uTime * 0.7))); vF = aS.z < 0.95 ? vec4(mix(uKl[0], uKl[1], 0.35 + 0.4 * aS.w) * mix(0.78, 1.05, t), 0.0) : vec4(mix(mix(aC.rgb, vec3(1.0, 0.86, 0.45), 0.55), aC.rgb * 1.15, smoothstep(0.0, 0.6, t)), 1.0); vT = 0.9; vB = vec3(aS.xy, aS.z < 0.95 ? 0.0 : 1.35);
`;
const GRUND = 'vec3 transformed = gwPos;\n', PARS = 'varying vec4 vF;\nvarying float vT;\nvarying vec3 vB;\n', NORMAL = 'normal = normalize(vNormal);\n';      // Halme sind von beiden Seiten gleich hell

/** Blume für die Ferne: fünf Dreiecke, aus denen derselbe Schnitt runde Blätter macht */
function stern() { const F = new Form(), m = F.punkt(0, 0, 0, 0, 0, 1, 0); for (let k = 0; k < 5; k++) { const a = k * 1.256637, c = Math.cos(a), s = Math.sin(a), p = (q) => F.punkt(c * 1.06 - s * q, 0, s * 1.06 + c * q, 0, 0, 1.99, q); F.i.push(m, p(0.62), p(-0.62)); } return F.geo(); }

/**
 * Schneidet ein Blütenblatt rund und zeichnet es: vB.x längs 0 … 1, vB.y quer, vB.z 1 + Gestalt (0 rund, 0,9 spitz). Feine Adern laufen vom Grund aus, der Saum ist heller. Ist die Blume nur noch
 * wenige Bildpunkte groß, bleibt das Trapez ganz: Sonst flimmerte die Wiese
 */
const BLUETE = /* glsl */ `
if (vB.z > 0.5) { float t = clamp(vB.x, 0.0, 1.0), sp = vB.z - 1.0; bool laub = vB.z > 2.5; float w = laub ? 0.46 * pow(max(sin(3.14159 * pow(t, 0.7)), 0.0), 0.85) : 0.47 * sqrt(max(sin(3.14159 * pow(t, 1.45 - 0.5 * sp)), 0.0)) * (0.42 + 0.58 * smoothstep(0.0, 0.5, t)) * (1.0 - 0.45 * sp * smoothstep(0.45, 1.0, t)), px = max(fwidth(vB.y), 1e-5), q = vB.y / max(w, 0.02), fein = 1.0 - smoothstep(0.06, 0.25, px);
  diffuseColor.a = mix(clamp(0.5 + (w - abs(vB.y)) / px, 0.0, 1.0), 1.0, smoothstep(0.12, 0.34, px)); vec2 o = gwBlattOrt(laub ? 4.0 : 5.0 + floor(fract(sp * 7.0) * 2.99), vec2(0.5 + 0.5 * clamp(q, -1.0, 1.0), t)); vec4 lc = texture2D(tLaub, o); vec3 fF = max(vF.rgb, vec3(0.004)); diffuseColor.rgb = mix(vec3(1.0), gwLaubTon(fF, gwLin(lc.rgb), texture2D(tLaubF, o).a) / fF, fein * step(0.5, lc.a)); }
`, SEEBLATT = /* glsl */ `
if (vB.z < 0.5) { float r = length(vB.xy), a = atan(vB.y, vB.x), px = max(fwidth(r), 1e-5); diffuseColor.a = mix(clamp(0.5 + (0.985 - r) / px, 0.0, 1.0), 1.0, smoothstep(0.12, 0.34, px)); diffuseColor.rgb *= mix(1.0, (1.0 + 0.20 * smoothstep(0.75, 1.0, abs(fract(a * 2.3873) - 0.5) * 2.0) * smoothstep(1.0, 0.2, r)) * (1.0 - 0.22 * smoothstep(0.9, 0.98, r)), 1.0 - smoothstep(0.03, 0.12, px)); }
`, WEDEL = /* glsl */ `
{ vec2 p = gwZweigOrt(7.0, vec2(0.5 + 0.494 * vB.x, 0.004 + 0.99 * vB.y)); vec4 la = texture2D(tLaub, p); diffuseColor.a = la.a; diffuseColor.rgb = gwLaubTon(diffuseColor.rgb, gwLin(la.rgb), texture2D(tLaubF, p).a); }
`;

export class Rasen {
  /** @param {object} o { scene, engine, h: (x, z) → Höhe, flora } */
  constructor({ scene, engine, h, flora }) {
    this.engine = engine; this.h = h; this.flora = flora; this.felder = new Map(); this.gruppe = new THREE.Group(); scene.add(this.gruppe); this.U = { uTime: flora.shared.uTime, uWind: flora.shared.uWind }; this.stats = { bueschel: 0, blumen: 0, rest: 0, tris: 0 }; this._at = new THREE.Vector3(1e9, 0, 0); this._dir = new THREE.Vector3(); this._last = new THREE.Vector3(); this.schmutzig = true;
    const g = engine.level === 'low' ? 0.45 : engine.level === 'high' ? 1.25 : 1; this.g = g; const S = (name, geo, max, weit, vn, farbe, mehr = {}, pars = '', mit = null) => { const n = Math.round(max * g), arr = mit?.arr || new Float32Array(n * SCHRITT), buf = mit?.buf || new THREE.InstancedInterleavedBuffer(arr, SCHRITT, 1); buf.setUsage(THREE.DynamicDrawUsage); ['aO', 'aP', 'aC'].forEach((a, i) => geo.setAttribute(a, new THREE.InterleavedBufferAttribute(buf, 4, i * 4))); const U = { ...this.U, uWeit: { value: new THREE.Vector4(...weit) }, uKl: bodenU.uKl, uOrtM: lage.orte?.uniforms.uOrtM || { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, ...mehr }, mat = gewand(base({ side: name === 'stein' ? THREE.FrontSide : THREE.DoubleSide, roughness: 0.85, ...(['blume', 'farn', 'seerose'].includes(name) ? { alphaTest: 0.42 } : {}) }), { key: `gw-${name}`, faerb: name === 'stein' ? null : name === 'halm' ? 'B' : 'P', uniforms: U, vertexPars: KOPF, vertexNormal: vn, vertexBegin: GRUND, fragmentPars: PARS + pars, fragmentColor: farbe, fragmentNormal: NORMAL }), m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.receiveShadow = true; m.visible = false; this.gruppe.add(m); return { name, geo, arr, buf, max: n, m, U, n: 0, tris: geo.index.count / 3, weit, mit }; };
    const HALM = 'float hN = 0.0; if (vB.z > 0.01) { float px = fwidth(vB.x), f = vB.z * (1.0 - smoothstep(0.25, 0.9, px)); hN = f; diffuseColor.rgb *= 1.0 + f * (0.34 * smoothstep(0.26 + px, 0.02, abs(vB.x)) - 0.10 + 0.13 * cos(vB.x * 15.7) * (1.0 - smoothstep(0.08, 0.3, px))); }\n diffuseColor.rgb *= vF.rgb; totalEmissiveRadiance += vF.rgb * vF.a * (0.12 + 0.9 * uNight); gwDurch = 1.15 * vT; gwSpec = 0.22 + 0.2 * hN * vT; tSkyVis = (0.34 + 0.66 * vT) * (1.0 - 0.42 * vKarte.y); tRough = mix(0.8, 0.58, hN);\n', BLATT = 'diffuseColor.rgb *= vF.rgb; gwDurch = 0.9 * vT; gwDuenn = 0.35 * vT; gwSpec = 0.3; tSkyVis = (0.55 + 0.45 * vT) * (1.0 - 0.42 * vKarte.y); tRough = 0.75;\ntotalEmissiveRadiance += vF.rgb * vF.a * uNight * (0.10 + 0.08 * sin(uTime * 0.7 + dot(vTerraWPos.xz, vec2(0.37, 0.29))));\n';
    // Reichweiten: Abklingen der Dichte [m], Rest in der Ferne, Ende [m], wie viel breiter in der Ferne
    this.S = { dicht: S('halm', bueschel(46, 4, 0.0074, 0.31, 1, 2), 420, [14.5, 0.03, 112, 6], HALM_N, HALM), nah: S('halm', bueschel(20, 3, 0.0074, 0.31, 1, 2), 900, [14.5, 0.03, 112, 6], HALM_N, HALM), mittel: S('halm', bueschel(12, 2, 0.0108, 0.31), 4200, [14.5, 0.03, 112, 6], HALM_N, HALM), fern: S('halm', bueschel(7, 1, 0.0185, 0.29, 2), 7600, [14.5, 0.03, 112, 5], HALM_N, HALM), blume: S('blume', blume(0), 1300, [15, 0.05, 74, 1.9], BLUME_N, BLUETE + BLATT, laubU, LAUB_ORT_GLSL), blume1: S('blume', blume(1), 900, [15, 0.05, 74, 1.9], BLUME_N, BLUETE + BLATT, laubU, LAUB_ORT_GLSL), blume2: S('blume', blume(2), 700, [15, 0.05, 74, 1.9], BLUME_N, BLUETE + BLATT, laubU, LAUB_ORT_GLSL), blumeF: S('blume', stern(), 3100, [15, 0.05, 74, 1.9], BLUME_N, BLUETE + BLATT, laubU, LAUB_ORT_GLSL), farn: S('farn', farn(8, 5), 460, [18, 0.05, 52, 1.2], FARN_N, WEDEL + HALM, laubU, LAUB_ORT_GLSL), see: S('seerose', seerose(), 260, [26, 0.1, 80, 1], SEE_N, BLUETE + SEEBLATT + BLATT, laubU, LAUB_ORT_GLSL), stein: S('stein', stein(), 620, [24, 0.05, 96, 1], STEIN_N, STEIN_F, isPBR() ? bodenFotoU : {}, isPBR() ? `#define GW_FOTO\n${KORN}` : '') };
    if (engine.level !== 'low') this.S.unter = S('halm', unterwuchs(72, 0.0058, 0.34), 420, [14.5, 0.03, 112, 6], HALM_N, HALM, {}, '', this.S.dicht);
  }

  /** Alles neu säen (neue Bauplätze). Wie bei den großen Pflanzen (flora.js · Felder) bleibt ein altes Feld stehen, bis das neue fertig ist */
  clear() { for (const f of this.felder.values()) f.alt = true; this.schmutzig = true; }
  /** Anderes Land: Das alte Gras ist sofort fort */
  leeren() { this.felder.clear(); this.schmutzig = true; }
  get size() { let n = 0; for (const f of this.felder.values()) if (!f.alt) n++; return n; }
  /** Von außen ansprechbar wie die Felder der Pflanzen (Map mit Schlüssel „x,z“): Wer irgendwo etwas aufstellt, leert dort einzelne Felder */
  *[Symbol.iterator]() { for (const f of this.felder.values()) yield [`${Math.floor(f.x / Z)},${Math.floor(f.z / Z)}`, f]; }
  values() { return this.felder.values(); }
  delete(k) { const [a, b] = String(k).split(',').map(Number); this.schmutzig = true; const f = this.felder.get(a * 65536 + b); if (f) f.alt = true; return !!f; }
  /** Nur in diesem Kreis neu säen */
  neuIm(x, z, r) { for (const f of this.felder.values()) if (Math.hypot(f.x - x, f.z - z) < r + Z) f.alt = true; this.schmutzig = true; }

  /** Sät ein Feld. stufe: 0 nur die ersten Büschel (fern), 1 ein Drittel, 2 alles */
  _saeen(cx, cz, stufe) {
    const h = this.h, { flora } = this, x0 = cx * Z, z0 = cz * Z, fein = stufe > 0 ? 8 : 4, d = Z / fein, W = fein + 3, H = (this._H ||= new Float32Array(11 * 11)), F = { x: x0 + Z / 2, z: z0 + Z / 2, stufe, y: 0, g: null, b: null, f: null, s: null, w: null }, q = lage.klang, kl = q?.F, bodenFarbe = lage.boden, M = (this._M ||= Array.from({ length: 25 }, () => ({}))), rgb = [0, 0, 0];
    let lo = 1e9, hi = -1e9; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const y = h(x0 + (i - 1) * d, z0 + (j - 1) * d); H[j * W + i] = y; if (y < lo) lo = y; if (y > hi) hi = y; } F.y = (lo + hi) / 2; if (hi < -2.7 || !kl) return F;
    const hoeheN = (u, v, o) => { const a = u / d + 1, b = v / d + 1, i = Math.min(W - 2, a | 0), j = Math.min(W - 2, b | 0), p = a - i, q = b - j, e = j * W + i, A = H[e], B = H[e + 1], C = H[e + W], D = H[e + W + 1]; o[0] = (A * (1 - p) + B * p) * (1 - q) + (C * (1 - p) + D * p) * q; const nx = -((B - A) * (1 - q) + (D - C) * q) / d, nz = -((C - A) * (1 - p) + (D - B) * p) / d, l = 1 / Math.sqrt(nx * nx + 1 + nz * nz); o[1] = nx * l; o[2] = nz * l; o[3] = Math.sqrt(nx * nx + nz * nz); };
    const o = [0, 0, 0, 0], O = [0, 0, 0, 0]; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { const x = x0 + i * 2, z = z0 + j * 2; hoeheN(Math.min(7.99, i * 2), Math.min(7.99, j * 2), O); const f = klemm(0.78 - O[0] / 620 - O[3] * 0.35, 0, 1); let t = 0; if (bodenFarbe) { bodenFarbe(x, z, O[0], O[3], f, rgb); t = klemm((Math.sqrt(rgb[0]) - q.mitte[0]) * q.achse[0] + (Math.sqrt(rgb[1]) - q.mitte[1]) * q.achse[1] + (Math.sqrt(rgb[2]) - q.mitte[2]) * q.achse[2], -1, 1); } const m = M[j * 5 + i]; maske(x, z, O[0], O[3], t, m); m.wald = wald(x, z, O[0], O[3]); m.bluet *= 1 - 0.85 * m.wald; }
    const N = ['fels', 'sand', 'erde', 'bluet', 'ton', 'welch', 'c', 'wald'], m = {}, mische = (u, v) => { const a = u / 2, b = v / 2, i = Math.min(3, a | 0), j = Math.min(3, b | 0), p = a - i, q = b - j, A = M[j * 5 + i], B = M[j * 5 + i + 1], C = M[j * 5 + i + 5], D = M[j * 5 + i + 6]; for (const n of N) m[n] = (A[n] * (1 - p) + B[n] * p) * (1 - q) + (C[n] * (1 - p) + D[n] * p) * q; };
    // Gesperrt? Erst das ganze Feld fragen, nur wenn nötig jedes Büschel. Besondere Orte haben ihr eigenes Gras
    const orte = lage.orte, frei = (x, z, r) => { if (!flora.frei) return true; if (orte) orte.auchInnen = true; const f = flora.frei(x, z, r); if (orte) orte.auchInnen = false; return f; }, eng = !frei(F.x, F.z, 6.5), dorf = flora.dorf.zu(F.x, F.z, 6.5, true), ort = orte && [[0, 0], [Z, 0], [0, Z], [Z, Z]].map(([a, b]) => orte.G.bei(x0 + a, z0 + b)).find(Boolean), wege = orte ? orte.wege(F.x, F.z, 7) : [], s1 = streu(cx, cz, 11), s2 = streu(cx, cz, 23), inn = { k: 0 }, spur = lage.spur && [[0, 0], [Z, 0], [0, Z], [Z, Z], [Z / 2, Z / 2]].some(([a, b]) => lage.spur.abstand(x0 + a, z0 + b) < 5.9 || lage.spur.wert(x0 + a, z0 + b, 2) + lage.spur.wert(x0 + a, z0 + b, 3) > 0.02) ? lage.spur : null;
    const voll = Math.round(VOLL * (0.6 + 0.4 * this.g)), n = stufe === 2 ? voll : stufe === 1 ? Math.round(voll * 0.36) : Math.round(voll * 0.06), G = [], fb = [0, 0, 0];
    for (let k = 0; k < n; k++) {
      const u = bruch(s1 + k * 0.7548776662) * Z, v = bruch(s2 + k * 0.5698402910) * Z, w = bruch(k * 0.6180339 + s1 * 3), w2 = bruch(k * 0.4142135 + s2 * 5), x = x0 + u, z = z0 + v; hoeheN(u, v, o); const y = o[0]; if (y < -0.75) continue; mische(u, v); if ((eng && !frei(x, z, 0.15)) || (dorf && (flora.dorf.zu(x, z, 0.1) || flora.dorf.weg(x, z, -0.12))) || (wege.length && orte.aufWeg(wege, x, z)) || (spur && spur.kahl(x, z) > w2 * 0.9 + 0.05)) continue;
      let hh = 0, bl = 0, kopf = 0; const uf = y < 0.7 ? 1 : 0;
      if (uf) { if (m.c < 0.55 || w > 0.75 || y < -0.55) continue; hh = 1.15 + 0.95 * w2; wiesenfarbe(kl, m, 8, 0, fb); for (let i = 0; i < 3; i++) fb[i] *= 0.8; }                                     // Schilf, in Gruppen
      else {
        const da = (1 - m.fels) * (1 - 0.93 * m.sand) * (1 - 0.62 * m.erde) * (1 - 0.45 * m.wald); if (w > da) continue; wiesenfarbe(kl, m, y, 0, fb); if (m.wald > 0.02) for (let i = 0; i < 3; i++) fb[i] += (kl[i] * 0.85 - fb[i]) * m.wald * 0.75; hh = (0.22 + 0.28 * w2) * (0.85 + 0.85 * klemm(0.5 - m.ton * 0.7, 0, 1)) * (1 + 0.5 * m.sand); bl = m.bluet;
        let platz = -1; if (ort && orte.imOrt(x, z, inn)) { const g = GRAS_IM[inn.a] || GRAS_SONST; if (inn.k > 0.5 && (w2 > g[0] || inn.m > 0.2)) continue; if (inn.k > 0.45) { platz = inn.s; hh *= g[1]; } if (inn.k > 0.02) { for (let i = 0; i < 3; i++) fb[i] += (Math.min(1, inn.c[i] * 1.35 + 0.01) - fb[i]) * inn.k * 0.92; bl *= 1 - inn.k; } if (platz >= 0) bl = g[2]; }
        kopf = platz >= 0 ? 2 + platz : m.welch > 0.35 + 0.3 * w2 ? 1 : 0;
      }
      const he = 0.86 + 0.28 * w; G.push(x, y - 0.03, z, hh, w * 6.28319, o[1], o[2], k / voll, fb[0] * he, fb[1] * he, fb[2] * he, kopf + Math.min(0.99, bl));
    }
    F.g = Float32Array.from(G);
    // Blumen: dicht in ihrem Teppich, sonst hier und da eine helle
    { const B = [[], [], []], nb = stufe === 2 ? 440 : stufe === 1 ? 190 : 30; for (let k = 0; k < nb; k++) { const u = bruch(s2 + k * 0.7548776662) * Z, v = bruch(s1 + k * 0.5698402910) * Z, w = bruch(k * 0.6180339 + s2 * 7), w2 = bruch(k * 0.7320508 + s1 * 2); mische(u, v); const x = x0 + u, z = z0 + v, innen = ort && orte.imOrt(x, z, inn) && inn.k > 0.4; if (w > (innen ? 0.32 * (GRAS_IM[inn.a] || GRAS_SONST)[0] : m.bluet * 0.92 + 0.035 * (1 - m.sand) * (1 - m.fels)) || (innen && inn.m > 0.2)) continue; hoeheN(u, v, o); if (o[0] < 1.2 || (eng && !frei(x, z, 0.15)) || (dorf && (flora.dorf.zu(x, z, 0.1) || flora.dorf.weg(x, z, -0.12))) || (wege.length && orte.aufWeg(wege, x, z)) || (spur && spur.kahl(x, z) > 0.25)) continue;  const heim = m.bluet > 0.08, z2 = m.welch > 0.35 + 0.3 * w2, i = (z2 ? 4 : 3) * 3, weiss = !heim || w2 > 0.9, he = 0.86 + 0.4 * w2; for (let q = 0; q < 3; q++) rgb[q] = innen ? Math.min(1, inn.b[k % 3][q] * he) : weiss ? [0.86, 0.82, 0.72][q] : Math.min(1, kl[i + q] * he + 0.03); B[weiss && !innen ? 1 : z2 ? 2 : 0].push(x, o[0] - 0.02, z, 0.16 + 0.26 * w2 + 0.08 * m.bluet, w2 * 6.28319, o[1], o[2], k / 440, rgb[0], rgb[1], rgb[2], (z2 ? 0.75 : 0.18) * (0.6 + 0.4 * w)); } [F.b, F.b1, F.b2] = B.map((L) => Float32Array.from(L)); }
    // Farn in feuchten Mulden und an Felsfüßen, Steine an Ufern und auf Halden
    { const B = [], S = [], T = [], nf = stufe ? 15 : 3; for (let k = 0; k < nf; k++) { const u = streu(cx, cz, 100 + k) * Z, v = streu(cx, cz, 200 + k) * Z, w = streu(cx, cz, 300 + k), w2 = streu(cx, cz, 400 + k); mische(u, v); hoeheN(u, v, o); const x = x0 + u, z = z0 + v, y = o[0]; if ((eng && !frei(x, z, 0.5)) || (dorf && (flora.dorf.zu(x, z, 0.3) || flora.dorf.weg(x, z, 0.1))) || (ort && orte.imOrt(x, z, inn) && inn.k > 0.3) || (spur && spur.kahl(x, z) > 0.4)) continue;
        if (y > -2.5 && y < -0.4) { if (m.c > 0.52 && m.ton > -0.05 && w < 0.75) { const i = (w2 > 0.5 ? 4 : 3) * 3; T.push(x, 0.015, z, 0.26 + 0.24 * w2, w * 6.28, 0, 0, k / 15, Math.min(1, kl[i] * 1.25 + 0.12), Math.min(1, kl[i + 1] * 1.25 + 0.12), Math.min(1, kl[i + 2] * 1.25 + 0.12), w2); } continue; }          // Seerosen in stillen Buchten
        if (y > 2.2 && m.fels < 0.3 && m.sand < 0.2 && w < 0.42 * glatt(0.1, -0.45, m.ton) + 0.35 * m.erde + 0.5 * m.wald) { wiesenfarbe(kl, m, 0, -1, fb); B.push(x, y - 0.03, z, 0.42 + 0.5 * w2, w2 * 6.28, o[1], o[2], k / 15, fb[0] * 0.92, fb[1], fb[2] * 0.95, w); }
        else if (w > 0.3 && w2 < 0.12 * m.sand + 0.42 * m.erde + 0.5 * m.fels + 0.012) { const g = 0.07 + 0.5 * streu(cx, cz, 500 + k) ** 3 * (1 + 1.2 * m.fels); S.push(x, y - g * 0.12, z, g, w * 6.28, o[1], o[2], k / 15 * (g > 0.3 ? 0.3 : 1), (1 - m.sand) * 0.8, w2 * 4 % 1, 0, w2); } } F.f = Float32Array.from(B); F.s = Float32Array.from(S); F.w = Float32Array.from(T); }
    return F;
  }

  update(cam, ms = 1) {
    if (!lage.klang) return; bodenU.uRasen.value = 1; const px = cam.position.x, py = cam.position.y, pz = cam.position.z, q = Math.min(1.35, this.flora.scale / 1) * (this.engine.level === 'low' ? 0.8 : 1), ende = 118 * q, agl = py - this.h(px, pz); if (agl > ende) { this.gruppe.visible = false; return; } this.gruppe.visible = true;
    const cx = Math.floor(px / Z), cz = Math.floor(pz / Z), n = Math.ceil(ende / Z); if (this._ring?.n !== n) { const L = []; for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { const d = Math.hypot(a, b); if (d <= n + 0.4) L.push([a, b, d * Z]); } L.sort((a, b) => a[2] - b[2]); this._ring = { n, L }; }
    const stop = performance.now() + ms; let neu = 0; for (const [a, b, d] of this._ring.L) { const D = Math.hypot(d, Math.max(0, agl - 4)), want = D < 23 * q ? 2 : D < 62 * q ? 1 : 0, key = (cx + a) * 65536 + cz + b, f = this.felder.get(key); if (f && f.stufe >= want && !f.alt) continue; this.felder.set(key, this._saeen(cx + a, cz + b, want)); neu++; if (performance.now() > stop) break; }
    // Beim Anflug über das Meer ist Zeit: Die Wiese am Ziel wächst schon, bevor man sie sieht
    const H = this.flora.schneise && this.flora.heim, HR = 96; if (H && !neu) { const hx = Math.floor(H.x / Z), hz = Math.floor(H.z / Z); if (this._hz !== H) { this._hz = H; this._hi = 0; } const R = this._ring.L; for (; this._hi < R.length && R[this._hi][2] < HR; this._hi++) { const [a, b, d] = R[this._hi], key = (hx + a) * 65536 + hz + b; const g = this.felder.get(key); if (g && !g.alt) continue; this.felder.set(key, this._saeen(hx + a, hz + b, d < 30 ? 2 : 1)); if (performance.now() > stop) break; } }
    if (this.felder.size > this._ring.L.length * 1.5) for (const [k, f] of this.felder) if (Math.hypot(f.x - px, f.z - pz) > ende + 30 && !(H && Math.hypot(f.x - H.x, f.z - H.z) < HR + 12)) this.felder.delete(k);
    cam.getWorldDirection(this._dir); if (!neu && !this.schmutzig && this._at.distanceTo(cam.position) < 0.8 && this._last.dot(this._dir) > 0.9965) return; this._at.copy(cam.position); this._last.copy(this._dir); this.schmutzig = false; this._sammle(cam, q, ende);
  }

  /** Kopiert die Felder im Bild zusammen, von jedem nur so viel, wie auf diese Entfernung zu sehen ist */
  _sammle(cam, q, ende) {
    const { S } = this, R = (this._R ||= { dicht: [S.dicht, S.nah, S.mittel, S.fern], nah: [S.nah, S.mittel, S.fern], mittel: [S.mittel, S.fern], fern: [S.fern], blume: [[S.blume, S.blumeF], [S.blume1, S.blumeF], [S.blume2, S.blumeF]], blumeF: [S.blumeF], farn: [S.farn], see: [S.see], stein: [S.stein] }), D = this._dir, px = cam.position.x, py = cam.position.y, pz = cam.position.z, half = Math.atan(Math.tan((cam.fov * Math.PI) / 360) * Math.hypot(1, cam.aspect)) + 0.14; this._fehlt = 0; for (const k in S) { const s = S[k]; s.n = 0; s.U.uWeit.value.set(s.weit[0] * q, s.weit[1], s.weit[2] * q, s.weit[3]); }
    const dicht = (d, w) => klemm(1.06 * Math.exp(-d / (w[0] * q)), w[1], 1), legt = (L, A, bis) => { if (!A || !A.length) return; let k = A.length; if (bis < 1) { let lo = 0, hi = A.length / SCHRITT; while (lo < hi) { const m = (lo + hi) >> 1; if (A[m * SCHRITT + 7] < bis) lo = m + 1; else hi = m; } k = lo * SCHRITT; } // Ist die feinste Sorte voll, wächst der Rest des Felds in der nächsten weiter. Er darf nie fehlen: Sonst blitzt beim Laufen der nackte Boden auf
      let ab = 0; for (const w of L) { const e = Math.min(k, ab + (w.max - w.n) * SCHRITT); if (e > ab) { w.arr.set(ab === 0 && e === A.length ? A : A.subarray(ab, e), w.n * SCHRITT); w.n += (e - ab) / SCHRITT; ab = e; } if (ab === k) break; } this._fehlt += (k - ab) / SCHRITT; };
    // Um die Füße zählt jedes Büschel für sich: Auf dem schmalen Bild eines Telefons liegen die meisten eines Felds daneben. Was gespart wird, steht doppelt so dicht im Blick
    const cosN = Math.cos(Math.min(3, half + 0.1)), einzeln = (A) => {
      for (let i = 0; i < A.length; i += SCHRITT) {
        const x = A[i] - px, y = A[i + 1] - py, z = A[i + 2] - pz, l = Math.sqrt(x * x + y * y + z * z); if (l > 2.2 && (x * D.x + y * D.y + z * D.z) / l < cosN - 0.9 / l) continue; if (A[i + 7] > Math.min(1, 1.06 * Math.exp(-l / (S.nah.weit[0] * q)) + 0.06)) continue;
        for (const w of l < 8.3 ? R.dicht : l < 15.4 ? R.nah : R.mittel) { if (w.n >= w.max) continue; const o = w.n++ * SCHRITT, B = w.arr; for (let e = 0; e < SCHRITT; e++) B[o + e] = A[i + e]; break; }
      }
    };
    for (const [a, b] of this._ring.L) {
      const f = this.felder.get((Math.floor(px / Z) + a) * 65536 + Math.floor(pz / Z) + b); if (!f?.g) continue; const x = f.x - px, y = f.y - py, z = f.z - pz, l = Math.sqrt(x * x + y * y + z * z); if (l > ende + 6) continue; if (l > 11) { const c = (x * D.x + y * D.y + z * D.z) / l; if (c < Math.cos(Math.min(3.1, half + Math.asin(Math.min(1, 6.4 / l))))) continue; } else if (x * D.x + z * D.z + 4 * (Math.abs(D.x) + Math.abs(D.z)) + Math.abs(y * D.y) < -2) continue;          // ganz im Rücken: Es nimmt nur dem Bild den Platz weg
      const d = Math.max(0, l - 5.8); if (l < 21) einzeln(f.g); else legt(d < 15 * q ? R.mittel : R.fern, f.g, dicht(d, S.nah.weit)); if (d < S.blume.weit[2] * q) for (let i = 0; i < 3; i++) legt(d < 9 * q ? R.blume[i] : R.blumeF, [f.b, f.b1, f.b2][i], dicht(d, S.blume.weit)); if (d < S.farn.weit[2] * q) legt(R.farn, f.f, 1); if (d < S.stein.weit[2] * q) legt(R.stein, f.s, 1); if (d < S.see.weit[2] * q) legt(R.see, f.w, 1);
    }
    const T = this.stats; T.tris = 0; for (const k in S) { const s = S[k]; if (s.mit) s.n = s.mit.n; s.geo.instanceCount = s.n; s.m.visible = s.n > 0; if (s.mit) T.tris += s.n * s.tris; else if (s.n) { s.buf.clearUpdateRanges(); s.buf.addUpdateRange(0, s.n * SCHRITT); s.buf.needsUpdate = true; T.tris += s.n * s.tris; } } T.bueschel = S.dicht.n + S.nah.n + S.mittel.n + S.fern.n; T.blumen = S.blume.n + S.blume1.n + S.blume2.n + S.blumeF.n; T.rest = S.farn.n + S.stein.n + S.see.n; T.fehlt = this._fehlt;
  }
  dispose() { bodenU.uRasen.value = 0; for (const k in this.S) { const s = this.S[k]; s.geo.dispose(); s.m.material.dispose(); } this.gruppe.parent?.remove(this.gruppe); this.felder.clear(); }
}
