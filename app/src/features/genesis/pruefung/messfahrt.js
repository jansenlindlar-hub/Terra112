// Die Messfahrt: immer derselbe Weg, und am Ende stehen Zahlen statt Eindrücke.
//
// Erst der kalte Start (wie lange bis alles steht, wie viele Ruckler beim Laden), dann die Prüffahrt (index.js) einmal von vorn bis
// hinten. Gemessen wird jedes Bild: Abstand zum vorigen, Rechenzeit in JavaScript, Grafikzeit, wo der Browser sie verrät, Zeichenbefehle
// und Dreiecke einschließlich Schatten. Der Dauerlauf wiederholt die Fahrt, bis die Zeit um ist, und schreibt jede Minute eine Zeile: Wird
// das Telefon warm, sieht man es dort. Das Ergebnis ist Text zum Kopieren.

import { DAUER } from './index.js';

const rang = (L, q) => (L.length ? L[Math.min(L.length - 1, Math.floor(q * L.length))] : 0), r1 = (x) => Math.round(x * 10) / 10;
/** Median, 95. und 99. Perzentil, längstes Bild, Anteil über 33,4 und über 50 ms */
export function kennzahlen(D) { const S = D.slice().sort((a, b) => a - b), s = D.reduce((a, b) => a + b, 0); return { bilder: D.length, median: r1(rang(S, 0.5)), p95: r1(rang(S, 0.95)), p99: r1(rang(S, 0.99)), max: r1(S.at(-1) || 0), fps: s ? r1((1000 * D.length) / s) : 0, ueber33: r1((100 * D.filter((x) => x > 33.4).length) / Math.max(1, D.length)), ueber50: D.filter((x) => x > 50).length }; }

