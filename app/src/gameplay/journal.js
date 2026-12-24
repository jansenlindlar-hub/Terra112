// Reisetagebuch: Orte, an denen man war. Liegt nur auf dem Gerät.
// Jeder Eintrag ist ein Licht auf dem eigenen Globus.

import { haversine } from '../core/math.js';
import { bus } from '../core/events.js';

const MERGE_RADIUS = 3000; // m – näher als das gilt als derselbe Ort

export class Journal {
  constructor(store) {
    this.store = store;
    this.visits = [];
    this.stats = { walk: 0, glide: 0 };
    this.current = null;
    this._dirty = false;
  }

  async load() {
    this.visits = (await this.store.get('journal', [])) || [];
    this.stats = (await this.store.get('stats', { walk: 0, glide: 0 })) || { walk: 0, glide: 0 };
    setInterval(() => this.flush(), 8000);
    addEventListener('pagehide', () => this.flush());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.flush(); });
    return this;
  }

  /** Ankunft an einem Ort: bestehenden Eintrag fortschreiben oder neuen anlegen. */
  arrive({ lat, lon, name, detail }) {
    let v = this.visits.find((e) => haversine(lat, lon, e.lat, e.lon) < MERGE_RADIUS);
    const now = Date.now();
    if (v) {
      v.last = now; v.count = (v.count || 1) + 1;
      if (name && !v.named) { v.name = name; v.detail = detail || v.detail; }
    } else {
      v = { id: now.toString(36) + Math.floor(Math.random() * 1e6).toString(36), lat, lon, name: name || null, detail: detail || '', first: now, last: now, count: 1, meters: 0, named: !!name };
      this.visits.push(v);
    }
    this.current = v;
    this._dirty = true;
    bus.emit('journal:changed', this);
    return v;
  }

  /** Der Ort hat sich aus den Kartendaten einen Namen verdient. */
  nameCurrent(name, detail) {
    const v = this.current;
    if (!v || v.named || !name) return;
    v.name = name; v.detail = detail || ''; v.named = true;
    this._dirty = true;
    bus.emit('journal:changed', this);
  }

  addDistance(walk, glide) {
    if (walk + glide <= 0) return;
    this.stats.walk += walk; this.stats.glide += glide;
    if (this.current) this.current.meters = (this.current.meters || 0) + walk + glide;
    this._dirty = true;
  }

  remove(id) {
    this.visits = this.visits.filter((v) => v.id !== id);
    if (this.current?.id === id) this.current = null;
    this._dirty = true;
    bus.emit('journal:changed', this);
  }

  /** Neueste zuerst. */
  recent(limit = 12) { return [...this.visits].sort((a, b) => b.last - a.last).slice(0, limit); }

  flush() {
    if (!this._dirty) return;
    this._dirty = false;
    this.store.set('journal', this.visits);
    this.store.set('stats', this.stats);
  }
}
