// Die Kamera, die nicht durch Wände schaut.
//
//   Bewegt wird kein Punkt, sondern eine Kugel, die die ganze vordere Bildfläche samt Ecken umschließt: halbe Höhe = Nahabstand × tan(Öffnungswinkel / 2), halbe Breite
//   = halbe Höhe × Seitenverhältnis. Sie fährt vom Kopf aus in Schritten, die nie länger sind als der sichere Abstand zur nächsten festen Fläche (formen.js · abstandN);
//   darum kann auch eine 5 mm dünne Wand nicht zwischen zwei Proben verschwinden, und eine zuschlagende Tür zählt in dem Bild, in dem sie da ist.
//   Eingeschränkt wird sofort, freigegeben weich. Geprüft wird die Stelle, die am Ende wirklich gilt: nach Glättung, Wippen und Nachfedern noch einmal.
//   Wird es eng: erst näher heran, dann über die freiere Schulter, zuletzt für einen Moment durch die eigenen Augen. Die Blickrichtung bleibt dabei stehen.

import * as THREE from '../../vendor/three.min.js';
import { angleDelta, clamp, damp, dampAngle, smoothstep } from '../core/math.js';

export const ANSICHTEN = { verfolger: 'Verfolger', schulter: 'Über die Schulter', ego: 'Aus den Augen' };
const MIN_ZOOM = 1.2, V = { a: new THREE.Vector3(), f: new THREE.Vector3(), k: new THREE.Vector3(), q: new THREE.Vector3(), look: new THREE.Vector3(), rechts: new THREE.Vector3(), auge: new THREE.Vector3(), z: new THREE.Vector3() }, E = new THREE.Euler(0, 0, 0, 'YXZ');

/** Halbmesser der Kugel um Auge und vordere Bildfläche, je Meter Nahabstand */
export const kugel = (fov, aspect) => { const t = Math.tan((fov * Math.PI) / 360); return Math.sqrt(1 + t * t * (1 + aspect * aspect)); };
/** Wie weit kommt eine Kugel (Halbmesser r) von a nach b? @returns {number} Anteil 0…1. Nie zu weit: Jeder Schritt ist höchstens so lang wie die freie Luft */
export function fahrt(C, a, b, r, fein = 0.002) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz); if (L < 1e-7) return 1; let s = 0; const weit = Math.max(2 * r, 1.5), d0 = C.abstand(a.x, a.y, a.z, weit), R = Math.min(r, d0 * 0.92);          // Steht der Kopf selbst dicht an der Wand, gilt, was dort noch frei ist
  for (let k = 0; k < 90; k++) { const u = s / L, d = C.abstand(a.x + dx * u, a.y + dy * u, a.z + dz * u, weit) - R; if (d <= fein * 0.5) return Math.max(0, s - fein) / L; s += Math.max(d, fein); if (s >= L) return 1; } return Math.min(1, s / L);
}

