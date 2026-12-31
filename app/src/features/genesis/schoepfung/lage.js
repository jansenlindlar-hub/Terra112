// Wo „neben dem Haus“, „auf dem Berg“, „am Strand“, „hinter mir“ in der wirklichen Welt ist – und der Bach, der sich seinen Weg selbst sucht.
//
// absicht.js liest aus dem Satz, was gemeint ist ({ art, wo, was }); hier wird im Gelände danach gesucht: der höchste erreichbare Fleck, die nächste
// tiefe Stelle, ein trockenes Ufer, ein freier Platz an der richtigen Seite eines Bauwerks. Nichts davon legt etwas an, nur bachlauf() rechnet einen Weg.

import { halb } from './gedanke.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), TAU = Math.PI * 2;

/** @returns {{ x, z, y?, dreh?, an? }|null} an: gehört an dieses Ding (oben drauf) */
export function stelle(S, lage, d) {
  const p = S.place, P = S.app.player.pos, be = S.app.rig.bearing, R = halb({ ...d, an: undefined }) + 0.6; if (!p || !lage) return null; const h = (x, z) => p.h(x, z), tief = (x, z) => { const w = p.wasser?.(x, z); return w ? w.spiegel - w.grund : 0; }, sea = p.snap?.land?.sea || 0, frei = (x, z, r = R) => S.bauh.grund.frei(x, z, r) && (!p.orte || p.orte.frei(x, z, r)), neigung = (x, z) => Math.max(Math.abs(h(x + R, z) - h(x - R, z)), Math.abs(h(x, z + R) - h(x, z - R))) / (2 * R), vor = (a, r) => ({ x: P.x + Math.sin(be + a) * r, z: P.z - Math.cos(be + a) * r });
  const suche = (n, f, ort) => { let best = null, bs = 1e9; for (let i = 0; i < n; i++) { const q = ort(i, i / n), s = f(q.x, q.z, i / n); if (s !== null && s < bs) { bs = s; best = q; } } return best; }, spirale = (von, bis, um = P) => (i, u) => { const r = von + (bis - von) * Math.sqrt(u), a = be + i * 2.399963; return { x: um.x + Math.sin(a) * r, z: um.z - Math.cos(a) * r }; };
  /** Rund um einen Punkt, möglichst in Richtung a0 (Kompass wie dreh: sin, cos) */
  const neben = (q, r0, a0, breit = 1.1) => suche(70, (x, z, u) => (tief(x, z) > 0.3 && !d.wasser ? null : !frei(x, z, R * 0.9) ? null : neigung(x, z) * 3 + u * 1.5), (i, u) => { const a = a0 + (i % 2 ? 1 : -1) * breit * u, r = r0 + R + 1 + 9 * ((i * 0.618) % 1) * (0.3 + u); return { x: q.x + Math.sin(a) * r, z: q.z + Math.cos(a) * r }; });
  switch (lage.art) {
    case 'mir': { const a = { vorn: 0, hinten: Math.PI, seite: 1.45, um: 0, oben: 0, drueber: 0 }[lage.wo] ?? 0, q = suche(40, (x, z, u) => (tief(x, z) > 0.5 || !frei(x, z, R * 0.8) ? null : u * 2 + neigung(x, z) * 2), (i, u) => vor(a + (i % 2 ? 1 : -1) * 0.9 * u, R + 3.2 + 9 * u)); return q; }
    case 'dreh': { const q = S.gemeint(null), o = q?.w || q?.b; if (!o) return vor(lage.a, 14); const dx = o.x - P.x, dz = o.z - P.z, a = Math.atan2(dx, -dz) + lage.a * 0.6, r = Math.hypot(dx, dz) + 2; return { x: P.x + Math.sin(a) * r, z: P.z - Math.cos(a) * r }; }
    // Weiter weg vom Spieler, irgendwo anders hin (k 0) oder dorthin, wohin er gerade schaut (k 2)
    case 'weiter': { const q = S.gemeint(null), o = q?.w || q?.b; if (!o || lage.k === 2) return suche(60, (x, z, u) => (tief(x, z) > 0.3 && !d.wasser ? null : !frei(x, z) ? null : u + neigung(x, z) * 2), (i, u) => vor((i % 2 ? 1 : -1) * 0.35 * u, R + 16 + 22 * u)); const dx = o.x - P.x, dz = o.z - P.z, l = Math.hypot(dx, dz) || 1, a0 = Math.atan2(dx, -dz), weit = l + Math.max(9, R * 1.8); return suche(90, (x, z, u) => (tief(x, z) > 0.3 && !d.wasser ? null : !frei(x, z) ? null : u * 2 + neigung(x, z) * 2), (i, u) => { const a = a0 + (i % 2 ? 1 : -1) * (lage.k ? 0.5 : 0.7 + 1.6 * u) * (lage.k ? u : 1), r = weit + 14 * u; return { x: P.x + Math.sin(a) * r, z: P.z - Math.cos(a) * r }; }); }
    case 'fern': return suche(160, (x, z, u) => (tief(x, z) > 0.1 || !frei(x, z) ? null : neigung(x, z) * 4 + Math.abs(u - 0.4)), (i, u) => vor((i % 2 ? 1 : -1) * 0.7 * u, 110 + 150 * ((i * 0.618) % 1)));
    case 'berg': return suche(420, (x, z) => { if (tief(x, z) > 0.02 || !frei(x, z)) return null; const n = neigung(x, z); return n > 0.7 ? null : -(h(x, z) - h(P.x, P.z)) + Math.hypot(x - P.x, z - P.z) * 0.07 + n * 14; }, spirale(12, 260));
    case 'wasser': { const q = suche(520, (x, z) => { const t = tief(x, z); return t < Math.min(3, 0.5 + R * 0.3) || !S.bauh.grund.frei(x, z, R) ? null : Math.hypot(x - P.x, z - P.z); }, spirale(6, 420)); if (!q) return null; const w = p.wasser(q.x, q.z); return { ...q, y: w.spiegel + 0.15 }; }
    case 'grund': { const q = suche(700, (x, z) => { const t = tief(x, z); return t < 5 + R * 0.8 || !S.bauh.grund.frei(x, z, R) ? null : Math.hypot(x - P.x, z - P.z) + neigung(x, z) * 60; }, spirale(10, 700)); if (!q) return null; return { ...q, y: p.wasser(q.x, q.z).grund - 0.1 }; }
    case 'ufer': return suche(620, (x, z) => { if (tief(x, z) > 0.02 || h(x, z) < sea + 0.4 || !frei(x, z)) return null; let nass = 0; for (let k = 0; k < 10; k++) if (tief(x + Math.sin(k * 0.628) * (R + 7), z + Math.cos(k * 0.628) * (R + 7)) > 0.25) nass++; return nass ? Math.hypot(x - P.x, z - P.z) + neigung(x, z) * 30 : null; }, spirale(8, 420));
    case 'luft': { const q = vor(0, 16 + R * 1.6); return { ...q, luft: klemm(6 + R * 1.2, 6, 40) }; }
    case 'wald': { const zahl = (x, z) => { let n = 0; for (let k = 0; k < 8; k++) if (p.tiles?.treeTop?.(x + Math.sin(k * 0.785) * (R + 5), z + Math.cos(k * 0.785) * (R + 5), 3) > h(x, z) + 2) n++; return n; }; return suche(160, (x, z) => (tief(x, z) > 0.02 || !frei(x, z) ? null : Math.hypot(x - P.x, z - P.z) * 0.02 + neigung(x, z) * 3 - zahl(x, z)), spirale(14, 170)); }
    case 'letzt': case 'ding': {
      const q = lage.art === 'letzt' ? S.gemeint(null) : S.gemeint(lage.was, true) || S.gemeint(lage.was), o = q?.w || q?.b; if (!o) { const f = lage.was && S.finde(lage.was); return f?.p ? neben(f.p, 6, Math.atan2(P.x - f.p.x, P.z - f.p.z), 3) : null; } if (lage.wo === 'oben') return { an: q }; const r = q.b ? q.b.R - 0.6 : q.w.h, zu = q.b ? q.b.d : Math.atan2(P.x - o.x, P.z - o.z); if (lage.wo === 'drueber') return { x: o.x, z: o.z, y: (o.y || h(o.x, o.z)) + r * 1.8 + 6, dreh: zu };
      const a = { vorn: 0, hinten: Math.PI, seite: 1.5708, um: 0.6 }[lage.wo] ?? 1.5708, s = neben(o, r, zu + a) || neben(o, r, zu - a) || neben(o, r, zu, 3.1); return s && { ...s, dreh: lage.wo === 'vorn' ? zu : undefined };
    }
    default: return null;
  }
}

