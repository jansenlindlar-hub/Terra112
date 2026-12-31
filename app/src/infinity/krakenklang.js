// Der leise Gang des Kraken.
//
// Bisher machte jeder zweite Arm beim Aufsetzen zwei kurze Geräusche, beim Laufen bis zu vierzehnmal in der Sekunde: ein Trommeln. Jetzt füllen die Kontakte nur noch
// einen Vorrat an Bewegung, und daraus wird ein einziges weiches Gleiten, das dem Tempo folgt: feucht auf Holz, saugend auf Stein, ein Rauschen im Wasser. Steht er,
// ist der Vorrat nach einer Viertelsekunde leer, und die Schleife endet. Nahe Kontakte ergeben zusammen höchstens dreimal je Sekunde ein kaum hörbares Lösen eines Saugnapfs.
//
// Zwei Regler, die nichts miteinander zu tun haben: wie laut ICH meinen Gang höre, und wie weit ihn die Wesen der Dunkelwelt hören. Stimmen, Brandung und andere Figuren
// behalten ihre eigene Lautstärke.

import { bus } from '../core/events.js';
import { neu } from './schalter.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), FACH = 'terra.infinity.gang';
/** Je Untergrund: [Tiefpass Hz, Bandpass Hz, Güte, Anteil Feuchte, Lautheit, Saugnapf Hz, Anteil Saugnapf] */
export const GRUND = { holz: [360, 760, 0.9, 0.5, 1, 330, 0.8], stein: [300, 620, 0.8, 0.34, 0.85, 270, 1], erde: [260, 1150, 0.5, 0.2, 0.8, 210, 0.35], gras: [280, 2100, 0.4, 0.24, 0.55, 200, 0.35], sand: [240, 2600, 0.35, 0.3, 0.75, 180, 0.12], wasser: [520, 900, 0.5, 0.55, 0.62, 380, 0.4] };
const AUS = { path: 'erde', gravel: 'sand', earth: 'erde', forest: 'gras', grass: 'gras', sand: 'sand', rock: 'stein', stone: 'stein', asphalt: 'stein', hard: 'stein', wood: 'holz' };

/** Die Klangquelle selbst: läuft in jedem AudioContext, auch beim Messen ohne Lautsprecher */
export class Gleiten {
  constructor(ctx, ziel, hall, rauschen) { this.c = ctx; this.ziel = ziel; this.hall = hall; this.rauschen = rauschen; this.e = 0; this.takt = 0; this.sn = 9; this.n = 0; this.toene = 0; this.Q = null; this.still = 0; }
  kontakt(k = 0.3) { this.n++; this.e = Math.min(1, this.e + 0.1 + 0.2 * k); }
  _an(jetzt) {
    if (this.Q) return this.Q; const c = this.c, s = c.createBufferSource(), tief = c.createBiquadFilter(), band = c.createBiquadFilter(), gt = c.createGain(), gb = c.createGain(), g = c.createGain(), h = c.createGain(); s.buffer = this.rauschen; s.loop = true; s.playbackRate.value = 0.8; tief.type = 'lowpass'; tief.Q.value = 0.3; band.type = 'bandpass'; g.gain.value = 0; h.gain.value = 0.35; s.connect(tief); s.connect(band); tief.connect(gt); band.connect(gb); gt.connect(g); gb.connect(g); g.connect(this.ziel); if (this.hall) { g.connect(h); h.connect(this.hall); } s.start(jetzt, Math.random()); this.toene++; return (this.Q = { s, tief, band, gt, gb, g, h });
  }
  _ab() { const Q = this.Q; if (!Q) return; this.Q = null; try { Q.s.stop(); } catch { /* war schon aus */ } Q.g.disconnect(); Q.h.disconnect(); }
  /** Ein Bild. tempo: Körperhöhen je Sekunde, grund: Name aus GRUND, laut: Regler, gross: Körperhöhe [m] */
  folge(dt, { tempo = 0, dreht = 0, grund = 'erde', laut = 1, gross = 1.72 }) {
    const G = GRUND[grund] || GRUND.erde, t = this.c.currentTime, regt = klemm(tempo / 2.6, 0, 1) + 0.25 * klemm(dreht / 2.5, 0, 1), vorrat = this.e; this.e *= Math.exp(-dt / (regt > 0.05 ? 0.42 : 0.09)); const soll = laut * G[4] * 0.0058 * Math.sqrt(klemm(vorrat, 0, 1)) * (0.3 + 0.7 * regt) * (regt > 0.02 ? 1 : 0.25), tief = Math.min(1.5, Math.sqrt(1.6 / Math.max(0.05, gross)));
    if (soll > 0.00007) { const Q = this._an(t); this.still = 0; Q.g.gain.setTargetAtTime(soll, t, 0.07); Q.tief.frequency.setTargetAtTime(G[0] * tief * (0.8 + 0.5 * regt), t, 0.12); Q.band.frequency.setTargetAtTime(G[1] * tief * (0.85 + 0.4 * regt), t, 0.12); Q.band.Q.value = G[2]; Q.gt.gain.setTargetAtTime(1, t, 0.1); Q.gb.gain.setTargetAtTime(G[3], t, 0.1); } else if (this.Q) { this.Q.g.gain.setTargetAtTime(0, t, 0.05); if ((this.still += dt) > 0.6) this._ab(); }
    // Ein Saugnapf löst sich: höchstens alle 0,34 s, je mehr Arme gerade griffen, desto deutlicher, aber nie als Spitze
    this.sn += dt; this.takt += regt * dt; if (soll > 0.0005 && this.sn > 0.34 && this.takt > 0.2 && this.n) { this.sn = 0; this.takt = 0; const v = soll * 2.1 * G[6] * Math.min(1, 0.5 + 0.12 * this.n), c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), r = Math.random(); this.n = 0; if (v > 0.0004) { this.toene++; s.buffer = this.rauschen; f.type = 'bandpass'; f.Q.value = 2.2; f.frequency.setValueAtTime(G[5] * tief * (0.9 + 0.3 * r), t); f.frequency.exponentialRampToValueAtTime(G[5] * tief * 1.7, t + 0.07); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.028); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13); s.connect(f); f.connect(g); g.connect(this.ziel); if (this.hall) g.connect(this.hall); s.start(t, r); s.stop(t + 0.15); } }
  }
  weg() { this._ab(); }
}

