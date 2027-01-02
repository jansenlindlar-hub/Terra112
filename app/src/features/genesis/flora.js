// Bewuchs einer Welt, deren Arten sich niemand ausgedacht hat.
//
// Jede Art kommt von GENESIS als Netz in zwei Fassungen (bis 6000 und bis 350 Dreiecke) und mit einem Programm, das sagt, wo
// sie gern steht. Damit ein Telefon ganze Wälder davon zeichnen kann, gibt es eine dritte Fassung: ein Bild der Art, einmal
// aufgenommen, als Fläche aus zwei Dreiecken. Ganz nah das volle Netz, dann das einfache, weiter weg das Bild.
//
// Häuser und ihre Bewohner verteilt siedlung.js; die Gestalten der Familie (evolve/familie.js) gibt es je nur einmal, dort, wo
// man ankommt.
//
// Wo etwas steht, wird nicht gespeichert: Es folgt aus dem Ort (fester Zufall je Feld). Man kann weggehen und wiederkommen,
// und dieselbe Pflanze steht noch da – solange GENESIS sie nicht verändert hat.

import * as THREE from '../../../vendor/three.min.js';
import { BEWUCHS } from '../../core/quality.js';
import { base, isPBR } from '../../render/materials/common.js';
import { STROM_GLSL } from '../../render/stroemung.js';
import { Siedlung } from './siedlung.js';
import { Rasen } from './rasen.js';
import { einstimmen } from './farbklang.js';
import { gewand, lage, rauschen, FAERB, faerbU } from './stoff.js';
import { allee, belaube, gestruepp, haine, pflanze } from './haine.js';
import { LAUB_FARBE, LAUB_MAIN, LAUB_NORMAL, LAUB_VERTEX, holeLaub, laubDa, laubPars, laubTiefe, laubU } from './laub.js';
import { LAGE, bodenFotoU } from './bodenfotos.js';
import { KORN } from './boden.js';
import { gedaempft, natuerlich } from './natur.js';
import { Schar, rast } from './lebendig/schar.js';
import { Herden } from './lebendig/herde.js';
import { DORF } from './lebendig/liste.js';
import { baueHaus, hausplan } from './haeuser.js';
import { bildnetz, hausnetz, hausstoff } from './hauskleid.js';
import { nurKarte } from '../../render/schlank.js';
import { Dorfkram } from './dorfkram.js';
import { KLEID, KLEID_PARS, OHNE } from './kleid.js';
import { lichtung, wachsen } from './meer/lichtung.js';

// Größenklassen: Feldgröße, Sichtweite, volles Netz bis, einfaches Netz bis (Meter)
const CLASS = [
  { min: 4.5, cell: 128, far: 1500, full: 36, lod: 230 },
  { min: 1.4, cell: 64, far: 470, full: 19, lod: 105 },
  { min: 0.35, cell: 32, far: 150, full: 9, lod: 34 },
  { min: 0, cell: 16, far: 52, full: 4.6, lod: 12.5 },
];
const COLS = 8, ROWS = 24, TILE = 128, ARTEN = 106, REC = 8, MAX_FULL = 20, MAX_LOD = 200;
const RF = 900, RWEIT = 4300, RMASS = 165;                                                    // Riesen am Himmel: Feld [m], Sicht [m], größtes Maß [m]
const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), bruch = (x) => x - Math.floor(x);
const hash = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };

/**
 * Bei manchen Netzen läuft das Dreieck gegen die Normale seiner Ecken. Beidseitig gezeichnet, dreht die Grafikkarte dann gerade die Seite
 * weg, die man sieht: Die Sonnenseite wäre schwarz. Darum richtet sich der Umlauf nach der Normale.
 */
function richte(I, p, n) {
  const o = I.slice(); for (let i = 0; i < o.length; i += 3) { const a = o[i] * 3, b = o[i + 1] * 3, c = o[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]; if ((uy * vz - uz * vy) * (n[a] + n[b] + n[c]) + (uz * vx - ux * vz) * (n[a + 1] + n[b + 1] + n[c + 1]) + (ux * vy - uy * vx) * (n[a + 2] + n[b + 2] + n[c + 2]) < 0) { const t = o[i + 1]; o[i + 1] = o[i + 2]; o[i + 2] = t; } } return o;
}

// Die enge Schattenkarte um die Figur (render/engine.js) reicht 26 m weit. Was weiter weg steht, muss sie nicht zeichnen – sein Schatten liegt
// in der weiten Karte. Darum stehen die nahen Dinge in jeder Liste vorn (nah: wie viele; −1 heißt alle). In der weiten Karte ist ein Bildpunkt einen
// Viertelmeter groß: Was kleiner ist als ein Mensch (klein), gibt dort nur einen Fleck und bleibt weg
const NUR_NAH = (r, m, c, sc) => { m.alle = m.count; if (sc.right - sc.left >= 100) { if (m.klein) m.count = 0; } else if (m.nah >= 0) m.count = Math.min(m.count, m.nah); }, WIEDER = (r, m) => { m.count = m.alle; };
const rein = (msh, M, o, n, nah) => { const A = msh.instanceMatrix.array; let i = n; if (nah) { i = msh.nah++; if (i < n) A.copyWithin(n * 16, i * 16, i * 16 + 16); } for (let k = 0; k < 16; k++) A[i * 16 + k] = M[o + k]; };

const WIND_PARS = STROM_GLSL + 'uniform float uTime;\nuniform float uWind;\nuniform float uSea;\nuniform vec4 uKind;\nvarying vec4 vLok;\n';     // uKind: Höhe, Nachgiebigkeit, Leuchten, Wuchs · vLok: Stelle am Ding selbst, Höhe 0…1
const MESH_BEGIN = /* glsl */ `
vec3 transformed = vec3(position) * uKind.w; vLok = vec4(position, clamp(position.y / max(uKind.x, 0.01), 0.0, 1.0));
{ vec3 ip = instanceMatrix[3].xyz; float ph = dot(ip.xz, vec2(0.13, 0.17)), q = clamp(position.y / max(uKind.x, 0.01), 0.0, 1.2); q *= q;
  if (ip.y < uSea - 0.6) { vec2 d = terraDuenung(ip + position * 0.7) * (q * uKind.x * 0.13 * (0.3 + uKind.y)); mat3 M = mat3(instanceMatrix); transformed += transpose(M) * vec3(d.x, 0.0, d.y) / max(dot(M[0], M[0]), 1e-6); }          // unter Wasser wiegt die Strömung (render/stroemung.js), nicht der Wind
  else transformed.xz += vec2(0.8, 0.6) * ((sin(uTime * 1.25 + ph) * 0.6 + sin(uTime * 2.7 + ph * 2.1 + position.y * 0.6) * 0.3) * q * uKind.x * 0.055 * uKind.y * uWind); }
`;
const OBER_VPARS = 'varying vec3 vLn; varying vec2 vDr;\n', OBER_VMAIN = 'vLn = objectNormal; vDr = normalize(vec2(instanceMatrix[0].x, instanceMatrix[0].z) + 1e-5);\n', OBER_PARS = () => (isPBR() ? `#define GW_FOTO\nuniform vec4 uOber; varying vec3 vLn; varying vec2 vDr;\n${KORN}` : '');
// Oberfläche. Große Blätter und Körper wären glatte Flächen: Adern und Flecken geben ihnen Haut. Innen und am Fuß ist es dunkler, und
// Blätter lassen die Sonne durch (stoff.js). uForm: Radius, Pflanze 0/1, schwebt am Himmel 0…1, Maß (m je Einheit). Was schwebt, sieht man von unten: Es ist dünn wie ein Segel, und die Sonne scheint hindurch
const HAUT = /* glsl */ `
{ float gr = max(uKind.x, uForm.x * 1.4), s = 5.0 / max(gr, 0.25), n = terraNoise(vLok.xz * s * 2.3 + vLok.y * s * 1.7 + 3.0), a = atan(vLok.z, vLok.x), ad = terraNoise(vec2(a * 9.0, length(vLok.xz) * s * 1.3 + vLok.y * s)), r = length(vLok.xz) / max(uForm.x, 0.01), fern = 1.0 - smoothstep(0.02, 0.10, fwidth(a) * step(0.05, r));
#ifdef GW_LAUB
  if (vBlatt.z > 0.245) { fern = 0.0; ad = 0.5; n = 0.38 + 0.3 * n; }          // Blätter haben ihre eigenen Adern (laub.js)
#endif
  diffuseColor.rgb *= (0.84 + 0.30 * n) * mix(1.0, 0.86 + 0.26 * ad, 0.7 * fern * uForm.y) * mix(0.62, 1.06, max(smoothstep(0.05, 0.65, r), smoothstep(0.3, 0.9, vLok.w)));
  tSkyVis = mix(0.42, 1.0, smoothstep(0.0, 0.34, vLok.w)) * (1.0 - 0.4 * vKarte.y); gwDurch = 0.95 * uForm.y; gwSpec = mix(0.8, 0.45, uForm.y); tNormalW = uSunDir * (0.34 * uForm.y); gwDuenn = 0.30 * uForm.y + 0.75 * uForm.z * (0.55 + 0.6 * n) * (1.0 - 0.45 * ad);
  // Nachts leuchtet, was wächst, von innen: am Fuß kaum, in Adern und Spitzen satt, langsam atmend. Alles andere glimmt gerade so, dass man die Form sieht
  if (uNight > 0.01) totalEmissiveRadiance += diffuseColor.rgb * (0.3 + 1.1 * diffuseColor.rgb) / (1.0 + 4.0 * dot(diffuseColor.rgb, diffuseColor.rgb) * 0.333) * (uNight * (0.025 + 0.05 * uForm.z + uForm.y * 0.34 * smoothstep(0.3, 1.0, max(vLok.w, 0.8 * r)) * (0.35 + 0.9 * ad)) * (0.72 + 0.28 * sin(uTime * 0.45 + dot(vTerraWPos.xz, vec2(0.11, 0.083)) + vLok.w * 3.0))); }
`;
/**
 * Fotografierte Haut für alles, was kein Blatt ist: Fels für die Steine und Säulen, Rinde für verholzte Stiele. Gemalt wird in den Maßen des Dings, von drei Seiten, damit nichts schwimmt, wenn es wandert.
 * uOber: Lage im Fotostapel (−1: keine), wie oft je Meter mehr, wie weit die Farbe des Fotos gilt, Moos
 */
