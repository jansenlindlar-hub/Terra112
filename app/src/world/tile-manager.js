// TileManager – hält die Welt um den Fokus herum am Leben.
// Drei Ringe: volle Detailkacheln (Boden, Gebäude, Bäume, Kollision),
// leichte Kacheln (nur Gebäude, für die Skyline) und die Fernsicht.
// Kacheln kommen fertig aus dem TileService und werden hier nur noch zu
// GPU-Objekten gemacht – höchstens eine pro Bild, damit nichts ruckelt.

import * as THREE from '../../vendor/three.min.js';
import { CONFIG } from '../config.js';
import { wrapX } from '../geo/mercator.js';
import { seasonAt } from '../data/palette.js';
import { forcedStyle } from '../data/build/styles.js';
import { createGroundMaterial, createStructureMaterial, createFarMaterial, createMarkingMaterial, createPoolMaterial, createSignMaterial, farRing, groundClassSize } from '../render/materials.js';
import { requestGroundLibrary, updateGroundLibrary, releaseGroundLibrary, setGroundSeason } from '../render/materials/ground-library.js';
import { Forest, treeBudget } from '../render/trees.js';
import { GroundDetail } from '../render/ground-detail.js';
import { groundLib } from '../render/materials/ground-library.js';
import { releaseCityLibrary } from '../render/materials/city-library.js';
import { releaseFacadeLibrary } from '../render/materials/facade-library.js';
import { atmo } from '../render/atmosphere.js';
import { Props } from './props.js';
import { LampField } from './lamps.js';
import { LAYER_FAR, ORDER_FAR } from '../render/engine.js';
import { bus } from '../core/events.js';

function makeTexture(image, colorSpace, anisotropy) {
  const t = new THREE.Texture(image);
  t.colorSpace = colorSpace;
  t.flipY = false;
  t.premultiplyAlpha = false;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

/** Klassen-Maske des Bodens (und Schummerung der Fernsicht): rohe RGBA-Bytes aus dem Worker, weich gefiltert. */
function makeClassTexture(data, size) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

function terrainGeometry(tr) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(tr.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(tr.nrm, 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(tr.uv, 2));
  g.setIndex(new THREE.BufferAttribute(tr.idx, 1));
  return g;
}

/** Struktur- oder Detailnetz (Stadt): Position, Normale, Farbe + Zufall, aWall. */
function structGeometry(s) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(s.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(s.nrm, 3, true));
  g.setAttribute('color', new THREE.BufferAttribute(s.col, 4, true));
  g.setAttribute('aWall', new THREE.BufferAttribute(s.wall, 4));
  g.setIndex(new THREE.BufferAttribute(s.idx, 1));
  return g;
}

/** Stadt-Details in der Nähe: Abstand (m), ab dem die Bauteile eines Kachelviertels gezeichnet werden. */
const DETAIL_RANGE = { medium: 230, high: 340 };
// Die Detailnetze einer Kachel kosten in dichter Stadt um 10 MB, gebraucht wird davon nur, was in Sichtweite liegt.
// Darum je Kachelviertel: behalten wird ein Viertel erst, wenn man ihm bis auf Sichtweite + DETAIL_FETCH nahe ist
// (der Worker baut die Kachel dafür noch einmal, ohne Boden und Bäume), und freigegeben, sobald man weiter als
// Sichtweite + DETAIL_DROP entfernt ist; aus großer Höhe (über DETAIL_CEILING) wird nichts nachgeholt.
// Das Schilderbild der Kachel folgt derselben Regel mit seiner eigenen Sichtweite.
const DETAIL_FETCH = 150, DETAIL_DROP = 330, DETAIL_CEILING = 900, SIGN_RANGE = 130, QUARTER_MARGIN = 40;
const PROP_REACH = 200, PROP_KEEP = 140;   // Ausstattung: Instanzen anlegen unter 200 m (× Stufe), freigeben ab 340 m
const boxDist = (b, x, z) => Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - z, 0, z - b[3]));

function disposeMesh(mesh) {
  if (!mesh) return;
  mesh.parent?.remove(mesh);
  mesh.geometry.dispose();
  const m = mesh.material;
  if (m.userData?.shared) return; // Material gehört allen Kacheln
  if (!m.userData?.sharedMap) {
    const u = m.userData?.uniforms;
    for (const tex of [m.map, u?.tMask?.value, u?.tClass?.value, u?.tRelief?.value, u?.tImagery?.value]) {
      if (tex) { tex.image?.close?.(); tex.dispose(); }
    }
  }
  m.dispose();
}

export class TileManager {
  constructor({ engine, service, frame, collision, labels, lang }) {
    this.engine = engine;
    this.service = service;
    this.frame = frame;
    this.collision = collision;
    this.labels = labels;
    this.lang = lang;
    this.near = new Map();
    this.far = new Map();
    this.ready = [];          // fertige Ergebnisse, die noch auf die GPU müssen
    this.generation = 0;
    this.root = new THREE.Group();
    engine.scene.add(this.root);
    this.imagery = null;      // Luftbild-Ebene: { maxZoom } – setzt die Erweiterung features/imagery
    this.forest = new Forest(engine, this.root);   // Bäume: Fernbilder je Kachel, 3D-Bäume um die Kamera
    this._forestTier = engine.tierId;
    this.detail = null;       // Grasbüschel um die Figur (nur Stufe „high“)
    this.props = new Props({ engine, scene: this.root, collision });   // Ausstattung des Nahbereichs (Tische, Plakate, Bänke …)
    this.lamps = new LampField({ root: this.root, engine });          // Laternen: Masten nah, Lichtpunkte fern
    this._detailStamp = 0;
    this.failed = 0;
    this._center = { x: 0, y: 0 };
    this._farCenter = { x: 0, y: 0 };
    this._retryAt = 0;
  }

