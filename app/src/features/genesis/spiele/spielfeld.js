// Ein erfundenes Spiel, wie man es spielt. Die Rechnung ist dieselbe wie beim Erfinden (partie.js), nur bewegt den Ersten jetzt kein Roboter,
// sondern man selbst: ganz normal zu Fuß, mit Stick und Sprung. Dazu Bild (feldbild.js), Kamera, Ton, Zurufe und Anzeige.
//
// Die anderen sind Bewohner des Ortes. Sie spielen so gut, wie man selbst gerade ist (gedaechtnis.js), und sagen etwas dazu.

import { t, getLanguage } from '../../../ui/i18n.js';
import { TAU, glatt, klemm } from './bahn.js';
import { DINGE } from './spielwort.js';
import { FORMEN, LEIB, NEST, Partie, rand } from './partie.js';
import { Feldbild } from './feldbild.js';
import { klareLuft } from './flugspiel.js';
import { Roboter } from './roboter.js';
import { Rufer } from './rufe.js';
import { fuell } from './texte.js';

const setz = (v, x, y, z) => { v.x = x; v.y = y; v.z = z; }, css = (c) => `rgb(${c.slice(0, 3).map((x) => Math.round(255 * Math.min(1, Math.max(0, x)) ** 0.4545)).join(' ')})`, WEISS = [0.95, 0.97, 1]; void FORMEN;

/** Lässt die Pflanzen rund um einen Punkt neu aufstellen, aber nur in den Zellen, die er berührt; sonst sähe man das halbe Land neu wachsen */
export function lichte(flora, x, z, r) { for (const c of flora.cells) for (const [k, q] of c) { const g = Math.abs((2 * q.x) / (2 * Number(k.split(',')[0]) + 1)) || 64; if (Math.abs(q.x - x) < g / 2 + r && Math.abs(q.z - z) < g / 2 + r) c.delete(k); } }

export class Erfunden {
  /**
   * @param {object} o { app, spiel, place, rahmen, merk, klang, G: Erbgut, name, ort (Schlüssel im Gedächtnis), mitte: { x, z }, blick: Kompasskurs der Kamera, feld: [{ p: Bewohner, kind, ton, stil, farbe }], farbe: eigene Farbe, farbton,
   *   ergebnis(E, neu), fertig(E) }
   */
  constructor(o) { Object.assign(this, o); this.t = 0; this.phase = 'bau'; this.lang = getLanguage(); const p = this.app.player; this.her = { x: p.pos.x, y: p.pos.y, z: p.pos.z, h: p.heading }; this.krake = this.app.avatars.krake; const r = this.app.rig; this.rig0 = { zoom: r.zoom, pitch: r.pitch, bearing: r.bearing }; this.farben = [o.farbe || WEISS, ...o.feld.map((f) => f.farbe)]; this.frei = this._frei(); this.n = 0; }

  /** Pflanzen und Steine des Landes machen Platz, solange gespielt wird */
  _frei() { const { place, mitte: m, G } = this, R = Math.max(...Array.from({ length: 48 }, (_, i) => rand(G.feld, (i / 48) * TAU))) + 1.4, alt = place.flora.frei, auf = (x, z, r = 0) => Math.hypot(x - m.x, z - m.z) < R + Math.min(r, 3), neu = (x, z, r = 1, saum = 0) => { if (!saum && auf(x, z, r)) return false; return alt ? alt(x, z, r, saum) : true; }, neuzeichnen = () => lichte(place.flora, m.x, m.z, R + 1); this.R = R; return { an: () => { place.flora.frei = neu; neuzeichnen(); }, aus: () => { if (place.flora.frei === neu) { place.flora.frei = alt; neuzeichnen(); } }, auf }; }

