// Avatar – die verbindliche Schnittstelle für alle, die eine Figur brauchen (Welt, Kosmos, Passanten).
//
//   const avatar = await createAvatar({ suit: 'earth' | 'space', scene: 'world' | 'cosmos', look, quality });
//   scene.add(avatar.root);
//   avatar.update(dt, { mode, speed, vertical, thrust, turn, night });
//
//   root      THREE.Object3D; lokale Achsen +Y oben, +Z vorn, 1 Einheit = 1 m.
//             Ursprung: 'earth' an den Füßen, 'space' in der Körpermitte.
//   update    state = {
//               mode:     'idle' | 'walk' | 'run' | 'air' | 'jet' | 'space'   ('glide' gilt als 'jet')
//               speed:    Tempo in m/s (am Boden und im Flug waagrecht; im All beliebig)
//               vertical: Steigen (+) / Sinken (−) in m/s
//               thrust:   Schub 0…1 – oder { x, y, z } in Körperachsen (im All: wohin beschleunigt wird)
//               turn:     Drehrate in rad/s, positiv = Rechtskurve
//               night:    0 (Tag) … 1 (Nacht)
//               agl:      (optional) Höhe der Füße über dem Boden in m – für Staub, Lichtschein, Landehaltung
//               landing:  (optional) true, solange gelandet werden soll
//             }
//             Fehlt thrust, schätzt die Figur den Schub selbst aus Steigen und Beschleunigung.
//   setLook   { figure, cloak (Akzentfarbe), name } – siehe figures.js
//   height    Körpergröße in m
//   dispose   gibt frei, was nur dieser Figur gehört (Geteiltes bleibt)
//
// Die Figur erscheint sofort: zuerst eine schlichte Ersatzfigur, und sobald das Modell aus der
// Bibliothek geladen ist, der Mensch. Das zurückgegebene Promise wartet auf diesen Moment;
// wer nicht warten will, nimmt createAvatarNow() und bekommt dieselbe Figur ohne Wartezeit
// (.ready meldet das Laden). scene: 'world' → Materialien tragen den Dunst der Welt;
// 'cosmos' → gewöhnliche Standard-Materialien für eine Szene mit eigenem Licht und Umgebung.

import * as THREE from '../../vendor/three.min.js';
import { isPBR } from '../render/materials.js';
import { clamp } from '../core/math.js';
import { normalizeLook, DEFAULT_LOOK, FIGURES, CROWD_FIGURES, ACCENT_COLORS, figureById, kleiderVon, planVon } from './figures.js';
import { loadFigure, instantiate, availableFigures } from './human.js';
import { createMannequin } from './mannequin.js';
import { fitPack } from './fit.js';
import { buildPackGeometry, createJetpack, createGroundFx, strapMaterial, DEFAULT_FIT } from './jetpack.js';
import { createSpaceSuit } from './spacesuit.js';
import { createWesen } from './wesen.js';

export { DEFAULT_LOOK, FIGURES, ACCENT_COLORS, figureById, availableFigures, normalizeLook };

let walkers = 0;
/**
 * Passant: dieselben Menschen, so leicht wie möglich – kleine Texturen, kein Jetpack, kein Gesicht,
 * ohne Schatten (shadow: true schaltet ihn ein und verdoppelt die Zeichenaufrufe). Drei Zeichenaufrufe
 * je Figur; Geometrie, Materialien und Bewegungen sind geteilt.
 *   const p = createPedestrian({ quality, figure?: 'human-f2', seed?: 7, shadow?: false });
 *   scene.add(p.root); p.update(dt, { speed: 1.3, turn: 0 });       // steht bei speed 0, sonst geht/läuft sie
 * Achsen wie bei createAvatar (+Y oben, +Z vorn, Ursprung an den Füßen). Ohne figure wechselt die Figur reihum.
 * @returns {{ root, update(dt, state), dispose(), height, ready }}
 */
export function createPedestrian({ scene = 'world', quality, figure, seed, shadow = false } = {}) {
  const id = figure || CROWD_FIGURES[(seed ?? walkers++) % CROWD_FIGURES.length].id;
  const a = createAvatarNow({ suit: 'earth', scene, quality, remote: true, jetpack: false, shadow, face: false, look: { figure: id } });
  // ohne Bibliothek gibt es keine Passanten (die Ersatzfigur ist ein Pilot mit Helm – kein Passant)
  a.root.visible = false;
  a.ready.then(() => { a.root.visible = !!a.figure && !a.figure.mannequin; });
  const st = { mode: 'idle', speed: 0, turn: 0, night: 0 };
  const update = a.update;
  a.update = (dt, s = {}) => { st.speed = s.speed || 0; st.turn = s.turn || 0; st.night = s.night || 0; st.mode = st.speed < 0.12 ? 'idle' : st.speed < 2.1 ? 'walk' : 'run'; update(dt, st); };
  return a;
}

