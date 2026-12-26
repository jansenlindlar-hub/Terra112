// Der Plan der Höhle unter einer Region: vom Tor in der Klippe bis unter die Quelle und durch den alten Kanal zum Dorfbrunnen.
//
// Alles folgt aus dem Regionsplan. Die Lage der Kammern erzählt, was geschehen ist: Das Wasser kam einmal aus der Quellkammer durch das Schütz in den
// gemauerten Kanal. Beim Einsturz fiel die Decke vor das Schütz; seither sucht es sich den Weg durch den Sinterspalt ins Meer. Reine Rechnung.

/** @returns {object|null} Karstplan für unten/karst.js, dazu orte: benannte Stellen für Dinge, Licht und Geschichte */
export function hoehlenplan(p, h) {
  const { O } = p; if (!O.hoehle || !O.quelle || !O.dorf) return null; const T = O.hoehle, Q = O.quelle, D = O.dorf, s = Math.sin(T.dreh), c = Math.cos(T.dreh), misch = (a, b, t) => a + (b - a) * t, y0 = Math.max(1.4, h(T.x, T.z)), dx = Q.x - T.x, dz = Q.z - T.z, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, bei = (t, q) => [T.x + dx * t - uz * q, T.z + dz * t + ux * q], yq = Math.min(Q.y - 5, y0 + 4.2), yd = Math.max(0.6, D.y - 6.9);
  const K = [], G = [], rein = (id, x, z, y, art, r, H) => K.push([id, Number(x.toFixed(2)), Number(z.toFixed(2)), Number(y.toFixed(2)), art, r, H]);
  rein('tor', T.x - s * 7, T.z - c * 7, y0, 'gang', 2.7, 3.6); { const [x, z] = bei(0.3, 9); rein('schichten', x, z, y0 + 0.5, 'halle', 11, 10.5); } { const [x, z] = bei(0.5, -4); rein('gabel', x, z, y0 + 1.3, 'kammer', 5.4, 5.2); } { const [x, z] = bei(0.45, -27); rein('spalt', x, z, y0 - 0.2, 'halle', 8.6, 8.2); } { const [x, z] = bei(0.77, 3); rein('einsturz', x, z, misch(y0 + 1.3, yq, 0.6), 'halle', 11.5, 11); } rein('quellkammer', Q.x - ux * 3, Q.z - uz * 3, yq, 'halle', 9.4, 13);
  const E = K[4], mx = misch(E[1], D.x, 0.46), mz = misch(E[2], D.z, 0.46), L2 = Math.hypot(D.x - E[1], D.z - E[2]), nx = (D.z - E[2]) / L2, nz = -(D.x - E[1]) / L2, weg = (Q.x - mx) * nx + (Q.z - mz) * nz > 0 ? -1 : 1; rein('knick', mx + nx * weg * 11, mz + nz * weg * 11, misch(E[3], yd, 0.5), 'gang', 2.3, 3.2); // der gemauerte Kanal macht einen Bogen um die Quellkammer
  rein('schacht', D.x, D.z, yd, 'kammer', 2.6, 15);
  G.push(['tor', 'schichten', 2.3, 3.7, 0], ['schichten', 'gabel', 2.2, 3.6, 0], ['gabel', 'spalt', 1.8, 3.3, 0], ['gabel', 'einsturz', 2.4, 4.0, 0], ['einsturz', 'quellkammer', 2.6, 4.4, 0], ['einsturz', 'knick', 1.75, 3.0, 1], ['knick', 'schacht', 1.75, 3.0, 1]);
  return { seed: p.saat, K, G, spur: [], y0, yd, yq };
}
/** Trägt die feuchte Spur ein: an der rechten Wand der Gänge vom Tor bis zum Einsturz. N: Karstnetz aus dem Plan */
export function spurAn(N) {
  const S = []; for (const [a, b] of [['tor', 'schichten'], ['schichten', 'gabel'], ['gabel', 'einsturz'], ['einsturz', 'quellkammer']]) { const g = N.gang(a, b); if (!g) continue; const vor = g.a.id === a, n = 14; for (let i = 0; i <= n; i++) { const t = vor ? i / n : 1 - i / n, k = t * (g.P.length - 1), j = Math.min(g.P.length - 2, Math.floor(k)), f = k - j, p = g.P[j], q = g.P[j + 1], x = p[0] + (q[0] - p[0]) * f, z = p[1] + (q[1] - p[1]) * f, e = vor ? 1 : -1, dx = (q[0] - p[0]) * e, dz = (q[1] - p[1]) * e, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, o = {}; let w = 0.6; while (w < 14 && N.feldRoh(x + nx * w, z + nz * w, o).d > 0.25) w += 0.35; S.push([x + nx * w, z + nz * w, a === 'tor' ? 0.75 + 0.25 * (i / n) : 1]); } } N.spur = S; N.karst.spur = S.map((p) => p.map((v) => Number(v.toFixed(2)))); return N;
}
