// Die eigene Welt: was GENESIS bis jetzt geschaffen hat, als Daten – und als snapshot() für die Darstellung.
//
// Gespeichert werden nur Programme (Text), Zahlen und Namen. Netze, Höhen und Klänge entstehen daraus jedes Mal neu und
// immer gleich; so passt eine ganze Welt in wenige Zehntausend Zeichen.
//
// Jeder der acht Lebensräume hat eine Stimmung (stimmung: 0 schön, 1 unheimlich, 2 sinnlich), jede Art die, für die sie
// gebaut wurde (sinn). ahnen sind die Messwerte früherer Arten: Was es schon einmal gab, baut GENESIS nicht noch einmal.
//
// Einheiten: Meter; Winkel in Grad; Farben linear 0…1 (Netzfarben 0…255, ebenfalls linear); Steigung als Höhe je Strecke
// (1 = 45°); puls in Schlägen je Minute; skala in Halbtönen über dem Grundton.

import { KLEIN } from '../core/geraet.js';
import { parse, toText, canon } from './lang.js';
import { Library, makeName } from './library.js';
import { WUCHS, LIMITS, grow, mesh as growMesh } from './domains/form.js';
import { KOERPER, build } from './domains/koerper.js';
import { LAND, BODEN, AMP, frameLand, frameGround, landJS, landGLSL, bodenGLSL, bodenJS, landContract, bodenContract, moisture, LAND_GERM, BODEN_GERM } from './domains/land.js';
import { WESEN, creature } from './domains/wesen.js';
import { BAUWERK, bauen } from './domains/bauwerk.js';
import { MENSCH, figur } from './domains/mensch.js';
import { KLANG, KLANG_GERM, render, role } from './domains/klang.js';
import { HEIMAT, heimatGerm, habitatJS } from './domains/heimat.js';
import { GEBILDE, gebilde, ruesten } from './domains/gebilde.js';
import { Rat, rezeptLies, rezeptText, gewicht } from './rat.js';
import { ortAlsText, ortAusText, ortLeicht } from './orte.js';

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
export const SIG = { form: WUCHS, koerper: KOERPER, wesen: WESEN, bauwerk: BAUWERK, mensch: MENSCH, gebilde: GEBILDE };
const num = (x, a, b, d) => { x = Number(x); return Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d; };
const feat = (f) => (Array.isArray(f) && f.length ? f.slice(0, 20).map((x) => num(x, -99, 99, 0)) : null);
const words = (s, n = 200) => String(s ?? '').replace(/[<>&"`]/g, '').slice(0, n);
/** Häuser gibt es nur wenige zugleich, dafür sollen Dächer und Fenster auch von weitem zu erkennen sein: Dreiecke der Fernfassung */
export const HAUS_LOD = 1000;
const FERN = { bauwerk: HAUS_LOD, gebilde: 900 }, UNTERARM = 0.38;
export const cap = (s) => s[0].toUpperCase() + s.slice(1);
/** So viele besondere Orte kann die Welt haben (evolve/orte.js) */
export const MAX_ORTE = 600;
/** Lebensräume: fünf an Land, drei im Meer */
export const ZONES = ['ufer', 'niederung', 'huegel', 'hang', 'hoehe', 'flachwasser', 'riff', 'tiefe'];
/** Lebensraum einer Stelle: Nummer in ZONES. h: Höhe in Metern, s: Steigung, f: Feuchte, amp: Relief der Welt */
export const zoneOf = (h, s, f, amp) => (h < 0 ? (h > -18 ? 5 : h > -90 ? 6 : 7) : h < 16 ? 0 : s > 0.55 ? 3 : h > amp * 0.42 ? 4 : f > 0.6 ? 1 : 2);

/**
 * Netze einer Art in voller und ferner Fassung. mass: Größe, die der Direktor ihr gegeben hat, rez: Rezept einer erfundenen Gattung (nur bei „gebilde“). zeig: für die Anzeige – dann tragen Blätter
 * Angaben für ihren Stoff (domains/blatt.js · Feld blatt). Die Zahl sagt, wie groß eine Einheit wird: Meter, oder negativ die Höhe des fertigen Dings; danach richtet sich, was ein Blatt ist und was ein Zweig
 */
export function speciesMesh(prog, dom, seed, budget, mass = 1, rez = null, zeig = 0) {
  const m = dom === 'gebilde' ? gebilde(prog, ruesten(rez, speciesMesh), seed, budget, false, !!zeig) : dom === 'form' ? (() => { const w = grow(prog, seed); return { ...growMesh(w, budget, false, zeig < 0 ? -zeig / Math.max(1e-3, w.height, w.radius * 1.25) : zeig), height: w.height, radius: w.radius, glow: w.glow, w }; })() : dom === 'wesen' ? creature(prog, seed, budget) : dom === 'bauwerk' ? bauen(prog, seed, budget) : dom === 'mensch' ? figur(prog, seed, budget) : build(prog, seed, budget);
  if (mass !== 1) for (let i = 0; i < m.position.length; i++) m.position[i] *= mass;
  m.height *= mass; m.radius *= mass; if (m.bluete) m.bluete *= mass;
  return m;
}

export class OwnWorld {
  /** @param {object|null} state gespeicherter Stand; Ungültiges darin entfällt einzeln, nie die ganze Welt */
  constructor(state = null, lib = null) {
    this.handlers = new Set(); this._snap = null; this._mesh = new Map(); this._mas = new Map();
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
    this.stimmung = Array.isArray(s.stimmung) && s.stimmung.length === 8 ? s.stimmung.map((x) => num(x, 0, 2, 0) | 0) : null;          // null: Der Direktor wählt
    // Gattungen, die sich die Familie ausgedacht hat (rat.js). Unveränderte behalten ihre fertigen Teile
    const G = new Map((this.gattungen || []).map((g) => [g.id, g])); this.gattungen = []; for (const g of Array.isArray(s.gattungen) ? s.gattungen.slice(0, 24) : []) { if (!g || typeof g !== 'object') continue; const q = G.get(g.id), key = JSON.stringify([g.ort, g.gang, g.teile]), rez = q?.key === key ? q.rez : rezeptLies(g, (t, d) => { try { return canon(parse(t, SIG[d], null)); } catch { return null; } }); if (rez) this.gattungen.push({ id: words(g.id, 24), name: words(g.name, 24), von: words(g.von, 24), e: num(g.e, 0, 1e6, 0) | 0, art: [0, 1, 2].includes(g.art) ? g.art : 0, rez, key }); }
    // Besondere Orte kommen einzeln (neuerOrt) oder mit einem ganzen Stand; fehlen sie darin, bleiben die bekannten
    if (Array.isArray(s.orte)) { const O = new Map((this.orte || []).map((o) => [o.id, o])), L = []; for (const j of s.orte.slice(0, MAX_ORTE)) { const o = O.get(j?.id) || ortAusText(j, SIG); if (o && !L.some((q) => q.id === o.id)) L.push(o); } this.orte = L; } else this.orte ||= [];
    this.ahnen = {}; for (const id of ['form', 'koerper', 'wesen', 'bauwerk', 'mensch', 'gebilde']) { const L = s.ahnen && typeof s.ahnen === 'object' && Object.hasOwn(s.ahnen, id) ? s.ahnen[id] : null; this.ahnen[id] = (Array.isArray(L) ? L.slice(-90) : []).filter((r) => Array.isArray(r) && r.length <= 20).map((r) => r.map((x) => num(x, -99, 99, 0))); }
    this.arten = [];
    for (const a of Array.isArray(s.arten) ? s.arten.slice(0, 120) : []) {
      const dom = Object.hasOwn(SIG, a?.dom) ? a.dom : 'form', gat = dom === 'gebilde' ? this.gattungen.find((g) => g.id === a.gattung) : null; if (dom === 'gebilde' && !gat) continue;
      const twin = old.get(`${a?.id}|${a?.src}`); let q = twin && twin.dom === dom ? { g: twin.g, p: twin.p } : null; if (!q) try { const g = parse(a.src, SIG[dom], lib), p = canon(g, lib); if (p) q = { g, p }; } catch { /* diese Art entfällt */ }
      if (!q) continue;
      const h = twin && twin.hsrc === a.heimat ? { g: twin.heimatG, p: twin.heimat } : prog(a.heimat, HEIMAT, heimatGerm(0.25, 0.3));
      const gang = a.gang && typeof a.gang === 'object' ? { speed: num(a.gang.speed, 0, 6, 0.6), hop: num(a.gang.hop, 0, 1, 0.2), turn: num(a.gang.turn, 0, 1, 0.3), ...(gat ? { art: gat.rez.gang } : {}) } : null;
      this.arten.push({ id: words(a.id, 24) || `a${this.arten.length}`, src: a.src, dom, art: ['pflanze', 'stein', 'bau', 'wesen', 'gebilde'].includes(a.art) ? a.art : 'pflanze', gattung: gat?.id, rez: gat?.rez || null, name: words(a.name, 40), g: q.g, p: q.p, heimat: h.p, heimatG: h.g, hsrc: a.heimat, seed: num(a.seed, 1, 2 ** 31, 7) | 0, mass: num(a.mass, 0.001, 600, 1), dichte: num(a.dichte, 0.05, 4000, 40), wind: num(a.wind, 0, 1, 0.4), school: words(a.school, 24), born: num(a.born, 0, 1e6, 0) | 0, like: num(a.like, -50, 50, 0), changed: num(a.changed, 0, 1e6, 0) | 0, sinn: [0, 1, 2].includes(a.sinn) ? a.sinn : null, geist: num(a.geist, 0, 1e9, 0) | 0, von: words(a.von, 24), ort: Number.isInteger(a.ort) && a.ort >= 0 && a.ort < 8 ? a.ort : null, gang, reich: a.reich === 'meer' ? 'meer' : 'land', schwebt: Array.isArray(a.schwebt) ? [num(a.schwebt[0], 0, 900, 0.5), num(a.schwebt[1], 0, 900, 6)] : null, f: feat(a.f) });
    }
    const k = s.klang || {}; this.klang = { skala: (Array.isArray(k.skala) ? k.skala.map((x) => num(x, 0, 11, 0) | 0) : [0, 2, 4, 7, 9]).slice(0, 8), puls: num(k.puls, 24, 140, 52), patches: [] };
    for (const a of Array.isArray(k.patches) ? k.patches.slice(0, 40) : []) { if (!a || typeof a !== 'object') continue; const q = prog(a.src, KLANG, KLANG_GERM); this.klang.patches.push({ id: words(a.id, 24), name: words(a.name, 40), rolle: ['grund', 'stimme', 'wesen', 'wasser'].includes(a.rolle) ? a.rolle : 'stimme', g: q.g, p: q.p, school: words(a.school, 24), born: num(a.born, 0, 1e6, 0) | 0, like: num(a.like, -50, 50, 0), f: feat(a.f) }); }
    this.tuned = num(k.tuned, 0, 4095, 0) | 0;
    this.tagebuch = (Array.isArray(s.tagebuch) ? s.tagebuch.slice(-160) : []).map((x) => ({ epoch: num(x?.epoch, 0, 1e6, 0) | 0, de: words(x?.de, 420), en: words(x?.en, 420) }));
    this.wachstum = (Array.isArray(s.wachstum) ? s.wachstum.slice(-400) : []).map((r) => (Array.isArray(r) ? r.slice(0, 11).map((x) => num(x, -1e6, 1e6, 0)) : [0]));
    this.rat = Rat.lies(s.familie?.rat);
    this.familie = s.familie && typeof s.familie === 'object' ? s.familie : null;                // Daten; im Worker ersetzt sie der Direktor durch die lebende Familie (familie.js)
    this._snap = null;
  }

  /** Ein neuer Ort, als Daten. weg: welcher dafür weicht, wenn die Welt voll ist */
  neuerOrt(j) { const o = ortAusText(j, SIG); if (!o || this.orte.some((q) => q.id === o.id)) return null; if (j.weg) this.orte = this.orte.filter((q) => q.id !== j.weg); if (this.orte.length >= MAX_ORTE) return null; this.orte = [...this.orte, o]; this._snap = null; return o; }

  /** @param ganz true: mit den besonderen Orten (jeder rund fünfzehntausend Zeichen); 'leicht': nur, wo sie liegen; false: ohne sie */
  toJSON(ganz = true) {
    const L = this.lib, n = (x, d = 3) => Number(x.toFixed(d));
    return {
      v: 1, seed: this.seed, epoch: this.epoch, name: this.name, amp: n(this.amp, 0), land: toText(this.land.g, L), boden: toText(this.boden.g, L), luft: { ...this.luft, tint: this.luft.tint.map((x) => n(x)) }, stimmung: this.stimmung, ahnen: Object.fromEntries(Object.entries(this.ahnen).map(([k, L]) => [k, L.map((r) => Array.from(r, (x) => n(x, 2)))])),
      gattungen: this.gattungen.map((g) => ({ id: g.id, name: g.name, von: g.von, e: g.e, art: g.art, ...rezeptText(g.rez) })),
      arten: this.arten.map((a) => ({ id: a.id, dom: a.dom, art: a.art, gattung: a.gattung, name: a.name, src: toText(a.g, L), heimat: toText(a.heimatG, L), seed: a.seed, mass: n(a.mass, 4), dichte: n(a.dichte, 2), wind: n(a.wind, 2), school: a.school, born: a.born, like: a.like, changed: a.changed, sinn: a.sinn, geist: a.geist || undefined, von: a.von || undefined, ort: a.ort ?? undefined, gang: a.gang, reich: a.reich, schwebt: a.schwebt, f: a.f ? Array.from(a.f, (x) => n(x)) : null })),
      klang: { skala: this.klang.skala, puls: this.klang.puls, tuned: this.tuned, patches: this.klang.patches.map((a) => ({ id: a.id, name: a.name, rolle: a.rolle, src: toText(a.g, L), school: a.school, born: a.born, like: a.like, f: a.f ? Array.from(a.f, (x) => n(x)) : null })) },
      orte: ganz === 'leicht' ? this.orte.map(ortLeicht) : ganz ? this.orte.filter((o) => o.text || o.E).map(ortAlsText) : undefined,
      familie: this.familie ? (this.familie.toJSON ? this.familie.toJSON() : this.familie) : undefined, tagebuch: this.tagebuch, wachstum: this.wachstum.map((r) => r.map((x) => n(x))), lib: this.lib.toJSON(),
    };
  }

  /** Programme, die in der Welt leben – die Bibliothek darf nichts vergessen, was sie brauchen. */
  programs() { return [this.land.g, this.boden.g, ...this.arten.flatMap((a) => [a.g, a.heimatG]), ...this.klang.patches.map((a) => a.g)]; }

  on(type, fn) { const h = { type, fn }; this.handlers.add(h); return () => this.handlers.delete(h); }
  emit(delta) { this._snap = null; for (const h of [...this.handlers]) if (h.type === 'change') { try { h.fn(delta); } catch (err) { console.error('[genesis] Handler', err); } } }

  /** Zuneigung (+1) oder Abneigung (−1) zu einer Art oder einem Klang. */
  like(id, v) { const a = this.arten.find((x) => x.id === id) || this.klang.patches.find((x) => x.id === id); if (!a) return false; a.like = Math.max(-5, Math.min(5, a.like + Math.sign(v))); this.onLike?.(a, Math.sign(v)); return true; }

  /** zeig: die Fassung für die Anzeige, mit Angaben für den Blattstoff */
  _meshes(a, lod, zeig = false) {
    const key = `${a.id}:${a.p.hash}:${a.mass}:${lod}${zeig ? ':z' : ''}`; let m = this._mesh.get(key);
    if (!m) { if (this._mesh.size > 260) this._mesh.clear(); m = speciesMesh(a.p, a.dom, a.seed, lod ? FERN[a.dom] || LIMITS.lod : LIMITS.tris, a.mass, a.rez, zeig ? a.mass : 0); if (lod && !m.index.length) m = this._meshes(a, false, zeig); this._mesh.set(key, m); } // für die Ferne blieb nichts übrig: dann eben das Ganze
    if (KLEIN) { clearTimeout(this._leert); this._leert = setTimeout(() => this._mesh.clear(), 9000); this._leert?.unref?.(); } return m;
  }
  /** Nur die Maße einer Art. Sie bleiben, auch wenn das Netz auf kleinen Geräten längst wieder fort ist */
  _masse(a) { const key = `${a.id}:${a.p.hash}:${a.mass}`; let q = this._mas.get(key); if (!q) { if (this._mas.size > 600) this._mas.clear(); const m = this._meshes(a, false); q = { radius: m.radius, height: m.height, tris: m.tris, glow: m.glow, bluete: m.bluete || 0, gitter: m.gitter || null }; this._mas.set(key, q); } return q; }

  /**
   * Maßstab der Wildblumen an Land. Der Direktor misst eine Pflanze an ihrer Höhe; trägt ein mannshohes Kraut dabei Blütenblätter von anderthalb Metern, stehen in der Wiese Sonnenschirme neben den
   * Häusern. Solche Pflanzen werden kleiner gezeigt, als Ganzes: Wuchs und Farbe bleiben, ein Blütenblatt wird aber kaum länger als ein Unterarm. Das Urteil von GENESIS sieht davon nichts
   */
  _mass(a) { if (a.dom !== 'form' || a.reich === 'meer' || a.art !== 'pflanze') return 1; const l = this._masse(a).bluete; return l > UNTERARM ? Math.max(0.25, (UNTERARM / l) ** 0.85) : 1; }

  /** Die Familie für die Anzeige: wer lebt, woher er kommt, was er kann. Geprüft, denn der Stand kann von überall kommen. */
  sippe() {
    const j = this.familie?.toJSON ? this.familie.toJSON() : this.familie, L = Array.isArray(j?.list) ? j.list.slice(0, 7) : [];
    return L.filter((x) => x && typeof x === 'object').map((x, i) => { let kann = null, b = 0.02; if (x.kann && typeof x.kann === 'object') for (const d of Object.keys(SIG).concat('land', 'boden', 'klang')) if (Object.hasOwn(x.kann, d) && Array.isArray(x.kann[d])) { const v = num(x.kann[d][0], -9, 9, 0) - 0.7 * Math.sqrt(num(x.kann[d][1], 0, 9, 1)); if (v > b) { b = v; kann = d; } }
      return { id: num(x.id, 0, 1e9, 0) | 0, name: words(x.name, 24), haupt: i === 0, gen: num(x.gen, 0, 1e6, 0) | 0, eltern: (Array.isArray(x.eltern) ? x.eltern.slice(0, 2) : []).map((s) => words(s, 24)), geboren: num(x.geboren, 0, 1e6, 0) | 0, neu: !!x.neu, neigung: [0, 1, 2].includes(x.neigung) ? x.neigung : 0, zone: num(x.zone, -1, 7, -1) | 0, werke: num(x.werke, 0, 1e9, 0) | 0, kinder: num(x.kinder, 0, 1e6, 0) | 0, beitrag: Math.exp(num(x.r, -3, 3, 0)), kann, stimme: gewicht({ recht: num(x.recht, 0, 1e6, 0), unrecht: num(x.unrecht, 0, 1e6, 0) }), recht: Math.round(num(x.recht, 0, 1e6, 0)), geprueft: Math.round(num(x.recht, 0, 1e6, 0) + num(x.unrecht, 0, 1e6, 0)), zeit: num(x.zeit, 0, 1e12, 0), gattung: this.gattungen.filter((g) => g.von === words(x.name, 24)).map((g) => g.name), gestalt: this.arten.find((a) => a.geist === x.id)?.id || null }; });
  }

  /** Der Stand als Bild der Welt. Netze entstehen erst beim ersten Zugriff (einige Millisekunden je Art) und werden behalten. */
  snapshot() {
    if (this._snap) return this._snap;
    const self = this, L = frameLand(this.land.p), G = frameGround(this.boden.p), amp = this.amp;
    const arten = this.arten.map((a) => {
      let g = 0; const mal = () => (g ||= self._mass(a)), pick = (lod, zeig = false) => { const m = self._meshes(a, lod, zeig), k = mal(); return { position: k === 1 ? m.position : m.position.map((x) => x * k), normal: m.normal, color: m.color, index: m.index, lampe: m.lampe, steine: m.steine || null, blatt: m.blatt || null }; }, laub = a.dom === 'form' || a.dom === 'gebilde';
      return {
        id: a.id, art: a.art, dom: a.dom, name: a.name, geist: a.geist || 0, von: a.von || '',
        get radius() { return self._masse(a).radius * mal(); }, get height() { return self._masse(a).height * mal(); }, get tris() { return self._masse(a).tris; }, get glow() { return self._masse(a).glow; },
        get mesh() { return pick(false); }, get lod() { return pick(true); }, get zeig() { return laub ? { mesh: pick(false, true), lod: pick(true, true) } : null; }, get gitter() { return self._masse(a).gitter; }, get masse() { return a.mass * mal(); },
        gattung: a.gattung ? self.gattungen.find((g) => g.id === a.gattung)?.name || '' : '', ort: a.rez?.ort || null, wind: a.wind, habitat: habitatJS(a.heimat, amp, a.reich === 'meer'), dichte: a.dichte, gang: a.gang, reich: a.reich, schwebt: a.schwebt, schule: a.school, epoche: a.born, stimmung: a.sinn || 0, get quelltext() { return toText(a.g, self.lib); },
      };
    });
    this._snap = {
      epoch: this.epoch, name: this.name, seed: this.seed,
      land: { js: landJS(L, amp), glsl: landGLSL(L, amp), sea: 0, amp, feucht: moisture, zone: (h, s) => zoneOf(h, s, moisture(h, s), amp) },
      boden: { glsl: bodenGLSL(G), js: bodenJS(G) }, luft: { ...this.luft, tint: this.luft.tint.slice() }, arten,
      klang: { patches: this.klang.patches.map((a) => ({ id: a.id, name: a.name, rolle: a.rolle, render: (sampleRate, seconds, freq = 220) => render(a.p, sampleRate, seconds, freq) })), skala: this.klang.skala.slice(), puls: this.klang.puls },
      stimmung: this.stimmung ? this.stimmung.slice() : [0, 0, 0, 0, 0, 0, 0, 0], orte: this.orte, familie: this.sippe(), rat: this.familie?.rat instanceof Rat ? this.familie.rat.chronik.slice() : this.rat, gattungen: this.gattungen.map((g) => ({ id: g.id, name: g.name, von: g.von, e: g.e, art: g.art, ort: g.rez.ort, gang: g.rez.gang, teile: g.rez.teile.map((t) => t.name), leben: this.arten.filter((a) => a.gattung === g.id).length })), tagebuch: this.tagebuch.slice(),
    };
    return this._snap;
  }
}
export { role };
