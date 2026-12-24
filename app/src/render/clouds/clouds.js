// Wolken mit Volumen (Fassung 10) – man fliegt durch sie hindurch, über sie hinweg und unter ihnen durch den Schatten.
//
// Wie sie entstehen: Je Bildpunkt läuft ein Strahl in 24 bis 44 Schritten durch die Wolkenschicht und fragt an jedem
// Punkt ein Rauschfeld nach der Dichte; an dichten Stellen läuft ein zweiter, kurzer Strahl zur Sonne. Das ergibt helle
// Köpfe, dunkle Bäuche und den Silberrand im Gegenlicht, ohne dass irgendetwas davon gemalt wäre.
//
// Wie das auf ein Telefon passt:
//   · gerechnet wird in einem Drittel der Bildbreite (ein Neuntel der Punkte), jedes Bild mit anders versetzten
//     Schritten; das alte Ergebnis wandert mit der Kamera mit (RESOLVE) – nach zehn Bildern ist es glatt
//   · leere Luft kostet fast nichts: Erst sagt eine kleine Karte, ob hier Wolken stehen können
//   · Land liegt richtig davor und dahinter, ohne dass die Wolken seine Tiefe kennen müssten: Sie hinterlassen, wo sie
//     anfangen und aufhören, und jedes Material nimmt sich seinen Teil (terraCloudVeil in atmosphere.js). So ragen
//     Berge aus dem Nebelmeer.
//
// Echt ist, wie viele Wolken es sind, ob sie regnen und woher der Wind kommt (Wetterdienst). Ihre Gestalt ist erzeugt.

import * as THREE from '../../../vendor/three.min.js';
import { atmo } from '../atmosphere.js';
import { FULL_VERT, MARCH, RESOLVE, SHADOW } from './shaders.js';

const SHADOW_SIZE = 256, SHADOW_WIDTH = 22000;
const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FULL_VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
const lerp = (a, b, k) => a + (b - a) * k;

/** Rauschfelder rechnen: im Worker, sonst im Hauptthread. */
function makeNoise() {
  return new Promise((resolve) => {
    const here = async () => { const m = await import('./noise.js'); resolve(m.buildCloudNoise()); };
    try {
      const w = new Worker(new URL('./noise-worker.js', import.meta.url), { type: 'module' });
      const timer = setTimeout(() => { w.terminate(); here(); }, 9000);
      w.onmessage = (e) => { clearTimeout(timer); w.terminate(); resolve(e.data); };
      w.onerror = () => { clearTimeout(timer); w.terminate(); here(); };
      w.postMessage({ size: 64, mapSize: 256 });
    } catch { here(); }
  });
}

