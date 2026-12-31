// Strukturen: Fassaden mit Foto-Materialien, Fenstertiefe und Innenräumen, Dächer, Bauteile, Stadtmöbel.
//
// Eine Fläche trägt in aWall = (Fensterachse, Geschoss, Wuchshöhe, Code). Der Code packt drei Angaben:
//   Bits 0–5   Flächenart (KIND in data/build/styles.js: Wandklasse, Dachart, Bauteil, Stadtmöbel)
//   Bits 6–9   Schicht im Textur-Array der Region + 1 (0 = kein Foto)
//   Bits 10–12 Variante: bei Wänden die Fensteranordnung (0 Lochfassade · 1 Bänder · 2 Glas · 3 ohne), +4 = Ladenzeile
// Fotos (ab Stufe "medium", Bibliothek "city") liegen in Metern auf der Fläche: u nach rechts, v nach oben
// bzw. hangaufwärts – aus der Flächennormale berechnet, ohne eigene Texturkoordinaten. Auf "low" und bis
// die Bibliothek geladen ist, zeichnet derselbe Shader alles prozedural.

import * as THREE from '../../../vendor/three.min.js';
import { patchMaterial } from '../atmosphere.js';
import { base, key, isPBR } from './common.js';
import { cityTex, ensureCityLibrary } from './city-library.js';
import { styleFor, MAX_LAYERS, FACADE_LAYERS } from '../../data/build/styles.js';
import { facadeTex, ensureFacadeLibrary } from './facade-library.js';

/** Periode (m), nach der sich jedes Foto wiederholt haben muss: alle Materialgrößen teilen 240. */
const PATTERN_PERIOD = 240;

const STRUCT_VERTEX_PARS = /* glsl */ `
attribute vec4 aWall;
uniform float uGrow;
uniform vec3 uTileOff;
varying vec4 vWall;
varying vec3 vPat;
`;
const STRUCT_VERTEX_BEGIN = /* glsl */ `
vec3 transformed = vec3(position);
transformed.y -= aWall.z * (1.0 - uGrow);
vWall = aWall;
// Musterposition: kachel-lokal plus Kachelversatz modulo Musterperiode – genau auch weit vom Ursprung
vPat = position + uTileOff;
`;
const STRUCT_FRAGMENT_PARS = /* glsl */ `
varying vec4 vWall;
varying vec3 vPat;
uniform vec4 uStyle;   // Region: Anteil Fensterläden, Faschen, bodentiefe Fenster, dunkle Rahmen
#ifdef TERRA_PHOTO
uniform sampler2DArray tCityC;
uniform sampler2DArray tCityN;
uniform vec4 uCityA[CITY_LAYERS];
uniform vec4 uCityB[CITY_LAYERS];
uniform float uPhotoOn;
uniform float uPhotoT0;
#endif
#ifdef TERRA_FACADE
uniform sampler2DArray tFacC;   // Fenster, Vorhänge, Türen: Farbe (im Glas: Schatten des Rahmens)
uniform sampler2DArray tFacN;   // … Normale (rg) und Deckung (b)
uniform float uFacTint[FAC_LAYERS];
uniform float uFacOn;
uniform float uFacT0;
uniform vec4 uFacWin;           // vier Fensterarten des Baustils (Schichten)
uniform vec4 uFacDoor;          // vier Türarten
uniform float uFacCur;          // Anteil der Fenster mit Vorhang
#endif
float tSkyOcc = 1.0;   // Anteil des Himmels, den eine Scheibe spiegelt (1 = frei)
float isGlassF(float l) { return step(1.5, l) * step(l, 2.5); }
float terraBox(vec2 p, vec2 a, vec2 b, vec2 aa) {
  return smoothstep(a.x - aa.x, a.x + aa.x, p.x) * (1.0 - smoothstep(b.x - aa.x, b.x + aa.x, p.x))
       * smoothstep(a.y - aa.y, a.y + aa.y, p.y) * (1.0 - smoothstep(b.y - aa.y, b.y + aa.y, p.y));
}
`;

