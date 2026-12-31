// Modelle – alles, was TERRA aus den Messwerten RECHNET (und darum nie "gemessen" nennt).
// Jede Formel mit Quelle. Reine Mathematik, ohne three.js: läuft im Browser, im Worker und im Test.
//
//   Magnetopause        Shue et al. (1998), J. Geophys. Res. 103, 17691
//   Bugstoßwelle        Farris & Russell (1994), J. Geophys. Res. 99, 17681 (Abstand); Farris et al. (1991) (Form)
//   Parker-Spirale      Parker (1958), Astrophys. J. 128, 664
//   CME-Ausbreitung     Vršnak et al. (2013), Solar Phys. 285, 295 ("Drag-Based Model")
//   Polarlicht-Oval     Starkov (1994a, b), Geomagnetism and Aeronomy 34 – Koeffizienten zitiert nach
//                       Sigernes et al. (2011), J. Space Weather Space Clim. 1, A03 (Anhang A)
//   Geomagnetische Koordinaten: zentrierter Dipol, Pol nach WMM2025 (NOAA NCEI)
//   Lage der Sonne      Carrington-Elemente (Meeus, Astronomical Algorithms, Kap. 29)

import { planetPosition, AU } from '../cosmos/ephemeris.js';
import { subsolarPoint } from '../geo/astro.js';

const RAD = Math.PI / 180;
export const R_SUN = 6.957e8;
export const R_EARTH = 6.371e6;

// ─────────────────────────────────────────────────────────── Skalen ──

/** NOAA-G-Stufe aus dem Kp-Index: Kp 5 → G1 … Kp 9 → G5 (9− zählt noch als G4). */
export function kpToG(kp) { return kp >= 8.9 ? 5 : kp >= 7.67 ? 4 : kp >= 6.67 ? 3 : kp >= 5.67 ? 2 : kp >= 4.67 ? 1 : 0; }

/** Kp als Bartels-Schreibweise: 8.67 → "9−", 7.33 → "7+". */
export function kpLabel(kp) {
  if (kp === null || kp === undefined || !Number.isFinite(kp)) return '–';
  const third = Math.round(kp * 3), base = Math.round(third / 3), rest = third - base * 3;
  return base + (rest > 0 ? '+' : rest < 0 ? '−' : '');
}

// ──────────────────────────────────────────────── Magnetosphäre ──

/** Staudruck des Sonnenwinds [nPa] aus Protonendichte [1/cm³] und Tempo [km/s]: p = m_p · n · v². (Helium, meist +10…20 %, ist nicht eingerechnet.) */
export const dynamicPressure = (n, v) => 1.6726e-6 * n * v * v;

/**
 * Magnetopause nach Shue et al. (1998): r(θ) = r0 · (2 / (1 + cos θ))^α, θ = Winkel zur Sonnenrichtung.
 *   r0 = (10,22 + 1,29 · tanh[0,184 · (Bz + 8,14)]) · Dp^(−1/6,6)   [Erdradien]
 *   α  = (0,58 − 0,007 · Bz) · (1 + 0,024 · ln Dp)
 * Dp in nPa, Bz (GSM) in nT. Das Modell ist an Durchgängen bei Dp 0,5…8,5 nPa und Bz −18…+15 nT angepasst;
 * bei Extremwerten (Mai 2024: über 50 nPa) ist es eine Extrapolation.
 */
export function magnetopause(pdyn, bz = 0) {
  const dp = Math.max(0.05, pdyn);
  const r0 = (10.22 + 1.29 * Math.tanh(0.184 * (bz + 8.14))) * dp ** (-1 / 6.6);
  const alpha = (0.58 - 0.007 * bz) * (1 + 0.024 * Math.log(dp));
  return { r0, alpha };
}
export const magnetopauseR = (theta, r0, alpha) => r0 * (2 / (1 + Math.cos(theta))) ** alpha;

/**
 * Magnetosonische Machzahl des Sonnenwinds. Alfvén-Tempo v_A = B / sqrt(μ0 · n · m_p) ≈ 21,8 km/s · B[nT] / sqrt(n[1/cm³]);
 * Schalltempo aus der Protonentemperatur (mit gleich warmen Elektronen, γ = 5/3). Fehlt die Temperatur, gilt 1·10⁵ K.
 */