export class Clouds {
  constructor(renderer) {
    this.renderer = renderer;
    this.ready = false;
    this.enabled = false;
    this.options = { scale: 1 / 3, steps: 32, light: 4 };
    this.w = 0; this.h = 0;
    this.frame = 0; this._still = 0;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)));
    this.tri.frustumCulled = false;
    // Schicht, wie sie gerade ist (gleitet auf das Ziel zu, das die Umgebung vorgibt)
    this.layer = { base: 1500, top: 2600, cover: 0, dens: 0.03, deck: 0, sea: 0, storm: 0, cirrus: 0.3 };
    this.drift = new THREE.Vector2(0, 0);
    const v = (x) => ({ value: x });
    const shared = this.shared = {
      tShape: v(null), tMap: v(null), uLayer: v(new THREE.Vector4()), uKind: v(new THREE.Vector4()), uDrift: v(this.drift), uLightDir: v(new THREE.Vector3(0, 1, 0)),
      uProjInv: v(new THREE.Matrix4()), uCamW: v(new THREE.Matrix4()), uCamPos: v(new THREE.Vector3()),
    };
    this.m = {
      march: pass(MARCH(), {
        ...atmo, ...shared, uLightCol: v(new THREE.Vector3(1, 1, 1)), uAmbTop: v(new THREE.Vector3()), uAmbBase: v(new THREE.Vector3()), uGlow: v(new THREE.Vector3()),
        uFlash: v(new THREE.Vector4(0, 1, 0, 0)), uFrame: v(0), uGround: v(0), uFade: v(1), uReach: v(new THREE.Vector4(48000, 0.3, 32, 4)), uCirrusOff: v(new THREE.Vector2(7000, 3000)),
      }),
      resolve: pass(RESOLVE, { ...shared, tCur: v(null), tCurD: v(null), tHis: v(null), tHisD: v(null), uPrevVP: v(new THREE.Matrix4()), uTexel: v(new THREE.Vector2()), uBlend: v(1) }),
      shadow: pass(SHADOW(), { ...shared, uShP: v(new THREE.Vector4(0, 0, SHADOW_WIDTH, 0)) }),
    };
    this.shadowT = new THREE.WebGLRenderTarget(SHADOW_SIZE, SHADOW_SIZE, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.shadowT.texture.generateMipmaps = false;
    // Schicht am Himmel: legt das fertige Wolkenbild hinter das Land (nach Sternen und Sonne gezeichnet)
    this.mesh = new THREE.Mesh(this.tri.geometry, new THREE.ShaderMaterial({
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.9999, 1.0); }',
      fragmentShader: 'uniform sampler2D tCloud; uniform vec4 uCloudView;\nvoid main() { gl_FragColor = texture2D(tCloud, gl_FragCoord.xy * uCloudView.xy); }',
      uniforms: { tCloud: atmo.tCloud, uCloudView: atmo.uCloudView }, depthTest: false, depthWrite: false, toneMapped: false,
      // Der Alphakanal des Zwischenbilds trägt die Spiegelkraft (render/post.js) und bleibt unberührt
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    }));
    this.mesh.frustumCulled = false; this.mesh.visible = false;
    this._prevVP = new THREE.Matrix4(); this._valid = false; this._sh = { x: 1e9, z: 0, t: 99, key: '' };
  }

  /** @param {object|null} o { scale, steps, light } oder null = aus */
  async configure(o) {
    this.enabled = !!o;
    if (!o) { this._off(); return; }
    Object.assign(this.options, o);
    this.w = 0;
    if (!this._making) {
      this._making = makeNoise().then((n) => {
        const s = new THREE.Data3DTexture(n.shape, n.size, n.size, n.size);
        s.format = THREE.RGFormat; s.type = THREE.UnsignedByteType; s.unpackAlignment = 1;
        s.minFilter = THREE.LinearMipmapLinearFilter; s.magFilter = THREE.LinearFilter; s.wrapS = s.wrapT = s.wrapR = THREE.RepeatWrapping; s.generateMipmaps = true; s.needsUpdate = true;
        const m = new THREE.DataTexture(n.map, n.mapSize, n.mapSize, THREE.RGBAFormat, THREE.UnsignedByteType);
        m.minFilter = m.magFilter = THREE.LinearFilter; m.wrapS = m.wrapT = THREE.RepeatWrapping; m.generateMipmaps = false; m.needsUpdate = true;
        this.shared.tShape.value = s; this.shared.tMap.value = m;
        this.ready = true;
      }).catch((err) => console.info('[terra] Wolken mit Volumen nicht verfügbar:', err?.message || err));
    }
    await this._making;
  }

  /** Neues Formprogramm der Wolken (GLSL-Text mit gWolkeForm) – für GENESIS. Mit null zurück zur mitgelieferten Form. */
  setGene(source) {
    for (const [name, make] of [['march', MARCH], ['shadow', SHADOW]]) { const m = this.m[name]; m.fragmentShader = pass(make(source || undefined), {}).fragmentShader; m.needsUpdate = true; }
    this._valid = false; this._sh.key = '';
  }

  _off() { atmo.uCloudView.value.z = atmo.uCloudView.value.w = 0; atmo.uCloudShP.value.w = 0; this.mesh.visible = false; this._valid = false; }

  _targets(w, h) {
    const cw = Math.max(32, Math.round(w * this.options.scale)), ch = Math.max(32, Math.round(h * this.options.scale));
    if (cw === this.w && ch === this.h) return;
    this.w = cw; this.h = ch; this._valid = false;
    for (const t of [this.cur, this.hisA, this.hisB]) t?.dispose();
    const mk = () => {
      const t = new THREE.WebGLRenderTarget(cw, ch, { count: 2, type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      for (const x of t.textures) x.generateMipmaps = false;
      return t;
    };
    this.cur = mk(); this.hisA = mk(); this.hisB = mk();
    this.m.resolve.uniforms.uTexel.value.set(1 / cw, 1 / ch);
  }

  _draw(mat, target) { this.tri.material = mat; this.renderer.setRenderTarget(target); this.renderer.render(this.tri, this.cam); }

  /** Sofort auf das Ziel springen (Ankunft an einem Ort), statt hinüberzugleiten. */
  snap() { this._snap = true; }

  /**
   * Schicht dem Ziel nähern. Wechselt die Art (Quellwolken ↔ Nebelmeer), löst sich die alte erst auf.
   * @param {object} goal { base, top, cover, dens, deck, sea, storm, cirrus }
   */
  steer(dt, goal, wind) {
    const l = this.layer, k = this._snap ? 1 : 1 - Math.exp(-dt * 0.5), kindChange = (goal.sea > 0.5) !== (l.sea > 0.5);
    if (kindChange && !this._snap && l.dens > 0.0004) { l.dens = Math.max(0, l.dens - dt * 0.02); l.cirrus = lerp(l.cirrus, goal.cirrus, k); }
    else {
      if (kindChange) { l.sea = goal.sea; l.base = goal.base; l.top = goal.top; l.cover = goal.cover; l.deck = goal.deck; }
      for (const f of ['base', 'top', 'cover', 'dens', 'deck', 'storm', 'cirrus']) l[f] = lerp(l[f], goal[f], k);
    }
    this._snap = false;
    this.drift.x -= wind.x * dt; this.drift.y -= wind.z * dt;
  }

  /**
   * Wolken für dieses Bild rechnen – vor dem Zeichnen der Welt aufrufen.
   * @param {object} o { camera, width, height (Zeichenpuffer), lightDir, lightCol, ambTop, ambBase, glow, flash, ground, fade, shadow, time }
   */
  render(o) {
    if (!this.enabled || !this.ready) { this._off(); return false; }
    const R = this.renderer, l = this.layer, S = this.shared, u = this.m.march.uniforms, cam = o.camera;
    const visible = o.fade > 0.003 && (l.cover * l.dens > 1e-5 || l.cirrus > 0.02);
    atmo.uCloudView.value.set(1 / o.width, 1 / o.height, visible ? 1 : 0, visible && cam.position.y > l.base - 5 && l.dens > 0 ? 1 : 0);
    this.mesh.visible = visible;
    if (!visible) { atmo.uCloudShP.value.w = 0; this._valid = false; return false; }
    this._targets(o.outW || o.width, o.outH || o.height);
    this.frame = (this.frame + 1) % 1024;

    S.uLayer.value.set(l.base, l.top, l.cover, l.dens); S.uKind.value.set(l.deck, l.sea > 0.5 ? 1 : 0, l.storm, o.time);
    S.uLightDir.value.copy(o.lightDir);
    S.uProjInv.value.copy(cam.projectionMatrixInverse); S.uCamW.value.copy(cam.matrixWorld); S.uCamPos.value.copy(cam.position);
    u.uLightCol.value.copy(o.lightCol); u.uAmbTop.value.copy(o.ambTop); u.uAmbBase.value.copy(o.ambBase); u.uGlow.value.copy(o.glow); u.uFlash.value.copy(o.flash);
    u.uFrame.value = this.frame; u.uGround.value = o.ground; u.uFade.value = o.fade;
    u.uReach.value.set(cam.position.y > l.top ? 90000 : 48000, l.cirrus, this.options.steps, this.options.light);

    const prevT = R.getRenderTarget(), auto = R.shadowMap.autoUpdate, needs = R.shadowMap.needsUpdate;
    R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = false;
    this._draw(this.m.march, this.cur);
    const r = this.m.resolve.uniforms;
    r.tCur.value = this.cur.textures[0]; r.tCurD.value = this.cur.textures[1]; r.tHis.value = this.hisA.textures[0]; r.tHisD.value = this.hisA.textures[1];
    r.uPrevVP.value.copy(this._prevVP); r.uBlend.value = this._valid ? 0.1 : 1;
    this._draw(this.m.resolve, this.hisB);
    [this.hisA, this.hisB] = [this.hisB, this.hisA];
    this._prevVP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this._valid = true;
    atmo.tCloud.value = this.hisA.textures[0]; atmo.tCloudD.value = this.hisA.textures[1];

    // Schatten auf dem Land: nur alle paar Bilder neu – Wolken ziehen langsam
    const sh = this._sh, shade = l.sea > 0.5 ? 0 : o.shadow * Math.min(1, l.dens / 0.012);
    sh.t += o.dt;
    if (shade > 0.01) {
      const cell = SHADOW_WIDTH / SHADOW_SIZE * 8, cx = Math.round(cam.position.x / cell) * cell, cz = Math.round(cam.position.z / cell) * cell;
      if (sh.t > 0.6 || Math.abs(cx - sh.x) > SHADOW_WIDTH * 0.12 || Math.abs(cz - sh.z) > SHADOW_WIDTH * 0.12) {
        sh.t = 0; sh.x = cx; sh.z = cz;
        this.m.shadow.uniforms.uShP.value.set(cx, cz, SHADOW_WIDTH, 0);
        this._draw(this.m.shadow, this.shadowT);
      }
      atmo.tCloudSh.value = this.shadowT.texture; atmo.uCloudFloor.value = l.base;
      atmo.uCloudShP.value.set(sh.x, sh.z, 1 / SHADOW_WIDTH, shade);
    } else atmo.uCloudShP.value.w = 0;
    R.setRenderTarget(prevT);
    R.shadowMap.autoUpdate = auto; R.shadowMap.needsUpdate = needs;
    return true;
  }
}
