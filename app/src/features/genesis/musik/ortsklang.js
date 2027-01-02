// Was an einem Ort andauernd zu hören ist: Wasser in einer steinernen Rinne, eine Werft, ein Steinbruch, ein Riff.
//
// Wer eine Quelle in der Welt hat, ruft dauer() in jedem Bild mit ihrem Ort. Solange er das tut, läuft sie; bleibt der Ruf aus, blendet sie
// aus und räumt sich weg. Niemand muss etwas starten, anhalten oder aufheben, und nach einem Fehler im Spiel summt nichts weiter.
//
// Arbeit klingt nicht im Kreis. Darum besteht nur, was wirklich gleichmäßig rauscht, aus einer Schleife; Hammer, Säge, Tropfen und Schaufeln
// sind einzelne Aufnahmen, die nach Regeln fallen: Ein Zimmermann schlägt fünfmal, verschnauft und greift dann zur Säge.
//
// Höchstens sechs Quellen klingen zugleich, die nächsten gewinnen. Alles stammt aus Aufnahmen (assets/library/musik: ortwasser, ortwerk,
// ortmeer, ortluft); was noch nicht geladen ist, fehlt einen Augenblick lang und kommt dann dazu.

const R = Math.random, zw = (a, b) => a + (b - a) * R(), eins = (L) => L[Math.floor(R() * L.length)], klemm = (x, a, b) => (x < a ? a : x > b ? b : x), glatt = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const reihe = (n, k) => Array.from({ length: k }, (_, i) => `${n}${i + 1}`), PLATSCH = reihe('platsch', 6), SCHWAPP = reihe('schwapp', 4), TROPF = reihe('tropf', 8), GURGEL = reihe('gurgel', 4), SCHLAG = reihe('schlag', 6), SAEGE = reihe('saege', 2), TAU = reihe('tau', 7), POLLER = reihe('poller', 2), MEISSEL = reihe('meissel', 6), SCHUTT = reihe('schutt', 2), ACHSE = reihe('achse', 3), BLASEN = reihe('blasen', 4), SCHLURF = reihe('schlurf', 3), SCHLUCK = reihe('schluck', 3), HAUCH = reihe('hauch', 2), AECHZ = reihe('aechz', 2);
const ZUGLEICH = 6, TAKT = 0.2, VORAUS = 0.5, STUMM = 0.45, AUS = 1.6, NAEHE = 3;              // Quellen zugleich; Sekunden zwischen zwei Blicken; so weit wird geplant; so lange darf der Ruf ausbleiben; Ausblenden (s); Rufe näher als so viele Meter meinen dieselbe Quelle

/** Eine Reihe von Schlägen im Takt eines Menschen, dann eine Pause. q.n: wie viele noch */
const reiheSchlaege = (q, L, { n, takt, tempo, pause, v }) => { if (!(q.n > 0)) { q.n = Math.round(zw(...n)); q.abstand = zw(...takt); q.hoch = zw(...tempo); q.kraft = zw(0.6, 1); } q.n--; q.spiel(eins(L), v * q.kraft * zw(0.72, 1), { tempo: q.hoch * zw(0.975, 1.025) }); return q.n ? q.abstand * zw(0.94, 1.06) : zw(...pause); };

/**
 * bett: [[Klang, Tempo, Stärke, { nach, bis, in_ }]…] läuft im Kreis; wahlweise erst nach so vielen Sekunden, und das Tempo steigt in_ Sekunden lang
 * auf bis; nah: bis zu so vielen Metern bleibt es gleich laut; weit: so weit trägt es; raum: eigener Hall (raeume.js), sonst der des Ortes; hall:
 * Anteil; wiegt: die Betten werden im Wechsel lauter und leiser; schwankt: und dabei um so viele Halbtöne höher und tiefer; unten: gehört unter Wasser; L: was die Ereignisse brauchen; tu(q): das nächste Ereignis, gibt die Sekunden bis zum übernächsten zurück
 */
