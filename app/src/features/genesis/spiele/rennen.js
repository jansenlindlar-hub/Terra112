// Das Kartrennen, wie man es erlebt: Anflug, Ampel, drei Runden, Zieleinlauf, Treppchen, Ergebnis.
//
// Gerechnet wird in fahrt.js, gezeichnet in rennbild.js. Hier kommt beides mit Kamera, Ton, Zurufen und Anzeige zusammen. Solange das
// Rennen läuft, führt dieses Spiel Figur und Kamera (es setzt sich an die Stelle von app.guide, so wie es die Touren tun). Danach
// steht alles wieder so da wie vorher.

import * as THREE from '../../../../vendor/three.min.js';
import { t, getLanguage } from '../../../ui/i18n.js';
import { RAND, glatt, klemm, misch, winkel } from './bahn.js';
import { Rennen, LADUNG } from './fahrt.js';
import { Fahrer } from './fahrer.js';
import { Rennbild } from './rennbild.js';
import { Rufer } from './rufe.js';
import { Eingabe } from './eingabe.js';
import { ZEICHEN, svg, zeit } from './rahmen.js';
import { fuell } from './texte.js';

const RUNDEN = 3, GROSS = 0.45, css = (c) => `rgb(${c.slice(0, 3).map((x) => Math.round(255 * Math.min(1, Math.max(0, x)) ** 0.4545)).join(' ')})`, ROT = [7.5, 0.55, 0.3], GRUEN = [0.7, 6.5, 1.6], AUS = [0.05, 0.05, 0.05], setz = (v, x, y, z) => { v.x = x; v.y = y; v.z = z; };

