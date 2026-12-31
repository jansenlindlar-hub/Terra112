// Regie im All: ruhige Kamerafahrten aus echten Himmelsörtern.
//
// Jede Szene rechnet ihre Bahn aus dem, was gerade am Himmel steht (cosmos/ephemeris.js): Wo ist die Sonne, wo geht die
// Erde auf, welche Seite der Saturnringe liegt im Licht? Nichts ist vorgefilmt. Gerafft ist das Tempo – ein echter Umlauf
// dauert anderthalb Stunden –, und für den Erdaufgang wird das nächste Datum mit gutem Licht gesucht; die Anzeige nennt es.

import { rotate, cross, norm, dot } from '../../cosmos/flight.js';
import { BODIES, R_EARTH } from '../../cosmos/bodies.js';
import { galToEcl, moonOffset, planetPosition, AU, PC } from '../../cosmos/ephemeris.js';
import { clamp, damp } from '../../core/math.js';

const DAY = 86400000, KPC = PC * 1e3, R_UNIVERSE = 4.4e26, C = 2.998e8;
const ease = (x) => { x = clamp(x, 0, 1); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a, b, k) => a + (b - a) * k;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const X = (a, b) => cross(a, b, [0, 0, 0]);
/** a ohne den Anteil entlang n, normiert */
const flat = (a, n) => { const v = add(a, n, -dot(a, n)); const l = Math.hypot(v[0], v[1], v[2]); return l < 1e-6 ? norm(X(n, Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])) : mul(v, 1 / l); };

export class SpaceDirector {
  constructor(cosmos) { this.c = cosmos; this.scene = null; this.t = 0; this.secs = 60; this.user = { yaw: 0, pitch: 0 }; this.fadeIn = 0; }

  /** @param {string} name orbit · moon · saturn · jupiter · mars · drift · breath  @param {object} o { cut } mit Blende beginnen */
  start(name, secs, o = {}) {
    const c = this.c, fl = c.flight;
    if (name !== 'breath' && c.mode !== 'flight') c.setMode('flight');
    this.name = name; this.t = 0; this.secs = secs; this.o = o; this.fadeIn = o.cut ? 1 : 0; this._dir = null; this._up = null;
    c.hideAvatar = true; c.pure = true; c.timeScale = 1; fl.lens = 0; fl.expose = 1; if (o.cut) { c.fadeColor.set('#010207'); c.fade = 1; }
    fl.auto = null; fl.locked = true; fl.camDist = 0;
    this.scene = this[`_${name}`](secs, o);
    if (name !== 'breath') fl.script = (dt) => this._frame(dt);
    else fl.script = null;
    return this.scene;
  }

  stop() { const c = this.c; c.flight.script = null; c.flight.locked = false; c.flight.lens = 0; c.flight.expose = 1; c.pure = false; c.hideAvatar = false; this.scene = null; c.flight.camDist = 9; c.timeScale = 1; }
  get done() { return !this.scene || this.t >= this.secs; }
  /** Welcher Himmelskörper klingt gerade? */
  get voice() { return this.scene?.voice || 'earth'; }

  _fade(dt) {
    const c = this.c; this.fadeIn = Math.max(0, this.fadeIn - dt / 4.5);
    const out = this.o.fadeOut ? clamp((this.t - (this.secs - 3.2)) / 3, 0, 1) : 0;
    c.fade = Math.max(ease(this.fadeIn), ease(out));
  }

