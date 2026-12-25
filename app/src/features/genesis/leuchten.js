// Alles, was im Spiel leuchtet: Punkte, Kristalle und Strahlen. Wer etwas zeigen will, sagt es in jedem Bild neu
// (punkt, kristall, strahl) – gezeichnet wird das Ganze mit drei Befehlen, egal wie viel es ist.

import * as THREE from '../../../vendor/three.min.js';

const NP = 420, NK = 90, NS = 150, Y = new THREE.Vector3(0, 1, 0);
export class Leuchten {
  constructor(engine) {
    this.engine = engine; const S = engine.scene, G = new THREE.BufferGeometry(); this.P = new Float32Array(NP * 4); this.F = new Float32Array(NP * 4); G.setAttribute('position', new THREE.BufferAttribute(this.P, 4)); G.setAttribute('aF', new THREE.BufferAttribute(this.F, 4)); G.setDrawRange(0, 0); this.U = { uH: { value: 800 }, uT: { value: 0 } };
    const glut = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    this.punkte = new THREE.Points(G, new THREE.ShaderMaterial({ ...glut, uniforms: this.U, vertexShader: 'attribute vec4 aF; uniform float uH; varying vec4 vF; void main() { vF = aF; vec4 m = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * m; gl_PointSize = clamp(color_g() , 1.5, 190.0); }'.replace('color_g()', 'aSize * uH / max(-m.z, 0.4)').replace('attribute vec4 aF;', 'attribute vec4 aF; attribute float aSize;'), fragmentShader: 'varying vec4 vF; void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float d = dot(q, q); float a = exp(-d * 4.5) * 0.75 + exp(-d * 38.0) * 1.6 - 0.012; if (a < 0.004) discard; gl_FragColor = vec4(vF.rgb * a * vF.a, 1.0); }' }));
    this.S = new Float32Array(NP); G.setAttribute('aSize', new THREE.BufferAttribute(this.S, 1)); this.P3 = new Float32Array(NP * 3); G.setAttribute('position', new THREE.BufferAttribute(this.P3, 3));
    const K = new THREE.OctahedronGeometry(0.5, 0); K.scale(0.62, 1.25, 0.62); const mk = new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: 'varying vec3 vN, vV, vC; void main() { vec4 w = instanceMatrix * vec4(position, 1.0); vec4 m = viewMatrix * w; vN = normalize(mat3(viewMatrix) * mat3(instanceMatrix) * normal); vV = normalize(-m.xyz); vC = instanceColor; gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec3 vN, vV, vC; void main() { vec3 n = normalize(cross(dFdx(vV), dFdy(vV))); float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); vec3 c = vC * (0.32 + 1.15 * f * f) + vC * 0.35 * smoothstep(0.55, 1.0, f); gl_FragColor = vec4(c + vec3(0.03), 1.0); }' });
    mk.fragmentShader = 'varying vec3 vN, vV, vC; void main() { float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(vC * (0.3 + 1.2 * f * f + 0.35 * smoothstep(0.55, 1.0, f)) + 0.02, 1.0); }';
    this.kristalle = new THREE.InstancedMesh(K, mk, NK); this.kristalle.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NK * 3), 3);
    const Z = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true); Z.translate(0, 0.5, 0); this.strahlen = new THREE.InstancedMesh(Z, new THREE.ShaderMaterial({ ...glut, side: THREE.DoubleSide, vertexShader: 'attribute float aA; varying vec3 vC, vN, vV; varying float vA, vY; void main() { vec4 w = instanceMatrix * vec4(position, 1.0); vec4 m = viewMatrix * w; vY = position.y; vA = aA; vC = instanceColor; vN = mat3(viewMatrix) * normalize(mat3(instanceMatrix) * vec3(normal.x, 0.0, normal.z)); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec3 vC, vN, vV; varying float vA, vY; void main() { float f = abs(dot(normalize(vN), normalize(vV))); float hoch = vA < 0.0 ? pow(1.0 - vY, 1.6) : 1.0; gl_FragColor = vec4(vC * abs(vA) * f * f * hoch, 1.0); }' }), NS);
    this.strahlen.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NS * 3), 3); this.A = new THREE.InstancedBufferAttribute(new Float32Array(NS), 1); Z.setAttribute('aA', this.A);
    for (const o of [this.punkte, this.kristalle, this.strahlen]) { o.frustumCulled = false; o.visible = false; o.renderOrder = o === this.kristalle ? 0 : 7; S.add(o); } this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._a = new THREE.Vector3(); this._b = new THREE.Vector3(); this._s = new THREE.Vector3(); this.leer();
  }
  leer() { this.np = this.nk = this.ns = 0; return this; }
  /** g: Größe in Metern, c: Farbe [r, g, b], a: Stärke */
  punkt(x, y, z, g, c, a = 1) { const i = this.np; if (i >= NP || a <= 0.003) return; this.np++; this.P3[i * 3] = x; this.P3[i * 3 + 1] = y; this.P3[i * 3 + 2] = z; this.S[i] = g; this.F[i * 4] = c[0]; this.F[i * 4 + 1] = c[1]; this.F[i * 4 + 2] = c[2]; this.F[i * 4 + 3] = a; }
  kristall(x, y, z, s, yaw, c, a = 1) { const i = this.nk; if (i >= NK) return; this.nk++; this._m.compose(this._a.set(x, y, z), this._q.setFromAxisAngle(Y, yaw), this._s.setScalar(s)); this._m.toArray(this.kristalle.instanceMatrix.array, i * 16); this.kristalle.instanceColor.array.set([c[0] * a, c[1] * a, c[2] * a], i * 3); }
  /** Strahl von … nach …, Dicke d. hoch: verblasst zum Ende hin */
  strahl(x0, y0, z0, x1, y1, z1, d, c, a = 1, hoch = false) { const i = this.ns; if (i >= NS || a <= 0.002) return; this.ns++; this._b.set(x1 - x0, y1 - y0, z1 - z0); const l = this._b.length() || 1e-3; this._m.compose(this._a.set(x0, y0, z0), this._q.setFromUnitVectors(Y, this._b.multiplyScalar(1 / l)), this._s.set(d, l, d)); this._m.toArray(this.strahlen.instanceMatrix.array, i * 16); this.strahlen.instanceColor.array.set(c, i * 3); this.A.array[i] = hoch ? -a : a; }
  zeig(cam) {
    this.U.uH.value = (this.engine.renderer?.domElement?.height || 800) / (2 * Math.tan((cam.fov * Math.PI) / 360)); const G = this.punkte.geometry; this.punkte.visible = this.np > 0; G.setDrawRange(0, this.np); for (const n of ['position', 'aF', 'aSize']) { const a = G.attributes[n]; a.clearUpdateRanges(); a.addUpdateRange(0, this.np * a.itemSize); a.needsUpdate = true; }
    for (const [o, n] of [[this.kristalle, this.nk], [this.strahlen, this.ns]]) { o.count = n; o.visible = n > 0; if (!n) continue; o.instanceMatrix.needsUpdate = true; o.instanceColor.needsUpdate = true; } this.A.needsUpdate = this.ns > 0;
  }
  dispose() { for (const o of [this.punkte, this.kristalle, this.strahlen]) { this.engine.scene.remove(o); o.geometry.dispose(); o.material.dispose(); } }
}