/** Körpermitte über den Füßen: um diesen Punkt neigt sich die Figur im Flug. */
const PIVOT = 0.98;
let standInPack = null;

/**
 * @param {object} o { suit = 'earth', scene = 'world', look, quality = 'low' | 'medium' | 'high', remote = false }
 *   remote: fremde Figur – leichtere Texturen, kein Staub
 * @returns {Promise<object>} die Figur – erfüllt, sobald das Modell (oder endgültig der Ersatz) steht
 */
export async function createAvatar(o = {}) {
  const avatar = createAvatarNow(o);
  await avatar.ready;
  return avatar;
}

/** Wie createAvatar, aber sofort: .ready meldet, wann das Modell da ist. */
export function createAvatarNow({ suit = 'earth', scene = 'world', look, quality, remote = false, jetpack = true, lazy = false, shadow = true, face = true } = {}) {
  quality = quality || (isPBR() ? 'medium' : 'low');
  const earth = suit !== 'space', plan = earth && planVon(look?.figure || look?.fig);
  if (plan) return createWesen({ plan, kleider: kleiderVon(look), gross: look.gross, scene, quality, remote, shadow, look, akzent: true });       // Gestalt aus dem Baukasten
  if (!earth) return spaceAvatar({ scene, look, quality });
  const root = new THREE.Group();
  root.name = 'avatar';
  const tilt = new THREE.Group(), body = new THREE.Group();
  tilt.position.y = earth ? PIVOT : 0; body.position.y = -PIVOT;
  root.add(tilt); tilt.add(body);

  const self = {
    root, height: 1.75, suit, scene, quality, look: normalizeLook(look || DEFAULT_LOOK),
    figure: null, pack: null, harness: null, ground: null, ready: null, disposed: false, loaded: false,
    /** Schub, wie er gerade zu sehen und zu hören ist (0…1, mit Hochlauf). */
    thrust: 0,

    update(dt, state = {}) {
      const fig = self.figure;
      if (!fig) return;
      const out = fig.animator.update(dt, state);
      tilt.rotation.set(out.pitch, 0, out.roll);
      fig.face?.update(dt);
      const night = state.night || 0;
      fig.materials?.setNight?.(night, state.lamp || 0, state.lampWhite ?? 0.3);
      if (self.pack) {
        const flying = state.mode === 'jet' || state.mode === 'glide';
        let want = 0;
        if (typeof state.thrust === 'number') want = state.thrust;
        else if (state.thrust) want = Math.min(1, Math.hypot(state.thrust.x || 0, state.thrust.y || 0, state.thrust.z || 0));
        else if (flying) want = clamp(0.44 + (state.vertical || 0) * 0.05 + Math.abs(fig.animator.accel) * 0.022 + Math.min(0.25, (state.speed || 0) * 0.004), 0.14, 1);
        self.thrust = self.pack.update(dt, want, night);
        // Am Boden: Staub unter den Düsen, nachts Lichtschein der Flammen und der Brustlampe.
        // Fremde Figuren und Stufe "low" bekommen nur das Licht, keinen Staub.
        if (state.agl !== undefined && root.parent) {
          if (!self.ground) self.ground = createGroundFx({ quality: remote ? 'low' : quality, blob: quality === 'low' });
          if (self.ground.object.parent !== root.parent) root.parent.add(self.ground.object);
          const ry = root.rotation.y;
          self.ground.update(dt, { x: root.position.x, y: root.position.y, z: root.position.z, fx: Math.sin(ry), fz: Math.cos(ry), agl: state.agl, thrust: self.thrust, night });
        }
      }
    },

    setLook(next) {
      const before = self.look;
      self.look = normalizeLook({ ...before, ...next });
      self.pack?.setAccent(self.look.cloak);
      if (self.figure?.meshes?.glass) self.figure.meshes.glass.visible = self.look.shades !== false;
      if (self.look.figure !== before.figure && started) self.ready = load();
    },

    /** Laden anstoßen (nur nötig mit lazy: true – sonst beginnt es sofort). */
    start() { if (!started) { started = true; self.ready = load(); } return self.ready; },

    dispose() {
      self.disposed = true;
      clear();
      self.ground?.dispose();
      root.parent?.remove(root);
    },
  };

  function clear() {
    if (self.pack) { self.pack.dispose(); self.pack = null; }
    if (self.harness) { self.harness.parent?.remove(self.harness); self.harness = null; }
    if (self.figure) {
      body.remove(self.figure.object);
      // Jede Instanz hat ihr eigenes Skelett (samt Knochen-Textur auf der GPU) – das geht mit ihr
      const done = new Set();
      self.figure.object.traverse((o) => { if (o.isSkinnedMesh && !done.has(o.skeleton)) { done.add(o.skeleton); o.skeleton.dispose(); } }); self.figure.frei?.();
      self.figure = null;
    }
  }

  /** Figur einsetzen und – auf der Erde – das Jetpack anlegen. */
  function mount(fig, fit, packGeo) {
    const carry = self.figure?.animator;
    clear();
    body.add(fig.object);
    self.figure = fig;
    if (fig.meshes?.glass) fig.meshes.glass.visible = self.look.shades !== false;
    self.height = fig.height || self.height;
    if (carry) { const a = fig.animator; a.fly = carry.fly; a.air = carry.air; a.pitch = carry.pitch; a.roll = carry.roll; a.phase = carry.phase; a.speed = carry.speed; a.wasGround = carry.wasGround; }
    if (!earth || !jetpack || !packGeo) return;
    const pack = createJetpack({ geometry: packGeo, scene, quality, accent: self.look.cloak });
    // Das Gerät hängt starr am oberen Rücken. Seine Maße stehen in Körperachsen der Bind-Pose –
    // die Inverse der Bind-Matrix des Knochens rechnet sie in dessen Raum um.
    const spine = fig.bone('Bip01_Spine2');
    const holder = new THREE.Group();
    holder.matrixAutoUpdate = false;
    const skel = fig.meshes?.body?.skeleton;
    if (skel) holder.matrix.copy(skel.boneInverses[skel.bones.indexOf(spine)]);
    else { spine.updateWorldMatrix(true, false); fig.object.updateWorldMatrix(true, false); holder.matrix.copy(spine.matrixWorld).invert().multiply(fig.object.matrixWorld); }
    holder.add(pack.object);
    spine.add(holder);
    self.pack = pack;
    if (fit?.harness && skel) {
      const h = new THREE.SkinnedMesh(fit.harness, strapMaterial(scene, quality));
      h.bind(skel, fig.meshes.body.bindMatrix);
      h.castShadow = false; h.frustumCulled = false;
      fig.meshes.body.parent.add(h);
      self.harness = h;
    }
  }

  // sofort: die Ersatzfigur
  if (earth) {
    standInPack ||= buildPackGeometry(DEFAULT_FIT);
    mount(createMannequin({ scene, quality }), null, jetpack ? standInPack : null);
  }

  async function load() {
    const id = self.look.figure;
    try {
      const level = quality === 'low' ? 'low' : remote ? 'lite' : 'full';
      const tpl = await loadFigure(id, level !== 'full');            // leichtes Modell zu den kleinen Texturen
      if (self.disposed || self.look.figure !== id) return self;
      if (!tpl) { self.loaded = true; return self; }                 // keine Bibliothek: die Ersatzfigur bleibt
      let fit = null, geo = null;
      if (earth && jetpack) { fit = fitPack(tpl); geo = tpl.packGeometry ||= buildPackGeometry(fit); }
      const fig = instantiate(tpl, { scene, level, msaa: quality !== 'low', cull: remote ? undefined : false, geometries: fit?.squashed, shadow, face });
      fig.height = tpl.height;
      await fig.materials.ready;
      if (self.disposed || self.look.figure !== id) return self;
      mount(fig, fit, geo);
    } catch (err) {
      // Ein Modell, das sich nicht aufstellen lässt, darf die Welt nicht anhalten – es bleibt beim Ersatz.
      console.info('[terra] Figur nicht aufgestellt:', id, err?.message || err);
    }
    self.loaded = true;
    return self;
  }
  let started = !lazy;
  self.ready = lazy ? Promise.resolve(self) : load();
  return self;
}

