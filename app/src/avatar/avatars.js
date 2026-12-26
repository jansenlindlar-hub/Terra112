// AvatarSystem – alle Figuren in der Welt, die eigene und die der anderen.
// Jede Figur hat einen Zustand in Erdkoordinaten; woher der kommt (eigene
// Steuerung, Netzwerk, Aufzeichnung), ist dem System gleich. Darum braucht
// späteres Multiplayer keinen Umbau: Es liefert nur weitere Zustände.
// Gezeichnet werden die Figuren von createAvatar (index.js): Mensch mit Jetpack.

import { createAvatarNow, DEFAULT_LOOK, normalizeLook } from './index.js';
import { createWesen } from './wesen.js';
import { KRAKE, WESEN } from './bauplan.js';
import { VERWORFENE } from './verworfene.js';
import { erfinde, kleiderVon, planVon } from './figures.js';
import { ruheFiguren } from './human.js';
import { hinweise } from './hinweise.js';
import { Umschau } from './umschau.js';
import * as THREE from '../../vendor/three.min.js';
import { damp, dampAngle, angleDelta } from '../core/math.js';
import { bus } from '../core/events.js';

/** Zustand des Spielers → Zustand der Figur (siehe index.js). 'glide' ist der Flug mit dem Jetpack. */
function modeOf(mode, speed) {
  if (mode === 'swim') return 'swim';
  if (mode === 'glide' || mode === 'jet') return 'jet';
  if (mode === 'air') return 'air';
  return speed < 0.12 ? 'idle' : speed < 2.1 ? 'walk' : 'run';
}

const istWesen = (look) => !!planVon(look?.figure || look?.fig);
const ARTEN = { ...WESEN, ...VERWORFENE };

export class AvatarSystem {
  constructor({ scene, world, presence }) {
    this.scene = scene;
    this.world = world;
    this.presence = presence;
    this.look = { ...DEFAULT_LOOK };
    this._tier = null;
    this.local = null;
    this.gestalt = null;       // Gestalt aus dem Baukasten, die gerade statt der gewählten Figur gilt (setGestalt)
    this._boden = (x, z) => this.world.ground(x, z);
    this._grund = (x, z) => { const b = this.world.bed?.(x, z); return Number.isFinite(b) ? b : this.world.ground(x, z); };
    this.umschau = new Umschau({ world }); hinweise(); this._makeLocal(false);
    this.remotes = new Map(); // id → { avatar, x, y, z, hdg, speed, vy }
    this._lastHeading = 0;
    this._turn = 0;
    this._tmp = {};
    this._state = { mode: 'idle', speed: 0, vertical: 0, turn: 0, night: 0, agl: 0, landing: false, thrust: undefined, feet: [0, 0], slope: 0, wasser: 0, boden: null, raum: undefined, nah: 1 };
    this._v = new THREE.Vector3();
    bus.on('presence:leave', (id) => this._removeRemote(id));
    // Geladen wird die Figur erst, wenn es in die Welt geht – in einer eigenen Welt (GENESIS) also nie ein Mensch, den dort niemand sieht
    bus.on('world:enter', (e) => { for (const id of [...this.remotes.keys()]) this._removeRemote(id); if (!e?.own) this.local.start(); });
    bus.on('world:reanchor', () => { for (const id of [...this.remotes.keys()]) this._removeRemote(id); });
  }

  get quality() { return this.world.engine?.tierId || 'medium'; }

  /** Eigene Figur (neu) aufstellen – beim Start und wenn die Qualitätsstufe wechselt. */
  _makeLocal(start = true) {
    const visible = this.local?.root.visible ?? false;
    this.local?.dispose();
    this._tier = this.quality;
    const g = this.gestalt, look = this.look; this.local = g ? createWesen({ ...g, gross: g.gross ?? look.gross, quality: this._tier, look: {} }) : createAvatarNow({ suit: 'earth', scene: 'world', quality: this._tier, look, lazy: !start });
    this.local.root.visible = visible;
    this.scene.add(this.local.root); const a = this.local; if (a.wesen) { a.onstoss = (k, schirm) => bus.emit('wesen:stoss', schirm ? k : k * 0.6); a.ontritt = (k) => bus.emit('wesen:tritt', k); a.ongross = () => { if (this.local === a) bus.emit('gestalt', { wesen: true, hoehe: this.hoehe }); }; }
    bus.emit('gestalt', { wesen: !!a.wesen, hoehe: this.hoehe });
  }

