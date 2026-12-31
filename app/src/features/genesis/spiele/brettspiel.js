// Zwölf Lichter, gespielt am Tisch. Man sitzt da, der andere sitzt gegenüber, dazwischen das Brett (Regeln: brett.js, sein Kopf: denker.js, der Tisch: brettbild.js,
// wer dort sitzt: brettgegner.js).
//
// Bedienung: Die Felder, auf die man setzen darf, glimmen. Finger auflegen zeigt, was passieren würde; was dabei die Seite wechselt, flackert. Loslassen
// setzt. Auf ein Feld weiter weg tippt man zweimal: Das ist der eine Atemzug, den man hat.
//
// Er lernt aus jeder Partie. Was er verliert, vergisst er nicht (denker.js, Narben), und wenn man fort ist, übt er. Es geht um wenig: Unten behält er ein
// bisschen Licht, wenn er gewinnt; verliert er, sagt er etwas Wahres, und eine Weile kommt niemand.

import * as THREE from '../../../../vendor/three.min.js';
import { t, getLanguage } from '../../../ui/i18n.js';
import { glatt, klemm } from './bahn.js';
import { MITTE, Stand } from './brett.js';
import { Denker } from './denker.js';
import { geheimnis, satz } from './brettworte.js';
import { klareLuft, setz } from './flugspiel.js';
import { fuell } from './texte.js';
import { TISCH } from './untenbild.js';

const el = (tag, cls = '', x) => { const e = document.createElement(tag); if (cls) e.className = cls; if (x !== undefined) e.textContent = x; return e; }, AUGE = 0.97, HINTEN = 1.02;

export class Brettspiel {
  /**
   * @param {object} o { app, spiel, rahmen, merk, klang, tisch: Tisch*, gegner: Erster | Geist, denker: Denker, B: sein Eintrag im Gedächtnis, name, unten (nur unter der Erde), place (nur oben), h(x, z): Boden, werte: Zahlen für die Geheimnisse,
   *   lerne(m) → Promise: denkt im Rechenfaden über die Partie nach, fertig(E): danach; E.sieg fehlt, wenn man vorher aufgestanden ist }
   */
  constructor(o) {
    Object.assign(this, o); this.lang = getLanguage(); this.t = 0; this.pt = 0; this.phase = 'auf'; this.krake = this.app.avatars.krake; this.Z = Array(25).fill(null); this.wahl = null; this.C = { x: 0, y: 0, nick: 0, zu: 0, erst: true }; this._m = new THREE.Matrix4(); this._a = new THREE.Vector3(); this._b = new THREE.Vector3(); this._auf = new THREE.Vector3(0, 1, 0); this._e = new THREE.Euler(0, 0, 0, 'YXZ'); const p = this.app.player; this.her = { x: p.pos.x, y: p.pos.y, z: p.pos.z, h: p.heading };
    this.regie = { active: true, spiel: true, tick() {}, drive: () => true, shoot: (dt) => this._kamera(dt), shifted() {}, arrived() {}, loadAt: null, climbRate: 1, ascentSeconds: 0, reentrySeconds: 0 };
  }

  beginne() {
    const { app, unten, tisch: T, gegner: G, rahmen: R } = this; this.guideAlt = app.guide; app.guide = this.regie; app.input.setMode('none'); app.player.offen = true; if (unten) { for (const j of unten.jaeger || []) unten._figurWeg?.(j); unten.jaeger = []; this.ruhe0 = unten.ruhepause; unten.ruhepause = true; this.dunkel0 = unten.dunkel; unten.dunkel = true; } this.krake?.gross?.(0.36);
    const [x, , z] = T.ort(0, 0, HINTEN + 0.1), P = app.player; setz(P.pos, x, this.h(x, z), z); setz(P.vel, 0, 0, 0); P.mode = 'walk'; P.heading = -T.yaw; P.speed = 0; if (!this.krake) P.firstPerson = true; this.fp = !this.krake; const H = (this.H = R.anzeige({ titel: this.name, halt: () => this.pause() })); document.body.dataset.mg = 'brett'; void H; this.flaeche = el('div', 'mg-brett'); this._finger(this.flaeche); document.body.append(this.flaeche); this._taste = (e) => this._tasten(e); addEventListener('keydown', this._taste, true); this._neu(); this.klang.stufe(0);
  }
  _neu() { this.P = new Stand(); this.Z.fill(null); this.zuege = []; const B = this.B, erst = B.n % 2 === 0; this.ich = erst ? 1 : -1; this.phase = 'auf'; this.pt = 0; this.redeT = 0; this.wartT = 0; this.wartN = 0; this.wertAlt = 0; this.gesagt = 0; this.tisch.hell = 1; this.wahl = null; this.fest = null; this.ab = null; this.E = null; this.zeiger = null; this._werteNeu(); this.gegner.zeig(true); }
  /** So stark spielt er gerade: Er denkt weiter voraus, je öfter man gewonnen hat, und träumt seltener */
  get staerke() { const s = this.B.s || 0, g = this.gegner.wer === 'geist'; return { tiefe: Math.min(g ? 4 : 5, 2 + Math.floor((s + 1) / 2)), laune: Math.max(0, (g ? 0.62 : 0.5) - 0.1 * s) }; }

