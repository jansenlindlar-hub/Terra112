// Der Planet unter der Welt. Die Kacheln rund um die Figur sind ein flaches Stück Land – ab ein paar Kilometern
// Höhe sieht man über ihren Rand hinaus. Dort liegt dieselbe Erde, die man aus dem All sieht (planet/earth.js,
// NASA Blue Marble): als Kugel in wahrer Größe, deren Oberfläche am Ursprung der Welt die Kacheln berührt.
// So krümmt sich der Horizont von selbst, und der Aufstieg ins All braucht keinen Schnitt: Die Kugel, über der
// man in der Welt steigt, ist dieselbe, um die man danach fliegt.

import * as THREE from '../../vendor/three.min.js';
import { Earth, EARTH_SHELL } from '../planet/earth.js';
import { R_EARTH } from '../cosmos/bodies.js';
import { dirFromLatLon } from '../render/globe.js';
import { atmo } from '../render/atmosphere.js';

const RAD = Math.PI / 180;

export class PlanetBelow {
  constructor({ engine, scene, landTexture = null }) {
    this.earth = new Earth({ engine, landTexture, segments: engine.tierId === 'low' ? 192 : 320 });
    this._asked = false;
    this._toBody = new THREE.Matrix4();   // Welt → erdfest (nur Drehung)
    const g = this.earth.group;
    g.visible = false;
    // Kulisse: gleich nach Himmel und Wolken gezeichnet, ohne Tiefe – das Land der Kacheln liegt immer davor.
    for (const mesh of [this.earth.surface, this.earth.shell]) { mesh.material.depthTest = false; mesh.material.depthWrite = false; }
    this.earth.uniforms.uShellCut.value = 1;   // … und die Lufthülle nur dort, wo der Blick am Boden vorbeigeht
    this.earth.surface.renderOrder = -960;
    this.earth.shell.renderOrder = -959;
    scene.add(g);
  }

  /** Legt die Kugel so, dass (lat, lon) im Ursprung der Welt liegt: Osten = +X, oben = +Y, Süden = +Z. */
  anchor(lat, lon) {
    const la = lat * RAD, lo = lon * RAD;
    const up = dirFromLatLon(lat, lon, new THREE.Vector3());
    const south = new THREE.Vector3(Math.sin(la) * Math.sin(lo), -Math.cos(la), Math.sin(la) * Math.cos(lo));
    const east = new THREE.Vector3(Math.cos(lo), 0, -Math.sin(lo));
    this._toBody.makeBasis(east, up, south);
    const g = this.earth.group;
    g.quaternion.setFromRotationMatrix(this._toBody).invert();
    g.scale.setScalar(R_EARTH);
    g.position.set(0, -R_EARTH, 0);
    g.updateMatrixWorld(true);
    this.lat = lat; this.lon = lon;
  }

  /** Sichtweite bis zum Horizont aus einer Höhe über dem Meer. */
  static horizon(altitude) { const h = Math.max(0, altitude); return Math.sqrt(2 * R_EARTH * h + h * h); }

  /**
   * So weit muss die Kamera zeichnen: bis zum Horizont und weiter bis dorthin, wo ein Blick knapp über ihn die
   * Lufthülle der Kugel wieder verlässt – sonst fehlt genau am Horizont ein Streifen ihres Leuchtens.
   */
  static reach(altitude) { return (PlanetBelow.horizon(altitude) + PlanetBelow.horizon((EARTH_SHELL - 1) * R_EARTH)) * 1.3; }

  /**
   * @param {object} env Umgebung der Welt (Zeit, Sonnenrichtung)
   * @param {number} altitude Höhe der Kamera über dem Meer in Metern
   */
  update(dt, env, altitude) {
    // Aufnahmen rechtzeitig holen; unter gut einem Kilometer verdeckt das Land den Rand der Welt ohnehin
    if (altitude > 500 && !this._asked) { this._asked = true; this.earth.load(); }
    const show = altitude > 1200;
    this.earth.group.visible = show;
    if (!show) return;
    this.earth.update(dt, env.now());
    if (env._sunDir) this.earth.uniforms.uSun.value.fromArray(env._sunDir).applyMatrix4(this._toBody).normalize();
    // Zum Horizont hin nimmt die Kugel den Dunst des Welt-Himmels an – so stoßen beide ohne Kante aneinander.
    // Ab gut 15 km trägt die Kugel ihren eigenen hellen Saum (ihre Lufthülle), dann braucht es ihn nicht mehr.
    const air = env.state.air ?? 1, f = atmo.uFogColor.value, k = Math.pow(air, 0.4);
    const fade = 1 - Math.min(1, Math.max(0, (altitude - 5000) / 11000));
    // Mit gerechneter Lufthülle trägt die Kugel genau die Luft des Himmels darüber; erst kurz vor der Übergabe an den
    // Kosmos wechselt sie zu ihrer eigenen.
    const phys = atmo.uSkyP.value.y > 0.5, s = Math.min(1, Math.max(0, (altitude - 26000) / 30000));
    this.earth.uniforms.uWorldAir.value = phys ? 1 - s * s * (3 - 2 * s) : 0;
    this.earth.uniforms.uWorldHaze.value.set(f.r * k, f.g * k, f.b * k, phys ? 0 : fade);
    // Die Lufthülle der Kugel (der helle Saum am Horizont) übernimmt mit der Höhe vom Himmel der Welt.
    // Unten leuchtet noch der Himmel der Welt; der Saum blendet ein und ist bei der Übergabe an den Kosmos voll da.
    const gain = phys ? s : Math.min(1, Math.max(0, (altitude - 9000) / 43000));
    this.earth.shell.visible = gain > 0.01;
    this.earth.uniforms.uShellGain.value = gain * gain * (3 - 2 * gain);
  }
}