  /** Höhe der eigenen Figur, nach der sich Kamera und Blick richten (Menschen gelten alle als gleich groß) */
  get hoehe() { return this.local?.wesen ? this.local.height : 1.75; }
  /** Halbmesser um die Körpermitte, in dem sich die Figur gegen die Welt bewegt (für das Bildgedächtnis) */
  get weite() { const a = this.local; if (this._state.sitz) return this._state.sitz.weite || 2; return a?.wesen ? Math.max(a.height * 0.62, this._state.mode === 'jet' || this._state.mode === 'swim' ? a.geruest.spannweite * a.masstab * 0.5 : 0) : 1.9; }
  /** Das Wesen, als das man gerade unterwegs ist, oder null (dann ist es ein Mensch) */
  get krake() { return this.local?.wesen ? this.local : null; }

  /**
   * Eine andere Gestalt annehmen, ohne die gewählte Figur zu vergessen. Gilt, bis setGestalt(null) kommt.
   * 'wesen': das Wesen, das im Menü gewählt ist, mit seinen Kleidern – wer als Mensch unterwegs ist, wird zur Krake
   * @param {null|'wesen'|'krake'|{plan: object, kleider?: object[], gross?: number}} g
   */
  setGestalt(g = null) {
    const frei = g === 'wesen'; if (typeof g === 'string') g = { plan: planVon(frei ? this.look.figure : g) || KRAKE, kleider: kleiderVon(this.look) }; const war = this.gestalt; this.gestalt = g ? { plan: g.plan || war?.plan || KRAKE, kleider: g.kleider || (g.plan ? [] : war?.kleider) || [], gross: g.gross ?? war?.gross, frei } : null;
    if (g && this.local?.wesen) { this.local.setGestalt({ plan: this.gestalt.plan, kleider: this.gestalt.kleider, gross: this.gestalt.gross ?? this.look.gross }); bus.emit('gestalt', { wesen: true, hoehe: this.hoehe }); } else if (g || war) this._makeLocal(this.world.active && !this.world.own); if (this.local.wesen) ruheFiguren(); return this.krake;
  }

  setLook(look) {
    const war = istWesen(this.look), h = this.hoehe, zieh = (l) => `${planVon(l.figure) ? l.figure : ''}|${l.kleid}`, alt = zieh(this.look); Object.assign(this.look, normalizeLook({ ...this.look, ...look })); const neu = alt !== zieh(this.look);
    if (this.gestalt) { if (this.gestalt.frei && neu) this.setGestalt('wesen'); if (look.gross !== undefined) this.local.setLook({ gross: this.look.gross }); }
    else if (war !== istWesen(this.look)) { this._makeLocal(false); if (this.local.wesen) ruheFiguren(); } else { if (neu && this.local.wesen) this.local.setGestalt({ plan: planVon(this.look.figure), kleider: kleiderVon(this.look) }); this.local.setLook(this.look); }
    if (h !== this.hoehe) bus.emit('gestalt', { wesen: !!this.local.wesen, hoehe: this.hoehe }); if (this.world.active && !this.world.own) this.local.start();
  }

  /** Erfindungen (Figuren, Kleider) ins Menü bringen, siehe erfinde() in figures.js. Wer gerade eine davon trägt, sieht sie sofort. */
  erfinde(o) { erfinde(o); if (planVon(this.look.figure) && (!this.gestalt || this.gestalt.frei)) { if (this.gestalt) this.setGestalt('wesen'); else this.local.setGestalt?.({ plan: planVon(this.look.figure), kleider: kleiderVon(this.look) }); } }

