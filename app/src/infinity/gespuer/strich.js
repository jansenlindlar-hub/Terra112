// Vom Finger zur Hand: Hier entsteht die Zähigkeit. Reine Zahlen (Millimeter, Sekunden), ohne Bild und Ton; Spiel, Film und Prüfung rechnen damit dasselbe.
//
//   finger   die Stelle, auf die du zeigst. Sie gilt immer sofort, für Steuerung, Knöpfe und Stopp
//   hand     die sichtbare Hand. An einer Kante bleibt sie hängen, bis der Finger ein kleines Stück weiter ist, dann springt sie los. Auf zähem Grund läuft sie ein wenig nach
//   Loslassen beendet beides in derselben Rechnung: Es läuft nichts nach. Bei haptik = 0 sind Finger und Hand dieselbe Stelle
import { STOFFE } from './stoffe.js';
const klemm = (x, a, b) => (x < a ? a : x > b ? b : x);
/** So weit darf die Hand hinter dem Finger bleiben [mm]. Fest, damit sich nichts von selbst steigert */
export const GRENZE = 9;
export class Strich {
  constructor(F) { this.F = F; this.an = false; this.finger = { x: 0, z: 0 }; this.hand = { x: 0, z: 0, y: 0 }; this.v = 0; this.klebt = null; this.weg = 0; this.zeit = 0; }
  beginne(x, z, t) { const F = this.F; x = klemm(x, -F.breite / 2, F.breite / 2); z = klemm(z, -F.tiefe / 2, F.tiefe / 2); this.an = true; this.finger = { x, z }; this.hand = { x, z, y: F.hoehe(x, z) }; this.v = 0; this.klebt = null; this.weg = 0; this.t = this.t0 = t; this.vx = this.vz = 0; return this; }
  /**
   * Der Finger ist jetzt bei x, z. haptik 0 … 1
   * @returns {{ von, nach, dauer, v, ereignisse, stoff, klebt }} das Stück, das die Hand dabei zurücklegt
   */
  zu(x, z, t, haptik = 0) {
    const F = this.F, H = this.hand; if (!this.an) return null; x = klemm(x, -F.breite / 2, F.breite / 2); z = klemm(z, -F.tiefe / 2, F.tiefe / 2); const dauer = klemm(t - this.t, 0.001, 0.1), dx = x - this.finger.x, dz = z - this.finger.z, v = Math.hypot(dx, dz) / dauer; this.weg += Math.hypot(dx, dz); this.finger = { x, z }; this.t = t; const a = 1 - Math.exp(-dauer / 0.03); this.v += (v - this.v) * a; this.vx += (dx / dauer - this.vx) * a; this.vz += (dz / dauer - this.vz) * a;
    // Nachlauf auf zähem Grund: der Geschwindigkeit entgegen, höchstens ein paar Millimeter
    const h = klemm(haptik, 0, 1), s = F.stoff(x, z), zaeh = (STOFFE[s] || STOFFE.glatt).zaeh, tempo = Math.hypot(this.vx, this.vz), zieh = h * zaeh * Math.min(9, tempo * 0.05), k = tempo > 1 ? zieh / tempo : 0; let zx = klemm(x - this.vx * k, -F.breite / 2, F.breite / 2), zz = klemm(z - this.vz * k, -F.tiefe / 2, F.tiefe / 2);
    // Hängen und loslassen: die erste Kante auf dem Weg, die noch hält, hält die Hand
    let E = F.ereignisse(H.x, H.z, zx, zz), halt = null; if (h > 0 && E.length) for (let i = 0; i < E.length; i++) { const e = E[i], ez = H.z + (zz - H.z) * e.u, ex = H.x + (zx - H.x) * e.u, weit = Math.hypot(x - ex, z - ez), hier = h * (0.35 + 0.65 * zaeh) * e.kraft * (e.rille >= 0 ? 16 : 8); if (weit < Math.min(hier, GRENZE - 1)) { halt = e; const u = Math.max(0, e.u - 0.02 / Math.max(0.02, Math.hypot(zx - H.x, zz - H.z))); zx = H.x + (zx - H.x) * u; zz = H.z + (zz - H.z) * u; E = E.slice(0, i).map((q) => ({ ...q, u: u > 0 ? klemm(q.u / u, 0, 1) : 0 })); break; } }
    // Nie weiter zurück als die Grenze
    { const l = Math.hypot(x - zx, z - zz); if (l > GRENZE) { zx = x + ((zx - x) * GRENZE) / l; zz = z + ((zz - z) * GRENZE) / l; E = F.ereignisse(H.x, H.z, zx, zz); } } const von = { x: H.x, z: H.z }, lang = Math.hypot(zx - H.x, zz - H.z); H.x = zx; H.z = zz; H.y = F.hoehe(zx, zz); this.klebt = halt; return { von, nach: { x: zx, z: zz }, dauer, v: lang / dauer, ereignisse: E, stoff: F.stoff(zx, zz), klebt: halt };
  }
  /** Loslassen: Die Hand bleibt, wo sie gerade ist. @returns {object} wie weit sie dabei hinter dem Finger war [mm] */
  ende(t) { if (!this.an) return null; this.an = false; this.klebt = null; this.v = this.vx = this.vz = 0; return { hinter: Math.hypot(this.finger.x - this.hand.x, this.finger.z - this.hand.z), dauer: t - this.t0, weg: this.weg }; }
  /** Welche Rille wurde zuletzt berührt oder liegt am nächsten? */
  rille(z = this.hand.z) { const F = this.F; let b = -1, w = 1e9; F.rillen.forEach(([z0], i) => { const d = Math.abs(F.rillenZ + z0 - z); if (d < w) { w = d; b = i; } }); return { i: b, weit: w }; }
}

