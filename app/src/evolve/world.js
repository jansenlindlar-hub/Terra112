// Die eigene Welt: was GENESIS bis jetzt geschaffen hat, als Daten – und als snapshot() für die Darstellung.
//
// Gespeichert werden nur Programme (Text), Zahlen und Namen. Netze, Höhen und Klänge entstehen daraus jedes Mal neu und
// immer gleich; so passt eine ganze Welt in wenige Zehntausend Zeichen.
//
// Einheiten: Meter; Winkel in Grad; Farben linear 0…1 (Netzfarben 0…255, ebenfalls linear); Steigung als Höhe je Strecke
// (1 = 45°); puls in Schlägen je Minute; skala in Halbtönen über dem Grundton.

import { parse, toText, canon } from './lang.js';
import { Library, makeName } from './library.js';
import { WUCHS, LIMITS, grow, mesh as growMesh } from './domains/form.js';
import { KOERPER, build } from './domains/koerper.js';
import { LAND, BODEN, AMP, frameLand, frameGround, landJS, landGLSL, bodenGLSL, landContract, bodenContract, moisture, LAND_GERM, BODEN_GERM } from './domains/land.js';
import { WESEN, creature } from './domains/wesen.js';
import { KLANG, KLANG_GERM, render, role } from './domains/klang.js';
import { HEIMAT, heimatGerm, habitatJS } from './domains/heimat.js';

