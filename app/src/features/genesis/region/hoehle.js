// Die Höhle unter der Küste: ein ruhiger Ort im Kalk, ohne Verfolger. Dieselbe Bauart wie die Unterwelt (unten/), aber mit einem Netz, das aus dem
// Regionsplan folgt (hoehlenplan.js), hellem Gestein in Lagen und einer feuchten Spur, die zur Quelle führt.
//
// Licht ist knapp und absichtlich verteilt: eine Laterne am Tor, eine in der Schichtenhalle, Tageslicht durch das Karstfenster über der Quelle und durch
// den Brunnenschacht. Dazwischen trägt man sein eigenes. Was hier verändert wird, steht in der Lage der Region (lage.js) und bleibt.

import * as THREE from '../../../../vendor/three.min.js';
import { getLanguage, t } from '../../../ui/i18n.js';
import { bus } from '../../../core/events.js';
import { Bau } from '../unten/bau.js';
import { Unterwelt } from '../unten/index.js';
import { Karstnetz } from '../unten/karst.js';
import { Untenton } from '../unten/ton.js';
import { KALK, vorrat, vorratDa, vorratWeg } from '../unten/vorrat.js';
import { flaechenstapelDa } from '../bauhuette/flaechenstapel.js';
import { rinnenAn, spurAn } from './hoehlenplan.js';

