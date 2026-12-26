// Environment – der Zustand von Licht und Luft an einem Ort, jetzt.
// Aus echter Zeit, echtem Sonnen- und Mondstand und (optional) echtem Wetter
// entstehen Himmelsfarben, Dunst, Lichtstärken und Fensterlicht. Das ist der
// Kern von "Die Erde, jetzt": In TERRA ist es dort so hell wie dort.

import * as THREE from '../../vendor/three.min.js';
import { atmo } from '../render/atmosphere.js';
import { atmosphereModel, RG } from '../render/atmos/model.js';
import { sunPosition, moonPosition, moonIllumination, localSiderealAngle, solarOffsetSeconds } from '../geo/astro.js';
import { CALM, STAGED, fetchWeather } from './weather.js';
import { Storm } from './storm.js';
import { clamp, lerp, smoothstep, damp } from '../core/math.js';
import { bus } from '../core/events.js';

const RAD = Math.PI / 180;
const C = (hex) => new THREE.Color(hex);

// Stützpunkte nach Sonnenhöhe (Grad). Farben in sRGB, Intensitäten linear.
const KEYS = [
  { alt: -18, zenith: C('#050816'), horizon: C('#0b1226'), glow: C('#0d1530'), sun: C('#000000'), sunI: 0, sky: C('#3a4a7a'), ground: C('#181c2b'), hemiI: 1.05, cloudLit: C('#1b2440'), cloudShade: C('#090d18'), stars: 1 },
  { alt: -10, zenith: C('#081029'), horizon: C('#172447'), glow: C('#2a2f5c'), sun: C('#000000'), sunI: 0, sky: C('#42528a'), ground: C('#1a1f30'), hemiI: 1.05, cloudLit: C('#27305a'), cloudShade: C('#0c1122'), stars: 0.85 },
  { alt: -5, zenith: C('#142a63'), horizon: C('#4f63a0'), glow: C('#c0768a'), sun: C('#000000'), sunI: 0, sky: C('#6074ad'), ground: C('#22283c'), hemiI: 1.0, cloudLit: C('#a585a3'), cloudShade: C('#2a3358'), stars: 0.3 },
  { alt: -1.5, zenith: C('#27498c'), horizon: C('#9391b8'), glow: C('#ff9a58'), sun: C('#ff7a45'), sunI: 0, sky: C('#8a97c5'), ground: C('#3a3441'), hemiI: 0.98, cloudLit: C('#ffab7a'), cloudShade: C('#4a4a72'), stars: 0.04 },
  { alt: 1.5, zenith: C('#3b68b0'), horizon: C('#c3aaa2'), glow: C('#ffa659'), sun: C('#ff9050'), sunI: 1.7, sky: C('#9aa7cf'), ground: C('#4a3f3c'), hemiI: 1.0, cloudLit: C('#ffc08f'), cloudShade: C('#5d5a80'), stars: 0 },
  { alt: 6, zenith: C('#3f78c6'), horizon: C('#d3c5b2'), glow: C('#ffcf8f'), sun: C('#ffbe82'), sunI: 2.7, sky: C('#a9bde0'), ground: C('#5a4e44'), hemiI: 1.05, cloudLit: C('#ffe2bf'), cloudShade: C('#7f86a6'), stars: 0 },
  { alt: 14, zenith: C('#3a7bd0'), horizon: C('#c7d6e2'), glow: C('#fff0d2'), sun: C('#ffe4c0'), sunI: 3.15, sky: C('#b4cbea'), ground: C('#5c554c'), hemiI: 1.1, cloudLit: C('#fff6ea'), cloudShade: C('#8f9cb5'), stars: 0 },
  { alt: 35, zenith: C('#2f72d1'), horizon: C('#bcd3ea'), glow: C('#f6f9ff'), sun: C('#fff4e2'), sunI: 3.45, sky: C('#b9d0f0'), ground: C('#615b52'), hemiI: 1.15, cloudLit: C('#ffffff'), cloudShade: C('#9aa8c0'), stars: 0 },
  { alt: 70, zenith: C('#2a69cf'), horizon: C('#b4d0ec'), glow: C('#f2f7ff'), sun: C('#fffaf0'), sunI: 3.6, sky: C('#bcd3f2'), ground: C('#665f55'), hemiI: 1.2, cloudLit: C('#ffffff'), cloudShade: C('#a0adc4'), stars: 0 },
];
// Belichtung des gerechneten Himmels (Fassung 10): Helligkeit des Horizonts quer zur Sonne, nach Sonnenhöhe. Die
// Wirklichkeit reicht über sechs Zehnerpotenzen – das Auge gleicht aus, die Kurve tut es hier.
const SKY_LEVEL = [[-12, 0.018], [-9, 0.04], [-6, 0.085], [-3, 0.17], [0, 0.29], [4, 0.36], [12, 0.40], [30, 0.43], [90, 0.45]];
function skyLevel(alt) {
  let i = 0;
  while (i < SKY_LEVEL.length - 2 && alt > SKY_LEVEL[i + 1][0]) i++;
  const [a, x] = SKY_LEVEL[i], [b, y] = SKY_LEVEL[i + 1];
  return lerp(x, y, clamp((alt - a) / (b - a), 0, 1));
}
const COLOR_FIELDS = ['zenith', 'horizon', 'glow', 'sun', 'sky', 'ground', 'cloudLit', 'cloudShade'];
const GREY = C('#aab2bb');

