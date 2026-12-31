// Bewegte Böden und Tore: Fähre, Hebebühne, Fallgitter, Schiebetür. Lauter Kästen, jeder mit einer Bahn.
//
//   Mitnehmen   Wer oder was darauf steht, wird jedes Bild genau so versetzt, wie sich der Boden bewegt hat: Figur, Bewohner, lose Dinge samt allem, was sie über ihre Auflage wissen
//   Anhalten    Ein Tor schließt nie durch jemanden hindurch. Steht etwas darunter, bleibt es offen, bis der Weg frei ist. Darum hält auch eine Kiste ein Tor auf
//   Eine Form   Figur, Kamera, Augenlicht und Dinge fragen dieselben Kästen (collision: roofAt, resolve, decke, abstand, strahl)

import { anschluss } from './anschluss.js';
import { STUFE } from './formen.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), NIE = -Infinity;
/** Abstand eines Punkts von einem Kasten um den Ursprung; innen 0 */
const kastenweit = (x, y, z, k) => Math.hypot(Math.max(0, Math.abs(x) - k.hx), Math.max(0, Math.abs(y) - k.hy), Math.max(0, Math.abs(z) - k.hz));

export class Traeger {
  constructor(app) { this.app = app; this.L = []; this.place = null; this.t = 0; }
  /** Einmal je Welt vor die Antworten der Welt gesetzt. Ohne Einträge kostet das nichts */
  betritt(place) {
    if (this.place === place) return; this.raeume(); this.place = place; const C = place?.collision; if (!C || C.traeger) return; C.traeger = this; const a = { r: C.roofAt, v: C.resolve, p: C.pushOut }, da = () => this.L.length && this.place === place;
    C.roofAt = (x, z, m) => { const y = a.r(x, z, m); return da() ? Math.max(y, this.deck(x, z, m)) : y; }; C.resolve = (p, r, f, h) => { const u = a.v(p, r, f, h); return (da() && this.schieb(p, r, f, h ?? f + 1.7)) || u; }; if (a.p) C.pushOut = (p, r, f = p.y ?? -1e9, h = f + 1.7) => { const u = a.p(p, r, f, h); return (da() && this.schieb(p, r, f, h)) || u; };
    anschluss(C, { decke: (x, z, min, r) => (da() ? this.decke(x, z, min, r) : Infinity), abstand: (x, y, z, w) => (da() ? this.abstand(x, y, z, w) : w), strahl: (p, e) => (da() ? this.strahl(p, e) : 1) });
  }
  raeume() { for (const m of this.L) m.bild?.weg?.(); this.L = []; }
  /**
   * @param {object} o { id, K: [{ x, y, z, hx, hy, hz }], bild: Gestalt, x, y, z, yaw }
   *   Fähre:  bahn(t) → { x, y, z, yaw }
   *   Tor:    hub [m] und tempo [m/s]; ziel 0 zu … 1 offen wird von außen gesetzt. Es hebt sich nach oben, mit senk: true versinkt es
   */
  neu(o) { const m = { yaw: 0, u: 0, ziel: 0, tempo: 1.6, ...o, x0: o.x, y0: o.y, z0: o.z, R: Math.max(...o.K.map((k) => Math.hypot(k.x, k.z) + Math.hypot(k.hx, k.hz))), haelt: 0 }; if (m.hub) m.y = m.y0 + (m.senk ? -1 : 1) * m.hub * m.u; if (m.bahn) Object.assign(m, m.bahn(this.t)); this.L.push(m); return m; }
  weg(m) { const i = this.L.indexOf(m); if (i >= 0) { this.L.splice(i, 1); m.bild?.weg?.(); } }

