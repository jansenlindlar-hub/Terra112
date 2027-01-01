// Bäume: echte 3D-Bäume nahe der Kamera, daraus gerenderte Fernbilder in der Distanz.
//
//   Arten      Sechs Baumgestalten (Eiche, Linde, Birke, Fichte, Kiefer, Strauch) wachsen beim
//              ersten Bedarf aus wenigen Kennzahlen: Stamm und Äste als verjüngte Schläuche,
//              das Laub als Zweigbilder. Rinde und Laub sind Fotos aus der Bibliothek.
//   Nah        Jede Art ist ein instanziertes Mesh; die nächsten Bäume um die Kamera werden
//              laufend eingetragen (Obergrenze je Stufe), mit Wind und Schatten.
//   Fern       Von jeder Art wird einmal ein Bild von der Seite und von oben aufgenommen –
//              aus genau diesen 3D-Bäumen, damit nah und fern zusammenpassen. Je Kachel
//              zeichnet ein einziger instanzierter Aufruf alle Bäume als Bildflächen.
//   Übergang   Beide Darstellungen blenden über ein Raster ineinander (jeder Baum an einer
//              etwas anderen Entfernung) – nichts springt.
// Fehlt die Bibliothek oder läuft die einfache Stufe, bleiben es die gemalten Kronen von früher.

import * as THREE from '../../vendor/three.min.js';
import { rng } from '../core/math.js';
import { loadTexture, loadArea } from '../library/library.js';
import { TREES } from '../data/palette.js';
import { TREE_STRIDE, SPECIES } from '../data/build/trees.js';
import { createBillboardMaterial, createBillboardDepthMaterial, createBarkMaterial, createLeafMaterial, createLeafDepthMaterial, treeLod } from './materials/trees.js';

export const ATLAS_COLS = 8;
const CELL = 256;

/** Obergrenzen je Qualitätsstufe: Bäume je Kachel, 3D-Bäume um die Kamera. */
export const treeBudget = (tierId) => (tierId === 'high' ? { perTile: 9000, near: 220, range: 170 } : tierId === 'medium' ? { perTile: 5200, near: 56, range: 120 } : { perTile: 1400, near: 0, range: 0 });

// ───────────────────────────────────────────────────────────── Arten ──
//
// Maße in Metern für einen ausgewachsenen Baum; jeder Standort skaliert seinen Baum daraus.

const KINDS = [
  { id: 'oak', bark: 'bark-oak', leaf: 'leaf-oak', deciduous: true, height: 15, trunk: 0.36, crown: [0.3, 1.0], leader: 0.55,
    main: { count: 10, angle: [72, 24], len: [0.42, 0.3], gnarl: 0.3, lift: 0.07 }, sub: { count: 6, angle: 46, len: 0.5, gnarl: 0.4, lift: 0.03 }, twigs: { n: 8, size: 2.7 } },
  { id: 'linden', bark: 'bark-willow', leaf: 'leaf-ash', deciduous: true, height: 19, trunk: 0.3, crown: [0.26, 1.0], leader: 0.96,
    main: { count: 15, angle: [78, 30], len: [0.27, 0.12], gnarl: 0.2, lift: 0.09, belly: 0.55 }, sub: { count: 5, angle: 42, len: 0.5, gnarl: 0.34, lift: 0.02 }, twigs: { n: 7, size: 2.5 } },
  { id: 'birch', bark: 'bark-birch', leaf: 'leaf-aspen', deciduous: true, height: 16, trunk: 0.19, crown: [0.34, 1.0], leader: 0.97,
    main: { count: 14, angle: [48, 22], len: [0.24, 0.1], gnarl: 0.2, lift: 0.04, belly: 0.45 }, sub: { count: 5, angle: 38, len: 0.6, gnarl: 0.3, lift: -0.16 }, twigs: { n: 7, size: 2.0 } },
  { id: 'spruce', bark: 'bark-pine', leaf: 'leaf-pine', deciduous: false, conifer: true, height: 22, trunk: 0.26, whorls: 17, perWhorl: 6, reach: 0.22, twigs: { n: 4, size: 2.3 } },
  { id: 'pine', bark: 'bark-pine', leaf: 'leaf-pine', deciduous: false, height: 18, trunk: 0.27, crown: [0.56, 1.0], leader: 0.8,
    main: { count: 9, angle: [84, 30], len: [0.3, 0.2], gnarl: 0.36, lift: 0.1 }, sub: { count: 5, angle: 50, len: 0.5, gnarl: 0.4, lift: 0.06 }, twigs: { n: 7, size: 2.3 } },
  { id: 'shrub', bark: 'bark-oak', leaf: 'leaf-oak', deciduous: true, height: 3, trunk: 0.05, shrub: true, stems: 9, twigs: { n: 7, size: 1.5 } },
];

// Laubfarben (linear), je Jahreszeit; Nadelholz bleibt grün
const LEAF = {
  spring: [[0.105, 0.19, 0.04], [0.09, 0.17, 0.035], [0.12, 0.2, 0.045]],
  summer: [[0.062, 0.125, 0.028], [0.05, 0.108, 0.024], [0.075, 0.135, 0.03], [0.058, 0.115, 0.034]],
  autumn: [[0.34, 0.215, 0.03], [0.3, 0.125, 0.022], [0.22, 0.075, 0.02], [0.13, 0.15, 0.03], [0.36, 0.26, 0.045]],
  winter: [[0.12, 0.1, 0.082], [0.105, 0.088, 0.072], [0.135, 0.11, 0.088]],
  conifer: [[0.04, 0.078, 0.036], [0.046, 0.086, 0.038], [0.036, 0.07, 0.04]],
  pine: [[0.045, 0.08, 0.03], [0.05, 0.085, 0.034]],
};
const SEASON_KEY = ['winter', 'spring', 'summer', 'autumn'];

// ─────────────────────────────────────────────────────── Wachstum ──