/** Die Figur im Raumanzug: starres Modell (NASA-EMU mit Manövriereinheit), Ursprung in der Körpermitte. */
function spaceAvatar({ scene, look, quality }) {
  const root = new THREE.Group();
  root.name = 'avatar';
  const self = { root, height: 2.0, suit: 'space', scene, quality, look: normalizeLook(look || DEFAULT_LOOK), figure: null, thrust: 0, disposed: false, loaded: false };
  const suit = createSpaceSuit({ scene, quality, accent: self.look.cloak });
  root.add(suit.object);
  self.spacesuit = suit;
  self.update = (dt, state = {}) => {
    suit.update(dt, state);
    const th = state.thrust;
    self.thrust = typeof th === 'number' ? th : th ? Math.min(1, Math.hypot(th.x || 0, th.y || 0, th.z || 0)) : 0;
  };
  self.setLook = (next) => { self.look = normalizeLook({ ...self.look, ...next }); suit.setAccent(self.look.cloak); };
  /** Umgebung, die das Visier spiegelt (sonst die der Szene, ersatzweise ein erzeugter Sternenraum). */
  self.setEnvironment = (texture) => suit.setEnvironment(texture);
  self.start = () => self.ready;
  self.dispose = () => { self.disposed = true; suit.dispose(); root.parent?.remove(root); };
  self.ready = suit.ready.then(() => { self.loaded = true; return self; });
  return self;
}
