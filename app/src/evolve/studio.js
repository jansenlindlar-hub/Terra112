// Die Werkstatt: alle Schaffensbereiche mit ihren Schulen und Sammlungen.
// Ein Bereich sagt, wie ein Programm zum Werk wird, was das Auge daran misst und in welches Feld der Karte es gehört.
// Ablehnen darf hier nur der technische Vertrag (nichts zu sehen, nicht stetig, zu lang, zu schrill) – nie der Geschmack.

import { parse, canon, toText, toJSON, fromJSON, size } from './lang.js';
import { Population } from './genesis.js';
import { Commons, look, grade, discern, kinship, tasteSig, seedTastes, FORM_SIGHT, FORM_TASTES } from './judge.js';
import { WUCHS, grow, mesh, parts } from './domains/form.js';
import { KOERPER, KOERPER_GERM, KOERPER_TASTES, build } from './domains/koerper.js';
import { LAND, BODEN, LAND_GERM, BODEN_GERM, LAND_SIGHT, LAND_TASTES, BODEN_SIGHT, BODEN_TASTES, frameLand, frameGround, landContract, bodenContract, lookLand, lookGround, prepareGround } from './domains/land.js';
import { KLANG, KLANG_GERM, KLANG_SIGHT, KLANG_TASTES, hear } from './domains/klang.js';
import { WESEN, WESEN_GERM, WESEN_TASTES, WESEN_SIGHT, creature } from './domains/wesen.js';
import { makeName } from './library.js';
import { FORM_GERM, cap } from './world.js';

/** Fassung der Messungen und Verträge. Ändert sich daran etwas, misst der Direktor alle gespeicherten Werke einmal neu. */
export const MASSE = 2;
const bin = (x, a, b, n) => { const k = Math.floor(((x - a) / (b - a)) * n); return k > 0 ? (k < n ? k : n - 1) : 0; };
const F13 = new Float64Array(13), F15 = new Float64Array(15), F12 = new Float64Array(12), F10 = new Float64Array(10);

/** cost: ungefähre Rechenzeit je Werk in Millisekunden auf einem gewöhnlichen Rechner – für die Zuteilung */
export function areas(ctx) {
  return {
    form: {
      id: 'form', sig: WUCHS, max: 120, cost: 1.8, germ: FORM_GERM, sight: FORM_SIGHT, tastes: FORM_TASTES,
      measure(p) { const w = grow(p, 7); if (!(w.height > 0.01 && w.height < 80 && w.radius < 80)) return null; const m = mesh(w, 2200, true), q = parts(w); return m.tris && look(m, { height: w.height, radius: w.radius, parts: q.axes + q.leaves + q.petals }, F13) ? F13 : null; },
      cellOf: (f) => bin(f[4], -1.6, 3.2, 6) * 24 + bin(f[11], 0.6, 7.2, 6) * 4 + bin(f[10], 0, 0.45, 4),
    },
    koerper: {
      id: 'koerper', sig: KOERPER, max: 90, cost: 1.8, germ: KOERPER_GERM, sight: FORM_SIGHT, tastes: KOERPER_TASTES,
      measure(p) { const m = build(p, 7, 2400, true); return m.height < 80 && look(m, { height: m.height, radius: m.radius, parts: m.zahl }, F13) ? F13 : null; },
      cellOf: (f) => bin(f[4], -1.6, 3, 6) * 16 + bin(f[11], 0.6, 2.6, 4) * 4 + bin(f[1], 0.95, 1.3, 4),
    },
    wesen: {
      id: 'wesen', sig: WESEN, max: 90, cost: 1.6, germ: WESEN_GERM, sight: WESEN_SIGHT, tastes: WESEN_TASTES,
      measure(p) { const m = creature(p, 7, 2600, true); if (!(m.height < 60 && look(m, { height: m.height, radius: m.radius, parts: m.parts }, F15))) return null; F15[13] = m.rund ? 1 : 0; F15[14] = Math.min(4, m.legs); return F15; },
      cellOf: (f) => ((f[13] > 0.5 ? 0 : f[14] > 0.5 ? 1 : 2) * 5 + bin(f[4], -2.2, 1.6, 5)) * 8 + bin(f[11], 1, 3.3, 4) * 2 + bin(f[0], 0.15, 0.75, 2),
    },
    land: {
      id: 'land', sig: LAND, max: 50, cost: 1.9, germ: LAND_GERM, sight: LAND_SIGHT, tastes: LAND_TASTES,
      measure(p) { const q = frameLand(p); return !landContract(q) && lookLand(q, ctx.amp, F12) ? F12 : null; },
      cellOf: (f) => bin(f[0], 0, 0.8, 5) * 20 + bin(f[2], 0, 0.9, 5) * 4 + bin(f[9], 0, 4, 4),
    },
    boden: {
      id: 'boden', sig: BODEN, max: 60, cost: 0.4, germ: BODEN_GERM, sight: BODEN_SIGHT, tastes: BODEN_TASTES,
      measure(p) { const q = frameGround(p); return !bodenContract(q) && lookGround(p, F10) ? F10 : null; },
      cellOf: (f) => bin(f[0], 0.25, 0.85, 5) * 20 + bin(f[1], 0, 0.16, 5) * 4 + bin(f[3], 0, 0.8, 4),
    },
    klang: {
      id: 'klang', sig: KLANG, max: 80, cost: 4.8, germ: KLANG_GERM, sight: KLANG_SIGHT, tastes: KLANG_TASTES,
      measure: (p) => (hear(p, F12) ? F12 : null),
      cellOf: (f) => bin(f[7], 0, 0.25, 3) * 16 + bin(f[5], -4.6, 0.3, 4) * 4 + bin(f[0], -0.5, 3.5, 4),
    },
  };
}
export const DOMAINS = ['form', 'koerper', 'wesen', 'land', 'boden', 'klang'];

