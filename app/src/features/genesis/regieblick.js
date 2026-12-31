// Regieblick: Was im Filmstudio eine gute Einstellung ausmacht, hilft hier der begehbaren Welt.
// Zu jedem besonderen Ort sucht GENESIS die Stelle, von der er am besten aussieht: das Ziel auf der Drittellinie und groß genug, Wasser oder Hügelketten dahinter, Licht von der Seite, vorn frei, am Rand etwas, das den Blick hält.
// Dort steht ein Rahmen aus Holz und davor ein flacher Stein. Wer will, sieht hindurch. Die Kamera bewegt sich nur auf Antippen.
// Dabei lernt sie: Wie lange jemand an einer Stelle wirklich schaut, verschiebt, was ihr an einem Blick wichtig ist. Neue Rahmen richten sich danach, stehende bleiben, wo sie sind. Alles bleibt auf dem Gerät, abschaltbar und zurücksetzbar (Labor → Entwicklung → Blicke).
import * as THREE from '../../../vendor/three.min.js';
import { extendStrings } from '../../ui/i18n.js';
import { maske } from './boden.js';
import { wald } from './haine.js';
import { rundblick, STRAHLEN } from './ankunft.js';

extendStrings({ de: { rbSehen: 'Durch den Rahmen sehen', rbZurueck: 'Zurücktreten' }, en: { rbSehen: 'Look through the frame', rbZurueck: 'Step back' } });
const TAU = 6.283185307, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), wrap = (a) => a - TAU * Math.round(a / TAU), glocke = (x, m, s) => Math.exp(-(((x - m) / s) ** 2));
/** Was an einem Blick zählt, in dieser Reihenfolge. Die Startwerte sind die Regeln des Filmstudios und der Ankunft */
export const REGELN = [['drittel', 'Ziel auf der Drittellinie', 1.1], ['groesse', 'Ziel groß genug im Bild', 1.2], ['wasser', 'Wasser im Bild', 1], ['staffel', 'Hügel hintereinander', 0.8], ['licht', 'Licht von der Seite', 1], ['offen', 'vorn freie Sicht', 1.3], ['rand', 'Bäume halten den Rand', 0.45], ['blueten', 'Blüten im Vordergrund', 0.7]];
export const START = REGELN.map((r) => r[2]);
const ANZ = REGELN.length, FERN = 260, NAH = 230, STEIN = 5.4;
/** Halber waagerechter Bildwinkel (Bogenmaß) der gehaltenen Kamera: hochkant schmal, quer weit. Danach richten sich Drittellinie und richtige Entfernung */
export const halbwinkel = (cam) => klemm(Math.atan(Math.tan(((cam?.fov || 55) * Math.PI) / 360) * (cam?.aspect || 0.46)), 0.16, 0.85);
/** So weit neben der Bildmitte steht das Ziel, damit es auf der Drittellinie liegt */
export const drittel = (halb) => Math.atan(Math.tan(halb) / 3);

/** Richtung zur Sonne (Bogenmaß) zur Stunde, wie place.js · sky */
export const sonnenrichtung = (place, uhr) => (((place.snap.luft?.sunAz || 0) + ((uhr - 12.5) / 24) * TAU * 57.29578 * 0.9) * Math.PI) / 180;

/** Ein Blick von x, z in Richtung b auf den Ort o, in Zahlen von 0 bis 1 */
export function merkmale(place, o, x, z, b, R, sun, halb = 0.24) {
  const h = place.h, dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz), q = Math.abs(wrap(Math.atan2(dx, -dz) - b)), mitte = (F, n = 3) => { let s = 0, w = 0; for (let j = -n; j <= n; j++) { const k = ((Math.round((b / TAU) * STRAHLEN + j) % STRAHLEN) + STRAHLEN) % STRAHLEN, g = 1 - Math.abs(j) * 0.2; s += F[k] * g; w += g; } return s / w; };
  let bl = 0; const M = {}; for (const [e, s] of [[9, -0.2], [16, 0.15], [28, -0.1], [44, 0.2]]) { const px = x + Math.sin(b + s) * e, pz = z - Math.cos(b + s) * e, py = h(px, pz); bl += maske(px, pz, py, Math.hypot(h(px + 3, pz) - py, h(px, pz + 3) - py) / 3, 0, M).bluet * 0.25; }
  const seit = Math.max(0.3, 0.95 * halb), holz = (w, e) => { const px = x + Math.sin(b + w) * e, pz = z - Math.cos(b + w) * e; return wald(px, pz, h(px, pz), 0.1); }, vorn = Math.max(holz(0, 24), holz(-0.12, 50), holz(0.12, 50), holz(0, 85)), rand = Math.min(1, 0.5 * (holz(-seit, 40) + holz(seit, 40) + holz(-0.85 * seit, 70) + holz(0.85 * seit, 70)));
  return [glocke(q, drittel(halb), 0.35 * halb), glocke(Math.atan(o.R / d), klemm(0.95 * halb, 0.2, 0.4), 0.14), klemm(mitte(R.see), 0, 1), klemm(mitte(R.kanten) / 2.2, 0, 1), glocke(Math.abs(wrap(b - sun)), 0.95, 0.6), klemm(mitte(R.auf, 2), 0, 1) * (1 - vorn), rand, klemm(bl, 0, 1)];
}
export const guete = (f, w) => f.reduce((s, v, i) => s + v * w[i], 0);