  reset() {
    this.generation++;
    for (const rec of this.near.values()) this._disposeNear(rec);
    for (const rec of this.far.values()) this._disposeFar(rec);
    this.near.clear(); this.far.clear();
    this.ready.length = 0;
    this.collision.clear(); this.labels.clear();
    this.failed = 0;
    if (!groundClassSize(this.engine.tierId)) releaseGroundLibrary(); // einfache Stufe: Speicher der Foto-Materialien freigeben
    this.forest.clear();
    if (this._forestTier !== this.engine.tierId) this.lamps.dispose(); else this.lamps.clear();
    this.props.clear(); this.props.setQuality();
    this.detail?.dispose(); this.detail = null; this._grassRec = null;
    if (this._forestTier !== this.engine.tierId) { this.forest.dispose(); this._forestTier = this.engine.tierId; }   // andere Stufe: andere Obergrenzen und Materialien
  }

  /**
   * In einer eigenen Welt ist von der Erde nichts zu sehen. Alles, was ihre Städte im Grafikspeicher halten, wird dann frei: Böden, Wände, Fassaden, Bäume und Plakate, ungepackt waren das
   * über 180 MB. Beim nächsten Ort auf der Erde entsteht es neu (der Aufruf kommt nach reset)
   */
  ruhe() { if (this.forest.state === 'ready') this.forest.dispose(); this.props.poster?.texture.dispose(); releaseGroundLibrary(); releaseCityLibrary(); releaseFacadeLibrary(); }

  /** Licht an einem Ort aus der Lichtkarte: { lamp, sky, white } – für Figuren und Gegenstände (null, wo es keine gibt). */
  lightAt(x, z, out = this._lightOut || (this._lightOut = { lamp: 0, sky: 1, white: 0.3 })) {
    for (const rec of this.near.values()) {
      const l = rec.light;
      if (!l || x < l.x || z < l.z || x >= l.x + l.T || z >= l.z + l.T) continue;
      const S = l.size, u = ((x - l.x) / l.T) * S - 0.5, v = ((z - l.z) / l.T) * S - 0.5, i = Math.max(0, Math.min(S - 2, Math.floor(u))), j = Math.max(0, Math.min(S - 2, Math.floor(v)));
      const fx = Math.min(1, Math.max(0, u - i)), fz = Math.min(1, Math.max(0, v - j)), a = (j * S + i) * 4, b = a + S * 4, d = l.data;
      const at = (c) => ((d[a + c] * (1 - fx) + d[a + 4 + c] * fx) * (1 - fz) + (d[b + c] * (1 - fx) + d[b + 4 + c] * fx) * fz) / 255;
      const r = at(0); out.lamp = -Math.log(Math.max(1 - r * r, 0.012)) * 0.87; out.sky = at(1); out.white = at(3);
      return out;
    }
    return null;
  }

  _disposeNear(rec) {
    rec.handle?.cancel();
    rec.upgrade?.cancel();
    this._disposeDetails(rec);
    if (rec.trees) this.forest.removeTile(rec.key);
    if (rec.cls) { rec.cls = null; this._grassRec = null; this._detailStamp++; }
    disposeMesh(rec.ground); disposeMesh(rec.struct); disposeMesh(rec.trees); disposeMesh(rec.marks); disposeMesh(rec.pools);
    rec.ground = rec.struct = rec.trees = rec.marks = rec.pools = null; rec.treeList = rec.treeGrid = null;
    rec.roads = null;
    if (rec.registered) { this.collision.removeTile(rec.key); this.labels.removeNear(rec.key); rec.registered = false; }
    this.lamps.removeTile(rec.key); rec.lightTex?.dispose(); rec.lightTex = null; rec.light = null;
    rec.state = 'gone';
  }

  /**
   * Stadt: Detailnetze und Schilder einer Kachel freigeben (auch eine laufende Nachforderung).
   * Die Detailnetze teilen sich das Material des Strukturnetzes – nur die Geometrie gehört ihnen.
   */
  _disposeDetails(rec) {
    rec.detailHandle?.cancel(); rec.detailHandle = null;
    for (const d of rec.details || []) { d.mesh.parent?.remove(d.mesh); d.mesh.geometry.dispose(); }
    rec.details = null;
    disposeMesh(rec.signs); rec.signs = null;
    rec.dq = null; rec.signState = 0;
    this._dropProps(rec); rec.propData = null; rec.propState = 0;
  }

  /** Ausstattung: sichtbare Instanzen und Kollisionskörper einer Kachel freigeben (die Standortdaten bleiben). */
  _dropProps(rec) { if (rec.propOn) { this.props.removeTile(rec.key); rec.propOn = false; } }

  /** Abstand des Punkts zum Kachelviertel q (0 NW · 1 NO · 2 SW · 3 SO), mit etwas Rand für überstehende Häuser. */
  _quarterDist(rec, q, x, z) {
    const b = rec.box, h = (b[2] - b[0]) / 2, x0 = b[0] + (q & 1 ? h : 0) - QUARTER_MARGIN, z0 = b[1] + (q & 2 ? h : 0) - QUARTER_MARGIN, w = h + 2 * QUARTER_MARGIN;
    return Math.hypot(Math.max(x0 - x, 0, x - x0 - w), Math.max(z0 - z, 0, z - z0 - w));
  }

