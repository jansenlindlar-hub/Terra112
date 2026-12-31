// Gewitter. Blitze haben einen Ort und eine Entfernung: Erdblitze zeichnen einen Kanal von der Wolkenbasis
// zum Boden, Wolkenblitze lassen nur die Wolken aufleuchten (Wetterleuchten). Der Donner kommt mit der
// Laufzeit des Schalls nach – rund drei Sekunden je Kilometer.
// Ob ein Gewitter herrscht, entscheidet das Wetter (echt oder gewählt); wo und wann es blitzt, ist Zufall.

import * as THREE from '../../vendor/three.min.js';
import { bus } from '../core/events.js';

const CLOUD_BASE = 1600;   // Meter über dem Einschlagpunkt
const SOUND = 343;         // m/s

export class Storm {
  constructor(scene) {
    this.intensity = 0;    // 0 … 1
    this.flash = 0;        // Helligkeit des Blitzes in diesem Augenblick, 0 … 1
    this.dir = new THREE.Vector3(0, 0.4, -1); // Richtung, aus der das Licht kommt
    this.count = 0;
    this._t = 0;
    this._next = 2.5;
    this._pulses = [];
    this._thunder = [];
    this._bolt = false;
    // Sehr helle Farbe: Die Nachbearbeitung macht daraus den Lichthof um den Kanal.
    this.material = new THREE.LineBasicMaterial({ color: new THREE.Color(7, 8, 10), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
    this.mesh = new THREE.LineSegments(new THREE.BufferGeometry(), this.material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 6;
    scene.add(this.mesh);
  }

  /**
   * @param {number} intensity 0 … 1 (weich eingeblendet)
   * @param {THREE.Vector3} cam Kameraposition
   * @param {(x:number, z:number) => number} groundAt Geländehöhe
   */
  update(dt, intensity, cam, groundAt) {
    this.intensity = intensity;
    this._t += dt;
    let f = 0;
    for (const p of this._pulses) { const a = this._t - p.t; if (a >= 0) f = Math.max(f, p.amp * Math.exp(-a / p.tau)); }
    if (this._pulses.length && this._t - this._pulses[this._pulses.length - 1].t > 0.7) this._pulses.length = 0;
    this.flash = f;
    this.mesh.visible = this._bolt && f > 0.04;
    this.material.opacity = Math.min(1, f * 1.5);

    if (this._thunder.length) {
      for (const th of this._thunder) if (this._t >= th.at) { th.done = true; bus.emit('storm:thunder', th); }
      this._thunder = this._thunder.filter((th) => !th.done);
    }
    if (intensity < 0.3) return;
    this._next -= dt * (0.35 + intensity * 0.65);
    if (this._next > 0) return;
    this._next = 3 + Math.random() * 9;
    this.strike(cam, groundAt);
  }

  /** Löst einen Blitz aus. opts (für Prüfungen): { ground, bearing, distance } */
  strike(cam, groundAt, opts = {}) {
    const ground = opts.ground ?? Math.random() < 0.45;
    const bearing = opts.bearing ?? Math.random() * Math.PI * 2;
    const distance = opts.distance ?? (ground ? 700 + Math.random() * 3200 : 2200 + Math.random() * 7000);
    const sx = Math.sin(bearing), sz = -Math.cos(bearing);
    this._bolt = ground;
    if (ground) {
      const x = cam.x + sx * distance, z = cam.z + sz * distance;
      const y0 = groundAt(x, z);
      this._build(x, y0, z);
      this.dir.set(x - cam.x, y0 + CLOUD_BASE * 0.55 - cam.y, z - cam.z).normalize();
    } else {
      const el = 0.25 + Math.random() * 0.5;
      this.dir.set(sx * Math.cos(el), Math.sin(el), sz * Math.cos(el));
    }
    // Ein Blitz ist selten ein einzelner Schlag: Hauptentladung und ein paar Folgeblitze im selben Kanal
    this._pulses.length = 0;
    const strokes = 1 + Math.floor(Math.random() * (ground ? 4 : 3));
    let t = this._t;
    for (let i = 0; i < strokes; i++) {
      this._pulses.push({ t, amp: (ground ? 1 : 0.5) * (i === 0 ? 1 : 0.45 + Math.random() * 0.4), tau: ground ? 0.05 : 0.09 });
      t += 0.06 + Math.random() * 0.09;
    }
    this._thunder.push({ at: this._t + distance / SOUND, distance, ground });
    this.count++;
    bus.emit('storm:strike', { distance, ground, bearing });
  }

  /** Gezackter Kanal mit Verästelungen. */
  _build(x, y, z) {
    const pts = [];
    const channel = (ax, ay, az, bx, by, bz, wobble, depth) => {
      const n = Math.max(6, Math.round(Math.abs(ay - by) / 55));
      let px = ax, py = ay, pz = az;
      for (let i = 1; i <= n; i++) {
        const k = i / n, last = i === n;
        const nx = last ? bx : ax + (bx - ax) * k + (Math.random() - 0.5) * wobble;
        const ny = ay + (by - ay) * k;
        const nz = last ? bz : az + (bz - az) * k + (Math.random() - 0.5) * wobble;
        pts.push(px, py, pz, nx, ny, nz);
        // Äste zweigen nach unten außen ab und enden in der Luft
        if (depth > 0 && !last && Math.random() < 0.16) {
          const len = (ny - by) * (0.25 + Math.random() * 0.35), ang = Math.random() * Math.PI * 2;
          channel(nx, ny, nz, nx + Math.cos(ang) * len * 0.7, ny - len, nz + Math.sin(ang) * len * 0.7, wobble * 0.6, depth - 1);
        }
        px = nx; py = ny; pz = nz;
      }
    };
    const top = y + CLOUD_BASE;
    channel(x + (Math.random() - 0.5) * 500, top, z + (Math.random() - 0.5) * 500, x, y, z, 110, 2);
    // Der Hauptkanal doppelt, leicht versetzt: wirkt auf scharfen Bildschirmen kräftiger
    const main = pts.length;
    for (let i = 0; i < main; i += 3) pts.push(pts[i] + 2.5, pts[i + 1], pts[i + 2] + 2.5);
    for (let i = 0; i < main; i += 3) pts.push(pts[i] - 2.5, pts[i + 1], pts[i + 2] - 1.5);
    const geo = this.mesh.geometry;
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    geo.computeBoundingSphere();
  }
}
