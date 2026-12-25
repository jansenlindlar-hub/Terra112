// Das Innere: Man geht zu Fuß durch das Denken von GENESIS.
//
// Es ist ein eigener Ort wie die Welt oben und die Unterwelt (dieselbe Schnittstelle wie place.js), nur ohne Land: eine weite,
// stille Tiefe, in der alles, was leuchtet, etwas bedeutet. Vier Räume gehen ineinander über: das Gehirn (hirn.js), die Halle
// der Familie (familie.js), das Archiv der Programme (archiv.js) und der Mikrokosmos (mikro.js). Gezeigt werden nur echte
// Werte; verändert wird nichts davon.
//
// Innen baut den Ort, Schwelle führt hinein und wieder hinaus. Solange man drin ist, führt sie das Bild des Spiels: Der Ablauf
// der Welt oben ruht, Funken, Fähigkeiten und Karten bleiben dieselben (spiel.js).

import * as THREE from '../../../../vendor/three.min.js';
import './worte.js';
import { t, getLanguage } from '../../../ui/i18n.js';
import { bus } from '../../../core/events.js';
import { OwnPlace } from '../place.js';
import { Hirnhain, LICHTUNG } from './hirn.js';
import { Halle } from './familie.js';
import { Archiv } from './archiv.js';
import { Mikrokosmos } from './mikro.js';
import { Fasern, Schrift, U, ferne, schwebstoff, wasser } from './licht.js';

