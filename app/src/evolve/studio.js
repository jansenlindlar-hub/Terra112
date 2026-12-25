// Die Werkstatt: alle Schaffensbereiche mit ihren Schulen und Sammlungen.
// Ein Bereich sagt, wie ein Programm zum Werk wird, was das Auge daran misst und in welches Feld der Karte es gehört.
// Ablehnen darf hier nur der technische Vertrag (nichts zu sehen, nicht stetig, zu lang, zu schrill) – nie der Geschmack.
//
// Jede Schule arbeitet in einer Stimmung (schoenheit.js): schön, unheimlich oder sinnlich. Die Note eines Werks besteht zu
// gleichen Teilen aus dem Geschmack der Schule und daraus, wie gut es ihre Stimmung trifft.

import { parse, canon, toText, fromJSON, size } from './lang.js';
import { Population } from './genesis.js';
import { Commons, look, grade, discern, kinship, tasteSig, seedTastes, FORM_SIGHT, FORM_TASTES } from './judge.js';
import { WUCHS, grow, mesh, parts } from './domains/form.js';
import { KOERPER, KOERPER_GERM, KOERPER_TASTES, build } from './domains/koerper.js';
import { LAND, BODEN, LAND_GERM, BODEN_GERM, LAND_SIGHT, LAND_TASTES, BODEN_SIGHT, BODEN_TASTES, frameLand, frameGround, landContract, bodenContract, lookLand, lookGround, prepareGround } from './domains/land.js';
import { KLANG, KLANG_GERM, KLANG_SIGHT, KLANG_TASTES, hear } from './domains/klang.js';
import { WESEN, WESEN_GERM, WESEN_TASTES, WESEN_SIGHT, creature } from './domains/wesen.js';
import { BAUWERK, BAUWERK_GERM, BAUWERK_SIGHT, BAUWERK_TASTES, bauen } from './domains/bauwerk.js';
import { MENSCH, MENSCH_GERM, MENSCH_SIGHT, MENSCH_TASTES, figur } from './domains/mensch.js';
import { GEBILDE, GEBILDE_GERM, GEBILDE_SIGHT_EXTRA, GEBILDE_TASTES, gebilde, ruesten } from './domains/gebilde.js';
import { makeName } from './library.js';
import { Gehirn, HIRNE } from './gehirn.js';
import { SEHBAR, zusammenhang } from './blick.js';
import { BEISPIELE } from './schoenheit_daten.js';
import { knapp, lang } from './knapp.js';
import { STIMMUNGEN } from './schoenheit.js';
import { FORM_GERM, cap, speciesMesh } from './world.js';

/** Fassung der Messungen und Verträge. Ändert sich daran etwas, misst der Direktor alle gespeicherten Werke einmal neu. */
export const MASSE = 3;                    // 3: Böden werden so angesehen, wie sie erscheinen (vorher bekam das Auge das nackte Programm mit den Eingängen der fertigen Karte)
/** So viele Werke darf eine Sammlung halten */
const MAX_WERKE = 900;
/** Stimmungen der Saat-Schulen, der Reihe nach (0 schön, 1 unheimlich, 2 sinnlich) – danach entscheidet GENESIS */
const SAAT = { form: [0, 0, 2, 1, 0], koerper: [0, 1, 2], wesen: [0, 2, 1], land: [0, 1, 0], boden: [0, 0], klang: [0, 2, 0], bauwerk: [0, 0, 1], mensch: [0, 0, 1], gebilde: [0] };
const bin = (x, a, b, n) => { const k = Math.floor(((x - a) / (b - a)) * n); return k > 0 ? (k < n ? k : n - 1) : 0; };
const F13 = new Float64Array(13), F15 = new Float64Array(15), F17 = new Float64Array(17), F12 = new Float64Array(12), F10 = new Float64Array(10);