export function machNumber(v, n, bt, temp = 1e5) {
  const va = 21.8 * (bt || 5) / Math.sqrt(Math.max(n, 0.1));
  const cs = Math.sqrt((5 / 3) * 2 * 1.380649e-23 * (temp || 1e5) / 1.6726e-27) / 1000;
  return v / Math.sqrt(va * va + cs * cs);
}

/**
 * Bugstoßwelle: Abstand am Sonnenpunkt nach Farris & Russell (1994),
 *   R_bs = R_mp · (1 + 1,1 · ((γ − 1) · M² + 2) / ((γ + 1) · (M² − 1))),  γ = 5/3,
 * Form als Kegelschnitt r(θ) = R_bs · (1 + ε) / (1 + ε · cos θ) mit ε = 0,81 (Farris et al. 1991).
 */
export function bowShock(r0, mach) {
  const m2 = Math.max(1.6, mach) ** 2, g = 5 / 3;
  return { rbs: r0 * (1 + 1.1 * ((g - 1) * m2 + 2) / ((g + 1) * (m2 - 1))), eps: 0.81 };
}
export const bowShockR = (theta, rbs, eps) => (rbs * (1 + eps)) / (1 + eps * Math.cos(theta));

// ───────────────────────────────────────────────────── Sonnenwind ──

/** Siderische Drehung der Sonne (Carrington): 360° in 25,38 Tagen. */
export const OMEGA_SUN = (2 * Math.PI) / (25.38 * 86400);

/** Parker-Spirale: Winkel zwischen Feldlinie und Radius im Abstand r [m] bei Windtempo v [km/s]: tan ψ = Ω · r / v. */
export const parkerAngle = (r, v) => Math.atan((OMEGA_SUN * r) / (v * 1000));

// ───────────────────────────────────────────────────────────── CME ──

export const DBM_GAMMA = 0.2e-7;   // 1/km – Bremsparameter, Mittelwert nach Vršnak et al. (2013); üblich 0,1…2 · 10⁻⁷
export const DBM_WIND = 450;       // km/s – Umgebungswind, falls kein Messwert vorliegt
export const R_21_5 = 21.5 * R_SUN;

/**
 * Drag-Based Model (Vršnak et al. 2013): Der CME gleicht sich dem Umgebungswind w an.
 *   r(t) = ±(1/γ) · ln[1 ± γ · (v0 − w) · t] + w · t + r0,   v(t) = (v0 − w) / (1 ± γ · (v0 − w) · t) + w
 * (+ für v0 > w, − für v0 < w). r0 [m], v0, w [km/s], t [s] seit dem Durchgang bei r0. → { r [m], v [km/s] }
 * Typischer Fehler der Ankunftszeit: rund ±10 Stunden.
 */
export function dbm(r0, v0, t, w = DBM_WIND, gamma = DBM_GAMMA) {
  if (t <= 0) return { r: r0 + v0 * 1000 * t, v: v0 };
  const dv = v0 - w, s = dv >= 0 ? 1 : -1, k = 1 + s * gamma * dv * t;
  return { r: r0 + ((s / gamma) * Math.log(k) + w * t) * 1000, v: dv / k + w };
}

