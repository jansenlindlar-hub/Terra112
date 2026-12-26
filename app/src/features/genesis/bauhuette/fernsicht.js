// Fernsicht: welche Stufe eines Bauwerks gerade zu sehen ist, und wie ein großes Netz auf die Grafikkarte kommt, ohne dass das Bild stockt.
//
//   bildgroesse   wie viele Bildpunkte etwas gerade breit ist
//   nurSchatten   Stoff für Netze, die Schatten werfen, aber im Hauptbild keine Arbeit machen: Während das Hauptbild seine Liste
//                 schreibt, sind sie unsichtbar; nur solange die Schattenkarte gezeichnet wird, gibt es sie
//   Lader         reicht große Netze feldweise hinüber, ein Feld je Bild
//
// Unter 80 Bildpunkten genügt die einfachste Stufe (weite.js), darüber die mittlere; zurück geht es erst bei 96, damit nichts flackert.

import * as THREE from '../../../../vendor/three.min.js';

export const KLEIN_AB = 80, GROSS_AB = 96;
/** Breite in Bildpunkten für eine Kugel mit Halbmesser R im Abstand d (bis zur Mitte) */
export function bildgroesse(engine, R, d) { const c = engine.camera, H = engine.renderer.domElement.height || 800; return (R / Math.max(1, d) / Math.tan(((c.fov || 60) * Math.PI) / 360)) * H; }

let S = null;
/** Für Netze, die nur Schatten werfen */
export function nurSchatten(renderer) {
  if (S) return S; S = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); S.visible = false; const m = renderer.shadowMap, alt = m.render; m.render = function (lichter, szene, kamera) { S.visible = true; try { alt.call(this, lichter, szene, kamera); } finally { S.visible = false; } }; return S;
}

/** Ein Feld je Bild, die größten zuerst angemeldeten zuerst. Solange nicht alles drüben ist, bleibt das alte Bild stehen */
export class Lader {
  constructor(scene) { this.scene = scene; this.L = []; this.m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()); this.m.material.visible = false; this.m.frustumCulled = false; this.m.castShadow = false; this.m.matrixAutoUpdate = false; }
  /** felder: { name: BufferAttribute }; fertig() kommt, wenn sie auf der Karte liegen. @returns {function} bricht ab */
  reihe(felder, fertig) { const q = { F: Object.entries(felder), i: 0, g: new THREE.BufferGeometry(), fertig }; q.g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9); this.L.push(q); return () => { q.weg = true; }; }
  /** Einmal je Bild, vor dem Zeichnen */
  frame() {
    const q = this.L[0]; if (!q) { if (this.m.parent) this.m.removeFromParent(); return; } if (q.weg || q.i >= q.F.length) { this.L.shift(); this.m.removeFromParent(); this.m.geometry = new THREE.BufferGeometry(); if (!q.weg) q.fertig(); return; }
    q.g.setAttribute(q.F[q.i][0], q.F[q.i][1]); q.i++; this.m.geometry = q.g; if (!this.m.parent) this.scene.add(this.m);
  }
  raeume() { this.L.length = 0; this.m.removeFromParent(); }
}
