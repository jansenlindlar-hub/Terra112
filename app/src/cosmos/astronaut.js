// Der Raumfahrer im Kosmos. Die eigentliche Figur kommt aus avatar/index.js
// (createAvatar({ suit: 'space', scene: 'cosmos' }) → { root, update(dt, state), setLook, dispose, height };
// lokale Achsen +Y oben, +Z vorn, 1 Einheit = 1 m). Fehlt das Modul oder scheitert es, tritt eine
// einfache eingebaute Figur an ihre Stelle – der Flug hängt nicht daran.
//
// update(dt, state) bekommt: { scene: 'cosmos', suit, mode: 'space', speed (m/s), thrust (0…1),
//   warp (0…1), forward, strafe (−1…1), turn (rad/s), agl (m über der nächsten Oberfläche), night (0/1: im Schatten) }

import * as THREE from '../../vendor/three.min.js';

// Das Modul nur einmal anfragen: Fehlt es, soll nicht jeder Anzugwechsel erneut ins Leere greifen.
let avatarTry = null;
const avatarModule = () => (avatarTry ??= import('../avatar/index.js').catch(() => null));

/** Figur für den Kosmos; liefert immer etwas Brauchbares. */
export async function createAstronaut({ suit = 'space', look, quality, pbr = true } = {}) {
  try {
    const mod = await avatarModule();
    // createAvatarNow liefert die Figur sofort (erst schlicht, dann das geladene Modell); createAvatar wartet aufs Laden.
    const o = { suit, scene: 'cosmos', look, quality };
    const a = mod?.createAvatarNow ? mod.createAvatarNow(o) : await mod?.createAvatar?.(o);
    if (a?.root) return { ...a, builtIn: false, update: a.update?.bind(a) || (() => {}), dispose: a.dispose?.bind(a) || (() => {}), setLook: a.setLook?.bind(a) || (() => {}) };
  } catch { /* Modul fehlt (noch) – eingebaute Figur */ }
  return builtInAstronaut(suit, look, pbr);
}

