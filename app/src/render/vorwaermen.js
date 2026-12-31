// Vorwärmen: macht die Welt bereit, solange der Auftakt den Schirm füllt (auftakt/funke.js).
//
// Was hinter dem Vorhang entsteht, sieht niemand. Funke und Welt teilen sich aber die Grafikkarte, und dort läuft alles
// hintereinander: Ein einziges Bild, das dreißig Schattierer auf einmal braucht, hielte den Funken sekundenlang an. Deshalb geht
// es hier in kleinen Schritten: einen Schattierer übersetzen, warten, bis die Karte damit fertig ist, kurz Luft lassen, den
// nächsten. Danach wird mit jedem einmal gezeichnet, auf vier Bildpunkte, damit auch der Treiber ihn kennt. Geht das Licht auf,
// ist alles da, und die Welt wird wieder ganz normal gezeichnet (engine.js). Was man gleich sehen wird, kommt zuerst dran; reicht die
// Zeit auf einem langsamen Gerät nicht für alles, folgt der Rest nebenher, bevor er gebraucht wird (nachzug).

import * as THREE from '../../vendor/three.min.js';

/**
 * Dasselbe im Kleinen, wenn die Welt schon läuft: übersetzt die Schattierer eines Netzes nebenher, mit denselben Lichtern und demselben Ziel wie später im
 * Bild. Taucht es dann zum ersten Mal auf, stockt nichts. @param {import('./engine.js').Engine} e @param {THREE.Object3D} G
 * @returns {Promise<void>|null} fertig übersetzt; null: hier gibt es keine Grafikkarte
 */
export const voraus = (e, G) => (e?.renderer?.compileAsync && e.camera && e.scene ? uebersetze(e, G) : null);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function uebersetze(e, G) {
  // Erst wenn feststeht, wie die Schattierer dieser Welt aussehen: Ohne Umgebungslicht entstünde einer, den nie jemand braucht. Hinter dem Vorhang ist der Vorwärmer am Werk
  for (let i = 0; i < 300 && (e.vor || (e.tier?.ibl && !e.scene.environment)); i++) await pause(100); const r = e.renderer, war = r.getRenderTarget();
  try { if (e.usePost && e.post?.scene) r.setRenderTarget(e.post.scene); const f = r.compileAsync(G, e.camera, e.scene); r.setRenderTarget(war); await f; } catch (err) { r.setRenderTarget(war); console.info('[terra] Schattierer im Voraus:', err?.message || err); }
}

/** Was hinter dem Vorhang nicht mehr drankam, eines nach dem anderen */
export async function nachzug(e, L) { for (const o of L) { let q = o; while (q.parent) q = q.parent; if (q !== e.scene || e.contextLost) continue; await voraus(e, o); await pause(90); } }

const LAGE = 31;            // eigene Ebene: Nur was gerade an der Reihe ist, wird gezeichnet
const LUFT = 22;            // ms Ruhe nach einem Schritt, der die Karte länger beschäftigt hat: Zeit für ein, zwei Bilder des Funkens
const HOCH = 1.5e6;         // so viele Bytes Netz gehen höchstens in einem Schritt hinauf

export class Vorwaermer {
  /** @param {import('./engine.js').Engine} engine */
  constructor(engine) {
    this.e = engine; this.arten = new WeakMap(); this.da = new WeakSet(); this.kennt = new Set(); this.roh = []; this.reif = []; this.hoch = []; this.licht = []; this.zaun = null; this.frei = 0; this.suche = 0; this.ruhe = 0; this.umwelt = 0; this.schritte = 0;
    // Zum Übersetzen genügen die Lichter der Szene; so läuft nicht für jeden Stoff die ganze Szene durch
    this.wo = Object.create(engine.scene); this.wo.traverseVisible = (f) => this.licht.forEach(f);
  }

  /** Sind alle Schattierer bereit, die die Szene gerade braucht? */
  get fertig() { return this.ruhe >= 2 && this.umwelt >= 3 && !this.roh.length && !this.reif.length; }

  /** Ein kleiner Schritt; an Stelle eines Bildes aufrufen */
  schritt(p) {
    const r = this.e.renderer, gl = r.getContext(), jetzt = performance.now(); if (jetzt < this.frei) return;
    if (this.zaun) { if (gl.getSyncParameter(this.zaun, gl.SYNC_STATUS) !== gl.SIGNALED && jetzt - this.seit < 4000) return; gl.deleteSync(this.zaun); this.zaun = null; if (jetzt - this.seit > 20) { this.frei = jetzt + LUFT; return; } }
    try { if (!this._tu(p, jetzt)) return; } catch (err) { console.info('[terra] Vorwärmen:', err?.message || err); }
    this.schritte++; this.seit = jetzt; this.zaun = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
  }