  _bei(x, z, r, tu) { for (const m of this.L) { const dx = x - m.x, dz = z - m.z, R = m.R + r; if (dx * dx + dz * dz > R * R) continue; const c = Math.cos(m.yaw), s = Math.sin(m.yaw), X = dx * c - dz * s, Z = dx * s + dz * c; for (const k of m.K) tu(m, k, X - k.x, Z - k.z, m.y + k.y); } }
  deck(x, z, max) { let y = NIE; this._bei(x, z, 0, (m, k, X, Z, my) => { if (Math.abs(X) <= k.hx && Math.abs(Z) <= k.hz) { const o = k.feld ? m.y + k.feld(X + k.x, Z + k.z) : my + k.hy; if (o <= max && o > y) y = o; } }); return y; }
  decke(x, z, min, r = 0.1) { let y = Infinity; this._bei(x, z, r, (m, k, X, Z, my) => { if (Math.abs(X) <= k.hx + r && Math.abs(Z) <= k.hz + r) { const u = my - k.hy; if (u >= min && u < y) y = u; } }); return y; }
  schieb(p, r, fuss, kopf) { let hit = false; const st = fuss + STUFE * (kopf - fuss); this._bei(p.x, p.z, r, (m, k, X, Z, my) => { if (k.feld || my + k.hy <= st || my - k.hy >= kopf) return;          // feld: gewölbter Boden mit eigener Höhe; er trägt, seitlich schiebt er nicht
      const qx = klemm(X, -k.hx, k.hx), qz = klemm(Z, -k.hz, k.hz); let dx = X - qx, dz = Z - qz, d = Math.hypot(dx, dz), e; if (d >= r) return; if (d < 1e-6) { const a = k.hx - Math.abs(X), b = k.hz - Math.abs(Z); if (a < b) { dx = Math.sign(X) || 1; dz = 0; e = a + r; } else { dx = 0; dz = Math.sign(Z) || 1; e = b + r; } d = 1; } else e = r - d; const u = (dx / d) * e, v = (dz / d) * e, c = Math.cos(m.yaw), s = Math.sin(m.yaw); p.x += u * c + v * s; p.z += -u * s + v * c; hit = true; }); return hit; }
  abstand(x, y, z, weit) { this._bei(x, z, weit, (m, k, X, Z, my) => { let d; if (k.feld) { const u = klemm(X, -k.hx, k.hx), v = klemm(Z, -k.hz, k.hz), o = y - m.y - k.feld(u + k.x, v + k.z); d = Math.hypot(X - u, Z - v, Math.max(0, o) * 0.82); if (y < m.y - 2) d = Math.min(9, weit); } else d = kastenweit(X, y - my, Z, k); if (d < weit) weit = d; }); return weit; }
  strahl(a, e) {
    let t = 1; for (const m of this.L) { const mx = (a.x + e.x) / 2 - m.x, mz = (a.z + e.z) / 2 - m.z, l = Math.hypot(e.x - a.x, e.z - a.z) / 2 + m.R; if (mx * mx + mz * mz > l * l) continue; const c = Math.cos(m.yaw), s = Math.sin(m.yaw), um = (p) => { const dx = p.x - m.x, dz = p.z - m.z; return [dx * c - dz * s, p.y - m.y, dx * s + dz * c]; }, A = um(a), E = um(e);
      for (const k of m.K) { let lo = 0, hi = 1, da = true; for (const [i, q, h] of [[0, k.x, k.hx], [1, k.y, k.hy], [2, k.z, k.hz]]) { const o = A[i] - q, d = E[i] - A[i]; if (Math.abs(d) < 1e-12) { if (Math.abs(o) > h) { da = false; break; } continue; } let u = (-h - o) / d, v = (h - o) / d; if (u > v) [u, v] = [v, u]; if (u > lo) lo = u; if (v < hi) hi = v; if (lo > hi) { da = false; break; } } if (da && lo < t) t = lo; } }
    return t;
  }

