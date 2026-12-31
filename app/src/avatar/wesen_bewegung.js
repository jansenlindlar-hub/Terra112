// Wie sich ein Wesen bewegt – reine Rechnung, ohne Grafik (deshalb auch ohne Browser prüfbar).
//
// Es gibt keine aufgenommenen Bewegungen. Aus dem Gerüst (wesen_geruest.js) weiß dieses Modul, welche Ketten Beine, Arme, Flügel,
// Schweif oder Schleier sind. Für jeden Knoten sagt eine Haltung, wo er hinwill (Stand, Schritt, Griff, Schwimmstoß, Schwinge),
// und eine Feder zieht ihn dorthin: am Körper straff, zur Spitze hin weich. Nachschwingen, Peitschen und Einrollen entstehen
// dadurch von selbst, und jeder Übergang ist weich, weil sich nur das Ziel ändert, nie der Knoten springt.
//
// Beim Gehen setzt jedes Bein wirklich auf: Der Punkt am Boden bleibt fest, bis das Bein ihn loslässt. Erst dann fragt es, wie
// hoch der Boden dort ist, wo es als Nächstes hinwill.
//
// In engen Gängen weiß der Körper nichts von den Wänden, aber er weiß, woher er kommt: Dort war Platz. Darum legt er die Arme auf
// den Weg, den er gerade gegangen ist (eng), und nimmt sie so auch um Ecken mit, ohne irgendwo anzustoßen.
//
// Sitzt der Körper in etwas (sitz: Rand, an dem sich die Arme festhalten, und Beschleunigung des Gefährts), bleibt er dort, hält sich fest und
// schwankt nur mit; Einfälle ruhen solange.
//
// Gerechnet wird in einem Raum, der mitfährt, aber nicht mitdreht. So bleibt bei 200 km/h nichts zurück, und eine Drehung lässt
// die Glieder trotzdem nachziehen. Alle Felder werden einmal angelegt; je Bild entsteht kein Müll.

import { KNOTEN_MAX, PI, TAU, glatt, klemm, mix, rahmen } from './wesen_geruest.js';

const naeher = (rate, dt) => 1 - Math.exp(-rate * dt), winkel = (a) => { a = (a + PI) % TAU; return a < 0 ? a + PI : a - PI; };
// Zustand eines Beins (oder eines Arms, der gerade etwas tut)
const STAND = 0, SCHWUNG = 1, GESTE = 2, FREI = 3, SUCHT = 4;
// Der gemerkte Weg: so viele Stützpunkte, und so viele Stellen auf der daraus geglätteten Bahn
const SPUR = 56, BAHN = 26;
// Kleine Einfälle im Stehen: Name → Dauer in Sekunden, Gewicht. Was Arme braucht, fällt bei Wesen ohne Arme weg.
const EINFAELLE = { schau: [4.2, 3], kamera: [4.8, 2.6], taste: [4.6, 2.4], roll: [3.8, 2], gaehn: [3.6, 0.8], streck: [3.6, 1.1], schuettel: [1.2, 0.8], kratz: [3, 0.9], spiel: [3, 1.6] }, MIT_ARM = { taste: 1, kratz: 1 }, MUNTER = { streck: 1, schuettel: 1, taste: 1, kratz: 1 };
// Gefühle verschieben nur Ruhelagen. ohr: Ohren hoch/runter, lid: Oberlid, unter: Unterlid, schraeg: Lidneigung, pup: Pupille, hoch: Körperhöhe, nick: Kopf, hell: Leuchten, mund, federn: wippt
const GEFUEHL = {
  ruhig: { ohr: 0, lid: 0, unter: 0, schraeg: 0, pup: 0, hoch: 0, nick: 0, hell: 0, mund: 0, federn: 0 },
  froh: { ohr: 0.55, lid: 0.02, unter: 0.27, schraeg: -0.1, pup: 0.05, hoch: 0.045, nick: -0.05, hell: 0.35, mund: 0.25, federn: 1 },
  staunt: { ohr: 0.8, lid: 0.28, unter: -0.18, schraeg: 0, pup: 0.17, hoch: 0.07, nick: -0.08, hell: 0.2, mund: 0.75, federn: 0 },
  traurig: { ohr: -0.75, lid: -0.3, unter: 0.05, schraeg: 0.42, pup: 0.08, hoch: -0.07, nick: 0.3, hell: -0.35, mund: 0, federn: 0 },
  spricht: { ohr: 0.2, lid: 0.04, unter: 0.08, schraeg: 0, pup: 0.03, hoch: 0.02, nick: 0, hell: 0.12, mund: 0.4, federn: 0 },
}, FELDER = Object.keys(GEFUEHL.ruhig);

/** Öffnung des Schirms im Lauf eines Schwimmstoßes: langsam auf, rasch zu, gleiten */
const offen = (c) => { c -= Math.floor(c); return c < 0.5 ? glatt(0, 0.5, c) : c < 0.68 ? 1 - glatt(0.5, 0.68, c) : 0; };

export class Bewegung {
  /** @param {object} G Gerüst  @param {object[]} stoffe Ketten der Kleider (wesen_netz.js), hängen hinter denen des Körpers */
  constructor(G, stoffe = [], seed = 7) {
    this.G = G; this.K_ = G.ketten; this.stoffe = stoffe; const M = (this.M = Math.min(KNOTEN_MAX, G.knoten + stoffe.reduce((a, k) => a + k.n, 0))), f = (n) => new Float64Array(n), nb = G.beine.length; this._s = (seed * 7919 + 17) >>> 0;
    this.X = f(M * 3); this.V = f(M * 3); this.Z = f(M * 3); this.Z0 = f(M * 3); this.N = f(M * 3); this.D = f(M).fill(1); this.L = f(M); this.lam = f(M); this.aus = new Float32Array(KNOTEN_MAX * 8); this._r = f(14); this._r2 = f(14);
    // Beine: Zustand, Fortschritt, Haltepunkt, Abhebepunkt, Ziel (Weltpunkte)
    const ng = G.glieder.length; this.st_ = new Uint8Array(ng); this.u = f(ng); this.u0 = f(ng); this.F = f(ng * 3); this.Ab = f(ng * 3); this.B = f(ng * 3); this.frei = f(ng); this.rolle = f(ng); this.rolleV = f(ng); this.rolleZ = f(ng); this.lass = f(ng); this.wackel = f(ng); this.nein = f(ng); this.licht = f(ng); this.gArt = new Array(ng).fill(null); this.gT = f(ng); this.gD = f(ng); this.P = f(ng * 3); this.gZ = f(3);
    // Größen, nach denen sich alles richtet: Große Wesen schwingen langsamer (wie ein langes Pendel)
    this.H = G.hoehe; this.Lc = G.Lc; this.takt = klemm(Math.sqrt(1.25 / this.H), 0.45, 1.6) * G.plan.art.tempo; this.weich = 0.6 + 0.8 * G.plan.art.feder; this.zuck = G.plan.art.zuck || 0; this.starr = false; this.vn = Math.sqrt(15.7 * this.Lc); const auf = (this.auf = G.plan.rumpf.auf);
    // Ruheplätze der Füße in Achsen des Körpers
    this.heim = f(ng * 4); this.reihe = f(ng); const zeilen = []; G.glieder.forEach((k, j) => { if (k.rolle !== 'bein') return; const h = G.stand, g = k.g; if (k.kranz) { const e = Math.sqrt(Math.max(0.04, (0.87 * k.Lc) ** 2 - h * h)) * mix(0.15, 1, g.spreiz); this.heim[j * 4] = k.w + k.eigen[1] * 0.1; this.heim[j * 4 + 1] = k.r0 + e + k.eigen[0] * 0.08 * k.Lc; } else { const q = G.rumpf.q(k.ta), i = Math.min(G.rumpf.n - 2, Math.floor(q)), z = mix(G.rumpf.rz[i], G.rumpf.rz[i + 1], q - i), e = Math.sqrt(Math.max(0.0004, (0.96 * k.Lc) ** 2 - h * h)) * mix(0.06, 1, g.spreiz), x = Math.sin(k.w) * k.r0; this.heim[j * 4] = x + (k.seite || 0) * e; this.heim[j * 4 + 1] = z + (k.reihen > 1 ? (0.5 - k.p / (k.reihen - 1)) * 0.5 * g.spreiz * k.Lc : 0); zeilen.push([z - k.p * 0.01, j]); } });
    zeilen.sort((a, b) => b[0] - a[0]); let n = -1, letzt = 1e9; for (const [z, j] of zeilen) { if (letzt - z > 0.02) { n++; letzt = z; } this.reihe[j] = n; } this.reihen = n + 1; this.paare = G.beine.some((k) => !k.kranz); this.beinJ = G.glieder.map((k, j) => (k.rolle === 'bein' ? j : -1)).filter((j) => j >= 0);
    // Wer greifen, winken, tasten kann: Arme, sonst eins von vielen Beinen
    this.haende = G.glieder.map((k, j) => (k.rolle === 'arm' || (k.rolle === 'bein' && k.kranz && k.g.steif < 0.5 && nb >= 5) ? j : -1)).filter((j) => j >= 0);
    // Körper
    this.K = f(3); this.KV = f(3); this.W = f(2); this.WV = f(2); this.R = f(9); this.yaw = 0; this.yawV = 0; this.st = 1; this.stV = 0; this.kopf = f(3); this.kopfV = f(3); this.kopfZ = f(3); this.ohr = f(2); this.ohrV = f(2); this.atem = 0; this.atemP = 0; this.enge = 0; this.muehe = 0; this.blick_ = f(3); this.gierZ = f(2);
    // Augen
    this.auge = new Float32Array(24); this.pup = 0.36; this.lidO = 0.8; this.lidU = 0; this.schraeg = 0; this.zu = 0; this.mund = 0; this._blinzT = 2; this._blinzS = 9; this._sakk = 0; this.ziel = null; this._ziel = { x: 0, y: 0, z: 0 }; this.kam = { x: 0, y: 1, z: 5, da: false };
    this.gef = 'ruhig'; this.gefT = 1e9; this.Gf = { ...GEFUEHL.ruhig }; this.hell = 0; this.wellen = [{ q: 9, k: 0 }, { q: 9, k: 0 }, { q: 9, k: 0 }]; this._wn = 0;
    // Ablauf
    this.an = false; this.px = this.py = this.pz = 0; this.v = f(3); this.a = f(3); this.phase = 0; this.c = 0.2; this.oeff = 0; this.kraft = 0.4; this.schnell = 0; this.segel = 0; this.nass = 0; this.oben = 0; this.wasser = 0; this.tauch = 0; this.flach = 0; this.war = ''; this.zeit = seed * 1.7; this.steht = 0; this.ruhe = 0; this.luftT = 0; this.vyAlt = 0; this.einfall = null; this.eT = 0; this.eD = 0; this.eR = 1; this._naechst = 2.5; this._halt = 0; this.hang = f(2); this.lift = 1; this.moment = 0; this.stossT = 9; this.agl = 0; this.spann = 0; this.tarn = 0; this.tarnZ = 0; this.tarnT = 0.6;  this.eng = 0; this.engZ = 0; this.raum = 0; this.schlag = 0; this.schlagP = 0; this._dt = 0.016; this.gang = { halt: 0.6, weg: 1, dauer: 1, galopp: 0, vh: 0 }; this.weg = f(SPUR * 2); this.wegN = 0; this.wegI = 0; this.bahn = f((BAHN + 1) * 4); this.bahnL = 0; this._bp = f(4); this.gasse = 0;
    for (const k of G.ketten) for (let i = 0; i < k.n; i++) this.lam[k.o + i] = k.art === 'rumpf' ? (auf > 0.5 ? 0.3 * (1 - k.s[i]) : 0.1 + 0.3 * (1 - k.s[i])) : k.art === 'glied' ? 0.32 + 0.68 * k.s[i] : 0.12 * (1 - k.s[i]);
    /** Meldungen: Schwimm- oder Flügelstoß (Stärke 0…1), aufgesetzter Fuß (Stärke), Lichtlauf (Stärke), Blasen (Stärke) */
    this.onstoss = null; this.ontritt = null; this.onlicht = null; this.onblasen = null;
  }
  _z() { this._s = (Math.imul(this._s, 1664525) + 1013904223) >>> 0; return this._s / 4294967296; }
  _w(a, b) { return a + (b - a) * this._z(); }

  // ─────────────────────────────────────────────────────── Aufträge von außen ──

  /** Zu einem Punkt der Welt schauen (null: wieder nach eigenem Sinn) */
  blick(x, y, z) { if (x === null || x === undefined) { this.ziel = null; return; } this._ziel.x = x; this._ziel.y = y; this._ziel.z = z; this.ziel = this._ziel; }
  gefuehl(name = 'ruhig', dauer = 0) { this.gef = GEFUEHL[name] ? name : 'ruhig'; this.gefT = dauer > 0 ? dauer : 1e9; if (name === 'staunt') { this.stV += 0.9; this.KV[1] += 0.35 * this.H * this.takt; } if (name === 'froh') this.KV[1] += 0.45 * this.H * this.takt; }
  /** Der Maßstab ändert sich (r = alt durch neu): Orte in der Welt bleiben, wo sie sind, der Körper wächst oder schrumpft darum herum */
  umrechnen(r) { this.px *= r; this.py *= r; this.pz *= r; for (const Q of [this.F, this.Ab, this.B, this.gZ, this.weg]) for (let i = 0; i < Q.length; i++) Q[i] *= r; for (let i = 0; i < 3; i++) { this.v[i] *= r; this.a[i] *= r; } }
  /** Licht läuft vom Kopf bis in die Spitzen */
  welle(k = 1) { const w = this.wellen[(this._wn = (this._wn + 1) % 3)]; w.q = -0.12; w.k = k; }
  /** Ein Arm greift zu einem Punkt der Welt und kehrt zurück. @returns {number} Nummer des Arms, −1: gerade nicht möglich */
  greif(x, y, z) {
    const w = Math.atan2(x - this.px, z - this.pz); let b = -1, bw = 9; for (const j of this.haende) { if (this.gArt[j] === 'greif') continue; const k = this.G.glieder[j], d = Math.abs(winkel(this.yaw + (k.kranz ? k.w : (k.seite || 0) * 0.6) - w)); if (d < bw) { bw = d; b = j; } }
    if (b < 0) return -1; this.gZ[0] = x; this.gZ[1] = y; this.gZ[2] = z; this._geste(b, 'greif', 1.5 / Math.sqrt(this.takt)); return b;
  }
  _geste(j, art, d) { this.gArt[j] = art; this.gT[j] = 0; this.gD[j] = d; this.st_[j] = GESTE; }

  // ──────────────────────────────────────────────────────────────── Ein Bild ──

