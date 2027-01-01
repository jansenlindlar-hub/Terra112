// Der Boden der Oberwelt: Wiesen, Blütenteppiche, Fels, Sand – gemischt aus dem Farbklang der Welt (farbklang.js).
//
// Wo was liegt, sagen dieselben paar Rauschwerte auf der Grafikkarte (Farbe) und auf dem Prozessor (Halme, Blüten, Steine):
// maske() und gwMaske() sind Zwillinge – wer eine ändert, ändert beide. So steht das Gras dort, wo die Wiese gemalt ist, und
// die Blumen wachsen aus ihrem eigenen Teppich.
//
// Das Programm von GENESIS (gBoden) spricht überall mit: Wohin seine Farbe schwankt, entscheidet, welcher Teppich
// liegt und wie hell die Wiese ist. Ein Rest seiner eigenen Farbe scheint immer durch.
//
// Körnung und Relief kommen aus der Bodenbibliothek der App (Fotos, auf Helligkeit reduziert): nah in voller Feinheit, fern
// nur noch grob. Am Hang wird von der Seite projiziert – zwei Ebenen, die der Fläche am nächsten liegen, statt gezogener
// Streifen von oben. Kosten je Punkt: nah höchstens zehn Abrufe (meist vier), ab 46 m zwei bis vier. Die sparsame Stufe
// (GW_KARG) hat keine Fotos und kommt mit gut halb so vielen Rauschwerten aus.
//
// Unter Wasser gilt ein eigener, kürzerer Weg (MEER): Sand mit Rippeln, Seegras und Riffgestein nach der Karte des Grunds (relief.js · tTiefe,
// Farben aus meer/grund.js). Dort kostet ein Punkt höchstens acht Abrufe (meist drei) und ein Drittel der Rauschwerte einer Wiese.

import { WEGE_GLSL, wegeU } from './wegewerte.js';
import * as THREE from '../../../vendor/three.min.js';
import { base, isPBR } from '../../render/materials/common.js';
import { BODEN_FOTO_GLSL, LAGE, bodenFotoU } from './bodenfotos.js';
import { ORT_FARBE, ORT_PARS } from './orte.js';
import { NASS_GLSL, SCHAUM_GLSL } from '../../render/nass.js';
import { TIEFE_GLSL } from './relief.js';
import { BEWUCHS_GLSL, GRUNDFARBE_GLSL } from './meer/grund.js';
import { BOE_GLSL, gewand, lage, rauschen } from './stoff.js';
import { oklch } from '../../evolve/color.js';
import { farbklang } from './farbklang.js';
import { SPUR_FARBE, SPUR_PARS, spurMaske, spurU } from './spuren.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), glatt = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Farbklang, Achse seines Bodens, Stimmung der fünf Lebensräume an Land (unheimlich, sinnlich), Relief, stehendes Gras (0…1) */
export const bodenU = { uKahl: { value: 0 }, uKl: { value: Array.from({ length: 10 }, () => new THREE.Vector3(0.3, 0.3, 0.3)) }, uBodM: { value: new THREE.Vector3() }, uBodA: { value: new THREE.Vector3() }, uMutU: { value: new THREE.Vector4() }, uMutS: { value: new THREE.Vector4() }, uMut4: { value: new THREE.Vector2() }, uAmp: { value: 500 }, uRasen: { value: 0 }, uHeim: { value: new THREE.Vector3() } };
export function stimmeBoden(snap) {
  const q = farbklang(snap), U = bodenU, S = snap.stimmung || [], ist = (k) => [0, 1, 2, 3].map((i) => (S[i] === k ? 1 : 0)); for (let i = 0; i < 10; i++) U.uKl.value[i].fromArray(q.F, i * 3); U.uKahl.value = snap.kahl ? 1 : 0; U.uBodM.value.fromArray(q.mitte); U.uBodA.value.fromArray(q.achse); U.uMutU.value.fromArray(ist(1)); U.uMutS.value.fromArray(ist(2)); U.uMut4.value.set(S[4] === 1 ? 1 : 0, S[4] === 2 ? 1 : 0); U.uAmp.value = snap.land.amp || 500; lage.S = [0, 1, 2, 3, 4].map((i) => S[i] || 0); lage.amp = snap.land.amp || 500; oklch(0.88, 0.05, q.bluete, lage.dunst); lage.klang = q; lage.boden = snap.boden.js || null; return q;
}

// ───────────────────────────────────────────────────────────── Wo liegt was? ──