export class Kartrennen {
  /**
   * @param {object} o { app, spiel, place, rahmen, merk, klang, bahn, name, ort (Schlüssel im Gedächtnis), feld: [{ p: Bewohner, kind, art, ton, stil }] (fünf), art: eigenes Gefährt,
   *   ton: eigener Farbton, farbton, erde, moos, fertig(): alles ist vorbei }
   */
  constructor(o) {
    Object.assign(this, o); const { app, place, bahn } = o; this.t = 0; this.phase = 'bau'; this.lang = getLanguage(); this.feldAlle = [{ art: o.art, ton: o.ton, kind: null }, ...o.feld.map((f) => ({ art: f.art, ton: f.ton, kind: f.kind }))]; const p = app.player; this.her = { x: p.pos.x, y: p.pos.y, z: p.pos.z, h: p.heading, mode: p.mode }; this.krake = app.avatars.krake; this.grossAlt = app.avatars.gestalt?.gross ?? app.avatars.look?.gross ?? 1; this.cam = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0.2, roll: 0, d: 5.6, fov: 0, wackel: 0 }; this.sitz = { q: new THREE.Quaternion(), a: [0, 0, 0], rand: 0.5, hoch: 0.2, y: 0.6, weite: 2.3 }; this._v = new THREE.Vector3(); this._s = {}; this.frei = this._frei(place, bahn);
    this.regie = { active: true, spiel: true, tick() {}, drive: () => true, shoot: (dt) => this._kamera(dt), shifted() {}, arrived() {}, loadAt: null, climbRate: 1, ascentSeconds: 0, reentrySeconds: 0 };
  }

  /** Pflanzen und Steine wachsen nicht auf der Bahn, solange sie steht */
  _frei(place, B) {
    const o = { i: -1 }, alt = place.flora.frei, auf = (x, z, r) => { let d = 1e9; for (let i = 0; i < B.n; i += 3) d = Math.min(d, (B.x[i] - x) ** 2 + (B.z[i] - z) ** 2); return d < (B.mass?.breit + RAND + 1.6 + Math.min(r, 3)) ** 2; }; void o; const x0 = Math.min(...B.x) - 14, x1 = Math.max(...B.x) + 14, z0 = Math.min(...B.z) - 14, z1 = Math.max(...B.z) + 14, neu = (x, z, r = 1, rand = 0) => { if (!rand && x > x0 && x < x1 && z > z0 && z < z1 && auf(x, z, r)) return false; return alt ? alt(x, z, r, rand) : true; }, neuzeichnen = () => { for (const c of place.flora.cells) c.clear(); }; return { an: () => { place.flora.frei = neu; neuzeichnen(); }, aus: () => { if (place.flora.frei === neu) { place.flora.frei = alt; neuzeichnen(); } }, auf: (x, z, r = 0) => x > x0 && x < x1 && z > z0 && z < z1 && auf(x, z, r) };
  }

  /** Aufbauen und hineinsetzen. Läuft, während das Bild dunkel ist */
  baue() {
    const { app, bahn } = this; this.bild = new Rennbild({ engine: app.engine, bahn, h: this.place.h, feld: this.feldAlle, farbton: this.farbton, erde: this.erde, moos: this.moos, grob: app.engine.tierId === 'low' }); this.frei.an(); this.guideAlt = app.guide; app.guide = this.regie; app.input.setMode('none'); this.krake?.gross(GROSS); this.eingabe = new Eingabe({ tipp: () => this._tipp(), pause: () => this.pause() }); document.body.append(this.eingabe.el); this._neu(); this._anzeige(); this.phase = 'flug'; this.pt = 0; this.eingabe.schalte(true); this.klang.start(this.feldAlle.map((f) => f.art)); this.klang.musik(122 + (this.bahn.seed % 14)); this._stimmen();
    // Ein paar Zuschauer am Tor
    const K = this._leute(), R = []; for (let i = 0; i < Math.min(9, K.length ? 9 : 0); i++) { const e = i % 2 ? 1 : -1, s = -10 + i * 3.4 + 1.3 * Math.sin(i * 5), q = e * (bahn.w(bahn.b, s) + RAND + 1.9 + 0.9 * Math.abs(Math.sin(i * 3))), P = bahn.punkt(s, q); R.push({ k: K[(i * 5 + 2) % K.length], x: P.x, z: P.z, yaw: Math.PI - (P.psi - e * Math.PI / 2), ph: i * 1.3, y: 0 }); } this.zuschauer = R.filter((z) => !this.place.flora.dorf.zu?.(z.x, z.z, 0.4) && !this.frei.auf(z.x, z.z, 0)); for (const z of this.zuschauer) z.y = this.place.h(z.x, z.z);
  }
  _leute() { return this.place.flora.kinds.filter((k) => k.a.dom === 'mensch' && !k.geist && k.gang); }

  /** Ein frisches Rennen auf derselben Bahn */
  _neu() {
    const M = this.merk, stufe = M.koennen, G = this.feld, wagen = [{ art: this.art }, ...G.map((f, i) => ({ art: f.art, fahrer: new Fahrer({ z: f.p.z, koennen: klemm(stufe + (((f.p.a >>> 3) % 100) / 100 - 0.5) * 0.3 + (i === 0 ? 0.1 : 0), 0.05, 1.15), gummi: klemm(1.15 - stufe, 0.1, 1), seed: f.p.a + M.fahrten, groll: { 0: M.groll(f.p.i) } }) }))]; this.R = new Rennen({ bahn: this.bahn, wagen, runden: RUNDEN, seed: (this.bahn.seed + M.fahrten * 97) >>> 0 }); this.R.aufstellen([5, ...[0, 1, 2, 3, 4].sort((a, b) => ((G[a].p.a * 7) % 13) - ((G[b].p.a * 7) % 13)).map((_, i, A) => A.indexOf(i))]); this.R._ordne(); this.R.W[0].hilfe = 1; this.konto = G.map((f) => ({ i: f.p.i, z: f.p.z, platz: 0, rammVonDir: 0, rammGegenDich: 0, tinte: 0, blase: 0, bruecke: 0, unter: {} })); this.vorher = Object.fromEntries(G.map((f) => [f.p.i, M.wer(f.p.i)?.g || 0])); this.rufer = new Rufer(this.lang); this.rufT = 0; this.ampel = -1; this.letzterPlatz = 6; this.bild.leer = false; this.bild.treppe(0, -900, 0, 0, 0); this.jubel = false; for (let i = 0; i < 3; i++) this.bild.laterne(i, AUS); this.schon = {}; this.verkehrt = 0; this.R.W.forEach((w) => { w.ruft = 0; w.jubel = false; }); for (const l of this.bild.lage) { l.hub = l.hubV = l.gier = l.neig = l.nick = l.vAlt = 0; }
  }

  // ─────────────────────────────────────────────────────────────── Anzeige ──

  _anzeige() {
    const H = this.rahmen.anzeige({ rennen: true, halt: () => this.pause(), extra: () => this._tipp() }); this.H = H; const B = this.bahn; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < B.n; i++) { x0 = Math.min(x0, B.x[i]); x1 = Math.max(x1, B.x[i]); z0 = Math.min(z0, B.z[i]); z1 = Math.max(z1, B.z[i]); } const S = 184, k = (S - 26) / Math.max(x1 - x0, z1 - z0), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; H.karte.width = H.karte.height = S; this.plan = { S, X: (x) => (x - mx) * k + S / 2, Z: (z) => (z - mz) * k + S / 2, bild: document.createElement('canvas') }; const c = this.plan.bild; c.width = c.height = S; const g = c.getContext('2d'); g.lineJoin = 'round'; for (const [w, f] of [[13, 'rgba(6,14,26,.55)'], [7, 'rgba(241,245,243,.85)'], [3.4, css(this.bild.c1)]]) { g.beginPath(); for (let i = 0; i <= B.n; i += 2) g.lineTo(this.plan.X(B.x[i % B.n]), this.plan.Z(B.z[i % B.n])); g.closePath(); g.lineWidth = w; g.strokeStyle = f; g.stroke(); } g.save(); g.translate(this.plan.X(B.x[0]), this.plan.Z(B.z[0])); g.rotate(B.psi[0]); g.fillStyle = '#f1f5f3'; g.fillRect(-9, -2, 18, 4); g.restore(); this.farben = this.bild.farben.map((f) => css(f.licht));
  }
  _hud(dt) {
    const H = this.H, R = this.R, w = R.W[0], r = this.rahmen; this.ht = (this.ht || 0) + dt; if (r.text('platz', String(w.platz))) { const p = H.platz.parentElement; p.classList.remove('is-neu'); void p.offsetWidth; p.classList.add('is-neu'); } if (this.ht > 0.08) { this.ht = 0; r.text('runde', `${t('mgRunde')} ${Math.min(RUNDEN, w.runde + 1)}/${RUNDEN}`); r.text('zeit', zeit(w.fertig || (R.los ? R.t : 0), 1)); }
    const hat = w.hat, dreht = hat && w.warteK > 0; if (hat !== this._hat || dreht !== this._dreht) { this._dreht = dreht; H.extra.classList.toggle('hat', !!hat); H.extra.classList.toggle('dreht', !!dreht); if (hat && !dreht) { H.extra.replaceChildren(svg(ZEICHEN[hat])); if (this._hat !== hat || !this._gezeigt) { this._gezeigt = true; this.klang.hab(); if (!this.merk.gesehen[`x_${hat}`]) { this.merk.gesehen[`x_${hat}`] = 1; r.tipp(`${t(`mgEx_${hat}`)}: ${t(`mgEx_${hat}_i`)}`, 4200); } } } if (!hat) this._gezeigt = false; this._hat = hat; } if (dreht && Math.random() < dt * 14) H.extra.replaceChildren(svg(ZEICHEN[['tinte', 'echo', 'blase', 'luft', 'wurzel'][Math.floor(Math.random() * 5)]]));
    if ((this.pz_ = !this.pz_)) { const g = H.karte.getContext('2d'), P = this.plan; g.clearRect(0, 0, P.S, P.S); g.drawImage(P.bild, 0, 0); for (let i = R.W.length - 1; i >= 0; i--) { const q = R.W[i], x = P.X(q.x), z = P.Z(q.z); g.beginPath(); g.arc(x, z, i ? 6 : 9, 0, 6.3); g.fillStyle = i ? this.farben[i] : '#fff'; g.fill(); g.lineWidth = i ? 2 : 4; g.strokeStyle = i ? 'rgba(6,14,26,.7)' : '#ffb061'; g.stroke(); } } r.klecks(klemm(w.blind * 1.4, 0, 1));
  }

  // ─────────────────────────────────────────────────────────── Eingriffe ──

  _tipp() {
    if (this.halt) return; const w = this.R.W[0]; if (this.phase === 'flug') { if (this.pt > 0.5) this.pt = Math.max(this.pt, 3.5); return; } if (this.phase === 'ampel') { this.frueh = this.pt; return; } if (this.phase === 'fahrt') { if (!w.hat && R0(this)) return; if (w.hat) w.extra = true; } if (this.phase === 'aus' && this.pt > 1.4) this.pt = 99; if (this.phase === 'podest' && this.pt > 1) this.pt = 99;
    function R0(s) { return s.R.t < 0.28 ? (s.startschub(), true) : false; }
  }
  /** Wer genau bei Grün tippt, kommt besser weg */
  startschub() { if (this.schon.start) return; this.schon.start = 1; const w = this.R.W[0]; this.R.schiebe(w, 1.1, 0.9, 'start', 2); }
  pause() { if (this.halt || !['flug', 'ampel', 'fahrt'].includes(this.phase)) return; this.halt = true; this.eingabe.schalte(false); this.klang.motorAus(); this.klang.schicht(0, 0, 0.75); this.rahmen.pause(() => { this.rahmen.zu(); this.halt = false; this.eingabe.schalte(true); this.klang.start(this.feldAlle.map((f) => f.art)); this._schicht(); }, () => { this.rahmen.zu(); this.weg(); }); }

  // ───────────────────────────────────────────────────────────────── Ablauf ──

  frame(dt, L, nah) {
    nah.length = 0; if (this.phase === 'bau' || this.tot) return; dt = Math.min(dt, 0.05); L.np = 0; { const G = this.spiel.gaeste; for (let i = G.length - 1; i >= 0; i--) if (this.frei.auf(G[i].x, G[i].z)) G.splice(i, 1); }       // Lichtspur und Begleiter bleiben zurück, niemand steht auf der Bahn
    this._himmel(); this.L = L; if (this.halt) { this.bild.frame(0, this.R, L); this._figur(0); return; } this.t += dt; this.pt += dt; const R = this.R, w = R.W[0], E = this.eingabe, B = this.bild;
    if (this.phase === 'flug' && this.pt > 3.9) { this.phase = 'ampel'; this.pt = 0; this.ampel = -1; if (!this.merk.gesehen.lenk) this.rahmen.tipp(t(matchMedia('(pointer: coarse)').matches ? 'mgLenk' : 'mgTasten'), 4600); }
    if (this.phase === 'ampel') { const n = Math.floor((this.pt - 0.5) / 0.95); if (n > this.ampel) { this.ampel = n; if (n < 3) { B.laterne(n, ROT); this.klang.ampel(n); this.rahmen.wort(String(3 - n), 640); if (n === 0) this._ruf(1 + Math.floor(Math.random() * 5), 'start'); } else { for (let i = 0; i < 3; i++) B.laterne(i, GRUEN); this.klang.ampel(3); this.rahmen.wort(t('mgLos'), 900); this.phase = 'fahrt'; this.pt = 0; R.start(); this._schicht(); this.app.haptic?.(18); if (this.frueh && this.pt - this.frueh < 0.16) this.startschub(); if (!this.merk.gesehen.drift) setTimeout(() => { if (this.phase === 'fahrt' && !this.halt) this.rahmen.tipp(t(matchMedia('(pointer: coarse)').matches ? 'mgDrift' : 'mgTasten'), 5200); }, 6500); } } }
    if (this.phase === 'fahrt' || this.phase === 'aus') {
      E.frame(dt); if (!w.fertig) { w.lenk = E.lenk; w.halten = E.halten; w.gas = 1; if (Math.abs(E.lenk) > 0.3) this.merk.gesehen.lenk = 1; if (w.drift && w.laden > LADUNG[0]) this.merk.gesehen.drift = 1; } const n = Math.max(1, Math.ceil(dt / 0.0205)); for (let i = 0; i < n; i++) { R.schritt(dt / n); this._ereignisse(); } this._achte(dt); if (this.phase === 'fahrt' && w.fertig) { this.phase = 'aus'; this.pt = 0; } else if (this.phase === 'aus' && (this.pt > 6.5 || (this.pt > 3 && R.fertige.length === 6))) { this.phase = 'wechsel'; this._podest(); }
    } else if (this.phase !== 'podest') { E.frame(dt); }
    if (this.phase === 'podest') this._feiere(dt, L); else for (const z of this.zuschauer) { const nahe = R.W.some((q) => (q.x - z.x) ** 2 + (q.z - z.z) ** 2 < 500) && R.los; this.spiel.gaeste.push({ k: z.k, x: z.x, y: z.y + (nahe ? 0.22 * Math.abs(Math.sin(this.t * 7 + z.ph)) : 0), z: z.z, yaw: z.yaw, s: 1 }); }
    this.rahmen.hud.classList.toggle('ist-still', this.phase === 'flug'); B.frame(dt, R, L, this.app.engine.camera); this._figur(dt); this._hud(dt); this.klang.frame(dt, R.W, this.cam.yaw);
  }

  /** Über der Strecke reißt der Himmel auf: weniger Nebel, damit man die nächste Kurve sieht */
  _himmel() { const S = this.place._himmel; if (!S) return; S.nebel = Math.min(S.nebel, 0.05); S.fahl = Math.min(S.fahl, 0.1); S.decke = Math.min(S.decke, 0.5); S.haze = Math.min(S.haze, 3); }

  _schicht() { const w = this.R.W[0], l = w.runde >= RUNDEN - 1; this.klang.schicht(Math.min(3, w.runde + 1), l ? 2 : 0, l ? 1.1 : 1); }

  _ereignisse() {
    const R = this.R, E = R.ereignisse, ich = R.W[0], K = this.klang, r = this.rahmen, B = this.bild; for (const e of E) {
      const a = e.a, b = e.b, i = a?.nr, mein = a === ich, nah = a ? Math.hypot(a.x - ich.x, a.z - ich.z) : 0; switch (e.art) {
        case 'ladung': if (mein) { K.ladung(e.wert); this.app.haptic?.(6); } break;
        case 'schub': if (mein) { K.schub(e.wert.stufe || 1); this.cam.stoss = 1; this.app.haptic?.(12); this.krake?.gefuehl?.('froh', 1.2); } B.stiebe(a.x, a.y + 0.4, a.z, 10, B.farben[i].licht, 5); break;
        case 'drift': if (mein) K.rausch(900, 2100, 0.16, 0.08); break;
        case 'wand': if (nah < 22) { if (mein) { K.wand(e.wert); this.cam.wackel = Math.min(1, e.wert / 13); this.app.haptic?.(14); } B.stiebe(a.x, a.y + 0.4, a.z, 8, [0.8, 0.7, 0.5], 4); } break;
        case 'sprung': if (mein) K.sprung(); break; case 'landung': if (mein) { K.landung(e.wert); this.cam.wackel = Math.max(this.cam.wackel, 0.4); this.app.haptic?.(12); } B.stiebe(a.x, a.y + 0.1, a.z, 10, [0.55, 0.5, 0.42], 5, 0.4); break;
        case 'stoss': { const k = this.konto; if (mein) { k[b.nr - 1].rammVonDir++; K.stoss(e.wert); this._ruf(b.nr, 'ramm', 0.8); } else if (b === ich) { k[i - 1].rammGegenDich++; K.stoss(e.wert); this._ruf(i, 'rammt', 0.8); this.krake?.gefuehl?.('staunt', 0.8); } else { const u = k[i - 1].unter; u[b.nr] = (u[b.nr] || 0) + 1; } if (mein || b === ich) { this.cam.wackel = Math.max(this.cam.wackel, 0.5); this.app.haptic?.(16); } B.stiebe((a.x + b.x) / 2, a.y + 0.6, (a.z + b.z) / 2, 12, [1, 0.9, 0.7], 6); break; }
        case 'knospe': B.stiebe(e.wert.x, e.wert.y + 0.9, e.wert.z, 14, B.c2, 4); if (mein) K.knospe(); break;
        case 'extra': if (mein || nah < 34) K.extra(e.wert); if (mein) { if (this.merk.gesehen.tipp !== 1) this.merk.gesehen.tipp = 1; } break;
        case 'blind': case 'zeit': case 'echo': { const k = this.konto; if (b === ich) { K.treffer(); this._ruf(i, 'extra', 0.85); this.krake?.gefuehl?.('staunt', 1.2); this.app.haptic?.(20); } else if (mein) { if (e.art === 'blind') k[b.nr - 1].tinte = 1; if (e.art === 'zeit') k[b.nr - 1].blase = 1; this._ruf(b.nr, 'getroffen', 0.8); K.gut(2); } break; }
        case 'bruecke': if (b === ich && a !== ich) this.konto[i - 1].bruecke = 1; if (mein) K.extra('luft'); break;
        case 'vorbei': if (R.t > 4 && !ich.fertig) { if (mein) { K.vorbei(true); if (b) this._ruf(b.nr, 'nach', 0.5); } else if (b === ich) { K.vorbei(false); this._ruf(i, 'vor', 0.6); } } break;
        case 'sog': if (mein && b) this._ruf(b.nr, 'sog', 0.35); break;
        case 'runde': if (mein) { const n = ich.runde; this.H.los.textContent = zeit(e.wert); setTimeout(() => { if (this.H.los.textContent === zeit(e.wert)) this.H.los.textContent = ''; }, 3600); if (n < RUNDEN) { K.runde(n === RUNDEN - 1); if (n === RUNDEN - 1) { r.wort(t('mgLetzte'), 1500, 'ist-klein'); this._ruf(1 + Math.floor(Math.random() * 5), 'runde', 0.7); } this._schicht(); } } break;
        case 'ziel': if (mein) this._imZiel(e.wert); break; default:
      } } E.length = 0;
  }
  /** Dauernde Zustände: falsche Richtung, wer führt, wer hinten liegt */
  _achte(dt) { const R = this.R, w = R.W[0]; if (w.falsch > 1.1 && !w.fertig) { this.verkehrt -= dt; if (this.verkehrt <= 0) { this.verkehrt = 1.6; this.rahmen.wort(t('mgFalsch'), 1100, 'ist-warn'); } if (w.falsch > 3.2) { this._zurecht(w); } } this.rufT -= dt; for (const q of R.W) if (q.ruft > 0) q.ruft -= dt; if (R.t > 14 && this.rufT < -7 && !w.fertig) { const v = R.reihe[0], h = R.reihe[5], q = Math.random() < 0.5 ? v : h; if (q !== w && Math.hypot(q.x - w.x, q.z - w.z) < 45) this._ruf(q.nr, q === v ? 'fuehrt' : 'letzter', 0.6); else this.rufT = -4; } }
  /** Verfahren: zurück auf die Bahn, in Fahrtrichtung */
  _zurecht(w) { const p = this.bahn.punkt(w.o.s, 0); w.psi = p.psi; w.x = p.x; w.z = p.z; w.y = p.y + 0.6; w.vx = Math.sin(p.psi) * 6; w.vz = -Math.cos(p.psi) * 6; w.falsch = 0; w.amBoden = false; w.vy = 0; }

  // ──────────────────────────────────────────────────────────────── Zurufe ──

  /** Stimmen vorbereiten: ein paar Sätze, die wahrscheinlich fallen */
  _stimmen() { const S = this.spiel.stimme; this.bereit = new Map(); if (!S?.an || S.art !== 'eigene') return; const wann = [['start', 2], ['vor', 5], ['nach', 5], ['ramm', 3], ['rammt', 3], ['runde', 1], ['sieg', 2]]; let n = 0; for (const [a, k] of wann) for (let i = 0; i < k && n < 22; i++, n++) { const f = this.feld[(i + n) % 5], x = this.rufer.such(a, f.stil, ((f.p.a >>> 4) % 97) / 97); if (x) this._bereite(f, x[1]); } }
  _bereite(f, text) { const S = this.spiel.stimme, q = this._klang(f.p), k = `${f.p.i}|${text}`; if (this.bereit.has(k)) return; const z = { da: false, f, text }; this.bereit.set(k, z); S.bereite(text, q).then((b) => { z.da = !!b; }).catch(() => {}); }
  _klang(p) { return this.spiel.stimme.profil(p, this.lang, { laune: 'froh' }); }
  /** Wagen nr ruft etwas zu dir. wie: Wahrscheinlichkeit */
  _ruf(nr, anlass, wie = 1) {
    if (nr < 1 || this.rufT > 0 || Math.random() > wie) return; const f = this.feld[nr - 1], w = this.R.W[nr], ich = this.R.W[0], S = this.spiel.stimme; let x = null; for (const z of this.bereit?.values() || []) if (z.da && z.f === f) { const kandidat = this.rufer.such(anlass, f.stil, 0); void kandidat; for (let k = 0; k < 4 && !x; k++) { const q = this.rufer.such(anlass, f.stil, k / 4); if (q && q[1] === z.text) x = q; } if (x) break; } const fertig = !!x; x ||= this.rufer.such(anlass, f.stil); if (!x) return; this.rufer.nimm(x[0]); this.rufT = 2.1; w.ruft = 1.5; w.rufZu = klemm(-winkel(Math.atan2(ich.x - w.x, -(ich.z - w.z)) - w.psi), -1.4, 1.4); this.rahmen.ruf(f.p.n, x[1], this.farben[nr], 2100 + x[1].length * 26);
    if (S?.an && (fertig || S.art !== 'eigene')) S.sprich(x[1], this._klang(f.p), { wo: () => (this.tot ? null : [w.x, w.y + 1.3, w.z]), v: 1.9, hall: 0.1, wer: `p${f.p.i}` }); else if (S?.an) this._bereite(f, x[1]);
  }

  // ─────────────────────────────────────────────────────────── Ziel und Treppchen ──

  _imZiel(platz) {
    const R = this.R, w = R.W[0]; this.klang.ziel(platz); this.klang.schicht(1, 0, 1); w.halten = false; w.fahrer = new Fahrer({ z: [0.5, 0.5, 0.5, 0.5, 0.5], koennen: 0.7, seed: 5 }); this.rahmen.wort(platz === 1 ? t('mgSieg') : platz === 2 ? t('mgPlatz2') : platz === 3 ? t('mgPlatz3') : fuell('mgPlatzN', platz), 2600, 'ist-klein'); this.krake?.gefuehl?.(platz <= 3 ? 'froh' : 'traurig', 5); if (platz <= 3) this.krake?.welle?.(null, 1); this.app.haptic?.(30); for (let i = 0; i < 60; i++) { const a = Math.random() * 6.28, c = [this.bild.c1, this.bild.c2, [1, 0.9, 0.7]][i % 3]; this.bild.funke(w.x + Math.cos(a) * 3, w.y + 4 + 3 * Math.random(), w.z + Math.sin(a) * 3, w.vx * 0.7, 1 + Math.random() * 3, w.vz * 0.7, 2.6, 0.24, c, 0.9, 2); }
  }
  /** Was herauskam, auch für die, die noch unterwegs sind */
  _stand() { const R = this.R, L = this.bahn.lang * RUNDEN; return R.reihe.map((w, k) => ({ w, platz: k + 1, zeit: w.fertig || R.t + Math.max(0.4, (L - w.weg) / 21.5) })).sort((a, b) => a.zeit - b.zeit).map((x, k) => ({ ...x, platz: k + 1 })); }

  _podest() {
    this.eingabe.schalte(false); const S = (this.stand = this._stand()), ich = S.find((x) => x.w.nr === 0); for (const x of S) if (x.w.nr) this.konto[x.w.nr - 1].platz = x.platz; const streit = this._paar((a, b) => (this.konto[a - 1].unter[b] || 0) + (this.konto[b - 1].unter[a] || 0) > 3), freunde = this._paar((a, b) => { const p = S.find((x) => x.w.nr === a), q = S.find((x) => x.w.nr === b); return Math.abs(p.zeit - q.zeit) < 0.25; });
    const E = (this.E = { ort: this.ort, zeit: ich.zeit, runde: ich.w.beste, platz: ich.platz, leute: this.konto, namen: Object.fromEntries(this.feld.map((f) => [f.p.i, f.p.n])), vorsprung: ich.platz === 1 ? S[1].zeit - ich.zeit : 0, rueckstand: ich.zeit - S[0].zeit, streit: streit && streit.map((n) => this.feld[n - 1].p.i), freunde: freunde && freunde.map((n) => this.feld[n - 1].p.i) }), neu = (this.neu = this.merk.rennen(E)); const [k, V] = this.merk.geschichte(E, neu, this.vorher); this.satz = Object.entries(V).reduce((s, [a, b]) => s.replaceAll(`{${a}}`, b), t(k)); this.ergebnis?.(E, neu, S);
    this.rahmen.wechsel(() => { if (this.tot) return; this.klang.motorAus(); this.rahmen.anzeigeZu(); document.body.dataset.mg = '1'; const B = this.bahn, R = this.R; this.R.los = false; const P = B.punkt(8.5, 0); this.P = P; this.bild.treppe(P.x, P.y - 0.05, P.z, P.psi, 1); R.dinge.length = 0; R.aufstellen([5, 0, 1, 2, 3, 4]); for (const w of R.W) w.ruft = 0; this.bild.leer = true; this.bild.feld.forEach((f) => { f._k = f.kind; f.kind = null; }); const fx = Math.sin(P.psi), fz = -Math.cos(P.psi), lx = -Math.cos(P.psi), lz = -Math.sin(P.psi); this.steht = S.map((x, i) => { const [q, h, v] = [[0, 1.27, 0], [-2.1, 0.87, 0], [2.1, 0.57, 0], [-4, 0, 0.6], [4, 0, 0.6], [5.2, 0, -0.4]][i], s = { nr: x.w.nr, x: P.x + lx * q + fx * v, z: P.z + lz * q + fz * v, y: 0, h, dreh: Math.PI - P.psi + (i > 2 ? Math.sign(q) * -0.35 : 0) }; const o = B.ort(s.x, s.z, { i: 0 }); s.y = i > 2 ? B.hoehe(o) : P.y - 0.05 + h; return s; }); const me = this.steht.find((s) => s.nr === 0), kr = this.krake; this.me = me; kr?.gross(ich.platz <= 3 ? 0.56 : 0.5); kr?.gefuehl?.(ich.platz <= 3 ? 'froh' : 'ruhig', 0); this.phase = 'podest'; this.pt = 0; this.gerufen = false; this.app.avatars.krake?.tu?.('kamera'); }, 380).catch((e) => console.error('[terra] Treppchen', e));
  }
  _paar(f) { for (let a = 1; a < 6; a++) for (let b = a + 1; b < 6; b++) if (f(a, b)) return [a, b]; return null; }
  _feiere(dt, L) {
    const K = this._leute(), S = this.steht; for (const s of S) if (s.nr) { const f = this.feld[s.nr - 1], platz = this.stand.findIndex((x) => x.w.nr === s.nr) + 1, sprung = platz <= 3 ? 0.16 * Math.abs(Math.sin(this.t * (platz === 1 ? 6.5 : 4.5) + s.nr)) : 0; this.spiel.gaeste.push({ k: f.kind, x: s.x, y: s.y + sprung, z: s.z, yaw: s.dreh, s: 1 }); L.punkt(s.x, s.y + 0.05, s.z, 0.01, [0, 0, 0], 0); } void K; for (const z of this.zuschauer) this.spiel.gaeste.push({ k: z.k, x: z.x, y: z.y + 0.18 * Math.abs(Math.sin(this.t * 6 + z.ph)), z: z.z, yaw: z.yaw, s: 1 });
    if (this.pt < 7) for (let i = Math.random() < dt * 40 ? 2 : 0; i > 0; i--) { const c = [this.bild.c1, this.bild.c2, [1, 0.85, 0.5], [0.9, 0.5, 0.8]][Math.floor(Math.random() * 4)]; this.bild.funke(this.P.x + (Math.random() - 0.5) * 9, this.P.y + 5.5 + Math.random() * 1.5, this.P.z + (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 2, 0.4, (Math.random() - 0.5) * 2, 3.2, 0.17, c, 0.85, 2); }
    if (!this.gerufen && this.pt > 1) { this.gerufen = true; const erster = this.stand[0].w.nr, zweiter = this.stand[1].w.nr, wer = erster || zweiter, f = this.feld[wer - 1], x = this.rufer.such(erster ? 'sieg' : 'verloren', f.stil); if (x) { this.rahmen.ruf(f.p.n, x[1], this.farben[wer], 3600); const s = S.find((q) => q.nr === wer), St = this.spiel.stimme; if (St?.an) St.sprich(x[1], this._klang(f.p), { wo: () => (this.tot ? null : [s.x, s.y + 1.5, s.z]), v: 1.4, hall: 0.2, wer: `p${f.p.i}` }); } }
    if (this.pt > 4.2 && !this.karte) this._karte();
  }
  _karte() {
    this.karte = true; const E = this.E, n = this.neu, S = this.stand, marken = []; if (n.ersterSieg) marken.push(t('mgLohn2')); if (n.erste) marken.push(t('mgLohn1')); if (n.best && !n.erste) marken.push(t('mgNeuBest')); const O = this.merk.ort(this.ort); this.rahmen.ergebnis({ unter: this.name, titel: E.platz === 1 ? t('mgSieg') : E.platz === 2 ? t('mgPlatz2') : E.platz === 3 ? t('mgPlatz3') : fuell('mgPlatzN', E.platz), marken, geschichte: this.satz, liste: S.map((x) => ({ platz: x.platz, name: x.w.nr ? this.feld[x.w.nr - 1].p.n : t('mgDu'), wert: x.platz === 1 ? zeit(x.zeit) : `+${zeit(x.zeit - S[0].zeit)}`, du: !x.w.nr, farbe: this.farben[x.w.nr] })), werte: [['uhr', t('mgBest'), zeit(O.best)], ['uhr', t('mgBestRunde'), zeit(O.runde || E.runde)], ['pokal', t('mgSiege'), `${O.siege} / ${O.mal}`]], nochmal: () => { this.rahmen.zu(); this.rahmen.wechsel(() => { this.bild.feld.forEach((f) => { f.kind = f._k; }); this.karte = false; this.krake?.gross(GROSS); this.krake?.gefuehl?.('ruhig', 0); this._neu(); this._anzeige(); this.phase = 'flug'; this.pt = 2.2; this.eingabe.schalte(true); this.klang.start(this.feldAlle.map((f) => f.art)); this.klang.schicht(0); this._stimmen(); }); }, fertig: () => { this.rahmen.zu(); this.weg(); } });
  }

  // ───────────────────────────────────────────────────── Figur und Kamera ──

  /** Die Krake sitzt im Gefährt; auf dem Treppchen steht sie */
  _figur(dt) {
    const p = this.app.player, R = this.R, w = R.W[0]; if (this.phase === 'podest') { const m = this.me; const A = this.sitz, a = this.spalt ||= { q: new THREE.Quaternion(), a: [0, 0, 0], rand: 0.5, hoch: 0, y: 1, weite: 1.4 }; void A; a.q.setFromAxisAngle(this._v.set(0, 1, 0), m.dreh); p.sitz = a; setz(p.pos, m.x, m.y, m.z); p.heading = Math.PI - m.dreh; p.mode = 'walk'; p.speed = 0; setz(p.vel, 0, 0, 0); p.agl = 0; p.ground = m.y; return; } const s = this.bild.sitz(0, this._s), A = this.sitz, k = 1 - Math.exp(-dt * 10); setz(p.pos, s.x, s.y, s.z); p.heading = w.psi + this.bild.lage[0].gier; A.q.copy(s.q); A.rand = s.sitz.rand; A.hoch = s.sitz.hoch; const v = w.v, quer = -w.dreh * v, laengs = dt > 0 ? klemm((v - (this._va ?? v)) / dt, -20, 20) : 0; this._va = v; A.a[0] += (klemm(quer * 0.55, -14, 14) - A.a[0]) * k; A.a[1] += (klemm(this.bild.lage[0].hubV * 9, -18, 18) - A.a[1]) * k; A.a[2] += (laengs * 0.8 - A.a[2]) * k; p.sitz = A; p.mode = 'walk'; p.speed = Math.max(0.2, w.v); setz(p.vel, w.vx, 0, w.vz); p.agl = 0; p.ground = s.y; p.under = false; p.wasser = 0; p.nah = 1; p.firstPerson = false;
  }

  _kamera(dt) {
    const cam = this.app.engine.camera, rig = this.app.rig, C = this.cam, R = this.R, w = R.W[0], B = this.bahn; let x, y, z, yaw, pitch, roll = 0, fov = 0; dt = this.halt ? 0 : Math.min(dt, 0.05);
    const hinter = () => { const v = Math.max(0, w.v), q = 1 - Math.exp(-dt * 6), schub = w.schub > 0 || w.wind > 0 ? 1 : 0, a = B.punkt(w.o.s + 9 + v * 0.55, w.o.q * 0.4, this._p1 ||= {}), hin = Math.atan2(a.x - w.x, -(a.z - w.z)); let ziel = w.psi + klemm(winkel(hin - w.psi), -0.7, 0.7) * 0.5 - w.drift * 0.05; if (this.phase === 'aus') ziel = w.psi + 2.4 + 0.12 * this.pt; C.yaw = winkel(C.yaw + winkel(ziel - C.yaw) * (1 - Math.exp(-dt * (this.phase === 'aus' ? 1.7 : 5.2)))); C.d += (4.9 + 0.045 * v + 0.75 * schub - C.d) * (1 - Math.exp(-dt * 3.2)); C.gy = C.gy === undefined ? w.y : C.gy + (w.y - C.gy) * (1 - Math.exp(-dt * (w.amBoden ? 11 : 5))); const st = B.steigung(w.o), h = 2.15 + 0.012 * v, nx = w.x - Math.sin(C.yaw) * C.d, nz = w.z + Math.cos(C.yaw) * C.d; C.st = (C.st || 0) + ((w.amBoden ? st : 0) - (C.st || 0)) * q; x = nx; z = nz; y = C.gy + h - klemm(C.st, -0.2, 0.2) * C.d * 0.85; const o = B.ort(x, z, (C.o ||= { i: w.o.i })), bd = Math.max(this.place.h(x, z) + 0.7, Math.abs(o.q) < B.w(B.b, o.s) + RAND + 1 ? B.hoehe(o) + 0.8 : -1e9); y = Math.max(y, bd); yaw = C.yaw; const vor = 4.6, ty = C.gy + 1.12 + klemm(C.st, -0.2, 0.2) * vor; pitch = Math.atan2(y - ty, C.d + vor); fov = -4 + 9 * klemm(v / 25, 0, 1) ** 1.4 + 9 * schub * klemm(v / 22, 0, 1); roll = klemm(-w.lx * 0.035 - w.dreh * 0.012, -0.07, 0.07); };
    if (this.phase === 'podest' || (this.phase === 'wechsel' && this.P)) { const P = this.P, T = Math.min(this.pt, 60), a = P.psi + 0.34 * Math.cos(T * 0.16 + 0.5), d = 7.6 + 1.6 * Math.exp(-T * 0.9); x = P.x + Math.sin(a) * d; z = P.z - Math.cos(a) * d; y = P.y + 2.05 + 0.6 * Math.exp(-T * 0.8); yaw = a + Math.PI; const k = this.karte ? glatt(4.4, 5.8, this.pt) : 0; pitch = 0.2 + 0.33 * k; y += 0.9 * k; fov = -6; }
    else if (this.phase === 'flug') { // am Feld entlang nach hinten, dann hinter das eigene Gefährt
      const T = klemm(this.pt / 3.9, 0, 1), e = glatt(0, 0.78, T), k = glatt(0.62, 1, T); C.yaw = w.psi; C.d = 5; C.gy = w.y; hinter(); const s = misch(15, -17, e), p = B.punkt(s, misch(3.4, -2.6, e), this._p2 ||= {}), b = B.punkt(misch(-3, -21, e), 0, this._p3 ||= {}), fx = p.x, fy = p.y + misch(4.6, 2.1, e), fz = p.z, by = Math.atan2(b.x - fx, -(b.z - fz)), bp = Math.atan2(fy - b.y - 1, Math.hypot(b.x - fx, b.z - fz)); x = misch(fx, x, k); y = misch(fy, y, k) + 0.7 * Math.sin(Math.PI * k); z = misch(fz, z, k); yaw = by + winkel(yaw - by) * k; pitch = misch(bp, pitch, k); fov = misch(-8, fov, k); } else hinter();
    C.wackel *= Math.exp(-dt * 6); C.stoss = Math.max(0, (C.stoss || 0) - dt * 2.4); const q = C.wackel, r = Math.random; if (q > 0.01) { x += (r() - 0.5) * q * 0.3; y += (r() - 0.5) * q * 0.3; roll += (r() - 0.5) * q * 0.05; } if (cam.fov !== rig._fovSet) rig._fovBase = cam.fov; C.fov += (fov - C.fov) * (1 - Math.exp(-dt * (fov > C.fov ? 7 : 2.6))); rig.fovBoost = C.fov; cam.fov = rig._fovSet = rig._fovBase + C.fov; cam.position.set(x, y, z); this._e ||= new THREE.Euler(0, 0, 0, 'YXZ'); cam.quaternion.setFromEuler(this._e.set(-pitch, -yaw, roll, 'YXZ')); cam.updateProjectionMatrix(); rig.bearing = yaw; rig.pitch = pitch; rig.roll = roll; rig.distance = 8; rig.range = 8; rig._first = true; C.x = x; C.y = y; C.z = z; if (this.L && !this.halt && w.v > 15 && this.phase === 'fahrt') this._striche(dt, w);
  }
  /** Luftstriche am Bildrand: Man spürt, wie schnell es ist. Sie ziehen in der Welt vorbei, gezeichnet im nächsten Bild */
  _striche(dt, w) { const k = klemm((w.v - 15) / 14, 0, 1), n = k * (w.schub > 0 || w.wind > 0 ? 34 : 10) * dt, C = this.cam; for (let i = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); i > 0; i--) { const a = Math.random() * 6.28, r = 2.6 + 2.4 * Math.random(), v = 16 + 10 * Math.random(), fx = Math.sin(C.yaw), fz = -Math.cos(C.yaw), rx = Math.cos(C.yaw), rz = Math.sin(C.yaw); this.bild.funke(C.x + fx * v + rx * Math.cos(a) * r, Math.max(w.y + 0.3, C.y - 0.7 + Math.sin(a) * r), C.z + fz * v + rz * Math.cos(a) * r, w.vx * 0.15, 0, w.vz * 0.15, 0.45, 0.07, [0.85, 0.92, 1], 0.55, 1); } }

  // ──────────────────────────────────────────────────────────────────── Ende ──

  /** Zurück in die Welt, dorthin, wo man vorher stand */
  weg() { if (this.gehtWeg) return; this.gehtWeg = true; this.eingabe?.schalte(false); this.rahmen.wechsel(() => this.raeume()).catch((e) => console.error('[terra] Rennen', e)); }
  /** Sofort aufräumen (auch wenn die Welt verlassen wird) */
  raeume() {
    if (this.tot) return; this.tot = true; const { app } = this, p = app.player, h = this.her; if (app.guide === this.regie) app.guide = this.guideAlt || null; p.sitz = null; setz(p.pos, h.x, Math.max(h.y, this.place.h(h.x, h.z)), h.z); p.heading = h.h; p.mode = 'walk'; setz(p.vel, 0, 0, 0); p.speed = 0; p.agl = 0; p.nah = 1; this.krake?.gross(this.grossAlt); this.krake?.gefuehl?.('ruhig', 0); this.eingabe?.weg(); this.rahmen.anzeigeZu(); this.klang.ende(); this.bild?.dispose(); this.frei.aus(); app.rig.snap(p); app.rig.fovBoost = 0; if (app.state === 'world') app.input.setMode('world'); this.fertig?.(this.E ? { ...this.E, neu: this.neu } : null);
  }
}