const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; v[0] /= l; v[1] /= l; v[2] /= l; return v; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const frame = (d) => { const u = norm(cross(d, Math.abs(d[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0])); return [u, cross(d, u)]; };

/**
 * Lässt einen Baum wachsen.
 * @returns {{bark, leaves, height, radius}} Rohdaten zweier Netze (Rinde, Laub)
 */
function grow(kind, seed, fine) {
  const rand = rng(seed);
  // Auf der mittleren Stufe genügen weniger Ringe und Kanten je Ast – das Laub verdeckt das meiste
  const cut = (n, min) => (fine ? n : Math.max(min, Math.round(n * 0.62)));
  const H = kind.height;
  const bark = { pos: [], nrm: [], uv: [], wind: [], idx: [] };
  const cards = [];   // Zweigbilder: Ansatz, Richtung, Größe

  // Ast: verjüngter Schlauch entlang einer leicht gekrümmten Linie
  const tube = (origin, dir, length, r0, r1, sectionsFull, radialFull, gnarl, lift, flex) => {
    const sections = cut(sectionsFull, 2), radial = cut(radialFull, 3);
    const pts = [];
    const p = origin.slice(), d = norm(dir.slice());
    const base = bark.pos.length / 3;
    let along = 0;
    for (let i = 0; i <= sections; i++) {
      const t = i / sections, r = Math.max(0.012, r0 + (r1 - r0) * t);
      pts.push({ p: p.slice(), d: d.slice(), r, t });
      const [u, v] = frame(d);
      const sway = Math.pow(Math.max(0, p[1]) / H, 1.6);
      for (let j = 0; j <= radial; j++) {
        const a = (j / radial) * 6.2832, c = Math.cos(a), s = Math.sin(a);
        const nx = u[0] * c + v[0] * s, ny = u[1] * c + v[1] * s, nz = u[2] * c + v[2] * s;
        bark.pos.push(p[0] + nx * r, p[1] + ny * r, p[2] + nz * r);
        bark.nrm.push(nx, ny, nz);
        bark.uv.push((j / radial) * Math.max(1, Math.round(r * 5)), along / 1.6);
        bark.wind.push(sway, flex * t);
      }
      if (i < sections) {
        const row = radial + 1;
        for (let j = 0; j < radial; j++) {
          const a = base + i * row + j, b = a + 1, c2 = a + row, e = c2 + 1;
          bark.idx.push(a, c2, b, b, c2, e);
        }
      }
      const step = length / sections, bend = sectionsFull / sections;
      d[0] += (rand() - 0.5) * gnarl * bend; d[1] += ((rand() - 0.5) * gnarl * 0.6 + lift) * bend; d[2] += (rand() - 0.5) * gnarl * bend;
      norm(d);
      p[0] += d[0] * step; p[1] += d[1] * step; p[2] += d[2] * step;
      along += step;
    }
    return pts;
  };
  const at = (pts, t) => {
    const f = Math.min(pts.length - 1.001, Math.max(0, t * (pts.length - 1))), i = Math.floor(f), k = f - i, a = pts[i], b = pts[i + 1];
    return { p: [a.p[0] + (b.p[0] - a.p[0]) * k, a.p[1] + (b.p[1] - a.p[1]) * k, a.p[2] + (b.p[2] - a.p[2]) * k], d: norm([a.d[0] + (b.d[0] - a.d[0]) * k, a.d[1] + (b.d[1] - a.d[1]) * k, a.d[2] + (b.d[2] - a.d[2]) * k]), r: a.r + (b.r - a.r) * k };
  };
  // Richtung eines Seitenastes: vom Mutterast um "angle" abgespreizt, rundum verteilt
  const offshoot = (d, angleDeg, azimuth) => {
    const [u, v] = frame(d), th = (angleDeg * Math.PI) / 180, s = Math.sin(th), c = Math.cos(th);
    return norm([d[0] * c + (u[0] * Math.cos(azimuth) + v[0] * Math.sin(azimuth)) * s, d[1] * c + (u[1] * Math.cos(azimuth) + v[1] * Math.sin(azimuth)) * s, d[2] * c + (u[2] * Math.cos(azimuth) + v[2] * Math.sin(azimuth)) * s]);
  };
  // Laub entlang eines Astes: Zweigbilder, nach außen und zum Licht gerichtet
  const foliage = (pts, n, size, from = 0.3) => {
    for (let i = 0; i < n; i++) {
      const s = at(pts, from + (1 - from) * ((i + 0.6 * rand()) / Math.max(1, n - 0.4)));
      const out = norm([s.p[0], 0, s.p[2]]);
      const dir = norm([s.d[0] * 0.55 + out[0] * 0.5 + (rand() - 0.5) * 0.9, s.d[1] * 0.55 + 0.22 + (rand() - 0.5) * 0.7, s.d[2] * 0.55 + out[2] * 0.5 + (rand() - 0.5) * 0.9]);
      // jedes dritte Zweigbild liegt flach: von unten gesehen schließt das die Krone
      cards.push({ p: s.p, dir, size: size * (0.78 + rand() * 0.5), roll: rand() * 6.2832, flat: rand() < 0.34 });
    }
  };

  if (kind.conifer) {
    // Fichte: gerader Stamm, Astquirle, die nach oben kürzer werden; die unteren hängen
    const trunk = tube([0, -0.4, 0], [0, 1, 0], H + 0.4, kind.trunk, 0.02, 9, 6, 0.012, 0.02, 0);
    for (let w = 0; w < kind.whorls; w++) {
      const t = 0.1 + 0.86 * (w / (kind.whorls - 1)), s = at(trunk, t * H / (H + 0.4) + 0.02);
      const reach = (1 - t) * kind.reach * H + 0.45;
      const spin = rand() * 6.2832;
      for (let b = 0; b < kind.perWhorl; b++) {
        const az = spin + (b / kind.perWhorl) * 6.2832 + (rand() - 0.5) * 0.5;
        const pts = tube(s.p, offshoot([0, 1, 0], 96 - 34 * t + (rand() - 0.5) * 10, az), reach * (0.85 + rand() * 0.3), Math.max(0.02, s.r * 0.34), 0.012, 3, 3, 0.1, 0.035 - 0.05 * (1 - t), 0.5);
        // Nadelzweige: flach aufliegend (von oben gesehen), hängend (von der Seite) und quer zum Ast (von vorn)
        const n = Math.max(1, Math.round(reach / 1.25));
        for (let i = 0; i < n; i++) {
          const q = at(pts, (i + 0.6) / n);
          const sz = kind.twigs.size * (0.62 + 0.5 * (1 - t)) * (0.85 + rand() * 0.3);
          const across = norm(cross([0, 1, 0], q.d));
          cards.push({ p: q.p, dir: norm([q.d[0], q.d[1] - 0.12, q.d[2]]), size: sz, roll: 0, flat: true });
          cards.push({ p: [q.p[0], q.p[1] - sz * 0.28, q.p[2]], dir: norm([q.d[0], q.d[1] - 0.3, q.d[2]]), size: sz, roll: 0, hang: true });
          if (i % 2 === 0) cards.push({ p: [q.p[0] - across[0] * sz * 0.5, q.p[1] - sz * 0.3, q.p[2] - across[2] * sz * 0.5], dir: norm([across[0], -0.12, across[2]]), size: sz, roll: 0, hang: true });
        }
      }
    }
    cards.push({ p: [0, H - 1.1, 0], dir: [0, 1, 0], size: 1.5, roll: rand() * 6.28 });
    cards.push({ p: [0, H - 1.6, 0], dir: [0, 1, 0], size: 1.7, roll: rand() * 6.28 + 1.57 });
  } else if (kind.shrub) {
    for (let s = 0; s < kind.stems; s++) {
      const az = (s / kind.stems) * 6.2832 + rand() * 0.6;
      const pts = tube([Math.cos(az) * 0.15, -0.2, Math.sin(az) * 0.15], offshoot([0, 1, 0], 22 + rand() * 40, az), H * (0.55 + rand() * 0.4), kind.trunk, 0.012, 3, 3, 0.34, 0.04, 0.6);
      foliage(pts, kind.twigs.n, kind.twigs.size, 0.08);
    }
    for (let i = 0; i < 10; i++) {
      const az = rand() * 6.2832, up = 0.25 + rand() * 0.9;
      cards.push({ p: [Math.cos(az) * 0.3, H * (0.05 + rand() * 0.4), Math.sin(az) * 0.3], dir: norm([Math.cos(az), up, Math.sin(az)]), size: kind.twigs.size * (1.0 + rand() * 0.5), roll: rand() * 6.28 });
    }
  } else {
    // Laubbaum (und Kiefer): Stamm, Hauptäste über die Kronenhöhe verteilt, je Ast einige Seitenäste
    const top = H * kind.leader;
    const trunk = tube([0, -0.4, 0], [0, 1, 0], top + 0.4, kind.trunk, kind.leader > 0.9 ? 0.03 : kind.trunk * 0.42, 7, 7, 0.05, 0.03, 0);
    const m = kind.main, sb = kind.sub;
    let az = rand() * 6.2832;
    for (let b = 0; b < m.count; b++) {
      const f = (b + 0.3 + 0.4 * rand()) / m.count;                      // 0 unten … 1 oben in der Krone
      const y = (kind.crown[0] + (kind.crown[1] - kind.crown[0]) * f) * H;
      const s = at(trunk, Math.min(1, (y + 0.4) / (top + 0.4)));
      az += 2.39996 + (rand() - 0.5) * 0.7;                               // goldener Winkel: gleichmäßig rundum
      const belly = m.belly ? 1 + m.belly * Math.sin(Math.PI * Math.min(1, f * 1.15)) - m.belly * 0.5 : 1;
      const len = (m.len[0] + (m.len[1] - m.len[0]) * f) * H * belly * (0.85 + rand() * 0.3);
      const pts = tube(s.p, offshoot(s.d, m.angle[0] + (m.angle[1] - m.angle[0]) * f + (rand() - 0.5) * 12, az), len, Math.max(0.03, s.r * (0.5 - 0.15 * f)), 0.025, 5, 5, m.gnarl, m.lift, 0.35);
      let az2 = rand() * 6.2832;
      for (let c = 0; c < sb.count; c++) {
        const q = at(pts, 0.3 + 0.66 * ((c + rand() * 0.7) / sb.count));
        az2 += 2.39996;
        const sub = tube(q.p, offshoot(q.d, sb.angle + (rand() - 0.5) * 20, az2), len * sb.len * (0.7 + rand() * 0.5), Math.max(0.02, q.r * 0.6), 0.012, 3, 3, sb.gnarl, sb.lift, 0.8);
        foliage(sub, kind.twigs.n, kind.twigs.size);
      }
      foliage(pts, 4, kind.twigs.size * 1.15, 0.42);
    }
    if (kind.leader <= 0.9) {
      // der Stamm teilt sich: zwei, drei steile Äste tragen die Kronenspitze
      const s = trunk[trunk.length - 1];
      for (let b = 0; b < 3; b++) {
        const pts = tube(s.p, offshoot(s.d, 16 + rand() * 20, az + b * 2.1), (H - top) * (1.0 + rand() * 0.3) + 1, s.r * 0.72, 0.03, 4, 5, 0.26, 0.05, 0.5);
        let az2 = rand() * 6.28;
        for (let c = 0; c < 4; c++) {
          const q = at(pts, 0.35 + 0.6 * (c / 4)); az2 += 2.4;
          foliage(tube(q.p, offshoot(q.d, 50, az2), 2.2 + rand() * 1.6, Math.max(0.02, q.r * 0.5), 0.012, 3, 3, 0.4, 0.04, 0.8), kind.twigs.n, kind.twigs.size);
        }
        foliage(pts, 2, kind.twigs.size * 1.1, 0.7);
      }
    } else foliage(trunk, 3, kind.twigs.size, 0.9);
  }

  // Krone vermessen: Mitte und Ausdehnung des Laubs
  let cx = 0, cy = 0, cz = 0, radius = 0.5, topY = H;
  for (const c of cards) { cx += c.p[0]; cy += c.p[1]; cz += c.p[2]; }
  const cn = Math.max(1, cards.length);
  cx /= cn; cy /= cn; cz /= cn;
  let spread = 0;
  for (const c of cards) {
    const tip = [c.p[0] + c.dir[0] * c.size, c.p[1] + c.dir[1] * c.size, c.p[2] + c.dir[2] * c.size];
    radius = Math.max(radius, Math.hypot(tip[0], tip[2]), Math.hypot(c.p[0], c.p[2]));
    topY = Math.max(topY, tip[1]);
    spread = Math.max(spread, Math.hypot(c.p[0] - cx, (c.p[1] - cy) * 0.8, c.p[2] - cz));
  }

  // Zweigbilder als Vierecke; Normalen wie bei einer Kugel um die Kronenmitte (weiches Licht statt Bretter),
  // innen und unten dunkler (dort kommt wenig Himmel an)
  const leaves = { pos: [], nrm: [], uv: [], col: [], wind: [], idx: [] };
  for (const c of cards) {
    // flach: liegt waagerecht; hängend: steht senkrecht; sonst beliebig um den Zweig gedreht
    const side = c.hang ? norm([-c.dir[0] * c.dir[1], 1 - c.dir[1] * c.dir[1], -c.dir[2] * c.dir[1]]) : norm(cross(c.dir, [Math.cos(c.roll), c.flat ? 4 : 0.35, Math.sin(c.roll)]));
    const face = norm(cross(side, c.dir));
    const h = c.size * 0.5, base = leaves.pos.length / 3;
    const mid = [c.p[0] + c.dir[0] * h, c.p[1] + c.dir[1] * h, c.p[2] + c.dir[2] * h];
    const out = norm([mid[0] - cx, (mid[1] - cy) * 0.9 + 0.15 * spread, mid[2] - cz]);
    const depth = Math.min(1, Math.hypot(mid[0] - cx, (mid[1] - cy) * 0.8, mid[2] - cz) / Math.max(0.5, spread));
    const ao = (0.42 + 0.58 * Math.pow(depth, 1.3)) * (0.86 + 0.14 * Math.min(1, Math.max(0, (mid[1] - cy) / Math.max(0.5, spread) * 0.5 + 0.5)));
    const sway = Math.pow(Math.max(0, mid[1]) / H, 1.6);
    for (const [sx, sy] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
      leaves.pos.push(c.p[0] + side[0] * sx * h + c.dir[0] * sy * c.size, c.p[1] + side[1] * sx * h + c.dir[1] * sy * c.size, c.p[2] + side[2] * sx * h + c.dir[2] * sy * c.size);
      const n = norm([out[0] * 0.72 + face[0] * 0.28 * (face[1] < 0 ? -1 : 1), out[1] * 0.72 + Math.abs(face[1]) * 0.28, out[2] * 0.72 + face[2] * 0.28 * (face[1] < 0 ? -1 : 1)]);
      leaves.nrm.push(n[0], n[1], n[2]);
      leaves.uv.push(sx * 0.5 + 0.5, sy);
      leaves.col.push(ao, ao, ao);
      leaves.wind.push(sway, 0.35 + 0.65 * sy);
    }
    leaves.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return { bark, leaves, height: topY, radius };
}

function geometryOf(part, withColor) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(part.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(part.nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(part.uv, 2));
  g.setAttribute('aWind', new THREE.Float32BufferAttribute(part.wind, 2));
  if (withColor) g.setAttribute('color', new THREE.Float32BufferAttribute(part.col, 3));
  g.setIndex(part.idx.length > 65535 ? new THREE.Uint32BufferAttribute(part.idx, 1) : new THREE.Uint16BufferAttribute(part.idx, 1));
  return g;
}

// ───────────────────────────────────── Gemalte Kronen (Rückfall) ──
//
// Die Darstellung von früher: Helligkeitsbilder, die ihre Farbe beim Pflanzen bekommen.

const S = CELL;

function blob(ctx, x, y, r, lum, rand) {
  for (let i = 0; i < 6; i++) {
    const a = rand() * 6.283, d = rand() * r * 0.75, rr = r * (0.35 + rand() * 0.4);
    const l = Math.max(20, Math.min(255, lum + (rand() - 0.5) * 26));
    ctx.fillStyle = `rgb(${l | 0},${l | 0},${l | 0})`;
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, rr, 0, 6.283); ctx.fill();
  }
}
function paintedTrunk(ctx, rand, top) {
  ctx.strokeStyle = 'rgb(58,50,44)';
  ctx.lineCap = 'round';
  ctx.lineWidth = 13; ctx.beginPath(); ctx.moveTo(128, 256); ctx.quadraticCurveTo(124 + rand() * 8, 200, 128, top); ctx.stroke();
  ctx.lineWidth = 6;
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(128, top + 30 + i * 12); ctx.lineTo(128 + (i % 2 ? 1 : -1) * (30 + rand() * 30), top - 10 - rand() * 30); ctx.stroke(); }
}
function broadleafSide(ctx, seed, rx, ry, cy) {
  const rand = rng(seed);
  paintedTrunk(ctx, rand, cy + ry * 0.35);
  for (const [count, lum, ox, oy] of [[150, 78, 0, 0], [120, 128, -4, -8], [70, 186, -14, -20]]) {
    for (let i = 0; i < count; i++) {
      const a = rand() * 6.283, d = Math.sqrt(rand());
      const x = 128 + Math.cos(a) * d * rx + ox, y = cy + Math.sin(a) * d * ry + oy;
      blob(ctx, x, y, 9 + rand() * 12, lum * (0.72 + 0.4 * (1 - (y - (cy - ry)) / (2 * ry))), rand);
    }
  }
}
function broadleafTop(ctx, seed) {
  const rand = rng(seed);
  for (const [count, lum, o] of [[170, 96, 0], [130, 150, -6], [60, 200, -14]]) {
    for (let i = 0; i < count; i++) {
      const a = rand() * 6.283, d = Math.sqrt(rand()) * 108;
      blob(ctx, 128 + Math.cos(a) * d + o, 128 + Math.sin(a) * d + o, 9 + rand() * 12, lum * (1.1 - (d / 108) * 0.3), rand);
    }
  }
}
function coniferSide(ctx, seed) {
  const rand = rng(seed);
  ctx.fillStyle = 'rgb(54,46,40)'; ctx.fillRect(123, 215, 10, 41);
  const tiers = 9;
  for (let k = 0; k < tiers; k++) {
    const t = k / (tiers - 1), yb = 236 - t * 196, hw = 74 - t * 62, th = 46 - t * 14;
    for (const [lum, dx] of [[70, 0], [120, -5]]) {
      ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
      ctx.beginPath(); ctx.moveTo(128 + dx, yb - th);
      for (let i = 0; i <= 7; i++) ctx.lineTo(128 + hw - (2 * hw * i) / 7 + dx, yb + (i % 2 ? -7 : 4) + rand() * 5);
      ctx.closePath(); ctx.fill();
    }
    for (let i = 0; i < 16; i++) blob(ctx, 128 + (rand() - 0.5) * 1.7 * hw - 5, yb - rand() * th * 0.7, 4 + rand() * 4, 150 + rand() * 50, rand);
  }
}
function coniferTop(ctx, seed) {
  const rand = rng(seed);
  for (let ring = 0; ring < 5; ring++) {
    const R = 112 - ring * 22, lum = 72 + ring * 30;
    ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
    ctx.beginPath();
    for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283 + ring * 0.3, r = i % 2 ? R * 0.55 : R * (0.9 + rand() * 0.1); ctx.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); }
    ctx.closePath(); ctx.fill();
  }
}
function twig(ctx, rand, x, y, angle, len, width, depth) {
  const x2 = x + Math.cos(angle) * len, y2 = y + Math.sin(angle) * len;
  const l = 120 + rand() * 40;
  ctx.strokeStyle = `rgb(${l | 0},${(l * 0.92) | 0},${(l * 0.86) | 0})`;
  ctx.lineWidth = width; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke();
  if (depth <= 0) return;
  const n = depth > 3 ? 3 : 2;
  for (let i = 0; i < n; i++) twig(ctx, rand, x2, y2, angle + (i - (n - 1) / 2) * 0.62 + (rand() - 0.5) * 0.4, len * (0.66 + rand() * 0.14), Math.max(1.6, width * 0.62), depth - 1);
}
const bareSide = (ctx, seed) => twig(ctx, rng(seed), 128, 256, -Math.PI / 2, 74, 12, 6);
function bareTop(ctx, seed) { const rand = rng(seed); for (let i = 0; i < 7; i++) twig(ctx, rand, 128, 128, (i / 7) * 6.283 + rand() * 0.4, 34, 6, 4); }