const MASKE = /* glsl */ `
uniform vec3 uKl[10]; uniform vec3 uBodM, uBodA; uniform vec4 uMutU, uMutS; uniform vec2 uMut4; uniform float uAmp, uRasen, uKahl; uniform vec3 uHeim;          // uHeim: wo man ankommt, 1/Umkreis (0 = nirgends)
float gwA, gwB, gwC3, gwFels, gwSand, gwErde, gwBluet, gwTon, gwWelch;
${SPUR_PARS}
void gwMaske(vec2 p, float h, float s, float t) {
  gwA = terraNoise(p * 0.0043 + 3.1); gwB = terraNoise(p * 0.019 + 11.7); gwC3 = terraNoise(p * 0.083 + 5.3);
  // Rings um die Ankunft gibt es keinen nackten Fels: Dort ziehen sich Blumenbänder den Hang entlang, wie mit dem Pinsel gemalt
  float hm = uHeim.z > 0.0 ? 1.0 - smoothstep(0.5, 1.0, length(p - uHeim.xy) * uHeim.z + (gwB - 0.5) * 0.3) : 0.0;
  gwFels = smoothstep(0.56, 0.82, s + (gwC3 - 0.5) * 0.34 + (gwB - 0.5) * 0.24) * (1.0 - hm * (1.0 - smoothstep(1.7, 2.6, s)));
  gwSand = (1.0 - gwFels) * (1.0 - smoothstep(1.4, 4.2, h + (gwB - 0.5) * 3.2 + (gwC3 - 0.5) * 1.3));
  float w = (1.0 - gwFels) * (1.0 - gwSand);
  gwErde = w * smoothstep(0.5, 0.7, s + (gwC3 - 0.5) * 0.4) * 0.7 * (1.0 - hm);
  gwTon = (gwA - 0.5) * 1.1 + (gwB - 0.5) * 0.75 + (gwC3 - 0.5) * 0.3 + t * 0.22;
  gwBluet = w * smoothstep(0.555, 0.665, gwB * 0.6 + gwA * 0.4 + t * 0.07 + (gwC3 - 0.5) * 0.16) * smoothstep(3.6, 8.0, h) * (1.0 - smoothstep(0.36, 0.6, s));
#ifdef GW_KARG
  gwWelch = smoothstep(0.4, 0.6, gwA + t * 0.16);
#else
  gwWelch = smoothstep(0.4, 0.6, terraNoise(p * 0.0083 + 23.0) + t * 0.16);
#endif
  if (hm > 0.0) { float z = h * 0.13 + gwA * 5.0 + gwB * 1.5, b = fract(z); gwBluet = mix(gwBluet, w * smoothstep(0.02, 0.2, b) * smoothstep(0.7, 0.5, b) * smoothstep(3.0, 6.0, h) * (1.0 - smoothstep(1.5, 2.2, s)), hm); gwWelch = mix(gwWelch, step(0.5, fract(z * 0.5)), hm); }
  gwSpuren(p);
}
`;
/** Zwilling von gwMaske. t: Schwankung seiner Bodenfarbe (−1…1), out: { fels, sand, erde, bluet, ton, welch } */
export function maske(x, z, h, s, t, out) {
  const a = rauschen(x * 0.0043 + 3.1, z * 0.0043 + 3.1), b = rauschen(x * 0.019 + 11.7, z * 0.019 + 11.7), c = rauschen(x * 0.083 + 5.3, z * 0.083 + 5.3), E = lage.heim, hm = E ? 1 - glatt(0.5, 1, Math.hypot(x - E[0], z - E[1]) * E[2] + (b - 0.5) * 0.3) : 0, F = glatt(0.56, 0.82, s + (c - 0.5) * 0.34 + (b - 0.5) * 0.24) * (1 - hm * (1 - glatt(1.7, 2.6, s))), S = (1 - F) * (1 - glatt(1.4, 4.2, h + (b - 0.5) * 3.2 + (c - 0.5) * 1.3)), w = (1 - F) * (1 - S);
  out.fels = F; out.sand = S; out.erde = w * glatt(0.5, 0.7, s + (c - 0.5) * 0.4) * 0.7 * (1 - hm); out.ton = (a - 0.5) * 1.1 + (b - 0.5) * 0.75 + (c - 0.5) * 0.3 + t * 0.22; out.bluet = w * glatt(0.555, 0.665, b * 0.6 + a * 0.4 + t * 0.07 + (c - 0.5) * 0.16) * glatt(3.6, 8, h) * (1 - glatt(0.36, 0.6, s)); out.welch = glatt(0.4, 0.6, rauschen(x * 0.0083 + 23, z * 0.0083 + 23) + t * 0.16); out.b = b; out.c = c;
  if (hm > 0) { const q = h * 0.13 + a * 5 + b * 1.5, f = q - Math.floor(q), i = q * 0.5 - Math.floor(q * 0.5) >= 0.5 ? 1 : 0; out.bluet += (w * glatt(0.02, 0.2, f) * (1 - glatt(0.5, 0.7, f)) * glatt(3, 6, h) * (1 - glatt(1.5, 2.2, s)) - out.bluet) * hm; out.welch += (i - out.welch) * hm; } return lage.spur ? spurMaske(lage.spur, x, z, out) : out;
}
/** Wie sehr eine Gegend unheimlich (x) oder sinnlich (y) ist, mit weichen Übergängen zwischen den Lebensräumen */
const MUT = /* glsl */ `
vec2 gwMut(float h, float s, float f) {
  float a = 1.0 - smoothstep(9.0, 26.0, h), d = smoothstep(0.45, 0.66, s) * (1.0 - a), e = smoothstep(0.36, 0.48, h / uAmp) * (1.0 - d) * (1.0 - a), b = smoothstep(0.55, 0.65, f) * (1.0 - a) * (1.0 - d) * (1.0 - e); vec4 w = vec4(a, b, max(0.0, 1.0 - a - b - d - e), d);
  return vec2(dot(w, uMutU) + e * uMut4.x, dot(w, uMutS) + e * uMut4.y);
}
`;
/** Farbe der Wiese (ohne Blüten) an einer Stelle; Zwilling der Zeilen im Shader. dk: Kuppe minus Mulde */
export function wiesenfarbe(F, m, h, dk, out) { const a = klemm(0.58 + m.ton * 0.9, 0, 1), d = 0.7 * glatt(0.2, 1.0, m.ton * 0.8 + 0.5 * dk + 0.35 * glatt(30, 170, h)); for (let i = 0; i < 3; i++) { const g = F[i] + (F[3 + i] - F[i]) * a; out[i] = g + (F[6 + i] - g) * d; } return out; }