/**
 * cost: ungefähre Rechenzeit je Werk in Millisekunden auf einem gewöhnlichen Rechner, samt seinen Entwürfen – für die Zuteilung.
 * bau: davon das Bauen und Vermessen. Je teurer das ist, desto mehr Entwürfe lohnt es sich vorher zu vergleichen.
 */
export function areas(ctx) {
  return {
    form: {
      id: 'form', sig: WUCHS, max: 120, cost: 1.48, bau: 0.75, germ: FORM_GERM, sight: FORM_SIGHT, tastes: FORM_TASTES,
      measure(p) { const w = grow(p, 7); if (!(w.height > 0.01 && w.height < 80 && w.radius < 80)) return null; const m = mesh(w, 2200, true), q = parts(w); return m.tris && look(m, { height: w.height, radius: w.radius, parts: q.axes + q.leaves + q.petals }, F13) ? F13 : null; },
      cellOf: (f) => bin(f[4], -1.6, 3.2, 6) * 24 + bin(f[11], 0.6, 7.2, 6) * 4 + bin(f[10], 0, 0.45, 4),
    },
    koerper: {
      id: 'koerper', sig: KOERPER, max: 90, cost: 1.27, bau: 0.85, germ: KOERPER_GERM, sight: FORM_SIGHT, tastes: KOERPER_TASTES,
      measure(p) { const m = build(p, 7, 2400, true); return m.height < 80 && look(m, { height: m.height, radius: m.radius, parts: m.zahl }, F13) ? F13 : null; },
      cellOf: (f) => bin(f[4], -1.6, 3, 6) * 16 + bin(f[11], 0.6, 2.6, 4) * 4 + bin(f[1], 0.95, 1.3, 4),
    },
    wesen: {
      id: 'wesen', sig: WESEN, max: 90, cost: 0.91, bau: 0.35, germ: WESEN_GERM, sight: WESEN_SIGHT, tastes: WESEN_TASTES,
      measure(p) { const m = creature(p, 7, 2600, true); if (!(m.height < 60 && look(m, { height: m.height, radius: m.radius, parts: m.parts }, F15))) return null; F15[13] = m.rund ? 1 : 0; F15[14] = Math.min(4, m.legs); return F15; },
      cellOf: (f) => ((f[13] > 0.5 ? 0 : f[14] > 0.5 ? 1 : 2) * 5 + bin(f[4], -2.2, 1.6, 5)) * 8 + bin(f[11], 1, 3.3, 4) * 2 + bin(f[0], 0.15, 0.75, 2),
    },
    land: {
      id: 'land', sig: LAND, max: 50, cost: 2.6, bau: 1.9, germ: LAND_GERM, sight: LAND_SIGHT, tastes: LAND_TASTES,
      measure(p) { const q = frameLand(p); return !landContract(q) && lookLand(q, ctx.amp, F12) ? F12 : null; },
      cellOf: (f) => bin(f[0], 0, 0.8, 5) * 20 + bin(f[2], 0, 0.9, 5) * 4 + bin(f[9], 0, 4, 4),
    },
    boden: {
      id: 'boden', sig: BODEN, max: 60, cost: 0.8, bau: 0.4, germ: BODEN_GERM, sight: BODEN_SIGHT, tastes: BODEN_TASTES,
      measure(p) { const q = frameGround(p); return !bodenContract(q) && lookGround(q, F10) ? F10 : null; },
      cellOf: (f) => bin(f[0], 0.25, 0.85, 5) * 20 + bin(f[1], 0, 0.16, 5) * 4 + bin(f[3], 0, 0.8, 4),
    },
    bauwerk: {
      id: 'bauwerk', sig: BAUWERK, max: 90, cost: 1.36, bau: 0.65, germ: BAUWERK_GERM, sight: BAUWERK_SIGHT, tastes: BAUWERK_TASTES,
      measure(p) { const m = bauen(p, 7, 2400, true); if (m.parts < 12 || !look(m, { height: m.height, radius: m.radius, parts: m.parts }, F17)) return null; F17[13] = Math.log(1 + m.raum); F17[14] = m.stoffe; F17[15] = m.fenster; F17[16] = m.dach; return F17; },
      cellOf: (f) => bin(f[4], -1.6, 2, 6) * 24 + bin(f[13], 0, 6.5, 6) * 4 + bin(f[10], 0, 0.2, 4),
    },
    mensch: {
      id: 'mensch', sig: MENSCH, max: 90, cost: 0.93, bau: 0.45, germ: MENSCH_GERM, sight: MENSCH_SIGHT, tastes: MENSCH_TASTES,
      measure(p) { const m = figur(p, 7, 2400, true); if (!look(m, { height: m.height, radius: m.radius, parts: m.parts }, F15)) return null; F15[13] = m.schmuck; F15[14] = m.saum; return F15; },
      cellOf: (f) => bin(f[13], 0, 3.6, 6) * 24 + bin(f[0], 0.3, 0.75, 6) * 4 + bin(f[9], 0.3, 0.85, 4),
    },
    klang: {
      id: 'klang', sig: KLANG, max: 80, cost: 5.6, bau: 4, germ: KLANG_GERM, sight: KLANG_SIGHT, tastes: KLANG_TASTES,
      measure: (p) => (hear(p, F12) ? F12 : null),
      cellOf: (f) => bin(f[7], 0, 0.25, 3) * 16 + bin(f[5], -4.6, 0.3, 4) * 4 + bin(f[0], -0.5, 3.5, 4),
    },
    gebilde: gattung(null),
  };
}
/** Der Bereich „gebilde“ für ein bestimmtes Rezept: Jede erfundene Gattung hat ihr eigenes. Ohne Rezept lässt sich nichts bauen. */
export function gattung(rez) {
  return {
    id: 'gebilde', sig: GEBILDE, max: 90, cost: 1.28, bau: 0.7, germ: GEBILDE_GERM, sight: [...FORM_SIGHT, ...GEBILDE_SIGHT_EXTRA], tastes: GEBILDE_TASTES, rezept: rez, kontext: rez?.kontext || null,
    measure(p) { const m = rez && gebilde(p, rez, 7, 2400, true); if (!m || m.teile < 2 || !look(m, { height: m.height, radius: m.radius, parts: m.teile }, F15)) return null; F15[13] = m.sorten; F15[14] = m.halt; return F15; },
    cellOf: (f) => bin(f[4], -1.6, 2, 6) * 24 + bin(f[11], 1, 3.6, 6) * 4 + bin(f[10], 0, 0.45, 4),
  };
}
export const DOMAINS = ['form', 'koerper', 'wesen', 'land', 'boden', 'klang', 'bauwerk', 'mensch', 'gebilde'];
/** So viele erfundene Gattungen werden zugleich erforscht */
export const GATTUNGEN = 7;

