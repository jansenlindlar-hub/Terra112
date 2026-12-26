// Die Luft der Oberwelt und ihrer besonderen Orte: Licht, Dunst, Bildlook und was darin treibt. Man merkt keine Grenze – alles gleitet hinüber,
// während man hineingeht: Bei der Zukunft wird es Nacht, im Horror stirbt die Farbe, im Fiebertraum beginnt das Bild zu atmen.
// Dazwischen gilt das Klima der Gegend: Dunst in der Farbe der Welt, Nebel in den Senken, Pollen im Licht, nachts Glühwürmchen.

import * as THREE from '../../../vendor/three.min.js';
import { genre } from '../../evolve/genres.js';
import { oklch } from '../../evolve/color.js';
import { atmo } from '../../render/atmosphere.js';
import { lage } from './stoff.js';

const misch = (a, b, t) => a + (b - a) * t, glatt = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, NULL = { misch: 0, dichte: 0, sat: 1, hell: 1, bluete: 0, rand: 0, drall: 0, welle: 0 };
/**
 * Wie Sonne und Himmel zueinander stehen. Unter freiem Himmel bekommt eine waagrechte Fläche in der Sonne drei- bis fünfmal so viel Licht wie dieselbe Fläche im
 * Schatten; je tiefer die Sonne, desto weniger. Mit den Werten für die Straßen der Erde, wo Fassaden den Schatten aufhellen, waren es hier nur 1,4-mal so viel:
 * Alles lag im selben Licht. kraft: Faktor auf die Sonne, fuell: auf das Himmelslicht, lokal: wie weit das Auge Schatten von selbst aufhellt.
 * Steht die Sonne hoch, trifft sie den Boden ohnehin steiler; dort wird sie um bis zu einem Fünftel zurückgenommen, damit heller Stein Zeichnung behält
 */
const TAG = { kraft: 2.1, fuell: 0.77, lokal: 0.68, kontrast: 1.09 };

/**
 * Eine zu hohe Sonne macht jede Landschaft flach, eine zu tiefe legt halbe Täler in den Schatten der Hügel. Hier steigt sie am Morgen zügig und steht am Tag
 * zwischen zwanzig und gut dreißig Grad: Die Schatten bleiben lang, das Licht streift über Gras und Hügel, und die Wiese liegt in der Sonne. Auf- und
 * Untergang und die Nacht bleiben, wie sie sind
 */
const schoen = (a) => (a < 5 ? a : 5 + 28.5 * (1 - Math.exp(-(a - 5) / 9.5)));