  /**
   * @param {number} dt  @param {number} x,y,z Fußpunkt in der Welt  @param {number} psi Drehung der Figur um y (schaut entlang +Z)
   * @param {object} s Zustand wie bei createAvatar, dazu boden(x, z) → Höhe, wasser: Tiefe der Füße unter der Oberfläche in m, tauch: beim Tauchen dieselbe, wie sie wirklich ist
   */
  update(dt, x, y, z, psi, s) {
    if (!this.an) { this.an = true; this._anfang(x, y, z, psi, s); }
    if (!(dt > 0)) { this._ausgabe(psi); return; }
    if (this.zuck > 0.01 && !this._zuckt(dt)) { this._ausgabe(psi); return; } if (this.zuck > 0.01) dt = this._zdt;
    dt = Math.min(dt, 0.1); this._dt = dt; this.zeit += dt; this.sitz = s.sitz || null; this.reicht = s.sitz ? null : s.reicht || null; this._bild = (this._bild || 0) + 1; this._lage(dt, x, y, z, s); this._ablauf(dt, psi, s); this._schritte(dt, psi, s); this._koerper(dt, psi, s); this._schauen(dt, s); this._ketten(dt, s); this._augen(dt, s); this._ausgabe(psi);
  }
  /**
   * Falsche Bewegung: Der Körper hält mitten in der Bewegung inne, die Welt läuft weiter, dann reißt er sich in einem Ruck nach.
   * Wer hinsieht, sieht nie, wie es sich bewegt – nur, dass es woanders steht. @returns {boolean} true: jetzt nachrücken
   */
  _zuckt(dt) {
    this._zr = (this._zr || 0) + dt; if ((this._zw = (this._zw ?? 0) - dt) > 0) { this.starr = true; return false; } const z = this.zuck, v = Math.hypot(this.v[0], this.v[2]), lang = this._z() < 0.12 * z && v < 0.3; this._zw = lang ? this._w(0.5, 1.7) * z : z * this._w(0.03, v > 0.3 ? 0.14 : 0.34) * (this._z() < 0.3 ? 0.2 : 1); this._zdt = klemm(this._zr, 0.008, 0.1); this._zr = 0; this.starr = false;
    if (this._z() < 0.05 * z) { this.kopfV[0] += this._w(-16, 16) * z; this.kopfV[2] += this._w(-13, 13) * z; } if (this._z() < 0.07 * z) { const G = this.G, k = G.glieder[Math.floor(this._z() * G.glieder.length)]; if (k) for (let i = 2; i < k.n; i++) { const m = (k.o + i) * 3, a = 5 * z * this.H * 0.4 * (i / k.n); this.V[m] += this._w(-a, a); this.V[m + 1] += this._w(-a, a); this.V[m + 2] += this._w(-a, a); } } return true;
  }
  /** Erste Haltung ohne Vorgeschichte: Alles steht schon, wo es hinwill */
  _anfang(x, y, z, psi, s) {
    this.px = x; this.py = y; this.pz = z; this.yaw = psi; this.K[1] = this.G.stand; this.agl = s.agl || 0; const am = this._am(s); this.war = am ? 'boden' : 'luft'; this.G.glieder.forEach((k, j) => { this.rolle[j] = klemm(k.g.roll, -1, 2); this.frei[j] = am && k.rolle === 'bein' ? 0 : 1; this.st_[j] = am && k.rolle === 'bein' ? STAND : FREI; this.u[j] = 1; if (k.rolle === 'bein') { this._heimat(j, psi, 1, 0, 0); this.F[j * 3] = this.B[j * 3]; this.F[j * 3 + 2] = this.B[j * 3 + 2]; this.F[j * 3 + 1] = this._hoehe(s, this.B[j * 3], this.B[j * 3 + 2]); } });
    this._dreh(); this.hart = true; this._dt = 0.016; this._ketten(0.016, s); this.hart = false; this._augen(0.001, s);
  }
  _am(s) { return s.mode === 'idle' || s.mode === 'walk' || s.mode === 'run'; }
  /** Höhe des Bodens; was zu weit über oder unter den Füßen liegt, erreicht das Bein nicht */
  _hoehe(s, x, z) { if (s.sitz) return this.py + s.sitz.h; const m = this.Lc * (this.langt ??= this.G.beine.some((k) => k.kranz && k.g.steif < 0.3) ? 0.95 : 0.55); let h = this.py - (this.agl || 0); if (s.boden) { const g = s.boden(x, z); if (Number.isFinite(g)) h = klemm(g, h - m, h + m); } return h; }

  /** Weg, Tempo, Beschleunigung aus dem Ort selbst – das stimmt auch, wenn jemand anders die Figur führt */
  _lage(dt, x, y, z, s) {
    let dx = x - this.px, dy = y - this.py, dz = z - this.pz; const am = this._am(s);
    if (Math.hypot(dx, dy, dz) > (am ? 0.8 + 11 * dt : 4 + 460 * dt)) { for (let j = 0; j < this.st_.length; j++) { const a = j * 3; this.F[a] += dx; this.F[a + 1] += dy; this.F[a + 2] += dz; this.Ab[a] += dx; this.Ab[a + 1] += dy; this.Ab[a + 2] += dz; this.B[a] += dx; this.B[a + 1] += dy; this.B[a + 2] += dz; } this.neuStand = true; dx = dy = dz = 0; this.v.fill(0); this.a.fill(0); this.wegN = 0; }      // versetzt: alles kommt mit, nichts zieht sich quer durchs Land
    this.px = x; this.py = y; this.pz = z; this.agl = s.agl || 0; this.raum += ((s.raum || 0) - this.raum) * naeher(2.5, dt); this._merke(); const k = naeher(20, dt), ka = naeher(13, dt); if (s.sitz) { for (let i = 0; i < 3; i++) { this.v[i] = 0; this.a[i] += (klemm(s.sitz.a[i], -26, 26) - this.a[i]) * ka; } return; } for (let i = 0; i < 3; i++) { const v0 = this.v[i], d = (i === 0 ? dx : i === 1 ? dy : dz) / dt; this.v[i] += (d - v0) * k; this.a[i] += (klemm((this.v[i] - v0) / dt, -60, 60) - this.a[i]) * ka; }
  }

  /** Woher der Körper kam: alle paar Zentimeter ein Punkt */
  _merke() { const W = this.weg, i = this.wegI * 2; if (this.wegN && Math.hypot(this.px - W[i], this.pz - W[i + 1]) < 0.055 * this.Lc) return; this.wegI = (this.wegI + 1) % SPUR; this.wegN = Math.min(SPUR, this.wegN + 1); W[this.wegI * 2] = this.px; W[this.wegI * 2 + 1] = this.pz; }
  /** Die Bahn hinter dem Körper, gleichmäßig verteilt und geglättet: je Stelle Ort (x, z) und Richtung nach hinten. Wo der gemerkte Weg endet, geht es geradeaus weiter */
  _bahnen(psi) {
    const B = this.bahn, W = this.weg, h = (this.bahnL = (this.Lc * 1.95) / BAHN), fx = -Math.sin(psi), fz = -Math.cos(psi); let x = this.px, z = this.pz, dx = fx, dz = fz, i = this.wegI, n = this.wegN, rest = h, ax = x, az = z; B[0] = x; B[1] = z; for (let k = 1; k <= BAHN; ) {
      let l = 0; if (n > 0) { const ex = W[i * 2] - ax, ez = W[i * 2 + 1] - az; l = Math.hypot(ex, ez); if (l > 1e-4) { dx = ex / l; dz = ez / l; } if (l < rest) { rest -= l; ax += ex; az += ez; i = (i + SPUR - 1) % SPUR; n--; continue; } } ax += dx * rest; az += dz * rest; B[k * 4] = ax; B[k * 4 + 1] = az; rest = h; k++; }
    for (let d = 0; d < 2; d++) { let vx = B[0], vz = B[1]; for (let k = 1; k < BAHN; k++) { const m = k * 4, a = B[m], b = B[m + 1]; B[m] = (vx + 2 * a + B[m + 4]) / 4; B[m + 1] = (vz + 2 * b + B[m + 5]) / 4; vx = a; vz = b; } }
    for (let k = 0; k <= BAHN; k++) { const a = Math.max(0, k - 1) * 4, b = Math.min(BAHN, k + 1) * 4, ex = B[b] - B[a], ez = B[b + 1] - B[a + 1], l = Math.hypot(ex, ez) || 1; B[k * 4 + 2] = ex / l; B[k * 4 + 3] = ez / l; }
  }
  /** Stelle d (hinter dem Körper positiv, davor negativ), um q nach links versetzt → this._bp: x, z, Richtung */
  _aufBahn(d, q) { const B = this.bahn, P = this._bp, t = klemm(d / this.bahnL, 0, BAHN - 1e-4), k = Math.floor(t) * 4, f = t - Math.floor(t), rx = mix(B[k + 2], B[k + 6], f), rz = mix(B[k + 3], B[k + 7], f), vor = Math.min(0, d) + Math.max(0, d - this.bahnL * BAHN); P[0] = mix(B[k], B[k + 4], f) + rx * vor - rz * q; P[1] = mix(B[k + 1], B[k + 5], f) + rz * vor + rx * q; P[2] = rx; P[3] = rz; return P; }

  /** Was gerade geschieht: Stehen, Gehen, Springen, Fallen, Fliegen, Schwimmen – und die Übergänge dazwischen */
  _ablauf(dt, psi, s) {
    const G = this.G, am = this._am(s), tief = s.wasser || 0, jet = s.mode === 'jet' || s.mode === 'glide' || s.mode === 'swim', nass = !am && (tief > 0.1 * this.H || s.mode === 'swim'), nun = am ? 'boden' : nass ? 'wasser' : jet ? 'flug' : 'luft', tempo = Math.hypot(this.v[0], this.v[2]), H = this.H, gr = Math.sqrt(H / 1.2); this.wasser = tief; this.tauch = s.tauch || 0; this.flach = this.tauch > 0 ? glatt(1.65 * H, 1.05 * H, this.tauch) * (1 - glatt(0.5, 1.6, this.v[1])) : 0;
    if (nun !== this.war) {
      if (this.war === 'boden') { // Abheben: Die Füße halten noch einen Augenblick fest, die Beine werden lang und schnappen nach
        this.luftT = 0; for (const j of this.beinJ) this.lass[j] = (nun === 'luft' ? 0.05 : 0.1) + 0.07 * this._z(); this.stV -= 3; this.KV[1] -= (nun === 'luft' ? 2.2 : 0.8) * gr; if (nun !== 'luft') { this.c = 0.46; this.oeff = 1; this.schlagP = 0; } this._einfallEnde();
      } else if (nun === 'boden') { // Aufsetzen: stauchen, Beine spreizen, nachfedern
        const w = Math.min(10, Math.max(0, -this.vyAlt)); this.KV[1] -= (0.4 + w * 0.33) * gr; this.stV -= 1 + w * 0.6; for (const j of this.beinJ) { const k = G.glieder[j], o = j * 3, i = (k.o + k.fest) * 3; this._heimat(j, psi, 1.05 + 0.02 * w, tempo * 0.05, 0); const zu = Math.hypot(this.X[i] - this.B[o] + this.px, this.X[i + 2] - this.B[o + 2] + this.pz) > this.Lc * 0.5; this.F[o] = zu ? this.B[o] : this.px + this.X[i]; this.F[o + 2] = zu ? this.B[o + 2] : this.pz + this.X[i + 2]; this.F[o + 1] = this._hoehe(s, this.F[o], this.F[o + 2]); this.st_[j] = STAND; this.gArt[j] = null; this.wackel[j] = this._z() * 0.35; } if (this.ontritt) this.ontritt(0.5 + w * 0.05); if (w > 2.5) this.welle(0.3 + w * 0.05);
      } else { this.c = 0.46; this.oeff = Math.max(this.oeff, 0.6); this.schlagP = 0; if (nun === 'wasser' && this.onblasen) this.onblasen(1); }
      this.war = nun;
    }
    if (this.neuStand) { this.neuStand = false; if (am) for (const j of this.beinJ) this.F[j * 3 + 1] = this._hoehe(s, this.F[j * 3], this.F[j * 3 + 2]); }
    if (!am) { this.luftT += dt; this.vyAlt = Math.min(0, mix(this.vyAlt, this.v[1], naeher(30, dt))); } else this.vyAlt *= Math.exp(-dt * 8);
    const flug = nun === 'flug', wasser = nun === 'wasser'; this.nass += ((wasser ? 1 : 0) - this.nass) * naeher(5, dt); this.oben += ((wasser ? glatt(1.25 * H, 0.85 * H, tief) : 0) - this.oben) * naeher(2.5, dt); this.schnell += ((flug ? glatt(20, 46, tempo) : 0) - this.schnell) * naeher(1.8, dt); this.segel += ((flug ? glatt(2.5, 8, tempo) * (1 - 0.7 * glatt(2.5, 9, this.v[1])) : 0) - this.segel) * naeher(1.7, dt); this.spann += ((flug || nun === 'luft' ? 1 : wasser ? 0.55 : 0) - this.spann) * naeher(flug ? 5 : 3.4, dt); this.muehe += ((tempo > this.vn * 0.5 && am ? 1 : flug || wasser ? 0.3 : 0) - this.muehe) * naeher(tempo > this.vn * 0.5 ? 0.35 : 0.16, dt);
    // Schirm und Schwingen: Kraft aus Schub, Steigen und Antritt
    if (flug || wasser) {
      const steig = this.v[1], th = typeof s.thrust === 'number' ? s.thrust : 0.45, zug = wasser ? 0.1 + 0.16 * Math.hypot(tempo, steig) + 0.05 * Math.hypot(this.a[0], this.a[1], this.a[2]) : 0.14 + 0.5 * (th - 0.35) + Math.max(0, steig) * 0.07 + Math.min(0.3, tempo * 0.012) + Math.hypot(this.a[0], this.a[2]) * 0.018; this.kraft += (klemm(zug, 0.1, 1) - this.kraft) * naeher(2.6, dt);
      const dauer = (wasser ? mix(3.1, 1.35, this.kraft) : mix(2.1, 0.95, this.kraft)) * mix(1, 0.62 / this.takt, 0.7), c0 = this.c; let r = dt / dauer; if (steig < -1 && !wasser && this.c > 0.4 && this.c < 0.5 && this._halt < 3) { r *= 0.03; this._halt += dt; }   // sinkend trägt der offene Schirm
      this.c += r; if (this.c > 1) this.c -= 1; if (this.c > 0.6) this._halt = 0; if (c0 < 0.55 && this.c >= 0.55 && G.stil.schirm && this.oben < 0.6 && this.segel < 0.75) this._stoss(wasser);
      const gleitet = flug && steig < -0.5 && tempo > 9 ? 0.25 : 1, om = TAU * (wasser ? 0.5 : mix(0.75, 1.55, this.kraft)) * this.takt / 0.64; this.schlag += (mix(0.35, 1, this.kraft) * gleitet - this.schlag) * naeher(2, dt); const p0 = this.schlagP; this.schlagP = (this.schlagP + dt * om) % TAU; if (p0 < PI * 0.5 && this.schlagP >= PI * 0.5 && (G.stil.schwingen || this.segel > 0.6) && this.schlag > 0.4 && this.onstoss) this.onstoss(0.35 * this.schlag, false);
    } else if (nun === 'luft') { const z = glatt(2.6, -3.5, this.v[1]); this.oeff += (z - this.oeff) * naeher(z > this.oeff ? 6 : 12, dt); this.c = 0.46; this.schlagP = (this.schlagP + dt * 8 * this.takt) % TAU; } else this.oeff += (0 - this.oeff) * naeher(7, dt);
    this.tarn = this.tarn < this.tarnZ ? Math.min(this.tarnZ, this.tarn + dt / this.tarnT) : Math.max(this.tarnZ, this.tarn - dt / 0.45); this.eng += (this.engZ - this.eng) * naeher(4.5, dt); this.gasse = this.G.beine[0]?.kranz ? glatt(0.3, 0.9, this.eng) : 0; if (this.gasse > 0.01) this._bahnen(psi);
    this.stossT += dt; for (const w of this.wellen) if (w.k > 0) { w.q += dt * 0.95; if (w.q > 1.25) w.k = 0; }
    // Gefühl
    if (this.gefT < 1e8 && (this.gefT -= dt) < 0) { this.gef = 'ruhig'; this.gefT = 1e9; } const Z = GEFUEHL[this.gef], kg = naeher(5, dt); for (const f of FELDER) this.Gf[f] += (Z[f] - this.Gf[f]) * kg;
    // Ruhe und Einfälle
    if (am && tempo < 0.14) { this.steht += dt; this.ruhe += ((this.steht > 26 && this.gef === 'ruhig' && !this.ziel && this.tarn < 0.4 ? 1 : 0) - this.ruhe) * naeher(0.5, dt); if (s.sitz) { this.steht = 0; if (this.einfall) this._einfallEnde(); } else if (this.tarnZ < 0.3) this._denke(dt); else if (this.einfall) this._einfallEnde(); } else { if (this.steht > 1) this._einfallEnde(); this.steht = 0; this.ruhe += (0 - this.ruhe) * naeher(3.5, dt); this._naechst = 2.4 + 2 * this._z(); }
  }
  _stoss(wasser) { this.stossT = 0; const k = mix(0.45, 1, this.kraft), g = this.H * this.takt * (wasser ? 0.62 : 0.85); for (let i = 0; i < 3; i++) this.KV[i] += this.R[3 + i] * g * k; this.stV += 1.1 * k; if (this.onstoss) this.onstoss(k, true); if (wasser && this.onblasen) this.onblasen(0.4 * k); }

  // ─────────────────────────────────────────────────────────────── Einfälle ──

