// Passform: Damit Jetpack und Gurtzeug an jeder Figur sitzen, wird ihr Rumpf vermessen.
//   – Schnitte durch das Dreiecksnetz (Taille, Brust, Schulter) liefern die Umrisse, denen die Gurte folgen.
//   – Die Gurte sind ein eigenes Skinned-Mesh: Jeder Gurtpunkt übernimmt die Knochengewichte des
//     nächsten Körperpunkts und verformt sich so wie die Kleidung darunter – nichts schneidet durch.
//   – Wo Weiches (Kapuze, Kragen) hinter die Rückenplatte ragt, wird es flachgedrückt, wie es ein
//     echter Rucksack täte.
// Alles in Körperachsen (+X links, +Y oben, +Z vorn) und in der Bind-Pose des Modells.

import * as THREE from '../../vendor/three.min.js';

const ARM = /UpperArm|Forearm|Hand|Finger/;

/** Dreiecke des Rumpfs (ohne Arme) aus allen Teilen der Figur, dazu die Körperpunkte mit Gewichten. */
function collect(tpl) {
  const tris = [];           // je Dreieck 9 Zahlen
  const body = tpl.meshes.body, bp = body.geometry.attributes.position;
  // Langes Haar zählt nicht zum Rumpf: Das Gerät liegt am Rücken an, das Haar wird darunter flachgedrückt
  // (Figuren mit eigener Haut-Angabe; bei den Rocketbox-Figuren bleibt alles wie es war).
  const skipHair = !!tpl.info?.skin;
  for (const [slot, mesh] of Object.entries(tpl.meshes)) {
    if (!mesh || (skipHair && slot === 'hair')) continue;
    const g = mesh.geometry, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, idx = g.index;
    const names = mesh.skeleton.bones.map((b) => b.name);
    const arm = new Uint8Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      let best = 0, bw = -1;
      for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
      arm[i] = ARM.test(names[best]) ? 1 : 0;
    }
    if (mesh === body) tpl._armMask = arm;
    for (let t = 0; t < idx.count; t += 3) {
      const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2);
      if (arm[a] || arm[b] || arm[c]) continue;
      tris.push(pos.getX(a), pos.getY(a), pos.getZ(a), pos.getX(b), pos.getY(b), pos.getZ(b), pos.getX(c), pos.getY(c), pos.getZ(c));
    }
  }
  return { tris: new Float32Array(tris), bp, arm: tpl._armMask };
}

/** Schnitt der Dreiecke mit der Ebene axis = value → Strecken in den beiden anderen Achsen [u0, v0, u1, v1, …]. */
function slice(tris, axis, value) {
  const out = [], u = axis === 0 ? 2 : 0, v = axis === 1 ? 2 : 1;
  const p = [0, 0, 0, 0];
  for (let t = 0; t < tris.length; t += 9) {
    let n = 0;
    for (let e = 0; e < 3 && n < 2; e++) {
      const a = t + e * 3, b = t + ((e + 1) % 3) * 3;
      const da = tris[a + axis] - value, db = tris[b + axis] - value;
      if ((da < 0) === (db < 0)) continue;
      const k = da / (da - db);
      p[n * 2] = tris[a + u] + (tris[b + u] - tris[a + u]) * k; p[n * 2 + 1] = tris[a + v] + (tris[b + v] - tris[a + v]) * k; n++;
    }
    if (n === 2) out.push(p[0], p[1], p[2], p[3]);
  }
  return out;
}

/** Äußerster Schnittpunkt eines Strahls ab (cu, cv) in Richtung Winkel a mit den Strecken; 0 wenn keiner. */
function reach(segs, cu, cv, a) {
  const du = Math.cos(a), dv = Math.sin(a);
  let best = 0;
  for (let i = 0; i < segs.length; i += 4) {
    const x1 = segs[i] - cu, y1 = segs[i + 1] - cv, x2 = segs[i + 2] - cu, y2 = segs[i + 3] - cv;
    const ex = x2 - x1, ey = y2 - y1, den = du * ey - dv * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = (x1 * ey - y1 * ex) / den, s = (x1 * dv - y1 * du) / den;
    if (t > best && s >= -0.001 && s <= 1.001) best = t;
  }
  return best;
}