// ───────────────────────────────────────────────────────────────── Der Stoff ──

/** Lagen aus Fotos mischen: auch für lose Steine (rasen.js) */
export const KORN = /* glsl */ `
${BODEN_FOTO_GLSL}
const vec3 GWL = vec3(0.2126, 0.7152, 0.0722);
float gwRgh = 0.0, gwHoch = 0.0, gwSum = 0.0; vec3 gwFar = vec3(0.0), gwNrm = vec3(0.0);
// Die Welt sagt, welchen Ton eine Lage hat (f). Das Foto sagt, wie er von Fleck zu Fleck schwankt, mit seinen eigenen Farben: hier ein gelber Halm, dort nackte Erde.
// echt: wie weit die gemessene Farbe des Fotos selbst gilt, 0 … 1 (die Helligkeit bleibt die der Welt)
vec3 gwEcht(vec3 f, vec3 c, vec3 m, float echt) { m = max(m, vec3(0.012)); return mix(f, m * dot(f, GWL) / dot(m, GWL), echt) * min(c / m, vec3(3.4)); }
// Lagen mischen sich nach ihrer Höhe: Der Stein ragt aus der Erde, das Gras wächst zuerst in den Fugen. Fern gilt nur der Anteil
void gwNimm(float w, float h, float grob, vec3 f, vec3 n, float ro) { float q = w * mix(exp2((h - 0.5) * 7.0), 1.0, grob); gwFar += q * f; gwNrm += q * n; gwRgh += q * ro; gwHoch += q * h; gwSum += q; }
// Eine Lage von oben. grob 0: fein (nah), 1: nur noch die großen Flecken
void gwLage(int L, float w, vec3 f, float echt, vec2 p, vec2 dx, vec2 dy, float grob) {
  if (w < 0.03) return; vec4 B = uBd[L]; float s = 1.0 / B.y, h = 0.5, ro = 0.86; vec3 m = max(uBm[L].rgb, vec3(0.012)), c = m, N = vec3(0.0);
  if (grob < 0.97) { vec2 q = p * s, ex = dx * s, ey = dy * s; vec4 t = textureGrad(tFa, vec3(q, B.x), ex, ey), n = textureGrad(tFo, vec3(q, B.x), ex, ey); c = mix(bfLin(t.rgb) * mix(1.0, t.a, 0.6), m, grob); h = mix(n.a, 0.5, grob); N = (1.0 - grob) * vec3(n.x * 2.0 - 1.0, 0.0, n.y * 2.0 - 1.0); ro = mix(n.z, ro, grob); }
  // Dasselbe Bild noch einmal, sechsmal so groß und gedreht: Horste und Mulden, die das tiefe Licht zeichnet. Aus der Nähe nur ein Hauch, ab zwanzig Metern trägt es allein
  { float k = s * 0.17; vec2 q = vec2(0.8 * p.x - 0.6 * p.y, 0.6 * p.x + 0.8 * p.y) * k + 0.3, ex = vec2(0.8 * dx.x - 0.6 * dx.y, 0.6 * dx.x + 0.8 * dx.y) * k, ey = vec2(0.8 * dy.x - 0.6 * dy.y, 0.6 * dy.x + 0.8 * dy.y) * k; float g = max(grob, 0.34); c *= mix(vec3(1.0), min(bfLin(textureGrad(tFa, vec3(q, B.x), ex, ey).rgb) / m, vec3(2.6)), g * 0.85); if (w > 0.3) { vec2 o = textureGrad(tFo, vec3(q, B.x), ex, ey).xy * 2.0 - 1.0; N += g * 1.1 * vec3(0.8 * o.x + 0.6 * o.y, 0.0, 0.8 * o.y - 0.6 * o.x); } }
  gwNimm(w, h, grob, gwEcht(f, c, m, echt), N, ro);
}
// Fels: Projektion von der Seite. Das kleinste Gewicht fällt weg, es bleiben höchstens zwei Ebenen. Dasselbe Gestein in zwei Größen: Blöcke und Klüfte, nah dazu Risse und Körner, die man mit der Hand fühlen könnte
vec3 gwFc, gwFn; float gwFh, gwFr;
void gwWandE(vec3 B, vec3 m, vec2 q, vec2 ex, vec2 ey, float w, vec3 u, vec3 v, float grob, float fein) {
  vec4 c = textureGrad(tFa, vec3(q, B.x), ex, ey), n = textureGrad(tFo, vec3(q, B.x), ex, ey); vec3 r = bfLin(c.rgb) * mix(1.0, c.a, 0.8 * (1.0 - grob)); float h = n.a; vec2 o = n.xy * 2.0 - 1.0; gwFn += w * (1.0 - 0.6 * grob) * (u * o.x + v * o.y); gwFr += w * n.z;
  if (fein > 0.02 && w > 0.25) { vec2 q2 = vec2(0.6 * q.x - 0.8 * q.y, 0.8 * q.x + 0.6 * q.y) * 3.1 + 0.21, e2 = vec2(0.6 * ex.x - 0.8 * ex.y, 0.8 * ex.x + 0.6 * ex.y) * 3.1, f2 = vec2(0.6 * ey.x - 0.8 * ey.y, 0.8 * ey.x + 0.6 * ey.y) * 3.1; vec4 d = textureGrad(tFa, vec3(q2, B.x), e2, f2), k = textureGrad(tFo, vec3(q2, B.x), e2, f2); vec2 a = k.xy * 2.0 - 1.0; a = vec2(0.6 * a.x + 0.8 * a.y, -0.8 * a.x + 0.6 * a.y); r *= mix(vec3(1.0), min(bfLin(d.rgb) / m, vec3(2.2)), 0.6 * fein) * mix(1.0, d.a, 0.5 * fein); h += (k.a - 0.5) * 0.4 * fein; gwFn += w * fein * 0.8 * (u * a.x + v * a.y); }
  gwFc += w * r; gwFh += w * h;
}
void gwWand(int L, float k, vec3 f, float echt, vec3 p, vec3 n, vec3 dx, vec3 dy, float grob, float fein) {
  if (k < 0.03) return; vec3 B = uBd[L].xyz, m = max(uBm[L].rgb, vec3(0.012)), w = n * n; w = max(w - min(w.x, min(w.y, w.z)) - 0.015, 0.0); w /= max(w.x + w.y + w.z, 1e-4); float s = mix(0.42, 0.14, step(0.5, grob)) / B.y; gwFc = gwFn = vec3(0.0); gwFh = gwFr = 0.0;
  if (w.x > 0.02) gwWandE(B, m, p.zy * vec2(1.0, -1.0) * s, dx.zy * vec2(1.0, -1.0) * s, dy.zy * vec2(1.0, -1.0) * s, w.x, vec3(0.0, 0.0, 1.0), vec3(0.0, -1.0, 0.0), grob, fein);
  if (w.y > 0.02) gwWandE(B, m, p.xz * s, dx.xz * s, dy.xz * s, w.y, vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, 1.0), grob, fein);
  if (w.z > 0.02) gwWandE(B, m, p.xy * vec2(1.0, -1.0) * s + 0.37, dx.xy * vec2(1.0, -1.0) * s, dy.xy * vec2(1.0, -1.0) * s, w.z, vec3(1.0, 0.0, 0.0), vec3(0.0, -1.0, 0.0), grob, fein);
  gwNimm(k, clamp(gwFh + 0.12, 0.0, 1.0), grob, gwEcht(f, gwFc, m, echt), gwFn * 1.7, gwFr);
}
`;

