// Wenn es oben dunkel wird, kommen welche herauf. Nur nachts, nur wenn der erste Schacht offen ist, und nie ins Licht der
// erwachten Orte: Dort stehen sie am Rand und warten.
//
// Man sieht sie zuerst nur als etwas, das eben noch nicht da stand. Sie kommen näher, solange man nicht hinsieht. Und
// während man schläft oder anderswo ist, tun sie, was sie eben tun: löschen Lichter, nehmen Dinge mit, manchmal jemanden.

const R = Math.random, klemm = (x, a, b) => (x < a ? a : x > b ? b : x);

export class Nacht {
  constructor(tiefe) { this.T = tiefe; this.G = []; this.t = 0; this.pause = 20; this.tag = -1; }

  /** Ein Bild. dunkel: 0 Tag … 1 tiefe Nacht. h(x, z): Boden */
  frame(dt, P, L, wo, dunkel, h) {
    const T = this.T, sp = T.s, U = T.U, cam = sp.app.engine.camera, wach = !!(wo && sp.s.wach[wo.o.id] && wo.l < 1.12); this.t += dt; const an = U.offen && dunkel > 0.6 && !sp.s.aus.nacht; if (!an && !this.G.length) return;
    if (an && !sp.redet && !sp.warte?.length && (this.pause -= dt) < 0 && this.G.length < 1 + (U.zorn > 0.4 ? 1 : 0) + (U.gefasst > 2 ? 1 : 0)) this._komm(P, h, wach ? wo.o : null);
    let nahe = 99; const freund = U.nah > 0.65 && U.zorn < 0.2; for (const g of this.G) {
      g.t += dt; const dx = P.x - g.x, dz = P.z - g.z, d = Math.hypot(dx, dz) || 1, sieht = T.sieht(g.x, g.y + 1.5, g.z, cam) && d < 75; g.d = d; nahe = Math.min(nahe, d); const o = sp.O?.alle.find((q) => sp.s.wach[q.id] && Math.hypot(q.x - P.x, q.z - P.z) < q.R * 1.12), rand = o ? Math.hypot(g.x - o.x, g.z - o.z) - o.R * 1.22 : 99; let v = 0;
      if (!an || g.weg) { g.a = Math.max(0, g.a - dt * 0.8); } else { g.a = Math.min(1, g.a + dt * 0.5);
        if (freund) v = d > 13 ? 1.6 : 0; else if (g.jagt) { v = 5.1 + 0.4 * U.zorn; if ((sp.app.avatars.krake?.tarnung || 0) > 0.85 && d > 5) { v = 0; g.sucht = (g.sucht || 0) + dt; if (g.sucht > 5) { g.jagt = 0; g.weg = true; this.pause = 45; } } else g.sucht = 0; if (rand < 1.5 || d > 120 || g.t - g.jagt > 26) { g.jagt = 0; g.weg = true; this.pause = 35 + 40 * R(); } } else if (d > 60) v = 3.4; else if (d > 26) v = sieht ? 0 : 2.6; else if (d > 9) v = sieht ? 0 : 1.9;
        if (!freund && !g.jagt && !o && (sp.app.avatars.krake?.tarnung || 0) > 0.85) { g.mut = Math.max(0, g.mut - dt * 0.12); if (d < 12) v = 0; } else if (!freund && !g.jagt && !o) { g.mut += dt * (d < 28 ? 0.055 : 0.02) * (1 + U.zorn) * (sieht ? 0.6 : 1.3); if (g.mut > 1 || (d < 9 && g.t > 4)) { g.jagt = g.t; T.ton?.schrei?.(g.x, g.y + 2, g.z); sp.K.ton(58, 0.3, 2.2, 0.05); } } if (o && rand < 2.5) v = 0; }
      g.v += (v - g.v) * (1 - Math.exp(-dt * 3)); const zw = Math.atan2(dx, dz); g.dir += Math.atan2(Math.sin(zw - g.dir), Math.cos(zw - g.dir)) * (1 - Math.exp(-dt * 5)); g.x += Math.sin(g.dir) * g.v * dt; g.z += Math.cos(g.dir) * g.v * dt; sp.O?.schiebe?.(g, 0.8, g.y); g.y = h(g.x, g.z); T.zeig(g, dt, L, freund);
      if (g.jagt && d < 1.9 && Math.abs(P.y - g.y) < 3.2) { this.G.forEach((q) => q.figur?.dispose?.()); this.G = []; T.geholt(); return; }
    }
    this.G = this.G.filter((g) => { if (g.a > 0 || (!g.weg && an)) return true; g.figur?.dispose?.(); return false; }); this.nahe = nahe; const jagt = this.G.some((g) => g.jagt); T.angst = klemm((jagt ? 1 : 0.5 * klemm(1 - (nahe - 8) / 40, 0, 1)) * (freund ? 0 : 1), 0, 1);
  }
  _komm(P, h, licht) { const b = this.T.s.app.rig.bearing, a = b + Math.PI * (0.55 + 0.9 * R()), l = licht ? licht.R * 1.3 : 52 + 30 * R(), x = licht ? licht.x + Math.sin(a) * l : P.x + Math.sin(a) * l, z = licht ? licht.z - Math.cos(a) * l : P.z - Math.cos(a) * l; if (h(x, z) < 0.4) { this.pause = 5; return; } this.G.push({ x, z, y: h(x, z), t: 0, a: 0, v: 0, dir: 0, mut: 0, jagt: 0, art: ['langbein', 'lauscher', 'spiegel'][Math.floor(R() * 3)] }); this.pause = 40 + 60 * R(); }

