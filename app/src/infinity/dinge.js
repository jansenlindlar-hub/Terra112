// Dinge mit Gewicht in der Welt: Man hebt sie auf, trägt, legt ab, wirft, zieht, schiebt, stapelt sie, klemmt mit ihnen Türen fest. Bewohner stoßen sie an und tragen sie auch.
//
//   Rechnung     starr.js. Fest ist, was auch Figur und Kamera hält (collision.abstand/strahl): eine Geometrie für alles
//   Gestalt      Rezepte der Schöpfung, dieselben Netze und Oberflächen wie alles, was GENESIS baut. Je Ding eine Lage, kein eigenes Programm
//   Größe        Was man in der Hand hält, wird mit einem kleiner und größer. Was einen nicht berührt, bleibt. Danach behält es sein Maß
//   Gedächtnis   Je Welt eine Liste: Ort, Lage, Maß, Nässe, Bruch, Klemmen. Sie wird kurz nach jeder Ruhe gesichert, der Spielstand der Welt bleibt unberührt
//   Hand         Was man trägt, steht in keiner Welt, sondern in der Hand: Es kommt durch jedes Tor mit und ist nach einem Neustart noch da. Jede Kennung gibt es nur einmal
//   Verlauf      Was bewegt wurde und wohin, steht im Buch der Welt (verlauf): Andere Teile lesen es, auch die Dunkelwelt in der nächsten Nacht

import { legePalette } from '../features/genesis/bauhuette/flaechenstapel.js';
import { fotostapelDa } from '../features/genesis/bauhuette/fotostapel.js';
import * as THREE from '../../vendor/three.min.js';
import { bus } from '../core/events.js';
import { neu } from './schalter.js';
import { Koerper, Raum } from './starr.js';
import { ARTEN, istArt } from './dingarten.js';
import { Schlag } from './schlag.js';
import { extendStrings, getLanguage, t } from '../ui/i18n.js';

