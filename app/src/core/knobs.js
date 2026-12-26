// Schrauben: alles, was sich an der Darstellung im laufenden Betrieb verstellen lässt, an einer Stelle.
//
// Bisher regelte TERRA nur die Auflösung (core/quality.js). Hier liegen auch Wolken, Schatten, Kontaktschatten, Spiegelung,
// Bäume, Bewuchs, Autos und Menschen – mit Grenzen, Vorgabe und einer Schätzung, wie viel sie zum Bild beitragen. Gedreht
// werden sie von GENESIS (src/evolve/steer.js), der auf dem Gerät lernt, was jede davon kostet; ohne ihn bleiben sie stehen.
//
// weight: Beitrag zum Bild (negativ: kleiner ist schöner) · smooth: darf im laufenden Bild gleiten, ohne dass etwas springt
// oder neu übersetzt wird · cost: wen es belastet · erst: bis zu diesem Anteil fällt sie, bevor die übrigen nachgeben (core/quality.js · ZUERST)

import { BEWUCHS, ZUERST } from './quality.js';

export class Knobs {
  constructor(app) { this.app = app; this._list = null; this._sig = ''; }

  _make() {
    const app = this.app, e = app.engine, T = e.tier, G = e.governor, L = [], add = (id, o, get, set) => L.push({ id, kind: 'render', erst: ZUERST[id], ...o, get, set });
    if (G.temporal) add('inner', { type: 'float', min: G.min, max: G.max, step: 0.02, def: G.max, weight: 0.34, smooth: true, cost: 'gpu' }, () => G.ratio, (v) => { G.ratio = v; e.post.setScale(v / G.out); });
    if (T.clouds && e.clouds) {
      const o = e.clouds.options, C = T.clouds;
      add('clouds.steps', { type: 'int', min: 14, max: Math.round(C.steps * 1.35), step: 2, def: C.steps, weight: 0.10, smooth: true, cost: 'gpu' }, () => o.steps, (v) => { o.steps = v; });
      add('clouds.light', { type: 'int', min: 2, max: C.light + 1, step: 1, def: C.light, weight: 0.04, smooth: true, cost: 'gpu' }, () => o.light, (v) => { o.light = v; });
      add('clouds.scale', { type: 'float', min: 0.22, max: Math.min(0.5, C.scale * 1.3), step: 0.04, def: C.scale, weight: 0.08, smooth: false, cost: 'gpu' }, () => o.scale, (v) => { o.scale = v; });
    }
    if (e.usePost && T.ssao) add('ao', { type: 'int', min: 4, max: 12, step: 2, def: T.aoSamples || 8, weight: 0.05, smooth: false, cost: 'gpu' }, () => e.post.m.ssao.defines.AO_N, (v) => e.post.setAoSamples(v));
    if (e.usePost && T.ssr) add('ssr', { type: 'int', min: 8, max: 26, step: 2, def: T.ssr, weight: 0.05, smooth: false, cost: 'gpu' }, () => e.post.m.ssr.defines.SSR_N, (v) => e.post.setSsrSteps(v));
    if (T.shadows) add('shadow.every', { type: 'int', min: 1, max: 4, step: 1, def: e.tierId === 'high' ? 1 : 2, weight: -0.05, smooth: true, cost: 'gpu' }, () => e.shadowEvery || (e.tierId === 'high' ? 1 : 2), (v) => { e.shadowEvery = v; });
    add('trees.near', { type: 'float', min: 0.45, max: 1.5, step: 0.05, def: 1, weight: 0.08, smooth: true, cost: 'gpu' }, () => e.treeReach ?? 1, (v) => { e.treeReach = v; });
    add('flora', { type: 'float', min: 0.5, max: 1.6, step: 0.05, def: BEWUCHS[e.level], weight: 0.09, smooth: true, cost: 'gpu' }, () => e.floraReach ?? BEWUCHS[e.level], (v) => { e.floraReach = v; });
    if (T.cars) add('cars', { type: 'int', min: Math.round(T.cars * 0.3), max: Math.round(T.cars * 1.4), step: 4, def: T.cars, weight: 0.05, smooth: false, cost: 'cpu' }, () => app.traffic?.count ?? T.cars, (v) => app.traffic?.setCount(v));
    if (T.people) add('people', { type: 'int', min: Math.max(2, Math.round(T.people * 0.4)), max: Math.round(T.people * 1.5), step: 1, def: T.people, weight: 0.06, smooth: false, cost: 'cpu' }, () => app.people?.count ?? T.people, (v) => app.people?.setCount(v));
    return L;
  }

  _all() { const e = this.app.engine, s = `${e.level}|${e.usePost}|${e.governor.max}|${e.governor.min}`; if (s !== this._sig) { this._sig = s; this._list = this._make(); } return this._list; }
  list() { return this._all().map((k) => ({ id: k.id, kind: k.kind, type: k.type, min: k.min, max: k.max, step: k.step, def: k.def, weight: k.weight, smooth: k.smooth, cost: k.cost, erst: k.erst, value: k.get() })); }
  get(id) { return this._all().find((k) => k.id === id)?.get(); }
  set(id, v) { const k = this._all().find((x) => x.id === id); if (!k || !Number.isFinite(v)) return false; k.set(Math.min(k.max, Math.max(k.min, v))); return true; }
}
