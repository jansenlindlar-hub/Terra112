// Atmosphäre: gemeinsame Uniforms und GLSL für Dunst, Licht und Rauschen.
// Jedes Welt-Material wird hiermit "gepatcht", damit Boden, Gebäude, Fernsicht
// und Himmel exakt dieselbe Luft teilen – der Horizont verschmilzt nahtlos.

import { AUGE, AUGE_GLSL, AUGE_LICHT } from '../infinity/augen_glsl.js';
import * as THREE from '../../vendor/three.min.js';
import { RAYLEIGH, MIE_E, H_R, H_M } from './atmos/model.js';
import { FAHNE_GLSL, LEID_GLSL, leidU } from './leid.js';

/** 1 × 1 Bildpunkt als Platzhalter, bis (oder falls nie) die echte Tafel da ist. */
const blank = (r, g, b, a) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; };

/** Von allen Materialien geteilte Uniform-Objekte (per Referenz). */
export const atmo = {
  uSunDir: { value: new THREE.Vector3(0.3, 0.8, 0.5).normalize() },   // Richtung zum hellsten Himmelskörper für Dunst-Aufhellung
  uFogColor: { value: new THREE.Color(0.6, 0.7, 0.8) },
  uFogSunColor: { value: new THREE.Color(1.0, 0.9, 0.7) },
  uZenithColor: { value: new THREE.Color(0.2, 0.4, 0.8) },
  uSunColor: { value: new THREE.Color(1, 1, 1) },
  uFogDensity: { value: 0.00004 },
  uFogFalloff: { value: 0.0007 },
  uFogBase: { value: 0 },
  uTime: { value: 0 },
  uNight: { value: 0 },     // 0 = Tag, 1 = Nacht (Fenster- und Straßenlicht)
  uLit: { value: 0.4 },     // Anteil erleuchteter Fenster
  uSunGlint: { value: 1 },  // Stärke der Sonnenreflexe auf Wasser
  uWet: { value: 0 },       // Nässe: Regen macht Asphalt und Pflaster spiegelnd
  uSnow: { value: 0 },      // Schneedecke (aus der echten Schneehöhe am Ort)
  uRain: { value: 0 },      // es regnet gerade (0 … 1): Ringe in den Pfützen
  uWind: { value: 1 },      // Windstärke für Bäume
  uPatch: { value: new THREE.Vector4(0, 0, 0, 0) },        // Auflösen des Kachel-Lands aus großer Höhe: Mitte x/z, innerer und äußerer Radius (außen 0 = aus)
  uCloudField: { value: new THREE.Vector4(0, 0, 0.3, 0) }, // Wolkenschatten: Versatz x/y, Bedeckung, Stärke
  uNearSh: { value: 0 },    // Nahschatten: 1 = die enge Schattenkarte um die Figur gilt (render/engine.js)
  uBounce: { value: new THREE.Color(0.2, 0.18, 0.16) },    // Rückstrahllicht des besonnten Bodens (world/environment.js)
  uCanyon: { value: new THREE.Color(0, 0, 0) },            // Licht, das besonnte Fassaden in die Gasse werfen: wirkt, wo wenig Himmel zu sehen ist
  // Fassung 10 – gerechnete Lufthülle (render/atmos): eine Tafel für Himmel, Dunst, Wasser und Erdkugel.
  tSkyView: { value: blank(0, 0, 0, 255) },
  uSkyP: { value: new THREE.Vector4(6371.4, 0, 1, 1) },    // Radius der Kamera [km], 1 = Tafel gilt (0 = einfache Stufe), Anteil Tag/Dämmerung, Luft über der Kamera (dunkelt den Nachthimmel ab)
  uSkyH: { value: new THREE.Vector2(1.57, 1.57) },         // Zenitwinkel des Horizonts, Rest bis zum Nadir
  uSkyGain: { value: new THREE.Vector3(6, 6, 6) },         // Maßstab der Tafel zum Bild (Belichtung, Farbabgleich)
  uSunAz: { value: new THREE.Vector2(0, -1) },             // Richtung zur Sonne am Boden (x, z)
  uNightH: { value: new THREE.Color(0.01, 0.015, 0.03) },  // Nachthimmel: Horizont, Zenit, Schein zur Sonne hin
  uNightZ: { value: new THREE.Color(0.003, 0.005, 0.012) },
  uNightG: { value: new THREE.Color(0.012, 0.018, 0.035) },
  uSkyGrey: { value: new THREE.Vector4(0.5, 0.52, 0.55, 0) },   // Grau der geschlossenen Wolkendecke, Anteil
  // Wolken mit Volumen (render/clouds.js): Farbe + Durchlässigkeit und Tiefe im Bild, Schatten auf dem Land
  tCloud: { value: blank(0, 0, 0, 255) },
  tCloudD: { value: blank(0, 0, 0, 255) },
  uCloudView: { value: new THREE.Vector4(1, 1, 0, 0) },    // 1/Breite, 1/Höhe des Bilds, 1 = Wolken gelten, 1 = sie können vor dem Land liegen
  tCloudSh: { value: blank(255, 255, 255, 255) },
  uCloudShP: { value: new THREE.Vector4(0, 0, 1e-4, 0) },  // Mitte x/z, 1/Breite, Stärke
  uCloudFloor: { value: 1500 },                            // Höhe, auf der die Schattenkarte liegt [m]
  uDither: { value: new THREE.Vector2(0, 0) },   // Bildnummer, 1 = das Bild hat ein Gedächtnis: Kanten aus Deckkraft-Bildern (Haar, Laub) werden dann weich gewürfelt
  uMirror: { value: 0 },    // 1 = Wasser und nasse Straßen spiegeln im Bild (render/post.js); sonst zeigen sie nur den Himmel
  uDive: { value: new THREE.Vector4(0, 0, 0.02, 0) },      // Tauchen (world/dive.js): ab 1 = das Auge ist unter Wasser (so stark hat es sich an die Dämmerung gewöhnt), Wasserspiegel [m], Trübung [1/m], Stärke der Lichtmuster
  uDiveCol: { value: new THREE.Color(0.02, 0.16, 0.22) },  // Streulicht des Wassers in Augenhöhe
  uDiveA: { value: new THREE.Vector3(0.125, 0.034, 0.026) },   // … was ein Meter Wasser dem Licht nimmt: von oben herab, und auf dem Weg zum Auge
  uDiveB: { value: new THREE.Vector3(0.17, 0.055, 0.045) },
  uDiveSun: { value: new THREE.Vector4(0, 1, 0, 0) },      // Richtung zur Sonne, wie sie unter Wasser steht (gebrochen), Stärke der Lichtstrahlen
  uLinie: { value: new THREE.Vector4(0, 0.3, 0, 0) },      // Wasserlinie vor dem Auge (world/dive.js): Spiegel [m], Abstand der Linse [m], 1 = die Linse steht halb im Wasser
  uSee: { value: new THREE.Vector4(0, 0, 0, 0) },          // Klares Wasser, von oben gesehen (features/genesis/wasser.js): Spiegel [m], 1 = man sieht hindurch (gilt für ein Bild, engine.js), Stärke des Lichtnetzes
  uSeeF: { value: new THREE.Vector3(0.1, 0.4, 0.45) },     // … Farbe des flachen und des tiefen Wassers, und was ein Meter davon schluckt
  uSeeT: { value: new THREE.Vector3(0.01, 0.06, 0.1) },
  uSeeS: { value: new THREE.Vector3(0.62, 0.15, 0.115) },
  uNass: { value: new THREE.Vector4(0, 0.4, 0, 0) },       // Nasser Saum am Meer (render/nass.js): Spiegel [m], Wellenhöhe [m], 1 = es gibt ein Meer (gilt für ein Bild)
  tUfer: { value: blank(0, 0, 0, 255) },                   // Wo ist rund um die Kamera Wasser? (render/wasserlicht.js)
  uUfer: { value: new THREE.Vector4(0, 0, 0, 0) },         // … Mitte x/z, 1/Breite, Spiegel [m]
  uUferK: { value: 0 },                                    // … Stärke des Lichts, das die Wellen zurückwerfen
  uStrom: { value: new THREE.Vector4(0, 0, 1, 0) },        // Strömung unter Wasser (render/stroemung.js): Weg des Zugs x, z [m], Stärke der Dünung, Wasserspiegel [m]
  uStromT: { value: 0 },
  ...leidU,                                                // krankes Riff und Süßwasserfahne (render/leid.js)
  uMist: { value: new THREE.Vector4(0, 0, 0.1, 0) },       // Bodennebel (features/genesis/luft.js): Dichte an der Sohle [1/m] (0 = aus, so auf der Erde), Höhe der Sohle [m], 1/Höhe der Schicht, Zug
  uAmbSat: { value: 0.36 }, // Sättigung des Streulichts: Der Himmel bleibt blau, das Licht im Schatten wird es nicht
};

