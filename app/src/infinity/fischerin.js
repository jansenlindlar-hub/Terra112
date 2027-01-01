// „Zur Fischerin“: die erste spielbare Minute von TERRA INFINITY.
//
//   Stufe       Vor dem kleinen Leuchtturm stehen beide gleich hoch. Rollen tauschen: einmal mit ihren Augen auf die eigene Figur sehen
//   Turm        Tür von 0,82 m, Wendeltreppe, oben ein Balken in 1,55 m Höhe. Auf dem Tisch am Fenster liegt die alte Muschel
//   Kerbe       Berühren, kleiner werden, in der Schlucht stehen. Im Wassertropfen steht das Fenster auf dem Kopf
//   Aufnehmen   Am ersten Zeichen nimmt sie die Muschel in die Hand, hebt, neigt und dreht sie. Man läuft weiter und bleibt, wo man ist
//   Zurück      Jederzeit: Man wächst dort hinaus, wo die Muschel in diesem Augenblick ist, an einen freien Platz neben dem Tisch
//
// Die Muschel bewegt sich als Funktion der Zeit (lage). Gespeichert werden die Stelle in der Kerbe und diese Zeit, sonst nichts. Der Spielstand der Welt bleibt unberührt:
// Turm, Fischerin und Tür gehören diesem Teil allein (terra.infinity.fischerin).

import * as THREE from '../../vendor/three.min.js';
import { bus } from '../core/events.js';
import { extendStrings, getLanguage, t } from '../ui/i18n.js';
import { neu } from './schalter.js';
import { Kerbe } from './kerbe.js';
import { MARKEN, boden, TROPFEN } from './muschel.js';
import { Qachse, Qmal, Qum, Rahmen, dreh } from './rahmen.js';
import { TURM, rund } from './fischerturm.js';
import { zweiGlieder } from '../figur/greifen.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), glatt = (a, b, x) => { const q = klemm((x - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); }, warte = (ms) => new Promise((r) => setTimeout(r, ms)), FACH = 'terra.infinity.fischerin', SCHRUMPFT = 3.4;
extendStrings({
  de: { fiTausch: 'Rollen tauschen', fiRede: 'Mit Marit reden', fiTuerAuf: 'Tür öffnen', fiTuerZu: 'Tür schließen', fiKerbe: 'Die Kerbe berühren', fiZurueck: 'Zurückwachsen', fiMarke: 'Zeichen berühren', fiWeiter: 'In der Muschel weiterlaufen', fiHaftet: 'Hier hältst du dich an der Muschel fest. Was lose liegt, rollt dorthin, wo wirklich unten ist.', fiHebt: 'Marit nimmt die Muschel in die Hand.', fiZwei: 'Das zweite Zeichen. Schau in den Tropfen: Das Fenster ist noch da.', fiGruss: '„Da bist du ja. Komm mit hinauf, ich will dir etwas zeigen. Und pass oben auf den Balken auf.“', fiOben: '„Sie ist älter als der Turm. Siehst du die Kerbe? Fass sie an, aber halt dich fest.“', fiEng: 'Hier ist kein Platz zum Wachsen. Geh ein Stück weiter oder kehre zu Marit zurück.', fiFern: 'Der Turm der Fischerin steht an der Kalkküste.' },
  en: { fiTausch: 'Swap places', fiRede: 'Talk to Marit', fiTuerAuf: 'Open the door', fiTuerZu: 'Close the door', fiKerbe: 'Touch the notch', fiZurueck: 'Grow back', fiMarke: 'Touch the mark', fiWeiter: 'Keep walking in the shell', fiHaftet: 'Down here you hold on to the shell. Loose things roll to where down really is.', fiHebt: 'Marit picks the shell up.', fiZwei: 'The second mark. Look into the drop: the window is still there.', fiGruss: '“There you are. Come up with me, I want to show you something. And mind the beam upstairs.”', fiOben: '“It is older than the tower. See the notch? Touch it, but hold on.”', fiEng: 'There is no room to grow here. Move a little or go back to Marit.', fiFern: 'The fisherwoman’s tower stands on the chalk coast.' },
});

