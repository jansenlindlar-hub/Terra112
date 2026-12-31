// Tauchen: was sich ändert, sobald das Auge unter der Oberfläche ist.
//
// Der Wasser-Shader sitzt in render/atmosphere.js und gilt für alles, was gezeichnet wird. Hier wird entschieden, wann er
// gilt, wie das Licht in dieser Tiefe aussieht, und was dazugehört: Schwebeteilchen, Luftblasen, der Blick von unten auf
// die Oberfläche und der gedämpfte Ton.
//
// Der Weg hinein hat keinen Schnitt: Steht die Linse halb im Wasser, läuft die Wasserlinie über das Bild – darunter gilt schon das Wasser,
// darüber noch die Luft (uLinie). Wer taucht, soll auch unter Wasser sehen: In flachen Gewässern bliebe die Kamera sonst über dem Spiegel
// oder am Ufer stehen. Darum zieht diese Datei sie ins Wasser und richtet sie neu auf die Figur aus; die Kamera selbst (camera-rig.js)
// weiß davon nichts. Umgekehrt erfährt die Figur von hier, wohin die Kamera blickt (player.neigung): Danach schwimmt sie hinauf und hinab.

import * as THREE from '../../vendor/three.min.js';
import { atmo, ATMO_GLSL } from '../render/atmosphere.js';
import { stroeme, STROM_GLSL } from '../render/stroemung.js';
import { clamp, damp, smoothstep } from '../core/math.js';

const N = 420, B = 90, BOX = 26;
const LINSE = 0.3, UNTER = 0.36, UEBER_GRUND = 0.3;      // m: So weit vor dem Auge steht die Linse; so tief unter dem Spiegel und so hoch über dem Grund hält sich die Kamera beim Tauchen
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';      // ohne Kino-Pipeline (einfache Stufe) rechnet jeder Shader selbst um

