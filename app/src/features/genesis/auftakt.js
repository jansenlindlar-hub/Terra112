// Der Auftakt, zweiter Teil: der Flug in die Welt von GENESIS.
//
// Der erste Teil (src/auftakt/funke.js) hat den Bildschirm gefüllt, während die App lud. Jetzt steht die Welt, das Licht des
// Gedankens wird zu ihrer Sonne, und man fliegt: dicht über dem Wasser auf die Küste zu, während es Morgen wird. Vor einem setzt
// sich Stein für Stein ein großes Tor zusammen, obenauf wartet der Krake. Man fliegt hindurch, er taucht voraus, man landet
// zusammen. Ein Licht kommt einem entgegen; wer es berührt, bekommt seinen ersten Funken. Und dann fragt GENESIS, was es
// bauen soll.
//
// Der Weg wird jedes Mal aus dem wirklichen Land gerechnet, denn das ändert GENESIS ja selbst. Beim nächsten Öffnen gibt es nur
// eine kurze Ankunft dort, wo man zuletzt war. Geführt wird wie bei den Touren über app.guide.

import { extendStrings, getLanguage, t } from '../../ui/i18n.js';
import { wuerfle, zufall } from './bauhuette/entwuerfe.js';

extendStrings({
  de: { auWeiter: 'Überspringen', auTor: 'Das erste Tor', auFunke: 'Dein erster Funke', auFunkeSub: 'Wo du gehst, bleibt ab jetzt ein Schimmer zurück', auLicht: 'Berühren', auDa: 'Da bist du ja. Ich bin GENESIS.', auBau: 'Sag mir, was ich dir bauen soll.', auWaechst: 'Sie wächst. Auch jetzt, in diesem Moment.', auWieder: 'Es ist viel passiert, während du fort warst.', auSchalter: 'Auftakt beim Öffnen', auSchalterInfo: 'Die App beginnt mit dem Flug in die Welt von GENESIS. Aus: Sie beginnt am Globus.' },
  en: { auWeiter: 'Skip', auTor: 'The First Gate', auFunke: 'Your first spark', auFunkeSub: 'From now on you leave a shimmer wherever you walk', auLicht: 'Touch', auDa: 'There you are. I am GENESIS.', auBau: 'Tell me what to build for you.', auWaechst: 'It is growing. Even now, at this very moment.', auWieder: 'So much has happened while you were away.', auSchalter: 'Opening scene', auSchalterInfo: 'The app begins with the flight into the world of GENESIS. Off: it begins at the globe.' },
});

