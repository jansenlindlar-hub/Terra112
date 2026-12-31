// Ein Wesen aus einem Bauplan (bauplan.js) als Figur in der Welt – dieselbe Schnittstelle wie der Mensch mit Jetpack
// (index.js): root, update(dt, state), setLook, start, dispose, height, thrust, ready.
//
// Gezeichnet wird mit höchstens drei Befehlen: Körper samt Kleidern, sein Schatten, und ein Netz für das Drumherum (Schein am
// Boden, Lichtringe der Schwimmstöße, Blasen). Keine Bilder, keine Dateien; je Bild wandert nur die kleine Tafel der Knoten zur
// Grafikkarte. Aus der Ferne und für den Schatten gilt eine gröbere Fassung, die im selben Netz liegt.
//
// update(dt, state) braucht: mode 'idle' | 'walk' | 'run' | 'air' | 'jet' | 'glide' | 'swim', speed, vertical (m/s), turn (rad/s), night 0…1,
//   agl (Höhe über dem Boden), thrust 0…1; dazu boden(x, z) → Höhe, damit jeder Fuß seinen Platz findet; wasser: so viele Meter
//   liegt die Oberfläche über den Füßen (0 trocken); oben: [x, y, z] Normale der Fläche, auf der es klettert (Wand, Decke), sonst weg;
//   raum 0…1: steht in Räumen, stellt die Arme also enger (fehlt der Wert, tun das Wesen unter gut halber Größe von selbst);
//   nah 0…1: so sichtbar ist es noch, wenn ihm die Kamera zu nahe kommt; sitz: es sitzt in einem Gefährt (siehe sitzt).
//   umschau: kennt den Boden unter dem Wesen (umschau.js); nur mit ihr und mit tarnbar = true gleicht es sich im Stillstand seiner Umgebung an.
//   Ort und Drehung stehen in root. Alles darf fehlen; dt = 0 und lange Bilder (0,1 s) sind erlaubt.

import * as THREE from '../../vendor/three.min.js';
import { patchMaterial } from '../render/atmosphere.js';
import { isPBR } from '../render/materials/common.js';
import { KRAKE, pruefe, pruefeKleid, HOECHSTENS_KLEIDER } from './bauplan.js';
import { KNOTEN_MAX, geruest, glatt, klemm, rahmen } from './wesen_geruest.js';
import { bau } from './wesen_netz.js';
import { Bewegung } from './wesen_bewegung.js';
import { BLASEN, DRUM_ECKE, DRUM_FARBE, ECKE_PARS, FARBE, FARB_PARS, GLUT, GRUND, mitSonne, mitUnten, RINGE, SCHATTEN_ECKE, UNTEN_PARS } from './wesen_haut.js';
import { schneidere } from './wesen_kleid.js';

/** Dreiecke je Stufe: nah, fern und Schatten */
const FEIN = { low: [6500, 2600], medium: [20000, 5200], high: [30000, 7000] }, GAST = { low: [4200, 1500], medium: [6700, 2000], high: [6700, 2000] }, MUSTER = ['keines', 'streifen', 'punkte', 'ranken', 'sterne', 'schuppen', 'verlauf'];
const netze = new Map();       // gleiche Pläne teilen sich das Netz
let drumNetz = null;

/** Netz für die Grafikkarte: vorn die feine, dahinter die grobe Fassung */
function holNetz(schluessel, G, kleider, [fein, grob]) {
  let N = netze.get(schluessel); if (N) { N.n++; return N; } const a = bau(G, fein, kleider), b = bau(G, grob, kleider), E = new Float32Array(a.ecken.length + b.ecken.length); E.set(a.ecken); E.set(b.ecken, a.ecken.length); const n = a.n + b.n, I = n < 65536 ? new Uint16Array(a.index.length + b.index.length) : new Uint32Array(a.index.length + b.index.length); I.set(a.index); for (let i = 0; i < b.index.length; i++) I[a.index.length + i] = b.index[i] + a.n;
  const g = new THREE.BufferGeometry(), B = new THREE.InterleavedBuffer(E, a.feld); g.setAttribute('position', new THREE.InterleavedBufferAttribute(B, 3, 0)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(B, 3, 3)); g.setAttribute('aK', new THREE.InterleavedBufferAttribute(B, 4, 6)); g.setAttribute('aM', new THREE.InterleavedBufferAttribute(B, 4, 10)); g.setAttribute('aF', new THREE.InterleavedBufferAttribute(B, 4, 14)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, G.hoehe * 0.5, 0), Math.max(G.hoehe, G.spannweite * 0.62)); N = { g, n: 1, nah: [0, a.index.length], fern: [a.index.length, b.index.length], schluessel }; netze.set(schluessel, N); return N;
}
function gibNetz(N) { if (!N || --N.n > 0) return; N.g.dispose(); netze.delete(N.schluessel); }

/** Boden, Ringe und Blasen: einmal gebaut, von allen geteilt */
function drumGeo() {
  if (drumNetz) { drumNetz.n++; return drumNetz.g; } const P = [], I = []; const gitter = (a, nr, nc) => { for (let r = 0; r < nr - 1; r++) for (let c = 0; c < nc - 1; c++) { const p = a + r * nc + c; I.push(p, p + nc, p + 1, p + 1, p + nc, p + nc + 1); } };
  for (let r = 0; r <= 5; r++) for (let c = 0; c <= 28; c++) P.push(0, 0, r / 5, (c / 28) * Math.PI * 2); gitter(0, 6, 29); for (let k = 0; k < RINGE; k++) { const a = P.length / 4; for (let r = 0; r < 2; r++) for (let c = 0; c <= 56; c++) P.push(1, k, r, (c / 56) * Math.PI * 2); gitter(a, 2, 57); } for (let k = 0; k < BLASEN * 16; k++) { const a = P.length / 4; P.push(2, k, -1, -1, 2, k, 1, -1, 2, k, 1, 1, 2, k, -1, 1); I.push(a, a + 1, a + 2, a, a + 2, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('aE', new THREE.Float32BufferAttribute(P, 4)); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((P.length / 4) * 3), 3)); g.setIndex(I); drumNetz = { g, n: 1 }; return g;
}
function gibDrum() { if (drumNetz && --drumNetz.n <= 0) { drumNetz.g.dispose(); drumNetz = null; } }