  baue() {
    const { app, place, feld } = this; this.frei.an(); for (const f of feld) f.p._bau = true; app.player.offen = true; this._neu(); const H = this.rahmen.anzeige({ titel: this.name, halt: () => this.pause(), plan: true }); this.H = H; document.body.dataset.mg = 'frei'; this._plan(); this.klang.musik(this.P.schlag ? Math.round(60 / (this.P.schlag / 2) ) : 104 + (this.G.feld.saat % 22)); this.klang.schicht(1, 0, 1); this.phase = 'auf'; this.pt = 0; void place;
  }
  /** Frisch aufstellen */
  _neu() {
    const { app, G, feld, merk, mitte: m } = this, k = merk.geschick; this.bild?.dispose(); this.n++; this.P = new Partie(G, (G.feld.saat * 13 + this.n * 101 + (Date.now() % 9973)) >>> 0, [null, ...feld.map((f, i) => new Roboter(klemm(k + (((f.p.a >>> 3) % 100) / 100 - 0.5) * 0.24, 0.04, 1), f.p.a + i + this.n * 7))]); this.bild = new Feldbild({ engine: app.engine, h: this.place.h, mitte: m, P: this.P, farbton: this.farbton, farben: this.farben }); this.rufer = new Rufer(this.lang); this.rufT = 0; this.rueck = 0; this.konto = feld.map((f) => ({ i: f.p.i, z: f.p.z, erwischt: 0, geklaut: 0 })); this.schonKnapp = false; this.E = null; this.yaw = this.P.A.map((a) => Math.atan2(-a.x, -a.z)); this.tempoS = 0;
    const a = this.P.A[0], p = app.player; setz(p.pos, m.x + a.x, this.place.h(m.x + a.x, m.z + a.z), m.z + a.z); setz(p.vel, 0, 0, 0); p.mode = 'walk'; p.heading = Math.atan2(-a.x, a.z); p.speed = 0; this.P.A.forEach((q, i) => { q.kopf = i ? (feld[i - 1].kind.height || 1.6) + 0.35 : (app.avatars.hoehe || 1.8) + 0.3; }); const r = app.rig; r.bearing = p.heading; r.pitch = 0.8; r.zoom = klemm(5.5 + this.R * 0.75, 12, 16.5); r._first = true; this.blickZ = p.heading;
  }

  // ─────────────────────────────────────────────────────────────── Anzeige ──