const OG = TURM.oben, [TX, TZ] = rund(TURM.tisch.a, TURM.tisch.r), Y0 = OG + TURM.tisch.h + 0.041, ZUM = [Math.sin(TURM.tisch.a), Math.cos(TURM.tisch.a)];
/** Wo die Muschel ist: T [m] und Drehung im Zimmer. tau: Sekunden, seit Marit sie nimmt; davor liegt sie auf dem Tisch */
export function lage(tau) {
  const h = glatt(0.4, 3.6, tau), s = glatt(2.6, 7.5, tau), u = Math.max(0, tau - 2.6), yaw = -0.6 + s * 0.95 * Math.sin(0.29 * u), nick = s * 0.44 * Math.sin(0.41 * u), roll = s * 0.4 * Math.sin(0.25 * u + 0.4 * s) + 0.06 * h;
  return { T: [TX - ZUM[0] * 0.24 * h + 0.03 * s * Math.sin(0.33 * u), Y0 + 0.36 * h + 0.045 * s * Math.sin(0.47 * u), TZ - ZUM[1] * 0.24 * h + 0.03 * s * Math.cos(0.27 * u)], R: Qmal(Qachse(0, 1, 0, yaw + TURM.tisch.a), Qmal(Qachse(1, 0, 0, nick), Qachse(0, 0, 1, roll))) };
}
export const WEG = (() => { const W = TURM.treppe, L = [[0, 0.2, 4.0], [0, 0.2, 3.3], [0, 0.2, 2.6], [0.7, 0.2, 2.2]]; for (let i = 0; i <= 26; i++) { const a = W.a0 + 0.12 + (i / 26) * (TURM.loch.bis - W.a0 - 0.12), [x, z] = rund(a, 2.4); L.push([x, 0.2 + ((a - W.a0) / (2 * Math.PI)) * W.steig, z]); } for (const [a, r] of [[6.02, 2.3], [6.35, 1.9], [6.9, 1.35]]) { const [x, z] = rund(a, r); L.push([x, OG, z]); } const [x, z] = rund(TURM.tisch.a, TURM.tisch.r - 0.72); L.push([x, OG, z]); return L; })();