/** Zeit [s] ab r0, bis der CME den Abstand target [m] erreicht (Bisektion; null, wenn nicht binnen 20 Tagen). */
export function dbmTravelTime(r0, v0, target, w = DBM_WIND, gamma = DBM_GAMMA) {
  if (target <= r0) return 0;
  let lo = 0, hi = 20 * 86400;
  if (dbm(r0, v0, hi, w, gamma).r < target) return null;
  for (let i = 0; i < 48; i++) { const mid = (lo + hi) / 2; if (dbm(r0, v0, mid, w, gamma).r < target) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

/**
 * Form der CME-Front: die Mitte eilt voraus, die Flanken hängen zurück (wie bei einer Bugwelle).
 * rho = Winkelabstand von der CME-Achse geteilt durch den halben Öffnungswinkel (0 Mitte … 1 Rand).
 * → Abstand der Front von der Sonne als Bruchteil des Abstands der Frontmitte. Eine Annahme für die Darstellung –
 * dieselbe Funktion formt die gezeichnete Fläche (cosmos/layers/cme.js) und geht in die Ankunftszeit ein.
 */
export const cmeShape = (rho) => 1 - 0.2 * Math.min(1, rho) ** 2;

/**
 * Trifft ein CME die Erde – und wann? Der CME gilt als Kegel um seine Richtung (HEEQ, zum Zeitpunkt t21);
 * die Erde wird getroffen, wenn sie beim Eintreffen innerhalb des halben Öffnungswinkels liegt (+10° Rand = Streifschuss).
 * → { hit: 'direct' | 'glancing' | null, arrival (ms), speed (km/s), angle (°), reach (Faktor: so weit muss die Frontmitte sein, wenn die Front die Erde erreicht) }
 */
export function cmeEarthImpact(cme, w = DBM_WIND, gamma = DBM_GAMMA) {
  const dir = heeqToEcl(cme.lat, cme.lon, cme.t21, [0, 0, 0]);
  const half = Math.min(cme.half || 30, 80), e = [0, 0, 0];
  let arrival = null, speed = null, angle = 180, reach = 1;
  let tGuess = cme.t21 + 2 * 86400000;
  for (let i = 0; i < 4; i++) { // Erde wandert rund 1° am Tag – ein paar Runden genügen
    planetPosition('earth', tGuess, e);
    const d = Math.hypot(e[0], e[1], e[2]);
    angle = Math.acos(Math.max(-1, Math.min(1, (e[0] * dir[0] + e[1] * dir[1] + e[2] * dir[2]) / d))) / RAD;
    reach = 1 / cmeShape(angle / half);
    const tt = dbmTravelTime(R_21_5, cme.speed, d * reach, w, gamma);
    if (tt === null) return { hit: null, arrival: null, speed: null, angle, reach };
    arrival = cme.t21 + tt * 1000; speed = dbm(R_21_5, cme.speed, tt, w, gamma).v;
    tGuess = arrival;
  }
  return { hit: angle <= half ? 'direct' : angle <= half + 10 ? 'glancing' : null, arrival, speed, angle, reach };
}

// ─────────────────────────────────────────────────── Lage der Sonne ──

const SUN_I = 7.25 * RAD, SUN_NODE = 75.76 * RAD; // Neigung des Sonnenäquators zur Ekliptik, Länge des aufsteigenden Knotens (J2000)
// Achsen des Sonnenäquator-Systems in Ekliptik-Koordinaten: A zum aufsteigenden Knoten, N zum Nordpol, B = N × A
const SA = [Math.cos(SUN_NODE), Math.sin(SUN_NODE), 0];
const SN = [Math.sin(SUN_I) * Math.sin(SUN_NODE), -Math.sin(SUN_I) * Math.cos(SUN_NODE), Math.cos(SUN_I)];
const SB = [SN[1] * SA[2] - SN[2] * SA[1], SN[2] * SA[0] - SN[0] * SA[2], SN[0] * SA[1] - SN[1] * SA[0]];
/** Achsen des Sonnenäquators in der Ekliptik: a zum aufsteigenden Knoten, n zum Nordpol, b = n × a. */
export const SUN_AXES = { a: SA, b: SB, n: SN };

/** Drehwinkel des Carrington-Nullmeridians gegen den Knoten [rad] (Meeus: θ = (JD − 2398220) · 360° / 25,38). */
export function carringtonTheta(ms) {
  const jd = ms / 86400000 + 2440587.5;
  return ((((jd - 2398220) * 360) / 25.38) % 360) * RAD;
}

/** Punkt auf der Sonne (heliografische Breite, Länge ab Knoten [rad]) → Einheitsvektor, Ekliptik J2000. */
function sunDir(latRad, lonNode, out) {
  const c = Math.cos(latRad), x = c * Math.cos(lonNode), y = c * Math.sin(lonNode), z = Math.sin(latRad);
  out[0] = x * SA[0] + y * SB[0] + z * SN[0]; out[1] = x * SA[1] + y * SB[1] + z * SN[1]; out[2] = x * SA[2] + y * SB[2] + z * SN[2];
  return out;
}

/** Heliografische Länge der Erde ab Knoten [rad] und Breite B0 [rad] zum Zeitpunkt ms. */
export function earthFromSun(ms) {
  const e = planetPosition('earth', ms, [0, 0, 0]), d = Math.hypot(e[0], e[1], e[2]);
  const x = (e[0] * SA[0] + e[1] * SA[1] + e[2] * SA[2]) / d, y = (e[0] * SB[0] + e[1] * SB[1] + e[2] * SB[2]) / d, z = (e[0] * SN[0] + e[1] * SN[1] + e[2] * SN[2]) / d;
  return { lon: Math.atan2(y, x), b0: Math.asin(z), dist: d };
}

/** Carrington-Länge L0 des Mittelmeridians (von der Erde gesehen) in Grad, 0…360. */
export function carringtonL0(ms) { return ((((earthFromSun(ms).lon - carringtonTheta(ms)) / RAD) % 360) + 360) % 360; }

/** Ort im Carrington-System (Breite, Länge in Grad) → Richtung im Raum zum Zeitpunkt ms. */
export function carringtonToEcl(lat, lonCarr, ms, out = [0, 0, 0]) { return sunDir(lat * RAD, lonCarr * RAD + carringtonTheta(ms), out); }

/** Stonyhurst-/HEEQ-Ort (Breite; Länge 0 = Mittelmeridian von der Erde gesehen, West positiv) zum Zeitpunkt ms → Richtung im Raum. */
export function heeqToEcl(lat, lonWest, ms, out = [0, 0, 0]) { return sunDir(lat * RAD, earthFromSun(ms).lon + lonWest * RAD, out); }

/** Stonyhurst-Länge (West +) zum Zeitpunkt ms → Carrington-Länge in Grad. */
export function stonyhurstToCarrington(lonWest, ms) { return (((carringtonL0(ms) + lonWest) % 360) + 360) % 360; }

// ────────────────────────────────────── Geomagnetische Koordinaten ──

// Erdmagnetfeld als zentrierter Dipol nach IGRF-14, Epoche 2025.0 (IAGA; Koeffizienten in nT, nachgesehen bei WDC Kyoto):
const G10 = -29350.0, G11 = -1410.3, H11 = 4545.5;
// Geomagnetischer Nordpol: 80,79° N (geozentrisch), 72,76° W – deckt sich mit der Angabe von NOAA NCEI (WMM2025).
// Der Pol wandert nur etwa 0,05° im Jahr; für Mai 2024 gilt praktisch derselbe Wert.
export const GEOMAG_POLE = { lat: 90 - Math.acos(-G10 / Math.hypot(G10, G11, H11)) / RAD, lon: Math.atan2(-H11, -G11) / RAD };
const P_LAT = GEOMAG_POLE.lat * RAD, P_LON = GEOMAG_POLE.lon * RAD, SIN_P = Math.sin(P_LAT), COS_P = Math.cos(P_LAT);

/**
 * Geografisch → geomagnetisch (zentrierter Dipol). Grad; mlon = 0 auf dem Meridian durch den geografischen Südpol.
 * Grenzen der Näherung: Die Polarlicht-Modelle sind in "korrigierten" geomagnetischen Koordinaten (CGM) formuliert,
 * die es nur aus Feldlinienrechnungen gibt. Der Dipol weicht davon ab – über Nordamerika und Ostasien um etwa 1°,
 * über Mitteleuropa und Australien um bis zu 5° (dort liegt die Dipol-Breite zu hoch). Dieselbe Dipol-Breite benutzen
 * aber auch die Sichtungsberichte zum Mai 2024 (Hayakawa et al. 2025), mit denen das Archiv arbeitet.
 */
export function toGeomagnetic(lat, lon, out = {}) {
  const p = lat * RAD, dl = lon * RAD - P_LON, sp = Math.sin(p), cp = Math.cos(p);
  const s = SIN_P * sp + COS_P * cp * Math.cos(dl);
  out.mlat = Math.asin(Math.max(-1, Math.min(1, s))) / RAD;
  out.mlon = Math.atan2(cp * Math.sin(dl), SIN_P * cp * Math.cos(dl) - COS_P * sp) / RAD + 180;
  return out;
}

/** Geomagnetisch → geografisch. Grad. */
export function fromGeomagnetic(mlat, mlon, out = {}) {
  const m = mlat * RAD, l = (mlon - 180) * RAD, sm = Math.sin(m), cm = Math.cos(m);
  const s = SIN_P * sm - COS_P * cm * Math.cos(l);
  out.lat = Math.asin(Math.max(-1, Math.min(1, s))) / RAD;
  out.lon = (((Math.atan2(cm * Math.sin(l), COS_P * sm + SIN_P * cm * Math.cos(l)) + P_LON) / RAD + 540) % 360) - 180;
  return out;
}

/** Magnetische Ortszeit [h] eines Punkts mit geomagnetischer Länge mlon: Mittag liegt auf dem Meridian des Sonnenpunkts. */
export function magneticLocalTime(mlon, ms, cache = null) {
  const sub = cache || subsolarMagnetic(ms);
  return ((((mlon - sub.mlon) / 15 + 12) % 24) + 24) % 24;
}
export function subsolarMagnetic(ms) { const s = subsolarPoint(ms); return toGeomagnetic(s.lat, s.lon, {}); }

// ───────────────────────────────────────────────── Polarlicht-Oval ──

// Starkov (1994a): Grenzen des Ovals als Fourier-Reihe über die magnetische Ortszeit t [h], in geomagnetischer Poldistanz θ [°]:
//   θ = A0 + A1·cos[15·(t + α1)] + A2·cos[15·(2t + α2)] + A3·cos[15·(3t + α3)]
// Amplituden A [°] und Phasen α [h] als Polynome in log10(AL):  b0 + b1·x + b2·x² + b3·x³,
// AL [nT] aus Kp (Starkov 1994b):  AL = 18 − 12,3·Kp + 27,2·Kp² − 2·Kp³.
// Zeilen: A0, A1, α1, A2, α2, A3, α3 – je [b0, b1, b2, b3]. Drei Grenzen: polseitig, äquatorseitig, diffuses Polarlicht.
const STARKOV = {
  pole: [[-0.07, 24.54, -12.53, 2.15], [-10.06, 19.83, -9.33, 1.24], [-6.61, 10.17, -5.80, 1.19], [-4.44, 7.47, -3.01, 0.25], [6.37, -1.10, 0.34, -0.38], [-3.77, 7.90, -4.73, 0.91], [-4.48, 10.16, -5.87, 0.98]],
  equator: [[1.61, 23.21, -10.97, 2.03], [-9.59, 17.78, -7.20, 0.96], [-2.22, 1.50, -0.58, 0.08], [-12.07, 17.49, -7.96, 1.15], [-23.98, 42.79, -26.96, 5.56], [-6.56, 11.44, -6.73, 1.31], [-20.07, 36.67, -24.20, 5.11]],
  diffuse: [[3.44, 29.77, -16.38, 3.35], [-2.41, 7.89, -4.32, 0.87], [-1.68, -2.48, 1.58, -0.28], [-0.74, 3.94, -3.09, 0.72], [8.69, -20.73, 13.03, -2.14], [-2.12, 3.24, -1.67, 0.31], [8.61, -5.34, -1.36, 0.76]],
};

/** Grenzen des Polarlicht-Ovals für einen Kp-Wert. → Funktion mlt [h] → { pole, equator, diffuse } als Poldistanz in Grad. */
export function starkovOval(kp) {
  const k = Math.max(0, Math.min(9, kp));
  const al = 18 - 12.3 * k + 27.2 * k * k - 2 * k * k * k, x = Math.log10(Math.max(al, 1));
  const coef = (rows) => rows.map((b) => b[0] + b[1] * x + b[2] * x * x + b[3] * x * x * x);
  const P = coef(STARKOV.pole), E = coef(STARKOV.equator), D = coef(STARKOV.diffuse);
  const at = (c, t) => c[0] + c[1] * Math.cos(15 * RAD * (t + c[2])) + c[3] * Math.cos(15 * RAD * (2 * t + c[4])) + c[5] * Math.cos(15 * RAD * (3 * t + c[6]));
  return (mlt, out = {}) => {
    out.pole = at(P, mlt); out.equator = at(E, mlt); out.diffuse = Math.max(at(D, mlt), out.equator);
    if (out.pole > out.equator - 1) out.pole = out.equator - 1;
    return out;
  };
}

export const GRID_W = 360, GRID_H = 181;

// Geomagnetische Koordinaten jeder Rasterzelle – ändern sich nie, also einmal rechnen
let CELLS = null;
function cells() {
  if (CELLS) return CELLS;
  const mlat = new Float32Array(GRID_W * GRID_H), mlon = new Float32Array(GRID_W * GRID_H), gm = {};
  for (let lon = 0; lon < GRID_W; lon++) for (let j = 0; j < GRID_H; j++) { toGeomagnetic(j - 90, lon, gm); mlat[lon * GRID_H + j] = gm.mlat; mlon[lon * GRID_H + j] = gm.mlon; }
  return (CELLS = { mlat, mlon });
}

/**
 * Polarlicht-Raster aus dem Kp-Modell, in derselben Form wie das OVATION-Raster von NOAA
 * (grid[lon · 181 + lat + 90], lon 0…359 Ost, Wert 0…100). Der Wert ist hier KEINE gemessene oder von NOAA
 * berechnete Wahrscheinlichkeit, sondern eine Lage-Angabe: 100 mitten im Oval, abfallend bis zur Grenze des
 * diffusen Polarlichts. Beide Halbkugeln gleich (magnetisch gespiegelt).
 *
 * extend (nur fürs Archiv): { north, south (geomagnetische Breite der belegten Äquatorgrenze), w (0…1) } –
 * schiebt die Grenzen mit Gewicht w zur belegten Ausdehnung hin. Der Kp-Index endet bei 9; bei einem Sturm wie
 * im Mai 2024 reichte das Polarlicht weit über jedes Kp-Modell hinaus.
 */
export function auroraGridFromKp(kp, ms, grid = new Uint8Array(GRID_W * GRID_H), extend = null) {
  const oval = starkovOval(kp), sub = subsolarMagnetic(ms), b = {}, { mlat, mlon } = cells();
  // die Grenzen hängen nur von der magnetischen Ortszeit ab: einmal je Viertelstunde tabellieren
  const N = 96, tab = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { oval((i / N) * 24, b); tab[i * 3] = b.pole; tab[i * 3 + 1] = b.equator; tab[i * 3 + 2] = b.diffuse; }
  const w = extend ? Math.max(0, Math.min(1, extend.w || 0)) : 0;
  const strength = Math.min(1, 0.45 + (kp / 9) * 0.55);
  const noon = sub.mlon;
  let max = 0;
  for (let k = 0; k < GRID_W * GRID_H; k++) {
    const ml = mlat[k], colat = 90 - Math.abs(ml);
    let v = 0;
    if (colat < 68) {
      const f = ((((((mlon[k] - noon) / 15 + 12) % 24) + 24) % 24) / 24) * N, i0 = Math.floor(f) % N, i1 = (i0 + 1) % N, u = f - Math.floor(f);
      let pole = tab[i0 * 3] * (1 - u) + tab[i1 * 3] * u, eq = tab[i0 * 3 + 1] * (1 - u) + tab[i1 * 3 + 1] * u, dif = tab[i0 * 3 + 2] * (1 - u) + tab[i1 * 3 + 2] * u;
      if (w > 0) {
        const limit = ml >= 0 ? extend.north : extend.south;
        if (limit !== null && limit !== undefined) {
          const shift = Math.max(0, 90 - Math.abs(limit) - dif) * w; // um so viel Grad reicht das Polarlicht weiter äquatorwärts
          dif += shift; eq += shift * 0.75; pole += shift * 0.35;
        }
      }
      if (colat >= pole - 1.5 && colat <= dif + 1.5) {
        const mid = (pole + eq) / 2, half = Math.max(0.8, (eq - pole) / 2);
        const core = Math.exp(-(((colat - mid) / half) ** 2) * 1.2);                       // helles Band
        const diffuse = colat > eq ? Math.max(0, 1 - (colat - eq) / Math.max(0.8, dif - eq + 1.5)) * 0.42 : 0; // schwächeres diffuses Polarlicht äquatorwärts
        const edge = colat < pole ? Math.max(0, 1 - (pole - colat) / 1.5) * 0.3 : 0;
        v = Math.round(100 * strength * Math.min(1, Math.max(core, diffuse, edge)));
      }
    }
    grid[k] = v;
    if (v > max) max = v;
  }
  return { grid, max, kp, t: ms, model: w > 0 ? 'Starkov+' : 'Starkov' };
}

/**
 * Was sieht man an einem Ort? Polarlicht leuchtet in 100…400 km Höhe und ist darum weit über den Ort hinaus
 * zu sehen, über dem es steht: bei 110 km Höhe rund 1000 km weit, die roten Spitzen (bis 400 km) noch weiter.
 * Gesucht wird entlang des magnetischen Meridians polwärts und äquatorwärts.
 * → { overhead (0…100, Wert des Rasters am Ort), best (stärkster Wert in Sichtweite), dist (km dorthin, + = polwärts),
 *     elev (° Höhe der Oberkante über dem Horizont, bei 300 km Leuchthöhe), bearing (° Kompassrichtung zum Polarlicht), mlat,
 *     peak (stärkster Wert im Suchbereich), center/spread (Lage und Breite des Bandes in km polwärts), poleBearing (° Richtung zum magnetischen Pol) }
 */
export function auroraAt(grid, lat, lon) {
  const here = toGeomagnetic(lat, lon, {}), g = {};
  const sample = (la, lo) => { const j = Math.round(Math.max(-90, Math.min(90, la))) + 90, i = ((Math.round(lo) % 360) + 360) % 360; return grid[i * GRID_H + j]; };
  const overhead = sample(lat, lon), sign = here.mlat >= 0 ? 1 : -1;
  let best = overhead, dist = 0, bestScore = overhead, peak = 0, sw = 0, sd = 0, sdd = 0;
  for (let d = -8; d <= 20; d += 1) { // Grad magnetischer Breite: 8° äquatorwärts bis 20° polwärts
    const ml = here.mlat + sign * d;
    if (Math.abs(ml) > 89) break;
    fromGeomagnetic(ml, here.mlon, g);
    const v = sample(g.lat, g.lon);
    if (v > peak) peak = v;
    sw += v; sd += v * d; sdd += v * d * d;
    const score = v * Math.max(0, 1 - Math.abs(d) / 21); // fernes Polarlicht steht tief und ist blasser
    if (score > bestScore) { bestScore = score; best = v; dist = d * 111.2; }
  }
  // Lage des Bandes in Blickrichtung Pol: Schwerpunkt und Streuung der Werte [km]
  const center = sw > 0 ? (sd / sw) * 111.2 : 0, spread = sw > 0 ? Math.sqrt(Math.max(0, sdd / sw - (sd / sw) ** 2)) * 111.2 : 0;
  // Höhe der Oberkante: Leuchtschicht 300 km über einem Punkt in |dist| km Entfernung (Kugelgeometrie)
  const psi = Math.abs(dist) / 6371, h = 300;
  const elev = dist === 0 ? 90 : Math.atan2(Math.cos(psi) - 6371 / (6371 + h), Math.sin(psi)) / RAD;
  // Richtung: zum magnetischen Pol der eigenen Halbkugel (bzw. von ihm weg)
  const pole = sign > 0 ? GEOMAG_POLE : { lat: -GEOMAG_POLE.lat, lon: GEOMAG_POLE.lon + 180 };
  const p1 = lat * RAD, p2 = pole.lat * RAD, dl = (pole.lon - lon) * RAD;
  let bearing = Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) / RAD;
  if (dist < 0) bearing += 180;
  const poleBearing = ((bearing - (dist < 0 ? 180 : 0)) % 360 + 360) % 360;
  return { overhead, best, peak, score: Math.round(bestScore), dist, center, spread, elev: Math.max(0, elev), bearing: ((bearing % 360) + 360) % 360, poleBearing, mlat: here.mlat };
}

/** Feldlinie des Dipols: r = L · cos²(λ) [Erdradien], λ = magnetische Breite. Fußpunktbreite: cos²(λ0) = 1/L. */
export const dipoleFootLat = (L) => Math.acos(Math.sqrt(1 / Math.max(1, L))) / RAD;

export { AU };