export const ORTSKLANG = {
  kanal: { bett: [['rinne1', 1, 0.66], ['rinne2', 1, 0.44]], nah: 2.5, weit: 45, hall: 0.35, L: GURGEL, tu: (q) => { q.spiel(eins(GURGEL), zw(0.12, 0.35), { tempo: zw(0.95, 1.35) }); return zw(0.9, 4); } },
  quelle: { bett: [['quell1', 1, 0.42], ['quell2', 0.94, 0.25]], nah: 4, weit: 80, raum: 'hoehle', hall: 0.5, L: GURGEL, tu: (q) => { q.spiel(eins(GURGEL), zw(0.12, 0.32), { tempo: zw(0.5, 0.8) }); return zw(1.4, 5); } },
  sickern: { nah: 2.5, weit: 38, raum: 'hoehle', hall: 0.85, L: TROPF, tu: (q) => { q.spiel(eins(TROPF), zw(0.17, 0.5), { tempo: zw(0.68, 1.3) }); if (R() < 0.28) q.spiel(eins(TROPF), zw(0.09, 0.22), { in_: zw(0.11, 0.4), tempo: zw(0.8, 1.5) }); return zw(0.3, 2.5) / (0.35 + 0.65 * q.v); } },
  muehlrad: { bett: [['rinne1', 0.78, 0.42], ['quell2', 1.05, 0.32]], nah: 5, weit: 95, hall: 0.2, L: [...PLATSCH, ...ACHSE], tu: (q) => { q.n = ((q.n || 0) + 1) % 14; q.spiel(PLATSCH[(q.n * 5) % 6], zw(0.52, 0.76), { tempo: zw(0.82, 0.96) }); if (q.n === 3 || (q.n === 10 && R() < 0.6)) q.spiel(eins(ACHSE), zw(0.24, 0.4), { tempo: zw(0.8, 1), in_: 0.2 }); return (0.74 / (0.25 + 0.75 * q.v)) * zw(0.96, 1.04); } },
  werft: { nah: 5, weit: 140, hall: 0.35, L: [...SCHLAG, ...SAEGE], tu: (q) => { if (!(q.n > 0) && R() < 0.3) { q.spiel(eins(SAEGE), zw(0.42, 0.68), { tempo: zw(0.88, 1.06) }); return zw(4.6, 7.5); } return reiheSchlaege(q, SCHLAG, { n: [3, 8], takt: [0.4, 0.58], tempo: [0.86, 1.14], pause: [1, 5], v: 1.4 }); } },
  hafen: { bett: [['pfahl', 0.9, 0.5]], nah: 5, weit: 85, hall: 0.2, L: [...SCHWAPP, ...TAU, ...POLLER], tu: (q) => { const z = R(); if (z < 0.5) q.spiel(eins(SCHWAPP), zw(0.38, 0.85), { tempo: zw(0.8, 1.1) }); else if (z < 0.86) q.spiel(eins(TAU), zw(0.2, 0.5), { tempo: zw(0.78, 1.12) }); else q.spiel(eins(POLLER), zw(0.5, 0.95), { tempo: zw(0.85, 1.1) }); return zw(0.7, 3.2); } },
  steinbruch: { nah: 6, weit: 170, hall: 0.55, L: [...MEISSEL, ...SCHUTT], tu: (q) => { if (!(q.n > 0) && R() < 0.22) { q.spiel(eins(SCHUTT), zw(0.42, 0.95), { tempo: zw(0.75, 1) }); return zw(1.2, 3); } return reiheSchlaege(q, MEISSEL, { n: [5, 13], takt: [0.36, 0.52], tempo: [0.88, 1.16], pause: [1.2, 6], v: 1.1 }); } },
  brunnen_leer: { nah: 3, weit: 45, raum: 'brunnen', hall: 0.95, L: ['winde1', 'eimer1', 'eimer2'], tu: (q) => { if (q.n === 1) { q.n = 0; q.spiel(eins(['eimer1', 'eimer2']), 0.52, { tempo: zw(0.92, 1.06) }); return zw(9, 18); } q.n = 1; q.spiel('winde1', 0.24, { tempo: zw(0.9, 1.05) }); return zw(2.9, 3.5); } },
  laufbrunnen: { bett: [['strahl1', 1, 0.8], ['strahl2', 0.96, 0.54]], nah: 2.2, weit: 42, hall: 0.22, L: GURGEL, tu: (q) => { q.spiel(eins(GURGEL), zw(0.18, 0.45), { tempo: zw(1.05, 1.6) }); return zw(0.5, 2.6); } },
  // Ein Tier, so groß wie ein Haus: Es zieht drei Sekunden lang und schluckt. Auf seinem Rücken steigt das Wasser in der Zisterne, und je voller sie wird, desto höher klingt sie
  trinken: { bett: [['zisterne1', 0.74, 0.44, { nach: 2.4, bis: 1.3, in_: 13 }], ['zisterne2', 0.8, 0.3, { nach: 4, bis: 1.4, in_: 12 }]], nah: 9, weit: 120, raum: 'brunnen', hall: 0.4, L: [...SCHLURF, ...SCHLUCK], tu: (q) => { q.n = (q.n || 0) + 1; if (q.n % 2) { q.spiel(eins(SCHLURF), zw(0.5, 0.72), { tempo: zw(0.86, 1.06), auf: 0.25 }); return zw(2.7, 3.3); } q.spiel(eins(SCHLUCK), zw(0.42, 0.6), { tempo: zw(0.84, 1.04) }); return zw(0.9, 1.5); } },
  // Der Zug aus einem Schacht zur Unterwelt: Zwei Winde lösen einander ab und heulen mal höher, mal tiefer; dann und wann stößt es herauf, und selten ächzt etwas sehr weit unten
  schacht: { bett: [['zugluft1', 1, 0.3], ['zugluft2', 1, 0.28]], wiegt: true, schwankt: 1.4, nah: 10, weit: 70, raum: 'hoehle', hall: 0.1, L: [...HAUCH, ...AECHZ], tu: (q) => { q.n = (q.n || 0) + 1; if (q.n > 2 && R() < 0.4) { q.n = 0; q.spiel(eins(AECHZ), zw(0.09, 0.17), { tempo: zw(0.78, 1) }); return zw(9, 15); } q.spiel(eins(HAUCH), zw(0.22, 0.45), { tempo: zw(0.82, 1.15) }); return zw(6, 13); } },
  riff: { unten: true, bett: [['knister1', 1, 0.56], ['knister2', 1, 0.42]], nah: 6, weit: 55, hall: 0, L: BLASEN, tu: (q) => { q.spiel(eins(BLASEN), zw(0.08, 0.22), { tempo: zw(0.7, 1.2) }); return zw(4, 12); } },
  tangfeld: { unten: true, bett: [['sog', 1, 0.29], ['sog', 0.74, 0.22]], wiegt: true, nah: 7, weit: 45, hall: 0, L: BLASEN, tu: (q) => { q.spiel(eins(BLASEN), zw(0.1, 0.3), { tempo: zw(0.8, 1.3) }); return zw(3, 9); } },
};
const BANK = { rinne: 'ortwasser', quell: 'ortwasser', pfahl: 'ortwasser', platsch: 'ortwasser', schwapp: 'ortwasser', tropf: 'ortwasser', gurgel: 'ortwasser', strahl: 'ortwasser', zisterne: 'ortwasser', schlurf: 'ortwasser', schluck: 'ortwasser', knister: 'ortmeer', sog: 'ortmeer', blasen: 'ortmeer', zugluft: 'ortluft', hauch: 'ortluft', aechz: 'ortluft' }, bank = (n) => BANK[n.replace(/\d+$/, '')] || 'ortwerk';