/** Sucht rings um einen Ort die beste Stelle. Arbeitet in kleinen Stücken, damit das Bild nicht stockt (Generator: jedes yield gibt die Zeit zurück) */
export function* suche(place, o, w, uhr = 17.5, halb = 0.24) {
  const h = place.h, seite = drittel(halb), sun = sonnenrichtung(place, uhr), sea = place.snap.land?.sea || 0; let best = null;
  for (const [ring, dr] of [50, 105, 170, 250].entries()) for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU + ring * 0.12, r = o.R * 1.25 + dr, x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r, y = h(x, z); if (y < sea + 1.4 || y > 260) continue; const s = Math.hypot(h(x + 2, z) - y, h(x, z + 2) - y) / 2; if (s > 0.3) continue; if (place.orte.frei && !place.orte.frei(x, z, 1, 8)) continue; if (place.collision?.insideBuilding?.(x, z, y + 1) || wald(x, z, y, s) > 0.55) continue;
    const auge = y + 1.7, ziel = Math.max(o.basis || 0, h(o.x, o.z)) + 14, dx = o.x - x, dz = o.z - z; let frei = true; for (let k = 1; k < 8 && frei; k++) { const t = k / 8; if (h(x + dx * t, z + dz * t) > auge + (ziel - auge) * t) frei = false; } if (!frei) continue;
    const R = rundblick(h, x, z, auge), zu = Math.atan2(dx, -dz); for (const v of [-seite, seite]) { const b = zu + v, px = x + Math.sin(b) * STEIN, pz = z - Math.cos(b) * STEIN; if (Math.abs(h(px, pz) - y) > 0.95) continue; const f = merkmale(place, o, x, z, b, R, sun, halb), g = guete(f, w) - 1.2 * s; if (!best || g > best.g) best = { x, z, b: ((b % TAU) + TAU) % TAU, v: Math.sign(v), f: f.map((q) => Math.round(1000 * q) / 1000), g }; } yield null;
  }
  return best;
}
/** Lernen aus dem Hinschauen: Eine Stelle, an der jemand länger blieb als sonst, macht ihre Merkmale wichtiger. Jede Regel bleibt in festen Grenzen, damit ein einzelner Nachmittag nichts umwirft */
export function lerne(Z, f, sekunden) {
  const y = klemm(Math.log(1 + sekunden) / Math.log(41), 0, 1); Z.n = (Z.n || 0) + 1; Z.my = Z.my === undefined ? 0.45 : Z.my; Z.mf ||= f.map(() => 0.5); const k = Math.max(0.06, 1 / (Z.n + 4)), erwartet = Z.my + 0.25 * f.reduce((s, v, i) => s + (Z.w[i] / START[i] - 1) * (v - Z.mf[i]), 0), rest = klemm(y - erwartet, -0.6, 0.6);
  Z.w = Z.w.map((w, i) => { const e = rest * (f[i] - Z.mf[i]) * 0.55; return Math.round(1000 * klemm(w + START[i] * e, START[i] * 0.35, START[i] * 2.4)) / 1000; }); Z.my += k * (y - Z.my); Z.mf = Z.mf.map((m, i) => m + k * (f[i] - m)); (Z.proben ||= []).push([Math.round(sekunden), ...f]); if (Z.proben.length > 60) Z.proben.shift(); return Z;
}
export const leer = () => ({ v: 1, an: true, w: [...START], n: 0, orte: {}, proben: [] });
const SCHL = 'genesis.regieblick';
export async function zustand(app) { try { const j = await app.store?.get(SCHL, null); if (j?.v === 1 && Array.isArray(j.w) && j.w.length === ANZ && j.w.every(Number.isFinite)) return { ...leer(), ...j }; } catch { /* dann von vorn */ } return leer(); }
export const merke = (app, Z) => app.store?.set(SCHL, Z).catch?.(() => {});