const OBER = /* glsl */ `
#ifdef GW_FOTO
if (uOber.x > -0.5 && uFo > 0.01
#ifdef GW_LAUB
 && vBlatt.z < 0.002
#endif
) { vec3 oP = vLok.xyz * uOber.y, oN = normalize(vLn); float oD = length(vTerraWPos - cameraPosition), da = uFo * uBm[int(uOber.x + 0.5)].w; gwWand(int(uOber.x + 0.5), 1.0, diffuseColor.rgb, uOber.z, oP, oN, dFdx(oP), dFdy(oP), smoothstep(18.0, 60.0, oD), 1.0 - smoothstep(4.0, 12.0, oD)); float oS = max(gwSum, 1e-4); vec3 g = gwNrm / oS, oG = vec3(vDr.x * g.x + vDr.y * g.z, g.y, vDr.x * g.z - vDr.y * g.x);
  diffuseColor.rgb = mix(diffuseColor.rgb, gwFar / oS, da); tNormalW += oG * (0.95 * da); tRough = mix(tRough, clamp(gwRgh / oS, 0.35, 1.0), da); gwSpec = mix(gwSpec, 0.5, da);
  if (uOber.w > 0.01) { float oM = uOber.w * smoothstep(0.35, 0.85, normalize(vTerraN).y * 0.7 + terraNoise(vTerraWPos.xz * 2.1 + vTerraWPos.y) * 0.45) * smoothstep(0.3, 0.6, terraNoise(vTerraWPos.xz * 9.0 + 5.0) * 0.6 + gwHoch / oS * 0.5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.075, 0.105, 0.018) * (0.7 + 0.7 * terraNoise(vTerraWPos.xz * 45.0)), 0.8 * oM * da); tRough = mix(tRough, 0.95, oM); } }
#endif
`;
const GLOW = HAUT + OBER + 'totalEmissiveRadiance += diffuseColor.rgb * uKind.z * (0.04 + 0.62 * uNight) * (0.72 + 0.28 * sin(uTime * 0.6 + dot(vTerraWPos.xz, vec2(0.21, 0.17))));\n';
// An Häusern leuchten nur die Leuchtsteine, am Tag kaum, nachts warm. Wie stark, steht in der Deckkraft der Eckenfarbe: Wer ein
// paar Lampen setzt, bekommt Lampen; ganze Wände aus Leuchtstein glimmen nur
const HAUS = /* glsl */ `
#ifdef GW_HAUS
if (uFo > 0.01 && vSt > 0.5 && vSt < 3.5) { // Mauer, Zierde, Dach aus Fotos (bodenfotos.js); uHaus: ihre Lagen und ein Zufall. Ein Dach aus Stufen ist oben gedeckt, seine Stirnseiten sind Holz oder Stein
  vec3 oN = normalize(vLn), oP = vLok.xyz + uHaus.w * 3.0; float oD = length(vTerraWPos - cameraPosition), st = floor(vSt + 0.5); int L = int((st < 1.5 ? uHaus.x : st < 2.5 ? uHaus.y : uHaus.z) + 0.5); if (st > 2.5 && abs(oN.y) < 0.5) L = int(uHaus.y + 0.5); float da = uFo * uBm[L].w;
  gwWand(L, 1.0, diffuseColor.rgb, 0.62, oP * 2.38, oN, dFdx(oP) * 2.38, dFdy(oP) * 2.38, 0.45 * smoothstep(26.0, 90.0, oD), 0.0); float oS = max(gwSum, 1e-4); vec3 g = gwNrm / oS, oG = vec3(vDr.x * g.x + vDr.y * g.z, g.y, vDr.x * g.z - vDr.y * g.x), c = gwFar / oS;
  float nass = smoothstep(1.4, 0.0, vLok.y + 0.7 * terraNoise(vLok.xz * 1.3)) * 0.5 + 0.35 * smoothstep(0.55, 0.8, terraNoise(vec2(dot(vLok.xz, vec2(1.0, 0.7)) * 2.1, vLok.y * 0.35))), alt = smoothstep(0.4, 0.75, terraNoise(vLok.xy * 0.9 + vLok.zz * 0.7 + uHaus.w)); c *= 1.0 - 0.32 * nass; c = mix(c, vec3(dot(c, vec3(0.3333))) * vec3(0.92, 0.95, 0.86), 0.3 * alt); // Regenfahnen, dunkler Sockel, ausgeblichene Flecken
  float mo = smoothstep(0.5, 0.8, terraNoise(vLok.xz * 1.9 + vLok.y * 0.6) * 0.7 + 0.4 * oN.y + 0.3 * smoothstep(1.2, 0.0, vLok.y)) * smoothstep(0.35, 0.65, gwHoch / oS); c = mix(c, vec3(0.075, 0.1, 0.022), 0.5 * mo); diffuseColor.rgb = mix(diffuseColor.rgb, c, da); tNormalW += oG * (0.95 * da); tRough = mix(tRough, clamp(gwRgh / oS, 0.35, 1.0), da); }
#endif
`;
const LAMPE = HAUT + HAUS + 'float gLampe = clamp((1.0 - diffuseColor.a) * 2.0, 0.0, 1.0); diffuseColor.a = 1.0;\ntotalEmissiveRadiance += mix(diffuseColor.rgb, vec3(1.0, 0.66, 0.3), 0.5) * gLampe * (0.05 + 0.5 * uNight);\n';

const CARD_PARS = 'attribute vec4 aAt;\nattribute vec4 aHow;\nuniform float uTime;\nuniform float uWind;\nvarying vec2 vCard;\nvarying vec2 vTile;\nvarying float vGlow;\nvarying float vFa;\n';   // aAt: Ort, Größe · aHow: Kachel, Spiegelung, Zufall, Leuchten + 2 × Art der Wunschfarbe + 6, wo es Laub ist
const CARD_BEGIN = /* glsl */ `
vec3 cR = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
float cW = sin(uTime * 1.25 + dot(aAt.xz, vec2(0.13, 0.17))) * position.y * position.y * 0.03 * uWind;
vec3 transformed = aAt.xyz + cR * ((position.x * aHow.y + cW) * aAt.w) + vec3(0.0, position.y * aAt.w, 0.0);
vCard = vec2(position.x + 0.5, position.y); vTile = vec2(mod(aHow.x, ${COLS}.0), floor(aHow.x / ${COLS}.0)); float cL = step(5.9, aHow.w), cA = aHow.w - 6.0 * cL; vFa = floor(cA * 0.5 + 1e-3); vGlow = cA - 2.0 * vFa; vFa += 3.0 * cL;
`;

/**
 * Die Felder einer Größenklasse. Wer Land oder Bauten ändert, leert sie von überall her mit clear() und delete(). Weg ist ein Feld damit nicht: Es gilt als alt und bleibt stehen, bis es neu gesät ist.
 * Neu gesät wird nur ein Bruchteil je Bild; ohne das stünde der ganze Wald sekundenlang nicht mehr da, sobald GENESIS irgendwo einen Stein setzt. size zählt die frischen: Danach fragt, wer auf den Bewuchs wartet
 */
export class Felder extends Map {
  constructor() { super(); this.alte = 0; }
  get size() { return super.size - this.alte; }
  get alle() { return super.size; }
  set(k, e) { if (super.get(k)?.alt) this.alte--; return super.set(k, e); }
  delete(k) { const e = super.get(k); if (!e) return false; if (!e.alt) { e.alt = true; this.alte++; } return true; }
  clear() { for (const e of super.values()) e.alt = true; this.alte = super.size; }
  /** Wirklich weg */
  weg(k) { if (super.get(k)?.alt) this.alte--; return super.delete(k); }
  leeren() { super.clear(); this.alte = 0; }
}
/** Was grün ist und eine Wunschfarbe annimmt (stoff.js · faerbU); Steine, Tiere und Gebilde behalten ihre */
const GRUEN = new Set(['pflanze', 'strauch', 'baum']);
/** Welche Wunschfarbe: 0 keine, 1 wie Bäume und Sträucher, 2 wie Blumen */
const wunschArt = (a) => (a.dom === 'bauwerk' || !GRUEN.has(a.art) ? 0 : a.art === 'pflanze' && a.height < 1.7 ? 2 : 1);

export class Flora {
  /** @param {object} o { scene, engine, h: (x, z) → Höhe, level: Höhe des Wasserspiegels – von dort rechnen die Arten, seed, heim: {x, z}, wo die Familie zu Hause ist } */
  constructor({ scene, engine, h, level = 0, seed = 1, heim = null, laune = null, frei = null }) {
    this.scene = scene; this.engine = engine; this.h = h; this.level = level; this.group = new THREE.Group(); scene.add(this.group);
    this.seed = seed | 0; this.kinds = []; this.cells = CLASS.map(() => new Felder()); this.shared = { uTime: { value: 0 }, uWind: { value: 1 }, uSea: { value: level } };
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this._d = new THREE.Vector3(); this._clock = 0; this._zellnr = 0; this._at = new THREE.Vector3(1e9, 0, 0); this._dir = new THREE.Vector3();
    holeLaub(engine.renderer, engine.level !== 'low'); this.laubTiefe = laubTiefe();
    this.fein = 1; this.stats = { full: 0, lod: 0, cards: 0, tris: 0 }; this.todo = []; this.extra = []; this.gaeste = []; this.frei = frei; this.dorf = new Siedlung({ h, level, seed, laune, frei }); if (frei) { this.rasen = new Rasen({ scene, engine, h, flora: this }); this.cells.push(this.rasen); this.schar = new Schar({ engine, gruppe: this.group }); this.herden = new Herden({ h, level, seed, frei, dorf: this.dorf }); this.kram = new Dorfkram({ engine, gruppe: this.group, shared: this.shared }); this.leute = DORF.map((id, i) => [hash(i, seed, 5), id]).sort((p, q) => p[0] - q[0]).slice(0, 12).map((q) => q[1]); }      // Gras gibt es nur in der Welt von GENESIS; wer die Felder leert, leert auch das Gras
    this.heim = heim; this._ort = new THREE.Vector3(); this._himmelNeu();
    this._atlas(); this._cards();
  }

  /** Eine Welt ohne Gras und Haine: Eis, Lava, Mond (schoepfung/welten.js) */
  kahl() { this.rasen?.dispose(); this.rasen = null; }

  /** Wie viel von selbst wächst, als Faktor: Bäume und Sträucher, Blumen (schoepfung · „mehr Bäume“). Was steht, bleibt, bis sein Feld neu gesät ist */
  setMenge(b = 1, l = 1) { if ((this.menge?.[1] ?? 1) === b && (this.menge?.[2] ?? 1) === l) return; this.menge = [1, b, l]; for (const c of this.cells) c.clear(); this._clock = 0; }

  get scale() { return this.engine.floraReach ?? BEWUCHS[this.engine.level]; }

  // ───────────────────────────────────────────────────── Bilder der Arten ──

