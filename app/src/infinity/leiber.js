// Bewohner und Tiere haben einen Körper: Man läuft nicht durch sie hindurch. Wer frei steht, weicht einen halben Schritt aus, den Rest geht man außen herum.
// Was viel kleiner ist als man selbst, hält niemanden auf, und auf große Tiere, die eine Stadt tragen, steigt man wie bisher (schoepfung/anbord.js).
const klemm = (x, a, b) => (x < a ? a : x > b ? b : x);
export class Leiber {
  constructor(app) { this.app = app; this.L = app.player.leiber = []; }
  frame() {
    const { app, L } = this, P = app.player, S = app.genesis?.spiel; L.length = 0; if (!app.world.own || !P.spawned || P.erd || !S || P.sitz) return; const H = P.hoehe, x = P.pos.x, z = P.pos.z, y = P.pos.y, nimm = (b) => { const d = Math.hypot(b.x - x, b.z - z); if (d < b.r + P.halb + 2.5 + H && Math.abs(b.y - y) < b.h + H && b.h > 0.3 * H) L.push(b); };
    for (const q of S.schoepf?.region?.leute?.L || []) if (q.fig && q.d < 8 + H) { const h = q.fig.height || 1.7; nimm({ x: q.x, y: q.y ?? y, z: q.z, h, r: q.fig.wesen ? 0.16 * h : 0.14 * h, weich: (dx, dz) => { const o = { x: q.x + dx, z: q.z + dz }; S.schoepf.bauh.schieb?.(o, 0.3, q.y, q.y + h); q.x = o.x; q.z = o.z; } }); }
    for (const w of S.schoepf?.wesen?.L || []) { if (!w.obj || w.kurz || w.obj.M?.fest || w === S.schoepf.wesen.ritt?.w || w.modus === 'schulter' || w.l.art === 'fliegt') continue; const h = w.h || 1; nimm({ x: w.x, y: w.y, z: w.z, h: h * 1.4, r: klemm(h * 0.42, 0.08, 1.8), weich: w.l.fahrzeug ? null : (dx, dz) => { w.x += dx; w.z += dz; } }); }
    for (const g of S.gaeste || []) { const h = (g.k?.height || 1.7) * (g.s || 1); nimm({ x: g.x, y: g.y, z: g.z, h, r: 0.15 * h, weich: null }); }
  }
}
/** Schiebt p (Halbmesser r) aus lebenden Körpern. @returns {boolean} */
export function ausweichen(P, p, r, y, kopf) {
  let hit = false; for (const b of P.leiber) { if (b.y > kopf || b.y + b.h < y + 0.2 * P.hoehe) continue; const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz), R = b.r + r; if (d >= R) continue; const e = R - d, ux = d > 1e-4 ? dx / d : 1, uz = d > 1e-4 ? dz / d : 0, k = b.weich ? 0.55 : 1; p.x += ux * e * k; p.z += uz * e * k; if (b.weich) { b.weich(-ux * e * 0.45, -uz * e * 0.45); b.x -= ux * e * 0.45; b.z -= uz * e * 0.45; } hit = true; } if (hit) P.beruehrt = true; return hit;
}