export class Luft {
  constructor() { this.k = 0; this.g = null; this.ort = null; this.S = { ...NULL, dunst: [0.7, 0.8, 0.9], sonne: 30 }; this.R = { ...NULL, haze: 0.4, decke: 0.3, nebel: 0, fahl: 0, dunst: lage.dunst.slice(), tint: [1, 0.96, 0.9] }; this.t = 0; }
  /**
   * Das Klima der Gegend (stoff.js · lage). Fernes liegt in einem Hauch der Farbe dieser Welt, darum stehen die Hügel gestaffelt.
   * Unheimliche Gegenden sind geheimnisvoll, nicht grau: kühles Dämmergrün, Schwaden, gedämpftes Licht. Sinnliche sind warm und weich.
   */
  _gegend(base, dt, fest) {
    const R = this.R, U = lage.mut[0] * (fest ? 0.25 : 1), W = lage.mut[1] * (1 - U), F = fest ? 1 : 0, tief = 1 - glatt(4, 17, base.sunAlt), q = 1 - Math.exp(-dt * 0.4), nacht = 1 - glatt(-7, 1, base.sunAlt);
    const soll = { misch: 0.06 + 0.2 * U + 0.12 * W - 0.035 * F, dichte: 0.00004 + 0.00009 * U + 0.00004 * W + 0.00003 * tief, sat: 1.13 - 0.12 * U + 0.04 * W + 0.08 * F, hell: 0.97 - 0.04 * U + 0.42 * nacht + 0.1 * F, bluete: 0.012 + 0.03 * W + 0.02 * tief + 0.035 * F, rand: 0.06 * U, drall: 0, welle: 0, haze: 0.18 + 0.4 * base.haze + 0.3 * U, decke: misch(Math.min(0.34, Math.max(0.16, base.clouds * 0.5)), 0.46, U), nebel: 0.02 * U, fahl: 0.12 * U - 0.12 * (1 - U) };
    for (const n in soll) R[n] += (soll[n] - R[n]) * q; for (let i = 0; i < 3; i++) { R.dunst[i] += (misch(misch(misch(lage.dunst[i], [0.44, 0.64, 0.64][i], U), [1, 0.68, 0.6][i], W * 0.7), [1, 0.8, 0.56][i], 0.65 * F) - R.dunst[i]) * q; R.tint[i] += (base.tint[i] * misch(misch(1, [0.88, 0.97, 1][i], U), [1, 0.88, 0.8][i], W) * misch(1, [1.05, 0.92, 0.76][i], F) - R.tint[i]) * q; }
    // Nebel liegt über den Talsohlen: dicht am Morgen und Abend und nach Regen, tagsüber nur ein Hauch
    const M = atmo.uMist.value; this.t += dt; const dicht = 0.0002 + 0.0022 * tief * (1 - 0.4 * nacht) + 0.0011 * U + 0.0008 * F + 0.0016 * atmo.uWet.value; M.x += (dicht * (1 - 0.6 * this.k) - M.x) * q; M.y += (lage.sohle + 1 - M.y) * (M.y ? 1 - Math.exp(-dt * 0.25) : 1); M.z = 0.085; M.w = this.t * 0.012; lage.nacht = nacht;
  }
  /**
   * Die Sonne des Auftakts. Draußen über dem Meer steht sie fast voraus und legt ihre Bahn aufs Wasser; bis man ans Ufer kommt, ist sie
   * zur Seite gewandert und streift über den Hang – gegen die Sonne geflogen, läge er im eigenen Schatten. Nach der Landung zieht sie
   * langsam dorthin, wo sie um diese Zeit steht. @returns {number} Richtung in Grad
   */
  _festsonne(az, dt) {
    const [x, z, , an, be] = lage.heim, d = Math.hypot(lage.ort[0] - x, lage.ort[1] - z), flug = an * 57.29578 + 180, nah = 1 - glatt(175, 362, d), w = (q) => q - 360 * Math.round(q / 360), e = Math.abs(w(flug + 100 - be * 57.29578)) > Math.abs(w(flug - 100 - be * 57.29578)) ? 1 : -1; this.nah = this.nah === undefined ? nah : this.nah + (nah - this.nah) * (1 - Math.exp(-dt * 1.2)); return az + w(flug + e * (106 * this.nah - 6) - az) * this.f * this.f * (3 - 2 * this.f);
  }
  /** Mischt das Klima der Gegend und des Ortes in den Himmel S (place.js). wo: siehe orte.js · wo(), fest: Auftakt (goldener Morgen, nichts Unheimliches) */
  mische(S, base, wo, dt, fest = false) {
    this._gegend(base, dt, fest); this.f = (this.f ?? (fest ? 1 : 0)); this.f += ((fest ? 1 : 0) - this.f) * (1 - Math.exp(-dt * (fest ? 1.5 : 0.045))); const R = this.R, steht = schoen(base.sunAlt), hoch = misch(steht, Math.min(steht, 12), this.f), q = 1 - Math.exp(-dt * 0.55), soll = wo ? wo.k : 0; this.k += (soll - this.k) * (1 - Math.exp(-dt * 0.8)); if (wo) { this.ort = wo.o; this.g = wo.o.g ||= genre(wo.o.genre); } const g = this.g, k = g ? this.k : 0, L = this.S;
    for (const n of ['haze', 'decke', 'nebel', 'fahl']) S[n] = R[n]; for (let i = 0; i < 3; i++) S.tint[i] = R.tint[i];
    // Der Ort schwindet schneller, als man ihn verlässt: Farbe und Licht folgen k, die Übergänge selbst sind weich
    const klar = this.ort?.genre.a === 'eis' ? 0.45 : this.ort?.genre.a === 'stille' ? 0.36 : 0.85, Z = g ? { misch: g.dicht * 1.25 * klar, dichte: (0.00035 + 0.0011 * g.dicht + 0.0052 * g.nebel * g.nebel + 0.0012 * g.nebel) * klar, sat: Math.max(0.62, g.sat + (g.id === 'stille' ? 0.34 : 0)), hell: g.hell * (g.id === 'stille' ? 1.34 : 1), bluete: g.bluete, rand: g.rand, drall: g.drall, welle: g.welle } : R; for (const n in NULL) L[n] += (misch(R[n], Z[n], k) - L[n]) * q; for (let i = 0; i < 3; i++) L.dunst[i] += (misch(R.dunst[i], g ? g.dunst[i] * (g.id === 'stille' ? [1.06, 0.97, 0.88][i] : 1) : R.dunst[i], glatt(0, 0.35, k)) - L.dunst[i]) * q; const hs = !g ? hoch : g.sonne < 0 ? g.sonne : Math.asin(Math.sin(g.sonne * 0.01745) * Math.max(-0.4, Math.min(1, base.sunAlt / 24))) * 57.3; L.sonne += (misch(hoch, hs, k) - L.sonne) * (g ? q : 1 - Math.exp(-dt * 2.5));      // wo es immer Nacht ist, bleibt es Nacht; sonst geht auch hier die Sonne unter
    for (const n in NULL) S[n] = L[n]; { const tag = glatt(0, 9, L.sonne); for (const n in TAG) S[n] = misch(n === 'kontrast' ? 1.05 : 1, TAG[n], tag); S.kraft *= 1 - 0.2 * glatt(16, 33, L.sonne); } if (this.f > 0.002 && lage.heim) S.sunAz = this._festsonne(S.sunAz, dt); S.dunst = L.dunst; S.sunAlt = L.sonne; if (g && g.sonne < 0 && S.uhr !== undefined) S.uhr = misch(S.uhr, S.uhr < 12.5 ? 0.5 : 24.5, glatt(0.1, 0.7, k)); if (g && k > 0.01) { S.fahl *= 1 - k; S.nebel *= 1 - k; S.decke = misch(S.decke, g.sonne < 0 ? 0.12 : 0.3, k * 0.8); S.haze = misch(S.haze, 0.3, k); for (let i = 0; i < 3; i++) S.tint[i] = misch(S.tint[i], g.tint[i], k); } else if (this.k < 0.003 && !wo) { this.g = null; this.ort = null; }
  }
}