const Y = new THREE.Vector3(0, 1, 0);
const linear = (hex, out) => { const n = parseInt(hex.slice(1), 16); for (let i = 0; i < 3; i++) { const c = ((n >> (16 - i * 8)) & 255) / 255; out[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; } return out; };

/**
 * @param {object} o { plan, kleider: [Plan, …], gross: Größenfaktor 0,35…2, quality, shadow, look, akzent: Farbe look.cloak als Leuchtfarbe,
 *   scene: eine THREE.Scene (oder Gruppe) – dann hängt sich die Figur selbst hinein und spart: höchstens 10.000 Dreiecke, zwei Zeichenbefehle –
 *     oder 'world' (die eigene Figur, volle Pracht), remote: fremde Figur (spart ebenso), saat: Zufall für Einfälle und Lidschlag,
 *   licht: { kern, uniforms } – es lebt unter der Erde und wird von deren Licht beschienen (umschau.licht()) }
 */
export function createWesen({ plan = KRAKE, kleider = [], gross = 1, scene = 'world', quality, remote = false, shadow = true, look = null, akzent = false, saat = 0, licht = null } = {}) {
  const buehne = scene?.isObject3D ? scene : null, gast = remote || !!buehne;
  quality = quality || (isPBR() ? 'medium' : 'low'); const root = new THREE.Group(); root.name = 'avatar'; const pbr = quality !== 'low' && isPBR(), v3 = () => new THREE.Vector3(), v4 = () => new THREE.Vector4();
  const tafel = new THREE.DataTexture(new Float32Array(KNOTEN_MAX * 8), KNOTEN_MAX, 2, THREE.RGBAFormat, THREE.FloatType); tafel.minFilter = tafel.magFilter = THREE.NearestFilter; tafel.generateMipmaps = false;
  const U = { tKn: { value: tafel }, uAuge: { value: new Float32Array(24) }, uLid: { value: v4() }, uFa: { value: new Float32Array(24) }, uFx: { value: v4().set(0, -1e6, 0, 0) }, uMu: { value: [v4(), v4(), v4(), v4(), v4()] }, uMut: { value: v4().set(0, 0, 0.3, 1) }, uTa: { value: v4().set(0.12, 0.11, 0.1, 3) }, uAf: { value: [v4(), v4()] }, uWf: { value: v3() }, uKl: { value: new Float32Array(80) }, uNahe: { value: 1 }, uAl: { value: v4() }, uNeu: { value: 0.5 }, uSt: { value: v4() }, uAlU: { value: v4() }, uTn: { value: v4().set(0, 0, 1, 0) }, uTb: { value: v4().set(0, 1, 0, 1) }, uTg: { value: v3().set(1, 1, 1) }, uTe: { value: v3() }, uTr: { value: v4() }, uAo: { value: Array.from({ length: 6 }, v4) } };
  const D = { uBo: { value: [v4(), v4()] }, uRi: { value: Array.from({ length: RINGE * 2 }, (_, i) => v4().set(0, 1, 0, i % 2 ? 0 : 9)) }, uBl: { value: Array.from({ length: BLASEN }, () => v4().set(0, 0, 0, 9)) }, uG: { value: 1 }, uSp: { value: 1e6 }, uLi: { value: v3() } };

  // Der Hautstoff; je Art von Boden gibt es eine Fassung, die ihn nachbilden kann (umschau.js). Gebaut wird sie nebenher, getauscht erst, wenn sie fertig ist
  const bauStoff = (boden, mehr, name, kern = null) => {
    const mat = pbr ? new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0, envMapIntensity: 0.9 }) : new THREE.MeshLambertMaterial(); mat.side = THREE.DoubleSide; mat.shadowSide = THREE.DoubleSide; patchMaterial(mat, { key: `wesen-${pbr ? 'pbr' : 'lite'}-${name}`, uniforms: { ...U, ...mehr }, vertexPars: ECKE_PARS, vertexBegin: 'vec3 transformed = kP;', fragmentPars: (kern || '') + FARB_PARS.replace('/*GRUND*/', () => boden) + (kern ? UNTEN_PARS : ''), fragmentColor: FARBE });
    const innen = mat.onBeforeCompile; mat.onBeforeCompile = (sh, r) => { innen(sh, r); sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', 'wEcke();\nvec3 objectNormal = kN;').replace('#include <project_vertex>', 'vTg = normalMatrix * vTg;\n#include <project_vertex>').replace('#include <shadowmap_vertex>', THREE.ShaderChunk.shadowmap_vertex.replace(...SCHATTEN_ECKE)); sh.fragmentShader = kern ? mitUnten(sh.fragmentShader) : mitSonne(sh.fragmentShader.replace('#include <emissivemap_fragment>', GLUT), THREE.ShaderChunk.lights_fragment_begin); }; return mat;
  };
  const mat = licht ? bauStoff(GRUND, licht.uniforms, 'fels-unten', licht.kern) : bauStoff(GRUND, {}, 'fels'), vorrat = new Map(); let stoff = mat, stoffKey = 'fels', stoffNeu = null;
  const tiefe = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); tiefe.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + ECKE_PARS).replace('#include <begin_vertex>', 'wEcke();\nvec3 transformed = kP;'); }; tiefe.customProgramCacheKey = () => 'wesen-tiefe';
  let weite = null; const holWeite = () => weite || ((weite = new THREE.MeshDistanceMaterial({ side: THREE.DoubleSide })), (weite.onBeforeCompile = tiefe.onBeforeCompile), (weite.customProgramCacheKey = () => 'wesen-weite'), weite);       // Schatten von Punktlichtern (Fackeln)
  const drumMat = gast ? null : new THREE.ShaderMaterial({ uniforms: D, vertexShader: DRUM_ECKE, fragmentShader: DRUM_FARBE, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const drum = gast ? null : new THREE.Mesh(drumGeo(), drumMat); if (drum) { drum.frustumCulled = false; drum.renderOrder = 4; drum.visible = false; root.add(drum); }
  // Haltung: dreht den Körper auf Wände und Decken (state.oben) und hält ihn an, wenn er zuckt
  const haltung = new THREE.Group(); root.add(haltung); const an = { q: new THREE.Quaternion(), z: new THREE.Quaternion(), n: v3().set(0, 1, 0), f: v3().set(0, 0, 1), r: v3(), p: v3(), alt: v3(), ort: v3(), m: new THREE.Matrix4(), fest: false, da: false, starr: v3(), psi: 0 };

  const tn = { k: 0, still: 0, hand: false, blass: 0, seit: 9, weg: false, uhr: 0, T: 0, mess: 0, n: 0, G: null, P: new Float32Array(3 * 40) };      // natürliche Tarnung
  let leib = null, N = null, B = null, G = null, ringN = 0, blasN = 0, farbT = 9, farbD = 5.5, farbF = null, farbK = 0, laune = null, grossZ = klemm(gross, 0.35, 2), lichtZ = 1, zeichenZ = 0, letztG = 0; const S = { mode: 'idle', speed: 0, vertical: 0, thrust: 0.45, turn: 0, night: 0, agl: 0, wasser: 0, boden: null }, kam = { x: 0, y: 2, z: 9, da: false };
  let boden = null, reicht = null; const hoehe = (x, z) => boden(x * self.masstab, z * self.masstab) / self.masstab;       // der Körper rechnet in Maßen des Bauplans
  const weitBis = (ax, ay, az, bx, by, bz) => { const g = self.masstab; return reicht(ax * g, ay * g, az * g, bx * g, by * g, bz * g); };

  const self = {
    root, suit: 'earth', scene: 'world', quality, look: look || {}, figure: null, ready: null, disposed: false, loaded: true, thrust: 0, height: 3, masstab: klemm(gross, 0.35, 2), wesen: true, plan: null, kleider: [],
    /** Darf es sich im Stillstand tarnen? (nur die eigene Figur in der Welt) · wie sehr es gerade getarnt ist, 0 … 1 */
    tarnbar: false, tarnung: 0,
    /** Meldungen für Ton und Tasten: Stoß (Stärke, ist es ein Schwimmstoß), aufgesetzter Fuß (Stärke) */
    onstoss: null, ontritt: null, ongross: null,

    /**
     * Andere Gestalt annehmen, im laufenden Spiel. Haltung und Ort bleiben, das alte Netz geht.
     * @param {{plan?, kleider?, gross?}} o
     */
    setGestalt(o = {}) {
      if (o.gross !== undefined) grossZ = self.masstab = klemm(Number(o.gross) || 1, 0.35, 2); const p = o.plan ? pruefe(o.plan) : self.plan, K = (o.kleider || self.kleider).slice(0, HOECHSTENS_KLEIDER).map(pruefeKleid); const neu = !G || o.plan || o.kleider;
      if (neu) { letztG = 0; G = geruest(p); const teile = schneidere(G, K), alt = B; B = new Bewegung(G, teile.flatMap((k) => k.ketten), 7 + saat); if (alt) { B.gef = alt.gef; B.gefT = alt.gefT; B.ziel = alt.ziel; B.zeit = alt.zeit; } B.kam = kam; tafel.image.data = B.aus; B.onstoss = stoss; B.ontritt = tritt; B.onblasen = blasen; const alteN = N; const fein = (gast ? GAST : FEIN)[quality] || (gast ? GAST : FEIN).medium; N = holNetz(JSON.stringify([p, K, gast ? 'g' : 'e', quality]), G, teile, gast && p.haut.alt > 0.3 ? fein.map((n) => n * 1.45) : fein);       // Verfolger sieht man von nah: Sie bekommen etwas mehr
        if (!leib) { leib = new THREE.Mesh(N.g, mat); leib.frustumCulled = gast; leib.castShadow = shadow && quality !== 'low'; leib.receiveShadow = true; leib.customDepthMaterial = tiefe; leib.customDistanceMaterial = holWeite(); leib.onBeforeRender = vorBild; leib.onBeforeShadow = vorSchatten; leib.onAfterShadow = nachSchatten; haltung.add(leib); } else leib.geometry = N.g; gibNetz(alteN); self.plan = p; self.kleider = K; hautfarben(p, K); }
      self.geruest = G; self.bewegung = B; self.figure = { wesen: true, height: 0 }; messen(); return self;
    },

    update(dt, state = {}) {
      if (!B || self.disposed) return; if (grossZ !== self.masstab) { const x = self.masstab + (grossZ - self.masstab) * (1 - Math.exp(-Math.min(dt, 0.1) * 3.2)); self.masstab = Math.abs(x - grossZ) < 0.002 ? grossZ : x; messen(); } const g = self.masstab, P = root.position; S.mode = state.mode === 'glide' ? 'jet' : state.mode || 'idle'; S.speed = (state.speed || 0) / g; S.vertical = (state.vertical || 0) / g; S.turn = state.turn || 0; S.night = state.night || 0; S.agl = Math.max(0, state.agl ?? 0) / g; S.wasser = Math.max(0, state.wasser || 0) / g; S.tauch = Math.max(0, state.tauch || 0) / g; S.raum = state.raum ?? glatt(0.62, 0.47, g); U.uNahe.value = state.nah ?? 1; const th = state.thrust; S.thrust = typeof th === 'number' ? th : th ? Math.min(1, Math.hypot(th.x || 0, th.y || 0, th.z || 0)) : 0.45; boden = state.boden || null; S.boden = boden ? hoehe : null; reicht = state.reicht || null; S.reicht = reicht ? weitBis : null;
      if (state.sitz || an.sitz) sitzt(dt, state, g, P); else if (state.oben || an.fest) wand(dt, state, g); else B.update(dt, P.x / g, P.y / g, P.z / g, root.rotation.y, S);
      tarnen(dt, state, P, g); if (B.zuck > 0.01) ruckeln(P); tafel.needsUpdate = true; U.uAuge.value.set(B.auge); U.uLid.value.set(B.lidO, B.lidU, B.schraeg, B.zu); self.thrust = S.mode === 'jet' ? B.kraft : 0;
      const F = U.uFx.value; if (farbT < 1) { farbT = Math.min(1, farbT + dt / farbD); F.x = farbT; if (farbT >= 1) { U.uFa.value.copyWithin(0, 12, 24); F.x = 0; U.uSt.value.x = U.uSt.value.y; } } U.uSt.value.z = (U.uSt.value.z + dt * (0.1 + 0.3 * U.uMut.value.x)) % 1000; F.y = S.wasser > 0 ? P.y + (state.wasser || 0) : -1e6; D.uSp.value = S.wasser > 0 ? state.wasser : 1e6; F.z = B.hell; F.w = Math.max(S.night, B.dunkel || 0);
      // Leuchtkraft, Tarnung und Erregung laufen weich nach; die Farbzellen schlagen schneller, je aufgeregter das Wesen ist
      const M = U.uMut.value, tz = B.tarn; U.uMu.value[4].z = S.wasser > 0 ? 0 : Math.max(0, 1 - S.agl / G.hoehe); U.uMu.value[4].w += (zeichenZ - U.uMu.value[4].w) * (1 - Math.exp(-dt * 0.9)); M.w += (lichtZ - M.w) * (1 - Math.exp(-dt * 3.5)); M.y = tz; M.z = self.plan.haut.warzig + 0.5 * tz * (1 - 0.3 * self.plan.haut.warzig); const er = klemm(0.25 * Math.abs(B.hell) + 0.5 * B.muehe + 0.35 * B.schnell + 0.3 * B.nass + (B.gef === 'froh' || B.gef === 'staunt' ? 0.45 : 0), 0, 1); M.x += (er - M.x) * (1 - Math.exp(-dt * 1.8)); U.uMu.value[3].z = (U.uMu.value[3].z + dt * (0.09 + 0.55 * M.x) * (1 - tz)) % 1000; { const A = U.uFa.value, k = farbT < 1 ? farbT : 0, l = self.lichtfarbe, h = M.w * (1 - tz) * (0.35 + 0.65 * self.plan.haut.leucht) * (1 + 0.6 * Math.min(1.5, B.L[G.rumpf.o + 1] || 0)); const rot = U.uMu.value[4].w * 0.7; for (let i = 0; i < 3; i++) l[i] = (A[9 + i] + (A[21 + i] - A[9 + i]) * k) * h * (i ? 1 - 0.65 * rot : 1 + 0.6 * rot); } if (S.sitz) { if (drum) drum.visible = false; } else drumherum(dt, S, g);
    },

    /** Aussehen: gross (Größe), cloak als Leuchtfarbe (nur wenn die Figur eine Akzentfarbe trägt) */
    setLook(next = {}) { self.look = { ...self.look, ...next }; if (Number.isFinite(next.gross)) self.gross(next.gross); if (akzent && typeof self.look.cloak === 'string' && /^#[0-9a-f]{6}$/i.test(self.look.cloak)) { const c = linear(self.look.cloak, [0, 0, 0]); for (let i = 0; i < 3; i++) { U.uFa.value[9 + i] = U.uFa.value[21 + i] = Math.min(1, c[i] * 1.25 + 0.03); } } },
    start() { return self.ready; },

    // ── Was das Spiel mit der Figur tun kann
    /** Die vorderen beiden Augen in der Welt: schreibt die Stelle dicht vor der Pupille nach aus[0], aus[1] (THREE.Vector3). @returns {boolean} */
    augen(aus) { if (!B || !G.augen.length) return false; const K = G.kopf, g = self.masstab, T = this._aT ||= new Float64Array(14); for (let i = 0; i < 2; i++) { const A = G.augen[Math.min(i, G.augen.length - 1)], r = rahmen(B.X, B.N, B.D, null, K.o, K.n, K.q(A.t), T), D = r[12], v = 1.06 * A.r, q = [A.ort[0] * D + A.z[0] * v, A.ort[1] * D + A.z[1] * v, A.ort[2] * D + A.z[2] * v]; aus[i].set(g * (B.px + r[0] + r[6] * q[0] + r[9] * q[1] + r[3] * q[2]), g * (B.py + r[1] + r[7] * q[0] + r[10] * q[1] + r[4] * q[2]), g * (B.pz + r[2] + r[8] * q[0] + r[11] * q[1] + r[5] * q[2])); } return true; },
    /** Augen und Kopf schauen zu einem Punkt der Welt; blick(null): wieder nach eigenem Sinn */
    blick(x, y, z) { if (x === null || x === undefined) B?.blick(null); else B?.blick(x / self.masstab, y / self.masstab, z / self.masstab); },
    /** Ein Arm greift zu einem Punkt der Welt und kehrt zurück. @returns {boolean} */
    greif(x, y, z) { return !!B && B.greif(x / self.masstab, y / self.masstab, z / self.masstab) >= 0; },
    /** Licht läuft vom Kopf bis in die Spitzen. rgb linear 0…1 */
    welle(rgb, staerke = 1) { if (!B) return; if (rgb) U.uWf.value.set(rgb[0], rgb[1], rgb[2]); else U.uWf.value.fromArray(U.uFa.value, 9); B.welle(staerke); },
    /** Die Haut nimmt langsam die Farben eines Ortes an: drei lineare Farben, k 0…1 (0: eigene Farben). null: zurück */
    farben(F, k = 0.6) { farbF = F; farbK = F ? klemm(k, 0, 1) : 0; faerbe(5.5); },
    /** 'unten': die Haut der Unterwelt, bleich, mit dunklen Adern und milchigen Augen – dieselbe Regel für jedes Wesen, nur auf seine eigenen Farben angewandt. null: wieder wie oben. dauer: Sekunden, in denen der Wechsel von den Armspitzen zum Kopf wandert */
    stimmung(name = null, dauer = 4) { const n = name === 'unten' ? 'unten' : null; if (n === laune) return; laune = n; faerbe(Math.max(0.05, dauer)); },
    /** ruhig, froh, staunt, traurig, spricht; dauer in Sekunden (0: bis auf Weiteres) */
    gefuehl(name, dauer = 0) { B?.gefuehl(name, dauer); },
    /** Größe weich ändern: 0,35 … 2 (1: wie im Bauplan) */
    gross(x, bis = 2) { grossZ = klemm(Number(x) || 1, 0.35, bis); if (!B?.zeit || remote) { self.masstab = grossZ; messen(); } },
    /** Größe sofort und ohne Grenze (infinity/groesse.js führt den Übergang selbst) */
    mass(x) { const m = klemm(Number(x) || 1, 0.001, 80); if (m === self.masstab && m === grossZ) return; grossZ = self.masstab = m; messen(); },
    /** Leuchtkraft der Haut: 0 dunkel, 1 wie im Bauplan, 2 hell. Läuft weich nach; lichtfarbe sagt, womit sie gerade leuchtet (linear) */
    licht(k = 1) { lichtZ = klemm(Number(k) || 0, 0, 2); },
    lichtfarbe: [0, 0, 0],
    /** Sich sofort tarnen (Knopf): k über 0,5 an. rgb: Farbe des Felsens (linear), falls niemand den Boden kennt. In 0,6 Sekunden steigt die Welle vom Boden zum Scheitel */
    tarne(k = 1, rgb = null) { if (rgb) U.uTa.value.set(rgb[0], rgb[1], rgb[2], G.hoehe); tn.hand = Number(k) > 0.5; },
    /** Zeichen von unten: k 0…1. Dunkle Adern wachsen von den Spitzen zum Kopf und glimmen, das eigene Licht wird rot; geht es zurück, heilt die Haut */
    zeichen(k = 0) { zeichenZ = klemm(Number(k) || 0, 0, 1); },
    /** Höchster Punkt von Rumpf und Kopf in der Welt, in der Haltung dieses Bildes: Dort sitzt, wer mitreitet. @returns {number[]|null} */
    scheitel() { if (!B) return null; let b = 0, h = -1e9; for (const k of G.frei ? [G.rumpf, G.kopf] : [G.rumpf]) for (let i = 0; i < k.n; i++) { const o = (k.o + i) * 3, d = k.dicke(i / (k.n - 1)), y = B.X[o + 1] + Math.min(d[0], d[1]) * 0.92; if (y > h) { h = y; b = o; } } const g = self.masstab; return [g * (B.px + B.X[b]), g * (B.py + h) + 0.09, g * (B.pz + B.X[b + 2])]; },
    /** Sich schmal machen für enge Gänge: k 0…1 */
    eng(k = 1) { if (B) B.engZ = klemm(Number(k) || 0, 0, 1); },
    /** Zum Prüfen: einen Einfall jetzt haben */
    tu(name) { B?.tu(name); },

    dispose() { if (self.disposed) return; self.disposed = true; gibNetz(N); N = null; if (drum) { gibDrum(); drumMat.dispose(); } mat.dispose(); for (const m of vorrat.values()) m.dispose(); vorrat.clear(); tiefe.dispose(); weite?.dispose(); tafel.dispose(); root.parent?.remove(root); },
  };

  // ── Farben und Stimmung
  /** Eigene Farben, unter der Erde nach einer Regel verschoben: ausgebleicht, aschgrau mit violettem Stich, der Bauch fahl. Ein Rest der alten Buntheit bleibt, daran erkennt man es */
  function grundfarben() { const h = self.plan.haut, E = [h.grund, h.zweit, h.bauch, h.licht]; if (laune !== 'unten') return E; return E.map((c, i) => { const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], ziel = [0.21 + 0.28 * l, 0.075 + 0.16 * l, 0.38 + 0.18 * l, 0.36][i], stich = [[0.98, 0.95, 1.13], [0.92, 0.86, 1.24], [1.05, 1, 0.92], [0.55, 1.18, 0.66]][i], rest = [0.13, 0.2, 0.08, 0.06][i], n = Math.max(l, 0.03); return [0, 1, 2].map((e) => klemm(ziel * (stich[e] * (1 - rest) + (c[e] / n) * rest), 0, 1)); }); }
  /** Neues Ziel für die Farbwelle: eigene Farben (oder die der Unterwelt), dazu anteilig die eines Ortes */
  function faerbe(dauer) {
    if (!self.plan) return; const A = U.uFa.value, E = grundfarben(), F = farbF, k = farbK, St = U.uSt.value; if (farbT < 1) { const m = klemm(farbT * 1.3, 0, 1); for (let i = 0; i < 12; i++) A[i] += (A[12 + i] - A[i]) * m; St.x += (St.y - St.x) * m; } const hell = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; for (let i = 0; i < 4; i++) { const c = F ? F[Math.min(F.length - 1, [0, 1, 0, 2][i])] : E[i], ziel = i === 2 ? hell(E[2]) : hell(E[i]) * 0.85 + 0.03, m = klemm(ziel / Math.max(hell(c), 0.02), 0.25, 3), blass = i === 2 ? 0.45 : 0; for (let e = 0; e < 3; e++) { const x = Math.min(1, c[e] * m) * (1 - blass) + ziel * 1.15 * blass; A[12 + i * 3 + e] = E[i][e] + (x - E[i][e]) * k; } } St.y = laune === 'unten' ? 1 : 0; farbT = 0; farbD = dauer;
  }

  // ── Natürliche Tarnung
  /** Steht es eine Weile still, steigt die Farbe des Bodens an ihm hoch. Bewegt es sich, erbleicht es kurz und ist wieder es selbst */
  function tarnen(dt, state, P, g) {
    const S1 = S, v = Math.hypot(B.v[0], B.v[1], B.v[2]) * g, am = S.mode === 'idle' || S.mode === 'walk' || S.mode === 'run', liegt = am || (S.wasser > 0 && S.agl * g < 0.6 * self.height), ruht = self.tarnbar && !S1.sitz && !an.fest && liegt && v < 0.16 && B.gef === 'ruhig' && !B.ziel; tn.still = ruht ? tn.still + dt : 0; const soll = !S1.sitz && (tn.hand || tn.still > 1.3), U1 = U.uTn.value, U2 = U.uTb.value, Y = state.umschau;
    // Boden im Auge behalten: selten beim Gehen (damit der Stoff rechtzeitig gebaut wird), öfter im Stillstand
    if (Y && (tn.T -= dt) <= 0) { tn.T = soll || tn.still > 0.6 ? 0.25 : 1; const q = Y.grund(P.x, P.z, P.y - S.agl * g); if (q) { tn.G = q; if (q.key !== stoffKey && q.key !== stoffNeu) stoffwechsel(q); } } else if (!Y) tn.G = null;
    if (soll) { if (tn.k === 0) { tn.n = 0; tn.mess = 0.2; Y?.frisch?.(); } tn.weg = false; tn.k = Math.min(1, tn.k + dt / (tn.hand ? 0.6 : 2.1)); } else if (tn.k > 0) { if (!tn.weg) { tn.weg = true; tn.blass = tn.k > 0.3 ? tn.k : 0; tn.seit = 0; } tn.k = Math.max(0, tn.k - dt / 0.42); } tn.seit += dt; tn.uhr = (tn.uhr + dt) % 1000; B.tarnZ = soll ? 1 : 0; B.tarnT = tn.hand ? 0.55 : 1.7; self.tarnung = tn.k * tn.k * (3 - 2 * tn.k);
    U1.x = tn.k; U1.y = tn.seit < 0.6 ? tn.blass * glatt(0, 0.06, tn.seit) * glatt(0.5, 0.13, tn.seit) : 0; U1.w = tn.uhr * 6.2832; const q = tn.G, passt = q && q.key === stoffKey; U2.x = passt ? q.y : P.y - S.agl * g; U2.y = 1 / (self.height * 0.8); U2.z = passt ? q.grau : 0; U2.w = passt ? q.relief : 1; const W = U.uTg.value, Ei = U.uTe.value, Z = passt ? q.lern : null, m = tn.k < 0.02 ? 1 : 1 - Math.exp(-dt * 6), zu = (V, k) => { V.x += (Z.t[0] * k - V.x) * m; V.y += (Z.t[1] * k - V.y) * m; V.z += (Z.t[2] * k - V.z) * m; }; if (Z && !q.genau) { zu(W, Z.w); zu(Ei, q.eigen); const R = U.uTr.value, r = q.rampe; R.x = P.x; R.y = P.z; R.z += (r[0] - R.z) * m; R.w += (r[1] - R.w) * m; } else { W.set(1, 1, 1); Ei.set(0, 0, 0); }
    if (passt && Y && !q.genau && tn.k > 0.45 && !tn.weg && (tn.mess -= dt) <= 0) {      // die Arme trägt die Welle zuerst: An ihnen lässt sich schon messen, während sie noch steigt
      const X = B.X, H = tn.P; let n = 0; for (const t of [0.8, 0.58, 0.36]) for (const k of G.glieder) { if (n >= 36) break; const o = (k.o + Math.min(k.n - 1, Math.round(t * (k.n - 1)))) * 3; H[n * 3] = X[o] * g + P.x; H[n * 3 + 1] = X[o + 1] * g + P.y; H[n * 3 + 2] = X[o + 2] * g + P.z; n++; } for (const t of [0.35, 0.7]) { const o = (G.rumpf.o + Math.round(t * (G.rumpf.n - 1))) * 3; H[n * 3] = X[o] * g + P.x; H[n * 3 + 1] = X[o + 1] * g + P.y; H[n * 3 + 2] = X[o + 2] * g + P.z; n++; } tn.mess = Y.miss(self, H.subarray(0, n * 3), Math.min(12, G.glieder.length), g, kugeln(P, g)) ? (++tn.n < 7 ? 0.4 : 1.6) : 0.3; }
  }
  /** Kugeln um Rumpf und Augen, grob: Was dahinter liegt, sieht die Kamera nicht */
  function kugeln(P, g) { const L = [], X = B.X; for (const t of [0.05, 0.25, 0.45, 0.65, 0.85]) { const i = Math.round(t * (G.rumpf.n - 1)), o = (G.rumpf.o + i) * 3; L.push(X[o] * g + P.x, X[o + 1] * g + P.y, X[o + 2] * g + P.z, Math.max(...G.rumpf.dicke(G.rumpf.s[i])) * g * 1.25 + 0.05 * self.height); } return L; }
  /** Anderer Boden, anderer Hautstoff. Die letzten drei bleiben liegen: Wer hinabsteigt und wiederkommt, wartet nicht noch einmal */
  function stoffwechsel(q) {
    stoffNeu = q.key; const da = vorrat.get(q.key), m = da || bauStoff(q.pars, q.uniforms, q.prog || q.key, q.kern), fertig = () => { if (self.disposed || stoffNeu !== q.key) { if (!da) m.dispose(); return; } stoff = m; stoffKey = q.key; stoffNeu = null; leib.material = m; vorrat.delete(q.key); vorrat.set(q.key, m); for (const [k, x] of vorrat) { if (vorrat.size <= 3) break; if (x !== m) { vorrat.delete(k); x.dispose(); } } }; if (da) fertig(); else q.baue(N.g, m).then(fertig, fertig);
  }

  /**
   * Auf Wänden und Decken: Der Körper rechnet in der Ebene der Fläche weiter. Aus dem Weg in der Welt wird der Weg auf der Fläche,
   * vorn ist, wohin es sich bewegt. Kippt die Fläche (von der Wand an die Decke), dreht sich der Körper weich mit.
   */
  function wand(dt, state, g) {
    const P = root.position, o = state.oben; if (!an.da) { an.da = true; an.alt.copy(P); an.ort.set(0, 0, 0); an.f.set(Math.sin(root.rotation.y), 0, Math.cos(root.rotation.y)); an.q.identity(); } if (o) an.n.set(o[0], o[1], o[2]).normalize(); else an.n.set(0, 1, 0); an.p.copy(P).sub(an.alt); an.alt.copy(P); const l = an.p.length(); an.fest = !!o && an.n.y < 0.999;
    if (!an.fest) an.f.set(Math.sin(root.rotation.y), 0, Math.cos(root.rotation.y)); else if (dt > 0 && l / dt > 0.12 * g && l < 2) an.f.lerp(an.r.copy(an.p).multiplyScalar(1 / l), 1 - Math.exp(-dt * 7)); an.f.addScaledVector(an.n, -an.f.dot(an.n)); if (an.f.lengthSq() < 1e-4) an.f.set(an.n.y, an.n.z, an.n.x).cross(an.n); an.f.normalize(); an.r.crossVectors(an.n, an.f); an.m.makeBasis(an.r, an.n, an.f); an.z.setFromRotationMatrix(an.m); an.q.slerp(an.z, dt > 0 ? 1 - Math.exp(-dt * 6) : 0);
    if (l < 2) { an.ort.x += an.p.dot(an.r) / g; an.ort.z += an.p.dot(an.f) / g; an.ort.y += an.p.dot(an.n) / g; } S.boden = null; S.agl = 0; B.update(dt, an.ort.x, an.ort.y, an.ort.z, 0, S); haltung.quaternion.setFromAxisAngle(Y, -root.rotation.y).multiply(an.q); if (!an.fest) { an.da = false; haltung.quaternion.identity(); an.q.identity(); }
  }
  /**
   * In einem Gefährt: Der Körper rechnet an einem festen Ort, die Drehung kommt vom Gefährt, sein Schwung von dessen Beschleunigung.
   * state.sitz: { q: Drehung des Gefährts (Quaternion), a: Beschleunigung in seinen Achsen [links, oben, vorn], rand, hoch: Halt für die Arme (m), y: Höhe des Körpers (Anteil des Stands) }
   */
  function sitzt(dt, state, g, P) {
    const q = state.sitz; if (!q) { an.sitz = false; S.sitz = null; haltung.quaternion.identity(); B.update(dt, P.x / g, P.y / g, P.z / g, root.rotation.y, S); return; } an.sitz = true; const s = (S.sitz ||= { r: 1, h: 0, a: [0, 0, 0], y: 0.62 }); s.r = q.rand / g; s.h = q.hoch / g; s.y = q.y ?? 0.62; for (let i = 0; i < 3; i++) s.a[i] = q.a[i] / g; S.mode = 'idle'; S.speed = S.vertical = S.turn = S.agl = S.wasser = S.tauch = 0; S.boden = null; B.update(dt, 0, 0, 0, 0, S); haltung.quaternion.setFromAxisAngle(Y, -root.rotation.y).multiply(q.q);
  }
  /** Solange ein Zucken den Körper festhält, bleibt er an seinem Ort in der Welt, auch wenn die Figur schon weiter ist */
  function ruckeln(P) { const c = Math.cos(root.rotation.y), q = Math.sin(root.rotation.y); if (!B.starr) { an.starr.copy(P); an.psi = root.rotation.y; } const x = an.starr.x - P.x, y = an.starr.y - P.y, z = an.starr.z - P.z, l = Math.hypot(x, y, z), m = l > self.height * 0.8 ? 0 : 1; haltung.position.set((x * c - z * q) * m, y * m, (x * q + z * c) * m); if (!an.fest) haltung.rotation.set(0, m ? an.psi - root.rotation.y : 0, 0); }

  function messen() { const g = self.masstab; if (letztG && letztG !== g && B.an) B.umrechnen(letztG / g); letztG = g; B.takt = klemm(Math.sqrt(1.25 / (G.hoehe * g)), 0.42, 1.8) * self.plan.art.tempo; leib.scale.setScalar(g); self.height = G.hoehe * g; self.figure.height = self.height; D.uG.value = self.height; self.ongross?.(self.height); }

  // ── Zeichnen: nah fein, fern grob; der Schatten immer grob und nur in der engen Karte um die Figur
  function vorBild(r, sz, cam) { const e = cam.matrixWorld.elements, g = self.masstab; kam.x = e[12] / g; kam.y = e[13] / g; kam.z = e[14] / g; kam.da = true; const q = root.position, d = Math.hypot(e[12] - q.x, e[13] - q.y, e[14] - q.z) / self.height; const T = N[d > 13 ? 'fern' : 'nah']; N.g.setDrawRange(T[0], T[1]); }
  function vorSchatten(r, o, cam, sc) { const enge = !sc.isOrthographicCamera || sc.right < 100; if (enge) N.g.setDrawRange(N.fern[0], N.fern[1]); else N.g.setDrawRange(1e9, 0); }
  function nachSchatten() { N.g.setDrawRange(N.nah[0], N.nah[1]); }

  function hautfarben(p, K) {
    const h = p.haut, a = p.augen, A = U.uFa.value, M = U.uMu.value, H = G.hoehe; [h.grund, h.zweit, h.bauch, h.licht].forEach((c, i) => { for (let e = 0; e < 3; e++) A[i * 3 + e] = A[12 + i * 3 + e] = c[e]; }); farbT = 9; U.uFx.value.x = 0; { const E = grundfarben(); for (let i = 0; i < 4; i++) for (let e = 0; e < 3; e++) A[i * 3 + e] = A[12 + i * 3 + e] = E[i][e]; U.uSt.value.x = U.uSt.value.y = laune === 'unten' ? 1 : 0; } M[0].set(h.verlauf, h.zellen, h.streifen, h.punkte); M[1].set(h.schuppen, h.fell, 26 / (H * h.mass) , h.durch); M[2].set(h.schiller, h.leucht, h.rau, G.kr); M[3].x = h.linien; M[3].y = a.sterne; M[4].x = a.schein; M[4].y = p.glieder.some((g) => g.ordnung === 'kranz') ? 0.95 : 0.55; M[3].w = p.glieder.find((g) => g.ordnung === 'kranz')?.zahl || 6; U.uTa.value.w = H; U.uAo.value.forEach((v, i) => { const e = G.augen[i]; if (e) v.set(e.t, Math.atan2(e.ort[1], e.ort[0]), G.kopf.lang, e.r); else v.set(0, 0, 0, 0); }); U.uMut.value.z = h.warzig; U.uAl.value.set(h.alt, h.rippen, h.nass, G.frei ? G.kopf.hals : 0); U.uAlU.value.set(Math.max(h.alt, 0.4), Math.max(h.rippen, 0.16), Math.max(h.nass, 0.62), G.frei ? G.kopf.hals : 0); U.uNeu.value = 0.5 + 0.32 * h.alt; U.uAf.value[0].set(...a.farbe, 0.42 + 0.5 * a.iris); U.uAf.value[1].set(...a.grund, a.schlitz); U.uWf.value.fromArray(h.licht); D.uLi.value.fromArray(h.licht);
    K.forEach((k, i) => { const o = i * 16, X = U.uKl.value; X.set([...k.farbe, MUSTER.indexOf(k.muster), ...k.zweit, 1 / k.mass, ...k.licht, k.metall, k.rau, k.durch, k.schiller, k.leucht], o); });
  }

  // ── Drumherum
  function stoss(k, schirm) { self.onstoss?.(k, schirm); if (!schirm || gast) return; const i = (ringN = (ringN + 1) % RINGE) * 2, X = B.X, o = G.rumpf.o * 3, R = B.R, r = D.uRi.value, g = self.masstab, M = r[i], A = r[i + 1]; M.set(X[o] * g + root.position.x, X[o + 1] * g + root.position.y, X[o + 2] * g + root.position.z, 0); A.set(R[3], R[4], R[5], 0.55 * k * (0.5 + 0.5 * S.night)); ringe[i >> 1] = ringe[i >> 1] || new Float64Array(3); ringe[i >> 1].set([M.x, M.y, M.z]); achsen[i >> 1] = achsen[i >> 1] || new Float64Array(3); achsen[i >> 1].set([R[3], R[4], R[5]]); }
  function tritt(k) { self.ontritt?.(k); }
  function blasen() { if (gast) return; const i = (blasN = (blasN + 1) % BLASEN); blasV[i] = blasV[i] || new Float64Array(3); const o = (G.rumpf.o + 1) * 3, g = self.masstab; blasV[i].set([B.X[o] * g + root.position.x, B.X[o + 1] * g + root.position.y, B.X[o + 2] * g + root.position.z]); D.uBl.value[i].w = 0; }
  const ringe = [], achsen = [], blasV = [], ortIn = (V, w, P, c, q) => { const a = w[0] - P.x, b = w[2] - P.z; V.x = a * c - b * q; V.y = w[1] - P.y; V.z = a * q + b * c; };
  function drumherum(dt, s, g) {
    if (gast) return;    const P = root.position, c = Math.cos(root.rotation.y), q = Math.sin(root.rotation.y), Bo = D.uBo.value, H = self.height; let da = false; 
    // Boden: am Tag ein weicher Schatten, nachts der eigene Schein
    const a = Math.max(0, s.agl * g), nah = s.wasser > 0 ? 0 : Math.max(0, 1 - a / (H * 1.6)), schein = nah * s.night * U.uMut.value.w * (1 - B.tarn) * (0.1 + 0.18 * (self.plan.haut.leucht + B.hell)) * (1 + 0.8 * Math.min(1, B.L[G.knoten - 1] || 0)); if (nah > 0.01) { const hx = B.hang[0], hz = B.hang[1]; Bo[0].set(0, -a + 0.05 * H, 0, Math.max(G.Lc * 1.5, G.laenge * 0.9) * g * (1 + 0.4 * a / H)); Bo[1].set(hx * c - hz * q, hx * q + hz * c, (quality === 'low' ? 0.42 : 0.2) * nah * nah * (1 - 0.7 * s.night), schein); da = true; } else Bo[1].set(0, 0, 0, 0);
    for (let i = 0; i < RINGE; i++) { const M = D.uRi.value[i * 2], A = D.uRi.value[i * 2 + 1]; if (A.w <= 0) continue; M.w += dt; if (M.w > 2) { A.w = 0; continue; } ortIn(M, ringe[i], P, c, q); const x = achsen[i]; A.x = x[0] * c - x[2] * q; A.y = x[1]; A.z = x[0] * q + x[2] * c; da = true; }
    for (let i = 0; i < BLASEN; i++) { const M = D.uBl.value[i]; if (M.w > 3.5) continue; M.w += dt; if (blasV[i]) ortIn(M, blasV[i], P, c, q); da = true; } D.uLi.value.fromArray(U.uFa.value, 9); { const z = U.uMu.value[4].w, l = D.uLi.value; if (z > 0.01) l.set(l.x + (0.9 - l.x) * z * 0.75, l.y * (1 - 0.75 * z), l.z * (1 - 0.75 * z)); } drum.visible = da;
  }

  self.setGestalt({ plan, kleider, gross }); buehne?.add(root); if (look) self.setLook(look); self.ready = Promise.resolve(self); return self;
}
/** Wie viele Netze liegen gerade auf der Grafikkarte? (zum Prüfen auf Lecks) */
export const offeneNetze = () => netze.size;