export class Dive {
  constructor({ engine, scene }) {
    this.engine = engine; this.on = false; this.color = new THREE.Color(0.02, 0.16, 0.22); this._burst = 0; this.sunDir = new THREE.Vector3(0, 1, 0);
    this.halb = false;          // die Wasserlinie läuft gerade über das Bild
    this.halt = 0;              // wie fest die Kamera im Wasser gehalten wird, 0…1
    this._takt = -1; const v = () => new THREE.Vector3(); this._v = { c: v(), f: v(), d: v(), z: v(), e: v(), q: new THREE.Quaternion() };
    const seed = new Float32Array(N * 3); for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
    // Schwebeteilchen: wie der Regen ein Würfel, der mitwandert, während jedes Teilchen an seinem Ort bleibt
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(seed, 3));
    this.u = { uCam: { value: new THREE.Vector3() }, uTime: atmo.uTime, uPx: { value: 600 }, uCol: atmo.uDiveCol, uLevel: { value: 0 }, uStrom: atmo.uStrom, uStromT: atmo.uStromT, uGlut: { value: 0 }, uTauch: { value: new THREE.Vector4(0, 0, 0, 0) } };
    this.dust = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `uniform vec3 uCam; uniform float uTime, uPx, uLevel, uGlut; uniform vec4 uTauch; varying float vA, vG; ${STROM_GLSL}
        void main() { vec3 s = position; vec3 p = s * ${BOX}.0 + vec3(uStrom.x, uStromT * -0.03 + sin(uStromT * 0.21 + s.x * 30.0) * 0.4, uStrom.y); p = mod(p - uCam, ${BOX}.0) - ${BOX / 2}.0 + uCam; p.xz += terraDuenung(p) * (0.35 + 0.3 * s.y);
          vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; float sz = 0.018 * (0.5 + s.x) * uPx / -mv.z; vec3 t = p - uTauch.xyz;
          vG = uGlut * step(0.45, fract(s.z * 17.0)) * (min(1.0, uTauch.w * 0.45) * exp(-dot(t, t) * 0.09) + 0.10 * pow(0.5 + 0.5 * sin(uTime * (0.6 + s.y) + s.x * 50.0), 6.0));          // Plankton, das aufleuchtet, wo jemand hindurchzieht
          gl_PointSize = clamp(sz * (1.0 + 1.6 * vG), 1.0, 8.0); vA = clamp(sz, 0.0, 1.0) * smoothstep(${BOX / 2}.0, 6.0, -mv.z) * smoothstep(0.4, 1.4, -mv.z) * step(p.y, uLevel); }`,
      fragmentShader: 'uniform vec3 uCol; varying float vA, vG; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uCol * 3.2 + 0.03 + vec3(0.10, 0.75, 0.85) * vG * 2.6, smoothstep(0.5, 0.1, d) * vA * min(1.0, 0.5 + vG));' + END }));
    // Luftblasen: steigen von der Figur auf, werden größer und zerstreuen sich
    this.bp = new Float32Array(B * 3); this.bs = new Float32Array(B); this.life = new Float32Array(B); this.seed = new Float32Array(B).map(() => Math.random());
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(this.bp, 3)); b.setAttribute('aS', new THREE.BufferAttribute(this.bs, 1));
    this.bubbles = new THREE.Points(b, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: 'attribute float aS; uniform float uPx; varying float vA; void main() { vec4 mv = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(aS * uPx / max(-mv.z, 0.2), 0.0, 40.0); vA = step(0.0005, aS); }',
      fragmentShader: 'uniform vec3 uCol; varying float vA; void main() { vec2 p = gl_PointCoord - 0.5; float d = length(p) * 2.0; float rim = smoothstep(0.55, 0.95, d) * (1.0 - smoothstep(0.95, 1.0, d)), hi = smoothstep(0.22, 0.0, length(p - vec2(-0.16, -0.18))); gl_FragColor = vec4(uCol * 4.0 + 0.12 + hi, (rim * 0.75 + hi * 0.9 + 0.05 * step(d, 1.0)) * vA);' + END }));
    for (const o of [this.dust, this.bubbles]) { o.frustumCulled = false; o.visible = false; o.renderOrder = 7; scene.add(o); }
    // Die Oberfläche von unten: Durch einen hellen Kreis sieht man den ganzen Himmel, außen herum spiegelt sie das Wasser
    // … und ein Mantel darunter: So hell, wie das Wasser in jede Richtung streut, ist auch die Ferne, in der kein Grund mehr liegt
    const disc = skirted(900, 700, 48);
    this.roof = new THREE.Mesh(disc, new THREE.ShaderMaterial({ uniforms: atmo, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 vP;\n${ATMO_GLSL}
        void main() {
          if (uLinie.z > 0.5 && (!terraUnten(vP) || (vP.y > uLinie.x - 0.01 && vP.y < cameraPosition.y))) discard;      // halb im Wasser: über der Linie ist Luft, und von oben sieht man die Unterseite nicht
          vec3 v = normalize(vP - cameraPosition); float l = length(vP - cameraPosition), f = 1.0 - smoothstep(20.0, 160.0, l) * 0.8; vec2 p = vP.xz; float e = 0.5;
          vec2 a = p * 0.32 + uTime * vec2(0.13, 0.09), b = p * 0.95 - uTime * vec2(0.17, 0.11); float na = terraNoise(a), nb = terraNoise(b);
          vec2 g = (vec2(terraNoise(a + vec2(e, 0.0)), terraNoise(a + vec2(0.0, e))) - na) * 0.85 + (vec2(terraNoise(b + vec2(e, 0.0)), terraNoise(b + vec2(0.0, e))) - nb) * 0.5;
          if (l < 14.0) { vec2 c = p * 2.7 + uTime * vec2(-0.41, 0.33); float nc = terraNoise(c); g += (vec2(terraNoise(c + vec2(e, 0.0)), terraNoise(c + vec2(0.0, e))) - nc) * 0.55 * smoothstep(14.0, 4.0, l); }          // dicht unter der Oberfläche sieht man auch ihr Kräuseln
          vec3 n = normalize(vec3(g.x * f, -1.0, g.y * f)); float c = max(dot(-v, n), 0.0);
          // Außerhalb des hellen Kreises spiegelt sie das Wasser darunter: so hell, wie es in die gespiegelte Richtung streut. Flach gesehen ist das dieselbe Farbe wie die Ferne – keine Kante
          vec3 r = refract(v, n, 1.333); float open = dot(r, r) > 0.01 ? 1.0 : 0.0, ab = 0.5 + 0.5 * reflect(v, n).y; vec3 col = uDiveCol * mix(0.30, 1.75, ab * ab); if (uLeidN > 0.5) col = terraFahneUnten(col, vP, reflect(v, n), 48.0);
          if (open > 0.5) { r = normalize(r); r.y = max(r.y, 0.02); vec3 sky = uSkyP.y > 0.5 ? terraSkyColor(r) : mix(uFogColor, uZenithColor, sqrt(r.y)); sky += uSunColor * (pow(max(dot(r, uSunDir), 0.0), 220.0) * 14.0 + pow(max(dot(r, uSunDir), 0.0), 12.0) * 0.5) * uSunGlint;
            float k = 1.0 - pow(1.0 - clamp((c - 0.6612) / 0.3388, 0.0, 1.0), 6.0); col = mix(col, sky, k); }
          gl_FragColor = vec4(terraSaum(terraWater(col, vP)), 1.0);${END}` }));
    this.roof.visible = false; this.roof.frustumCulled = false; this.roof.renderOrder = 3; scene.add(this.roof);
  }

  /** Höhe des Wasserspiegels über einer Stelle oder NaN. Eine eigene Welt weiß es selbst (features/genesis/place.js); auf der Erde gilt, was die Welt sagt */
  _spiegel(world, x, z, sonst) { const o = world.own; if (typeof o?.wasser === 'function') return o.wasser(x, z)?.spiegel ?? NaN; return sonst === undefined ? world.waterLevel(x, z) : sonst; }

  /**
   * Hält die Kamera im Wasser, solange die Figur taucht. Vom vorgesehenen Platz aus rückt sie auf die Figur zu, bis unter ihr genug Wasser
   * steht, bleibt unter dem Spiegel und über dem Grund und außerhalb von Fels und Wracks – und schaut danach auf dieselbe Stelle wie vorher. Alles gleitet, nichts springt.
   */
  _kamera(dt, cam, player) {
    this.halt = damp(this.halt, player.under ? 1 : 0, player.under ? 4.5 : 6, dt); if (this.halt < 0.004) return;
    const w = player.world, { c, f, d, z, e, q } = this._v, H = player.hoehe; c.copy(cam.position); f.set(player.pos.x, player.pos.y + 0.45 * H, player.pos.z); cam.getWorldDirection(d); const meer = w.own?.meer; let S = NaN, G = 0;
    for (let i = 8; i >= 0; i--) { z.copy(f).lerp(c, i / 8); S = this._spiegel(w, z.x, z.z); G = w.bed(z.x, z.z); if (i === 0 || (S - G > 0.45 * H && !(meer?.abstand(z.x, Math.min(Math.max(z.y, G + UEBER_GRUND), S - UNTER), z.z) < 0.4))) break; }
    if (!Number.isFinite(S) || !Number.isFinite(G)) return; z.y = Math.min(Math.max(z.y, G + UEBER_GRUND), S - clamp(0.4 * (S - f.y), UNTER, 1.7)); e.copy(c).addScaledVector(d, Math.max(1, f.sub(c).dot(d)));      // e: worauf sie blickt
    cam.position.lerp(z, this.halt); cam.quaternion.premultiply(q.setFromUnitVectors(d, e.sub(cam.position).normalize()));
  }

  /** Wo steht die Linse: ganz über, halb im oder ganz unter Wasser? */
  _linse(cam, level) {
    const { d, e, z } = this._v, tv = Math.tan((cam.fov * Math.PI) / 360); cam.getWorldDirection(d); e.set(0, 1, 0).applyQuaternion(cam.quaternion); z.set(1, 0, 0).applyQuaternion(cam.quaternion);
    const mitte = cam.position.y + LINSE * d.y - level, weit = LINSE * tv * (Math.abs(e.y) + Math.abs(z.y) * cam.aspect) + 0.03; this.halb = Math.abs(mitte) < weit; atmo.uLinie.value.set(level || 0, LINSE, this.halb ? 1 : 0, 0); return this.halb ? cam.position.y < level : mitte < 0;
  }

  /** Farbe des Wassers hier unten: Himmelslicht, um die Tiefe vermindert. */
  update(dt, { cam, level, player, env, px }) {
    const { d } = this._v; cam.getWorldDirection(d); if (player) {
      const selbst = player.takt !== this._takt; this._takt = player.takt; player.neigung = -Math.asin(clamp(d.y, -1, 1));
      if (selbst) this._kamera(dt, cam, player); else { this.halt = 0; player.wasser = undefined; }          // Führt gerade jemand anders (Touren, Spiele), stellt er Figur und Kamera selbst
      level = player.erd ? NaN : this._spiegel(player.world, cam.position.x, cam.position.z, this.halt > 0.004 ? undefined : level);
    }
    stroeme(dt, atmo.uWind.value, level); const under = Number.isFinite(level) && this._linse(cam, level), nass = under || this.halb, D = atmo.uDive.value, low = this.engine.level === 'low'; if (!Number.isFinite(level)) { this.halb = false; atmo.uLinie.value.z = 0; }
    this.on = under; D.x = nass ? 1 + Math.min(1.5, Math.max(0, level - cam.position.y - 2) * 0.062) : 0; this.roof.visible = this.dust.visible = nass; this.bubbles.visible = nass || this._alive > 0;
    if (!Number.isFinite(level)) return;
    D.y = level; const depth = Math.max(0, level - cam.position.y), st = env.state, sun = st.lightDir, light = 0.045 + 0.95 * smoothstep(-6, 30, st.sunAlt), fresh = this.fresh ? 1 : 0;
    // Brechung: Unter Wasser steht die Sonne steiler, als sie am Himmel steht
    const s = Math.hypot(sun.x, sun.z) / 1.333, y = Math.sqrt(Math.max(0.05, 1 - s * s)), h = Math.hypot(sun.x, sun.z) || 1; this.sunDir.set((sun.x / h) * s, y, (sun.z / h) * s);
    const vis = clamp(st.sunAlt / 12, 0, 1) * (atmo.uSunGlint.value ?? 1); D.w = vis;
    // Trübung: Süßwasser ist trüb, das Meer am Ufer auch, weil die Brandung Sand aufwirbelt; draußen wird es klar. In eigenen Welten ist es klar wie in den Tropen und trägt ihren Ton
    const eigen = !!player?.world.own, tief = eigen ? level - player.world.bed(cam.position.x, cam.position.z) : 9; D.z = fresh ? 0.032 : eigen ? 0.004 + 0.022 * Math.exp(-Math.max(0, tief) / 2.4) : 0.008; atmo.uDiveA.value.copy(eigen ? KLAR_A : MEER_A); atmo.uDiveB.value.copy(eigen ? KLAR_B : MEER_B);
    this.u.uGlut.value = low ? 0 : Math.max(st.night || 0, smoothstep(12, 28, depth)); if (player) this.u.uTauch.value.set(player.pos.x, player.pos.y + 0.4 * player.hoehe, player.pos.z, Math.hypot(player.vel.x, player.vel.y, player.vel.z)); atmo.uDiveSun.value.set(this.sunDir.x, this.sunDir.y, this.sunDir.z, low ? 0 : vis * Math.exp(-depth * 0.02));
    if (eigen) { const F = atmo.uSeeF.value; atmo.uDiveCol.value.setRGB((0.026 + 0.2 * F.x) * Math.exp(-depth * 0.1), (0.15 + 0.23 * F.y) * Math.exp(-depth * 0.04), (0.25 + 0.3 * F.z) * Math.exp(-depth * 0.021)); } else atmo.uDiveCol.value.setRGB(0.036 * Math.exp(-depth * 0.11), 0.27 * Math.exp(-depth * 0.034), 0.36 * Math.exp(-depth * 0.026)); atmo.uDiveCol.value.multiplyScalar(light * 0.8); if (fresh) atmo.uDiveCol.value.multiply(FRESH);
    this.color.copy(atmo.uDiveCol.value).multiplyScalar(0.665 * Math.max(1, D.x));          // so hell ist das Streulicht waagrecht (render/atmosphere.js)
    this.u.uCam.value.copy(cam.position); this.u.uPx.value = px; this.u.uLevel.value = level; this.roof.position.set(cam.position.x, level, cam.position.z);
    this._bubbles(dt, player, level);
  }

  _bubbles(dt, player, level) {
    this._burst = Math.max(0, this._burst - dt * 30); this._next = (this._next || 0) - dt; const blow = player?.under ? (Math.sin((this._t = (this._t || 0) + dt) * 1.25) > 0.72 ? 26 : 1.5) : 0; let born = blow * dt + (this._burst > 0 ? dt * 60 : 0) + (this._rest || 0), n = Math.floor(born); this._rest = born - n; this._alive = 0;
    for (let i = 0; i < B; i++) {
      if (this.life[i] <= 0) { if (n > 0 && player) { n--; this.life[i] = 5 + 4 * Math.random(); const r = 0.12 + this._burst * 0.02; this.bp[i * 3] = player.pos.x + (Math.random() - 0.5) * r; this.bp[i * 3 + 1] = Math.min(level - 0.1, player.pos.y + 1.55 + (Math.random() - 0.5) * r); this.bp[i * 3 + 2] = player.pos.z + (Math.random() - 0.5) * r; this.bs[i] = 0.006 + 0.026 * Math.random() ** 2; } else { this.bs[i] = 0; continue; } }
      this.life[i] -= dt; this._alive++; const s = this.bs[i], t = this.life[i] * 5 + this.seed[i] * 9; this.bp[i * 3 + 1] += dt * (0.35 + 9 * s); this.bp[i * 3] += Math.sin(t) * dt * 0.16; this.bp[i * 3 + 2] += Math.cos(t * 0.8) * dt * 0.16; this.bs[i] = s * (1 + dt * 0.1);
      if (this.bp[i * 3 + 1] > level - 0.03) { this.life[i] = 0; this.bs[i] = 0; }
    }
    this.bubbles.geometry.attributes.position.needsUpdate = true; this.bubbles.geometry.attributes.aS.needsUpdate = true;
  }

  /** Eintauchen und Auftauchen: ein Schwall Blasen */
  splash() { this._burst = 40; }
}
const FRESH = new THREE.Color(1.6, 0.85, 0.45), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
/** Was ein Meter Wasser dem Licht nimmt [1/m] (rot, grün, blau), von oben herab (A) und auf dem Weg zum Auge (B): gewöhnliches Meer und klares, tropisches */
const MEER_A = V3(0.125, 0.034, 0.026), MEER_B = V3(0.17, 0.055, 0.045), KLAR_A = V3(0.07, 0.024, 0.017), KLAR_B = V3(0.085, 0.04, 0.032);
/** Scheibe mit herabhängendem Rand, beides nur von innen gesehen */
function skirted(r, h, n) {
  const p = [0, 0, 0], ix = []; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; p.push(x, 0, z, x, -h, z); if (i) { const b = i * 2 - 1; ix.push(0, b, b + 2, b, b + 1, b + 2, b + 2, b + 1, b + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g;
}