/** Eine Schule: ein Geschmacksprogramm mit eigener Sammlung. */
export class School {
  constructor(area, commons, name, taste, born = 0) {
    this.name = name; this.taste = taste; this.born = born; this.y = 0.5; this.sharp = 1; this.rounds = 0;
    this.pop = new Population(area, (f, nov) => grade(this.taste, commons.usual, f, nov), { name, commons });
  }
}

export class Studio {
  constructor({ genesis, amp = 620 }) {
    this.g = genesis; this.ctx = { amp }; this.areas = areas(this.ctx); this.dom = {};
    for (const id of DOMAINS) { const a = this.areas[id]; this.dom[id] = { id, area: a, commons: new Commons(a.sight.length), schools: [], y: 0.5, idle: 0, sig: tasteSig(a.sight) }; }
  }

  /** Beginnt mit den Saat-Schulen und je einem Keim. Vorher muss das Land vermessen sein (prepareGround). */
  sow() { for (const d of Object.values(this.dom)) for (const t of seedTastes(d.area.sight, d.area.tastes)) { const s = new School(d.area, d.commons, t.name, t.taste); d.schools.push(s); this.g.plant(s.pop, parse(d.area.germ, d.area.sig)); } }

  /**
   * Schulen lösen einander ab – alle auf einmal dürfen sie nicht davonlaufen: Fehlt in einem Bereich jede Gründerschule,
   * kommt eine zurück (beim Land alle drei) und sichtet, was die anderen gesammelt haben. renew() löst die letzte nie ab.
   */
  founders() {
    for (const d of Object.values(this.dom)) {
      if (!d.schools.length || d.schools.some((s) => !s.born)) continue;
      for (const t of seedTastes(d.area.sight, d.area.tastes).slice(0, d.id === 'land' ? 3 : 1)) { const s = new School(d.area, d.commons, t.name, t.taste); this.sift(d, s); this.g.plant(s.pop, parse(d.area.germ, d.area.sig)); d.schools.push(s); }
    }
  }
  /** Eine Schule sieht durch, was die anderen gesammelt haben, und behält, was sie darin sieht */
  sift(d, neu) { for (const s of d.schools) if (s !== neu) for (const e of s.pop.list) neu.pop.offer({ ...e, cell: neu.pop.place(e.f), note: neu.pop.note(e.f, e.nov), luck: 0.3, ok: 0, tries: 0 }); neu.pop._index(); }

  prepareGround(land, amp, palette) { this.ctx.amp = amp; prepareGround(land, amp, palette); }

