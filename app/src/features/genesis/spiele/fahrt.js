// Das Rennen als reine Rechnung: Fahrzeuge, Drift, Windschatten, Sprünge, Rempler, Extras, Runden, Reihenfolge.
//
// Dieselbe Rechnung läuft im Spiel und beim Entwerfen: Der Streckenbauer (strecke.js) schickt hier jeden Entwurf durch ein ganzes
// Rennen und sieht nach, ob es spannend war. Deshalb gibt es weder Grafik noch Ton, nur Meldungen (ereignisse), aus denen die
// Darstellung (rennen.js) macht, was man sieht und hört. Kein Zufall ohne Startzahl: gleiche Eingaben, gleiches Rennen.
//
// Gesteuert wird jedes Fahrzeug gleich, ob von Mensch oder Bewohner: lenk (−1 links … 1 rechts), halten (driften), gas (0…1),
// extra (jetzt einsetzen).

import { RAND, klemm, misch, winkel, wuerfel } from './bahn.js';

/**
 * Bauarten. v: Höchsttempo (m/s), a: Antritt, lenk: Drehfreude, griff: wie fest es in der Spur klebt, ladung: wie schnell der
 * Drift lädt, masse, gras: Rest-Tempo auf weichem Rand, sprung: wie lange es in der Luft trägt
 */
export const ARTEN = {
  schnecke: { v: 22.6, a: 11, lenk: 1.36, griff: 8.5, ladung: 0.9, masse: 1.6, gras: 0.66, sprung: 0.85 },
  same: { v: 21.4, a: 17, lenk: 1.62, griff: 9.5, ladung: 1, masse: 0.7, gras: 0.64, sprung: 1.6 },
  muschel: { v: 22, a: 13, lenk: 1.5, griff: 5.6, ladung: 1.45, masse: 1, gras: 0.56, sprung: 1 },
  pilz: { v: 21.7, a: 14.5, lenk: 1.5, griff: 9, ladung: 1.05, masse: 1, gras: 0.92, sprung: 1.1 },
  qualle: { v: 21.8, a: 15, lenk: 1.44, griff: 7.4, ladung: 1.15, masse: 0.85, gras: 0.78, sprung: 1.3 },
};
export const ARTNAMEN = Object.keys(ARTEN);
export const EXTRAS = ['tinte', 'echo', 'blase', 'luft', 'wurzel'];
/** So lange muss ein Drift dauern (Sekunden Ladung), und so lange schiebt er danach */
export const LADUNG = [0.62, 1.35, 2.3], SCHUB = [0.65, 1.15, 1.8];
const HALB = 0.95, SCHWER = 25;                                                             // halber Platzbedarf eines Fahrzeugs (m), Schwerkraft (m/s²)

export class Wagen {
  constructor(nr, art) { this.nr = nr; this.art = art; this.A = ARTEN[art]; this.x = this.z = this.y = 0; this.psi = 0; this.vx = this.vz = this.vy = 0; this.o = { i: -1, f: 0, s: 0, q: 0, tx: 0, tz: 0 }; this.neu(); }
  neu() {
    Object.assign(this, { lenk: 0, halten: false, gas: 1, extra: false, lx: 0, drift: 0, laden: 0, schub: 0, schubK: 0, luft: 0, amBoden: true, sog: 0, imSog: 0, blind: 0, zeit: 1, stern: 0, wind: 0, hat: null, warteK: 0, weg: 0, runde: 0, rundeT: 0, runden: [], beste: 0, fertig: 0, platz: 1, plaetze: 1, kraft: 1, bruecke: null, v: 0, vq: 0, dreh: 0, neig: 0, nick: 0, falsch: 0, gestossen: 0, wand: 0, strom: 0, aktiv: true, vorS: 0 });
  }
}