/** Der Grund des Meers, ab Hüfttiefe. Was darauf steht, stellt meer/ dorthin, wo er es malt */
const MEER = (lib) => /* glsl */ `
  float T = -gwH, ri, wi, da = gDa(gp); vec3 L = gGrund(gp).yzw; if (da < 0.996) L = mix(vec3(gwBewuchs(gp, T), 0.0), L, da); gwB = terraNoise(gp * 0.019 + 11.7); gwC3 = terraNoise(gp * 0.083 + 5.3); gwC = gwMeergrund(gp, T, L, ri, wi);
  float fe = smoothstep(0.6, 0.95, gwS + (gwC3 - 0.5) * 0.4) * (1.0 - ri), sa = (1.0 - ri) * (1.0 - wi) * (1.0 - fe); gwC = mix(gwC, mix(uKl[6], uKl[5], 0.25 + 0.6 * gwC3) * 0.75, fe); tRough = 0.92; gwSpec = 0.25; gwDurch = 0.0;
${lib ? /* glsl */ `  if (uFo > 0.01 && gwD < 190.0) {
    float grob = smoothstep(11.0, 46.0, gwD), k = uFo * (1.0 - smoothstep(110.0, 190.0, gwD)), hart = ri + fe;
    gwWand(${LAGE.fels2}, hart, gwC, 0.3, gwP, gwN, dX, dY, grob, 0.0); gwLage(${LAGE.sand}, 1.0 - hart, gwC, 0.12, gp, dX.xz, dY.xz, grob);
    if (gwSum > 0.0) { gwC = mix(gwC, gwFar / gwSum, k * 0.85); tNormalW = gwNrm / gwSum * k * (0.7 + 0.5 * hart); }
  }