  _atlas() {
    // Der Bogen selbst braucht keine Tiefe (das waren 12 MB, die nie jemand las). Jede Art wird auf einer eigenen kleinen Fläche aufgenommen, mit vierfacher Kantenglättung, und dann auf ihren Platz kopiert
    this.rt = new THREE.WebGLRenderTarget(COLS * TILE, ROWS * TILE, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    this.feld = new THREE.WebGLRenderTarget(TILE, TILE, { depthBuffer: true, samples: Math.min(4, this.engine.renderer.capabilities.maxSamples || 0), resolveDepthBuffer: false, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.shot = new THREE.Scene(); this.lens = new THREE.OrthographicCamera(-1, 1, 1, 0, -50, 50); this.fresh = true;
    // Aufnahme: Farbe (als Wurzel gespeichert, damit dunkle Töne nicht stufen) mit etwas eigener Verschattung
    this.film = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'attribute vec3 color; varying vec3 vC; varying vec3 vN; void main(){ vC = color; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec3 vC; varying vec3 vN; void main(){ float u = normalize(vN + 1e-5).y; gl_FragColor = vec4(sqrt(clamp(vC * (0.72 + 0.28 * abs(u)), 0.0, 1.0)), 1.0); }' });
    this.filmLaub = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...laubU, uKrone: { value: new THREE.Vector4(0, 1, 1, 0) } }, vertexShader: `${LAUB_VERTEX}attribute vec3 color; varying vec3 vC; varying vec3 vN; varying vec3 vP; void main(){ vC = color; vN = normal; vP = position; vBlatt = aBlatt; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      // In der Ferne zeigt eine Krone keine Blätter mehr, nur Ballen und das Dunkel dazwischen: Was tief in ihr oder unten liegt, bekommt wenig Himmel ab. uKrone: unten, oben, Halbmesser, wie sehr das gilt (Hängendes lässt mehr Licht ein)
      fragmentShader: `${laubPars(false)} uniform vec4 uKrone; varying vec3 vC; varying vec3 vN; varying vec3 vP; void main(){ float u = normalize(vN + 1e-5).y, h = 1.0, a, z; vec2 q; vec4 l; if (gwBlatt(a, q, l, z) < 0.38) discard; if (a > 0.5) { float y = clamp((vP.y - uKrone.x) / max(uKrone.y - uKrone.x, 0.1), 0.0, 1.0), d = length(vec3(vP.xz / uKrone.z, (y - 0.5) * 2.0)); h = mix(1.0, mix(0.38, 1.0, smoothstep(0.42, 0.98, d)) * mix(0.6, 1.12, smoothstep(0.0, 0.85, y)), uKrone.w); } vec3 c = vC; if (a > 2.5) c = gwLaubTon(c, gwLin(l.rgb), texture2D(tLaubF, gwOrt).a); c *= h * (0.72 + 0.28 * abs(u)); gl_FragColor = vec4(sqrt(clamp(a > 0.5 ? gwSatt(c) : c, 0.0, 1.0)), 1.0); }` });
  }

  _picture(k) {
    const r = this.engine.renderer, t = r.getRenderTarget(), auto = r.autoClear, S = k.size, x = (k.tile % COLS) * TILE, y = Math.floor(k.tile / COLS) * TILE;
    this.lens.left = -S / 2; this.lens.right = S / 2; this.lens.top = S; this.lens.bottom = 0; this.lens.near = -S * 2; this.lens.far = S * 2; this.lens.updateProjectionMatrix(); this.lens.rotation.set(0, 0.6, 0); this.lens.updateMatrixWorld();
    if (k.laub) { const { position: p, aBlatt: t } = k.full.geometry.attributes, B = t.array; let u = 1e9, o = 0, w = 0.1; for (let i = 0; i < p.count; i++) if (B[i * 4 + 2] > 63) { const y = p.getY(i); u = Math.min(u, y); o = Math.max(o, y); w = Math.max(w, Math.hypot(p.getX(i), p.getZ(i))); } this.filmLaub.uniforms.uKrone.value.set(u, o, w, k.krone); }
    const m = new THREE.Mesh(k.bild || k.full.geometry, k.laub ? this.filmLaub : this.film); m.frustumCulled = false; this.shot.add(m);
    const c = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(), pad = 3, sh = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; r.autoClear = false; r.setClearColor(0x000000, 0);
    if (this.fresh) { this.fresh = false; r.setRenderTarget(this.rt); r.clear(true, false, false); this._klein(); }
    const F = this.feld; F.viewport.set(0, 0, TILE, TILE); r.setRenderTarget(F); r.clear(true, true, true); F.viewport.set(pad, pad, TILE - pad * 2, TILE - pad * 2); r.setRenderTarget(F); r.render(this.shot, this.lens);
    { const gl = r.getContext(), st = r.state; r.setRenderTarget(null); st.bindFramebuffer(gl.FRAMEBUFFER, r.properties.get(F).__webglFramebuffer); st.bindTexture(gl.TEXTURE_2D, r.properties.get(this.rt.texture).__webglTexture); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, x, y, 0, 0, TILE, TILE); st.unbindTexture(); st.bindFramebuffer(gl.FRAMEBUFFER, null); }
    r.setRenderTarget(t); r.autoClear = auto; r.setClearColor(c, a); r.shadowMap.needsUpdate = sh; this.shot.remove(m);
    // Die Verkleinerungen entstehen einmal, wenn gerade keine weitere Aufnahme folgt, nicht nach jeder einzelnen für den ganzen Bogen
    clearTimeout(this._kleinUhr); this._kleinUhr = setTimeout(() => this._klein(), 60);
  }
  _klein() { const r = this.engine.renderer, gl = r.getContext(), T = r.properties.get(this.rt.texture).__webglTexture; if (!T || this.engine.contextLost) return; r.state.bindTexture(gl.TEXTURE_2D, T); gl.generateMipmap(gl.TEXTURE_2D); r.state.unbindTexture(); }

  _cards() {
    const max = this.maxCards = this.engine.level === 'high' ? 26000 : this.engine.level === 'low' ? 5000 : 14000, g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.how = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.at.setUsage(THREE.DynamicDrawUsage); this.how.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aAt', this.at); g.setAttribute('aHow', this.how); g.instanceCount = 0;
    const mat = gewand(base({ alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85 }), {
      key: 'gen-card', uniforms: { ...this.shared, ...faerbU, tKinds: { value: this.rt.texture } }, vertexPars: CARD_PARS, vertexBegin: CARD_BEGIN,
      fragmentPars: '#define GW_RUECK vec3(0.0, 0.0, 1.0)\nuniform sampler2D tKinds;\nuniform vec4 uFaerbP, uFaerbL;\nvarying vec2 vCard;\nvarying vec2 vTile;\nvarying float vGlow;\nvarying float vFa;\n',
      fragmentColor: /* glsl */ `
vec2 cu = (vTile + mix(vec2(${(3 / TILE).toFixed(5)}), vec2(${(1 - 3 / TILE).toFixed(5)}), clamp(vCard, 0.0, 1.0))) / vec2(${COLS}.0, ${ROWS}.0);
vec4 cc = texture2D(tKinds, cu); diffuseColor.a = cc.a; diffuseColor.rgb *= cc.rgb * cc.rgb / max(cc.a * cc.a, 0.05); float cL = step(2.5, vFa), cF = vFa - 3.0 * cL; if (cF > 1.5) { ${FAERB('uFaerbL')} } else if (cF > 0.5) { ${FAERB('uFaerbP')} } tSkyVis = (0.5 + 0.5 * vCard.y) * (1.0 - 0.4 * vKarte.y)${isPBR() ? '' : ' * 1.7'}; gwSpec = 0.4; gwDurch = 0.5;          // die sparsame Stufe kennt keinen Widerschein
if (cL > 0.5) { vec2 cM = vCard - vec2(0.5, 0.55); gwDuenn = 0.6 + 1.6 * min(dot(cM, cM), 0.25); gwDurch = 0.1; gwSpec = 0.12; tNormalW = uSunDir * 0.36; }          // Laub: Licht von der Seite greift um die Krone herum, Gegenlicht scheint durch sie, am Rand am meisten
totalEmissiveRadiance += diffuseColor.rgb * (vGlow * (0.04 + 0.62 * uNight) + uNight * 0.16 * vCard.y * vCard.y * (0.3 + 1.1 * diffuseColor.rgb));`,
      // beleuchtet wie eine runde Krone, nicht wie eine Tafel; Laub ist ganz Kugel: Kommt die Sonne von der Seite, liegt eine Hälfte im Licht
      fragmentNormal: 'normal = normalize(vec3((vCard.x - 0.5) * 1.3, (vCard.y - 0.35) * 1.1 + 0.25, 0.75));\nif (cL > 0.5) { vec2 cK = vec2((vCard.x - 0.5) * 1.8, (vCard.y - 0.45) * 0.9 + 0.2); normal = normalize(vec3(cK, sqrt(max(0.06, 1.0 - dot(cK, cK))))); }\n',
    });
    this.cards = new THREE.Mesh(g, mat); this.cards.frustumCulled = false; this.cards.receiveShadow = true; this.group.add(this.cards);
  }

  // ─────────────────────────────────────────────────────────────── Arten ──

  /** Übernimmt die Arten eines Schnappschusses. Unveränderte bleiben stehen; neue wachsen heran. @param {boolean} calm true: alles ist schon ausgewachsen */
  setKinds(arten, calm = false) {
    if (this.rasen && lage.klang) { const B = haine(this.seed, lage.klang); arten = [...arten.slice(0, ARTEN - B.length), ...B]; }        // dazu die Bäume dieser Welt
    const old = new Map(this.kinds.map((k) => [k.id, k])), used = new Set(), next = [];
    for (const a of arten.slice(0, ARTEN)) { const sig = a.quelltext + a.dichte + a.name; const k = old.get(a.id); if (k && k.sig === sig) { next.push(k); used.add(k.tile); old.delete(a.id); } }
    const free = []; for (let i = 0; i < ARTEN; i++) if (!used.has(i)) free.push(i);
    const keep = new Set(next.map((k) => k.id)), dirty = new Set();
    for (const k of old.values()) { dirty.add(k.cls); this._drop(k); }
    this.todo = []; for (const a of arten.slice(0, ARTEN)) if (!keep.has(a.id)) this.todo.push({ a, tile: free.shift(), calm });
    const zuerst = (x) => (x.a.dom === 'bauwerk' ? 0 : x.a.dom === 'mensch' ? 1 : 2); this.todo.sort((p, q) => zuerst(p) - zuerst(q));          // erst die Häuser und ihre Bewohner: Nach den Dörfern richtet sich alles andere
    // Was steht, bleibt stehen, auch wenn seine Art jetzt eine andere Nummer hat; ausgestorbene Arten verschwinden sofort
    { const platz = new Map(next.map((k, i) => [k, i])), um = this.kinds.map((k) => platz.get(k) ?? -1); if (um.some((j, i) => j !== i)) for (let c = 0; c < CLASS.length; c++) for (const e of this.cells[c].values()) for (let i = 5; i < e.d.length; i += REC) e.d[i] = um[e.d[i]] ?? -1; }
    this.kinds = next; for (const c of dirty) this.cells[c].clear(); this._himmelNeu(); this._siedeln();
    this._clock = 0;
  }
  /** Sind alle Häuser und Bewohner da, stehen auch die Dörfer fest. Wo ein Haus hinkommt oder verschwindet, muss alles andere neu Platz nehmen. */
  _siedeln() { if (!this.todo.some((x) => x.a.dom === 'bauwerk' || x.a.dom === 'mensch') && this.dorf.setKinds(this.kinds)) for (const c of this.cells) c.clear(); }
  /** Neues Land: Die Dörfer suchen sich neue Plätze, und was auf dem alten stand, ist sofort fort */
  neuesLand() { this.herden?.leere(); this.dorf.neuesLand(); this._himmelNeu(); for (const c of this.cells) c.leeren(); }
  /** Nur in diesem Kreis hat sich der Boden geändert (ein neuer Teich): Was dort steht, sucht sich neue Plätze. Liegt ein Dorf darin, zieht es ganz um */
  leereIm(x, z, r) {
    if (this.dorf.zu(x, z, r, true)) { this.dorf.neuesLand(); for (const c of this.cells) c.clear(); return; } this.rasen?.neuIm(x, z, r); this._clock = 0;
    CLASS.forEach(({ cell }, c) => { for (let i = Math.floor((x - r) / cell); i <= Math.floor((x + r) / cell); i++) for (let j = Math.floor((z - r) / cell); j <= Math.floor((z + r) / cell); j++) this.cells[c].delete(`${i},${j}`); });
  }

  // ── Die Dinge der besonderen Orte (features/genesis/orte.js): feste Plätze, eigene Farben, sonst gezeichnet wie alles andere
  /** @param {object} a Teil mit Netzen auf Größe 1, @param {Float32Array} M je Ding eine Matrix (16), @param {Float32Array} P je Ding x, y, z, Größe @returns {object} zum Wegräumen */
  stelle(a, M, P) {
    const used = new Set(this.extra.map((D) => D.k.tile)); let tile = ARTEN; while (used.has(tile)) tile++; if (tile >= COLS * ROWS) return null; const n = this.kinds.length, k = this._grow({ a, tile, calm: true }); this.kinds.length = n; const D = { k, M, P, n: P.length / 4, an: true }; this.extra.push(D); this._clock = 0; return D;
  }
  raeume(D) { const i = this.extra.indexOf(D); if (i >= 0) { this.extra.splice(i, 1); this._drop(D.k); this._clock = 0; } }

  _drop(k) { this.group.remove(k.full, k.lod); k.full.geometry.dispose(); k.lod.geometry.dispose(); k.full.material.dispose(); k.full.dispose(); k.lod.dispose(); }

  /** Woraus ein Haus gebaut ist: Mauer, Zierde, Dach. Dörfer mischen Putz, Backstein, Quader und Holz, wie sie gewachsen sind */
  _mauern(a) { const w = hash(a.id.length, a.id.charCodeAt(0), a.id.charCodeAt(a.id.length - 1) + 7), M = [[LAGE.putz, LAGE.bretter, LAGE.dachstein], [LAGE.backstein, LAGE.quader, LAGE.schiefer], [LAGE.quader, LAGE.bretter, LAGE.schiefer], [LAGE.sandstein, LAGE.quader, LAGE.dachstein], [LAGE.bretter, LAGE.quader, LAGE.reet], [LAGE.putz, LAGE.backstein, LAGE.reet], [LAGE.fels2, LAGE.bretter, LAGE.schiefer]][w % 7]; return new THREE.Vector4(...M, (w >>> 5) % 17); }
  /** Welche fotografierte Haut eine Art trägt (OBER): Steine und Säulen sind Fels dieser Welt, hohe Stiele verholzt */
  _ober(a, hoch, laub) { const w = hash(a.id.length, a.id.charCodeAt(0), a.id.charCodeAt(a.id.length - 1)), fels = w % 5 < 3 ? LAGE.fels : LAGE.fels2; if (a.ort_ || a.hain) return new THREE.Vector4(-1, 1, 0, 0); if (a.dom === 'koerper') return new THREE.Vector4(fels, klemm(2.2 / Math.sqrt(Math.max(hoch, 0.1)), 0.6, 4), 0.72, a.art === 'stein' ? 0.75 : 0.4); if (a.dom === 'form' && laub && hoch > 1.5) return new THREE.Vector4(LAGE.eiche + (w % 4), 1.4, 0.8, 0.35);
    // Wesen haben Schuppen, Haut, Fell oder Federn, Quallen und Pilze eine feine Haut: echte Haut, in ihren eigenen Farben und zu ihrer Größe passend
    if (a.dom === 'wesen') return new THREE.Vector4([LAGE.schuppen, LAGE.haut, LAGE.fell, LAGE.fell, LAGE.feder][w % 5], klemm(1.5 / Math.sqrt(Math.max(hoch, 0.05)), 0.7, 5), 0.06, 0); if (a.dom === 'gebilde' || a.dom === 'form') return new THREE.Vector4(w % 3 ? LAGE.haut : LAGE.schuppen, klemm(1.1 / Math.sqrt(Math.max(hoch, 0.1)), 0.35, 3), 0.05, 0); return new THREE.Vector4(-1, 1, 0, 0); }

  /** Eine Art fertig machen: Netze, Bild, Material. Rund zehn Millisekunden – deshalb höchstens eine je Bild. */
  _grow({ a, tile, calm }) {
    if (a.dom === 'bauwerk' && !a.ort_ && this.rasen) return this._haus({ a, tile });
    const height = a.height, radius = a.radius, haus = a.dom === 'bauwerk', cls = haus || a.ort_ ? 0 : CLASS.findIndex((c) => height >= c.min), size = Math.max(radius * 2, height) * 1.05, Z = a.zeig || a, netz = [Z.mesh, Z.lod].map((m, i) => (m.stoff && belaube(m, !i, tile + 7)) || m), laub = !!netz[0].blatt?.some((x, i) => i % 4 === 2 && x > 63), form = { value: new THREE.Vector4(radius, a.dom === 'form' ? 1 : 0, a.ort === 'himmel' || a.himmel ? 1 : a.ort === 'luft' ? 0.7 : 0, a.mass || 1) }, kind = { value: new THREE.Vector4(height, a.art === 'pflanze' || a.ort_ ? a.wind ?? 0.4 : 0, Math.min(1, a.glow || 0), calm ? 1 : 0.02) };
    const geo = (m) => {
      const g = new THREE.BufferGeometry(); let { position: p, color: c } = m; if (this.rasen && lage.klang && !a.ort_ && !a.hain && !a.farbecht) c = einstimmen(c, lage.klang, { zieh: a.dom === 'mensch' || a.geist ? 0.3 : 0.62, stimmung: a.stimmung || 0, glut: a.glow || 0, haus, himmel: a.ort === 'himmel' || a.ort === 'luft' }); if (this.rasen && a.dom === 'form' && !a.ort_ && !a.hain && !a.farbecht) c = natuerlich(c, m.blatt, hash(a.id.length, a.id.charCodeAt(1) || 3, a.id.charCodeAt(a.id.length - 1)) % 1000, height); else if (this.rasen && (a.dom === 'gebilde' || a.dom === 'wesen') && !a.ort_ && !a.farbecht) c = gedaempft(c);
      // Ein Haus bekommt ein Fundament (die Füße der Wände reichen in den Hang) und in der Deckkraft den Vermerk, was leuchtet
      if (haus) { p = p.slice(); if (!a.ort_) for (let i = 1; i < p.length; i += 3) if (p[i] < 0.02) p[i] = -3; const n = p.length / 3, q = new Uint8Array(n * 4); let hell = 0; for (let i = 0; i < n; i++) hell += m.lampe?.[i] || 0; const kraft = Math.round(127 * Math.min(1, (0.1 * n) / (hell + 1))); for (let i = 0; i < n; i++) { q[i * 4] = c[i * 3]; q[i * 4 + 1] = c[i * 3 + 1]; q[i * 4 + 2] = c[i * 3 + 2]; q[i * 4 + 3] = m.lampe?.[i] ? 255 - kraft : 255; } c = q; }
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.normal, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, c.length / (p.length / 3), true)); if (haus) g.setAttribute('aStein', new THREE.BufferAttribute(m.steine || new Uint8Array(p.length / 3), 1)); if (laub) g.setAttribute('aBlatt', new THREE.BufferAttribute(m.blatt || new Uint8Array((p.length / 3) * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(haus ? m.index : richte(m.index, p, m.normal), 1)); return nurKarte(g);
    };
    const mat = gewand(base({ vertexColors: true, side: haus ? THREE.FrontSide : THREE.DoubleSide, roughness: a.art === 'pflanze' ? 0.72 : 0.85, ...(laub ? { alphaTest: 0.42 } : {}) }), { key: haus ? 'gen-haus' : ['gen-kind', 'gen-kind-p', 'gen-kind-l'][wunschArt(a)], faerb: haus ? null : [null, 'P', 'L'][wunschArt(a)], uniforms: { ...this.shared, uKind: kind, uForm: form, uStoff: { value: a.stoff || 0 }, uOber: { value: this._ober(a, height, laub) }, uHaus: { value: haus ? this._mauern(a) : OHNE }, ...(isPBR() ? bodenFotoU : {}), uKlA: { value: a.klA || OHNE }, uKlB: { value: a.klB || OHNE }, ...(laub ? laubU : {}) }, vertexPars: WIND_PARS + OBER_VPARS + (haus ? 'attribute float aStein; varying float vSt;\n' : ''), vertexBegin: MESH_BEGIN, vertexMain: OBER_VMAIN + (haus ? 'vSt = aStein;\n' : ''), fragmentPars: `uniform vec4 uKind;\nuniform vec4 uForm;\nvarying vec4 vLok;\n${OBER_PARS()}${haus && isPBR() ? '#define GW_HAUS\nuniform vec4 uHaus; varying float vSt;\n' : ''}${KLEID_PARS}`, fragmentColor: (haus ? LAMPE : GLOW) + KLEID, ...(laub ? { key: ['gen-laub', 'gen-laub-p', 'gen-laub-l'][wunschArt(a)], fragmentNormal: LAUB_NORMAL, vertexPars: `${WIND_PARS}${OBER_VPARS}${LAUB_VERTEX}varying vec3 vAus;\n`, vertexMain: OBER_VMAIN + LAUB_MAIN, fragmentPars: `#define GW_LAUB\n${isPBR() ? '#define GW_RINDE\n' : ''}${OBER_PARS()}uniform vec4 uKind;\nuniform vec4 uForm;\nvarying vec4 vLok;\nvarying vec3 vAus;\n${laubPars(isPBR())}${KLEID_PARS}`, fragmentColor: GLOW + KLEID + LAUB_FARBE + (isPBR() ? '' : 'tSkyVis *= 1.7;\n') } : {}) });
    const inst = (g, n) => { const m = new THREE.InstancedMesh(g, mat, n); m.count = 0; m.visible = false; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.receiveShadow = true; m.nah = -1; m.klein = !!this.rasen && height < 1.7; m.onBeforeShadow = NUR_NAH; m.onAfterShadow = WIEDER; m.castShadow = a.ort_ ? a.schatten : a.ort !== 'himmel' && height > (this.rasen ? 0.8 : 0.3); if (laub) m.customDepthMaterial = this.laubTiefe; this.group.add(m); return m; };
    const k = { id: a.id, sig: a.quelltext + a.dichte + a.name, wa: wunschArt(a), a, tile, cls, height, radius, size, kind, laub, glow: Math.min(1, a.glow || 0), schein: Math.min(1, a.glow || 0) + 2 * wunschArt(a) + (laub ? 6 : 0), krone: a.krone ?? (netz[0] !== Z.mesh ? 1 : 0), full: inst(geo(netz[0]), MAX_FULL), lod: inst(geo(netz[1]), MAX_LOD), dichte: a.dichte, gang: a.gang || null, geb: !!this.rasen && a.dom === 'gebilde' && !!a.gang, himmel: !!this.rasen && a.ort === 'himmel', mal: Math.min(1, RMASS / Math.max(height, radius * 2)), haus, geist: a.geist || 0, solid: haus || a.gang ? 0 : a.art !== 'pflanze' ? radius * 0.85 : height > 3 ? Math.min(0.5, radius * 0.12 + 0.08) : 0, tris: netz.map((m) => m.index.length / 3), seed: hash(a.id.length, a.id.charCodeAt(0), a.id.charCodeAt(a.id.length - 1)) };
    this._picture(k); if (a.ort_) { this.kinds.push(k); return k; } this.kinds.push(k); this.cells[cls].clear(); this._himmelNeu(); this._siedeln();
    return k;
  }

