// Wetter und Uhrzeit auf Zuruf – und das eigene Wetter jeder erschaffenen Welt.
//
// Das Umgebungsmodell (world/environment.js) fragt jeden Augenblick zwei Dinge: den Himmel des Ortes (place.himmel: Decke, Nebel, Dunst)
// und das Wetter (Regen, Schnee, Sturm). Hier wird beides weich verstellt. Ohne Wunsch gilt, was GENESIS für die Gegend vorsieht.

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x);
const ART = { regen: { regen: 0.75, decke: 0.95, nebel: 0.06, wind: 6 }, schnee: { schnee: 0.8, decke: 0.9, nebel: 0.1, wind: 2.5, tiefe: 0.09 }, gewitter: { regen: 1, decke: 1, nebel: 0.05, wind: 13, sturm: 1 }, sturm: { regen: 0.25, decke: 0.86, nebel: 0.03, wind: 16 }, nebel: { decke: 0.7, nebel: 0.8, wind: 1 }, klar: { decke: 0.04, nebel: 0, wind: 2 }, wolken: { decke: 0.97, nebel: 0.03, wind: 3 }, nordlicht: { decke: 0.02, nebel: 0, wind: 1.5, lichter: 1 }, sternschnuppen: { decke: 0.02, nebel: 0, wind: 1.5, sterne: 1 }, asche: { asche: 1, wind: 4 } };

export class Wetter {
  constructor(S) { this.S = S; this.w = null; this.bis = 0; this.t = 0; this.zu = 0; this.fest = null; this.ist = { regen: 0, schnee: 0 }; this.schnuppen = []; }
  /** Wetter für eine Weile (Sekunden); null: wie es kommt */
  setze(was, stark = 0, dauer = 420) { this.w = ART[was] ? { ...ART[was], was } : null; if (this.w && stark) for (const k of ['regen', 'schnee', 'nebel']) if (this.w[k]) this.w[k] = Math.min(1, this.w[k] * 1.35); this.bis = this.t + dauer; if (['nordlicht', 'sternschnuppen'].includes(was) && this.S.place && this.S.place.dunkel < 0.6) this.uhr(23.4); }
  /** Stellt die Uhr der Welt; die Zeit läuft von dort weiter */
  uhr(h) { const sp = this.S.spiel, p = this.S.place; if (p?.welt) { this.fest = h; return; } if (sp.leben) sp.phase = h - (sp.leben.t % 24); }
  /** Der Himmel in einer Farbe ([r, g, b] linear) oder wieder wie er ist (null) */
  himmel(c) { if (!this.fins0 || c?.[2] !== 0.02) this.roh = c; if (!c) { this.farbe = null; return; } const m = Math.max(...c, 0.02), d = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; this.farbe = c.map((v) => 0.12 + (d < 0.03 ? 0.25 : 1.35) * (v / m) ** 0.7); this.dunst = c.map((v) => (d < 0.03 ? 0.03 + v : 0.05 + 0.95 * (v / m) ** 0.62)); }
  /** Etwas schiebt sich vor die Sonne; nach einer knappen Minute ist es vorbei */
  finsternis() { this.fins = 52; this.davor = this.fins0 ? this.davor : this.roh || null; this.fins0 = true; this.himmel([0.01, 0.01, 0.02]); this.setze('klar', 0, 90); }
  /** Eine Stufe dunkler oder heller: von der Stunde aus, die gerade ist */
  stufe(ab) { const p = this.S.place, h = ((this.festeUhr ?? p?.uhr ?? 12) % 24 + 24) % 24; if (ab) this.uhr(h >= 7 && h < 17.5 ? 19.3 : h >= 17.5 && h < 20.4 ? 21.4 : 0.6); else { this.uhr(h < 5 || h >= 20.5 ? 6.7 : h < 9 ? 11.5 : h >= 16.5 ? 14 : 12.5); if (h >= 9 && h < 16.5) this.setze('klar'); } }
  /** Die Zeit anhalten oder weiterlaufen lassen */
  halt(an) { const p = this.S.place; this.steht = an ? (this.festeUhr ?? p?.uhr ?? 12) : null; }
  /** Feste Uhrzeit dieser Welt oder null */
  get festeUhr() { const z = this.S.place?.snap.zug; return z ? this.fest ?? z.uhr : null; }
  betritt() { this.fest = null; this.steht = null; const z = this.S.place?.snap.zug; this.w = z?.wetter && ART[z.wetter] ? { ...ART[z.wetter], was: z.wetter, welt: 1 } : null; this.bis = 1e12; }

  /** Verstellt den Himmel des Ortes (aufgerufen aus place.js · _laune) */
  luft(S, dt) { if (this.farbe || this.fz > 0.01) { this.fz = (this.fz || 0) + ((this.farbe ? 1 : 0) - (this.fz || 0)) * (1 - Math.exp(-dt * 0.8)); const F = (this.falt = this.farbe || this.falt); for (let i = 0; i < 3; i++) S.tint[i] += (F[i] - S.tint[i]) * this.fz; S.haze += (Math.max(S.haze, 1.6) - S.haze) * this.fz; const D = this.dunst; S.dunst = [0, 1, 2].map((i) => (S.dunst?.[i] ?? 0.7) + (D[i] - (S.dunst?.[i] ?? 0.7)) * this.fz); S.misch = Math.max(S.misch || 0, 0.9 * this.fz); } const w = this.w, q = 1 - Math.exp(-dt * 0.5); this.zu += ((w ? 1 : 0) - this.zu) * q; if (this.zu < 0.004 || (!w && !this.alt)) return; const W = (this.alt = w || this.alt), k = this.zu; if (W.decke !== undefined && !(W.welt && W.asche)) S.decke += (W.decke - S.decke) * k; if (W.nebel !== undefined) S.nebel += (W.nebel - S.nebel) * k; if (W.sturm || W.regen) S.haze += (Math.max(S.haze, 4) - S.haze) * k * 0.6; }