` : ''}  // Rippeln, wie sie die Dünung in den Sand legt
  { float am = sa * (1.0 - smoothstep(0.05, 0.2, gwPx)) * smoothstep(0.35, 0.65, gwB + (gwC3 - 0.5) * 0.4); if (am > 0.01) { float q = dot(gp, vec2(0.83, 0.56)) * 9.5 + 4.0 * terraNoise(gp * 0.31) + 6.0 * gwC3; tNormalW += vec3(0.83, 0.0, 0.56) * (0.34 * am * cos(q)); gwC *= 1.0 + 0.12 * am * sin(q); } }
`;

/** Farbe, Relief und Rauheit des Bodens. sea: Meeresspiegel, lib: Fotos vorhanden, orte: besondere Orte */
const FARBE = (sea, lib, orte) => /* glsl */ `
vec3 gwP = vTerraWPos, gwN = normalize(vTerraN), dX = dFdx(gwP), dY = dFdy(gwP); vec2 gp = gwP.xz;
float gwS = length(gwN.xz) / max(gwN.y, 0.08), gwH = gwP.y - ${sea.toFixed(2)}, gwF = clamp(0.78 - gwH / 620.0 - gwS * 0.35, 0.0, 1.0), gwD = length(gwP - cameraPosition), gwPx = max(length(dX.xz), length(dY.xz)), gwKorn = 1.0, gwHohl = 0.5; vec3 gwC = vec3(0.0);
if (gwH < -0.9) {${MEER(lib)}} else {
vec3 roh = vRoh * vRoh; float gwT = clamp(dot(vRoh - uBodM, uBodA), -1.0, 1.0); gwSpX = dX.xz; gwSpY = dY.xz; gwMaske(gp, gwH, gwS, gwT); vec2 gwM = gwMut(gwH, gwS, gwF);
// Wiese: tief und saftig in den Mulden, hell und trocken auf den Kuppen
float gwKu = vKarte.z - vKarte.y;
gwC = mix(mix(uKl[0], uKl[1], clamp(0.58 + gwTon * 0.9, 0.0, 1.0)), uKl[2], 0.7 * smoothstep(0.2, 1.0, gwTon * 0.8 + 0.5 * gwKu + 0.35 * smoothstep(30.0, 170.0, gwH)));
gwC = mix(gwC, uKl[9], 0.7 * smoothstep(0.3, 0.6, gwH / uAmp));
float gwWi = (1.0 - gwFels) * (1.0 - gwSand) * (1.0 - gwErde), gwObn = smoothstep(0.3, 0.72, (cameraPosition.y - gwP.y) / max(gwD, 0.01)) * smoothstep(7.0, 20.0, gwD);          // gwObn: von oben gesehen. Dort sieht man auf die Spitzen des Grases, nicht zwischen die Halme
// Waldboden (Zwilling von wald() in haine.js): Moos und Laub im Schatten der Kronen. Nah werfen die Bäume ihren Schatten selbst
float gwWald = smoothstep(0.56, 0.665, terraNoise(gp * 0.0036 + 41.3) * 0.62 + gwB * 0.26 + gwC3 * 0.12) * (1.0 - smoothstep(0.5, 0.75, gwS)) * smoothstep(4.0, 9.0, gwH) * (1.0 - smoothstep(0.34, 0.5, gwH / uAmp)); gwBluet *= 1.0 - 0.85 * gwWald;
gwC = mix(gwC, mix(uKl[0], uKl[8], 0.18 + 0.3 * gwC3) * mix(0.82, 0.56, smoothstep(60.0, 260.0, gwD)), 0.8 * gwWald * gwWi);
// Blütenteppiche. Bis dorthin, wo ein Punkt kleiner als eine Blüte wird, sind es einzelne Tupfen
vec3 gwBl = mix(uKl[3], uKl[4], gwWelch); float gwBk = gwBluet * gwWi * (1.0 - uKahl);
#ifdef GW_KARG
gwC = mix(gwC, gwBl, gwBk * 0.62);
#else
{ float auf = 1.0 - smoothstep(0.10, 0.34, gwPx), t = 0.62; if (gwBk > 0.01 && auf > 0.01) { vec2 q = mat2(0.8, 0.6, -0.6, 0.8) * gp * 1.9 + 2.6 * vec2(gwC3, terraNoise(gp * 0.31 + 9.0)), i = floor(q), f = q - i - 0.5; float z = terraHash(i); vec2 o = (vec2(terraHash(i + 7.3), z) - 0.5) * 0.56; float d = length(f - o), r = 0.2 + 0.16 * fract(z * 7.0); t = mix(0.62, 0.3 + 0.75 * smoothstep(r, r * 0.55, d) * step(0.34, z), auf); t *= mix(0.22, 1.0, smoothstep(5.0, 17.0, gwD)); } gwC = mix(gwC, gwBl, gwBk * t); }
#endif
gwC *= 1.0 + 0.13 * gwT; gwC = mix(gwC, roh * dot(gwC, vec3(0.3333)) / max(dot(roh, vec3(0.3333)), 0.05), 0.1);
// Erde, Fels in Schichten, Sand
vec3 gwGr = gwC, gwEr = uKl[8] * (0.8 + 0.5 * gwC3), gwSt = uKl[6]; gwC = mix(gwC, gwEr, gwErde);
if (gwFels > 0.004) { float y = gwP.y * 0.42 + gwB * 3.1 + gwA * 6.0, b = terraNoise(vec2(y, gwA * 5.0)), f = terraNoise(vec2(y * 4.3, gwC3 * 3.0)); vec3 st = mix(uKl[6], uKl[5], clamp(0.18 + 0.78 * b + 0.42 * (f - 0.4), 0.0, 1.15)); ${lib ? '' : 'st *= 1.0 - 0.45 * smoothstep(0.09, 0.0, abs(f - 0.5)) * (1.0 - smoothstep(0.3, 1.2, gwPx));'} gwSt = st; st = mix(st, gwC, 0.6 * smoothstep(0.62, 0.86, gwN.y + (gwC3 - 0.5) * 0.3)); gwC = mix(gwC, st, gwFels); }
vec3 gwSd = uKl[7] * (0.9 + 0.16 * gwC3); gwSd = mix(gwSd, mix(uKl[8], uKl[4], 0.35 * smoothstep(0.55, 0.75, gwB)), 0.72 * smoothstep(-3.0, -26.0, gwH)); gwC = mix(gwC, gwSd, gwSand);
tRough = mix(0.95, 0.85, gwFels);
vec2 gwWg = gwD < 260.0 ? gwWege(gp, (gwC3 - 0.5) * 0.55 + (terraNoise(gp * 1.7) - 0.5) * 0.4) : vec2(0.0); float gwWt = max(gwWg.x, gwWg.y); gwC = mix(gwC, gwWg.x > gwWg.y ? vec3(0.17, 0.165, 0.16) : vec3(0.33, 0.275, 0.2), gwWt); gwWi *= 1.0 - gwWt;
${SPUR_FARBE} gwSpec = mix(mix(0.32, 0.75, gwFels), 0.6, gwSand); gwDurch = 0.85 * gwWi;
${lib ? /* glsl */ `if (uFo > 0.01 && gwD < 620.0) {
  // Zehn Lagen aus Fotos: Rasen in den Mulden, magere Wiese auf den Kuppen, Bergwiese mit Steinen zum Fels hin, Laubstreu unter den Bäumen, Erde, Geröll am Fuß der Felsen, Kiesbänke im Sand, zwei Gesteine
  float grob = smoothstep(11.0, 46.0, gwD), k = uFo * (1.0 - smoothstep(320.0, 620.0, gwD)), wd = gwWi * smoothstep(0.25, 0.75, gwWald), gr = gwWi - wd, be = gr * smoothstep(0.34, 0.6, gwS + (gwB - 0.5) * 0.5 + 0.25 * smoothstep(0.18, 0.4, gwH / uAmp)), saft = (gr - be) * max(smoothstep(0.12, -0.2, gwTon + (gwC3 - 0.5) * 0.5), 0.8 * gwObn), ha = gwErde * smoothstep(0.46, 0.6, gwB * 0.55 + gwC3 * 0.45), ki = gwSand * smoothstep(0.56, 0.68, gwC3 * 0.6 + gwB * 0.4), fz = smoothstep(0.44, 0.56, gwB * 0.7 + gwA * 0.3 + (gwC3 - 0.5) * 0.25), fn = 1.0 - smoothstep(5.0, 15.0, gwD);
  if (gwFels > 0.03) { vec3 st = mix(gwSt, gwGr, 0.3 * smoothstep(0.62, 0.86, gwN.y + (gwC3 - 0.5) * 0.3)); gwWand(${LAGE.fels}, gwFels * (1.0 - fz), st, 0.6, gwP, gwN, dX, dY, grob, fn); gwWand(${LAGE.fels2}, gwFels * fz, st, 0.6, gwP, gwN, dX, dY, grob, fn); }
  gwLage(${LAGE.rasen}, saft, gwGr, 0.25, gp, dX.xz, dY.xz, grob); gwLage(${LAGE.wiese}, gr - be * smoothstep(6.0, 22.0, gwD) - saft, gwGr, 0.22, gp, dX.xz, dY.xz, grob); gwLage(${LAGE.berg}, be * smoothstep(6.0, 22.0, gwD), gwGr, 0.45, gp, dX.xz, dY.xz, grob); gwLage(${LAGE.laub}, wd, max(gwGr * 2.4, vec3(0.115, 0.095, 0.062)), 0.75, gp, dX.xz, dY.xz, grob);
  gwLage(${LAGE.erde}, gwErde - ha, gwEr, 0.45, gp, dX.xz, dY.xz, grob); gwLage(${LAGE.geroell}, ha, gwEr, 0.6, gp, dX.xz, dY.xz, grob); gwLage(${LAGE.kies}, ki, gwSd, 0.7, gp, dX.xz, dY.xz, grob); gwLage(${LAGE.sand}, gwSand - ki, gwSd, 0.35, gp, dX.xz, dY.xz, grob);
  if (gwWt > 0.02) { float q = 1.0 - gwWt; gwFar *= q; gwNrm *= q; gwRgh *= q; gwHoch *= q; gwSum *= q; gwLage(${LAGE.pflaster}, gwWg.x, vec3(0.2, 0.195, 0.19), 0.8, gp, dX.xz, dY.xz, grob); gwLage(${LAGE.weg}, gwWg.y * (1.0 - gwWg.x), vec3(0.33, 0.275, 0.2), 0.7, gp, dX.xz, dY.xz, grob); }
  if (gwSum > 0.0) { vec3 c = gwFar / gwSum; gwKorn = mix(1.0, dot(c, GWL) / max(dot(gwC, GWL), 0.004), k); gwC = mix(gwC, c, k); gwHohl = mix(0.5, gwHoch / gwSum, k); tNormalW = gwNrm / gwSum * k * 0.9; tRough = mix(tRough, clamp(gwRgh / gwSum, 0.35, 1.0), k * 0.8); }
}
` : ''}// Unter stehendem Gras ist es dunkel; wo keines mehr steht, geht das in die Farbe der Wiese über
#ifdef GW_KARG
gwC = mix(gwC, uKl[1], 0.3 * gwWi) * 1.4;          // hier steht wenig Gras, und das einfache Licht kennt keinen Widerschein: Der Boden selbst muss hell und grün sein
#else
gwC *= 1.0 - 0.42 * uRasen * gwWi * (1.0 - 0.9 * gwWald) * (1.0 - smoothstep(16.0, 74.0, gwD)) * (1.0 - 0.9 * gwObn);
#endif
#ifndef GW_KARG
{ float b = gBoe(gp, uTime); gwC *= 1.0 + gwWi * (0.17 * b - 0.05) * smoothstep(14.0, 60.0, gwD);
  if (uNight > 0.01) totalEmissiveRadiance += uNight * gwWi * (1.0 - 0.8 * gwWald) * (mix(gwC, uKl[4], 0.4) * b * b * 0.10 * smoothstep(10.0, 50.0, gwD) + gwBl * gwBk * 0.05 * (0.6 + 0.4 * sin(uTime * 0.5 + gwB * 20.0))); }          // nachts: Wellen aus Licht in den Böen, Blütenteppiche glimmen
#endif
// Stimmung der Gegend
{ float l = dot(gwC, vec3(0.2126, 0.7152, 0.0722)); gwC = mix(gwC, l * vec3(0.62, 0.92, 0.95), 0.4 * gwM.x) * (1.0 - 0.26 * gwM.x); gwC = mix(gwC, gwC * vec3(1.17, 0.95, 0.97) + vec3(0.010, 0.002, 0.004), gwM.y); }
}
tSkyVis = 1.0 - 0.42 * vKarte.y;
#ifdef GW_KARG
tSkyVis *= 1.8;
#endif
${orte ? ORT_FARBE : ''}
// Nässe: Regen und der Saum der Wellen (render/nass.js). Gras saugt nichts auf; unter dem Spiegel glänzt nichts, dort ist kein Rand zwischen Luft und Wasser
if (gwH > -0.9 && (uWet > 0.01 || gwH < uNass.y * 3.0)) {
  float gr = 1.0 - gwFels - gwSand, korn = mix(gwC3, gwB, 0.3), luft = smoothstep(-0.12, 0.03, gwH), ho = clamp(1.25 - gwHohl * 1.5, 0.0, 1.0); vec3 w = nass(gwH, gwN.y, ho, korn, tRough); gwC *= mix(w.x, 1.0, 0.7 * max(gr, 0.0)) * mix(vec3(1.0), vec3(0.96, 1.0, 1.03), w.z);
  w.z *= luft * (1.0 - 0.75 * max(gr, 0.0)); tRough = mix(tRough, w.y, luft); gwSpec = mix(gwSpec, 1.0, w.z); tNormalW *= 1.0 - 0.7 * w.z * ho; tMirror = 0.55 * w.z * smoothstep(0.93, 0.99, gwN.y) * (1.0 - smoothstep(60.0, 140.0, gwD));
  // Spülsaum: Wo die Welle gerade umkehrt, liegt eine dünne, zerrissene Kante aus Schaum
  if (uNass.z > 0.5 && gwD < 160.0) { float e = nassWelle(korn) - (gwH + (korn - 0.5) * 0.7 * uNass.y), s = smoothstep(-0.01 - gwPx * 0.3, 0.012, e) * (1.0 - smoothstep(0.02, 0.10 + 0.05 * gwC3, e)); if (s > 0.01) { s = gwSchaum(gp + uTime * 0.02, s, gwD); gwC = mix(gwC, vec3(0.80, 0.83, 0.82), 0.8 * s); tMirror *= 1.0 - s; tRough = mix(tRough, 0.8, s); } }
}
diffuseColor.rgb *= gwC;`;