/** Eine Quelle, solange sie klingt: ihre Knoten, ihr Bett und was sie als Nächstes tut */
class Laut {
  constructor(o, q, Z) {
    this.o = o; this.q = q; this.Z = Z; this.v = q.v; this.lebt = new Map(); const c = (this.c = o.c), E = q.E, g = (v) => { const x = c.createGain(); x.gain.value = v; return x; }; this.ein = g(0); this.luft = c.createBiquadFilter(); this.luft.type = 'lowpass'; this.luft.Q.value = 0.3; this.luft.frequency.value = 16000; const p = (this.p = c.createPanner()); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = E.nah; p.rolloffFactor = 1;
    this.ein.connect(this.luft); this.luft.connect(p); p.connect(Z.trocken); this.nass = null; if (Z.nass && E.hall) { this.nass = g(0); this.luft.connect(this.nass); this.nass.connect(Z.nass); } this.ort(true); this.naechst = c.currentTime + zw(0.1, 0.8); this.seit = c.currentTime; this.betten = (E.bett || []).map(([n, tempo, v, u = null]) => ({ n, tempo, v, u, s: null, g: null })); this.wiegeT = 0; for (const n of E.L) o.klang(n);
  }
  /** Rückt nach, wohin die Quelle gewandert ist, und wie weit weg sie ist */
  ort(sofort = false) {
    const { q, p, c } = this, t = c.currentTime; if (!p.positionX) p.setPosition(q.x, q.y, q.z); else if (sofort) { p.positionX.value = q.x; p.positionY.value = q.y; p.positionZ.value = q.z; } else { p.positionX.setTargetAtTime(q.x, t, 0.12); p.positionY.setTargetAtTime(q.y, t, 0.12); p.positionZ.setTargetAtTime(q.z, t, 0.12); }
    const E = q.E, fern = 1 - glatt(0.6, 1, q.d / E.weit); this.luft.frequency.setTargetAtTime(klemm(16000 / (1 + q.d / 30), 1400, 16000), t, 0.2); this.ein.gain.setTargetAtTime(this.geht ? 0 : q.v ** 0.7 * fern * this.o.daempf(E), t, this.geht ? AUS / 4 : 0.35); this.nass?.gain.setTargetAtTime(E.hall * fern / (1 + 0.6 * Math.max(0, q.d - E.nah) / E.nah) ** 0.7, t, 0.3);
  }
  /** Ein Ereignis der Quelle. v: Stärke, tempo: Tonhöhe und Länge, in_: Sekunden später, auf: weich einblenden (s) */
  spiel(n, v, { tempo = 1, in_ = 0, auf = 0 } = {}) { const G = this.o.klang(n); if (!G) return; const c = this.c, s = c.createBufferSource(), g = c.createGain(), t = Math.max(c.currentTime + 0.005, this.um + in_); s.buffer = G.b; s.playbackRate.value = tempo; if (auf) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * G.v, t + auf); } else g.gain.value = v * G.v; s.connect(g); g.connect(this.ein); s.onended = () => { this.lebt.delete(s); s.disconnect(); g.disconnect(); }; this.lebt.set(s, g); s.start(t, G.von); }
  _bett(B) { const G = this.o.klang(B.n), c = this.c, t = c.currentTime, u = B.u; if (!G || (u && t < this.seit + u.nach)) return; const s = c.createBufferSource(), g = c.createGain(), k = s.playbackRate; s.buffer = G.b; s.loop = true; s.loopStart = G.a; s.loopEnd = G.e; k.value = B.tempo; if (u) { k.setValueAtTime(B.tempo, t); k.linearRampToValueAtTime(u.bis, t + u.in_); } g.gain.value = 0; g.gain.setTargetAtTime(B.v * G.v, t, u ? 1.1 : 0.3); s.connect(g); g.connect(this.ein); s.start(0, G.a + R() * (G.e - G.a) * 0.95); B.s = s; B.g = g; B.k = G.v; }
  takt() {
    const t = this.c.currentTime, E = this.q.E; this.v = this.q.v; this.ort(); if (this.geht) return; for (const B of this.betten) if (!B.s) this._bett(B);
    if (!(this.nr = ((this.nr ?? -1) + 1) % 8)) for (const n of [...E.L, ...this.betten.map((B) => B.n)]) this.o.klang(n);      // wer klingt, hält seine Aufnahmen frisch: Sonst vergisst die Werkbank sie, wenn der Platz knapp wird, und der nächste Schluck bleibt stumm
    if (E.wiegt && t > this.wiegeT) { this.wiegeT = t + zw(2.6, 4.6); for (const B of this.betten) { B.g?.gain.setTargetAtTime(B.v * B.k * zw(0.35, 1), t, 1.3); if (E.schwankt) B.s?.playbackRate.setTargetAtTime(B.tempo * 2 ** ((zw(-1, 1) * E.schwankt) / 12), t, 1.6); } }
    if (this.naechst < t - 0.05) this.naechst = t + zw(0, 0.15); for (let i = 0; E.tu && this.naechst < t + VORAUS && i < 8; i++) { this.um = this.naechst; this.naechst += Math.max(0.05, E.tu(this)); }
  }
  halt() { if (this.geht) return; this.geht = this.c.currentTime; this.ort(); }
  ab() { for (const [s, g] of this.lebt) { s.onended = null; try { s.stop(); } catch { /* lief nie */ } s.disconnect(); g.disconnect(); } this.lebt.clear(); for (const B of this.betten) if (B.s) { B.s.stop(); B.s.disconnect(); B.g.disconnect(); } for (const x of [this.ein, this.luft, this.p, this.nass]) x?.disconnect(); }
}

