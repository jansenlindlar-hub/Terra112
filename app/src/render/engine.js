// Engine – alles, was mit dem Zeichnen zu tun hat und sonst niemanden etwas
// angeht: Renderer, Kamera, Licht, Schatten, Himmel, Umgebungslicht und die
// Nachbearbeitung (siehe post.js).
//
// Ein Bild entsteht in einem einzigen Durchlauf mit zwei Tiefenbereichen:
//   Himmel → Sterne → Wolken → Fernsicht (eigene Projektion, 40 m … 400 km)
//   → Tiefenpuffer löschen → Nahbereich (0,35 m … Horizont)
// So liegt nahes Gelände immer über der groben Fernsicht, und beide nutzen
// ihre Tiefengenauigkeit voll. Danach folgen Bloom, Verdeckung, Filmkurve.

import * as THREE from '../../vendor/three.min.js';
import { Sky } from './sky.js';
import { SkyLut } from './atmos/sky-lut.js';
import { Clouds } from './clouds/clouds.js';
import { PostFX } from './post.js';
import { Vorwaermer, nachzug } from './vorwaermen.js';
import { Schnitt, vorneZuerst } from './schnitt.js';
import { BEWUCHS, TIERS, TOUCH_HIGH, TOUCH_MAX, MAX, isTouchDevice, detectTier, ResolutionGovernor } from '../core/quality.js';
import { Zaun } from './zaun.js';
import { bus } from '../core/events.js';
import { Speicherbuch } from '../core/speicherbuch.js';
import { atmo } from './atmosphere.js';

export const LAYER_NEAR = 0;
export const LAYER_FAR = 1;
/** Zeichenreihenfolge der Fernsicht-Objekte (alles unter ORDER_SPLIT liegt "hinten"). */
export const ORDER_FAR = -900;
const ORDER_SPLIT = -500;

/** Projektion der Fernsicht; von allen Fernsicht-Materialien geteilt. */
export const farView = { uFarProj: { value: new THREE.Matrix4() } };

const DEFAULT_LOOK = { exposure: 1, bloom: 0.1, threshold: 1, sat: 1.05, contrast: 1.04, vignette: 0.2, grain: 0.016 };

/**
 * Schattenkarte wie in three (PCF: Tiefenbild mit Vergleich), aber ohne Farbe und mit 16 Bit Tiefe: bei 2048 Punkten 8 statt 32 MB je Karte.
 * Die Farbe liest niemand, three legt sie trotzdem an; sie wird gleich wieder abgehängt. 16 Bit sind hier fein genug: Die weite Karte reicht 4 km tief,
 * ein Schritt sind 6 cm bei 1,6 m Abstand gegen Streifen; die enge 1,5 km, ein Schritt 2,3 cm bei 9 cm Abstand.
 */
function shadowTarget(renderer, size) {
  const t = new THREE.WebGLRenderTarget(size, size, { format: THREE.RedFormat, type: THREE.UnsignedByteType }), d = (t.depthTexture = new THREE.DepthTexture(size, size, isTouchDevice() ? THREE.UnsignedShortType : THREE.UnsignedIntType));
  d.format = THREE.DepthFormat; d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
  const was = renderer.getRenderTarget(); renderer.setRenderTarget(t); renderer.clear(true, true, false); ohneFarbe(renderer, t); renderer.setRenderTarget(was); return t;      // leer heißt: nirgends Schatten, bis zum ersten Mal gezeichnet wird
}
/** Hängt die Farbe eines Ziels ab, in dem nur die Tiefe zählt, und gibt ihren Speicher frei. Die Grafikkarte zeichnet solche Bilder auch schneller */
function ohneFarbe(renderer, t) {
  const gl = renderer.getContext(), P = renderer.properties.get(t.texture), F = renderer.properties.get(t), alt = P.__webglTexture; if (!alt || !F.__webglFramebuffer) return;
  renderer.state.bindFramebuffer(gl.FRAMEBUFFER, F.__webglFramebuffer); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, alt, 0); return; }
  const leer = gl.createTexture(); renderer.state.bindTexture(gl.TEXTURE_2D, leer); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, 1, 1); renderer.state.unbindTexture(); gl.deleteTexture(alt); P.__webglTexture = leer;      // ein Punkt als Platzhalter: three räumt ihn beim Auflösen weg
}

