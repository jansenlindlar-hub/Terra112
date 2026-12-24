// AvatarSystem – alle Figuren in der Welt, die eigene und die der anderen.
// Jede Figur hat einen Zustand in Erdkoordinaten; woher der kommt (eigene
// Steuerung, Netzwerk, Aufzeichnung), ist dem System gleich. Darum braucht
// späteres Multiplayer keinen Umbau: Es liefert nur weitere Zustände.
// Gezeichnet werden die Figuren von createAvatar (index.js): Mensch mit Jetpack.

import { createAvatarNow, DEFAULT_LOOK, normalizeLook } from './index.js';
import * as THREE from '../../vendor/three.min.js';
import { damp, dampAngle, angleDelta } from '../core/math.js';
import { bus } from '../core/events.js';

/** Zustand des Spielers → Zustand der Figur (siehe index.js). 'glide' ist der Flug mit dem Jetpack. */
function modeOf(mode, speed) {
  if (mode === 'glide' || mode === 'jet') return 'jet';
  if (mode === 'air') return 'air';
  return speed < 0.12 ? 'idle' : speed < 2.1 ? 'walk' : 'run';
}

export class AvatarSystem {
  constructor({ scene, world, presence }) {
    this.scene = scene;
    this.world = world;
    this.presence = presence;
    this.look = { ...DEFAULT_LOOK };
    this._tier = null;
    this.local = null;
    this._makeLocal(false);
    this.remotes = new Map(); // id → { avatar, x, y, z, hdg, speed, vy }
    this._lastHeading = 0;
    this._turn = 0;
    this._tmp = {};
    this._state = { mode: 'idle', speed: 0, vertical: 0, turn: 0, night: 0, agl: 0, landing: false, thrust: undefined, feet: [0, 0], slope: 0 };
    this._v = new THREE.Vector3();
    bus.on('presence:leave', (id) => this._removeRemote(id));
    bus.on('world:enter', () => { for (const id of [...this.remotes.keys()]) this._removeRemote(id); });
    bus.on('world:reanchor', () => { for (const id of [...this.remotes.keys()]) this._removeRemote(id); });
  }

  get quality() { return this.world.engine?.tierId || 'medium'; }

  /** Eigene Figur (neu) aufstellen – beim Start und wenn die Qualitätsstufe wechselt. */
  _makeLocal(start = true) {
    const visible = this.local?.root.visible ?? false;
    this.local?.dispose();
    this._tier = this.quality;
    this.local = createAvatarNow({ suit: 'earth', scene: 'world', quality: this._tier, look: this.look, lazy: !start });
    this.local.root.visible = visible;
    this.scene.add(this.local.root);
  }

  setLook(look) {
    Object.assign(this.look, normalizeLook({ ...this.look, ...look }));
    this.local.setLook(this.look);
    this.local.start();
  }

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
    a.root.visible = player.spawned && !player.firstPerson;      // in der Ich-Perspektive sieht man sich selbst nicht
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
        r = { avatar: createAvatarNow({ suit: 'earth', scene: 'world', quality: this.quality, look: s, remote: true }), x: p.x, y: s.alt, z: p.z, hdg: s.hdg, speed: 0, vy: 0, turn: 0, name: s.name, state: { mode: 'idle', speed: 0, vertical: 0, turn: 0, night: 0, agl: 0 } };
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
      if (r.avatar.look.cloak !== s.cloak || (s.fig && r.avatar.look.figure !== s.fig)) r.avatar.setLook(s);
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
    if (player.mode !== 'walk' || !fig || fig.mannequin) return;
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
    for (const [id, r] of this.remotes) out.push({ id, name: r.name || '·', x: r.x, y: r.y + 2.3, z: r.z });
    return out;
  }
}
