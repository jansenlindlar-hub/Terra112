// Der Boden, den man sieht: dieselben Dreiecke, die die feinste Kachel zeichnet (genesis/terrain.js).
//
// Gerechnet wird das Land aus einer glatten Formel, gezeichnet als Dreiecke von einem Meter. An Kanten – Bauplätze, Uferlinien, Grate – liegen beide bis zu
// zwei Handbreit auseinander, und die Füße steckten im Gras. Hier zählt, was gezeichnet ist. Die Höhen der Ecken werden je Feld gemerkt.

const FELD = 32768;
/** @param {(x: number, z: number) => number} h Höhe aus der Formel @param {() => any} stand ändert sich, sobald sich das Land ändert */
export function sichtboden(h, stand) {
  const M = new Map(); let war = null; return (x, z) => {
    const s = stand(); if (s !== war) { M.clear(); war = s; } const i = Math.floor(x), j = Math.floor(z), k = (i + FELD) * 65536 + j + FELD; let q = M.get(k); if (!q) { if (M.size > 3000) M.clear(); q = [h(i, j), h(i + 1, j), h(i, j + 1), h(i + 1, j + 1)]; M.set(k, q); }
    const u = x - i, v = z - j, [a, b, c, d] = q; if ((i + j) & 1) return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v); return u > v ? a + (b - a) * u + (d - b) * v : a + (d - c) * u + (c - a) * v;
  };
}

/** Grundantworten einer eigenen Welt auf Decke, Abstand und Sicht: Gelände, Stämme und Steine, Klotzhäuser */
export function grundwelt(C, { boden, flora, orte, dorf }) {
  const P = { x: 0, z: 0 };
  C.decke = (x, z, min) => dorf.decke?.(x, z, min) ?? Infinity;
  C.abstand = (x, y, z, weit) => {
    // Gelände: Der senkrechte Abstand, durch die Steigung geteilt, ist nie zu groß
    const g = boden(x, z), e = Math.min(1, weit), s = Math.max(Math.abs(boden(x + e, z) - g), Math.abs(boden(x - e, z) - g), Math.abs(boden(x, z + e) - g), Math.abs(boden(x, z - e) - g)) / Math.max(1e-3, e); let d = Math.min(weit, (y - g) / Math.sqrt(1 + s * s * 1.6)); if (d <= 0) return 0;
    d = Math.min(d, flora.abstand?.(x, y, z, d) ?? d, orte.abstand?.(x, y, z, d) ?? d); if (d > 0 && dorf.abstand) d = Math.min(d, dorf.abstand(x, y, z, d)); void P; return Math.max(0, d);
  };
  C.strahl = (a, b) => { const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); if (L < 1e-6) return 1; let s = 0; for (let k = 0; k < 60 && s < L; k++) { const u = s / L, d = C._grundabstand(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, a.z + (b.z - a.z) * u, 5); if (d < 0.01) return u; s += Math.max(0.03, d); } return 1; };
  C._grundabstand = C.abstand; return C;
}