/** Umriss als Polarkurve: Radien für n Winkel von a0 bis a1, Lücken gefüllt, leicht geglättet. */
function outline(segs, cu, cv, a0, a1, n, closed) {
  const r = new Float32Array(n);
  for (let i = 0; i < n; i++) r[i] = reach(segs, cu, cv, a0 + ((a1 - a0) * i) / (closed ? n : n - 1));
  for (let i = 0; i < n; i++) if (r[i] === 0) { let k = 1; while (k < n && r[(i + k) % n] === 0) k++; r[i] = r[(i + k) % n] || r[(i - 1 + n) % n] || 0.1; }
  const s = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = closed ? r[(i - 1 + n) % n] : r[Math.max(0, i - 1)], b = closed ? r[(i + 1) % n] : r[Math.min(n - 1, i + 1)]; s[i] = Math.max(r[i], (a + b + r[i] * 2) / 4); }
  return s;
}

/**
 * Vermisst die Figur und baut, was ihr passt. Ergebnis wird an der Vorlage zwischengespeichert.
 * @returns {{ zPlate, yTop, yBot, half, scale, lumbar, shoulderY, hipY, strapX, harness: BufferGeometry, squashed: {body, head, hair} }}
 */
export function fitPack(tpl) {
  if (tpl.fit) return tpl.fit;
  const { tris, bp } = collect(tpl);
  const bones = tpl.meshes.body.skeleton.bones, inv = tpl.meshes.body.skeleton.boneInverses;
  const bindPos = (name) => { const i = bones.findIndex((b) => b.name === name); return new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(inv[i]).invert()); };
  const sh = bindPos('Bip01_L_UpperArm'), hip = bindPos('Bip01'), spine2 = bindPos('Bip01_Spine2');
  const shoulderY = sh.y, hipY = hip.y, torso = shoulderY - hipY;
  const scale = Math.min(1.1, Math.max(0.9, torso / 0.49));
  const yTop = shoulderY + 0.015, yBot = hipY + 0.115, half = 0.135 * scale;

  // Strahl entlang z durch (x, y): hinterster (dir < 0) oder vorderster Treffer auf dem Rumpf
  const cast = (x, y, dir) => {
    let best = dir < 0 ? Infinity : -Infinity;
    for (let t = 0; t < tris.length; t += 9) {
      const ax = tris[t], ay = tris[t + 1], bx = tris[t + 3], by = tris[t + 4], cx = tris[t + 6], cy2 = tris[t + 7];
      if ((x < ax && x < bx && x < cx) || (x > ax && x > bx && x > cx) || (y < ay && y < by && y < cy2) || (y > ay && y > by && y > cy2)) continue;
      const den = (by - cy2) * (ax - cx) + (cx - bx) * (ay - cy2);
      if (Math.abs(den) < 1e-12) continue;
      const u = ((by - cy2) * (x - cx) + (cx - bx) * (y - cy2)) / den, v = ((cy2 - ay) * (x - cx) + (ax - cx) * (y - cy2)) / den, w = 1 - u - v;
      if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
      const z = u * tris[t + 2] + v * tris[t + 5] + w * tris[t + 8];
      if (dir < 0 ? z < best : z > best) best = z;
    }
    return best;
  };
  // hinterster Punkt über einem Flächenstück (Raster aus Strahlen)
  const backAt = (x0, x1, y0, y1) => {
    let z = Infinity;
    for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) z = Math.min(z, cast(x0 + ((x1 - x0) * i) / 6, y0 + ((y1 - y0) * j) / 6, -1));
    return z;
  };
  // Die Platte liegt zwischen den Schulterblättern an; Weiches dahinter (Kapuze) wird gedrückt
  const zBlades = backAt(-0.1, 0.1, shoulderY - 0.2, shoulderY - 0.09);
  const zLumbar = backAt(-0.08, 0.08, yBot, yBot + 0.1);
  const zPlate = Math.min(zBlades, zLumbar + 0.045) - 0.003;
  const lumbar = Math.min(0.05, Math.max(0.006, zLumbar - zPlate));

  // ── Weiches hinter der Platte flachdrücken (eigene Geometrie-Kopien für Figuren mit Jetpack)
  const squashed = {};
  let pressed = 0;
  for (const [slot, mesh] of Object.entries(tpl.meshes)) {
    if (!mesh) continue;
    const g = mesh.geometry.clone();
    const pos = g.attributes.position = mesh.geometry.attributes.position.clone();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      if (z >= zPlate + 0.004 || y < yBot - 0.03 || y > yTop + 0.09) continue;
      const fx = 1 - THREE.MathUtils.smoothstep(Math.abs(x), half + 0.005, half + 0.05);
      const fy = (1 - THREE.MathUtils.smoothstep(y, yTop + 0.01, yTop + 0.09)) * THREE.MathUtils.smoothstep(y, yBot - 0.03, yBot);
      const f = fx * fy;
      if (f <= 0) continue;
      pos.setZ(i, z + (zPlate + 0.004 - z) * f);
      pressed = Math.max(pressed, (zPlate + 0.004 - z) * f);
    }
    g.boundingSphere = mesh.geometry.boundingSphere;
    squashed[slot] = g;
  }

  // ── Gurtzeug
  const yBelt = hipY + 0.085, yChest = shoulderY - 0.125, strapX = Math.max(0.075, sh.x * 0.56);
  const N = 30;
  const beltSegs = slice(tris, 1, yBelt);
  let cz = 0, cn = 0;
  for (let i = 0; i < beltSegs.length; i += 2) { cz += beltSegs[i + 1]; cn++; }
  cz = cn ? cz / cn : -0.02;
  const belt = outline(beltSegs, 0, cz, 0, Math.PI * 2, N, true);     // Winkel in der xz-Ebene: 0 = +x (links), π/2 = +z (vorn)

  const parts = [];           // Bänder: { pts: [Vector3], nrm: [Vector3], across: Vector3, width, closed }
  const beltPts = [], beltN = [];
  for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); beltPts.push(new THREE.Vector3(d.x * belt[i], yBelt, cz + d.z * belt[i])); beltN.push(d); }
  // Figuren können das Gurtzeug vereinfachen (extras.terra.harness): ohne Hüftgurt, ohne Brustgurt, Schultergurte enden bei endY
  const hz = tpl.info?.harness || {};
  const hasBelt = hz.belt !== false, strapEnd = Number.isFinite(hz.endY) ? hz.endY : yBelt + 0.012;
  if (hasBelt) parts.push({ pts: beltPts, nrm: beltN, across: new THREE.Vector3(0, 1, 0), width: 0.046, closed: true });

  // Schultergurte: Schnitt bei x = ±strapX, vom oberen Plattenrand über die Schulter bis zum Hüftgurt
  const cy = shoulderY - 0.2;
  const ends = [];
  for (const s of [1, -1]) {
    const segs = slice(tris, 0, s * strapX);                           // (u, v) = (z, y)
    const zb = cast(s * strapX, cy, -1), zf = cast(s * strapX, cy, 1);
    const c0 = Number.isFinite(zb) && Number.isFinite(zf) ? (zb + zf) / 2 : cz;
    const a0 = Math.atan2(yTop - 0.03 - cy, zPlate - c0), a1 = -1.12;  // hinten oben → vorn unten
    const M = 26, rr = outline(segs, c0, cy, a0, a1, M, false);
    const pts = [], nrm = [];
    for (let i = 0; i < M; i++) {
      const a = a0 + ((a1 - a0) * i) / (M - 1), d = new THREE.Vector3(0, Math.sin(a), Math.cos(a));
      const p = new THREE.Vector3(s * strapX, cy + d.y * rr[i], c0 + d.z * rr[i]);
      if (p.y < strapEnd && p.z > c0) { p.y = strapEnd; pts.push(p); nrm.push(d); break; }
      pts.push(p); nrm.push(d);
    }
    // der Gurt beginnt an der Platte, nicht im Körper
    pts[0].z = Math.min(pts[0].z, zPlate - 0.002);
    parts.push({ pts, nrm, across: new THREE.Vector3(1, 0, 0), width: 0.04, closed: false });
    // Stelle für den Brustgurt
    let best = pts[0];
    for (const p of pts) if (p.z > c0 && Math.abs(p.y - yChest) < Math.abs(best.y - yChest)) best = p;
    ends.push(best);
  }
  // Brustgurt: waagrechter Schnitt, vorn von Schultergurt zu Schultergurt
  if (hz.chest !== false) {
    const yC = (ends[0].y + ends[1].y) / 2, segs = slice(tris, 1, yC);
    const a0 = Math.atan2(ends[0].z - cz, ends[0].x), a1 = Math.atan2(ends[1].z - cz, ends[1].x);
    const M = 12, rr = outline(segs, 0, cz, a0, a1, M, false);
    const pts = [], nrm = [];
    for (let i = 0; i < M; i++) { const a = a0 + ((a1 - a0) * i) / (M - 1), d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); pts.push(new THREE.Vector3(d.x * rr[i], yC, cz + d.z * rr[i])); nrm.push(d); }
    parts.push({ pts, nrm, across: new THREE.Vector3(0, 1, 0), width: 0.028, closed: false, buckle: 0.5 });
  }
  if (hasBelt) parts[0].buckle = 0.25;   // Hüftgurt: Schnalle vorn (Winkel π/2)

  const harness = buildHarness(parts, tpl, bp);
  // Platz für die Brustlampe: am linken Schultergurt, eine Handbreit über dem Brustgurt
  const lamp = ends[0].clone(); lamp.y += 0.055; lamp.z = cast(lamp.x, lamp.y, 1) + 0.016;
  tpl.fit = { zPlate, yTop, yBot, half, scale, lumbar, shoulderY, hipY, strapX, spine2, pressed, harness, squashed, shoulderX: sh.x, lamp };
  return tpl.fit;
}