/**
 * Ein Bachlauf: beginnt oberhalb des Spielers, folgt dem Gefälle, schlängelt, kommt an ihm vorbei und endet im nächsten Wasser oder in einem Teich.
 * @returns {{ P: number[][], teich: null|{x,z} }|null} Punkte alle drei Meter, flussab
 */
/** Ein Bach läuft nie gerade: Wo das Land flach ist, holt er weit aus, am Hang kaum. Wo etwas steht, bleibt er auf seiner Linie */
function schlaengle(P, h, frei, saat) {
  const n = P.length, g = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }; let Q = [], f = saat * 1.7; for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 2)], c = P[Math.min(n - 1, i + 2)], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1, fall = Math.max(0, (h(a[0], a[1]) - h(c[0], c[1])) / l), A = (2.4 + 4.6 * (1 - g(0.05, 0.24, fall))) * g(0, 9, i) * g(0, 7, n - 1 - i); f += 0.33 + 0.15 * Math.sin(i * 0.17 + saat); const e = A * (Math.sin(f) + 0.34 * Math.sin(f * 2.3 + 1)), x = P[i][0] - (dz / l) * e, z = P[i][1] + (dx / l) * e; Q.push(frei(x, z) ? [x, z] : P[i].slice()); }
  for (let k = 0; k < 2; k++) Q = Q.map((q, i) => (i && i < n - 1 ? [(Q[i - 1][0] + 2 * q[0] + Q[i + 1][0]) / 4, (Q[i - 1][1] + 2 * q[1] + Q[i + 1][1]) / 4] : q)); return Q.map((q) => q.map((c) => Math.round(c * 10) / 10));
}
export function bachlauf(S) {
  const p = S.place, A = S.app.player.pos, be = S.app.rig.bearing, h = (x, z) => p.h(x, z), W = (x, z) => p.wasser?.(x, z), frei = (x, z) => S.bauh.grund.frei(x, z, 3.5) && (!p.orte || p.orte.frei(x, z, 4)); let best = null, bs = -1e9;
  for (let v = 0; v < 26; v++) {
    const a0 = be + (v % 2 ? 1 : -1) * 0.24 * v, r0 = 45 + 12 * (v % 5); let x = A.x + Math.sin(a0) * r0, z = A.z - Math.cos(a0) * r0, y = h(x, z); if (y < h(A.x, A.z) - 4 || W(x, z) || !frei(x, z)) continue; const P = [[x, z]]; let a = Math.atan2(A.x - x, A.z - z), ende = null, eng = 1e9;
    for (let i = 0; i < 130; i++) { let ba = a, bq = 1e9; for (let k = -5; k <= 5; k++) { const w = a + k * 0.16, X = x + Math.sin(w) * 9, Z = z + Math.cos(w) * 9; if (!frei(X, Z) || Math.hypot(X - A.x, Z - A.z) < 5) continue; const zu = Math.atan2(A.x - X, A.z - Z), hin = i < 24 ? 0.5 * Math.abs(Math.atan2(Math.sin(zu - w), Math.cos(zu - w))) : 0, s = (h(X, Z) - y) * 0.9 + 0.12 * Math.abs(k) + hin - 0.14 * Math.sin(i * 0.31 + v) * k * 0.4; if (s < bq) { bq = s; ba = w; } } if (bq > 1e8) break; a = ba; x += Math.sin(a) * 3; z += Math.cos(a) * 3; const n = h(x, z); if (n > y + 1.4) break; y = Math.min(y, n); P.push([x, z]); eng = Math.min(eng, Math.hypot(x - A.x, z - A.z)); const w = W(x, z); if (w && w.spiegel - w.grund > 0.2) { ende = 'wasser'; break; } }
    if (P.length < 24) continue; const fall = h(P[0][0], P[0][1]) - y, s = Math.min(P.length, 110) * 0.1 + Math.min(14, fall) * 0.5 - Math.max(0, eng - 14) * 0.25 + (ende ? 6 : 0); if (s > bs) { bs = s; best = { P, saat: v, teich: ende ? null : { x, z } }; }
  }
  return best && { P: schlaengle(best.P, h, frei, best.saat), teich: best.teich };
}
export { TAU };