  /** Arbeitet in einem Bereich; die Rechenzeit teilen sich seine Schulen nach dem, was durch sie zuletzt entstand. */
  *work(id, units) {
    const d = this.dom[id], pops = d.schools.map((s) => s.pop);
    // Anteil: Ertrag mal Unterscheidungskraft; ein Rest von je 6 % bleibt, damit niemand unwiderruflich verstummt
    const w = d.schools.map((s) => 0.06 + s.y * s.sharp), sum = w.reduce((a, b) => a + b, 0), out = { evals: 0, neu: 0, plus: 0 };
    for (let k = 0; k < d.schools.length; k++) {
      const s = d.schools[k], n = Math.round(((units / d.area.cost) * w[k]) / sum), p = s.pop, e0 = p.evals, f0 = p.fresh, g0 = p.gain;
      if (!p.list.length) this.g.plant(p, parse(d.area.germ, d.area.sig));               // leere Sammlung: neu beginnen
      if (n < 4) continue;
      yield* this.g.work(p, n, pops);
      const ev = Math.max(1, p.evals - e0), y = ((p.fresh - f0) * 1.5 + (p.gain - g0)) / ev;
      s.y = s.rounds ? s.y * 0.7 + Math.min(1, y * 3) * 0.3 : Math.min(1, y * 3); s.rounds++;
      out.evals += ev; out.neu += p.fresh - f0; out.plus += p.gain - g0;
    }
    d.y = d.y * 0.6 + Math.min(1, ((out.neu * 1.5 + out.plus) / Math.max(1, out.evals)) * 3) * 0.4;
    for (const s of d.schools) {
      s.pop.regrade();
      // Lange kein neues Feld? Dann ist die Karte zu grob geworden, nicht die Welt der Möglichkeiten zu klein
      if (s.pop.evals - s.pop.newAt > 220 && s.pop.size < 700) { const k = s.pop.refine(d.commons.usual.s); if (k >= 0) (out.fein ||= []).push([s.name, d.area.sight[k]]); }
    }
    return out;
  }

  /** Prüft, ob die Schulen noch unterscheiden, und löst die schwächste ab, wenn eine neue mit eigener Handschrift bereitsteht. */
  renew(rnd, id, epoch, mut) {
    const d = this.dom[id];
    if (d.commons.rows.length < 40) return null;
    for (const s of d.schools) s.sharp = discern(s.taste, d.commons);
    const last = d.schools.filter((s) => !s.born), old = d.schools.filter((s) => s.rounds >= 4 && !(last.length === 1 && s === last[0])).sort((a, b) => a.y * a.sharp - b.y * b.sharp)[0];
    if (!old || d.schools.length < 2) return null;
    const best = d.schools.slice().sort((a, b) => b.y * b.sharp - a.y * a.sharp), ma = best[Math.floor(rnd() * 2) % best.length], pa = best[Math.floor(rnd() * best.length)];
    for (let k = 0; k < 24; k++) {
      const t = canon(this.g.medium.breed(rnd, ma.taste, mut, { mate: pa.taste, max: 60, stau: 0.5 }), null);
      if (!t || discern(t, d.commons) < 0.4) continue;
      if (d.schools.some((s) => s !== old && Math.abs(kinship(t, s.taste, d.commons)) > 0.88)) continue;
      const neu = new School(d.area, d.commons, cap(makeName((epoch * 977 + k * 31) >>> 0, 2)), t, epoch);
      this.sift(d, neu);
      d.schools[d.schools.indexOf(old)] = neu;
      return { alt: old.name, neu: neu.name, von: ma.name };
    }
    return null;
  }

  /** Stand als JSON; keep: höchstens so viele Werke je Schule (die besten und dazu weit verstreute). */
  toJSON(keep = 1e9) {
    const muts = new Map(), n = (x) => Number(x.toFixed(4)), out = { masse: MASSE, dom: {} };
    for (const d of Object.values(this.dom)) out.dom[d.id] = {
      y: n(d.y), near: n(d.commons.near), added: d.commons.added, rows: d.commons.rows.slice(-Math.min(360, keep * 12)).map((r) => Array.from(r, n)),
      schools: d.schools.map((s) => ({ name: s.name, taste: toText(s.taste), born: s.born, y: n(s.y), sharp: n(s.sharp), rounds: s.rounds, evals: s.pop.evals, stall: s.pop.stall, split: s.pop.split,
        list: s.pop.list.slice().sort((a, b) => b.note - a.note).filter((e, i, L) => i < keep / 2 || L.length <= keep || (i * keep) % L.length < keep / 2).slice(0, keep).map((e) => { if (!muts.has(e.mut.hash)) muts.set(e.mut.hash, [muts.size, toText(e.mut)]); return { p: toJSON(e.p), f: Array.from(e.f, n), v: n(e.nov), m: muts.get(e.mut.hash)[0], g: e.gen, w: e.from }; }) })),
    };
    out.muts = [...muts.values()].map((m) => m[1]);
    return out;
  }

