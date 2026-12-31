// Laub: wie Blätter, Nadeln und Blüten aus der Nähe aussehen – für jede Pflanze der Oberwelt, ob Baum eines Hains oder Erfindung von GENESIS.
//
// Das Erbgut einer Pflanze sagt nur, wo ein Blatt sitzt, wie lang, wie breit und wie spitz es ist. Als Vieleck gezeichnet bleibt das ein Stück Pappe. Darum weiß
// jede Ecke zusätzlich, an welcher Stelle welches Blatts sie liegt (evolve/domains/blatt.js), und der Bildpunkt holt dort die Zeichnung eines echten Blatts.
// Was so groß ist, dass es kein einzelnes Blatt sein kann – ein halber Meter an einem Baum –, ist ein Zweig: Er trägt das Foto eines Zweigs mit vielen Blättern oder Nadeln.
//
// Alles liegt auf einem Bogen aus Fotos (tools/laub/laub.py, assets/library/laub), 2048 × 1536 Punkte. Zeilen von unten: zwei Reihen mit acht Zweigen, ein Streifen mit acht ganzen Ästen (dieselben Blätter
// im halben Maß, für große ferne Tafeln: So bleiben Blätter in jeder Entfernung gleich groß), ein Streifen mit acht einzelnen Blättern und Blütenblättern, auf ein Rechteck gestreckt. Ihr Umriss kommt von der
// Pflanze, ihre Adern vom Foto.
//
// Zweige: 0 Esche, 1 Espe (rundes Laub), 2 Kiefer, 3 Blüten zwischen Blättern, 4 Weide, 5 einzelner Nadeltrieb, 6 Eiche, 7 Farnwedel. Einzeln: 0 bis 4 Blätter, 5 bis 7 Blütenblätter.
// Farbe: rgb und Deckung · Form: Neigung quer, längs · Durchlicht · färbt mit. Wo ein Bildpunkt mitfärbt, gibt die Pflanze den Ton, und das Foto sagt nur, wie es davon abweicht; Holz und das Laub zwischen
// Blüten behalten ihre eigene Farbe. Gepackt sind es 4,4 MB auf der Grafikkarte; das gemalte Bild davor brauchte 14.

import * as THREE from '../../../vendor/three.min.js';
import { fileUrl, loadFiles } from '../../library/library.js';
import { packung } from './bauhuette/flaechenstapel.js';
import { LAGE } from './bodenfotos.js';

const RINDE_AB = LAGE.eiche;