  /** Ein Haus: GENESIS hat entworfen, wie groß und wie hoch, das Handwerk macht haeuser.js */
  _haus({ a, tile }) {
    const plan = hausplan(a), nah = baueHaus(plan, 1), fern = baueHaus(plan, 0), { height, radius } = nah, size = Math.max(radius * 2, height) * 1.05, mat = hausstoff(this.shared, plan);
    const inst = (m, n) => { const o = new THREE.InstancedMesh(nurKarte(hausnetz(m)), mat, n); o.count = 0; o.visible = false; o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.castShadow = o.receiveShadow = true; o.nah = -1; o.klein = false; o.onBeforeShadow = NUR_NAH; o.onAfterShadow = WIEDER; this.group.add(o); return o; };
    const k = { id: a.id, sig: a.quelltext + a.dichte + a.name, wa: 0, a, tile, cls: 0, height, radius, size, kind: { value: new THREE.Vector4(height, 0, 0, 1) }, laub: false, glow: 0, schein: 0.25, krone: 0, full: inst(nah, MAX_FULL), lod: inst(fern, MAX_LOD), dichte: a.dichte, gang: null, geb: false, himmel: false, mal: Math.min(1, RMASS / Math.max(height, radius * 2)), haus: true, geist: 0, solid: 0, tris: [nah, fern].map((m) => m.index.length / 3), seed: hash(a.id.length, a.id.charCodeAt(0), a.id.charCodeAt(a.id.length - 1)), echt: { koerper: nah.koerper, tritt: nah.tritt, schraeg: nah.schraeg, tuer: nah.tuer, art: plan.art, plan }, bild: bildnetz(fern) };
    this._picture(k); k.bild.dispose(); k.bild = null; this.kinds.push(k); this.cells[0].clear(); this._himmelNeu(); this._siedeln(); return k;
  }

