// Freier Flug durch den Kosmos – mit dem Raumfahrer vor der Kamera.
//
// Ort in Metern, doppelt genau, relativ zu einem Ankerkörper (dem Körper, in dessen Nähe man ist):
// so bleibt man bei der Erde, während sie mit 30 km/s um die Sonne zieht. Draußen ist die Sonne der Anker.
//
// Tempo: Die Leiste wählt die Reisegeschwindigkeit logarithmisch, von 1 m/s bis weit über die
// Lichtgeschwindigkeit (das geht nur in TERRA – die Anzeige sagt es). Nahe an Körpern bremst der
// Flug von selbst: Das Tempo ist durch den Abstand zur nächsten Oberfläche begrenzt (v ≤ k · Abstand),
// man nähert sich also immer in derselben Zeit, gleich aus welcher Ferne, und schießt nie über das Ziel.
// "Flieg zu …" nutzt dieselbe Regel in beide Richtungen: exponentiell beschleunigen, reisen, abbremsen.
//
// Blick: eine Richtung im Raum und ein "Oben". Fern von allem zeigt Oben zum Nordpol der Ekliptik;
// nahe an einem Körper zeigt es von ihm weg – der Horizont liegt dann waagrecht im Bild, wie man es
// erwartet. Gedreht wird um dieses Oben und um die Querachse, gerollt nie: das hält das Bild ruhig.

import { C_LIGHT } from './ephemeris.js';
import { BODIES } from './bodies.js';
import { clamp, damp, smoothstep } from '../core/math.js';

export const SPEED_MIN = 0;        // log10(m/s): 1 m/s
export const SPEED_MAX = 24.5;     // rund 10^16-fache Lichtgeschwindigkeit: quer durchs Sichtbare in Minuten
const BRAKE = 0.9;                 // 1/s: höchstes Tempo je Meter Abstand zur nächsten Oberfläche
const AU = 1.495978707e11;

const add = (a, b, o) => { o[0] = a[0] + b[0]; o[1] = a[1] + b[1]; o[2] = a[2] + b[2]; return o; };
const sub = (a, b, o) => { o[0] = a[0] - b[0]; o[1] = a[1] - b[1]; o[2] = a[2] - b[2]; return o; };
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b, o) => { const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; o[0] = x; o[1] = y; o[2] = z; return o; };
const norm = (a) => { const l = len(a) || 1; a[0] /= l; a[1] /= l; a[2] /= l; return a; };
/** v um die Einheitsachse k drehen (Rodrigues). */
function rotate(v, k, ang) {
  const c = Math.cos(ang), s = Math.sin(ang), d = dot(k, v) * (1 - c);
  const x = v[0] * c + (k[1] * v[2] - k[2] * v[1]) * s + k[0] * d, y = v[1] * c + (k[2] * v[0] - k[0] * v[2]) * s + k[1] * d, z = v[2] * c + (k[0] * v[1] - k[1] * v[0]) * s + k[2] * d;
  v[0] = x; v[1] = y; v[2] = z;
  return v;
}

export class Flight {
  constructor(cosmos) {
    this.c = cosmos;
    this.anchor = 'earth';
    this.rel = [0, 0, 4e7];          // Ort relativ zum Anker [m, Ekliptik]
    this.vel = [0, 0, 0];            // m/s relativ zum Anker
    this.dir = [1, 0, 0];            // Blickrichtung (Einheitsvektor, Ekliptik)
    this.up = [0, 0, 1];             // Oben: Ekliptik-Nord oder weg vom nahen Körper (gleitet)
    this.speedLog = 4.5;             // gewähltes Reisetempo
    this.speed = 0;                  // tatsächliches Tempo [m/s]
    this.camDist = 9;                // Abstand der Kamera hinter dem Raumfahrer [m]
    this.target = null;              // Schlüssel des Zielkörpers (Anzeige, "Flieg zu")
    this.auto = null;                // laufender Flug zum Ziel
    this.script = null;              // geführter Ablauf (Aufstieg, Abtauchen): (dt) => fertig?
    this.thrust = 0;                 // 0…1 für Figur und Klang
    this.turn = 0;                   // Drehrate um Oben [rad/s], für die Schräglage der Figur
    this.near = { key: 'earth', alt: 4e7, dist: 4e7 };   // nächste Oberfläche (für Maßstab und Bremse)
    this.home = { key: 'earth', alt: 4e7, dist: 4e7 };   // der Körper, bei dem man ist: der im Bild größte (für Namen, Licht, „oben“)
    this.limit = Infinity;           // aktuelles Tempolimit durch die Nähe
    this.locked = false;             // Eingaben ruhen (während geführter Abläufe)
    this._p = [0, 0, 0]; this._a = [0, 0, 0]; this._b = [0, 0, 0]; this._right = [1, 0, 0]; this._want = [0, 0, 0]; this._u = [0, 0, 1];
  }

