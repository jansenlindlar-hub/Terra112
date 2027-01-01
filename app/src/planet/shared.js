// Gemeinsames für alle Himmelskörper: die Kugel mit Längen- und Breitengraden, die Formeln der
// Lufthülle (als GLSL-Baustein) und das Laden der Aufnahmen aus dem Bibliotheksbereich "space".
//
// Körperfestes System überall gleich (wie dirFromLatLon in render/globe.js):
//   y = Nordpol, z = Länge 0° am Äquator, x = 90° Ost.  Bilder: Plattkarte, links 180° West,
//   oben Nord (u = Länge/360 + 0,5; v = 0,5 − Breite/180), geladen ohne Spiegelung (flipY = false).

import * as THREE from '../../vendor/three.min.js';
import { loadArea, loadTexture, getItem } from '../library/library.js';
import { packung } from '../library/gepackt.js';

/** Einheitskugel als Gradnetz; die Bildkoordinaten hängen an den Ecken (keine Naht, kein atan im Shader). */
export function latLonSphere(lonSeg = 128, latSeg = 64, radius = 1) {
  const n = (lonSeg + 1) * (latSeg + 1);
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = new (n > 65535 ? Uint32Array : Uint16Array)(lonSeg * latSeg * 6);
  let k = 0;
  for (let iy = 0; iy <= latSeg; iy++) {
    const lat = Math.PI / 2 - (iy / latSeg) * Math.PI, c = Math.cos(lat), s = Math.sin(lat);
    for (let ix = 0; ix <= lonSeg; ix++, k++) {
      const lon = -Math.PI + (ix / lonSeg) * 2 * Math.PI;
      pos[k * 3] = c * Math.sin(lon) * radius; pos[k * 3 + 1] = s * radius; pos[k * 3 + 2] = c * Math.cos(lon) * radius;
      uv[k * 2] = ix / lonSeg; uv[k * 2 + 1] = iy / latSeg;
    }
  }
  k = 0;
  for (let iy = 0; iy < latSeg; iy++) for (let ix = 0; ix < lonSeg; ix++) {
    const a = iy * (lonSeg + 1) + ix, b = a + lonSeg + 1;
    idx[k++] = a; idx[k++] = b; idx[k++] = b + 1; idx[k++] = a; idx[k++] = b + 1; idx[k++] = a + 1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), radius);
  return g;
}

/** Ecken-Shader aller Körper: reicht Ort (körperfest) und Bildkoordinate weiter. */
export const BODY_VERT = /* glsl */ `
varying vec3 vP; varying vec2 vUv;
void main() { vP = position; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/**
 * Lufthülle in Formeln, die man nachschlagen kann – einmalige Streuung, grob, aber mit den richtigen
 * Farben: Blau streut stärker als Rot (Rayleigh), ein flacher Lichtweg ist bis zu 40-mal so lang wie
 * ein senkrechter (Luftmasse). Daraus folgen von selbst: blauer Dunst über dem Tag, heller Rand,
 * roter Saum an der Tag-Nacht-Grenze.
 *   uBeta   senkrechte optische Tiefe für Rot, Grün, Blau (Erde: 0.046, 0.108, 0.265)
 */
export const ATMO_GLSL = /* glsl */ `
// Luftmasse: wie viel Luft ein Strahl mit Kosinus mu zum Zenit durchquert (Näherung, am Horizont rund 40)
float airmass(float mu) { mu = max(mu, 0.0); return 1.0 / (mu + 0.025 * exp(-11.0 * mu)); }
float phaseRayleigh(float c) { return 0.75 * (1.0 + c * c); }
// Vorwärtsstreuung an Dunst und Tröpfchen (Henyey-Greenstein, g = 0.76): der helle Bogen bei Sonnenauf- und -untergang
float phaseMie(float c) { return 0.4224 / pow(1.5776 - 1.52 * c, 1.5); }
`;

// ─────────────────────────────────────────────────────── Bibliothek ──

/** Welche Fassung zu welcher Qualitätsstufe gehört. 'low' lädt nichts (prozedurale Darstellung). */
export function spaceTier(engine) { return engine.tierId === 'high' ? 'high' : engine.tierId === 'medium' ? 'medium' : 'low'; }

const pending = new Map();
/**
 * Aufnahme aus dem Bereich "space". slots: Namen in der Reihenfolge der Vorliebe (z. B. ['color4k', 'color2k']).
 * @returns {Promise<THREE.Texture|null>} null, wenn die Bibliothek oder der Eintrag fehlt
 */
export function spaceTexture(id, slots, { srgb = true, anisotropy = 4, wrapS = true } = {}) {
  const key = `${id}/${slots.join('|')}`;
  if (!pending.has(key)) {
    pending.set(key, loadArea('space').then(async (m) => {
      if (!m) return null;
      const item = getItem('space', id);
      // Gepackt (library/gepackt.js) sind die Aufnahmen mit 4.096 Punkten; sie brauchen weniger Grafikspeicher als die ungepackten mit 2.048 und kommen darum auch auf dem Telefon
      const slot = (packung() && slots.find((s) => item?.files?.[`${s}.a`])) || slots.find((s) => item?.files?.[s]);
      if (!slot) return null;
      const t = await loadTexture('space', id, slot, { srgb, repeat: false, anisotropy, flipY: false });
      if (t) { t.wrapS = wrapS ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; }
      return t;
    }).catch(() => null));
  }
  return pending.get(key);
}

/** Herkunftszeile eines Eintrags für die Oberfläche: { origin, text, author, license } oder null. */
export function spaceCredit(id, lang = 'de') {
  const it = getItem('space', id);
  if (!it) return null;
  return { origin: it.meta?.origin || 'data', text: it.meta?.[lang] || it.meta?.de || it.title, author: it.author, license: it.license };
}
export { loadArea as loadSpaceArea, getItem as spaceItem };