/** Ein gespeichertes Werk ist eine Zeile: Programm (knapp.js) ' Messwerte ' Neuheit, Mutator, Generation, Herkunft */
const werk = (s) => { const [p, f, q] = s.split("'"), [v, m, g, w] = (q || '').split(' '); return { p, f: (f || '').split(' ').map(Number), v: Number(v), m: Number(m), g: Number(g), w }; };
/** Liest das Programm eines gespeicherten Werks, in der heutigen Kurzschrift wie in den älteren Formen */
export const programm = (x, sig, lib) => { const e = typeof x === 'string' ? werk(x) : x; return fromJSON(typeof e?.p === 'string' ? lang(e.p, sig.B) : e?.p, sig, lib, 200); };

/** Eine Schule: ein Geschmacksprogramm und eine Stimmung, mit eigener Sammlung. */
export class School {
  /** @param {number} art Stimmung 0…2, @param {object|null} sinn Schönheitssinn; ohne ihn zählt nur der Geschmack, @param {object|null} hirn Gehirn des Bereichs (gehirn.js) */
  constructor(area, commons, name, taste, born = 0, art = 0, sinn = null, hirn = null) {
    this.name = name; this.taste = taste; this.born = born; this.y = 0.5; this.sharp = 1; this.rounds = 0; this.art = art; this.commons = commons; this.weite = 1;
    this.pop = new Population(area, (f, nov, e) => { const g = grade(this.taste, commons.usual, f, nov); return sinn ? 0.3 * (g / this.weite) + 0.16 * ((e ? sinn.werk(area.id, e, this.art) : sinn.note(area.id, f, this.art)) - 5) : g; }, { name, commons }); this.pop.hirn = hirn; this.pop.lernt = !!hirn;
  }
  /** Vergibt alle Noten neu. Vorher wird gemessen, wie weit der Geschmack die Werke auseinanderzieht, damit er so viel wiegt wie die Stimmung. */
  regrade() { const R = this.commons.rows; if (R.length > 11) { const v = R.map((r) => grade(this.taste, this.commons.usual, r, 1)), m = v.reduce((a, x) => a + x, 0) / v.length; this.weite = Math.max(0.03, Math.sqrt(v.reduce((a, x) => a + (x - m) ** 2, 0) / v.length)); } this.pop.regrade(); }
}