function samplePalette(altDeg, out) {
  let i = 0;
  while (i < KEYS.length - 2 && altDeg > KEYS[i + 1].alt) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const t = clamp((altDeg - a.alt) / (b.alt - a.alt), 0, 1);
  for (const f of COLOR_FIELDS) out[f].copy(a[f]).lerp(b[f], t);
  out.sunI = lerp(a.sunI, b.sunI, t);
  out.hemiI = lerp(a.hemiI, b.hemiI, t);
  out.stars = lerp(a.stars, b.stars, t);
  return out;
}

export class Environment {
  constructor({ sky, sunLight, hemiLight, engine = null }) {
    this.engine = engine;
    this.storm = engine ? new Storm(engine.scene) : null;
    this.staged = null;          // gewähltes Wetter zum Ausprobieren (Schlüssel aus STAGED) oder null = echtes Wetter
    this.groundAt = null;        // (x, z) → Geländehöhe; die Welt trägt das ein
    this.sky = sky;
    this.sunLight = sunLight;
    this.hemiLight = hemiLight;
    this.lat = 0; this.lon = 0;
    this.timeOffset = 0;        // ms – verschiebt "jetzt" (Zeitregler)
    this.liveWeather = true;
    this.weather = CALM;
    this.palette = { sunI: 0, hemiI: 1, stars: 0 };
    for (const f of COLOR_FIELDS) this.palette[f] = new THREE.Color();
    this.state = {
      sunAlt: 30, sunBearing: 180, moonAlt: -10, moonFraction: 0.5, night: 0,
      utcOffset: 0, exactZone: false, lightDir: new THREE.Vector3(0, 1, 0), shadowStrength: 1,
      sunDir: new THREE.Vector3(0, 1, 0), rays: 0, day: 1, wet: 0, snow: 0,
      // Bildlook für die Nachbearbeitung (siehe render/post.js)
      look: { exposure: 1, bloom: 0.1, threshold: 1, sat: 1.05, contrast: 1.04, vignette: 0.2, grain: 0.016, tint: new THREE.Color(1, 1, 1), shadowTint: new THREE.Color(0, 0, 0) },
    };
    this._envKey = { alt: 999, clouds: -1, moon: 0 };
    this._sky3 = [0, 0, 0];
    this._c2 = new THREE.Color();
    this._clock = 0;
    this._cloud = new THREE.Vector2(Math.random() * 50, Math.random() * 50);
    this._weatherToken = 0;
    this._smooth = { clouds: 0.22, fog: 0, rain: 0, snow: 0, wet: 0, cover: 0 };
    this._tmp = new THREE.Color();
    this._grey = new THREE.Color();
  }

  /** Echte Zeit plus Verschiebung durch den Zeitregler. */
  now() { return Date.now() + this.timeOffset; }

  /**
   * Eigener Himmel (features/genesis): Sonnenstand, Wolken und Lichtfarbe kommen vom Schöpfer der Welt statt von Ort und Uhr.
   * Der Zeitregler dreht den Tag weiter: +12 h ist Mitternacht. @param {object|null} o { sunAz, sunAlt (Grad), haze, tint, clouds }
   */
  setOwn(o) {
    const was = this.own; this.own = o; this._clock = 99;
    if (o) { this._weatherToken++; this.weather = { ...CALM, kind: 'partly', clouds: o.clouds * 0.62, wind: 2.5, own: true }; if (!was) this._cloudJump = true; }
  }

  setLocation(lat, lon) {
    this.lat = lat; this.lon = lon;
    this.weather = CALM;
    this.state.utcOffset = solarOffsetSeconds(lon);
    this.state.exactZone = false;
    this._clock = 99;
    this._cloudJump = true;     // Wolken gleich passend zum Ort, nicht vom vorigen herüberziehen
    this.refreshWeather();
  }

  async refreshWeather() {
    const token = ++this._weatherToken;
    if (this.staged) return;
    if (!this.liveWeather) { this.weather = CALM; bus.emit('weather', this.weather); return; }
    const w = await fetchWeather(this.lat, this.lon);
    if (token !== this._weatherToken) return;
    this.weather = w;
    if (w.utcOffset !== null) { this.state.utcOffset = w.utcOffset; this.state.exactZone = true; }
    bus.emit('weather', w);
  }

  /** Wetter zum Ausprobieren wählen (Schlüssel aus STAGED) oder mit null zum echten Wetter zurückkehren. */
  setStagedWeather(kind) {
    this.staged = STAGED[kind] ? kind : null;
    this._weatherToken++;
    if (!this.staged) { this.refreshWeather(); return; }
    const w = this.weather;
    this.weather = { ...CALM, temperature: w.temperature, utcOffset: w.utcOffset, timezone: w.timezone, windDir: w.windDir, ...STAGED[kind], kind, known: false, staged: true };
    bus.emit('weather', this.weather);
  }