  /** Kleiner Plan des Felds: im Hochformat sieht man nie alles auf einmal */
  _plan() { const c = this.H.karte; if (!c) return; const S = (c.width = c.height = 168), k = (S - 16) / 2 / (this.R - 1); this.plan = { S, k, bild: document.createElement('canvas') }; const b = this.plan.bild; b.width = b.height = S; const g = b.getContext('2d'); g.translate(S / 2, S / 2); g.rotate(-this.blickZ); g.beginPath(); for (let i = 0; i <= 72; i++) { const w = (i / 72) * TAU, r = rand(this.G.feld, w) * k; g.lineTo(Math.sin(w) * r, Math.cos(w) * r); } g.fillStyle = 'rgba(6,14,26,.55)'; g.fill(); g.lineWidth = 3; g.strokeStyle = css(this.bild.f.ort); g.stroke(); g.fillStyle = 'rgba(241,245,243,.28)'; for (const [x, z, r] of this.P.S) { g.beginPath(); g.arc(x * k, z * k, r * k, 0, TAU); g.fill(); } for (const h of this.P.loecher) { g.beginPath(); g.arc(h.x * k, h.z * k, 1.6 * k, 0, TAU); g.fillStyle = '#04070c'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(241,245,243,.7)'; g.stroke(); } this.P.A.forEach((a, i) => { if (!this.bild.U.uSn.value[i].z) return; g.beginPath(); g.arc(a.nest[0] * k, a.nest[1] * k, NEST * k, 0, TAU); g.lineWidth = 3; g.strokeStyle = css(this.farben[i]); g.stroke(); }); }
  _hud() {
    const { P, H, G, rahmen: r } = this, wie = (a) => (G.ziel.art === 'leben' ? '●'.repeat(Math.max(0, a.leben)) + '○'.repeat(Math.max(0, 3 - a.leben)) : String(a.p)); r.text('zeit', this.phase === 'auf' ? '' : fuell('mgNoch', Math.ceil(P.rest))); const bis = G.ziel.art === 'zuerst' || G.ziel.art === 'quote' ? klemm(P.A[0].p / G.ziel.n, 0, 1) : 1 - P.rest / P.T; if (H.balken) { H.balken.firstChild.style.width = `${(bis * 100).toFixed(1)}%`; H.balken.classList.toggle('ist-voll', bis >= 1); }
    if (!this.werte) { H.werte.replaceChildren(); this.werte = P.A.map((a, i) => { const d = document.createElement('div'), n = document.createElement('span'), w = document.createElement('b'); d.style.setProperty('--f', css(this.farben[i])); n.textContent = i ? this.feld[i - 1].p.n : t('mgDu'); d.append(n, w); if (!i) d.className = 'ist-du'; H.werte.append(d); return { d, w, t: '' }; }); } P.A.forEach((a, i) => { const q = this.werte[i], s = a.jagd ? '' : !i && (G.ziel.art === 'quote' || G.ziel.art === 'zuerst') ? `${a.p}/${G.ziel.n}` : wie(a); if (q.t !== s) { const mehr = q.t !== ''; q.t = s; q.w.textContent = s; if (mehr) { q.d.classList.remove('is-neu'); void q.d.offsetWidth; q.d.classList.add('is-neu'); } } q.d.classList.toggle('ist-vorn', P.vorn === i && !a.jagd && P.A.length > 1); q.d.classList.toggle('ist-raus', a.raus); });
    const pl = this.plan; if (pl && (this._pz = !this._pz)) { const g = H.karte.getContext('2d'), k = pl.k, f = this.bild.f; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, pl.S, pl.S); g.drawImage(pl.bild, 0, 0); g.translate(pl.S / 2, pl.S / 2); g.rotate(-this.blickZ); const punkt = (x, z, r, c, rand_) => { g.beginPath(); g.arc(x * k, z * k, r, 0, TAU); g.fillStyle = c; g.fill(); if (rand_) { g.lineWidth = 3; g.strokeStyle = rand_; g.stroke(); } }, gut = css(f.gut), gut2 = css(f.gut2), weh = css(f.glut); for (const d of P.D) { if (!d.da) continue; const w = d.g.k === 'meiden'; if (d.g.k === 'takt') { punkt(d.x, d.z, P.platte === d ? 7 : 4, P.platte === d ? gut : 'rgba(241,245,243,.35)'); continue; } if (d.g.k === 'halten') { g.beginPath(); g.arc(d.x * k, d.z * k, 2.35 * k, 0, TAU); g.lineWidth = 3; g.strokeStyle = gut; g.stroke(); continue; } punkt(d.x, d.z, d.g.k === 'schieben' ? 5.5 : 3.6, w ? weh : this.G.dinge.indexOf(d.g) === 1 ? gut2 : gut); } for (const l of P.L) if (l.an) punkt(l.x, l.z, 4.5, '#ffe9b8'); for (let i = P.A.length - 1; i >= 0; i--) { const a = P.A[i]; if (!a.raus) punkt(a.x, a.z, i ? 5.5 : 7, i ? css(this.farben[i]) : '#fff', i ? 'rgba(6,14,26,.8)' : '#ffb061'); } }
  }

  // ───────────────────────────────────────────────────────────────── Ablauf ──

  pause() { if (this.halt || !['auf', 'spiel'].includes(this.phase)) return; this.halt = true; this.app.input.setMode('none'); this.klang.schicht(0, 0, 0.8); this.rahmen.pause(() => { this.rahmen.zu(); this.halt = false; this.app.input.setMode('world'); this.klang.schicht(1, 0, 1); }, () => { this.rahmen.zu(); this.weg(); }); }

  frame(dt, L, nah) {
    nah.length = 0; if (this.phase === 'bau' || this.tot) return; dt = Math.min(dt, 0.05); klareLuft(this.place); const { P, app, bild: B, mitte: m, G } = this, p = app.player, a = P.A[0]; { const Q = this.spiel.gaeste; for (let i = Q.length - 1; i >= 0; i--) if (this.frei.auf(Q[i].x, Q[i].z)) Q.splice(i, 1); } if (this.halt) { setz(p.vel, 0, p.vel.y, 0); setz(p.pos, m.x + a.x, p.pos.y, m.z + a.z); B.frame(0, L, this._zustand()); this._leute(0, L); return; } this.t += dt; this.pt += dt; this.rufT -= dt; const rig = app.rig; rig._idle = Math.min(rig._idle, 0.5);
    if (this.phase === 'auf') { const n = Math.floor((this.pt - 0.9) / 0.8); if (n !== this.zahl && n >= 0) { this.zahl = n; if (n < 3) { this.klang.ampel(n); this.rahmen.wort(String(3 - n), 560); if (n === 1) this._ruf(1 + Math.floor(Math.random() * Math.max(1, this.feld.length)), 'p_start', 0.8); } else { this.klang.ampel(3); this.rahmen.wort(t('mgLos'), 800); this.phase = 'spiel'; this.pt = 0; app.haptic?.(16); this.klang.schicht(2, 0, 1); this._hinweis(); } } this._bleib(p, a, m); }
    if (this.phase === 'spiel') {
      // Der eigene Ort kommt von der Figur. Wer gestoßen wurde oder gegen etwas läuft, den verschiebt die Rechnung
      const boden = this.place.h(p.pos.x, p.pos.z), hoch = p.pos.y - boden; if (a.stumm <= 0) { a.x = p.pos.x - m.x; a.z = p.pos.z - m.z; a.vx = p.vel.x; a.vz = p.vel.z; } a.luft = hoch > 0.95; a.y0 = Math.max(0, hoch); const x0 = a.x, z0 = a.z, n = Math.max(1, Math.ceil(dt / 0.034)); for (let i = 0; i < n && P.ende === null; i++) P.schritt(dt / n); if (a.stumm > 0) { setz(p.pos, m.x + a.x, p.pos.y, m.z + a.z); p.vel.x = a.vx; p.vel.z = a.vz; } else if (Math.abs(a.x - x0) + Math.abs(a.z - z0) > 1e-4) { setz(p.pos, m.x + a.x, p.pos.y, m.z + a.z); const l = Math.hypot(a.x - x0, a.z - z0), nx = (a.x - x0) / l, nz = (a.z - z0) / l, v = p.vel.x * nx + p.vel.z * nz; if (v < 0) { p.vel.x -= v * nx; p.vel.z -= v * nz; } } if (p.mode === 'glide' && hoch > 2.4) p.pos.y = boden + 2.4;
      this._ereignisse(); const eil = P.rest < Math.min(12, P.T * 0.2); if (eil && !this.schonKnapp && P.ende === null) { this.schonKnapp = true; this.klang.schicht(3, 2, 1.14); if (G.wertung.eile) this.rahmen.wort(t('mgDoppelt'), 1300, 'ist-klein'); this._ruf(1 + Math.floor(Math.random() * Math.max(1, this.feld.length)), 'p_knapp', 0.7); } if (eil) { const s = Math.ceil(P.rest); if (s !== this.sek && s > 0 && s <= 5) { this.sek = s; this.klang.tick(s); } } if (P.ende !== null) this._schluss();
    }
    if (this.phase === 'ende') { this._bleib(p, a, m, 0.9); if (this.pt > 2.9 && !this.karte) { this.karte = true; this._karte(); } }
    B.frame(dt, L, this._zustand()); this._leute(dt, L); this._hud(); this.klang.frame(dt, [], rig.bearing);
  }
  _zustand() { return { auf: this.phase === 'auf' ? glatt(0, 1.1, this.pt) : 1, eil: this.phase === 'spiel' && this.P.rest < Math.min(12, this.P.T * 0.2) ? 1 : 0, wach: this.phase !== 'auf' || this.pt > 0.7 }; }
  /** Vor dem Start und danach bleibt man, wo man ist (k: wie fest) */
  _bleib(p, a, m, k = 1) { if (k === 1) { setz(p.pos, m.x + a.x, Math.max(p.pos.y, this.place.h(m.x + a.x, m.z + a.z)), m.z + a.z); setz(p.vel, 0, Math.min(0, p.vel.y), 0); } else { p.vel.x *= k; p.vel.z *= k; } }
  _hinweis() { const M = this.merk.gesehen, k = this.G.dinge[0].k; if (!M[`s_${k}`]) { M[`s_${k}`] = 1; this.rahmen.tipp(t(`mgH_${k}`), 5200); } else if (this.G.dinge.some((d) => d.k === 'meiden') && !M.s_luft) { M.s_luft = 1; this.rahmen.tipp(t('mgH_luft'), 4600); } }

  _ereignisse() {
    const { P, bild: B, klang: K, farben, krake } = this, ich = P.A[0], f = B.f; for (const e of P.meld) {
      const a = e.a, mein = a === ich, d = e.d, i = a?.i ?? -1; switch (e.art) {
        case 'punkt': { const x = d?.x ?? a.x, z = d?.z ?? a.z, c = d ? (this.G.dinge.indexOf(d.g) === 1 ? f.gut2 : f.gut) : f.ort; if (d?.g.k !== 'halten') B.stiebe(x, 0.5, z, mein ? 14 : 7, c, mein ? 4 : 3); if (mein) { K.punkt(a.folge || 1, e.wert); this.app.haptic?.(8); if (d && d.g.k !== 'halten' && d.g.k !== 'takt') krake?.greif?.(this.mitte.x + x, this.place.h(this.mitte.x + x, this.mitte.z + z) + 0.4, this.mitte.z + z); if ((a.folge || 0) >= 3) krake?.welle?.(f.gut, 0.8); this._zahl(e.wert); } else if (d?.g.k !== 'halten') K.fremd(); break; }
        case 'erwischt': { const von = e.d; B.stiebe(a.x, 0.7, a.z, 12, von ? farben[von.i] : f.glut, 5); if (mein) { K.treffer(); this.app.haptic?.(28); this.app.rig.shake?.(0.5); krake?.gefuehl?.('staunt', 0.9); if (von) { this.konto[von.i - 1][von.dieb ? 'geklaut' : 'erwischt']++; this._ruf(von.i, von.dieb ? 'p_dieb' : 'p_hab', 0.85); } else if (this.feld.length) this._ruf(1 + Math.floor(Math.random() * this.feld.length), 'p_weh', 0.4); } else if (Math.hypot(a.x - ich.x, a.z - ich.z) < 9) K.stoss(4); break; }
        case 'nimmt': if (mein) { K.hab(); krake?.greif?.(this.mitte.x + a.x, this.place.h(this.mitte.x + a.x, this.mitte.z + a.z) + 0.6, this.mitte.z + a.z); } break; case 'wirft': if (mein) K.rausch(500, 1900, 0.22, 0.14); break; case 'schubst': if (mein) K.stoss(5); break;
        case 'schlag': K.schlag(true); B.stiebe(d.x, 0.2, d.z, 10, f.gut, 2.4, 0.16); break; case 'leben': if (mein) { K.gut(3); this.rahmen.wort(t('mgLeben'), 900, 'ist-klein'); } break; default:
      } void i;
    } P.meld.length = 0; if (P.schlag) { const h = Math.floor((P.taktT / P.schlag) * 4); if (h !== this._tk) { this._tk = h; if (h) K.schlag(false, h); } } const v = P.vorn; if (v !== this.vorn) { if (P.t > 6 && this.vorn !== undefined) { if (v === 0) { K.vorbei(true); if (this.vorn > 0) this._ruf(this.vorn, 'p_nach', 0.6); } else if (this.vorn === 0 && v > 0) { K.vorbei(false); this._ruf(v, 'p_vor', 0.7); } } this.vorn = v; }
  }
  /** Eine kleine Zahl steigt über dem Kopf auf */
  _zahl(w) { if (w < 2) return; this.rahmen.wort(`+${w}`, 520, 'ist-zahl'); }

  /** Die Bewohner: hüpfen beim Laufen, drehen sich nach dem Weg, jubeln am Schluss. Über jedem schwebt ein Licht in seiner Farbe */
  _leute(dt, L) {
    const P = this.P, m = this.mitte; P.A.forEach((a, i) => { if (!i) return; const f = this.feld[i - 1], v = Math.hypot(a.vx, a.vz), ende = this.phase === 'ende', freut = ende && (P.ende === i || (P.ende === -1 && a.jagd)); if (a.stumm > 0) this.yaw[i] += dt * 15; else if (v > 0.4 && !ende) { const z = Math.atan2(a.vx, a.vz); this.yaw[i] += Math.atan2(Math.sin(z - this.yaw[i]), Math.cos(z - this.yaw[i])) * Math.min(1, dt * 10); } else { const z = Math.atan2(P.A[0].x - a.x, P.A[0].z - a.z); this.yaw[i] += Math.atan2(Math.sin(z - this.yaw[i]), Math.cos(z - this.yaw[i])) * Math.min(1, dt * 3); } const y = this.place.h(m.x + a.x, m.z + a.z), hopp = a.raus ? 0 : freut ? 0.3 * Math.abs(Math.sin(this.t * 7 + i)) : 0.13 * Math.min(1, v / 3) * Math.abs(Math.sin(this.t * 9.5 + i * 2)), s = f.kind.height > 2.4 ? 2.4 / f.kind.height : 1; a.y0 = hopp; if (a.raus && !ende) { this.spiel.gaeste.push({ k: f.kind, x: m.x + Math.sin(i * 1.7) * (this.R + 1), y: this.place.h(m.x + Math.sin(i * 1.7) * (this.R + 1), m.z + Math.cos(i * 1.7) * (this.R + 1)), z: m.z + Math.cos(i * 1.7) * (this.R + 1), yaw: i * 1.7 + Math.PI, s }); return; } this.spiel.gaeste.push({ k: f.kind, x: m.x + a.x, y: y + hopp, z: m.z + a.z, yaw: this.yaw[i], s }); L.kristall(m.x + a.x, y + a.kopf * s + 0.18 + hopp + 0.05 * Math.sin(this.t * 3 + i), m.z + a.z, a.jagd ? 0.5 : 0.34, this.t * 1.5 + i, a.jagd ? this.bild.f.glut : this.farben[i], P.vorn === i ? 1.6 : 0.9); });
  }

  _ruf(nr, anlass, wie = 1) { if (nr < 1 || nr > this.feld.length || this.rufT > 0 || Math.random() > wie) return; const f = this.feld[nr - 1], x = this.rufer.such(anlass, f.stil), a = this.P.A[nr], S = this.spiel.stimme; if (!x) return; this.rufer.nimm(x[0]); this.rufT = 2.6; this.rahmen.ruf(f.p.n, x[1], css(this.farben[nr]), 2100 + x[1].length * 26); if (S?.an) S.sprich(x[1], S.profil(f.p, this.lang, { laune: 'froh' }), { wo: () => (this.tot ? null : [this.mitte.x + a.x, this.app.player.pos.y + 1.4, this.mitte.z + a.z]), v: 1.6, hall: 0.1, wer: `p${f.p.i}` }); }

  // ─────────────────────────────────────────────────────────────────── Schluss ──

  _schluss() {
    const { P, G, klang: K, krake } = this, sieg = P.ende === 0, gleich = P.ende === -2; this.phase = 'ende'; this.pt = 0; this.karte = false; this.zahl = undefined; K.ziel(sieg ? 1 : gleich ? 3 : 5); K.schicht(1, 0, 0.94); this.app.haptic?.(30); this.rahmen.wort(t(sieg ? (G.gegner.n && G.gegner.art !== 'jaeger' ? 'mgSieg' : 'mgGeschafft') : gleich ? 'mgGleich' : 'mgVorbei'), 2200, 'ist-klein'); krake?.gefuehl?.(sieg ? 'froh' : gleich ? 'staunt' : 'traurig', 4); const a = P.A[Math.max(0, P.ende)]; for (let i = 0; i < 3; i++) this.bild.stiebe(a.x + Math.sin(i * 2) * 0.8, 1 + i * 0.5, a.z + Math.cos(i * 2) * 0.8, 16, [this.bild.f.gut, this.bild.f.gut2, this.bild.f.ort][i], 5); if (sieg) krake?.welle?.(this.bild.f.ort, 1);
    const w = P.ende > 0 ? P.ende : this.feld.length ? 1 + Math.floor(Math.random() * this.feld.length) : 0; this.rufT = 0; if (w) setTimeout(() => { if (!this.tot) this._ruf(w, P.ende > 0 ? 'p_sieg' : 'p_verl', 1); }, 700); const ich = P.A[0], and = P.A.slice(1).filter((x) => !x.jagd), best = and.sort((x, y) => (y.p || 0) - (x.p || 0))[0], art = G.ziel.art; this.E = { ort: this.ort, art, sieg: sieg ? 1 : gleich ? 0.5 : 0, punkte: ich.p, zeit: P.t, leben: ich.leben, wer: P.ende, knapp: best ? Math.abs(ich.p - best.p) <= Math.max(1, 0.12 * Math.max(ich.p, best.p)) : sieg ? P.rest < P.T * 0.15 : ich.p >= G.ziel.n * 0.85, jagd: P.A.some((x) => x.jagd), leute: this.konto.map((k, i) => ({ ...k, vorn: P.ende === i + 1 })), namen: Object.fromEntries(this.feld.map((f) => [f.p.i, f.p.n])) }; this.neu = this.merk.partie(this.E); this.ergebnis?.(this.E, this.neu);
  }
  _karte() {
    if (this.tot) return; const { E, neu, P, G, merk } = this, A = P.A.map((a, i) => ({ a, i })).filter((x) => !x.a.jagd), wie = (a) => (G.ziel.art === 'leben' ? (a.raus ? -1e5 + (a.rausT || 0) : a.leben * 1000 + a.p) : a.p); A.sort((x, y) => (y.i === P.ende) - (x.i === P.ende) || wie(y.a) - wie(x.a)); const [k, V] = merk.spielgeschichte(E, neu), satz = Object.entries(V).reduce((s, [q, w]) => s.replaceAll(`{${q}}`, w), t(k)), O = merk.kennt(this.ort), min = G.ziel.art === 'zuerst' || G.ziel.art === 'quote', titel = E.sieg === 1 ? t(G.gegner.n && G.gegner.art !== 'jaeger' ? 'mgSieg' : 'mgGeschafft') : E.sieg ? t('mgGleich') : P.ende > 0 ? fuell('mgZweiter', this.feld[P.ende - 1].p.n) : t('mgVorbei'); this.app.input.setMode('none');
    this.rahmen.ergebnis({ unter: this.name, titel, marken: [...(neu.best ? [t(min ? 'mgNeuBest' : 'mgNeuBestWert')] : []), ...(neu.fassung ? [t('mgFassung')] : [])], geschichte: satz, liste: A.length > 1 ? A.map((x, j) => ({ platz: j + 1, name: x.i ? this.feld[x.i - 1].p.n : t('mgDu'), wert: G.ziel.art === 'leben' ? (x.a.raus ? `${Math.round(x.a.rausT)} s` : '●'.repeat(Math.max(0, x.a.leben))) : `${x.a.p}`, du: !x.i, farbe: css(this.farben[x.i]) })) : [], werte: [['uhr', t('mgZeit'), `${E.zeit.toFixed(1)} s`], ...(O?.best ? [['pokal', t(min ? 'mgBest' : 'mgBestWert'), min ? `${O.best.toFixed(1)} s` : String(Math.round(O.best))]] : []), ['auge', t('mgSiege'), `${O?.siege || 0} / ${O?.mal || 0}`]],
      nochmal: () => { this.rahmen.zu(); this.rahmen.wechsel(() => { if (this.tot) return; this.app.input.setMode('world'); this._neu(); this.werte = null; this._plan(); this.vorn = undefined; this.sek = undefined; this.phase = 'auf'; this.pt = 0; this.klang.schicht(1, 0, 1); }); }, fertig: () => { this.rahmen.zu(); this.weg(); } });
  }

  weg() { if (this.gehtWeg) return; this.gehtWeg = true; this.rahmen.wechsel(() => this.raeume()).catch((e) => console.error('[terra] Spiel', e)); }
  /** Sofort aufräumen. Man steht danach am Rand des Felds, dort, wo das Zeichen ist */
  raeume() {
    if (this.tot) return; this.tot = true; const { app } = this, p = app.player, h = this.her, r = app.rig; for (const f of this.feld) delete f.p._bau; p.offen = false; setz(p.pos, h.x, Math.max(this.place.h(h.x, h.z), h.y), h.z); setz(p.vel, 0, 0, 0); p.heading = h.h; p.mode = 'walk'; p.speed = 0; this.krake?.gefuehl?.('ruhig', 0); this.rahmen.anzeigeZu(); this.klang.ende(); this.bild?.dispose(); this.frei.aus(); r.zoom = this.rig0.zoom; r.pitch = this.rig0.pitch; r.snap(p); if (app.state === 'world') app.input.setMode('world'); this.fertig?.(this.E ? { ...this.E, neu: this.neu } : null);
  }
}
void LEIB; void DINGE;
