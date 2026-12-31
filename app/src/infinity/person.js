// Ein Bewohner für die eigenen Orte von INFINITY: dieselbe Gestalt und Tracht wie an der Kalkküste, geführt von dem Ort, an dem er lebt. Steht nie im Spielstand der Welt.
const PI = Math.PI, zu = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** Alle, die gerade leben: Der Mitschnitt (mitschnitt.js) sieht sie hier */
export const ALLE = new Set();
export class Person {
  /** o: { nr, n: Name, s: Saat, art: 'f' | 'm', b: Beruf, volk } */
  constructor(app, o) { this.app = app; this.q = { i: 90100 + (o.nr || 0), b: o.b || 'fischer', art: o.art || 'f', volk: o.volk || 'steg', s: o.s ?? 11, n: o.n || 'Jemand', fig: null, d: 9, v: 0, x: 0, y: 0, z: 0, yaw: 0 }; this.n = o.n; this.sichtbar = true; this.gross = o.gross || 1; ALLE.add(this); }
  get leute() { return this.app.genesis?.spiel?.schoepf?.region?.leute || null; }
  get x() { return this.q.x; } get y() { return this.q.y; } get z() { return this.q.z; }
  setze(x, y, z, yaw = this.q.yaw) { Object.assign(this.q, { x, y, z, yaw }); return this; }
  /** Ein Bild: dorthin gehen (oder stehen, ziel null) und dabei schauen, wohin man geht oder auf blick {x, z}. @returns {boolean} angekommen */
  frame(dt, ziel = null, { tempo = 1.25, blick = null, boden = null, film = null } = {}) {
    const q = this.q, P = this.app.player.pos; q.d = Math.hypot(P.x - q.x, P.z - q.z); let v = 0, da = true; if (ziel) { const dx = ziel.x - q.x, dz = ziel.z - q.z, l = Math.hypot(dx, dz); if (l > 0.03) { da = false; const s = Math.min(l, tempo * dt); q.x += (dx / l) * s; q.z += (dz / l) * s; v = tempo; q.yaw += zu(Math.atan2(dx, dz) - q.yaw) * Math.min(1, dt * 8); if (s >= l - 1e-4) da = true; } if (Number.isFinite(ziel.y)) q.y += (ziel.y - q.y) * Math.min(1, dt * 10); } if (boden) { const y = boden(q.x, q.z, q.y + 0.6); if (y > -1e8) q.y += (y - q.y) * Math.min(1, dt * 14); } if (!v && blick) q.yaw += zu(Math.atan2(blick.x - q.x, blick.z - q.z) - q.yaw) * Math.min(1, dt * 3.5);
    if (film !== null) q.v = film; else q.v += (v - q.v) * Math.min(1, dt * 7); const L = this.leute; if (!q.fig) { if (this.sichtbar && q.d < 70 && L) L._zeig(q); if (!q.fig) return da; } if (!this.sichtbar || q.d > 90) { L?._weg(q); return da; }
    const f = q.fig; f.root.position.set(q.x, q.y, q.z); f.root.rotation.y = q.yaw; if (this.gross !== 1) f.root.scale.setScalar(this.gross); f.update(dt, { mode: q.v < 0.12 ? 'idle' : 'walk', speed: q.v, turn: 0, night: this.app.world.own?.dunkel || 0 }); if (!q.kleid && f.figure && !f.figure.mannequin) { try { L?._zieheAn(q); } catch { q.kleid = []; } } return da;
  }
  weg() { ALLE.delete(this); this.leute?._weg(this.q); }
}
void PI;
