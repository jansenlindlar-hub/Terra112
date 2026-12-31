// Die großen Monde: Io, Europa, Ganymed und Kallisto bei Jupiter, Titan bei Saturn – wo sie gerade stehen.
//
// Jupitermonde: mittlere Längen und die vier größten Störungen (Resonanz Io–Europa–Ganymed, Bahnform von
// Ganymed und Kallisto) nach dem vereinfachten Verfahren in J. Meeus, "Astronomical Algorithms", Kap. 44 –
// dort von der Erde aus gezählt, hier auf feste Längen im Raum umgestellt. Die Bahnen liegen in Jupiters
// Äquatorebene (echte Abweichung unter einem halben Grad).
// Titan: mittlere Bahnelemente des JPL (Epoche J2000, bezogen auf die Laplace-Ebene nahe Saturns Äquator) mit
// Mittelpunktsgleichung der leicht elliptischen Bahn (e = 0,0288), Apsiden- und Knotenlauf.
//
// Geprüft (tools/test/space/moons.mjs): Meeus' Rechenbeispiel vom 16.12.1992; der Morgen des 3.9.2009, an dem
// Jupiter von der Erde aus ohne Monde zu sehen war; die Hubble-Aufnahme vom 24.2.2009 mit Titan vor Saturn;
// die Schattendurchgänge Titans im Sommer 2025; und für alle fünf: der Nullmeridian der IAU zeigt zum Planeten.
//
// Ohne three.js – läuft auch in Node. Ergebnis: Ort relativ zum Planeten in Metern, Ekliptik J2000.

import { bodyAxes, daysSinceJ2000 } from './orientation.js';
import { eqToEcl } from './ephemeris.js';

const RAD = Math.PI / 180;
/** Längeneinheit der Jupitermond-Bahnen bei Meeus (Jupiters Äquatorradius, wie er zu den großen Halbachsen passt). */
const RJ = 7.142e7;
export const MOON_PARENT = { io: 'jupiter', europa: 'jupiter', ganymede: 'jupiter', callisto: 'jupiter', titan: 'saturn' };
/** Mittlere Bahnradien in Metern (für Bahnlinien und Maßstab). */
export const MOON_ORBIT = { io: 5.9057 * RJ, europa: 9.3966 * RJ, ganymede: 14.9883 * RJ, callisto: 26.3627 * RJ, titan: 1.22187e9 };
/** Siderische Umlaufzeiten in Tagen. */
export const MOON_PERIOD = { io: 360 / 203.4889556, europa: 360 / 101.3747245, ganymede: 360 / 50.317609, callisto: 360 / 21.571071, titan: 360 / 22.5769768 };

const INDEX = { io: 0, europa: 1, ganymede: 2, callisto: 3 };
const pole = [0, 0, 1], axes = { pole: [0, 0, 1], pm: [1, 0, 0], east: [0, 1, 0] };

/** Länge [°] in der Äquatorebene (ab Frühlingspunkt J2000) und Abstand [Jupiterradien] der vier Jupitermonde. */
function galilean(d, i) {
  const l1 = 18.1569 + 203.4889556 * d, l2 = 212.764 + 101.3747245 * d, l3 = 220.0676 + 50.317609 * d, l4 = 79.1592 + 21.571071 * d;
  if (i === 0) { const a = 2 * (l1 - l2) * RAD; return [l1 + 0.473 * Math.sin(a), 5.9057 - 0.0244 * Math.cos(a)]; }
  if (i === 1) { const a = 2 * (l2 - l3) * RAD; return [l2 + 1.065 * Math.sin(a), 9.3966 - 0.0882 * Math.cos(a)]; }
  if (i === 2) { const G = (331.18 + 50.310482 * d) * RAD; return [l3 + 0.165 * Math.sin(G), 14.9883 - 0.0216 * Math.cos(G)]; }
  const H = (87.45 + 21.569231 * d) * RAD; return [l4 + 0.843 * Math.sin(H), 26.3627 - 0.1939 * Math.cos(H)];
}

/**
 * Ort eines großen Mondes relativ zu seinem Planeten.
 * @param {string} key io | europa | ganymede | callisto | titan
 * @param {number} ms Zeitpunkt (Unix-Millisekunden)
 * @returns {number[]|null} [x, y, z] in Metern, Ekliptik J2000
 */
export function moonPosition(key, ms, out = [0, 0, 0]) {
  const d = daysSinceJ2000(ms);
  if (key === 'titan') {
    // mittlere Bahnelemente (JPL, Epoche J2000) in der Laplace-Ebene, die fast Saturns Äquator ist:
    // mittlere Länge ab dem Knoten dieser Ebene auf dem Himmelsäquator, Apsiden- und Knotenlauf, Mittelpunktsgleichung
    const e = 0.0288, lam = 11.902 + 22.5769768 * d, peri = 208.592 + 0.0014011 * d, node = (28.06 - 0.001434 * d) * RAD, inc = 0.349 * RAD;
    const M = (lam - peri) * RAD, eq = 2 * e * Math.sin(M) + 1.25 * e * e * Math.sin(2 * M);
    const r = 1.22187e9 * (1 - e * e) / (1 + e * Math.cos(M + eq)), u = lam * RAD + eq - node;
    // im System der Ebene: x zum Knoten der Bahn, z zum Pol der Ebene
    const xo = r * Math.cos(u), yo = r * Math.sin(u) * Math.cos(inc), zo = r * Math.sin(u) * Math.sin(inc);
    const xl = xo * Math.cos(node) - yo * Math.sin(node), yl = xo * Math.sin(node) + yo * Math.cos(node);
    const a0 = 36.47 * RAD, d0 = 83.94 * RAD;                                             // Pol der Laplace-Ebene
    const px = Math.cos(d0) * Math.cos(a0), py = Math.cos(d0) * Math.sin(a0), pz = Math.sin(d0), qx = -Math.sin(a0), qy = Math.cos(a0);
    const nx = -pz * qy, ny = pz * qx, nz = px * qy - py * qx;                            // Pol × Knoten
    return eqToEcl(xl * qx + yl * nx + zo * px, xl * qy + yl * ny + zo * py, yl * nz + zo * pz, out);
  }
  const i = INDEX[key];
  if (i === undefined) return null;
  const [l, r] = galilean(d, i);
  // Jupiters Äquatorebene: aufsteigender Knoten auf der Ekliptik und die Richtung 90° weiter
  const p = bodyAxes('jupiter', ms, axes).pole;
  eqToEcl(p[0], p[1], p[2], pole);
  const h = Math.hypot(pole[0], pole[1]) || 1, nx = -pole[1] / h, ny = pole[0] / h;
  const mx = -pole[2] * ny, my = pole[2] * nx, mz = pole[0] * ny - pole[1] * nx;      // Pol × Knoten
  const th = l * RAD - Math.atan2(ny, nx), c = Math.cos(th), s = Math.sin(th), R = r * RJ;
  out[0] = R * (nx * c + mx * s); out[1] = R * (ny * c + my * s); out[2] = R * mz * s;
  return out;
}
