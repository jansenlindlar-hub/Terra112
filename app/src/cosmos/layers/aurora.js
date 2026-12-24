// Ebene "Polarlicht-Ovale": wo auf der Erde gerade Polarlicht steht.
//
// Live:    das OVATION-Raster von NOAA SWPC (360 × 181 Werte, "Wahrscheinlichkeit sichtbaren Polarlichts" in Prozent) –
//          selbst ein Modell (OVATION Prime), aber von NOAA aus dem gemessenen Sonnenwind gerechnet.
// Sonst:   Kp-Modell nach Starkov (1994) aus dem Kp-Index (live/models.js) – dann steht "Kp-Modell" dabei.
//          Im Archiv Mai 2024 zum Höhepunkt auf die belegte Ausdehnung erweitert ("rekonstruiert").
// Darstellung: Höhe der Leuchtschicht rund 110 km über dem Boden (maßstäblich). Grün ist die Sauerstofflinie bei
//          557,7 nm, Rot die bei 630 nm aus größerer Höhe – bei starken Stürmen und am äquatorseitigen Rand.
//          Die feinen Strahlen sind erfunden (Rauschen entlang der Magnetfeldrichtung); auf der Tagseite ist das
//          Oval abgeschwächt gezeichnet, weil man es dort nicht sieht.

import { THREE, TONE, NOISE, bodyDir, sceneToEcl, band, lgTo, glow, byTier } from './common.js';
import { GEOMAG_POLE, subsolarMagnetic, fromGeomagnetic, GRID_W, GRID_H } from '../../live/models.js';

const VERT = /* glsl */ `
varying vec3 vP; varying vec3 vN, vV;
void main() {
  vP = normalize(position);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelViewMatrix) * position); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `
uniform sampler2D tGrid; uniform vec3 uSun, uPole; uniform float uGain, uStorm, uTime, uDetail;
varying vec3 vP; varying vec3 vN, vV;
${NOISE}
void main() {
  vec3 n = normalize(vP);
  float lon = atan(n.x, n.z), lat = asin(clamp(n.y, -1.0, 1.0));
  vec2 uv = vec2(lon / 6.2831853, lat / 3.1415927 + 0.5);
  float a = texture2D(tGrid, uv).r * 2.55;                     // 0…1 (das Raster kommt als 0…100 von 255)
  if (a < 0.012) discard;
  // Feinstruktur: Strahlen entlang der Feldrichtung, also quer zum magnetischen Breitenkreis
  vec3 e1 = normalize(cross(uPole, vec3(0.0, 0.0, 1.0))), e2 = cross(uPole, e1);
  float az = atan(dot(n, e1), dot(n, e2)), colat = acos(clamp(abs(dot(n, uPole)), 0.0, 1.0));
  float rays = n3(vec3(az * 46.0 + uTime * 0.07, colat * 14.0, uTime * 0.11));
  float folds = n3(vec3(az * 7.0 - uTime * 0.03, colat * 60.0 + uTime * 0.05, 3.0));
  float tex = mix(1.0, (0.35 + 1.1 * rays * rays) * (0.6 + 0.8 * folds), uDetail);
  float night = smoothstep(0.12, -0.18, dot(n, uSun));
  float seen = 0.16 + 0.84 * night;
  // Farbe: grünes Band, bei Sturm roter Saum am schwächeren (äquatorseitigen) Rand und rosa Unterkante
  vec3 green = vec3(0.22, 1.0, 0.42), red = vec3(1.0, 0.13, 0.16), violet = vec3(0.62, 0.35, 1.0);
  float core = smoothstep(0.12, 0.55, a);
  vec3 col = mix(red * (0.35 + 0.65 * uStorm), green, core);
  col = mix(col, violet, 0.16 * uStorm * smoothstep(0.75, 1.0, a) * folds);
  float graze = 1.0 - abs(dot(normalize(vN), normalize(vV)));  // am Erdrand schaut man längs durch die Schicht
  float b = pow(a, 0.8) * tex * seen * (0.55 + 1.6 * pow(graze, 3.0));
  gl_FragColor = vec4(col * b * uGain, 1.0);
  ${TONE}
}`;
const DOT_VERT = /* glsl */ `
uniform float uPx; varying float vF;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vF = smoothstep(0.0, 0.25, dot(normalize(mat3(modelViewMatrix) * position), normalize(-mv.xyz)));
  gl_Position = projectionMatrix * mv; gl_PointSize = 10.0 * uPx;
}`;
const DOT_FRAG = /* glsl */ `
uniform float uGain; varying float vF;
void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float ring = smoothstep(0.22, 0.0, abs(r - 0.72)) * 0.8 + smoothstep(0.32, 0.0, r);
  gl_FragColor = vec4(vec3(1.0, 0.9, 0.75) * ring * vF * uGain, 1.0); ${TONE} }`;

export function createAuroraLayer({ hub, engine, t, getLanguage }) {
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), g = {};
  const data = new Uint8Array(GRID_W * GRID_H);
  let cosmos = null, shell = null, tex = null, dots = null, labels = [], version = -1, info = null, sightVersion = -1, sights = [];

  const layer = {
    name: 'aurora', enabled: true,
    /** Welches Raster gerade gezeichnet wird: { model, kp, quality, source } */
    get info() { return info; },

    attach(c) {
      cosmos = c;
      tex = new THREE.DataTexture(data, GRID_W, GRID_H, THREE.RedFormat, THREE.UnsignedByteType);
      tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping; tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
      const pole = bodyDir(GEOMAG_POLE.lat, GEOMAG_POLE.lon, new THREE.Vector3());
      shell = new THREE.Mesh(new THREE.SphereGeometry(1.0173, byTier(engine, 48, 72, 96), byTier(engine, 32, 48, 64)), glow({ vertexShader: VERT, fragmentShader: FRAG, depthTest: true,
        uniforms: { tGrid: { value: tex }, uSun: { value: new THREE.Vector3(1, 0, 0) }, uPole: { value: pole }, uGain: { value: 0 }, uStorm: { value: 0 }, uTime: { value: 0 }, uDetail: { value: byTier(engine, 0.6, 1, 1) } } }));
      shell.frustumCulled = false; shell.visible = false; shell.renderOrder = 6;
      const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(64 * 3), 3)); dg.setDrawRange(0, 0);
      dots = new THREE.Points(dg, glow({ vertexShader: DOT_VERT, fragmentShader: DOT_FRAG, depthTest: true, uniforms: { uPx: { value: 1 }, uGain: { value: 0 } } }));
      dots.frustumCulled = false; dots.visible = false; dots.renderOrder = 7;
      c.scene.add(shell, dots);
    },

    update(ctx) {
      labels.length = 0;
      const earth = cosmos.bodyFrame('earth'), sun = cosmos.bodyFrame('sun');
      const vis = layer.enabled ? band(lgTo(ctx, earth), 6.9, 7.2, 8.45, 8.85) : 0;
      if (vis > 0.01 && hub.mode === 'live') hub.need('ovation');
      const grid = vis > 0.01 && earth ? hub.auroraGrid(ctx.time) : null;
      shell.visible = !!grid;
      info = grid ? { model: grid.model, kp: grid.kp, quality: grid.quality, source: grid.source, live: grid.live, obs: grid.obs } : null;
      dots.visible = false;
      if (!grid) return;
      if (version !== grid.version) { // Raster (spaltenweise, Länge zuerst) in die Textur (zeilenweise) umschreiben
        version = grid.version;
        for (let lon = 0; lon < GRID_W; lon++) for (let j = 0; j < GRID_H; j++) data[j * GRID_W + lon] = grid.grid[lon * GRID_H + j];
        tex.needsUpdate = true;
      }
      shell.position.copy(earth.position); shell.quaternion.copy(earth.quaternion); shell.scale.setScalar(earth.radius);
      const u = shell.material.uniforms;
      u.uSun.value.copy(sun.position).sub(earth.position).normalize().applyQuaternion(q.copy(earth.quaternion).invert());
      const kp = hub.kpAt(ctx.time)?.kp ?? grid.kp ?? 3;
      u.uStorm.value = Math.max(0, Math.min(1, (kp - 4) / 4)); u.uTime.value += ctx.dt;
      // Das Kp-Modell kennt nur die Lage des Ovals: bei ruhigem Feld schwächer zeichnen (OVATION bringt die Stärke mit)
      u.uGain.value = vis * 0.95 * (grid.model === 'OVATION' ? 1 : Math.max(0.45, Math.min(1, 0.45 + 0.11 * kp)));

      // Beschriftung: am Oval um magnetische Mitternacht, auf der Halbkugel, die zur Kamera zeigt
      const camDir = v.copy(ctx.camera.position).sub(earth.position).normalize().applyQuaternion(q);
      const sub = subsolarMagnetic(ctx.time);
      const model = grid.model === 'OVATION' ? 'OVATION' : grid.model === 'Starkov+' ? t('liveModelReconstructed') : t('liveModelKp');   // kurz: das Telefon ist schmal
      for (const hemi of [1, -1]) {
        fromGeomagnetic(hemi * 66, sub.mlon + 180, g);
        const d = bodyDir(g.lat, g.lon, new THREE.Vector3());
        if (vis < 0.35 || d.dot(camDir) < 0.2) continue;
        labels.push({ name: `${t(hemi > 0 ? 'liveAuroraN' : 'liveAuroraS')} · ${model}`, p: sceneToEcl(d.multiplyScalar(earth.radius * 1.04).applyQuaternion(earth.quaternion).add(earth.position), ctx), prio: 2.4 });
      }
      // Belegte Sichtungen (nur Archiv): solange das Oval erweitert ist
      const sg = hub.active.sightings?.list;
      if (sg && grid.extend > 0.25) {
        if (sightVersion !== hub.version) {
          sightVersion = hub.version; sights = sg.slice(0, 64);
          const pos = dots.geometry.attributes.position;
          sights.forEach((s, i) => { bodyDir(s.lat, s.lon, v).multiplyScalar(1.006); pos.setXYZ(i, v.x, v.y, v.z); });
          pos.needsUpdate = true; dots.geometry.setDrawRange(0, sights.length);
        }
        dots.visible = true; dots.position.copy(earth.position); dots.quaternion.copy(earth.quaternion); dots.scale.setScalar(earth.radius);
        dots.material.uniforms.uPx.value = ctx.px; dots.material.uniforms.uGain.value = vis * Math.min(1, grid.extend * 2) * 1.4;
        const cam2 = v.copy(ctx.camera.position).sub(earth.position).normalize().applyQuaternion(q);
        let n = 0;
        for (const s of sights) {
          const d = bodyDir(s.lat, s.lon, new THREE.Vector3());
          if (vis < 0.6 || d.dot(cam2) < 0.35 || n >= 3 || s.how !== 'eye') continue;   // Namen nur, solange die Erde groß genug im Bild ist
          labels.push({ name: `${s.name} · ${t('liveSighting')}`, p: sceneToEcl(d.multiplyScalar(earth.radius * 1.012).applyQuaternion(earth.quaternion).add(earth.position), ctx), prio: 3.0 + n * 0.1 });
          n++;
        }
      }
    },

    labels(l) { for (const x of labels) l.push(x.name, x.p, null, x.prio); },
    dispose() { cosmos.scene.remove(shell, dots); tex.dispose(); },
  };
  return layer;
}