// Sonnenlicht mit zwei Schattenkarten: Das erste Richtungslicht ist die Sonne (weite Karte), das zweite leuchtet
// nicht und stellt nur die enge Karte um die Figur. Innerhalb der engen Karte gilt der dunklere der beiden Werte;
// zum Rand hin blendet sie aus. Gebaut aus dem Baustein von three.js, damit alles Übrige gleich bleibt.
const LIGHTS_NEAR = (() => {
  const chunk = THREE.ShaderChunk.lights_fragment_begin;
  const a = chunk.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )');
  const b = a < 0 ? -1 : chunk.indexOf('#pragma unroll_loop_end', a);
  const stmt = /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\( directionalShadowMap\[ i \][^;]*?) : 1\.0;/;
  if (a < 0 || b < 0 || !stmt.test(chunk.slice(a, b))) return null;   // andere three-Fassung: ohne Nahschatten weiter
  let part = chunk.slice(a, b).replace(stmt, (m, call) => `
		#if ( NUM_DIR_LIGHT_SHADOWS > 1 ) && ( UNROLLED_LOOP_INDEX == 0 )
		{
			float tFar = ${call};
			vec3 tSc = vDirectionalShadowCoord[ 1 ].xyz / vDirectionalShadowCoord[ 1 ].w;
			float tK = ( 1.0 - smoothstep( 0.8, 0.98, max( abs( tSc.x - 0.5 ), abs( tSc.y - 0.5 ) ) * 2.0 ) ) * uNearSh;
			float tNear = 1.0;
			if ( tK > 0.002 ) tNear = getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowIntensity, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] );
			directLight.color *= ( directLight.visible && receiveShadow ) ? min( tFar, mix( 1.0, tNear, tK ) ) : 1.0;
		}
		#elif ( NUM_DIR_LIGHT_SHADOWS > 1 ) && ( UNROLLED_LOOP_INDEX == 1 )
		#else
		${m}
		#endif`);
  // das zweite Licht hat Stärke 0 – seine Beleuchtungsrechnung entfällt ganz
  part = part.replace(/(RE_Direct\( directLight,[^;]*;)/, '#if !( ( NUM_DIR_LIGHT_SHADOWS > 1 ) && ( UNROLLED_LOOP_INDEX == 1 ) )\n\t\t$1\n\t\t#endif');
  return chunk.slice(0, a) + part + chunk.slice(b);
})();
/** true, wenn der Nahschatten in die Lichtschleife eingebaut werden konnte. */
export const NEAR_SHADOW_OK = !!LIGHTS_NEAR;