const PI = Math.PI, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), glatt = (a, b, x) => { const q = klemm((x - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); }, misch = (a, b, k) => a + (b - a) * k, wink = (a) => Math.atan2(Math.sin(a), Math.cos(a)), schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
const N = 260;

/** Zurück dorthin, wo man in dieser Welt war, ohne Flug: an die letzte Stelle, und war man unten, gleich wieder hinunter. Nach einem Abbruch, wenn der Auftakt ausgeschaltet ist */
export async function zurueck(app, gen) {
  const S = gen.spiel, bis = async (f, ms) => { const e = performance.now() + ms; while (!f()) { if (performance.now() > e) return false; await schlaf(60); } return true; };
  if (!(await bis(() => app.state === 'orbit', 30000))) return false; await Promise.race([S.geladen, schlaf(4000)]); gen.ankunft = S.s.zuletzt || null; await gen.enter(); gen.ankunft = null; const w = S.s.tiefort;
  if (w && !w.w && !(w.n >= 2) && await bis(() => app.state === 'world' && gen.place && S.an && S.leben && S.O, 45000)) await S.tiefe.wieder(); return true;
}

export class Auftakt {
  constructor(app, gen, X) { this.app = app; this.gen = gen; this.X = X; this.kurz = X.kurz; this.active = false; this.t = 0; this.phase = 'wartet'; this.loadAt = null; }

  async lauf() {
    const { app, gen, X } = this, bis = async (f, ms) => { const e = performance.now() + ms; while (!f()) { if (performance.now() > e) throw new Error('dauert zu lange'); await schlaf(45); } }; await bis(() => app.state === 'orbit' || app.state === 'travel' || app.state === 'world', 60000); if (app.state !== 'orbit' || app.guard?.resume) { X.schluss(700); X.frei(); return; }
    await Promise.race([gen.spiel.geladen, schlaf(4000)]);
    { const S = gen.spiel, w = S.s.tiefort; if (w && !w.w && !(w.n >= 2)) { /* War man zuletzt unten, gibt es keinen Flug: Dieses Bild bleibt stehen, bis man wieder dort ist */ gen.ankunft = S.s.zuletzt || null; await gen.enter(); gen.ankunft = null; await bis(() => app.state === 'world' && gen.place && S.an && S.leben && S.O, 45000); await S.tiefe.wieder(); X.schluss(900); X.frei(); X.klangAus?.(2); return; } }
    { /* War man zuletzt in einer anderen Welt oder in einem Ding, geht es ohne Flug genau dorthin zurück (schoepfung/index.js, _heimkehr) */ const S = gen.spiel, d = S.s.dort; if (d && !((S.s.dortN || 0) >= 2) && S.schoepf?.welten?.finde?.(d[0])) { gen.ankunft = S.s.zuletzt || null; await gen.enter(); gen.ankunft = null; await bis(() => app.state === 'world' && gen.place && S.an && S.leben && S.O, 45000); await bis(() => S.schoepf._zurueck && S.place?.welt && !S.schoepf.welten.geht, 60000).catch(() => {}); X.schluss(900); X.frei(); X.klangAus?.(2); return; } }
    const z = gen.spiel.s.zuletzt || X.probe; if (!z && this.kurz) this.kurz = false; if (this.kurz && z) gen.ankunft = z; this.guideAlt = app.guide; app.guide = this; this.active = true; this._z = z; await gen.enter(); gen.ankunft = null;
    await bis(() => app.state === 'world' && gen.place && gen.spiel.an && gen.spiel.leben, 45000); gen.sound?.musikLaut?.(0); this.bereite(); this.phase = 'steht'; await bis(() => this.tor === undefined || !this.tor || gen.spiel.bauh.R.get(this.tor.i)?.nah || (this.warten = (this.warten || 0) + 1) > 170, 12000).catch(() => {}); for (let i = 0; i < 12 && !(app.world.own?.ready); i++) await schlaf(120); await bis(() => app.engine.warm, 3500).catch(() => {});
    await X.welt(); this.t = 0; this.phase = 'fliegt'; X.flug = () => (this.phase === 'fliegt' ? this.t : 0); X.schluss(X.uebersprungen ? 700 : 2000); if (X.uebersprungen) this.t = this.Z.landung - 0.4; else this._knopf();
  }

  // ───────────────────────────────────────────────────────────────────────── Der Weg ──

  bereite() {
    const { app, gen } = this, p = (this.place = gen.place), S = gen.spiel, h = (x, z) => Math.max(p.h(x, z), p.snap.land.sea || 0), sea = p.snap.land.sea || 0, T = (this.T = { x: p.start.x, z: p.start.z }), A = this.X.A?.zeiten?.b || {}; this.h = h; T.y = h(T.x, T.z);
    // Es ist früher Morgen, und während des Flugs geht die Sonne auf
    if (S.leben) { const u = this.kurz ? 9.5 : 7.35; p.festlich = true; S.phase = (u - (S.leben.t % 24) + 48) % 24; p.uhr = u; } const son = (p.sky.sunAz * PI) / 180, be = (this.be = this.kurz && this._z ? this._z[2] : p.viewFrom(T.x, T.z, 3, app.world.env.state.sunBearing));
    this.Z = this.kurz ? { bau: 99, durch: 0, landung: 8 } : { bau: A.bau ?? 21.333, durch: A.durch ?? 26.667, landung: A.landung ?? 32 }; const vG = 8.4, dG = this.kurz ? 0 : (vG * (this.Z.landung - this.Z.durch)) / 2 + 8, L = this.kurz ? 120 : 500;
    // Aus welcher Richtung? Übers Wasser, der Sonne entgegen, an etwas Schönem vorbei, und nicht gegen einen Berg
    let best = null, bs = -1e9; for (let i = -7; i <= 7; i++) { const f = be + PI + i * 0.19, ux = Math.sin(f), uz = -Math.cos(f); let s = -Math.abs(i) * 0.13 + 1.1 * Math.cos(f + PI - son), nass = 0, hoch = 0, g = 0; for (let d = 30; d <= L; d += 15) { const y = p.h(T.x + ux * d, T.z + uz * d); if (y < sea - 0.3) nass += d > 130 ? 1 : -0.6; hoch = Math.max(hoch, y - T.y - 10); } s += (nass / (L / 15)) * 2.6 - Math.max(0, hoch) * 0.045; if (dG) { let lo = 1e9, hi = -1e9; for (let k = -2; k <= 2; k++) { const x = T.x + ux * dG - uz * k * 5, z = T.z + uz * dG + ux * k * 5, y = p.h(x, z); lo = Math.min(lo, y); hi = Math.max(hi, y); } g = hi - lo; s -= g * 0.22 + (lo < sea + 0.5 ? 3 : 0) + (p.orte.wo(T.x + ux * dG, T.z + uz * dG)?.l < 1.2 ? 2 : 0); } for (const o of p.orte.alle) for (const d of [150, 230, 310]) { const l = Math.hypot(o.x - T.x - ux * d, o.z - T.z - uz * d) - o.R; if (l > 6 && l < 90) s += 0.35; if (l < 0) s -= 0.5; } if (s > bs) { bs = s; best = { f, ux, uz }; } }
    const { ux, uz } = best, nx = -uz, nz = ux, W = (this.W = []), bogen = this.kurz ? 6 : 58; for (let i = 0; i <= N; i++) { const d = L * (1 - i / N), q = klemm((d - dG - 34) / (L - dG - 34), 0, 1), lat = bogen * Math.sin(PI * q * 1.35) * glatt(0, 0.2, q); W.push({ d, x: T.x + ux * d + nx * lat, z: T.z + uz * d + nz * lat, y: 0 }); }
    // Höhe: über allem, was kommt, dann geglättet. Am Tor tief genug, um hindurchzufliegen
    const roh = W.map((w, i) => { let y = -1e9; for (let k = Math.max(0, i - 6); k <= Math.min(N, i + 12); k++) y = Math.max(y, h(W[k].x, W[k].z)); const land = glatt(sea + 0.2, sea + 6, y); return y + misch(3.6, 9.5, land) * glatt(0, 150, w.d - dG) + 3.4; }), G = W.map((_, i) => { let s = 0, g = 0; for (let k = -14; k <= 14; k++) { const j = klemm(i + k, 0, N), w = Math.exp(-(k * k) / 90); s += roh[j] * w; g += w; } return s / g; }); W.forEach((w, i) => { w.y = Math.max(G[i], h(w.x, w.z) + 2.2); });
    // Nichts Großes in der Flugbahn
    { const Q = W.filter((_, i) => i % 6 === 0); p.flora.schneise = (x, z, r) => { for (const w of Q) { const q = 9 + r; if (Math.abs(w.x - x) < q && Math.abs(w.z - z) < q && Math.hypot(w.x - x, w.z - z) < q) return true; } return Math.hypot(x - T.x, z - T.z) < 7 + r; }; for (const c of p.flora.cells) c.clear(); }
    this.dG = dG; this.L = L; this.u = [ux, uz]; this.n = [nx, nz]; this.vG = vG; if (dG) this._tor(best); else this.tor = null;
    // Der Krake wartet oben auf dem Tor (oder sitzt schon da)
    const K0 = dG ? { x: T.x + ux * dG, z: T.z + uz * dG } : { x: T.x - Math.sin(be) * 4 + nx * 6, z: T.z + Math.cos(be) * 4 + nz * 6 }; K0.y = dG ? (this.tor?.y ?? h(K0.x, K0.z)) + 17.6 : T.y + 9; this.K = [K0]; const pl = app.player; pl.spawn(K0.x, K0.z, K0.y, best.f, 'glide'); app.autopilot = { active: false }; app.input.setMode('none'); app.rig.zoom = 6.4; app.avatars.krake?.gefuehl?.('froh', 60); pl.offen = true; this._pose(0);
  }
  /** Ein Tor, so groß, dass man hindurchfliegen kann. Es bleibt stehen: das erste Bauwerk */
  _tor({ f }) {
    const B = this.gen.spiel.bauh, da = B.s.L.find((b) => b.w === 'o' && b.n.de === 'Das erste Tor'), x = this.T.x + this.u[0] * this.dG, z = this.T.z + this.u[1] * this.dG; void f; if (da && Math.hypot(da.x - x, da.z - z) > 3) { this.tor = null; return; } if (da) { this.tor = da; da.hand = 1; da.fl = 0.13; da.f = 0; return; }
    const g = Object.assign(wuerfle({ was: 'tor' }, zufall(this.place.snap.seed + 5)), { gross: 2, hoch: 1.45, spitz: 1, dach: 0, schmuck: 0.9, licht: 1.3, takt: 23 }); this.tor = B.setze({ g, x, z, d: Math.atan2(this.u[0], this.u[1]), name: { de: 'Das erste Tor', en: 'The First Gate' }, von: this.place.snap.familie?.[0]?.name || 'GENESIS' }); this.tor.hand = 1; this.tor.fl = 0.13; this.tor.e = 1; this.tor.e2 = 1;
  }

  /** Wo ist man nach t Sekunden? @returns Strecke bis zum Ziel */
  _weg(t) { const { Z, L, dG } = this, tD = this.kurz ? Z.landung : Z.durch; if (this.kurz) { const q = klemm(t / tD, 0, 1); return L * (1 - q) ** 2.3; } if (t <= tD) { const q = t / tD, v = (this.vG * tD) / (L - dG), a = klemm(v, 0.2, 0.9); return L - (L - dG) * (a * q + (1 - a) * (1 - (1 - q) ** 2)); } const T = Z.landung - tD, q = klemm((t - tD) / T, 0, 1); return dG - (dG - 8) * (1 - (1 - q) ** 2); }
  /** Der Bau folgt der Musik: Jeder Schub sitzt genau auf seinem Schlag (zeiten.json, b.steine) */
  _bau(t) { const S = (this.S ||= this.X.A?.zeiten?.b?.steine || Array.from({ length: 23 }, (_, i) => [this.Z.bau + (i < 8 ? i / 3 : 2.667 + (i - 8) / 6), i / 22])), n = S.length, fl = 0.13; let u; if (t <= S[0][0]) u = fl * klemm((t - S[0][0] + 1) / 1, 0, 1); else if (t >= S[n - 1][0]) u = fl + (n - 1) / n + klemm((t - S[n - 1][0]) / 0.2, 0, 1) / n; else { let i = 0; while (S[i + 1][0] < t) i++; u = fl + (i + (t - S[i][0]) / (S[i + 1][0] - S[i][0])) / n; } return u / (1 + fl); }
  /** Die Stelle auf dem Weg, dd Meter vor dem Ziel */
  _punkt(dd) { const W = this.W, i = klemm((1 - dd / this.L) * N, 0, N - 0.001), k = Math.floor(i), f = i - k, a = W[k], b = W[k + 1]; return [misch(a.x, b.x, f), misch(a.y, b.y, f), misch(a.z, b.z, f)]; }
  _pose(t) {
    const d = this._weg(t), an = (dd) => this._punkt(dd), p = an(d), v = 16 + 20 * glatt(0, 200, d - this.dG), q = an(Math.max(0, d - v)), l = Math.hypot(q[0] - p[0], q[2] - p[2]), yaw0 = l > 2 ? Math.atan2(q[0] - p[0], p[2] - q[2]) : this.be, ende = glatt(this.dG * 0.9 + 1, 6, d); const P = (this.P ||= { yaw: yaw0, pitch: 0, roll: 0 }); P.x = p[0]; P.y = p[1]; P.z = p[2]; P.soll = yaw0 + wink(this.be - yaw0) * ende; P.neig = misch(-Math.atan2(q[1] - p[1] - 1.2, Math.max(l, 6)) * 0.55, 0.16, ende) - 0.05 * glatt(0, 3, 3 - t); P.d = d; return P;
  }

  // ─────────────────────────────────────────────────────────────── Regie (wie eine Tour) ──

  arrived() {} shifted() {} tick() {}
  /** Führt die Figur. Solange das true ist, hat niemand sonst das Steuer */
  drive(dt) {
    if (!this.active || !this.W) return this.active; const { app, Z } = this, p = app.player, A = this.X.A; if (this.phase === 'fliegt') { this.t += dt; if (A?.b0 !== undefined && A.ctx?.state === 'running') { const ta = A.ctx.currentTime - A.b0; if (Math.abs(ta - this.t) < 3) this.t += (ta - this.t) * Math.min(1, dt * 1.5); } }
    const t = this.t; if (!this.kurz && this.gen.spiel.leben) this.gen.spiel.phase = (this._ph ??= this.gen.spiel.phase) + 1.5 * glatt(0, Z.landung, t); const tK = this.kurz ? 0.6 : Z.durch - 2.3, k = glatt(tK, tK + (this.kurz ? 3 : 2.9), t), a = this.K[0], dv = Math.max(0, this._weg(t) - 9.4), fo = this._punkt(dv), e2 = glatt(Z.landung - 3.4, Z.landung - 0.5, t), sw = (1 - e2) * 1.7 * Math.sin((t - tK) * 1.5), x = misch(a.x, misch(fo[0], this.T.x, e2) + this.n[0] * sw, k), z = misch(a.z, misch(fo[2], this.T.z, e2) + this.n[1] * sw, k), y = misch(a.y, misch(fo[1] + 0.25 + 0.6 * Math.sin((t - tK) * 1.1), this.T.y, e2), k) + (1 - k) * 0.35 * Math.sin(t * 1.3); const i = Math.max(dt, 1e-3), vx = (x - p.pos.x) / i, vy = (y - p.pos.y) / i, vz = (z - p.pos.z) / i; p.pos.x = x; p.pos.z = z; const g = this.app.world.ground(x, z); p.pos.y = Math.max(y, g); p.ground = g; p.agl = Math.max(0, p.pos.y - g); p.vel.x = klemm(vx, -30, 30); p.vel.y = klemm(vy, -20, 20); p.vel.z = klemm(vz, -30, 30); p.speed = Math.hypot(p.vel.x, p.vel.z); if (p.speed > 0.6) { const h = Math.atan2(p.vel.x, -p.vel.z); p.heading += wink(h - p.heading) * Math.min(1, dt * 4); } else p.heading += wink((k > 0.9 ? this.be : Math.atan2(this.u[0], -this.u[1])) - p.heading) * Math.min(1, dt * 2.4); const mo = t > Z.landung - 0.55 ? 'walk' : 'glide'; if (p.mode !== mo) p._setMode(mo);
    if (this.phase === 'fliegt' && this.tor && !this._torFertig) { this.tor.f = this._bau(t); if (this.tor.f >= 1) { this._torFertig = true; this.tor.hand = 0; this.tor.fl = 0; this.gen.spiel.K.akkord(146.8, [0, 7, 12, 16, 19, 24], 0.08, 6); this.gen.spiel.sichere(true); } }
    if (this.phase === 'fliegt') { if (!this.kurz && !this._s4 && t > 7) { this._s4 = true; this._sagt(4, 'auWaechst'); } if (!this._welle && t > Z.landung - 0.6) { this._welle = true; this.place.orte.licht?.(this.T.x, this.T.z, 130, [1.2, 0.85, 0.42], 0.5, 30); } if (t > Z.landung + (this.kurz ? 0.6 : 1.1)) this._gelandet(); } return this.active;
  }
  shoot(dt) {
    if (!this.W) { this.app.rig.update(dt, this.app.player); return; } const { app, Z } = this, cam = app.engine.camera, rig = app.rig, P = this._pose(this.phase === 'fliegt' ? this.t : 0), r = Math.min(1, dt * 2.6), dy = wink(P.soll - P.yaw); P.yaw += dy * r; P.pitch += (P.neig - P.pitch) * r; P.roll += (klemm(-dy * 0.42, -0.16, 0.16) - P.roll) * Math.min(1, dt * 1.6); const w = glatt(Z.landung - 2.6, Z.landung + 0.9, this.t); if (this.phase !== 'fliegt' || w <= 0) { rig.film(dt, { x: P.x, y: P.y, z: P.z, yaw: P.yaw, pitch: P.pitch, roll: P.roll, fov: 9 * glatt(0, 60, P.d - this.dG) }, 1, 40); return; }
    // Die Kamera der App übernimmt, ohne dass man es merkt
    rig.bearing = this.be; rig.pitch = 0.2; rig.zoom = 6.4; rig.roll = 0; rig.update(dt, app.player); const a = (this._a ||= cam.position.clone()), q = (this._q ||= cam.quaternion.clone()); a.copy(cam.position); q.copy(cam.quaternion); rig.film(dt, { x: P.x, y: P.y, z: P.z, yaw: P.yaw, pitch: P.pitch, roll: P.roll * (1 - w), fov: 0 }, 1, 12); cam.position.lerp(a, w); cam.quaternion.slerp(q, w); cam.updateMatrixWorld();
  }

  _knopf() { const b = (this.knopf = document.createElement('button')); b.type = 'button'; b.textContent = t('auWeiter'); b.style.cssText = 'position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 22px);transform:translateX(-50%);z-index:60;padding:12px 20px;border:0;border-radius:999px;background:none;color:rgba(255,255,255,.62);font:500 14px/1 var(--body,system-ui);text-shadow:0 1px 8px rgba(0,0,0,.55)'; b.addEventListener('click', () => { this.t = Math.max(this.t, this.Z.landung - 1.2); if (this.tor) this.tor.f = 1; if (this.X.A) this.X.A.b0 = undefined; b.remove(); }); document.body.append(b); }
  _sagt(nr, key) { const S = this.gen.spiel, d = this.X.sprich?.(nr) || 0; const e = (this.satz ||= (() => { const p = document.createElement('p'); p.className = 'au-satz'; p.style.cssText = 'position:fixed;left:9vw;right:9vw;bottom:23%;margin:0;z-index:59;text-align:center;font:400 clamp(21px,5.6vw,34px)/1.32 var(--display,serif);color:#fff;text-shadow:0 2px 26px rgba(6,14,26,.75),0 0 8px rgba(6,14,26,.5);opacity:0;transition:opacity 1.1s ease;pointer-events:none;text-wrap:balance'; document.body.append(p); return p; })()); e.textContent = t(key); requestAnimationFrame(() => { e.style.opacity = '1'; }); clearTimeout(this._zt); this._zt = setTimeout(() => { e.style.opacity = '0'; }, Math.max(3200, d * 1000 + 900)); if (!d && S.stimme?.an && this.app.sound.ctx?.state === 'running') { try { S.stimme.sprich(t(key), S.stimme.profil({ a: 11, g: 1, s: 0 }, getLanguage(), { k: 0 }), { wo: () => null, hall: 0.3, wer: 'auftakt', v: 1 }); } catch { /* dann nur geschrieben */ } } return d; }

  /** Gelandet: Ab hier gehört die Welt dem, der sie geöffnet hat */
  _gelandet() {
    const { app, gen, X } = this, S = gen.spiel, p = app.player; this.phase = 'da'; this.active = false; app.guide = this.guideAlt; app.rig.endFilm(); this.knopf?.remove(); p._setMode('walk'); p.vel.x = p.vel.y = p.vel.z = 0; p.speed = 0; app.rig.snap(p); app.rig.bearing = this.be; app.rig.pitch = 0.2; app.rig.zoom = 6.4; app.input.setMode('world'); X.frei(); X.klangAus?.(this.kurz ? 3 : 14); gen.sound?.musikLaut?.(1); if (this.tor && this.tor.f < 1) { this.tor.f = 1; this.tor.hand = 0; this.tor.fl = 0; } S.sichere(true); app.avatars.krake?.gefuehl?.('ruhig', 1); if (this.kurz) { this.fertig(); return; }
    setTimeout(() => this._sagt(5, 'auDa'), 700); const b = this.be; this.licht = { t: 0, x: this.T.x + Math.sin(b) * 20, y: this.T.y + 8, z: this.T.z - Math.cos(b) * 20 }; S.auftakt = this;
  }
  fertig() { const h = this.app.ui.hud; setTimeout(() => { this.app.player.offen = false; }, this.kurz ? 6000 : 40000); this.gen.spiel.auftakt = null; h.queueHint?.(matchMedia('(pointer: coarse)').matches ? 'hintMove' : 'hintMoveDesktop', 2500); setTimeout(() => { this.satz?.remove(); }, 9000); }

  /** Läuft nach der Landung im Bild des Spiels mit (spiel.js): das Licht, das einem entgegenkommt */
  frame(dt, L, nah) {
    const G = this.licht, P = this.app.player.pos, b = this.app.rig.bearing; if (!G) return; G.t += dt; if (G.weg === undefined) { const k = glatt(1.2, 5.4, G.t), zx = P.x + Math.sin(b) * 2.7, zz = P.z - Math.cos(b) * 2.7, zy = P.y + 1.75 + 0.12 * Math.sin(G.t * 1.7), r = Math.min(1, dt * (0.35 + 2.2 * k)); G.x += (zx - G.x) * r; G.y += (zy - G.y) * r; G.z += (zz - G.z) * r; const at = 1 + 0.16 * Math.sin(G.t * 2.4); L.punkt(G.x, G.y, G.z, 0.5 * at, [1, 0.93, 0.78], 1); L.punkt(G.x, G.y, G.z, 1.9 * at, [1, 0.72, 0.36], 0.6); L.punkt(G.x, G.y, G.z, 5.2 * at, [1, 0.6, 0.28], 0.13); for (let i = 0; i < 14; i++) { const a = G.t * (0.9 + 0.05 * i) + i * 0.449, q = 0.42 + 0.22 * Math.sin(i * 2.1 + G.t), h = 0.34 * Math.sin(G.t * 1.3 + i * 1.7); L.punkt(G.x + Math.cos(a) * q, G.y + h, G.z + Math.sin(a) * q, 0.12, [1, 0.8, 0.5], 0.9); } if (k > 0.75) nah.push({ x: G.x, y: G.y, z: G.z, r: 5, was: 'auLicht', tu: () => this._nimm() }); if (G.t > 24) this._nimm(); return; }
    G.weg += dt; const u = G.weg; for (let i = 0; i < 90; i++) { const a = i * 2.39996, v = 1.6 + (i % 7) * 0.62, r = v * (1 - Math.exp(-u * 1.6)) * 1.5, h = 1.4 + (i % 11) * 0.24 * u * 1.5 - 0.28 * u * u + 0.3 * Math.sin(u * 2 + i); L.punkt(G.x + Math.cos(a) * r, P.y + h, G.z + Math.sin(a) * r, 0.2 + 0.16 * ((i * 7) % 5) / 5, i % 3 ? [1, 0.74, 0.4] : [0.65, 0.9, 1], Math.max(0, 1 - u / 4.4)); } L.punkt(G.x, P.y + 1.7, G.z, 3 + 13 * u, [1, 0.78, 0.45], Math.max(0, 0.9 - u * 1.1)); if (u > 4.6) this.licht = null;
  }
  _nimm() { const G = this.licht, S = this.gen.spiel; if (!G || G.weg !== undefined) return; G.weg = 0; S.K.akkord(196, [0, 4, 7, 11, 12, 16, 19, 23, 24], 0.1, 6); this.app.haptic?.(20); this.app.avatars.krake?.gefuehl?.('froh', 4); this.place.orte.licht?.(G.x, G.z, 60, [1.1, 0.8, 0.45], 0.28, 30); S._blume?.(); if (!S.s.frei.spur) { S.s.funken++; S.s.frei.spur = Date.now(); S.titelText(t('auFunke'), t('auFunkeSub')); S.sichere(true); } setTimeout(() => { if (!S.an || S.redet) { this.fertig(); return; } this._sagt(6, 'auBau'); setTimeout(() => { if (S.an && !S.redet && !this.gen.unten) S.bauh.oeffne(t('auBau')); this.fertig(); }, 2600); }, 5200); }
}

/** Beim Start der App: Läuft der Auftakt, fliegt er von selbst weiter in diese Welt */
export function auftakt(app, gen) { const X = globalThis.__auftakt; try { localStorage.setItem('terra.auftakt.lang', getLanguage()); } catch { /* egal */ } if (!X?.aktiv) { if (app.guard?.eigen) zurueck(app, gen).catch((e) => console.info('[genesis] Wiedereinstieg', String(e?.message || e))); return null; } const A = (gen.auftritt = new Auftakt(app, gen, X)); A.lauf().catch((e) => { console.info('[genesis] Auftakt', String(e?.stack || e)); if (app.guide === A) app.guide = A.guideAlt; A.active = false; A.knopf?.remove(); X.schluss(700); X.frei(); X.klangAus?.(2); if (app.state === 'world') { app.input.setMode('world'); app.rig.endFilm?.(); app.rig.snap(app.player); gen.sound?.musikLaut?.(1); } }); return A; }