export class Studio {
  /** @param {object|object[]|null} o.hirn gespeicherte Gehirne { Bereich: Daten }, das erste brauchbare gilt; {}: jedes beginnt bei null; null: ohne Gehirn */
  constructor({ genesis, amp = 620, sinn = null, hirn = null, nur = null }) {
    this.g = genesis; this.sinn = sinn; this.ctx = { amp }; this.areas = areas(this.ctx); this.dom = {};
    for (const id of nur || DOMAINS) { const a = this.areas[id]; const H = hirn && SEHBAR.includes(id) ? new Gehirn(a, BEISPIELE[id]) : null; if (H) { [].concat(hirn).some((q) => q && typeof q === 'object' && Object.hasOwn(q, id) && H.load(q[id])); HIRNE.set(id, H); } this.dom[id] = { id, area: a, hirn: H, commons: new Commons(a.sight.length), schools: [], y: 0.5, idle: 0, sig: tasteSig(a.sight) }; }
  }

  /** Beginnt jeden Bereich, den es noch nicht gibt, mit den Saat-Schulen und je einem Keim. Vorher muss das Land vermessen sein (prepareGround). */
  sow() { for (const d of Object.values(this.dom)) if (!d.schools.length && d.id !== 'gebilde') seedTastes(d.area.sight, d.area.tastes).forEach((t, i) => { const s = new School(d.area, d.commons, t.name, t.taste, 0, SAAT[d.id][i] || 0, this.sinn, d.hirn); d.schools.push(s); this.g.plant(s.pop, parse(d.area.germ, d.area.sig)); }); }

  /**
   * Schulen lösen einander ab – alle auf einmal dürfen sie nicht davonlaufen: Fehlt in einem Bereich jede Gründerschule,
   * kommt eine zurück (beim Land alle drei) und sichtet, was die anderen gesammelt haben. renew() löst die letzte nie ab.
   */
  founders() {
    for (const d of Object.values(this.dom)) {
      if (d.id === 'gebilde' || !d.schools.length || d.schools.some((s) => !s.born)) continue;
      for (const [i, t] of seedTastes(d.area.sight, d.area.tastes).slice(0, d.id === 'land' ? 3 : 1).entries()) { const s = new School(d.area, d.commons, t.name, t.taste, 0, SAAT[d.id][i] || 0, this.sinn, d.hirn); this.sift(d, s); this.g.plant(s.pop, parse(d.area.germ, d.area.sig)); d.schools.push(s); }
    }
  }
  /** Eine Schule sieht durch, was die anderen gesammelt haben, und behält, was sie darin sieht */
  sift(d, neu) { neu.regrade(); for (const s of d.schools) if (s !== neu) for (const e of s.pop.list) neu.pop.offer({ ...e, cell: neu.pop.place(e.f), note: neu.pop.note(e.f, e.nov, e), luck: 0.3, ok: 0, tries: 0 }); neu.pop._index(); neu.pop.puls = 1; }