// Nach <color_fragment>.
const STRUCT_COLOR = /* glsl */ `
{
  float code = floor(vWall.w + 0.5);
  float variant = floor(code / 1024.0);
  code -= variant * 1024.0;
  float lay = floor(code / 64.0);
  float sType = code - lay * 64.0;
  float shopFlag = floor(variant / 4.0);
  float wLay = variant - shopFlag * 4.0;

  vec3 wN = normalize(vTerraN);
  vec3 toFrag = vTerraWPos - cameraPosition;
  float dist = length(toFrag);
  vec3 Vw = toFrag / max(dist, 0.001);
  float seed = floor(vColor.a * 255.0 + 0.5); // gerundet: sonst lassen winzige Rundungsfehler die Fenster flimmern
  vec3 tint = diffuseColor.rgb;               // Gebäudefarbe mal Schattierung
  vec3 col = tint;
  float rough = 0.9, metal = 0.0;
  vec3 glow = vec3(0.0);
  vec3 bumpW = vec3(0.0);
  float detail = 1.0 - smoothstep(45.0, 170.0, dist);

  // Flächensystem: sU nach rechts (von außen gesehen), sV nach oben bzw. hangaufwärts
  vec3 sV = vec3(0.0, 1.0, 0.0) - wN * wN.y;
  float flatK = step(dot(sV, sV), 0.0004);
  sV = normalize(mix(sV, vec3(0.0, 0.0, -1.0), flatK));
  vec3 sU = normalize(cross(sV, wN));
  vec2 sp = vec2(dot(vPat, sU), dot(vPat, sV)); // Meter auf der Fläche
  float stain = terraNoise(sp * vec2(0.3, 0.25) + seed);

  // ── Foto-Material der Schicht
  float photoK = 0.0, pRough = 0.9, pMetal = 0.0;
  vec3 pc = vec3(1.0);
#ifdef TERRA_PHOTO
  {
    int li = int(max(lay - 1.0, 0.0) + 0.5);
    vec4 mA = uCityA[li], mB = uCityB[li];
    // je Gebäude ein anderer Ausschnitt; Rasterfotos (Glasfassade) liegen deckungsgleich auf den Fensterzellen
    vec2 uvP = vec2(sp.x, -sp.y) * mA.xy + vec2(terraHash(vec2(seed, 3.0)), terraHash(vec2(seed, 5.0)));
    uvP = mix(uvP, vec2(vWall.x, -vWall.y) / max(mB.yz, vec2(1.0)), step(0.5, mB.y) * step(sType, 9.5));
    vec3 uvw = vec3(uvP, float(li));
    vec3 t0 = texture(tCityC, uvw).rgb;
    // gegen sichtbare Kachelung: dieselbe Schicht noch einmal grob und unscharf als Fleckenmuster
    float macro = dot(texture(tCityC, vec3(uvP * 0.173 + 0.31, float(li)), 2.5).rgb, vec3(0.3333)) * mA.w;
    vec3 nr = texture(tCityN, uvw).rgb;
    photoK = step(0.5, lay) * uPhotoOn * clamp((uTime - uPhotoT0) / 1.6, 0.0, 1.0);
    pc = t0 * mA.w * mix(1.0, macro, 0.4);
    vec2 nxy = nr.xy * 2.0 - 1.0;
    bumpW = (sU * nxy.x + sV * nxy.y) * (mB.x / max(0.4, sqrt(max(0.0, 1.0 - dot(nxy, nxy))))) * photoK;
    pRough = nr.b; pMetal = mA.z;
  }
#endif

  if (sType < 9.5) {
    // ── Wand
    vec3 tT = -sU; // die Fensterachse u wächst entlang (-n.z, n.x)
    vec2 g = vWall.xy;
    vec2 cell = floor(g), f = fract(g);
    vec2 aa = clamp(fwidth(g) * 1.2, 0.0015, 0.5);
    float fade = 1.0 - smoothstep(300.0, 1100.0, dist);
    float h1 = terraHash(vec2(seed, 7.0)), h2 = terraHash(vec2(seed, 19.0)), h3 = terraHash(vec2(seed, 43.0)), h4 = terraHash(vec2(seed, 71.0));
    float isPlaster = step(sType, 0.5);
    float isBrick = step(0.5, sType) * step(sType, 1.5);
    float isPlain = step(3.5, sType) * step(sType, 4.5);
    float isWood = step(4.5, sType) * step(sType, 5.5);
    float isSheet = step(5.5, sType) * step(sType, 6.5);
    float isStone = step(6.5, sType) * step(sType, 7.5);
    float isTiles = step(7.5, sType) * step(sType, 8.5);
    float isRibbon = step(0.5, wLay) * step(wLay, 1.5);
    float isGlass = step(1.5, wLay) * step(wLay, 2.5);
    float grid = step(-0.5, vWall.x) * (1.0 - isPlain);           // Fläche mit Geschossraster
    float win = step(wLay, 2.5) * grid;                         // … und Fenstern
    float above = step(0.0, g.y);
    float shop = above * step(g.y, 1.0) * shopFlag * (1.0 - isGlass);
    float punched = (1.0 - isGlass) * (1.0 - isRibbon);

    // Fensteröffnung je Anordnung (in Zellen-Koordinaten; eine Zelle misst etwa 3,1 m × 3,2 m)
    float shutB = step(h4, uStyle.x) * punched;                   // Haus mit Fensterläden
    float wHalf = mix(0.165, 0.235, h1);
    wHalf = mix(wHalf, min(wHalf, 0.19), shutB);
    float french = step(h3, uStyle.z) * punched;                  // bodentiefe Fenster
    vec2 w0 = vec2(0.5 - wHalf, mix(0.27, 0.075, french)), w1 = vec2(0.5 + wHalf, mix(0.74, 0.84, h2));
    w0 = mix(w0, vec2(0.07, 0.05), shop); w1 = mix(w1, vec2(0.93, 0.74), shop);
    w0 = mix(w0, vec2(-0.2, 0.36), isRibbon * (1.0 - shop)); w1 = mix(w1, vec2(1.2, 0.8), isRibbon * (1.0 - shop));
    w0 = mix(w0, vec2(-0.2, 0.2), isGlass); w1 = mix(w1, vec2(1.2, 1.2), isGlass);

    // Laibung: die Scheibe sitzt zurückgesetzt in der Wand – aus der Schräge sieht man die Mauerdicke
    vec3 d = vec3(dot(Vw, tT), Vw.y, max(-dot(Vw, wN), 0.05));
    vec2 cellM = vec2(3.1, 3.2);
    vec2 fg = f + d.xy / d.z * mix(0.17, 0.04, isGlass) / cellM * detail;
    float open = terraBox(f, w0, w1, aa) * above * win;
    float glass = terraBox(fg, w0, w1, aa) * open;

    // Wandfläche: Foto, sonst prozedural (Ziegel, Bretter, Blech, Quader, Fliesen)
    vec3 proc = tint * (0.9 + 0.18 * stain);
    if (photoK < 0.999 && detail > 0.01) {
      vec2 bp = vec2(sp.x / 0.26, sp.y / 0.085);
      bp.x += 0.5 * mod(floor(bp.y), 2.0);
      vec2 bf = fract(bp);
      float mortar = max(step(bf.x, 0.05), step(bf.y, 0.16));
      proc = mix(proc, proc * mix(vec3(0.8 + 0.34 * terraHash(floor(bp))), vec3(1.3, 1.26, 1.2), mortar), detail * isBrick);
      proc *= 1.0 - 0.2 * isWood * step(fract(sp.y / 0.15), 0.1) * detail;
      proc *= 1.0 - 0.14 * isSheet * step(fract(sp.x / 0.19), 0.3) * detail;
      vec2 sb = vec2(sp.x / 0.62 + 0.5 * mod(floor(sp.y / 0.31), 2.0), sp.y / 0.31);
      proc *= 1.0 - 0.22 * isStone * max(step(fract(sb.x), 0.04), step(fract(sb.y), 0.07)) * detail;
      proc *= 1.0 - 0.2 * isTiles * max(step(fract(sp.x / 0.1), 0.08), step(fract(sp.y / 0.1), 0.08)) * detail;
    }
    col = mix(proc, tint * pc * (0.93 + 0.12 * stain), photoK);
    rough = mix(0.9, pRough, photoK); metal = pMetal * photoK;
    // keine Wand ist schwarz: auch dunkler Klinker wirft noch einen Zehntel des Lichts zurück
    col = max(col, vec3(0.07, 0.064, 0.06) * (0.8 + 0.4 * stain) * (1.0 - isGlass));

    // Verwitterung: senkrechte Schmutzfahnen, am Fuß Spritzwasser
    float streak = smoothstep(0.52, 0.92, terraNoise(vec2(sp.x * 1.7, sp.y * 0.11) + seed * 0.37));
    col *= 1.0 - 0.13 * streak * (1.0 - isGlassF(wLay)) * mix(0.35, 1.0, detail);
    // Gesimse an den Geschossdecken, Sockel
    float course = 1.0 - smoothstep(0.0, 0.028 + aa.y, abs(fract(g.y + 0.5) - 0.5));
    col *= 1.0 - course * 0.14 * (1.0 - isGlass) * (1.0 - isWood) * (1.0 - isSheet) * fade * grid;
    col *= 1.0 - 0.1 * isRibbon * step(f.x, 0.025) * detail * grid;
    float plinth = (1.0 - smoothstep(0.14, 0.15 + aa.y, g.y)) * grid * (1.0 - shop) * (1.0 - isGlass) * above;
    col = mix(col, col * vec3(0.66, 0.65, 0.64), plinth * 0.75);
    col *= mix(1.0, mix(0.72, 1.0, smoothstep(-0.05, 0.3, g.y)), grid);

    // Ladenzeile: Schriftband über dem Schaufenster
    // (gedeckte Farben wie gestrichenes Holz oder Blech; je zwei Felder gehören zu einem Laden – die Schilder
    //  mit den echten Namen sitzen als eigenes Netz darauf)
    vec2 shopCell = vec2(floor(cell.x * 0.5), seed);
    float hc = terraHash(shopCell + 3.1), hb = terraHash(shopCell * 1.7 + 11.0);
    float band = shop * terraBox(f, vec2(-0.1, 0.79), vec2(1.1, 0.93), aa) * step(0.22, hc);
    vec3 bandCol = mix(vec3(0.035, 0.038, 0.042), vec3(0.5, 0.47, 0.41), step(0.42, hb));
    bandCol = mix(bandCol, vec3(0.03, 0.075, 0.05), step(0.62, hb));
    bandCol = mix(bandCol, vec3(0.16, 0.035, 0.03), step(0.76, hb));
    bandCol = mix(bandCol, vec3(0.035, 0.055, 0.12), step(0.88, hb));
    col = mix(col, bandCol * (0.92 + 0.16 * stain), band * 0.94);
    rough = mix(rough, 0.55, band); metal *= 1.0 - band; bumpW *= 1.0 - band;
    glow += (bandCol + 0.04) * band * uNight * 0.3 * step(0.6, hc);

    // Fensterläden, Faschen, Sturz, Fensterbank
    float plainWin = punched * (1.0 - shop) * above * win;
    float sw = wHalf * 0.96;
    float shut = (terraBox(f, vec2(w0.x - sw, w0.y), vec2(w0.x - 0.004, w1.y), aa) + terraBox(f, vec2(w1.x + 0.004, w0.y), vec2(w1.x + sw, w1.y), aa)) * shutB * plainWin;
    vec3 shutCol = mix(vec3(0.045, 0.09, 0.06), vec3(0.11, 0.06, 0.035), step(0.45, fract(h4 * 7.3)));
    shutCol = mix(shutCol, vec3(0.075, 0.1, 0.14), step(0.7, fract(h4 * 13.1)));
    shutCol = mix(shutCol, vec3(0.19, 0.035, 0.03), step(0.86, fract(h4 * 29.7)));
    shutCol = mix(shutCol, vec3(0.2, 0.2, 0.19), step(0.93, fract(h4 * 41.3)));
    col = mix(col, shutCol * (0.8 + 0.2 * step(0.5, fract(f.y * cellM.y / 0.055)) * detail), shut);
    rough = mix(rough, 0.6, shut); metal *= 1.0 - shut;
    bumpW *= 1.0 - shut;
    float sur = step(fract(h4 * 3.7), uStyle.y) * plainWin * (1.0 - shutB) * (1.0 - isBrick) * (1.0 - isStone) * (1.0 - isSheet);
    float fas = terraBox(f, w0 - vec2(0.036, 0.04), w1 + vec2(0.036, 0.04), aa) * sur;
    vec3 trimCol = mix(vec3(0.74, 0.73, 0.7), tint * 1.25, 0.25);
    col = mix(col, trimCol, fas * 0.82);
    float lintel = terraBox(f, vec2(w0.x - 0.04, w1.y), vec2(w1.x + 0.04, w1.y + 0.062), aa) * plainWin * max(isBrick, isStone) * detail;
    col = mix(col, vec3(0.58, 0.56, 0.52) * (0.5 + dot(tint, vec3(0.6))), lintel * 0.8);
    float sill = terraBox(f, vec2(w0.x - 0.045, w0.y - 0.05), vec2(w1.x + 0.045, w0.y), aa) * plainWin * (1.0 - french) * detail;
    col = mix(col, vec3(0.56, 0.55, 0.52), sill * 0.85);
    col *= 1.0 - 0.3 * terraBox(f, vec2(w0.x - 0.045, w0.y - 0.09), vec2(w1.x + 0.045, w0.y - 0.05), aa) * plainWin * (1.0 - french) * detail;
    col *= 1.0 - 0.1 * terraBox(f, vec2(w0.x, w0.y - 0.4), vec2(w1.x, w0.y - 0.09), vec2(aa.x, 0.08)) * plainWin * (1.0 - french) * smoothstep(0.3, 0.7, terraNoise(vec2(sp.x * 9.0, seed))) * detail;
    bumpW *= 1.0 - max(fas, sill);
    col *= 1.0 - (open - glass) * 0.5;

    if (glass > 0.003) {
      // Innenraum: der Blickstrahl läuft hinter dem Glas weiter bis Rückwand, Decke, Boden oder Seitenwand
      vec2 pm = clamp(fg, 0.0, 1.0) * cellM;
      vec3 inv = 1.0 / (abs(d) + vec3(1e-4));
      float tx = (d.x > 0.0 ? cellM.x - pm.x : pm.x) * inv.x;
      float ty = (d.y > 0.0 ? cellM.y - pm.y : pm.y) * inv.y;
      float depth = mix(4.6, 9.0, shop);
      float tz = depth * inv.z;
      float tHit = min(tz, min(tx, ty));
      vec3 hit = vec3(pm, 0.0) + d * tHit;
      float hr = terraHash(cell + vec2(seed * 3.1, seed * 1.7));
      vec3 room = mix(vec3(0.78, 0.72, 0.62), vec3(0.6, 0.67, 0.74), step(0.6, fract(hr * 5.3)));
      // welche Fläche trifft der Strahl zuerst? (ohne Gleichheitsvergleich – der wäre je nach Grafikchip unzuverlässig)
      float isBack = step(tz, min(tx, ty)), isLid = (1.0 - isBack) * step(ty, tx);
      float shadeR = mix(mix(0.6, d.y > 0.0 ? 1.2 : 0.4, isLid), 0.8, isBack);
      float furn = isBack * step(hit.y, 0.8 + 1.3 * fract(hr * 9.7)) * step(0.4, terraNoise(vec2(hit.x * 1.6 + hr * 40.0, cell.y * 3.0)));
      shadeR *= (1.0 - furn * 0.5) * mix(1.0, 0.5, hit.z / depth);
      // Vorhang oder Jalousie
      float plain = (1.0 - shop) * (1.0 - isGlass);
      float curtain = step(fract(hr * 3.7), 0.3) * plain * step(f.x, w0.x + (w1.x - w0.x) * (0.22 + 0.5 * fract(hr * 11.3)));
      float blind = step(0.74, fract(hr * 6.1)) * plain * step(mix(w1.y, w0.y, 0.2 + 0.6 * fract(hr * 2.9)), f.y);
      float cover = max(curtain, blind);
      vec3 coverCol = mix(vec3(0.8, 0.78, 0.72), vec3(0.5, 0.55, 0.6), blind) * (0.86 + 0.14 * sin(f.x * 170.0) * detail);
      // Öffnung in 0…1 (auf der zurückgesetzten Scheibenebene)
      vec2 o0 = max(w0, vec2(0.0)), o1 = min(w1, vec2(1.0));
      vec2 q = (fg - o0) / (o1 - o0);
      // Fassadenbilder der Bibliothek: Rahmen mit Maserung und Relief, Stoff mit Falten (Fassung 7)
      float facK = 0.0;
      vec3 facC = vec3(0.86), facN = vec3(0.5, 0.5, 0.0);
#ifdef TERRA_FACADE
      facK = uFacOn * clamp((uTime - uFacT0) / 1.6, 0.0, 1.0) * (1.0 - isGlass) * (1.0 - isRibbon) * (1.0 - smoothstep(80.0, 170.0, dist));
      if (facK > 0.004) {
        vec2 span = o1 - o0;
        vec2 qdx = dFdx(g) / span, qdy = dFdy(g) / span;
        qdx.y = -qdx.y; qdy.y = -qdy.y;
        float wl = uFacWin[int(min(3.0, floor(h3 * 4.0)))];
        wl = mix(wl, 6.0, french * step(0.35, h1));          // bodentiefe Öffnung: Fenstertür
        wl = mix(wl, 7.0, shop);
        vec3 quv = vec3(q.x, 1.0 - q.y, wl);
        facC = textureGrad(tFacC, quv, qdx, qdy).rgb;
        facN = textureGrad(tFacN, quv, qdx, qdy).rgb;
        // Vorhang: eine Handbreit hinter der Scheibe, deshalb gegen den Rahmen verschoben
        float cr = fract(hr * 17.3);
        float cl = cr < 0.45 ? 8.0 : cr < 0.7 ? 9.0 : cr < 0.86 ? 10.0 : 11.0;
        vec2 qc = q + d.xy / d.z * 0.09 / (cellM * span) * detail;
        vec3 cuv = vec3(qc.x, 1.0 - qc.y, cl);
        vec2 inC = step(vec2(0.0), qc) * step(qc, vec2(1.0));
        float cAlpha = textureGrad(tFacN, cuv, qdx, qdy).b * inC.x * inC.y * step(fract(hr * 3.7), uFacCur) * plain;
        // die meisten Vorhänge sind weiß oder cremefarben, einzelne farbig
        float ch = fract(hr * 9.1);
        vec3 cTint = ch < 0.5 ? vec3(1.0, 0.99, 0.96) : ch < 0.8 ? vec3(0.95, 0.9, 0.8) : ch < 0.9 ? vec3(0.62, 0.72, 0.8) : vec3(0.8, 0.55, 0.42);
        cover = mix(cover, cAlpha, facK);
        coverCol = mix(coverCol, textureGrad(tFacC, cuv, qdx, qdy).rgb * cTint, facK);
      }
#endif
      float lit = step(hr, uLit + shop * 0.35);
      vec3 warm = mix(vec3(1.0, 0.62, 0.3), vec3(1.0, 0.86, 0.66), fract(hr * 7.31));
      warm = mix(warm, vec3(0.86, 0.93, 1.0), max(shop * 0.6, isGlass * 0.7));
      float bright = mix(0.14, 0.55, fract(hr * 13.7)) * (1.0 - shop * 0.3);
      vec3 interior = room * shadeR;
      if (shop > 0.5) {
        // Laden: Regale mit Ware an Rück- und Seitenwänden, Lichtbänder an der Decke (angedeutet, nichts davon ist echt)
        float along = mix(hit.z * 1.3 + 3.0, hit.x, isBack);
        float shelfOn = step(fract(hr * 23.7), mix(0.5, 0.9, isBack));            // nicht jede Wand trägt Regale
        float onWall = (1.0 - isLid) * step(0.25, hit.y) * step(hit.y, 2.2) * shelfOn;
        float rowY = fract(hit.y / 0.39);
        float board = step(rowY, 0.1);
        float hg = terraHash(vec2(floor(along / 0.14) + hr * 57.0, floor(hit.y / 0.39) * 7.0 + cell.x));
        float fill = step(0.3, hg) * step(rowY, 0.45 + 0.5 * fract(hg * 7.7));    // Ware unterschiedlich hoch, mit Lücken
        vec3 goods = mix(vec3(0.34, 0.3, 0.25), 0.5 + 0.5 * cos(6.2831 * (hg * 3.0 + vec3(0.0, 0.33, 0.67))), 0.26) * 0.72;
        vec3 shelf = mix(mix(room * 0.42, goods, fill), vec3(0.4, 0.36, 0.3), board);
        interior = mix(interior, shelf * shadeR * 1.15, onWall * 0.9);
        interior += vec3(1.1) * isLid * step(0.0, d.y) * step(fract(hit.x / 1.55 + 0.5), 0.12);
      }
      // Tageslicht fällt ins Zimmer: am Fenster hell, hinten dunkel. Stoff direkt hinter der Scheibe bekommt volles Licht.
      float dayIn = mix(0.46, 0.13, clamp(hit.z / depth, 0.0, 1.0)) * mix(1.0, 1.1, shop);
      vec3 day = mix(interior * dayIn, coverCol * 0.84, cover);
      vec3 night = mix(interior, coverCol * 0.7, cover) * warm * bright * lit;
      // Rahmen und Sprossen: Blendrahmen außen, Flügel, Mittelpfosten, bei manchen ein Kämpfer
      float fw = mix(0.05, 0.022, max(shop, isGlass));
      float frame = max(step(q.x, fw * 1.3) + step(1.0 - fw * 1.3, q.x), step(q.y, fw) + step(1.0 - fw, q.y));
      frame = max(frame, plain * (1.0 - isRibbon) * max(1.0 - step(0.014, abs(q.x - 0.5)), (1.0 - step(0.012, abs(q.y - 0.64))) * step(0.5, h2)));
      frame = clamp(frame, 0.0, 1.0) * detail;
      float darkF = max(step(1.0 - uStyle.w, h2), max(isGlass, isRibbon));
      vec3 frameCol = mix(vec3(0.78, 0.78, 0.76), vec3(0.1, 0.11, 0.12), darkF);
      // der Flügel wirft einen schmalen Schatten auf das Glas
      frameCol *= 0.82 + 0.18 * step(fw * 0.5, min(q.x, 1.0 - q.y));
      float glassSh = 1.0;
      vec3 frameBump = vec3(0.0);
      if (facK > 0.004) {
        vec3 frameBase = mix(vec3(0.78, 0.78, 0.76), vec3(0.1, 0.11, 0.12), darkF);
        // einzelne Häuser haben Holzrahmen
        frameBase = mix(frameBase, vec3(0.3, 0.17, 0.09), step(0.88, fract(h2 * 5.7)) * (1.0 - darkF) * (1.0 - shop));
        frame = mix(frame, facN.b, facK);
        frameCol = mix(frameCol, frameBase * facC / 0.86, facK);
        glassSh = mix(1.0, facC.r, facK * (1.0 - facN.b));       // Schatten des Rahmens auf der Scheibe
        frameBump = (sU * (facN.r * 2.0 - 1.0) + sV * (facN.g * 2.0 - 1.0)) * 1.7 * detail;
        day *= glassSh;
      }
      float gl = glass * fade;
      // Glasfassade: jede Scheibe ein wenig anders getönt (aus dem Foto), sonst Blick in den Raum
      vec3 paneTint = mix(vec3(1.0), clamp(pc, 0.55, 1.6), photoK * isGlass);
      vec3 glassAlb = mix(day, tint * paneTint * mix(0.5, 1.0, photoK), isGlass * 0.65);
      col = mix(col, mix(glassAlb, frameCol, frame), gl);
      rough = mix(rough, mix(mix(0.06, max(0.05, pRough), photoK * isGlass), 0.5, frame), gl);
      metal = mix(metal, mix(isGlass * 0.85, 0.3, frame), gl);
      glow += night * uNight * gl * (1.0 - frame) * glassSh;
      // Läden haben auch am Tag Licht an
      glow += interior * vec3(1.0, 0.95, 0.86) * 0.13 * shop * (1.0 - uNight) * gl * (1.0 - frame) * (1.0 - cover);
      // keine Scheibe sitzt ganz plan: jede spiegelt ein etwas anderes Stück Himmel
      vec2 tilt = (vec2(terraHash(cell + seed + 1.7), terraHash(cell + seed + 9.1)) - 0.5) * mix(0.05, 0.028, isGlass);
      bumpW = mix(bumpW, (sU * tilt.x + sV * tilt.y) * detail, gl * (1.0 - frame));
      bumpW = mix(bumpW, frameBump, gl * frame * facK);
      // Spiegelung: flach gespiegelte Blickstrahlen treffen in der Stadt meist das Haus gegenüber, nicht den
      // Himmel (Schätzung; erst über den Dächern, ab etwa dem achten Geschoss, liegt der Horizont frei)
      vec3 wR = reflect(Vw, wN);
      float skyOpen = mix(mix(0.2, 1.0, smoothstep(0.02, 0.55, wR.y)), 1.0, smoothstep(4.0, 9.0, g.y));
      // Was die Scheibe statt des Himmels spiegelt, ist die andere Straßenseite – und die ist besonnt, wenn diese
      // Fassade im Schatten liegt. Daher leuchten Fenster auf der Schattenseite einer Straße (Schätzung: es gibt ein Gegenüber).
      {
        float fres = 0.04 + 0.96 * pow(clamp(1.0 + dot(Vw, wN), 0.0, 1.0), 5.0);
        vec3 opp = vec3(0.5, 0.47, 0.42) * (uSunColor * 0.8 * max(dot(-wN, uSunDir), 0.0) + uBounce * 1.2 + uFogColor * 0.2);
        float oppN = 0.55 + 0.9 * terraNoise(vec2(dot(wR, sU) * 5.0 + cell.x * 0.7, wR.y * 9.0 + cell.y * 1.3 + seed));
        glow += opp * oppN * fres * 1.8 * (1.0 - skyOpen) * gl * (1.0 - frame) * (1.0 - uNight * 0.85);
      }
#ifdef STANDARD
      tSkyOcc = mix(1.0, skyOpen, gl * (1.0 - frame));
#else
      // einfache Beleuchtung: der Himmel spiegelt sich als Aufhellung
      vec3 skyR = mix(terraFogColor(normalize(vec3(wR.x, 0.03, wR.z))), uZenithColor, pow(clamp(wR.y, 0.0, 1.0), 0.55));
      glow += skyR * skyOpen * gl * (1.0 - frame) * (0.05 + 0.6 * pow(clamp(1.0 + dot(Vw, wN), 0.0, 1.0), 4.0));
#endif
      // französischer Balkon vor bodentiefen Fenstern
      float rail = french * above * terraBox(f, vec2(w0.x - 0.012, w0.y), vec2(w1.x + 0.012, w0.y + 0.3), aa) * detail;
      float bars = max(step(fract(f.x * cellM.x / 0.11), 0.2), step(w0.y + 0.275, f.y));
      col = mix(col, vec3(0.03, 0.032, 0.035), rail * bars);
      glow *= 1.0 - rail * bars;
    }
#ifdef TERRA_LIGHT
    {
      // Lichtkarte vor der Wand lesen: das Licht der Laternen steigt an ihr hoch, der offene Himmel nimmt nach oben zu
      vec4 lm = texture2D(tLight, clamp((vTerraWPos.xz + wN.xz * 2.6 - uLightO.xy) * uLightO.z, 0.001, 0.999));
      float hm = max(g.y, 0.0) * cellM.y;
      tSkyVis = mix(lm.g, 1.0, clamp(hm / 26.0, 0.0, 1.0)) * (1.0 - 0.25 * exp(-hm / 1.3));
      if (uNight > 0.003) {
        float E = -log(max(1.0 - lm.r * lm.r, 0.012)) * 0.87;
        glow += col * mix(vec3(1.0, 0.56, 0.24), vec3(0.88, 0.92, 1.0), lm.a) * E * uNight * 0.85 * exp(-max(hm - 3.0, 0.0) / 3.6) * above;
        glow += col * vec3(1.0, 0.68, 0.38) * lm.b * lm.b * uNight * 0.35 * exp(-hm / 4.0) * above;
      }
    }
#else
    // Laternen und Schaufenster werfen warmes Licht auf die unteren Geschosse
    glow += col * vec3(1.0, 0.72, 0.44) * uNight * 0.11 * (1.0 - smoothstep(0.2, 3.2, g.y)) * above * grid;
#endif
    // In der Ferne verschmelzen die Fenster zu einem Schimmer
if (uNight > 0.003 && fade < 0.999 && win > 0.0) {
      // (Fassung 10) … aber nicht zu einer gleichmäßigen Fläche: Erleuchtete Fenster bleiben einzelne Punkte. Ist ein Fenster
      // kleiner als ein Bildpunkt, stehen Gruppen von 2, 4, 8 … füreinander – immer so groß, wie das Auge sie noch trennt.
      float lv = max(log2(max(fwidth(g.x), fwidth(g.y)) * 2.2 + 1e-3), 0.0), l0 = floor(lv);
      vec2 c0 = floor(g / exp2(l0)), c1 = floor(g / exp2(l0 + 1.0));
      float r0 = terraHash(c0 + seed * 0.37 + l0), r1 = terraHash(c1 + seed * 0.37 + l0 + 1.0), rr = mix(r0, r1, lv - l0);
      rr *= rr; rr *= rr;
      vec3 wc = mix(vec3(1.0, 0.66, 0.34), vec3(0.95, 0.93, 1.0), step(0.78, terraHash(c0 + 7.7 + seed)));
      glow += wc * uNight * (1.0 - fade) * uLit * (0.05 + 1.5 * rr) * 0.42 * above * win;
    }
    rough = mix(rough, rough * 0.7, uWet * 0.5);
  } else if (sType < 19.5) {
    // ── Dächer und Bauteile
    float stainR = terraNoise(sp * 0.2 + seed);
    if (sType < 10.5) {
      // Flachdach: Kies, Bahnen
      vec3 proc = tint * (0.8 + 0.22 * terraNoise(sp * 1.6) * detail + 0.2 * terraNoise(sp * 0.12 + seed));
      col = mix(proc, tint * pc * (0.86 + 0.26 * stainR), photoK);
      rough = mix(0.95, pRough, photoK);
    } else if (sType < 11.5) {
      // Dachziegel in Reihen
      float row = sp.y / 0.21;
      float tile = sp.x / 0.24 + 0.5 * mod(floor(row), 2.0);
      float k = 1.0 - smoothstep(30.0, 150.0, dist);
      vec3 proc = tint * mix(1.0, (0.72 + 0.4 * fract(row)) * (0.84 + 0.3 * terraHash(floor(vec2(tile, row)))) * (1.0 - 0.25 * step(fract(tile), 0.08)), k) * (0.86 + 0.26 * stainR);
      col = mix(proc, tint * pc * (0.82 + 0.34 * stainR), photoK);
      rough = mix(0.76, pRough, photoK);
    } else if (sType < 12.5) {
      // Technik: Blechgehäuse mit Lamellen
      rough = 0.4; metal = 0.7; col = tint * (0.86 + 0.14 * step(0.5, fract(vPat.y * 1.6)));
      bumpW = vec3(0.0);
    } else if (sType < 13.5) {
      // Attika innen
      col = mix(tint, tint * pc, photoK * 0.6); rough = 0.9;
    } else if (sType < 14.5) {
      // Blechdach mit Stehfalzen
      float sd = fract(sp.x / 0.55) - 0.5;
      float seam = (1.0 - smoothstep(0.012, 0.03, abs(sd))) * (1.0 - smoothstep(60.0, 220.0, dist));
      vec3 proc = tint * (0.9 + 0.14 * stainR);
      col = mix(proc, tint * pc * (0.88 + 0.2 * stainR), photoK) * (1.0 - 0.3 * seam);
      bumpW += sU * clamp(sd * 40.0, -1.0, 1.0) * (1.0 - smoothstep(0.02, 0.06, abs(sd))) * 0.6 * detail;
      rough = mix(0.42, min(1.0, pRough + 0.12), photoK); metal = mix(0.8, pMetal, photoK);
    } else if (sType < 15.5) {
      // Schiefer
      float row = sp.y / 0.17;
      float tile = sp.x / 0.3 + 0.5 * mod(floor(row), 2.0);
      float k = 1.0 - smoothstep(30.0, 150.0, dist);
      vec3 proc = tint * mix(1.0, (0.8 + 0.3 * fract(row)) * (0.86 + 0.26 * terraHash(floor(vec2(tile, row)))), k) * (0.9 + 0.2 * stainR);
      col = mix(proc, tint * pc * (0.86 + 0.26 * stainR), photoK);
      rough = mix(0.7, pRough, photoK);
    } else if (sType < 16.5) {
      // Solarmodule: Zellen, Rahmen, glatte Scheibe
      vec2 q = sp / vec2(1.04, 1.7), qc = fract(q);
      float frameS = 1.0 - terraBox(qc, vec2(0.02, 0.012), vec2(0.98, 0.988), clamp(fwidth(q) * 1.5, 0.001, 0.5));
      vec2 cq = fract(sp / 0.168);
      float lines = max(step(cq.x, 0.07), step(cq.y, 0.07)) * detail;
      col = mix(vec3(0.012, 0.022, 0.055), vec3(0.09, 0.11, 0.15), lines * 0.6);
      col = mix(col, vec3(0.5, 0.51, 0.53), frameS);
      rough = mix(0.1, 0.45, frameS); metal = mix(0.3, 0.9, frameS);
      bumpW = vec3(0.0);
    } else if (sType < 17.5) {
      // Bauteil (Schornstein, Gesims, Balkonplatte, Pfeiler): Foto der Schicht, sonst die Farbe
      col = mix(tint * (0.9 + 0.16 * stainR), tint * pc * (0.92 + 0.14 * stainR), photoK);
      rough = mix(0.88, pRough, photoK); metal = pMetal * photoK;
    } else if (sType < 18.5) {
      // Geländer: Stäbe vor dunklem Zwischenraum, Handlauf oben (vWall.y = 0 unten … 1 oben)
      float bars = step(fract(sp.x / 0.12), 0.28);
      float top = step(0.9, vWall.y);
      col = mix(tint * 0.3, tint, max(bars, top) * mix(1.0, 0.75, 1.0 - detail));
      col = mix(col, tint * 0.55, (1.0 - detail) * (1.0 - top));
      rough = 0.5; metal = 0.5; bumpW = vec3(0.0);
    } else {
      // Tür: Rahmen, Füllungen, Oberlicht, Griff (vWall.xy = 0…1 über das Türblatt)
      vec2 q = vWall.xy;
      float leaf = terraBox(q, vec2(0.07, 0.0), vec2(0.93, 0.955), vec2(0.004));
      float panel = terraBox(q, vec2(0.2, 0.1), vec2(0.8, 0.43), vec2(0.006)) + terraBox(q, vec2(0.2, 0.5), vec2(0.8, 0.86), vec2(0.006));
      float glassD = terraBox(q, vec2(0.26, 0.56), vec2(0.74, 0.82), vec2(0.006)) * step(0.5, terraHash(vec2(seed, 91.0)));
      col = mix(vec3(0.62, 0.61, 0.58), tint * (0.82 + 0.18 * panel), leaf);
      col = mix(col, vec3(0.02, 0.025, 0.03), glassD);
      col = mix(col, vec3(0.75, 0.72, 0.6), terraBox(q, vec2(0.79, 0.44), vec2(0.86, 0.5), vec2(0.004)));
      rough = mix(0.55, 0.08, glassD); metal = 0.0; bumpW = vec3(0.0);
      glow += vec3(1.0, 0.75, 0.45) * glassD * uNight * 0.35 * step(terraHash(vec2(seed, 13.0)), uLit + 0.2);
#ifdef TERRA_FACADE
      // Türblatt aus der Bibliothek "facade": Füllungen, Beschläge, Maserung; wLay 1 = Tor einer Halle
      float dK = uFacOn * clamp((uTime - uFacT0) / 1.6, 0.0, 1.0) * (1.0 - smoothstep(90.0, 190.0, dist));
      if (dK > 0.004) {
        float dl = uFacDoor[int(min(3.0, floor(terraHash(vec2(seed, 57.0)) * 4.0)))];
        dl = mix(dl, mix(17.0, 16.0, step(0.5, terraHash(vec2(seed, 61.0)))), step(0.5, wLay));
        vec3 duv = vec3(q.x, 1.0 - q.y, dl);
        vec3 dc = texture(tFacC, duv).rgb, dn = texture(tFacN, duv).rgb;
        vec3 leafC = mix(dc, dc / 0.86 * tint, uFacTint[int(dl + 0.5)]);
        float gD = 1.0 - dn.b;
        col = mix(col, mix(leafC, vec3(0.03, 0.036, 0.042) * dc.r, gD), dK);
        rough = mix(rough, mix(0.5, 0.07, gD), dK);
        bumpW = (sU * (dn.r * 2.0 - 1.0) + sV * (dn.g * 2.0 - 1.0)) * 1.6 * dn.b * dK * detail;
        glow = mix(glow, vec3(1.0, 0.75, 0.45) * gD * uNight * 0.35 * step(terraHash(vec2(seed, 13.0)), uLit + 0.2), dK);
      }
#endif
    }
    rough = mix(rough, rough * 0.5, uWet);
  } else if (sType < 30.5) {
    rough = 0.45; metal = 0.6; bumpW = vec3(0.0);
  } else if (sType < 31.5) {
    glow += vec3(1.0, 0.8, 0.52) * uNight * 5.0; col = mix(col, vec3(0.9), 0.5); rough = 0.3; bumpW = vec3(0.0);
  } else if (sType < 32.5) {
    // Ampelgehäuse
    col = vec3(0.012, 0.013, 0.014); rough = 0.5; bumpW = vec3(0.0);
  } else if (sType < 35.5) {
    // Ampellichter: vWall.x = Phasenversatz der Kreuzung, vWall.y = 0 (Längsrichtung) oder 0,5 (Querrichtung)
    float ph = fract(uTime / 44.0 + vWall.x + vWall.y);
    float red = step(0.5, ph), amber = step(0.44, ph) * step(ph, 0.5) + step(0.96, ph), green = step(ph, 0.44);
    float on = sType < 33.5 ? red : sType < 34.5 ? amber : green;
    vec3 lc = sType < 33.5 ? vec3(1.0, 0.05, 0.03) : sType < 34.5 ? vec3(1.0, 0.55, 0.03) : vec3(0.05, 1.0, 0.45);
    col = lc * mix(0.06, 0.5, on); rough = 0.3; bumpW = vec3(0.0);
    glow += lc * on * (1.6 + 2.4 * uNight);
  } else if (sType < 36.5) {
    // Schildfläche (Farbe aus der Geometrie), matt und nachts leicht rückstrahlend
    rough = 0.55; bumpW = vec3(0.0);
    glow += col * uNight * 0.12;
  } else if (sType < 38.5) {
    // Poller, Bank
    rough = sType < 37.5 ? 0.5 : 0.8; metal = sType < 37.5 ? 0.4 : 0.0;
    col *= 0.9 + 0.2 * stain; bumpW = vec3(0.0);
  } else if (sType < 39.5) {
    // Wartehalle: Glas
    col = vec3(0.05, 0.07, 0.08); rough = 0.06; metal = 0.6; bumpW = vec3(0.0);
  } else if (sType < 40.5) {
    // Schiene: blank gefahrener Stahl
    col = vec3(0.34, 0.35, 0.36); rough = mix(0.28, 0.12, uWet); metal = 0.9; bumpW = vec3(0.0);
  } else if (sType < 41.5) {
    // Brücke. Oberseite: wLay 0 Fahrbahn mit Gehwegen · 1 Steg/Platz · 2 Gleisbett (vWall.x quer 0…1, vWall.y Meter längs);
    // wLay 3: Seiten, Unterseite, Pfeiler – Beton (Foto der Schicht, sonst prozedural)
    float grain = terraNoise(vPat.xz * 2.3), blot = terraNoise(vPat.xz * 0.21 + 7.0);
    if (wLay > 2.5) {
      vec3 proc = tint * (0.86 + 0.2 * stain + 0.08 * grain * detail);
      col = mix(proc, tint * pc * (0.9 + 0.16 * stain), photoK);
      rough = mix(0.9, pRough, photoK);
    } else {
      bumpW = vec3(0.0);
      float across = abs(vWall.x - 0.5) * 2.0;
      float aaX = clamp(fwidth(vWall.x) * 2.0, 0.002, 0.2);
      if (wLay < 0.5) {
        float walk = smoothstep(0.78 - aaX, 0.78 + aaX, across);
        vec3 asphalt = vec3(0.052, 0.054, 0.06) * (0.84 + 0.26 * grain * detail + 0.16 * blot);
        vec2 sv = vPat.xz / 0.62;
        float slabs = max(step(fract(sv.x), 0.045), step(fract(sv.y), 0.045)) * detail;
        vec3 sidewalk = vec3(0.26, 0.255, 0.245) * (0.88 + 0.16 * grain + 0.1 * blot) * (1.0 - slabs * 0.25);
        col = mix(asphalt, sidewalk, walk);
        col = mix(col, vec3(0.36, 0.36, 0.35), (1.0 - smoothstep(0.0, aaX * 1.5, abs(across - 0.78))) * 0.7);
        rough = mix(mix(0.82, 0.96, walk), 0.22, uWet * 0.9);
      } else if (wLay < 1.5) {
        vec2 pv = vPat.xz / 0.9;
        float joints = max(step(fract(pv.x + 0.5 * floor(pv.y)), 0.05), step(fract(pv.y), 0.06)) * detail;
        col = vec3(0.33, 0.31, 0.27) * (0.86 + 0.2 * grain + 0.1 * blot) * (1.0 - joints * 0.22);
        rough = mix(0.9, 0.3, uWet * 0.8);
      } else {
        // Schotter mit Schwellen und zwei Schienen
        float tie = step(fract(vWall.y / 0.62), 0.38) * step(across, 0.62);
        col = mix(vec3(0.17, 0.155, 0.14) * (0.7 + 0.6 * terraNoise(vPat.xz * 9.0) * detail + 0.2 * blot), vec3(0.2, 0.19, 0.18), tie * detail);
        float railM = 1.0 - smoothstep(0.012, 0.012 + aaX, abs(across - 0.31));
        col = mix(col, vec3(0.34, 0.35, 0.36), railM);
        rough = mix(0.95, 0.25, railM); metal = railM * 0.9;
      }
    }
  } else if (sType < 42.5) {
    // Fahrleitung, Abspannung
    col = vec3(0.03, 0.03, 0.032); rough = 0.4; metal = 0.7; bumpW = vec3(0.0);
  } else {
    rough = 0.6; bumpW = vec3(0.0);
  }
  // Schnee bleibt auf allem liegen, was nach oben zeigt
  float snowK = uSnow * smoothstep(0.3, 0.75, wN.y) * smoothstep(0.25, 0.6, terraNoise(vPat.xz * 0.35) + uSnow * 0.45);
  col = mix(col, vec3(0.86, 0.89, 0.94), snowK);
  rough = mix(rough, 0.65, snowK); metal *= 1.0 - snowK;
  diffuseColor.rgb = col;
  tRough = rough; tMetal = metal;
  tNormalW = bumpW * (1.0 - snowK);
  totalEmissiveRadiance += glow;
}
`;