let bau = null;
/** Der Rahmen: zwei Pfosten, zwei Balken, ein Stein. Einmal gebaut, für alle benutzt */
function form() {
  if (bau) return bau; const k = (b, h, t, x, y, z, f) => { const g = new THREE.BoxGeometry(b, h, t, 1, 1, 1).toNonIndexed(), p = g.attributes.position, c = new Float32Array(p.count * 3), F = new THREE.Color(f); for (let i = 0; i < p.count; i++) { const v = 0.9 + 0.16 * Math.sin(p.getX(i) * 9 + p.getY(i) * 5 + p.getZ(i) * 13); p.setXYZ(i, p.getX(i) * (1 - 0.02 * Math.abs(p.getY(i))) + x, p.getY(i) + y, p.getZ(i) + z); c.set([F.r * v, F.g * v, F.b * v], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g; };
  /* Ein offenes Tor aus zwei Pfosten und zwei Balken: Es rahmt den Blick auch hochkant */ const T = [k(0.17, 5, 0.17, -1.12, 0.72, 0, '#4a4038'), k(0.18, 5, 0.17, 1.12, 0.72, 0, '#443a32'), k(1.5, 0.17, 0.24, -0.68, 3.28, 0, '#514539'), k(1.5, 0.17, 0.24, 0.68, 3.28, 0, '#4d4237'), k(2.4, 0.1, 0.12, 0, 2.9, 0, '#463c33')], S = new THREE.CylinderGeometry(0.62, 0.7, 0.34, 9, 1).toNonIndexed(), p = S.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), e = 1 + 0.07 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 5); p.setXYZ(i, p.getX(i) * e, p.getY(i) - 0.08, p.getZ(i) * e); const v = 0.92 + 0.12 * Math.sin(a * 4); c.set([0.36 * v, 0.355 * v, 0.33 * v], i * 3); } S.setAttribute('color', new THREE.BufferAttribute(c, 3)); S.computeVertexNormals();
  const n = T.reduce((s, g) => s + g.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3); let i = 0; for (const g of T) { P.set(g.attributes.position.array, i); N.set(g.attributes.normal.array, i); C.set(g.attributes.color.array, i); i += g.attributes.position.array.length; g.dispose(); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('color', new THREE.BufferAttribute(C, 3)); G.computeBoundingSphere(); return (bau = { G, S, M: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 }) });
}