extendStrings({
  de: { ifNehmen: '{was} aufheben', ifPacken: '{was} anpacken', ifAblegen: 'Hinstellen', ifLoslassen: 'Loslassen', ifWerfen: 'Werfen', ifDrehen: 'Drehen' },
  en: { ifNehmen: 'Pick up {was}', ifPacken: 'Grab {was}', ifAblegen: 'Put down', ifLoslassen: 'Let go', ifWerfen: 'Throw', ifDrehen: 'Turn' },
});

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), FACH = 'terra.infinity.dinge/', VOLL = 60, SICHT = 95, r3 = (x) => Math.round(x * 1000) / 1000, zufall = (s) => { let x = s | 0 || 1; return () => { x = (x + 0x6d2b79f5) | 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** So viel hebt ein Mensch von 1,72 m, so stark schiebt er [kg, N]. Größe zählt in der dritten und zweiten Potenz: Ein Zwerg ist für sein Maß stark, ein Riese schwer */
export const HEBT = 32, SCHIEBT = 520;

export class Dinge {
  constructor(app) {
    this.app = app; this.place = null; this.raum = null; this.L = []; this.N = new Map(); this.hand = null; this.verlauf = []; this.schlag = new Schlag(app); this.ich = { x: 0, y: 0, z: 0, r: 0.24, h: 1.72, v: [0, 0, 0], j: [0, 0, 0], masse: 70, kraft: 4, nr: 0, haelt: null }; this.zahl = { ms: 0, wach: 0 }; this._m = new THREE.Matrix4(); this._p = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(); this.nr = 1;
    addEventListener('pagehide', () => this.sichere(true)); document.addEventListener('visibilitychange', () => { if (document.hidden) this.sichere(true); });
  }
  get spiel() { return this.app.genesis?.spiel || null; }
  /** Schlüssel der Welt, wie ihn die Schöpfung führt: „o“ zu Hause, w0, w1 … Eigene Räume (fischerin.js) geben ihren Namen selbst an */
  schluessel(place) { return place.infinityName || (place.welt ? this.spiel?.schoepf?.welt || place.snap?.name || 'w' : 'o'); }

  // ───────────────────────────────────────────────────────────── Betreten, Verlassen ──
  betritt(place) {
    this.verlasse(); this.app.infinity?.traeger?.betritt(place); this.place = place; const C = place.collision; if (!C?.abstand || !C.strahl) { this.raum = null; return; } this.fach = this.schluessel(place); const W = { abstand: (x, y, z, w) => C0.abstand(x, y, z, w), strahl: (a, b) => C0.strahl(a, b), wasser: (x, z) => place.wasser?.(x, z)?.spiegel ?? -Infinity, strom: place.strom ? (x, z) => place.strom(x, z) : null }, C0 = { abstand: C.abstand, strahl: C.strahl };
    this.raum = new Raum(W, (c) => this._beruehrt(c)); this._ueber(C); const j = this._lies(); this.verlauf = j?.v || []; this._leer = !j; const h = this._liesHand(); for (const q of j?.L || []) if (q.id !== h?.id) this.neu(q.a, { ...q, lade: true }); this._wiederhand = h; this.nr = j?.nr || 1; this._sT = 0; this._neuT = 0.8; bus.emit('dinge:betreten', { dinge: this, fach: this.fach, neu: !j });
  }
  verlasse() { if (!this.place) return; this._schmutz = true; this.sichere(); this._zurueck?.(); this._zurueck = null; for (const k of this.L) this._netzWeg(k); this.L = []; this.raum = null; { const T = this.app.infinity?.traeger; if (T && T.place === this.place) T.betritt(null); /* sonst hielte er die verlassene Welt fest */ } this.place = null; this.hand = null; this.ich.haelt = null; this._wiederhand = null; this.schlag._still(); }
  /** Für die Figur sind Dinge fest: Sie stößt an, stellt sich darauf, geht darunter nicht hindurch. Bewohner bekommen dasselbe über schiebe() */
  _ueber(C) {
    const a = { resolve: C.resolve, roofAt: C.roofAt, decke: C.decke }, da = () => neu.gewicht && this.L.length;
    C.resolve = (p, r, feet, head) => { let h = a.resolve(p, r, feet, head); if (da() && this.schiebe(p, r, feet, head ?? feet + 1.7)) h = true; return h; }; C.roofAt = (x, z, max) => { const y = a.roofAt(x, z, max); return da() ? Math.max(y, this.deck(x, z, max)) : y; }; if (a.decke) C.decke = (x, z, min, r) => { const y = a.decke(x, z, min, r); return da() ? Math.min(y, this.decke(x, z, min)) : y; }; this._zurueck = () => { Object.assign(C, a); };
  }

  // ───────────────────────────────────────────────────────────── Erschaffen ──
  /** @param {string} art aus ARTEN  @param {object} o { x, y, z, yaw | q, s: Maßstab, id } @returns {Koerper|null} */
  neu(art, o = {}) {
    if (!istArt(art) || !this.raum || (this.L.length >= VOLL && !o.lade)) return null; const A = ARTEN[art], s = klemm(Number(o.s) || 1, 0.01, 30), z = (v, d = 0) => (Number.isFinite(Number(v)) ? klemm(Number(v), -1e6, 1e6) : d), q = Array.isArray(o.q) && o.q.length === 4 && o.q.every(Number.isFinite) && Math.hypot(...o.q) > 0.5 ? o.q.map((v) => v / Math.hypot(...o.q)) : [0, Math.sin((o.yaw || 0) / 2), 0, Math.cos((o.yaw || 0) / 2)], form = A.form(s), x = z(o.x), Z = z(o.z), y = Number.isFinite(o.y) ? o.y : this.grund(x, Z) + (form.tief ?? form.hoch) + 0.004;
    if (o.id && this.L.some((k) => k.id === o.id)) return null;          // Dasselbe Ding gibt es nur einmal
    const k = new Koerper({ id: o.id || `${this.fach}-${this.nr++}`, art, form, stoff: A.stoff, fuellung: A.fuellung, x, y, z: Z, q, schlaeft: (!!o.lade && !o.w) || !!o.ruht, zustand: { nass: klemm(z(o.n), 0, 1), bruch: klemm(z(o.b), 0, 1), klemmt: 0 } }); k.s = s; k.A = A; k.woher = o.woher; this.raum.dazu(k); this.L.push(k); if (!o.lade) this._merk('neu', k); return k;
  }
  /** Eine Tür in ihrer Angel. Sie gehört dem Haus: Man nimmt sie nicht mit, und sie steht nicht in der Liste der Welt */
  tuer({ x, y, z, d0, von, bis, winkel = 0, s = 1 }) { const A = ARTEN.tuer, k = new Koerper({ id: `tuer-${this.nr++}`, art: 'tuer', form: A.form(s), stoff: A.stoff, fuellung: A.fuellung, angel: { x, y, z, d0, von, bis, zu: 0 }, winkel, schlaeft: true }); k.s = s; k.A = A; this.raum.dazu(k); this.L.push(k); return k; }
  weg(k) { const i = this.L.indexOf(k); if (i < 0) return; if (this.hand?.k === k) this.loslassen(); this.L.splice(i, 1); this.raum?.weg(k); this._netzWeg(k); this._schmutz = true; }
  /** Anderer Maßstab, gleiches Ding */
  masse(k, s) { const alt = k.s; s = klemm(s, 0.01, 30); if (Math.abs(s / alt - 1) < 1e-4) return; const f = k.A.form(s), u = f.R / k.form.R; k.form = f; k.s = s; k.masse *= u ** 3; k.im = 1 / k.masse; k.Ii = f.I.map((i) => 1 / (i * k.masse)); k.F = new Float64Array(f.P.length / 3).fill(0); k.luft = k.mitte = undefined; k.C = k.Gd = k.zug = null; k.weck(); this._schmutz = true; }
  grund(x, z) { const p = this.place; return Math.max((p.boden || p.h)(x, z), -1e9); }

  // ───────────────────────────────────────────────────────────── Fragen der Figur ──
  _nahe(x, z, r) { return this.L.filter((k) => k !== this.ich.haelt && (k.x - x) ** 2 + (k.z - z) ** 2 < (k.form.R + r) ** 2); }
  schiebe(p, r, y0, y1) {
    let hit = false; const H = y1 - y0, knie = y0 + 0.12 * H; for (const k of this._nahe(p.x, p.z, r)) { if (k.y - k.form.R > y1 || k.y + k.form.R < knie) continue; const oben = k.oben(p.x, p.z, y1); if (oben > -Infinity && oben <= knie) continue; let b = null, bd = r; for (let i = 0; i < 6; i++) { const y = knie + r * 0.3 + ((y1 - knie - r * 0.4) * i) / 5, d = k.abstand(p.x, y, p.z); if (d < bd) { bd = d; b = y; } } if (b === null) continue; const n = k.richtung(p.x, b, p.z, [0, 0, 0]), l = Math.hypot(n[0], n[2]); if (l < 0.15) continue; const e = Math.min(r, r - bd); p.x += (n[0] / l) * e; p.z += (n[2] / l) * e; hit = true; if (k.schlaeft) k.weck(); } return hit;
  }
  /** Oberkante, auf der man stehen kann. Auf ein loses Ding steigt man nicht im Vorbeigehen: Man springt hinauf */
  deck(x, z, max) { const P = this.app.player, H = P.hoehe, y0 = P.pos.y, nah = Math.abs(P.pos.x - x) + Math.abs(P.pos.z - z) < 4 * H + 3; if (!nah) return -Infinity; const g = Math.min(max, y0 + 0.14 * H); let y = -Infinity; for (const k of this._nahe(x, z, 0.02)) { const o = k.oben(x, z, k.y + k.form.R + 0.01); if (o > y && o <= g && (k.M[4] > 0.6 || k.M[4] < -0.6 || k.art !== 'schale')) { y = o; this._traeger = k; } } return y; }
  decke(x, z, min) { let y = Infinity; for (const k of this._nahe(x, z, 0.02)) { if (k.y + k.form.R < min || k.y - k.form.R < min - 0.02) continue; const o = k.y - k.form.R; if (o < y) y = o; } return y; }

  // ───────────────────────────────────────────────────────────── Anfassen ──
  staerke() { const m = this.app.player.hoehe / 1.72; return { hebt: HEBT * m ** 3 * (m < 1 ? 1 / Math.max(0.3, m) ** 0.6 : 1), schiebt: SCHIEBT * m ** 2 * (m < 1 ? 1 : m ** 0.8) }; }
  /** Was liegt vor der Figur? Das Nächste in Blickrichtung */
  ziel() { const P = this.app.player, H = P.hoehe, hx = Math.sin(P.heading), hz = -Math.cos(P.heading); let b = null, bd = 1e9; for (const k of this.L) { if (k === this.ich.haelt || k.von || k.angel) continue; const dx = k.x - P.pos.x, dz = k.z - P.pos.z, l = Math.hypot(dx, dz), d = Math.max(0, l - k.form.R) , dy = k.y - P.pos.y; if (d > 0.62 * H + 0.1 || dy > 1.25 * H || dy < -0.5 * H - k.form.R) continue; const v = l > 0.05 ? (dx * hx + dz * hz) / l : 1; if (v < 0.1 && l > k.form.R + 0.1 * H) continue; const w = d + 0.8 * (1 - v) * H + 0.1 * Math.abs(dy) + (k.form.R < 0.06 * H ? 0.12 * H : 0); if (w < bd) { bd = w; b = k; } } return b; }
  /** Für die Tat-Taste (spiel.js · greifen) */
  nah(nah) {
    if (!this.raum || !neu.gewicht) return; const P = this.app.player; if (this.hand) { nah.push({ x: P.pos.x, y: P.pos.y + 1, z: P.pos.z, r: 0.5, was: this.hand.hebt ? 'ifAblegen' : 'ifLoslassen', tu: () => (this.hand?.hebt ? this.ablegen() : this.loslassen()) }); return; }
    if (P.sitz || P.mode === 'glide' || P.mode === 'air') return; const k = this.ziel(); if (!k) return; const leicht = k.masse <= this.staerke().hebt; nah.push({ x: k.x, y: Math.max(k.y, P.pos.y + 0.4) , z: k.z, r: 1.6 * P.hoehe + k.form.R, was: this._satz(leicht ? 'ifNehmen' : 'ifPacken', k), tu: () => this.greife(k) });
  }
  _satz(s, k) { const w = getLanguage() === 'de' ? k.A.de : k.A.en, x = t(s).replace('{was}', w); return x[0].toUpperCase() + x.slice(1); }
  greife(k = this.ziel()) { if (!k || this.hand || !this.raum) return false; const S = this.staerke(), hebt = k.masse <= S.hebt, P = this.app.player; this.hand = { k, hebt, t: 0, q0: k.q.slice(), yaw0: P.heading, dreh: 0, weit: Math.hypot(k.x - P.pos.x, k.z - P.pos.z), h0: P.hoehe, s0: k.s, dy: k.y - P.pos.y }; this.ich.haelt = hebt ? k : null; k.von = 'ich'; k.weck(); k.zustand.klemmt = 0; this._merk(hebt ? 'genommen' : 'gepackt', k); bus.emit('ding:hand', { k, hebt }); return true; }
  loslassen() { const h = this.hand; if (!h) return; h.k.hand = null; h.k.von = null; h.k.frei0 = null; this.hand = null; this.ich.haelt = null; this._merk('losgelassen', h.k); this._schmutz = true; bus.emit('ding:hand', { k: null }); }
  /** Sacht hinstellen: vor die Füße oder auf das, was dort steht */
  ablegen() { const h = this.hand; if (!h?.hebt) { this.loslassen(); return; } const P = this.app.player, k = h.k, d = P.halb + k.form.R * 0.9 + 0.12 * P.hoehe; let x = P.pos.x + Math.sin(P.heading) * d, z = P.pos.z - Math.cos(P.heading) * d, y = Math.max(this.grund(x, z), this.place.collision.deckAt?.(x, z, P.pos.y + 0.75 * P.hoehe) ?? -Infinity); for (const q of this.L) { if (q === k || Math.hypot(q.x - x, q.z - z) > q.form.R + 0.3 * k.form.R) continue; const o = q.oben(q.x, q.z, 1e9); if (o > y && o < P.pos.y + 0.95 * P.hoehe) { y = o; x = q.x; z = q.z; } } h.ab = { x, y: y + (k.form.tief ?? k.form.hoch) + 0.012, z, t: 0 }; }
  werfen(kraft = 1) { const h = this.hand; if (!h?.hebt) return; const k = h.k, P = this.app.player, m = P.hoehe / 1.72, rig = this.app.rig, v = klemm(9.5 * Math.sqrt(m) / Math.sqrt(1 + k.masse / (4 * m ** 3)), 1.2, 16) * kraft, p = klemm(-(rig.pitch || 0) + 0.32, -0.6, 1.1), c = Math.cos(p); this.loslassen(); k.v[0] = Math.sin(P.heading) * v * c + P.vel.x; k.v[1] = v * Math.sin(p); k.v[2] = -Math.cos(P.heading) * v * c + P.vel.z; k.w[0] = (Math.random() - 0.5) * 6; k.w[2] = (Math.random() - 0.5) * 6; k.frei0 = this.ich; k.freiT = 0.35; k.weck(); this._merk('geworfen', k); }
  drehe() { if (this.hand?.hebt) this.hand.dreh = (this.hand.dreh + 1) % 4; }

  // ───────────────────────────────────────────────────────────── Jedes Bild ──
  frame(dt) {
    const S = this.spiel, P = this.app.player, place = this.app.world.own && !P.erd && S?.an && !S.tiefe?.unten ? S.place : null; if (!neu.gewicht || !place) { if (this.place && place !== this.place) this.verlasse(); this._hud(false); return; } if (place !== this.place) this.betritt(place); if (!this.raum) return; const t0 = performance.now(), ich = this.ich, H = P.hoehe, kr = this.staerke();
    if (this._wiederhand && P.spawned && !this.hand) { const q = this._wiederhand, s = Math.sin(P.heading), c = -Math.cos(P.heading); this._wiederhand = null; const k = this.neu(q.a, { ...q, x: P.pos.x + s * 0.5 * H, y: P.pos.y + 0.7 * H, z: P.pos.z + c * 0.5 * H, lade: true }); if (k && !this.greife(k)) k.weck(); }
    if ((this._neuT -= dt) < 0 && this._leer && P.spawned) { this._neuT = 1.5; if (this._stelle()) this._leer = false; }
    // Figur und Bewohner als Leiber in der Rechnung
    ich.x = P.pos.x; ich.y = P.pos.y; ich.z = P.pos.z; ich.r = P.halb || 0.24; ich.h = H * (1 - (P.duck || 0)); ich.v[0] = P.vel.x; ich.v[1] = 0; ich.v[2] = P.vel.z; ich.masse = 70 * (H / 1.72) ** 3; ich.kraft = kr.schiebt * this.raum.takt; ich.j.fill(0); const F = this.raum.figuren, klein = !!this.app.infinity?.klein; F.length = 0; if (!P.sitz && !klein) F.push(ich); if (this.L.some((k) => !k.schlaeft)) this._leute(F);
    this._halte(dt, kr); for (const k of this.L) if (k.freiT > 0 && (k.freiT -= dt) <= 0) k.frei0 = null;
    // Wer auf einem losen Ding steht, drückt es nieder und fährt mit
    const T = this._traeger; this._traeger = null; if (T && P.mode === 'walk' && !T.gehalten && Math.abs(T.oben(P.pos.x, P.pos.z, P.pos.y + 0.3 * H) - P.pos.y) < 0.08 * H + 0.02) { if (!T.schlaeft) { T.stoss(P.pos.x, P.pos.y, P.pos.z, 0, -Math.min(ich.masse, 6 * T.masse + 5) * 9.81 * Math.min(dt, 0.03), 0); const v = T.tempo(P.pos.x, P.pos.y, P.pos.z, [0, 0, 0]); P.pos.x += v[0] * dt; P.pos.z += v[2] * dt; } else if (T !== this._stand) T.weck(); this._stand = T; } else this._stand = null;
    this._gl = null; this._glv = 0; this.zahl.schritte = this.raum.schritt(Math.min(dt, 0.1)); if (ich.j[0] || ich.j[2]) { const m = 1 / ich.masse; P.vel.x += klemm(ich.j[0] * m, -3, 3); P.vel.z += klemm(ich.j[2] * m, -3, 3); }
    this.schlag.rolle(dt, this._gl, this._glv); let wach = 0; const cam = this.app.engine.camera.position; for (let i = this.L.length - 1; i >= 0; i--) { const k = this.L[i]; if (!k.schlaeft) wach++; if (!k.angel && (k.verloren || k.y < this.grund(k.x, k.z) - 40)) { this._heim(k); continue; } this._zeig(k, Math.hypot(k.x - cam.x, k.z - cam.z)); if (k.schlaeft && k._warwach) this._ruht(k); k._warwach = !k.schlaeft; }
    this.zahl.wach = wach; this.zahl.ms += (performance.now() - t0 - this.zahl.ms) * 0.05; if ((this._sT += dt) > 2.5) { this._sT = 0; if (this._schmutz && !wach) this.sichere(); } this._hud(!!this.hand);
  }
  _halte(dt, kr) {
    const h = this.hand; if (!h) { this.app.player.lastet = 1; return; } const k = h.k, P = this.app.player, H = P.hoehe; h.t += dt; if (P.sitz || !this.L.includes(k)) { this.loslassen(); return; } if (Math.abs(H / h.h0 - 1) > 0.002) { if (h.hebt) this.masse(k, h.s0 * (H / h.h0)); }          // In der Hand wird es mit der Figur kleiner und größer
    const s = Math.sin(P.heading), c = -Math.cos(P.heading), W = { x: 0, y: 0, z: 0, kraft: 0, hebt: h.hebt, q: null, v: [P.vel.x, 0, P.vel.z] };
    if (h.ab) { Object.assign(W, { x: h.ab.x, y: h.ab.y, z: h.ab.z, v: [0, 0, 0] }); h.ab.t += dt; if (h.ab.t > 1.6 || (Math.hypot(k.x - W.x, k.y - W.y, k.z - W.z) < 0.03 * H + 0.012 && Math.hypot(...k.v) < 0.25)) { k.hand = null; this.loslassen(); k.v[0] *= 0.2; k.v[2] *= 0.2; return; } } else if (h.hebt) { const d = P.halb + k.form.R * 0.82 + 0.05 * H; W.x = P.pos.x + s * d; W.z = P.pos.z + c * d; W.y = P.pos.y + (k.form.R > 0.24 * H ? 0.56 : 0.66) * H * (1 - (P.duck || 0) * 0.6) + (P.huepf || 0); } else { const d = Math.max(P.halb + k.form.R * 0.72, Math.min(h.weit, P.halb + k.form.R + 0.1 * H)); W.x = P.pos.x + s * d; W.z = P.pos.z + c * d; W.y = k.y; }
    W.kraft = h.hebt ? kr.hebt * 9.81 * 3.2 : kr.schiebt * 1.15; if (h.hebt) { const y = -P.heading / 2, D = (h.dreh * Math.PI) / 4, a = [0, Math.sin(y), 0, Math.cos(y)], b = h.dreh % 2 ? [Math.sin(D), 0, 0, Math.cos(D)] : [0, 0, Math.sin(D), Math.cos(D)]; W.q = [a[3] * b[0] + a[1] * b[2], a[1] * b[3] + a[3] * b[1], a[3] * b[2] - a[1] * b[0], a[3] * b[3] - a[1] * b[1]]; } k.hand = W; k.weck(); const l = Math.hypot(k.x - W.x, h.hebt ? k.y - W.y : 0, k.z - W.z); if (h.t > 0.8 && !h.ab && l > (h.hebt ? 0.75 : 1.0) * H + k.form.R) { this.loslassen(); return; }
    P.lastet = h.hebt ? klemm(1.08 - 0.55 * (k.masse / kr.hebt), 0.42, 1) : klemm(1 - 0.6 * (k.masse / (kr.schiebt / 5)), 0.3, 0.7); if ((h.arm = (h.arm || 0) - dt) < 0) { h.arm = 0.55; this.app.avatars?.local?.figure?.wesen?.greif?.(k.x, k.y + 0.3 * k.form.hoch, k.z); }
  }
  /** Bewohner in der Nähe stoßen an, was im Weg liegt, und werden von Rollendem geschoben. Wer trägt, nimmt mit, was am Weg liegt */
  _leute(F) { const L = this.spiel?.schoepf?.region?.leute?.L; if (!L) return; let n = 0; for (const q of L) { if (!q.fig || q.d > 24 || n >= 4) continue; if (!this.L.some((k) => !k.schlaeft && Math.hypot(k.x - q.x, k.z - q.z) < 2.5 + k.form.R)) continue; const f = (q._leib ||= { v: [0, 0, 0], j: [0, 0, 0], masse: 65, r: 0.22, h: 1.7, nr: 0 }); f.nr = ++n; f.j.fill(0); f.x = q.x; f.y = q.y ?? this.grund(q.x, q.z); f.z = q.z; f.v[0] = Math.sin(q.yaw) * q.v; f.v[1] = 0; f.v[2] = Math.cos(q.yaw) * q.v; f.kraft = 250 * this.raum.takt; const m = (f.vorher ||= { x: q.x, z: q.z }); f.wer = q; m.x = q.x; F.push(f); } }

  // ───────────────────────────────────────────────────────────── Eine Berührung, viele Folgen ──
  /** Grafik, Klang, Bewohner und Forschung hören dieselbe Meldung */
  _beruehrt(c) {
    const k = c.a; if (c.gleit > this._glv && c.gleit > 0.2) { this._gl = k; this._glv = c.gleit; } if (!(c.schlag > 0)) return; const laut = this.schlag.stoss(k, c.x, c.y, c.z, c.schlag); if (c.b?.wer) { const q = c.b.wer; q.x += klemm(c.b.j[0] / 65, -0.2, 0.2); q.z += klemm(c.b.j[2] / 65, -0.2, 0.2); }
    if (laut > 0.18) { for (const q of this.spiel?.schoepf?.region?.leute?.L || []) if (q.fig && Math.hypot(q.x - c.x, q.z - c.z) < 9 && q.v < 0.3) { q._schaut = 1.6; q.yaw = Math.atan2(c.x - q.x, c.z - q.z); } bus.emit('ding:schlag', { k, x: c.x, y: c.y, z: c.z, laut, an: c.b?.art || null }); const v = c.schlag / k.masse; if (['ton', 'glas'].includes(k.stoff.klang) && v > 4.2 && k.zustand.bruch < 1) { k.zustand.bruch = Math.min(1, k.zustand.bruch + klemm((v - 4.2) / 6, 0.12, 1)); this._schmutz = true; } }
  }
  _merk(was, k, mehr = null) { this.verlauf.push({ t: Date.now(), uhr: r3(this.place?.uhr ?? 0), was, id: k.id, art: k.art, x: r3(k.x), y: r3(k.y), z: r3(k.z), ...(mehr || {}) }); if (this.verlauf.length > 160) this.verlauf.splice(0, 40); if (was !== 'neu') k.von0 = { x: k.x, y: k.y, z: k.z }; this._schmutz = true; }
  /** Zur Ruhe gekommen: Wie weit ist es seit der letzten Ruhe gewandert? */
  _ruht(k) { const a = k.ruhte || k.von0; if (a) { const d = Math.hypot(k.x - a.x, k.z - a.z); if (d > 0.05) this._merk('bewegt', k, { weit: r3(d), von: [r3(a.x), r3(a.y), r3(a.z)] }); } k.ruhte = { x: k.x, y: k.y, z: k.z }; this._schmutz = true; }
  _heim(k) { const a = k.ruhte || k.von0 || { x: this.app.player.pos.x, z: this.app.player.pos.z }; k.x = a.x; k.z = a.z; k.y = this.grund(a.x, a.z) + k.form.hoch + 0.05; k.v.fill(0); k.w.fill(0); k.q = [0, 0, 0, 1]; k._dreh(); k.verloren = false; k.luft = k.mitte = undefined; k.Gd = k.zug = null; k.weck(); this.zahl.verloren = (this.zahl.verloren || 0) + 1; bus.emit('ding:verloren', { id: k.id }); }

  // ───────────────────────────────────────────────────────────── Zeichnen ──
  _netz(k) { const n = `${k.art}`; let N = this.N.get(n); if (!N) { N = { a: null, b: null }; this.N.set(n, N); this.spiel.bauh.leib({ r: k.A.r, gr: k.A.gr }, 0.9, (r) => { if (!r) { N.fehlt = true; return; } N.pal = r.pal; N.fotos = r.fotos; const A = { position: new THREE.BufferAttribute(r.p, 3), normal: new THREE.BufferAttribute(r.n, 4, true), aC: new THREE.BufferAttribute(r.c, 4, true), aS: new THREE.BufferAttribute(r.s, 4), aM: new THREE.BufferAttribute(r.m, 4, true), aB: new THREE.BufferAttribute(r.b, 4) }, G = (idx) => { if (!idx.length) return null; const g = new THREE.BufferGeometry(); for (const q of Object.keys(A)) g.setAttribute(q, A[q]); g.setIndex(new THREE.BufferAttribute(Uint16Array.from(idx), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, r.hoehe / 2, 0), r.radius + r.hoehe); return g; }; N.a = G(r.i); N.b = G(r.j); let u = 1e9, o = -1e9; for (let i = 1; i < r.p.length; i += 3) { u = Math.min(u, r.p[i]); o = Math.max(o, r.p[i]); } N.mitte = (u + o) / 2; N.unten = u; }); } return N.a || N.b ? N : null; }
  _zeig(k, d) {
    const weit = SICHT * klemm(k.form.R / 0.35, 0.25, 3); if (d > weit) { if (k.obj) this._netzWeg(k); return; } if (!k.obj) { const st = this.spiel.bauh.stoffOben(), N = st && this._netz(k); if (!N) return; const stoff = st.bau({ d: 0, y: k.y, g: { was: 'plan', d: { r: k.A.r, gr: k.A.gr }, gross: 1 } }); stoff.U.uBau.value = 9; stoff.U.uUhrB = { value: 0 }; for (const m of [stoff.stein, stoff.tuch]) { const f = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { f(s, r); s.uniforms.uUhrB = stoff.U.uUhrB; s.uniforms.uInv = stoff.U.uInv; }; } const netze = []; for (const [g, m] of [[N.a, stoff.stein], [N.b, stoff.tuch]]) if (g) { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; this.app.engine.scene.add(o); netze.push(o); } legePalette(stoff.U, N.pal, [netze[0]]); fotostapelDa()?.haelt(netze[0], N.fotos); k.obj = { netze, stoff, N }; k._mal = null; }
    if (k.schlaeft && k._mal === 'ruht') return; k._mal = k.schlaeft ? 'ruht' : 'wach'; const O = k.obj, f = k.form, m0 = f.tief !== undefined ? O.N.unten + f.tief / k.s : f.keil ? O.N.unten + (f.hoch * 0.67) / k.s : f.lehne ? O.N.unten + f.hoch / k.s : O.N.mitte, gx = k.A.gx, M = k.M; this._q.set(k.q[0], k.q[1], k.q[2], k.q[3]); const s = k.s, oy = -m0 * s; this._p.set(k.x + M[1] * oy, k.y + M[4] * oy, k.z + M[7] * oy); this._s.set(s * gx, s, s * gx); this._m.compose(this._p, this._q, this._s); for (const o of O.netze) { o.matrix.copy(this._m); o.matrixWorld.copy(this._m); } O.stoff.U.uInv.value.set(M[0], M[3], M[6], M[1], M[4], M[7], M[2], M[5], M[8]); O.stoff.U.uFuss.value = k.y - f.hoch;
  }
  _netzWeg(k) { if (!k.obj) return; for (const o of k.obj.netze) o.removeFromParent(); k.obj.stoff.stein.dispose(); k.obj.stoff.tuch.dispose(); k.obj = null; }

  // ───────────────────────────────────────────────────────────── Gedächtnis ──
  _zeile(k) { return { id: k.id, a: k.art, x: r3(k.x), y: r3(k.y), z: r3(k.z), q: k.q.map((v) => Math.round(v * 1e4) / 1e4), s: r3(k.s), n: r3(k.zustand.nass), b: r3(k.zustand.bruch), ...(k.schlaeft ? {} : { w: 1 }), ...(k.woher ? { woher: k.woher } : {}) }; }
  zustand() { const h = this.hand?.hebt ? this.hand.k : null; return { v: this.verlauf.slice(-120), nr: this.nr, f: 1, L: this.L.filter((k) => k !== h && !k.angel).map((k) => this._zeile(k)) }; }
  /** Erst die Seite, auf der das Ding neu steht, dann die, auf der es fehlt: Bricht es dazwischen ab, ist es zweimal notiert, aber nie verloren – und beim Laden gilt die Hand */
  sichere(sofort = false) {
    if (!this.place || this._leer || (!this._schmutz && !sofort) || (sofort && !this._schmutz && !this.hand)) return false; this._schmutz = false; const h = this.hand?.hebt ? this._zeile(this.hand.k) : this._wiederhand; try { if (h) localStorage.setItem(`${FACH}hand`, JSON.stringify(h)); localStorage.setItem(FACH + this.fach, JSON.stringify(this.zustand())); if (!h) localStorage.removeItem(`${FACH}hand`); return true; } catch { this.zahl.voll = true; return false; }
  }
  _liesHand() { try { const q = JSON.parse(localStorage.getItem(`${FACH}hand`) || 'null'); return q && istArt(q.a) && typeof q.id === 'string' && q.id.length < 40 ? q : null; } catch { return null; } }
  _lies() { try { const j = JSON.parse(localStorage.getItem(FACH + this.fach) || 'null'); if (!j || typeof j !== 'object' || !Array.isArray(j.L)) return null; return { L: j.L.filter((q) => q && istArt(q.a) && typeof q.id === 'string' && q.id.length < 40 && [q.x, q.y, q.z].every(Number.isFinite)).slice(0, VOLL), v: (Array.isArray(j.v) ? j.v : []).filter((q) => q && typeof q.was === 'string').slice(-160), nr: klemm(Number(j.nr) || 1, 1, 1e7) | 0 }; } catch { return null; } }
  /** Beim ersten Besuch stellt jemand am belebtesten Platz etwas hin: Kisten zum Stapeln, ein Fass, eine Schale, einen Keil, Steine */
  _stelle() {
    if (this.place?.infinityName) return true;          // Die Welten in Welten bestücken sich selbst (welten/hof.js)
    const p = this.place, R = this.spiel?.schoepf?.region, V = R?.p?.viertel || [], P = this.app.player, art = (n) => V.filter((v) => v.art === n), M = art('markt')[0], O = p.kramOrt ? [p.kramOrt] : V.length ? [...art('pfahl').map((v) => (M ? { x: v.x + (M.x - v.x) * 0.62, z: v.z + (M.z - v.z) * 0.62, R: 16 } : v)), ...art('markt'), ...V] : p.welt || p.infinityName ? [{ x: P.pos.x, z: P.pos.z, R: 9 }] : []; if (!O.length) return true; if (!p.kramOrt && Math.hypot(O[0].x - P.pos.x, O[0].z - P.pos.z) > 90) return false;
    let ort = null; for (const o of O) if ((ort = this.platz(o.x, o.z, (o.R || 12) * 0.5, 2.3))) break; if (!ort) return true; const { x, z, w } = ort, s = Math.sin(w), c = Math.cos(w), hin = (a, u, v, e = {}) => this.neu(a, { x: x + c * u + s * v, z: z - s * u + c * v, yaw: w + (e.dw || 0), woher: 'anfang', ...e }), g = (u, v) => this.grund(x + c * u + s * v, z - s * u + c * v); this.anfang = ort;
    hin('truhe', 0, 0); hin('kiste', 1.05, 0.05, { dw: 0.12 }); hin('kiste', 1.68, -0.06, { dw: -0.2 }); hin('kiste', 1.34, 0, { y: g(1.34, 0) + 0.76, dw: 0.35 }); hin('schale', 0.02, 0.03, { y: g(0, 0) + 0.92 + 0.045 }); hin('fass', -1.05, 0.12); hin('fass', -1.15, 1.25, { y: g(-1.15, 1.25) + 0.325, q: [Math.SQRT1_2 * Math.cos(w / 2), Math.SQRT1_2 * Math.sin(w / 2), -Math.SQRT1_2 * Math.sin(w / 2), Math.SQRT1_2 * Math.cos(w / 2)] }); hin('flasche', -0.95, 0.1, { y: g(-1.05, 0.12) + 0.84 + 0.16 }); hin('krug', 0.3, 0.98); hin('keil', 0.95, 1.0, { dw: 0.6 }); hin('brett', 1.4, 1.5, { dw: 0.1 }); hin('stein', -0.2, 1.55); hin('kiesel', 0.12, 1.45); hin('kiesel', 0.24, 1.6); this._schmutz = true; return true;
  }
  /** Eine ebene, trockene, freie Stelle nahe (x, z). @returns {{x, z, w}|null} */
  platz(x, z, weit = 10, r = 2) { const p = this.place, sea = p.snap?.land?.sea || 0, W = this.raum.W; let b = null, bn = 1e9; for (let i = 0; i < 90; i++) { const a = i * 2.39996, d = 1.2 * Math.sqrt(i) * Math.max(1, weit / 9), X = x + Math.sin(a) * d, Z = z + Math.cos(a) * d, y = this.grund(X, Z); if (y < sea + 0.7 || p.wasser?.(X, Z)) continue; let n = 0; for (let k = 0; k < 8; k++) { const g = this.grund(X + Math.sin(k * 0.785) * r, Z + Math.cos(k * 0.785) * r); n = Math.max(n, Math.abs(g - y) / r); } if (n > 0.22) continue; if (W.abstand(X, y + r * 0.75 + 0.35, Z, r) < r * 0.75) continue; const m = n * 20 + d * 0.35; if (m < bn) { bn = m; b = { x: X, z: Z, w: a }; } } return b; }

  // ───────────────────────────────────────────────────────────── Anzeige ──
  _hud(an) { if (!an) { if (this.el && !this.el.hidden) this.el.hidden = true; return; } if (!this.el) this._baueHud(); const h = this.hand; if (this.el.hidden) this.el.hidden = false; this.el.dataset.hebt = h?.hebt ? '1' : '0'; }
  _baueHud() { const e = (this.el = document.createElement('div')); e.className = 'if-hand'; const b = (id, d, tu) => { const q = document.createElement('button'); q.type = 'button'; q.className = 'round'; q.dataset.t = id; q.setAttribute('aria-label', t(id)); q.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`; q.addEventListener('click', (ev) => { ev.preventDefault(); tu(); }); e.append(q); }; b('ifWerfen', '<path d="M4 18C7 9 13 6 19 7"/><path d="M15 3.5L19.5 7L16 11.5"/>', () => this.werfen()); b('ifDrehen', '<path d="M5 12a7 7 0 1 1 2.2 5"/><path d="M4 20v-4h4"/>', () => this.drehe()); document.body.append(e); }
}