/** Richtungen, in die ein Brocken ausweicht, von geradeaus bis quer */
const ROLLT = [0, 0.45, -0.45, 0.9, -0.9, 1.25, -1.25];
const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), warte = (ms) => new Promise((r) => setTimeout(r, ms)), LATERNE = [1.5, 0.82, 0.36], TAG = [0.62, 0.78, 1.0];
/** Punkt auf einem Gang: t 0…1, q Meter nach rechts */
const auf = (g, t2, q = 0) => { const k = t2 * (g.P.length - 1), j = Math.min(g.P.length - 2, Math.floor(k)), f = k - j, a = g.P[j], b = g.P[j + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return { x: a[0] + dx * f - (dz / l) * q, z: a[1] + dz * f + (dx / l) * q, y: a[2] + (b[2] - a[2]) * f, a: Math.atan2(dx, dz) }; };

export class Karsthoehle extends Unterwelt {
  constructor({ app, spiel, snap, region, plan }) { const N = new Karstnetz(plan); if (!plan.rinnen) rinnenAn(N); if (!plan.spur.length) spurAn(N); Karsthoehle._naechstes = N; super({ app, spiel, snap: { ...snap, orte: [] }, x: N.KL[0].x, z: N.KL[0].z, ebene: 0 }); this.region = region; this.plan = plan; this.ruhig = true; this.weltNr = 9; this.himmel.dunkel = [0.0024, 0.0022, 0.002]; this.himmel.dichte = 0.014; this._stellen(); }
  _haeuser() { return []; }
  neueHalle() {}
  _netz() { this.spiel.bauh?.ebene(); this.engine._tafel = ''; this.engine._kind = ['', '']; this.bau?.dispose(); this.netz = Karsthoehle._naechstes || this.netz; Karsthoehle._naechstes = null; this.bau = new Bau({ engine: this.engine, netz: this.netz, vorrat: vorratDa(), figuren: [], koepfe: [] }); this.bau.U.uEbene.value = -1; this.jaeger = []; }
  name() { const q = this.region.pName('hoehle'); return q ? q[getLanguage() === 'de' ? 'de' : 'en'] : t('rgHoehle'); }

  /** Feste Stellen: Schütz im alten Kanal, Brocken davor, Lampen, Ausgänge */
  _stellen() {
    const N = this.netz, P = (id) => N.punkt(id), E = P('einsturz'), K = N.gang('einsturz', 'knick'), vor = K.a === E, t0 = klemm((E.r + 0.9) / K.lang, 0.05, 0.8), q = auf(K, vor ? t0 : 1 - t0), dreh = vor ? q.a : q.a + Math.PI, s = Math.sin(dreh), c = Math.cos(dreh); this.sch = { x: q.x, y: N.boden(q.x, q.z), z: q.z, d: dreh, s, c };
    this.lager = [[-0.55, 1.75], [0.6, 1.95], [0.05, 3.2]].map(([a, b]) => [this.sch.x - s * b + c * a, this.sch.z - c * b - s * a]); this.tore = { tor: P('tor'), schacht: P('schacht') };
    const L = [], licht = (id, x, y, z, r, f, w) => L.push({ id: `kh${id}`, x, y, z, r, f, w }); { const k = P('tor'); licht('tor', k.x, k.y + 2.6, k.z, 12, TAG, 0.2); } { const k = P('schichten'), g = N.gang('schichten', 'gabel'), p = auf(g, 0.24, -1.4); this.laternen = [p]; licht('hal', p.x, N.boden(p.x, p.z) + 2.1, p.z, 17, LATERNE, 0.4); licht('hal2', k.x, k.y + 4.5, k.z, 13, [0.2, 0.26, 0.34], 0.1); } { const k = P('quellkammer'); licht('fen', k.x, k.y + 7, k.z, 22, TAG.map((v) => v * 1.7), 0.1); } { const k = P('schacht'); licht('sch', k.x, k.y + 5, k.z, 14, TAG, 0.1); } { const k = P('spalt'); licht('spa', k.x, k.y + 2.5, k.z, 12, [0.2, 0.5, 0.52], 0.6); } this.lichter = L;
  }

  enter() {
    const app = this.app, S = this.engine.scene; this.ton = new Untenton(app.sound, { bank: app.genesis?.sound?.bank || null, komponist: null }); this.ton.pegel = () => app.infinity?.kraken?.pegel ?? 1; this.ton.bodenBei = (x, z) => (this.imWasser(x, z) ? 'wasser' : 'erde'); this.lampe = new THREE.PointLight(0xffffff, 0, 16, 1.7); this.l2 = [0, 1].map(() => new THREE.PointLight(0xffb066, 0, 13, 1.8)); S.add(this.lampe, ...this.l2); this.stufe = (v) => { if (v > 3.6) this.ton.tritt(app.player.pos.x, app.player.pos.y, app.player.pos.z, 0.25); }; this._ab = bus.on('player:step', (v) => this.stufe?.(v)); app.player.erd = true; document.body.dataset.unten = '1'; this._bear = app.rig.bearing; this._zoom = app.rig.zoom; app.rig.zoom = Math.min(app.rig.zoom, 5.2); app.avatars.krake?.gross?.(0.45); this._mind = app.rig.mindest; app.rig.mindest = 0.6; this._bauen();
  }
  leave() { const app = this.app; this.bau.dispose(); this.ton.dispose(); this.engine.scene.remove(this.lampe, ...this.l2); this.stufe = null; this._ab?.(); app.player.erd = false; app.rig.zoom = this._zoom; app.avatars.krake?.gross?.(1); app.avatars.krake?.eng?.(0); app.rig.mindest = this._mind; app.avatars.krake?.licht?.(1); delete document.body.dataset.unten; for (const b of [...this.spiel.bauh.s.L]) if (b.w === this.weltNr) this.spiel.bauh.streiche(b); }

  // ─────────────────────────────────────────────────────────────── Was darin steht ──
  _ding(id, d, x, y, z, dreh = 0, R = 3) { return this.spiel.bauh.ding({ d, W: { x, y, z, d: dreh, R, B: 0 }, sofort: true, r: `hoehle/${id}` }); }
  _bauen() {
    const N = this.netz, Z = this.region.lage, V = (r, m = {}) => ({ r, lt: { volk: 'kalk', ...m } }), q = this.sch, P = (id) => N.punkt(id); this.D = { schuetz: this._ding('schuetz', V('schuetz'), q.x, q.y, q.z, q.d + Math.PI), tafel: this._ding('tafel', V('schuetztafel'), q.x, q.y + (Z.schuetz ? 1.9 : 0.02), q.z, q.d + Math.PI, 2) }; this.hub = Z.schuetz ? 1 : 0;
    { const e = P('einsturz'), a = Math.atan2(q.x - e.x, q.z - e.z) + 2.0, x = e.x + Math.sin(a) * 5.2, z = e.z + Math.cos(a) * 5.2; this._ding('geroell', V('geroell', { r: 4.6 }), x, N.boden(x, z) - 0.1, z, a, 6); }
    this.steine = (Z.steine?.length === 3 ? Z.steine : this.lager).map(([x, z], i) => ({ x, z, r: 0.72 + 0.08 * i, b: this._ding(`stein${i}`, V('brocken', { r: 0.72 + 0.08 * i, saat: 3 + i }), x, N.boden(x, z), z, i * 1.7, 1.2) })); { const k = P('schacht'); this._ding('leiter', V('leiter', { tief: 11, volk: 'steg' }), k.x + 1.1, k.y, k.z - 0.4, -1.2, 1.5); }
    // Die Rinne im gemauerten Kanal, vom Schütz bis unter den Brunnen
    const rinne = (a, b, id, ab = 0) => { const g = N.gang(a, b), vor = g.a.id === a, L = []; for (let i = 0; i <= 14; i++) { const t2 = ab + (1 - ab) * (i / 14), p = auf(g, vor ? t2 : 1 - t2); L.push([p.x, p.z, N.boden(p.x, p.z)]); } const x = L[7][0], z = L[7][1], y = Math.min(...L.map((p) => p[2])); this._ding(id, { r: 'kanalrinne', weg: L.map((p) => [p[0] - x, p[1] - z, p[2] - y]), lt: { volk: 'kalk' } }, x, y, z, 0, 18); return L; }, g = N.gang('einsturz', 'knick'); const A = rinne('einsturz', 'knick', 'rinne1', klemm((P('einsturz').r + 1.6) / g.lang, 0.1, 0.8)), B = rinne('knick', 'schacht', 'rinne2'); this.kanalLinie = [...A, ...B.slice(1)]; this._wasser(); this._laterne();
  }
  _laterne() { for (const [i, p] of this.laternen.entries()) this._ding(`laterne${i}`, { r: 'standlaterne' }, p.x, this.netz.boden(p.x, p.z), p.z, 0, 1); if (this.region.folge().stollen === 'beleuchtet') for (const [i, t2] of [0.3, 0.8].entries()) { const g = this.netz.gang('knick', 'schacht'), p = auf(g, t2, -1.2); this._ding(`weg${i}`, { r: 'standlaterne' }, p.x, this.netz.boden(p.x, p.z), p.z, 0, 1); this.lichter.push({ id: `khw${i}`, x: p.x, y: p.y + 2, z: p.z, r: 13, f: LATERNE, w: 0.3 + i * 0.3 }); } }
  /** Der unterirdische Bach: heute durch den Sinterspalt ins Meer, nach dem Öffnen durch den Kanal zum Dorf */
  _wasser() {
    for (const b of this.fluesse || []) this.spiel.bauh.streiche(b); this.fluesse = []; const N = this.netz, B = N.betten, F = this.region.folge(), lauf = (id, P) => { const m = P[Math.floor(P.length / 2)], y = Math.min(...P.map((p) => p.w)); this.fluesse.push(this._ding(id, { r: 'bach', weg: P.map((p) => [p.x - m.x, p.z - m.z, p.w - y, p.s]) }, m.x, y, m.z, 0, 40)); };
    if (!F.kanal) { lauf('bach1', B.quelle.L); lauf('bach2', B.spalt.L.map((p, i, L) => ({ ...p, s: p.s * Math.min(1, (L.length - 1 - i) * 0.4 + 0.1) }))); return; }
    // Offen: am Schütz vorbei in den Kanal. Der Spiegel bleibt fast waagrecht, der Stollen fällt zum Dorf hin ab, also steht er dort bis unter die Decke
    lauf('bach1', B.quelle.L); let w = B.schuetz.L[B.schuetz.L.length - 1].w; const K = this.kanalLinie.map(([x, z, y]) => ({ x, z, w: Math.max((w -= 0.01), y + 0.2), s: 3.4 })); lauf('bach3', [...B.schuetz.L, ...K]);
  }
  /** Steht man hier im Bach? Ein Zweig, durch den nichts mehr läuft, ist nur noch eine Rinne */
  imWasser(x, z) { const B = this.netz.betten, k = this.region.folge().kanal; for (const n of ['quelle', k ? 'schuetz' : 'spalt']) { const o = B[n]?.bei(x, z); if (o && o.d < o.b) return true; } return false; }
  /** Liegt nichts mehr vor dem Schütz? Gemessen an den Brocken selbst */
  get frei() { const q = this.sch; return this.steine.every((s) => { const dx = s.x - q.x, dz = s.z - q.z, l = -(dx * q.s + dz * q.c), a = Math.abs(dx * q.c - dz * q.s); return l > 2.6 || l < -1 || a > 1.7; }); }

  // ─────────────────────────────────────────────────────────────────────── Jedes Bild ──
  frame(dt, L, nah) {
    const { app, bau, netz } = this, P = app.player.pos, rig = app.rig, cam = app.engine.camera, K = app.avatars.krake, R = this.region; this.t += dt; const tempo = app.player.speed, b = rig.bearing, q = bau.U; this.licht += (1 - this.licht) * (1 - Math.exp(-dt * 2.2)); K?.licht?.(this.licht);
    const o = netz.schnitt(P.x, P.z, (this._o ||= {})); this.platz = o.w < 1.1 ? 0.42 : 0.75; { const e = klemm((1.5 - o.d) / 0.9, 0, 1) * (o.w < 1.8 ? 1 : 0); this._eng = (this._eng || 0) + (e - (this._eng || 0)) * (1 - Math.exp(-dt * 3.5)); K?.eng?.(this._eng); } if (P.y > o.oben - 1.5) { P.y = o.oben - 1.5; app.player.vel.y = Math.min(0, app.player.vel.y); }
    // Eigenes Licht: warm, wie eine Laterne am Gürtel
    const F = K?.lichtfarbe || [1, 0.78, 0.5], m = Math.max(F[0], F[1], F[2], 0.01), Y = P.y + 1.35; q.uP.value.set(P.x - Math.sin(b) * 0.25, Y, P.z + Math.cos(b) * 0.25); const s = this.licht * (1 + 0.03 * Math.sin(this.t * 2.1)) * 0.92; q.uPF.value.set((0.72 + (0.28 * F[0]) / m) * 3.6 * s, (0.72 + (0.28 * F[1]) / m) * 3.4 * s, (0.72 + (0.28 * F[2]) / m) * 3.0 * s, 24); const cp = Math.cos(rig.pitch); q.uKegel.value.set(Math.sin(b) * cp, -Math.sin(rig.pitch) * 0.6, -Math.cos(b) * cp, 0.93); this.lampe.position.set(P.x + Math.sin(b) * 1.1, Y + 0.9, P.z - Math.cos(b) * 1.1); this.lampe.color.setRGB(F[0] / m, F[1] / m, F[2] / m); this.lampe.intensity = 5 * this.licht; bau.fest = this.lichter; { const N2 = bau.nah || []; for (let i = 0; i < 2; i++) { const l = N2[i], z = this.l2[i]; if (!l) { z.intensity = 0; continue; } z.position.set(l.x, l.y, l.z); z.color.setRGB(...l.f); z.intensity = 5; } } q.uDicht.value = 0.03; this.himmel.auge = 1.12; bau.dimmer = 1;
    // Tageslicht fällt durch das Fenster über der Quelle und durch den Brunnen
    for (const [id, H, r, a] of [['quellkammer', 17, 1.5, 0.34], ['schacht', 17, 0.75, 0.3]]) { const k = netz.punkt(id); if (Math.hypot(k.x - P.x, k.z - P.z) > 60) continue; const y = netz.boden(k.x, k.z); for (const [w, v] of [[0.4, 1], [1, 0.5]]) L.strahl(k.x + 1.2, y + H, k.z - 0.8, k.x, y - 0.2, k.z, r * w, TAG, a * v, true); for (let i = 0; i < 10; i++) L.punkt(k.x + Math.sin(i * 2.4 + this.t * 0.1) * r, y + ((i / 10 + this.t * 0.02) % 1) * H * 0.6, k.z + Math.cos(i * 2.4 + this.t * 0.1) * r, 0.1, [0.85, 0.92, 1], 0.5); }
    this._schieben(dt, P, tempo); this._sperrt(P); this._schuetz(dt, P, nah); R.hoehleFrame?.(this, dt, L, nah, P); for (const [id, k] of Object.entries(this.tore)) { const zu = id === 'schacht' && R.folge().kanal, d = Math.hypot(k.x - P.x, k.z - P.z); if (d < 4.2) nah.push({ x: k.x, y: k.y + 1.2, z: k.z, r: 4, was: zu ? 'rgStollenNass' : id === 'schacht' ? 'rgHinauf' : 'rgHinaus', tu: () => (zu ? this.spiel.sage(t('rgStollenNassText'), 5200) : R.ausHoehle(id)) }); }
    // Im gefluteten Kanal kommt man nicht mehr weiter
    if (R.folge().kanal) { const d = (P.x - this.sch.x) * this.sch.s + (P.z - this.sch.z) * this.sch.c; if (d > -0.5 && d < 40 && Math.hypot(P.x - this.sch.x, P.z - this.sch.z) < 45 && o.w < 2.4) { P.x -= this.sch.s * Math.min(1.2, d + 0.6); P.z -= this.sch.c * Math.min(1.2, d + 0.6); if (this.t > (this._nassT || 0)) { this._nassT = this.t + 14; this.spiel.sage(t('rgStollenNassText'), 5200); } } }
    bau.sichtbar(cam.position, P); bau.schatten(b, rig.pitch); this.ton.raum(o.H > 7.5 ? 'hoehle' : o.w < 2 ? 'gang' : 'stollen', klemm(o.H / (o.H > 7.5 ? 12 : 4), 0.6, 1.8)); this.ton.update(dt, { ruhe: true, haus: false, angst: 0, jagt: 0, weite: klemm((o.H - 4) / 9, 0, 1), x: P.x, y: P.y, z: P.z, frei: () => null }); this.himmel.rand = 0.2; this.spiel.bauh?.frame(dt, L, nah);
  }
  /** Solange das Tor unten ist, kommt niemand hindurch, von keiner Seite */
  _sperrt(P) { const q = this.sch, dx = P.x - q.x, dz = P.z - q.z, l = dx * q.s + dz * q.c, a = Math.abs(dx * q.c - dz * q.s); if (a > 2.8 || Math.abs(l) > 6) { this._seite = 0; return; } if (this.hub > 0.55) return; if (!this._seite || Math.abs(l) > 1.2) this._seite = Math.sign(l) || -1; const fehlt = 0.62 - l * this._seite; if (fehlt > 0) { P.x += q.s * this._seite * fehlt; P.z += q.c * this._seite * fehlt; } }
  /** Brocken lassen sich schieben, indem man gegen sie läuft. Sie bleiben liegen, wo man sie lässt */
  _schieben(dt, P, tempo) {
    const V = this.app.player.vel, N = this.netz, q = this.sch; for (const s of this.steine) {
      const dx = s.x - P.x, dz = s.z - P.z, d = Math.hypot(dx, dz) || 1e-6, R = s.r + 0.55; if (d > R + 0.35) { s.laut = 0; continue; } const druck = (V.x * dx + V.z * dz) / d;
      // Geht es geradeaus nicht weiter, rollt er am Hindernis entlang. Liegen zwei Brocken aneinander, dürfen sie sich nur voneinander entfernen
      if (tempo > 0.25 && druck > 0.2) { const w = Math.min(0.62, druck) * dt, a0 = Math.atan2(dx, dz); for (const u of ROLLT) {
        const l = w * Math.cos(u), nx = s.x + Math.sin(a0 + u) * l, nz = s.z + Math.cos(a0 + u) * l, eng = this.steine.some((o) => { if (o === s) return false; const n = Math.hypot(o.x - nx, o.z - nz); return n < o.r + s.r - 0.1 && n <= Math.hypot(o.x - s.x, o.z - s.z); }), tor = !this.hub && Math.abs((nx - q.x) * q.s + (nz - q.z) * q.c) < 0.75 && Math.abs((nx - q.x) * q.c - (nz - q.z) * q.s) < 2.4; if (eng || tor || N.feld(nx, nz, {}).d <= s.r * 0.75) continue;
        s.x = nx; s.z = nz; this.spiel.bauh.ruecke(s.b, nx, N.boden(nx, nz), nz, s.b.d + l * 0.5); this.region.steine(this.steine); if ((s.laut = (s.laut || 0) - dt) <= 0) { s.laut = 0.7; this.ton.tritt(s.x, N.boden(s.x, s.z), s.z, 0.6); } break; } }
      { const ex = s.x - P.x, ez = s.z - P.z, e = Math.hypot(ex, ez) || 1e-6; if (e < R) { P.x -= (ex / e) * (R - e); P.z -= (ez / e) * (R - e); } }
    }
  }
  _schuetz(dt, P, nah) {
    const q = this.sch, Z = this.region.lage, r = { x: q.x - q.c * 1.62 - q.s * 0.9, z: q.z + q.s * 1.62 - q.c * 0.9 }; if (Math.hypot(P.x - r.x, P.z - r.z) < 3 && !Z.schuetz && !this.dreht) nah.push({ x: r.x, y: q.y + 1.35, z: r.z, r: 2.6, was: 'rgRad', tu: () => this._drehen() });
    if (this.dreht) { this.dreht.t += dt; const u = klemm(this.dreht.t / this.dreht.l, 0, 1), e = this.dreht.zu; this.hub = e ? Math.min(0.07, 0.09 * Math.sin(u * Math.PI)) : u * u * (3 - 2 * u); this.spiel.bauh.ruecke(this.D.tafel, q.x, q.y + 0.02 + 1.88 * this.hub, q.z); if (u >= 1) { this.dreht = null; if (e) this.spiel.sage(t('rgKlemmt'), 6200); else this.region.schuetzAuf(this); } }
    const U = this.spiel.bauh.R.get(this.D.schuetz?.i), g = U?.nah?.W.U.uGl?.value?.[1]; if (g) g.w = ((this.hub * 9) % 6.283) / Math.max(0.5, this.spiel.bauh.uhr);
  }
  _drehen() { const e = !this.frei; this.region.sound?.zeichen?.('rad_dreht'); this.dreht = { t: 0, l: e ? 1.8 : 5.5, zu: e }; if (e) this.region.sieht('schuetz'); }
}

/** Hinein und hinaus: dunkel werden, umbauen, hell werden */
export async function hinab(region, tor = 'tor') {
  const S = region.S, sp = S.spiel, T = sp.tiefe, { app, gen } = sp, W = S.welten.finde(region.i), plan = region.hplan; if (T.geht || !plan || !W) return false; T.geht = true; sp._redeZu(); await T._dunkel(true, 620);
  try { await gen.evo?.tauche?.(true); flaechenstapelDa()?.ruhe(); await vorrat(app.engine.renderer, app.engine.tierId, KALK); const snap = sp.place.snap; region.halte = true; sp.raus(); const U = new Karsthoehle({ app, spiel: sp, snap, region, plan }); T.unten = gen.unten = U; sp.bauh?.hinab(U); flaechenstapelDa()?.weiter(); app.world.enterOwn(U); gen.sound?.leise?.(true); const k = U.tore[tor] || U.tore.tor, n = U.netz.nachbarn(k)[0]?.[1], be = n ? Math.atan2(n.x - k.x, k.z - n.z) : 0; U.start0 = { x: k.x, z: k.z }; T._stell(k.x, k.z, U, be); await T._bereit(() => U.ready || !!U.bau.K.size, 9000); sp.L.leer(); U.bau.waerme?.(); } catch (e) { console.error('[genesis] Höhle', e); gen.evo?.tauche?.(false); T.geht = false; T.unten = gen.unten = null; region.halte = false; await S.welten.hinein(W, { still: true }); T._dunkel(false, 400); return false; }
  await T._dunkel(false, 900); T.geht = false; sp.titelText(region.pName('hoehle')?.[getLanguage() === 'de' ? 'de' : 'en'] || t('rgHoehle'), t('rgHoehleSub')); return true;
}
export async function hinauf(region, wohin) {
  const S = region.S, sp = S.spiel, T = sp.tiefe, { gen } = sp, W = S.welten.finde(region.weltId); if (T.geht || !W) return false; T.geht = true; await T._dunkel(true, 620); T.unten = gen.unten = null; gen.sound?.leise?.(false); region.halte = false; T.geht = false; await S.welten.hinein(W, { wo: wohin, still: true }); vorratWeg(); await Promise.race([gen.place?.flaechen, warte(6000)]); await warte(60); await T._dunkel(false, 700); gen.evo?.tauche?.(false); return true;
}