/** Bänder als Skinned-Geometrie: Querschnitt = flaches Rechteck; Gewichte vom nächsten Körperpunkt. */
function buildHarness(parts, tpl, bp) {
  const body = tpl.meshes.body.geometry, si = body.attributes.skinIndex, sw = body.attributes.skinWeight, arm = tpl._armMask;
  const P = [], Nn = [], UV = [], JI = [], JW = [], C = [], I = [];
  const nearest = (p) => {
    let best = -1, bd = Infinity;
    for (let i = 0; i < bp.count; i++) { if (arm[i]) continue; const dx = bp.getX(i) - p.x, dy = bp.getY(i) - p.y, dz = bp.getZ(i) - p.z, d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; best = i; } }
    return best;
  };
  const LIFT = 0.004, THICK = 0.0055;
  const push = (p, n, u, v, bi, shade) => {
    P.push(p.x, p.y, p.z); Nn.push(n.x, n.y, n.z); UV.push(u, v); C.push(shade, shade, shade);
    for (let k = 0; k < 4; k++) { JI.push(si.getComponent(bi, k)); JW.push(sw.getComponent(bi, k)); }
    return P.length / 3 - 1;
  };
  const t = new THREE.Vector3(), side = new THREE.Vector3(), q = new THREE.Vector3(), nn = new THREE.Vector3();
  for (const part of parts) {
    const n = part.pts.length, rings = [];
    let len = 0;
    for (let i = 0; i < n; i++) {
      const p = part.pts[i], nrm = part.nrm[i];
      const prev = part.pts[part.closed ? (i - 1 + n) % n : Math.max(0, i - 1)], next = part.pts[part.closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      t.subVectors(next, prev).normalize();
      // Außen-Normale senkrecht zur Laufrichtung; quer dazu liegt die Bandbreite
      nn.copy(nrm).addScaledVector(t, -nrm.dot(t)).normalize();
      side.crossVectors(t, nn).normalize();
      if (side.dot(part.across) < 0) side.negate();
      if (i > 0) len += p.distanceTo(part.pts[i - 1]);
      const bi = nearest(p), h = part.width / 2, v = len / 0.05;
      const ring = [];
      // vier Ecken: außen links/rechts (oben), innen links/rechts (am Körper)
      ring.push(push(q.copy(p).addScaledVector(nn, LIFT + THICK).addScaledVector(side, -h), nn, 0, v, bi, 1));
      ring.push(push(q.copy(p).addScaledVector(nn, LIFT + THICK).addScaledVector(side, h), nn, 1, v, bi, 1));
      ring.push(push(q.copy(p).addScaledVector(nn, LIFT + THICK).addScaledVector(side, -h), side.clone().negate(), 0, v, bi, 0.7));
      ring.push(push(q.copy(p).addScaledVector(nn, LIFT - 0.002).addScaledVector(side, -h), side.clone().negate(), 0.1, v, bi, 0.7));
      ring.push(push(q.copy(p).addScaledVector(nn, LIFT + THICK).addScaledVector(side, h), side, 1, v, bi, 0.7));
      ring.push(push(q.copy(p).addScaledVector(nn, LIFT - 0.002).addScaledVector(side, h), side, 0.9, v, bi, 0.7));
      rings.push(ring);
      // Schnalle: flacher Metallquader auf dem Band
      const at = part.buckle !== undefined ? Math.round(part.buckle * (part.closed ? n : n - 1)) : -1;
      if (i === at) {
        const bw = part.width * 0.62, bl = 0.019, bh = 0.007;
        const corners = [];
        for (const [a, b, c] of [[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]) corners.push(q.copy(p).addScaledVector(nn, LIFT + THICK + c * bh).addScaledVector(side, a * bw).addScaledVector(t, b * bl).clone());
        const quad = (a, b, c, d, nv) => { const i0 = push(corners[a], nv, 0, 0, bi, 3.2), i1 = push(corners[b], nv, 1, 0, bi, 3.2), i2 = push(corners[c], nv, 1, 1, bi, 3.2), i3 = push(corners[d], nv, 0, 1, bi, 3.2); I.push(i0, i1, i2, i0, i2, i3); };
        quad(4, 5, 6, 7, nn.clone()); quad(0, 4, 7, 3, side.clone().negate()); quad(5, 1, 2, 6, side.clone()); quad(0, 1, 5, 4, t.clone().negate()); quad(7, 6, 2, 3, t.clone());
      }
    }
    const m = part.closed ? n : n - 1;
    for (let i = 0; i < m; i++) {
      const a = rings[i], b = rings[(i + 1) % n];
      I.push(a[0], a[1], b[1], a[0], b[1], b[0]);        // Oberseite
      I.push(a[3], a[2], b[2], a[3], b[2], b[3]);        // Kante
      I.push(a[4], a[5], b[5], a[4], b[5], b[4]);        // Kante
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(JI, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(JW, 4));
  g.setIndex(I);
  // Die Seitenflächen sind einseitig gewickelt: Flächen korrekt drehen lassen wir die Normalen entscheiden
  fixWinding(g);
  g.boundingSphere = tpl.meshes.body.geometry.boundingSphere;
  return g;
}

/** Dreht Dreiecke, deren Umlaufsinn der Punkt-Normale widerspricht. */
function fixWinding(g) {
  const pos = g.attributes.position, nor = g.attributes.normal, idx = g.index;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3();
  for (let t = 0; t < idx.count; t += 3) {
    const i0 = idx.getX(t), i1 = idx.getX(t + 1), i2 = idx.getX(t + 2);
    a.fromBufferAttribute(pos, i0); b.fromBufferAttribute(pos, i1); c.fromBufferAttribute(pos, i2);
    n.subVectors(b, a).cross(m.subVectors(c, a));
    m.fromBufferAttribute(nor, i0);
    if (n.dot(m) < 0) { idx.setX(t + 1, i2); idx.setX(t + 2, i1); }
  }
}