const mod = (a, n) => ((a % n) + n) % n;

/**
 * Material für Gebäude und Stadtmöbel einer Kachel. uGrow lässt sie aus dem Boden wachsen.
 * @param {object} [o] { engine, frame, origin, light?, tileSize? } – Renderer und Stufe, Bezugssystem (für den Baustil), Kachelursprung
 */
export function createStructureMaterial(o = {}) {
  const uniforms = { uGrow: { value: 0 }, uTileOff: { value: new THREE.Vector3() }, uStyle: { value: new THREE.Vector4(0.3, 0.5, 0.08, 0.3) } };
  if (o.origin) uniforms.uTileOff.value.set(mod(o.origin.x, PATTERN_PERIOD), 0, mod(o.origin.z, PATTERN_PERIOD));
  const style = o.frame ? styleFor(o.frame.lat0, o.frame.lon0) : null;
  if (style) uniforms.uStyle.value.set(style.shutters, style.surround, style.french ?? 0.08, style.darkFrames ?? 0.3);
  const photo = isPBR();
  if (photo) Object.assign(uniforms, cityTex);
  const facSize = photo && style ? (o.engine?.tier.facade || 0) : 0;
  if (facSize) Object.assign(uniforms, facadeTex, {
    uFacWin: { value: new THREE.Vector4(...style.facade.win) }, uFacDoor: { value: new THREE.Vector4(...style.facade.door) }, uFacCur: { value: style.facade.curtains },
  });
  if (o.light) Object.assign(uniforms, { tLight: { value: o.light }, uLightO: { value: new THREE.Vector3(o.origin.x, o.origin.z, 1 / o.tileSize) } });
  const mat = base({ vertexColors: true });
  patchMaterial(mat, {
    key: key('terra-struct') + (photo ? '-photo' : '') + (facSize ? '-fac' : '') + (o.light ? '-light' : ''), uniforms,
    vertexPars: STRUCT_VERTEX_PARS, vertexBegin: STRUCT_VERTEX_BEGIN,
    fragmentPars: (o.light ? '#define TERRA_LIGHT\nuniform sampler2D tLight;\nuniform vec3 uLightO;\n' : '') + (photo ? `#define TERRA_PHOTO\n#define CITY_LAYERS ${MAX_LAYERS}\n` : '') + (facSize ? `#define TERRA_FACADE\n#define FAC_LAYERS ${FACADE_LAYERS}\n` : '') + STRUCT_FRAGMENT_PARS, fragmentColor: STRUCT_COLOR,
  });
  if (photo) {
    // Scheiben spiegeln den Himmel nur so weit, wie er über der Straße offen liegt (tSkyOcc aus dem Farbteil)
    const inner = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader, renderer) => {
      inner(shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectSpecular *= tSkyOcc * mix(1.0, tSkyVis, 0.5);');
    };
  }
  if (photo && style && o.engine) ensureCityLibrary(o.engine.renderer, style, { size: o.engine.tierId === 'high' ? 1024 : 512, anisotropy: o.engine.anisotropy });
  if (facSize && o.engine) ensureFacadeLibrary(o.engine.renderer, { size: facSize, anisotropy: o.engine.anisotropy });
  mat.userData.uniforms = uniforms;
  return mat;
}