export class Rennen {
  /**
   * @param {object} o { bahn, wagen: [{ art, fahrer }…] (fahrer: { denke(r, w, dt) } oder null: von außen gesteuert), runden, seed, extras: true }
   */
  constructor({ bahn, wagen, runden = 3, seed = 1, extras = true }) {
    this.bahn = bahn; this.runden = runden; this.rnd = wuerfel(seed); this.extrasAn = extras; this.t = 0; this.los = false; this.ereignisse = []; this.dinge = []; this.nr = 1; this.fertige = []; this.wechsel = 0; this.vorn = -1;
    this.W = wagen.map((q, i) => { const w = new Wagen(i, q.art); w.fahrer = q.fahrer || null; w.gegner = q; return w; }); this.knospen = bahn.knospen.map(([s, q]) => ({ ...bahn.punkt(s, q), s, q, zu: 0 }));
    this.mensch = this.W.find((w) => !w.fahrer) || null; this.aufstellen(); this.reihe = this.W.map((w) => w); this._ordne(); this.spur = this.W.map(() => ({ P: new Float32Array(4 * 90), n: 0, i: 0, t: 0 }));
  }
  /** Zwei Spalten hinter der Startlinie, versetzt; der letzte Platz ist hinten */
  aufstellen(ordnung = null) { this.W.forEach((w, i) => { const k = ordnung ? ordnung[i] : i, s = -5.5 - k * 3.6, q = (k % 2 ? 1 : -1) * 2; w.neu(); const p = this.bahn.punkt(s, q); w.x = p.x; w.z = p.z; w.y = p.y; w.psi = p.psi; w.vx = w.vz = w.vy = 0; w.o.i = -1; this.bahn.ort(w.x, w.z, w.o); w.weg = s; w.vorS = w.o.s; w.runde = 0; }); }
  start() { this.los = true; this.t = 0; for (const w of this.W) w.rundeT = 0; }
  melde(art, a = null, b = null, wert = 0) { this.ereignisse.push({ art, a, b, wert, t: this.t }); }

  /** Ein Zeitschritt; dt ist fest (1/60 im Spiel, 1/30 beim Entwerfen) */
  schritt(dt) {
    this.t += this.los ? dt : 0; for (const w of this.W) if (w.fahrer && this.los) w.fahrer.denke(this, w, dt); for (const w of this.W) this._fahre(w, dt); this._stoesse(dt); this._sog(dt); this._dinge(dt); this._knospen(dt); this._stroeme(dt); for (const w of this.W) this._runde(w, dt); this._ordne();
  }

  // ───────────────────────────────────────────────────────────────── Fahren ──