export class Ortsklang {
  /** @param {object} scape Soundscape der App @param {import('./werkbank.js').Werkbank} werkbank */
  constructor(scape, werkbank) { this.s = scape; this.bank = werkbank; this.Q = []; this.R = new Map(); this.uhr = null; this.tot = false; }
  get c() { return this.s.ctx; }

  /** In jedem Bild rufen, solange die Quelle da ist. @returns {boolean} klingt sie gerade? */
  dauer(name, x, y, z, v = 1) {
    const E = ORTSKLANG[name]; v = klemm(Number(v), 0, 1); if (!E || this.tot || !Number.isFinite(x + y + z) || !(v > 0) || this.c?.state !== 'running') return false; let q = null, b = NAEHE * NAEHE; for (const p of this.Q) { if (p.name !== name) continue; const d = (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2; if (d < b) { b = d; q = p; } }
    if (!q) { q = { name, E, x, y, z, v, d: 1e9, L: null }; this.Q.push(q); } q.x = x; q.y = y; q.z = z; q.v = v; q.t = this.c.currentTime; if (!this.uhr) { this.uhr = setInterval(() => this._takt(), TAKT * 1000); this._takt(); } return !!q.L && !q.L.geht;
  }
  /** Ein ausgepackter Klang oder null; dann wird er geholt */
  klang(n) { const b = bank(n), G = this.bank.klangDa(b, n); if (!G) this.bank.klang(b, n).catch(() => {}); return G; }
  /** Unter Wasser dringt von oben nur wenig herein, und von unten hört man oben nichts */
  daempf(E) { const u = !!E.unten; return u === !!this.s.unterWasser ? 1 : u ? 0 : 0.4; }

  /** Wohin es klingt. Unter der Erde in die Räume der Tiefe, unter Wasser am Wasserfilter vorbei */
  _ziel(E) {
    const s = this.s, U = s.unten?.an ? s.unten : null; if (U) return { wo: 'tiefe', trocken: U.innen, nass: U.hall?.ein || null }; if (E.unten) return { wo: 'meer', trocken: s.leiser || s.master, nass: null }; return { wo: 'oben', trocken: s.master, nass: E.raum ? this._raum(E.raum) : s.reverb?.input || null };
  }
  /** Der eigene Hall einer Höhle, eines Brunnens: entsteht, wenn er gebraucht wird, und geht mit der letzten Quelle */
  _raum(name) { let r = this.R.get(name); if (!r) { const f = this.c.createConvolver(), g = this.c.createGain(); f.normalize = false; g.gain.value = 0.9; f.connect(g); g.connect(this.s.master); r = { f, g }; this.R.set(name, r); this.bank.raum(name).then((b) => { if (b && this.R.get(name) === r) f.buffer = b; }).catch(() => {}); } r.t = this.c.currentTime; return r.f; }

  _takt() {
    const c = this.c; if (c.state !== 'running') return; const t = c.currentTime, K = this.s.kopf, tiefe = !!this.s.unten?.an;
    // Stand das Spiel kurz still, etwa beim Laden, konnte niemand rufen: Diese Zeit zählt nicht, sonst setzte bei jedem Ruckler die halbe Küste aus
    const luecke = t - (this.war ?? t) - 1.5 * TAKT; this.war = t; if (luecke > 0) for (const q of this.Q) q.t += luecke; for (const q of this.Q) q.d = K ? Math.hypot(q.x - K[0], q.y - K[1], q.z - K[2]) : 0;
    // Wer klingt, bleibt, bis jemand deutlich näher ist: Sonst wechselten zwei gleich ferne Quellen bei jedem Schritt
    const nah = this.Q.filter((q) => t - q.t < STUMM && q.d < q.E.weit && this.daempf(q.E) > 0).sort((a, b) => a.d * (a.L ? 0.85 : 1) - b.d * (b.L ? 0.85 : 1)).slice(0, ZUGLEICH), rein = new Set(nah); let offen = 0; for (const q of this.Q) if (q.L) { const L = q.L; if (!rein.has(q) || (L.Z.wo === 'tiefe') !== tiefe) L.halt(); else L.geht = 0; if (L.geht && t - L.geht > AUS) { L.ab(); q.L = null; } else offen++; }
    for (const q of nah) if (!q.L && offen < ZUGLEICH) { q.L = new Laut(this, q, this._ziel(q.E)); offen++; } for (const q of this.Q) { q.L?.takt(); if (q.L && q.E.raum) { const r = this.R.get(q.E.raum); if (r) r.t = t; } } this.Q = this.Q.filter((q) => q.L || t - q.t < STUMM);
    for (const [n, r] of this.R) if (t - r.t > 6) { r.f.disconnect(); r.g.disconnect(); try { r.f.buffer = null; } catch { /* gleich */ } this.R.delete(n); } if (!this.Q.length && !this.R.size) { clearInterval(this.uhr); this.uhr = null; this.war = undefined; }
  }
  ende() { this.tot = true; clearInterval(this.uhr); this.uhr = null; for (const q of this.Q) q.L?.ab(); this.Q = []; for (const r of this.R.values()) { r.f.disconnect(); r.g.disconnect(); } this.R.clear(); }
}