export class Regieblick {
  constructor(spiel) { this.sp = spiel; this.place = null; this.Z = null; this.L = new Map(); this.lauf = null; this.t = 0; this.da = null; this.nr = 0; }
  get app() { return this.sp.app; }
  async betritt(place) { const nr = ++this.nr; this.raeume(); this.place = null; if (place.welt || !place.orte?.alle?.length) return; const Z = (this.Z ||= await zustand(this.app)); if (nr === this.nr && Z.an) this.place = place; }
  schluessel(o) { return `${o.id}`; }
  raeume() { this._gehe(); for (const q of this.L.values()) q.m?.removeFromParent(); this.L.clear(); this.lauf = null; }
  verlasse() { this.nr++; this.raeume(); this.place = null; }
  /** Blickrichtung zu dieser Stelle, passend zu der Art, wie das Gerät gerade gehalten wird */
  _richtung(o, B) { return Math.atan2(o.x - B.x, -(o.z - B.z)) + (B.v || 1) * drittel(halbwinkel(this.app.engine.camera)); }
  /** Rahmen und Stein an ihren Platz: der Stein unter die Füße, der Rahmen in Blickrichtung davor. Dreht jemand das Gerät, rückt der Rahmen beim nächsten Hinsehen nach */
  _setze(q) { const h = this.place.h, { B, m } = q, b = (q.b = this._richtung(q.o, B)), rx = B.x + Math.sin(b) * STEIN, rz = B.z - Math.cos(b) * STEIN; q.y = h(B.x, B.z); /* Liegt der Boden dort tiefer, stehen die Pfosten länger im Hang: Der Balken bleibt über dem Blick */ m.position.set(rx, Math.max(h(rx, rz), q.y - 0.1), rz); m.rotation.y = -b; m.children[0].position.set(0, q.y - m.position.y, STEIN); return q; }
  _stelle(o, B) { const F = form(), m = new THREE.Mesh(F.G, F.M), stein = new THREE.Mesh(F.S, F.M); m.castShadow = m.receiveShadow = stein.castShadow = stein.receiveShadow = true; m.name = 'regieblick'; m.add(stein); this.app.engine.scene.add(m); return this._setze({ o, B, m, b: 0, y: 0 }); }
  /** Das Land kann sich seit dem Suchen verändert haben: Liegt die Stelle nun im Wasser oder am Steilhang, wird neu gesucht */
  _taugt(o, B) { const h = this.place.h, y = h(B.x, B.z), b = this._richtung(o, B); return y > (this.place.snap.land?.sea || 0) + 0.8 && Math.abs(h(B.x + Math.sin(b) * STEIN, B.z - Math.cos(b) * STEIN) - y) < 1.7; }
  frame(dt, Li, nah) {
    if (!this.place) return; const P = this.app.player.pos; this.t += dt;
    /* Suchen: immer nur ein Ort, höchstens anderthalb Millisekunden je Bild, der nächste zuerst */
    if (!this.lauf && this.t > 1.2) { this.t = 0; let b = null, bd = 900; for (const o of this.place.orte.alle) { const k = this.schluessel(o), d = Math.hypot(o.x - P.x, o.z - P.z); if (d < bd && this.Z.orte[k] === undefined) { bd = d; b = o; } } if (b) this.lauf = { o: b, g: suche(this.place, b, this.Z.w, 17.5, halbwinkel(this.app.engine.camera)) }; }
    if (this.lauf) { const t0 = performance.now(); let r; do { r = this.lauf.g.next(); } while (!r.done && performance.now() - t0 < 1.5); if (r.done) { const B = r.value; this.Z.orte[this.schluessel(this.lauf.o)] = B ? { x: B.x, z: B.z, v: B.v, f: B.f } : null; this.lauf = null; merke(this.app, this.Z); } }
    for (const o of this.place.orte.alle) { const k = this.schluessel(o), B = this.Z.orte[k]; if (!B) continue; const d = Math.hypot(B.x - P.x, B.z - P.z), q = this.L.get(k); if (!q && d < NAH) { if (this._taugt(o, B)) this.L.set(k, this._stelle(o, B)); else delete this.Z.orte[k]; } else if (q && d > FERN) { q.m.removeFromParent(); this.L.delete(k); } }
    let hier = null; for (const q of this.L.values()) if (Math.hypot(q.B.x - P.x, q.B.z - P.z) < 6) hier = q; const rig = this.app.rig;
    if (hier && Math.abs(P.y - hier.y) < 3) { nah.push({ x: hier.B.x, y: hier.y, z: hier.B.z, r: 2.4, was: this.sieht ? 'rbZurueck' : 'rbSehen', tu: () => (this.sieht ? this._gehe() : this._sieh(hier)) }); if (this.da !== hier) { this._lerne(); this.da = hier; this.blick = 0; } /* Gezählt wird nur, wer wirklich in diese Richtung schaut und dabei stehen bleibt */ const v = Math.hypot(this.app.player.vel?.x || 0, this.app.player.vel?.z || 0); if (Math.abs(wrap(rig.bearing - hier.b)) < 0.7 && v < 0.6 && document.visibilityState === 'visible') this.blick += dt; } else if (this.da) { this._gehe(); this._lerne(); this.da = null; }
    if (this.sieht) { const s = this.sieht; s.t = Math.min(1, s.t + dt / 0.9); const u = s.t * s.t * (3 - 2 * s.t); if (s.t < 1) { rig.bearing = s.b0 + wrap(s.q.b - s.b0) * u; rig.pitch = s.p0 + (s.p1 - s.p0) * u; } if (Math.hypot(s.q.B.x - P.x, s.q.B.z - P.z) > 3.2) this._gehe(); }
  }
  /** Auf Wunsch: Augen der Figur, Blick durch den Rahmen auf den Ort. Danach gehört die Kamera sofort wieder dem Spieler */
  _sieh(q) { const rig = this.app.rig, o = q.o; this._setze(q); const d = Math.hypot(o.x - q.B.x, o.z - q.B.z), fuss = Math.atan2(Math.max(o.basis || 0, this.place.h(o.x, o.z)) - (q.y + 1.7), d), v = drittel(((this.app.engine.camera.fov || 55) * Math.PI) / 360); /* Der Fuß des Ortes liegt auf der unteren Drittellinie, darüber bleibt Himmel für sein Zeichen */ this.sieht = { q, t: 0, b0: rig.bearing, p0: rig.pitch, p1: klemm(-(fuss + v), -0.34, 0.08), erst: rig.firstPerson }; rig.firstPerson = true; }
  _gehe() { if (!this.sieht) return; this.app.rig.firstPerson = this.sieht.erst; this.sieht = null; }
  _lerne() { if (this.da && this.blick > 1.5 && this.Z) { lerne(this.Z, this.da.B.f, this.blick); merke(this.app, this.Z); } this.blick = 0; }
}
