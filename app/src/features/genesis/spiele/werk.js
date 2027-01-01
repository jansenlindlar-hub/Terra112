// Der Rechenfaden der Spiele: Hier entwirft GENESIS Strecken und denkt sich Spiele aus, während das Bild ungestört weiterläuft.
// Gibt es keinen Rechenfaden, rechnet dieselbe Funktion (arbeit) in Häppchen neben dem Bild; dann dauert es länger.

import { Ruhe, schlaefer } from '../../../core/faeden.js';
import { Raster, Bahn } from './bahn.js';
import { entwirf, suche } from './strecke.js';
import { sucheRinge } from './ringbahn.js';
import { Stand } from './brett.js';
import { Denker } from './denker.js';

const gitter = (g) => new Raster(g.x, g.z, g.halb, g.d, g.H);

/** Ein Auftrag als Generator; zuletzt kommt das Ergebnis als return. m.art: 'strecke' | 'ringe' | 'uebe' | 'erfinde' | 'nachbau' */
export function* arbeit(m, module = null) {
  if (m.art === 'strecke') {
    const o = { G: gitter(m.G), haeuser: m.haeuser, mitte: m.mitte, platz: m.platz, meer: m.meer, seed: m.seed, versuche: m.versuche, gut: m.gut };
    if (m.saat) { const B = entwirf({ ...o, seed: m.saat }); if (B) { B.mass = { ...B.mass, probiert: m.probiert || 0 }; return { bahn: B.alsText(), saat: m.saat }; } yield; }
    const it = suche(o); let r; do { r = it.next(); if (!r.done) yield; } while (!r.done); return r.value ? { bahn: r.value.alsText(), saat: r.value.seed } : { bahn: null, gruende: suche.gruende };
  }
  if (m.art === 'ringe') { if (m.saat) return { saat: m.saat, note: 0 }; const G = gitter(m.G), it = sucheRinge({ ...m, h: (x, z) => G.h(x, z) }); let r; do { r = it.next(); if (!r.done) yield; } while (!r.done); return r.value ? { saat: r.value.seed, note: r.value.note, m: r.value.M } : null; }
  if (m.art === 'uebe') { const D = new Denker(m.d); let narbe = false; if (m.Z) { const Z = m.Z.map((q) => ({ P: Stand.ausText(q.P), feld: q.feld, atem: q.atem })); D.lerne(Z, m.sieger, 0.06); D.n++; yield; if (m.verlor) narbe = D.narbe(Z, m.seite); yield; } const it = D.uebe(m.partien, m.seed); while (!it.next().done) yield; return { d: D.zustand(), narbe }; }       // der Gegner am Brett denkt über die letzte Partie nach und spielt dann gegen sich selbst
  if (module?.[m.art]) return yield* module[m.art](m); return null;
}
export { Bahn };

if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) {
  const L = []; let dran = false, module = null; const lade = import('./erfinder.js').then((e) => { module = e.arbeiten; }).catch(() => {});
  const lauf = async () => { if (dran) return; dran = true; await lade; while (L.length) { const m = L.shift(); let r = null; try { const it = arbeit(m, module); let q, t0 = performance.now(); do { q = it.next(); if (performance.now() - t0 > 60) { await new Promise((f) => setTimeout(f, m.ruhig ? 25 : 2)); t0 = performance.now(); } } while (!q.done); r = q.value; } catch (e) { r = { fehler: String(e?.message || e).slice(0, 160) }; } postMessage({ id: m.id, r }); } dran = false; }; onmessage = ({ data }) => { if (data.vor) L.unshift(data); else L.push(data); lauf(); };
}

/** Auftraggeber im Bildfaden. frag(m) → Promise mit dem Ergebnis */
export class Werk {
  constructor() { this.nr = 0; this.W = new Map(); this.offen = []; this.w = null; const ende = () => { if (this.w && !this.W.size) { this.w.terminate(); this.w = null; } }; this.ruhe = new Ruhe(ende); schlaefer(ende); }
  _faden() { if (this.w !== null) return this.w; try { const w = (this.w = typeof Worker === 'undefined' ? false : new Worker(new URL('./werk.js', import.meta.url), { type: 'module', name: 'spiele' })); if (w) { w.onmessage = ({ data }) => { const f = this.W.get(data.id); this.W.delete(data.id); if (data.r?.fehler) console.info('[terra] Spielwerk:', data.r.fehler); f?.(data.r); if (!this.W.size) this.ruhe.an(); }; w.onerror = (e) => { e.preventDefault?.(); console.info('[terra] Spielwerk ohne Faden:', e.message || ''); w.terminate(); this.w = false; for (const [id, f] of this.W) { const m = this.gesandt?.get(id); if (m) this.offen.push({ m, f }); } this.W.clear(); }; } } catch { this.w = false; } return this.w; }
  frag(m) { const id = ++this.nr, q = { ...m, id }, w = this._faden(); return new Promise((ja) => { if (w) { this.ruhe.halt(); this.W.set(id, ja); (this.gesandt ||= new Map()).set(id, q); if (this.gesandt.size > 12) this.gesandt.delete(this.gesandt.keys().next().value); w.postMessage(q); } else this.offen.push({ m: q, f: ja }); }); }
  /** Ohne Rechenfaden: ein Häppchen je Bild */
  async frame() { if (!this.offen.length || this.laeuft) return; const o = this.offen[0]; if (!o.it) { this.laeuft = true; try { this.module ||= (await import('./erfinder.js')).arbeiten; } catch { this.module = {}; } o.it = arbeit(o.m, this.module); this.laeuft = false; } let r; try { r = o.it.next(); } catch { r = { done: true, value: null }; } if (r.done) { this.offen.shift(); o.f(r.value); } }
  weg() { this.ruhe.halt(); this.w?.terminate?.(); this.w = null; this.W.clear(); this.offen.length = 0; }
}