const NIE = -Infinity, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), warte = (ms) => new Promise((r) => setTimeout(r, ms)), glatt = (a, b, x) => { const q = klemm((x - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); }, HAUT = [0.35, 0.8, 1];
/** Wo die Räume liegen. Von der Lichtung aus führen Lichtfäden zu jedem */
export const RAUM = { hirn: { x: 0, z: -52, r: 74 }, familie: { x: -60, z: -150, r: 34 }, archiv: { x: 0, z: -178, r: 40 }, mikro: { x: 60, z: -150, r: 30 } };
/** So hoch kann man schwimmen */
const DECKE = 15;

export class Innen {
  /** @param {object} o { app, spiel, gen, schwelle } */
  constructor({ app, spiel, gen, schwelle }) {
    this.app = app; this.spiel = spiel; this.gen = gen; this.schwelle = schwelle; this.engine = app.engine; this.snap = gen.snap; this.stufe = app.engine.level; this.t = 0; this.baut = []; this.ringe = 0; this.start0 = { x: 0, z: 3 };
    this.himmel = this.sky = { sunAz: 0, sunAlt: -40, haze: 0, tint: [1, 1, 1], clouds: 0, decke: 0, nebel: 0, fahl: 0, tief: 1, dunkel: [0.0035, 0.011, 0.019], dichte: 0.012, sat: 1, hell: 1, bluete: 0.05, rand: 0.2, drall: 0, welle: 0, auge: 1.06 }; this.h = () => 0;
    const frei = (p, r = 0.4) => this._frei(p, r); this.collision = { ground: this.h, hasDetail: () => true, isWater: () => false, deckAt: () => NIE, roofAt: () => NIE, insideBuilding: (a, b, y) => this.archiv.wand(a, b, y), pushOut: frei, resolve: frei, addTile() {}, removeTile() {}, clear() {}, setSolids() {} };
    this.tiles = { near: new Map(), far: new Map(), lamps: { count: 0 }, roadsVersion: -9, failed: 0, own: true, props: { update() {}, spotsNear: () => [], posters: [] }, get progress() { return 1; }, counts: { near: 0, far: 0, pending: 0, withStructures: 0 }, reset() {}, update() {}, lightAt: (a, b, q = {}) => Object.assign(q, { lamp: 0, sky: 0, white: 0 }), oceanDistance: () => Infinity, treeTop: () => NIE, surfaceAt: () => 'rock', _grassAt: () => 0 };
    this.labels = { placeAt: () => ({ town: t('inWelt'), local: this.raumName() }), streetAt: () => null, addNear() {}, removeNear() {}, addFar() {}, removeFar() {}, clear() {}, nearby: () => [] }; this.terrain = { pending: 0, built: 99 }; this.flora = { nearby: () => [], gaeste: null, each() {} }; this.orte = { alle: [], wo: () => null, fertig: true }; this.glocke = spiel.K;
    this.alles = new THREE.Group(); this.schrift = new Schrift({ max: 5200 }); this.wasser = wasser(); this.fern = ferne(); this.schnee = schwebstoff(this.stufe === 'low' ? 260 : 620); this.wege = new Fasern({ max: 60, teile: 26, spiegel: false }); this.alles.add(this.fern, this.wasser, this.wege.netz, this.schnee, this.schrift.netz); this._wege();
    const evo = gen.evo; this.hirn = new Hirnhain({ innen: this, welt: evo.world, gelernt: evo.hirn }); this.familie = new Halle({ innen: this, welt: evo.world, ort: RAUM.familie }); this.archiv = new Archiv({ innen: this, evo, ort: RAUM.archiv }); this.mikro = new Mikrokosmos({ innen: this, ort: RAUM.mikro }); this.raeume = { hirn: this.hirn, familie: this.familie, archiv: this.archiv, mikro: this.mikro }; for (const r of Object.values(this.raeume)) this.alles.add(r.netz); this.baut = [this.hirn.aufbau()]; this.spaeter = [this.familie.aufbau(), this.mikro.aufbau(), this.archiv.aufbau()];
  }
  /** Lichtfäden auf dem Wasser, von der Lichtung zu jedem Raum */
  _wege() { const W = this.wege, von = [LICHTUNG.x, LICHTUNG.z]; for (const [n, f] of [['familie', 1], ['archiv', 2], ['mikro', -1]]) { const z = RAUM[n], dx = z.x - von[0], dz = z.z - von[1], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, ende = l - (n === 'archiv' ? 2 : 15); for (let i = 0; i < 7; i++) { const s = (i - 3) * 0.42, a = 10.5 + (i % 3) * 1.4; W.dazu(von[0] + ux * a - uz * s * 1.8, 0.05, von[1] + uz * a + ux * s * 1.8, von[0] + ux * ende - uz * s, 0.05, von[1] + uz * ende + ux * s, { dick: 0.011, bogen: 0, seite: -uz * Math.sin(i * 1.9) * 1.6, tief: ux * Math.sin(i * 1.9) * 1.6, vz: f, ruhe: 0.1, art: 2, saat: i * 0.13 }); } } for (let i = 0; i < 7; i++) W.dazu((i - 3) * 0.5, 0.05, 1, (i - 3) * 0.62, 0.05, LICHTUNG.z + 9, { dick: 0.01, seite: Math.sin(i * 2.3) * 1.3, tief: 0, vz: 2, ruhe: 0.07, art: 2, saat: i * 0.17 }); W.fertig(); }

  /** Was einem im Weg steht. Außerhalb der Räume wird das Wasser zäh: Man treibt sanft zurück */
  _frei(p, r) { let an = false; for (const [x, z, R] of [...this.familie.steht, ...this.mikro.steht]) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), s = R + r; if (d < s && d > 1e-4) { p.x = x + (dx / d) * s; p.z = z + (dz / d) * s; an = true; } } if (this.archiv.schieb(p, r)) return true; const inA = this.archiv.drin(p.x, p.z); if (!inA) { const mx = p.x, mz = p.z + 84, d = Math.hypot(mx * 0.95, mz); if (d > 104) { const k = 104 / d; p.x = mx * k; p.z = mz * k - 84; an = true; } } return an; }

  get start() { return this.start0; }
  viewFrom() { return 0; }
  get ready() { return this.hirn.fertig; }
  raum() { return ['hoehle', 0.6]; }
  name() { return t('inWelt'); }
  raumName() { return t(`in${{ hirn: 'Hirn', familie: 'Familie', archiv: 'Archiv', mikro: 'Mikro' }[this.wo || 'hirn']}`); }
  setWorld() {}
  apply(snap) { this.snap = snap; }
  sage(text, ms) { if (ms) this.spiel.blaseText(text, ms); else this.spiel.erzaehle(text, 'leise'); }
  /** Eine Entdeckung: ein Funke, aber jede nur einmal */
  belohne(id, titel, text) { const s = this.spiel.s, k = `in_${id}`.slice(0, 24); if (s.gesehen[k]) return false; s.gesehen[k] = Date.now(); this.spiel._belohne('innen', `+1 ${t('spFunke')}`, titel, text); setTimeout(() => this.spiel.funke(1), 400); return true; }

  enter() {
    const { app } = this, S = this.engine.scene; S.add(this.alles); this.licht = [new THREE.HemisphereLight(0x8fc4e8, 0x0a1a2c, 1.15), new THREE.PointLight(0xbfe6ff, 0, 16, 1.6), new THREE.PointLight(0xffb676, 0, 18, 1.6)]; S.add(...this.licht); app.player.erd = false; document.body.dataset.innen = '1'; stil(); this._zoom = app.rig.zoom; app.rig.zoom = Math.min(app.rig.zoom, 6.2); app.avatars.krake?.gross?.(0.5); this._ab = bus.on('player:step', (v) => this.schritt(v)); this._sprung = app.player.sprung; app.player.sprung = 0.92; this.summ = this.glocke?.summ?.(49); this.summ?.(0.5);
  }
  leave() { const { app } = this, S = this.engine.scene; S.remove(this.alles, ...this.licht); this._ab?.(); this.summ?.(null); for (const r of Object.values(this.raeume)) r.dispose(); this.schrift.dispose(); this.wege.dispose(); for (const m of [this.wasser, this.fern, this.schnee]) { m.geometry.dispose(); m.material.dispose(); } delete document.body.dataset.innen; app.rig.zoom = this._zoom; app.avatars.krake?.gross?.(app.avatars.look?.gross || 1); app.player.sprung = this._sprung; app.player.offen = false; this.aus = true; this.schwelle.verlassen(this); }
  /** Von einem Fleck des Inneren zum anderen, hinter dem Schleier */
  async springe(x, z, b = 0) { if (this._springt) return; this._springt = true; await this.schwelle._schleier(true, 500); if (!this.aus) this.schwelle._stell(x, z, this, b); await this.schwelle._schleier(false, 800); this._springt = false; }
  /** Das Wasser antwortet auf Schritte */
  schritt(v = 1) { const P = this.app.player.pos; if (P.y > 0.6) return; U.uRinge.value[this.ringe++ % 6].set(P.x + (Math.random() - 0.5) * 0.4, P.z + (Math.random() - 0.5) * 0.4, U.uT.value, 0.5 + 0.12 * Math.min(4, v)); if (this.ringe % 3 === 0) this.glocke?.ton(330 * 2 ** ([0, 2, 5, 7, 9][Math.floor(Math.random() * 5)] / 12), 0.012, 1.2, 0.2); }

  /** Aufbau nebenher, wenige Millisekunden je Bild */
  update(dt, cam, wind, hurry = false) { const ende = performance.now() + (hurry ? 14 : 3); if (!this.baut.length && this.hirn.fertig && this.spaeter.length) this.baut = this.spaeter.splice(0); while (this.baut.length && performance.now() < ende) { if (this.baut[0].next().done) this.baut.shift(); } if (this.hirn.fertig && !this._schild) { this._schild = true; this.hirn._schilder(true); this._schilder(); } }
  _schilder() { const S = this.schrift; for (const [n, k] of [['familie', 'inFamilie'], ['archiv', 'inArchiv'], ['mikro', 'inMikro']]) { const z = RAUM[n], dx = z.x - LICHTUNG.x, dz = z.z - LICHTUNG.z, l = Math.hypot(dx, dz); S.setz(`w_${n}`, t(k), { x: LICHTUNG.x + (dx / l) * 14.5, y: 2.9, z: LICHTUNG.z + (dz / l) * 14.5, gross: 0.36, farbe: { familie: [1, 0.72, 0.42], archiv: [0.6, 0.95, 0.9], mikro: [0.55, 0.72, 1] }[n], a: 0.85 }); } }

  /** Ein Bild. L: Leuchten, nah: Berührbares */
  frame(dt, L, nah) {
    const { app } = this, P = app.player.pos, cam = app.engine.camera, K = app.avatars.krake, T = (this.t += dt); app.player.offen = true;             // hier drinnen tarnt sich niemand: Der Grund ist schwarzes Wasser, und man soll sich leuchten sehen
    if (!this.mikro.fuehrt) { P.y = Math.min(P.y, DECKE); if (app.player.mode === 'glide') { const v = -Math.sin(app.rig.pitch - 0.12) * app.player.speed * 0.85; P.y = klemm(P.y + v * dt, 0.35, DECKE); } }
    U.uT.value = T % 7200; U.uPx.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / Math.max(1, app.engine.renderHeight || 800); const F = K?.lichtfarbe || HAUT, m = Math.max(...F, 0.01); U.uP.value.set(P.x, P.y, P.z, glatt(4, 0, P.y)); U.uHaut.value.setRGB(F[0] / m, F[1] / m, F[2] / m); this.wasser.position.set(cam.position.x, 0, cam.position.z);
    const [, l1, l2] = this.licht, b = app.rig.bearing; l1.position.set(P.x - Math.sin(b) * 2.2 + Math.cos(b) * 1.8, P.y + 3.2, P.z + Math.cos(b) * 2.2 + Math.sin(b) * 1.8); l1.intensity = 9; l2.position.set(P.x + Math.sin(b) * 2.6 - Math.cos(b) * 1.4, P.y + 1.1, P.z - Math.cos(b) * 2.6 - Math.sin(b) * 1.4); l2.intensity = 3.2; K?.licht?.(1);
    let wo = null, bd = 1e9; for (const [n, r] of Object.entries(RAUM)) { const d = Math.hypot(P.x - r.x, P.z - r.z) - r.r * 0.6; if (d < bd) { bd = d; wo = n; } } if (this.archiv.drin(P.x, P.z)) wo = 'archiv'; else if (P.z > LICHTUNG.z - 11 && Math.abs(P.x) < 24) wo = 'hirn'; if (wo !== this.wo && bd < 6) { this.wo = wo; if (!(this._war ||= new Set()).has(wo)) { this._war.add(wo); if (wo !== 'hirn') this.spiel.titelText(this.raumName(), { familie: '', archiv: t('inEndlos'), mikro: t('inTisch') }[wo]); } }
    const sicht = (r) => glatt(95, 78, Math.hypot(P.x - r.x, P.z - r.z) - r.r); const tief = this.archiv.tiefe(P); this.hirn.update(dt, P, tief > 26 ? 0 : sicht(RAUM.hirn)); this.familie.update(dt, P, tief > 26 ? 0 : sicht(RAUM.familie), L); this.archiv.update(dt, P, sicht({ x: 0, z: Math.min(-178, P.z), r: 30 }), L); this.mikro.update(dt, P, tief > 26 ? 0 : sicht(RAUM.mikro), L);
    if (!this.mikro.fuehrt) { this._tor(L, nah, P, T); for (const r of Object.values(this.raeume)) if (r.netz.visible) r.nah(nah, P, L); this._koennen(dt, P, L); } this.schrift.frame();
  }
  /** Das Tor, durch das man hereinkam */
  _tor(L, nah, P, T) { const z = 9.5, d = Math.hypot(P.x, P.z - z); if (d > 46) return; for (let i = 0; i < 34; i++) { const a = (i / 34) * 6.2832 + T * 0.22; L.punkt(Math.cos(a) * 2, 2.5 + Math.sin(a) * 2.3, z, 0.5, [0.55, 0.85, 1], 0.8); } L.punkt(0, 2.5, z, 4.6, [1, 0.85, 0.6], 0.3 + 0.08 * Math.sin(T)); if (d < 4.2) nah.push({ x: 0, y: 1.6, z, r: 3.6, was: 'inRaus', tu: () => this.schwelle.hinaus() }); }
  /** Was man oben gelernt hat, gilt auch hier: die Lichtspur, der Begleiter */
  _koennen(dt, P, L) {
    const S = this.spiel, F = (x) => [0.45 + 0.5 * x, 0.8, 1]; if (S.kann('spur')) { this._sp = (this._sp || 0) + dt; const Q = (this.pfad ||= []); if (this._sp > 0.1 && this.app.player.speed > 0.7) { this._sp = 0; Q.push([P.x + (Math.random() - 0.5) * 0.4, P.y + 0.15 + Math.random() * 0.7, P.z + (Math.random() - 0.5) * 0.4, 1, Math.random()]); if (Q.length > 60) Q.shift(); } for (const q of Q) { q[3] -= dt * 0.22; if (q[3] > 0) L.punkt(q[0], q[1] + (1 - q[3]) * 0.6, q[2], 0.28 * q[3] + 0.08, F(q[4]), 0.6 * q[3]); } }
    if (S.kann('freund')) { const f = (this.fr ||= { x: P.x, y: P.y + 2, z: P.z }), ziel = this._wohin(P), l = Math.hypot(ziel.x - P.x, ziel.z - P.z) || 1, q = 1 - Math.exp(-dt * 2.4), zx = P.x + ((ziel.x - P.x) / l) * 1.5 + 1.2 * Math.cos(this.t * 0.7), zz = P.z + ((ziel.z - P.z) / l) * 1.5 + 1.2 * Math.sin(this.t * 0.7); f.x += (zx - f.x) * q; f.y += (P.y + 1.9 + 0.3 * Math.sin(this.t * 1.3) - f.y) * q; f.z += (zz - f.z) * q; L.kristall(f.x, f.y, f.z, 0.26, this.t * 1.2, [1, 0.8, 0.5], 1.4); L.punkt(f.x, f.y, f.z, 1, [1, 0.75, 0.45], 0.7); }
  }
  /** Der Begleiter zieht dorthin, wo man noch nicht war */
  _wohin(P) { const W = this._war || new Set(), L = ['familie', 'archiv', 'mikro'].filter((n) => !W.has(n)).map((n) => RAUM[n]); return P.z > LICHTUNG.z + 14 ? LICHTUNG : L.sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0] || LICHTUNG; }
}