  _darf(k) { return k !== this._letzter && !(MIT_ARM[k] && (!this.haende.length || this.eng > 0.25)) && !(this.ruhe > 0.4 && MUNTER[k]) && !(k === 'roll' && !this.G.stil.schirm); }
  _denke(dt) {
    if (this.einfall) { this.eT += dt; if (this.eT > this.eD) this._einfallEnde(); return; } if ((this._naechst -= dt) > 0 || this.gef !== 'ruhig' || this.ziel) return;
    let sum = 0; for (const k in EINFAELLE) if (this._darf(k)) sum += EINFAELLE[k][1]; let r = this._z() * sum; for (const k in EINFAELLE) if (this._darf(k) && (r -= EINFAELLE[k][1]) <= 0) { this.tu(k); return; }
  }
  /** Einen Einfall jetzt haben (auch zum Prüfen) */
  tu(k) {
    if (!EINFAELLE[k]) return; this.einfall = this._letzter = k; this.eT = 0; this.eD = EINFAELLE[k][0] * this._w(0.9, 1.2); this.eR = this._z() < 0.5 ? -1 : 1; this._sakk = 0; const h = this.haende.length > 0;
    if (k === 'taste' && h) { this._geste(this._vorn(this.eR), 'taste', this.eD); if (this._z() < 0.45) this._geste(this._vorn(-this.eR), 'taste', this.eD * 0.8); } else if (k === 'kratz' && h) this._geste(this._vorn(this.eR, 1), 'kratz', this.eD); else if (k === 'kamera') this.eWink = h && this.eng < 0.25 && this._z() < 0.55 ? 1 : 0; else if (k === 'spiel') this.welle(0.8);
  }
  _einfallEnde() { this.einfall = null; this.eWink = 0; this._naechst = this.ruhe > 0.4 ? this._w(6, 12) : this._w(1.8, 6); }
  /** Der vordere Arm auf einer Seite (n: wie viele weiter außen) – gemessen am Kopf, nicht an den Füßen */
  _vorn(seite, n = 0) { let b = this.haende[0], bw = 99; const z = this.kopf[0] + seite * (0.4 + n * 0.78); for (const j of this.haende) { const k = this.G.glieder[j], d = Math.abs(winkel((k.kranz ? k.w : (k.seite || 0) * 0.6) - z)); if (d < bw) { bw = d; b = j; } } return b; }

  // ──────────────────────────────────────────────────────────────── Schritte ──

  /** Ruheplatz des Fußes j in der Welt, vor: Meter voraus in Laufrichtung, zeit: so viele Sekunden voraus → this.B */
  _heimat(j, psi, weit, vor, zeit) {
    const o = j * 3, h = j * 4, k = this.G.glieder[j]; if (this.sitz && k.kranz) { const w = this.heim[h], r = this.sitz.r; this.B[o] = this.px + Math.sin(w) * r; this.B[o + 2] = this.pz + Math.cos(w) * r * 1.12; return; } let x, z; if (k.kranz) { const w = this.heim[h], r = this.heim[h + 1] * weit * (1 - 0.35 * this.raum), e = Math.min(this.eng, 0.5) * 0.7, a = Math.sin(w) * r * (1 - 0.8 * e), b = Math.cos(w) * r, c = Math.cos(psi), s = Math.sin(psi); x = a * c + b * s; z = -a * s + b * c; } else { const a = this.heim[h] * mix(1, weit, 0.6) * (1 - 0.55 * this.eng), b = this.heim[h + 1], c = Math.cos(psi), s = Math.sin(psi); x = a * c + b * s; z = -a * s + b * c; }
    { const hx = this.hang[0], hz = this.hang[1], h2 = hx * hx + hz * hz; if (h2 > 0.02) { const f = ((1 - 1 / Math.sqrt(1 + h2)) * (x * hx + z * hz)) / h2; x -= hx * f; z -= hz * f; } }       // am Hang gemessen, nicht auf der Karte
    this.B[o] = this.px + x + this.v[0] * zeit + (this._rx || 0) * vor; this.B[o + 2] = this.pz + z + this.v[2] * zeit + (this._rz || 0) * vor;
    if (k.kranz && this.gasse > 0.01) { const [d, q] = this._platz(k), P = this._aufBahn(d - Math.hypot(this.v[0], this.v[2]) * zeit - vor * (k.platz[2] ? 0.35 : 0.8), q); this.B[o] += (P[0] - this.B[o]) * this.gasse; this.B[o + 2] += (P[1] - this.B[o + 2]) * this.gasse; }
    // Kein Fuß tritt durch eine Wand: Der Schritt endet davor (s.reicht, infinity/). Geprüft wird jedes Bein in jedem dritten Bild
    if (this.reicht) { const dx = this.B[o] - this.px, dz = this.B[o + 2] - this.pz, l = Math.hypot(dx, dz), W = (this.wandweit ||= new Float32Array(this.st_.length).fill(9)); if (l > 0.05) { if ((this._bild + j) % 3 === 0 || !(this._bild > 3)) { const y = this.py + 0.3 * this.H, m = 1 + 0.12 * this.H / l, t = this.reicht(this.px, y, this.pz, this.px + dx * m, y, this.pz + dz * m); W[j] = t >= 1 ? 9 : Math.max(0.1 * this.H, t * l * m - 0.07 * this.H); } if (W[j] < l) { this.B[o] = this.px + (dx / l) * W[j]; this.B[o + 2] = this.pz + (dz / l) * W[j]; } } }
  }

  /** Wohin ein Arm in einem engen Gang gehört: [Meter hinter dem Körper, seitlich]. Das vorderste Paar tastet dicht vor dem Leib, die übrigen liegen hintereinander auf dem Weg */
  _platz(k) { return (k.platz ||= (() => { const c = Math.cos(k.w), s = Math.sin(k.w), vorn = c > 0.8; return [this.Lc * (vorn ? -0.24 : 0.36 - 0.52 * c), this.G.r * Math.sign(s) * (vorn ? 0.3 : (0.24 + 0.58 * Math.abs(s) ** 1.5) * (1 + 0.24 * c)), vorn]; })()); }

  _schritte(dt, psi, s) {
    const am = this.war === 'boden', v = Math.hypot(this.v[0], this.v[2]), geht = am && v > 0.16, G = this.G, Lc = this.Lc, nb = this.beinJ.length; if (v > 0.05) { this._rx = this.v[0] / v; this._rz = this.v[2] / v; } if (!nb) { if (am) this.phase = (this.phase + dt * (0.35 + v / (1.6 * this.H))) % 1; this.lift = 1 + 0.4 * Math.sin(this.phase * TAU); return; }
    // Gangart: Je schneller (gemessen an der Beinlänge), desto länger der Weg am Boden und desto kürzer der Halt; dann wird Trab, dann Sprung daraus
    const vh = v / this.vn, halt = vh < 0.35 ? mix(0.7, 0.58, glatt(0.05, 0.35, vh)) : mix(0.58, 0.36, glatt(0.35, 1.15, vh)), weg = Lc * klemm(0.24 + 0.85 * vh, 0.24, 1.05) * (this.paare ? 0.92 : 1) * (1 - 0.42 * this.raum), dauer = weg / (halt * Math.max(v, 0.18 * this.vn * 0.5)), galopp = nb > 2 ? glatt(0.62, 0.95, vh) : 0, gross = (mix(1, 0.88, galopp) - 0.16 * this.ruhe) * (1 + (0.2 - 0.34 * this.raum - 0.3 * this.eng) * this.tarn), g = this.gang; g.halt = halt; g.weg = weg; g.dauer = dauer; g.galopp = galopp; g.vh = vh; if (geht) this.phase = (this.phase + dt / dauer) % 1; let lift = 0, mom = 0, unterwegs = 0; for (const j of this.beinJ) if (this.st_[j] === SCHWUNG) unterwegs++;
    for (let bi = 0; bi < nb; bi++) {
      const j = this.beinJ[bi], k = G.glieder[j], o = j * 3; this.wackel[j] = Math.max(0, this.wackel[j] - dt); const wo = k.kranz ? psi + k.w : 0, cr = k.kranz ? Math.sin(wo) * (this._rx || 0) + Math.cos(wo) * (this._rz || 0) : this.reihen > 1 ? 1 - (2 * this.reihe[j]) / (this.reihen - 1) : 0;
      if (this.st_[j] === GESTE) { if ((this.gT[j] += dt) > this.gD[j] || !am) { this.gArt[j] = null; if (am) this._hebe(j); else this.st_[j] = FREI; } if (am) continue; }
      if (!am) { // in der Luft: loslassen, frei schwingen, vor dem Aufsetzen nach dem Boden suchen
        if (this.st_[j] !== FREI && this.st_[j] !== SUCHT) { this.lass[j] -= dt; const l = Math.hypot(this.F[o] - this.px - this.K[0], this.F[o + 1] - this.py - this.K[1], this.F[o + 2] - this.pz - this.K[2]); if (this.lass[j] < 0 || l > k.Lc * (k.g.steif > 0.5 ? 1.06 : 1.5)) this.st_[j] = FREI; else continue; }
        const nah = this.war !== 'wasser' && this.agl < 0.3 * this.H * 0.8 + Math.max(0, -this.v[1]) * 0.1 && this.v[1] < 0.6 && v < 3.4 && this.luftT > 0.3; if (nah) { this._heimat(j, psi, 1.04, 0, 0); this.F[o] = this.B[o]; this.F[o + 2] = this.B[o + 2]; this.F[o + 1] = this.py - this.agl; this.st_[j] = SUCHT; } else this.st_[j] = FREI; continue;
      }
      if (this.st_[j] === FREI || this.st_[j] === SUCHT) this.st_[j] = STAND;
      const li = k.seite < 0 ? 1 : 0, ver = k.kranz ? mix((k.j % 2) * 0.5 + 0.045 * cr, cr > 0 ? 0.04 * (k.j % 2) : 0.5 + 0.04 * (k.j % 2), galopp) : mix(0.5 * li + this.reihe[j] * mix(0.25, 0.5, glatt(0.16, 0.42, vh)), 0.5 * (this.reihe[j] % 2) + 0.12 * li, galopp), p = (this.phase + ver + 3) % 1, ab = Math.hypot(this.F[o] - this.px, this.F[o + 2] - this.pz);
      if (this.st_[j] === STAND) {
        if (geht) { if ((p > halt && this.wackel[j] <= 0) || (k.kranz && ab > k.r0 + 1.22 * k.Lc)) { this._hebe(j); this.u0[j] = p > halt ? (p - halt) / (1 - halt) : 0; } else { const q = Math.sin(PI * klemm(p / halt, 0, 1)); lift += q; mom += q * cr; } }
        else { // Stehen: Wer zu weit vom Platz steht, stellt sich um – nie zwei Nachbarn zugleich
          this._heimat(j, psi, gross, 0, 0); const e = Math.hypot(this.F[o] - this.B[o], this.F[o + 2] - this.B[o + 2]), nb1 = this.beinJ[(bi + 1) % nb], nb2 = this.beinJ[(bi + nb - 1) % nb]; lift += 0.55; const frei = nb === 2 ? this.st_[nb1] !== SCHWUNG : this.st_[nb1] !== SCHWUNG && this.st_[nb2] !== SCHWUNG; if (e > (0.13 + 0.1 * this.wackel[j]) * Lc && unterwegs < Math.max(1, nb * 0.38) && frei) { this._hebe(j); unterwegs++; } else if (nb > 3 && this.steht > 1.5 && unterwegs < 1 && this._z() < dt * 0.045 * (1 - this.ruhe)) { this._hebe(j); unterwegs++; }
        }
      }
      if (this.st_[j] === SCHWUNG) {
        const T = geht ? Math.max(0.13, (1 - halt) * dauer) : 0.42 / Math.max(0.6, this.takt); if (geht) { const q = p > halt ? (p - halt) / (1 - halt) : 1; this.u[j] = Math.max(this.u[j] + (dt / T) * 0.6, klemm((q - this.u0[j]) / Math.max(0.05, 1 - this.u0[j]), 0, 1)); } else this.u[j] += dt / T;
        const rest = Math.max(0, 1 - this.u[j]) * T; this._heimat(j, psi, gross, geht ? weg * 0.5 : 0, geht ? rest : 0); if (this.nein[j]-- <= 0) { this.nein[j] = 9; this.B[o + 1] = this._hoehe(s, this.B[o], this.B[o + 2]); } // neue Höhe nur ab und zu und beim Aufsetzen
        if (this.u[j] >= 1) { this.B[o + 1] = this._hoehe(s, this.B[o], this.B[o + 2]); this.F[o] = this.B[o]; this.F[o + 1] = this.B[o + 1]; this.F[o + 2] = this.B[o + 2]; this.st_[j] = STAND; this.u[j] = 1; if (this.ontritt && (nb < 5 || k.j % 2 === 0)) this.ontritt(0.15 + 0.3 * Math.min(1, vh)); }
      }
    }
    const L = geht ? lift / (nb * halt * 0.6366) : 1; this.lift += (L - this.lift) * naeher(20, dt); this.moment += ((geht ? (mom / nb) * 2.6 : 0) - this.moment) * naeher(14, dt);
  }
  /** Das Bein lässt los: von dort, wo es gerade ist */
  _hebe(j) { const k = this.G.glieder[j], o = j * 3, i = (k.o + k.fest) * 3; this.Ab[o] = this.px + this.X[i]; this.Ab[o + 1] = this.py + this.X[i + 1]; this.Ab[o + 2] = this.pz + this.X[i + 2]; this.st_[j] = SCHWUNG; this.u[j] = 0; this.u0[j] = 0; this.nein[j] = 0; }

  // ───────────────────────────────────────────────────────────────── Körper ──