  // ─────────────────────────────────────────────────────────────── Finger und Tasten ──

  _finger(F) {
    const wo = (e) => { const cam = this.app.engine.camera, a = this._a.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2, 0.5); cam.updateMatrixWorld(); a.unproject(cam).sub(cam.position); const y = this.tisch.y + TISCH + 0.01, s = (y - cam.position.y) / a.y; if (!(s > 0)) return -1; return this.tisch.welches(cam.position.x + a.x * s, cam.position.z + a.z * s, (i) => !!this.P.darf(i)); };
    F.addEventListener('pointerdown', (e) => { e.preventDefault(); try { F.setPointerCapture(e.pointerId); } catch { /* Prüfung ohne echten Finger */ } this.unten_ = true; this._zeige(wo(e)); }); F.addEventListener('pointermove', (e) => { if (this.unten_ || e.pointerType === 'mouse') this._zeige(wo(e)); }); F.addEventListener('pointerup', (e) => { this.unten_ = false; this._zeige(wo(e)); this._setze(); }); F.addEventListener('pointercancel', () => { this.unten_ = false; this._zeige(-1); }); F.addEventListener('contextmenu', (e) => e.preventDefault()); F.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  }
  _tasten(e) { if (this.halt || this.tot) return; const k = e.code, D = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k]; if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); this.pause(); return; } if (this.phase !== 'du') return; if (D) { e.preventDefault(); e.stopPropagation(); const i = this.zeiger ?? MITTE, x = klemm((i % 5) + D[0], 0, 4), y = klemm(Math.floor(i / 5) + D[1], 0, 4); this.zeiger = y * 5 + x; this._zeige(this.P.darf(this.zeiger) ? this.zeiger : -1); } else if (k === 'Enter' || k === 'Space') { e.preventDefault(); e.stopPropagation(); this._setze(); } }
  /** Was wäre, wenn? */
  _zeige(i) { if (this.phase !== 'du' || this.halt || i < 0) { this.wahl = null; return; } if (this.wahl?.i === i) return; const art = this.P.darf(i); this.wahl = art ? { i, art, kippt: this.P.schau(i) } : null; if (this.wahl) { this.klang.tippt?.(); this.app.haptic?.(4); } }
  _setze() {
    const W = this.wahl; if (!W || this.phase !== 'du' || this.halt) return; if (W.art === 'atem' && this.ab !== W.i) { this.ab = W.i; this.rahmen.tipp(t('mgBrettAtem'), 3600); this.wahl = null; return; } this.ab = null; this.wahl = null; this._zug(W.i, W.art === 'atem', true);
  }

  // ───────────────────────────────────────────────────────────────────── Ablauf ──

  pause() { if (this.halt || this.phase === 'karte') return; this.halt = true; this.flaeche.style.pointerEvents = 'none'; this.rahmen.pause(() => { this.rahmen.zu(); this.halt = false; this.flaeche.style.pointerEvents = ''; }, () => { this.rahmen.zu(); this.weg(); }); }
  /** Ein Licht kommt aufs Brett, von wem auch immer */
  _zug(i, atem, meins) {
    const p = this.tisch.feld(i, 0.05); this.fest = { i, atem, meins, t: 0 }; this.phase = meins ? 'setzt' : 'erSetzt'; this.pt = 0; if (meins) this.krake?.greif?.(p[0], p[1], p[2]); else { this.gegner.greif(p); this.gegner.blick(p); } if (atem) { this.klang.atem?.(); this.tisch.windig = 1; }
  }
  _liegt() {
    const { i, atem, meins } = this.fest, P = this.P, s = meins ? this.ich : -this.ich, vor = P.kopie(); this.zuege.push({ P: vor, feld: i, atem }); const K = P.setze(i, atem); this.fest = null; this.Z[i] = { seite: meins ? 1 : -1, gross: 0, hoch: 0.04, nick: 0, hell: 1.6, kipp: 0, ziel: 0 }; this.klang.stein?.(meins, P.n); this.app.haptic?.(meins ? 12 : 5); void s; let d = 0.32; for (const k of K) { const q = this.Z[k]; q.kipp = -d; q.um = false; q.ziel = P.S[k] === this.ich ? 1 : -1; d += 0.13; } this.kippt = K.length; this._werteNeu(); this.phase = 'ruht'; this.pt = 0; this.ruht = 0.42 + (K.length ? 0.45 + 0.13 * K.length : 0); this.danach = { meins, K, atem };
    if (!meins && this.unten && K.length && !this.spiel.s?.aus?.schreck) this.tisch.windig = Math.max(this.tisch.windig || 0, 0.5);
  }
  _weiter() {
    const { meins, K, atem } = this.danach, P = this.P; if (P.fertig) { this._schluss(); return; } if (meins) { if (atem) this._rede('atemdu', 0.8); this.phase = 'er'; this.pt = 0; this.zug = null; this.denkt = 0.7 + 0.9 * Math.random() + 0.12 * Math.min(8, P.zuege().length); this.gegner.blick(this.tisch.feld(P.letzt, 0)); } else { if (atem) this._rede('atem', 1, true); else if (K.length && Math.random() < 0.55) this._rede('stark', 1); else if (P.n > 11 && !this.gesagt && Math.random() < 0.4) { const d = P.zahl(-this.ich) - P.zahl(this.ich); if (Math.abs(d) > 3) { this.gesagt = 1; this._rede(d > 0 ? 'vorn' : 'hinten', 1); } } this._dran(); }
  }
  _dran() { this.phase = 'du'; this.pt = 0; this.wartT = 0; this.gegner.blick(null); const M = this.merk.gesehen; if (!M.brett1) { M.brett1 = 1; this.rahmen.tipp(t('mgBrettTipp1'), 5200); } else if (!M.brett2 && this.P.n > 1) { M.brett2 = 1; this.rahmen.tipp(t('mgBrettTipp2'), 5600); } else if (!M.brett3 && this.P.n > 5 && this.P.hat(this.ich)) { M.brett3 = 1; this.rahmen.tipp(t('mgBrettTipp3'), 5200); } }
  /** Er redet nicht viel: nach einem Satz ist eine Weile Ruhe, außer es ist wichtig */
  _rede(k, wie = 1, wichtig = false) { if ((this.redeT > 0 && !wichtig) || Math.random() > wie) return false; const s = satz(this.gegner.wer, k, this.lang, { ...this.werte?.(), x: this.spiel.leben?.du?.n || '', u: this.denker.uebte || 0, k: Object.keys(this.denker.narben).length }, (this.B.war ||= {})); if (!s) return false; this._sagt(s); return true; }
  _sagt(s) { this.redeT = 13 + s.length * 0.08; this.gegner.sprich(s); this.gegner.blick([this.app.engine.camera.position.x, this.app.engine.camera.position.y, this.app.engine.camera.position.z]); this.schautAn = 2.4; this.rahmen.ruf(this.gegner.name, s, this.gegner.farbe, 2600 + s.length * 48); }

  frame(dt, L, nah) {
    if (nah) nah.length = 0; if (this.tot || !this.P) return; if (this.place) klareLuft(this.place); dt = this.halt ? 0 : Math.min(dt, 0.05); this.t += dt; this.pt += dt; this.redeT -= dt; const { P, tisch: T, gegner: G, unten } = this; if (unten) unten.dunkel = true; if ((this.schautAn = (this.schautAn || 0) - dt) < 0 && this.schautAn > -dt * 2) G.blick(null);
    switch (this.phase) {
      case 'auf': if (this.pt > 1.1 && !this.gegruesst) { this.gegruesst = true; const B = this.B; this._rede(B.n ? (B.l === 1 ? 'rache' : B.l === -1 && Math.random() < 0.5 ? 'trost' : 'wieder') : 'gruss', 1, true); } if (this.pt > 3.1) { if (this.ich === 1) this._dran(); else { this.phase = 'er'; this.pt = 0; this.zug = null; this.denkt = 1.2; } } break;
      case 'du': this.wartT += dt; if (this.wartT > (this.wartN ? 46 : 24) && this.wartN < 3) { this.wartT = 0; this.wartN++; this._rede('warte', 1, true); if (unten && !this.spiel.s?.aus?.schreck) { T.windig = 1; const q = T.ort(0.5, 1.3, 2.4); setTimeout(() => { if (!this.tot) (this.wartN > 1 ? unten.ton.atem?.(q[0], q[1], q[2], 1.2) : unten.ton.schleifen?.(q[0], q[1] - 1, q[2], 0.7)); }, 2600); } } break;
      case 'er': if (!this.zug && this.pt > 0.35) { const z = (this.zug = this.denker.ziehe(P, this.staerke)); if (z.erkannt) this._rede('erkannt', 1, true); else if (this.zuege.length > 3 && this.wertAlt - z.wert > 0.34 && z.wert < 0.25) this._rede('gut', 0.7); this.wertAlt = z.wert; } if (this.zug && this.pt > this.denkt + (this.zug.erkannt ? 1.6 : 0)) this._zug(this.zug.feld, this.zug.atem, false); break;
      case 'setzt': case 'erSetzt': this.fest.t += dt; if (this.fest.t > (this.phase === 'setzt' ? 0.34 : 0.56)) this._liegt(); break; case 'ruht': if (this.pt > this.ruht) this._weiter(); break; case 'ende': this._ende(dt); break; default:
    }
    this._zellen(dt); T.windig = Math.max(0, (T.windig || 0) - dt * 0.7); T.male(dt, this.Z, L, [P.zahl(this.ich), P.zahl(-this.ich)]); this._glimmt(L); G.da(dt); const p = this.app.player; setz(p.vel, 0, 0, 0); p.speed = 0; p.mode = 'walk'; p.agl = 0; p.nah = 1; const [x, , z] = T.ort(0, 0, HINTEN + 0.1); p.pos.x = x; p.pos.z = z; p.pos.y = this.h(x, z); this.rahmen.text('zeit', this.phase === 'du' ? t('mgBrettDu') : this.phase === 'er' ? fuell('mgBrettEr', G.name) : '');
  }
  /** Die Lichter auf dem Brett: Neue wachsen, wechselnde springen hoch, drehen sich und brennen in der anderen Farbe weiter */
  _zellen(dt) { for (const q of this.Z) { if (!q) continue; q.gross += (1 - q.gross) * (1 - Math.exp(-dt * 13)); if (q.kipp < 0) { q.kipp += dt; q.hoch += (0 - q.hoch) * (1 - Math.exp(-dt * 16)); if (q.kipp >= 0) { q.kipp = 0.0001; this.klang.kippt?.(q.seite < 0); this.app.haptic?.(6); } } else if (q.kipp > 0) { q.kipp += dt / 0.44; if (q.kipp > 0.5 && !q.um) { q.um = true; q.seite = q.ziel; } const u = Math.min(1, q.kipp); q.hoch = 0.07 * Math.sin(Math.PI * u); q.nick = Math.PI * 2 * glatt(0, 1, u); q.hell = Math.abs(1 - 2 * u); if (u >= 1) { q.kipp = 0; q.um = false; q.hoch = 0; q.nick = 0; q.hell = 1.7; } } else { q.hoch += (0 - q.hoch) * (1 - Math.exp(-dt * 16)); q.hell += (1 - q.hell) * (1 - Math.exp(-dt * 2.2)); } if (q.aus) q.hell *= Math.exp(-dt * 5); } }
  /** Wohin man setzen darf, und was dann geschähe */
  _glimmt(L) {
    if (this.phase !== 'du') return; const T = this.tisch, W = this.wahl, a = 0.5 + 0.5 * Math.sin(this.t * 2.6); for (const i of this.P.frei()) { if (W?.i === i) continue; const [x, y, z] = T.feld(i, 0.012); L.punkt(x, y, z, 0.075, [1, 0.86, 0.6], (0.34 + 0.22 * a) * glatt(0, 0.6, this.pt)); } if (this.ab !== null) { const [x, y, z] = T.feld(this.ab, 0.02); L.punkt(x, y, z, 0.13, [0.6, 0.85, 1], 0.6 + 0.3 * a); }
    if (W) { const c = W.art === 'atem' ? [0.6, 0.85, 1] : [1, 0.78, 0.42], [x, y, z] = T.feld(W.i, 0.03); L.punkt(x, y, z, 0.2, c, 0.85); L.punkt(x, y + 0.02, z, 0.07, [1, 0.95, 0.85], 0.9); for (const k of W.kippt) { if (k === W.i) { L.punkt(x, y + 0.03, z, 0.24, [0.35, 0.7, 1], 0.5 + 0.5 * Math.sin(this.t * 17)); continue; } const q = T.feld(k, 0.06), meins = this.Z[k]?.seite > 0; L.punkt(q[0], q[1], q[2], 0.25, meins ? [0.35, 0.7, 1] : [1, 0.7, 0.3], 0.45 + 0.45 * Math.sin(this.t * 15 + k)); } }
  }
  _werteNeu() { const H = this.H, P = this.P; if (!H?.werte) return; if (!this.werteEl) { this.werteEl = [0, 1].map((k) => { const d = el('div', k ? '' : 'ist-du'), n = el('span', '', k ? this.gegner.name : t('mgDu')), b = el('b', '', '0'), a = el('i', 'mg-hauch'); d.style.setProperty('--f', k ? this.gegner.farbe : 'rgb(255 196 120)'); d.append(n, b, a); H.werte.append(d); return { d, b, a, z: 0 }; }); } this.werteEl.forEach((q, k) => { const s = k ? -this.ich : this.ich, z = P.zahl(s); if (q.z !== z) { q.z = z; q.b.textContent = z; q.d.classList.remove('is-neu'); void q.d.offsetWidth; q.d.classList.add('is-neu'); } if (!z) q.b.textContent = '0'; q.a.classList.toggle('ist-weg', !P.hat(s)); q.d.classList.toggle('ist-vorn', z > P.zahl(-s)); }); if (H.balken) H.balken.firstChild.style.width = `${(P.n / 24) * 100}%`; }

  _kamera(dt) {
    const cam = this.app.engine.camera, rig = this.app.rig, T = this.tisch, C = this.C; dt = this.halt ? 0 : Math.min(dt, 0.05); this.gegner.setz?.(); const W = this.wahl, rede = (this.schautAn || 0) > 0 || this.phase === 'auf' || this.phase === 'ende', soll = this.phase === 'du' && !rede ? 1 : this.phase === 'er' && !this.zug ? 0.25 : rede ? 0 : 0.7; C.nick += (soll - C.nick) * (1 - Math.exp(-dt * 1.7)); if (C.erst) { C.erst = false; C.nick = 0; } const sx = W ? (((W.i % 5) - 2) / 2) * 0.03 : 0; C.x += (sx - C.x) * (1 - Math.exp(-dt * 2.4)); const hoch = innerWidth / innerHeight, eng = klemm((0.52 - hoch) / 0.1, 0, 1), h = AUGE + 0.05 * eng + 0.006 * Math.sin(this.t * 0.9), z = HINTEN + 0.05 * eng + 0.22 * (1 - glatt(0, 2.6, this.phase === 'auf' ? this.pt : 9)); const a = T.ort(C.x + 0.004 * Math.sin(this.t * 0.6), TISCH + h, z), b = T.ort(C.x * 0.6, TISCH + 0.2 - 0.2 * C.nick, -0.72 + 0.3 * C.nick); cam.position.set(a[0], a[1], a[2]); this._m.lookAt(cam.position, this._b.set(b[0], b[1], b[2]), this._auf); cam.quaternion.setFromRotationMatrix(this._m); this._e.setFromQuaternion(cam.quaternion, 'YXZ'); if (cam.fov !== rig._fovSet) rig._fovBase = cam.fov; rig.fovBoost = 0; cam.fov = rig._fovSet = rig._fovBase; cam.updateProjectionMatrix(); rig.bearing = -this._e.y; rig.pitch = -this._e.x; rig.roll = 0; rig.distance = 1.2; rig.range = 1.2; rig._first = true;
  }

  // ─────────────────────────────────────────────────────────────────── Schluss ──

  _schluss() {
    const { P, B, denker: D } = this, sieg = P.sieger === this.ich; this.phase = 'ende'; this.pt = 0; this.sieg = sieg; B.n++; if (sieg) B.s = (B.s || 0) + 1; else B.v = (B.v || 0) + 1; B.l = sieg ? 1 : -1; B.t = Date.now(); this.E = { sieg: sieg ? 1 : 0, meine: P.zahl(this.ich), seine: P.zahl(-this.ich), wer: this.gegner.wer }; this.neu = this.merk.brettpartie(this.E); this.gegner.blick(null); this.gegner.freut(!sieg); this.krake?.gefuehl?.(sieg ? 'froh' : 'traurig', 4); if (!this.unten) this.klang.ziel(sieg ? 1 : 5); else if (sieg) this.klang.fund(2); else this.unten.ton.gong?.(this.tisch.x, this.tisch.y + 1, this.tisch.z, 1);
    // Jetzt lernt er: aus dem Ausgang, und wenn er verloren hat, sucht er die Stelle, an der es schiefging. Das geschieht im Rechenfaden
    this.narbe = false; this.lerne?.({ Z: this.zuege.map((z) => ({ P: z.P.alsText(), feld: z.feld, atem: z.atem })), sieger: P.sieger, seite: -this.ich, verlor: sieg }).then((ja) => { this.narbe = ja; });
  }
  _ende(dt) {
    const T = this.tisch, u = this.unten; void dt; if (this.pt > 0.9 && !this.wort1) { this.wort1 = true; this._rede(this.sieg ? 'verl' : 'sieg', 1, true); if (this.sieg) this.gegner.naeher(1); } if (this.sieg) { if (this.pt > 5.6 && !this.wort2) { this.wort2 = true; const [s, g] = this.unten ? geheimnis(this.B.g || 0, this.lang, { ...this.werte?.(), u: this.denker.uebte || 0, k: Object.keys(this.denker.narben).length }) : ['', 0]; if (s) { this.B.g = g; this.geheim = s; this._sagt(s); } else this.pt = 9; } if (this.pt > (this.geheim ? 11.4 : 6.4)) this._karte(); return; }
    // Verloren: Die eigenen Lichter gehen eins nach dem anderen aus. Dann die Kerze. Und wenn es wieder hell wird, sitzt dort niemand
    if (this.pt > 3) { const n = Math.floor((this.pt - 3) / 0.16); let k = 0; for (const q of this.Z) if (q && q.seite > 0) { if (k++ < n && !q.aus) { q.aus = true; if (u) this.klang.aus?.(); } } } if (u && this.pt > 5.4) { T.hell = Math.max(0, 1 - (this.pt - 5.4) / 0.25); if (!this.finster) { this.finster = true; u.ausfall = u.t + 1.9; u.ton.lampe?.(T.x, T.y + 1, T.z); u.dimmBis = u.t + 130; } if (this.pt > 6.6) { this.gegner.zeig(false); T.hell = Math.min(0.55, (this.pt - 6.6) * 0.4); } } if (this.pt > (u ? 8.2 : 6.2)) this._karte();
  }
  _karte() {
    if (this.phase === 'karte') return; this.phase = 'karte'; const { E, B, sieg, rahmen: R, gegner: G, unten: u } = this; this.flaeche.style.pointerEvents = 'none'; const satz_ = sieg ? this.geheim || t('mgBrettG_oben') : u ? t('mgBrettVerlU') : t('mgBrettVerlO'); R.ergebnis({ unter: this.name, titel: t(sieg ? 'mgSieg' : 'mgBrettVerl'), marken: [...(this.neu.ersterSieg ? [t('mgBrettErst')] : []), ...(sieg && u ? [t('mgBrettFrieden')] : []), ...(sieg && this.narbe ? [fuell('mgBrettLernt', G.name)] : [])], geschichte: satz_, liste: [{ name: t('mgDu'), wert: E.meine, du: true, z: E.meine }, { name: G.name, wert: E.seine, z: E.seine }].sort((a, b) => b.z - a.z || (sieg ? (a.du ? -1 : 1) : a.du ? 1 : -1)).map((x, i) => ({ platz: i + 1, name: x.name, wert: `${x.wert}`, du: x.du, farbe: x.du ? 'rgb(255 196 120)' : G.farbe })), werte: [['pokal', t('mgSiege'), `${B.s || 0} / ${B.n}`], ['auge', t('mgBrettUebt'), String(this.denker.uebte || 0)]],
      nochmal: () => { R.zu(); R.wechsel(() => { if (this.tot) return; this.flaeche.style.pointerEvents = ''; this.gegruesst = this.wort1 = this.wort2 = this.finster = false; this.geheim = null; this.gegner.naeher(0); this._neu(); }); }, fertig: () => { R.zu(); this.weg(); } });
  }

  weg() { if (this.gehtWeg) return; this.gehtWeg = true; this.rahmen.wechsel(() => this.raeume()).catch((e) => console.error('[terra] Brett', e)); }
  raeume() {
    if (this.tot) return; this.tot = true; const { app, unten } = this, p = app.player, h = this.her; if (app.guide === this.regie) app.guide = this.guideAlt || null; this.flaeche?.remove(); removeEventListener('keydown', this._taste, true); p.offen = false; if (this.fp) p.firstPerson = false; if (unten) { unten.dunkel = this.dunkel0; unten.ruhepause = this.ruhe0; } this.krake?.gross?.(unten ? 0.45 : 1); setz(p.pos, h.x, this.h(h.x, h.z), h.z); setz(p.vel, 0, 0, 0); p.heading = h.h; p.mode = 'walk'; app.rig.snap(p); this.rahmen.anzeigeZu(); this.gegner.naeher(0); this.klang.ende(); if (app.state === 'world') app.input.setMode('world'); this.fertig?.({ ...(this.E || {}), neu: this.neu });
  }
}