  /**
   * Sanfte Fahrhilfe für den Menschen (w.hilfe 0…1). Sie fährt nicht selbst: Lässt man los, richtet sich die Nase nach der Bahn; läuft man
   * auf den Rand zu, zieht sie ein wenig zurück; ist die Kurve zu eng für das Tempo, geht sie vom Gas – außer man driftet
   */
  _helfe(w) {
    const B = this.bahn, o = w.o, v = Math.max(4, w.v), k = w.hilfe, still = 1 - klemm(Math.abs(w.lenk) * 2.2, 0, 1), s1 = o.s + 3 + v * 0.32, p = B.punkt(s1, klemm(o.q, -2.5, 2.5) * 0.7, (this._hp ||= {})), zu = winkel(Math.atan2(p.x - w.x, -(p.z - w.z)) - w.psi), b = B.w(B.b, o.s), aussen = klemm((Math.abs(o.q) - b * 0.72) / (b * 0.4), 0, 1) * (Math.sign(o.q) * (w.vx * -o.tz + w.vz * o.tx) > 0.4 ? 1 : 0.25); let L = w.lenk; L += klemm(zu * 2.1, -0.72, 0.72) * still * k; L -= Math.sign(o.q) * aussen * 0.34 * k; w.lenkH = klemm(L, -1, 1); w.gasH = 1;
    if (!w.drift) { const i2 = B.i(o.s + 2 + v * 0.42), eng = Math.max(Math.abs(B.kr[i2]), Math.abs(B.kr[B.i(o.s + 2 + v * 0.24)])), geht = (w.A.lenk * (1 + 0.22 * k) * (1.12 - 0.3 * Math.min(1, v / 26)) * (v / (v + 5))) / Math.max(eng, 0.004); if (v > geht * 1.02) w.gasH = klemm(1 - (v / geht - 1.02) * 4 * k, 0.35, 1); }
  }
  _fahre(w, dt0) {
    const B = this.bahn, A = w.A, o = w.o; if (w.bruecke) { this._bruecke(w, dt0); return; } if (w.hilfe > 0 && !w.fahrer && this.los) this._helfe(w); else { w.lenkH = w.lenk; w.gasH = 1; } const dt = dt0 * w.zeit, fx = Math.sin(w.psi), fz = -Math.cos(w.psi), rx = -fz, rz = fx; let vf = w.vx * fx + w.vz * fz, vs = w.vx * rx + w.vz * rz; const b = B.w(B.b, o.s), rand = Math.abs(o.q) > b;
    // Tempo: Was das Fahrzeug gerade erreichen könnte
    w.schub = Math.max(0, w.schub - dt); w.luft = Math.max(0, w.luft - dt); w.blind = Math.max(0, w.blind - dt0); w.wind = Math.max(0, w.wind - dt); w.gestossen = Math.max(0, w.gestossen - dt0); w.wand = Math.max(0, w.wand - dt0); w.warteK = Math.max(0, w.warteK - dt0); w.stern = Math.max(0, w.stern - dt0); if (w.schub <= 0) w.schubK = 0;
    let vz = A.v * w.kraft; if (w.schub > 0) vz *= 1 + 0.34 * w.schubK; if (w.wind > 0) vz *= 1.2; if (w.imSog > 0) vz *= 1.09; if (rand && w.amBoden && w.schub <= 0) vz *= A.gras; if (w.blind > 0) vz *= 0.9; if (w.gestossen > 0) vz *= 0.72; vz *= this.los ? w.gas * w.gasH : 0;
    if (w.amBoden) { const a = A.a * (w.schub > 0 ? 2.4 : w.wind > 0 ? 1.6 : 1); if (vf < vz) vf += Math.min(vz - vf, a * dt * (1.12 - vf / Math.max(vz, 1))); else vf += (vz - vf) * (1 - Math.exp(-dt * (rand ? 1.7 : this.los ? 0.9 : 3))); } vf -= w.amBoden ? klemm(B.steigung(o), -0.3, 0.3) * 6 * dt : 0;
    // Lenken: folgt dem Finger weich; im Drift bleibt die Richtung, der Finger macht den Bogen enger oder weiter
    w.lx += (klemm(w.lenkH, -1, 1) - w.lx) * (1 - Math.exp(-dt * 11)); const tempo = Math.max(0, vf), greift = tempo / (tempo + 5);
    if (!w.drift && w.halten && w.amBoden && tempo > 9 && Math.abs(w.lx) > 0.3) { w.drift = Math.sign(w.lx); w.laden = 0; w.vy = 1.6; w.amBoden = false; this.melde('drift', w); }
    if (w.drift && (!w.halten || tempo < 6 || w.gestossen > 0.3)) { const st = w.laden > LADUNG[2] ? 3 : w.laden > LADUNG[1] ? 2 : w.laden > LADUNG[0] ? 1 : 0; if (st && w.halten === false) this.schiebe(w, SCHUB[st - 1], 0.75 + 0.12 * st, 'turbo', st); w.drift = 0; w.laden = 0; }
    let om; if (w.drift) { const d = w.lx * w.drift; om = w.drift * A.lenk * (0.92 + 0.62 * d) * greift; if (w.amBoden) { const st = w.laden; w.laden += dt * A.ladung * (0.72 + 0.4 * Math.max(0, d)); for (let k = 0; k < 3; k++) if (st <= LADUNG[k] && w.laden > LADUNG[k]) this.melde('ladung', w, null, k + 1); } } else om = w.lx * A.lenk * (1.12 - 0.3 * Math.min(1, tempo / 26)) * greift * (w.hilfe > 0 && !w.fahrer ? 1 + 0.22 * w.hilfe : 1);
    if (!w.amBoden) om *= 0.55; w.dreh += (om - w.dreh) * (1 - Math.exp(-dt * 12)); w.psi = winkel(w.psi + w.dreh * dt);
    // Seitlich rutschen: Der Griff richtet die Bewegung nach der Nase aus
    if (w.amBoden) { const g = w.drift ? A.griff * 0.3 : A.griff * (rand ? 0.6 : 1); vs *= Math.exp(-g * dt); vs -= w.dreh * vf * dt * (w.drift ? 0.42 : 0.1); if (w.drift) vf -= Math.abs(vs) * 0.05 * dt * vf * 0.1; } const gx = Math.sin(w.psi), gz = -Math.cos(w.psi); w.vx = gx * vf - gz * vs; w.vz = gz * vf + gx * vs; w.v = vf; w.vq = vs;
    w.x += w.vx * dt; w.z += w.vz * dt; B.ort(w.x, w.z, o);
    // Böschung: hält weich auf und schickt einen an ihr entlang weiter
    const g = b + RAND - HALB * 0.6; if (Math.abs(o.q) > g) { const s = Math.sign(o.q), nx = -o.tz * s, nz = o.tx * s, weg = Math.abs(o.q) - g; w.x -= nx * weg; w.z -= nz * weg; const vn = w.vx * nx + w.vz * nz; if (vn > 0) { w.vx -= nx * vn * 1.35; w.vz -= nz * vn * 1.35; const br = w.wand <= 0 ? 1 - Math.min(0.26, vn * 0.026) : 1 - Math.min(0.012, vn * 0.004); w.vx *= br; w.vz *= br; if (vn > 5 && w.wand <= 0) this.melde('wand', w, null, vn); if (vn > 1.5) w.wand = 0.5; if (w.drift && vn > 7) { w.drift = 0; w.laden = 0; } const zu = winkel(Math.atan2(o.tx, -o.tz) - w.psi); if (Math.abs(zu) < 1.9) w.psi = winkel(w.psi + zu * Math.min(1, dt * 7)); } o.q = g * s; B.ort(w.x, w.z, o); }
    // Höhe: Die Bahn trägt; fällt sie schneller weg, als man fallen kann, fliegt man
    const y = B.hoehe(o), st = B.steigung(o), entlang = w.vx * o.tx + w.vz * o.tz; if (w.amBoden) { const vy = st * entlang; if (w.y + w.vy * dt > y + 0.05 && w.vy - vy > 1.7) { w.amBoden = false; w.sprungT = 0; if (w.vy > 3) this.melde('sprung', w, null, w.vy); w.y += w.vy * dt; } else { w.y = y; w.vy = vy; } }
    else { w.sprungT = (w.sprungT || 0) + dt; w.vy -= (SCHWER / A.sprung) * dt; w.y += w.vy * dt; if (w.y <= y) { const wucht = st * entlang - w.vy; w.y = y; w.vy = st * entlang; w.amBoden = true; if (w.sprungT > 0.45) { this.melde('landung', w, null, wucht); this.schiebe(w, 0.4, 0.5, 'landung', 0); } } }
    w.neig += (klemm(w.dreh * 0.13 + w.drift * 0.1, -0.34, 0.34) - w.neig) * (1 - Math.exp(-dt * 8)); w.nick += ((w.amBoden ? st : klemm(w.vy * 0.03, -0.35, 0.35)) - w.nick) * (1 - Math.exp(-dt * 10)); if (this.extrasAn && w.extra && w.hat && this.los) this.setzeEin(w); w.extra = false;
  }
  /** Schub: Länge, Stärke 0…1 */
  schiebe(w, l, k, warum, stufe = 0) { w.schub = Math.max(w.schub, l); w.schubK = Math.max(w.schubK, k); if (warum !== 'landung') this.melde('schub', w, null, { warum, stufe }); }