export class Krakenklang {
  constructor(app) {
    this.app = app; this.G = null; this.pegel = 1; this.weite = 1; this.k = 0; try { const j = JSON.parse(localStorage.getItem(FACH) || 'null'); if (j) { this.pegel = klemm(Number(j.pegel ?? 1), 0, 2); this.weite = klemm(Number(j.weite ?? 1), 0.2, 2); } } catch { /* Vorgabe */ }
    bus.on('wesen:tritt', (k) => { if (neu.krakenklang) this.G?.kontakt(k); });
  }
  setze(w, x) { this[w] = w === 'pegel' ? klemm(x, 0, 2) : klemm(x, 0.2, 2); try { localStorage.setItem(FACH, JSON.stringify({ pegel: this.pegel, weite: this.weite })); } catch { /* gilt bis zum Schließen */ } }
  _grund(P) { const C = this.app.world.collision; if (P.wasser > 0.03 * P.hoehe) return 'wasser'; const y = P.pos.y, b = this.app.world.ground(P.pos.x, P.pos.z), o = C.roofAt?.(P.pos.x, P.pos.z, y + 0.3 * P.hoehe) ?? -1e9; if (o > b + 0.03 && Math.abs(o - y) < 0.3 * P.hoehe) { const B = this.app.genesis?.spiel?.bauh, q = B?.s.L.find((q) => Math.hypot(q.x - P.pos.x, q.z - P.pos.z) < q.R); if (q?.was === 'fischerturm') return y - q.y < 1.6 ? 'stein' : 'holz'; if (q?.was === 'pruefhof') return q.g?.hof?.stil === 'steg' ? 'holz' : 'stein'; if (['wechselhof', 'gasse', 'kopfturm'].includes(q?.was)) return 'stein'; return q && !(q.g?.stoff === 'stein' || ['burg', 'turm', 'kirche', 'tempel', 'mauer', 'bruecke', 'leuchtturm', 'tor', 'pyramide'].includes(q.was)) ? 'holz' : 'stein'; } return AUS[this.app.sound?.lastStep] || (this.app.world.own ? 'gras' : 'stein'); }
  frame(dt) {
    const s = this.app.sound, P = this.app.player; if (!neu.krakenklang || !s?.ctx || s.ctx.state !== 'running' || !s.enabled || !s.wesen || !s.noise || P.erd) { if (this.G) this.G.weg(); return; } this.G ||= new Gleiten(s.ctx, s.master, s._stepSend, s.noise); if ((this.k -= dt) < 0) { this.k = 0.25; this.grund = this._grund(P); } const am = P.mode === 'walk' || P.mode === 'swim';
    this.G.folge(dt, { tempo: am ? P.speed / P.hoehe : 0, dreht: am ? Math.abs(this.app.avatars._turn || 0) : 0, grund: this.grund, laut: this.pegel, gross: P.hoehe });
  }
}
