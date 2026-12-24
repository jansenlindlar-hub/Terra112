// Der Klang der Welt von GENESIS: seine eigenen Instrumente, seine Tonleiter, sein Puls.
//
// GENESIS liefert Klänge als Programme mit einer Rolle: Grund (liegt unter allem), Stimme (singt), Wesen (ruft) und Wasser.
// Gerechnet wird einmal, in kleinen Portionen; gespielt wird danach fast umsonst.

const NOTE = (root, skala, i) => root * 2 ** ((skala[((i % skala.length) + skala.length) % skala.length] + 12 * Math.floor(i / skala.length)) / 12);

export class OwnSound {
  /** @param {object} scape Soundscape der App  @param {object} snap Schnappschuss der Welt */
  constructor(scape, snap) {
    this.s = scape; const c = (this.c = scape.ctx); this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(scape.master);
    this.room = c.createGain(); this.room.gain.value = 0.55; this.room.connect(scape.reverb?.input || scape.master); this.bufs = new Map(); this.jobs = []; this.t = 0; this.next = 2; this.grund = []; this.step = 0; this.last = 4;
    this.out.gain.setTargetAtTime(0.85, c.currentTime, 2.5); this.setWorld(snap);
  }

  setWorld(snap) {
    this.snap = snap; const K = snap.klang; this.root = 98 * 2 ** ((snap.seed % 12) / 12); this.skala = K.skala.length ? K.skala : [0, 2, 4, 7, 9]; this.puls = K.puls;
    this.by = { grund: [], stimme: [], wesen: [], wasser: [] };
    for (const p of K.patches) { this.by[p.rolle]?.push(p); const sig = p.id; if (!this.bufs.has(sig)) this.jobs.push(p); }
    this._drone = 0;
  }

  /** Ein Klang je Anlauf: rechnen und behalten. */
  _render(p) {
    const f = p.rolle === 'grund' ? this.root : p.rolle === 'wesen' ? this.root * 4 : this.root * 2, sec = p.rolle === 'grund' ? 9 : p.rolle === 'wasser' ? 6 : p.rolle === 'stimme' ? 4 : 2.2, sr = 22050;
    let d; try { d = p.render(sr, sec, f); } catch { return; }
    let m = 1e-6, e = 0; for (const v of d) { m = Math.max(m, Math.abs(v)); e += v * v; } const n = d.length, k = Math.min(0.8 / m, 0.16 / Math.sqrt(e / n + 1e-9)), a = Math.floor(sr * 0.008), z = Math.floor(sr * (p.rolle === 'grund' || p.rolle === 'wasser' ? 1.6 : 0.12));
    const b = this.c.createBuffer(1, n, sr), o = b.getChannelData(0); for (let i = 0; i < n; i++) o[i] = d[i] * k * Math.min(1, i / a, (n - i) / z);
    this.bufs.set(p.id, { b, f });
  }

  _play(p, freq, vel, pan, at, wet = 0.6) {
    const q = this.bufs.get(p?.id); if (!q) return; const c = this.c, s = c.createBufferSource(), g = c.createGain(), l = c.createBiquadFilter(); s.buffer = q.b; s.playbackRate.value = freq / q.f; l.type = 'lowpass'; l.frequency.value = 5200; g.gain.value = vel;
    s.connect(l); l.connect(g); let o = g; if (c.createStereoPanner) { o = c.createStereoPanner(); o.pan.value = pan; g.connect(o); } const w = c.createGain(); w.gain.value = wet; o.connect(this.out); o.connect(w); w.connect(this.room); s.start(at); return s;
  }

  update(dt, app) {
    if (this.c.state !== 'running') return; this.t += dt; const now = this.c.currentTime, R = Math.random;
    if (this.jobs.length && (this._j = (this._j || 0) + 1) % 8 === 0) this._render(this.jobs.shift());
    // Grund: überlappende lange Klänge, die Grundton und Quinte tragen
    if (this.t >= this._drone) { const L = this.by.grund, p = L[Math.floor(R() * L.length)]; if (p && this.bufs.has(p.id)) { this._play(p, this.root * (R() < 0.3 ? 1.5 : 1), 0.34, (R() - 0.5) * 0.6, now, 0.5); this._drone = this.t + 6.2; } else this._drone = this.t + 1; }
    if (this.t < this.next) return;
    const beat = 60 / this.puls; this.next = this.t + beat * [1, 1, 2, 0.5][Math.floor(R() * 4)] * (app.player.agl > 200 ? 2 : 1); this.step++;
    if (R() < 0.62) {
      // Stimme: wandert in kleinen Schritten durch seine Leiter; die Höhe des Landes voraus zieht sie hinauf und hinab
      const P = app.player, a = P.heading, h = app.world.ground(P.pos.x + Math.sin(a) * 60, P.pos.z - Math.cos(a) * 60), goal = 3 + Math.min(9, Math.max(0, (h / Math.max(60, this.snap.land.amp * 0.5)) * 9)); this.last += Math.sign(goal - this.last) * (R() < 0.6 ? 1 : 0) + Math.round((R() - 0.5) * 2.4); this.last = Math.max(0, Math.min(13, this.last));
      const L = this.by.stimme; this._play(L[Math.floor(this.step / 16) % Math.max(1, L.length)], NOTE(this.root * 2, this.skala, this.last), 0.2 + 0.08 * R(), (R() - 0.5) * 0.9, now);
    }
    if (R() < 0.07 && app.player.agl < 120) { const L = this.by.wesen; this._play(L[Math.floor(R() * L.length)], NOTE(this.root * 4, this.skala, Math.floor(R() * 5)), 0.10 + 0.08 * R(), (R() - 0.5) * 1.6, now, 0.9); }
    const sea = app._sea; if (Number.isFinite(sea) && sea < 160 && this.t > (this._w || 0)) { const L = this.by.wasser, p = L[Math.floor(R() * L.length)]; this._w = this.t + 4.2; this._play(p, this.bufs.get(p?.id)?.f || 200, 0.24 * (1 - sea / 160), (R() - 0.5) * 0.8, now, 0.35); }
  }

  stop() { this.out.gain.setTargetAtTime(0, this.c.currentTime, 0.8); setTimeout(() => { try { this.out.disconnect(); this.room.disconnect(); } catch { /* schon weg */ } }, 5000); }
}
