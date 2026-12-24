// Präsenz – die Grundlage für Begegnungen.
//
// Jeder Avatar ist nur ein kleiner Zustand in Erdkoordinaten:
//   { name, cloak, wing, fig, lat, lon, alt, hdg, mode }
// Der PresenceHub verteilt den eigenen Zustand über beliebige Transporte und
// sammelt die der anderen. Ein Transport ist austauschbar:
//   start(hub)           – verbinden; eingehende Zustände an hub.receive(id, state)
//   publish(state)       – eigenen Zustand senden
//   stop()
// Mitgeliefert: BroadcastTransport (Tabs desselben Geräts) und RoomTransport
// (Menschen, die dieselbe eingebettete Seite gleichzeitig offen haben).
// Ein WebSocket-/WebRTC-Transport für echtes Online-Spiel hat dieselbe Form.

import { CONFIG } from '../config.js';
import { bus } from '../core/events.js';

const STALE_MS = 6000;

/** Prüft und beschneidet fremde Zustände – was von außen kommt, ist nie vertrauenswürdig. */
export function sanitizeState(s) {
  if (!s || typeof s !== 'object') return null;
  const num = (v, min, max) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : null);
  const lat = num(s.lat, -85, 85), lon = num(s.lon, -180, 180);
  if (lat === null || lon === null) return null;
  const color = (v, fallback) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback);
  return {
    name: typeof s.name === 'string' ? s.name.replace(/[\u0000-\u001f<>]/g, '').slice(0, 24) : '',
    cloak: color(s.cloak, '#d9694a'), wing: color(s.wing, '#f1f5f3'),
    fig: typeof s.fig === 'string' && /^[a-z0-9-]{1,24}$/.test(s.fig) ? s.fig : '',
    lat, lon, alt: num(s.alt, -500, 12000) ?? 0, hdg: num(s.hdg, -10, 10) ?? 0,
    mode: s.mode === 'glide' || s.mode === 'air' ? s.mode : 'walk',
  };
}

export class PresenceHub {
  constructor({ id }) {
    this.id = id;
    this.transports = [];
    this.peers = new Map(); // id → { state, seenAt }
    this._acc = 0;
    this._last = null;
  }

  addTransport(t) {
    this.transports.push(t);
    try { t.start(this); } catch (err) { console.info('[terra] Transport nicht verfügbar', err?.message || err); }
  }

  /** Von Transporten aufgerufen. state === null bedeutet: Peer ist gegangen. */
  receive(peerId, raw) {
    if (!peerId || peerId === this.id) return;
    if (raw === null) {
      if (this.peers.delete(peerId)) bus.emit('presence:leave', peerId);
      return;
    }
    const state = sanitizeState(raw);
    if (!state) return;
    const known = this.peers.has(peerId);
    this.peers.set(peerId, { state, seenAt: performance.now() });
    if (!known) bus.emit('presence:join', peerId);
  }

  /** @param {object|null} local eigener Zustand, oder null solange man nicht in der Welt ist */
  update(dt, local) {
    this._acc += dt;
    if (this._acc >= 1 / CONFIG.net.sendHz) {
      this._acc = 0;
      if (local || this._last) {
        for (const t of this.transports) { try { t.publish(local); } catch { /* Transport gestört */ } }
        this._last = local;
      }
      const now = performance.now();
      for (const [id, p] of this.peers) {
        if (!p.sticky && now - p.seenAt > STALE_MS) { this.peers.delete(id); bus.emit('presence:leave', id); }
      }
    }
  }
}

/** Präsenz zwischen Tabs und Fenstern desselben Browsers – ohne Server. */
export class BroadcastTransport {
  start(hub) {
    if (typeof BroadcastChannel === 'undefined') return;
    this.hub = hub;
    this.channel = new BroadcastChannel(CONFIG.net.presenceChannel);
    this.channel.onmessage = (ev) => {
      const m = ev.data;
      if (m && m.v === 1 && typeof m.id === 'string') hub.receive('bc:' + m.id, m.state);
    };
    addEventListener('pagehide', () => this.publish(null));
  }
  publish(state) { this.channel?.postMessage({ v: 1, id: this.hub.id, state }); }
  stop() { this.channel?.close(); }
}

/**
 * Präsenz über den "Raum" einer eingebetteten Seite: Alle, die das Artefakt
 * gerade offen haben, sehen einander. Die Plattform liefert die Verbindung;
 * TERRA sendet nur den eigenen Zustand.
 */
export class RoomTransport {
  constructor(getRoom) { this.getRoom = getRoom; }
  async start(hub) {
    const room = await this.getRoom();
    if (!room) return;
    this.room = room;
    room.onPeers((change) => {
      for (const p of change.left) hub.receive('room:' + p.peer, null);
      for (const p of [...change.joined, ...change.updated]) {
        if (p.isMe || p.kind !== 'viewer') continue;
        const s = p.presence?.terra;
        if (s) { hub.receive('room:' + p.peer, s); const e = hub.peers.get('room:' + p.peer); if (e) e.sticky = true; }
        else hub.receive('room:' + p.peer, null);
      }
    }, () => { this.room = null; });
  }
  publish(state) {
    if (!this.room) return;
    // Koordinaten gerundet: genau genug für einen Avatar, sparsam im Kanal.
    const terra = state ? { ...state, lat: +state.lat.toFixed(6), lon: +state.lon.toFixed(6), alt: +state.alt.toFixed(1), hdg: +state.hdg.toFixed(2) } : null;
    this.room.presence({ terra }).catch(() => {});
  }
  stop() { this.room?.presence({ terra: null }).catch(() => {}); }
}