  _frame(dt) {
    if (!this.scene) return true;
    this.t += dt; this._fade(dt);
    const fl = this.c.flight, k = Math.min(1, this.t / this.secs), s = this.scene.at(k, this.t);
    fl.anchor = this.scene.anchor; fl.setPos(s.p);
    let d = norm(s.dir.slice()), u = flat(s.up, d);
    // weich beginnen, wo die Kamera gerade war (nach dem Aufstieg gibt es keinen Schnitt)
    if (this.t - dt <= 0 && !this.o.cut) { this._d0 = fl.dir.slice(); this._u0 = fl.up.slice(); }
    if (!this.o.cut && this._d0 && this.t < 9) { const e = ease(this.t / 9); d = norm([0, 1, 2].map((i) => mix(this._d0[i], d[i], e))); u = flat([0, 1, 2].map((i) => mix(this._u0[i], u[i], e)), d); }
    // Umsehen: Finger oder Gerät
    if (this.user.yaw || this.user.pitch) { rotate(d, u, -this.user.yaw); const r = norm(X(d, u)); rotate(d, r, -this.user.pitch); rotate(u, r, -this.user.pitch); norm(d); }
    for (let i = 0; i < 3; i++) { fl.dir[i] = d[i]; fl.up[i] = u[i]; fl.vel[i] = 0; }
    fl.speed = 0; fl.thrust = 0;
    return false;
  }

  // ───────────────────────────────────────────────────────────── Szenen ──

  /** Umlauf in niedriger Höhe: vom Tag in die Nacht oder aus der Nacht in den Sonnenaufgang – je nachdem, wo man gerade ist. */
  _orbit(secs, o) {
    const c = this.c, body = o.body || 'earth', B = BODIES[body], E = c.pos[body], sun = norm(sub(c.pos.sun, E));
    let n0, h0;
    const P = c.flight.pos([0, 0, 0]), r = sub(P, E), l = Math.hypot(r[0], r[1], r[2]);
    if (!o.cut && l < B.r * 1.6) { n0 = mul(r, 1 / l); h0 = l - B.r; }
    else { const side = norm(X([0, 0, 1], sun)); n0 = norm(add(add(mul(sun, Math.cos(1.95)), side, -Math.sin(1.95)), [0, 0, 1], 0.22)); h0 = B.r * 0.075; }   // 112° von der Sonne: noch Nacht, bald Morgen
    const lit = dot(n0, sun), east = norm(X([0, 0, 1], n0)), to = flat(sun, n0);
    const t0 = flat(add(mul(to, lit > 0.35 ? -0.7 : 0.8), east, 0.75), n0), arc = clamp(secs * 0.0082, 0.7, 5.2), h1 = B.r * (o.alt || 0.105);
    return {
      anchor: body, voice: body,
      at: (k, t) => {
        const th = arc * (k * k * 0.18 + k * 0.82), n = add(mul(n0, Math.cos(th)), t0, Math.sin(th)), f = add(mul(t0, Math.cos(th)), n0, -Math.sin(th));
        const h = mix(h0, h1, ease(k * 1.6)) * (1 + 0.1 * Math.sin(t * 0.03)), dip = Math.acos(B.r / (B.r + h));
        const yaw = 0.34 * Math.sin(t * 0.021 + 0.6), pitch = -dip * 0.8 + 0.03 * Math.sin(t * 0.05), side = X(f, n);
        const fw = add(mul(f, Math.cos(yaw)), side, Math.sin(yaw)), dir = add(mul(fw, Math.cos(pitch)), n, Math.sin(pitch));
        const roll = 0.13 * Math.sin(t * 0.017 + 2), up = add(mul(n, Math.cos(roll)), side, Math.sin(roll));
        return { p: add(E, n, B.r + h), dir, up };
      },
    };
  }