/** Der Stoff des Bodens. key: Fingerabdruck der Programme, glsl: sein Bodenprogramm, vertexPars/-Normal/-Begin: Übergänge der Kacheln (terrain.js) */
export function bodenStoff({ key, glsl, sea, orte, uniforms = {}, vertexPars = '', vertexNormal, vertexBegin }) {
  const lib = isPBR(), O = !!orte;
  // Sein Bodenprogramm rechnet in den Ecken des Geländes, nicht in jedem Bildpunkt: Es darf beliebig fein schwanken, und was feiner ist als
  // ein Bildpunkt, wäre nur Griesel. So wird daraus ein ruhiges Muster, das beim Gehen stehen bleibt – und billiger ist es auch
  const ROH = `{ vec3 n = normalize(vTerraN); float s = length(n.xz) / max(n.y, 0.08), h = vTerraWPos.y - ${sea.toFixed(2)}; vRoh = sqrt(gBoden(vTerraWPos, n, h, clamp(0.78 - h / 620.0 - s * 0.35, 0.0, 1.0))); }\n`;
  return gewand(base({ roughness: 0.95 }), { wasserlicht: false, faerb: 'B', key: `gw-boden-${key}-${lib ? 1 : 0}-${O ? 1 : 0}`, uniforms: { ...bodenU, ...spurU, ...wegeU, ...uniforms, ...(orte?.uniforms || {}), ...(lib ? bodenFotoU : {}) }, vertexPars: `${vertexPars}varying vec3 vRoh;\n${glsl}\n`, vertexNormal, vertexBegin, vertexMain: ROH, fragmentPars: `${lib ? '' : '#define GW_KARG\n'}${WEGE_GLSL}uniform vec2 uGenFar;\nvarying vec3 vRoh;\n${BOE_GLSL}${O ? ORT_PARS : ''}${lib ? KORN : ''}${MASKE}${MUT}${NASS_GLSL}${SCHAUM_GLSL}${TIEFE_GLSL}${BEWUCHS_GLSL}${GRUNDFARBE_GLSL}\n`, fragmentMap: FARBE(sea, lib, O), fragmentFinal: 'tEdge = smoothstep(uGenFar.x, uGenFar.y, length(vTerraWPos.xz - cameraPosition.xz));\n' });
}