/** Gemaltes Baumbild in der Aufteilung des Fernbildes: je Art eine Spalte, unten die Seite, oben die Draufsicht. */
function paintedAtlas(winter, anisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width = S * ATLAS_COLS; canvas.height = S * 2;
  const ctx = canvas.getContext('2d');
  const cell = (col, top, draw) => {
    ctx.save();
    ctx.beginPath(); ctx.rect(col * S + 1, (top ? 0 : S) + 1, S - 2, S - 2); ctx.clip();
    ctx.translate(col * S, top ? 0 : S);
    draw(ctx);
    ctx.restore();
  };
  const leafy = [[11, 102, 86, 104], [23, 84, 98, 110], [37, 62, 102, 108]];
  for (let c = 0; c < 3; c++) {
    cell(c, false, (x) => (winter ? bareSide(x, 47 + c) : broadleafSide(x, ...leafy[c])));
    cell(c, true, (x) => (winter ? bareTop(x, 83 + c) : broadleafTop(x, 53 + c * 14)));
  }
  for (const c of [SPECIES.spruce, SPECIES.pine]) { cell(c, false, (x) => coniferSide(x, 31 + c)); cell(c, true, (x) => coniferTop(x, 71 + c)); }
  cell(SPECIES.shrub, false, (x) => (winter ? bareSide(x, 91) : broadleafSide(x, 61, 104, 70, 176)));
  cell(SPECIES.shrub, true, (x) => (winter ? bareTop(x, 97) : broadleafTop(x, 67)));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  return map;
}