  /** Erdaufgang: dicht über dem Mond, bis die Erde über den Rand steigt. Gesucht wird das nächste Datum mit halber Erde. */
  _moon(secs) {
    const c = this.c, B = BODIES.moon; let best = c.time, bs = 1e9; const m = [0, 0, 0], e = [0, 0, 0];
    for (let i = 0; i < 60; i++) {
      const t = c.time + i * 0.5 * DAY; planetPosition('earth', t, e); moonOffset(t, m);
      const toE = norm(mul(m, -1)), toS = norm(mul(add(e, m), -1)), a = Math.acos(clamp(dot(toE, toS), -1, 1)); const s = Math.abs(a - 1.35) + i * 0.004; if (s < bs) { bs = s; best = t; }
    }
    c.time = best; c._ephemeris(); this.date = best;
    const M = c.pos.moon.slice(), toE = norm(sub(c.pos.earth, M)), toS = norm(sub(c.pos.sun, M));
    // Bahn durch die beleuchtete Seite: die Drehachse steht senkrecht auf Erde und Sonne
    // – aber nur schräg: Die Sonne soll tief stehen, dann werfen die Krater lange Schatten
    const lit = flat(toS, toE), side = norm(add(X(toE, lit), lit, 0.42)), a0 = 2.0, a1 = 1.7;
    return {
      anchor: 'moon', voice: 'moon',
      at: (k, t) => {
        const a = mix(a0, a1, k * 0.9 + 0.1 * ease(k)), n = add(mul(toE, Math.cos(a)), side, Math.sin(a)), f = add(mul(toE, Math.sin(a)), side, -Math.cos(a));   // f zeigt dorthin, wo die Erde aufgeht
        const h = B.r * (0.05 + 0.02 * Math.sin(k * 2.6)), dip = Math.acos(B.r / (B.r + h)), sep = Math.PI / 2 - a + dip, tele = ease((k - 0.12) / 0.3), pitch = -dip + mix(0.05, Math.max(0.012, sep * 0.5), tele), sd = X(f, n), yaw = 0.16 * Math.sin(t * 0.025) * (1 - tele) + 0.006 * Math.sin(t * 0.05);
        // Die Erde ist am Mondhimmel nur zwei Grad groß – das berühmte Bild entstand durch ein Teleobjektiv
        c.flight.expose = 0.6; c.flight.lens = mix(50, clamp((sep * 1.7 + 0.12) * 57.3, 15, 34), tele);
        const fw = add(mul(f, Math.cos(yaw)), sd, Math.sin(yaw));
        return { p: add(c.pos.moon, n, B.r + h), dir: add(mul(fw, Math.cos(pitch)), n, Math.sin(pitch)), up: n };
      },
    };
  }

  /** Saturn: über der beleuchteten Seite der Ringe hinein und am Ende still durch ihre Ebene hindurch. */
  _saturn() {
    const c = this.c, B = BODIES.saturn, S = c.pos.saturn, q = c.meshes.saturn.quaternion, y = c._v.set(0, 1, 0).applyQuaternion(q), pole0 = norm([y.x, -y.z, y.y]);
    const sun = norm(sub(c.pos.sun, S)), sg = dot(sun, pole0) >= 0 ? 1 : -1, pole = mul(pole0, sg), sx = flat(sun, pole), sy = X(pole, sx);
    return {
      anchor: 'saturn', voice: 'saturn',
      at: (k, t) => {
        const az = mix(2.45, 1.15, k), el = mix(0.36, -0.045, ease(k * 1.05)), r = B.r * mix(4.9, 2.62, ease(k)), ce = Math.cos(el);
        const n = add(add(mul(sx, Math.cos(az) * ce), sy, Math.sin(az) * ce), pole, Math.sin(el)), p = add(S, n, r);
        const tan = add(mul(sx, Math.sin(az)), sy, -Math.cos(az)), aim = add(add(S, tan, B.r * mix(0.2, 1.05, ease(k))), pole, B.r * 0.12 * Math.sin(t * 0.03));
        return { p, dir: sub(aim, p), up: add(mul(pole, 0.94), tan, 0.24 + 0.08 * Math.sin(t * 0.02)) };
      },
    };
  }

  /** Jupiter: langsame Fahrt über die Schattengrenze. */
  _jupiter() { return this._drive('jupiter', 3.3, 2.05, 1.35, 2.35, 0.2); }
  _mars() { return this._drive('mars', 2.9, 1.42, 1.0, 2.0, 0.28); }
  _drive(key, r0, r1, a0, a1, el) {
    const c = this.c, B = BODIES[key], S = c.pos[key], sun = norm(sub(c.pos.sun, S)), up = flat([0, 0, 1], sun), sy = X(up, sun);
    return {
      anchor: key, voice: key,
      at: (k, t) => {
        const a = mix(a0, a1, k), r = B.r * mix(r0, r1, ease(k)), ce = Math.cos(el), n = add(add(mul(sun, Math.cos(a) * ce), sy, Math.sin(a) * ce), up, Math.sin(el)), p = add(S, n, r);
        const tan = add(mul(sun, -Math.sin(a)), sy, Math.cos(a)), aim = add(S, tan, B.r * (0.15 + 0.55 * ease(k)));
        return { p, dir: sub(aim, p), up: add(up, tan, 0.12 * Math.sin(t * 0.02)) };
      },
    };
  }