const WEISS = new THREE.Color(1, 1, 1), LEINWAND = 'terra.leinwand';
const vollLeinwand = () => { try { return sessionStorage.getItem(LEINWAND) === 'voll'; } catch { return true; } };
export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    // Auf Telefonen entsteht das Bild immer in eigenen Zwischenbildern; auf die Leinwand kommt nur das fertige. Kantenglättung und Tiefe der Leinwand
    // wären dort bei vollem Bildschirm weit über 50 MB, die nie jemand sieht. Kann ein Gerät keine Zwischenbilder mit Gleitkomma, startet die Seite einmal neu und bekommt sie
    this.schlank = isTouchDevice() && !vollLeinwand();
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !this.schlank, depth: !this.schlank, powerPreference: 'high-performance', alpha: false });
    this.buch = new Speicherbuch(this.renderer.getContext());       // zählt mit, was auf der Grafikkarte liegt
    this.zaun = new Zaun(this.renderer.getContext());               // und misst, wie lange sie an einem Bild rechnet
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.autoClear = false; this.renderer.setOpaqueSort(vorneZuerst); this.schnitt = new Schnitt(this);          // Verdecktes nicht mitrechnen (schnitt.js)
    // Nimmt das Gerät den Grafik-Kontext weg (Speichermangel, Wechsel der App), meldet die Engine das
    // weiter. three.js zeichnet bis zur Rückkehr nichts; app.js entscheidet, wie es weitergeht.
    this.contextLost = false;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.contextLost = true; bus.emit('gfx:lost'); });
    canvas.addEventListener('webglcontextrestored', () => { this.contextLost = false; bus.emit('gfx:restored'); });
    this.renderer.shadowMap.autoUpdate = false;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, 1, 0.5, 400000);
    this.camera.layers.enable(LAYER_FAR);
    this._farCam = new THREE.PerspectiveCamera();

    this.post = new PostFX(this.renderer);
    if (this.schlank && !this.post.supported) { try { sessionStorage.setItem(LEINWAND, 'voll'); location.reload(); } catch { /* dann eben ohne Tiefe */ } }
    this.usePost = false;

    this.sky = new Sky();
    this.sky.setLayer(LAYER_FAR);
    this.scene.add(this.sky.group);
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    // Kantenlänge des Rundumbilds für das Umgebungslicht. three rechnet mindestens 256 Punkte je Würfelseite; der Himmel hat aber
    // keine scharfen Kanten, auf dem Telefon genügen 128. Das kostet weniger als die Hälfte und damit kein ausgelassenes Bild mehr
    { const g = this.pmrem; g._setSize = (n) => { g._cubeSize = n; }; this.envSize = isTouchDevice() ? 128 : 256; }
    this.envTarget = null;
    this._envDirty = true;
    this._envAge = 0;

    // Trenner zwischen Fernsicht und Nahbereich: löscht mitten im Bild die Tiefe.
    const split = new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)),
      new THREE.MeshBasicMaterial({ colorWrite: false, depthTest: false, depthWrite: false }),
    );
    split.frustumCulled = false;
    split.renderOrder = ORDER_SPLIT;
    split.layers.set(LAYER_FAR);
    split.onBeforeRender = (renderer) => { renderer.state.buffers.depth.setMask(true); renderer.clearDepth(); this._vl?.male(renderer, this.camera); };          // danach beginnt der Nahbereich: Hier legt eine Vorlage (infinity/bild/vorlage.js) ihre Farbe und Tiefe vor
    this.scene.add(split);

    this.hemiLight = new THREE.HemisphereLight(0xb9d0f0, 0x615b52, 1.1);
    this.hemiLight.layers.enableAll();
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffffff, 3);
    this.sunLight.layers.enableAll();
    this.scene.add(this.sunLight, this.sunLight.target);

    // Nahschatten (Fassung 7): eine zweite, enge Schattenkarte um die Figur. Dieses Licht leuchtet nicht
    // (Stärke 0) – es stellt nur seine Schattenkarte, die der gemeinsame Shader-Patch (atmosphere.js) in das
    // Sonnenlicht einrechnet. So werfen auch Stuhlbeine, Geländer und Menschen scharfe Schatten, während die
    // weite Karte wie bisher ganze Straßenzüge abdeckt.
    this.nearLight = new THREE.DirectionalLight(0x000000, 0);
    this.nearLight.layers.enableAll();
    this.nearLight.visible = false;
    this.scene.add(this.nearLight, this.nearLight.target);

    this.skyLut = null;      // gerechnete Lufthülle (ab Stufe medium), siehe render/atmos
    this.phys = false;
    this.clouds = null;      // Wolken mit Volumen, siehe render/clouds
    this.cloudState = null;  // Licht und Schicht dafür – trägt world/environment.js ein
    this.tierId = 'medium';
    this.level = 'medium';   // Stufe wie im Menü gewählt; nur auf Telefonen bei „Hoch“ anders als tierId (siehe setQuality)
    this.tier = TIERS.medium;
    this.governor = new ResolutionGovernor(this.tier);
    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this._frame = 0;
    this._v = { right: new THREE.Vector3(), up: new THREE.Vector3(), target: new THREE.Vector3(), sun: new THREE.Vector3() };
    this._sun = { x: 0.5, y: 0.5, strength: 0 };

    this.resize = this.resize.bind(this);
    addEventListener('resize', this.resize);
    globalThis.visualViewport?.addEventListener('resize', this.resize);
  }

  /** Stufe 'auto' | 'low' | 'medium' | 'high' | 'max' („Höchste“: 'high' mit allem, was das Gerät hergibt). sparsam: nach mehreren Abbrüchen an einem Tag ein etwas kleineres Bildgedächtnis (core/guard.js) */
  setQuality(id, sparsam = this.sparsam || false) {
    this.hoechste = id === 'max'; this.sparsam = sparsam; if (this.hoechste) id = 'high';
    const wanted = id === 'auto' || !TIERS[id] ? detectTier(this.renderer) : id;
    const gentle = wanted === 'high' && isTouchDevice();
    // level: die Stufe, wie sie gemeint ist ('high' auch auf dem Telefon) – damit rechnet der Absturzschutz (core/guard.js).
    // tierId: Kennung, nach der die Bibliotheken ihre Größen wählen; Telefon-„Hoch“ bleibt dort 'medium'.
    this.level = wanted;
    this.tierId = gentle ? 'medium' : wanted;
    this.tier = gentle ? (this.hoechste ? TOUCH_MAX : TOUCH_HIGH) : this.hoechste ? MAX : TIERS[this.tierId];
    if (sparsam && gentle) this.tier = { ...this.tier, pixelRatio: 2.5, ged: 2 };
    const temporal = !!this.tier.post && this.post.supported && !!this.tier.inner;
    this.governor.setTier(this.tier, temporal);
    this.renderer.setPixelRatio(temporal ? this.governor.out : this.governor.ratio);
    const size = this.tier.shadows;
    this.renderer.shadowMap.enabled = size > 0;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    const light = this.sunLight;
    light.castShadow = size > 0;
    if (size > 0) {
      light.shadow.mapSize.set(size, size);
      light.shadow.map?.dispose();
      light.shadow.map = shadowTarget(this.renderer, size); light.shadow.camera.updateProjectionMatrix();
      light.shadow.bias = -0.0004;
      light.shadow.normalBias = 0.35;
      light.shadow.autoUpdate = false;
    }
    const nearSize = size > 0 ? (this.tier.nearShadows || 0) : 0;
    const near = this.nearLight;
    near.visible = nearSize > 0;
    near.castShadow = nearSize > 0;
    if (nearSize > 0) {
      near.shadow.mapSize.set(nearSize, nearSize);
      near.shadow.map?.dispose();
      near.shadow.map = shadowTarget(this.renderer, nearSize); near.shadow.camera.updateProjectionMatrix();
      near.shadow.bias = -0.00006;      // Tiefenbereich 1500 m → rund 9 cm
      near.shadow.normalBias = 0.035;
      near.shadow.radius = 1.6;
      near.shadow.autoUpdate = false;
    }
    atmo.uNearSh.value = 0;
    // Nachbearbeitung: braucht Gleitkomma-Bildpuffer; sonst zeichnet three.js direkt mit Filmkurve.
    this.usePost = (!!this.tier.post || this.schlank) && this.post.supported;
    this.renderer.toneMapping = this.usePost ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
    this.post.configure({
      msaa: this.tier.msaa || (this.tier.post ? 0 : 2), ssao: !!this.tier.ssao, rays: this.tier.rays !== false, fringe: this.tier.id === 'high',
      temporal: temporal ? this.governor.max / this.governor.ged : 0, ged: this.governor.ged / this.governor.out, ssr: temporal ? this.tier.ssr || 0 : 0, aoSamples: this.tier.aoSamples || 10,
    });
    this.post.setScale(temporal ? this.governor.ratio / this.governor.ged : 1);
    atmo.uMirror.value = temporal && this.tier.ssr ? 1 : 0;
    // Gerechnete Lufthülle: ab der Kino-Pipeline. Die einfache Stufe behält die Streuformel und die gemalte Dämmerung.
    this.phys = this.usePost && !!this.tier.ibl;
    if (this.phys && !this.skyLut) { this.skyLut = new SkyLut(this.renderer); atmo.tSkyView.value = this.skyLut.target.texture; atmo.uSkyH.value = this.skyLut.horizon; }
    atmo.uSkyP.value.y = this.phys ? 1 : 0;
    const vol = this.phys ? this.tier.clouds : null;
    if (vol && !this.clouds) this.clouds = new Clouds(this.renderer);
    this.clouds?.configure(vol);
    if (!this.tier.ibl) { this.scene.environment = null; this.envTarget?.dispose(); this.envTarget = null; }
    this._envDirty = true;
    this.resize();
    return this.tier;
  }

  get anisotropy() { return Math.min(this.tier.anisotropy, this.maxAnisotropy); }

  resize() {
    const w = this.fest?.w || this.canvas.clientWidth || innerWidth, h = this.fest?.h || this.canvas.clientHeight || innerHeight;     // fest: feste Bildgröße, während ein Film gesichert wird
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Hochformat braucht mehr vertikalen Blickwinkel, sonst wirkt die Welt eng.
    this.camera.fov = w >= h ? 58 : Math.min(82, 58 + (h / w - 1) * 22);
    this.camera.updateProjectionMatrix();
    this.width = w; this.height = h;
  }

  /** Filmanmutung (labor/film/kino.js) über dem Tageslicht von TERRA: Belichtung und Himmel bleiben, Farbe, Korn und Rand kommen dazu */
  _kinolook(a, k) { const b = (this._kl ||= {}); Object.assign(b, a, { vignette: k.vignette, grain: k.grain, sat: (a.sat ?? 1.05) * k.sat, contrast: Math.max(a.contrast ?? 1.04, k.contrast), halation: k.halation, bloom: (a.bloom ?? 0.1) + k.bloomPlus }); b.tint = (this._kt ||= new THREE.Color()).copy(a.tint || WEISS); b.tint.r *= k.tint[0]; b.tint.g *= k.tint[1]; b.tint.b *= k.tint[2]; b.shadowTint = (this._ks ||= new THREE.Color()); if (a.shadowTint) b.shadowTint.copy(a.shadowTint); else b.shadowTint.setRGB(0, 0, 0); b.shadowTint.r += k.schatten[0]; b.shadowTint.g += k.schatten[1]; b.shadowTint.b += k.schatten[2]; return b; }

  /** Tragen gerade Wolken mit Volumen den Himmel? */
  get volumeClouds() { return !!(this.clouds?.enabled && this.clouds.ready); }

  /** Der Himmel hat sich spürbar geändert → Umgebungslicht neu aufnehmen. */
  invalidateEnvironment() { this._envDirty = true; }

  /**
   * Umgebungslicht: der Himmel wird als Rundumbild aufgenommen und vorgefiltert.
   * Glas, Wasser, Lack und nasser Asphalt spiegeln damit den echten Himmel des Ortes.
   */
  _updateEnvironment(dt) {
    if (!this.tier.ibl) return;
    this._envAge += dt;
    if (!this._envDirty && this._envAge < 45) return;
    if (this._envAge < 1.5 && this.envTarget) return; // nicht öfter als nötig
    const r = this.renderer;
    const tm = r.toneMapping, auto = r.shadowMap.autoUpdate, needs = r.shadowMap.needsUpdate;
    r.toneMapping = THREE.NoToneMapping;
    r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false;
    const next = this.pmrem.fromScene(this.sky.envScene, 0, 1, 400, { size: this.envSize });
    r.toneMapping = tm; r.shadowMap.autoUpdate = auto; r.shadowMap.needsUpdate = needs;
    this.envTarget?.dispose();
    this.envTarget = next;
    this.scene.environment = next.texture;
    this._envDirty = false;
    this._envAge = 0;
  }

  /** Schattenkamera folgt dem Fokus und rastet auf Texel ein (kein Flimmern). */
  _placeShadow(light, size, focus, lightDir, extent, reach) {
    const v = this._v;
    if (!size) { light.position.copy(focus).addScaledVector(lightDir, 1000); light.target.position.copy(focus); return; }
    const cam = light.shadow.camera;
    if (cam.right !== extent || cam.far !== reach * 2) {
      cam.left = -extent; cam.right = extent; cam.top = extent; cam.bottom = -extent;
      cam.near = Math.min(10, reach * 0.01); cam.far = reach * 2;
      cam.updateProjectionMatrix();
    }
    const texel = (2 * extent) / size;
    v.right.set(0, 1, 0).cross(lightDir);
    if (v.right.lengthSq() < 1e-6) v.right.set(1, 0, 0);
    v.right.normalize();
    v.up.copy(lightDir).cross(v.right).normalize();
    const a = Math.round(focus.dot(v.right) / texel) * texel;
    const b = Math.round(focus.dot(v.up) / texel) * texel;
    const c = focus.dot(lightDir);
    v.target.set(0, 0, 0).addScaledVector(v.right, a).addScaledVector(v.up, b).addScaledVector(lightDir, c);
    light.target.position.copy(v.target);
    light.position.copy(v.target).addScaledVector(lightDir, reach);
    light.target.updateMatrixWorld();
  }

  /**
   * Braucht eine Weile niemand Schatten der Sonne – unter der Erde, unter dichten Wolken –, geben die beiden Karten ihren Speicher her (auf dem Telefon 40 MB) und
   * sind so lange vier Punkte groß. Zahl und Art der Lichter bleiben gleich, also muss kein Schattierer neu übersetzt werden.
   */
  _schattenkarten(noetig, dt) {
    this._ohneSchatten = noetig ? 0 : (this._ohneSchatten || 0) + dt; if (!noetig && this._ohneSchatten < 4) return;
    for (const [l, n] of [[this.sunLight, this.tier.shadows], [this.nearLight, this.tier.nearShadows]]) { const s = noetig ? n : 4; if (!n || !l.castShadow || !l.shadow.map || l.shadow.map.width === s) continue; l.shadow.map.dispose(); l.shadow.mapSize.set(s, s); l.shadow.map = shadowTarget(this.renderer, s); if (noetig) this._shadowDirty = true; }
  }

  _updateShadow(focus, lightDir, extent) {
    this._placeShadow(this.sunLight, this.tier.shadows, focus, lightDir, extent, 2000);
  }

  /** Wo steht die Sonne im Bild? Für die Lichtstrahlen. */
  _sunOnScreen(dir, strength) {
    const s = this._sun, v = this._v.sun;
    s.strength = 0;
    if (!dir || strength <= 0.01) return s;
    v.copy(dir).multiplyScalar(1e5).add(this.camera.position).applyMatrix4(this.camera.matrixWorldInverse);
    if (v.z > -1) return s; // hinter der Kamera
    v.applyMatrix4(this.camera.projectionMatrix);
    s.x = v.x * 0.5 + 0.5; s.y = v.y * 0.5 + 0.5;
    const off = Math.max(Math.abs(v.x), Math.abs(v.y));
    s.strength = strength * (1 - Math.min(1, Math.max(0, (off - 0.9) / 0.5)));
    return s;
  }

  /**
   * Zeichnet die Welt.
   * @param {object} p { focus, lightDir, shadowExtent, shadowStrength, agl, look, sunDir, rays, dt, time, fade }
   */
  renderWorld(p) {
    const r = this.renderer, cam = this.camera, A = globalThis.__auftakt; this._p = p;
    // Füllt der Auftakt den Schirm, sieht dieses Bild niemand: nur vorwärmen (vorwaermen.js). Erst wenn sein Licht alles überstrahlt,
    // wird ganz gezeichnet; bis der Vorhang fällt, haben sich Schatten, Belichtung und Bildgedächtnis gesetzt
    if (A?.deckt && !A.hand && A.hell < 0.55) { (this.vor || (this.vor = new Vorwaermer(this))).schritt(p); return; }
    if (this.vor) { const rest = this.vor.ende(); this.vor = null; nachzug(this, rest); this.cut(); this._shadowDirty = this._envDirty = true; this._envAge = 99; }
    this._frame++;
    this._updateEnvironment(p.dt || 0.016);
    this._updateShadow(p.focus, p.lightDir, p.shadowExtent ?? 260);
    const wantShadow = this.tier.shadows > 0 && (p.shadowStrength ?? 1) > 0.02;
    if (this.tier.shadows > 0) this._schattenkarten(wantShadow, p.dt || 0.016);

    cam.near = atmo.uDive.value.x > 0 ? Math.min(0.2, p.near ?? 1) : p.near ?? Math.max(0.35, Math.min((p.agl || 0) * 0.01, 12));          // beim Tauchen hängt der Spiegel nur 36 cm über dem Auge (world/dive.js): Am oberen Bildrand schnitte ihn sonst die nahe Ebene weg
    cam.far = p.far || 400000;   // aus großer Höhe reicht der Blick bis zum Horizont der Erdkugel
    cam.updateProjectionMatrix();
    const fc = this._farCam;
    fc.fov = cam.fov; fc.aspect = cam.aspect; fc.near = 40; fc.far = cam.far;
    fc.updateProjectionMatrix();
    farView.uFarProj.value.copy(fc.projectionMatrix);

    // Zwei Schattenkarten im Wechsel: die enge um die Figur jedes zweite Bild (bewegte Dinge sind nah), die weite jedes vierte; auf der hohen Stufe beide
    // in jedem Bild. Muss gespart werden (shadowEvery), wartet nur die weite länger: Der Schatten der Figur bleibt bei ihr. Im halben Takt zählt dasselbe je Sekunde,
    // also jedes Bild: Sonst käme der Schatten der Figur nur 15-mal je Sekunde nach
    const every = Math.max(1, Math.round((this.shadowEvery || (this.tierId === 'high' ? 1 : 2)) / (this.every > 1 ? 2 : 1))), dirty = !!this._shadowDirty;
    const nearOn = this.nearLight.castShadow && wantShadow && (p.nearExtent || 0) > 0;
    let farNow = false, nearNow = false;
    if (wantShadow && !nearOn) farNow = dirty || this._frame % every === 0;
    else if (wantShadow) { farNow = dirty || this._frame % (every * 2) === 0; nearNow = dirty || this._frame % Math.min(every, 2) === (every > 1 ? 1 : 0); }
    this.sunLight.shadow.needsUpdate = farNow;
    if (this.nearLight.castShadow) {
      if (nearNow) this._placeShadow(this.nearLight, this.tier.nearShadows, p.nearFocus || p.focus, p.lightDir, p.nearExtent, 750);
      this.nearLight.shadow.needsUpdate = nearNow;
      const target = nearOn ? 1 : 0;
      atmo.uNearSh.value += (target - atmo.uNearSh.value) * Math.min(1, (p.dt || 0.016) * 4);
    }
    r.shadowMap.needsUpdate = farNow || nearNow;
    this._shadowDirty = false;
    this.sky.uniforms.uPx.value = r.getPixelRatio() * (this.usePost ? this.post.scale * (this.post.temporal ? this.post.options.ged : 1) : 1);

    // Sprung der Kamera (Ankunft, Schnitt): Das Gedächtnis des Bildes gilt nicht mehr
    cam.updateMatrixWorld();
    if (this._lastCam && this._lastCam.distanceTo(cam.position) > Math.max(25, 900 * (p.dt || 0.016))) this.cut();
    (this._lastCam || (this._lastCam = new THREE.Vector3())).copy(cam.position);
    if (this.usePost) this.post._resize();

    // Unter Wasser gibt es keinen Himmel: Was nichts trifft, ist Wasser. Solange die Linse halb im Wasser steht, gehört er noch dazu; so
    // wechselt die Farbe des Grunds erst, wenn sie niemand mehr sieht, und das Bild behält sein Gedächtnis
    const unten = p.under && atmo.uLinie.value.z < 0.5 ? p.under : null;
    this.sky.group.visible = !unten;
    // Wolken mit Volumen zuerst: Himmel und Land lesen ihr fertiges Bild
    const cs = unten ? null : this.cloudState;
    if (this.clouds) {
      const buf = this._buf || (this._buf = new THREE.Vector2()); if (this.usePost) buf.set(this.post.w, this.post.h); else r.getDrawingBufferSize(buf);
      const on = !!cs && this.clouds.render({ ...cs, camera: cam, width: this.post.iw, height: this.post.ih, outW: buf.x, outH: buf.y, dt: p.dt || 0.016, time: p.time || 0 });
      this.sky.setVolumeClouds(this.clouds.mesh, this.clouds.enabled && this.clouds.ready && (on || !!cs));
      if (unten) atmo.uCloudView.value.w = 0;
    }

    this.klein?.vorher(r, this.scene);             // eine Welt in der Welt (infinity/kerbe.js): eigener Rahmen, eigene Einheit, über das große Bild gezeichnet
    const vl = this.vorlage && !this.klein && !unten && this.usePost ? this.vorlage : null; vl?.vorher(r, this.scene, cam, p);          // Ferne aus einer Vorlage (infinity/bild/vorlage.js)
    if (this.usePost) {
      const target = this.post.begin(cam, farView.uFarProj.value);
      atmo.uDither.value.set(this.post.frame % 64, this.post.temporal ? 1 : 0);
      r.setRenderTarget(target);
      if (unten) r.setClearColor(unten, 1);        // erst jetzt: three rechnet die Farbe für das gerade gesetzte Ziel um
      r.clear(true, true, true); this._vl = vl;
      if (this.klein?.ganz) { r.setClearColor(this.klein.ganz, 1); r.clear(true, true, true); } else r.render(this.scene, cam); this._vl = null; this.klein?.zeichne(r, cam);
      if (unten) r.setClearColor(0x000000, 1);
      this.post.end(cam);
      const K = this.kino, L0 = p.look || DEFAULT_LOOK, lk = K?.look ? this._kinolook(L0, K.look) : L0;
      this.post.render({ world: true, camera: this.klein ? this.klein.camera : cam, look: lk, fokus: K?.fokus || null, sun: this._sunOnScreen(p.sunDir, p.rays || 0), time: p.time || 0, dt: p.dt || 0.016, fade: p.fade || 0, fadeColor: p.fadeColor, mover: p.mover || null, groundY: atmo.uFogBase.value, wave: Math.min(1.6, 0.45 + 0.5 * atmo.uWind.value) });
    } else {
      r.setRenderTarget(null);
      if (unten) r.setClearColor(unten, 1);
      r.clear(true, true, true);
      if (this.klein?.ganz) { r.setClearColor(this.klein.ganz, 1); r.clear(true, true, true); } else r.render(this.scene, cam); this.klein?.zeichne(r, cam);
      if (unten) r.setClearColor(0x000000, 1);
    }
    this.zaun.bild(this.every > 1);
    atmo.uSee.value.y = atmo.uNass.value.z = 0;          // klares Wasser und nasser Saum gelten für dieses eine Bild; wer ein Meer hat, meldet es im nächsten neu (features/genesis/wasser.js)
  }

  /** Zeichnet eine eigenständige Szene (Globus, Kosmos) – mit Nachbearbeitung, aber ohne Verdeckung. */
  renderScene(scene, camera, p = {}) {
    const r = this.renderer;
    r.shadowMap.needsUpdate = false;
    if (this.usePost) {
      r.setRenderTarget(this.post.target);
      r.clear(true, true, true);
      r.render(scene, camera);
      this.post.render({ camera, look: p.look || DEFAULT_LOOK, sun: null, time: p.time || 0, fade: p.fade || 0, fadeColor: p.fadeColor, alpha: p.alpha });
    } else {
      r.setRenderTarget(null);
      r.clear(true, true, true);
      r.render(scene, camera);
    }
  }

  /** Ist hinter dem Vorhang alles vorgewärmt? (ohne Vorhang: immer) */
  get warm() { return !this.vor || this.vor.fertig; }

  requestShadowUpdate() { this._shadowDirty = true; }

  /** Harter Bildwechsel: Bild- und Wolkengedächtnis beginnen neu, die Belichtung springt mit. */
  cut() { this.post.cut(); if (this.clouds) this.clouds._valid = false; }

  /** Höhe des gezeichneten Bildes in Punkten (für Teilchen, die in Bildpunkten rechnen). */
  get renderHeight() { return this.usePost && this.post.ih ? this.post.ih : this.renderer.domElement.height; }

  /** Sichtweite des Bewuchses im Verhältnis zur Vorgabe der Stufe (1 = Vorgabe); danach richtet sich auch, was im Meer wächst und schwimmt */
  get weitblick() { return this.floraReach === undefined ? 1 : this.floraReach / BEWUCHS[this.level]; }

  /** Nimmt Unscheinbares und Fernes zurück, bevor die Auflösung sinkt (core/quality.js · ZUERST). f: 1 nichts … 0 alles, was geht. Nur Schrauben, die nichts neu übersetzen */
  _entlaste(f) {
    const T = this.tier, C = T.clouds, voll = f > 0.99, z = this.tierId === 'high' ? 1 : 2; this.shadowEvery = voll ? undefined : z + (f > 0.5 ? 1 : 2); this.floraReach = voll ? undefined : BEWUCHS[this.level] * (0.65 + 0.35 * f); this.treeReach = voll ? undefined : 0.65 + 0.35 * f;
    if (this.clouds && C) { const o = this.clouds.options; o.steps = Math.round(C.steps * (0.6 + 0.4 * f)); o.light = f > 0.5 ? C.light : Math.max(2, C.light - 1); }
  }

  /** Bildzeit melden; nimmt zurück oder gibt wieder frei, wenn nötig. */
  tick(dtMs) {
    if (this.steered) return;                 // GENESIS führt die Schrauben selbst (core/knobs.js)
    const vorher = this.governor.ratio, next = this.governor.sample(dtMs);
    if (next === null) return; this._entlaste(this.governor.fern); if (next === vorher) return;
    if (this.governor.temporal) { this.post.setScale(next / this.governor.ged); return; }   // nur der Ausschnitt ändert sich
    this.renderer.setPixelRatio(next); this.renderer.setSize(this.width, this.height, false);
  }
}