  /** Rempler: Wer schwerer ist, steht fester. Gemeldet wird, wer in wen hineingefahren ist */
  _stoesse(dt) {
    const W = this.W, R = HALB * 2; for (let i = 0; i < W.length; i++) for (let j = i + 1; j < W.length; j++) {
      const a = W[i], b = W[j]; if (a.bruecke || b.bruecke) continue; const dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz; if (d2 > R * R || Math.abs(a.y - b.y) > 1.6) continue; const d = Math.sqrt(d2) || 0.01, nx = dx / d, nz = dz / d, ma = a.A.masse * (a.wind > 0 ? 1.8 : 1), mb = b.A.masse * (b.wind > 0 ? 1.8 : 1), m = ma + mb, weg = R - d; a.x -= nx * weg * (mb / m); a.z -= nz * weg * (mb / m); b.x += nx * weg * (ma / m); b.z += nz * weg * (ma / m);
      const va = a.vx * nx + a.vz * nz, vb = b.vx * nx + b.vz * nz, rel = va - vb; if (rel <= 0) continue; const J = (1.45 * rel) / (1 / ma + 1 / mb); a.vx -= (nx * J) / ma; a.vz -= (nz * J) / ma; b.vx += (nx * J) / mb; b.vz += (nz * J) / mb; if (rel > 2.6) { const wer = Math.abs(va) >= Math.abs(vb) ? a : b, wen = wer === a ? b : a; if (!(wen.stern > 0)) { this.melde('stoss', wer, wen, rel); wen.fahrer?.aerger?.(wer.nr, 0.22 + rel * 0.03); wen.stern = 0.8; if (rel > 7) wen.gestossen = Math.max(wen.gestossen, 0.25); } }
    } void dt;
  }
  /** Windschatten: Wer dicht hinter einem anderen bleibt, wird gezogen – und bekommt beim Ausscheren einen Schubs */
  _sog(dt) {
    const W = this.W; for (const w of W) { w.imSog = Math.max(0, w.imSog - dt); if (!this.los || w.bruecke || w.v < 12) { w.sog = 0; continue; } let da = null; const fx = Math.sin(w.psi), fz = -Math.cos(w.psi); for (const u of W) { if (u === w || u.bruecke) continue; const dx = u.x - w.x, dz = u.z - w.z, l = dx * fx + dz * fz, q = -dx * fz + dz * fx, weit = u.wind > 0 ? 20 : 12.5; if (l > 2.2 && l < weit && Math.abs(q) < 1.7 && u.v > 9) { da = u; break; } }
      if (da) { const v = w.sog; w.sog = Math.min(1.6, w.sog + dt); if (v < 0.75 && w.sog >= 0.75) this.melde('sog', w, da); if (w.sog >= 0.75) w.imSog = 0.9; } else { if (w.sog > 1.2) this.schiebe(w, 0.55, 0.55, 'sog'); w.sog = Math.max(0, w.sog - dt * 3); } }
  }