  /** Stille: weit draußen, nur das Band der Milchstraße zieht vorbei. */
  _drift() {
    const c = this.c, gc = norm(galToEcl(1, 0, 0)), gn = norm(galToEcl(0, 0, 1)), g90 = X(gn, gc), P = [AU * 9, -AU * 14, AU * 11];
    return {
      anchor: 'sun', voice: 'neptune',
      at: (k, t) => { const a = mix(-0.95, 1.25, k), tilt = 0.12 * Math.sin(t * 0.03), f = add(mul(gc, Math.cos(a)), g90, Math.sin(a)); return { p: P, dir: add(f, gn, tilt), up: add(gn, g90, 0.35 * Math.cos(t * 0.012)) }; },
    };
  }

  /**
   * Der große Atemzug: in einem Zug von der Erde bis zum Rand des Sichtbaren – und wieder zurück zum selben Ort.
   * Läuft auf der Karte des Kosmos (dort gleitet der Maßstab über 19 Größenordnungen).
   */
  _breath(secs) {
    const c = this.c; if (c.mode !== 'map') c.setMode('map');
    const D0 = Math.log(Math.max(c.distance, R_EARTH * 2.7)), D1 = Math.log(R_UNIVERSE * 2.9), E0 = c.pos.earth.slice(), G = c.pos.galaxy;
    const e = galToEcl(0.35, 0.3, 1), l = Math.hypot(e[0], e[1], e[2]), yg = Math.atan2(e[0] / l, -e[1] / l), pg = Math.asin(e[2] / l), y0 = c.yaw, p0 = c.pitch;
    let dy = yg - y0; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const s = {
      anchor: 'sun', voice: 'earth', D: Math.exp(D0),
      map: (dt) => {
        this.t += dt; this._fade(dt);
        const k = Math.min(1, this.t / this.secs), out = k < 0.5 ? ease(k / 0.46) : 1 - ease((k - 0.54) / 0.46), D = Math.exp(mix(D0, D1, out)); s.D = D;
        // Blickpunkt: Erde → Sonne → Mitte der Milchstraße → Sonne, jeweils erst, wenn der Abstand dazwischen klein geworden ist
        const toSun = ease((Math.log10(D) - 11.2) / 1.6), lg = Math.log10(D), toGal = ease((lg - 19.6) / 1.5) * (1 - ease((lg - 23.2) / 1.2));
        const f = [0, 1, 2].map((i) => (c.pos.earth[i] || E0[i]) * (1 - toSun) + G[i] * toGal), keep = Math.exp(dt * 2.6);
        c.focus = 'sun'; c._turn = null; c.offset = mul(sub(f, c.pos.sun), keep);
        c.logD = c.logTarget = Math.log(D);
        const w = ease((lg - 17.5) / 3.2);
        c.yaw = y0 + dy * w + 0.42 * Math.sin(this.t * 0.02) * (1 - w * 0.5) + this.user.yaw; c.pitch = clamp(mix(mix(p0, 0.42, ease((lg - 8) / 3)), pg, w) + this.user.pitch, -1.5, 1.5);
        s.voice = lg < 11 ? 'earth' : lg < 14 ? 'saturn' : 'neptune';
      },
    };
    return s;
  }

  /** In der Karte gibt es kein Flugskript; dort ruft die Tour jedes Bild hier an. */
  tick(dt) { if (this.scene?.map) this.scene.map(dt); }

  /** Lichtlaufzeit bis zur Erde in Sekunden (für die Anzeige beim Hinausgleiten). */
  get lightSeconds() { return (this.scene?.D || 0) / C; }
}
void damp; void KPC;