  /**
   * Stadt: Detailnetze (je Kachelviertel) und das Schildernetz aus einem Worker-Ergebnis anlegen – aber nur,
   * was nahe genug liegt. rec.dq merkt je Viertel: 0 nicht geladen · 1 geladen · 2 leer (dort gibt es nichts).
   */
  _attachDetails(rec, result) {
    const o = this.frame.tileOrigin(CONFIG.world.nearZoom, rec.x, rec.y), tier = this.engine.tier;
    const f = this._focus || { x: o.x, z: o.z }, keep = DETAIL_FETCH + 60, range = DETAIL_RANGE[tier.id] || 230;
    rec.dq ||= [0, 0, 0, 0]; rec.details ||= [];
    const got = [false, false, false, false];
    for (const d of result.detail || []) {
      const q = d.q ?? 0;
      got[q] = true;
      if (rec.dq[q] === 1) continue;
      if (this._quarterDist(rec, q, f.x, f.z) > range + keep) { rec.dq[q] = 0; continue; }
      // Balkone, Gauben, Schornsteine, Stadtmöbel …: gleiche Machart und gleiches Material wie das Strukturnetz,
      // aber nur in der Nähe sichtbar (siehe update) und ohne eigenen Schattenwurf.
      const dg = structGeometry(d);
      dg.computeBoundingBox();
      const dmesh = new THREE.Mesh(dg, rec.struct.material);
      dmesh.position.set(o.x, 0, o.z); dmesh.matrixAutoUpdate = false; dmesh.updateMatrix();
      dmesh.receiveShadow = tier.shadows > 0; dmesh.castShadow = false; dmesh.visible = false;
      this.root.add(dmesh);
      const b = dg.boundingBox;
      rec.details.push({ mesh: dmesh, q, x0: o.x + b.min.x, z0: o.z + b.min.z, x1: o.x + b.max.x, z1: o.z + b.max.z });
      rec.dq[q] = 1;
    }
    for (let q = 0; q < 4; q++) if (!got[q]) rec.dq[q] = 2;
    // Ausstattung: die Standorte behalten (wenige Kilobyte); Instanzen entstehen in update(), sobald man nahe ist
    if (!rec.propState) { rec.propData = result.props || null; rec.propState = result.props ? 1 : 2; }
    if (!result.signs) rec.signState = 2;
    else if (rec.signs || boxDist(rec.box, f.x, f.z) > SIGN_RANGE + keep) { result.signs.image?.close?.(); if (!rec.signs) rec.signState = 0; }
    else {
      // Schilder mit echten Namen – eigenes kleines Netz mit dem Textbild der Kachel
      const sg = result.signs, g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(sg.pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(sg.nrm, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(sg.uv, 2));
      g.setAttribute('aGlow', new THREE.BufferAttribute(sg.glow, 1));
      g.setIndex(new THREE.BufferAttribute(sg.idx, 1));
      const mesh = new THREE.Mesh(g, createSignMaterial(makeTexture(sg.image, THREE.SRGBColorSpace, this.engine.anisotropy)));
      mesh.position.set(o.x, 0, o.z); mesh.matrixAutoUpdate = false; mesh.updateMatrix();
      mesh.visible = false; mesh.frustumCulled = false;
      this.root.add(mesh); rec.signs = mesh; rec.signState = 1;
    }
  }

  /** Stadt: Detailnetze und Schilder einer fertigen Kachel nachfordern (der Worker baut nur diese). */
  _requestDetail(rec, priority) {
    const gen = this.generation;
    const handle = this.service.request({ ...rec.job, only: 'detail', shipDetail: true }, priority);
    rec.detailHandle = handle;
    handle.promise.then((result) => {
      const current = rec.detailHandle === handle;
      if (current) rec.detailHandle = null;
      if (!current || gen !== this.generation || rec.state === 'gone' || !rec.struct || rec.lite || !rec.dq) { result.signs?.image?.close?.(); return; }
      // Daten waren gerade nicht zu haben (Netz weg): nichts als "leer" vermerken, später noch einmal versuchen
      if (result.partial) { result.signs?.image?.close?.(); rec.detailFailedAt = performance.now(); return; }
      this._attachDetails(rec, result);
    }).catch((err) => {
      if (rec.detailHandle !== handle) return;
      rec.detailHandle = null;
      if (err?.message === 'cancelled') return;
      console.warn('[terra] Stadt-Details fehlgeschlagen', rec.key, err);
      rec.detailFailedAt = performance.now();
    });
  }

  _disposeFar(rec) {
    rec.handle?.cancel();
    disposeMesh(rec.mesh);
    rec.mesh = null;
    this.collision.removeFar(rec.key); this.labels.removeFar(rec.key);
    rec.state = 'gone';
  }

  _requestNear(rec, lite, priority) {
    const z = CONFIG.world.nearZoom, tier = this.engine.tier, gen = this.generation;
    // Stadt: Details gleich mitliefern lassen, wenn die Kachel schon in Reichweite liegt (sonst später auf Abruf)
    const o = this.frame.tileOrigin(z, rec.x, rec.y), T = this.frame.tileSize(z);
    rec.box = [o.x, o.z, o.x + T, o.z + T];
    const f = this._focus, reach = (DETAIL_RANGE[tier.id] || 230) + DETAIL_FETCH;
    let wantDetail = false;
    if (!lite && tier.id !== 'low' && f) for (let q = 0; q < 4; q++) if (this._quarterDist(rec, q, f.x, f.z) < reach) wantDetail = true;
    const job = {
      kind: 'near', z, x: wrapX(rec.x, z), y: rec.y, ez: CONFIG.world.nearTerrainZoom,
      T: this.frame.tileSize(z), lat: this.frame.lat0, lon: this.frame.lon0, lang: this.lang, season: this.seasonOverride ?? seasonAt(this.frame.lat0),
      style: forcedStyle(),   // Prüfhilfe ?style=…: Baustil erzwingen (sonst null → aus Breite und Länge)
      streets: true, maxLamps: tier.lamps ? (tier.id === 'high' ? 320 : 200) : 0, detail: tier.id !== 'low', shipDetail: wantDetail, signAtlas: tier.id, props: (tier.props || 0) > 0,
      lite, gridN: tier.gridN, maskSize: tier.maskSize, colorSize: tier.colorSize, maxTrees: treeBudget(tier.id).perTile,
      classSize: groundClassSize(tier.id), imagery: this.imagery && groundClassSize(tier.id) ? { zNear: Math.min(z, this.imagery.maxZoom) } : null,
      lightmap: lite ? 0 : tier.light || 0,
      grass: tier.id === 'high',   // Grasbüschel: harte Flächen in der Klassenkarte vermerken (Stadt-Details heißen 'detail')
    };
    if (!lite) rec.job = job;
    const handle = this.service.request(job, priority);
    handle.promise.then((result) => {
      if (gen !== this.generation || rec.state === 'gone') { result.colorImage?.close?.(); result.maskImage?.close?.(); result.signs?.image?.close?.(); result.imageryImage?.close?.(); return; }
      if (result.partial && rec.ground && !result.lite) {
        // Wiederholung brachte nichts Besseres: die vorhandene Darstellung behalten
        result.colorImage?.close?.(); result.maskImage?.close?.(); result.signs?.image?.close?.(); result.imageryImage?.close?.();
        rec.upgrade = null; rec.failedAt = performance.now();
        return;
      }
      this.ready.push({ rec, result });
    }).catch((err) => {
      if (err?.message === 'cancelled') return;
      console.warn('[terra] Kachel fehlgeschlagen', rec.key, err);
      if (rec.state !== 'gone') { rec.state = rec.struct || rec.ground ? rec.state : 'failed'; rec.failedAt = performance.now(); }
    });
    return handle;
  }

  _finalizeNear(rec, result) {
    const z = CONFIG.world.nearZoom;
    const o = this.frame.tileOrigin(z, rec.x, rec.y);
    const tier = this.engine.tier;
    if (result.partial) { if (!rec.partial) this.failed++; rec.partial = true; rec.failedAt = performance.now(); } else rec.partial = false;

    if (!result.lite) {
      // Vorherige (leichte) Darstellung ersetzen
      this._disposeDetails(rec);
      disposeMesh(rec.struct); rec.struct = null;
      const colorTex = makeTexture(result.colorImage, THREE.SRGBColorSpace, this.engine.anisotropy);
      const maskTex = makeTexture(result.maskImage, THREE.NoColorSpace, this.engine.anisotropy);
      const classTex = result.classData ? makeClassTexture(result.classData, result.classSize) : null;
      if (classTex) {
        // Foto-Materialien erst jetzt holen – beim Landen, nie beim Start; bis dahin bleibt der Boden prozedural
        requestGroundLibrary(tier.id, this.engine.anisotropy, this.engine.renderer);
        setGroundSeason(this.seasonOverride ?? seasonAt(this.frame.lat0), this.frame.lat0);
      }
      if (result.classData) { rec.cls = { data: result.classData, size: result.classSize }; rec.gx = o.x; rec.gz = o.z; rec.gT = result.T; this._detailStamp++; }
      rec.ocean = result.ocean || null; if (rec.ocean) { rec.gx = o.x; rec.gz = o.z; rec.gT = result.T; }
      const imageryTex = result.imageryImage && classTex ? makeTexture(result.imageryImage, THREE.SRGBColorSpace, Math.min(4, this.engine.anisotropy)) : null;
      rec.lightTex?.dispose(); rec.lightTex = null; rec.light = null;
      if (result.lightData) {
        const t = rec.lightTex = new THREE.DataTexture(result.lightData, result.lightSize, result.lightSize, THREE.RGBAFormat, THREE.UnsignedByteType);
        t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(4, this.engine.anisotropy); t.needsUpdate = true;
        rec.light = { data: result.lightData, size: result.lightSize, x: o.x, z: o.z, T: result.T };
        this.lamps.addTile(rec.key, o.x, o.z, result.lampData);
      }
      const ground = new THREE.Mesh(terrainGeometry(result.terrain), createGroundMaterial(colorTex, maskTex, classTex, result.T, imageryTex, rec.lightTex));
      ground.position.set(o.x, 0, o.z);
      ground.receiveShadow = tier.shadows > 0;
      ground.matrixAutoUpdate = false; ground.updateMatrix();
      this.root.add(ground);
      rec.ground = ground;
      rec.reveal = 0;
      ground.material.userData.uniforms.uReveal.value = 0;
      this.collision.addTile(rec.key, o.x, o.z, result.T, result);
      this.labels.addNear(rec.key, o.x, o.z, result.labels);
      rec.registered = true;
      rec.lite = false;
    }
    if (result.struct) {
      // Stadt: Material kennt Kachelursprung (Musterlage) und Bezugssystem (Baustil der Region)
      const mesh = new THREE.Mesh(structGeometry(result.struct), createStructureMaterial({ engine: this.engine, frame: this.frame, origin: o, light: result.lite ? null : rec.lightTex, tileSize: result.T }));
      mesh.position.set(o.x, 0, o.z);
      mesh.matrixAutoUpdate = false; mesh.updateMatrix();
      mesh.receiveShadow = tier.shadows > 0 && !result.lite;
      mesh.castShadow = false; // erst nach dem Wachsen
      this.root.add(mesh);
      rec.struct = mesh;
      // Beim Ersetzen einer leichten Kachel nicht noch einmal wachsen lassen.
      rec.grow = rec.wasShown ? 1 : 0;
      mesh.material.userData.uniforms.uGrow.value = rec.grow;
      rec.wasShown = true;
      // Stadt-Details und Schilder: mitgeliefert, wenn die Kachel beim Anfordern schon in Reichweite lag –
      // sonst holt update() sie, sobald man näher kommt
      if (!result.lite && tier.id !== 'low') {
        rec.dq = [0, 0, 0, 0]; rec.signState = 0;
        if (result.detailShipped) this._attachDetails(rec, result);
      } else if (result.signs) result.signs.image?.close?.();
    } else if (result.signs) result.signs.image?.close?.();
    if (result.treeData) {
      if (rec.trees) { this.forest.removeTile(rec.key); disposeMesh(rec.trees); }
      this.forest.setSeason(this.seasonOverride ?? seasonAt(this.frame.lat0));
      const mesh = this.forest.addTile(rec.key, o.x, o.z, result.T, result.treeData, result.minH, result.maxH);
      mesh.receiveShadow = tier.shadows > 0;
      mesh.castShadow = false;
      mesh.material.userData.uniforms.uGrow.value = rec.grow;
      this.root.add(mesh);
      rec.trees = mesh;
      rec.treeList = result.treeData; rec.treeGrid = null; rec.tx = o.x; rec.tz = o.z;
    }
    if (result.streets) {
      const st = result.streets;
      disposeMesh(rec.marks); disposeMesh(rec.pools); rec.marks = rec.pools = null;
      if (st.marks) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(st.marks.pos, 3));
        g.setAttribute('aMark', new THREE.BufferAttribute(st.marks.uv, 2));
        g.setAttribute('color', new THREE.BufferAttribute(st.marks.col, 4, true));
        g.setIndex(new THREE.BufferAttribute(st.marks.idx, 1));
        // Markierungen liegen flach: Normale nach oben genügt
        const n = new Float32Array(st.marks.pos.length); for (let i = 1; i < n.length; i += 3) n[i] = 1;
        g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
        this._markMat ||= Object.assign(createMarkingMaterial(), { userData: { shared: true } });
        const mesh = new THREE.Mesh(g, this._markMat);
        mesh.position.set(o.x, 0, o.z); mesh.matrixAutoUpdate = false; mesh.updateMatrix();
        mesh.receiveShadow = tier.shadows > 0;
        mesh.renderOrder = 2;
        this.root.add(mesh); rec.marks = mesh;
      }
      if (st.pools) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(st.pools.pos, 3));
        g.setAttribute('uv', new THREE.BufferAttribute(st.pools.uv, 2));
        g.setIndex(new THREE.BufferAttribute(st.pools.idx, 1));
        this._poolMat ||= Object.assign(createPoolMaterial(), { userData: { shared: true } });
        const mesh = new THREE.Mesh(g, this._poolMat);
        mesh.position.set(o.x, 0, o.z); mesh.matrixAutoUpdate = false; mesh.updateMatrix();
        mesh.renderOrder = 3;
        this.root.add(mesh); rec.pools = mesh;
      }
      rec.roads = st.roads ? { ox: o.x, oz: o.z, ...st.roads } : null; // Stadt: Fahrspuren, Ampel-Haltepunkte
      this.roadsVersion = (this.roadsVersion || 0) + 1;
    }
    rec.state = 'ready';
    this.engine.requestShadowUpdate();
    bus.emit('tile:ready', { key: rec.key, lite: !!result.lite, buildings: result.buildings, trees: result.trees, sources: result.sources });
  }

  _finalizeFar(rec, result) {
    const z = CONFIG.world.farZoom;
    const o = this.frame.tileOrigin(z, rec.x, rec.y);
    const tex = makeTexture(result.colorImage, THREE.SRGBColorSpace, Math.min(4, this.engine.anisotropy));
    // Foto-Darstellung der Fernsicht: Klassen, Schummerung, optional das Luftbild
    const extra = result.classData ? {
      classTex: makeClassTexture(result.classData, result.classSize), reliefTex: makeClassTexture(result.reliefData, result.reliefSize), tileSize: result.T,
      imageryTex: result.imageryImage ? makeTexture(result.imageryImage, THREE.SRGBColorSpace, Math.min(4, this.engine.anisotropy)) : null,
    } : {};
    if (result.classData) { requestGroundLibrary(this.engine.tierId, this.engine.anisotropy, this.engine.renderer); setGroundSeason(this.seasonOverride ?? seasonAt(this.frame.lat0), this.frame.lat0); }
    const mesh = new THREE.Mesh(terrainGeometry(result.terrain), createFarMaterial(tex, extra));
    mesh.position.set(o.x, 0, o.z);
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    mesh.layers.set(LAYER_FAR);
    mesh.renderOrder = ORDER_FAR;
    mesh.frustumCulled = false;
    this.root.add(mesh);
    rec.mesh = mesh;
    rec.state = 'ready';
    if (result.partial) { this.failed++; rec.partial = true; rec.failedAt = performance.now(); }
    this.collision.addFar(rec.key, o.x, o.z, result.T, result.heights, result.N);
    this.labels.addFar(rec.key, o.x, o.z, result.labels);
    bus.emit('tile:ready', { key: rec.key, far: true, sources: result.sources });
  }

  /** @param {number} fx,fz Fokus in lokalen Metern */
  update(dt, fx, fz) {
    const zN = CONFIG.world.nearZoom, zF = CONFIG.world.farZoom, tier = this.engine.tier;
    const now = performance.now();
    // Stadt: Fokus merken (für die Detailnetze); aus großer Höhe sieht man sie nicht und holt sie nicht nach
    const agl = Math.max(0, this.engine.camera.position.y - this.collision.ground(fx, fz)) || 0, high = agl > DETAIL_CEILING;
    this._focus = { x: fx, z: fz, high };

    // ── Detail-Ringe
    const c = this.frame.tileAtLocal(fx, fz, zN, this._center);
    const fullR = tier.fullRing, R = fullR + tier.liteRing;
    const maxY = 2 ** zN - 1;
    for (let dy = -R; dy <= R; dy++) {
      for (let dx = -R; dx <= R; dx++) {
        const x = c.x + dx, y = c.y + dy;
        if (y < 0 || y > maxY) continue;
        const key = `${x}/${y}`;
        const ring = Math.max(Math.abs(dx), Math.abs(dy));
        const wantFull = ring <= fullR;
        const prio = Math.hypot(dx, dy) + (wantFull ? 0 : 6);
        let rec = this.near.get(key);
        if (!rec) {
          rec = { key, x, y, lite: !wantFull, state: 'loading', grow: 0, reveal: 0 };
          this.near.set(key, rec);
          rec.handle = this._requestNear(rec, !wantFull, prio);
        } else if (rec.state === 'failed' && now - rec.failedAt > 6000) {
          rec.state = 'loading';
          rec.handle = this._requestNear(rec, !wantFull, prio + 2);
        } else if (wantFull && rec.lite && !rec.upgrade && rec.state !== 'failed') {
          // leichte Kachel rückt in den inneren Ring → voll nachladen
          rec.upgrade = this._requestNear(rec, false, prio);
        } else if (rec.partial && rec.state === 'ready' && !rec.upgrade && !rec.lite && (rec.retries || 0) < 4
          && this.service.ioConfig.online !== false && navigator.onLine !== false && now - rec.failedAt > 20000 * 3 ** (rec.retries || 0)) {
          // unvollständig geladen (Netz war weg) → mit wachsendem Abstand erneut versuchen
          rec.retries = (rec.retries || 0) + 1;
          rec.upgrade = this._requestNear(rec, false, prio + 3);
        } else {
          rec.handle?.setPriority(prio);
        }
      }
    }
    for (const rec of this.near.values()) {
      if (Math.abs(rec.x - c.x) > R + 1 || Math.abs(rec.y - c.y) > R + 1) { this._disposeNear(rec); this.near.delete(rec.key); }
    }

    // ── Fernsicht-Ring
    const f = this.frame.tileAtLocal(fx, fz, zF, this._farCenter);
    const maxFY = 2 ** zF - 1;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = f.x + dx, y = f.y + dy;
        if (y < 0 || y > maxFY) continue;
        const key = `${x}/${y}`;
        let rec = this.far.get(key);
        if (rec && !(rec.state === 'failed' && now - rec.failedAt > 8000)) continue;
        rec = { key, x, y, state: 'loading' };
        this.far.set(key, rec);
        const gen = this.generation;
        const job = {
          kind: 'far', z: zF, x: wrapX(x, zF), y, T: this.frame.tileSize(zF), lang: this.lang, gridN: tier.farGrid, colorSize: tier.farColor,
          classSize: groundClassSize(tier.id),
          imagery: this.imagery && groundClassSize(tier.id) ? { zFar: Math.min(this.imagery.maxZoom, zF + (tier.id === 'high' ? 2 : 1)), sizeFar: tier.id === 'high' ? 1024 : 512 } : null,
        };
        rec.handle = this.service.request(job, dx === 0 && dy === 0 ? -1 : 3 + Math.hypot(dx, dy));
        rec.handle.promise.then((result) => {
          if (gen !== this.generation || rec.state === 'gone') { result.colorImage?.close?.(); result.imageryImage?.close?.(); return; }
          this.ready.push({ rec, result });
        }).catch((err) => {
          if (err?.message !== 'cancelled' && rec.state !== 'gone') { rec.state = 'failed'; rec.failedAt = performance.now(); }
        });
      }
    }
    for (const rec of this.far.values()) {
      if (Math.abs(rec.x - f.x) > 2 || Math.abs(rec.y - f.y) > 2) { this._disposeFar(rec); this.far.delete(rec.key); }
    }
    // Rand der Fernsicht: Abstand bis zur nächsten Ringkante
    const T = this.frame.tileSize(zF);
    const o = this.frame.tileOrigin(zF, f.x, f.y);
    const edge = Math.min(fx - (o.x - T), o.x + 2 * T - fx, fz - (o.z - T), o.z + 2 * T - fz);
    farRing.uRingCenter.value.set(fx, 0, fz);
    farRing.uRingFade.value.set(edge * 0.7, edge * 0.985);

    // ── höchstens eine fertige Kachel pro Bild auf die GPU bringen (nächste zuerst)
    if (this.ready.length) {
      let best = 0, bestD = Infinity;
      for (let i = 0; i < this.ready.length; i++) {
        const { rec, result } = this.ready[i];
        const d = result.kind === 'far' ? -1 : Math.hypot(rec.x - c.x, rec.y - c.y);
        if (d < bestD) { bestD = d; best = i; }
      }
      const { rec, result } = this.ready.splice(best, 1)[0];
      if (rec.state !== 'gone') {
        if (result.kind === 'far') this._finalizeFar(rec, result);
        else { if (!result.lite) rec.upgrade = null; this._finalizeNear(rec, result); }
      }
    }

    // ── Einblenden und Wachsen
    this.lamps.update(fx, fz, agl);
    updateGroundLibrary(dt);
    this.forest.update(dt, this.engine.camera);
    if (tier.id === 'high' && groundLib.state === 'ready') {
      const cam = this.engine.camera.position, g = this.collision.ground(cam.x, cam.z);
      this.detail ||= new GroundDetail({ root: this.root, sample: (x, z) => this._grassAt(x, z), ground: (x, z) => this.collision.ground(x, z), shadows: tier.shadows > 0 });
      this.detail.update(fx, fz, Number.isNaN(g) ? 999 : cam.y - g, this._detailStamp);
    }
    for (const rec of this.near.values()) {
      if (rec.ground && rec.reveal < 1) {
        rec.reveal = Math.min(1, rec.reveal + dt / 0.7);
        rec.ground.material.userData.uniforms.uReveal.value = rec.reveal;
      }
      if (rec.struct && rec.grow < 1) {
        rec.grow = Math.min(1, rec.grow + dt / 1.1);
        const t = 1 - rec.grow;
        const gv = 1 - t * t * t;
        rec.struct.material.userData.uniforms.uGrow.value = gv;
        if (rec.trees) rec.trees.material.userData.uniforms.uGrow.value = gv;
        if (rec.grow >= 1) {
          rec.struct.castShadow = this.engine.tier.shadows > 0 && !rec.lite;
          if (rec.trees) rec.trees.castShadow = this.engine.tier.shadows > 0 && this.engine.tierId === 'high';
          this.engine.requestShadowUpdate();
        }
      } else if (rec.trees && rec.grow >= 1 && rec.trees.material.userData.uniforms.uGrow.value < 1) {
        rec.trees.material.userData.uniforms.uGrow.value = 1;
      }
      if (rec.pools) rec.pools.visible = atmo.uNight.value > 0.03;
      // Stadt-Details je Kachelviertel: holen, wenn man sich nähert; freigeben, wenn man fort ist; zeichnen nur in der Nähe
      if (rec.dq && rec.struct && !rec.lite) {
        const range = DETAIL_RANGE[this.engine.tierId] || 230, far = boxDist(rec.box, fx, fz);
        let need = false;
        for (let q = 0; q < 4; q++) {
          const st = rec.dq[q];
          if (st === 2) continue;
          const dist = this._quarterDist(rec, q, fx, fz);
          if (st === 0) { if (!high && dist < range + DETAIL_FETCH) need = true; }
          else if (dist > range + DETAIL_DROP) {
            const k = rec.details ? rec.details.findIndex((d) => d.q === q) : -1;
            if (k >= 0) { const d = rec.details.splice(k, 1)[0]; d.mesh.parent?.remove(d.mesh); d.mesh.geometry.dispose(); }
            rec.dq[q] = 0;
          }
        }
        if (rec.signState === 0) { if (!high && far < SIGN_RANGE + DETAIL_FETCH) need = true; }
        else if (rec.signState === 1 && far > SIGN_RANGE + DETAIL_DROP) { disposeMesh(rec.signs); rec.signs = null; rec.signState = 0; }
        if (need && !rec.detailHandle && rec.state === 'ready' && !rec.upgrade && !(rec.detailFailedAt && now - rec.detailFailedAt < 20000)) this._requestDetail(rec, 0.8 + far / 2000);
        // Ausstattung: Instanzen erst in der Nähe anlegen und mit Abstand (Hysterese) wieder freigeben
        if (rec.propState === 1) {
          const reach = PROP_REACH * (this.engine.tier.props || 1);
          if (!rec.propOn && !high && far < reach) { this.props.addTile(rec.key, rec.box[0], rec.box[1], rec.box[2] - rec.box[0], rec.propData); rec.propOn = true; }
          else if (rec.propOn && far > reach + PROP_KEEP) this._dropProps(rec);
        }
        // gezeichnet wird nach dem Abstand zur Kamera: waagrecht zum Viertel, dazu ihre Höhe über Grund
        if (rec.signs) rec.signs.visible = Math.hypot(far, agl) < SIGN_RANGE;
        for (const d of rec.details || []) {
          const dx = Math.max(d.x0 - fx, 0, fx - d.x1), dz = Math.max(d.z0 - fz, 0, fz - d.z1), dist = Math.hypot(dx, dz, agl);
          d.mesh.visible = dist < range * (d.mesh.visible ? 1.14 : 1);
        }
      }
    }
  }

  /**
   * Worauf steht man hier? Für den Trittschall: 'hard' (Straße, Gehweg, Platz), 'path' (befestigter Weg durch Grünes),
   * 'grass', 'forest', 'earth', 'sand', 'rock' – oder null, solange die Kachel fehlt.
   */
  /** Entfernung zum Meer in Metern, aus den groben Meeresmasken der nahen Kacheln; Infinity, wenn keines in Sicht ist. */
  oceanDistance(x, z, max = 700) {
    let best = Infinity;
    for (const c of this.near.values()) {
      const m = c.ocean;
      if (!m || !c.gT) continue;
      const dx0 = Math.max(c.gx - x, 0, x - (c.gx + c.gT)), dz0 = Math.max(c.gz - z, 0, z - (c.gz + c.gT));
      if (Math.hypot(dx0, dz0) > Math.min(best, max)) continue;
      const n = 32, cell = c.gT / n;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        if (!m[j * n + i]) continue;
        const d = Math.hypot(c.gx + (i + 0.5) * cell - x, c.gz + (j + 0.5) * cell - z) - cell * 0.7;
        if (d < best) best = d;
      }
    }
    return Math.max(0, best);
  }

  surfaceAt(x, z) {
    let r = null;
    for (const c of this.near.values()) if (c.cls && x >= c.gx && z >= c.gz && x < c.gx + c.gT && z < c.gz + c.gT) { r = c; break; }
    if (!r) return null;
    const s = r.cls.size, d = r.cls.data;
    const at = (px, pz) => (Math.min(s - 1, Math.max(0, Math.floor(((pz - r.gz) / r.gT) * s))) * s + Math.min(s - 1, Math.max(0, Math.floor(((px - r.gx) / r.gT) * s)))) * 4;
    const i = at(x, z), kind = d[i + 3] >> 5, green = (j) => !(d[j + 3] & 16) && (d[j] > 150 || d[j + 1] > 150 || d[j + 2] > 150) && (d[j + 3] >> 5) < 5;
    if (d[i + 3] & 16 || kind >= 5) {
      // befestigt: ein Weg, wenn beiderseits Grünes liegt – sonst Stadtboden
      let n = 0;
      for (const [ox, oz] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) if (green(at(x + ox, z + oz))) n++;
      return n >= 2 ? 'path' : 'hard';
    }
    if (d[i + 2] > 150) return 'forest';
    if (d[i] > 150 || d[i + 1] > 150) return 'grass';
    return kind === 1 ? 'earth' : kind === 2 ? 'sand' : kind === 3 ? 'rock' : 'grass';
  }

  /** Höchster Baumwipfel im Umkreis r (absolute Höhe), sonst -Infinity – für alles, was von selbst fliegt. */
  treeTop(x, z, r = 3) {
    let rec = this._treeRec;
    if (!(rec?.treeList && x >= rec.tx && z >= rec.tz && x < rec.tx + rec.gT && z < rec.tz + rec.gT)) {
      rec = null;
      for (const c of this.near.values()) if (c.treeList && x >= c.tx && z >= c.tz && x < c.tx + c.gT && z < c.tz + c.gT) { rec = c; break; }
      this._treeRec = rec;
      if (!rec) return -Infinity;
    }
    const L = rec.treeList, S = 8, cell = 16;     // 8 Werte je Baum: x, y, z, Höhe, Kronenradius … (data/build/trees.js)
    if (!rec.treeGrid) {
      const m = rec.treeGrid = new Map();
      for (let i = 0; i < L.length; i += S) { const k = Math.floor(L[i] / cell) * 512 + Math.floor(L[i + 2] / cell), a = m.get(k); if (a) a.push(i); else m.set(k, [i]); }
    }
    const lx = x - rec.tx, lz = z - rec.tz, cx = Math.floor(lx / cell), cz = Math.floor(lz / cell);
    let top = -Infinity;
    for (let a = cx - 1; a <= cx + 1; a++) for (let b = cz - 1; b <= cz + 1; b++) {
      for (const i of rec.treeGrid.get(a * 512 + b) || []) { const y = L[i + 1] + L[i + 3]; if (y > top && Math.hypot(L[i] - lx, L[i + 2] - lz) < L[i + 4] + r) top = y; }
    }
    return top;
  }

  /** Für die Grasbüschel: 0 kein Gras, 1 Rasen, 2 Wiese – nur auf vollen Flächen, nie auf Befestigtem oder Wasser. */
  _grassAt(x, z) {
    let r = this._grassRec;
    if (!(r && x >= r.gx && z >= r.gz && x < r.gx + r.gT && z < r.gz + r.gT)) {
      r = null;
      for (const c of this.near.values()) if (c.cls && x >= c.gx && z >= c.gz && x < c.gx + c.gT && z < c.gz + c.gT) { r = c; break; }
      this._grassRec = r;
      if (!r) return 0;
    }
    const s = r.cls.size, d = r.cls.data;
    const i = (Math.min(s - 1, Math.floor(((z - r.gz) / r.gT) * s)) * s + Math.min(s - 1, Math.floor(((x - r.gx) / r.gT) * s))) * 4;
    if (d[i + 3] & 16) return 0;
    return d[i] > 242 ? 1 : d[i + 1] > 242 ? 2 : 0;   // nur volle Rasen- und Wiesenflächen (unkartiert liegt bei 235)
  }

  /** Anteil der Detailkacheln im inneren Ring, die fertig sind (0..1). */
  get progress() {
    let want = 0, have = 0;
    const R = this.engine.tier.fullRing;
    for (const rec of this.near.values()) {
      if (Math.abs(rec.x - this._center.x) <= R && Math.abs(rec.y - this._center.y) <= R) { want++; if (rec.ground) have++; }
    }
    return want ? have / want : 0;
  }

  get counts() {
    let buildings = 0;
    for (const rec of this.near.values()) if (rec.struct) buildings++;
    return { near: this.near.size, far: this.far.size, pending: this.service.backlog, withStructures: buildings };
  }
}