let blatt = null;
function stil() { if (blatt) return; blatt = document.createElement('style'); blatt.textContent = 'body[data-innen] #hud .rail, body[data-innen] #btn-lantern, body[data-innen] #btn-photo, body[data-innen] .bh-knopf { display: none; } body[data-innen] #hud .place { opacity: 0.45; } .in-schleier { position: fixed; inset: 0; z-index: 13; background: radial-gradient(circle at 50% 45%, #0a2a3c, #020a12 70%); opacity: 0; pointer-events: none; transition: opacity 0.9s linear; } .in-schleier.is-on { opacity: 1; } .in-leiste { position: absolute; left: 0; right: 0; bottom: calc(var(--safe-b) + 92px); display: flex; flex-wrap: wrap; justify-content: center; gap: 9px; padding: 0 14px; opacity: 0; transition: opacity 0.4s; pointer-events: none; } .in-leiste.is-on { opacity: 1; } .in-leiste.is-on button { pointer-events: auto; } .in-leiste button { padding: 13px 20px; border-radius: 999px; border: 1px solid rgba(255, 255, 255, 0.28); background: var(--glass); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); color: var(--foam); font: 600 15px/1 var(--body); } .in-leiste button:first-child { border-color: rgba(255, 176, 97, 0.6); } .in-leiste button[hidden] { display: none; } @media (orientation: landscape) and (max-height: 520px) { .in-leiste { bottom: calc(var(--safe-b) + 22px); } }'; document.head.append(blatt); }