export class Fischerin {
  constructor(app) {
    this.app = app; this.phase = 'aus'; this.zeit = 0; this.ab = null; this.kerbe = new Kerbe(app); this.b = null; this.q = null; this.tuer = null; this.wer = 0; this.protokoll = [];
    bus.on('dinge:betreten', ({ fach }) => { this._weg(); if (fach === 'w0' && neu.fischerin) this._bald = 1.2; }); addEventListener('pagehide', () => this.sichere()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.sichere(); });
  }
  get S() { return this.app.genesis?.spiel || null; }
  get an() { return this.phase === 'schrumpft' || this.phase === 'kerbe' || this.phase === 'waechst'; }
  get tau() { return this.filmTau ?? (this.ab === null ? -1 : this.zeit - this.ab); }          // filmTau: im Film gilt die aufgezeichnete Stelle (mitschnitt.js)

  // ───────────────────────────────────────────────────────────── Der Ort ──
  /** Eine Stelle nahe am Hafen, eben, frei, mit Meer vor dem Fenster */
  _suche() {
    const S = this.S, R = S.schoepf.region, p = S.place, h = (x, z) => p.h(x, z), sea = p.snap.land.sea || 0, V = R.p?.viertel || [], m = V.find((v) => v.art === 'pfahl') || V[0]; if (!m) return null; const L = S.bauh.s.L.filter((b) => b.w === S.bauh._welt() && b.was !== 'fischerturm'), D = this.app.infinity.dinge.anfang; let best = null, bn = 1e9;
    for (let i = 0; i < 700; i++) { const a = i * 2.39996, d = 16 + 5.2 * Math.sqrt(i), x = m.x + Math.sin(a) * d, z = m.z + Math.cos(a) * d, y = h(x, z); if (y < sea + 1.1 || y > sea + 9) continue; if (L.some((b) => Math.hypot(b.x - x, b.z - z) < b.R + 11) || (D && Math.hypot(D.x - x, D.z - z) < 11)) continue; let n = 0; for (let k = 0; k < 12; k++) n = Math.max(n, Math.abs(h(x + Math.sin(k * 0.524) * 5.5, z + Math.cos(k * 0.524) * 5.5) - y)); if (n > 0.9) continue; let w = 0, s = 1e9; for (let k = 0; k < 24; k++) { const b = k * 0.2618; for (let q = 8; q < 70; q += 4) if (h(x + Math.sin(b) * q, z + Math.cos(b) * q) < sea - 0.3) { if (q < s) { s = q; w = b; } break; } } if (s > 60) continue; const g = d * 0.6 + s * 0.8 + n * 14; if (g < bn) { bn = g; best = { x, z, d: w - TURM.fenster.a }; } } return best;
  }
  stelle() {
    const S = this.S, B = S?.bauh, p = S?.place; if (!B || !S.schoepf.region?.p || !p?.welt) return false; let b = B.s.L.find((q) => q.was === 'fischerturm' && q.w === B._welt()); const j = this._lies(); if (!b) { const o = j?.ort || this._suche(); if (!o) return false; b = B.setze({ g: { was: 'fischerturm', v: 2, s: 7, gross: 1, hoch: 1, schlank: 1, ecken: 5, tuerme: 0, spitz: 0, dach: 0, schmuck: 0, fahnen: 0, licht: 1 }, x: o.x, z: o.z, d: o.d, name: 'Marits Turm', von: 'Marit' }); b.kurz = 1; b.f = 1; b.e = 1; this.ort = o; } this.b = b;          // kurz: Er steht nie im Spielstand der Welt
    this.welt = new Rahmen('WELT'); this.zimmer = new Rahmen('ZIMMER', { eltern: this.welt, e: 0, T: [b.x, b.y, b.z], R: Qachse(0, 1, 0, b.d), bindung: 'fischerturm' }); this.muschel = new Rahmen('MUSCHEL_KERBE', { eltern: this.zimmer, e: -3, lage: () => lage(this.tau), bindung: 'muschel' }); this.muschel.lage = (z) => lage(this.ab === null ? -1 : z - this.ab);
    const M = this.kerbe.baueMuschel(); this.app.engine.scene.add(M); M.matrixAutoUpdate = true; this._marit(); this._tuer(); this.phase = 'stufe'; this.wer = 0; return true;
  }
  _weg() { if (this.an) { this.kerbe.verlasse(); delete document.body.dataset.klein; } this.phase = 'aus'; if (this.q) { this.S?.schoepf?.region?.leute?._weg(this.q); this.q = null; } this.kerbe.muschel.removeFromParent(); this.kerbe.ruhe(); this.b = null; this.tuer = null; this.keil = null; }
  /** Punkt des Zimmers in der Welt */
  _w(p) { return this.zimmer.hinauf(p); }
  _marit() { const L = this.S.schoepf.region.leute, q = (this.q = { i: 90001, b: 'fischer', art: 'f', volk: 'steg', s: 26, n: 'Marit', fig: null, d: 9, v: 0, x: 0, z: 0, y: 0, yaw: 0 }); L._zeig(q); this._maritAuf(0); }
  _maritAuf(u) { const q = this.q, i = Math.min(WEG.length - 2, Math.floor(u)), f = u - i, a = WEG[i], b = WEG[i + 1], p = this._w([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]); q.x = p[0]; q.y = p[1]; q.z = p[2]; }
  /** Die Tür ist ein Ding mit Gewicht (dinge.js): Man drückt sie auf, der Wind schlägt sie zu, ein Keil hält sie */
  _tuer() { const D = this.app.infinity.dinge; if (!D.raum) return; const T = TURM.tuer, a = this._w([T.x, 0, T.z]); this.tuer = D.tuer({ x: a[0], y: this.b.y + 0.21, z: a[2], d0: this.b.d, von: 0, bis: 1.85, winkel: 0.02 }); const k = this._w([0.34, 0, 2.0]); if (!D.L.some((q) => q.woher === 'fischerin') && D.fach) this.keil = D.neu('keil', { x: k[0], y: this.b.y + 0.24, z: k[2], yaw: this.b.d + 1.2, woher: 'fischerin' }); }

  // ───────────────────────────────────────────────────────────── Taste „Zur Fischerin“ ──
  async los() {
    const app = this.app; if (app.world?.own === undefined || !this.S) return false; app.ui.menu.close?.(); const S = this.S.schoepf; if (S.welt !== 'w0') { const w = S.welten.finde('w0'); if (!w) { this.S.sage?.(t('fiFern'), 6000); return false; } await S.welten.hinein(w, { still: true }); } for (let i = 0; i < 160 && !(S.region.p && this.app.infinity.dinge.raum); i++) await warte(250); if (!this.b && !this.stelle()) return false;
    const P = app.player, p = this._w([0.8, 0.2, 4.68]);          /* mitten auf der oberen Stufe, nicht an ihrer Kante (die liegt bei 5,09) */ this.phase = 'stufe'; this.wer = 0; this.ab = null; if (this.q) { /* beim zweiten Mal steht Marit sonst noch auf der Treppe */ this._maritAuf(0); this.q.v = 0; } P.spawn(p[0], p[2], p[1], 0, 'walk'); P.pos.y = this.b.y + 0.2; for (let i = 0; i < 120; i++) { await warte(250); const R = this.S.bauh.R.get(this.b.i); if (R?.fest?.neu && this.q?.fig) break; } const q = this.q; P.heading = Math.atan2(q.x - P.pos.x, -(q.z - P.pos.z)); P.pos.y = Math.max(P.pos.y, app.world.ground(P.pos.x, P.pos.z)); app.rig.snap(P); app.rig.bearing = P.heading; return true;
  }

  // ───────────────────────────────────────────────────────────── Jedes Bild ──
  frame(dt) {
    if (this._bald > 0 && (this._bald -= dt) <= 0 && !this.b) { if (!this.stelle()) this._bald = 1.5; } if (!this.b || !this.S?.place) return; if (this.an || this.phase === 'oben') this.zeit += dt; else this.zeit += dt; const P = this.app.player, M = this.kerbe.muschel; this._maritLebt(dt, P);
    if (!this.an) { const l = lage(this.tau), T = this._w(l.T), R = Qmal(this.zimmer.R, l.R); M.position.set(...T); M.quaternion.set(...R); M.scale.setScalar(0.001); M.visible = Math.hypot(P.pos.x - T[0], P.pos.z - T[2]) < 60; }
    // Der Wind: Steht die Tür offen und hält sie nichts, schlägt sie irgendwann zu
    const D = this.tuer; if (D && D.winkel > 0.35 && !this.an) { this._boe = (this._boe ?? 14) - dt; if (this._boe < 0) { this._boe = 11 + 9 * Math.random(); D.feder = 95; D.weck(); this._boeAus = 1.6; } } if (D && this._boeAus > 0 && (this._boeAus -= dt) <= 0) D.feder = 0;
    if ((this._sT = (this._sT || 0) + dt) > 0.5) { this._sT = 0; if (this.an) this.sichere(); }
  }
  /** Marit wartet, geht voraus, steht am Tisch, hält die Muschel */
  _maritLebt(dt, P) {
    const q = this.q, f = q?.fig; if (!q) return; const d = (q.d = Math.hypot(P.pos.x - q.x, P.pos.z - q.z)); if (!f) { if (d < 80) this.S.schoepf.region.leute._zeig(q); return; } let v = 0; const ziel = this.phase === 'hinauf' ? WEG.length - 1 : null;
    if (ziel !== null) { const vorn = d > 5.5 && this.wer > 2 ? 0 : 1, i = Math.min(WEG.length - 2, Math.floor(this.wer)), a = WEG[i], b = WEG[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 0.1; v = 1.15 * vorn; if (this.tuer && this.wer > 0.2 && this.wer < 2.4 && this.tuer.winkel < 1.3) { this.tuer.wv += 5 * dt; this.tuer.weck(); } const p0 = [q.x, q.z]; this.wer = Math.min(ziel, this.wer + (v * dt) / l); this._maritAuf(this.wer); const dx = q.x - p0[0], dz = q.z - p0[1]; if (Math.hypot(dx, dz) > 1e-4) q.yaw += Math.atan2(Math.sin(Math.atan2(dx, dz) - q.yaw), Math.cos(Math.atan2(dx, dz) - q.yaw)) * Math.min(1, dt * 7); if (this.wer >= ziel) { this.phase = 'oben'; this.S.sage?.(t('fiOben'), 9000); } }
    else { const zu = this.phase === 'oben' || this.an ? this._w([TX, 0, TZ]) : [P.pos.x, 0, P.pos.z], s = this.phase === 'oben' && this.ab === null && d < 2.4 && !this.an ? [P.pos.x, 0, P.pos.z] : zu, w = Math.atan2(s[0] - q.x, s[2] - q.z); q.yaw += Math.atan2(Math.sin(w - q.yaw), Math.cos(w - q.yaw)) * Math.min(1, dt * 3); }
    q.v += (v - q.v) * Math.min(1, dt * 6); f.root.position.set(q.x, q.y, q.z); f.root.rotation.y = q.yaw; const B = this.wer, buck = this.phase === 'hinauf' ? glatt(29.4, 30.2, B) * (1 - glatt(31.2, 32, B)) : 0; f.root.rotation.x = 0.3 * buck; f.root.position.y -= 0.1 * buck; f.update(dt, { mode: q.v < 0.12 ? 'idle' : 'walk', speed: q.v, turn: 0, night: this.S.place.dunkel || 0 }); if (!q.kleid && f.figure && !f.figure.mannequin) { this.S.schoepf.region.leute._zieheAn(q); this.arme = null; } this._haende(f);
  }
  /** Beide Hände an den Rand der Muschel: Die Muschel bestimmt, die Arme folgen */
  _haende(f) {
    const k = glatt(-0.2, 0.9, this.tau); if (k <= 0 || !f.figure) return; if (!this.arme) { const o = f.figure.object, b = (n) => o.getObjectByName(`Bip01_${n}`); this.arme = ['R', 'L'].map((s) => ['UpperArm', 'Forearm', 'Hand'].map((n) => b(`${s}_${n}`))); if (this.arme.flat().some((x) => !x)) { this.arme = null; return; } } f.root.updateMatrixWorld(true); const l = lage(this.tau), Z = this.zimmer, seite = [Math.cos(this.q.yaw), -Math.sin(this.q.yaw)], V = (this._v ||= [0, 1, 2, 3].map(() => new THREE.Vector3())), T = Z.hinauf(l.T);
    this.arme.forEach(([a, u, h], i) => { let best = null, bn = -1e9; for (let w = 0; w < 24; w++) { const x = 96 * Math.sin(w * 0.2618), z = -6 + 88 * Math.cos(w * 0.2618), p = Z.hinauf([l.T[0], l.T[1], l.T[2]].map((v, n) => v + dreh(l.R, [x * 0.001, -0.038, z * 0.001])[n])), g = ((p[0] - T[0]) * seite[0] + (p[2] - T[2]) * seite[1]) * (i ? 1 : -1) - 0.35 * Math.hypot(p[0] - this.q.x, p[2] - this.q.z); if (g > bn) { bn = g; best = p; } } const aus = [best[0] - T[0], 0, best[2] - T[2]], n = Math.hypot(aus[0], aus[2]) || 1; h.getWorldPosition(V[0]); V[1].set(best[0] + (aus[0] / n) * 0.05 - Math.sin(this.q.yaw) * 0.07, best[1] - 0.035, best[2] + (aus[2] / n) * 0.05 - Math.cos(this.q.yaw) * 0.07); V[0].lerp(V[1], k); V[2].set(seite[0] * (i ? 1 : -1) * 0.5, -1, seite[1] * (i ? 1 : -1) * 0.5); zweiGlieder(a, u, h, V[0], V[2]); });
  }

  // ───────────────────────────────────────────────────────────── Was man tun kann ──
  nah(nah) {
    if (!this.b) return; const P = this.app.player.pos, hier = (was, tu, r = 0.6) => nah.push({ x: P.x, y: P.y + 1, z: P.z, r, was, tu }), q = this.q;
    if (this.an) { nah.length = 0; if (this.phase !== 'kerbe') return; hier('fiZurueck', () => this.wachse()); return; }
    if (this.phase === 'stufe' && q?.d < 4) nah.push({ x: q.x, y: q.y + 1, z: q.z, r: 4, was: 'fiRede', tu: () => this.rede() }); if (q && q.d < 2.6 && (this.phase === 'oben' || this.phase === 'hinauf') && this.wer > 0.5) nah.push({ x: q.x, y: q.y + 1, z: q.z, r: 1.6, was: 'fiTausch', tu: () => this.tausche() });
    const D = this.tuer; if (D && Math.hypot(P.x - D.x, P.z - D.z) < 1.6 && Math.abs(P.y - (D.y - 1)) < 1) nah.push({ x: D.x, y: P.y + 1, z: D.z, r: 1.5, was: D.winkel > 0.5 ? 'fiTuerZu' : 'fiTuerAuf', tu: () => { D.wv = D.winkel > 0.5 ? -2.4 : 2.6; D.feder = 0; D.weck(); } });
    if (this.phase === 'oben' || this.phase === 'hinauf' || this.phase === 'stufe') { const m = this._w(lage(this.tau).T), l = Math.hypot(m[0] - P.x, m[2] - P.z); if (l < 1.5 && Math.abs(m[1] - P.y - 0.8) < 1.1) nah.push({ x: m[0], y: P.y + 1, z: m[2], r: 1.5, was: 'fiKerbe', tu: () => this.schrumpfe() }); }
  }
  rede() { if (this.phase !== 'stufe') return; this.S.sage?.(t('fiGruss'), 8000); this.phase = 'hinauf'; bus.emit('fischerin:gruss', {}); setTimeout(() => this.tausche(), 400); }
  /** Rollentausch: fünf Sekunden durch ihre Augen auf die eigene Figur. Jede Berührung holt den Blick zurück */
  tausche(sek = 4.6) {
    const app = this.app, q = this.q, f = q?.fig; if (app.guide?.active || !f || this.an) return false; const t0 = performance.now(), aug = (f.height || 1.7) * 0.935, bei = () => (performance.now() - t0) / 1000, ende = () => { if (app.guide === G) { app.guide = null; app.rig.snap(app.player); app.rig.bearing = app.player.heading; } }, G = { active: true, tick() {}, arrived() {}, shifted() {}, loadAt: null, drive: () => { if (bei() > sek) ende(); return true; }, shoot: (dt) => { const P = app.player, x = q.x + Math.sin(q.yaw) * 0.16, z = q.z + Math.cos(q.yaw) * 0.16, y = q.y + aug, dx = P.pos.x - x, dz = P.pos.z - z, dy = P.pos.y + P.hoehe * 0.8 - y; f.root.visible = false; app.rig.film(dt, { x, y, z, yaw: Math.atan2(dx, -dz), pitch: -Math.atan2(dy, Math.hypot(dx, dz)), roll: 0, linse: 46 }, 1, 6); f.root.visible = true; } }; app.guide = G; addEventListener('pointerdown', ende, { once: true }); return true;
  }

  // ───────────────────────────────────────────────────────────── Hinein und hinaus ──
  schrumpfe(wo = null) {
    if (this.an || !this.b) return false; const P = this.app.player, K = this.kerbe; K.baue(); this.heim = { p: this.zimmer.hinab([P.pos.x, P.pos.y, P.pos.z]), h: P.heading - this.b.d }; const C = this.app.engine.camera; this.t = 0; this.bild0 = { p: this.muschel.hinab(this.zimmer.hinab([C.position.x, C.position.y, C.position.z]), this.zeit), q: Qmal(Qum(Qmal(this.zimmer.R, this.muschel.bei(this.zeit).R)), [C.quaternion.x, C.quaternion.y, C.quaternion.z, C.quaternion.w]) }; this.figur0 = this.muschel.hinab(this.heim.p, this.zeit); K.betritt(this.muschel, wo); K.licht = this._licht(); this.phase = 'schrumpft'; this.app.infinity.dinge.loslassen(); document.body.dataset.klein = '1'; bus.emit('fischerin:hinein', {}); return true;
  }
  wachse() { if (this.phase !== 'kerbe') return false; const o = this._platz(); if (!o) { this.S.sage?.(t('fiEng'), 6000); return false; } this.heim = o; this.t = 0; this.phase = 'waechst'; this._merkeReise('hinaus'); return true; }
  /** Freier Platz neben dem Tisch für die volle Größe; zuerst dort, wo man vorhin stand */
  _platz() { const H = this.app.player.hoehe, r = this.app.player.halb, C = this.app.world.collision, frei = (p) => { const [x, y, z] = this._w(p); for (let k = 0; k <= 4; k++) { const h = r + 0.02 + ((H * 0.98 - 2 * r) * k) / 4; if (C.abstand(x, y + h, z, r + 0.05) < r * 0.9) return false; } const g = C.roofAt(x, z, y + 0.3); return Math.abs(g - y) < 0.3; }; if (this.heim && frei(this.heim.p)) return this.heim; for (let i = 0; i < 60; i++) { const a = TURM.tisch.a + ((i % 2 ? 1 : -1) * Math.ceil(i / 2)) * 0.13, q = 0.9 + 0.14 * (i % 5), p = [Math.sin(a) * q, OG + 0.005, Math.cos(a) * q]; if (this.q && Math.hypot(...[0, 2].map((k) => this._w(p)[k] - [this.q.x, 0, this.q.z][k])) < 0.5) continue; if (frei(p)) return { p, h: TURM.tisch.a - this.b.d * 0 }; } return null; }
  /** Licht in der Schlucht: Fenster, Sonne (wenn sie hereinscheint), Lampe – als Richtungen der Welt */
  _licht() { const l = this._w(lage(this.tau).T), F = TURM.fenster, [x, z] = rund(F.a, TURM.innen), f = this._w([x, OG + (F.y0 + F.y1) / 2 + 0.15, z]), [u, v] = rund(TURM.tisch.a, 1.2), L = this._w([u, OG + 2.05, v]), env = this.app.env?.state || {}, s = env.lightDir, tag = 1 - (env.night || 0), C = this.app.world.collision; let sonne = null; if (s && tag > 0.3 && s.y > 0.02) { const frei = C.strahl({ x: l[0], y: l[1] + 0.05, z: l[2] }, { x: l[0] + s.x * 9, y: l[1] + 0.05 + s.y * 9, z: l[2] + s.z * 9 }); if (frei >= 1) sonne = [s.x, s.y, s.z]; } const n = (a) => [a[0] - l[0], a[1] - l[1], a[2] - l[2]]; return { fenster: n(f), lampe: n(L), sonne, kraft: sonne ? 4.4 : 0.35 + 1.75 * tag, farbe: sonne ? 0xfff0d8 : tag > 0.3 ? 0xdde9ff : 0x6f86b8, lampenkraft: 0.35 + 1.5 * (1 - tag), hell: 0.25 + 0.75 * tag }; }

  /** Statt player.update (app.js), solange man in der Kerbe ist */
  /** Am großen Tropfen in der Kerbe: Von hier geht es zum Mikrometer (reise/reise.js) */
  amTropfen() { const p = this.kerbe.spieler.pos, d = TROPFEN[0]; return this.phase === 'kerbe' && Math.hypot(p.x - d.x, p.z - d.z) < d.r + 1.7; }
  inDenTropfen() { this.sichere?.(); return this.app.infinity.reise.los({ route: 1, i: 0, neu: false, her: { zurueck: () => { this.app.engine.klein = this.kerbe; document.body.dataset.klein = '1'; } } }); }
  steuere(dt, inp) {
    const K = this.kerbe, leer = this.phase === 'kerbe' ? inp : { ...inp, moveX: 0, moveY: 0, jump: false }; K.steuere(dt, leer, this.zeit); if ((this._lT = (this._lT || 0) - dt) < 0) { this._lT = 0.3; K.licht = this._licht(); } const P = this.app.player, w = K._weltort([K.spieler.pos.x, K.spieler.pos.y, K.spieler.pos.z], this.zeit); this._anker(P, w);
    if (this.phase === 'schrumpft') { this.t += dt / SCHRUMPFT; if (this.t >= 1) { this.phase = 'kerbe'; this._merkeReise('hinein'); if (!this._gesagt) { this._gesagt = true; this.S.sage?.(t('fiHaftet'), 8000); } } } else if (this.phase === 'waechst') { this.t += dt / SCHRUMPFT; if (this.t >= 1) this._draussen(); }
    if (this.phase === 'kerbe') { const m = K.M; if (this.ab === null && m[0].da && Math.hypot(K.spieler.pos.x - MARKEN[0].x, K.spieler.pos.z - MARKEN[0].z) > 0.9) { this.ab = this.zeit; this.S.sage?.(t('fiHebt'), 5000); bus.emit('fischerin:hebt', {}); } if (m[1].da && !this._zwei) { this._zwei = true; this.S.sage?.(t('fiZwei'), 7000); bus.emit('fischerin:ziel', {}); } }
  }
  /** Die große Figur gibt es solange nicht; ihr Ort folgt der kleinen, damit Klang, Licht und Bewohner wissen, wo man ist */
  _anker(P, w) { P.pos.x = w[0]; P.pos.z = w[2]; P.pos.y = this.b.y + OG; P.vel.x = P.vel.y = P.vel.z = 0; P.mode = 'walk'; P.speed = 0; }
  figur(dt, nacht) { const K = this.kerbe, A = this.app.avatars; if (!this.an) { A.update(dt, this.app.player, nacht); return; } A.update(dt, K.spieler, nacht); const r = A.local?.root; if (!r) return; if (this.phase === 'kerbe') { r.scale.setScalar(1); return; } const s = this._s(), v = Math.min(1, s * 1.55), g = 10 ** (3 * (1 - v)), a = K.spieler.pos, b = this.phase === 'waechst' ? this.muschel.hinab(this.heim.p, this.zeit) : this.figur0, u = (g - 1) / 999; r.scale.setScalar(g);          // Die Figur wird rascher klein, als der Blick sich nähert: So verdeckt sie ihn nie
    r.position.set(a.x + (b[0] - a.x) * u, a.y + (b[1] - a.y) * u, a.z + (b[2] - a.z) * u); r.visible = true; }
  /** 0 groß … 1 klein */
  _s() { return this.phase === 'kerbe' ? 1 : this.phase === 'schrumpft' ? glatt(0, 1, klemm(this.t, 0, 1)) : this.phase === 'waechst' ? 1 - glatt(0, 1, klemm(this.t, 0, 1)) : 0; }
  /** Statt rig.update. Beim Schrumpfen nähert sich das Auge in gleichen Verhältnissen: je Sekunde dieselbe Vergrößerung */
  kamera(dt) {
    const K = this.kerbe; if (!this.an) { this.app.rig.update(dt, this.app.player); return this.app.rig.nahebene; } const nah = K.kamera(dt); if (this.phase === 'kerbe') { if (this._fort) { this._fort = false; if (this.q?.fig) this.q.fig.root.visible = true; } return nah; } const k = K.camera, s = this._s(), e = [K.spieler.pos.x, K.spieler.pos.y + 1.1, K.spieler.pos.z], p1 = [k.position.x, k.position.y, k.position.z], q1 = [k.quaternion.x, k.quaternion.y, k.quaternion.z, k.quaternion.w]; if (this.phase === 'waechst' && !this.bild1) { this.bild1 = this._blickAussen(); } const B = this.phase === 'waechst' ? this.bild1 : this.bild0, p0 = this.phase === 'waechst' ? this.muschel.hinab(B.z, this.zeit) : B.p, q0 = this.phase === 'waechst' ? Qmal(Qum(Qmal(this.zimmer.R, this.muschel.bei(this.zeit).R)), B.w) : B.q, a = [p0[0] - e[0], p0[1] - e[1], p0[2] - e[2]], b = [p1[0] - e[0], p1[1] - e[1], p1[2] - e[2]], la = Math.hypot(...a), lb = Math.hypot(...b), l = Math.exp(Math.log(la) * (1 - s) + Math.log(lb) * s), va = (this._va ||= new THREE.Vector3()).set(...a).divideScalar(la), vb = (this._vb ||= new THREE.Vector3()).set(...b).divideScalar(lb), dq = (this._dq ||= new THREE.Quaternion()).setFromUnitVectors(va, vb), h = (this._hq ||= new THREE.Quaternion()).identity().slerp(dq, s); va.applyQuaternion(h).multiplyScalar(l); k.position.set(e[0] + va.x, e[1] + va.y, e[2] + va.z); const Q0 = (this._q0 ||= new THREE.Quaternion()).set(...q0), Q1 = (this._q1 ||= new THREE.Quaternion()).set(...q1); k.quaternion.copy(Q0).slerp(Q1, glatt(0.25, 0.95, s)); k.near = Math.max(0.05, l * 0.004); k.far = Math.max(600, l * 6); k.updateProjectionMatrix(); K._folge(); { /* Steht Marit im Weg des Auges, tritt sie für diesen Augenblick aus dem Bild: Niemand soll durch ihren Rock fliegen */ const f = this.q?.fig; if (f) { const w = K._weltort([k.position.x, k.position.y, k.position.z], this.zeit), weg = Math.hypot(w[0] - this.q.x, w[2] - this.q.z) < 0.62; if (weg !== !!this._fort) { this._fort = weg; f.root.visible = !weg; } } } return klemm(l * 4e-5, 0.0022, 0.12);
  }
  /** Dorthin blickt die Kamera, wenn man wieder groß neben dem Tisch steht: Stelle im Zimmer, Drehung in der Welt */
  _blickAussen() { const h = this.heim, p = h.p, m = lage(this.tau).T, dx = m[0] - p[0], dz = m[2] - p[2], l = Math.hypot(dx, dz) || 1, H = this.app.player.hoehe, z = [p[0] - (dx / l) * 0.75, p[1] + 1.05 * H, p[2] - (dz / l) * 0.75], a = this._w(z), b = this._w(m), c = (this._bl ||= new THREE.PerspectiveCamera()); c.position.set(...a); c.up.set(0, 1, 0); c.lookAt(...b); return { z, w: [c.quaternion.x, c.quaternion.y, c.quaternion.z, c.quaternion.w] }; }
  _draussen() { if (this._fort) { this._fort = false; if (this.q?.fig) this.q.fig.root.visible = true; } delete document.body.dataset.klein; const P = this.app.player, h = this.heim, p = this._w(h.p), A = this.app.avatars; if (A.local) { A.local.root.scale.setScalar(1); } this.kerbe.verlasse(); this.app.engine.scene.add(this.kerbe.muschel); this.phase = 'oben'; const m = this._w(lage(this.tau).T); P.spawn(p[0], p[2], p[1], 0, 'walk'); P.pos.y = p[1]; P.heading = Math.atan2(m[0] - p[0], -(m[2] - p[2])); this.app.rig.snap(P); this.app.rig.bearing = P.heading; this.bild1 = null; this.app.engine.cut?.(); this.sichere(); bus.emit('fischerin:hinaus', {}); }
  _merkeReise(was) { const K = this.kerbe, p = K.spieler.pos, k = [p.x, p.y, p.z], l = this.muschel.bei(this.zeit); this.protokoll.push({ was, zeit: this.zeit, tau: this.tau, kind: k, T: l.T, R: l.R, zimmer: { T: this.zimmer.T, R: this.zimmer.R }, welt: K._weltort(k, this.zeit) }); if (this.protokoll.length > 60) this.protokoll.shift(); }

  // ───────────────────────────────────────────────────────────── Gedächtnis ──
  zustand() { return { v: 1, ort: this.ort || this._lies()?.ort || null, phase: this.phase, zeit: this.zeit, ab: this.ab, wer: this.wer, heim: this.heim || null, rahmen: [this.welt, this.zimmer, this.muschel].filter(Boolean).map((r) => r.zustand()), kind: this.an ? this.kerbe.zustand() : null }; }
  sichere() { if (!this.b) return; try { localStorage.setItem(FACH, JSON.stringify(this.zustand())); } catch { /* der letzte Stand bleibt */ } }
  _lies() { try { const j = JSON.parse(localStorage.getItem(FACH) || 'null'); return j && j.v === 1 ? j : null; } catch { return null; } }
  /** Nach einem Neustart: mitten in der Bewegung weiter, wo man war */
  get offen() { const j = this._lies(); return !!(j?.kind && ['kerbe', 'schrumpft', 'waechst'].includes(j.phase)); }
  async fortsetzen() { const j = this._lies(); if (!j?.kind) return false; if (!(await this.los())) return false; this.wer = WEG.length - 1; this._maritAuf(this.wer); this.zeit = j.zeit; this.ab = Number.isFinite(j.ab) ? j.ab : null; const h = j.heim || { p: [1, OG, 1.2], h: 0 }, p = this._w(h.p); this.app.player.pos.x = p[0]; this.app.player.pos.z = p[2]; this.app.player.pos.y = p[1]; this.schrumpfe(j.kind); this.heim = h; this.kerbe.lies(j.kind); this.t = 1; this.phase = 'kerbe'; this._gesagt = true; return true; }
}
void boden; void getLanguage;