/** Ein Bild der Kamera. rig: CameraRig, P: Player */
export function blick(rig, dt, P) {
  const w = rig.world, C = w.collision, H = rig.hoehe, gr = H / 1.75, weit = gr === 1 ? 1 : gr ** 0.92, m = Math.min(1, gr), cam = rig.camera, first = rig._first, ruhig = !!rig.ruhig, art = rig.firstPerson ? 'ego' : rig.ansicht === 'ego' ? 'verfolger' : rig.ansicht || 'verfolger', S = (rig._bl ||= { frei: undefined, seite: 0, hoch: 0, ego: 0, eng: 0, letzt: new THREE.Vector3(), nah: 0.35, zahl: { bilder: 0, eng: 0, kreuzt: 0, ego: 0, seite: 0 }, side: 1 }); rig._idle += dt; S.zahl.bilder++;
  if (rig._idle > 1.4 && P.speed > 1.2 * (P.tempo || 1)) { const diff = angleDelta(rig.bearing, P.heading); rig.bearing = dampAngle(rig.bearing, P.heading, 1.1 * Math.max(0, Math.cos(diff / 1.25)), dt); }
  // Abstand: wie bisher, wächst mit der Flughöhe
  const flying = P.mode === 'glide' || P.mode === 'swim', lift = flying ? Math.min(P.agl, 3400) : Math.min(P.agl, 30), zoom = art === 'schulter' ? Math.min(rig.zoom, 2.6) : rig.zoom, target = zoom * weit * (1 + lift / 42), reach = zoom * weit * (1 + (lift / 42) / (1 + lift / 400)); rig.distance = first ? target : damp(rig.distance, target, 2.6, dt); rig.range = first ? reach : damp(rig.range, reach, 2.6, dt); const dist = rig.range;
  const vel = P.vel, leadMax = flying && !ruhig ? Math.min(dist * 0.16, 3 + dist * 0.05) : 0, sp = Math.hypot(vel.x, vel.z), k = sp > 0.01 ? (leadMax * (1 - Math.exp(-sp / 28))) / sp : 0; if (first) rig._lead.set(0, 0, 0); else { rig._lead.x = damp(rig._lead.x, -vel.x * k, 1.6, dt); rig._lead.z = damp(rig._lead.z, -vel.z * k, 1.6, dt); rig._lead.y = damp(rig._lead.y, flying && !ruhig ? clamp(-vel.y * 0.05, -leadMax * 0.5, leadMax * 0.5) : 0, 1.6, dt); }
  const close = clamp((3.2 * weit - dist) / ((3.2 - MIN_ZOOM) * weit), 0, 1); rig.close = first ? close : damp(rig.close || 0, close, 5, dt);
  // Kopf: Von hier geht jede Prüfung aus. Unter einem Balken sinkt er mit dem geduckten Leib
  const steht = H * (1 - (P.duck || 0)), rk = 0.11 * m + 0.012, A = V.a.set(P.pos.x, P.pos.y + Math.max(0.35 * H, Math.min(0.86 * steht, (P.platz ?? 1e9) - rk - 0.02 * H)), P.pos.z), wesen = gr !== 1 || !!rig.wesen;
  const fyRoh = P.pos.y + Math.min((1.45 / 1.75) * steht, (P.platz ?? 1e9) - rk - 0.02 * H) + Math.min(4 * gr, dist * 0.03) + rig.close * (wesen ? -0.3 * H : 0.13 * gr);
  if (first) rig.focus.set(P.pos.x, fyRoh, P.pos.z); else { const follow = 16 + sp * 0.45; rig.focus.x = damp(rig.focus.x, P.pos.x + rig._lead.x, follow, dt); rig.focus.y = damp(rig.focus.y, fyRoh + rig._lead.y, 12, dt); rig.focus.z = damp(rig.focus.z, P.pos.z + rig._lead.z, follow, dt); }
  const cp = Math.cos(rig.pitch), sn = Math.sin(rig.pitch), look = V.look.set(Math.sin(rig.bearing) * cp, -sn, -Math.cos(rig.bearing) * cp), rechts = V.rechts.set(Math.cos(rig.bearing), 0, Math.sin(rig.bearing)); rig._look.copy(look);
  const nahGenug = dist < 140; let d = dist, K = V.k; const F = V.f.copy(rig.focus); const prob = (s, h, D) => { V.z.copy(F).addScaledVector(rechts, s); V.z.y += h; const t0 = fahrt(C, A, V.z, rk); V.q.lerpVectors(A, V.z, t0); K.copy(V.q).addScaledVector(look, -D); return fahrt(C, V.q, K, rk) * D; };
  if (nahGenug) {
    // Welche Schulter? Aus der Ferne steht die Kamera genau dahinter; je näher, desto weiter zur Seite, sonst sähe man nur den eigenen Rücken
    const breit = 0.46 * H, sollS = (art === 'schulter' ? 1 : smoothstep(2.6 * H, 1.3 * H, Math.min(dist, S.frei ?? dist))) * breit * S.side; S.seite = first ? sollS : damp(S.seite, sollS, 6, dt); let frei = prob(S.seite, 0, dist);
    if (frei < Math.min(dist, 1.5 * H) * 0.98) { S.zahl.eng++; const W = [[S.side * breit, 0, 0.14 * H], [-S.side * breit, 0, 0], [0, 0.32 * H, 0]]; let best = null, bw = -1; for (const [s, h, plus] of W) { const q = prob(s, h, dist); if (q + plus > bw) { bw = q + plus; best = [s, q]; } } if (best[0] * S.side < 0 && best[1] > frei + 0.2 * H && (S.wechsel = (S.wechsel || 0) + dt) > 0.12) { S.side = -S.side; S.wechsel = 0; S.zahl.seite++; } else if (!(best[0] * S.side < 0)) S.wechsel = 0; frei = prob(S.seite, 0, dist); }
    S.frei = first || S.frei === undefined ? frei : frei < S.frei ? frei : damp(S.frei, frei, 2.4, dt); d = Math.min(S.frei, frei, dist); prob(S.seite, 0, d);
    // Reicht der Platz nicht einmal für einen Blick über die Schulter, schaut man für einen Moment durch die eigenen Augen
    if (frei < 0.62 * H && !P.sitz) S.eng = Math.min(0.5, S.eng + dt); else if (frei > 0.95 * H) S.eng = Math.max(0, S.eng - dt * 0.8); if (S.eng > 0.14) { if (!S.ego) S.zahl.ego++; S.ego = 1; } else if (S.eng <= 0) S.ego = 0;
  } else { S.frei = dist; S.ego = 0; K.copy(F).addScaledVector(look, -d); }
  const pos = rig._pos.copy(K);
  // Aufsetzen und Schritte wippen mit; wer einen ruhigen Horizont will, bekommt nichts davon
  if (!first && rig._mode !== 'walk' && P.mode === 'walk') rig._dipV -= Math.min(2.6, Math.abs(rig._vy || 0) * 0.22) * m; rig._mode = P.mode; rig._vy = P.vel.y; rig._dipV += (-rig._dip * 90 - rig._dipV * 11) * dt; rig._dip = first || ruhig ? 0 : clamp(rig._dip + rig._dipV * dt, -0.45 * m, 0.2 * m);
  const tempo = P.speed / (P.tempo || 1), walking = P.mode === 'walk' && tempo > 0.4; rig._stride += dt * Math.min(tempo, 6) * 4.2; rig._bob = damp(rig._bob, walking && !ruhig ? 1 : 0, 6, dt); const bob = Math.sin(rig._stride) * rig._bob * (0.012 + 0.026 * rig.eye) * Math.min(1, tempo / 1.4) * gr; pos.y += rig._dip + bob;
  const flach = P.under ? -Infinity : w.ground(pos.x, pos.z), luft = Math.min(0.9, 0.3 + d * 0.16) * m; if (nahGenug ? pos.y < flach + 0.22 * m : pos.y < flach + luft) pos.y = flach + (nahGenug ? 0.22 * m : luft);          // auch nicht unter den Wasserspiegel
  // Durch die eigenen Augen
  const ego = rig.firstPerson || S.ego ? 1 : 0; rig.eye = first ? ego : damp(rig.eye, ego, S.ego ? 13 : 7, dt); if (rig.eye > 0.999 && ego) rig.eye = 1; if (rig.eye < 0.001) rig.eye = 0; P.firstPerson = rig.eye > 0.55;
  if (rig.eye > 0) { const auge = V.auge.set(A.x, P.pos.y + Math.min((1.63 / 1.75) * steht, (P.platz ?? 1e9) - rk - 0.01 * H) + (ego ? rig._dip + bob : 0), A.z), vor = V.z.copy(auge); vor.x += look.x * 0.16 * gr; vor.z += look.z * 0.16 * gr; if (nahGenug) { auge.lerpVectors(A, auge, fahrt(C, A, auge, rk)); vor.lerpVectors(auge, vor, fahrt(C, auge, vor, rk)); } pos.lerp(vor, rig.eye); }
  if (rig._shake > 0.002) { const a = ruhig ? 0 : rig._shake * m; pos.x += (Math.random() - 0.5) * a * 0.1; pos.y += (Math.random() - 0.5) * a * 0.1; }
  // Letzte Prüfung an der Stelle, die wirklich gilt – und auf dem Weg dorthin seit dem letzten Bild
  if (nahGenug) { const t = fahrt(C, A, pos, rk); if (t < 1) pos.lerpVectors(A, pos, t); if (!first && S.letzt.distanceTo(pos) < 6 * Math.max(1, H) && C.strahl && C.strahl(S.letzt, pos) < 1) { S.zahl.kreuzt++; S.frei = Math.min(S.frei, pos.distanceTo(A)); } }
  S.letzt.copy(pos); cam.position.copy(pos); const abst = Math.hypot(pos.x - A.x, pos.y - A.y, pos.z - A.z); P.nah = smoothstep(0.38 * H, 0.72 * H, abst);
  // Blickrichtung: genau die, die der Finger vorgibt. Nur weit oben zielt sie auf die Figur, damit sie bei schneller Fahrt im Bild bleibt
  if (nahGenug) cam.quaternion.setFromEuler(E.set(-rig.pitch, -rig.bearing, 0, 'YXZ')); else cam.lookAt(rig.focus);
  const rate = dt > 0 && !first ? angleDelta(rig._heading, P.heading) / dt : 0; rig._heading = P.heading; rig._turn = damp(rig._turn, clamp(rate, -2.5, 2.5), 4, dt); const bank = flying && !ruhig ? clamp(-rig._turn * (0.05 + Math.min(0.07, P.speed * 0.0016)), -0.12, 0.12) : 0; rig.roll = first ? 0 : damp(rig.roll, bank, 2.5, dt); if (Math.abs(rig.roll) > 1e-4) cam.rotateZ(rig.roll);
  if (cam.fov !== rig._fovSet) rig._fovBase = cam.fov; const boost = ruhig ? -rig.close * (1 - rig.eye) * 15 : (flying ? 9 * (1 - Math.exp(-P.speed / 60)) + (P.boost ? 2.5 : 0) : Math.min(2.5, Math.max(0, tempo - 2.5) * 0.7)) - rig.close * (1 - rig.eye) * 15; rig.fovBoost = first ? boost : damp(rig.fovBoost, boost, 2.2, dt); if (rig._shake > 0.002) { if (!ruhig) cam.rotateZ((Math.random() - 0.5) * rig._shake * 0.012); rig._shake = damp(rig._shake, 0, 4, dt); } rig._fovSet = cam.fov = rig._fovBase + rig.fovBoost; cam.updateProjectionMatrix();
  // Nahabstand: höchstens so groß, dass keine Ecke der Bildfläche eine Wand berührt
  { const q = kugel(cam.fov, cam.aspect || 1), normal = Math.max(0.35 * m, Math.min((P.agl || 0) * 0.01, 12)), frei = nahGenug ? C.abstand(pos.x, pos.y, pos.z, normal * q * 1.1) : normal * q * 2; S.nah = clamp((frei * 0.94) / q, 0.012 * m, normal); rig.nahebene = S.nah; rig.luft = frei; }
  rig._first = false;
}