export class Messfahrt {
  constructor(P) { this.P = P; this.app = P.app; this.laeuft = false; }
  /** Hört an jedem Bild mit */
  _an() {
    const { app } = this, r = app.engine.renderer, gl = r.getContext(), ext = gl.getExtension?.('EXT_disjoint_timer_query_webgl2'), alt = Object.getPrototypeOf(app)._tick, eigen = Object.prototype.hasOwnProperty.call(app, '_tick') ? app._tick : null, M = (this.M = { zeit: [], cpu: [], gpu: [], rufe: [], drei: [], skala: [] }), Q = []; this.auto = r.info.autoReset; r.info.autoReset = false; let letzt = 0;
    app._tick = (now) => { const a = performance.now(); r.info.reset(); let q = null; if (ext && Q.length < 4 && !gl.getQuery(ext.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) { q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); } try { (eigen || alt).call(app, now); } finally { if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); Q.push(q); } } if (r.info.render.calls) { if (letzt) M.zeit.push(now - letzt); letzt = now; M.cpu.push(performance.now() - a); M.rufe.push(r.info.render.calls); M.drei.push(r.info.render.triangles); } M.skala.push(app.engine.usePost ? app.engine.post?.scale || 1 : 1); while (Q.length && gl.getQueryParameter(Q[0], gl.QUERY_RESULT_AVAILABLE)) { const x = Q.shift(); if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) M.gpu.push(gl.getQueryParameter(x, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(x); } };
    this._aus = () => { if (eigen) app._tick = eigen; else delete app._tick; r.info.autoReset = this.auto; for (const x of Q) gl.deleteQuery(x); };
  }
  _leer() { for (const k of Object.keys(this.M)) this.M[k].length = 0; }
  _stand() { const { zeit, cpu, gpu, rufe, drei, skala } = this.M; return { bild: kennzahlen(zeit), cpu: kennzahlen(cpu), gpu: gpu.length > 20 ? kennzahlen(gpu) : null, rufe: kennzahlen(rufe), drei: kennzahlen(drei), skala: r1(rang(skala.slice().sort((a, b) => a - b), 0.5) * 100) }; }
  /** Netze auf der Karte in Megabyte, jedes Feld einmal gezählt */
  _netze() { const S = new Set(); let b = 0; this.app.engine.scene.traverse((o) => { const g = o.geometry; if (!g) return; for (const a of [...Object.values(g.attributes || {}), g.index]) { const x = a?.isInterleavedBufferAttribute ? a.data : a; if (x?.array && !S.has(x.array)) { S.add(x.array); b += x.array.byteLength; } } }); return r1(b / 1048576); }
  /**
   * @param {object} o { minuten: Dauer des Dauerlaufs, 0: eine Fahrt; kalt: vorher neu laden lassen; sagt(text): Zwischenstand }
   * @returns {Promise<object|null>} das Ergebnis; null: abgebrochen
   */
  async starte({ minuten = 0, sagt = null } = {}) {
    if (this.laeuft) return null; this.laeuft = true; this.halt = false; const { P, app } = this, t0 = performance.now(), warte = (ms) => new Promise((r) => setTimeout(r, ms)); this._an(); try {
      if (P.an) P.ende(); await P.hin(); const da = performance.now() - t0; P.halt = null; P.t = 0; await warte(6000); if (this.halt) return null; const kalt = { ...this._stand().bild, bis: Math.round(da) }; this._leer(); P.t = 0; const ende = performance.now() + (minuten ? minuten * 60000 : DAUER * 1000), M = [], alle = { zeit: [], cpu: [], gpu: [], rufe: [], drei: [], skala: [] }; let min = performance.now(); while (performance.now() < ende && !this.halt) { await warte(250); if (performance.now() - min > 60000) { const s = this._stand(); M.push({ ...s.bild, skala: s.skala }); for (const k of Object.keys(alle)) for (const x of this.M[k]) alle[k].push(x); this._leer(); min = performance.now(); sagt?.(M.length, M.at(-1)); } } if (this.halt) return null; for (const k of Object.keys(alle)) for (const x of this.M[k]) alle[k].push(x); this.M = alle; const e = app.engine, r = e.renderer;
      return (this.ergebnis = { v: 1, wann: new Date().toISOString().slice(0, 16), stand: globalThis.__stand || '', geraet: navigator.userAgent.replace(/^Mozilla\/5\.0 /, '').slice(0, 120), schirm: `${innerWidth}×${innerHeight} @${devicePixelRatio}`, bild: `${r.domElement.width}×${r.domElement.height}`, stufe: e.level, kalt, ...{ fahrt: this._stand() }, minuten: M, netze: this._netze(), geometrien: r.info.memory.geometries, texturen: r.info.memory.textures });
    } finally { this._aus(); this.laeuft = false; P.ende?.(); }
  }
  ab() { this.halt = true; }
  /** Zum Kopieren */
  static text(E, de = true) {
    if (!E) return ''; const z = (n, k) => `${n}: ${k.median} / ${k.p95} / ${k.p99}`, f = E.fahrt, L = [`TERRA ${de ? 'Messfahrt Kalkküste' : 'Chalk Coast benchmark'} · ${E.wann}`, E.geraet, `${E.schirm} · ${de ? 'Bild' : 'buffer'} ${E.bild} · ${de ? 'Stufe' : 'level'} ${E.stufe} · ${de ? 'Auflösung' : 'scale'} ${f.skala} %`, `${de ? 'Kalter Start' : 'Cold start'}: ${r1(E.kalt.bis / 1000)} s, ${E.kalt.ueber50} ${de ? 'Bilder über 50 ms, längstes' : 'frames over 50 ms, longest'} ${E.kalt.max} ms`, `${de ? 'Bilder je Sekunde' : 'Frames per second'}: ${f.bild.fps}`, `${de ? 'Alles in Millisekunden: Median / 95 % / 99 %' : 'In milliseconds: median / 95 % / 99 %'}`, z(de ? 'Bildabstand' : 'Frame time', f.bild), z(de ? 'Rechenzeit' : 'CPU', f.cpu), f.gpu ? z(de ? 'Grafikzeit' : 'GPU', f.gpu) : `${de ? 'Grafikzeit: verrät dieser Browser nicht' : 'GPU time: not available in this browser'}`, `${de ? 'Zeichenbefehle mit Schatten' : 'Draw calls with shadows'}: ${f.rufe.median} / ${f.rufe.p95} / ${f.rufe.p99}`, `${de ? 'Dreiecke mit Schatten' : 'Triangles with shadows'}: ${Math.round(f.drei.median / 1000)}k / ${Math.round(f.drei.p95 / 1000)}k / ${Math.round(f.drei.p99 / 1000)}k`, `${de ? 'Netze' : 'Meshes'}: ${E.netze} MB, ${E.geometrien} · ${de ? 'Texturen' : 'textures'}: ${E.texturen}`, `${de ? 'Bilder über 33 ms' : 'Frames over 33 ms'}: ${f.bild.ueber33} %, ${de ? 'über 50 ms' : 'over 50 ms'}: ${f.bild.ueber50}`]; if (E.minuten.length > 1) L.push(de ? 'Dauerlauf, je Minute (Bilder je Sekunde, 95 %, Auflösung):' : 'Endurance, per minute (fps, 95 %, scale):', ...E.minuten.map((m, i) => `${i + 1}: ${m.fps}, ${m.p95} ms, ${m.skala} %`)); return L.join('\n');
  }
}