/** Mitschrift einer Geste: alle Fingerstellen mit ihrer Zeit. Daraus entstehen Hand, Kanten und Töne beim Abspielen genau noch einmal */
export class Mitschrift {
  constructor(feld = 'steg', haptik = 0, saat = null) { this.feld = feld; this.haptik = haptik; this.P = saat || []; }
  nimm(t, x, z, an) { const r = (v) => Math.round(v * 1000) / 1000; this.P.push([Math.round(t * 1e4) / 1e4, r(x), r(z), an ? 1 : 0]); if (this.P.length > 24000) this.P.splice(0, 6000); }
  get dauer() { return this.P.length ? this.P.at(-1)[0] - this.P[0][0] : 0; }
  /** Der ganze Ablauf: Handstellen und Kanten mit ihrer Zeit ab Beginn. Derselbe Rechenweg wie beim Spielen */
  spur(F) {
    const S = new Strich(F), L = [], E = [], t0 = this.P[0]?.[0] ?? 0; for (const [t, x, z, an] of this.P) { if (!an) { if (S.an) { S.ende(t); L.push({ t: t - t0, ...S.hand, an: 0, v: 0, stoff: F.stoff(S.hand.x, S.hand.z) }); } continue; } if (!S.an) { S.beginne(x, z, t); L.push({ t: t - t0, ...S.hand, an: 1, v: 0, stoff: F.stoff(x, z) }); continue; } const q = S.zu(x, z, t, this.haptik); for (const e of q.ereignisse) E.push({ ...e, t: t - t0 + e.u * q.dauer, stoff: q.stoff }); L.push({ t: t - t0, ...S.hand, an: 1, v: q.v, stoff: q.stoff }); } return { L, E, dauer: this.dauer };
  }
  zustand() { return { v: 1, art: 'terra-geste', feld: this.feld, haptik: this.haptik, P: this.P }; }
  /** Fremde Datei prüfen: nur Zahlen, aufsteigende Zeiten */
  static lies(j) { if (!j || j.v !== 1 || j.art !== 'terra-geste' || !Array.isArray(j.P) || j.P.length < 2 || j.P.length > 24000 || !/^[a-z]{2,20}$/.test(j.feld)) throw new Error('Das ist keine Geste aus TERRA.'); let t = -Infinity; for (const p of j.P) { if (!Array.isArray(p) || p.length !== 4 || !p.every((x) => Number.isFinite(x) && Math.abs(x) < 1e7) || p[0] < t) throw new Error('Die Geste ist beschädigt.'); t = p[0]; } return new Mitschrift(j.feld, klemm(Number(j.haptik) || 0, 0, 1), j.P.map((p) => p.slice())); }
}
/** Abspielen: gibt für jede Stelle des Films die Hand und genau die Kanten, die seit dem letzten Bild fällig wurden. Anhalten, springen und wiederholen verschieben nichts */
export class Abspieler {
  constructor(M, F) { this.S = M.spur(F); this.t = 0; this.i = 0; this.e = 0; }
  springe(t) { this.t = t; this.i = 0; this.e = this.S.E.findIndex((e) => e.t >= t); if (this.e < 0) this.e = this.S.E.length; }
  /** @returns {{ hand, faellig: Kanten mit Zeit in dt-Einheiten ab jetzt, fertig }} */
  weiter(dt) { const { L, E } = this.S, a = this.t, b = a + dt, f = []; while (this.e < E.length && E[this.e].t < b) { const e = E[this.e++]; if (e.t >= a - 1e-9) f.push({ ...e, ab: e.t - a }); } this.t = b; while (this.i < L.length - 2 && L[this.i + 1].t <= b) this.i++; const p = L[this.i], q = L[Math.min(L.length - 1, this.i + 1)], u = q.t > p.t ? klemm((b - p.t) / (q.t - p.t), 0, 1) : 0, m = (k) => p[k] + (q[k] - p[k]) * (p.an && q.an ? u : 0); return { hand: { x: m('x'), y: m('y'), z: m('z'), an: !!p.an && b <= L.at(-1).t, v: p.an ? q.v : 0, stoff: p.stoff }, faellig: f, fertig: b >= L.at(-1).t }; }
}