/** Alles, was unten und oben gleich ist: Lernstand holen, üben lassen, Karte zeigen */
export class Brettrunde {
  /** @param {object} o { merk, werk, wer: 'erster' | 'geist', sichere() } */
  constructor({ merk, werk, wer, sichere = () => {} }) { this.B = merk.tisch(wer); this.merk = merk; this.werk = werk; this.wer = wer; this.sichere = sichere; this.denker = new Denker(this.B.d); if (this.B.n) this.uebe(Math.min(240, Math.floor(((Date.now() - (this.B.t || Date.now())) / 60000) * 3))); }
  /** Spielt im Rechenfaden gegen sich selbst, vorher denkt er über die letzte Partie nach (m: Züge und Ausgang). Was dabei herauskommt, gilt ab dem nächsten Zug. @returns {Promise<boolean>} hat er sich eine Stelle gemerkt? */
  uebe(partien, m = {}) { const D = this.denker; if (partien < 4 && !m.Z) return Promise.resolve(false); return this.werk.frag({ ...m, art: 'uebe', d: D.zustand(), partien, seed: (this.B.n + 1) * 131, vor: true }).then((r) => { if (!r?.d) return false; D.lies(r.d); this.B.d = D.zustand(); this.sichere(); return !!r.narbe; }); }
  /** bild: Leinwand oder Bild des Gegners */
  karte(rahmen, { name, bild, farbe, zusatz = '', ja, nein }) {
    const B = this.B, D = this.denker, k = Object.keys(D.narben).length; rahmen.start({ kicker: t('mgBrett'), name: t('mgBrettName'), regel: t('mgBrettRegel'), tipps: [t('mgBrettT1'), t('mgBrettT2'), t('mgBrettT3')], zusatz, gegnerTitel: t('mgBrettGegen'), gegner: [{ bild, name, farbe, stil: B.n ? fuell('mgBrettStand', B.s, B.n) : '', text: !B.n ? t(`mgBrettNeu_${this.wer}`) : k ? fuell(k === 1 ? 'mgBrettKennt1' : 'mgBrettKennt', D.uebte, k) : fuell('mgBrettGeuebt', D.uebte) }], werte: [], spielen: t('mgBrettLos'), ja, nein });
  }
}