  /** @returns {boolean} hatte die Grafikkarte etwas zu tun? */
  _tu(p, jetzt) {
    const e = this.e;
    if (!this.paesse) { this.paesse = true; if (e.usePost) { e.post._resize(); for (const [k, m] of Object.entries(e.post.m)) this.roh.push({ m, von: e.post, ziel: () => (k === 'comp' ? null : e.post.mips[0]?.down || e.post.scene) }); } return true; }
    if (!this.wolken && e.usePost && e.clouds?.enabled && e.clouds.ready) { this.wolken = true; const c = e.clouds; c._targets(e.post.w, e.post.h); for (const k of ['march', 'resolve', 'shadow']) this.roh.push({ m: c.m[k], von: c, ziel: () => (k === 'shadow' ? e.post.mips[0]?.down : c.cur) }); }
    // Das Umgebungslicht zuerst, denn davon hängt ab, wie die Schattierer der Welt aussehen. Aufgenommen wird es noch nicht: Es ist
    // die teuerste Rechnung von allen, und wenn der Vorhang aufgeht, braucht es ohnehin den richtigen Himmel. Bis dahin genügt ein leeres
    if (!e.tier.ibl) this.umwelt = 3; else if (this.umwelt < 3) return this._umwelt();
    if (jetzt > this.suche) { this.suche = jetzt + 280; const n = this._such(); this.ruhe = n ? 0 : this.ruhe + 1; }
    const i = this.reif.findIndex((x) => jetzt - x.seit > 3000 || x.prog.every((q) => q.isReady())); if (i >= 0) { this._zeichne(this.reif.splice(i, 1)[0], p); return true; }
    if (this.roh.length) return this.reif.length < 4 && this._uebersetze(jetzt); if (this.reif.length || !this.hoch.length) return false;
    let b = 0; const L = []; while (this.hoch.length && L.length < 24 && b < HOCH) { const o = this.hoch.shift(); L.push(o); b += groesse(o.geometry); } this._netze(L, p, false); return true;
  }

  _umwelt() {
    const e = this.e, r = e.renderer, S = e.sky.envScene; if (e.envTarget) { this.umwelt = 3; return false; }
    if (this.umwelt === 0) { this.umwelt = 1; this.himmel = this._programme(() => r.compile(S, e.camera, S), e.usePost ? e.post.scene : null); return true; }
    if (this.umwelt === 1) { if (!this.himmel.every((q) => q.isReady())) return false; this.umwelt = 2; e.pmrem.fromScene(new THREE.Scene(), 0, 1, 400, { size: 64 }).dispose(); return true; }
    this.umwelt = 3; e.pmrem._setSize(e.envSize); e.envTarget = e.pmrem._allocateTarget(); e.scene.environment = e.envTarget.texture; return false;
  }