const TAU = 6.283185307, eins = (f) => { const t = new THREE.DataTexture(new Uint8Array(f), 1, 1, THREE.RGBAFormat); t.needsUpdate = true; return t; };
/** Bis der Bogen da ist, ist jedes Blatt durchsichtig: lieber einen Augenblick kahl als voller Bretter */
export const laubU = { tLaub: { value: eins([140, 140, 140, 0]) }, tLaubF: { value: eins([128, 128, 150, 255]) } };
let holt = null, da = false;
export const laubDa = () => da;
const nimm = (k, t) => { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.needsUpdate = true; laubU[k].value = t; };
/** Lädt den Bogen, einmal für alle Welten. fein: sonst fehlt die größte Stufe (einfache Darstellung) @returns {Promise<boolean>} */
export function holeLaub(renderer, fein = true) { return (holt ||= lade(renderer, fein).then(() => (da = true), (e) => { console.info('[genesis] Laubbogen:', String(e?.message || e)); laubU.tLaub.value = eins([140, 140, 140, 255]); return (da = true); })); }
async function lade(renderer, fein) {
  await loadFiles('laub'); if (packung(renderer)) {
    const A = await fetch(fileUrl('laub', 'laub', 'a')).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); }), k = new Uint32Array(A, 0, 17); if (k[0] !== 0x43545341 || k[1] !== 2) throw new Error('fremde Bilddatei');
    ['tLaub', 'tLaubF'].forEach((n, i) => { const [b, , W, H, z, ab] = k.subarray(3 + i * 7, 10 + i * 7), M = []; let o = ab; for (let s = 0; s < z; s++) { const w = W >> s, h = H >> s, g = Math.ceil(w / b) * Math.ceil(h / b) * 16; if (fein || s) M.push({ data: new Uint8Array(A, o, g), width: w, height: h }); o += g; } nimm(n, new THREE.CompressedTexture(M, M[0].width, M[0].height, b === 5 ? THREE.RGBA_ASTC_5x5_Format : THREE.RGBA_ASTC_6x6_Format, THREE.UnsignedByteType)); }); return;
  }
  // Ungepackt (Rechner ohne ASTC): dieselben Bilder als WebP, die Verkleinerungen von Hand gemittelt. Die Deckung wächst dabei etwas, sonst würden ferne Kronen durchsichtig
  const B = await Promise.all(['c', 'f', 'h'].map((k) => fetch(fileUrl('laub', 'laub', k)).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.blob(); }).then((b) => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })))), W = fein ? B[0].width : B[0].width / 2, H = fein ? B[0].height : B[0].height / 2, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }), lies = (m) => { g.drawImage(m, 0, 0, W, H); m.close?.(); return g.getImageData(0, 0, W, H).data; }, x = lies(B[0]), y = lies(B[1]), z = lies(B[2]), a = new Uint8Array(W * H * 4), f = new Uint8Array(W * H * 4);
  for (let k = 0; k < a.length; k += 4) { a[k] = x[k]; a[k + 1] = x[k + 1]; a[k + 2] = x[k + 2]; a[k + 3] = z[k]; f[k] = y[k]; f[k + 1] = y[k + 1]; f[k + 2] = y[k + 2]; f[k + 3] = z[k + 1]; }
  for (const [n, d0, mehr] of [['tLaub', a, 1.13], ['tLaubF', f, 1]]) { const M = [{ data: d0, width: W, height: H }]; for (let s = 1; s < 7; s++) { const v = M[s - 1], w = v.width >> 1, h = v.height >> 1, e = new Uint8Array(w * h * 4), d = v.data, L = v.width * 4; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = j * 2 * L + i * 8, q = (j * w + i) * 4; for (let k = 0; k < 4; k++) { const m = (d[o + k] + d[o + 4 + k] + d[o + L + k] + d[o + L + 4 + k]) / 4; e[q + k] = k === 3 ? Math.min(255, m * mehr) : m; } } M.push({ data: e, width: w, height: h }); } const t = new THREE.DataTexture(d0, W, H, THREE.RGBAFormat); t.mipmaps = M; nimm(n, t); }
}

// ──────────────────────────────────────────────────────────── Im Schattierer ──

/** Im Vertex-Shader. aBlatt (evolve/domains/blatt.js): Stelle längs, quer · Art und Kante · Spitze und Zufall; Art 0 ist Holz */
export const LAUB_VERTEX = 'attribute vec4 aBlatt;\nvarying vec4 vBlatt;\n';
/** Die Richtung von der Mitte der Pflanze nach außen (Blickraum) */
export const LAUB_MAIN = 'vBlatt = aBlatt; vAus = (viewMatrix * vec4(mat3(instanceMatrix) * (position - vec3(0.0, 0.44 * uKind.x, 0.0)), 0.0)).xyz;\n';
/**
 * Normalen. Holz: wie immer die Seite, die man sieht. Zweige: von beiden Seiten nach außen und oben, sonst wäre jede zweite Tafel schwarz. Ein einzelnes Blatt hat zwei Seiten – die eine in der
 * Sonne, durch die andere scheint sie –, etwas nach außen gebogen, damit viele kleine zusammen nicht flimmern
 */
