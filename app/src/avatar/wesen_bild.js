// Vorschaubilder von Wesen, gerechnet ohne Grafikkarte: ein kleiner Zeichner mit Tiefenbild, gut für Menü und Steckbriefe.
// Er nimmt das Netz aus netzTeile() und malt es weich beleuchtet; die Augen bekommen Iris, Pupille, Sterne und Glanz Punkt für
// Punkt, nach derselben Rechnung wie im Spiel (wesen_haut.js). bild() läuft auch im Rechenfaden.

import { glatt, klemm, mix } from './wesen_geruest.js';
import { netzTeile } from './wesen_netz.js';
import './wesen_kleid.js';

const wurzel = (x) => Math.round(255 * klemm(x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055, 0, 1)), W0 = Math.sqrt;
/**
 * @param {object} plan  @param {object[]} kleider
 * @param {object} o { breite, hoehe (Bildpunkte), winkel (Grad, 0 von vorn), neigung (Grad), nah: 0 ganze Figur … 1 Porträt, fein: Dreiecke, pose, grund: [r,g,b] linear oder null (durchsichtig) }
 * @returns {{ breite, hoehe, daten: Uint8ClampedArray }} Bild in sRGB mit Deckkraft
 */
export function bild(plan, kleider = [], { breite = 180, hoehe = 180, winkel = 24, neigung = 9, nah = 0.35, fein = 3600, pose = 'steht', grund = null } = {}) {
  const T = netzTeile(plan, kleider, { pose, fein }), { position: P, normal: N, farben: F, index: I, G, ecken: E, feld, augen } = T, w = (winkel * Math.PI) / 180, n = (neigung * Math.PI) / 180, cw = Math.cos(w), sw = Math.sin(w), cn = Math.cos(n), sn = Math.sin(n), W = breite, H = hoehe, m = P.length / 3, S = new Float32Array(m * 3), M = new Float32Array(m * 3), haut = T.plan.haut, licht = haut.licht, A = T.plan.augen;
  // Ausschnitt: zwischen der ganzen Figur und ihrem Kopf (bei verschmolzenen Wesen: dem Rumpf). Dünne Spitzen dürfen aus dem Bild ragen.
  const ko = G.kopf.o, X = [], Y = []; let kx0 = 1e9, kx1 = -1e9, ky0 = 1e9, ky1 = -1e9; for (let i = 0; i < m; i++) {
    const a = i * 3, x = P[a], y = P[a + 1], z = P[a + 2], b = x * sw + z * cw, sx = x * cw - z * sw, sy = y * cn - b * sn; S[a] = sx; S[a + 1] = sy; S[a + 2] = y * sn + b * cn; const nq = N[a] * sw + N[a + 2] * cw; M[a] = N[a] * cw - N[a + 2] * sw; M[a + 1] = N[a + 1] * cn - nq * sn; M[a + 2] = N[a + 1] * sn + nq * cn;
    if (i % 3 === 0) { X.push(sx); Y.push(sy); } if (E[i * feld + 6] === ko && E[i * feld + 14] === 0) { if (sx < kx0) kx0 = sx; if (sx > kx1) kx1 = sx; if (sy < ky0) ky0 = sy; if (sy > ky1) ky1 = sy; }
  }
  X.sort((a, b) => a - b); Y.sort((a, b) => a - b); const q0 = Math.floor(X.length * 0.012), q1 = X.length - 1 - q0, gx = [X[q0], X[q1]], gy = [Y[q0], Y[q1]], mx = mix((gx[0] + gx[1]) / 2, (kx0 + kx1) / 2, nah), my = mix((gy[0] + gy[1]) / 2, (ky0 + ky1) / 2, nah), k = Math.min(W / (2 * mix((gx[1] - gx[0]) * 0.53, (kx1 - kx0) * 0.8, nah)), H / (2 * mix((gy[1] - gy[0]) * 0.55, (ky1 - ky0) * 0.75, nah)));
  for (let i = 0; i < m; i++) { S[i * 3] = W / 2 + (S[i * 3] - mx) * k; S[i * 3 + 1] = H / 2 - (S[i * 3 + 1] - my) * k; }
  const Z = new Float32Array(W * H).fill(-1e9), D = new Uint8ClampedArray(W * H * 4); if (grund) for (let i = 0; i < W * H; i++) { D[i * 4] = wurzel(grund[0]); D[i * 4 + 1] = wurzel(grund[1]); D[i * 4 + 2] = wurzel(grund[2]); D[i * 4 + 3] = 255; }
  const L = [-0.42, 0.72, 0.55], lh = Math.hypot(L[0], L[1], L[2] + 1), hx = L[0] / lh, hy = L[1] / lh, hz = (L[2] + 1) / lh, Ri = Math.sin(0.42 + 0.5 * A.iris), pux = mix(1, 1.45, A.schlitz), puy = mix(1, 0.46, A.schlitz);
  // Welche Fläche liegt vorn? Erst nur die Tiefe, gemalt wird danach jeder Punkt genau einmal.
  const vorn = new Int32Array(W * H).fill(-1); for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ax = S[a], ay = S[a + 1], bx = S[b], by = S[b + 1], cx = S[c], cy = S[c + 1], fl = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (fl < 1e-6 && fl > -1e-6) continue; const f = 1 / fl, x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy))), za = S[a + 2], zb = S[b + 2], zc = S[c + 2];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + 0.5, py = y + 0.5, u = ((bx - px) * (cy - py) - (by - py) * (cx - px)) * f; if (u < 0) continue; const v = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) * f; if (v < 0 || u + v > 1) continue; const z = za * u + zb * v + zc * (1 - u - v), o = y * W + x; if (z > Z[o]) { Z[o] = z; vorn[o] = t; } }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = y * W + x, t = vorn[o]; if (t < 0) continue; const ia = I[t], ib = I[t + 1], ic = I[t + 2], a = ia * 3, b = ib * 3, c = ic * 3, ax = S[a], ay = S[a + 1], bx = S[b], by = S[b + 1], cx = S[c], cy = S[c + 1], px = x + 0.5, py = y + 0.5, f = 1 / ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)), u = ((bx - px) * (cy - py) - (by - py) * (cx - px)) * f, v = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) * f, q = 1 - u - v;
    let vx = M[a] * u + M[b] * v + M[c] * q, vy = M[a + 1] * u + M[b + 1] * v + M[c + 1] * q, vz = M[a + 2] * u + M[b + 2] * v + M[c + 2] * q; const l = 1 / (W0(vx * vx + vy * vy + vz * vz) || 1); vx *= l; vy *= l; vz *= l; if (vz < 0) { vx = -vx; vy = -vy; vz = -vz; }
    let r = F[a] * u + F[b] * v + F[c] * q, g = F[a + 1] * u + F[b + 1] * v + F[c + 1] * q, bl = F[a + 2] * u + F[b + 2] * v + F[c + 2] * q, glanz = 0.16, hart = 14, eigen = 0, er = 0, eg = 0, eb = 0;
    if (E[ia * feld + 14] === 3) {
      const A0 = ia * feld, B0 = ib * feld, C0 = ic * feld; let da = E[A0 + 10] * u + E[B0 + 10] * v + E[C0 + 10] * q, db = E[A0 + 11] * u + E[B0 + 11] * v + E[C0 + 11] * q, dc = E[A0 + 12] * u + E[B0 + 12] * v + E[C0 + 12] * q; const ld = 1 / (W0(da * da + db * db + dc * dc) || 1); da *= ld; db *= ld; dc *= ld; const lid = Math.asin(klemm(db, -1, 1)), xx = Math.atan2(da, dc), of = W0(Math.max(0, 1 - (xx * xx) / 1.72)), oben = (1.02 - 0.6 * A.lid) * of, unten = -0.82 * of;
      if (lid > oben || lid < unten) { const s = 0.94 * glatt(0, 0.06, Math.max(lid - oben, unten - lid)); r = mix(haut.grund[0], haut.bauch[0], 0.25) * s; g = mix(haut.grund[1], haut.bauch[1], 0.25) * s; bl = mix(haut.grund[2], haut.bauch[2], 0.25) * s; }
      else {
        const i = Math.round(E[A0 + 13]) * 4, gx = augen[i], gy = augen[i + 1], gz = augen[i + 2], g1 = 1 / (W0(gx * gx + gz * gz) || 1), qx = (da * gz - dc * gx) * g1, qy = (db - gy * (da * gx + db * gy + dc * gz)) * g1, vor = da * gx + db * gy + dc * gz > 0, rr = vor ? W0(qx * qx + qy * qy) / Ri : 2, un = 0.5 - 0.5 * klemm(qy / Ri, -1, 1), pw = 0.36 * A.pup, pd = (Math.abs(qx / (pw * pux)) ** 2.5 + Math.abs(qy / (pw * puy)) ** 2.5) ** 0.4, pu = vor ? glatt(1.12, 0.84, pd) : 0, ir = glatt(1.05, 0.95, rr), an = Math.atan2(qy, qx), strahl = 0.75 + 0.35 * Math.sin(an * 23 + 2 * Math.sin(an * 7)), h = mix(0.06, 0.95, un * un * un) * strahl, ra = glatt(0.35, 1, rr), sch = 1 - 0.5 * glatt(-0.2, 0, Math.max(lid - oben, unten - lid));
        const fb = A.farbe, gd = A.grund, weiss = glatt(0.1, 0.3, gd[1]), mal = (e) => mix(gd[e], mix(mix(fb[e] * h, gd[e], ra), fb[e] * strahl * (1 - 0.75 * glatt(0.62, 1, rr)), weiss) + (1 - weiss) * fb[e] * 0.45 * un * un * Math.exp(-Math.abs(pd - 1.3) * 4), ir) * (1 - pu * 0.96) * sch; r = mal(0); g = mal(1); bl = mal(2); eigen = 0.35; glanz = 0; hart = 1;
        if (A.sterne > 0.05) { const sx = Math.floor(qx * 11 + 40), sy = Math.floor(qy * 11 + 40), z = Math.sin(sx * 127.1 + sy * 311.7) * 43758.5453, zf = z - Math.floor(z); if (zf > 0.55 && rr < 0.95) { const ex = qx * 11 + 40 - sx - 0.5, ey = qy * 11 + 40 - sy - 0.5, e = glatt(0.16 * zf, 0, W0(ex * ex + ey * ey)) * A.sterne * (1 - 0.75 * pu) * 0.7; er += e * 0.8; eg += e * 0.95; eb += e; } }
        const f1 = glatt(0.93, 0.975, vx * -0.24 + vy * 0.36 + vz * 0.9), f2 = glatt(0.985, 0.995, vx * 0.27 + vy * -0.2 + vz * 0.94); er += 0.95 * f1 + 0.3 * f2 * mix(licht[0], 1, 0.4); eg += 0.97 * f1 + 0.3 * f2 * mix(licht[1], 1, 0.4); eb += f1 + 0.3 * f2 * mix(licht[2], 1, 0.4);
      }
    }
    const nl = vx * L[0] + vy * L[1] + vz * L[2], d = 0.17 + 0.25 * (0.5 + 0.5 * vy) + 0.95 * Math.max(0, nl * 0.75 + 0.25) + eigen, hd = vx * hx + vy * hy + vz * hz, sp = glanz && hd > 0 ? glanz * hd ** hart : 0, e1 = 1 - vz, rand = e1 * e1 * e1 * 0.4; D[o * 4] = wurzel(r * d + sp + er + rand * mix(licht[0], 1, 0.4)); D[o * 4 + 1] = wurzel(g * d + sp + eg + rand * mix(licht[1], 1, 0.4)); D[o * 4 + 2] = wurzel(bl * d + sp + eb + rand * mix(licht[2], 1, 0.4)); D[o * 4 + 3] = 255;
  }
  return { breite: W, hoehe: H, daten: D };
}
/** Dasselbe als Bildadresse für ein Menü: größer gerechnet, weich verkleinert */
export function bildAdresse(plan, kleider = [], o = {}) { const b = o.breite || 180, h = o.hoehe || 180, f = o.schaerfe || 1.6, bb = Math.round(b * f), hh = Math.round(h * f), B = bild(plan, kleider, { ...o, breite: bb, hoehe: hh }), c = document.createElement('canvas'), d = document.createElement('canvas'); c.width = bb; c.height = hh; c.getContext('2d').putImageData(new ImageData(B.daten, bb, hh), 0, 0); d.width = b; d.height = h; const x = d.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, b, h); return d.toDataURL('image/webp', 0.9); }
