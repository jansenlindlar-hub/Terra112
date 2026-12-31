// Ausstattung des Nahbereichs: Was auf Augenhöhe zählt – Tische vor dem Café, Plakate an der Wand, Festmacher am Kai.
//
// Dieser Baustein rechnet im Worker und liefert nur kompakte Standortdaten; die sichtbaren Instanzen entstehen im
// Hauptthread (world/props.js). Er kennt keine Orte und keine Kameras: Jede Gruppe hängt an einem Karteneintrag
// (Laden, Haltestelle, Hauswand, Ufer, Fahrbahn, Tür) und hat einen Anker, eine Richtung, einen Platzbedarf und
// Nachbarn, die sie duldet. Fehlt der Anlass oder der Platz, bleibt die Stelle leer.
//
// Stabil: Alle Varianten folgen aus Kachel, Lage im Meterraster, Karteneintrag und Objekttyp (seed()). Sprache,
// Kamera, Grafikstufe, Tageszeit und Wetter würfeln nichts neu. Ein Objekt gehört der Kachel, in der sein Anker
// liegt – an Kachelgrenzen entsteht nichts doppelt.

import { hash2 } from '../../core/math.js';
import { collectShops } from './shops.js';
import { facadeNear, insideAny } from './signs.js';
import { LANE_TRAM, LANE_WALK } from './streets.js';

/** Die 15 Vorlagen aus assets/library/street/umgebung.glb, in dieser Reihenfolge. */
export const PROP_NAMES = ['bistro', 'kaffee', 'zeitung', 'stuhl', 'menu', 'plakatrahmen', 'markise', 'topf', 'bank', 'festmacher', 'gully', 'stadtrad', 'steingruppe', 'schilf', 'holzstapel'];
export const PROP = Object.fromEntries(PROP_NAMES.map((n, i) => [n, i]));
export const PROP_STRIDE = 9;    // Typ, x, y, z, Drehung um Y, Maßstab, Farbvariante, Merker, Höhenfaktor (1 = wie Maßstab)
export const POSTER_STRIDE = 7;  // x, y (Unterkante), z, Drehung, Motiv, Leuchtkasten 0/1, Größe (1 = Plakat im Rahmen, kleiner = Zettel ohne Rahmen)
export const SOLID_STRIDE = 4;   // x, z, Radius, Oberkante über Grund
export const SPOT_STRIDE = 5;    // Art, x, y, z, Blickrichtung
/** Orte mit Klang oder Menschen: Café (Geschirr), Wasser am Ufer, Platz vor einer Plakatwand, Haltestelle, Bank. */
export const SPOT = { cafe: 1, water: 2, poster: 3, stop: 4, bench: 5 };
/** Merker je Instanz: FLAT = Kleinteil auf dem Tisch (verschwindet bei Regen), SWAY = Stoff oder Halme bewegen sich im Wind. */
export const FLAG = { flat: 1, sway: 2 };

const LAY_PUNCHED = 0, LAY_BLANK = 3;   // Fensterordnung (data/build/styles.js: LAYOUT)
const CAFE = new Set(['cafe', 'restaurant', 'bar', 'beer', 'ice_cream', 'fast_food', 'bakery']);
const CULTURE = { cinema: 1, theatre: 4, music: 0, art_gallery: 3, museum: 3, library: 10 };
// Obergrenzen je Kachel, gestaffelt: Läden zuerst, aber nie so viele, dass für Häuser, Ufer und Fahrbahn nichts bleibt
// (gezeichnet wird ohnehin nur, was um die Kamera liegt – world/props.js; hier geht es um die Datenmenge je Kachel)
const LIMIT = { shops: 2200, stops: 2300, houses: 2700, shore: 3100, rock: 3200, road: 3260 };
const MAX_SHOPS = 400, MAX_CAFES = 400, MAX_POSTERS = 56, MAX_NOTES = 20;

/**
 * @param {object} layers Kartenebenen der Kachel
 * @param {object} job    { x, y, z, T, lang, season, lat, lon }
 * @param {Function} hAt  Geländehöhe (u, v in 0…1)
 * @param {object} col    Gebäude der Kachel (data/build/structures.js), mit col.door
 * @param {object|null} roads  Spuren der Kachel (data/build/streets.js): { pts, idx }
 * @param {Uint8Array|null} water  grobe Wasserkarte, @param {number} waterSize Kantenlänge der Wasserkarte
 * @returns {{ inst, posters, solids, spots, count } | null}
 */
