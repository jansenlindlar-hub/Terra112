// Gemeinsames Handwerkszeug der Kosmos-Ebenen (Weltraumwetter, Satelliten, Erdbeben).
// Jede Ebene ist ein Objekt für cosmos.addLayer(): { name, attach(cosmos), update(ctx), labels(l), dispose() }.
// Koordinaten: Ekliptik J2000 in Metern (x, y, z) ↔ Szene (x, z, −y), siehe cosmos/cosmos.js.

import * as THREE from '../../../vendor/three.min.js';

export const RAD = Math.PI / 180;

/** Abschluss jedes Fragment-Shaders: Filmkurve und Farbraum wie im übrigen Kosmos (auf "low" direkt, sonst in der Nachbearbeitung). */
export const TONE = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;

export const NOISE = /* glsl */ `
float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float fbm3(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * n3(p); p = p * 2.03 + 11.3; a *= 0.5; } return s; }`;

/** Richtung in der Ekliptik (Feld [x, y, z]) → Szenen-Vektor. */
export const dirToScene = (e, out) => out.set(e[0], e[2], -e[1]);

/** Szenenpunkt → Ekliptik-Meter (für Beschriftungen, die der Kosmos selbst auf den Schirm rechnet). */
export function sceneToEcl(v, ctx, out = [0, 0, 0]) {
  out[0] = ctx.focus[0] + v.x * ctx.D; out[1] = ctx.focus[1] - v.z * ctx.D; out[2] = ctx.focus[2] + v.y * ctx.D;
  return out;
}

/** Richtung im Körpersystem der Erde (y = Nordpol, z = 0° Länge am Äquator, x = 90° Ost), wie cosmos.bodyFrame('earth') es dreht. */
export function bodyDir(lat, lon, out) {
  const p = lat * RAD, l = lon * RAD, c = Math.cos(p);
  return out.set(c * Math.sin(l), Math.sin(p), c * Math.cos(l));
}

export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/**
 * Maßstab bezogen auf einen Körper: log10 des Abstands Kamera–Körper in Metern. Für Ebenen, die an der Erde hängen:
 * sie sollen erscheinen, wenn man der ERDE nahe ist – nicht, wenn man im selben Abstand vor der Sonne steht.
 */
export function lgTo(ctx, frame) { return frame ? Math.log10(Math.max(1, ctx.camera.position.distanceTo(frame.position) * ctx.D)) : ctx.lg; }

/** Sichtbarkeit über den Maßstab: blendet zwischen a…b ein und zwischen c…d aus (log10 des Kameraabstands in m). */
export const band = (lg, a, b, c, d) => smooth(a, b, lg) * (1 - smooth(c, d, lg));

/** Wert je Qualitätsstufe. */
export const byTier = (engine, low, medium, high) => (engine.tierId === 'high' ? high : engine.tierId === 'low' ? low : medium);

/** Leuchtende Punkte/Flächen: additiv, ohne Tiefenschreiben. */
export function glow(params) {
  return new THREE.ShaderMaterial({ blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, ...params });
}

/** Abdunkelnde Flächen (Sonnenflecken): Ergebnis = Untergrund × Farbe. Funktioniert bei jeder Helligkeit der Sonne. */
export function darken(params) {
  return new THREE.ShaderMaterial({
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false, transparent: true, ...params,
  });
}

/** Zeit als "10. Mai, 16:36 UT". */
export function utcShort(ms, lang) {
  const d = new Date(ms);
  return `${d.toLocaleDateString(lang, { day: 'numeric', month: 'short', timeZone: 'UTC' })}, ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} UT`;
}

export const fmt = (v, lang, digits = 0) => v.toLocaleString(lang, { maximumFractionDigits: digits, minimumFractionDigits: digits });

export { THREE };