  frame(dt, L) {
    if (this.steht !== null && this.steht !== undefined && this.festeUhr === null) this.uhr(this.steht);
    if (Math.abs((this.fz || 0) - (this.fzAlt || 0)) > 0.22 || (this.fzAlt && (this.fz || 0) < 0.02)) { this.fzAlt = (this.fz || 0) < 0.02 ? 0 : this.fz; this.S.app.engine.invalidateEnvironment?.(); }          // das Streulicht folgt der Farbe des Himmels
    if (this.fins > 0 && (this.fins -= dt) <= 0) { this.fins0 = false; this.himmel(this.davor); }
    this.t += dt; if (this.w && !this.w.welt && this.t > this.bis) { const z = this.S.place?.snap.zug?.wetter; this.w = z && ART[z] ? { ...ART[z], was: z, welt: 1 } : null; } const w = this.w || {}, E = this.S.app.world.env.weather, I = this.ist, q = 1 - Math.exp(-dt * 0.45); if (E?.own) { I.regen += ((w.regen || 0) - I.regen) * q; I.schnee += ((w.schnee || 0) - I.schnee) * q; E.rain = I.regen > 0.01 ? I.regen : 0; E.snow = I.schnee > 0.01 ? I.schnee : 0; E.snowDepth = w.tiefe && !this.S.unten ? w.tiefe * klemm(I.schnee, 0, 1) : 0; E.kind = w.sturm ? 'storm' : I.regen > 0.05 ? 'rain' : I.schnee > 0.05 ? 'snow' : 'partly'; E.wind = (E.wind ?? 2.5) + ((w.wind ?? 2.5) - (E.wind ?? 2.5)) * q; }
    if (w.lichter) this._nordlicht(L); if (w.sterne) this._schnuppen(dt, L); if (w.asche) this._asche(L);
  }
  /** Bänder am Nachthimmel, die langsam wehen */
  _nordlicht(L) { const C = this.S.app.engine.camera.position, d = this.S.place?.dunkel || 0; if (d < 0.3) return; for (let i = 0; i < 26; i++) { const a = -1.3 + i * 0.1 + 0.12 * Math.sin(this.t * 0.11 + i * 0.4), r = 900 + 90 * Math.sin(i * 0.7 + this.t * 0.07), x = C.x + Math.sin(a) * r, z = C.z - Math.cos(a) * r, h = 210 + 60 * Math.sin(i * 0.5 + this.t * 0.15), y = C.y + 190 + 40 * Math.sin(i * 0.31 - this.t * 0.09), g = 0.5 + 0.5 * Math.sin(i * 0.9 + this.t * 0.5); L.strahl(x, y, z, x + 30, y + h, z, 55, [0.12 + 0.35 * (1 - g), 0.85 * g + 0.15, 0.5 + 0.35 * (1 - g)], 0.11 * d, true); } }
  _schnuppen(dt, L) { const C = this.S.app.engine.camera.position, d = this.S.place?.dunkel || 0; if (Math.random() < dt * 1.7 && this.schnuppen.length < 7) { const a = Math.random() * 6.28, r = 500 + 300 * Math.random(); this.schnuppen.push({ t: 0, x: C.x + Math.sin(a) * r, y: C.y + 260 + 200 * Math.random(), z: C.z + Math.cos(a) * r, vx: (Math.random() - 0.5) * 420, vy: -90 - 90 * Math.random(), vz: (Math.random() - 0.5) * 420 }); } this.schnuppen = this.schnuppen.filter((s) => { s.t += dt; const u = s.t / 1.1; if (u > 1) return false; const x = s.x + s.vx * s.t, y = s.y + s.vy * s.t, z = s.z + s.vz * s.t; L.strahl(x, y, z, x - s.vx * 0.16, y - s.vy * 0.16, z - s.vz * 0.16, 1.7, [0.85, 0.93, 1], Math.sin(u * 3.14) * (0.25 + 0.75 * d), true); return true; }); }
  /** Glut, die in der Luft treibt */
  _asche(L) { const C = this.S.app.engine.camera.position; for (let i = 0; i < 46; i++) { const h = (k) => { const s = Math.sin(i * k + 3.1) * 43758.5453; return s - Math.floor(s); }, w = 26, x = C.x + ((((h(12.98) * w * 2 + this.t * (0.6 + h(3.3)) - C.x) % (w * 2)) + w * 2) % (w * 2)) - w, z = C.z + ((((h(78.2) * w * 2 + this.t * 0.4 - C.z) % (w * 2)) + w * 2) % (w * 2)) - w, y = C.y - 4 + ((h(37.7) * 14 + this.t * (0.35 + 0.5 * h(9.1))) % 14); L.punkt(x + Math.sin(this.t + i) * 0.3, y, z, 0.05 + 0.05 * h(5.5), [1, 0.42 + 0.2 * h(2.2), 0.12], 0.5 + 0.4 * Math.sin(this.t * 5 + i * 2)); } }
}