  /** Was ist neu in der Szene? Auch was noch unsichtbar bereitsteht (Arten, die erst im Flug auftauchen), braucht seinen Schattierer */
  _such() {
    let n = 0; this.licht = []; this.e.scene.traverseVisible((o) => { if (o.isLight) { this.licht.push(o); o.layers.enable(LAGE); } });
    this.e.scene.traverse((o) => {
      if (this.da.has(o) || !o.material || !(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; this.da.add(o); const art = artVon(o); let neu = false;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) { let S = this.arten.get(m); if (!S) this.arten.set(m, (S = new Set())); if (!S.has(art)) { S.add(art); neu = true; } }
      if (neu) { this.roh.push({ o, da: sichtbar(o) ? 1 : 0 }); n++; } else if (o.visible) this.hoch.push(o);
    }); if (n) this.roh.sort((a, b) => (a.m ? 0 : 2 - a.da) - (b.m ? 0 : 2 - b.da)); return n;          // erst die Durchgänge der Nachbearbeitung, dann was man sieht, dann der Rest
  }

  /** @returns {object[]} die Schattierer, die f braucht, übersetzt für dieses Ziel */
  _programme(f, ziel) { const r = this.e.renderer, war = r.getRenderTarget(); r.setRenderTarget(ziel); try { return [...f()].map((m) => r.properties.get(m).currentProgram).filter(Boolean); } finally { r.setRenderTarget(war); } }

  /** Übersetzt, bis wirklich ein neuer Schattierer entstanden ist – die meisten Stoffe teilen sich einen. @returns {boolean} ist einer entstanden? */
  _uebersetze(jetzt) {
    const e = this.e, r = e.renderer, P = r.info.programs, n = P.length;
    while (this.roh.length && P.length === n && performance.now() - jetzt < 5) {
      const x = this.roh.shift(), o = x.o || new THREE.Mesh(e.post.tri.geometry, x.m); x.seit = jetzt; x.prog = this._programme(() => r.compile({ traverse: (g) => g(o), traverseVisible() {} }, x.o ? e.camera : x.von.cam, x.o ? this.wo : x.von.tri), x.o ? (e.usePost ? e.post.scene : null) : x.ziel());
      const M = [].concat(o.material)[0], key = `${x.prog.map((q) => q.id)}|${M.blending}|${M.transparent}|${x.o ? artVon(o) : 'p'}`; if (!this.kennt.has(key)) { this.kennt.add(key); this.reif.push(x); } else if (x.o?.visible) this.hoch.push(x.o);
    }
    return P.length > n;
  }

  _zeichne(x, p) {
    if (x.o) { this._netze([x.o], p, true); return; }
    const r = this.e.renderer, z = x.ziel(); if (z) klein(z, () => x.von._draw(x.m, z)); else { r.setScissor(0, 0, 2, 2); r.setScissorTest(true); x.von._draw(x.m, null); r.setScissorTest(false); } r.setRenderTarget(null);
  }

  /** Zeichnet genau diese Netze auf vier Bildpunkte. ganz: auch wenn sie noch unsichtbar sind oder nicht im Blick liegen, und einmal in die Schattenkarte */
  _netze(L, p, ganz) {
    const e = this.e, r = e.renderer, cam = e.camera, maske = cam.layers.mask, war = L.map((o) => o.frustumCulled), z = e.usePost ? e.post.scene : null, S = r.shadowMap, schatten = ganz && S.enabled && e.sunLight.castShadow && L.some((o) => o.castShadow), zu = [], leer = [];
    for (const o of L) { o.layers.enable(LAGE); if (!ganz) continue; o.frustumCulled = false; if (o.isInstancedMesh && !o.count) { leer.push(o); o.count = 1; } for (let q = o; q; q = q.parent) if (!q.visible) { q.visible = true; zu.push(q); } }
    cam.layers.set(LAGE); if (schatten) { e._updateShadow(p.focus, p.lightDir, p.shadowExtent ?? 260); e.sunLight.shadow.needsUpdate = S.needsUpdate = true; }
    try { if (z) { r.setRenderTarget(z); klein(z, () => r.render(e.scene, cam)); r.setRenderTarget(null); } else { r.setRenderTarget(null); r.setScissor(0, 0, 2, 2); r.setScissorTest(true); r.render(e.scene, cam); r.setScissorTest(false); } }
    finally { cam.layers.mask = maske; L.forEach((o, i) => { o.layers.disable(LAGE); o.frustumCulled = war[i]; }); for (const q of zu) q.visible = false; for (const o of leer) o.count = 0; }
  }

  /** @returns {THREE.Object3D[]} wofür die Zeit nicht mehr reichte */
  ende() { const L = this.roh.map((x) => x.o).filter(Boolean); if (this.zaun) this.e.renderer.getContext().deleteSync(this.zaun); this.zaun = null; this.roh = []; this.reif = []; this.hoch = []; return L; }
}

const sichtbar = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
/** Was außer dem Stoff noch bestimmt, welcher Schattierer gebraucht wird */
const artVon = (o) => (o.isInstancedMesh ? 1 : 0) | (o.instanceColor ? 2 : 0) | (o.isSkinnedMesh ? 4 : 0) | (o.receiveShadow ? 8 : 0) | (o.geometry?.morphAttributes?.position ? 16 : 0) | (o.castShadow ? 32 : 0);
const groesse = (g) => { let b = 0; for (const k in g?.attributes || {}) b += g.attributes[k].array?.byteLength || 0; return b + (g?.index?.array?.byteLength || 0); };
/** Zeichnet in ein Ziel, aber nur vier Bildpunkte davon */
function klein(z, f) { const s = z.scissor.clone(), t = z.scissorTest; z.scissor.set(0, 0, 2, 2); z.scissorTest = true; try { f(); } finally { z.scissor.copy(s); z.scissorTest = t; } }