export const ATMO_GLSL = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uFogColor;
uniform vec3 uFogSunColor;
uniform vec3 uZenithColor;
uniform vec3 uSunColor;
uniform float uFogDensity;
uniform float uFogFalloff;
uniform float uFogBase;
uniform float uTime;
uniform float uNight;
uniform float uLit;
uniform float uSunGlint;
uniform float uWet;
uniform float uSnow;
uniform float uRain;
uniform vec4 uCloudField;
uniform vec4 uPatch;
uniform float uNearSh;
uniform vec3 uBounce;
uniform vec3 uCanyon;
uniform float uAmbSat;
uniform sampler2D tSkyView;
uniform vec4 uSkyP;
uniform vec2 uSkyH;
uniform vec3 uSkyGain;
uniform vec2 uSunAz;
uniform vec3 uNightH;
uniform vec3 uNightZ;
uniform vec3 uNightG;
uniform vec4 uSkyGrey;
uniform sampler2D tCloud;
uniform sampler2D tCloudD;
uniform vec4 uCloudView;
uniform sampler2D tCloudSh;
uniform vec4 uCloudShP;
uniform float uCloudFloor;
uniform float uMirror;
uniform vec2 uDither;
uniform vec4 uDive;
uniform vec3 uDiveCol, uDiveA, uDiveB;
uniform vec4 uDiveSun;
uniform vec4 uLinie;
uniform vec4 uMist;
${LEID_GLSL}
float tSkyVis = 1.0;  // offener Himmel über diesem Punkt 0…1 (aus der Lichtkarte): dämpft das Streulicht zwischen Häusern
float tMirror = 0.0;  // Spiegelkraft dieses Punkts 0…1 (Wasser, Pfützen) – steht danach im Alphakanal
float tClear = 1.0;   // wie viel von diesem Punkt durch Luft, Dunst und Wolken noch zu sehen ist
float tEdge = 0.0;   // Rand der Fernsicht: 1 = das Gelände löst sich ganz im Himmel auf (setzt materials/far.js)
float terraHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float terraNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(terraHash(i), terraHash(i + vec2(1.0, 0.0)), u.x),
             mix(terraHash(i + vec2(0.0, 1.0)), terraHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
// Himmel aus der Tafel (atmos/sky-lut.js): dicht am Horizont fein aufgelöst, zur Sonne hin ebenso.
vec3 terraSkyLut(vec3 v) {
  float za = acos(clamp(v.y, -1.0, 1.0)), y;
  if (za <= uSkyH.x) y = 0.5 - 0.5 * sqrt(max(1.0 - za / uSkyH.x, 0.0));
  else y = 0.5 + 0.5 * sqrt(clamp((za - uSkyH.x) / uSkyH.y, 0.0, 1.0));
  float c = dot(v.xz, uSunAz) / max(length(v.xz), 1e-4);
  vec2 uv = vec2(sqrt(clamp(0.5 - 0.5 * c, 0.0, 1.0)), y);
  return texture2D(tSkyView, (uv * vec2(191.0, 107.0) + 0.5) / vec2(192.0, 108.0)).rgb * uSkyGain;
}
vec3 terraNightSky(vec3 v) {
  float s = max(dot(v.xz, uSunDir.xz) / max(length(v.xz), 1e-4), 0.0);
  vec3 h = mix(uNightH, uNightG, pow(s, 6.0) * 0.85);
  return mix(h, uNightZ, pow(clamp(v.y, 0.0, 1.0), 0.45)) * mix(uSkyP.w, pow(uSkyP.w, 0.4), exp(-max(v.y, 0.0) * 16.0));
}
// Der klare Himmel ohne Sonne, Mond, Sterne und Wolken – für jede Richtung, auch unter den Horizont (dann: Luft bis zum Boden).
vec3 terraSkyKlar(vec3 v) {
  vec3 c = uSkyP.z < 0.999 ? terraNightSky(v) : vec3(0.0);
  return uSkyP.z > 0.001 ? mix(c, terraSkyLut(v), uSkyP.z) : c;
}
// … mit dem Grau der geschlossenen Wolkendecke
vec3 terraSkyColor(vec3 v) { return mix(terraSkyKlar(v), uSkyGrey.rgb * (1.0 - 0.25 * clamp(v.y, 0.0, 1.0)), uSkyGrey.w); }
// Farbe des Dunstes in Blickrichtung v: zur Sonne hin wärmer und heller.
vec3 terraFogColor(vec3 v) {
  if (uSkyP.y > 0.5) return terraSkyColor(normalize(vec3(v.x, max(v.y, 0.012), v.z)));
  float s = max(dot(v, uSunDir), 0.0);
  return mix(uFogColor, uFogSunColor, pow(s, 6.0) * 0.85);
}
// Luft auf einem Weg von km Kilometern ab der Höhe h0 [km]: x = Gase, y = Dunst, als Länge in Bodenluft.
vec2 terraAir(float h0, float vy, float km) {
  vec2 k = vy / vec2(${H_R.toFixed(2)}, ${H_M.toFixed(2)}), x = clamp(k * km, -40.0, 40.0);
  vec2 span = mix(km * (1.0 - 0.5 * x), (1.0 - exp(-x)) / (k + 1e-9 * step(abs(k), vec2(1e-9))), step(vec2(1e-4), abs(x)));
  return exp(-h0 / vec2(${H_R.toFixed(2)}, ${H_M.toFixed(2)})) * span;
}
const vec3 TERRA_BR = vec3(${RAYLEIGH.map((x) => x.toExponential(4)).join(', ')});
const float TERRA_BM = ${MIE_E.toExponential(4)};
// Was die Luft auf dem Weg zu einem Punkt schluckt und dazugibt. S ist der Himmel in dieser Richtung; vom ganzen
// Sehstrahl bekommt der Punkt den Anteil, der vor ihm liegt. Das Grau der Wolken gehört nicht in diesen Anteil: Es liegt über dem Land, nicht davor. In
// der Luft davor kommt davon nur an, was sie auf diesem Weg wirklich streut.
vec3 terraAerial(vec3 col, vec3 v, float dist) {
  float h0 = max(cameraPosition.y * 0.001, 0.0), km = dist * 0.001;
  vec2 a = terraAir(h0, v.y, km);
  vec3 T = exp(-(TERRA_BR * a.x + TERRA_BM * a.y));
  float full = v.y < -1e-4 ? min(h0 / -v.y, 420.0) : 420.0;
  vec2 b = terraAir(h0, v.y, max(full, km));
  vec3 F = 1.0 - exp(-(TERRA_BR * b.x + TERRA_BM * b.y));
  tClear *= T.g;
  return col * T + mix(terraSkyKlar(v) * clamp((1.0 - T) / max(F, vec3(1e-3)), 0.0, 1.0), uSkyGrey.rgb * (1.0 - T), uSkyGrey.w);
}
// Wolken, die zwischen Auge und Punkt liegen. Gerechnet sind sie für den ganzen Sehstrahl; getroffen wird er bei dist –
// davon gilt der Teil, der davor liegt (vorn, hinten: Tiefe der Wolke auf diesem Strahl).
vec3 terraCloudVeil(vec3 col, float dist) {
  if (uCloudView.w < 0.5) return col;
  vec2 uv = gl_FragCoord.xy * uCloudView.xy;
  vec4 c = texture2D(tCloud, uv);
  if (c.a > 0.998) return col;
  vec2 z = texture2D(tCloudD, uv).xy;
  float f = clamp((dist * 0.001 - z.x) / max(z.y - z.x, 0.02), 0.0, 1.0);
  if (f <= 0.0) return col;
  float t = pow(max(c.a, 1e-4), f);
  tClear *= t;
  return col * t + c.rgb * ((1.0 - t) / max(1.0 - c.a, 1e-3));
}
// Unter Wasser. Licht verliert auf dem Weg zuerst sein Rot, dann das Grün – von der Oberfläche bis zum Ding und noch einmal
// vom Ding bis zum Auge. Dazu streut das Wasser selbst: hell nach oben, dunkel nach unten, in Bahnen, wo die Wellen das
// Sonnenlicht bündeln. Dieselbe Bündelung zeichnet das wandernde Lichtnetz auf den Grund.
float terraNet(vec2 p, float t) {
  float a = terraNoise(p + vec2(t * 0.21, -t * 0.13)), b = terraNoise(mat2(0.6, -0.8, 0.8, 0.6) * p * 1.37 - vec2(t * 0.17, t * 0.19) + 5.3);
  float n = 1.0 - abs(a + b - 1.0) * 2.1; n = max(n, 0.0); return n * n * n * n;
}
// Licht, das die Wellen zurückwerfen (render/wasserlicht.js): Die Sonne steht auch im Wasser und beleuchtet von dort, was knapp darüber liegt. p: Punkt, n: Normale → Anteil des Sonnenlichts
uniform sampler2D tUfer; uniform vec4 uUfer; uniform float uUferK;
float terraWasserlicht(vec3 p, vec3 n) {
  float h = p.y - uUfer.w; if (uUferK < 0.002 || h < 0.03 || h > 10.0) return 0.0;
  vec3 s = normalize(vec3(uSunDir.x, -max(uSunDir.y, 0.12), uSunDir.z)); float f = dot(n, s); if (f < 0.01) return 0.0;
  vec2 q = p.xz + s.xz / -s.y * h, u = (q - uUfer.xy) * uUfer.z; if (max(abs(u.x), abs(u.y)) > 0.48) return 0.0;
  float da = texture2D(tUfer, u + 0.5).r; if (da < 0.02) return 0.0;
  float fr = 0.035 + 0.965 * pow(1.0 - clamp(uSunDir.y, 0.0, 1.0), 5.0), l = length(p - cameraPosition), k = exp(-h * 0.13) * (1.0 - smoothstep(26.0, 90.0, l));   // steil wirft die Fläche wenig zurück, flach viel; weiter oben und weiter weg laufen die Maschen ineinander
  float netz = k > 0.02 ? mix(1.0, terraNet(q * 0.5 + p.y * vec2(0.13, -0.09), uTime * 1.45) * 4.4, k) : 1.0;
  return uUferK * f * da * fr * netz * exp(-h * 0.11);
}
// Eigenes Licht kommt nicht von oben: Hebt für alles, was t Meter tief selbst leuchtet, auf, was terraWater ihm als Sonnenlicht abzieht
vec3 terraEigen(float t) { return uDive.x > 0.5 ? exp(min(t, 40.0) * uDiveA) : vec3(1.0); }
// Das Lichtnetz, das die Wellen auf den Grund zeichnen: ein Faktor auf das Sonnenlicht. Es folgt der gebrochenen Sonne und verschwimmt in der Tiefe. o: Normale nach
// oben – auf flachen, beschienenen Flächen steht es scharf, an Wänden und unter Überhängen bleibt nur ein Schimmer
float terraNetz(vec3 wpos, float o) {
  float deep = uDive.y - wpos.y; if (uDive.w < 0.01 || deep > 45.0) return 1.0; vec2 cp = wpos.xz + uDiveSun.xz / max(uDiveSun.y, 0.3) * deep;
  return max(0.0, 1.0 + uDive.w * exp(-deep * 0.05) * smoothstep(0.0, 1.2, deep) * mix(0.15, 1.0, smoothstep(0.1, 0.65, o)) * (4.4 * terraNet(cp * 0.42, uTime) - 0.6));
}
${FAHNE_GLSL}vec3 terraWater(vec3 col, vec3 wpos) {
  vec3 d = wpos - cameraPosition; float dist = length(d); vec3 v = d / max(dist, 0.001);
  float deep = max(uDive.y - wpos.y, 0.0);
  col *= exp(-deep * uDiveA);
  vec3 t = exp(-dist * (uDiveB + uDive.z));
  float up = clamp(0.5 + 0.5 * v.y, 0.0, 1.0);
  vec3 sc = uDiveCol * (mix(0.30, 1.75, up * up) + 1.5 * pow(max(dot(v, uDiveSun.xyz), 0.0), 7.0) * uDive.w);
  if (uDiveSun.w > 0.01 && dist > 2.0) {
    // Lichtbahnen: das Netz der Oberfläche, entlang der Sonne in die Tiefe gezogen
    float L = min(dist, 44.0), j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uDither.x * 0.61803399), sh = 0.0;
    for (int i = 0; i < 4; i++) {
      vec3 q = cameraPosition + v * (L * (float(i) + j) * 0.25); float qd = uDive.y - q.y; vec2 sp = q.xz + uDiveSun.xz / max(uDiveSun.y, 0.3) * qd;
      sh += smoothstep(0.30, 0.62, terraNoise(sp * 0.16 + uTime * vec2(0.05, 0.03)) * 0.6 + terraNoise(sp * 0.41 - uTime * vec2(0.07, 0.05)) * 0.4 - 0.12) * exp(-max(qd, 0.0) * 0.045);
    }
    sc *= 1.0 + uDiveSun.w * (sh * 0.25 - 0.22) * 2.4 * smoothstep(2.0, 7.0, dist);          // weich ein, sonst stünde dicht unter der Oberfläche ein Bogen darin
  }
  tClear = 0.0;
  col = col * t + sc * (1.0 - t); if (uLeidN > 0.5) col = terraFahneUnten(col, cameraPosition, v, dist);
  return col * uDive.x;                 // das Auge gewöhnt sich an die Dämmerung (world/dive.js)
}
// Liegt dieser Bildpunkt unter Wasser? Meist gilt das für das ganze Bild. Durchstößt die Kamera den Spiegel, entscheidet jeder Punkt für sich:
// ob dort, wo sein Sehstrahl die Linse trifft, schon Wasser steht. gLinie ist der Abstand dazu [m], unter Wasser negativ.
float gLinie = 1.0;
bool terraUnten(vec3 wpos) {
  if (uLinie.z < 0.5) return uDive.x > 0.5;
  vec3 d = wpos - cameraPosition, l = cameraPosition + d * (uLinie.y / max(-dot(d, vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])), 1e-3));
  gLinie = l.y - uLinie.x - 0.012 * sin(dot(l.xz, vec2(11.0, 7.0)) + uTime * 3.1) - 0.007 * sin(dot(l.xz, vec2(-19.0, 23.0)) - uTime * 4.7);
  return gLinie < 0.0;
}
// Am Rand der Linse zieht sich das Wasser hoch: ein heller Saum, darüber ein schmaler Schatten
vec3 terraSaum(vec3 col) { return uLinie.z < 0.5 ? col : gLinie < 0.0 ? col + (uDiveCol * 2.6 + 0.02) * smoothstep(-0.016, -0.002, gLinie) : col * mix(0.55, 1.0, smoothstep(0.0, 0.010, gLinie)); }
// Luftperspektive: exponentiell nach oben dünner werdender Dunst, analytisch integriert.
vec3 terraAtmosphere(vec3 col, vec3 wpos) {
  if (terraUnten(wpos)) {
    if (uLinie.z > 0.5 && wpos.y > uLinie.x - 0.004) {          // was über dem Spiegel liegt, sieht man von hier nur durch die Oberfläche (world/dive.js): Himmel
#ifdef TERRA_SCHNITT
      discard;
#else
      tClear = 0.0; return terraSaum(uSkyP.y > 0.5 ? terraSkyColor(normalize(wpos - cameraPosition)) : uFogColor);
#endif
    }
    return terraSaum(terraWater(col, wpos));
  }
  // Wolkenschatten: aus der Schattenkarte der Wolken mit Volumen; sonst dasselbe Feld wie die gemalten Wolken am Himmel.
  if (uCloudShP.w > 0.002) {
    vec2 su = (wpos.xz - uCloudShP.xy + uSunDir.xz / max(uSunDir.y, 0.12) * (uCloudFloor - wpos.y)) * uCloudShP.z;
    float inside = 1.0 - smoothstep(0.42, 0.5, max(abs(su.x), abs(su.y)));
    col *= 1.0 - uCloudShP.w * (1.0 - texture2D(tCloudSh, su + 0.5).r) * inside;
  } else if (uCloudField.w > 0.002) {
    vec2 cp = (wpos.xz - uSunDir.xz / max(uSunDir.y, 0.25) * 1500.0) * 0.000567 + uCloudField.xy;
    float cn = (terraNoise(cp) * 0.5 + terraNoise(mat2(0.8, -0.6, 0.6, 0.8) * cp * 2.03 + 11.7) * 0.25) / 0.75;
    float thr = mix(0.74, 0.27, uCloudField.z);
    col *= 1.0 - uCloudField.w * smoothstep(thr - 0.04, thr + 0.24, cn);
  }
  vec3 d = wpos - cameraPosition;
  float dist = length(d);
  // Aus großer Höhe löst sich das Kachel-Land zum Rand hin auf – darunter liegt die Erdkugel (world/planet-below.js).
  // Was nah an der Kamera ist (die Figur), bleibt.
#ifdef TERRA_SCHNITT
  if (uPatch.w > 0.0 && dist > 400.0 && terraHash(floor(gl_FragCoord.xy)) < smoothstep(uPatch.z, uPatch.w, length(wpos.xz - uPatch.xy))) discard;
#endif
  vec3 v = d / max(dist, 0.001);
  if (uSkyP.y > 0.5) col = terraAerial(col, v, dist);
  float h0 = clamp((cameraPosition.y - uFogBase) * uFogFalloff, -3.0, 30.0);
  float k = v.y * uFogFalloff;
  float span = abs(k) > 1e-6 ? (1.0 - exp(-clamp(dist * k, -30.0, 30.0))) / k : dist;
  float od = uFogDensity * exp(-h0) * span;
  col = mix(col, terraFogColor(v), clamp(1.0 - exp(-od), 0.0, 1.0));
  tClear *= exp(-max(od, 0.0)) * (1.0 - tEdge);
  // Bodennebel: eine dünne Schicht über der Sohle der Täler, in Schwaden; gegen die Sonne leuchtet er
  if (uMist.x > 0.0) {
    float mk = v.y * uMist.z, ms = abs(mk) > 1e-6 ? (1.0 - exp(-clamp(dist * mk, -30.0, 30.0))) / mk : dist, mh = clamp((cameraPosition.y - uMist.y) * uMist.z, -1.2, 30.0);
    float mn = terraNoise(wpos.xz * 0.0085 + uMist.w * vec2(0.8, 0.6)) * 0.65 + terraNoise(wpos.xz * 0.027 - uMist.w) * 0.35, mo = uMist.x * exp(-mh) * ms * smoothstep(0.22, 0.78, mn) * dist / (dist + 130.0);
    float mt = clamp(1.0 - exp(-mo), 0.0, 0.93); col = mix(col, terraFogColor(v) * (1.0 + 0.35 * pow(max(dot(v, uSunDir), 0.0), 4.0)), mt); tClear *= 1.0 - mt;
  }
  if (tEdge > 0.0) col = mix(col, terraFogColor(v), tEdge);
  return terraSaum(terraCloudVeil(col, dist));
}
`;

const VARYING = 'varying vec3 vTerraWPos;\nvarying vec3 vTerraN;\n';

// Klares Wasser von oben: Was unter dem Spiegel liegt, bekommt hier die Farbe, in der man es durch das Wasser sieht. Die Oberfläche selbst zeichnet
// danach nur noch Glanz und Schaum darüber (features/genesis/wasser.js); weiter weg rechnet sie mit derselben Funktion den gemalten Grund.
export const SEE_GLSL = /* glsl */ `
uniform vec4 uSee; uniform vec3 uSeeF, uSeeT, uSeeS;
// Grund der Farbe g unter t Metern Wasser, Blickrichtung v. Hinab und wieder herauf schluckt das Wasser zuerst Rot, dann Grün, und wirft selbst Licht
// zurück; je flacher der Blick, desto mehr Himmel spiegelt sich davor. T: so viel bleibt vom Grund
vec3 terraTiefe(vec3 g, float t, vec3 v, out vec3 T) {
  float c = clamp(-v.y, 0.0, 1.0); T = exp(-0.5 * t * (1.0 + inversesqrt(1.0 - 0.5625 * (1.0 - c * c))) * uSeeS);
  float s = 1.0 - 0.8 * pow(1.0 - c, 5.0); vec3 r = (g * T + mix(uSeeF, uSeeT, 1.0 - exp(-t * 0.11)) * (1.0 - T)) * s; T *= s; return r;
}
// Das Lichtnetz der Wellen auf dem Grund. Wo ein Bildpunkt größer wird als seine Maschen – das hängt an Entfernung und Blickwinkel –, bleibt davon das Mittel (0.227): Endete es dort
// einfach, läge rings um die Kamera ein heller Kreis im flachen Wasser
float terraLichtnetz(vec2 p, float t, float l) {
  if (t > 9.0) return 1.0; float k = 1.0 - smoothstep(90.0, 460.0, l * l / max(cameraPosition.y - uSee.x, 1.0));
  return 1.0 + uSee.z * mix(0.227, k > 0.003 ? terraNet(p * 0.55, uTime * 1.6) : 0.0, k) * smoothstep(0.05, 0.6, t) * (1.0 - smoothstep(4.0, 9.0, t));
}
float tNetz = 1.0;    // Lichtnetz der Wellen auf diesem Punkt: Faktor auf das Sonnenlicht
float tSee = 0.0;     // so sehr wirkt dieser Punkt nur noch wie Wasser: Dann liegt er auch im Licht wie eine ruhige Fläche
`;
const SEE = /* glsl */ `
if (terraUnten(vTerraWPos)) { tNetz = terraNetz(vTerraWPos, normalize(vTerraN).y); totalEmissiveRadiance *= terraEigen(max(uDive.y - vTerraWPos.y, 0.0)); }
else if (uSee.y > 0.5 && vTerraWPos.y < uSee.x) {
  vec3 tV = vTerraWPos - cameraPosition, tT; float tL = length(tV), tD = uSee.x - vTerraWPos.y;
  tV /= max(tL, 0.01); tNetz = terraLichtnetz(vTerraWPos.xz, tD, tL); diffuseColor.rgb = terraTiefe(diffuseColor.rgb, tD, tV, tT); if (uLeidN > 0.5) diffuseColor.rgb = terraFahneOben(diffuseColor.rgb, vTerraWPos.xz, tD, tV); tNetz = mix(1.0, tNetz, tT.g * mix(0.15, 1.0, smoothstep(0.1, 0.65, normalize(vTerraN).y))); totalEmissiveRadiance *= tT; tSee = 1.0 - tT.g;
}
`;
// Dunst liegt nur über dem Wasser: Der Weg durch die Luft endet dort, wo der Blick eintaucht
const LUFT = 'gl_FragColor.rgb = terraAtmosphere(gl_FragColor.rgb, tSee > 0.0 ? mix(cameraPosition, vTerraWPos, (cameraPosition.y - uSee.x) / max(cameraPosition.y - vTerraWPos.y, 0.001)) : vTerraWPos);\n';
// Nur Glanz und Schaum: Dunst und Nebel stecken schon in dem, was darunter liegt
const FILM = '{ vec3 tF = gl_FragColor.rgb; terraAtmosphere(vec3(0.0), vTerraWPos); gl_FragColor.rgb = tF * tClear; }\n';

/** Welche Fassung neue Schattierer bekommen: an, wenn Bildpunkte verworfen werden dürfen. Gestellt von render/schnitt.js */
export const SCHNITT = { an: false };

/**
 * Hängt Dunst und TERRA-Shadercode an ein eingebautes three.js-Material an
 * (MeshStandardMaterial für PBR, MeshLambertMaterial als sparsame Variante).
 * extra: { uniforms, vertexPars, vertexMain, fragmentPars, fragmentColor, film }
 *   fragmentColor ersetzt/ergänzt den Farbteil vor der Beleuchtung.
 *   film: Dieser Stoff liegt durchsichtig über dem, was schon gezeichnet ist (die nahe Wasseroberfläche).
 *   wasserlicht: false lässt das von den Wellen zurückgeworfene Licht weg. Der Boden braucht seine Texturplätze selbst: Ein iPhone erlaubt 16 je Stoff
 */
export function patchMaterial(material, extra = {}) {
  // Zwei Fassungen, mit und ohne discard (render/schnitt.js). Was ohnehin Löcher hat oder durchsichtig ist, braucht nur die eine
  const immer = !!extra.film || /\bdiscard\b/.test(`${extra.fragmentPars}${extra.fragmentMap}${extra.fragmentNormal}${extra.fragmentColor}${extra.fragmentFinal}`);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, atmo, extra.film ? {} : AUGE, extra.uniforms || {});
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + VARYING + (extra.vertexPars || ''))
      .replace('#include <begin_vertex>', extra.vertexBegin || '#include <begin_vertex>')
      .replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef USE_INSTANCING\nvTerraWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#else\nvTerraWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#endif\nvTerraN = mat3(modelMatrix) * objectNormal;\n' + (extra.vertexMain || ''));
    // tRough/tMetal/tNormalW: von den TERRA-Shaderteilen gesetzt, unten ins PBR-Modell eingespeist
    let fs = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + VARYING + ATMO_GLSL + SEE_GLSL + (extra.film ? '' : AUGE_GLSL) + 'float tRough = -1.0;\nfloat tMetal = 0.0;\nvec3 tNormalW = vec3(0.0);\n' + (extra.fragmentPars || ''))
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif (tRough >= 0.0) { roughnessFactor = tRough; metalnessFactor = tMetal; }')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (dot(tNormalW, tNormalW) > 0.0) normal = normalize(normal + (viewMatrix * vec4(tNormalW, 0.0)).xyz);\nif (tSee > 0.0) normal = normalize(mix(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, tSee));')
      .replace('#include <tonemapping_fragment>', (extra.fragmentFinal || '') + (extra.film ? FILM : LUFT) + 'if (tMirror > 0.0) gl_FragColor.a *= 1.0 - tMirror * uMirror * tClear;\n#include <tonemapping_fragment>');
    // Haar und Laub: Statt einer harten Schwelle würfelt jeder Bildpunkt sie in jedem Bild neu – das Gedächtnis des Bildes
    // (render/post.js) mittelt daraus eine weiche Kante. Ohne Gedächtnis bleibt es bei der Schwelle.
    fs = fs.replace('#include <alphatest_fragment>', '#ifdef USE_ALPHATEST\nif (uDither.y > 0.5) { if (diffuseColor.a < alphaTest + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uDither.x * 0.61803399) - 0.5) * 0.55) discard; diffuseColor.a = 1.0; }\nelse {\n#include <alphatest_fragment>\n}\n#endif');
    if (LIGHTS_NEAR) fs = fs.replace('#include <lights_fragment_begin>', LIGHTS_NEAR);
    if (!extra.film) fs = fs.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= tNetz; reflectedLight.directSpecular *= tNetz;' + AUGE_LICHT + (extra.wasserlicht === false ? '' : '\n#if NUM_DIR_LIGHTS > 0\nif (uUferK > 0.002 && uDive.x < 0.5 && tSee <= 0.0) { float wl = terraWasserlicht(vTerraWPos, inverseTransformDirection(normal, viewMatrix)); if (wl > 0.0) reflectedLight.directDiffuse += directionalLights[0].color * wl * BRDF_Lambert(diffuseColor.rgb); }\n#endif'));
    // Streulicht: Spiegelungen zeigen den Himmel so blau, wie er ist; das diffuse Licht im Schatten kommt in einer
    // Straße aber zum großen Teil von Wänden und Boden – entsättigt, sonst werden Schatten unnatürlich blau.
    fs = fs.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#if defined( RE_IndirectDiffuse )\n{ const vec3 tL = vec3(0.2126, 0.7152, 0.0722); irradiance = mix(vec3(dot(irradiance, tL)), irradiance, uAmbSat) * tSkyVis + (uBounce * 0.55 + uCanyon) * (1.0 - tSkyVis);\n' +
      // unter Wasser kommt das Licht von allen Seiten: Das Wasser selbst leuchtet (die Dämpfung von terraWater ist hier schon herausgerechnet)
      '  if (uDive.x > 0.5 && vTerraWPos.y < uDive.y) irradiance += uDiveCol * 2.7 * exp(clamp(uDive.y - vTerraWPos.y, 0.0, 30.0) * uDiveA); }\n#endif');
    if (extra.fragmentMap) fs = fs.replace('#include <map_fragment>', extra.fragmentMap);
    if (extra.fragmentNormal) fs = fs.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n' + extra.fragmentNormal);
    fs = fs.replace('#include <color_fragment>', '#include <color_fragment>\n' + (extra.fragmentColor || '') + (extra.film ? '' : SEE));
    shader.fragmentShader = (`${shader.customProgramCacheKey}`.endsWith('|schnitt') ? '#define TERRA_SCHNITT\n' : '') + fs;
  };
  // Gleiches Patch-Programm → gleiches kompiliertes Shader-Programm für alle Kacheln.
  material.customProgramCacheKey = function () { const m = this?.isMaterial ? this : material; return (extra.key || 'terra-atmo') + (SCHNITT.an || immer || m.schnitt || m.transparent || m.alphaTest > 0 ? '|schnitt' : ''); };
  return material;
}