  /**
   * Eine erfundene Gattung (rat.js) bekommt ihre eigene Schule: eigene Sammlung, eigener Geschmack, ein Keim.
   * @param {object} g { id, name, art, rez }, @returns {School|null} null, wenn sich aus dem Rezept nichts bauen lässt
   */
  gattung(g, taste, epoch) {
    const d = this.dom.gebilde, area = gattung(ruesten(g.rez, speciesMesh)), s = new School(area, d.commons, g.name, taste, epoch, g.art, this.sinn, d.hirn); s.gattung = g.id;
    zusammenhang(area.kontext); if (!this.g.plant(s.pop, parse(area.germ, area.sig))) return null; return s;
  }

  /** Was die Gehirne wissen: [Bereich, gesehene Werke, wie treu die Vorhersagen sind] */
  wissen() { return Object.values(this.dom).filter((d) => d.hirn).map((d) => [d.id, d.hirn.k, Number(d.hirn.treu.toFixed(3))]); }
  get erfahrung() { let n = 0; for (const d of Object.values(this.dom)) n += d.hirn?.k || 0; return n; }
  gehirne() { return Object.fromEntries(Object.values(this.dom).filter((d) => d.hirn).map((d) => [d.id, d.hirn.toJSON()])); }

  prepareGround(land, amp, palette) { this.ctx.amp = amp; prepareGround(land, amp, palette); }

  /** Arbeitet in einem Bereich; die Rechenzeit teilen sich seine Schulen nach dem, was durch sie zuletzt entstand. */
  *work(id, units) {
    const d = this.dom[id], pops = d.schools.map((s) => s.pop); if (!pops.length) return { evals: 0, neu: 0, plus: 0 };
    // Anteil: Ertrag (Neues und vor allem Gutes) mal Unterscheidungskraft; ein Rest von je 6 % bleibt, damit niemand unwiderruflich verstummt
    const w = d.schools.map((s) => 0.06 + s.y * s.sharp), sum = w.reduce((a, b) => a + b, 0), out = { evals: 0, neu: 0, plus: 0 };
    for (let k = 0; k < d.schools.length; k++) {
      const s = d.schools[k], n = Math.round(((units / d.area.cost) * w[k]) / sum), p = s.pop, e0 = p.evals, f0 = p.fresh, g0 = p.gain, w0 = p.wert;
      if (!p.list.length) this.g.plant(p, parse(p.area.germ, p.area.sig));               // leere Sammlung: neu beginnen
      if (n < 4) continue;
      if (this.familie) yield* this.familie.arbeit(d.id, p, n, pops, 0.11 / d.area.cost); else yield* this.g.work(p, n, pops);
      const ev = Math.max(1, p.evals - e0), y = ((p.fresh - f0) * 0.5 + (p.wert - w0) * 4) / ev;
      s.y = s.rounds ? s.y * 0.7 + Math.min(1, y * 3) * 0.3 : Math.min(1, y * 3); s.rounds++;
      out.evals += ev; out.neu += p.fresh - f0; out.plus += p.gain - g0;
    }
    d.y = d.y * 0.6 + Math.min(1, ((out.neu * 1.5 + out.plus) / Math.max(1, out.evals)) * 3) * 0.4;
    for (const s of d.schools) {
      s.regrade();
      // Kaum noch neue Felder? Dann ist die Karte zu grob geworden, nicht die Welt der Möglichkeiten zu klein
      if (s.pop.eng && s.pop.size < MAX_WERKE) { const k = s.pop.refine(d.commons.usual.s); if (k >= 0) (out.fein ||= []).push([s.name, d.area.sight[k]]); }
    }
    return out;
  }