/** Feines Geäst für den Winter – erzeugt, kein Foto: ersetzt das Laubbild kahler Bäume. */
function twigTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const rand = rng(1234);
  const go = (x, y, a, len, w, depth) => {
    const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
    ctx.strokeStyle = 'rgb(150,132,112)'; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke();
    if (depth <= 0) return;
    for (let i = 0; i < 3; i++) go(x + (x2 - x) * (0.35 + 0.3 * i), y + (y2 - y) * (0.35 + 0.3 * i), a + (i % 2 ? 1 : -1) * (0.45 + rand() * 0.4), len * (0.5 + rand() * 0.2), Math.max(1.1, w * 0.6), depth - 1);
  };
  go(128, 256, -Math.PI / 2, 150, 4.5, 4);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  return t;
}

// ─────────────────────────────────────────────── Fernbild aufnehmen ──

const CAPTURE_VERT = /* glsl */ `
attribute vec3 color; varying vec2 vUv; varying float vAO;
void main() { vUv = uv; vAO = color.r; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const CAPTURE_VERT_BARK = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// Laub: Farbe geteilt durch die mittlere Laubfarbe (die Baumfarbe kommt später je Standort dazu), halbiert, damit nichts abschneidet
const CAPTURE_LEAF = /* glsl */ `
uniform sampler2D map; uniform vec3 uMean; varying vec2 vUv; varying float vAO;
void main() { vec4 t = texture2D(map, vUv); if (t.a < 0.42) discard; gl_FragColor = vec4(t.rgb / uMean * 0.5 * vAO, 1.0); }`;
// Rinde: Die Bildfläche färbt später alles mit der Laubfarbe des Baums – darum hier durch die
// mittlere Laubfarbe der Art teilen, dann bleibt der Stamm rindenfarben.
const CAPTURE_BARK = /* glsl */ `
uniform sampler2D map; uniform vec3 uTint; varying vec2 vUv;
void main() { gl_FragColor = vec4(min(texture2D(map, vUv).rgb * 0.8 / uTint * 0.5, vec3(1.0)), 1.0); }`;

function captureAtlas(renderer, protos, anisotropy) {
  const rt = new THREE.WebGLRenderTarget(CELL * ATLAS_COLS, CELL * 2, { depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  rt.texture.anisotropy = anisotropy;
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  const prev = { target: renderer.getRenderTarget(), auto: renderer.autoClear, color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), tone: renderer.toneMapping, shadow: renderer.shadowMap.autoUpdate, need: renderer.shadowMap.needsUpdate };
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false;
  renderer.autoClear = false;
  renderer.setRenderTarget(rt);
  renderer.setClearColor(0x40402a, 0);   // dunkles Laubgrün ohne Deckkraft: an den Rändern mischen die Mipmaps dorthin
  rt.scissorTest = true;
  rt.viewport.set(0, 0, rt.width, rt.height); rt.scissor.set(0, 0, rt.width, rt.height);
  renderer.setRenderTarget(rt);
  renderer.clear(true, true, true);
  const mats = [];
  for (const p of protos) {
    const leafMat = new THREE.ShaderMaterial({ vertexShader: CAPTURE_VERT, fragmentShader: CAPTURE_LEAF, uniforms: { map: { value: p.leafMap }, uMean: { value: p.leafMean } }, side: THREE.DoubleSide });
    const barkMat = new THREE.ShaderMaterial({ vertexShader: CAPTURE_VERT_BARK, fragmentShader: CAPTURE_BARK, uniforms: { map: { value: p.barkMap }, uTint: { value: p.tint } }, side: THREE.DoubleSide });
    mats.push(leafMat, barkMat);
    const bark = new THREE.Mesh(p.barkGeo, barkMat), leaves = new THREE.Mesh(p.leafGeo, leafMat);
    bark.frustumCulled = leaves.frustumCulled = false;
    scene.add(bark, leaves);
    for (const top of [false, true]) {
      const r = p.radius, h = p.height;
      if (top) { cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r; cam.position.set(0, h + 50, 0); cam.rotation.set(-Math.PI / 2, 0, 0); }
      else { cam.left = -r; cam.right = r; cam.top = h; cam.bottom = 0; cam.position.set(0, 0, 60); cam.rotation.set(0, 0, 0); }
      cam.near = 0.1; cam.far = 200;
      cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
      // ein Pixel Rand je Feld, damit Nachbarn nicht ineinander bluten
      rt.viewport.set(p.index * CELL + 2, (top ? CELL : 0) + 2, CELL - 4, CELL - 4);
      rt.scissor.set(p.index * CELL, top ? CELL : 0, CELL, CELL);
      renderer.setRenderTarget(rt);
      renderer.render(scene, cam);
    }
    scene.remove(bark, leaves);
  }
  renderer.setRenderTarget(prev.target);
  renderer.setClearColor(prev.color, prev.alpha);
  renderer.autoClear = prev.auto; renderer.toneMapping = prev.tone;
  renderer.shadowMap.autoUpdate = prev.shadow; renderer.shadowMap.needsUpdate = prev.need;
  for (const m of mats) m.dispose();
  return rt;
}

/** Mittlere Farbe der deckenden Pixel eines Laubbildes (linear). */
function meanLeafColor(image) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, 64, 64);
  const px = ctx.getImageData(0, 0, 64, 64).data;
  const lin = (v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 128) { r += lin(px[i]); g += lin(px[i + 1]); b += lin(px[i + 2]); n++; }
  n = Math.max(1, n);
  return new THREE.Vector3(Math.max(0.01, r / n), Math.max(0.01, g / n), Math.max(0.01, b / n));
}

// ─────────────────────────────────────────────────────────── Wald ──

const quad = (() => {
  // Bildfläche eines Baums: ein senkrechtes Viereck (zur Kamera gedreht) und ein waagerechtes (Krone von oben)
  const pos = [-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0, -1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1];
  return { pos, nrm: pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), idx: [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6] };
})();

/**
 * Alle Bäume der Welt: Fernbilder je Kachel, 3D-Bäume um die Kamera.
 */
export class Forest {
  constructor(engine, root) {
    this.engine = engine;
    this.root = root;
    this.tiles = new Map();     // key → { data, ox, oz, mesh }
    this.season = 2;
    this.legacy = true;         // gemalte Kronen, solange (oder weil) die Bibliothek fehlt
    this.state = 'idle';        // 'idle' | 'loading' | 'ready' | 'missing'
    this.atlas = { value: null };   // geteiltes Uniform: Baumbild
    this.gain = { value: 1 };       // Helligkeit des Baumbildes (gemalt 1, aufgenommen 2)
    this.protos = [];
    this.pool = [];             // je Art { bark, leaves }
    this._painted = null; this._paintedWinter = null;
    this._rt = null;
    this._clock = 9; this._last = new THREE.Vector3(1e9, 0, 0);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(); this._p = new THREE.Vector3(); this._c = new THREE.Color();
    this._cand = [];
    this.version = 0;
    this.stats = { near: 0, tiles: 0, trees: 0 };
  }

  get budget() { return treeBudget(this.engine.tierId); }

  /** Jahreszeit setzen (0 Winter … 3 Herbst); bei einem Wechsel werden Bilder und Farben neu aufgebaut. */
  setSeason(season) {
    if (season === this.season && this.atlas.value) return;
    this.season = season;
    if (this.state === 'ready') this._capture(); else this._usePainted();
    for (const t of this.tiles.values()) this._tint(t);
    this._last.x = 1e9;
  }

  _usePainted() {
    const winter = this.season === 0;
    const key = winter ? '_paintedWinter' : '_painted';
    this[key] ||= paintedAtlas(winter, this.engine.anisotropy);
    this.atlas.value = this[key];
    this.gain.value = 1;
    this.legacy = true;
  }

  _useCaptured() {
    this.atlas.value = this._rt.texture;
    this.gain.value = 2;
    this.legacy = false;
    for (const t of [this._painted, this._paintedWinter]) t?.dispose();      // die gemalten Kronen geben den Grafikspeicher her; braucht man sie noch einmal, lädt three sie von selbst wieder hoch
  }

  /** Beim ersten Wald: Bibliothek holen, Arten wachsen lassen, Fernbild aufnehmen. */
  request() {
    if (this.state !== 'idle') return;
    if (!this.budget.near) { this.state = 'missing'; return; }   // einfache Stufe: gemalte Kronen genügen
    this.state = 'loading';
    this._load().catch((err) => {
      console.info('[terra] Baum-Bibliothek nicht geladen – gemalte Kronen bleiben.', err?.message || err);
      this.state = 'missing';
    });
  }

  async _load() {
    if (!(await loadArea('ground'))) throw new Error('assets/library/ground fehlt');
    const opts = { anisotropy: Math.min(4, this.engine.anisotropy) };
    const names = [...new Set(KINDS.flatMap((k) => [k.bark, k.leaf]))];
    const tex = {};
    await Promise.all(names.map(async (id) => { tex[id] = await loadTexture('ground', id, 'color', opts); }));
    const barkNormal = {};
    await Promise.all([...new Set(KINDS.map((k) => k.bark))].map(async (id) => { barkNormal[id] = await loadTexture('ground', id, 'normal', opts); }));
    for (const id of names) if (!tex[id]) throw new Error(`${id} fehlt`);
    const twigs = twigTexture();
    const means = {};
    for (const k of KINDS) means[k.leaf] ||= meanLeafColor(tex[k.leaf].image);
    const twigMean = meanLeafColor(twigs.image);

    this.protos = [];
    for (let i = 0; i < KINDS.length; i++) {
      await new Promise((r) => setTimeout(r, 0));          // zwischen zwei Arten dem Bild Luft lassen
      const kind = KINDS[i];
      const raw = grow(kind, 7001 + i * 131, this.engine.tierId === 'high');
      this.protos.push({
        index: i, kind, height: raw.height, radius: raw.radius * 1.04,
        barkGeo: geometryOf(raw.bark, false), leafGeo: geometryOf(raw.leaves, true),
        barkMap: tex[kind.bark], barkNormal: barkNormal[kind.bark] || null,
        summerMap: tex[kind.leaf], summerMean: means[kind.leaf], twigMap: twigs, twigMean,
        leafMap: tex[kind.leaf], leafMean: means[kind.leaf],
      });
    }
    this.state = 'ready';
    this._capture();
    this._buildPool();
    for (const t of this.tiles.values()) this._tint(t);
    this._last.x = 1e9;
  }

  /** Fernbild aus den 3D-Bäumen aufnehmen (im Winter: kahle Laubbäume mit Geäst statt Laub). */
  _capture() {
    const winter = this.season === 0;
    for (const p of this.protos) {
      const bare = winter && p.kind.deciduous;
      p.leafMap = bare ? p.twigMap : p.summerMap;
      p.leafMean = bare ? p.twigMean : p.summerMean;
      this.legacy = false;
      p.tint = this._meanTint(p.index);
      if (p.leafMat) { p.leafMat.map = p.leafMap; p.leafMat.color.setRGB(1 / p.leafMean.x, 1 / p.leafMean.y, 1 / p.leafMean.z); p.leafDepth.map = p.leafMap; p.leafMat.needsUpdate = true; p.leafDepth.needsUpdate = true; }
    }
    this._rt?.dispose();
    this._rt = captureAtlas(this.engine.renderer, this.protos, Math.min(4, this.engine.anisotropy));
    this._useCaptured();
    this.version++;
  }

  _buildPool() {
    const n = this.budget.near, shadows = this.engine.tier.shadows > 0;
    for (const p of this.protos) {
      p.barkMat = createBarkMaterial(p.barkMap, p.barkNormal);
      p.leafMat = createLeafMaterial(p.leafMap, p.leafMean);
      p.leafDepth = createLeafDepthMaterial(p.leafMap);
      const make = (geo, mat) => {
        const g = geo.clone();
        g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(n), 1));
        const m = new THREE.InstancedMesh(g, mat, n);
        m.count = 0;
        m.frustumCulled = false;
        m.castShadow = shadows; m.receiveShadow = shadows;
        m.matrixAutoUpdate = false;
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.root.add(m);
        return m;
      };
      const bark = make(p.barkGeo, p.barkMat), leaves = make(p.leafGeo, p.leafMat);
      leaves.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      leaves.instanceColor.setUsage(THREE.DynamicDrawUsage);
      leaves.customDepthMaterial = p.leafDepth;
      this.pool[p.index] = { bark, leaves };
    }
  }

  /** Farbe eines Baums (linear) aus Art, Zufallswert und Jahreszeit. */
  _color(species, seed, out) {
    if (this.legacy) {
      // Farben von früher, passend zu den gemalten Helligkeitsbildern
      const pal = species === SPECIES.spruce || species === SPECIES.pine ? TREES.conifer : this.season === 3 ? TREES.autumn : this.season === 0 ? TREES.winter : TREES.broadleaf;
      const c = pal[Math.floor(seed * pal.length) % pal.length], shade = 0.82 + seed * 0.36;
      return out.setRGB(c[0] * shade, c[1] * shade, c[2] * shade);
    }
    const pal = species === SPECIES.spruce ? LEAF.conifer : species === SPECIES.pine ? LEAF.pine : LEAF[SEASON_KEY[this.season]] || LEAF.summer;
    const k = (seed * 7.3) % 1, c = pal[Math.floor(k * pal.length) % pal.length], shade = 0.86 + ((seed * 13.7) % 1) * 0.3;
    return out.setRGB(c[0] * shade, c[1] * shade, c[2] * shade);
  }

  /** Mittlere Laubfarbe einer Art in dieser Jahreszeit. */
  _meanTint(species) {
    const c = new THREE.Color(), sum = new THREE.Vector3();
    for (let i = 0; i < 16; i++) { this._color(species, (i + 0.5) / 16, c); sum.x += c.r / 16; sum.y += c.g / 16; sum.z += c.b / 16; }
    return sum;
  }

  _tint(t) {
    const a = t.mesh.geometry.getAttribute('aTint'), d = t.data, c = this._c;
    for (let i = 0, n = d.length / TREE_STRIDE; i < n; i++) {
      this._color(d[i * TREE_STRIDE + 6], d[i * TREE_STRIDE + 7], c);
      a.array[i * 3] = Math.min(255, Math.sqrt(c.r) * 255); a.array[i * 3 + 1] = Math.min(255, Math.sqrt(c.g) * 255); a.array[i * 3 + 2] = Math.min(255, Math.sqrt(c.b) * 255);
    }
    a.needsUpdate = true;
  }

  /**
   * Bäume einer Kachel aufnehmen. @returns {THREE.Mesh} die Fernbilder der Kachel (ein Zeichenaufruf)
   */
  addTile(key, ox, oz, T, data, minH, maxH) {
    this.removeTile(key);
    if (!this.atlas.value) this._usePainted();
    const n = data.length / TREE_STRIDE;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(quad.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(quad.nrm, 3));   // Platzhalter: die Normale entsteht im Shader
    g.setIndex(quad.idx);
    const a = new Float32Array(n * 4), b = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const o = i * TREE_STRIDE;
      a[i * 4] = data[o]; a[i * 4 + 1] = data[o + 1]; a[i * 4 + 2] = data[o + 2]; a[i * 4 + 3] = data[o + 3];
      b[i * 4] = data[o + 4]; b[i * 4 + 1] = data[o + 6]; b[i * 4 + 2] = data[o + 7]; b[i * 4 + 3] = data[o + 5];
    }
    g.setAttribute('aTree', new THREE.InstancedBufferAttribute(a, 4));
    g.setAttribute('aTree2', new THREE.InstancedBufferAttribute(b, 4));
    g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Uint8Array(n * 3), 3, true));
    g.instanceCount = n;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(T / 2, (minH + maxH) / 2, T / 2), Math.hypot(T, T, maxH - minH + 80) / 2);
    const mesh = new THREE.Mesh(g, createBillboardMaterial(this.atlas, this.gain));
    mesh.customDepthMaterial = (this._farDepth ||= createBillboardDepthMaterial(this.atlas));
    mesh.position.set(ox, 0, oz);
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    const t = { key, data, ox, oz, T, mesh };
    this.tiles.set(key, t);
    this._tint(t);
    this._last.x = 1e9;
    this.request();
    return mesh;
  }

  removeTile(key) {
    if (this.tiles.delete(key)) this._last.x = 1e9;
  }

  clear() { this.tiles.clear(); for (const p of this.pool) if (p) { p.bark.count = 0; p.leaves.count = 0; } this._last.x = 1e9; }

  /** Alles freigeben (Wechsel der Qualitätsstufe); beim nächsten Wald entsteht es neu. */
  dispose() {
    this.clear();
    for (const p of this.pool) if (p) for (const m of [p.bark, p.leaves]) { m.parent?.remove(m); m.geometry.dispose(); m.dispose?.(); }
    for (const p of this.protos) { p.barkGeo.dispose(); p.leafGeo.dispose(); p.barkMat?.dispose(); p.leafMat?.dispose(); p.leafDepth?.dispose(); for (const t of [p.barkMap, p.barkNormal, p.summerMap, p.twigMap]) t?.dispose(); }
    this._rt?.dispose(); this._rt = null;
    this._painted?.dispose(); this._paintedWinter?.dispose(); this._painted = this._paintedWinter = null;
    this.pool = []; this.protos = [];
    this.atlas.value = null;
    this.state = 'idle'; this.legacy = true;
    treeLod.uTreeLod.value.set(0, 1);
  }

  /** Die nächsten Bäume um die Kamera als 3D-Instanzen eintragen. */
  update(dt, camera) {
    const b = this.budget;
    if (this.state !== 'ready' || !b.near || this.legacy) { treeLod.uTreeLod.value.set(0, 1); return; }
    this._clock += dt;
    const cp = camera.position;
    if (this._clock < 0.3 && this._last.distanceToSquared(cp) < 36) return;
    this._clock = 0; this._last.copy(cp);

    // Kandidaten im Umkreis sammeln (nur Kacheln, die die Reichweite berühren)
    const base = b.range * (this.engine?.treeReach ?? 1), R = base * 1.25 + 14, cand = this._cand;       // treeReach: Schraube, siehe core/knobs.js
    cand.length = 0;
    for (const t of this.tiles.values()) {
      const lx = cp.x - t.ox, lz = cp.z - t.oz;
      if (lx < -R || lz < -R || lx > t.T + R || lz > t.T + R) continue;
      const d = t.data;
      for (let i = 0, n = d.length / TREE_STRIDE; i < n; i++) {
        const dx = d[i * TREE_STRIDE] - lx, dz = d[i * TREE_STRIDE + 2] - lz, q = dx * dx + dz * dz;
        if (q < R * R) cand.push(q, t, i);
      }
    }
    const total = cand.length / 3;
    // Reichweite so wählen, dass die Obergrenze genügt: im dichten Wald rückt der Übergang näher
    let range = base, limit = base;
    if (total > b.near) {
      const ds = new Float32Array(total);
      for (let i = 0; i < total; i++) ds[i] = cand[i * 3];
      ds.sort();
      limit = (Math.sqrt(ds[b.near - 1]) - 8) / 1.17;                       // harte Grenze: so viele passen hinein
      range = Math.min(range, (Math.sqrt(ds[Math.floor(b.near * 0.8)]) - 8) / 1.17);   // Ziel mit Luft nach oben
    }
    range = Math.max(10, range);
    const lod = treeLod.uTreeLod.value;
    lod.x = Math.max(8, Math.min(limit, lod.x > 0 ? lod.x + (range - lod.x) * 0.35 : range));
    const reach = lod.x * 1.17 + 8;

    const counts = this.pool.map(() => 0);
    const m = this._m, q = this._q, s = this._s, p = this._p, c = this._c;
    const yAxis = Forest._y;
    let used = 0;
    for (let i = 0; i < total && used < b.near; i++) {
      if (cand[i * 3] > reach * reach) continue;
      const t = cand[i * 3 + 1], o = cand[i * 3 + 2] * TREE_STRIDE, d = t.data;
      const sp = d[o + 6] | 0, pool = this.pool[sp], proto = this.protos[sp];
      if (!pool) continue;
      const k = counts[sp]++;
      p.set(t.ox + d[o], d[o + 1], t.oz + d[o + 2]);
      q.setFromAxisAngle(yAxis, d[o + 5]);
      const sy = d[o + 3] / proto.height, sx = d[o + 4] / proto.radius;
      s.set(sx, sy, sx);
      m.compose(p, q, s);
      pool.bark.setMatrixAt(k, m); pool.leaves.setMatrixAt(k, m);
      pool.bark.geometry.attributes.aSeed.array[k] = d[o + 7];
      pool.leaves.geometry.attributes.aSeed.array[k] = d[o + 7];
      this._color(sp, d[o + 7], c);
      pool.leaves.setColorAt(k, c);
      used++;
    }
    for (let i = 0; i < this.pool.length; i++) {
      const pool = this.pool[i];
      if (!pool) continue;
      const bare = this.season === 0 && this.protos[i].kind.deciduous;
      pool.bark.count = counts[i]; pool.leaves.count = counts[i];
      pool.leaves.castShadow = pool.bark.castShadow && !bare;
      for (const mesh of [pool.bark, pool.leaves]) { mesh.instanceMatrix.needsUpdate = true; mesh.geometry.attributes.aSeed.needsUpdate = true; }
      pool.leaves.instanceColor.needsUpdate = true;
    }
    this.stats.near = used; this.stats.tiles = this.tiles.size;
    this.engine.requestShadowUpdate();
  }
}
Forest._y = new THREE.Vector3(0, 1, 0);