  /** Liest einen Stand. Jedes Werk wird geprüft; Ungültiges entfällt einzeln. @returns {boolean} etwas übernommen? */
  load(j, mutSig) {
    if (!j || typeof j !== 'object' || !j.dom) return false;
    const muts = (Array.isArray(j.muts) ? j.muts.slice(0, 4000) : []).map((t) => { try { return canon(parse(t, mutSig)); } catch { return null; } });
    let any = false; this.stale = j.masse !== MASSE;
    for (const d of Object.values(this.dom)) {
      const q = j.dom[d.id]; if (!q || !Array.isArray(q.schools)) continue;
      const nf = d.area.sight.length, ok = (r) => Array.isArray(r) && r.length === nf && r.every((x) => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) < 1e6);
      d.commons.rows = (Array.isArray(q.rows) ? q.rows.slice(-360) : []).filter(ok).map((r) => Float64Array.from(r)); d.commons.added = Math.max(0, Number(q.added) | 0); if (q.near > 0.05 && q.near < 9) d.commons.near = q.near; d.commons.usual.fit(d.commons.rows);
      const list = [];
      for (const s of q.schools.slice(0, 9)) {
        let taste; try { taste = canon(parse(s.taste, d.sig)); } catch { continue; }
        const sc = new School(d.area, d.commons, String(s.name || 'Schule').replace(/[^\p{L} -]/gu, '').slice(0, 24), taste, Number(s.born) | 0); sc.y = Math.min(1, Math.max(0, Number(s.y) || 0)); sc.sharp = Math.min(1, Math.max(0, Number(s.sharp) || 0)); sc.rounds = Number(s.rounds) | 0; sc.pop.evals = sc.pop.newAt = Number(s.evals) | 0; sc.pop.split = (Array.isArray(s.split) ? s.split.slice(0, 8) : []).filter((x) => Array.isArray(x) && Number.isInteger(x[0]) && x[0] >= 0 && x[0] < nf && Number.isFinite(x[1])).map((x) => [x[0], x[1]]);
        for (const e of Array.isArray(s.list) ? s.list.slice(0, 400) : []) {
          const p = fromJSON(e?.p, d.area.sig, this.g.lib, 200), c = p && canon(p, this.g.lib); if (!c || !ok(e.f)) continue;
          const f = Float64Array.from(e.f), nov = Math.min(9, Math.max(0, Number(e.v) || 0));
          sc.pop.seen.add(c.hash); sc.pop.offer({ id: 0, p, h: c.hash, f, nov, note: sc.pop.note(f, nov), cell: sc.pop.place(f), size: size(p), mut: muts[e.m] || this.g.mut, ma: 0, from: String(e.w || '').slice(0, 12), gen: Number(e.g) | 0, luck: 0.3, ok: 0, tries: 0 });
        }
        list.push(sc);
      }
      if (list.length) { d.schools = list; d.y = Math.min(1, Math.max(0, Number(q.y) || 0)); any = true; }
    }
    return any;
  }

  /** Misst alle Werke neu und wirft hinaus, was den heutigen Vertrag nicht erfüllt. @returns {number} Zahl der Entfernten */
  remeasure() {
    let gone = 0; this.stale = false;
    for (const d of Object.values(this.dom)) for (const s of d.schools) {
      const L = s.pop.list.slice(); s.pop.cells.clear(); s.pop.list = []; s.pop.best = null;
      for (const e of L) { const c = canon(e.p, this.g.lib), f = c && d.area.measure(c); if (!f) { gone++; continue; } e.f = Float64Array.from(f); e.cell = s.pop.place(e.f); e.note = s.pop.note(e.f, e.nov); s.pop.offer(e); }
      s.pop._index();
    }
    return gone;
  }

  /** Alle Werke aller Sammlungen (für Bibliothekslernen und Kennzahlen). */
  elites(id = null) { const out = []; for (const d of Object.values(this.dom)) if (!id || d.id === id) for (const s of d.schools) for (const e of s.pop.list) out.push({ e, s, d }); return out; }
}