// ───────────────────────────────────────────────────────────────────── Hinein und hinaus ──

export class Schwelle {
  /** @param {object} o { spiel }: das Spiel (features/genesis/spiel.js) */
  constructor({ spiel }) { this.s = spiel; this.innen = null; stil(); this.schleier = document.createElement('div'); this.schleier.className = 'in-schleier'; document.body.append(this.schleier); }
  async _schleier(an, ms = 900) { this.schleier.style.transitionDuration = `${ms}ms`; this.schleier.classList.toggle('is-on', an); await warte(ms + 40); }
  async _bereit(ok, max = 12000) { const t0 = performance.now(); while (performance.now() - t0 < max && !ok()) await warte(100); }
  _stell(x, z, own, b = 0, y = null) { const { app } = this.s; app.player.spawn(x, z, y ?? own.collision.ground(x, z), b, 'walk'); app.rig.firstPerson = false; app.rig.snap(app.player); app.rig.bearing = b; app.rig.pitch = 0.02; }

  /** Durch das Tor hinein. o: der Ort, an dem das Tor steht (sonst der erste) */
  async hinein(o = null) {
    if (this.geht || this.innen) return; this.geht = true; const sp = this.s, { app, gen } = sp; const P = app.player.pos; o ||= sp.O?.alle?.[0] || gen.snap.orte[0]; const da = o && Math.hypot(P.x - o.x, P.z - o.z) < 500; this.von = da || !o ? { x: P.x, z: P.z, b: app.rig.bearing + Math.PI, o } : { x: o.x, z: o.z + o.R * 1.15, b: 0, o }; sp._redeZu(); sp.stimme.still(); sp.K?.akkord(98, [0, 7, 12, 19, 24], 0.09, 6); await this._schleier(true, 900);
    try { sp.raus(); const I = new Innen({ app, spiel: sp, gen, schwelle: this }); this.innen = gen.unten = I; sp.frame = (dt) => this.frame(dt); app.world.enterOwn(I); gen.sound?.leise?.(true); this._stell(I.start.x, I.start.z, I, 0); await this._bereit(() => I.ready); sp.L.leer(); } catch (e) { console.error('[genesis] Inneres', e); this.geht = false; await this.hinaus(); return; }
    await this._schleier(false, 1700); this.geht = false; sp.titelText(t('inWelt'), t('inSub')); if (!sp.s.gesehen.in_da) { sp.s.gesehen.in_da = Date.now(); setTimeout(() => { if (this.innen) sp.erzaehle(t('inTipp'), 'leise'); }, 6200); setTimeout(() => { if (this.innen) sp.erzaehle(t('inTipp2'), 'leise'); }, 21000); }
  }
  /** Wieder hinaus. wo: { x, z, b } ein anderer Fleck der Welt (Mikrokosmos), sonst vor das Tor. sanft: Der Schleier liegt schon */
  async hinaus(wo = null, { schon = false } = {}) {
    if (this.geht) return; this.geht = true; const sp = this.s, { app, gen } = sp, w = wo || this.von || { x: 0, z: 0, b: 0 }; sp._redeZu(); sp.stimme.still(); if (!schon) await this._schleier(true, 900); delete sp.frame; const p = (gen.place = new OwnPlace({ engine: app.engine, snap: gen.snap })); p.eilig = true; p._start = { x: w.x, z: w.z }; this.innen = gen.unten = null; app.world.enterOwn(p); this._stell(w.x, w.z, p, w.b ?? 0); app.rig.pitch = 0.12; sp.wechsel(p); const o = this.von?.o; await this._bereit(() => p.terrain.pending < 10 && p.flora.todo.length < 2 && (!o || o.da || Math.hypot(o.x - w.x, o.z - w.z) > 500), 14000); this._stell(w.x, w.z, p, w.b ?? 0); app.rig.pitch = 0.12; p.eilig = false; gen.sound?.leise?.(false); await this._schleier(false, 1500); this.geht = false; sp.sichere(true);
  }
  /** Jedes Bild im Inneren; steht für die Dauer des Besuchs an der Stelle von spiel.frame() */
  frame(dt) { const sp = this.s, L = sp.L, I = this.innen; if (!I || I.aus || !L) return; const nah = []; sp.t += dt; L.leer(); I.frame(dt, L, nah); sp.greifen(nah); if (sp.leben) { sp._uhr = (sp._uhr || 0) + dt; if (sp._uhr > 1) { sp.leben.weiter(sp._uhr / 45); sp._uhr = 0; sp.sichere(); } } L.zeig(sp.app.engine.camera); }
  /** Der Ort wurde verlassen, auf welchem Weg auch immer (auch zurück zur Erde) */
  verlassen(I) { if (this.innen !== I && this.innen) return; delete this.s.frame; if (this.s.gen.unten === I) this.s.gen.unten = null; if (this.innen === I) this.innen = null; }
}
void getLanguage;