export const FORM_GERM = `lang = g < 0.1 ? 0.8 : 0.4
dick = 0.22 - 0.16 * s
neig = 0.2 * r
dreh = 0
licht = 0.2
zweig = 0
wink = 0.4
laub = 0.4
breit = 0.4
woelb = 0.2
kante = 0
bluet = 0
ton = 0.36
hell = 0.4 + 0.2 * s
satt = 0.5
glut = 0
hoch = 0.45
stamm = 0
stell = 0.528
zack = 0.3
spitz = 0.5
kelch = 0.3`;
const SIG = { form: WUCHS, koerper: KOERPER, wesen: WESEN };
const num = (x, a, b, d) => { x = Number(x); return Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d; };
const feat = (f) => (Array.isArray(f) && f.length ? f.slice(0, 16).map((x) => num(x, -99, 99, 0)) : null);
const words = (s, n = 200) => String(s ?? '').replace(/[<>&"`]/g, '').slice(0, n);
export const cap = (s) => s[0].toUpperCase() + s.slice(1);

/** Netze einer Art in voller und ferner Fassung. mass: Größe, die der Direktor ihr gegeben hat. */
export function speciesMesh(prog, dom, seed, budget, mass = 1) {
  const m = dom === 'form' ? (() => { const w = grow(prog, seed); return { ...growMesh(w, budget), height: w.height, radius: w.radius, glow: w.glow, w }; })() : dom === 'wesen' ? creature(prog, seed, budget) : build(prog, seed, budget);
  if (mass !== 1) for (let i = 0; i < m.position.length; i++) m.position[i] *= mass;
  m.height *= mass; m.radius *= mass;
  return m;
}

export class OwnWorld {
  /** @param {object|null} state gespeicherter Stand; Ungültiges darin entfällt einzeln, nie die ganze Welt */
  constructor(state = null, lib = null) {
    this.handlers = new Set(); this._snap = null; this._mesh = new Map();
    this.lib = lib || Library.fromJSON(state?.lib);
    this.load(state || {});
  }

  /** Übernimmt einen Stand. Arten mit unverändertem Quelltext werden behalten – samt Netzen –, damit das Bild nicht stockt. */
  load(s) {
    if (this.arten && s.lib) this.lib = Library.fromJSON(s.lib);
    const old = new Map((this.arten || []).map((a) => [`${a.id}|${a.src}`, a]));
    const lib = this.lib, prog = (text, sig, germ, ok = () => null) => { for (const t of [text, germ]) { try { const g = parse(t, sig, lib), p = canon(g, lib); if (p && !ok(p)) return { g, p }; } catch { /* der Keim ist immer gültig */ } } return null; };
    this.seed = num(s.seed, 1, 2 ** 31, 7) | 0; this.epoch = num(s.epoch, 0, 1e6, 0) | 0; this.name = words(s.name, 24) || cap(makeName(this.seed * 31, 3));
    this.amp = num(s.amp, AMP[0], AMP[1], 620);
    this.land = prog(s.land, LAND, LAND_GERM, (p) => landContract(frameLand(p)));
    this.boden = prog(s.boden, BODEN, BODEN_GERM, (p) => bodenContract(frameGround(p)));
    const l = s.luft || {}; this.luft = { sunAz: num(l.sunAz, 0, 360, 130), sunAlt: num(l.sunAlt, 8, 75, 34), haze: num(l.haze, 0, 1, 0.35), clouds: num(l.clouds, 0, 1, 0.35), tint: [0, 1, 2].map((i) => num(l.tint?.[i], 0.4, 1, [1, 0.95, 0.88][i])) };
    this.arten = [];
    for (const a of Array.isArray(s.arten) ? s.arten.slice(0, 80) : []) {
      const dom = Object.hasOwn(SIG, a?.dom) ? a.dom : 'form';
      const twin = old.get(`${a?.id}|${a?.src}`); let q = twin && twin.dom === dom ? { g: twin.g, p: twin.p } : null; if (!q) try { const g = parse(a.src, SIG[dom], lib), p = canon(g, lib); if (p) q = { g, p }; } catch { /* diese Art entfällt */ }
      if (!q) continue;
      const h = twin && twin.hsrc === a.heimat ? { g: twin.heimatG, p: twin.heimat } : prog(a.heimat, HEIMAT, heimatGerm(0.25, 0.3));
      const gang = a.gang && typeof a.gang === 'object' ? { speed: num(a.gang.speed, 0, 6, 0.6), hop: num(a.gang.hop, 0, 1, 0.2), turn: num(a.gang.turn, 0, 1, 0.3) } : null;
      this.arten.push({ id: words(a.id, 24) || `a${this.arten.length}`, src: a.src, dom, art: ['pflanze', 'stein', 'bau', 'wesen'].includes(a.art) ? a.art : 'pflanze', name: words(a.name, 40), g: q.g, p: q.p, heimat: h.p, heimatG: h.g, hsrc: a.heimat, seed: num(a.seed, 1, 2 ** 31, 7) | 0, mass: num(a.mass, 0.001, 600, 1), dichte: num(a.dichte, 0.05, 4000, 40), wind: num(a.wind, 0, 1, 0.4), school: words(a.school, 24), born: num(a.born, 0, 1e6, 0) | 0, like: num(a.like, -50, 50, 0), changed: num(a.changed, 0, 1e6, 0) | 0, gang, reich: a.reich === 'meer' ? 'meer' : 'land', schwebt: Array.isArray(a.schwebt) ? [num(a.schwebt[0], 0, 60, 0.5), num(a.schwebt[1], 0, 60, 6)] : null, f: feat(a.f) });
    }
    const k = s.klang || {}; this.klang = { skala: (Array.isArray(k.skala) ? k.skala.map((x) => num(x, 0, 11, 0) | 0) : [0, 2, 4, 7, 9]).slice(0, 8), puls: num(k.puls, 24, 140, 52), patches: [] };
    for (const a of Array.isArray(k.patches) ? k.patches.slice(0, 40) : []) { const q = prog(a?.src, KLANG, KLANG_GERM); this.klang.patches.push({ id: words(a.id, 24), name: words(a.name, 40), rolle: ['grund', 'stimme', 'wesen', 'wasser'].includes(a.rolle) ? a.rolle : 'stimme', g: q.g, p: q.p, school: words(a.school, 24), born: num(a.born, 0, 1e6, 0) | 0, like: num(a.like, -50, 50, 0), f: feat(a.f) }); }
    this.tuned = num(k.tuned, 0, 4095, 0) | 0;
    this.tagebuch = (Array.isArray(s.tagebuch) ? s.tagebuch.slice(-160) : []).map((x) => ({ epoch: num(x?.epoch, 0, 1e6, 0) | 0, de: words(x?.de, 420), en: words(x?.en, 420) }));
    this.wachstum = (Array.isArray(s.wachstum) ? s.wachstum.slice(-400) : []).map((r) => (Array.isArray(r) ? r.slice(0, 10).map((x) => num(x, -1e6, 1e6, 0)) : [0]));
    this._snap = null;
  }

  toJSON() {
    const L = this.lib, n = (x, d = 3) => Number(x.toFixed(d));
    return {
      v: 1, seed: this.seed, epoch: this.epoch, name: this.name, amp: n(this.amp, 0), land: toText(this.land.g, L), boden: toText(this.boden.g, L), luft: { ...this.luft, tint: this.luft.tint.map((x) => n(x)) },
      arten: this.arten.map((a) => ({ id: a.id, dom: a.dom, art: a.art, name: a.name, src: toText(a.g, L), heimat: toText(a.heimatG, L), seed: a.seed, mass: n(a.mass, 4), dichte: n(a.dichte, 2), wind: n(a.wind, 2), school: a.school, born: a.born, like: a.like, changed: a.changed, gang: a.gang, reich: a.reich, schwebt: a.schwebt, f: a.f ? Array.from(a.f, (x) => n(x)) : null })),
      klang: { skala: this.klang.skala, puls: this.klang.puls, tuned: this.tuned, patches: this.klang.patches.map((a) => ({ id: a.id, name: a.name, rolle: a.rolle, src: toText(a.g, L), school: a.school, born: a.born, like: a.like, f: a.f ? Array.from(a.f, (x) => n(x)) : null })) },
      tagebuch: this.tagebuch, wachstum: this.wachstum.map((r) => r.map((x) => n(x))), lib: this.lib.toJSON(),
    };
  }

  /** Programme, die in der Welt leben – die Bibliothek darf nichts vergessen, was sie brauchen. */
  programs() { return [this.land.g, this.boden.g, ...this.arten.flatMap((a) => [a.g, a.heimatG]), ...this.klang.patches.map((a) => a.g)]; }

  on(type, fn) { const h = { type, fn }; this.handlers.add(h); return () => this.handlers.delete(h); }
  emit(delta) { this._snap = null; for (const h of [...this.handlers]) if (h.type === 'change') { try { h.fn(delta); } catch (err) { console.error('[genesis] Handler', err); } } }

  /** Zuneigung (+1) oder Abneigung (−1) zu einer Art oder einem Klang. */
  like(id, v) { const a = this.arten.find((x) => x.id === id) || this.klang.patches.find((x) => x.id === id); if (!a) return false; a.like = Math.max(-5, Math.min(5, a.like + Math.sign(v))); this.onLike?.(a, Math.sign(v)); return true; }

  _meshes(a, lod) {
    const key = `${a.id}:${a.p.hash}:${a.mass}:${lod}`; let m = this._mesh.get(key);
    if (!m) { if (this._mesh.size > 180) this._mesh.clear(); m = speciesMesh(a.p, a.dom, a.seed, lod ? LIMITS.lod : LIMITS.tris, a.mass); this._mesh.set(key, m); }
    return m;
  }

  /** Der Stand als Bild der Welt. Netze entstehen erst beim ersten Zugriff (einige Millisekunden je Art) und werden behalten. */
  snapshot() {
    if (this._snap) return this._snap;
    const self = this, L = frameLand(this.land.p), G = frameGround(this.boden.p), amp = this.amp;
    const arten = this.arten.map((a) => {
      const pick = (lod) => { const m = self._meshes(a, lod); return { position: m.position, normal: m.normal, color: m.color, index: m.index }; };
      return {
        id: a.id, art: a.art, name: a.name,
        get radius() { return self._meshes(a, false).radius; }, get height() { return self._meshes(a, false).height; }, get tris() { return self._meshes(a, false).tris; }, get glow() { return self._meshes(a, false).glow; },
        get mesh() { return pick(false); }, get lod() { return pick(true); },
        wind: a.wind, habitat: habitatJS(a.heimat, amp, a.reich === 'meer'), dichte: a.dichte, gang: a.gang, reich: a.reich, schwebt: a.schwebt, schule: a.school, epoche: a.born, get quelltext() { return toText(a.g, self.lib); },
      };
    });
    this._snap = {
      epoch: this.epoch, name: this.name, seed: this.seed,
      land: { js: landJS(L, amp), glsl: landGLSL(L, amp), sea: 0, amp, feucht: moisture },
      boden: { glsl: bodenGLSL(G) }, luft: { ...this.luft, tint: this.luft.tint.slice() }, arten,
      klang: { patches: this.klang.patches.map((a) => ({ id: a.id, name: a.name, rolle: a.rolle, render: (sampleRate, seconds, freq = 220) => render(a.p, sampleRate, seconds, freq) })), skala: this.klang.skala.slice(), puls: this.klang.puls },
      tagebuch: this.tagebuch.slice(),
    };
    return this._snap;
  }
}
export { role };