  /** Prüft, ob die Schulen noch unterscheiden, und löst die schwächste ab, wenn eine neue mit eigener Handschrift bereitsteht. */
  renew(rnd, id, epoch, mut) {
    const d = this.dom[id];
    if (d.commons.rows.length < 40 || id === 'gebilde') return null;                       // über erfundene Gattungen entscheidet der Familienrat
    for (const s of d.schools) s.sharp = discern(s.taste, d.commons);
    const last = d.schools.filter((s) => !s.born), old = d.schools.filter((s) => s.rounds >= 4 && !(last.length === 1 && s === last[0])).sort((a, b) => a.y * a.sharp - b.y * b.sharp)[0];
    if (!old || d.schools.length < 2) return null;
    const best = d.schools.slice().sort((a, b) => b.y * b.sharp - a.y * a.sharp), ma = best[Math.floor(rnd() * 2) % best.length], pa = best[Math.floor(rnd() * best.length)];
    for (let k = 0; k < 24; k++) {
      const t = canon(this.g.medium.breed(rnd, ma.taste, mut, { mate: pa.taste, max: 60, stau: 0.5 }), null);
      if (!t || discern(t, d.commons) < 0.4) continue;
      if (d.schools.some((s) => s !== old && Math.abs(kinship(t, s.taste, d.commons)) > 0.88)) continue;
      // Meist bleibt die Stimmung der Mutter, manchmal wechselt sie. Wenigstens eine Schule bleibt beim Schönen
      let art = rnd() < 0.7 ? ma.art : Math.floor(rnd() * STIMMUNGEN.length); if (!d.schools.some((s) => s !== old && s.art === 0)) art = 0;
      const neu = new School(d.area, d.commons, cap(makeName((epoch * 977 + k * 31) >>> 0, 2)), t, epoch, art, this.sinn, d.hirn);
      this.sift(d, neu);
      d.schools[d.schools.indexOf(old)] = neu;
      return { alt: old.name, neu: neu.name, von: ma.name, art };
    }
    return null;
  }

  /** Welche Werke bleiben, wenn der Platz nicht für alle reicht: ein Drittel nach Note, der Rest gleichmäßig über die Karte verteilt. */
  _auswahl(L, keep) {
    if (L.length <= keep) return L.slice().sort((a, b) => b.note - a.note);
    const by = L.slice().sort((a, b) => b.note - a.note), top = by.slice(0, Math.ceil(keep / 3)), rest = by.slice(top.length).sort((a, b) => a.cell - b.cell), n = keep - top.length;
    for (let i = 0; i < n; i++) top.push(rest[Math.floor(((i + 0.5) * rest.length) / n)]); return top.sort((a, b) => b.note - a.note);
  }

  /** Stand als JSON; keep: höchstens so viele Werke je Schule */
  toJSON(keep = 1e9) {
    const muts = new Map(), n = (x) => Number(x.toFixed(4)), kurz = (x) => Number(x.toPrecision(3)), out = { masse: MASSE, dom: {} };
    for (const d of Object.values(this.dom)) out.dom[d.id] = {
      y: n(d.y), near: n(d.commons.near), added: d.commons.added, rows: d.commons.rows.slice(-240).map((r) => Array.from(r, kurz)),
      schools: d.schools.map((s) => ({ name: s.name, gattung: s.gattung, art: s.art, taste: toText(s.taste), born: s.born, y: n(s.y), sharp: n(s.sharp), rounds: s.rounds, evals: s.pop.evals, stall: s.pop.stall, split: s.pop.split,
        list: this._auswahl(s.pop.list, keep).map((e) => { if (!muts.has(e.mut.hash)) muts.set(e.mut.hash, [muts.size, toText(e.mut)]); return `${knapp(e.p)}'${Array.from(e.f, kurz).join(' ').replace(/(^|[ -])0\./g, '$1.')}'${e.nov.toFixed(2)} ${muts.get(e.mut.hash)[0]} ${e.gen} ${e.from}`; }) })),
    };
    out.muts = [...muts.values()].map((m) => m[1]);
    return out;
  }