  // ───────────────────────────────────────────────────────────────── Extras ──

  /** Knospen liegen auf der Bahn; wer eine streift, bekommt ein Extra. Wer hinten liegt, bekommt eher etwas, das ihn nach vorn bringt */
  _knospen(dt) { if (!this.extrasAn) return; for (const k of this.knospen) { if (k.zu > 0) { k.zu -= dt; continue; } for (const w of this.W) if ((w.x - k.x) ** 2 + (w.z - k.z) ** 2 < 1.75 * 1.75 && Math.abs(w.y - k.y) < 2) { k.zu = 5; this.melde('knospe', w, null, k); if (!w.hat) { w.hat = this._was(w); w.warteK = 0.7; } break; } } }
  /** Strömungen: helle Streifen auf der Bahn, die anschieben */
  _stroeme(dt) { for (const w of this.W) { w.strom = Math.max(0, w.strom - dt); if (w.strom > 0 || !w.amBoden || w.bruecke || !this.los) continue; for (const [s, q, l] of this.bahn.stroeme) if (w.o.s > s && w.o.s < s + l && Math.abs(w.o.q - q) < 1.75) { w.strom = 1; this.schiebe(w, 0.95, 0.85, 'strom', 1); } } }
  _was(w) { const p = (w.platz - 1) / Math.max(1, this.W.length - 1), G = { tinte: 1.5 - 1.1 * p, echo: 1.2 - 0.7 * p, blase: 0.4 + 0.8 * p, luft: 0.5 + 0.9 * p, wurzel: 0.05 + 1.15 * p * p }; let s = 0; for (const k of EXTRAS) s += G[k]; let r = this.rnd() * s; for (const k of EXTRAS) if ((r -= G[k]) <= 0) return k; return 'luft'; }
  setzeEin(w) {
    if (!w.hat || w.warteK > 0 || w.bruecke) return false; const k = w.hat, fx = Math.sin(w.psi), fz = -Math.cos(w.psi), D = this.dinge; w.hat = null; this.melde('extra', w, null, k);
    if (k === 'tinte') { const o = { i: w.o.i }; const x = w.x - fx * 3, z = w.z - fz * 3; this.bahn.ort(x, z, o); D.push({ nr: this.nr++, art: k, von: w, x, z, y: this.bahn.hoehe(o), s: o.s, q: o.q, r: 3.1, t: 0, bis: 9 }); }
    if (k === 'echo') { const S = this.spur[w.nr]; if (S.n > 12) D.push({ nr: this.nr++, art: k, von: w, x: w.x, z: w.z, y: w.y, psi: w.psi, s: w.o.s, q: w.o.q, r: 1, t: 0, bis: 7.5, versatz: 1.15 }); }
    if (k === 'blase') { let ziel = null, bl = 95; for (const u of this.W) { const l = u.weg - w.weg; if (u !== w && l > 4 && l < bl) { bl = l; ziel = u; } } const s = ziel ? ziel.o.s + klemm(ziel.v, 0, 30) * 1.15 : w.o.s + 42, q = ziel ? klemm(ziel.o.q, -3, 3) : 0, p = this.bahn.punkt(s, q); D.push({ nr: this.nr++, art: k, von: w, ziel, x: p.x, z: p.z, y: p.y, x0: w.x, y0: w.y + 1, z0: w.z, s, q, r: 5.2, t: 0, auf: 0.75, bis: 6 }); }
    if (k === 'luft') { w.wind = 3.4; this.melde('schub', w, null, { warum: 'luft', stufe: 2 }); }
    if (k === 'wurzel') this._baueBruecke(w, D); return true;
  }
  /** Wurzelbrücke: ein Bogen durch die Luft zu einer Stelle weiter vorn. Sie bleibt ein paar Sekunden stehen, dann dürfen auch andere hinüber */
  _baueBruecke(w, D) {
    const B = this.bahn; let bs = 0, bg = -1e9; for (let l = 34; l <= 82; l += 6) { const p = B.punkt(w.o.s + l, 0), geh = Math.hypot(p.x - w.x, p.z - w.z), dreh = Math.abs(winkel(B.w(B.psi, w.o.s + l) - Math.atan2(p.x - w.x, -(p.z - w.z)))), g = (l - geh) * 1.6 + l * 0.14 - dreh * 6 - Math.abs(B.w(B.kr, w.o.s + l)) * 120; if (g > bg) { bg = g; bs = l; } }
    const e = B.punkt(w.o.s + bs, 0), a = { x: w.x, y: w.y, z: w.z, psi: w.psi }, L = Math.hypot(e.x - a.x, e.y - a.y, e.z - a.z), h = 2.4 + L * 0.075, m = L * 0.42, P = []; for (let i = 0; i <= 20; i++) { const u = i / 20, u2 = u * u, u3 = u2 * u, h1 = u3 - 2 * u2 + u, h2 = 3 * u2 - 2 * u3, h3 = u3 - u2; P.push(a.x * (1 - h2) + e.x * h2 + (Math.sin(a.psi) * h1 + Math.sin(e.psi) * h3) * m, a.y * (1 - h2) + e.y * h2 + h * Math.sin(Math.PI * u) ** 0.8, a.z * (1 - h2) + e.z * h2 - (Math.cos(a.psi) * h1 + Math.cos(e.psi) * h3) * m); }
    const d = { nr: this.nr++, art: 'wurzel', von: w, x: a.x, y: a.y, z: a.z, s: w.o.s, q: w.o.q, r: 1.8, t: 0, bis: 5.5, P, L, weit: bs, psiE: e.psi }; D.push(d); this._betrete(w, d);
  }
  _betrete(w, d) { w.bruecke = { d, u: 0, weg0: w.weg, v: Math.max(24, w.v) }; w.drift = 0; w.laden = 0; this.melde('bruecke', w, d.von); }
  _bruecke(w, dt) {
    const q = w.bruecke, d = q.d, P = d.P; q.u = Math.min(1, q.u + (dt * q.v * 1.16) / d.L); const u = q.u * 20, i = Math.min(19, Math.floor(u)), f = u - i, a = i * 3, x = misch(P[a], P[a + 3], f), y = misch(P[a + 1], P[a + 4], f), z = misch(P[a + 2], P[a + 5], f), dx = P[a + 3] - P[a], dz = P[a + 5] - P[a + 2], l = Math.hypot(dx, dz) || 1; w.psi = winkel(w.psi + winkel(Math.atan2(dx, -dz) - w.psi) * Math.min(1, dt * 10)); w.vx = (dx / l) * q.v; w.vz = (dz / l) * q.v; w.vy = 0; w.v = q.v; w.vq = 0; w.x = x; w.y = y; w.z = z; w.neig *= 0.9; w.nick += ((P[a + 4] - P[a + 1]) / l - w.nick) * Math.min(1, dt * 8);
    w.weg = q.weg0 + d.weit * q.u; if (q.u >= 1) { w.bruecke = null; w.o.i = -1; this.bahn.ort(w.x, w.z, w.o); w.y = this.bahn.hoehe(w.o); w.amBoden = true; w.vorS = w.o.s; this.schiebe(w, 0.6, 0.6, 'landung'); }
  }
  _dinge(dt) {
    for (const w of this.W) w.zeitZ = 1; const D = this.dinge; for (const d of D) {
      d.t += dt; if (d.art === 'echo') { // fährt die eigene Spur noch einmal
        const S = this.spur[d.von.nr], n = S.n, zurueck = d.versatz / 0.08, k = S.i - zurueck; if (n > 14) { const a = Math.floor(k), f = k - a, i = (((a % 90) + 90) % 90) * 4, j = ((((a + 1) % 90) + 90) % 90) * 4, P = S.P; d.x = misch(P[i], P[j], f); d.y = misch(P[i + 1], P[j + 1], f); d.z = misch(P[i + 2], P[j + 2], f); d.psi = P[i + 3] + winkel(P[j + 3] - P[i + 3]) * f; } }
      for (const w of this.W) { const l2 = (w.x - d.x) ** 2 + (w.z - d.z) ** 2; if (l2 > (d.r + 1) ** 2 || Math.abs(w.y - d.y) > 3.5) continue; if (d.art === 'tinte' && w !== d.von && d.t > 0.25 && l2 < d.r * d.r && !(d.traf?.has(w.nr))) { (d.traf ||= new Set()).add(w.nr); w.blind = 2.4; w.fahrer?.aerger?.(d.von.nr, 0.35); this.melde('blind', d.von, w); }
        if (d.art === 'blase' && d.t > d.auf && l2 < d.r * d.r) { w.zeitZ = 0.42; if (!d.traf?.has(w.nr)) { (d.traf ||= new Set()).add(w.nr); if (w !== d.von) { w.fahrer?.aerger?.(d.von.nr, 0.4); this.melde('zeit', d.von, w); } } }
        if (d.art === 'echo' && w !== d.von && d.t > 0.5 && l2 < 3.4 && w.stern <= 0) { const l = Math.sqrt(l2) || 0.1; w.vx += ((w.x - d.x) / l) * 5; w.vz += ((w.z - d.z) / l) * 5; w.vx *= 0.62; w.vz *= 0.62; w.stern = 1.1; w.gestossen = 0.35; w.fahrer?.aerger?.(d.von.nr, 0.3); this.melde('echo', d.von, w); }
        if (d.art === 'wurzel' && w !== d.von && !w.bruecke && d.t > 0.3 && l2 < d.r * d.r && w.amBoden) { d.von2 = w; this._betrete(w, d); } }
    } for (let i = D.length - 1; i >= 0; i--) if (D[i].t > D[i].bis) D.splice(i, 1); for (const w of this.W) w.zeit += (w.zeitZ - w.zeit) * Math.min(1, dt * (w.zeitZ < w.zeit ? 14 : 5));
    for (const w of this.W) { const S = this.spur[w.nr]; if ((S.t += dt) >= 0.08) { S.t -= 0.08; S.i = (S.i + 1) % 90; S.n = Math.min(90, S.n + 1); S.P.set([w.x, w.y, w.z, w.psi], S.i * 4); } }
  }