export const LAUB_NORMAL = 'if (vBlatt.z > 0.74) normal = normalize(vNormal); else if (vBlatt.z > 0.245) normal = normalize(normal + normalize(vAus) * (vBlatt.z > 0.495 ? 0.5 : 0.12));\n';
/** gwBlatt: Deckung eines Bildpunkts. a: Art (0 Holz, 1 Blüte, 2 Spreite, 3 Zweig), q: Stelle quer (Anteil der Breite dort) und längs, u: roh, la: Bild des Zweigs, z: Zufall. Der Umriss ist der Zwilling von umriss() in blatt.js */
/** Lage eines Zweigs k im Bogen (q: 0 … 1), eines Asts, eines einzelnen Blatts */
const ORT_GLSL = /* glsl */ `
vec2 gwZweigOrt(float k, vec2 q) { return (vec2(mod(k, 4.0), floor(k * 0.25 + 0.01)) + q) * vec2(0.25, 0.3333333); }
vec2 gwAstOrt(float k, vec2 q) { return vec2((k + q.x) * 0.125, 0.6666667 + 0.1666667 * q.y); }
vec2 gwBlattOrt(float k, vec2 q) { return vec2((k + 0.02 + 0.96 * q.x) * 0.125, 0.8333333 + 0.1666667 * (0.01 + 0.98 * q.y)); }
vec3 gwLin(vec3 c) { return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878); }
// Farbe an einer Stelle: f gibt die Pflanze, c steht im Bild (Licht), m: färbt mit
vec3 gwLaubTon(vec3 f, vec3 c, float m) { return mix(c, f * c * 4.1, m); }
`;
const PARS = /* glsl */ `
uniform sampler2D tLaub, tLaubF; varying vec4 vBlatt; vec2 gwOrt = vec2(0.0); float gwSp = 1.0;
${ORT_GLSL}
float gwBlatt(out float a, out vec2 q, out vec4 la, out float z) {
  float c = floor(vBlatt.z * 255.0 + 0.5), e = floor(vBlatt.w * 255.0 + 0.5), t = clamp(vBlatt.x, 0.0, 1.0), u = (vBlatt.y - 0.5) * 2.5, sp = floor(e / 16.0); a = floor(c / 64.0); c -= a * 64.0; z = fract(e * 0.61803399 + c * 0.38196601); q = vec2(u, t); la = vec4(1.0); if (a < 0.5) return 1.0;
  if (a > 2.5) { float k = floor(c / 8.0); c -= k * 8.0; bool fern = c > 1.5; gwSp = mod(c, 2.0) > 0.5 ? 1.0 : -1.0; vec2 p = vec2(clamp(0.5 + 0.496 * u * gwSp, 0.004, 0.996), 0.004 + 0.99 * t); p = fern ? gwAstOrt(k, p) : gwZweigOrt(k, p); gwOrt = p;
    // In der Ferne schrumpft ein Blatt unter einen Bildpunkt. Mit gestreuter Schwelle bleibt dann von selbst so viel Laub stehen, wie das Bild im Mittel zeigt; wo die Schwelle fest ist (einfache Stufe,
    // Schatten), wächst die Deckung mit, sonst würden Kronen durchsichtig
    vec2 w = fwidth(p) * vec2(textureSize(tLaub, 0)); la = texture2D(tLaub, p, LAUB_SCHARF); return min(1.0, la.a * (1.0 + LAUB_WUCHS * max(0.0, log2(max(w.x, w.y))))); }
  // Blütenblätter haben höchstens einen sanft gewellten Saum, Spreiten Zähne, die zur Spitze zeigen
  c /= 63.0; if (a < 1.5) t = min(1.0, t + 0.045 * c * (1.0 + cos(u * 6.0 + z * 6.3)) * smoothstep(0.5, 0.85, t));
  float s = max(sin(3.14159265 * pow(t, a < 1.5 ? 0.9 + 0.05 * sp : 0.6 + 0.06 * sp)), 0.0); s = a < 1.5 ? sqrt(s) * (0.5 + 0.5 * smoothstep(0.0, 0.55, t)) * (1.0 - 0.05 * c * (1.0 + sin(t * 15.0 + z * 6.3))) : max(pow(s, 0.8) * (1.0 - 0.30 * c * fract(t * 11.0)), t < 0.16 ? 0.045 : 0.0);
  float d = s - abs(u); q.x = u / max(s, 0.02); return clamp(0.5 + d / max(fwidth(d), 1e-4), 0.0, 1.0);
}
// Kein Blatt wirft mehr Licht zurück, als es bekommt: Was heller wäre, nähert sich sanft der Grenze und behält seinen Ton. Sonst brennen helle Zweige in der Sonne weiß aus
vec3 gwSatt(vec3 c) { float h = max(c.r, max(c.g, c.b)); return h > 0.5 ? c * ((0.92 - 0.42 * exp(1.19 - 2.38 * h)) / h) : c; }
`;
/** Für andere Stoffe, die den Bogen benutzen: Lagen, Farbe */
export const LAUB_ORT_GLSL = `uniform sampler2D tLaub, tLaubF;\n${ORT_GLSL}`;
/** streut: Der Stoff prüft die Deckung mit gestreuter Schwelle (render/atmosphere.js, ab der mittleren Stufe); das Bild darf dann auch schärfer sein, die Zeit glättet es */
export const laubPars = (streut) => `#define LAUB_SCHARF ${streut ? '-0.9' : '0.0'}\n#define LAUB_WUCHS ${streut ? '0.02' : '0.05'}\n${PARS}`;
/** Im Fragment-Shader, nach der Farbe der Pflanze */
export const LAUB_FARBE = /* glsl */ `
{ float a, z; vec2 q; vec4 la; diffuseColor.a = gwBlatt(a, q, la, z);
  vec3 px = dFdx(vTerraWPos), py = dFdy(vTerraWPos); vec2 tx = dFdx(vBlatt.xy), ty = dFdy(vBlatt.xy); float det = tx.x * ty.y - tx.y * ty.x; vec3 L = (px * ty.y - py * tx.y) / (abs(det) < 1e-9 ? 1e-9 : det), Q = (py * tx.x - px * ty.x) / (abs(det) < 1e-9 ? 1e-9 : det); float lang = clamp(length(L), 0.02, 4.0); L /= max(length(L), 1e-5); Q /= max(length(Q), 1e-5);
  if (a > 2.5) {          // ein Zweig: Foto mit eigenem Relief; das Holz darin behält seine Farbe
    vec4 lf = texture2D(tLaubF, gwOrt, LAUB_SCHARF); vec3 c = gwLin(la.rgb); float nah = 1.0 - smoothstep(6.0, 42.0, length(vTerraWPos - cameraPosition)), hl = dot(c, vec3(0.3333)) * 2.6; diffuseColor.rgb = gwSatt(gwLaubTon(diffuseColor.rgb, c, lf.a)); gwDuenn = 1.15 * lf.b * lf.a; tSkyVis *= 0.62 + 0.42 * min(hl, 1.0); tNormalW += (Q * (gwSp * (lf.x * 2.0 - 1.0)) - L * (lf.y * 2.0 - 1.0)) * (1.25 * nah); gwSpec = mix(0.12, 0.42, nah); tRough = 0.55;
  } else if (a > 0.5) {   // ein einzelnes Blatt: Aus den Ableitungen folgt, wohin es zeigt und wie lang es ist; Adern stehen darin als Relief
    float x = abs(q.x), kn = a > 1.5 ? floor(z * 4.99) : 5.0 + floor(z * 2.99); vec2 o = gwBlattOrt(kn, vec2(0.5 + 0.5 * clamp(q.x, -1.0, 1.0), q.y)); vec4 bc = texture2D(tLaub, o), bf = texture2D(tLaubF, o); vec3 foto = gwLin(bc.rgb); float da = step(0.5, bc.a); diffuseColor.rgb = mix(diffuseColor.rgb, gwLaubTon(diffuseColor.rgb, foto, bf.a), da); tNormalW += (Q * (bf.x * 2.0 - 1.0) - L * (bf.y * 2.0 - 1.0)) * (0.9 * da);
    if (a > 1.5) { // Spreite: Adern und Flecken stehen im Foto, an der Mittelrippe ist sie gefaltet
      diffuseColor.rgb = gwSatt(diffuseColor.rgb * (0.92 + 0.12 * terraNoise(vBlatt.xy * vec2(5.0, 4.0) + z * 40.0)) * (1.0 - 0.12 * smoothstep(0.75, 1.0, x))); tNormalW += Q * (sign(q.x) * -0.2 * smoothstep(0.0, 0.12, x)); gwDuenn = max(gwDuenn, 0.62) * (1.0 - 0.35 * smoothstep(0.05, 0.0, x)); tRough = 0.46; gwSpec = 0.6;
    } else { // Blütenblatt: am Grund satt und dunkler, manche Arten tupfen; der Saum ist hell und fast durchsichtig. Kein Blütenblatt wirft alles Licht zurück, sonst bliebe von der Zeichnung nichts
      float grund = 1.0 - smoothstep(0.04, 0.50, q.y); vec3 c = diffuseColor.rgb, satt = c * c * 0.9 + c * 0.12; c *= 1.0 - 0.20 * max(c.r, max(c.g, c.b)); c = mix(c, satt, 0.35 * grund * bf.a); if (z > 0.72) { vec2 p = vec2(q.x * 3.0, q.y * 7.0) + z * 9.0, i = floor(p); c = mix(c, satt * 0.7, smoothstep(0.30, 0.16, length(fract(p) - 0.5 - 0.3 * (vec2(terraHash(i), terraHash(i + 4.0)) - 0.5))) * step(0.45, terraHash(i + 9.0)) * smoothstep(0.75, 0.3, q.y) * 0.8); }
      diffuseColor.rgb = gwSatt(c * (1.0 + 0.10 * smoothstep(0.6, 1.0, x))); gwDuenn = 0.85 - 0.35 * grund; tRough = 0.62; gwSpec = 0.35; }
#ifdef GW_RINDE
  } else if (vBlatt.z > 0.002 && uFo > 0.01) { // Holz mit Rinde aus dem Fotostapel (haine.js · rohr): längs in Metern, quer einmal um den Stamm
    int R = int(vBlatt.z * 255.0 + 0.5) + ${RINDE_AB - 1}; vec4 B = uBd[R]; vec3 m = max(uBm[R].rgb, vec3(0.012)); vec2 uv = vec2(vBlatt.y * floor(vBlatt.w * 15.99 + 0.01), vBlatt.x * 25.5 / B.y); vec4 A = texture(tFa, vec3(uv, B.x)), F = texture(tFo, vec3(uv, B.x)); float da = uFo * uBm[R].w, moos = smoothstep(0.45, 0.8, terraNoise(vTerraWPos.xz * 1.7 + vTerraWPos.y * 0.8) * 0.7 + 0.45 * smoothstep(1.8, 0.0, vLok.y)) * smoothstep(0.35, 0.7, F.a + 0.2); const vec3 W = vec3(0.2126, 0.7152, 0.0722);
    vec3 c = mix(diffuseColor.rgb, m * clamp(dot(diffuseColor.rgb, W) / dot(m, W), 0.45, 1.5), 0.85) * min(bfLin(A.rgb) / m, vec3(3.0)) * mix(1.0, A.a, 0.75); c = mix(c, vec3(0.075, 0.095, 0.028) * (0.5 + F.a), 0.42 * moos); diffuseColor.rgb = mix(diffuseColor.rgb, c, da); tNormalW += (Q * (F.x * 2.0 - 1.0) + L * (F.y * 2.0 - 1.0)) * (1.5 * da); tRough = mix(tRough, 0.9, da); gwSpec = 0.3; gwDuenn = 0.0;
#endif
  } }
`;
/** Schatten mit denselben Umrissen: Tiefenstoff für alles, was Blätter trägt */
export function laubTiefe() {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); m.onBeforeCompile = (sh) => { sh.uniforms.tLaub = laubU.tLaub; sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${LAUB_VERTEX}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvBlatt = aBlatt;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${laubPars(false)}`).replace('#include <map_fragment>', '#include <map_fragment>\n{ float a, z; vec2 q; vec4 la; if (gwBlatt(a, q, la, z) < 0.42) discard; }'); }; m.customProgramCacheKey = () => 'gw-laub-tiefe'; return m;
}