  /** Steht (x, y, z) auf einem Boden dieses Trägers? */
  auf(m, x, y, z, spiel = 0.09) { const c = Math.cos(m.yaw), s = Math.sin(m.yaw), dx = x - m.x, dz = z - m.z, X = dx * c - dz * s, Z = dx * s + dz * c; return m.K.some((k) => Math.abs(X - k.x) <= k.hx + 0.05 && Math.abs(Z - k.z) <= k.hz + 0.05 && Math.abs(y - (m.y + k.y + k.hy)) < spiel); }
  /** Ist im Weg des Tors jemand oder etwas? Geprüft wird der Raum, den es im nächsten Augenblick einnimmt */
  _imWeg(m, y) {
    const c = Math.cos(m.yaw), s = Math.sin(m.yaw), in0 = (x, z, r, y0, y1) => { const dx = x - m.x, dz = z - m.z, X = dx * c - dz * s, Z = dx * s + dz * c; return m.K.some((k) => Math.abs(X - k.x) < k.hx + r && Math.abs(Z - k.z) < k.hz + r && y + k.y - k.hy < y1 && y + k.y + k.hy > y0); }, P = this.app.player; if (P && in0(P.pos.x, P.pos.z, P.halb || 0.24, P.pos.y + 0.02, P.pos.y + P.hoehe * (1 - (P.duck || 0)))) return 'du'; const D = this.app.infinity?.dinge; if (D?.place === this.place) for (const k of D.L) if (k !== D.ich.haelt && !k.angel && in0(k.x, k.z, k.form.k, k.y - k.form.hoch, k.y + k.form.hoch)) return k; for (const w of this.app.genesis?.spiel?.schoepf?.wesen?.L || []) if (w.obj && in0(w.x, w.z, 0.25, w.y + 0.02, w.y + w.h)) return w; return null;
  }
  frame(dt) {
    if (!this.L.length) return; dt = Math.min(dt, 0.25); this.t += dt; const P = this.app.player, D = this.app.infinity?.dinge, lose = D?.place === this.place ? D.L : [], leute = this.app.genesis?.spiel?.schoepf?.wesen?.L || [];
    for (const m of this.L) {
      const v = { x: m.x, y: m.y, z: m.z, yaw: m.yaw }; let n = null; if (m.bahn) n = m.bahn(this.t); else if (m.hub) { if (Math.abs(m.ziel - m.u) > 1e-4) { const du = klemm(m.ziel - m.u, (-m.tempo * dt) / m.hub, (m.tempo * dt) / m.hub), u = m.u + du, y = m.y0 + (m.senk ? -1 : 1) * m.hub * u, zu = du < 0; const im = zu ? this._imWeg(m, y - (m.senk ? 0 : 0.03)) : null; if (im) { if (!m.haelt) m.gehalten?.(im); m.haelt = 0.4; } else { m.haelt = Math.max(0, m.haelt - dt); if (!m.haelt) { m.u = u; n = { y }; } } } }
      if (n) { const dx = (n.x ?? m.x) - v.x, dy = (n.y ?? m.y) - v.y, dz = (n.z ?? m.z) - v.z, dg = (n.yaw ?? m.yaw) - v.yaw; if (dx || dy || dz || dg) {
        const mit = P && !P.fliegt && this.auf(m, P.pos.x, P.pos.y, P.pos.z), dinge = lose.filter((k) => k !== D.ich.haelt && !k.angel && this._getragen(m, k, lose)), wer = leute.filter((w) => w.obj && this.auf(m, w.x, w.y, w.z, 0.2)); Object.assign(m, n); const c = Math.cos(dg), s = Math.sin(dg), um = (o) => { const x = o.x - v.x, z = o.z - v.z; o.x = m.x + x * c + z * s; o.z = m.z - x * s + z * c; o.y += dy; };
        if (mit) { um(P.pos); if (P.gut) um(P.gut); if (dg) { this.app.rig.bearing -= dg; if (Number.isFinite(P.heading)) P.heading -= dg; } this.mit = m; } for (const k of dinge) this._ding(k, dx, dy, dz, dg, um); for (const w of wer) { um(w); if (dg) w.yaw += dg; }
        if (!mit && m.hub) for (const k of lose) if (Math.hypot(k.x - m.x, k.z - m.z) < m.R + k.form.R + 0.2) { k.Gd = k.zug = null; k.luft = k.mitte = undefined; k.weck(); }
      } } else if (this.mit === m) this.mit = null;
      m.bild?.setze(m.x, m.y + (m.bildy || 0), m.z, m.yaw, m.masse || 1);
    }
  }
  /** Liegt es auf dem Träger – unmittelbar oder auf etwas, das darauf liegt? */
  _getragen(m, k, L, tief = 0) { const c = Math.cos(m.yaw), s = Math.sin(m.yaw), dx = k.x - m.x, dz = k.z - m.z, X = dx * c - dz * s, Z = dx * s + dz * c; return m.K.some((b) => Math.abs(X - b.x) <= b.hx + 0.02 && Math.abs(Z - b.z) <= b.hz + 0.02 && k.y > m.y + b.y + b.hy - 0.02 && k.y < m.y + b.y + b.hy + 1.6 && (k.schlaeft || k.liegt || k.y - k.form.hoch < m.y + b.y + b.hy + 0.05)) && (tief < 3 || L.length > 0); }
  _ding(k, dx, dy, dz, dg, um) { um(k); if (k.ruhte) um(k.ruhte); if (!dg) { for (const z of k.Gd?.values() || []) { z.X += dx; z.Y += dy; z.Z += dz; } if (k.zug) { k.zug[3] += dx; k.zug[4] += dy; k.zug[5] += dz; } if (k.frei) { k.frei[0] += dx; k.frei[1] += dy; k.frei[2] += dz; } } else { const a = Math.sin(dg / 2), b = Math.cos(dg / 2), [x, y, z, w] = k.q; k.q = [b * x + a * z, b * y + a * w, b * z - a * x, b * w - a * y]; k._dreh(); k.Gd = k.zug = null; k.luft = k.mitte = undefined; } }
}