  /** Liest einen Stand. Jedes Werk wird geprüft; Ungültiges entfällt einzeln. @returns {boolean} etwas übernommen? */
  load(j, mutSig, gattungen = []) {
    if (!j || typeof j !== 'object' || !j.dom) return false;
    const muts = (Array.isArray(j.muts) ? j.muts.slice(0, 4000) : []).map((t) => { try { return canon(parse(t, mutSig)); } catch { return null; } });
    let any = false; this.stale = j.masse !== MASSE;
    for (const d of Object.values(this.dom)) {
      const q = j.dom[d.id]; if (!q || !Array.isArray(q.schools)) continue;
      const nf = d.area.sight.length, ok = (r) => Array.isArray(r) && r.length === nf && r.every((x) => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) < 1e6);
      d.commons.rows = (Array.isArray(q.rows) ? q.rows.slice(-360) : []).filter(ok).map((r) => Float64Array.from(r)); d.commons.added = Math.max(0, Number(q.added) | 0); if (q.near > 0.05 && q.near < 9) d.commons.near = q.near; d.commons.usual.fit(d.commons.rows);
      const list = [];
      for (const [si, s] of q.schools.slice(0, 9).entries()) {
        let taste; try { taste = canon(parse(s.taste, d.sig)); } catch { continue; }
        const gat = d.id === 'gebilde' ? gattungen.find((g) => g.id === s.gattung) : null; if (d.id === 'gebilde' && !gat) continue; const area = gat ? gattung(ruesten(gat.rez, speciesMesh)) : d.area;
        const sc = new School(area, d.commons, String(s.name || 'Schule').replace(/[^\p{L} -]/gu, '').slice(0, 24), taste, Number(s.born) | 0, [0, 1, 2].includes(s.art) ? s.art : SAAT[d.id][si % SAAT[d.id].length] || 0, this.sinn, d.hirn); sc.gattung = gat?.id; sc.regrade(); sc.y = Math.min(1, Math.max(0, Number(s.y) || 0)); sc.sharp = Math.min(1, Math.max(0, Number(s.sharp) || 0)); sc.rounds = Number(s.rounds) | 0; sc.pop.evals = sc.pop.newAt = sc.pop.splitAt = sc.pop.born = Number(s.evals) | 0; sc.pop.split = (Array.isArray(s.split) ? s.split.slice(0, 8) : []).filter((x) => Array.isArray(x) && Number.isInteger(x[0]) && x[0] >= 0 && x[0] < nf && Number.isFinite(x[1])).map((x) => [x[0], x[1]]);
        for (const x of Array.isArray(s.list) ? s.list.slice(0, MAX_WERKE) : []) {
          const e = typeof x === 'string' ? werk(x) : x, p = programm(e, d.area.sig, this.g.lib), c = p && canon(p, this.g.lib); if (!c || !ok(e.f)) continue;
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
      for (const e of L) { const c = canon(e.p, this.g.lib), f = c && s.pop.area.measure(c); if (!f) { gone++; continue; } e.f = Float64Array.from(f); e.cell = s.pop.place(e.f); e.note = s.pop.note(e.f, e.nov); e.sv = 0; s.pop.offer(e); }
      s.regrade(); s.pop.puls = 1;
    }
    return gone;
  }

  /** Alle Werke aller Sammlungen (für Bibliothekslernen und Kennzahlen). */
  elites(id = null) { const out = []; for (const d of Object.values(this.dom)) if (!id || d.id === id) for (const s of d.schools) for (const e of s.pop.list) out.push({ e, s, d }); return out; }
}