/** Mehrere Grundkörper zu einem Netz mit Farbe je Ecke verschmelzen – ein Zeichenaufruf statt vieler. */
function fuse(parts, material) {
  let nv = 0, ni = 0;
  for (const p of parts) { nv += p.geo.attributes.position.count; ni += p.geo.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), idx = new Uint16Array(ni);
  const v = new THREE.Vector3(), m3 = new THREE.Matrix3(), cloth = [];
  let vo = 0, io = 0;
  for (const p of parts) {
    const gp = p.geo.attributes.position, gn = p.geo.attributes.normal, gi = p.geo.index;
    m3.getNormalMatrix(p.matrix);
    for (let k = 0; k < gp.count; k++) {
      const o = (vo + k) * 3;
      v.fromBufferAttribute(gp, k).applyMatrix4(p.matrix); pos[o] = v.x; pos[o + 1] = v.y; pos[o + 2] = v.z;
      v.fromBufferAttribute(gn, k).applyMatrix3(m3).normalize(); nor[o] = v.x; nor[o + 1] = v.y; nor[o + 2] = v.z;
      col[o] = p.color.r; col[o + 1] = p.color.g; col[o + 2] = p.color.b;
    }
    for (let k = 0; k < gi.count; k++) idx[io + k] = gi.getX(k) + vo;
    if (p.cloth) cloth.push([vo, gp.count]);
    vo += gp.count; io += gi.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.userData.cloth = cloth;                      // Eckenbereiche des Stoffs: setLook färbt sie um
  return new THREE.Mesh(g, material);
}

// Eingebaute Ersatzfigur: Anzug mit Gelenken, Helm mit Goldvisier und ein Tornister nach Art einer
// Manövriereinheit (Kasten, Tanks, Armlehnen mit Handgriffen, Düsenblöcke). Bewusst aus Grundkörpern –
// sie soll nur dann zu sehen sein, wenn das Avatar-Modul fehlt, und trotzdem als Raumfahrer lesbar sein.
// Starre Teile sind je zu einem Netz verschmolzen: Rumpf, Visier, acht Gliedstücke, Düsenlicht – elf Aufrufe.
function builtInAstronaut(suit, look, pbr) {
  const root = new THREE.Group();
  const space = suit === 'space';
  const C = (hex) => new THREE.Color(hex);
  const cCloth = C(space ? '#eceef1' : (look?.cloak || '#d9694a')), cJoint = C(space ? '#c4c9d0' : '#8b3f2c');
  const cDark = C('#2b2e36'), cTrim = C(space ? '#c7302b' : '#f1f5f3'), cPack = C(space ? '#dfe2e6' : '#3a3f4a'), cMetal = C('#aab0b9'), cSkin = C('#ead9c2');
  const suitMat = pbr ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.04 }) : new THREE.MeshLambertMaterial({ vertexColors: true });
  const visorMat = pbr ? new THREE.MeshStandardMaterial({ color: space ? '#6b4a14' : '#1d2733', roughness: 0.1, metalness: space ? 1 : 0.4, envMapIntensity: 1.8 }) : new THREE.MeshLambertMaterial({ color: space ? '#6b4a14' : '#1d2733' });
  const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.6, 4.0), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const fused = [];
  const one = new THREE.Vector3(1, 1, 1);
  const part = (list, geo, color, x = 0, y = 0, z = 0, rot = null, scale = null, cloth = false) => {
    const q = new THREE.Quaternion(); if (rot) q.setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2]));
    list.push({ geo, color, cloth, matrix: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, scale ? new THREE.Vector3(scale[0], scale[1], scale[2]) : one) });
  };
  const build = (list, parent, mat = suitMat) => { const m = fuse(list, mat); fused.push(m); parent.add(m); return m; };
  const body = new THREE.Group(); body.position.y = 1.0; root.add(body);
  const H = Math.PI / 2;

  // Rumpf, Hüfte, Kopf
  const B = [];
  part(B, new THREE.CapsuleGeometry(0.2, 0.3, 4, 12), cCloth, 0, 0.14, 0, null, [1.12, 1, 0.9], true);
  part(B, new THREE.SphereGeometry(0.2, 12, 8), cCloth, 0, -0.16, 0, null, [1.08, 0.8, 0.9], true);
  part(B, new THREE.BoxGeometry(0.24, 0.16, 0.06), cJoint, 0, 0.16, 0.19);                              // Bedienkasten auf der Brust
  if (space) {
    part(B, new THREE.SphereGeometry(0.2, 20, 14), cCloth, 0, 0.6, 0, null, null, true);               // Helm
    part(B, new THREE.TorusGeometry(0.15, 0.028, 8, 20), cJoint, 0, 0.43, 0, [H, 0, 0]);                // Halsring
    const lamp = new THREE.BoxGeometry(0.05, 0.07, 0.09);
    part(B, lamp, cDark, -0.205, 0.66, 0.03); part(B, lamp, cDark, 0.205, 0.66, 0.03);                  // Helmlampen
  } else {
    part(B, new THREE.SphereGeometry(0.15, 18, 14), cSkin, 0, 0.57, 0);
    part(B, new THREE.SphereGeometry(0.157, 18, 10, 0, Math.PI * 2, 0, 1.5), cDark, 0, 0.585, -0.012);  // Haar / Haube
  }
  // Tornister: Kasten mit runden Kanten, zwei Tanks, Streifen, Düsenblöcke an den Ecken
  part(B, new THREE.BoxGeometry(0.5, 0.62, 0.2), cPack, 0, 0.17, -0.28);
  const edge = new THREE.CylinderGeometry(0.1, 0.1, 0.5, 12);
  part(B, edge, cPack, 0, 0.48, -0.28, [0, 0, H]); part(B, edge, cPack, 0, -0.14, -0.28, [0, 0, H]);
  const tank = new THREE.CapsuleGeometry(0.07, 0.34, 4, 10);
  part(B, tank, cMetal, -0.12, 0.17, -0.4); part(B, tank, cMetal, 0.12, 0.17, -0.4);
  part(B, new THREE.BoxGeometry(0.505, 0.045, 0.205), cTrim, 0, 0.4, -0.28);
  const block = new THREE.BoxGeometry(0.1, 0.1, 0.1);
  for (const [x, y] of [[-0.27, 0.5], [0.27, 0.5], [-0.27, -0.16], [0.27, -0.16]]) part(B, block, cDark, x, y, -0.3);
  // Armlehnen nach vorn mit Handgriffen
  const rest = new THREE.BoxGeometry(0.07, 0.06, 0.46), grip = new THREE.CylinderGeometry(0.022, 0.022, 0.09, 8);
  for (const x of [-0.35, 0.35]) { part(B, rest, cPack, x, 0.0, 0.02); part(B, grip, cDark, x, 0.07, 0.21); }
  build(B, body);
  if (space) {
    const v = new THREE.Mesh(new THREE.SphereGeometry(0.172, 20, 14, 0, Math.PI * 2, 0.2, 1.2), visorMat);
    v.position.set(0, 0.605, 0.052); v.rotation.x = H; body.add(v); fused.push(v);
  }

  // Glieder mit Gelenk: Oberteil hängt an Schulter/Hüfte, Unterteil am Ellbogen/Knie
  const limb = (x, y, upper, lower, r, cEnd, endScale, endZ = 0) => {
    const top = new THREE.Group(); top.position.set(x, y, 0); body.add(top);
    const T = [];
    part(T, new THREE.SphereGeometry(r * 1.22, 10, 8), cJoint);
    part(T, new THREE.CapsuleGeometry(r, upper, 3, 8), cCloth, 0, -upper / 2 - r * 0.5, 0, null, null, true);
    build(T, top);
    const mid = new THREE.Group(); mid.position.y = -upper - r; top.add(mid);
    const L = [];
    part(L, new THREE.SphereGeometry(r * 1.1, 10, 8), cJoint);
    part(L, new THREE.CapsuleGeometry(r * 0.94, lower, 3, 8), cCloth, 0, -lower / 2 - r * 0.5, 0, null, null, true);
    part(L, new THREE.SphereGeometry(r * 1.25, 10, 8), cEnd, 0, -lower - r * 1.25, endZ, null, endScale);
    build(L, mid);
    return { top, mid };
  };
  const arms = [limb(-0.3, 0.34, 0.17, 0.17, 0.068, cDark, [1, 1, 1]), limb(0.3, 0.34, 0.17, 0.17, 0.068, cDark, [1, 1, 1])];
  const legs = [limb(-0.115, -0.24, 0.24, 0.25, 0.085, cJoint, [1, 0.8, 1.45], 0.035), limb(0.115, -0.24, 0.24, 0.25, 0.085, cJoint, [1, 0.8, 1.45], 0.035)];
  arms[0].top.rotation.z = -0.2; arms[1].top.rotation.z = 0.2;

  // Düsen am Tornister: Lichtkegel, die mit dem Schub nach hinten wachsen (Fuß an der Düse)
  const F = [], cone = new THREE.ConeGeometry(0.055, 0.5, 8, 1, true);
  part(F, cone, cDark, -0.27, 0.25, 0); part(F, cone, cDark, 0.27, 0.25, 0);
  const flames = build(F, body, flameMat);
  flames.position.set(0, -0.16, -0.36); flames.rotation.x = -H - 0.3;

  let t = 0, lean = 0;
  return {
    root, height: 1.8, builtIn: true,
    update(dt, s = {}) {
      t += dt;
      const thrust = s.thrust || 0;
      // schwerelos: Knie locker angewinkelt, die Hände an den Griffen; unter Schub streckt sich die Figur nach vorn
      lean += (Math.min(1, thrust) * (0.55 + 0.6 * (s.warp || 0)) - lean) * Math.min(1, dt * 2.5);
      const k = Math.min(1, lean / 0.55), sway = Math.sin(t * 0.9) * 0.05;
      body.rotation.x = lean;
      for (let i = 0; i < 2; i++) {
        const sg = i ? -1 : 1;
        arms[i].top.rotation.x = 0.18 + sway * 0.3 * sg; arms[i].mid.rotation.x = -1.42 - sway * 0.2 * sg;
        legs[i].top.rotation.x = -0.34 * (1 - k) + 0.1 * k + sway * sg; legs[i].mid.rotation.x = 0.72 * (1 - k) + 0.12 * k - sway * 0.6 * sg;
      }
      body.position.y = 1.0 + Math.sin(t * 0.7) * 0.015;
      flameMat.opacity = Math.min(0.9, thrust * 0.9);
      flames.scale.y = 0.5 + thrust * (1.2 + (s.warp || 0) * 2.5) + Math.sin(t * 37) * 0.08;
    },
    setLook(l) {
      if (space || !l?.cloak) return;
      cCloth.set(l.cloak);
      for (const m of fused) {
        const c = m.geometry.attributes.color;
        for (const [start, n] of m.geometry.userData.cloth || []) for (let k = start; k < start + n; k++) c.setXYZ(k, cCloth.r, cCloth.g, cCloth.b);
        if (c) c.needsUpdate = true;
      }
    },
    dispose() { for (const m of fused) m.geometry.dispose(); suitMat.dispose(); visorMat.dispose(); flameMat.dispose(); },
  };
}