  /**
   * Ein weiteres Wesen für die Welt, sparsam gezeichnet (siehe createWesen, scene). Unter der Erde fällt auch deren Licht auf es. Wer es holt, hängt root ein, ruft update und am Ende dispose.
   * @param {string|object} art 'lauscher', 'langbein', 'kriecher', 'spiegel', ein Name aus WESEN – oder ein Bauplan
   * @returns {object|null}
   */
  wesen(art, { kleider = [], gross = 1 } = {}) { const plan = typeof art === 'object' ? art : ARTEN[art === 'spiegel' ? 'spiegelbild' : art]; return plan ? createWesen({ plan, kleider, gross, quality: this.quality, remote: true, saat: (this._saat = (this._saat || 0) + 1), licht: this.umschau.licht() }) : null; }

  _removeRemote(id) {
    const r = this.remotes.get(id);
    if (!r) return;
    r.avatar.dispose();
    this.remotes.delete(id);
  }

  /** Eigener Zustand fürs Netz – oder null, wenn man gerade nirgends ist. */
  localState(player) {
    if (!this.world.active || !player.spawned) return null;
    const g = this.world.toGeo(player.pos.x, player.pos.z, this._tmp);
    return { name: this.look.name, cloak: this.look.cloak, wing: this.look.wing, fig: this.look.figure, lat: g.lat, lon: g.lon, alt: player.pos.y, hdg: player.heading, mode: player.mode };
  }

  update(dt, player, night) {
    if (this._tier !== this.quality) { this._makeLocal(); for (const id of [...this.remotes.keys()]) this._removeRemote(id); }   // neue Stufe: Figuren neu aufstellen
    // ── eigene Figur
    const a = this.local;
    // In der Ich-Perspektive sieht man sich selbst nicht. In engen Räumen darf die Kamera nah heran (camera-rig.js, mindest): Dann löst sich ein Wesen weich auf
    const nah = player.nah ?? 1; a.root.visible = player.spawned && !this.verborgen && !player.firstPerson && nah > (a.wesen ? 0.02 : 0.5);
    if (a.ground) a.ground.object.visible = player.spawned;      // Staub und Lichtschein gehen mit der Figur
    if (player.spawned) {
      a.start();
      a.root.position.set(player.pos.x, player.pos.y, player.pos.z);
      a.root.rotation.y = Math.PI - player.heading;         // Kompasskurs → Figur schaut entlang +Z
      const turn = dt > 0 ? angleDelta(this._lastHeading, player.heading) / dt : 0;
      this._lastHeading = player.heading;
      this._turn = damp(this._turn, Math.max(-4, Math.min(4, turn)), 8, dt);
      const s = this._state;
      s.mode = modeOf(player.mode, player.speed); s.speed = player.speed; s.vertical = player.vel.y; s.turn = this._turn;
      s.night = night; s.agl = player.agl; s.landing = player.landing; s.thrust = player.mode === 'glide' ? player.thrust : player.mode === 'walk' ? 0 : player.thrust;
      s.raum = player.erd ? 1 : undefined; s.nah = nah; s.sitz = player.sitz || null;       // sitzt in einem Gefährt (features/genesis/spiele)
      if (s.sitz && !a.wesen) { s.mode = 'idle'; s.speed = 0; }
      // Im Stillstand gleicht sich ein Wesen seiner Umgebung an – in der Welt, nicht im Fahrzeug und nicht mitten im Spiel (player.offen)
      if (a.wesen) { a.tarnbar = !player.sitz && !player.offen && !player.firstPerson && this.world.active; s.umschau = this.umschau; }
      s.wasser = player.wasser ?? (player.under ? player.depth : 0); s.tauch = player.under ? player.depth : 0; s.boden = player.under || s.wasser > 0 ? this._grund : this._boden; // Tiefe der Füße unter der Oberfläche (beim Tauchen gibt player.js mindestens so viel an, dass der Körper ganz im Wasser liegt; tauch ist die wahre); Halt für die Schritte
      this._footing(a, player, s);
      // Laternenlicht am Ort der Figur (aus der Lichtkarte des Bodens), nach oben schwächer
      { const L = night > 0.02 && player.agl < 30 ? this.world.tiles.lightAt?.(player.pos.x, player.pos.z) : null, k = L ? L.lamp * Math.max(0, 1 - player.agl / 14) : 0; s.lamp = damp(s.lamp || 0, k, 6, dt); s.lampWhite = L ? L.white : 0.3; }
      a.update(dt, s);
    }

    // ── andere Menschen
    const frame = this.world.frame;
    for (const [id, peer] of this.presence.peers) {
      const s = peer.state;
      const p = frame.toLocal(s.lat, s.lon, this._tmp);
      // Nur zeigen, wer in Reichweite ist (ein anderer Ort der Erde ist ein anderer Raum).
      const dist = Math.hypot(p.x - player.pos.x, p.z - player.pos.z);
      let r = this.remotes.get(id);
      if (dist > 6000) { if (r) this._removeRemote(id); continue; }
      if (!r) {
        r = { avatar: createAvatarNow({ suit: 'earth', scene: 'world', quality: this.quality, look: s, remote: true }), x: p.x, y: s.alt, z: p.z, hdg: s.hdg, speed: 0, vy: 0, turn: 0, name: s.name, fig: s.fig, state: { mode: 'idle', speed: 0, vertical: 0, turn: 0, night: 0, agl: 0 } };
        this.scene.add(r.avatar.root);
        this.remotes.set(id, r);
      }
      const px = r.x, py = r.y, pz = r.z;
      r.x = damp(r.x, p.x, 9, dt); r.z = damp(r.z, p.z, 9, dt);
      // Höhe aus dem Netz, aber nie unter dem lokalen Boden
      const ground = this.world.ground(r.x, r.z);
      r.y = damp(r.y, s.mode === 'walk' ? Math.max(ground, s.alt - 0.5) : Math.max(ground, s.alt), 9, dt);
      const turn = dt > 0 ? angleDelta(r.hdg, s.hdg) * 8 : 0;
      r.hdg = dampAngle(r.hdg, s.hdg, 8, dt);
      r.speed = damp(r.speed, dt > 0 ? Math.hypot(r.x - px, r.z - pz) / dt : 0, 6, dt);
      r.vy = damp(r.vy, dt > 0 ? (r.y - py) / dt : 0, 6, dt);
      r.turn = damp(r.turn, turn, 6, dt);
      r.name = s.name;
      if (!!r.avatar.wesen !== istWesen(s) || (r.avatar.wesen && r.fig !== s.fig)) { this._removeRemote(id); continue; }       // andere Gestalt: neu aufstellen
      if (r.avatar.look.cloak !== s.cloak || (s.fig && !r.avatar.wesen && r.avatar.look.figure !== s.fig)) r.avatar.setLook(s);
      r.avatar.root.position.set(r.x, r.y, r.z);
      r.avatar.root.rotation.y = Math.PI - r.hdg;
      const st = r.state;
      st.mode = modeOf(s.mode, r.speed); st.speed = r.speed; st.vertical = r.vy; st.turn = r.turn; st.night = night; st.agl = r.y - ground;
      r.avatar.update(dt, st);
    }
  }