  // ─────────────────────────────────────────────────────────── Runden und Reihenfolge ──

  _runde(w, dt) {
    const L = this.bahn.lang; if (!w.bruecke) { let d = w.o.s - w.vorS; if (d > L / 2) d -= L; else if (d < -L / 2) d += L; if (Math.abs(d) < 20) w.weg += d; w.vorS = w.o.s; w.falsch = d < -0.02 && w.v > 3 && !w.fertig ? w.falsch + dt : 0; } if (!this.los || w.fertig) return; w.rundeT += dt; const r = Math.floor(w.weg / L); if (r > w.runde) { w.runde = r; const t = w.rundeT; w.runden.push(t); w.beste = w.beste ? Math.min(w.beste, t) : t; w.rundeT = 0; this.melde('runde', w, null, t); if (r >= this.runden) { w.fertig = this.t; this.fertige.push(w); w.platz = this.fertige.length; this.melde('ziel', w, null, w.platz); } }
  }
  _ordne() {
    const R = this.reihe; for (let i = 1; i < R.length; i++) { const w = R[i]; let j = i - 1; const vor = (a, b) => (a.fertig && b.fertig ? a.fertig < b.fertig : a.fertig ? true : b.fertig ? false : a.weg > b.weg); while (j >= 0 && vor(w, R[j])) { R[j + 1] = R[j]; j--; } R[j + 1] = w; }
    for (let i = 0; i < R.length; i++) { const w = R[i]; if (w.platz !== i + 1) { if (this.los && w.platz > i + 1 && !w.fertig) this.melde('vorbei', w, R[i + 1] || null, i + 1); w.platz = i + 1; } } if (R[0].nr !== this.vorn) { if (this.los && this.t > 3) this.wechsel++; this.vorn = R[0].nr; }
  }
  get vorbei() { return this.fertige.length === this.W.length; }
}