  /** Ort im Raum [m, Ekliptik, heliozentrisch]. */
  pos(out = this._p) { return add(this.c.pos[this.anchor] || this.c.pos.sun, this.rel, out); }
  setPos(p) { sub(p, this.c.pos[this.anchor] || this.c.pos.sun, this.rel); }

  /** Rechts vom Blick (quer zu Blick und Oben). */
  right(out = this._right) {
    cross(this.dir, this.up, out);
    if (len(out) < 1e-4) cross(this.dir, Math.abs(this.dir[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], out);
    return norm(out);
  }
  /** Blick auf einen Punkt richten (sofort). */
  lookAt(p) { const d = sub(p, this.pos(this._a), this._b); if (len(d) > 0) { norm(d); this.dir[0] = d[0]; this.dir[1] = d[1]; this.dir[2] = d[2]; } }
  _aim(p, rate, dt) {
    const d = norm(sub(p, this.pos(this._a), this._b)), k = 1 - Math.exp(-rate * dt);
    this.dir[0] += (d[0] - this.dir[0]) * k; this.dir[1] += (d[1] - this.dir[1]) * k; this.dir[2] += (d[2] - this.dir[2]) * k;
    if (len(this.dir) < 1e-3) { this.dir[0] = d[0]; this.dir[1] = d[1]; this.dir[2] = d[2]; }
    norm(this.dir);
  }

  /** Abstand zur Oberfläche jedes Körpers; merkt sich den nächsten, wählt den Anker und das Oben. */
  survey(dt = 0) {
    const P = this.pos(this._a);
    let best = null, bestAlt = Infinity, bestRatio = Infinity, anchor = 'sun', limit = Infinity;
    let big = null, bigRatio = Infinity, homeRatio = Infinity;
    for (const key of this.c.bodyKeys) {
      const b = BODIES[key], d = len(sub(P, this.c.pos[key], this._b)), alt = d - b.r;
      if (alt < bestAlt) { bestAlt = alt; best = key; this.near.dist = d; }
      if (d / b.r < bigRatio) { bigRatio = d / b.r; big = key; }
      if (key === this.home.key) homeRatio = d / b.r;
      const floor = b.r * (b.minAlt ?? 0.02);
      limit = Math.min(limit, BRAKE * Math.max(alt - floor, 0) + 4);
      // Anker: der Körper, dem man – gemessen an seiner Größe – am nächsten ist (Monde vor ihrem Planeten)
      const ratio = d / b.r;
      if (key !== 'sun' && ratio < 60 && ratio < bestRatio) { bestRatio = ratio; anchor = key; }
    }
    this.near.key = best; this.near.alt = bestAlt; this.limit = limit;
    // Bei wem bin ich? Nicht die nächste Oberfläche entscheidet (neben Jupiter kann Io näher sein), sondern wer im
    // Bild am größten ist – mit etwas Trägheit, damit der Name nicht flattert
    if (big !== this.home.key && bigRatio < homeRatio * 0.8) this.home.key = big;
    { const hb = BODIES[this.home.key], hd = len(sub(P, this.c.pos[this.home.key], this._b)); this.home.dist = hd; this.home.alt = hd - hb.r; }
    if (anchor !== this.anchor) {
      // erst wechseln, wenn es deutlich ist – sonst flattert der Anker zwischen Erde und Mond
      const cur = BODIES[this.anchor], dc = cur ? len(sub(P, this.c.pos[this.anchor], this._b)) / cur.r : Infinity;
      if (this.anchor === 'sun' || dc > 60 || bestRatio < dc * 0.7) { const keep = [P[0], P[1], P[2]]; this.anchor = anchor; this.setPos(keep); }
    }
    // Oben: nahe am Körper von ihm weg, fern davon Ekliptik-Nord
    const hk = this.home.key, nb = BODIES[hk], w = 1 - smoothstep(1.2, 4.5, this.home.alt / nb.r), u = this._u;
    sub(P, this.c.pos[hk], u); norm(u);
    u[0] *= w; u[1] *= w; u[2] = u[2] * w + (1 - w);
    norm(u);
    const k = dt > 0 ? 1 - Math.exp(-dt * 1.6) : 1;
    this.up[0] += (u[0] - this.up[0]) * k; this.up[1] += (u[1] - this.up[1]) * k; this.up[2] += (u[2] - this.up[2]) * k;
    norm(this.up);
  }

  /** Ziel anfliegen: drehen, beschleunigen, reisen, abbremsen – und mit gutem Blick ankommen. */
  flyTo(key, standoffRadii) {
    const b = BODIES[key];
    if (!b) return false;
    this.target = key;
    const P = this.pos([0, 0, 0]), T = this.c.pos[key], sun = this.c.pos.sun;
    const stand = b.r * (standoffRadii || b.stand || 3.6);
    // Ankunftspunkt auf der Tagseite, schräg zur Sonne – so sieht man Licht und Schatten; auf unserer Seite des Körpers
    let dir;
    if (key === 'sun') { dir = sub(P, T, [0, 0, 0]); }
    else {
      const s = norm(sub(sun, T, [0, 0, 0]));
      const side = [-s[1], s[0], 0], us = sub(P, T, [0, 0, 0]);
      const sg = dot(side, us) >= 0 ? 1 : -1;
      dir = [s[0] * 0.72 + side[0] * 0.62 * sg, s[1] * 0.72 + side[1] * 0.62 * sg, s[2] * 0.72 + 0.22];
    }
    norm(dir);
    const off = [dir[0] * stand, dir[1] * stand, dir[2] * stand];
    const L = len(sub(add(T, off, [0, 0, 0]), P, [0, 0, 0]));
    if (L < stand * 0.05) { this.auto = null; return true; }
    const a = Math.max(this.near.alt * 0.6, BODIES[this.near.key].r * 0.05, 30), e = stand * 0.012;
    const stretch = Math.log(Math.max(L / (2 * a), 1.5)) + Math.log(Math.max(L / (2 * e), 1.5));
    const T0 = clamp(3.2 + stretch * 0.42, 4.5, 13);
    this.auto = { key, off, a, e, k: stretch / T0, gone: 0, L, t: 0, eta: T0 + 1.2 };
    return true;
  }
  cancelAuto() { this.auto = null; }

  /**
   * @param {object|null} inp Eingabe wie input.consume(): moveX, moveY, lift, lookX, lookY, zoom, run
   */
  update(dt, inp) {
    dt = Math.min(dt, 0.1);
    this.survey(dt);
    this.turn = damp(this.turn, 0, 5, dt);
    if (this.script) { if (this.script(dt)) this.script = null; this._settle(dt); return; }
    const free = inp && !this.locked;
    if (free) {
      if (inp.lookX || inp.lookY) {
        // wie in der Welt: nach rechts ziehen = nach rechts schauen, nach unten ziehen = nach unten
        const yaw = -inp.lookX * 0.0052;
        rotate(this.dir, this.up, yaw); this.turn += yaw / Math.max(dt, 1e-3) * 0.3;
        const el = Math.asin(clamp(dot(this.dir, this.up), -1, 1)), want = clamp(el - inp.lookY * 0.0042, -1.4, 1.4);
        rotate(this.dir, this.right(), want - el);
        norm(this.dir);
      }
      if (inp.zoom && inp.zoom !== 1) this.camDist = clamp(this.camDist * inp.zoom, 3.5, 60);
      if (inp.lift) this.speedLog = clamp(this.speedLog + inp.lift * 1.5 * dt, SPEED_MIN, SPEED_MAX);
      if (this.auto && (Math.hypot(inp.moveX, inp.moveY) > 0.25)) this.auto = null;      // selbst übernehmen
    }
    const look = this.dir, right = this.right(), want = this._want;
    want[0] = want[1] = want[2] = 0;
    this.thrust = damp(this.thrust, 0, 4, dt);

    if (this.auto) {
      const au = this.auto, P = this.pos(this._a), T = this.c.pos[au.key];
      const goal = [T[0] + au.off[0], T[1] + au.off[1], T[2] + au.off[2]];
      const r = sub(goal, P, [0, 0, 0]), dist = len(r);
      au.t += dt;
      // erst zum Ziel drehen, dann Schub; zum Schluss den Körper selbst ins Bild nehmen
      this._aim(dist > au.e * 30 && au.t < 1.2 ? goal : T, au.t < 1.2 ? 3.2 : 2.2, dt);
      const ramp = clamp((au.t - 0.5) / 0.9, 0, 1);
      let v = au.k * Math.min(au.a + au.gone, dist + au.e) * ramp * ramp;
      v = Math.min(v, this.limit * 3 + 50, dist / Math.max(dt, 1e-3));
      au.gone += v * dt;
      au.eta = Math.log(Math.max(dist / au.e, 1)) / au.k + (au.a + au.gone < dist ? Math.log(Math.max(dist / (au.a + au.gone), 1)) / au.k : 0);
      if (dist > 1e-9) { this.vel[0] = r[0] / dist * v; this.vel[1] = r[1] / dist * v; this.vel[2] = r[2] / dist * v; }
      this.thrust = Math.max(this.thrust, ramp);
      if (dist < au.e * 1.5) {
        // angekommen: beim Ziel bleiben; das Reisetempo passt sich der neuen Umgebung an
        this.auto = null; this.vel[0] = this.vel[1] = this.vel[2] = 0;
        this.speedLog = clamp(Math.log10(BODIES[au.key].r * 0.5), SPEED_MIN, SPEED_MAX);
        this.c.onArrive?.(au.key);
      }
    } else {
      if (free) {
        const m = Math.hypot(inp.moveX, inp.moveY);
        if (m > 0.02) {
          const v = Math.min(Math.pow(10, this.speedLog) * Math.min(1, m) ** 1.6 * (inp.run && m < 0.93 ? 3 : 1), this.limit);
          const fx = inp.moveY / m, rx = inp.moveX / m;
          want[0] = (look[0] * fx + right[0] * rx) * v; want[1] = (look[1] * fx + right[1] * rx) * v; want[2] = (look[2] * fx + right[2] * rx) * v;
          this.thrust = Math.max(this.thrust, Math.min(1, m));
        }
      }
      // Trägheit nur zum Gefühl: Die Geschwindigkeit folgt der Vorgabe rasch, ohne Schub steht man
      const k = 1 - Math.exp(-dt * 3.2);
      for (let i = 0; i < 3; i++) this.vel[i] += (want[i] - this.vel[i]) * k;
      const s = len(this.vel);
      if (s > this.limit) { const q = this.limit / s; this.vel[0] *= q; this.vel[1] *= q; this.vel[2] *= q; }
    }
    this.rel[0] += this.vel[0] * dt; this.rel[1] += this.vel[1] * dt; this.rel[2] += this.vel[2] * dt;
    this._settle(dt);
  }

  /** Nie unter die Mindesthöhe: an der Kugel entlanggleiten statt eindringen. */
  _settle(dt) {
    if (!this.script) {
      const P = this.pos(this._a);
      let moved = false;
      for (const key of this.c.bodyKeys) {
        const b = BODIES[key], d = sub(P, this.c.pos[key], this._b), l = len(d), min = b.r * (1 + (b.minAlt ?? 0.02));
        if (l < min) { const q = min / Math.max(l, 1); P[0] = this.c.pos[key][0] + d[0] * q; P[1] = this.c.pos[key][1] + d[1] * q; P[2] = this.c.pos[key][2] + d[2] * q; moved = true; }
      }
      if (moved) this.setPos(P);
    }
    this.speed = damp(this.speed, len(this.vel), 8, dt);
  }

  /** Wie viel schneller als das Licht (für Anzeige und Reise-Optik). */
  get beta() { return this.speed / C_LIGHT; }
  /** Stärke der Reise-Optik 0…1: beginnt bei einem Zehntel der Lichtgeschwindigkeit, voll ab dem Hundertfachen. */
  get warp() { return clamp((Math.log10(Math.max(this.beta, 1e-9)) + 1) / 3, 0, 1); }

  /** Entfernung zum Ziel und geschätzte Ankunft [s] bei jetzigem Tempo (oder null). */
  targetInfo() {
    const key = this.auto?.key || this.target;
    if (!key || !this.c.pos[key]) return null;
    const P = this.pos(this._a), d = Math.max(0, len(sub(this.c.pos[key], P, this._b)) - (BODIES[key]?.r || 0));
    let eta = null;
    if (this.auto) eta = this.auto.eta;
    else if (this.speed > 1) { const closing = -dot(sub(P, this.c.pos[key], this._b), this.vel) / (len(this._b) || 1); if (closing > this.speed * 0.3) eta = d / closing; }
    return { key, dist: d, eta };
  }
}

export { AU, rotate, cross, norm, dot };
