// World – der Ort, an dem man gerade ist.
// Bündelt Bezugssystem, Kachel-Streaming, Kollision, Namen und Umgebung
// hinter einer kleinen Schnittstelle. Gameplay und Avatare kennen nur diese.

import { GeoFrame } from '../geo/frame.js';
import { Collision } from './collision.js';
import { LabelIndex } from './labels.js';
import { TileManager } from './tile-manager.js';
import { Environment } from './environment.js';
import { Seabed } from './seabed.js';
import { bus } from '../core/events.js';

export class World {
  constructor({ engine, service, lang = 'de' }) {
    this.engine = engine;
    this.frame = new GeoFrame(0, 0);
    this.collision = new Collision();
    this.labels = new LabelIndex();
    this.tiles = new TileManager({ engine, service, frame: this.frame, collision: this.collision, labels: this.labels, lang });
    this.env = new Environment({ sky: engine.sky, sunLight: engine.sunLight, hemiLight: engine.hemiLight, engine });
    this.env.groundAt = (x, z) => this.ground(x, z);
    this.active = false;
    this.seabed = new Seabed({ engine, world: this, scene: engine.scene });     // Grund der Gewässer, zum Tauchen
    this.own = null;           // eine Welt, die nicht aus Karten kommt (features/genesis)
    this._lastGround = 0;
    this._geo = {};
  }

  /** Betritt eine Welt, die Boden, Kollision, Namen und Bewuchs selbst mitbringt. */
  enterOwn(own) {
    this._leaveOwn();
    this.tiles.reset();
    this._earth = { collision: this.collision, tiles: this.tiles, labels: this.labels };
    this.own = own; this.collision = own.collision; this.tiles = own.tiles; this.labels = own.labels;
    this.frame.set(0, 0);
    this.env.setOwn(own.himmel || own.sky);
    this.active = true; this._lastGround = 0;
    own.enter();
    bus.emit('world:enter', { lat: 0, lon: 0, own: true });
  }
  _leaveOwn() {
    if (!this.own) return;
    this.own.leave(); this.own = null; Object.assign(this, this._earth); this._earth = null;
    this.env.setOwn(null);
  }

  /** Betritt die Welt an einer Koordinate: neues Bezugssystem, Kacheln von vorn. */
  enter(lat, lon) {
    this._leaveOwn(); this.seabed.clear();
    this.frame.set(lat, lon);
    this.tiles.reset();
    this.env.setLocation(lat, lon);
    this.active = true;
    this._lastGround = 0;
    bus.emit('world:enter', { lat, lon });
  }

  leave() {
    this.active = false; this.seabed.clear();
    this._leaveOwn();
    this.tiles.reset();
  }

  /** Bezugssystem an die aktuelle Position legen (nach sehr weiten Strecken). */
  reanchor(x, z) {
    const g = this.frame.toGeo(x, z);
    this.frame.set(g.lat, g.lon); this.seabed.clear();
    this.tiles.reset();
    this.env.lat = g.lat; this.env.lon = g.lon;
    bus.emit('world:reanchor', g);
    return g;
  }

  update(dt, focus) {
    if (!this.active) return;
    if (this.own) { this.own.update(dt, this.engine.camera, 0.5 + 0.5 * Math.min(2, this.env.weather.wind / 4), focus.hurry); this.env.cityGlow = 0; this.env.update(dt, focus); return; }
    this.tiles.update(dt, focus.x, focus.z);
    // Wie hell ist die Stadt ringsum? (für Lichtglocke und angeleuchtete Wolken)
    const want = Math.min(1, this.tiles.lamps.count / 7000);
    this.env.cityGlow = (this.env.cityGlow ?? 0) + (want - (this.env.cityGlow ?? 0)) * Math.min(1, dt * 0.4);
    this.env.update(dt, focus);
    this.tiles.props.update(focus, this.env.state);
  }

  /** Geländehöhe; fällt auf den zuletzt bekannten Wert zurück, solange Daten fehlen. */
  ground(x, z) {
    const h = this.collision.ground(x, z);
    if (Number.isNaN(h)) return this._lastGround;
    return (this._lastGround = h);
  }

  /** Grund unter Wasser (m) – NaN, wo man nicht tauchen kann. */
  bed(x, z) { return this.own ? this.own.h(x, z) : this.seabed.bed(x, z); }

  /** Höhe des Wasserspiegels über dieser Stelle (m) – NaN, wo kein Wasser ist, in das man tauchen kann. Eine eigene Welt fragt ihr Meer, ihre Seen und Bäche (place.js · wasser). */
  waterLevel(x, z) { if (this.own) return this.own.wasser?.(x, z)?.spiegel ?? NaN; const b = this.bed(x, z), l = this.ground(x, z); return b < l ? l : NaN; }

  groundKnown(x, z) { return !Number.isNaN(this.collision.ground(x, z)); }

  toGeo(x, z, out) { return this.frame.toGeo(x, z, out || this._geo); }
  toLocal(lat, lon, out) { return this.frame.toLocal(lat, lon, out); }
}
