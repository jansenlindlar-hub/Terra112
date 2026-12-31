// Mein letzter Weg oben. Wer über den Steg geht, geht unten noch einmal: Dafür merkt sich die Küste die letzten Schritte über jedem Haus – auch die von Ole, wenn ich selbst nie dort war.
const FACH = 'terra.infinity.oberweg', TAKT = 0.2, VOLL = 420;
export class Oberweg {
  constructor(app) { this.app = app; this.W = { haus: { ich: [], wer: [] }, saal: { ich: [], wer: [] } }; this.t = 0; this._T = 0; try { const j = JSON.parse(localStorage.getItem(FACH) || 'null'); if (j?.v === 1) for (const o of ['haus', 'saal']) for (const w of ['ich', 'wer']) this.W[o][w] = (Array.isArray(j[o]?.[w]) ? j[o][w] : []).filter((p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite)).slice(-VOLL); } catch { /* dann beginnt er neu */ } }
  /** R: { haus: { b, x, z, d, hx, hz }, … } Grundriss der Stege. leute: [{ ort, x, z }] */
  frame(dt, R, leute) {
    this.t += dt; if ((this._T += dt) < TAKT) return; this._T = 0; const P = this.app.player.pos, nimm = (L, x, z) => { const e = L.at(-1); if (e && this.t - e[0] > 9 && this._lang(L) > 4) { L.alt = L.splice(0, L.length); } else if (e && this.t - e[0] > 9) L.length = 0; L.push([+this.t.toFixed(2), +x.toFixed(3), +z.toFixed(3)]); if (L.length > VOLL) L.shift(); }, drin = (r, x, z) => { const c = Math.cos(r.d), s = Math.sin(r.d), dx = x - r.x, dz = z - r.z; return Math.abs(dx * c - dz * s) < r.hx + 1.2 && Math.abs(dx * s + dz * c) < r.hz + 1.2; };
    for (const o of ['haus', 'saal']) { const r = R[o]; if (!r) continue; if (this.app.state === 'world' && drin(r, P.x, P.z) && P.y > r.y - 0.4) nimm(this.W[o].ich, P.x, P.z); for (const q of leute) if (q.ort === o && drin(r, q.x, q.z)) nimm(this.W[o].wer, q.x, q.z); }
  }
  _lang(L) { let l = 0; for (let i = 1; i < L.length; i++) l += Math.hypot(L[i][1] - L[i - 1][1], L[i][2] - L[i - 1][2]); return l; }
  /** Der letzte Weg über diesem Haus: [[t, x, z], …], t ab 0; Pausen über 6 s werden auf 6 s gekürzt. wer: 'ich' oder 'wer' */
  hole(o) { for (const w of ['ich', 'wer']) { let L = this.W[o]?.[w] || []; if (this._lang(L) < 4) L = L.alt || L; if (this._lang(L) < 4) continue; let i0 = 0; for (let i = 1; i < L.length; i++) if (L[i][0] - L[i - 1][0] > 9) i0 = i; L = L.slice(i0); let t = 0; const P = [[0, L[0][1], L[0][2]]]; for (let i = 1; i < L.length; i++) { t += Math.min(6, Math.max(0.05, L[i][0] - L[i - 1][0])); P.push([+t.toFixed(2), L[i][1], L[i][2]]); } return { wer: w, P }; } return null; }
  sichere() { try { const kurz = (L) => { const q = this._lang(L) >= 4 ? L : L.alt || L; return [...q]; }; localStorage.setItem(FACH, JSON.stringify({ v: 1, haus: { ich: kurz(this.W.haus.ich), wer: kurz(this.W.haus.wer) }, saal: { ich: kurz(this.W.saal.ich), wer: kurz(this.W.saal.wer) } })); } catch { /* der letzte bleibt */ } }
}
