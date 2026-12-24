// Was GENESIS im Labor am Quelltext dieser App gefunden hat (tools/evolve/umbau.mjs). Nicht von Hand geschrieben.
// Jede Änderung trägt ihren Beleg: gemessener Gewinn, Sicherheit (t) und Zahl der Vergleiche.
export default {
 "v": 1,
 "bilanz": {
  "app": {
   "gewinn": 0.09601370734777792,
   "t": 5.760212453287801,
   "n": 280,
   "art": "zeit"
  }
 },
 "versucht": 142,
 "stufen": {
  "nicht schneller": 99,
  "gewonnen": 1,
  "findet nicht mehr": 28,
  "nicht bestätigt": 2,
  "andere Werke bei neuen Aufgaben": 2,
  "ohne Wirkung": 10
 },
 "fest": [
  {
   "id": "1iy3via1lwv",
   "ziel": "app",
   "path": "src/data/build/props.js",
   "wo": "4 Module",
   "was": "Regel hypot an 39 Stellen",
   "stellen": 9,
   "bund": 4,
   "art": "zeit",
   "grund": "gleiche Stadt, weniger Zeit",
   "gewinn": 0.0885,
   "t": 2.5,
   "n": 88,
   "alt": "Math.hypot(d[i] - x, d[i + 1] - z)",
   "neu": "Math.sqrt((d[i] - x) * (d[i] - x) + (d[i + 1] - z) * (d[i + 1] - z))",
   "teile": [
    {
     "p": 6391,
     "v": " + 1] - z) < r + 1.2 && ",
     "a": "Math.hypot(d[i] - x, d[i + 1] - z)",
     "n": " < r + 1.15) return true",
     "t": "Math.sqrt((d[i] - x) * (d[i] - x) + (d[i + 1] - z) * (d[i + 1] - z))"
    },
    {
     "p": 5738,
     "v": "hen\n        const gap = ",
     "a": "Math.hypot(x - x0 - ex * t, z - z0 - ez * t)",
     "n": " - (cls === LANE_WALK ? ",
     "t": "Math.sqrt((x - x0 - ex * t) * (x - x0 - ex * t) + (z - z0 - ez * t) * (z - z0 - ez * t))"
    },
    {
     "p": 32077,
     "v": "if (inst[i] === type && ",
     "a": "Math.hypot(inst[i + 1] - x, inst[i + 3] - z)",
     "n": " < r) return true;\n  ret",
     "t": "Math.sqrt((inst[i + 1] - x) * (inst[i + 1] - x) + (inst[i + 3] - z) * (inst[i + 3] - z))"
    },
    {
     "p": 7545,
     "v": "ced.length; i += 3) if (",
     "a": "Math.hypot(placed[i] - x, placed[i + 1] - z)",
     "n": " < placed[i + 2] + r) re",
     "t": "Math.sqrt((placed[i] - x) * (placed[i] - x) + (placed[i + 1] - z) * (placed[i + 1] - z))"
    },
    {
     "p": 23102,
     "v": " (i + 1) % m; around += ",
     "a": "Math.hypot(ring[j * 2] - ring[i * 2], ring[j * 2 + 1] - ring[i * 2 + 1])",
     "n": " * k; }\n        const ha",
     "t": "Math.sqrt((ring[j * 2] - ring[i * 2]) * (ring[j * 2] - ring[i * 2]) + (ring[j * 2 + 1] - ring[i * 2 + 1]) * (ring[j * 2 + 1] - ring[i * 2 + 1]))"
    },
    {
     "p": 23434,
     "v": " 2 + 1] * k - z0, len = ",
     "a": "Math.hypot(ex, ez)",
     "n": ";\n          if (len < 0.",
     "t": "Math.sqrt(ex * ex + ez * ez)"
    },
    {
     "p": 29326,
     "v": " + 3] - p[a + 1], len = ",
     "a": "Math.hypot(ex, ez)",
     "n": " || 1;\n        run -= le",
     "t": "Math.sqrt(ex * ex + ez * ez)"
    },
    {
     "p": 31098,
     "v": " + 3] - p[a + 1], len = ",
     "a": "Math.hypot(ex, ez)",
     "n": " || 1;\n        run -= le",
     "t": "Math.sqrt(ex * ex + ez * ez)"
    },
    {
     "p": 17963,
     "v": "= T || seen.some((q) => ",
     "a": "Math.hypot(q[0] - x, q[1] - z)",
     "n": " < 30)) continue;\n      ",
     "t": "Math.sqrt((q[0] - x) * (q[0] - x) + (q[1] - z) * (q[1] - z))"
    }
   ]
  },
  {
   "id": "1iy3via1lwv",
   "ziel": "app",
   "path": "src/data/build/streets.js",
   "wo": "4 Module",
   "was": "Regel hypot an 39 Stellen",
   "stellen": 13,
   "bund": 4,
   "art": "zeit",
   "grund": "gleiche Stadt, weniger Zeit",
   "gewinn": 0.0885,
   "t": 2.5,
   "n": 88,
   "alt": "Math.hypot(x - x0 - ex * t, z - z0 - ez * t)",
   "neu": "Math.sqrt((x - x0 - ex * t) * (x - x0 - ex * t) + (z - z0 - ez * t) * (z - z0 - ez * t))",
   "teile": [
    {
     "p": 13274,
     "v": "05) continue;\n      if (",
     "a": "Math.hypot(x - x0 - ex * t, z - z0 - ez * t)",
     "n": " > decks[i + 6] + 0.3) c",
     "t": "Math.sqrt((x - x0 - ex * t) * (x - x0 - ex * t) + (z - z0 - ez * t) * (z - z0 - ez * t))"
    },
    {
     "p": 8168,
     "v": " 1 : t;\n      const d = ",
     "a": "Math.hypot(x - ax - ex * t, z - az - ez * t)",
     "n": ";\n      if (d < best) { ",
     "t": "Math.sqrt((x - ax - ex * t) * (x - ax - ex * t) + (z - az - ez * t) * (z - az - ez * t))"
    },
    {
     "p": 7594,
     "v": " 1] - y) * k; const l = ",
     "a": "Math.hypot(dx, dz)",
     "n": ";\n          if (l < 0.5)",
     "t": "Math.sqrt(dx * dx + dz * dz)"
    },
    {
     "p": 22228,
     "v": "{\n          const seg = ",
     "a": "Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1])",
     "n": ";\n          acc += seg;\n",
     "t": "Math.sqrt((pts[i] - pts[i - 2]) * (pts[i] - pts[i - 2]) + (pts[i + 1] - pts[i - 1]) * (pts[i + 1] - pts[i - 1]))"
    },
    {
     "p": 25573,
     "v": "s[a * 2 + 1]; const l = ",
     "a": "Math.hypot(dx, dz)",
     "n": " || 1; dx /= l; dz /= l;",
     "t": "Math.sqrt(dx * dx + dz * dz)"
    },
    {
     "p": 26427,
     "v": "= pts[i * 2 + 1], seg = ",
     "a": "Math.hypot(x1 - x0, z1 - z0)",
     "n": " || 1;\n        const dx ",
     "t": "Math.sqrt((x1 - x0) * (x1 - x0) + (z1 - z0) * (z1 - z0))"
    },
    {
     "p": 26824,
     "v": "z = z1 - az; const el = ",
     "a": "Math.hypot(ex, ez)",
     "n": " || 1; ex /= el; ez /= e",
     "t": "Math.sqrt(ex * ex + ez * ez)"
    },
    {
     "p": 34609,
     "v": " = z - r.pz; const sl = ",
     "a": "Math.hypot(sx2, sz2)",
     "n": ";\n            // liegt d",
     "t": "Math.sqrt(sx2 * sx2 + sz2 * sz2)"
    },
    {
     "p": 4229,
     "v": "a + 1];\n      const l = ",
     "a": "Math.hypot(dx, dz)",
     "n": " || 1; dx /= l; dz /= l;",
     "t": "Math.sqrt(dx * dx + dz * dz)"
    },
    {
     "p": 4297,
     "v": "     if (i > 0) dist += ",
     "a": "Math.hypot(x - pts[i - 2], z - pts[i - 1])",
     "n": ";\n      if (!inside) { p",
     "t": "Math.sqrt((x - pts[i - 2]) * (x - pts[i - 2]) + (z - pts[i - 1]) * (z - pts[i - 1]))"
    },
    {
     "p": 5658,
     "v": "3] * k;\n      const l = ",
     "a": "Math.hypot(x1 - x0, z1 - z0)",
     "n": ", steps = Math.max(1, Ma",
     "t": "Math.sqrt((x1 - x0) * (x1 - x0) + (z1 - z0) * (z1 - z0))"
    },
    {
     "p": 10001,
     "v": "s[a * 2 + 1]; const l = ",
     "a": "Math.hypot(dx, dz)",
     "n": " || 1; dx /= l; dz /= l;",
     "t": "Math.sqrt(dx * dx + dz * dz)"
    },
    {
     "p": 12395,
     "v": "s[a * 2 + 1]; const l = ",
     "a": "Math.hypot(dx, dz)",
     "n": " || 1; dx /= l; dz /= l;",
     "t": "Math.sqrt(dx * dx + dz * dz)"
    }
   ]
  },
  {
   "id": "1iy3via1lwv",
   "ziel": "app",
   "path": "src/data/build/structures.js",
   "wo": "4 Module",
   "was": "Regel hypot an 39 Stellen",
   "stellen": 16,
   "bund": 4,
   "art": "zeit",
   "grund": "gleiche Stadt, weniger Zeit",
   "gewinn": 0.0885,
   "t": 2.5,
   "n": 88,
   "alt": "Math.hypot(ax, az)",
   "neu": "Math.sqrt(ax * ax + az * az)",
   "teile": [
    {
     "p": 16041,
     "v": "[c + 1];\n    const la = ",
     "a": "Math.hypot(ax, az)",
     "n": " || 1, lb = Math.hypot(b",
     "t": "Math.sqrt(ax * ax + az * az)"
    },
    {
     "p": 16071,
     "v": "ypot(ax, az) || 1, lb = ",
     "a": "Math.hypot(bx, bz)",
     "n": " || 1;\n    ax /= la; az ",
     "t": "Math.sqrt(bx * bx + bz * bz)"
    },
    {
     "p": 16470,
     "v": "= n1z + n2z; const ml = ",
     "a": "Math.hypot(mx, mz)",
     "n": " || 1;\n      ox = (mx / ",
     "t": "Math.sqrt(mx * mx + mz * mz)"
    },
    {
     "p": 16772,
     "v": "d1), Math.abs(d2)), l = ",
     "a": "Math.hypot(ox, oz)",
     "n": ";\n      if (l > lim && l",
     "t": "Math.sqrt(ox * ox + oz * oz)"
    },
    {
     "p": 12207,
     "v": " - uy * vx;\n  let len = ",
     "a": "Math.hypot(nx, ny, nz)",
     "n": ";\n  if (len < 1e-7) {\n  ",
     "t": "Math.sqrt(nx * nx + ny * ny + nz * nz)"
    },
    {
     "p": 12544,
     "v": "vy - wy * vx;\n    len = ",
     "a": "Math.hypot(nx, ny, nz)",
     "n": ";\n    if (len < 1e-7) re",
     "t": "Math.sqrt(nx * nx + ny * ny + nz * nz)"
    },
    {
     "p": 18688,
     "v": "[c + 1];\n    const la = ",
     "a": "Math.hypot(ax, az)",
     "n": ", lb = Math.hypot(bx, bz",
     "t": "Math.sqrt(ax * ax + az * az)"
    },
    {
     "p": 18713,
     "v": "ath.hypot(ax, az), lb = ",
     "a": "Math.hypot(bx, bz)",
     "n": ";\n    if (la < 0.05 || l",
     "t": "Math.sqrt(bx * bx + bz * bz)"
    },
    {
     "p": 18102,
     "v": " ? 1 : t;\n    const d = ",
     "a": "Math.hypot(px - b[j] - ex * t, pz - b[j + 1] - ez * t)",
     "n": ";\n    if (d < best) best",
     "t": "Math.sqrt((px - b[j] - ex * t) * (px - b[j] - ex * t) + (pz - b[j + 1] - ez * t) * (pz - b[j + 1] - ez * t))"
    },
    {
     "p": 20615,
     "v": "x0, dz = z1 - z0, len = ",
     "a": "Math.hypot(dx, dz)",
     "n": " || 1e-6;\n  return { x0,",
     "t": "Math.sqrt(dx * dx + dz * dz)"
    },
    {
     "p": 5713,
     "v": "x0, dz = z1 - z0, len = ",
     "a": "Math.hypot(dx, dz)",
     "n": ";\n    if (len < 0.08) co",
     "t": "Math.sqrt(dx * dx + dz * dz)"
    },
    {
     "p": 10463,
     "v": ", ez = q[1] - p[1], l = ",
     "a": "Math.hypot(ex, ez)",
     "n": " || 1;\n    let nx = ez /",
     "t": "Math.sqrt(ex * ex + ez * ez)"
    },
    {
     "p": 13416,
     "v": " uy * vx;\n  const len = ",
     "a": "Math.hypot(nx, ny, nz)",
     "n": ";\n  if (len < 1e-7) retu",
     "t": "Math.sqrt(nx * nx + ny * ny + nz * nz)"
    },
    {
     "p": 36123,
     "v": "inue;\n        const l = ",
     "a": "Math.hypot(outer[((i + 1) % n) * 2] - outer[i * 2], outer[((i + 1) % n) * 2 + 1] - outer[i * 2 + 1])",
     "n": ";\n        if (l > ll1) {",
     "t": "((ha, hb) => Math.sqrt(ha * ha + hb * hb))(outer[((i + 1) % n) * 2] - outer[i * 2], outer[((i + 1) % n) * 2 + 1] - outer[i * 2 + 1])"
    },
    {
     "p": 42833,
     "v": "- outer[i * 2 + 1], l = ",
     "a": "Math.hypot(ex, ez)",
     "n": ";\n          if (l > best",
     "t": "Math.sqrt(ex * ex + ez * ez)"
    },
    {
     "p": 7230,
     "v": "x0, dz = z1 - z0, len = ",
     "a": "Math.hypot(dx, dz)",
     "n": ";\n    if (len < 0.08) co",
     "t": "Math.sqrt(dx * dx + dz * dz)"
    }
   ]
  },
  {
   "id": "1iy3via1lwv",
   "ziel": "app",
   "path": "src/data/build/signs.js",
   "wo": "4 Module",
   "was": "Regel hypot an 39 Stellen",
   "stellen": 1,
   "bund": 4,
   "art": "zeit",
   "grund": "gleiche Stadt, weniger Zeit",
   "gewinn": 0.0885,
   "t": 2.5,
   "n": 88,
   "alt": "Math.hypot(x - ax - ex * t, z - az - ez * t)",
   "neu": "Math.sqrt((x - ax - ex * t) * (x - ax - ex * t) + (z - az - ez * t) * (z - az - ez * t))",
   "teile": [
    {
     "p": 11037,
     "v": " 1 : t;\n      const d = ",
     "a": "Math.hypot(x - ax - ex * t, z - az - ez * t)",
     "n": ";\n      if (d > R) conti",
     "t": "Math.sqrt((x - ax - ex * t) * (x - ax - ex * t) + (z - az - ez * t) * (z - az - ez * t))"
    }
   ]
  }
 ]
};