  /** Ortszeit als { h, m, text } – echte Zeitzone, wenn bekannt, sonst Sonnenzeit. */
  localTime() {
    const d = new Date(this.now() + this.state.utcOffset * 1000);
    const h = d.getUTCHours(), m = d.getUTCMinutes();
    return { h, m, text: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`, exact: this.state.exactZone };
  }

  /**
   * Himmel aus der Streurechnung (Fassung 10): stellt Tafel, Maßstab und Farbabgleich und trägt die Farben von Zenit,
   * Horizont und Sonnenseite in die Palette ein – sie speisen Umgebungslicht, Wasser und Wolken. In tiefer Nacht
   * (Sonne unter −10°) gibt es nichts mehr zu streuen; dort bleibt die gemalte Palette.
   */
  _physicalSky(p, st, focus, air) {
    const M = atmosphereModel(), sd = this._sunDir, alt = st.sunAlt, camY = this.engine.camera.position.y;
    atmo.uNightH.value.copy(p.horizon).multiplyScalar(0.55); atmo.uNightZ.value.copy(p.zenith).multiplyScalar(0.6); atmo.uNightG.value.copy(p.glow).multiplyScalar(0.6);
    // Lichtglocke: Über einer hellen Stadt ist der Nachthimmel am Horizont nicht schwarz
    const bell = (this.cityGlow ?? 0) * Math.exp(-Math.max(0, camY - 400) / 2500);
    for (const [c, k] of [[atmo.uNightH.value, 1], [atmo.uNightG.value, 1], [atmo.uNightZ.value, 0.12]]) { c.r += 0.017 * bell * k; c.g += 0.0125 * bell * k; c.b += 0.0085 * bell * k; }
    this.engine.skyLut.update(camY, sd[1]);
    const w = smoothstep(-10.5, -6.0, alt), P = atmo.uSkyP.value;
    P.x = RG + Math.max(0.002, camY / 1000); P.z = w; P.w = air;
    const hl = Math.hypot(sd[0], sd[2]) || 1, sx = sd[0] / hl, sz = sd[2] / hl;
    atmo.uSunAz.value.set(sx, sz);
    if (w <= 0.001) return;
    const K = this._phys || (this._phys = { alt: 99, side: [0, 0, 0], back: [0, 0, 0], glow: [0, 0, 0], up: [0, 0, 0], sun: [0, 0, 0] });
    const h = Math.max(0.01, (focus?.ground ?? 0) / 1000 + 0.02);
    if (Math.abs(K.alt - alt) > 0.02) {
      K.alt = alt;
      M.radiance(h, -sz, 0.035, sx, sd, K.side); M.radiance(h, -sx, 0.035, -sz, sd, K.back);
      M.radiance(h, sx * 0.98, 0.06, sz * 0.98, sd, K.glow); M.radiance(h, 0, 1, 0, sd, K.up);
      M.sunAt(RG + h, sd[1], K.sun);
    }
    const lum = (a) => 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
    // In der Dämmerung sieht das Auge blauer (Purkinje): ein leichter Farbabgleich, der mit der Sonne versinkt
    const blue = smoothstep(-0.5, -6, alt), g = skyLevel(alt) / Math.max(lum(K.side), 1e-9), G = atmo.uSkyGain.value;
    G.set(g * lerp(1, 0.74, blue), g * lerp(1, 0.93, blue), g * lerp(1, 1.12, blue));
    const c = this._c2, put = (target, a, max = 9) => { const m = Math.max(a[0] * G.x, a[1] * G.y, a[2] * G.z, 1e-6), k = Math.min(1, max / m); target.lerp(c.setRGB(a[0] * G.x * k, a[1] * G.y * k, a[2] * G.z * k), w); };
    put(p.zenith, K.up);
    put(p.horizon, [(K.side[0] + K.back[0]) / 2, (K.side[1] + K.back[1]) / 2, (K.side[2] + K.back[2]) / 2]);
    put(p.glow, K.glow, 1.4);
    // Sonnenlicht: Farbe aus der Durchlässigkeit der Luft, gemischt mit der gewohnten Palette (die reine Rechnung wird
    // am Horizont dunkelrot – richtig, aber ohne das Nachregeln des Auges zu düster)
    const m = Math.max(K.sun[0], 1e-6);
    p.sun.lerp(c.setRGB(1, Math.max(0.16, K.sun[1] / m), Math.max(0.03, K.sun[2] / m)), 0.55 * smoothstep(-1, 0.5, alt));
  }

  /**
   * Schicht und Licht der Wolken mit Volumen (render/clouds). Das Wetter gibt vor: aufgelockert → Quellwolken über dem
   * Kondensationsniveau, bedeckt → geschlossene Decke, Gewitter → Türme bis sieben Kilometer, Nebel → eine flache
   * Schicht am Boden, aus der Hügel und Türme ragen.
   */
  _cloudState(dt, p, st, w, sm, o) {
    const C = this.engine.clouds, L = C.layer;
    const ground = o.focus?.ground ?? 0;
    this._cg = this._cg === undefined || this._cloudJump ? ground : damp(this._cg, ground, 0.05, dt);
    const G = this._cg, c = sm.clouds, deck = smoothstep(0.7, 0.93, c), storm = sm.storm || 0, sea = w.sea || (sm.fog > 0.5 ? 1 : 0);
    const goal = this._cgoal || (this._cgoal = {});
    if (sea > 0.5) {
      const top = w.seaTop ?? 210;                                 // Obergrenze des Nebels über dem Tal [m]
      goal.base = G - 260; goal.top = G + top; goal.cover = 1; goal.dens = 0.022; goal.deck = 0; goal.sea = 1; goal.storm = 0; goal.cirrus = 0.35;
    } else {
      goal.base = G + lerp(1150, 720, deck) - storm * 120;
      goal.top = goal.base + lerp(lerp(620, 1750, smoothstep(0.12, 0.6, c)), 820, deck) + storm * 5200;
      goal.cover = clamp(c < 0.03 ? 0 : 0.10 + c * 1.02, 0, 1); goal.dens = c < 0.03 ? 0 : lerp(0.060, 0.030, deck);
      goal.deck = deck; goal.sea = 0; goal.storm = storm; goal.cirrus = clamp(0.22 + 0.5 * Math.sin(clamp(c, 0, 1) * Math.PI), 0, 0.7) * (1 - deck);
    }
    if (this._cloudJump) { C.snap(); this._cloudJump = false; }
    const wd = (w.windDir + 180) * RAD, ws = 1.5 + (w.wind || 0) * 1.6;
    C.steer(dt, goal, this._cw || (this._cw = { x: 0, z: 0 }));
    this._cw.x = Math.sin(wd) * ws; this._cw.z = -Math.cos(wd) * ws;

    const S = this.engine.cloudState || (this.engine.cloudState = { lightDir: new THREE.Vector3(0, 1, 0), lightCol: new THREE.Vector3(), ambTop: new THREE.Vector3(), ambBase: new THREE.Vector3(), glow: new THREE.Vector3(), flash: new THREE.Vector4(0, 1, 0, 0), ground: 0, fade: 1, shadow: 0 });
    // Sonne auf Wolkenhöhe: Sie geht dort später unter als am Boden – darum glühen Wolken nach Sonnenuntergang von unten
    const M = atmosphereModel(), T = this._ct || (this._ct = [0, 0, 0]), G3 = atmo.uSkyGain.value, sd = this._sunDir;
    if (o.useMoon) {
      const md = this._moonDir; S.lightDir.set(md[0], Math.max(md[1], 0.05), md[2]).normalize();
      S.lightCol.set(0.50, 0.62, 0.92).multiplyScalar((this.own && !this.own.tief ? 0.085 : 0.030) * st.moonFraction * o.moonUp);
    } else {
      M.sunAt(RG + Math.max(0.3, (L.base + (L.top - L.base) * 0.6) / 1000), sd[1], T);
      S.lightDir.set(sd[0], sd[1], sd[2]);
      const k = 0.0796 * 1.85 * smoothstep(-10, -5, st.sunAlt);
      S.lightCol.set(T[0] * G3.x * k, T[1] * G3.y * k, T[2] * G3.z * k);
    }
    const z = p.zenith, h = p.horizon, b = atmo.uBounce.value;
    S.ambTop.set(z.r * 0.60 + h.r * 0.30, z.g * 0.60 + h.g * 0.30, z.b * 0.60 + h.b * 0.30);
    S.ambBase.set(h.r * 0.27 + z.r * 0.15 + b.r * 0.25, h.g * 0.27 + z.g * 0.15 + b.g * 0.25, h.b * 0.27 + z.b * 0.15 + b.b * 0.25);
    // Städte leuchten Wolken nachts von unten an
    const town = this.cityGlow ?? 0.35;
    S.glow.set(0.026, 0.0185, 0.0115).multiplyScalar(st.night * town);
    S.flash.set(this.storm?.dir.x ?? 0, this.storm?.dir.y ?? 1, this.storm?.dir.z ?? 0, o.flash);
    S.ground = Math.max(-430, G - 400);
    S.fade = 1 - smoothstep(15000, 30000, o.alt);
    S.shadow = 0.62 * smoothstep(-0.5, 5, st.sunAlt) * (1 - L.deck * 0.85);
  }

  update(dt, focus) {
    this._clock += dt;
    atmo.uTime.value += dt;
    const st = this.state, w = this.weather, sm = this._smooth;

    if (this._clock > 0.5) {
      this._clock = 0;
      const ms = this.now();
      const O = this.own, turn = (this.timeOffset / 3600000) * 15 * RAD, w0 = O?.uhr !== undefined ? ((O.uhr - 12.5) / 24) * Math.PI * 2 : 0;      // die Uhr der eigenen Welt: Ist es dort Nacht, steht der Mond oben
      const at = (alt, az) => ({ altitude: alt, bearing: ((az / RAD) % 360 + 360) % 360, dir: [Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt)] });
      const sun = O ? at(Math.asin(Math.sin(O.sunAlt * RAD) * Math.cos(turn)), O.sunAz * RAD + turn) : sunPosition(ms, this.lat, this.lon);
      const moon = O ? at(Math.asin(-0.62 * Math.cos(turn + w0)), O.sunAz * RAD + turn + 2.6) : moonPosition(ms, this.lat, this.lon);
      st.sunAlt = sun.altitude / RAD;
      st.sunBearing = sun.bearing;
      st.moonAlt = moon.altitude / RAD;
      st.moonFraction = O ? 0.85 : moonIllumination(ms).fraction;
      this._sunDir = sun.dir; this._moonDir = moon.dir;
      this.sky.setSun(sun.dir);
      st.sunDir.fromArray(sun.dir);
      this.sky.uniforms.uMoonDir.value.fromArray(moon.dir);
      this.sky.setStarRotation(this.lat, localSiderealAngle(ms, this.lon));
    }
    if (!this._sunDir) return;

    // Wetter weich einblenden. In der Welt von GENESIS bringt jede Gegend ihre Stimmung mit: Decke und Nebel (features/genesis/place.js)
    if (w.own && this.own?.decke !== undefined) { w.clouds = this.own.decke; w.fog = this.own.nebel; }
    sm.clouds = damp(sm.clouds, w.kind === 'storm' ? Math.max(w.clouds, 0.97) : w.clouds, 0.6, dt);
    sm.fog = damp(sm.fog, w.fog, 0.6, dt);
    sm.rain = damp(sm.rain, w.rain, 0.6, dt);
    sm.snow = damp(sm.snow, w.snow, 0.6, dt);
    // Höhe: Über den Wolken scheint die Sonne, was immer darunter los ist; weiter oben bleibt die Luft zurück.
    const alt = this.altitude || 0;
    const vol = this.engine?.volumeClouds ? this.engine.clouds.layer : null;
    const under = vol ? 1 - smoothstep(lerp(vol.base, vol.top, 0.35), vol.top, alt) : 1 - smoothstep(1800, 4500, alt);
    const air = Math.exp(-Math.max(0, alt - 3000) / 8000);
    st.air = air;
    // Durch die Wolkendecke: für einen Moment nur Weiß
    st.cloudPass = vol ? 0 : smoothstep(0.3, 0.9, sm.clouds) * Math.exp(-(((alt - 3000) / 750) ** 2));
    const overcast = smoothstep(0.55, 1.0, sm.clouds) * under;
    // Gewitter: zieht langsam auf und ab. gloom verdunkelt, flash ist der Blitz dieses Augenblicks.
    sm.storm = damp(sm.storm || 0, w.kind === 'storm' ? 1 : 0, 0.3, dt);
    const gloom = sm.storm * overcast;
    let flash = 0;
    if (this.storm) {
      this.storm.update(dt, gloom, this.engine.camera.position, this.groundAt || (() => focus.y));
      flash = this.storm.flash;
    }
    st.storm = gloom; st.flash = flash;

    // Nässe kommt schnell und trocknet langsam; Schnee bleibt liegen, solange er gemeldet wird
    sm.wet = sm.rain > sm.wet ? damp(sm.wet, sm.rain, 0.25, dt) : damp(sm.wet, sm.rain, 0.03, dt);
    const snowTarget = clamp((w.snowDepth || 0) / 0.06, 0, 1);
    sm.cover = damp(sm.cover, Math.max(snowTarget, sm.snow * 0.5), 0.4, dt);
    st.wet = sm.wet; st.snow = sm.cover;
    atmo.uWet.value = clamp(sm.wet * 1.6, 0, 1) * (1 - sm.cover);
    atmo.uSnow.value = sm.cover;
    atmo.uRain.value = clamp(sm.rain * 1.4, 0, 1) * under;

    const p = samplePalette(st.sunAlt, this.palette);
    // Am Tag kommt die Farbe aus der Streurechnung des Himmels, in Dämmerung und Nacht aus der Palette.
    const day = smoothstep(-1.0, 7.0, st.sunAlt);
    st.day = day;
    const phys = !!this.engine?.phys;
    if (phys) this._physicalSky(p, st, focus, air);
    else if (day > 0.001) {
      this.sky.calibrate(0.2126 * p.horizon.r + 0.7152 * p.horizon.g + 0.0722 * p.horizon.b);
      const sd = this._sunDir, hl = Math.hypot(sd[0], sd[2]) || 1, sx = sd[0] / hl, sz = sd[2] / hl, c2 = this._c2, s3 = this._sky3;
      this.sky.daySkyAt(0, 1, 0, s3); p.zenith.lerp(c2.setRGB(s3[0], s3[1], s3[2]), day);
      this.sky.daySkyAt(-sz, 0.035, sx, s3); const a0 = s3[0], a1 = s3[1], a2 = s3[2];
      this.sky.daySkyAt(-sx, 0.035, -sz, s3);
      p.horizon.lerp(c2.setRGB((a0 + s3[0]) * 0.5, (a1 + s3[1]) * 0.5, (a2 + s3[2]) * 0.5), day);
      this.sky.daySkyAt(sx * 0.96, 0.035, sz * 0.96, s3);
      const m = Math.max(s3[0], s3[1], s3[2], 1e-3), k = Math.min(1, 1.5 / m);
      p.glow.lerp(c2.setRGB(s3[0] * k, s3[1] * k, s3[2] * k), day);
    }
    // Bedeckter Himmel: Farben Richtung Grau, weniger direkte Sonne
    const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    // Bedeckung streut das Licht: der ganze Himmel nähert sich einem hellen Grau,
    // dessen Helligkeit sich am (noch unverfälschten) Horizont orientiert.
    const overcastLum = lum(p.horizon) * 0.82;
    const greyTo = (c, amount) => { this._tmp.copy(GREY).multiplyScalar(overcastLum / 0.42); c.lerp(this._tmp, amount); };
    this.sky.uniforms.uGrey.value.copy(GREY).multiplyScalar((overcastLum / 0.42) * (1 - gloom * 0.55) + flash * 0.05);
    this.sky.uniforms.uOvercast.value = overcast * 0.85;
    { const g = this.sky.uniforms.uGrey.value; atmo.uSkyGrey.value.set(g.r, g.g, g.b, overcast * 0.85); }
    // Besondere Orte bei GENESIS haben Luft in eigener Farbe (features/genesis/luft.js): Horizont, Himmel und Dunst nehmen sie an
    const mi = Math.min(0.96, this.own?.misch || 0);
    if (mi > 0.002) { const D = this.own.dunst, f = 0.13 + 0.72 * day, a = overcast * 0.85, m = 1 - (1 - a) * (1 - mi * 0.86), T = this._tmp.setRGB(D[0] * f, D[1] * f, D[2] * f), g = this.sky.uniforms.uGrey.value; g.lerp(T, mi / (mi + a * 0.6 + 1e-3)); this.sky.uniforms.uOvercast.value = m; atmo.uSkyGrey.value.set(g.r, g.g, g.b, m); p.horizon.lerp(T, mi); p.glow.lerp(T, mi * 0.7); p.zenith.lerp(T, mi * 0.6); }
    // Die Nacht bei GENESIS ist tiefblau und nie schwarz: Man soll sehen, wohin man geht, und das Leuchten der Pflanzen soll einen Hintergrund haben
    const nacht = this.own && !this.own.tief ? 1 - smoothstep(-9, 1, st.sunAlt) : 0;
    if (nacht > 0) { const v = nacht * (1 - 0.45 * overcast) * (1 - 0.35 * mi); p.zenith.r += 0.006 * v; p.zenith.g += 0.017 * v; p.zenith.b += 0.052 * v; p.horizon.r += 0.022 * v; p.horizon.g += 0.05 * v; p.horizon.b += 0.088 * v; p.glow.r += 0.03 * v; p.glow.g += 0.056 * v; p.glow.b += 0.085 * v; p.sky.lerp(this._tmp.setRGB(0.42, 0.6, 1), 0.7 * v); p.hemiI += 0.34 * v; for (const [c, q] of [[p.cloudLit, 1], [p.cloudShade, 0.35]]) { c.r += 0.05 * q * v; c.g += 0.075 * q * v; c.b += 0.13 * q * v; } }
    this.sky.uniforms.uDay.value = day;
    greyTo(p.zenith, overcast * 0.85);
    greyTo(p.horizon, overcast * 0.7);
    greyTo(p.glow, overcast * 0.9);
    p.cloudLit.lerp(p.cloudShade, overcast * 0.55);

    st.night = 1 - smoothstep(-6, 3, st.sunAlt);
    const sunUp = smoothstep(-1.2, 1.5, st.sunAlt);
    const moonUp = smoothstep(0, 6, st.moonAlt) * (1 - smoothstep(-8, -3, st.sunAlt));

    // Hauptlicht: Sonne, in tiefer Nacht der Mond
    const useMoon = st.sunAlt < -4 && moonUp > 0.01;
    const dir = useMoon ? this._moonDir : this._sunDir;
    st.lightDir.set(dir[0], Math.max(dir[1], 0.03), dir[2]).normalize();
    let intensity, color;
    if (useMoon) {
      intensity = (0.5 + 0.75 * nacht) * st.moonFraction * moonUp * (1 - overcast * 0.8) * (1 - gloom * 0.6);
      color = this._tmp.set('#9fb6e6');
    } else {
      intensity = p.sunI * sunUp * (1 - overcast * 0.78) * (1 - sm.fog * 0.6) * (1 - gloom * 0.6);
      color = p.sun;
    }
    // Eine eigene Welt bestimmt, wie Sonne und Himmel zueinander stehen (features/genesis/luft.js): kraft vervielfacht die Sonne, fuell das Licht des Himmels
    if (!useMoon) intensity *= this.own?.kraft ?? 1;
    if (this.own && !useMoon) color.setRGB(color.r * this.own.tint[0], color.g * this.own.tint[1], color.b * this.own.tint[2]);
    this.sunLight.color.copy(color);
    this.sunLight.intensity = intensity;
    st.shadowStrength = intensity;

    // Rückstrahllicht: Der Boden wirft einen Teil von Sonne und Himmel zurück (warm, weil Stein, Erde und Putz
    // warm sind). Steht im Umgebungsbild unter dem Horizont (render/sky.js) und im Bodenanteil des Himmelslichts.
    {
      const b = atmo.uBounce.value, sinAlt = Math.max(0, st.lightDir.y), sunShare = intensity * sinAlt * 0.19;
      b.setRGB(0.30, 0.27, 0.23).multiplyScalar(sunShare);
      b.r *= color.r; b.g *= color.g; b.b *= color.b;
      const skyLum = lum(p.horizon) * 0.5 + lum(p.zenith) * 0.5;
      b.r += 0.27 * skyLum * 0.55; b.g += 0.26 * skyLum * 0.55; b.b += 0.25 * skyLum * 0.55;
      // In der Gasse kommt das meiste Licht nicht vom Himmel, sondern von den besonnten Wänden gegenüber: gut ein Viertel
      // der Flächen ringsum liegt in der Sonne, Putz und Stein werfen knapp die Hälfte zurück.
      const wall = intensity * 0.10 * smoothstep(-1, 16, st.lightDir.y * 57.3) * (1 - 0.6 * overcast);
      atmo.uCanyon.value.setRGB(1.0 * color.r, 0.92 * color.g, 0.80 * color.b).multiplyScalar(wall);
    }
    // Himmelslicht von oben (im Shader entsättigt, siehe render/atmosphere.js), von unten das Rückstrahllicht
    this.hemiLight.color.copy(p.sky);
    this.hemiLight.groundColor.copy(p.ground).lerp(atmo.uBounce.value, 0.6 * day);
    // Mit Himmelsspiegelung liefert das Rundumbild des Himmels den Großteil des Streulichts.
    const ibl = !!this.engine?.tier.ibl;
    // Der Blitz erhellt die Welt von oben, als fiele kurz Tageslicht durch die Wolken.
    const stormLight = (1 - gloom * 0.42) * (1 + flash * (0.5 + st.night * 2.4));
    this.hemiLight.intensity = p.hemiI * (1 + overcast * 0.12) * (ibl ? lerp(phys ? 0.42 : 1.0, 0.34, day) : 1) * stormLight * (this.own?.fuell ?? 1);
    if (ibl) this.engine.scene.environmentIntensity = lerp(phys ? 0.6 : 1.0, phys ? 0.9 : 0.62, day) * (1 + overcast * 0.25) * stormLight * (this.own?.fuell ?? 1);

    // Dunst
    atmo.uZenithColor.value.copy(p.zenith);
    atmo.uFogColor.value.copy(p.horizon);
    atmo.uFogSunColor.value.copy(p.glow);
    atmo.uSunColor.value.copy(color).multiplyScalar(Math.min(intensity, 3) / 3);
    const glowDir = st.sunAlt > -12 ? this._sunDir : this._moonDir;
    atmo.uSunDir.value.set(glowDir[0], glowDir[1], glowDir[2]);
    // Mit gerechneter Lufthülle steckt der Dunst des klaren Tages schon in ihr; hier bleibt, was das Wetter dazugibt.
    atmo.uFogDensity.value = 0.000045 * ((phys ? 0.12 : 1) + overcast * 1.2 + sm.rain * 2.2 + sm.snow * 3.5 + sm.fog * 22 + (this.own ? this.own.haze * 1.6 : 0)) + (this.own?.dichte || 0);
    atmo.uFogFalloff.value = lerp(0.00075, 0.0022, sm.fog);
    if (focus) atmo.uFogBase.value = damp(atmo.uFogBase.value, focus.ground ?? 0, 0.5, dt);
    atmo.uNight.value = st.night;
    atmo.uAmbSat.value = lerp(0.26, 0.72, st.night);   // Mondnacht darf blau bleiben
    // Im Gewitter kommt der Wind in Böen
    atmo.uWind.value = clamp((w.wind ?? 2) / 4, 0.35, 2.6) * (1 + gloom * 0.3 * Math.sin(atmo.uTime.value * 0.9) * Math.sin(atmo.uTime.value * 0.23));
    atmo.uSunGlint.value = useMoon ? 0.25 * moonUp : sunUp * (1 - overcast);

    // Fensterlicht nach Ortszeit: abends viele, tief in der Nacht wenige
    const hour = this.localTime().h + this.localTime().m / 60;
    const evening = smoothstep(16, 19, hour) * (1 - smoothstep(22, 24.5, hour));
    const lateNight = hour < 5 ? 1 : 0;
    const morning = smoothstep(5, 6.5, hour) * (1 - smoothstep(7.5, 9.5, hour));
    atmo.uLit.value = clamp(0.16 + evening * 0.42 + morning * 0.2 - lateNight * 0.04 + (hour >= 22 ? 0.14 : 0), 0.08, 0.62);

    // Himmel
    const su = this.sky.uniforms;
    su.uSunVis.value = (1 - overcast * 0.9) * smoothstep(-2.5, 0.5, st.sunAlt);
    su.uSunDiscColor.value.copy(p.sun).lerp(this._tmp.set('#ffffff'), smoothstep(8, 40, st.sunAlt) * 0.6);
    su.uMoonVis.value = smoothstep(-1, 2, st.moonAlt) * (0.35 + 0.65 * st.night);
    su.uStars.value = Math.max(p.stars * (1 - overcast), smoothstep(12000, 45000, alt));
    su.uAir.value = air;
    su.uDip.value = Math.sqrt(1 - (6371000 / (6371000 + Math.max(0, alt))) ** 2);
    su.uCloudCover.value = sm.clouds * under;
    su.uStorm.value = gloom;
    su.uFlash.value.set(this.storm?.dir.x ?? 0, this.storm?.dir.y ?? 1, this.storm?.dir.z ?? 0, flash);
    su.uCloudLit.value.copy(p.cloudLit).multiplyScalar(lerp(1.0, 1.25, sunUp));
    su.uCloudShade.value.copy(p.cloudShade);
    if (this.engine?.clouds) this._cloudState(dt, p, st, w, sm, { overcast, gloom, flash, useMoon, moonUp, alt, focus });
    // Wolken ziehen mit dem echten Wind
    const wd = (w.windDir + 180) * RAD, speed = 0.0016 + w.wind * 0.0009;
    this._cloud.x -= Math.sin(wd) * speed * dt;
    this._cloud.y += Math.cos(wd) * speed * dt;
    su.uCloudOffset.value.copy(this._cloud);
    // Wolkenschatten wandern mit denselben Wolken über das Land (nur bei Sonne und aufgelockerter Bewölkung)
    atmo.uCloudField.value.set(this._cloud.x, this._cloud.y, sm.clouds, !this.engine?.tier?.post || vol ? 0 : 0.36 * sunUp * (1 - overcast) * smoothstep(0.1, 0.4, sm.clouds));
    if (focus) { su.uCloudOffset.value.x += focus.x / 5200; su.uCloudOffset.value.y += focus.z / 5200; }

    // Bildlook: goldene Stunde wärmer, Nacht kühler mit stärkerem Überstrahlen der Lichter
    const golden = smoothstep(14, 3, st.sunAlt) * smoothstep(-5, 0.5, st.sunAlt);
    const look = st.look;
    look.exposure = lerp(1.0, 1.1, st.night) * (1 - overcast * 0.06) * (1 - gloom * 0.12) * (1 + flash * 0.07);
    look.bloom = lerp(0.045, 0.13, st.night) + golden * 0.035 + sm.fog * 0.05;
    look.threshold = lerp(1.15, 0.55, st.night);
    look.sat = (1.07 - overcast * 0.13 + golden * 0.04) * (1 - 0.34 * (this.own?.fahl || 0));
    look.contrast = this.own?.kontrast ?? 1.05;
    // Das Auge (render/post.js): bei Tag gleicht es kräftig aus, nachts kaum – die Nacht soll Nacht bleiben
    look.eyeMax = lerp(2.7, 1.75, st.night); look.local = lerp(0.46, 0.12, st.night);
    // Unheimliche Gegenden bei GENESIS: Es bleibt düster, das Auge gleicht es nicht aus
    const dunkel = Math.max(0, this.own?.fahl || 0); look.vignette = 0.2 + 0.28 * dunkel; { const q = dunkel * (this.own?.tief ? 1 : 1 - 0.75 * st.night); look.exposure *= 1 - 0.42 * q; look.eyeMax *= 1 - 0.4 * q; } look.local *= (1 - 0.5 * dunkel) * (this.own?.lokal ?? 1);
    if (this.own?.sat !== undefined) { const O = this.own; look.sat *= O.sat; look.exposure *= O.hell; look.bloom += O.bluete; look.vignette += O.rand; look.drall = O.drall; look.welle = O.welle; } else look.drall = look.welle = 0;
    look.tint.setRGB(1 + golden * 0.05 - st.night * 0.05, 1 - st.night * 0.015, 1 - golden * 0.07 + st.night * 0.07);
    look.shadowTint.setRGB(golden * 0.008, 0.003 + st.night * 0.002, 0.008 + golden * 0.006 + st.night * 0.008);
    st.rays = su.uSunVis.value * (0.1 + 0.35 * golden) * (1 - sm.fog * 0.5);

    // Unter der Erde (features/genesis/unten): kein Himmel, kein Mond, kein Streulicht. Es bleibt, was man selbst mitbringt
    if (this.own?.tief) {
      const D = this.own.dunkel; this.sunLight.intensity = 0; st.shadowStrength = 0; this.hemiLight.intensity = 0.012; if (this.engine) this.engine.scene.environmentIntensity = 0.01; for (const u of [atmo.uFogColor, atmo.uZenithColor, atmo.uFogSunColor, atmo.uSunColor]) u.value.setRGB(D[0], D[1], D[2]); atmo.uFogDensity.value = this.own.dichte; atmo.uFogFalloff.value = 0; atmo.uNight.value = 1; atmo.uSunGlint.value = 0; atmo.uBounce.value.setRGB(0, 0, 0); atmo.uCanyon.value.setRGB(0, 0, 0); su.uStars.value = 0; su.uSunVis.value = 0; su.uMoonVis.value = 0; su.uOvercast.value = 1; su.uGrey.value.setRGB(D[0], D[1], D[2]); atmo.uSkyGrey?.value.set(D[0], D[1], D[2], 1);
      st.rays = 0; look.exposure = 1.12 * (this.own.auge ?? 1); look.eyeMax = 1.12; look.local = 0.05; look.bloom = 0.13; look.threshold = 0.55; look.sat = 0.86; look.vignette = this.own.rand; look.contrast = 1.13; look.grain = 0.034; look.tint.setRGB(1.02, 1, 0.95); look.shadowTint.setRGB(-0.002, 0.0015, 0.003); return;
    }
    // Umgebungslicht neu aufnehmen, wenn sich der Himmel sichtbar verändert hat
    const k = this._envKey, moonKey = st.night > 0.5 ? st.moonAlt : 0;
    if (Math.abs(k.alt - st.sunAlt) > (st.sunAlt < 12 ? 0.35 : 1.5) * (this.own ? 3 : 1) || Math.abs(k.clouds - sm.clouds) > 0.05 || Math.abs(k.moon - moonKey) > 2) {
      k.alt = st.sunAlt; k.clouds = sm.clouds; k.moon = moonKey;
      this.engine?.invalidateEnvironment();
    }
  }
}