  // ──────────────────────────────────────────────────────────── Verteilen ──

  /** Ein Feld besiedeln: Kandidaten nach Dichte, dann fragt jede Art ihr eigenes Heimatprogramm. */
  _sow(cls, cx, cz) {
    const C = CLASS[cls], out = [], h = this.h, ha = (C.cell * C.cell) / 1e4;
    for (let i = 0; i < this.kinds.length; i++) {
      const k = this.kinds[i]; if (k.cls !== cls || k.himmel || k.haus || k.geist || k.a.hain || (k.a.dom === 'mensch' && this.dorf.haus.length)) continue;
      let s = hash(cx, cz, k.seed + k.tile * 7919); const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return (s >>> 0) / 4294967296; };
      const want = Math.min(k.dichte * ha * (this.menge?.[k.wa] ?? 1) * (!this.rasen ? 1 : !k.geb ? 1.7 : k.a.ort === 'wasser' ? 0.16 : 0.7), 260), n = Math.floor(want + rnd()), gf = [0.021, 0.034, 0.055, 0.085][cls], gs = (k.seed % 997) * 0.37;
      for (let j = 0; j < n; j++) {
        const x = (cx + rnd()) * C.cell, z = (cz + rnd()) * C.cell, r1 = rnd(), r2 = rnd(), r3 = rnd(), Y = h(x, z), y = Y - this.level;
        if (this.heim && k.a.stimmung === 1 && k.height > 1.2 && this.rasen && Math.hypot(x - this.heim.x, z - this.heim.z) < 480 + 240 * r3) continue;      // Unheimliches beginnt erst dort, wo man es suchen geht
        if (this.schneise && k.height > 3 && this.schneise(x, z, k.radius)) continue;      // eine Flugbahn frei halten (auftakt.js)
        if (this.frei && !this.frei(x, z, r3)) continue;       // besondere Orte haben ihren eigenen Bewuchs
        if (!(y >= 0.25 || y <= -1.2)) continue;              // in der Brandung wächst nichts
        if (y < 0 && !wachsen(x, z, Math.min(4, k.radius))) continue;            // Bauplätze und Wege am Meeresgrund
        const sl = Math.hypot(h(x + 1.5, z) - Y, h(x, z + 1.5) - Y) / 1.5, wet = Math.min(1, Math.max(0, 0.78 - y / 620 - sl * 0.35));
        if (this.rasen && k.a.art === 'pflanze' && y > 0 && r2 * 1.7 > 2.6 * Math.max(0, Math.min(1, (rauschen(x * gf + gs, z * gf - gs) - 0.44) / 0.24))) continue;     // Pflanzen stehen in Gruppen, dazwischen ist Wiese
        if (r2 > k.a.habitat(y, sl, wet, r1) || (y > 0 && this.dorf.zu(x, z, Math.min(6, k.radius * 0.8), k.height > 1.2))) continue;     // nicht in ein Haus hinein, und Großes nicht auf den Dorfplatz
        const F = k.geb && k.a.schwebt, yy = F && y > 0 ? Y + F[0] + (F[1] - F[0]) * (r1 * 5.3 % 1) : k.geb && k.a.ort === 'wasser' ? this.level - 0.05 * k.height : Y - Math.min(0.3, k.radius * 0.12) * Math.min(1, sl) - 0.02;      // Gebilde der Luft hängen in der Luft, die des Wassers liegen auf dem Wasser
        out.push(x, yy, z, 0.72 + 0.56 * r3, r1 * 6.2832, i, r2 * 1.7 % 1, 0);
      }
    }
    if (cls === 0 && this.rasen) {
      const B = [0, 1, 2, 3, 4].map((i) => this.kinds.findIndex((k) => k.a.hain === i + 1)), mB = this.menge?.[1] ?? 1, nimm = (x, y, z, g, dreh, art, rang) => { if (B[art] < 0 || this.schneise?.(x, z, 4.5 * g)) return; if (mB === 1) { out.push(x, y, z, g, dreh, B[art], rang, 0); return; } const w = (hash(Math.round(x * 4), Math.round(z * 4), 59) >>> 0) / 4294967296; for (let e = 0; e + w < mB; e++) { const a = w * 6.283 + e * 2.4, r = e ? 4.2 + 2.6 * w : 0, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r, Y = e ? h(X, Z) - 0.2 : y; if (e && (Y - this.level < 0.6 || (this.frei && !this.frei(X, Z, 0.5)) || this.dorf.zu(X, Z, 2))) continue; out.push(X, Y, Z, e ? g * (0.72 + 0.3 * w) : g, dreh + e, B[art], rang, 0); } }; let s = hash(cx, cz, 77); const x0 = cx * C.cell, z0 = cz * C.cell;
      if (B.some((i) => i >= 0)) { pflanze({ x0, z0, w: C.cell, h, level: this.level, frei: (x, z, r) => !this.frei || this.frei(x, z, r * 0.45), zu: (x, z, r) => this.dorf.zu(x, z, r, true), r: () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return (s >>> 0) / 4294967296; } }, nimm); for (const o of lage.orte?.alle || []) if (Math.abs(o.x - x0 - C.cell / 2) < o.R + 240 && Math.abs(o.z - z0 - C.cell / 2) < o.R + 240) allee(o, h, this.level, (x, y, z, ...a) => { if (x >= x0 && x < x0 + C.cell && z >= z0 && z < z0 + C.cell && !this.dorf.zu(x, z, 2)) nimm(x, y, z, ...a); }); }
    }
    if (cls === 1 && this.rasen) { const B = [6, 7].map((i) => this.kinds.findIndex((k) => k.a.hain === i)); let s = hash(cx, cz, 191); if (B[0] >= 0 && B[1] >= 0) gestruepp({ x0: cx * C.cell, z0: cz * C.cell, w: C.cell, h, level: this.level, frei: (x, z, r) => !this.frei || this.frei(x, z, r * 0.4), zu: (x, z, r) => this.dorf.zu(x, z, r, true), r: () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return (s >>> 0) / 4294967296; } }, (x, y, z, g, dreh, art, rang) => { if (!this.schneise?.(x, z, 2 * g) && ((this.menge?.[1] ?? 1) >= 1 || (hash(Math.round(x * 4), Math.round(z * 4), 61) >>> 0) / 4294967296 < this.menge[1])) out.push(x, y, z, g, dreh, B[art], rang, 0); }); }
    // Spalier: Wer übers Meer hereinkommt, sieht zwei Reihen Bäume den Hang hinauf zum Tor führen (auftakt.js)
    if (cls === 0 && this.rasen && this.heim?.an !== undefined && (this.menge?.[1] ?? 1) > 0.4) { const T = this.heim, ux = Math.sin(T.an), uz = -Math.cos(T.an), x0 = cx * C.cell, z0 = cz * C.cell, B = [1, 0, 2].map((i) => this.kinds.findIndex((k) => k.a.hain === i + 1)); for (let i = 0; i < 9; i++) for (const e of [-1, 1]) { const w = (hash(i, e, 907) % 1000) / 1000, d = 44 + i * 13 + 5 * w, l = e * (18 + 6 * w + 0.8 * i), x = T.x + ux * d - uz * l, z = T.z + uz * d + ux * l; if (x < x0 || x >= x0 + C.cell || z < z0 || z >= z0 + C.cell) continue; const y = h(x, z), g = 0.62 + 0.3 * w, j = B[(i + (e > 0 ? 1 : 0)) % 3]; if (j >= 0 && y - this.level > 2.5 && Math.hypot(h(x + 2, z) - y, h(x, z + 2) - y) < 2.1 && !this.schneise?.(x, z, 4 * g) && !this.dorf.zu(x, z, 2) && this.frei?.(x, z, 1) !== false) out.push(x, y - 0.25, z, g, w * 6.28, j, 0, 0); } }
    if (cls === 0) for (const H of this.dorf.feld(cx, cz)) if (!H.kram) out.push(H.x, H.y, H.z, H.g, H.dreh, this.kinds.indexOf(H.k), 0, 0);
    for (const P of this.dorf.leute(cx * C.cell, cz * C.cell, C.cell)) if (P.k.cls === cls) out.push(P.x, h(P.x, P.z), P.z, 0.95 + 0.1 * P.r2, P.r1 * 6.2832, this.kinds.indexOf(P.k), P.r2, 0);
    // Was wandert, steht vorn: Nur danach fragt jedes einzelne Bild (_roam)
    const A = new Float32Array(out.length); let n = 0; for (const vorn of [true, false]) { for (let i = 0; i < out.length; i += REC) if (!!this.kinds[out[i + 5]]?.gang === vorn) for (let j = 0; j < REC; j++) A[n++] = out[i + j]; if (vorn) A.wandert = n; } return A;
  }

  /** Höchster Wipfel nahe einer Stelle – für den Piloten der Touren. */
  treeTop(x, z, r = 3) {
    let top = -Infinity; const C = CLASS[0], cx = Math.floor(x / C.cell), cz = Math.floor(z / C.cell);
    for (let a = cx - 1; a <= cx + 1; a++) for (let b = cz - 1; b <= cz + 1; b++) { const d = this.cells[0].get(`${a},${b}`)?.d; if (d) for (let i = 0; i < d.length; i += REC) { const k = this.kinds[d[i + 5]]; if (k && !k.himmel && Math.hypot(d[i] - x, d[i + 2] - z) < k.radius * d[i + 3] + r) top = Math.max(top, d[i + 1] + k.height * d[i + 3]); } }
    return top;
  }

  /** Bäume um eine Stelle, auch weit weg von der Kamera: dieselbe Aussaat, nur gerechnet statt gezeichnet. G merkt sich Felder für eine Suche (Drehorte im Filmstudio) */
  baeume(x, z, r, G = new Map()) { const c = CLASS[0].cell, O = []; for (let a = Math.floor((x - r) / c); a <= Math.floor((x + r) / c); a++) for (let b = Math.floor((z - r) / c); b <= Math.floor((z + r) / c); b++) { const key = `${a},${b}`; let d = this.cells[0].get(key)?.d || G.get(key); if (!d) G.set(key, (d = this._sow(0, a, b))); for (let i = 0; i < d.length; i += REC) { const k = this.kinds[d[i + 5]]; if (!k || k.himmel || k.haus || !(k.height * d[i + 3] > 2.5)) continue; const q = Math.hypot(d[i] - x, d[i + 2] - z); if (q < r) O.push({ x: d[i], z: d[i + 2], q, h: k.height * d[i + 3] }); } } return O; }

  /** Schiebt einen Kreis aus Stämmen und Steinen. @returns {boolean} ob etwas im Weg stand */
  pushOut(pos, r, feetY = -1e9) {
    let hit = false;
    for (let c = 0; c < 3; c++) {
      const C = CLASS[c], cx = Math.floor(pos.x / C.cell), cz = Math.floor(pos.z / C.cell);
      for (let a = cx - 1; a <= cx + 1; a++) for (let b = cz - 1; b <= cz + 1; b++) {
        const d = this.cells[c].get(`${a},${b}`)?.d; if (!d) continue;
        for (let i = 0; i < d.length; i += REC) { const k = this.kinds[d[i + 5]]; if (!k?.solid || feetY > d[i + 1] + k.height * d[i + 3]) continue; const R = k.solid * d[i + 3] + r, dx = pos.x - d[i], dz = pos.z - d[i + 2], l = Math.hypot(dx, dz); if (l < R && l > 1e-4) { pos.x += (dx / l) * (R - l); pos.z += (dz / l) * (R - l); hit = true; } }
      }
    }
    return hit;
  }

  /** Stämme und Steine in einem Rechteck als [x, z, Halbmesser, unten, oben] */
  walzen(x0, z0, x1, z1, aus) { for (let c = 0; c < 3; c++) { const s = CLASS[c].cell; for (let a = Math.floor(x0 / s); a <= Math.floor(x1 / s); a++) for (let b = Math.floor(z0 / s); b <= Math.floor(z1 / s); b++) { const d = this.cells[c].get(`${a},${b}`)?.d; if (d) for (let i = 0; i < d.length; i += REC) { const k = this.kinds[d[i + 5]]; if (k?.solid && d[i] > x0 && d[i] < x1 && d[i + 2] > z0 && d[i + 2] < z1) aus.push([d[i], d[i + 2], k.solid * d[i + 3], d[i + 1] - 1, d[i + 1] + k.height * d[i + 3]]); } } } }
  /** Abstand zu Stämmen und Steinen, höchstens weit */
  abstand(x, y, z, weit) {
    const Q = (this._nahQ ||= [{}, {}, {}]), jetzt = performance.now(); for (let c = 0; c < 3; c++) { const C = CLASS[c], cx = Math.floor(x / C.cell), cz = Math.floor(z / C.cell), q = Q[c], M = this.cells[c]; if (q.x !== cx || q.z !== cz || q.n !== M.size || jetzt - q.t > 250) { q.x = cx; q.z = cz; q.n = M.size; q.t = jetzt; const L = []; for (let a = cx - 1; a <= cx + 1; a++) for (let b = cz - 1; b <= cz + 1; b++) { const d = M.get(`${a},${b}`)?.d; if (d) for (let i = 0; i < d.length; i += REC) { const k = this.kinds[d[i + 5]]; if (k?.solid) L.push(d[i], d[i + 2], k.solid * d[i + 3], d[i + 1] + k.height * d[i + 3]); } } q.L = L; }
      const L = q.L; for (let i = 0; i < L.length; i += 4) { const w = Math.max(0, Math.hypot(x - L[i], z - L[i + 1]) - L[i + 2]); if (w < weit) weit = Math.min(weit, Math.hypot(w, Math.max(0, y - L[i + 3]))); } } return weit;
  }

  /** Alles, was gerade an Land steht: fn(x, z, Höhe in Metern). */
  each(fn) { for (let c = 0; c < 3; c++) for (const cell of this.cells[c].values()) { const d = cell.d; if (d) for (let i = 0; i < d.length; i += REC) if (d[i + 1] > 0) fn(d[i], d[i + 2], this.kinds[d[i + 5]]?.height || 1); } }

  /** Auffällige Arten in der Nähe, für die Namensschilder – wer zur Familie gehört, zuerst. */
  nearby(x, z, range = 60, max = 3) {
    const best = new Map();
    for (let c = 0; c < 3; c++) for (const cell of this.cells[c].values()) { const d = cell.d; if (!d) continue; for (let i = 0; i < d.length; i += REC) { const l = Math.hypot(d[i] - x, d[i + 2] - z); if (l > range) continue; const k = this.kinds[d[i + 5]]; if (!k || k.a.hain) continue; const b = best.get(k.id); if (!b || l < b.d) best.set(k.id, { k, d: l, x: d[i], y: d[i + 1] + k.height * d[i + 3], z: d[i + 2] }); } }
    for (const k of this.kinds) if (k.geist && k.at) { const l = Math.hypot(k.at.x - x, k.at.z - z); if (l < range) best.set(k.id, { k, d: l, x: k.at.x, y: k.at.y + k.height * 1.02, z: k.at.z }); }
    const rang = (b) => b.d / ((1 + b.k.height) * (b.k.geist ? 6 : 1)); return [...best.values()].sort((a, b) => rang(a) - rang(b)).slice(0, max);
  }

  // ──────────────────────────────────────────────────────────── Ein Bild ──

  update(dt, cam, player, wind = 1, ms = 2) {
    this.shared.uTime.value += dt; this.shared.uWind.value = wind; if (this._li !== lichtung.nr) { if (this._li !== undefined) for (const k of lichtung.geaendert) this.leereIm(k.x, k.z, k.r); this._li = lichtung.nr; }
    if (this.todo.length && laubDa()) this._grow(this.todo.shift());          // ohne den Laubbogen gäbe es kahle Bilder für die Ferne
    for (const k of this.kinds) if (k.kind.value.w < 1) k.kind.value.w = Math.min(1, k.kind.value.w + dt / 5);
    // fehlende Felder besiedeln, nächste zuerst
    const px = cam.position.x, pz = cam.position.z, q = this.scale; let made = false; this.knapp = false; /* wahr: Es fehlt noch Bewuchs, nur die Zeit für dieses Bild war um */
    if (!this.todo.length) for (let c = 0; c < 4; c++) {
      const stop = performance.now() + ms / 4;
      const C = CLASS[c], R = C.far * q, n = Math.ceil(R / C.cell), cx = Math.floor(px / C.cell), cz = Math.floor(pz / C.cell), M = this.cells[c]; if (cam.position.y - this.h(px, pz) > R * 1.4) continue;
      if (this[`_ring${c}`]?.n !== n) { const L = []; for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { const d = Math.hypot(a, b); if (d <= n + 0.3) L.push([a, b, d]); } L.sort((u, v) => u[2] - v[2]); this[`_ring${c}`] = { n, L }; }
      for (const [a, b] of this[`_ring${c}`].L) { const key = `${cx + a},${cz + b}`; let e = M.get(key); if (!e || e.alt) { M.set(key, (e = { d: this._sow(c, cx + a, cz + b), x: (cx + a + 0.5) * C.cell, z: (cz + b + 0.5) * C.cell })); made = true; if (performance.now() > stop) { this.knapp = true; break; } } }
      if (M.alle > (n * 2 + 1) ** 2 * 1.6) for (const [key, e] of M) if (Math.hypot(e.x - px, e.z - pz) > R + C.cell * 2) M.weg(key);
    }
    this.rasen?.update(cam, ms > 5 ? ms : this.schneise ? 1.6 : 0.9);
    cam.getWorldDirection(this._dir); this._dt = dt; if (this.schar || this.kinds.some((k) => k.gang)) { this._roam(cam); if (this.schar) { this.herden.frame(dt, this.shared.uTime.value + 1000, cam, this.schar, this.wer || cam.position); this.schar.ende(); } } if (this.kram) { this.kram.fern = Math.min(1, this.scale); this.kram.frame(dt, this.dorf, cam); } if (this.rasen) this._ziehen(this.shared.uTime.value + 1000, cam);
    this._clock -= dt;
    if (this._clock > 0 && this._at.distanceTo(cam.position) < 1.2 && (this._last?.dot(this._dir) ?? 0) > 0.985) return;
    this._clock = made ? 0.12 : 0.4; this._at.copy(cam.position); (this._last || (this._last = new THREE.Vector3())).copy(this._dir);
    this._gather(cam, q);
  }

  /**
   * Wesen: bewegen sich jedes Bild. Ihr Weg ist eine Funktion der Zeit um ihren Heimatort – nichts muss gespeichert werden,
   * und zwei Besucher sähen dasselbe. Im Wasser schwimmen sie zwischen Grund und Oberfläche.
   */
  /** Wer ist das? Jeder Bewohner ist einer von zwölf Menschen dieser Welt, immer derselbe */
  _mensch(a, b, c) { return this.leute[hash(a, b, c) % this.leute.length]; }
  _roam(cam) {
    const dt = this._dt || 0.016; this.schar?.beginn(dt); const t = (this.shared.uTime.value + 1000), px = cam.position.x, py = cam.position.y, pz = cam.position.z, m = this._m, e = this._e, p = this._p, s = this._s;
    for (const k of this.kinds) {
      if (!k.gang || k.himmel) continue; if (k.geist) { this._geist(k, t, cam); continue; } if (k.geb) { this._gebilde(k, t, cam); continue; } const C = CLASS[k.cls], R = Math.min(C.lod * this.scale * 1.6, 160), G = k.gang, A = 2 + G.speed * 9, w = Math.max(0.03, G.speed / A), echt = this.schar && k.a.dom === 'mensch'; let nf = 0, nl = 0;
      for (const cell of this.cells[k.cls].values()) {
        if (Math.hypot(cell.x - px, cell.z - pz) > R + C.cell) continue; const d = cell.d, bis = d.wandert ?? d.length;
        for (let i = 0; i < bis; i += REC) {
          if (this.kinds[d[i + 5]] !== k) continue; const a = d[i + 4], q = 0.6 + d[i + 6], b = (0.35 + G.turn) * w * 2.3, [tE, an] = echt ? rast(t, d[i + 6]) : [0, 1];
          if (echt && d[i + 1] - this.level > 0) { const wq = Math.min(w * q, 1.15 / A), f1 = tE * wq + a, f2 = tE * wq * 0.93 + a * 1.7, x = d[i] + A * Math.sin(f1), z = d[i + 2] + A * Math.cos(f2), l = Math.hypot(x - px, z - pz); if (l > R) continue; const vx = A * wq * Math.cos(f1) * an, vz = -A * wq * 0.93 * Math.sin(f2) * an, v = Math.hypot(vx, vz); p.set(x, 0, z); this.dorf.weiche(p); const g = this.h(p.x, p.z); if (g - this.level < 0.2 || Math.abs(g - py) > R) continue; const f = this.schar.figur(this._mensch(Math.round(d[i]), Math.round(d[i + 2]), 3)); if (f) { const S = (cell.yaw ||= new Map()); let y0 = S.get(i) ?? a; if (v > 0.05) { const z2 = Math.atan2(vx, vz); y0 += Math.atan2(Math.sin(z2 - y0), Math.cos(z2 - y0)) * Math.min(1, dt * 5); } S.set(i, y0); this.schar.stelle(f, `${cell.nr ||= ++this._zellnr}|${i}`, dt, { x: p.x, y: g, z: p.z, yaw: y0, s: 0.95 + 0.1 * d[i + 6], v, saat: bruch(a * 0.159 + d[i + 6]), weit: l }); continue; } }
          const x = d[i] + A * (Math.sin(t * w * q + a) + 0.45 * Math.sin(t * b + a * 3.1)), z = d[i + 2] + A * (Math.cos(t * w * q * 0.93 + a * 1.7) + 0.45 * Math.cos(t * b * 0.9 + a)), vx = A * (w * q * Math.cos(t * w * q + a) + 0.45 * b * Math.cos(t * b + a * 3.1)), vz = -A * (w * q * 0.93 * Math.sin(t * w * q * 0.93 + a * 1.7) + 0.45 * b * 0.9 * Math.sin(t * b * 0.9 + a));
          const l = Math.hypot(x - px, z - pz); if (l > R) continue; const L0 = this.level, g = this.h(x, z) - L0, home = d[i + 1] - L0; let y;
          if (home < -1.2) { if (g > -1.4) continue; const F = k.a.schwebt || [0.4, -g * 0.8]; y = Math.min(-0.9, g + F[0] + (F[1] - F[0]) * d[i + 6] + (F[1] > 0.6 ? Math.sin(t * 0.5 + a) * 0.45 : 0)); } else { if (g < 0.2) continue; y = g + G.hop * k.height * 0.6 * Math.abs(Math.sin(t * (2.2 + G.speed) + a * 5)); }
          y += L0; if (Math.abs(y - py) > R) continue; p.set(x, y, z); if (home > 0 && !k.a.schwebt && this.dorf.weiche(p)) p.y = this.h(p.x, p.z) + (y - g - L0);
          e.set(0, Math.atan2(vx, vz), Math.sin(t * 2.1 + a) * 0.07); m.compose(p, this._q.setFromEuler(e), s.setScalar(d[i + 3]));
          if (l < C.full * 1.5 && nf < MAX_FULL) m.toArray(k.full.instanceMatrix.array, 16 * nf++); else if (nl < MAX_LOD) m.toArray(k.lod.instanceMatrix.array, 16 * nl++);
        }
      }
      // Die Bewohner der besonderen Orte (spiel.js): Wo sie stehen, sagt die Simulation
      for (const G of this.gaeste) { if (G.k !== k) continue; const l = Math.hypot(G.x - px, G.y - py, G.z - pz); if (l > 170 * this.scale) continue; if (echt && (G.s || 1) > 0.8) { const W = G.wer, f = this.schar.figur(G.figur || (W ? this._mensch(W.i ?? 0, (W.n || W.name || '').length, 7) : this._mensch(k.seed, 1, 7))); if (f) { const key = W || G, S = (this._gast ||= new WeakMap()); let o = S.get(key); if (!o) S.set(key, (o = { x: G.x, z: G.z, v: 0, saat: hash(W?.i ?? k.seed, 5, 9) / 4294967296 })); const v = Math.min(7, Math.hypot(G.x - o.x, G.z - o.z) / Math.max(dt, 1e-3)); o.x = G.x; o.z = G.z; o.v += (v - o.v) * Math.min(1, dt * 8); this.schar.stelle(f, key, dt, { x: G.x, y: G.boden ?? G.y, z: G.z, yaw: G.yaw, s: 1, v: o.v, tut: G.tut || null, saat: o.saat, weit: l }); continue; } } p.set(G.x, G.y, G.z); e.set(0, G.yaw, 0); m.compose(p, this._q.setFromEuler(e), s.setScalar(G.s || 1)); if (l < 34 && nf < MAX_FULL) m.toArray(k.full.instanceMatrix.array, 16 * nf++); else if (nl < MAX_LOD) m.toArray(k.lod.instanceMatrix.array, 16 * nl++); }
      for (const [msh, c] of [[k.full, nf], [k.lod, nl]]) { msh.count = c; msh.visible = c > 0; if (c) { msh.instanceMatrix.clearUpdateRanges(); msh.instanceMatrix.addUpdateRange(0, c * 16); msh.instanceMatrix.needsUpdate = true; } }
    }
  }

  /** Gebilde bleiben, wo sie sind, und tun dort das, wofür sie erfunden wurden: Sie drehen sich, kreisen, ziehen hin und her, atmen. Weiter weg steht ihr Bild (Karten) */
  _gebilde(k, t, cam) {
    const px = cam.position.x, py = cam.position.y, pz = cam.position.z, D = this._dir, G = k.gang, R = Math.min(420, Math.max(110, k.size * 15)) * this.scale, C = CLASS[k.cls], m = this._m, e = this._e, p = this._p, w = 0.25 + 0.5 * G.speed, nah = Math.max(C.full, k.size * 3) * this.fein; let nf = 0, nl = 0; k.weit2 = (R * 0.98) ** 2;
    for (const cell of this.cells[k.cls].values()) {
      if (Math.hypot(cell.x - px, cell.z - pz) > R + C.cell) continue; const d = cell.d, bis = d.wandert ?? d.length;
      for (let i = 0; i < bis; i += REC) {
        if (this.kinds[d[i + 5]] !== k) continue; const a = d[i + 4]; let x = d[i], y = d[i + 1], z = d[i + 2], dreh = a, s = d[i + 3]; const ux = x - px, uy = y - py, uz = z - pz, l2 = ux * ux + uy * uy + uz * uz; if (l2 > k.weit2) continue; const l = Math.sqrt(l2), S = k.size * s; if (l > 12 + S && (ux * D.x + uy * D.y + uz * D.z) / l < 0.35 - S / l) continue;
        if (G.art === 'dreht') dreh += t * w * 0.35; else if (G.art === 'kreist') { const q = 2 + k.radius * 1.4, u = t * w * 0.28 + a; x += q * Math.cos(u); z += q * Math.sin(u); dreh = -u; } else if (G.art === 'zieht') { x += 8 * Math.sin(t * 0.07 * w + a); z += 8 * Math.sin(t * 0.053 * w + a * 2.1); dreh += 0.5 * Math.sin(t * 0.05 + a); if (!k.a.schwebt && k.a.ort === 'boden') y = this.h(x, z) - 0.02; } else if (G.art === 'pulst') s *= 1 + 0.045 * Math.sin(t * (1 + w) + a * 3);
        if (k.a.schwebt || k.a.ort === 'wasser') y += Math.sin(t * 0.55 + a * 2) * Math.min(0.9, 0.1 * k.height); e.set(k.a.schwebt ? 0.05 * Math.sin(t * 0.4 + a) : 0, dreh, 0); m.compose(p.set(x, y, z), this._q.setFromEuler(e), this._s.setScalar(s)); if (l < nah && nf < MAX_FULL) m.toArray(k.full.instanceMatrix.array, 16 * nf++); else if (nl < MAX_LOD) m.toArray(k.lod.instanceMatrix.array, 16 * nl++);
      }
    }
    this._zeige(k, nf, nl);
  }
  _zeige(k, nf, nl) { for (const [msh, c] of [[k.full, nf], [k.lod, nl]]) { msh.count = c; msh.visible = c > 0; if (c) { msh.instanceMatrix.clearUpdateRanges(); msh.instanceMatrix.addUpdateRange(0, c * 16); msh.instanceMatrix.needsUpdate = true; } } }

  _himmelNeu() { this.riesen = new Map(); this._himmel = null; this._rnah = null; }
  /** Ein Feld des groben Netzes: Hängt dort ein Riese am Himmel, und welcher? Nicht über besonderen Orten – die haben ihren eigenen Himmel – und nicht dort, wo man ankommt */
  _riese(i, j) {
    const key = i * 4096 + j; let r = this.riesen.get(key); if (r !== undefined) return r; r = null; const H = (this._himmel ||= this.kinds.filter((k) => k.himmel)); let s = hash(i, j, 4711 + this.seed); const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return (s >>> 0) / 4294967296; };
    if (H.length && rnd() < 0.6) {
      const x = (i + 0.15 + 0.7 * rnd()) * RF, z = (j + 0.15 + 0.7 * rnd()) * RF, y = Math.max(this.h(x, z) - this.level, 14); let b = 0.04, k = null; for (const q of H) { const v = q.a.habitat(y, 0.1, Math.min(1, Math.max(0, 0.78 - y / 620)), rnd()) * (0.3 + rnd()); if (v > b) { b = v; k = q; } }
      const frei = !(this.heim && Math.hypot(x - this.heim.x, z - this.heim.z) < 520) && !(lage.orte?.alle || []).some((o) => Math.hypot(x - o.x, z - o.z) < o.R * 2 + 60); if (k && frei) { const F = k.a.schwebt || [150, 280]; r = { k, x, z, y: this.level + y + F[0] + (F[1] - F[0]) * rnd(), g: k.mal * (0.75 + 0.45 * rnd()), a: rnd() * 6.2832 }; }
    }
    this.riesen.set(key, r); return r;
  }
  /** Die Riesen ziehen so langsam, dass man es erst merkt, wenn man wieder hinsieht. Man sieht sie bis zum Horizont; dort wachsen sie aus dem Dunst */
  _ziehen(t, cam) {
    const px = cam.position.x, py = cam.position.y, pz = cam.position.z, D = this._dir, W = RWEIT * Math.min(1.1, this.scale), ci = Math.floor(px / RF), cj = Math.floor(pz / RF); if (!this._rnah || this._rnah.i !== ci || this._rnah.j !== cj) { const n = Math.ceil(W / RF), L = []; for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { const r = this._riese(ci + a, cj + b); if (r) L.push(r); } this._rnah = { i: ci, j: cj, L }; }
    if (!this._himmel) return; for (const k of this._himmel) k.nf = k.nl = 0; const m = this._m, e = this._e, p = this._p;
    for (const r of this._rnah.L) {
      const { k, a } = r, art = k.gang?.art, w = 0.7 + 0.6 * ((a * 7.3) % 1); let { x, y, z } = r, dreh = a; if (art === 'kreist') { const u = t * 0.009 * w + a; x += 110 * Math.cos(u); z += 110 * Math.sin(u); dreh = -u; } else if (art === 'dreht') dreh += t * 0.035 * w; else dreh += 0.4 * Math.sin(t * 0.03 * w + a); y += 6 * Math.sin(t * 0.1 * w + a * 2);
      const dx = x - px, dy = y - py, dz = z - pz, l = Math.sqrt(dx * dx + dy * dy + dz * dz), S = k.size * r.g; if (l > W || (l > S * 1.5 && (dx * D.x + dy * D.y + dz * D.z) / l < 0.3 - S / l)) continue; const v = Math.min(1, (W - l) / (W * 0.16)), g = r.g * v * v * (3 - 2 * v) * k.kind.value.w; if (g < 0.01) continue; e.set(0.03 * Math.sin(t * 0.07 + a), dreh, 0.03 * Math.cos(t * 0.06 + a)); m.compose(p.set(x, y, z), this._q.setFromEuler(e), this._s.setScalar(g));
      if (l < S * 2.4 && k.nf < MAX_FULL) m.toArray(k.full.instanceMatrix.array, 16 * k.nf++); else if (k.nl < MAX_LOD) m.toArray(k.lod.instanceMatrix.array, 16 * k.nl++);
    }
    for (const k of this._himmel) this._zeige(k, k.nf, k.nl);
  }

  /** Ein Geist der Familie: genau eine Gestalt. Er geht in der Nähe des Ankunftsorts langsam umher und bleibt zwischendurch stehen. */
  _geist(k, t, cam) {
    const H = this.heim, m = this._m, e = this._e, p = this._p, s = this._s; k.full.count = k.lod.count = 0; k.full.visible = k.lod.visible = false; k.at = null; if (!H) return;
    const nr = k.geist, a0 = nr * 2.399963 + 0.7, r0 = 9 + 3.2 * Math.sqrt(nr % 9), w = 0.05 + 0.02 * ((nr * 0.618) % 1), u = t * w + nr, stop = Math.sin(u * 2.3), f = u + 0.38 * Math.sin(u * 4.6) / 4.6 * 2.3, x = H.x + Math.cos(a0) * r0 + 5.5 * Math.sin(f) + 2.2 * Math.sin(f * 2.7 + nr), z = H.z + Math.sin(a0) * r0 + 5.5 * Math.cos(f * 0.9 + 0.4) + 2.2 * Math.cos(f * 2.1);
    p.set(x, 0, z); this.dorf.weiche(p, 0.7); const o = k.war || (k.war = { x: p.x, z: p.z, h: 0 }), dx = p.x - o.x, dz = p.z - o.z, l = Math.hypot(dx, dz); if (l > 1e-4) { const q = Math.atan2(dx, dz); let d = q - o.h; d = ((d + 9.42478) % 6.283185) - 3.14159; o.h += d * Math.min(1, 0.02 + l * 6); } o.x = p.x; o.z = p.z; void stop;
    const L0 = this.level, g = this.h(p.x, p.z), low = k.a.schwebt; p.y = Math.max(g, L0 + 0.1) + (low ? low[0] + 0.3 * Math.sin(t * 0.7 + nr) : 0.02 * Math.abs(Math.sin(t * 5 + nr))); k.at = { x: p.x, y: p.y, z: p.z };
    const D = p.distanceTo(cam.position); if (D > 260) return; e.set(0, o.h, 0); m.compose(p, this._q.setFromEuler(e), s.setScalar(1)); const M = D < 60 ? k.full : k.lod; m.toArray(M.instanceMatrix.array, 0); M.count = 1; M.visible = true; M.instanceMatrix.clearUpdateRanges(); M.instanceMatrix.addUpdateRange(0, 16); M.instanceMatrix.needsUpdate = true;
  }

  /** Verteilt alle Pflanzen in Sicht auf die drei Fassungen. */
  _gather(cam, q) {
    const K = this.kinds, px = cam.position.x, py = cam.position.y, pz = cam.position.z, D = this._dir, D3 = D, A = this.at.array, H = this.how.array, half = Math.min(1.45, Math.atan(Math.tan((cam.fov * Math.PI) / 360) * Math.max(1, cam.aspect) * 1.05) + 0.34), cos = Math.cos(half); let n = 0;
    for (const k of K) { k.nf = k.nl = 0; if (!k.gang) k.full.nah = k.lod.nah = 0; }
    const m = this._m, qu = this._q, e = this._e, p = this._p, s = this._s;
    for (let c = 0; c < 4; c++) {
      const C = CLASS[c], R = C.far * q, rad = C.cell * 0.75, eng = this.rasen ? this.fein : 1, full2 = (C.full * q * eng) ** 2, lod2 = (C.lod * q * (this.rasen ? 0.8 * (0.4 + 0.6 * eng) : 1)) ** 2, R2 = R * R;
      for (const cell of this.cells[c].values()) {
        const d = cell.d; if (!d.length) continue; const cx = cell.x - px, cz = cell.z - pz, cd = Math.hypot(cx, cz); if (cd > R + rad) continue;
        if (cd > rad * 1.6) { const y = d[1] - py, l = Math.hypot(cd, y), a = (cx * D.x + y * D.y + cz * D.z) / l; if (a < Math.cos(Math.min(3.1, half + Math.asin(Math.min(1, (rad * 1.3) / l))))) continue; }
        for (let i = 0; i < d.length; i += REC) {
          const k = K[d[i + 5]]; if (!k || (k.gang && !k.geb)) continue; const x = d[i] - px, y = d[i + 1] - py, z = d[i + 2] - pz, d2 = x * x + y * y + z * z; if (d2 > R2 || (k.geb && d2 < (k.weit2 || 0))) continue;
          const l = Math.sqrt(d2); if (l > 6 + k.size && (x * D.x + y * D.y + z * D.z) / l < cos - k.size / l) continue;
          if (l > R * 0.36 && !k.haus && d[i + 6] > 1.25 - (l / R) * 0.95) continue;                       // in der Ferne ausdünnen
          const grow = d[i + 3];
          const dicht = k.haus ? 0 : k.size * grow * 1.15 + 2.5, nah = k.echt ? (k.radius + 24 * q * (0.6 + 0.4 * eng)) ** 2 : Math.max(k.haus ? full2 * 4 : k.a.hain ? full2 * 0.3 : full2, dicht * dicht), mittel = k.echt ? lod2 * 6 : k.a.hain ? lod2 * 0.2 : lod2;                                                // Häuser bleiben doppelt so weit genau gezeichnet; und wovor man steht, ist immer genau, wie knapp die Dreiecke auch sind (fein)
          if (!k.geb && ((d2 < nah && k.nf < MAX_FULL) || (d2 < mittel && k.nl < MAX_LOD))) {
            if (k.haus) e.set(0, d[i + 4], 0); else e.set(Math.sin(d[i + 4] * 3) * 0.06, d[i + 4], Math.cos(d[i + 4] * 5) * 0.06); m.compose(p.set(d[i], d[i + 1], d[i + 2]), qu.setFromEuler(e), s.setScalar(grow));
            const eng = l < 36 + k.size * grow * 0.6; if (d2 < nah && k.nf < MAX_FULL) rein(k.full, m.elements, 0, k.nf++, eng); else rein(k.lod, m.elements, 0, k.nl++, eng);
          } else if (n < this.maxCards) { const o = n++ * 4, w = k.kind.value.w; A[o] = d[i]; A[o + 1] = d[i + 1]; A[o + 2] = d[i + 2]; A[o + 3] = k.size * grow * w; H[o] = k.tile; H[o + 1] = d[i + 4] > 3.14 ? 1 : -1; H[o + 2] = d[i + 6]; H[o + 3] = k.schein; }
        }
      }
    }
    // Die Dinge der besonderen Orte: Große bleiben weiter genau gezeichnet als kleine
    for (const D of this.extra) {
      const k = D.k, P = D.P; k.nf = k.nl = 0; if (!D.bewegt) k.full.nah = k.lod.nah = 0; if (!D.an || D.bewegt) continue;
      for (let i = 0; i < D.n; i++) {
        const o = i * 4, x = P[o] - px, y = P[o + 1] - py, z = P[o + 2] - pz, gr = P[o + 3], d2 = x * x + y * y + z * z, R = 200 + gr * 95 * q; if (d2 > R * R) continue; const l = Math.sqrt(d2), S = k.size * gr; if (l > 6 + S && (x * D3.x + y * D3.y + z * D3.z) / l < cos - S / l) continue;
        const a = (10 + gr * 5.2) * q * this.fein, b = (30 + gr * 26) * q; if (l < a && k.nf < MAX_FULL) rein(k.full, D.M, i * 16, k.nf++, l < 36 + S * 0.6); else if (l < b && k.nl < MAX_LOD) rein(k.lod, D.M, i * 16, k.nl++, l < 36 + S * 0.6); else if (n < this.maxCards) { const c = n++ * 4; A[c] = P[o]; A[c + 1] = P[o + 1]; A[c + 2] = P[o + 2]; A[c + 3] = S; H[c] = k.tile; H[c + 1] = i & 1 ? 1 : -1; H[c + 2] = 0.5; H[c + 3] = k.schein; }
      }
    }
    const S = this.stats; S.full = S.lod = S.tris = 0; S.cards = n; const alle = this.extra.length ? [...K, ...this.extra.filter((D) => !D.bewegt).map((D) => D.k)] : K;
    for (const k of alle) if (!k.gang) for (const [msh, c, t] of [[k.full, k.nf, k.tris[0]], [k.lod, k.nl, k.tris[1]]]) { msh.count = c; msh.visible = c > 0; if (c) { msh.instanceMatrix.clearUpdateRanges(); msh.instanceMatrix.addUpdateRange(0, c * 16); msh.instanceMatrix.needsUpdate = true; S.tris += c * t; } }
    for (const k of alle) { S.full += k.nf || 0; S.lod += k.nl || 0; }
    const g = this.cards.geometry; g.instanceCount = n; for (const a of [this.at, this.how]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } this.cards.visible = n > 0; S.tris += n * 2;
    // Zu viel auf einmal? Dann rücken die genauen Fassungen der Orte näher heran
    const soll = (this.engine.level === 'high' ? 480e3 : this.engine.level === 'low' ? 170e3 : 300e3) * (this.rasen ? 0.64 : 1); this.fein = Math.min(1, Math.max(0.35, this.fein * (S.tris > soll ? 0.93 : S.tris < soll * 0.8 ? 1.03 : 1)));
  }

  dispose() { this.rasen?.dispose(); for (const D of this.extra) this._drop(D.k); this.extra = []; for (const k of this.kinds) this._drop(k); this.kinds = []; for (const c of this.cells) c.leeren(); this.schar?.dispose(); this.kram?.dispose(); this.cards.geometry.dispose(); this.cards.material.dispose(); clearTimeout(this._kleinUhr); this.rt.dispose(); this.feld.dispose(); this.film.dispose(); this.filmLaub?.dispose(); this.laubTiefe?.dispose(); this.scene.remove(this.group); }
}