export function buildProps(layers, job, hAt, T, col, roads, water, waterSize) {
  const inst = [], posters = [], solids = [], spots = [], placed = [];
  let limit = LIMIT.shops, notes = 0;
  const yAt = (x, z) => hAt(Math.min(1, Math.max(0, x / T)), Math.min(1, Math.max(0, z / T)));
  // Zufall, der keiner ist: gleiche Kachel, gleiche Stelle, gleicher Typ → gleiche Zahl (0…1)
  const seed = (x, z, salt) => hash2(job.x * 977 + Math.round(x * 2) + salt * 131, job.y * 613 + Math.round(z * 2) + salt * 17);
  const winter = job.season === 0;   // 0 Winter · 1 Frühling · 2 Sommer · 3 Herbst (data/palette.js)

  // ── Spuren als Suchgitter: Fahrbahnen, Gleise und Gehwege bleiben frei
  const CELL = 28, gw = Math.ceil(T / CELL) + 1, grid = new Map(), segs = [];
  if (roads) {
    const p = roads.pts, ix = roads.idx;
    for (let i = 0; i < ix.length; i += 5) {
      const start = ix[i], n = ix[i + 1], cls = ix[i + 2], half = ix[i + 4] / 20;
      for (let k = 0; k < n - 1; k++) {
        const a = (start + k) * 2, x0 = p[a], z0 = p[a + 1], x1 = p[a + 2], z1 = p[a + 3];
        const id = segs.length / 6;
        segs.push(x0, z0, x1, z1, cls, half);
        const cx0 = Math.floor(Math.min(x0, x1) / CELL), cx1 = Math.floor(Math.max(x0, x1) / CELL), cz0 = Math.floor(Math.min(z0, z1) / CELL), cz1 = Math.floor(Math.max(z0, z1) / CELL);
        for (let cz = cz0; cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) { const key = cz * gw + cx; let c = grid.get(key); if (!c) grid.set(key, (c = [])); c.push(id); }
      }
    }
  }
  /** Abstand zum Rand der nächsten Spur (negativ = darauf); walk: auch Fußwege zählen als Hindernis (ihre Mitte). */
  const laneGap = (x, z, walk = true) => {
    let best = 1e9;
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const c = grid.get((cz + dz) * gw + cx + dx);
      if (!c) continue;
      for (const id of c) {
        const s = id * 6, x0 = segs[s], z0 = segs[s + 1], ex = segs[s + 2] - x0, ez = segs[s + 3] - z0, cls = segs[s + 4];
        if (cls === LANE_WALK && !walk) continue;
        const l2 = ex * ex + ez * ez || 1;
        let t = ((x - x0) * ex + (z - z0) * ez) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        // Fußwege: nur die Mitte (der Gehbereich) bleibt frei – an ihren Rändern darf etwas stehen
        const gap = Math.hypot(x - x0 - ex * t, z - z0 - ez * t) - (cls === LANE_WALK ? Math.min(0.9, segs[s + 5] * 0.4) : segs[s + 5] + 0.25);
        if (gap < best) best = gap;
      }
    }
    return best;
  };
  const wet = (x, z) => {
    if (!water) return false;
    const i = Math.floor((x / T) * waterSize), j = Math.floor((z / T) * waterSize);
    return i >= 0 && j >= 0 && i < waterSize && j < waterSize && water[j * waterSize + i] === 1;
  };
  const nearDoor = (x, z, r) => {
    const d = col.door;
    if (!d) return false;
    for (let i = 0; i < d.length; i += 2) if (d[i] === d[i] && Math.abs(d[i] - x) < r + 1.2 && Math.abs(d[i + 1] - z) < r + 1.2 && Math.hypot(d[i] - x, d[i + 1] - z) < r + 1.15) return true;
    return false;
  };
  /** Ist für das ganze Objekt samt Rand Platz? r = Radius der Grundfläche. */
  const free = (x, z, r, o = {}) => {
    if (x < 0 || z < 0 || x >= T || z >= T) return false;              // Anker außerhalb: gehört der Nachbarkachel
    if (inst.length / PROP_STRIDE >= limit) return false;
    if (wet(x, z) || (r > 0.3 && (wet(x + r, z) || wet(x - r, z) || wet(x, z + r) || wet(x, z - r)))) return false;
    if (!o.onRoad && laneGap(x, z) < r) return false;
    if (insideAny(col, x, z)) return false;
    if (o.n) {
      // an einer Wand: geprüft wird nach vorn und zu beiden Seiten (hinten ist die Wand, an der es steht)
      const nx = o.n[0], nz = o.n[1];
      if (insideAny(col, x + nx * r, z + nz * r) || insideAny(col, x - nz * r, z + nx * r) || insideAny(col, x + nz * r, z - nx * r)) return false;
    } else if (r > 0.25 && (insideAny(col, x + r, z) || insideAny(col, x - r, z) || insideAny(col, x, z + r) || insideAny(col, x, z - r))) return false;
    if (!o.atDoor && nearDoor(x, z, r)) return false;
    for (let i = 0; i < placed.length; i += 3) if (Math.hypot(placed[i] - x, placed[i + 1] - z) < placed[i + 2] + r) return false;
    return true;
  };
  const put = (type, x, y, z, yaw, scale = 1, tint = 0, flags = 0, sy = 1) => inst.push(type, x, y, z, yaw, scale, tint, flags, sy);
  const claim = (x, z, r) => placed.push(x, z, r);
  const solid = (x, z, r, h) => solids.push(x, z, r, h);
  const yawOf = (dx, dz) => Math.atan2(dx, dz);   // lokale +Z-Achse zeigt danach in Richtung (dx, dz)

  // ── 1. Läden und Lokale: Markise, Tische, Tafel, Kübel, Fahrrad – an der Fassade, an der auch das Schild hängt
  const shops = collectShops(layers, T, job.lang || 'de').sort((a, b) => a.rank - b.rank || a.x - b.x || a.z - b.z);
  let furnished = 0, cafes = 0;
  for (const s of shops) {
    // Lokale kommen alle an die Reihe (bis zu ihrer eigenen Obergrenze), übrige Läden nach Rang
    const isCafe = CAFE.has(s.cls);
    if (isCafe ? cafes >= MAX_CAFES : furnished >= MAX_SHOPS) continue;
    const f = facadeNear(col, s.x, s.z);
    if (!f || f.len < 2.6) continue;
    const along = Math.min(f.len - 1.3, Math.max(1.3, f.t * f.len));
    const wx = f.ax + f.tx * along, wz = f.az + f.tz * along, g = yAt(wx, wz);
    if (wx < 0 || wz < 0 || wx >= T || wz >= T || f.top - g < 3.4) continue;
    if (!isCafe) furnished++;
    const h = seed(wx, wz, 1), cafe = isCafe;
    // Markise: unter dem Ladenschild (das bleibt lesbar), nie zwei dicht nebeneinander; im Winter meist eingerollt
    if (f.len >= 3.7 && h < (cafe ? 0.62 : 0.2) * (winter ? 0.4 : 1) && !typeNear(inst, PROP.markise, wx, wz, 7)) {
      const band = col.band ? col.band[f.b * 2] : NaN, signY = band === band && band > g + 1.9 && band < g + 4.2 ? band : g + 2.62;
      const sc = Math.min(1, (f.len - 0.3) / 3.4), half = 1.7 * sc, at = Math.min(f.len - half - 0.1, Math.max(half + 0.1, along));
      let sy = 0.78, base = signY - 0.03 - 0.768 * sy;
      if (base < g + 1.95) { sy = 0.58; base = signY - 0.03 - 0.768 * sy; }
      const ax = f.ax + f.tx * at, az = f.az + f.tz * at;
      // Kopffreiheit unter der Vorderkante, und davor kein Nachbarhaus (enge Gasse)
      if (base >= g + 1.9 && !insideAny(col, ax + f.nx * 1.6, az + f.nz * 1.6) && laneGap(ax + f.nx * 1.3, az + f.nz * 1.3, false) > -0.4)
        put(PROP.markise, ax + f.nx * 0.03, base, az + f.nz * 0.03, yawOf(f.nx, f.nz), sc, Math.floor(seed(wx, wz, 2) * 6), FLAG.sway, sy / sc);
    }
    if (cafe && seed(wx, wz, 34) < (winter ? 0.3 : 0.8)) {
      // ein bis drei Tische längs der Front, je nach Breite des Lokals; der Durchgang davor bleibt frei
      const h3 = seed(wx, wz, 3), sets = winter ? 1 : f.len > 10.5 && h3 < 0.45 ? 3 : f.len > 6.4 && h3 < 0.75 ? 2 : 1;
      let stood = 0;
      for (let k = 0; k < sets; k++) {
        const off = sets === 3 ? (k - 1) * 2.9 : sets === 2 ? (k ? 1.45 : -1.45) : (seed(wx, wz, 4) - 0.5) * 1.2;
        const a2 = Math.min(f.len - 1.0, Math.max(1.0, along + off));
        const cx = f.ax + f.tx * a2 + f.nx * 1.08, cz = f.az + f.tz * a2 + f.nz * 1.08;
        // Tisch mit Stühlen braucht einen Meter Radius – und dahinter noch Platz zum Vorbeigehen
        if (!free(cx, cz, 0.98, { n: [f.nx, f.nz] }) || insideAny(col, cx + f.nx * 1.9, cz + f.nz * 1.9)) continue;
        const gy = yAt(cx, cz), turn = (seed(cx, cz, 5) - 0.5) * 0.5;
        put(PROP.bistro, cx, gy, cz, turn);
        solid(cx, cz, 0.36, 0.76);
        for (const side of [-1, 1]) {
          const pull = 0.6 + seed(cx, cz, 6 + side) * 0.14, sx = cx + f.tx * side * pull + f.nx * (seed(cx, cz, 8 + side) - 0.5) * 0.16, sz = cz + f.tz * side * pull + f.nz * (seed(cx, cz, 8 + side) - 0.5) * 0.16;
          // Sitzrichtung zum Tisch, jeder Stuhl ein wenig anders verdreht
          put(PROP.stuhl, sx, yAt(sx, sz), sz, yawOf(cx - sx, cz - sz) + (seed(sx, sz, 10) - 0.5) * 0.55, 1, Math.floor(seed(cx, cz, 11) * 3));
          solid(sx, sz, 0.2, 0.5);
        }
        const c = Math.cos(turn), sn = Math.sin(turn);
        if (seed(cx, cz, 12) < 0.75) put(PROP.kaffee, cx + c * 0.13, gy + 0.7295, cz - sn * 0.13, turn + seed(cx, cz, 13) * 6.28, 1, 0, FLAG.flat);
        if (seed(cx, cz, 14) < 0.55) put(PROP.zeitung, cx - c * 0.12, gy + 0.7295, cz + sn * 0.12, turn + (seed(cx, cz, 15) - 0.5) * 0.8, 1, 0, FLAG.flat);
        claim(cx, cz, 1.0);
        spots.push(SPOT.cafe, cx, gy + 0.8, cz, yawOf(f.nx, f.nz));
        stood++; cafes++;
      }
      // Tafel mit der Karte neben dem ersten Tisch, schräg zur Laufrichtung gestellt
      if (stood) {
        const side = seed(wx, wz, 16) < 0.5 ? -1 : 1, a3 = along + side * (sets === 3 ? 4.5 : sets === 2 ? 3.0 : 1.9);
        const mx = f.ax + f.tx * a3 + f.nx * 0.8, mz = f.az + f.tz * a3 + f.nz * 0.8;
        if (a3 > 0.4 && a3 < f.len - 0.4 && free(mx, mz, 0.36, { n: [f.nx, f.nz] })) { put(PROP.menu, mx, yAt(mx, mz), mz, yawOf(f.tx * side + f.nx * 0.5, f.tz * side + f.nz * 0.5)); solid(mx, mz, 0.3, 1.0); claim(mx, mz, 0.36); }
      }
    }
    // Kübel an der Wand, links und rechts der Front
    for (const side of [-1, 1]) {
      if (seed(wx, wz, 20 + side) > (cafe ? 0.3 : 0.06)) continue;
      const a4 = along + side * (1.75 + seed(wx, wz, 22 + side) * 0.5), px = f.ax + f.tx * a4 + f.nx * 0.36, pz = f.az + f.tz * a4 + f.nz * 0.36;
      if (a4 < 0.3 || a4 > f.len - 0.3 || !free(px, pz, 0.38, { n: [f.nx, f.nz] })) continue;
      put(PROP.topf, px, yAt(px, pz), pz, seed(px, pz, 24) * 6.28, 0.85 + seed(px, pz, 25) * 0.35, Math.floor(seed(px, pz, 26) * 4), winter ? 0 : FLAG.sway);
      solid(px, pz, 0.25, 0.45); claim(px, pz, 0.38);
    }
    // Fahrrad an der Wand: beim Veloladen immer, sonst selten – und nie zwei dicht beieinander
    if (s.cls === 'bicycle' || seed(wx, wz, 30) < 0.05) {
      const side = seed(wx, wz, 31) < 0.5 ? -1 : 1, a5 = along + side * 3.3, bx = f.ax + f.tx * a5 + f.nx * 0.42, bz = f.az + f.tz * a5 + f.nz * 0.42;
      if (a5 > 1.0 && a5 < f.len - 1.0 && free(bx, bz, 0.95, { n: [f.nx, f.nz] }) && !typeNear(inst, PROP.stadtrad, bx, bz, 60)) {
        put(PROP.stadtrad, bx, yAt(bx, bz), bz, yawOf(f.tx * side, f.tz * side) - Math.PI / 2, 1, Math.floor(seed(bx, bz, 32) * 5));
        solid(bx + f.tx * 0.45, bz + f.tz * 0.45, 0.3, 1.0); solid(bx - f.tx * 0.45, bz - f.tz * 0.45, 0.3, 1.0);
        claim(bx, bz, 0.95);
      }
    }
    // Kulturorte kündigen sich an: zwei Plakate neben der Front
    if (s.cls in CULTURE) posterPair(f, pier(f), CULTURE[s.cls], 0);
  }

  /**
   * Plakate an der Wand f an der Stelle p = { a, room } (Meter ab Wandanfang, freie Breite): zwei Rahmen nebeneinander,
   * wo der Platz reicht, sonst einer. Nie über Türen, Fenstern oder Schildern – dafür sorgt pier().
   */
  function posterPair(f, p, motif = -1, lit = 0) {
    if (!p || posters.length / POSTER_STRIDE - notes >= MAX_POSTERS) return false;
    const yaw = yawOf(f.nx, f.nz), a = p.a, pair = p.room >= 1.72;
    let n = 0, first = -1;
    for (const d of pair ? [-0.45, 0.45] : [0]) {
      const at = a + d;
      if (at < 0.5 || at > f.len - 0.5) continue;
      const x = f.ax + f.tx * at + f.nx * 0.012, z = f.az + f.tz * at + f.nz * 0.012;
      if (x < 0 || z < 0 || x >= T || z >= T || nearDoor(x, z, 0.4)) continue;
      // vor der Wand muss Luft sein (kein Nachbarhaus, kein Wasser), und kein anderes Plakat hängt schon hier
      if (insideAny(col, x + f.nx * 0.8, z + f.nz * 0.8) || wet(x + f.nx, z + f.nz)) continue;
      let clash = false;
      for (let i = 0; i < posters.length; i += POSTER_STRIDE) if (Math.hypot(posters[i] - x, posters[i + 2] - z) < 0.85) clash = true;
      if (clash) continue;
      let m = motif >= 0 && n === 0 ? motif : Math.floor(seed(x, z, 40) * 12);
      if (winter && (m === 8 || m === 1)) m = m === 8 ? 9 : 4;        // im Winter kein Freibad und kein Kino unter Sternen
      if (m === first) m = (m + 1 + Math.floor(seed(x, z, 41) * 10)) % 12;   // nie zwei gleiche nebeneinander
      first = m;
      const y = yAt(x, z) + 0.92;
      posters.push(x, y, z, yaw, m, lit, 1);
      inst.push(PROP.plakatrahmen, x, y, z, yaw, 1, Math.floor(seed(f.ax, f.az, 42) * 3), 0, 1);   // ein Rahmenton je Wand
      n++;
    }
    // daneben ein kleiner Veranstaltungszettel, mit Klebestreifen direkt an der Wand – nur wo neben dem Rahmen noch Wand ist
    const off = pair ? 1.1 : 0.6;
    if (n && !lit && notes < MAX_NOTES && p.room >= 2 * off + 0.32 && seed(f.ax + a, f.az, 43) < 0.6) {
      const at = a + (seed(f.ax + a, f.az, 44) < 0.5 ? -off : off);
      const x = f.ax + f.tx * at + f.nx * 0.006, z = f.az + f.tz * at + f.nz * 0.006;
      if (at > 0.4 && at < f.len - 0.4 && x >= 0 && z >= 0 && x < T && z < T && !nearDoor(x, z, 0.3)) {
        posters.push(x, yAt(x, z) + 1.18 + seed(x, z, 45) * 0.22, z, yaw + (seed(x, z, 46) - 0.5) * 0.02, Math.floor(seed(x, z, 47) * 12), 0, 0.4);
        notes++;
      }
    }
    if (n) spots.push(SPOT.poster, f.ax + f.tx * a + f.nx * 1.5, yAt(f.ax + f.tx * a, f.az + f.tz * a), f.az + f.tz * a + f.nz * 1.5, yawOf(-f.nx, -f.nz));
    return n > 0;
  }
  /**
   * Freie Wandfläche für Plakate an der Wand f, möglichst nahe am Fußpunkt: { a, room } oder null.
   * Fensterlose Wände sind überall frei; bei Lochfenstern bleibt der Pfeiler zwischen zwei Fensterachsen
   * (die Fassade teilt jede Wand in Felder von rund 3,1 m, das Fenster sitzt mittig und ist höchstens 47 % breit).
   * Ladenzeilen, Fensterbänder und Glasfassaden haben keine freie Fläche.
   */
  function pier(f) {
    if (col.band && col.band[f.b * 2] === col.band[f.b * 2]) return null;          // Schaufenster
    const lay = col.lay ? col.lay[f.b] : 0;
    const cells = f.len >= 2.4 ? Math.max(1, Math.round(f.len / 3.1)) : 0;
    if (lay === LAY_BLANK || !cells) return f.len >= 1.6 ? { a: Math.min(f.len - 0.95, Math.max(0.95, f.t * f.len)), room: f.len - 0.2 } : null;
    if (lay !== LAY_PUNCHED || cells < 2) return null;
    const j = Math.min(cells - 1, Math.max(1, Math.round(f.t * cells))), cw = f.len / cells;
    return { a: j * cw, room: cw * 0.53 - 0.06 };
  }

  limit = LIMIT.stops;
  // ── 2. Haltestellen: Plakatvitrine (schwach leuchtend) an der nächsten Hauswand, davor wartet man
  const poi = layers.poi;
  if (poi) {
    const k = T / poi.extent, seen = [];
    for (const p of poi.features) {
      if (p.type !== 1 || (p.props.class !== 'railway' && p.props.class !== 'bus')) continue;
      const x = p.geom[0] * k, z = p.geom[1] * k;
      if (x < 0 || z < 0 || x >= T || z >= T || seen.some((q) => Math.hypot(q[0] - x, q[1] - z) < 30)) continue;
      seen.push([x, z]);
      // Vitrine: an der nächsten Wand mit freier Fläche – erst am Ort selbst, dann ein paar Schritte ringsum
      let f = null, at = null;
      for (const [dx, dz] of [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]]) { f = facadeNear(col, x + dx, z + dz); at = f ? pier(f) : null; if (at) break; }
      const vitrine = at ? posterPair(f, at, -1, 1) : false;
      // Bank mit dem Rücken zur Wand: neben der Vitrine – oder, wo keine hängt, an der nächsten Hauswand (nie vor einem Schaufenster)
      const wall = vitrine ? f : facadeNear(col, x, z);
      if (wall && (vitrine || !(col.band && col.band[wall.b * 2] === col.band[wall.b * 2]))) {
        const a = vitrine ? at.a : wall.t * wall.len, side = seed(x, z, 51) < 0.5 ? -1 : 1;
        for (const dir of [side, -side]) {
          const ab = a + dir * (vitrine ? 2.1 : 0.4), bx = wall.ax + wall.tx * ab + wall.nx * 0.5, bz = wall.az + wall.tz * ab + wall.nz * 0.5;
          if (ab > 1.1 && ab < wall.len - 1.1 && free(bx, bz, 0.95, { n: [wall.nx, wall.nz] })) {
            put(PROP.bank, bx, yAt(bx, bz), bz, yawOf(wall.nx, wall.nz), 1, Math.floor(seed(bx, bz, 72) * 3));
            solid(bx + wall.tx * 0.5, bz + wall.tz * 0.5, 0.42, 0.9); solid(bx - wall.tx * 0.5, bz - wall.tz * 0.5, 0.42, 0.9); claim(bx, bz, 1.1);
            break;
          }
        }
      }
      // Warteplatz: der nächste freie Fleck am Rand der Fahrbahn, nie darauf
      search: for (const r of [1.5, 2.6, 3.8, 5.2, 7]) for (let k = 0; k < 8; k++) {
        const a = k * 0.785 + seed(x, z, 52) * 0.7, sx = x + Math.sin(a) * r, sz = z + Math.cos(a) * r;
        if (free(sx, sz, 0.45)) { spots.push(SPOT.stop, sx, yAt(sx, sz), sz, seed(x, z, 50) * 6.28); break search; }
      }
    }
  }

  limit = LIMIT.houses;
  // ── 3. Häuser: an langen ruhigen Wänden ein Anschlag; im Wohnviertel Kübel an der Tür, auf dem Land Holz an der Wand
  const count = col.bld.length / 2, v = col.verts, quiet = count < 260;
  // Anschläge gehören in die dichte Stadt; im Wohnviertel und im Dorf hängt nur hier und da ein Brett
  const posterShare = count > 1200 ? 0.3 : count > 500 ? 0.07 : 0.025;
  for (let b = 0; b < count; b++) {
    if (col.y[b * 2] > -1e4) continue;                                         // aufgeständerte Bauteile
    const r = col.bld[b * 2], start = col.rings[r * 2], n = col.rings[r * 2 + 1];
    const cx = (col.bbox[b * 4] + col.bbox[b * 4 + 2]) / 2, cz = (col.bbox[b * 4 + 1] + col.bbox[b * 4 + 3]) / 2;
    if (cx < 0 || cz < 0 || cx >= T || cz >= T) continue;
    const hb = seed(cx, cz, 60), shop = col.band && col.band[b * 2] === col.band[b * 2];
    const size = Math.max(col.bbox[b * 4 + 2] - col.bbox[b * 4], col.bbox[b * 4 + 3] - col.bbox[b * 4 + 1]);
    const dx = col.door ? col.door[b * 2] : NaN, dz = col.door ? col.door[b * 2 + 1] : NaN;
    // Anschlag: nur an Wänden, vor denen man geht (Fußweg oder ruhige Straße in der Nähe)
    if (!shop && hb < posterShare && size > 9) {
      const i = Math.floor(seed(cx, cz, 61) * n), j = (i + 1) % n;
      const f = facadeNear(col, (v[(start + i) * 2] + v[(start + j) * 2]) / 2, (v[(start + i) * 2 + 1] + v[(start + j) * 2 + 1]) / 2);
      if (f && f.b === b && f.len > 6 && f.top - yAt(f.x, f.z) > 4.5 && laneGap(f.x + f.nx * 3, f.z + f.nz * 3, true) < 6) posterPair(f, pier(f));
    }
    if (shop || dx !== dx) continue;
    const f = facadeNear(col, dx, dz);
    if (!f || f.b !== b) continue;
    // Kübel neben der Haustür
    if (hb > 0.5 && hb < 0.5 + (quiet ? 0.22 : 0.07)) {
      const side = seed(cx, cz, 62) < 0.5 ? -1 : 1, px = dx + f.tx * side * 0.95 + f.nx * 0.34, pz = dz + f.tz * side * 0.95 + f.nz * 0.34;
      if (free(px, pz, 0.36, { atDoor: true, n: [f.nx, f.nz] })) { put(PROP.topf, px, yAt(px, pz), pz, seed(px, pz, 24) * 6.28, 0.8 + seed(px, pz, 25) * 0.3, Math.floor(seed(px, pz, 26) * 4), winter ? 0 : FLAG.sway); solid(px, pz, 0.25, 0.45); claim(px, pz, 0.36); }
    }
    // Holzstapel: nur in lockerer Bebauung, an kleinen Häusern, Stirnseite zur Straße
    if (quiet && size < 17 && hb > 0.86) {
      const a = Math.min(f.len - 0.8, Math.max(0.8, f.t * f.len + (seed(cx, cz, 63) < 0.5 ? -2.4 : 2.4)));
      const hx = f.ax + f.tx * a + f.nx * 0.43, hz = f.az + f.tz * a + f.nz * 0.43;
      if (free(hx, hz, 0.6, { n: [f.nx, f.nz] })) { put(PROP.holzstapel, hx, yAt(hx, hz), hz, yawOf(f.tx, f.tz), 0.9 + seed(hx, hz, 64) * 0.5, Math.floor(seed(hx, hz, 65) * 3)); solid(hx, hz, 0.5, 0.55); claim(hx, hz, 0.6); }
    }
  }

  limit = LIMIT.shore;
  // ── 4. Ufer: am Kai Festmacher und Bänke mit Blick aufs Wasser, am freien Ufer Schilf und Steine
  const wl = layers.water;
  if (wl && water) {
    const k = T / wl.extent;
    let since = 1e9;
    for (const feat of wl.features) {
      if (feat.type !== 3 || feat.props.class === 'swimming_pool') continue;
      for (const ring of feat.geom) {
        const m = ring.length / 2;
        // Festmacher gehören an Fluss, See und Hafen – nicht an den Teich im Wohnviertel
        let around = 0;
        for (let i = 0; i < m; i++) { const j = (i + 1) % m; around += Math.hypot(ring[j * 2] - ring[i * 2], ring[j * 2 + 1] - ring[i * 2 + 1]) * k; }
        const harbour = around > 500 && feat.props.class !== 'pond';
        for (let i = 0; i < m; i++) {
          const j = (i + 1) % m, x0 = ring[i * 2] * k, z0 = ring[i * 2 + 1] * k, ex = ring[j * 2] * k - x0, ez = ring[j * 2 + 1] * k - z0, len = Math.hypot(ex, ez);
          if (len < 0.5) continue;
          const tx = ex / len, tz = ez / len;
          for (let d = 0; d < len; d += 6) {
            since += 6;
            const x = x0 + tx * d, z = z0 + tz * d;
            if (x < 3 || z < 3 || x > T - 3 || z > T - 3) continue;          // Schnittkante der Kachel, kein Ufer
            // Landseite bestimmen: dort trocken, gegenüber nass
            let nx = -tz, nz = tx;
            if (wet(x + nx * 7, z + nz * 7) && !wet(x - nx * 7, z - nz * 7)) { nx = -nx; nz = -nz; } else if (wet(x + nx * 7, z + nz * 7) || !wet(x - nx * 7, z - nz * 7)) continue;
            const hs = seed(x, z, 70);
            const built = laneGap(x + nx * 6, z + nz * 6, true) < 9;          // ein Weg oder eine Straße am Wasser: befestigtes Ufer
            if (since > 26 && hs < 0.6) { since = 0; spots.push(SPOT.water, x, yAt(x + nx, z + nz), z, yawOf(-nx, -nz)); }
            if (built) {
              if (hs > 0.80 && harbour && insideNear(col, x, z, 45)) {   // Festmacher nur am bebauten Kai, nicht am Parkufer
                const fx = x + nx * 0.6, fz = z + nz * 0.6;
                if (free(fx, fz, 0.3) && !typeNear(inst, PROP.festmacher, fx, fz, 14)) { put(PROP.festmacher, fx, yAt(fx, fz), fz, seed(fx, fz, 71) * 6.28); solid(fx, fz, 0.2, 0.45); claim(fx, fz, 0.4); }
              } else if (hs < 0.3) {
                const bx = x + nx * 2.2, bz = z + nz * 2.2;
                // Bank: Blick aufs Wasser, davor ein Meter frei
                if (free(bx, bz, 1.0) && !wet(bx - nx * 1.2, bz - nz * 1.2) && laneGap(bx - nx * 0.9, bz - nz * 0.9) > 0.1 && !typeNear(inst, PROP.bank, bx, bz, insideNear(col, bx, bz, 45) ? 17 : 40)) {   // am Stadtkai dichter als am Parkufer
                  const yaw = yawOf(-nx, -nz);
                  put(PROP.bank, bx, yAt(bx, bz), bz, yaw, 1, Math.floor(seed(bx, bz, 72) * 3));
                  solid(bx + tx * 0.5, bz + tz * 0.5, 0.42, 0.9); solid(bx - tx * 0.5, bz - tz * 0.5, 0.42, 0.9);
                  claim(bx, bz, 1.2);
                  spots.push(SPOT.bench, bx, yAt(bx, bz), bz, yaw);
                }
              }
            } else if (!insideNear(col, x, z, 30)) {
              // freies Ufer: Schilf im Flachen, Steine an der Wasserlinie – in Gruppen, nicht als Reihe
              if (hs > 0.55 && hs < 0.78) {
                const cnt = 2 + Math.floor(seed(x, z, 73) * 3);
                for (let q = 0; q < cnt; q++) {
                  const rx = x - nx * (0.2 + seed(x, z, 74 + q) * 0.9) + tx * (seed(x, z, 80 + q) - 0.5) * 3.2, rz = z - nz * (0.2 + seed(x, z, 74 + q) * 0.9) + tz * (seed(x, z, 80 + q) - 0.5) * 3.2;
                  if (rx >= 0 && rz >= 0 && rx < T && rz < T) put(PROP.schilf, rx, yAt(rx, rz) - 0.05, rz, seed(rx, rz, 86) * 6.28, 0.9 + seed(rx, rz, 87) * 0.8, 0, FLAG.sway);
                }
              } else if (hs < 0.16) {
                const sx = x + nx * (0.3 + hs * 4), sz = z + nz * (0.3 + hs * 4);
                if (free(sx, sz, 0.5)) { const sc = 0.8 + seed(sx, sz, 88) ** 2 * 2.6; put(PROP.steingruppe, sx, yAt(sx, sz), sz, seed(sx, sz, 89) * 6.28, sc, Math.floor(seed(sx, sz, 90) * 3)); if (sc > 2.2) solid(sx, sz, 0.45 * sc * 0.6, 0.3); }
              }
            }
          }
        }
      }
    }
  }

  limit = LIMIT.rock;
  // ── 5. Fels und Geröll: Steine in abgestufter Größe, viele kleine, wenige große
  const lc = layers.landcover;
  if (lc) {
    const k = T / lc.extent;
    let stones = 0;
    for (const feat of lc.features) {
      if (feat.type !== 3 || (feat.props.class !== 'rock' && feat.props.class !== 'sand')) continue;
      for (const ring of feat.geom) {
        for (let i = 0; i < ring.length / 2 && stones < 70; i++) {
          const x = ring[i * 2] * k + (seed(ring[i * 2], ring[i * 2 + 1], 91) - 0.5) * 14, z = ring[i * 2 + 1] * k + (seed(ring[i * 2], ring[i * 2 + 1], 92) - 0.5) * 14;
          if (seed(x, z, 93) > 0.45 || !free(x, z, 0.5)) continue;
          const sc = 0.8 + seed(x, z, 94) ** 3 * 5;
          put(PROP.steingruppe, x, yAt(x, z), z, seed(x, z, 95) * 6.28, sc, Math.floor(seed(x, z, 96) * 3));
          if (sc > 2.4) solid(x, z, 0.3 * sc, 0.12 * sc);
          claim(x, z, 0.5 * sc); stones++;
        }
      }
    }
  }

  // ── 6. Wege durch Wald und Feld: Holz am Wegrand, wo Wald ist; Steine am Saum – in ruhigem, unregelmäßigem Abstand
  if (roads && lc) {
    const k = T / lc.extent, woods = [];
    for (const feat of lc.features) {
      if (feat.type !== 3 || feat.props.class !== 'wood') continue;
      for (const ring of feat.geom) {
        let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
        for (let i = 0; i < ring.length; i += 2) { const x = ring[i] * k, z = ring[i + 1] * k; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
        if (x1 > 0 && z1 > 0 && x0 < T && z0 < T) woods.push({ ring, x0, z0, x1, z1 });
      }
    }
    const inWood = (x, z) => {
      let inside = false;
      for (const w of woods) {
        if (x < w.x0 || z < w.z0 || x > w.x1 || z > w.z1) continue;
        const r = w.ring;
        for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
          const zi = r[i + 1] * k, zj = r[j + 1] * k;
          if ((zi > z) !== (zj > z) && x < ((r[j] - r[i]) * k * (z - zi)) / (zj - zi) + r[i] * k) inside = !inside;
        }
      }
      return inside;
    };
    const p = roads.pts, ix = roads.idx;
    let piles = 0;
    for (let i = 0; i < ix.length && piles < 60; i += 5) {
      const start = ix[i], n = ix[i + 1], cls = ix[i + 2], half = ix[i + 4] / 20;
      if (cls === LANE_TRAM || half > 3.6) continue;                           // nur Wege und schmale Sträßchen
      let run = 18 + seed(p[start * 2], p[start * 2 + 1], 101) * 40;
      for (let q = 0; q < n - 1; q++) {
        const a = (start + q) * 2, ex = p[a + 2] - p[a], ez = p[a + 3] - p[a + 1], len = Math.hypot(ex, ez) || 1;
        run -= len;
        if (run > 0) continue;
        run = 32 + seed(p[a], p[a + 1], 102) * 60;
        const tx = ex / len, tz = ez / len, side = seed(p[a], p[a + 1], 103) < 0.5 ? -1 : 1, hx = seed(p[a], p[a + 1], 104);
        const off = half + 1.0 + hx * 0.8, x = p[a] + tz * side * off, z = p[a + 1] - tx * side * off;
        if (insideNear(col, x, z, 35) || !free(x, z, 0.7)) continue;            // am Haus steht anderes
        if (inWood(x, z)) {
          if (hx < 0.34) { const sc = 1 + seed(x, z, 105) * 0.7; put(PROP.holzstapel, x, yAt(x, z), z, yawOf(tx, tz), sc, Math.floor(seed(x, z, 65) * 3), 0, 0.8 + seed(x, z, 106) * 0.5); solid(x, z, 0.5 * sc, 0.5); claim(x, z, 0.8 * sc); piles++; }
          else if (hx < 0.7) { const sc = 0.7 + seed(x, z, 107) ** 2 * 1.6; put(PROP.steingruppe, x, yAt(x, z) - 0.04, z, seed(x, z, 89) * 6.28, sc, Math.floor(seed(x, z, 90) * 3)); claim(x, z, 0.5 * sc); piles++; }
        } else if (hx < 0.16) { const sc = 0.6 + seed(x, z, 107) * 0.9; put(PROP.steingruppe, x, yAt(x, z) - 0.04, z, seed(x, z, 89) * 6.28, sc, Math.floor(seed(x, z, 90) * 3)); claim(x, z, 0.5 * sc); piles++; }
      }
    }
  }

  limit = LIMIT.road;
  // ── 7. Fahrbahnen: Gullys am Bordstein, in ruhigem Abstand
  if (roads) {
    const p = roads.pts, ix = roads.idx;
    let gullies = 0;
    for (let i = 0; i < ix.length && gullies < 48; i += 5) {
      const start = ix[i], n = ix[i + 1], cls = ix[i + 2], half = ix[i + 4] / 20;
      if (cls === LANE_TRAM || cls === LANE_WALK || half < 2.4 || half > 6) continue;
      let run = 12 + seed(p[start * 2], p[start * 2 + 1], 97) * 20;
      for (let q = 0; q < n - 1; q++) {
        const a = (start + q) * 2, ex = p[a + 2] - p[a], ez = p[a + 3] - p[a + 1], len = Math.hypot(ex, ez) || 1;
        run -= len;
        if (run > 0) continue;
        run = 34;
        const tx = ex / len, tz = ez / len, gx = p[a] + tz * (half - 0.32), gz = p[a + 1] - tx * (half - 0.32);
        if (gx < 0 || gz < 0 || gx >= T || gz >= T || wet(gx, gz) || insideAny(col, gx, gz) || !insideNear(col, gx, gz, 22)) continue;   // Gullys nur, wo Häuser an der Straße stehen
        put(PROP.gully, gx, yAt(gx, gz) - 0.012, gz, yawOf(tx, tz));
        gullies++;
      }
    }
  }

  const count2 = inst.length / PROP_STRIDE;
  if (!count2 && !spots.length) return null;
  return { inst: new Float32Array(inst), posters: new Float32Array(posters), solids: new Float32Array(solids), spots: new Float32Array(spots), count: count2 };
}

/** Steht im Umkreis schon eines dieser Art? (Wiedererkennbares wiederholt sich in einer Straße nur sparsam.) */
function typeNear(inst, type, x, z, r) {
  for (let i = 0; i < inst.length; i += PROP_STRIDE) if (inst[i] === type && Math.hypot(inst[i + 1] - x, inst[i + 3] - z) < r) return true;
  return false;
}

/** Liegt ein Haus näher als r? (grob, über die Umrisskästen) */
function insideNear(col, x, z, r) {
  const b = col.bbox;
  for (let i = 0; i < b.length; i += 4) if (x > b[i] - r && z > b[i + 1] - r && x < b[i + 2] + r && z < b[i + 3] + r) return true;
  return false;
}