  _koerper(dt, psi, s) {
    const G = this.G, am = this.war === 'boden', flug = this.war === 'flug', wasser = this.war === 'wasser', vx = this.v[0], vy = this.v[1], vz = this.v[2], v = Math.hypot(vx, vz), Gf = this.Gf, E = this.einfall, e = this.eT / Math.max(this.eD, 0.01), K = this.K, KV = this.KV, H = this.H, Lc = this.Lc, tk = this.takt, vh = v / this.vn, auf = this.auf; let hy, wx, wz, om, ze;
    // Lage der Füße: mittlere Höhe und Neigung
    let sy = 0, n = 0, sx = 0, sz = 0, xx = 0, zz = 0; if (am) { for (const j of this.beinJ) { if (this.st_[j] !== STAND) continue; const o = j * 3, x = this.F[o] - this.px, h = this.F[o + 1] - this.py, z = this.F[o + 2] - this.pz; sy += h; n++; sx += x * h; sz += z * h; xx += x * x; zz += z * z; } if (n) sy /= n; } const kh = naeher(8, dt), q0 = 0.03 * Lc * Lc; this.hang[0] += ((am && xx > q0 ? klemm(sx / xx, -1.7, 1.7) : 0) - this.hang[0]) * kh; this.hang[1] += ((am && zz > q0 ? klemm(sz / zz, -1.7, 1.7) : 0) - this.hang[1]) * kh;
    const fx = Math.sin(psi), fz = Math.cos(psi), dreh = klemm(s.turn || 0, -3, 3), rx = this._rx || fx, rz = this._rz || fz;      // dreh > 0: Rechtskurve; links von vorn ist (cos ψ, −sin ψ)
    if (am) {
      const lauf = glatt(0.45, 1, vh); hy = klemm(sy, -0.5 * Lc, 0.5 * Lc) + G.stand * (1 - 0.1 * lauf - 0.4 * this.ruhe) * (1 - 0.52 * this.tarn) + H * Gf.hoch + Lc * (0.016 + 0.07 * vh) * (this.lift - 1) + 0.02 * H * Gf.federn * Math.abs(Math.sin(this.zeit * 7 * Math.sqrt(tk))) + 0.006 * H * Math.sin(this.atemP); if (!this.beinJ.length) hy += 0.02 * H * Math.sin(this.zeit * 1.6 * tk);
      if (s.sitz) hy = G.stand * (s.sitz.y ?? 0.62) + H * Gf.hoch + 0.02 * H * Gf.federn * Math.abs(Math.sin(this.zeit * 7)) + 0.008 * H * Math.sin(this.atemP);
      if (E === 'streck') hy += 0.2 * Lc * Math.sin(PI * klemm(e, 0, 1)) ** 1.4; if (E === 'gaehn') hy += 0.05 * H * Math.sin(PI * klemm(e * 1.25, 0, 1)); if (E === 'schuettel') hy -= 0.03 * H;
      const n0 = (0.16 * vh + 0.12 * lauf) * mix(0.25, 1, auf), sch = 0.13 * this.moment * lauf; wx = -0.6 * this.hang[0] + rx * n0 + klemm(this.a[0], -9, 9) * 0.016 + fx * sch; wz = -0.6 * this.hang[1] + rz * n0 + klemm(this.a[2], -9, 9) * 0.016 + fz * sch; const b = dreh * vh * 0.11; wx -= Math.cos(psi) * b; wz += Math.sin(psi) * b; om = 11 * tk ** 0.6; ze = 0.42;
      if (this.paare && nb2(this)) { const w = 0.05 * Math.sin(this.phase * TAU) * Math.min(1, vh * 2.2); wx += Math.cos(psi) * w; wz -= Math.sin(psi) * w; }        // Zweibeiner wiegen sich über das Standbein
    } else if (wasser) { // Im Wasser zieht der Körper dorthin, wohin er will; an der Oberfläche treibt er aufrecht
      const V = Math.hypot(vx, vy, vz), z = glatt(0.25, 2.4, V) * (1 - this.oben), hz = mix(0.45, 1, z); if (auf > 0.5) { const ux = (vx / (V || 1)) * z, uz = (vz / (V || 1)) * z, uy = (vy / (V || 1)) * z + (1.15 - z), l = Math.hypot(ux, uz), q = Math.min(2.2, Math.atan2(l, uy)); wx = l > 1e-3 ? (ux / l) * q : 0; wz = l > 1e-3 ? (uz / l) * q : 0; if (uy < 0 && l < 0.12) { wx = fx * 2.2; wz = fz * 2.2; } const o = this.oben * 0.5 * glatt(0.2, 3, v); wx += rx * o; wz += rz * o; } else { const q = -Math.atan2(vy, Math.max(v, 1.2)) * 0.8 * (1 - this.oben); wx = fx * q; wz = fz * q; }
      // Taucht es, wo das Wasser kaum höher steht als es selbst, legt es sich in Blickrichtung hin, statt oben aus dem Spiegel zu ragen. Nur wer auftaucht, stößt mit dem Kopf hindurch
      const flach = this.flach; if (flach > 0 && auf > 0.5) { const l = Math.hypot(wx, wz), q = 1.35 * flach; if (l < q) { wx += fx * (q - l); wz += fz * (q - l); } }
      const b = dreh * (0.1 + 0.1 * z); wx -= Math.cos(psi) * b; wz += Math.sin(psi) * b; const spiegel = this.wasser - (auf > 0.5 ? 0.1 : 0.02) * H - Math.min(0, G.rumpf.ry[0]); hy = mix((0.42 - 0.22 * flach) * H, Math.max(0.1 * H, spiegel), this.oben) + 0.022 * H * Math.sin(this.zeit * 1.15) * hz; om = 4.6 * tk ** 0.5; ze = 0.62;
    } else if (flug) {
      const schirm = G.stil.schirm, q = (schirm ? 0.95 * Math.atan2(v, mix(26, 17, this.schnell)) + 0.22 * this.schnell : Math.atan2(v, 9.5 + Math.max(0, vy) * 0.6) * 1.05) * mix(0.18, 1, auf), l = v || 1; hy = G.stand + 0.16 * H * klemm(this.agl / H, 0, 1) + 0.012 * H * Math.sin(this.zeit * 1.7 * tk) + (G.stil.schwingen || this.segel > 0.3 ? -0.045 * H * Math.cos(this.schlagP + 0.6) * this.schlag * (G.stil.schwingen ? 1 : this.segel) : 0); wx = (vx / l) * q + klemm(this.a[0], -14, 14) * 0.012; wz = (vz / l) * q + klemm(this.a[2], -14, 14) * 0.012; if (auf < 0.5) { const p = -Math.atan2(vy, Math.max(v, 4)) * 0.6; wx += fx * p; wz += fz * p; } const b = klemm(dreh * (0.14 + v * 0.02), -0.8, 0.8); wx -= Math.cos(psi) * b; wz += Math.sin(psi) * b; om = 5.6 * tk ** 0.4; ze = 0.52;
    } else { hy = G.stand * 1.12; wx = vx * 0.04 * mix(0.3, 1, auf); wz = vz * 0.04 * mix(0.3, 1, auf); om = 8 * tk ** 0.5; ze = 0.44; }
    // Höhe und Schwanken; der Körper bleibt über der Mitte der haltenden Füße
    const fl = Math.hypot(this.W[0], this.W[1]), rueck = am ? 0 : 0.24 * H * Math.sin(Math.min(fl, PI / 2)) * auf, tx = (am ? this._mitte(0) : 0) - (fl > 0.01 ? (this.W[0] / fl) * rueck : 0), tz = (am ? this._mitte(2) : 0) - (fl > 0.01 ? (this.W[1] / fl) * rueck : 0), oh = am ? 13 * tk ** 0.6 : 6;
    this._feder(K, KV, 0, tx, oh, 0.7, dt); this._feder(K, KV, 1, hy, om, ze, dt); this._feder(K, KV, 2, tz, oh, 0.7, dt); KV[1] -= klemm(this.a[1], -40, 40) * (am ? 0 : wasser ? 0.05 : 0.3) * dt; K[1] = klemm(K[1], am ? 0.2 * G.stand : -0.3 * H + (wasser ? 0 : 0), am ? 1.7 * G.stand + 0.3 : Math.max(2 * H, this.wasser + H));
    const ow = (flug ? 5.4 : wasser ? 3.2 : 8.5) * tk ** 0.4; this._feder(this.W, this.WV, 0, wx, ow, 0.55, dt); this._feder(this.W, this.WV, 1, wz, ow, 0.55, dt); { const l = Math.hypot(this.W[0], this.W[1]), m = 2.4; if (l > m) { this.W[0] *= m / l; this.W[1] *= m / l; } }
    // Drehung um die Hochachse: Der Körper folgt mit etwas Schwung
    const dy = winkel(psi - this.yaw); if (Math.abs(dy) > 2.6 && v < 0.2) { this.yaw = psi; this.yawV = 0; } else { const wy = 10 * tk ** 0.5, f = 1 + 2 * dt * 0.75 * wy, h = dt * wy * wy; this.yawV = (this.yawV + h * dy) / (f + dt * h); this.yaw = winkel(this.yaw + this.yawV * dt); }
    // Stauchen und Strecken; Atem (nach dem Laufen schneller)
    this.oeffA = flug || wasser ? offen(this.c) * (1 - this.oben) : this.oeff; const zs = flug || wasser ? 1 + 0.09 * (0.5 - this.oeffA) * (1 - this.segel) + 0.06 * this.schnell + 0.05 * this.nass : am ? 1 + (E === 'streck' ? 0.09 * Math.sin(PI * e) : 0) - 0.06 * this.ruhe - 0.3 * this.tarn + 0.07 * this.eng : 1 + klemm(vy, -8, 8) * 0.01, os = 12 * tk ** 0.6, f = 1 + 2 * dt * 0.28 * os, h = dt * os * os; this.stV = (this.stV + h * (zs - this.st)) / (f + dt * h); this.st = klemm(this.st + this.stV * dt, 0.66, 1.36);
    this.atemP += dt * mix(1.5, 5, this.muehe) * mix(1, 0.62, this.ruhe) * tk ** 0.4; const tief = 0.022 + 0.022 * this.muehe + 0.014 * this.ruhe; this.atem = tief * (1 - 0.75 * this.tarn) * Math.sin(this.atemP) + (E === 'gaehn' ? 0.12 * Math.sin(PI * klemm(e * 1.35, 0, 1)) ** 2 : 0) + 0.025 * Gf.federn; this.enge += (((flug || wasser) && G.stil.schirm ? (0.13 * (1 - this.oeffA) - 0.05) * (1 - this.segel) : 0) - this.enge) * naeher(12, dt); this._dreh();
    // Ohren: im Flug und im Wasser schlagen sie, am Boden erzählen sie die Stimmung
    const schl = flug ? mix(0.42, 0.2, Math.max(this.schnell, this.segel)) * Math.sin(this.zeit * mix(4.4, 8, this.kraft) * tk * 1.3) : wasser ? 0.46 * Math.sin(this.zeit * mix(2.6, 5, this.kraft) * tk * 1.3) : 0, basis = 0.1 + 0.62 * Gf.ohr - 0.3 * this.ruhe - 0.3 * this.schnell - 0.95 * this.tarn - 0.5 * this.eng - (am ? 0.1 * vh : 0) + (this.war === 'luft' ? klemm(-vy * 0.08, -0.5, 0.75) : 0); for (let k = 0; k < 2; k++) { const zuck = E === 'schau' && k === (this.eR > 0 ? 0 : 1) ? 0.35 * Math.max(0, Math.sin(this.eT * 9)) * glatt(1.2, 0, this.eT) : 0; this.ohrV[k] -= ((KV[1] / H) * 7 + this.stV * 1.6) * dt; this._feder(this.ohr, this.ohrV, k, basis + schl + zuck + (E === 'kamera' ? 0.3 : 0) + 0.05 * Math.sin(this.zeit * 1.3 + k * 2.1), 12 * tk ** 0.5, 0.36, dt); }
    this.hell += (Gf.hell - this.hell) * naeher(4, dt);
  }
  /** Mitte der haltenden Füße: dorthin verlagert sich das Gewicht */
  _mitte(i) { let s = 0, n = 0; const b = this.beinJ; for (const j of b) if (this.st_[j] === STAND) { s += this.F[j * 3 + i] - (i ? this.pz : this.px); n++; } const m = 0.09 * this.Lc; return n && (n > 2 || b.length <= 4) ? klemm((s / n) * (b.length <= 2 ? 0.45 : 0.3), -m, m) : 0; }
  /** Gedämpfte Feder, unbedingt stabil (rückwärts gerechnet) */
  _feder(P, V, i, z, w, d, dt) { const h = dt * w * w, f = 1 + 2 * dt * d * w; V[i] = (V[i] + h * (z - P[i])) / (f + dt * h); P[i] += V[i] * dt; }
  /** Achsen des Körpers in der Welt (Spalten links, oben, vorn): erst um y drehen, dann kippen */
  _dreh() {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), wx = this.W[0], wz = this.W[1], l = Math.hypot(wx, wz), R = this.R; let ex = 1, ez = 0, C = 1, S = 0; if (l > 1e-5) { ex = wz / l; ez = -wx / l; C = Math.cos(l); S = Math.sin(l); } const k = 1 - C, a0 = C + ex * ex * k, a1 = ez * S, a2 = ex * ez * k, b0 = -ez * S, b1 = C, b2 = ex * S, c0 = a2, c1 = -ex * S, c2 = C + ez * ez * k;
    R[0] = a0 * c - c0 * s; R[1] = a1 * c - c1 * s; R[2] = a2 * c - c2 * s; R[3] = b0; R[4] = b1; R[5] = b2; R[6] = a0 * s + c0 * c; R[7] = a1 * s + c1 * c; R[8] = a2 * s + c2 * c;
  }

  // ───────────────────────────────────────────────────────── Schauen: Kopf ──

  /** Richtung zu einem Punkt der Welt in Körperachsen → blick_ */
  _zu(x, y, z, kh) { const K = this.K, R = this.R, B = this.blick_, ox = x - this.px - K[0] - R[3] * kh * 0.3, oy = y - this.py - K[1] - R[4] * kh * 0.3, oz = z - this.pz - K[2] - R[5] * kh * 0.3, l = Math.hypot(ox, oy, oz) || 1; B[0] = (ox * R[0] + oy * R[1] + oz * R[2]) / l; B[1] = (ox * R[3] + oy * R[4] + oz * R[5]) / l; B[2] = (ox * R[6] + oy * R[7] + oz * R[8]) / l; }

  _schauen(dt, s) {
    const R = this.R, K = this.K, E = this.einfall, Gf = this.Gf, am = this.war === 'boden', v = Math.hypot(this.v[0], this.v[2]), kZ = this.kopfZ, kh = this.H - this.G.stand; let hx = 0, hy = 0, hz = 1, roll = 0, weit = 1.15, folgt = 0.75, w = 6;     // Blickrichtung in Körperachsen
    const dreht = this.auf > 0.6 && !this.G.frei ? 2.7 : 1.45, h_ = this.blick_;
    if (this.ziel) { this._zu(this.ziel.x, this.ziel.y, this.ziel.z, kh); hx = h_[0]; hy = h_[1]; hz = h_[2]; weit = am && v < 0.3 ? dreht : 1.2; folgt = 0.9; } else if (E === 'kamera' && this.kam.da) { this._zu(this.kam.x, this.kam.y, this.kam.z, kh); hx = h_[0]; hy = h_[1]; hz = h_[2]; weit = dreht; folgt = 1; roll = 0.22 * this.eR * glatt(1.1, 1.9, this.eT) * glatt(this.eD, this.eD - 0.7, this.eT); w = 5; if (this.eWink && this.eT > 1.6) { this.eWink = 0; this._geste(this._vorn(this.eR), 'wink', 2.2); } }
    else if (E === 'taste') { const k = this.G.glieder[this._vorn(this.eR)], o = (k.o + Math.min(k.n - 1, k.n - 3)) * 3; this._zu(this.px + this.X[o], this.py + this.X[o + 1], this.pz + this.X[o + 2], kh); hx = h_[0]; hy = h_[1]; hz = h_[2]; folgt = 0.6; } else if (E === 'gaehn' || E === 'streck') { hy = 0.35 * Math.sin(PI * klemm(this.eT / this.eD, 0, 1)); folgt = 1; } else {
      if ((this._sakk -= dt) < 0) { const schau = E === 'schau'; this._sakk = schau ? this._w(0.8, 1.6) : this._w(1.2, 3.6); const q = schau ? 1.5 : am && v < 0.2 ? 0.5 : 0.22; this.gierZ[0] = this._w(-q, q); this.gierZ[1] = this._w(-0.16, schau ? 0.32 : 0.12); } const a = this.gierZ[0] - klemm((s.turn || 0) * 0.28, -0.6, 0.6); hx = Math.sin(a); hz = Math.cos(a); hy = this.gierZ[1] - (am ? 0.05 * Math.min(1, v) : 0); folgt = E === 'schau' ? 0.85 : 0.55; weit = 1.7;
      if (!am) { const n = Math.min(1.1, Math.hypot(this.W[0], this.W[1]) * 0.85) * (1 - 0.8 * this.flach), c = Math.cos(n), q = Math.sin(n), y2 = hy * c + hz * q; hz = hz * c - hy * q; hy = y2; } // in Luft und Wasser hebt sich der Kopf aus der Neigung nach vorn
    }
    { const l = Math.hypot(hx, hy, hz) || 1; this.blick_[0] = hx / l; this.blick_[1] = hy / l; this.blick_[2] = hz / l; }
    const a = klemm(Math.atan2(hx, hz), -weit, weit), n = Math.asin(klemm(this.blick_[1], -1, 1)); kZ[0] = a * folgt; kZ[1] = klemm(-n * (am ? 0.6 : 0.8), -0.95, 0.6) + Gf.nick + 0.1 * this.ruhe; kZ[2] = roll + (this.gef === 'staunt' ? 0.1 : 0); if (E === 'schuettel') { kZ[0] += 0.7 * Math.sin(this.eT * 26 * Math.sqrt(this.takt)) * glatt(1.2, 0.5, this.eT); w = 22; } if (this.gef === 'spricht') { kZ[1] += 0.06 * Math.sin(this.zeit * 5.1) + 0.04 * Math.sin(this.zeit * 8.3); kZ[2] += 0.05 * Math.sin(this.zeit * 2.3); }
    { const q = 1 - 0.75 * this.tarn; kZ[0] *= q; kZ[1] = kZ[1] * q - 0.1 * this.tarn; kZ[2] *= q; } const kw = w * mix(1, this.takt, 0.5); for (let i = 0; i < 3; i++) this._feder(this.kopf, this.kopfV, i, kZ[i], kw, 0.66, dt);
  }

  // ───────────────────────────────────────────────────────── Die Ketten selbst ──

  _ketten(dt, s) {
    const G = this.G; this._rumpf(dt); if (G.frei) this._hals(dt); for (let j = 0; j < G.glieder.length; j++) this._glied(G.glieder[j], j, dt, s); for (const k of G.ohren) this._ohr(k, dt); for (const k of G.fuehler) this._fuehler(k, dt); if (this.stoffe.length) this._stoff(dt, s);
    this.Z0.set(this.Z);
    // Licht, das durch den Körper läuft
    const W = this.wellen, an = W[0].k > 0 || W[1].k > 0 || W[2].k > 0; for (let i = 0; i < G.knoten; i++) { let l = 0; if (an) for (let e = 0; e < 3; e++) if (W[e].k > 0) { const w = W[e]; const q = (this.lam[i] - w.q) / 0.13; l += w.k * Math.exp(-q * q); } this.L[i] = l; } for (let j = 0; j < G.glieder.length; j++) if (this.licht[j] > 0.01) { const k = G.glieder[j]; for (let i = 0; i < k.n; i++) this.L[k.o + i] += this.licht[j] * glatt(0.35, 1, k.s[i]); }
  }

  /**
   * Eine Kette ihrem Ziel (this.Z) nachziehen. w0, w1: Federkraft an Wurzel und Spitze, d: Dämpfung, f0, f1: wie viel vom Tempo des Ziels
   * sie mitnimmt (1: folgt ohne Rückstand), zug: wie stark sie die Beschleunigung des Ganzen spürt, dehn: so lang darf ein Glied werden
   */
  _zieh(k, w0, w1, d, f0, f1, zug, dehn, dt, hart = -1, hk = 0) {
    const { X, V, Z, Z0 } = this, o = k.o * 3, n = k.n, teile = dt > 0.024 ? 2 : 1, h = dt / teile, ax = klemm(this.a[0], -30, 30), ay = klemm(this.a[1], -30, 30), az = klemm(this.a[2], -30, 30), iv = 1 / dt; if (this.hart) { for (let i = 0; i < n * 3; i++) { X[o + i] = Z0[o + i] = Z[o + i]; V[o + i] = 0; } return; }
    for (let t = 1; t <= teile; t++) {
      const a = t / teile; for (let e = 0; e < 3; e++) X[o + e] = Z0[o + e] + (Z[o + e] - Z0[o + e]) * a;
      for (let i = 1; i < n; i++) {
        const u = i / (n - 1), w = w0 + (w1 - w0) * u, ff = f0 + (f1 - f0) * u, hh = h * w * w, dd = 2 * h * d * w, g = 1 / (1 + dd + h * hh), tr = zug * u * h, m = o + i * 3;
        for (let e = 0; e < 3; e++) { const c = m + e, dz = Z[c] - Z0[c], z = Z0[c] + dz * a, vz = klemm(dz * iv, -16, 16) * ff; V[c] = (V[c] - (e === 0 ? ax : e === 1 ? ay : az) * tr + hh * (z - X[c]) + dd * vz) * g; X[c] += V[c] * h; if (i === hart && hk > 0) { X[c] += (z - X[c]) * hk; V[c] = dz * iv; } }
      }
    }
    let L = 0; for (let i = 1; i < n; i++) { const m = o + i * 3, g = k.gl[i - 1], dx = X[m] - X[m - 3], dy = X[m + 1] - X[m - 2], dz = X[m + 2] - X[m - 1], l = Math.hypot(dx, dy, dz) || 1e-5, z = l < g * 0.45 ? g * 0.45 : l > g * dehn ? g * dehn : l; if (z !== l) { const q = z / l; X[m] = X[m - 3] + dx * q; X[m + 1] = X[m - 2] + dy * q; X[m + 2] = X[m - 1] + dz * q; } L += z; } return L;
  }
  /** Die Innenseite wandert ohne Drall an der Kette entlang, ausgehend von (nx, ny, nz) */
  _seite(k, nx, ny, nz) { const { X, N } = this, o = k.o * 3, n = k.n; for (let i = 0; i < n; i++) { const m = o + i * 3, p = i ? m - 3 : m, q = i < n - 1 ? m + 3 : m; let tx = X[q] - X[p], ty = X[q + 1] - X[p + 1], tz = X[q + 2] - X[p + 2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; const d = nx * tx + ny * ty + nz * tz, ax = nx - d * tx, ay = ny - d * ty, az = nz - d * tz, g = Math.hypot(ax, ay, az); if (g > 0.05) { nx = ax / g; ny = ay / g; nz = az / g; } N[m] = nx; N[m + 1] = ny; N[m + 2] = nz; } }

  _rumpf(dt) {
    const G = this.G, k = G.rumpf, { K, R, Z, N, D } = this, n = k.n, o = k.o, W = this.kopf, frei = G.frei, tk = k.tk, st = this.st, quer = 1 / Math.sqrt(st), v = Math.hypot(this.v[0], this.v[2]), am = this.war === 'boden', schlank = G.plan.rumpf.dick < 0.13 ? glatt(0.13, 0.06, G.plan.rumpf.dick) : 0, dt0 = klemm((this.yawV || 0) * 0.07, -0.35, 0.35), lauf = this.gang.galopp * Math.sin(this.phase * TAU + 0.6) * 0.22 * (this.paare ? 1 : 0.35), wl = schlank * (am ? 0.34 * Math.min(1, 0.25 + v / this.vn) : 0.42), wp = this.zeit * (am ? 1.2 + 2.4 * v / Math.max(1, k.lang * 0.4) : 2.4 + 0.12 * Math.min(v, 20)) * this.takt ** 0.3;
    const T = this._tr || (this._tr = { a: new Float64Array(16), b: new Float64Array(16), d: new Float64Array(16), p: new Float64Array(48) }), face = frei ? 1 : klemm(G.km, 0.15, 0.95), i0 = klemm(Math.round(tk * (n - 1)), 0, n - 1);
    for (let i = 0; i < n; i++) { const t = k.s[i], a0 = k.ra[i], S = Math.sin(a0), C = Math.cos(a0), h = frei ? 0.15 * t : glatt(tk < face ? Math.max(0, tk - 0.02) : 0, face * 0.9, t), x = t - tk; T.a[i] = a0 - W[1] * h + lauf * x * 2; T.b[i] = W[0] * h * C - W[2] * h * S - dt0 * x * C + wl * Math.sin(t * 6.2 - wp) * glatt(1.05, 0.55, t) * C; T.d[i] = W[0] * h * S + W[2] * h * C; if (schlank && !am) T.a[i] += wl * 0.75 * Math.sin(t * 5.4 - wp * 0.9 + 1.1) * glatt(1.05, 0.6, t); }
    // Winkel aufsummieren, von der Stelle aus, an der die Beine sitzen
    const p = T.p; p[i0 * 3] = 0; p[i0 * 3 + 1] = k.ry[i0]; p[i0 * 3 + 2] = k.rz[i0]; for (let r = 1; r > -2; r -= 2) for (let i = i0 + r; i >= 0 && i < n; i += r) { const j = r > 0 ? i - 1 : i, a = (T.a[j] + T.a[j + 1]) / 2, b = (T.b[j] + T.b[j + 1]) / 2, g = k.gl[j] * st * r, c = Math.cos(b); p[i * 3] = p[(i - r) * 3] + Math.sin(b) * g; p[i * 3 + 1] = p[(i - r) * 3 + 1] + Math.sin(a) * c * g; p[i * 3 + 2] = p[(i - r) * 3 + 2] + Math.cos(a) * c * g; }
    for (let i = 0; i < n; i++) { const m = (o + i) * 3, x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], t = k.s[i]; for (let e = 0; e < 3; e++) Z[m + e] = K[e] + R[e] * x + R[3 + e] * y + R[6 + e] * z; D[o + i] = quer * (1 + 0.2 * this.tarn - 0.1 * this.eng - 0.07 * this.gasse) * (1 + this.atem * glatt(0, 0.35, t) * glatt(1.05, 0.6, t) * 1.2 - this.enge * glatt(0.75, 0.05, t)); }
    const weich = G.plan.rumpf.weich * this.weich; this._ziehRumpf(k, i0, mix(30, 13, weich) * this.takt ** 0.5, mix(24, 7.6, weich) * this.takt ** 0.5, mix(0.6, 0.2, Math.min(1, weich)), dt);
    // Bauchrichtung: in der Ebene des Rückgrats, dazu die Drehung des Kopfes
    for (let i = 0; i < n; i++) { const m = (o + i) * 3, S = Math.sin(T.a[i]), C = Math.cos(T.a[i]), c = Math.cos(T.d[i]), q = Math.sin(T.d[i]), nx = q, ny = -C * c, nz = S * c; for (let e = 0; e < 3; e++) N[m + e] = R[e] * nx + R[3 + e] * ny + R[6 + e] * nz; }
  }
  /** Rückgrat: fest an der Stelle der Beine, nach beiden Enden weicher */
  _ziehRumpf(k, i0, w0, w1, d, dt) { const { X, V, Z, Z0 } = this, o = k.o * 3, n = k.n, teile = dt > 0.024 ? 2 : 1, h = dt / teile, iv = 1 / dt; if (this.hart) { for (let i = 0; i < n * 3; i++) { X[o + i] = Z0[o + i] = Z[o + i]; V[o + i] = 0; } return; } const m0 = Math.max(i0, n - 1 - i0) || 1; for (let t = 1; t <= teile; t++) { const a = t / teile; for (let i = 0; i < n; i++) { const u = Math.abs(i - i0) / m0, w = w0 + (w1 - w0) * u, hh = h * w * w, dd = 2 * h * d * w, g = 1 / (1 + dd + h * hh), m = o + i * 3, tr = 0.34 * u * h; for (let e = 0; e < 3; e++) { const c = m + e, dz = Z[c] - Z0[c], z = Z0[c] + dz * a; if (i === i0) { X[c] = z; V[c] = dz * iv; continue; } V[c] = (V[c] - klemm(this.a[e], -30, 30) * tr + hh * (z - X[c]) + dd * klemm(dz * iv, -16, 16) * 0.55) * g; X[c] += V[c] * h; } } }
    for (let r = 1; r > -2; r -= 2) for (let i = i0 + r; i >= 0 && i < n; i += r) { const m = o + i * 3, q = m - r * 3, g = k.gl[r > 0 ? i - 1 : i] * this.st, dx = X[m] - X[q], dy = X[m + 1] - X[q + 1], dz = X[m + 2] - X[q + 2], l = Math.hypot(dx, dy, dz) || 1e-5, f = klemm(l, g * 0.9, g * 1.1) / l; if (f !== 1) { X[m] = X[q] + dx * f; X[m + 1] = X[q + 1] + dy * f; X[m + 2] = X[q + 2] + dz * f; } }
  }

  /** Hals und Kopf: Der Kopf hält sich waagrecht und folgt dem Blick, der Hals verbindet */
  _hals(dt) {
    const G = this.G, k = G.kopf, { Z, N, D, X } = this, r = rahmen(this.X, this.N, this.D, null, G.rumpf.o, G.rumpf.n, G.rumpf.q(0.96), this._r), y = this.yaw + this.kopf[0], p = this.kopf[1], q = this.kopf[2], cy = Math.cos(y), sy = Math.sin(y), cp = Math.cos(p), sp = Math.sin(p), am = this.war === 'boden', L = k.lang, hals = k.hals * L, kl = L - hals, vor = G.kv * PI / 2, C = Math.cos(vor), S = Math.sin(vor);
    let zx = sy * cp, zy = -sp, zz = cy * cp, ux = sy * sp, uy = cp, uz = cy * sp; const lx = cy, lz = -sy; if (!am) { const m = 0.35; ux = mix(ux, this.R[3], m); uy = mix(uy, this.R[4], m); uz = mix(uz, this.R[5], m); const d = ux * zx + uy * zy + uz * zz; ux -= d * zx; uy -= d * zy; uz -= d * zz; const l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l; } if (q) { const c = Math.cos(q), s = Math.sin(q), a = ux * c + lx * s, b = uy * c, e = uz * c + lz * s; ux = a; uy = b; uz = e; }
    const ax = ux * C + zx * S, ay = uy * C + zy * S, az = uz * C + zz * S, nx = zx * C - ux * S, ny = zy * C - uy * S, nz = zz * C - uz * S;       // Achse des Kopfes, Gesichtsseite
    // Halsbogen vom Rumpfende zur Kopfwurzel; heb richtet ihn auf
    { const h = G.plan.kopf.heb * (am ? 1 : 0.35), a = r[3] * (1 - h) + this.R[3] * h, b = r[4] * (1 - h) + this.R[4] * h, c = r[5] * (1 - h) + this.R[5] * h, l = Math.hypot(a, b, c) || 1; r[3] = a / l; r[4] = b / l; r[5] = c / l; }
    let mx = r[3] * 0.55 + ax * 0.45, my = r[4] * 0.55 + ay * 0.45, mz = r[5] * 0.55 + az * 0.45; const ml = Math.hypot(mx, my, mz) || 1, hx = (mx / ml) * hals, hy = (my / ml) * hals, hz = (mz / ml) * hals; for (let i = 0; i < k.n; i++) { const s = k.s[i] * L, m = (k.o + i) * 3; if (s <= hals && hals > 1e-3) { const u = s / hals, u2 = u * u, u3 = u2 * u, a = u3 - 2 * u2 + u, b = 3 * u2 - 2 * u3, c = u3 - u2; Z[m] = r[0] + a * r[3] * hals + b * hx + c * ax * hals; Z[m + 1] = r[1] + a * r[4] * hals + b * hy + c * ay * hals; Z[m + 2] = r[2] + a * r[5] * hals + b * hz + c * az * hals; } else { const d = s - hals; Z[m] = r[0] + hx + ax * d; Z[m + 1] = r[1] + hy + ay * d; Z[m + 2] = r[2] + hz + az * d; } const w = glatt(0, Math.max(0.15, k.hals), k.s[i]); N[m] = mix(r[6], nx, w); N[m + 1] = mix(r[7], ny, w); N[m + 2] = mix(r[8], nz, w); D[k.o + i] = 1 + 0.4 * this.atem * (1 - w); }
    this._zieh(k, 26, 20, 0.6, 1, 0.9, 0.25, 1.25, dt);
  }

  // ─────────────────────────────────────────────────────────────── Glieder ──

  /**
   * Freie Haltung: ein Bogen, der in Richtung a hängt, sich um den Winkel b zur Außenrichtung e öffnet und um g zur Seite f neigt.
   * b0, b1, b2: Winkel an Wurzel, Mitte, Spitze; g0, g1 ebenso; roll: zusätzliche Krümmung der Spitze; wa, wk, wp: Welle zur Seite
   */
  _bogen(k, x, y, z, ax, ay, az, ex, ey, ez, fx, fy, fz, b0, b1, b2, g0, g1, roll, wa, wk, wp, teil) {
    const Z = this.Z, o = k.o * 3, c1 = -3 * b0 + 4 * b1 - b2, c2 = 2 * b0 - 4 * b1 + 2 * b2, p = 1 - teil; for (let i = 1; i < k.n; i++) { const u = (k.s[i] + k.s[i - 1]) * 0.5, be = b0 + u * (c1 + u * c2) + roll * u * u * u, g = g0 + (g1 - g0) * u + wa * (0.2 + u) * Math.sin(u * wk - wp), C = Math.cos(be), S = Math.sin(be), cg = Math.cos(g), sg = Math.sin(g), l = k.gl[i - 1]; x += ((ax * C + ex * S) * cg + fx * sg) * l; y += ((ay * C + ey * S) * cg + fy * sg) * l; z += ((az * C + ez * S) * cg + fz * sg) * l; const m = o + i * 3; Z[m] = Z[m] * p + x * teil; Z[m + 1] = Z[m + 1] * p + y * teil; Z[m + 2] = Z[m + 2] * p + z * teil; }
  }

  _glied(k, j, dt, s) {
    const G = this.G, g = k.g, { Z, R, D } = this, r = rahmen(this.X, this.N, this.D, null, G.rumpf.o, G.rumpf.n, G.rumpf.q(k.ta), this._r), cw = Math.cos(k.w), sw = Math.sin(k.w), r0 = k.r0 * r[12], am = this.war === 'boden', flug = this.war === 'flug', wasser = this.war === 'wasser', luft = this.war === 'luft', t = this.zeit, tk = this.takt, o = k.o * 3, weich = 1 - g.steif, v = Math.hypot(this.v[0], this.v[2]), vh = this.gang.vh, E = this.einfall; let ex = r[6] * cw + r[9] * sw, ey = r[7] * cw + r[10] * sw, ez = r[8] * cw + r[11] * sw; const x0 = r[0] + ex * r0, y0 = r[1] + ey * r0, z0 = r[2] + ez * r0; Z[o] = x0; Z[o + 1] = y0; Z[o + 2] = z0;
    const bein = k.rolle === 'bein'; this.rolleZ[j] = g.roll;
    // Gesten von Armen laufen hier ab (Beine erledigen das in _schritte)
    if (!bein && this.st_[j] === GESTE && ((this.gT[j] += dt) > this.gD[j])) { this.gArt[j] = null; this.st_[j] = FREI; }
    const zf = this.st_[j] === FREI ? 1 : 0; this.frei[j] += (zf - this.frei[j]) * (this.hart ? 1 : naeher((zf ? 13 : 17) * tk ** 0.5, dt)); let q = this.frei[j]; if (q < 0.004) q = this.frei[j] = 0; if (q > 0.996) q = this.frei[j] = 1;
    if (k.rolle === 'fluegel' || k.rolle === 'flosse') { this._schwinge(k, j, x0, y0, z0, dt); return; }
    if (q > 0) {
      let ax, ay, az, fx, fy, fz, b0, b1, b2, g0 = 0, g1 = 0, roll = 0, wa = 0.05, wk = 5.2, wp = t * 2 + k.eigen[2];
      if (k.kranz) { // Kranz um den Rumpf: der Schirm. a zeigt aus dem unteren Ende heraus
        ax = -r[3]; ay = -r[4]; az = -r[5]; let w = k.w; const seg = this.segel * (1 - this.schnell); if (seg > 0.01) { w += 0.62 * seg * Math.sin(k.w); const c = Math.cos(w), q2 = Math.sin(w); ex = r[6] * c + r[9] * q2; ey = r[7] * c + r[10] * q2; ez = r[8] * c + r[11] * q2; } fx = ay * ez - az * ey; fy = az * ex - ax * ez; fz = ax * ey - ay * ex;
        const eng = mix(1, 0.32, this.schnell), oA = flug || wasser, oa = (oA ? offen(this.c) : this.oeff) * eng, ob = (oA ? offen(this.c - 0.06) : this.oeff) * eng, oc = (oA ? offen(this.c - 0.13) : this.oeff) * eng, fall = luft ? glatt(-1, -7, this.v[1]) : 0; b0 = mix(0.26, 1.4, oa) + 0.2 * fall; b1 = mix(0.14, 1.14, ob) + 0.35 * fall; b2 = mix(-0.02, 0.4, oc) + 1.05 * fall; wa = 0.08 + 0.18 * this.schnell + 0.17 * fall + 0.13 * this.nass; wp = t * (flug ? mix(2.6, 7, this.schnell) : wasser ? 2 : 7 + 4 * fall) * tk * 1.4 + k.eigen[2]; wk = wasser ? 6.4 : 5.2;
        if (seg > 0.01) { // Segeln: der Schirm liegt flach in der Luft, die Seiten schlagen wie bei einem Rochen, die Welle läuft von vorn nach hinten
          const sx = Math.abs(sw), hin = Math.max(0, -cw), A = 0.44 * this.schlag * (0.3 + 0.7 * sx), P = this.schlagP - 0.8 * (1 - cw); b0 = mix(b0, 1.5 - 0.16 * hin + A * 0.55 * Math.sin(P), seg); b1 = mix(b1, 1.5 + 0.1 * sx - 0.34 * hin + A * 1.15 * Math.sin(P - 0.75), seg); b2 = mix(b2, 1.28 - 0.3 * hin + A * 1.9 * Math.sin(P - 1.55), seg); wa = mix(wa, 0.09, seg); }
        if (this.oben > 0.01) { const P = t * 1.25 + k.eigen[2] * 0.25; b0 = mix(b0, 1.42 + 0.07 * Math.sin(P), this.oben); b1 = mix(b1, 1.52 + 0.1 * Math.sin(P - 0.9), this.oben); b2 = mix(b2, 1.6 + 0.22 * Math.sin(P - 1.9), this.oben); }
        if (!oA && !luft && !bein) { b0 = 0.35 + 0.8 * g.spreiz; b1 = 0.3 + 0.5 * g.spreiz; b2 = 0.15; const c = 0.5 + 0.5 * Math.sin(this.phase * TAU - 0.5); if (G.stil.schwebt) { b0 += 0.35 * c; b1 += 0.3 * c; } wa = 0.12; } roll = g.roll * 0.55 * weich; b1 += k.eigen[0] * 0.05; b2 += 0.08 * Math.sin(t * 1.7 + k.eigen[2]);
      } else if (k.rolle === 'schweif') {
        const T = this.auf < 0.6; ax = T ? -r[3] : -R[6] * 0.8 - R[3] * 0.6; ay = T ? -r[4] : -R[7] * 0.8 - R[4] * 0.6; az = T ? -r[5] : -R[8] * 0.8 - R[5] * 0.6; const l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l; const d = R[3] * ax + R[4] * ay + R[5] * az; ex = R[3] - d * ax; ey = R[4] - d * ay; ez = R[5] - d * az; const m = Math.hypot(ex, ey, ez) || 1; ex /= m; ey /= m; ez /= m; fx = R[0]; fy = R[1]; fz = R[2]; const faecher = (k.g.zahl > 1 ? (k.j / (k.g.zahl - 1) - 0.5) * 0.9 : 0), hoch = T ? 0.25 + 0.5 * G.plan.glieder[k.gi].spreiz : 0.1, wedel = 0.1 + 0.32 * this.Gf.ohr * (this.gef === 'froh' ? 1 : 0) + 0.12 * Math.min(1, vh * 1.5) + (wasser ? 0.3 : 0); b0 = mix(-0.2, 0.35, hoch) - (am ? 0 : 0.1); b1 = b0 + 0.25 * hoch; b2 = b1 + 0.1; roll = g.roll * 1.5; g0 = faecher; g1 = faecher * 1.5; wa = wedel + 0.05; wk = 4; wp = t * (2.1 + 3.2 * (this.gef === 'froh' ? 1 : 0) + Math.min(5, v * 0.5)) * tk * 1.4 + k.j; if (wasser && this.auf < 0.5) { const w2 = 0.3 * Math.sin(wp); b1 += w2; b2 += w2 * 1.6; }
      } else if (k.rolle === 'band') { // Schleier: weht dorthin, wo der Fahrtwind ihn hinträgt
        const f = 0.09; ax = -this.v[0] * f - R[6] * 0.35; ay = -this.v[1] * f - 0.75 + 0.55 * this.nass; az = -this.v[2] * f - R[8] * 0.35; const l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l; const d = ex * ax + ey * ay + ez * az; ex -= d * ax; ey -= d * ay; ez -= d * az; const m = Math.hypot(ex, ey, ez) || 1; ex /= m; ey /= m; ez /= m; fx = ay * ez - az * ey; fy = az * ex - ax * ez; fz = ax * ey - ay * ex; b0 = 0.95; b1 = 0.4 + 0.12 * Math.sin(t * 1.1 + k.eigen[2]); b2 = 0.12 + 0.3 * Math.sin(t * 1.4 + k.eigen[2] - 1); wa = 0.26; wk = 6; wp = t * 1.9 + k.eigen[2]; roll = g.roll * 0.5;
      } else { // Arm oder Bein eines Paares, das gerade nichts trägt
        const wind = am ? 0 : Math.min(1.6, v / (wasser ? 2.4 : 11)); ax = -R[3] * 0.4; ay = -R[4] * 0.4 - 0.6; az = -R[5] * 0.4; if (wind > 0) { ax -= (this.v[0] / (v || 1)) * wind; az -= (this.v[2] / (v || 1)) * wind; ay -= klemm(this.v[1] * 0.05, -0.5, 0.5); } const l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l; const sg = k.seite || 1; ex = R[0] * sg; ey = R[1] * sg; ez = R[2] * sg; const d = ex * ax + ey * ay + ez * az; ex -= d * ax; ey -= d * ay; ez -= d * az; const m = Math.hypot(ex, ey, ez) || 1; ex /= m; ey /= m; ez /= m; fx = (ey * az - ez * ay) * -sg; fy = (ez * ax - ex * az) * -sg; fz = (ex * ay - ey * ax) * -sg; const ph = this.phase * TAU + (sg < 0 ? 0 : PI) + k.p * 1.3;
        if (bein) { b0 = 0.1 + 0.25 * g.spreiz; b1 = b0 * 0.8; b2 = 0.05; const kn = g.knick, st = wasser ? 0.42 * Math.sin(t * 4.6 * tk + (sg > 0 ? PI : 0) + k.p) : 0.1 * Math.sin(t * 1.6 + sg); g0 = 0.42 * kn + st * 0.6; g1 = -0.62 * kn + st; } else { const sw2 = am ? 0.62 * Math.min(1, vh * 1.5) * Math.sin(ph) : 0; const zl = am ? klemm(1.12 - (y0 + this.py - this.py) / (k.lang * 1.02), 0, 0.75) : 0; b0 = (am ? 0.16 : luft ? 0.95 : 0.42) + 0.42 * g.spreiz + 0.25 * zl; b1 = b0 * 0.62; b2 = am ? 0.06 : 0.3; g0 = sw2 + (luft ? 0.25 : 0.04); g1 = sw2 * 1.1 + g.knick * (0.45 + 0.45 * Math.min(1, vh)) + 0.05 * Math.sin(t * 1.2 * tk + k.eigen[2]); g0 += zl * 0.55; g1 += zl * (1.5 + 0.18 * Math.sin(t * 1.9 * tk + k.eigen[2]));       // zu lange Arme tasten vor dem Körper über den Boden
          if (wasser) { const c = offen(this.c), c2 = offen(this.c - 0.16); b0 = 0.35 + 1.05 * c; b1 = 0.25 + 1.1 * c2; g0 = 1.25 * offen(this.c + 0.3) - 0.35; g1 = g0 * 0.7; } if (this.gef === 'froh') { b0 += 0.5; b1 += 0.5; } } roll = g.roll * weich * 1.4; wa = 0.05 + 0.12 * weich;
      }
      if (this.eng > 0.02) { const e = 0.8 * this.eng, d = (ex * R[0] + ey * R[1] + ez * R[2]) * e; ex -= R[0] * d; ey -= R[1] * d; ez -= R[2] * d; const m = 1 / (Math.hypot(ex, ey, ez) || 1), q2 = 1 - 0.3 * this.eng; ex *= m; ey *= m; ez *= m; b0 *= q2; b1 *= q2; b2 *= q2; }
      this._bogen(k, x0, y0, z0, ax, ay, az, ex, ey, ez, fx, fy, fz, b0, b1, b2, g0, g1, roll, wa, wk, wp, q);
      if (am && !bein && !k.kranz) for (let i = 2; i < k.n; i++) { const m = o + i * 3 + 1, h = 0.03 + g.dick * g.spitz + 0.01 * (k.n - i) * k.lang; if (Z[m] < h) Z[m] = h; }
      if (!am && !wasser && this.agl < k.lang) { const gr = -this.agl + 0.03; for (let i = 2; i < k.n; i++) { const m = o + i * 3 + 1, h = gr + 0.02 * (k.n - i) * k.lang * 0.12; if (Z[m] < h) Z[m] = h; } } if (this.oben > 0.3) { const h = this.wasser - 0.04; for (let i = 1; i < k.n; i++) { const m = o + i * 3 + 1; if (Z[m] > h) Z[m] += (h - Z[m]) * this.oben; } } else if (this.tauch > 0 && this.tauch < 1.4 * this.H) { const h = this.tauch - 0.05; for (let i = 1; i < k.n; i++) { const m = o + i * 3 + 1; if (Z[m] > h) Z[m] = h; } }
    }
    let hart = -1, hk = 0; if (q < 1) { const c = Math.cos(k.w), d = Math.sin(k.w); this._stuetz(k, j, x0, y0, z0, r, r[6] * c + r[9] * d, r[7] * c + r[10] * d, r[8] * c + r[11] * d, q, dt, s, E); if (this.st_[j] === STAND && bein) { hart = k.fest; hk = 1 - q; } } else this.licht[j] *= Math.exp(-dt * 6);
    // Einrollen der Spitze: eigene kleine Feder je Glied
    { const w = 9.5 * tk ** 0.5, h = Math.min(dt, 0.04); this.rolleV[j] += (w * w * (this.rolleZ[j] - this.rolle[j]) - 0.8 * w * this.rolleV[j]) * h; this.rolle[j] = klemm(this.rolle[j] + this.rolleV[j] * h, -1.3, 2.7); }
    const tt = tk ** 0.6 * (1 - 0.25 * this.nass), stz = 1 - q, w0 = mix(mix(22, 34, g.steif), 34, stz), w1 = mix(mix(7.5, 26, g.steif) / Math.sqrt(this.weich), mix(15, 34, g.steif), stz), dm = mix(mix(0.42, 0.75, g.steif), mix(0.5, 0.8, g.steif), stz) + 0.2 * this.nass, L = this._zieh(k, w0 * tt, (k.rolle === 'band' ? 3.2 : k.rolle === 'schweif' ? Math.min(w1, 9) : w1) * tt, dm, mix(0.5, 1, Math.max(stz, g.steif)), k.rolle === 'band' ? 0.05 : mix(0.2, 0.95, Math.max(stz, g.steif)), q * 0.45 * weich, mix(1.55, 1.05, g.steif) * (stz > 0.5 && weich > 0.5 ? 1.8 : 1), dt, hart, hk);
    const dk = L ? klemm(Math.sqrt(k.lang / L), 0.7, 1.15) : 1; for (let i = 0; i < k.n; i++) D[k.o + i] = mix(r[12], dk, glatt(0, 0.2, k.s[i]));
    if (bein && k.kranz && am && (this.st_[j] === STAND || this.st_[j] === SCHWUNG)) { // nichts verschwindet im Boden
      const X = this.X, F = this.st_[j] === STAND ? this.F : this.B, jo = j * 3, gx = F[jo] - this.px, gy = F[jo + 1] - this.py, gz = F[jo + 2] - this.pz, hx = this.hang[0], hz = this.hang[1]; if (this.st_[j] === STAND || this.u[j] > 0.6) for (let i = 2; i < k.n; i++) { const m = o + i * 3, rr = k.ri ? k.ri[i] : (k.ri = Array.from({ length: k.n }, (_, a) => k.dicke(k.s[a])[0] * 0.82))[i], y = gy + (X[m] - gx) * hx + (X[m + 2] - gz) * hz + rr; if (X[m + 1] < y) { X[m + 1] = y; if (this.V[m + 1] < 0) this.V[m + 1] *= 0.3; } } }
    // Innenseite: am Kranz zur Achse und nach unten, bei Paaren zum Körper hin
    if (k.kranz) { const X = this.X, c = Math.cos(k.w), d = Math.sin(k.w), e0 = r[6] * c + r[9] * d, e1 = r[7] * c + r[10] * d, e2 = r[8] * c + r[11] * d; let tx = X[o + 3] - X[o], ty = X[o + 4] - X[o + 1], tz = X[o + 5] - X[o + 2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; const a = tx * e0 + ty * e1 + tz * e2, b = tx * r[3] + ty * r[4] + tz * r[5]; this._seite(k, -r[3] * a + e0 * b, -r[4] * a + e1 * b, -r[5] * a + e2 * b); } else if (k.rolle === 'schweif' || k.rolle === 'band') this._seite(k, -R[3], -R[4], -R[5]); else this._seite(k, R[6] * (bein ? -1 : 1), R[7] * (bein ? -1 : 1), R[8] * (bein ? -1 : 1));
  }

  /** Glied mit Halt: vom Körper zum Haltepunkt, dahinter rollt sich die Spitze ein (Fangarm) oder liegt der Fuß (Bein). q: Anteil der freien Haltung, die schon in Z steht */
  _stuetz(k, j, x0, y0, z0, r, r0, r1, r2, q, dt, s, E) {
    const Z = this.Z, X = this.X, o = j * 3, b = k.o * 3, art = this.st_[j], g = k.g, R = this.R, S = this.H / 1.12, steif = g.steif, FEST = k.fest ?? k.n - 2, Lc = k.Lc ?? k.s[FEST] * k.lang, tk = this.takt; let fx, fy, fz, ex = r0, ey = 0, ez = r2, nx = -this.hang[0], ny = 1, nz = -this.hang[1], rol = g.roll * (1 + 0.38 * Math.sin(this.zeit * 0.5 + k.eigen[2])) + (0.75 * this.ruhe + (0.45 + 0.9 * Math.abs(k.eigen[0])) * this.tarn) * (1 - steif), kn = 0.28, hell = 0, knie = 1;
    if (!k.kranz) { const l = Math.hypot(R[6], R[8]) || 1; ex = R[6] / l; ez = R[8] / l; ey = 0; }
    if (art === GESTE) {
      const P = this.P, t = this.gT[j], T = this.gD[j], ga = this.gArt[j], kurz = 1 - 0.46 * this.raum, an = glatt(0, 0.45, t) * glatt(T, T - 0.5, t); if (t <= dt * 1.5) { const i = b + FEST * 3; P[o] = X[i]; P[o + 1] = X[i + 1]; P[o + 2] = X[i + 2]; }
      const wy = this.yaw + (k.kranz ? k.w : (k.seite || 0) * 0.55), hx = Math.sin(wy), hz = Math.cos(wy), ta = Math.sqrt(tk); fx = P[o]; fy = P[o + 1]; fz = P[o + 2]; let zx, zy, zz; knie = 0.35;
      if (ga === 'greif') { const ax = this.gZ[0] - this.px - x0, ay = this.gZ[1] - this.py - y0, az = this.gZ[2] - this.pz - z0, L = Math.hypot(ax, ay, az) || 1, rest = (k.s[k.n - 1] - k.s[FEST]) * k.lang * 0.7, m = Math.min(1, (Lc * mix(1.45, 0.98, steif) + rest) / L), k2 = glatt(0, 0.33 * T, t) * glatt(T, T * 0.62, t), v = Math.max(0, L * m - rest) / L; zx = mix(fx, x0 + ax * v, k2); zy = mix(fy, y0 + ay * v, k2); zz = mix(fz, z0 + az * v, k2); ex = ax / L; ey = ay / L; ez = az / L; nx = 0; ny = 1; nz = 0; rol = mix(g.roll, k2 > 0.9 ? -0.75 * (1 - steif) : 0.1, k2); hell = glatt(0.27 * T, 0.36 * T, t) * glatt(T, T * 0.55, t); kn = 0.05; }
      else if (ga === 'wink') { const w = t * 8 * ta, q2 = Math.sin(w), kopf = this.yaw + this.kopf[0], wo = k.kranz ? kopf + (winkel(wy - kopf) < 0 ? -1.4 : 1.4) : wy, sx = Math.sin(wo), sz = Math.cos(wo); /* neben dem Gesicht, nicht davor */ zx = mix(fx, x0 + (sx * 0.5 - sz * 0.13 * q2) * Lc, an); zy = mix(fy, y0 + 0.6 * Lc, an); zz = mix(fz, z0 + (sz * 0.5 + sx * 0.13 * q2) * Lc, an); const q3 = 0.4 * Math.sin(w - 0.6); ex = sx * 0.25 - sz * q3; ey = 1; ez = sz * 0.25 + sx * q3; nx = -Math.sin(kopf); ny = 0.2; nz = -Math.cos(kopf); rol = (0.25 + 0.25 * Math.sin(w - 1.2)) * (1 - steif); kn = 0.1; }
      else if (ga === 'kratz') { const a = this.yaw + this.kopf[0] + (this.eR > 0 ? 1.25 : -1.25), kx = Math.sin(a), kz = Math.cos(a), w = t * 17 * ta, rr = this.G.kr * 1.18 + 0.012 * S * Math.sin(w), hh = this.H * 0.68 - this.K[1]; zx = mix(fx, this.K[0] + kx * rr, an); zy = mix(fy, this.K[1] + hh + 0.035 * S * Math.sin(w), an); zz = mix(fz, this.K[2] + kz * rr, an); ex = -kx * 0.7; ey = 0.7; ez = -kz * 0.7; nx = -kx; ny = -0.3; nz = -kz; rol = (0.5 + 0.35 * Math.sin(w - 1)) * (1 - steif); kn = 0.45; }
      else { const w = t * 1.6 * ta + j, v = 0.16 * Math.sin(w * 1.15); zx = mix(fx, x0 + (hx * (0.74 + 0.14 * Math.sin(w)) * kurz - hz * v) * Lc, an); zy = mix(fy, (0.13 + 0.15 * (1 + Math.sin(w * 1.6))) * Lc, an); zz = mix(fz, z0 + (hz * (0.74 + 0.14 * Math.sin(w)) * kurz + hx * v) * Lc, an); ex = hx - hz * v * 2; ey = 0.12 + 0.5 * Math.cos(w * 1.6); ez = hz + hx * v * 2; rol = (0.15 + 0.7 * Math.sin(w * 2.1) + 0.9 * this.raum) * (1 - steif); }
      fx = zx; fy = zy; fz = zz;
    } else if (art === SCHWUNG) { // Der Fuß schält sich vom Boden, greift eingerollt voraus und legt sich gestreckt ab
      const u = klemm(this.u[j], 0, 1), e = u * u * (3 - 2 * u), hoch = Lc * Math.min(0.3, 0.1 + 0.16 * this.gang.vh) * (k.kranz ? 1 : 0.85), ya = this.Ab[o + 1], yb = this.B[o + 1], kk = yb > ya ? glatt(0, 0.62, u) : glatt(0.38, 1, u); fx = mix(this.Ab[o], this.B[o], e) - this.px; fz = mix(this.Ab[o + 2], this.B[o + 2], e) - this.pz; fy = mix(ya, yb, kk) + hoch * Math.sin(PI * u) ** 0.85 - this.py; rol = mix(1.75, -0.45 + 2 * this.raum, glatt(0.25, 0.85, u)) * (1 - steif); kn = 0.42; knie = 1.25; if (k.kranz) { const l = Math.hypot(fx - x0, fz - z0) || 1; ex = mix(r0, (fx - x0) / l, 0.6); ez = mix(r2, (fz - z0) / l, 0.6); } ey = mix(-0.75, 0.35, glatt(0.1, 0.6, u)) * (1 - glatt(0.75, 1, u));
    } else { fx = this.F[o] - this.px; fy = this.F[o + 1] - this.py; fz = this.F[o + 2] - this.pz; if (k.kranz) { const l = Math.hypot(fx - x0, fz - z0) || 1; ex = mix(r0, (fx - x0) / l, 0.65); ez = mix(r2, (fz - z0) / l, 0.65); } const w = (1 - steif); rol += 0.95 * w * this.raum * (1 - this.gasse); if (E === 'roll') rol += w * 1.35 * Math.sin(klemm((this.eT - 0.12 * ((k.j + (this.eR > 0 ? 0 : 4)) % 8)) / (this.eD - 1), 0, 1) * PI) ** 2; if (E === 'streck') rol = mix(rol, (1.5 * this.raum - 0.3) * w, Math.sin(PI * klemm(this.eT / this.eD, 0, 1))); if (this.gef === 'traurig') rol *= 0.35; if (this.gef === 'froh') rol += w * 0.5 * Math.sin(this.zeit * 7 * Math.sqrt(tk) + j * 0.8); }
    this.licht[j] += (hell - this.licht[j]) * naeher(10, dt); this.rolleZ[j] = rol; const eng = k.kranz && (art === STAND || art === SCHWUNG) ? this.gasse : 0; if (eng > 0.01 && this._platz(k)[2]) { this.rolleZ[j] = mix(rol, 2.3 * (1 - steif), eng); ex = mix(ex, -this.bahn[2], eng); ez = mix(ez, -this.bahn[3], eng); } const rf = k.rf ?? (k.rf = k.dicke(k.s[FEST])[0] * 0.86); if (art !== GESTE) fy += k.kranz ? rf : g.dick * g.spitz * 0.75; { const l = Math.hypot(ex, ey, ez) || 1; ex /= l; ey /= l; ez /= l; } if (art === STAND || art === SUCHT) ey -= ex * nx + ez * nz; // am Hang liegt die Spitze auf dem Hang
    const cx = fx - x0, cy = fy - y0, cz = fz - z0, ch = Math.hypot(cx, cy, cz) || 0.01, p = 1 - q;
    if (steif < 0.98) { // weich: ein Bogen, der den Körper nach außen verlässt und flach ankommt
      const m0 = 0.32 * Lc + 0.55 * ch, m1 = 0.62 * ch, ax = (r0 - r[3] * kn) * m0, ay = (r1 - r[4] * kn) * m0, az = (r2 - r[5] * kn) * m0, ab = art === GESTE ? 0 : 0.45, dx = ex * m1, dy = (ey - ab) * m1, dz = ez * m1, w = steif > 0.02 ? p * (1 - steif) : p, h = q; for (let i = 1; i <= FEST; i++) { const u = k.s[i] / k.s[FEST], u2 = u * u, u3 = u2 * u, h1 = u3 - 2 * u2 + u, h2 = 3 * u2 - 2 * u3, h3 = u3 - u2, m = b + i * 3; Z[m] = Z[m] * h + w * (x0 + h1 * ax + h2 * cx + h3 * dx); Z[m + 1] = Z[m + 1] * h + w * (y0 + h1 * ay + h2 * cy + h3 * dy); Z[m + 2] = Z[m + 2] * h + w * (z0 + h1 * az + h2 * cz + h3 * dz); }
    }
    if (steif > 0.02) { // knöchern: zwei gleich lange Knochen, das Knie zeigt dorthin, wo der Plan es will
      const h = 0.5 * Math.sqrt(Math.max(0, (Lc * 1.015) ** 2 - ch * ch)), kv = Math.sign(g.knick || 1) * (0.35 + 0.65 * Math.abs(g.knick)); let gx = R[6] * kv + r0 * g.spreiz * 0.9, gy = R[7] * kv + 0.25 * g.spreiz, gz = R[8] * kv + r2 * g.spreiz * 0.9; const d = (gx * cx + gy * cy + gz * cz) / (ch * ch); gx -= d * cx; gy -= d * cy; gz -= d * cz; const l = Math.hypot(gx, gy, gz) || 1, f = (h * (0.75 + 0.25 * knie)) / l; const mx = x0 + cx * 0.5 + gx * f, my = y0 + cy * 0.5 + gy * f, mz = z0 + cz * 0.5 + gz * f, w = steif >= 0.98 ? p : p * steif, h2 = steif >= 0.98 ? 1 - p : 1; for (let i = 1; i <= FEST; i++) { const u = k.s[i] / k.s[FEST], m = b + i * 3, a = u < 0.5 ? u * 2 : u * 2 - 1, X1 = u < 0.5 ? mix(x0, mx, a) : mix(mx, fx, a), Y1 = u < 0.5 ? mix(y0, my, a) : mix(my, fy, a), Z1 = u < 0.5 ? mix(z0, mz, a) : mix(mz, fz, a); Z[m] = Z[m] * h2 + w * X1; Z[m + 1] = Z[m + 1] * h2 + w * Y1; Z[m + 2] = Z[m + 2] * h2 + w * Z1; }
    }
    // Spitze: Richtung e dreht sich Glied für Glied zur Normalen n hin
    const sl = art === STAND || art === SCHWUNG ? (1 - steif) * k.eigen[0] * (1 - 0.8 * this.eng) : 0; if (sl) { const px = ey * nz - ez * ny, py = ez * nx - ex * nz, pz = ex * ny - ey * nx; for (let i = 1; i < FEST; i++) { const m = b + i * 3, w = p * sl * 0.2 * Lc * Math.sin(PI * 2 * (k.s[i] / k.s[FEST]) ** 0.8) * 0.8; Z[m] += px * w; Z[m + 1] += py * w; Z[m + 2] += pz * w; } ex -= px * sl * 0.5; ey -= py * sl * 0.5; ez -= pz * sl * 0.5; const l = Math.hypot(ex, ey, ez) || 1; ex /= l; ey /= l; ez /= l; }
    const d = nx * ex + ny * ey + nz * ez; let ux = nx - d * ex, uy = ny - d * ey, uz = nz - d * ez; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul; if (this.tarn > 0.01 && art === STAND) { const t = this.tarn, v = k.eigen[0] < 0 ? -1 : 1, qx = (ey * uz - ez * uy) * v, qy = (ez * ux - ex * uz) * v, qz = (ex * uy - ey * ux) * v; ux += (qx - ux) * t; uy += (qy - uy) * t; uz += (qz - uz) * t; const m = Math.hypot(ux, uy, uz) || 1; ux /= m; uy /= m; uz /= m; }      // getarnt rollen sich die Spitzen flach am Boden ein
    let x = fx, y = fy, z = fz, a = 0; const c = this.rolle[j], nt = k.n - 1 - FEST; for (let i = FEST + 1; i < k.n; i++) { const m = i - FEST; a += c * (0.02 + 1.5 * (m / Math.max(3, nt)) ** 2.1) * (7 / Math.max(5, nt)); const C = Math.cos(a), q2 = Math.sin(a), l = k.gl[i - 1], sb = sl * 1.5 * Math.sin(m * 0.8) * C; x += (ex * C + ux * q2 + (ey * uz - ez * uy) * sb) * l; y += (ey * C + uy * q2 + (ez * ux - ex * uz) * sb) * l; z += (ez * C + uz * q2 + (ex * uy - ey * ux) * sb) * l; const n = b + i * 3; Z[n] = Z[n] * q + p * x; Z[n + 1] = Z[n + 1] * q + p * y; Z[n + 2] = Z[n + 2] * q + p * z; }
    if (eng > 0.01 && !k.platz[2]) this._legAb(k, j, b, FEST, x0, z0, fx, fy, fz, p * eng, art);
  }
  /** Im engen Gang: Der Arm folgt vom Körper bis in die Spitze dem Weg, den der Körper gegangen ist */
  _legAb(k, j, b, FEST, x0, z0, fx, fy, fz, w, art) {
    const Z = this.Z, B = this.bahn, h = this.bahnL; let d = 0, bd = 1e9; for (let i = 0; i <= BAHN; i++) { const e = (B[i * 4] - this.px - fx) ** 2 + (B[i * 4 + 1] - this.pz - fz) ** 2; if (e < bd) { bd = e; d = i; } } const m0 = d * 4, vor = (fx + this.px - B[m0]) * B[m0 + 2] + (fz + this.pz - B[m0 + 1]) * B[m0 + 3], quer = -(fx + this.px - B[m0]) * B[m0 + 3] + (fz + this.pz - B[m0 + 1]) * B[m0 + 2], q0 = -x0 * B[3] + z0 * B[2]; d = d * h + klemm(vor, -h * (d ? 0.6 : 99), h * 0.6);
    for (let i = 1; i < k.n; i++) { const m = b + i * 3, spitze = i > FEST, u = spitze ? 1 : k.s[i] / k.s[FEST], t = spitze ? (k.s[i] - k.s[FEST]) / (1 - k.s[FEST]) : 0, P = this._aufBahn(d * u + t * (1 - k.s[FEST]) * k.lang * 0.9, mix(q0, quer, u) * (1 - 0.3 * t) + 0.045 * this.G.r * Math.sin(t * 7 + k.eigen[2] + this.zeit * 0.7) * t); Z[m] += (P[0] - this.px - Z[m]) * w; Z[m + 2] += (P[1] - this.pz - Z[m + 2]) * w; if (spitze) Z[m + 1] += (fy + (art === SCHWUNG ? 0 : 0.02 * k.lang * t * (1 + Math.sin(this.zeit * 0.9 + k.eigen[2]))) - Z[m + 1]) * w; }
  }

  /** Flügel und Flossen: gefaltet am Körper, gespannt in der Luft; der Schlag läuft von der Wurzel zur Spitze */
  _schwinge(k, j, x0, y0, z0, dt) {
    const { Z, R } = this, g = k.g, o = k.o * 3, s = k.seite || 1, fl = k.rolle === 'flosse', spann = fl ? 0.35 + 0.65 * Math.max(this.nass, this.spann) : klemm(this.spann + (this.einfall === 'streck' ? Math.sin(PI * klemm(this.eT / this.eD, 0, 1)) : 0), 0, 1), A = (fl ? 0.42 : 0.62) * this.schlag * Math.max(this.spann, fl ? this.nass : 0), P = this.schlagP - k.p * 0.7, fall = this.war === 'luft' ? 1 : 0, zurueck = 0.22 + 0.55 * this.schnell + 0.25 * this.nass, ruhe = 0.04 * Math.sin(this.zeit * 1.5 + j); let x = x0, y = y0, z = z0;
    for (let i = 1; i < k.n; i++) { const u = (i - 0.5) / (k.n - 1), ab = Math.sin(P - 1.05 * u), auf2 = Math.cos(P - 1.05 * u), th = 0.16 + 0.12 * Math.sin(u * PI) + A * (0.35 + 0.95 * u) * ab + fall * (0.35 + 0.25 * Math.sin(this.zeit * 11 + u * 2)) + ruhe, sw = zurueck * (0.15 + 1.15 * u) + 0.5 * A * u * Math.max(0, auf2), ct = Math.cos(th), ax = s * ct * Math.cos(sw), ay = Math.sin(th), az = -ct * Math.sin(sw), l = k.gl[i - 1] * mix(fl ? 0.9 : 0.66, 1, spann);       // gespannt, in Körperachsen
      const fa = u < 0.3 ? 0.35 : -0.1 - 0.35 * u, bx = s * (0.3 - 0.22 * u), by = fa + this.Gf.ohr * 0.12 * (1 - u), bz = -0.95; const e = glatt(0, 1, spann); let dx = mix(bx, ax, e), dy = mix(by, ay, e), dz = mix(bz, az, e); const m = Math.hypot(dx, dy, dz) || 1; dx = (dx / m) * l; dy = (dy / m) * l; dz = (dz / m) * l; x += R[0] * dx + R[3] * dy + R[6] * dz; y += R[1] * dx + R[4] * dy + R[7] * dz; z += R[2] * dx + R[5] * dy + R[8] * dz; const n = o + i * 3; Z[n] = x; Z[n + 1] = y; Z[n + 2] = z; }
    this._zieh(k, 30 * this.takt ** 0.5, 13 * this.takt ** 0.5, 0.55, 0.95, 0.6, 0.12, 1.15, dt); const e = glatt(0.2, 0.9, spann), nx = -s * 0.85 * (1 - e), ny = -0.5 * (1 - e) - e; for (let i = 0; i < k.n; i++) this.D[k.o + i] = mix(fl ? 0.8 : 0.4, 1, e); this._seite(k, R[0] * nx + R[3] * ny, R[1] * nx + R[4] * ny, R[2] * nx + R[5] * ny);
  }

  _ohr(k, dt) {
    const G = this.G, P = k.tan, r = rahmen(this.X, this.N, this.D, null, G.kopf.o, G.kopf.n, G.kopf.q(P.t), this._r), Z = this.Z, o = k.o * 3, a = P.o[0] * r[12], b = P.o[1] * r[12], S = Math.sin(this.G.kopf === G.rumpf ? G.rumpf.ra[Math.round(P.t * (G.rumpf.n - 1))] : (PI / 2) * (1 - G.kv)), C = Math.sqrt(Math.max(0, 1 - S * S)); let x = r[0] + (r[6] * a + r[9] * b) * 0.86, y = r[1] + (r[7] * a + r[10] * b) * 0.86, z = r[2] + (r[8] * a + r[11] * b) * 0.86; Z[o] = x; Z[o + 1] = y; Z[o + 2] = z;
    // Kopf-oben und Kopf-vorn aus den Achsen der Kette; das Ohr zeigt nach außen und hebt oder senkt sich
    const ux = r[3] * S - r[6] * C, uy = r[4] * S - r[7] * C, uz = r[5] * S - r[8] * C, vx = r[6] * S + r[3] * C, vy = r[7] * S + r[4] * C, vz = r[8] * S + r[5] * C, n = P.n, ax = r[6] * n[0] + r[9] * n[1] + r[3] * n[2], ay = r[7] * n[0] + r[10] * n[1] + r[4] * n[2], az = r[8] * n[0] + r[11] * n[1] + r[5] * n[2], an = glatt(0.15, 0.8, this.eng), h = this.ohr[k.seite > 0 ? 0 : 1] - 0.2 * (k.j > 1 ? 1 : 0); for (let i = 1; i < k.n; i++) { const u = i / (k.n - 1), w = h * (1 + 0.5 * u) - k.haeng * (0.3 + 1.5 * u) + 0.12 + 0.75 * an, rueck = 0.12 + 0.35 * u * (0.4 + this.schnell) + 1.35 * an, ab = 1 - an * (0.8 + 0.35 * u); let dx = ax * ab + ux * w - vx * rueck, dy = ay * ab + uy * w - vy * rueck, dz = az * ab + uz * w - vz * rueck; const l = k.gl[i - 1] / (Math.hypot(dx, dy, dz) || 1); x += dx * l; y += dy * l; z += dz * l; const m = o + i * 3; Z[m] = x; Z[m + 1] = y; Z[m + 2] = z; }
    this._zieh(k, 24 * this.takt ** 0.5, 9.5 * this.takt ** 0.5, 0.3, 0.95, 0.4, 0.3, 1.2, dt); for (let i = 0; i < k.n; i++) this.D[k.o + i] = 1; this._seite(k, vx - ux * 0.25, vy - uy * 0.25, vz - uz * 0.25);
  }

  _fuehler(k, dt) {
    const G = this.G, P = k.tan, r = rahmen(this.X, this.N, this.D, null, G.kopf.o, G.kopf.n, G.kopf.q(P.t), this._r), Z = this.Z, R = this.R, o = k.o * 3, a = P.o[0] * r[12] * 0.93, b = P.o[1] * r[12] * 0.93, n = P.n, t = this.zeit; let x = r[0] + r[6] * a + r[9] * b, y = r[1] + r[7] * a + r[10] * b, z = r[2] + r[8] * a + r[11] * b; Z[o] = x; Z[o + 1] = y; Z[o + 2] = z; const ax = r[6] * n[0] + r[9] * n[1] + r[3] * n[2], ay = r[7] * n[0] + r[10] * n[1] + r[4] * n[2], az = r[8] * n[0] + r[11] * n[1] + r[5] * n[2];
    for (let i = 1; i < k.n; i++) { const u = i / (k.n - 1), w = 0.12 * Math.sin(t * 1.7 + k.j * 1.9 - u * 2), vor = 0.9 * u * u - 0.15 + 0.25 * this.Gf.ohr * -1 * u - 0.6 * this.schnell * u; let dx = ax + R[3] * 0.4 + R[6] * vor + R[0] * w, dy = ay + R[4] * 0.4 + R[7] * vor + R[1] * w, dz = az + R[5] * 0.4 + R[8] * vor + R[2] * w; const l = k.gl[i - 1] / (Math.hypot(dx, dy, dz) || 1); x += dx * l; y += dy * l; z += dz * l; const m = o + i * 3; Z[m] = x; Z[m + 1] = y; Z[m + 2] = z; }
    this._zieh(k, 22 * this.takt ** 0.5, 7 * this.takt ** 0.5, 0.2, 0.95, 0.3, 0.35, 1.15, dt); for (let i = 0; i < k.n; i++) this.D[k.o + i] = 1; this._seite(k, R[6], R[7], R[8]);
  }

  _stoff(dt, s) { for (const k of this.stoffe) k.lauf(this, k, dt, s); }
  /** Eine Stoffbahn (wesen_kleid.js): fällt, weht im Fahrtwind, bleibt außerhalb von Rumpf, Beinen und Boden */
  falle(k, dt, s) {
    const { X, V, D, G, L } = this, r = rahmen(X, this.N, D, null, k.an.o, k.an.n, k.an.q(k.ta), this._r), o = k.o * 3, n = k.n, cw = Math.cos(k.w), sw = Math.sin(k.w), ex = r[6] * cw + r[9] * sw, ey = r[7] * cw + r[10] * sw, ez = r[8] * cw + r[11] * sw, r0 = k.r0 * r[12]; const x0 = r[0] + ex * r0, y0 = r[1] + ey * r0, z0 = r[2] + ez * r0, R = G.rumpf, am = this.war === 'boden', kranz = am && G.beine[0]?.kranz, tief = this.nass, luft = k.luft * (1 + 1.6 * tief), g = 11 * k.schwer * (1 - 0.85 * tief), t = this.zeit, sp = Math.hypot(this.v[0], this.v[1], this.v[2]), fl = Math.min(14, 1.1 + sp * 0.9) * 0.8, boden = am ? 0.02 : -this.agl + 0.02;
    if (this.hart) for (let i = 0; i < n; i++) { const m = o + i * 3, u = k.s[i] * k.lang; X[m] = x0 + ex * u * k.weit; X[m + 1] = y0 - u * Math.sqrt(Math.max(0.05, 1 - k.weit * k.weit * 0.8)); X[m + 2] = z0 + ez * u * k.weit; V[m] = V[m + 1] = V[m + 2] = 0; }
    const teile = dt > 0.024 ? 3 : 2, h = dt / teile, dm = Math.exp(-h * 1.4); for (let q = 0; q < teile; q++) {
      X[o] = x0; X[o + 1] = y0; X[o + 2] = z0; for (let i = 1; i < n; i++) {
        const m = o + i * 3, u = i / (n - 1), ax = X[m], ay = X[m + 1], az = X[m + 2], w = Math.sin(t * 5.2 + i * 1.1 + k.w * 2.3) * fl * u, c = luft * h; let vx = V[m], vy = V[m + 1], vz = V[m + 2]; const f = 1 / (1 + c); vx = (vx - this.v[0] * c - klemm(this.a[0], -20, 20) * h * 0.5) * f * dm + (-ez * w) * h; vy = (vy - this.v[1] * c - klemm(this.a[1], -20, 20) * h * 0.5) * f * dm - g * h; vz = (vz - this.v[2] * c - klemm(this.a[2], -20, 20) * h * 0.5) * f * dm + ex * w * h; let x = ax + vx * h, y = ay + vy * h, z = az + vz * h;
        // Am Haken steht der Stoff ein Stück ab, danach hängt er
        const st = Math.max(0, 1 - u * 2.6) * 0.5 + 0.02, l = k.gl[i - 1], b = k.weit * (1 - 0.7 * u), ty = -Math.sqrt(Math.max(0.02, 1 - Math.min(0.96, b * b))); x += (X[m - 3] + ex * b * l - x) * st; y += (X[m - 2] + ty * l - y) * st; z += (X[m - 1] + ez * b * l - z) * st;
        // Rumpf: nächster Knoten, davon weg
        let bd = 1e9, bi = 0; for (let j = 0; j < R.n; j++) { const c2 = (R.o + j) * 3, d = (x - X[c2]) ** 2 + (y - X[c2 + 1]) ** 2 + (z - X[c2 + 2]) ** 2; if (d < bd) { bd = d; bi = j; } } const c3 = (R.o + bi) * 3, rr = (R.rr ||= R.s.map((q2) => Math.max(...R.dicke(q2)) * 1.06 + 0.012 * this.H))[bi]; let dx = x - X[c3], dy = (y - X[c3 + 1]) * 0.35, dz = z - X[c3 + 2]; const dl = Math.hypot(dx, dy, dz) || 1e-3; if (dl < rr) { const p = rr / dl; x = X[c3] + dx * p; z = X[c3 + 2] + dz * p; }
        // Arme eines Kranzes tragen den Stoff wie ein Zeltdach
        if (kranz) { const q2 = Math.hypot(x - this.K[0], z - this.K[2]), nb = G.beine.length, w2 = winkel(Math.atan2(x - this.K[0], z - this.K[2]) - this.yaw), j0 = Math.floor(((w2 + TAU) % TAU) / (TAU / nb) - 0.5 + nb); for (let a = 0; a < 2; a++) { const b2 = G.beine[(j0 + a) % nb], e0 = b2.o * 3; for (let e = 0; e <= b2.fest; e++) { const c2 = e0 + e * 3, ra = b2.ri2 ? b2.ri2[e] : (b2.ri2 = b2.s.map((v) => b2.dicke(v)[1] * 1.25 + 0.012 * this.H))[e], f = e < b2.fest ? 0.5 : 0, X1 = X[c2] + (X[c2 + 3] - X[c2]) * f, Y1 = X[c2 + 1] + (X[c2 + 4] - X[c2 + 1]) * f, Z1 = X[c2 + 2] + (X[c2 + 5] - X[c2 + 2]) * f; for (let m2 = 0; m2 < (f ? 2 : 1); m2++) { const px = m2 ? X1 : X[c2], py = m2 ? Y1 : X[c2 + 1], pz = m2 ? Z1 : X[c2 + 2], d2 = (x - px) ** 2 + (z - pz) ** 2; if (d2 < ra * ra * 2.2) { const yy = py + ra * Math.sqrt(Math.max(0, 1 - d2 / (ra * ra * 2.2))); if (y < yy) y = yy; } } } } const a = G.beine[0], yk = this.K[1] * (1 - glatt(a.r0, this.heim[1] * 0.9, q2)) * 0.8; if (y < yk) y = yk; } if (y < boden) y = boden;
        // Länge halten
        dx = x - X[m - 3]; dy = y - X[m - 2]; dz = z - X[m - 1]; const ll = Math.hypot(dx, dy, dz) || 1e-4, f2 = klemm(ll, l * 0.8, l * 1.01) / ll; if (f2 !== 1) { x = X[m - 3] + dx * f2; y = X[m - 2] + dy * f2; z = X[m - 1] + dz * f2; } V[m] = klemm((x - ax) / h, -30, 30); V[m + 1] = klemm((y - ay) / h, -30, 30); V[m + 2] = klemm((z - az) / h, -30, 30); X[m] = x; X[m + 1] = y; X[m + 2] = z;
      }
    }
    for (let i = 0; i < n; i++) { D[k.o + i] = 1; L[k.o + i] = 0; } this._seite(k, -ex, -ey, -ez); for (let i = 0; i < n * 3; i++) this.Z[o + i] = X[o + i]; void s;
  }

  // ─────────────────────────────────────────────────────────── Augen und Ausgabe ──

  _augen(dt, s) {
    const G = this.G, E = this.einfall, Gf = this.Gf, R = this.R, B = this.blick_, gx = R[0] * B[0] + R[3] * B[1] + R[6] * B[2], gy = R[1] * B[0] + R[4] * B[1] + R[7] * B[2], gz = R[2] * B[0] + R[5] * B[1] + R[8] * B[2], kb = naeher(24 - 21.5 * this.tarn, dt), n = Math.min(6, G.augen.length);
    for (let i = 0; i < n; i++) { const A = G.augen[i], r = rahmen(this.X, this.N, this.D, null, G.kopf.o, G.kopf.n, G.kopf.q(A.t), this._r), a = gx * r[6] + gy * r[7] + gz * r[8], b = gx * r[9] + gy * r[10] + gz * r[11], c = gx * r[3] + gy * r[4] + gz * r[5]; let ex = a * A.x[0] + b * A.x[1] + c * A.x[2], ey = a * A.y[0] + b * A.y[1] + c * A.y[2], ez = a * A.z[0] + b * A.z[1] + c * A.z[2]; const q = Math.hypot(ex, ey), m = 0.46; if (ez < 0 || q > m) { const f = m / Math.max(q, 1e-3); ex *= f; ey *= f * 0.8; ez = Math.sqrt(Math.max(0, 1 - ex * ex - ey * ey)); } const o = i * 4, k = this.hart ? 1 : kb; this.auge[o] += (ex - this.auge[o]) * k; this.auge[o + 1] += (ey - this.auge[o + 1]) * k; this.auge[o + 2] += (ez - this.auge[o + 2]) * k; this.auge[o + 3] = this.pup * G.plan.augen.pup; }
    // Lider: blinzeln, müde, erstaunt
    this._blinzT -= dt; this._blinzS += dt; if (this._blinzT < 0) { this._blinzS = 0; this._blinzT = this._z() < 0.16 ? 0.3 : this._w(2.4, 6.6); } const b = this._blinzS, zu2 = b < 0.085 ? b / 0.085 : b < 0.12 ? 1 : b < 0.32 ? 1 - (b - 0.12) / 0.2 : 0, schlaf = 0.5 * this.ruhe + (E === 'gaehn' ? glatt(0.05, 0.3, this.eT / this.eD) * glatt(1, 0.72, this.eT / this.eD) : 0) + (E === 'schuettel' ? 0.8 : 0) + 0.12 * this.schnell + (0.47 + 0.05 * Math.sin(this.zeit * 0.37)) * this.tarn; this.zu = this.tarn > 0.5 ? Math.min(0.66, Math.max(schlaf, zu2 * 0.6)) : Math.min(1, Math.max(zu2, schlaf)); const kl = naeher(8, dt); this.lidO += (1.02 - 0.6 * G.plan.augen.lid + Gf.lid - this.lidO) * (this.hart ? 1 : kl); this.lidU += (Gf.unter - this.lidU) * kl; this.schraeg += (Gf.schraeg + 0.3 - this.schraeg) * (this.hart ? 1 : kl);
    this.pup += (klemm(0.34 + 0.14 * (s.night || 0) + 0.08 * this.nass + Gf.pup + (this.ziel ? 0.05 : 0), 0.16, 0.56) - this.pup) * naeher(3, dt); const red = this.gef === 'spricht' ? 0.45 + 0.45 * Math.sin(this.zeit * 11.3) * Math.sin(this.zeit * 4.7 + 1) : 0; this.mund += ((this.gef === 'spricht' ? red : Gf.mund) + (E === 'gaehn' ? 1.25 * Math.sin(PI * klemm((this.eT / this.eD) * 1.2, 0, 1)) : 0) + (this.war === 'flug' || this.war === 'wasser' ? 0.7 * Math.exp(-this.stossT * 4) : 0) - this.mund) * naeher(14, dt);
  }

  /** In Achsen der Figur umrechnen: zwei Zeilen zu je vier Zahlen – Ort und Dicke, Innenseite und Licht */
  _ausgabe(psi) { const { X, N, D, L, aus: A } = this, c = Math.cos(psi), s = Math.sin(psi), Z = KNOTEN_MAX * 4; for (let i = 0; i < this.M; i++) { const m = i * 3, o = i * 4, x = X[m], z = X[m + 2], a = N[m], b = N[m + 2]; A[o] = x * c - z * s; A[o + 1] = X[m + 1]; A[o + 2] = x * s + z * c; A[o + 3] = D[i]; A[Z + o] = a * c - b * s; A[Z + o + 1] = N[m + 1]; A[Z + o + 2] = a * s + b * c; A[Z + o + 3] = L[i]; } }
}
const nb2 = (b) => b.beinJ.length === 2;