  /** Womit die Nacht vergeht, bestimmt der Rat der Tiefe: Jeder zieht in seine Richtung (evolve/dunkel.js) */
  _was(wach) { const W = this.T.s.gen.evo?.unten?.taten || {}, L = ['licht', 'gestohlen', 'zeichen', 'fort', 'tueren', 'garten', 'figur', 'lied'].map((k) => [k, k === 'licht' && wach < 4 ? 0 : k === 'figur' && this.T.U.figur ? 0 : Number(W[k]) || 1]); let r = R() * L.reduce((s, x) => s + x[1], 0); for (const [k, w] of L) if ((r -= w) <= 0 && w) return k; return 'zeichen'; }
  /** Was über Nacht geschah. Einmal je Nacht der Welt. */
  taten(leben) {
    const T = this.T, U = T.U, sp = T.s, tag = Math.floor(leben.t / 24); if (!U.offen || sp.s.aus.nacht || tag === this.tag) return; const erst = this.tag < 0; this.tag = tag; if (erst) return; U.zorn = Math.max(0, U.zorn - 0.12); const kraft = 0.35 + 0.4 * U.zorn + 0.1 * (U.auf?.length || 0) - 0.3 * (U.ende === 'siegel' ? 9 : 0) - (U.nah > 0.65 ? 0.2 : 0); const O = sp.O?.alle || sp.gen.snap.orte || [], x = O[Math.floor(R() * O.length)]; if (!x) return;
    if (R() < kraft) { const L = O.filter((o) => sp.s.wach[o.id]), was = this._was(L.length); if (was === 'licht') { const o = L[Math.floor(R() * L.length)]; if (sp.war !== o.id) { delete sp.s.wach[o.id]; o.auf = undefined; leben.wach.delete(o.id); leben._sag('c_licht_aus', { x: o.name }, o.id, 1); } } else if (was === 'gestohlen' || was === 'zeichen' || was === 'tueren' || was === 'garten') leben._sag(`c_${was}`, { x: x.name }, x.id); else if (was === 'figur') { U.figur = x.id; leben._sag('c_figur', { x: x.name }, x.id, 1); } else if (was === 'lied') { U.lied = 1; leben._sag('c_lied', { x: x.name }, x.id); } else { const M = leben.leute.filter((p) => !p.weg && !p.klein && !sp.s.wach[p.o] && !leben._betrifft(p)), p = M[Math.floor(R() * M.length)]; if (p && leben.leute.filter((q) => q.unten === 1).length < 6) { p.weg = 1; p.unten = 1; p.uz = leben.t + 70 + 160 * R(); leben._sag('c_fort', { a: leben._w(p) }, p.o, 1); for (const f of leben.freunde(p)) f.s = klemm(f.s - 0.4, -1, 1); } } }
    for (const p of leben.leute) if (p.unten === 1 && leben.t > p.uz) T.zurueck(p);
  }
}
