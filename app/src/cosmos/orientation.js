// Wie die Himmelskörper im Raum liegen und sich drehen – nach dem Rotationsmodell der IAU
// (Arbeitsgruppe für kartografische Koordinaten und Rotationselemente, Archinal et al.):
// Richtung des Nordpols (Rektaszension α0, Deklination δ0, J2000) und Stellung des Nullmeridians
// W = W0 + Ẇ·d (d = Tage seit J2000). Daraus folgen Achsneigung, Jahreszeiten, Ringöffnung und
// Rotationsdauer von selbst. Geprüft gegen bekannte Ereignisse (tools/test/space/orientation.mjs):
// Saturns Ringkantenstellung, Tagundnachtgleichen von Mars und Uranus, Neigung der Sonnenachse,
// Libration des Mondes.
//
// Ohne three.js – läuft auch in Node. Vektoren: äquatorial J2000 [x zum Frühlingspunkt, z zum Himmelsnordpol].

const RAD = Math.PI / 180;

// [α0, α0/Jahrhundert, δ0, δ0/Jahrhundert, W0, Ẇ/Tag]
const ELEMENTS = {
  sun: [286.13, 0, 63.87, 0, 84.176, 14.1844],
  mercury: [281.0103, -0.0328, 61.4155, -0.0049, 329.5988, 6.1385108],
  venus: [272.76, 0, 67.16, 0, 160.20, -1.4813688],              // dreht rückwärts
  mars: [317.68143, -0.1061, 52.8865, -0.0609, 176.63, 350.89198226],
  jupiter: [268.056595, -0.006499, 64.495303, 0.002413, 284.95, 870.536],
  saturn: [40.589, -0.036, 83.537, -0.004, 38.9, 810.7939024],
  uranus: [257.311, 0, -15.175, 0, 203.81, -501.1600928],        // liegt auf der Seite
  neptune: [299.36, 0, 43.46, 0, 253.18, 536.3128492],
  // große Monde: gebunden – der Nullmeridian zeigt im Mittel zum Planeten (Hauptglieder der IAU-Reihen)
  io: [268.05, -0.009, 64.5, 0.003, 200.39, 203.4889538],
  europa: [268.08, -0.009, 64.51, 0.003, 36.022, 101.3747235],
  ganymede: [268.2, -0.009, 64.57, 0.003, 44.064, 50.3176081],
  callisto: [268.72, -0.009, 64.83, 0.003, 259.51, 21.5710715],
  titan: [39.4827, 0, 83.4279, 0, 186.5855, 22.5769768],
};

/** Tage seit J2000 (wie in ephemeris.js gerechnet). */
export const daysSinceJ2000 = (ms) => ms / 86400000 + 2440587.5 - 2451545.0;

/**
 * Pol und Nullmeridian eines Körpers.
 * @returns {{ pole: number[], pm: number[], east: number[] }} Einheitsvektoren (äquatorial J2000):
 *   pole = Nordpol (körperfest y), pm = Äquatorpunkt bei 0° Länge (z), east = bei 90° Ost (x)
 */
export function bodyAxes(key, ms, out = { pole: [0, 0, 1], pm: [1, 0, 0], east: [0, 1, 0] }) {
  const d = daysSinceJ2000(ms), T = d / 36525;
  let a0, d0, W;
  if (key === 'moon') {
    // Mond: die größten Glieder der IAU-Reihe (Knotenlauf, Monatsbewegung) – reicht für die echte Libration
    const E1 = (125.045 - 0.0529921 * d) * RAD, E2 = (250.089 - 0.1059842 * d) * RAD, E3 = (260.008 + 13.0120009 * d) * RAD, E4 = (176.625 + 13.3407154 * d) * RAD;
    a0 = 269.9949 + 0.0031 * T - 3.8787 * Math.sin(E1) - 0.1204 * Math.sin(E2) + 0.07 * Math.sin(E3) - 0.0172 * Math.sin(E4);
    d0 = 66.5392 + 0.013 * T + 1.5419 * Math.cos(E1) + 0.0239 * Math.cos(E2) - 0.0278 * Math.cos(E3) + 0.0068 * Math.cos(E4);
    W = 38.3213 + 13.17635815 * d - 1.4e-12 * d * d + 3.561 * Math.sin(E1) + 0.1208 * Math.sin(E2) - 0.0642 * Math.sin(E3) + 0.0158 * Math.sin(E4);
  } else {
    const e = ELEMENTS[key];
    if (!e) return null;
    a0 = e[0] + e[1] * T; d0 = e[2] + e[3] * T; W = e[4] + e[5] * d;
    if (key === 'neptune') { const N = (357.85 + 52.316 * T) * RAD; a0 += 0.7 * Math.sin(N); d0 -= 0.51 * Math.cos(N); W -= 0.48 * Math.sin(N); }
  }
  a0 *= RAD; d0 *= RAD; W = ((W % 360) + 360) % 360 * RAD;
  const p = out.pole, m = out.pm, x = out.east;
  p[0] = Math.cos(d0) * Math.cos(a0); p[1] = Math.cos(d0) * Math.sin(a0); p[2] = Math.sin(d0);
  // Knoten des Körperäquators auf dem Himmelsäquator, und senkrecht dazu im Körperäquator
  const qx = -Math.sin(a0), qy = Math.cos(a0);
  const nx = p[1] * 0 - p[2] * qy, ny = p[2] * qx - p[0] * 0, nz = p[0] * qy - p[1] * qx;      // pole × q
  const c = Math.cos(W), s = Math.sin(W);
  m[0] = qx * c + nx * s; m[1] = qy * c + ny * s; m[2] = nz * s;
  x[0] = p[1] * m[2] - p[2] * m[1]; x[1] = p[2] * m[0] - p[0] * m[2]; x[2] = p[0] * m[1] - p[1] * m[0];       // pole × pm
  return out;
}

/** Breite und Länge [°] des Punktes eines Körpers, über dem die Richtung dir (äquatorial) im Zenit steht. */
export function subPoint(key, ms, dir) {
  const a = bodyAxes(key, ms);
  const l = Math.hypot(dir[0], dir[1], dir[2]);
  const y = (dir[0] * a.pole[0] + dir[1] * a.pole[1] + dir[2] * a.pole[2]) / l;
  const z = (dir[0] * a.pm[0] + dir[1] * a.pm[1] + dir[2] * a.pm[2]) / l, x = (dir[0] * a.east[0] + dir[1] * a.east[1] + dir[2] * a.east[2]) / l;
  return { lat: Math.asin(Math.max(-1, Math.min(1, y))) / RAD, lon: Math.atan2(x, z) / RAD };
}

/** Siderische Rotationsdauer in Stunden (negativ: rückläufig). */
export const rotationHours = (key) => (key === 'moon' ? 24 * 360 / 13.17635815 : ELEMENTS[key] ? 24 * 360 / ELEMENTS[key][5] : null);