// form: 0 weicher Punkt, 1 Blütenblatt, 2 Kästchen, 3 Blase, 4 Pollen und dazwischen ein paar Falter · v: Geschwindigkeit, weh: Schwanken, g: Größe in Metern, licht: leuchtet selbst
const ART = {
  blueten: { n: 420, v: [0.35, -0.5, 0.1], weh: 0.7, g: 0.085, form: 1, licht: 0, box: 34 }, rosen: { n: 520, v: [0.2, -0.42, 0.12], weh: 0.6, g: 0.1, form: 1, licht: 0.15, box: 32 }, schnee: { n: 900, v: [0.4, -0.9, 0.2], weh: 0.5, g: 0.05, form: 0, licht: 0, box: 34, farbe: [0.95, 0.97, 1] },
  asche: { n: 520, v: [0.25, -0.22, 0.1], weh: 0.5, g: 0.05, form: 1, licht: 0, box: 32, farbe: [0.05, 0.05, 0.055] }, glut: { n: 520, v: [0.3, 1.1, 0.1], weh: 0.6, g: 0.05, form: 0, licht: 1, box: 34, farbe: [1, 0.35, 0.06] }, funken: { n: 460, v: [0.05, 0.16, 0.05], weh: 0.8, g: 0.07, form: 0, licht: 1, box: 34 },
  pollen: { n: 260, v: [0.32, 0.05, 0.16], weh: 0.9, g: 0.032, form: 4, licht: 0.4, box: 36, farbe: [1, 0.95, 0.82] }, wuermchen: { n: 170, v: [0.07, 0.03, 0.05], weh: 1.7, g: 0.1, form: 0, licht: 1, box: 46, farbe: [0.72, 1, 0.36] },
  pixel: { n: 420, v: [0, 0.55, 0], weh: 0, g: 0.06, form: 2, licht: 1, box: 40 }, blasen: { n: 260, v: [0.04, 0.4, 0.03], weh: 0.35, g: 0.2, form: 3, licht: 0.45, box: 34 }, staub: { n: 380, v: [0.09, 0.02, 0.05], weh: 0.4, g: 0.03, form: 0, licht: 0.35, box: 26, farbe: [1, 0.92, 0.76] }, sterne: { n: 700, v: [0, 0.02, 0], weh: 0.1, g: 0.09, form: 0, licht: 1, box: 70 },
};
export class Teilchen {
  constructor(engine) {
    this.engine = engine; this.max = engine.level === 'low' ? 420 : 900; const g = new THREE.BufferGeometry(), P = new Float32Array(this.max * 3), R = new Float32Array(this.max * 3); for (let i = 0; i < P.length; i++) { P[i] = (i * 0.754877 + Math.sin(i * 12.9898) * 0.5 + 9) % 1; R[i] = (i * 0.569840 + Math.sin(i * 78.233) * 0.5 + 9) % 1; } g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aR', new THREE.BufferAttribute(R, 3)); g.setDrawRange(0, 0);
    this.U = { uT: { value: 0 }, uV: { value: new THREE.Vector3() }, uC: { value: new THREE.Vector3() }, uBox: { value: 30 }, uWeh: { value: 0.5 }, uG: { value: 0.1 }, uH: { value: 800 }, uForm: { value: 0 }, uA: { value: 0 }, uF1: { value: new THREE.Color() }, uF2: { value: new THREE.Color() }, uL: { value: 1 }, uB: { value: 0 }, uWiese: { value: 1 } };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.U, transparent: true, depthWrite: false, vertexShader: /* glsl */ `attribute vec3 aR; uniform float uT, uBox, uWeh, uG, uH, uB, uForm, uWiese; uniform vec3 uV, uC; varying vec3 vR; varying float vF, vW;
void main() { vec3 v = uV * (0.6 + 0.8 * aR.x); vec3 p = mod(position * uBox + v * uT - uC, uBox) - uBox * 0.5; if (uForm > 3.5 && aR.x > 0.945) p += vec3(sin(uT * 1.7 + aR.y * 50.0), 0.5 * sin(uT * 3.1 + aR.z * 40.0), cos(uT * 1.3 + aR.z * 70.0)) * 0.8; p += uWeh * vec3(sin(uT * (0.5 + aR.y) + aR.z * 40.0), 0.4 * sin(uT * 0.7 + aR.x * 30.0), cos(uT * (0.4 + aR.z) + aR.y * 50.0)); vec3 w = p + uC; vec4 m = viewMatrix * vec4(w, 1.0); float d = -m.z; vR = aR; vW = uT * (0.6 + 1.5 * aR.y) + aR.z * 6.28;
float fa = step(3.5, uForm) * step(0.945, aR.x); if (fa > 0.5) { vW = uT * 13.0 + aR.z * 60.0; } vF = smoothstep(uBox * 0.5, uBox * 0.34, length(p)) * smoothstep(0.35 + 1.4 * fa, 1.4 + 2.0 * fa, d) * mix(1.0, uWiese, fa) * smoothstep(uB - 0.05, uB + 0.4, w.y); gl_Position = projectionMatrix * m; gl_PointSize = clamp(uG * (0.6 + 0.9 * aR.z) * (1.0 + 4.6 * fa) * uH / max(d, 0.3), 1.2, 64.0); }`, fragmentShader: /* glsl */ `uniform float uForm, uA, uL, uT; uniform vec3 uF1, uF2; varying vec3 vR; varying float vF, vW;
void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float a; vec3 c = mix(uF1, uF2, vR.y);
if (uForm > 3.5) {
  if (vR.x > 0.945) { float fl = 0.22 + 0.78 * abs(sin(vW)); vec2 w = vec2(abs(q.x) / fl, q.y); float o = length((w - vec2(0.46, 0.22)) * vec2(1.0, 1.15)), u = length((w - vec2(0.34, -0.42)) * vec2(1.1, 1.0)); a = max(smoothstep(0.50, 0.42, o), smoothstep(0.36, 0.28, u)); a = max(a, smoothstep(0.10, 0.05, abs(q.x)) * step(abs(q.y), 0.5)); c = mix(uF2, uF2 * 0.25, max(smoothstep(0.30, 0.46, min(o, u + 0.12)), smoothstep(0.12, 0.05, abs(q.x)))) * 1.1; }
  else { a = exp(-dot(q, q) * 3.2) - 0.04; a *= 0.65 + 0.35 * sin(vW * 2.0); c = uF1; } }
else if (uForm < 0.5) { a = exp(-dot(q, q) * 3.2) - 0.04; a *= 0.65 + 0.35 * sin(vW * 2.0); } else if (uForm < 1.5) { float s = sin(vW), k = cos(vW); vec2 r = vec2(q.x * k - q.y * s, q.x * s + q.y * k); r.y *= 1.7 + 0.9 * sin(vW * 1.3); a = smoothstep(1.0, 0.72, length(r)); c *= 0.75 + 0.35 * r.x; } else if (uForm < 2.5) { a = step(max(abs(q.x), abs(q.y)), 0.72) * (0.6 + 0.4 * step(0.4, fract(vW * 0.3))); } else { float l = length(q); a = smoothstep(0.98, 0.9, l) * (0.12 + 0.75 * smoothstep(0.62, 0.92, l)) + 0.6 * smoothstep(0.22, 0.05, length(q - vec2(-0.35, -0.4))); }
a *= vF * uA; if (a < 0.01) discard; gl_FragColor = vec4(c * uL, a); }` });
    this.obj = new THREE.Points(g, this.mat); this.obj.frustumCulled = false; this.obj.renderOrder = 6; this.obj.visible = false; engine.scene.add(this.obj); this.art = null; this.a = 0;
  }
  update(dt, cam, luft, h) {
    const im = luft.g && luft.k > 0.25, g = im ? luft.g : null, soll = 1, art = im ? g.teilchen : lage.nacht > 0.45 ? 'wuermchen' : 'pollen';      // draußen treiben Pollen, nachts Glühwürmchen
    if (soll && this.a < 0.02 && this.art !== art) this._art(art, g); const want = soll && this.art === art ? 1 : 0; this.a += (want - this.a) * (1 - Math.exp(-dt * 0.9)); this.obj.visible = this.a > 0.01; if (!this.obj.visible) return;
    const U = this.U, A = ART[this.art]; U.uT.value += dt; U.uC.value.copy(cam.position); U.uH.value = (this.engine.renderer?.domElement?.height || 800) / (2 * Math.tan((cam.fov * Math.PI) / 360)); U.uA.value = this.a * (A.form === 3 ? 0.7 : 0.92); const grund = h(cam.position.x, cam.position.z); U.uB.value = grund; U.uWiese.value += ((grund > 0.4 && cam.position.y - grund < 26 ? 1 : 0) - U.uWiese.value) * (1 - Math.exp(-dt * 1.2));          // Falter gibt es über der Wiese, nicht über dem Meer und nicht im Flug
    const n = luft.S.sonne < 0 ? 0.3 : 1; U.uL.value = misch(0.75 * n, 1.9, A.licht);
  }
  _art(art, g) {
    const A = ART[art] || ART.staub; this.art = art in ART ? art : 'staub'; const U = this.U, c = [0, 0, 0]; U.uV.value.set(...A.v); U.uBox.value = A.box; U.uWeh.value = A.weh; U.uG.value = A.g; U.uForm.value = A.form; if (A.farbe) { U.uF1.value.setRGB(...A.farbe); U.uF2.value.setRGB(A.farbe[0] * 0.8, A.farbe[1] * 0.9, A.farbe[2]); if (A.form === 4 && lage.klang) { oklch(0.76, 0.13, lage.klang.ton2, c); U.uF2.value.setRGB(...c); } } else { oklch(0.8, 0.13 * Math.min(1.4, g.ch), g.h[0], c); U.uF1.value.setRGB(...c); oklch(0.86, 0.11 * Math.min(1.4, g.ch), g.h[1] ?? g.h[0], c); U.uF2.value.setRGB(...c); }
    this.mat.blending = A.licht > 0.9 ? THREE.AdditiveBlending : THREE.NormalBlending; this.mat.needsUpdate = true; this.obj.geometry.setDrawRange(0, Math.min(this.max, A.n));
  }
  dispose() { atmo.uMist.value.set(0, 0, 0.1, 0); this.engine.scene.remove(this.obj); this.obj.geometry.dispose(); this.mat.dispose(); }
}