  /** Schräger Boden: wie hoch liegt das Gelände unter jedem Fuß, wie steil geht es voraus? */
  _footing(a, player, s) {
    s.feet[0] = s.feet[1] = 0; s.slope = 0;
    const fig = a.figure;
    if (player.mode !== 'walk' || !fig || fig.mannequin || fig.wesen) return;       // Wesen setzen ihre Füße selbst
    const w = this.world, y = player.pos.y, x = player.pos.x, z = player.pos.z;
    if (Math.abs(w.ground(x, z) - y) > 0.06) return;                 // steht auf einem Dach: dort ist es eben
    const v = this._v;
    for (const [i, name] of [[0, 'Bip01_L_Foot'], [1, 'Bip01_R_Foot']]) { fig.bone(name).getWorldPosition(v); s.feet[i] = w.ground(v.x, v.z) - y; }
    const fx = Math.sin(player.heading), fz = -Math.cos(player.heading);
    s.slope = Math.atan2(w.ground(x + fx * 0.3, z + fz * 0.3) - w.ground(x - fx * 0.3, z - fz * 0.3), 0.6);
  }

  /** Für schwebende Namensschilder. */
  remoteLabels() {
    const out = [];
    for (const [id, r] of this.remotes) out.push({ id, name: r.name || '·', x: r.x, y: r.y + Math.max(2.3, r.avatar.wesen ? r.avatar.height + 0.5 : 0), z: r.z });
    return out;
  }
}
