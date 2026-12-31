// Licht, das die Wellen zurückwerfen. Die Sonne steht auch im Wasser, und von dort beleuchtet sie alles, was knapp darüber liegt: Bohlen von unten, Pfähle, Bootswände, eine Klippe, den Bauch eines
// großen Tiers, jemanden am Steg. Wer am Wasser steht, kennt das Flimmern.
//
// Die Rechnung steht an einer einzigen Stelle, im gemeinsamen Baustein für alle Oberflächen (atmosphere.js, patchMaterial). Kein Gegenstand weiß davon, und keiner musste dafür angefasst werden.
// Hier entsteht nur die kleine Karte dazu: Wo rund um die Kamera ist Wasser? 64 mal 64 Punkte, wenige Zeilen je Bild, neu nur, wenn die Kamera ein Stück weiter ist.
import * as THREE from '../../vendor/three.min.js';
import { atmo } from './atmosphere.js';
const N = 64, BREIT = 192, ZEILEN = 3, klemm = (x, a, b) => (x < a ? a : x > b ? b : x);
/** Der Schalter dazu, gemerkt auf diesem Gerät (Raum „Blindvergleich“) */
const MERK = 'terra.wasserlicht'; let an = (() => { try { return localStorage.getItem(MERK) !== '0'; } catch { return true; } })();
export const wasserlichtAn = () => an, setzeWasserlicht = (x) => { an = !!x; try { localStorage.setItem(MERK, an ? '1' : '0'); } catch { /* dann nur für jetzt */ } };
export class Uferkarte {
  constructor() { this.neu = new Uint8Array(N * N * 4); this.tex = new THREE.DataTexture(new Uint8Array(N * N * 4), N, N, THREE.RGBAFormat); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.needsUpdate = true; this.zeile = N + 1; this.ziel = null; this.aus = typeof location !== 'undefined' && /[?&]wasserlicht=aus/.test(location.search); }
  /** h: (x, z) → Boden · meer: Spiegel [m]. Je Aufruf höchstens drei Zeilen, das sind 192 Höhen */
  frame(cam, h, meer) {
    const g = BREIT / 6, x = Math.round(cam.x / g) * g, z = Math.round(cam.z / g) * g, U = atmo.uUfer.value; atmo.uUferK.value = this.aus || !an || !this.da ? 0 : 3.6 * (1 - 0.72 * atmo.uNight.value) * klemm(1 - (cam.y - meer - 60) / 90, 0, 1);
    if (!this.ziel || this.ziel.x !== x || this.ziel.z !== z || this.ziel.h !== h || this.ziel.meer !== meer) { this.ziel = { x, z, h, meer }; this.zeile = 0; }
    for (let k = 0; k < ZEILEN && this.zeile < N; k++, this.zeile++) { const zz = z + ((this.zeile + 0.5) / N - 0.5) * BREIT; for (let j = 0; j < N; j++) { const t = meer - h(x + ((j + 0.5) / N - 0.5) * BREIT, zz), i = (this.zeile * N + j) * 4; this.neu[i] = 255 * klemm(t / 0.5, 0, 1); this.neu[i + 3] = 255; } }
    if (this.zeile === N) { this.zeile++; this.tex.image.data.set(this.neu); this.tex.needsUpdate = true; atmo.tUfer.value = this.tex; U.set(x, z, 1 / BREIT, meer); this.da = this.neu.some((v, i) => i % 4 === 0 && v > 20); }
  }
  dispose() { atmo.uUferK.value = 0; this.da = false; this.ziel = null; this.tex.dispose(); }
}