/** Glocken und Akkorde, gerechnet statt geladen */
export class Glocke {
  constructor(scape) { this.s = scape; }
  /** Ein Ton. f: Frequenz, v: Lautstärke, l: Länge in Sekunden, hell 0…1 */
  ton(f, v = 0.2, l = 2.2, hell = 0.5, in_ = 0) {
    const c = this.s?.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime + in_, g = c.createGain(), o = c.createOscillator(), m = c.createOscillator(), mg = c.createGain(); o.frequency.value = f; m.frequency.value = f * 2.76; mg.gain.setValueAtTime(f * (0.6 + 2.4 * hell), t); mg.gain.exponentialRampToValueAtTime(f * 0.02, t + l * 0.5); m.connect(mg); mg.connect(o.frequency); o.connect(g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0004, t + l); g.connect(this.s.master); if (this.s.reverb?.input) { const w = c.createGain(); w.gain.value = 0.7; g.connect(w); w.connect(this.s.reverb.input); } o.start(t); m.start(t); o.stop(t + l + 0.05); m.stop(t + l + 0.05);
  }
  akkord(grund, L, v = 0.14, l = 4.5) { L.forEach((h, i) => this.ton(grund * 2 ** (h / 12), v, l, 0.35, i * 0.11)); }
  /** Ein tiefes Summen, das man lauter und leiser machen kann. @returns {function} (Stärke 0…1) */
  summ(f) { const c = this.s?.ctx; if (!c) return () => {}; const g = c.createGain(), o = c.createOscillator(), p = c.createOscillator(); g.gain.value = 0; o.type = 'triangle'; o.frequency.value = f; p.frequency.value = f * 1.5; o.connect(g); p.connect(g); g.connect(this.s.master); o.start(); p.start(); let an = true; return (v) => { if (!an) return; if (v === null) { an = false; g.gain.setTargetAtTime(0, c.currentTime, 0.4); o.stop(c.currentTime + 3); p.stop(c.currentTime + 3); return; } g.gain.setTargetAtTime(0.075 * v, c.currentTime, 0.15); }; }
}
